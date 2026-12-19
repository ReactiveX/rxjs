// The previous rxjs.dev (an Angular app) registered an Angular service worker
// at this URL. Browsers that still have it installed check this file for
// updates. This replacement unregisters that worker and clears its caches, so
// returning visitors load the VitePress site instead of a cached Angular one.
self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key.startsWith('ngsw:')).map((key) => caches.delete(key)));
      await self.registration.unregister();
      const clients = await self.clients.matchAll({ type: 'window' });
      for (const client of clients) {
        client.navigate(client.url);
      }
    })()
  );
});
