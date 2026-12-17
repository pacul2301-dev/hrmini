/* ikon.js — sprite SVG (gaya garis 24px) tanpa dependensi. Pakai: ik('home') → <svg class="ik"><use href="#i-home"/></svg> */
(function () {
  var P = {
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14c2.8 0 4.5 1.8 4.5 4.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    clipboard: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9z"/><path d="M8.5 12h7M8.5 16h5"/>',
    wallet: '<rect x="2.5" y="6" width="19" height="13" rx="2"/><path d="M2.5 10h19"/><circle cx="17" cy="14.5" r="1.3"/><path d="M5 6l11-3 1.5 3"/>',
    userplus: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6 1.6 0 3 .4 4.2 1.1"/><path d="M18 11v7M14.5 14.5h7"/>',
    file: '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
    book: '<path d="M3 5c3-1.3 6-1.3 9 .5v14c-3-1.8-6-1.8-9-.5z"/><path d="M21 5c-3-1.3-6-1.3-9 .5v14c3-1.8 6-1.8 9-.5z"/>',
    megaphone: '<path d="M3 10v4h3l8 4V6L6 10z"/><path d="M17 9.5a4 4 0 010 5M19.5 7a8 8 0 010 10"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>',
    bell: '<path d="M6 16V11a6 6 0 0112 0v5l2 2H4z"/><path d="M10 21a2 2 0 004 0"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.6 2.6 0 115 .8c0 1.7-2.5 2-2.5 3.7M12 17.5v.1"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
    check: '<path d="M4 12.5l5 5L20 6.5"/>', x: '<path d="M5 5l14 14M19 5L5 19"/>', arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', chevron: '<path d="M9 6l6 6-6 6"/>', undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>',
    login: '<path d="M14 4h5v16h-5"/><path d="M3 12h11M10 8l4 4-4 4"/>', logout: '<path d="M10 4H5v16h5"/><path d="M21 12H10M17 8l4 4-4 4"/>', map: '<path d="M12 21s7-6.2 7-11.5A7 7 0 005 9.5C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v12H4z"/><circle cx="12" cy="13.500" r="3.500"/>', eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', eyeoff: '<path d="M3 3l18 18M10.600 6.100A9.500 9.500 0 0112 6c6 0 10 6 10 6a17 17 0 01-3.200 3.800M6.300 7.300A16 16 0 002 12s4 7 10 7c1.500 0 2.900-.4 4.100-1"/><path d="M9.900 9.900a3 3 0 004.200 4.200"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M4 20h16"/>', upload: '<path d="M12 16V5M7 10l5-5 5 5M4 20h16"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>', alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.1"/>',
    calendar: '<rect x="3.500" y="5" width="17" height="16" rx="2"/><path d="M3.500 10h17M8 3v4M16 3v4M9 15l2 2 4-4"/>', finger: '<path d="M6 11a6 6 0 0112 0v3M9 20c1-2 1-4 1-6a2 2 0 014 0c0 3-.5 5.500-1.500 7M6 15c0 2-.5 3.500-1.500 5M12 11v3M15 17c0 1.500-.3 2.700-1 4"/>', bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>', printer: '<path d="M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z"/>', refresh: '<path d="M20 11a8 8 0 00-14-4L4 9M4 4v5h5M4 13a8 8 0 0014 4l2-2M20 20v-5h-5"/>', shield: '<path d="M12 3l8 3v6c0 5-3.500 8.500-8 9-4.500-.5-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
    qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h3v3h-3zM20 14v6h-3M14 20h.1"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>', phone: '<path d="M5 4h4l2 5-2.500 1.500a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/>', clip: '<path d="M20 11l-8 8a5 5 0 01-7-7l9-9a3.500 3.500 0 015 5l-9 9a2 2 0 01-3-3l8-8"/>', building: '<path d="M4 21V5l8-2v18M12 9l8 2v10M2 21h20M8 9h.1M8 13h.1M8 17h.1M16 15h.1M16 18h.1"/>',
    money: '<rect x="2.500" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.500"/><path d="M6 9v.1M18 15v.1"/>', umbrella: '<path d="M3 12a9 9 0 0118 0z"/><path d="M12 12v7a2 2 0 004 0M12 3v-1"/>', timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.500 2M9 2h6"/>',
    star: '<path d="M12 3l2.800 5.800 6.200.9-4.500 4.400 1.100 6.200L12 17.300 6.400 20.300l1.100-6.200L3 9.700l6.200-.9z"/>', more: '<path d="M5 12h.1M12 12h.1M19 12h.1"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.500v.1"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.400 3.600-7 8-7s8 2.600 8 7"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3.500 6h.1M3.500 12h.1M3.500 18h.1"/>', cloud: '<path d="M7 18a4.500 4.500 0 01-.5-9A6 6 0 0118 10a4 4 0 010 8z"/>', zap: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>', plusbox: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>', grip: '<path d="M9 5h.1M9 12h.1M9 19h.1M15 5h.1M15 12h.1M15 19h.1"/>', moon: '<path d="M20 14A8 8 0 019.500 4a8 8 0 1010.500 10z"/>', link: '<path d="M10 14a4 4 0 005.700 0l3-3a4 4 0 00-5.700-5.700l-1 1"/><path d="M14 10a4 4 0 00-5.700 0l-3 3a4 4 0 005.700 5.700l1-1"/>',
    /* v1.2: editor dokumen */
    rkiri: '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>', rtengah: '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>', rkanan: '<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>', rpenuh: '<path d="M4 6h16M4 10h16M4 14h16M4 18h16"/>',
    dangka: '<path d="M10 6h10M10 12h10M10 18h10"/><path d="M4 4.5h1.2V9M4 9h2.4M4 14.6c.2-1.4 2.4-1.4 2.4 0 0 1-2.4 2-2.4 3.4h2.4"/>', dtitik: '<path d="M10 6h10M10 12h10M10 18h10"/><circle cx="5" cy="6" r="1.2"/><circle cx="5" cy="12" r="1.2"/><circle cx="5" cy="18" r="1.2"/>',
    tabel: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16M15 4v16"/>', garis: '<path d="M3 12h18M8 7h8M8 17h8"/>', redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 000 11H13"/>',
    kode: '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>', hformat: '<path d="M6 5h12M12 5l-3 14"/><path d="M15 15l5 5M20 15l-5 5"/>', tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/>', pesawat: '<path d="M10.5 13.5L3 11l18-8-8 18-2.5-7.5z"/>'
  };
  var s = '<svg xmlns="http://www.w3.org/2000/svg" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true"><defs>';
  Object.keys(P).forEach(function (k) { s += '<symbol id="i-' + k + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' + P[k] + '</symbol>'; });
  s += '</defs></svg>';
  window.ik = function (n, cls) { return '<svg class="ik' + (cls ? ' ' + cls : '') + '" aria-hidden="true" width="20" height="20"><use href="#i-' + (P[n] ? n : 'info') + '"/></svg>'; };
  window.__sprite = s;
  document.addEventListener('DOMContentLoaded', function () { document.body.insertAdjacentHTML('afterbegin', s); });
})();
