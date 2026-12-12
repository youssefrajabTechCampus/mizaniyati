// Offline support. Pages come from the network when online (so updates arrive at once) and from the cache when the
// network is down, slow (4 seconds) or answers with an error page.
const CACHE = "mizaniyati-v24";
const SHELL = ["./", "index.html", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-180.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const font = url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com";
  if (url.origin !== location.origin && !font) return;
  if (font) { // fonts never change: cache first
    e.respondWith(caches.open(CACHE).then(c => c.match(req).then(hit => hit || fetch(req).then(res => { c.put(req, res.clone()); return res; }))));
    return;
  }
  const cached = () => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match("./"));
  const fresh = fetch(req.url, { cache: "no-cache" }).then(res => {
    if (!res.ok) throw new Error("bad status");
    const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy));
    return res;
  });
  const slow = new Promise((_, no) => setTimeout(() => no(new Error("slow")), 4000));
  e.respondWith(Promise.race([fresh, slow]).catch(() => cached().then(hit => hit || fresh)));
});
