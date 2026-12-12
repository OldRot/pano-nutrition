const CACHE = 'pano-shell-v4'
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './icons/icon-180.svg',
  './icons/icon-167.svg',
  './icons/icon-152.svg',
  './icons/icon-120.svg',
  './icons/icon-76.svg',
  './icons/icon-60.svg',
  './icons/icon-58.svg',
  './icons/icon-40.svg',
  './icons/icon-29.svg',
  './icons/icon-192.svg',
  './icons/icon-512.svg',
  './splash/splash-2048x2732.svg',
  './splash/splash-1668x2388.svg',
  './splash/splash-1536x2148.svg',
  './splash/splash-1125x2436.svg',
  './splash/splash-1242x2688.svg',
  './splash/splash-828x1792.svg',
  './splash/splash-750x1334.svg',
  './splash/splash-640x1136.svg'
]

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return
  const url = new URL(event.request.url)
  // Same-origin API requests (if any) should not be cached by the app shell.
  if (url.pathname.endsWith('/api/analyze') || url.pathname.endsWith('/api/suggest')) return

  event.respondWith(
    fetch(event.request).then((response) => {
      const copy = response.clone()
      caches.open(CACHE).then((cache) => cache.put(event.request, copy))
      return response
    }).catch(() => caches.match(event.request).then((cached) => cached || caches.match('./index.html')))
  )
})
