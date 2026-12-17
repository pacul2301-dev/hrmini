/* hal-absensi.js — Modul Absen bersama (dipakai Beranda & Absensi) + halaman Absensi: riwayat, rekap, input manual massal, edit manual, log.
   Jadwal kerja: kartu absen menampilkan jadwal hari ini (termasuk shift malam lintas hari & hari OFF) dan jadwal 7 hari ke depan. */
(function () {
  var H = window.Halaman;
  function hav(a1, o1, a2, o2) { var R = 6371000, r = Math.PI / 180, dA = (a2 - a1) * r, dO = (o2 - o1) * r, x = Math.sin(dA / 2) * Math.sin(dA / 2) + Math.cos(a1 * r) * Math.cos(a2 * r) * Math.sin(dO / 2) * Math.sin(dO / 2); return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x)); }
  function terdekat(lokasi, p) { var b = null; (lokasi || []).forEach(function (l) { var j = hav(p.lat, p.lng, l.lat, l.lng); if (!b || j < b.j) b = { l: l, j: j }; }); return b; }
  function fmtJarak(m) { return m >= 1000 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(m) + ' m'; }
  function posisi(segar) {
    return U.lokasi(segar).catch(function (e) { if (CFG.DEMO && !window.__demoGpsAsli) return API.r('absen.status', {}, { ttl: 60 }).then(function (s) { var l = s.lokasi[0]; return { lat: l.lat + 0.0002, lng: l.lng, akurasi: 10, simulasi: true }; }); throw e; });
  }

  /* Kartu absen: st = hasil absen.status. opsi.kompak untuk bar bawah. Mengembalikan {segarkan, bersih} */
  var Absen = window.Absen = {
    kartu: function (el, st, o) {
      o = o || {}; var timer = null, pos = null, gpsEl;
      function aksiTeks() { var h = st.hari; if (!st.boleh) return null; if (h && (h.status === 'Cuti' || h.status === 'Izin') && !h.jam_masuk) return null; if (!h || !h.jam_masuk) return 'masuk'; if (!h.jam_pulang) return 'pulang'; return 'selesai'; }
      function gambar() {
        var a = aksiTeks(), h = st.hari, tgl = st.tanggal;
        el.innerHTML = '<div class="kartu-absen"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap"><div><div style="font-weight:600">' + esc(U.hari(tgl) + ', ' + U.tgl(tgl, true)) + '</div><div class="jam-besar" data-jam>--:--</div></div><span class="status-gps err" id="gps-chip" role="status">' + ik('map') + 'Mencari lokasi…</span></div>' +
          '<div style="display:flex;align-items:center;gap:8px;margin:10px 0 14px;font-weight:600">' + ik('map') + '<span id="lok-nama">' + esc(st.lokasi.length ? st.lokasi[0].nama : 'Belum ada lokasi') + '</span></div>' +
          (a === 'masuk' || a === 'pulang' ? '<button class="btn-absen" id="b-absen">' + ik(a === 'masuk' ? 'login' : 'logout') + (a === 'masuk' ? 'Absen Masuk' : 'Absen Pulang') + '</button>' : '<div class="kotak-info" style="margin:0;color:#111">' + (a === 'selesai' ? 'Hari ini selesai: masuk <b>' + esc(h.jam_masuk) + '</b>, pulang <b>' + esc(h.jam_pulang) + '</b> · ' + U.pil(h.status) : esc(!st.boleh ? st.alasan : 'Hari ini tercatat ' + h.status + '. Tidak perlu absen.')) + '</div>') +
          (h && h.jam_masuk && !h.jam_pulang ? '<div style="margin-top:10px;font-weight:600">Masuk pukul ' + esc(h.jam_masuk) + ' · ' + U.pil(h.status, h.status === 'Terlambat' ? 'kuning' : 'hijau') + '</div>' : '') + infoJadwal() + mingguHtml() + '</div>';
        gpsEl = el.querySelector('#gps-chip'); var b = el.querySelector('#b-absen'); if (b) b.onclick = function () { kirim(a, b); };
        tik(); if (a === 'masuk' || a === 'pulang') cekGps();
      }
      function infoJadwal() {
        var jd = st.jadwal; if (!jd) return st.shift ? '<div style="margin-top:8px;font-size:12px;opacity:.9">Jadwal ' + esc(st.shift.nama) + ': ' + esc(st.shift.jam_masuk) + '–' + esc(st.shift.jam_pulang) + ' (toleransi ' + st.shift.toleransi_menit + ' mnt)</div>' : '';
        return '<div style="margin-top:10px;font-size:13px;line-height:1.45">' + (jd.shift_malam_kemarin ? '<div style="font-weight:800">🌙 Shift malam ' + esc(U.tgl(st.tanggal, true)) + ' masih berjalan — absen dicatat ke shift ini.</div>' : '') +
          (jd.kerja ? 'Jadwal: <b>' + esc(jd.label) + '</b>' + (st.shift ? ' · toleransi ' + st.shift.toleransi_menit + ' mnt' : '') : '<b>Hari ini ' + esc(jd.label) + '</b> — tidak terjadwal. Absen tetap tercatat sebagai di luar jadwal.') +
          (jd.pola ? '<div style="opacity:.9">' + esc(jd.pola) + (jd.grup ? ' · Grup ' + esc(jd.grup) : '') + '</div>' : '') + '</div>';
      }
      function mingguHtml() {
        if (!st.jadwal_minggu || o.kompak) return '';
        return '<div style="margin-top:12px"><div style="font-size:11px;font-weight:800;text-transform:uppercase;margin-bottom:4px">Jadwal 7 hari</div><div class="jadwal-hari">' + st.jadwal_minggu.map(function (x, i) { var c = !x.kerja ? 'off' : (x.lintas || /malam/i.test(x.label) ? 'malam' : 'pagi'); return '<div class="hr ' + c + (i === 0 ? ' ini' : '') + '" title="' + esc(U.tgl(x.tanggal) + ': ' + (x.kerja ? x.label + ' ' + x.jam : x.label)) + '">' + esc(U.hari(x.tanggal).slice(0, 3)) + '<small>' + esc(x.kerja ? x.jam : x.label) + '</small></div>'; }).join('') + '</div></div>';
      }
      function tik() { var d = new Date(Date.now() + 7 * 3600e3), s = ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2); U.qa('[data-jam]', el).forEach(function (x) { x.textContent = s; }); }
      function cekGps() {
        if (st.lokasi_wajib === false) { gpsEl.className = 'status-gps'; gpsEl.innerHTML = ik('map') + 'Bebas lokasi'; gpsEl.title = 'Admin HR mengizinkan Anda absen dari mana saja.'; var nb = el.querySelector('#lok-nama'); if (nb) nb.textContent = 'Absen dari lokasi mana pun'; return; }
        posisi().then(function (p) { pos = p; pos.t = Date.now(); var t = terdekat(st.lokasi, p); if (!t) { gpsEl.className = 'status-gps err'; gpsEl.innerHTML = ik('alert') + 'Tidak ada lokasi aktif'; return; } var dalam = t.j <= t.l.radius; gpsEl.className = 'status-gps' + (dalam ? '' : ' luar'); gpsEl.innerHTML = '<span class="dot" style="background:#111;width:8px;height:8px;border-radius:50%"></span>' + (dalam ? 'Dalam radius' : 'Di luar radius · ' + fmtJarak(t.j)); var n = el.querySelector('#lok-nama'); if (n) n.textContent = t.l.nama + (dalam ? ' · ' + fmtJarak(t.j) : '') + (p.simulasi ? ' (simulasi demo)' : ''); }, function (e) { gpsEl.className = 'status-gps err'; gpsEl.innerHTML = ik('alert') + 'GPS belum aktif'; gpsEl.title = e.message; var n = el.querySelector('#lok-nama'); if (n) n.innerHTML = '<span style="font-size:12px">' + esc(e.message) + '</span> <button class="btn kecil" id="b-gps">Coba lagi</button>'; var bg = el.querySelector('#b-gps'); if (bg) bg.onclick = cekGps; });
      }
      /* Kunci idempoten per ketukan: bila jaringan putus setelah server mencatat, ketukan ulang memakai kunci yang sama
         sehingga tidak tercatat dua kali (mis. masuk & pulang di menit yang sama). Kunci dibuang setelah berhasil/ditolak tegas. */
      var kunci = {};
      function kunciBaru() { var a = new Uint8Array(12); (window.crypto || window.msCrypto).getRandomValues(a); return 'k' + Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
      function perluSelfie(t) { var m = st.foto || 'ikut'; if (m === 'wajib') return true; if (m === 'bebas') return false; return !!(t && t.l.wajib_selfie && (st.lokasi_wajib === false || t.j <= t.l.radius)); }
      /* Posisi selalu diambil segar saat tombol ditekan (orang bisa sudah berpindah sejak kartu dibuka) */
      function ambilPosisi() { return posisi(true).then(function (p) { pos = p; pos.t = Date.now(); return p; }).catch(function (e) { if (st.lokasi_wajib === false) return null; throw e; }); }
      function kirim(a, btn) {
        if (btn.disabled) return; btn.disabled = true; btn.classList.add('memuat');
        var aksi = a === 'masuk' ? 'absen.masuk' : 'absen.pulang', foto = '', p0 = null;
        if (!kunci[a]) kunci[a] = kunciBaru();
        function kirimKe(extra) { var d = Object.assign({ idem: kunci[a], selfie: foto }, p0 ? { lat: p0.lat, lng: p0.lng } : {}, extra || {}); return API.w(aksi, d, {}); }
        ambilPosisi().then(function (p) {
          p0 = p; var t = p ? terdekat(st.lokasi, p) : null;
          return (perluSelfie(t) ? U.selfie({ lebar: t ? t.l.lebar : 480, kualitas: t ? t.l.kualitas : 0.7 }) : Promise.resolve('')).then(function (f) { foto = f; return kirimKe(); });
        }).catch(function (e) {
          if (!e || e.code !== 'PULANG_TERLALU_CEPAT') throw e;
          var f = e.fields || {};
          return U.tanyaForm({ judul: 'Absen pulang lebih awal?', lebar: 'sempit',
            atas: '<div class="kotak-info" style="margin:0 0 10px">Anda baru masuk pukul <b>' + esc(f.jam_masuk || '-') + '</b> (' + (f.menit || 0) + ' menit lalu). Absen pulang minimal ' + (f.jeda || 30) + ' menit setelah masuk agar tidak tercatat dobel karena sinyal/aplikasi bermasalah.</div>',
            fields: [{ k: 'alasan', l: 'Alasan pulang lebih awal', t: 'textarea', wj: true, p: true, baris: 3, ph: 'mis. sakit, ada keperluan keluarga, diminta atasan' }],
            simpan: function (v) { if (String(v.alasan || '').trim().length < 5) return Promise.reject(API.galat('VALIDATION', 'Alasan minimal 5 karakter.', { alasan: 'Minimal 5 karakter.' })); kunci[a] = kunciBaru(); return kirimKe({ paksa: true, alasan: v.alasan }); }
          }).then(function (r) { if (!r) throw API.galat('BATAL', ''); return r; });
        }).then(function (r) {
          delete kunci[a];
          U.ok((a === 'masuk' ? 'Absen masuk ' : 'Absen pulang ') + r.jam + ' · ' + r.lokasi + (r.status && r.status !== 'Hadir' ? ' (' + r.status + ')' : '') + (r.tanggal && r.tanggal !== U.hariIni() ? ' · shift ' + U.tgl(r.tanggal, true) : '') + (r.ulang ? ' · sudah tercatat sebelumnya' : ''));
          return refresh();
        }).catch(function (e) {
          if (!e || (e.code !== 'NETWORK' && e.code !== 'SERVER_BUSY')) delete kunci[a];      // jaringan putus: kunci dipertahankan untuk ketukan ulang
          if (e && e.code === 'DI_LUAR_RADIUS') pos = null;
          if (e && e.code === 'BATAL') { } else if (e && e.code === 'DI_LUAR_RADIUS') U.modal({ judul: 'Di luar jangkauan', lebar: 'sempit', isi: '<div class="kotak-galat">' + ik('map') + '<span>' + esc(e.message) + '</span></div><p class="redup">Pindah ke area kantor lalu coba lagi. Pastikan GPS akurasi tinggi aktif.</p>', tombol: [{ teks: 'Mengerti', kelas: 'kuning' }] });
          else if (e && (e.code === 'SUDAH_ABSEN' || e.code === 'BELUM_MASUK')) { U.err(e); return refresh(); }
          else if (e && e.code === 'NETWORK') U.err({ message: 'Sinyal terputus. Ketuk lagi — absen tidak akan tercatat dua kali.' }); else U.err(e);
        }).then(function () { if (document.body.contains(btn)) { btn.disabled = false; btn.classList.remove('memuat'); } });
      }
      function refresh() { return API.r('absen.status', {}, { segar: true, ttl: 0 }).then(function (s) { st = s; gambar(); o.sesudah && o.sesudah(s); }); }
      gambar(); timer = setInterval(tik, 5000); return { bersih: function () { clearInterval(timer); }, segarkan: refresh, tik: tik };
    }
  };

  /* ---------- Halaman Absensi ---------- */
  var STATUS = ['Hadir', 'Terlambat', 'Izin', 'Sakit', 'Cuti', 'Alpa', 'Tugas'];
  H.absensi = {
    sub: function (A) { var admin = A.admin(), lihat = admin || A.adaPeran('approver'); return [['saya', 'Absen Saya'], lihat ? ['riwayat', admin ? 'Semua Riwayat' : 'Riwayat Tim'] : null, lihat ? ['rekap', 'Rekap Bulanan'] : null, admin ? ['manual', 'Input Manual'] : null, ['libur', 'Hari Libur'], admin ? ['log', 'Log Edit'] : null]; },
    prefetch: function (me, tab) { var d = U.hariIni(); if (tab === 'libur') return [['libur.list', { tahun: d.slice(0, 4) }]]; return tab && tab !== 'saya' ? [] : [['absen.status', {}], ['absen.riwayat', { dari: d.slice(0, 7) + '-01', sampai: d }]]; },
    render: function (ctx) {
      var el = ctx.el, admin = Aplikasi.admin(), apr = Aplikasi.adaPeran('approver'), pkl = Aplikasi.adaPeran('pkl'), lihatSemua = admin || apr, tab = ctx.tab || 'saya', tbl, bersihKartu = null, per = U.hariIni().slice(0, 7);
      el.innerHTML = '<div class="judul-hal"><h1>Absensi</h1>' + ctx.subJudul + '</div><div id="isi"></div>';
      var isi = U.q('#isi', el);
      var off = API.on('ubah', function () { if (document.contains(el) && tab === 'saya') gambar(); }); ctx.bersih(off); ctx.bersih(function () { bersihKartu && bersihKartu.bersih(); });
      function gambar() { bersihKartu && bersihKartu.bersih(); bersihKartu = null; (({ saya: saya, riwayat: riwayat, rekap: rekap, manual: manual, libur: libur, log: log })[tab] || saya)(); }

      /* ---- Hari libur nasional & cuti bersama (semua pengguna melihat; Admin HR mengelola) ---- */
      var thLibur = U.hariIni().slice(0, 4);
      function libur() {
        isi.innerHTML = U.skel(6);
        API.swr('libur.list', { tahun: thLibur }, function (d) {
          if (!document.contains(isi) || tab !== 'libur') return;
          var th = d.tahun, pilTh = d.tahun_ada.concat([String(+U.hariIni().slice(0, 4) + 1)]).filter(function (v, i, a) { return a.indexOf(v) === i; }).sort();
          var aktif = d.daftar.filter(function (r) { return r.diliburkan; }).length, warna = { 'Libur Nasional': 'merah', 'Cuti Bersama': 'kuning', 'Libur Perusahaan': 'biru' };
          isi.innerHTML = '<div class="kartu" style="margin-bottom:16px"><div class="filter-bar" style="padding:0;align-items:flex-end"><div><label class="fl" for="lb-th">Tahun</label><select id="lb-th">' + pilTh.map(function (y) { return '<option' + (y === th ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select></div><div style="flex:1"></div>' +
            (admin ? (d.resmi_belum ? '<button class="btn kuning" id="lb-impor">' + ik('download') + 'Impor daftar resmi ' + th + ' (' + d.resmi_belum + ')</button>' : '') + '<button class="btn merah" id="lb-tambah">' + ik('plus') + 'Tambah Libur</button>' : '') + '</div>' +
            '<div class="ringkas-libur" style="margin-top:12px">' + U.pil('Libur nasional ' + d.ringkas.nasional, 'merah') + U.pil('Cuti bersama ' + d.ringkas.cuti_bersama, 'kuning') + U.pil('Libur perusahaan ' + d.ringkas.perusahaan, 'biru') + U.pil('Diliburkan ' + aktif + ' hari', 'hijau') + '</div>' +
            '<p class="bantuan" style="margin:0">Tanggal yang <b>diliburkan</b> tidak dihitung sebagai hari kerja: tidak memotong saldo cuti, tidak ditandai alpa, dan jadwal kerja otomatis libur. Cuti bersama tidak mengurangi hak cuti tahunan (UU No. 27 Tahun 2026, Pasal 118 ayat (6)); bila perusahaan tetap beroperasi, matikan "Diliburkan" pada tanggal tersebut.' + (d.resmi_belum && !admin ? ' Admin HR belum memasukkan seluruh daftar resmi tahun ini.' : '') + '</p></div><div id="lb-tbl"></div>';
          U.tabel({ el: U.q('#lb-tbl', isi), judul: 'Hari Libur ' + th, satuan: 'tanggal', baris: d.daftar, kunci: 'id_libur', ukuran: 40, tanpaHalaman: true, cari: ['nama', 'tanggal'], cariPh: 'Cari nama libur…',
            filter: [{ k: 'jenis', l: 'Semua jenis', opsi: d.jenis }], kosongJudul: 'Belum ada hari libur ' + th, kosongTeks: admin ? (d.resmi_belum ? 'Tekan "Impor daftar resmi" untuk memasukkan SKB 3 Menteri.' : 'Tambahkan libur secara manual.') : 'Admin HR belum memasukkan daftar libur.',
            kolom: [{ k: 'tanggal', l: 'Tanggal', fn: function (r) { return '<b>' + esc(U.tgl(r.tanggal, true)) + '</b><div class="libur-hari">' + esc(r.hari || U.hari(r.tanggal)) + '</div>'; } },
              { k: 'nama', l: 'Keterangan', nama: true, fn: function (r) { return esc(r.nama) + (r.keterangan ? '<div class="redup kecil">' + esc(r.keterangan) + '</div>' : ''); } },
              { k: 'jenis', l: 'Jenis', fn: function (r) { return U.pil(r.jenis, warna[r.jenis] || ''); } },
              { k: 'diliburkan', l: 'Diliburkan', fn: function (r) { return admin ? '<label class="saklar" title="Diliburkan"><input type="checkbox" role="switch" data-lb-on="' + esc(r.id_libur) + '"' + (r.diliburkan ? ' checked' : '') + ' aria-label="Diliburkan ' + esc(r.nama) + '"><span></span></label>' : (r.diliburkan ? U.pil('Libur', 'hijau') : U.pil('Tetap masuk', 'abu')); } }]
              .concat(admin ? [{ k: 'x', l: '', aksi: true, fn: function (r) { return '<button class="ikon-btn" style="width:34px;height:34px" data-lb-ubah="' + esc(r.id_libur) + '" aria-label="Ubah">' + ik('edit') + '</button> <button class="ikon-btn" style="width:34px;height:34px" data-lb-hapus="' + esc(r.id_libur) + '" aria-label="Hapus">' + ik('trash') + '</button>'; } }] : []),
            sesudahGambar: function (root) { U.qa('tr[data-i]', root).forEach(function (tr) { var r = d.daftar[+tr.dataset.i]; if (r && !r.diliburkan) tr.classList.add('libur-mati'); }); } });
          U.q('#lb-th', isi).onchange = function () { thLibur = this.value; libur(); };
          if (!admin) return;
          var cari = function (id) { return d.daftar.filter(function (r) { return r.id_libur === id; })[0]; };
          var bi = U.q('#lb-impor', isi); if (bi) bi.onclick = function () { bi.disabled = true; API.w('libur.impor', { tahun: th }).then(function (h) { U.ok(h.ditambah + ' tanggal resmi ditambahkan' + (h.dilewati ? ', ' + h.dilewati + ' sudah ada.' : '.')); libur(); }, U.err).then(function () { bi.disabled = false; }); };
          U.q('#lb-tambah', isi).onclick = function () { formLibur(null, th); };
          isi.onchange = function (e) { var c = e.target.closest('[data-lb-on]'); if (!c) return; var r = cari(c.dataset.lbOn); c.disabled = true; API.w('libur.simpan', Object.assign({}, r, { diliburkan: c.checked })).then(function () { U.ok(r.nama + (c.checked ? ' diliburkan.' : ' — karyawan tetap masuk.')); libur(); }, function (e2) { c.checked = !c.checked; U.err(e2); }).then(function () { c.disabled = false; }); };
          isi.onclick = function (e) { var u = e.target.closest('[data-lb-ubah]'), h = e.target.closest('[data-lb-hapus]'); if (u) formLibur(cari(u.dataset.lbUbah), th); if (h) { var r = cari(h.dataset.lbHapus); U.konfirmasi({ judul: 'Hapus hari libur?', pesan: U.tgl(r.tanggal, true) + ' — ' + r.nama, ya: 'Hapus' }).then(function (y) { if (y) API.w('libur.hapus', { id: r.id_libur }).then(function () { U.ok('Dihapus.'); libur(); }, U.err); }); } };
        }).catch(function (e) { isi.innerHTML = '<div class="kotak-galat">' + ik('alert') + '<span>' + esc(e.message) + '</span></div>'; });
      }
      function formLibur(r, th) {
        U.dialogForm({ judul: r ? 'Ubah Hari Libur' : 'Tambah Hari Libur', lebar: 'sempit', nilai: r || { tanggal: th === U.hariIni().slice(0, 4) ? U.hariIni() : th + '-01-01', jenis: 'Libur Perusahaan', diliburkan: true },
          fields: [{ k: 'tanggal', l: 'Tanggal', t: 'date', wj: true }, { k: 'jenis', l: 'Jenis', t: 'select', opsi: ['Libur Nasional', 'Cuti Bersama', 'Libur Perusahaan'], kosong: false, wj: true }, { k: 'nama', l: 'Nama libur', p: true, wj: true, ph: 'mis. Ulang Tahun Perusahaan' }, { k: 'keterangan', l: 'Keterangan', p: true }, { k: 'diliburkan', l: 'Diliburkan (bukan hari kerja)', t: 'checkbox', p: true }],
          simpan: function (v) { if (r) v.id_libur = r.id_libur; return API.w('libur.simpan', v).then(function () { U.ok('Hari libur disimpan.'); if (String(v.tanggal).slice(0, 4) !== thLibur) thLibur = String(v.tanggal).slice(0, 4); libur(); }); } });
      }

      function saya() {
        isi.innerHTML = '<div class="grid g2" style="align-items:start"><div id="kartu-absen">' + U.skel(4, 24) + '</div><div class="kartu"><div class="kepala"><h3>Riwayat Bulan Ini</h3></div><div id="rw-saya">' + U.skel(5) + '</div></div></div>';
        API.swr('absen.status', {}, function (st) { var c = U.q('#kartu-absen', el); if (!c) return; if (bersihKartu) bersihKartu.bersih(); bersihKartu = Absen.kartu(c, st, { sesudah: muatRiwayat }); });
        muatRiwayat();
      }
      function muatRiwayat() { var d = U.hariIni(); API.swr('absen.riwayat', { dari: d.slice(0, 7) + '-01', sampai: d }, function (r) { var c = U.q('#rw-saya', el); if (!c) return; var tot = r.ringkas; c.innerHTML = '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">' + STATUS.filter(function (s) { return tot[s]; }).map(function (s) { return U.pil(s + ' ' + tot[s]); }).join('') + '</div>' + (r.baris.length ? '<div class="scroll-x"><table class="tbl"><thead><tr><th>Tanggal</th><th>Masuk</th><th>Pulang</th><th>Status</th></tr></thead><tbody>' + r.baris.map(function (b) { return '<tr><td>' + esc(U.hari(b.tanggal).slice(0, 3) + ', ' + U.tgl(b.tanggal, true)) + '</td><td>' + esc(b.jam_masuk || '–') + '</td><td>' + esc(b.jam_pulang || '–') + '</td><td>' + U.pil(b.status) + '</td></tr>'; }).join('') + '</tbody></table></div>' : U.kosong('Belum ada catatan bulan ini', '', 'clock')); }); }

      function riwayat() {
        var dari = per + '-01', sampai = U.hariIni();
        isi.innerHTML = '<div class="kartu" style="margin-bottom:16px"><div class="filter-bar" style="padding:0"><div><label class="fl">Dari</label><input type="date" id="r-dari" value="' + dari + '"></div><div><label class="fl">Sampai</label><input type="date" id="r-sampai" value="' + sampai + '"></div><div style="flex:1"></div><button class="btn kuning" id="r-ok">' + ik('filter') + 'Terapkan</button>' + (admin ? '<button class="btn" id="r-tambah">' + ik('plus') + 'Catatan Manual</button>' : '') + '<button class="btn" id="r-xls">' + ik('download') + 'Ekspor</button></div></div><div id="r-isi">' + U.skel(5) + '</div>';
        function muat() { var p = { dari: U.q('#r-dari', el).value, sampai: U.q('#r-sampai', el).value, lingkup: 'tim' }; API.swr('absen.riwayat', p, function (r) { var c = U.q('#r-isi', el); if (!c) return; var deps = [], lok = []; r.baris.forEach(function (b) { if (b.departemen && deps.indexOf(b.departemen) < 0) deps.push(b.departemen); if (b.lokasi_nama && lok.indexOf(b.lokasi_nama) < 0) lok.push(b.lokasi_nama); });
            tbl = U.tabel({ el: c, judul: 'Riwayat Absensi', satuan: 'catatan', baris: r.baris, kunci: 'id_absen', ukuran: 15, cari: ['nama'], cariPh: 'Cari nama…', filter: [{ k: 'status', l: 'Semua status', opsi: STATUS }, { k: 'departemen', l: 'Departemen', opsi: deps }, { k: 'lokasi_nama', l: 'Lokasi', opsi: lok }], urut: { k: 'tanggal', d: -1 },
              kolom: [{ k: 'tanggal', l: 'Tanggal', fn: function (b) { return esc(U.hari(b.tanggal).slice(0, 3) + ', ' + U.tgl(b.tanggal, true)); } }, { k: 'nama', l: 'Nama', nama: true, fn: function (b) { return '<div class="sel-orang">' + U.avatar(b.nama) + '<div><div class="nm">' + esc(b.nama) + '</div><div class="id">' + esc(b.departemen) + '</div></div></div>'; } }, { k: 'jam_masuk', l: 'Masuk', fn: function (b) { return esc(b.jam_masuk || '–'); } }, { k: 'jam_pulang', l: 'Pulang', fn: function (b) { return esc(b.jam_pulang || '–'); } }, { k: 'lokasi_nama', l: 'Lokasi', fn: function (b) { return esc(b.lokasi_nama || '–'); } }, { k: 'status', l: 'Status', fn: function (b) { return U.pil(b.status) + (b.sumber === 'Manual' ? ' <span class="pil abu" title="Diedit manual">manual</span>' : ''); } }]
                .concat(admin ? [{ k: 'x', l: '', aksi: true, fn: function (b) { return (b.selfie ? '<button class="ikon-btn" style="width:34px;height:34px" data-selfie="' + b.id_absen + '" aria-label="Lihat selfie">' + ik('camera') + '</button> ' : '') + '<button class="ikon-btn" style="width:34px;height:34px" data-edit="' + b.id_absen + '" aria-label="Edit manual">' + ik('edit') + '</button>'; } }] : []) });
            c.onclick = function (e) { var ed = e.target.closest('[data-edit]'), sf = e.target.closest('[data-selfie]'); if (ed) editManual(tbl.ambil().filter(function (b) { return b.id_absen === ed.dataset.edit; })[0], muat); if (sf) API.r('absen.selfie', { id: sf.dataset.selfie }).then(function (d) { U.modal({ judul: 'Selfie Absen', lebar: 'sempit', isi: d.data ? '<img alt="Selfie" style="width:100%;border:3px solid #111;border-radius:12px" src="' + d.data + '">' : '<p>Foto sudah dihapus sesuai kebijakan retensi.</p>' }); }); }; }); }
        U.q('#r-ok', el).onclick = muat; muat(); var tb = U.q('#r-tambah', el); if (tb) tb.onclick = function () { editManual(null, muat); };
        U.q('#r-xls', el).onclick = function () { if (!tbl) return; var rows = tbl.tersaring(); U.unduh('absensi-' + U.q('#r-dari', el).value + '_' + U.q('#r-sampai', el).value + '.xlsx', Office.xlsx.buat([{ nama: 'Absensi', kolom: ['Tanggal', 'Nama', 'Departemen', 'Masuk', 'Pulang', 'Lokasi', 'Status', 'Sumber'], baris: rows.map(function (b) { return [b.tanggal, b.nama, b.departemen, b.jam_masuk, b.jam_pulang, b.lokasi_nama, b.status, b.sumber]; }) }])); };
      }
      function rekap() {
        isi.innerHTML = '<div class="kartu" style="margin-bottom:16px"><div class="filter-bar" style="padding:0"><div><label class="fl">Periode</label><input type="month" id="p-per" value="' + per + '"></div><div style="flex:1"></div>' + (admin ? '<button class="btn" id="p-alpa">' + ik('alert') + 'Tandai Alpa Otomatis</button>' : '') + '<button class="btn" id="p-xls">' + ik('download') + 'Ekspor Excel</button></div></div><div id="p-isi">' + U.skel(5) + '</div>'; var data = null;
        function muat() { per = U.q('#p-per', el).value || per; API.swr('absen.rekap', { periode: per, lingkup: 'tim' }, function (r) { data = r; var c = U.q('#p-isi', el); if (!c) return; var mx = Math.max.apply(null, r.per_lokasi.map(function (x) { return x.jumlah; }).concat([1]));
            c.innerHTML = '<div class="grid g-dash"><div id="p-tbl"></div><div class="kartu"><h3>Per Lokasi</h3>' + (r.per_lokasi.length ? r.per_lokasi.map(function (x) { return '<div style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;font-weight:700;font-size:13px"><span>' + esc(x.lokasi) + '</span><span>' + x.jumlah + '</span></div><div class="bar biru"><i style="width:' + Math.round(x.jumlah / mx * 100) + '%"></i></div></div>'; }).join('') : '<p class="redup">Belum ada data.</p>') + '</div></div>';
            U.tabel({ el: U.q('#p-tbl', c), judul: 'Rekap ' + U.periodeLabel(per), satuan: 'orang', baris: r.baris, kunci: 'id', ukuran: 12, cari: ['nama'], cariPh: 'Cari nama…', urut: { k: 'nama', d: 1 }, kolom: [{ k: 'nama', l: 'Nama', nama: true, fn: function (b) { return '<div class="sel-orang">' + U.avatar(b.nama) + '<div><div class="nm">' + esc(b.nama) + '</div><div class="id">' + esc(b.departemen) + '</div></div></div>'; } }].concat(['Hadir', 'Terlambat', 'Izin', 'Sakit', 'Cuti', 'Tugas', 'Alpa'].map(function (s) { return { k: s, l: s, cls: 'angka', fn: function (b) { return b[s] ? (s === 'Alpa' ? '<b style="color:var(--merah)">' + b[s] + '</b>' : b[s]) : '–'; } }; })).concat([{ k: 'persen', l: 'Kehadiran', cls: 'angka', fn: function (b) { return '<b>' + b.persen + '%</b>'; } }]) }); }); }
        U.q('#p-per', el).onchange = muat; muat(); var pa = U.q('#p-alpa', el); if (pa) pa.onclick = function () { var hi = U.hariIni(); U.konfirmasi({ judul: 'Tandai Alpa', pesan: 'Tandai Alpa untuk karyawan yang tidak punya catatan pada hari kerja ' + per + '-01 s.d. kemarin? Aksi ini aman dijalankan ulang.', ya: 'Tandai' }).then(function (y) { if (!y) return; var sd = U.tambahHari(hi, -1) < per + '-01' ? per + '-01' : (U.tambahHari(hi, -1) > per + '-31' ? per + '-28' : U.tambahHari(hi, -1)); API.w('absen.tandai_alpa', { dari: per + '-01', sampai: sd }).then(function (r) { U.ok(r.ditandai + ' catatan alpa ditambahkan.'); muat(); }, U.err); }); };
        U.q('#p-xls', el).onclick = function () { if (!data) return; U.unduh('rekap-absensi-' + per + '.xlsx', Office.xlsx.buat([{ nama: 'Rekap ' + per, kolom: ['Nama', 'Departemen', 'Hadir', 'Terlambat', 'Izin', 'Sakit', 'Cuti', 'Tugas', 'Alpa', 'Kehadiran %'], baris: data.baris.map(function (b) { return [b.nama, b.departemen, b.Hadir, b.Terlambat, b.Izin, b.Sakit || 0, b.Cuti, b.Tugas, b.Alpa, b.persen]; }) }])); };
      }
      /* ---- Input manual kehadiran massal (Admin HR & akses darurat): satu tanggal, banyak orang, satu alasan ---- */
      function manual() {
        var tgl = ctx.q.tanggal || U.hariIni(), data = null, asal = {};
        isi.innerHTML = '<div class="kartu" style="margin-bottom:16px"><div class="filter-bar" style="padding:0"><div><label class="fl" for="mn-tgl">Tanggal</label><input type="date" id="mn-tgl" max="' + U.hariIni() + '" value="' + tgl + '"></div><div style="flex:1 1 200px"><label class="fl" for="mn-q">Cari</label><input type="search" id="mn-q" placeholder="Nama / departemen…"></div><div><label class="fl" for="mn-dep">Departemen</label><select id="mn-dep"><option value="">Semua</option></select></div><label class="cek" style="align-self:flex-end;margin-bottom:10px"><input type="checkbox" id="mn-jdw" checked> Hanya yang terjadwal</label></div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn kecil" id="mn-hadir" style="white-space:normal;height:auto;min-height:36px;text-align:left" title="Isi Hadir sesuai jadwal untuk baris yang masih kosong">' + ik('check') + 'Isi “Hadir” sesuai jadwal</button><button class="btn kecil" id="mn-reset">' + ik('undo') + 'Batalkan perubahan</button></div></div><div id="mn-isi">' + U.skel(6) + '</div>' +
          '<div class="kartu" style="margin-top:16px"><div class="fg"><label class="fl" for="mn-alasan">Alasan input manual <span class="wj">*</span></label><textarea id="mn-alasan" rows="2" placeholder="Contoh: Rekap absen kertas karena mesin/HP bermasalah"></textarea><div class="pesan-salah" id="mn-alasan-e"></div><div class="bantuan">Semua perubahan nilai lama → baru dicatat di Log Edit Absensi beserta alasan ini.</div></div><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><button class="btn merah" id="mn-simpan">' + ik('check') + 'Simpan Kehadiran</button><span class="redup" id="mn-hitung">Belum ada perubahan.</span></div></div>';
        var box = U.q('#mn-isi', isi);
        function kunci(b) { return b.tipe_subjek + '|' + b.id_subjek; }
        function sidik(b) { return JSON.stringify([b.status, b.jam_masuk, b.jam_pulang, b.catatan]); }
        function muat() { tgl = U.q('#mn-tgl', isi).value || U.hariIni(); box.innerHTML = U.skel(6); API.r('absen.massal_data', { tanggal: tgl }, { ttl: 0 }).then(function (d) { data = d; asal = {}; d.baris.forEach(function (b) { asal[kunci(b)] = sidik(b); }); var deps = d.baris.map(function (b) { return b.departemen; }).filter(function (v, i, a) { return v && a.indexOf(v) === i; }); var sd = U.q('#mn-dep', isi), cur = sd.value; sd.innerHTML = '<option value="">Semua</option>' + deps.map(function (x) { return '<option' + (x === cur ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join(''); gambarT(); }, function (e) { box.innerHTML = '<div class="kotak-galat">' + esc(e.message) + '</div>'; }); }
        function tampak() { var q = U.q('#mn-q', isi).value.trim().toLowerCase(), dep = U.q('#mn-dep', isi).value, jd = U.q('#mn-jdw', isi).checked; return data.baris.filter(function (b) { return (!q || (b.nama + ' ' + b.departemen).toLowerCase().indexOf(q) >= 0) && (!dep || b.departemen === dep) && (!jd || b.kerja || b.status); }); }
        function berubah() { return data ? data.baris.filter(function (b) { return asal[kunci(b)] !== sidik(b); }) : []; }
        function hitung() { var n = berubah().length; U.q('#mn-hitung', isi).textContent = n ? n + ' baris diubah — belum disimpan.' : 'Belum ada perubahan.'; }
        function gambarT() {
          var rows = tampak();
          box.innerHTML = '<div class="tabel-bungkus"><div class="tabel-kepala"><h3>Kehadiran ' + esc(U.hari(tgl) + ', ' + U.tgl(tgl)) + '</h3><span class="pil">' + rows.length + ' orang</span></div>' + (rows.length ? '<div class="scroll-x"><table class="tbl responsif massal-tbl" aria-label="Input kehadiran manual"><thead><tr><th>Nama</th><th>Jadwal</th><th>Status</th><th>Masuk</th><th>Pulang</th><th>Catatan</th></tr></thead><tbody>' +
            rows.map(function (b) { var k = kunci(b), ub = asal[k] !== sidik(b); return '<tr data-k="' + esc(k) + '" class="' + (ub ? 'ubah' : '') + '"><td class="nama-sel"><div class="sel-orang">' + U.avatar(b.nama) + '<div><div class="nm">' + esc(b.nama) + (b.tipe_subjek === 'PKL' ? ' <span class="pil abu">PKL</span>' : '') + '</div><div class="id">' + esc(b.departemen) + (b.sumber ? ' · ' + esc(b.sumber) : '') + '</div></div></div></td><td data-l="Jadwal"><span class="kecil">' + esc(b.jadwal) + '</span>' + (b.pola ? '<div class="redup kecil">' + esc(b.pola) + '</div>' : '') + '</td>' +
              '<td data-l="Status"><select data-f="status" aria-label="Status ' + esc(b.nama) + '"><option value="">— kosong —</option>' + data.status.map(function (x) { return '<option' + (x === b.status ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></td><td data-l="Masuk"><input type="time" data-f="jam_masuk" value="' + esc(b.jam_masuk) + '" aria-label="Jam masuk ' + esc(b.nama) + '"></td><td data-l="Pulang"><input type="time" data-f="jam_pulang" value="' + esc(b.jam_pulang) + '" aria-label="Jam pulang ' + esc(b.nama) + '"></td><td data-l="Catatan"><input data-f="catatan" value="' + esc(b.catatan) + '" maxlength="200" aria-label="Catatan ' + esc(b.nama) + '"></td></tr>'; }).join('') + '</tbody></table></div>' : U.kosong('Tidak ada orang pada filter ini', '', 'users')) + '</div>';
          hitung();
        }
        box.onchange = function (e) { var f = e.target.dataset.f, tr = e.target.closest('tr[data-k]'); if (!f || !tr) return; var b = data.baris.filter(function (x) { return kunci(x) === tr.dataset.k; })[0]; b[f] = e.target.value; if (f === 'status' && /^(Izin|Sakit|Cuti|Alpa)$/.test(b.status)) { b.jam_masuk = ''; b.jam_pulang = ''; U.qa('input[type=time]', tr).forEach(function (i) { i.value = ''; }); } tr.classList.toggle('ubah', asal[tr.dataset.k] !== sidik(b)); hitung(); };
        U.q('#mn-tgl', isi).onchange = function () { if (berubah().length) U.toast('Perubahan tanggal sebelumnya dibuang.'); muat(); };
        ['#mn-q', '#mn-dep', '#mn-jdw'].forEach(function (sel) { U.q(sel, isi).addEventListener(sel === '#mn-q' ? 'input' : 'change', U.debounce(function () { if (data) gambarT(); }, 120)); });
        U.q('#mn-hadir', isi).onclick = function () { if (!data) return; var n = 0; tampak().forEach(function (b) { if (!b.status && b.kerja) { b.status = 'Hadir'; b.jam_masuk = b.jam_mulai; b.jam_pulang = b.jam_selesai; n++; } }); gambarT(); U.toast(n ? n + ' orang diisi Hadir sesuai jadwal. Periksa lalu simpan.' : 'Tidak ada baris kosong yang terjadwal.'); };
        U.q('#mn-reset', isi).onclick = function () { muat(); };
        U.q('#mn-simpan', isi).onclick = function () {
          var b = this, ubah = berubah().filter(function (x) { return x.status; }), al = U.q('#mn-alasan', isi).value.trim(), e = U.q('#mn-alasan-e', isi); e.textContent = '';
          if (!ubah.length) return U.toast('Belum ada perubahan berstatus untuk disimpan.'); if (al.length < 5) { e.textContent = 'Alasan wajib diisi (min. 5 karakter).'; U.q('#mn-alasan', isi).focus(); return; }
          b.classList.add('memuat'); b.disabled = true;
          API.w('absen.input_massal', { tanggal: tgl, alasan: al, baris: ubah.map(function (x) { return { tipe_subjek: x.tipe_subjek, id_subjek: x.id_subjek, status: x.status, jam_masuk: x.jam_masuk, jam_pulang: x.jam_pulang, catatan: x.catatan }; }) }, { sesudah: false })
            .then(function (r) { U.ok(r.dibuat + ' dibuat, ' + r.diubah + ' diubah' + (r.dilewati ? ', ' + r.dilewati + ' tanpa perubahan' : '') + '.'); U.q('#mn-alasan', isi).value = ''; muat(); }, U.err).then(function () { b.classList.remove('memuat'); b.disabled = false; });
        };
        muat();
      }
      function log() { isi.innerHTML = '<div id="l-isi">' + U.skel(5) + '</div>'; API.swr('absen.log', {}, function (l) { var c = U.q('#l-isi', el); if (!c) return; U.tabel({ el: c, judul: 'Log Edit Absensi', satuan: 'perubahan', baris: l, kunci: 'id_log', ukuran: 12, cari: ['nama', 'alasan', 'diedit_oleh'], kosongJudul: 'Belum ada edit manual', kolom: [{ k: 'waktu', l: 'Waktu', fn: function (b) { return esc(b.waktu); } }, { k: 'nama', l: 'Karyawan', fn: function (b) { return esc(b.nama) + '<br><span class="redup kecil">' + esc(U.tgl(b.tanggal, true)) + '</span>'; } }, { k: 'kolom', l: 'Kolom' }, { k: 'nilai_lama', l: 'Lama', fn: function (b) { return esc(b.nilai_lama || '–'); } }, { k: 'nilai_baru', l: 'Baru', fn: function (b) { return '<b>' + esc(b.nilai_baru) + '</b>'; } }, { k: 'alasan', l: 'Alasan' }, { k: 'diedit_oleh', l: 'Oleh' }] }); }); }
      if (tab !== 'libur' && (!lihatSemua || ((tab === 'manual' || tab === 'log') && !admin))) { tab = 'saya'; } gambar();
    }
  };

  function editManual(b, sesudah) {
    var baru = !b, karOpsi = [];
    function buka() {
      var f = [].concat(baru ? [{ k: 'kunci', l: 'Karyawan / Siswa', t: 'select', opsi: karOpsi, wj: true, p: true }, { k: 'tanggal', l: 'Tanggal', t: 'date', wj: true, p: true }] : []).concat([{ k: 'status', l: 'Status', t: 'select', opsi: STATUS, kosong: false, wj: true }, { k: 'jam_masuk', l: 'Jam masuk', t: 'time' }, { k: 'jam_pulang', l: 'Jam pulang', t: 'time' }, { k: 'catatan', l: 'Catatan', t: 'text' }, { k: 'alasan', l: 'Alasan perubahan (wajib, tercatat di log)', t: 'textarea', p: true, wj: true, baris: 3, ph: 'Contoh: Lupa absen, koreksi sesuai CCTV' }]);
      U.dialogForm({ judul: baru ? 'Catatan Absensi Manual' : 'Edit Absensi Manual', fields: f, nilai: b ? { status: b.status, jam_masuk: b.jam_masuk, jam_pulang: b.jam_pulang, catatan: b.catatan } : { status: 'Hadir', tanggal: U.hariIni() }, atas: b ? '<div class="kotak-info"><b>' + esc(b.nama) + '</b> · ' + esc(U.tgl(b.tanggal)) + '<br>Perubahan nilai lama → baru dicatat di Log Edit Absensi beserta alasan.</div>' : '', ya: 'Simpan Perubahan',
        simpan: function (v) { var ubah = { status: v.status, jam_masuk: v.jam_masuk, jam_pulang: v.jam_pulang, catatan: v.catatan }, p = baru ? { tipe_subjek: v.kunci.split('|')[0], id_subjek: v.kunci.split('|')[1], tanggal: v.tanggal, ubah: ubah, alasan: v.alasan } : { id_absen: b.id_absen, ubah: ubah, alasan: v.alasan }; if (baru && !v.kunci) throw API.galat('VALIDATION', 'Pilih karyawan.', { kunci: 'Wajib dipilih' }); return API.w('absen.edit', p).then(function () { U.ok('Absensi diperbarui.'); sesudah && sesudah(); }); } });
    }
    if (!baru) return buka(); Promise.all([API.r('kar.list', {}, { ttl: 120 }), API.r('pkl.list', {}, { ttl: 120 })]).then(function (r) { karOpsi = r[0].filter(function (k) { return k.aktif; }).map(function (k) { return ['Karyawan|' + k.id_karyawan, k.nama]; }).concat(r[1].map(function (s) { return ['PKL|' + s.id_siswa, s.nama + ' (PKL)']; })); buka(); });
  }
})();
