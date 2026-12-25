// 앱 껍데기만 캐시한다. API·음성·서명 URL 은 절대 캐시하지 않는다.
const V = 'kdub-v1';
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(['/', '/rec-worklet.js', '/manifest.webmanifest'])).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || e.request.headers.has('range') || u.pathname.endsWith('.mp4')) return;
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(V).then((x) => x.put('/', c)); } return r; }).catch(() => caches.match('/'))); return; }
  if (/^\/(assets|clips)\//.test(u.pathname)) e.respondWith(caches.match(e.request).then((h) => h || fetch(e.request).then((r) => { if (r.status === 200) { const c = r.clone(); caches.open(V).then((x) => x.put(e.request, c)); } return r; })));
});
