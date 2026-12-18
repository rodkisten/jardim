/*
 * Jardim RSC transition service worker.
 *
 * Never cache authenticated documents or RSC streams.
 * Preserve IndexedDB, localStorage and user drafts.
 */

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") {
    event.waitUntil(self.skipWaiting());
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith("jardim-shell-")) {
          await caches.delete(key);
        }
      }

      await self.clients.claim();
    })(),
  );
});
