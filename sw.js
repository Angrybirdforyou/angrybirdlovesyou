const CACHE_NAME = "angrybird-media-v9";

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

async function buildRangeResponse(cachedResponse, rangeHeader) {
  const blob = await cachedResponse.blob();
  const total = blob.size;
  if (!total) return cachedResponse;

  const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader || "");
  if (!match) return cachedResponse;

  let start, end;
  if (match[1] === "" && match[2] !== "") {
    const suffix = parseInt(match[2], 10);
    start = Math.max(0, total - suffix);
    end = total - 1;
  } else {
    start = parseInt(match[1], 10);
    end = match[2] !== "" ? parseInt(match[2], 10) : total - 1;
  }

  if (isNaN(start) || isNaN(end) || start < 0 || start >= total || start > end) {
    return new Response(null, {
      status: 416,
      statusText: "Range Not Satisfiable",
      headers: { "Content-Range": `bytes */${total}` }
    });
  }

  end = Math.min(end, total - 1);
  const sliced = blob.slice(start, end + 1);
  const contentType = cachedResponse.headers.get("Content-Type") || blob.type || "audio/mpeg";

  return new Response(sliced, {
    status: 206,
    statusText: "Partial Content",
    headers: {
      "Content-Type": contentType,
      "Content-Range": `bytes ${start}-${end}/${total}`,
      "Accept-Ranges": "bytes",
      "Content-Length": String(end - start + 1)
    }
  });
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const p = url.pathname.toLowerCase();
  const isMedia = p.endsWith(".jpg") || p.endsWith(".jpeg") || p.endsWith(".png") || p.endsWith(".webp") || p.endsWith(".mp3");
  if (!isMedia) return;

  event.respondWith(
    (async () => {
      try {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(req.url, { ignoreSearch: true });
        if (cached) {
          const rangeHeader = req.headers.get("range");
          if (rangeHeader) return await buildRangeResponse(cached, rangeHeader);
          return cached;
        }
      } catch (_) {}
      return fetch(req);
    })()
  );
});
