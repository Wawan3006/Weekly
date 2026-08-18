// ============================================================================
// service-worker.js — enables offline app-shell loading in weak-connectivity
// areas. CACHE_VERSION is stamped by build.js on every deploy so returning
// devices always pick up the newest app shell instead of a stale cache.
// ============================================================================
const CACHE_VERSION = 'v1787023123549';
const CACHE_NAME = `agro-weekly-${CACHE_VERSION}`;

const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './css/styles.css',
  './src/utils/utils.js',
  './src/utils/imageUtils.js',
  './src/services/db.js',
  './src/services/geo.js',
  './src/services/api.js',
  './src/services/auth.js',
  './src/services/sync.js',
  './src/services/activityStore.js',
  './src/services/reportStore.js',
  './src/services/reportGenerator.js',
  './src/services/exportService.js',
  './src/data-seed.js',
  './src/hooks/useOnlineStatus.js',
  './src/hooks/useWeek.js',
  './src/components/ui.js',
  './src/components/mapView.js',
  './src/forms/gpsCapture.js',
  './src/forms/photoCapture.js',
  './src/forms/activityForm.js',
  './src/forms/farmerVisitForm.js',
  './src/forms/farmPlotForm.js',
  './src/forms/trainingForm.js',
  './src/forms/supplierVisitForm.js',
  './src/pages/loginPage.js',
  './src/pages/homePage.js',
  './src/pages/weeklyReportPage.js',
  './src/pages/activitiesPage.js',
  './src/pages/farmersPage.js',
  './src/pages/trainingPage.js',
  './src/pages/suppliersPage.js',
  './src/pages/mapPage.js',
  './src/pages/reportsPage.js',
  './src/pages/managerDashboardPage.js',
  './src/pages/adminPage.js',
  './src/pages/profilePage.js',
  './src/app.js',
  './icons/icon-192.svg',
  './icons/icon-512.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Network-first for API calls (so data is always fresh when online), cache-first
// for the app shell (so the app opens instantly and works fully offline).
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/.netlify/functions/')) {
    event.respondWith(
      fetch(event.request).catch(() =>
        new Response(JSON.stringify({ error: 'offline', offline: true }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        })
      )
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((resp) => {
          if (event.request.method === 'GET' && resp.ok) {
            const clone = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return resp;
        })
        .catch(() => cached);
    })
  );
});
