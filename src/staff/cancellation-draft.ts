const prefix = "mesa.staff.reason.";
const keyFor = (employee: string, ticket: string) => prefix + employee + "." + ticket;

export class CancellationDrafts {
  private fallback = new Map<string, string>();

  read(employee: string, ticket: string) {
    const key = keyFor(employee, ticket);
    const retained = this.fallback.get(key);
    if (retained !== undefined) return { text: retained, durable: false };
    try {
      return { text: sessionStorage.getItem(key) ?? "", durable: true };
    } catch {
      return { text: "", durable: false };
    }
  }

  write(employee: string, ticket: string, text: string) {
    const key = keyFor(employee, ticket);
    try {
      if (text) sessionStorage.setItem(key, text);
      else sessionStorage.removeItem(key);
      this.fallback.delete(key);
      return true;
    } catch {
      this.fallback.set(key, text);
      return false;
    }
  }

  clear() {
    this.fallback.clear();
    try {
      for (let index = sessionStorage.length - 1; index >= 0; index--) {
        const key = sessionStorage.key(index);
        if (key?.startsWith(prefix)) sessionStorage.removeItem(key);
      }
    } catch {
      // Browser storage may be disabled for this tab.
    }
  }

  lock() {
    this.fallback.clear();
  }
}
