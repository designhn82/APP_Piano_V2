const CACHE_NAME = "piano-engine-v92-shell";
const CORE_ASSETS = ["/", "/index.html", "/manifest.webmanifest", "/favicon.svg", "/icons/pwa-192.svg", "/icons/pwa-512.svg"];
self.addEventListener("install", (event) => { self.skipWaiting(); event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS).catch(() => undefined))); });
self.addEventListener("activate", (event) => { event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/src/") || url.pathname.includes("PixiWaterfall")) { event.respondWith(fetch(req, { cache: "no-store" })); return; }
  if (req.mode === "navigate") { event.respondWith(fetch(req, { cache: "no-store" }).catch(() => caches.match("/index.html"))); return; }
  event.respondWith(fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => undefined); return res; }).catch(() => caches.match(req)));
});
