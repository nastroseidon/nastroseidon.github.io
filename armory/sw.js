// This app moved to https://play.nicksmith.app/armory/. This replacement service worker clears the
// copy that phones and browsers saved from nicksmith.app/armory/, removes itself and sends open pages
// to the new address.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map((key) => caches.delete(key)));
    await self.registration.unregister();
    const pages = await self.clients.matchAll({ type: 'window' });
    for (const page of pages) {
      const url = new URL(page.url);
      page.navigate('https://play.nicksmith.app' + url.pathname + url.search + url.hash).catch(() => {});
    }
  })());
});
