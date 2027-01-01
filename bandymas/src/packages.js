// Informaciniai paketai: paspaudus teritoriją ar sklypą – išsami ataskaita naujame lange (spausdinama / PDF per naršyklę).
//   design   – projektuotojo paketas (sklypas ar nubraižytas plotas): vieta, kontūras ir LKS94 kampai, reljefas,
//              gruntai ir dirvožemis, apribojimai (saugomos teritorijos, Natura 2000, potvyniai, paveldas), melioracija, miškai,
//              orientacinė žemės vertė (verčių zona), pastatai su paskirtimi ir esamu užstatymo tankiu,
//              planavimo dokumentai, 3D failai
//   nature   – gamtos ir žemės paketas (bet kuris plotas): žemės danga, gruntai, dirvožemis, požeminis vanduo,
//              saugomos teritorijos, potvyniai, gamtos paveldas
//   overview – teritorijos apžvalga (savivaldybė, seniūnija, apskritis): gyventojai, pagrindiniai statistikos rodikliai
//              su vieta tarp kitų, seniūnijos, valdžia ir biudžetas, 2024 m. Seimo rinkimai, gamta
window.Packages = function (A) {
  const { map, esc, fmt, fmtArea, fmtLen } = A;
  const TITLES = { design: 'Projektuotojo paketas', nature: 'Gamtos ir žemės paketas', overview: 'Teritorijos apžvalga' };

  // ---------- duomenys ----------
  const gzCache = new Map();
  async function gz(url) {
    if (!gzCache.has(url)) gzCache.set(url, (async () => {
      const r = await fetch(new URL(url, document.baseURI).href + (url.includes('?') ? '' : '?v=' + (window.APP_V || '')));
      if (!r.ok) throw new Error(url + ' ' + r.status);
      const buf = new Uint8Array(await r.arrayBuffer());
      if (buf[0] === 0x1f && buf[1] === 0x8b) return JSON.parse(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
      return JSON.parse(new TextDecoder().decode(buf));
    })().catch(e => { gzCache.delete(url); throw e; }));
    return gzCache.get(url);
  }
  const bboxHit = (a, b) => !(a[2] < b[0] || a[0] > b[2] || a[3] < b[1] || a[1] > b[3]);
  // kiek ploto (m²) kiekvienas sluoksnio poligonas užima tiriamame plote
  async function overlaps(file, poly, nameOf) {
    const d = await gz(`data/tem/${file}.json.gz`), pb = turf.bbox(poly), res = new Map();
    for (const f of d.features) {
      if (!f.geometry || !f.geometry.type.includes('Polygon')) continue;
      const fb = f.bbox || (f.bbox = turf.bbox(f)); if (!bboxHit(pb, fb)) continue;
      let x = null; try { x = turf.intersect(turf.featureCollection([turf.feature(poly.geometry), turf.feature(f.geometry)])); } catch {}
      if (!x) continue;
      const a = turf.area(x); if (a < 1) continue;
      const k = nameOf(f.properties); res.set(k, (res.get(k) || 0) + a);
    }
    return [...res.entries()].sort((a, b) => b[1] - a[1]);
  }
  async function pointsNear(file, poly, bufM) {
    const d = await gz(`data/tem/${file}.json.gz`);
    const area = bufM ? turf.buffer(poly, bufM / 1000, { units: 'kilometers' }) : poly, pb = turf.bbox(area);
    return d.features.filter(f => { const c = f.geometry.coordinates; return c[0] >= pb[0] && c[0] <= pb[2] && c[1] >= pb[1] && c[1] <= pb[3] && turf.booleanPointInPolygon(c, area); })
      .map(f => ({ ...f.properties, inside: turf.booleanPointInPolygon(f.geometry.coordinates, poly), c: f.geometry.coordinates }));
  }

  // ---------- ataskaitos langas ----------
  const CSS = `
    @page{size:A4 portrait;margin:14mm 13mm 16mm}
    *{box-sizing:border-box} body{font:14px/1.45 Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#1f1e1c;background:#f3f2ef;margin:0}
    .page{max-width:860px;margin:0 auto;background:#fff;padding:32px 40px 48px;min-height:100vh}
    header{display:flex;justify-content:space-between;gap:16px;align-items:flex-start;border-bottom:2px solid #1f1e1c;padding-bottom:12px;margin-bottom:20px}
    header .brand{font:600 12px Inter,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#7a756c}
    h1{font:700 26px/1.2 Lora,Georgia,serif;margin:4px 0 2px} .sub{color:#6b665e;margin:0}
    .tools{display:flex;gap:8px;flex-wrap:wrap} .tools button,.files button{font:500 13px Inter,sans-serif;border:1px solid #c9c4ba;background:#fff;border-radius:8px;padding:7px 12px;cursor:pointer}
    .tools button.primary{background:#1f1e1c;color:#fff;border-color:#1f1e1c} .tools button:disabled{opacity:.55;cursor:default} .tools{align-items:center;justify-content:flex-end;max-width:340px} #zipProg{width:100%;text-align:right}
    .plan-vis{grid-template-columns:1.4fr 1fr} .zlist .plain{margin:4px 0 0;padding:6px 8px;background:#f3f6fb;border-radius:6px;font-size:12.5px;line-height:1.45} .zlist{list-style:none;margin:4px 0;padding:0;display:grid;gap:8px;font-size:13px} .zlist .sw{display:inline-block;width:11px;height:11px;border-radius:2px;margin-right:6px;vertical-align:-1px} .regs-all{margin:10px 0} .regs-all summary{cursor:pointer;font-weight:600;color:#5f5a52} .plan-legend{list-style:none;margin:0;padding:0;font-size:11.5px;display:grid;gap:3px} .plan-legend li{display:flex;gap:6px;align-items:center} .vis .plan-legend img{width:16px;height:16px;flex:none;border-radius:2px;max-height:none;aspect-ratio:auto;object-fit:contain;box-shadow:none;border:0}
    .sec{margin:10px 0 4px;break-inside:avoid} .sec-h{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;font-size:12px;margin-bottom:2px} .sec-h span{color:#5f5a52}
    .sheets{margin:10px 0 14px;padding:10px 12px;border:1px solid #ddd6c8;border-radius:10px;background:#faf8f3} .sheets small{display:block;margin:2px 0 6px} .sh-row{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;margin:4px 0 8px;font-size:14px} .sh-row label.off{opacity:.55} .sh-row select{font:inherit;padding:3px 6px;border-radius:6px;border:1px solid #c9c4ba} .sheets .primary2{font:inherit;padding:7px 12px;border-radius:8px;border:0;background:#2f3a8f;color:#fff;cursor:pointer}
    .credit{display:block;font-size:10.5px;color:#777;margin:2px 0 0}
    .ctxrow{margin:6px 0} .ctxrow select{font:inherit;padding:3px 6px;border-radius:6px;border:1px solid #c9c4ba;margin-left:6px}
    .howto{margin:-10px 0 22px;border:1px solid #e3e0da;border-radius:8px;padding:8px 12px;background:#fbfaf8} .howto summary{cursor:pointer;font-weight:600} .howto table{margin-top:6px} .howto th{width:150px;vertical-align:top} .howto th small{font-weight:400;color:#7a756c} .howto td{font-size:12.5px}
    .facts{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:-6px 0 22px} .facts:empty{display:none}
    .facts div{background:#f6f5f2;border-radius:8px;padding:8px 10px;display:grid;gap:1px} .facts span{font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:#6b665e} .facts b{font-size:15px}
    section{break-inside:avoid;margin:0 0 22px} h2{font:700 16px Inter,sans-serif;margin:0 0 8px;padding-bottom:4px;border-bottom:1px solid #e3e0da}
    h3{font:600 13px Inter,sans-serif;margin:12px 0 4px;color:#4a463f}
    .kv{display:flex;justify-content:space-between;gap:16px;padding:3px 0;border-bottom:1px dotted #e6e3dd} .kv span{color:#5d5850} .kv b{font-weight:600;text-align:right}
    .kv small{color:#8a857c;font-weight:400}
    .grid2{display:grid;grid-template-columns:1fr 1fr;gap:0 28px}
    .hint,.src{color:#7a756c;font-size:12px} .note{background:#fff7e0;border:1px solid #f0dca0;border-radius:8px;padding:8px 10px;font-size:13px}
    table{border-collapse:collapse;width:100%;font-size:12.5px} th,td{text-align:left;padding:4px 6px;border-bottom:1px solid #ebe8e2} th{color:#5d5850;font-weight:600}
    td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}
    .geo-dot{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px;vertical-align:-1px}
    .geo-ex{margin:0 0 4px 16px;color:#7a756c;font-size:12px}
    .bar{height:8px;background:#ece9e3;border-radius:4px;overflow:hidden} .bar i{display:block;height:100%}
    .seats{display:flex;flex-wrap:wrap;gap:2px;margin:6px 0} .seats i{width:10px;height:10px;border-radius:2px}
    details.party summary{display:flex;gap:6px;align-items:center;list-style:none;padding:2px 0} details.party summary i{width:10px;height:10px;border-radius:2px} details.party summary span{flex:1}
    .el-h{font-weight:600;margin:10px 0 4px}
    .map{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start} .map img,.map svg{width:100%;border:1px solid #e3e0da;border-radius:8px;background:#fafaf8}
    .load{color:#9a958c;font-style:italic}
    .files{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}
    .chart{display:block;margin:6px 0} .donut{display:flex;gap:16px;align-items:center} .donut .lg{list-style:none;margin:0;padding:0;font-size:12px;flex:1}
    .donut .lg li{display:flex;gap:6px;align-items:center;padding:1px 0} .donut .lg i{width:10px;height:10px;border-radius:2px;flex:none} .donut .lg b{margin-left:auto;font-weight:600}
    .vis{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:center;margin:6px 0 4px} .vis img{width:100%;border:1px solid #e3e0da;border-radius:8px}
    .mb{height:5px;background:#f0eee9;border-radius:3px;margin:1px 0;width:90px} .mb i{display:block;height:100%;background:#bab0ac;border-radius:3px} .mb i.a{background:#d1421b}
    @media(max-width:640px){.vis{grid-template-columns:1fr}}
    td.n{white-space:nowrap}
    .gov{margin:6px 0} .gov .el-h small{font-weight:400;color:#7a756c} .seats i{display:block}
    .gov details.party{border-top:1px solid #ebe8e2;padding:4px 0} .gov details.party summary::before{content:'▸';color:#9a958c;font-size:10px;width:8px} .gov details.party[open] summary::before{content:'▾'}
    .gov .members{font-size:12px;margin:4px 0 3px 15px}
    .fsum{display:flex;gap:8px;margin:4px 0} .fsum div{flex:1;background:#f3f2ef;border-radius:8px;padding:6px 9px;display:grid} .fsum span{font-size:11px;color:#7a756c;text-transform:uppercase} .fsum b{font-size:15px}
    .fbars{display:grid;gap:5px;margin:6px 0 4px 15px} .fbar{display:grid;gap:1px;font-size:12px} .fbar em{display:block;height:6px;border-radius:3px;background:#d1421b;min-width:2px} .fbar b{font-size:11.5px} .fbar b small{font-weight:400;color:#7a756c}
    .ftrend{display:flex;align-items:flex-end;gap:6px;height:80px;margin:8px 0 2px 15px} .ftrend div{flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center} .ftrend em{display:block;width:100%;background:#d1421b;border-radius:3px 3px 0 0} .ftrend small{font-size:10px;color:#7a756c}
    @media print{details:not([open])>*:not(summary){display:block}}
    footer{margin-top:28px;padding-top:10px;border-top:1px solid #e3e0da;color:#7a756c;font-size:11.5px}
    a{color:#0b5cad}
    .printonly{display:none}
    @media print{
      html,body{-webkit-print-color-adjust:exact;print-color-adjust:exact}
      body{background:#fff;font-size:12.5px} .page{padding:0;max-width:none;min-height:0}
      .tools,.files,.noprint{display:none!important} .printonly{display:block}
      /* skyriai gali persikelti į kitą puslapį dalimis – kad neliktų tuščių puslapių; neskaidomi tik smulkūs blokai */
      section{break-inside:auto;margin-bottom:16px} h2,h3{break-after:avoid} header{break-after:avoid}
      .vis,.map,.kv,tr,.donut,.chart,.fsum,.ftrend,.fbar,.note,img,svg{break-inside:avoid}
      .vis img,.map img{max-height:85mm;object-fit:cover}
      .hint,.src,.kv small,header .brand,.sub{color:#4d4943} .kv span,th{color:#2f2c28}
      a{color:#1f1e1c;text-decoration:none}
    }
    table.regs{width:100%;font-size:12px}table.regs td{vertical-align:top;padding:5px 6px;border-bottom:1px solid #e6e2da}table.regs small{color:#6b665e}
    .sun3{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:6px 0 2px} .sunlg{display:flex;gap:8px;align-items:center;font-size:11px;color:#6b665e;margin:0 0 8px} .sunlg i{display:block;width:120px;height:8px;border-radius:4px}
    @media(max-width:640px){.sun3{grid-template-columns:1fr}}
    .zipfmt{display:inline-block;position:relative;font-size:13px} .zipfmt summary{cursor:pointer;padding:6px 10px;border:1px solid #ccc;border-radius:6px;background:#fff} .zipfmt[open]>label,.zipfmt small{display:block} .zipfmt[open]{background:#fff;border:1px solid #ddd;border-radius:6px;padding:4px 8px 6px} .zipfmt label{margin:3px 0;white-space:nowrap}
    i.sw{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px;opacity:.7;vertical-align:-1px}
    @media(max-width:640px){.page{padding:14px 14px 32px}.grid2,.map{grid-template-columns:1fr}
      .vis,.grid2,.map,.sun3,.plan-vis{grid-template-columns:minmax(0,1fr)!important} .vis>*,.map>*,.grid2>*{min-width:0}
      svg{max-width:100%;height:auto} table{display:block;overflow-x:auto;-webkit-overflow-scrolling:touch;max-width:100%}
      header{flex-direction:column;gap:10px} .tools{max-width:none;justify-content:flex-start} #zipProg{text-align:left} h1{font-size:21px}
      .facts{grid-template-columns:repeat(2,minmax(0,1fr))}}
    .backbar{position:sticky;top:0;z-index:50;display:flex;align-items:center;gap:10px;margin:-32px -40px 16px;padding:8px 14px;padding-top:calc(8px + env(safe-area-inset-top,0px));background:#1f1e1c;color:#fff}
    .backbar button{font:600 14px Inter,sans-serif;background:#fff;color:#1f1e1c;border:0;border-radius:8px;padding:7px 12px;cursor:pointer}
    .backbar span{font-size:12px;opacity:.75;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    @media(max-width:640px){.backbar{margin:-14px -14px 12px}}
    @media print{.backbar{display:none}}`;
  const row = (k, v) => v == null || v === '' ? '' : `<div class="kv"><span>${k}</span><b>${v}</b></div>`;
  const pct = (a, tot) => tot ? fmt(a / tot * 100, a / tot < 0.1 ? 1 : 0) + ' %' : '–';
  // ---------- grafikai (SVG, spausdinami) ----------
  const PAL = ['#4e79a7', '#f28e2b', '#59a14f', '#e15759', '#76b7b2', '#edc948', '#b07aa1', '#ff9da7', '#9c755f', '#bab0ac'];
  function donut(rows, { size = 150 } = {}) {
    let list = rows.filter(r => r.share > 0).map((r, i) => ({ ...r, color: r.color || PAL[i % PAL.length] }));
    if (list.length > 7) { const rest = list.slice(6).reduce((a, r) => a + r.share, 0); list = [...list.slice(0, 6), { lab: 'Kita', share: rest, color: '#c9c4ba' }]; }
    const tot = list.reduce((a, r) => a + r.share, 0) || 1, R = size / 2, r0 = R * 0.58; let a0 = -Math.PI / 2;
    const arcs = list.map(r => {
      const a1 = a0 + r.share / tot * Math.PI * 2, big = a1 - a0 > Math.PI ? 1 : 0, P = (a, rr) => `${(R + rr * Math.cos(a)).toFixed(2)},${(R + rr * Math.sin(a)).toFixed(2)}`;
      const d = list.length === 1 ? `M${R},${R - R}A${R},${R} 0 1 1 ${R - 0.01},0Z M${R},${R - r0}A${r0},${r0} 0 1 0 ${R + 0.01},${R - r0}Z`
        : `M${P(a0, R)}A${R},${R} 0 ${big} 1 ${P(a1, R)}L${P(a1, r0)}A${r0},${r0} 0 ${big} 0 ${P(a0, r0)}Z`;
      a0 = a1; return `<path d="${d}" fill="${r.color}" stroke="#fff" stroke-width="1.2" fill-rule="evenodd"/>`;
    }).join('');
    const top = list[0];
    return `<div class="chart donut"><svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${arcs}
      <text x="${R}" y="${R - 2}" text-anchor="middle" font-size="18" font-weight="700" fill="#1f1e1c">${fmt(top.share / tot * 100, 0)}%</text>
      <text x="${R}" y="${R + 14}" text-anchor="middle" font-size="9" fill="#7a756c">${esc(top.lab.length > 22 ? top.lab.slice(0, 21) + '…' : top.lab)}</text></svg>
      <ul class="lg">${list.map(r => `<li><i style="background:${r.color}"></i>${esc(r.lab)} <b>${fmt(r.share / tot * 100, r.share / tot < 0.1 ? 1 : 0)} %</b></li>`).join('')}</ul></div>`;
  }
  function lineChart(series, { unit = '', w = 520, h = 170 } = {}) {
    if (series.length < 2) return '';
    const vs = series.map(x => x[1]), lo = Math.min(...vs), hi = Math.max(...vs), pad = (hi - lo) * 0.1 || 1, y0 = lo - pad, y1 = hi + pad;
    const X = i => 44 + i / (series.length - 1) * (w - 60), Y = v => h - 24 - (v - y0) / (y1 - y0) * (h - 40);
    const ticks = [y0 + (y1 - y0) * 0.1, (y0 + y1) / 2, y1 - (y1 - y0) * 0.1];
    const step = Math.ceil(series.length / 8);
    return `<svg class="chart" viewBox="0 0 ${w} ${h}" width="100%" font-size="10" fill="#7a756c">
      ${ticks.map(t => `<line x1="40" x2="${w - 8}" y1="${Y(t)}" y2="${Y(t)}" stroke="#ebe8e2"/><text x="36" y="${Y(t) + 3}" text-anchor="end">${fmt(t, Math.abs(t) < 100 ? 1 : 0)}</text>`).join('')}
      <polyline fill="none" stroke="#d1421b" stroke-width="2.2" points="${series.map((x, i) => `${X(i).toFixed(1)},${Y(x[1]).toFixed(1)}`).join(' ')}"/>
      ${series.map((x, i) => `<circle cx="${X(i)}" cy="${Y(x[1])}" r="2.4" fill="#d1421b"/>` + (i % step === 0 || i === series.length - 1 ? `<text x="${X(i)}" y="${h - 8}" text-anchor="middle">${esc(String(x[0]).slice(0, 4))}</text>` : '')).join('')}
      <text x="${w - 8}" y="12" text-anchor="end">${esc(unit)}</text></svg>`;
  }
  function histogram(values, { bins = 14, unit = 'm' } = {}) {
    if (!values.length) return '';
    const lo = Math.min(...values), hi = Math.max(...values), n = new Array(bins).fill(0), bw = (hi - lo) / bins || 1;
    for (const v of values) n[Math.min(bins - 1, Math.floor((v - lo) / bw))]++;
    const mx = Math.max(...n), w = 520, h = 140, cw = (w - 50) / bins;
    return `<svg class="chart" viewBox="0 0 ${w} ${h}" width="100%" font-size="10" fill="#7a756c">
      ${n.map((c, i) => `<rect x="${44 + i * cw + 1}" y="${h - 22 - c / mx * (h - 40)}" width="${cw - 2}" height="${c / mx * (h - 40)}" fill="#8fae7a"/>`).join('')}
      <text x="44" y="${h - 6}">${fmt(lo, 1)} ${unit}</text><text x="${w - 8}" y="${h - 6}" text-anchor="end">${fmt(hi, 1)} ${unit}</text>
      <text x="${(w + 44) / 2}" y="${h - 6}" text-anchor="middle">aukščių pasiskirstymas plote</text></svg>`;
  }
  const miniBars = (v, lt) => { if (v == null || lt == null || v < 0 || lt < 0) return ''; const m = Math.max(v, lt) || 1;
    return `<div class="mb"><i style="width:${v / m * 100}%" class="a"></i></div><div class="mb"><i style="width:${lt / m * 100}%"></i></div>`; };

  // ---------- plano schema (SVG, LKS94): bet kokie sluoksniai aplink plotą ----------
  // items: [{g: GeoJSON geometrija ar Feature, fill, stroke, sw, dash, op, fop, r (taškui), label}]; images: [{href, bbox:[x0,y0,x1,y1] LKS94}]
  let svgN = 0;
  function planSvg(ext, items, { poly = null, W = 360, H = 280, legend = [], legendAt = 'tl', title = '', images = [], labels = [] } = {}) {
    const id = 'pc' + (++svgN), bb = turf.bbox(ext), cs = [[bb[0], bb[1]], [bb[2], bb[1]], [bb[2], bb[3]], [bb[0], bb[3]]].map(([lo, la]) => toLKS94(lo, la));
    const X0 = Math.min(...cs.map(c => c[0])), X1 = Math.max(...cs.map(c => c[0])), Y0 = Math.min(...cs.map(c => c[1])), Y1 = Math.max(...cs.map(c => c[1]));
    const pad = 10, sc = Math.min((W - 2 * pad) / (X1 - X0 || 1), (H - 2 * pad) / (Y1 - Y0 || 1)), ox = (W - (X1 - X0) * sc) / 2, oy = (H - (Y1 - Y0) * sc) / 2;
    const XY = (x, y) => [ox + (x - X0) * sc, H - oy - (y - Y0) * sc];
    const P = ([lo, la]) => { const [x, y] = toLKS94(lo, la), [a, b] = XY(x, y); return `${a.toFixed(1)},${b.toFixed(1)}`; };
    const geomPath = g => { g = g?.geometry || g; if (!g) return ''; const t = g.type, C = g.coordinates;
      if (t === 'Polygon') return C.map(r => 'M' + r.map(P).join('L') + 'Z').join('');
      if (t === 'MultiPolygon') return C.map(p => p.map(r => 'M' + r.map(P).join('L') + 'Z').join('')).join('');
      if (t === 'LineString') return 'M' + C.map(P).join('L');
      if (t === 'MultiLineString') return C.map(l => 'M' + l.map(P).join('L')).join('');
      if (t === 'GeometryCollection') return g.geometries.map(geomPath).join('');
      return ''; };
    const el = it => { const g = it.g?.geometry || it.g; if (!g) return '';
      if (g.type === 'Point') { const [a, b] = P(g.coordinates).split(','); return `<circle cx="${a}" cy="${b}" r="${it.r || 3}" fill="${it.fill || '#333'}" stroke="${it.stroke || '#fff'}" stroke-width="${it.sw ?? 1}"/>`; }
      return `<path d="${geomPath(g)}" fill="${it.fill || 'none'}" fill-opacity="${it.fop ?? 1}" stroke="${it.stroke || 'none'}" stroke-width="${it.sw ?? 1}" stroke-opacity="${it.op ?? 1}"${it.dash ? ` stroke-dasharray="${it.dash}"` : ''} fill-rule="evenodd" stroke-linecap="round" stroke-linejoin="round"/>`; };
    const img = im => { const [a, b] = XY(im.bbox[0], im.bbox[3]), [c, d] = XY(im.bbox[2], im.bbox[1]); return `<image href="${esc(im.href)}" x="${a.toFixed(1)}" y="${b.toFixed(1)}" width="${(c - a).toFixed(1)}" height="${(d - b).toFixed(1)}" preserveAspectRatio="none" opacity="${im.op ?? 1}"/>`; };
    const lbl = l => { const [a, b] = P(l.at).split(','); return `<text x="${a}" y="${b}" font-size="${l.size || 9}" font-weight="${l.bold ? 700 : 400}" text-anchor="${l.anchor || 'middle'}" fill="${l.color || '#333'}" stroke="#fff" stroke-width="2.5" paint-order="stroke">${esc(l.t)}</text>`; };
    const nice = [2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000].find(v => v * sc > 45) || 200000;
    const lg = legend.length ? `<g transform="translate(8,${legendAt === 'bl' ? H - legend.length * 13 - 22 : title ? 22 : 8})"><rect width="${8 + Math.max(...legend.map(l => l[1].length)) * 5.2 + 18}" height="${legend.length * 13 + 6}" rx="4" fill="#fff" fill-opacity=".85"/>${legend.map(([c, t, kind], i) => `<g transform="translate(6,${i * 13 + 4})">${kind === 'line' ? `<line x1="0" x2="12" y1="5" y2="5" stroke="${c}" stroke-width="2.5"/>` : kind === 'dash' ? `<line x1="0" x2="12" y1="5" y2="5" stroke="${c}" stroke-width="1.6" stroke-dasharray="3 2"/>` : `<rect width="12" height="9" rx="2" fill="${c}"/>`}<text x="17" y="8.5" font-size="9">${esc(t)}</text></g>`).join('')}</g>` : '';
    return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="Inter,sans-serif" font-size="10" style="max-width:100%;background:#fafaf7;border:1px solid #ddd;border-radius:6px">
      <defs><clipPath id="${id}"><rect x="0" y="0" width="${W}" height="${H}"/></clipPath></defs>
      <g clip-path="url(#${id})">${images.map(img).join('')}${items.map(el).join('')}${poly ? `<path d="${geomPath(poly)}" fill="none" stroke="#c92a2a" stroke-width="2"/>` : ''}${labels.map(lbl).join('')}</g>
      ${title ? `<text x="8" y="14" font-size="10.5" font-weight="600" fill="#333">${esc(title)}</text>` : ''}${lg}
      ${images.length ? `<text x="${W - 4}" y="${H - 22}" font-size="6.5" text-anchor="end" fill="#fff" stroke="#000" stroke-width="1.6" stroke-opacity=".45" paint-order="stroke">${images[0].credit || ESRI_IMG}</text>` : ''}
      <g transform="translate(${W - 8 - nice * sc},${H - 12})"><rect width="${(nice * sc).toFixed(1)}" height="4" fill="#333"/><text y="-3" font-size="9">${nice >= 1000 ? nice / 1000 + ' km' : nice + ' m'}</text></g>
      <g transform="translate(${W - 16},${title ? 30 : 20})"><path d="M0,-12 L5,2 L0,-1 L-5,2Z" fill="#333"/><text x="-3" y="12" font-size="9">Š</text></g></svg>`;
  }
  // ortofoto pagrindas schemoms: pirmiausia Lietuvos ortofoto (NŽT ORT10LT, CC BY 4.0) – vienas paveikslėlis tiesiai LKS94 sistemoje;
  // nepavykus – ESRI World Imagery plytelės sujungiamos į vieną paveikslėlį (LKS94 bbox – planSvg „images“)
  const orthoCache = new Map();
  // neryškus ortofoto fonas schemoms – kad būtų pagal ką orientuotis
  const faintBg = async ext => { try { const o = await orthoImage(turf.bbox(ext), 600); return o ? [{ ...o, op: 0.42 }] : []; } catch { return []; } };
  const NZT_ORT = 'https://www.geoportal.lt/arcgis/rest/services/NZT/ORT10LT_2024_2026/MapServer/export';
  const NZT_CREDIT = 'ORT10LT © Nacionalinė žemės tarnyba (CC BY 4.0)';
  function orthoNzt(bboxLL, px) {
    const cs = [[bboxLL[0], bboxLL[1]], [bboxLL[2], bboxLL[1]], [bboxLL[2], bboxLL[3]], [bboxLL[0], bboxLL[3]]].map(([lo, la]) => toLKS94(lo, la));
    const bb = [Math.min(...cs.map(c => c[0])), Math.min(...cs.map(c => c[1])), Math.max(...cs.map(c => c[0])), Math.max(...cs.map(c => c[1]))];
    const W = Math.min(1400, Math.round(px)), H = Math.max(1, Math.round(W * (bb[3] - bb[1]) / (bb[2] - bb[0])));
    const url = `${NZT_ORT}?bbox=${bb.map(v => v.toFixed(1)).join(',')}&bboxSR=3346&imageSR=3346&size=${W},${H}&format=jpg&f=image`;
    return new Promise(res => {
      const im = new Image(); im.crossOrigin = 'anonymous'; const t = setTimeout(() => res(null), 15000);
      im.onload = () => { clearTimeout(t); try { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.getContext('2d').drawImage(im, 0, 0); res({ href: cv.toDataURL('image/jpeg', 0.82), bbox: bb, credit: NZT_CREDIT }); } catch { res(null); } };
      im.onerror = () => { clearTimeout(t); res(null); };
      im.src = url;
    });
  }
  function orthoImage(bboxLL, px = 700) {
    const key = bboxLL.map(v => v.toFixed(5)).join(',') + '|' + px;
    if (orthoCache.has(key)) return orthoCache.get(key);
    const pr = (async () => {
      const nz = await orthoNzt(bboxLL, px); if (nz) return nz;
      const [w, s, e, n] = bboxLL, X = lo => (lo + 180) / 360, Y = la => { const r = la * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2; };
      let z = Math.min(19, Math.max(10, Math.round(Math.log2(px / 256 / (X(e) - X(w))))));
      const N = 2 ** z, tx0 = Math.floor(X(w) * N), tx1 = Math.floor(X(e) * N), ty0 = Math.floor(Y(n) * N), ty1 = Math.floor(Y(s) * N);
      if ((tx1 - tx0 + 1) * (ty1 - ty0 + 1) > 48) return null;
      const cv = document.createElement('canvas'), Wp = Math.round((X(e) - X(w)) * N * 256), Hp = Math.round((Y(s) - Y(n)) * N * 256);
      cv.width = Wp; cv.height = Hp; const ctx = cv.getContext('2d'); ctx.fillStyle = '#e9ecef'; ctx.fillRect(0, 0, Wp, Hp); let ok = 0;
      const tpl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
      const jobs = [];
      for (let x = tx0; x <= tx1; x++) for (let y = ty0; y <= ty1; y++) jobs.push(new Promise(res => { const im = new Image(); im.crossOrigin = 'anonymous';
        im.onload = () => { ctx.drawImage(im, Math.round((x / N - X(w)) * N * 256), Math.round((y / N - Y(n)) * N * 256), 256, 256); ok++; res(); }; im.onerror = () => res();
        im.src = tpl.replace('{z}', z).replace('{y}', y).replace('{x}', x); }));
      await Promise.all(jobs); if (!ok) return null;
      let href; try { href = cv.toDataURL('image/jpeg', 0.8); } catch { return null; }
      const cs = [[w, s], [e, s], [e, n], [w, n]].map(([lo, la]) => toLKS94(lo, la));
      return { href, bbox: [Math.min(...cs.map(c => c[0])), Math.min(...cs.map(c => c[1])), Math.max(...cs.map(c => c[0])), Math.max(...cs.map(c => c[1]))], credit: ESRI_IMG };
    })().catch(() => null);
    orthoCache.set(key, pr); return pr;
  }
  // horizontalios juostos (paprastas palyginimas): rows [{lab, v, color, txt}]
  function hbars(rows, { w = 330, max = null, mark = null, markLab = '' } = {}) {
    const m = max ?? Math.max(...rows.map(r => r.v), mark || 0, 1e-9), lw = 128, bw = w - lw - 70, rh = 18, h = rows.length * rh + (mark != null ? 14 : 4);
    const X = v => lw + Math.max(0, Math.min(1, v / m)) * bw;
    return `<svg class="chart" viewBox="0 0 ${w} ${h}" width="100%" style="max-width:${w}px" font-family="Inter,sans-serif" font-size="10">
      ${rows.map((r, i) => `<text x="${lw - 6}" y="${i * rh + 12}" text-anchor="end" fill="#5d5850">${esc(r.lab)}</text><rect x="${lw}" y="${i * rh + 3}" width="${bw}" height="11" rx="3" fill="#f0eee9"/><rect x="${lw}" y="${i * rh + 3}" width="${Math.max(1, X(r.v) - lw).toFixed(1)}" height="11" rx="3" fill="${r.color || '#4e79a7'}"/><text x="${X(r.v) + 4}" y="${i * rh + 12}" fill="#1f1e1c" font-weight="600">${esc(r.txt ?? fmt(r.v))}</text>`).join('')}
      ${mark != null ? `<line x1="${X(mark)}" x2="${X(mark)}" y1="0" y2="${rows.length * rh + 2}" stroke="#c92a2a" stroke-width="1.5" stroke-dasharray="3 2"/><text x="${X(mark)}" y="${h - 2}" text-anchor="middle" fill="#c92a2a" font-size="9">${esc(markLab)}</text>` : ''}</svg>`;
  }
  // žemėlapio vaizdai – po vieną (žemėlapis bendras)
  let snapQ = Promise.resolve();
  const queueSnap = fn => (snapQ = snapQ.then(fn, fn));

  // ataskaitos numeris: data + trumpas ploto „pirštų atspaudas“ (tas pats plotas tą pačią dieną – tas pats numeris)
  function docNo(poly) {
    const d = new Date(), ymd = d.getFullYear().toString().slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
    let h = 2166136261; for (const ch of JSON.stringify(poly.geometry).slice(0, 4000)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    return `LTZ-${ymd}-${(h >>> 0).toString(36).toUpperCase().slice(0, 5).padStart(5, '0')}`;
  }
  function openWindow(type, name, no) {
    const w = window.open('', '_blank');
    if (!w) { alert('Naršyklė užblokavo naują langą. Leisk iššokančius langus šiai svetainei ir bandyk dar kartą.'); return null; }
    const today = new Date().toLocaleDateString('lt-LT');
    const pageBoxes = `@page{@bottom-left{content:"lt-zemelapis.lt · ${esc(TITLES[type])} · Nr. ${no}";font:9px Inter,sans-serif;color:#6b665e}@bottom-right{content:"Puslapis " counter(page) " iš " counter(pages);font:9px Inter,sans-serif;color:#6b665e}}`;
    w.document.write(`<!doctype html><html lang="lt"><head><meta charset="utf-8"><title>${esc(TITLES[type])} – ${esc(name)}</title>
      <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>${CSS}${pageBoxes}</style></head><body><div class="page">
      <div class="backbar noprint"><button type="button" onclick="window.close();setTimeout(function(){if(!window.closed){history.length>1?history.back():document.querySelector('.backbar span').textContent='Uždaryk šį langą naršyklės mygtuku'}},400)">← Grįžti į žemėlapį</button><span>${esc(TITLES[type])}</span></div>
      <header><div><div class="brand">Lietuvos žemėlapis · ${esc(TITLES[type])}</div><h1>${esc(name)}</h1><p class="sub">Parengta ${today} · Nr. ${no} · lt-zemelapis.lt</p></div>
      <div class="tools"><button class="primary" onclick="print()">Spausdinti / PDF</button><button id="zipBtn" disabled title="Ataskaita, 3D failai, kontūras ir aprašas viename ZIP faile">Ruošiama…</button>${type === 'design' ? `<details class="zipfmt"><summary>Formatai ZIP'e</summary>${ZIPFMT.map(([k, t]) => `<label><input type="checkbox" data-zf="${k}"${zipFmt().includes(k) ? ' checked' : ''}> ${t}</label>`).join('')}<small class="hint">Pasirinkimas atsimenamas. Mažiau formatų – mažesnis failas ir greičiau.</small></details>` : ''}<span id="zipProg" class="hint"></span></div></header>
      <div class="facts" id="facts"></div>
      <main id="m"></main>
      ${type === 'design' ? `<p class="note noprint" style="margin-top:20px">Beta versija – kol kas nemokamai. Ruošiama išsamesnė versija su tiksliu LiDAR reljefu visoje Lietuvoje, PDF ataskaita ir paketais paštu. <a href="${new URL('paketas/', location.origin + (location.pathname.startsWith('/bandymas') ? '/bandymas/' : '/')).href}" target="_blank" rel="noopener">Užsirašyk į laukiančiųjų sąrašą →</a></p>` : ''}
      <footer><b>Šaltiniai.</b> © Registrų centras (sklypai, ribos, adresai; CC BY 4.0); NŽT – GRPK pastatai ir tinklai${window.ltLidarYear ? ', LiDAR (© Nacionalinė žemės tarnyba, CC BY 4.0)' : ''}; EK JRC DBSM R2025 pastatų aukščiai (CC BY 4.0);
      Teritorijų planavimo dokumentų registras (planai, reglamentai); VSTT (saugomos teritorijos, Natura 2000); Kultūros vertybių registras (paveldas); NŽT ir savivaldybės (melioracija); Valstybinė miškų tarnyba (miškų kadastras); Registrų centras (verčių zonos); AAA (potvyniai, oro tarša, vandenys); NVSC (triukšmo žemėlapiai);
      Lietuvos geologijos tarnyba (geologija); Valstybės duomenų agentūra (statistika; CC BY 4.0); © OpenStreetMap bendraautoriai (ODbL), OpenFreeMap / © OpenMapTiles; aukščiai – Mapzen / AWS Terrain Tiles;
      ortofoto schemose – ORT10LT © Nacionalinė žemės tarnyba (CC BY 4.0), jei nepasiekiama – Powered by Esri: Esri, Vantor, Earthstar Geographics. Visi šaltiniai – lt-zemelapis.lt → Apie → Šaltiniai ir licencijos.<br>
      Duomenys informaciniai: jie nepakeičia geodezinių matavimų, inžinerinių tyrinėjimų ir oficialių registrų išrašų. Ataskaitos Nr. ${no}.</footer></div></body></html>`);
    w.document.close();
    return w;
  }
  // sekcija: iškart antraštė su „skaičiuojama“, turinys įrašomas, kai paruoštas
  function section(w, title, fn) {
    const s = w.document.createElement('section');
    s.innerHTML = `<h2>${title}</h2><p class="load">Skaičiuojama…</p>`;
    w.document.getElementById('m').appendChild(s);
    return (async () => {
      try { const html = await fn(s); if (html != null) s.innerHTML = `<h2>${title}</h2>` + (html || '<p class="hint">Duomenų nėra.</p>'); }
      catch (e) { s.innerHTML = `<h2>${title}</h2><p class="hint">Nepavyko: ${esc(e.message || e)}</p>`; }
    })();
  }

  // ---------- bendros dalys ----------
  // kontūro brėžinys (SVG) su mastelio juosta ir šiaurės rodykle, LKS94
  function outlineSvg(poly) {
    const rings = (poly.geometry.type === 'Polygon' ? [poly.geometry.coordinates] : poly.geometry.coordinates).map(p => p.map(r => r.map(([lo, la]) => toLKS94(lo, la))));
    const all = rings.flat(2); const xs = all.map(p => p[0]), ys = all.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), W = 400, H = 300, pad = 30;
    const s = Math.min((W - 2 * pad) / (x1 - x0 || 1), (H - 2 * pad) / (y1 - y0 || 1));
    const X = x => pad + (x - x0) * s + ((W - 2 * pad) - (x1 - x0) * s) / 2, Y = y => H - pad - (y - y0) * s - ((H - 2 * pad) - (y1 - y0) * s) / 2;
    const d = rings.map(p => p.map(r => 'M' + r.map(([x, y]) => `${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join('L') + 'Z').join('')).join('');
    const nice = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000, 20000, 50000].find(v => v * s > 60) || 100000;
    const corners = rings.length === 1 && rings[0].length === 1 && rings[0][0].length <= 41 ? rings[0][0].slice(0, -1) : null;
    return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="Inter,sans-serif" font-size="10">
      <path d="${d}" fill="#ffd8c2" fill-opacity=".55" stroke="#d1421b" stroke-width="1.6" fill-rule="evenodd"/>
      ${corners ? corners.map(([x, y], i) => `<circle cx="${X(x)}" cy="${Y(y)}" r="2.4" fill="#d1421b"/><text x="${X(x) + 4}" y="${Y(y) - 4}" fill="#5d5850">${i + 1}</text>`).join('') : ''}
      <g transform="translate(${W - 18},${H - 34})"><path d="M0,-14 L6,6 L0,2 L-6,6Z" fill="#1f1e1c"/><text y="18" text-anchor="middle" font-weight="700">Š</text></g>
      <g transform="translate(${pad},${H - 12})"><rect width="${nice * s}" height="4" fill="#1f1e1c"/><text x="${nice * s + 6}" y="5">${nice >= 1000 ? nice / 1000 + ' km' : nice + ' m'}</text></g></svg>`;
  }
  function cornerTable(poly) {
    if (poly.geometry.type !== 'Polygon') return '';
    const r = poly.geometry.coordinates[0].slice(0, -1); if (r.length > 40) return `<p class="hint">Kontūras turi ${r.length} taškų – koordinatės pateiktos 3D failuose (DXF, IFC).</p>`;
    let len = 0;
    const rows = r.map(([lo, la], i) => {
      const [E, N] = toLKS94(lo, la), [lo2, la2] = r[(i + 1) % r.length], m = turf.distance([lo, la], [lo2, la2], { units: 'meters' }); len += m;
      return `<tr><td>${i + 1}</td><td class="n">${fmt(N, 2)}</td><td class="n">${fmt(E, 2)}</td><td class="n">${fmt(m, 2)}</td></tr>`;
    }).join('');
    return `<table><tr><th>Taškas</th><th class="n">X (šiaurė), m</th><th class="n">Y (rytai), m</th><th class="n">Iki kito taško, m</th></tr>${rows}</table>
      <p class="hint">Koordinatės LKS94 (EPSG:3346), apskaičiuotos iš viešų kadastro žemėlapio duomenų – orientacinės, ne geodezinių matavimų.</p>`;
  }
  // Žemėlapio vaizdai ataskaitai piešiami ATSKIRAME, paslėptame žemėlapyje pačiame ataskaitos lange:
  // pagrindinis žemėlapis nejuda ir sluoksniai jame nesijunginėja, o vaizdai ruošiami net žiūrint žemėlapį.
  function snapshot(w, poly, layerKeys) { return queueSnap(() => snapshotPopup(w, poly, layerKeys).catch(() => snapshotMain(poly, layerKeys))); }
  // dabartinio pagrindo šaltinis (žemėlapio vaizdams ataskaitoje; Esri – „Powered by Esri“)
  function baseCredit() {
    const l = map.getStyle().layers.find(x => /^base-/.test(x.id) && (x.layout?.visibility ?? 'visible') !== 'none');
    const a = l && window.CONFIG?.basemaps?.[l.id.replace(/^base-/, '')]?.attribution;
    return a ? a.replace(/<[^>]+>/g, '') : '';
  }
  const ESRI_IMG = 'Powered by Esri · Esri, Vantor, Earthstar Geographics';
  function snapStyle() {
    const st = map.getStyle(), vis = l => (l.layout?.visibility ?? 'visible') !== 'none';
    const layers = st.layers.filter(l => l.type === 'background' || (/^base-/.test(l.id) && vis(l))
      || (/^(seniunijos|savivaldybes|apskritys|valstybe)-d?line$/.test(l.id) && vis(l)) || (/^parcels-o?line-/.test(l.id) && vis(l)));
    const used = new Set(layers.map(l => l.source).filter(Boolean));
    const sources = Object.fromEntries(Object.entries(st.sources).filter(([k]) => used.has(k)));
    sources['snap-ol'] = { type: 'geojson', data: { type: 'FeatureCollection', features: [] } };
    layers.push({ id: 'snap-ol-case', type: 'line', source: 'snap-ol', paint: { 'line-color': '#ffffff', 'line-width': 5, 'line-opacity': 0.85 } },
      { id: 'snap-ol', type: 'line', source: 'snap-ol', paint: { 'line-color': '#ff4d00', 'line-width': 2.6 } });
    return { version: 8, sources, layers };
  }
  function popupMap(w) {
    return w.__snapMap ||= (async () => {
      // paslėptas puslapis su savo žemėlapiu ataskaitos lange (matomame lange vaizdai piešiami ir tada, kai žiūri pagrindinį žemėlapį)
      const fr = w.document.createElement('iframe'); fr.className = 'noprint snapframe'; fr.setAttribute('aria-hidden', 'true'); fr.tabIndex = -1;
      fr.style.cssText = 'position:fixed;left:0;top:0;width:1000px;height:680px;border:0;opacity:0;pointer-events:none;z-index:-1';
      fr.src = new URL('snap.html?v=' + (window.APP_V || ''), document.baseURI).href;
      w.document.body.append(fr);
      await new Promise((res, rej) => { fr.onload = res; setTimeout(() => rej(new Error('vaizdų puslapis neįsikėlė')), 20000); });
      const fw = fr.contentWindow; if (!fw.snapReady) throw new Error('vaizdų puslapis neparuoštas');
      const M = new fw.maplibregl.Map({ container: fw.document.getElementById('m'), style: snapStyle(), interactive: false, attributionControl: false, preserveDrawingBuffer: true, pixelRatio: 2, fadeDuration: 0 });
      await new Promise((res, rej) => { M.once('load', res); setTimeout(() => rej(new Error('vaizdo žemėlapis neįsikėlė')), 20000); });
      return M;
    })();
  }
  async function snapshotPopup(w, poly, layerKeys) {
    const M = await popupMap(w);
    M.getSource('snap-ol').setData(poly);
    // mažiems plotams – bent ~400 m aplinkos, kad būtų matyti vieta ir duomenų langeliai neatrodytų stambūs
    let [x0, y0, x1, y1] = turf.bbox(poly); const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, mx = 0.0032, my = 0.0019;
    if (x1 - x0 < mx * 2 && y1 - y0 < my * 2) { x0 = Math.min(x0, cx - mx); x1 = Math.max(x1, cx + mx); y0 = Math.min(y0, cy - my); y1 = Math.max(y1, cy + my); }
    M.fitBounds([[x0, y0], [x1, y1]], { padding: 40, animate: false, maxZoom: 18 });
    const b = M.getBounds();
    const cleanup = layerKeys && A.geo?.renderOn ? await A.geo.renderOn(M, layerKeys, [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]) : null;
    try {
      await new Promise(r => { const t = setTimeout(r, 20000); M.once('idle', () => { clearTimeout(t); r(); }); M.triggerRepaint(); });
      return M.getCanvas().toDataURL('image/jpeg', 0.86);
    } finally { cleanup?.(); }
  }
  // teritorijų planavimo dokumentų vaizdai ataskaitai (TPDR) – tame pačiame paslėptame žemėlapyje su ploto riba
  function planShots(w, poly) {
    return queueSnap(async () => {
      if (!A.plans?.reportPlans) return [];
      const M = await popupMap(w);
      M.getSource('snap-ol').setData(poly);
      let [x0, y0, x1, y1] = turf.bbox(poly); const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, mx = 0.0032, my = 0.0019;
      if (x1 - x0 < mx * 2 && y1 - y0 < my * 2) { x0 = Math.min(x0, cx - mx); x1 = Math.max(x1, cx + mx); y0 = Math.min(y0, cy - my); y1 = Math.max(y1, cy + my); }
      M.fitBounds([[x0, y0], [x1, y1]], { padding: 40, animate: false, maxZoom: 18 });
      const bb = M.getBounds(), b = [bb.getWest(), bb.getSouth(), bb.getEast(), bb.getNorth()], cv = M.getCanvas();
      const list = await A.plans.reportPlans(b, cv.clientWidth, cv.clientHeight), out = [];
      for (const g of list) {
        const id = 'snap-plan';
        M.addSource(id, { type: 'image', url: g.url, coordinates: [[b[0], b[3]], [b[2], b[3]], [b[2], b[1]], [b[0], b[1]]] });
        M.addLayer({ id, type: 'raster', source: id, paint: { 'raster-opacity': 0.85, 'raster-fade-duration': 0 } }, 'snap-ol-case');
        try {
          await new Promise(r => { const t = setTimeout(r, 25000); M.once('idle', () => { clearTimeout(t); r(); }); M.triggerRepaint(); });
          out.push({ ...g, img: M.getCanvas().toDataURL('image/jpeg', 0.86) });
        } finally { M.removeLayer(id); M.removeSource(id); }
      }
      return out;
    }).catch(() => []);
  }
  // atsarginis būdas (jei paslėpto žemėlapio sukurti nepavyko) – pagrindiniame žemėlapyje
  async function snapshotMain(poly, layerKeys) {
    let restore = null, fills = [];
    for (const l of map.getStyle().layers) if (l.type === 'fill' && /^(dr-|td-|mrg-)/.test(l.id)) { fills.push([l.id, map.getPaintProperty(l.id, 'fill-opacity')]); map.setPaintProperty(l.id, 'fill-opacity', 0); }
    const cam = { center: map.getCenter(), zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() };
    try {
      A.highlight?.(poly);
      map.fitBounds(turf.bbox(poly), { padding: 60, animate: false, bearing: 0, pitch: 0, maxZoom: 18 });
      if (layerKeys && A.geo?.isolate) restore = await A.geo.isolate(layerKeys); // duomenys kraunami jau šiam vaizdui
      await new Promise(r => { map.once('idle', r); setTimeout(r, 6000); });
      const url = await new Promise(r => { map.once('render', () => { try { r(map.getCanvas().toDataURL('image/jpeg', 0.85)); } catch { r(null); } }); map.triggerRepaint(); });
      return url;
    } catch { return null; } finally { if (restore) restore(); for (const [id, v] of fills) map.setPaintProperty(id, 'fill-opacity', v); map.jumpTo(cam); }
  }
  function adminPlace(poly) {
    const c = turf.pointOnFeature(poly).geometry.coordinates;
    const find = lvl => (A.data[lvl]?.features || []).find(f => turf.booleanPointInPolygon(c, f));
    return { sav: find('savivaldybes'), sen: find('seniunijos'), aps: find('apskritys'), c };
  }
  async function terrainStats(poly) {
    const res = await window.exportTerrain(poly, { tiles: A.demTiles, maxSide: 90 });
    const m = res.mesh, i = res.info; let sl = 0, n = 0, maxS = 0;
    for (let t = 0; t < m.tri.length; t += 3) {
      const P = k => [m.pos[3 * m.tri[t + k]], m.pos[3 * m.tri[t + k] + 1], m.pos[3 * m.tri[t + k] + 2]];
      const [a, b, c] = [P(0), P(1), P(2)];
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0];
      const s = Math.atan2(Math.hypot(nx, ny), Math.abs(nz)) * 180 / Math.PI; sl += s; n++; maxS = Math.max(maxS, s);
    }
    const c = turf.pointOnFeature(poly).geometry.coordinates;
    const hs = []; for (let k = 2; k < m.pos.length; k += 3) hs.push(m.pos[k]);
    return { min: i.rawMin, max: i.rawMax, step: i.step, mean: n ? sl / n : 0, maxS, center: res.ground(c[0], c[1]), hs };
  }
  // ---------- reljefo pjūviai: A–A′ išilgai ilgiausios ploto krypties, B–B′ statmenai, abu per centrą, šiek tiek už ribos;
  //            + savi pjūviai: plane spustelėjus du taškus (iki 8), su pastatais; visi pjūviai – DXF brėžiniu ----------
  const SEC_COL = ['#d1421b', '#1c6dd0', '#2b8a3e', '#ae3ec9', '#e8590c', '#0c8599', '#5c940d', '#c2255c', '#364fc7', '#862e9c'];
  const SEC_MAX = 8;
  async function profilesHtml(poly, w, preset = []) {
    const c = turf.centroid(poly).geometry.coordinates, kx = Math.cos(c[1] * Math.PI / 180) * 111320, ky = 110574;
    const toXY = ([lo, la]) => [(lo - c[0]) * kx, (la - c[1]) * ky], toLL = ([x, y]) => [c[0] + x / kx, c[1] + y / ky];
    let V = (poly.geometry.type === 'Polygon' ? [poly.geometry.coordinates] : poly.geometry.coordinates).flatMap(p => p[0]).map(toXY);
    if (V.length > 400) V = V.filter((_, i) => i % Math.ceil(V.length / 400) === 0);
    let bestA = Infinity, dA = [1, 0], R = 100;
    for (let i = 0; i + 1 < V.length; i++) {
      const ex = V[i + 1][0] - V[i][0], ey = V[i + 1][1] - V[i][1], l = Math.hypot(ex, ey); if (l < 0.5) continue;
      const u = [ex / l, ey / l], v = [-u[1], u[0]]; let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (const [x, y] of V) { const p = x * u[0] + y * u[1], q = x * v[0] + y * v[1]; a0 = Math.min(a0, p); a1 = Math.max(a1, p); b0 = Math.min(b0, q); b1 = Math.max(b1, q); }
      const ar = (a1 - a0) * (b1 - b0); if (ar < bestA) { bestA = ar; dA = (a1 - a0) >= (b1 - b0) ? u : v; R = Math.hypot(a1 - a0, b1 - b0); }
    }
    const dB = [-dA[1], dA[0]];
    // pjūvis: p0, p1 – vietinės koordinatės (m); a, b – kur linija kerta plotą (atstumai nuo p0)
    const mkLine = (p0, p1, lab) => {
      const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), d = [(p1[0] - p0[0]) / len, (p1[1] - p0[1]) / len];
      let a = null, b = null; for (let k = 0; k <= 300; k++) { const t = k / 300 * len; if (turf.booleanPointInPolygon(toLL([p0[0] + d[0] * t, p0[1] + d[1] * t]), poly)) { if (a === null) a = t; b = t; } }
      return { lab, p0, p1, len, d, a, b };
    };
    const auto = dir => { let t0 = null, t1 = null; for (let k = -300; k <= 300; k++) { const t = k / 300 * R; if (turf.booleanPointInPolygon(toLL([dir[0] * t, dir[1] * t]), poly)) { if (t0 === null) t0 = t; t1 = t; } } if (t0 === null) { t0 = -R / 4; t1 = R / 4; } const e = Math.max(10, (t1 - t0) * 0.15); return [[dir[0] * (t0 - e), dir[1] * (t0 - e)], [dir[0] * (t1 + e), dir[1] * (t1 + e)]]; };
    const secs = [mkLine(...auto(dA), 'A'), mkLine(...auto(dB), 'B')];
    // aukščių ir pastatų sritis – plotas su aplinka (savi pjūviai gali išeiti už ploto)
    const ext = turf.bbox(turf.buffer(poly, Math.max(0.03, Math.min(0.15, R * 0.4 / 1000)), { units: 'kilometers' }));
    const extXY = [toXY([ext[0], ext[1]]), toXY([ext[2], ext[3]])];
    const res = await window.exportTerrain(turf.bboxPolygon(ext), { tiles: A.demTiles, maxSide: 200 });
    let blds = [];
    try { if (A.buildings) blds = (await A.buildings.within(turf.bboxPolygon(ext), { maxKm2: 3 })).list.slice(0, 1500).map(x => ({ h: x.p?.hm ?? x.p?.h ?? x.h, rings: (x.geom.type === 'Polygon' ? [x.geom.coordinates] : x.geom.coordinates).map(p => p[0].map(toXY)) })).filter(x => x.h > 0); } catch {}
    const calc = q => {
      q.pts = []; const N = Math.max(80, Math.min(400, Math.round(q.len / 1.5)));
      for (let k = 0; k <= N; k++) { const t = q.len * k / N, z = res.ground(...toLL([q.p0[0] + q.d[0] * t, q.p0[1] + q.d[1] * t])); q.pts.push([t, Number.isFinite(z) ? z : null]); }
      // pastatai, kuriuos kerta linija: atkarpos [t0, t1] ir aukštis
      q.bld = [];
      for (const bl of blds) for (const r of bl.rings) {
        const ts = [];
        for (let i = 0; i + 1 < r.length; i++) { const P = r[i], Q = r[i + 1], ex = Q[0] - P[0], ey = Q[1] - P[1], den = q.d[0] * ey - q.d[1] * ex; if (Math.abs(den) < 1e-9) continue;
          const t = ((P[0] - q.p0[0]) * ey - (P[1] - q.p0[1]) * ex) / den, u = ((P[0] - q.p0[0]) * q.d[1] - (P[1] - q.p0[1]) * q.d[0]) / den; if (u >= 0 && u <= 1 && t >= 0 && t <= q.len) ts.push(t); }
        ts.sort((x, y) => x - y); for (let k = 0; k + 1 < ts.length; k += 2) if (ts[k + 1] - ts[k] > 0.3) q.bld.push([ts[k], ts[k + 1], bl.h]);
      }
      return q;
    };
    secs.forEach(calc);
    const st = { secs, user: [], res, blds, toXY, toLL, poly };
    // pjūviai, nubraižyti žemėlapyje prieš atidarant paketą ([[lon,lat],[lon,lat]])
    for (const [a, b] of (preset || []).slice(0, SEC_MAX)) st.user.push(calc(mkLine(toXY(a), toXY(b), String.fromCharCode(67 + st.user.length))));
    const zRange = () => { const all = st.secs.concat(st.user).flatMap(q => q.pts.map(p => p[1]).filter(z => z !== null).concat(q.bld.map(bb => { const z = q.pts.find(p => p[0] >= bb[0] && p[1] !== null)?.[1]; return z != null ? z + bb[2] : null; }).filter(z => z != null))); if (!all.length) return null; let lo = Math.min(...all), hi = Math.max(...all); const zr = Math.max(2, hi - lo); return [lo - zr * 0.15, hi + zr * 0.1]; };
    if (!zRange()) return '';
    // planas su pjūvių linijomis (spustelėjus – savi pjūviai)
    const PW = 360, PH = 280, pd = 18, bx0 = extXY[0][0], bx1 = extXY[1][0], by0 = extXY[0][1], by1 = extXY[1][1];
    const sc = Math.min((PW - 2 * pd) / (bx1 - bx0 || 1), (PH - 2 * pd) / (by1 - by0 || 1));
    const ox = pd + ((PW - 2 * pd) - (bx1 - bx0) * sc) / 2, oy = pd + ((PH - 2 * pd) - (by1 - by0) * sc) / 2;
    const PX = x => ox + (x - bx0) * sc, PY = y => PH - oy - (y - by0) * sc, UX = px => bx0 + (px - ox) / sc, UY = py => by0 + (PH - oy - py) / sc;
    const colOf = (q, i) => SEC_COL[i % SEC_COL.length];
    const ring = (poly.geometry.type === 'Polygon' ? [poly.geometry.coordinates] : poly.geometry.coordinates).map(p => p[0].map(toXY));
    const planSvgSec = (pending) => {
      const all = st.secs.concat(st.user);
      return `<svg viewBox="0 0 ${PW} ${PH}" class="chart secpick" role="img" aria-label="Pjūvių vieta" style="cursor:crosshair"><rect width="${PW}" height="${PH}" fill="#f6f5f2" rx="8"/>
      ${blds.map(bl => bl.rings.map(r => `<path d="M${r.map(([x, y]) => `${PX(x).toFixed(1)},${PY(y).toFixed(1)}`).join('L')}Z" fill="#cfcac2" stroke="#8a857c" stroke-width=".5"/>`).join('')).join('')}
      ${ring.map(r => `<path d="M${r.map(([x, y]) => `${PX(x).toFixed(1)},${PY(y).toFixed(1)}`).join('L')}Z" fill="#e6efe0" fill-opacity=".6" stroke="#3d5a2a" stroke-width="1.6"/>`).join('')}
      ${all.map((q, i) => `<line x1="${PX(q.p0[0])}" y1="${PY(q.p0[1])}" x2="${PX(q.p1[0])}" y2="${PY(q.p1[1])}" stroke="${colOf(q, i)}" stroke-width="2" stroke-dasharray="7 4"/>
          <text x="${PX(q.p0[0])}" y="${PY(q.p0[1])}" dy="-5" font-size="13" font-weight="700" fill="${colOf(q, i)}" text-anchor="middle">${q.lab}</text>
          <text x="${PX(q.p1[0])}" y="${PY(q.p1[1])}" dy="-5" font-size="13" font-weight="700" fill="${colOf(q, i)}" text-anchor="middle">${q.lab}′</text>`).join('')}
      ${pending ? `<circle cx="${PX(pending[0])}" cy="${PY(pending[1])}" r="4" fill="#c92a2a"/>` : ''}
      <g transform="translate(${PW - 18},28)"><path d="M0,-14 L6,4 L0,0 L-6,4Z" fill="#1f1e1c"/><text y="16" font-size="10" text-anchor="middle">Š</text></g></svg>`;
    };
    // pjūvio grafikas (bendras aukščių mastelis)
    const chart = (q, i, zmin, zmax) => {
      const W = 760, H = 200, L = 46, Rr = 12, T = 16, Bm = 28, len = q.len, col = colOf(q, i);
      const X = t => L + t / len * (W - L - Rr), Y = z => T + (zmax - z) / (zmax - zmin) * (H - T - Bm);
      const ok = q.pts.filter(p => p[1] !== null); if (ok.length < 2) return '';
      const path = ok.map((p, k) => `${k ? 'L' : 'M'}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('');
      const inside = q.a != null ? ok.filter(p => p[0] >= q.a && p[0] <= q.b) : ok;
      const zi = inside.map(p => p[1]), dz = zi.length ? Math.max(...zi) - Math.min(...zi) : 0;
      let mx = 0, sum = 0; for (let k = 1; k < inside.length; k++) { const g = Math.abs(inside[k][1] - inside[k - 1][1]) / ((inside[k][0] - inside[k - 1][0]) || 1) * 100; mx = Math.max(mx, g); sum += g; } const slope = inside.length > 1 ? sum / (inside.length - 1) : 0;
      const zAt = t => { let best = null; for (const p of ok) if (best === null || Math.abs(p[0] - t) < Math.abs(best[0] - t)) best = p; return best[1]; };
      const ticks = [0, 1, 2, 3].map(k => zmin + (zmax - zmin) * (k + 0.5) / 4);
      const xt = []; const stp = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find(v => len / v <= 8) || 1000; for (let t = 0; t <= len; t += stp) xt.push(t);
      const bl = q.bld.map(([t0, t1, h]) => { const g0 = Math.min(zAt(t0), zAt(t1)); return `<rect x="${X(t0).toFixed(1)}" y="${Y(g0 + h).toFixed(1)}" width="${Math.max(1, X(t1) - X(t0)).toFixed(1)}" height="${(Y(g0) - Y(g0 + h)).toFixed(1)}" fill="#bdb6ab" stroke="#6b665e" stroke-width=".7"/><text x="${((X(t0) + X(t1)) / 2).toFixed(1)}" y="${(Y(g0 + h) - 3).toFixed(1)}" font-size="9" text-anchor="middle" fill="#5d5850">${fmt(h, 0)} m</text>`; }).join('');
      return `<div class="sec"><div class="sec-h"><b style="color:${col}">Pjūvis ${q.lab}–${q.lab}′</b><span>${q.a != null ? `plote: ilgis ${fmt(q.b - q.a, 0)} m · ` : `ilgis ${fmt(len, 0)} m · `}aukščių skirtumas ${fmt(dz, 1)} m · vid. nuolydis ${fmt(slope, 1)} % · didž. ${fmt(mx, 0)} %${q.bld.length ? ` · kerta pastatų: ${q.bld.length}` : ''}</span></div>
        <svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="Pjūvis ${q.lab}">
        ${q.a != null ? `<rect x="${X(q.a)}" y="${T}" width="${X(q.b) - X(q.a)}" height="${H - T - Bm}" fill="#eef4ea"/>` : ''}
        ${ticks.map(z => `<line x1="${L}" x2="${W - Rr}" y1="${Y(z)}" y2="${Y(z)}" stroke="#e3e0da"/><text x="${L - 6}" y="${Y(z) + 4}" font-size="10" text-anchor="end" fill="#7a756c">${fmt(z, 1)}</text>`).join('')}
        ${xt.map(t => `<text x="${X(t)}" y="${H - 10}" font-size="10" text-anchor="middle" fill="#7a756c">${fmt(t, 0)}</text>`).join('')}
        ${bl}
        <path d="${path}L${X(ok[ok.length - 1][0])},${H - Bm}L${X(ok[0][0])},${H - Bm}Z" fill="${col}" fill-opacity=".12"/>
        <path d="${path}" fill="none" stroke="${col}" stroke-width="2"/>
        ${q.a != null ? `<line x1="${X(q.a)}" x2="${X(q.a)}" y1="${T}" y2="${H - Bm}" stroke="#3d5a2a" stroke-dasharray="3 3"/><line x1="${X(q.b)}" x2="${X(q.b)}" y1="${T}" y2="${H - Bm}" stroke="#3d5a2a" stroke-dasharray="3 3"/><text x="${(X(q.a) + X(q.b)) / 2}" y="${T + 12}" font-size="10" text-anchor="middle" fill="#3d5a2a">plotas</text>` : ''}
        <text x="${L}" y="${T - 4}" font-size="12" font-weight="700" fill="${col}">${q.lab}</text><text x="${W - Rr}" y="${T - 4}" font-size="12" font-weight="700" fill="${col}" text-anchor="end">${q.lab}′</text>
        <text x="${W - Rr}" y="${H - 1}" font-size="9" text-anchor="end" fill="#9a958c">atstumas, m · aukštis LAS07, m</text></svg></div>`;
    };
    const charts = () => { const [zmin, zmax] = zRange(); return st.secs.concat(st.user).map((q, i) => chart(q, i, zmin, zmax)).join(''); };
    // DXF: visi pjūviai tikru masteliu (1 vienetas = 1 m), vienas po kitu
    st.dxf = () => {
      const o = [], g = (cd, v) => o.push(cd, v), f = x => (+x).toFixed(3), used = new Set();
      const poly2 = (ly, pts, cl = false) => { used.add(ly); g(0, 'POLYLINE'); g(8, ly); g(66, 1); g(70, cl ? 1 : 0); g(10, '0.0'); g(20, '0.0'); g(30, '0.0'); for (const p of pts) { g(0, 'VERTEX'); g(8, ly); g(10, f(p[0])); g(20, f(p[1])); g(30, '0.0'); } g(0, 'SEQEND'); g(8, ly); };
      const line = (ly, a, b) => { used.add(ly); g(0, 'LINE'); g(8, ly); g(10, f(a[0])); g(20, f(a[1])); g(30, '0.0'); g(11, f(b[0])); g(21, f(b[1])); g(31, '0.0'); };
      const text = (ly, p, h, t, al = 0, rot = 0) => { used.add(ly); g(0, 'TEXT'); g(8, ly); g(10, f(p[0])); g(20, f(p[1])); g(30, '0.0'); g(40, f(h)); g(1, t); if (rot) g(50, rot); if (al) { g(72, al); g(11, f(p[0])); g(21, f(p[1])); g(31, '0.0'); } };
      let y0 = 0, x1max = 0;
      for (const q of st.secs.concat(st.user)) {
        const ok = q.pts.filter(p => p[1] !== null); if (ok.length < 2) continue;
        const zs = ok.map(p => p[1]).concat(q.bld.map(bb => (ok.find(p => p[0] >= bb[0])?.[1] ?? ok[0][1]) + bb[2]));
        const zmin = Math.floor(Math.min(...ok.map(p => p[1])) - 2), zmax = Math.max(...zs) + 2, th = Math.max(0.8, Math.min(3, q.len / 120));
        const Y = z => y0 + (z - zmin);
        text('PJUVIU_PAVADINIMAI', [0, Y(zmax) + th * 2.5], th * 1.6, `Pjūvis ${q.lab}–${q.lab}′  (M 1:1, aukščiai LAS07, m)`);
        text('PJUVIU_PAVADINIMAI', [0, Y(zmax) + th * 0.6], th * 1.3, q.lab); text('PJUVIU_PAVADINIMAI', [q.len, Y(zmax) + th * 0.6], th * 1.3, q.lab + '′', 2);
        poly2('PJUVIS_ZEME', ok.map(p => [p[0], Y(p[1])]));
        // lyginamoji linija, atstumų ir aukščių eilutės
        line('PJUVIS_SKALE', [0, Y(zmin)], [q.len, Y(zmin)]); text('PJUVIS_SKALE', [-th, Y(zmin)], th * 0.8, 'L.l. ' + zmin.toFixed(2).replace('.', ','), 2);
        const stp = [5, 10, 20, 25, 50, 100].find(v => q.len / v <= 15) || 100;
        for (let t = 0; t <= q.len + 1e-6; t += stp) { const z = ok.reduce((b2, p) => Math.abs(p[0] - t) < Math.abs(b2[0] - t) ? p : b2)[1];
          line('PJUVIS_SKALE', [t, Y(zmin)], [t, Y(zmin) - th]); text('PJUVIS_SKALE', [t, Y(zmin) - th * 2.4], th * 0.8, String(+t.toFixed(1)).replace('.', ','), 1);
          text('PJUVIS_AUKSCIAI', [t, Y(zmin) - th * 4.2], th * 0.8, z.toFixed(2).replace('.', ','), 1); line('PJUVIS_SKALE', [t, Y(zmin)], [t, Y(z)]); }
        text('PJUVIS_SKALE', [-th, Y(zmin) - th * 2.4], th * 0.8, 'Atstumas, m', 2); text('PJUVIS_AUKSCIAI', [-th, Y(zmin) - th * 4.2], th * 0.8, 'Žemės aukštis, m', 2);
        const zt = (zmax - zmin) > 40 ? 10 : (zmax - zmin) > 15 ? 5 : (zmax - zmin) > 6 ? 2 : 1;
        for (let z = Math.ceil(zmin / zt) * zt; z <= zmax; z += zt) { line('PJUVIS_SKALE', [-th * 0.6, Y(z)], [0, Y(z)]); text('PJUVIS_SKALE', [-th, Y(z) - th * 0.4], th * 0.8, String(z), 2); }
        line('PJUVIS_SKALE', [0, Y(zmin)], [0, Y(zmax)]);
        if (q.a != null) for (const t of [q.a, q.b]) { line('PJUVIS_SKLYPO_RIBA', [t, Y(zmin)], [t, Y(zmax)]); text('PJUVIS_SKLYPO_RIBA', [t + th * 0.3, Y(zmax) - th * 1.2], th * 0.8, 'ploto riba'); }
        for (const [t0, t1, h] of q.bld) { const g0 = Math.min(...ok.filter(p => p[0] >= t0 - 1 && p[0] <= t1 + 1).map(p => p[1]), Infinity); const gg = Number.isFinite(g0) ? g0 : ok[0][1];
          poly2('PJUVIS_PASTATAI', [[t0, Y(gg)], [t1, Y(gg)], [t1, Y(gg + h)], [t0, Y(gg + h)]], true); text('PJUVIS_PASTATAI', [(t0 + t1) / 2, Y(gg + h) + th * 0.4], th * 0.75, `h ${String(+h.toFixed(1)).replace('.', ',')} m`, 1); }
        x1max = Math.max(x1max, q.len); y0 = Y(zmin) - th * 10 - (zmax - zmin) - th * 6;
      }
      text('PJUVIU_PAVADINIMAI', [0, y0], 1.2, 'lt-zemelapis.lt – reljefo pjūviai iš atviro aukščių modelio / LiDAR; orientaciniai, ne geodezinė nuotrauka. Geologija pjūviuose – kai bus gręžinių duomenys.');
      const L = [['PJUVIS_ZEME', 3], ['PJUVIS_PASTATAI', 8], ['PJUVIS_SKLYPO_RIBA', 1], ['PJUVIS_SKALE', 7], ['PJUVIS_AUKSCIAI', 7], ['PJUVIU_PAVADINIMAI', 7]].filter(x => used.has(x[0]));
      const h = ['999', 'lt-zemelapis.lt – reljefo pjūviai', '0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$DWGCODEPAGE', '3', 'ANSI_1257', '9', '$INSUNITS', '70', '6', '0', 'ENDSEC',
        '0', 'SECTION', '2', 'TABLES', '0', 'TABLE', '2', 'LAYER', '70', String(L.length), ...L.flatMap(([nm, col]) => ['0', 'LAYER', '2', nm, '70', '0', '62', String(col), '6', 'CONTINUOUS']), '0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES'];
      let out = ''; for (let i = 0; i < h.length; i += 2) out += String(h[i]).padStart(3) + '\r\n' + h[i + 1] + '\r\n';
      for (let i = 0; i < o.length; i += 2) out += String(o[i]).padStart(3) + '\r\n' + o[i + 1] + '\r\n';
      return window.modelExport.cp1257(out + '  0\r\nENDSEC\r\n  0\r\nEOF\r\n');
    };
    // sąveika: spustelėjus du taškus – naujas pjūvis
    if (w) setTimeout(() => {
      const root = w.document.getElementById('secTool'); if (!root) return;
      w.__secDxf = () => st.dxf();
      w.__secLines = () => st.secs.concat(st.user).map(q => ({ lab: q.lab, a: toLL(q.p0), b: toLL(q.p1) }));
      let pending = null;
      const redraw = () => {
        root.querySelector('.secplan').innerHTML = planSvgSec(pending);
        root.querySelector('.seclist').textContent = st.user.length ? `Savų pjūvių: ${st.user.length} iš ${SEC_MAX}.` : '';
        w.document.getElementById('secCharts').innerHTML = charts();
      };
      root.addEventListener('click', e => {
        const sv = e.target.closest('.secpick');
        if (sv) {
          if (st.user.length >= SEC_MAX) return;
          const r = sv.getBoundingClientRect(), x = UX((e.clientX - r.left) / r.width * PW), y = UY((e.clientY - r.top) / r.height * PH);
          const xx = Math.max(bx0, Math.min(bx1, x)), yy = Math.max(by0, Math.min(by1, y));
          if (!pending) { pending = [xx, yy]; redraw(); return; }
          if (Math.hypot(xx - pending[0], yy - pending[1]) < 3) return;
          const lab = String.fromCharCode(67 + st.user.length);   // C, D, E…
          st.user.push(calc(mkLine(pending, [xx, yy], lab))); pending = null; redraw(); return;
        }
        if (e.target.closest('[data-sec=undo]')) { st.user.pop(); pending = null; redraw(); }
        if (e.target.closest('[data-sec=dxf]')) { window.__dl('pjuviai.dxf', st.dxf(), 'application/dxf'); }
      });
    }, 0);
    const [zmin, zmax] = zRange(), ve = (secs[0].len / 760) / ((zmax - zmin) / 156);
    return `<h3>Reljefo pjūviai</h3><div class="vis" id="secTool"><div><div class="secplan">${planSvgSec(null)}</div>
      <p class="noprint hint" style="margin:4px 0">Savi pjūviai: <b>spustelėkite plane du taškus</b> – pradžią ir pabaigą (iki ${SEC_MAX}). Pjūviai kerta ir pastatus.</p>
      <div class="noprint btnrow"><button type="button" data-sec="undo">Atšaukti paskutinį</button><button type="button" data-sec="dxf">Atsisiųsti pjūvius (DXF)</button><span class="seclist hint"></span></div></div>
      <div><p class="hint">Automatiniai pjūviai per ploto centrą: <b style="color:${SEC_COL[0]}">A–A′</b> – išilgai ploto (ilgąja kraštine), <b style="color:${SEC_COL[1]}">B–B′</b> – statmenai jai. Linijos tęsiasi ~15 % už ploto ribos; žalsvas fonas – pats plotas, pilki blokai – pastatai su aukščiais.</p>
      <p class="src">Aukščiai paryškinti ~${fmt(ve, 0)} kartų (vertikalus mastelis didesnis už horizontalų). DXF faile – tikras mastelis 1:1, su atstumų ir aukščių eilutėmis.</p></div></div><div id="secCharts">${charts()}</div>`;
  }
  const PROT = { np: 'Nacionalinis parkas', rp: 'Regioninis parkas', rez: 'Rezervatas', dr: 'Draustinis', bios: 'Biosferos poligonas', kt: 'Kita' };
  const HER = { pil: 'Piliakalnis', baz: 'Bažnyčia', dvr: 'Dvaras', kar: 'Karinis paveldas', kap: 'Kapinės', arc: 'Archeologija', pam: 'Paminklas', ind: 'Industrinis', sod: 'Sodyba', urb: 'Urbanistika', prk: 'Parkas', kt: 'Kita' };
  const FLOOD = { 10: 'Kartą per 10 metų', 100: 'Kartą per 100 metų', 1000: 'Kartą per 1000 metų' };
  // ---------- 3. Projektavimo sąlygos vietai ----------
  // LST EN 1991-1-3 ir 1991-1-4 nacionaliniai priedai: sniego zonos I/II (1,2 / 1,6 kN/m²), vėjo zonos I/II/III (24 / 28 / 32 m/s).
  // Zonų ribos – NA žemėlapiuose (pagal rajonus); čia – preliminarus priskyrimas, kurį projektuotojas privalo patikslinti.
  const COAST = [[20.95, 55.28], [21.02, 55.45], [21.08, 55.62], [21.10, 55.72], [21.07, 55.85], [21.05, 55.93], [21.06, 56.07]];  // Baltijos jūros krantas
  const COAST_MUN = /Klaipėdos|Neringos|Palangos|Šilutės/;
  const FROST = [ // normatyvinis įšalo gylis, cm (10 % / 2 % tikimybė) – Statybinė klimatologija, 1995 (Taminskas ir kt.)
    { c: [25.28, 54.69], n: 'Vilniaus apylinkės (priesmėliai)', d10: 134, d2: 170 }, { c: [24.82, 56.20], n: 'Biržų apylinkės (priemoliai)', d10: 113, d2: 154 },
    { c: [21.30, 55.49], n: 'Šilutės apylinkės (smėliai, durpės)', d10: 79, d2: 108 }];
  async function designCondHtml(poly, place) {
    const c = turf.centroid(poly).geometry.coordinates, sav = place?.sav?.properties.name || '';
    const dSea = turf.pointToLineDistance(c, turf.lineString(COAST), { units: 'kilometers' });
    const coastal = COAST_MUN.test(sav) || dSea < 10;
    const east = c[0] > 24.6 && !coastal;
    const fr = FROST.map(f => ({ ...f, d: turf.distance(c, f.c) })).sort((a, b) => a.d - b.d)[0];
    let roadD = null; try { const els = await window.ContextData?.osm(turf.bbox(turf.buffer(poly, 0.03, { units: 'kilometers' }))); for (const e of els || []) if (/^(motorway|trunk|primary|secondary|tertiary|residential|service)/.test(e.tags?.highway || '')) { const d = turf.pointToLineDistance(c, turf.lineString(e.geometry.map(p => [p.lon, p.lat])), { units: 'meters' }); roadD = roadD == null ? d : Math.min(roadD, d); } } catch {}
    const exp = [['XC1–XC4', 'karbonizacija – visam lauko ir drėgnose patalpose esančiam gelžbetoniui', true],
      ['XF1–XF4', 'šaldymas ir atšildymas – visoje Lietuvoje lauko konstrukcijoms (XF3/XF4 – horizontaliems paviršiams, ypač su ledą tirpdančiomis druskomis)', true],
      ['XD1–XD3', 'chloridai iš ledą tirpdančių druskų' + (roadD != null ? ` – artimiausias kelias ar gatvė ~${fmt(roadD, 0)} m nuo centro` : '') + '; aktualu konstrukcijoms prie važiuojamosios dalies, aikštelėms, garažams', roadD != null && roadD < 30],
      ['XS1–XS3', `jūros druskos – ${dSea < 5 ? 'vieta arti jūros (' + fmt(dSea, 1) + ' km): ore esančios druskos (XS1)' : 'jūra už ' + fmt(dSea, 0) + ' km – paprastai netaikoma'}`, dSea < 5],
      ['XA1–XA3', 'cheminė agresija gruntinio vandens ar grunto – nustatoma tik inžineriniais geologiniais tyrimais', false]];
    const ltMap = (() => {
      const lt = window.LT_DATA?.valstybe; if (!lt) return '';
      const items = [{ g: lt.features[0].geometry, stroke: '#6b665e', sw: 1 },
        { g: turf.lineString(COAST), stroke: '#1c7ed6', sw: 2.5 },
        { g: turf.lineString([[24.6, 53.88], [24.6, 56.45]]), stroke: '#868e96', sw: 1, dash: '4 3' },
        ...FROST.map(f => ({ g: turf.point(f.c), r: f.n === fr.n ? 6 : 4.5, fill: f.n === fr.n ? '#1971c2' : '#a5d8ff', stroke: '#fff', sw: 1.5 })),
        { g: turf.point(c), r: 5, fill: '#c92a2a', stroke: '#fff', sw: 2 }];
      const labels = [...FROST.map(f => ({ at: [f.c[0], f.c[1] - 0.13], t: `${f.d10} cm`, size: 9, bold: f.n === fr.n, color: '#1864ab' })),
        { at: [c[0], c[1] + 0.12], t: 'čia', size: 10, bold: true, color: '#c92a2a' }, { at: [24.68, 56.33], t: 'sniegas: I | II (apytiksliai)', size: 8, anchor: 'middle', color: '#868e96' }];
      return planSvg(lt, items, { W: 340, H: 230, labels, legendAt: 'bl', legend: [['#c92a2a', 'vieta'], ['#1971c2', 'įšalo gylio stotis (10 %)'], ['#1c7ed6', 'jūros krantas', 'line']] });
    })();
    const frostBars = hbars(FROST.map(f => ({ lab: f.n.split(' (')[0], v: f.d10, color: f.n === fr.n ? '#1971c2' : '#a5d8ff', txt: `${f.d10} cm (iki ${f.d2})` })), { max: 180 });
    return `${ltMap ? `<div class="vis">${ltMap}<div>${frostBars}<p class="hint">Normatyvinis grunto įšalo gylis trijuose matavimų rajonuose; paryškintas artimiausias.</p></div></div>` : ''}
      <h3>Klimato apkrovos (Eurokodas 1, Lietuvos nacionaliniai priedai)</h3>
      ${row('Sniego apkrova ant žemės s<sub>k</sub>', `${east ? '1,6' : '1,2'} kN/m² <small>(tikėtina ${east ? 'II' : 'I'} zona; I – 1,2, II – 1,6 kN/m²)</small>`)}
      ${row('Pagrindinis vėjo greitis v<sub>b,0</sub>', `${coastal ? '28–32' : '24'} m/s <small>(${coastal ? 'pajūris – II–III zona' : 'tikėtina I zona'}; I – 24, II – 28, III – 32 m/s)</small>`)}
      ${row('Atstumas iki jūros', fmt(dSea, dSea < 10 ? 1 : 0) + ' km')}
      <p class="hint">Zonų ribos nustatytos nacionalinių priedų žemėlapiuose pagal rajonus (pvz. Vilnius – sniego II, vėjo I zona). Čia – preliminarus priskyrimas pagal vietą; projektuotojas privalo patikslinti LST EN 1991-1-3/NA ir LST EN 1991-1-4/NA.</p>
      <h3>Grunto įšalo gylis</h3>
      ${row('Artimiausias matavimų rajonas', esc(fr.n))}${row('Normatyvinis įšalo gylis', `${fr.d10} cm <small>(10 % tikimybė; retai – iki ${fr.d2} cm)</small>`)}
      <p class="hint">Lietuvoje giliausias įšalas – Vilniaus apylinkių priesmėliuose, sekliausias – Šilutės smėliuose ir durpėse. Tikrasis gylis priklauso nuo grunto (žr. „Gruntai“) – pamatų gylį nustato konstruktorius pagal geologinius tyrimus.</p>
      <h3>Betono poveikio klasės (LST EN 206)</h3>
      <table><tr><th>Klasė</th><th>Kada taikoma</th><th>Šiai vietai</th></tr>${exp.map(([k, d, on]) => `<tr><td><b>${k}</b></td><td>${esc(d)}</td><td>${on ? '<b>tikėtina</b>' : '—'}</td></tr>`).join('')}</table>
      <h3>Gruntinis vanduo</h3><p class="hint">Gruntinio vandens gylio atvirų duomenų nėra. Požeminio vandens telkinys ir gruntai – skyriuje „Gruntai, dirvožemis ir žemės danga“; lygį nustato inžineriniai geologiniai tyrimai (STR 1.04.02).</p>
      <p class="src">LST EN 1991-1-3/NA, LST EN 1991-1-4/NA (zonų reikšmės – VGTU vadovas „Statybinių konstrukcijų apkrovos“); įšalas – Statybinė klimatologija (1995), cit. Taminskas, Švedas; LST EN 206. Orientacinė informacija – ne projektinis sprendinys.</p>`;
  }
  // ---------- 4. Prisijungimai ir atstumai ----------
  async function connectHtml(poly) {
    const c = turf.centroid(poly).geometry.coordinates, rows = [], draw = [], near = [];
    const lineOf = f => f.geometry.type === 'LineString' ? f : f.geometry.type === 'MultiLineString' ? turf.lineString(f.geometry.coordinates[0]) : turf.lineString(f.geometry.coordinates[0]);
    const nearest = (fc, filt = () => true) => { let best = null; for (const f of fc.features) { if (!filt(f)) continue; let d; try { d = turf.pointToLineDistance(c, lineOf(f), { units: 'meters' }); } catch { continue; } if (!best || d < best.d) best = { d, f }; } return best; };
    const ext = turf.buffer(poly, 0.3, { units: 'kilometers' }), eb = turf.bbox(ext), inExt = f => { const b = turf.bbox(f); return !(b[2] < eb[0] || b[0] > eb[2] || b[3] < eb[1] || b[1] > eb[3]); };
    const mark = (best, color, line) => { if (!best || best.d > 300) return; try { const np = turf.nearestPointOnLine(line || lineOf(best.f), c); near.push({ to: np.geometry.coordinates, d: best.d, color }); } catch {} };
    try {
      const gzj = async u => { const r = await fetch(u); return JSON.parse(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text()); };
      const [el, gas] = await Promise.all([gzj('data/tinklai/elektra.json.gz'), gzj('data/tinklai/dujos.json.gz')]);
      const e35 = nearest(el, f => f.properties.v <= 35), e110 = nearest(el, f => f.properties.v >= 110), g = nearest(gas, f => f.properties.t === 'dujos');
      if (e35) rows.push(['Elektros linija 35 kV', e35.d, e35.f.properties.u ? 'požeminė' : 'oro']);
      if (e110) rows.push([`Elektros linija ${e110.f.properties.v} kV`, e110.d, e110.f.properties.u ? 'požeminė' : 'oro']);
      if (g) rows.push(['Magistralinis / skirstomasis dujotiekis', g.d, 'GRPK']);
      for (const f of el.features) if (inExt(f)) draw.push({ g: f, stroke: '#e03131', sw: f.properties.v >= 110 ? 2 : 1.4, dash: f.properties.u ? '4 3' : '' });
      for (const f of gas.features) if (inExt(f)) draw.push({ g: f, stroke: '#f2a900', sw: 1.8, dash: '6 3' });
      mark(e35, '#e03131'); mark(e110, '#e03131'); mark(g, '#f2a900');
    } catch (e) { console.warn('tinklai', e); }
    let roads = [];
    const RC = { 'Magistralinis kelias': ['#7048e8', 3.2], 'Krašto kelias': ['#9775fa', 2.6], 'Rajoninis / vietinis kelias': ['#b197fc', 2], 'Gatvė': ['#868e96', 1.6], 'Privažiavimas': ['#adb5bd', 1], 'Geležinkelis': ['#343a40', 1.6] };
    try {
      const els = await window.ContextData?.osm(turf.bbox(turf.buffer(poly, 0.6, { units: 'kilometers' }))) || [];
      const CAT = [['Magistralinis kelias', /^(motorway|trunk)/], ['Krašto kelias', /^primary/], ['Rajoninis / vietinis kelias', /^(secondary|tertiary)/], ['Gatvė', /^(residential|unclassified|living_street)/], ['Privažiavimas', /^service/], ['Geležinkelis', null]];
      for (const [nm, re] of CAT) {
        let best = null;
        for (const e of els) { const ok = re ? re.test(e.tags?.highway || '') : e.tags?.railway === 'rail'; if (!ok || !e.geometry || e.geometry.length < 2) continue; const ln = turf.lineString(e.geometry.map(p => [p.lon, p.lat])); const d = turf.pointToLineDistance(c, ln, { units: 'meters' });
          if (!best || d < best.d) best = { d, ln }; if (inExt(ln)) draw.unshift({ g: ln, stroke: RC[nm][0], sw: RC[nm][1], dash: nm === 'Geležinkelis' ? '5 2' : '' }); }
        if (best != null) { roads.push([nm, best.d]); if (nm !== 'Privažiavimas') mark(best, RC[nm][0], best.ln); }
      }
    } catch (e) { console.warn('keliai', e); }
    const tr = (n, d, x = '') => `<tr><td>${esc(n)}</td><td>${d > 600 && /kelias|Gatvė|Privaž|Geležink/.test(n) ? '> 600 m' : fmtLen(d)}</td><td>${esc(x)}</td></tr>`;
    const items = [...draw, ...near.map(n => ({ g: turf.lineString([c, n.to]), stroke: n.color, sw: 1, dash: '2 2' })), { g: turf.point(c), r: 3.5, fill: '#c92a2a' }];
    const labels = near.map(n => ({ at: [(c[0] + n.to[0]) / 2, (c[1] + n.to[1]) / 2], t: fmt(n.d, 0) + ' m', size: 9, bold: true, color: n.color }));
    const bgR = draw.length ? await faintBg(ext) : [];
    const plan = draw.length ? planSvg(ext, items, { poly, labels, images: bgR, legend: [['#7048e8', 'keliai', 'line'], ['#868e96', 'gatvės', 'line'], ['#343a40', 'geležinkelis', 'dash'], ['#e03131', 'elektros linijos', 'line'], ['#f2a900', 'dujotiekiai', 'dash']] }) : '';
    return `<p class="hint">Atstumai – nuo ploto centro iki artimiausios linijos ašies.</p>
      ${plan ? `<div class="vis">${plan}<div>` : '<div>'}
      <h3>Keliai</h3>${roads.length ? `<table><tr><th>Kas</th><th>Atstumas</th><th></th></tr>${roads.map(([n, d]) => tr(n, d)).join('')}</table>` : '<p class="hint">Kelių duomenų gauti nepavyko.</p>'}
      <h3>Inžineriniai tinklai (atviri duomenys)</h3>${rows.length ? `<table><tr><th>Kas</th><th>Atstumas</th><th></th></tr>${rows.map(([n, d, x]) => tr(n, d, x)).join('')}</table>` : '<p class="hint">Tinklų duomenų nėra.</p>'}</div>${plan ? '</div>' : ''}
      <ul class="hint"><li><b>Elektra:</b> 0,4–10 kV tinklai ir laisva galia neviešinami – prijungimo sąlygas ir galimą galią išduoda <a href="https://www.eso.lt" target="_blank" rel="noopener">ESO</a> (ESO savitarna, „Naujo objekto prijungimas“).</li>
        <li><b>Dujos:</b> skirstomųjų dujotiekių duomenys neviešinami – prisijungimo sąlygos – ESO.</li>
        <li><b>Vandentiekis ir nuotekos:</b> kreiptis į savivaldybės vandens tiekimo įmonę (prisijungimo sąlygos).</li>
        <li><b>Privažiavimas:</b> nuo valstybinės reikšmės kelio – Lietuvos automobilių kelių direkcija; nuo gatvės – savivaldybė.</li></ul>
      <p class="src">Elektros linijos ir dujotiekiai – GRPK (NŽT, INSPIRE); keliai – OpenStreetMap (OpenFreeMap). Schemoje – 300 m aplink plotą, punktyrai rodo artimiausią vietą. Orientaciniai atstumai.</p>`;
  }
  // ---------- 5. Saulė ir šešėliai ----------
  function sunPos(date, lat, lon) { // NOAA supaprastinta: grąžina {alt, az} laipsniais (az nuo šiaurės pagal laikrodį)
    const rad = Math.PI / 180, d = date / 86400000 - 10957.5, g = (357.529 + 0.98560028 * d) * rad, q = 280.459 + 0.98564736 * d;
    const L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * rad, e = (23.439 - 0.00000036 * d) * rad;
    const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
    const gmst = (18.697374558 + 24.06570982441908 * d) % 24, lst = (gmst * 15 + lon) * rad, H = lst - ra, la = lat * rad;
    const alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H));
    const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(H));
    return { alt: alt / rad, az: ((az / rad) + 360) % 360 };
  }
  async function sunHtml(poly) {
    if (!A.buildings) return '<p class="hint">Pastatų duomenys nepasiekiami.</p>';
    const c = turf.centroid(poly).geometry.coordinates;
    const b = await A.buildings.within(turf.buffer(poly, 0.15, { units: 'kilometers' }), { maxKm2: 4 });
    const toXY = ([lo, la]) => toLKS94(lo, la);
    const blds = b.list.map(x => { const g = x.geom.type === 'Polygon' ? [x.geom.coordinates] : x.geom.coordinates; return { h: x.p?.h ?? x.h ?? 0, pts: g.flatMap(p => p[0].map(toXY)) }; }).filter(x => x.h > 1);
    const hull = P => { P = P.slice().sort((a, b2) => a[0] - b2[0] || a[1] - b2[1]); const cr = (o, a, b2) => (a[0] - o[0]) * (b2[1] - o[1]) - (a[1] - o[1]) * (b2[0] - o[0]); const lo = [], up = []; for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); } for (const p of P.reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); } return lo.slice(0, -1).concat(up.slice(0, -1)); };
    // taškų tinklelis plote
    const [w, s, e, n] = turf.bbox(poly), area = turf.area(poly), st = Math.max(1, Math.sqrt(area / 400)), kx = Math.cos(c[1] * Math.PI / 180) * 111320, ky = 110574;
    const pts = []; for (let la = s + st / ky / 2; la < n; la += st / ky) for (let lo = w + st / kx / 2; lo < e; lo += st / kx) if (turf.booleanPointInPolygon([lo, la], poly)) pts.push({ ll: [lo, la], xy: toXY([lo, la]) });
    if (!pts.length) return '<p class="hint">Plotas per mažas.</p>';
    const inRing = (x, y, r) => { let o = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) o = !o; } return o; };
    const year = new Date().getFullYear(), DAYS = [['Kovo 21 d. (lygiadienis)', `${year}-03-21`], ['Birželio 21 d.', `${year}-06-21`], ['Gruodžio 21 d.', `${year}-12-21`]];
    const res = [];
    for (const [lab, ds] of DAYS) {
      const hours = new Float32Array(pts.length); let dayLen = 0;
      for (let m = 0; m < 24 * 60; m += 20) {
        const t = new Date(ds + 'T00:00:00Z').getTime() + m * 60000, sp = sunPos(t, c[1], c[0]);
        if (sp.alt <= 2) continue; dayLen += 1 / 3;
        const tan = Math.tan(sp.alt * Math.PI / 180), ax = Math.sin(sp.az * Math.PI / 180), ay = Math.cos(sp.az * Math.PI / 180);
        // kiekvieno pastato šešėlis = kontūro ir saulei priešinga kryptimi paslinkto kontūro apvalkalas
        const sh = blds.map(bl => { const L = bl.h / tan, P = bl.pts.flatMap(([x, y]) => [[x, y], [x - ax * L, y - ay * L]]), hl = hull(P); const xs2 = hl.map(q => q[0]), ys2 = hl.map(q => q[1]); return { hl, x0: Math.min(...xs2), x1: Math.max(...xs2), y0: Math.min(...ys2), y1: Math.max(...ys2) }; });
        for (let i = 0; i < pts.length; i++) {
          const [px, py] = pts[i].xy; let shade = false;
          for (const q of sh) if (px >= q.x0 && px <= q.x1 && py >= q.y0 && py <= q.y1 && inRing(px, py, q.hl)) { shade = true; break; }
          if (!shade) hours[i] += 1 / 3;
        }
      }
      const arr = [...hours].sort((a, b2) => a - b2);
      res.push({ lab, dayLen, mean: arr.reduce((a, v) => a + v, 0) / arr.length, min: arr[0], max: arr[arr.length - 1], hours });
    }
    // šilumos žemėlapiai: kiekviena diena – kokia dienos dalis saulėta (bendra skalė 0–100 %)
    const xs = pts.map(p => p.xy[0]), ys = pts.map(p => p.xy[1]), X0 = Math.min(...xs), X1 = Math.max(...xs), Y0 = Math.min(...ys), Y1 = Math.max(...ys);
    const col = t => `hsl(${8 + 40 * t},${45 + 45 * t}%,${22 + 50 * t}%)`;
    // pagrindas – ortofoto su aplinka (kad būtų aišku, kur kas), plotas su ~60 % aplinkos
    const ext0 = turf.buffer(poly, Math.max(0.015, Math.sqrt(area) * 0.6 / 1000), { units: 'kilometers' });
    const ortho = await orthoImage(turf.bbox(ext0), 520);
    const ring = (poly.geometry.type === 'Polygon' ? [poly.geometry.coordinates] : poly.geometry.coordinates).flatMap(pp => pp.map(r => r.map(toXY)));
    const heat = (r, lab) => { const W = 200, Hh = 170, sc = 0.62 * Math.min((W - 16) / (X1 - X0 + st), (Hh - 30) / (Y1 - Y0 + st)), cs = Math.max(1, st * sc);
      const ox = (W - (X1 - X0 + st) * sc) / 2, by = (Hh + 22) / 2 + (Y1 - Y0 + st) * sc / 2;
      const fx = x => ox + (x - X0) * sc, fy = y => by - (y - Y0) * sc;
      const near = blds.filter(bl => bl.pts.some(([x, y]) => x > X0 - 80 && x < X1 + 80 && y > Y0 - 80 && y < Y1 + 80)).slice(0, 120);
      const bp = near.map(bl => { const hl = hull(bl.pts); return `<path d="M${hl.map(([x, y]) => `${fx(x).toFixed(1)},${fy(y).toFixed(1)}`).join('L')}Z" fill="#495057" fill-opacity=".25" stroke="#fff" stroke-width=".6"/>`; }).join('');
      const im = ortho ? `<image href="${ortho.href}" x="${fx(ortho.bbox[0]).toFixed(1)}" y="${fy(ortho.bbox[3]).toFixed(1)}" width="${((ortho.bbox[2] - ortho.bbox[0]) * sc).toFixed(1)}" height="${((ortho.bbox[3] - ortho.bbox[1]) * sc).toFixed(1)}" preserveAspectRatio="none"/>` : '';
      const outl = ring.map(rr => `<path d="M${rr.map(([x, y]) => `${fx(x).toFixed(1)},${fy(y).toFixed(1)}`).join('L')}Z" fill="none" stroke="#fff" stroke-width="1.6"/><path d="M${rr.map(([x, y]) => `${fx(x).toFixed(1)},${fy(y).toFixed(1)}`).join('L')}Z" fill="none" stroke="#c92a2a" stroke-width="1"/>`).join('');
      const cid = 'sc' + lab.length + Math.round(r.mean * 10);
      return `<svg viewBox="0 0 ${W} ${Hh}" xmlns="http://www.w3.org/2000/svg" font-family="Inter,sans-serif" style="width:100%;background:#fafaf7;border:1px solid #ddd;border-radius:6px"><defs><clipPath id="${cid}"><rect y="20" width="${W}" height="${Hh - 20}"/></clipPath></defs>
        <g clip-path="url(#${cid})">${im}${bp}<g opacity=".78">${pts.map((p, i) => `<rect x="${fx(p.xy[0]).toFixed(1)}" y="${(fy(p.xy[1]) - cs).toFixed(1)}" width="${(cs + 0.3).toFixed(1)}" height="${(cs + 0.3).toFixed(1)}" fill="${col(r.dayLen ? r.hours[i] / r.dayLen : 0)}"/>`).join('')}</g>${outl}</g>
        <text x="6" y="13" font-size="10.5" font-weight="600">${esc(lab)}</text><text x="${W - 6}" y="13" font-size="10" text-anchor="end">vid. ${fmt(r.mean, 1)} iš ${fmt(r.dayLen, 1)} val.</text>${ortho ? `<text x="${W - 4}" y="${Hh - 4}" font-size="6" text-anchor="end" fill="#fff" stroke="#000" stroke-width="1.4" stroke-opacity=".45" paint-order="stroke">${ortho.credit || ESRI_IMG}</text>` : ''}</svg>`; };
    const heats = `<div class="sun3">${res.map((r, i) => heat(r, ['Kovo 21 d.', 'Birželio 21 d.', 'Gruodžio 21 d.'][i])).join('')}</div>
      <div class="sunlg"><span>visą dieną šešėlyje</span><i style="background:linear-gradient(90deg,${[0, .25, .5, .75, 1].map(col).join(',')})"></i><span>visą dieną saulė</span> <small>· pilka – pastatai</small></div>`;
    // saulės kelias: aukštis pagal azimutą trimis dienomis
    const path = (() => { const W = 520, Hh = 205, L = 40, R = W - 10, T = 30, B = Hh - 26, X = az => L + (az - 30) / 300 * (R - L), Y = alt => B - alt / 62 * (B - T);
      const cols = ['#f08c00', '#e03131', '#1971c2'];
      const lines = DAYS.map(([lab, ds], k) => { const P2 = [], hrs = []; for (let m = 0; m < 24 * 60; m += 10) { const t = new Date(ds + 'T00:00:00Z').getTime() + m * 60000, sp = sunPos(t, c[1], c[0]); if (sp.alt > 0) { P2.push(`${X(sp.az).toFixed(1)},${Y(sp.alt).toFixed(1)}`); const lt = new Date(t).toLocaleTimeString('lt-LT', { timeZone: 'Europe/Vilnius', hour: '2-digit', minute: '2-digit' }); if (lt.endsWith(':00') && +lt.slice(0, 2) % 2 === 0) hrs.push([X(sp.az), Y(sp.alt), lt.slice(0, 2)]); } }
        return `<polyline fill="none" stroke="${cols[k]}" stroke-width="2" points="${P2.join(' ')}"/>${hrs.map(([x, y, h]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2" fill="${cols[k]}"/><text x="${x.toFixed(1)}" y="${(y - 5).toFixed(1)}" font-size="8.5" text-anchor="middle" fill="${cols[k]}">${h}</text>`).join('')}`; }).join('');
      return `<svg class="chart" viewBox="0 0 ${W} ${Hh}" width="100%" font-family="Inter,sans-serif" font-size="9.5" fill="#7a756c">
        ${[0, 15, 30, 45, 60].map(a2 => `<line x1="${L}" x2="${R}" y1="${Y(a2)}" y2="${Y(a2)}" stroke="#ebe8e2"/><text x="${L - 5}" y="${Y(a2) + 3}" text-anchor="end">${a2}°</text>`).join('')}
        ${[['R', 90], ['PR', 135], ['P', 180], ['PV', 225], ['V', 270]].map(([t, az]) => `<line x1="${X(az)}" x2="${X(az)}" y1="${T}" y2="${B}" stroke="#ebe8e2"/><text x="${X(az)}" y="${B + 13}" text-anchor="middle">${t}</text>`).join('')}
        ${lines}<text x="${R}" y="10" text-anchor="end">skaičiai – vietos laikas</text>
        ${DAYS.map(([lab], k) => `<g transform="translate(${L + k * 95},2)"><rect width="10" height="3" y="3" fill="${cols[k]}"/><text x="14" y="8" fill="#333">${esc(lab.replace(' (lygiadienis)', ''))}</text></g>`).join('')}</svg>`; })();
    const svg = heats;
    return `${svg}<div class="vis">${path}<div><table><tr><th>Diena</th><th>Diena trunka</th><th>Saulė plote (vid.)</th><th>Mažiausiai / daugiausiai</th></tr>
      ${res.map(r => `<tr><td>${r.lab}</td><td>${fmt(r.dayLen, 1)} val.</td><td><b>${fmt(r.mean, 1)} val.</b></td><td>${fmt(r.min, 1)} / ${fmt(r.max, 1)} val.</td></tr>`).join('')}</table>
      <p class="hint">Grafike – saulės aukštis virš horizonto pagal kryptį (R – rytai, P – pietūs, V – vakarai). Skaičiuota kas 20 min, kai saulė aukščiau nei 2°, pagal ${fmt(blds.length)} pastatų iki 150 m (${b.lidar ? 'LiDAR aukščiai' : 'DBSM / įverčiai'}). Medžiai ir reljefas neįvertinti.</p></div></div>
      <p class="src">Saulės padėtis – NOAA formulės; pastatai – GRPK, aukščiai – ${b.lidar ? 'LiDAR (NŽT)' : 'ES DBSM, OSM ar įvertis'}. Insoliacijos reikalavimams (HN 42) reikalingas tikslus skaičiavimas projekte.</p>`;
  }
  // ---------- 6. Žemės darbai ----------
  async function earthHtml(poly) {
    const res = await window.exportTerrain(poly, { tiles: A.demTiles, maxSide: 120 });
    const area = turf.area(poly), [w, s, e, n] = turf.bbox(poly), c = turf.centroid(poly).geometry.coordinates;
    const st = Math.max(0.5, Math.sqrt(area / 6000)), kx = Math.cos(c[1] * Math.PI / 180) * 111320, ky = 110574, zs = [];
    const zp = []; for (let la = s + st / ky / 2; la < n; la += st / ky) for (let lo = w + st / kx / 2; lo < e; lo += st / kx) if (turf.booleanPointInPolygon([lo, la], poly)) { const z = res.ground(lo, la); if (Number.isFinite(z)) { zs.push(z); zp.push(toLKS94(lo, la)); } }
    if (!zs.length) return '<p class="hint">Aukščių gauti nepavyko.</p>';
    const ca = area / zs.length, mean = zs.reduce((a, v) => a + v, 0) / zs.length, mn = Math.min(...zs), mx = Math.max(...zs);
    const vol = L => { let cut = 0, fill = 0; for (const z of zs) { if (z > L) cut += (z - L) * ca; else fill += (L - z) * ca; } return { cut, fill }; };
    const levels = [...new Set([mn, mean, mx, Math.round(mean * 2) / 2 - 0.5, Math.round(mean * 2) / 2 + 0.5].map(v => Math.round(v * 100) / 100))].sort((a, b) => a - b);
    const m3 = v => fmt(Math.round(v)) + ' m³';
    // žemėlapis: kiek kasti (raudona) ar pilti (mėlyna) iki subalansuoto lygio
    const cutMap = (() => { const W = 320, Hh = 240, xs = zp.map(p => p[0]), ys = zp.map(p => p[1]), X0 = Math.min(...xs), X1 = Math.max(...xs), Y0 = Math.min(...ys), Y1 = Math.max(...ys);
      const sc = Math.min((W - 20) / (X1 - X0 + st), (Hh - 44) / (Y1 - Y0 + st)), cs = st * sc, ox = (W - (X1 - X0 + st) * sc) / 2, D = Math.max(0.05, ...zs.map(z => Math.abs(z - mean)));
      const col = d => { const t = Math.min(1, Math.abs(d) / D); return d > 0 ? `rgb(${255},${Math.round(245 - 180 * t)},${Math.round(240 - 200 * t)})` : `rgb(${Math.round(240 - 200 * t)},${Math.round(245 - 140 * t)},255)`; };
      return `<svg viewBox="0 0 ${W} ${Hh}" xmlns="http://www.w3.org/2000/svg" font-family="Inter,sans-serif" font-size="9.5" style="max-width:100%;background:#fafaf7;border:1px solid #ddd;border-radius:6px">
        ${zp.map(([x, y], i) => `<rect x="${(ox + (x - X0) * sc).toFixed(1)}" y="${(Hh - 26 - (y - Y0) * sc - cs).toFixed(1)}" width="${(cs + 0.3).toFixed(1)}" height="${(cs + 0.3).toFixed(1)}" fill="${col(zs[i] - mean)}"/>`).join('')}
        <text x="8" y="13" font-size="10.5" font-weight="600">Kasimas ir pylimas iki ${fmt(mean, 2)} m</text>
        <g transform="translate(10,${Hh - 16})"><rect width="140" height="7" fill="url(#cf)"/><text y="16">pilti ${fmt(D, 1)} m</text><text x="70" y="16" text-anchor="middle">0</text><text x="140" y="16" text-anchor="end">kasti ${fmt(D, 1)} m</text></g>
        <defs><linearGradient id="cf"><stop offset="0" stop-color="${col(-D)}"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="${col(D)}"/></linearGradient></defs></svg>`; })();
    const curve = (() => { const W = 320, Hh = 200, L = 52, R = W - 10, T = 16, B = Hh - 30, N = 24, lv = Array.from({ length: N + 1 }, (_, i) => mn + (mx - mn) * i / N), vs = lv.map(vol), V = Math.max(1, ...vs.map(v => Math.max(v.cut, v.fill)));
      const X = L2 => L + (L2 - mn) / ((mx - mn) || 1) * (R - L), Y = v => B - v / V * (B - T), pl = k => vs.map((v, i) => `${X(lv[i]).toFixed(1)},${Y(v[k]).toFixed(1)}`).join(' ');
      return `<svg class="chart" viewBox="0 0 ${W} ${Hh}" width="100%" font-family="Inter,sans-serif" font-size="9.5" fill="#7a756c">
        ${[0, .5, 1].map(t => `<line x1="${L}" x2="${R}" y1="${Y(V * t)}" y2="${Y(V * t)}" stroke="#ebe8e2"/><text x="${L - 4}" y="${Y(V * t) + 3}" text-anchor="end">${fmt(Math.round(V * t))}</text>`).join('')}
        <polyline fill="none" stroke="#e03131" stroke-width="2" points="${pl('cut')}"/><polyline fill="none" stroke="#1c7ed6" stroke-width="2" points="${pl('fill')}"/>
        <line x1="${X(mean)}" x2="${X(mean)}" y1="${T}" y2="${B}" stroke="#333" stroke-dasharray="3 2"/><text x="${X(mean)}" y="${T - 4}" text-anchor="middle" fill="#333">balansas</text>
        <text x="${L}" y="${B + 13}">${fmt(mn, 1)} m</text><text x="${R}" y="${B + 13}" text-anchor="end">${fmt(mx, 1)} m</text><text x="${(L + R) / 2}" y="${B + 24}" text-anchor="middle">aikštelės lygis (LAS07)</text>
        <text x="${L + 4}" y="${T + 8}" fill="#e03131">kasimas, m³</text><text x="${R - 4}" y="${T + 8}" text-anchor="end" fill="#1c7ed6">pylimas, m³</text></svg>`; })();
    return `<div class="vis">${cutMap}${curve}</div>${row('Aukščiai plote'
, `${fmt(mn, 2)} – ${fmt(mx, 2)} m <small>(skirtumas ${fmt(mx - mn, 2)} m)</small>`)}
      ${row('Subalansuotas lygis (kasimas = pylimas)', `<b>${fmt(mean, 2)} m</b> <small>– po ~${m3(vol(mean).cut)} kasimo ir pylimo</small>`)}
      ${row('Augalinio sluoksnio nuėmimas (~0,3 m)', m3(area * 0.3))}
      <table><tr><th>Aikštelės lygis, m</th><th>Kasimas</th><th>Pylimas</th><th>Perteklius (+) / trūkumas (−)</th></tr>
      ${levels.map(L => { const v = vol(L); return `<tr><td>${fmt(L, 2)}${Math.abs(L - mean) < 0.01 ? ' <small>(balansas)</small>' : L === mn ? ' <small>(žemiausias)</small>' : L === mx ? ' <small>(aukščiausias)</small>' : ''}</td><td>${m3(v.cut)}</td><td>${m3(v.fill)}</td><td>${(v.cut - v.fill >= 0 ? '+' : '−') + m3(Math.abs(v.cut - v.fill))}</td></tr>`; }).join('')}</table>
      <p class="hint">Visas plotas lyginamas į vieną horizontalią plokštumą; šlaitai, gruntų purumas (~10–25 % daugiau išvežti) ir pamatų iškasos neįvertinti. ${res.info.lidar ? 'Reljefas – LiDAR (tikslus).' : `Reljefas – atviras aukščių modelis (~${fmt(res.info.step, 0)} m tinklelis) – apytiksliai.`}</p>
      <p class="src">Aukščiai LAS07. Tikslesniam skaičiavimui reikalinga topografinė nuotrauka.</p>`;
  }
  // ---------- 7. Planai ir statybos aplink ----------
  async function nearbyPlansHtml(poly) {
    const area = turf.buffer(poly, 0.3, { units: 'kilometers' }), [w, s, e, n] = turf.bbox(area);
    let feats = [], err = '';
    try {
      const q = new URLSearchParams({ geometry: [w, s, e, n].join(','), geometryType: 'esriGeometryEnvelope', inSR: '4326', spatialRel: 'esriSpatialRelIntersects',
        outFields: 'PAVAD,NR,PL_RUSIS_APRASYMAS,PL_PORUSIS_APRASYMAS,BUSENA_APRASYMAS,PRADZIA,ISIGALIOJO,TPD_URL,TERIT_DYDIS_L_APRASYMAS,SHAPE.AREA', returnGeometry: 'true', outSR: '4326', maxAllowableOffset: '0.00002', geometryPrecision: '6', orderByFields: 'PRADZIA DESC', resultRecordCount: '60', f: 'json' });
      const r = await fetch('https://tpdr.planuojustatau.lt/arcgis/rest/services/duomenu_viesinimas/ribos/MapServer/0/query?' + q);
      const j = await r.json(); if (j.error) throw new Error(j.error.message); feats = (j.features || []).map(f => ({ ...f.attributes, _rings: f.geometry?.rings || null }));
    } catch (e2) { err = e2.message || String(e2); }
    const yr = v => v ? new Date(v).getFullYear() : '';
    const big = a => (a['SHAPE.AREA'] || 0) > 5e7;  // savivaldybės / valstybės lygmens planai – atskirai neminimi
    const list = feats.filter(a => !big(a)).slice(0, 25);
    const prep = list.filter(a => /reng|svarst|deriin|derin|tikrin|viešin/i.test(a.BUSENA_APRASYMAS || ''));

    const isPrep = a => /reng|svarst|deriin|derin|tikrin|viešin/i.test(a.BUSENA_APRASYMAS || '');
    const ringsGeo = rs => { const outer = [], holes = []; for (const r of rs || []) (turf.booleanClockwise(r) ? outer : holes).push(r.slice().reverse()); return outer.length ? { type: 'MultiPolygon', coordinates: outer.map(o => [o]) } : null; };
    const drawn = list.map((a, i) => ({ a, i, g: ringsGeo(a._rings) })).filter(x => x.g);
    const bgP = drawn.length ? await faintBg(area) : [];
    const schema = drawn.length ? planSvg(area, drawn.map(x => ({ g: x.g, fill: isPrep(x.a) ? '#ff922b' : '#4dabf7', fop: 0.13, stroke: isPrep(x.a) ? '#e8590c' : '#1c7ed6', sw: 1.2, dash: isPrep(x.a) ? '4 2' : '' })), { poly,
      labels: drawn.map(x => { let at; try { at = turf.pointOnFeature(turf.intersect(turf.featureCollection([turf.feature(x.g), area])) || turf.feature(x.g)).geometry.coordinates; } catch { at = turf.centroid(turf.feature(x.g)).geometry.coordinates; } return { at, t: String(x.i + 1), bold: true, size: 10, color: isPrep(x.a) ? '#d9480f' : '#1864ab' }; }),
      legend: [['#4dabf7', 'galiojantis / kitas planas'], ['#ff922b', 'rengiamas, svarstomas']] }) : '';
    const tr = (a, i) => `<tr><td><b>${i + 1}.</b> ${a.TPD_URL ? `<a href="${esc(a.TPD_URL)}" target="_blank" rel="noopener">${esc(a.PAVAD || a.NR)}</a>` : esc(a.PAVAD || a.NR)}<br><small>${esc([a.PL_RUSIS_APRASYMAS, a.PL_PORUSIS_APRASYMAS].filter(Boolean).join(' · '))}</small></td><td>${esc(a.BUSENA_APRASYMAS || '')}</td><td>${yr(a.ISIGALIOJO) || (a.PRADZIA ? 'pradėta ' + yr(a.PRADZIA) : '')}</td></tr>`;
    return (err ? `<p class="hint">TPDR planų ribų gauti nepavyko (${esc(err)}).</p>` : !list.length ? '<p class="hint">300 m spinduliu kitų teritorijų planavimo dokumentų nerasta.</p>'
      : `${prep.length ? `<p><b>Rengiami ar svarstomi planai šalia: ${prep.length}</b> – jie gali pakeisti kaimyninių sklypų užstatymą.</p>` : ''}${schema ? `<div class="vis" style="align-items:start">${schema}<div>` : ''}<table><tr><th>Planas (iki 300 m)</th><th>Būsena</th><th>Metai</th></tr>${list.map(tr).join('')}</table>${schema ? '</div></div>' : ''}`)
      + `<p class="hint">Statybą leidžiantys dokumentai (leidimai) aplink sklypą – <a href="https://planuojustatau.lt" target="_blank" rel="noopener">Infostatyba (planuojustatau.lt)</a>, paieška pagal adresą ar sklypą; viešos erdvinės jų paslaugos nėra.</p>
      <p class="src">Teritorijų planavimo dokumentų registras (TPDR), registruotų TPD ribos. Savivaldybės ir valstybės lygmens planai šiame sąraše neminimi.</p>`;
  }

  // ---------- Triukšmas ir oro kokybė ----------
  async function envHtml(poly) {
    const AP = window.Aplinka; if (!AP?.noiseAt) return '<p class="hint">Aplinkos modulis neįkeltas.</p>';
    const total = turf.area(poly), c = turf.centroid(poly).geometry.coordinates;
    const [noise, air] = await Promise.all([AP.noiseAt(poly).catch(e => ({ error: e.message || String(e) })), AP.airAt(poly).catch(() => null)]);
    let h = '<h3>Triukšmas (strateginiai triukšmo žemėlapiai)</h3>';
    const big = /Vilniaus m|Kauno m|Klaipėdos m|Šiaulių m/.test(adminPlace(poly).sav?.properties.name || '');
    if (noise.error) h += `<p class="hint">Triukšmo duomenų gauti nepavyko (${esc(noise.error)}).</p>`;
    else {
      const rows = noise.filter(r => r.dvn != null || r.nak != null);
      // vaizdas: triukšmo žemėlapis aplink plotą (Ldvn, visi šaltiniai; aukštesnė klasė – viršuje)
      const ext = turf.buffer(poly, 0.15, { units: 'kilometers' });
      const shapes = (await AP.noiseShapes(ext).catch(() => [])).filter(x => x.i === 'd').sort((a, b) => a.v - b.v);
      const dbLeg = AP.DB.slice(0, 9).filter((d, i) => i % 2 === 0 || d[0] >= 55).map(([v, col]) => [col, v + (v >= 75 ? '+' : '') + ' dB']);
      const bgN = await faintBg(ext);
      const pic = planSvg(ext, shapes.map(x => ({ g: x.g, fill: AP.dbColor(x.v), fop: 0.6 })), { poly, images: bgN, legend: dbLeg, title: 'Ldvn (paros triukšmas), visi šaltiniai' });
      // pasiskirstymo juosta: kokia ploto dalis kokioje dB klasėje
      const strip = (m, lim) => { const W = 190, ks = Object.keys(m).map(Number).filter(v => m[v] > 0.001).sort((a, b) => a - b); let x = 0; const tot = ks.reduce((a, v) => a + m[v], 0);
        const segs = ks.map(v => { const w2 = m[v] * W; const r = `<rect x="${x.toFixed(1)}" y="0" width="${Math.max(0.6, w2).toFixed(1)}" height="12" fill="${AP.dbColor(v)}"><title>${v}–${v + 4} dB: ${fmt(m[v] * 100, 0)} %</title></rect>`; x += w2; return r; }).join('');
        const over = ks.filter(v => v >= lim).reduce((a, v) => a + m[v], 0);
        return { svg: `<svg viewBox="0 0 ${W} 12" width="${W}" height="12" style="vertical-align:-2px"><rect width="${W}" height="12" fill="#f0eee9"/>${segs}</svg>`, over, tot }; };
      if (!rows.length) h += `<div class="vis">${pic}<p class="hint">Plotas nepatenka į strateginių triukšmo žemėlapių zonas. Žemėlapiai sudaromi pagrindiniams keliams (> 3 mln. automobilių per metus) ir geležinkeliams visoje šalyje bei Vilniaus, Kauno, Klaipėdos ir Šiaulių miestams${big ? '' : ' – kitų miestų vietinių gatvių triukšmas juose neįvertintas'}.</p></div>`;
      else {
        const tbl = `<table class="regs"><tr><th>Šaltinis</th><th>Ldvn (paros)</th><th>Lnakties</th></tr>${rows.map(r => {
          const cell = (k, i) => { if (r[k] == null) return '<td><span class="hint">&lt; 35 dB</span></td>'; const st2 = strip(r.share[k], r.lim[i]);
            return `<td><b style="color:${r[k] >= r.lim[i] ? '#c92a2a' : '#2b8a3e'}">iki ${r[k]}${r[k] >= 75 ? '+' : '–' + (r[k] + 4)} dB</b><br>${st2.svg}<br><small>${st2.over > 0.001 ? `≥ ${r.lim[i]} dB (ribos): <b>${fmt(st2.over * 100, 0)} %</b> ploto` : `žemiau ribos ${r.lim[i]} dB`}</small></td>`; };
          return `<tr><td>${esc(r.label)}</td>${cell('dvn', 0)}${cell('nak', 1)}</tr>`; }).join('')}</table>`;
        const anyOver = rows.some(r => (r.dvn ?? 0) >= r.lim[0] || (r.nak ?? 0) >= r.lim[1]);
        h += `<div class="vis">${pic}<div>${tbl}</div></div>` + (anyOver
          ? '<p class="note">Dalis ploto patenka į zoną, kur triukšmas siekia ar viršija ribinę vertę gyvenamųjų ir visuomeninių pastatų aplinkai. Projektuojant gyvenamąjį ar visuomeninį pastatą reikės triukšmo vertinimo, sustiprintos fasadų garso izoliacijos (STR 2.01.07), gali reikėti ekranų, tylesnės pusės miegamiesiems.</p>'
          : '<p class="hint">Pagal strateginius žemėlapius triukšmas plote neviršija ribinių verčių gyvenamųjų pastatų aplinkai.</p>');
      }
      h += `<p class="hint">Ribinės vertės strateginiam kartografavimui (HN 33): transporto triukšmui Ldvn 65 dB, Lnakties 55 dB; pramonės – 55 / 45 dB. Žemėlapiuose – modeliuotas vidutinis metinis lygis 4 m aukštyje (10 m gardelė), ne matavimas.</p>`;
    }
    h += '<h3>Oro kokybė</h3>';
    if (!air) h += '<p class="hint">Oro kokybės duomenų gauti nepavyko.</p>';
    else {
      const A2 = AP.AIR;
      if (air.grid.length) {
        const nf = v => fmt(v, v < 2 ? 2 : 1);
        const bars = air.grid.map(g => { const P = A2[g.k], r = g.v / P.lim; return { lab: P.short, v: r * 100, color: r >= 1 ? '#e03131' : g.v > P.lim30 ? '#f08c00' : '#40c057', txt: `${nf(g.v)} ${P.unit}` }; });
        const tr = air.trend;
        h += `<div class="vis"><div>${hbars(bars, { max: 120, mark: 100, markLab: 'ribinė vertė' })}<p class="hint">Juosta – koncentracija ploto centre, palyginta su ribine verte (100 %). Oranžinė – virš 2030 m. ribos.</p></div>
          <table><tr><th>Rodiklis</th><th>2024</th><th>2023</th><th>2022</th><th>Riba / nuo 2030</th></tr>${air.grid.map(g => { const P = A2[g.k], t = tr[g.k] || {};
            return `<tr><td>${P.label}<br><small>${esc(P.per)}</small></td><td><b>${nf(g.v)}</b></td><td>${t[2023] != null ? nf(t[2023]) : '–'}</td><td>${t[2022] != null ? nf(t[2022]) : '–'}</td><td>${P.lim}${P.lim30 !== P.lim ? ' / ' + P.lim30 : ''} ${P.unit}</td></tr>`; }).join('')}</table></div>
          <p class="src">Aplinkos apsaugos agentūros miestų oro teršalų sklaidos modeliavimas (44 m gardelė), reikšmė ploto centre.</p>`;
      } else h += `<p class="hint">Oro taršos sklaidos modeliavimas atliktas tik 10 miestų ir jų apylinkių (${esc(AP.AIR_CITIES)}); ši vieta į jį nepatenka.</p>`;
      const sts = air.stations;
      h += `<p class="hint">${air.grid.length ? 'Artimiausios' : 'Artimiausios'} nuolatinės oro kokybės tyrimų stotys (2025 m. vidutinės metinės koncentracijos, µg/m³):</p>
        <table><tr><th>Stotis</th><th>Atstumas</th><th>NO₂ <small>(riba 40)</small></th><th>KD₁₀ <small>(40)</small></th><th>KD₂,₅ <small>(25)</small></th></tr>${sts.map(x => `<tr><td>${esc(x.n)}</td><td>${fmt(x.d, x.d < 10 ? 1 : 0)} km</td>${[['no2', 40], ['kd10', 40], ['kd25', 25]].map(([k, l]) => `<td>${fmt(x[k], 1)}<div class="bar" style="width:70px;margin-top:2px"><i style="width:${Math.min(100, x[k] / l * 100)}%;background:${x[k] / l > 0.75 ? '#f08c00' : '#40c057'}"></i></div></td>`).join('')}</tr>`).join('')}</table>
        <p class="hint">Planuojamos ūkinės veiklos (PAOV, PAV) teršalų sklaidos skaičiavimams naudojamos oficialios foninės koncentracijos – <a href="${AP.AAA_URL}" target="_blank" rel="noopener">AAA „Foninės koncentracijos PAOV skaičiavimams“</a>. Ribinės vertės – ES direktyva 2008/50/EB, nuo 2030 m. griežtesnės (direktyva (ES) 2024/2881: NO₂ ir KD₁₀ – 20, KD₂,₅ – 10 µg/m³).</p>`;
    }
    return h + '<p class="src">Triukšmas – strateginiai triukšmo žemėlapiai (Nacionalinis visuomenės sveikatos centras, INSPIRE; 2022 m. pagal 2021 m. situaciją, galioja iki 2028 m.). Oras – AAA. Orientacinė informacija: triukšmo ir oro taršos vertinimą konkrečiam projektui atlieka specialistai.</p>';
  }
  // ---------- Ką ir kur galima statyti: reglamentai skaičiais + apsaugos zonos ----------
  const num = v => { if (v == null) return null; const m = String(v).replace(',', '.').match(/-?\d+(\.\d+)?/g); return m ? m.map(Number) : null; };

  // ---- planų kodai žmonių kalba (Teritorijų planavimo normos, NT kadastro nuostatai; TPDR naudojami sutrumpinimai) ----
  const PASK = { KT: 'kitos paskirties žemė (statyboms)', Z: 'žemės ūkio paskirties žemė', 'Ž': 'žemės ūkio paskirties žemė', M: 'miškų ūkio paskirties žemė', V: 'vandens ūkio paskirties žemė', K: 'konservacinės paskirties žemė' };
  const BUDAI = { G1: ['vienbučių ir dvibučių gyvenamųjų namų teritorija', 'galima statyti vieno ar dviejų butų gyvenamąjį namą'],
    G2: ['daugiabučių gyvenamųjų pastatų teritorija', 'galima statyti daugiabutį namą ar bendrabutį'],
    K: ['komercinės paskirties teritorija', 'galima statyti parduotuves, biurus, viešbučius, kavines, paslaugų pastatus'],
    P: ['pramonės ir sandėliavimo teritorija', 'galima statyti gamybos, dirbtuvių, sandėlių pastatus'],
    V: ['visuomeninės paskirties teritorija', 'mokykloms, darželiams, gydymo, kultūros, sporto pastatams'],
    I1: ['susisiekimo ir inžinerinių komunikacijų aptarnavimo objektų teritorija', 'degalinėms, pastotėms, katilinėms, automobilių stovėjimo aikštelėms ir panašiai'],
    I2: ['susisiekimo ir inžinerinių komunikacijų koridorių teritorija', 'keliams, gatvėms ir tinklams – pastatų čia paprastai nestatoma'],
    B: ['bendrojo naudojimo teritorija', 'gatvėms, aikštėms, viešosioms erdvėms – privatiems pastatams netinka'],
    E: ['atskirųjų želdynų teritorija', 'parkams, skverams ir kitiems želdynams – statyti beveik negalima'],
    R: ['rekreacinė teritorija', 'poilsio ir turizmo objektams'],
    D: ['krašto apsaugos teritorija', 'krašto apsaugos reikmėms'], N: ['naudingųjų iškasenų teritorija', 'karjerams ir iškasenų gavybai'] };
  const NTIP = { GV: 'vienbučių ir dvibučių namų gyvenamoji teritorija', GG: 'gyvenamoji teritorija', GM: 'mišri gyvenamoji teritorija (namai ir paslaugos)', GC: 'mišri centro teritorija',
    GS: 'sodininkų bendrijų teritorija', PA: 'paslaugų teritorija', SI: 'socialinės infrastruktūros teritorija (mokyklos, ligoninės ir kt.)', SK: 'specializuotų kompleksų teritorija',
    PR: 'pramonės ir sandėliavimo teritorija', TI: 'inžinerinės infrastruktūros teritorija', TK: 'inžinerinės infrastruktūros koridorius (keliai, tinklai)',
    BZ: 'bendro naudojimo erdvių ir želdynų teritorija', MI: 'miškai ir miškinga teritorija', ZS: 'specializuotų ūkių ir žemės ūkio teritorija' };
  const UZST = { su: 'sodybinis – vienas namas su ūkiniais pastatais sklype', vd: 'vienbutis (dvibutis) – po namą atskiruose sklypuose', mv: 'miesto vilos – 3–5 aukštų pastatai su tarpais iki sklypo ribų',
    lp: 'laisvo planavimo – pastatai išdėstomi laisvai, nesudarant gatvės fronto', au: 'aukštybinis – pastatai aukštesni nei 30 m', ap: 'atskirai stovintys pastatai',
    pi: 'pramonės ir inžinerinių objektų užstatymas', pr_a: 'atviras perimetrinis – pastatai palei gatvę, bet ne ištisai', vb: 'blokuoti namai – 3 ir daugiau sujungtų vienbučių',
    pr_p: 'perimetrinis posesijinis – istoriniai uždari kvartalai', pr: 'perimetrinis – pastatai ištisai palei gatvę su vidiniais kiemais' };
  const codeList = (v, D, sep = /\s*[;,/]\s*/) => [...new Set(String(v).split(sep).map(x => x.trim()).filter(Boolean))];
  const decode = (v, D, pick = x => x) => codeList(v).map(c => D[c] ? `${c} – ${pick(D[c])}` : c).join('; ');
  // vienas paprastas sakinys apie zoną: ką galima statyti ir ką reiškia skaičiai
  function plainTxt(r) {
    const out = [];
    const ways = r.ways ? codeList(r.ways).map(c => BUDAI[c]?.[1]).filter(Boolean) : [];
    if (ways.length) out.push(ways[0][0].toUpperCase() + ways[0].slice(1) + (ways.length > 1 ? '; taip pat ' + ways.slice(1).join('; ') : '') + '.');
    else if (r.use && PASK[String(r.use).trim()]) out.push('Žemė – ' + PASK[String(r.use).trim()] + '.');
    const H = num(r.maxH)?.[0], F = num(r.floors)?.[0], d = num(r.dens)?.[0], I = num(r.int)?.[0];
    if (H) out.push(`Pastatas gali būti iki ${fmt(H, 1)} m aukščio${F ? ` ir iki ${fmt(F, 0)} aukštų` : H <= 10 ? ' – maždaug 2 aukštai su šlaitiniu stogu' : H <= 13 ? ' – maždaug 3 aukštai' : ` – maždaug ${Math.floor(H / 3.2)} aukštai`}.`);
    else if (F) out.push(`Pastatas gali būti iki ${fmt(F, 0)} aukštų.`);
    const dP = d != null ? (d <= 1 ? d * 100 : d) : null;
    if (dP) out.push(`Pastatais užstatyti galima iki ${fmt(dP, 0)} % sklypo – pvz., 10 arų sklype iki ${fmt(dP * 10, 0)} m² po pastatais.`);
    if (I) out.push(`Intensyvumas ${fmt(I, 2)} – visų aukštų plotų suma gali siekti ${fmt(I * 100, 0)} % sklypo ploto (10 arų sklype – iki ${fmt(I * 1000, 0)} m²).`);
    if (r.types) { const t = codeList(r.types).map(c => UZST[c]).filter(Boolean); if (t.length) out.push('Užstatymo būdas: ' + t.join('; ') + '.'); }
    return out.join(' ');
  }
  async function buildHtml(poly) {
    const total = turf.area(poly);
    const [reg, zones] = await Promise.all([
      A.plans?.regulations ? A.plans.regulations(poly).catch(e => ({ error: e.message || String(e) })) : Promise.resolve({ error: 'planų modulis neįkeltas' }),
      window.Szns?.analyse ? Szns.analyse(poly, { osmLines: window.ContextData?.osm }).catch(e => ({ error: e.message || String(e) })) : Promise.resolve(null)]);
    let h = '<h3>Reglamentai (iš galiojančių planų)</h3>';
    if (reg.error) h += `<p class="hint">TPDR reglamentų gauti nepavyko (${esc(reg.error)}). Žr. skyrių „Teritorijų planavimas“ ir TPDR dokumentus.</p>`;
    else if (!reg.list.length) h += '<p class="hint">Šiam plotui TPDR registre skaitinių reglamentų nerasta (detaliojo plano nėra arba bendrasis planas reglamentų skaičiais nenustato).</p>';
    else {
      const cell = v => blank(v) ? '<span class="hint">–</span>' : esc(v);
      // ---- schema: kur kokia zona (detaliausias turimas planas) + apsaugos zonos, ant ortofoto ----
      const rank = { dp: 0, vt: 1, sav: 2 }, withG = reg.list.filter(r => r.geom);
      const best = withG.length ? Math.min(...withG.map(r => rank[r.level])) : null;
      const shown = best == null ? [] : withG.filter(r => rank[r.level] === best && (r.share ?? 1) >= 0.01);
      const PAL = ['#f08c00', '#1c7ed6', '#2f9e44', '#ae3ec9', '#e8590c', '#0c8599', '#c2255c', '#5c940d'];
      const zname = r => (r.zone || r.nr ? [r.zone && (NTIP[r.zone] ? `${r.zone} – ${NTIP[r.zone]}` : r.zone), r.nr && `(${r.nr})`].filter(Boolean).join(' ') : r.kind);
      const regTxt = r => [r.maxH && `aukštis iki ${r.maxH} m`, r.floors && `iki ${r.floors} aukštų`, r.dens && `užstatymo tankis iki ${r.dens} %`, r.int && `intensyvumas iki ${r.int}`, r.green && `apželdinti ≥ ${r.green} %`].filter(Boolean).join(', ');
      const groups = new Map(); for (const r of shown) { const k = zname(r) + '|' + regTxt(r); if (!groups.has(k)) groups.set(k, { r, geoms: [], share: 0 }); const gr = groups.get(k); gr.geoms.push(r.geom); gr.share += r.share || 0; }
      const G = [...groups.values()].sort((a, b) => b.share - a.share).slice(0, 8);
      if (G.length) {
        const ext = turf.buffer(poly, Math.max(0.01, Math.sqrt(total) * 0.12 / 1000), { units: 'kilometers' });
        const ortho = await orthoImage(turf.bbox(ext));
        const items = G.flatMap((g, i) => g.geoms.map(gm => ({ g: gm, fill: PAL[i % PAL.length], fop: 0.42, stroke: PAL[i % PAL.length], sw: 1.5 })));
        if (zones?.list?.length) items.push(...zones.list.map(z => ({ g: z.zone, fill: 'none', stroke: '#fff', sw: 1.6, dash: '5 3' })));
        const legend = G.map((g, i) => [PAL[i % PAL.length], `${zname(g.r)}`.slice(0, 34)]);
        if (zones?.list?.length) legend.push(['#ffffff', 'apsaugos zonos (punktyras)']);
        const svg = planSvg(ext, items, { poly, W: 420, H: 320, legend, legendAt: 'bl', images: ortho ? [ortho] : [] });
        const lvlName = { dp: 'detalusis planas', vt: 'vietovės planas', sav: 'savivaldybės bendrasis planas' }[shown[0].level];
        const lines = G.map((g, i) => `<li><i class="sw" style="background:${PAL[i % PAL.length]}"></i><b>${fmt(Math.min(100, g.share * 100), 0)} % ploto – ${esc(zname(g.r))}</b>${g.r.zdesc ? ` <small>${esc(String(g.r.zdesc).slice(0, 160))}</small>` : ''}<br>
          ${regTxt(g.r) ? esc(regTxt(g.r)) : '<span class="hint">skaitinių reglamentų plane nenurodyta</span>'}${g.r.use || g.r.ways ? `<br><small>Leidžiama: ${esc([g.r.use && decode(g.r.use, PASK), g.r.ways && decode(g.r.ways, BUDAI, x => x[0])].filter(Boolean).join('; ').slice(0, 320))}</small>` : ''}${g.r.types ? `<br><small>Užstatymo tipas: ${esc(decode(g.r.types, UZST, x => x.split(' – ')[0]))}</small>` : ''}${plainTxt(g.r) ? `<p class="plain"><b>Paprastai:</b> ${esc(plainTxt(g.r))}</p>` : ''}</li>`).join('');
        const free = zones?.list?.length ? `<p>Apsaugos zonos užima ${pct(total - zones.freeArea, total)} ploto; statyti be apribojimų lieka <b>${fmtArea(zones.freeArea)}</b>.</p>` : '';
        h += `<div class="vis plan-vis"><div>${svg}</div><div><p><b>Trumpai</b> (pagal ${lvlName}):</p><ul class="zlist">${lines}</ul>${free}</div></div>`;
      }
      h += `<details class="regs-all"><summary>Visi planų įrašai su nuorodomis (${reg.list.length})</summary><table class="regs"><tr><th>Šaltinis</th><th>Aukštis</th><th>Tankis</th><th>Intensyv.</th><th>Kita</th></tr>${reg.list.slice(0, 8).map(r => `<tr>
        <td><b>${esc(r.kind)}</b>${r.share != null ? ` <small>${pct(r.share * total, total)} ploto</small>` : ''}<br><small>${r.zone ? esc(r.zone) + (r.nr ? ` (${esc(r.nr)})` : '') + '<br>' : r.nr ? 'Nr. ' + esc(r.nr) + '<br>' : ''}${r.doc ? (r.docId ? `<a href="${reg.docUrl(r.docId)}" target="_blank" rel="noopener">${esc(r.doc)}</a>` : esc(r.doc)) : ''}</small></td>
        <td>${[r.maxH && `iki ${esc(r.maxH)} m`, r.maxHk && `karnizas ${esc(r.maxHk)} m`, r.floors && `${esc(r.floors)} a.`, r.prev && `vyraujantis ${esc(r.prev)} m`, r.alt && `abs. ${esc(r.alt)} m`].filter(Boolean).join('<br>') || cell()}</td>
        <td>${r.dens ? esc(r.dens) + ' %' : cell()}</td><td>${cell(r.int)}</td>
        <td><small>${[r.green && `apželdinti ≥ ${esc(r.green)} %`, r.types && 'užstatymas: ' + esc(r.types), r.use && esc(r.use), r.minPl && `sklypas ≥ ${esc(r.minPl)} m²`].filter(Boolean).join('<br>') || ''}</small></td></tr>`).join('')}</table></details>`;
      // skaičiavimas: detaliausias šaltinis su reikšme
      const first = k => reg.list.find(r => num(r[k]))?.[k];
      const d = num(first('dens'))?.[0], I = num(first('int')), H = num(first('maxH'))?.[0], F = num(first('floors'))?.[0];
      const dPct = d != null ? (d <= 1 ? d * 100 : d) : null, Imax = I ? Math.max(...I) : null;
      if (dPct || Imax || H || F) {
        h += '<h3>Ką tai reiškia šiam plotui</h3>' + row('Ploto dydis', fmtArea(total))
          + (dPct ? row('Didžiausias užstatytas plotas', `${fmtArea(total * dPct / 100)} <small>(tankis ${fmt(dPct, 0)} %)</small>`) : '')
          + (Imax ? row('Didžiausias antžeminis pastatų plotas', `${fmtArea(total * Imax)} <small>(intensyvumas ${fmt(Imax, 2)})</small>`) : '')
          + (dPct && Imax ? row('Vidutiniškai aukštų išnaudojant abu', fmt(Imax / (dPct / 100), 1)) : '')
          + (H ? row('Didžiausias aukštis', fmt(H, 1) + ' m') : '') + (F ? row('Didžiausias aukštų skaičius', fmt(F, 0)) : '')
          + (zones?.list && dPct ? row('Laisva nuo apsaugos zonų', `${fmtArea(zones.freeArea)} <small>– užstatymas telpa ${zones.freeArea >= total * dPct / 100 ? '✓' : 'tik iš dalies'}</small>`) : '');
        const bars = [{ lab: 'Plotas', v: total, color: '#adb5bd', txt: fmtArea(total) }];
        if (zones?.list?.length) bars.push({ lab: 'Be apsaugos zonų', v: zones.freeArea, color: '#69db7c', txt: fmtArea(zones.freeArea) });
        if (dPct) bars.push({ lab: 'Leistinas užstatymas', v: total * dPct / 100, color: '#f08c00', txt: fmtArea(total * dPct / 100) });
        if (Imax) bars.push({ lab: 'Antžeminis plotas', v: total * Imax, color: '#d6336c', txt: fmtArea(total * Imax) });
        if (bars.length > 1) h += `<div style="margin:8px 0 2px">${hbars(bars)}</div><p class="hint">Antžeminis plotas – visų aukštų plotų suma, kurią leidžia intensyvumas.</p>`;
      }
    }
    h += '<h3>Apsaugos zonos (specialiosios žemės naudojimo sąlygos)</h3>';
    if (!zones || zones.error) h += `<p class="hint">Apsaugos zonų apskaičiuoti nepavyko${zones?.error ? ' (' + esc(zones.error) + ')' : ''}.</p>`;
    else if (!zones.list.length) h += '<p class="hint">Plotas nepatenka į elektros linijų, magistralinių dujotiekių, kelių, geležinkelių apsaugos zonas, vandens telkinių apsaugos zonas ar pakrantės apsaugos juostas (pagal atvirus duomenis).</p>';
    else {
      const zb = turf.bbox(poly), zd = Math.max(zb[2] - zb[0], zb[3] - zb[1]) * 0.25;
      const bgZ = await faintBg(turf.bboxPolygon([zb[0] - zd, zb[1] - zd, zb[2] + zd, zb[3] + zd]));
      h += `<div class="vis">${zonesSvg(poly, zones, bgZ)}<div>${zones.list.map(z => row(`<i class="sw" style="background:${z.color}"></i>${esc(z.name)} <small>${z.width != null ? `– ${esc(z.label.toLowerCase())}, ${fmt(z.width, 0)} m` : z.name === z.label ? '' : '– patvirtintos ribos (UETK)'}</small>`, `${pct(z.area, total)} <small>${fmtArea(z.area)}</small>`)).join('')}
        ${row('<b>Likęs plotas be zonų</b>', `<b>${pct(zones.freeArea, total)}</b> <small>${fmtArea(zones.freeArea)}</small>`)}</div></div>
        <ul class="hint">${[...new Map(zones.list.map(z => [z.kind, z])).values()].map(z => `<li><b>${esc(z.label)}</b>${z.law ? ` (SŽNS įstatymo ${z.law})` : ' (SŽNS įstatymas)'}: ${esc(z.rule)}</li>`).join('')}</ul>`;
    }
    return h + `<p class="src">Reglamentai – Teritorijų planavimo dokumentų registras (TPDR); jei plote galioja keli planai, taikomas detalesnis. Apsaugos zonos apskaičiuotos pagal Specialiųjų žemės naudojimo sąlygų įstatymą iš linijų padėties (GRPK M 1:10 000, OpenStreetMap) – orientacinės: elektros linijų zona skaičiuota nuo ašies su tipiniu atstumu iki kraštinio laido, keliams – pagal OSM kategoriją, geležinkeliams – miesto dydžiu (20 m). Skirstomųjų dujotiekių, 0,4–10 kV linijų, vandentiekio ir nuotekų tinklų zonos neįtrauktos – jų duomenys neviešinami. Tikslinkite Nekilnojamojo turto registre (Regia), TPDR ir pas tinklų valdytojus.</p>`;
  }
  const blank = v => v == null || v === '' || /^\s*$/.test(String(v));
  function zonesSvg(poly, zones, bg = []) {
    const W = 360, H = 280, pad = 16, [w, s, e, n] = turf.bbox(poly);
    const [x0, y0] = toLKS94(w, s), [x1, y1] = toLKS94(e, n), dx = (x1 - x0) * 0.12 + 5, dy = (y1 - y0) * 0.12 + 5;
    const X0 = x0 - dx, X1 = x1 + dx, Y0 = y0 - dy, Y1 = y1 + dy, sc = Math.min((W - 2 * pad) / (X1 - X0), (H - 2 * pad) / (Y1 - Y0));
    const ox = (W - (X1 - X0) * sc) / 2, oy = (H - (Y1 - Y0) * sc) / 2;
    const P = ([lo, la]) => { const [x, y] = toLKS94(lo, la); return `${(ox + (x - X0) * sc).toFixed(1)},${(H - oy - (y - Y0) * sc).toFixed(1)}`; };
    const path = g => { if (!g) return ''; const gm = g.geometry || g; const ps = gm.type === 'Polygon' ? [gm.coordinates] : gm.type === 'MultiPolygon' ? gm.coordinates : []; return ps.map(p => p.map(r => 'M' + r.map(P).join('L') + 'Z').join('')).join(''); };
    const nice = [2, 5, 10, 20, 25, 50, 100, 200, 500, 1000].find(v => v * sc > 50) || 2000;
    return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="Inter,sans-serif" font-size="10" style="max-width:100%;background:#fafaf7;border:1px solid #ddd;border-radius:6px">
      <defs><clipPath id="zc"><rect x="0" y="0" width="${W}" height="${H}"/></clipPath></defs>
      <g clip-path="url(#zc)">${bg.map(im => `<image href="${esc(im.href)}" x="${(ox + (im.bbox[0] - X0) * sc).toFixed(1)}" y="${(H - oy - (im.bbox[3] - Y0) * sc).toFixed(1)}" width="${((im.bbox[2] - im.bbox[0]) * sc).toFixed(1)}" height="${((im.bbox[3] - im.bbox[1]) * sc).toFixed(1)}" preserveAspectRatio="none" opacity="${im.op ?? 1}"/>`).join('')}</g>
      <path d="${path(zones.free)}" fill="#8ce99a" fill-opacity="${bg.length ? '.35' : '.55'}" stroke="none"/>
      <g clip-path="url(#zc)">${zones.list.map(z => `<path d="${path(z.zone)}" fill="${z.color}" fill-opacity=".22" stroke="${z.color}" stroke-width="1" stroke-dasharray="4 3" fill-rule="evenodd"/>`).join('')}</g>
      <path d="${path(poly)}" fill="none" stroke="#c92a2a" stroke-width="2"/>
      <g transform="translate(${W - 70},${H - 14})"><rect width="${(nice * sc).toFixed(1)}" height="4" fill="#333"/><text y="-3">${nice} m</text></g>
      <g transform="translate(${W - 16},20)"><path d="M0,-12 L5,2 L0,-1 L-5,2Z" fill="#333"/><text x="-3" y="12">Š</text></g>
      <text x="8" y="${H - 8}" fill="#2b8a3e">žalia – be apsaugos zonų</text></svg>`;
  }
  async function constraintsHtml(poly, total) {
    const [prot, nat, fl] = await Promise.all([
      overlaps('saugomos', poly, p => (PROT[p.k] ? PROT[p.k] + ': ' : '') + p.n), overlaps('natura', poly, p => p.n + (p.c ? ` (${p.c})` : '')),
      overlaps('potvyniai', poly, p => FLOOD[p.r] || 'Potvynių zona')]);
    const list = (arr0, empty) => { const arr = arr0.filter(([, a]) => a / total >= 0.0005).slice(0, 12), more = arr0.length - arr.length; return (arr.length ? arr.map(([k, a]) => row(esc(k) + `<div class="bar" style="width:160px;margin-top:3px"><i style="width:${Math.min(100, a / total * 100)}%;background:#59a14f"></i></div>`, `${pct(a, total)} <small>${fmtArea(a)}</small>`)).join('') : `<p class="hint">${empty}</p>`) + (more > 0 ? `<p class="hint">Dar ${more} mažesnių teritorijų.</p>` : ''); };
    const flSorted = fl.sort((a, b) => (a[0].includes('10 ') ? 0 : a[0].includes('100 ') ? 1 : 2) - (b[0].includes('10 ') ? 0 : b[0].includes('100 ') ? 1 : 2));
    return `<h3>Saugomos teritorijos</h3>${list(prot, 'Nepatenka į saugomas teritorijas.')}
      <h3>Natura 2000</h3>${list(nat, 'Nepatenka į Natura 2000 teritorijas.')}
      <h3>Potvynių grėsmė</h3>${list(flSorted, 'Potvynių grėsmės zonų nėra.')}
      <p class="src">VSTT (saugomos teritorijos, Natura 2000), Aplinkos apsaugos agentūra (potvyniai). Teisinį režimą tikslinti valstybės kadastruose.</p>`;
  }
  async function heritageHtml(poly) {
    const [kp, gp] = await Promise.all([pointsNear('paveldas', poly, 200), pointsNear('gamtos-paveldas', poly, 200)]);
    const li = (arr, cat, link) => arr.slice(0, 15).map(p => `<tr><td>${esc(p.n)}</td><td>${esc(cat[p.k] || '')}</td><td>${p.inside ? 'plote' : 'iki 200 m'}</td><td>${link(p)}</td></tr>`).join('');
    if (!kp.length && !gp.length) return '<p class="hint">Kultūros ir gamtos paveldo objektų plote ir 200 m aplink nėra.</p>';
    return `<table><tr><th>Objektas</th><th>Rūšis</th><th>Vieta</th><th></th></tr>
      ${li(kp, HER, p => `<a href="https://kvr.kpd.lt/heritage/Pages/KVRDetail.aspx?lang=lt&MC=${esc(p.c)}" target="_blank" rel="noopener">KVR ↗</a>`)}
      ${li(gp, { bot: 'Botaninis', geo: 'Geologinis', hid: 'Hidrografinis', zoo: 'Zoologinis', kt: 'Gamtos paveldas' }, () => '')}</table>
      ${kp.length + gp.length > 30 ? `<p class="hint">Iš viso ${kp.length + gp.length} objektų, parodyta dalis.</p>` : ''}
      <p class="src">Kultūros vertybių registras (KPD), gamtos paveldo objektai (VSTT). Paveldo objektų apsaugos zonas tikslinti KVR.</p>`;
  }
  // kiekvienam sluoksniui: žemėlapio vaizdas su tuo sluoksniu + skritulinė diagrama + lentelė
  const geoSec = (poly, keys, opt = {}) => async s => {
    if (!A.geo?.report) return '<p class="hint">Geologijos modulis neįkeltas.</p>';
    const r = await A.geo.report(poly, keys, opt), title = s.querySelector('h2').outerHTML;
    s.innerHTML = title + r.map((x, i) => `<h3>${esc(x.label)}</h3>${x.rows.length ? `<div class="vis"><div class="snap" data-i="${i}">${x.native && opt.maps !== false ? '<p class="load">Ruošiamas vaizdas…</p>' : ''}</div>${donut(x.rows.map(q => ({ ...q })).concat(x.none > 0.01 ? [{ lab: 'Nepažymėta', share: x.none, color: '#e9e6e0' }] : []))}</div>` : ''}${x.html}`).join('')
      + '<p class="src">INSPIRE geoportalas: Lietuvos geologijos tarnyba, NMA, NŽT, EEA (CORINE 2018). Dalys apskaičiuotos iš tolygiai išdėstytų taškų – apytikslės.</p>';
    if (opt.maps !== false) await Promise.all(r.map(async (x, i) => {
      if (!x.native || !x.rows.length) return;
      const url = await snapshot(s.ownerDocument.defaultView, poly, [x.key]); const el = s.querySelector(`.snap[data-i="${i}"]`);
      if (el) el.innerHTML = url ? `<img src="${url}" alt="${esc(x.label)}">` : '';
    }));
    return null;
  };
  function linksHtml(poly, place) {
    const c = turf.pointOnFeature(poly).geometry.coordinates, [E, N] = toLKS94(c[0], c[1]);
    return `<div class="kv"><span>Regia (RC žemėlapis)</span><b><a href="https://www.regia.lt/map/regia2?lat=${c[1].toFixed(6)}&lng=${c[0].toFixed(6)}&zoom=16" target="_blank" rel="noopener">atidaryti ↗</a></b></div>
      <div class="kv"><span>Teritorijų planavimo dokumentai (TPDR)</span><b><a href="https://www.tpdr.lt/" target="_blank" rel="noopener">tpdr.lt ↗</a></b></div>
      <div class="kv"><span>Geoportalas (žemėlapių naršyklė)</span><b><a href="https://www.geoportal.lt/map/#x=${Math.round(E)}&y=${Math.round(N)}&l=10" target="_blank" rel="noopener">atidaryti ↗</a></b></div>
      <div class="kv"><span>Kultūros vertybių registras</span><b><a href="https://kvr.kpd.lt/heritage/" target="_blank" rel="noopener">kvr.kpd.lt ↗</a></b></div>
      ${place?.sav ? `<div class="kv"><span>${esc(place.sav.properties.name)}</span><b><a href="https://lt.wikipedia.org/wiki/${encodeURIComponent(place.sav.properties.name.replace(/ /g, '_'))}" target="_blank" rel="noopener">Vikipedija ↗</a></b></div>` : ''}`;
  }

  // ---------- paketai ----------
  // ---- gyvos ArcGIS (geoportal.lt) užklausos plotui: identify pagal ploto ribų stačiakampį, geometrija – į WGS84 ----
  const GP_REST = 'https://www.geoportal.lt/mapproxy/rest/services/';
  const merc = ([lo, la]) => [lo * 20037508.34 / 180, Math.log(Math.tan((90 + la) * Math.PI / 360)) * 6378137];
  const unmerc = ([x, y]) => [x / 20037508.34 * 180, Math.atan(Math.exp(y / 6378137)) * 360 / Math.PI - 90];
  function esriToGeo(g, type) {
    if (!g) return null;
    if (type === 'esriGeometryPolygon' && g.rings) {
      // žiedai: išoriniai (pagal laikrodžio rodyklę) ir skylės – turf.intersect užtenka visų žiedų kaip MultiPolygon su skylėmis
      const outer = [], holes = [];
      for (const r of g.rings) { const rr = r.map(unmerc); let s = 0; for (let i = 0; i < r.length - 1; i++) s += (r[i + 1][0] - r[i][0]) * (r[i + 1][1] + r[i][1]); (s > 0 ? outer : holes).push(rr); }
      if (!outer.length) return null;
      const polys = outer.map(o => [o]);
      for (const h of holes) { const p = polys.find(pp => turf.booleanPointInPolygon(h[0], turf.polygon([pp[0]]))) || polys[0]; p.push(h); }
      return polys.length === 1 ? { type: 'Polygon', coordinates: polys[0] } : { type: 'MultiPolygon', coordinates: polys };
    }
    if (type === 'esriGeometryPolyline' && g.paths) return { type: 'MultiLineString', coordinates: g.paths.map(p => p.map(unmerc)) };
    if (type === 'esriGeometryPoint' && g.x != null) return { type: 'Point', coordinates: unmerc([g.x, g.y]) };
    return null;
  }
  async function arcIdentify(service, layers, poly, { bufM = 0, timeout = 25000 } = {}) {
    const ext = bufM ? turf.buffer(poly, bufM / 1000, { units: 'kilometers' }) : poly;
    const [w, s, e, n] = turf.bbox(ext), [x0, y0] = merc([w, s]), [x1, y1] = merc([e, n]);
    const env = [x0, y0, x1, y1].map(v => v.toFixed(1)).join(',');
    const u = `${GP_REST}${service}/MapServer/identify?f=json&geometry=${env}&geometryType=esriGeometryEnvelope&sr=3857&mapExtent=${env}&imageDisplay=1024,1024,96&tolerance=0&returnGeometry=true&layers=all:${layers}`;
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), timeout);
    try {
      const r = await fetch(u, { signal: ctl.signal }); if (!r.ok) throw new Error('HTTP ' + r.status);
      const d = await r.json(); if (d.error) throw new Error(d.error.message || 'paslaugos klaida');
      return (d.results || []).map(x => ({ layer: x.layerId, a: x.attributes || {}, g: esriToGeo(x.geometry, x.geometryType) })).filter(x => x.g);
    } finally { clearTimeout(tm); }
  }
  const clipArea = (g, poly) => { try { const x = turf.intersect(turf.featureCollection([turf.feature(poly.geometry || poly), turf.feature(g)])); return x ? { g: x.geometry, a: turf.area(x) } : null; } catch { return null; } };
  function lenInside(g, poly) { // linijos ilgis plote, m (segmentai skaidomi ~1 m žingsniu)
    let L = 0; const lines = g.type === 'LineString' ? [g.coordinates] : g.coordinates;
    for (const l of lines) for (let i = 0; i < l.length - 1; i++) {
      const a = l[i], b = l[i + 1], d = turf.distance(a, b, { units: 'kilometers' }) * 1000, k = Math.min(400, Math.max(1, Math.ceil(d)));
      for (let j = 0; j < k; j++) { const t = (j + 0.5) / k; if (turf.booleanPointInPolygon([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], poly)) L += d / k; }
    }
    return L;
  }
  const tooBig = (poly, km2 = 4) => turf.area(poly) > km2 * 1e6;

  // ---- žemės vertė pagal masinio vertinimo verčių zoną (Registrų centras, 2025-08-01) ----
  async function valueHtml(poly, p) {
    const d = await gz('data/tem/verciu-zonos.json.gz'), c = turf.pointOnFeature(poly).geometry.coordinates;
    const z = d.features.find(f => turf.booleanPointInPolygon(c, f));
    if (!z) return '<p class="hint">Plotas nepatenka į verčių zonų duomenis.</p>';
    const q = z.properties, area = turf.area(poly), ar = area / 100, ha = area / 1e4, pur = String(p.purpose || '');
    const eur = v => fmt(Math.round(v / 100) * 100) + ' €';
    const lines = [];
    const add = (lab, per, unit, tot, main) => per && lines.push(`<div class="kv${main ? ' main' : ''}"><span>${lab}</span><b>${fmt(per)} ${unit}${tot ? ` <small>≈ ${eur(tot)} visam plotui</small>` : ''}</b></div>`);
    const agri = /ūkio/i.test(pur) && !/miškų/i.test(pur), other = /kitos/i.test(pur) || !pur;
    // bendra suma – tik kai plotas artimas modelio tipiniam sklypui (dideli sklypai vertinami pigiau už arą)
    const okA = agri && ha >= 0.3 && ha <= 20, okG = other && ar >= 3 && ar <= 30;
    add('Žemės ūkio paskirties (1 ha sklypui)', q.uv, '€/ha', okA ? q.uv * ha : 0, agri);
    add('Gyvenamoji teritorija (10 a sklypui)', q.gv, '€/a', okG ? q.gv * ar : 0, other);
    add('Komercinė (10 a)', q.kv, '€/a', 0); add('Pramonės, sandėliavimo (10 a)', q.pv, '€/a', 0); add('Mėgėjų sodas (6 a)', q.sv, '€/a', 0);
    return row('Verčių zona', esc(q.zn || '–') + (adminPlace(poly).sav ? ` <small>(${esc(adminPlace(poly).sav.properties.name)})</small>` : ''))
      + (lines.length ? '<p class="hint">Orientacinė 1 aro (ha) vertė pagal Registrų centro modelį, kai sklypas be apribojimų ir neužstatytas:</p>' + lines.join('') : '')
      + ((agri && !okA) || (other && !okG) ? '<p class="hint">Bendra suma neskaičiuota: plotas gerokai skiriasi nuo modelio tipinio sklypo (didelių sklypų aro vertė paprastai mažesnė).</p>' : '')
      + `<p class="hint">Tai modelio vertė tipiniam sklypui, ne šio sklypo vidutinė rinkos vertė: ją lemia ir tikslus plotas, naudojimo būdas, apribojimai, užstatymas. Tikslią sklypo vidutinę rinkos vertę rodo Registrų centro paieška (pagal unikalų numerį).</p>
      <p class="src">Registrų centras, masinis žemės vertinimas (vertinimo data 2025-08-01, patvirtino NŽT), verčių zonų ribos – perbraižytos iš ataskaitų žemėlapių.</p>`;
  }

  // ---- melioracija: Mel_DR10LT (NŽT, visa šalis) + savivaldybės Mel_DR2LT (drenažas, grioviai) ----
  async function melHtml(poly, place) {
    if (tooBig(poly)) return '<p class="hint">Plotas per didelis melioracijos užklausai (daugiau kaip 4 km²).</p>';
    const total = turf.area(poly), slug = window.ltMelSlug?.(place.sav?.properties.name || '');
    const [dr10, dr2] = await Promise.all([
      arcIdentify('nzt_mel_dr10lt', '3,4,6', poly).catch(e => ({ err: e.message || String(e) })),
      slug ? arcIdentify('vzf_mel_dr2lt_' + slug, '0,1,3,4,5,8', poly, { bufM: 20 }).catch(e => ({ err: e.message || String(e) })) : Promise.resolve(null)]);
    let h = '', hasMel = false;
    const items = [];
    if (dr10.err) h += `<p class="hint">Melioracinės būklės duomenų gauti nepavyko (${esc(dr10.err)}).</p>`;
    else {
      const sum = id => { let a = 0; for (const x of dr10.filter(r => r.layer === id)) { const c = clipArea(x.g, poly); if (c) { a += c.a; items.push({ id, g: c.g }); } } return a; };
      const mel = sum(6), bad = sum(3), out = sum(4); hasMel = mel > 1;
      h += row('Melioruota žemė plote', mel > 1 ? `${pct(mel, total)} <small>${fmtArea(mel)}</small>` : 'nėra')
        + (bad > 1 ? row('Iš jos blogos būklės', `${pct(bad, total)} <small>${fmtArea(bad)}</small>`) : '')
        + (out > 1 ? row('Iš apskaitos išimti melioruoti plotai', `${pct(out, total)} <small>${fmtArea(out)}</small>`) : '');
    }
    const lns = [];
    if (dr2 && !dr2.err) {
      const L = (id) => dr2.filter(r => r.layer === id).reduce((s, x) => { const l = lenInside(x.g, poly); if (l > 0.5) lns.push({ id, g: x.g }); return s + l; }, 0);
      const coll = L(4), dren = L(5), ditch = L(3), hydro = L(1);
      const pts = dr2.filter(r => r.layer === 0 && turf.booleanPointInPolygon(r.g.coordinates, poly)).length;
      const sys = dr2.filter(r => r.layer === 8).reduce((s, x) => s + (clipArea(x.g, poly)?.a || 0), 0);
      const diam = [...new Set(dr2.filter(r => r.layer === 4 && lns.some(l => l.g === r.g)).map(r => r.a.R_SKERS).filter(v => v && v !== 'Null'))].sort((x, y) => parseFloat(x) - parseFloat(y)).slice(0, 6);
      h += '<h3>Drenažas ir grioviai (savivaldybės duomenys, M 1:2 000)</h3>'
        + row('Drenažo sistemos plote', sys > 1 ? `${pct(sys, total)} <small>${fmtArea(sys)}</small>` : 'nėra')
        + row('Drenažo rinktuvai', coll > 0.5 ? fmtLen(coll) + (diam.length ? ` <small>(skersmuo ${diam.map(esc).join(', ')} mm)</small>` : '') : 'nėra')
        + row('Drenažo sausintuvai', dren > 0.5 ? fmtLen(dren) : 'nėra') + row('Grioviai', ditch > 0.5 ? fmtLen(ditch) : 'nėra')
        + (hydro > 0.5 ? row('Kiti linijiniai hidrotechniniai statiniai', fmtLen(hydro)) : '') + (pts ? row('Šuliniai ir kiti taškiniai statiniai', fmt(pts)) : '');
    } else if (dr2?.err) h += `<p class="hint">Savivaldybės drenažo duomenų gauti nepavyko (${esc(dr2.err)}).</p>`;
    else h += '<p class="hint">Šiai savivaldybei detalių drenažo (Mel_DR2LT) duomenų geoportale nėra.</p>';
    if (items.length || lns.length) {
      const ext = turf.buffer(poly, Math.max(0.01, Math.sqrt(total) * 0.12 / 1000), { units: 'kilometers' });
      const COL = { 6: '#74c0fc', 3: '#ff8787', 4: '#ced4da', 3.1: '#15aabf', 4.1: '#1864ab', 5: '#4dabf7', 1: '#5f3dc4' };
      const svgItems = [...items.map(x => ({ g: x.g, fill: COL[x.id], fop: 0.45, stroke: COL[x.id], sw: 0.8 })),
        ...lns.map(x => ({ g: x.g, stroke: COL[x.id === 3 ? 3.1 : x.id === 4 ? 4.1 : x.id], sw: x.id === 4 || x.id === 3 ? 2 : 1 }))];
      const lg = [['#74c0fc', 'melioruota žemė'], ...(items.some(x => x.id === 3) ? [['#ff8787', 'blogos būklės']] : []),
        ...(lns.some(x => x.id === 4) ? [['#1864ab', 'drenažo rinktuvai', 'line']] : []), ...(lns.some(x => x.id === 5) ? [['#4dabf7', 'sausintuvai', 'line']] : []), ...(lns.some(x => x.id === 3) ? [['#15aabf', 'grioviai', 'line']] : [])];
      const bgM = await faintBg(ext);
      h = `<div class="vis"><div>${planSvg(ext, svgItems, { poly, legend: lg, legendAt: 'bl', images: bgM })}</div><div>${h}</div></div>`;
    }
    return h + (hasMel || lns.length ? '<p class="note">Plote yra melioracijos statinių. Statant ar kasant būtinos melioracijos techninės sąlygos (savivaldybė), o pažeistą drenažą reikia pertvarkyti, kad neužmirktų ir kaimyniniai sklypai. Melioracijos statinių apsaugos zonose galioja apribojimai (Specialiųjų žemės naudojimo sąlygų įstatymas).</p>' : '')
      + '<p class="src">Mel_DR10LT – melioracinė būklė (NŽT, ŽŪDC), Mel_DR2LT – savivaldybių melioracijos statiniai (geoportal.lt). Duomenys gali būti netikslūs ar nepilni – prieš kasant pasitikslinkite savivaldybėje.</p>';
  }

  // ---- miškai: Miškų valstybės kadastras (VMT) ----
  const TREE = { P: 'pušis', E: 'eglė', 'Ą': 'ąžuolas', A: 'ąžuolas', U: 'uosis', K: 'klevas', L: 'liepa', B: 'beržas', D: 'drebulė', J: 'juodalksnis', Bt: 'baltalksnis', G: 'guoba', Gl: 'gluosnis', T: 'tuopa', Bl: 'blindė', M: 'maumedis', Sk: 'skroblas', Vk: 'vinkšna' };
  const FGRP = { 1: 'I grupė – rezervatiniai miškai', 2: 'II grupė – specialiosios paskirties miškai', 3: 'III grupė – apsauginiai miškai', 4: 'IV grupė – ūkiniai miškai' };
  async function forestHtml(poly) {
    if (tooBig(poly)) return '<p class="hint">Plotas per didelis miškų užklausai (daugiau kaip 4 km²).</p>';
    const total = turf.area(poly);
    const [mkd, grp] = await Promise.all([arcIdentify('vmt_mkd', '1', poly), arcIdentify('vmt_miskai', '3,7,8', poly).catch(() => [])]);
    const stands = [];
    for (const x of mkd) { const c = clipArea(x.g, poly); if (c && c.a > 1) stands.push({ a: x.a, g: c.g, area: c.a }); }
    const forest = stands.reduce((s, x) => s + x.area, 0);
    if (forest < 1) return '<p class="hint">Plote miško žemės pagal Miškų valstybės kadastrą nėra.</p><p class="src">Miškų valstybės kadastras – Valstybinė miškų tarnyba.</p>';
    const bySp = new Map(); for (const x of stands) { const k = TREE[x.a.VMR] || (x.a.VMR && x.a.VMR !== 'Null' ? x.a.VMR : 'neapaugusi miško žemė'); bySp.set(k, (bySp.get(k) || 0) + x.area); }
    const ages = stands.map(x => +x.a.AMZ).filter(v => v > 0), hs = stands.map(x => parseFloat(String(x.a.H).replace(',', '.'))).filter(v => v > 0);
    const gsum = new Map(), kmb = [], vr = [];
    for (const x of grp) { const c = clipArea(x.g, poly); if (!c || c.a < 1) continue;
      if (x.layer === 7) { const gr = x.a.grupe ?? x.a['Miškų grupė']; const k = FGRP[+gr] || ('Miškų grupė ' + gr); gsum.set(k, (gsum.get(k) || 0) + c.a); }
      else if (x.layer === 3) kmb.push(c.a); else if (x.layer === 8) vr.push(c.a); }
    const kv = [...new Set(stands.map(x => x.a.kv_nr).filter(v => v && v !== 'Null'))].slice(0, 6);
    let h = row('Miško žemė plote', `<b>${pct(forest, total)}</b> <small>${fmtArea(forest)}</small>`) + row('Taksacinių sklypų', fmt(stands.length) + (kv.length ? ` <small>(kvartalai ${kv.map(esc).join(', ')})</small>` : ''))
      + [...bySp].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, a]) => row('Vyrauja: ' + esc(k), `${pct(a, forest)} miško <small>${fmtArea(a)}</small>`)).join('')
      + (ages.length ? row('Medynų amžius', `${fmt(Math.min(...ages))}–${fmt(Math.max(...ages))} m.`) : '') + (hs.length ? row('Medžių aukštis', `${fmt(Math.min(...hs), 0)}–${fmt(Math.max(...hs), 0)} m`) : '')
      + [...gsum].map(([k, a]) => row(esc(k), `${pct(a, total)} <small>${fmtArea(a)}</small>`)).join('')
      + (kmb.length ? row('Kertinės miško buveinės', `${fmtArea(kmb.reduce((s, v) => s + v, 0))}`) : '') + (vr.length ? row('Valstybinės reikšmės miškai', `${fmtArea(vr.reduce((s, v) => s + v, 0))}`) : '');
    const ext = turf.buffer(poly, Math.max(0.01, Math.sqrt(total) * 0.12 / 1000), { units: 'kilometers' });
    const bgF = await faintBg(ext);
    const svg = planSvg(ext, stands.map(x => ({ g: x.g, fill: '#2f9e44', fop: 0.4, stroke: '#2b8a3e', sw: 0.8 })), { poly, legend: [['#2f9e44', 'miško žemė (kadastras)']], legendAt: 'bl', images: bgF });
    const sliver = forest / total < 0.02;
    return `<div class="vis"><div>${svg}</div><div>${h}</div></div>
      ${sliver ? '<p class="hint">Miško žemė užima tik ploto kraštą – tikėtina, kad tai ribų nesutapimas su miškų kadastru. Jei miškas sklype iš tiesų yra, galioja toliau nurodyti apribojimai.</p>' : ''}
      <p class="${sliver ? 'hint' : 'note'}">Miško žemėje statyti galima tik išimtiniais atvejais: miško žemę paversti kitomis naudmenomis leidžiama tik Miškų įstatymo (11 str.) ir Vyriausybės nustatytais atvejais, su kompensavimu. Kertinėse miško buveinėse ir I–II grupės miškuose ūkinė veikla dar labiau ribojama.</p>
      <p class="src">Miškų valstybės kadastras ir miškų grupės – Valstybinė miškų tarnyba (geoportal.lt). Medynų duomenys – iš paskutinės inventorizacijos.</p>`;
  }
  async function design(w, poly, meta) {
    const area = turf.area(poly), place = adminPlace(poly), p = meta.props || {};
    const c = place.c, [E, N] = toLKS94(c[0], c[1]);
    const m = w.document.getElementById('m');
    m.insertAdjacentHTML('beforeend', `<section><h2>Vieta ir kontūras</h2><div class="map"><div id="snap"><p class="load">Ruošiamas žemėlapio vaizdas…</p></div>${outlineSvg(poly)}</div>
      <div class="grid2" style="margin-top:10px"><div>
      ${p.cadastral_number ? row('Kadastro numeris', esc(p.cadastral_number)) : ''}${p.unique_number ? row('Unikalus Nr.', esc(p.unique_number)) : ''}
      ${p.purpose ? row('Pagrindinė paskirtis', esc(p.purpose)) : ''}
      ${row('Plotas', fmtArea(area) + (p.area_ha ? ` <small>(registre ${esc(p.area_ha)} ha)</small>` : ''))}${row('Perimetras', fmtLen(turf.length(turf.polygonToLine(poly)) * 1000))}
      </div><div>
      ${row('Savivaldybė', esc(place.sav?.properties.name || '–'))}${row('Seniūnija', esc(place.sen?.properties.name || '–'))}
      <div id="kvRow"></div>${row('Centras LKS94', `X ${fmt(N, 1)}, Y ${fmt(E, 1)}`)}${row('Centras WGS84', `${c[1].toFixed(6)}, ${c[0].toFixed(6)}`)}
      </div></div><h3>Kontūro taškai</h3>${cornerTable(poly)}</section>`);
    snapshot(w, poly).then(url => { const el = w.document.getElementById('snap'); if (el) el.innerHTML = url ? `<img src="${url}" alt="Vieta žemėlapyje"><small class="credit">${esc(baseCredit())}</small>` : '<p class="hint">Žemėlapio vaizdo gauti nepavyko.</p>'; });
    gz('data/tem/kadastro-vietoves.json.gz').then(d => {
      const kv = d.features.find(f => turf.booleanPointInPolygon(c, f)); const el = w.document.getElementById('kvRow');
      if (el && kv) el.outerHTML = row('Kadastro vietovė', esc(kv.properties.kodas));
    }).catch(() => {});
    await Promise.all([
      section(w, 'Žemės vertė (orientacinė)', () => valueHtml(poly, p)),
      section(w, 'Ką ir kur galima statyti', () => buildHtml(poly)),
      section(w, 'Projektavimo sąlygos vietai', () => designCondHtml(poly, place)),
      section(w, 'Prisijungimai ir atstumai', () => connectHtml(poly)),
      section(w, 'Triukšmas ir oro kokybė', () => envHtml(poly)),
      section(w, 'Saulė ir šešėliai', () => sunHtml(poly)),
      section(w, 'Žemės darbai (lygi aikštelė)', () => earthHtml(poly)),
      section(w, 'Planai ir statybos aplink', () => nearbyPlansHtml(poly)),
      section(w, 'Reljefas', async () => {
        const t = await terrainStats(poly);
        return row('Aukštis centre', fmt(t.center, 1) + ' m') + row('Žemiausias / aukščiausias taškas', `${fmt(t.min, 1)} / ${fmt(t.max, 1)} m`) + row('Aukščių skirtumas', fmt(t.max - t.min, 1) + ' m')
          + row('Vidutinis nuolydis', fmt(t.mean, 1) + '°') + row('Didžiausias nuolydis', fmt(t.maxS, 1) + '°')
          + await profilesHtml(poly, w, meta?.sections).catch(e => { console.warn('pjūviai', e); return `<p class="hint">Pjūvių nepavyko paruošti: ${esc(e.message || String(e))}</p>`; }) + `<p class="src">Aukščiai – atviras aukščių modelis (žingsnis ~${fmt(t.step, 1)} m), aukščių sistema LAS07. Tikslesniam projektavimui reikalinga topografinė nuotrauka.</p>`;
      }),
      section(w, 'Gruntai, dirvožemis ir žemės danga', geoSec(poly, ['litho', 'geom', 'soil', 'erosion', 'peat', 'corine', 'agri', 'gwb'])),
      section(w, 'Apribojimai', () => constraintsHtml(poly, area)),
      section(w, 'Melioracija', () => melHtml(poly, place)),
      section(w, 'Miškai', () => forestHtml(poly)),
      section(w, 'Kultūros ir gamtos paveldas', () => heritageHtml(poly)),
      section(w, 'Esami pastatai', async () => {
        if (!A.buildings) return '<p class="hint">Pastatų duomenys nepasiekiami.</p>';
        const b = await A.buildings.within(turf.buffer(poly, 0.05, { units: 'kilometers' }), { maxKm2: 6 });
        if (!b.list.length) return `<p class="hint">Plote ir 50 m aplink pastatų nėra${b.note ? ' (' + esc(b.note) + ')' : ''}.</p>`;
        const inside = b.list.filter(x => turf.booleanPointInPolygon(x.c, poly));
        const hs = b.list.map(x => x.h || 0).sort((a, c2) => a - c2);
        const by = new Map(); for (const x of b.list) { const u = A.buildings.useName(x.p?.u) || 'Kita'; by.set(u, (by.get(u) || 0) + 1); }
        // pastatai pačiame plote: paskirtis registre, užstatytas plotas, aukštis; dabartinis užstatymo tankis
        const ins = inside.map(x => ({ u: A.buildings.useName(x.p?.u) || 'paskirtis nežinoma', a: turf.area(clipArea(x.geom, poly)?.g || x.geom), h: x.h })).sort((x, y) => y.a - x.a);
        const foot = ins.reduce((t, x) => t + x.a, 0);
        const tbl = ins.length ? `<h3>Pastatai plote</h3><table class="regs"><tr><th>#</th><th>Paskirtis registre</th><th>Užstatytas plotas</th><th>Aukštis</th></tr>${ins.slice(0, 25).map((x, i) => `<tr><td>${i + 1}</td><td>${esc(x.u)}</td><td>${fmtArea(x.a)}</td><td>${x.h ? fmt(x.h, 1) + ' m' : '–'}</td></tr>`).join('')}</table>${ins.length > 25 ? `<p class="hint">Dar ${ins.length - 25} pastatų.</p>` : ''}`
          + row('Užstatyta pastatais', `${fmtArea(foot)} <small>– dabartinis užstatymo tankis ≈ ${pct(foot, turf.area(poly))}</small>`)
          + '<p class="hint">Paskirtis – iš Nekilnojamojo turto registro taško pastato kontūre; „nežinoma“ – kai kontūre registro taško nėra (neįregistruotas ar pagalbinis statinys). Plotas – pagal kontūrą, ne registre įrašytas bendras plotas.</p>' : '';
        return tbl + row('Pastatų plote', fmt(inside.length)) + row('Pastatų plote ir 50 m aplink', fmt(b.list.length)) + row('Aukštis', `${fmt(hs[0], 1)}–${fmt(hs[hs.length - 1], 1)} m <small>(mediana ${fmt(hs[hs.length >> 1], 1)} m)</small>`)
          + [...by.entries()].sort((a, c2) => c2[1] - a[1]).slice(0, 8).map(([u, n]) => row(esc(u), fmt(n))).join('')
          + `<p class="src">Kontūrai – GRPK (SSVA), aukščiai – ${b.lidar ? 'LiDAR matavimas (vidutinis stogo aukštis; NŽT Lidar_DR_LT)' : 'ES DBSM, OSM arba įvertis pagal paskirtį'}. Pastatai įtraukiami į 3D failus.</p>`;
      }),
      section(w, 'Gyventojai aplink', async () => {
        await A.popReady?.();
        const r1 = A.populationIn(turf.buffer(poly, 1, { units: 'kilometers' }));
        return row('Gyventojai iki 1 km ≈', fmt(Math.round(r1.sum / 10) * 10)) + (r1.grid ? '<p class="src">Pagal 1 km² gardeles (2021 m. surašymas, VDA).</p>' : '<p class="src">Įvertis pagal savivaldybių gyventojų tankį (VDA).</p>');
      }),
      section(w, 'Teritorijų planavimas', async s => {
        s.innerHTML = '<h2>Teritorijų planavimas</h2><div id="tpdImgs"><p class="load">Ruošiami planų vaizdai (TPDR)…</p></div><div id="bp"><p class="load">Ieškoma galiojančių bendrųjų planų…</p></div><h3>Nuorodos</h3>' + linksHtml(poly, place)
          + '<p class="src">Planų vaizdai – Teritorijų planavimo dokumentų registras (TPDR), orientaciniai. Sprendinius ir sklypo reglamentus tikslinti TPDR dokumentuose ir savivaldybėje.</p>';
        await planShots(w, poly).then(list => {
          const el = s.querySelector('#tpdImgs'); if (!el) return;
          el.innerHTML = list.length ? list.map(g => `<h3>${esc(g.title)}</h3><div class="vis plan-vis"><img src="${g.img}" alt="${esc(g.title)}">
            <div>${g.legend.length ? `<ul class="plan-legend">${g.legend.map(it => `<li><img src="${it.img}" alt="">${esc(it.label)}</li>`).join('')}</ul>` : '<p class="hint">Legendos įrašų šiam plotui nerasta – žr. TPDR.</p>'}
            ${g.docs.length ? `<p class="src">${g.docs.map(esc).join('<br>')}</p>` : ''}</div></div>`).join('')
            : '<p class="hint">Šiam plotui TPDR registre bendrųjų ar detaliųjų planų sprendinių nerasta (arba TPDR serveris neatsakė).</p>';
        });
        if (A.plans?.fillMunicipalityCard) await A.plans.fillMunicipalityCard(s.querySelector('#bp'), { lng: c[0], lat: c[1] });
        else s.querySelector('#bp').innerHTML = '';
        return null;
      })
    ]);
    filesSection(w, poly, meta);
  }
  function filesSection(w, poly, meta) {
    const s = w.document.createElement('section');
    s.innerHTML = `<h2>3D failai</h2><p class="hint noprint">Reljefas, horizontalės, ploto riba, pastatai, keliai ir takai, vanduo, kaimyniniai sklypai. Plotas ir aplinka – atskiri sluoksniai (RELJEFAS ir RELJEFAS_APLINKA), aplinką galima paslėpti. Koordinatės LKS94, aukščiai LAS07.</p>
      <p class="noprint ctxrow"><label>Aplinka aplink plotą <select id="ctxM"><option value="0">be aplinkos – tik plotas</option><option value="50">50 m</option><option value="100">100 m</option><option value="200">200 m</option></select></label> <small class="hint">Galioja failams ir ZIP.</small></p>
      <p class="noprint ctxrow"><label><input type="checkbox" id="bldDet"> Pastatai su sienomis, aukštais ir stogais</label> <small class="hint">Revit – atskiros sienos, perdangos ir stogas (šlaitinis, kur žinomas iš LiDAR). Rekomenduojama iki 0,5 km² su aplinka (~400 pastatų); didesniam plotui automatiškai – paprasti blokai.</small></p>
      <p class="printonly hint">3D modelius (IFC – Revit, ArchiCAD; DXF – AutoCAD, Civil 3D; OBJ – Blender) su reljefu, horizontalėmis, ploto kontūru ir pastatais atsisiųsi svetainėje lt-zemelapis.lt – atsidarius šią ataskaitą, jos apačioje. PDF faile jų nėra.</p><div class="sheets noprint"><b>2D brėžiniai – gatavi lapai</b> <small class="hint">Kiekvienas vaizdas – atskiras lapas su rėmeliu, legenda ir spaudu: DXF (AutoCAD, tikros LKS94 koordinatės) ir PDF spausdinti tiksliu masteliu.</small>
        <div class="sh-row"><label>Lapas <select id="shSize">${['A4', 'A3', 'A2', 'A1'].map(x => `<option>${x}</option>`).join('')}</select></label>
        ${SHEET_VIEWS.map(([v, t, d]) => { const off = v === 'topo' && !window.ltLidarDem?.(poly); return `<label title="${d}"${off ? ' class="off"' : ''}><input type="checkbox" data-sv="${v}"${off ? ' disabled' : ''}> ${t}${off ? ' <small>– tik LiDAR zonoje (kol kas Kaunas)</small>' : ''}</label>`; }).join('')}</div>
        <button data-k="sheets" class="primary2">Atsisiųsti lapus (DXF + PDF)</button></div><div class="files"><button data-k="plan">2D planas – visi sluoksniai (DXF)</button><button data-k="ifc">IFC (Revit, ArchiCAD)</button><button data-k="dxf">DXF (AutoCAD, Civil 3D)</button><button data-k="obj">OBJ (Blender)</button><button data-k="glb">GLB (3D peržiūra)</button><button data-k="xml">LandXML (Civil 3D reljefas)</button></div><p class="hint" id="fprog"></p>`;
    w.document.getElementById('m').appendChild(s);
    const sel = s.querySelector('#ctxM'); sel.value = localStorage.getItem('ltz-ctx-m') || '100';
    sel.onchange = () => localStorage.setItem('ltz-ctx-m', sel.value);
    const det = s.querySelector('#bldDet'); det.checked = localStorage.getItem('ltz-bld-det') !== '0';
    det.onchange = () => localStorage.setItem('ltz-bld-det', det.checked ? '1' : '0');
    const shSize = s.querySelector('#shSize'), sv = sheetPrefs(); shSize.value = sv.size;
    s.querySelectorAll('[data-sv]').forEach(cb => cb.checked = sv.views.includes(cb.dataset.sv));
    const saveSv = () => { try { localStorage.setItem('ltz-2d-sheets', JSON.stringify({ size: shSize.value, views: [...s.querySelectorAll('[data-sv]')].filter(x => x.checked).map(x => x.dataset.sv) })); } catch {} };
    shSize.onchange = saveSv; s.querySelectorAll('[data-sv]').forEach(cb => cb.onchange = saveSv);
    s.querySelector('[data-k="sheets"]').onclick = async () => {
      const pr = s.querySelector('#fprog'), sh = sheetList(); if (!sh.length) { pr.textContent = 'Pažymėk bent vieną vaizdą.'; return; }
      const r = await A.exportFile('plan', { ...poly, properties: { ...(poly.properties || {}), name: meta.fileName || meta.name } }, pr, { collect: true, margin: +sel.value, sections: w.__secLines?.(), sheets: sh });
      if (!r?.files?.length) return;
      const { zipSync } = await loadZip(), files = {}; for (const f of r.files) files[f.name] = [f.content, { level: 6 }];
      window.__dl(safe(meta.name) + `_2D_lapai_${sh[0].size}.zip`, new Blob([zipSync(files)], { type: 'application/zip' }), 'application/zip');
      pr.textContent = `Atsisiųsta: ${r.files.length} failai (${sh.length} lapai, ${sh[0].size}).`;
    };
    s.querySelector('.files').onclick = e => { const k = e.target.closest('.files [data-k]')?.dataset.k; if (k) A.exportFile(k, { ...poly, properties: { ...(poly.properties || {}), name: meta.fileName || meta.name } }, s.querySelector('#fprog'), { margin: +sel.value, detail: det.checked, sections: w.__secLines?.() }); };
  }

  async function nature(w, poly, meta) {
    const area = turf.area(poly), big = area > 5e7;
    w.document.getElementById('m').insertAdjacentHTML('beforeend', `<section><h2>Plotas</h2><div class="map"><div id="snap"><p class="load">Ruošiamas žemėlapio vaizdas…</p></div><div>${row('Plotas', fmtArea(area))}${big ? '<p class="hint">Didelis plotas – sudėtis skaičiuojama iš ~1200 tolygiai išdėstytų taškų.</p>' : ''}</div></div></section>`);
    snapshot(w, poly).then(url => { const el = w.document.getElementById('snap'); if (el) el.innerHTML = url ? `<img src="${url}" alt="Vieta žemėlapyje"><small class="credit">${esc(baseCredit())}</small>` : ''; });
    await Promise.all([
      section(w, 'Žemės danga', geoSec(poly, big ? ['corine'] : ['corine', 'agri', 'eco'])),
      section(w, 'Gruntai ir reljefo kilmė', geoSec(poly, ['litho', 'geom', 'bio'])),
      section(w, 'Dirvožemis', geoSec(poly, big ? ['erosion', 'peat'] : ['soil', 'erosion', 'peat'])),
      section(w, 'Požeminis vanduo', geoSec(poly, ['gwb', 'aquifer'])),
      section(w, 'Saugomos teritorijos ir potvyniai', () => constraintsHtml(poly, area)),
      ...(area < 5e6 ? [section(w, 'Triukšmas ir oro kokybė', () => envHtml(poly))] : []),
      section(w, 'Gamtos ir kultūros paveldas', () => heritageHtml(poly))
    ]);
  }

  // ---------- teritorijos apžvalga ----------
  const OV = ['gyv', 'pokytisp', 'tankis', 'kaimo', 'mediana', 'd65', 'd14', 'gim1000', 'mir1000', 'netomig', 'du', 'duneto', 'pensija', 'nedarboism', 'pasalpa', 'imones', 'invest', 'trukme'];
  const PCOL = { LSDP: '#d7191c', 'TS-LKD': '#0b8f8a', NA: '#1f3a93', DSVL: '#7b4fb0', LS: '#f28e1c', 'LVŽS': '#3a9d23', LP: '#e75ca7', 'LLRA-KŠS': '#a0522d' };
  async function overview(w, f, meta) {
    const lvl = meta.lvl, p = f.properties, area = turf.area(f);
    const LT = A.data.savivaldybes.features.reduce((a, x) => ({ pop: a.pop + (x.properties.gyventojai || 0), area: a.area + turf.area(x) }), { pop: 0, area: 0 });
    let pop = p.gyventojai, popNote = '2024 m.', cover = '';
    // nubraižytas plotas: gyventojai – iš 1 km gardelės, ir kurias savivaldybes apima
    if (!lvl) {
      try { await A.popReady?.(); } catch { }
      const est = A.populationIn(f); pop = est.sum; popNote = est.grid ? '2021 m. surašymo 1 km gardelė, apytiksliai' : 'įvertis pagal savivaldybių tankį';
      const parts = [];
      for (const m of A.data.savivaldybes.features) { try { const x = turf.intersect(turf.featureCollection([f, m])); if (x) parts.push([m.properties.name, turf.area(x) / area]); } catch { } }
      cover = parts.sort((a, b) => b[1] - a[1]).filter(x => x[1] >= 0.005).map(([n, sh]) => `${esc(n.replace(' savivaldybė', ''))} ${fmt(sh * 100, 1)} %`).join(', ');
    }
    if (lvl === 'seniunijos') { const sp = await A.senPop(); const i = A.data.seniunijos.features.indexOf(f); pop = p.gap ? p.pop2021 : sp?.[i]; popNote = '2021 m. surašymas'; }
    if (lvl === 'apskritys') { pop = A.data.savivaldybes.features.filter(x => turf.booleanPointInPolygon(turf.pointOnFeature(x), f)).reduce((a, x) => a + (x.properties.gyventojai || 0), 0); }
    const dens = pop ? pop / (area / 1e6) : null, ltD = LT.pop / (LT.area / 1e6);
    w.document.getElementById('m').insertAdjacentHTML('beforeend', `<section><h2>Pagrindiniai duomenys</h2><div class="map"><div id="snap"><p class="load">Ruošiamas žemėlapio vaizdas…</p></div><div>
      ${row('Plotas', fmt(area / 1e6, 1) + ' km²' + ` <small>(${pct(area, LT.area)} Lietuvos)</small>`)}
      ${pop ? row('Gyventojai', fmt(Math.round(pop)) + ` <small>(${popNote}; ${pct(pop, LT.pop)} Lietuvos)</small>`) : ''}
      ${dens ? row('Gyventojų tankis', fmt(dens, 1) + ` gyv./km² <small>(Lietuvoje ${fmt(ltD, 1)})</small>`) : ''}
      ${meta.parent ? row('Priklauso', esc(meta.parent)) : ''}
      ${cover ? row('Apima savivaldybes', `<small>${cover}</small>`) : ''}
      </div></div></section>`);
    snapshot(w, f).then(url => { const el = w.document.getElementById('snap'); if (el) el.innerHTML = url ? `<img src="${url}" alt="Vieta žemėlapyje"><small class="credit">${esc(baseCredit())}</small>` : ''; });
    const jobs = [];
    if (lvl && lvl !== 'seniunijos') jobs.push(section(w, 'Statistika ir vieta tarp kitų', async () => {
      if (!window.StatCatalog?.presetValue) return '';
      const items = (window.STAT_PRESETS || []).flatMap(c => c.items).filter(it => OV.includes(it.id) && (!it.lv || it.lv.includes(lvl)));
      const key = p._k, out = [];
      for (const it of items) {
        try {
          const r = await StatCatalog.presetValue(it, lvl); const v = r.values.get(key); if (v == null) continue;
          const sorted = [...r.values.values()].sort((a, b) => b - a), rank = sorted.indexOf(v) + 1;
          out.push(`<tr><td>${esc(it.label)}</td><td class="n"><b>${fmt(v, Math.abs(v) < 100 && v % 1 ? 1 : 0)}</b> ${esc(it.unit || r.unit || '')}</td><td class="n">${r.lt != null ? fmt(r.lt, Math.abs(r.lt) < 100 && r.lt % 1 ? 1 : 0) : '–'}</td><td>${it.id === 'gyv' ? '' : miniBars(v, r.lt)}</td><td class="n">${rank} iš ${sorted.length}</td><td>${esc(r.period || '')}</td></tr>`);
        } catch {}
      }
      let trend = '';
      const gyv = items.find(it => it.id === 'gyv');
      if (gyv) { try { const ser = await StatCatalog.presetSeries(gyv, lvl, key, 20); if (ser.length > 2) trend = `<h3>Gyventojų skaičius per metus</h3>` + lineChart(ser, { unit: 'gyventojai' }) + `<p class="src">Pokytis per ${ser.length - 1} m.: ${fmt((ser[ser.length - 1][1] / ser[0][1] - 1) * 100, 1)} % (Lietuvoje ${ser[0][2] && ser[ser.length - 1][2] ? fmt((ser[ser.length - 1][2] / ser[0][2] - 1) * 100, 1) + ' %' : '–'}).</p>`; } catch {} }
      return out.length ? trend + `<h3>Pagrindiniai rodikliai</h3><table><tr><th>Rodiklis</th><th class="n">Čia</th><th class="n">Lietuva</th><th><small>čia / Lietuva</small></th><th class="n">Vieta*</th><th>Laikotarpis</th></tr>${out.join('')}</table>
        <p class="src">* Vieta tarp ${lvl === 'apskritys' ? 'apskričių' : 'savivaldybių'}: 1 – didžiausia reikšmė. Valstybės duomenų agentūra (CC BY 4.0).</p>` : '';
    }));
    if ((lvl === 'savivaldybes' || lvl === 'apskritys') && window.AgePyramid) jobs.push(section(w, 'Amžiaus struktūra', async () => {
      await AgePyramid.load(); const k = p._k; if (!AgePyramid.has(k)) return '';
      const st = AgePyramid.stats(k), lt = AgePyramid.stats('LT');
      const r2 = (l, v, u, ltv) => `<tr><td>${l}</td><td class="n"><b>${fmt(v, 1)}</b> ${u}</td><td class="n">${fmt(ltv, 1)} ${u}</td></tr>`;
      return `<div class="map"><div>${AgePyramid.svg(k, { w: 360, rowH: 13 })}</div><div><table><tr><th>Rodiklis (${st.y} m. pradžia)</th><th class="n">Čia</th><th class="n">Lietuva</th></tr>
        ${r2('Amžiaus mediana', st.med, 'm.', lt.med)}${r2('Vaikai (0–14 m.)', st.kids, '%', lt.kids)}${r2('65 m. ir vyresni', st.old, '%', lt.old)}
        ${r2(`65+ dalis ${st.y0} m.`, st.old0, '%', lt.old0)}${r2('Demografinė priklausomybė*', st.dep, '', lt.dep)}${r2('Moterų 100 vyrų', st.women / st.men * 100, '', lt.women / lt.men * 100)}</table>
        <p class="src">* Vaikų (0–14 m.) ir vyresnių nei 64 m. skaičius 100 darbingo amžiaus (15–64 m.) žmonių. Gyventojų pokytis per 10 m.: ${fmt((st.T / st.T0 - 1) * 100, 1)} %. Mediana apskaičiuota iš 5 m. grupių. ${esc(AgePyramid.src())}.</p></div></div>`;
    }));
    if (lvl === 'savivaldybes') jobs.push(section(w, 'Seniūnijos', async () => {
      const sp = await A.senPop(), feats = A.data.seniunijos.features;
      const list = feats.map((s, i) => ({ s, i })).filter(({ s }) => turf.booleanPointInPolygon(turf.pointOnFeature(s), f))
        .map(({ s, i }) => ({ n: s.properties.name, pop: s.properties.gap ? s.properties.pop2021 : sp?.[i], km2: turf.area(s) / 1e6 })).sort((a, b) => (b.pop || 0) - (a.pop || 0));
      if (!list.length) return '';
      const mx = Math.max(...list.map(x => x.pop || 0)) || 1;
      return `<table><tr><th>Seniūnija</th><th class="n">Gyventojai (2021)</th><th></th><th class="n">Plotas, km²</th><th class="n">Tankis</th></tr>${list.map(x => `<tr><td>${esc(x.n)}</td><td class="n">${x.pop != null ? fmt(Math.round(x.pop)) : '–'}</td><td style="width:22%"><div class="bar"><i style="width:${(x.pop || 0) / mx * 100}%;background:#4e79a7"></i></div></td><td class="n">${fmt(x.km2, 1)}</td><td class="n">${x.pop ? fmt(x.pop / x.km2, 1) : '–'}</td></tr>`).join('')}</table>
        <p class="src">Gyventojai – 2021 m. surašymo 1 km gardelė, perskaičiuota seniūnijoms (VDA).</p>`;
    }));
    if (lvl === 'savivaldybes' && window.Government) jobs.push(section(w, 'Valdžia ir biudžetas', async () => {
      await Government.load(); return Government.leadHtml(p.name) + Government.councilHtml(p.name) + Government.budgetHtml(p.name, p.gyventojai, { open: true });
    }));
    jobs.push(section(w, '2024 m. Seimo rinkimai (daugiamandatė)', async () => {
      const [r, apl] = await Promise.all([gz('data/rinkimai/2024-seimas.json.gz'), gz('data/rinkimai/apylinkes.json.gz')]);
      const pb = turf.bbox(f), sum = {}, lt = {}; let n = 0;
      for (const a of apl.features) {
        const res = r.apl[a.properties.k]; if (!res?.pl) continue;
        for (const [k, v] of Object.entries(res.pl)) lt[k] = (lt[k] || 0) + v;
        let inside;
        if (lvl === 'savivaldybes') inside = a.properties.sav === p.name;
        else { const fb = a.bbox || (a.bbox = turf.bbox(a)); inside = bboxHit(pb, fb) && turf.booleanPointInPolygon(turf.pointOnFeature(a), f); }
        if (!inside) continue; n++;
        for (const [k, v] of Object.entries(res.pl)) sum[k] = (sum[k] || 0) + v;
      }
      const tot = Object.values(sum).reduce((a, b) => a + b, 0), ltTot = Object.values(lt).reduce((a, b) => a + b, 0);
      if (!tot) return '';
      return `<table><tr><th>Partija</th><th class="n">Čia</th><th></th><th class="n">Lietuvoje</th></tr>${Object.entries(sum).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) =>
        `<tr><td><i class="geo-dot" style="background:${PCOL[k] || '#90a4ae'}"></i>${esc(r.partyNames?.[k] || k)}</td><td class="n"><b>${fmt(v / tot * 100, 1)} %</b></td><td style="width:22%"><div class="bar"><i style="width:${v / tot * 100}%;background:${PCOL[k] || '#90a4ae'}"></i></div></td><td class="n">${fmt((lt[k] || 0) / ltTot * 100, 1)} %</td></tr>`).join('')}</table>
        <p class="src">${n} apylinkių. Vyriausioji rinkimų komisija; balsai už partijų sąrašus.</p>`;
    }));
    jobs.push(section(w, 'Žemės danga ir gruntai', geoSec(f, ['corine', 'litho'], { maxPts: 1500 })));
    jobs.push(section(w, 'Saugomos teritorijos ir potvyniai', () => constraintsHtml(f, area)));
    if (lvl !== 'apskritys') jobs.push(section(w, 'Nuorodos', async s => {
      const muni = lvl === 'savivaldybes' ? f : A.parentOf(f, 'savivaldybes');
      s.innerHTML = '<h2>Nuorodos</h2>' + linksHtml(f, { sav: muni }) + (muni ? '<h3>Galiojantys bendrieji planai</h3><div id="bp"><p class="load">Ieškoma…</p></div>' : '');
      if (muni && A.plans?.fillMunicipalityCard) { const pt = turf.pointOnFeature(muni).geometry.coordinates; await A.plans.fillMunicipalityCard(s.querySelector('#bp'), { lng: pt[0], lat: pt[1] }); }
      return null;
    }));
    await Promise.all(jobs);
  }

  // ---------- viešoji dalis ----------
  // kind: 'parcel' | 'drawing' | 'admin'; meta: { name, props, lvl, parent, fileName }
  // prieš projektuotojo paketą – pasiūlymas nusibraižyti savus pjūvius žemėlapyje (jie pateks į ataskaitą ir ZIP)
  function open(type, feature, meta = {}) {
    if (type === 'design' && !meta.sections && !meta.noAsk && A.askSections && feature?.geometry?.type?.includes('Polygon')) {
      A.askSections(feature, sections => openNow(type, feature, { ...meta, sections, noAsk: true }));
      return;
    }
    return openNow(type, feature, meta);
  }
  function openNow(type, feature, meta = {}) {
    const name = meta.name || feature.properties?.name || 'Teritorija', no = docNo(feature);
    const w = openWindow(type, name, no); if (!w) return;
    // telefone: failai siunčiami sau, o paketą galima tęsti kompiuteryje (nuoroda į tą patį sklypą/plotą ir paketą)
    window.__pkgWin = window.__dlWin = w; w.addEventListener('pointerdown', () => { window.__dlWin = w; }, true);
    const H = window.ltHandoff, cUrl = H?.continueUrl({ type, props: meta.props || feature.properties || {}, feature, name });
    if (cUrl) {
      w.__ltContinue = async () => {
        const r = await H.sendLink(w, cUrl, `${TITLES[type]} – ${name}`);
        const pr = w.document.getElementById('contMsg'); if (pr) pr.textContent = r === 'shared' ? 'Nuoroda nusiųsta – atidaryk ją kompiuteryje.' : r === 'mail' ? 'Nuoroda nukopijuota ir atidarytas laiškas – nusiųsk jį sau.' : '';
      };
      if (H.isPhone()) w.document.querySelector('.tools')?.insertAdjacentHTML('beforeend', `<button id="contBtn" title="Nusiųsti sau nuorodą, kuri kompiuteryje atidarys šį sklypą ir paketą">Tęsti kompiuteryje</button><small id="contMsg" class="hint" style="flex-basis:100%"></small>`);
      w.document.getElementById('contBtn')?.addEventListener('click', () => w.__ltContinue());
    }
    // santraukos langeliai po antrašte
    const area = turf.area(feature), pl = adminPlace(feature);
    const fact = (k, v) => v ? `<div><span>${k}</span><b>${esc(v)}</b></div>` : '';
    w.document.getElementById('facts').innerHTML = fact('Plotas', fmtArea(area)) + fact('Savivaldybė', (meta.lvl === 'apskritys' ? '' : pl.sav?.properties.name || '').replace(' savivaldybė', ' sav.'))
      + fact(meta.lvl ? 'Lygmuo' : 'Seniūnija', meta.lvl ? { savivaldybes: 'Savivaldybė', seniunijos: 'Seniūnija', apskritys: 'Apskritis' }[meta.lvl] : (pl.sen?.properties.name || '').replace(' seniūnija', ' sen.'))
      + fact('Parengta', new Date().toLocaleDateString('lt-LT'));
    w.document.getElementById('facts').insertAdjacentHTML('afterend', howtoHtml(type));
    const run = type === 'design' ? design : type === 'nature' ? nature : overview;
    const zb = w.document.getElementById('zipBtn');
    (window.ltLazy ? ltLazy.need('model-export', 'plan2d') : Promise.resolve()).then(() => run(w, feature, { ...meta, name })).catch(e => { try { w.document.getElementById('m').insertAdjacentHTML('beforeend', `<p class="note">Klaida: ${esc(e.message)}</p>`); } catch {} })
      .then(() => { zb.disabled = false; zb.textContent = 'Atsisiųsti viską (ZIP)'; });
    w.document.querySelectorAll('[data-zf]').forEach(cb => cb.onchange = () => { try { localStorage.setItem('ltz-zip-fmt', JSON.stringify([...w.document.querySelectorAll('[data-zf]')].filter(x => x.checked).map(x => x.dataset.zf))); } catch {} });
    zb.onclick = () => bundle(w, type, feature, { ...meta, name, no }).catch(e => { w.document.getElementById('zipProg').textContent = 'Nepavyko: ' + (e.message || e); zb.disabled = false; });
  }

  const MTL = [['reljefas', '0.55 0.68 0.42'], ['aplinka', '0.72 0.76 0.66'], ['pastatai', '0.92 0.90 0.86'], ['keliai', '0.30 0.30 0.32'], ['takai', '0.78 0.70 0.55'],
    ['vanduo', '0.30 0.55 0.82'], ['gelezinkeliai', '0.40 0.32 0.28'], ['linijos', '0.45 0.15 0.75'], ['riba', '0.85 0.15 0.10'], ['stogai', '0.62 0.30 0.25'], ['perdangos', '0.70 0.70 0.70'], ['kita', '0.6 0.6 0.6']]
    .map(([n, c]) => `newmtl ${n}\r\nKd ${c}\r\nKa 0 0 0\r\nKs 0.05 0.05 0.05\r\nNs 10\r\nd 1\r\nillum 2\r\n`).join('\r\n');
  // kaip atsidaryti failus – rodoma ataskaitos lange ir įrašoma į SKAITYK.txt
  const HOWTO = [
    ['Revit', 'IFC, CSV', '1) Insert › Link IFC (padėtis „Auto – Origin to Origin“) – aplinka kaip fonas; arba File › Open › IFC – kiekvienas pastatas tampa atskiru objektu (galima paslėpti ar ištrinti), Revit pats išsaugo .ifc.RVT kopiją. 2) Plano vaizdui patogiausia įdėti paruoštą 2D planą: atidaryk L1 planą → Insert › Link CAD → 3D/…_Revit_planas.dxf, pažymėk „Current view only“, padėtis „Auto – Origin to Origin“ – planas sutaps su IFC modeliu. (IFC modelis plane nesimato, nes reljefas yra virš pjūvio aukščio: View Range → Top: Unlimited, Cut Plane: 100 m, Bottom ir View Depth: Unlimited.) 3) Redaguojamas reljefas: Massing & Site › Toposolid › Create from Import › Specify Points File → 3D/reljefo_taskai_Revit.csv. 4) LKS94 – reikšmės faile Revit_atskaitos_taskas.txt (Manage › Coordinates › Specify Coordinates at a Point).'],
    ['ArchiCAD', 'IFC', 'File › Open – failo tipą pasirink IFC; į esamą projektą – File › Interoperability › Merge.'],
    ['AutoCAD, Civil 3D', 'DXF', 'Atidaryk (OPEN) – vaizdas atsidaro ties plotu (jei ne – ZOOM › Extents). Plane įjungti: ploto riba, horizontalės su aukščiais, pastatai (užpildas, kontūras, aukštis), kelių ir takų užpildai su kraštais, vanduo, kaimyniniai sklypai. Išjungti (įsijunk pagal poreikį): 3D paviršiai RELJEFAS, RELJEFAS_APLINKA, KELIAI, TAKAI, VANDUO, kelių ašys, pastatų paskirtis. 3D vaizdui – įjunk 3D sluoksnius ir vaizdo stilių Shaded arba Realistic. Civil 3D paviršiui: Surface › Definition › Contours iš HORIZONTALES.'],
    ['Blender', 'OBJ', 'File › Import › Wavefront (.obj) („File › Open“ atidaro tik .blend). Ištrink pradinį kubą (X), paspausk Home – parodys visą modelį. Jei toli esanti dalis „nusikerpa“ – N › View › Clip End: 10000 m. Modelis ties pradžia (ploto centras, žemiausias reljefas ≈ 0), 1 vnt. = 1 m; objektai: reljefas_sklypas, reljefas_aplinka, pastatai, keliai, takai, vanduo, sklypai.'],
    ['QGIS, ArcGIS', 'GeoJSON, CSV', 'Kontūrą (kontūras.geojson) tiesiog nutempk į žemėlapio langą; kampų taškai – kampai_LKS94.csv (LKS94, EPSG:3346).'],
    ['Google Earth', 'KML', 'Failas → Atidaryti → kontūras.kml.']
  ];
  const howtoHtml = type => `<details class="howto noprint"${type === 'design' ? ' open' : ''}><summary>Kaip atsidaryti failus</summary><table>${HOWTO.filter(h => type === 'design' || !/IFC|DXF|OBJ/.test(h[1])).map(([pr, f, t]) => `<tr><th>${pr}<br><small>${f}</small></th><td>${t}</td></tr>`).join('')}</table></details>`;
  const SHEET_VIEWS = [['situacija', 'Situacija', 'sklypas, kaimynai, pastatai, gatvės, pagrindinės horizontalės'], ['apribojimai', 'Apribojimai', 'apsaugos zonos, potvyniai, saugomos teritorijos, paveldas'],
    ['reglamentai', 'Reglamentai', 'planų funkcinės zonos su aukščiu, tankiu, intensyvumu'], ['reljefas', 'Reljefas', 'horizontalės, nuolydžiai, pjūvių linijos'], ['topo', 'Topo planas (LiDAR)', 'aukščių žymos, horizontalės, medžiai ir pastatai su aukščiais – tik LiDAR aprėptyje'], ['visi', 'Visi sluoksniai (CAD)', 'vienas DXF su visais sluoksniais']];
  const sheetPrefs = () => { try { const v = JSON.parse(localStorage.getItem('ltz-2d-sheets') || 'null'); if (v?.views) return v; } catch {} return { size: 'A3', views: ['situacija', 'apribojimai', 'reglamentai', 'reljefas'] }; };
  const sheetList = () => { const v = sheetPrefs(); return v.views.map(view => ({ size: v.size, view })); };
  const ZIPFMT = [['plan', '2D lapai (DXF + PDF)'], ['sec', 'Pjūviai (DXF)'], ['ifc', 'IFC'], ['dxf', '3D DXF'], ['dxfrevit', 'DXF Revit planui'], ['pts', 'Reljefo taškai (CSV)'], ['obj', 'OBJ (Blender)'], ['glb', 'GLB'], ['xml', 'LandXML']];
  const zipFmt = () => { try { const v = JSON.parse(localStorage.getItem('ltz-zip-fmt') || 'null'); if (Array.isArray(v)) return v; } catch {} return ZIPFMT.map(x => x[0]); };
  // ---------- visas paketas vienu ZIP failu ----------
  let fflateP = null;
  const loadZip = () => fflateP ||= new Promise((res, rej) => { if (window.fflate) return res(window.fflate); const sc = document.createElement('script'); sc.src = 'vendor/fflate.min.js'; sc.onload = () => res(window.fflate); sc.onerror = () => { fflateP = null; rej(new Error('nepavyko įkelti ZIP modulio')); }; document.head.append(sc); });
  const safe = s => String(s || 'teritorija').normalize('NFC').replace(/[^\p{L}\p{N} _-]/gu, '').trim().replace(/\s+/g, '_').slice(0, 60) || 'teritorija';
  function kmlOf(poly, name) {
    const polys = poly.geometry.type === 'Polygon' ? [poly.geometry.coordinates] : poly.geometry.coordinates;
    const c = r => r.map(([x, y]) => `${+x.toFixed(7)},${+y.toFixed(7)},0`).join(' ');
    const pg = rings => `<Polygon><outerBoundaryIs><LinearRing><coordinates>${c(rings[0])}</coordinates></LinearRing></outerBoundaryIs>${rings.slice(1).map(r => `<innerBoundaryIs><LinearRing><coordinates>${c(r)}</coordinates></LinearRing></innerBoundaryIs>`).join('')}</Polygon>`;
    return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${esc(name)}</name><Style id="s"><LineStyle><color>ff1b42d1</color><width>2.5</width></LineStyle><PolyStyle><color>401b42d1</color></PolyStyle></Style>
<Placemark><name>${esc(name)}</name><styleUrl>#s</styleUrl>${polys.length > 1 ? `<MultiGeometry>${polys.map(pg).join('')}</MultiGeometry>` : pg(polys[0])}</Placemark></Document></kml>`;
  }
  function cornersCsv(poly) {
    const polys = poly.geometry.type === 'Polygon' ? [poly.geometry.coordinates] : poly.geometry.coordinates;
    const lines = ['dalis;kontūras;taškas;X_šiaurė_LKS94;Y_rytai_LKS94;platuma_WGS84;ilguma_WGS84;iki_kito_m'];
    polys.forEach((rings, pi) => rings.forEach((r, ri) => r.slice(0, -1).forEach(([lo, la], i) => {
      const [E, N] = toLKS94(lo, la), nx = r[(i + 1) % (r.length - 1)];
      lines.push([pi + 1, ri ? 'skylė ' + ri : 'išorinis', i + 1, N.toFixed(2), E.toFixed(2), la.toFixed(7), lo.toFixed(7), turf.distance([lo, la], nx, { units: 'meters' }).toFixed(2)].join(';').replace(/\./g, ','));
    })));
    return '\ufeff' + lines.join('\r\n');
  }
  function readme(type, meta, files, area) {
    const d = new Date().toLocaleDateString('lt-LT');
    const desc = {
      'ataskaita.html': 'Ataskaita. Atsidaryk naršyklėje; PDF – „Spausdinti → Išsaugoti kaip PDF“ (A4, paraštės „Numatytosios“).',
      'ataskaita.pdf': 'Ataskaita PDF formatu.',
      'kontūras.geojson': 'Ploto kontūras, WGS84 (EPSG:4326) – QGIS, ArcGIS ir kt.',
      'kontūras.kml': 'Ploto kontūras Google Earth programai.',
      'kampai_LKS94.csv': 'Kontūro taškai: LKS94 (EPSG:3346) X ir Y, WGS84, atstumai iki kito taško. Atsidaro Excel.',
      'ifc': 'IFC4 modelis (Revit, ArchiCAD): reljefas su aplinka, horizontalės, ploto riba, pastatai su savybėmis, keliai, vanduo, kaimyniniai sklypai. Vieta – LKS94 per IfcMapConversion, aukščiai LAS07.',
      'dxf': 'DXF (AutoCAD, Civil 3D): sluoksniai RELJEFAS (išjungtas), HORIZONTALES, SKLYPO_RIBA, PASTATAI, PASTATU_KONTURAI, KELIAI, KELIU_ASYS, TAKAI, VANDUO, SKLYPAI ir kt. Koordinatės LKS94, aukščiai LAS07.',
      'reljefo_taskai_Revit.csv': 'Reljefo taškai Revit programai (X,Y,Z metrais nuo modelio pradžios – kaip IFC). Revit: Massing & Site › Toposolid › Create from Import › Specify Points File → tikras, redaguojamas reljefas.',
      'reljefo_taskai_LKS94.csv': 'Tie patys reljefo taškai LKS94 koordinatėmis (X rytai, Y šiaurė, Z LAS07) – Civil 3D, QGIS ir kt.',
      'dxf_revit': 'Tas pats DXF planas, bet koordinatės nuo to paties taško kaip IFC – Revit plano vaizdui: Insert › Link CAD › Current view only, „Auto – Origin to Origin“.',
      'mtl': 'Spalvos (medžiagos) OBJ modeliui – laikyk šalia .obj, Blender jas įsikelia pats.',
      'glb': 'Visas 3D modelis su spalvomis vienu failu (glTF) – atsidaro dukart spustelėjus Windows „3D peržiūros“ programoje, naršyklėje (gltf-viewer), SketchUp, Unreal, Twinmotion.',
      'pjuviai': 'Reljefo pjūviai (DXF, tikras mastelis 1:1): automatiniai A–A′, B–B′ ir savi, nubrėžti ataskaitoje; žemės linija, pastatai, ploto ribos, atstumų ir aukščių eilutės.',
      'plan': '2D situacijos planas AutoCAD programai (DXF, LKS94 tikromis koordinatėmis): sklypo riba su ribos taškų koordinatėmis ir kraštinių ilgiais, kaimyniniai sklypai su kadastro numeriais, pastatai su aukščiais, gatvės su pavadinimais, horizontalės, apsaugos zonos, tinklai, medžiai, galima statybos zona; nuolydžių ir triukšmo sluoksniai išjungti. Su A3 rėmeliu, spaudu, koordinačių tinkleliu ir legenda.',
      'xml': 'Reljefo paviršius LandXML 1.2 (TIN, LKS94, LAS07) – Civil 3D: Insert › LandXML; taip pat 12d, Trimble Business Center.',
      'Revit_atskaitos_taskas.txt': 'Kur Revit modelio pradžia yra LKS94 ir LAS07 sistemoje.',
      'obj': 'OBJ (Blender ir kt.): reljefas, pastatai, keliai, vanduo atskirais objektais; ribos ir sklypai – linijomis. Vietinės koordinatės metrais, aukščiai tikri.'
    };
    const SHD = { situacijos_planas: 'Situacijos planas: sklypas su ribos taškais ir kraštinėmis, kaimyniniai sklypai, pastatai, gatvės, pagrindinės horizontalės, medžiai, tinklai.',
      apribojimu_planas: 'Apribojimų planas: apsaugos zonos (SŽNS), tinklai, pakrantės juostos, potvyniai, saugomos ir Natura 2000 teritorijos, paveldas, galima statybos zona.',
      reglamentu_planas: 'Reglamentų planas: galiojančių planų funkcinės zonos (aukštis, tankis, intensyvumas), galima statybos zona.',
      reljefo_planas: 'Reljefo planas: visos horizontalės su aukščiais, nuolydžiai sklype, pjūvių linijos.' };
    const shLine = f => { const m = f.match(/_(A[1-4])_([a-z_]+?)(_planas)?\.(dxf|pdf)$/); if (!m) return null; const key = m[2] + (m[3] || ''); const d = SHD[key] || (key === '2D_planas' ? desc.plan : '');
      return d ? `${d} Lapas ${m[1]}. ${m[4] === 'pdf' ? 'PDF – spausdinti 100 % dydžiu (ne „pritaikyti lapui“), tada mastelis tikslus.' : 'DXF – AutoCAD, LKS94 tikromis koordinatėmis, rėmelis ir legenda modelio erdvėje.'}` : null; };
    const line = f => { const sl = shLine(f); if (sl) return `  ${f}\n      ${sl}`; const ext = /_pjuviai\.dxf$/.test(f) ? 'pjuviai' : /_2D_planas\.dxf$/.test(f) ? 'plan' : /_Revit_planas\.dxf$/.test(f) ? 'dxf_revit' : f.split('.').pop(); return `  ${f}\n      ${desc[f.split('/').pop()] || desc[ext] || ''}`; };
    return `LIETUVOS ŽEMĖLAPIS · ${TITLES[type].toUpperCase()}
${meta.name}
Ataskaitos Nr. ${meta.no} · parengta ${d} · lt-zemelapis.lt
Plotas: ${fmtArea(area)}

FAILAI
${files.map(line).join('\n')}

KAIP ATSIDARYTI
${HOWTO.filter(h => type === 'design' || !/IFC|DXF|OBJ/.test(h[1])).map(([pr, f, t]) => `  ${pr} (${f})\n      ${t}`).join('\n')}

KOORDINAČIŲ IR AUKŠČIŲ SISTEMOS
  Plokštuminės koordinatės – LKS94 (EPSG:3346), X – šiaurė, Y – rytai.
  Aukščiai – Lietuvos aukščių sistema LAS07.
  Geografinės koordinatės – WGS84 (EPSG:4326).

TIKSLUMAS
${window.ltLidarDem?.(meta.poly || {}) ? '  Reljefas ir pastatų aukščiai – LiDAR matavimas (NŽT Lidar_DR_LT, ' + (window.ltLidarYear || '') + ' m., reljefo tinklelis 1–2 m); paklaida ~0,1–0,3 m.\n  Šaltinis: ' + (window.ltLidarAttr || '') : '  Reljefas – atviras aukščių modelis (žingsnis ~5 m); pastatų aukščiai – ES DBSM, OSM arba įvertis pagal paskirtį.'}
${meta.detNote ? '  ' + meta.detNote[0].toUpperCase() + meta.detNote.slice(1) + '.\n' : '  Pastatai – automatinis supaprastintas modelis: išorinės sienos, perdangos kiekviename aukšte (aukštų skaičius – įvertis, ~3 m aukštui), stogas (šlaitinis – kur stogo tipas žinomas iš LiDAR).\n'}  Duomenys tinka ankstyvai projekto stadijai ir galimybių studijai. Jie nepakeičia geodezinės nuotraukos,
  inžinerinių tyrinėjimų ir oficialių registrų išrašų.

ŠALTINIAI IR LICENCIJOS
  © Registrų centras – sklypai, ribos, adresai (CC BY 4.0).
  Nacionalinė žemės tarnyba – GRPK pastatai ir tinklai; LiDAR – © Nacionalinė žemės tarnyba (CC BY 4.0).
  EK Jungtinis tyrimų centras – DBSM R2025 pastatų aukščiai (CC BY 4.0).
  Teritorijų planavimo dokumentų registras (planuojustatau.lt) – planai ir reglamentai (vieši duomenys).
  Valstybinė saugomų teritorijų tarnyba; Kultūros vertybių registras (KPD); Aplinkos apsaugos agentūra;
  Nacionalinis visuomenės sveikatos centras (triukšmas); Lietuvos geologijos tarnyba – pagal teikėjų sąlygas.
  Valstybės duomenų agentūra – statistika (CC BY 4.0).
  © OpenStreetMap bendraautoriai (ODbL); plytelės – OpenFreeMap, © OpenMapTiles.
  Aukščiai visai Lietuvai – Mapzen / AWS Terrain Tiles. CORINE – Copernicus, EEA.
  Ortofoto ataskaitos schemose – ORT10LT © Nacionalinė žemės tarnyba (CC BY 4.0); atsarginis – Powered by Esri.
  Pilnas sąrašas – https://lt-zemelapis.lt → Apie → Šaltiniai ir licencijos.
`;
  }
  async function bundle(w, type, poly, meta) {
    const zb = w.document.getElementById('zipBtn'), pr = w.document.getElementById('zipProg');
    zb.disabled = true; pr.textContent = 'Ruošiamas ZIP…';
    const { zipSync, strToU8 } = await loadZip();
    const base = safe(meta.name), files = {}, list = [];
    const add = (path, data) => { files[path] = [typeof data === 'string' ? strToU8(data) : data instanceof ArrayBuffer ? new Uint8Array(data) : data, { level: /\.(png|jpe?g|zip)$/.test(path) ? 0 : 6 }]; list.push(path); };
    // ataskaita – šio lango kopija be mygtukų
    const doc = w.document.documentElement.cloneNode(true);
    doc.querySelectorAll('.tools,.files,.backbar,script,iframe').forEach(e => e.remove());
    add('ataskaita.html', '<!doctype html>\n' + doc.outerHTML);
    add('kontūras/kontūras.geojson', JSON.stringify({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { pavadinimas: meta.name, ataskaita: meta.no, plotas_m2: Math.round(turf.area(poly)) }, geometry: poly.geometry }] }));
    add('kontūras/kontūras.kml', kmlOf(poly, meta.name));
    add('kontūras/kampai_LKS94.csv', cornersCsv(poly));
    if (type === 'design' && A.exportFile) {
      pr.textContent = 'Ruošiami reljefo taškai…';
      const wantPts = !!w.document.querySelector('[data-zf="pts"]')?.checked || !w.document.querySelector('[data-zf]');
      const margin = +(w.document.getElementById('ctxM')?.value ?? 100);
      const P = wantPts ? await A.exportFile('pts', { ...poly, properties: { ...(poly.properties || {}), name: meta.fileName || meta.name } }, pr, { collect: true, margin }) : null;
      if (P?.content) {
        add('3D/reljefo_taskai_Revit.csv', P.content.revit); add('3D/reljefo_taskai_LKS94.csv', P.content.lks);
        add('3D/Revit_atskaitos_taskas.txt', `Revit modelio (IFC ir reljefo_taskai_Revit.csv) pradžios taškas 0,0,0 atitinka:\r\nLKS94 X (rytai) = ${P.content.origin.E.toFixed(0)} m\r\nLKS94 Y (šiaurė) = ${P.content.origin.N.toFixed(0)} m\r\nAukštis LAS07 = ${P.content.origin.H} m\r\n\r\nRevit: Manage › Coordinates › Specify Coordinates at a Point – įvesk šias reikšmes projekto pradžios taške, kad bendros koordinatės sutaptų su LKS94.\r\n`);
      }
      let detNote = '';
      const want = new Set([...w.document.querySelectorAll('[data-zf]')].filter(x => x.checked).map(x => x.dataset.zf));
      if ((want.has('sec') || !w.document.querySelector('[data-zf]')) && w.__secDxf) try { add('2D/' + safe(meta.name) + '_pjuviai.dxf', w.__secDxf()); } catch (e) { console.warn('pjūviai DXF', e); }
      for (const [k, o] of [['plan', {}], ['ifc', {}], ['dxf', {}], ['dxf', { revit: true }], ['obj', {}], ['glb', {}], ['xml', {}]]) {
        if (!want.has(o.revit ? 'dxfrevit' : k)) continue;
        pr.textContent = o.revit ? 'Kuriamas DXF planas Revit programai…' : k === 'plan' ? 'Kuriamas 2D planas…' : `Kuriamas ${k.toUpperCase()}…`;
        const r = await A.exportFile(k, { ...poly, properties: { ...(poly.properties || {}), name: meta.fileName || meta.name } }, pr, { collect: true, margin, detail: w.document.getElementById('bldDet')?.checked ?? true, sections: w.__secLines?.(), ...(k === 'plan' ? { sheets: sheetList().length ? sheetList() : [{ size: 'A3', view: 'visi' }] } : {}), ...o });
        if (r?.detailNote) detNote = r.detailNote;
        if (!r) continue;
        if (r.files) { for (const x of r.files) add('2D/' + x.name, x.content); continue; }
        add(`${k === 'plan' ? '2D' : '3D'}/${r.name}`, typeof r.content === 'string' ? r.content : r.content instanceof Blob ? new Uint8Array(await r.content.arrayBuffer()) : r.content);
        // spalvos Blender ir kitoms programoms
        if (k === 'obj') add(`3D/${r.name.replace(/\.obj$/, '.mtl')}`, MTL);
      }
    }
    add('SKAITYK.txt', readme(type, { ...meta, poly, detNote: typeof detNote === 'string' ? detNote : '' }, list.slice(), turf.area(poly)));
    pr.textContent = 'Glaudinama…';
    const z = zipSync(files);
    const url = URL.createObjectURL(new Blob([z], { type: 'application/zip' }));
    const a = Object.assign(w.document.createElement('a'), { href: url, download: `LTZ_${base}_${meta.no.slice(4)}.zip` });
    w.document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    pr.textContent = `Atsisiųsta: ${list.length} failai, ${fmt(z.length / 1048576, 1)} MB.`; zb.disabled = false;
  }
  // mygtukai kortelėje: kokie paketai tinka šiam objektui
  // projektuotojo paketas – sklypams ir nedidelėms teritorijoms; didelis nubraižytas plotas gauna teritorijos apžvalgą
  const DESIGN_MAX = 1e6; // m² (100 ha)
  function buttons(kind, attr = 'data-pkg', { area } = {}) {
    const big = kind === 'drawing' && area > DESIGN_MAX;
    const list = kind === 'admin' || big ? [['overview', 'Teritorijos apžvalga'], ['nature', 'Gamtos ir žemės paketas']] : [['design', 'Projektuotojo paketas'], ['nature', 'Gamtos ir žemės paketas']];
    return `<div class="pkg-row"><span class="pkg-lbl">Informacinis paketas <span class="beta">beta</span></span>${list.map(([k, l]) => `<button ${attr}="${k}">${l}</button>`).join('')}
      ${big ? '<span class="pkg-lbl">Projektuotojo paketas – sklypams ir teritorijoms iki 100 ha. Sumažink plotą, jei jo reikia.</span>'
        : kind !== 'admin' ? '<span class="pkg-lbl">Netrukus – išsamesnė versija su tiksliu LiDAR reljefu, pastatų stogais ir reglamentais.</span>' : ''}</div>`;
  }
  return { open, buttons, TITLES };
};
