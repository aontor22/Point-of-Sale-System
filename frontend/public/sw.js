// Zensoft POS service worker.
// It is intentionally conservative: no API caching and no fetch interception,
// so POS scanner transfer, auth, and live sales requests keep working exactly as before.
const SW_VERSION = "zensoft-pos-pwa-v1";

self.addEventListener("install", (_event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});
