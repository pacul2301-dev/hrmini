/* SALINAN OTOMATIS dari backend/DE_Render.gs oleh tools/build.js — jangan diedit di sini. */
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
