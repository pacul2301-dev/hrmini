/* sw.js — Service worker HRMini: cangkang aplikasi tersedia offline; API Apps Script TIDAK pernah di-cache (data selalu segar & aman). */
const V = 'hrmini-v1.2.1';
const SHELL = ['./', 'index.html', 'css/style.css', 'manifest.json', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/favicon-32.png',
  'js/config.js', 'js/ikon.js', 'js/de-render.js', 'js/qr.js', 'js/api.js', 'js/ui.js', 'js/office.js', 'js/editor.js', 'js/app.js', 'js/hal-absensi.js', 'js/hal-beranda.js', 'js/hal-pengajuan.js', 'js/hal-karyawan.js', 'js/hal-gaji.js', 'js/hal-rekrut.js', 'js/hal-konten.js', 'js/hal-dokumen.js', 'js/hal-laporan.js', 'js/hal-setelan.js', 'js/ai-setup.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (u.hostname.endsWith('script.google.com') || u.hostname.endsWith('googleusercontent.com') || u.hostname.endsWith('accounts.google.com')) return;   // API & login: langsung ke jaringan
  if (u.origin !== location.origin) {                                                                       // font Google: cache saat dipakai
    if (/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) e.respondWith(caches.open(V).then(c => c.match(r).then(h => h || fetch(r).then(n => { c.put(r, n.clone()); return n; }).catch(() => h))));
    return;
  }
  if (r.mode === 'navigate') { e.respondWith(fetch(r).catch(() => caches.match('index.html'))); return; }   // dokumen: jaringan dulu, offline → cangkang
  if (/\/js\/config\.js$/.test(u.pathname)) { e.respondWith(fetch(r).then(x => { if (x.ok) caches.open(V).then(c => c.put(r, x.clone())); return x; }).catch(() => caches.match(r))); return; }   // config: jaringan dulu agar perbaikan langsung terbaca
  e.respondWith(caches.match(r).then(h => { const n = fetch(r).then(x => { if (x.ok) caches.open(V).then(c => c.put(r, x.clone())); return x; }).catch(() => h); return h || n; }));   // aset: cache dulu + perbarui di belakang
});
