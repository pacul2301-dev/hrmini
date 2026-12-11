/* api.js — klien REST untuk backend GAS: POST text/plain (tanpa preflight CORS), token sesi, cache SWR di memori,
   retry aman (hanya baca / SERVER_BUSY), batch, _sesudah, penjaga offline, penghangat server. */
(function () {
  var S = { token: '', me: null }, cache = new Map(), bus = {}, stat = { n: 0, last: 0, ms: 0, cached: 0 };
  var KEY = 'hrmini.sesi';
  function galat(code, msg, fields) { var e = new Error(msg); e.code = code; e.fields = fields || null; return e; }
  function tunggu(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function key(a, p) { return a + '|' + JSON.stringify(p || {}); }
  function emit(n, d) { (bus[n] || []).slice().forEach(function (f) { try { f(d); } catch (e) { console.error(e); } }); }
  function on(n, f) { (bus[n] = bus[n] || []).push(f); return function () { bus[n] = (bus[n] || []).filter(function (x) { return x !== f; }); }; }
  function simpan() { try { localStorage.setItem(KEY, JSON.stringify({ token: S.token, me: S.me })); } catch (e) { } }
  function muat() { try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && o.token) { var p = JSON.parse(atob(o.token.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))); if (p.x > Date.now()) { S.token = o.token; S.me = o.me; return true; } } } catch (e) { } return false; }
  function hapusSesi() { S.token = ''; S.me = null; cache.clear(); try { localStorage.removeItem(KEY); localStorage.removeItem('hrmini.boot'); } catch (e) { } }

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
      if (g.length === 1) { call(g[0].a, g[0].p, {}).then(g[0].ok, g[0].no); return; }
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
  var halaman = [], BERAT = /^(lap\.|gaji\.preview|dok\.pdf|gaji\.slip_pdf|data\.|sistem\.|notif\.)/, TULIS_BERAT = /^(auth\.|gaji\.hitung|gaji\.finalkan|data\.|sistem\.|dok\.pdf|notif\.kuras)/;
  function catat(a, p) { if (BERAT.test(a)) return; var k = key(a, p); for (var i = 0; i < halaman.length; i++) if (halaman[i].k === k) return; if (halaman.length < 6) halaman.push({ k: k, a: a, p: p }); }
  window.addEventListener('hashchange', function () { halaman = []; });

  var API = {
    S: S, stat: stat, on: on, emit: emit, galat: galat, muat: muat, simpan: simpan, hapusSesi: hapusSesi, kurasJalan: false,
    /* baca: cache memori (ttl dtk) */
    r: function (action, payload, opt) {
      opt = opt || {}; var k = key(action, payload), h = cache.get(k), ttl = (opt.ttl === undefined ? 30 : opt.ttl) * 1000;
      if (!opt.prefetch) catat(action, payload);
      if (h && h.post && h.v !== undefined && Date.now() - h.t < 4000) return Promise.resolve(h.v);   // hasil _sesudah baru saja diterima: tak perlu ambil ulang
      if (h && !opt.segar && Date.now() - h.t < ttl) return Promise.resolve(h.v);
      if (h && h.p) return h.p;
      var p = antre(action, payload).then(function (v) { cache.set(k, { t: Date.now(), v: v }); return v; }, function (e) { cache.delete(k); throw e; });
      cache.set(k, { t: h ? h.t : 0, v: h ? h.v : undefined, p: p }); p.then(function () { }, function () { }); return p;
    },
    /* stale-while-revalidate: cb(data, basi) dipanggil segera dgn data lama (jika ada), lalu dgn data baru bila berbeda */
    swr: function (action, payload, cb, opt) {
      if (!(opt && opt.prefetch)) catat(action, payload);
      var k = key(action, payload), h = cache.get(k), lama = h && h.v !== undefined ? JSON.stringify(h.v) : null;
      if (h && h.post && h.v !== undefined && Date.now() - h.t < 4000) { cb(h.v, false); return Promise.resolve(h.v); }
      if (h && h.v !== undefined) cb(h.v, true);
      return API.r(action, payload, Object.assign({ ttl: 0, segar: true }, opt)).then(function (v) { if (lama === null || JSON.stringify(v) !== lama) cb(v, false); return v; });
    },
    /* tulis: bersihkan cache, kabari halaman */
    w: function (action, payload, opt) {
      opt = opt || {}; var ikut = opt.sesudah === false || TULIS_BERAT.test(action) ? [] : (opt.sesudah || halaman.slice(0, 3).map(function (x) { return [x.a, x.p]; }));
      var body = ikut.length ? Object.assign({}, payload, { _sesudah: ikut }) : payload;
      return call(action, body, Object.assign({ tulis: true, penuh: true }, { })).then(function (res) {
        cache.clear();
        (res.sesudah || []).forEach(function (r, i) { if (r && r.ok) cache.set(key(ikut[i][0], ikut[i][1]), { t: Date.now(), v: r.data, post: true }); });
        emit('ubah', action); return res.data;
      });
    },
    bust: function () { cache.clear(); },
    prefetch: function (daftar) { daftar.forEach(function (c) { API.r(c[0], c[1] || {}, { ttl: 60, prefetch: true }).catch(function () { }); }); },
    batch: function (calls) { return call('batch', { calls: calls.map(function (c) { return { action: c[0], payload: c[1] || {} }; }) }, {}).then(function (arr) { arr.forEach(function (r, i) { if (r && r.ok) cache.set(key(calls[i][0], calls[i][1]), { t: Date.now(), v: r.data }); }); return arr; }); },
    publik: function (action, payload) { return call(action, payload, { tulis: /putus|masuk|google/.test(action) }); },
    panas: function (l) { if (CFG.DEMO || !CFG.GAS_URL) return; try { fetch(CFG.GAS_URL + '?w=' + (l || 'tick'), { mode: 'no-cors', cache: 'no-store' }); } catch (e) { } },
    keluar: function () { hapusSesi(); emit('keluar'); }
  };
  /* sesi */
  API.masuk = function (email, sandi) {
    return call('auth.login', { email: email, sandi: sandi, _sesudah: [['auth.boot', {}], ['dash.data', {}]] }, { penuh: true, tulis: true }).then(function (res) { S.token = res.data.token; S.me = res.data.me; simpan(); (res.sesudah || []).forEach(function (r, i) { if (r && r.ok) cache.set(key(['auth.boot', 'dash.data'][i], {}), { t: Date.now(), v: r.data, post: true }); }); return res.data; });
  };
  API.google = function (cred) { return call('auth.google', { credential: cred }, { tulis: true }).then(function (d) { S.token = d.token; S.me = d.me; simpan(); return d; }); };
  API.gantiToken = function (t) { S.token = t; simpan(); };
  window.addEventListener('online', function () { emit('online'); }); window.addEventListener('offline', function () { emit('offline'); });
  window.API = API;
})();
