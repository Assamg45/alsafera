const CACHE_NAME = 'alsafira-portal-v1';
const CORE_ASSETS = [
  './',
  './index.html',
  './emergency.html',
  './services.html',
  './offices.html',
  './calendar.html',
  './utilities.html',
  './lost-found.html',
  './villages.html',
  './bakeries-transit.html',
  './faq.html',
  './pharmacies.html',
  './track.html',
  './build/assets/app-M0EDXmGu.css',
  './build/assets/app-DE_aF0rz.js',
  './supabase-config.js',
  './i18n.js',
  './portal-supabase.js',
  './brand/safira-logo.png',
  './pwa/icon-1926e73.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS).catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Always bypass cache for Supabase API calls
  if (url.hostname.includes('supabase.co') || url.hostname.includes('telegram.org')) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200 && url.origin === location.origin) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
  );
});
