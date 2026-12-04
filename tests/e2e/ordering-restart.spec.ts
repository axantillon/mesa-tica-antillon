import type { Accepted, Rejected } from "../../src/ordering/types.ts";
import { expect, test } from "../support/browser-shift.ts";
import {
  closedTime,
  lateTime,
  lunch,
  newSecret,
  startShift,
  submitRequest,
} from "../support/shift.ts";

test("restarting the production listener after close reopens the original accepted and rejected decisions", async ({
  shift,
}) => {
  shift.setClock(lateTime);
  const acceptedKey = newSecret();
  const rejectedKey = newSecret();
  let server = await startShift(shift);
  const api = async (key: string, send: boolean, origin: string) => {
    const endpoint = origin + (send ? "/api/checkout" : "/api/checkout/outcome");
    const request = submitRequest(key, lunch);
    const response = await fetch(
      endpoint,
      send
        ? { method: "POST", headers: request.headers, body: JSON.stringify(lunch) }
        : { headers: { Authorization: `Bearer ${key}` } },
    );
    expect(response.status).toBe(200);
    return response.json();
  };
  try {
    const first: Accepted = await api(acceptedKey, true, server.origin);
    expect(first.outcome).toBe("accepted");
    shift.setAvailable("chicken-casado", false);
    const second: Rejected = await api(rejectedKey, true, server.origin);
    expect(second.outcome).toBe("rejected");
    const { port } = server;
    await server.stop();
    shift.setClock(closedTime);
    shift.setAvailable("chicken-casado", true);
    shift.setStatus(first.summary.pickupNumber, "Preparing");
    const snapshot = shift.snapshot();
    server = await startShift(shift, port);
    for (const method of [false, true]) {
      const accepted: Accepted = await api(acceptedKey, method, server.origin);
      expect(accepted.summary.pickupNumber).toBe(first.summary.pickupNumber);
      expect(accepted.summary.lines).toEqual(first.summary.lines);
      expect(accepted.summary.status).toBe("Preparing");
      expect(accepted.trackingUrl === first.trackingUrl).toBe(true);
      const rejected: Rejected = await api(rejectedKey, method, server.origin);
      expect(rejected).toEqual(second);
    }
    expect(shift.snapshot()).toEqual(snapshot);
  } finally {
    await server.stop();
  }
});
