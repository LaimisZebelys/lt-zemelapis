// Žemėlapio ikonėlės: spalvotas skritulys su balta ikonėle (Tabler Icons, MIT licencija, https://tabler.io/icons; „dvaras“ – savas piešinys).
// Priartinus (nuo ICON_Z) taškų sluoksnis tampa permatomas (lieka paspaudimams), o virš jo rodomas ikonėlių sluoksnis <id>-i.
(function () {
  const P = {"baby-carriage": "<path d=\"M6 19a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /> <path d=\"M16 19a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /> <path d=\"M2 5h2.5l1.632 4.897a6 6 0 0 0 5.693 4.103h2.675a5.5 5.5 0 0 0 0 -11h-.5v6\" /> <path d=\"M6 9h14\" /> <path d=\"M9 17l1 -3\" /> <path d=\"M16 14l1 3\" />", "school": "<path d=\"M22 9l-10 -4l-10 4l10 4l10 -4v6\" /> <path d=\"M6 10.6v5.4a6 3 0 0 0 12 0v-5.4\" />", "backpack": "<path d=\"M5 18v-6a6 6 0 0 1 6 -6h2a6 6 0 0 1 6 6v6a3 3 0 0 1 -3 3h-8a3 3 0 0 1 -3 -3\" /> <path d=\"M10 6v-1a2 2 0 1 1 4 0v1\" /> <path d=\"M9 21v-4a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v4\" /> <path d=\"M11 10h2\" />", "palette": "<path d=\"M12 21a9 9 0 0 1 0 -18c4.97 0 9 3.582 9 8c0 1.06 -.474 2.078 -1.318 2.828c-.844 .75 -1.989 1.172 -3.182 1.172h-2.5a2 2 0 0 0 -1 3.75a1.3 1.3 0 0 1 -1 2.25\" /> <path d=\"M7.5 10.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0\" /> <path d=\"M11.5 7.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0\" /> <path d=\"M15.5 10.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0\" />", "tools": "<path d=\"M3 21h4l13 -13a1.5 1.5 0 0 0 -4 -4l-13 13v4\" /> <path d=\"M14.5 5.5l4 4\" /> <path d=\"M12 8l-5 -5l-4 4l5 5\" /> <path d=\"M7 8l-1.5 1.5\" /> <path d=\"M16 12l5 5l-4 4l-5 -5\" /> <path d=\"M16 17l-1.5 1.5\" />", "users": "<path d=\"M5 7a4 4 0 1 0 8 0a4 4 0 1 0 -8 0\" /> <path d=\"M3 19a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2\" /> <path d=\"M16 3.13a4 4 0 0 1 0 7.75\" /> <path d=\"M18 15.15a4 4 0 0 1 3 3.85a2 2 0 0 1 -2 2h-1\" />", "stethoscope": "<path d=\"M6 4h-1a2 2 0 0 0 -2 2v3.5a5.5 5.5 0 0 0 11 0v-3.5a2 2 0 0 0 -2 -2h-1\" /> <path d=\"M8 15a6 6 0 1 0 12 0v-3\" /> <path d=\"M11 3v2\" /> <path d=\"M6 3v2\" /> <path d=\"M18 10a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" />", "building-hospital": "<path d=\"M3 21l18 0\" /> <path d=\"M5 21v-16a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v16\" /> <path d=\"M9 21v-4a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v4\" /> <path d=\"M10 9l4 0\" /> <path d=\"M12 7l0 4\" />", "flame": "<path d=\"M12 10.941c2.333 -3.308 .167 -7.823 -1 -8.941c0 3.395 -2.235 5.299 -3.667 6.706c-1.43 1.408 -2.333 3.294 -2.333 5.588c0 3.704 3.134 6.706 7 6.706c3.866 0 7 -3.002 7 -6.706c0 -1.712 -1.232 -4.403 -2.333 -5.588c-2.084 3.353 -3.257 3.353 -4.667 2.235\" />", "shield": "<path d=\"M12 3a12 12 0 0 0 8.5 3a12 12 0 0 1 -8.5 15a12 12 0 0 1 -8.5 -15a12 12 0 0 0 8.5 -3\" />", "lifebuoy": "<path d=\"M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0\" /> <path d=\"M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0\" /> <path d=\"M15 15l3.35 3.35\" /> <path d=\"M9 15l-3.35 3.35\" /> <path d=\"M5.65 5.65l3.35 3.35\" /> <path d=\"M18.35 5.65l-3.35 3.35\" />", "helicopter-landing": "<path d=\"M3 5a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-14\" /> <path d=\"M9 8l0 8\" /> <path d=\"M9 12l6 0\" /> <path d=\"M15 8l0 8\" />", "building-estate": "<path d=\"M3 21h18\" /> <path d=\"M19 21v-4\" /> <path d=\"M19 17a2 2 0 0 0 2 -2v-2a2 2 0 1 0 -4 0v2a2 2 0 0 0 2 2\" /> <path d=\"M14 21v-14a3 3 0 0 0 -3 -3h-4a3 3 0 0 0 -3 3v14\" /> <path d=\"M9 17v4\" /> <path d=\"M8 13h2\" /> <path d=\"M8 9h2\" />", "home-shield": "<path d=\"M5 12h-2l9 -9l7.636 7.636\" /> <path d=\"M5 12v7a2 2 0 0 0 2 2h5\" /> <path d=\"M9 21v-6a2 2 0 0 1 2 -2h1.5\" /> <path d=\"M22 16c0 4 -2.5 6 -3.5 6s-3.5 -2 -3.5 -6c1 0 2.5 -.5 3.5 -1.5c1 1 2.5 1.5 3.5 1.5\" />", "speakerphone": "<path d=\"M18 8a3 3 0 0 1 0 6\" /> <path d=\"M10 8v11a1 1 0 0 1 -1 1h-1a1 1 0 0 1 -1 -1v-5\" /> <path d=\"M12 8l4.524 -3.77a.9 .9 0 0 1 1.476 .692v12.156a.9 .9 0 0 1 -1.476 .692l-4.524 -3.77h-8a1 1 0 0 1 -1 -1v-4a1 1 0 0 1 1 -1h8\" />", "swimming": "<path d=\"M14 8a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /> <path d=\"M6 11l4 -2l3.5 3l-1.5 2\" /> <path d=\"M3 16.75a2.4 2.4 0 0 0 1 .25a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1a2.4 2.4 0 0 0 1 -.25\" />", "building-bank": "<path d=\"M3 21l18 0\" /> <path d=\"M3 10l18 0\" /> <path d=\"M5 6l7 -3l7 3\" /> <path d=\"M4 10l0 11\" /> <path d=\"M20 10l0 11\" /> <path d=\"M8 14l0 3\" /> <path d=\"M12 14l0 3\" /> <path d=\"M16 14l0 3\" />", "tent": "<path d=\"M11 14l4 6h6l-9 -16l-9 16h6l4 -6\" />", "caravan": "<path d=\"M7 18a2 2 0 1 0 4 0a2 2 0 0 0 -4 0\" /> <path d=\"M11 18h7a2 2 0 0 0 2 -2v-7a2 2 0 0 0 -2 -2h-9.5a5.5 5.5 0 0 0 -5.5 5.5v3.5a2 2 0 0 0 2 2h2\" /> <path d=\"M8 7l7 -3l1 3\" /> <path d=\"M13 11.5a.5 .5 0 0 1 .5 -.5h2a.5 .5 0 0 1 .5 .5v2a.5 .5 0 0 1 -.5 .5h-2a.5 .5 0 0 1 -.5 -.5l0 -2\" /> <path d=\"M20 16h2\" />", "picnic-table": "<path d=\"M16 7l2 9m-10 -9l-2 9m-1 -9h14m2 5h-18\" />", "binoculars": "<path d=\"M4 16a3 3 0 1 0 6 0a3 3 0 1 0 -6 0\" /> <path d=\"M14 16a3 3 0 1 0 6 0a3 3 0 1 0 -6 0\" /> <path d=\"M16.346 9.17l-.729 -1.261c-.16 -.248 -1.056 -.203 -1.117 .091l-.177 1.38\" /> <path d=\"M19.761 14.813l-2.84 -5.133c-.189 -.31 -.592 -.68 -1.421 -.68c-.828 0 -1.5 .448 -1.5 1v6\" /> <path d=\"M7.654 9.17l.729 -1.261c.16 -.249 1.056 -.203 1.117 .091l.177 1.38\" /> <path d=\"M4.239 14.813l2.84 -5.133c.189 -.31 .592 -.68 1.421 -.68c.828 0 1.5 .448 1.5 1v6\" /> <path d=\"M10 12h4v2h-4l0 -2\" />", "building-lighthouse": "<path d=\"M12 3l2 3l2 15h-8l2 -15l2 -3\" /> <path d=\"M8 9l8 0\" /> <path d=\"M3 11l2 -2l-2 -2\" /> <path d=\"M21 11l-2 -2l2 -2\" />", "home": "<path d=\"M5 12l-2 0l9 -9l9 9l-2 0\" /> <path d=\"M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-7\" /> <path d=\"M9 21v-6a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v6\" />", "walk": "<path d=\"M11 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /> <path d=\"M7 21l3 -4\" /> <path d=\"M16 21l-2 -4l-3 -3l1 -6\" /> <path d=\"M6 12l2 -3l4 -1l3 3l3 1\" />", "car-crash": "<path d=\"M8 17a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /> <path d=\"M7 6l4 5h1a2 2 0 0 1 2 2v4h-2m-4 0h-5m0 -6h8m-6 0v-5m2 0h-4\" /> <path d=\"M14 8v-2\" /> <path d=\"M19 12h2\" /> <path d=\"M17.5 15.5l1.5 1.5\" /> <path d=\"M17.5 8.5l1.5 -1.5\" />", "building-castle": "<path d=\"M15 19v-2a3 3 0 0 0 -6 0v2a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1v-14h4v3h3v-3h4v3h3v-3h4v14a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1\" /> <path d=\"M3 11l18 0\" />", "building-church": "<path d=\"M3 21l18 0\" /> <path d=\"M10 21v-4a2 2 0 0 1 4 0v4\" /> <path d=\"M10 5l4 0\" /> <path d=\"M12 3l0 5\" /> <path d=\"M6 21v-7m-2 2l8 -8l8 8m-2 -2v7\" />", "crown": "<path d=\"M12 6l4 6l5 -4l-2 10h-14l-2 -10l5 4l4 -6\" />", "dvaras": "<path d=\"M3 20h18\"/><path d=\"M4 20v-8h16v8\"/><path d=\"M3.5 12h17\"/><path d=\"M8 12l4 -4l4 4\"/><path d=\"M10 20v-4h4v4\"/><path d=\"M6 14.5v2\"/><path d=\"M18 14.5v2\"/><path d=\"M12 5v1\"/>"};
  const comp = new Map();
  const maps = new WeakSet();
  const loading = new Set();
  function add(map, id, name, color) {
    if (loading.has(id) || map.hasImage(id)) return; loading.add(id);
    const S = 64, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
    g.beginPath(); g.arc(S / 2, S / 2, 29, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
    g.beginPath(); g.arc(S / 2, S / 2, 25.5, 0, Math.PI * 2); g.fillStyle = color; g.fill();
    // piešiama iš karto (Path2D), kad MapLibre negautų „trūksta paveikslėlio“
    g.save(); g.translate((S - 34) / 2, (S - 34) / 2); g.scale(34 / 24, 34 / 24);
    g.strokeStyle = '#fff'; g.lineWidth = 2.1; g.lineCap = 'round'; g.lineJoin = 'round';
    for (const m of (P[name] || P.home).matchAll(/d="([^"]+)"/g)) g.stroke(new Path2D(m[1]));
    g.restore();
    loading.delete(id); if (!map.hasImage(id)) map.addImage(id, g.getImageData(0, 0, S, S), { pixelRatio: 2 });
  }
  function ensure(map) {
    if (maps.has(map)) return; maps.add(map);
    const slp = map.setLayoutProperty.bind(map), sf = map.setFilter.bind(map);
    map.setLayoutProperty = (id, k, v, o) => { const r = slp(id, k, v, o); const c = comp.get(id); if (c && k === 'visibility' && map.getLayer(c)) slp(c, k, v, o); return r; };
    map.setFilter = (id, f, o) => { const r = sf(id, f, o); const c = comp.get(id); if (c && map.getLayer(c)) sf(c, f, o); return r; };
    map.on('styleimagemissing', e => { const m = /^ltico:([\w-]+):([0-9a-f]{6})$/.exec(e.id); if (m) add(map, e.id, m[1], '#' + m[2]); });
  }
  const idOf = (name, col) => `ltico:${name}:${String(col).replace('#', '').toLowerCase().slice(0, 6)}`;
  // kinds – { reikšmė: [ikonėlė, spalva] } pagal savybę key; arba one – [ikonėlė, spalva] visiems
  function attach(map, layerId, { key = 'k', kinds, one, z = 12 } = {}) {
    if (!map.getLayer(layerId)) return;
    ensure(map);
    const L = map.getLayer(layerId), id = layerId + '-i';
    if (map.getLayer(id)) return id;
    const img = one ? idOf(...one) : ['match', ['to-string', ['get', key]], ...Object.entries(kinds).flatMap(([k, [n, c]]) => [k, idOf(n, c)]), idOf('home', '#777777')];
    (one ? [one] : Object.values(kinds)).forEach(([n, c]) => add(map, idOf(n, c), n, c.length > 7 ? c.slice(0, 7) : c));
    const f = map.getFilter(layerId);
    const vis = map.getLayoutProperty(layerId, 'visibility') || 'visible';
    map.addLayer({ id, type: 'symbol', source: L.source, minzoom: Math.max(z, L.minzoom || 0), ...(f ? { filter: f } : {}),
      layout: { visibility: vis, 'icon-image': img, 'icon-size': ['interpolate', ['linear'], ['zoom'], z, 0.7, 16, 0.95], 'icon-allow-overlap': true, 'icon-ignore-placement': true } });
    const step = ['step', ['zoom'], 1, z, 0];
    map.setPaintProperty(layerId, 'circle-opacity', step); map.setPaintProperty(layerId, 'circle-stroke-opacity', step);
    comp.set(layerId, id);
    return id;
  }
  // legendai: mažas apskritimas su ikonėle (HTML)
  const html = (name, color, px = 16) => `<svg class="lt-ico" width="${px}" height="${px}" viewBox="-3 -3 30 30" aria-hidden="true"><circle cx="12" cy="12" r="14.5" fill="#fff"/><circle cx="12" cy="12" r="13" fill="${color}"/><g transform="translate(3.5 3.5) scale(.71)" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${P[name] || P.home}</g></svg>`;
  // herbas skydelyje: balta apvali plokštelė su giminės spalvos apvadu; kol herbas kraunasi (ar neįkeliamas) – pirmoji raidė
  // herbo paveikslėlio adresas: tiesioginė Commons miniatiūra, jei neįsikrauna – paieška Commons pagal pavadinimą (q)
  const src = {}, resolving = {};
  const loadImg = u => new Promise((ok, no) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => ok(im); im.onerror = no; im.src = u; });
  function resolve(key, url, q) {
    return resolving[key] ||= (async () => {
      const tries = url ? [...new Set([url.replace(/\/\d+px-/, '/250px-'), url])] : [];
      for (const u of tries) { try { const im = await loadImg(u); src[key] = u; return im; } catch { } }
      if (!q) return null;
      try {
        const api = 'https://commons.wikimedia.org/w/api.php?origin=*&format=json&action=query&generator=search&gsrnamespace=6&gsrlimit=6&prop=imageinfo&iiprop=url&iiurlwidth=250&gsrsearch=' + encodeURIComponent('intitle:"' + q + '"');
        const j = await fetch(api).then(r => r.json());
        const pages = Object.values(j.query?.pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
        const want = q.toLowerCase();
        const pg = pages.find(p => p.title.toLowerCase().replace(/^file:/, '').replace(/\.(svg|png)$/, '') === want) || pages.find(p => p.title.toLowerCase().includes(want));
        const u = pg?.imageinfo?.[0]?.thumburl; if (!u) return null;
        const im = await loadImg(u); src[key] = u; return im;
      } catch { return null; }
    })();
  }
  function herb(map, id, url, color, letter, q) {
    if (map.hasImage(id)) return;
    // be fono – vien herbas (didelės raiškos, kad priartinus matytųsi detalės); kol neįkeltas – giminės spalvos skritulys su raide
    const S = 192, draw = im => { const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
      if (im) { const k = Math.min((S - 8) / im.width, (S - 8) / im.height), w = im.width * k, h = im.height * k;
        g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 6; g.drawImage(im, (S - w) / 2, (S - h) / 2, w, h); }
      else { g.beginPath(); g.arc(S / 2, S / 2, 44, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 10; g.strokeStyle = color; g.stroke();
        g.fillStyle = color; g.font = '700 44px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(letter, S / 2, S / 2 + 2); }
      return g.getImageData(0, 0, S, S); };
    // greitis: paruoštas herbas laikomas naršyklėje (localStorage) – kitą kartą rodomas iškart, be Commons užklausų
    const CK = 'ltz-herb1-' + id;
    let cached = null; try { cached = localStorage.getItem(CK); } catch { }
    if (cached) { const d = new Image(); d.onload = () => { const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.drawImage(d, 0, 0);
        try { map.hasImage(id) ? map.updateImage(id, g.getImageData(0, 0, S, S)) : map.addImage(id, g.getImageData(0, 0, S, S), { pixelRatio: 2 }); } catch { } };
      d.src = cached; src[id] = cached; }
    if (!map.hasImage(id)) map.addImage(id, draw(null), { pixelRatio: 2 });
    if (cached) return;
    resolve(id, url, q).then(im => { if (!im) return; try { const data = draw(im); map.updateImage(id, data);
      try { const c = document.createElement('canvas'); c.width = c.height = S; c.getContext('2d').putImageData(data, 0, 0); localStorage.setItem(CK, c.toDataURL('image/webp', 0.9)); } catch { }
      document.dispatchEvent(new CustomEvent('lt-herb', { detail: id })); } catch { } });
  }
  window.LtIcons = { attach, html, herb, herbSrc: k => src[k], names: Object.keys(P) };
})();
