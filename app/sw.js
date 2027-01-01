// Shows the app's notifications (sent by worker/push.js; TaskHub turns them on), and keeps the
// app's home screen opening without a connection. The saved copy covers /app/ only: the website,
// TaskHub and TaxTalk always load live. Change the number when a listed file changes.
const CACHE = "one-rb-shah-3";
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

self.addEventListener("push", (e) => {
  let n = {};
  try { n = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(n.title || "One RB Shah", {
    body: n.body || "", icon: "/app/icon-192.png", badge: "/app/badge-96.png", tag: n.task || undefined, renotify: Boolean(n.task), data: { task: n.task || "" },
  }));
});
// Go to the open TaskHub window if there is one, otherwise open TaskHub at that task.
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const task = (e.notification.data || {}).task || "";
  e.waitUntil((async () => {
    const open = (await self.clients.matchAll({ type: "window", includeUncontrolled: true })).find((c) => new URL(c.url).pathname.startsWith("/rbs"));
    if (open) { open.postMessage({ openTask: task }); return open.focus(); }
    return self.clients.openWindow("/rbs/?as=staff" + (task ? "&task=" + encodeURIComponent(task) : ""));
  })());
});
