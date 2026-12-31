// Keeps the app's home screen opening without a connection. It covers /app/ only: the website,
// TaskHub and TaxTalk always load live. Change the number when a listed file changes.
const CACHE = "one-rb-shah-1";
const FILES = ["/app/", "/app/icon-192.png", "/assets/site.css", "/assets/home.css", "/assets/home.js",
  "/assets/brand/rb-logo-light.png", "/assets/brand/rb-logo-dark.png", "/assets/brand/rb-mark-light.png", "/assets/brand/rb-mark-dark.png",
  "/assets/fonts/caveat-700-latin.woff2", "/assets/fonts/fraunces-500-latin.woff2", "/assets/fonts/plus-jakarta-sans-latin.woff2"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith("one-rb-shah-") && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Live first, saved copy only when offline.
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(fetch(e.request).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
