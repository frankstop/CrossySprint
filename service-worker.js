const CACHE_NAME = "crossy-sprint-v7";
const CORE_FILES = [
  "./",
  "./index.html",
  "./style.css?v=7",
  "./manifest.webmanifest",
  "./src/main.js?v=6",
  "./src/game/core.js?v=5",
  "./src/input/inputs.js?v=5",
  "./src/rendering/renderer.js?v=6",
  "./src/ui/ui.js?v=5",
  "./src/platform/audio.js?v=5",
  "./src/platform/storage.js",
  "./assets/sprites/fox-atlas.png",
  "./assets/sprites/vehicles-atlas.png",
  "./assets/sprites/hazards-atlas.png",
  "./assets/sprites/props-atlas.png",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/apple-touch-icon.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_FILES)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          return response;
        })
        .catch(() =>
          caches
            .match(event.request)
            .then((cached) => cached || caches.match("./"))
        )
    );
    return;
  }
  event.respondWith(
    caches.match(event.request).then(
      (cached) =>
        cached ||
        fetch(event.request).then((response) => {
          if (!response || response.status !== 200 || response.type === "opaque") {
            return response;
          }
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          return response;
        })
    )
  );
});
