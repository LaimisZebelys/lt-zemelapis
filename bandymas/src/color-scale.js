// Spalvų skalės: paletės, tolydus gradientas arba klasės, tiesinė / šaknies / logaritminė skalė, kontrastas,
// išskirčių nukirpimas, dvipusė skalė su centru, legenda su histograma ir tempiamomis klasių ribomis,
// redaktoriaus skydelis, spalvų aklumo peržiūra ir PNG eksportas.
// Naudoja statistika (app.js) ir rinkimai (elections.js).
(function () {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // ---------- paletės (nuo mažų reikšmių į dideles) ----------
  const PAL = {
    indigo:  { n: 'Indigo',            c: ['#eef0ff', '#b9c0fb', '#7c87f2', '#3c48e0', '#141c8f'] },
    ylgnbu:  { n: 'Geltona–mėlyna',    c: ['#ffffd9', '#c7e9b4', '#41b6c4', '#225ea8', '#081d58'] },
    ylorrd:  { n: 'Geltona–raudona',   c: ['#ffffcc', '#fed976', '#fd8d3c', '#e31a1c', '#800026'] },
    oranges: { n: 'Oranžinė',          c: ['#fff5eb', '#fdbe85', '#fd8d3c', '#d94701', '#7f2704'] },
    greens:  { n: 'Žalia',             c: ['#f7fcf5', '#c7e9c0', '#74c476', '#238b45', '#00441b'] },
    teal:    { n: 'Žalsvai mėlyna',    c: ['#e4f1e1', '#9ccdc1', '#63a6a0', '#337f7f', '#0d585f'] },
    purples: { n: 'Violetinė',         c: ['#fcfbfd', '#dadaeb', '#9e9ac8', '#6a51a3', '#3f007d'] },
    pubu:    { n: 'Šviesiai mėlyna',   c: ['#f1eef6', '#bdc9e1', '#74a9cf', '#2b8cbe', '#045a8d'] },
    sunset:  { n: 'Saulėlydis',        c: ['#f3e79b', '#f8a07e', '#eb7f86', '#ce6693', '#5c53a5'] },
    magma:   { n: 'Magma',             c: ['#fcfdbf', '#fe9f6d', '#de4968', '#8c2981', '#3b0f70', '#000004'] },
    viridis: { n: 'Viridis',           c: ['#fde725', '#5ec962', '#21918c', '#3b528b', '#440154'] },
    greys:   { n: 'Pilka',             c: ['#f7f7f7', '#cccccc', '#969696', '#525252', '#141414'] },
    // dvipusės
    redblue: { n: 'Raudona–mėlyna',    c: ['#b2182b', '#ef8a62', '#f4f1ec', '#8c96f0', '#2b37c9'], div: 1 },
    rdbu:    { n: 'Raudona–žydra',     c: ['#b2182b', '#ef8a62', '#f7f7f7', '#67a9cf', '#2166ac'], div: 1 },
    rdylgn:  { n: 'Raudona–žalia',     c: ['#d73027', '#fc8d59', '#ffffbf', '#91cf60', '#1a9850'], div: 1 },
    puor:    { n: 'Oranžinė–violetinė', c: ['#b35806', '#f1a340', '#f7f7f7', '#998ec3', '#542788'], div: 1 },
    brbg:    { n: 'Ruda–žalsva',       c: ['#8c510a', '#d8b365', '#f5f5f5', '#5ab4ac', '#01665e'], div: 1 },
    piyg:    { n: 'Rožinė–žalia',      c: ['#c51b7d', '#e9a3c9', '#f7f7f7', '#a1d76a', '#4d9221'], div: 1 },
    spectral:{ n: 'Spektras',          c: ['#d53e4f', '#fc8d59', '#ffffbf', '#99d594', '#3288bd'], div: 1 }
  };

  // ---------- spalvų maišymas OKLab erdvėje (tolygesni perėjimai nei RGB) ----------
  const hex2rgb = h => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map(x => x + x).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255); };
  const lin = c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  const gam = c => c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
  function toLab(hex) {
    const [r, g, b] = hex2rgb(hex).map(lin);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
  }
  function fromLab([L, a, b]) {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
    const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
    return '#' + rgb.map(c => Math.round(clamp(gam(clamp(c, 0, 1)), 0, 1) * 255).toString(16).padStart(2, '0')).join('');
  }
  const mix = (a, b, t) => { const A = toLab(a), B = toLab(b); return fromLab(A.map((v, i) => v + (B[i] - v) * t)); };
  function ramp(stops) { // t ∈ [0,1] → spalva
    const labs = stops.map(toLab), n = labs.length - 1;
    return t => { t = clamp(t, 0, 1) * n; const i = Math.min(n - 1, Math.floor(t)), f = t - i; return fromLab(labs[i].map((v, k) => v + (labs[i + 1][k] - v) * f)); };
  }
  // šviesi → partijos spalva → tamsesnė partijos spalva
  const partyStops = base => ['#f4f2ee', mix('#f4f2ee', base, 0.45), base, mix(base, '#111111', 0.35)];

  function stopsFor(s, kind, opts = {}) {
    let c;
    if (s.pal === 'custom' && s.custom?.length >= 2) c = s.custom.filter(Boolean);
    else if (s.pal === 'party' && opts.baseColor) c = partyStops(opts.baseColor);
    else c = (PAL[s.pal] || PAL[kind === 'div' ? 'redblue' : 'indigo']).c;
    return s.rev ? [...c].reverse() : c;
  }

  // ---------- numatytieji nustatymai pagal duomenis ----------
  // Dideliems skirtumams (pvz. gyventojų skaičius: Vilnius prieš Neringą) – logaritminė skalė, kad matytųsi ir mažieji,
  // o kraštutinės reikšmės liktų skalės galuose.
  function defaults(vals, kind, opts = {}) {
    const s = { pal: opts.pal || (kind === 'div' ? 'redblue' : 'indigo'), rev: false, custom: null, mode: 'cont', method: 'quantile', n: kind === 'div' ? 2 : 5,
      breaks: [], tf: 'lin', gamma: 0, clip: 0, min: null, max: null, center: 'zero', centerVal: 0, sym: false, opacity: opts.opacity ?? 0.72 };
    if (kind !== 'div' && vals.length > 2 && vals[0] >= 0) {
      const med = vals[Math.floor(vals.length / 2)], mx = vals[vals.length - 1];
      const r = med > 0 ? mx / med : Infinity;
      if (r > 6 && (vals[0] > 0 || vals.filter(v => v > 0).length > vals.length * 0.8)) s.tf = 'log';
      else if (r > 2.5) s.tf = 'sqrt';
    }
    return s;
  }

  // ---------- natūralios ribos (Jenks) ----------
  function jenks(data, k) {
    const n = data.length; if (n <= k) return [...new Set(data)].slice(1);
    // dideliems rinkiniams – imtis (rūšiuota), kad skaičiavimas truktų milisekundes
    const d = n > 1200 ? Array.from({ length: 1200 }, (_, i) => data[Math.floor(i * (n - 1) / 1199)]) : data;
    const N = d.length, L = Array.from({ length: N + 1 }, () => new Array(k + 1).fill(0)), V = Array.from({ length: N + 1 }, () => new Array(k + 1).fill(Infinity));
    for (let j = 1; j <= k; j++) { L[1][j] = 1; V[1][j] = 0; }
    for (let l = 2; l <= N; l++) {
      let s1 = 0, s2 = 0, w = 0, v = 0;
      for (let m = 1; m <= l; m++) {
        const i3 = l - m + 1, val = d[i3 - 1]; s2 += val * val; s1 += val; w++; v = s2 - s1 * s1 / w;
        const i4 = i3 - 1;
        if (i4) for (let j = 2; j <= k; j++) if (V[l][j] >= v + V[i4][j - 1]) { L[l][j] = i3; V[l][j] = v + V[i4][j - 1]; }
      }
      L[l][1] = 1; V[l][1] = v;
    }
    const br = []; let kk = N;
    for (let j = k; j >= 2; j--) { const id = L[kk][j] - 1; br.unshift(d[id]); kk = id; }
    return br;
  }

  // ---------- skalės sudarymas ----------
  // vals – surūšiuotos skaitinės reikšmės; grąžina colorOf, pos (0–1 legendos ašyje), klases ir kt.
  function build(vals, s, kind, opts = {}) {
    const n = vals.length;
    const pct = p => vals[clamp(Math.round(p / 100 * (n - 1)), 0, n - 1)];
    let lo = s.min != null && s.min !== '' ? +s.min : (s.clip ? pct(s.clip) : vals[0]);
    let hi = s.max != null && s.max !== '' ? +s.max : (s.clip ? pct(100 - s.clip) : vals[n - 1]);
    if (!(hi > lo)) hi = lo + (Math.abs(lo) || 1) * 1e-6;
    const stops = stopsFor(s, kind, opts), pal = ramp(stops);
    const g = 2 ** (-(s.gamma || 0) / 50); // kontrastas: >0 – daugiau tamsių atspalvių, <0 – daugiau šviesių
    const div = kind === 'div';
    let c = 0;
    if (div) {
      c = s.center === 'median' ? pct(50) : s.center === 'mean' ? vals.reduce((a, b) => a + b, 0) / n
        : s.center === 'lt' && opts.lt != null ? opts.lt : s.center === 'custom' ? (+s.centerVal || 0) : 0;
      if (lo >= c) lo = c - (hi - c) * 0.001; if (hi <= c) hi = c + (c - lo) * 0.001;
    }
    // transformacija
    let tf = s.tf;
    if (!div && tf === 'log' && lo < 0) tf = 'sqrt';
    let off = 0;
    if (!div && tf === 'log' && lo <= 0) { const p = vals.find(v => v > 0); off = (p || 1) / 2; lo = Math.max(lo, 0); }
    const F = tf === 'log' ? (div ? x => Math.log10(1 + x) : x => Math.log10(x + off)) : tf === 'sqrt' ? x => Math.sign(x) * Math.sqrt(Math.abs(x)) : x => x;
    const Fi = tf === 'log' ? (div ? y => 10 ** y - 1 : y => 10 ** y - off) : tf === 'sqrt' ? y => Math.sign(y) * y * y : y => y;
    let pos, inv;
    if (!div) {
      const a = F(lo), b = F(hi);
      pos = v => clamp((F(v) - a) / (b - a), 0, 1);
      inv = u => Fi(a + u * (b - a));
    } else {
      // dvipusė: neigiama pusė – [0; 0,5], teigiama – [0,5; 1]; kiekviena pusė ištempiama atskirai (abu kraštutinumai sodrūs),
      // arba – vienoda skalė abiem pusėms
      let dn = c - lo, dp = hi - c; if (s.sym) dn = dp = Math.max(dn, dp);
      const sc = tf === 'log' ? Math.max(dn, dp) / 50 || 1 : 1; // log1p mastelis
      const Fd = d => F(d / sc), Fdi = y => Fi(y) * sc;
      const An = Fd(dn) || 1, Ap = Fd(dp) || 1;
      pos = v => v < c ? 0.5 - 0.5 * clamp(Fd(c - v) / An, 0, 1) : 0.5 + 0.5 * clamp(Fd(v - c) / Ap, 0, 1);
      inv = u => u < 0.5 ? c - Fdi((0.5 - u) * 2 * An) : c + Fdi((u - 0.5) * 2 * Ap);
      if (s.sym) { lo = Math.min(lo, c - dn); hi = Math.max(hi, c + dp); }
    }
    const gAdj = u => div ? (u < 0.5 ? 0.5 - 0.5 * ((0.5 - u) * 2) ** g : 0.5 + 0.5 * ((u - 0.5) * 2) ** g) : u ** g;
    const contColor = v => pal(gAdj(pos(v)));

    const sc = { kind, mode: s.mode, lo, hi, c, tf, pos, inv, stops, pal, gAdj, clipped: [vals[0] < lo, vals[n - 1] > hi], n, vals };
    if (s.mode !== 'class') {
      sc.colorOf = contColor;
      sc.gradient = (k = 24) => Array.from({ length: k + 1 }, (_, i) => pal(gAdj(i / k))).map((col, i) => `${col} ${(i / k * 100).toFixed(1)}%`).join(',');
      return sc;
    }
    // ---------- klasės ----------
    const inside = vals.filter(v => v >= lo && v <= hi);
    const k = clamp(Math.round(s.n) || 5, 1, 9);
    const brk = (arr, kk, a, b) => {
      if (!arr.length || kk < 2) return [];
      if (s.method === 'equal') { const A = F(a), B = F(b); return Array.from({ length: kk - 1 }, (_, i) => Fi(A + (i + 1) * (B - A) / kk)); }
      if (s.method === 'jenks') return jenks(arr, kk);
      const q = p => arr[clamp(Math.floor(p * arr.length), 0, arr.length - 1)];
      return Array.from({ length: kk - 1 }, (_, i) => q((i + 1) / kk));
    };
    let breaks;
    if (s.method === 'custom' && s.breaks?.length) breaks = s.breaks.map(Number).filter(Number.isFinite);
    else if (div) {
      const neg = inside.filter(v => v < c), posv = inside.filter(v => v >= c);
      // dvipusei: k klasių kiekvienai pusei; „lygūs intervalai“ – atstumais nuo centro
      const side = (arr, a, b) => s.method === 'equal' ? Array.from({ length: k - 1 }, (_, i) => a + (i + 1) * (b - a) / k) : brk(arr, k, a, b);
      breaks = [...side(neg, lo, c), c, ...side(posv, c, hi)];
    } else breaks = brk(inside, k, lo, hi);
    breaks = [...new Set(breaks)].sort((a, b) => a - b).filter(b => b > vals[0] && b <= vals[n - 1]);
    // klasių spalvos: vienpusei – tolygiai per paletę; dvipusei – tolygiai kiekvienoje pusėje (klasė per centrą – neutrali)
    const edges = [-Infinity, ...breaks, Infinity];
    const cls = edges.slice(0, -1).map((a, i) => ({ a, b: edges[i + 1] }));
    if (!div) cls.forEach((q, i) => q.color = pal(gAdj(cls.length > 1 ? i / (cls.length - 1) : 0.6)));
    else {
      const negC = cls.filter(q => q.b <= c), posC = cls.filter(q => q.a >= c);
      negC.forEach((q, i) => q.color = pal(gAdj(0.5 * i / negC.length)));
      posC.forEach((q, i) => q.color = pal(gAdj(0.5 + 0.5 * (i + 1) / posC.length)));
      cls.forEach(q => { if (!q.color) q.color = pal(0.5); });
    }
    for (const q of cls) { const m = vals.filter(v => v >= q.a && v < q.b); q.n = m.length; q.min = m[0]; q.max = m[m.length - 1]; }
    sc.breaks = breaks; sc.classes = cls;
    sc.colorOf = v => { for (const q of cls) if (v < q.b) return q.color; return cls[cls.length - 1].color; };
    sc.gradient = () => cls.map(q => { const a = (q.a === -Infinity ? 0 : pos(q.a)) * 100, b = (q.b === Infinity ? 1 : pos(q.b)) * 100; return `${q.color} ${a.toFixed(2)}%,${q.color} ${b.toFixed(2)}%`; }).join(',');
    return sc;
  }

  // ---------- gražios ašies žymos ----------
  function niceStep(span, k) { const raw = span / k, p = 10 ** Math.floor(Math.log10(raw)), m = raw / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; }
  function ticks(sc) {
    let t = [];
    if (sc.tf === 'log' && sc.kind !== 'div') {
      const lo = Math.max(sc.lo, 1e-9);
      for (let e = Math.floor(Math.log10(lo)); e <= Math.ceil(Math.log10(sc.hi)); e++) for (const m of [1, 2, 5]) t.push(m * 10 ** e);
    } else if (sc.kind === 'div') {
      const st = niceStep(Math.max(sc.c - sc.lo, sc.hi - sc.c), 2);
      for (let v = sc.c - st * 6; v <= sc.c + st * 6; v += st) t.push(+v.toPrecision(12));
    } else {
      const st = niceStep(sc.hi - sc.lo, 4);
      for (let v = Math.ceil(sc.lo / st) * st; v <= sc.hi; v += st) t.push(+v.toPrecision(12));
    }
    t = t.filter(v => v > sc.lo && v < sc.hi);
    const out = []; // ne arčiau kaip 17 % ašies vienas nuo kito ir nuo galų
    const keep = [0, 1, ...(sc.kind === 'div' ? [sc.pos(sc.c)] : [])];
    for (const v of t) { const u = sc.pos(v); if ([...keep, ...out.map(o => o.u)].every(x => Math.abs(x - u) > 0.22)) out.push({ v, u }); }
    return out;
  }

  // ---------- legenda ----------
  // o: { fmt(v), unit, items: [{v, name}], onBreaks(newBreaks), onEdit() }
  function legend(el, sc, o) {
    const f = o.fmt;
    const W = 1000;
    const tk = ticks(sc);
    const hasC = sc.kind === 'div';
    const endLab = (v, i) => (sc.clipped[i] ? (i ? '≥ ' : '≤ ') : '') + f(v);
    let marks = '';
    if (sc.mode === 'class') marks = sc.breaks.map((b, i) => `<span class="cs-brk" data-i="${i}" style="left:${(sc.pos(b) * 100).toFixed(2)}%" title="Tempk ribą: ${esc(f(b))}"><em>${esc(f(b))}</em></span>`).join('');
    else marks = tk.map(t => `<span class="cs-tick" style="left:${(t.u * 100).toFixed(2)}%"><em>${esc(f(t.v))}</em></span>`).join('')
      + (hasC ? `<span class="cs-tick c" style="left:${(sc.pos(sc.c) * 100).toFixed(2)}%"><em>${esc(f(sc.c))}</em></span>` : '');
    const items = (o.items || []).filter(x => x.v != null).sort((a, b) => a.v - b.v);
    const mn = items[0], mx = items[items.length - 1];
    el.innerHTML = `<div class="cs-wrap${sc.mode === 'class' ? ' cls' : ''}">
        <canvas class="cs-hist" width="${W}" height="80" aria-hidden="true"></canvas>
        <div class="cs-bar" style="background:linear-gradient(90deg,${sc.gradient()})"></div>
        <div class="cs-marks">${marks}</div>
        <div class="cs-ends"><span>${esc(endLab(sc.lo, 0))}</span><span>${esc(endLab(sc.hi, 1))}</span></div>
      </div>
      ${mn && mx && mn !== mx ? `<div class="cs-ext"><span><small>Mažiausia</small><i style="background:${sc.colorOf(mn.v)}"></i><em title="${esc(mn.name)}">${esc(mn.name)}</em><b>${esc(f(mn.v))}</b></span><span><small>Didžiausia</small><i style="background:${sc.colorOf(mx.v)}"></i><em title="${esc(mx.name)}">${esc(mx.name)}</em><b>${esc(f(mx.v))}</b></span></div>` : ''}`;
    // persidengiančių ribų užrašus slėpti (reikšmės matomos klasių sąraše ir užvedus pele)
    let last = -1;
    el.querySelectorAll('.cs-brk em').forEach((em, i) => { const u = sc.pos(sc.breaks[i]); if (last >= 0 && u - last < 0.16) em.style.visibility = 'hidden'; else last = u; });
    // histograma: reikšmių pasiskirstymas ašyje (kur daugiausia teritorijų ir kur išsiskiriančios)
    const cv = el.querySelector('.cs-hist'), ctx = cv.getContext('2d'), B = 50, cnt = new Array(B).fill(0);
    for (const v of sc.vals) cnt[Math.min(B - 1, Math.floor(sc.pos(v) * B))]++;
    const top = Math.max(...cnt) || 1;
    for (let i = 0; i < B; i++) {
      if (!cnt[i]) continue;
      const h = Math.max(6, Math.sqrt(cnt[i] / top) * 78);
      ctx.fillStyle = sc.colorOf(sc.inv((i + 0.5) / B));
      ctx.fillRect(i * W / B + 2, 80 - h, W / B - 4, h);
    }
    // klasių ribų tempimas
    if (sc.mode === 'class' && o.onBreaks) {
      const wrap = el.querySelector('.cs-wrap');
      el.querySelectorAll('.cs-brk').forEach(h => h.addEventListener('pointerdown', e => {
        e.preventDefault(); h.setPointerCapture(e.pointerId);
        const i = +h.dataset.i, r = wrap.getBoundingClientRect(), br = [...sc.breaks];
        const lo = i ? sc.pos(br[i - 1]) + 0.005 : 0.002, hi = i < br.length - 1 ? sc.pos(br[i + 1]) - 0.005 : 0.998;
        let v = br[i];
        const move = ev => { const u = clamp((ev.clientX - r.left) / r.width, lo, hi); v = round(sc.inv(u)); h.style.left = (u * 100) + '%'; h.querySelector('em').textContent = f(v); };
        const up = () => { h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); br[i] = v; o.onBreaks(br); };
        h.addEventListener('pointermove', move); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
      }));
    }
  }
  // tempiamą ribą apvalinti iki 2–3 reikšminių skaitmenų
  function round(v) { if (!v) return 0; const p = 10 ** (Math.floor(Math.log10(Math.abs(v))) - 2); return Math.round(v / p) * p; }

  // ---------- nustatymų saugojimas ----------
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem('ltz-scale:' + k)); } catch { return null; } },
    set(k, v) { try { v ? localStorage.setItem('ltz-scale:' + k, JSON.stringify(v)) : localStorage.removeItem('ltz-scale:' + k); } catch {} }
  };

  // ---------- spalvų aklumo peržiūra (SVG filtrai visam žemėlapiui) ----------
  const CB = {
    deut: '0.367 0.861 -0.228 0 0  0.280 0.673 0.047 0 0  -0.012 0.043 0.969 0 0  0 0 0 1 0',
    prot: '0.152 1.053 -0.205 0 0  0.115 0.786 0.099 0 0  -0.004 -0.048 1.052 0 0  0 0 0 1 0',
    trit: '1.256 -0.077 -0.179 0 0  -0.078 0.931 0.148 0 0  0.005 0.691 0.304 0 0  0 0 0 1 0',
    gray: '0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0 0 0 1 0'
  };
  function ensureFilters() {
    if (document.getElementById('cs-filters')) return;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'cs-filters'; svg.setAttribute('aria-hidden', 'true'); svg.style.cssText = 'position:absolute;width:0;height:0';
    svg.innerHTML = Object.entries(CB).map(([k, m]) => `<filter id="cb-${k}" color-interpolation-filters="linearRGB"><feColorMatrix type="matrix" values="${m}"/></filter>`).join('');
    document.body.append(svg);
  }
  function setPreview(k) {
    ensureFilters();
    const m = document.getElementById('map');
    if (m) m.style.filter = k && CB[k] ? `url(#cb-${k})` : '';
  }

  // ---------- PNG eksportas: žemėlapis + pavadinimas + legenda ----------
  function exportPNG(map, { title, sub, source, sc, fmt, unit, name = 'zemelapis' }) {
    return new Promise((resolve, reject) => {
      map.once('render', () => {
        try {
          const mc = map.getCanvas(), dpr = mc.width / mc.clientWidth || 1;
          const pad = 18 * dpr, legH = 90 * dpr, headH = 64 * dpr;
          const out = document.createElement('canvas'); out.width = mc.width; out.height = mc.height + headH + legH;
          const x = out.getContext('2d');
          x.fillStyle = '#ffffff'; x.fillRect(0, 0, out.width, out.height);
          x.fillStyle = '#14110f'; x.font = `600 ${22 * dpr}px Inter, system-ui, sans-serif`; x.fillText(title || '', pad, 30 * dpr);
          x.fillStyle = '#555'; x.font = `${13 * dpr}px Inter, system-ui, sans-serif`; x.fillText(sub || '', pad, 52 * dpr);
          x.drawImage(mc, 0, headH);
          const y0 = headH + mc.height + 16 * dpr, bw = Math.min(out.width - pad * 2, 520 * dpr), bh = 14 * dpr;
          const gr = x.createLinearGradient(pad, 0, pad + bw, 0);
          if (sc.mode === 'class') sc.classes.forEach(q => { const a = q.a === -Infinity ? 0 : sc.pos(q.a), b = q.b === Infinity ? 1 : sc.pos(q.b); gr.addColorStop(a, q.color); gr.addColorStop(Math.max(a, b - 1e-4), q.color); });
          else for (let i = 0; i <= 24; i++) gr.addColorStop(i / 24, sc.pal(sc.gAdj(i / 24)));
          x.fillStyle = gr; x.fillRect(pad, y0, bw, bh);
          x.fillStyle = '#333'; x.font = `${12 * dpr}px Inter, system-ui, sans-serif`; x.textAlign = 'center';
          const labs = sc.mode === 'class' ? sc.breaks.map(b => ({ u: sc.pos(b), v: b })) : ticks(sc).map(t => ({ u: t.u, v: t.v }));
          for (const l of labs) x.fillText(fmt(l.v), pad + l.u * bw, y0 + bh + 16 * dpr);
          x.textAlign = 'left'; x.fillText(fmt(sc.lo), pad, y0 + bh + 34 * dpr);
          x.textAlign = 'right'; x.fillText(fmt(sc.hi) + (unit ? ' ' + unit : ''), pad + bw, y0 + bh + 34 * dpr);
          x.textAlign = 'right'; x.fillStyle = '#777'; x.font = `${11 * dpr}px Inter, system-ui, sans-serif`;
          x.fillText(source || '', out.width - pad, out.height - 12 * dpr);
          out.toBlob(b => {
            if (!b) return reject(new Error('blob'));
            const url = URL.createObjectURL(b), a = Object.assign(document.createElement('a'), { href: url, download: name + '.png' });
            document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000); resolve();
          }, 'image/png');
        } catch (e) { reject(e); }
      });
      map.triggerRepaint();
    });
  }

  // ---------- redaktorius ----------
  let ed = null, tgt = null, cur = null;
  const SEQ_IDS = Object.keys(PAL).filter(k => !PAL[k].div), DIV_IDS = Object.keys(PAL).filter(k => PAL[k].div);
  function makeEditor() {
    ed = document.createElement('section');
    ed.id = 'scaleEditor'; ed.className = 'se'; ed.hidden = true; ed.setAttribute('aria-label', 'Spalvų skalės nustatymai');
    ed.innerHTML = `
      <div class="se-head"><div><b>Spalvų skalė</b><small class="se-for"></small></div><button type="button" class="se-x" aria-label="Uždaryti">×</button></div>
      <div class="se-sec">
        <span class="se-lab">Paletė</span>
        <div class="se-pals"></div>
        <div class="se-row">
          <label class="row"><input type="checkbox" data-k="rev"> Apversti</label>
          <button type="button" class="se-link" data-act="custom">Sava paletė…</button>
        </div>
        <div class="se-custom" hidden>
          <label>Nuo <input type="color" data-ci="0"></label>
          <label><input type="checkbox" class="se-mid"> Vidurys <input type="color" data-ci="1"></label>
          <label>Iki <input type="color" data-ci="2"></label>
        </div>
      </div>
      <div class="se-sec">
        <span class="se-lab">Spalvinimas</span>
        <div class="seg se-mode"><button type="button" data-v="cont">Tolydus gradientas</button><button type="button" data-v="class">Klasės</button></div>
        <div class="se-cls">
          <div class="field"><label for="seMethod">Klasių ribos</label>
            <select id="seMethod" data-k="method"><option value="quantile">Kvantiliai (po lygiai teritorijų)</option><option value="equal">Lygūs intervalai</option><option value="jenks">Natūralios ribos (Jenks)</option><option value="custom">Savos ribos (tempk legendoje)</option></select></div>
          <label class="se-sl"><span>Klasių skaičius<span class="se-divnote"> kiekvienai pusei</span> <b data-o="n"></b></span><input type="range" min="2" max="9" step="1" data-k="n"></label>
          <div class="se-brks" hidden><label for="seBrks">Ribos (atskirk kabliataškiu)</label><input id="seBrks" type="text" inputmode="decimal" placeholder="pvz. 10; 50; 100"></div>
        </div>
      </div>
      <div class="se-sec">
        <span class="se-lab">Skalė</span>
        <div class="seg se-tf"><button type="button" data-v="lin">Tiesinė</button><button type="button" data-v="sqrt">Kv. šaknis</button><button type="button" data-v="log">Logaritminė</button></div>
        <label class="se-sl"><span>Kontrastas <b data-o="gamma"></b></span><input type="range" min="-100" max="100" step="5" data-k="gamma"><small class="se-ticks"><span>daugiau šviesių</span><span>daugiau tamsių</span></small></label>
        <label class="se-sl"><span>Nukirpti išskirtis <b data-o="clip"></b></span><input type="range" min="0" max="10" step="0.5" data-k="clip"></label>
        <div class="se-mm"><label>Nuo <input type="number" step="any" data-k="min" placeholder="auto"></label><label>Iki <input type="number" step="any" data-k="max" placeholder="auto"></label></div>
        <div class="se-div">
          <div class="field"><label for="seCenter">Centras (neutrali spalva)</label>
            <select id="seCenter" data-k="center"><option value="zero">0</option><option value="median">Mediana</option><option value="mean">Vidurkis</option><option value="lt">Lietuvos reikšmė</option><option value="custom">Savas</option></select></div>
          <input type="number" step="any" data-k="centerVal" class="se-cv" hidden>
          <label class="row"><input type="checkbox" data-k="sym"> Vienoda skalė abiem pusėms</label>
        </div>
      </div>
      <div class="se-sec">
        <label class="se-sl"><span>Ryškumas <b data-o="opacity"></b></span><input type="range" min="0.15" max="1" step="0.05" data-k="opacity"></label>
        <div class="field"><label for="sePrev">Peržiūra</label>
          <select id="sePrev"><option value="">Įprastos spalvos</option><option value="deut">Deuteranopija (žalia)</option><option value="prot">Protanopija (raudona)</option><option value="trit">Tritanopija (mėlyna)</option><option value="gray">Nespalvotai</option></select></div>
      </div>
      <div class="btnrow"><button type="button" data-act="reset">Numatytieji</button><button type="button" data-act="png">Atsisiųsti PNG</button></div>`;
    document.querySelector('main')?.append(ed) || document.body.append(ed);
    const q = s => ed.querySelector(s);
    q('.se-x').onclick = close;
    ed.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    ed.addEventListener('click', e => {
      const p = e.target.closest('[data-pal]'); if (p) { set({ pal: p.dataset.pal }); return; }
      const m = e.target.closest('.se-mode button'); if (m) { set({ mode: m.dataset.v }); return; }
      const t = e.target.closest('.se-tf button'); if (t && !t.disabled) { set({ tf: t.dataset.v }); return; }
      const a = e.target.closest('[data-act]'); if (!a) return;
      if (a.dataset.act === 'custom') { const c = q('.se-custom'); c.hidden = !c.hidden; if (!c.hidden) useCustom(); }
      if (a.dataset.act === 'reset') { cur = tgt.defaults(); store.set(tgt.key, null); sync(); tgt.onChange(cur); }
      if (a.dataset.act === 'png') tgt.exportPNG?.();
    });
    ed.addEventListener('input', e => {
      const el = e.target, k = el.dataset.k;
      if (el.dataset.ci != null) { useCustom(); return; }
      if (el.classList.contains('se-mid')) { useCustom(); return; }
      if (el.id === 'sePrev') { setPreview(el.value); return; }
      if (el.id === 'seBrks') {
        const b = el.value.split(/[;\s]+/).map(x => parseFloat(x.replace(',', '.'))).filter(Number.isFinite).sort((a, b) => a - b);
        if (b.length) set({ method: 'custom', breaks: b, n: b.length + 1 }, true); return;
      }
      if (!k) return;
      let v = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value;
      if (k === 'min' || k === 'max') v = el.value === '' ? null : +el.value;
      if (k === 'centerVal') v = +el.value || 0;
      const patch = { [k]: v };
      if (k === 'method' && v === 'custom' && !cur.breaks?.length) patch.breaks = tgt.currentBreaks?.() || [];
      set(patch, el.type === 'range' || el.type === 'number');
    });
  }
  function useCustom() {
    const q = s => ed.querySelector(s), mid = q('.se-mid').checked;
    const c = [0, 1, 2].map(i => q(`[data-ci="${i}"]`).value);
    set({ pal: 'custom', custom: mid ? c : [c[0], c[2]] });
  }
  function set(patch, keepInputs) {
    cur = { ...cur, ...patch };
    store.set(tgt.key, cur);
    sync(keepInputs);
    tgt.onChange(cur);
  }
  function sync(keepInputs) {
    const q = s => ed.querySelector(s), s = cur, div = tgt.kind === 'div';
    q('.se-for').textContent = tgt.title || '';
    const ids = [...(tgt.party ? ['party'] : []), ...(div ? DIV_IDS : SEQ_IDS)];
    q('.se-pals').innerHTML = ids.map(id => {
      const st = id === 'party' ? partyStops(tgt.party) : PAL[id].c, nm = id === 'party' ? 'Partijos spalva' : PAL[id].n;
      return `<button type="button" data-pal="${id}" class="${s.pal === id ? 'on' : ''}" title="${esc(nm)}" aria-label="${esc(nm)}" style="background:linear-gradient(90deg,${(s.rev ? [...st].reverse() : st).join(',')})"></button>`;
    }).join('') + (s.pal === 'custom' && s.custom ? `<button type="button" data-pal="custom" class="on" title="Sava paletė" style="background:linear-gradient(90deg,${(s.rev ? [...s.custom].reverse() : s.custom).join(',')})"></button>` : '');
    q('[data-k="rev"]').checked = !!s.rev;
    const cc = s.custom || stopsFor({ ...s, rev: false }, tgt.kind, { baseColor: tgt.party });
    if (!keepInputs) { q('[data-ci="0"]').value = cc[0]; q('[data-ci="2"]').value = cc[cc.length - 1]; q('[data-ci="1"]').value = cc.length > 2 ? cc[Math.floor(cc.length / 2)] : mix(cc[0], cc[cc.length - 1], 0.5); q('.se-mid').checked = div || (s.custom ? s.custom.length > 2 : false); }
    ed.querySelectorAll('.se-mode button').forEach(b => b.classList.toggle('on', b.dataset.v === s.mode));
    q('.se-cls').hidden = s.mode !== 'class';
    q('#seMethod').value = s.method;
    q('[data-k="n"]').value = s.n; q('[data-o="n"]').textContent = s.method === 'custom' ? (s.breaks?.length || 0) + 1 : s.n;
    q('[data-k="n"]').disabled = s.method === 'custom';
    q('[data-k="n"]').max = div ? 5 : 9;
    q('.se-divnote').hidden = !div;
    q('.se-brks').hidden = s.method !== 'custom';
    if (!keepInputs || document.activeElement !== q('#seBrks')) q('#seBrks').value = (s.breaks || []).map(b => String(b).replace('.', ',')).join('; ');
    const logOk = div || tgt.minVal >= 0;
    ed.querySelectorAll('.se-tf button').forEach(b => { b.classList.toggle('on', b.dataset.v === s.tf); b.disabled = b.dataset.v === 'log' && !logOk; });
    q('[data-k="gamma"]').value = s.gamma; q('[data-o="gamma"]').textContent = s.gamma > 0 ? '+' + s.gamma : String(s.gamma);
    q('[data-k="clip"]').value = s.clip; q('[data-o="clip"]').textContent = s.clip ? s.clip.toLocaleString('lt-LT') + ' %' : 'ne';
    if (!keepInputs) { q('[data-k="min"]').value = s.min ?? ''; q('[data-k="max"]').value = s.max ?? ''; }
    q('[data-k="min"]').placeholder = tgt.fmt ? tgt.fmt(tgt.autoLo?.() ?? '') : 'auto';
    q('[data-k="max"]').placeholder = tgt.fmt ? tgt.fmt(tgt.autoHi?.() ?? '') : 'auto';
    q('.se-div').hidden = !div;
    q('#seCenter').value = s.center; q('.se-cv').hidden = s.center !== 'custom'; if (!keepInputs) q('.se-cv').value = s.centerVal ?? 0;
    q('#seCenter option[value="lt"]').disabled = tgt.lt == null;
    q('[data-k="sym"]').checked = !!s.sym;
    q('[data-k="opacity"]').value = s.opacity; q('[data-o="opacity"]').textContent = Math.round(s.opacity * 100) + ' %';
    q('[data-act="png"]').hidden = !tgt.exportPNG;
  }
  // target: { key, title, kind, party, lt, minVal, settings, defaults(), onChange(s), currentBreaks(), exportPNG(), fmt, autoLo(), autoHi() }
  function open(target) {
    if (!ed) makeEditor();
    tgt = target; cur = { ...target.settings };
    sync(); ed.hidden = false;
    ed.querySelector('.se-pals button.on, .se-pals button')?.focus({ preventScroll: true });
  }
  // kai rodiklis pasikeičia ir redaktorius atidarytas – perjungti į naują tikslą
  function retarget(target) { if (ed && !ed.hidden) open(target); }
  function close() { if (ed) ed.hidden = true; }
  const isOpen = () => !!ed && !ed.hidden;

  window.ColorScale = { PAL, mix, ramp, defaults, build, legend, store, open, retarget, close, isOpen, setPreview, exportPNG, partyStops };
})();
