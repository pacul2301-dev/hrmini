/* hal-laporan.js — Laporan: kehadiran, cuti & izin, lembur, penggajian, karyawan, rekrutmen, pinjaman. Grafik SVG + tabel + ekspor. */
(function () {
  var H = window.Halaman, JENIS = [['kehadiran', 'Kehadiran', 'clock'], ['cuti_izin', 'Cuti & Izin', 'calendar'], ['lembur', 'Lembur', 'timer'], ['karyawan', 'Karyawan', 'users'], ['penggajian', 'Penggajian', 'wallet', 1], ['rekrutmen', 'Rekrutmen', 'userplus', 1], ['pinjaman', 'Pinjaman', 'money', 1]];
  H.laporan = {
    prefetch: function () { return [['lap.data', { jenis: 'kehadiran' }]]; },
    render: function (ctx) {
      var el = ctx.el, admin = Aplikasi.admin(), jenis = ctx.q.jenis || 'kehadiran', hi = U.hariIni(), data = null, tbl = null, daftar = JENIS.filter(function (j) { return admin || !j[3]; });
      el.innerHTML = '<div class="judul-hal"><h1>Laporan</h1><div class="aksi"><button class="btn" id="l-xls">' + ik('download') + 'Excel</button><button class="btn" id="l-csv">' + ik('download') + 'CSV</button><button class="btn" id="l-cetak">' + ik('printer') + 'Cetak / PDF</button></div></div>' +
        '<div class="tab-bar" id="tabs" style="margin-bottom:14px">' + daftar.map(function (j) { return '<button data-j="' + j[0] + '" class="' + (j[0] === jenis ? 'aktif' : '') + '">' + j[1] + '</button>'; }).join('') + '</div>' +
        '<div class="kartu" style="margin-bottom:16px"><div class="filter-bar" style="padding:0"><div><label class="fl" for="l-dari">Dari</label><input type="date" id="l-dari" value="' + hi.slice(0, 8) + '01"></div><div><label class="fl" for="l-sampai">Sampai</label><input type="date" id="l-sampai" value="' + hi + '"></div><div><label class="fl" for="l-dep">Departemen</label><select id="l-dep"><option value="">Semua</option></select></div><button class="btn kuning" id="l-ok">' + ik('filter') + 'Terapkan</button></div></div><div id="isi">' + U.skel(5) + '</div>';
      var isi = U.q('#isi', el); U.q('#tabs', el).onclick = function (e) { var b = e.target.closest('[data-j]'); if (!b) return; jenis = b.dataset.j; U.qa('#tabs button', el).forEach(function (x) { x.classList.toggle('aktif', x === b); }); muat(); };
      API.r('kar.list', {}, { ttl: 120 }).then(function (k) { var deps = k.map(function (x) { return x.departemen; }).filter(function (v, i, a) { return v && a.indexOf(v) === i; }); U.q('#l-dep', el).innerHTML = '<option value="">Semua</option>' + deps.map(function (d) { return '<option>' + esc(d) + '</option>'; }).join(''); }).catch(function () { });
      function muat() { var p = { jenis: jenis, dari: U.q('#l-dari', el).value, sampai: U.q('#l-sampai', el).value, departemen: U.q('#l-dep', el).value }; isi.innerHTML = U.skel(5); API.swr('lap.data', p, function (d) { data = d; gambar(d); }).catch(function (e) { isi.innerHTML = '<div class="kotak-galat">' + esc(e.message) + '</div>'; }); }
      function sel(c, v) { return c.t === 'rp' ? U.rp(v[c.k]) : c.t === 'n' ? U.angka(v[c.k]) : esc(v[c.k] === undefined || v[c.k] === null ? '' : v[c.k]); }
      function gambar(d) {
        var g = d.grafik.map(function (c) { return '<div class="kartu"><div class="kepala"><h3 style="font-size:17px">' + esc(c.judul) + '</h3></div><div class="chart-bungkus">' + (c.labels.length ? (c.tipe === 'garis' ? U.grafik.garis(c.labels, c.seri[0].nilai, { judul: c.judul }) : U.grafik.batang(c.labels, c.seri, { judul: c.judul })) : U.kosong('Belum ada data', '', 'chart')) + '</div></div>'; }).join('');
        isi.innerHTML = '<div class="grid ' + (d.grafik.length > 1 ? 'g2' : '') + '" style="margin-bottom:16px">' + g + '</div><div id="l-tbl"></div>';
        tbl = U.tabel({ el: U.q('#l-tbl', isi), judul: d.judul, satuan: 'baris', baris: d.baris, ukuran: 15, cari: d.kolom.filter(function (c) { return !c.t; }).map(function (c) { return c.k; }), cariPh: 'Cari…', kosongJudul: 'Tidak ada data pada rentang ini', kosongIkon: 'chart', kolom: d.kolom.map(function (c) { return { k: c.k, l: c.l, cls: c.t ? 'angka' : '', fn: function (b) { return sel(c, b); } }; }) });
      }
      function nilaiBaris(d) { return tbl ? tbl.tersaring() : d.baris; }
      U.q('#l-ok', el).onclick = muat;
      U.q('#l-xls', el).onclick = function () { if (!data) return; U.unduh('laporan-' + jenis + '-' + data.dari + '_' + data.sampai + '.xlsx', Office.xlsx.buat([{ nama: data.judul, kolom: data.kolom.map(function (c) { return c.l; }), baris: nilaiBaris(data).map(function (b) { return data.kolom.map(function (c) { return b[c.k]; }); }) }])); };
      U.q('#l-csv', el).onclick = function () { if (!data) return; U.unduh('laporan-' + jenis + '.csv', Office.csv.buat(data.kolom.map(function (c) { return c.l; }), nilaiBaris(data).map(function (b) { return data.kolom.map(function (c) { return b[c.k]; }); })), 'text/csv;charset=utf-8'); };
      U.q('#l-cetak', el).onclick = function () { window.print(); };
      muat();
    }
  };
})();
