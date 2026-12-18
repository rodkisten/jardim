/*
 * Jardim RSC migration.
 *
 * Retire the previous service worker without deleting
 * IndexedDB, localStorage or unrelated CacheStorage data.
 */

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      await self.clients.claim();
    })(),
  );
});

/*
 * Intentionally no fetch handler.
 *
 * Documents, RSC streams and authenticated API requests
 * must reach the current application.
 */
