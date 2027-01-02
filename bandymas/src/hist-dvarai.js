// Istorinis režimas: dvarai ir giminių valdos pagal metus (varnelės „Dvarai“, „Giminių valdos“ istorijos meniu).
// Dvarų datos – iš Wikidata (įkūrimas P571, panaikinimas P576, savininkai P127 su pradžios ir pabaigos metais), gaunamos naršyklėje ir įsimenamos 14 d.
// Istorijoje rodomi tik dvarai su žinoma pradžia; jei pabaiga nežinoma – iki 1940 m. (sovietinė nacionalizacija).
(function () {
  const $ = s => document.querySelector(s);
  const DEF0 = 1795, DEF1 = 1940;
  const mine = { dvar: false, gim: false };
  let enriching = null;
  const Q = `SELECT ?i ?l ?lat ?lon (MIN(YEAR(?inc)) AS ?y0) (MIN(YEAR(?dis)) AS ?y1)
 (GROUP_CONCAT(DISTINCT CONCAT(COALESCE(?olt, ?oen, ""), "|", COALESCE(STR(YEAR(?s)), ""), "|", COALESCE(STR(YEAR(?e)), "")); separator=";") AS ?own) WHERE {
 VALUES ?t { wd:Q879050 wd:Q16560 wd:Q1802963 }
 ?i wdt:P31 ?t; wdt:P17 wd:Q37; p:P625/psv:P625 [ wikibase:geoLatitude ?lat; wikibase:geoLongitude ?lon ].
 OPTIONAL { ?i rdfs:label ?l. FILTER(LANG(?l) = "lt") }
 OPTIONAL { ?i wdt:P571 ?inc } OPTIONAL { ?i wdt:P576 ?dis }
 OPTIONAL { ?i p:P127 ?st. ?st ps:P127 ?o. OPTIONAL { ?o rdfs:label ?olt. FILTER(LANG(?olt) = "lt") } OPTIONAL { ?o rdfs:label ?oen. FILTER(LANG(?oen) = "en") }
   OPTIONAL { ?st pq:P580 ?s } OPTIONAL { ?st pq:P582 ?e } }
} GROUP BY ?i ?l ?lat ?lon`;
  async function wikidata() {
    const KEY = 'ltz-wd-dvarai-v1';
    try { const c = JSON.parse(localStorage.getItem(KEY) || 'null'); if (c && Date.now() - c.t < 14 * 864e5) return c.rows; } catch { }
    const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(Q), { headers: { Accept: 'application/sparql-results+json' } });
    if (!r.ok) throw new Error('wikidata ' + r.status);
    const j = await r.json();
    const v = (b, k) => b[k]?.value;
    const rows = j.results.bindings.map(b => ({ l: v(b, 'l') || '', lat: +v(b, 'lat'), lon: +v(b, 'lon'), y0: v(b, 'y0') ? +v(b, 'y0') : null, y1: v(b, 'y1') ? +v(b, 'y1') : null,
      own: (v(b, 'own') || '').split(';').map(x => x.split('|')).filter(x => x[0]).map(([n, s, e]) => [n, s ? +s : null, e ? +e : null]) })).filter(x => isFinite(x.lat));
    try { localStorage.setItem(KEY, JSON.stringify({ t: Date.now(), rows })); } catch { }
    return rows;
  }
  const stem = s => s.toLowerCase().split(/[\s-]/)[0].slice(0, 5);
  function match(fc, rows) {
    const grid = new Map(), cell = (lo, la) => Math.floor(lo * 20) + ':' + Math.floor(la * 30);
    for (const r of rows) { const k = cell(r.lon, r.lat); (grid.get(k) || grid.set(k, []).get(k)).push(r); }
    let n = 0;
    for (const f of fc.features) {
      const p = f.properties, [lo, la] = f.geometry.coordinates, st = stem(p.n);
      let best = null, bd = 2.2;
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const r of grid.get((Math.floor(lo * 20) + dx) + ':' + (Math.floor(la * 30) + dy)) || []) {
        if (!r.l || stem(r.l) !== st) continue;
        const d = Math.hypot((r.lon - lo) * 64, (r.lat - la) * 111); if (d < bd) { bd = d; best = r; }
      }
      if (!best) continue;
      const ys = [best.y0, ...best.own.map(o => o[1])].filter(x => x != null && x > 1200 && x < 1941);
      if (ys.length) { const m = Math.min(...ys); if (p.y0 == null || m < p.y0) { p.y0 = m; p.yk = 1; } n++; }
      if (best.y1 && best.y1 < 1941 && best.y1 > p.y0 && !p.y1) p.y1 = best.y1;
      if (best.own.length) p.own = best.own.sort((a, b) => (a[1] ?? 9999) - (b[1] ?? 9999)).slice(0, 8).map(([nm, s, e]) => nm + (s || e ? ` (${s || '?'}–${e || '?'})` : '')).join('; ');
    }
    return n;
  }
  // rodomi tik dvarai su žinoma pradžios data (be datų – masinis „atsiradimas“ 1795 m. klaidintų)
  const expr = { dvar: y => ['all', ['has', 'y0'], ['<=', ['get', 'y0'], y], ['>', ['coalesce', ['get', 'y1'], DEF1], y]],
                 gim: y => ['all', ['<=', ['get', 'y0'], y], ['>', ['get', 'y1'], y]] };
  // istorijos sluoksniai (geltona LDK ir kt.) pridedami vėliau – valdas ir dvarus iškeliame virš jų
  function raise() {
    const m = window.ltMap; if (!m) return;
    const ids = m.getStyle().layers.map(l => l.id), top = Math.max(ids.indexOf('hist-fill'), ids.indexOf('hist-line'), ids.indexOf('hist-units-line'));
    const mine = ['tem-gim-f', 'tem-gim-l', 'tem-gim-s', 'tem-dvar-c', 'tem-dvar-c-i'].filter(id => m.getLayer(id));
    if (mine.every(id => ids.indexOf(id) > top)) return;  // jau viršuje – nejudinti (kitaip mirksi)
    for (const id of mine) m.moveLayer(id);
  }
  // mirksėjimas: filtrą keičiame tik tada, kai pasikeičia matomų objektų rinkinys
  const lastKey = {};
  async function changed(id, y) {
    const T = window.ltThemes; let fc; try { fc = await T.getData?.(id); } catch { } if (!fc) return true;
    const ok = id === 'gim' ? p => p.y0 <= y && p.y1 > y : p => p.y0 != null && p.y0 <= y && (p.y1 ?? DEF1) > y;
    const key = fc.features.map((f, i) => ok(f.properties) ? i : '').join(',');
    if (key === lastKey[id]) return false; lastKey[id] = key; return true;
  }
  function setMenu(id, v) { const i = document.querySelector(`[data-tem="${id}"]`); if (i && i.checked !== v) { i.checked = v; i.dispatchEvent(new Event('change', { bubbles: true })); } }
  document.addEventListener('lt-hist', e => {
    const T = window.ltThemes; if (!T) return;
    const { on, y } = e.detail; window.LT_TEM_YEAR ||= {};
    // valdos: metai per globalią būseną (be filtro keitimo – nemirksi)
    const m = window.ltMap, gOn = on && y != null && $('#histGim')?.checked;
    try { m?.setGlobalStateProperty('histOn', !!gOn); if (gOn) m?.setGlobalStateProperty('histY', y); } catch { }
    if (gOn) { if (!T.isOn('gim')) { mine.gim = true; setMenu('gim', true); setTimeout(raise, 50); setTimeout(raise, 1500); } else raise(); }
    else if (mine.gim) { mine.gim = false; setMenu('gim', false); }
    for (const [id, box] of [['dvar', '#histDvar']]) {
      const want = on && y != null && $(box)?.checked;
      if (want) {
        const first = !T.isOn(id);
        window.LT_TEM_YEAR[id] = expr[id](y);
        if (first) { mine[id] = true; lastKey[id] = null; setMenu(id, true); setTimeout(raise, 50); setTimeout(raise, 1500); }
        else changed(id, y).then(c => { if (c && window.LT_TEM_YEAR[id]) { window.LT_TEM_YEAR[id] = expr[id](y); T.refilter(id); } raise(); });
        if (id === 'dvar' && !enriching) enriching = wikidata().then(rows => T.setData('dvar', fc => { const n = match(fc, rows); console.info('dvarų datos iš Wikidata:', n); })).then(() => { lastKey.dvar = null; T.refilter('dvar'); }).catch(er => console.warn('dvarų datos', er));
      } else {
        if (window.LT_TEM_YEAR[id]) { delete window.LT_TEM_YEAR[id]; lastKey[id] = null; T.refilter(id); }
        if (mine[id]) { mine[id] = false; setMenu(id, false); }
      }
    }
  });
})();
