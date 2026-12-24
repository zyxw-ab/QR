// 有網路時用最新版；沒網路或超過 2 秒未回應，改用手機裡的版本。
const CACHE = 'qr-v6';
const WAIT = 2000;
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'apple-touch-icon.png?v=9', 'icon-192.png?v=9', 'icon-512.png?v=9', 'icon-maskable-512.png?v=9', 'logo.png', 'share.png'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'}))))
    .then(() => self.skipWaiting())
));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('qr-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;

  const saved = caches.open(CACHE).then(c => c.match(req, {ignoreSearch: req.mode === 'navigate'}));
  const online = fetch(req).then(res => {
    if (res.ok) {
      const copy = res.clone();
      return caches.open(CACHE).then(c => c.put(req, copy)).then(() => res, () => res);
    }
    return res;
  });
  // 網路較慢時，畫面先用舊版，這次下載完仍會存起來供下次使用
  e.waitUntil(online.catch(() => {}));

  e.respondWith(saved.then(hit => {
    if (!hit) return online;
    if (req.mode !== 'navigate') return hit; // 圖示等小檔直接用手機版本，背景更新
    const slow = new Promise(done => setTimeout(() => done(hit), WAIT));
    return Promise.race([online.then(res => res.ok ? res : hit, () => hit), slow]);
  }));
});
