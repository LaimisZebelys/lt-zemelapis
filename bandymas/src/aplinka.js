// Aplinkos kokybė: triukšmas ir oro tarša (meniu Gamta → „Triukšmas ir oro tarša“).
//   Triukšmas – strateginiai triukšmo žemėlapiai visai Lietuvai (NVSC, INSPIRE; 4 etapas: 2022 m. pagal 2021 m. situaciją,
//     galioja 2023–2028): pagrindiniai keliai ir geležinkeliai visoje šalyje, Vilniaus, Kauno, Klaipėdos ir Šiaulių
//     aglomeracijose – gatvės, geležinkeliai, pramonė, oro uostai. Paruošta: scripts/triuksmas.py → data/triuksmas/triuksmas.pmtiles
//     (sluoksnis „t“: s – šaltinis, i – d Ldvn / n Lnakties, v – klasės apačia dB).
//   Oro tarša – Vilniaus miesto sklaidos modeliavimas (AAA, ADMS-Urban; 2018–2021 ir 2025 m. prognozė) ir
//     AAA foninių koncentracijų stotys (2025 m. vidurkiai).
// Tas pats modulis duoda reikšmes ataskaitai: Aplinka.noiseAt(poly), Aplinka.noiseShapes(area), Aplinka.airAt(poly).
(function () {
  const NOISE_URL = 'data/triuksmas/triuksmas.pmtiles';
  // šaltiniai: [pavadinimas, ribinė vertė Ldvn, Lnakties]; grupės – junginėjamos legendoje
  const SRC = {
    mr: { label: 'Pagrindiniai keliai', lim: [65, 55], g: 'road' },
    ar: { label: 'Miesto gatvės ir keliai', lim: [65, 55], g: 'road' },
    mg: { label: 'Pagrindiniai geležinkeliai', lim: [65, 55], g: 'rail' },
    ag: { label: 'Miesto geležinkelis', lim: [65, 55], g: 'rail' },
    ap: { label: 'Pramonė (miestuose)', lim: [55, 45], g: 'ind' },
    ao: { label: 'Oro uostas', lim: [65, 55], g: 'air' }
  };
  const GROUPS = { road: 'Keliai ir gatvės', rail: 'Geležinkeliai', ind: 'Pramonė', air: 'Oro uostai' };
  // dB klasės ir spalvos – kaip šaltinio žemėlapiuose (HN 33 strateginio kartografavimo spalvų skalė)
  const DB = [[35, '#38a800'], [40, '#267300'], [45, '#ffff00'], [50, '#a87000'], [55, '#ffaa00'], [60, '#ff0000'], [65, '#a80000'], [70, '#c300ff'], [75, '#73b2ff'], [80, '#004ca8']];
  const dbColor = v => (DB.slice().reverse().find(d => v >= d[0]) || [0, '#c0ffc0'])[1];
  const VLN = [25.02, 54.57, 25.48, 54.84];   // Vilniaus aglomeracijos duomenų ribos (apytiksliai)

  // ---- oro tarša: Vilniaus modeliavimas (ArcGIS Online, Vilniaus planas / AAA) ----
  const AIR_FS = 'https://services1.arcgis.com/usA3lHW20rGU6glp/arcgis/rest/services/OROTARSA_GRID_Publishing1/FeatureServer/';
  const AIR = {
    no2: { label: 'Azoto dioksidas NO₂', unit: 'µg/m³', lim: 40, lim30: 20, ids: { 2018: 21, 2019: 11, 2020: 38, 2021: 50, 2025: 1 } },
    kd10: { label: 'Kietosios dalelės KD₁₀', unit: 'µg/m³', lim: 40, lim30: 20, ids: { 2018: 23, 2019: 13, 2020: 36, 2021: 48, 2025: 3 } },
    kd25: { label: 'Smulkiosios dalelės KD₂,₅', unit: 'µg/m³', lim: 25, lim30: 10, ids: { 2018: 25, 2019: 15, 2020: 41, 2021: 46, 2025: 40 } },
    bap: { label: 'Benzo(a)pirenas', unit: 'ng/m³', lim: 1, lim30: 1, ids: { 2018: 29, 2019: 19, 2020: 30, 2021: 42, 2025: 9 } }
  };
  const AIR_YEARS = [2021, 2020, 2019, 2018, 2025];
  // AAA foninės koncentracijos 2025 m. (vidutinės metinės, µg/m³): KD10, KD2,5, NO2 – tik stotys, kuriose matuojami visi trys
  const STATIONS = [
    ['Vilnius, Žirmūnai', 54.715264, 25.289411, 20.7, 10.8, 31.9], ['Kaunas, Dainava', 54.91673, 23.983042, 21.4, 14.0, 21.1],
    ['Kaunas, Noreikiškės', 54.883559, 23.835927, 18.2, 11.2, 8.2], ['Klaipėda, Šilutės pl.', 55.690008, 21.179245, 16.7, 10.7, 20.9],
    ['Šiauliai', 55.937826, 23.308273, 16.4, 8.3, 19.0], ['Panevėžys, centras', 55.725006, 24.365555, 16.2, 10.9, 13.0],
    ['Mažeikiai', 56.30962, 22.331407, 14.4, 10.1, 6.2], ['Jonava', 55.072194, 24.284829, 18.3, 12.9, 10.4],
    ['Kėdainiai', 55.280014, 23.957866, 16.2, 10.9, 7.6], ['Žemaitija (foninė kaimo stotis)', 56.008342, 21.886903, 10.7, 7.4, 4.6]
  ].map(([n, la, lo, kd10, kd25, no2]) => ({ n, c: [lo, la], kd10, kd25, no2 }));
  const AAA_URL = 'https://aaa.lrv.lt/lt/veiklos-sritys/oras/';

  const rendererCache = {}, gjCache = {};
  async function airRenderer(id) {
    return rendererCache[id] ||= fetch(AIR_FS + id + '?f=json').then(r => r.json()).then(j => {
      const r = j.drawingInfo?.renderer, infos = r?.uniqueValueInfos || [];
      return infos.map(v => ({ v: v.value, label: v.label || v.value, color: `rgb(${(v.symbol?.color || [128, 128, 128]).slice(0, 3).join(',')})` }));
    }).catch(e => { delete rendererCache[id]; throw e; });
  }
  async function airGeojson(id) {
    return gjCache[id] ||= (async () => {
      const feats = []; let off = 0;
      for (let i = 0; i < 10; i++) {
        const q = new URLSearchParams({ where: '1=1', outFields: 'KONCGRUP', outSR: '4326', geometryPrecision: '6', resultOffset: String(off), resultRecordCount: '2000', f: 'geojson' });
        const j = await (await fetch(AIR_FS + id + '/query?' + q)).json();
        if (j.error) throw new Error(j.error.message || 'klaida');
        feats.push(...(j.features || [])); off += (j.features || []).length;
        if (!j.properties?.exceededTransferLimit && !j.exceededTransferLimit) break;
      }
      return { type: 'FeatureCollection', features: feats };
    })().catch(e => { delete gjCache[id]; throw e; });
  }
  // klasės užrašas „10-19“, „<= 10“, „>40 Ribine verte“ → skaičius (viršutinė riba)
  const grpVal = s => { const m = String(s || '').match(/(\d+(?:[.,]\d+)?)(?:\s*-\s*(\d+(?:[.,]\d+)?))?/); if (!m) return null; const a = parseFloat(m[1].replace(',', '.')), b = m[2] ? parseFloat(m[2].replace(',', '.')) : null; return { lo: /^\s*</.test(s) ? 0 : a, hi: b ?? (/^\s*>/.test(s) ? null : a), txt: String(s).replace(/Ribine verte/i, '(ribinė vertė)').trim() }; };

  async function arcQuery(base, params) {
    const r = await fetch(base + '/query', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ f: 'json', ...params }) });
    const j = await r.json(); if (j.error) throw new Error(j.error.message || 'užklausos klaida'); return j;
  }

  window.Aplinka = function ({ map, root, esc, fmt, showCard, beforeLayer }) {
    const st = { noise: false, ind: 'd', grp: { road: true, rail: true, ind: true, air: true }, air: false, pol: 'no2', year: 2021 };
    const before = () => map.getLayer(beforeLayer) ? beforeLayer : undefined;
    root.insertAdjacentHTML('beforeend', `<details class="geo-grp" id="envGrp"><summary>Triukšmas ir oro tarša <span class="geo-n"></span></summary>
      <label class="row"><input type="checkbox" id="lyr-noise"> <b>Triukšmo žemėlapiai</b> <small>visa Lietuva: pagrindiniai keliai ir geležinkeliai, Vilnius, Kaunas, Klaipėda, Šiauliai</small></label>
      <label class="row"><input type="checkbox" id="lyr-air"> <b>Oro tarša</b> <small>NO₂, kietosios dalelės – Vilniaus modeliavimas ir AAA stotys</small></label>
      <p class="hint" style="margin:2px 0 8px">Strateginiai triukšmo žemėlapiai sudaromi pagrindiniams keliams (> 3 mln. automobilių per metus) ir geležinkeliams visoje šalyje bei keturiems didžiausiems miestams – jų gatvėms, geležinkeliui, pramonei ir oro uostui. Vietinių gatvių mažesniuose miestuose žemėlapiuose nėra.</p></details>`);
    const $n = root.querySelector('#lyr-noise'), $a = root.querySelector('#lyr-air'), grp = root.querySelector('#envGrp');
    const count = () => { const n = (st.noise ? 1 : 0) + (st.air ? 1 : 0); grp.querySelector('.geo-n').textContent = n ? `(${n})` : ''; };

    // ---- triukšmas: vektorinės plytelės (visa Lietuva) ----
    const noiseFilter = () => ['all', ['==', ['get', 'i'], st.ind], ['in', ['get', 's'], ['literal', Object.keys(SRC).filter(k => st.grp[SRC[k].g])]]];
    function noiseLayers() {
      if (!st.noise) { if (map.getLayer('env-noise')) map.setLayoutProperty('env-noise', 'visibility', 'none'); return; }
      if (!map.getSource('env-noise')) {
        map.addSource('env-noise', { type: 'vector', url: 'pmtiles://' + new URL(NOISE_URL, document.baseURI).href, attribution: 'Triukšmo žemėlapiai: NVSC (INSPIRE)' });
        map.addLayer({ id: 'env-noise', type: 'fill', source: 'env-noise', 'source-layer': 't', minzoom: 8,
          layout: { 'fill-sort-key': ['get', 'v'] },
          paint: { 'fill-color': ['step', ['get', 'v'], DB[0][1], ...DB.slice(1).flatMap(([v, c]) => [v, c])], 'fill-opacity': 0.55, 'fill-antialias': false } }, before());
      }
      map.setFilter('env-noise', noiseFilter());
      map.setLayoutProperty('env-noise', 'visibility', 'visible');
    }
    // ---- oro tarša ----
    let airReq = 0;
    async function airLayer() {
      const my = ++airReq, id = AIR[st.pol].ids[st.year];
      if (!st.air) { ['env-air', 'env-air-st', 'env-air-stl'].forEach(l => map.getLayer(l) && map.setLayoutProperty(l, 'visibility', 'none')); return; }
      if (!map.getSource('env-st')) {
        map.addSource('env-st', { type: 'geojson', data: { type: 'FeatureCollection', features: STATIONS.map((s, i) => ({ type: 'Feature', id: i, properties: { n: s.n, i }, geometry: { type: 'Point', coordinates: s.c } })) } });
        map.addLayer({ id: 'env-air-st', type: 'circle', source: 'env-st', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 6, 4, 12, 7], 'circle-color': '#fff', 'circle-stroke-color': '#5f3dc4', 'circle-stroke-width': 2.5 } });
        map.addLayer({ id: 'env-air-stl', type: 'symbol', source: 'env-st', minzoom: 8, layout: { 'text-field': ['get', 'n'], 'text-size': 11, 'text-offset': [0, 1.1], 'text-anchor': 'top', 'text-font': ['Noto Sans Regular'] }, paint: { 'text-color': '#3b2a8a', 'text-halo-color': '#fff', 'text-halo-width': 1.4 } });
      }
      ['env-air-st', 'env-air-stl'].forEach(l => map.setLayoutProperty(l, 'visibility', 'visible'));
      try {
        const [ren, gj] = await Promise.all([airRenderer(id), airGeojson(id)]);
        if (my !== airReq || !st.air) return;
        const color = ['match', ['get', 'KONCGRUP'], ...ren.flatMap(r => [r.v, r.color]), '#999'];
        // žemiausios klasės beveik permatomos – kad matytųsi žemėlapis ir išsiskirtų užteršti ruožai
        const opac = ['match', ['get', 'KONCGRUP'], ...ren.flatMap((r, i) => [r.v, i === 0 ? 0.08 : i === 1 ? 0.22 : 0.6]), 0.5];
        if (map.getSource('env-air')) map.getSource('env-air').setData(gj);
        else map.addSource('env-air', { type: 'geojson', data: gj, attribution: '© AAA, Vilniaus planas (oro tarša)' });
        if (!map.getLayer('env-air')) map.addLayer({ id: 'env-air', type: 'fill', source: 'env-air', paint: { 'fill-color': color, 'fill-opacity': opac, 'fill-antialias': false } }, before());
        else { map.setPaintProperty('env-air', 'fill-color', color); map.setPaintProperty('env-air', 'fill-opacity', opac); }
        map.setLayoutProperty('env-air', 'visibility', 'visible');
        legend(ren);
      } catch (e) { console.warn('oro tarša', e); legend(null, e.message || String(e)); }
    }
    let lastRen = null;
    function legend(ren, err) {
      if (ren !== undefined) lastRen = ren;
      if (!window.LegendDock) return;
      if (!st.noise) LegendDock.remove('envn');
      else {
        const seg = (v, t) => `<button type="button" class="seg ${st.ind === v ? 'on' : ''}" data-envn-ind="${v}">${t}</button>`;
        LegendDock.set('envn', { match: '^env-noise', title: 'Triukšmas', off: () => { $n.checked = false; $n.dispatchEvent(new Event('change')); },
          html: `<div class="osmr-segs">${seg('d', 'Paros (Ldvn)')}${seg('n', 'Naktį (Lnakties)')}</div>
            <ul class="geo-sw env-db">${DB.slice(0, 9).map(([v, c], i) => `<li><i style="background:${c}"></i>${v}${i < 8 ? '–' + (v + 4) : ' ir daugiau'} dB</li>`).join('')}</ul>
            <div class="osmr-opts">${Object.entries(GROUPS).map(([k, t]) => `<label><input type="checkbox" data-envn-grp="${k}" ${st.grp[k] ? 'checked' : ''}> ${t}</label>`).join('')}</div>
            <p class="ld-txt">Ribinė vertė gyvenamųjų pastatų aplinkoje: transportui <b>${st.ind === 'd' ? 65 : 55} dB</b>, pramonei <b>${st.ind === 'd' ? 55 : 45} dB</b>. Matoma nuo 8 mastelio.</p>`,
          about: 'Strateginiai triukšmo žemėlapiai (Nacionalinis visuomenės sveikatos centras, INSPIRE; 2022 m. pagal 2021 m. situaciją, galioja iki 2028 m.) – modeliuotas vidutinis metinis triukšmo lygis 4 m aukštyje. Ldvn – visos paros rodiklis (vakaras +5 dB, naktis +10 dB), Lnakties – 22–6 val. Žemėlapiai sudaromi pagrindiniams keliams (> 3 mln. automobilių per metus) ir geležinkeliams visoje šalyje bei Vilniaus, Kauno, Klaipėdos ir Šiaulių aglomeracijoms. Paspaudus – lygiai toje vietoje.' });
      }
      if (!st.air) LegendDock.remove('enva');
      else {
        const P = AIR[st.pol];
        LegendDock.set('enva', { match: '^env-air', title: 'Oro tarša – ' + P.label, off: () => { $a.checked = false; $a.dispatchEvent(new Event('change')); },
          html: `<div class="osmr-opts"><label><select data-enva-pol>${Object.entries(AIR).map(([k, a]) => `<option value="${k}" ${k === st.pol ? 'selected' : ''}>${a.label}</option>`).join('')}</select></label>
            <label><select data-enva-year>${AIR_YEARS.map(y => `<option value="${y}" ${y === st.year ? 'selected' : ''}>${y === 2025 ? '2025 (prognozė)' : y + ' m.'}</option>`).join('')}</select></label></div>
            ${err ? `<p class="ld-txt">Nepavyko gauti modeliavimo duomenų (${esc(err)}).</p>` : lastRen ? `<ul class="geo-sw">${lastRen.map(r => `<li><i style="background:${r.color}"></i>${esc(grpVal(r.label)?.txt || r.label)} ${P.unit}</li>`).join('')}</ul>` : '<p class="ld-txt">Įkeliama…</p>'}
            <ul class="geo-sw"><li><i style="background:#fff;border:2.5px solid #5f3dc4;border-radius:50%;box-sizing:border-box"></i>AAA oro kokybės stotis (2025 m. vidurkiai)</li></ul>
            <p class="ld-txt">Metinė ribinė vertė ${P.lim} ${P.unit}${P.lim30 !== P.lim ? `, nuo 2030 m. – ${P.lim30} ${P.unit}` : ''}. Spalvota sritis – tik Vilnius.</p>`,
          about: 'Vilniaus miesto oro teršalų sklaidos modeliavimas (Aplinkos apsaugos agentūra, ADMS-Urban; skelbia Vilniaus planas): vidutinės metinės koncentracijos 2018–2021 m. ir 2025 m. prognozė. Kitiems miestams AAA skelbia tik paveikslėlius; taškai – AAA nuolatinės oro kokybės stotys su 2025 m. vidurkiais. Ribinės vertės – ES direktyva 2008/50/EB, nuo 2030 m. – direktyva (ES) 2024/2881.' });
      }
    }
    function apply() { noiseLayers(); airLayer(); legend(); count(); }
    $n.addEventListener('change', () => { st.noise = $n.checked; if (st.noise && map.getZoom() < 8) map.easeTo({ zoom: 9 }); apply(); });
    $a.addEventListener('change', () => { st.air = $a.checked; apply(); });
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-envn-ind]'); if (b) { st.ind = b.dataset.envnInd; apply(); } });
    document.addEventListener('change', e => {
      const t = e.target;
      if (t.matches?.('[data-envn-grp]')) { st.grp[t.dataset.envnGrp] = t.checked; apply(); }
      else if (t.matches?.('[data-enva-pol]')) { st.pol = t.value; lastRen = null; apply(); }
      else if (t.matches?.('[data-enva-year]')) { st.year = +t.value; lastRen = null; apply(); }
    });

    return {
      async click(e) {
        if (!st.noise && !st.air) return false;
        const ll = e.lngLat, pt = turf.point([ll.lng, ll.lat]);
        if (st.air) {
          const s = STATIONS.find(x => { const q = map.project(x.c); return Math.hypot(q.x - e.point.x, q.y - e.point.y) < 12; });
          if (s) { showCard(stationCard(s, esc, fmt)); return true; }
        }
        const hitNoise = st.noise && map.getLayer('env-noise') && map.queryRenderedFeatures(e.point, { layers: ['env-noise'] }).length;
        const hitAir = st.air && map.getLayer('env-air') && map.queryRenderedFeatures(e.point, { layers: ['env-air'] }).length;
        if (!hitNoise && !hitAir) return false;
        const slot = 'envSlot' + Date.now();
        showCard(`<div id="${slot}"><p class="eyebrow">Aplinkos kokybė šioje vietoje</p><p class="load">Ieškoma…</p></div>`);
        const [rows, air] = await Promise.all([
          hitNoise ? Aplinka.noiseAt(pt).then(r => r.filter(x => st.grp[SRC[x.k]?.g] && (x.dvn != null || x.nak != null))).catch(er => { console.warn('triukšmas', er); return []; }) : [],
          hitAir ? Aplinka.airAt(pt).catch(() => null) : null]);
        const el = document.getElementById(slot); if (!el) return true;
        let h = '<p class="eyebrow">Aplinkos kokybė šioje vietoje</p>';
        if (rows.length) h += `<table class="env-t"><tr><th>Triukšmo šaltinis</th><th>Paros</th><th>Naktį</th></tr>${rows.map(r => `<tr><td>${esc(r.label)}</td>${['dvn', 'nak'].map((k, i) => `<td>${r[k] == null ? '–' : `<i class="env-dot" style="background:${dbColor(r[k])}"></i>${r[k]}${r[k] >= 75 ? '+' : '–' + (r[k] + 4)} dB${r[k] >= r.lim[i] ? ` <b class="env-over" title="ribinė vertė ${r.lim[i]} dB">≥ ribos</b>` : ''}`}</td>`).join('')}</tr>`).join('')}</table>
          <p class="src">Strateginiai triukšmo žemėlapiai (NVSC, 2022 m.) – modeliuoti metiniai vidurkiai 4 m aukštyje. Ribinės vertės (HN 33): transportui Ldvn 65, Lnakties 55 dB; pramonei 55 / 45 dB.</p>`;
        if (air?.grid?.length) h += `<h3 style="margin-top:8px">Oro tarša (Vilniaus modeliavimas, ${air.year} m.)</h3>` + air.grid.map(g => `<div class="kv"><span>${esc(AIR[g.k].label)}</span><b>${esc(g.txt)} ${AIR[g.k].unit} <small>(riba ${AIR[g.k].lim})</small></b></div>`).join('') + '<p class="src">Oras – AAA modeliavimas (ADMS-Urban).</p>';
        el.innerHTML = h;
        return true;
      }
    };
  };

  function stationCard(s, esc, fmt) {
    const b = (k, lim) => `<div class="kv"><span>${AIR[k].label}</span><b>${fmt(s[k], 1)} ${AIR[k].unit} <small>(riba ${lim})</small></b></div>`;
    return `<p class="eyebrow">Oro kokybės tyrimų stotis</p><h3>${esc(s.n)}</h3>${b('no2', 40)}${b('kd10', 40)}${b('kd25', 25)}
      <p class="hint">2025 m. vidutinės metinės koncentracijos. Tokias fonines vertes naudoja planuojamos ūkinės veiklos (PAOV, PAV) sklaidos skaičiavimai.</p>
      <p class="src">Aplinkos apsaugos agentūra, „Foninės teršalų koncentracijos 2025“. <a href="${AAA_URL}" target="_blank" rel="noopener">aaa.lrv.lt ↗</a></p>`;
  }

  // ---------- reikšmės ploto ar taško vietoje (ataskaitai ir kortelei) ----------
  // triukšmo daugiakampiai plote iš plytelių (z14): [{s, i, v, g: Feature (apkirpta pagal plotą)}]
  let noisePm = null;
  Aplinka.noiseShapes = async function (area, { z = 14, clip = true } = {}) {
    if (!window.pmtiles || !window.ltMvt) throw new Error('trūksta pmtiles modulio');
    noisePm ||= new pmtiles.PMTiles(new URL(NOISE_URL, document.baseURI).href);
    const [w, s, e, n] = turf.bbox(area), N = 2 ** z;
    const tx = lo => Math.floor((lo + 180) / 360 * N), ty = la => { const r = la * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * N); };
    const X0 = tx(w), X1 = tx(e), Y0 = ty(n), Y1 = ty(s);
    if ((X1 - X0 + 1) * (Y1 - Y0 + 1) > 64) throw new Error('plotas per didelis triukšmo analizei');
    const lon = x => x / N * 360 - 180, lat = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / N))) * 180 / Math.PI;
    const out = [];
    for (let x = X0; x <= X1; x++) for (let y = Y0; y <= Y1; y++) {
      const t = await noisePm.getZxy(z, x, y); if (!t?.data) continue;
      // plytelės ribos – kad persidengiančios plytelių paraštės nebūtų skaičiuojamos du kartus
      const tile = turf.bboxPolygon([lon(x), lat(y + 1), lon(x + 1), lat(y)]);
      let cut; try { cut = clip ? turf.intersect(turf.featureCollection([area, tile])) : tile; } catch { cut = null; } if (!cut) continue;
      for (const f of ltMvt.decodeTile(t.data, 't')) {
        const mp = ltMvt.toLonLat(f, z, x, y); if (!mp.length) continue;
        let g = null; try { g = turf.intersect(turf.featureCollection([cut, turf.multiPolygon(mp)])); } catch {}
        if (g) out.push({ s: f.props.s, i: f.props.i, v: f.props.v, g });
      }
    }
    return out;
  };
  // grąžina [{k, label, lim:[dvn,nak], dvn, nak, share:{dvn:{dB:dalis}, nak:{…}}}] – dvn/nak = didžiausia klasė plote
  Aplinka.noiseAt = async function (geom) {
    const isPt = (geom.geometry || geom).type === 'Point';
    const area = isPt ? turf.buffer(geom, 0.003, { units: 'kilometers' }) : (geom.type === 'Feature' ? geom : turf.feature(geom));
    const tot = turf.area(area), shapes = await Aplinka.noiseShapes(area), by = {};
    for (const sh of shapes) {
      const r = by[sh.s] ||= { k: sh.s, label: SRC[sh.s]?.label || sh.s, lim: SRC[sh.s]?.lim || [65, 55], share: { dvn: {}, nak: {} } };
      const m = r.share[sh.i === 'd' ? 'dvn' : 'nak']; m[sh.v] = (m[sh.v] || 0) + turf.area(sh.g) / tot;
    }
    const out = Object.values(by);
    for (const r of out) for (const ind of ['dvn', 'nak']) { const ks = Object.keys(r.share[ind]).map(Number).filter(v => r.share[ind][v] > 0.0005); r[ind] = ks.length ? Math.max(...ks) : null; }
    return out.sort((a, b) => Object.keys(SRC).indexOf(a.k) - Object.keys(SRC).indexOf(b.k));
  };
  // oro tarša: Vilniuje – modeliavimo klasė ploto centre (paskutiniai metai ir 2025 prognozė); visur – artimiausios AAA stotys
  Aplinka.airAt = async function (geom) {
    const c = turf.centroid(geom).geometry.coordinates;
    const inVln = c[0] > VLN[0] && c[0] < VLN[2] && c[1] > VLN[1] && c[1] < VLN[3];
    const res = { year: 2021, grid: [], forecast: [], stations: STATIONS.map(s => ({ ...s, d: turf.distance(c, s.c) })).sort((a, b) => a.d - b.d).slice(0, 3) };
    if (inVln) {
      const pt = { geometry: JSON.stringify({ x: c[0], y: c[1], spatialReference: { wkid: 4326 } }), geometryType: 'esriGeometryPoint', inSR: '4326', spatialRel: 'esriSpatialRelIntersects', outFields: 'KONCGRUP', returnGeometry: 'false' };
      await Promise.all(Object.keys(AIR).flatMap(k => [[k, 2021, res.grid], [k, 2025, res.forecast]].map(async ([k2, y, arr]) => {
        try { const j = await arcQuery(AIR_FS + AIR[k2].ids[y], pt); const g = j.features?.[0]?.attributes?.KONCGRUP; if (g) arr.push({ k: k2, ...grpVal(g) }); } catch {}
      })));
      const ord = Object.keys(AIR); res.grid.sort((a, b) => ord.indexOf(a.k) - ord.indexOf(b.k)); res.forecast.sort((a, b) => ord.indexOf(a.k) - ord.indexOf(b.k));
    }
    return res;
  };
  Aplinka.SRC = SRC; Aplinka.GROUPS = GROUPS; Aplinka.AIR = AIR; Aplinka.DB = DB; Aplinka.dbColor = dbColor; Aplinka.AAA_URL = AAA_URL;
})();
