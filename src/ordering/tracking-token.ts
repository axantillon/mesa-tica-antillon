const opaque = /^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/;

export function isTrackingToken(value: unknown): value is string {
  return typeof value === "string" && opaque.test(value);
}

export function trackingToken(link: string) {
  try {
    const url = new URL(link);
    const token = url.hash.slice(1);
    if (
      url.origin === location.origin &&
      url.pathname === "/track" &&
      !url.search &&
      isTrackingToken(token)
    )
      return token;
  } catch {
    return null;
  }
  return null;
}
