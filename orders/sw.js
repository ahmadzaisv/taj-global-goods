/* Made by build_orders.py - keeps Taj Orders working without internet. */
var VERSION = 'taj-orders-3a6942ddbf';
var FILES = [
 "./",
 "app.css?v=1d65938fab",
 "catalog.js?v=66e2020ab4",
 "markets.js?v=7cb1f39ee0",
 "invoice.js?v=fa53c87292",
 "app.js?v=71c9ee8d04",
 "img/logo.png",
 "img/p-black-mulberries.jpg",
 "img/p-black-raisins.jpg",
 "img/p-dried-figs.jpg",
 "img/p-khurmayi-senjed.jpg",
 "img/p-red-raisins.jpg",
 "img/p-shakarpara-apricots.jpg",
 "img/p-shangal-khani-raisins.jpg",
 "img/qr.png",
 "fonts/noto-arabic.woff2",
 "manifest.webmanifest",
 "../fonts/inter.woff2",
 "../fonts/cormorant.woff2",
 "../brand/icon-192.png",
 "../brand/favicon-32.png",
 "../brand/apple-touch-icon.png",
 "../brand/logo-horizontal.svg"
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) {
    return Promise.all(FILES.map(function (f) {
      return fetch(new Request(f, { cache: 'reload' })).then(function (r) {
        if (r.ok) return c.put(f, r);
      }).catch(function () {});
    }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('taj-orders-') === 0 && k !== VERSION; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    // the newest page when the internet is good, the saved one when it is slow or gone
    e.respondWith(new Promise(function (resolve) {
      var done = false;
      function fallback() {
        if (done) return;
        caches.match('./').then(function (r) { if (r && !done) { done = true; resolve(r); } });
      }
      var timer = setTimeout(fallback, 3500);
      fetch(req).then(function (r) {
        clearTimeout(timer);
        if (r.ok) {
          var copy = r.clone();
          caches.open(VERSION).then(function (c) { c.put('./', copy); });
        }
        if (!done) { done = true; resolve(r); }
      }).catch(function () {
        clearTimeout(timer);
        caches.match('./').then(function (r) {
          if (!done) { done = true; resolve(r || new Response('Offline', { status: 503 })); }
        });
      });
    }));
    return;
  }
  e.respondWith(caches.match(req).then(function (hit) {
    return hit || fetch(req).then(function (r) {
      if (r.ok && /\/orders\//.test(url.pathname)) {
        var copy = r.clone();
        caches.open(VERSION).then(function (c) { c.put(req, copy); });
      }
      return r;
    });
  }));
});
