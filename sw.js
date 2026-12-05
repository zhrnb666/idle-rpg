const prefix = 'fanren:' + self.registration.scope + ':'
const cacheName = prefix + '__CACHE_VERSION__'
const base = self.registration.scope
const home = new URL('./index.html', base).href
const files = [
  './index.html', './style.css', './manifest.webmanifest',
  './game/app.js', './game/engine.js', './game/numbers.js', './game/storage.js', './game/world.js', './game/worker.js',
  './assets/mountains.webp', './assets/icon-192.png', './assets/icon-512.png', './assets/apple-touch-icon.png'
].map(path => new URL(path, base).href)
const assets = new Set(files)

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName)
    await cache.addAll(files.map(url => new Request(url, { cache: 'reload' })))
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names.filter(name => name.startsWith(prefix) && name !== cacheName).map(name => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith(base)) return
  if (request.mode === 'navigate') {
    const url = new URL(request.url)
    if (url.pathname !== new URL(base).pathname && url.pathname !== new URL(home).pathname) return
    event.respondWith(caches.open(cacheName).then(cache => cache.match(home)).then(response => response || fetch(request)))
  } else if (assets.has(request.url)) {
    event.respondWith(caches.open(cacheName).then(cache => cache.match(request)).then(response => response || fetch(request)))
  }
})
