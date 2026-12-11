/* office.js — CSV, XLSX (tulis & baca), JSON tanpa pustaka luar. Penulis XLSX memakai ZIP "store"; pembaca memakai DecompressionStream. */
(function () {
  var te = new TextEncoder(), td = new TextDecoder();
  var CRC = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u) { var c = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {
    var parts = [], cen = [], off = 0, now = new Date(), dt = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate(), tm = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    files.forEach(function (f) {
      var nm = te.encode(f.nama), d = f.data, crc = crc32(d), lh = new DataView(new ArrayBuffer(30)); lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true); lh.setUint16(10, tm, true); lh.setUint16(12, dt, true); lh.setUint32(14, crc, true); lh.setUint32(18, d.length, true); lh.setUint32(22, d.length, true); lh.setUint16(26, nm.length, true); lh.setUint16(28, 0, true);
      parts.push(new Uint8Array(lh.buffer), nm, d); var ch = new DataView(new ArrayBuffer(46)); ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true); ch.setUint16(12, tm, true); ch.setUint16(14, dt, true); ch.setUint32(16, crc, true); ch.setUint32(20, d.length, true); ch.setUint32(24, d.length, true); ch.setUint16(28, nm.length, true); ch.setUint32(42, off, true);
      cen.push(new Uint8Array(ch.buffer), nm); off += 30 + nm.length + d.length;
    });
    var csz = cen.reduce(function (a, b) { return a + b.length; }, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csz, true); e.setUint32(16, off, true);
    return new Blob(parts.concat(cen, [new Uint8Array(e.buffer)]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function xesc(s) { return String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function kol(i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  function sheetXml(kolom, baris) {
    var x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetData>';
    x += '<row r="1">' + kolom.map(function (k, i) { return '<c r="' + kol(i) + '1" t="inlineStr" s="1"><is><t>' + xesc(k) + '</t></is></c>'; }).join('') + '</row>';
    baris.forEach(function (b, r) { x += '<row r="' + (r + 2) + '">'; b.forEach(function (v, i) { if (v === '' || v === null || v === undefined) return; var ref = kol(i) + (r + 2); if (typeof v === 'number' && isFinite(v)) x += '<c r="' + ref + '"><v>' + v + '</v></c>'; else if (typeof v === 'boolean') x += '<c r="' + ref + '" t="b"><v>' + (v ? 1 : 0) + '</v></c>'; else x += '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + xesc(v) + '</t></is></c>'; }); x += '</row>'; });
    return x + '</sheetData></worksheet>';
  }
  function xlsxBuat(sheets) {
    var H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', f = [];
    f.push({ nama: '[Content_Types].xml', data: te.encode(H + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + sheets.map(function (s, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') + '</Types>') });
    f.push({ nama: '_rels/.rels', data: te.encode(H + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>') });
    f.push({ nama: 'xl/workbook.xml', data: te.encode(H + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + sheets.map(function (s, i) { return '<sheet name="' + xesc(String(s.nama).replace(/[\\\/\?\*\[\]:]/g, '_').slice(0, 31)) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets></workbook>') });
    f.push({ nama: 'xl/_rels/workbook.xml.rels', data: te.encode(H + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map(function (s, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>') });
    f.push({ nama: 'xl/styles.xml', data: te.encode(H + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFDD739"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs></styleSheet>') });
    sheets.forEach(function (s, i) { f.push({ nama: 'xl/worksheets/sheet' + (i + 1) + '.xml', data: te.encode(sheetXml(s.kolom, s.baris)) }); });
    return zip(f);
  }
  function inflate(u8) { return new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer().then(function (b) { return new Uint8Array(b); }); }
  function bacaZip(buf) {
    var u = new Uint8Array(buf), dv = new DataView(buf), e = -1; for (var i = u.length - 22; i >= Math.max(0, u.length - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw API.galat('VALIDATION', 'Berkas bukan XLSX yang valid.'); var n = dv.getUint16(e + 10, true), p = dv.getUint32(e + 16, true), ent = {};
    for (var k = 0; k < n; k++) { var met = dv.getUint16(p + 10, true), cs = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true), nm = td.decode(u.subarray(p + 46, p + 46 + nl)); ent[nm] = { met: met, cs: cs, lo: lo }; p += 46 + nl + xl + cl; }
    return { u: u, dv: dv, ent: ent, ambil: function (nm) { var x = ent[nm]; if (!x) return Promise.resolve(null); var nl = dv.getUint16(x.lo + 26, true), xl = dv.getUint16(x.lo + 28, true), s = x.lo + 30 + nl + xl, d = u.subarray(s, s + x.cs); return x.met === 0 ? Promise.resolve(d) : inflate(d); } };
  }
  function xml(u8) { return new DOMParser().parseFromString(td.decode(u8), 'application/xml'); }
  function xlsxBaca(buf) {
    var z = bacaZip(buf), ss = [];
    return z.ambil('xl/sharedStrings.xml').then(function (d) { if (d) { var doc = xml(d); [].slice.call(doc.getElementsByTagName('si')).forEach(function (si) { ss.push([].slice.call(si.getElementsByTagName('t')).map(function (t) { return t.textContent; }).join('')); }); } return z.ambil('xl/workbook.xml'); })
      .then(function (wb) { var rid = 'rId1', doc = wb && xml(wb), sh = doc && doc.getElementsByTagName('sheet')[0]; return z.ambil('xl/_rels/workbook.xml.rels').then(function (rl) { var tgt = 'worksheets/sheet1.xml'; if (sh && rl) { rid = sh.getAttribute('r:id') || sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id'); [].slice.call(xml(rl).getElementsByTagName('Relationship')).forEach(function (r) { if (r.getAttribute('Id') === rid) tgt = r.getAttribute('Target').replace(/^\//, '').replace(/^xl\//, ''); }); } return z.ambil('xl/' + tgt); }); })
      .then(function (d) {
        if (!d) throw API.galat('VALIDATION', 'Lembar data tidak ditemukan di berkas.'); var doc = xml(d), rows = [], maks = 0;
        [].slice.call(doc.getElementsByTagName('row')).forEach(function (r) { var arr = []; [].slice.call(r.getElementsByTagName('c')).forEach(function (c) { var ref = c.getAttribute('r') || '', col = 0, m = /^([A-Z]+)/.exec(ref); if (m) for (var i = 0; i < m[1].length; i++) col = col * 26 + m[1].charCodeAt(i) - 64; col--; var t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0], val = ''; if (t === 'inlineStr') val = [].slice.call(c.getElementsByTagName('t')).map(function (x) { return x.textContent; }).join(''); else if (v) { val = v.textContent; if (t === 's') val = ss[+val] || ''; else if (t === 'b') val = val === '1'; else if (t !== 'str' && t !== 'e' && val !== '' && !isNaN(val)) val = Number(val); } if (col >= 0) arr[col] = val; }); maks = Math.max(maks, arr.length); rows.push(arr); });
        return rows;
      });
  }
  function csvParse(text) {
    text = text.replace(/^\uFEFF/, ''); var baris1 = text.split(/\r?\n/, 1)[0], sep = (baris1.match(/;/g) || []).length > (baris1.match(/,/g) || []).length ? ';' : ',', rows = [], r = [], f = '', q = false;
    for (var i = 0; i < text.length; i++) { var c = text[i]; if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; } else if (c === '"') q = true; else if (c === sep) { r.push(f); f = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; r.push(f); f = ''; rows.push(r); r = []; } else f += c; }
    if (f !== '' || r.length) { r.push(f); rows.push(r); } return rows;
  }
  function csvBuat(kolom, baris) { var q = function (v) { v = v === null || v === undefined ? '' : String(v); if (/^[=+\-@]/.test(v) && !/^-?\d+([.,]\d+)?$/.test(v)) v = "'" + v; return /[",;\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }; return '\uFEFF' + [kolom].concat(baris).map(function (r) { return r.map(q).join(','); }).join('\r\n'); }
  function norm(h) { return String(h === undefined || h === null ? '' : h).trim().toLowerCase().replace(/\s+/g, '_'); }
  function keObjek(rows) {
    if (!rows.length) return []; var head = rows[0].map(norm), out = [];
    for (var i = 1; i < rows.length; i++) { var r = rows[i] || [], o = {}, ada = false; head.forEach(function (h, j) { if (!h) return; var v = r[j]; if (v === undefined || v === null) v = ''; if (typeof v === 'number' && /^(tgl|tanggal)/.test(h) && v > 20000 && v < 80000) v = new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10); if (typeof v === 'string') v = v.trim(); if (v !== '') ada = true; o[h] = v; }); if (ada) out.push(o); }
    return out;
  }
  function baca(file) {
    var nm = String(file.name || '').toLowerCase();
    if (/\.json$/.test(nm)) return file.text().then(function (t) { var j = JSON.parse(t); return Array.isArray(j) ? j : (j.baris || []); });
    if (/\.xlsx$/.test(nm)) return file.arrayBuffer().then(xlsxBaca).then(keObjek);
    if (/\.(csv|txt)$/.test(nm)) return file.text().then(function (t) { return keObjek(csvParse(t)); });
    return Promise.reject(API.galat('VALIDATION', 'Format tidak didukung. Gunakan .xlsx, .csv, atau .json.'));
  }
  window.Office = { xlsx: { buat: xlsxBuat, baca: xlsxBaca }, csv: { parse: csvParse, buat: csvBuat }, keObjek: keObjek, baca: baca, kol: kol, crc32: crc32 };
})();
