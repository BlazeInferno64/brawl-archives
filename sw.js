const CACHE_NAME = "brawl-archives-v2";
const CACHE_PREFIX = "brawl-archives-";
const APP_SHELL = [
  "/",
  "/index.html",
  "/404.html",
  "/manifest.webmanifest",
  "/public/archive.png",
  "/public/archive-192.png",
  "/public/Brawl-Stars-Logo.png",
  "/public/project-laser-ss.webp",
  "/public/starrpark.biz-web.png"
];

async function cacheResponse(request, response) {
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(request, response.clone());
  } catch (error) {
    console.error("Failed to cache an app response.", error);
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => Promise.all(
        cacheNames
          .filter((cacheName) => cacheName.startsWith(CACHE_PREFIX) && cacheName !== CACHE_NAME)
          .map((cacheName) => caches.delete(cacheName))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const requestUrl = new URL(request.url);

  if (request.method !== "GET" || requestUrl.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      let response;
      try {
        response = await fetch(request);
      } catch {
        const cachedResponse = await caches.match(request);
        if (cachedResponse) return cachedResponse;

        if (requestUrl.pathname === "/" || requestUrl.pathname === "/index.html") {
          return await caches.match("/index.html") || await caches.match("/404.html");
        }

        return await caches.match("/404.html");
      }

      if (response.ok) await cacheResponse(request, response);
      return response;
    })());
    return;
  }

  event.respondWith((async () => {
    const cachedResponse = await caches.match(request);
    if (cachedResponse) return cachedResponse;

    const response = await fetch(request);
    if (response.ok) await cacheResponse(request, response);
    return response;
  })());
});
