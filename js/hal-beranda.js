/* hal-beranda.js — Dasbor: Admin/Approver (statistik, tren, persetujuan cepat), Direksi (kehadiran seluruh perusahaan + persetujuan miliknya),
   Karyawan & PKL (kartu absen, saldo, aksi cepat). Panel "Kehadiran Sesuai Jadwal": hadir, telat, izin, sakit, cuti, alpa, belum absen, OFF —
   hari ini / kemarin / 7 / 30 hari / rentang bebas, dihitung per jadwal kerja (pola & shift) masing-masing orang. */
(function () {
  var H = window.Halaman;
  var DK = { mode: 'hari', dari: '', sampai: '' };          /* pilihan rentang panel kehadiran (bertahan selama sesi tab) */
  var WARNA_DK = { Hadir: 'hijau', Terlambat: 'kuning', Izin: 'biru', Sakit: 'oranye', Cuti: 'ungu', Tugas: '', Alpa: 'merah', 'Belum Absen': 'abu', 'Belum Mulai': '', 'Tanpa Catatan': 'merah', 'Libur/OFF': 'abu' };
  var INTI_DK = { Hadir: 1, Terlambat: 1, Izin: 1, Sakit: 1, Cuti: 1, Alpa: 1 };
  function payloadDK() { var hi = U.hariIni(); if (DK.mode === 'kemarin') { var k = U.tambahHari(hi, -1); return { dari: k, sampai: k }; } if (DK.mode === '7' || DK.mode === '30') return { dari: U.tambahHari(hi, -(+DK.mode - 1)), sampai: hi }; if (DK.mode === 'atur' && DK.dari) return { dari: DK.dari, sampai: DK.sampai || DK.dari }; return {}; }
  function lihatKehadiran(me) { return me.roles.indexOf('admin') >= 0 || me.roles.indexOf('approver') >= 0 || me.roles.indexOf('direksi') >= 0; }

  /* Panel kehadiran sesuai jadwal (dipakai Admin, Approver & Direksi) */
  function panelKehadiran(box, ctx) {
    var hi = U.hariIni();
    box.innerHTML = '<div class="kartu"><div class="kepala" style="flex-wrap:wrap;gap:8px"><h3>Kehadiran Sesuai Jadwal</h3><span class="pil putih" id="dk-lingkup">…</span></div>' +
      '<div class="dk-filter" role="group" aria-label="Rentang kehadiran">' + [['hari', 'Hari ini'], ['kemarin', 'Kemarin'], ['7', '7 hari'], ['30', '30 hari']].map(function (x) { return '<button class="btn kecil' + (DK.mode === x[0] ? ' aktif' : '') + '" data-dk="' + x[0] + '" aria-pressed="' + (DK.mode === x[0]) + '">' + x[1] + '</button>'; }).join('') +
      '<span style="display:inline-flex;gap:6px;align-items:center;flex-wrap:wrap"><input type="date" id="dk-dari" max="' + hi + '" value="' + esc(DK.dari) + '" aria-label="Dari tanggal"><span class="redup kecil">s/d</span><input type="date" id="dk-sampai" max="' + U.tambahHari(hi, 30) + '" value="' + esc(DK.sampai) + '" aria-label="Sampai tanggal"><button class="btn kecil' + (DK.mode === 'atur' ? ' aktif' : '') + '" data-dk="atur">Terapkan</button></span></div><div id="dk-isi">' + U.skel(3, 30) + '</div></div>';
    var isi = U.q('#dk-isi', box), data = null;
    function muat() { isi.style.opacity = data ? '.55' : ''; API.swr('dash.kehadiran', payloadDK(), gambar).catch(function (e) { isi.style.opacity = ''; isi.innerHTML = '<div class="kotak-galat">' + esc(e.message) + '</div>'; }); }
    function gambar(d) {
      data = d; isi.style.opacity = ''; if (!document.contains(isi)) return; var t = d.total;
      U.q('#dk-lingkup', box).textContent = (d.lingkup === 'semua' ? 'Seluruh perusahaan' : 'Tim Anda') + (d.pkl === false ? ' · tanpa PKL' : d.pkl ? ' · termasuk PKL' : '');
      var judul = d.satu_hari ? U.hari(d.dari) + ', ' + U.tgl(d.dari) + (d.hari_ini ? ' · per ' + esc(d.jam) + ' WIB' : '') : U.rentang(d.dari, d.sampai) + ' · ' + t.dijadwalkan + ' jadwal orang-hari';
      isi.innerHTML = '<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:baseline;margin-top:12px"><b>' + judul + '</b><span class="pil hijau">' + U.angka(d.persen_hadir) + '% hadir dari ' + t.dijadwalkan + ' terjadwal</span></div>' +
        '<div class="dk-chips">' + d.status.filter(function (s) { return t[s] || INTI_DK[s]; }).map(function (s) { var bisa = d.satu_hari && t[s]; return '<button class="dk-chip ' + (WARNA_DK[s] || '') + '" data-st="' + esc(s) + '"' + (bisa ? ' aria-label="Lihat daftar ' + esc(s) + '"' : ' disabled') + '><b>' + t[s] + '</b><span>' + esc(s === 'Terlambat' ? 'Telat' : s) + '</span></button>'; }).join('') + '</div>' +
        (t.luar_jadwal ? '<p class="redup kecil" style="margin:0 0 10px">' + t.luar_jadwal + ' kehadiran tercatat di luar jadwal (hari OFF/libur) — dihitung di Hadir.</p>' : '') +
        (d.grup.length ? '<div class="scroll-x"><table class="tbl" aria-label="Kehadiran per jadwal kerja"><thead><tr><th>Jadwal kerja</th><th class="r">Orang</th><th class="r">Terjadwal</th><th class="r">Hadir</th><th class="r">Telat</th><th class="r">Izin/Sakit/Cuti</th><th class="r">Alpa</th><th class="r">Belum</th><th class="r">OFF</th></tr></thead><tbody>' +
          d.grup.map(function (g) { var sh = d.satu_hari ? Object.keys(g.shift).map(function (k) { return esc(k) + ': ' + g.shift[k]; }).join(' · ') : ''; return '<tr><td><b>' + esc(g.nama) + '</b>' + (sh ? '<div class="redup kecil">' + sh + '</div>' : '') + '</td><td class="r">' + g.orang + '</td><td class="r">' + g.dijadwalkan + '</td><td class="r">' + (g.Hadir + g.Terlambat + g.Tugas) + '</td><td class="r">' + g.Terlambat + '</td><td class="r">' + (g.Izin + g.Sakit + g.Cuti) + '</td><td class="r">' + (g.Alpa + g['Tanpa Catatan']) + '</td><td class="r">' + (g['Belum Absen'] + g['Belum Mulai']) + '</td><td class="r">' + g['Libur/OFF'] + '</td></tr>'; }).join('') + '</tbody></table></div>' : U.kosong('Belum ada data', 'Tidak ada orang aktif pada lingkup ini.', 'users')) +
        (d.satu_hari ? '<p class="redup kecil" style="margin:10px 0 0">Ketuk angka untuk melihat nama. “Belum Absen” = jadwal sudah mulai tetapi belum ada catatan; “Belum Mulai” = shift-nya belum dimulai.</p>' : '');
    }
    box.onclick = function (e) {
      var b = e.target.closest('[data-dk]'); if (b) {
        var m = b.dataset.dk; if (m === 'atur') { var a = U.q('#dk-dari', box).value, z = U.q('#dk-sampai', box).value || a; if (!a) return U.toast('Pilih tanggal awal dulu.'); if (z < a) return U.toast('Tanggal akhir sebelum tanggal awal.'); DK.dari = a; DK.sampai = z; }
        DK.mode = m; U.qa('[data-dk]', box).forEach(function (x) { var on = x.dataset.dk === m; x.classList.toggle('aktif', on); x.setAttribute('aria-pressed', on); }); muat(); return;
      }
      var c = e.target.closest('[data-st]'); if (c && data && data.daftar) {
        var st = c.dataset.st, l = data.daftar[st] || []; if (!l.length) return;
        U.modal({ judul: st + ' · ' + U.tgl(data.dari, true) + ' (' + data.total[st] + ' orang)', isi: '<div class="scroll-x"><table class="tbl responsif"><thead><tr><th>Nama</th><th>Departemen</th><th>Jadwal</th><th>Masuk</th><th>Pulang</th></tr></thead><tbody>' + l.map(function (x) { return '<tr><td class="nama-sel"><div class="sel-orang">' + U.avatar(x.nama) + '<div><div class="nm">' + esc(x.nama) + (x.tipe === 'PKL' ? ' <span class="pil abu">PKL</span>' : '') + '</div><div class="id">' + esc(x.pola + (x.grup ? ' · Grup ' + x.grup : '')) + '</div></div></div></td><td data-l="Departemen">' + esc(x.departemen) + '</td><td data-l="Jadwal">' + esc(x.jadwal) + '</td><td data-l="Masuk">' + esc(x.jam_masuk || '–') + '</td><td data-l="Pulang">' + esc(x.jam_pulang || '–') + '</td></tr>'; }).join('') + '</tbody></table></div>' + (l.length < data.total[st] ? '<p class="redup kecil">Menampilkan ' + l.length + ' orang pertama.</p>' : '') });
      }
    };
    var off = API.on('ubah', function () { if (document.contains(box)) muat(); }); ctx.bersih(off);
    muat();
  }

  /* ---------- v1.2.2: jadwal kerja minggu berjalan (Senin–Minggu) ---------- */
  function perluJadwal(me) { var r = (me && me.roles) || []; return r.indexOf('admin') >= 0 || !(r.indexOf('approver') >= 0 || r.indexOf('direksi') >= 0); }
  var HR3 = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'], BLN3 = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  function tglPendek(t) { return +t.slice(8, 10) + ' ' + BLN3[+t.slice(5, 7) - 1]; }
  function hariKe(t) { return new Date(t + 'T00:00:00Z').getUTCDay(); }
  function rentangMinggu(w) { return tglPendek(w.mulai) + ' – ' + tglPendek(w.sampai) + ' ' + w.sampai.slice(0, 4); }
  function selJadwal(w, kode, i) {       // → { c: kelas warna, t: label, j: jam, ttl: keterangan }
    var h = w.hari[i];
    if (kode.charAt(0) === '#') return { c: 'izin', t: kode.slice(1), j: '', ttl: kode.slice(1) + ' (pengajuan disetujui)' };
    if (kode === 'OFF') return { c: 'off', t: 'OFF', j: '', ttl: 'OFF / libur giliran' };
    if (kode === 'LIBUR') return { c: 'libur', t: 'Libur', j: h.libur && h.libur !== 'Libur' ? h.libur : '', ttl: h.libur || 'Hari libur' };
    var s = w.shift[kode] || { nama: 'Masuk', jam: '', lintas: false };
    return { c: s.lintas || /malam/i.test(s.nama) ? 'malam' : 'pagi', t: s.nama.replace(/^Shift\s+/i, '').replace(/\s*\d{1,2}[.:]?\d{0,2}\s*[–-]\s*\d{1,2}[.:]?\d{0,2}$/, '') || s.nama, j: s.jam, ttl: s.nama + (s.jam ? ' · ' + s.jam : '') + (s.lintas ? ' (lintas tengah malam)' : '') };
  }
  function kartuJadwalSaya(box, w) {
    if (!box) return; if (!w || !w.saya) { box.innerHTML = ''; return; }
    var kini = U.hariIni();
    box.innerHTML = '<div class="kartu" style="margin-top:18px"><div class="kepala"><h3>Jadwal Kerja Minggu Ini</h3><span class="pil putih">' + esc(rentangMinggu(w)) + '</span></div>' +
      '<div class="jw-minggu">' + w.saya.kode.map(function (k, i) { var x = selJadwal(w, k, i), t = w.hari[i].tanggal; return '<div class="jw-hari ' + x.c + (t === kini ? ' ini' : '') + '" title="' + esc(x.ttl) + '"><span class="jw-tgl"><b>' + HR3[hariKe(t)] + '</b> ' + esc(tglPendek(t)) + (t === kini ? ' · hari ini' : '') + '</span><span class="jw-isi"><strong>' + esc(x.t) + '</strong>' + (x.j ? '<small>' + esc(x.j) + '</small>' : '') + '</span></div>'; }).join('') + '</div>' +
      '<p class="bantuan" style="margin:10px 0 0">' + (w.saya.pola ? 'Pola: <b>' + esc(w.saya.pola) + '</b>' + (w.saya.grup ? ' · Grup ' + esc(w.saya.grup) : '') + '. ' : '') + 'Kuning = masuk, biru tua = shift malam, abu = OFF/libur, hijau = cuti/izin/sakit/tugas yang disetujui.</p></div>';
  }
  function kartuJadwalSemua(box, w) {
    if (!box) return; if (!w || !w.semua) { box.innerHTML = ''; return; }
    var kini = U.hariIni(), tbl;
    box.innerHTML = '<div class="kartu"><div class="kepala"><h3>Jadwal Kerja Minggu Ini</h3><span class="pil putih">' + esc(rentangMinggu(w)) + '</span></div>' +
      '<div class="jw-ringkas">' + w.hari.map(function (h, i) { var r = w.ringkas[i]; return '<div class="jw-r' + (h.tanggal === kini ? ' ini' : '') + '" title="' + esc(h.libur || '') + '"><b>' + HR3[hariKe(h.tanggal)] + ' ' + +h.tanggal.slice(8) + '</b><span>' + r.masuk + ' masuk</span><small>' + r.off + ' off' + (r.izin ? ' · ' + r.izin + ' izin/cuti' : '') + '</small></div>'; }).join('') + '</div><div id="jw-tbl" style="margin-top:12px"></div>' +
      '<p class="bantuan" style="margin:10px 0 0">Kuning = masuk, biru tua = shift malam, abu = OFF/libur, hijau = cuti/izin/sakit/tugas yang disetujui. Ubah jadwal di Karyawan → centang nama → <b>Jadwal &amp; perwakilan</b>.</p></div>';
    var uniq = function (k) { return w.semua.map(function (r) { return r[k]; }).filter(function (v, i, a) { return v && a.indexOf(v) === i; }).sort(); };
    tbl = U.tabel({ el: U.q('#jw-tbl', box), judul: 'Semua Karyawan', satuan: 'orang', baris: w.semua, kunci: 'id', ukuran: 10, cari: ['nama', 'jabatan', 'departemen', 'pola'], cariPh: 'Cari nama, jabatan, departemen…',
      filter: [{ k: 'departemen', l: 'Departemen', opsi: uniq('departemen') }, { k: 'pola', l: 'Pola jadwal', opsi: uniq('pola') }], urut: { k: 'nama', d: 1 }, onKlik: function (r) { Aplikasi.nav('karyawan', { id: r.id }); },
      kolom: [{ k: 'nama', l: 'Karyawan', nama: true, fn: function (r) { return '<b>' + esc(r.nama) + '</b><div class="redup kecil">' + esc(r.jabatan + (r.departemen ? ' · ' + r.departemen : '')) + (r.pola ? '<br>' + esc(r.pola) + (r.grup ? ' · Grup ' + esc(r.grup) : '') : '') + '</div>'; } }]
        .concat(w.hari.map(function (h, i) { return { k: 'h' + i, l: HR3[hariKe(h.tanggal)] + ' ' + +h.tanggal.slice(8), urut: false, cls: 'jw-sel' + (h.tanggal === kini ? ' jw-kini' : ''), fn: function (r) { var x = selJadwal(w, r.kode[i], i); return '<span class="jw-chip ' + x.c + '" title="' + esc(x.ttl) + '">' + esc(x.t) + (x.j && x.c !== 'libur' ? '<small>' + esc(x.j.replace(/:00/g, '')) + '</small>' : '') + '</span>'; } }; })) });
  }
  H.beranda = {
    prefetch: function (me) { return [['dash.data', {}], ['absen.status', {}]].concat(lihatKehadiran(me) ? [['dash.kehadiran', payloadDK()]] : []).concat(perluJadwal(me) ? [['jadwal.minggu', {}]] : []); },
    render: function (ctx) {
      var el = ctx.el; el.innerHTML = '<div class="grid">' + U.skel(4, 40) + '</div>'; var absen = null, mode = null;
      ctx.bersih(function () { absen && absen.bersih(); }); var off = API.on('ubah', function () { if (document.contains(el) && U.q('#d-root', el)) API.swr('dash.data', {}, gambar); }); ctx.bersih(off);
      API.swr('dash.data', {}, gambar).catch(function (e) { if (!U.q('#d-root', el)) el.innerHTML = '<div class="kotak-galat">' + esc(e.message) + '</div>'; });
      function gambar(d) { var buka = U.q('#d-root', el); var scrollY = window.scrollY; if (d.tipe === 'admin' || d.tipe === 'approver' || d.tipe === 'direksi') admin(d); else karyawan(d); window.scrollTo(0, scrollY); if (ctx.q.absen && !gambar.sudah) { gambar.sudah = true; var b = U.q('#b-absen'); b && b.scrollIntoView({ block: 'center' }); } }

      /* ----- Admin & Approver ----- */
      function admin(d) {
        var k = d.kartu, nama = d.nama.split(' ')[0], isAdmin = d.tipe === 'admin', dir = d.tipe === 'direksi', mx = Math.max.apply(null, d.tren.nilai.concat([1]));
        var png = d.terbaru;
        el.innerHTML = '<div id="d-root"><div class="grid g-dash"><div style="display:grid;gap:18px;min-width:0">' +
          '<div class="banner"><div><h1>Halo, ' + esc(nama) + '!</h1><p>' + (d.banner.menunggu ? d.banner.menunggu + ' pengajuan menunggu' + (dir ? ' persetujuan Anda' : '') : 'Tidak ada pengajuan menunggu') + ', ' + d.banner.terlambat + ' karyawan terlambat hari ini</p></div><div class="deko"><span class="kotak-b"></span><span class="bulat-b"></span></div><button class="cta" data-ke="pengajuan">' + (d.banner.menunggu ? 'Tinjau<br>Pengajuan' : 'Lihat<br>Pengajuan') + ik('arrow') + '</button></div>' +
          '<div class="grid g4 stat-grid"><div class="kartu kuning stat"><div class="lbl"><span>Hadir hari ini</span>' + ik('check') + '</div><div class="angka">' + k.hadir + '/' + k.total_aktif + '</div><div class="sub">' + (k.selisih_persen >= 0 ? '↗ +' : '↘ ') + k.selisih_persen + '% vs kemarin</div></div>' +
          '<div class="kartu biru stat"><div class="lbl"><span>' + (dir ? 'Menunggu Anda' : 'Pengajuan menunggu') + '</span>' + ik('clipboard') + '</div><div class="angka">' + k.menunggu + '</div><div class="sub">Perlu ditinjau</div></div>' +
          (dir ? '<div class="kartu hijau stat"><div class="lbl"><span>Terlambat hari ini</span>' + ik('clock') + '</div><div class="angka">' + k.terlambat + '</div><div class="sub">dari ' + k.hadir + ' yang hadir</div></div>' +
            '<div class="kartu merah stat"><div class="lbl"><span>Izin/Sakit/Cuti</span>' + ik('calendar') + '</div><div class="angka">' + k.tidak_masuk + '</div><div class="sub">hari ini</div></div></div>'
          : '<div class="kartu hijau stat"><div class="lbl"><span>' + (isAdmin ? 'Karyawan aktif' : 'Anggota tim') + '</span>' + ik('users') + '</div><div class="angka">' + k.aktif + '</div><div class="sub">' + (isAdmin ? '+ ' + k.pkl + ' siswa PKL' : 'dalam tim Anda') + '</div></div>' +
          '<div class="kartu merah stat"><div class="lbl"><span>Lembur bulan ini</span>' + ik('timer') + '</div><div class="angka">' + k.lembur + ' jam</div><div class="sub">Disetujui</div></div></div>') +
          '<div id="dk-panel" style="min-width:0"></div>' + (isAdmin ? '<div id="jw-semua" style="min-width:0"></div>' : '') +
          '<div class="kartu"><div class="kepala"><h3>Tren Kehadiran</h3><span class="pil putih">7 hari kerja</span></div><div class="grid g2" style="align-items:center"><div class="chart-bungkus">' + U.grafik.garis(d.tren.labels, d.tren.nilai, { judul: 'Tren kehadiran' }) + '</div><div><h4 style="font-family:var(--f-isi);font-weight:800;margin-bottom:10px">Komposisi Status (bulan ini)</h4>' + d.komposisi.map(function (x) { var w = { Hadir: 'hijau', Terlambat: 'kuning', Izin: 'biru', Sakit: 'oranye', Cuti: 'ungu', Alpa: 'merah' }[x.status]; return '<div style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;font-size:13px;font-weight:600"><span>' + x.status + '</span><span>' + x.persen + '%</span></div><div class="bar ' + w + '"><i style="width:' + Math.min(100, x.persen) + '%"></i></div></div>'; }).join('') + '</div></div></div>' +
          '<div class="kartu"><div class="kepala"><h3>' + (dir ? 'Menunggu Persetujuan Anda' : 'Pengajuan Menunggu Persetujuan') + '</h3><a href="#/pengajuan" style="font-weight:700">Lihat semua</a></div>' + (d.pengajuan.length ? d.pengajuan.map(function (p, i) { return '<div class="baris-daftar" data-png="' + p.id_pengajuan + '" style="cursor:pointer"><span class="nomor">' + (i + 1) + '</span><div style="flex:1;min-width:0"><b>' + esc(p.pemohon_nama) + ' — ' + esc(p.jenis_label) + '</b><div class="redup kecil">' + esc(p.departemen) + ' · ' + esc(U.rentang(p.tgl_mulai, p.tgl_selesai)) + '</div></div>' + U.pil(p.menunggu_oleh ? 'Menunggu ' + p.menunggu_oleh : p.status) + '</div>'; }).join('') : U.kosong('Semua sudah diproses', 'Tidak ada pengajuan yang menunggu.', 'check')) + '</div>' +
          '</div><div class="kolom-kanan" style="display:grid;gap:18px;align-content:start">' +
          '<div class="kartu"><div class="kepala"><h3>Pengajuan Terbaru</h3>' + (k.menunggu ? '<span class="pil">' + k.menunggu + ' Baru</span>' : '') + '</div>' + (png ? '<div class="kartu krem" style="box-shadow:none;padding:12px"><div class="sel-orang">' + U.avatar(png.pemohon_nama, '') + '<div><div class="nm">' + esc(png.pemohon_nama) + '</div><div class="id">' + esc(png.jenis_label) + ' · ' + esc(U.rentang(png.tgl_mulai, png.tgl_selesai)) + '</div></div></div></div><div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn hijau kecil" data-cepat="setuju">Setujui</button><button class="btn merah kecil" data-cepat="tolak" style="color:#fff">Tolak</button><button class="btn kecil" data-png="' + png.id_pengajuan + '">Detail</button></div>' : '<p class="redup">Belum ada pengajuan.</p>') + '</div>' +
          '<div class="kartu kuning"><h3>Aksi Cepat</h3><div class="aksi-cepat"><button data-baru="Cuti">' + ik('calendar') + 'Ajukan Cuti' + ik('chevron') + '</button><button data-baru="Lembur">' + ik('timer') + 'Ajukan Lembur' + ik('chevron') + '</button>' + (Aplikasi.fitur().reimbursement ? '<button data-baru="Reimbursement">' + ik('receipt') + 'Klaim Reimbursement' + ik('chevron') + '</button>' : '') + (isAdmin ? '<button data-ke="karyawan" data-tambah="1">' + ik('userplus') + 'Tambah Karyawan' + ik('chevron') + '</button>' : Aplikasi.flag('slip') ? '<button data-ke="penggajian">' + ik('download') + 'Unduh Slip' + ik('chevron') + '</button>' : '') + '</div></div>' +
          (d.pengumuman ? '<div class="kartu biru"><div style="display:flex;gap:8px;align-items:center;font-size:12px;font-weight:700">' + ik('megaphone') + 'PENGUMUMAN TERBARU</div><h3 style="margin:10px 0 12px;font-size:22px">' + esc(d.pengumuman.judul) + '</h3><button class="btn hitam blok" data-ke="pengumuman">Lihat Pengumuman</button></div>' : '') +
          (isAdmin && d.kontrak ? '<div class="kartu" style="background:#fff0b8"><div style="display:flex;gap:10px;align-items:center">' + ik('alert') + '<div><b>' + d.kontrak + ' kontrak/dokumen</b> segera berakhir<br><a href="#/karyawan" style="font-weight:700">Tinjau →</a></div></div></div>' : '') +
          (isAdmin ? '<div class="kartu"><h3>Aktivitas Terbaru</h3>' + (d.aktivitas.length ? d.aktivitas.map(function (a) { return '<div class="baris-daftar"><span class="nomor" style="background:#d5f7e0;width:32px;height:32px">' + ik(({ login: 'login', logout: 'logout', file: 'file', check: 'check', x: 'x', undo: 'undo', wallet: 'wallet', plus: 'plus', edit: 'edit' })[a.ikon] || 'info') + '</span><div style="flex:1;min-width:0;font-size:13px">' + esc(a.teks) + '<div class="redup kecil">' + esc(a.waktu ? U.waktuRel(a.waktu) : '') + '</div></div></div>'; }).join('') : '<p class="redup">Belum ada aktivitas.</p>') + '</div>' : '') + '</div></div>' +
          '<div class="cta-bawah"><span class="nomor" style="background:#111;color:var(--kuning);width:48px;height:48px;font-size:24px">✱</span><span class="judul">ABSEN SEKARANG</span><span class="jam" data-jam>--:--</span><button class="btn hitam besar" id="b-absen-bawah">' + ik('finger') + 'Absen</button></div></div>';
        pasangUmum(d, png); panelKehadiran(U.q('#dk-panel', el), ctx);
        if (isAdmin) API.swr('jadwal.minggu', {}, function (w) { kartuJadwalSemua(U.q('#jw-semua', el), w); }).catch(function (e) { var b = U.q('#jw-semua', el); if (b) b.innerHTML = '<div class="kotak-galat">' + ik('alert') + '<span>' + esc(e.message) + '</span></div>'; });
        var jm = function () { var t = new Date(Date.now() + 7 * 3600e3); U.qa('[data-jam]', el).forEach(function (x) { x.textContent = ('0' + t.getUTCHours()).slice(-2) + ':' + ('0' + t.getUTCMinutes()).slice(-2) + ':' + ('0' + t.getUTCSeconds()).slice(-2) + ' WIB'; }); }; jm(); var tm = setInterval(jm, 1000); ctx.bersih(function () { clearInterval(tm); });
        U.q('#b-absen-bawah', el).onclick = function () { API.r('absen.status', {}).then(function (st) { var m = U.modal({ judul: 'Absen', lebar: 'sempit', isi: '<div id="ka"></div>' }); var a = Absen.kartu(U.q('#ka', m.el), st, { sesudah: function () { setTimeout(function () { m.tutup(true); }, 900); } }); var asli = m.tutup; m.tutup = function (p) { a.bersih(); asli.call(m, p); }; }).catch(U.err); };
      }
      function pasangUmum(d, png) {
        el.onclick = function (e) {
          var n = e.target.closest('[data-ke]'); if (n) { ctx.nav(n.dataset.ke, n.dataset.tambah ? { tambah: 1 } : {}); return; } var b = e.target.closest('[data-baru]'); if (b) { ctx.nav('pengajuan', { baru: b.dataset.baru }); return; }
          var p = e.target.closest('[data-png]'); if (p && !e.target.closest('[data-cepat]')) { ctx.nav('pengajuan', { id: p.dataset.png }); return; }
          var c = e.target.closest('[data-cepat]'); if (c && png) { if (c.dataset.cepat === 'setuju') { c.classList.add('memuat'); API.w('pengajuan.putus', { id: png.id_pengajuan, keputusan: 'setuju' }).then(function (r) { U.ok(r.status === 'Disetujui' ? 'Pengajuan disetujui sepenuhnya.' : 'Disetujui, diteruskan ke jenjang berikutnya.'); }, function (er) { U.err(er); c.classList.remove('memuat'); }); } else ctx.nav('pengajuan', { id: png.id_pengajuan, tolak: 1 }); }
        };
      }

      /* ----- Karyawan & PKL ----- */
      function karyawan(d) {
        var pkl = d.tipe === 'pkl', nama = d.nama.split(' ')[0];
        el.innerHTML = '<div id="d-root" style="max-width:920px;margin:0 auto"><div style="display:flex;align-items:center;gap:14px;margin-bottom:16px">' + U.avatar(d.nama, 'besar') + '<div style="flex:1"><div class="redup tebal" style="text-transform:uppercase;font-size:13px">' + U.sapa() + '</div><h1>Halo, ' + esc(nama) + '!</h1></div></div>' +
          '<div id="kartu-absen">' + U.skel(3, 40) + '</div><div class="grid g2 stat-grid" style="margin-top:18px">' +
          (pkl ? '<div class="kartu kuning stat"><div class="lbl"><span>Sisa periode PKL</span>' + ik('calendar') + '</div><div class="angka">' + (d.sisa_hari === null ? '–' : d.sisa_hari + ' Hari') + '</div></div><div class="kartu biru stat"><div class="lbl"><span>Jadwal</span>' + ik('clock') + '</div><div class="angka" style="font-size:30px">' + esc(d.shift.jam_masuk) + '–' + esc(d.shift.jam_pulang) + '</div></div>'
            : '<div class="kartu kuning stat" data-ke="pengajuan" style="cursor:pointer"><div class="lbl"><span>Sisa Cuti</span>' + ik('umbrella') + '</div><div class="angka">' + d.cuti.sisa + ' Hari</div><div class="sub">dari ' + d.cuti.jatah + ' hari tahun ' + d.cuti.tahun + '</div></div><div class="kartu biru stat" data-ke="pengajuan" style="cursor:pointer"><div class="lbl"><span>Pengajuan Saya</span>' + ik('clipboard') + '</div><div class="angka" style="font-size:34px">' + d.pengajuan.menunggu + ' Menunggu</div><div class="sub">' + d.pengajuan.total + ' pengajuan total</div></div>' +
            (Aplikasi.flag('slip') ? '<div class="kartu hijau stat" data-ke="penggajian" style="cursor:pointer"><div class="lbl"><span>Slip Gaji Terbaru</span>' + ik('wallet') + '</div><div class="angka">' + (d.slip ? esc(d.slip.label) : '–') + '</div></div>' : '')) +
          '<div class="kartu stat"><div class="lbl"><span>Kehadiran Bulan Ini</span>' + ik('shield') + '</div><div class="angka">' + d.kehadiran + '%</div><div class="bar" style="margin-top:6px"><i style="width:' + d.kehadiran + '%"></i></div></div></div><div id="jw-saya"></div>' +
          (pkl ? '<div class="kartu kuning" style="margin-top:18px"><div class="kepala"><h3>Tidak bisa hadir?</h3>' + ik('bolt') + '</div><div class="grid g2" style="gap:12px"><button class="btn blok" style="flex-direction:column;min-height:88px" data-baru="PKL_Izin">' + ik('alert') + 'Ajukan Izin</button><button class="btn blok" style="flex-direction:column;min-height:88px" data-baru="PKL_Sakit">' + ik('shield') + 'Ajukan Sakit</button></div><p class="redup kecil" style="margin:10px 0 0">Disetujui berjenjang (pembimbing → Admin HR, dapat diatur).</p></div>' : '<div class="kartu kuning" style="margin-top:18px"><div class="kepala"><h3>Aksi Cepat</h3>' + ik('bolt') + '</div><div class="grid g3" style="gap:12px"><button class="btn blok" style="flex-direction:column;min-height:88px" data-baru="Cuti">' + ik('calendar') + 'Ajukan Cuti</button><button class="btn blok" style="flex-direction:column;min-height:88px" data-baru="Lembur">' + ik('timer') + 'Ajukan Lembur</button><button class="btn blok" style="flex-direction:column;min-height:88px" data-baru="Reimbursement">' + ik('receipt') + 'Klaim</button></div></div>') +
          (d.persetujuan ? '<div class="kartu biru" style="margin-top:18px;display:flex;justify-content:space-between;align-items:center;gap:10px"><b>' + d.persetujuan + ' pengajuan menunggu persetujuan Anda</b><button class="btn kuning" data-ke="pengajuan">Tinjau</button></div>' : '') +
          (d.pengumuman ? '<div class="kartu" style="margin-top:18px"><div class="redup kecil tebal">' + ik('megaphone') + ' PENGUMUMAN</div><h3 style="margin:6px 0">' + esc(d.pengumuman.judul) + '</h3><p style="margin:0" class="redup">' + esc(d.pengumuman.isi) + '</p></div>' : '') + '</div>';
        pasangUmum(d, null); API.swr('jadwal.minggu', {}, function (w) { kartuJadwalSaya(U.q('#jw-saya', el), w); }).catch(function () { });
        API.swr('absen.status', {}, function (st) { var c = U.q('#kartu-absen', el); if (!c) return; if (absen) absen.bersih(); absen = Absen.kartu(c, st, { sesudah: function () { API.r('dash.data', {}, { segar: true, ttl: 0 }).catch(function () { }); } }); }).catch(function (e) { var c = U.q('#kartu-absen', el); if (c) c.innerHTML = '<div class="kotak-galat">' + ik('alert') + '<span>' + esc(e.message) + '</span></div>'; });
      }
    }
  };
})();
