export function trackingToken(link: string) {
  try {
    const url = new URL(link);
    const token = url.hash.slice(1);
    if (
      url.origin === location.origin &&
      url.pathname === "/track" &&
      !url.search &&
      /^[\w-]{43}$/.test(token)
    )
      return token;
  } catch {
    return null;
  }
  return null;
}
