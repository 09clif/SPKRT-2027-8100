// Daftar aset dan revisi diperbarui dengan tools/refresh.py.
const REVISION = '892bec54c6c2cb44'
const FILES = ["app.js", "assets/dishes.webp", "assets/icon-180.png", "assets/icon-192.png", "assets/icon-512.png", "assets/icons.svg", "assets/jakarta.woff2", "assets/logo.png", "assets/maluku.webp", "assets/variety.webp", "common.js", "data/spkrt.json", "details.js", "index.html", "manifest.webmanifest", "style.css", "takaran.js"]
const PREFIX = 'spkrt-2027-' + self.registration.scope + '-'
const CACHE = PREFIX + REVISION
const home = new URL('index.html', self.registration.scope).href
const known = new Set(FILES.map(file=>new URL(file,self.registration.scope).href))

self.addEventListener('install', event=>{
  event.waitUntil((async()=>{
    const cache = await caches.open(CACHE)
    await cache.addAll(FILES.map(path=>new Request(path,{cache:'reload'})))
    await self.skipWaiting()
  })())
})
self.addEventListener('activate', event=>{
  event.waitUntil((async()=>{
    const old = (await caches.keys()).filter(key=>key.startsWith(PREFIX) && key !== CACHE)
    await Promise.all(old.map(key=>caches.delete(key)))
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', event=>{
  const request = event.request
  if(request.method !== 'GET') return
  const url = new URL(request.url)
  url.search=''
  url.hash=''
  const target = url.href===self.registration.scope && request.mode==='navigate' ? home : url.href
  if(!known.has(target)) return
  event.respondWith((async()=>{
    const cached = await caches.match(target,{cacheName:CACHE})
    return cached || fetch(request)
  })())
})
