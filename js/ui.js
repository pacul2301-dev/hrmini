/* ui.js — pustaka UI tanpa dependensi: escape, format ID, modal, toast, formulir deklaratif, tabel (cari/filter/urut/halaman),
   grafik SVG, kamera selfie, kompres gambar, unduh berkas. Semua teks dinamis WAJIB lewat esc(). */
(function () {
  var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'], HR = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  var U = {};
  U.esc = function (s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var esc = U.esc;
  U.rp = function (n) { return 'Rp' + String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  U.angka = function (n) { return String(Math.round((Number(n) || 0) * 100) / 100).replace('.', ','); };
  U.tgl = function (s, pendek) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? +m[3] + ' ' + (pendek ? BLN[+m[2] - 1].slice(0, 3) : BLN[+m[2] - 1]) + ' ' + m[1] : ''; };
  U.hari = function (s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? HR[new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay()] : ''; };
  U.rentang = function (a, b) { return !b || a === b ? U.tgl(a, true) : U.tgl(a, true) + ' – ' + U.tgl(b, true); };
  U.hariIni = function () { var d = new Date(Date.now() + 7 * 3600e3); return d.toISOString().slice(0, 10); };
  U.tambahHari = function (s, n) { var d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  U.periodeLabel = function (p) { return p ? BLN[+p.slice(5, 7) - 1] + ' ' + p.slice(0, 4) : ''; };
  U.sapa = function () { var h = new Date(Date.now() + 7 * 3600e3).getUTCHours(); return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam'; };
  U.waktuRel = function (s) { if (!s) return ''; var t = new Date(String(s).replace(' ', 'T') + '+07:00').getTime(), d = (Date.now() - t) / 1000; if (isNaN(d)) return s; if (d < 60) return 'baru saja'; if (d < 3600) return Math.floor(d / 60) + ' mnt lalu'; if (d < 86400) return Math.floor(d / 3600) + ' jam lalu'; return U.tgl(String(s).slice(0, 10), true); };
  U.inisial = function (n) { var p = String(n || '?').trim().split(/\s+/); return ((p[0] || '')[0] + ((p[1] || '')[0] || '')).toUpperCase(); };
  var WARNA = ['#fdd739', '#2bc55e', '#8b7cf6', '#ffb4aa', '#8fb0ff', '#f6a54a'];
  U.avatar = function (nama, besar, foto) { var c = WARNA[(String(nama || '').length * 7 + String(nama || '').charCodeAt(0)) % WARNA.length]; return '<span class="avatar ' + (besar === true ? 'besar' : besar || 'kecil') + '" style="background:' + c + '">' + (foto ? '<img alt="" src="' + esc(foto) + '">' : esc(U.inisial(nama))) + '</span>'; };
  var PIL = { Aktif: 'hijau', Disetujui: 'hijau', Hadir: 'hijau', Final: 'hijau', TERBIT: 'hijau', Selesai: 'hijau', Terkirim: 'hijau', Lunas: 'hijau', Diterima: 'hijau', Buka: 'hijau', Menunggu: '', Draft: 'abu', Baru: 'abu', Belum: 'abu', Antri: 'abu', Terlambat: 'kuning', Diproses: 'biru', Screening: 'biru', Interview: 'ungu', Offering: 'biru', Tugas: 'biru', Izin: 'biru', Cuti: 'ungu', Ditolak: 'merah', Alpa: 'merah', Gagal: 'merah', DITARIK: 'merah', Nonaktif: 'abu', Dibatalkan: 'abu', Tutup: 'abu', Dikembalikan: 'ungu', Tetap: 'biru', Kontrak: '', Harian: 'abu', Terpotong: 'hijau', Sakit: 'oranye', 'Belum Absen': 'abu', 'Belum Mulai': 'putih', 'Tanpa Catatan': 'merah', 'Libur/OFF': 'putih', OFF: 'putih', Libur: 'putih' };
  U.pil = function (t, k) { var c = k !== undefined ? k : PIL[t]; return '<span class="pil ' + (c || '') + '">' + esc(t) + '</span>'; };
  U.q = function (s, el) { return (el || document).querySelector(s); }; U.qa = function (s, el) { return [].slice.call((el || document).querySelectorAll(s)); };
  U.debounce = function (f, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { f.apply(s, a); }, ms || 200); }; };
  U.kosong = function (judul, teks, ikon) { return '<div class="kosong">' + ik(ikon || 'file') + '<b>' + esc(judul) + '</b><span>' + esc(teks || '') + '</span></div>'; };
  U.skel = function (n, tinggi) { var s = ''; for (var i = 0; i < (n || 3); i++) s += '<div class="skel" style="height:' + (tinggi || 18) + 'px;margin:10px 0;width:' + (60 + (i * 17) % 40) + '%"></div>'; return s; };

  /* ---------- Toast ---------- */
  U.toast = function (msg, tipe, ms) {
    var a = U.q('#toasts'); if (!a) return; var d = document.createElement('div'); d.className = 'toast ' + (tipe || ''); d.setAttribute('role', 'status');
    d.innerHTML = '<span>' + esc(msg) + '</span><button class="tutup" aria-label="Tutup">×</button>'; a.appendChild(d); var x = function () { d.remove(); }; d.querySelector('.tutup').onclick = x; setTimeout(x, ms || (tipe === 'salah' ? 7000 : 3800)); while (a.children.length > 4) a.firstChild.remove();
  };
  U.ok = function (m) { U.toast(m, 'ok'); }; U.err = function (e) { U.toast(typeof e === 'string' ? e : (e && e.message) || 'Terjadi kesalahan.', 'salah'); };

  /* ---------- Modal ---------- */
  var tumpuk = [];
  U.modal = function (o) {
    var t = document.createElement('div'); t.className = 'tirai'; t.setAttribute('role', 'dialog'); t.setAttribute('aria-modal', 'true');
    var id = 'm' + Math.random().toString(36).slice(2, 7);
    t.innerHTML = '<div class="modal ' + (o.lebar || '') + '"><div class="modal-kepala"><h3 id="' + id + '">' + esc(o.judul || '') + '</h3><button class="ikon-btn" data-x aria-label="Tutup">' + ik('x') + '</button></div><div class="modal-isi"></div>' + (o.tombol ? '<div class="modal-kaki"></div>' : '') + '</div>';
    t.querySelector('.modal').setAttribute('aria-labelledby', id); var isi = t.querySelector('.modal-isi'), kaki = t.querySelector('.modal-kaki'), balik = document.activeElement;
    if (typeof o.isi === 'string') isi.innerHTML = o.isi; else if (o.isi) isi.appendChild(o.isi);
    var m = { el: t, isi: isi, kaki: kaki, tutup: function (paksa) { if (!paksa && o.cegah && o.cegah()) return; t.remove(); tumpuk = tumpuk.filter(function (x) { return x !== m; }); document.body.style.overflow = tumpuk.length ? 'hidden' : ''; try { balik && balik.focus(); } catch (e) { } o.onTutup && o.onTutup(); }, judul: function (j) { t.querySelector('h3').textContent = j; } };
    (o.tombol || []).forEach(function (b) { var x = document.createElement('button'); x.type = 'button'; x.className = 'btn ' + (b.kelas || ''); x.innerHTML = (b.ikon ? ik(b.ikon) : '') + esc(b.teks); x.onclick = function () { if (x.classList.contains('memuat')) return; var r = b.aksi && b.aksi(m, x); if (r && r.then) { x.classList.add('memuat'); x.disabled = true; r.then(function (v) { if (b.tutup !== false && v !== false) m.tutup(true); }, function (e) { if (e && e.code === 'VALIDATION') { } else if (e) U.err(e); }).finally(function () { x.classList.remove('memuat'); x.disabled = false; }); } else if (b.tutup !== false && r !== false) m.tutup(true); }; if (b.id) x.dataset.id = b.id; kaki.appendChild(x); });
    t.addEventListener('mousedown', function (e) { if (e.target === t && !o.statis) m.tutup(); }); t.querySelector('[data-x]').onclick = function () { m.tutup(); };
    t.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); m.tutup(); } if (e.key === 'Tab') { var f = U.qa('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])', t).filter(function (x) { return !x.disabled && x.offsetParent !== null; }); if (!f.length) return; var a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } } });
    document.body.appendChild(t); document.body.style.overflow = 'hidden'; tumpuk.push(m); setTimeout(function () { var f = o.fokus ? U.q(o.fokus, t) : U.q('input:not([type=hidden]),select,textarea', isi); (f || U.q('.modal', t)).focus && (f || t.querySelector('[data-x]')).focus(); }, 30); return m;
  };
  U.tutupSemuaModal = function () { tumpuk.slice().forEach(function (m) { m.tutup(true); }); };
  U.konfirmasi = function (o) { return new Promise(function (ok) { var sel = false; var m = U.modal({ judul: o.judul || 'Konfirmasi', lebar: 'sempit', isi: '<p style="margin:0">' + (o.html || esc(o.pesan || '')) + '</p>', onTutup: function () { ok(sel); }, tombol: [{ teks: 'Batal', tutup: true }, { teks: o.ya || 'Ya, lanjutkan', kelas: o.kelas || 'merah', aksi: function () { sel = true; } }] }); }); };

  /* ---------- Formulir deklaratif ---------- */
  U.form = {
    html: function (fields, v) {
      v = v || {}; var h = '', buka = false;
      fields.forEach(function (f, i) {
        if (f.t === 'judul') { if (buka) h += '</div>'; h += '<h4 style="margin:14px 0 8px">' + esc(f.l) + '</h4><div class="baris">'; buka = true; return; }
        if (!buka) { h += '<div class="baris">'; buka = true; }
        var val = v[f.k] === undefined || v[f.k] === null ? (f.def === undefined ? '' : f.def) : v[f.k], id = 'f_' + f.k;
        if (f.t === 'date' && /^\d{4}-\d{2}-\d{2}[ T]/.test(String(val))) val = String(val).slice(0, 10);            // "2026-12-14 15:00" → tetap tampil, tidak jadi kosong
        if (f.t === 'time') { var mj = /^(\d{1,2}):(\d{2})/.exec(String(val)); if (mj) val = ('0' + mj[1]).slice(-2) + ':' + mj[2]; }   // "8:00" / "08:00:00" → "08:00"
        var a = (f.dis ? ' disabled' : '') + (f.ph ? ' placeholder="' + esc(f.ph) + '"' : '') + (f.maxlen ? ' maxlength="' + f.maxlen + '"' : '') + (f.ac ? ' autocomplete="' + f.ac + '"' : ' autocomplete="off"');
        var x = '<div class="fg" style="' + (f.p ? 'grid-column:1/-1' : '') + '" data-fg="' + f.k + '">';
        if (f.t === 'checkbox') x += '<label class="cek"><input type="checkbox" id="' + id + '" name="' + f.k + '"' + (val === true || val === 'true' ? ' checked' : '') + (f.dis ? ' disabled' : '') + '>' + esc(f.l) + '</label>';
        else {
          x += '<label class="fl" for="' + id + '">' + esc(f.l) + (f.wj ? ' <span class="wj" title="wajib">*</span>' : '') + '</label>';
          if (f.t === 'select') x += '<select id="' + id + '" name="' + f.k + '"' + a + '>' + (f.kosong === false ? '' : '<option value="">' + esc(f.kosong || '— pilih —') + '</option>') + (f.opsi || []).map(function (o) { var ov = Array.isArray(o) ? o[0] : o, ol = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(ov) + '"' + (String(ov) === String(val) ? ' selected' : '') + '>' + esc(ol) + '</option>'; }).join('') + '</select>';
          else if (f.t === 'multi') x += '<div style="display:flex;flex-wrap:wrap;gap:8px">' + (f.opsi || []).map(function (o) { var ov = Array.isArray(o) ? o[0] : o, ol = Array.isArray(o) ? o[1] : o, on = String(val).split(',').indexOf(String(ov)) >= 0; return '<label class="cek pil putih" style="cursor:pointer"><input type="checkbox" data-multi="' + f.k + '" value="' + esc(ov) + '"' + (on ? ' checked' : '') + '>' + esc(ol) + '</label>'; }).join('') + '</div>';
          else if (f.t === 'textarea') x += '<textarea id="' + id + '" name="' + f.k + '"' + a + (f.baris ? ' rows="' + f.baris + '"' : '') + '>' + esc(val) + '</textarea>';
          else if (f.t === 'password') x += '<div class="pw-bungkus"><input id="' + id + '" name="' + f.k + '" type="password"' + a + ' value="' + esc(val) + '"><button type="button" data-lihat aria-label="Tampilkan kata sandi">' + ik('eye') + '</button></div>';
          else if (f.t === 'file') x += '<input id="' + id + '" name="' + f.k + '" type="file" accept="' + esc(f.accept || 'image/*,application/pdf') + '">';
          else x += '<input id="' + id + '" name="' + f.k + '" type="' + (f.t || 'text') + '"' + a + (f.min !== undefined ? ' min="' + f.min + '"' : '') + (f.max !== undefined ? ' max="' + f.max + '"' : '') + (f.step ? ' step="' + f.step + '"' : '') + (f.t === 'number' ? ' inputmode="decimal"' : '') + ' value="' + esc(val) + '">';
          if (f.bantu) x += '<div class="bantuan">' + esc(f.bantu) + '</div>';
        }
        h += x + '<div class="pesan-salah" data-err="' + f.k + '"></div></div>';
      });
      return (buka ? h + '</div>' : h);
    },
    pasang: function (root) { U.qa('[data-lihat]', root).forEach(function (b) { b.onclick = function () { var i = b.parentNode.querySelector('input'); i.type = i.type === 'password' ? 'text' : 'password'; b.innerHTML = ik(i.type === 'password' ? 'eye' : 'eyeoff'); }; }); },
    baca: function (root, fields) {
      var o = {}; fields.forEach(function (f) { if (f.t === 'judul') return; if (f.t === 'checkbox') { var c = U.q('[name="' + f.k + '"]', root); o[f.k] = !!(c && c.checked); } else if (f.t === 'multi') o[f.k] = U.qa('[data-multi="' + f.k + '"]:checked', root).map(function (c) { return c.value; }).join(','); else if (f.t !== 'file') { var e = U.q('[name="' + f.k + '"]', root); o[f.k] = e ? (f.t === 'number' && e.value !== '' ? Number(e.value) : e.value.trim()) : undefined; } }); return o;
    },
    galat: function (root, e) {
      U.qa('.pesan-salah', root).forEach(function (n) { n.textContent = ''; }); U.qa('.salah', root).forEach(function (n) { n.classList.remove('salah'); }); var kotak = U.q('.kotak-galat[data-form]', root); if (kotak) kotak.remove();
      var f = (e && e.fields) || {}, pertama = null; Object.keys(f).forEach(function (k) { var n = U.q('[data-err="' + k + '"]', root), i = U.q('[name="' + k + '"]', root); if (n) { n.textContent = f[k]; if (i) { i.classList.add('salah'); pertama = pertama || i; } } });
      if (!pertama && e && e.message) { var d = document.createElement('div'); d.className = 'kotak-galat'; d.setAttribute('data-form', ''); d.setAttribute('role', 'alert'); d.innerHTML = ik('alert') + '<span>' + esc(e.message) + '</span>'; root.insertBefore(d, root.firstChild); } else if (pertama) { pertama.focus(); }
    }
  };
  /* Dialog formulir lengkap: simpan(nilai, modal) → Promise */
  /* Versi Promise dari dialogForm: selesai dengan hasil simpan, atau null bila ditutup tanpa simpan */
  U.tanyaForm = function (o) { return new Promise(function (ok) { var hasil = null, sudah = false; var m = U.dialogForm(Object.assign({}, o, { simpan: function (v, mm) { return Promise.resolve(o.simpan(v, mm)).then(function (r) { hasil = r; sudah = true; return r; }); } })); var asli = m.tutup; m.tutup = function (paksa) { asli(paksa); if (!document.body.contains(m.el)) ok(sudah ? hasil : null); }; }); };
  U.dialogForm = function (o) {
    var form = document.createElement('form'); form.noValidate = true; form.innerHTML = (o.atas || '') + U.form.html(o.fields, o.nilai) + (o.bawah || ''); U.form.pasang(form);
    var m = U.modal({ judul: o.judul, lebar: o.lebar, isi: form, fokus: o.fokus, tombol: [{ teks: 'Batal' }, { teks: o.ya || 'Simpan', kelas: o.kelas || 'merah', ikon: o.ikon || 'check', tutup: false, aksi: function (mm) { return kirim(); } }] });
    function kirim() { U.form.galat(form, null); var v = U.form.baca(form, o.fields); var p = Promise.resolve(); if (o.pra) p = Promise.resolve(o.pra(v, form)).then(function (x) { if (x) v = x; }); return p.then(function () { return o.simpan(v, m); }).then(function (r) { m.tutup(true); return false; }, function (e) { if (e && (e.code === 'VALIDATION' || e.code === 'CONFLICT' || e.code === 'DI_LUAR_RADIUS')) { U.form.galat(form, e); return false; } throw e; }); }
    form.addEventListener('submit', function (e) { e.preventDefault(); var b = U.q('.modal-kaki .btn:last-child', m.el); b && b.click(); });
    m.form = form; return m;
  };

  /* ---------- Tabel: cari + filter + urut + halaman (di sisi klien → instan) ---------- */
  U.tabel = function (cfg) {
    var st = { baris: cfg.baris || [], q: '', f: {}, urut: cfg.urut || null, hal: 1, ukuran: cfg.ukuran || 10, sel: null }, root = cfg.el, id = 't' + Math.random().toString(36).slice(2, 6);
    function saring() {
      var q = st.q.toLowerCase(), r = st.baris.filter(function (b) { if (q && !(cfg.cari || []).some(function (k) { return String(typeof k === 'function' ? k(b) : b[k] === undefined ? '' : b[k]).toLowerCase().indexOf(q) >= 0; })) return false; return Object.keys(st.f).every(function (k) { return !st.f[k] || String(b[k]) === st.f[k]; }); });
      if (st.urut) { var k = st.urut.k, d = st.urut.d, kol = cfg.kolom.filter(function (c) { return c.k === k; })[0], ak = kol && kol.nilai ? kol.nilai : function (x) { return x[k]; }; r = r.slice().sort(function (a, b) { var x = ak(a), y = ak(b); x = x === undefined || x === null ? '' : x; y = y === undefined || y === null ? '' : y; return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'id')) * d; }); }
      return r;
    }
    function gambar() {
      var r = saring(), n = r.length, hal = Math.max(1, Math.ceil(n / st.ukuran)); if (st.hal > hal) st.hal = hal; var a = (st.hal - 1) * st.ukuran, tampil = cfg.tanpaHalaman ? r : r.slice(a, a + st.ukuran);
      var h = '<div class="tabel-bungkus"><div class="tabel-kepala"><h3>' + esc(cfg.judul || '') + '</h3><span class="pil">' + n + (cfg.satuan ? ' ' + esc(cfg.satuan) : ' data') + '</span><span class="spasi" style="flex:1"></span>' + (cfg.kepalaKanan || '') + '</div>';
      if (cfg.cari || cfg.filter) { h += '<div class="filter-bar">'; if (cfg.cari) h += '<div class="cari-lokal">' + ik('search') + '<input type="search" data-cari placeholder="' + esc(cfg.cariPh || 'Cari…') + '" value="' + esc(st.q) + '" aria-label="Cari"></div>'; (cfg.filter || []).forEach(function (f) { h += '<select data-filter="' + f.k + '" aria-label="' + esc(f.l) + '"><option value="">' + esc(f.l) + '</option>' + f.opsi.map(function (o) { var ov = Array.isArray(o) ? o[0] : o, ol = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(ov) + '"' + (st.f[f.k] === String(ov) ? ' selected' : '') + '>' + esc(ol) + '</option>'; }).join('') + '</select>'; }); h += '</div>'; }
      if (!n) h += U.kosong(cfg.kosongJudul || 'Belum ada data', cfg.kosongTeks || (st.q || Object.keys(st.f).some(function (k) { return st.f[k]; }) ? 'Tidak ada hasil untuk filter ini.' : ''), cfg.kosongIkon);
      else {
        h += '<div class="scroll-x"><table class="tbl responsif" aria-label="' + esc(cfg.judul || 'tabel') + '"><thead><tr>' + cfg.kolom.map(function (c) { var ur = st.urut && st.urut.k === c.k; return '<th class="' + (c.cls || '') + '"' + (ur ? ' aria-sort="' + (st.urut.d > 0 ? 'ascending' : 'descending') + '"' : '') + '>' + (c.kepala ? c.kepala(tampil) : c.urut !== false && !c.aksi ? '<button data-urut="' + c.k + '" style="all:unset;cursor:pointer">' + esc(c.l) + (ur ? (st.urut.d > 0 ? ' ▲' : ' ▼') : '') + '</button>' : esc(c.l)) + '</th>'; }).join('') + '</tr></thead><tbody>';
        tampil.forEach(function (b, i) { h += '<tr class="' + (cfg.onKlik ? 'klik ' : '') + (st.sel === b[cfg.kunci || 'id'] && st.sel ? 'sel' : '') + '" data-i="' + st.baris.indexOf(b) + '"' + (cfg.onKlik ? ' tabindex="0"' : '') + '>' + cfg.kolom.map(function (c) { return '<td class="' + (c.cls || '') + (c.nama ? ' nama-sel' : '') + '" data-l="' + esc(c.l) + '">' + (c.fn ? c.fn(b, i) : esc(b[c.k])) + '</td>'; }).join('') + '</tr>'; });
        h += '</tbody></table></div>';
        if (!cfg.tanpaHalaman && hal > 1) h += '<div class="halaman"><span class="redup">Menampilkan ' + (a + 1) + '–' + Math.min(a + st.ukuran, n) + ' dari ' + n + '</span><span style="display:flex;gap:6px;align-items:center"><button class="btn kecil" data-hal="-1"' + (st.hal <= 1 ? ' disabled' : '') + '>‹</button><b>' + st.hal + ' / ' + hal + '</b><button class="btn kecil" data-hal="1"' + (st.hal >= hal ? ' disabled' : '') + '>›</button></span></div>';
      }
      h += '</div>'; var fok = document.activeElement && document.activeElement.hasAttribute && document.activeElement.hasAttribute('data-cari'), pos = fok ? document.activeElement.selectionStart : 0; root.innerHTML = h;
      if (fok) { var i = U.q('[data-cari]', root); i.focus(); try { i.setSelectionRange(pos, pos); } catch (e) { } } cfg.sesudahGambar && cfg.sesudahGambar(root, tampil);
    }
    var hInput = U.debounce(function (e) { if (e.target.hasAttribute && e.target.hasAttribute('data-cari')) { st.q = e.target.value; st.hal = 1; gambar(); } }, 120);
    var hChange = function (e) { var k = e.target.getAttribute && e.target.getAttribute('data-filter'); if (k) { st.f[k] = e.target.value; st.hal = 1; gambar(); } };
    var hClick = function (e) {
      var u = e.target.closest('[data-urut]'); if (u) { var k = u.getAttribute('data-urut'); st.urut = st.urut && st.urut.k === k ? { k: k, d: -st.urut.d } : { k: k, d: 1 }; gambar(); return; }
      var hl = e.target.closest('[data-hal]'); if (hl) { st.hal += +hl.getAttribute('data-hal'); gambar(); return; }
      if (cfg.onKlik && !e.target.closest('button,a,input,select,label')) { var tr = e.target.closest('tr[data-i]'); if (tr) { var b = st.baris[+tr.getAttribute('data-i')]; st.sel = b[cfg.kunci || 'id']; cfg.onKlik(b); U.qa('tr.sel', root).forEach(function (x) { x.classList.remove('sel'); }); tr.classList.add('sel'); } }
    };
    var hKey = function (e) { if (e.key === 'Enter' && cfg.onKlik) { var tr = e.target.closest && e.target.closest('tr[data-i]'); if (tr && e.target === tr) tr.click(); } };
    if (root.__tbl) { root.removeEventListener('input', root.__tbl.i); root.removeEventListener('change', root.__tbl.c); root.removeEventListener('click', root.__tbl.k); root.removeEventListener('keydown', root.__tbl.d); }   // cegah pendengar menumpuk saat digambar ulang (SWR)
    root.__tbl = { i: hInput, c: hChange, k: hClick, d: hKey }; root.addEventListener('input', hInput); root.addEventListener('change', hChange); root.addEventListener('click', hClick); root.addEventListener('keydown', hKey);
    gambar(); return { set: function (b) { st.baris = b || []; gambar(); }, ambil: function () { return st.baris; }, tersaring: saring, ulang: gambar };
  };

  /* ---------- Grafik SVG ringan ---------- */
  U.grafik = {
    garis: function (labels, nilai, o) {
      o = o || {}; var W = 520, H = 200, p = { a: 16, b: 28, l: 12, r: 12 }, mx = Math.max.apply(null, nilai.concat([1])) * 1.15, n = nilai.length, x = function (i) { return p.l + (n === 1 ? (W - p.l - p.r) / 2 : i * (W - p.l - p.r) / (n - 1)); }, y = function (v) { return p.a + (H - p.a - p.b) * (1 - v / mx); };
      var d = nilai.map(function (v, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(v).toFixed(1); }).join(''), area = d + 'L' + x(n - 1) + ',' + (H - p.b) + 'L' + x(0) + ',' + (H - p.b) + 'Z', s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.judul || 'Grafik garis') + '">';
      for (var g = 0; g < 3; g++) s += '<line x1="' + p.l + '" x2="' + (W - p.r) + '" y1="' + (p.a + g * (H - p.a - p.b) / 2) + '" y2="' + (p.a + g * (H - p.a - p.b) / 2) + '" stroke="#e5e0d3" stroke-width="2"/>';
      s += '<path d="' + area + '" fill="' + (o.warna || '#8b7cf6') + '" fill-opacity=".25"/><path d="' + d + '" fill="none" stroke="#111" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>';
      nilai.forEach(function (v, i) { s += '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="5" fill="#fff" stroke="#111" stroke-width="3"><title>' + esc(labels[i]) + ': ' + v + '</title></circle>'; if (n <= 16 || i % Math.ceil(n / 12) === 0) s += '<text x="' + x(i) + '" y="' + (H - 8) + '" font-size="11" font-weight="600" text-anchor="middle" fill="#5c403c">' + esc(labels[i]) + '</text>'; }); return s + '</svg>';
    },
    batang: function (labels, seri, o) {
      o = o || {}; var W = 520, H = 220, p = { a: 14, b: 44, l: 40, r: 8 }, WR = ['#fdd739', '#2a69fd', '#2bc55e', '#dc3129', '#8b7cf6'], flat = [].concat.apply([], seri.map(function (s) { return s.nilai; })), mx = Math.max.apply(null, flat.concat([1])) * 1.1, n = labels.length, lb = (W - p.l - p.r) / Math.max(n, 1), bw = Math.min(46, lb / (seri.length + .6));
      var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.judul || 'Grafik batang') + '">';
      for (var g = 0; g <= 3; g++) { var yy = p.a + g * (H - p.a - p.b) / 3; s += '<line x1="' + p.l + '" x2="' + (W - p.r) + '" y1="' + yy + '" y2="' + yy + '" stroke="#e5e0d3" stroke-width="2"/><text x="' + (p.l - 6) + '" y="' + (yy + 4) + '" font-size="10" text-anchor="end" fill="#5c403c">' + Math.round(mx * (1 - g / 3)).toLocaleString('id-ID') + '</text>'; }
      labels.forEach(function (l, i) { var cx = p.l + lb * i + lb / 2; seri.forEach(function (sr, j) { var v = sr.nilai[i] || 0, h = (H - p.a - p.b) * v / mx, bx = cx - (seri.length * bw) / 2 + j * bw; s += '<rect x="' + bx + '" y="' + (H - p.b - h) + '" width="' + (bw - 3) + '" height="' + Math.max(h, 0) + '" fill="' + WR[j % 5] + '" stroke="#111" stroke-width="2.5" rx="3"><title>' + esc(l) + ' · ' + esc(sr.nama) + ': ' + v + '</title></rect>'; });
        var t = String(l); s += '<text x="' + cx + '" y="' + (H - p.b + 15) + '" font-size="10.5" font-weight="600" text-anchor="middle" fill="#111" transform="rotate(' + (n > 6 ? -28 : 0) + ' ' + cx + ' ' + (H - p.b + 15) + ')">' + esc(t.length > 14 ? t.slice(0, 13) + '…' : t) + '</text>'; });
      s += '</svg>'; if (seri.length > 1) s += '<div class="legenda">' + seri.map(function (sr, j) { return '<span><i style="background:' + WR[j % 5] + '"></i>' + esc(sr.nama) + '</span>'; }).join('') + '</div>'; return s;
    }
  };

  /* ---------- Berkas, kamera, lokasi ---------- */
  /* Demo sebagai halaman pratinjau (CFG.ARTIFACT): bingkai pratinjau memblokir unduhan, jendela baru & cetak — beri tahu dengan jelas */
  U.demoTerbatas = function (apa) { if (!(window.CFG && CFG.ARTIFACT)) return false; U.toast((apa || 'Fitur ini') + ' tidak tersedia di halaman demo. Setelah aplikasi dipasang, fitur ini berjalan normal.', '', 5000); return true; };
  U.unduh = function (nama, data, mime) { if (U.demoTerbatas('Unduh berkas')) return; var b = data instanceof Blob ? data : new Blob([data], { type: mime || 'text/plain' }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nama; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500); };
  U.unduhDataUrl = function (nama, du) { var m = /^data:([^;]+);base64,(.*)$/.exec(du), bin = atob(m[2]), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); U.unduh(nama, new Blob([u], { type: m[1] })); };
  U.bukaDataUrl = function (du) { if (U.demoTerbatas('Membuka PDF di tab baru')) return; var m = /^data:([^;]+);base64,(.*)$/.exec(du), bin = atob(m[2]), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); window.open(URL.createObjectURL(new Blob([u], { type: m[1] })), '_blank'); };
  U.baca = function (file, o) {                      // File → dataURL; gambar dikompres (lebar maks, kualitas)
    o = o || {}; return new Promise(function (ok, no) {
      if (!file) return ok(''); if (file.size > 8 * 1024 * 1024) return no(API.galat('VALIDATION', 'Berkas terlalu besar (maks. 8 MB).'));
      var fr = new FileReader(); fr.onerror = function () { no(API.galat('VALIDATION', 'Gagal membaca berkas.')); };
      fr.onload = function () { if (!/^image\//.test(file.type) || /gif/.test(file.type)) return ok(fr.result); var im = new Image(); im.onload = function () { var w = Math.min(o.lebar || 1280, im.width), h = Math.round(im.height * w / im.width), c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(im, 0, 0, w, h); ok(c.toDataURL('image/jpeg', o.kualitas || 0.75)); }; im.onerror = function () { no(API.galat('VALIDATION', 'Gambar tidak dapat dibaca.')); }; im.src = fr.result; }; fr.readAsDataURL(file);
    });
  };
  U.lokasi = function (segar) { return new Promise(function (ok, no) { if (!navigator.geolocation) return no(API.galat('GPS', 'Perangkat ini tidak mendukung GPS.')); navigator.geolocation.getCurrentPosition(function (p) { ok({ lat: p.coords.latitude, lng: p.coords.longitude, akurasi: p.coords.accuracy }); }, function (e) { no(API.galat('GPS', e.code === 1 ? 'Izin lokasi ditolak. Aktifkan izin lokasi untuk HRMini di pengaturan browser/perangkat.' : e.code === 3 ? 'GPS terlalu lama merespons. Coba di area terbuka.' : 'Lokasi tidak tersedia.')); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: segar ? 0 : 15000 }); }); };
  U.selfie = function (o) {
    o = o || {}; return new Promise(function (ok, no) {
      var stream = null, v = document.createElement('video'); v.autoplay = true; v.playsInline = true; v.muted = true; v.style.cssText = 'width:100%;border:3px solid #111;border-radius:14px;background:#000;transform:scaleX(-1)';
      var wrap = document.createElement('div'); wrap.appendChild(v); var info = document.createElement('p'); info.className = 'bantuan'; info.textContent = 'Hadapkan wajah ke kamera, lalu tekan Ambil Foto.'; wrap.appendChild(info);
      var m = U.modal({ judul: 'Foto Selfie', lebar: 'sempit', isi: wrap, statis: true, onTutup: function () { stream && stream.getTracks().forEach(function (t) { t.stop(); }); no(API.galat('BATAL', 'Dibatalkan.')); }, tombol: [{ teks: 'Batal' }, { teks: 'Ambil Foto', kelas: 'merah', ikon: 'camera', tutup: false, aksi: function (mm) { if (!v.videoWidth) return false; var w = Math.min(o.lebar || 480, v.videoWidth), h = Math.round(v.videoHeight * w / v.videoWidth), c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(v, 0, 0, w, h); var du = c.toDataURL('image/jpeg', o.kualitas || 0.6); m.el.dataset.sel = '1'; stream.getTracks().forEach(function (t) { t.stop(); }); mm.tutup(true); ok(du); return false; } }] });
      var asli = m.tutup; m.tutup = function (p) { var sel = m.el.dataset.sel; asli.call(m, p); };
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { info.textContent = 'Kamera tidak didukung. Pilih foto dari berkas:'; var f = document.createElement('input'); f.type = 'file'; f.accept = 'image/*'; f.setAttribute('capture', 'user'); f.onchange = function () { U.baca(f.files[0], { lebar: o.lebar || 480, kualitas: o.kualitas || .6 }).then(function (d) { m.el.dataset.sel = '1'; asli.call(m, true); ok(d); }, no); }; wrap.appendChild(f); return; }
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 } }, audio: false }).then(function (s) { stream = s; v.srcObject = s; }, function () { info.innerHTML = '<span class="pesan-salah">Izin kamera ditolak atau kamera tidak tersedia. Izinkan kamera lalu coba lagi.</span>'; if (window.CFG && CFG.DEMO) { info.innerHTML += '<br>Mode demo: pilih foto dari berkas.'; var fd = document.createElement('input'); fd.type = 'file'; fd.accept = 'image/*'; fd.onchange = function () { U.baca(fd.files[0], { lebar: o.lebar || 480, kualitas: o.kualitas || .6 }).then(function (d) { m.el.dataset.sel = '1'; asli.call(m, true); ok(d); }, no); }; wrap.appendChild(fd); } });
    });
  };
  U.salin = function (t) { return (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { U.ok('Disalin.'); }, function () { var a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); U.ok('Disalin.'); } catch (e) { } a.remove(); }); };
  U.sandiTampil = function (judul, sandi, nama) { U.modal({ judul: judul, lebar: 'sempit', isi: '<div class="kotak-peringatan"><b>Catat sekarang.</b> Kata sandi ini hanya ditampilkan sekali dan tidak dapat dilihat lagi.</div><p>Akun: <b>' + esc(nama || '') + '</b></p><div style="display:flex;gap:8px"><input readonly value="' + esc(sandi) + '" style="font-family:monospace;font-size:18px;font-weight:700" onclick="this.select()"><button class="btn" data-salin>' + ik('copy') + 'Salin</button></div><p class="bantuan">Minta karyawan menggantinya setelah masuk (menu Profil).</p>', tombol: [{ teks: 'Sudah saya catat', kelas: 'kuning' }] }).el.querySelector('[data-salin]').onclick = function () { U.salin(sandi); }; };
  window.U = U; window.esc = esc;
})();
