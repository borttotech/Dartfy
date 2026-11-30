// Service Worker minimalista para habilitar a instalação PWA do Dartfy (Android, iOS, Desktop).
const CACHE_NAME = "dartfy-shell-v2";
const SHELL_ASSETS = [
  "/brand/app-background.jpg",
  "/brand/app-splash.jpg",
  "/brand/app-type.png",
  "/brand/app-icon-192.png",
  "/brand/app-icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Apenas assets estáticos da marca usam cache-first; páginas e APIs sempre vão à rede.
  if (url.pathname.startsWith("/brand/")) {
    event.respondWith(
      caches.match(req).then(
        (cached) =>
          cached ||
          fetch(req).then((res) => {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
            return res;
          }),
      ),
    );
  }
});
