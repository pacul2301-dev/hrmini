/* app.js — kerangka aplikasi: sesi & layar masuk, router hash, sidebar/topbar/bottom-nav, notifikasi, pencarian global,
   halaman publik (persetujuan via email, verifikasi dokumen), penghangat server, penjaga offline. */
(function () {
  var H = window.Halaman = {}, A = window.Aplikasi = { me: null, boot: null }, bersih = [], cur = null;
  var ROOT = document.getElementById('root');
  function parse() { var h = location.hash.replace(/^#\/?/, ''), p = h.split('?'), qs = {}; (p[1] || '').split('&').forEach(function (x) { if (!x) return; var kv = x.split('='); qs[decodeURIComponent(kv[0])] = decodeURIComponent((kv[1] || '').replace(/\+/g, ' ')); }); return { id: p[0] || '', q: qs }; }
  function nav(id, q) { var s = Object.keys(q || {}).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(q[k]); }).join('&'); var h = '#/' + id + (s ? '?' + s : ''); if (location.hash === h) route(); else location.hash = h; }
  A.nav = nav;
  var PRIORITAS = ['beranda', 'absensi', 'pengajuan', 'penggajian', 'karyawan', 'pengumuman', 'sop'];
  function adaPeran(r) { return A.me && A.me.roles.indexOf(r) >= 0; }
  A.adaPeran = adaPeran; A.admin = function () { return adaPeran('admin'); };

  /* ---------- Layar masuk ---------- */
  function layarMasuk(pesan) {
    document.title = 'Masuk — ' + CFG.APP_NAME; U.tutupSemuaModal(); A.me = null; A.boot = null;
    ROOT.innerHTML = (CFG.DEMO ? '<div class="demo-badge">MODE DEMO — data contoh di memori browser. Isi GAS_URL di js/config.js untuk memakai backend Anda.</div>' : '') +
      '<div class="login-wrap"><div class="login-kiri"><span class="pil putih" style="font-size:12px;padding:4px 14px"><span class="dot" style="background:#2bc55e"></span>HRIS PLATFORM TERPADU</span><h1>HR WORK,<br>MADE SIMPLE.</h1><p class="redup" style="max-width:480px;font-size:16px">Kelola absensi, pengajuan cuti, dan penggajian tim dalam satu dasbor yang cepat, rapi, dan tanpa ribet.</p>' +
      '<div class="fitur-login"><div class="kartu kuning"><div class="kepala"><span style="width:28px">' + ik('clock') + '</span><span class="pil putih">REAL-TIME</span></div><h3>ABSENSI &amp; CUTI</h3><p style="margin:6px 0 0">Persetujuan instan dalam hitungan detik.</p></div><div class="kartu navy"><div class="kepala"><span style="width:28px;color:#fdd739">' + ik('money') + '</span><span class="pil">OTOMATIS</span></div><h3>PAYROLL AKURAT</h3><p style="margin:6px 0 0">Slip gaji &amp; potongan terhitung otomatis.</p></div></div></div>' +
      '<form class="login-kartu" id="f-masuk" novalidate><a class="logo" style="display:inline-flex;margin-bottom:14px" href="#/">' + ik('bolt') + CFG.APP_NAME + '</a><h2 style="font-size:26px;text-transform:none;font-family:var(--f-judul)">Masuk ke Akun Anda</h2><p class="redup" style="margin:4px 0 18px">Gunakan email perusahaan yang terdaftar.</p>' +
      '<div id="m-galat"></div><div class="fg"><label class="fl" for="m-email">Email</label><input id="m-email" type="email" autocomplete="username" inputmode="email" required></div><div class="fg"><label class="fl" for="m-sandi">Kata Sandi</label><div class="pw-bungkus"><input id="m-sandi" type="password" autocomplete="current-password" required><button type="button" data-lihat aria-label="Tampilkan kata sandi">' + ik('eye') + '</button></div></div>' +
      '<button class="btn merah blok besar" id="m-kirim" type="submit">Masuk ' + ik('arrow') + '</button><div id="g-btn" style="margin-top:14px;display:flex;justify-content:center"></div><p class="tengah" style="margin:16px 0 0"><a href="#" id="lupa" style="color:var(--ink);font-weight:700">Lupa kata sandi?</a></p><div id="demo-akun"></div></form></div>';
    U.form.pasang(ROOT); var f = U.q('#f-masuk'), gal = U.q('#m-galat'); if (pesan) gal.innerHTML = '<div class="kotak-galat" role="alert">' + ik('alert') + '<span>' + esc(pesan) + '</span></div>';
    function kirim(email, sandi) { gal.innerHTML = ''; var b = U.q('#m-kirim'); b.classList.add('memuat'); b.disabled = true; return API.masuk(email, sandi).then(function (d) { A.me = d.me; return mulaiApp(); }, function (e) { gal.innerHTML = '<div class="kotak-galat" role="alert">' + ik('alert') + '<span>' + esc(e.message) + '</span></div>'; b.classList.remove('memuat'); b.disabled = false; U.q('#m-sandi').focus(); }); }
    f.addEventListener('submit', function (e) { e.preventDefault(); var em = U.q('#m-email').value.trim(), sd = U.q('#m-sandi').value; if (!em || !sd) { gal.innerHTML = '<div class="kotak-galat" role="alert">' + ik('alert') + '<span>Email dan kata sandi wajib diisi.</span></div>'; return; } kirim(em, sd); });
    U.q('#lupa').onclick = function (e) { e.preventDefault(); U.modal({ judul: 'Lupa kata sandi?', lebar: 'sempit', isi: '<p>Demi keamanan, kata sandi diatur ulang oleh <b>Admin HR</b>. Hubungi Admin HR perusahaan Anda; Anda akan menerima kata sandi sementara dan dapat menggantinya setelah masuk.</p>', tombol: [{ teks: 'Mengerti', kelas: 'kuning' }] }); };
    if (CFG.DEMO) API.r('sistem.ping', {}, { ttl: 0 }).catch(function () { }).then(function () { return window.__DEMO ? window.__DEMO.akun : null; }).then(function (ak) { if (!ak) return; U.q('#demo-akun').innerHTML = '<div class="kotak-info" style="margin-top:16px"><b>Coba cepat sebagai:</b><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">' + ak.map(function (a, i) { return '<button type="button" class="btn kecil" data-demo="' + i + '">' + esc(a.label) + '</button>'; }).join('') + '</div></div>'; U.qa('[data-demo]').forEach(function (b) { b.onclick = function () { var a = ak[+b.dataset.demo]; U.q('#m-email').value = a.email; U.q('#m-sandi').value = a.sandi; kirim(a.email, a.sandi); }; }); });
    API.publik('auth.config', {}).then(function (c) { if (c && c.google && !document.getElementById('gis')) { var s = document.createElement('script'); s.id = 'gis'; s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = function () { try { google.accounts.id.initialize({ client_id: c.google, callback: function (r) { API.google(r.credential).then(function (d) { A.me = d.me; mulaiApp(); }, function (e) { gal.innerHTML = '<div class="kotak-galat">' + esc(e.message) + '</div>'; }); } }); google.accounts.id.renderButton(U.q('#g-btn'), { theme: 'outline', size: 'large', text: 'signin_with', width: 300 }); } catch (e) { } }; document.head.appendChild(s); } }).catch(function () { });
    setTimeout(function () { var e = U.q('#m-email'); e && e.focus(); }, 50);
  }
  API.on('habis', function () { if (A.me) { API.hapusSesi(); layarMasuk('Sesi Anda berakhir. Silakan masuk kembali.'); } });
  API.on('keluar', function () { layarMasuk(); });

  /* ---------- Kerangka ---------- */
  function menuHtml(menu, aktif) { return menu.map(function (m) { return '<button class="menu-item' + (m.id === aktif ? ' aktif' : '') + '" data-nav="' + m.id + '" aria-label="' + esc(m.label) + '"' + (m.id === aktif ? ' aria-current="page"' : '') + '>' + ik(m.ikon) + '<span>' + esc(m.label) + '</span>' + (m.id === 'pengajuan' && A.boot.badge.pengajuan ? '<span class="titik" data-badge-png>' + A.boot.badge.pengajuan + '</span>' : '') + '</button>'; }).join(''); }
  function bangunShell(b) {
    var logo = b.branding.logo ? '<img alt="" id="logo-img" src="" style="display:none">' : '';
    ROOT.innerHTML = '<div id="bar-offline"></div>' + (CFG.DEMO ? '<div class="demo-badge">MODE DEMO — data contoh di memori browser (hilang saat muat ulang)</div>' : '') +
      '<div class="app"><header class="topbar"><a class="logo" href="#/beranda" aria-label="Beranda">' + logo + ik('bolt') + '<span id="nama-app">' + esc(b.branding.nama && b.branding.nama.length <= 12 ? b.branding.nama : CFG.APP_NAME) + '</span></a>' +
      '<div class="cari"><span>' + ik('search') + '</span><input id="cari-global" type="search" placeholder="Cari karyawan, pengajuan, SOP…  ( / )" aria-label="Pencarian global" autocomplete="off"><div class="hasil-cari sembunyi" id="hasil-cari" role="listbox"></div></div><span class="spasi"></span>' +
      '<div style="position:relative"><button class="ikon-btn" id="b-notif" aria-label="Notifikasi" aria-haspopup="true">' + ik('bell') + '<span class="titik sembunyi" id="n-notif"></span></button></div><button class="ikon-btn" id="b-help" aria-label="Bantuan">' + ik('help') + '</button><span id="b-profil" role="button" tabindex="0" aria-label="Profil">' + U.avatar(A.me.nama, '') + '</span></header>' +
      '<aside class="sidebar"><nav id="nav-samping" aria-label="Menu utama">' + menuHtml(b.menu, '') + '<div class="menu-pisah"></div><button class="btn-absen-side" id="b-absen-cepat">' + ik('login') + 'Absen Sekarang</button></nav><p class="kecil redup tengah" style="margin:12px 0 0" id="stat-api">v' + CFG.VERSI + '</p></aside>' +
      '<main id="main" tabindex="-1" aria-live="polite"></main></div><nav class="bottom-nav" id="nav-bawah" aria-label="Menu"></nav><div class="toast-area" id="toasts" aria-live="polite"></div>';
    if (b.branding.logo) API.r('setting.logo', {}, { ttl: 3600 }).then(function (l) { var i = U.q('#logo-img'); if (i && l.data) { i.src = l.data; i.style.display = 'block'; } }).catch(function () { });
    if (!A.menuAbsen) A.menuAbsen = true; bangunNavBawah(); pasangKejadian(); perbaruiBadge();
  }
  function bangunNavBawah() {
    var m = A.boot.menu, ada = {}; m.forEach(function (x) { ada[x.id] = x; }); var utama = PRIORITAS.filter(function (i) { return ada[i]; }).slice(0, 4).map(function (i) { return ada[i]; }); A.utama = utama;
    U.q('#nav-bawah').innerHTML = utama.map(function (x) { return '<button data-nav="' + x.id + '" aria-label="' + esc(x.label) + '">' + ik(x.ikon) + '<span>' + esc(x.id === 'penggajian' && !A.admin() ? 'Slip' : x.label) + '</span>' + (x.id === 'pengajuan' && A.boot.badge.pengajuan ? '<span class="titik" data-badge-png>' + A.boot.badge.pengajuan + '</span>' : '') + '</button>'; }).join('') + '<button data-lainnya aria-label="Menu lainnya">' + ik('menu') + '<span>Lainnya</span></button>';
  }
  function perbaruiBadge() {
    var n = A.boot.badge.notif, e = U.q('#n-notif'); if (e) { e.textContent = n > 9 ? '9+' : n; e.classList.toggle('sembunyi', !n); }
    U.qa('[data-badge-png]').forEach(function (x) { x.remove(); }); if (A.boot.badge.pengajuan) U.qa('[data-nav="pengajuan"]').forEach(function (b) { b.insertAdjacentHTML('beforeend', '<span class="titik" data-badge-png>' + A.boot.badge.pengajuan + '</span>'); });
  }
  function menuAktif(id) { U.qa('[data-nav]').forEach(function (b) { var on = b.dataset.nav === id; b.classList.toggle('aktif', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }); }
  function pasangKejadian() {
    var r = ROOT;
    r.onclick = function (e) {
      var n = e.target.closest('[data-nav]'); if (n && !e.defaultPrevented) { e.preventDefault(); var pop = U.q('.menu-pop'); pop && pop.remove(); nav(n.dataset.nav); return; }
      if (e.target.closest('[data-lainnya]')) { menuLainnya(); return; } if (e.target.closest('#b-notif')) { bukaNotif(); return; } if (e.target.closest('#b-help')) { bantuan(); return; } if (e.target.closest('#b-profil')) { profil(); return; } if (e.target.closest('#b-absen-cepat')) { nav('beranda', { absen: 1 }); return; }
      if (!e.target.closest('.menu-pop') && !e.target.closest('#b-notif')) { var p = U.q('.menu-pop'); p && p.remove(); } if (!e.target.closest('.cari')) { var hc = U.q('#hasil-cari'); hc && hc.classList.add('sembunyi'); }
    };
    r.onkeydown = function (e) { if (e.target.id === 'b-profil' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); profil(); } };
    var pre = function (e) { var n = e.target.closest && e.target.closest('[data-nav]'); if (n && H[n.dataset.nav] && H[n.dataset.nav].prefetch) API.prefetch(H[n.dataset.nav].prefetch(A.me) || []); }; r.addEventListener('mouseover', pre); r.addEventListener('touchstart', pre, { passive: true });
    var ci = U.q('#cari-global'); ci.addEventListener('input', U.debounce(function () { cariGlobal(ci.value); }, 120)); ci.addEventListener('focus', function () { siapCari(); if (ci.value) cariGlobal(ci.value); }); ci.addEventListener('keydown', function (e) { var hc = U.q('#hasil-cari'), it = U.qa('button', hc), i = it.findIndex(function (x) { return x.classList.contains('aktif'); }); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (i >= 0) it[i].classList.remove('aktif'); i = e.key === 'ArrowDown' ? Math.min(it.length - 1, i + 1) : Math.max(0, i - 1); if (it[i]) it[i].classList.add('aktif'); } else if (e.key === 'Enter') { var a = it[i >= 0 ? i : 0]; if (a) a.click(); } else if (e.key === 'Escape') { hc.classList.add('sembunyi'); ci.blur(); } });
    document.onkeydown = function (e) { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !U.q('.tirai')) { e.preventDefault(); var c = U.q('#cari-global'); c && c.focus(); } };
  }
  function menuLainnya() {
    var sisa = A.boot.menu.filter(function (m) { return A.utama.indexOf(m) < 0; });
    var m = U.modal({ judul: 'Menu Lainnya', lebar: 'sempit', isi: '<div class="aksi-cepat">' + sisa.map(function (x) { return '<button data-go="' + x.id + '">' + ik(x.ikon) + esc(x.label) + ik('chevron') + '</button>'; }).join('') + '<button data-profil>' + ik('user') + 'Profil &amp; Kata Sandi' + ik('chevron') + '</button><button data-keluar style="background:#ffdad6">' + ik('logout') + 'Keluar' + ik('chevron') + '</button></div>' });
    m.el.onclick = function (e) { var g = e.target.closest('[data-go]'); if (g) { m.tutup(true); nav(g.dataset.go); } if (e.target.closest('[data-profil]')) { m.tutup(true); profil(); } if (e.target.closest('[data-keluar]')) { m.tutup(true); keluar(); } };
  }
  function keluar() { API.w('auth.keluar', {}).catch(function () { }).then(function () { API.keluar(); }); }

  /* ---------- Notifikasi, profil, bantuan ---------- */
  function bukaNotif() {
    var ada = U.q('.menu-pop'); if (ada) { ada.remove(); return; } var p = document.createElement('div'); p.className = 'menu-pop'; p.innerHTML = '<div class="kepala-pop">Notifikasi</div><div id="n-isi" style="padding:12px">' + U.skel(3) + '</div>'; U.q('#b-notif').parentNode.appendChild(p);
    API.swr('notif.inapp', {}, function (l) { var c = U.q('#n-isi'); if (!c) return; c.style.padding = '0'; c.innerHTML = l.length ? l.map(function (n, i) { return '<button class="item" data-n="' + i + '">' + ik(n.tipe === 'persetujuan' ? 'clipboard' : n.tipe === 'pengumuman' ? 'megaphone' : n.tipe === 'kontrak' ? 'alert' : 'undo') + '<span><b>' + esc(n.judul) + '</b><br><span class="redup kecil">' + esc(n.teks) + '</span></span></button>'; }).join('') : '<div class="kosong" style="padding:24px">' + ik('check') + '<b>Semua beres</b>Tidak ada notifikasi baru.</div>'; U.qa('[data-n]', c).forEach(function (b) { b.onclick = function () { var n = l[+b.dataset.n]; p.remove(); nav(n.tujuan, n.ref ? { id: n.ref } : {}); }; }); }).catch(function () { });
  }
  function profil() {
    var me = A.me, m = U.modal({ judul: 'Profil Saya', lebar: 'sempit', isi: '<div style="display:flex;gap:14px;align-items:center;margin-bottom:14px">' + U.avatar(me.nama, true) + '<div><h3 style="margin:0">' + esc(me.nama) + '</h3><div class="redup">' + esc(A.boot.me.jabatan || '') + (A.boot.me.departemen ? ' · ' + esc(A.boot.me.departemen) : '') + '</div><div style="margin-top:6px">' + A.boot.peran.map(function (p) { return U.pil(p, 'kuning'); }).join(' ') + '</div></div></div><div class="redup kecil" style="margin-bottom:8px">' + esc(me.email || '') + '</div><h4 style="margin:14px 0 8px">Ganti Kata Sandi</h4><form id="f-sandi" novalidate>' + U.form.html([{ k: 'lama', l: 'Kata sandi lama', t: 'password', ac: 'current-password', p: true, wj: true }, { k: 'baru', l: 'Kata sandi baru (min. 8 karakter)', t: 'password', ac: 'new-password', p: true, wj: true }, { k: 'ulang', l: 'Ulangi kata sandi baru', t: 'password', ac: 'new-password', p: true, wj: true }]) + '</form>', tombol: [{ teks: 'Keluar', ikon: 'logout', kelas: '', aksi: function () { keluar(); } }, { teks: 'Ganti Sandi', kelas: 'merah', tutup: false, aksi: function (mm) { var f = U.q('#f-sandi', mm.el), v = U.form.baca(f, [{ k: 'lama' }, { k: 'baru' }, { k: 'ulang' }]); if (v.baru !== v.ulang) { U.form.galat(f, { fields: { ulang: 'Tidak sama dengan kata sandi baru.' } }); return false; } return API.w('auth.ganti_sandi', { lama: v.lama, baru: v.baru }).then(function (d) { API.gantiToken(d.token); U.ok('Kata sandi diganti.'); mm.tutup(true); return false; }, function (e) { U.form.galat(f, e); return false; }); } }] });
    U.form.pasang(m.el);
  }
  function bantuan() {
    U.modal({ judul: 'Bantuan', isi: '<div class="grid g2"><div><h4>Pintasan</h4><p><span class="pil putih">/</span> fokus ke pencarian<br><span class="pil putih">Esc</span> tutup dialog<br><span class="pil putih">↑ ↓ Enter</span> pilih hasil pencarian</p></div><div><h4>Tips</h4><p>Pasang HRMini di layar utama: menu browser → <b>Tambahkan ke layar utama</b> / <b>Install app</b>. Absen butuh izin lokasi (dan kamera bila lokasi mewajibkan selfie).</p></div></div><div class="kotak-info">Butuh bantuan akun atau data? Hubungi Admin HR perusahaan Anda.</div><p class="kecil redup">' + CFG.APP_NAME + ' v' + CFG.VERSI + '</p>', tombol: [{ teks: 'Tutup', kelas: 'kuning' }] });
  }

  /* ---------- Pencarian global (data diambil dari cache; tanpa panggilan baru bila sudah ada) ---------- */
  var idx = null;
  function siapCari() {
    if (idx) return; idx = { kar: [], png: [], sop: [] };
    if (adaPeran('admin') || adaPeran('approver')) API.r('kar.list', {}, { ttl: 120, prefetch: true }).then(function (l) { idx.kar = l; }).catch(function () { });
    if (!adaPeran('pkl')) API.r('pengajuan.list', { lingkup: adaPeran('admin') ? 'semua' : 'saya' }, { ttl: 120, prefetch: true }).then(function (l) { idx.png = l; }).catch(function () { });
    API.r('sop.list', {}, { ttl: 300 }).then(function (l) { idx.sop = l; }).catch(function () { });
  }
  API.on('ubah', function () { idx = null; });
  function cariGlobal(q) {
    var hc = U.q('#hasil-cari'); q = q.trim().toLowerCase(); if (!q) { hc.classList.add('sembunyi'); return; } siapCari(); var out = [], ok = function (s) { return String(s || '').toLowerCase().indexOf(q) >= 0; };
    A.boot.menu.forEach(function (m) { if (ok(m.label)) out.push({ ik: m.ikon, t: 'Buka ' + m.label, s: 'Menu', go: [m.id] }); });
    idx.kar.filter(function (k) { return ok(k.nama) || ok(k.id_karyawan) || ok(k.jabatan) || ok(k.departemen); }).slice(0, 5).forEach(function (k) { out.push({ ik: 'user', t: k.nama, s: k.jabatan + ' · ' + k.id_karyawan, go: ['karyawan', { id: k.id_karyawan }] }); });
    idx.png.filter(function (p) { return ok(p.pemohon_nama) || ok(p.jenis_label) || ok(p.id_pengajuan); }).slice(0, 4).forEach(function (p) { out.push({ ik: 'clipboard', t: p.pemohon_nama + ' — ' + p.jenis_label, s: p.status + ' · ' + U.tgl(p.tgl_mulai, true), go: ['pengajuan', { id: p.id_pengajuan }] }); });
    idx.sop.filter(function (s) { return ok(s.judul) || ok(s.kategori); }).slice(0, 3).forEach(function (s) { out.push({ ik: 'book', t: s.judul, s: 'SOP · ' + (s.kategori || ''), go: ['sop', { id: s.id_sop }] }); });
    hc.innerHTML = out.length ? out.slice(0, 10).map(function (o, i) { return '<button data-r="' + i + '" role="option">' + ik(o.ik) + '<span><b>' + esc(o.t) + '</b><br><span class="redup kecil">' + esc(o.s) + '</span></span></button>'; }).join('') : '<div class="kosong" style="padding:18px">Tidak ada hasil untuk "' + esc(q) + '".</div>'; hc.classList.remove('sembunyi');
    U.qa('[data-r]', hc).forEach(function (b) { b.onclick = function () { var o = out[+b.dataset.r]; hc.classList.add('sembunyi'); U.q('#cari-global').value = ''; nav(o.go[0], o.go[1]); }; });
  }

  /* ---------- Router ---------- */
  function route() {
    var r = parse(); if (r.id === 'aksi' || r.id === 'verif') return publik(r); if (!A.me || !A.boot) return;
    var id = r.id, izin = A.boot.menu.map(function (m) { return m.id; }); if (!id || (izin.indexOf(id) < 0 && id !== 'profil')) { return nav('beranda'); }
    if (id === 'profil') return profil();
    bersih.forEach(function (f) { try { f(); } catch (e) { } }); bersih = []; var main = U.q('#main'); if (!main) return; var pg = H[id]; menuAktif(id);
    var label = (A.boot.menu.filter(function (m) { return m.id === id; })[0] || {}).label || id; document.title = label + ' — ' + CFG.APP_NAME;
    cur = id; main.innerHTML = ''; window.scrollTo(0, 0);
    if (!pg) { main.innerHTML = U.kosong('Halaman belum tersedia', id); return; }
    try { var ctx = { el: main, q: r.q, me: A.me, boot: A.boot, nav: nav, bersih: function (f) { bersih.push(f); }, label: label }; var x = pg.render(ctx); if (typeof x === 'function') bersih.push(x); if (x && x.catch) x.catch(galatHal); } catch (e) { galatHal(e); }
    var mm = U.q('#main'); mm && mm.focus({ preventScroll: true });
  }
  function galatHal(e) { console.error(e); var m = U.q('#main'); if (m) m.innerHTML = '<div class="kartu"><div class="kotak-galat">' + ik('alert') + '<span>' + esc(e && e.message || 'Halaman gagal dimuat.') + '</span></div><button class="btn" onclick="location.reload()">' + ik('refresh') + 'Muat ulang</button></div>'; }
  A.galatHal = galatHal; A.segarkan = route;

  /* ---------- Halaman publik ---------- */
  function publik(r) {
    ROOT.innerHTML = (CFG.DEMO ? '<div class="demo-badge">MODE DEMO</div>' : '') + '<div style="max-width:560px;margin:6vh auto;padding:0 16px"><a class="logo" style="display:inline-flex;margin-bottom:16px" href="#/">' + ik('bolt') + CFG.APP_NAME + '</a><div id="pub" class="kartu" style="padding:24px">' + U.skel(3) + '</div></div><div class="toast-area" id="toasts"></div>'; var c = U.q('#pub');
    if (r.id === 'verif') return verifikasi(c, r.q.k || '');
    var token = r.q.t || '', k = r.q.k === 'tolak' ? 'tolak' : 'setuju';
    API.publik('approval.info', { token: token }).then(function (d) {
      c.innerHTML = '<h2>Persetujuan ' + esc(d.jenis) + '</h2><div class="kotak-info" style="margin-top:12px"><b>' + esc(d.pemohon) + '</b> ' + (d.jabatan ? '(' + esc(d.jabatan) + ')' : '') + '<br>Tanggal: <b>' + esc(d.tanggal) + '</b><br>' + (d.alasan ? 'Alasan: ' + esc(d.alasan) + '<br>' : '') + (d.nominal ? 'Nominal: <b>' + U.rp(d.nominal) + '</b><br>' : '') + (d.peserta ? 'Peserta: ' + d.peserta + ' orang<br>' : '') + '<span class="redup kecil">Jenjang ' + d.level + ' dari ' + d.total_level + ' · untuk ' + esc(d.approver) + '</span></div><div class="fg"><label class="fl" for="cat">Catatan ' + (k === 'tolak' ? '<span class="wj">* (wajib saat menolak)</span>' : '(opsional)') + '</label><textarea id="cat" rows="3"></textarea><div class="pesan-salah" id="cat-e"></div></div><div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn hijau besar" data-k="setuju" style="flex:1">' + ik('check') + 'Setujui</button><button class="btn merah besar" data-k="tolak" style="flex:1">' + ik('x') + 'Tolak</button></div><p class="bantuan">Tautan ini hanya berlaku sekali dan akan kedaluwarsa pada ' + esc(d.kedaluwarsa) + '.</p>';
      U.qa('[data-k]', c).forEach(function (b) { b.onclick = function () { var kep = b.dataset.k, cat = U.q('#cat').value.trim(); if (kep === 'tolak' && cat.length < 3) { U.q('#cat-e').textContent = 'Isi alasan penolakan.'; return; } b.classList.add('memuat'); U.qa('[data-k]', c).forEach(function (x) { x.disabled = true; }); API.publik('approval.putus', { token: token, keputusan: kep, catatan: cat }).then(function (h) { c.innerHTML = '<div class="tengah"><div class="tombol-email-ok">' + (kep === 'setuju' ? '✅' : '🚫') + '</div><h2>' + (kep === 'setuju' ? (h.status === 'Disetujui' ? 'Disetujui' : 'Diteruskan') : 'Ditolak') + '</h2><p>' + (kep === 'setuju' ? (h.status === 'Disetujui' ? 'Pengajuan telah disetujui sepenuhnya. Pemohon akan diberi tahu.' : 'Keputusan Anda tercatat. Pengajuan diteruskan ke jenjang berikutnya.') : 'Keputusan Anda tercatat. Pemohon akan diberi tahu beserta alasannya.') + '</p><a class="btn kuning" href="#/">Buka aplikasi</a></div>'; }, function (e) { c.insertAdjacentHTML('afterbegin', '<div class="kotak-galat">' + ik('alert') + '<span>' + esc(e.message) + '</span></div>'); U.qa('[data-k]', c).forEach(function (x) { x.disabled = false; x.classList.remove('memuat'); }); }); }; });
      if (r.q.k) { var pre = U.q('[data-k="' + k + '"]', c); pre && pre.focus(); }
    }, function (e) { var map = { TOKEN_TERPAKAI: '🔒', TOKEN_KEDALUWARSA: '⌛', TOKEN_INVALID: '⚠️' }; c.innerHTML = '<div class="tengah"><div class="tombol-email-ok">' + (map[e.code] || '⚠️') + '</div><h2>' + (e.code === 'TOKEN_KEDALUWARSA' ? 'Tautan kedaluwarsa' : e.code === 'TOKEN_TERPAKAI' ? 'Tautan sudah dipakai' : 'Tautan tidak valid') + '</h2><p>' + esc(e.message) + '</p><a class="btn kuning" href="#/">Buka aplikasi</a></div>'; });
  }
  function verifikasi(c, kode) {
    function tampil(kd) { c.innerHTML = U.skel(3); API.publik('verif.cek', { kode: kd }).then(function (d) { var ok = d.valid && d.status === 'TERBIT'; c.innerHTML = '<div class="tengah"><div class="tombol-email-ok">' + (ok ? '✅' : d.valid ? '⚠️' : '❌') + '</div><h2 style="color:' + (ok ? '#138a3a' : 'var(--merah)') + '">' + (ok ? 'Dokumen Asli' : d.valid ? 'Dokumen Ditarik' : 'Tidak Valid') + '</h2><p>' + esc(d.pesan) + '</p></div>' + (d.valid ? '<table class="slip" style="margin-top:12px"><tbody><tr><td class="redup">Nomor</td><td><b>' + esc(d.nomor) + '</b></td></tr><tr><td class="redup">Jenis</td><td>' + esc(d.judul) + '</td></tr>' + (d.atas_nama ? '<tr><td class="redup">Atas nama</td><td>' + esc(d.atas_nama) + '</td></tr>' : '') + '<tr><td class="redup">Tanggal terbit</td><td>' + esc(U.tgl(d.tanggal)) + '</td></tr><tr><td class="redup">Penerbit</td><td>' + esc(d.penerbit) + '</td></tr></tbody></table>' : '') + '<form id="f-v" style="margin-top:16px"><label class="fl" for="kv">Periksa kode lain</label><div style="display:flex;gap:8px"><input id="kv" placeholder="Kode 20 karakter" style="text-transform:uppercase"><button class="btn kuning">Periksa</button></div></form>'; U.q('#f-v').onsubmit = function (e) { e.preventDefault(); location.hash = '#/verif?k=' + encodeURIComponent(U.q('#kv').value.trim()); }; }, function (e) { c.innerHTML = '<div class="kotak-galat">' + esc(e.message) + '</div>'; }); }
    if (kode) return tampil(kode); c.innerHTML = '<h2>Verifikasi Dokumen</h2><p class="redup">Masukkan kode verifikasi pada dokumen atau pindai QR di dokumen.</p><form id="f-v"><div style="display:flex;gap:8px"><input id="kv" placeholder="Kode 20 karakter" style="text-transform:uppercase"><button class="btn kuning">Periksa</button></div></form>'; U.q('#f-v').onsubmit = function (e) { e.preventDefault(); location.hash = '#/verif?k=' + encodeURIComponent(U.q('#kv').value.trim()); };
  }

  /* ---------- Mulai ---------- */
  function mulaiApp() {
    var disajikan = false, simpan = null; try { simpan = JSON.parse(localStorage.getItem('hrmini.boot') || 'null'); } catch (e) { }
    function pakai(b, basi) { if (b.me.id !== (A.me && A.me.id)) return; A.boot = b; try { localStorage.setItem('hrmini.boot', JSON.stringify(b)); } catch (e) { } if (!disajikan) { disajikan = true; bangunShell(b); route(); } else { var nama = U.q('#nav-samping'); if (nama) { perbaruiBadge(); } } }
    A.me = API.S.me || A.me; if (!A.me) return layarMasuk();
    if (simpan && simpan.me && simpan.me.id === A.me.id) pakai(simpan, true);
    return API.swr('auth.boot', {}, function (b) { A.me = Object.assign({}, A.me, { nama: b.me.nama, roles: b.me.roles }); pakai(b, false); }).catch(function (e) { if (e.code !== 'AUTH_REQUIRED') { if (!disajikan) { layarMasuk(e.message); } else U.err(e); } });
  }
  function jagaOffline() { function t() { var b = U.q('#bar-offline'); if (b) b.innerHTML = navigator.onLine === false ? '<div class="offline-bar merah" role="alert">Anda sedang offline — perubahan tidak dapat disimpan sampai tersambung kembali.</div>' : ''; } API.on('offline', t); API.on('online', function () { t(); U.ok('Tersambung kembali.'); API.bust(); route(); }); }
  function mulai() {
    jagaOffline(); window.addEventListener('hashchange', route); API.on('stat', function (s) { var e = U.q('#stat-api'); if (e) e.textContent = '⚡ ' + s.last + ' ms · ' + s.n + ' panggilan' + (s.cached ? ' (' + s.cached + ' dari cache)' : ''); });
    setInterval(function () { if (!document.hidden && API.S.token) API.panas('tick'); }, 240000); document.addEventListener('visibilitychange', function () { if (!document.hidden && API.S.token) { API.panas('boot'); } });
    var r = parse(); if (r.id === 'aksi' || r.id === 'verif') return publik(r); API.panas('boot');
    if (API.muat()) { A.me = API.S.me; mulaiApp(); } else layarMasuk();
  }
  A.mulai = mulai; A.keluar = keluar; A.aktif = function () { return cur; };
  document.addEventListener('DOMContentLoaded', mulai);
})();
