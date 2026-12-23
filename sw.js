const APP_VERSION = "3.2.5";
const CACHE_NAME = `pokinder-shell-v${APP_VERSION}`;
const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/style.css?v=3.2.5",
  "./js/pokedex-roster.js?v=3.2.5",
  "./js/app.js?v=3.2.5",
  "./icon-192.png?v=3.2.5",
  "./logo-pokinder.png?v=3.2.5",
  "./js/data-demo.js?v=3.2.5",
  "./js/github-bridge.js?v=3.2.5"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

// Strict Network-First (cache: "no-store") : force toujours la dernière version en ligne,
// ne retombe sur le cache qu'en mode hors-ligne.
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Ne jamais mettre en cache version.json ni /data/
  if (url.pathname.endsWith("/delete.json")) {
    event.respondWith(new Response("[]", { status: 403, headers: { "Content-Type": "application/json" } }));
    return;
  }
  if (url.pathname.endsWith("/version.json") || url.pathname.includes("/data/") || url.pathname.includes("/users/")) {
    event.respondWith(fetch(event.request, { cache: "no-store" }));
    return;
  }

  const isAppShell =
    event.request.mode === "navigate" ||
    url.pathname.endsWith(".html") ||
    url.pathname.endsWith(".js") ||
    url.pathname.endsWith(".css");

  const netReq = isAppShell
    ? new Request(event.request, { cache: "no-store" })
    : event.request;

  event.respondWith(
    fetch(netReq)
      .then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
