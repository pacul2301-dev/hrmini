/* BUNDEL DEMO (dibuat oleh tools/build.js): backend .gs asli + simulator GAS berjalan di browser. Hanya dimuat saat GAS_URL kosong. */
/* gasmock.js — Tiruan layanan Google Apps Script (Sheets, Drive, Cache, Properties, Lock, Utilities, Mail, UrlFetch, ScriptApp).
   Portabel: jalan di Node (uji) dan di peramban (mode demo). Menghitung getValues/setValues untuk anggaran kinerja.
   Meniru perilaku Sheets: string tanggal/angka/TRUE diubah jenisnya kecuali kolom berformat teks '@'. */
(function (root) {
  'use strict';
  var TZ_OFFSET = 7 * 3600e3; // Asia/Jakarta

  /* ---------- SHA-256 / HMAC murni JS ---------- */
  var K = new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
  function sha256(bytes) {
    var l = bytes.length, nb = ((l + 9 + 63) >> 6) << 6, m = new Uint8Array(nb); m.set(bytes); m[l] = 0x80;
    var bits = l * 8, dv = new DataView(m.buffer); dv.setUint32(nb - 4, bits >>> 0); dv.setUint32(nb - 8, Math.floor(bits / 4294967296));
    var h = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]), w = new Uint32Array(64);
    function rr(x, n) { return (x >>> n) | (x << (32 - n)); }
    for (var o = 0; o < nb; o += 64) {
      for (var i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4);
      for (i = 16; i < 64; i++) { var s0 = rr(w[i-15],7) ^ rr(w[i-15],18) ^ (w[i-15] >>> 3), s1 = rr(w[i-2],17) ^ rr(w[i-2],19) ^ (w[i-2] >>> 10); w[i] = (w[i-16] + s0 + w[i-7] + s1) | 0; }
      var a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
      for (i = 0; i < 64; i++) {
        var S1 = rr(e,6) ^ rr(e,11) ^ rr(e,25), ch = (e & f) ^ (~e & g), t1 = (hh + S1 + ch + K[i] + w[i]) | 0;
        var S0 = rr(a,2) ^ rr(a,13) ^ rr(a,22), mj = (a & b) ^ (a & c) ^ (b & c), t2 = (S0 + mj) | 0;
        hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0; h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + hh) | 0;
    }
    var out = new Uint8Array(32), od = new DataView(out.buffer); for (i = 0; i < 8; i++) od.setUint32(i * 4, h[i]); return out;
  }
  function hmac256(key, msg) {
    if (key.length > 64) key = sha256(key);
    var k = new Uint8Array(64); k.set(key); var ip = new Uint8Array(64 + msg.length), op = new Uint8Array(96);
    for (var i = 0; i < 64; i++) { ip[i] = k[i] ^ 0x36; op[i] = k[i] ^ 0x5c; }
    ip.set(msg, 64); op.set(sha256(ip), 64); return sha256(op);
  }
  function sha1(bytes) { // hanya untuk DigestAlgorithm.SHA_1 bila diminta (jarang); jatuh ke SHA-256 terpotong
    return sha256(bytes).slice(0, 20);
  }
  function utf8(s) { return new TextEncoder().encode(String(s)); }
  function toBytes(v) { if (typeof v === 'string') return utf8(v); var a = new Uint8Array(v.length); for (var i = 0; i < v.length; i++) a[i] = v[i] & 255; return a; }
  function signed(u8) { var a = new Array(u8.length); for (var i = 0; i < u8.length; i++) a[i] = u8[i] > 127 ? u8[i] - 256 : u8[i]; return a; }
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function b64enc(u8, web) {
    var s = '', i, a = web ? B64.slice(0, 62) + '-_' : B64;
    for (i = 0; i + 2 < u8.length; i += 3) { var n = (u8[i] << 16) | (u8[i+1] << 8) | u8[i+2]; s += a[n >> 18 & 63] + a[n >> 12 & 63] + a[n >> 6 & 63] + a[n & 63]; }
    var r = u8.length - i; if (r === 1) { n = u8[i] << 16; s += a[n >> 18 & 63] + a[n >> 12 & 63] + '=='; } else if (r === 2) { n = (u8[i] << 16) | (u8[i+1] << 8); s += a[n >> 18 & 63] + a[n >> 12 & 63] + a[n >> 6 & 63] + '='; }
    return s;
  }
  function b64dec(s) {
    s = String(s).replace(/-/g, '+').replace(/_/g, '/').replace(/[^A-Za-z0-9+\/]/g, ''); var out = [], buf = 0, bits = 0;
    for (var i = 0; i < s.length; i++) { buf = (buf << 6) | B64.indexOf(s[i]); bits += 6; if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 255); } }
    return new Uint8Array(out);
  }
  function hex(u8) { var s = ''; for (var i = 0; i < u8.length; i++) s += (u8[i] < 16 ? '0' : '') + u8[i].toString(16); return s; }

  /* ---------- tanggal (Asia/Jakarta) ---------- */
  var BLN = ['January','February','March','April','May','June','July','August','September','October','November','December'], HARI = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  /* Zona waktu (jam dari UTC). Sheets menafsirkan teks tanggal/jam yang ditulis memakai zona SPREADSHEET-nya;
     zona spreadsheet bisa berbeda dari zona skrip (Asia/Jakarta) — mis. akun Google yang zonanya belum diatur. */
  var ZONA = { 'Asia/Jakarta': 7, 'Asia/Makassar': 8, 'Asia/Jayapura': 9, 'Asia/Singapore': 8, 'America/Los_Angeles': -8, 'America/New_York': -5, 'Europe/London': 0, 'UTC': 0, 'Etc/GMT': 0 };
  function offZona(tz) { return (tz in ZONA ? ZONA[tz] : 7) * 3600e3; }
  function formatDate(d, tz, fmt) {
    var t = new Date(d.getTime() + offZona(tz)), Y = t.getUTCFullYear(), M = t.getUTCMonth(), D = t.getUTCDate(), h = t.getUTCHours(), mi = t.getUTCMinutes(), s = t.getUTCSeconds(), wd = t.getUTCDay();
    return String(fmt).replace(/'([^']*)'|yyyy|yy|MMMM|MMM|MM|M|dd|d|HH|H|mm|ss|SSS|EEEE|EEE|Z/g, function (m, lit) {
      if (lit !== undefined) return lit;
      switch (m) { case 'yyyy': return String(Y); case 'yy': return String(Y).slice(2); case 'MMMM': return BLN[M]; case 'MMM': return BLN[M].slice(0, 3); case 'MM': return p2(M + 1); case 'M': return String(M + 1);
        case 'dd': return p2(D); case 'd': return String(D); case 'HH': return p2(h); case 'H': return String(h); case 'mm': return p2(mi); case 'ss': return p2(s); case 'SSS': return '000';
        case 'EEEE': return HARI[wd]; case 'EEE': return HARI[wd].slice(0, 3); case 'Z': var o = offZona(tz) / 36e5; return (o < 0 ? '-' : '+') + p2(Math.abs(o)) + '00'; }
      return m;
    });
  }
  function jkt(y, mo, d, h, mi, s, off) { return new Date(Date.UTC(y, mo, d, h - (off === undefined ? 7 : off), mi, s || 0)); }

  /* ---------- Sheets ---------- */
  var RX_NUM = /^-?\d+(\.\d+)?$/, RX_TGL = /^(\d{4})-(\d{2})-(\d{2})$/, RX_JAM = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/, RX_TGLJAM = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?$/;
  function parseSel(v, teks, off) {
    if (typeof v !== 'string') return v;
    if (v.length > 1 && v[0] === "'" && /^'[=+\-@]/.test(v)) return v.slice(1);
    if (teks) return v;
    var m;
    if (/^(true|false)$/i.test(v)) return v.toLowerCase() === 'true';
    if (RX_NUM.test(v) && v.replace(/^-/, '').replace('.', '').length <= 15 && !/^-?0\d/.test(v)) return Number(v);
    if ((m = RX_TGL.exec(v)) && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31) return jkt(+m[1], +m[2] - 1, +m[3], 0, 0, 0, off);
    if ((m = RX_TGLJAM.exec(v)) && +m[2] <= 12 && +m[4] < 24) return jkt(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0), off);
    if ((m = RX_JAM.exec(v)) && +m[1] < 24 && +m[2] < 60) return jkt(1899, 11, 30, +m[1], +m[2], +(m[3] || 0), off);
    return v;
  }

  function crear(opt) {
    opt = opt || {};
    var G = { __stat: { baca: 0, tulis: 0, eksekusi: 0 }, __mail: [], __fetch: [], __triggers: [], __log: [], __fetchHandlers: [] };
    var uuidN = 0;
    function uuid() { var b = new Uint8Array(16); for (var i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; var h = hex(b); return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20); }

    /* Blob */
    function Blob(data, mime, name) { this._b = typeof data === 'string' ? utf8(data) : toBytes(data); this._m = mime || 'application/octet-stream'; this._n = name || ''; }
    Blob.prototype = { getBytes: function () { return signed(this._b); }, getDataAsString: function () { return new TextDecoder().decode(this._b); }, getContentType: function () { return this._m; }, getName: function () { return this._n; }, setName: function (n) { this._n = n; return this; },
      setContentType: function (m) { this._m = m; return this; }, copyBlob: function () { return new Blob(this._b, this._m, this._n); },
      getAs: function (mime) { if (mime === 'application/pdf') return new Blob('%PDF-1.4 mock ' + this.getDataAsString().length + ' ' + (this.getDataAsString().replace(/<[^>]+>/g, ' ').slice(0, 200)), mime, (this._n || 'dok').replace(/\.\w+$/, '') + '.pdf'); return new Blob(this._b, mime, this._n); } };

    /* Utilities */
    G.Utilities = {
      DigestAlgorithm: { MD5: 'MD5', SHA_1: 'SHA_1', SHA_256: 'SHA_256' }, MacAlgorithm: { HMAC_SHA_256: 'HMAC_SHA_256' },
      getUuid: uuid,
      computeDigest: function (alg, v) { var b = toBytes(v); return signed(alg === 'SHA_1' ? sha1(b) : alg === 'MD5' ? sha256(b).slice(0, 16) : sha256(b)); },
      computeHmacSha256Signature: function (v, k) { return signed(hmac256(toBytes(k), toBytes(v))); },
      base64Encode: function (v) { return b64enc(toBytes(v)); }, base64EncodeWebSafe: function (v) { return b64enc(toBytes(v), true); },
      base64Decode: function (s) { return signed(b64dec(s)); }, base64DecodeWebSafe: function (s) { return signed(b64dec(s)); },
      newBlob: function (d, m, n) { return new Blob(d, m, n); }, formatDate: formatDate, sleep: function () { },
      parseCsv: function (s) { return String(s).split(/\r?\n/).filter(Boolean).map(function (l) { return l.split(','); }); }
    };
    G.Session = { getScriptTimeZone: function () { return 'Asia/Jakarta'; }, getActiveUser: function () { return { getEmail: function () { return opt.email || ''; } }; }, getEffectiveUser: function () { return { getEmail: function () { return opt.email || 'pemilik@contoh.id'; } }; } };

    /* Properties */
    var props = {};
    var sp = { getProperties: function () { var o = {}; Object.keys(props).forEach(function (k) { o[k] = props[k]; }); return o; }, getProperty: function (k) { return k in props ? props[k] : null; },
      setProperty: function (k, v) { props[k] = String(v); return sp; }, setProperties: function (o, del) { if (del) props = {}; Object.keys(o).forEach(function (k) { props[k] = String(o[k]); }); return sp; },
      deleteProperty: function (k) { delete props[k]; return sp; }, deleteAllProperties: function () { props = {}; return sp; } };
    G.PropertiesService = { getScriptProperties: function () { return sp; }, getUserProperties: function () { return sp; } };

    /* Cache (batas 100 KB per nilai, TTL, maks 6 jam) */
    var cache = {}, cacheN = 0;
    var cs = {
      get: function (k) { var e = cache[k]; if (!e) return null; if (e.x < Date.now()) { delete cache[k]; return null; } return e.v; },
      getAll: function (ks) { var o = {}; ks.forEach(function (k) { var v = cs.get(k); if (v !== null) o[k] = v; }); return o; },
      put: function (k, v, ttl) { v = String(v); if (v.length > 100000) throw new Error('Argument too large: value'); cache[k] = { v: v, x: Date.now() + Math.min(ttl || 600, 21600) * 1000 }; },
      putAll: function (m, ttl) { Object.keys(m).forEach(function (k) { cs.put(k, m[k], ttl); }); },
      remove: function (k) { delete cache[k]; }, removeAll: function (ks) { ks.forEach(function (k) { delete cache[k]; }); }
    };
    G.CacheService = { getScriptCache: function () { return cs; }, getUserCache: function () { return cs; } };
    G.__cacheClear = function () { cache = {}; };

    /* Lock (tidak reentrant) */
    var locked = false;
    G.LockService = { getScriptLock: function () { return { tryLock: function () { if (locked) return false; locked = true; return true; }, releaseLock: function () { locked = false; }, waitLock: function () { if (locked) throw new Error('Lock timeout'); locked = true; } }; }, getUserLock: function () { return G.LockService.getScriptLock(); } };
    G.__lockStatus = function () { return locked; };

    /* Drive */
    var files = {}, folders = { root: { id: 'root', name: 'Drive', parent: null, kids: [] } };
    function Iter(arr) { var i = 0; return { hasNext: function () { return i < arr.length; }, next: function () { return arr[i++]; } }; }
    function mkFolder(name, parent) { var id = 'F' + (++uuidN) + uuid().slice(0, 8); var f = { id: id, name: name, parent: parent, trashed: false }; folders[id] = f; return wrapFolder(f); }
    function mkFile(blob, parent, nm) { var id = 'D' + (++uuidN) + uuid().slice(0, 8); var f = { id: id, name: nm || blob.getName() || 'berkas', blob: blob, parent: parent, trashed: false, created: new Date(), sheet: null }; files[id] = f; return wrapFile(f); }
    function wrapFile(f) { var w = { getId: function () { return f.id; }, getName: function () { return f.name; }, setName: function (n) { f.name = n; return w; }, getBlob: function () { return f.blob; }, getSize: function () { return f.blob ? f.blob._b.length : 0; }, setTrashed: function (t) { f.trashed = !!t; return w; }, isTrashed: function () { return f.trashed; },
      getUrl: function () { return 'https://drive.google.com/file/d/' + f.id + '/view'; }, getDateCreated: function () { return f.created; }, getMimeType: function () { return f.blob ? f.blob._m : 'application/vnd.google-apps.spreadsheet'; },
      moveTo: function (fo) { f.parent = fo.getId(); return w; }, setSharing: function () { return w; }, setDescription: function () { return w; } }; return w; }
    function wrapFolder(f) { var w = { getId: function () { return f.id; }, getName: function () { return f.name; }, createFolder: function (n) { return mkFolder(n, f.id); }, createFile: function (b) { if (b && b.getBytes === undefined) b = new Blob(String(b), 'text/plain', 'berkas'); return mkFile(b, f.id); },
      getFoldersByName: function (n) { return Iter(Object.keys(folders).filter(function (k) { return folders[k].parent === f.id && folders[k].name === n && !folders[k].trashed; }).map(function (k) { return wrapFolder(folders[k]); })); },
      getFilesByName: function (n) { return Iter(Object.keys(files).filter(function (k) { return files[k].parent === f.id && files[k].name === n && !files[k].trashed; }).map(function (k) { return wrapFile(files[k]); })); },
      getFiles: function () { return Iter(Object.keys(files).filter(function (k) { return files[k].parent === f.id && !files[k].trashed; }).map(function (k) { return wrapFile(files[k]); })); },
      setTrashed: function (t) { f.trashed = !!t; return w; }, getUrl: function () { return 'https://drive.google.com/drive/folders/' + f.id; }, setSharing: function () { return w; } }; return w; }
    G.DriveApp = { Access: { PRIVATE: 'PRIVATE' }, Permission: { NONE: 'NONE', VIEW: 'VIEW' }, getRootFolder: function () { return wrapFolder(folders.root); }, createFolder: function (n) { return mkFolder(n, 'root'); },
      createFile: function (b) { return mkFile(b, 'root'); },
      getFolderById: function (id) { if (!folders[id]) throw new Error('Tidak ada folder dengan ID: ' + id); return wrapFolder(folders[id]); },
      getFileById: function (id) { if (!files[id]) throw new Error('Tidak ada berkas dengan ID: ' + id); return wrapFile(files[id]); }, getFoldersByName: function (n) { return wrapFolder(folders.root).getFoldersByName(n); } };
    G.__drive = { files: files, folders: folders };

    /* Spreadsheet */
    var books = {};
    function Range(sh, r, c, nr, nc) { this.sh = sh; this.r = r; this.c = c; this.nr = nr; this.nc = nc; }
    Range.prototype = {
      getValues: function () { G.__stat.baca++; var out = []; for (var i = 0; i < this.nr; i++) { var row = []; for (var j = 0; j < this.nc; j++) { var v = (this.sh.data[this.r - 1 + i] || [])[this.c - 1 + j]; row.push(v === undefined || v === null ? '' : v); } out.push(row); } return out; },
      getValue: function () { return this.getValues()[0][0]; },
      setValues: function (vals) {
        G.__stat.tulis++; if (!vals || vals.length !== this.nr || (vals[0] && vals[0].length !== this.nc)) throw new Error('Jumlah baris/kolom data tidak cocok dengan rentang (' + this.nr + 'x' + this.nc + ' vs ' + (vals && vals.length) + 'x' + (vals && vals[0] && vals[0].length) + ').');
        var sh = this.sh; if (this.r - 1 + this.nr > sh.maxRows) throw new Error('Rentang di luar batas sheet.');
        for (var i = 0; i < this.nr; i++) { var ri = this.r - 1 + i; if (!sh.data[ri]) sh.data[ri] = []; for (var j = 0; j < this.nc; j++) { var ci = this.c - 1 + j, v = vals[i][j]; if (typeof v === 'object' && v !== null && !(v instanceof Date)) throw new Error('Nilai objek tidak valid di sel.'); sh.data[ri][ci] = parseSel(v, !!sh.teks[ci], ZONA[sh.book.zona] !== undefined ? ZONA[sh.book.zona] : 7); } }
        return this;
      },
      setValue: function (v) { return this.setValues([[v]]); },
      setNumberFormat: function (f) { if (f === '@') for (var j = 0; j < this.nc; j++) this.sh.teks[this.c - 1 + j] = true; return this; },
      clearContent: function () { var sh = this.sh; for (var i = 0; i < this.nr; i++) { var ri = this.r - 1 + i; if (sh.data[ri]) for (var j = 0; j < this.nc; j++) sh.data[ri][this.c - 1 + j] = ''; } return this; },
      setFontWeight: function () { return this; }, setBackground: function () { return this; }, setFontColor: function () { return this; }, setWrap: function () { return this; }, setHorizontalAlignment: function () { return this; }
    };
    function Sheet(book, name) { this.book = book; this.name = name; this.data = []; this.maxRows = 1000; this.teks = {}; }
    Sheet.prototype = {
      getName: function () { return this.name; }, setName: function (n) { this.name = n; return this; },
      getLastRow: function () { for (var i = this.data.length - 1; i >= 0; i--) { var r = this.data[i]; if (r && r.some(function (v) { return v !== '' && v !== null && v !== undefined; })) return i + 1; } return 0; },
      getLastColumn: function () { var m = 0; this.data.forEach(function (r) { if (!r) return; for (var j = r.length - 1; j >= 0; j--) if (r[j] !== '' && r[j] !== undefined && r[j] !== null) { m = Math.max(m, j + 1); break; } }); return m; },
      getMaxRows: function () { return this.maxRows; }, getMaxColumns: function () { return 26; },
      getRange: function (r, c, nr, nc) { return new Range(this, r, c, nr || 1, nc || 1); },
      getDataRange: function () { return new Range(this, 1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn())); },
      insertRowsAfter: function (pos, n) { this.maxRows += n; }, insertColumnsAfter: function () { }, setFrozenRows: function () { }, setColumnWidth: function () { }, autoResizeColumns: function () { }, hideSheet: function () { return this; },
      appendRow: function (arr) { G.__stat.tulis++; var lr = this.getLastRow(); if (lr + 1 > this.maxRows) this.maxRows += 100; var bk = this.book; this.data[lr] = arr.map(function (v) { return parseSel(v, false, bk && ZONA[bk.zona] !== undefined ? ZONA[bk.zona] : 7); }); },
      deleteRows: function (r, n) { this.data.splice(r - 1, n); }, clear: function () { this.data = []; return this; }, getSheetId: function () { return 1; }
    };
    function Book(name) { this.id = 'SS' + (++uuidN) + uuid().slice(0, 12); this.name = name; this.zona = opt.zonaSheet || 'Asia/Jakarta'; this.sheets = [new Sheet(this, 'Sheet1')]; books[this.id] = this; var f = { id: this.id, name: name, blob: null, parent: 'root', trashed: false, created: new Date() }; files[this.id] = f; }
    Book.prototype = {
      getId: function () { return this.id; }, getName: function () { return this.name; }, getSpreadsheetTimeZone: function () { return this.zona; }, setSpreadsheetTimeZone: function (z) { this.zona = z; }, getUrl: function () { return 'https://docs.google.com/spreadsheets/d/' + this.id + '/edit'; }, rename: function (n) { this.name = n; },
      getSheets: function () { return this.sheets.slice(); }, getActiveSheet: function () { return this.sheets[0]; },
      getSheetByName: function (n) { for (var i = 0; i < this.sheets.length; i++) if (this.sheets[i].name === n) return this.sheets[i]; return null; },
      insertSheet: function (n) { if (this.getSheetByName(n)) throw new Error('Sheet bernama ' + n + ' sudah ada.'); var s = new Sheet(this, n); this.sheets.push(s); return s; },
      deleteSheet: function (s) { this.sheets = this.sheets.filter(function (x) { return x !== s; }); }, setActiveSheet: function () { }, moveActiveSheet: function () { }, flush: function () { }
    };
    G.SpreadsheetApp = { create: function (n) { return new Book(n); }, openById: function (id) { if (!books[id]) throw new Error('Tidak dapat membuka spreadsheet: ' + id); return books[id]; }, getActiveSpreadsheet: function () { return null; }, flush: function () { } };
    G.__books = books;

    /* Mail, UrlFetch, Script, Content, Logger */
    G.MailApp = { sendEmail: function (a, b, c, d) { var m = typeof a === 'object' ? a : { to: a, subject: b, body: c, htmlBody: d && d.htmlBody }; if (opt.gagalEmail) throw new Error('Service invoked too many times for one day: email.'); G.__mail.push(m); }, getRemainingDailyQuota: function () { return 100 - G.__mail.length; } };
    G.UrlFetchApp = { fetch: function (url, o) { G.__fetch.push({ url: url, opts: o }); for (var i = 0; i < G.__fetchHandlers.length; i++) { var r = G.__fetchHandlers[i](url, o || {}); if (r) return { getResponseCode: function () { return r.code; }, getContentText: function () { return r.body; } }; }
      return { getResponseCode: function () { return 200; }, getContentText: function () { return '{"status":true}'; } }; }, fetchAll: function (rs) { return rs.map(function (r) { return G.UrlFetchApp.fetch(r.url, r); }); } };
    G.ScriptApp = { newTrigger: function (fn) { var t = { fn: fn, kind: '' }; var b = { timeBased: function () { return b; }, everyMinutes: function (n) { t.kind = 'm' + n; return b; }, everyHours: function (n) { t.kind = 'h' + n; return b; }, everyDays: function (n) { t.kind = 'd' + n; return b; }, atHour: function (h) { t.h = h; return b; }, nearMinute: function () { return b; }, onMonthDay: function (d) { t.kind = 'md' + d; return b; }, inTimezone: function () { return b; }, create: function () { G.__triggers.push(t); return { getHandlerFunction: function () { return fn; }, getUniqueId: function () { return String(G.__triggers.length); } }; } }; return b; },
      getProjectTriggers: function () { return G.__triggers.map(function (t) { return { getHandlerFunction: function () { return t.fn; }, getUniqueId: function () { return t.fn; } }; }); }, deleteTrigger: function (tr) { G.__triggers = G.__triggers.filter(function (t) { return t.fn !== tr.getHandlerFunction(); }); },
      getService: function () { return { getUrl: function () { return 'https://script.google.com/macros/s/AKFAKE/exec'; } }; } };
    G.ContentService = { MimeType: { JSON: 'JSON', TEXT: 'TEXT' }, createTextOutput: function (s) { var o = { _s: s, setMimeType: function () { return o; }, getContent: function () { return o._s; } }; return o; } };
    G.Logger = { log: function () { G.__log.push([].slice.call(arguments).join(' ')); } };
    G.__gantiEksekusi = function () { G.__stat.eksekusi++; };
    return G;
  }
  root.GasMock = { crear: crear, sha256: sha256, hex: hex, utf8: utf8, parseSel: parseSel };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.GasMock;
})(typeof window !== 'undefined' ? window : globalThis);

;(function () {
  var G = window.GasMock.crear({ email: 'admin@hrmini.id' });
  var PropertiesService = G.PropertiesService, CacheService = G.CacheService, LockService = G.LockService, SpreadsheetApp = G.SpreadsheetApp, DriveApp = G.DriveApp, Utilities = G.Utilities, Session = G.Session, MailApp = G.MailApp, UrlFetchApp = G.UrlFetchApp, ScriptApp = G.ScriptApp, ContentService = G.ContentService, Logger = G.Logger;
  /* ===== Config.gs ===== */
/* ============================================================================
   Config.gs — Konfigurasi, skema Google Sheets, peran, dan pengaturan bawaan HRMini
   Semua logika lain bergantung pada berkas ini. Tidak ada rahasia di sini (lihat Rahasia.gs).
   ============================================================================ */
var APP_VERSION = '1.2.2';
var APP_NAME = 'HRMini';
var CC = (typeof CC !== 'undefined' && CC) || { A: {}, env: {}, siap: false };      // registry aksi: CC.A[nama] = { roles, tulis, publik, cache, pra, fn }

/* ---------- Skema sheet. Kolom is_dummy/dibuat_pada/diubah_pada ditambahkan otomatis (kecuali NOTAIL) ---------- */
var SKEMA = {
  Karyawan: ['id_karyawan','nama','email','no_hp','nik','jenis_kelamin','tgl_lahir','alamat','jabatan','departemen','id_lokasi','id_shift','kategori','tgl_masuk','tgl_akhir_kontrak','status','id_atasan','gaji_pokok','tarif_harian','bank','no_rekening','atas_nama','foto_id','role','password_hash','salt','aktif','id_pola','grup','wewenang_kolektif','fitur'],   // fitur: sakelar per orang, mis. "absensi:0,foto:wajib,lokasi:0,pinjaman:0,reimbursement:0,slip:0" (kosong = semua aktif)
  Dokumen_Karyawan: ['id_dok','id_karyawan','jenis','nama_file','file_id','tgl_upload','tgl_kadaluarsa'],
  Riwayat_Karyawan: ['id','id_karyawan','tanggal','jenis','dari','ke','keterangan','dibuat_oleh'],
  Siswa_PKL: ['id_siswa','nama','email','no_hp','asal_sekolah','jurusan','tgl_mulai','tgl_selesai','id_pembimbing','id_lokasi','id_shift','status','password_hash','salt','aktif','id_pola','grup'],
  Kategori_Karyawan: ['id_kategori','nama','basis_gaji','aturan_lembur_aktif'],
  Lokasi: ['id_lokasi','nama','alamat','lat','lng','radius_meter','wajib_selfie','selfie_kualitas','selfie_lebar','selfie_retensi_hari','aktif'],
  Absensi: ['id_absen','tipe_subjek','id_subjek','tanggal','jam_masuk','jam_pulang','id_lokasi','lat','lng','selfie_id','selfie_pulang_id','status','sumber','catatan'],
  Log_Edit_Absensi: ['id_log','id_absen','kolom','nilai_lama','nilai_baru','alasan','diedit_oleh','waktu'],
  Jadwal_Shift: ['id_shift','nama','jam_masuk','jam_pulang','toleransi_menit'],
  Pola_Kerja: ['id_pola','nama','tipe','hari_kerja','siklus','tgl_acuan','ikut_libur','keterangan','aktif'],   // jadwal kerja: Tetap / Rotasi_Mingguan / Rotasi_Harian
  Pengajuan: ['id_pengajuan','jenis','pemohon_id','is_kolektif','tgl_mulai','tgl_selesai','alasan','tujuan','nominal','tenor','lampiran_id','status','level_aktif','total_level','catatan_akhir','dibayar_periode','id_pos','detail'],   // detail: JSON (pemberi tugas, rincian biaya, data permintaan karyawan)
  Pengajuan_Anggota: ['id','id_pengajuan','id_karyawan','tanggal','jam_mulai','jam_selesai','durasi','tujuan','status_anggota','peran'],   // peran: Utama / Pengikut (surat tugas)
  Alur_Approval: ['id_alur','jenis_pengajuan','level','tipe_approver','approver_id','aktif'],
  Approval_Steps: ['id_step','id_pengajuan','level','approver_id','keputusan','catatan','waktu','via','token_hash','token_kedaluwarsa','token_terpakai'],
  Saldo_Cuti: ['id','id_karyawan','tahun','jatah','terpakai','sisa'],
  Pinjaman: ['id_pinjaman','id_karyawan','id_pengajuan','pokok','tenor_bulan','cicilan_per_bulan','sisa','status','tgl_mulai'],
  Cicilan_Pinjaman: ['id','id_pinjaman','periode','nominal','status'],
  Komponen_Gaji: ['id_komponen','nama','jenis','metode','nilai_atau_rumus','berlaku_untuk_kategori','urutan','aktif'],
  Aturan_Lembur: ['id_aturan','id_kategori','basis_jam_sebulan','tier','pengali','tarif_flat_per_jam','hari','aktif'],
  Slip_Gaji: ['id_slip','id_karyawan','periode','rincian_json','total_pendapatan','total_potongan','gaji_bersih','status','pdf_id','hari_hadir','jam_lembur','dihitung_pada'],
  Lowongan: ['id_lowongan','posisi','departemen','jumlah_dibutuhkan','status','tgl_buka','tgl_tutup','deskripsi'],
  Pelamar: ['id_pelamar','id_lowongan','nama','email','kontak','tahap','cv_id','catatan','skor','id_karyawan'],
  Checklist_Onboarding: ['id','id_karyawan','item','kategori','status','tgl_selesai'],
  Master_Checklist_Onboarding: ['id_item','nama_item','kategori'],
  Template_Dokumen: ['id_template','nama','jenis','isi_html','daftar_placeholder','aktif'],
  Dokumen_Terbit: ['id_dok','id_template','nomor_surat','id_karyawan','isi_final','data_json','pdf_id','token_qr','status','diterbitkan_oleh','waktu'],
  SOP: ['id_sop','judul','kategori','isi','file_id','versi','tgl_berlaku'],
  Evaluasi: ['id_eval','id_karyawan','periode','penilai_id','skor','catatan'],
  Pengumuman: ['id_pengumuman','judul','isi','target','target_nilai','tgl_mulai','tgl_selesai','dibuat_oleh'],
  Template_Email: ['id_template_email','kejadian','subjek','isi_html','pesan_wa','aktif'],
  CRM_Kontak: ['id','nama','email','no_wa','segmen','sumber','ref_id','tag','status_wa','opt_out','catatan','jumlah_pesan','terakhir_dihubungi'],
  Pengaturan: ['kunci','nilai'],
  Audit_Log: ['id','waktu','pengguna','aksi','modul','id_objek','detail'],
  Antrian_Notif: ['id','kanal','tujuan','nama_penerima','subjek','pesan','event','ref_id','prioritas','rahasia','status','percobaan','respon','dibuat_pada','dikirim_pada'],
  Nomor_Surat: ['id','kode','tahun','urut'],
  Hari_Libur: ['id_libur','tanggal','nama','jenis','diliburkan','keterangan'],   // jenis: Libur Nasional / Cuti Bersama / Libur Perusahaan
  Pos_Anggaran: ['id_pos','kode','tipe','nama','nama_proyek','work_order','pagu','keterangan','aktif'],   // tipe: OH (overhead) / Proyek (+ work order)
  Pengaturan_AI: ['ID_AI','Penyedia','Model','Urutan_Prioritas','Status_Aktif','Pemakaian_Hari_Ini','Batas_Harian_Catatan','Jenis_API','Endpoint','Tanggal_Pemakaian','Total_Berhasil','Total_Gagal','Rata_ms','Terakhir_Error','Diperbarui']   // modul setup-ai-api (kunci API di Script Properties AI_KEY_<ID_AI>)
};
SKEMA.Absensi_Arsip = SKEMA.Absensi.slice();               // arsip bulanan: hanya ditambah, tidak dimuat ke cache
var NOTAIL = { Pengaturan: 1, Audit_Log: 1, Antrian_Notif: 1, Nomor_Surat: 1, Pengaturan_AI: 1 };
var APPEND_ONLY = { Audit_Log: 1, Absensi_Arsip: 1 };                       // tidak dimuat ke cache; hanya ditambah di akhir
var EKOR = ['dibuat_pada', 'diubah_pada', 'is_dummy'];
var KOLOM = {};
Object.keys(SKEMA).forEach(function (t) { KOLOM[t] = NOTAIL[t] ? SKEMA[t].slice() : SKEMA[t].concat(EKOR); });

/* Kunci utama tiap sheet (indeks memori) dan awalan ID */
var PK = { Karyawan: 'id_karyawan', Dokumen_Karyawan: 'id_dok', Riwayat_Karyawan: 'id', Siswa_PKL: 'id_siswa', Kategori_Karyawan: 'id_kategori', Lokasi: 'id_lokasi', Absensi: 'id_absen', Absensi_Arsip: 'id_absen', Log_Edit_Absensi: 'id_log', Jadwal_Shift: 'id_shift', Pola_Kerja: 'id_pola', Pengaturan_AI: 'ID_AI', Hari_Libur: 'id_libur', Pos_Anggaran: 'id_pos',
  Pengajuan: 'id_pengajuan', Pengajuan_Anggota: 'id', Alur_Approval: 'id_alur', Approval_Steps: 'id_step', Saldo_Cuti: 'id', Pinjaman: 'id_pinjaman', Cicilan_Pinjaman: 'id', Komponen_Gaji: 'id_komponen', Aturan_Lembur: 'id_aturan',
  Slip_Gaji: 'id_slip', Lowongan: 'id_lowongan', Pelamar: 'id_pelamar', Checklist_Onboarding: 'id', Master_Checklist_Onboarding: 'id_item', Template_Dokumen: 'id_template', Dokumen_Terbit: 'id_dok', SOP: 'id_sop', Evaluasi: 'id_eval',
  Pengumuman: 'id_pengumuman', Template_Email: 'id_template_email', CRM_Kontak: 'id', Pengaturan: 'kunci', Audit_Log: 'id', Antrian_Notif: 'id', Nomor_Surat: 'id' };
var PFX = { Karyawan: 'KRY', Dokumen_Karyawan: 'DOK', Riwayat_Karyawan: 'RWY', Siswa_PKL: 'PKL', Kategori_Karyawan: 'KAT', Lokasi: 'LOK', Absensi: 'ABS', Log_Edit_Absensi: 'LOG', Jadwal_Shift: 'SFT', Pola_Kerja: 'POL', Pengaturan_AI: 'AI', Hari_Libur: 'LBR', Pos_Anggaran: 'POS', Pengajuan: 'PGJ', Pengajuan_Anggota: 'ANG',
  Alur_Approval: 'ALR', Approval_Steps: 'STP', Pinjaman: 'PJM', Cicilan_Pinjaman: 'CIC', Komponen_Gaji: 'KMP', Aturan_Lembur: 'ATR', Slip_Gaji: 'SLP', Lowongan: 'LWG', Pelamar: 'PLM', Checklist_Onboarding: 'CHK', Master_Checklist_Onboarding: 'MCK',
  Template_Dokumen: 'TPL', Dokumen_Terbit: 'DTB', SOP: 'SOP', Evaluasi: 'EVL', Pengumuman: 'PGM', Template_Email: 'TEM', Audit_Log: 'AUD', Antrian_Notif: 'ANT', CRM_Kontak: 'KTK', Nomor_Surat: 'NMR' };

/* Kolom yang HARUS disimpan sebagai teks (angka nol di depan, "2026-12" bukan tanggal, "1.0" bukan angka) */
var KOLOM_TEKS = { no_hp: 1, nik: 1, no_rekening: 1, kontak: 1, no_wa: 1, tujuan: 1, periode: 1, versi: 1, nilai: 1, nomor_surat: 1, token_hash: 1, token_qr: 1, password_hash: 1, salt: 1, kunci: 1, kode: 1, target_nilai: 1, approver_id: 1, nilai_lama: 1, nilai_baru: 1, dibayar_periode: 1, hari_kerja: 1, siklus: 1, grup: 1, Model: 1, Endpoint: 1, ID_AI: 1, fitur: 1, work_order: 1, detail: 1 };
/* Kolom rahasia: tidak pernah keluar ke klien, log, atau ekspor */
var KOLOM_RAHASIA = { password_hash: 1, salt: 1, token_hash: 1 };
/* Kolom milik server: input klien diabaikan (Server Authority) */
var KOLOM_SERVER = { dibuat_pada: 1, diubah_pada: 1, is_dummy: 1, password_hash: 1, salt: 1, token_hash: 1, token_qr: 1 };

/* ---------- Peran ---------- */
var PERAN = { admin: 'Admin HR', approver: 'Approver', direksi: 'Direksi', karyawan: 'Karyawan', pkl: 'Siswa PKL' };   // Direksi: dashboard kehadiran (baca) + bisa ditunjuk sebagai approver

/* ---------- Jenis pengajuan ---------- */
var JENIS = {
  Cuti:             { label: 'Cuti',               kolektif: false },
  Izin:             { label: 'Izin',               kolektif: false },
  Lembur:           { label: 'Lembur',             kolektif: true },
  Tugas_Dalam_Kota: { label: 'Tugas Dalam Kota',   kolektif: true },
  Tugas_Luar_Kota:  { label: 'Tugas Luar Kota',    kolektif: true },
  Pinjaman:         { label: 'Pinjaman',           kolektif: false },
  Reimbursement:    { label: 'Reimbursement',      kolektif: false },
  PKL_Izin:         { label: 'Izin PKL',           kolektif: false, pkl: true },   // khusus Siswa PKL; alur persetujuan bisa diatur sendiri
  PKL_Sakit:        { label: 'Sakit PKL',          kolektif: false, pkl: true },
  Permintaan_Karyawan: { label: 'Permintaan Karyawan', kolektif: false, atasan: true }   // diajukan atasan/Admin HR; disetujui berjenjang → draf lowongan
};

/* ---------- Pengaturan bawaan (sheet Pengaturan). Kelas C: boleh di sheet. Rahasia kelas A ada di Script Properties ---------- */
var PENGATURAN_BAWAAN = {
  NAMA_PERUSAHAAN: 'HRMini', ALAMAT_PERUSAHAAN: 'Jl. Contoh No. 1, Jakarta', LOGO_ID: '', FORMAT_NOMOR: '{URUT}/{KODE}/HRM/{BULAN_ROMAWI}/{TAHUN}',
  MODE_DUMMY: 'aktif', SESI_JAM: '12', HARI_KERJA: '1,2,3,4,5', HARI_LIBUR: '', TOKEN_APPROVAL_JAM: '72', APP_URL: '',
  NOTIF_WA_AKTIF: 'off', NOTIF_EMAIL_AKTIF: 'on', NOTIF_MATRIKS: '', PENANDATANGAN_NAMA: '', PENANDATANGAN_JABATAN: 'HR Manager',
  JATAH_CUTI_DEFAULT: '12', KONTRAK_PENGINGAT_HARI: '30', EMAIL_PENGIRIM_NAMA: 'HRMini', ABSEN_HANYA_LOKASI_SENDIRI: 'off', KEEP_WARM: 'on', ARSIP_BULAN: '3',
  PEMBAGI_HARI_BULAN: '22', WARNA_BANNER: '#0E1220',
  DEMO_TANPA_SANDI: 'on',         // login demo tanpa sandi: HANYA berlaku untuk akun contoh selama MODE_DUMMY aktif
  PKL_UNTUK_APPROVER: 'off',      // data/dasbor PKL: bawaan hanya Admin HR & akses darurat; 'on' = dibuka untuk Approver/Pembimbing & Direksi
  SLIP_GAJI_AKTIF: 'on',          // menu Slip Gaji untuk karyawan (global); per orang lewat kolom fitur
  LOGIN_ID: 'on',                 // boleh masuk memakai ID Karyawan / ID Siswa + kata sandi (tanpa email)
  JEDA_MIN_PULANG_MENIT: '30',    // absen pulang < N menit setelah masuk butuh konfirmasi + alasan (cegah masuk & pulang tercatat bersamaan)
  NAMA_APP: 'HRMini', IKON_APP: 'bolt', LOGO_APP_ID: ''   // identitas aplikasi di kepala halaman & layar masuk (pengganti logo petir)
};
var SETTING_KEYS = Object.keys(PENGATURAN_BAWAAN);                           // allowlist simpan pengaturan (R5)
var SETTING_PUBLIK = ['NAMA_PERUSAHAAN', 'ALAMAT_PERUSAHAAN', 'LOGO_ID', 'NAMA_APP', 'IKON_APP', 'LOGO_APP_ID', 'LOGIN_ID'];     // boleh dibaca tanpa login (layar masuk)
var RAHASIA_DASHBOARD = ['FONNTE_TOKEN', 'GOOGLE_CLIENT_ID'];                // allowlist endpoint simpan rahasia

/* ---------- Registry kejadian notifikasi ---------- */
var NOTIF_EVENTS = {
  PENGAJUAN_BARU:   { label: 'Pengajuan menunggu persetujuan Anda', wa: true,  email: true,  subjek: 'Persetujuan {jenis} dari {nama_pemohon}',
    pesan: 'Halo {nama},\n{nama_pemohon} mengajukan *{jenis}* ({tanggal}). Mohon tinjau di aplikasi.\n{link}\n— {institusi}' },
  PENGAJUAN_SETUJU: { label: 'Pengajuan disetujui',                 wa: true,  email: true,  subjek: '{jenis} Anda disetujui',
    pesan: 'Halo {nama},\n{jenis} Anda ({tanggal}) *disetujui*. {catatan}\n— {institusi}' },
  PENGAJUAN_TOLAK:  { label: 'Pengajuan ditolak',                   wa: true,  email: true,  subjek: '{jenis} Anda ditolak',
    pesan: 'Halo {nama},\n{jenis} Anda ({tanggal}) *ditolak*. Catatan: {catatan}\n— {institusi}' },
  PENGAJUAN_ROLLBACK:{ label: 'Pengajuan dikembalikan',             wa: true,  email: true,  subjek: '{jenis} Anda dikembalikan',
    pesan: 'Halo {nama},\n{jenis} Anda ({tanggal}) dikembalikan. Catatan: {catatan}\n— {institusi}' },
  SLIP_TERBIT:      { label: 'Slip gaji terbit',                    wa: true,  email: true,  subjek: 'Slip gaji {periode} telah terbit',
    pesan: 'Halo {nama},\nSlip gaji periode *{periode}* sudah tersedia di aplikasi.\n— {institusi}' },
  KONTRAK_BERAKHIR: { label: 'Kontrak/dokumen akan berakhir',       wa: false, email: true,  subjek: 'Pengingat: {jumlah} kontrak/dokumen segera berakhir',
    pesan: 'Halo {nama},\n{ringkasan}\n— {institusi}' },
  PENGUMUMAN_BARU:  { label: 'Pengumuman baru',                     wa: false, email: false, subjek: 'Pengumuman: {judul}',
    pesan: 'Halo {nama},\nPengumuman baru: *{judul}*\n— {institusi}' },
  BLAST:            { label: 'Pesan massal (blast)',                wa: true,  email: true,  subjek: '{subjek}', pesan: '{pesan}' }
};
var EMAIL_BAWAAN = {
  PENGAJUAN_BARU: '<p>Halo <b>{{nama}}</b>,</p><p><b>{{nama_pemohon}}</b> mengajukan <b>{{jenis}}</b> untuk tanggal <b>{{tanggal}}</b>.</p><p>Alasan: {{alasan}}</p><p>{{tombol}}</p><p>Tautan berlaku sekali pakai dan akan kedaluwarsa dalam {{masa_berlaku}} jam.</p>',
  PENGAJUAN_SETUJU: '<p>Halo <b>{{nama}}</b>,</p><p>{{jenis}} Anda untuk <b>{{tanggal}}</b> telah <b>disetujui</b>.</p><p>{{catatan}}</p>',
  PENGAJUAN_TOLAK: '<p>Halo <b>{{nama}}</b>,</p><p>{{jenis}} Anda untuk <b>{{tanggal}}</b> <b>ditolak</b>.</p><p>Catatan: {{catatan}}</p>'
};

/* Peringkat bulan Romawi, hari Indonesia */
var ROMAWI = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
var BULAN_ID = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
var HARI_ID = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];


/* ===== Core.gs ===== */
/* ============================================================================
   Core.gs — Mesin kecepatan GAS (pola turbo2): pintu masuk REST, cache berversi 2 lapis,
   tabel di memori + unit-of-work (flush 1x per blok), lock pendek, batch, _sesudah.
   Kontrak: POST text/plain { action, token, payload } → { ok, data, error:{code,message,fields}, ms, v, cached?, tokenBaru?, nq?, sesudah? }
   ============================================================================ */

var CC = (typeof CC !== 'undefined' && CC) || { A: {}, env: {}, siap: false };
/* ---------- Script Properties: baca sekali, tulis sekali (rahasia hanya di sini) ---------- */
var PROPS = PropertiesService.getScriptProperties();
var _PROP = null, _PROP_UBAH = {};
function prop_(k, def) { if (!_PROP) _PROP = PROPS.getProperties(); var v = _PROP[k]; return v === undefined || v === null || v === '' ? (def === undefined ? '' : def) : v; }
function setProp_(k, v) { if (!_PROP) _PROP = PROPS.getProperties(); _PROP[k] = String(v); _PROP_UBAH[k] = String(v); }
function delProp_(k) { if (!_PROP) _PROP = PROPS.getProperties(); delete _PROP[k]; delete _PROP_UBAH[k]; PROPS.deleteProperty(k); }
function flushProp_() { if (Object.keys(_PROP_UBAH).length) { PROPS.setProperties(_PROP_UBAH); _PROP_UBAH = {}; } }
function setPropSekarang_(k, v) { setProp_(k, v); flushProp_(); }

/* ---------- CacheX: nilai besar dipecah (100 KB/nilai); kepala ditulis TERAKHIR ---------- */
var CacheX = {
  SZ: 90000,
  c: function () { return CacheService.getScriptCache(); },
  get: function (key) {
    try {
      var c = this.c(), head = c.get(key); if (head == null) return null;
      if (head.indexOf('__chunks:') !== 0) return JSON.parse(head);
      var n = +head.slice(9), keys = []; for (var i = 0; i < n; i++) keys.push(key + '#' + i);
      var parts = c.getAll(keys), s = '';
      for (var j = 0; j < n; j++) { if (parts[keys[j]] == null) return null; s += parts[keys[j]]; }
      return JSON.parse(s);
    } catch (e) { return null; }
  },
  put: function (key, val, ttl) {
    try {
      var s = JSON.stringify(val), c = this.c();
      if (s.length <= this.SZ) { c.put(key, s, ttl); return true; }
      var n = Math.ceil(s.length / this.SZ); if (n > 30) return false;            // > ±2,7 MB: jangan di-cache
      var m = {}; for (var i = 0; i < n; i++) m[key + '#' + i] = s.substr(i * this.SZ, this.SZ);
      c.putAll(m, ttl); c.put(key, '__chunks:' + n, ttl); return true;
    } catch (e) { return false; }
  }
};
var _VERS = null;   // versi per lingkup: 'tab_<nama>' dan 'data'
function versi_(l) {
  if (!_VERS) { var raw = CacheService.getScriptCache().get('vers'); _VERS = raw ? JSON.parse(raw) : {}; }
  if (!_VERS[l]) { _VERS[l] = Utilities.getUuid().slice(0, 8); CacheService.getScriptCache().put('vers', JSON.stringify(_VERS), 21600); }
  return _VERS[l];
}
function naikkanVersi_(ls) {
  var c = CacheService.getScriptCache(), raw = c.get('vers'); _VERS = raw ? JSON.parse(raw) : {};
  ls.forEach(function (s) { _VERS[s] = Utilities.getUuid().slice(0, 8); });
  c.put('vers', JSON.stringify(_VERS), 21600);
}
function bersihkanCache() { CacheService.getScriptCache().remove('vers'); _VERS = null; }   // jalankan manual setelah edit langsung di Sheets

/* ---------- Mesin DB ---------- */
var _SS = null, _DB = {}, _PEND = {}, _APPEND = {}, _NQ = 0, _SEQ = {}, _DUMMY = false;
function ss_() { if (!_SS) _SS = SpreadsheetApp.openById(prop_('SPREADSHEET_ID')); return _SS; }
function sheet_(t) { var sh = ss_().getSheetByName(t); if (!sh) throw new Error('Tab "' + t + '" tidak ada. Jalankan setupAppEnvironment().'); return sh; }
/* Zona waktu SPREADSHEET: Sheets menafsirkan teks tanggal/jam yang ditulis (mis. "2026-12-14", "08:00") dengan zona spreadsheet,
   yang bisa berbeda dari zona skrip (Asia/Jakarta) bila akun Google belum diatur. Membacanya kembali harus memakai zona yang sama,
   agar tanggal tidak menjadi "2026-12-13 17:00" dan jam shift tidak bergeser (penyebab form gagal disimpan). */
var _TZSS = null;
function zonaSheet_() {
  if (_TZSS && _TZSS.s === _SS) return _TZSS.z;
  var z = ''; try { z = ss_().getSpreadsheetTimeZone(); } catch (e) { }
  _TZSS = { s: _SS, z: z || Session.getScriptTimeZone() }; return _TZSS.z;
}
function keString_(v) {
  if (v instanceof Date) { var tz = zonaSheet_(), jam = Utilities.formatDate(v, tz, 'HH:mm');
    return v.getFullYear() < 1901 ? jam : Utilities.formatDate(v, tz, jam === '00:00' ? 'yyyy-MM-dd' : 'yyyy-MM-dd HH:mm'); }
  return v;
}
function muatTabel_(t) {
  if (_DB[t]) return _DB[t];
  var key = 't_' + t + '_' + versi_('tab_' + t), hit = CacheX.get(key);
  if (hit) { var rw = bukaPaket_(hit); _DB[t] = { head: hit.head, rows: rw, n0: rw.length, idx: null }; return _DB[t]; }
  var sh = sheet_(t), last = sh.getLastRow(), lastCol = Math.max(1, sh.getLastColumn());
  var head = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  var vals = last > 1 ? sh.getRange(2, 1, last - 1, head.length).getValues() : [];
  var rows = vals.map(function (r) {
    var o = {}, kosong = true;
    head.forEach(function (h, j) { if (h) { var v = keString_(r[j]); o[h] = KOLOM_TEKS[h] && v !== '' ? String(v) : v; if (v !== '') kosong = false; } });
    if (kosong) o.__kosong = true; return o;
  });
  _DB[t] = { head: head, rows: rows, n0: rows.length, idx: null };
  CacheX.put(key, paketkan_(head, rows), 3600);
  return _DB[t];
}
/* Cache padat: baris → array nilai (tanpa nama kolom berulang & tanpa kolom kosong) → ±3x lebih kecil, lebih banyak baris muat di cache 2,7 MB */
function paketkan_(head, rows) { return { head: head, v: rows.map(function (r) { if (r.__kosong) return 0; var a = head.map(function (h) { var x = h ? r[h] : ''; return x === undefined ? '' : x; }); return a; }) }; }
function bukaPaket_(p) { var head = p.head; return p.v.map(function (a) { var o = {}; if (!a) { o.__kosong = true; return o; } for (var i = 0; i < head.length; i++) if (head[i]) o[head[i]] = a[i]; return o; }); }
function indeks_(t) {
  var d = muatTabel_(t), pk = PK[t] || 'id';
  if (!d.idx || d.idxN !== d.rows.length) { d.idx = {}; d.rows.forEach(function (r, i) { if (!r.__kosong && r[pk] !== undefined && r[pk] !== '') d.idx[r[pk]] = i; }); d.idxN = d.rows.length; }
  return d.idx;
}
function reindeks_(t) { var d = muatTabel_(t); d.idx = null; }
function sel_(v) {                                         // anti formula-injection + batas panjang sel
  if (v === null || v === undefined) return '';
  if (typeof v === 'boolean') return v;
  if (typeof v === 'object') v = JSON.stringify(v);
  if (typeof v === 'string') { if (v.length > 49000) v = v.slice(0, 49000); if (/^[=+\-@]/.test(v) && !/^-?\d/.test(v)) v = "'" + v; }
  return v;
}
function selTab_(col, v) { var s = sel_(v); return KOLOM_TEKS[col] && s !== '' && typeof s !== 'boolean' ? String(s) : s; }
var DB = {
  all: function (t) { return muatTabel_(t).rows.filter(function (r) { return !r.__kosong; }); },
  get: function (t, id) { var i = indeks_(t)[id]; return i === undefined ? null : muatTabel_(t).rows[i]; },
  where: function (t, fn) { return DB.all(t).filter(fn); },
  find: function (t, fn) { var r = muatTabel_(t).rows; for (var i = 0; i < r.length; i++) if (!r[i].__kosong && fn(r[i])) return r[i]; return null; },
  insert: function (t, rows) { var d = muatTabel_(t), p = _PEND[t] = _PEND[t] || { tambah: [], ubah: {} }, pk = PK[t] || 'id'; rows.forEach(function (r) { d.rows.push(r); p.tambah.push(r); if (d.idx) { if (r[pk] !== undefined && r[pk] !== '') d.idx[r[pk]] = d.rows.length - 1; d.idxN = d.rows.length; } }); },
  update: function (t, id, patch) {
    var d = muatTabel_(t), i = indeks_(t)[id]; if (i === undefined) throw new Error('Baris ' + id + ' tidak ada di ' + t + '.');
    Object.keys(patch).forEach(function (k) { d.rows[i][k] = patch[k]; });
    var p = _PEND[t] = _PEND[t] || { tambah: [], ubah: {} };
    if (i < d.n0) p.ubah[i] = 1;
  },
  /* ---- pembantu tingkat tinggi: ID otomatis, cap waktu, flag dummy ---- */
  tambah: function (t, obj) {
    var r = {}; KOLOM[t].forEach(function (c) { r[c] = ''; });
    Object.keys(obj).forEach(function (k) { if (k in r) r[k] = obj[k]; });
    var pk = PK[t]; if (pk && !r[pk]) r[pk] = idBaru_(t);
    if (!NOTAIL[t]) { var n = sekarang_(); r.dibuat_pada = n; r.diubah_pada = n; r.is_dummy = !!_DUMMY; }
    DB.insert(t, [r]); return r;
  },
  ubah: function (t, id, patch) { if (!NOTAIL[t]) patch.diubah_pada = sekarang_(); DB.update(t, id, patch); return DB.get(t, id); },
  hapus: function (t, id) {                                  // baris dikosongkan (indeks = nomor baris tetap); padatkan lewat DB.ganti
    var d = muatTabel_(t), i = indeks_(t)[id]; if (i === undefined) return false;
    var r = d.rows[i]; Object.keys(r).forEach(function (k) { r[k] = ''; }); r.__kosong = true; d.idx = null;
    var p = _PEND[t] = _PEND[t] || { tambah: [], ubah: {} }; if (i < d.n0) p.ubah[i] = 1; return true;
  },
  ganti: function (t, rows) {                                // tulis ulang seluruh isi tabel (padat, tanpa baris kosong)
    var d = muatTabel_(t); d.rows = rows; d.idx = null; d.n0 = rows.length;
    _PEND[t] = { tambah: [], ubah: {}, ganti: true };
  },
  log: function (t, obj) { var r = {}; KOLOM[t].forEach(function (c) { r[c] = obj[c] === undefined ? '' : obj[c]; }); (_APPEND[t] = _APPEND[t] || []).push(r); }
};
function idBaru_(t) {
  var pfx = PFX[t] || 'ID', key = 'SEQ_' + pfx, n = Number(_SEQ[key] !== undefined ? _SEQ[key] : prop_(key, '0')), id, idx = indeks_(t);
  do { n++; id = pfx + '-' + (n < 10000 ? ('0000' + n).slice(-4) : String(n)); } while (idx[id] !== undefined);   // lebar bertambah setelah 9999 (tanpa tabrakan)
  _SEQ[key] = n; return id;
}
function flush_() {
  var ubahTab = [];
  Object.keys(_PEND).forEach(function (t) {
    var p = _PEND[t], d = _DB[t], sh = sheet_(t), head = d.head;
    var baris = function (r) { return head.map(function (c) { return c ? selTab_(c, r[c]) : ''; }); };
    var pastikan = function (perlu) { var maks = sh.getMaxRows(); if (perlu > maks) sh.insertRowsAfter(maks, perlu - maks + 500); };
    if (p.ganti) {
      var lr = sh.getLastRow(); if (lr > 1) sh.getRange(2, 1, lr - 1, head.length).clearContent();
      if (d.rows.length) { pastikan(d.rows.length + 1); sh.getRange(2, 1, d.rows.length, head.length).setValues(d.rows.map(baris)); }
      d.n0 = d.rows.length;
    } else {
      var idx = Object.keys(p.ubah).map(Number).sort(function (a, b) { return a - b; }), i = 0;
      while (i < idx.length) {                                 // gabungkan baris bersebelahan → 1 setValues per blok
        var a = idx[i], b = a;
        while (i + 1 < idx.length && idx[i + 1] - b <= 1) { i++; b = idx[i]; }
        sh.getRange(a + 2, 1, b - a + 1, head.length).setValues(d.rows.slice(a, b + 1).map(baris)); i++;
      }
      if (p.tambah.length) { var mulai = d.n0 + 2; pastikan(mulai + p.tambah.length - 1); sh.getRange(mulai, 1, p.tambah.length, head.length).setValues(p.tambah.map(baris)); d.n0 = d.rows.length; }
    }
    ubahTab.push(t);
  });
  Object.keys(_APPEND).forEach(function (t) {                  // tabel log: tambah di akhir tanpa memuat isi
    var rows = _APPEND[t]; if (!rows.length) return; var sh = sheet_(t), head = KOLOM[t], mulai = sh.getLastRow() + 1, maks = sh.getMaxRows();
    if (mulai + rows.length - 1 > maks) sh.insertRowsAfter(maks, mulai + rows.length - maks + 500);
    sh.getRange(mulai, 1, rows.length, head.length).setValues(rows.map(function (r) { return head.map(function (c) { return selTab_(c, r[c]); }); }));
  });
  if (ubahTab.length) {
    naikkanVersi_(ubahTab.map(function (t) { return 'tab_' + t; }).concat(['data']));     // L1 tab berubah + seluruh L2 mati
    ubahTab.forEach(function (t) { var d = _DB[t]; CacheX.put('t_' + t + '_' + versi_('tab_' + t), paketkan_(d.head, d.rows), 3600); }); // write-through
  } else if (Object.keys(_APPEND).length) { /* log saja: tidak mengubah data bisnis */ }
  _PEND = {}; _APPEND = {};
  Object.keys(_SEQ).forEach(function (k) { setProp_(k, _SEQ[k]); }); _SEQ = {};
  flushProp_();
}
function adaTulisan_() { return Object.keys(_PEND).length || Object.keys(_APPEND).length || Object.keys(_PROP_UBAH).length || Object.keys(_SEQ).length; }

/* ---------- Lock pendek (hanya tulis); baca tanpa lock ---------- */
function galat_(code, message, fields) { var e = new Error(message); e.code = code; if (fields) e.fields = fields; return e; }
function kunci_(fn) {
  var l = LockService.getScriptLock();
  if (!l.tryLock(20000)) throw galat_('SERVER_BUSY', 'Server sedang sibuk. Mencoba ulang otomatis…');
  try { _DB = {}; _VERS = null; _PEND = {}; _APPEND = {}; var r = fn(); flush_(); return r; }   // buang memo: baca versi TERBARU di dalam kunci
  catch (e) { _PEND = {}; _APPEND = {}; _DB = {}; _SEQ = {}; _PROP_UBAH = {}; throw e; }          // gagal = tidak ada yang tertulis
  finally { l.releaseLock(); }
}
function kunciDanFlush_() { var l = LockService.getScriptLock(); if (!l.tryLock(15000)) return; try { flush_(); } finally { l.releaseLock(); } }
function hashPendek_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s)).slice(0, 16); }

/* ---------- Registry aksi ---------- */
function registrar_() { return [reg_Auth_, reg_Master_, reg_Karyawan_, reg_Absensi_, reg_Jadwal_, reg_Pengajuan_, reg_Gaji_, reg_Rekrut_, reg_Konten_, reg_Dokumen_, reg_Laporan_, reg_Data_, reg_Notif_, reg_Sistem_, reg_AI_, reg_Fitur_, reg_Pustaka_]; }
function pasangEnv_() { if (CC.siap) return; registrar_().forEach(function (f) { f(); }); CC.siap = true; }
function defA_(nama, opsi, fn) { CC.A[nama] = { roles: opsi.roles, tulis: !!opsi.tulis, publik: !!opsi.publik, cache: !!opsi.cache, pra: opsi.pra, fn: fn }; }
function aksi_(nama) { pasangEnv_(); return CC.A[nama]; }

function gagal_(code, message, fields) { return { ok: false, error: { code: code, message: message, fields: fields || null } }; }
CC.handle = function (req) {
  pasangEnv_();
  var a = CC.A[req.action]; if (!a) return gagal_('NOT_FOUND', 'Aksi tidak dikenal: ' + req.action);
  var sesi = {}, u = null;
  if (!a.publik) {
    u = CC.verifikasiToken(req.token, sesi);
    if (!u) return gagal_('AUTH_REQUIRED', 'Sesi berakhir. Silakan masuk lagi.');
    if (a.roles && !adaPeran_(u, a.roles)) return gagal_('FORBIDDEN', 'Anda tidak berhak melakukan tindakan ini.');
  }
  try {
    var ctx = { u: u, p: req.payload || {}, tgl: hariIni_() }, data;
    if (a.tulis) { var p2 = ctx.p; if (a.pra) p2 = a.pra(ctx, p2) || p2; data = kunci_(function () { return a.fn(ctx, p2); }); }
    else data = a.fn(ctx, ctx.p);
    var res = { ok: true, data: data }; if (sesi.tokenBaru) res.tokenBaru = sesi.tokenBaru; return res;
  } catch (e) {
    if (!e.code) { console.error('GALAT ' + req.action + ': ' + e.message + (e.stack ? ' | ' + String(e.stack).split('\n').slice(0, 3).join(' < ') : '')); }
    return gagal_(e.code || 'SERVER', e.code ? e.message : (prop_('DEBUG') === '1' ? e.message : 'Terjadi kesalahan di server. Coba lagi.'), e.fields);
  }
};

/* ---------- Cache respons per pengguna (L2) ---------- */
function jalankan_(req) {
  pasangEnv_();
  var a = CC.A[req.action], p = req.payload || {}, kunci = null, sesi = {};
  if (a && !a.tulis && a.cache && !p._fresh) {
    var uid = 'publik';
    if (!a.publik) { var u = CC.verifikasiToken(req.token, sesi); if (!u) return CC.handle(req); uid = u.id; }
    kunci = 'r_' + versi_('data') + '_' + uid + '_' + req.action + '_' + hashPendek_(JSON.stringify(p));
    var hit = CacheX.get(kunci);
    if (hit) { hit.cached = true; if (sesi.tokenBaru) hit.tokenBaru = sesi.tokenBaru; return hit; }
  }
  if (p._fresh) { delete p._fresh; }
  var res = CC.handle(req);
  if (kunci && res.ok) { var s = Object.assign({}, res); delete s.tokenBaru; CacheX.put(kunci, s, 300); }
  if (adaTulisan_()) kunciDanFlush_();                       // aksi baca yang mencatat log/properti
  return res;
}
function bacaSesudah_(daftar, res, tokenAwal) {
  var token = res.tokenBaru || (res.data && res.data.token) || tokenAwal;
  return (daftar || []).slice(0, 6).map(function (c) {
    var a = aksi_(c[0]);
    if (!a || a.tulis) return gagal_('VALIDATION', '_sesudah hanya untuk aksi baca.');
    return jalankan_({ action: c[0], token: token, payload: c[1] || {} });
  });
}

/* ---------- Pintu masuk ---------- */
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function doPost(e) {
  var t0 = Date.now(), req;
  try { req = JSON.parse(e.postData.contents); }
  catch (x) { return json_(gagal_('VALIDATION', 'Format permintaan tidak valid.')); }
  var res;
  if (req.action === 'batch') {                              // maks. 10 aksi BACA dalam 1 eksekusi
    var calls = (req.payload && req.payload.calls) || [];
    res = { ok: true, data: calls.slice(0, 10).map(function (c) {
      var a = aksi_(c.action);
      if (!a || a.tulis) return gagal_('VALIDATION', 'Batch hanya untuk aksi baca.');
      return jalankan_({ action: c.action, token: req.token, payload: c.payload || {} });
    }) };
  } else {
    var sesudah = req.payload && req.payload._sesudah;
    if (sesudah) delete req.payload._sesudah;
    res = jalankan_(req);
    if (res.ok && sesudah) res.sesudah = bacaSesudah_(sesudah, res, req.token);
  }
  res.ms = Date.now() - t0; res.v = APP_VERSION;
  if (_NQ > 0) res.nq = _NQ;
  if (res.ms > 5000) console.warn('LAMBAT ' + req.action + ' ' + res.ms + ' ms');
  return json_(res);
}
function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.w) { try { return json_({ ok: true, data: hangatkan_(String(p.w)) }); } catch (x) { return json_({ ok: false }); } }
  return json_({ ok: true, success: true, data: { aplikasi: APP_NAME, versi: APP_VERSION } });   // tes koneksi
}
function hangatkan_(lingkup) {
  var c = CacheService.getScriptCache(), flag = 'warm_' + lingkup;
  if (c.get(flag)) return 'lewati'; c.put(flag, '1', lingkup === 'tick' ? 50 : 60);
  pasangEnv_(); ['Karyawan', 'Pengaturan', 'Absensi', 'Pengajuan', 'Approval_Steps', 'Lokasi', 'Jadwal_Shift', 'Pola_Kerja', 'Hari_Libur', 'Siswa_PKL', 'Pengajuan_Anggota', 'Alur_Approval'].forEach(function (t) { try { muatTabel_(t); } catch (e) { } });   // tab yang belum ada (spreadsheet lama) dilewati
  return 'ok';
}

/* ---------- Helper umum ---------- */
function p2_(n) { return (n < 10 ? '0' : '') + n; }
function fmt_(d, f) { return Utilities.formatDate(d, Session.getScriptTimeZone(), f); }
function hariIni_() { return fmt_(new Date(), 'yyyy-MM-dd'); }
function sekarang_() { return fmt_(new Date(), 'yyyy-MM-dd HH:mm:ss'); }
function jamSkrg_() { return fmt_(new Date(), 'HH:mm'); }
function jamValid_(h) { var m = /^(\d{1,2}):(\d{2})$/.exec(String(h)); return !!m && +m[1] < 24 && +m[2] < 60; }
function normJam_(h) { var m = /^\s*(\d{1,2})[:.](\d{2})(?::\d{2})?\s*$/.exec(String(h == null ? '' : h)); return m ? ('0' + m[1]).slice(-2) + ':' + m[2] : h; }   // v1.2.2: "8:00" / "08:00:00" → "08:00"
function tgl_(v) { return v ? String(v).slice(0, 10) : ''; }
function tglParse_(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s)); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null; }
function tglStr_(d) { return d.getUTCFullYear() + '-' + p2_(d.getUTCMonth() + 1) + '-' + p2_(d.getUTCDate()); }
function tambahHari_(s, n) { var d = tglParse_(s); d.setUTCDate(d.getUTCDate() + n); return tglStr_(d); }
function hariKe_(s) { return tglParse_(s).getUTCDay(); }
function selisihHari_(a, b) { return Math.round((tglParse_(b) - tglParse_(a)) / 864e5); }
function daftarTanggal_(a, b) { var out = [], d = a, g = 0; while (d <= b && g++ < 400) { out.push(d); d = tambahHari_(d, 1); } return out; }
function hariKerjaSet_() { var s = {}; String(setting_('HARI_KERJA', '1,2,3,4,5')).split(',').forEach(function (x) { if (x !== '') s[Number(x)] = 1; }); return s; }
/* Hari libur = daftar Hari_Libur (diliburkan) + pengaturan lama HARI_LIBUR (kompatibel). Memo per eksekusi. */
var _LBR = null;
function liburSet_() {
  var dt = null; try { dt = muatTabel_('Hari_Libur'); } catch (e) { dt = null; }
  var lb = setting_('HARI_LIBUR', ''), v = typeof _LBRV === 'undefined' ? 0 : _LBRV;
  if (_LBR && _LBR.dt === dt && _LBR.n === (dt ? dt.rows.length : 0) && _LBR.lb === lb && _LBR.v === v) return _LBR.s;
  var s = {}; lb.split(',').forEach(function (x) { x = x.trim(); if (x) s[x] = 1; });
  if (dt) dt.rows.forEach(function (r) { if (!r.__kosong && r.tanggal && bool_(r.diliburkan)) s[tgl_(r.tanggal)] = r.nama || 1; });
  _LBR = { dt: dt, n: dt ? dt.rows.length : 0, lb: lb, v: v, s: s }; return s;
}
function hariKerja_(a, b) { var hk = hariKerjaSet_(), lb = liburSet_(); return daftarTanggal_(a, b).filter(function (d) { return hk[hariKe_(d)] && !lb[d]; }); }
function adalahHariKerja_(d) { return !!hariKerjaSet_()[hariKe_(d)] && !liburSet_()[d]; }
function tglIndo_(s) { var d = tglParse_(s); return d ? d.getUTCDate() + ' ' + BULAN_ID[d.getUTCMonth()] + ' ' + d.getUTCFullYear() : ''; }
function periodeDari_(tgl) { return String(tgl).slice(0, 7); }
function akhirBulan_(periode) { var y = +periode.slice(0, 4), m = +periode.slice(5, 7); return tglStr_(new Date(Date.UTC(y, m, 0))); }
function bool_(v) { return v === true || v === 1 || /^(true|ya|yes|1|aktif|on)$/i.test(String(v)); }
function num_(v) { var n = Number(String(v === undefined || v === null ? '' : v).replace(/[^\d.\-]/g, '')); return isFinite(n) ? n : 0; }
function bulat_(n) { return Math.round(n); }
function esc_(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function rupiah_(n) { return 'Rp' + String(Math.round(num_(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function isiTemplate_(t, v) { return String(t || '').replace(/\{\{?\s*(\w+)\s*\}?\}/g, function (m, k) { return v[k] === undefined || v[k] === null ? '' : String(v[k]); }); }
function hex_(bytes) { return bytes.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join(''); }
function sha256hex_(s) { return hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s))); }
function acak_(n, huruf) {
  huruf = huruf || 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'; var s = '';
  while (s.length < n) Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Math.random()).forEach(function (b) { if (s.length < n) s += huruf[(b & 0xff) % huruf.length]; });
  return s;
}
function wajib_(p, daftar) { var f = {}; daftar.forEach(function (k) { if (p[k] === undefined || p[k] === null || String(p[k]).trim() === '') f[k] = 'Wajib diisi.'; }); if (Object.keys(f).length) throw galat_('VALIDATION', 'Data belum lengkap.', f); }
function hanyaKolom_(t, p) { var o = {}; KOLOM[t].forEach(function (c) { if (p[c] !== undefined && !KOLOM_SERVER[c]) o[c] = p[c]; }); return o; }
function bersihRow_(r) { var o = {}; Object.keys(r).forEach(function (k) { if (!KOLOM_RAHASIA[k] && k !== '__kosong') o[k] = r[k]; }); return o; }
var POLA_RAHASIA = /(token|password|passwd|sandi|secret|rahasia|credential|kredensial|api[_-]?key|apikey|hash|salt|authorization|otp|pin|selfie|foto|base64|data)$/i;
function redaksi_(o, depth) {
  depth = depth || 0; if (o === null || typeof o !== 'object' || depth > 4) return o;
  if (Array.isArray(o)) return o.slice(0, 20).map(function (x) { return redaksi_(x, depth + 1); });
  var out = {}; Object.keys(o).forEach(function (k) { out[k] = POLA_RAHASIA.test(k) ? '[DISAMARKAN]' : redaksi_(o[k], depth + 1); }); return out;
}
function audit_(ctx, aksi, modul, id, detail) {
  var u = ctx && ctx.u;
  DB.log('Audit_Log', { id: Utilities.getUuid().slice(0, 8), waktu: sekarang_(), pengguna: u ? u.nama + ' (' + u.id + ')' : 'sistem', aksi: aksi, modul: modul, id_objek: id || '', detail: JSON.stringify(redaksi_(detail || {})).slice(0, 1500) });
}
function setting_(k, def) {
  var r = DB.get('Pengaturan', k);
  if (r && r.nilai !== '' && r.nilai !== undefined) return String(r.nilai);
  return def !== undefined ? def : (PENGATURAN_BAWAAN[k] !== undefined ? PENGATURAN_BAWAAN[k] : '');
}
function setSetting_(k, v) { var r = DB.get('Pengaturan', k); if (r) DB.update('Pengaturan', k, { nilai: String(v) }); else DB.tambah('Pengaturan', { kunci: k, nilai: String(v) }); }
function semuaSetting_() { var o = {}; SETTING_KEYS.forEach(function (k) { o[k] = setting_(k); }); return o; }
function peta_(t, pk) { var m = {}; DB.all(t).forEach(function (r) { m[r[pk || PK[t]]] = r; }); return m; }
function kelompok_(t, kolom) { var m = {}; DB.all(t).forEach(function (r) { (m[r[kolom]] = m[r[kolom]] || []).push(r); }); return m; }

/* ===== Auth.gs ===== */
/* ============================================================================
   Auth.gs — Autentikasi & sesi (hash iteratif + salt, token HMAC tanpa penyimpanan, kunci percobaan,
   login Google opsional, akses darurat) + RBAC + boot tunggal.
   Aturan: rahasia hanya di Script Properties (SESSION_SECRET, EMERGENCY_*), tidak pernah ke klien/log.
   ============================================================================ */
var CC = (typeof CC !== 'undefined' && CC) || { A: {}, env: {}, siap: false };
var HASH_ITER = 300;
function hashPass_(pass, salt) {
  var h = String(pass);
  for (var i = 0; i < HASH_ITER; i++) h = Utilities.base64Encode(Utilities.computeHmacSha256Signature(h + salt, salt));
  return h;
}
function samaAman_(a, b) {
  a = String(a); b = String(b); if (a.length !== b.length) return false;
  var r = 0; for (var i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0;
}
function sandiAcak_(n) { var s = acak_(n || 12); return /\d/.test(s) && /[a-z]/.test(s) && /[A-Z]/.test(s) ? s : sandiAcak_(n); }
function samarkan_(v) { v = String(v || ''); return !v ? '' : v.length <= 8 ? '••••••' : v.slice(0, 4) + '••••••' + v.slice(-3); }

/* ---------- Token sesi HMAC stateless ---------- */
function secret_() { var s = prop_('SESSION_SECRET'); if (!s) { s = acak_(64); setPropSekarang_('SESSION_SECRET', s); } return s; }
function hmac_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(s, secret_())).replace(/=+$/, ''); }
function signToken_(p) { var body = Utilities.base64EncodeWebSafe(JSON.stringify(p)).replace(/=+$/, ''); return body + '.' + hmac_(body); }
function buatToken_(u, jam) { var now = Date.now(); return signToken_({ u: u.id, r: u.roles.join(','), n: u.nama, j: u.jenis, i: now, x: now + (jam || 12) * 3600e3 }); }
CC.verifikasiToken = function (t, sesi) {
  try {
    var parts = String(t || '').split('.'); if (parts.length !== 2 || !samaAman_(hmac_(parts[0]), parts[1])) return null;
    var b = parts[0]; while (b.length % 4) b += '=';
    var p = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(b)).getDataAsString());
    var now = Date.now(); if (!p.x || p.x < now) return null;
    var c = CacheService.getScriptCache(), rev = c.get('rev_' + p.u);
    if (rev === null) { rev = prop_('REV_' + p.u, '0'); c.put('rev_' + p.u, String(rev), 21600); }
    if (p.i < Number(rev)) return null;                      // sesi dicabut (sandi diganti/akun dinonaktifkan)
    if (sesi && now - p.i > (p.x - p.i) / 2) sesi.tokenBaru = signToken_({ u: p.u, r: p.r, n: p.n, j: p.j, i: now, x: now + (p.x - p.i) });   // sesi bergulir
    return { id: p.u, nama: p.n || '', roles: String(p.r || '').split(',').filter(Boolean), jenis: p.j || 'K' };
  } catch (e) { return null; }
};
function cabutSesi_(id) { var t = String(Date.now()); setProp_('REV_' + id, t); CacheService.getScriptCache().put('rev_' + id, t, 21600); }
function adaPeran_(u, roles) { return !!u && roles.some(function (r) { return u.roles.indexOf(r) >= 0; }); }
function rotasiSecretSesi() { setPropSekarang_('SESSION_SECRET', acak_(64)); bersihkanCache(); Logger.log('✅ SESSION_SECRET dirotasi — semua sesi aktif berakhir.'); }

/* ---------- Peran & pengguna ---------- */
function rolesDari_(row, jenis) {
  if (jenis === 'P') return ['pkl'];
  var s = String(row.role || '').toLowerCase(), r = ['karyawan'];
  if (/admin|hr/.test(s)) r.push('admin');
  if (/approver|owner|manajer|manager|atasan/.test(s)) r.push('approver');
  if (/direksi|direktur|komisaris/.test(s)) r.push('direksi');           // Direksi: dashboard kehadiran + dapat ditunjuk sebagai approver
  return r;
}
/* Cari akun dari email, atau (bila LOGIN_ID aktif) dari ID Karyawan / ID Siswa PKL — untuk karyawan tanpa email */
function cariPengguna_(email, bolehId) {
  email = String(email || '').trim().toLowerCase(); if (!email) return null;
  if (email.indexOf('@') < 0) {
    if (!bolehId || setting_('LOGIN_ID') === 'off') return null;
    var idK = DB.find('Karyawan', function (r) { return String(r.id_karyawan).toLowerCase() === email; }); if (idK) return { jenis: 'K', row: idK, id: idK.id_karyawan };
    var idP = DB.find('Siswa_PKL', function (r) { return String(r.id_siswa).toLowerCase() === email; }); return idP ? { jenis: 'P', row: idP, id: idP.id_siswa } : null;
  }
  var k = DB.find('Karyawan', function (r) { return String(r.email).toLowerCase() === email; });
  if (k) return { jenis: 'K', row: k, id: k.id_karyawan };
  var p = DB.find('Siswa_PKL', function (r) { return String(r.email).toLowerCase() === email; });
  return p ? { jenis: 'P', row: p, id: p.id_siswa } : null;
}
function userDari_(pg) { return { id: pg.id, nama: pg.row.nama, roles: rolesDari_(pg.row, pg.jenis), jenis: pg.jenis, email: pg.row.email }; }
function meRow_(u) {                                        // baris profil pengguna login (null-aman untuk akun darurat)
  if (u.jenis === 'P') return DB.get('Siswa_PKL', u.id);
  if (u.jenis === 'D') return { id_karyawan: 'DARURAT', nama: 'Akses Darurat', email: '', jabatan: 'Darurat', role: 'admin' };
  return DB.get('Karyawan', u.id);
}
function sesiJam_() { return Math.max(1, Math.min(168, num_(setting_('SESI_JAM', '12')) || 12)); }
function hasilMasuk_(u) { return { token: buatToken_(u, sesiJam_()), me: { id: u.id, nama: u.nama, email: u.email || '', roles: u.roles, jenis: u.jenis } }; }

function percobaan_(kunci) { var c = CacheService.getScriptCache(); return Number(c.get('lg_' + kunci) || 0); }
function catatGagal_(kunci) { var c = CacheService.getScriptCache(); c.put('lg_' + kunci, String(percobaan_(kunci) + 1), 900); }
function bersihGagal_(kunci) { CacheService.getScriptCache().remove('lg_' + kunci); }

function masukSandi_(emailIn, sandi) {
  var email = String(emailIn || '').trim().toLowerCase(), kunciL = hashPendek_(email);
  if (!email || !sandi) throw galat_('VALIDATION', 'Email / ID dan kata sandi wajib diisi.');
  if (percobaan_(kunciL) >= 5) throw galat_('LOCKED', 'Terlalu banyak percobaan gagal. Coba lagi 15 menit lagi.');
  var salah = galat_('LOGIN_GAGAL', 'Email/ID atau kata sandi salah. Periksa kembali atau minta Admin HR mengatur ulang.');
  if (email === String(prop_('EMERGENCY_USER', 'darurat')).toLowerCase() && prop_('EMERGENCY_PASS_HASH')) {      // akses darurat (R4/R9)
    if (!samaAman_(hashPass_(sandi, prop_('EMERGENCY_SALT')), prop_('EMERGENCY_PASS_HASH'))) { catatGagal_(kunciL); throw salah; }
    bersihGagal_(kunciL); audit_({ u: { nama: 'Akses Darurat', id: 'DARURAT' } }, 'login_darurat', 'auth', 'DARURAT', {});
    return hasilMasuk_({ id: 'DARURAT', nama: 'Akses Darurat', roles: ['admin', 'karyawan'], jenis: 'D', email: '' });
  }
  var pg = cariPengguna_(email, true);
  if (!pg || !pg.row.password_hash || !bool_(pg.row.aktif)) { catatGagal_(kunciL); hashPass_(sandi, 'x'); throw salah; }   // waktu serupa walau akun tak ada
  if (bool_(pg.row.is_dummy) && setting_('MODE_DUMMY') !== 'aktif') { throw galat_('LOGIN_GAGAL', 'Akun contoh sudah dinonaktifkan. Hubungi Admin HR.'); }
  if (!samaAman_(hashPass_(sandi, pg.row.salt), pg.row.password_hash)) { catatGagal_(kunciL); throw salah; }
  bersihGagal_(kunciL);
  var u = userDari_(pg); audit_({ u: u }, 'login', 'auth', u.id, {});
  return hasilMasuk_(u);
}

function verifikasiGoogle_(credential) {
  var cid = prop_('GOOGLE_CLIENT_ID'); if (!cid) throw galat_('VALIDATION', 'Login Google belum diaktifkan.');
  var r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(credential), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw galat_('LOGIN_GAGAL', 'Token Google tidak valid.');
  var d = JSON.parse(r.getContentText());
  if (d.aud !== cid || String(d.email_verified) !== 'true') throw galat_('LOGIN_GAGAL', 'Token Google tidak valid.');   // R7: aud harus cocok
  var pg = cariPengguna_(d.email);
  if (!pg || !bool_(pg.row.aktif)) throw galat_('LOGIN_GAGAL', 'Akun Google ini belum terdaftar di HRMini.');
  var u = userDari_(pg); audit_({ u: u }, 'login_google', 'auth', u.id, {}); return hasilMasuk_(u);
}

/* ---------- Menu per peran ---------- */
var MENU = [
  { id: 'beranda',    label: 'Beranda',     ikon: 'home',     roles: ['admin', 'approver', 'karyawan', 'pkl'] },
  { id: 'karyawan',   label: 'Karyawan',    ikon: 'users',    roles: ['admin', 'approver'], labelK: 'Profil Saya', rolesK: ['karyawan'] },
  { id: 'absensi',    label: 'Absensi',     ikon: 'clock',    roles: ['admin', 'approver', 'karyawan', 'pkl'] },
  { id: 'pengajuan',  label: 'Pengajuan',   ikon: 'clipboard', roles: ['admin', 'approver', 'karyawan', 'pkl'] },
  { id: 'penggajian', label: 'Penggajian',  ikon: 'wallet',   roles: ['admin'], labelK: 'Slip Gaji', rolesK: ['karyawan'] },
  { id: 'rekrutmen',  label: 'Rekrutmen',   ikon: 'userplus', roles: ['admin', 'approver'] },
  { id: 'dokumen',    label: 'Dokumen',     ikon: 'file',     roles: ['admin'], labelK: 'Dokumen Saya', rolesK: ['karyawan'] },
  { id: 'sop',        label: 'SOP',         ikon: 'book',     roles: ['admin', 'approver', 'karyawan', 'pkl'] },
  { id: 'pengumuman', label: 'Pengumuman',  ikon: 'megaphone', roles: ['admin', 'approver', 'karyawan', 'pkl'] },
  { id: 'laporan',    label: 'Laporan',     ikon: 'chart',    roles: ['admin', 'approver'] },
  { id: 'pengaturan', label: 'Pengaturan',  ikon: 'gear',     roles: ['admin'] }
];
function menuUntuk_(u) {
  var out = [], f = fiturSubjek_(u), admin = adaPeran_(u, ['admin']);
  MENU.forEach(function (m) {
    if (adaPeran_(u, m.roles)) out.push({ id: m.id, label: m.label, ikon: m.ikon });
    else if (m.rolesK && adaPeran_(u, m.rolesK)) {
      if (m.id === 'penggajian' && !slipAktifUntuk_(u)) return;                // sakelar Slip Gaji (global / per orang)
      out.push({ id: m.id, label: m.labelK, ikon: m.ikon });
    }
  });
  if (!admin && !adaPeran_(u, ['approver']) && u.jenis === 'K' && !f.absensi) out = out.filter(function (m) { return m.id !== 'absensi'; });   // absensi dimatikan untuk orang ini
  return out;
}
function brandingPublik_() {
  var la = setting_('LOGO_APP_ID'), ik = setting_('IKON_APP', 'bolt');
  return { nama: setting_('NAMA_PERUSAHAAN'), alamat: setting_('ALAMAT_PERUSAHAAN'), logo: !!setting_('LOGO_ID'), login_id: setting_('LOGIN_ID') !== 'off',
    app: { nama: setting_('NAMA_APP', 'HRMini') || 'HRMini', ikon: IKON_APP.indexOf(ik) >= 0 ? ik : 'bolt', logo: la ? String(la).slice(-8) : '' } };   // logo: penanda versi (bukan ID berkas)
}

function reg_Auth_() {
  defA_('auth.config', { publik: true }, function () { var b = brandingPublik_(); b.google = prop_('GOOGLE_CLIENT_ID'); b.versi = APP_VERSION; return b; });
  defA_('auth.login', { publik: true }, function (ctx, p) { return masukSandi_(p.email, p.sandi); });
  defA_('auth.google', { publik: true }, function (ctx, p) { return verifikasiGoogle_(p.credential); });
  defA_('auth.boot', { cache: true }, function (ctx) {
    var u = ctx.u, me = meRow_(u) || {}, hariIniStr = ctx.tgl;
    return {
      me: { id: u.id, nama: u.nama, email: me.email || '', roles: u.roles, jenis: u.jenis, jabatan: me.jabatan || '', foto: me.foto_id || '', departemen: me.departemen || '', kolektif: adaPeran_(u, ['admin']) || bool_(me.wewenang_kolektif), fitur: fiturSubjek_(u) },
      menu: menuUntuk_(u), peran: u.roles.map(function (r) { return PERAN[r]; }),
      badge: { pengajuan: u.jenis === 'P' ? 0 : menungguSaya_(u).length, notif: notifInapp_(u).length },
      branding: brandingPublik_(),
      flags: { dummy: setting_('MODE_DUMMY') === 'aktif', wa: setting_('NOTIF_WA_AKTIF') === 'on', demo: demoAktif_(), pkl: pklTerbuka_(u), slip: slipAktifUntuk_(u), jeda_pulang: num_(setting_('JEDA_MIN_PULANG_MENIT', '30')) },
      tgl: hariIniStr, jam_server: jamSkrg_()
    };
  });
  defA_('auth.ganti_sandi', { tulis: true }, function (ctx, p) {
    wajib_(p, ['lama', 'baru']); if (ctx.u.jenis === 'D') throw galat_('VALIDATION', 'Ganti sandi akses darurat lewat editor (resetAksesDarurat).');
    if (String(p.baru).length < 8) throw galat_('VALIDATION', 'Kata sandi baru minimal 8 karakter.', { baru: 'Minimal 8 karakter.' });
    var tab = ctx.u.jenis === 'P' ? 'Siswa_PKL' : 'Karyawan', row = DB.get(tab, ctx.u.id);
    if (!row || !samaAman_(hashPass_(p.lama, row.salt), row.password_hash)) throw galat_('LOGIN_GAGAL', 'Kata sandi lama salah.', { lama: 'Salah.' });
    var salt = Utilities.getUuid(); DB.ubah(tab, ctx.u.id, { salt: salt, password_hash: hashPass_(p.baru, salt) });
    cabutSesi_(ctx.u.id); audit_(ctx, 'ganti_sandi', 'auth', ctx.u.id, {});
    var u = { id: ctx.u.id, nama: ctx.u.nama, roles: ctx.u.roles, jenis: ctx.u.jenis }; return { token: buatToken_(u, sesiJam_()) };
  });
  defA_('auth.keluar', { tulis: false }, function (ctx) { return { ok: true }; });
  /* ---- Login demo tanpa sandi: hanya akun contoh (is_dummy) selama Data Contoh aktif & DEMO_TANPA_SANDI = on ---- */
  defA_('auth.demo_akun', { publik: true }, function () { return { aktif: demoAktif_(), akun: demoAktif_() ? DEMO_PERAN.map(function (d) { var pg = akunDemo_(d.peran); return pg ? { peran: d.peran, label: d.label, nama: pg.row.nama, ket: d.ket } : null; }).filter(Boolean) : [] }; });
  defA_('auth.demo', { publik: true }, function (ctx, p) {
    if (!demoAktif_()) throw galat_('FORBIDDEN', 'Login demo tidak aktif. Masuk dengan email/ID & kata sandi.');
    var pg = akunDemo_(String(p.peran || '')); if (!pg) throw galat_('NOT_FOUND', 'Akun contoh untuk peran ini tidak tersedia.');
    var u = userDari_(pg); audit_({ u: u }, 'login_demo', 'auth', u.id, { peran: p.peran }); return hasilMasuk_(u);
  });
}
var DEMO_PERAN = [{ peran: 'admin', label: 'Admin HR', ket: 'Kelola semua data & pengaturan' }, { peran: 'direksi', label: 'Direksi', ket: 'Dashboard kehadiran + persetujuan' }, { peran: 'approver', label: 'Approver', ket: 'Atasan: setujui pengajuan tim' },
  { peran: 'perwakilan', label: 'Perwakilan', ket: 'Ajukan lembur/tugas untuk banyak nama' }, { peran: 'karyawan', label: 'Karyawan', ket: 'Absen, cuti, slip gaji' }, { peran: 'shift', label: 'Karyawan Shift', ket: 'Jadwal 3 grup (pagi/malam/OFF)' }, { peran: 'pkl', label: 'Siswa PKL', ket: 'Absen + izin/sakit' }];
function demoAktif_() { return setting_('MODE_DUMMY') === 'aktif' && setting_('DEMO_TANPA_SANDI') !== 'off' && prop_('DUMMY_PERMANEN') !== '1'; }
function akunDemo_(peran) {                                          // HANYA baris is_dummy & aktif — akun asli tidak pernah bisa dimasuki tanpa sandi
  var dm = function (r) { return bool_(r.is_dummy) && bool_(r.aktif); }, rotasi = function (r) { if (!r.id_pola) return ''; try { return (DB.get('Pola_Kerja', r.id_pola) || {}).tipe || ''; } catch (e) { return ''; } };
  if (peran === 'pkl') { var s = DB.find('Siswa_PKL', function (r) { return dm(r) && r.status !== 'Selesai'; }); return s ? { jenis: 'P', row: s, id: s.id_siswa } : null; }
  var cocok = { admin: function (rl) { return rl.indexOf('admin') >= 0; }, direksi: function (rl) { return rl.indexOf('direksi') >= 0 && rl.indexOf('admin') < 0; }, approver: function (rl) { return rl.indexOf('approver') >= 0 && rl.indexOf('admin') < 0 && rl.indexOf('direksi') < 0; },
    perwakilan: function (rl, r) { return rl.length === 1 && bool_(r.wewenang_kolektif); }, karyawan: function (rl, r) { return rl.length === 1 && !bool_(r.wewenang_kolektif) && !/^Rotasi/.test(rotasi(r)); }, shift: function (rl, r) { return rl.length === 1 && rotasi(r) === 'Rotasi_Harian'; } }[peran];
  if (!cocok) return null;
  var k = DB.find('Karyawan', function (r) { return dm(r) && cocok(rolesDari_(r, 'K'), r); }); return k ? { jenis: 'K', row: k, id: k.id_karyawan } : null;
}

/* ---------- Akses darurat ---------- */
function setupRahasia_() {
  secret_();
  if (!prop_('EMERGENCY_PASS_HASH')) {
    var sandi = sandiAcak_(14), salt = Utilities.getUuid();
    PROPS.setProperties({ EMERGENCY_USER: 'darurat', EMERGENCY_SALT: salt, EMERGENCY_PASS_HASH: hashPass_(sandi, salt) }); _PROP = null;
    Logger.log('🔐 AKSES DARURAT (catat sekarang — hanya tampil sekali di log ini):');
    Logger.log('   Nama pengguna : darurat'); Logger.log('   Kata sandi    : ' + sandi);
  }
}
function resetAksesDarurat() {
  var p = sandiAcak_(14), salt = Utilities.getUuid();
  PROPS.setProperties({ EMERGENCY_USER: 'darurat', EMERGENCY_SALT: salt, EMERGENCY_PASS_HASH: hashPass_(p, salt) }); _PROP = null;
  cabutSesi_('DARURAT'); flushProp_(); CacheService.getScriptCache().remove('lg_' + hashPendek_('darurat'));
  Logger.log('🔐 Akses darurat baru: darurat / ' + p);
}

/* ===== Master.gs ===== */
/* ============================================================================
   Master.gs — Pabrik CRUD generik + data master (lokasi, shift, kategori, alur approval, komponen & aturan gaji,
   template email, master checklist), pengaturan, logo, endpoint rahasia (allowlist), helper Drive.
   ============================================================================ */

/* ---------- Helper Drive: folder bersarang ber-cache, simpan/baca berkas ---------- */
function folderRoot_() {
  var id = prop_('ROOT_FOLDER_ID'); if (!id) throw new Error('ROOT_FOLDER_ID belum ada. Jalankan setupAppEnvironment().');
  return DriveApp.getFolderById(id);
}
function folder_(path) {
  var c = CacheService.getScriptCache(), key = 'fld_' + path, id = c.get(key);
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { c.remove(key); } }
  var f = folderRoot_();
  String(path).split('/').forEach(function (nm) { var it = f.getFoldersByName(nm); f = it.hasNext() ? it.next() : f.createFolder(nm); });
  c.put(key, f.getId(), 21600); return f;
}
function parseDataUrl_(s) {
  var m = /^data:([\w\/+.\-]+);base64,(.+)$/.exec(String(s || '')); if (!m) throw galat_('VALIDATION', 'Berkas tidak valid.');
  return { mime: m[1], b64: m[2] };
}
var MAKS_BYTE = 4 * 1024 * 1024;
function simpanBerkas_(path, nama, dataUrl) {
  var d = parseDataUrl_(dataUrl); if (d.b64.length * 0.75 > MAKS_BYTE) throw galat_('VALIDATION', 'Ukuran berkas maksimal 4 MB. Kecilkan dulu.');
  var okMime = /^(image\/(jpeg|png|webp|gif)|application\/pdf)$/; if (!okMime.test(d.mime)) throw galat_('VALIDATION', 'Hanya gambar (JPG/PNG/WebP) atau PDF yang diizinkan.');
  var blob = Utilities.newBlob(Utilities.base64Decode(d.b64), d.mime, String(nama || 'berkas').replace(/[^\w.\- ]/g, '_').slice(0, 80));
  var f = folder_(path).createFile(blob); return f.getId();
}
function bacaBerkas_(id) {
  var f = DriveApp.getFileById(id), b = f.getBlob();
  return { nama: f.getName(), mime: b.getContentType(), data: 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes()) };
}
function hapusBerkas_(id) { try { if (id) DriveApp.getFileById(id).setTrashed(true); } catch (e) { } }

/* ---------- Pabrik CRUD ---------- */
function normBool_(o, ks) { ks.forEach(function (k) { if (o[k] !== undefined) o[k] = bool_(o[k]); }); }
function normNum_(o, ks) { ks.forEach(function (k) { if (o[k] !== undefined && o[k] !== '') o[k] = num_(o[k]); }); }
function crud_(nama, tab, o) {
  o = o || {};
  var rb = o.baca || ['admin'], rt = o.tulis || ['admin'], pk = PK[tab];
  defA_(nama + '.list', { roles: rb, cache: o.cache !== false }, function (ctx, p) {
    var rows = DB.all(tab); if (o.filter) rows = rows.filter(function (r) { return o.filter(r, ctx, p); });
    rows = rows.map(function (r) { var x = bersihRow_(r); if (o.perkaya) o.perkaya(x, ctx); return x; });
    if (o.urut) rows.sort(o.urut); return rows;
  });
  defA_(nama + '.simpan', { roles: rt, tulis: true, pra: o.pra }, function (ctx, p) {
    var data = hanyaKolom_(tab, p), ada = p[pk] ? DB.get(tab, p[pk]) : null;
    if (o.wajib) { if (!ada) wajib_(p, o.wajib); else wajib_(p, o.wajib.filter(function (k) { return p[k] !== undefined; })); }
    if (data[pk] && !/^[A-Za-z0-9_\-]{1,40}$/.test(String(data[pk]))) throw galat_('VALIDATION', 'ID tidak valid.');
    if (o.validasi) o.validasi(ctx, data, ada, p);
    var r; if (ada) { delete data[pk]; r = DB.ubah(tab, p[pk], data); } else r = DB.tambah(tab, data);
    audit_(ctx, ada ? 'ubah' : 'tambah', nama, r[pk], data);
    if (o.sesudah) o.sesudah(ctx, r, !!ada);
    return bersihRow_(r);
  });
  if (o.hapus !== false) defA_(nama + '.hapus', { roles: rt, tulis: true }, function (ctx, p) {
    wajib_(p, ['id']); var r = DB.get(tab, p.id); if (!r) throw galat_('NOT_FOUND', 'Data tidak ditemukan.');
    if (o.bolehHapus) o.bolehHapus(ctx, r);
    DB.hapus(tab, p.id); audit_(ctx, 'hapus', nama, p.id, {}); if (o.sesudahHapus) o.sesudahHapus(ctx, r); return { ok: true };
  });
}
function adaDipakai_(tab, kolom, nilai, pesan) { if (DB.find(tab, function (r) { return String(r[kolom]) === String(nilai); })) throw galat_('CONFLICT', pesan); }

function reg_Master_() {
  var SEMUA = ['admin', 'approver', 'karyawan', 'pkl'];
  crud_('lokasi', 'Lokasi', { baca: SEMUA, wajib: ['nama', 'lat', 'lng'], urut: function (a, b) { return a.nama < b.nama ? -1 : 1; },
    validasi: function (ctx, d, ada) {
      normBool_(d, ['wajib_selfie', 'aktif']); normNum_(d, ['lat', 'lng', 'radius_meter', 'selfie_kualitas', 'selfie_lebar', 'selfie_retensi_hari']);
      if (d.lat !== undefined && (d.lat < -90 || d.lat > 90)) throw galat_('VALIDATION', 'Latitude harus -90 sampai 90.', { lat: 'Di luar rentang.' });
      if (d.lng !== undefined && (d.lng < -180 || d.lng > 180)) throw galat_('VALIDATION', 'Longitude harus -180 sampai 180.', { lng: 'Di luar rentang.' });
      if (!ada) { d.radius_meter = d.radius_meter || 100; if (d.aktif === undefined) d.aktif = true; d.selfie_kualitas = d.selfie_kualitas || 0.6; d.selfie_lebar = d.selfie_lebar || 480; d.selfie_retensi_hari = d.selfie_retensi_hari || 90; }
      if (d.radius_meter !== undefined && (d.radius_meter < 10 || d.radius_meter > 5000)) throw galat_('VALIDATION', 'Radius 10–5000 meter.', { radius_meter: 'Di luar rentang.' });
      if (d.selfie_kualitas !== undefined) d.selfie_kualitas = Math.min(0.95, Math.max(0.3, d.selfie_kualitas));
    },
    bolehHapus: function (ctx, r) { adaDipakai_('Absensi', 'id_lokasi', r.id_lokasi, 'Lokasi sudah dipakai di absensi. Nonaktifkan saja.'); } });
  crud_('shift', 'Jadwal_Shift', { baca: SEMUA, wajib: ['nama', 'jam_masuk', 'jam_pulang'],
    validasi: function (ctx, d) { normNum_(d, ['toleransi_menit']); ['jam_masuk', 'jam_pulang'].forEach(function (k) { if (d[k] !== undefined) d[k] = normJam_(d[k]); if (d[k] !== undefined && !jamValid_(d[k])) throw galat_('VALIDATION', 'Format jam HH:mm.', { [k]: 'Format HH:mm' }); }); },
    bolehHapus: function (ctx, r) { adaDipakai_('Karyawan', 'id_shift', r.id_shift, 'Shift dipakai karyawan.'); adaDipakai_('Siswa_PKL', 'id_shift', r.id_shift, 'Shift dipakai siswa PKL.');
      var pl = DB.find('Pola_Kerja', function (p) { return siklusPola_(p).indexOf(r.id_shift) >= 0; }); if (pl) throw galat_('CONFLICT', 'Shift dipakai di pola jadwal "' + pl.nama + '". Ubah pola itu dulu.'); } });
  crud_('kategori', 'Kategori_Karyawan', { baca: ['admin', 'approver', 'karyawan'], wajib: ['nama', 'basis_gaji'],
    validasi: function (ctx, d) { normBool_(d, ['aturan_lembur_aktif']); if (d.basis_gaji && ['Bulanan', 'Harian'].indexOf(d.basis_gaji) < 0) throw galat_('VALIDATION', 'Basis gaji: Bulanan atau Harian.', { basis_gaji: 'Pilih Bulanan/Harian' }); },
    bolehHapus: function (ctx, r) { adaDipakai_('Karyawan', 'kategori', r.id_kategori, 'Kategori masih dipakai karyawan.'); } });
  crud_('komponen', 'Komponen_Gaji', { wajib: ['nama', 'jenis', 'metode', 'nilai_atau_rumus'], urut: function (a, b) { return num_(a.urutan) - num_(b.urutan); },
    validasi: function (ctx, d) {
      normBool_(d, ['aktif']); normNum_(d, ['urutan']);
      if (d.jenis && ['Pendapatan', 'Potongan'].indexOf(d.jenis) < 0) throw galat_('VALIDATION', 'Jenis: Pendapatan atau Potongan.', { jenis: 'Tidak valid' });
      if (d.metode && ['Tetap', 'Persen', 'Rumus'].indexOf(d.metode) < 0) throw galat_('VALIDATION', 'Metode: Tetap, Persen, atau Rumus.', { metode: 'Tidak valid' });
      if (d.metode === 'Rumus') { var er = validasiRumus_(d.nilai_atau_rumus); if (er) throw galat_('VALIDATION', 'Rumus ditolak: ' + er, { nilai_atau_rumus: er }); }
      else if (d.metode && isNaN(Number(String(d.nilai_atau_rumus).replace(',', '.')))) throw galat_('VALIDATION', 'Nilai harus angka.', { nilai_atau_rumus: 'Harus angka' });
      if (d.aktif === undefined) d.aktif = true;
    } });
  crud_('aturan_lembur', 'Aturan_Lembur', { wajib: ['id_kategori', 'hari'], urut: function (a, b) { return String(a.id_kategori + a.hari).localeCompare(b.id_kategori + b.hari) || num_(a.tier) - num_(b.tier); },
    validasi: function (ctx, d) { normBool_(d, ['aktif']); normNum_(d, ['basis_jam_sebulan', 'tier', 'pengali', 'tarif_flat_per_jam']); if (d.hari && ['Kerja', 'Libur'].indexOf(d.hari) < 0) throw galat_('VALIDATION', 'Hari: Kerja atau Libur.', { hari: 'Tidak valid' }); if (d.aktif === undefined) d.aktif = true; } });
  crud_('templat_email', 'Template_Email', { wajib: ['kejadian', 'subjek'], validasi: function (ctx, d) { normBool_(d, ['aktif']); if (d.isi_html !== undefined) d.isi_html = bersihHtml_(d.isi_html); if (d.aktif === undefined) d.aktif = true; } });
  crud_('master_checklist', 'Master_Checklist_Onboarding', { wajib: ['nama_item'], baca: ['admin', 'approver'] });

  /* ---- Alur persetujuan: ganti seluruh langkah satu jenis (1–4 jenjang) ---- */
  defA_('alur.jenis', { roles: ['admin'], cache: true }, function () { return Object.keys(JENIS).map(function (k) { return { jenis: k, label: JENIS[k].label, pkl: !!JENIS[k].pkl, kolektif: !!JENIS[k].kolektif }; }); });
  defA_('alur.list', { roles: ['admin'], cache: true }, function () { return DB.all('Alur_Approval').map(bersihRow_).sort(function (a, b) { return a.jenis_pengajuan < b.jenis_pengajuan ? -1 : a.jenis_pengajuan > b.jenis_pengajuan ? 1 : num_(a.level) - num_(b.level); }); });
  defA_('alur.simpan_jenis', { roles: ['admin'], tulis: true }, function (ctx, p) {
    wajib_(p, ['jenis']); if (!JENIS[p.jenis]) throw galat_('VALIDATION', 'Jenis pengajuan tidak dikenal.');
    var langkah = p.langkah || []; if (!langkah.length || langkah.length > 4) throw galat_('VALIDATION', 'Alur harus 1 sampai 4 jenjang.');
    var pegawai = peta_('Karyawan');
    langkah.forEach(function (l, i) {
      if (['Orang', 'Atasan_Langsung', 'Role'].indexOf(l.tipe_approver) < 0) throw galat_('VALIDATION', 'Jenjang ' + (i + 1) + ': tipe approver tidak valid.');
      if (l.tipe_approver === 'Orang' && !pegawai[l.approver_id]) throw galat_('VALIDATION', 'Jenjang ' + (i + 1) + ': pilih orang approver.');
      if (l.tipe_approver === 'Role' && ['admin', 'approver', 'direksi'].indexOf(l.approver_id) < 0) throw galat_('VALIDATION', 'Jenjang ' + (i + 1) + ': peran harus admin, approver, atau direksi.');
    });
    DB.all('Alur_Approval').filter(function (r) { return r.jenis_pengajuan === p.jenis; }).forEach(function (r) { DB.hapus('Alur_Approval', r.id_alur); });
    langkah.forEach(function (l, i) { DB.tambah('Alur_Approval', { jenis_pengajuan: p.jenis, level: i + 1, tipe_approver: l.tipe_approver, approver_id: l.tipe_approver === 'Atasan_Langsung' ? '' : l.approver_id, aktif: true }); });
    audit_(ctx, 'ubah_alur', 'alur', p.jenis, { langkah: langkah }); return { ok: true };
  });

  /* ---- Pengaturan ---- */
  defA_('setting.baca', { roles: ['admin'] }, function () {
    var s = semuaSetting_(); return { nilai: s, kunci: SETTING_KEYS, dummy_sandi: prop_('DUMMY_PASS') ? samarkan_(prop_('DUMMY_PASS')) : '', ada_dummy: !!DB.find('Karyawan', function (r) { return bool_(r.is_dummy); }) };
  });
  defA_('setting.baca_dummy_sandi', { roles: ['admin'] }, function () { return { sandi: prop_('DUMMY_PASS') }; });
  defA_('setting.simpan', { roles: ['admin'], tulis: true }, function (ctx, p) {
    var v = p.nilai || {}, ubah = {};
    Object.keys(v).forEach(function (k) {
      if (SETTING_KEYS.indexOf(k) < 0 || k === 'LOGO_ID' || k === 'LOGO_APP_ID') return;   // allowlist (R5); ID logo hanya lewat unggah
      var x = String(v[k] === null || v[k] === undefined ? '' : v[k]).trim();
      if (k === 'HARI_KERJA' && !/^[0-6](,[0-6])*$/.test(x)) throw galat_('VALIDATION', 'Hari kerja: angka 0–6 dipisah koma (0=Minggu).', { HARI_KERJA: 'Format salah' });
      if (k === 'HARI_LIBUR' && x && !x.split(',').every(function (d) { return /^\d{4}-\d{2}-\d{2}$/.test(d.trim()); })) throw galat_('VALIDATION', 'Hari libur: tanggal yyyy-MM-dd dipisah koma.', { HARI_LIBUR: 'Format salah' });
      if (k === 'APP_URL' && x && !/^https?:\/\/[^\s]+$/.test(x)) throw galat_('VALIDATION', 'Alamat aplikasi harus diawali https://', { APP_URL: 'Tidak valid' });
      if (k === 'FORMAT_NOMOR' && x.indexOf('{URUT}') < 0) throw galat_('VALIDATION', 'Format nomor wajib memuat {URUT}.', { FORMAT_NOMOR: 'Wajib memuat {URUT}' });
      if (k === 'MODE_DUMMY' && ['aktif', 'nonaktif'].indexOf(x) < 0) return;
      if (/^(NOTIF_.*_AKTIF|KEEP_WARM|ABSEN_HANYA_LOKASI_SENDIRI|DEMO_TANPA_SANDI|PKL_UNTUK_APPROVER|SLIP_GAJI_AKTIF|LOGIN_ID)$/.test(k)) x = bool_(x) ? 'on' : 'off';
      if (k === 'JEDA_MIN_PULANG_MENIT') { var jm = Math.round(num_(x)); if (!/^\d+$/.test(x) || jm > 600) throw galat_('VALIDATION', 'Jeda minimal pulang: 0–600 menit.', { JEDA_MIN_PULANG_MENIT: 'Tidak valid' }); x = String(jm); }
      if (k === 'NAMA_APP') { x = x.replace(/[<>"]/g, '').slice(0, 24); if (x.length < 2) throw galat_('VALIDATION', 'Nama aplikasi minimal 2 karakter.', { NAMA_APP: 'Terlalu singkat' }); }
      if (k === 'IKON_APP' && IKON_APP.indexOf(x) < 0) throw galat_('VALIDATION', 'Ikon aplikasi tidak dikenal.', { IKON_APP: 'Tidak valid' });
      if (k === 'MODE_DUMMY' && x === 'aktif' && prop_('DUMMY_PERMANEN') === '1') throw galat_('CONFLICT', 'Mode contoh sudah dinonaktifkan permanen.');
      ubah[k] = x;
    });
    Object.keys(ubah).forEach(function (k) { setSetting_(k, ubah[k]); });
    audit_(ctx, 'ubah', 'pengaturan', '', ubah); return { ok: true, diubah: Object.keys(ubah) };
  });
  defA_('setting.logo', { publik: true }, function (ctx, p) {                        // data URI logo (di-cache 6 jam, publik karena tampil di layar masuk)
    var id = setting_(p && p.jenis === 'app' ? 'LOGO_APP_ID' : 'LOGO_ID'); if (!id) return { data: '' };
    var k = 'logo_' + id, hit = CacheX.get(k); if (hit) return hit;
    try { var b = bacaBerkas_(id), r = { data: b.data }; CacheX.put(k, r, 21600); return r; } catch (e) { return { data: '' }; }
  });
  defA_('setting.logo_unggah', { roles: ['admin'], tulis: true, pra: function (ctx, p) {
    wajib_(p, ['data']); var d = parseDataUrl_(p.data); if (!/^image\/(png|jpeg|webp)$/.test(d.mime)) throw galat_('VALIDATION', 'Logo harus PNG/JPG/WebP.');
    var app = p.jenis === 'app'; if (d.b64.length * 0.75 > (app ? 200 : 400) * 1024) throw galat_('VALIDATION', 'Logo maksimal ' + (app ? 200 : 400) + ' KB.');
    p._id = simpanBerkas_('Logo', app ? 'logo-aplikasi' : 'logo', p.data); return p; } }, function (ctx, p) {
    var k = p.jenis === 'app' ? 'LOGO_APP_ID' : 'LOGO_ID', lama = setting_(k); setSetting_(k, p._id); audit_(ctx, 'ganti_logo', 'pengaturan', k, {}); if (lama) hapusBerkas_(lama); return { ok: true };
  });

  /* ---- Rahasia (kelas A/B): allowlist, tersamar, tidak pernah dikembalikan utuh ---- */
  defA_('rahasia.status', { roles: ['admin'] }, function () {
    var o = {}; RAHASIA_DASHBOARD.forEach(function (k) { var v = prop_(k); o[k] = { ada: !!v, tersamar: k === 'GOOGLE_CLIENT_ID' ? v : samarkan_(v) }; });
    o.SESSION_SECRET = { ada: !!prop_('SESSION_SECRET') }; o.EMERGENCY = { ada: !!prop_('EMERGENCY_PASS_HASH') }; return o;
  });
  defA_('rahasia.simpan', { roles: ['admin'], tulis: true }, function (ctx, p) {
    wajib_(p, ['kunci']); if (RAHASIA_DASHBOARD.indexOf(p.kunci) < 0) throw galat_('FORBIDDEN', 'Kunci tidak diizinkan.');
    var v = String(p.nilai === undefined ? '' : p.nilai).trim(); if (v === '') return { ok: true, tidakBerubah: true };
    if (v === '__HAPUS__') { delProp_(p.kunci); audit_(ctx, 'hapus_rahasia', 'rahasia', p.kunci, {}); return { ok: true, dihapus: true }; }
    if (p.kunci === 'GOOGLE_CLIENT_ID' && !/\.apps\.googleusercontent\.com$/.test(v)) throw galat_('VALIDATION', 'Client ID harus berakhiran .apps.googleusercontent.com');
    setProp_(p.kunci, v); audit_(ctx, 'ubah_rahasia', 'rahasia', p.kunci, {}); return { ok: true };       // nilai TIDAK dicatat di audit
  });
}

/* ===== Karyawan.gs ===== */
/* ============================================================================
   Karyawan.gs — Data karyawan & PKL, dokumen pribadi (Drive privat), riwayat, saldo cuti, pengingat kontrak.
   RBAC di server: Admin CRUD; Approver baca tim (tanpa dokumen pribadi & rekening); Karyawan baca diri sendiri.
   ============================================================================ */
function tim_(id) {
  var kids = kelompok_('Karyawan', 'id_atasan'), out = [], q = [id], seen = {};
  while (q.length) { var x = q.shift(); (kids[x] || []).forEach(function (r) { if (!seen[r.id_karyawan]) { seen[r.id_karyawan] = 1; out.push(r.id_karyawan); q.push(r.id_karyawan); } }); }
  return out;
}
function setDari_(arr) { var s = {}; arr.forEach(function (x) { s[x] = 1; }); return s; }
function adalahAdmin_(u) { return adaPeran_(u, ['admin']); }
/* Boleh melihat karyawan X? admin: semua; approver: tim + diri; karyawan: diri */
function bolehLihat_(u, idKar) {
  if (adalahAdmin_(u)) return true; if (u.id === idKar) return true;
  return adaPeran_(u, ['approver']) && tim_(u.id).indexOf(idKar) >= 0;
}
var SENSITIF_KARYAWAN = ['nik', 'alamat', 'tgl_lahir', 'gaji_pokok', 'tarif_harian', 'bank', 'no_rekening', 'atas_nama'];
function ringkasKaryawan_(r, kat, peg) {
  var k = kat[r.kategori], at = peg[r.id_atasan];
  var sisa = r.tgl_akhir_kontrak ? selisihHari_(hariIni_(), tgl_(r.tgl_akhir_kontrak)) : null;
  var pl = r.id_pola ? DB.get('Pola_Kerja', r.id_pola) : null, sfK = r.id_shift ? DB.get('Jadwal_Shift', r.id_shift) : null;
  return { id_karyawan: r.id_karyawan, nama: r.nama, email: r.email, no_hp: r.no_hp, jabatan: r.jabatan, departemen: r.departemen, id_lokasi: r.id_lokasi, id_shift: r.id_shift, kategori: r.kategori, id_pola: r.id_pola || '', grup: r.grup || '', pola_nama: pl ? pl.nama : '', shift_nama: sfK ? sfK.nama + ' ' + sfK.jam_masuk + '–' + sfK.jam_pulang : '', fitur: fiturOrang_(r), wewenang_kolektif: bool_(r.wewenang_kolektif),
    kategori_nama: k ? k.nama : '', tgl_masuk: tgl_(r.tgl_masuk), tgl_akhir_kontrak: tgl_(r.tgl_akhir_kontrak), status: r.status, id_atasan: r.id_atasan, atasan_nama: at ? at.nama : '', role: r.role, aktif: bool_(r.aktif), jenis_kelamin: r.jenis_kelamin, kontrak_sisa: sisa, dummy: bool_(r.is_dummy) };
}
function emailTerpakai_(email, kecualiId) {
  var e = String(email || '').trim().toLowerCase(); if (!e) return false;          // email kosong (login pakai ID) tidak pernah bentrok
  var a = DB.find('Karyawan', function (r) { return String(r.email).toLowerCase() === e && r.id_karyawan !== kecualiId; });
  var b = DB.find('Siswa_PKL', function (r) { return String(r.email).toLowerCase() === e && r.id_siswa !== kecualiId; });
  return !!(a || b);
}
function tglValid_(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s)) && !!tglParse_(s); }
/* Peran sama walau urutan/penulisan beda (mis. "admin" vs "karyawan,admin") → simpan data sendiri tidak membuat keluar paksa */
function samaPeran_(a, b) { return normRole_(a).split(',').sort().join(',') === normRole_(b).split(',').sort().join(','); }
function normRole_(v) {
  var arr = Array.isArray(v) ? v : String(v || 'karyawan').split(','), out = [];
  arr.forEach(function (x) { x = String(x).trim().toLowerCase(); if (['admin', 'approver', 'direksi', 'karyawan'].indexOf(x) >= 0 && out.indexOf(x) < 0) out.push(x); });
  if (out.indexOf('karyawan') < 0) out.unshift('karyawan'); return out.join(',');
}
function adminAktifLain_(kecualiId) { return DB.where('Karyawan', function (r) { return r.id_karyawan !== kecualiId && bool_(r.aktif) && /admin/.test(String(r.role).toLowerCase()); }).length; }
function rantaiAtasan_(idMulai, idTarget) { var peg = peta_('Karyawan'), x = idMulai, g = 0; while (x && g++ < 50) { if (x === idTarget) return true; x = peg[x] ? peg[x].id_atasan : ''; } return false; }
function riwayatOtomatis_(ctx, id, lama, baru) {
  [['jabatan', 'Promosi'], ['departemen', 'Mutasi'], ['kategori', 'Kontrak'], ['tgl_akhir_kontrak', 'Kontrak']].forEach(function (c) {
    if (String(lama[c[0]] || '') !== String(baru[c[0]] === undefined ? lama[c[0]] : baru[c[0]] || '')) {
      DB.tambah('Riwayat_Karyawan', { id_karyawan: id, tanggal: ctx.tgl, jenis: c[1], dari: lama[c[0]] || '', ke: baru[c[0]] || '', keterangan: 'Perubahan ' + c[0].replace(/_/g, ' '), dibuat_oleh: ctx.u.nama });
    }
  });
}
function saldoCuti_(id, tahun) {
  var r = DB.get('Saldo_Cuti', id + '-' + tahun);
  if (r) return { tahun: tahun, jatah: num_(r.jatah), terpakai: num_(r.terpakai), sisa: num_(r.sisa) };
  var j = num_(setting_('JATAH_CUTI_DEFAULT', '12')); return { tahun: tahun, jatah: j, terpakai: 0, sisa: j, virtual: true };
}
function pastikanSaldo_(id, tahun) {
  var r = DB.get('Saldo_Cuti', id + '-' + tahun); if (r) return r;
  var j = num_(setting_('JATAH_CUTI_DEFAULT', '12')); return DB.tambah('Saldo_Cuti', { id: id + '-' + tahun, id_karyawan: id, tahun: tahun, jatah: j, terpakai: 0, sisa: j });
}
function kontrakMendekati_(hari) {
  var out = [], tgl = hariIni_(), batas = tambahHari_(tgl, hari), peg = peta_('Karyawan');
  DB.all('Karyawan').forEach(function (r) { var t = tgl_(r.tgl_akhir_kontrak); if (bool_(r.aktif) && t && t <= batas) out.push({ jenis: 'Kontrak', id_karyawan: r.id_karyawan, nama: r.nama, tanggal: t, sisa: selisihHari_(tgl, t) }); });
  DB.all('Dokumen_Karyawan').forEach(function (d) { var t = tgl_(d.tgl_kadaluarsa); if (t && t <= batas && peg[d.id_karyawan] && bool_(peg[d.id_karyawan].aktif)) out.push({ jenis: 'Dokumen ' + d.jenis, id_karyawan: d.id_karyawan, nama: peg[d.id_karyawan].nama, tanggal: t, sisa: selisihHari_(tgl, t) }); });
  return out.sort(function (a, b) { return a.tanggal < b.tanggal ? -1 : 1; });
}

/* Jadwal kerja per orang: pola harus ada; grup A–D (default A bila pola rotasi) */
function normPola_(d) {
  if (d.id_pola !== undefined && d.id_pola !== '') { var pl = DB.get('Pola_Kerja', d.id_pola); if (!pl) throw galat_('VALIDATION', 'Jadwal kerja tidak ditemukan.', { id_pola: 'Tidak ditemukan' }); if (pl.tipe !== 'Tetap' && !d.grup) d.grup = 'A'; }
  if (d.grup !== undefined && d.grup !== '') { d.grup = String(d.grup).trim().toUpperCase(); if (GRUP_JADWAL.indexOf(d.grup) < 0) throw galat_('VALIDATION', 'Grup harus A, B, C, atau D.', { grup: 'Tidak valid' });
    var pg = d.id_pola ? DB.get('Pola_Kerja', d.id_pola) : null, ng = pg && pg.tipe !== 'Tetap' ? siklusPola_(pg).length : 0;   // grup di luar jumlah grup pola ditolak
    if (ng && GRUP_JADWAL.indexOf(d.grup) >= ng) throw galat_('VALIDATION', 'Pola "' + pg.nama + '" hanya punya grup ' + GRUP_JADWAL.slice(0, ng).join(', ') + '.', { grup: 'Di luar jumlah grup' }); }
}

/* ---------- OCR KTP (AI multi-penyedia, lihat AI.gs). Foto tidak disimpan; hasil = saran yang wajib diperiksa Admin ---------- */
var PROMPT_KTP = 'Anda membaca foto KTP (Kartu Tanda Penduduk) Republik Indonesia. Balas HANYA JSON tanpa teks lain, dengan kunci persis: ' +
  '{"bukan_ktp":false,"nik":"","nama":"","tempat_lahir":"","tgl_lahir":"YYYY-MM-DD","jenis_kelamin":"L atau P","alamat":"","rt_rw":"","kel_desa":"","kecamatan":"","kabupaten_kota":"","provinsi":"","agama":"","status_perkawinan":"","pekerjaan":"","kewarganegaraan":"","keyakinan":0}. ' +
  'Ambil provinsi dan kabupaten/kota dari judul kartu. Isi "" bila tidak terbaca jelas; jangan menebak. Bila gambar bukan KTP, isi bukan_ktp true. keyakinan = 0 sampai 1.';
function judulKata_(s) { return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim().replace(/(^|[\s\/.(-])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); }); }
function tglKtp_(v) {
  var s = String(v || '').trim(), m;
  if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s))) s = m[1] + '-' + p2_(+m[2]) + '-' + p2_(+m[3]);
  else if ((m = /^(\d{1,2})[-\/. ](\d{1,2})[-\/. ](\d{4})$/.exec(s))) s = m[3] + '-' + p2_(+m[2]) + '-' + p2_(+m[1]);
  else return '';
  return tglValid_(s) && s >= '1900-01-01' && s <= hariIni_() ? s : '';
}
function normalKtp_(o) {
  var d = {}, cat = [], nik = String(o.nik || '').replace(/\D/g, '');
  if (nik) { if (nik.length === 16) d.nik = nik; else cat.push('NIK terbaca ' + nik.length + ' digit (seharusnya 16) — periksa manual.'); }
  if (o.nama) d.nama = judulKata_(String(o.nama).replace(/[^A-Za-z.,' \-]/g, ' '));
  var tl = tglKtp_(o.tgl_lahir); if (tl) d.tgl_lahir = tl; else if (o.tgl_lahir) cat.push('Tanggal lahir tidak terbaca jelas.');
  var jk = String(o.jenis_kelamin || '').toUpperCase(); if (/^(L|LAKI)/.test(jk)) d.jenis_kelamin = 'L'; else if (/^(P|PEREMPUAN|WANITA)/.test(jk)) d.jenis_kelamin = 'P';
  var rt = String(o.rt_rw || '').replace(/\s/g, ''), bag = [judulKata_(o.alamat), rt ? 'RT/RW ' + rt : '', o.kel_desa ? 'Kel/Desa ' + judulKata_(o.kel_desa) : '', o.kecamatan ? 'Kec. ' + judulKata_(o.kecamatan) : '', judulKata_(o.kabupaten_kota), judulKata_(o.provinsi)].filter(Boolean);
  if (bag.length) d.alamat = bag.join(', ').slice(0, 300);
  var info = {}; ['tempat_lahir', 'agama', 'status_perkawinan', 'pekerjaan', 'kewarganegaraan'].forEach(function (k) { if (o[k]) info[k] = judulKata_(o[k]); });
  return { data: d, info: info, catatan: cat, keyakinan: Math.max(0, Math.min(1, Number(o.keyakinan) || 0)) };
}

function reg_Karyawan_() {
  defA_('kar.list', { roles: ['admin', 'approver'], cache: true }, function (ctx) {
    var kat = peta_('Kategori_Karyawan'), peg = peta_('Karyawan'), izin = null;
    if (!adalahAdmin_(ctx.u)) { izin = setDari_(tim_(ctx.u.id)); izin[ctx.u.id] = 1; }
    return DB.all('Karyawan').filter(function (r) { return !izin || izin[r.id_karyawan]; }).map(function (r) { return ringkasKaryawan_(r, kat, peg); });
  });
  defA_('kar.get', { cache: true }, function (ctx, p) {
    wajib_(p, ['id']); if (ctx.u.jenis === 'P') throw galat_('FORBIDDEN', 'Tidak diizinkan.');
    var r = DB.get('Karyawan', p.id); if (!r || !bolehLihat_(ctx.u, p.id)) throw galat_(r ? 'FORBIDDEN' : 'NOT_FOUND', r ? 'Anda tidak berhak melihat data ini.' : 'Karyawan tidak ditemukan.');
    var kat = peta_('Kategori_Karyawan'), peg = peta_('Karyawan'), admin = adalahAdmin_(ctx.u), diri = ctx.u.id === p.id;
    var profil = bersihRow_(r); profil.kategori_nama = kat[r.kategori] ? kat[r.kategori].nama : ''; profil.atasan_nama = peg[r.id_atasan] ? peg[r.id_atasan].nama : '';
    var out = { profil: profil, ringkas: ringkasKaryawan_(r, kat, peg), saldo: saldoCuti_(p.id, ctx.tgl.slice(0, 4)), dokumen: [], riwayat: [], onboarding: [] };
    if (!admin && !diri) SENSITIF_KARYAWAN.forEach(function (k) { delete out.profil[k]; });          // Approver: tanpa rekening & data pribadi
    if (admin || diri) out.dokumen = DB.where('Dokumen_Karyawan', function (d) { return d.id_karyawan === p.id; }).map(bersihRow_);
    out.riwayat = DB.where('Riwayat_Karyawan', function (d) { return d.id_karyawan === p.id; }).map(bersihRow_).sort(function (a, b) { return a.tanggal < b.tanggal ? 1 : -1; });
    if (admin) out.onboarding = DB.where('Checklist_Onboarding', function (d) { return d.id_karyawan === p.id; }).map(bersihRow_);
    return out;
  });
  defA_('kar.simpan', { roles: ['admin'], tulis: true }, function (ctx, p) {
    var ada = p.id_karyawan ? DB.get('Karyawan', p.id_karyawan) : null; if (p.id_karyawan && !ada) throw galat_('NOT_FOUND', 'Karyawan tidak ditemukan.');
    var tanpaEmail = setting_('LOGIN_ID') !== 'off';                     // login dengan ID Karyawan → email boleh kosong
    wajib_(p, tanpaEmail ? ['nama', 'jabatan', 'tgl_masuk'] : ['nama', 'email', 'jabatan', 'tgl_masuk']);
    var d = hanyaKolom_('Karyawan', p); delete d.id_karyawan;
    if (d.email !== undefined) d.email = String(d.email || '').trim().toLowerCase();
    if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) throw galat_('VALIDATION', 'Format email tidak valid.', { email: 'Tidak valid' });
    if (d.fitur !== undefined) d.fitur = normFitur_(d.fitur);
    if (emailTerpakai_(d.email, ada ? ada.id_karyawan : '')) throw galat_('CONFLICT', 'Email sudah dipakai akun lain.', { email: 'Sudah dipakai' });
    ['tgl_masuk', 'tgl_akhir_kontrak', 'tgl_lahir'].forEach(function (k) { if (d[k] && !tglValid_(d[k])) throw galat_('VALIDATION', 'Tanggal harus yyyy-MM-dd.', { [k]: 'Format salah' }); });
    normNum_(d, ['gaji_pokok', 'tarif_harian']); normBool_(d, ['aktif', 'wewenang_kolektif']); normPola_(d);
    if (d.kategori && !DB.get('Kategori_Karyawan', d.kategori)) throw galat_('VALIDATION', 'Kategori tidak ada.', { kategori: 'Tidak ditemukan' });
    if (d.id_atasan && !DB.get('Karyawan', d.id_atasan)) throw galat_('VALIDATION', 'Atasan tidak ditemukan.', { id_atasan: 'Tidak ditemukan' });
    if (d.role !== undefined) d.role = normRole_(d.role);
    if (ada) {
      if (d.id_atasan && rantaiAtasan_(d.id_atasan, ada.id_karyawan)) throw galat_('VALIDATION', 'Atasan tidak boleh diri sendiri atau bawahannya.', { id_atasan: 'Membentuk putaran' });
      var cabut = false;
      if (d.role !== undefined && !samaPeran_(d.role, ada.role)) { cabut = true; if (/admin/.test(ada.role) && !/admin/.test(d.role) && adminAktifLain_(ada.id_karyawan) < 1) throw galat_('CONFLICT', 'Harus ada minimal satu Admin HR aktif.'); }
      if (d.aktif === false && bool_(ada.aktif)) { cabut = true; if (/admin/.test(ada.role) && adminAktifLain_(ada.id_karyawan) < 1) throw galat_('CONFLICT', 'Tidak bisa menonaktifkan satu-satunya Admin HR.'); d.status = d.status || 'Nonaktif'; }
      if (d.aktif === true && !bool_(ada.aktif) && (!d.status || d.status === 'Nonaktif')) d.status = 'Aktif';       // diaktifkan kembali: status ikut pulih
      riwayatOtomatis_(ctx, ada.id_karyawan, ada, d);
      var r = DB.ubah('Karyawan', ada.id_karyawan, d); if (cabut) cabutSesi_(ada.id_karyawan);
      audit_(ctx, 'ubah', 'karyawan', ada.id_karyawan, d); return { karyawan: bersihRow_(r) };
    }
    var sandi = sandiAcak_(10), salt = Utilities.getUuid();
    d.password_hash = hashPass_(sandi, salt); d.salt = salt; d.aktif = d.aktif === undefined ? true : d.aktif; d.status = d.status || 'Aktif'; d.role = d.role || 'karyawan';
    d.atas_nama = d.atas_nama || d.nama;
    var s = DB.tambah('Karyawan', d), id = s.id_karyawan, tahun = ctx.tgl.slice(0, 4);
    pastikanSaldo_(id, tahun);
    DB.tambah('Riwayat_Karyawan', { id_karyawan: id, tanggal: tgl_(d.tgl_masuk), jenis: 'Kontrak', dari: '', ke: d.kategori || '', keterangan: 'Mulai bekerja sebagai ' + d.jabatan, dibuat_oleh: ctx.u.nama });
    if (p.buat_checklist !== false) DB.all('Master_Checklist_Onboarding').forEach(function (m) { DB.tambah('Checklist_Onboarding', { id_karyawan: id, item: m.nama_item, kategori: m.kategori, status: 'Belum', tgl_selesai: '' }); });
    audit_(ctx, 'tambah', 'karyawan', id, d); return { karyawan: bersihRow_(s), sandi_awal: sandi };
  });
  defA_('kar.aktif', { roles: ['admin'], tulis: true }, function (ctx, p) {
    wajib_(p, ['id']); var r = DB.get('Karyawan', p.id); if (!r) throw galat_('NOT_FOUND', 'Karyawan tidak ditemukan.'); var on = bool_(p.aktif);
    if (!on && /admin/.test(r.role) && adminAktifLain_(r.id_karyawan) < 1) throw galat_('CONFLICT', 'Tidak bisa menonaktifkan satu-satunya Admin HR.');
    DB.ubah('Karyawan', p.id, { aktif: on, status: on ? 'Aktif' : 'Nonaktif' }); if (!on) cabutSesi_(p.id);
    audit_(ctx, on ? 'aktifkan' : 'nonaktifkan', 'karyawan', p.id, {}); return { ok: true };
  });
  defA_('kar.reset_sandi', { roles: ['admin'], tulis: true }, function (ctx, p) {
    wajib_(p, ['id']); var tab = p.jenis === 'P' ? 'Siswa_PKL' : 'Karyawan', r = DB.get(tab, p.id); if (!r) throw galat_('NOT_FOUND', 'Pengguna tidak ditemukan.');
    var sandi = sandiAcak_(10), salt = Utilities.getUuid(); DB.ubah(tab, p.id, { salt: salt, password_hash: hashPass_(sandi, salt) }); cabutSesi_(p.id);
    audit_(ctx, 'reset_sandi', 'karyawan', p.id, {}); return { sandi: sandi };
  });
  defA_('kar.hapus', { roles: ['admin'], tulis: true }, function (ctx, p) {
    wajib_(p, ['id']); var r = DB.get('Karyawan', p.id); if (!r) throw galat_('NOT_FOUND', 'Karyawan tidak ditemukan.');
    if (/admin/.test(r.role) && adminAktifLain_(p.id) < 1) throw galat_('CONFLICT', 'Tidak bisa menghapus satu-satunya Admin HR.');
    adaDipakai_('Absensi', 'id_subjek', p.id, 'Karyawan punya data absensi. Gunakan Nonaktifkan agar riwayat tetap utuh.');
    adaDipakai_('Pengajuan', 'pemohon_id', p.id, 'Karyawan punya pengajuan. Gunakan Nonaktifkan.');
    adaDipakai_('Slip_Gaji', 'id_karyawan', p.id, 'Karyawan punya slip gaji. Gunakan Nonaktifkan.');
    DB.where('Dokumen_Karyawan', function (d) { return d.id_karyawan === p.id; }).forEach(function (d) { hapusBerkas_(d.file_id); DB.hapus('Dokumen_Karyawan', d.id_dok); });
    ['Riwayat_Karyawan', 'Checklist_Onboarding', 'Saldo_Cuti'].forEach(function (t) { DB.where(t, function (x) { return x.id_karyawan === p.id; }).forEach(function (x) { DB.hapus(t, x[PK[t]]); }); });
    DB.hapus('Karyawan', p.id); cabutSesi_(p.id); audit_(ctx, 'hapus', 'karyawan', p.id, { nama: r.nama }); return { ok: true };
  });
  defA_('kar.foto', {}, function (ctx, p) {
    wajib_(p, ['id']); if (!bolehLihat_(ctx.u, p.id)) throw galat_('FORBIDDEN', 'Tidak diizinkan.');
    var r = DB.get('Karyawan', p.id); if (!r || !r.foto_id) return { data: '' };
    var k = 'foto_' + r.foto_id, hit = CacheX.get(k); if (hit) return hit;
    try { var x = { data: bacaBerkas_(r.foto_id).data }; CacheX.put(k, x, 3600); return x; } catch (e) { return { data: '' }; }
  });

  defA_('kar.ocr_ktp', { roles: ['admin'] }, function (ctx, p) {           // baca (tanpa lock): UrlFetch ke penyedia AI tidak boleh di dalam kunci
    wajib_(p, ['gambar']); var f = parseDataUrl_(p.gambar);
    if (!/^image\/(jpeg|png|webp)$/.test(f.mime)) throw galat_('VALIDATION', 'Foto KTP harus JPG, PNG, atau WebP.');
    if (f.b64.length * 0.75 > MAKS_BYTE) throw galat_('VALIDATION', 'Ukuran foto maksimal 4 MB.');
    var h; try { h = aiJalankan_(PROMPT_KTP, { gambar: f.b64, mime: f.mime, json: true }); }
    catch (e) { audit_(ctx, 'ocr_ktp_gagal', 'karyawan', '', { percobaan: (e.percobaan || []).length }); throw galat_('AI_GAGAL', (e.percobaan && e.percobaan.length ? 'AI belum bisa membaca KTP (' + e.percobaan.map(function (x) { return x.penyedia + ': ' + x.pesan; }).join('; ').slice(0, 220) + ').' : e.message) + ' Silakan isi manual.'); }
    if (h.data && (h.data.bukan_ktp === true || h.data.bukan_ktp === 'true')) throw galat_('VALIDATION', 'Gambar tidak terdeteksi sebagai KTP. Foto ulang KTP dengan jelas dan tidak terpotong.');
    var x = normalKtp_(h.data || {}); if (!Object.keys(x.data).length) throw galat_('AI_GAGAL', 'Data KTP tidak terbaca. Pastikan foto tajam, terang, dan tidak silau, lalu coba lagi atau isi manual.');
    audit_(ctx, 'ocr_ktp', 'karyawan', '', { penyedia: h.penyedia, model: h.model, kolom: Object.keys(x.data) });   // nilai KTP tidak dicatat
    return { data: x.data, info: x.info, catatan: x.catatan, keyakinan: x.keyakinan, penyedia: h.penyedia, model: h.model, ms: h.ms };
  });

  /* ---- Riwayat ---- */
  defA_('riwayat.tambah', { roles: ['admin'], tulis: true }, function (ctx, p) {
    wajib_(p, ['id_karyawan', 'jenis', 'tanggal']); if (!DB.get('Karyawan', p.id_karyawan)) throw galat_('NOT_FOUND', 'Karyawan tidak ditemukan.');
    if (['Mutasi', 'Promosi', 'Kontrak', 'Peringatan', 'Lainnya'].indexOf(p.jenis) < 0) throw galat_('VALIDATION', 'Jenis riwayat tidak valid.');
    if (!tglValid_(p.tanggal)) throw galat_('VALIDATION', 'Tanggal harus yyyy-MM-dd.', { tanggal: 'Format salah' });
    var r = DB.tambah('Riwayat_Karyawan', { id_karyawan: p.id_karyawan, tanggal: p.tanggal, jenis: p.jenis, dari: p.dari || '', ke: p.ke || '', keterangan: p.keterangan || '', dibuat_oleh: ctx.u.nama });
    audit_(ctx, 'tambah', 'riwayat', r.id, { id_karyawan: p.id_karyawan }); return bersihRow_(r);
  });
  defA_('riwayat.hapus', { roles: ['admin'], tulis: true }, function (ctx, p) { wajib_(p, ['id']); DB.hapus('Riwayat_Karyawan', p.id); audit_(ctx, 'hapus', 'riwayat', p.id, {}); return { ok: true }; });

  /* ---- Dokumen pribadi (folder Drive privat; hanya Admin HR dan pemilik) ---- */
  defA_('dok_kar.unggah', { roles: ['admin'], tulis: true, pra: function (ctx, p) {
    wajib_(p, ['id_karyawan', 'jenis', 'data']); if (['KTP', 'KK', 'Kontrak', 'Lamaran', 'CV', 'Ijazah', 'Foto', 'Rekening'].indexOf(p.jenis) < 0) throw galat_('VALIDATION', 'Jenis dokumen tidak valid.');
    if (!DB.get('Karyawan', p.id_karyawan)) throw galat_('NOT_FOUND', 'Karyawan tidak ditemukan.');
    p._fid = simpanBerkas_('Dokumen_Karyawan/' + p.id_karyawan, p.nama_file || p.jenis, p.data); return p; } }, function (ctx, p) {
    var kd = p.tgl_kadaluarsa || ''; if (kd && !tglValid_(kd)) { hapusBerkas_(p._fid); throw galat_('VALIDATION', 'Tanggal kedaluwarsa harus yyyy-MM-dd.', { tgl_kadaluarsa: 'Format salah' }); }
    var r = DB.tambah('Dokumen_Karyawan', { id_karyawan: p.id_karyawan, jenis: p.jenis, nama_file: p.nama_file || p.jenis, file_id: p._fid, tgl_upload: ctx.tgl, tgl_kadaluarsa: kd });
    if (p.jenis === 'Foto') { var lama = DB.get('Karyawan', p.id_karyawan).foto_id; DB.ubah('Karyawan', p.id_karyawan, { foto_id: p._fid }); if (lama) hapusBerkas_(lama); }
    audit_(ctx, 'unggah', 'dokumen_karyawan', r.id_dok, { id_karyawan: p.id_karyawan, jenis: p.jenis }); return bersihRow_(r);
  });
  defA_('dok_kar.hapus', { roles: ['admin'], tulis: true }, function (ctx, p) {
    wajib_(p, ['id']); var r = DB.get('Dokumen_Karyawan', p.id); if (!r) throw galat_('NOT_FOUND', 'Dokumen tidak ditemukan.');
    hapusBerkas_(r.file_id); DB.hapus('Dokumen_Karyawan', p.id); audit_(ctx, 'hapus', 'dokumen_karyawan', p.id, {}); return { ok: true };
  });
  defA_('dok_kar.unduh', {}, function (ctx, p) {
    wajib_(p, ['id']); var r = DB.get('Dokumen_Karyawan', p.id); if (!r) throw galat_('NOT_FOUND', 'Dokumen tidak ditemukan.');
    if (!(adalahAdmin_(ctx.u) || (ctx.u.jenis === 'K' && ctx.u.id === r.id_karyawan))) throw galat_('FORBIDDEN', 'Dokumen pribadi hanya dapat dibuka Admin HR dan pemiliknya.');
    var b = bacaBerkas_(r.file_id); audit_(ctx, 'unduh', 'dokumen_karyawan', p.id, {}); return b;
  });
  defA_('saldo.simpan', { roles: ['admin'], tulis: true }, function (ctx, p) {
    wajib_(p, ['id_karyawan', 'tahun', 'jatah']); if (!DB.get('Karyawan', p.id_karyawan)) throw galat_('NOT_FOUND', 'Karyawan tidak ditemukan.');
    var s = pastikanSaldo_(p.id_karyawan, String(p.tahun)), j = Math.max(0, num_(p.jatah)); DB.ubah('Saldo_Cuti', s.id, { jatah: j, sisa: j - num_(s.terpakai) });
    audit_(ctx, 'ubah', 'saldo_cuti', s.id, { jatah: j }); return { ok: true };
  });
  defA_('kontrak.mendekati', { roles: ['admin'], cache: true }, function (ctx, p) { return kontrakMendekati_(Math.min(120, num_(p.hari) || num_(setting_('KONTRAK_PENGINGAT_HARI', '30')))); });

  /* ---- Siswa PKL / magang ---- */
  defA_('pkl.list', { roles: ['admin', 'approver'], cache: true }, function (ctx) {
    if (!pklTerbuka_(ctx.u)) throw galat_('FORBIDDEN', 'Data PKL hanya dapat dilihat Admin HR. Admin dapat membukanya di Pengaturan → Perusahaan.');
    var peg = peta_('Karyawan'), izin = null;
    if (!adalahAdmin_(ctx.u)) { izin = setDari_(tim_(ctx.u.id).concat([ctx.u.id])); }
    return DB.all('Siswa_PKL').filter(function (r) { return !izin || izin[r.id_pembimbing]; }).map(function (r) {
      var x = bersihRow_(r); x.pembimbing_nama = peg[r.id_pembimbing] ? peg[r.id_pembimbing].nama : '';
      if (tgl_(r.tgl_selesai) && tgl_(r.tgl_selesai) < hariIni_()) x.status = 'Selesai'; return x;
    });
  });
  defA_('pkl.simpan', { roles: ['admin'], tulis: true }, function (ctx, p) {
    var tanpaEmail = setting_('LOGIN_ID') !== 'off', ada = p.id_siswa ? DB.get('Siswa_PKL', p.id_siswa) : null; wajib_(p, tanpaEmail ? ['nama', 'asal_sekolah', 'tgl_mulai', 'tgl_selesai'] : ['nama', 'email', 'asal_sekolah', 'tgl_mulai', 'tgl_selesai']);
    var d = hanyaKolom_('Siswa_PKL', p); delete d.id_siswa; if (d.email !== undefined) d.email = String(d.email || '').trim().toLowerCase();
    if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) throw galat_('VALIDATION', 'Format email tidak valid.', { email: 'Tidak valid' });
    if (emailTerpakai_(d.email, ada ? ada.id_siswa : '')) throw galat_('CONFLICT', 'Email sudah dipakai akun lain.', { email: 'Sudah dipakai' });
    if (!tglValid_(d.tgl_mulai) || !tglValid_(d.tgl_selesai)) throw galat_('VALIDATION', 'Tanggal harus yyyy-MM-dd.');
    if (d.tgl_selesai < d.tgl_mulai) throw galat_('VALIDATION', 'Tanggal selesai tidak boleh sebelum mulai.', { tgl_selesai: 'Sebelum tanggal mulai' });
    if (d.id_pembimbing && !DB.get('Karyawan', d.id_pembimbing)) throw galat_('VALIDATION', 'Pembimbing tidak ditemukan.', { id_pembimbing: 'Tidak ditemukan' });
    normBool_(d, ['aktif']); normPola_(d);
    if (ada) { var r = DB.ubah('Siswa_PKL', ada.id_siswa, d); audit_(ctx, 'ubah', 'pkl', ada.id_siswa, d); return { siswa: bersihRow_(r) }; }
    var sandi = sandiAcak_(10), salt = Utilities.getUuid(); d.password_hash = hashPass_(sandi, salt); d.salt = salt; d.aktif = true; d.status = 'Aktif';
    var s = DB.tambah('Siswa_PKL', d); audit_(ctx, 'tambah', 'pkl', s.id_siswa, d); return { siswa: bersihRow_(s), sandi_awal: sandi };
  });
  defA_('pkl.hapus', { roles: ['admin'], tulis: true }, function (ctx, p) {
    wajib_(p, ['id']); var r = DB.get('Siswa_PKL', p.id); if (!r) throw galat_('NOT_FOUND', 'Siswa tidak ditemukan.');
    adaDipakai_('Absensi', 'id_subjek', p.id, 'Siswa punya data absensi. Ubah statusnya menjadi Selesai.'); DB.hapus('Siswa_PKL', p.id); cabutSesi_(p.id); audit_(ctx, 'hapus', 'pkl', p.id, {}); return { ok: true };
  });
}

/* ===== Absensi.gs ===== */
/* ============================================================================
   Absensi.gs — Absen masuk/pulang berbasis GPS (radius per lokasi), selfie opsional per lokasi,
   edit manual Admin (alasan wajib + Log_Edit_Absensi), rekap, alpa otomatis, sinkron cuti/izin/tugas.
   Server Authority: jam & status dihitung server; input jam dari klien diabaikan pada absen.
   v1.2: sakelar per orang (absensi / foto selfie / lokasi GPS), kunci idempoten per ketukan (permintaan ulang karena jaringan
   tidak mencatat dua kali), dan jeda minimal masuk→pulang (pulang terlalu cepat butuh konfirmasi + alasan).
   ============================================================================ */
var STATUS_ABSEN = ['Hadir', 'Terlambat', 'Izin', 'Sakit', 'Cuti', 'Alpa', 'Tugas'];
function haversine_(a1, o1, a2, o2) {
  var R = 6371000, r = Math.PI / 180, dA = (a2 - a1) * r, dO = (o2 - o1) * r;
  var x = Math.sin(dA / 2) * Math.sin(dA / 2) + Math.cos(a1 * r) * Math.cos(a2 * r) * Math.sin(dO / 2) * Math.sin(dO / 2);
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}
function subjekAbsen_(u) {
  if (u.jenis === 'P') { var s = DB.get('Siswa_PKL', u.id); return s ? { tipe: 'PKL', id: u.id, row: s, aktif: bool_(s.aktif) && s.status !== 'Selesai' && !(tgl_(s.tgl_selesai) && tgl_(s.tgl_selesai) < hariIni_()) && !(tgl_(s.tgl_mulai) > hariIni_()) } : null; }
  if (u.jenis === 'D') return null;
  var k = DB.get('Karyawan', u.id); return k ? { tipe: 'Karyawan', id: u.id, row: k, aktif: bool_(k.aktif), fitur: fiturOrang_(k) } : null;
}
function fiturAbsen_(sub) { return (sub && sub.fitur) || fiturOrang_({}); }
/* Lokasi absen: radius wajib kecuali sakelar lokasi dimatikan (dinas lapangan/WFH): tetap dicatat lokasi terdekat bila GPS ada */
function lokasiAbsen_(sub, lat, lng) {
  if (fiturAbsen_(sub).lokasi) return tentukanLokasi_(sub, lat, lng);
  var ok = isFinite(lat) && isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0), dekat = null;
  if (ok) lokasiAktif_().forEach(function (l) { var j = haversine_(lat, lng, num_(l.lat), num_(l.lng)); if (!dekat || j < dekat.j) dekat = { l: l, j: j }; });
  return dekat ? { l: dekat.l, j: dekat.j, bebas: true } : { l: { id_lokasi: '', nama: 'Di luar lokasi kantor', wajib_selfie: false }, j: 0, bebas: true };
}
function wajibSelfie_(sub, lokasi) { var m = fiturAbsen_(sub).foto; return m === 'wajib' ? true : m === 'bebas' ? false : bool_(lokasi.wajib_selfie); }
/* Kunci idempoten: ketukan yang sama (mis. dikirim ulang karena sinyal putus) mengembalikan hasil pertama, bukan mencatat lagi */
function idemKunci_(ctx, aksi, p) { var k = String(p.idem || ''); return /^[A-Za-z0-9_-]{8,64}$/.test(k) ? 'idem_' + aksi + '_' + ctx.u.id + '_' + k : ''; }
function idemAmbil_(kunci) { if (!kunci) return null; try { var x = CacheService.getScriptCache().get(kunci); return x ? JSON.parse(x) : null; } catch (e) { return null; } }
function idemSimpan_(kunci, hasil) { if (kunci) try { CacheService.getScriptCache().put(kunci, JSON.stringify(hasil), 1800); } catch (e) { } }
function shiftSubjek_(row) {
  var sf = row.id_shift ? DB.get('Jadwal_Shift', row.id_shift) : null;
  return sf || DB.all('Jadwal_Shift')[0] || { jam_masuk: '08:00', jam_pulang: '17:00', toleransi_menit: 10 };
}
function jamMenit_(h) { var m = /^(\d{1,2}):(\d{2})/.exec(String(h)); return m ? +m[1] * 60 + +m[2] : 0; }
function absenHari_(tipe, id, tgl) { return DB.find('Absensi', function (r) { return r.id_subjek === id && tgl_(r.tanggal) === tgl && r.tipe_subjek === tipe; }); }
function lokasiAktif_() { return DB.all('Lokasi').filter(function (l) { return bool_(l.aktif); }); }
function tentukanLokasi_(sub, lat, lng) {
  if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) throw galat_('VALIDATION', 'Koordinat GPS tidak valid. Aktifkan lokasi di perangkat.');
  var daftar = lokasiAktif_(); if (!daftar.length) throw galat_('VALIDATION', 'Belum ada lokasi absen aktif. Hubungi Admin HR.');
  if (setting_('ABSEN_HANYA_LOKASI_SENDIRI') === 'on' && sub.row.id_lokasi) { var o = daftar.filter(function (l) { return l.id_lokasi === sub.row.id_lokasi; }); if (o.length) daftar = o; }
  var best = null, dekat = null;
  daftar.forEach(function (l) { var j = haversine_(lat, lng, num_(l.lat), num_(l.lng)); if (!dekat || j < dekat.j) dekat = { l: l, j: j }; if (j <= num_(l.radius_meter) && (!best || j < best.j)) best = { l: l, j: j }; });
  if (!best) throw galat_('DI_LUAR_RADIUS', 'Anda berada ' + Math.round(dekat.j) + ' m dari ' + dekat.l.nama + ' (batas ' + num_(dekat.l.radius_meter) + ' m). Dekati lokasi untuk absen.', { jarak: Math.round(dekat.j), lokasi: dekat.l.nama });
  return best;
}
function pastikanBolehAbsen_(sub) {
  if (!sub) throw galat_('FORBIDDEN', 'Akun ini tidak memiliki data absensi.');
  if (!sub.aktif) throw galat_('FORBIDDEN', sub.tipe === 'PKL' ? 'Periode PKL Anda belum mulai atau sudah selesai.' : 'Akun tidak aktif.');
  if (!fiturAbsen_(sub).absensi) throw galat_('FORBIDDEN', 'Absensi lewat aplikasi tidak diaktifkan untuk akun Anda. Hubungi Admin HR.');
}
function sinkronAbsensi_(tipe, idSubjek, tanggalList, status, catatan) {
  var ada = {}; DB.all('Absensi').forEach(function (r) { if (r.id_subjek === idSubjek && r.tipe_subjek === tipe) ada[tgl_(r.tanggal)] = r; });
  tanggalList.forEach(function (t) {
    var r = ada[t];
    if (!r) DB.tambah('Absensi', { tipe_subjek: tipe, id_subjek: idSubjek, tanggal: t, status: status, sumber: 'Pengajuan', catatan: catatan });
    else if (r.status === 'Alpa') DB.ubah('Absensi', r.id_absen, { status: status, sumber: 'Pengajuan', catatan: catatan });
  });
}
/* Hari itu orang ini wajib hadir? — mengikuti jadwal kerja per orang (pola/shift/libur) & sakelar absensi, bukan hari kerja global */
function wajibHadir_(tipe, id, tgl) {
  var row = tipe === 'PKL' ? DB.get('Siswa_PKL', id) : DB.get('Karyawan', id); if (!row) return false;
  if (tipe !== 'PKL' && !fiturOrang_(row).absensi) return false;
  try { return jadwalPada_(row, tgl).kerja; } catch (e) { return adalahHariKerja_(tgl); }
}
function hapusSinkron_(catatan) {
  var hariIni = hariIni_();
  DB.where('Absensi', function (r) { return r.sumber === 'Pengajuan' && r.catatan === catatan; }).forEach(function (r) {
    if (r.jam_masuk) DB.ubah('Absensi', r.id_absen, { sumber: 'Aplikasi', catatan: '' });
    else if (tgl_(r.tanggal) < hariIni && wajibHadir_(r.tipe_subjek, r.id_subjek, tgl_(r.tanggal))) DB.ubah('Absensi', r.id_absen, { status: 'Alpa', sumber: 'Sistem', catatan: 'Pengajuan dibatalkan' });
    else DB.hapus('Absensi', r.id_absen);
  });
}
function tandaiAlpa_(dari, sampai) {
  var hariIni = hariIni_(); if (sampai >= hariIni) sampai = tambahHari_(hariIni, -1); if (dari > sampai) return 0;
  var ada = {}; DB.all('Absensi').forEach(function (r) { ada[r.tipe_subjek + '|' + r.id_subjek + '|' + tgl_(r.tanggal)] = 1; });
  var subjek = DB.where('Karyawan', function (r) { return bool_(r.aktif) && fiturOrang_(r).absensi; }).map(function (r) { return { t: 'Karyawan', id: r.id_karyawan, row: r, mulai: tgl_(r.tgl_masuk), selesai: '' }; })
    .concat(DB.where('Siswa_PKL', function (r) { return bool_(r.aktif); }).map(function (r) { return { t: 'PKL', id: r.id_siswa, row: r, mulai: tgl_(r.tgl_mulai), selesai: tgl_(r.tgl_selesai) }; }));
  var n = 0, kmrn = tambahHari_(hariIni, -1), now = jamMenit_(jamSkrg_());
  daftarTanggal_(dari, sampai).forEach(function (d) {                // hari kerja dinilai per orang sesuai jadwalnya (tanpa pola = hari kerja Pengaturan)
    subjek.forEach(function (s) {
      if (n >= 4000 || (s.mulai && d < s.mulai) || (s.selesai && d > s.selesai) || ada[s.t + '|' + s.id + '|' + d]) return;
      var j = jadwalPada_(s.row, d); if (!j.kerja) return;
      if (d === kmrn && j.lintas && now < jamMenit_(j.shift.jam_pulang)) return;   // shift malam kemarin masih berjalan
      DB.tambah('Absensi', { tipe_subjek: s.t, id_subjek: s.id, tanggal: d, status: 'Alpa', sumber: 'Sistem', catatan: 'Tidak ada catatan kehadiran' }); n++;
    });
  });
  return n;
}
function namaSubjek_() { var m = {}; DB.all('Karyawan').forEach(function (r) { m['Karyawan|' + r.id_karyawan] = { nama: r.nama, departemen: r.departemen, atasan: r.id_atasan }; }); DB.all('Siswa_PKL').forEach(function (r) { m['PKL|' + r.id_siswa] = { nama: r.nama, departemen: 'PKL', atasan: r.id_pembimbing }; }); return m; }
function lingkupAbsen_(ctx, p) {                                 // fungsi penyaring baris absensi sesuai peran
  var u = ctx.u;
  if (adalahAdmin_(u)) return function () { return true; };
  if (adaPeran_(u, ['approver']) && p && p.lingkup === 'tim') { var s = setDari_(tim_(u.id)); var pk = !pklTerbuka_(u) ? [] : DB.where('Siswa_PKL', function (r) { return s[r.id_pembimbing] || r.id_pembimbing === u.id; }).map(function (r) { return r.id_siswa; }); var sp = setDari_(pk); return function (r) { return r.tipe_subjek === 'Karyawan' ? !!s[r.id_subjek] : !!sp[r.id_subjek]; }; }
  var tipe = u.jenis === 'P' ? 'PKL' : 'Karyawan'; return function (r) { return r.tipe_subjek === tipe && r.id_subjek === u.id; };
}

function reg_Absensi_() {
  defA_('absen.status', { cache: true }, function (ctx, p) {
    var sub = subjekAbsen_(ctx.u), k = sub ? konteksAbsen_(sub) : null, rec = k ? k.rec : null, j = k ? k.j : null, sf = j ? (j.shift || j.shiftBawaan) : null;
    var fa = fiturAbsen_(sub), bolehF = !!(sub && sub.aktif && fa.absensi);
    return { boleh: bolehF, alasan: !sub ? 'Akun ini tidak memiliki data absensi.' : (!sub.aktif ? 'Akun/periode tidak aktif.' : (fa.absensi ? '' : 'Absensi lewat aplikasi tidak diaktifkan untuk akun Anda.')), tanggal: k ? k.tanggal : ctx.tgl, hari: rec ? bersihRow_(rec) : null,
      lokasi_wajib: fa.lokasi, foto: fa.foto, jeda_pulang: Math.max(0, num_(setting_('JEDA_MIN_PULANG_MENIT', '30'))),
      shift: sf ? { nama: sf.nama, jam_masuk: sf.jam_masuk, jam_pulang: sf.jam_pulang, toleransi_menit: num_(sf.toleransi_menit) } : null, hari_kerja: j ? j.kerja : adalahHariKerja_(ctx.tgl),
      jadwal: j ? { label: j.label, kerja: j.kerja, lintas: j.lintas, pola: j.pola ? j.pola.nama : '', grup: j.grup, shift_malam_kemarin: !!k.lewatMalam } : null,
      jadwal_minggu: sub && sub.row.id_pola ? jadwalMinggu_(sub.row, ctx.tgl, 7) : null,
      lokasi: lokasiAktif_().map(function (l) { return { id_lokasi: l.id_lokasi, nama: l.nama, lat: num_(l.lat), lng: num_(l.lng), radius: num_(l.radius_meter), wajib_selfie: bool_(l.wajib_selfie), kualitas: num_(l.selfie_kualitas) || 0.6, lebar: num_(l.selfie_lebar) || 480 }; }) };
  });
  var praAbsen = function (aksi) { return function (ctx, p) {     // validasi + unggah selfie SEBELUM lock (Drive lambat)
    p._idem = idemKunci_(ctx, aksi, p); if (idemAmbil_(p._idem)) { p._ulang = true; return p; }   // ketukan ulang: jangan unggah lagi
    var sub = subjekAbsen_(ctx.u); pastikanBolehAbsen_(sub);
    var b = lokasiAbsen_(sub, Number(p.lat), Number(p.lng)); p._lok = b.l.id_lokasi; p._lokNama = b.l.nama; p._jarak = Math.round(b.j); p._bebas = !!b.bebas;
    var wajib = wajibSelfie_(sub, b.l);
    if (wajib && !p.selfie) throw galat_('SELFIE_WAJIB', fiturAbsen_(sub).foto === 'wajib' ? 'Akun Anda diwajibkan foto selfie saat absen.' : 'Lokasi ' + b.l.nama + ' mewajibkan foto selfie.');
    if (p.selfie && fiturAbsen_(sub).foto !== 'bebas') p._selfie = simpanBerkas_('Selfie_Absensi/' + ctx.tgl.slice(0, 7), 'selfie-' + sub.id + '-' + ctx.tgl, p.selfie);
    return p;
  }; };
  var namaLok = function (p) { return p._lokNama || (p._lok && DB.get('Lokasi', p._lok) ? DB.get('Lokasi', p._lok).nama : 'Di luar lokasi kantor'); };
  defA_('absen.masuk', { tulis: true, pra: praAbsen('masuk') }, function (ctx, p) {
    var dulu = idemAmbil_(p._idem); if (dulu) { if (p._selfie) hapusBerkas_(p._selfie); dulu.ulang = true; return dulu; }
    var sub = subjekAbsen_(ctx.u); pastikanBolehAbsen_(sub); var k = konteksAbsen_(sub), tgl = k.tanggal, jam = jamSkrg_(), rec = k.rec, j = k.j, sf = j.shift || j.shiftBawaan || shiftSubjek_(sub.row);
    if (rec && rec.jam_masuk) { hapusBerkas_(p._selfie); throw galat_('SUDAH_ABSEN', 'Anda sudah absen masuk ' + (tgl === ctx.tgl ? 'hari ini' : 'untuk shift ' + tglIndo_(tgl)) + ' pukul ' + rec.jam_masuk + '.'); }
    if (rec && /^(Cuti|Izin|Sakit)$/.test(rec.status)) { hapusBerkas_(p._selfie); throw galat_('CONFLICT', 'Hari ini tercatat ' + rec.status + '. Tidak perlu absen.'); }
    var catatan = '', status;
    if (!j.kerja && !k.lewatMalam) status = rec && rec.status === 'Tugas' ? 'Tugas' : 'Hadir', catatan = 'Di luar jadwal (' + j.label + ')';   // hari OFF/libur: tetap dicatat, tidak dinilai terlambat
    else { var telat = menitSejakMulai_(sf, jam, k.lewatMalam) > num_(sf.toleransi_menit); status = rec && rec.status === 'Tugas' ? 'Tugas' : (telat ? 'Terlambat' : 'Hadir'); }
    if (p._bebas) catatan = (catatan ? catatan + '; ' : '') + 'Absen bebas lokasi' + (p._lok ? ' (' + p._jarak + ' m dari ' + namaLok(p) + ')' : '');
    var data = { jam_masuk: jam, id_lokasi: p._lok, lat: isFinite(Number(p.lat)) ? Number(p.lat) : '', lng: isFinite(Number(p.lng)) ? Number(p.lng) : '', selfie_id: p._selfie || '', status: status, sumber: 'Aplikasi' }; if (catatan) data.catatan = catatan;
    var r = rec ? DB.ubah('Absensi', rec.id_absen, data) : DB.tambah('Absensi', Object.assign({ tipe_subjek: sub.tipe, id_subjek: sub.id, tanggal: tgl }, data));
    audit_(ctx, 'absen_masuk', 'absensi', r.id_absen, { jam: jam, status: status, lokasi: p._lok, jarak: p._jarak, tanggal: tgl });
    var hasil = { jam: jam, status: status, lokasi: namaLok(p), jarak: p._jarak, id_absen: r.id_absen, tanggal: tgl, jadwal: j.kerja ? labelShift_(sf) : j.label };
    idemSimpan_(p._idem, hasil); return hasil;
  });
  defA_('absen.pulang', { tulis: true, pra: praAbsen('pulang') }, function (ctx, p) {
    var dulu = idemAmbil_(p._idem); if (dulu) { if (p._selfie) hapusBerkas_(p._selfie); dulu.ulang = true; return dulu; }
    var sub = subjekAbsen_(ctx.u); pastikanBolehAbsen_(sub); var k = konteksAbsen_(sub), rec = k.rec, jam = jamSkrg_();
    if (!rec || !rec.jam_masuk) { hapusBerkas_(p._selfie); throw galat_('BELUM_MASUK', 'Anda belum absen masuk hari ini.'); }
    if (rec.jam_pulang) { hapusBerkas_(p._selfie); throw galat_('SUDAH_ABSEN', 'Anda sudah absen pulang pukul ' + rec.jam_pulang + '.'); }
    /* jeda minimal: masuk & pulang tidak boleh tercatat (hampir) bersamaan karena ketukan ganda / sinyal putus */
    var jeda = Math.max(0, num_(setting_('JEDA_MIN_PULANG_MENIT', '30'))), sejak = jamMenit_(jam) - jamMenit_(rec.jam_masuk) + (k.tanggal < ctx.tgl ? 1440 * selisihHari_(k.tanggal, ctx.tgl) : 0), catatan = rec.catatan || '';
    if (sejak < jeda) {
      var alasan = String(p.alasan || '').trim();
      if (!p.paksa || alasan.length < 5) { hapusBerkas_(p._selfie); throw galat_('PULANG_TERLALU_CEPAT', 'Anda baru absen masuk ' + Math.max(0, sejak) + ' menit lalu (pukul ' + rec.jam_masuk + '). Absen pulang sebelum ' + jeda + ' menit memerlukan konfirmasi dan alasan.', { menit: Math.max(0, sejak), jeda: jeda, jam_masuk: rec.jam_masuk }); }
      catatan = (catatan ? catatan + '; ' : '') + 'Pulang cepat (' + Math.max(0, sejak) + ' mnt): ' + alasan.slice(0, 150);
    }
    var ubah = { jam_pulang: jam, selfie_pulang_id: p._selfie || '' }; if (catatan !== (rec.catatan || '')) ubah.catatan = catatan;
    DB.ubah('Absensi', rec.id_absen, ubah);
    audit_(ctx, 'absen_pulang', 'absensi', rec.id_absen, { jam: jam, tanggal: k.tanggal, cepat: sejak < jeda });
    var hasil = { jam: jam, lokasi: namaLok(p), jarak: p._jarak, tanggal: k.tanggal }; idemSimpan_(p._idem, hasil); return hasil;
  });
  defA_('absen.riwayat', { cache: true }, function (ctx, p) {
    var dari = tgl_(p.dari) || ctx.tgl.slice(0, 8) + '01', sampai = tgl_(p.sampai) || ctx.tgl;
    if (!tglValid_(dari) || !tglValid_(sampai) || dari > sampai) throw galat_('VALIDATION', 'Rentang tanggal tidak valid.');
    if (selisihHari_(dari, sampai) > 92) throw galat_('VALIDATION', 'Rentang maksimal 93 hari.');
    var ok = lingkupAbsen_(ctx, p), nama = namaSubjek_(), lok = peta_('Lokasi'), st = p.status || '', idl = p.id_lokasi || '', dep = p.departemen || '', q = String(p.q || '').toLowerCase();
    var rows = DB.all('Absensi').filter(function (r) {
      var t = tgl_(r.tanggal); if (t < dari || t > sampai || !ok(r)) return false; if (st && r.status !== st) return false; if (idl && r.id_lokasi !== idl) return false;
      var s = nama[r.tipe_subjek + '|' + r.id_subjek] || {}; if (dep && s.departemen !== dep) return false; if (q && String(s.nama || '').toLowerCase().indexOf(q) < 0) return false; return true;
    }).map(function (r) { var s = nama[r.tipe_subjek + '|' + r.id_subjek] || {}, x = bersihRow_(r); x.tanggal = tgl_(r.tanggal); x.nama = s.nama || r.id_subjek; x.departemen = s.departemen || ''; x.lokasi_nama = lok[r.id_lokasi] ? lok[r.id_lokasi].nama : ''; x.selfie = !!r.selfie_id; delete x.selfie_id; delete x.selfie_pulang_id; return x; });
    rows.sort(function (a, b) { return a.tanggal === b.tanggal ? (a.nama < b.nama ? -1 : 1) : (a.tanggal < b.tanggal ? 1 : -1); });
    var tot = {}; STATUS_ABSEN.forEach(function (s) { tot[s] = 0; }); rows.forEach(function (r) { tot[r.status] = (tot[r.status] || 0) + 1; });
    return { baris: rows.slice(0, 1500), total: rows.length, ringkas: tot, dari: dari, sampai: sampai };
  });
  defA_('absen.rekap', { cache: true }, function (ctx, p) {
    var per = p.periode || ctx.tgl.slice(0, 7), dari = per + '-01', sampai = akhirBulan_(per), ok = lingkupAbsen_(ctx, p), nama = namaSubjek_(), lok = peta_('Lokasi'), peta = {}, perLok = {};
    DB.all('Absensi').forEach(function (r) {
      var t = tgl_(r.tanggal); if (t < dari || t > sampai || !ok(r)) return;
      var k = r.tipe_subjek + '|' + r.id_subjek, o = peta[k] = peta[k] || { id: r.id_subjek, tipe: r.tipe_subjek, nama: (nama[k] || {}).nama || r.id_subjek, departemen: (nama[k] || {}).departemen || '', Hadir: 0, Terlambat: 0, Izin: 0, Sakit: 0, Cuti: 0, Alpa: 0, Tugas: 0 };
      o[r.status] = (o[r.status] || 0) + 1;
      if (r.id_lokasi) { var ln = lok[r.id_lokasi] ? lok[r.id_lokasi].nama : r.id_lokasi; perLok[ln] = (perLok[ln] || 0) + 1; }
    });
    var baris = Object.keys(peta).map(function (k) { var o = peta[k]; o.total = o.Hadir + o.Terlambat + o.Izin + o.Sakit + o.Cuti + o.Alpa + o.Tugas; o.persen = o.total ? Math.round((o.Hadir + o.Terlambat + o.Tugas) / o.total * 1000) / 10 : 0; return o; }).sort(function (a, b) { return a.nama < b.nama ? -1 : 1; });
    return { periode: per, baris: baris, per_lokasi: Object.keys(perLok).map(function (k) { return { lokasi: k, jumlah: perLok[k] }; }) };
  });
  defA_('absen.selfie', { roles: ['admin'] }, function (ctx, p) { wajib_(p, ['id']); var r = DB.get('Absensi', p.id); if (!r) throw galat_('NOT_FOUND', 'Data tidak ditemukan.'); var id = p.pulang ? r.selfie_pulang_id : r.selfie_id; if (!id) return { data: '' }; try { return { data: bacaBerkas_(id).data }; } catch (e) { return { data: '' }; } });
  defA_('absen.edit', { roles: ['admin'], tulis: true }, function (ctx, p) {
    wajib_(p, ['alasan']); if (String(p.alasan).trim().length < 5) throw galat_('VALIDATION', 'Alasan edit minimal 5 karakter.', { alasan: 'Terlalu singkat' });
    var ubah = p.ubah || {}, r = p.id_absen ? DB.get('Absensi', p.id_absen) : null;
    if (ubah.status !== undefined && STATUS_ABSEN.indexOf(ubah.status) < 0) throw galat_('VALIDATION', 'Status tidak valid.', { status: 'Tidak valid' });
    ['jam_masuk', 'jam_pulang'].forEach(function (k) { if (ubah[k] && !jamValid_(ubah[k])) throw galat_('VALIDATION', 'Jam harus HH:mm.', { [k]: 'Format HH:mm' }); });
    if (!r) {                                                       // buat catatan baru secara manual
      wajib_(p, ['id_subjek', 'tanggal', 'tipe_subjek']); if (!tglValid_(p.tanggal)) throw galat_('VALIDATION', 'Tanggal tidak valid.', { tanggal: 'Format salah' });
      if (absenHari_(p.tipe_subjek, p.id_subjek, p.tanggal)) throw galat_('CONFLICT', 'Catatan hari itu sudah ada. Edit catatan yang ada.');
      r = DB.tambah('Absensi', { tipe_subjek: p.tipe_subjek, id_subjek: p.id_subjek, tanggal: p.tanggal, status: ubah.status || 'Hadir', jam_masuk: ubah.jam_masuk || '', jam_pulang: ubah.jam_pulang || '', id_lokasi: ubah.id_lokasi || '', catatan: ubah.catatan || '', sumber: 'Manual' });
      DB.tambah('Log_Edit_Absensi', { id_absen: r.id_absen, kolom: '(baru)', nilai_lama: '', nilai_baru: JSON.stringify(ubah), alasan: p.alasan, diedit_oleh: ctx.u.nama, waktu: sekarang_() });
      audit_(ctx, 'absen_manual_baru', 'absensi', r.id_absen, { alasan: p.alasan }); return bersihRow_(r);
    }
    var patch = {}, n = 0;
    ['jam_masuk', 'jam_pulang', 'status', 'id_lokasi', 'catatan'].forEach(function (k) {
      if (ubah[k] === undefined || String(ubah[k]) === String(r[k])) return; n++; patch[k] = ubah[k];
      DB.tambah('Log_Edit_Absensi', { id_absen: r.id_absen, kolom: k, nilai_lama: r[k], nilai_baru: ubah[k], alasan: p.alasan, diedit_oleh: ctx.u.nama, waktu: sekarang_() });
    });
    if (!n) throw galat_('VALIDATION', 'Tidak ada perubahan.'); patch.sumber = 'Manual';
    var x = DB.ubah('Absensi', r.id_absen, patch); audit_(ctx, 'absen_edit', 'absensi', r.id_absen, { patch: patch, alasan: p.alasan }); return bersihRow_(x);
  });
  defA_('absen.log', { roles: ['admin'] }, function (ctx, p) {
    var nama = namaSubjek_(), abs = peta_('Absensi');
    return DB.all('Log_Edit_Absensi').filter(function (l) { return !p.id_absen || l.id_absen === p.id_absen; }).map(function (l) { var a = abs[l.id_absen], s = a ? nama[a.tipe_subjek + '|' + a.id_subjek] : null; var x = bersihRow_(l); x.nama = s ? s.nama : ''; x.tanggal = a ? tgl_(a.tanggal) : ''; return x; })
      .sort(function (a, b) { return a.waktu < b.waktu ? 1 : -1; }).slice(0, 300);
  });
  /* ---- Input manual massal (Admin HR & akses darurat): satu tanggal, banyak orang, satu alasan; setiap perubahan tercatat di Log_Edit_Absensi ---- */
  defA_('absen.massal_data', { roles: ['admin'] }, function (ctx, p) {
    var tgl = tgl_(p.tanggal) || ctx.tgl; if (!tglValid_(tgl)) throw galat_('VALIDATION', 'Tanggal tidak valid.', { tanggal: 'Format salah' });
    var abs = {}; DB.all('Absensi').forEach(function (r) { if (tgl_(r.tanggal) === tgl) abs[r.tipe_subjek + '|' + r.id_subjek] = r; });
    var pola = peta_('Pola_Kerja'), baris = [];
    DB.where('Karyawan', function (k) { return bool_(k.aktif) && (!tgl_(k.tgl_masuk) || tgl_(k.tgl_masuk) <= tgl); }).forEach(function (k) { baris.push({ tipe_subjek: 'Karyawan', id_subjek: k.id_karyawan, nama: k.nama, departemen: k.departemen || '', row: k }); });
    DB.where('Siswa_PKL', function (s) { return bool_(s.aktif) && (!tgl_(s.tgl_mulai) || tgl_(s.tgl_mulai) <= tgl) && (!tgl_(s.tgl_selesai) || tgl_(s.tgl_selesai) >= tgl); }).forEach(function (s) { baris.push({ tipe_subjek: 'PKL', id_subjek: s.id_siswa, nama: s.nama, departemen: 'PKL', row: s }); });
    return { tanggal: tgl, status: STATUS_ABSEN, baris: baris.map(function (b) {
      var j = jadwalPada_(b.row, tgl), r = abs[b.tipe_subjek + '|' + b.id_subjek];
      return { tipe_subjek: b.tipe_subjek, id_subjek: b.id_subjek, nama: b.nama, departemen: b.departemen, pola: b.row.id_pola && pola[b.row.id_pola] ? pola[b.row.id_pola].nama : '', jadwal: j.kerja ? labelShift_(j.shift) : j.label, kerja: j.kerja,
        jam_mulai: j.kerja ? j.shift.jam_masuk : '', jam_selesai: j.kerja ? j.shift.jam_pulang : '', id_absen: r ? r.id_absen : '', status: r ? r.status : '', jam_masuk: r ? r.jam_masuk || '' : '', jam_pulang: r ? r.jam_pulang || '' : '', catatan: r ? r.catatan || '' : '', sumber: r ? r.sumber : '' };
    }).sort(function (a, b) { return a.departemen === b.departemen ? (a.nama < b.nama ? -1 : 1) : (a.departemen < b.departemen ? -1 : 1); }) };
  });
  defA_('absen.input_massal', { roles: ['admin'], tulis: true }, function (ctx, p) {
    wajib_(p, ['tanggal', 'alasan']); var tgl = tgl_(p.tanggal); if (!tglValid_(tgl)) throw galat_('VALIDATION', 'Tanggal tidak valid.', { tanggal: 'Format salah' });
    if (tgl > ctx.tgl) throw galat_('VALIDATION', 'Kehadiran tidak dapat diisi untuk tanggal yang belum terjadi.', { tanggal: 'Tanggal mendatang' });
    var alasan = String(p.alasan).trim(); if (alasan.length < 5) throw galat_('VALIDATION', 'Alasan input manual minimal 5 karakter.', { alasan: 'Terlalu singkat' });
    var baris = (p.baris || []).slice(0, 800), hasil = { dibuat: 0, diubah: 0, dilewati: 0 }, now = sekarang_(), f = {};
    baris.forEach(function (b, i) {
      if (b.status && STATUS_ABSEN.indexOf(b.status) < 0) f['b' + i] = 'Status tidak valid';
      ['jam_masuk', 'jam_pulang'].forEach(function (k) { if (b[k] && !jamValid_(b[k])) f['b' + i] = 'Jam harus HH:mm'; });
      if (b.tipe_subjek !== 'Karyawan' && b.tipe_subjek !== 'PKL') f['b' + i] = 'Tipe tidak valid';
      else if (!barisSubjek_(b.tipe_subjek, b.id_subjek)) f['b' + i] = 'Orang tidak ditemukan';
    });
    if (Object.keys(f).length) throw galat_('VALIDATION', Object.keys(f).length + ' baris tidak valid. Periksa status/jam.', f);
    baris.forEach(function (b) {
      var r = absenHari_(b.tipe_subjek, b.id_subjek, tgl), ubah = { status: b.status || '', jam_masuk: b.jam_masuk || '', jam_pulang: b.jam_pulang || '', catatan: String(b.catatan || '').slice(0, 200) };
      if (!ubah.status) { hasil.dilewati++; return; }                  // status kosong = baris tidak diubah
      if (!r) {
        r = DB.tambah('Absensi', { tipe_subjek: b.tipe_subjek, id_subjek: b.id_subjek, tanggal: tgl, status: ubah.status, jam_masuk: ubah.jam_masuk, jam_pulang: ubah.jam_pulang, catatan: ubah.catatan, sumber: 'Manual' });
        DB.tambah('Log_Edit_Absensi', { id_absen: r.id_absen, kolom: '(baru, massal)', nilai_lama: '', nilai_baru: JSON.stringify(ubah), alasan: alasan, diedit_oleh: ctx.u.nama, waktu: now }); hasil.dibuat++; return;
      }
      var patch = {}, n = 0;
      ['status', 'jam_masuk', 'jam_pulang', 'catatan'].forEach(function (k) {
        if (String(ubah[k]) === String(r[k] || '')) return; n++; patch[k] = ubah[k];
        DB.tambah('Log_Edit_Absensi', { id_absen: r.id_absen, kolom: k, nilai_lama: r[k], nilai_baru: ubah[k], alasan: alasan + ' (massal)', diedit_oleh: ctx.u.nama, waktu: now });
      });
      if (!n) { hasil.dilewati++; return; } patch.sumber = 'Manual'; DB.ubah('Absensi', r.id_absen, patch); hasil.diubah++;
    });
    audit_(ctx, 'absen_massal', 'absensi', tgl, { dibuat: hasil.dibuat, diubah: hasil.diubah, alasan: alasan }); return hasil;
  });
  defA_('absen.tandai_alpa', { roles: ['admin'], tulis: true }, function (ctx, p) {
    var dari = tgl_(p.dari), sampai = tgl_(p.sampai); if (!tglValid_(dari) || !tglValid_(sampai)) throw galat_('VALIDATION', 'Tanggal tidak valid.'); if (selisihHari_(dari, sampai) > 31) throw galat_('VALIDATION', 'Maksimal 32 hari sekali proses.');
    var n = tandaiAlpa_(dari, sampai); audit_(ctx, 'tandai_alpa', 'absensi', '', { dari: dari, sampai: sampai, jumlah: n }); return { ditandai: n };
  });
}

/* ===== Jadwal.gs ===== */
/* ============================================================================
   Jadwal.gs — Jadwal kerja (Pola_Kerja) + dashboard kehadiran sesuai jadwal.
   Tipe pola:
     • Tetap            : jam kerja sama setiap hari kerja (Reguler 08–17, Non Shift 08–17 / 07–17).
     • Rotasi_Mingguan  : bergantian per minggu (2 grup: pagi 08–17 ⇄ malam 20–05).
     • Rotasi_Harian    : bergilir per hari (3 grup: pagi 07–19 → malam 19–07 → OFF → pagi …).
   Siklus = daftar ID shift (atau OFF). Grup A/B/C menggeser posisi siklus. Shift yang jam pulangnya ≤ jam masuk
   dianggap melewati tengah malam; absen pulangnya tercatat pada tanggal mulai shift.
   Karyawan/PKL tanpa pola → perilaku lama (hari kerja di Pengaturan + shift masing-masing).
   ============================================================================ */
var TIPE_POLA = ['Tetap', 'Rotasi_Mingguan', 'Rotasi_Harian'];
var GRUP_JADWAL = ['A', 'B', 'C', 'D'];

function shiftLintas_(sf) { return !!sf && jamMenit_(sf.jam_pulang) <= jamMenit_(sf.jam_masuk); }
function labelShift_(sf) { return sf ? sf.nama + ' (' + sf.jam_masuk + '–' + sf.jam_pulang + ')' : ''; }
function siklusPola_(p) { return String(p && p.siklus || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); }
function idxGrup_(g, n) { var i = GRUP_JADWAL.indexOf(String(g || 'A').trim().toUpperCase()); if (i < 0) i = 0; return n ? i % n : i; }
function senin_(tgl) { var w = hariKe_(tgl); return tambahHari_(tgl, -((w + 6) % 7)); }
function mod_(a, n) { return ((a % n) + n) % n; }
function setHari_(s) { var o = {}; String(s || '').split(',').forEach(function (x) { x = String(x).trim(); if (x !== '') o[Number(x)] = 1; }); return o; }

/* Memo per eksekusi (dibangun ulang bila tabel/pengaturan berubah) */
var _JDW = null;
function jdwMemo_() {
  var dp = null; try { dp = muatTabel_('Pola_Kerja'); } catch (e) { dp = null; }       // spreadsheet lama belum di-upgrade → semua pakai jadwal bawaan
  var ds = muatTabel_('Jadwal_Shift'), hk = setting_('HARI_KERJA', '1,2,3,4,5'), lb = liburSet_();     // libur: tabel Hari_Libur + pengaturan lama
  if (_JDW && _JDW.dp === dp && _JDW.ds === ds && _JDW.np === (dp ? dp.rows.length : 0) && _JDW.ns === ds.rows.length && _JDW.hkS === hk && _JDW.lbS === lb) return _JDW;
  var pola = {}; if (dp) dp.rows.forEach(function (r) { if (!r.__kosong && r.id_pola) pola[r.id_pola] = r; });
  var shift = {}, pertama = null; ds.rows.forEach(function (r) { if (!r.__kosong && r.id_shift) { shift[r.id_shift] = r; pertama = pertama || r; } });
  _JDW = { dp: dp, ds: ds, np: dp ? dp.rows.length : 0, ns: ds.rows.length, hkS: hk, lbS: lb, pola: pola, shift: shift, pertama: pertama, hk: setHari_(hk), libur: lb, hkPola: {} };
  return _JDW;
}
var SHIFT_CADANGAN = { id_shift: '', nama: 'Shift Pagi', jam_masuk: '08:00', jam_pulang: '17:00', toleransi_menit: 10 };

/* Jadwal satu orang pada satu tanggal → { kerja, shift, shiftBawaan, pola, label, lintas, kode, grup } */
function jadwalPada_(row, tgl) {
  var M = jdwMemo_(), p = row && row.id_pola ? M.pola[row.id_pola] : null;
  var sfOrang = (row && row.id_shift && M.shift[row.id_shift]) || M.pertama || SHIFT_CADANGAN;
  if (!p || !bool_(p.aktif)) {
    var kerja0 = !!M.hk[hariKe_(tgl)] && !M.libur[tgl];
    return { kerja: kerja0, shift: kerja0 ? sfOrang : null, shiftBawaan: sfOrang, pola: null, label: kerja0 ? labelShift_(sfOrang) : namaLibur_(M, tgl), lintas: kerja0 && shiftLintas_(sfOrang), kode: kerja0 ? (sfOrang.id_shift || '') : 'LIBUR', grup: '' };
  }
  var sik = siklusPola_(p), n = sik.length || 1, g = idxGrup_(row.grup, n), harian = p.tipe === 'Rotasi_Harian', slot = 0;
  if (harian) slot = mod_(selisihHari_(tgl_(p.tgl_acuan) || tgl, tgl) - g, n);
  else if (p.tipe === 'Rotasi_Mingguan') slot = mod_(Math.floor(selisihHari_(senin_(tgl_(p.tgl_acuan) || tgl), senin_(tgl)) / 7) + g, n);
  var kode = String(sik[slot] || ''), off = kode.toUpperCase() === 'OFF';
  var ikutLibur = p.ikut_libur === '' || p.ikut_libur === undefined ? !harian : bool_(p.ikut_libur);
  var hkp = M.hkPola[p.id_pola] || (M.hkPola[p.id_pola] = String(p.hari_kerja || '').trim() ? setHari_(p.hari_kerja) : M.hk);
  var hariOk = harian ? true : !!hkp[hariKe_(tgl)]; if (ikutLibur && M.libur[tgl]) hariOk = false;
  var sf = off ? null : (M.shift[kode] || (!harian && p.tipe === 'Tetap' ? sfOrang : null));
  var kerja = hariOk && !!sf;
  return { kerja: kerja, shift: kerja ? sf : null, shiftBawaan: sf || sfOrang, pola: p, label: kerja ? labelShift_(sf) : (off ? 'OFF' : namaLibur_(M, tgl)), lintas: kerja && shiftLintas_(sf), kode: kerja ? kode : (off ? 'OFF' : 'LIBUR'), grup: sik.length > 1 ? GRUP_JADWAL[g] : '' };
}
function namaLibur_(M, tgl) { var x = M.libur[tgl]; return typeof x === 'string' ? 'Libur: ' + x : 'Libur'; }
function barisSubjek_(tipe, id) { return tipe === 'PKL' ? DB.get('Siswa_PKL', id) : DB.get('Karyawan', id); }
/* Hari kerja seseorang dalam rentang (dipakai cuti/izin, gaji, alpa). Tanpa pola = sama persis dengan hariKerja_() */
function hariKerjaSubjek_(tipe, id, a, b) {
  var row = barisSubjek_(tipe, id); if (!row || !row.id_pola) return hariKerja_(a, b);
  return daftarTanggal_(a, b).filter(function (d) { return jadwalPada_(row, d).kerja; });
}
/* Menit sejak jam mulai shift (positif = terlambat); lewatTengahMalam = absen terjadi setelah 00:00 untuk shift kemarin */
function menitSejakMulai_(sf, jam, lewatTengahMalam) { return jamMenit_(jam) + (lewatTengahMalam ? 1440 : 0) - jamMenit_(sf.jam_masuk); }

/* Tanggal kerja yang berlaku saat absen: shift malam kemarin yang belum selesai tetap dihitung tanggal kemarin */
function konteksAbsen_(sub) {
  var tgl = hariIni_(), kmrn = tambahHari_(tgl, -1), now = jamMenit_(jamSkrg_()), jk = jadwalPada_(sub.row, kmrn);
  if (jk.lintas) {
    var pulang = jamMenit_(jk.shift.jam_pulang), rk = absenHari_(sub.tipe, sub.id, kmrn);
    if (rk && rk.jam_masuk && !rk.jam_pulang && now < pulang + 240) return { tanggal: kmrn, j: jk, rec: rk, lewatMalam: true };   // pulang shift malam (sampai 4 jam setelah jadwal pulang)
    var jh = jadwalPada_(sub.row, tgl), mulaiHariIni = jh.kerja ? jamMenit_(jh.shift.jam_masuk) : 1440;
    if (!(rk && rk.jam_masuk) && now < pulang && now < mulaiHariIni - 60 && !(rk && /^(Cuti|Izin|Sakit)$/.test(rk.status))) return { tanggal: kmrn, j: jk, rec: rk, lewatMalam: true };   // masuk terlambat setelah tengah malam
  }
  return { tanggal: tgl, j: jadwalPada_(sub.row, tgl), rec: absenHari_(sub.tipe, sub.id, tgl), lewatMalam: false };
}
function jadwalMinggu_(row, mulai, n) { var out = []; for (var i = 0; i < n; i++) { var d = tambahHari_(mulai, i), j = jadwalPada_(row, d); out.push({ tanggal: d, kerja: j.kerja, label: j.kerja ? j.shift.nama : j.label, jam: j.kerja ? j.shift.jam_masuk + '–' + j.shift.jam_pulang : '', lintas: j.lintas }); } return out; }

/* ---------- Data awal pola (idempoten; dipanggil seedDefaults_) ---------- */
function seedJadwal_() {
  var adaPola = false; try { adaPola = DB.all('Pola_Kerja').length > 0; } catch (e) { return; }
  if (adaPola) return;
  var shift = function (nama, a, b, tol) { var x = DB.find('Jadwal_Shift', function (r) { return String(r.jam_masuk) === a && String(r.jam_pulang) === b; }); return (x || DB.tambah('Jadwal_Shift', { nama: nama, jam_masuk: a, jam_pulang: b, toleransi_menit: tol })).id_shift; };
  var s0817 = shift('Shift Pagi', '08:00', '17:00', 10), s0717 = shift('Non Shift 07–17', '07:00', '17:00', 10), s2005 = shift('Shift Malam 20–05', '20:00', '05:00', 10),
    s0719 = shift('Shift Pagi 07–19', '07:00', '19:00', 10), s1907 = shift('Shift Malam 19–07', '19:00', '07:00', 10), hi = hariIni_();
  [['Reguler 08–17', 'Tetap', s0817, '', true, 'Jam kantor reguler; hari kerja mengikuti Pengaturan.'],
   ['Non Shift 08–17', 'Tetap', s0817, '', true, 'Non shift 08.00–17.00. Atur hari kerjanya bila berbeda dari reguler.'],
   ['Non Shift 07–17', 'Tetap', s0717, '', true, 'Non shift 07.00–17.00.'],
   ['2 Grup Mingguan', 'Rotasi_Mingguan', s0817 + ',' + s2005, '', true, 'Grup A & B bergantian tiap minggu: pagi 08–17 ⇄ malam 20–05.'],
   ['3 Grup Harian', 'Rotasi_Harian', s0719 + ',' + s1907 + ',OFF', '0,1,2,3,4,5,6', false, 'Grup A/B/C bergilir: pagi 07–19 → malam 19–07 → OFF → pagi esok hari.']]
    .forEach(function (x) { DB.tambah('Pola_Kerja', { nama: x[0], tipe: x[1], siklus: x[2], hari_kerja: x[3], ikut_libur: x[4], tgl_acuan: x[1] === 'Rotasi_Mingguan' ? senin_(hi) : hi, keterangan: x[5], aktif: true }); });
}

/* ---------- Dashboard kehadiran sesuai jadwal (Beranda) ---------- */
var STATUS_DASH = ['Hadir', 'Terlambat', 'Izin', 'Sakit', 'Cuti', 'Tugas', 'Alpa', 'Belum Absen', 'Belum Mulai', 'Tanpa Catatan', 'Libur/OFF'];
function dashKehadiran_(ctx, p) {
  var hi = ctx.tgl, dari = tgl_(p.dari) || hi, sampai = tgl_(p.sampai) || dari, now = jamMenit_(jamSkrg_());
  if (!tglValid_(dari) || !tglValid_(sampai) || dari > sampai) throw galat_('VALIDATION', 'Rentang tanggal tidak valid.');
  if (selisihHari_(dari, sampai) > 61) throw galat_('VALIDATION', 'Rentang maksimal 62 hari.');
  var u = ctx.u, semua = adalahAdmin_(u) || adaPeran_(u, ['direksi']), izin = null;
  if (!semua) { izin = setDari_(tim_(u.id)); izin[u.id] = 1; }
  var subj = DB.where('Karyawan', function (k) { return bool_(k.aktif) && fiturOrang_(k).absensi && (!izin || izin[k.id_karyawan]); }).map(function (k) { return { tipe: 'Karyawan', id: k.id_karyawan, row: k, nama: k.nama, dep: k.departemen || '', mulai: tgl_(k.tgl_masuk), selesai: '' }; });
  if (p.pkl !== false && pklTerbuka_(u)) subj = subj.concat(DB.where('Siswa_PKL', function (s) { return bool_(s.aktif) && (!izin || izin[s.id_pembimbing]); }).map(function (s) { return { tipe: 'PKL', id: s.id_siswa, row: s, nama: s.nama, dep: 'PKL', mulai: tgl_(s.tgl_mulai), selesai: tgl_(s.tgl_selesai) }; }));
  if (p.departemen) subj = subj.filter(function (s) { return s.dep === p.departemen; });
  var abs = {}; DB.all('Absensi').forEach(function (r) { var t = tgl_(r.tanggal); if (t >= dari && t <= sampai) abs[r.tipe_subjek + '|' + r.id_subjek + '|' + t] = r; });
  var satu = dari === sampai, tanggal = daftarTanggal_(dari, sampai), kosong = function () { var o = { dijadwalkan: 0, luar_jadwal: 0 }; STATUS_DASH.forEach(function (s) { o[s] = 0; }); return o; };
  var total = kosong(), grup = {}, daftar = {}; STATUS_DASH.forEach(function (s) { daftar[s] = []; });
  subj.forEach(function (s) {
    var nmPola = s.row.id_pola && jdwMemo_().pola[s.row.id_pola] ? jdwMemo_().pola[s.row.id_pola].nama : 'Jadwal bawaan', g = grup[nmPola] = grup[nmPola] || Object.assign(kosong(), { nama: nmPola, orang: 0, shift: {} }); g.orang++;
    tanggal.forEach(function (d) {
      if ((s.mulai && d < s.mulai) || (s.selesai && d > s.selesai)) return;
      var j = jadwalPada_(s.row, d), r = abs[s.tipe + '|' + s.id + '|' + d], st;
      if (r && r.status) { st = r.status; if (!j.kerja && /^(Hadir|Terlambat)$/.test(st)) { g.luar_jadwal++; total.luar_jadwal++; } }
      else if (!j.kerja) st = 'Libur/OFF';
      else if (d < hi) st = 'Tanpa Catatan';
      else if (d > hi) st = 'Belum Mulai';
      else st = now < jamMenit_(j.shift.jam_masuk) ? 'Belum Mulai' : 'Belum Absen';
      if (STATUS_DASH.indexOf(st) < 0) st = 'Hadir';
      if (j.kerja) { g.dijadwalkan++; total.dijadwalkan++; }
      g[st]++; total[st]++;
      if (satu) {
        var lbl = j.kerja ? j.shift.nama : j.label; g.shift[lbl] = (g.shift[lbl] || 0) + 1;
        if (daftar[st].length < 300) daftar[st].push({ nama: s.nama, tipe: s.tipe, departemen: s.dep, jadwal: j.kerja ? labelShift_(j.shift) : j.label, grup: j.grup, pola: nmPola, jam_masuk: r ? r.jam_masuk || '' : '', jam_pulang: r ? r.jam_pulang || '' : '' });
      }
    });
  });
  var hadir = total.Hadir + total.Terlambat + total.Tugas;
  return { dari: dari, sampai: sampai, satu_hari: satu, hari_ini: dari === hi && satu, jam: jamSkrg_(), lingkup: semua ? 'semua' : 'tim', pkl: pklTerbuka_(u), status: STATUS_DASH, total: total, persen_hadir: total.dijadwalkan ? Math.round(hadir / total.dijadwalkan * 1000) / 10 : 0,
    grup: Object.keys(grup).map(function (k) { return grup[k]; }).sort(function (a, b) { return b.orang - a.orang; }), daftar: satu ? daftar : null };
}

function reg_Jadwal_() {
  crud_('pola', 'Pola_Kerja', { baca: ['admin'], wajib: ['nama', 'tipe'], urut: function (a, b) { return a.nama < b.nama ? -1 : 1; },
    validasi: function (ctx, d, ada) {
      normBool_(d, ['aktif', 'ikut_libur']);
      var tipe = d.tipe !== undefined ? d.tipe : (ada && ada.tipe); if (TIPE_POLA.indexOf(tipe) < 0) throw galat_('VALIDATION', 'Tipe pola: Tetap, Rotasi_Mingguan, atau Rotasi_Harian.', { tipe: 'Tidak valid' });
      var sik = d.siklus !== undefined ? siklusPola_(d) : siklusPola_(ada || {}), sf = peta_('Jadwal_Shift');
      sik.forEach(function (x, i) { if (x.toUpperCase() !== 'OFF' && !sf[x]) throw galat_('VALIDATION', 'Siklus ke-' + (i + 1) + ': shift "' + x + '" tidak ditemukan.', { siklus: 'Shift tidak dikenal' }); });
      if (!sik.filter(function (x) { return x.toUpperCase() !== 'OFF'; }).length) throw galat_('VALIDATION', 'Pilih minimal satu shift.', { siklus: 'Wajib diisi' });
      if (tipe === 'Tetap' && sik.length !== 1) throw galat_('VALIDATION', 'Pola tetap memakai tepat satu shift.', { siklus: 'Pilih satu shift' });
      if (tipe !== 'Tetap' && (sik.length < 2 || sik.length > 4)) throw galat_('VALIDATION', 'Pola rotasi memakai 2–4 langkah (shift atau OFF) = jumlah grup.', { siklus: '2–4 langkah' });
      if (d.siklus !== undefined) d.siklus = sik.map(function (x) { return x.toUpperCase() === 'OFF' ? 'OFF' : x; }).join(',');
      if (d.hari_kerja !== undefined && String(d.hari_kerja).trim() && !/^[0-6](,[0-6])*$/.test(String(d.hari_kerja).replace(/\s/g, ''))) throw galat_('VALIDATION', 'Hari kerja: angka 0–6 dipisah koma (0=Minggu).', { hari_kerja: 'Format salah' });
      if (d.hari_kerja !== undefined) d.hari_kerja = String(d.hari_kerja).replace(/\s/g, '');
      if (d.tgl_acuan !== undefined && d.tgl_acuan !== '' && !tglValid_(d.tgl_acuan)) throw galat_('VALIDATION', 'Tanggal acuan harus yyyy-MM-dd.', { tgl_acuan: 'Format salah' });
      if (!ada) { if (d.aktif === undefined) d.aktif = true; if (!d.tgl_acuan) d.tgl_acuan = tipe === 'Rotasi_Mingguan' ? senin_(ctx.tgl) : ctx.tgl; if (d.ikut_libur === undefined) d.ikut_libur = tipe !== 'Rotasi_Harian'; }
    },
    perkaya: function (x) { var sf = peta_('Jadwal_Shift'); x.jumlah_grup = x.tipe === 'Tetap' ? 1 : siklusPola_(x).length; x.langkah = siklusPola_(x).map(function (k) { return k === 'OFF' ? { kode: 'OFF', label: 'OFF' } : { kode: k, label: sf[k] ? labelShift_(sf[k]) : k + ' (hilang)' }; }); x.dipakai = DB.where('Karyawan', function (r) { return r.id_pola === x.id_pola && bool_(r.aktif); }).length + DB.where('Siswa_PKL', function (r) { return r.id_pola === x.id_pola && bool_(r.aktif); }).length; },
    bolehHapus: function (ctx, r) { adaDipakai_('Karyawan', 'id_pola', r.id_pola, 'Pola masih dipakai karyawan. Pindahkan dulu atau nonaktifkan.'); adaDipakai_('Siswa_PKL', 'id_pola', r.id_pola, 'Pola masih dipakai siswa PKL.'); } });
  /* Pratinjau rotasi: jadwal tiap grup untuk n hari ke depan (tanpa menyimpan) */
  defA_('jadwal.pratinjau', { roles: ['admin'] }, function (ctx, p) {
    wajib_(p, ['id_pola']); var pl = DB.get('Pola_Kerja', p.id_pola); if (!pl) throw galat_('NOT_FOUND', 'Pola tidak ditemukan.');
    var mulai = tgl_(p.dari) || ctx.tgl, n = Math.min(28, Math.max(7, num_(p.hari) || 14)), jg = pl.tipe === 'Tetap' ? 1 : siklusPola_(pl).length;
    return { pola: bersihRow_(pl), grup: GRUP_JADWAL.slice(0, jg).map(function (g) { return { grup: g, hari: jadwalMinggu_({ id_pola: pl.id_pola, grup: g }, mulai, n) }; }) };
  });
  defA_('dash.kehadiran', { roles: ['admin', 'approver', 'direksi'], cache: true }, function (ctx, p) { return dashKehadiran_(ctx, p); });
  /* v1.2.2: jadwal kerja minggu berjalan (Senin–Minggu) untuk beranda — milik sendiri (karyawan/PKL) + semua karyawan aktif (khusus Admin HR) */
  defA_('jadwal.minggu', { cache: true }, function (ctx, p) { return jadwalMingguIni_(ctx); });
}
var STATUS_JADWAL = { Cuti: 1, Izin: 1, Sakit: 1, Tugas: 1 };      // pengajuan disetujui menimpa jadwal di tampilan
function jadwalMingguIni_(ctx) {
  var M = jdwMemo_(), mulai = senin_(ctx.tgl), hari = [], sf = {}, i;
  for (i = 0; i < 7; i++) { var d = tambahHari_(mulai, i), lb = M.libur[d]; hari.push({ tanggal: d, libur: lb ? (typeof lb === 'string' ? lb : 'Libur') : '' }); }
  var sampai = hari[6].tanggal, ket = {};
  DB.all('Absensi').forEach(function (r) { var t = tgl_(r.tanggal); if (t >= mulai && t <= sampai && STATUS_JADWAL[r.status]) ket[r.tipe_subjek + '|' + r.id_subjek + '|' + t] = r.status; });
  function sel(row, tipe, id) {            // kode per hari: id shift | 'OFF' | 'LIBUR' | '#Cuti' (status pengajuan)
    return hari.map(function (h) {
      var st = ket[tipe + '|' + id + '|' + h.tanggal]; if (st) return '#' + st;
      var j = jadwalPada_(row, h.tanggal); if (!j.kerja) return j.kode === 'OFF' ? 'OFF' : 'LIBUR';
      var k = j.shift.id_shift || '_'; if (!sf[k]) sf[k] = { nama: j.shift.nama, jam: j.shift.jam_masuk + '–' + j.shift.jam_pulang, lintas: !!j.lintas }; return k;
    });
  }
  var sub = subjekAbsen_(ctx.u), saya = null;
  if (sub) { var pl0 = sub.row.id_pola ? M.pola[sub.row.id_pola] : null; saya = { kode: sel(sub.row, sub.tipe, sub.id), pola: pl0 && bool_(pl0.aktif) ? pl0.nama : '', grup: pl0 && bool_(pl0.aktif) && pl0.tipe !== 'Tetap' ? String(sub.row.grup || 'A') : '' }; }
  var semua = null, ringkas = null;
  if (adaPeran_(ctx.u, ['admin'])) {
    ringkas = hari.map(function () { return { masuk: 0, off: 0, izin: 0 }; });
    semua = DB.where('Karyawan', function (r) { return bool_(r.aktif); }).sort(function (a, b) { return String(a.nama) < String(b.nama) ? -1 : 1; }).map(function (r) {
      var pl = r.id_pola ? M.pola[r.id_pola] : null, kd = sel(r, 'Karyawan', r.id_karyawan);
      kd.forEach(function (k, x) { if (k.charAt(0) === '#') ringkas[x].izin++; else if (k === 'OFF' || k === 'LIBUR') ringkas[x].off++; else ringkas[x].masuk++; });
      return { id: r.id_karyawan, nama: r.nama, jabatan: r.jabatan || '', departemen: r.departemen || '', pola: pl && bool_(pl.aktif) ? pl.nama : '', grup: pl && bool_(pl.aktif) && pl.tipe !== 'Tetap' ? String(r.grup || 'A') : '', kode: kd };
    });
  }
  return { mulai: mulai, sampai: sampai, hari: hari, shift: sf, saya: saya, semua: semua, ringkas: ringkas };
}

/* ===== Notif.gs ===== */
/* ============================================================================
   Notif.gs — Notifikasi WhatsApp (Fonnte) + Email (MailApp) lewat ANTREAN non-blocking, template yang bisa diedit,
   saklar dua lapis (kanal + matriks kejadian), notifikasi dalam aplikasi, blast ber-batch, CRM kontak (opt-out).
   Transaksi pengguna hanya menulis baris antrean; pengiriman dilakukan pemicu 1 menit (di luar lock).
   Token Fonnte hanya di Script Properties (FONNTE_TOKEN).
   ============================================================================ */
var _SENYAP = false;      // true saat seed/uji: tidak mengantrekan apa pun
function hp08_(v) { var s = String(v || '').replace(/[^\d+]/g, ''); if (s.indexOf('+62') === 0) s = '0' + s.slice(3); else if (s.indexOf('62') === 0) s = '0' + s.slice(2); else if (s && s[0] !== '0') s = '0' + s; return s; }
function hp62_(v) { return '62' + hp08_(v).slice(1); }
function hpValid_(v) { return /^08\d{8,12}$/.test(hp08_(v)); }
function emailValid_(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || '').trim()); }
function waAktif_() { return setting_('NOTIF_WA_AKTIF') === 'on' && !!prop_('FONNTE_TOKEN'); }
function emailAktif_() { return setting_('NOTIF_EMAIL_AKTIF') === 'on'; }
function matriksNotif_() {
  var m = {}; Object.keys(NOTIF_EVENTS).forEach(function (k) { m[k] = { wa: NOTIF_EVENTS[k].wa, email: NOTIF_EVENTS[k].email, label: NOTIF_EVENTS[k].label }; });
  try { var o = JSON.parse(setting_('NOTIF_MATRIKS') || '{}'); Object.keys(o).forEach(function (k) { if (m[k]) { if (o[k].wa !== undefined) m[k].wa = !!o[k].wa; if (o[k].email !== undefined) m[k].email = !!o[k].email; } }); } catch (e) { }
  return m;
}
function appUrl_() { return String(setting_('APP_URL') || '').replace(/\/+$/, ''); }
function penerimaDari_(id) {
  var k = DB.get('Karyawan', id); if (k) return { id: id, nama: k.nama, hp: k.no_hp, email: k.email };
  var s = DB.get('Siswa_PKL', id); return s ? { id: id, nama: s.nama, hp: s.no_hp, email: s.email } : null;
}
function penerimaPeran_(peran) { return DB.where('Karyawan', function (r) { return bool_(r.aktif) && rolesDari_(r, 'K').indexOf(peran) >= 0; }).map(function (r) { return { id: r.id_karyawan, nama: r.nama, hp: r.no_hp, email: r.email }; }); }

/* daftar: [{penerima:{nama,hp,email}, vars:{}, refId, rahasia, prioritas}] */
function kirimNotifBatch_(event, daftar, paksa) {
  if (_SENYAP) return 0;
  try {
    var waOn = waAktif_(), emOn = emailAktif_(); if (!waOn && !emOn) return 0;
    var m = paksa ? { wa: paksa.wa, email: paksa.email } : matriksNotif_()[event], ev = NOTIF_EVENTS[event]; if (!m || (!m.wa && !m.email)) return 0;
    var tpl = DB.find('Template_Email', function (r) { return r.kejadian === event && bool_(r.aktif); });
    var dasar = { institusi: setting_('NAMA_PERUSAHAAN'), link: appUrl_() || '', masa_berlaku: setting_('TOKEN_APPROVAL_JAM') }, n = 0, now = sekarang_();
    daftar.forEach(function (d) {
      var p = d.penerima || {}, v = Object.assign({}, dasar, { nama: p.nama || 'Bapak/Ibu' }, d.vars || {}), pri = d.prioritas || 2, rhs = d.rahasia ? 1 : 0;
      if (waOn && m.wa && hpValid_(p.hp)) { DB.tambah('Antrian_Notif', { kanal: 'WA', tujuan: hp62_(p.hp), nama_penerima: p.nama, subjek: '', pesan: isiTemplate_(tpl && tpl.pesan_wa ? tpl.pesan_wa : ev.pesan, v), event: event, ref_id: d.refId || '', prioritas: pri, rahasia: rhs, status: 'Antri', percobaan: 0, dibuat_pada: now }); n++; }
      if (emOn && m.email && emailValid_(p.email)) {
        var esc = {}; Object.keys(v).forEach(function (k) { esc[k] = k === 'tombol' ? v[k] : esc_(v[k]); });
        var isi = isiTemplate_(tpl && tpl.isi_html ? tpl.isi_html : (EMAIL_BAWAAN[event] || '<p>' + esc_(isiTemplate_(ev.pesan, v)).replace(/\n/g, '<br>') + '</p>'), esc);
        DB.tambah('Antrian_Notif', { kanal: 'EMAIL', tujuan: String(p.email).trim(), nama_penerima: p.nama, subjek: isiTemplate_(tpl && tpl.subjek ? tpl.subjek : ev.subjek, v), pesan: bungkusEmail_(isi), event: event, ref_id: d.refId || '', prioritas: pri, rahasia: rhs, status: 'Antri', percobaan: 0, dibuat_pada: now }); n++;
      }
    });
    if (n) setProp_('ANTRIAN_ADA', '1');                         // perbaikan: tandai antrean berisi agar pemicuMenit/notif.kuras memprosesnya
    _NQ += n; return n;
  } catch (e) { console.error('kirimNotif_ galat: ' + e.message); return 0; }
}
function bungkusEmail_(isi) {
  return '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;border:3px solid #111;border-radius:12px;overflow:hidden"><div style="background:#FFD93B;padding:14px 18px;font-weight:800;font-size:20px;border-bottom:3px solid #111">' + esc_(setting_('NAMA_PERUSAHAAN')) + ' · HRMini</div><div style="padding:18px;font-size:14px;line-height:1.55;color:#111">' + isi + '</div></div>';
}
function tombolEmail_(token) {
  var u = appUrl_(); if (!u) return '<p><i>Buka aplikasi HRMini untuk menyetujui.</i></p>';
  var s = 'display:inline-block;padding:11px 20px;border:3px solid #111;border-radius:10px;font-weight:700;text-decoration:none;color:#111;margin-right:8px';
  return '<a href="' + u + '/#/aksi?t=' + token + '&k=setuju" style="' + s + ';background:#2BC55E">Setujui</a><a href="' + u + '/#/aksi?t=' + token + '&k=tolak" style="' + s + ';background:#FF4B3E">Tolak</a>';
}

/* ---------- Pemroses antrean: pilih (lock) → kirim (tanpa lock) → catat (lock) ---------- */
function prosesAntrian_(opsi) {
  opsi = opsi || {}; pasangEnv_(); var batas = opsi.batas || 25, terpilih = [];
  kunci_(function () {
    var now = Date.now(), semua = DB.all('Antrian_Notif');
    semua.forEach(function (r) { if (r.status === 'Mengirim' && now - new Date(String(r.dikirim_pada).replace(' ', 'T') + '+07:00').getTime() > 600000) DB.update('Antrian_Notif', r.id, { status: 'Antri' }); });
    var antri = semua.filter(function (r) { return r.status === 'Antri'; }).sort(function (a, b) { return num_(a.prioritas) - num_(b.prioritas) || (a.dibuat_pada < b.dibuat_pada ? -1 : 1); });
    var kuota = 100; try { kuota = MailApp.getRemainingDailyQuota(); } catch (e) { }
    var em = 0, wa = 0;
    antri.forEach(function (r) {
      if (terpilih.length >= batas) return;
      if (r.kanal === 'EMAIL') { if (em >= kuota) return; em++; } else { if (wa >= 15) return; wa++; }
      terpilih.push(r); DB.update('Antrian_Notif', r.id, { status: 'Mengirim', dikirim_pada: sekarang_() });
    });
    return terpilih.length;
  });
  if (!terpilih.length) return { terkirim: 0, gagal: 0 };
  var hasil = [], token = prop_('FONNTE_TOKEN');
  terpilih.forEach(function (r) {
    try {
      if (r.kanal === 'EMAIL') MailApp.sendEmail({ to: r.tujuan, subject: r.subjek, htmlBody: r.pesan, name: setting_('EMAIL_PENGIRIM_NAMA', 'HRMini') });
      else {
        if (!token) throw new Error('FONNTE_TOKEN belum diisi');
        var res = UrlFetchApp.fetch('https://api.fonnte.com/send', { method: 'post', headers: { Authorization: token }, payload: { target: r.tujuan, message: r.pesan, countryCode: '62' }, muteHttpExceptions: true });
        var j = {}; try { j = JSON.parse(res.getContentText()); } catch (e) { }
        if (res.getResponseCode() !== 200 || j.status === false) throw new Error('Fonnte: ' + (j.reason || res.getResponseCode()));
        if (terpilih.length > 1) Utilities.sleep(1200);
      }
      hasil.push({ id: r.id, ok: true, rahasia: num_(r.rahasia) });
    } catch (e) { hasil.push({ id: r.id, ok: false, galat: String(e.message).slice(0, 200), percobaan: num_(r.percobaan) + 1 }); }
  });
  var ok = 0, gagal = 0;
  kunci_(function () {
    hasil.forEach(function (h) {
      if (h.ok) { ok++; DB.update('Antrian_Notif', h.id, { status: 'Terkirim', dikirim_pada: sekarang_(), respon: 'OK', pesan: h.rahasia ? '[disembunyikan setelah terkirim]' : DB.get('Antrian_Notif', h.id).pesan }); }
      else { gagal++; DB.update('Antrian_Notif', h.id, { status: h.percobaan >= 3 ? 'Gagal' : 'Antri', percobaan: h.percobaan, respon: h.galat }); }
    });
    var adaSisa = DB.all('Antrian_Notif').some(function (r) { return r.status === 'Antri'; }); setProp_('ANTRIAN_ADA', adaSisa ? '1' : '0');
  });
  return { terkirim: ok, gagal: gagal };
}
function pemicuMenit() { try { if (prop_('ANTRIAN_ADA', '1') === '1') prosesAntrian_({}); } catch (e) { console.error('pemicuMenit: ' + e.message); } if (setting_('KEEP_WARM') !== 'off') hangatkan_('tick'); }

/* ---------- Notifikasi dalam aplikasi (dihitung, tanpa tabel) ---------- */
function pengumumanUntuk_(u, tgl) {
  var me = meRow_(u) || {}, dep = me.departemen || '', lok = me.id_lokasi || '', admin = adalahAdmin_(u);
  return DB.all('Pengumuman').filter(function (g) {
    if (admin) return true;
    if (g.tgl_mulai && tgl_(g.tgl_mulai) > tgl) return false; if (g.tgl_selesai && tgl_(g.tgl_selesai) < tgl) return false;
    var v = String(g.target_nilai || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    switch (g.target) { case 'Lokasi': return v.indexOf(lok) >= 0; case 'Departemen': return v.indexOf(dep) >= 0; case 'Orang': return v.indexOf(u.id) >= 0 || g.dibuat_oleh === u.id; case 'Peran': return v.some(function (x) { return u.roles.indexOf(x) >= 0; }); default: return true; }
  });
}
function notifInapp_(u) {
  var tgl = hariIni_(), out = [];
  if (u.jenis !== 'P' && u.jenis !== 'D') menungguSaya_(u).forEach(function (x) { out.push({ tipe: 'persetujuan', judul: 'Menunggu persetujuan Anda', teks: x.pemohon + ' · ' + JENIS[x.png.jenis].label, tujuan: 'pengajuan', ref: x.png.id_pengajuan }); });
  if (u.jenis === 'K' || u.jenis === 'P') DB.where('Pengajuan', function (r) { return r.pemohon_id === u.id && r.status === 'Dikembalikan'; }).forEach(function (r) { out.push({ tipe: 'kembali', judul: 'Pengajuan dikembalikan', teks: JENIS[r.jenis].label + ' · ' + tglIndo_(r.tgl_mulai), tujuan: 'pengajuan', ref: r.id_pengajuan }); });
  var batas = tambahHari_(tgl, -3);
  pengumumanUntuk_(u, tgl).forEach(function (g) { if (tgl_(g.dibuat_pada) >= batas) out.push({ tipe: 'pengumuman', judul: 'Pengumuman baru', teks: g.judul, tujuan: 'pengumuman', ref: g.id_pengumuman }); });
  if (adalahAdmin_(u)) { var k = kontrakMendekati_(num_(setting_('KONTRAK_PENGINGAT_HARI', '30'))); if (k.length) out.push({ tipe: 'kontrak', judul: k.length + ' kontrak/dokumen segera berakhir', teks: k.slice(0, 2).map(function (x) { return x.nama; }).join(', '), tujuan: 'karyawan', ref: '' }); }
  return out;
}

/* ---------- CRM kontak ---------- */
function sinkronKontak_() {
  var ada = {}; DB.all('CRM_Kontak').forEach(function (r) { ada[r.sumber + '|' + r.ref_id] = r; }); var tambah = 0, ubah = 0;
  function up(sumber, ref, nama, email, hp, segmen) {
    var k = ada[sumber + '|' + ref], wa = hp ? hp08_(hp) : '';
    if (!k) { DB.tambah('CRM_Kontak', { nama: nama, email: email, no_wa: wa, segmen: segmen, sumber: sumber, ref_id: ref, tag: '', status_wa: '', opt_out: false, jumlah_pesan: 0 }); tambah++; }
    else if (k.nama !== nama || k.email !== email || String(k.no_wa) !== wa || k.segmen !== segmen) { DB.ubah('CRM_Kontak', k.id, { nama: nama, email: email, no_wa: wa, segmen: segmen }); ubah++; }
  }
  DB.all('Karyawan').forEach(function (r) { up('karyawan', r.id_karyawan, r.nama, r.email, r.no_hp, r.departemen || 'Karyawan'); });
  DB.all('Siswa_PKL').forEach(function (r) { up('pkl', r.id_siswa, r.nama, r.email, r.no_hp, 'PKL'); });
  DB.all('Pelamar').forEach(function (r) { up('pelamar', r.id_pelamar, r.nama, r.email, r.kontak, 'Pelamar'); });
  return { ditambah: tambah, diubah: ubah };
}

function reg_Notif_() {
  defA_('notif.inapp', { cache: true }, function (ctx) { return notifInapp_(ctx.u); });
  defA_('notif.kuras', {}, function (ctx) {                      // dipanggil klien (diam) saat respons membawa nq; dibatasi 1x/8 dtk
    var c = CacheService.getScriptCache(); if (c.get('kuras')) return { lewati: true }; c.put('kuras', '1', 8);
    if (prop_('ANTRIAN_ADA', '1') !== '1') return { lewati: true }; return prosesAntrian_({ batas: 10 });
  });
  defA_('notif.setelan', { roles: ['admin'] }, function () {
    var m = matriksNotif_(), tpl = peta_('Template_Email', 'kejadian'), j = { antri: 0, terkirim: 0, gagal: 0 }; DB.all('Antrian_Notif').forEach(function (r) { var k = r.status === 'Antri' || r.status === 'Mengirim' ? 'antri' : r.status === 'Terkirim' ? 'terkirim' : 'gagal'; j[k]++; });
    return { wa_aktif: setting_('NOTIF_WA_AKTIF') === 'on', email_aktif: setting_('NOTIF_EMAIL_AKTIF') === 'on', fonnte_ada: !!prop_('FONNTE_TOKEN'), matriks: Object.keys(m).map(function (k) { return { kejadian: k, label: m[k].label, wa: m[k].wa, email: m[k].email, template: !!tpl[k] }; }), antrean: j, email_kuota: (function () { try { return MailApp.getRemainingDailyQuota(); } catch (e) { return null; } })() };
  });
  defA_('notif.matriks_simpan', { roles: ['admin'], tulis: true }, function (ctx, p) {
    var m = p.matriks || {}, o = {}; Object.keys(m).forEach(function (k) { if (NOTIF_EVENTS[k]) o[k] = { wa: !!m[k].wa, email: !!m[k].email }; });
    setSetting_('NOTIF_MATRIKS', JSON.stringify(o)); audit_(ctx, 'ubah', 'notif_matriks', '', o); return { ok: true };
  });
  defA_('notif.antrian', { roles: ['admin'] }, function () { return DB.all('Antrian_Notif').slice(-120).reverse().map(function (r) { return { id: r.id, kanal: r.kanal, tujuan: r.kanal === 'WA' ? String(r.tujuan).slice(0, 5) + '•••' + String(r.tujuan).slice(-3) : r.tujuan, penerima: r.nama_penerima, event: r.event, status: r.status, percobaan: r.percobaan, respon: r.respon, waktu: r.dibuat_pada }; }); });
  defA_('notif.uji', { roles: ['admin'], tulis: true }, function (ctx, p) {
    wajib_(p, ['kanal', 'tujuan']); var me = meRow_(ctx.u) || {};
    if (p.kanal === 'WA') { if (!prop_('FONNTE_TOKEN')) throw galat_('VALIDATION', 'Isi token Fonnte dulu di Keamanan.'); if (!hpValid_(p.tujuan)) throw galat_('VALIDATION', 'Nomor WA tidak valid (08xxxxxxxxxx).', { tujuan: 'Tidak valid' }); DB.tambah('Antrian_Notif', { kanal: 'WA', tujuan: hp62_(p.tujuan), nama_penerima: 'Uji', pesan: 'Uji kirim dari HRMini ✅', event: 'UJI', prioritas: 1, rahasia: 0, status: 'Antri', percobaan: 0, dibuat_pada: sekarang_() }); }
    else { if (!emailValid_(p.tujuan)) throw galat_('VALIDATION', 'Email tidak valid.', { tujuan: 'Tidak valid' }); DB.tambah('Antrian_Notif', { kanal: 'EMAIL', tujuan: p.tujuan, nama_penerima: 'Uji', subjek: 'Uji kirim HRMini', pesan: bungkusEmail_('<p>Halo' + (me.nama ? ' ' + esc_(me.nama) : '') + ', ini email uji dari HRMini.</p>'), event: 'UJI', prioritas: 1, rahasia: 0, status: 'Antri', percobaan: 0, dibuat_pada: sekarang_() }); }
    setProp_('ANTRIAN_ADA', '1'); _NQ++; return { ok: true };
  });
  defA_('crm.sinkron', { roles: ['admin'], tulis: true }, function (ctx) { var r = sinkronKontak_(); audit_(ctx, 'sinkron', 'crm', '', r); return r; });
  defA_('crm.list', { roles: ['admin'], cache: true }, function () { return DB.all('CRM_Kontak').map(bersihRow_); });
  defA_('crm.simpan', { roles: ['admin'], tulis: true }, function (ctx, p) {
    wajib_(p, ['id']); var r = DB.get('CRM_Kontak', p.id); if (!r) throw galat_('NOT_FOUND', 'Kontak tidak ditemukan.');
    var d = {}; if (p.tag !== undefined) d.tag = String(p.tag).slice(0, 80); if (p.catatan !== undefined) d.catatan = String(p.catatan).slice(0, 300); if (p.opt_out !== undefined) d.opt_out = bool_(p.opt_out);
    DB.ubah('CRM_Kontak', p.id, d); audit_(ctx, 'ubah', 'crm', p.id, d); return { ok: true };
  });
  defA_('blast.kirim', { roles: ['admin'], tulis: true }, function (ctx, p) {
    wajib_(p, ['judul', 'pesan']); var kanal = p.kanal || ['WA', 'EMAIL']; if (String(p.pesan).length > 1000) throw galat_('VALIDATION', 'Pesan maksimal 1000 karakter.', { pesan: 'Terlalu panjang' });
    sinkronKontak_(); var t = p.target || { tipe: 'Semua' }, v = String(t.nilai || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    var kar = peta_('Karyawan');
    var daftar = DB.all('CRM_Kontak').filter(function (k) {
      if (bool_(k.opt_out)) return false;
      if (t.tipe === 'Departemen') return v.indexOf(k.segmen) >= 0; if (t.tipe === 'Lokasi') return k.sumber === 'karyawan' && kar[k.ref_id] && v.indexOf(kar[k.ref_id].id_lokasi) >= 0;
      if (t.tipe === 'Segmen') return v.indexOf(k.segmen) >= 0; return k.sumber !== 'pelamar';
    });
    if (daftar.length > 300) throw galat_('VALIDATION', 'Maksimal 300 penerima per blast (' + daftar.length + ' dipilih). Persempit sasaran.');
    var wa = kanal.indexOf('WA') >= 0, em = kanal.indexOf('EMAIL') >= 0, bid = 'BL' + Date.now().toString(36);
    if (!wa && !em) throw galat_('VALIDATION', 'Pilih minimal satu kanal.');
    var n = 0, items = daftar.map(function (k) { return { penerima: { nama: k.nama, hp: wa ? k.no_wa : '', email: em ? k.email : '' }, vars: { subjek: p.judul, pesan: p.pesan }, refId: bid, prioritas: 3 }; });
    if (wa && !waAktif_()) throw galat_('VALIDATION', 'WhatsApp belum aktif (token/saklar).'); if (em && !emailAktif_()) throw galat_('VALIDATION', 'Email belum aktif.');
    n = kirimNotifBatch_('BLAST', items, { wa: wa, email: em });
    daftar.forEach(function (k) { DB.ubah('CRM_Kontak', k.id, { jumlah_pesan: num_(k.jumlah_pesan) + 1, terakhir_dihubungi: ctx.tgl }); });
    setProp_('ANTRIAN_ADA', '1'); audit_(ctx, 'blast', 'crm', bid, { judul: p.judul, penerima: daftar.length, antrean: n }); return { penerima: daftar.length, diantrekan: n, blast_id: bid };
  });
}

/* ===== Pengajuan.gs ===== */
/* ============================================================================
   Pengajuan.gs — Cuti, Izin, Lembur (kolektif), Tugas Dalam/Luar Kota (kolektif), Pinjaman, Reimbursement.
   Persetujuan berjenjang 1–4 level (aplikasi atau email token sekali pakai), setuju sebagian, rollback, efek otomatis
   (saldo cuti, sinkron absensi, jadwal cicilan). Catatan: kolom `tenor` pada Cuti/Izin menyimpan jumlah hari kerja.
   v1.2: Surat tugas (pemberi tugas, 1 peserta utama + pengikut lintas departemen, pos anggaran, rincian estimasi biaya),
   Permintaan Karyawan (atasan/Admin HR → berjenjang → draf lowongan), sakelar pinjaman/reimbursement per karyawan.
   ============================================================================ */
var STATUS_PNG = ['Menunggu', 'Disetujui', 'Ditolak', 'Dikembalikan', 'Dibatalkan'];
function alurJenis_(jenis) {
  var l = DB.where('Alur_Approval', function (r) { return r.jenis_pengajuan === jenis && bool_(r.aktif); }).sort(function (a, b) { return num_(a.level) - num_(b.level); });
  if (!l.length) l = [{ tipe_approver: 'Atasan_Langsung', approver_id: '' }, { tipe_approver: 'Role', approver_id: 'admin' }];
  return l.slice(0, 4);
}
function resolusi_(l, pemohonId) {
  if (l.tipe_approver === 'Orang') return l.approver_id;
  if (l.tipe_approver === 'Role') return 'role:' + l.approver_id;
  var k = DB.get('Karyawan', pemohonId); if (k) return k.id_atasan && DB.get('Karyawan', k.id_atasan) ? k.id_atasan : 'role:admin';
  var s = DB.get('Siswa_PKL', pemohonId); return s && s.id_pembimbing && DB.get('Karyawan', s.id_pembimbing) ? s.id_pembimbing : 'role:admin';   // PKL: atasan langsung = pembimbing
}
var BIAYA_TUGAS = [['uang_saku', 'Uang saku'], ['transport', 'Transportasi & BBM'], ['hotel', 'Hotel / penginapan'], ['jamuan', 'Jamuan pelanggan'], ['lain', 'Lain-lain']];
var ALASAN_PERMINTAAN = ['Penggantian', 'Penambahan', 'Proyek baru'], STATUS_KERJA_PK = ['Tetap', 'Kontrak', 'Harian', 'Magang'];
function detailPng_(png) { try { return png && png.detail ? JSON.parse(png.detail) : {}; } catch (e) { return {}; } }
function biayaTugas_(b, f) {
  var o = { lain_ket: String((b && b.lain_ket) || '').trim().slice(0, 120) }, total = 0;
  BIAYA_TUGAS.forEach(function (x) { var n = Math.round(num_(b && b[x[0]])); if (n < 0 || n > 1e10) f[x[0]] = 'Nominal tidak valid.'; o[x[0]] = Math.max(0, n); total += o[x[0]]; });
  if (o.lain && !o.lain_ket) f.lain_ket = 'Jelaskan biaya lain-lain.';
  o.total = total; return o;
}
function orangPng_(id) { return DB.get('Karyawan', id) || DB.get('Siswa_PKL', id) || null; }
function jenisPkl_(j) { return !!(JENIS[j] && JENIS[j].pkl); }
function tipePemohon_(id) { return DB.get('Siswa_PKL', id) && !DB.get('Karyawan', id) ? 'PKL' : 'Karyawan'; }
function namaApprover_(a) { if (String(a).indexOf('role:') === 0) return PERAN[a.slice(5)] || a.slice(5); var k = DB.get('Karyawan', a); return k ? k.nama : a; }
function cocokApprover_(u, step, png) {
  if (png && png.pemohon_id === u.id) return false;
  var a = String(step.approver_id); if (a.indexOf('role:') === 0) return u.roles.indexOf(a.slice(5)) >= 0 && u.jenis !== 'P'; return a === u.id;
}
function stepsPng_(id) { return DB.where('Approval_Steps', function (s) { return s.id_pengajuan === id; }); }
function stepAktif_(png) { var l = stepsPng_(png.id_pengajuan).filter(function (s) { return num_(s.level) === num_(png.level_aktif) && s.keputusan === 'Menunggu'; }); return l.length ? l[l.length - 1] : null; }
function menungguSaya_(u) {
  var out = [], png = peta_('Pengajuan'), peg = peta_('Karyawan');
  DB.all('Approval_Steps').forEach(function (s) {
    if (s.keputusan !== 'Menunggu') return; var p = png[s.id_pengajuan];
    if (!p || p.status !== 'Menunggu' || num_(s.level) !== num_(p.level_aktif) || !cocokApprover_(u, s, p)) return;
    var o = peg[p.pemohon_id] || DB.get('Siswa_PKL', p.pemohon_id); out.push({ png: p, step: s, pemohon: o ? o.nama : p.pemohon_id });
  });
  return out;
}
function teksTanggal_(png) { var a = tgl_(png.tgl_mulai), b = tgl_(png.tgl_selesai); return !b || a === b ? tglIndo_(a) : tglIndo_(a) + ' – ' + tglIndo_(b); }
function varsPng_(png, extra) { var k = orangPng_(png.pemohon_id) || {}; return Object.assign({ jenis: JENIS[png.jenis].label, nama_pemohon: k.nama || png.pemohon_id, tanggal: teksTanggal_(png), alasan: png.alasan || png.tujuan || '-', catatan: '' }, extra || {}); }
function expiryToken_() { return fmt_(new Date(Date.now() + Math.max(1, num_(setting_('TOKEN_APPROVAL_JAM', '72'))) * 3600e3), 'yyyy-MM-dd HH:mm:ss'); }

function aktifkanStep_(png, step) {
  var token = acak_(32); DB.ubah('Approval_Steps', step.id_step, { token_hash: sha256hex_(token), token_kedaluwarsa: expiryToken_(), token_terpakai: false });
  var a = String(step.approver_id), penerima = a.indexOf('role:') === 0 ? penerimaPeran_(a.slice(5)) : [penerimaDari_(a)];
  var v = varsPng_(png, { tombol: tombolEmail_(token) });
  kirimNotifBatch_('PENGAJUAN_BARU', penerima.filter(function (x) { return x && x.id !== png.pemohon_id; }).map(function (x) { return { penerima: x, vars: v, refId: png.id_pengajuan, rahasia: true, prioritas: 1 }; }));
}
function notifPemohon_(event, png, catatan) {
  var p = penerimaDari_(png.pemohon_id); if (p) kirimNotifBatch_(event, [{ penerima: p, vars: varsPng_(png, { catatan: catatan || '' }), refId: png.id_pengajuan, prioritas: 1 }]);
}
function anggotaPng_(png) { return DB.where('Pengajuan_Anggota', function (a) { return a.id_pengajuan === png.id_pengajuan; }); }
function anggotaAktif_(png) { var l = anggotaPng_(png).filter(function (a) { return a.status_anggota !== 'Dikecualikan'; }); return l.length ? l.map(function (a) { return a.id_karyawan; }) : [png.pemohon_id]; }
function periodeBerikut_(tgl) { var y = +tgl.slice(0, 4), m = +tgl.slice(5, 7); m++; if (m > 12) { m = 1; y++; } return y + '-' + p2_(m); }
function tambahBulan_(per, n) { var y = +per.slice(0, 4), m = +per.slice(5, 7) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + p2_(m + 1); }
function buatJadwalPinjaman_(idPinjaman, pokok, tenor, mulaiPeriode) {
  var per = Math.floor(pokok / tenor), sisa = pokok;
  for (var i = 0; i < tenor; i++) { var nom = i === tenor - 1 ? sisa : per; sisa -= nom; DB.tambah('Cicilan_Pinjaman', { id_pinjaman: idPinjaman, periode: tambahBulan_(mulaiPeriode, i), nominal: nom, status: 'Belum' }); }
}

function terapkanEfek_(png) {
  var j = png.jenis, rng = function (id, tipe) { return hariKerjaSubjek_(tipe || 'Karyawan', id || png.pemohon_id, tgl_(png.tgl_mulai), tgl_(png.tgl_selesai)); }, cat = 'Pengajuan ' + png.id_pengajuan;   // hari kerja sesuai jadwal tiap orang
  if (j === 'Cuti') {
    var hk = rng(), s = pastikanSaldo_(png.pemohon_id, tgl_(png.tgl_mulai).slice(0, 4));
    if (num_(s.sisa) < hk.length) throw galat_('CONFLICT', 'Saldo cuti pemohon tidak cukup (sisa ' + num_(s.sisa) + ' hari, diminta ' + hk.length + ').');
    DB.ubah('Saldo_Cuti', s.id, { terpakai: num_(s.terpakai) + hk.length, sisa: num_(s.sisa) - hk.length }); DB.ubah('Pengajuan', png.id_pengajuan, { tenor: hk.length });
    sinkronAbsensi_('Karyawan', png.pemohon_id, hk, 'Cuti', cat);
  } else if (j === 'Izin') { sinkronAbsensi_('Karyawan', png.pemohon_id, rng(), 'Izin', cat); }
  else if (j === 'Tugas_Dalam_Kota' || j === 'Tugas_Luar_Kota') { anggotaAktif_(png).forEach(function (id) { sinkronAbsensi_('Karyawan', id, rng(id), 'Tugas', cat); }); }
  else if (jenisPkl_(j)) { sinkronAbsensi_('PKL', png.pemohon_id, rng(png.pemohon_id, 'PKL'), j === 'PKL_Sakit' ? 'Sakit' : 'Izin', cat); }
  else if (j === 'Lembur') { anggotaPng_(png).forEach(function (a) { if (a.status_anggota !== 'Dikecualikan') DB.update('Pengajuan_Anggota', a.id, { status_anggota: 'Disetujui' }); }); }
  else if (j === 'Permintaan_Karyawan') {                     // disetujui penuh → lowongan dibuka di Rekrutmen
    var dt = detailPng_(png), lw = DB.tambah('Lowongan', { posisi: dt.posisi || png.tujuan, departemen: dt.departemen || '', jumlah_dibutuhkan: num_(dt.jumlah) || num_(png.tenor) || 1, status: 'Buka', tgl_buka: hariIni_(), tgl_tutup: '',
      deskripsi: ('Status kerja: ' + (dt.status_kerja || '-') + ' · Alasan: ' + (dt.alasan_permintaan || '-') + (dt.pengganti ? ' (menggantikan ' + dt.pengganti + ')' : '') + ' · Dibutuhkan: ' + tglIndo_(tgl_(png.tgl_mulai)) + '\n\nKualifikasi:\n' + (dt.kualifikasi || '-') + '\n\nDari Permintaan Karyawan ' + png.id_pengajuan).slice(0, 2000) });
    dt.id_lowongan = lw.id_lowongan; DB.ubah('Pengajuan', png.id_pengajuan, { detail: JSON.stringify(dt) });
  }
  else if (j === 'Pinjaman') {
    var pk = num_(png.nominal), tn = Math.max(1, num_(png.tenor)), pj = DB.tambah('Pinjaman', { id_karyawan: png.pemohon_id, id_pengajuan: png.id_pengajuan, pokok: pk, tenor_bulan: tn, cicilan_per_bulan: Math.ceil(pk / tn), sisa: pk, status: 'Aktif', tgl_mulai: hariIni_() });
    buatJadwalPinjaman_(pj.id_pinjaman, pk, tn, periodeBerikut_(hariIni_()));
  }
}
function batalkanEfek_(png) {
  var j = png.jenis, cat = 'Pengajuan ' + png.id_pengajuan;
  if (j === 'Cuti') { var s = DB.get('Saldo_Cuti', png.pemohon_id + '-' + tgl_(png.tgl_mulai).slice(0, 4)), n = num_(png.tenor); if (s) DB.ubah('Saldo_Cuti', s.id, { terpakai: Math.max(0, num_(s.terpakai) - n), sisa: num_(s.sisa) + n }); hapusSinkron_(cat); }
  else if (j === 'Izin' || j === 'Tugas_Dalam_Kota' || j === 'Tugas_Luar_Kota' || jenisPkl_(j)) hapusSinkron_(cat);
  else if (j === 'Lembur') anggotaPng_(png).forEach(function (a) { if (a.status_anggota === 'Disetujui') DB.update('Pengajuan_Anggota', a.id, { status_anggota: 'Menunggu' }); });
  else if (j === 'Pinjaman') {
    var pj = DB.find('Pinjaman', function (x) { return x.id_pengajuan === png.id_pengajuan; });
    if (pj) { var cic = DB.where('Cicilan_Pinjaman', function (c) { return c.id_pinjaman === pj.id_pinjaman; }); if (cic.some(function (c) { return c.status === 'Terpotong'; })) throw galat_('CONFLICT', 'Pinjaman sudah mulai dipotong dari slip gaji. Rollback tidak dapat dilakukan.'); cic.forEach(function (c) { DB.hapus('Cicilan_Pinjaman', c.id); }); DB.hapus('Pinjaman', pj.id_pinjaman); }
  } else if (j === 'Permintaan_Karyawan') {
    var dt2 = detailPng_(png), lw2 = dt2.id_lowongan ? DB.get('Lowongan', dt2.id_lowongan) : null;
    if (lw2) { if (DB.find('Pelamar', function (x) { return x.id_lowongan === lw2.id_lowongan; })) throw galat_('CONFLICT', 'Lowongan dari permintaan ini sudah memiliki pelamar. Tutup lowongan di menu Rekrutmen; rollback tidak dapat dilakukan.'); DB.hapus('Lowongan', lw2.id_lowongan); }
    delete dt2.id_lowongan; DB.ubah('Pengajuan', png.id_pengajuan, { detail: JSON.stringify(dt2) });
  } else if (j === 'Reimbursement' && png.dibayar_periode) throw galat_('CONFLICT', 'Reimbursement sudah dibayarkan pada slip ' + png.dibayar_periode + '. Rollback tidak dapat dilakukan.');
}

/* Aktifkan jenjang `level`; lewati jenjang yang approver-nya hanya pemohon sendiri; selesai bila melewati jenjang terakhir */
function mulaiLevel_(ctx, png, level) {
  while (level <= num_(png.total_level)) {
    var cand = stepsPng_(png.id_pengajuan).filter(function (s) { return num_(s.level) === level && s.keputusan === 'Menunggu'; }), step = cand[cand.length - 1];
    if (!step) throw new Error('Jenjang ' + level + ' tidak ditemukan pada ' + png.id_pengajuan);
    var a = String(step.approver_id), solo = a.indexOf('role:') === 0 ? penerimaPeran_(a.slice(5)).filter(function (x) { return x.id !== png.pemohon_id; }).length === 0 : a === png.pemohon_id;
    if (solo) { DB.ubah('Approval_Steps', step.id_step, { keputusan: 'Setuju', waktu: sekarang_(), via: 'Otomatis', catatan: 'Dilewati otomatis: pemohon adalah satu-satunya approver.', token_terpakai: true }); level++; continue; }
    png = DB.ubah('Pengajuan', png.id_pengajuan, { level_aktif: level, status: 'Menunggu' }); aktifkanStep_(png, step); return false;
  }
  terapkanEfek_(png); DB.ubah('Pengajuan', png.id_pengajuan, { status: 'Disetujui', level_aktif: num_(png.total_level) });
  notifPemohon_('PENGAJUAN_SETUJU', png, ''); return true;
}
function terapkanPutusan_(ctx, png, step, keputusan, catatan, via, kecuali) {
  if (png.status !== 'Menunggu' || step.keputusan !== 'Menunggu' || num_(step.level) !== num_(png.level_aktif)) throw galat_('CONFLICT', 'Pengajuan ini sudah diproses atau bukan giliran Anda.');
  var catat = String(catatan || '').trim();
  if (keputusan === 'tolak') {
    if (catat.length < 3) throw galat_('VALIDATION', 'Alasan penolakan wajib diisi.', { catatan: 'Wajib diisi' });
    DB.ubah('Approval_Steps', step.id_step, { keputusan: 'Tolak', catatan: catat, waktu: sekarang_(), via: via, token_terpakai: true, approver_id: ctx.u.id && String(step.approver_id).indexOf('role:') === 0 && ctx.u.id.indexOf('role:') !== 0 ? step.approver_id : step.approver_id });
    DB.ubah('Pengajuan', png.id_pengajuan, { status: 'Ditolak', catatan_akhir: catat }); notifPemohon_('PENGAJUAN_TOLAK', png, catat);
    audit_(ctx, 'tolak', 'pengajuan', png.id_pengajuan, { level: step.level, via: via }); return { status: 'Ditolak' };
  }
  if (kecuali && kecuali.length) {
    var ang = anggotaPng_(png); if (!ang.length) throw galat_('VALIDATION', 'Pengajuan ini tidak punya peserta untuk dikecualikan.');
    var sisa = ang.filter(function (a) { return a.status_anggota !== 'Dikecualikan' && kecuali.indexOf(a.id) < 0; }); if (!sisa.length) throw galat_('VALIDATION', 'Minimal satu peserta harus tetap disetujui. Gunakan Tolak untuk menolak semua.');
    ang.forEach(function (a) { if (kecuali.indexOf(a.id) >= 0) DB.update('Pengajuan_Anggota', a.id, { status_anggota: 'Dikecualikan' }); });
  }
  DB.ubah('Approval_Steps', step.id_step, { keputusan: 'Setuju', catatan: catat, waktu: sekarang_(), via: via, token_terpakai: true });
  var selesai = mulaiLevel_(ctx, png, num_(step.level) + 1); audit_(ctx, 'setuju', 'pengajuan', png.id_pengajuan, { level: step.level, via: via, kecuali: kecuali || [] });
  return { status: selesai ? 'Disetujui' : 'Menunggu', level_aktif: selesai ? num_(png.total_level) : num_(DB.get('Pengajuan', png.id_pengajuan).level_aktif) };
}
function rollback_(ctx, png, ke, catatan) {
  var sebelumnya = png.status; if (sebelumnya === 'Dibatalkan') throw galat_('CONFLICT', 'Pengajuan sudah dibatalkan.');
  var total = num_(png.total_level), L = ke;
  if (sebelumnya === 'Menunggu' && !(L >= 0 && L < num_(png.level_aktif))) throw galat_('VALIDATION', 'Rollback hanya bisa ke jenjang sebelum jenjang aktif (' + png.level_aktif + ').', { ke_level: 'Tidak valid' });
  if (L < 0 || L > total) throw galat_('VALIDATION', 'Jenjang tujuan tidak valid.', { ke_level: 'Tidak valid' });
  if (sebelumnya === 'Disetujui') batalkanEfek_(png);
  var awal = Math.max(1, L), ditandai = DB.where('Approval_Steps', function (s) { return s.id_pengajuan === png.id_pengajuan && num_(s.level) >= awal && (s.keputusan === 'Setuju' || s.keputusan === 'Menunggu'); });
  var catR = 'Rollback oleh ' + ctx.u.nama + ': ' + catatan;
  ditandai.forEach(function (s) { DB.ubah('Approval_Steps', s.id_step, { keputusan: 'Rollback', catatan: (s.catatan ? s.catatan + ' | ' : '') + catR, token_terpakai: true }); });
  var perLevel = {}; ditandai.forEach(function (s) { perLevel[s.level] = s.approver_id; });
  for (var lv = awal; lv <= total; lv++) DB.tambah('Approval_Steps', { id_pengajuan: png.id_pengajuan, level: lv, approver_id: perLevel[lv] || 'role:admin', keputusan: 'Menunggu' });
  audit_(ctx, 'rollback', 'pengajuan', png.id_pengajuan, { dari: sebelumnya, ke_level: L, catatan: catatan });
  if (L === 0) {
    DB.ubah('Pengajuan', png.id_pengajuan, { status: 'Dikembalikan', level_aktif: 0, catatan_akhir: catR }); anggotaPng_(png).forEach(function (a) { if (a.status_anggota === 'Dikecualikan') DB.update('Pengajuan_Anggota', a.id, { status_anggota: 'Menunggu' }); });
    notifPemohon_('PENGAJUAN_ROLLBACK', png, catatan); return { status: 'Dikembalikan' };
  }
  var p2 = DB.ubah('Pengajuan', png.id_pengajuan, { status: 'Menunggu', level_aktif: L, catatan_akhir: catR }); mulaiLevel_(ctx, p2, L); notifPemohon_('PENGAJUAN_ROLLBACK', png, catatan);
  return { status: DB.get('Pengajuan', png.id_pengajuan).status, level_aktif: DB.get('Pengajuan', png.id_pengajuan).level_aktif };
}

/* ---------- Validasi & pembuatan ---------- */
function bentrok_(id, a, b, kecuali) {
  return DB.find('Pengajuan', function (r) { return r.pemohon_id === id && (r.jenis === 'Cuti' || r.jenis === 'Izin' || jenisPkl_(r.jenis)) && (r.status === 'Menunggu' || r.status === 'Disetujui') && r.id_pengajuan !== kecuali && tgl_(r.tgl_mulai) <= b && tgl_(r.tgl_selesai) >= a; });
}
function validasiPengajuan_(ctx, p) {
  var u = ctx.u, pkl = u.jenis === 'P'; if (u.jenis !== 'K' && !pkl) throw galat_('FORBIDDEN', 'Hanya karyawan atau siswa PKL yang dapat membuat pengajuan.');
  var jenis = p.jenis; if (!JENIS[jenis]) throw galat_('VALIDATION', 'Jenis pengajuan tidak valid.', { jenis: 'Tidak valid' });
  if (pkl && !jenisPkl_(jenis)) throw galat_('FORBIDDEN', 'Siswa PKL hanya dapat mengajukan Izin atau Sakit.');
  if (!pkl && jenisPkl_(jenis)) throw galat_('VALIDATION', 'Jenis ini khusus Siswa PKL.', { jenis: 'Tidak valid' });
  var tgl = ctx.tgl, mulai = tgl_(p.tgl_mulai) || tgl, selesai = tgl_(p.tgl_selesai) || mulai, f = {};
  if (!tglValid_(mulai) || !tglValid_(selesai)) throw galat_('VALIDATION', 'Tanggal harus yyyy-MM-dd.', { tgl_mulai: 'Format salah' });
  if (selesai < mulai) throw galat_('VALIDATION', 'Tanggal selesai tidak boleh sebelum mulai.', { tgl_selesai: 'Sebelum tanggal mulai' });
  if (selisihHari_(mulai, selesai) > 90) throw galat_('VALIDATION', 'Rentang maksimal 90 hari.', { tgl_selesai: 'Terlalu panjang' });
  var d = { jenis: jenis, pemohon_id: u.id, is_kolektif: JENIS[jenis].kolektif, tgl_mulai: mulai, tgl_selesai: selesai, alasan: String(p.alasan || '').trim().slice(0, 500), tujuan: String(p.tujuan || '').trim().slice(0, 200), nominal: '', tenor: '', id_pos: '', detail: '' }, anggota = [];
  var fit = fiturSubjek_(u);
  if ((jenis === 'Pinjaman' && !fit.pinjaman) || (jenis === 'Reimbursement' && !fit.reimbursement)) throw galat_('FORBIDDEN', JENIS[jenis].label + ' tidak diaktifkan untuk akun Anda. Hubungi Admin HR.');
  if (JENIS[jenis].atasan && !adaPeran_(u, ['approver', 'admin', 'direksi'])) throw galat_('FORBIDDEN', 'Permintaan karyawan hanya dapat diajukan oleh atasan (Approver/Direksi) atau Admin HR.');
  if (p.id_pos && /^(Lembur|Tugas_Dalam_Kota|Tugas_Luar_Kota|Reimbursement|Permintaan_Karyawan)$/.test(jenis)) d.id_pos = posValid_(p.id_pos);
  if (jenis === 'Cuti' || jenis === 'Izin' || pkl) {
    if (d.alasan.length < 3) f.alasan = 'Wajib diisi.'; var hk = hariKerjaSubjek_(pkl ? 'PKL' : 'Karyawan', u.id, mulai, selesai); if (!hk.length) throw galat_('VALIDATION', 'Rentang tanggal tidak mengandung hari kerja.', { tgl_mulai: 'Tidak ada hari kerja' });
    if (pkl) { var sp = DB.get('Siswa_PKL', u.id) || {}; if ((tgl_(sp.tgl_mulai) && mulai < tgl_(sp.tgl_mulai)) || (tgl_(sp.tgl_selesai) && selesai > tgl_(sp.tgl_selesai))) throw galat_('VALIDATION', 'Tanggal di luar periode PKL Anda.', { tgl_mulai: 'Di luar periode' }); }
    if (jenis === 'Cuti' && mulai < tgl) throw galat_('VALIDATION', 'Cuti tidak dapat diajukan untuk tanggal yang sudah lewat.', { tgl_mulai: 'Sudah lewat' });
    if ((jenis === 'Izin' || pkl) && mulai < tambahHari_(tgl, -7)) throw galat_('VALIDATION', (pkl ? JENIS[jenis].label : 'Izin') + ' maksimal diajukan 7 hari ke belakang.', { tgl_mulai: 'Terlalu lampau' });
    if (bentrok_(u.id, mulai, selesai, '')) throw galat_('CONFLICT', 'Tanggal bentrok dengan pengajuan ' + (pkl ? 'izin/sakit' : 'cuti/izin') + ' lain yang masih aktif.', { tgl_mulai: 'Bentrok' });
    if (jenis === 'Cuti') { var s = saldoCuti_(u.id, mulai.slice(0, 4)); if (s.sisa < hk.length) throw galat_('VALIDATION', 'Saldo cuti tidak cukup. Sisa ' + s.sisa + ' hari, diminta ' + hk.length + ' hari.', { tgl_selesai: 'Melebihi saldo' }); }
    d.tenor = hk.length;
  } else if (jenis === 'Tugas_Dalam_Kota' || jenis === 'Tugas_Luar_Kota') {
    /* Surat tugas: pemberi tugas + 1 peserta utama + pengikut (lintas departemen; hanya perwakilan/Admin HR untuk orang lain) */
    var pg = peta_('Karyawan'), saya = pg[u.id] || {}, berwenang = adalahAdmin_(u) || bool_(saya.wewenang_kolektif), dobel = {};
    var utama = String(p.utama || (p.anggota && p.anggota[0] && p.anggota[0].id_karyawan) || u.id), pengikut = (Array.isArray(p.pengikut) ? p.pengikut : (p.anggota || []).slice(1).map(function (a) { return a && a.id_karyawan; })).map(String).filter(Boolean).slice(0, 49);
    if ((utama !== u.id || pengikut.length) && !berwenang) throw galat_('FORBIDDEN', 'Hanya perwakilan yang diberi wewenang atau Admin HR yang dapat menugaskan orang lain atau menambah pengikut. Ajukan untuk diri sendiri.');
    if (d.tujuan.length < 3) f.tujuan = 'Wajib diisi.'; if (d.alasan.length < 3) f.alasan = 'Wajib diisi.';
    if (mulai < tambahHari_(tgl, -7)) throw galat_('VALIDATION', 'Tugas maksimal diajukan 7 hari ke belakang.', { tgl_mulai: 'Terlalu lampau' });
    var pemberi = String(p.pemberi_tugas || '').trim(); if (!pemberi) f.pemberi_tugas = 'Pilih pemberi tugas.';
    else if (!pg[pemberi] || !bool_(pg[pemberi].aktif)) throw galat_('VALIDATION', 'Pemberi tugas tidak ditemukan/aktif.', { pemberi_tugas: 'Tidak valid' });
    [utama].concat(pengikut).forEach(function (id, i) {
      if (!pg[id] || !bool_(pg[id].aktif)) throw galat_('VALIDATION', (i ? 'Pengikut ke-' + i : 'Peserta utama') + ' tidak ditemukan/aktif.');
      if (dobel[id]) throw galat_('VALIDATION', 'Peserta ganda: ' + pg[id].nama + '.'); dobel[id] = 1;
      anggota.push({ id_karyawan: id, tanggal: mulai, jam_mulai: '', jam_selesai: '', durasi: '', tujuan: d.tujuan.slice(0, 120), status_anggota: 'Menunggu', peran: i ? 'Pengikut' : 'Utama' });
    });
    var bi = p.biaya && typeof p.biaya === 'object' ? biayaTugas_(p.biaya, f) : biayaTugas_({ lain: num_(p.nominal), lain_ket: num_(p.nominal) ? 'Estimasi biaya' : '' }, f);
    d.nominal = bi.total;
    if (pemberi && pg[pemberi]) d.detail = JSON.stringify({ pemberi_tugas: pemberi, pemberi_nama: pg[pemberi].nama, pemberi_jabatan: pg[pemberi].jabatan || '', biaya: bi });
  } else if (jenis === 'Permintaan_Karyawan') {
    var pk2 = { posisi: String(p.posisi || '').trim().slice(0, 80), departemen: String(p.departemen || '').trim().slice(0, 60), jumlah: Math.round(num_(p.jumlah)), alasan_permintaan: p.alasan_permintaan, status_kerja: p.status_kerja,
      kualifikasi: String(p.kualifikasi || '').trim().slice(0, 1500), gaji_min: Math.max(0, Math.round(num_(p.gaji_min))), gaji_maks: Math.max(0, Math.round(num_(p.gaji_maks))), pengganti: String(p.pengganti || '').trim().slice(0, 80) };
    if (pk2.posisi.length < 2) f.posisi = 'Wajib diisi.'; if (!pk2.departemen) f.departemen = 'Wajib diisi.';
    if (pk2.jumlah < 1 || pk2.jumlah > 100) f.jumlah = 'Jumlah 1–100 orang.';
    if (ALASAN_PERMINTAAN.indexOf(pk2.alasan_permintaan) < 0) f.alasan_permintaan = 'Pilih alasan.'; if (STATUS_KERJA_PK.indexOf(pk2.status_kerja) < 0) f.status_kerja = 'Pilih status kerja.';
    if (pk2.alasan_permintaan === 'Penggantian' && !pk2.pengganti) f.pengganti = 'Sebutkan nama yang digantikan.';
    if (pk2.kualifikasi.length < 10) f.kualifikasi = 'Jelaskan kualifikasi (min. 10 karakter).'; if (d.alasan.length < 10) f.alasan = 'Jelaskan kebutuhan (min. 10 karakter).';
    if (pk2.gaji_maks && pk2.gaji_min > pk2.gaji_maks) f.gaji_maks = 'Harus ≥ gaji minimum.';
    if (mulai < tgl) throw galat_('VALIDATION', 'Tanggal dibutuhkan tidak boleh sudah lewat.', { tgl_mulai: 'Sudah lewat' });
    d.tgl_selesai = mulai; d.tujuan = pk2.posisi; d.tenor = pk2.jumlah; d.nominal = pk2.gaji_maks || ''; d.detail = JSON.stringify(pk2);
  } else if (jenis === 'Lembur') {
    var peg = peta_('Karyawan'), me = peg[u.id] || {}, admin = adalahAdmin_(u), list = (p.anggota && p.anggota.length ? p.anggota : [{ id_karyawan: u.id }]).slice(0, 50), seen = {};
    var wewenang = admin || bool_(me.wewenang_kolektif), tim = admin ? null : setDari_(tim_(u.id));
    if (list.some(function (a) { return a && a.id_karyawan !== u.id; }) && !wewenang) throw galat_('FORBIDDEN', 'Hanya perwakilan yang diberi wewenang yang dapat mengajukan ' + JENIS[jenis].label + ' untuk lebih dari 1 nama. Ajukan untuk diri sendiri atau hubungi Admin HR.');
    if (mulai < tambahHari_(tgl, -14)) throw galat_('VALIDATION', 'Lembur maksimal diajukan 14 hari ke belakang.', { tgl_mulai: 'Terlalu lampau' }); if (selesai !== mulai) throw galat_('VALIDATION', 'Lembur diajukan per hari. Pecah per tanggal.', { tgl_selesai: 'Harus sama dengan mulai' });
    if (d.alasan.length < 3) f.alasan = 'Wajib diisi.';
    list.forEach(function (a, i) {
      var id = a.id_karyawan; if (!peg[id] || !bool_(peg[id].aktif)) throw galat_('VALIDATION', 'Peserta ke-' + (i + 1) + ' tidak ditemukan/aktif.');
      if (seen[id]) throw galat_('VALIDATION', 'Peserta ganda: ' + peg[id].nama + '.'); seen[id] = 1;
      if (id !== u.id && tim && !tim[id] && !(me.departemen && peg[id].departemen === me.departemen)) throw galat_('FORBIDDEN', 'Perwakilan hanya dapat mengikutkan rekan satu departemen atau anggota timnya (' + peg[id].nama + ' di luar).');
      var row = { id_karyawan: id, tanggal: tgl_(a.tanggal) || mulai, jam_mulai: a.jam_mulai || '', jam_selesai: a.jam_selesai || '', durasi: '', tujuan: String(a.tujuan || '').slice(0, 120), status_anggota: 'Menunggu', peran: '' };
      {
        if (!jamValid_(row.jam_mulai) || !jamValid_(row.jam_selesai)) throw galat_('VALIDATION', 'Jam lembur ' + peg[id].nama + ' harus HH:mm.');
        var dm = jamMenit_(row.jam_selesai) - jamMenit_(row.jam_mulai); if (dm <= 0) throw galat_('VALIDATION', 'Jam selesai lembur ' + peg[id].nama + ' harus setelah jam mulai.'); if (dm > 12 * 60) throw galat_('VALIDATION', 'Lembur maksimal 12 jam per orang.');
        row.durasi = Math.round(dm / 60 * 100) / 100; if (row.tanggal !== mulai) throw galat_('VALIDATION', 'Tanggal lembur peserta harus sama dengan tanggal pengajuan.');
      }
      anggota.push(row);
    });
  } else if (jenis === 'Pinjaman') {
    var pk = num_(p.nominal), tn = Math.round(num_(p.tenor)); if (pk < 100000) f.nominal = 'Minimal Rp100.000.'; if (tn < 1 || tn > 24) f.tenor = 'Tenor 1–24 bulan.'; if (d.alasan.length < 3) f.alasan = 'Wajib diisi.';
    if (!Object.keys(f).length) { if (DB.find('Pinjaman', function (x) { return x.id_karyawan === u.id && x.status === 'Aktif'; })) throw galat_('CONFLICT', 'Anda masih memiliki pinjaman aktif.'); if (DB.find('Pengajuan', function (x) { return x.pemohon_id === u.id && x.jenis === 'Pinjaman' && x.status === 'Menunggu'; })) throw galat_('CONFLICT', 'Pengajuan pinjaman sebelumnya masih menunggu persetujuan.'); }
    d.nominal = pk; d.tenor = tn; d.tgl_mulai = d.tgl_selesai = tgl;
  } else if (jenis === 'Reimbursement') {
    var nm = num_(p.nominal); if (nm <= 0) f.nominal = 'Wajib diisi.'; if (d.alasan.length < 3) f.alasan = 'Wajib diisi.'; if (!p.lampiran && !p._lamp) f.lampiran = 'Bukti wajib diunggah.'; d.nominal = nm; d.tgl_mulai = d.tgl_selesai = tgl;
  }
  if (Object.keys(f).length) throw galat_('VALIDATION', 'Data belum lengkap.', f);
  return { d: d, anggota: anggota };
}
function buatPengajuan_(ctx, d, anggota) {
  var alur = alurJenis_(d.jenis); d.status = 'Menunggu'; d.level_aktif = 1; d.total_level = alur.length;
  var png = DB.tambah('Pengajuan', d);
  anggota.forEach(function (a) { a.id_pengajuan = png.id_pengajuan; DB.tambah('Pengajuan_Anggota', a); });
  alur.forEach(function (l, i) { DB.tambah('Approval_Steps', { id_pengajuan: png.id_pengajuan, level: i + 1, approver_id: resolusi_(l, d.pemohon_id), keputusan: 'Menunggu' }); });
  mulaiLevel_(ctx, png, 1); return DB.get('Pengajuan', png.id_pengajuan);
}
function ringkasPng_(r, peg, step) {
  var k = peg[r.pemohon_id] || DB.get('Siswa_PKL', r.pemohon_id) || {}, x = { id_pengajuan: r.id_pengajuan, jenis: r.jenis, jenis_label: JENIS[r.jenis] ? JENIS[r.jenis].label : r.jenis, pemohon_id: r.pemohon_id, pemohon_nama: k.nama || r.pemohon_id, departemen: k.departemen || (k.id_siswa ? 'PKL · ' + (k.asal_sekolah || '') : ''), tgl_mulai: tgl_(r.tgl_mulai), tgl_selesai: tgl_(r.tgl_selesai), alasan: String(r.alasan || r.tujuan || '').slice(0, 90), nominal: r.nominal, tenor: r.tenor,
    status: r.status, level_aktif: num_(r.level_aktif), total_level: num_(r.total_level), is_kolektif: bool_(r.is_kolektif), dibuat_pada: r.dibuat_pada, dummy: bool_(r.is_dummy) };
  x.menunggu_oleh = step ? namaApprover_(step.approver_id) : ''; return x;
}
function izinLihatPng_(u, png) {
  if (adalahAdmin_(u) || png.pemohon_id === u.id) return true;
  if (adaPeran_(u, ['approver']) && tim_(u.id).indexOf(png.pemohon_id) >= 0) return true;
  if (stepsPng_(png.id_pengajuan).some(function (s) { return cocokApprover_(u, s, null); })) return true;
  return anggotaPng_(png).some(function (a) { return a.id_karyawan === u.id; });
}

function reg_Pengajuan_() {
  defA_('pengajuan.list', { roles: ['admin', 'approver', 'karyawan', 'pkl'], cache: true }, function (ctx, p) {
    var peg = peta_('Karyawan'), ling = p.lingkup || 'saya', u = ctx.u, steps = DB.all('Approval_Steps'), aktif = {};
    steps.forEach(function (s) { if (s.keputusan === 'Menunggu') aktif[s.id_pengajuan + '|' + s.level] = s; });
    var rows;
    if (ling === 'persetujuan') rows = menungguSaya_(u).map(function (x) { return x.png; });
    else if (ling === 'semua') { if (!adalahAdmin_(u)) throw galat_('FORBIDDEN', 'Hanya Admin HR.'); rows = DB.all('Pengajuan'); }
    else if (ling === 'tim') { if (!adaPeran_(u, ['approver', 'admin'])) throw galat_('FORBIDDEN', 'Tidak diizinkan.'); var t = setDari_(tim_(u.id)); rows = adalahAdmin_(u) ? DB.all('Pengajuan') : DB.all('Pengajuan').filter(function (r) { return t[r.pemohon_id]; }); }
    else rows = DB.all('Pengajuan').filter(function (r) { return r.pemohon_id === u.id; });
    if (p.status) rows = rows.filter(function (r) { return r.status === p.status; }); if (p.jenis) rows = rows.filter(function (r) { return r.jenis === p.jenis; });
    var out = rows.map(function (r) { return ringkasPng_(r, peg, r.status === 'Menunggu' ? aktif[r.id_pengajuan + '|' + num_(r.level_aktif)] : null); });
    out.sort(function (a, b) { return a.dibuat_pada < b.dibuat_pada ? 1 : -1; }); return out.slice(0, 600);
  });
  defA_('pengajuan.get', { roles: ['admin', 'approver', 'karyawan', 'pkl'], cache: true }, function (ctx, p) {
    wajib_(p, ['id']); var png = DB.get('Pengajuan', p.id); if (!png) throw galat_('NOT_FOUND', 'Pengajuan tidak ditemukan.'); if (!izinLihatPng_(ctx.u, png)) throw galat_('FORBIDDEN', 'Anda tidak berhak melihat pengajuan ini.');
    var peg = peta_('Karyawan'), u = ctx.u, aktif = stepAktif_(png), saya = menungguSaya_(u).some(function (x) { return x.png.id_pengajuan === png.id_pengajuan; });
    var steps = stepsPng_(png.id_pengajuan).map(function (s) { return { id_step: s.id_step, level: num_(s.level), approver_id: s.approver_id, approver_nama: namaApprover_(s.approver_id), keputusan: s.keputusan, catatan: s.catatan, waktu: s.waktu, via: s.via }; });
    var ang = anggotaPng_(png).map(function (a) { var x = bersihRow_(a); x.nama = peg[a.id_karyawan] ? peg[a.id_karyawan].nama : a.id_karyawan; x.jabatan = peg[a.id_karyawan] ? peg[a.id_karyawan].jabatan : ''; return x; });
    var wewenang = adalahAdmin_(u) || stepsPng_(png.id_pengajuan).some(function (s) { return cocokApprover_(u, s, png); });
    var ext = detailPng_(png), pos = png.id_pos ? DB.get('Pos_Anggaran', png.id_pos) : null;
    var out = { pengajuan: ringkasPng_(png, peg, aktif), detail: { alasan: png.alasan, tujuan: png.tujuan, catatan_akhir: png.catatan_akhir, lampiran: !!png.lampiran_id, dibayar_periode: png.dibayar_periode, nominal: num_(png.nominal), tenor: png.tenor,
      pos: pos ? { id_pos: pos.id_pos, label: labelPos_(pos), tipe: pos.tipe } : null, ext: ext, biaya_label: BIAYA_TUGAS }, anggota: ang, steps: steps,
      aksi: { putus: saya, rollback: wewenang && png.status !== 'Dibatalkan' && (png.status === 'Disetujui' || png.status === 'Ditolak' || num_(png.level_aktif) >= 1), batal: png.pemohon_id === u.id && (png.status === 'Menunggu' || png.status === 'Dikembalikan'), ajukan_ulang: png.pemohon_id === u.id && png.status === 'Dikembalikan' } };
    if (png.jenis === 'Cuti') out.saldo = saldoCuti_(png.pemohon_id, tgl_(png.tgl_mulai).slice(0, 4)); return out;
  });
  /* Calon peserta untuk keranjang pengajuan kolektif: hanya perwakilan berwenang (atau Admin HR); data minimal (tanpa data pribadi) */
  defA_('pengajuan.calon_peserta', { roles: ['admin', 'karyawan'], cache: true }, function (ctx, p) {
    var u = ctx.u, admin = adalahAdmin_(u), me = DB.get('Karyawan', u.id) || {}, tugas = /^Tugas_/.test(String(p.jenis || ''));   // surat tugas: semua departemen
    if (!admin && !bool_(me.wewenang_kolektif)) throw galat_('FORBIDDEN', 'Hanya perwakilan yang diberi wewenang yang dapat memilih banyak nama.');
    var tim = admin || tugas ? null : setDari_(tim_(u.id));
    return DB.where('Karyawan', function (k) { return bool_(k.aktif) && (admin || tugas || k.id_karyawan === u.id || tim[k.id_karyawan] || (me.departemen && k.departemen === me.departemen)); })
      .map(function (k) { return { id_karyawan: k.id_karyawan, nama: k.nama, jabatan: k.jabatan || '', departemen: k.departemen || '' }; }).sort(function (a, b) { return a.departemen === b.departemen ? (a.nama < b.nama ? -1 : 1) : (a.departemen < b.departemen ? -1 : 1); });
  });
  /* Calon pemberi tugas: atasan langsung pemohon + semua yang berperan atasan/direksi/Admin HR (data minimal) */
  defA_('pengajuan.calon_pemberi', { roles: ['admin', 'karyawan'], cache: true }, function (ctx) {
    var me = DB.get('Karyawan', ctx.u.id) || {}, punyaBawahan = {}; DB.all('Karyawan').forEach(function (k) { if (k.id_atasan) punyaBawahan[k.id_atasan] = 1; });
    return DB.where('Karyawan', function (k) { return bool_(k.aktif) && (k.id_karyawan === me.id_atasan || punyaBawahan[k.id_karyawan] || /admin|approver|direksi|direktur|manajer|manager|atasan|owner/i.test(String(k.role))); })
      .map(function (k) { return { id_karyawan: k.id_karyawan, nama: k.nama, jabatan: k.jabatan || '', departemen: k.departemen || '', atasan_saya: k.id_karyawan === me.id_atasan }; })
      .sort(function (a, b) { return a.atasan_saya !== b.atasan_saya ? (a.atasan_saya ? -1 : 1) : (a.nama < b.nama ? -1 : 1); });
  });
  defA_('pengajuan.lampiran', { roles: ['admin', 'approver', 'karyawan', 'pkl'] }, function (ctx, p) {
    wajib_(p, ['id']); var png = DB.get('Pengajuan', p.id); if (!png || !izinLihatPng_(ctx.u, png)) throw galat_('FORBIDDEN', 'Tidak diizinkan.'); if (!png.lampiran_id) throw galat_('NOT_FOUND', 'Tidak ada lampiran.'); return bacaBerkas_(png.lampiran_id);
  });
  defA_('pengajuan.buat', { roles: ['karyawan', 'pkl'], tulis: true, pra: function (ctx, p) {
    var v = validasiPengajuan_(ctx, p);                                // validasi dulu (murah), baru unggah lampiran
    if (p.lampiran) p._lamp = simpanBerkas_((p.jenis === 'Reimbursement' ? 'Bukti_Reimbursement/' : jenisPkl_(p.jenis) ? 'Dokumen_PKL/' + ctx.u.id + '/' : 'Lampiran_Pengajuan/') + ctx.tgl.slice(0, 7), p.jenis + '-' + ctx.u.id, p.lampiran);
    return p; } }, function (ctx, p) {
    try { var v = validasiPengajuan_(ctx, p); v.d.lampiran_id = p._lamp || ''; var png = buatPengajuan_(ctx, v.d, v.anggota); audit_(ctx, 'buat', 'pengajuan', png.id_pengajuan, { jenis: png.jenis, anggota: v.anggota.length }); return { pengajuan: ringkasPng_(png, peta_('Karyawan'), stepAktif_(png)) }; }
    catch (e) { hapusBerkas_(p._lamp); throw e; }
  });
  defA_('pengajuan.putus', { roles: ['admin', 'approver', 'karyawan'], tulis: true }, function (ctx, p) {
    wajib_(p, ['id', 'keputusan']); if (['setuju', 'tolak'].indexOf(p.keputusan) < 0) throw galat_('VALIDATION', 'Keputusan tidak valid.');
    var png = DB.get('Pengajuan', p.id); if (!png) throw galat_('NOT_FOUND', 'Pengajuan tidak ditemukan.'); var step = stepAktif_(png);
    if (!step || !cocokApprover_(ctx.u, step, png)) throw galat_('FORBIDDEN', 'Anda bukan approver pada jenjang aktif pengajuan ini.');
    return terapkanPutusan_(ctx, png, step, p.keputusan, p.catatan, 'Aplikasi', p.kecuali || []);
  });
  defA_('pengajuan.rollback', { roles: ['admin', 'approver', 'karyawan'], tulis: true }, function (ctx, p) {
    wajib_(p, ['id', 'catatan']); if (String(p.catatan).trim().length < 5) throw galat_('VALIDATION', 'Catatan rollback wajib (min. 5 karakter).', { catatan: 'Terlalu singkat' });
    var png = DB.get('Pengajuan', p.id); if (!png) throw galat_('NOT_FOUND', 'Pengajuan tidak ditemukan.');
    if (!(adalahAdmin_(ctx.u) || stepsPng_(png.id_pengajuan).some(function (s) { return cocokApprover_(ctx.u, s, png); }))) throw galat_('FORBIDDEN', 'Hanya Admin HR atau approver pengajuan ini yang dapat melakukan rollback.');
    var def = png.status === 'Menunggu' ? num_(png.level_aktif) - 1 : (png.status === 'Disetujui' ? num_(png.total_level) : 1);
    return rollback_(ctx, png, p.ke_level === undefined || p.ke_level === '' ? def : Math.round(num_(p.ke_level)), String(p.catatan).trim());
  });
  defA_('pengajuan.batal', { roles: ['karyawan', 'pkl'], tulis: true }, function (ctx, p) {
    wajib_(p, ['id']); var png = DB.get('Pengajuan', p.id); if (!png || png.pemohon_id !== ctx.u.id) throw galat_('FORBIDDEN', 'Tidak diizinkan.'); if (png.status !== 'Menunggu' && png.status !== 'Dikembalikan') throw galat_('CONFLICT', 'Hanya pengajuan yang menunggu/dikembalikan yang dapat dibatalkan.');
    stepsPng_(png.id_pengajuan).forEach(function (s) { if (s.keputusan === 'Menunggu') DB.ubah('Approval_Steps', s.id_step, { keputusan: 'Rollback', catatan: 'Dibatalkan pemohon', token_terpakai: true }); });
    DB.ubah('Pengajuan', png.id_pengajuan, { status: 'Dibatalkan' }); audit_(ctx, 'batal', 'pengajuan', png.id_pengajuan, {}); return { status: 'Dibatalkan' };
  });
  defA_('pengajuan.ajukan_ulang', { roles: ['karyawan', 'pkl'], tulis: true }, function (ctx, p) {
    wajib_(p, ['id']); var png = DB.get('Pengajuan', p.id); if (!png || png.pemohon_id !== ctx.u.id || png.status !== 'Dikembalikan') throw galat_('CONFLICT', 'Pengajuan tidak dapat diajukan ulang.');
    var p2 = DB.ubah('Pengajuan', png.id_pengajuan, { status: 'Menunggu', level_aktif: 1 }); mulaiLevel_(ctx, p2, 1); audit_(ctx, 'ajukan_ulang', 'pengajuan', png.id_pengajuan, {}); return { status: DB.get('Pengajuan', png.id_pengajuan).status };
  });

  /* ---- Persetujuan lewat tautan email (publik, token sekali pakai berhash, berkedaluwarsa) ---- */
  var cariToken = function (token) {
    var h = sha256hex_(String(token || '')); if (!token || String(token).length < 20) throw galat_('TOKEN_INVALID', 'Tautan tidak valid.');
    var s = DB.find('Approval_Steps', function (x) { return x.token_hash === h; }); if (!s) throw galat_('TOKEN_INVALID', 'Tautan tidak valid atau sudah dicabut.');
    if (bool_(s.token_terpakai) || s.keputusan !== 'Menunggu') throw galat_('TOKEN_TERPAKAI', 'Tautan ini sudah dipakai. Setiap tautan hanya berlaku sekali.');
    if (String(s.token_kedaluwarsa) < sekarang_()) throw galat_('TOKEN_KEDALUWARSA', 'Tautan sudah kedaluwarsa. Silakan masuk ke aplikasi untuk memproses pengajuan ini.');
    var png = DB.get('Pengajuan', s.id_pengajuan); if (!png || png.status !== 'Menunggu' || num_(s.level) !== num_(png.level_aktif)) throw galat_('TOKEN_TERPAKAI', 'Pengajuan ini sudah diproses.');
    return { s: s, png: png };
  };
  defA_('approval.info', { publik: true }, function (ctx, p) {
    var x = cariToken(p.token), k = orangPng_(x.png.pemohon_id) || {};
    return { jenis: JENIS[x.png.jenis].label, pemohon: k.nama || '', jabatan: k.jabatan || (k.id_siswa ? 'Siswa PKL · ' + (k.asal_sekolah || '') : ''), tanggal: teksTanggal_(x.png), alasan: x.png.alasan || x.png.tujuan || '', nominal: x.png.nominal, peserta: anggotaPng_(x.png).length, level: num_(x.s.level), total_level: num_(x.png.total_level), approver: namaApprover_(x.s.approver_id), kedaluwarsa: x.s.token_kedaluwarsa };
  });
  defA_('approval.putus', { publik: true, tulis: true }, function (ctx, p) {
    wajib_(p, ['token', 'keputusan']); if (['setuju', 'tolak'].indexOf(p.keputusan) < 0) throw galat_('VALIDATION', 'Keputusan tidak valid.');
    var x = cariToken(p.token), c2 = { u: { id: x.s.approver_id, nama: namaApprover_(x.s.approver_id) + ' (via email)', roles: [] }, tgl: ctx.tgl };
    return terapkanPutusan_(c2, x.png, x.s, p.keputusan, p.catatan || '', 'Email', []);
  });
}

/* ===== Gaji.gs ===== */
/* ============================================================================
   Gaji.gs — Penggajian: komponen kustom (Tetap/Persen/Rumus), rumus lewat PARSER AMAN (tanpa eval),
   lembur bertingkat per kategori, hitung per bagian (chunk) agar tidak melewati batas 6 menit,
   slip Draft → Final (terkunci), slip PDF, pinjaman & cicilan.
   ============================================================================ */
var VAR_RUMUS = ['gaji_pokok', 'gaji_dasar', 'tarif_harian', 'hari_hadir', 'hari_terlambat', 'hari_alpa', 'hari_izin', 'hari_sakit', 'hari_cuti', 'hari_kerja', 'jam_lembur', 'upah_lembur', 'total_pendapatan', 'cicilan_pinjaman', 'masa_kerja_tahun'];
var FUNGSI_RUMUS = { min: Math.min, max: Math.max, round: Math.round, floor: Math.floor, ceil: Math.ceil, abs: Math.abs };

/* Tokenizer + recursive descent: angka, {variabel}, + - * / % ^ ( ) , dan fungsi min/max/round/floor/ceil/abs. Tidak ada eval/Function. */
function tokenRumus_(s) {
  s = String(s || ''); if (!s.trim()) throw new Error('Rumus kosong.'); if (s.length > 300) throw new Error('Rumus terlalu panjang (maks. 300 karakter).');
  var t = [], i = 0, m;
  while (i < s.length) {
    var c = s[i]; if (/\s/.test(c)) { i++; continue; }
    if ((m = /^\d+([.,]\d+)?/.exec(s.slice(i)))) { t.push({ k: 'n', v: parseFloat(m[0].replace(',', '.')) }); i += m[0].length; continue; }
    if (c === '{') { var j = s.indexOf('}', i); if (j < 0) throw new Error('Kurung kurawal { belum ditutup.'); var nm = s.slice(i + 1, j).trim(); if (VAR_RUMUS.indexOf(nm) < 0) throw new Error('Variabel tidak dikenal: {' + nm + '}. Yang tersedia: ' + VAR_RUMUS.join(', ')); t.push({ k: 'v', v: nm }); i = j + 1; continue; }
    if ((m = /^[a-z]+/i.exec(s.slice(i)))) { var f = m[0].toLowerCase(); if (!FUNGSI_RUMUS.hasOwnProperty(f)) throw new Error('Fungsi tidak dikenal: ' + m[0] + '. Tersedia: min, max, round, floor, ceil, abs.'); t.push({ k: 'f', v: f }); i += m[0].length; continue; }
    if ('+-*/%^(),'.indexOf(c) >= 0) { t.push({ k: 'o', v: c }); i++; continue; }
    throw new Error('Karakter tidak diizinkan dalam rumus: "' + c + '".');
  }
  if (t.length > 200) throw new Error('Rumus terlalu kompleks.'); return t;
}
function evalRumus_(s, vars) {
  var t = tokenRumus_(s), p = 0, dalam = 0;
  function peek() { return t[p]; } function ambil() { return t[p++]; }
  function cocok(v) { var x = peek(); if (x && x.k === 'o' && x.v === v) { p++; return true; } return false; }
  function expr() { var a = term(); while (peek() && peek().k === 'o' && (peek().v === '+' || peek().v === '-')) { var o = ambil().v, b = term(); a = o === '+' ? a + b : a - b; } return a; }
  function term() { var a = unary(); while (peek() && peek().k === 'o' && (peek().v === '*' || peek().v === '/' || peek().v === '%')) { var o = ambil().v, b = unary(); if ((o === '/' || o === '%') && b === 0) throw new Error('Pembagian dengan nol.'); a = o === '*' ? a * b : o === '/' ? a / b : a % b; } return a; }
  function unary() { if (cocok('-')) return -unary(); if (cocok('+')) return unary(); return pangkat(); }
  function pangkat() { var a = primer(); if (cocok('^')) { var b = unary(); a = Math.pow(a, b); } return a; }
  function primer() {
    var x = ambil(); if (!x) throw new Error('Rumus belum lengkap.');
    if (x.k === 'n') return x.v; if (x.k === 'v') { var v = vars[x.v]; return v === undefined ? 0 : Number(v) || 0; }
    if (x.k === 'f') { if (!cocok('(')) throw new Error('Fungsi ' + x.v + ' harus diikuti tanda kurung.'); var args = []; if (!cocok(')')) { do { args.push(expr()); } while (cocok(',')); if (!cocok(')')) throw new Error('Tanda kurung ) hilang.'); } if (!args.length) throw new Error('Fungsi ' + x.v + ' butuh argumen.'); return FUNGSI_RUMUS[x.v].apply(null, args); }
    if (x.k === 'o' && x.v === '(') { if (++dalam > 10) throw new Error('Kurung terlalu bersarang.'); var r = expr(); if (!cocok(')')) throw new Error('Tanda kurung ) hilang.'); dalam--; return r; }
    throw new Error('Susunan rumus tidak valid dekat "' + x.v + '".');
  }
  var hasil = expr(); if (p < t.length) throw new Error('Susunan rumus tidak valid dekat "' + t[p].v + '".');
  if (!isFinite(hasil)) throw new Error('Hasil rumus tidak valid.'); return hasil;
}
function validasiRumus_(s) { try { var v = {}; VAR_RUMUS.forEach(function (k) { v[k] = 1; }); evalRumus_(s, v); return ''; } catch (e) { return e.message; } }

/* ---------- Lembur kustom ---------- */
function aturanLembur_(idKategori) {
  var semua = DB.where('Aturan_Lembur', function (a) { return bool_(a.aktif) && (a.id_kategori === idKategori || a.id_kategori === '*'); }), spes = semua.filter(function (a) { return a.id_kategori === idKategori; });
  return spes.length ? spes : semua;
}
function upahLembur_(emp, kat, barisLembur, aturanKat) {
  var jam = 0, upah = 0, rinci = [];
  if (!kat || !bool_(kat.aturan_lembur_aktif) || !barisLembur.length) { barisLembur.forEach(function (b) { jam += num_(b.durasi); }); return { jam: Math.round(jam * 100) / 100, upah: 0, rinci: [] }; }
  barisLembur.forEach(function (b) {
    var h = num_(b.durasi), tipe = jadwalPada_(emp, tgl_(b.tanggal)).kerja ? 'Kerja' : 'Libur', rules = aturanKat.filter(function (a) { return a.hari === tipe; });
    if (!rules.length) rules = aturanKat.filter(function (a) { return a.hari === 'Kerja'; }); if (!rules.length) { jam += h; return; }
    rules.sort(function (a, b) { return num_(a.tier) - num_(b.tier); });
    var basis = num_(rules[0].basis_jam_sebulan) || 173, flat = num_(rules[0].tarif_flat_per_jam);
    var dasarJam = flat > 0 ? flat : (kat.basis_gaji === 'Harian' ? num_(emp.tarif_harian) / 8 : num_(emp.gaji_pokok) / basis), tot = 0;
    rules.forEach(function (r, i) {
      var a = Math.max(0, num_(r.tier) - 1), z = i + 1 < rules.length ? Math.max(0, num_(rules[i + 1].tier) - 1) : Infinity, seg = Math.max(0, Math.min(h, z) - a);
      tot += seg * dasarJam * (num_(r.pengali) || 1);
    });
    jam += h; upah += tot; rinci.push({ tanggal: tgl_(b.tanggal), jam: h, hari: tipe, upah: Math.round(tot) });
  });
  return { jam: Math.round(jam * 100) / 100, upah: Math.round(upah), rinci: rinci };
}

/* ---------- Hitung satu slip (murni; semua data sudah dimuat) ---------- */
function hitungSlip_(emp, periode, D) {
  var mulai = periode + '-01', akhir = akhirBulan_(periode), kat = D.kat[emp.kategori] || null, harian = kat && kat.basis_gaji === 'Harian';
  var ab = (D.absen[emp.id_karyawan] || []).filter(function (r) { var t = tgl_(r.tanggal); return t >= mulai && t <= akhir; });
  var c = { Hadir: 0, Terlambat: 0, Alpa: 0, Izin: 0, Sakit: 0, Cuti: 0, Tugas: 0 }; ab.forEach(function (r) { c[r.status] = (c[r.status] || 0) + 1; });
  var hkJadwal = emp.id_pola ? hariKerjaSubjek_('Karyawan', emp.id_karyawan, mulai, akhir) : null;     // jadwal kerja khusus (shift/rotasi) → hari kerja sesuai jadwal orang itu
  var hariKerja = hkJadwal ? hkJadwal.length : (D.hkBulan[periode] || (D.hkBulan[periode] = hariKerja_(mulai, akhir).length)), hadir = c.Hadir + c.Terlambat + c.Tugas;
  var tm = tgl_(emp.tgl_masuk), faktor = 1; if (tm > mulai && tm <= akhir && !harian && hariKerja) { faktor = Math.min(1, (hkJadwal ? hkJadwal.filter(function (d) { return d >= tm; }).length : hariKerja_(tm, akhir).length) / hariKerja); }
  var gajiDasar = harian ? num_(emp.tarif_harian) * hadir : Math.round(num_(emp.gaji_pokok) * faktor);
  var lem = upahLembur_(emp, kat, (D.lembur[emp.id_karyawan] || []).filter(function (b) { var t = tgl_(b.tanggal); return t >= mulai && t <= akhir; }), D.aturan[emp.kategori] || (D.aturan[emp.kategori] = aturanLembur_(emp.kategori)));
  var cic = (D.cicilan[emp.id_karyawan] || []).filter(function (x) { return x.periode === periode; }), totalCic = 0; cic.forEach(function (x) { totalCic += num_(x.nominal); });
  var reim = (D.reimb[emp.id_karyawan] || []).filter(function (r) { return !r.dibayar_periode && tgl_(r.tgl_mulai) <= akhir; }), totalReim = 0; reim.forEach(function (r) { totalReim += num_(r.nominal); });
  var masa = tm ? Math.max(0, selisihHari_(tm, akhir) / 365.25) : 0;
  var v = { gaji_pokok: num_(emp.gaji_pokok), gaji_dasar: gajiDasar, tarif_harian: num_(emp.tarif_harian), hari_hadir: hadir, hari_terlambat: c.Terlambat, hari_alpa: c.Alpa, hari_izin: c.Izin, hari_sakit: c.Sakit, hari_cuti: c.Cuti, hari_kerja: hariKerja, jam_lembur: lem.jam, upah_lembur: lem.upah, total_pendapatan: 0, cicilan_pinjaman: totalCic, masa_kerja_tahun: Math.round(masa * 100) / 100 };
  var baris = [], pend = 0, pot = 0;
  baris.push({ kode: 'GAJI_DASAR', nama: harian ? 'Upah Harian' : 'Gaji Pokok', jenis: 'Pendapatan', jumlah: gajiDasar, ket: harian ? hadir + ' hari × ' + rupiah_(emp.tarif_harian) : (faktor < 1 ? 'Prorata ' + Math.round(faktor * 100) + '%' : '') }); pend += gajiDasar;
  if (lem.upah > 0) { baris.push({ kode: 'LEMBUR', nama: 'Upah Lembur', jenis: 'Pendapatan', jumlah: lem.upah, ket: lem.jam + ' jam' }); pend += lem.upah; }
  if (totalReim > 0) { baris.push({ kode: 'REIMB', nama: 'Reimbursement', jenis: 'Pendapatan', jumlah: Math.round(totalReim), ket: reim.length + ' klaim' }); pend += totalReim; }
  var komp = D.komponen.filter(function (k) { var b = String(k.berlaku_untuk_kategori || '*').trim(); return b === '' || b === '*' || b.split(',').map(function (x) { return x.trim(); }).indexOf(emp.kategori) >= 0 || (kat && b.split(',').map(function (x) { return x.trim().toLowerCase(); }).indexOf(String(kat.nama).toLowerCase()) >= 0); });
  var hitungKomp = function (jenis) {
    komp.filter(function (k) { return k.jenis === jenis; }).forEach(function (k) {
      var jml = 0, ket = ''; v.total_pendapatan = pend;
      try { if (k.metode === 'Tetap') jml = num_(k.nilai_atau_rumus); else if (k.metode === 'Persen') { jml = gajiDasar * num_(k.nilai_atau_rumus) / 100; ket = k.nilai_atau_rumus + '% dari ' + (harian ? 'upah' : 'gaji pokok'); } else { jml = evalRumus_(k.nilai_atau_rumus, v); ket = 'Rumus'; } }
      catch (e) { jml = 0; ket = 'Galat rumus: ' + e.message; }
      jml = Math.round(jml); if (jenis === 'Potongan') jml = Math.max(0, jml); if (jml === 0 && !/Galat/.test(ket)) return;
      baris.push({ kode: k.id_komponen, nama: k.nama, jenis: jenis, jumlah: jml, ket: ket }); if (jenis === 'Pendapatan') pend += jml; else pot += jml;
    });
  };
  hitungKomp('Pendapatan'); hitungKomp('Potongan');
  if (totalCic > 0) { baris.push({ kode: 'CICILAN', nama: 'Cicilan Pinjaman', jenis: 'Potongan', jumlah: totalCic, ket: cic.length + ' cicilan' }); pot += totalCic; }
  return { id_karyawan: emp.id_karyawan, periode: periode, rincian: baris, total_pendapatan: Math.round(pend), total_potongan: Math.round(pot), gaji_bersih: Math.round(pend - pot), hari_hadir: hadir, jam_lembur: lem.jam, lembur_rinci: lem.rinci };
}
function muatDataGaji_(periode) {
  var D = { kat: peta_('Kategori_Karyawan'), absen: {}, lembur: {}, aturan: {}, cicilan: {}, reimb: {}, hkBulan: {}, komponen: DB.where('Komponen_Gaji', function (k) { return bool_(k.aktif); }).sort(function (a, b) { return num_(a.urutan) - num_(b.urutan); }) };
  var mulai = periode + '-01', akhir = akhirBulan_(periode);
  DB.all('Absensi').forEach(function (r) { if (r.tipe_subjek !== 'Karyawan') return; var t = tgl_(r.tanggal); if (t >= mulai && t <= akhir) (D.absen[r.id_subjek] = D.absen[r.id_subjek] || []).push(r); });
  var png = peta_('Pengajuan');
  DB.all('Pengajuan_Anggota').forEach(function (a) { var p = png[a.id_pengajuan]; if (p && p.jenis === 'Lembur' && p.status === 'Disetujui' && a.status_anggota === 'Disetujui') (D.lembur[a.id_karyawan] = D.lembur[a.id_karyawan] || []).push(a); });
  var pj = peta_('Pinjaman'); DB.all('Cicilan_Pinjaman').forEach(function (c) { var p = pj[c.id_pinjaman]; if (p && c.status === 'Belum' && p.status === 'Aktif') (D.cicilan[p.id_karyawan] = D.cicilan[p.id_karyawan] || []).push(c); });
  DB.all('Pengajuan').forEach(function (r) { if (r.jenis === 'Reimbursement' && r.status === 'Disetujui' && !r.dibayar_periode) (D.reimb[r.pemohon_id] = D.reimb[r.pemohon_id] || []).push(r); });
  return D;
}
function karyawanGaji_(periode) { var akhir = akhirBulan_(periode); return DB.where('Karyawan', function (k) { return bool_(k.aktif) && tgl_(k.tgl_masuk) <= akhir && (num_(k.gaji_pokok) > 0 || num_(k.tarif_harian) > 0); }).sort(function (a, b) { return a.id_karyawan < b.id_karyawan ? -1 : 1; }); }
function periodeValid_(p) { return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(p || '')); }
function slipKe_(s) { var x = bersihRow_(s); try { x.rincian = JSON.parse(s.rincian_json || '[]'); } catch (e) { x.rincian = []; } delete x.rincian_json; return x; }

/* ---------- PDF slip ---------- */
function htmlSlip_(s, emp, logoData) {
  var r = []; try { r = JSON.parse(s.rincian_json); } catch (e) { }
  var tabel = function (j) { var t = r.filter(function (x) { return x.jenis === j; }); return t.map(function (x) { return '<tr><td>' + esc_(x.nama) + (x.ket ? '<br><small>' + esc_(x.ket) + '</small>' : '') + '</td><td style="text-align:right">' + rupiah_(x.jumlah) + '</td></tr>'; }).join('') || '<tr><td colspan="2">-</td></tr>'; };
  var per = s.periode, nm = BULAN_ID[+per.slice(5, 7) - 1] + ' ' + per.slice(0, 4);
  return '<html><body style="font-family:Arial,sans-serif;font-size:12px;color:#111;padding:24px"><table style="width:100%;border-bottom:3px solid #111;margin-bottom:12px"><tr><td>' + (logoData ? '<img src="' + logoData + '" style="height:48px">' : '') + '</td><td style="text-align:right"><b style="font-size:16px">' + esc_(setting_('NAMA_PERUSAHAAN')) + '</b><br>' + esc_(setting_('ALAMAT_PERUSAHAAN')) + '</td></tr></table>' +
    '<h2 style="margin:4px 0">SLIP GAJI — ' + esc_(nm) + '</h2><table style="width:100%;margin-bottom:10px"><tr><td>Nama: <b>' + esc_(emp.nama) + '</b></td><td>No. Karyawan: ' + esc_(emp.id_karyawan) + '</td></tr><tr><td>Jabatan: ' + esc_(emp.jabatan) + '</td><td>Departemen: ' + esc_(emp.departemen) + '</td></tr></table>' +
    '<table style="width:100%;border:2px solid #111;border-collapse:collapse"><tr><th style="text-align:left;background:#FFD93B;padding:5px">Pendapatan</th><th style="text-align:right;background:#FFD93B;padding:5px">Jumlah</th></tr>' + tabel('Pendapatan') + '<tr><td><b>Total Pendapatan</b></td><td style="text-align:right"><b>' + rupiah_(s.total_pendapatan) + '</b></td></tr>' +
    '<tr><th style="text-align:left;background:#FF4B3E;padding:5px">Potongan</th><th style="text-align:right;background:#FF4B3E;padding:5px">Jumlah</th></tr>' + tabel('Potongan') + '<tr><td><b>Total Potongan</b></td><td style="text-align:right"><b>' + rupiah_(s.total_potongan) + '</b></td></tr></table>' +
    '<h3 style="text-align:right;background:#2BC55E;padding:8px;margin-top:10px">GAJI BERSIH: ' + rupiah_(s.gaji_bersih) + '</h3><p style="font-size:10px;color:#555">Dokumen ini dicetak otomatis oleh HRMini dan sah tanpa tanda tangan.</p></body></html>';
}
function logoData_() { var id = setting_('LOGO_ID'); if (!id) return ''; var k = 'logo_' + id, hit = CacheX.get(k); if (hit) return hit.data; try { var b = bacaBerkas_(id); CacheX.put(k, { data: b.data }, 21600); return b.data; } catch (e) { return ''; } }

function reg_Gaji_() {
  defA_('rumus.uji', { roles: ['admin'] }, function (ctx, p) {
    var er = validasiRumus_(p.rumus); if (er) return { ok: false, galat: er }; var v = {}; VAR_RUMUS.forEach(function (k) { v[k] = num_((p.contoh || {})[k]); });
    return { ok: true, hasil: Math.round(evalRumus_(p.rumus, v)), variabel: VAR_RUMUS };
  });
  defA_('gaji.preview', { roles: ['admin'] }, function (ctx, p) {
    wajib_(p, ['periode']); if (!periodeValid_(p.periode)) throw galat_('VALIDATION', 'Periode harus yyyy-MM.'); var D = muatDataGaji_(p.periode), daftar = karyawanGaji_(p.periode);
    if (p.id_karyawan) daftar = daftar.filter(function (k) { return k.id_karyawan === p.id_karyawan; }); var peg = peta_('Karyawan');
    return { periode: p.periode, total: daftar.length, hasil: daftar.slice(0, 40).map(function (k) { var h = hitungSlip_(k, p.periode, D); h.nama = k.nama; return h; }) };
  });
  defA_('gaji.hitung', { roles: ['admin'], tulis: true }, function (ctx, p) {                // satu bagian (chunk); klien mengulang sampai selesai
    wajib_(p, ['periode']); if (!periodeValid_(p.periode)) throw galat_('VALIDATION', 'Periode harus yyyy-MM.');
    var off = Math.max(0, Math.round(num_(p.offset))), lim = Math.min(200, Math.max(10, Math.round(num_(p.limit)) || 100)), daftar = karyawanGaji_(p.periode), D = muatDataGaji_(p.periode), bagian = daftar.slice(off, off + lim);
    var ada = {}; DB.all('Slip_Gaji').forEach(function (s) { if (s.periode === p.periode) ada[s.id_karyawan] = s; }); var baru = 0, ubah = 0, kunci = 0, now = sekarang_();
    bagian.forEach(function (k) {
      var s = ada[k.id_karyawan]; if (s && s.status === 'Final') { kunci++; return; }
      var h = hitungSlip_(k, p.periode, D), f = { rincian_json: JSON.stringify(h.rincian), total_pendapatan: h.total_pendapatan, total_potongan: h.total_potongan, gaji_bersih: h.gaji_bersih, hari_hadir: h.hari_hadir, jam_lembur: h.jam_lembur, dihitung_pada: now };
      if (s) { DB.ubah('Slip_Gaji', s.id_slip, f); ubah++; } else { f.id_karyawan = k.id_karyawan; f.periode = p.periode; f.status = 'Draft'; DB.tambah('Slip_Gaji', f); baru++; }
    });
    var berikut = off + bagian.length; audit_(ctx, 'hitung', 'gaji', p.periode, { offset: off, baru: baru, ubah: ubah });
    return { total: daftar.length, diproses: bagian.length, baru: baru, diperbarui: ubah, terkunci: kunci, offset_berikut: berikut, selesai: berikut >= daftar.length };
  });
  defA_('gaji.finalkan', { roles: ['admin'], tulis: true }, function (ctx, p) {
    wajib_(p, ['periode']); if (!periodeValid_(p.periode)) throw galat_('VALIDATION', 'Periode harus yyyy-MM.');
    var draft = DB.where('Slip_Gaji', function (s) { return s.periode === p.periode && s.status === 'Draft'; }); if (!draft.length) throw galat_('VALIDATION', 'Tidak ada slip Draft untuk periode ini. Hitung dulu.');
    var ids = {}; draft.forEach(function (s) { ids[s.id_karyawan] = 1; }); var pj = peta_('Pinjaman'), akhir = akhirBulan_(p.periode), lunas = 0, reim = 0;
    DB.all('Cicilan_Pinjaman').forEach(function (c) { var x = pj[c.id_pinjaman]; if (x && c.periode === p.periode && c.status === 'Belum' && x.status === 'Aktif' && ids[x.id_karyawan]) { DB.ubah('Cicilan_Pinjaman', c.id, { status: 'Terpotong' }); var sisa = Math.max(0, num_(x.sisa) - num_(c.nominal)); DB.ubah('Pinjaman', x.id_pinjaman, { sisa: sisa, status: sisa <= 0 ? 'Lunas' : 'Aktif' }); x.sisa = sisa; if (sisa <= 0) lunas++; } });
    DB.all('Pengajuan').forEach(function (r) { if (r.jenis === 'Reimbursement' && r.status === 'Disetujui' && !r.dibayar_periode && tgl_(r.tgl_mulai) <= akhir && ids[r.pemohon_id]) { DB.ubah('Pengajuan', r.id_pengajuan, { dibayar_periode: p.periode }); reim++; } });
    var peg = peta_('Karyawan'); draft.forEach(function (s) { DB.ubah('Slip_Gaji', s.id_slip, { status: 'Final' }); });
    if (setting_('SLIP_GAJI_AKTIF') !== 'off') kirimNotifBatch_('SLIP_TERBIT', draft.filter(function (s) { var k = peg[s.id_karyawan]; return k && fiturOrang_(k).slip; }).map(function (s) { var k = peg[s.id_karyawan]; return { penerima: { nama: k.nama, hp: k.no_hp, email: k.email }, vars: { periode: BULAN_ID[+p.periode.slice(5, 7) - 1] + ' ' + p.periode.slice(0, 4) }, refId: s.id_slip }; }));
    audit_(ctx, 'finalkan', 'gaji', p.periode, { slip: draft.length, pinjaman_lunas: lunas, reimbursement: reim }); return { slip: draft.length, pinjaman_lunas: lunas, reimbursement_dibayar: reim };
  });
  var slipBoleh = function (ctx) { if (!slipAktifUntuk_(ctx.u)) throw galat_('FORBIDDEN', 'Menu slip gaji sedang dinonaktifkan untuk akun Anda. Hubungi Admin HR.'); };
  defA_('slip.list', { roles: ['admin', 'karyawan'], cache: true }, function (ctx, p) {
    slipBoleh(ctx); var admin = adalahAdmin_(ctx.u) && !p.saya, peg = peta_('Karyawan');
    var rows = DB.all('Slip_Gaji').filter(function (s) { if (admin) return !p.periode || s.periode === p.periode; return s.id_karyawan === ctx.u.id && s.status === 'Final'; });
    return rows.map(function (s) { var k = peg[s.id_karyawan] || {}; return { id_slip: s.id_slip, id_karyawan: s.id_karyawan, nama: k.nama || '', departemen: k.departemen || '', periode: s.periode, total_pendapatan: num_(s.total_pendapatan), total_potongan: num_(s.total_potongan), gaji_bersih: num_(s.gaji_bersih), status: s.status, hari_hadir: s.hari_hadir, jam_lembur: s.jam_lembur }; })
      .sort(function (a, b) { return a.periode === b.periode ? (a.nama < b.nama ? -1 : 1) : (a.periode < b.periode ? 1 : -1); });
  });
  defA_('slip.get', { roles: ['admin', 'karyawan'] }, function (ctx, p) {
    wajib_(p, ['id']); slipBoleh(ctx); var s = DB.get('Slip_Gaji', p.id); if (!s) throw galat_('NOT_FOUND', 'Slip tidak ditemukan.');
    if (!adalahAdmin_(ctx.u) && !(s.id_karyawan === ctx.u.id && s.status === 'Final')) throw galat_('FORBIDDEN', 'Anda tidak berhak melihat slip ini.');
    var out = slipKe_(s), k = DB.get('Karyawan', s.id_karyawan) || {}; out.nama = k.nama; out.jabatan = k.jabatan; out.departemen = k.departemen; return out;
  });
  defA_('slip.pdf', { roles: ['admin', 'karyawan'], tulis: true, pra: function (ctx, p) {
    wajib_(p, ['id']); slipBoleh(ctx); var s = DB.get('Slip_Gaji', p.id); if (!s) throw galat_('NOT_FOUND', 'Slip tidak ditemukan.');
    if (!adalahAdmin_(ctx.u) && !(s.id_karyawan === ctx.u.id && s.status === 'Final')) throw galat_('FORBIDDEN', 'Anda tidak berhak mengunduh slip ini.');
    if (s.pdf_id && s.status === 'Final') { p._pid = s.pdf_id; return p; }
    var emp = DB.get('Karyawan', s.id_karyawan) || {}, blob = Utilities.newBlob(htmlSlip_(s, emp, logoData_()), 'text/html', 'slip.html').getAs('application/pdf');
    blob.setName('Slip-' + s.periode + '-' + s.id_karyawan + '.pdf'); p._pid = folder_('Slip_Gaji/' + s.periode).createFile(blob).getId(); p._baru = true; return p; } }, function (ctx, p) {
    var s = DB.get('Slip_Gaji', p.id); if (p._baru && s.status === 'Final') DB.ubah('Slip_Gaji', p.id, { pdf_id: p._pid });
    var b = bacaBerkas_(p._pid); audit_(ctx, 'unduh_slip', 'gaji', p.id, {}); return b;
  });
  defA_('slip.hapus_draft', { roles: ['admin'], tulis: true }, function (ctx, p) {
    wajib_(p, ['periode']); var n = 0; DB.where('Slip_Gaji', function (s) { return s.periode === p.periode && s.status === 'Draft'; }).forEach(function (s) { DB.hapus('Slip_Gaji', s.id_slip); n++; }); audit_(ctx, 'hapus_draft', 'gaji', p.periode, { jumlah: n }); return { dihapus: n };
  });

  /* ---- Pinjaman ---- */
  defA_('pinjaman.list', { roles: ['admin', 'karyawan'], cache: true }, function (ctx, p) {
    var peg = peta_('Karyawan'), admin = adalahAdmin_(ctx.u) && !p.saya, cic = kelompok_('Cicilan_Pinjaman', 'id_pinjaman');
    return DB.all('Pinjaman').filter(function (x) { return admin || x.id_karyawan === ctx.u.id; }).map(function (x) { var o = bersihRow_(x); o.nama = (peg[x.id_karyawan] || {}).nama || ''; o.cicilan = (cic[x.id_pinjaman] || []).map(bersihRow_).sort(function (a, b) { return a.periode < b.periode ? -1 : 1; }); return o; });
  });
  defA_('pinjaman.simpan', { roles: ['admin'], tulis: true }, function (ctx, p) {
    wajib_(p, ['id_karyawan', 'pokok', 'tenor_bulan']); if (!DB.get('Karyawan', p.id_karyawan)) throw galat_('NOT_FOUND', 'Karyawan tidak ditemukan.');
    var pk = num_(p.pokok), tn = Math.round(num_(p.tenor_bulan)); if (pk <= 0 || tn < 1 || tn > 60) throw galat_('VALIDATION', 'Pokok > 0 dan tenor 1–60 bulan.');
    var pj = DB.tambah('Pinjaman', { id_karyawan: p.id_karyawan, id_pengajuan: '', pokok: pk, tenor_bulan: tn, cicilan_per_bulan: Math.ceil(pk / tn), sisa: pk, status: 'Aktif', tgl_mulai: ctx.tgl });
    buatJadwalPinjaman_(pj.id_pinjaman, pk, tn, periodeBerikut_(ctx.tgl)); audit_(ctx, 'tambah', 'pinjaman', pj.id_pinjaman, { pk: pk, tn: tn }); return bersihRow_(pj);
  });
  defA_('pinjaman.hapus', { roles: ['admin'], tulis: true }, function (ctx, p) {
    wajib_(p, ['id']); var cic = DB.where('Cicilan_Pinjaman', function (c) { return c.id_pinjaman === p.id; }); if (cic.some(function (c) { return c.status === 'Terpotong'; })) throw galat_('CONFLICT', 'Pinjaman sudah mulai dipotong. Tidak dapat dihapus.');
    cic.forEach(function (c) { DB.hapus('Cicilan_Pinjaman', c.id); }); DB.hapus('Pinjaman', p.id); audit_(ctx, 'hapus', 'pinjaman', p.id, {}); return { ok: true };
  });
}

/* ===== Rekrut.gs ===== */
/* ============================================================================
   Rekrut.gs — Lowongan, applicant tracking (Baru → Screening → Interview → Offering → Diterima/Ditolak),
   konversi pelamar → karyawan (1 klik), checklist onboarding. Juga: SOP, Evaluasi, Pengumuman (Konten).
   ============================================================================ */
var TAHAP = ['Baru', 'Screening', 'Interview', 'Offering', 'Diterima', 'Ditolak'];
var TAHAP_LOLOS = ['Interview', 'Offering', 'Diterima'];          // yang boleh dilihat Approver

function reg_Rekrut_() {
  crud_('lowongan', 'Lowongan', { baca: ['admin', 'approver'], wajib: ['posisi'], urut: function (a, b) { return a.tgl_buka < b.tgl_buka ? 1 : -1; },
    validasi: function (ctx, d, ada) { normNum_(d, ['jumlah_dibutuhkan']); if (!ada) { d.status = d.status || 'Buka'; d.tgl_buka = d.tgl_buka || ctx.tgl; d.jumlah_dibutuhkan = d.jumlah_dibutuhkan || 1; } if (d.status && ['Buka', 'Tutup'].indexOf(d.status) < 0) throw galat_('VALIDATION', 'Status: Buka atau Tutup.'); },
    perkaya: function (x) { x.pelamar = DB.where('Pelamar', function (p) { return p.id_lowongan === x.id_lowongan; }).length; },
    bolehHapus: function (ctx, r) { adaDipakai_('Pelamar', 'id_lowongan', r.id_lowongan, 'Lowongan masih punya pelamar. Tutup saja.'); } });
  defA_('pelamar.list', { roles: ['admin', 'approver'], cache: true }, function (ctx, p) {
    var lw = peta_('Lowongan'), admin = adalahAdmin_(ctx.u);
    return DB.all('Pelamar').filter(function (r) { return (admin || TAHAP_LOLOS.indexOf(r.tahap) >= 0) && (!p.id_lowongan || r.id_lowongan === p.id_lowongan); })
      .map(function (r) { var x = bersihRow_(r); x.posisi = lw[r.id_lowongan] ? lw[r.id_lowongan].posisi : ''; x.cv = !!r.cv_id; delete x.cv_id; if (!admin) { delete x.catatan; } return x; });
  });
  defA_('pelamar.simpan', { roles: ['admin'], tulis: true, pra: function (ctx, p) { if (p.cv) p._cv = simpanBerkas_('CV_Pelamar', 'CV-' + (p.nama || 'pelamar'), p.cv); return p; } }, function (ctx, p) {
    wajib_(p, ['nama', 'id_lowongan']); if (!DB.get('Lowongan', p.id_lowongan)) throw galat_('VALIDATION', 'Lowongan tidak ditemukan.', { id_lowongan: 'Tidak ditemukan' });
    var d = hanyaKolom_('Pelamar', p), ada = p.id_pelamar ? DB.get('Pelamar', p.id_pelamar) : null; delete d.cv_id; delete d.id_karyawan; normNum_(d, ['skor']);
    if (d.skor !== undefined && d.skor !== '' && (d.skor < 0 || d.skor > 100)) throw galat_('VALIDATION', 'Skor 0–100.', { skor: 'Di luar rentang' });
    if (d.email && !emailValid_(d.email)) throw galat_('VALIDATION', 'Format email tidak valid.', { email: 'Tidak valid' });
    if (d.tahap && TAHAP.indexOf(d.tahap) < 0) throw galat_('VALIDATION', 'Tahap tidak valid.');
    if (p._cv) { d.cv_id = p._cv; if (ada && ada.cv_id) hapusBerkas_(ada.cv_id); }
    var r; if (ada) { delete d[PK.Pelamar]; r = DB.ubah('Pelamar', ada.id_pelamar, d); } else { d.tahap = d.tahap || 'Baru'; r = DB.tambah('Pelamar', d); }
    audit_(ctx, ada ? 'ubah' : 'tambah', 'pelamar', r.id_pelamar, { nama: r.nama }); return bersihRow_(r);
  });
  defA_('pelamar.tahap', { roles: ['admin'], tulis: true }, function (ctx, p) {
    wajib_(p, ['id', 'tahap']); if (TAHAP.indexOf(p.tahap) < 0) throw galat_('VALIDATION', 'Tahap tidak valid.'); var r = DB.get('Pelamar', p.id); if (!r) throw galat_('NOT_FOUND', 'Pelamar tidak ditemukan.');
    if (r.id_karyawan) throw galat_('CONFLICT', 'Pelamar sudah dikonversi menjadi karyawan.'); DB.ubah('Pelamar', p.id, { tahap: p.tahap }); audit_(ctx, 'pindah_tahap', 'pelamar', p.id, { dari: r.tahap, ke: p.tahap }); return { ok: true };
  });
  defA_('pelamar.hapus', { roles: ['admin'], tulis: true }, function (ctx, p) { wajib_(p, ['id']); var r = DB.get('Pelamar', p.id); if (!r) throw galat_('NOT_FOUND', 'Pelamar tidak ditemukan.'); hapusBerkas_(r.cv_id); DB.hapus('Pelamar', p.id); audit_(ctx, 'hapus', 'pelamar', p.id, {}); return { ok: true }; });
  defA_('pelamar.cv', { roles: ['admin'] }, function (ctx, p) { wajib_(p, ['id']); var r = DB.get('Pelamar', p.id); if (!r || !r.cv_id) throw galat_('NOT_FOUND', 'CV tidak ada.'); return bacaBerkas_(r.cv_id); });
  defA_('pelamar.konversi', { roles: ['admin'], tulis: true }, function (ctx, p) {                    // data terisi dari pelamar; admin melengkapi sisanya
    wajib_(p, ['id', 'jabatan', 'tgl_masuk']); var r = DB.get('Pelamar', p.id); if (!r) throw galat_('NOT_FOUND', 'Pelamar tidak ditemukan.'); if (r.id_karyawan) throw galat_('CONFLICT', 'Pelamar sudah dikonversi.');
    var lw = DB.get('Lowongan', r.id_lowongan) || {}, data = Object.assign({ nama: r.nama, email: r.email, no_hp: r.kontak, jabatan: lw.posisi || p.jabatan, departemen: lw.departemen || '' }, p); delete data.id; delete data.id_pelamar;
    if (!data.email) throw galat_('VALIDATION', 'Email pelamar kosong. Lengkapi email lebih dulu.', { email: 'Wajib diisi' });
    var res = CC.A['kar.simpan'].fn(ctx, data);                                                       // pakai validasi & pembuatan akun yang sama
    if (r.cv_id) DB.tambah('Dokumen_Karyawan', { id_karyawan: res.karyawan.id_karyawan, jenis: 'CV', nama_file: 'CV ' + r.nama, file_id: r.cv_id, tgl_upload: ctx.tgl, tgl_kadaluarsa: '' });
    DB.ubah('Pelamar', p.id, { tahap: 'Diterima', id_karyawan: res.karyawan.id_karyawan }); audit_(ctx, 'konversi', 'pelamar', p.id, { id_karyawan: res.karyawan.id_karyawan }); return res;
  });

  /* ---- Onboarding ---- */
  defA_('onboarding.list', { roles: ['admin'], cache: true }, function () {
    var peg = peta_('Karyawan'), per = {};
    DB.all('Checklist_Onboarding').forEach(function (c) { var o = per[c.id_karyawan] = per[c.id_karyawan] || { id_karyawan: c.id_karyawan, nama: (peg[c.id_karyawan] || {}).nama || c.id_karyawan, jabatan: (peg[c.id_karyawan] || {}).jabatan || '', tgl_masuk: tgl_((peg[c.id_karyawan] || {}).tgl_masuk), item: [], selesai: 0 }; o.item.push(bersihRow_(c)); if (c.status === 'Selesai') o.selesai++; });
    return Object.keys(per).map(function (k) { var o = per[k]; o.total = o.item.length; o.persen = o.total ? Math.round(o.selesai / o.total * 100) : 0; return o; }).sort(function (a, b) { return a.persen - b.persen; });
  });
  defA_('onboarding.toggle', { roles: ['admin'], tulis: true }, function (ctx, p) {
    wajib_(p, ['id']); var c = DB.get('Checklist_Onboarding', p.id); if (!c) throw galat_('NOT_FOUND', 'Item tidak ditemukan.'); var sel = bool_(p.selesai);
    DB.ubah('Checklist_Onboarding', p.id, { status: sel ? 'Selesai' : 'Belum', tgl_selesai: sel ? ctx.tgl : '' }); audit_(ctx, 'centang', 'onboarding', p.id, { selesai: sel }); return { ok: true };
  });
  defA_('onboarding.tambah', { roles: ['admin'], tulis: true }, function (ctx, p) {
    wajib_(p, ['id_karyawan', 'item']); if (!DB.get('Karyawan', p.id_karyawan)) throw galat_('NOT_FOUND', 'Karyawan tidak ditemukan.');
    var r = DB.tambah('Checklist_Onboarding', { id_karyawan: p.id_karyawan, item: String(p.item).slice(0, 120), kategori: p.kategori || 'Dokumen', status: 'Belum' }); return bersihRow_(r);
  });
  defA_('onboarding.hapus', { roles: ['admin'], tulis: true }, function (ctx, p) { wajib_(p, ['id']); DB.hapus('Checklist_Onboarding', p.id); return { ok: true }; });
}

/* ============================== Konten: SOP, Evaluasi, Pengumuman ============================== */
function reg_Konten_() {
  var SEMUA = ['admin', 'approver', 'karyawan', 'pkl'];
  crud_('sop', 'SOP', { baca: SEMUA, wajib: ['judul'], urut: function (a, b) { return a.judul < b.judul ? -1 : 1; },
    pra: function (ctx, p) { if (p.file) p._fid = simpanBerkas_('SOP', p.judul || 'sop', p.file); return p; },
    validasi: function (ctx, d, ada, p) { if (d.isi !== undefined) d.isi = bersihHtml_(d.isi); if (p._fid) { d.file_id = p._fid; if (ada && ada.file_id) hapusBerkas_(ada.file_id); } if (d.tgl_berlaku && !tglValid_(d.tgl_berlaku)) throw galat_('VALIDATION', 'Tanggal berlaku harus yyyy-MM-dd.', { tgl_berlaku: 'Format salah' }); if (!ada) d.versi = d.versi || '1.0'; if (!d.isi && !d.file_id && !(ada && (ada.isi || ada.file_id))) throw galat_('VALIDATION', 'Isi SOP atau berkas wajib diisi.', { isi: 'Wajib diisi' }); },
    perkaya: function (x) { x.ada_file = !!x.file_id; delete x.file_id; } });
  defA_('sop.unduh', { roles: SEMUA }, function (ctx, p) { wajib_(p, ['id']); var r = DB.get('SOP', p.id); if (!r || !r.file_id) throw galat_('NOT_FOUND', 'Berkas tidak ada.'); return bacaBerkas_(r.file_id); });

  /* Evaluasi: Admin semua; Approver tim (CRU); Karyawan hanya miliknya (R) */
  defA_('evaluasi.list', { roles: ['admin', 'approver', 'karyawan'], cache: true }, function (ctx, p) {
    var peg = peta_('Karyawan'), u = ctx.u, t = adalahAdmin_(u) ? null : setDari_(tim_(u.id));
    return DB.all('Evaluasi').filter(function (e) { if (adalahAdmin_(u)) return true; if (e.id_karyawan === u.id) return true; return !!(adaPeran_(u, ['approver']) && t && t[e.id_karyawan]); })
      .map(function (e) { var x = bersihRow_(e); x.nama = (peg[e.id_karyawan] || {}).nama || ''; x.penilai_nama = (peg[e.penilai_id] || {}).nama || e.penilai_id; return x; }).sort(function (a, b) { return a.periode < b.periode ? 1 : -1; });
  });
  defA_('evaluasi.simpan', { roles: ['admin', 'approver'], tulis: true }, function (ctx, p) {
    wajib_(p, ['id_karyawan', 'periode', 'skor']); if (!DB.get('Karyawan', p.id_karyawan)) throw galat_('NOT_FOUND', 'Karyawan tidak ditemukan.');
    if (!adalahAdmin_(ctx.u) && tim_(ctx.u.id).indexOf(p.id_karyawan) < 0) throw galat_('FORBIDDEN', 'Approver hanya dapat menilai anggota timnya.');
    var skor = num_(p.skor); if (skor < 0 || skor > 100) throw galat_('VALIDATION', 'Skor 0–100.', { skor: 'Di luar rentang' }); var ada = p.id_eval ? DB.get('Evaluasi', p.id_eval) : null;
    if (ada && !adalahAdmin_(ctx.u) && ada.penilai_id !== ctx.u.id) throw galat_('FORBIDDEN', 'Hanya penilai asli atau Admin yang dapat mengubah.');
    var d = { id_karyawan: p.id_karyawan, periode: String(p.periode).slice(0, 20), skor: skor, catatan: String(p.catatan || '').slice(0, 800) }, r;
    if (ada) r = DB.ubah('Evaluasi', ada.id_eval, d); else { d.penilai_id = ctx.u.id; r = DB.tambah('Evaluasi', d); } audit_(ctx, ada ? 'ubah' : 'tambah', 'evaluasi', r.id_eval, { skor: skor }); return bersihRow_(r);
  });
  defA_('evaluasi.hapus', { roles: ['admin', 'approver'], tulis: true }, function (ctx, p) {
    wajib_(p, ['id']); var e = DB.get('Evaluasi', p.id); if (!e) throw galat_('NOT_FOUND', 'Data tidak ditemukan.'); if (!adalahAdmin_(ctx.u) && e.penilai_id !== ctx.u.id) throw galat_('FORBIDDEN', 'Tidak diizinkan.'); DB.hapus('Evaluasi', p.id); audit_(ctx, 'hapus', 'evaluasi', p.id, {}); return { ok: true };
  });

  /* Pengumuman: target Semua/Lokasi/Departemen/Orang/Peran + jadwal tayang; Approver terbatas ke timnya */
  defA_('pengumuman.list', { roles: SEMUA, cache: true }, function (ctx) {
    var peg = peta_('Karyawan'); return pengumumanUntuk_(ctx.u, ctx.tgl).map(function (g) { var x = bersihRow_(g); x.pembuat = (peg[g.dibuat_oleh] || {}).nama || g.dibuat_oleh; x.bisa_ubah = adalahAdmin_(ctx.u) || g.dibuat_oleh === ctx.u.id; return x; }).sort(function (a, b) { return a.dibuat_pada < b.dibuat_pada ? 1 : -1; });
  });
  defA_('pengumuman.simpan', { roles: ['admin', 'approver'], tulis: true }, function (ctx, p) {
    wajib_(p, ['judul', 'isi']); var ada = p.id_pengumuman ? DB.get('Pengumuman', p.id_pengumuman) : null;
    if (ada && !adalahAdmin_(ctx.u) && ada.dibuat_oleh !== ctx.u.id) throw galat_('FORBIDDEN', 'Hanya pembuat atau Admin yang dapat mengubah.');
    var d = { judul: String(p.judul).slice(0, 140), isi: String(p.isi).slice(0, 3000), target: p.target || 'Semua', target_nilai: Array.isArray(p.target_nilai) ? p.target_nilai.join(',') : String(p.target_nilai || ''), tgl_mulai: tgl_(p.tgl_mulai), tgl_selesai: tgl_(p.tgl_selesai) };
    if (['Semua', 'Lokasi', 'Departemen', 'Orang', 'Peran'].indexOf(d.target) < 0) throw galat_('VALIDATION', 'Target tidak valid.');
    if (d.target !== 'Semua' && !d.target_nilai) throw galat_('VALIDATION', 'Pilih sasaran pengumuman.', { target_nilai: 'Wajib diisi' });
    ['tgl_mulai', 'tgl_selesai'].forEach(function (k) { if (d[k] && !tglValid_(d[k])) throw galat_('VALIDATION', 'Tanggal harus yyyy-MM-dd.', { [k]: 'Format salah' }); }); if (d.tgl_mulai && d.tgl_selesai && d.tgl_selesai < d.tgl_mulai) throw galat_('VALIDATION', 'Tanggal selesai sebelum mulai.', { tgl_selesai: 'Sebelum mulai' });
    if (!adalahAdmin_(ctx.u)) {                                                                       // Approver: hanya Orang di dalam timnya
      var t = tim_(ctx.u.id); if (d.target !== 'Orang' || !d.target_nilai.split(',').every(function (x) { return t.indexOf(x.trim()) >= 0; })) throw galat_('FORBIDDEN', 'Approver hanya dapat mengirim pengumuman ke anggota timnya (target: Orang).');
    }
    var r; if (ada) r = DB.ubah('Pengumuman', ada.id_pengumuman, d); else { d.dibuat_oleh = ctx.u.id; r = DB.tambah('Pengumuman', d); }
    audit_(ctx, ada ? 'ubah' : 'tambah', 'pengumuman', r.id_pengumuman, { judul: d.judul }); return bersihRow_(r);
  });
  defA_('pengumuman.hapus', { roles: ['admin', 'approver'], tulis: true }, function (ctx, p) {
    wajib_(p, ['id']); var g = DB.get('Pengumuman', p.id); if (!g) throw galat_('NOT_FOUND', 'Data tidak ditemukan.'); if (!adalahAdmin_(ctx.u) && g.dibuat_oleh !== ctx.u.id) throw galat_('FORBIDDEN', 'Tidak diizinkan.'); DB.hapus('Pengumuman', p.id); audit_(ctx, 'hapus', 'pengumuman', p.id, {}); return { ok: true };
  });
}

/* ===== DE_Render.gs ===== */
/* ============================================================================
   DE_Render.gs — Mesin template dokumen (gaya gas-doc-engine). MURNI: tanpa layanan GAS, sehingga berkas yang
   sama dipakai server (render final) dan peramban (pratinjau langsung). Disalin ke frontend/js/de-render.js oleh skrip build.
   Sintaks: {{ KUNCI }}, {{ KUNCI | pengubah:arg | ... }}, {{ ?SYARAT }}…{{ /SYARAT }}, {{ #BLOK }}…{{ /BLOK }}
   Pengubah: kapital, kecil, judul, rupiah, ribuan, terbilang[:rupiah], tanggal:dd MMMM yyyy, bawaan:teks
   ============================================================================ */
var DE = (function () {
  var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var HRI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  var ROM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  var SISTEM = ['NOMOR', 'TANGGAL', 'TAHUN', 'BULAN_ROMAWI', 'KODE_VERIFIKASI', 'URL_VERIFIKASI', 'QR', 'LOGO', 'INSTITUSI_NAMA', 'INSTITUSI_ALAMAT', 'NAMA_PEJABAT', 'JABATAN_PEJABAT'];
  var KARY = ['NAMA', 'NIK', 'JABATAN', 'DEPARTEMEN', 'TGL_MASUK', 'TGL_AKHIR_KONTRAK', 'TGL_LAHIR', 'ALAMAT', 'GAJI_POKOK', 'NO_KARYAWAN', 'KATEGORI', 'LOKASI', 'MASA_KERJA', 'EMAIL', 'NO_HP', 'ATASAN'];
  var RAW = ['LOGO', 'QR', 'ISI_HTML'];
  var SAT = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];

  function tb(n) {
    n = Math.floor(n);
    if (n < 12) return SAT[n]; if (n < 20) return tb(n - 10) + ' belas';
    if (n < 100) return tb(Math.floor(n / 10)) + ' puluh' + (n % 10 ? ' ' + tb(n % 10) : '');
    if (n < 200) return 'seratus' + (n - 100 ? ' ' + tb(n - 100) : '');
    if (n < 1000) return tb(Math.floor(n / 100)) + ' ratus' + (n % 100 ? ' ' + tb(n % 100) : '');
    if (n < 2000) return 'seribu' + (n - 1000 ? ' ' + tb(n - 1000) : '');
    if (n < 1e6) return tb(Math.floor(n / 1000)) + ' ribu' + (n % 1000 ? ' ' + tb(n % 1000) : '');
    if (n < 1e9) return tb(Math.floor(n / 1e6)) + ' juta' + (n % 1e6 ? ' ' + tb(n % 1e6) : '');
    if (n < 1e12) return tb(Math.floor(n / 1e9)) + ' miliar' + (n % 1e9 ? ' ' + tb(n % 1e9) : '');
    return tb(Math.floor(n / 1e12)) + ' triliun' + (n % 1e12 ? ' ' + tb(n % 1e12) : '');
  }
  function terbilang(n, rupiah) { n = Math.round(Number(n) || 0); var s = n === 0 ? 'nol' : (n < 0 ? 'minus ' + tb(-n) : tb(n)); return s + (rupiah ? ' rupiah' : ''); }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function ribuan(n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function adaTgl(s) { return /^\d{4}-\d{2}-\d{2}/.test(String(s)); }
  function fmtTgl(s, f) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s)); if (!m) return String(s); f = f || 'd MMMM yyyy';
    var Y = +m[1], M = +m[2] - 1, D = +m[3], wd = new Date(Date.UTC(Y, M, D)).getUTCDay();
    return f.replace(/EEEE|MMMM|MMM|yyyy|yy|dd|d|MM|M/g, function (t) { switch (t) { case 'EEEE': return HRI[wd]; case 'MMMM': return BLN[M]; case 'MMM': return BLN[M].slice(0, 3); case 'yyyy': return String(Y); case 'yy': return String(Y).slice(2); case 'dd': return p2(D); case 'd': return String(D); case 'MM': return p2(M + 1); default: return String(M + 1); } });
  }
  function judul(s) { return String(s).toLowerCase().replace(/(^|\s)(\S)/g, function (a, b, c) { return b + c.toUpperCase(); }); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function hurufBesar(k) { return String(k).toUpperCase(); }
  function ujiKunci(k) { return /^[A-Za-z_][A-Za-z0-9_]*$/.test(k); }

  function parseEkspresi(expr) {
    var p = String(expr).split('|').map(function (x) { return x.trim(); }), k = p.shift(), mods = p.map(function (m) { var i = m.indexOf(':'); return i < 0 ? { n: m.toLowerCase(), a: '' } : { n: m.slice(0, i).trim().toLowerCase(), a: m.slice(i + 1) }; });
    return { kunci: k, mods: mods };
  }
  function terapkan(v, mods, kunci) {
    var bawaan = null, tglMod = false, hasil = v === undefined || v === null ? '' : v;
    mods.forEach(function (m) { if (m.n === 'bawaan') bawaan = m.a; if (m.n === 'tanggal') tglMod = true; });
    if (hasil === '' || hasil === false) { if (bawaan !== null) return bawaan; return ''; }
    mods.forEach(function (m) {
      switch (m.n) {
        case 'kapital': hasil = String(hasil).toUpperCase(); break; case 'kecil': hasil = String(hasil).toLowerCase(); break; case 'judul': hasil = judul(hasil); break;
        case 'rupiah': hasil = 'Rp' + ribuan(hasil); break; case 'ribuan': hasil = ribuan(hasil); break;
        case 'terbilang': hasil = terbilang(hasil, /rupiah/i.test(m.a)); break; case 'tanggal': hasil = fmtTgl(hasil, m.a || 'd MMMM yyyy'); break;
      }
    });
    if (!tglMod && /^(TGL|TANGGAL)/i.test(kunci) && adaTgl(hasil) && String(hasil).length <= 19) hasil = fmtTgl(hasil);
    return hasil;
  }
  function peta(data) { var m = {}; Object.keys(data || {}).forEach(function (k) { m[hurufBesar(k)] = data[k]; }); return m; }

  var RX_BLOK = /\{\{\s*([?#])\s*([A-Za-z_][A-Za-z0-9_]*)\s*\}\}([\s\S]*?)\{\{\s*\/\s*\2\s*\}\}/;
  function render(html, data, dalamBaris) {
    var h = String(html || ''), guard = 0, m, pm = peta(data);
    while ((m = RX_BLOK.exec(h)) && guard++ < 200) {
      var tipe = m[1], nama = hurufBesar(m[2]), isi = m[3], v = pm[nama], out = '';
      if (tipe === '?') out = v && v !== 'false' && v !== '0' && !(Array.isArray(v) && !v.length) ? isi : '';
      else if (Array.isArray(v)) out = v.map(function (row, i) { var d2 = {}; Object.keys(data).forEach(function (k) { d2[k] = data[k]; }); Object.keys(row || {}).forEach(function (k) { d2[k] = row[k]; }); d2.NO = i + 1; return render(isi, d2, true); }).join('');
      h = h.slice(0, m.index) + out + h.slice(m.index + m[0].length);
    }
    return h.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, function (all, expr) {
      if (/^[?#\/]/.test(expr)) return all; var e = parseEkspresi(expr); if (!ujiKunci(e.kunci)) return all;
      var K = hurufBesar(e.kunci), v = pm[K], val = terapkan(v, e.mods, K);
      if (RAW.indexOf(K) >= 0) return String(val);
      return esc(val).replace(/\r?\n/g, '<br>');
    });
  }
  function pindai(teks) {
    var t = String(teks || ''), kunci = [], blok = {}, syarat = {}, guard = 0, m;
    while ((m = RX_BLOK.exec(t)) && guard++ < 200) { if (m[1] === '#') blok[hurufBesar(m[2])] = 1; else syarat[hurufBesar(m[2])] = 1; t = t.slice(0, m.index) + (m[1] === '?' ? m[3] : '') + t.slice(m.index + m[0].length); }
    var seen = {}, field = [], dipakai = [];
    (t.match(/\{\{\s*[^{}]+?\s*\}\}/g) || []).forEach(function (x) {
      var expr = x.replace(/^\{\{\s*|\s*\}\}$/g, ''); if (/^[?#\/]/.test(expr)) return; var e = parseEkspresi(expr); if (!ujiKunci(e.kunci)) return; var K = hurufBesar(e.kunci);
      if (SISTEM.indexOf(K) >= 0 || KARY.indexOf(K) >= 0) { if (dipakai.indexOf(K) < 0) dipakai.push(K); return; }
      if (seen[K]) return; seen[K] = 1; var mn = e.mods.map(function (q) { return q.n; });
      var tipe = mn.indexOf('tanggal') >= 0 || /(^|_)(TGL|TANGGAL)/.test(K) ? 'date' : (mn.some(function (q) { return /rupiah|ribuan|terbilang/.test(q); }) || /NOMINAL|JUMLAH|HARGA|BIAYA|GAJI|TUNJANGAN/.test(K) ? 'number' : (/^(ISI|ALASAN|KETERANGAN|CATATAN|ALAMAT|URAIAN|TUJUAN_SURAT)/.test(K) ? 'textarea' : 'text'));
      var bw = ''; e.mods.forEach(function (q) { if (q.n === 'bawaan') bw = q.a; });
      field.push({ kunci: K, tipe: tipe, label: K.toLowerCase().replace(/_/g, ' ').replace(/^./, function (c) { return c.toUpperCase(); }), wajib: !bw, bawaan: bw });
    });
    field.forEach(function (f) { if (syarat[f.kunci]) f.wajib = false; });
    Object.keys(syarat).forEach(function (K) { if (!seen[K] && SISTEM.indexOf(K) < 0 && KARY.indexOf(K) < 0) field.push({ kunci: K, tipe: 'checkbox', label: K.toLowerCase().replace(/_/g, ' '), wajib: false, bawaan: '' }); });
    Object.keys(blok).forEach(function (K) { field.push({ kunci: K, tipe: 'daftar', label: K.toLowerCase().replace(/_/g, ' '), wajib: false, bawaan: '' }); });
    return { field: field, dipakai: dipakai };
  }
  function masaKerja(tglMasuk, hari) {
    var a = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(tglMasuk || '')), b = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(hari || '')); if (!a || !b) return '';
    var bln = (+b[1] - +a[1]) * 12 + (+b[2] - +a[2]) - (+b[3] < +a[3] ? 1 : 0); if (bln < 0) bln = 0; var th = Math.floor(bln / 12), sisa = bln % 12;
    return (th ? th + ' tahun' : '') + (th && sisa ? ' ' : '') + (sisa || !th ? sisa + ' bulan' : '');
  }
  function dataKaryawan(k, x) {
    x = x || {}; if (!k) return {};
    return { NAMA: k.nama, NIK: k.nik, JABATAN: k.jabatan, DEPARTEMEN: k.departemen, TGL_MASUK: String(k.tgl_masuk || '').slice(0, 10), TGL_AKHIR_KONTRAK: String(k.tgl_akhir_kontrak || '').slice(0, 10), TGL_LAHIR: String(k.tgl_lahir || '').slice(0, 10), ALAMAT: k.alamat, GAJI_POKOK: k.gaji_pokok,
      NO_KARYAWAN: k.id_karyawan, KATEGORI: x.kategori_nama || '', LOKASI: x.lokasi_nama || '', MASA_KERJA: masaKerja(k.tgl_masuk, x.hari), EMAIL: k.email, NO_HP: k.no_hp, ATASAN: x.atasan_nama || '' };
  }
  function dataSistem(o) {
    var t = o.tanggal || ''; return { NOMOR: o.nomor || '', TANGGAL: t, TAHUN: t.slice(0, 4), BULAN_ROMAWI: t ? ROM[+t.slice(5, 7) - 1] : '', KODE_VERIFIKASI: o.kode || '', URL_VERIFIKASI: o.url || '', QR: o.qr || '', LOGO: o.logo || '',
      INSTITUSI_NAMA: o.institusi || '', INSTITUSI_ALAMAT: o.alamat || '', NAMA_PEJABAT: o.pejabat || '', JABATAN_PEJABAT: o.jabatan || '' };
  }
  return { render: render, pindai: pindai, dataKaryawan: dataKaryawan, dataSistem: dataSistem, terbilang: terbilang, fmtTgl: fmtTgl, SISTEM: SISTEM, KARY: KARY, ROM: ROM, masaKerja: masaKerja };
})();

/* ===== QrLib.gs ===== */
/* ============================================================================
   QrLib.gs — Pembuat QR Code murni (byte mode, versi 1–10, koreksi galat L/M/Q/H). Tanpa dependensi.
   Keluaran: matriks boolean, tabel HTML (aman untuk konversi PDF), atau SVG. Disalin ke frontend/js/qr.js oleh skrip build.
   ============================================================================ */
var QR = (function () {
  var ECC_PER_BLOK = { L: [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18], M: [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26], Q: [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24], H: [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28] };
  var JML_BLOK = { L: [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4], M: [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5], Q: [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8], H: [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8] };
  var BIT_ECC = { L: 1, M: 0, Q: 3, H: 2 };
  function bit(x, i) { return ((x >>> i) & 1) !== 0; }
  function modulRaw(v) { var r = (16 * v + 128) * v + 64; if (v >= 2) { var n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; }
  function dataCodewords(v, e) { return Math.floor(modulRaw(v) / 8) - ECC_PER_BLOK[e][v] * JML_BLOK[e][v]; }
  function gfKali(x, y) { var z = 0; for (var i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z; }
  function rsPembagi(d) { var r = []; for (var i = 0; i < d - 1; i++) r.push(0); r.push(1); var akar = 1; for (i = 0; i < d; i++) { for (var j = 0; j < d; j++) { r[j] = gfKali(r[j], akar); if (j + 1 < d) r[j] ^= r[j + 1]; } akar = gfKali(akar, 2); } return r; }
  function rsSisa(data, pembagi) { var r = pembagi.map(function () { return 0; }); data.forEach(function (b) { var f = b ^ r.shift(); r.push(0); pembagi.forEach(function (c, i) { r[i] ^= gfKali(c, f); }); }); return r; }

  function buatMatriks(teks, ecc) {
    ecc = ecc || 'M'; var bytes = []; var u = unescape(encodeURIComponent(String(teks))); for (var i = 0; i < u.length; i++) bytes.push(u.charCodeAt(i));
    var v, kap; for (v = 1; v <= 10; v++) { var cc = v < 10 ? 8 : 16; if (4 + cc + bytes.length * 8 <= dataCodewords(v, ecc) * 8) break; }
    if (v > 10) throw new Error('Teks QR terlalu panjang (' + bytes.length + ' byte).');
    var bits = []; function tulis(val, n) { for (var k = n - 1; k >= 0; k--) bits.push((val >>> k) & 1); }
    tulis(4, 4); tulis(bytes.length, v < 10 ? 8 : 16); bytes.forEach(function (b) { tulis(b, 8); });
    var kapBit = dataCodewords(v, ecc) * 8; tulis(0, Math.min(4, kapBit - bits.length)); while (bits.length % 8) bits.push(0);
    for (var pad = 0xEC; bits.length < kapBit; pad ^= 0xEC ^ 0x11) tulis(pad, 8);
    var data = []; for (i = 0; i < bits.length; i += 8) { var b = 0; for (var j = 0; j < 8; j++) b = (b << 1) | bits[i + j]; data.push(b); }
    // bagi blok + RS + interleave
    var nb = JML_BLOK[ecc][v], eb = ECC_PER_BLOK[ecc][v], raw = Math.floor(modulRaw(v) / 8), pendek = nb - raw % nb, lenPendek = Math.floor(raw / nb), blok = [], pembagi = rsPembagi(eb);
    for (i = 0, k = 0; i < nb; i++) { var dat = data.slice(k, k + lenPendek - eb + (i < pendek ? 0 : 1)); var k2 = k + dat.length; var sisa = rsSisa(dat, pembagi); if (i < pendek) dat.push(0); blok.push(dat.concat(sisa)); k = k2; }
    var k; var hasil = []; for (i = 0; i < blok[0].length; i++) blok.forEach(function (bl, j) { if (i !== lenPendek - eb || j >= pendek) hasil.push(bl[i]); });
    // gambar
    var ukuran = v * 4 + 17, m = [], fn = []; for (i = 0; i < ukuran; i++) { m.push(new Array(ukuran).fill(false)); fn.push(new Array(ukuran).fill(false)); }
    function set(x, y, gelap) { m[y][x] = gelap; fn[y][x] = true; }
    for (i = 0; i < ukuran; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    function finder(x, y) { for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) { var d = Math.max(Math.abs(dx), Math.abs(dy)), xx = x + dx, yy = y + dy; if (xx >= 0 && xx < ukuran && yy >= 0 && yy < ukuran) set(xx, yy, d !== 2 && d !== 4); } }
    finder(3, 3); finder(ukuran - 4, 3); finder(3, ukuran - 4);
    var pos = []; if (v > 1) { var na = Math.floor(v / 7) + 2, step = Math.floor((v * 8 + na * 3 + 5) / (na * 4 - 4)) * 2; pos = [6]; for (var ps = ukuran - 7; pos.length < na; ps -= step) pos.splice(1, 0, ps); }
    for (i = 0; i < pos.length; i++) for (j = 0; j < pos.length; j++) { if ((i === 0 && j === 0) || (i === 0 && j === pos.length - 1) || (i === pos.length - 1 && j === 0)) continue; for (var dy2 = -2; dy2 <= 2; dy2++) for (var dx2 = -2; dx2 <= 2; dx2++) set(pos[i] + dx2, pos[j] + dy2, Math.max(Math.abs(dx2), Math.abs(dy2)) !== 1); }
    function bitFormat(mask) {
      var d = (BIT_ECC[ecc] << 3) | mask, r = d; for (var q = 0; q < 10; q++) r = (r << 1) ^ ((r >>> 9) * 0x537); var bt = ((d << 10) | r) ^ 0x5412, q2;
      for (q2 = 0; q2 <= 5; q2++) set(8, q2, bit(bt, q2)); set(8, 7, bit(bt, 6)); set(8, 8, bit(bt, 7)); set(7, 8, bit(bt, 8)); for (q2 = 9; q2 < 15; q2++) set(14 - q2, 8, bit(bt, q2));
      for (q2 = 0; q2 < 8; q2++) set(ukuran - 1 - q2, 8, bit(bt, q2)); for (q2 = 8; q2 < 15; q2++) set(8, ukuran - 15 + q2, bit(bt, q2)); set(8, ukuran - 8, true);
    }
    bitFormat(0);
    if (v >= 7) { var rr = v; for (i = 0; i < 12; i++) rr = (rr << 1) ^ ((rr >>> 11) * 0x1F25); var vb = (v << 12) | rr; for (i = 0; i < 18; i++) { var wrn = bit(vb, i), a = ukuran - 11 + i % 3, bb = Math.floor(i / 3); set(a, bb, wrn); set(bb, a, wrn); } }
    var idx = 0; for (var right = ukuran - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (var vert = 0; vert < ukuran; vert++) for (j = 0; j < 2; j++) { var x = right - j, naik = ((right + 1) & 2) === 0, y = naik ? ukuran - 1 - vert : vert; if (!fn[y][x] && idx < hasil.length * 8) { m[y][x] = bit(hasil[idx >>> 3], 7 - (idx & 7)); idx++; } } }
    function topeng(mk, mat) { var o = mat.map(function (r) { return r.slice(); }); for (var y = 0; y < ukuran; y++) for (var x = 0; x < ukuran; x++) { var inv; switch (mk) { case 0: inv = (x + y) % 2 === 0; break; case 1: inv = y % 2 === 0; break; case 2: inv = x % 3 === 0; break; case 3: inv = (x + y) % 3 === 0; break; case 4: inv = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; break; case 5: inv = x * y % 2 + x * y % 3 === 0; break; case 6: inv = (x * y % 2 + x * y % 3) % 2 === 0; break; default: inv = ((x + y) % 2 + x * y % 3) % 2 === 0; } if (inv && !fn[y][x]) o[y][x] = !o[y][x]; } return o; }
    function penalti(mat) {
      var p = 0, y, x, n = ukuran;
      for (y = 0; y < n; y++) { var run = 1; for (x = 1; x < n; x++) { if (mat[y][x] === mat[y][x - 1]) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; } }
      for (x = 0; x < n; x++) { var rn = 1; for (y = 1; y < n; y++) { if (mat[y][x] === mat[y - 1][x]) { rn++; if (rn === 5) p += 3; else if (rn > 5) p++; } else rn = 1; } }
      for (y = 0; y < n - 1; y++) for (x = 0; x < n - 1; x++) { var c = mat[y][x]; if (c === mat[y][x + 1] && c === mat[y + 1][x] && c === mat[y + 1][x + 1]) p += 3; }
      var gelap = 0; mat.forEach(function (r) { r.forEach(function (c) { if (c) gelap++; }); }); p += Math.floor(Math.abs(gelap * 20 - n * n * 10) / (n * n)) * 10; return p;
    }
    var terbaik = 0, minP = Infinity, hasilM; for (var mk = 0; mk < 8; mk++) { var cand = topeng(mk, m), pn = penalti(cand); if (pn < minP) { minP = pn; terbaik = mk; hasilM = cand; } }
    m = hasilM; bitFormat(terbaik); for (y = 0; y < ukuran; y++) for (x = 0; x < ukuran; x++) if (fn[y][x] && false) m[y][x] = m[y][x];
    return m;
  }
  function tabel(teks, sel, ecc) {
    var m = buatMatriks(teks, ecc), z = sel || 3, q = 4, n = m.length + q * 2, h = '<table cellspacing="0" cellpadding="0" style="border-collapse:collapse;background:#fff;border:0;margin:0"><tbody>';
    for (var y = -q; y < m.length + q; y++) { h += '<tr>'; for (var x = -q; x < m.length + q; x++) { var g = y >= 0 && x >= 0 && y < m.length && x < m.length && m[y][x]; h += '<td style="width:' + z + 'px;height:' + z + 'px;padding:0;background:' + (g ? '#000' : '#fff') + '"></td>'; } h += '</tr>'; }
    return h + '</tbody></table>';
  }
  function svg(teks, sel, ecc) {
    var m = buatMatriks(teks, ecc), q = 4, n = m.length + q * 2, d = ''; for (var y = 0; y < m.length; y++) for (var x = 0; x < m.length; x++) if (m[y][x]) d += 'M' + (x + q) + ',' + (y + q) + 'h1v1h-1z';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + n + ' ' + n + '" width="' + n * (sel || 4) + '" height="' + n * (sel || 4) + '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
  }
  return { matriks: buatMatriks, tabel: tabel, svg: svg };
})();

/* ===== Dokumen.gs ===== */
/* ============================================================================
   Dokumen.gs — Template dokumen (placeholder {{...}}), pemindaian otomatis jadi formulir isian, penomoran surat
   berformat, kode verifikasi ber-HMAC + QR, halaman verifikasi publik, PDF (dibuat saat diunduh).
   isi_final menyimpan penanda <!--LOGO--> dan <!--QR--> (gambar besar disisipkan saat tampil, bukan disimpan di sel).
   ============================================================================ */
function bersihHtml_(h) {
  return String(h || '').replace(/<\s*(script|iframe|object|embed|link|meta|base|form)[\s\S]*?<\s*\/\s*\1\s*>/gi, '').replace(/<\s*(script|iframe|object|embed|link|meta|base)[^>]*>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '').replace(/(href|src)\s*=\s*("|')\s*javascript:[^"']*\2/gi, '$1=$2#$2').slice(0, 45000);
}
function kodeJenis_(jenis) {
  var j = String(jenis || '').trim(); if (/^[A-Z]{2,5}$/.test(j)) return j;
  var k = j.split(/\s+/).map(function (x) { return x[0] || ''; }).join('').toUpperCase().replace(/[^A-Z]/g, ''); return k.length >= 2 ? k.slice(0, 5) : 'DOK';
}
function nomorSurat_(kode, tahun, tgl) {
  var id = kode + '-' + tahun, r = DB.get('Nomor_Surat', id), urut;
  if (r) { urut = num_(r.urut) + 1; DB.update('Nomor_Surat', id, { urut: urut }); } else { urut = 1; DB.tambah('Nomor_Surat', { id: id, kode: kode, tahun: tahun, urut: 1 }); }
  return String(setting_('FORMAT_NOMOR')).replace(/\{URUT\}/g, ('000' + urut).slice(-3)).replace(/\{KODE\}/g, kode).replace(/\{TAHUN\}/g, tahun).replace(/\{BULAN_ROMAWI\}/g, ROMAWI[+tgl.slice(5, 7) - 1]).replace(/\{BULAN\}/g, tgl.slice(5, 7));
}
var ALFA_KODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function tandaKode_(body) { return hmac_('doc:' + body).replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 8); }
function buatKode_() { var b = acak_(12, ALFA_KODE); return b + tandaKode_(b); }
function kodeSah_(k) { k = String(k || '').trim().toUpperCase(); return /^[A-Z0-9]{20}$/.test(k) && samaAman_(tandaKode_(k.slice(0, 12)), k.slice(12)); }
function urlVerif_(kode) { var u = appUrl_(); return u ? u + '/#/verif?k=' + kode : 'KODE:' + kode; }
function tampilkanDokumen_(row, logo) {
  var h = String(row.isi_final || '');
  h = h.replace(/<!--LOGO-->/g, logo ? '<img src="' + logo + '" style="height:56px">' : '').replace(/<!--QR-->/g, QR.tabel(urlVerif_(row.token_qr), 2, 'M'));
  return h;
}
function bungkusDokumen_(inner, status) {
  return '<html><body style="font-family:Georgia,serif;font-size:13px;line-height:1.5;color:#000;padding:36px">' + (status === 'DITARIK' ? '<div style="color:#c00;font-weight:bold;border:2px solid #c00;padding:6px;text-align:center;margin-bottom:12px">DOKUMEN INI TELAH DITARIK / TIDAK BERLAKU</div>' : '') + inner + '</body></html>';
}
function dataKaryawanDE_(id, hari) {
  var k = DB.get('Karyawan', id); if (!k) return {}; var kat = DB.get('Kategori_Karyawan', k.kategori), lok = DB.get('Lokasi', k.id_lokasi), at = DB.get('Karyawan', k.id_atasan);
  return DE.dataKaryawan(k, { kategori_nama: kat ? kat.nama : '', lokasi_nama: lok ? lok.nama : '', atasan_nama: at ? at.nama : '', hari: hari });
}
function susunData_(tpl, p, tgl, kode, nomor, ikutKaryawan) {
  var isian = {}, field = DE.pindai(tpl.isi_html).field, f = {};
  Object.keys(p.isian || {}).forEach(function (k) { isian[String(k).toUpperCase()] = p.isian[k]; });
  field.forEach(function (x) { var v = isian[x.kunci]; if (x.tipe === 'checkbox') isian[x.kunci] = bool_(v); else if (x.wajib && x.tipe !== 'daftar' && (v === undefined || v === null || String(v).trim() === '')) f[x.kunci] = 'Wajib diisi.'; });
  if (Object.keys(f).length) throw galat_('VALIDATION', 'Isian dokumen belum lengkap.', f);
  var sis = DE.dataSistem({ tanggal: tgl, nomor: nomor, kode: kode, url: urlVerif_(kode), qr: '<!--QR-->', logo: '<!--LOGO-->', institusi: setting_('NAMA_PERUSAHAAN'), alamat: setting_('ALAMAT_PERUSAHAAN'), pejabat: setting_('PENANDATANGAN_NAMA'), jabatan: setting_('PENANDATANGAN_JABATAN') });
  var kar = ikutKaryawan ? dataKaryawanDE_(p.id_karyawan, tgl) : {}, data = Object.assign({}, kar, isian, sis);
  ['NAMA_PEJABAT', 'JABATAN_PEJABAT'].forEach(function (k) { if (isian[k]) data[k] = isian[k]; }); return { data: data, isian: isian };
}

function reg_Dokumen_() {
  defA_('template.list', { roles: ['admin'], cache: true }, function () { return DB.all('Template_Dokumen').map(function (t) { var x = bersihRow_(t); try { x.field = DE.pindai(t.isi_html).field; } catch (e) { x.field = []; } x.terbit = DB.where('Dokumen_Terbit', function (d) { return d.id_template === t.id_template; }).length; return x; }); });
  defA_('template.pindai', { roles: ['admin'] }, function (ctx, p) { return DE.pindai(p.isi_html); });
  defA_('template.simpan', { roles: ['admin'], tulis: true }, function (ctx, p) {
    wajib_(p, ['nama', 'isi_html']); var ada = p.id_template ? DB.get('Template_Dokumen', p.id_template) : null, isi = bersihHtml_(p.isi_html); if (isi.length < 20) throw galat_('VALIDATION', 'Isi template terlalu pendek.', { isi_html: 'Terlalu pendek' });
    var d = { nama: String(p.nama).slice(0, 120), jenis: String(p.jenis || '').slice(0, 60), isi_html: isi, daftar_placeholder: JSON.stringify(DE.pindai(isi).field.map(function (f) { return f.kunci; })), aktif: p.aktif === undefined ? true : bool_(p.aktif) };
    var r = ada ? DB.ubah('Template_Dokumen', ada.id_template, d) : DB.tambah('Template_Dokumen', d); audit_(ctx, ada ? 'ubah' : 'tambah', 'template', r.id_template, { nama: d.nama }); return bersihRow_(r);
  });
  defA_('template.hapus', { roles: ['admin'], tulis: true }, function (ctx, p) { wajib_(p, ['id']); adaDipakai_('Dokumen_Terbit', 'id_template', p.id, 'Template sudah dipakai menerbitkan dokumen. Nonaktifkan saja.'); DB.hapus('Template_Dokumen', p.id); audit_(ctx, 'hapus', 'template', p.id, {}); return { ok: true }; });
  defA_('dok.pratinjau', { roles: ['admin'] }, function (ctx, p) {                // pratinjau server (contoh nomor), tanpa menyimpan
    wajib_(p, ['id_template']); var t = DB.get('Template_Dokumen', p.id_template); if (!t) throw galat_('NOT_FOUND', 'Template tidak ditemukan.');
    var s = susunData_(t, { id_karyawan: p.id_karyawan, isian: p.isian }, ctx.tgl, 'CONTOH0000000000', '000/' + kodeJenis_(t.jenis) + '/CONTOH', !!p.id_karyawan);
    return { html: bungkusDokumen_(tampilkanDokumen_({ isi_final: DE.render(t.isi_html, s.data), token_qr: 'CONTOH0000000000' }, logoData_()), 'TERBIT') };
  });
  defA_('dok.terbit', { roles: ['admin'], tulis: true }, function (ctx, p) {
    wajib_(p, ['id_template']); var t = DB.get('Template_Dokumen', p.id_template); if (!t || !bool_(t.aktif)) throw galat_('NOT_FOUND', 'Template tidak ditemukan atau nonaktif.');
    var ikut = !!p.id_karyawan; if (ikut && !DB.get('Karyawan', p.id_karyawan)) throw galat_('NOT_FOUND', 'Karyawan tidak ditemukan.');
    var tgl = tgl_(p.tanggal) || ctx.tgl; if (!tglValid_(tgl)) throw galat_('VALIDATION', 'Tanggal dokumen tidak valid.', { tanggal: 'Format salah' });
    var kode = buatKode_(), nomor = nomorSurat_(kodeJenis_(t.jenis), tgl.slice(0, 4), tgl), s = susunData_(t, p, tgl, kode, nomor, ikut), isi = DE.render(t.isi_html, s.data);
    if (isi.length > 48000) throw galat_('VALIDATION', 'Hasil dokumen terlalu panjang untuk disimpan (maks. ±48.000 karakter). Ringkas template.');
    var r = DB.tambah('Dokumen_Terbit', { id_template: t.id_template, nomor_surat: nomor, id_karyawan: p.id_karyawan || '', isi_final: isi, data_json: JSON.stringify(s.isian).slice(0, 4000), pdf_id: '', token_qr: kode, status: 'TERBIT', diterbitkan_oleh: ctx.u.nama, waktu: sekarang_() });
    audit_(ctx, 'terbit', 'dokumen', r.id_dok, { nomor: nomor, template: t.nama, id_karyawan: p.id_karyawan || '' }); return { id_dok: r.id_dok, nomor_surat: nomor, kode: kode };
  });
  defA_('dok.list', { roles: ['admin', 'karyawan'], cache: true }, function (ctx, p) {
    var tp = peta_('Template_Dokumen'), peg = peta_('Karyawan'), admin = adalahAdmin_(ctx.u) && !p.saya;
    return DB.all('Dokumen_Terbit').filter(function (d) { return admin || (d.id_karyawan === ctx.u.id && d.status === 'TERBIT'); }).map(function (d) { return { id_dok: d.id_dok, nomor_surat: d.nomor_surat, template: (tp[d.id_template] || {}).nama || '', id_karyawan: d.id_karyawan, nama: (peg[d.id_karyawan] || {}).nama || '', status: d.status, waktu: d.waktu, diterbitkan_oleh: d.diterbitkan_oleh, pdf: !!d.pdf_id }; }).sort(function (a, b) { return a.waktu < b.waktu ? 1 : -1; }).slice(0, 500);
  });
  defA_('dok.get', { roles: ['admin', 'karyawan'] }, function (ctx, p) {
    wajib_(p, ['id']); var d = DB.get('Dokumen_Terbit', p.id); if (!d) throw galat_('NOT_FOUND', 'Dokumen tidak ditemukan.'); if (!adalahAdmin_(ctx.u) && !(d.id_karyawan === ctx.u.id && d.status === 'TERBIT')) throw galat_('FORBIDDEN', 'Anda tidak berhak membuka dokumen ini.');
    return { id_dok: d.id_dok, nomor_surat: d.nomor_surat, status: d.status, kode: d.token_qr, url: urlVerif_(d.token_qr), html: bungkusDokumen_(tampilkanDokumen_(d, logoData_()), d.status) };
  });
  defA_('dok.tarik', { roles: ['admin'], tulis: true }, function (ctx, p) {
    wajib_(p, ['id', 'alasan']); var d = DB.get('Dokumen_Terbit', p.id); if (!d) throw galat_('NOT_FOUND', 'Dokumen tidak ditemukan.'); if (d.status === 'DITARIK') throw galat_('CONFLICT', 'Dokumen sudah ditarik.');
    DB.ubah('Dokumen_Terbit', p.id, { status: 'DITARIK' }); audit_(ctx, 'tarik', 'dokumen', p.id, { alasan: p.alasan }); return { ok: true };
  });
  defA_('dok.pdf', { roles: ['admin', 'karyawan'], tulis: true, pra: function (ctx, p) {
    wajib_(p, ['id']); var d = DB.get('Dokumen_Terbit', p.id); if (!d) throw galat_('NOT_FOUND', 'Dokumen tidak ditemukan.'); if (!adalahAdmin_(ctx.u) && !(d.id_karyawan === ctx.u.id && d.status === 'TERBIT')) throw galat_('FORBIDDEN', 'Tidak diizinkan.');
    if (d.pdf_id && d.status === 'TERBIT') { p._pid = d.pdf_id; return p; }
    var b = Utilities.newBlob(bungkusDokumen_(tampilkanDokumen_(d, logoData_()), d.status), 'text/html', 'dok.html').getAs('application/pdf'); b.setName(String(d.nomor_surat).replace(/[^\w\-]/g, '_') + '.pdf');
    p._pid = folder_('Dokumen_Terbit/' + tgl_(d.waktu).slice(0, 4)).createFile(b).getId(); p._baru = d.status === 'TERBIT'; return p; } }, function (ctx, p) {
    if (p._baru) DB.ubah('Dokumen_Terbit', p.id, { pdf_id: p._pid }); return bacaBerkas_(p._pid);
  });
  defA_('verif.cek', { publik: true }, function (ctx, p) {                          // halaman verifikasi publik (hasil QR)
    var k = String(p.kode || '').trim().toUpperCase(); if (!kodeSah_(k)) return { valid: false, pesan: 'Kode tidak dikenali. Dokumen ini tidak tercatat di sistem kami.' };
    var d = DB.find('Dokumen_Terbit', function (x) { return x.token_qr === k; }); if (!d) return { valid: false, pesan: 'Kode tidak ditemukan. Dokumen ini tidak tercatat di sistem kami.' };
    var t = DB.get('Template_Dokumen', d.id_template) || {}, kar = DB.get('Karyawan', d.id_karyawan);
    return { valid: true, status: d.status, pesan: d.status === 'TERBIT' ? 'Dokumen ASLI dan masih berlaku.' : 'Dokumen ini pernah terbit tetapi telah DITARIK.', nomor: d.nomor_surat, judul: t.nama || '', atas_nama: kar ? kar.nama : '', tanggal: tgl_(d.waktu), penerbit: setting_('NAMA_PERUSAHAAN') };
  });
}

/* ===== Laporan.gs ===== */
/* ============================================================================
   Laporan.gs — Dashboard per peran (Admin / Approver / Karyawan / PKL) dan laporan: kehadiran, cuti & izin, lembur,
   penggajian, karyawan, rekrutmen, pinjaman. Semua dihitung dari tabel di memori (cache L1) → cepat, hasil di-cache L2.
   ============================================================================ */
function bacaTerakhir_(tab, n) {
  var sh = sheet_(tab), last = sh.getLastRow(); if (last < 2) return []; var mulai = Math.max(2, last - n + 1), head = KOLOM[tab];
  return sh.getRange(mulai, 1, last - mulai + 1, head.length).getValues().map(function (r) { var o = {}; head.forEach(function (h, i) { o[h] = keString_(r[i]); }); return o; }).reverse();
}
function kalimatAktivitas_(a) {
  var n = String(a.pengguna).replace(/\s*\(.*\)$/, '');
  var m = { absen_masuk: [n + ' melakukan absen masuk.', 'login'], absen_pulang: [n + ' melakukan absen pulang.', 'logout'], buat: [n + ' mengajukan ' + (a.modul === 'pengajuan' ? 'pengajuan baru.' : 'data baru.'), 'file'], setuju: [n + ' menyetujui sebuah pengajuan.', 'check'], tolak: [n + ' menolak sebuah pengajuan.', 'x'], rollback: [n + ' melakukan rollback pengajuan.', 'undo'], finalkan: [n + ' memfinalkan penggajian ' + a.id_objek + '.', 'wallet'], terbit: [n + ' menerbitkan dokumen.', 'file'], hitung: [n + ' menghitung gaji ' + a.id_objek + '.', 'wallet'], tambah: [n + ' menambah ' + a.modul + '.', 'plus'], ubah: [n + ' mengubah ' + a.modul + '.', 'edit'] }[a.aksi];
  return m ? { teks: m[0], ikon: m[1], waktu: a.waktu } : null;
}
function lingkupIds_(ctx) { if (adalahAdmin_(ctx.u)) return null; if (adaPeran_(ctx.u, ['approver'])) { var s = setDari_(tim_(ctx.u.id)); s[ctx.u.id] = 1; return s; } var o = {}; o[ctx.u.id] = 1; return o; }
function kehadiranBulan_(tipe, id, tgl) {
  var mulai = tgl.slice(0, 7) + '-01', n = 0, h = 0;
  DB.all('Absensi').forEach(function (r) { if (r.id_subjek !== id || r.tipe_subjek !== tipe) return; var t = tgl_(r.tanggal); if (t < mulai || t > tgl) return; if (r.status === 'Cuti' || r.status === 'Izin' || r.status === 'Sakit') return; n++; if (r.status !== 'Alpa') h++; });
  return n ? Math.round(h / n * 100) : 100;
}

function dashAdminApprover_(ctx, mode) {
  var direksi = mode === 'direksi', tgl = ctx.tgl, ids = direksi ? null : lingkupIds_(ctx), admin = ids === null && !direksi, peg = peta_('Karyawan'), kemarin = tambahHari_(tgl, -1), awal = tambahHari_(tgl, -27), mulaiBln = tgl.slice(0, 7) + '-01';
  var aktif = DB.where('Karyawan', function (k) { return bool_(k.aktif) && (admin || direksi || (ids[k.id_karyawan] && k.id_karyawan !== ctx.u.id)); }), setAktif = setDari_(aktif.map(function (k) { return k.id_karyawan; }));
  var perHari = {}, komposisi = { Hadir: 0, Terlambat: 0, Izin: 0, Sakit: 0, Cuti: 0, Alpa: 0, Tugas: 0 }, hadirHariIni = 0, telatHariIni = 0, hadirKemarin = 0, absenHariIni = 0;
  DB.all('Absensi').forEach(function (r) {
    if (r.tipe_subjek !== 'Karyawan' || !setAktif[r.id_subjek]) return; var t = tgl_(r.tanggal); if (t < awal || t > tgl) return; var hadir = r.status === 'Hadir' || r.status === 'Terlambat' || r.status === 'Tugas';
    if (hadir) perHari[t] = (perHari[t] || 0) + 1; if (t >= mulaiBln) komposisi[r.status] = (komposisi[r.status] || 0) + 1;
    if (t === tgl && hadir) { hadirHariIni++; if (r.status === 'Terlambat') telatHariIni++; } if (t === tgl && /^(Izin|Sakit|Cuti)$/.test(r.status)) absenHariIni++; if (t === kemarin && hadir) hadirKemarin++;
  });
  var labels = [], nilai = []; hariKerja_(tambahHari_(tgl, -13), tgl).slice(-7).forEach(function (d) { labels.push(HARI_ID[hariKe_(d)].slice(0, 3)); nilai.push(perHari[d] || 0); });
  var totK = 0; Object.keys(komposisi).forEach(function (k) { totK += komposisi[k]; });
  var png = DB.all('Pengajuan'), menunggu = png.filter(function (p) { return p.status === 'Menunggu' && (admin || (!direksi && setAktif[p.pemohon_id])); });
  var lembur = 0, pngMap = peta_('Pengajuan'); DB.all('Pengajuan_Anggota').forEach(function (a) { var p = pngMap[a.id_pengajuan]; if (p && p.jenis === 'Lembur' && p.status === 'Disetujui' && a.status_anggota === 'Disetujui' && tgl_(a.tanggal) >= mulaiBln && !direksi && (admin || setAktif[a.id_karyawan])) lembur += num_(a.durasi); });
  var saya = menungguSaya_(ctx.u).map(function (x) { return ringkasPng_(x.png, peg, x.step); });
  var tampil = (admin ? menunggu.map(function (p) { return ringkasPng_(p, peg, stepAktif_(p)); }) : saya).sort(function (a, b) { return a.dibuat_pada < b.dibuat_pada ? 1 : -1; });
  var akt = admin ? bacaTerakhir_('Audit_Log', 40).map(kalimatAktivitas_).filter(Boolean).slice(0, 6) : [];
  if (admin && telatHariIni && akt.length < 6) akt.unshift({ teks: hadirHariIni + ' karyawan telah melakukan Clock In hari ini.', ikon: 'login', waktu: '' });
  var pg = pengumumanUntuk_(ctx.u, tgl).sort(function (a, b) { return a.dibuat_pada < b.dibuat_pada ? 1 : -1; })[0];
  var d = { tipe: admin ? 'admin' : direksi ? 'direksi' : 'approver', nama: ctx.u.nama, banner: { menunggu: admin ? menunggu.length : saya.length, terlambat: telatHariIni },
    kartu: { hadir: hadirHariIni, total_aktif: aktif.length, selisih_persen: hadirKemarin ? Math.round((hadirHariIni - hadirKemarin) / hadirKemarin * 100) : 0, menunggu: admin ? menunggu.length : saya.length, aktif: aktif.length, pkl: DB.where('Siswa_PKL', function (s) { return bool_(s.aktif) && s.status !== 'Selesai'; }).length, lembur: Math.round(lembur * 10) / 10, terlambat: telatHariIni, tidak_masuk: absenHariIni },
    tren: { labels: labels, nilai: nilai }, komposisi: Object.keys(komposisi).map(function (k) { return { status: k, jumlah: komposisi[k], persen: totK ? Math.round(komposisi[k] / totK * 1000) / 10 : 0 }; }).filter(function (x) { return ['Hadir', 'Terlambat', 'Izin', 'Sakit', 'Cuti', 'Alpa'].indexOf(x.status) >= 0; }),
    pengajuan: tampil.slice(0, 5), terbaru: tampil[0] || null, aktivitas: akt, pengumuman: pg ? { id: pg.id_pengumuman, judul: pg.judul, isi: String(pg.isi).slice(0, 160) } : null };
  if (admin) d.kontrak = kontrakMendekati_(num_(setting_('KONTRAK_PENGINGAT_HARI', '30'))).length;
  return d;
}
function dashKaryawan_(ctx) {
  var u = ctx.u, pkl = u.jenis === 'P', tipe = pkl ? 'PKL' : 'Karyawan', tgl = ctx.tgl, rec = absenHari_(tipe, u.id, tgl), me = meRow_(u) || {};
  var pg = pengumumanUntuk_(u, tgl).sort(function (a, b) { return a.dibuat_pada < b.dibuat_pada ? 1 : -1; })[0], d = { tipe: pkl ? 'pkl' : 'karyawan', nama: u.nama, hari: rec ? bersihRow_(rec) : null, kehadiran: kehadiranBulan_(tipe, u.id, tgl), pengumuman: pg ? { id: pg.id_pengumuman, judul: pg.judul, isi: String(pg.isi).slice(0, 160) } : null };
  var sf = shiftSubjek_(me); d.shift = { jam_masuk: sf.jam_masuk, jam_pulang: sf.jam_pulang };
  var lk = DB.get('Lokasi', me.id_lokasi); d.lokasi_nama = lk ? lk.nama : '';
  if (pkl) { d.sisa_hari = me.tgl_selesai ? Math.max(0, selisihHari_(tgl, tgl_(me.tgl_selesai))) : null; return d; }
  d.cuti = saldoCuti_(u.id, tgl.slice(0, 4)); var saya = DB.where('Pengajuan', function (p) { return p.pemohon_id === u.id; }); d.pengajuan = { menunggu: saya.filter(function (p) { return p.status === 'Menunggu'; }).length, total: saya.length };
  var slip = !slipAktifUntuk_(u) ? null : DB.where('Slip_Gaji', function (s) { return s.id_karyawan === u.id && s.status === 'Final'; }).sort(function (a, b) { return a.periode < b.periode ? 1 : -1; })[0]; d.slip = slip ? { id_slip: slip.id_slip, periode: slip.periode, label: BULAN_ID[+slip.periode.slice(5, 7) - 1].slice(0, 3) + ' ' + slip.periode.slice(0, 4) } : null;
  d.persetujuan = adaPeran_(u, ['approver', 'admin']) ? menungguSaya_(u).length : 0; return d;
}

/* ---------- Laporan ---------- */
function barisLaporan_(ctx, p) {
  var dari = tgl_(p.dari) || ctx.tgl.slice(0, 8) + '01', sampai = tgl_(p.sampai) || ctx.tgl, ids = lingkupIds_(ctx), peg = peta_('Karyawan'), kat = peta_('Kategori_Karyawan'), jenis = p.jenis;
  if (!tglValid_(dari) || !tglValid_(sampai) || dari > sampai) throw galat_('VALIDATION', 'Rentang tanggal tidak valid.'); if (selisihHari_(dari, sampai) > 400) throw galat_('VALIDATION', 'Rentang maksimal 400 hari.');
  var ok = function (id) { return (!ids || ids[id]) && (!p.departemen || (peg[id] && peg[id].departemen === p.departemen)); };
  var L = { judul: '', grafik: [], kolom: [], baris: [], dari: dari, sampai: sampai };
  if (jenis === 'kehadiran') {
    L.judul = 'Laporan Kehadiran'; var hari = {}, per = {};
    DB.all('Absensi').forEach(function (r) { if (r.tipe_subjek !== 'Karyawan' || !ok(r.id_subjek)) return; var t = tgl_(r.tanggal); if (t < dari || t > sampai) return; var o = per[r.id_subjek] = per[r.id_subjek] || { Hadir: 0, Terlambat: 0, Izin: 0, Sakit: 0, Cuti: 0, Alpa: 0, Tugas: 0 }; o[r.status] = (o[r.status] || 0) + 1; if (r.status === 'Hadir' || r.status === 'Terlambat' || r.status === 'Tugas') hari[t] = (hari[t] || 0) + 1; });
    var tg = Object.keys(hari).sort(); if (tg.length > 45) tg = tg.slice(-45); L.grafik.push({ tipe: 'garis', judul: 'Tren kehadiran harian', labels: tg.map(function (d) { return d.slice(5); }), seri: [{ nama: 'Hadir', nilai: tg.map(function (d) { return hari[d]; }) }] });
    var tot = { Hadir: 0, Terlambat: 0, Izin: 0, Sakit: 0, Cuti: 0, Alpa: 0, Tugas: 0 }; Object.keys(per).forEach(function (k) { Object.keys(tot).forEach(function (s) { tot[s] += per[k][s]; }); }); L.grafik.push({ tipe: 'batang', judul: 'Komposisi status', labels: Object.keys(tot), seri: [{ nama: 'Hari', nilai: Object.keys(tot).map(function (s) { return tot[s]; }) }] });
    L.kolom = [{ k: 'nama', l: 'Nama' }, { k: 'departemen', l: 'Departemen' }, { k: 'Hadir', l: 'Hadir', t: 'n' }, { k: 'Terlambat', l: 'Terlambat', t: 'n' }, { k: 'Izin', l: 'Izin', t: 'n' }, { k: 'Sakit', l: 'Sakit', t: 'n' }, { k: 'Cuti', l: 'Cuti', t: 'n' }, { k: 'Tugas', l: 'Tugas', t: 'n' }, { k: 'Alpa', l: 'Alpa', t: 'n' }];
    L.baris = Object.keys(per).map(function (id) { return Object.assign({ nama: (peg[id] || {}).nama || id, departemen: (peg[id] || {}).departemen || '' }, per[id]); }).sort(function (a, b) { return a.nama < b.nama ? -1 : 1; });
  } else if (jenis === 'cuti_izin') {
    L.judul = 'Laporan Cuti & Izin'; var rows = DB.all('Pengajuan').filter(function (r) { return (r.jenis === 'Cuti' || r.jenis === 'Izin') && ok(r.pemohon_id) && tgl_(r.tgl_mulai) <= sampai && tgl_(r.tgl_selesai) >= dari; }), cnt = {}; rows.forEach(function (r) { var k = r.jenis + ' ' + r.status; cnt[k] = (cnt[k] || 0) + 1; });
    L.grafik.push({ tipe: 'batang', judul: 'Pengajuan per jenis & status', labels: Object.keys(cnt), seri: [{ nama: 'Jumlah', nilai: Object.keys(cnt).map(function (k) { return cnt[k]; }) }] });
    L.kolom = [{ k: 'nama', l: 'Nama' }, { k: 'jenis', l: 'Jenis' }, { k: 'tgl', l: 'Tanggal' }, { k: 'hari', l: 'Hari', t: 'n' }, { k: 'status', l: 'Status' }, { k: 'alasan', l: 'Alasan' }];
    L.baris = rows.map(function (r) { return { nama: (peg[r.pemohon_id] || {}).nama || r.pemohon_id, jenis: r.jenis, tgl: tgl_(r.tgl_mulai) + (tgl_(r.tgl_selesai) !== tgl_(r.tgl_mulai) ? ' s/d ' + tgl_(r.tgl_selesai) : ''), hari: num_(r.tenor), status: r.status, alasan: r.alasan }; });
  } else if (jenis === 'lembur') {
    L.judul = 'Laporan Lembur'; var png = peta_('Pengajuan'), per2 = {}, depJam = {};
    DB.all('Pengajuan_Anggota').forEach(function (a) { var pg = png[a.id_pengajuan]; if (!pg || pg.jenis !== 'Lembur' || pg.status !== 'Disetujui' || a.status_anggota !== 'Disetujui' || !ok(a.id_karyawan)) return; var t = tgl_(a.tanggal); if (t < dari || t > sampai) return; var o = per2[a.id_karyawan] = per2[a.id_karyawan] || { jam: 0, kali: 0 }; o.jam += num_(a.durasi); o.kali++; var dp = (peg[a.id_karyawan] || {}).departemen || '-'; depJam[dp] = (depJam[dp] || 0) + num_(a.durasi); });
    L.grafik.push({ tipe: 'batang', judul: 'Jam lembur per departemen', labels: Object.keys(depJam), seri: [{ nama: 'Jam', nilai: Object.keys(depJam).map(function (k) { return Math.round(depJam[k] * 10) / 10; }) }] });
    L.kolom = [{ k: 'nama', l: 'Nama' }, { k: 'departemen', l: 'Departemen' }, { k: 'kali', l: 'Kali', t: 'n' }, { k: 'jam', l: 'Total Jam', t: 'n' }]; L.baris = Object.keys(per2).map(function (id) { return { nama: (peg[id] || {}).nama || id, departemen: (peg[id] || {}).departemen || '', kali: per2[id].kali, jam: Math.round(per2[id].jam * 100) / 100 }; }).sort(function (a, b) { return b.jam - a.jam; });
  } else if (jenis === 'penggajian') {
    if (!adalahAdmin_(ctx.u)) throw galat_('FORBIDDEN', 'Laporan penggajian hanya untuk Admin HR.'); L.judul = 'Laporan Penggajian'; var tp = {}, slips = DB.all('Slip_Gaji').filter(function (s) { return s.periode >= dari.slice(0, 7) && s.periode <= sampai.slice(0, 7) && ok(s.id_karyawan); });
    slips.forEach(function (s) { var o = tp[s.periode] = tp[s.periode] || { pend: 0, pot: 0, bersih: 0, n: 0 }; o.pend += num_(s.total_pendapatan); o.pot += num_(s.total_potongan); o.bersih += num_(s.gaji_bersih); o.n++; }); var ks = Object.keys(tp).sort();
    L.grafik.push({ tipe: 'batang', judul: 'Total gaji bersih per periode (Rp)', labels: ks, seri: [{ nama: 'Gaji bersih', nilai: ks.map(function (k) { return tp[k].bersih; }) }] });
    L.kolom = [{ k: 'periode', l: 'Periode' }, { k: 'n', l: 'Slip', t: 'n' }, { k: 'pend', l: 'Pendapatan', t: 'rp' }, { k: 'pot', l: 'Potongan', t: 'rp' }, { k: 'bersih', l: 'Gaji Bersih', t: 'rp' }]; L.baris = ks.map(function (k) { return { periode: k, n: tp[k].n, pend: tp[k].pend, pot: tp[k].pot, bersih: tp[k].bersih }; });
  } else if (jenis === 'karyawan') {
    L.judul = 'Laporan Karyawan'; var rowsK = DB.all('Karyawan').filter(function (k) { return ok(k.id_karyawan); }), dep = {}, kt = {}; rowsK.forEach(function (k) { if (!bool_(k.aktif)) return; dep[k.departemen || '-'] = (dep[k.departemen || '-'] || 0) + 1; var kn = kat[k.kategori] ? kat[k.kategori].nama : '-'; kt[kn] = (kt[kn] || 0) + 1; });
    L.grafik.push({ tipe: 'batang', judul: 'Karyawan aktif per departemen', labels: Object.keys(dep), seri: [{ nama: 'Orang', nilai: Object.keys(dep).map(function (k) { return dep[k]; }) }] }); L.grafik.push({ tipe: 'batang', judul: 'Per kategori', labels: Object.keys(kt), seri: [{ nama: 'Orang', nilai: Object.keys(kt).map(function (k) { return kt[k]; }) }] });
    L.kolom = [{ k: 'nama', l: 'Nama' }, { k: 'jabatan', l: 'Jabatan' }, { k: 'departemen', l: 'Departemen' }, { k: 'kategori', l: 'Kategori' }, { k: 'tgl_masuk', l: 'Masuk' }, { k: 'status', l: 'Status' }];
    L.baris = rowsK.map(function (k) { return { nama: k.nama, jabatan: k.jabatan, departemen: k.departemen, kategori: kat[k.kategori] ? kat[k.kategori].nama : '', tgl_masuk: tgl_(k.tgl_masuk), status: bool_(k.aktif) ? k.status || 'Aktif' : 'Nonaktif' }; });
  } else if (jenis === 'rekrutmen') {
    if (!adalahAdmin_(ctx.u)) throw galat_('FORBIDDEN', 'Laporan rekrutmen hanya untuk Admin HR.'); L.judul = 'Laporan Rekrutmen'; var lw = peta_('Lowongan'), th = {}; TAHAP.forEach(function (t) { th[t] = 0; }); DB.all('Pelamar').forEach(function (r) { th[r.tahap] = (th[r.tahap] || 0) + 1; });
    L.grafik.push({ tipe: 'batang', judul: 'Pelamar per tahap', labels: Object.keys(th), seri: [{ nama: 'Pelamar', nilai: Object.keys(th).map(function (k) { return th[k]; }) }] });
    L.kolom = [{ k: 'nama', l: 'Pelamar' }, { k: 'posisi', l: 'Posisi' }, { k: 'tahap', l: 'Tahap' }, { k: 'skor', l: 'Skor', t: 'n' }]; L.baris = DB.all('Pelamar').map(function (r) { return { nama: r.nama, posisi: (lw[r.id_lowongan] || {}).posisi || '', tahap: r.tahap, skor: num_(r.skor) }; });
  } else if (jenis === 'pinjaman') {
    if (!adalahAdmin_(ctx.u)) throw galat_('FORBIDDEN', 'Laporan pinjaman hanya untuk Admin HR.'); L.judul = 'Laporan Pinjaman & Reimbursement'; var st = {}; DB.all('Pinjaman').forEach(function (x) { st[x.status] = (st[x.status] || 0) + num_(x.sisa); });
    L.grafik.push({ tipe: 'batang', judul: 'Sisa pinjaman per status (Rp)', labels: Object.keys(st), seri: [{ nama: 'Rp', nilai: Object.keys(st).map(function (k) { return st[k]; }) }] });
    L.kolom = [{ k: 'jenis', l: 'Jenis' }, { k: 'nama', l: 'Karyawan' }, { k: 'tgl', l: 'Tanggal' }, { k: 'nominal', l: 'Nominal', t: 'rp' }, { k: 'status', l: 'Status' }];
    L.baris = DB.all('Pinjaman').map(function (x) { return { jenis: 'Pinjaman', nama: (peg[x.id_karyawan] || {}).nama || '', tgl: tgl_(x.tgl_mulai), nominal: num_(x.pokok), status: x.status + ' (sisa ' + rupiah_(x.sisa) + ')' }; }).concat(DB.all('Pengajuan').filter(function (r) { return r.jenis === 'Reimbursement' && tgl_(r.tgl_mulai) >= dari && tgl_(r.tgl_mulai) <= sampai; }).map(function (r) { return { jenis: 'Reimbursement', nama: (peg[r.pemohon_id] || {}).nama || '', tgl: tgl_(r.tgl_mulai), nominal: num_(r.nominal), status: r.status }; }));
  } else throw galat_('VALIDATION', 'Jenis laporan tidak dikenal.');
  return L;
}

function reg_Laporan_() {
  defA_('dash.data', { cache: true }, function (ctx) {
    var u = ctx.u; if (u.jenis === 'P') return dashKaryawan_(ctx);
    if (adaPeran_(u, ['admin'])) return dashAdminApprover_(ctx);
    if (adaPeran_(u, ['direksi'])) return dashAdminApprover_(ctx, 'direksi');          // Direksi: kehadiran seluruh perusahaan (baca saja) + persetujuan miliknya
    if (adaPeran_(u, ['approver'])) return dashAdminApprover_(ctx);
    return dashKaryawan_(ctx);
  });
  defA_('lap.data', { roles: ['admin', 'approver'], cache: true }, function (ctx, p) {
    if (!adalahAdmin_(ctx.u) && ['kehadiran', 'cuti_izin', 'lembur', 'karyawan'].indexOf(p.jenis) < 0) throw galat_('FORBIDDEN', 'Laporan ini hanya untuk Admin HR.'); return barisLaporan_(ctx, p);
  });
}

/* ===== Data.gs ===== */
/* ============================================================================
   Data.gs — Ekspor, impor (validasi + pratinjau dry-run + upsert idempoten), Data Contoh (isi/reset/permanen),
   migrasi dari spreadsheet lama (pindai dulu, baru jalankan; spreadsheet sumber tidak pernah diubah).
   ============================================================================ */
function tabEkspor_() { return Object.keys(SKEMA).filter(function (t) { return t !== 'Antrian_Notif'; }); }
function tabImpor_() { return Object.keys(SKEMA).filter(function (t) { return t !== 'Antrian_Notif' && t !== 'Audit_Log' && t !== 'Nomor_Surat'; }); }
var IMPOR_WAJIB = { Karyawan: ['nama', 'email'], Siswa_PKL: ['nama', 'email'], Lokasi: ['nama', 'lat', 'lng'], Kategori_Karyawan: ['nama', 'basis_gaji'], Jadwal_Shift: ['nama', 'jam_masuk', 'jam_pulang'], Absensi: ['id_subjek', 'tanggal', 'status'], Saldo_Cuti: ['id_karyawan', 'tahun', 'jatah'],
  SOP: ['judul'], Evaluasi: ['id_karyawan', 'periode', 'skor'], Lowongan: ['posisi'], Pelamar: ['nama', 'id_lowongan'], Komponen_Gaji: ['nama', 'jenis', 'metode', 'nilai_atau_rumus'], Aturan_Lembur: ['id_kategori', 'hari'], Pengumuman: ['judul', 'isi'], Master_Checklist_Onboarding: ['nama_item'], Riwayat_Karyawan: ['id_karyawan', 'tanggal', 'jenis'], Pengaturan: ['kunci'] };
var KOL_ANGKA = { gaji_pokok: 1, tarif_harian: 1, lat: 1, lng: 1, radius_meter: 1, skor: 1, jatah: 1, terpakai: 1, sisa: 1, pokok: 1, tenor_bulan: 1, nominal: 1, toleransi_menit: 1, pengali: 1, tier: 1, urutan: 1, durasi: 1, jumlah_dibutuhkan: 1, total_pendapatan: 1, total_potongan: 1, gaji_bersih: 1 };
var KOL_BOOL = { aktif: 1, wajib_selfie: 1, aturan_lembur_aktif: 1, is_kolektif: 1, opt_out: 1, wewenang_kolektif: 1, ikut_libur: 1, diliburkan: 1 };
function enumImpor_() { return { Absensi: { status: STATUS_ABSEN }, Pelamar: { tahap: TAHAP }, Kategori_Karyawan: { basis_gaji: ['Bulanan', 'Harian'] }, Komponen_Gaji: { jenis: ['Pendapatan', 'Potongan'], metode: ['Tetap', 'Persen', 'Rumus'] }, Aturan_Lembur: { hari: ['Kerja', 'Libur'] }, Riwayat_Karyawan: { jenis: ['Mutasi', 'Promosi', 'Kontrak', 'Peringatan', 'Lainnya'] } }; }
var BATAS_IMPOR = 2000;

function normNilai_(k, v) {
  if (v === null || v === undefined) return ''; if (v instanceof Date) return keString_(v); if (typeof v === 'string') v = v.trim();
  if (KOL_BOOL[k] && v !== '') return bool_(v); if (k === 'email' && v) return String(v).toLowerCase(); if (KOL_ANGKA[k] && v !== '') return Number(String(v).replace(',', '.'));
  return v;
}
function cekBaris_(tab, r, peg) {
  var e = [], wj = IMPOR_WAJIB[tab] || [];
  wj.forEach(function (k) { if (r[k] === undefined || r[k] === '' || r[k] === null) e.push('kolom "' + k + '" wajib diisi'); });
  Object.keys(r).forEach(function (k) {
    var v = r[k]; if (v === '' || v === null || v === undefined) return;
    if (/^(tgl|tanggal)/.test(k) && !/^\d{4}-\d{2}-\d{2}/.test(String(v))) e.push(k + ' harus yyyy-MM-dd (nilai: ' + String(v).slice(0, 20) + ')');
    if (KOL_ANGKA[k] && (typeof v !== 'number' || !isFinite(v))) e.push(k + ' harus angka');
    if (k === 'email' && !emailValid_(v)) e.push('email tidak valid');
    var en = enumImpor_()[tab]; if (en && en[k] && en[k].indexOf(v) < 0) e.push(k + ' harus salah satu: ' + en[k].join('/'));
  });
  if (tab === 'Absensi' && r.id_subjek && !DB.get('Karyawan', r.id_subjek) && !DB.get('Siswa_PKL', r.id_subjek)) e.push('id_subjek tidak ditemukan');
  if ((tab === 'Saldo_Cuti' || tab === 'Evaluasi' || tab === 'Riwayat_Karyawan') && r.id_karyawan && !DB.get('Karyawan', r.id_karyawan)) e.push('id_karyawan tidak ditemukan');
  if (tab === 'Pelamar' && r.id_lowongan && !DB.get('Lowongan', r.id_lowongan)) e.push('id_lowongan tidak ditemukan');
  if (tab === 'Lokasi' && r.lat !== '' && r.lat !== undefined && (r.lat < -90 || r.lat > 90)) e.push('lat di luar rentang');
  return e;
}
function cariTarget_(tab, r) {
  var pk = PK[tab];
  if (tab === 'Saldo_Cuti' && r.id_karyawan && r.tahun) return DB.get(tab, r.id_karyawan + '-' + r.tahun);
  if (r[pk]) { var x = DB.get(tab, String(r[pk])); if (x) return x; }
  if (tab === 'Karyawan' && r.email) return DB.find('Karyawan', function (k) { return String(k.email).toLowerCase() === r.email; });
  if (tab === 'Siswa_PKL' && r.email) return DB.find('Siswa_PKL', function (k) { return String(k.email).toLowerCase() === r.email; });
  if (tab === 'Absensi' && r.id_subjek && r.tanggal) return DB.find('Absensi', function (a) { return a.id_subjek === r.id_subjek && tgl_(a.tanggal) === tgl_(r.tanggal); });
  return null;
}
/* Rencana upsert: tidak menulis apa pun. Dipakai pratinjau, impor, dan migrasi. */
function rencanaImpor_(tab, baris) {
  if (tabImpor_().indexOf(tab) < 0) throw galat_('VALIDATION', 'Tab "' + tab + '" tidak dapat diimpor.');
  if (!baris || !baris.length) throw galat_('VALIDATION', 'Tidak ada baris data.'); if (baris.length > BATAS_IMPOR) throw galat_('VALIDATION', 'Maksimal ' + BATAS_IMPOR + ' baris sekali impor. Pecah berkasnya.');
  var kol = KOLOM[tab], dikenal = {}, tak = {}, rencana = [], seen = {}, ringkas = { tambah: 0, ubah: 0, lewati: 0, galat: 0 };
  kol.forEach(function (c) { dikenal[c] = 1; });
  baris.forEach(function (b, i) {
    var r = {}; Object.keys(b).forEach(function (k) { var kk = String(k).trim(); if (!dikenal[kk]) { tak[kk] = 1; return; } if (KOLOM_SERVER[kk]) return; r[kk] = normNilai_(kk, b[k]); });
    var err = cekBaris_(tab, r), tgt = err.length ? null : cariTarget_(tab, r), aksi, pesan = '';
    var kunciUnik = tab + '|' + (r[PK[tab]] || r.email || (r.id_subjek + '|' + r.tanggal) || i); if (!err.length && seen[kunciUnik] && (r[PK[tab]] || r.email || r.id_subjek)) err.push('baris ganda di berkas (kunci sama)'); seen[kunciUnik] = 1;
    if (err.length) { aksi = 'galat'; pesan = err.join('; '); }
    else if (tgt) { var beda = Object.keys(r).filter(function (k) { return k !== PK[tab] && r[k] !== '' && String(tgl_(r[k]) && /^(tgl|tanggal)/.test(k) ? tgl_(tgt[k]) : tgt[k]) !== String(/^(tgl|tanggal)/.test(k) ? tgl_(r[k]) : r[k]); }); aksi = beda.length ? 'ubah' : 'lewati'; pesan = beda.length ? 'ubah: ' + beda.slice(0, 5).join(', ') : 'sama persis'; }
    else { aksi = 'tambah'; }
    ringkas[aksi]++; rencana.push({ baris: i + 2, aksi: aksi, pesan: pesan, data: r, target: tgt ? tgt[PK[tab]] : '' });
  });
  return { ringkas: ringkas, rencana: rencana, tak_dikenal: Object.keys(tak) };
}
function terapkanRencana_(ctx, tab, rencana) {
  var n = { tambah: 0, ubah: 0 };
  rencana.forEach(function (x) {
    if (x.aksi === 'ubah') { var patch = {}; Object.keys(x.data).forEach(function (k) { if (k !== PK[tab] && x.data[k] !== '') patch[k] = x.data[k]; }); DB.ubah(tab, x.target, patch); n.ubah++; }
    else if (x.aksi === 'tambah') {
      var d = Object.assign({}, x.data);
      if (tab === 'Saldo_Cuti') { d.id = d.id_karyawan + '-' + d.tahun; d.sisa = num_(d.jatah) - num_(d.terpakai); }
      if (tab === 'Karyawan') { d.aktif = d.aktif === '' || d.aktif === undefined ? true : d.aktif; d.status = d.status || 'Aktif'; d.role = d.role ? normRole_(d.role) : 'karyawan'; }
      if (tab === 'Siswa_PKL') { d.aktif = d.aktif === '' || d.aktif === undefined ? true : d.aktif; d.status = d.status || 'Aktif'; }
      if (tab === 'Absensi') d.sumber = 'Impor'; if (tab === 'Pengaturan') { var s = DB.get('Pengaturan', d.kunci); if (s) { DB.update('Pengaturan', d.kunci, { nilai: String(d.nilai) }); n.ubah++; return; } }
      if (d[PK[tab]] === '') delete d[PK[tab]]; var r = DB.tambah(tab, d); if (tab === 'Karyawan') pastikanSaldo_(r.id_karyawan, ctx.tgl.slice(0, 4)); n.tambah++;
    }
  });
  return n;
}
function bacaSumber_(sh) {
  var last = sh.getLastRow(), lc = sh.getLastColumn(); if (last < 2 || lc < 1) return [];
  var head = sh.getRange(1, 1, 1, lc).getValues()[0].map(function (h) { return String(h).trim(); }), vals = sh.getRange(2, 1, last - 1, lc).getValues(), out = [];
  vals.forEach(function (r) { var o = {}, ada = false; head.forEach(function (h, j) { if (h) { var v = keString_(r[j]); o[h] = v; if (v !== '') ada = true; } }); if (ada) out.push(o); }); return out;
}

/* ---------- Data Contoh ---------- */
function hapusDummy_() {
  var dk = {}, dp = {}, dpng = {}, dabs = {}, dpj = {}, hasil = {}, pasti = function (t) { return DB.all(t).filter(function (r) { return bool_(r.is_dummy); }); };
  pasti('Karyawan').forEach(function (r) { dk[r.id_karyawan] = 1; }); pasti('Siswa_PKL').forEach(function (r) { dp[r.id_siswa] = 1; });
  DB.all('Pengajuan').forEach(function (r) { if (bool_(r.is_dummy) || dk[r.pemohon_id] || dp[r.pemohon_id]) dpng[r.id_pengajuan] = 1; });
  DB.all('Pinjaman').forEach(function (r) { if (bool_(r.is_dummy) || dk[r.id_karyawan]) dpj[r.id_pinjaman] = 1; });
  DB.all('Absensi').forEach(function (r) { if (bool_(r.is_dummy) || (r.tipe_subjek === 'Karyawan' ? dk[r.id_subjek] : dp[r.id_subjek])) dabs[r.id_absen] = 1; });
  var yatim = { Dokumen_Karyawan: function (r) { return dk[r.id_karyawan]; }, Riwayat_Karyawan: function (r) { return dk[r.id_karyawan]; }, Saldo_Cuti: function (r) { return dk[r.id_karyawan]; }, Slip_Gaji: function (r) { return dk[r.id_karyawan]; }, Checklist_Onboarding: function (r) { return dk[r.id_karyawan]; }, Dokumen_Terbit: function (r) { return dk[r.id_karyawan]; },
    Evaluasi: function (r) { return dk[r.id_karyawan] || dk[r.penilai_id]; }, Pinjaman: function (r) { return dpj[r.id_pinjaman]; }, Pengajuan: function (r) { return dpng[r.id_pengajuan]; }, Absensi: function (r) { return dabs[r.id_absen]; }, Pengajuan_Anggota: function (r) { return dpng[r.id_pengajuan] || dk[r.id_karyawan]; },
    Approval_Steps: function (r) { return dpng[r.id_pengajuan]; }, Cicilan_Pinjaman: function (r) { return dpj[r.id_pinjaman]; }, Log_Edit_Absensi: function (r) { return dabs[r.id_absen]; }, CRM_Kontak: function (r) { return (r.sumber === 'karyawan' && dk[r.ref_id]) || (r.sumber === 'pkl' && dp[r.ref_id]); } };
  var peringatan = DB.all('Pengajuan').filter(function (r) { return !dpng[r.id_pengajuan] && r.status === 'Menunggu'; }).filter(function (r) { return stepsPng_(r.id_pengajuan).some(function (s) { return s.keputusan === 'Menunggu' && dk[s.approver_id]; }); }).length;
  Object.keys(SKEMA).forEach(function (t) {
    if (NOTAIL[t]) return; var d = muatTabel_(t), kept = [], buang = 0, y = yatim[t];
    d.rows.forEach(function (r) { if (r.__kosong) return; if (bool_(r.is_dummy) || (y && y(r))) buang++; else kept.push(r); });
    if (buang || d.rows.some(function (r) { return r.__kosong; })) { DB.ganti(t, kept); if (buang) hasil[t] = buang; }
  });
  return { dihapus: hasil, peringatan_pengajuan_nyata: peringatan };
}
function hitungDummy_() { var o = {}; Object.keys(SKEMA).forEach(function (t) { if (NOTAIL[t]) return; var n = DB.all(t).filter(function (r) { return bool_(r.is_dummy); }).length; if (n) o[t] = n; }); return o; }

/* ---------- Migrasi dari spreadsheet lama ---------- */
var TAB_MIGRASI = ['Kategori_Karyawan', 'Lokasi', 'Jadwal_Shift', 'Karyawan', 'Siswa_PKL', 'Saldo_Cuti', 'Absensi', 'Riwayat_Karyawan', 'SOP', 'Lowongan', 'Pelamar', 'Evaluasi', 'Komponen_Gaji', 'Aturan_Lembur', 'Pengumuman'];
function bukaSumber_(id) { try { return SpreadsheetApp.openById(String(id).trim()); } catch (e) { throw galat_('VALIDATION', 'Spreadsheet sumber tidak dapat dibuka. Pastikan ID benar dan akun pemilik skrip punya akses.'); } }
function rencanaMigrasi_(idSumber, tabs) {
  var src = bukaSumber_(idSumber), out = [];
  (tabs && tabs.length ? tabs : TAB_MIGRASI).forEach(function (t) {
    if (TAB_MIGRASI.indexOf(t) < 0) return; var sh = src.getSheetByName(t); if (!sh) { out.push({ tab: t, ada: false }); return; }
    var baris = bacaSumber_(sh); if (!baris.length) { out.push({ tab: t, ada: true, jumlah: 0, ringkas: { tambah: 0, ubah: 0, lewati: 0, galat: 0 }, rencana: [] }); return; }
    try { var rc = rencanaImpor_(t, baris.slice(0, BATAS_IMPOR)); out.push({ tab: t, ada: true, jumlah: baris.length, ringkas: rc.ringkas, tak_dikenal: rc.tak_dikenal, rencana: rc.rencana }); } catch (e) { out.push({ tab: t, ada: true, jumlah: baris.length, galat: e.message }); }
  });
  return out;
}

function reg_Data_() {
  defA_('data.skema', { roles: ['admin'] }, function () {
    return tabEkspor_().map(function (t) { return { tab: t, kolom: KOLOM[t].filter(function (c) { return !KOLOM_RAHASIA[c]; }), wajib: IMPOR_WAJIB[t] || [], bisa_impor: tabImpor_().indexOf(t) >= 0, kunci: PK[t] }; });
  });
  defA_('data.ekspor', { roles: ['admin'] }, function (ctx, p) {
    wajib_(p, ['tab']); if (tabEkspor_().indexOf(p.tab) < 0) throw galat_('VALIDATION', 'Tab tidak dikenal.');
    var kol = KOLOM[p.tab].filter(function (c) { return !KOLOM_RAHASIA[c]; }), rows = p.tab === 'Audit_Log' ? bacaTerakhir_('Audit_Log', 3000) : DB.all(p.tab);
    return { tab: p.tab, kolom: kol, baris: rows.map(function (r) { return kol.map(function (c) { var v = r[c]; return v === undefined || v === null ? '' : v; }); }) };
  });
  defA_('data.impor_pratinjau', { roles: ['admin'] }, function (ctx, p) {
    wajib_(p, ['tab']); var rc = rencanaImpor_(p.tab, p.baris);
    return { ringkas: rc.ringkas, tak_dikenal: rc.tak_dikenal, detail: rc.rencana.filter(function (x) { return x.aksi !== 'lewati'; }).slice(0, 150).map(function (x) { return { baris: x.baris, aksi: x.aksi, pesan: x.pesan }; }), total: rc.rencana.length };
  });
  defA_('data.impor_terapkan', { roles: ['admin'], tulis: true }, function (ctx, p) {
    wajib_(p, ['tab']); if (p.konfirmasi !== true) throw galat_('VALIDATION', 'Konfirmasi diperlukan.'); var rc = rencanaImpor_(p.tab, p.baris);
    if (rc.ringkas.galat && !p.lewati_galat) throw galat_('VALIDATION', rc.ringkas.galat + ' baris bermasalah. Perbaiki berkas atau pilih "lewati baris bermasalah".');
    var n = terapkanRencana_(ctx, p.tab, rc.rencana); audit_(ctx, 'impor', 'data', p.tab, { tambah: n.tambah, ubah: n.ubah, galat: rc.ringkas.galat }); return { tambah: n.tambah, ubah: n.ubah, dilewati: rc.ringkas.lewati, galat: rc.ringkas.galat };
  });
  defA_('dummy.status', { roles: ['admin'] }, function () { return { jumlah: hitungDummy_(), mode: setting_('MODE_DUMMY'), permanen: prop_('DUMMY_PERMANEN') === '1' }; });
  defA_('dummy.isi', { roles: ['admin'], tulis: true }, function (ctx) {
    if (prop_('DUMMY_PERMANEN') === '1') throw galat_('CONFLICT', 'Data contoh sudah dinonaktifkan permanen.'); if (Object.keys(hitungDummy_()).length) throw galat_('CONFLICT', 'Data contoh sudah ada.');
    var h = seedDummy_(ctx); setSetting_('MODE_DUMMY', 'aktif'); audit_(ctx, 'isi_dummy', 'data', '', h); return { ok: true };
  });
  defA_('dummy.reset', { roles: ['admin'], tulis: true }, function (ctx, p) {
    if (p.ketik !== 'RESET' || p.konfirmasi !== true) throw galat_('VALIDATION', 'Ketik RESET dan centang konfirmasi untuk melanjutkan.');
    var h = hapusDummy_(); setSetting_('MODE_DUMMY', 'nonaktif'); delProp_('DUMMY_PASS'); audit_(ctx, 'reset_dummy', 'data', '', h); return h;
  });
  defA_('dummy.permanen', { roles: ['admin'], tulis: true }, function (ctx, p) {
    if (p.ketik !== 'PERMANEN') throw galat_('VALIDATION', 'Ketik PERMANEN untuk melanjutkan.'); if (Object.keys(hitungDummy_()).length) throw galat_('CONFLICT', 'Hapus data contoh lebih dulu (Reset).');
    setProp_('DUMMY_PERMANEN', '1'); setSetting_('MODE_DUMMY', 'nonaktif'); audit_(ctx, 'dummy_permanen', 'data', '', {}); return { ok: true };
  });
  defA_('migrasi.pindai', { roles: ['admin'] }, function (ctx, p) {
    wajib_(p, ['id_sumber']); return { hasil: rencanaMigrasi_(p.id_sumber, p.tabs).map(function (x) { var y = Object.assign({}, x); y.contoh = (x.rencana || []).filter(function (r) { return r.aksi !== 'lewati'; }).slice(0, 8).map(function (r) { return { baris: r.baris, aksi: r.aksi, pesan: r.pesan }; }); delete y.rencana; return y; }) };
  });
  defA_('migrasi.jalankan', { roles: ['admin'], tulis: true }, function (ctx, p) {
    wajib_(p, ['id_sumber']); if (p.konfirmasi !== true) throw galat_('VALIDATION', 'Konfirmasi diperlukan. Jalankan "Pindai" lebih dulu.');
    var hasil = [], plan = rencanaMigrasi_(p.id_sumber, p.tabs);
    plan.forEach(function (x) { if (!x.ada || x.galat || !x.rencana || !x.rencana.length) { hasil.push({ tab: x.tab, dilewati: true, alasan: x.galat || (x.ada ? 'kosong' : 'tab tidak ada') }); return; } var n = terapkanRencana_(ctx, x.tab, x.rencana); hasil.push({ tab: x.tab, tambah: n.tambah, ubah: n.ubah, galat: x.ringkas.galat }); });
    audit_(ctx, 'migrasi', 'data', '', { hasil: hasil }); return { hasil: hasil };
  });
}

/* ===== Sistem.gs ===== */
/* ============================================================================
   Sistem.gs — setupAppEnvironment() (satu klik, idempoten), pemicu waktu, pemeliharaan harian/bulanan,
   info sistem & audit log. Jalankan dari editor Apps Script: pilih setupAppEnvironment → Run.
   ============================================================================ */
function siapkanSheet_(ss) {
  Object.keys(SKEMA).forEach(function (t) {
    var sh = ss.getSheetByName(t) || ss.insertSheet(t), need = KOLOM[t], lc = sh.getLastColumn(), head = lc ? sh.getRange(1, 1, 1, lc).getValues()[0].map(String).filter(String) : [];
    var tambah = need.filter(function (c) { return head.indexOf(c) < 0; });
    if (tambah.length) { var baru = head.concat(tambah); sh.getRange(1, 1, 1, baru.length).setValues([baru]); head = baru; }
    sh.getRange(1, 1, 1, head.length).setFontWeight('bold').setBackground('#FFD93B'); sh.setFrozenRows(1);
    head.forEach(function (c, i) { if (KOLOM_TEKS[c]) sh.getRange(1, i + 1, sh.getMaxRows(), 1).setNumberFormat('@'); });
  });
  var sh1 = ss.getSheetByName('Sheet1') || ss.getSheetByName('Sheet 1') || ss.getSheetByName('Lembar1'); if (sh1 && ss.getSheets().length > 1 && sh1.getLastRow() === 0) ss.deleteSheet(sh1);
}
function buatAdminAwal_() {
  if (DB.find('Karyawan', function (r) { return bool_(r.aktif) && /admin/.test(String(r.role).toLowerCase()) && !bool_(r.is_dummy); })) return;
  var em = ''; try { em = Session.getActiveUser().getEmail() || Session.getEffectiveUser().getEmail(); } catch (e) { }
  em = String(em || 'admin@hrmini.id').toLowerCase(); if (emailTerpakai_(em, '')) em = 'admin.hr@hrmini.id';
  var sandi = sandiAcak_(12), salt = Utilities.getUuid(), kat = DB.all('Kategori_Karyawan')[0];
  var r = DB.tambah('Karyawan', { nama: 'Admin HR', email: em, no_hp: '', jabatan: 'Admin HR', departemen: 'Human Resources', kategori: kat ? kat.id_kategori : '', tgl_masuk: hariIni_(), status: 'Aktif', role: 'admin', gaji_pokok: 0, tarif_harian: 0, aktif: true, password_hash: hashPass_(sandi, salt), salt: salt, id_shift: (DB.all('Jadwal_Shift')[0] || {}).id_shift || '', id_lokasi: (DB.all('Lokasi')[0] || {}).id_lokasi || '' });
  pastikanSaldo_(r.id_karyawan, hariIni_().slice(0, 4));
  Logger.log('👤 AKUN ADMIN HR AWAL (catat sekarang):'); Logger.log('   Email     : ' + em); Logger.log('   Kata sandi: ' + sandi); Logger.log('   → Segera ganti di menu Profil setelah masuk.');
}
function setupAppEnvironment() {
  Logger.log('🚀 Menyiapkan ' + APP_NAME + ' v' + APP_VERSION + ' …'); pasangEnv_();
  var root; if (!prop_('ROOT_FOLDER_ID')) { root = DriveApp.createFolder('HRMini'); setPropSekarang_('ROOT_FOLDER_ID', root.getId()); Logger.log('📁 Folder Drive: ' + root.getUrl()); }
  var ss = null; if (prop_('SPREADSHEET_ID')) { try { ss = SpreadsheetApp.openById(prop_('SPREADSHEET_ID')); } catch (e) { ss = null; } }
  if (!ss) { ss = SpreadsheetApp.create('HRMini — Database'); DriveApp.getFileById(ss.getId()).moveTo(folderRoot_()); setPropSekarang_('SPREADSHEET_ID', ss.getId()); Logger.log('📊 Spreadsheet: ' + ss.getUrl()); }
  _SS = null; _DB = {}; siapkanSheet_(ss); bersihkanCache(); setupRahasia_();
  kunci_(function () {
    seedDefaults_(); buatAdminAwal_();
    if (setting_('MODE_DUMMY') === 'aktif' && prop_('DUMMY_PERMANEN') !== '1' && !Object.keys(hitungDummy_()).length) { var h = seedDummy_({ u: { nama: 'Sistem', id: 'SISTEM' }, tgl: hariIni_() }); Logger.log('🎲 Data contoh terisi (' + JSON.stringify(h) + '). Kata sandi akun contoh ada di Pengaturan → Data.'); }
  });
  pasangPemicu(); ['Selfie_Absensi', 'Dokumen_Karyawan', 'Slip_Gaji', 'Dokumen_Terbit', 'Logo'].forEach(function (f) { folder_(f); });
  Logger.log('✅ SETUP SELESAI. Spreadsheet: ' + ss.getUrl()); Logger.log('Langkah berikut: Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone), lalu tempel URL /exec ke frontend/js/config.js.');
  return { spreadsheet: ss.getUrl() };
}
function pasangPemicu() {
  var ada = {}; ScriptApp.getProjectTriggers().forEach(function (t) { ada[t.getHandlerFunction()] = t; });
  ['pemicuMenit', 'pemicuHarian', 'pemicuBulanan'].forEach(function (n) { if (ada[n]) ScriptApp.deleteTrigger(ada[n]); });
  ScriptApp.newTrigger('pemicuMenit').timeBased().everyMinutes(1).create();
  ScriptApp.newTrigger('pemicuHarian').timeBased().everyDays(1).atHour(1).create();
  ScriptApp.newTrigger('pemicuBulanan').timeBased().onMonthDay(1).atHour(2).create();
  Logger.log('⏱ Pemicu terpasang: tiap menit (antrean notifikasi + penghangat), harian 01:00, bulanan tgl 1 02:00.');
}
function bersihkanSelfie_(maks) {
  var lok = peta_('Lokasi'), hariIni = hariIni_(), n = 0;
  DB.all('Absensi').forEach(function (r) {
    if (n >= maks || (!r.selfie_id && !r.selfie_pulang_id)) return; var ret = num_((lok[r.id_lokasi] || {}).selfie_retensi_hari) || 90;
    if (tgl_(r.tanggal) < tambahHari_(hariIni, -ret)) { hapusBerkas_(r.selfie_id); hapusBerkas_(r.selfie_pulang_id); DB.update('Absensi', r.id_absen, { selfie_id: '', selfie_pulang_id: '' }); n++; }
  }); return n;
}
function pemicuHarian() {
  pasangEnv_(); var hasil = {};
  try {
    kunci_(function () {
      var hi = hariIni_(); hasil.alpa = tandaiAlpa_(tambahHari_(hi, -3), tambahHari_(hi, -1));
      DB.all('Siswa_PKL').forEach(function (s) { if (s.status !== 'Selesai' && tgl_(s.tgl_selesai) && tgl_(s.tgl_selesai) < hi) DB.update('Siswa_PKL', s.id_siswa, { status: 'Selesai' }); });
      hasil.selfie = bersihkanSelfie_(300);
      var lama = tambahHari_(hi, -7), semua = DB.all('Antrian_Notif'), tetap = semua.filter(function (r) { return !(r.status === 'Terkirim' && tgl_(r.dikirim_pada) < lama); }); if (tetap.length !== semua.length) DB.ganti('Antrian_Notif', tetap);
      var k = kontrakMendekati_(num_(setting_('KONTRAK_PENGINGAT_HARI', '30')));
      if (k.length && prop_('KONTRAK_NOTIF_TGL') !== hi) { setProp_('KONTRAK_NOTIF_TGL', hi); var ringkasan = k.slice(0, 8).map(function (x) { return x.nama + ' — ' + x.jenis + ' (' + tglIndo_(x.tanggal) + ')'; }).join('; ');
        kirimNotifBatch_('KONTRAK_BERAKHIR', penerimaPeran_('admin').map(function (a) { return { penerima: a, vars: { jumlah: k.length, ringkasan: ringkasan }, refId: 'KONTRAK-' + hi }; })); }
    });
    prosesAntrian_({});
  } catch (e) { console.error('pemicuHarian: ' + e.message); }
  try { aiFlushPemakaian_(); } catch (e) { console.error('aiFlushPemakaian_: ' + e.message); }      // salin statistik pemakaian AI ke sheet (sekali sehari)
  Logger.log('pemicuHarian ' + JSON.stringify(hasil));
}
function pemicuBulanan() {
  pasangEnv_(); var bln = num_(setting_('ARSIP_BULAN', '3')), n = 0;
  try {
    if (bln > 0) kunci_(function () {
      var batas = tambahHari_(hariIni_(), -30 * bln), semua = DB.all('Absensi'), tetap = [];
      semua.forEach(function (r) { if (tgl_(r.tanggal) < batas) { DB.log('Absensi_Arsip', r); n++; } else tetap.push(r); }); if (n) DB.ganti('Absensi', tetap);
    });
    var sh = sheet_('Audit_Log'), last = sh.getLastRow(); if (last > 5000) { sh.deleteRows(2, last - 4000); }
  } catch (e) { console.error('pemicuBulanan: ' + e.message); } Logger.log('arsip: ' + n + ' baris absensi dipindah.');
}
function reg_Sistem_() {
  defA_('sistem.info', { roles: ['admin'] }, function () {
    var tr = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); });
    return { versi: APP_VERSION, spreadsheet: ss_().getUrl(), pemicu: tr, kuota_email: (function () { try { return MailApp.getRemainingDailyQuota(); } catch (e) { return null; } })(), tab: Object.keys(SKEMA).length, zona: Session.getScriptTimeZone(), warm: setting_('KEEP_WARM') !== 'off' };
  });
  defA_('audit.list', { roles: ['admin'] }, function (ctx, p) {
    var q = String(p.q || '').toLowerCase(), modul = p.modul || '', rows = bacaTerakhir_('Audit_Log', 1500);
    return rows.filter(function (r) { return (!modul || r.modul === modul) && (!q || (r.pengguna + ' ' + r.aksi + ' ' + r.id_objek + ' ' + r.detail).toLowerCase().indexOf(q) >= 0); }).slice(0, 300);
  });
  defA_('cache.segarkan', { roles: ['admin'] }, function () { bersihkanCache(); return { ok: true }; });
  defA_('sistem.ping', { publik: true }, function () { return { ok: true, waktu: sekarang_() }; });
  defA_('sistem.pemeliharaan', { roles: ['admin'], tulis: true }, function (ctx, p) {
    var n = 0; if (p.tugas === 'selfie') n = bersihkanSelfie_(300); else throw galat_('VALIDATION', 'Tugas tidak dikenal.'); return { diproses: n };
  });
}

/* ===== AI.gs ===== */
/**
 * AI.gs — Modul Setup API AI multi-penyedia (skill: setup-ai-api), dipasang ke mesin HRMini.
 * Penyedia bawaan: Google Gemini, Groq, OpenRouter, Mistral + penyedia lain yang kompatibel format OpenAI.
 * - Kunci API di Script Properties (AI_KEY_<ID_AI>); tidak pernah ke Sheets, frontend, atau log.
 * - Urutan prioritas + failover otomatis; penyedia yang kena kuota/limit dijeda 10 menit.
 * - Model dipilih lewat dropdown: katalog rekomendasi (AI_PRESET) + daftar langsung dari API penyedia (/models).
 * Dipakai modul lain lewat: aiJalankan_(prompt, { gambar, mime, json }) — mis. OCR KTP (Karyawan.gs → kar.ocr_ktp).
 * Adaptor: helper HRMini berbeda kontrak dengan skill (DB.find(t, fn), num_(v), tanpa ok_/fail_), maka modul ini memakai
 * adaptor berawalan "ai" (aiOk_, aiFail_, aiDB, aiLock_, aiLog_ …) di bawah — helper aplikasi tidak diubah.
 */

/** 'gambar' bila aplikasi mengirim foto ke AI (OCR KTP/KK, struk, dokumen); 'teks' bila hanya teks. */
var AI_KEBUTUHAN = 'gambar';
var AI_JEDA_KUOTA_DTK = 600;          // penyedia yang kena kuota/limit dilewati dulu selama 10 menit
var AI_CACHE_MODEL_DTK = 21600;       // daftar model dari penyedia disimpan 6 jam
var AI_TABEL = 'Pengaturan_AI';
function aiNamaApp_() { return (typeof APP_NAME !== 'undefined' && APP_NAME) || 'Aplikasi GAS'; }
function aiTz_() { return Session.getScriptTimeZone() || 'Asia/Jakarta'; }
function aiAppUrl_() { try { return (typeof setting_ === 'function' && setting_('APP_URL')) || 'https://github.io'; } catch (e) { return 'https://github.io'; } }

/** Katalog penyedia (dicek 16 Des 2026). model[0] = bawaan saat setup; gambar = bisa membaca gambar. Perbarui berkala. */
var AI_PRESET = {
  gemini: {
    penyedia: 'Google Gemini', jenis: 'gemini', endpoint: 'https://generativelanguage.googleapis.com/v1beta',
    kunciUrl: 'https://aistudio.google.com/apikey', batas: 'Paket gratis AI Studio: cek kuota harian di aistudio.google.com',
    model: [
      { id: 'gemini-flash-latest', ket: 'Flash terbaru (alias, ikut diperbarui Google)', gambar: true },
      { id: 'gemini-flash-lite-latest', ket: 'Flash-Lite terbaru (alias) — paling hemat & cepat', gambar: true },
      { id: 'gemini-3.7-flash', ket: 'Gemini 3.7 Flash (versi tetap)', gambar: true },
      { id: 'gemini-3.5-flash-lite', ket: 'Gemini 3.5 Flash-Lite (versi tetap)', gambar: true },
      { id: 'gemini-2.5-flash', ket: 'Gemini 2.5 Flash (generasi lama)', gambar: true }
    ]
  },
  groq: {
    penyedia: 'Groq', jenis: 'openai', endpoint: 'https://api.groq.com/openai/v1',
    kunciUrl: 'https://console.groq.com/keys', batas: 'Cek batas per menit/hari di console.groq.com',
    model: [
      { id: 'qwen/qwen3.8-27b', ket: 'Qwen 3.8 27B — teks + gambar (preview)', gambar: true },
      { id: 'openai/gpt-oss-120b', ket: 'GPT-OSS 120B — teks saja', gambar: false },
      { id: 'openai/gpt-oss-20b', ket: 'GPT-OSS 20B — teks saja, cepat', gambar: false }
    ]
  },
  openrouter: {
    penyedia: 'OpenRouter', jenis: 'openai', endpoint: 'https://openrouter.ai/api/v1',
    kunciUrl: 'https://openrouter.ai/settings/keys', batas: 'Model gratis (:free) dibatasi per hari; cek openrouter.ai/models',
    model: [
      { id: 'openrouter/free', ket: 'Router model gratis — teks + gambar', gambar: true, gratis: true },
      { id: 'inclusionai/ling-3.0-flash-vl:free', ket: 'Ling 3.0 Flash VL gratis — teks + gambar', gambar: true, gratis: true },
      { id: 'openrouter/auto', ket: 'Router otomatis (berbayar)', gambar: true, gratis: false },
      { id: 'google/gemini-2.5-flash', ket: 'Gemini 2.5 Flash via OpenRouter (berbayar)', gambar: true, gratis: false }
    ]
  },
  mistral: {
    penyedia: 'Mistral', jenis: 'openai', endpoint: 'https://api.mistral.ai/v1',
    kunciUrl: 'https://console.mistral.ai/api-keys', batas: 'Cek batas paket di console.mistral.ai',
    model: [
      { id: 'mistral-small-latest', ket: 'Mistral Small terbaru — teks + gambar, hemat', gambar: true },
      { id: 'mistral-medium-latest', ket: 'Mistral Medium terbaru — teks + gambar', gambar: true },
      { id: 'mistral-large-latest', ket: 'Mistral Large terbaru — teks + gambar', gambar: true },
      { id: 'ministral-8b-latest', ket: 'Ministral 8B — teks + gambar, ringan', gambar: true }
    ]
  }
};
var AI_URUTAN_PRESET = ['gemini', 'groq', 'openrouter', 'mistral'];
/** Tebakan kemampuan gambar untuk penyedia yang daftar modelnya tidak menyebutkannya (mis. Groq). */
var AI_POLA_GAMBAR = /(vision|[-_/]vl\b|-vl-|qwen3[.-]?vl|qwen3\.[5-9]|llama-4|scout|maverick|pixtral|muse-spark|gemma-3-(4|12|27)b|gemini|gpt-4o|gpt-4\.1|gpt-5|claude)/i;
/** Model yang bukan untuk chat (suara, embedding, gambar keluaran, dst.) tidak ditampilkan. */
var AI_POLA_BUKAN_CHAT = /(whisper|orpheus|tts|transcribe|speech|audio|embed|moderation|guard|ocr|imagen|veo|lyria|-image\b|image-|native-audio|-live|realtime|aqa|robotics|rerank)/i;

/* ============================ ADAPTOR KE HELPER HRMINI ============================ */
function aiOk_(data, pesan) { return { success: true, data: data === undefined ? null : data, message: pesan || '' }; }
function aiFail_(pesan, extra) { var o = { success: false, data: null, message: pesan || 'Gagal.' }; if (extra) Object.keys(extra).forEach(function (k) { o[k] = extra[k]; }); return o; }
function aiNum_(v, def) { var n = Number(v); return v !== '' && v !== null && v !== undefined && isFinite(n) ? n : (def === undefined ? 0 : def); }
function aiTrim_(v) { return String(v == null ? '' : v).trim(); }
function aiPotong_(s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
function aiNow_() { return sekarang_(); }
function aiToday_() { return hariIni_(); }
function aiLock_(fn) { return fn(); }                       // aksi tulis ai.* sudah berjalan di dalam kunci_() router HRMini (lock + flush sekali)
function aiLog_(ctx, aksi, objek, lama, baru) { audit_(ctx, aksi, 'ai', objek, { lama: aiPotong_(lama, 200), baru: aiPotong_(baru, 200) }); }   // nilai kunci API tidak pernah dikirim ke sini
var aiDB = {
  all: function (t) { return DB.all(t).map(bersihRow_); },
  find: function (t, kol, nilai) { return DB.find(t, function (r) { return String(r[kol]) === String(nilai); }); },
  count: function (t) { return DB.all(t).length; },
  appendBatch: function (t, rows) { return rows.map(function (r) { return DB.tambah(t, r); }); },
  updateBatch: function (t, kunci, rows) { rows.forEach(function (r) { if (!DB.get(t, r[kunci])) return; var pt = {}; Object.keys(r).forEach(function (k) { if (k !== kunci) pt[k] = r[k]; }); DB.update(t, r[kunci], pt); }); },
  deleteWhere: function (t, fn) { DB.all(t).filter(fn).forEach(function (r) { DB.hapus(t, r[PK[t]]); }); }
};

/* ============================ DAFTAR PENYEDIA ============================ */
function aiPresetDari_(endpoint) {
  var e = String(endpoint || '');
  if (/generativelanguage\.googleapis\.com/.test(e)) return 'gemini';
  if (/api\.groq\.com/.test(e)) return 'groq';
  if (/openrouter\.ai/.test(e)) return 'openrouter';
  if (/api\.mistral\.ai/.test(e)) return 'mistral';
  return 'lain';
}
function aiDaftar_() {                                      // tabel dibaca dari cache L1 berversi (pengganti memo_/bump_)
  return aiDB.all(AI_TABEL).map(function (r) {
    var ep = String(r.Endpoint || '').replace(/\/+$/, '');
    return { id: r.ID_AI, penyedia: r.Penyedia, model: r.Model, urutan: aiNum_(r.Urutan_Prioritas, 99), aktif: r.Status_Aktif === 'Aktif',
      jenis: r.Jenis_API === 'gemini' ? 'gemini' : 'openai', endpoint: ep, preset: aiPresetDari_(ep), batas: r.Batas_Harian_Catatan || '',
      punyaKunci: !!prop_('AI_KEY_' + r.ID_AI) };
  }).sort(function (a, b) { return a.urutan - b.urutan; });
}
/** Baris awal untuk setup (dipanggil sekali bila sheet Pengaturan_AI kosong). ID dibuat otomatis (AI-0001 …). */
function aiBarisAwal_() {
  return AI_URUTAN_PRESET.map(function (k, i) {
    var p = AI_PRESET[k];
    return { Penyedia: p.penyedia, Model: p.model[0].id, Urutan_Prioritas: i + 1, Status_Aktif: 'Aktif',
      Pemakaian_Hari_Ini: 0, Batas_Harian_Catatan: p.batas, Jenis_API: p.jenis, Endpoint: p.endpoint, Tanggal_Pemakaian: '',
      Total_Berhasil: 0, Total_Gagal: 0, Rata_ms: 0, Terakhir_Error: '', Diperbarui: aiNow_() };
  });
}
/** Isi 4 penyedia bawaan bila tabel masih kosong (aman dijalankan ulang). */
function aiSeed_() {
  try { if (aiDB.count(AI_TABEL)) return 0; } catch (e) { return 0; }
  return aiDB.appendBatch(AI_TABEL, aiBarisAwal_()).length;
}

/* =========================== PEMAKAIAN HARIAN =========================== */
function aiPakai_(id) {
  var raw = prop_('AIU_' + id), u = {};
  try { u = JSON.parse(raw || '{}'); } catch (e) { }
  if (u.tgl !== aiToday_()) u = { tgl: aiToday_(), n: 0, ok: u.ok || 0, gagal: u.gagal || 0, ms: u.ms || 0, err: u.err || '' };
  return u;
}
function aiCatat_(id, ok, ms, err) {
  try {
    var u = aiPakai_(id); u.n++;
    if (ok) { u.ok++; u.ms = Math.round(u.ms ? u.ms * 0.7 + ms * 0.3 : ms); u.err = ''; }
    else { u.gagal++; u.err = aiPotong_(err, 160) + ' @' + Utilities.formatDate(new Date(), aiTz_(), 'dd/MM HH:mm'); }
    setProp_('AIU_' + id, JSON.stringify(u));
  } catch (e) { }
}
/** Salin pemakaian dari Properties ke sheet (dipanggil pemicu harian, bukan di jalur permintaan). */
function aiFlushPemakaian_() {
  pasangEnv_();
  kunci_(function () {
    var rows = aiDB.all(AI_TABEL); if (!rows.length) return;
    var p = rows.map(function (r) { var u = aiPakai_(r.ID_AI);
      return { ID_AI: r.ID_AI, Pemakaian_Hari_Ini: u.n, Tanggal_Pemakaian: u.tgl, Total_Berhasil: u.ok, Total_Gagal: u.gagal, Rata_ms: u.ms, Terakhir_Error: u.err || '' }; })
      .filter(function (x) { var r = rows.filter(function (y) { return y.ID_AI === x.ID_AI; })[0]; return ['Pemakaian_Hari_Ini', 'Total_Berhasil', 'Total_Gagal', 'Rata_ms', 'Terakhir_Error'].some(function (k) { return String(r[k]) !== String(x[k]); }); });
    if (p.length) aiDB.updateBatch(AI_TABEL, 'ID_AI', p);
  });
}

/* =========================== PEMANGGIL PENYEDIA =========================== */
function parseJsonAi_(t) {
  var s = String(t || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/```json|```/gi, '').trim();
  var a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('Jawaban AI bukan JSON.');
  return JSON.parse(s.slice(a, b + 1));
}
/** Satu panggilan ke satu penyedia. opsi: { gambar: base64 tanpa prefix, mime, json: true|false, maxToken } */
function panggilAi_(p, prompt, opsi) {
  opsi = opsi || {};
  var key = prop_('AI_KEY_' + p.id);
  if (!key) throw new Error('Kunci API belum diisi.');
  var t0 = Date.now(), r, code, txt, json = opsi.json !== false, b64 = opsi.gambar || '', mime = opsi.mime || 'image/jpeg';
  if (p.jenis === 'gemini') {
    var parts = [{ text: prompt }]; if (b64) parts.push({ inline_data: { mime_type: mime, data: b64 } });
    var cfg = {}; if (json) cfg.responseMimeType = 'application/json';
    r = UrlFetchApp.fetch((p.endpoint || AI_PRESET.gemini.endpoint) + '/models/' + encodeURIComponent(p.model) + ':generateContent', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': key },
      payload: JSON.stringify({ contents: [{ role: 'user', parts: parts }], generationConfig: cfg })
    });
    code = r.getResponseCode(); txt = r.getContentText();
    if (code !== 200) throw galatAi_(code, txt);
    var j = JSON.parse(txt), c = j.candidates && j.candidates[0];
    if (!c || !c.content) throw new Error('AI tidak memberi jawaban (' + ((j.promptFeedback && j.promptFeedback.blockReason) || (c && c.finishReason) || 'kosong') + ').');
    return { text: (c.content.parts || []).map(function (x) { return x.thought ? '' : (x.text || ''); }).join(''), ms: Date.now() - t0 };
  }
  var content = b64 ? [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: 'data:' + mime + ';base64,' + b64 } }] : prompt;
  var headers = { Authorization: 'Bearer ' + key };
  if (p.preset === 'openrouter' || /openrouter/i.test(p.endpoint)) { headers['HTTP-Referer'] = aiAppUrl_(); headers['X-Title'] = aiNamaApp_(); }
  function kirim(denganFormat) {
    var body = { model: p.model, messages: [{ role: 'user', content: content }], max_tokens: opsi.maxToken || 2500, temperature: 0 };
    if (denganFormat) body.response_format = { type: 'json_object' };
    return UrlFetchApp.fetch(p.endpoint + '/chat/completions', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: headers, payload: JSON.stringify(body) });
  }
  r = kirim(json); code = r.getResponseCode(); txt = r.getContentText();
  if (json && code === 400 && /response_format|json_object|temperature/i.test(txt)) { r = kirim(false); code = r.getResponseCode(); txt = r.getContentText(); }
  if (code !== 200) throw galatAi_(code, txt);
  var o = JSON.parse(txt), ch = o.choices && o.choices[0];
  if (!ch || !ch.message) throw new Error('AI tidak memberi jawaban.');
  var isi = ch.message.content;
  if (Array.isArray(isi)) isi = isi.map(function (x) { return x.text || ''; }).join('');
  return { text: String(isi || ''), ms: Date.now() - t0 };
}
function galatAi_(code, txt) {
  var m = ''; try { var j = JSON.parse(txt); j = j.error || (j[0] && j[0].error) || j; m = j.message || j.msg || j.detail || ''; if (typeof m !== 'string') m = JSON.stringify(m); } catch (e) { m = String(txt).slice(0, 160); }
  var e = new Error('HTTP ' + code + (m ? ': ' + aiPotong_(m, 140) : ''));
  e.kuota = code === 429 || /quota|rate.?limit|exhausted|too many/i.test(m);
  e.kunci = code === 401 || code === 403;
  e.model = code === 404 || /model.*(not found|does not exist|decommission|deprecat|not supported)|unknown model|invalid model/i.test(m);
  return e;
}

/**
 * Jalankan prompt ke penyedia aktif sesuai urutan prioritas; gagal → penyedia berikutnya.
 * opsi: { gambar, mime, json (bawaan true) }. Hasil: { data (bila json), teks, penyedia, model, ms, percobaan[] }.
 */
function aiJalankan_(prompt, opsi) {
  opsi = opsi || {};
  var daftar = aiDaftar_().filter(function (p) { return p.aktif && p.punyaKunci; });
  if (!daftar.length) { var e0 = new Error('Belum ada penyedia AI aktif dengan kunci API. Isi di Pengaturan → Penyedia AI.'); e0.percobaan = []; throw e0; }
  var c = CacheService.getScriptCache(), dingin = c.getAll(daftar.map(function (p) { return 'aicool_' + p.id; }));
  var urut = daftar.filter(function (p) { return !dingin['aicool_' + p.id]; }).concat(daftar.filter(function (p) { return dingin['aicool_' + p.id]; }));
  var percobaan = [];
  for (var i = 0; i < urut.length; i++) {
    var p = urut[i], t0 = Date.now();
    try {
      var r = panggilAi_(p, prompt, opsi);
      var data = opsi.json === false ? null : parseJsonAi_(r.text);
      aiCatat_(p.id, true, r.ms);
      percobaan.push({ penyedia: p.penyedia, model: p.model, ok: true, ms: r.ms });
      return { data: data, teks: r.text, penyedia: p.penyedia, model: p.model, ms: r.ms, percobaan: percobaan };
    } catch (e) {
      var ms = Date.now() - t0;
      aiCatat_(p.id, false, ms, e.message);
      if (e.kuota) c.put('aicool_' + p.id, '1', AI_JEDA_KUOTA_DTK);
      percobaan.push({ penyedia: p.penyedia, model: p.model, ok: false, ms: ms, pesan: aiPotong_(e.message, 160) });
    }
  }
  var err = new Error('Semua penyedia AI gagal. Silakan lanjutkan secara manual.');
  err.percobaan = percobaan; throw err;
}

/* ======================= DAFTAR MODEL DARI PENYEDIA ======================= */
/** Ambil daftar model langsung dari API penyedia (pakai kunci tersimpan), disaring hanya model chat. */
function aiAmbilModel_(p) {
  var key = prop_('AI_KEY_' + p.id), out = [];
  if (!key && p.preset !== 'openrouter') throw new Error('Simpan kunci API dulu, lalu muat daftar model.');
  if (p.jenis === 'gemini') {
    var token = '', hal = 0;
    do {
      var r = UrlFetchApp.fetch(p.endpoint + '/models?pageSize=1000' + (token ? '&pageToken=' + encodeURIComponent(token) : ''), { method: 'get', headers: { 'x-goog-api-key': key }, muteHttpExceptions: true });
      if (r.getResponseCode() !== 200) throw galatAi_(r.getResponseCode(), r.getContentText());
      var j = JSON.parse(r.getContentText());
      (j.models || []).forEach(function (m) {
        var id = String(m.name || '').replace(/^models\//, '');
        if ((m.supportedGenerationMethods || []).indexOf('generateContent') < 0 || AI_POLA_BUKAN_CHAT.test(id)) return;
        var g = /^gemini/i.test(id) || /gemma-3-(4|12|27)b/i.test(id);
        out.push({ id: id, nama: m.displayName || id, gambar: g ? true : null, konteks: m.inputTokenLimit || 0 });
      });
      token = j.nextPageToken || ''; hal++;
    } while (token && hal < 5);
  } else {
    var h = key ? { Authorization: 'Bearer ' + key } : {};
    var r2 = UrlFetchApp.fetch(p.endpoint + '/models', { method: 'get', headers: h, muteHttpExceptions: true });
    if (r2.getResponseCode() !== 200) throw galatAi_(r2.getResponseCode(), r2.getContentText());
    var d = JSON.parse(r2.getContentText()), arr = Array.isArray(d) ? d : (d.data || d.models || []), kini = Date.now();
    arr.forEach(function (m) {
      var id = String(m.id || m.name || ''); if (!id || AI_POLA_BUKAN_CHAT.test(id) || m.active === false) return;
      var gambar = null, tebak = false, gratis = null, cap = m.capabilities;
      if (m.architecture) {
        if ((m.architecture.output_modalities || ['text']).indexOf('text') < 0) return;
        gambar = (m.architecture.input_modalities || []).indexOf('image') > -1;
      }
      if (cap && typeof cap === 'object' && !Array.isArray(cap)) {
        if (cap.completion_chat === false) return;
        if ('vision' in cap) gambar = !!cap.vision;
      }
      if (m.deprecation && Date.parse(m.deprecation) < kini) return;
      if (m.pricing) gratis = Number(m.pricing.prompt) === 0 && Number(m.pricing.completion) === 0;
      if (/:free$/.test(id)) gratis = true;
      if (gambar === null && AI_POLA_GAMBAR.test(id)) { gambar = true; tebak = true; }
      out.push({ id: id, nama: aiPotong_(m.name && m.name !== id ? m.name : '', 70), gambar: gambar, tebak: tebak, gratis: gratis,
        konteks: m.context_length || m.context_window || m.max_context_length || 0, usang: !!m.deprecation });
    });
  }
  var lihat = {};
  out = out.filter(function (m) { if (lihat[m.id]) return false; lihat[m.id] = 1; return true; })
    .sort(function (a, b) { return (b.gambar === true) - (a.gambar === true) || (b.gratis === true) - (a.gratis === true) || (a.id < b.id ? -1 : 1); });
  return out.slice(0, 600);
}

/* ================================ API ================================ */
/** Peta aksi → fungsi (kontrak skill). Di HRMini didaftarkan lewat reg_AI_() — khusus Admin di router server. */
function aiRute_() {
  return { 'ai.list': apiAiList_, 'ai.katalog': apiAiKatalog_, 'ai.model': apiAiModel_, 'ai.simpan': apiAiSimpan_,
    'ai.kunci': apiAiKunci_, 'ai.hapus': apiAiHapus_, 'ai.uji': apiAiUji_ };
}
function apiAiList_() {
  var c = CacheService.getScriptCache();
  return aiOk_(aiDaftar_().map(function (p) {
    var u = aiPakai_(p.id);
    return Object.assign({}, p, { kunci: samarkan_(prop_('AI_KEY_' + p.id)), hariIni: u.n, berhasil: u.ok, gagal: u.gagal, rataMs: u.ms, errTerakhir: u.err || '',
      dingin: !!c.get('aicool_' + p.id), kunciUrl: (AI_PRESET[p.preset] || {}).kunciUrl || '' });
  }));
}
/** Katalog penyedia & model rekomendasi untuk dropdown (tanpa rahasia). */
function apiAiKatalog_() {
  return aiOk_({ kebutuhan: AI_KEBUTUHAN, urutan: AI_URUTAN_PRESET, preset: AI_PRESET });
}
/** Pilihan model untuk satu penyedia: rekomendasi + daftar langsung dari API penyedia (cache 6 jam). */
function apiAiModel_(ctx, d) {
  var p = aiDaftar_().filter(function (x) { return x.id === d.id; })[0];
  if (!p) return aiFail_('Penyedia tidak ditemukan.');
  var rek = (AI_PRESET[p.preset] || { model: [] }).model, c = CacheService.getScriptCache(), k = 'aimodel_' + p.id, langsung = null, galat = '', diambil = '';
  if (!d.segar) { try { var x = JSON.parse(c.get(k) || 'null'); if (x) { langsung = x.m; diambil = x.t; } } catch (e) { } }
  if (!langsung && (d.segar || d.muat)) {
    try {
      langsung = aiAmbilModel_(p); diambil = new Date().toISOString();
      try { c.put(k, JSON.stringify({ m: langsung, t: diambil }), AI_CACHE_MODEL_DTK); } catch (e) { }
    } catch (e) { galat = e.message + (e.kunci ? ' — periksa kunci API.' : ''); }
  }
  return aiOk_({ id: p.id, penyedia: p.penyedia, model: p.model, kebutuhan: AI_KEBUTUHAN, rekomendasi: rek, langsung: langsung, diambil: diambil, galat: galat });
}
function apiAiSimpan_(ctx, d) {
  if (d.urutanIds) {                                         // atur ulang prioritas
    var ids = d.urutanIds.slice(0, 30);
    return aiLock_(function () {
      aiDB.updateBatch(AI_TABEL, 'ID_AI', ids.map(function (id, i) { return { ID_AI: id, Urutan_Prioritas: i + 1, Diperbarui: aiNow_() }; }));
      aiLog_(ctx, 'AI_URUTAN', 'Penyedia AI', '', ids.join(' > '));
      return aiOk_(null, 'Urutan prioritas disimpan.');
    });
  }
  if (d.id && d.hanyaModel) {                                // ganti model dari dropdown
    var model = aiTrim_(d.model);
    if (!/^[\w.:\/@+~-]{2,120}$/.test(model)) return aiFail_('ID model tidak valid.');
    return aiLock_(function () {
      var lama = aiDB.find(AI_TABEL, 'ID_AI', d.id);
      if (!lama) return aiFail_('Penyedia tidak ditemukan.');
      aiDB.updateBatch(AI_TABEL, 'ID_AI', [{ ID_AI: d.id, Model: model, Terakhir_Error: '', Diperbarui: aiNow_() }]);
      CacheService.getScriptCache().remove('aicool_' + d.id);
      aiLog_(ctx, 'AI_MODEL', d.id, lama.Model, model);
      return aiOk_({ id: d.id, model: model }, lama.Penyedia + ' sekarang memakai ' + model + '. Tekan Uji untuk memastikan.');
    });
  }
  var pre = AI_PRESET[d.preset] || null;
  var nama = aiTrim_(d.penyedia || (pre && pre.penyedia)), model2 = aiTrim_(d.model || (pre && pre.model[0].id));
  var ep = String(d.endpoint || (pre && pre.endpoint) || '').trim().replace(/\/+$/, '');
  if (!nama || !model2) return aiFail_('Nama penyedia dan model wajib diisi.');
  if (!/^https:\/\/[^\s]+$/.test(ep)) return aiFail_('Endpoint harus diawali https:// (mis. https://api.groq.com/openai/v1).');
  if (!/^[\w.:\/@+~-]{2,120}$/.test(model2)) return aiFail_('ID model tidak valid.');
  var jenis = (d.jenis || (pre && pre.jenis)) === 'gemini' ? 'gemini' : 'openai';
  return aiLock_(function () {
    var rec = { Penyedia: nama.slice(0, 60), Model: model2, Status_Aktif: d.aktif === false || d.aktif === 'Nonaktif' ? 'Nonaktif' : 'Aktif',
      Batas_Harian_Catatan: aiTrim_(d.batas || (pre && pre.batas)).slice(0, 200), Jenis_API: jenis, Endpoint: ep, Diperbarui: aiNow_() };
    if (d.id) {
      if (!aiDB.find(AI_TABEL, 'ID_AI', d.id)) return aiFail_('Penyedia tidak ditemukan.');
      rec.ID_AI = d.id; aiDB.updateBatch(AI_TABEL, 'ID_AI', [rec]);
      aiLog_(ctx, 'AI_UBAH', d.id, '', nama + ' · ' + model2 + ' · ' + rec.Status_Aktif);
      return aiOk_({ id: d.id }, 'Penyedia AI diperbarui.');
    }
    rec.Urutan_Prioritas = aiDB.count(AI_TABEL) + 1; rec.Pemakaian_Hari_Ini = 0;
    var baru = aiDB.appendBatch(AI_TABEL, [rec])[0];
    aiLog_(ctx, 'AI_TAMBAH', baru.ID_AI, '', nama + ' · ' + model2);
    return aiOk_({ id: baru.ID_AI }, 'Penyedia AI ditambahkan. Isi kunci API-nya.');
  });
}
function apiAiHapus_(ctx, d) {
  return aiLock_(function () {
    if (!aiDB.find(AI_TABEL, 'ID_AI', d.id)) return aiFail_('Penyedia tidak ditemukan.');
    aiDB.deleteWhere(AI_TABEL, function (r) { return r.ID_AI === d.id; });
    delProp_('AI_KEY_' + d.id); delProp_('AIU_' + d.id);
    CacheService.getScriptCache().removeAll(['aicool_' + d.id, 'aimodel_' + d.id]);
    aiLog_(ctx, 'AI_HAPUS', d.id, '', 'kunci API ikut dihapus');
    return aiOk_(null, 'Penyedia dihapus beserta kunci API-nya.');
  });
}
/** Simpan / hapus kunci API satu penyedia → Script Properties AI_KEY_<ID_AI>. Nilai tidak pernah dicatat. */
function apiAiKunci_(ctx, d) {
  var p = aiDaftar_().filter(function (x) { return x.id === d.id; })[0];
  if (!p) return aiFail_('Penyedia tidak ditemukan.');
  var k = 'AI_KEY_' + p.id, v = String(d.nilai || '').trim(), hapus = v === '__HAPUS__';
  if (hapus) delProp_(k);
  else {
    if (!v) return aiFail_('Tempel kunci API dulu.');
    if (v.length > 400 || /\s/.test(v)) return aiFail_('Format kunci API tidak valid (tanpa spasi, maks. 400 karakter).');
    setProp_(k, v);
  }
  CacheService.getScriptCache().removeAll(['aicool_' + p.id, 'aimodel_' + p.id]);
  aiLog_(ctx, 'AI_KUNCI', p.id, '', hapus ? 'dihapus' : 'diperbarui');
  return aiOk_({ id: p.id, ada: !!prop_(k), samar: samarkan_(prop_(k)) }, hapus ? 'Kunci API ' + p.penyedia + ' dihapus.' : 'Kunci API ' + p.penyedia + ' tersimpan.');
}
/** Uji satu penyedia dengan model tersimpan (atau d.model untuk mencoba sebelum menyimpan). */
function apiAiUji_(ctx, d) {
  var p = aiDaftar_().filter(function (x) { return x.id === d.id; })[0];
  if (!p) return aiFail_('Penyedia tidak ditemukan.');
  if (!p.punyaKunci) return aiFail_('Kunci API belum diisi.');
  if (d.model) p = Object.assign({}, p, { model: aiTrim_(d.model) });
  try {
    var r = panggilAi_(p, 'Balas hanya dengan JSON {"ok":true,"pesan":"siap"} tanpa teks lain.', { gambar: d.gambar ? String(d.gambar).split(',')[1] : '', json: true, maxToken: 300 });
    var j = parseJsonAi_(r.text);
    aiCatat_(p.id, true, r.ms);
    return aiOk_({ ms: r.ms, jawaban: j, model: p.model }, p.penyedia + ' · ' + p.model + ' tersambung (' + r.ms + ' ms).');
  } catch (e) {
    aiCatat_(p.id, false, 0, e.message);
    return aiFail_(p.penyedia + ' · ' + p.model + ' gagal: ' + e.message + (e.kunci ? ' — periksa kunci API.' : e.kuota ? ' — kuota/limit habis.' : e.model ? ' — model tidak tersedia, pilih model lain.' : ''));
  }
}

/* ============================ ROUTER HRMINI ============================ */
function reg_AI_() {
  var bungkus = function (fn) { return function (ctx, p) { var r = fn(ctx, p || {}); if (!r || !r.success) throw galat_('VALIDATION', (r && r.message) || 'Gagal.'); return { data: r.data, pesan: r.message || '' }; }; };
  defA_('ai.list', { roles: ['admin'] }, bungkus(apiAiList_));
  defA_('ai.katalog', { roles: ['admin'] }, bungkus(apiAiKatalog_));
  defA_('ai.model', { roles: ['admin'] }, bungkus(apiAiModel_));             // memanggil API penyedia → di luar lock, tidak di-batch
  defA_('ai.simpan', { roles: ['admin'], tulis: true }, bungkus(apiAiSimpan_));
  defA_('ai.kunci', { roles: ['admin'] }, bungkus(apiAiKunci_));            // hanya Script Properties; nilai tidak pernah dicatat
  defA_('ai.hapus', { roles: ['admin'], tulis: true }, bungkus(apiAiHapus_));
  defA_('ai.uji', { roles: ['admin'] }, bungkus(apiAiUji_));
  defA_('ai.status', { roles: ['admin'] }, function () { var d = []; try { d = aiDaftar_().filter(function (p) { return p.aktif && p.punyaKunci; }); } catch (e) { } return { siap: d.length > 0, penyedia: d.map(function (p) { return p.penyedia + ' · ' + p.model; }) }; });
}

/* ===== Fitur.gs ===== */
/* ============================================================================
   Fitur.gs — v1.2: sakelar fitur per karyawan (absensi, foto, lokasi, pinjaman, reimbursement, slip) + aksi massal
   (termasuk aktif/nonaktif karyawan harian), daftar hari libur nasional & cuti bersama, pos anggaran
   (OH / nama proyek + work order), dan identitas aplikasi (nama + ikon/logo pengganti petir).
   RBAC di server: semua perubahan khusus Admin HR / akses darurat.
   ============================================================================ */

/* ---------- Sakelar fitur per karyawan (kolom Karyawan.fitur; kosong = semua aktif) ---------- */
var FITUR = { absensi: 'Absensi', foto: 'Foto selfie', lokasi: 'Lokasi GPS', pinjaman: 'Pinjaman', reimbursement: 'Klaim reimbursement', slip: 'Slip gaji' };
var FOTO_MODE = ['ikut', 'wajib', 'bebas'];            // ikut = mengikuti aturan lokasi; wajib = selalu selfie; bebas = tanpa selfie
function fiturOrang_(row) {
  var o = { absensi: true, foto: 'ikut', lokasi: true, pinjaman: true, reimbursement: true, slip: true };
  String((row && row.fitur) || '').split(',').forEach(function (x) {
    var kv = x.split(':'), k = String(kv[0] || '').trim(), v = String(kv[1] || '').trim();
    if (k === 'foto') { if (FOTO_MODE.indexOf(v) >= 0) o.foto = v; }
    else if (o.hasOwnProperty(k)) o[k] = !/^(0|off|false|tidak|nonaktif)$/i.test(v);
  });
  return o;
}
function fiturStr_(o) {
  var out = [];
  Object.keys(FITUR).forEach(function (k) { if (k === 'foto') { if (o.foto && o.foto !== 'ikut') out.push('foto:' + o.foto); } else if (o[k] === false) out.push(k + ':0'); });
  return out.join(',');
}
function terapkanFitur_(row, ubah) {                     // gabungkan perubahan (objek) ke fitur lama → string kanonik
  var cur = fiturOrang_(row);
  Object.keys(ubah || {}).forEach(function (k) {
    if (!FITUR[k]) throw galat_('VALIDATION', 'Fitur tidak dikenal: ' + k + '.');
    if (k === 'foto') { if (FOTO_MODE.indexOf(ubah[k]) < 0) throw galat_('VALIDATION', 'Mode foto harus ikut / wajib / bebas.'); cur.foto = ubah[k]; }
    else cur[k] = bool_(ubah[k]);
  });
  return fiturStr_(cur);
}
function normFitur_(v) { return typeof v === 'object' && v ? terapkanFitur_({}, v) : fiturStr_(fiturOrang_({ fitur: v })); }
function fiturSubjek_(u) { return u && u.jenis === 'K' ? fiturOrang_(DB.get('Karyawan', u.id)) : fiturOrang_({}); }
function slipAktifUntuk_(u) { if (adalahAdmin_(u)) return true; return setting_('SLIP_GAJI_AKTIF') !== 'off' && fiturSubjek_(u).slip; }
function pklTerbuka_(u) { return adalahAdmin_(u) || setting_('PKL_UNTUK_APPROVER') === 'on'; }   // data/dasbor PKL untuk non-admin

/* ---------- Hari libur nasional & cuti bersama (SKB 3 Menteri) ----------
   2026: SKB No. 1497, 2, 5 Tahun 2025 · 2027: SKB No. 1205, 3, 2 Tahun 2026.
   UU 27/2026 Pasal 118 ayat (6): cuti bersama yang diterapkan perusahaan TIDAK mengurangi cuti tahunan. */
var JENIS_LIBUR = ['Libur Nasional', 'Cuti Bersama', 'Libur Perusahaan'];
var PUSTAKA_LIBUR = {
  '2026': [['2026-01-01', 'Tahun Baru 2026 Masehi', 'N'], ['2026-01-16', 'Isra Mikraj Nabi Muhammad SAW', 'N'], ['2026-02-16', 'Cuti Bersama Tahun Baru Imlek', 'C'], ['2026-02-17', 'Tahun Baru Imlek 2577 Kongzili', 'N'],
    ['2026-03-18', 'Cuti Bersama Hari Suci Nyepi', 'C'], ['2026-03-19', 'Hari Suci Nyepi (Tahun Baru Saka 1948)', 'N'], ['2026-03-20', 'Cuti Bersama Idulfitri 1447 H', 'C'], ['2026-03-21', 'Idulfitri 1447 H', 'N'], ['2026-03-22', 'Idulfitri 1447 H', 'N'],
    ['2026-03-23', 'Cuti Bersama Idulfitri 1447 H', 'C'], ['2026-03-24', 'Cuti Bersama Idulfitri 1447 H', 'C'], ['2026-04-03', 'Wafat Yesus Kristus', 'N'], ['2026-04-05', 'Kebangkitan Yesus Kristus (Paskah)', 'N'], ['2026-05-01', 'Hari Buruh Internasional', 'N'],
    ['2026-05-14', 'Kenaikan Yesus Kristus', 'N'], ['2026-05-15', 'Cuti Bersama Kenaikan Yesus Kristus', 'C'], ['2026-05-27', 'Iduladha 1447 H', 'N'], ['2026-05-28', 'Cuti Bersama Iduladha 1447 H', 'C'], ['2026-05-31', 'Hari Raya Waisak 2570 BE', 'N'],
    ['2026-06-01', 'Hari Lahir Pancasila', 'N'], ['2026-06-16', '1 Muharam Tahun Baru Islam 1448 H', 'N'], ['2026-08-17', 'Proklamasi Kemerdekaan RI', 'N'], ['2026-08-25', 'Maulid Nabi Muhammad SAW', 'N'],
    ['2026-12-24', 'Cuti Bersama Kelahiran Yesus Kristus', 'C'], ['2026-12-25', 'Kelahiran Yesus Kristus (Natal)', 'N']],
  '2027': [['2027-01-01', 'Tahun Baru 2027 Masehi', 'N'], ['2027-01-05', 'Isra Mikraj Nabi Muhammad SAW 1448 H', 'N'], ['2027-02-05', 'Cuti Bersama Tahun Baru Imlek', 'C'], ['2027-02-06', 'Tahun Baru Imlek 2578 Kongzili', 'N'],
    ['2027-03-08', 'Hari Suci Nyepi (Tahun Baru Saka 1949)', 'N'], ['2027-03-09', 'Cuti Bersama Idulfitri 1448 H', 'C'], ['2027-03-10', 'Idulfitri 1448 H', 'N'], ['2027-03-11', 'Idulfitri 1448 H', 'N'], ['2027-03-12', 'Cuti Bersama Idulfitri 1448 H', 'C'],
    ['2027-03-15', 'Cuti Bersama Idulfitri 1448 H', 'C'], ['2027-03-25', 'Cuti Bersama Wafat Yesus Kristus', 'C'], ['2027-03-26', 'Wafat Yesus Kristus', 'N'], ['2027-03-28', 'Kebangkitan Yesus Kristus (Paskah)', 'N'], ['2027-05-01', 'Hari Buruh Internasional', 'N'],
    ['2027-05-06', 'Kenaikan Yesus Kristus', 'N'], ['2027-05-17', 'Iduladha 1448 H', 'N'], ['2027-05-18', 'Cuti Bersama Iduladha 1448 H', 'C'], ['2027-05-19', 'Cuti Bersama Hari Raya Waisak', 'C'], ['2027-05-20', 'Hari Raya Waisak 2571 BE', 'N'],
    ['2027-06-01', 'Hari Lahir Pancasila', 'N'], ['2027-06-06', '1 Muharam Tahun Baru Islam 1449 H', 'N'], ['2027-08-15', 'Maulid Nabi Muhammad SAW', 'N'], ['2027-08-17', 'Proklamasi Kemerdekaan RI', 'N'],
    ['2027-12-24', 'Cuti Bersama Kelahiran Yesus Kristus', 'C'], ['2027-12-25', 'Kelahiran Yesus Kristus (Natal)', 'N'], ['2027-12-26', 'Isra Mikraj Nabi Muhammad SAW 1449 H', 'N']]
};
var _LBRV = 0;                                         // naik setiap kali Hari_Libur diubah dalam eksekusi yang sama
function imporLibur_(tahun) {
  var daftar = PUSTAKA_LIBUR[String(tahun)]; if (!daftar) return { ditambah: 0, dilewati: 0 };
  var ada = {}; try { DB.all('Hari_Libur').forEach(function (r) { ada[tgl_(r.tanggal) + '|' + r.nama] = 1; ada[tgl_(r.tanggal)] = (ada[tgl_(r.tanggal)] || 0) + 1; }); } catch (e) { return { ditambah: 0, dilewati: 0 }; }
  var n = 0, lewat = 0;
  daftar.forEach(function (x) {
    if (ada[x[0] + '|' + x[1]]) { lewat++; return; }
    DB.tambah('Hari_Libur', { tanggal: x[0], nama: x[1], jenis: x[2] === 'C' ? 'Cuti Bersama' : 'Libur Nasional', diliburkan: true, keterangan: x[2] === 'C' ? 'Tidak memotong cuti tahunan (UU 27/2026 Ps. 118 ayat 6)' : '' }); n++;
  });
  _LBRV++; return { ditambah: n, dilewati: lewat };
}
function seedLibur_() { if (!DB.all('Hari_Libur').length) Object.keys(PUSTAKA_LIBUR).forEach(imporLibur_); }

/* ---------- Pos anggaran: OH (overhead) atau Proyek + Work Order ---------- */
var TIPE_POS = ['OH', 'Proyek'];
function labelPos_(r) { return r ? (r.kode ? r.kode + ' · ' : '') + (r.tipe === 'Proyek' ? (r.nama_proyek || r.nama) + (r.work_order ? ' (WO ' + r.work_order + ')' : '') : (r.nama || 'Overhead')) : ''; }
function posValid_(id) {                                // dipakai validasi pengajuan
  if (!id) return '';
  var r = DB.get('Pos_Anggaran', id); if (!r || !bool_(r.aktif)) throw galat_('VALIDATION', 'Pos anggaran tidak ditemukan atau nonaktif.', { id_pos: 'Tidak valid' });
  return r.id_pos;
}
function realisasiPos_() {                              // { id_pos: { realisasi, komitmen, jumlah } } dari pengajuan bernominal
  var m = {};
  DB.all('Pengajuan').forEach(function (p) {
    if (!p.id_pos || (p.status !== 'Disetujui' && p.status !== 'Menunggu')) return;
    var x = m[p.id_pos] = m[p.id_pos] || { realisasi: 0, komitmen: 0, jumlah: 0 }, n = num_(p.nominal);
    if (p.status === 'Disetujui') x.realisasi += n; else x.komitmen += n; x.jumlah++;
  });
  return m;
}

/* ---------- Identitas aplikasi ---------- */
var IKON_APP = ['bolt', 'zap', 'star', 'building', 'shield', 'home', 'users', 'cloud', 'umbrella', 'chart', 'clock', 'book', 'wallet', 'clipboard'];

/* Penerapan massal jadwal (v1.2.1): shift, pola jadwal kerja, grup rotasi — untuk 1 atau banyak karyawan.
   jadwal: { id_shift?, id_pola? ('' = tanpa pola), grup? ('A'–'D' atau 'RATA' = dibagi rata bergiliran) }. Kunci yang tidak dikirim = tidak diubah. */
function jadwalMassal_(j) {
  if (!j || typeof j !== 'object') return null; var o = {};
  if (j.id_shift !== undefined && j.id_shift !== null && j.id_shift !== '') { o.id_shift = String(j.id_shift); if (!DB.get('Jadwal_Shift', o.id_shift)) throw galat_('VALIDATION', 'Shift tidak ditemukan.', { id_shift: 'Tidak ditemukan' }); }
  if (j.id_pola !== undefined && j.id_pola !== null) {
    o.id_pola = String(j.id_pola);
    if (o.id_pola) { var pl = DB.get('Pola_Kerja', o.id_pola); if (!pl) throw galat_('VALIDATION', 'Jadwal kerja tidak ditemukan.', { id_pola: 'Tidak ditemukan' }); if (!bool_(pl.aktif)) throw galat_('VALIDATION', 'Pola "' + pl.nama + '" nonaktif. Aktifkan dulu di Pengaturan → Jadwal Kerja.', { id_pola: 'Nonaktif' }); }
  }
  if (j.grup !== undefined && j.grup !== null && j.grup !== '') {
    o.grup = String(j.grup).trim().toUpperCase();
    if (o.grup !== 'RATA' && GRUP_JADWAL.indexOf(o.grup) < 0) throw galat_('VALIDATION', 'Grup harus A, B, C, D, atau dibagi rata.', { grup: 'Tidak valid' });
    if (o.id_pola !== undefined) { var p2 = o.id_pola ? DB.get('Pola_Kerja', o.id_pola) : null, n2 = p2 && p2.tipe !== 'Tetap' ? siklusPola_(p2).length : 0;
      if (!n2) throw galat_('VALIDATION', 'Grup rotasi hanya untuk pola 2/3/4 grup.', { grup: 'Pola ini tanpa grup' });
      if (o.grup !== 'RATA' && GRUP_JADWAL.indexOf(o.grup) >= n2) throw galat_('VALIDATION', 'Pola "' + p2.nama + '" hanya punya grup ' + GRUP_JADWAL.slice(0, n2).join(', ') + '.', { grup: 'Di luar jumlah grup' }); }
  }
  return Object.keys(o).length ? o : null;
}
function reg_Fitur_() {
  /* ---- Aksi massal karyawan: aktif/nonaktif (mis. harian) + sakelar fitur ---- */
  defA_('kar.massal', { roles: ['admin'], tulis: true }, function (ctx, p) {
    var ids = (Array.isArray(p.ids) ? p.ids : []).map(String).filter(function (x, i, a) { return x && a.indexOf(x) === i; }).slice(0, 500);
    if (!ids.length) throw galat_('VALIDATION', 'Pilih minimal satu karyawan.');
    var setAktif = p.aktif === undefined || p.aktif === null || p.aktif === '' ? null : bool_(p.aktif), f = p.fitur && typeof p.fitur === 'object' ? p.fitur : null;
    var jd = jadwalMassal_(p.jadwal), kol = p.kolektif === undefined || p.kolektif === null || p.kolektif === '' ? null : bool_(p.kolektif);
    if (setAktif === null && (!f || !Object.keys(f).length) && !jd && kol === null) throw galat_('VALIDATION', 'Pilih perubahan yang akan diterapkan.');
    if (f) terapkanFitur_({}, f);                       // validasi sekali
    if (setAktif === false) {
      var adminDipilih = ids.filter(function (id) { var r = DB.get('Karyawan', id); return r && bool_(r.aktif) && /admin/.test(String(r.role).toLowerCase()); });
      if (adminDipilih.length) { var sisa = DB.where('Karyawan', function (r) { return bool_(r.aktif) && /admin/.test(String(r.role).toLowerCase()) && ids.indexOf(r.id_karyawan) < 0; }).length; if (sisa < 1) throw galat_('CONFLICT', 'Harus tersisa minimal satu Admin HR aktif.'); }
    }
    var n = 0, tak = 0, lewatGrup = 0, urutRata = 0;
    ids.forEach(function (id) {
      var r = DB.get('Karyawan', id); if (!r) { tak++; return; } var patch = {};
      if (setAktif !== null && bool_(r.aktif) !== setAktif) { patch.aktif = setAktif; patch.status = setAktif ? 'Aktif' : 'Nonaktif'; }
      if (f) { var s = terapkanFitur_(r, f); if (s !== String(r.fitur || '')) patch.fitur = s; }
      if (kol !== null && bool_(r.wewenang_kolektif) !== kol) patch.wewenang_kolektif = kol;
      if (jd) {
        if (jd.id_shift !== undefined && String(r.id_shift || '') !== jd.id_shift) patch.id_shift = jd.id_shift;
        var idPola = jd.id_pola !== undefined ? jd.id_pola : String(r.id_pola || ''), pl = idPola ? DB.get('Pola_Kerja', idPola) : null, nGrup = pl && pl.tipe !== 'Tetap' ? Math.max(1, siklusPola_(pl).length) : 0;
        if (jd.id_pola !== undefined && String(r.id_pola || '') !== idPola) patch.id_pola = idPola;
        if (jd.id_pola !== undefined || jd.grup) {                                // grup disentuh hanya bila pola atau grup diubah
          var grup = String(r.grup || '');
          if (!nGrup) { grup = ''; if (jd.grup) lewatGrup++; }                     // pola tetap / tanpa pola: tanpa grup
          else if (jd.grup === 'RATA') grup = GRUP_JADWAL[urutRata++ % nGrup];      // bagi rata A, B, C… sesuai urutan pilihan
          else if (jd.grup) { if (GRUP_JADWAL.indexOf(jd.grup) < nGrup) grup = jd.grup; else lewatGrup++; }
          else if (!grup || GRUP_JADWAL.indexOf(grup) >= nGrup) grup = 'A';
          if (grup !== String(r.grup || '')) patch.grup = grup;
        }
      }
      if (!Object.keys(patch).length) return;
      DB.ubah('Karyawan', id, patch); n++;
      if (patch.aktif === false) cabutSesi_(id);                              // fitur dicek server tiap aksi → tidak perlu keluar paksa
    });
    audit_(ctx, 'massal', 'karyawan', '', { jumlah: n, aktif: setAktif, fitur: f || '', jadwal: jd || '', kolektif: kol === null ? '' : kol });
    return { diubah: n, tidak_ditemukan: tak, dipilih: ids.length, grup_dilewati: lewatGrup };
  });
  defA_('fitur.daftar', { roles: ['admin'] }, function () { return { fitur: FITUR, foto: FOTO_MODE }; });

  /* ---- Hari libur ---- */
  defA_('libur.list', { cache: true }, function (ctx, p) {
    var th = String(p.tahun || ctx.tgl.slice(0, 4)), rows = [];
    try { rows = DB.all('Hari_Libur'); } catch (e) { rows = []; }
    var tahun = {}; rows.forEach(function (r) { tahun[tgl_(r.tanggal).slice(0, 4)] = 1; }); Object.keys(PUSTAKA_LIBUR).forEach(function (y) { tahun[y] = 1; });
    var out = rows.filter(function (r) { return tgl_(r.tanggal).slice(0, 4) === th; }).map(function (r) { var x = bersihRow_(r); x.tanggal = tgl_(r.tanggal); x.diliburkan = bool_(r.diliburkan); x.hari = HARI_ID[hariKe_(x.tanggal)]; return x; })
      .sort(function (a, b) { return a.tanggal < b.tanggal ? -1 : a.tanggal > b.tanggal ? 1 : 0; });
    var belum = PUSTAKA_LIBUR[th] ? PUSTAKA_LIBUR[th].filter(function (x) { return !out.some(function (r) { return r.tanggal === x[0] && r.nama === x[1]; }); }).length : 0;
    return { tahun: th, daftar: out, tahun_ada: Object.keys(tahun).sort(), resmi_belum: belum, jenis: JENIS_LIBUR,
      ringkas: { nasional: out.filter(function (r) { return r.jenis === 'Libur Nasional'; }).length, cuti_bersama: out.filter(function (r) { return r.jenis === 'Cuti Bersama'; }).length, perusahaan: out.filter(function (r) { return r.jenis === 'Libur Perusahaan'; }).length } };
  });
  defA_('libur.simpan', { roles: ['admin'], tulis: true }, function (ctx, p) {
    wajib_(p, ['tanggal', 'nama', 'jenis']); var t = tgl_(p.tanggal);
    if (!tglValid_(t)) throw galat_('VALIDATION', 'Tanggal harus yyyy-MM-dd.', { tanggal: 'Format salah' });
    if (JENIS_LIBUR.indexOf(p.jenis) < 0) throw galat_('VALIDATION', 'Jenis libur tidak valid.', { jenis: 'Tidak valid' });
    var nama = String(p.nama).trim().slice(0, 120); if (nama.length < 3) throw galat_('VALIDATION', 'Nama libur minimal 3 karakter.', { nama: 'Terlalu singkat' });
    var ada = p.id_libur ? DB.get('Hari_Libur', p.id_libur) : null; if (p.id_libur && !ada) throw galat_('NOT_FOUND', 'Data libur tidak ditemukan.');
    var kembar = DB.find('Hari_Libur', function (r) { return tgl_(r.tanggal) === t && r.nama === nama && (!ada || r.id_libur !== ada.id_libur); });
    if (kembar) throw galat_('CONFLICT', 'Libur yang sama sudah ada pada tanggal itu.', { tanggal: 'Sudah ada' });
    var d = { tanggal: t, nama: nama, jenis: p.jenis, diliburkan: p.diliburkan === undefined ? true : bool_(p.diliburkan), keterangan: String(p.keterangan || '').slice(0, 200) };
    var r = ada ? DB.ubah('Hari_Libur', ada.id_libur, d) : DB.tambah('Hari_Libur', d); _LBRV++;
    audit_(ctx, ada ? 'ubah' : 'tambah', 'hari_libur', r.id_libur, d); var x = bersihRow_(r); x.tanggal = t; return x;
  });
  defA_('libur.hapus', { roles: ['admin'], tulis: true }, function (ctx, p) {
    wajib_(p, ['id']); var r = DB.get('Hari_Libur', p.id); if (!r) throw galat_('NOT_FOUND', 'Data libur tidak ditemukan.');
    DB.hapus('Hari_Libur', p.id); _LBRV++; audit_(ctx, 'hapus', 'hari_libur', p.id, { tanggal: tgl_(r.tanggal), nama: r.nama }); return { ok: true };
  });
  defA_('libur.impor', { roles: ['admin'], tulis: true }, function (ctx, p) {
    var th = String(p.tahun || ''); if (!PUSTAKA_LIBUR[th]) throw galat_('VALIDATION', 'Daftar resmi tahun ' + th + ' belum tersedia di aplikasi. Tambahkan manual.');
    var h = imporLibur_(th); audit_(ctx, 'impor', 'hari_libur', th, h); return h;
  });

  /* ---- Pos anggaran ---- */
  crud_('pos', 'Pos_Anggaran', { wajib: ['tipe'],
    validasi: function (ctx, d, ada) {
      var tipe = d.tipe !== undefined ? d.tipe : (ada && ada.tipe); if (TIPE_POS.indexOf(tipe) < 0) throw galat_('VALIDATION', 'Tipe pos harus OH atau Proyek.', { tipe: 'Tidak valid' });
      ['kode', 'nama', 'nama_proyek', 'work_order', 'keterangan'].forEach(function (k) { if (d[k] !== undefined) d[k] = String(d[k]).trim().slice(0, k === 'keterangan' ? 300 : 120); });
      var proyek = d.nama_proyek !== undefined ? d.nama_proyek : (ada && ada.nama_proyek), wo = d.work_order !== undefined ? d.work_order : (ada && ada.work_order), nm = d.nama !== undefined ? d.nama : (ada && ada.nama);
      if (tipe === 'Proyek') { if (!proyek) throw galat_('VALIDATION', 'Nama proyek wajib diisi.', { nama_proyek: 'Wajib diisi.' }); if (!wo) throw galat_('VALIDATION', 'Nomor work order wajib diisi.', { work_order: 'Wajib diisi.' }); if (!nm) d.nama = proyek; }
      else if (!nm) throw galat_('VALIDATION', 'Nama pos overhead wajib diisi (mis. OH Kantor Pusat).', { nama: 'Wajib diisi.' });
      if (d.pagu !== undefined && d.pagu !== '') { d.pagu = Math.max(0, num_(d.pagu)); }
      normBool_(d, ['aktif']); if (!ada && d.aktif === undefined) d.aktif = true;
      if (!d.kode && !(ada && ada.kode)) { var n = DB.all('Pos_Anggaran').filter(function (r) { return r.tipe === tipe; }).length + 1; d.kode = (tipe === 'OH' ? 'OH-' : 'PRJ-') + ('00' + n).slice(-3); }
      var kode = String(d.kode || (ada && ada.kode)).toUpperCase(); d.kode = kode;
      if (DB.find('Pos_Anggaran', function (r) { return String(r.kode).toUpperCase() === kode && (!ada || r.id_pos !== ada.id_pos); })) throw galat_('CONFLICT', 'Kode pos anggaran sudah dipakai.', { kode: 'Sudah dipakai' });
    },
    bolehHapus: function (ctx, r) { adaDipakai_('Pengajuan', 'id_pos', r.id_pos, 'Pos ini sudah dipakai pengajuan. Nonaktifkan saja.'); } });
  defA_('pos.list', { roles: ['admin'], cache: true }, function () {                    // menimpa list bawaan crud_: + realisasi & sisa pagu
    var re = realisasiPos_();
    return DB.all('Pos_Anggaran').map(function (r) { var x = bersihRow_(r), z = re[r.id_pos] || { realisasi: 0, komitmen: 0, jumlah: 0 }; x.aktif = bool_(r.aktif); x.pagu = num_(r.pagu); x.realisasi = z.realisasi; x.komitmen = z.komitmen; x.jumlah_pengajuan = z.jumlah; x.sisa = x.pagu ? x.pagu - z.realisasi - z.komitmen : null; x.label = labelPos_(r); return x; })
      .sort(function (a, b) { return a.tipe === b.tipe ? (a.kode < b.kode ? -1 : 1) : (a.tipe < b.tipe ? 1 : -1); });
  });
  defA_('pos.pilihan', { cache: true }, function () {                                   // daftar ringkas untuk formulir pengajuan (tanpa pagu)
    return DB.all('Pos_Anggaran').filter(function (r) { return bool_(r.aktif); }).map(function (r) { return { id_pos: r.id_pos, tipe: r.tipe, kode: r.kode, label: labelPos_(r) }; })
      .sort(function (a, b) { return a.label < b.label ? -1 : 1; });
  });

  /* ---- Identitas aplikasi (nama + ikon / logo gambar) ---- */
  defA_('setting.logo_hapus', { roles: ['admin'], tulis: true }, function (ctx, p) {
    var k = p.jenis === 'app' ? 'LOGO_APP_ID' : 'LOGO_ID', lama = setting_(k); setSetting_(k, ''); if (lama) hapusBerkas_(lama);
    audit_(ctx, 'hapus_logo', 'pengaturan', k, {}); return { ok: true };
  });
}

/* ===== Pustaka.gs ===== */
/* ============================================================================
   Pustaka.gs — Pustaka HR standar: template surat (placeholder {{...}}) dan SOP lengkap.
   Dimasukkan otomatis saat setupAppEnvironment (hanya yang BELUM ada, dicocokkan dari nama/judul) atau dari
   Dokumen → Template → "Tambah pustaka HR". Admin bebas mengubah isinya di editor visual tanpa coding.
   Rujukan utama: UU No. 27 Tahun 2026 tentang Pelindungan Ketenagakerjaan (berlaku 28 Oktober 2026) beserta
   peraturan pelaksana lama yang masih berlaku sepanjang tidak bertentangan (Pasal 310), mis. PP 35/2021, PP 36/2021
   jo. PP 51/2023 jo. PP 49/2025, Permenaker 6/2016 (THR). Isi = CONTOH: sesuaikan dengan PK/PP/PKB perusahaan.
   ============================================================================ */
var PUSTAKA_VERSI = '2026.12';
var CATATAN_HUKUM = 'Contoh baku. Sesuaikan dengan Perjanjian Kerja, Peraturan Perusahaan/PKB, dan periksa naskah resmi peraturan terbaru sebelum ditetapkan.';

/* ---------- Kerangka surat ---------- */
var KOP_ = '<div style="text-align:center"><!--LOGO--><h2 style="margin:6px 0 0">{{INSTITUSI_NAMA|kapital}}</h2><div style="font-size:11px">{{INSTITUSI_ALAMAT}}</div></div><hr style="border:1px solid #000">';
function judulSurat_(t) { return '<h3 style="text-align:center;text-decoration:underline;margin:14px 0 0">' + t + '</h3><div style="text-align:center;margin-bottom:12px">Nomor: {{NOMOR}}</div>'; }
var TTD_ = '<table style="width:100%;margin-top:28px"><tr><td style="width:55%;vertical-align:bottom"><div style="font-size:10px">Verifikasi keaslian:<br><!--QR--><br>Kode: {{KODE_VERIFIKASI}}</div></td>' +
  '<td style="vertical-align:top">{{TANGGAL|tanggal:d MMMM yyyy}}<br>{{JABATAN_PEJABAT}}<br><br><br><br><b><u>{{NAMA_PEJABAT|bawaan:(Nama Pejabat)}}</u></b></td></tr></table>';
var TTD_DUA_ = '<table style="width:100%;margin-top:28px;text-align:center"><tr><td style="width:50%">PIHAK PERTAMA<br>{{INSTITUSI_NAMA}}<br><br><br><br><b><u>{{NAMA_PEJABAT|bawaan:(Nama Pejabat)}}</u></b><br>{{JABATAN_PEJABAT}}</td>' +
  '<td>PIHAK KEDUA<br>Pekerja<br><br><span style="font-size:10px">(meterai)</span><br><br><b><u>{{NAMA}}</u></b></td></tr></table><div style="font-size:10px;margin-top:14px">Verifikasi keaslian: <!--QR--> Kode: {{KODE_VERIFIKASI}}</div>';
function dataDiri_(baris) {
  return '<table style="margin-left:24px">' + (baris || [['Nama', '<b>{{NAMA}}</b>'], ['No. Karyawan', '{{NO_KARYAWAN}}'], ['Jabatan', '{{JABATAN}}'], ['Departemen', '{{DEPARTEMEN}}']]).map(function (r) { return '<tr><td style="padding-right:12px">' + r[0] + '</td><td>: ' + r[1] + '</td></tr>'; }).join('') + '</table>';
}
function pasal_(no, judul, isi) { return '<p style="text-align:center;margin:14px 0 4px"><b>Pasal ' + no + '<br>' + judul + '</b></p>' + isi; }
function ol_(arr) { return '<ol>' + arr.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol>'; }

var PUSTAKA_TEMPLATE = [
  { nama: 'Surat Keterangan Kerja', jenis: 'SKK', isi: '' },                     // isi = TEMPLATE_SKK (Seed.gs), diambil saat seed
  { nama: 'Surat Keterangan Penghasilan', jenis: 'SKP', isi: KOP_ + judulSurat_('SURAT KETERANGAN PENGHASILAN') + '<p>Yang bertanda tangan di bawah ini menerangkan bahwa:</p>' + dataDiri_([['Nama', '<b>{{NAMA}}</b>'], ['No. Karyawan', '{{NO_KARYAWAN}}'], ['Jabatan', '{{JABATAN}}'], ['Status', '{{KATEGORI}}'], ['Mulai bekerja', '{{TGL_MASUK}}']]) +
    '<p>adalah karyawan {{INSTITUSI_NAMA}} dengan penghasilan tetap per bulan sebesar <b>{{TOTAL_PENGHASILAN|rupiah}}</b> ({{TOTAL_PENGHASILAN|terbilang:rupiah}}) sebelum potongan pajak dan iuran.</p><p>Surat keterangan ini dibuat untuk keperluan <b>{{KEPERLUAN}}</b> dan tidak dapat digunakan untuk keperluan lain.</p>' + TTD_ },
  { nama: 'Surat Tugas', jenis: 'ST', isi: KOP_ + judulSurat_('SURAT TUGAS') + '<p>Yang bertanda tangan di bawah ini memberi tugas kepada:</p>' + dataDiri_() + '{{?PENGIKUT}}<p>beserta pengikut: {{PENGIKUT}}</p>{{/PENGIKUT}}' +
    '<p>untuk melaksanakan tugas sebagai berikut:</p>' + dataDiri_([['Tujuan', '<b>{{TUJUAN_TUGAS}}</b>'], ['Keperluan', '{{KEPERLUAN_TUGAS}}'], ['Berangkat', '{{TGL_BERANGKAT}}'], ['Kembali', '{{TGL_KEMBALI}}'], ['Pemberi tugas', '{{PEMBERI_TUGAS}}']]) +
    '{{?POS_ANGGARAN}}<p>Biaya perjalanan dibebankan pada pos anggaran <b>{{POS_ANGGARAN}}</b>{{?ESTIMASI_BIAYA}} dengan estimasi {{ESTIMASI_BIAYA|rupiah}}{{/ESTIMASI_BIAYA}}.</p>{{/POS_ANGGARAN}}' +
    '<p>Setelah tugas selesai, yang bersangkutan wajib menyerahkan laporan perjalanan dan pertanggungjawaban biaya paling lambat 3 (tiga) hari kerja sejak kembali.</p>' + TTD_ },
  { nama: 'Surat Perintah Kerja Lembur', jenis: 'SPL', isi: KOP_ + judulSurat_('SURAT PERINTAH KERJA LEMBUR') + '<p>Dengan ini diperintahkan kepada:</p>' + dataDiri_() +
    '<p>untuk melakukan kerja lembur pada <b>{{TGL_LEMBUR|tanggal:EEEE, d MMMM yyyy}}</b> pukul <b>{{JAM_MULAI}}</b> s.d. <b>{{JAM_SELESAI}}</b> dengan uraian pekerjaan:</p><p style="margin-left:24px">{{URAIAN_PEKERJAAN}}</p>' +
    '<p>Kerja lembur dilaksanakan atas persetujuan pekerja, paling lama 4 jam dalam 1 hari dan 18 jam dalam 1 minggu, dan dibayar upah kerja lembur sesuai ketentuan (UU 27/2026 Pasal 116).</p>' +
    '<table style="width:100%;margin-top:24px;text-align:center"><tr><td style="width:50%">Pekerja menyatakan setuju,<br><br><br><br><b><u>{{NAMA}}</u></b></td><td>{{TANGGAL|tanggal:d MMMM yyyy}}<br>{{JABATAN_PEJABAT}}<br><br><br><b><u>{{NAMA_PEJABAT|bawaan:(Nama Atasan)}}</u></b></td></tr></table><div style="font-size:10px">Kode verifikasi: {{KODE_VERIFIKASI}} <!--QR--></div>' }
];
[['I', 'PERTAMA', 'SPI'], ['II', 'KEDUA', 'SPII'], ['III', 'KETIGA (TERAKHIR)', 'SPIII']].forEach(function (x) {
  PUSTAKA_TEMPLATE.push({ nama: 'Surat Peringatan ' + x[0], jenis: x[2], isi: KOP_ + judulSurat_('SURAT PERINGATAN ' + x[1]) + '<p>Surat peringatan ini diberikan kepada:</p>' + dataDiri_() +
    '<p>karena telah melakukan pelanggaran berupa:</p><p style="margin-left:24px"><b>{{PELANGGARAN}}</b><br>Tanggal kejadian: {{TGL_PELANGGARAN}}</p><p>Perbuatan tersebut bertentangan dengan <b>{{KETENTUAN_DILANGGAR}}</b>.</p>' +
    '<p>Kepada yang bersangkutan diminta untuk memperbaiki sikap dan kinerja dengan: {{ARAHAN_PERBAIKAN}}</p>' +
    '<p>Surat peringatan ini berlaku selama 6 (enam) bulan sejak tanggal diterbitkan, kecuali Perjanjian Kerja/Peraturan Perusahaan/PKB mengatur lain. ' +
    (x[0] === 'III' ? 'Apabila dalam masa berlaku surat ini pekerja kembali melakukan pelanggaran, perusahaan dapat memproses pemutusan hubungan kerja sesuai ketentuan peraturan perundang-undangan.' : 'Apabila dalam masa berlaku surat ini pekerja kembali melakukan pelanggaran, perusahaan dapat menerbitkan surat peringatan berikutnya.') + '</p>' +
    '<table style="width:100%;margin-top:24px;text-align:center"><tr><td style="width:50%">Diterima oleh,<br><br><br><br><b><u>{{NAMA}}</u></b></td><td>{{TANGGAL|tanggal:d MMMM yyyy}}<br>{{JABATAN_PEJABAT}}<br><br><br><b><u>{{NAMA_PEJABAT|bawaan:(Nama Pejabat)}}</u></b></td></tr></table><div style="font-size:10px">Kode verifikasi: {{KODE_VERIFIKASI}} <!--QR--></div>' });
});
PUSTAKA_TEMPLATE = PUSTAKA_TEMPLATE.concat([
  { nama: 'Perjanjian Kerja Waktu Tertentu (PKWT)', jenis: 'PKWT', isi: KOP_ + judulSurat_('PERJANJIAN KERJA WAKTU TERTENTU') +
    '<p>Pada tanggal {{TANGGAL|tanggal:d MMMM yyyy}} yang bertanda tangan di bawah ini:</p>' + ol_(['<b>{{NAMA_PEJABAT|bawaan:(Nama Pejabat)}}</b>, {{JABATAN_PEJABAT}}, bertindak untuk dan atas nama {{INSTITUSI_NAMA}}, selanjutnya disebut <b>PIHAK PERTAMA</b>.', '<b>{{NAMA}}</b>, NIK {{NIK}}, beralamat di {{ALAMAT}}, selanjutnya disebut <b>PIHAK KEDUA</b>.']) +
    '<p>Para pihak sepakat mengikatkan diri dalam Perjanjian Kerja Waktu Tertentu dengan ketentuan:</p>' +
    pasal_(1, 'Jabatan dan Pekerjaan', '<p>PIHAK KEDUA dipekerjakan sebagai <b>{{JABATAN}}</b> pada {{DEPARTEMEN}} dengan lokasi kerja {{LOKASI}}, untuk pekerjaan: {{JENIS_PEKERJAAN}}.</p>') +
    pasal_(2, 'Jangka Waktu', '<p>Perjanjian berlaku sejak <b>{{TGL_MULAI_KONTRAK}}</b> sampai dengan <b>{{TGL_AKHIR_KONTRAK}}</b>. Perpanjangan dilakukan secara tertulis dan diberitahukan paling lambat 7 (tujuh) hari sebelum perjanjian berakhir, dengan jangka waktu keseluruhan sesuai batas UU 27/2026 Pasal 82. Perjanjian ini tidak mensyaratkan masa percobaan.</p>') +
    pasal_(3, 'Waktu Kerja dan Lembur', '<p>Waktu kerja {{POLA_WAKTU_KERJA|bawaan:8 jam sehari, 5 hari seminggu (40 jam per minggu)}}. Kerja lembur hanya dilakukan atas perintah tertulis/digital dan persetujuan PIHAK KEDUA, dan dibayar sesuai ketentuan.</p>') +
    pasal_(4, 'Upah dan Jaminan Sosial', '<p>PIHAK KEDUA menerima upah pokok {{GAJI_POKOK|rupiah}} per bulan{{?TUNJANGAN_TETAP}} dan tunjangan tetap {{TUNJANGAN_TETAP|rupiah}} per bulan{{/TUNJANGAN_TETAP}}, dibayarkan paling lambat tanggal {{TANGGAL_GAJIAN|bawaan:25}} setiap bulan. PIHAK PERTAMA mendaftarkan PIHAK KEDUA dalam program BPJS Ketenagakerjaan dan BPJS Kesehatan.</p>') +
    pasal_(5, 'Cuti dan Istirahat', '<p>PIHAK KEDUA berhak atas istirahat dan cuti sesuai peraturan perundang-undangan dan Peraturan Perusahaan. Cuti bersama yang diterapkan perusahaan tidak mengurangi hak cuti tahunan.</p>') +
    pasal_(6, 'Kewajiban dan Kerahasiaan', '<p>PIHAK KEDUA wajib menaati tata tertib, menjaga kerahasiaan informasi perusahaan dan data pribadi yang diketahuinya, serta menjaga aset perusahaan. PIHAK PERTAMA tidak menahan ijazah atau dokumen pribadi PIHAK KEDUA.</p>') +
    pasal_(7, 'Berakhirnya Perjanjian', '<p>Perjanjian berakhir pada tanggal yang disepakati atau sebab lain sesuai peraturan. Saat perjanjian berakhir, PIHAK KEDUA berhak atas uang kompensasi sesuai ketentuan yang berlaku.</p>') +
    pasal_(8, 'Penyelesaian Perselisihan', '<p>Perselisihan diselesaikan secara musyawarah (bipartit); bila tidak tercapai, melalui mekanisme penyelesaian perselisihan hubungan industrial.</p>') +
    pasal_(9, 'Penutup', '<p>Perjanjian ini dibuat dalam bahasa Indonesia, rangkap 2 (dua) bermeterai cukup, dan dicatatkan sesuai ketentuan.</p>') + TTD_DUA_ },
  { nama: 'Surat Pengangkatan Karyawan Tetap', jenis: 'SKT', isi: KOP_ + judulSurat_('SURAT KEPUTUSAN PENGANGKATAN KARYAWAN TETAP') +
    '<p>Menimbang hasil penilaian kinerja dan kebutuhan organisasi, dengan ini Direksi {{INSTITUSI_NAMA}} memutuskan:</p>' +
    ol_(['Mengangkat <b>{{NAMA}}</b> ({{NO_KARYAWAN}}) sebagai karyawan tetap (PKWTT) dengan jabatan <b>{{JABATAN}}</b> pada {{DEPARTEMEN}} terhitung mulai <b>{{TGL_BERLAKU}}</b>.',
      'Upah pokok ditetapkan {{GAJI_POKOK|rupiah}} per bulan, ditambah tunjangan sesuai ketentuan perusahaan.',
      '{{?MASA_PERCOBAAN}}Berlaku masa percobaan {{MASA_PERCOBAAN}} (paling lama 3 bulan) dengan upah tidak kurang dari 75% upah jabatan dan tidak di bawah upah minimum; masa percobaan dihitung sebagai masa kerja.{{/MASA_PERCOBAAN}} Hak dan kewajiban lainnya mengikuti Peraturan Perusahaan/PKB.',
      'Keputusan ini berlaku sejak tanggal ditetapkan dan akan diperbaiki apabila terdapat kekeliruan.']) + TTD_ },
  { nama: 'Surat Penawaran Kerja', jenis: 'SPK', isi: KOP_ + judulSurat_('SURAT PENAWARAN KERJA') + '<p>Kepada Yth.<br><b>{{NAMA_KANDIDAT}}</b><br>{{ALAMAT_KANDIDAT|bawaan:di tempat}}</p>' +
    '<p>Dengan hormat, berdasarkan hasil seleksi, kami menawarkan posisi berikut:</p>' + dataDiri_([['Posisi', '<b>{{POSISI}}</b>'], ['Departemen', '{{DEPARTEMEN_TUJUAN}}'], ['Status', '{{STATUS_KERJA}}'], ['Mulai bekerja', '{{TGL_MULAI_KERJA}}'], ['Upah pokok', '{{GAJI_DITAWARKAN|rupiah}} per bulan']]) +
    '{{?FASILITAS}}<p>Fasilitas: {{FASILITAS}}</p>{{/FASILITAS}}<p>Penawaran ini berlaku sampai <b>{{TGL_BATAS_JAWAB}}</b>. Mohon konfirmasi penerimaan dengan menandatangani surat ini. Ketentuan rinci akan dituangkan dalam perjanjian kerja.</p>' +
    '<table style="width:100%;margin-top:24px;text-align:center"><tr><td style="width:50%">Menyetujui,<br><br><br><br><b><u>{{NAMA_KANDIDAT}}</u></b></td><td>{{TANGGAL|tanggal:d MMMM yyyy}}<br>{{JABATAN_PEJABAT}}<br><br><br><b><u>{{NAMA_PEJABAT|bawaan:(Nama Pejabat)}}</u></b></td></tr></table><div style="font-size:10px">Kode verifikasi: {{KODE_VERIFIKASI}} <!--QR--></div>' },
  { nama: 'Surat Pemberitahuan Perpanjangan Kontrak', jenis: 'PPK', isi: KOP_ + judulSurat_('PEMBERITAHUAN PERPANJANGAN PERJANJIAN KERJA') + '<p>Kepada Yth. <b>{{NAMA}}</b> ({{NO_KARYAWAN}}), {{JABATAN}}</p>' +
    '<p>Perjanjian kerja waktu tertentu Saudara akan berakhir pada <b>{{TGL_AKHIR_KONTRAK}}</b>. Dengan ini perusahaan memberitahukan bahwa perjanjian kerja Saudara <b>diperpanjang</b> untuk periode <b>{{TGL_MULAI_PERPANJANGAN}}</b> s.d. <b>{{TGL_AKHIR_PERPANJANGAN}}</b> dengan ketentuan yang sama, kecuali: {{PERUBAHAN|bawaan:tidak ada perubahan}}.</p>' +
    '<p>Pemberitahuan ini disampaikan paling lambat 7 (tujuh) hari sebelum perjanjian berakhir (UU 27/2026 Pasal 82 ayat 3). Mohon menandatangani addendum perjanjian kerja di bagian HR.</p>' + TTD_ },
  { nama: 'Surat Keputusan Mutasi', jenis: 'MUT', isi: KOP_ + judulSurat_('SURAT KEPUTUSAN MUTASI') + '<p>Menimbang kebutuhan organisasi dan pengembangan karyawan, diputuskan:</p>' +
    ol_(['Memindahkan <b>{{NAMA}}</b> ({{NO_KARYAWAN}}) dari {{JABATAN}} / {{DEPARTEMEN}} menjadi <b>{{JABATAN_BARU}}</b> / <b>{{DEPARTEMEN_BARU}}</b>{{?LOKASI_BARU}} di {{LOKASI_BARU}}{{/LOKASI_BARU}}, berlaku mulai {{TGL_BERLAKU}}.', 'Upah dan fasilitas: {{KETERANGAN_UPAH|bawaan:tetap sesuai ketentuan yang berlaku}}.', 'Serah terima pekerjaan diselesaikan paling lambat 5 (lima) hari kerja sebelum tanggal berlaku.']) + TTD_ },
  { nama: 'Surat Keputusan Promosi Jabatan', jenis: 'PRO', isi: KOP_ + judulSurat_('SURAT KEPUTUSAN PROMOSI JABATAN') + '<p>Berdasarkan hasil penilaian kinerja, diputuskan:</p>' +
    ol_(['Mempromosikan <b>{{NAMA}}</b> ({{NO_KARYAWAN}}) dari {{JABATAN}} menjadi <b>{{JABATAN_BARU}}</b> terhitung mulai {{TGL_BERLAKU}}.', 'Upah pokok baru ditetapkan sebesar {{GAJI_BARU|rupiah}} per bulan.', '{{?MASA_EVALUASI}}Berlaku masa evaluasi jabatan {{MASA_EVALUASI}}.{{/MASA_EVALUASI}} Hal lain mengikuti Peraturan Perusahaan.']) + TTD_ },
  { nama: 'Surat Keterangan Pengalaman Kerja (Paklaring)', jenis: 'SKPK', isi: KOP_ + judulSurat_('SURAT KETERANGAN PENGALAMAN KERJA') + '<p>Yang bertanda tangan di bawah ini menerangkan bahwa:</p>' + dataDiri_([['Nama', '<b>{{NAMA}}</b>'], ['NIK', '{{NIK}}'], ['Jabatan terakhir', '{{JABATAN}}'], ['Departemen', '{{DEPARTEMEN}}'], ['Masa kerja', '{{TGL_MASUK}} s.d. {{TGL_KELUAR}}']]) +
    '<p>telah bekerja di {{INSTITUSI_NAMA}} dan berhenti karena <b>{{ALASAN_BERHENTI|bawaan:mengundurkan diri}}</b>. Selama bekerja, yang bersangkutan menunjukkan dedikasi dan tanggung jawab yang baik.</p><p>Kami mengucapkan terima kasih atas kontribusinya dan semoga sukses di tempat yang baru.</p>' + TTD_ },
  { nama: 'Surat Persetujuan Pengunduran Diri', jenis: 'SPD', isi: KOP_ + judulSurat_('SURAT PERSETUJUAN PENGUNDURAN DIRI') + '<p>Menindaklanjuti surat pengunduran diri tertanggal {{TGL_SURAT_RESIGN}} dari:</p>' + dataDiri_() +
    '<p>perusahaan menyetujui pengunduran diri tersebut dengan tanggal efektif <b>{{TGL_EFEKTIF}}</b>. Sampai tanggal efektif, yang bersangkutan tetap melaksanakan tugas dan menyelesaikan serah terima pekerjaan serta aset perusahaan.</p>' +
    '<p>Hak yang bersangkutan (uang penggantian hak, uang pisah bila diatur, dan sisa upah) diselesaikan sesuai ketentuan dan dibayarkan bersama upah terakhir.</p>' + TTD_ },
  { nama: 'Surat Panggilan Kerja (Mangkir)', jenis: 'SPM', isi: KOP_ + judulSurat_('SURAT PANGGILAN KERJA KE-{{PANGGILAN_KE|bawaan:1}}') + '<p>Kepada Yth. <b>{{NAMA}}</b> ({{NO_KARYAWAN}}), {{JABATAN}}<br>Alamat: {{ALAMAT}}</p>' +
    '<p>Berdasarkan catatan kehadiran, Saudara tidak masuk kerja tanpa keterangan tertulis yang sah sejak <b>{{TGL_MULAI_MANGKIR}}</b>. Dengan ini Saudara dipanggil untuk kembali bekerja dan menghadap bagian HR paling lambat <b>{{TGL_BATAS_HADIR}}</b> dengan membawa bukti/keterangan yang sah.</p>' +
    '<p>Apabila Saudara tidak memenuhi panggilan ini, perusahaan dapat memproses sesuai ketentuan mengenai pekerja yang mangkir 5 (lima) hari kerja berturut-turut dan telah dipanggil 2 (dua) kali secara patut dan tertulis.</p>' + TTD_ },
  { nama: 'Surat Pemberitahuan Pemutusan Hubungan Kerja', jenis: 'PHK', isi: KOP_ + judulSurat_('SURAT PEMBERITAHUAN PEMUTUSAN HUBUNGAN KERJA') + '<p>Kepada Yth. <b>{{NAMA}}</b> ({{NO_KARYAWAN}}), {{JABATAN}}</p>' +
    '<p>Setelah upaya pencegahan dan perundingan bipartit tanggal {{TGL_BIPARTIT}} {{HASIL_BIPARTIT|bawaan:menghasilkan kesepakatan}}, perusahaan memberitahukan pemutusan hubungan kerja dengan alasan <b>{{ALASAN_PHK}}</b>, efektif <b>{{TGL_EFEKTIF}}</b>.</p>' +
    '<p>Hak Saudara meliputi uang pesangon, uang penghargaan masa kerja, dan uang penggantian hak sesuai ketentuan yang berlaku untuk alasan tersebut, dengan rincian: {{RINCIAN_HAK}}.</p>' +
    '<p>Apabila Saudara tidak menerima pemutusan ini, penyelesaian ditempuh melalui mekanisme penyelesaian perselisihan hubungan industrial. Pemutusan tanpa kesepakatan wajib menunggu putusan yang berkekuatan hukum tetap.</p>' + TTD_ },
  { nama: 'Surat Persetujuan Cuti', jenis: 'SPC', isi: KOP_ + judulSurat_('SURAT PERSETUJUAN CUTI') + '<p>Diberikan persetujuan cuti kepada:</p>' + dataDiri_() +
    '<p>Jenis cuti: <b>{{JENIS_CUTI|bawaan:Cuti tahunan}}</b>, selama <b>{{JUMLAH_HARI}}</b> hari kerja, dari {{TGL_MULAI_CUTI}} s.d. {{TGL_SELESAI_CUTI}}. Selama cuti, tugas dialihkan kepada {{PENGGANTI|bawaan:atasan langsung}}.</p><p>Yang bersangkutan wajib kembali bekerja pada {{TGL_MASUK_KEMBALI}}.</p>' + TTD_ },
  { nama: 'Perjanjian Kerahasiaan (NDA)', jenis: 'NDA', isi: KOP_ + judulSurat_('PERJANJIAN KERAHASIAAN') + '<p>Saya yang bertanda tangan di bawah ini, <b>{{NAMA}}</b> ({{NO_KARYAWAN}}), {{JABATAN}}, menyatakan:</p>' +
    ol_(['Menjaga kerahasiaan seluruh informasi perusahaan yang tidak untuk umum, termasuk data pelanggan, harga, strategi, kode sumber, dan data pribadi karyawan.', 'Hanya menggunakan informasi tersebut untuk kepentingan pekerjaan dan tidak menyalin, membawa keluar, atau mengungkapkannya kepada pihak lain tanpa izin tertulis.', 'Memproses data pribadi sesuai UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi.', 'Mengembalikan atau memusnahkan seluruh informasi rahasia saat hubungan kerja berakhir.', 'Kewajiban ini tetap berlaku selama {{MASA_BERLAKU|bawaan:2 (dua) tahun}} setelah hubungan kerja berakhir.']) + TTD_DUA_ },
  { nama: 'Berita Acara Serah Terima Aset', jenis: 'BAST', isi: KOP_ + judulSurat_('BERITA ACARA SERAH TERIMA ASET') + '<p>Pada {{TANGGAL|tanggal:EEEE, d MMMM yyyy}} telah dilakukan serah terima aset perusahaan kepada:</p>' + dataDiri_() +
    '<table style="width:100%;border-collapse:collapse;margin:10px 0" border="1" cellpadding="6"><tr style="background:#eee"><th>No</th><th>Nama aset</th><th>Nomor seri</th><th>Kondisi</th></tr>{{#DAFTAR_ASET}}<tr><td style="text-align:center">{{NO}}</td><td>{{NAMA_ASET}}</td><td>{{NOMOR_SERI}}</td><td>{{KONDISI}}</td></tr>{{/DAFTAR_ASET}}</table>' +
    '<p>Penerima bertanggung jawab menjaga dan mengembalikan aset dalam kondisi baik ketika diminta atau saat hubungan kerja berakhir.</p>' + TTD_DUA_ }
]);

/* ---------- SOP ---------- */
function sop_(o) {
  var h = '<h3>Tujuan</h3><p>' + o.tujuan + '</p><h3>Ruang lingkup</h3><p>' + o.ruang + '</p>';
  if (o.dasar) h += '<h3>Dasar</h3><ul>' + o.dasar.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
  if (o.ketentuan) h += '<h3>Ketentuan</h3><ul>' + o.ketentuan.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
  h += '<h3>Prosedur</h3>' + ol_(o.prosedur);
  if (o.dokumen) h += '<h3>Dokumen & formulir</h3><ul>' + o.dokumen.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
  if (o.pj) h += '<h3>Penanggung jawab</h3><p>' + o.pj + '</p>';
  return h + '<p style="font-size:12px;color:#555"><i>' + CATATAN_HUKUM + '</i></p>';
}
var UU27 = 'UU No. 27 Tahun 2026 tentang Pelindungan Ketenagakerjaan';
var PUSTAKA_SOP = [
  { judul: 'SOP Permintaan Karyawan & Rekrutmen', kategori: 'Rekrutmen', isi: sop_({ tujuan: 'Memastikan penambahan atau penggantian karyawan direncanakan, disetujui berjenjang, dan diseleksi secara adil.', ruang: 'Semua permintaan tenaga kerja tetap, kontrak, harian, dan magang.',
    dasar: [UU27 + ' (larangan diskriminasi; magang paling lama 6 bulan, Pasal 38)', 'UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (data pelamar)'],
    ketentuan: ['Permintaan diajukan atasan (Approver/Direksi) atau Admin HR melalui menu Pengajuan → Permintaan Karyawan.', 'Persetujuan berjenjang: atasan langsung → Direksi → Admin HR (dapat diubah di Pengaturan → Alur Persetujuan).', 'Seleksi berdasarkan kompetensi; dilarang diskriminasi suku, agama, ras, gender, atau disabilitas.', 'Perusahaan tidak menahan ijazah atau dokumen pribadi pelamar/karyawan.'],
    prosedur: ['Atasan mengisi Permintaan Karyawan: posisi, jumlah, alasan, status kerja, kualifikasi, kisaran gaji, pos anggaran.', 'Approver memeriksa kebutuhan & anggaran lalu menyetujui atau mengembalikan.', 'Setelah disetujui penuh, sistem membuka lowongan di menu Rekrutmen.', 'HR mengumumkan lowongan dan menyaring CV (tahap Screening).', 'Wawancara oleh HR dan user (tahap Interview); hasil dicatat sebagai skor.', 'Kandidat terpilih menerima Surat Penawaran Kerja (tahap Offering).', 'Kandidat yang menerima dikonversi menjadi karyawan dan masuk proses Onboarding.'],
    dokumen: ['Formulir Permintaan Karyawan (aplikasi)', 'Surat Penawaran Kerja', 'Perjanjian Kerja / SK Pengangkatan'], pj: 'Atasan pemohon, Direksi, Admin HR.' }) },
  { judul: 'SOP Onboarding & Masa Percobaan', kategori: 'Rekrutmen', isi: sop_({ tujuan: 'Karyawan baru siap bekerja dengan cepat dan memahami hak serta kewajibannya.', ruang: 'Seluruh karyawan baru dan karyawan mutasi.',
    dasar: [UU27 + ' Pasal 83–92 (perjanjian kerja; masa percobaan hanya PKWTT paling lama 3 bulan)'],
    ketentuan: ['Perjanjian kerja dibuat tertulis dalam bahasa Indonesia sebelum hari pertama.', 'PKWT tidak boleh mensyaratkan masa percobaan.', 'Masa percobaan PKWTT paling lama 3 bulan, wajib tertulis, upah tidak kurang dari 75% upah jabatan dan tidak di bawah upah minimum, dan dihitung sebagai masa kerja.', 'Karyawan didaftarkan BPJS Ketenagakerjaan & BPJS Kesehatan sejak mulai bekerja.'],
    prosedur: ['HR menyiapkan perjanjian kerja, akun HRMini (login email atau ID Karyawan), dan checklist onboarding.', 'Hari pertama: orientasi perusahaan, K3, tata tertib, dan cara absen di aplikasi.', 'Serah terima aset dicatat dengan Berita Acara Serah Terima Aset.', 'Atasan menetapkan target kerja 3 bulan pertama.', 'Evaluasi akhir masa percobaan oleh atasan; HR menerbitkan SK pengangkatan atau keputusan lain.'],
    dokumen: ['Perjanjian Kerja (PKWT/PKWTT)', 'Checklist onboarding (aplikasi)', 'Berita Acara Serah Terima Aset', 'Perjanjian Kerahasiaan'], pj: 'Admin HR dan atasan langsung.' }) },
  { judul: 'SOP Kehadiran, Jam Kerja & Keterlambatan', kategori: 'Kehadiran', isi: sop_({ tujuan: 'Mencatat kehadiran secara akurat sesuai jadwal kerja masing-masing karyawan.', ruang: 'Semua karyawan dan siswa PKL yang absensinya diaktifkan.',
    dasar: [UU27 + ' Pasal 115 (40 jam per minggu: 7 jam × 6 hari atau 8 jam × 5 hari)'],
    ketentuan: ['Absen masuk dan pulang melalui aplikasi HRMini sesuai jadwal kerja (reguler, non shift, 2 grup, atau 3 grup).', 'Lokasi GPS dan foto selfie mengikuti pengaturan lokasi atau pengaturan per karyawan dari Admin HR.', 'Keterlambatan dihitung dari jam mulai shift ditambah toleransi.', 'Absen pulang sebelum jeda minimal setelah masuk memerlukan konfirmasi dan alasan, agar masuk & pulang tidak tercatat bersamaan karena gangguan jaringan.', 'Tidak hadir tanpa pengajuan yang disetujui tercatat Alpa.'],
    prosedur: ['Aktifkan GPS, buka menu Absensi, tekan Absen Masuk saat tiba di lokasi.', 'Jika sinyal lemah, tunggu hasil; jangan menekan berulang. Aplikasi tidak mencatat dua kali untuk satu ketukan yang sama.', 'Tekan Absen Pulang saat selesai bekerja.', 'Bila lupa/gagal absen, lapor atasan pada hari yang sama; Admin HR dapat mengisi Input Manual dengan alasan yang tercatat di Log Edit.', 'Atasan memantau kehadiran tim di Beranda → Kehadiran Sesuai Jadwal.'],
    dokumen: ['Rekap Bulanan & Log Edit Absensi (aplikasi)'], pj: 'Karyawan, atasan langsung, Admin HR.' }) },
  { judul: 'SOP Cuti & Izin', kategori: 'Kehadiran', isi: sop_({ tujuan: 'Memberikan hak cuti dan izin secara tertib dan sesuai ketentuan.', ruang: 'Seluruh karyawan.',
    dasar: [UU27 + ' Pasal 118 (cuti tahunan paling sedikit 12 hari kerja setelah 12 bulan; istirahat panjang 30 hari kalender setelah 5 tahun; cuti bersama tidak mengurangi cuti tahunan)', UU27 + ' Pasal 120–124 (haid, melahirkan, pendampingan istri)'],
    ketentuan: ['Cuti tahunan: paling sedikit 12 hari kerja setelah bekerja 12 bulan berturut-turut, upah penuh.', 'Istirahat panjang: 30 hari kalender setelah 5 tahun berturut-turut; pada tahun itu tidak ada cuti tahunan.', 'Cuti bersama yang diterapkan perusahaan tidak memotong saldo cuti tahunan.', 'Pekerja perempuan yang sakit saat haid dan memberi tahu tidak wajib bekerja pada hari 1 dan 2.', 'Cuti melahirkan paling singkat 3 bulan, dapat ditambah paling lama 3 bulan dengan surat dokter; upah penuh bulan 1–4 dan 75% bulan 5–6. Keguguran: 1,5 bulan atau sesuai surat dokter.', 'Suami berhak cuti pendampingan istri melahirkan 2 hari dan dapat ditambah paling lama 3 hari; istri keguguran 2 hari.', 'Izin lain (menikah, keluarga meninggal, dsb.) mengikuti Peraturan Perusahaan/PKB.'],
    prosedur: ['Ajukan Cuti/Izin di menu Pengajuan, paling lambat 7 hari sebelumnya untuk cuti tahunan (kecuali darurat).', 'Lampirkan bukti untuk izin sakit/kedukaan bila diminta.', 'Atasan dan HR menyetujui berjenjang di aplikasi.', 'Setelah disetujui, saldo cuti terpotong otomatis dan absensi tercatat Cuti/Izin.', 'Serahkan pekerjaan kepada pengganti sebelum cuti.'],
    dokumen: ['Pengajuan Cuti/Izin (aplikasi)', 'Surat Persetujuan Cuti (opsional)'], pj: 'Karyawan, atasan, Admin HR.' }) },
  { judul: 'SOP Hari Libur Nasional & Cuti Bersama', kategori: 'Kehadiran', isi: sop_({ tujuan: 'Menetapkan hari libur perusahaan sesuai SKB 3 Menteri.', ruang: 'Seluruh karyawan; karyawan shift mengikuti pola jadwalnya.',
    dasar: ['SKB 3 Menteri tentang Hari Libur Nasional dan Cuti Bersama (2026: No. 1497, 2, 5 Tahun 2025; 2027: No. 1205, 3, 2 Tahun 2026)', UU27 + ' Pasal 118 ayat (6) dan Pasal 125 (upah kerja pada hari libur resmi)'],
    ketentuan: ['Admin HR memperbarui daftar libur di menu Absensi → Hari Libur setiap SKB baru terbit.', 'Cuti bersama yang diterapkan perusahaan tidak mengurangi hak cuti tahunan.', 'Pekerjaan yang harus berjalan terus dapat dijadwalkan pada hari libur; pekerja yang bekerja berhak upah kerja lembur sesuai ketentuan.', 'Pola 3 grup (24 jam) dapat diatur tidak mengikuti libur nasional.'],
    prosedur: ['Admin HR mengimpor daftar resmi (tombol Impor daftar resmi) atau menambah libur perusahaan.', 'Tandai cuti bersama yang tidak diterapkan (karyawan tetap masuk) dengan menonaktifkan "Diliburkan".', 'Umumkan daftar libur melalui menu Pengumuman.', 'Atasan menyusun jadwal piket untuk unit layanan.'],
    pj: 'Admin HR.' }) },
  { judul: 'SOP Kerja Lembur', kategori: 'Kehadiran', isi: sop_({ tujuan: 'Lembur dilakukan sesuai kebutuhan, terkendali, dan dibayar benar.', ruang: 'Karyawan dengan kategori yang berhak atas upah lembur.',
    dasar: [UU27 + ' Pasal 116 (persetujuan pekerja, perintah tertulis/digital, maks. 4 jam/hari & 18 jam/minggu, upah 1,5× jam pertama dan 2× jam berikutnya, upah sejam = (upah pokok + tunjangan tetap) ÷ 173)', UU27 + ' Pasal 125 (lembur hari istirahat/libur resmi)'],
    ketentuan: ['Lembur hanya atas perintah atasan dan persetujuan pekerja.', 'Batas lembur 4 jam per hari dan 18 jam per minggu.', 'Lembur untuk banyak orang hanya diajukan oleh perwakilan berwenang atau Admin HR (sistem keranjang).', 'Biaya lembur dapat dibebankan ke pos anggaran OH atau proyek/work order.'],
    prosedur: ['Atasan/perwakilan mengajukan Lembur di aplikasi paling lambat sebelum lembur dimulai (maks. 14 hari ke belakang untuk keadaan darurat).', 'Isi tanggal, jam mulai–selesai per orang, uraian pekerjaan, dan pos anggaran.', 'Approver menyetujui; peserta yang tidak disetujui dapat dikecualikan.', 'Upah lembur dihitung otomatis pada penggajian periode berjalan.'],
    dokumen: ['Pengajuan Lembur (aplikasi)', 'Surat Perintah Kerja Lembur'], pj: 'Atasan, perwakilan, Admin HR, bagian penggajian.' }) },
  { judul: 'SOP Perjalanan Dinas (Tugas Dalam & Luar Kota)', kategori: 'Operasional', isi: sop_({ tujuan: 'Penugasan perjalanan dinas jelas, disetujui, dan biayanya terkendali.', ruang: 'Tugas dalam kota dan luar kota untuk satu atau lebih karyawan.',
    ketentuan: ['Setiap surat tugas memiliki pemberi tugas, 1 peserta utama, dan bila perlu satu atau lebih pengikut dari departemen mana pun.', 'Karyawan biasa mengajukan untuk dirinya sendiri; penugasan orang lain dan pengikut hanya oleh perwakilan berwenang atau Admin HR.', 'Estimasi biaya dirinci: uang saku, transportasi & BBM, hotel/penginapan, jamuan pelanggan, dan lain-lain.', 'Biaya dibebankan ke pos anggaran OH atau proyek/work order.', 'Hari tugas tercatat Tugas di absensi setelah disetujui.'],
    prosedur: ['Ajukan Tugas Dalam/Luar Kota di menu Pengajuan dan pilih pemberi tugas.', 'Pilih peserta utama dan pengikut, tujuan, tanggal, keperluan, pos anggaran, dan rincian estimasi biaya.', 'Approver menyetujui berjenjang.', 'HR menerbitkan Surat Tugas dari menu Dokumen bila diperlukan.', 'Uang muka (jika ada) dicairkan sesuai kebijakan keuangan.', 'Setelah kembali, peserta utama menyerahkan laporan dan bukti biaya paling lambat 3 hari kerja; selisih biaya diselesaikan lewat Reimbursement.'],
    dokumen: ['Pengajuan Tugas (aplikasi)', 'Surat Tugas', 'Laporan perjalanan & bukti biaya'], pj: 'Pemberi tugas, peserta utama, Admin HR, Keuangan.' }) },
  { judul: 'SOP Klaim Reimbursement', kategori: 'Keuangan', isi: sop_({ tujuan: 'Penggantian biaya kerja dilakukan cepat dan dapat dipertanggungjawabkan.', ruang: 'Karyawan yang fitur reimbursement-nya diaktifkan.',
    ketentuan: ['Klaim wajib disertai bukti asli/foto yang terbaca.', 'Klaim diajukan paling lambat 30 hari sejak tanggal biaya.', 'Biaya dapat dibebankan ke pos anggaran OH atau proyek/work order.', 'Klaim yang disetujui dibayarkan bersama slip gaji periode berikutnya.'],
    prosedur: ['Ajukan Reimbursement di menu Pengajuan: nominal, keterangan, pos anggaran, dan unggah bukti.', 'Atasan memverifikasi kewajaran; Admin HR/Keuangan memverifikasi bukti.', 'Klaim yang disetujui masuk penggajian dan ditandai sudah dibayar.'],
    dokumen: ['Pengajuan Reimbursement (aplikasi)', 'Bukti pembayaran'], pj: 'Karyawan, atasan, Admin HR/Keuangan.' }) },
  { judul: 'SOP Pinjaman Karyawan', kategori: 'Keuangan', isi: sop_({ tujuan: 'Memberi bantuan keuangan dengan cicilan yang terukur.', ruang: 'Karyawan yang fitur pinjamannya diaktifkan.',
    ketentuan: ['Satu karyawan hanya boleh memiliki satu pinjaman aktif.', 'Nominal minimal Rp100.000 dengan tenor 1–24 bulan.', 'Cicilan dipotong dari slip gaji setiap bulan; total potongan tidak boleh membuat upah diterima di bawah ketentuan.', 'Sisa pinjaman saat hubungan kerja berakhir diselesaikan dari hak akhir sesuai kesepakatan tertulis.'],
    prosedur: ['Ajukan Pinjaman di aplikasi beserta alasan; periksa simulasi cicilan.', 'Atasan dan Admin HR menyetujui.', 'Sistem membuat jadwal cicilan mulai periode berikutnya.', 'Pelunasan dipercepat dapat dilakukan lewat Admin HR.'],
    pj: 'Admin HR dan Keuangan.' }) },
  { judul: 'SOP Penggajian & THR', kategori: 'Keuangan', isi: sop_({ tujuan: 'Upah dibayar tepat waktu, tepat jumlah, dan transparan.', ruang: 'Seluruh karyawan bulanan dan harian.',
    dasar: ['PP No. 36 Tahun 2021 jo. PP No. 51 Tahun 2023 jo. PP No. 49 Tahun 2025 tentang Pengupahan', 'Permenaker No. 6 Tahun 2016 tentang THR Keagamaan (berlaku sampai ada PP baru, ' + UU27 + ' Pasal 134 dan 310)'],
    ketentuan: ['Upah dibayar sesuai perjanjian kerja dan tidak di bawah upah minimum.', 'Komponen gaji, potongan, lembur, cicilan, dan reimbursement dihitung di menu Penggajian.', 'THR: 1 bulan upah untuk masa kerja 12 bulan atau lebih; proporsional untuk masa kerja 1 bulan atau lebih; dibayar paling lambat 7 hari sebelum hari raya keagamaan.', 'Slip gaji dapat diakses karyawan di aplikasi bila fitur slip diaktifkan.'],
    prosedur: ['Admin HR mengunci data absensi & lembur periode berjalan.', 'Hitung gaji (draf) dan periksa selisih dengan periode sebelumnya.', 'Finalkan; slip terbit dan notifikasi terkirim.', 'Keuangan mentransfer gaji sesuai rekening karyawan.', 'Keluhan slip ditangani paling lambat 3 hari kerja.'],
    pj: 'Admin HR dan Keuangan.' }) },
  { judul: 'SOP Penilaian Kinerja', kategori: 'Pengembangan', isi: sop_({ tujuan: 'Menilai kinerja secara objektif untuk pengembangan, promosi, dan penghargaan.', ruang: 'Seluruh karyawan setelah masa percobaan.',
    ketentuan: ['Penilaian dilakukan minimal setiap 6 bulan oleh atasan langsung.', 'Skor 1–100 dengan catatan bukti kinerja.', 'Hasil dikomunikasikan dalam sesi umpan balik satu lawan satu.'],
    prosedur: ['Atasan menetapkan sasaran di awal periode.', 'Atasan mengisi Evaluasi di menu SOP → Evaluasi.', 'Diskusi hasil dengan karyawan dan rencana pengembangan.', 'HR merekap hasil untuk promosi, kenaikan upah, atau program perbaikan kinerja.'],
    pj: 'Atasan langsung dan Admin HR.' }) },
  { judul: 'SOP Disiplin & Surat Peringatan', kategori: 'Hubungan Industrial', isi: sop_({ tujuan: 'Menegakkan tata tertib secara adil, bertahap, dan terdokumentasi.', ruang: 'Seluruh karyawan.',
    dasar: [UU27 + ' Pasal 231 (SP pertama, kedua, ketiga masing-masing berlaku paling lama 6 bulan kecuali diatur lain dalam PK/PP/PKB)'],
    ketentuan: ['Pembinaan diawali teguran lisan, lalu SP I, SP II, dan SP III sesuai berat pelanggaran.', 'Setiap SP memuat pelanggaran, ketentuan yang dilanggar, dan arahan perbaikan.', 'Pelanggaran berat ditangani sesuai Peraturan Perusahaan/PKB dan peraturan perundang-undangan.', 'Karyawan berhak memberikan penjelasan sebelum SP diterbitkan.'],
    prosedur: ['Atasan mendokumentasikan pelanggaran dan memanggil karyawan untuk klarifikasi.', 'HR menilai tingkat sanksi.', 'Terbitkan SP dari menu Dokumen (template Surat Peringatan I/II/III).', 'Serahkan SP dan minta tanda tangan penerimaan; simpan di riwayat karyawan (jenis Peringatan).', 'Pantau perbaikan selama masa berlaku SP.'],
    dokumen: ['Surat Peringatan I, II, III', 'Berita acara klarifikasi'], pj: 'Atasan langsung dan Admin HR.' }) },
  { judul: 'SOP Mutasi, Promosi & Demosi', kategori: 'Pengembangan', isi: sop_({ tujuan: 'Perpindahan dan perubahan jabatan dilakukan transparan berdasarkan kebutuhan dan kinerja.', ruang: 'Seluruh karyawan tetap dan kontrak.',
    ketentuan: ['Mutasi/promosi diusulkan atasan atau HR dengan pertimbangan kinerja dan kompetensi.', 'Perubahan jabatan, departemen, atau upah dituangkan dalam SK.', 'Perubahan dicatat otomatis di riwayat karyawan.'],
    prosedur: ['Atasan mengusulkan kepada HR beserta alasan.', 'HR dan Direksi menilai dan menyetujui.', 'HR menerbitkan SK Mutasi atau SK Promosi dari menu Dokumen.', 'Data jabatan/departemen diperbarui di menu Karyawan.', 'Serah terima pekerjaan diselesaikan sebelum tanggal berlaku.'],
    dokumen: ['SK Mutasi', 'SK Promosi Jabatan'], pj: 'Admin HR dan Direksi.' }) },
  { judul: 'SOP PKWT & Perpanjangan Kontrak', kategori: 'Hubungan Industrial', isi: sop_({ tujuan: 'Pengelolaan perjanjian kerja waktu tertentu sesuai ketentuan terbaru.', ruang: 'Karyawan kontrak (PKWT).',
    dasar: [UU27 + ' Pasal 82–88'],
    ketentuan: ['PKWT dibuat tertulis dalam bahasa Indonesia; PKWT tidak tertulis menjadi PKWTT.', 'PKWT hanya untuk pekerjaan yang memenuhi syarat dan tidak boleh memuat masa percobaan.', 'Jangka waktu awal paling lama 2 tahun dan dapat diperpanjang paling banyak 2 kali, masing-masing paling lama 1 tahun.', 'Pemberitahuan perpanjangan atau tidak diperpanjang disampaikan tertulis paling lambat 7 hari sebelum berakhir.', 'PKWT dicatatkan paling lambat 3 hari kerja sejak ditandatangani.', 'Saat PKWT berakhir, pekerja berhak uang kompensasi sesuai ketentuan.'],
    prosedur: ['HR memantau kontrak yang akan berakhir (pengingat otomatis di aplikasi).', 'Atasan memberi rekomendasi paling lambat 30 hari sebelum berakhir.', 'HR menerbitkan Surat Pemberitahuan Perpanjangan atau surat berakhirnya kontrak.', 'Perbarui tanggal akhir kontrak di data karyawan.'],
    dokumen: ['PKWT', 'Surat Pemberitahuan Perpanjangan Kontrak'], pj: 'Admin HR.' }) },
  { judul: 'SOP Pengunduran Diri & Offboarding', kategori: 'Hubungan Industrial', isi: sop_({ tujuan: 'Proses berhenti bekerja tertib, hak karyawan terpenuhi, dan aset kembali.', ruang: 'Karyawan yang mengundurkan diri atau berakhir kontraknya.',
    dasar: [UU27 + ' Pasal 231 (pengunduran diri tertulis paling lambat 30 hari sebelumnya) dan Pasal 232–233 (uang penggantian hak; uang pisah)'],
    ketentuan: ['Surat pengunduran diri tertulis diajukan paling lambat 30 hari sebelum tanggal berhenti.', 'Karyawan tetap bekerja sampai tanggal efektif.', 'Hak yang dibayar: sisa upah, uang penggantian hak (mis. cuti tahunan yang belum gugur), dan uang pisah sesuai ketentuan.'],
    prosedur: ['Karyawan menyerahkan surat pengunduran diri kepada atasan dan HR.', 'HR menerbitkan Surat Persetujuan Pengunduran Diri.', 'Serah terima pekerjaan dan aset (BAST).', 'Exit interview oleh HR.', 'Nonaktifkan akun HRMini pada tanggal efektif (sesi langsung dicabut).', 'HR menerbitkan Paklaring setelah kewajiban selesai.'],
    dokumen: ['Surat Persetujuan Pengunduran Diri', 'Berita Acara Serah Terima Aset', 'Surat Keterangan Pengalaman Kerja (Paklaring)'], pj: 'Admin HR dan atasan.' }) },
  { judul: 'SOP Pemutusan Hubungan Kerja', kategori: 'Hubungan Industrial', isi: sop_({ tujuan: 'PHK menjadi upaya terakhir dan dilaksanakan sesuai prosedur hukum.', ruang: 'Semua bentuk PHK atas inisiatif perusahaan.',
    dasar: [UU27 + ' Pasal 228–244 (pencegahan PHK, perundingan bipartit, larangan PHK, pesangon, UPMK, UPH)', 'UU No. 2 Tahun 2004 tentang Penyelesaian Perselisihan Hubungan Industrial'],
    ketentuan: ['Perusahaan wajib mengupayakan pencegahan PHK, misalnya mengurangi lembur atau tidak memperpanjang PKWT yang berakhir.', 'Maksud PHK dirundingkan secara bipartit; bila tidak sepakat, ditempuh penyelesaian perselisihan hubungan industrial.', 'Dilarang PHK karena sakit kurang dari 12 bulan berturut-turut, menikah, hamil/melahirkan, menjalankan ibadah, dan alasan terlarang lainnya.', 'Hak PHK dihitung dari upah pokok + tunjangan tetap sesuai alasan PHK.'],
    prosedur: ['HR menyiapkan kronologi, bukti, dan perhitungan hak.', 'Undang pekerja untuk perundingan bipartit; buat risalah.', 'Jika sepakat, buat perjanjian bersama dan daftarkan sesuai ketentuan.', 'Terbitkan Surat Pemberitahuan PHK.', 'Bayar hak pekerja, terbitkan Paklaring, nonaktifkan akun.'],
    dokumen: ['Risalah bipartit', 'Perjanjian bersama', 'Surat Pemberitahuan PHK'], pj: 'Direksi dan Admin HR.' }) },
  { judul: 'SOP Keselamatan & Kesehatan Kerja (K3)', kategori: 'K3', isi: sop_({ tujuan: 'Mencegah kecelakaan dan penyakit akibat kerja.', ruang: 'Seluruh area kerja, karyawan, siswa PKL, dan tamu.',
    dasar: ['UU No. 1 Tahun 1970 tentang Keselamatan Kerja', UU27 + ' (bab keselamatan dan kesehatan kerja)'],
    ketentuan: ['Alat pelindung diri wajib dipakai sesuai risiko pekerjaan.', 'Setiap karyawan berhak menolak pekerjaan yang jelas membahayakan dan wajib melapor.', 'Kecelakaan kerja dilaporkan ke BPJS Ketenagakerjaan sesuai ketentuan.'],
    prosedur: ['Identifikasi bahaya di setiap area minimal 1 kali setahun.', 'Kecelakaan: berikan pertolongan pertama, amankan lokasi, laporkan ke atasan & HR saat itu juga.', 'HR mencatat kejadian, menyelidiki penyebab, dan menetapkan tindakan perbaikan.', 'Laporkan kecelakaan kerja ke instansi terkait dalam batas waktu ketentuan.'],
    pj: 'Seluruh karyawan, atasan, Admin HR.' }) },
  { judul: 'SOP Kerahasiaan & Pelindungan Data Pribadi', kategori: 'Kebijakan', isi: sop_({ tujuan: 'Melindungi data pribadi karyawan, pelamar, dan pelanggan.', ruang: 'Seluruh data di HRMini dan dokumen kepegawaian.',
    dasar: ['UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi'],
    ketentuan: ['Akses data dibatasi sesuai peran (Admin HR, Approver, Direksi, Karyawan).', 'Kata sandi tidak boleh dibagikan; gunakan masuk dengan email atau ID Karyawan pribadi.', 'Data KTP hanya diproses untuk keperluan administrasi kepegawaian; hasil baca AI wajib diperiksa manusia.', 'Kebocoran data dilaporkan ke Admin HR paling lambat 1×24 jam.'],
    prosedur: ['Admin HR meninjau hak akses setiap kuartal.', 'Akun karyawan keluar dinonaktifkan pada tanggal efektif.', 'Unduhan data dicatat di Audit Log.', 'Insiden ditangani: hentikan akses, nilai dampak, beri tahu pihak terdampak sesuai ketentuan.'],
    pj: 'Admin HR dan seluruh pengguna aplikasi.' }) },
  { judul: 'SOP Kode Etik & Pencegahan Kekerasan Seksual', kategori: 'Kebijakan', isi: sop_({ tujuan: 'Menciptakan lingkungan kerja yang aman, saling menghormati, dan bebas pelecehan.', ruang: 'Seluruh karyawan, siswa PKL, dan mitra di lingkungan kerja.',
    dasar: ['UU No. 12 Tahun 2022 tentang Tindak Pidana Kekerasan Seksual'],
    ketentuan: ['Dilarang segala bentuk pelecehan, perundungan, diskriminasi, dan kekerasan.', 'Pelapor dan saksi dilindungi dari pembalasan.', 'Kerahasiaan identitas korban dijaga.'],
    prosedur: ['Laporkan kejadian kepada HR atau atasan yang dipercaya, secara lisan atau tertulis.', 'HR mencatat laporan dan memberikan pendampingan kepada korban.', 'Tim investigasi memeriksa fakta paling lambat 14 hari kerja.', 'Sanksi dijatuhkan sesuai Peraturan Perusahaan; perkara pidana dapat dilaporkan ke aparat.'],
    pj: 'Admin HR dan Direksi.' }) },
  { judul: 'SOP Program PKL / Magang', kategori: 'PKL', isi: sop_({ tujuan: 'Program PKL/magang memberi pengalaman belajar yang aman dan terarah.', ruang: 'Siswa/mahasiswa praktik kerja lapangan dan peserta pemagangan.',
    dasar: [UU27 + ' Pasal 38 (pemagangan paling lama 6 bulan)', 'Perjanjian kerja sama dengan sekolah/kampus'],
    ketentuan: ['Setiap peserta memiliki pembimbing karyawan.', 'Data dan dasbor PKL bawaannya hanya dapat dilihat Admin HR & akses darurat; Admin dapat membukanya untuk pembimbing.', 'Izin dan sakit diajukan peserta lewat aplikasi dan disetujui berjenjang (bawaan: pembimbing → Admin HR).', 'Peserta tidak dipekerjakan pada pekerjaan berbahaya tanpa pendampingan.'],
    prosedur: ['HR mendaftarkan peserta di menu Karyawan → Siswa PKL (dapat masuk dengan ID Siswa).', 'Orientasi K3 dan tata tertib pada hari pertama.', 'Peserta absen harian di aplikasi sesuai jadwal.', 'Pembimbing menilai di akhir periode; HR menerbitkan surat keterangan selesai.'],
    pj: 'Pembimbing dan Admin HR.' }) },
  { judul: 'SOP Penggunaan Pos Anggaran', kategori: 'Keuangan', isi: sop_({ tujuan: 'Setiap biaya SDM tercatat pada pos anggaran yang benar sehingga realisasi mudah dipantau.', ruang: 'Lembur, perjalanan dinas, reimbursement, dan permintaan karyawan.',
    ketentuan: ['Pos OH (overhead) untuk biaya umum unit; pos Proyek wajib memiliki nama proyek dan nomor work order.', 'Pemohon memilih pos anggaran saat mengajukan.', 'Admin HR memantau pagu, realisasi (disetujui), dan komitmen (menunggu) di Pengaturan → Pos Anggaran.', 'Pos yang sudah dipakai tidak dihapus, cukup dinonaktifkan.'],
    prosedur: ['Keuangan/Admin HR membuat pos anggaran di awal tahun atau saat proyek dimulai.', 'Pemohon memilih pos saat pengajuan.', 'Approver memeriksa kesesuaian pos dan sisa pagu.', 'Tutup (nonaktifkan) pos saat proyek selesai.'],
    pj: 'Admin HR dan Keuangan.' }) }
];

/* Masukkan template & SOP yang belum ada (berdasarkan nama/judul). Aman diulang. */
function seedPustaka_() {
  var hasil = { template: 0, sop: 0 }, adaT = {}, adaS = {};
  DB.all('Template_Dokumen').forEach(function (t) { adaT[String(t.nama).toLowerCase()] = 1; });
  DB.all('SOP').forEach(function (s) { adaS[String(s.judul).toLowerCase()] = 1; });
  PUSTAKA_TEMPLATE.forEach(function (t) {
    var isi = t.isi || (t.jenis === 'SKK' && typeof TEMPLATE_SKK !== 'undefined' ? TEMPLATE_SKK : '');
    if (!isi || adaT[t.nama.toLowerCase()]) return;
    DB.tambah('Template_Dokumen', { nama: t.nama, jenis: t.jenis, isi_html: isi, daftar_placeholder: JSON.stringify(DE.pindai(isi).field.map(function (f) { return f.kunci; })), aktif: true }); hasil.template++;
  });
  PUSTAKA_SOP.forEach(function (s) {
    if (adaS[s.judul.toLowerCase()]) return;
    DB.tambah('SOP', { judul: s.judul, kategori: s.kategori, isi: s.isi, file_id: '', versi: '1.0', tgl_berlaku: hariIni_() }); hasil.sop++;
  });
  return hasil;
}
function reg_Pustaka_() {
  defA_('pustaka.info', { roles: ['admin'] }, function () {
    var adaT = {}, adaS = {}; DB.all('Template_Dokumen').forEach(function (t) { adaT[String(t.nama).toLowerCase()] = 1; }); DB.all('SOP').forEach(function (s) { adaS[String(s.judul).toLowerCase()] = 1; });
    return { versi: PUSTAKA_VERSI, template: PUSTAKA_TEMPLATE.map(function (t) { return { nama: t.nama, ada: !!adaT[t.nama.toLowerCase()] }; }), sop: PUSTAKA_SOP.map(function (s) { return { judul: s.judul, kategori: s.kategori, ada: !!adaS[s.judul.toLowerCase()] }; }) };
  });
  defA_('pustaka.impor', { roles: ['admin'], tulis: true }, function (ctx) { var h = seedPustaka_(); audit_(ctx, 'impor', 'pustaka_hr', PUSTAKA_VERSI, h); return h; });
}

/* ===== Seed.gs ===== */
/* ============================================================================
   Seed.gs — seedDefaults_(): konfigurasi awal yang dibutuhkan agar aplikasi langsung bisa dipakai (bukan data contoh).
   seedDummy_(): Data Contoh realistis (is_dummy=TRUE) agar semua layar tidak kosong; dapat direset aman dari Pengaturan → Data.
   ============================================================================ */
var TEMPLATE_SKK = '<div style="text-align:center"><!--LOGO--><h2 style="margin:6px 0 0">{{INSTITUSI_NAMA|kapital}}</h2><div style="font-size:11px">{{INSTITUSI_ALAMAT}}</div></div><hr style="border:1px solid #000">' +
  '<h3 style="text-align:center;text-decoration:underline;margin-bottom:0">SURAT KETERANGAN KERJA</h3><div style="text-align:center">Nomor: {{NOMOR}}</div><p>Yang bertanda tangan di bawah ini menerangkan bahwa:</p>' +
  '<table style="margin-left:24px"><tr><td>Nama</td><td>: <b>{{NAMA}}</b></td></tr><tr><td>No. Karyawan</td><td>: {{NO_KARYAWAN}}</td></tr><tr><td>Jabatan</td><td>: {{JABATAN}}</td></tr><tr><td>Departemen</td><td>: {{DEPARTEMEN}}</td></tr><tr><td>Tanggal masuk</td><td>: {{TGL_MASUK|tanggal:d MMMM yyyy}}</td></tr></table>' +
  '<p>adalah benar karyawan {{INSTITUSI_NAMA}} dan sampai surat ini diterbitkan masih aktif bekerja dengan masa kerja {{MASA_KERJA}}.</p>{{?KEPERLUAN}}<p>Surat ini dibuat untuk keperluan: <b>{{KEPERLUAN}}</b>.</p>{{/KEPERLUAN}}<p>Demikian surat keterangan ini dibuat untuk dipergunakan sebagaimana mestinya.</p>' +
  '<table style="width:100%;margin-top:24px"><tr><td style="width:55%"><div style="font-size:10px">Verifikasi keaslian:<br><!--QR--><br>Kode: {{KODE_VERIFIKASI}}</div></td><td>{{TANGGAL|tanggal:d MMMM yyyy}}<br>{{JABATAN_PEJABAT}}<br><br><br><br><b><u>{{NAMA_PEJABAT|bawaan:(Nama Pejabat)}}</u></b></td></tr></table>';
var TEMPLATE_SK = '<div style="text-align:center"><!--LOGO--><h2 style="margin:6px 0 0">{{INSTITUSI_NAMA|kapital}}</h2></div><hr style="border:1px solid #000"><h3 style="text-align:center;margin-bottom:0">SURAT KEPUTUSAN</h3><div style="text-align:center">Nomor: {{NOMOR}}<br>tentang<br><b>{{PERIHAL|kapital}}</b></div>' +
  '<p>Menimbang bahwa {{ALASAN}}, maka dengan ini diputuskan:</p><ol><li>Menetapkan <b>{{NAMA}}</b> ({{NO_KARYAWAN}}) sebagai <b>{{JABATAN_BARU}}</b> mulai tanggal {{TGL_BERLAKU|tanggal:d MMMM yyyy}}.</li><li>Gaji pokok ditetapkan sebesar {{GAJI_BARU|rupiah}} ({{GAJI_BARU|terbilang:rupiah}}).</li></ol>' +
  '<table style="width:100%;margin-top:24px"><tr><td style="width:55%"><div style="font-size:10px"><!--QR--><br>Kode: {{KODE_VERIFIKASI}}</div></td><td>{{TANGGAL|tanggal:d MMMM yyyy}}<br>{{JABATAN_PEJABAT}}<br><br><br><br><b><u>{{NAMA_PEJABAT|bawaan:(Nama Pejabat)}}</u></b></td></tr></table>';

function seedKosong_(t) { return DB.all(t).length === 0; }
function seedDefaults_() {
  if (seedKosong_('Pengaturan')) Object.keys(PENGATURAN_BAWAAN).forEach(function (k) { DB.tambah('Pengaturan', { kunci: k, nilai: PENGATURAN_BAWAAN[k] }); });
  if (seedKosong_('Kategori_Karyawan')) [['Tetap', 'Bulanan', true], ['Kontrak', 'Bulanan', true], ['Harian', 'Harian', true]].forEach(function (k) { DB.tambah('Kategori_Karyawan', { nama: k[0], basis_gaji: k[1], aturan_lembur_aktif: k[2] }); });
  if (seedKosong_('Jadwal_Shift')) DB.tambah('Jadwal_Shift', { nama: 'Shift Pagi', jam_masuk: '08:00', jam_pulang: '17:00', toleransi_menit: 10 });
  seedJadwal_();                                                     // pola kerja: Reguler, Non Shift, 2 grup mingguan, 3 grup harian (sekali saja)
  if (seedKosong_('Lokasi')) DB.tambah('Lokasi', { nama: 'Kantor Pusat', alamat: 'Jl. Contoh No. 1, Jakarta', lat: -6.2088, lng: 106.8456, radius_meter: 150, wajib_selfie: false, selfie_kualitas: 0.6, selfie_lebar: 480, selfie_retensi_hari: 90, aktif: true });
  var adaAlur = {}; DB.all('Alur_Approval').forEach(function (a) { adaAlur[a.jenis_pengajuan] = 1; });   // per jenis: jenis baru (mis. Izin/Sakit PKL) ikut mendapat alur bawaan
  Object.keys(JENIS).forEach(function (j) {
    if (adaAlur[j]) return;
    var l = j === 'Permintaan_Karyawan' ? [['Atasan_Langsung', ''], ['Role', 'direksi'], ['Role', 'admin']] : j === 'Izin' ? [['Atasan_Langsung', '']] : [['Atasan_Langsung', ''], ['Role', 'admin']];   // jenjang tanpa pemegang peran dilewati otomatis
    l.forEach(function (x, i) { DB.tambah('Alur_Approval', { jenis_pengajuan: j, level: i + 1, tipe_approver: x[0], approver_id: x[1], aktif: true }); });
  });
  if (seedKosong_('Komponen_Gaji')) [['Tunjangan Transport', 'Pendapatan', 'Tetap', '300000', 1], ['Tunjangan Makan', 'Pendapatan', 'Rumus', '{hari_hadir} * 25000', 2], ['BPJS Kesehatan (1%)', 'Potongan', 'Persen', '1', 3], ['Potongan Alpa', 'Potongan', 'Rumus', '{gaji_pokok} / {hari_kerja} * {hari_alpa}', 4]]
    .forEach(function (k) { DB.tambah('Komponen_Gaji', { nama: k[0], jenis: k[1], metode: k[2], nilai_atau_rumus: k[3], berlaku_untuk_kategori: '*', urutan: k[4], aktif: true }); });
  if (seedKosong_('Aturan_Lembur')) [['Kerja', 1, 1.5], ['Kerja', 2, 2], ['Libur', 1, 2], ['Libur', 8, 3], ['Libur', 9, 4]].forEach(function (a) { DB.tambah('Aturan_Lembur', { id_kategori: '*', basis_jam_sebulan: 173, tier: a[1], pengali: a[2], tarif_flat_per_jam: '', hari: a[0], aktif: true }); });
  if (seedKosong_('Template_Email')) Object.keys(EMAIL_BAWAAN).forEach(function (k) { DB.tambah('Template_Email', { kejadian: k, subjek: NOTIF_EVENTS[k].subjek, isi_html: EMAIL_BAWAAN[k], pesan_wa: NOTIF_EVENTS[k].pesan, aktif: true }); });
  if (seedKosong_('Master_Checklist_Onboarding')) [['Tanda tangan kontrak kerja', 'Dokumen'], ['Kumpulkan fotokopi KTP & KK', 'Dokumen'], ['Serah terima laptop & perlengkapan', 'Aset'], ['Pembuatan akun email kantor', 'Akses'], ['Orientasi perusahaan & pengenalan tim', 'Orientasi']].forEach(function (m) { DB.tambah('Master_Checklist_Onboarding', { nama_item: m[0], kategori: m[1] }); });
  aiSeed_();
  seedLibur_();                                                      // libur nasional & cuti bersama 2026–2027 (SKB 3 Menteri)                                                         // 4 penyedia AI bawaan (kunci API diisi Admin di Pengaturan → Penyedia AI)
  if (seedKosong_('Template_Dokumen')) { DB.tambah('Template_Dokumen', { nama: 'Surat Keterangan Kerja', jenis: 'SKK', isi_html: TEMPLATE_SKK, daftar_placeholder: JSON.stringify(DE.pindai(TEMPLATE_SKK).field.map(function (f) { return f.kunci; })), aktif: true }); DB.tambah('Template_Dokumen', { nama: 'Surat Keputusan Perubahan Jabatan', jenis: 'SK', isi_html: TEMPLATE_SK, daftar_placeholder: JSON.stringify(DE.pindai(TEMPLATE_SK).field.map(function (f) { return f.kunci; })), aktif: true }); }
  seedPustaka_();                                                    // template surat & SOP HR standar (hanya yang belum ada, berdasarkan nama)
}

/* ---------- Data contoh ---------- */
function seedDummy_(ctx) {
  _DUMMY = true; _SENYAP = true;
  try {
    var tgl = ctx.tgl || hariIni_(), tahun = tgl.slice(0, 4), seed = 12345, rnd = function () { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    var salt = Utilities.getUuid(), sandi = sandiAcak_(10), hash = hashPass_(sandi, salt); setProp_('DUMMY_PASS', sandi);
    var kat = {}; DB.all('Kategori_Karyawan').forEach(function (k) { kat[k.nama] = k.id_kategori; }); var lok = DB.all('Lokasi')[0], sf = DB.all('Jadwal_Shift')[0];
    var orang = [
      ['Hendra Wijaya', 'Direktur', 'Manajemen', 'Tetap', 28000000, -1, 'karyawan,approver', 2019], ['Sari Wulandari', 'Manajer Pemasaran', 'Pemasaran', 'Tetap', 14000000, 0, 'karyawan,approver', 2021], ['Fajar Nugroho', 'Manajer Teknik', 'Teknik', 'Tetap', 15000000, 0, 'karyawan,approver', 2020],
      ['Dewi Lestari', 'Manajer Keuangan', 'Keuangan', 'Tetap', 13500000, 0, 'karyawan,approver', 2021], ['Budi Santoso', 'Staf Pemasaran', 'Pemasaran', 'Tetap', 7500000, 1, 'karyawan', 2023], ['Rina Wijaya', 'Staf Pemasaran', 'Pemasaran', 'Kontrak', 6500000, 1, 'karyawan', 2024],
      ['Andi Pratama', 'Software Engineer', 'Teknik', 'Tetap', 11000000, 2, 'karyawan', 2022], ['Siti Aminah', 'QA Engineer', 'Teknik', 'Tetap', 9000000, 2, 'karyawan', 2023], ['Eko Prasetyo', 'Software Engineer', 'Teknik', 'Kontrak', 8500000, 2, 'karyawan', 2025],
      ['Maya Putri', 'Staf Keuangan', 'Keuangan', 'Tetap', 7800000, 3, 'karyawan', 2023], ['Joko Susilo', 'Staf Operasional', 'Operasional', 'Harian', 0, 0, 'karyawan', 2024], ['Lina Marlina', 'Staf Operasional', 'Operasional', 'Harian', 0, 0, 'karyawan', 2025],
      ['Nadia Rahma', 'HR Generalist', 'Human Resources', 'Tetap', 9500000, 0, 'karyawan,admin', 2022],
      ['Agus Salim', 'Satpam', 'Keamanan', 'Kontrak', 5200000, 0, 'karyawan', 2024], ['Bambang Hartono', 'Satpam', 'Keamanan', 'Kontrak', 5200000, 0, 'karyawan', 2023],
      ['Teguh Santoso', 'Operator Produksi', 'Produksi', 'Tetap', 6200000, 0, 'karyawan', 2022], ['Wahyu Hidayat', 'Operator Produksi', 'Produksi', 'Tetap', 6200000, 0, 'karyawan', 2023], ['Yusuf Maulana', 'Operator Produksi', 'Produksi', 'Tetap', 6000000, 0, 'karyawan', 2024]];
    orang[0][6] = 'karyawan,direksi';                                 // Hendra (Direktur) = Direksi: dashboard kehadiran + approver
    var pol = {}; DB.all('Pola_Kerja').forEach(function (x) { pol[x.nama] = x.id_pola; });
    var JDW = { 'Joko Susilo': ['Non Shift 07–17', ''], 'Lina Marlina': ['Non Shift 07–17', ''], 'Agus Salim': ['2 Grup Mingguan', 'A'], 'Bambang Hartono': ['2 Grup Mingguan', 'B'], 'Teguh Santoso': ['3 Grup Harian', 'A'], 'Wahyu Hidayat': ['3 Grup Harian', 'B'], 'Yusuf Maulana': ['3 Grup Harian', 'C'] };
    var WAKIL = { 'Hendra Wijaya': 1, 'Fajar Nugroho': 1, 'Dewi Lestari': 1, 'Joko Susilo': 1 };     // perwakilan berwenang mengajukan lembur/tugas untuk banyak nama
    var kar = [];
    orang.forEach(function (o, i) {
      var email = o[0].toLowerCase().replace(/\s+/g, '.') + '@hrmini.id', masuk = o[7] + '-' + p2_(1 + (i * 5) % 12) + '-' + p2_(1 + (i * 7) % 27);
      var akhir = o[3] === 'Kontrak' ? tambahHari_(tgl, i === 5 ? 21 : 200) : '';
      var r = DB.tambah('Karyawan', { nama: o[0], email: email, no_hp: '0812' + ('00000000' + (31000000 + i * 1111)).slice(-8), nik: '3174' + ('000000000000' + (1000 + i)).slice(-12), jenis_kelamin: /Dewi|Sari|Rina|Siti|Maya|Lina/.test(o[0]) ? 'P' : 'L', tgl_lahir: (1985 + i % 10) + '-0' + (1 + i % 9) + '-1' + (i % 9), alamat: 'Jl. Contoh No. ' + (i + 10) + ', Jakarta', jabatan: o[1], departemen: o[2], id_lokasi: lok.id_lokasi, id_shift: sf.id_shift, kategori: kat[o[3]], tgl_masuk: masuk, tgl_akhir_kontrak: akhir, status: 'Aktif', id_atasan: o[5] < 0 ? '' : kar[o[5]].id_karyawan, gaji_pokok: o[4], tarif_harian: o[3] === 'Harian' ? 200000 : 0, bank: 'BCA', no_rekening: '70' + ('00000000' + (i * 7919)).slice(-8), atas_nama: o[0], role: o[6], password_hash: hash, salt: salt, aktif: true, id_pola: pol[(JDW[o[0]] || ['Reguler 08–17'])[0]] || '', grup: (JDW[o[0]] || ['', ''])[1], wewenang_kolektif: !!WAKIL[o[0]] });
      kar.push(r); var terpakai = i % 4; DB.tambah('Saldo_Cuti', { id: r.id_karyawan + '-' + tahun, id_karyawan: r.id_karyawan, tahun: tahun, jatah: 12, terpakai: terpakai, sisa: 12 - terpakai });
      DB.tambah('Riwayat_Karyawan', { id_karyawan: r.id_karyawan, tanggal: masuk, jenis: 'Kontrak', dari: '', ke: o[3], keterangan: 'Mulai bekerja sebagai ' + o[1], dibuat_oleh: 'Sistem' });
    });
    var pkl = [['Aldi Rahman', 'SMK Negeri 1 Jakarta', 'RPL', 2], ['Nisa Aulia', 'SMK Telkom', 'Multimedia', 1], ['Rizky Ramadhan', 'SMK Bina Nusantara', 'Akuntansi', 3]].map(function (s, i) {
      return DB.tambah('Siswa_PKL', { nama: s[0], email: s[0].toLowerCase().replace(/\s+/g, '.') + '@pkl.hrmini.id', no_hp: '0857' + ('00000000' + (20000000 + i * 777)).slice(-8), asal_sekolah: s[1], jurusan: s[2], tgl_mulai: tambahHari_(tgl, -50), tgl_selesai: tambahHari_(tgl, 70), id_pembimbing: kar[s[3]].id_karyawan, id_lokasi: lok.id_lokasi, id_shift: sf.id_shift, status: 'Aktif', password_hash: hash, salt: salt, aktif: true });
    });
    /* Absensi: awal bulan lalu s.d. kemarin */
    var awal = periodeBerikut_(tambahHari_(tgl, -62)) + '-01'; awal = tambahHari_(tgl.slice(0, 7) + '-01', -1).slice(0, 7) + '-01'; var subj = kar.map(function (k) { return ['Karyawan', k.id_karyawan, '', k]; }).concat(pkl.map(function (s) { return ['PKL', s.id_siswa, s.tgl_selesai, s]; }));
    var jm = function (m) { m = ((m % 1440) + 1440) % 1440; return p2_(Math.floor(m / 60)) + ':' + p2_(m % 60); }, kmrn = tambahHari_(tgl, -1), jamSkr = jamMenit_(jamSkrg_());
    daftarTanggal_(awal, kmrn).forEach(function (d) {                // absensi contoh mengikuti jadwal tiap orang (shift malam, rotasi, OFF)
      subj.forEach(function (s) {
        var j = jadwalPada_(s[3], d); if (!j.kerja) return;
        var x = rnd(), st = x < 0.80 ? 'Hadir' : x < 0.90 ? 'Terlambat' : x < 0.94 ? 'Izin' : x < 0.97 ? 'Cuti' : 'Alpa', row = { tipe_subjek: s[0], id_subjek: s[1], tanggal: d, status: st, sumber: 'Aplikasi' };
        if (st === 'Hadir' || st === 'Terlambat') { var m0 = jamMenit_(j.shift.jam_masuk), m1 = jamMenit_(j.shift.jam_pulang), mm = st === 'Hadir' ? m0 - 20 + Math.floor(rnd() * 29) : m0 + 11 + Math.floor(rnd() * 40), pu = m1 + Math.floor(rnd() * 75);
          row.jam_masuk = jm(mm); row.jam_pulang = d === kmrn && j.lintas && jamSkr < m1 ? '' : jm(pu); row.id_lokasi = lok.id_lokasi; row.lat = -6.2088 + (rnd() - 0.5) * 0.0004; row.lng = 106.8456 + (rnd() - 0.5) * 0.0004; }
        else row.sumber = 'Sistem'; if (st === 'Izin' || st === 'Cuti') row.catatan = 'Data contoh'; DB.tambah('Absensi', row);
      });
    });
    var kosong = { 'Budi Santoso': 1, 'Rina Wijaya': 1, 'Andi Pratama': 1, 'Teguh Santoso': 1 };   // akun demo dibiarkan belum absen agar bisa dicoba
    subj.forEach(function (s) {                                       // absen hari ini untuk sebagian orang sesuai jadwalnya
      var nm = s[0] === 'Karyawan' ? s[3].nama : ''; if (kosong[nm] || (s[0] === 'PKL' && (s[1] === pkl[0].id_siswa || s[1] === pkl[2].id_siswa))) return;
      var j = jadwalPada_(s[3], tgl); if (!j.kerja) return; var m0 = jamMenit_(j.shift.jam_masuk); if (jamSkr > 0 && jamSkr < m0 - 30) return;   // shift belum dimulai
      var mm = m0 - 10 + Math.floor(rnd() * 40); if (mm > jamSkr && jamSkr > 0) mm = Math.max(m0 - 40, jamSkr - 5 - Math.floor(rnd() * 20));
      DB.tambah('Absensi', { tipe_subjek: s[0], id_subjek: s[1], tanggal: tgl, jam_masuk: jm(mm), id_lokasi: lok.id_lokasi, lat: -6.2088, lng: 106.8456, status: mm > m0 + num_(j.shift.toleransi_menit) ? 'Terlambat' : 'Hadir', sumber: 'Aplikasi' });
    });
    /* Pengajuan contoh */
    var c = { u: { id: 'SISTEM', nama: 'Sistem', roles: [] }, tgl: tgl }, idx = function (n) { return kar.filter(function (k) { return k.nama === n; })[0]; }, bln = tgl.slice(0, 7), blnLalu = tambahHari_(bln + '-01', -1).slice(0, 7);
    var depan = function (n) { var d = tambahHari_(tgl, n); while (!adalahHariKerja_(d)) d = tambahHari_(d, 1); return d; };
    function setujui(id) { var png = DB.get('Pengajuan', id); var g = 0; while (png.status === 'Menunggu' && g++ < 5) { var st = stepAktif_(png), a = String(st.approver_id); terapkanPutusan_({ u: { id: a.indexOf('role:') === 0 ? 'ADMIN' : a, nama: namaApprover_(a), roles: [] }, tgl: tgl }, png, st, 'setuju', 'Disetujui', 'Aplikasi', []); png = DB.get('Pengajuan', id); } }
    function setujuiLevel1(id) { var png = DB.get('Pengajuan', id), st = stepAktif_(png), a = String(st.approver_id); terapkanPutusan_({ u: { id: a, nama: namaApprover_(a), roles: [] }, tgl: tgl }, png, st, 'setuju', 'Disetujui', 'Aplikasi', []); }
    var rina = idx('Rina Wijaya'), andi = idx('Andi Pratama'), dewi = idx('Dewi Lestari'), maya = idx('Maya Putri'), fajar = idx('Fajar Nugroho'), siti = idx('Siti Aminah'), eko = idx('Eko Prasetyo'), budi = idx('Budi Santoso');
    var p1 = buatPengajuan_(c, { jenis: 'Cuti', pemohon_id: rina.id_karyawan, is_kolektif: false, tgl_mulai: depan(5), tgl_selesai: depan(7), alasan: 'Cuti melahirkan kerabat dan keperluan keluarga', tujuan: '', nominal: '', tenor: 3, lampiran_id: '' }, []);
    var p2 = buatPengajuan_(c, { jenis: 'Reimbursement', pemohon_id: andi.id_karyawan, is_kolektif: false, tgl_mulai: tgl, tgl_selesai: tgl, alasan: 'Klaim medis rawat jalan', tujuan: '', nominal: 450000, tenor: '', lampiran_id: '' }, []); setujuiLevel1(p2.id_pengajuan);
    var dl = bln + '-' + p2_(Math.max(1, Math.min(+tgl.slice(8), 28) - 2)); while (!adalahHariKerja_(dl) || dl >= tgl) dl = tambahHari_(dl, -1);
    var p3 = buatPengajuan_(c, { jenis: 'Lembur', pemohon_id: dewi.id_karyawan, is_kolektif: true, tgl_mulai: dl, tgl_selesai: dl, alasan: 'Penutupan laporan keuangan bulanan', tujuan: '', nominal: '', tenor: '', lampiran_id: '' }, [dewi, maya].map(function (k) { return { id_karyawan: k.id_karyawan, tanggal: dl, jam_mulai: '17:30', jam_selesai: '21:00', durasi: 3.5, tujuan: '', status_anggota: 'Menunggu' }; })); setujui(p3.id_pengajuan);
    var dll = blnLalu + '-10'; while (!adalahHariKerja_(dll)) dll = tambahHari_(dll, 1);
    var p3b = buatPengajuan_(c, { jenis: 'Lembur', pemohon_id: fajar.id_karyawan, is_kolektif: true, tgl_mulai: dll, tgl_selesai: dll, alasan: 'Rilis aplikasi versi baru', tujuan: '', nominal: '', tenor: '', lampiran_id: '' }, [andi, siti].map(function (k) { return { id_karyawan: k.id_karyawan, tanggal: dll, jam_mulai: '18:00', jam_selesai: '22:00', durasi: 4, tujuan: '', status_anggota: 'Menunggu' }; })); setujui(p3b.id_pengajuan);
    var p4 = buatPengajuan_(c, { jenis: 'Izin', pemohon_id: siti.id_karyawan, is_kolektif: false, tgl_mulai: tambahHari_(tgl, -1), tgl_selesai: tambahHari_(tgl, -1), alasan: 'Sakit demam, surat dokter terlampir', tujuan: '', nominal: '', tenor: 1, lampiran_id: '' }, []); setujui(p4.id_pengajuan);
    buatPengajuan_(c, { jenis: 'Tugas_Luar_Kota', pemohon_id: fajar.id_karyawan, is_kolektif: true, tgl_mulai: depan(10), tgl_selesai: depan(12), alasan: 'Implementasi sistem di kantor klien', tujuan: 'Bandung', nominal: 2500000, tenor: '', lampiran_id: '' }, [andi, siti, eko].map(function (k) { return { id_karyawan: k.id_karyawan, tanggal: depan(10), jam_mulai: '', jam_selesai: '', durasi: '', tujuan: 'Bandung', status_anggota: 'Menunggu' }; }));
    buatPengajuan_(c, { jenis: 'Pinjaman', pemohon_id: budi.id_karyawan, is_kolektif: false, tgl_mulai: tgl, tgl_selesai: tgl, alasan: 'Biaya pendidikan anak', tujuan: '', nominal: 3000000, tenor: 6, lampiran_id: '' }, []);
    var joko = idx('Joko Susilo'), lina = idx('Lina Marlina'), dlj = depan(1);
    buatPengajuan_(c, { jenis: 'Lembur', pemohon_id: joko.id_karyawan, is_kolektif: true, tgl_mulai: dlj, tgl_selesai: dlj, alasan: 'Bongkar muat stok akhir tahun', tujuan: '', nominal: '', tenor: '', lampiran_id: '' }, [joko, lina].map(function (k) { return { id_karyawan: k.id_karyawan, tanggal: dlj, jam_mulai: '17:00', jam_selesai: '20:00', durasi: 3, tujuan: '', status_anggota: 'Menunggu' }; }));
    buatPengajuan_(c, { jenis: 'PKL_Izin', pemohon_id: pkl[1].id_siswa, is_kolektif: false, tgl_mulai: depan(2), tgl_selesai: depan(2), alasan: 'Ujian praktik di sekolah', tujuan: '', nominal: '', tenor: 1, lampiran_id: '' }, []);
    var pS = buatPengajuan_(c, { jenis: 'PKL_Sakit', pemohon_id: pkl[2].id_siswa, is_kolektif: false, tgl_mulai: tgl, tgl_selesai: tgl, alasan: 'Demam, istirahat di rumah', tujuan: '', nominal: '', tenor: 1, lampiran_id: '' }, []); setujui(pS.id_pengajuan);
    var p7 = buatPengajuan_(c, { jenis: 'Pinjaman', pemohon_id: eko.id_karyawan, is_kolektif: false, tgl_mulai: tambahHari_(tgl, -20), tgl_selesai: tambahHari_(tgl, -20), alasan: 'Uang muka kontrakan', tujuan: '', nominal: 2400000, tenor: 4, lampiran_id: '' }, []); setujui(p7.id_pengajuan);
    /* Gaji bulan lalu (Final) */
    var D = muatDataGaji_(blnLalu); kar.forEach(function (k) { if (num_(k.gaji_pokok) <= 0 && num_(k.tarif_harian) <= 0) return; var h = hitungSlip_(k, blnLalu, D); DB.tambah('Slip_Gaji', { id_karyawan: k.id_karyawan, periode: blnLalu, rincian_json: JSON.stringify(h.rincian), total_pendapatan: h.total_pendapatan, total_potongan: h.total_potongan, gaji_bersih: h.gaji_bersih, status: 'Final', pdf_id: '', hari_hadir: h.hari_hadir, jam_lembur: h.jam_lembur, dihitung_pada: sekarang_() }); });
    /* Rekrutmen, konten */
    var lw1 = DB.tambah('Lowongan', { posisi: 'UI/UX Designer', departemen: 'Teknik', jumlah_dibutuhkan: 1, status: 'Buka', tgl_buka: tambahHari_(tgl, -20), tgl_tutup: tambahHari_(tgl, 25), deskripsi: 'Merancang antarmuka produk HR.' }), lw2 = DB.tambah('Lowongan', { posisi: 'Staf Akuntansi', departemen: 'Keuangan', jumlah_dibutuhkan: 2, status: 'Buka', tgl_buka: tambahHari_(tgl, -10), tgl_tutup: tambahHari_(tgl, 30), deskripsi: 'Pembukuan dan rekonsiliasi.' });
    [['Citra Anggraini', lw1, 'Baru', 0], ['Dimas Saputra', lw1, 'Screening', 72], ['Eka Kurnia', lw1, 'Interview', 85], ['Fitri Handayani', lw2, 'Interview', 80], ['Gilang Ramadhan', lw2, 'Offering', 90], ['Hana Permata', lw2, 'Ditolak', 45]].forEach(function (p, i) { DB.tambah('Pelamar', { id_lowongan: p[1].id_lowongan, nama: p[0], email: p[0].toLowerCase().replace(/\s+/g, '.') + '@contoh.id', kontak: '0813' + ('00000000' + (50000000 + i * 313)).slice(-8), tahap: p[2], catatan: 'Data contoh', skor: p[3] || '' }); });
    DB.all('Master_Checklist_Onboarding').forEach(function (m, i) { DB.tambah('Checklist_Onboarding', { id_karyawan: eko.id_karyawan, item: m.nama_item, kategori: m.kategori, status: i < 3 ? 'Selesai' : 'Belum', tgl_selesai: i < 3 ? tambahHari_(tgl, -15) : '' }); });
    [[budi, 86, 'Konsisten mencapai target kampanye.'], [andi, 92, 'Kualitas kode sangat baik dan proaktif.'], [siti, 88, 'Teliti dalam pengujian.'], [maya, 81, 'Perlu meningkatkan kecepatan rekonsiliasi.']].forEach(function (e) { DB.tambah('Evaluasi', { id_karyawan: e[0].id_karyawan, periode: 'Semester 1 ' + tahun, penilai_id: kar[e[0].id_atasan === kar[1].id_karyawan ? 1 : e[0].id_atasan === kar[2].id_karyawan ? 2 : 3].id_karyawan, skor: e[1], catatan: e[2] }); });
    [['Kebijakan Absensi & Keterlambatan', 'Kebijakan', 'Karyawan wajib absen masuk dan pulang melalui aplikasi HRMini dari lokasi kantor yang terdaftar. Toleransi keterlambatan mengikuti jadwal shift. Keterlambatan berulang akan dicatat pada evaluasi kinerja.'], ['Prosedur Pengajuan Cuti', 'Prosedur', '1. Ajukan cuti minimal 3 hari sebelumnya.\n2. Pilih tanggal dan isi alasan.\n3. Pengajuan diteruskan ke atasan lalu Admin HR.\n4. Pantau status pada menu Pengajuan.'], ['SOP Keselamatan Kerja', 'K3', 'Pastikan jalur evakuasi tidak terhalang, laporkan setiap insiden kepada atasan langsung dalam 24 jam, dan gunakan perlengkapan keselamatan sesuai area kerja.']].forEach(function (s) { DB.tambah('SOP', { judul: s[0], kategori: s[1], isi: s[2], versi: '1.0', tgl_berlaku: tambahHari_(tgl, -60) }); });
    [['Libur Nasional & Cuti Bersama Telah Diperbarui', 'Daftar hari libur dan cuti bersama terbaru sudah tersedia. Harap rencanakan cuti Anda sesuai kalender.', 'Semua', ''], ['Pemeliharaan Sistem Akhir Pekan', 'Aplikasi HRMini dapat melambat singkat pada Sabtu malam karena pemeliharaan rutin.', 'Semua', ''], ['Pelatihan Keselamatan Departemen Teknik', 'Pelatihan wajib diadakan Jumat depan pukul 14.00 di ruang rapat utama.', 'Departemen', 'Teknik']]
      .forEach(function (g) { DB.tambah('Pengumuman', { judul: g[0], isi: g[1], target: g[2], target_nilai: g[3], tgl_mulai: tambahHari_(tgl, -3), tgl_selesai: tambahHari_(tgl, 30), dibuat_oleh: '' }); });
    return { karyawan: kar.length, pkl: pkl.length };
  } finally { _DUMMY = false; _SENYAP = false; }
}

  setupAppEnvironment();
  var L = G.__log, em = L.filter(function (x) { return /Email\s+:/.test(x); })[0].split(': ')[1].trim(), pw = L.filter(function (x) { return /Kata sandi\s*:/.test(x); })[1].split(': ')[1].trim(), dp = PROPS.getProperty('DUMMY_PASS');
  window.__DEMO = {
    akun: [{ label: 'Admin HR', email: em, sandi: pw }, { label: 'Atasan (Sari)', email: 'sari.wulandari@hrmini.id', sandi: dp }, { label: 'Karyawan (Budi)', email: 'budi.santoso@hrmini.id', sandi: dp }, { label: 'Siswa PKL (Aldi)', email: 'aldi.rahman@pkl.hrmini.id', sandi: dp }],
    post: function (s) { _VERS = null; _PROP = null; _PROP_UBAH = {}; _DB = {}; _PEND = {}; _APPEND = {}; _NQ = 0; _SEQ = {}; _SS = null; _DUMMY = false; _SENYAP = false; return doPost({ postData: { contents: s } }).getContent(); },
    mail: G.__mail
  };
})();