// Žemės sluoksniai: geologija, hidrogeologija, naudingosios iškasenos, dirvožemiai, žemės danga.
// Šaltinis – Lietuvos INSPIRE geoportalo WMS paslaugos (Lietuvos geologijos tarnyba, NŽT, EEA CORINE ir kt.).
// Geoportalas nesiunčia CORS antraščių, todėl WebGL plytelių naudoti negalima: vaizdas rodomas kaip
// <img> per visą matomą žemėlapio plotą (GetMap) ir perpiešiamas sustojus. Informacija paspaudus –
// iš iš anksto paruoštų duomenų (data/zeme/, scripts/zeme-duomenys.py); didžiuliams sluoksniams – nuoroda į geoportalą.
(function () {
  const BASE = 'https://www.inspire-geoportal.lt/geoserver/';
  const GROUPS = [
    { title: 'Geologija', layers: [
      { ws: 'ge', name: 'GE.GeologicUnit.LithogeneticUnit', label: 'Paviršiaus nuogulos (gruntai)', hint: 'kvartero geologinis žemėlapis 1:200 000', local: 'litho' },
      { ws: 'ge', name: 'GE.GeologicUnit.BiostratigraphicUnit', label: 'Prekvartero uolienos', hint: 'senesni sluoksniai po kvarteru, pagal amžių', local: 'bio' },
      { ws: 'ge', name: 'GE.GeomorphologicFeature', label: 'Geomorfologija', hint: 'reljefo formos ir jų kilmė', local: 'geom' },
      { ws: 'ge', name: 'GE.GeologicFault', label: 'Tektoniniai lūžiai' }
    ] },
    { title: 'Požeminis vanduo', layers: [
      { ws: 'ge_hg', name: 'GE.GroundWaterbody', label: 'Požeminio vandens telkiniai', local: 'gwb' },
      { ws: 'ge_hg', name: 'GE.Aquifer', label: 'Vandeningieji sluoksniai', local: 'aquifer' },
      { ws: 'ge_hg', name: 'GE.Aquitard', label: 'Silpnai laidūs sluoksniai', local: 'aquitard' }
    ] },
    { title: 'Naudingosios iškasenos', layers: [
      { ws: 'mr', name: 'MR.Mine', label: 'Karjerų tankumas', hint: 'karjerų skaičius 10 km gardelėse' },
      { ws: 'lc', name: 'LC.LandCoverSurfaces.Peatland_2026', label: 'Durpžemiai (organinės nuogulos)', minzoom: 10 }
    ] },
    { title: 'Dirvožemiai', layers: [
      { ws: 'so', name: 'SO.SoilBody', label: 'Dirvožemių žemėlapis', minzoom: 11 },
      { ws: 'lc', name: 'LC.LandCoverSurfaces.SoilErosion_2026', label: 'Dirvožemio erozija', minzoom: 11 }
    ] },
    { title: 'Žemės danga ir naudojimas', layers: [
      { ws: 'lc', name: 'LC.LandCoverSurfaces.CORINE', label: 'CORINE žemės danga', hint: 'miškai, laukai, užstatyta, pelkės, vandenys (2018)', local: 'corine' },
      { ws: 'lc', name: 'LC.LandCoverSurfaces.AgriculturalArea_2026', label: 'Žemės ūkio naudmenos', minzoom: 11 },
      { ws: 'lc', name: 'LC.LandCoverSurfaces.EcoLandscapeElement_2026', label: 'Kraštovaizdžio elementai', hint: 'gyvatvorės, medžių juostos, tvenkiniai', minzoom: 11 }
    ] }
  ];
  const ALL = GROUPS.flatMap(g => g.layers);
  ALL.forEach(l => l.id = 'geo-' + l.name.replace(/[^A-Za-z0-9]+/g, '-').toLowerCase());
  const R = 20037508.342789244;
  const merc = (lng, lat) => [lng * R / 180, Math.log(Math.tan((90 + lat) * Math.PI / 360)) * R / Math.PI];
  const unmerc = (x, y) => [x / R * 180, Math.atan(Math.exp(y / R * Math.PI)) * 360 / Math.PI - 90];
  const legendUrl = l => `${BASE}${l.ws}/ows?service=WMS&version=1.3.0&request=GetLegendGraphic&format=image/png&width=16&height=16&layer=${l.name}&LEGEND_OPTIONS=fontAntiAliasing:true;fontSize:11;fontColor:0xECEBE8;bgColor:0x2B2A28&transparent=false`;
  const T = window.GEO_LT || {};
  const tr1 = (field, x) => T[field]?.[x] ?? T.any?.[x] ?? x;
  const tr = (field, v) => !v ? '' : (T[field]?.[v] ?? T.any?.[v] ?? v.split(',').map(x => tr1(field, x.trim())).join(', '));
  const FIELD_LT = {
    material_title: 'Nuogulos', eventenvironment_title: 'Susidarymo aplinka', eventprocess_title: 'Procesas',
    oldernamedage_title: 'Amžius (nuo)', youngernamedage_title: 'Amžius (iki)', naturalgeomorphologicfeaturetype_title: 'Reljefo tipas',
    localid: 'Kodas', conditionofgroundwaterbody_title: 'Būklė', mineralization_title: 'Mineralizacija', description: 'Aprašymas', class_href: 'Žemės danga'
  };

  window.GeoLayers = function ({ map, root, esc, showCard, pointRows }) {
    const on = new Set(); let opacity = +(localStorage.getItem('ltz-geo-opacity') || 0.75);
    const local = {}; // id → Promise({fields, values, features})
    root.innerHTML = `<h2>Žemė ir gelmės</h2>
      ${GROUPS.map(g => `<details class="geo-grp"><summary>${g.title} <span class="geo-n"></span></summary>` + g.layers.map(l => `
        <label class="row"><input type="checkbox" data-geo="${l.id}"> ${l.label}${l.hint || l.minzoom ? ` <small>${[l.hint, l.minzoom ? `matoma priartinus (nuo ${l.minzoom} mastelio)` : ''].filter(Boolean).join(' · ')}</small>` : ''}</label>`).join('') + '</details>').join('')}
      <div class="geo-op"><label for="geoOp">Ryškumas</label><input type="range" id="geoOp" min="0.2" max="1" step="0.05" value="${opacity}"><output>${Math.round(opacity * 100)} %</output></div>
      <div id="geoLegend"></div>
      <p class="note" id="geoNote" hidden></p>
      <p class="hint">Paspaudus žemėlapį rodoma, kas yra toje vietoje. Šaltinis – <a href="https://www.inspire-geoportal.lt" target="_blank" rel="noopener">INSPIRE geoportalas</a> (Lietuvos geologijos tarnyba, NMA, NŽT, EEA).</p>`;
    const $ = s => root.querySelector(s);

    // ---------- vaizdas: <img> virš žemėlapio ----------
    const box = document.createElement('div'); box.className = 'geo-overlay';
    map.getCanvasContainer().insertBefore(box, map.getCanvas().nextSibling);
    const imgs = new Map(); // id → {el, bbox}
    function place(o) {
      if (!o.bbox) return;
      const [x0, y0, x1, y1] = o.bbox;
      const a = map.project(unmerc(x0, y1)), b = map.project(unmerc(x1, y0));
      Object.assign(o.el.style, { left: a.x + 'px', top: a.y + 'px', width: (b.x - a.x) + 'px', height: (b.y - a.y) + 'px' });
    }
    const flat = () => Math.abs(map.getPitch()) < 0.5 && Math.abs(map.getBearing()) < 0.5;
    const note = (txt, err) => { const n = $('#geoNote'); n.hidden = !txt; n.textContent = txt || ''; n.dataset.err = err ? 1 : ''; };
    let reqT;
    function refresh() {
      clearTimeout(reqT);
      reqT = setTimeout(() => {
        if (!on.size) return;
        if (!flat()) { box.hidden = true; note('Žemės sluoksniai rodomi tik žiūrint tiesiai iš viršaus (be pakreipimo ir pasukimo).'); return; }
        box.hidden = false; if (!$('#geoNote').dataset.err) note('');
        const c = map.getCanvas(), w = c.clientWidth, h = c.clientHeight, k = Math.min(2, window.devicePixelRatio || 1);
        const b = map.getBounds(), [x0, y0] = merc(b.getWest(), b.getSouth()), [x1, y1] = merc(b.getEast(), b.getNorth());
        const bbox = [x0, y0, x1, y1];
        for (const l of on) {
          const o = imgs.get(l.id);
          if (l.minzoom && map.getZoom() < l.minzoom) { o.el.hidden = true; continue; }
          const url = `${BASE}${l.ws}/wms?service=WMS&version=1.1.1&request=GetMap&layers=${l.name}&styles=&format=image/png&transparent=true&srs=EPSG:3857&bbox=${bbox.join(',')}&width=${Math.round(w * k)}&height=${Math.round(h * k)}`;
          const im = new Image();
          im.onload = () => { if (!on.has(l)) return; o.el.src = im.src; o.bbox = bbox; o.el.hidden = false; place(o); };
          im.onerror = () => note(`„${l.label}“: geoportalas vaizdo negrąžino – gali būti laikinai neprieinamas.`, true);
          im.src = url;
        }
      }, 250);
    }
    map.on('move', () => imgs.forEach(place));
    map.on('moveend', refresh);
    map.on('resize', refresh);

    function setLayer(l, show) {
      if (show) {
        if (!imgs.has(l.id)) { const el = document.createElement('img'); el.alt = ''; el.hidden = true; el.style.opacity = opacity; imgs.set(l.id, { el, bbox: null }); }
        on.add(l);
        // tvarka: viršutinis meniu sluoksnis – virš kitų
        [...ALL].filter(x => on.has(x)).reverse().forEach(x => box.append(imgs.get(x.id).el));
        if (l.local) loadLocal(l.local);
      } else { on.delete(l); const o = imgs.get(l.id); if (o) { o.el.remove(); o.el.hidden = true; o.bbox = null; } }
      root.querySelectorAll('.geo-grp').forEach(d => { const n = d.querySelectorAll('input:checked').length; d.querySelector('.geo-n').textContent = n || ''; });
      note(''); legend(); refresh();
    }
    function legend() {
      $('#geoLegend').innerHTML = [...on].map(l => `<details class="geo-leg"><summary>Legenda: ${l.label}</summary><img src="${legendUrl(l)}" alt="Legenda: ${l.label}" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('small'),{textContent:'Legenda nepasiekiama'}))"></details>`).join('');
    }
    root.addEventListener('change', e => { const id = e.target.dataset.geo; if (id) setLayer(ALL.find(l => l.id === id), e.target.checked); });
    $('#geoOp').addEventListener('input', e => {
      opacity = +e.target.value; $('.geo-op output').textContent = Math.round(opacity * 100) + ' %';
      localStorage.setItem('ltz-geo-opacity', opacity);
      imgs.forEach(o => o.el.style.opacity = opacity);
    });

    // ---------- informacija paspaudus ----------
    async function gz(url) {
      const r = await fetch(url); if (!r.ok) throw new Error(r.status);
      return JSON.parse(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text());
    }
    function loadLocal(id) { return local[id] ||= gz(`data/zeme/${id}.json.gz`).catch(() => { delete local[id]; return null; }); }
    const inside = (g, pt) => { try { return turf.booleanPointInPolygon(pt, g); } catch { return false; } };
    function lookup(d, lngLat) {
      const pt = [lngLat.lng, lngLat.lat], hits = [];
      for (const f of d.features) {
        const b = f.b; if (pt[0] < b[0] || pt[0] > b[2] || pt[1] < b[1] || pt[1] > b[3]) continue;
        if (inside(f.g, pt)) hits.push(f);
        if (hits.length >= 4) break;
      }
      return hits.map(f => d.fields.map((k, i) => [k, d.values[i][f.p[i]]]).filter(([, v]) => v));
    }
    const rows = kv => kv.map(([k, v]) => `<div class="kv"><span>${esc(FIELD_LT[k] || k)}</span><b>${esc(tr(k, v))}</b></div>`).join('');
    function infoUrl(l, lngLat) {
      const res = 2 * R / (512 * 2 ** map.getZoom()), [x, y] = merc(lngLat.lng, lngLat.lat), h = 50;
      const bbox = [x - h * res, y - h * res, x + h * res, y + h * res].join(',');
      return `${BASE}${l.ws}/wms?service=WMS&version=1.1.1&request=GetFeatureInfo&layers=${l.name}&query_layers=${l.name}&styles=&srs=EPSG:3857&bbox=${bbox}&width=101&height=101&x=50&y=50&feature_count=5&info_format=text/html`;
    }
    function click(e) { if (!on.size) return false; query(e); return true; }
    async function query(e) {
      const layers = [...on];
      showCard(`<p class="eyebrow">Žemė ir gelmės</p><h3>Šioje vietoje</h3><div id="geoInfo">${layers.map(l => `<section data-l="${l.id}"><p class="el-h">${l.label}</p><p class="hint">${l.local ? 'Ieškoma…' : ''}</p></section>`).join('')}</div>
        <details class="more"><summary>Daugiau informacijos</summary>${pointRows(e.lngLat)}</details>
        <p class="src">Šaltinis: INSPIRE geoportalas (inspire-geoportal.lt): Lietuvos geologijos tarnyba, NMA, NŽT, EEA.</p>`);
      for (const l of layers) {
        const sec = document.querySelector(`#geoInfo section[data-l="${l.id}"]`); if (!sec) continue;
        const link = `<a href="${infoUrl(l, e.lngLat)}" target="_blank" rel="noopener">geoportalo duomenys apie šią vietą ↗</a>`;
        if (!l.local) { sec.innerHTML = `<p class="el-h">${l.label}</p><p class="hint">${link}</p>`; continue; }
        const d = await loadLocal(l.local);
        if (!d) { sec.innerHTML = `<p class="el-h">${l.label}</p><p class="hint">Duomenys neįkelti – ${link}</p>`; continue; }
        const hits = lookup(d, e.lngLat);
        sec.innerHTML = `<p class="el-h">${l.label}</p>` + (hits.length ? hits.map(rows).join('<hr class="geo-hr">') : '<p class="hint">Šioje vietoje objektų nėra.</p>');
      }
    }

    return { click, active: () => on.size > 0 };
  };
})();
