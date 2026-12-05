import { quantityOf, rowSubtotal, sumCRC } from "./money.ts";
import type { Accepted, Basket, GuestSummary, Rejected } from "./types.ts";

export type CartRow = {
  dishId: string;
  name: string;
  unitCRC: number;
  quantity: number;
  raw: string;
};
export type Pending = { secret: string; basket: Basket; revision: number };
export type Receipt = { id: string; accepted: Accepted; progress: GuestSummary | null };
export type OrderingState = {
  revision: number;
  cart: CartRow[];
  pending?: Pending;
  rejection?: Rejected;
  latestReceipt?: string;
  receipts: Record<string, Receipt>;
};

const databaseName = "mesa-tica-ordering";
const storeName = "ordering";
const stateKey = "state";
const changeEvent = "mesa-tica-ordering-change";
let channel: BroadcastChannel | undefined;

function changes() {
  if (!channel && typeof BroadcastChannel !== "undefined")
    channel = new BroadcastChannel(changeEvent);
  return channel;
}

function connect() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Ordering storage is blocked."));
  });
}

function empty(): OrderingState {
  return { revision: 0, cart: [], receipts: {} };
}

async function access<T>(update?: (state: OrderingState) => T): Promise<T | OrderingState> {
  const db = await connect();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, update ? "readwrite" : "readonly");
      const store = tx.objectStore(storeName);
      const request = store.get(stateKey);
      let result: T | OrderingState;
      let failure: unknown;
      request.onsuccess = () => {
        const state: OrderingState = request.result ?? empty();
        try {
          result = update ? update(state) : state;
          if (update) store.put(state, stateKey);
        } catch (error) {
          failure = error;
          tx.abort();
        }
      };
      tx.oncomplete = () => resolve(result);
      tx.onabort = () =>
        reject(failure ?? tx.error ?? new Error("Ordering data could not be saved."));
    });
  } finally {
    db.close();
  }
}

export const readState = () => access() as Promise<OrderingState>;

async function writeState<T>(update: (state: OrderingState) => T) {
  const result = (await access(update)) as T;
  window.dispatchEvent(new Event(changeEvent));
  changes()?.postMessage("changed");
  return result;
}

export function onReturn(callback: () => void) {
  const visible = () => {
    if (document.visibilityState === "visible") callback();
  };
  document.addEventListener("visibilitychange", visible);
  const restored = (event: PageTransitionEvent) => {
    if (event.persisted) callback();
  };
  window.addEventListener("pageshow", restored);
  window.addEventListener("online", callback);
  return () => {
    document.removeEventListener("visibilitychange", visible);
    window.removeEventListener("pageshow", restored);
    window.removeEventListener("online", callback);
  };
}

export function onStateChange(callback: () => void) {
  const bus = changes();
  bus?.addEventListener("message", callback);
  window.addEventListener(changeEvent, callback);
  const forget = onReturn(callback);
  return () => {
    bus?.removeEventListener("message", callback);
    window.removeEventListener(changeEvent, callback);
    forget();
  };
}

export function editCart(edit: (rows: CartRow[]) => CartRow[]) {
  return writeState((state) => {
    if (state.pending) return false;
    state.cart = edit(state.cart);
    state.revision++;
    return true;
  });
}

export function setQuantity(row: CartRow, raw: string) {
  const quantity = quantityOf(raw);
  if (quantity !== null) {
    try {
      rowSubtotal(quantity, row.unitCRC);
      return { ...row, raw, quantity };
    } catch {
      return { ...row, raw };
    }
  }
  return { ...row, raw };
}

export function validQuantity(row: CartRow) {
  try {
    const saleQuantity = quantityOf(row.raw);
    return (
      saleQuantity !== null &&
      saleQuantity === row.quantity &&
      rowSubtotal(saleQuantity, row.unitCRC) >= 0
    );
  } catch {
    return false;
  }
}

export function buildBasket(cart: CartRow[]): Basket {
  if (!cart.length || !cart.every(validQuantity))
    throw new Error("Correct the quantities before reviewing.");
  const rows = cart.map(({ dishId, name, quantity, unitCRC }) => ({
    dishId,
    name,
    quantity,
    unitCRC,
    subtotalCRC: rowSubtotal(quantity, unitCRC),
  }));
  return { version: 1, rows, totalCRC: sumCRC(rows.map((row) => row.subtotalCRC)) };
}

export function saveAttempt(revision: number, basket: Basket) {
  const secret = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
  return writeState((state) => {
    if (state.pending) return { kind: "pending" } as const;
    if (state.revision !== revision) return { kind: "changed" } as const;
    const pending = { secret, revision, basket };
    state.pending = pending;
    return { kind: "saved", pending } as const;
  });
}

export function settleAttempt(pending: Pending, result: Accepted | Rejected, receiptId?: string) {
  return writeState((state) => {
    if (state.pending?.secret !== pending.secret || state.revision !== pending.revision)
      return false;
    if (result.outcome === "accepted" && receiptId) {
      state.receipts[receiptId] = { id: receiptId, accepted: result, progress: result.summary };
      state.latestReceipt = receiptId;
      state.cart = [];
      delete state.rejection;
    } else if (result.outcome === "rejected") {
      state.rejection = result;
      state.cart = state.cart.map((row) => {
        const reviewed = pending.basket.rows.find((line) => line.dishId === row.dishId);
        const issue = result.correction.issues.find((line) => line.dishId === row.dishId);
        return { ...row, unitCRC: issue?.observedUnitCRC ?? reviewed?.unitCRC ?? row.unitCRC };
      });
    } else {
      throw new Error("The confirmation reference is missing.");
    }
    state.revision++;
    delete state.pending;
    return true;
  });
}

export function rememberProgress(receipt: Receipt, progress: GuestSummary | null) {
  return writeState((state) => {
    const saved = state.receipts[receipt.id];
    if (saved?.accepted.trackingUrl === receipt.accepted.trackingUrl) {
      if (
        progress?.checkedAt &&
        saved.progress?.checkedAt &&
        Date.parse(progress.checkedAt) < Date.parse(saved.progress.checkedAt)
      )
        return;
      saved.progress = progress;
    }
  });
}
