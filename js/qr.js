/* SALINAN OTOMATIS dari backend/QrLib.gs oleh tools/build.js — jangan diedit di sini. */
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
