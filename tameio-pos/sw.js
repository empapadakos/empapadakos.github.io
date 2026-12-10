const app = new URL('./', self.location.href);

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.mode !== 'navigate' || request.method !== 'GET') return;

  const target = new URL(request.url);
  if (target.origin !== app.origin ||
      ![app.pathname, app.pathname + 'index.html'].includes(target.pathname)) return;

  event.respondWith(fetch(request, { cache: 'no-cache' }).catch(() => new Response(
    '<!doctype html><html lang="el"><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>Ταμείο POS</title>' +
    '<style>body{margin:0;padding:32px;background:#1c1e21;color:#fff;font:1rem system-ui}' +
    'main{max-width:28rem;margin:10vh auto}a{color:#8fcbff}</style>' +
    '<main><h1>Χρειάζεται σύνδεση</h1>' +
    '<p>Συνδέσου στο ίντερνετ για να χρησιμοποιήσεις το ταμείο.</p>' +
    '<p><a href="./">Δοκίμασε ξανά</a></p></main></html>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
  )));
});
