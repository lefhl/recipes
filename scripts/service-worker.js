const root = self.registration.scope
const prefix = 'schepotka-app:' + root + ':'
const current = prefix + revision
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(current)
      await cache.addAll(
        files.map(
          (path) => new Request(new URL(path, root), { cache: 'reload' }),
        ),
      )
      await self.skipWaiting()
    })(),
  ),
)
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith(prefix) && key !== current) await caches.delete(key)
      }
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET' || !req.url.startsWith(root)) return
  const path =
    new URL(req.url).pathname.slice(new URL(root).pathname.length) ||
    'index.html'
  if (!files.includes(path)) return
  event.respondWith(
    (async () => {
      const cache = await caches.open(current)
      return (await cache.match(new URL(path, root))) || fetch(req)
    })(),
  )
})
