// Brėžiniai kaip sluoksniai (panašiai kaip „Mano vietos“ Google Earth):
// sąrašas su matomumu, pavadinimu, aprašymu, paveikslėliais ir stiliumi; saugoma naršyklėje (IndexedDB);
// eksportas į KMZ / KML / GeoJSON ir importas iš jų. Terra Draw naudojamas tik braižant ir keičiant formą.
(function () {
  const KIND = { Polygon: 'Poligonas', MultiPolygon: 'Sudėtinis plotas', LineString: 'Linija', Point: 'Taškas' };
  const isPolyT = t => t === 'Polygon' || t === 'MultiPolygon';
  const MODE = { Polygon: 'polygon', LineString: 'linestring', Point: 'point' };
  const PALETTE = ['#ff5a1f', '#e63946', '#f4c430', '#2a9d8f', '#3a86ff', '#7b2cbf', '#ffffff', '#1d1d1d'];
  const PATTERNS = { solid: 'Vientisas', none: 'Be užpildo', diag: 'Įstrižas brūkšniavimas', cross: 'Langeliai', dots: 'Taškeliai', horiz: 'Horizontalios linijos', vert: 'Vertikalios linijos' };
  const DASHES = { solid: 'Ištisinė', dash: 'Brūkšninė', dot: 'Taškinė' };
  const DEF = { stroke: '#ff5a1f', width: 2.5, dash: 'solid', fill: '#ff5a1f', fillOpacity: 0.25, pattern: 'solid', size: 7, patWidth: 3, patGap: 18 };
  const LIVE_HINT = 'Tempk kampus; tempiant tarpinį tašką atsiranda naujas kampas. Visą figūrą pastumsi palaikęs pelę jos viduje ~0,5 s. Pakeitimai išsaugomi iš karto.';
  const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  // ---------- IndexedDB ----------
  const idb = {
    db: null,
    open() { return this.db ||= new Promise((res, rej) => { const r = indexedDB.open('ltz', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
    async get(k) { const db = await this.open(); return new Promise((res, rej) => { const r = db.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
    async set(k, v) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
  };

  window.Drawings = function (A) {
    const { map, draw, esc, fmt } = A;
    const $ = s => document.querySelector(s);
    let items = [], selId = null, newId = null, geom = null, labelsOn = true, haloOn = false;
    const markers = new Map();
    const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
    let defStyle = { ...DEF, ...lsGet('ltz-draw-style', {}) };
    labelsOn = lsGet('ltz-draw-labels', true); haloOn = lsGet('ltz-draw-halo', false);
    const byId = id => items.find(x => x.id === id);
    const feat = it => ({ type: 'Feature', geometry: it.geometry, properties: { name: it.name } });

    // ---------- išsaugojimas ----------
    let saveT;
    function persist(msg = 'Išsaugota šioje naršyklėje.') {
      clearTimeout(saveT);
      saveT = setTimeout(() => idb.set('drawings', items).then(() => $('#drSaveNote').textContent = msg)
        .catch(e => $('#drSaveNote').textContent = 'Nepavyko išsaugoti naršyklėje: ' + e.message + '. Atsisiųsk KMZ failą.'), 300);
    }
    async function load() {
      try { items = (await idb.get('drawings')) || null; } catch { items = null; }
      if (!items) { // senoji versija laikė brėžinius localStorage
        items = []; items = lsGet('ltz-drawings', []).filter(f => f.geometry && KIND[f.geometry.type]).map((f, i) => mkItem(f.geometry, { name: `${KIND[f.geometry.type]} ${i + 1}` }));
        if (items.length) { persist(); localStorage.removeItem('ltz-drawings'); }
      }
      render();
    }
    function mkItem(geometry, o = {}) {
      const n = items.filter(x => x.geometry.type === geometry.type).length + 1;
      return { id: uid('d'), name: `${KIND[geometry.type]} ${n}`, desc: '', geometry, style: { ...defStyle }, visible: true, images: [], created: Date.now(), ...o };
    }

    // ---------- žemėlapis ----------
    const tdFirst = () => map.getStyle().layers.find(l => l.id.startsWith('td-'))?.id;
    function addLayers() {
      map.addSource('my-draw', { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, promoteId: '_id' });
      const before = tdFirst();
      const isPoly = ['in', ['geometry-type'], ['literal', ['Polygon', 'MultiPolygon']]];
      const L = (o) => map.addLayer({ source: 'my-draw', ...o }, before);
      L({ id: 'dr-hit', type: 'fill', filter: isPoly, paint: { 'fill-color': '#000', 'fill-opacity': 0 } });
      L({ id: 'dr-fill', type: 'fill', filter: ['all', isPoly, ['==', ['get', 'pat'], 'solid']], paint: { 'fill-color': ['get', 'fill'], 'fill-opacity': ['get', 'fop'] } });
      L({ id: 'dr-pat', type: 'fill', filter: ['all', isPoly, ['!', ['in', ['get', 'pat'], ['literal', ['solid', 'none']]]]], paint: { 'fill-pattern': ['get', 'patimg'], 'fill-opacity': ['get', 'fop'] } });
      L({ id: 'dr-halo', type: 'line', filter: ['==', ['get', '_id'], ''], layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#ffffff', 'line-width': ['+', ['get', 'width'], 6], 'line-opacity': 0.6 } });
      const notPt = ['!=', ['geometry-type'], 'Point'];
      for (const [d, arr] of [['solid', null], ['dash', [3, 2]], ['dot', [0.01, 2]]]) {
        L({ id: 'dr-line-' + d, type: 'line', filter: ['all', notPt, ['==', ['get', 'dash'], d], ['>', ['get', 'width'], 0]],
          layout: { 'line-join': 'round', 'line-cap': d === 'dot' ? 'round' : 'butt' },
          paint: { 'line-color': ['get', 'stroke'], 'line-width': ['get', 'width'], ...(arr ? { 'line-dasharray': ['literal', arr] } : {}) } });
      }
      L({ id: 'dr-pt-halo', type: 'circle', filter: ['all', ['==', ['geometry-type'], 'Point'], ['==', ['get', '_id'], '']], paint: { 'circle-radius': ['+', ['get', 'size'], 7], 'circle-color': '#ffffff', 'circle-opacity': 0.6 } });
      L({ id: 'dr-pt', type: 'circle', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': ['get', 'size'], 'circle-color': ['get', 'stroke'], 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2 } });
      map.on('styleimagemissing', e => { if (e.id.startsWith('pat:')) map.addImage(e.id, patternImage(e.id), { pixelRatio: 2 }); });
    }
    // raštas: storis ir tarpai ekrano taškais; paveikslėlis piešiamas dvigubos raiškos (pixelRatio 2)
    function patternImage(id) {
      const [, kind, color, w0, g0] = id.split(':');
      const w = Math.max(0.5, +w0 || 3) * 2, S = Math.max(4, Math.round(+g0 || 18)) * 2;
      const c = document.createElement('canvas'); c.width = c.height = S;
      const g = c.getContext('2d'); g.strokeStyle = g.fillStyle = color; g.lineWidth = w; g.lineCap = 'butt';
      const line = (a, b, x, y) => { g.beginPath(); g.moveTo(a, b); g.lineTo(x, y); g.stroke(); };
      if (kind === 'diag') for (const o of [-S, 0, S]) line(o - w, S + w, o + S + w, -w);
      if (kind === 'cross') { line(0, S / 2, S, S / 2); line(S / 2, 0, S / 2, S); }
      if (kind === 'horiz') line(0, S / 2, S, S / 2);
      if (kind === 'vert') line(S / 2, 0, S / 2, S);
      if (kind === 'dots') { const r = Math.min(w, S / 4); g.beginPath(); g.arc(S / 4, S / 4, r, 0, 7); g.arc(3 * S / 4, 3 * S / 4, r, 0, 7); g.fill(); }
      return g.getImageData(0, 0, S, S);
    }
    let raf = 0;
    function render() { cancelAnimationFrame(raf); raf = requestAnimationFrame(renderNow); renderList(); }
    function renderNow() {
      const feats = items.filter(it => it.visible && it.id !== geom?.id).map(it => {
        const s = it.style;
        return { type: 'Feature', geometry: it.geometry, properties: { _id: it.id, stroke: s.stroke, width: +s.width, dash: s.dash, fill: s.fill, fop: +s.fillOpacity, pat: s.pattern, patimg: `pat:${s.pattern}:${s.fill}:${s.patWidth ?? DEF.patWidth}:${s.patGap ?? DEF.patGap}`, size: +s.size } };
      });
      map.getSource('my-draw')?.setData({ type: 'FeatureCollection', features: feats });
      const f = ['==', ['get', '_id'], haloOn ? (selId || '') : ''];
      if (map.getLayer('dr-halo')) { map.setFilter('dr-halo', f); map.setFilter('dr-pt-halo', ['all', ['==', ['geometry-type'], 'Point'], f]); }
      renderLabels();
    }
    function anchorOf(it) {
      const g = it.geometry;
      if (g.type === 'Point') return g.coordinates;
      if (g.type === 'LineString') { const len = turf.length(g); return turf.along(g, len / 2).geometry.coordinates; }
      try { return turf.centerOfMass(g).geometry.coordinates; } catch { return g.coordinates[0][0]; }
    }
    function renderLabels() {
      const want = new Set();
      if (labelsOn) for (const it of items) {
        if (!it.visible || !it.name || it.id === geom?.id) continue;
        want.add(it.id);
        let m = markers.get(it.id);
        if (!m) {
          const el = document.createElement('div'); el.className = 'dr-label';
          m = new maplibregl.Marker({ element: el, anchor: it.geometry.type === 'Point' ? 'bottom' : 'center' });
          markers.set(it.id, m);
        }
        m.getElement().textContent = it.name;
        m.setOffset(it.geometry.type === 'Point' ? [0, -(+it.style.size + 6)] : [0, 0]);
        m.setLngLat(anchorOf(it)); if (!m._map) m.addTo(map);
      }
      for (const [id, m] of markers) if (!want.has(id)) { m.remove(); markers.delete(id); }
    }

    // ---------- sąrašas ----------
    const measure = it => {
      const g = it.geometry, f = feat(it);
      if (isPolyT(g.type)) return A.fmtArea(turf.area(f));
      if (g.type === 'LineString') return A.fmtLen(turf.length(f) * 1000);
      return `${g.coordinates[1].toFixed(5)}, ${g.coordinates[0].toFixed(5)}`;
    };
    function icon(it) {
      const s = it.style, g = it.geometry.type, dash = s.dash === 'dash' ? '4 3' : s.dash === 'dot' ? '1 3' : '';
      const fill = s.pattern === 'none' ? 'none' : s.fill, fo = s.pattern === 'none' ? 0 : Math.max(0.25, s.fillOpacity);
      if (g === 'Point') return `<svg viewBox="0 0 20 20" width="18" height="18"><circle cx="10" cy="10" r="6" fill="${s.stroke}" stroke="#fff" stroke-width="2"/></svg>`;
      if (g === 'LineString') return `<svg viewBox="0 0 20 20" width="18" height="18"><path d="M2 16L8 7l4 6 6-10" fill="none" stroke="${s.stroke}" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="${dash}"/></svg>`;
      return `<svg viewBox="0 0 20 20" width="18" height="18"><path d="M3 6l7-4 7 5-2 10H5z" fill="${fill}" fill-opacity="${fo}" stroke="${s.stroke}" stroke-width="2" stroke-dasharray="${dash}"/></svg>`;
    }
    function renderList() {
      const ul = $('#drawList'); if (!ul) return;
      ul.innerHTML = items.length ? items.map(it => `<li class="${it.id === selId ? 'on' : ''} ${it.visible ? '' : 'off'}" data-id="${esc(it.id)}">
          <input type="checkbox" data-dr="vis" ${it.visible ? 'checked' : ''} title="Rodyti žemėlapyje" aria-label="Rodyti ${esc(it.name)}">
          <span class="dr-ic">${icon(it)}</span>
          <button data-dr="pick"><b>${esc(it.name || KIND[it.geometry.type])}</b><small>${esc(measure(it))}${it.images?.length ? ' · 🖼 ' + it.images.length : ''}</small></button>
        </li>`).join('') : '<li class="empty">Dar nieko nenubraižyta. Pasirink įrankį viršuje arba įkelk KML / KMZ failą.</li>';
      $('#drawCount').textContent = items.length ? '(' + items.length + ')' : '';
      $('#drAllVis').hidden = !items.length;
      $('#drAllVis').textContent = items.some(x => x.visible) ? 'Slėpti visus' : 'Rodyti visus';
    }

    // ---------- redaktorius ----------
    const opt = (o, v) => Object.entries(o).map(([k, l]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${l}</option>`).join('');
    function editor(id) {
      const box = $('#drEditor'), it = byId(id);
      if (!it) { box.hidden = true; box.innerHTML = ''; return; }
      const s = it.style, g = it.geometry.type, isNew = id === newId;
      s.patWidth ??= DEF.patWidth; s.patGap ??= DEF.patGap;
      const rng = (k, min, max, step, show) => `<span class="dr-rng"><input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${s[k]}"><output data-o="${k}">${show(s[k])}</output></span>`;
      const pct = v => Math.round(v * 100) + ' %', px = v => (+v).toLocaleString('lt-LT') + ' px';
      box.innerHTML = `
        <div class="dr-head"><span class="eyebrow">${KIND[g]}${isNew ? ' · naujas' : ''}</span><button class="iconbtn" data-dr="close" aria-label="Uždaryti savybes">×</button></div>
        <input class="dr-name" data-k="name" value="${esc(it.name)}" placeholder="Pavadinimas" aria-label="Pavadinimas">
        <div class="dr-meas">${A.measureRows(feat(it), true)}</div>
        ${gapsInfo(it.geometry) ? `<div class="dr-gaps"><p class="hint">${gapsInfo(it.geometry)} Tokios formos taškais keisti negalima – užpildyk tarpus, tada galėsi tempti taškus.</p>
          <span class="dr-row"><select id="drGap" title="Kokio pločio tarpus tarp dalių užpildyti">${[2, 5, 10, 20, 50, 100].map(m => `<option value="${m}"${m === 10 ? ' selected' : ''}>tarpai iki ${m} m</option>`).join('')}</select>
          <button data-dr="fill">Užpildyti tarpus</button><button data-dr="holes" title="Panaikina tik vidines skyles, atskiros dalys lieka">Tik skyles</button></span></div>` : ''}
        ${it.prevGeom ? '<button class="linkbtn" data-dr="ungap">Grąžinti formą prieš užpildymą</button>' : ''}
        <div class="dr-pal" aria-label="Greitos spalvos">${PALETTE.map(c => `<button data-color="${c}" style="background:${c}" title="${c}" aria-label="Spalva ${c}"></button>`).join('')}</div>
        <div class="dr-grid">
          ${g === 'Point' ? `
            <label>Spalva</label><span class="dr-row"><input type="color" data-k="stroke" value="${s.stroke}"></span>
            <label>Dydis</label>${rng('size', 3, 20, 1, px)}` : `
            <label>Linija</label><span class="dr-row"><input type="color" data-k="stroke" value="${s.stroke}"><select data-k="dash">${opt(DASHES, s.dash)}</select></span>
            <label>Storis</label>${rng('width', 0, 12, 0.5, px)}`}
          ${isPolyT(g) ? `
            <label>Užpildas</label><span class="dr-row"><input type="color" data-k="fill" value="${s.fill}"><select data-k="pattern">${opt(PATTERNS, s.pattern)}</select></span>
            <label>Ryškumas</label>${rng('fillOpacity', 0, 1, 0.05, pct)}
            ${s.pattern !== 'solid' && s.pattern !== 'none' ? `
            <label>${s.pattern === 'dots' ? 'Taškeliai' : 'Rašto linija'}</label>${rng('patWidth', 0.5, 12, 0.5, px)}
            <label>Tarpai</label>${rng('patGap', 6, 80, 1, px)}` : ''}` : ''}
        </div>
        <label class="dr-lab" for="drDesc">Aprašymas</label>
        <textarea id="drDesc" data-k="desc" rows="3" placeholder="Pastabos, nuorodos…">${esc(it.desc)}</textarea>
        <div class="dr-imgs">${(it.images || []).map(im => `<figure><img src="${im.data}" alt="${esc(im.name)}" data-dr="view" data-img="${im.id}"><button class="iconbtn" data-dr="rmimg" data-img="${im.id}" aria-label="Pašalinti paveikslėlį">×</button></figure>`).join('')}</div>
        <label class="filebtn dr-addimg">Pridėti paveikslėlį<input type="file" accept="image/*" multiple data-dr="img"></label>
        ${isNew ? '<div class="btnrow dr-new"><button class="primary" data-dr="ok">Išsaugoti</button><button data-dr="discard">Atmesti</button></div>' : ''}
        <div class="btnrow">
          ${it.geometry.type !== 'Point' && g !== 'MultiPolygon' ? '<button data-dr="undo" title="Grąžinti formą, kokia buvo pasirinkus">Atšaukti formos pakeitimus</button>' : ''}<button data-dr="zoom">Rodyti</button><button data-dr="kmz">Atsisiųsti KMZ</button>

          <button class="danger" data-dr="del">Ištrinti</button>
        </div>${isPolyT(g) && !isNew ? '<p class="hint dr-pkghint">Paketai, 2D planas ir 3D failai – užbaigus paspausk figūrą žemėlapyje.</p>' : ''}<p class="prog" id="drProg"></p>`;
      box.hidden = false;
      if (isNew) { const n = box.querySelector('.dr-name'); n.focus(); n.select(); }
    }
    function select(id, { zoom = false, edit = true } = {}) {
      if (geom?.live && geom.id !== id) endGeom(true, { keepEditor: false });
      selId = id;
      if (edit) editor(id); else { $('#drEditor').hidden = true; }
      if (edit && id && A.panelOpen() && !geom) autoGeom(id);
      else if (!id && !geom) A.setTool('static');
      if (zoom && id) zoomTo(byId(id));
      render();
      if (id) $('#drawList li.on')?.scrollIntoView({ block: 'nearest' });
    }
    function zoomTo(it) {
      if (!it) return;
      if (it.geometry.type === 'Point') return map.flyTo({ center: it.geometry.coordinates, zoom: Math.max(map.getZoom(), 14) });
      const b = turf.bbox(it.geometry); map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: { left: 380, right: 60, top: 60, bottom: 60 }, maxZoom: 17 });
    }
    function changed(it, { list = true } = {}) { it.updated = Date.now(); persist(); if (list) render(); else renderNow(); }
    function closeNew(keep) {
      if (!newId) return;
      const it = byId(newId); newId = null;
      if (!keep && it) { items = items.filter(x => x !== it); persist(); }
      else if (it) { defStyle = { ...it.style }; localStorage.setItem('ltz-draw-style', JSON.stringify(defStyle)); }
    }
    async function addImages(it, files) {
      for (const file of files) {
        try {
          const bmp = await createImageBitmap(file);
          const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
          const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
          c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
          it.images.push({ id: uid('i'), name: file.name, data: c.toDataURL('image/jpeg', 0.85) });
        } catch { $('#drProg').textContent = 'Nepavyko perskaityti: ' + file.name; }
      }
      changed(it); editor(it.id);
    }
    function lightbox(src) {
      const d = document.createElement('div'); d.className = 'dr-lightbox'; d.innerHTML = `<img src="${src}" alt="">`;
      d.onclick = () => d.remove(); document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { d.remove(); document.removeEventListener('keydown', k); } });
      document.body.append(d);
    }
    const safeName = s => (s || 'breziniai').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().replace(/\s+/g, '_') || 'breziniai';

    // ---------- sudėtų teritorijų tarpų / skylių užpildymas ----------
    window.ltPrepGeom = g => prepGeom(g);
    window.ltFillGaps = (g, d) => fillGaps(g, d);
    window.ltNoHoles = g => noHoles(g);
    // uždarymas (morfologinis): išplėsti r, panaikinti skyles, sutraukti r – užsipildo siauri įėjimai ir už jų esantys „kiemai“
    function closeShape(g, r) {
      try {
        let b = turf.buffer(turf.feature(g), r, { units: 'meters', steps: 8 }); if (!b) return null;
        b = turf.feature(noHoles(b.geometry));
        let e = turf.buffer(b, -r, { units: 'meters', steps: 8 }); if (!e) return null;
        // tik dideli priedai (įlankos), ne smulkūs įgaubtų kampų užapvalinimai
        const dif = turf.difference(turf.featureCollection([e, turf.feature(g)])); if (!dif) return g;
        const keep = (dif.geometry.type === 'Polygon' ? [dif.geometry.coordinates] : dif.geometry.coordinates).map(c => turf.polygon(c)).filter(p => turf.area(p) > Math.max(20, 2 * r * r));
        if (!keep.length) return g;
        const u = turf.union(turf.featureCollection([turf.feature(g), ...keep]));
        return u ? noHoles(u.geometry) : null;
      } catch { return null; }
    }
    const gapCache = new WeakMap();
    function gapsInfo(g) {
      if (g.type === 'MultiPolygon') return `Plotas iš ${g.coordinates.length} atskirų dalių.`;
      if (g.type === 'Polygon' && g.coordinates.length > 1) return `Plote ${g.coordinates.length - 1} ${g.coordinates.length === 2 ? 'skylė' : 'skylės'}.`;
      if (g.type === 'Polygon') {
        if (gapCache.has(g)) return gapCache.get(g);
        let t = '';
        const c = closeShape(g, 5);
        if (c) { const a0 = turf.area(turf.feature(g)), a1 = turf.area(turf.feature(c)); if (a1 - a0 > Math.max(15, a0 * 0.01)) t = 'Plote yra įlankų – nepažymėtų sklypų, į kuriuos veda siauras tarpas.'; }
        gapCache.set(g, t); return t;
      }
      return '';
    }
    window.ltGapsInfo = g => gapsInfo(g);
    const noHoles = g => g.type === 'Polygon' ? { type: 'Polygon', coordinates: [g.coordinates[0]] }
      : { type: 'MultiPolygon', coordinates: g.coordinates.map(p => [p[0]]) };
    // tarpai tarp dalių: kiekvienai artimai porai – „tiltas“ (abiejų dalių juostų iki d m viena nuo kitos iškiloji danga),
    // todėl kraštai lieka tiesūs, originalios ribos nesikeičia; skylės panaikinamos
    function fillGaps(g, d) {
      const polys = gg => gg.type === 'Polygon' ? [[gg.coordinates[0]]] : gg.coordinates.map(p => [p[0]]);
      const fc = turf.featureCollection(polys(g).map(c => turf.polygon(c)));
      let u = fc.features.length > 1 ? turf.union(fc) : fc.features[0];
      const parts = polys(u.geometry).map(c => turf.polygon(c)), bridges = [];
      const bufs = parts.map(p => turf.buffer(p, d, { units: 'meters', steps: 6 }));
      for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
        if (!turf.booleanIntersects(bufs[i], parts[j])) continue;
        const sa = turf.intersect(turf.featureCollection([parts[i], bufs[j]])), sb = turf.intersect(turf.featureCollection([parts[j], bufs[i]]));
        if (!sa || !sb) continue;
        const h = turf.convex(turf.featureCollection([...turf.explode(sa).features, ...turf.explode(sb).features]));
        if (h) bridges.push(h);
      }
      if (bridges.length) u = turf.union(turf.featureCollection([...parts, ...bridges]));
      u = turf.feature(noHoles(u.geometry));
      // įlankos ir siauri tarpai vienos dalies viduje (pvz. kiemas, į kurį veda siauras privažiavimas)
      { const c = closeShape(u.geometry, d / 2); if (c) u = turf.feature(c); }
      u = turf.simplify(u, { tolerance: 0.1 / 111320, highQuality: true });
      u = turf.cleanCoords(u);
      if (u.geometry.type === 'MultiPolygon' && u.geometry.coordinates.length === 1) u.geometry = { type: 'Polygon', coordinates: u.geometry.coordinates[0] };
      return u.geometry;
    }
    function applyGeom(it, g, msg) {
      if (geom) endGeom(true, { keepEditor: false });
      it.prevGeom = it.prevGeom || JSON.parse(JSON.stringify(it.geometry));
      it.geometry = g; changed(it); editor(it.id); autoGeom(it.id);
      const p = $('#drProg'); if (p) p.textContent = msg;
    }

    // ---------- formos keitimas (Terra Draw) ----------
    // live: forma redaguojama iškart pasirinkus brėžinį (taškai tempiami, pakeitimai saugomi iš karto)
    // sudėtų sklypų plotai: viena dalis → Polygon, smulkios skylutės (sujungimo likučiai) pašalinamos, koordinatės suapvalinamos (~1 cm),
    // pasikartojantys ir persikertantys taškai sutvarkomi – kitaip Terra Draw tokios formos neleidžia redaguoti
    function prepGeom(g) {
      if (!g) return g;
      if (g.type === 'MultiPolygon') {
        const parts = g.coordinates.filter(p => { try { return turf.area(turf.polygon([p[0]])) > 5; } catch { return false; } });
        if (parts.length !== 1) return parts.length ? { type: 'MultiPolygon', coordinates: parts } : g;
        g = { type: 'Polygon', coordinates: parts[0] };
      }
      if (g.type !== 'Polygon') return g;
      const R = v => Math.round(v * 1e7) / 1e7;
      const fixRing = r => { const o = []; for (const c of r) { const q = [R(c[0]), R(c[1])]; const l = o[o.length - 1]; if (!l || l[0] !== q[0] || l[1] !== q[1]) o.push(q); }
        if (o.length && (o[0][0] !== o[o.length - 1][0] || o[0][1] !== o[o.length - 1][1])) o.push(o[0]); return o; };
      let rings = g.coordinates.map(fixRing).filter((r, i) => r.length >= 4 && (i === 0 || (() => { try { return turf.area(turf.polygon([r])) > 5; } catch { return false; } })()));
      let f = turf.cleanCoords(turf.polygon(rings));
      if (turf.kinks(f).features.length) { const f2 = turf.simplify(f, { tolerance: 0.1 / 111320, highQuality: true }); if (!turf.kinks(f2).features.length) f = f2; }
      f.geometry.coordinates = f.geometry.coordinates.map(fixRing);
      return f.geometry;
    }
    function startGeom(id, { live = false } = {}) {
      const it = byId(id); if (!it || geom) return;
      { const pg = prepGeom(it.geometry); if (JSON.stringify(pg) !== JSON.stringify(it.geometry)) { it.geometry = pg; changed(it); } }
      if (it.geometry.type === 'Polygon' && it.geometry.coordinates.length > 1) { if (!live) $('#drProg').textContent = 'Plote yra skylių – taškais keisti galima tik be jų: „Tik skyles“ arba „Užpildyti tarpus“.'; return; }
      if (it.geometry.type === 'MultiPolygon') { if (!live) $('#drProg').textContent = 'Sudėtinio ploto iš kelių dalių taškų keisti negalima – naudok „Sudėti teritorijas“.'; return; }
      if (!live) closeNew(true);
      const st = it.style, noFill = st.pattern === 'none';
      const res = draw.addFeatures([{ type: 'Feature', geometry: it.geometry, properties: { mode: MODE[it.geometry.type],
        stroke: st.stroke, fill: st.fill, fop: noFill ? 0 : Math.min(+st.fillOpacity, 0.6), width: Math.max(+st.width, 1), size: +st.size } }]);
      const tid = res.find(r => r.valid)?.id;
      if (tid == null) { const pr = $('#drProg'); if (pr) pr.textContent = 'Šios formos taškais keisti negalima (kraštinės persikerta) – pabandyk „Užpildyti tarpus“.'; return; }
      geom = { id, tid, live, orig: JSON.parse(JSON.stringify(it.geometry)) }; render();
      A.setTool('select'); draw.selectFeature?.(tid);
      if (live) { $('#drawHint').textContent = LIVE_HINT; return; }
      $('#editTitle').textContent = `Keičiama forma: ${it.name} – tempk taškus, tarpiniai taškai prideda naujų`;
      $('#editBar').hidden = false; $('#toolbar').classList.add('locked');
    }
    function endGeom(save, { keepEditor = true } = {}) {
      if (!geom) return;
      const g0 = geom, it = byId(g0.id), f = draw.hasFeature(g0.tid) && draw.getSnapshotFeature(g0.tid);
      if (save && it && f) { it.geometry = f.geometry; changed(it); }
      if (!save && it && g0.live) it.geometry = g0.orig;
      geom = null;
      if (draw.hasFeature(g0.tid)) draw.removeFeatures([g0.tid]);
      $('#editBar').hidden = true; $('#toolbar').classList.remove('locked');
      if (!g0.live) { A.setTool('static'); render(); if (it) editor(it.id); return; }
      render(); if (it && keepEditor && selId === it.id) { const m = $('#drEditor .dr-meas'); if (m) m.innerHTML = A.measureRows(feat(it), true); }
    }
    let liveT;
    function liveGeom(ids) {
      if (!geom || !ids.includes(geom.tid)) return;
      const f = draw.getSnapshotFeature(geom.tid); const m = $('#drEditor .dr-meas');
      if (f && m) m.innerHTML = A.measureRows({ type: 'Feature', geometry: f.geometry, properties: {} }, false);
      if (geom.live && f) { const it = byId(geom.id); clearTimeout(liveT); liveT = setTimeout(() => { if (it && f) { it.geometry = f.geometry; it.updated = Date.now(); persist(); renderList(); } }, 400); }
    }
    // ---------- patogesnis redagavimas ----------
    const cont = map.getCanvasContainer();
    const llAt = e => { const r = cont.getBoundingClientRect(); return map.unproject([e.clientX - r.left, e.clientY - r.top]); };
    const termHits = e => (geom?.live ? draw.getFeaturesAtLngLat?.(llAt(e), { pointerDistance: 10 }) || [] : []);
    const ringOf = g => g.type === 'Polygon' ? g.coordinates[0] : g.coordinates;
    function reselect(tid, g) { draw.deselectFeature?.(tid); draw.updateFeatureGeometry(tid, g); draw.selectFeature?.(tid); }
    let hold = null, mover = null;
    cont.addEventListener('pointerdown', e => {
      if (!geom?.live || !e.isPrimary || e.button !== 0) return;
      const tid = geom.tid, f = draw.getSnapshotFeature(tid); if (!f || f.geometry.type === 'Point') return;
      const r = cont.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
      const ring = ringOf(f.geometry), near = c => { const q = map.project(c); return Math.hypot(q.x - px, q.y - py) < 10; };
      if (ring.some(near)) return; // kampas – Terra Draw tempia pats
      // tarpinis taškas: iš karto paverčiam kampu, kad jį būtų galima tempti be papildomo spragtelėjimo
      for (let i = 0; i < ring.length - 1; i++) {
        const m = [(ring[i][0] + ring[i + 1][0]) / 2, (ring[i][1] + ring[i + 1][1]) / 2];
        if (!near(m)) continue;
        const g = JSON.parse(JSON.stringify(f.geometry)); ringOf(g).splice(i + 1, 0, [Math.round(m[0] * 1e8) / 1e8, Math.round(m[1] * 1e8) / 1e8]);
        reselect(tid, g); liveGeom([tid]); return;
      }
      // visa figūra: tik palaikius pelę ~0,4 s jos viduje (ar ant linijos)
      const ll = llAt(e), inside = f.geometry.type === 'Polygon' ? turf.booleanPointInPolygon([ll.lng, ll.lat], f)
        : ring.some((c, i) => i && (() => { const a = map.project(ring[i - 1]), b = map.project(c), t = Math.max(0, Math.min(1, ((px - a.x) * (b.x - a.x) + (py - a.y) * (b.y - a.y)) / ((b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1)));
          return Math.hypot(a.x + t * (b.x - a.x) - px, a.y + t * (b.y - a.y) - py) < 8; })());
      if (!inside) return;
      const x = e.clientX, y = e.clientY;
      hold = { x, y, t: setTimeout(() => {
        const f = draw.getSnapshotFeature(tid); if (!f) return;
        const f1 = draw.getSnapshotFeature(tid) || f;
        mover = { start: llAt({ clientX: hold.cx, clientY: hold.cy }), g0: JSON.parse(JSON.stringify(f1.geometry)), tid };
        map.stop(); map.dragPan.disable(); cont.classList.add('dr-moving'); draw.deselectFeature?.(tid);
        $('#drawHint').textContent = 'Tempk – juda visa figūra. Atleisk pelę, kai bus vietoje.';
      }, 400), cx: x, cy: y };
    }, true);
    window.addEventListener('pointermove', e => {
      if (hold && !mover) { if (Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 12) { clearTimeout(hold.t); hold = null; } else { hold.cx = e.clientX; hold.cy = e.clientY; } }
      if (!mover) return;
      const ll = llAt(e), dx = ll.lng - mover.start.lng, dy = ll.lat - mover.start.lat;
      const r9 = v => Math.round(v * 1e8) / 1e8, mv = c => [r9(c[0] + dx), r9(c[1] + dy)];
      const g = mover.g0.type === 'Polygon' ? { type: 'Polygon', coordinates: mover.g0.coordinates.map(r => r.map(mv)) }
        : mover.g0.type === 'LineString' ? { type: 'LineString', coordinates: mover.g0.coordinates.map(mv) } : { type: 'Point', coordinates: mv(mover.g0.coordinates) };
      draw.updateFeatureGeometry(mover.tid, g); liveGeom([mover.tid]);
    });
    window.addEventListener('pointerup', () => {
      if (hold) { clearTimeout(hold.t); hold = null; }
      if (!mover) return;
      const tid = mover.tid; mover = null;
      map.dragPan.enable(); cont.classList.remove('dr-moving');
      if (draw.hasFeature(tid)) { draw.selectFeature?.(tid); liveGeom([tid]); }
      $('#drawHint').textContent = LIVE_HINT;
    });
    // pasirinkus brėžinį, jo forma iškart redaguojama (taškams – tempiama)
    function autoGeom(id) {
      if (geom) endGeom(true, { keepEditor: false });
      if (id && byId(id)?.visible) startGeom(id, { live: true });
    }

    // ---------- naujas brėžinys ----------
    let finishedAt = 0;
    function onFinish(tid) {
      finishedAt = performance.now();
      const f = draw.getSnapshotFeature(tid); if (!f) return;
      draw.removeFeatures([tid]);
      closeNew(true);
      const it = mkItem(f.geometry); items.push(it); newId = it.id;
      persist(); A.setTool('static'); A.clearInfo();
      select(it.id);
    }

    // ---------- importas / eksportas ----------
    async function importFile(file) {
      try {
        const got = await KMLIO.readFile(file, defStyle);
        const add = got.map(x => mkItem(x.geometry, { name: x.name || undefined, desc: x.desc || '', style: { ...DEF, ...x.style }, visible: x.visible, images: x.images || [] }));
        for (const it of add) if (!it.name) it.name = `${KIND[it.geometry.type]} ${items.length + 1}`;
        items.push(...add); render();
        persist(`Įkelta ${add.length} objekt${add.length % 10 === 1 && add.length % 100 !== 11 ? 'as' : 'ai'} iš „${file.name}“ ir išsaugota naršyklėje.`);
        if (add.length) { const b = turf.bbox({ type: 'FeatureCollection', features: add.map(feat) }); map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: { left: 380, right: 60, top: 60, bottom: 60 }, maxZoom: 16 }); }
      } catch (e) { $('#drSaveNote').textContent = 'Nepavyko perskaityti failo: ' + e.message + '. Tinka KML, KMZ ir GeoJSON.'; }
    }
    function exportAs(kind, list = items, base = 'breziniai') {
      if (!list.length) return;
      const title = list.length === 1 ? list[0].name : 'Lietuvos žemėlapis – brėžiniai';
      if (kind === 'kmz') A.download(base + '.kmz', KMLIO.toKmz(list, title), 'application/vnd.google-earth.kmz');
      if (kind === 'kml') A.download(base + '.kml', KMLIO.toKml(list, title), 'application/vnd.google-earth.kml+xml');
      if (kind === 'geojson') A.download(base + '.geojson', JSON.stringify({ type: 'FeatureCollection', features: list.map(it => ({ type: 'Feature', geometry: it.geometry, properties: { name: it.name, desc: it.desc, style: it.style, visible: it.visible } })) }, null, 1), 'application/geo+json');
    }

    // ---------- įvykiai ----------
    $('#drawList').addEventListener('click', e => {
      const li = e.target.closest('li[data-id]'); if (!li) return;
      const it = byId(li.dataset.id), a = e.target.closest('[data-dr]')?.dataset.dr;
      if (a === 'vis') { it.visible = e.target.checked; changed(it); return; }
      if (a === 'pick') { if (newId && newId !== it.id) closeNew(true); select(it.id, { zoom: true }); }
    });
    $('#drAllVis').onclick = () => { const v = !items.some(x => x.visible); items.forEach(x => x.visible = v); persist(); render(); };
    $('#drHalo').checked = haloOn;
    $('#drHalo').onchange = e => { haloOn = e.target.checked; localStorage.setItem('ltz-draw-halo', haloOn); renderNow(); };
    $('#drUnitA').value = A.UNITS.area; $('#drUnitL').value = A.UNITS.len;
    const onUnits = () => { A.UNITS.area = $('#drUnitA').value; A.UNITS.len = $('#drUnitL').value; localStorage.setItem('ltz-units', JSON.stringify(A.UNITS));
      renderList(); const it = byId(selId), m = $('#drEditor .dr-meas'); if (it && m) m.innerHTML = A.measureRows(geom ? { type: 'Feature', geometry: draw.getSnapshotFeature(geom.tid)?.geometry || it.geometry, properties: {} } : feat(it), true); };
    $('#drUnitA').onchange = $('#drUnitL').onchange = onUnits;
    $('#drLabels').checked = labelsOn;
    $('#drLabels').onchange = e => { labelsOn = e.target.checked; localStorage.setItem('ltz-draw-labels', labelsOn); renderLabels(); };
    $('#drImport').onchange = async e => { for (const f of e.target.files) await importFile(f); e.target.value = ''; };
    document.querySelectorAll('[data-export]').forEach(b => b.onclick = () => exportAs(b.dataset.export));
    $('#drClearAll').onclick = () => {
      const b = $('#drClearAll');
      if (b.dataset.confirm) { items = []; selId = newId = null; editor(null); persist(); render(); A.clearHighlight?.(); delete b.dataset.confirm; b.textContent = 'Ištrinti visus'; }
      else { b.dataset.confirm = 1; b.textContent = 'Tikrai ištrinti visus?'; setTimeout(() => { delete b.dataset.confirm; b.textContent = 'Ištrinti visus'; }, 3000); }
    };
    const ed = $('#drEditor');
    ed.addEventListener('input', e => {
      const k = e.target.dataset.k, it = byId(selId); if (!k || !it) return;
      if (k === 'name') { it.name = e.target.value; changed(it); return; }
      if (k === 'desc') { it.desc = e.target.value; changed(it, { list: false }); return; }
      let v = e.target.value; if (e.target.type === 'range') v = +v;
      it.style[k] = v;
      if (k === 'pattern' && v !== 'solid' && v !== 'none' && it.style.fillOpacity < 0.5) { it.style.fillOpacity = 0.8; const r = ed.querySelector('[data-k=fillOpacity]'); if (r) r.value = 0.8; }
      ed.querySelectorAll('output[data-o]').forEach(o => { const val = it.style[o.dataset.o]; o.textContent = o.dataset.o === 'fillOpacity' ? Math.round(val * 100) + ' %' : (+val).toLocaleString('lt-LT') + ' px'; });
      changed(it);
      if (k === 'pattern') editor(it.id); // parodyti / paslėpti rašto reguliatorius
    });
    ed.addEventListener('change', e => { if (e.target.dataset.dr === 'img') { const it = byId(selId); if (it) addImages(it, [...e.target.files]); } });
    ed.addEventListener('click', e => {
      const it = byId(selId); if (!it) return;
      const c = e.target.closest('[data-color]')?.dataset.color;
      if (c) { it.style.stroke = c; if (isPolyT(it.geometry.type)) it.style.fill = c; changed(it); editor(it.id); return; }
      const pk = e.target.closest('[data-dr-pkg]')?.dataset.drPkg; if (pk) { A.openPackage?.(pk, feat(it)); return; }
      const a = e.target.closest('[data-dr]')?.dataset.dr; if (!a) return;
      if (a === 'close' || a === 'ok') { closeNew(true); select(null); }
      if (a === 'discard') { closeNew(false); select(null); }
      if (a === 'geom') startGeom(it.id);
      if (a === 'fill' || a === 'holes') {
        let g;
        try { g = a === 'holes' ? noHoles(it.geometry) : fillGaps(it.geometry, +($('#drGap')?.value || 10)); } catch (err) { $('#drProg').textContent = 'Nepavyko: ' + err.message; return; }
        const left = gapsInfo(g);
        applyGeom(it, g, left ? `Užpildyta, bet ${left.toLowerCase()} Pasirink didesnį tarpą.` : 'Užpildyta – dabar galima tempti taškus.');
      }
      if (a === 'ungap' && it.prevGeom) { if (geom) endGeom(false, { keepEditor: false }); it.geometry = it.prevGeom; delete it.prevGeom; changed(it); editor(it.id); autoGeom(it.id); }
      if (a === 'undo' && geom?.live && geom.id === it.id) { const id = it.id; endGeom(false); autoGeom(id); const m = $('#drEditor .dr-meas'); if (m) m.innerHTML = A.measureRows(feat(it), true); persist(); }
      if (a === 'zoom') zoomTo(it);
      if (a === 'kmz') exportAs('kmz', [it], safeName(it.name));
      if (a === 'obj' || a === 'r16' || a === 'ifc' || a === 'dxf') A.exportTerrain(a, feat(it), $('#drProg'));
      if (a === 'view') lightbox(e.target.src);
      if (a === 'rmimg') { it.images = it.images.filter(x => x.id !== e.target.closest('[data-img]').dataset.img); changed(it); editor(it.id); }
      if (a === 'del') {
        const b = e.target.closest('button');
        if (b.dataset.confirm) { items = items.filter(x => x !== it); if (newId === it.id) newId = null; persist(); select(null); A.clearHighlight?.(); }
        else { b.dataset.confirm = 1; b.textContent = 'Tikrai ištrinti?'; setTimeout(() => { if (b.isConnected) { delete b.dataset.confirm; b.textContent = 'Ištrinti'; } }, 3000); }
      }
    });
    // kortelė (paspaudus brėžinį žemėlapyje)
    $('#cardBody').addEventListener('click', e => {
      const pk = e.target.closest('[data-dr-pkg]')?.dataset.drPkg;
      if (pk) { const it = byId(e.target.closest('.dr-pkgs')?.dataset.id); if (it) A.openPackage?.(pk, feat(it)); return; }
      const a = e.target.closest('[data-drc]')?.dataset.drc; if (!a) return;
      const id = e.target.closest('[data-drc]').dataset.id;
      if (/^(plan|ifc|dxf|obj|r16)$/.test(a)) { const it = byId(id); if (it) A.exportTerrain(a, feat(it), document.getElementById('drcProg')); return; }
      if (a === 'edit') { A.hideCard(); A.openPanel(); select(id); }
      if (a === 'del') {   // dvigubas patvirtinimas, kaip redagavimo lange
        const b = e.target.closest('button'), it = byId(id); if (!it) return;
        if (b.dataset.confirm) { if (geom?.id === id) endGeom(false, { keepEditor: false }); items = items.filter(x => x !== it); if (newId === it.id) newId = null; persist(); if (selId === id) select(null); A.clearHighlight?.(); A.hideCard(); }
        else { b.dataset.confirm = 1; b.textContent = 'Tikrai ištrinti?'; setTimeout(() => { if (b.isConnected) { delete b.dataset.confirm; b.textContent = 'Ištrinti'; } }, 3000); }
      }
      if (a === 'view') lightbox(e.target.src);
    });
    function card(it) {
      const desc = esc(it.desc).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>').replace(/\n/g, '<br>');
      A.showCard(`<p class="eyebrow">${KIND[it.geometry.type]} · mano brėžinys</p><h3>${esc(it.name)}</h3>
        ${desc ? `<p class="dr-desc">${desc}</p>` : ''}
        ${it.images?.length ? `<div class="dr-imgs card">${it.images.map(im => `<figure><img src="${im.data}" alt="${esc(im.name)}" data-drc="view" data-id="${esc(it.id)}"></figure>`).join('')}</div>` : ''}
        ${A.measureRows(feat(it), true)}
        <div class="btnrow"><button class="primary" data-drc="edit" data-id="${esc(it.id)}">Redaguoti</button><button class="danger" data-drc="del" data-id="${esc(it.id)}">Ištrinti</button></div>
        ${isPolyT(it.geometry.type) ? `<div class="act-g"><span class="act-l">Brėžiniai ir 3D modeliai</span><div class="btnrow">
          <button data-drc="plan" data-id="${esc(it.id)}" title="AutoCAD – 2D situacijos planas su sluoksniais, rėmeliu ir koordinatėmis">2D planas</button>
          <button data-drc="ifc" data-id="${esc(it.id)}" title="Revit, ArchiCAD">IFC</button><button data-drc="dxf" data-id="${esc(it.id)}" title="AutoCAD, Civil 3D">3D DXF</button>
          <button data-drc="obj" data-id="${esc(it.id)}" title="Blender">OBJ</button><button data-drc="r16" data-id="${esc(it.id)}">Aukščiai .r16</button></div></div>
          ${A.pkgButtons ? `<div data-id="${esc(it.id)}" class="dr-pkgs">${A.pkgButtons()}</div>` : ''}<p class="prog" id="drcProg"></p>` : ''}`);
    }
    const HIT = ['dr-hit', 'dr-line-solid', 'dr-line-dash', 'dr-line-dot', 'dr-pt'];
    const hitAt = pt => {
      const hs = map.queryRenderedFeatures([[pt.x - 3, pt.y - 3], [pt.x + 3, pt.y + 3]], { layers: HIT.filter(l => map.getLayer(l)) });
      // mažiausias (smulkiausias) brėžinys pirmas – kad vidinis poligonas būtų pasiekiamas
      const ids = [...new Set(hs.map(h => h.properties._id))].map(byId).filter(Boolean);
      const size = it => isPolyT(it.geometry.type) ? turf.area(it.geometry) : 0;
      return ids.sort((a, b) => size(a) - size(b))[0];
    };

    addLayers(); load();

    // teritorijų sudėjimui: brėžinys taške, naujas brėžinys iš geometrijos, esamo brėžinio formos pakeitimas
    function addGeometry(geometry, name) {
      closeNew(true);
      const it = mkItem(geometry, name ? { name } : {}); items.push(it); persist(); select(it.id, { zoom: false }); return it.id;
    }
    function setGeometry(id, geometry) {
      const it = byId(id); if (!it) return;
      if (geom?.id === id) endGeom(false, { keepEditor: false });
      it.geometry = geometry; changed(it); select(id);
    }
    return {
      polyAt: pt => { const it = hitAt(pt); return it && isPolyT(it.geometry.type) ? { id: it.id, name: it.name, geometry: it.geometry } : null; },
      selectedPoly: () => { const it = byId(selId); return it && isPolyT(it.geometry.type) ? { id: it.id, name: it.name, geometry: it.geometry } : null; },
      addGeometry, setGeometry,
      refreshMeasure: () => { const it = byId(selId), m = $('#drEditor .dr-meas'); if (it && m) m.innerHTML = A.measureRows(feat(it), true); },
      onFinish, startGeom, endGeom, liveGeom,
      isGeom: () => !!geom,
      // užbaigimo paspaudimas dar pasiekia žemėlapio „click“ – jį praleidžiame
      justFinished: () => performance.now() - finishedAt < 400,
      geomTid: () => geom?.tid,
      hover(e, tip) {
        const it = hitAt(e.point); if (!it) return false;
        map.getCanvas().style.cursor = 'pointer';
        tip.textContent = `${it.name} · ${measure(it)}`; tip.style.transform = `translate(${e.point.x + 14}px, ${e.point.y + 14}px)`; tip.hidden = false;
        return true;
      },
      click(e) {
        const it = hitAt(e.point); if (!it) return false;
        if (A.panelOpen()) { closeNew(true); select(it.id); } else { select(it.id, { edit: false }); card(it); }
        return true;
      },
      deselect() { if (!geom || geom.live) { closeNew(true); select(null); } },
      isLive: () => !!geom?.live,
      // paspaudimas žemėlapyje redaguojant formą: ant pačios figūros – nieko nedarom (tempiama), ant kito brėžinio – perjungiam
      liveClick(e) {
        const hits = draw.getFeaturesAtLngLat?.(e.lngLat, { pointerDistance: 10 }) || [];
        if (hits.some(h => h.id === geom.tid || h.properties?.selectionPoint || h.properties?.midPoint)) return false;
        return true;
      }
    };
  };
})();
