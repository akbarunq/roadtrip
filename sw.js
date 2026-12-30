const CACHE = "roadtrip-v108";
const CORE = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-180.png"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, {cache: "reload"})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Halaman: coba jaringan dulu supaya selalu versi terbaru, pakai cache saat sinyal hilang.
// Font Google dan foto Wikimedia: pakai cache dulu supaya tetap ada tanpa sinyal.
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const isFont = url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com" || url.hostname === "upload.wikimedia.org" || url.hostname === "thumb.wikimedia.org";
  if (url.origin !== location.origin && !isFont) return;
  if (isFont) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res;
    })));
    return;
  }
  const cached = () => caches.match(req).then(hit => hit || (req.mode === "navigate" ? caches.match("index.html") : undefined));
  const net = fetch(req.mode === "navigate" ? new Request(req.url, {cache: "no-store"}) : req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  });
  const orCached = net.catch(() => cached().then(hit => hit || Response.error()));
  // Sinyal lemah: jangan menunggu lebih dari 4 detik kalau halamannya sudah tersimpan.
  const slow = new Promise(ok => setTimeout(ok, 4000)).then(cached).then(hit => hit || orCached);
  e.respondWith(req.mode === "navigate" ? Promise.race([orCached, slow]) : orCached);
});
