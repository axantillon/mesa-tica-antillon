const version = new URL(self.location.href).searchParams.get("v");
const prefix = "mesa-ordering-public-";
const cacheName = prefix + version;
const base = `/ordering-assets/${version}`;
const shell = `${base}/index.html`;
const assets = new Set([shell, `${base}/offline.js`, `${base}/theme.css`]);
const pages = new Set(["/", "/cart", "/checkout", "/confirmation"]);

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      if (!/^[a-f0-9]{20}$/.test(version ?? "")) throw new Error("Invalid ordering shell version.");
      const cache = await caches.open(cacheName);
      await cache.addAll(
        [...assets].map((path) => new Request(path, { cache: "reload", credentials: "omit" })),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith(prefix) && name !== cacheName) await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (assets.has(url.pathname) && !url.search) {
    event.respondWith(
      caches
        .open(cacheName)
        .then((cache) => cache.match(url.pathname))
        .then((response) => response ?? fetch(request)),
    );
  } else if (request.mode === "navigate" && pages.has(url.pathname)) {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(cacheName);
        return (await cache.match(shell)) ?? Response.error();
      }),
    );
  }
});
