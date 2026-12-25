// Teritorijų planavimas: registruotų teritorijų planavimo dokumentų (TPDR) sprendiniai – nuo Lietuvos Respublikos
// teritorijos bendrojo plano iki detaliųjų planų. Šaltinis – TPDR viešos ArcGIS paslaugos (planuojustatau.lt):
//   sprendiniai/MapServer – planų sprendiniai (funkcinės zonos, reglamentai, koridoriai ir kt.),
//   ribos/MapServer/0     – visų registruotų planų ribos su pavadinimu, numeriu ir nuoroda į dokumentą.
// Vaizdas – <img> (export, EPSG:3857) per matomą plotą, kaip „Žemė“ sluoksniai. Informacija paspaudus – identify ir
// ribų užklausa; jei naršyklė atsakymo negauna (CORS), rodomos nuorodos į TPDR atsakymą.
(function () {
  const BASE = 'https://tpdr.planuojustatau.lt/arcgis/rest/services/duomenu_viesinimas/';
  const SVC = { spr: BASE + 'sprendiniai/MapServer', ribos: BASE + 'ribos/MapServer' };
  const TPDR_MAP = 'https://tpdr.planuojustatau.lt/map/main.html';
  const docUrl = id => `https://tpdr.planuojustatau.lt/tpdr-ext/tpd?id=${encodeURIComponent(id)}`;

  // sav: true – savivaldybės lygmens sluoksniai, kuriuos galima apriboti viena savivaldybe
  const GROUPS = [
    { title: 'Valstybės lygmuo', layers: [
      { id: 'lrbp', label: 'LR bendrasis planas: funkcinio prioriteto zonos', ids: [2] },
      { id: 'lrbp-obj', label: 'LR bendrasis planas: strateginiai objektai ir koridoriai', ids: [3, 4, 5, 6] },
      { id: 'vtd', label: 'Valstybės teritorijos dalių bendrieji planai', ids: [8, 9, 10, 11, 12] }
    ]},
    { title: 'Savivaldybių bendrieji planai', layers: [
      { id: 'sav', label: 'Funkcinės zonos', ids: [14, 28, 208], sav: true },
      { id: 'sav-pp', label: 'Prioritetinės plėtros teritorijos', ids: [16, 17, 30, 31], sav: true },
      { id: 'sav-kor', label: 'Inžinerinių komunikacijų koridoriai, SŽNS', ids: [19, 20, 21, 22, 23, 33, 34, 35, 36, 37], sav: true },
      { id: 'sav-tpd', label: 'Kur būtina rengti smulkesnius planus', ids: [18, 32, 202], sav: true }
    ]},
    { title: 'Miestų ir miestelių (vietovės) planai', layers: [
      { id: 'vt', label: 'Funkcinės zonos ir naudojimo tipai', ids: [210, 42, 55, 68] },
      { id: 'vt-stat', label: 'Statybos zonos, ribos ir linijos', ids: [69, 70, 71], minzoom: 13 }
    ]},
    { title: 'Detalieji planai', layers: [
      { id: 'dp', label: 'Teritorijos naudojimo reglamentai', ids: [82], minzoom: 12 },
      { id: 'dp-stat', label: 'Statybos zonos, ribos ir linijos', ids: [83, 84, 85], minzoom: 14 },
      { id: 'dp-skl', label: 'Suformuoti sklypai ir servitutai', ids: [86, 87], minzoom: 14 }
    ]},
    { title: 'Specialieji planai', layers: [
      { id: 'sp', label: 'Specialiųjų planų teritorijos', hint: 'saugomos teritorijos, miškai, infrastruktūra, paveldas, žemėtvarka',
        ids: [95, 104, 205, 206, 195, 116, 110, 128, 158, 140, 176, 189, 164, 146, 152, 170, 122, 134, 177, 183] }
    ]},
    { title: 'Visų planų ribos', layers: [
      { id: 'ribos', label: 'Registruotų planų ribos', svc: 'ribos', ids: [0], minzoom: 12.5, hint: 'paspaudus – planų sąrašas su nuorodomis' }
    ]}
  ];
  const ALL = GROUPS.flatMap(g => g.layers);
  const SAV_IDS = ALL.filter(l => l.sav).flatMap(l => l.ids);
  const R = 20037508.342789244;
  const merc = (lng, lat) => [lng * R / 180, Math.log(Math.tan((90 + lat) * Math.PI / 360)) * R / Math.PI];
  const unmerc = (x, y) => [x / R * 180, Math.atan(Math.exp(y / R * Math.PI)) * 360 / Math.PI - 90];
  const PORUSIS = {
    B_LT: 'LR teritorijos bendrasis planas', B_APS: 'Valstybės teritorijos dalies bendrasis planas', B_SAV: 'Savivaldybės bendrasis planas',
    B_SAVR: 'Savivaldybės bendrasis planas', B_SAVM: 'Savivaldybės bendrasis planas', B_SAVD: 'Savivaldybės dalies bendrasis planas',
    B_MSTD: 'Savivaldybės dalies bendrasis planas M 1:2000', K_D: 'Detalusis planas'
  };
  const SAV_TYPES = ['B_SAV', 'B_SAVR', 'B_SAVM'];
  const fmtDate = ms => ms ? new Date(ms).toLocaleDateString('lt-LT') : '';
  // „Kauno rajono savivaldybė“ → „Kauno rajono“ (taip prasideda plano pavadinimas)
  const stemOf = name => name.replace(/\s+savivaldybė$/i, '').trim();
  const sq = s => String(s).replace(/'/g, "''");

  async function getJSON(url) {
    const r = await fetch(url); if (!r.ok) throw new Error(r.status);
    const j = await r.json(); if (j.error) throw new Error(j.error.message || 'klaida'); return j;
  }
  // planai (ribos), galiojantys taške
  function docsUrl(lngLat, where, f = 'json') {
    return `${SVC.ribos}/0/query?geometry=${lngLat.lng},${lngLat.lat}&geometryType=esriGeometryPoint&inSR=4326&spatialRel=esriSpatialRelIntersects` +
      `&where=${encodeURIComponent(where)}&outFields=TPD_ID,NR,PAVAD,PL_PORUSIS,PL_PORUSIS_APRASYMAS,TVIRT_DATA,ISIGALIOJO,TPD_URL&returnGeometry=false&orderByFields=ISIGALIOJO+DESC&f=${f}`;
  }
  const docsAt = (lngLat, where = 'AKTUALI=1') => getJSON(docsUrl(lngLat, where)).then(j => (j.features || []).map(f => f.attributes));

  window.Plans = function ({ map, root, legendBox, esc, showCard, pointRows }) {
    const on = new Set(); let opacity = +(localStorage.getItem('ltz-plan-opacity') || 0.7);
    let focus = null; // { name, stem, nrs: [] } – rodomas vienos savivaldybės bendrasis planas
    root.innerHTML = `<h2>Teritorijų planavimas</h2>
      <p class="hint">Galiojantys registruoti planai – nuo LR bendrojo plano iki detaliųjų. Savivaldybės planą patogiausia įjungti iš jos kortelės: „Rodyti bendrąjį planą“.</p>
      <div class="note plan-focus" hidden><span></span> <button type="button" class="se-link" data-act="unfocus">Rodyti visą Lietuvą</button></div>
      ${GROUPS.map((g, gi) => `<details class="geo-grp"${gi === 1 ? ' open' : ''}><summary>${g.title} <span class="geo-n"></span></summary>` + g.layers.map(l => `
        <label class="row"><input type="checkbox" data-plan="${l.id}"> ${l.label}${l.hint || l.minzoom ? ` <small>${[l.hint, l.minzoom ? `matoma priartinus` : ''].filter(Boolean).join(' · ')}</small>` : ''}</label>`).join('') + '</details>').join('')}
      <div class="geo-op"><label for="planOp">Ryškumas</label><input type="range" id="planOp" min="0.2" max="1" step="0.05" value="${opacity}"><output>${Math.round(opacity * 100)} %</output></div>
      <p class="note" id="planNote" hidden></p>
      <p class="note" id="planEmpty" hidden></p>
      <p class="note plan-load" id="planLoad" hidden></p>
      <p class="hint">Paspaudus žemėlapį – zonos reglamentas ir visi toje vietoje galiojantys planai su nuorodomis. Šaltinis – <a href="${TPDR_MAP}" target="_blank" rel="noopener">Teritorijų planavimo dokumentų registras (TPDR)</a>.</p>`;
    const $ = s => root.querySelector(s);

    // ---------- vaizdas ----------
    const box = document.createElement('div'); box.className = 'geo-overlay plan-overlay';
    map.getCanvasContainer().insertBefore(box, map.getCanvas().nextSibling);
    const imgs = new Map(); // paslauga → { el, bbox } – vienas paveikslėlis visiems tos paslaugos sluoksniams
    const imgFor = svc => { if (!imgs.has(svc)) { const el = document.createElement('img'); el.alt = ''; el.hidden = true; el.style.opacity = opacity; box.append(el); imgs.set(svc, { el, bbox: null, css: null }); } return imgs.get(svc); };
    const place = o => OverlayWarp.place(map, o.el, o.bbox, o.css);
    // TPDR vaizdas dedamas į patį žemėlapį (image šaltinis) – tada jį galima rodyti po keliais ar virš kitų sluoksnių
    const srcId = svc => 'plan-' + svc;
    const natHide = svc => { if (map.getLayer(srcId(svc))) map.setLayoutProperty(srcId(svc), 'visibility', 'none'); };
    function natShow(svc, url, bbox) {
      const [x0, y0, x1, y1] = bbox, U = OverlayWarp.unmerc, coordinates = [U(x0, y1), U(x1, y1), U(x1, y0), U(x0, y0)], id = srcId(svc);
      const s0 = map.getSource(id);
      if (s0) s0.updateImage({ url, coordinates });
      else { map.addSource(id, { type: 'image', url, coordinates, attribution: 'Planai: Teritorijų planavimo dokumentų registras (planuojustatau.lt)' }); map.addLayer({ id, type: 'raster', source: id, paint: { 'raster-opacity': opacity, 'raster-fade-duration': 0 } }, map.getLayer('sel-line') ? 'sel-line' : undefined); }
      map.setLayoutProperty(id, 'visibility', 'visible');
    }
    let native = true; // jei TPDR neleistų CORS – grįžtama prie <img> virš žemėlapio
    const hideAll = () => imgs.forEach((o, svc) => { o.el.hidden = true; o.bbox = null; natHide(svc); });
    const note = txt => { const n = $('#planNote'); n.hidden = !txt; n.textContent = txt || ''; };
    // TPDR sluoksnių matomumo masteliai (minScale/maxScale) – kad nesiųstume užklausų, kurios grąžina tuščią vaizdą
    let scales = null;
    // sluoksnio matomumas priklauso ir nuo jo grupių (pvz. vietovės lygmens planai – tik nuo 1:100 000)
    getJSON(`${SVC.spr}/layers?f=json`).then(j => {
      const by = new Map((j.layers || []).map(L => [L.id, L]));
      scales = new Map([...by.values()].map(L => {
        let mn = 0, mx = 0;
        for (let x = L; x; x = x.parentLayer ? by.get(x.parentLayer.id) : null) {
          if (x.minScale) mn = mn ? Math.min(mn, x.minScale) : x.minScale;
          if (x.maxScale) mx = Math.max(mx, x.maxScale);
        }
        return [L.id, [mn, mx]];
      }));
      refresh();
    }).catch(() => {});
    const visAt = (id, sc) => { const r = scales?.get(id); if (!r) return true; const [mn, mx] = r; return (!mn || sc <= mn) && (!mx || sc >= mx); };
    const minScaleOf = ids => Math.max(...ids.map(id => scales?.get(id)?.[0] || 0));
    const SAV_MINZOOM = 9;   // savivaldybių planai visai Lietuvai – per sunku serveriui; be pasirinktos savivaldybės – tik priartinus
    function layerDefs(ls) {
      if (!focus) return '';
      const w = `(TPD_PAVAD LIKE '%${sq(focus.stem)}%'${focus.nrs.length ? ` OR TPD_NR IN (${focus.nrs.map(n => `'${sq(n)}'`).join(',')})` : ''})`;
      const ids = ls.filter(l => l.sav).flatMap(l => l.ids); if (!ids.length) return '';
      return '&layerDefs=' + encodeURIComponent(JSON.stringify(Object.fromEntries(ids.map(i => [i, w]))));
    }
    // ar įjungti sluoksniai matomame plote iš viso turi objektų (kad tuščias vaizdas nebūtų palaikytas klaida)
    let lastEmpty = '';
    const emptyNote = txt => { lastEmpty = txt || ''; for (const n of [$('#planEmpty'), legendBox.querySelector('.plan-emptyl')]) if (n) { n.hidden = !txt; n.textContent = lastEmpty; } };
    let emptyGen = 0;
    async function checkEmpty(grp, v) {
      const my = ++emptyGen; emptyNote('');
      if (!grp) return;
      const [x0, y0, x1, y1] = v.bbox, c = map.getCanvas();
      const url = `${SVC.spr}/identify?geometry=${encodeURIComponent(JSON.stringify({ xmin: x0, ymin: y0, xmax: x1, ymax: y1, spatialReference: { wkid: 3857 } }))}` +
        `&geometryType=esriGeometryEnvelope&sr=3857&layers=all:${[...new Set(grp.ids)].join(',')}${layerDefs(grp.ls)}&tolerance=0&mapExtent=${x0},${y0},${x1},${y1}` +
        `&imageDisplay=${c.clientWidth},${c.clientHeight},96&returnGeometry=false&returnFieldName=false&f=json`;
      try {
        const j = await getJSON(url); if (my !== emptyGen) return;
        const have = new Set((j.results || []).map(r => r.layerId));
        const empty = grp.ls.filter(l => !l.ids.some(id => have.has(id))).map(l => `„${l.label}“`);
        if (empty.length) emptyNote(`Šiame žemėlapio plote nėra: ${empty.join(', ')}. Šie planai parengti ne visur – pabandyk nutolinti ar pasislinkti.`);
      } catch { /* TPDR neleidžia užklausos iš naršyklės – nieko nerodome */ }
    }
    const loading = $('#planLoad');
    let reqT, gen = 0;
    function refresh() {
      clearTimeout(reqT);
      reqT = setTimeout(() => {
        if (!on.size) { loading.hidden = true; hideAll(); note(''); emptyNote(''); return; }
        box.hidden = false;
        const v = OverlayWarp.view(map), { bbox, W, H, scale } = v;   // scale – ArcGIS mastelis, kurį serveris naudos
        const z = map.getZoom(), hidden = [], bySvc = new Map();
        for (const l of on) {
          if (l.minzoom && z < l.minzoom) { hidden.push(l.label); continue; }
          if (l.sav && !focus && z < SAV_MINZOOM) { hidden.push(l.label); continue; }
          const ids = l.svc ? l.ids : l.ids.filter(id => visAt(id, scale));
          if (!ids.length) { const ms = minScaleOf(l.ids); hidden.push(l.label + (ms ? ` (nuo 1:${Math.round(ms).toLocaleString('lt-LT')})` : '')); continue; }
          const svc = l.svc || 'spr'; if (!bySvc.has(svc)) bySvc.set(svc, { ids: [], ls: [] });
          bySvc.get(svc).ids.push(...ids); bySvc.get(svc).ls.push(l);
        }
        imgs.forEach((o, svc) => { if (!bySvc.has(svc)) { o.el.hidden = true; o.bbox = null; natHide(svc); } });
        checkEmpty(bySvc.get('spr'), v);
        note(hidden.length ? `Priartink, kad matytum: ${hidden.join(', ')}.` : '');
        const my = ++gen; let pending = bySvc.size;
        loading.hidden = !pending; loading.textContent = 'Kraunami planai…';
        const done = () => { if (my === gen && --pending <= 0) loading.hidden = true; };
        for (const [svc, { ids, ls }] of bySvc) {
          const o = imgFor(svc);
          const url = `${SVC[svc]}/export?bbox=${bbox.join(',')}&bboxSR=3857&imageSR=3857&size=${W},${H}&dpi=${v.dpi}&format=png32&transparent=true&layers=show:${[...new Set(ids)].join(',')}${svc === 'spr' ? layerDefs(ls) : ''}&f=image`;
          const im = new Image(); if (native) im.crossOrigin = 'anonymous';
          const to = setTimeout(() => { if (my !== gen) return; im.src = ''; loading.hidden = false; loading.textContent = 'TPDR serveris neatsakė per 25 s – pabandyk priartinti arba vėliau.'; }, 25000);
          im.onload = () => { clearTimeout(to); if (my !== gen) return;
            if (native) { try { natShow(svc, im.src, bbox); o.el.hidden = true; done(); return; } catch (e) { native = false; console.warn('planai', e); } }
            o.el.src = im.src; o.bbox = bbox; o.css = v.css; o.el.hidden = false; place(o); done(); };
          im.onerror = () => { clearTimeout(to); if (my !== gen) return;
            if (native) { native = false; refresh(); return; } // be CORS – senas būdas
            loading.hidden = false; loading.textContent = 'TPDR vaizdo negrąžino – paslauga gali būti laikinai neprieinama.'; };
          im.src = url;
        }
      }, 300);
    }
    map.on('move', () => imgs.forEach(o => { if (!o.el.hidden) place(o); }));
    map.on('moveend', refresh);
    map.on('resize', refresh);

    function setLayer(l, show, silent) {
      const cb = root.querySelector(`[data-plan="${l.id}"]`); if (cb) cb.checked = show;
      if (show) on.add(l); else on.delete(l);
      root.querySelectorAll('.geo-grp').forEach(d => { const n = d.querySelectorAll('input:checked').length; d.querySelector('.geo-n').textContent = n || ''; });
      if (!silent) { renderLegend(); refresh(); }
    }
    root.addEventListener('change', e => { const id = e.target.dataset.plan; if (id) setLayer(ALL.find(l => l.id === id), e.target.checked); });
    root.addEventListener('click', e => { if (e.target.closest('[data-act="unfocus"]')) { e.stopPropagation(); setFocus(null); } });
    $('#planOp').addEventListener('input', e => {
      opacity = +e.target.value; $('.geo-op output').textContent = Math.round(opacity * 100) + ' %';
      localStorage.setItem('ltz-plan-opacity', opacity);
      imgs.forEach((o, svc) => { o.el.style.opacity = opacity; if (map.getLayer(srcId(svc))) map.setPaintProperty(srcId(svc), 'raster-opacity', opacity); });
      const lo = legendBox.querySelector('#planOpL'); if (lo && lo !== e.target) lo.value = opacity;
    });

    // ---------- legenda (TPDR legend; kodų reikšmės – identify kortelei) ----------
    let legendData = null, legendTried = false;
    const codeLabels = new Map(); // layerId → Map(kodas → pavadinimas)
    async function loadLegend() {
      if (legendData || legendTried) return legendData;
      legendTried = true;
      try {
        const j = await getJSON(`${SVC.spr}/legend?f=json`);
        legendData = new Map(j.layers.map(L => [L.layerId, L]));
        for (const L of j.layers) {
          const m = new Map();
          for (const it of L.legend || []) for (const v of it.values || []) m.set(String(v), it.label);
          codeLabels.set(L.layerId, m);
        }
      } catch { legendData = null; }
      return legendData;
    }
    async function renderLegend() {
      const vis = [...on].filter(l => !l.svc);
      legendBox.hidden = !on.size;
      if (!on.size) return;
      const head = `<div class="leg-head"><b>Teritorijų planavimas</b><button type="button" class="iconbtn plan-x" aria-label="Išjungti planus">×</button></div>
        ${focus ? `<p class="src plan-for">Tik ${esc(focus.name.replace(/savivaldybė$/, 'savivaldybės'))} bendrasis planas · <button type="button" class="se-link" data-act="unfocus">visa Lietuva</button></p>` : ''}
        <p class="note plan-emptyl"${lastEmpty ? '' : ' hidden'}>${esc(lastEmpty)}</p><div class="geo-op plan-opl"><label for="planOpL">Ryškumas</label><input type="range" id="planOpL" min="0.2" max="1" step="0.05" value="${opacity}"><output></output></div>`;
      legendBox.innerHTML = head + '<div class="plan-leg"><p class="hint">Įkeliama legenda…</p></div>';
      const ld = await loadLegend();
      const pl = legendBox.querySelector('.plan-leg'); if (!pl) return;
      if (!ld) { pl.innerHTML = `<p class="hint"><a href="${SVC.spr}/legend" target="_blank" rel="noopener">Legenda TPDR svetainėje ↗</a></p>`; return; }
      pl.innerHTML = vis.map(l => {
        // to paties pavadinimo įrašai skirtinguose sluoksniuose (pvz. tos pačios zonos miesto ir rajono planuose) – vieną kartą
        const seen = new Set(), items = [];
        for (const id of l.ids) for (const it of ld.get(id)?.legend || []) {
          const lab = it.label || ld.get(id)?.layerName || ''; if (seen.has(lab)) continue; seen.add(lab);
          items.push(`<li><img src="data:${it.contentType};base64,${it.imageData}" alt="" width="16" height="16">${esc(lab)}</li>`);
        }
        return `<details class="geo-leg"${vis.length === 1 ? ' open' : ''}><summary>${esc(l.label)}</summary><ul class="plan-sw">${items.slice(0, 80).join('')}</ul></details>`;
      }).join('') + (on.has(ALL.find(l => l.id === 'ribos')) ? '<p class="hint">Ribos: oranžinė – bendrieji, raudona – detalieji, rožinė – specialieji planai.</p>' : '');
    }
    legendBox.addEventListener('click', e => {
      if (e.target.closest('.plan-x')) { [...on].forEach(l => setLayer(l, false, true)); setFocus(null, true); renderLegend(); refresh(); }
      if (e.target.closest('[data-act="unfocus"]')) setFocus(null);
    });
    legendBox.addEventListener('input', e => { if (e.target.id === 'planOpL') { const s = $('#planOp'); s.value = e.target.value; s.dispatchEvent(new Event('input')); } });

    function setFocus(f, silent) {
      focus = f;
      const fb = $('.plan-focus'); fb.hidden = !f; if (f) fb.querySelector('span').textContent = `Rodomas tik „${f.name}“ bendrasis planas.`;
      if (!silent) { renderLegend(); refresh(); }
    }

    // ---------- vienos savivaldybės bendrasis planas ----------
    // galiojantys savivaldybės (ir LR) bendrieji planai savivaldybės viduje esančiame taške
    async function municipalityDocs(pt) {
      const docs = await docsAt(pt, `AKTUALI=1 AND PL_PORUSIS IN ('B_LT','B_SAV','B_SAVR','B_SAVM')`);
      return docs.sort((a, b) => (a.PL_PORUSIS === 'B_LT') - (b.PL_PORUSIS === 'B_LT') || (b.ISIGALIOJO || 0) - (a.ISIGALIOJO || 0));
    }
    async function showMunicipality(name, bbox, pt) {
      const fc = { name, stem: stemOf(name), nrs: [] };
      setFocus(fc, true);
      setLayer(ALL.find(l => l.id === 'sav'), true, true);
      renderLegend();
      if (bbox) map.fitBounds([[bbox[0], bbox[1]], [bbox[2], bbox[3]]], { padding: 60, duration: 800 });
      else refresh();
      try {
        const docs = await municipalityDocs(pt);
        fc.nrs = docs.filter(d => SAV_TYPES.includes(d.PL_PORUSIS)).map(d => d.NR).filter(Boolean);
        if (focus === fc && fc.nrs.length) refresh();
      } catch {}
    }
    function docList(docs) {
      if (!docs.length) return '<p class="hint">Galiojančių planų nerasta.</p>';
      return `<ul class="plan-docs">${docs.map(d => `<li><a href="${esc(d.TPD_URL || docUrl(d.TPD_ID))}" target="_blank" rel="noopener">${esc(d.PAVAD || d.NR)}</a>
        <small>${esc(PORUSIS[d.PL_PORUSIS] || d.PL_PORUSIS_APRASYMAS || '')}${d.NR ? ' · ' + esc(d.NR) : ''}${d.ISIGALIOJO || d.TVIRT_DATA ? ' · įsigaliojo ' + fmtDate(d.ISIGALIOJO || d.TVIRT_DATA) : ''}</small></li>`).join('')}</ul>`;
    }
    // savivaldybės kortelės skiltis „Bendrasis planas“ (el – vieta kortelėje)
    async function fillMunicipalityCard(el, pt) {
      el.innerHTML = '<p class="hint">Ieškoma galiojančių bendrųjų planų…</p>';
      try {
        const docs = await municipalityDocs(pt);
        if (!el.isConnected) return;
        el.innerHTML = docList(docs) + `<p class="hint">Visi planai, taip pat detalieji ir specialieji – <a href="${TPDR_MAP}" target="_blank" rel="noopener">TPDR žemėlapyje ↗</a></p>`;
      } catch {
        if (!el.isConnected) return;
        el.innerHTML = `<p class="hint"><a href="${docsUrl(pt, "AKTUALI=1 AND PL_PORUSIS IN ('B_LT','B_SAV','B_SAVR','B_SAVM')", 'html')}" target="_blank" rel="noopener">Galiojantys bendrieji planai (TPDR) ↗</a> · <a href="${TPDR_MAP}" target="_blank" rel="noopener">TPDR žemėlapis ↗</a></p>`;
      }
    }

    // ---------- informacija paspaudus ----------
    const SKIP = /identifikator|OBJECTID|^Shape|SHAPE|Plotas, kv|Perimetras|Sluoksnis|Viešumo|Aktualumo|eilės numeris|^Porūšis$|šakninis|Sprendinio ID|galiojimo pabaiga/i;
    const isEmpty = v => v == null || v === '' || v === 'Null' || v === ' ';
    function identifyUrl(e, f = 'json') {
      const b = map.getBounds(), c = map.getCanvas();
      const ids = [...on].filter(l => !l.svc && !(l.minzoom && map.getZoom() < l.minzoom)).flatMap(l => l.ids);
      const defs = focus ? '&layerDefs=' + encodeURIComponent(JSON.stringify(Object.fromEntries(SAV_IDS.filter(i => ids.includes(i)).map(i => [i, `(TPD_PAVAD LIKE '%${sq(focus.stem)}%'${focus.nrs.length ? ` OR TPD_NR IN (${focus.nrs.map(n => `'${sq(n)}'`).join(',')})` : ''})`])))) : '';
      return ids.length ? `${SVC.spr}/identify?geometry=${e.lngLat.lng},${e.lngLat.lat}&geometryType=esriGeometryPoint&sr=4326&layers=visible:${ids.join(',')}${defs}&tolerance=3` +
        `&mapExtent=${b.getWest()},${b.getSouth()},${b.getEast()},${b.getNorth()}&imageDisplay=${c.clientWidth},${c.clientHeight},96&returnGeometry=false&f=${f}` : null;
    }
    function resultHtml(r) {
      const labels = codeLabels.get(r.layerId);
      const a = r.attributes || {};
      const tpdId = a['TPDR versijos identifikatorius'] ?? a.TPD_ID;
      const tpdName = a['TPD pavadinimas'] ?? a.TPD_PAVAD;
      const rows = Object.entries(a).filter(([k, v]) => !SKIP.test(k) && !isEmpty(v) && !/^TPD (pavadinimas|numeris)$/i.test(k) && !/^(TPD_PAVAD|TPD_NR|TPD_ID)$/.test(k))
        .map(([k, v]) => { const lab = labels?.get(String(v)); return `<div class="kv"><span>${esc(k)}</span><b>${esc(lab ? `${lab} (${v})` : v)}</b></div>`; }).join('');
      return `<p class="el-h">${esc(r.layerName)}</p>${rows}${tpdName ? `<p class="hint">${tpdId ? `<a href="${docUrl(tpdId)}" target="_blank" rel="noopener">${esc(tpdName)} ↗</a>` : esc(tpdName)}</p>` : ''}`;
    }
    function click(e) { if (!on.size) return false; query(e); return true; }
    async function query(e) {
      const idUrl = identifyUrl(e);
      showCard(`<p class="eyebrow">Teritorijų planavimas</p><h3>Šioje vietoje</h3>
        <div id="planInfo">${idUrl ? '<p class="hint">Ieškoma sprendinių…</p>' : ''}</div>
        <p class="el-h">Čia galiojantys planai</p><div id="planDocs"><p class="hint">Ieškoma…</p></div>
        <details class="more"><summary>Daugiau informacijos</summary>${pointRows(e.lngLat)}</details>
        <p class="src">Šaltinis: Teritorijų planavimo dokumentų registras (TPDR).</p>`);
      const info = document.getElementById('planInfo'), docsEl = document.getElementById('planDocs');
      const jobs = [];
      if (idUrl) jobs.push((async () => {
        try {
          await loadLegend();
          const j = await getJSON(idUrl);
          const res = (j.results || []).slice(0, 8);
          if (info.isConnected) info.innerHTML = res.length ? res.map(resultHtml).join('<hr class="geo-hr">') : '<p class="hint">Įjungtuose sluoksniuose šioje vietoje sprendinių nėra.</p>';
        } catch { if (info.isConnected) info.innerHTML = `<p class="hint"><a href="${identifyUrl(e, 'html')}" target="_blank" rel="noopener">Sprendiniai šioje vietoje (TPDR) ↗</a></p>`; }
      })());
      jobs.push((async () => {
        try {
          const docs = await docsAt(e.lngLat);
          // svarbiausi viršuje: bendrieji (nuo aukščiausio lygmens), tada detalieji ir specialieji
          const rank = d => ({ B_LT: 0, B_APS: 1, B_SAV: 2, B_SAVR: 2, B_SAVM: 2, B_SAVD: 3, B_MSTD: 4, K_D: 5 }[d.PL_PORUSIS] ?? 6);
          docs.sort((a, b) => rank(a) - rank(b) || (b.ISIGALIOJO || 0) - (a.ISIGALIOJO || 0));
          if (docsEl.isConnected) docsEl.innerHTML = docList(docs.slice(0, 25)) + (docs.length > 25 ? `<p class="hint">Ir dar ${docs.length - 25}.</p>` : '');
        } catch { if (docsEl.isConnected) docsEl.innerHTML = `<p class="hint"><a href="${docsUrl(e.lngLat, 'AKTUALI=1', 'html')}" target="_blank" rel="noopener">Planų sąrašas (TPDR) ↗</a></p>`; }
      })());
      await Promise.all(jobs);
    }

    // ---------- ataskaitoms: planų vaizdas nurodytam plotui ir jame esančių zonų legenda ----------
    const REPORT = [
      { id: 'sav', title: 'Savivaldybės bendrasis planas – funkcinės zonos', ids: [14, 28, 208] },
      { id: 'vt', title: 'Miesto ar miestelio bendrasis planas', ids: [210, 42, 55, 68, 69, 70, 71] },
      { id: 'dp', title: 'Detalieji planai – reglamentai, statybos zonos, sklypai', ids: [82, 83, 84, 85, 86, 87] }
    ];
    // bbox – [vakarai, pietūs, rytai, šiaurė] (lon/lat), W×H – paveikslėlio dydis taškais
    async function reportPlans(b, W, H) {
      const [x0, y0] = merc(b[0], b[1]), [x1, y1] = merc(b[2], b[3]), env = { xmin: x0, ymin: y0, xmax: x1, ymax: y1, spatialReference: { wkid: 3857 } };
      const ld = await loadLegend().catch(() => null), out = [];
      for (const g of REPORT) {
        let res = [];
        try {
          const j = await getJSON(`${SVC.spr}/identify?geometry=${encodeURIComponent(JSON.stringify(env))}&geometryType=esriGeometryEnvelope&sr=3857&layers=all:${g.ids.join(',')}&tolerance=0` +
            `&mapExtent=${x0},${y0},${x1},${y1}&imageDisplay=${W},${H},96&returnGeometry=false&f=json`);
          res = j.results || [];
        } catch { continue; }
        if (!res.length) continue;
        // legendos įrašai, kurių reikšmės yra šiame plote
        const vals = new Set(res.flatMap(r => Object.values(r.attributes || {}).map(String))), items = [], seen = new Set();
        for (const id of g.ids) for (const it of ld?.get(id)?.legend || []) {
          if (!(it.values || []).some(v => vals.has(String(v))) && !(it.label && vals.has(it.label))) continue;
          const lab = it.label || ld.get(id)?.layerName || ''; if (seen.has(lab)) continue; seen.add(lab);
          items.push({ label: lab, img: `data:${it.contentType};base64,${it.imageData}` });
        }
        const docs = [...new Set(res.map(r => r.attributes?.TPD_PAVAD || r.attributes?.['Dokumento pavadinimas'] || '').filter(Boolean))].slice(0, 4);
        const url = `${SVC.spr}/export?bbox=${x0},${y0},${x1},${y1}&bboxSR=3857&imageSR=3857&size=${W},${H}&dpi=96&format=png32&transparent=true&layers=show:${g.ids.join(',')}&f=image`;
        out.push({ ...g, url, legend: items.slice(0, 30), docs, n: res.length });
      }
      return out;
    }
    // ---------- reglamentai skaičiais (ataskaitai) ----------
    // TPDR sprendiniai, kertantys plotą: detaliųjų planų reglamentai ir statybos zonos, vietovės ir savivaldybių funkcinės zonos.
    // Atributai ateina su TPDR pavadinimais (pvz. „Didžiausias leidžiamasis užstatymo tankis, procentai“).
    const REG_LAYERS = [[82, 'dp', 'Detalusis planas – reglamentas'], [83, 'dp', 'Detalusis planas – statybos zona'], [210, 'vt', 'Vietovės planas'], [42, 'vt', 'Vietovės planas'],
      [55, 'vt', 'Vietovės planas'], [68, 'vt', 'Vietovės planas'], [14, 'sav', 'Savivaldybės bendrasis planas'], [28, 'sav', 'Savivaldybės bendrasis planas'], [208, 'sav', 'Savivaldybės bendrasis planas']];
    const KEYS = {
      maxH: [/Didžiausias\s+lei[ds]\S*\s+pastatų\s+aukštis(?!\s+iki)/i, /^MAX_AUK_M$/], maxHk: [/aukštis\s+iki\s+karnizo/i, /^MAX_AUK_KA$/],
      minH: [/Mažiausias\s+lei[ds]\S*\s+pastatų\s+aukštis/i, /^MIN_AUK_M$/], floors: [/Didžiausias\s+lei[ds]\S*\s+pastatų\s+aukštų\s+skaičius/i, /^MAX_AUK_SK$/],
      dens: [/užstatymo\s+tankis(?!.*tūrio)/i, /^MAX_TANKIS$/], vol: [/tūrio\s+tankis/i, /^MAX_TU_TAN$/], int: [/intensyvumas/i, /^(MAX_INTENS|U_INTENS)$/],
      green: [/apželdinimas/i, /^MIN_APZELD$/], alt: [/altitudė/i, /^MAX_AB_ALT$/], prev: [/vyraujantis/i, /^STAT_AUK$/],
      types: [/užstatymo\s+tipai/i, /^UZST_TIP$/], use: [/paskirt/i, /^PAGR_PASK$/], ways: [/naudojimo\s+būdai/i, /^NAUD_BUD$/],
      zone: [/Funkcinės\s+zonos\s+tipas|naudojimo\s+tipas/i, /^(FUNKC_ZON|NAUD_TIP)$/], zdesc: [/Funkcinės\s+zonos\s+aprašymas/i, /^F_ZON_APR$/],
      minPl: [/Mažiausias\s+galimas\s+žemės\s+sklypo\s+plotas/i, /^MIN_SKL_PL$/], note: [/^Aprašymas/i, /^APRASYM$/], nr: [/numeris\s+TP\s+dokumente/i, /^NR$/],
      doc: [/^TPD\s+pavadinimas$/i, /^TPD_PAVAD$/], docId: [/TPDR\s+versijos\s+identifikatorius/i, /^TPD_ID$/]
    };
    // TPDR neužpildytus skaitinius reglamentus grąžina kaip 0 – tai „nenustatyta“, ne „draudžiama“
    const blank = v => v == null || v === '' || v === 'Null' || v === 'null' || /^\s*$/.test(String(v)) || /^\s*0+([.,]0+)?\s*$/.test(String(v));
    function pick(a) {
      const o = {}, ks = Object.keys(a).map(k => [k, k.replace(/\s+/g, ' ').trim()]);
      for (const [name, res] of Object.entries(KEYS)) for (const [k, kn] of ks) if (res.some(r => r.test(kn)) && !blank(a[k])) { o[name] = a[k]; break; }
      return o;
    }
    async function regulations(poly) {
      const simp = turf.simplify(poly, { tolerance: 0.00002, highQuality: true });
      const rings = (simp.geometry.type === 'Polygon' ? simp.geometry.coordinates : simp.geometry.coordinates.flat());
      const [w, s, e, n] = turf.bbox(poly);
      const body = new URLSearchParams({ geometry: JSON.stringify({ rings, spatialReference: { wkid: 4326 } }), geometryType: 'esriGeometryPolygon', sr: '4326',
        layers: 'all:' + REG_LAYERS.map(x => x[0]).join(','), tolerance: '0', mapExtent: [w, s, e, n].join(','), imageDisplay: '800,600,96', returnGeometry: 'true', maxAllowableOffset: '0.00001', f: 'json' });
      const r = await fetch(`${SVC.spr}/identify`, { method: 'POST', body }); if (!r.ok) throw new Error('TPDR ' + r.status);
      const j = await r.json(); if (j.error) throw new Error(j.error.message || 'TPDR klaida');
      const total = turf.area(poly), seen = new Set(), out = [];
      for (const res of j.results || []) {
        const L = REG_LAYERS.find(x => x[0] === res.layerId); if (!L) continue;
        const a = pick(res.attributes || {});
        const key = L[1] + '|' + JSON.stringify(a);   // tas pats planas ir tie patys reglamentai skirtinguose sluoksniuose – vienas įrašas
        if (seen.has(key)) continue; seen.add(key);
        let share = null;
        // ArcGIS žiedai: pagal laikrodžio rodyklę – išoriniai, prieš – skylės
        let geom = null;
        try { if (res.geometry?.rings) { let a2 = 0; const outs = [], holes = [];
          for (const rg of res.geometry.rings) { if (rg.length < 4) continue; const cw = turf.booleanClockwise(rg); (cw ? outs : holes).push(rg); const ix = turf.intersect(turf.featureCollection([poly, turf.polygon([rg])])); if (ix) a2 += (cw ? 1 : -1) * turf.area(ix); }
          share = Math.max(0, a2) / total;
          // zonos dalis plote – vizualizacijai (išoriniai žiedai be skylių; skylės atimamos)
          let g = null; for (const rg of outs) { const ix = turf.intersect(turf.featureCollection([poly, turf.polygon([rg])])); if (ix) g = g ? turf.union(turf.featureCollection([g, ix])) : ix; }
          for (const rg of holes) if (g) { const d = turf.difference(turf.featureCollection([g, turf.polygon([rg])])); g = d; }
          geom = g?.geometry || null; } } catch {}
        if (share != null && share < 0.03) continue;
        out.push({ layer: res.layerId, level: L[1], kind: L[2], layerName: res.layerName, share, geom, ...a });
      }
      const rank = { dp: 0, vt: 1, sav: 2 };
      out.sort((x, y) => rank[x.level] - rank[y.level] || (y.share ?? 1) - (x.share ?? 1));
      return { list: out, total, docUrl };
    }
    // funkcinių zonų / reglamentų kontūrai 2D planui: [{ rings (WGS84), label, level }]
    async function zoneShapes(poly) {
      const [w, s, e, n] = turf.bbox(poly);
      const body = new URLSearchParams({ geometry: JSON.stringify({ xmin: w, ymin: s, xmax: e, ymax: n, spatialReference: { wkid: 4326 } }), geometryType: 'esriGeometryEnvelope', sr: '4326',
        layers: 'all:' + REG_LAYERS.map(x => x[0]).join(','), tolerance: '0', mapExtent: [w, s, e, n].join(','), imageDisplay: '800,600,96', returnGeometry: 'true', maxAllowableOffset: '0.000005', f: 'json' });
      const r = await fetch(`${SVC.spr}/identify`, { method: 'POST', body }); if (!r.ok) throw new Error('TPDR ' + r.status);
      const j = await r.json(); if (j.error) throw new Error(j.error.message || 'TPDR klaida');
      const out = [], seen = new Set();
      for (const res of j.results || []) {
        const L = REG_LAYERS.find(x => x[0] === res.layerId); if (!L || !res.geometry?.rings) continue;
        const a = pick(res.attributes || {}), key = L[1] + JSON.stringify(res.geometry.rings[0]?.slice(0, 3));
        if (seen.has(key)) continue; seen.add(key);
        const bits = [a.nr, a.zone].filter(Boolean).join(' ');
        const reg = [a.maxH && `H ${a.maxH} m`, a.dens && `tankis ${a.dens}`, a.int && `int. ${a.int}`].filter(Boolean).join(', ');
        const head = a.zone ? bits : a.nr ? (L[1] === 'dp' ? 'DP zona ' : 'Zona ') + a.nr : L[2];
        out.push({ rings: res.geometry.rings, level: L[1], label: head + (reg ? ' (' + reg + ')' : '') });
      }
      const rank = { dp: 0, vt: 1, sav: 2 }; out.sort((x, y) => rank[x.level] - rank[y.level]);
      // jei yra detalusis planas – rodomas jis (smulkiausias), kitaip vietovės, kitaip bendrasis planas
      const best = out.length ? out[0].level : null;
      return out.filter(z => z.level === best);
    }
    return { click, active: () => on.size > 0, showMunicipality, fillMunicipalityCard, focusName: () => focus?.name || null, reportPlans, merc, regulations, zoneShapes };
  };
})();
