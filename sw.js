// อัปเดตเวอร์ชัน: เปลี่ยน APP_VERSION ให้ตรงกับ ?v= ใน index.html
const APP_VERSION = '5.0.1';
const STATIC_CACHE = `wayspot-static-v${APP_VERSION}`;
// ไลบรารีจาก CDN ล็อกเวอร์ชันใน URL อยู่แล้ว เลยใช้ cache เดียวข้ามเวอร์ชันแอปได้
const CDN_CACHE = 'wayspot-cdn-v1';
const KEEP_CACHES = [STATIC_CACHE, CDN_CACHE];

const v = `?v=${APP_VERSION}`;
const PRECACHE = [
  './',
  './index.html',
  './manifest.json',
  './img/icons/icon-192.png',
  './img/icons/icon-512.png',
  `./style.css${v}`,
  `./app.js${v}`,
  `./js/i18n-data.js${v}`,
  `./js/storage-manager.js${v}`,
  `./js/sync-provider.js${v}`,
  `./js/map-manager.js${v}`,
  `./js/ui-controller.js${v}`,
  `./js/collab-manager.js${v}`,
  `./js/poi-models.js${v}`,
  `./js/simulation-3d.js${v}`,
  `./js/live-poi-manager.js${v}`,
  `./js/changelog.js${v}`,
  `./js/custom-types.js${v}`,
  `./js/ui-shell.js${v}`,
  `./js/dpu-config.js${v}`,
  `./js/dpu-account.js${v}`,
];

// โฮสต์ของไลบรารี/ฟอนต์ที่ cache ได้ปลอดภัย (ไม่ใส่ API, tile แผนที่, auth)
const CDN_HOSTS = new Set([
  'unpkg.com',
  'cdn.jsdelivr.net',
  'cdnjs.cloudflare.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
]);
const isCdn = (url) =>
  CDN_HOSTS.has(url.hostname) ||
  (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/'));

// opaque = script ข้ามโดเมนที่โหลดแบบไม่มี CORS — ใช้งานได้แต่อ่าน status ไม่ได้
const cacheable = (res) => res && (res.ok || res.type === 'opaque');

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(STATIC_CACHE).then((cache) => cache.addAll(PRECACHE)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(
        names.filter((n) => !KEEP_CACHES.includes(n)).map((n) => caches.delete(n))
      ))
      .then(() => self.clients.claim())
  );
});

// HTML: network-first — ได้หน้าล่าสุดเสมอเมื่อออนไลน์ ใช้ของใน cache เฉพาะตอนออฟไลน์
async function networkFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put('./index.html', res.clone());
    return res;
  } catch (err) {
    return (await cache.match('./index.html')) || (await cache.match('./')) || Response.error();
  }
}

// ไฟล์ในเว็บเอง: stale-while-revalidate (เปลี่ยนเวอร์ชันผ่าน ?v= อยู่แล้ว)
async function staleWhileRevalidate(event, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(event.request);
  const network = fetch(event.request)
    .then((res) => {
      if (cacheable(res)) cache.put(event.request, res.clone());
      return res;
    })
    .catch(() => cached || Response.error());
  if (cached) {
    event.waitUntil(network.catch(() => {}));
    return cached;
  }
  return network;
}

// CDN: cache-first — URL มีเลขเวอร์ชันกำกับ เนื้อหาไม่เปลี่ยน
async function cacheFirst(request) {
  const cache = await caches.open(CDN_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const res = await fetch(request);
  if (cacheable(res)) cache.put(request, res.clone());
  return res;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (request.mode === 'navigate' && url.origin === self.location.origin) {
    event.respondWith(networkFirst(request));
  } else if (url.origin === self.location.origin) {
    event.respondWith(staleWhileRevalidate(event, STATIC_CACHE));
  } else if (isCdn(url)) {
    event.respondWith(cacheFirst(request));
  }
  // อย่างอื่น (Supabase, Firebase, Wayfarer/Campfire API, tile แผนที่) ปล่อยผ่าน network ตามปกติ
});
