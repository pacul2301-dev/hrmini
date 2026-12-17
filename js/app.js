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
  A.adaPeran = adaPeran; A.admin = function () { return adaPeran('admin'); }; A.direksi = function () { return adaPeran('direksi'); };
  A.kolektif = function () { return !!(A.boot && A.boot.me && A.boot.me.kolektif) || adaPeran('admin'); };   // perwakilan berwenang mengajukan untuk >1 nama
  A.fitur = function () { var f = (A.boot && A.boot.me && A.boot.me.fitur) || {}; return { absensi: f.absensi !== false, foto: f.foto || 'ikut', lokasi: f.lokasi !== false, pinjaman: f.pinjaman !== false, reimbursement: f.reimbursement !== false, slip: f.slip !== false }; };   // sakelar per orang (v1.2)
  A.flag = function (k) { return !!(A.boot && A.boot.flags && A.boot.flags[k]); };
  A.atasan = function () { return adaPeran('admin') || adaPeran('approver') || adaPeran('direksi'); };
  /* ---------- Submenu: tiap halaman mendeklarasikan sub-bagiannya lewat H[id].sub(A) → [[kunci, label], …] ---------- */
  function subDari(id) { var h = H[id], l = h && h.sub ? (h.sub(A) || []).filter(Boolean) : []; return l.length > 1 ? l : []; }
  function subAwal(id) { var l = subDari(id), h = H[id]; if (!l.length) return ''; var a = h.subAwal ? h.subAwal(A) : ''; return a && l.some(function (x) { return x[0] === a; }) ? a : l[0][0]; }
  function subLabel(id, tab) { var x = subDari(id).filter(function (s) { return s[0] === tab; })[0]; return x ? x[1] : ''; }
  var grupBuka = {}; try { grupBuka = JSON.parse(sessionStorage.getItem('hrmini.grup') || '{}'); } catch (e) { }
  /* ---------- Identitas aplikasi (nama + ikon / logo gambar pengganti petir), disimpan lokal agar tampil instan ---------- */
  function merekLokal() { try { return JSON.parse(localStorage.getItem('hrmini.merek') || 'null'); } catch (e) { return null; } }
  function logoLokal(v) { try { var x = JSON.parse(localStorage.getItem('hrmini.logoapp') || 'null'); return x && x.v === v ? x.d : ''; } catch (e) { return ''; } }
  function namaMerek(br) { var a = (br && br.app) || {}; return a.nama && a.nama !== 'HRMini' ? a.nama : (br && br.nama && br.nama.length <= 12 ? br.nama : CFG.APP_NAME); }
  function merekHtml(br) {
    var a = (br && br.app) || {}, src = a.logo ? logoLokal(a.logo) : '';
    return (a.logo ? '<img class="logo-app" alt="" src="' + esc(src) + '"' + (src ? '' : ' style="display:none"') + '>' : ik(a.ikon || 'bolt')) + '<span class="nama-app">' + esc(namaMerek(br)) + '</span>';
  }
  function terapkanMerek(br) {
    if (!br) return; try { localStorage.setItem('hrmini.merek', JSON.stringify({ nama: br.nama, app: br.app, login_id: br.login_id })); } catch (e) { }
    U.qa('.logo[data-merek]').forEach(function (el) { el.innerHTML = merekHtml(br); });
    var a = br.app || {}; if (a.logo && !logoLokal(a.logo)) API.publik('setting.logo', { jenis: 'app' }).then(function (l) { if (!l || !l.data) return; try { localStorage.setItem('hrmini.logoapp', JSON.stringify({ v: a.logo, d: l.data })); } catch (e) { } U.qa('.logo[data-merek] img.logo-app').forEach(function (i) { i.src = l.data; i.style.display = ''; }); }).catch(function () { });
  }
  A.terapkanMerek = function (br) { terapkanMerek(br); };
  /* Penjaga galat global (v1.2): permintaan data yang gagal (sinyal putus/server sibuk) tanpa penanganan di halaman tidak lagi
     menjadi "unhandled rejection" dan kerangka abu-abu tidak menggantung selamanya — diganti pesan + tombol Coba lagi. */
  window.addEventListener('unhandledrejection', function (ev) {
    var e = ev.reason; if (!e || !e.code || !A.me) return; ev.preventDefault();
    if (e.code === 'AUTH_REQUIRED' || e.code === 'BATAL') return;
    var main = document.getElementById('main'), sk = main ? U.qa('.skel', main) : [];
    if (sk.length) { var wadah = {}; sk.forEach(function (x) { var w = x.parentNode; if (w && !wadah[w.id || w.className]) { wadah[w.id || w.className] = 1; w.innerHTML = '<div class="kotak-galat" role="alert">' + ik('alert') + '<span>' + esc(e.message || 'Data gagal dimuat.') + '</span> <button class="btn kecil" type="button" data-coba-lagi>' + ik('refresh') + 'Coba lagi</button></div>'; } else if (x.parentNode) x.parentNode.removeChild(x); }); }
    else U.err(e);
  });
  document.addEventListener('click', function (ev) { if (ev.target.closest && ev.target.closest('[data-coba-lagi]')) route(); });
  function simpanGrup() { try { sessionStorage.setItem('hrmini.grup', JSON.stringify(grupBuka)); } catch (e) { } }

  /* ---------- Layar masuk ---------- */
  function layarMasuk(pesan) {
    var ml = merekLokal(), lid = !ml || ml.login_id !== false;
    document.title = 'Masuk — ' + namaMerek(ml); U.tutupSemuaModal(); A.me = null; A.boot = null;
    ROOT.innerHTML = (CFG.DEMO ? '<div class="demo-badge">' + (CFG.ARTIFACT ? 'DEMO HRMini v' + esc(CFG.VERSI) + ' — pilih peran di “Coba tanpa kata sandi” untuk masuk. Data contoh di memori browser, kembali seperti semula saat dimuat ulang.' : 'MODE DEMO — data contoh di memori browser. Isi GAS_URL di js/config.js untuk memakai backend Anda.') + '</div>' : '') +
      '<div class="login-wrap"><div class="login-kiri"><span class="pil putih" style="font-size:12px;padding:4px 14px"><span class="dot" style="background:#2bc55e"></span>HRIS PLATFORM TERPADU</span><h1>HR WORK,<br>MADE SIMPLE.</h1><p class="redup" style="max-width:480px;font-size:16px">Kelola absensi, pengajuan cuti, dan penggajian tim dalam satu dasbor yang cepat, rapi, dan tanpa ribet.</p>' +
      '<div class="fitur-login"><div class="kartu kuning"><div class="kepala"><span style="width:28px">' + ik('clock') + '</span><span class="pil putih">REAL-TIME</span></div><h3>ABSENSI &amp; CUTI</h3><p style="margin:6px 0 0">Persetujuan instan dalam hitungan detik.</p></div><div class="kartu navy"><div class="kepala"><span style="width:28px;color:#fdd739">' + ik('money') + '</span><span class="pil">OTOMATIS</span></div><h3>PAYROLL AKURAT</h3><p style="margin:6px 0 0">Slip gaji &amp; potongan terhitung otomatis.</p></div></div></div>' +
      '<form class="login-kartu" id="f-masuk" novalidate><a class="logo" data-merek style="display:inline-flex;margin-bottom:14px" href="#/">' + merekHtml(merekLokal()) + '</a><h2 style="font-size:26px;text-transform:none;font-family:var(--f-judul)">Masuk ke Akun Anda</h2><p class="redup" style="margin:4px 0 18px" id="m-petunjuk">' + (lid ? 'Gunakan email terdaftar atau ID Karyawan Anda (mis. KRY-0001).' : 'Gunakan email perusahaan yang terdaftar.') + '</p>' +
      '<div id="m-galat"></div><div class="fg"><label class="fl" for="m-email" id="m-label">' + (lid ? 'Email atau ID Karyawan' : 'Email') + '</label><input id="m-email" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" required></div><div class="fg"><label class="fl" for="m-sandi">Kata Sandi</label><div class="pw-bungkus"><input id="m-sandi" type="password" autocomplete="current-password" required><button type="button" data-lihat aria-label="Tampilkan kata sandi">' + ik('eye') + '</button></div></div>' +
      '<button class="btn merah blok besar" id="m-kirim" type="submit">Masuk ' + ik('arrow') + '</button><div id="g-btn" style="margin-top:14px;display:flex;justify-content:center"></div><p class="tengah" style="margin:16px 0 0"><a href="#" id="lupa" style="color:var(--ink);font-weight:700">Lupa kata sandi?</a></p><div id="demo-akun"></div></form></div>';
    U.form.pasang(ROOT); var f = U.q('#f-masuk'), gal = U.q('#m-galat'); if (pesan) gal.innerHTML = '<div class="kotak-galat" role="alert">' + ik('alert') + '<span>' + esc(pesan) + '</span></div>';
    function kirim(email, sandi) { gal.innerHTML = ''; var b = U.q('#m-kirim'); b.classList.add('memuat'); b.disabled = true; return API.masuk(email, sandi).then(function (d) { A.me = d.me; return mulaiApp(); }, function (e) { gal.innerHTML = '<div class="kotak-galat" role="alert">' + ik('alert') + '<span>' + esc(e.message) + '</span></div>'; b.classList.remove('memuat'); b.disabled = false; U.q('#m-sandi').focus(); }); }
    f.addEventListener('submit', function (e) { e.preventDefault(); var em = U.q('#m-email').value.trim(), sd = U.q('#m-sandi').value; if (!em || !sd) { gal.innerHTML = '<div class="kotak-galat" role="alert">' + ik('alert') + '<span>' + (U.q('#m-label').textContent.indexOf('ID') >= 0 ? 'Email/ID' : 'Email') + ' dan kata sandi wajib diisi.</span></div>'; return; } kirim(em, sd); });
    U.q('#lupa').onclick = function (e) { e.preventDefault(); U.modal({ judul: 'Lupa kata sandi?', lebar: 'sempit', isi: '<p>Demi keamanan, kata sandi diatur ulang oleh <b>Admin HR</b>. Hubungi Admin HR perusahaan Anda; Anda akan menerima kata sandi sementara dan dapat menggantinya setelah masuk.</p>', tombol: [{ teks: 'Mengerti', kelas: 'kuning' }] }); };
    API.publik('auth.demo_akun', {}).then(function (d) {                // login demo tanpa sandi: hanya akun contoh, hanya selama Data Contoh aktif
      if (!d || !d.aktif || !d.akun.length || !U.q('#demo-akun')) return;
      U.q('#demo-akun').innerHTML = '<div class="demo-login"><div class="kepala-demo">' + ik('bolt') + '<b>Coba tanpa kata sandi</b><span class="pil putih">akun contoh</span></div><div class="demo-grid">' + d.akun.map(function (a) { return '<button type="button" class="demo-peran" data-demo="' + esc(a.peran) + '"><b>' + esc(a.label) + '</b><span>' + esc(a.nama) + '</span><small>' + esc(a.ket) + '</small></button>'; }).join('') + '</div><p class="bantuan" style="margin:8px 0 0">Tersedia selama Data Contoh aktif. Admin dapat mematikannya di Pengaturan → Data.</p></div>';
      U.qa('[data-demo]').forEach(function (b) { b.onclick = function () { U.qa('[data-demo]').forEach(function (x) { x.disabled = true; }); b.classList.add('memuat'); gal.innerHTML = ''; API.demo(b.dataset.demo).then(function (x) { A.me = x.me; return mulaiApp(); }, function (e) { gal.innerHTML = '<div class="kotak-galat" role="alert">' + ik('alert') + '<span>' + esc(e.message) + '</span></div>'; U.qa('[data-demo]').forEach(function (x) { x.disabled = false; }); b.classList.remove('memuat'); }); }; });
    }).catch(function () { });
    API.publik('auth.config', {}).then(function (c) {
      if (c) { terapkanMerek(c); document.title = 'Masuk — ' + namaMerek(c); var lb = U.q('#m-label'), pt = U.q('#m-petunjuk'); if (lb) lb.textContent = c.login_id ? 'Email atau ID Karyawan' : 'Email'; if (pt) pt.textContent = c.login_id ? 'Gunakan email terdaftar atau ID Karyawan Anda (mis. KRY-0001).' : 'Gunakan email perusahaan yang terdaftar.'; }
      if (c && c.google && !document.getElementById('gis')) { var s = document.createElement('script'); s.id = 'gis'; s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = function () { try { google.accounts.id.initialize({ client_id: c.google, callback: function (r) { API.google(r.credential).then(function (d) { A.me = d.me; mulaiApp(); }, function (e) { gal.innerHTML = '<div class="kotak-galat">' + esc(e.message) + '</div>'; }); } }); google.accounts.id.renderButton(U.q('#g-btn'), { theme: 'outline', size: 'large', text: 'signin_with', width: 300 }); } catch (e) { } }; document.head.appendChild(s); } }).catch(function () { });
    if (!CFG.ARTIFACT) setTimeout(function () { var e = U.q('#m-email'); e && e.focus(); }, 50);   // di bingkai pratinjau fokus otomatis tanpa klik diblokir
  }
  API.on('habis', function () { if (A.me) { API.hapusSesi(); layarMasuk('Sesi Anda berakhir. Silakan masuk kembali.'); } });
  API.on('keluar', function () { layarMasuk(); });

  /* ---------- Kerangka ---------- */
  function menuHtml(menu, aktif) {
    return menu.map(function (m) {
      var subs = subDari(m.id), badge = m.id === 'pengajuan' && A.boot.badge.pengajuan ? '<span class="titik" data-badge-png>' + A.boot.badge.pengajuan + '</span>' : '';
      if (!subs.length) return '<button class="menu-item' + (m.id === aktif ? ' aktif' : '') + '" data-nav="' + m.id + '" aria-label="' + esc(m.label) + '"' + (m.id === aktif ? ' aria-current="page"' : '') + '>' + ik(m.ikon) + '<span>' + esc(m.label) + '</span>' + badge + '</button>';
      var buka = !!grupBuka[m.id];
      return '<div class="menu-grup' + (buka ? ' buka' : '') + '" data-grup="' + m.id + '"><button class="menu-item induk" data-induk="' + m.id + '" aria-expanded="' + buka + '" aria-controls="sub-' + m.id + '">' + ik(m.ikon) + '<span>' + esc(m.label) + '</span>' + badge + '<span class="panah">' + ik('chevron') + '</span></button>' +
        '<div class="submenu" id="sub-' + m.id + '" role="group" aria-label="' + esc(m.label) + '">' + subs.map(function (x) { return '<button class="sub-item" data-nav="' + m.id + '" data-tab="' + esc(x[0]) + '">' + esc(x[1]) + '</button>'; }).join('') + '</div></div>';
    }).join('');
  }
  function bukaGrup(id, buka) { var g = U.q('.menu-grup[data-grup="' + id + '"]'); if (!g) return; buka = buka === undefined ? !g.classList.contains('buka') : buka; g.classList.toggle('buka', buka); var b = g.querySelector('[data-induk]'); b && b.setAttribute('aria-expanded', buka); grupBuka[id] = buka; simpanGrup(); }
  function bangunShell(b) {
    ROOT.innerHTML = '<div id="bar-offline"></div>' + (CFG.DEMO ? '<div class="demo-badge">MODE DEMO — data contoh di memori browser (hilang saat muat ulang)</div>' : '') +
      '<div class="app"><header class="topbar"><a class="logo" data-merek href="#/beranda" aria-label="Beranda">' + merekHtml(b.branding) + '</a>' +
      '<div class="cari"><span>' + ik('search') + '</span><input id="cari-global" type="search" placeholder="Cari karyawan, pengajuan, SOP…  ( / )" aria-label="Pencarian global" autocomplete="off"><div class="hasil-cari sembunyi" id="hasil-cari" role="listbox"></div></div><span class="spasi"></span>' +
      '<div style="position:relative"><button class="ikon-btn" id="b-notif" aria-label="Notifikasi" aria-haspopup="true">' + ik('bell') + '<span class="titik sembunyi" id="n-notif"></span></button></div><button class="ikon-btn" id="b-help" aria-label="Bantuan">' + ik('help') + '</button><span id="b-profil" role="button" tabindex="0" aria-label="Profil">' + U.avatar(A.me.nama, '') + '</span></header>' +
      '<aside class="sidebar"><nav id="nav-samping" aria-label="Menu utama">' + menuHtml(b.menu, '') + '<div class="menu-pisah"></div><button class="btn-absen-side" id="b-absen-cepat">' + ik('login') + 'Absen Sekarang</button></nav><p class="kecil redup tengah" style="margin:12px 0 0" id="stat-api">v' + CFG.VERSI + '</p></aside>' +
      '<main id="main" tabindex="-1" aria-live="polite"></main></div><nav class="bottom-nav" id="nav-bawah" aria-label="Menu"></nav><div class="toast-area" id="toasts" aria-live="polite"></div>';
    terapkanMerek(b.branding); var fa = (b.me && b.me.fitur) || {}; if (fa.absensi === false || A.me.jenis === 'D') { var ba = U.q('#b-absen-cepat'); if (ba) ba.style.display = 'none'; }
    if (!A.menuAbsen) A.menuAbsen = true; bangunNavBawah(); pasangKejadian(); perbaruiBadge();
  }
  function bangunNavBawah() {
    var m = A.boot.menu, ada = {}; m.forEach(function (x) { ada[x.id] = x; }); var utama = PRIORITAS.filter(function (i) { return ada[i]; }).slice(0, 4).map(function (i) { return ada[i]; }); A.utama = utama;
    U.q('#nav-bawah').innerHTML = utama.map(function (x) { return '<button ' + (subDari(x.id).length ? 'data-popsub="' + x.id + '" aria-haspopup="true"' : 'data-nav="' + x.id + '"') + ' data-bn="' + x.id + '" aria-label="' + esc(x.label) + '">' + ik(x.ikon) + '<span>' + esc(x.id === 'penggajian' && !A.admin() ? 'Slip' : x.label) + '</span>' + (x.id === 'pengajuan' && A.boot.badge.pengajuan ? '<span class="titik" data-badge-png>' + A.boot.badge.pengajuan + '</span>' : '') + '</button>'; }).join('') + '<button data-lainnya aria-label="Menu lainnya">' + ik('menu') + '<span>Lainnya</span></button>';
  }
  function perbaruiBadge() {
    var n = A.boot.badge.notif, e = U.q('#n-notif'); if (e) { e.textContent = n > 9 ? '9+' : n; e.classList.toggle('sembunyi', !n); }
    /* badge pengajuan: di menu induk (sebelum panah), item tanpa submenu, bottom-nav, dan sub-item "Perlu Persetujuan" */
    var nb = A.boot.badge.pengajuan, tit = '<span class="titik" data-badge-png>' + nb + '</span>'; U.qa('[data-badge-png]').forEach(function (x) { x.remove(); });
    if (nb) U.qa('#nav-samping [data-induk="pengajuan"], #nav-samping .menu-item[data-nav="pengajuan"], #nav-bawah [data-bn="pengajuan"], #nav-samping .sub-item[data-nav="pengajuan"][data-tab="persetujuan"]').forEach(function (b) { var pn = b.querySelector('.panah'); if (pn) pn.insertAdjacentHTML('beforebegin', tit); else b.insertAdjacentHTML('beforeend', tit); });
  }
  function menuAktif(id, tab) {
    U.qa('#nav-samping [data-nav]').forEach(function (b) { var on = b.dataset.nav === id && (!b.dataset.tab || b.dataset.tab === tab); b.classList.toggle('aktif', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    U.qa('#nav-samping [data-induk]').forEach(function (b) { b.classList.toggle('aktif-induk', b.dataset.induk === id); });
    U.qa('#nav-bawah [data-bn]').forEach(function (b) { b.classList.toggle('aktif', b.dataset.bn === id); });
    if (subDari(id).length && !U.q('.menu-grup[data-grup="' + id + '"].buka')) bukaGrup(id, true);   // grup halaman aktif selalu terbuka
  }
  /* Pop-up submenu (navigasi bawah HP & tombol sub-judul halaman) */
  function popSub(id, anchor, atas) {
    var ada = U.q('.pop-sub'); if (ada) { var sama = ada.dataset.id === id; ada.remove(); if (sama) return; }
    var subs = subDari(id), aktif = parse(), p = document.createElement('div'); p.className = 'menu-pop pop-sub' + (atas ? ' atas' : ''); p.dataset.id = id; p.setAttribute('role', 'menu');
    var m = (A.boot.menu.filter(function (x) { return x.id === id; })[0] || {});
    p.innerHTML = '<div class="kepala-pop">' + esc(m.label || id) + '</div>' + subs.map(function (x) { var on = aktif.id === id && (aktif.q.tab || subAwal(id)) === x[0]; return '<button class="item' + (on ? ' aktif' : '') + '" role="menuitem" data-nav="' + id + '" data-tab="' + esc(x[0]) + '">' + (on ? ik('check') : '<span style="width:20px;display:inline-block"></span>') + '<span>' + esc(x[1]) + '</span></button>'; }).join('');
    if (atas) { ROOT.appendChild(p); var r = anchor.getBoundingClientRect(); p.style.left = Math.max(8, Math.min(window.innerWidth - 268, r.left + r.width / 2 - 130)) + 'px'; }
    else anchor.parentNode.appendChild(p);
    var f = p.querySelector('.aktif') || p.querySelector('.item'); f && f.focus();
  }
  function pasangKejadian() {
    var r = ROOT;
    r.onclick = function (e) {
      var ind = e.target.closest('[data-induk]'); if (ind) { bukaGrup(ind.dataset.induk); return; }
      var ps = e.target.closest('[data-popsub]'); if (ps) { popSub(ps.dataset.popsub, ps, true); return; }
      var sp = e.target.closest('[data-subpilih]'); if (sp) { popSub(sp.dataset.subpilih, sp, false); sp.setAttribute('aria-expanded', !!U.q('.pop-sub')); return; }
      var n = e.target.closest('[data-nav]'); if (n && !e.defaultPrevented) { e.preventDefault(); U.qa('.menu-pop').forEach(function (x) { x.remove(); }); nav(n.dataset.nav, n.dataset.tab ? { tab: n.dataset.tab } : {}); return; }
      if (e.target.closest('[data-lainnya]')) { menuLainnya(); return; } if (e.target.closest('#b-notif')) { bukaNotif(); return; } if (e.target.closest('#b-help')) { bantuan(); return; } if (e.target.closest('#b-profil')) { profil(); return; } if (e.target.closest('#b-absen-cepat')) { nav('beranda', { absen: 1 }); return; }
      if (!e.target.closest('.menu-pop') && !e.target.closest('#b-notif')) U.qa('.menu-pop').forEach(function (x) { x.remove(); }); if (!e.target.closest('.cari')) { var hc = U.q('#hasil-cari'); hc && hc.classList.add('sembunyi'); }
    };
    r.onkeydown = function (e) { if (e.target.id === 'b-profil' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); profil(); } if (e.key === 'Escape') { var pp = U.q('.pop-sub'); if (pp) { pp.remove(); } } };
    /* prefetch niat (turbo2 §4.4): kursor/jari/fokus keyboard mendekati menu → data halaman diambil lebih dulu (maks. 1×/30 dtk per menu) */
    var niat = {}, pre = function (e) { var n = e.target.closest && e.target.closest('[data-nav],[data-induk],[data-popsub]'); if (!n) return; var id = n.dataset.nav || n.dataset.induk || n.dataset.popsub, h = H[id]; if (!h || !h.prefetch || Date.now() - (niat[id] || 0) < 30000) return; niat[id] = Date.now(); API.prefetch(h.prefetch(A.me, n.dataset.tab) || []); };
    r.addEventListener('mouseover', pre); r.addEventListener('touchstart', pre, { passive: true }); r.addEventListener('focusin', pre);
    var ci = U.q('#cari-global'); ci.addEventListener('input', U.debounce(function () { cariGlobal(ci.value); }, 120)); ci.addEventListener('focus', function () { siapCari(); if (ci.value) cariGlobal(ci.value); }); ci.addEventListener('keydown', function (e) { var hc = U.q('#hasil-cari'), it = U.qa('button', hc), i = it.findIndex(function (x) { return x.classList.contains('aktif'); }); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (i >= 0) it[i].classList.remove('aktif'); i = e.key === 'ArrowDown' ? Math.min(it.length - 1, i + 1) : Math.max(0, i - 1); if (it[i]) it[i].classList.add('aktif'); } else if (e.key === 'Enter') { var a = it[i >= 0 ? i : 0]; if (a) a.click(); } else if (e.key === 'Escape') { hc.classList.add('sembunyi'); ci.blur(); } });
    document.onkeydown = function (e) { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !U.q('.tirai')) { e.preventDefault(); var c = U.q('#cari-global'); c && c.focus(); } };
  }
  function menuLainnya() {
    var sisa = A.boot.menu.filter(function (m) { return A.utama.indexOf(m) < 0; });
    var m = U.modal({ judul: 'Menu Lainnya', lebar: 'sempit', isi: '<div class="aksi-cepat">' + sisa.map(function (x) { var subs = subDari(x.id); return subs.length ? '<div class="lain-grup"><button data-lgrup="' + x.id + '" aria-expanded="false">' + ik(x.ikon) + esc(x.label) + '<span class="panah">' + ik('chevron') + '</span></button><div class="lain-sub">' + subs.map(function (s) { return '<button data-go="' + x.id + '" data-gotab="' + esc(s[0]) + '">' + esc(s[1]) + '</button>'; }).join('') + '</div></div>' : '<button data-go="' + x.id + '">' + ik(x.ikon) + esc(x.label) + ik('chevron') + '</button>'; }).join('') + '<button data-profil>' + ik('user') + 'Profil &amp; Kata Sandi' + ik('chevron') + '</button><button data-keluar style="background:#ffdad6">' + ik('logout') + 'Keluar' + ik('chevron') + '</button></div>' });
    m.el.onclick = function (e) { var lg = e.target.closest('[data-lgrup]'); if (lg) { var gp = lg.parentNode, bk = !gp.classList.contains('buka'); gp.classList.toggle('buka', bk); lg.setAttribute('aria-expanded', bk); return; } var g = e.target.closest('[data-go]'); if (g) { m.tutup(true); nav(g.dataset.go, g.dataset.gotab ? { tab: g.dataset.gotab } : {}); } if (e.target.closest('[data-profil]')) { m.tutup(true); profil(); } if (e.target.closest('[data-keluar]')) { m.tutup(true); keluar(); } };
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
    bersih.forEach(function (f) { try { f(); } catch (e) { } }); bersih = []; var main = U.q('#main'); if (!main) return; var pg = H[id];
    var label = (A.boot.menu.filter(function (m) { return m.id === id; })[0] || {}).label || id; document.title = label + ' — ' + namaMerek(A.boot.branding);
    var subs = subDari(id); if (subs.length && !subs.some(function (x) { return x[0] === r.q.tab; })) r.q.tab = subAwal(id);
    menuAktif(id, r.q.tab); var lblSub = subLabel(id, r.q.tab); if (lblSub) document.title = label + ' · ' + lblSub + ' — ' + namaMerek(A.boot.branding);
    cur = id; main.innerHTML = ''; window.scrollTo(0, 0); U.qa('.pop-sub').forEach(function (x) { x.remove(); });
    if (!pg) { main.innerHTML = U.kosong('Halaman belum tersedia', id); return; }
    /* ctx.subJudul: tombol dropdown sub-bagian di judul halaman (pengganti deretan tab) */
    var subJudul = lblSub ? '<div class="sub-pilih"><button type="button" class="sub-judul" data-subpilih="' + id + '" aria-haspopup="true" aria-expanded="false">' + esc(lblSub) + ik('chevron') + '</button></div>' : '';
    try { var ctx = { el: main, q: r.q, tab: r.q.tab || '', me: A.me, boot: A.boot, nav: nav, bersih: function (f) { bersih.push(f); }, label: label, subJudul: subJudul, subLabel: lblSub, ganti: function (t) { nav(id, { tab: t }); } }; var x = pg.render(ctx); if (typeof x === 'function') bersih.push(x); if (x && x.catch) x.catch(galatHal); } catch (e) { galatHal(e); }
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
    function pakai(b, basi) { if (b.me.id !== (A.me && A.me.id)) return; A.boot = b; A.bootT = Date.now(); try { localStorage.setItem('hrmini.boot', JSON.stringify(b)); } catch (e) { } if (!disajikan) { disajikan = true; bangunShell(b); route(); prefetchIdle(); } else { var nama = U.q('#nav-samping'); if (nama) { perbaruiBadge(); } } }
    A.me = API.S.me || A.me; if (!A.me) return layarMasuk();
    if (simpan && simpan.me && simpan.me.id === A.me.id) pakai(simpan, true);
    return API.swr('auth.boot', {}, function (b) { A.me = Object.assign({}, A.me, { nama: b.me.nama, roles: b.me.roles }); pakai(b, false); }).catch(function (e) { if (e.code !== 'AUTH_REQUIRED') { if (!disajikan) { layarMasuk(e.message); } else U.err(e); } });
  }
  /* prefetch per peran saat idle (turbo2 §4.4): data menu teratas diambil dalam 1–2 batch setelah shell tampil */
  function prefetchIdle() {
    function kumpul(menu) { var d = [], ada = {}; menu.forEach(function (m) { var h = H[m.id]; if (h && h.prefetch) (h.prefetch(A.me) || []).forEach(function (c) { var k = c[0] + JSON.stringify(c[1] || {}); if (!ada[k]) { ada[k] = 1; d.push(c); } }); }); return d; }
    var idle = function (fn, t) { if (window.requestIdleCallback) requestIdleCallback(fn, { timeout: t }); else setTimeout(fn, t / 2); }, uid = A.me && A.me.id;
    idle(function () {
      if (!API.S.token) return; API.prefetch(kumpul(A.boot.menu.slice(0, 6)).slice(0, 10));
      /* v1.2: gelombang ke-2 — menu sisanya diambil saat peramban senggang (±4 dtk kemudian, 1 batch) → hampir semua menu terbuka instan */
      setTimeout(function () { if (!API.S.token || !A.me || A.me.id !== uid || document.hidden) return; idle(function () { API.prefetch(kumpul(A.boot.menu.slice(6)).slice(0, 10)); }, 4000); }, 4000);
    }, 2500);
  }
  function segarkanBoot() { if (!API.S.token || !A.boot || Date.now() - (A.bootT || 0) < 60000) return; A.bootT = Date.now(); API.r('auth.boot', {}, { segar: true, ttl: 0 }).then(function (b) { if (b.me.id === (A.me && A.me.id)) { A.boot = b; perbaruiBadge(); } }).catch(function () { }); }
  function jagaOffline() { function t() { var b = U.q('#bar-offline'); if (b) b.innerHTML = navigator.onLine === false ? '<div class="offline-bar merah" role="alert">Anda sedang offline — perubahan tidak dapat disimpan sampai tersambung kembali.</div>' : ''; } API.on('offline', t); API.on('online', function () { t(); U.ok('Tersambung kembali.'); API.bust(); route(); }); }
  function mulai() {
    jagaOffline(); window.addEventListener('hashchange', route); API.on('stat', function (s) { var e = U.q('#stat-api'); if (e) e.textContent = '⚡ ' + s.last + ' ms · ' + s.n + ' panggilan' + (s.cached ? ' (' + s.cached + ' dari cache)' : ''); });
    setInterval(function () { if (!document.hidden && API.S.token) API.panas('tick'); }, 240000); document.addEventListener('visibilitychange', function () { if (!document.hidden && API.S.token) { API.panas('boot'); segarkanBoot(); } });
    var r = parse(); if (r.id === 'aksi' || r.id === 'verif') return publik(r); API.panas('boot');
    if (API.muat()) { A.me = API.S.me; mulaiApp(); } else layarMasuk();
  }
  A.mulai = mulai; A.keluar = keluar; A.aktif = function () { return cur; };
  document.addEventListener('DOMContentLoaded', mulai);
})();
