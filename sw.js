/* Caches this folder only. Paths are relative to the service worker, so a
   subdirectory host still works. Bump CACHE when the precache list changes;
   online loads also refresh cached files, and activation drops older caches
   that belong to this app. Requests under ./general/ are left to that app. */
const CACHE = "iching-prescription-v37";
const CACHE_PREFIX = "iching-prescription-";

const RELATIVE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./css/styles.css?v=30",
  "./js/app.js?v=30",
  "./js/engine.js?v=6",
  "./js/iching-data.js?v=6",
  "./fonts/noto-serif-tc-400.woff2",
  "./fonts/noto-serif-tc-600.woff2",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
];

function abs(path) {
  return new URL(path, self.location).href;
}

const SCOPE = new URL("./", self.location);
const GENERAL_APP = new URL("./general/", self.location);

function isGeneralApp(url) {
  const dir = GENERAL_APP.pathname;
  const bare = dir.endsWith("/") ? dir.slice(0, -1) : dir;
  return url.pathname === bare || url.pathname.startsWith(bare + "/");
}

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(RELATIVE.map(abs))));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

async function fromCache(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request, { ignoreSearch: true });
  if (hit) return hit;
  if (request.mode === "navigate") {
    return cache.match(abs("./index.html")) || cache.match(abs("./"));
  }
  return null;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname)) return;
  if (isGeneralApp(url)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(request);
      if (response && response.ok) {
        await cache.put(request, response.clone());
      }
      return response;
    } catch (err) {
      const cached = await fromCache(request);
      if (cached) return cached;
      throw err;
    }
  })());
});
