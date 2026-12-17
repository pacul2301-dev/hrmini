/* editor.js — Editor dokumen tanpa kode (WYSIWYG) untuk template surat & SOP (v1.2).
   - Tulis langsung seperti di Word: jenis paragraf/judul, tebal, miring, garis bawah, rata, daftar, tabel, garis, urung/ulang.
   - "Sisipkan data" memasukkan placeholder {{KUNCI}} sebagai chip biru yang utuh (tidak rusak saat mengetik/menghapus).
   - Isian khusus (teks, teks panjang, tanggal, angka, rupiah, bagian opsional) dibuat lewat formulir — tanpa menulis kode.
   - Logo perusahaan & QR verifikasi sebagai blok; blok tanda tangan siap pakai.
   - "Mode kode" (HTML) tetap tersedia untuk pengguna mahir.
   - Hasil = HTML biasa, sama dengan format lama → kompatibel dengan DE.render, pratinjau & penerbitan.
   - Editor.bersih(html): penyaring HTML berbasis daftar izin (dipakai juga untuk menampilkan SOP dengan aman). */
(function () {
  'use strict';
  var TAG_OK = { P: 1, BR: 1, B: 1, STRONG: 1, I: 1, EM: 1, U: 1, S: 1, H1: 1, H2: 1, H3: 1, H4: 1, UL: 1, OL: 1, LI: 1, TABLE: 1, THEAD: 1, TBODY: 1, TFOOT: 1, TR: 1, TD: 1, TH: 1, HR: 1, DIV: 1, SPAN: 1, BLOCKQUOTE: 1, SMALL: 1, SUP: 1, SUB: 1, A: 1, IMG: 1, CAPTION: 1, COLGROUP: 1, COL: 1 };
  var TAG_BUANG = /^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|TEMPLATE|NOSCRIPT|SVG|MATH|FORM|INPUT|BUTTON|SELECT|TEXTAREA|LINK|META|BASE|FRAME|FRAMESET|AUDIO|VIDEO)$/;
  var CSS_OK = /^(text-align|font-weight|font-style|text-decoration|font-size|width|max-width|min-width|height|margin(-(top|right|bottom|left))?|padding(-(top|right|bottom|left))?|border(-(top|right|bottom|left|collapse|width|style|color))?|vertical-align|line-height|color|background-color|text-transform|letter-spacing|white-space|text-indent)$/;
  var ATR_SEDERHANA = /^(cellpadding|cellspacing|border|align|valign|width|height)$/;

  /* Penyaring daftar-izin. o.komentar: pertahankan <!--LOGO--> <!--QR-->; o.chip: pertahankan atribut chip editor */
  function bersih(html, o) {
    o = o || {};
    var doc = new DOMParser().parseFromString('<!DOCTYPE html><body>' + String(html == null ? '' : html) + '</body>', 'text/html');
    (function jalan(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 8) { if (!(o.komentar && /^\s*(LOGO|QR)\s*$/.test(n.nodeValue))) n.parentNode.removeChild(n); return; }
        if (n.nodeType !== 1) return;
        if (!TAG_OK[n.tagName]) { if (TAG_BUANG.test(n.tagName)) n.parentNode.removeChild(n); else { jalan(n); while (n.firstChild) n.parentNode.insertBefore(n.firstChild, n); n.parentNode.removeChild(n); } return; }
        Array.prototype.slice.call(n.attributes).forEach(function (a) {
          var k = a.name.toLowerCase(), v = String(a.value || '').trim(), tetap = false;
          if (k === 'style') {
            var gaya = v.split(';').map(function (d) { var i = d.indexOf(':'); if (i < 0) return ''; var p = d.slice(0, i).trim().toLowerCase(), nilai = d.slice(i + 1).trim(); return CSS_OK.test(p) && nilai && !/url\s*\(|expression|javascript:|@import|[<>\\]/i.test(nilai) ? p + ':' + nilai : ''; }).filter(Boolean).join(';');
            if (gaya) { n.setAttribute('style', gaya); tetap = true; }
          } else if ((k === 'colspan' || k === 'rowspan') && /^\d{1,2}$/.test(v)) tetap = true;
          else if (ATR_SEDERHANA.test(k) && /^[\w%.#-]{1,12}$/.test(v)) tetap = true;
          else if (k === 'href' && n.tagName === 'A' && /^(https?:|mailto:)/i.test(v)) tetap = true;
          else if (k === 'src' && n.tagName === 'IMG' && /^(https:|data:image\/(png|jpe?g|gif|webp);)/i.test(v)) tetap = true;
          else if (k === 'alt' || k === 'title') tetap = true;
          else if (k === 'class' && (v === 'catatan-hukum' || (o.chip && /^de-chip( (blok|khusus))?$/.test(v)))) tetap = true;
          else if (o.chip && (k === 'data-ph' || k === 'data-mk' || (k === 'contenteditable' && v === 'false'))) tetap = true;
          if (!tetap) n.removeAttribute(a.name);
        });
        if (n.tagName === 'A') { n.setAttribute('target', '_blank'); n.setAttribute('rel', 'noopener noreferrer'); }
        jalan(n);
      });
    })(doc.body);
    return doc.body.innerHTML;
  }
  function teks(html) { if (!/<[a-z!]/i.test(String(html || ''))) return String(html || ''); var d = new DOMParser().parseFromString('<body>' + bersih(html) + '</body>', 'text/html'); return (d.body.textContent || '').replace(/\s+/g, ' ').trim(); }
  function adaHtml(s) { return /<(p|h[1-4]|ul|ol|li|table|div|br|b|strong|i|em|u|hr)\b[^>]*>/i.test(String(s || '')); }
  function dariTeks(s) { return String(s || '').split(/\r?\n\r?\n+/).map(function (par) { return '<p>' + esc(par).replace(/\r?\n/g, '<br>') + '</p>'; }).join('') || '<p><br></p>'; }

  /* ---- Placeholder ⇄ chip ---- */
  var LABEL = { NAMA: 'Nama', NIK: 'NIK', JABATAN: 'Jabatan', DEPARTEMEN: 'Departemen', TGL_MASUK: 'Tgl masuk', TGL_AKHIR_KONTRAK: 'Akhir kontrak', TGL_LAHIR: 'Tgl lahir', ALAMAT: 'Alamat', GAJI_POKOK: 'Gaji pokok', NO_KARYAWAN: 'ID karyawan', KATEGORI: 'Kategori', LOKASI: 'Lokasi kerja', MASA_KERJA: 'Masa kerja', EMAIL: 'Email', NO_HP: 'No. HP', ATASAN: 'Atasan',
    NOMOR: 'Nomor surat', TANGGAL: 'Tanggal surat', TAHUN: 'Tahun', BULAN_ROMAWI: 'Bulan (romawi)', KODE_VERIFIKASI: 'Kode verifikasi', URL_VERIFIKASI: 'Tautan verifikasi', INSTITUSI_NAMA: 'Nama perusahaan', INSTITUSI_ALAMAT: 'Alamat perusahaan', NAMA_PEJABAT: 'Penandatangan', JABATAN_PEJABAT: 'Jabatan penandatangan' };
  var KARY = [['NAMA', ''], ['NIK', ''], ['NO_KARYAWAN', ''], ['JABATAN', ''], ['DEPARTEMEN', ''], ['KATEGORI', ''], ['LOKASI', ''], ['ATASAN', ''], ['TGL_MASUK', 'tanggal:d MMMM yyyy'], ['MASA_KERJA', ''], ['TGL_AKHIR_KONTRAK', 'tanggal:d MMMM yyyy'], ['TGL_LAHIR', 'tanggal:d MMMM yyyy'], ['ALAMAT', ''], ['GAJI_POKOK', 'rupiah'], ['EMAIL', ''], ['NO_HP', '']];
  var SURAT = [['NOMOR', ''], ['TANGGAL', 'tanggal:d MMMM yyyy'], ['TAHUN', ''], ['BULAN_ROMAWI', ''], ['INSTITUSI_NAMA', ''], ['INSTITUSI_NAMA', 'kapital'], ['INSTITUSI_ALAMAT', ''], ['NAMA_PEJABAT', ''], ['JABATAN_PEJABAT', ''], ['KODE_VERIFIKASI', '']];
  var TTD = '<table style="width:100%;margin-top:28px"><tbody><tr><td style="width:55%;vertical-align:bottom"><!--QR--><br><small>Kode verifikasi: {{KODE_VERIFIKASI}}</small></td><td style="vertical-align:top">{{TANGGAL|tanggal:d MMMM yyyy}}<br>{{JABATAN_PEJABAT}}<br><br><br><br><b><u>{{NAMA_PEJABAT}}</u></b></td></tr></tbody></table><p><br></p>';
  function namaChip(ph) {
    var m = /^([?#\/])?\s*([A-Za-z_][\w]*)(.*)$/.exec(ph) || [], awal = m[1] || '', k = (m[2] || ph).toUpperCase(), sisa = (m[3] || '').replace(/^\|/, ''), lb = LABEL[k] || k.toLowerCase().replace(/_/g, ' ').replace(/^./, function (c) { return c.toUpperCase(); });
    if (awal === '?') return 'Jika "' + lb + '" dicentang ▸'; if (awal === '/') return '◂ akhir "' + lb + '"'; if (awal === '#') return 'Ulangi daftar "' + lb + '" ▸';
    if (/^tanggal/.test(sisa)) lb += ' (tgl)'; else if (/^rupiah/.test(sisa)) lb += ' (Rp)'; else if (/^terbilang/.test(sisa)) lb += ' (terbilang)'; else if (/^kapital/.test(sisa)) lb += ' (KAPITAL)'; else if (/^ribuan/.test(sisa)) lb += ' (angka)';
    return lb;
  }
  function chipHtml(ph) { var kh = /^[?#\/]/.test(ph), dikenal = LABEL[String(ph).replace(/\|.*$/, '').trim().toUpperCase()]; return '<span class="de-chip' + (kh ? ' blok' : dikenal ? '' : ' khusus') + '" contenteditable="false" data-ph="' + esc(ph) + '" title="{{' + esc(ph) + '}}">' + esc(namaChip(ph)) + '</span>'; }
  function blokHtml(mk) { return '<span class="de-chip blok" contenteditable="false" data-mk="' + mk + '" title="&lt;!--' + mk + '--&gt;">' + (mk === 'LOGO' ? '▣ Logo perusahaan' : '▦ QR verifikasi') + '</span>'; }
  function keVisual(html) {
    var doc = new DOMParser().parseFromString('<!DOCTYPE html><body>' + bersih(html, { komentar: true }) + '</body>', 'text/html'), sim = [];
    (function jalan(node) { Array.prototype.slice.call(node.childNodes).forEach(function (n) { if (n.nodeType === 8) sim.push(n); else if (n.nodeType === 3) { if (/\{\{[^{}]+\}\}/.test(n.nodeValue)) sim.push(n); } else if (n.nodeType === 1) jalan(n); }); })(doc.body);
    sim.forEach(function (n) {
      var t = doc.createElement('span');
      if (n.nodeType === 8) t.innerHTML = blokHtml(n.nodeValue.trim());
      else t.innerHTML = esc(n.nodeValue).replace(/\{\{\s*([^{}]+?)\s*\}\}/g, function (_, ph) { return chipHtml(ph.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")); });
      while (t.firstChild) n.parentNode.insertBefore(t.firstChild, n); n.parentNode.removeChild(n);
    });
    return doc.body.innerHTML || '<p><br></p>';
  }
  function keHtml(root) {
    var c = root.cloneNode(true);
    Array.prototype.slice.call(c.querySelectorAll('[data-mk]')).forEach(function (e) { e.parentNode.replaceChild(document.createComment(e.getAttribute('data-mk')), e); });
    Array.prototype.slice.call(c.querySelectorAll('[data-ph]')).forEach(function (e) { e.parentNode.replaceChild(document.createTextNode('{{' + e.getAttribute('data-ph') + '}}'), e); });
    return bersih(c.innerHTML, { komentar: true }).replace(/\u200B/g, '').replace(/(<p><br><\/p>\s*)+$/, '').trim();
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function kunciDari(nama) { return String(nama || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').replace(/^(\d)/, 'X_$1').slice(0, 40); }

  /* ---- Komponen editor ---- */
  function pasang(wadah, o) {
    o = o || {}; var tpl = o.mode === 'template', kodeMode = false, seleksi = null;
    var B = function (c, ikon, judul, teksTombol) { return '<button type="button" data-c="' + c + '" title="' + judul + '" aria-label="' + judul + '">' + (ikon ? ik(ikon) : '') + (teksTombol || '') + '</button>'; };
    wadah.innerHTML = '<div class="editor"><div class="ed-alat" role="toolbar" aria-label="Format dokumen">' +
      '<select data-blok aria-label="Jenis paragraf" title="Jenis paragraf"><option value="p">Paragraf</option><option value="h2">Judul besar</option><option value="h3">Judul</option><option value="h4">Subjudul</option></select>' +
      B('bold', '', 'Tebal (Ctrl+B)', '<b>B</b>') + B('italic', '', 'Miring (Ctrl+I)', '<i>I</i>') + B('underline', '', 'Garis bawah (Ctrl+U)', '<u>U</u>') + '<span class="pisah"></span>' +
      B('justifyLeft', 'rkiri', 'Rata kiri') + B('justifyCenter', 'rtengah', 'Rata tengah') + B('justifyRight', 'rkanan', 'Rata kanan') + B('justifyFull', 'rpenuh', 'Rata kiri-kanan') + '<span class="pisah"></span>' +
      B('insertOrderedList', 'dangka', 'Daftar bernomor') + B('insertUnorderedList', 'dtitik', 'Daftar berbutir') + B('tabel', 'tabel', 'Sisipkan tabel') + B('baris', '', 'Tambah baris tabel', '+Baris') + B('kolom', '', 'Tambah kolom tabel', '+Kolom') + B('hapusBaris', '', 'Hapus baris tabel', '−Baris') + B('insertHorizontalRule', 'garis', 'Garis pemisah') + '<span class="pisah"></span>' +
      B('undo', 'undo', 'Urungkan (Ctrl+Z)') + B('redo', 'redo', 'Ulangi (Ctrl+Y)') + B('removeFormat', 'hformat', 'Hapus format') +
      (tpl ? '<span class="pisah"></span>' + B('data', 'tag', 'Sisipkan data (nama, tanggal, nomor surat…)', 'Sisipkan data') + B('khusus', 'plus', 'Buat isian khusus', 'Isian khusus') + B('ttd', 'edit', 'Sisipkan blok tanda tangan + QR', 'Tanda tangan') : '') +
      '<span class="pisah"></span>' + B('kode', 'kode', 'Mode kode HTML (untuk pengguna mahir)', 'Kode') + '</div>' +
      '<div class="ed-area" contenteditable="true" spellcheck="true" role="textbox" aria-multiline="true" aria-label="' + esc(o.label || 'Isi dokumen') + '"></div><textarea class="ed-kode" hidden spellcheck="false" aria-label="Kode HTML"></textarea></div>';
    var area = wadah.querySelector('.ed-area'), kode = wadah.querySelector('.ed-kode'), alat = wadah.querySelector('.ed-alat');
    try { document.execCommand('styleWithCSS', false, false); document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) { }
    function ubah() { o.onUbah && o.onUbah(); }
    function setel(html) { area.innerHTML = tpl ? keVisual(html) : (adaHtml(html) ? bersih(html) : dariTeks(html)); if (kodeMode) kode.value = ambil(); }
    function ambil() { return kodeMode ? (tpl ? bersih(kode.value, { komentar: true }) : bersih(kode.value)) : (tpl ? keHtml(area) : bersih(area.innerHTML).replace(/\u200B/g, '').replace(/(<p><br><\/p>\s*)+$/, '').trim()); }
    function simpanSel() { var s = window.getSelection(); if (s.rangeCount && area.contains(s.anchorNode)) seleksi = s.getRangeAt(0).cloneRange(); }
    function pulihkanSel() { area.focus(); if (seleksi) { var s = window.getSelection(); s.removeAllRanges(); s.addRange(seleksi); } }
    function sisip(html) { pulihkanSel(); if (!document.execCommand('insertHTML', false, html)) { var s = window.getSelection(); if (s.rangeCount) { var r = s.getRangeAt(0); r.deleteContents(); var f = r.createContextualFragment(html); r.insertNode(f); s.collapseToEnd(); } else area.insertAdjacentHTML('beforeend', html); } simpanSel(); ubah(); }
    function sel() { var s = window.getSelection(); var n = s.rangeCount ? s.anchorNode : null; return n && area.contains(n) ? (n.nodeType === 3 ? n.parentNode : n) : null; }
    function sisipChip(ph) { sisip(chipHtml(ph) + '&#8203;'); }
    function aksi(c) {
      if (c === 'kode') return gantiMode();
      if (kodeMode) return;
      if (c === 'tabel') { U.tanyaForm({ judul: 'Sisipkan Tabel', lebar: 'sempit', fields: [{ k: 'r', l: 'Jumlah baris', t: 'number', def: 3, min: 1, max: 40 }, { k: 'k', l: 'Jumlah kolom', t: 'number', def: 2, min: 1, max: 10 }, { k: 'kepala', l: 'Baris pertama sebagai judul kolom', t: 'checkbox', def: true }], ya: 'Sisipkan', simpan: function (v) { return v; } }).then(function (v) { if (!v) return pulihkanSel(); var r = Math.min(40, Math.max(1, +v.r || 1)), k = Math.min(10, Math.max(1, +v.k || 1)), h = '<table style="width:100%;border-collapse:collapse"><tbody>'; for (var i = 0; i < r; i++) { h += '<tr>'; for (var j = 0; j < k; j++) h += (i === 0 && v.kepala ? '<th style="border:1px solid #000;padding:4px">' : '<td style="border:1px solid #000;padding:4px">') + '<br>' + (i === 0 && v.kepala ? '</th>' : '</td>'); h += '</tr>'; } sisip(h + '</tbody></table><p><br></p>'); }); return; }
      if (c === 'baris' || c === 'kolom' || c === 'hapusBaris') { var td = sel() && sel().closest('td,th'); if (!td || !area.contains(td)) return U.toast('Letakkan kursor di dalam tabel dulu.'); var tr = td.parentNode;
        if (c === 'baris') { var nb = tr.cloneNode(true); Array.prototype.forEach.call(nb.children, function (x) { x.innerHTML = '<br>'; }); tr.parentNode.insertBefore(nb, tr.nextSibling); }
        else if (c === 'kolom') { var idx = Array.prototype.indexOf.call(tr.children, td); Array.prototype.forEach.call(td.closest('table').rows, function (row) { var ref = row.children[idx] || row.lastElementChild, n = (ref || document.createElement('td')).cloneNode(false); n.innerHTML = '<br>'; row.insertBefore(n, ref ? ref.nextSibling : null); }); }
        else { var t = tr.closest('table'); if (t.rows.length <= 1) t.parentNode.removeChild(t); else tr.parentNode.removeChild(tr); }
        return ubah(); }
      if (c === 'data') return panelData();
      if (c === 'khusus') return isianKhusus();
      if (c === 'ttd') return sisip(keVisual(TTD));
      pulihkanSel(); document.execCommand(c, false, null); simpanSel(); ubah();
    }
    function panelData() {
      var ada = DE.pindai(ambil()).field, grup = function (judul, l) { return l.length ? '<div><div class="fl" style="margin-bottom:4px">' + judul + '</div><div class="grup">' + l.map(function (x) { var ph = x[0] + (x[1] ? '|' + x[1] : ''); return '<button type="button" class="de-pilih" data-ph="' + esc(ph) + '">' + esc(namaChip(ph)) + '</button>'; }).join('') + '</div></div>' : ''; };
      var m = U.modal({ judul: 'Sisipkan Data', lebar: 'sempit', isi: '<div class="ed-panel"><p class="bantuan" style="margin:0">Ketuk untuk menyisipkan di posisi kursor. Saat menerbitkan, chip diganti data asli.</p>' + grup('Data karyawan', KARY) + grup('Surat & perusahaan', SURAT) + grup('Isian khusus di template ini', ada.filter(function (f) { return f.tipe !== 'daftar' && f.tipe !== 'checkbox'; }).map(function (f) { return [f.kunci, f.tipe === 'date' ? 'tanggal:d MMMM yyyy' : f.tipe === 'number' ? 'ribuan' : '']; })) +
        '<div><div class="fl" style="margin-bottom:4px">Gambar</div><div class="grup"><button type="button" class="de-pilih" data-mk="LOGO">▣ Logo perusahaan</button><button type="button" class="de-pilih" data-mk="QR">▦ QR verifikasi</button></div></div></div>', tombol: [{ teks: 'Selesai', kelas: 'kuning' }] });
      m.el.addEventListener('click', function (e) { var b = e.target.closest('[data-ph],[data-mk]'); if (!b || !b.classList.contains('de-pilih')) return; if (b.dataset.mk) sisip(blokHtml(b.dataset.mk) + '&#8203;'); else sisipChip(b.dataset.ph); m.tutup(true); });
    }
    function isianKhusus() {
      U.tanyaForm({ judul: 'Buat Isian Khusus', lebar: 'sempit', atas: '<p class="bantuan" style="margin:0 0 10px">Isian khusus menjadi kolom formulir saat Admin menerbitkan dokumen (mis. alasan mutasi, tanggal efektif, jumlah tunjangan).</p>',
        fields: [{ k: 'nama', l: 'Nama isian', wj: true, p: true, ph: 'mis. Tanggal efektif, Alasan mutasi, Nilai tunjangan' }, { k: 'tipe', l: 'Jenis isian', t: 'select', kosong: false, p: true, opsi: [['teks', 'Teks singkat'], ['panjang', 'Teks panjang (paragraf)'], ['tanggal', 'Tanggal'], ['angka', 'Angka'], ['rupiah', 'Rupiah'], ['rupiah_terbilang', 'Rupiah + terbilang'], ['opsional', 'Bagian opsional (dicentang = tampil)']] }, { k: 'bawaan', l: 'Nilai bawaan (opsional — membuat isian tidak wajib)', p: true }],
        ya: 'Sisipkan', simpan: function (v) { var k = kunciDari(v.nama); if (k.length < 2) return Promise.reject(API.galat('VALIDATION', 'Nama isian minimal 2 huruf.', { nama: 'Terlalu pendek' })); if (DE.SISTEM.indexOf(k) >= 0 || DE.KARY.indexOf(k) >= 0) return Promise.reject(API.galat('VALIDATION', 'Nama ini sudah dipakai data bawaan — pakai "Sisipkan data".', { nama: 'Sudah ada' })); v.k = k; return v; } })
        .then(function (v) {
          if (!v) return pulihkanSel(); var k = v.k, bw = String(v.bawaan || '').replace(/[|{}]/g, '').trim(), bwm = bw ? '|bawaan:' + bw : '';
          if (v.tipe === 'panjang' && !/^(ISI|ALASAN|KETERANGAN|CATATAN|ALAMAT|URAIAN)/.test(k)) k = 'URAIAN_' + k;
          if (v.tipe === 'tanggal') return sisipChip(k + '|tanggal:d MMMM yyyy' + bwm);
          if (v.tipe === 'angka') return sisipChip(k + '|ribuan' + bwm);
          if (v.tipe === 'rupiah') return sisipChip(k + '|rupiah' + bwm);
          if (v.tipe === 'rupiah_terbilang') return sisip(chipHtml(k + '|rupiah' + bwm) + ' (' + chipHtml(k + '|terbilang:rupiah') + ')&#8203;');
          if (v.tipe === 'opsional') return sisip(chipHtml('?' + k) + ' tulis teks yang hanya muncul bila dicentang ' + chipHtml('/' + k) + '&#8203;');
          sisipChip(k + bwm);
        });
    }
    function gantiMode() {
      if (!kodeMode) { kode.value = ambil(); kode.hidden = false; area.hidden = true; kodeMode = true; }
      else { setel(kode.value); kodeMode = false; kode.hidden = true; area.hidden = false; }
      U.qa('button[data-c]:not([data-c=kode]),select[data-blok]', alat).forEach(function (b) { b.disabled = kodeMode; }); alat.querySelector('[data-c=kode]').classList.toggle('aktif', kodeMode); ubah();
    }
    alat.addEventListener('mousedown', function (e) { if (e.target.closest('button')) e.preventDefault(); });
    alat.addEventListener('click', function (e) { var b = e.target.closest('button[data-c]'); if (b && !b.disabled) aksi(b.dataset.c); });
    alat.querySelector('[data-blok]').addEventListener('change', function (e) { pulihkanSel(); document.execCommand('formatBlock', false, '<' + e.target.value + '>'); simpanSel(); ubah(); });
    ['keyup', 'mouseup', 'focus'].forEach(function (ev) { area.addEventListener(ev, simpanSel); });
    area.addEventListener('blur', simpanSel);
    area.addEventListener('input', ubah); kode.addEventListener('input', ubah);
    area.addEventListener('paste', function (e) {                       // tempel dari Word/web: dibersihkan, placeholder tetap dikenali
      var cd = e.clipboardData; if (!cd) return; var h = cd.getData('text/html'), t = cd.getData('text/plain'); e.preventDefault();
      var isi = h ? (tpl ? keVisual(h) : bersih(h)) : (tpl ? keVisual(esc(t).replace(/\r?\n/g, '<br>')) : esc(t).replace(/\r?\n/g, '<br>'));
      document.execCommand('insertHTML', false, isi); ubah();
    });
    area.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') e.preventDefault(); });
    setel(o.html || '');
    return { ambil: ambil, setel: setel, area: area, fokus: function () { area.focus(); } };
  }
  window.Editor = { pasang: pasang, bersih: bersih, teks: teks, adaHtml: adaHtml, dariTeks: dariTeks, keVisual: keVisual };
})();
