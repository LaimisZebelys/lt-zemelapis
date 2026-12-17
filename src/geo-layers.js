// Žemės sluoksniai: geologija, hidrogeologija, naudingosios iškasenos, dirvožemiai, žemės danga.
// Šaltinis – Lietuvos INSPIRE geoportalo WMS paslaugos (Lietuvos geologijos tarnyba, NŽT, EEA CORINE ir kt.).
// Plytelės prašomos tiesiai iš naršyklės (EPSG:3857); paspaudus – GetFeatureInfo.
(function () {
  const BASE = 'https://www.inspire-geoportal.lt/geoserver/';
  const GROUPS = [
    { title: 'Geologija', layers: [
      { ws: 'ge', name: 'GE.GeologicUnit.LithogeneticUnit', label: 'Nuogulos pagal kilmę', hint: 'gruntai: moreniniai, smėlio, durpių ir kt.' },
      { ws: 'ge', name: 'GE.GeologicUnit.BiostratigraphicUnit', label: 'Sluoksniai pagal amžių' },
      { ws: 'ge', name: 'GE.GeomorphologicFeature', label: 'Geomorfologija', hint: 'reljefo formos' },
      { ws: 'ge', name: 'GE.GeologicFault', label: 'Tektoniniai lūžiai' }
    ] },
    { title: 'Požeminis vanduo', layers: [
      { ws: 'ge_hg', name: 'GE.GroundWaterbody', label: 'Požeminio vandens telkiniai' },
      { ws: 'ge_hg', name: 'GE.Aquifer', label: 'Vandeningieji sluoksniai' },
      { ws: 'ge_hg', name: 'GE.Aquitard', label: 'Silpnai laidūs sluoksniai' }
    ] },
    { title: 'Naudingosios iškasenos', layers: [
      { ws: 'mr', name: 'MR.Mine', label: 'Telkiniai ir karjerai' },
      { ws: 'lc', name: 'LC.LandCoverSurfaces.Peatland_2026', label: 'Durpynai (organinės nuogulos)' }
    ] },
    { title: 'Dirvožemiai', layers: [
      { ws: 'so', name: 'SO.SoilBody', label: 'Dirvožemių žemėlapis' },
      { ws: 'lc', name: 'LC.LandCoverSurfaces.SoilErosion_2026', label: 'Dirvožemio erozija' }
    ] },
    { title: 'Žemės danga ir naudojimas', layers: [
      { ws: 'lc', name: 'LC.LandCoverSurfaces.CORINE', label: 'CORINE žemės danga', hint: 'miškai, laukai, užstatyta, pelkės, vandenys' },
      { ws: 'lc', name: 'LC.LandCoverSurfaces.AgriculturalArea_2026', label: 'Žemės ūkio naudmenos' },
      { ws: 'lc', name: 'LC.LandCoverSurfaces.EcoLandscapeElement_2026', label: 'Kraštovaizdžio elementai', hint: 'gyvatvorės, medžių juostos, tvenkiniai' }
    ] }
  ];
  const ALL = GROUPS.flatMap(g => g.layers);
  ALL.forEach(l => l.id = 'geo-' + l.name.replace(/[^A-Za-z0-9]+/g, '-').toLowerCase());
  const R = 20037508.342789244;
  const merc = (lng, lat) => [lng * R / 180, Math.log(Math.tan((90 + lat) * Math.PI / 360)) * R / Math.PI];
  const tileUrl = l => `${BASE}${l.ws}/wms?service=WMS&version=1.1.1&request=GetMap&layers=${l.name}&styles=&format=image/png&transparent=true&srs=EPSG:3857&bbox={bbox-epsg-3857}&width=256&height=256`;
  const legendUrl = l => `${BASE}${l.ws}/ows?service=WMS&version=1.3.0&request=GetLegendGraphic&format=image/png&width=16&height=16&layer=${l.name}&LEGEND_OPTIONS=fontAntiAliasing:true;fontSize:11;fontColor:0xECEBE8;bgColor:0x2B2A28&transparent=false`;
  const SKIP = /^(gml_id|id|fid|objectid|shape|geom|the_geom|inspireid|localid|namespace|versionid|beginlifespanversion|endlifespanversion|validfrom|validto|.*_href|.*uri)$/i;

  window.GeoLayers = function ({ map, root, beforeLayer, esc, showCard, pointRows }) {
    const on = new Set(); let opacity = +(localStorage.getItem('ltz-geo-opacity') || 0.75);
    const failed = new Set();
    root.innerHTML = `<h2>Žemė ir gelmės</h2>
      ${GROUPS.map(g => `<h3 class="geo-h">${g.title}</h3>` + g.layers.map(l => `
        <label class="row"><input type="checkbox" data-geo="${l.id}"> ${l.label}${l.hint ? ` <small>${l.hint}</small>` : ''}</label>`).join('')).join('')}
      <div class="geo-op"><label for="geoOp">Ryškumas</label><input type="range" id="geoOp" min="0.2" max="1" step="0.05" value="${opacity}"><output>${Math.round(opacity * 100)} %</output></div>
      <div id="geoLegend"></div>
      <p class="note" id="geoNote" hidden></p>
      <p class="hint">Paspaudus žemėlapį rodoma, kas yra toje vietoje. Šaltinis – <a href="https://www.inspire-geoportal.lt" target="_blank" rel="noopener">INSPIRE geoportalas</a> (Lietuvos geologijos tarnyba, NMA, NŽT, EEA). Smulkesni sluoksniai matomi tik priartinus.</p>`;
    const $ = s => root.querySelector(s);

    function setLayer(l, show) {
      if (show && !map.getSource(l.id)) {
        map.addSource(l.id, { type: 'raster', tiles: [tileUrl(l)], tileSize: 256, attribution: 'INSPIRE geoportalas (LGT, NMA, NŽT, EEA)' });
        map.addLayer({ id: l.id, type: 'raster', source: l.id, paint: { 'raster-opacity': opacity } }, map.getLayer(beforeLayer) ? beforeLayer : undefined);
      }
      if (map.getLayer(l.id)) map.setLayoutProperty(l.id, 'visibility', show ? 'visible' : 'none');
      show ? on.add(l) : on.delete(l);
      legend();
    }
    function legend() {
      $('#geoLegend').innerHTML = [...on].map(l => `<details class="geo-leg" open><summary>${l.label}</summary><img src="${legendUrl(l)}" alt="Legenda: ${l.label}" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('small'),{textContent:'Legenda nepasiekiama'}))"></details>`).join('');
    }
    root.addEventListener('change', e => {
      const id = e.target.dataset.geo; if (!id) return;
      setLayer(ALL.find(l => l.id === id), e.target.checked);
    });
    root.addEventListener('click', e => e.stopPropagation());
    $('#geoOp').addEventListener('input', e => {
      opacity = +e.target.value; $('.geo-op output').textContent = Math.round(opacity * 100) + ' %';
      localStorage.setItem('ltz-geo-opacity', opacity);
      for (const l of ALL) if (map.getLayer(l.id)) map.setPaintProperty(l.id, 'raster-opacity', opacity);
    });
    map.on('error', e => {
      if (!e.sourceId?.startsWith('geo-') || failed.has(e.sourceId)) return;
      failed.add(e.sourceId);
      const l = ALL.find(x => x.id === e.sourceId);
      const n = $('#geoNote'); n.hidden = false;
      n.textContent = `„${l?.label}“: dalies plytelių gauti nepavyko – geoportalo paslauga gali būti laikinai neprieinama.`;
    });

    // ---------- informacija paspaudus ----------
    function infoUrl(l, lngLat, fmt) {
      const res = 2 * R / (512 * 2 ** map.getZoom()), [x, y] = merc(lngLat.lng, lngLat.lat), h = 50;
      const bbox = [x - h * res, y - h * res, x + h * res, y + h * res].join(',');
      return `${BASE}${l.ws}/wms?service=WMS&version=1.1.1&request=GetFeatureInfo&layers=${l.name}&query_layers=${l.name}&styles=&srs=EPSG:3857&bbox=${bbox}&width=101&height=101&x=50&y=50&feature_count=5&info_format=${encodeURIComponent(fmt)}`;
    }
    const nice = k => k.replace(/^.*[:.]/, '').replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());
    function propsHtml(p) {
      const rows = Object.entries(p).filter(([k, v]) => v != null && v !== '' && typeof v !== 'object' && !SKIP.test(k.replace(/^.*[:.]/, ''))).slice(0, 14);
      return rows.map(([k, v]) => `<div class="kv"><span>${esc(nice(k))}</span><b>${esc(String(v).slice(0, 200))}</b></div>`).join('');
    }
    function click(e) { if (!on.size) return false; query(e); return true; }
    async function query(e) {
      const layers = [...on];
      showCard(`<p class="eyebrow">Žemė ir gelmės</p><h3>Šioje vietoje</h3><div id="geoInfo">${layers.map(l => `<section data-l="${l.id}"><p class="el-h">${l.label}</p><p class="hint">Ieškoma…</p></section>`).join('')}</div>
        <details class="more"><summary>Daugiau informacijos</summary>${pointRows(e.lngLat)}</details>
        <p class="src">Šaltinis: INSPIRE geoportalas (inspire-geoportal.lt).</p>`);
      await Promise.all(layers.map(async l => {
        const sec = document.querySelector(`#geoInfo section[data-l="${l.id}"]`); if (!sec) return;
        const htmlLink = `<a href="${infoUrl(l, e.lngLat, 'text/html')}" target="_blank" rel="noopener">atidaryti geoportalo atsakymą</a>`;
        try {
          const r = await fetch(infoUrl(l, e.lngLat, 'application/json'));
          const j = await r.json();
          const fs = j.features || [];
          sec.innerHTML = `<p class="el-h">${l.label}</p>` + (fs.length ? fs.map(f => propsHtml(f.properties || {})).join('<hr class="geo-hr">') || `<p class="hint">Objektas rastas, bet be aprašymo – ${htmlLink}.</p>` : '<p class="hint">Čia objektų nėra.</p>');
        } catch {
          sec.innerHTML = `<p class="el-h">${l.label}</p><p class="hint">Naršyklė negavo atsakymo tiesiogiai – ${htmlLink}.</p>`;
        }
      }));
    }

    return { click, active: () => on.size > 0 };
  };
})();
