const CACHE_NAME = "angrybird-media-v10";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE_NAME && k.startsWith("angrybird-"))
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // ONLY cache static images. HTML, CSS, JS, and MP3 audio ALWAYS bypass SW for 100% native playback!
  const p = url.pathname.toLowerCase();
  const isImage = p.endsWith(".jpg") || p.endsWith(".jpeg") || p.endsWith(".png") || p.endsWith(".webp");
  if (!isImage) return;

  event.respondWith(
    (async () => {
      try {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(req.url, { ignoreSearch: true });
        if (cached) return cached;
      } catch (_) {}
      return fetch(req);
    })()
  );
});
