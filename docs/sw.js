// 第一次開要下載；之後秒開：資料檔先用手機裡的、背景再更新（下次開就是新的）；畫面本身先走網路，3 秒沒回應就用快取
const C = 'ks-v21';
self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(['./', 'index.html', 'data/subjects.json', 'data/qs.json'])));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(x => x !== C).map(x => caches.delete(x)))));
  self.clients.claim();
});
const save = (req, r) => { if (r.ok) { const cp = r.clone(); caches.open(C).then(c => c.put(req, cp)); } return r; };
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const key = new Request(u.origin + u.pathname);
  if (u.pathname.endsWith('.enc')) {             // 加密資料：網路優先（換鑰匙後一定拿到新版），離線才用快取
    e.respondWith(fetch(e.request).then(r => save(key, r)).catch(() => caches.match(key)));
    return;
  }
  if (u.pathname.includes('/data/')) {           // 資料：快取優先＋背景更新
    e.respondWith(caches.match(key).then(hit => {
      const net = fetch(e.request).then(r => save(key, r));
      if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
      return net;
    }));
    return;
  }
  const net = fetch(e.request).then(r => save(key, r));
  const slow = new Promise(ok => setTimeout(ok, 3000)).then(() => caches.match(key)).then(r => r || net);
  e.respondWith(Promise.race([net.catch(() => caches.match(key)), slow]));
});
