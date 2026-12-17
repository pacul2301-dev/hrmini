/* api.js — klien REST untuk backend GAS: POST text/plain (tanpa preflight CORS), token sesi, cache SWR di memori,
   retry aman (hanya baca / SERVER_BUSY), batch, _sesudah, penjaga offline, penghangat server.
   Turbo2: data segar (< 30 dtk) dipakai tanpa panggilan; epoch tulis membuang hasil latar yang basi; cache dipulihkan
   dari sessionStorage per pengguna saat F5 (ditandai basi → tampil seketika lalu disegarkan di latar). */
(function () {
  var S = { token: '', me: null }, cache = new Map(), bus = {}, stat = { n: 0, last: 0, ms: 0, cached: 0 }, epoch = 0;
  var KEY = 'hrmini.sesi';
  function tunda(f, ms) { var t; return function () { clearTimeout(t); t = setTimeout(f, ms); }; }
  /* ---- cache sesi (sessionStorage, per pengguna, hilang saat tab ditutup/keluar). Berkas & rahasia tidak disimpan ---- */
  var JANGAN_SIMPAN = /^(dok_kar\.unduh|kar\.foto|kar\.ocr_ktp|absen\.selfie|slip\.pdf|dok\.pdf|dok\.get|pengajuan\.lampiran|pelamar\.cv|sop\.unduh|setting\.logo|setting\.baca_dummy_sandi|ai\.|data\.|notif\.|audit\.|rahasia\.|sistem\.)/;
  function kunciSesi() { return 'hrmini.swr.' + ((S.me && S.me.id) || ''); }
  var simpanCache = tunda(function () {
    try { if (!S.me) return; var arr = []; cache.forEach(function (e, k) { if (e.v !== undefined && !JANGAN_SIMPAN.test(k)) arr.push([k, e.t, e.v]); });
      arr.sort(function (a, b) { return b[1] - a[1]; }); var o = {}, total = 0;
      arr.slice(0, 40).forEach(function (x) { var j = JSON.stringify(x[2]); if (j.length > 200000 || total + j.length > 1500000) return; total += j.length; o[x[0]] = [x[1], x[2]]; });
      sessionStorage.setItem(kunciSesi(), JSON.stringify(o)); } catch (e) { }
  }, 1500);
  function pulihkanCache() { try { var o = JSON.parse(sessionStorage.getItem(kunciSesi()) || '{}'); Object.keys(o).forEach(function (k) { if (!cache.has(k)) cache.set(k, { t: o[k][0], v: o[k][1], basi: true }); }); } catch (e) { } }
  function taruh(k, v, ekstra) { cache.set(k, Object.assign({ t: Date.now(), v: v }, ekstra || {})); simpanCache(); }
  function galat(code, msg, fields) { var e = new Error(msg); e.code = code; e.fields = fields || null; return e; }
  function tunggu(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function key(a, p) { return a + '|' + JSON.stringify(p || {}); }
  function emit(n, d) { (bus[n] || []).slice().forEach(function (f) { try { f(d); } catch (e) { console.error(e); } }); }
  function on(n, f) { (bus[n] = bus[n] || []).push(f); return function () { bus[n] = (bus[n] || []).filter(function (x) { return x !== f; }); }; }
  function simpan() { try { localStorage.setItem(KEY, JSON.stringify({ token: S.token, me: S.me })); } catch (e) { } }
  function muat() { try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && o.token) { var p = JSON.parse(atob(o.token.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))); if (p.x > Date.now()) { S.token = o.token; S.me = o.me; pulihkanCache(); return true; } } } catch (e) { } return false; }
  function hapusSesi() { try { sessionStorage.removeItem(kunciSesi()); } catch (e) { } S.token = ''; S.me = null; cache.clear(); epoch++; try { localStorage.removeItem(KEY); localStorage.removeItem('hrmini.boot'); } catch (e) { } }

  var demoMuat = null;
  function demo() { if (!demoMuat) demoMuat = new Promise(function (ok, no) { var s = document.createElement('script'); s.src = 'js/demo-backend.js?v=' + CFG.VERSI; s.onload = function () { ok(window.__DEMO); }; s.onerror = function () { no(galat('NETWORK', 'Berkas demo tidak ditemukan. Isi GAS_URL di js/config.js.')); }; document.head.appendChild(s); }); return demoMuat; }
  function kirim(body) {
    if (CFG.DEMO) return demo().then(function (d) { return new Promise(function (r) { setTimeout(function () { r(JSON.parse(d.post(JSON.stringify(body)))); }, 25); }); });
    var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, 45000);
    return fetch(CFG.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: ctl.signal, redirect: 'follow' }).then(function (r) { return r.json(); }).finally(function () { clearTimeout(t); });
  }
  function kuras() { if (S.token && !API.kurasJalan) { API.kurasJalan = true; kirim({ action: 'notif.kuras', token: S.token, payload: {} }).catch(function () { }).finally(function () { setTimeout(function () { API.kurasJalan = false; }, 8000); }); } }

  /* panggilan inti. opt.tulis → tanpa auto-retry jaringan (hindari data ganda). */
  function call(action, payload, opt) {
    opt = opt || {}; payload = payload || {}; var body = { action: action, token: S.token, payload: payload }, t0 = Date.now(), i = 0;
    function coba() {
      return kirim(body).then(function (res) {
        var ms = Date.now() - t0; stat.n++; stat.last = ms; stat.ms += ms; if (res.cached) stat.cached++; emit('stat', stat);
        if (res.tokenBaru) { S.token = res.tokenBaru; simpan(); }
        if (res.nq) setTimeout(kuras, 700);
        if (!res.ok) {
          var c = res.error.code;
          if (c === 'SERVER_BUSY' && i < 3) { i++; return tunggu(600 * i).then(coba); }
          if (c === 'AUTH_REQUIRED' && S.token && action !== 'auth.login') { emit('habis'); }
          throw galat(c, res.error.message, res.error.fields);
        }
        return opt.penuh ? res : res.data;
      }, function (e) {
        if (e && e.code) throw e;
        if (!opt.tulis && i < 2) { i++; return tunggu(500 * i).then(coba); }
        throw galat('NETWORK', navigator.onLine === false ? 'Anda sedang offline. Sambungkan internet lalu coba lagi.' : 'Koneksi ke server gagal. ' + (opt.tulis ? 'Periksa dulu apakah data sudah tersimpan sebelum mengulang.' : 'Coba lagi.'));
      });
    }
    return coba();
  }
  /* ---- penggabung permintaan baca: semua r() dalam satu tick (~12 ms) dikirim sebagai 1 'batch' (maks. 10/eksekusi) ---- */
  var antri = [], timer = 0;
  function antre(action, payload) { return new Promise(function (ok, no) { antri.push({ a: action, p: payload, ok: ok, no: no }); if (!timer) timer = setTimeout(kosongkan, 12); }); }
  function kosongkan() {
    timer = 0; var q = antri.splice(0, antri.length);
    for (var i = 0; i < q.length; i += 10) (function (g) {
      if (g.length === 1) { call(g[0].a, g[0].p, {}).then(g[0].ok, g[0].no); return; }   // satu aksi: tanpa amplop batch
      call('batch', { calls: g.map(function (c) { return { action: c.a, payload: c.p }; }) }, {}).then(function (arr) {
        arr.forEach(function (r, j) {
          var c = g[j]; if (r && r.tokenBaru) { S.token = r.tokenBaru; simpan(); }
          if (r && r.ok) return c.ok(r.data);
          var e = (r && r.error) || { code: 'SERVER', message: 'Respons batch tidak valid.' };
          if (e.code === 'SERVER_BUSY') return call(c.a, c.p, {}).then(c.ok, c.no);
          if (e.code === 'AUTH_REQUIRED' && S.token) emit('habis');
          c.no(galat(e.code, e.message, e.fields));
        });
      }, function (e) { g.forEach(function (c) { c.no(e); }); });
    })(q.slice(i, i + 10));
  }
  /* bacaan halaman aktif (urut pertama kali diminta) → dilampirkan otomatis sebagai _sesudah pada tulis berikutnya */
  /* Sesi berakhir saat permintaan baca masih berjalan (mis. keluar/ganti akun): janji tidak pernah selesai — layar masuk sudah ditampilkan
     lewat event 'habis', jadi halaman lama tidak perlu menampilkan galat dan tidak ada "unhandled rejection" di konsol. */
  function jaga(p) { return p.then(null, function (e) { if (e && e.code === 'AUTH_REQUIRED') return new Promise(function () { }); throw e; }); }
  var halaman = [], BERAT = /^(lap\.|gaji\.preview|dok\.pdf|gaji\.slip_pdf|data\.|sistem\.|notif\.)/, TULIS_BERAT = /^(auth\.|gaji\.hitung|gaji\.finalkan|data\.|sistem\.|dok\.pdf|notif\.kuras)/;
  function catat(a, p) { if (BERAT.test(a)) return; var k = key(a, p); for (var i = 0; i < halaman.length; i++) if (halaman[i].k === k) return; if (halaman.length < 6) halaman.push({ k: k, a: a, p: p }); }
  window.addEventListener('hashchange', function () { halaman = []; });

  var API = {
    S: S, stat: stat, on: on, emit: emit, galat: galat, muat: muat, simpan: simpan, hapusSesi: hapusSesi, kurasJalan: false,
    /* baca: cache memori (ttl dtk) */
    r: function (action, payload, opt) {
      opt = opt || {}; var k = key(action, payload), h = cache.get(k), ttl = (opt.ttl === undefined ? 30 : opt.ttl) * 1000;
      if (!opt.prefetch) catat(action, payload);
      if (h && h.v !== undefined && !h.basi && !opt.segar && Date.now() - h.t < ttl) return Promise.resolve(h.v);
      if (h && h.p) return jaga(h.p);                                                  // dedupe: permintaan identik menumpang
      var ep = epoch, p = antre(action, payload).then(function (v) { if (ep === epoch) taruh(k, v); else cache.delete(k); return v; }, function (e) { var x = cache.get(k); if (x && x.p === p) { if (x.v === undefined) cache.delete(k); else delete x.p; } throw e; });
      cache.set(k, { t: h ? h.t : 0, v: h ? h.v : undefined, basi: h ? h.basi : false, p: p }); p.then(function () { }, function () { }); return jaga(p);
    },
    /* stale-while-revalidate: cb(data, basi) dipanggil segera dgn data cache. Masih segar (< ttl, bawaan 30 dtk) → selesai tanpa
       panggilan server (turbo2: kembali ke menu = 0 panggilan). Basi → segarkan di latar, cb lagi hanya bila data berubah. */
    swr: function (action, payload, cb, opt) {
      opt = opt || {}; if (!opt.prefetch) catat(action, payload);
      var k = key(action, payload), h = cache.get(k), ttl = (opt.ttl === undefined ? 30 : opt.ttl) * 1000, lama = h && h.v !== undefined ? JSON.stringify(h.v) : null;
      if (h && h.v !== undefined) { var segar = !h.basi && Date.now() - h.t < ttl; cb(h.v, !segar); if (segar && !opt.segar) return Promise.resolve(h.v); }
      return API.r(action, payload, Object.assign({}, opt, { ttl: 0, segar: true })).then(function (v) { if (lama === null || JSON.stringify(v) !== lama) cb(v, false); return v; });
    },
    /* tulis: bersihkan cache, kabari halaman */
    w: function (action, payload, opt) {
      opt = opt || {}; var ikut = opt.sesudah === false || TULIS_BERAT.test(action) ? [] : (opt.sesudah || halaman.slice(0, 3).map(function (x) { return [x.a, x.p]; }));
      var body = ikut.length ? Object.assign({}, payload, { _sesudah: ikut }) : payload; epoch++;
      return call(action, body, Object.assign({ tulis: true, penuh: true }, { })).then(function (res) {
        epoch++; cache.clear();                                                          // setelah tulis: data tidak boleh terlihat basi
        (res.sesudah || []).forEach(function (r, i) { if (r && r.ok) taruh(key(ikut[i][0], ikut[i][1]), r.data, { post: true }); });
        emit('ubah', action); return res.data;
      });
    },
    bust: function () { cache.clear(); epoch++; },
    /* panggilan langsung: tanpa cache, tanpa batch, tanpa ulang otomatis (OCR/AI, unggah besar) */
    langsung: function (action, payload) { return call(action, payload || {}, { tulis: true }); },
    /* ambil lebih dulu (turbo2 §4.2): lewati yang sudah ada di cache (termasuk yang dipulihkan basi setelah F5 — halaman menyegarkannya sendiri via SWR) */
    prefetch: function (daftar) { daftar.forEach(function (c) { var h = cache.get(key(c[0], c[1] || {})); if (h && (h.v !== undefined || h.p)) return; API.r(c[0], c[1] || {}, { ttl: 60, prefetch: true }).catch(function () { }); }); },
    batch: function (calls) { return call('batch', { calls: calls.map(function (c) { return { action: c[0], payload: c[1] || {} }; }) }, {}).then(function (arr) { arr.forEach(function (r, i) { if (r && r.ok) taruh(key(calls[i][0], calls[i][1]), r.data); }); return arr; }); },
    pulihkan: pulihkanCache,
    publik: function (action, payload) { return call(action, payload, { tulis: /putus|masuk|google/.test(action) }); },
    panas: function (l) { if (CFG.DEMO || !CFG.GAS_URL) return; try { fetch(CFG.GAS_URL + '?w=' + (l || 'tick'), { mode: 'no-cors', cache: 'no-store' }).catch(function () { }); } catch (e) { } },   // ping pemanas: gagal = diabaikan (bukan galat tak tertangani)
    keluar: function () { hapusSesi(); emit('keluar'); }
  };
  /* sesi: login (sandi / demo tanpa sandi) → boot + dasbor dalam 1 panggilan (_sesudah) */
  /* login → boot + dasbor + panel kehadiran dalam 1 panggilan. dash.kehadiran ditolak RBAC untuk peran tanpa akses (diabaikan, tidak di-cache). */
  var SESUDAH_LOGIN = [['auth.boot', {}], ['dash.data', {}], ['dash.kehadiran', {}]];
  function terimaLogin(res) { cache.clear(); epoch++; S.token = res.data.token; S.me = res.data.me; simpan(); (res.sesudah || []).forEach(function (r, i) { if (r && r.ok && SESUDAH_LOGIN[i]) taruh(key(SESUDAH_LOGIN[i][0], {}), r.data, { post: true }); }); return res.data; }
  API.masuk = function (email, sandi) {
    return call('auth.login', { email: email, sandi: sandi, _sesudah: SESUDAH_LOGIN }, { penuh: true, tulis: true }).then(terimaLogin);
  };
  API.demo = function (peran) {
    return call('auth.demo', { peran: peran, _sesudah: SESUDAH_LOGIN }, { penuh: true, tulis: true }).then(terimaLogin);
  };
  API.google = function (cred) { return call('auth.google', { credential: cred }, { tulis: true }).then(function (d) { S.token = d.token; S.me = d.me; simpan(); return d; }); };
  API.gantiToken = function (t) { S.token = t; simpan(); };
  window.addEventListener('online', function () { emit('online'); }); window.addEventListener('offline', function () { emit('offline'); });
  window.API = API;
})();
