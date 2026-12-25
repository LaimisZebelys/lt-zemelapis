// 2D planai: gatavi lapai (A4–A1) su skirtingais vaizdais – situacija, apribojimai, reglamentai, reljefas – ir „visi sluoksniai“.
// Kiekvienas lapas – atskiras DXF (R12, LKS94 tikromis koordinatėmis, metrais) ir PDF/SVG spausdinimui tiksliu masteliu.
// Turinys apkarpomas pagal žemėlapio lauką, užrašai neužlenda vienas ant kito (svarbesni – pirmiau), teksto aukščiai – lapo milimetrais.
// Plan2D.sheet(data, { size:'A3', view:'situacija' }) → { dxf: Uint8Array, svg: string, pdf: Uint8Array, scale, title }.
// Plan2D.dxf(data) – suderinamumui: „visi sluoksniai“, A3. Duomenis surenka app.js (planData).
(function () {
  const SCALES = [100, 200, 250, 500, 1000, 2000, 5000, 10000, 25000];
  // sluoksniai: [pavadinimas, ACI spalva, įjungtas „visų sluoksnių“ faile, aprašas legendoje]
  const LAYERS = [
    ['SKLYPO_RIBA', 1, 1, 'Sklypo (ploto) riba'], ['SKLYPO_KAMPAI', 1, 1, 'Ribos taškų numeriai'], ['SKLYPO_KRASTINES', 1, 1, 'Kraštinių ilgiai, m'],
    ['KAIMYNINIAI_SKLYPAI', 8, 1, 'Kiti kadastro sklypai'], ['KADASTRO_NR', 8, 1, 'Kadastro numeriai'],
    ['PASTATAI', 7, 1, 'Pastatai'], ['PASTATU_AUKSCIAI', 7, 1, 'Pastato aukštis, m'],
    ['GATVES_ASYS', 9, 0, 'Gatvių ašys'], ['GATVIU_KRASTAI', 8, 1, 'Gatvių ir kelių kraštai'], ['GATVIU_PAVADINIMAI', 7, 1, 'Gatvių pavadinimai'],
    ['GELEZINKELIAI', 14, 1, 'Geležinkelis'], ['VANDUO', 5, 1, 'Vandens telkiniai ir tėkmės'],
    ['HORIZONTALES', 33, 1, 'Horizontalės'], ['HORIZ_PAGRINDINES', 30, 1, 'Pagrindinės horizontalės'], ['HORIZ_ZYMES', 31, 1, 'Aukščiai, m LAS07'],
    ['APSAUGOS_ZONA_ELEKTRA', 10, 1, 'Elektros linijų apsaugos zona'], ['APSAUGOS_ZONA_DUJOS', 40, 1, 'Dujotiekių apsaugos zona'],
    ['APSAUGOS_ZONA_KELIAI', 200, 1, 'Kelių apsaugos zona'], ['APSAUGOS_ZONA_GELEZINKELIS', 24, 1, 'Geležinkelio apsaugos zona'], ['APSAUGOS_ZONU_UZRASAI', 6, 1, 'Zonų užrašai'],
    ['TINKLAI_ELEKTRA', 1, 1, 'Elektros linijos (35–330 kV)'], ['TINKLAI_DUJOS', 50, 1, 'Magistraliniai dujotiekiai'], ['TINKLU_UZRASAI', 7, 1, 'Tinklų užrašai'],
    ['MEDZIAI', 3, 1, 'Medžiai (LiDAR), laja'], ['MEDZIU_AUKSCIAI', 3, 0, 'Medžių aukštis, m'],
    ['STATYBOS_ZONA', 92, 1, 'Galima statybos zona (orientacinė)'], ['STATYBOS_ZONA_UZPILDAS', 92, 1, 'Statybos zonos užpildas'],
    ['NUOLYDIS_10_20', 40, 0, 'Nuolydis 10–20 %'], ['NUOLYDIS_VIRS_20', 20, 0, 'Nuolydis > 20 %'],
    ['TRIUKSMAS_LDVN', 6, 0, 'Triukšmo zonos Ldvn, dB'],
    ['PAKRANTES_JUOSTA', 4, 1, 'Vandens telkinio pakrantės apsaugos juosta'], ['VANDENS_APSAUGOS_ZONA', 150, 1, 'Vandens telkinio apsaugos zona'],
    ['POTVYNIAI_10', 4, 1, 'Potvynis kartą per 10 m.'], ['POTVYNIAI_100', 140, 1, 'Potvynis kartą per 100 m.'], ['POTVYNIAI_1000', 150, 0, 'Potvynis kartą per 1000 m.'],
    ['SAUGOMOS_TERITORIJOS', 3, 1, 'Saugomos teritorijos'], ['NATURA_2000', 82, 1, 'Natura 2000 teritorijos'],
    ['PAVELDAS', 1, 1, 'Kultūros paveldo objektai (KVR)'], ['FUNKCINES_ZONOS', 6, 1, 'Planų funkcinės zonos ir reglamentai (TPDR)'], ['FUNKCINIU_ZONU_UZRASAI', 6, 1, ''],
    ['AUKSCIU_TASKAI', 7, 1, ''], ['AUKSCIU_ZYMES', 7, 1, 'Aukščių žymos, m LAS07 (LiDAR)'],
    ['ADRESAI', 7, 1, 'Pastatų numeriai'], ['PJUVIU_LINIJOS', 1, 1, 'Pjūvių linijos (A–A′ …)'], ['ZONU_UZRASAI_KITI', 6, 1, 'Zonų ir teritorijų pavadinimai'],
    ['REMELIS', 7, 1, ''], ['KOORD_TINKLAS', 8, 1, ''], ['LEGENDA', 7, 1, ''], ['SPAUDAS', 7, 1, ''], ['KAMPU_KOORDINATES', 7, 1, '']
  ];
  const LMAP = new Map(LAYERS.map(l => [l[0], l]));
  const BASE = ['SKLYPO_RIBA', 'SKLYPO_KAMPAI', 'KAIMYNINIAI_SKLYPAI', 'PASTATAI', 'GATVIU_KRASTAI', 'VANDUO', 'GELEZINKELIAI'];
  const FRAME = ['REMELIS', 'KOORD_TINKLAS', 'LEGENDA', 'SPAUDAS', 'KAMPU_KOORDINATES'];
  // gatavi vaizdai: kokie sluoksniai lape (visi jame įjungti), kiek aplinkos aplink sklypą
  const VIEWS = {
    situacija: { title: 'SITUACIJOS PLANAS', file: 'situacijos_planas', ctx: 0.45, label: 'Situacijos planas',
      desc: 'sklypas su kraštinėmis, kaimynai ir kadastro numeriai, pastatai su aukščiais ir numeriais, gatvės, pagrindinės horizontalės, medžiai, tinklai',
      layers: [...BASE, 'SKLYPO_KRASTINES', 'KADASTRO_NR', 'PASTATU_AUKSCIAI', 'GATVIU_PAVADINIMAI', 'HORIZ_PAGRINDINES', 'HORIZ_ZYMES', 'ADRESAI', 'MEDZIAI', 'TINKLAI_ELEKTRA', 'TINKLAI_DUJOS', 'TINKLU_UZRASAI'] },
    apribojimai: { title: 'APRIBOJIMŲ PLANAS', file: 'apribojimu_planas', ctx: 0.6, label: 'Apribojimai',
      desc: 'apsaugos zonos (SŽNS), tinklai, pakrantės juostos, potvyniai, saugomos ir Natura 2000 teritorijos, paveldas, triukšmas, galima statybos zona',
      layers: [...BASE, 'GATVIU_PAVADINIMAI', 'APSAUGOS_ZONA_ELEKTRA', 'APSAUGOS_ZONA_DUJOS', 'APSAUGOS_ZONA_KELIAI', 'APSAUGOS_ZONA_GELEZINKELIS', 'APSAUGOS_ZONU_UZRASAI',
        'TINKLAI_ELEKTRA', 'TINKLAI_DUJOS', 'TINKLU_UZRASAI', 'PAKRANTES_JUOSTA', 'VANDENS_APSAUGOS_ZONA', 'POTVYNIAI_10', 'POTVYNIAI_100', 'POTVYNIAI_1000',
        'SAUGOMOS_TERITORIJOS', 'NATURA_2000', 'PAVELDAS', 'ZONU_UZRASAI_KITI', 'STATYBOS_ZONA', 'STATYBOS_ZONA_UZPILDAS', 'TRIUKSMAS_LDVN'] },
    reglamentai: { title: 'REGLAMENTŲ PLANAS', file: 'reglamentu_planas', ctx: 0.6, label: 'Reglamentai',
      desc: 'galiojančių planų funkcinės zonos su aukščiu, tankiu ir intensyvumu, kadastro numeriai, galima statybos zona',
      layers: [...BASE, 'KADASTRO_NR', 'GATVIU_PAVADINIMAI', 'FUNKCINES_ZONOS', 'FUNKCINIU_ZONU_UZRASAI', 'STATYBOS_ZONA', 'STATYBOS_ZONA_UZPILDAS'] },
    reljefas: { title: 'RELJEFO PLANAS', file: 'reljefo_planas', ctx: 0.3, label: 'Reljefas',
      desc: 'visos horizontalės su aukščiais, nuolydžiai sklype, pjūvių linijos, pastatų aukščiai',
      layers: [...BASE, 'SKLYPO_KRASTINES', 'HORIZONTALES', 'HORIZ_PAGRINDINES', 'HORIZ_ZYMES', 'NUOLYDIS_10_20', 'NUOLYDIS_VIRS_20', 'PJUVIU_LINIJOS', 'PASTATU_AUKSCIAI'] },
    topo: { title: 'TOPOGRAFINIS PLANAS (LiDAR)', file: 'topo_planas_lidar', ctx: 0.25, label: 'Topo planas (LiDAR)', lidar: true,
      desc: 'orientacinė topografinė nuotrauka iš LiDAR: aukščių žymos, horizontalės, medžiai su aukščiais, pastatai su aukščiais, šlaitai – tik LiDAR aprėptyje',
      layers: [...BASE, 'SKLYPO_KRASTINES', 'KADASTRO_NR', 'HORIZONTALES', 'HORIZ_PAGRINDINES', 'HORIZ_ZYMES', 'AUKSCIU_TASKAI', 'AUKSCIU_ZYMES', 'MEDZIAI', 'MEDZIU_AUKSCIAI',
        'PASTATU_AUKSCIAI', 'GATVIU_PAVADINIMAI', 'ADRESAI', 'TINKLAI_ELEKTRA', 'TINKLAI_DUJOS', 'TINKLU_UZRASAI', 'NUOLYDIS_VIRS_20'] },
    visi: { title: 'SITUACIJOS PLANAS', file: '2D_planas', ctx: 0.5, label: 'Visi sluoksniai (CAD)', all: true,
      desc: 'vienas DXF su visais sluoksniais – nereikalingus išjunk AutoCAD programoje' }
  };
  const SHEETS = { A4: [297, 210], A3: [420, 297], A2: [594, 420], A1: [841, 594] };
  const PANEL = { A4: 82, A3: 95, A2: 110, A1: 130 };
  // užrašų svarba: svarbesni dedami pirmiau, mažiau svarbūs praleidžiami, jei užlįstų ant jau padėtų
  const PRIO = { SKLYPO_KAMPAI: 100, SKLYPO_KRASTINES: 95, PJUVIU_LINIJOS: 90, GATVIU_PAVADINIMAI: 75, FUNKCINIU_ZONU_UZRASAI: 70, APSAUGOS_ZONU_UZRASAI: 65,
    ZONU_UZRASAI_KITI: 62, TINKLU_UZRASAI: 58, AUKSCIU_ZYMES: 55, KADASTRO_NR: 50, PAVELDAS: 46, ADRESAI: 40, PASTATU_AUKSCIAI: 32, HORIZ_ZYMES: 22, TRIUKSMAS_LDVN: 15, MEDZIU_AUKSCIAI: 8 };
  // spalvos popieriui (ACI → tamsesnės, kad matytųsi baltame lape)
  const LCOL = { MEDZIAI: [120, 175, 110], MEDZIU_AUKSCIAI: [100, 150, 90], HORIZONTALES: [200, 160, 120], KAIMYNINIAI_SKLYPAI: [140, 140, 140] };
  const RGB = { 1: [220, 30, 30], 3: [30, 140, 40], 4: [0, 150, 170], 5: [20, 70, 210], 6: [190, 30, 170], 7: [20, 20, 20], 8: [120, 120, 120], 9: [175, 175, 175], 10: [230, 40, 40],
    14: [150, 20, 20], 20: [230, 80, 20], 24: [140, 50, 20], 30: [200, 110, 20], 31: [170, 110, 60], 33: [160, 100, 50], 40: [220, 150, 0], 50: [180, 150, 0], 82: [60, 150, 30],
    92: [20, 150, 70], 140: [0, 130, 210], 150: [40, 100, 230], 200: [150, 40, 200] };
  const WIDTH = { SKLYPO_RIBA: 0.6, PASTATAI: 0.3, REMELIS: 0.35, KAIMYNINIAI_SKLYPAI: 0.15, HORIZONTALES: 0.12, HORIZ_PAGRINDINES: 0.22, KOORD_TINKLAS: 0.13, TINKLAI_ELEKTRA: 0.3, TINKLAI_DUJOS: 0.3, PJUVIU_LINIJOS: 0.35, STATYBOS_ZONA_UZPILDAS: 0.1, GATVIU_KRASTAI: 0.2, MEDZIAI: 0.1 };
  const DASHED = nm => /^APSAUGOS_ZONA|^STATYBOS_ZONA$|PAKRANTES|VANDENS_APSAUGOS|POTVYNIAI|SAUGOMOS|NATURA/.test(nm);
  const FILLED = { NUOLYDIS_10_20: 0.25, NUOLYDIS_VIRS_20: 0.32, REMELIS: 1 };
  const nice = v => { const p = 10 ** Math.floor(Math.log10(v)), m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; };
  const fmtN = (v, d = 2) => (+v).toFixed(d).replace('.', ',');

  // ---------- įrašų rinkinys: visi braižiniai modelio koordinatėmis; vėliau – DXF, SVG, PDF ----------
  function Rec(allow, field) {
    const E = [], used = new Set();
    let clipOn = true;
    const inF = p => !field || (p[0] >= field[0] && p[0] <= field[2] && p[1] >= field[1] && p[1] <= field[3]);
    const ok = l => !allow || allow.has(l) || FRAME.includes(l);
    // atkarpos apkarpymas stačiakampiu (Liang–Barsky)
    const clipSeg = (a, b) => {
      let t0 = 0, t1 = 1; const dx = b[0] - a[0], dy = b[1] - a[1];
      for (const [p, q] of [[-dx, a[0] - field[0]], [dx, field[2] - a[0]], [-dy, a[1] - field[1]], [dy, field[3] - a[1]]]) {
        if (p === 0) { if (q < 0) return null; continue; }
        const r = q / p; if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
      }
      return [[a[0] + t0 * dx, a[1] + t0 * dy], [a[0] + t1 * dx, a[1] + t1 * dy], t0 > 0, t1 < 1];
    };
    const push = (e) => { E.push(e); used.add(e.l); };
    return {
      E, used, field,
      frame(on) { clipOn = !on; },
      poly(l, pts, closed = false) {
        if (!ok(l) || !pts || pts.length < 2) return;
        if (!clipOn || !field || pts.every(inF)) return push({ t: 'poly', l, pts, closed });
        const P = closed ? [...pts, pts[0]] : pts; let run = [];
        const flush = () => { if (run.length > 1) push({ t: 'poly', l, pts: run, closed: false }); run = []; };
        for (let i = 1; i < P.length; i++) {
          const c = clipSeg(P[i - 1], P[i]); if (!c) { flush(); continue; }
          if (!run.length || c[2]) { flush(); run.push(c[0]); }
          run.push(c[1]); if (c[3]) flush();
        }
        flush();
      },
      line(l, a, b) { this.poly(l, [a, b]); },
      circle(l, c, r) { if (!ok(l) || (clipOn && field && !(c[0] - r >= field[0] && c[0] + r <= field[2] && c[1] - r >= field[1] && c[1] + r <= field[3]))) return; push({ t: 'circle', l, c, r }); },
      solid(l, a, b, c, d = c) { if (!ok(l) || (clipOn && ![a, b, c, d].every(inF))) return; push({ t: 'solid', l, q: [a, b, c, d] }); },
      // al: 0 kairė, 1 centras, 2 dešinė; va: 0 bazinė linija, 2 vidurys; h – modelio metrais
      text(l, p, h, s, { rot = 0, al = 0, va = 0 } = {}) {
        if (!ok(l) || s == null || s === '' || (clipOn && !inF(p))) return;
        push({ t: 'text', l, p, h, s: String(s).replace(/[\r\n]+/g, ' '), rot, al, va, force: !clipOn });
      },
      hatch(l, rings, sp, ang = 45) {
        const a = ang * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
        const R = rings.map(r => r.map(([x, y]) => [x * ca + y * sa, -x * sa + y * ca]));
        let y0 = Infinity, y1 = -Infinity; for (const r of R) for (const p of r) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
        let n = 0;
        for (let y = Math.ceil(y0 / sp) * sp; y <= y1 && n < 4000; y += sp) {
          const xs = [];
          for (const r of R) for (let i = 0; i < r.length - 1; i++) { const p = r[i], q = r[i + 1]; if ((p[1] <= y) !== (q[1] <= y)) xs.push(p[0] + (y - p[1]) / (q[1] - p[1]) * (q[0] - p[0])); }
          xs.sort((u, v) => u - v);
          for (let k = 0; k + 1 < xs.length; k += 2) { const b = (x) => [x * ca - y * sa, x * sa + y * ca]; this.line(l, b(xs[k]), b(xs[k + 1])); n++; }
        }
      },
      // užrašų tvarkymas: įjungtų sluoksnių užrašai neturi užlįsti vienas ant kito
      declutter(isOn, avoid = []) {
        const cell = 20, grid = new Map(), boxes = [];
        const box = e => {
          const w = e.h * 0.62 * [...e.s].length, hh = e.h * 1.3, r = e.rot * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
          const ox = e.al === 1 ? -w / 2 : e.al === 2 ? -w : 0, oy = e.va === 2 ? -hh / 2 : -hh * 0.25;
          const pts = [[ox, oy], [ox + w, oy], [ox + w, oy + hh], [ox, oy + hh]].map(([x, y]) => [e.p[0] + x * c - y * s, e.p[1] + x * s + y * c]);
          return [Math.min(...pts.map(p => p[0])), Math.min(...pts.map(p => p[1])), Math.max(...pts.map(p => p[0])), Math.max(...pts.map(p => p[1]))];
        };
        const keys = b => { const out = []; for (let x = Math.floor(b[0] / cell); x <= Math.floor(b[2] / cell); x++) for (let y = Math.floor(b[1] / cell); y <= Math.floor(b[3] / cell); y++) out.push(x + ',' + y); return out; };
        const hits = b => { for (const k of keys(b)) for (const i of grid.get(k) || []) { const o = boxes[i]; if (b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]) return true; } return false; };
        const add = b => { boxes.push(b); for (const k of keys(b)) { const a = grid.get(k); a ? a.push(boxes.length - 1) : grid.set(k, [boxes.length - 1]); } };
        for (const b of avoid) add(b);
        const T = E.map((e, i) => [e, i]).filter(([e]) => e.t === 'text' && !e.force && isOn(e.l)).sort((a, b) => (PRIO[b[0].l] ?? 50) - (PRIO[a[0].l] ?? 50) || a[1] - b[1]);
        const drop = new Set();
        for (const [e, i] of T) {
          const b = box(e);
          if (field && (b[0] < field[0] || b[2] > field[2] || b[1] < field[1] || b[3] > field[3])) { drop.add(i); continue; }
          if (hits(b)) { drop.add(i); continue; }
          add(b);
        }
        for (let i = E.length - 1; i >= 0; i--) if (drop.has(i)) E.splice(i, 1);
        used.clear(); for (const e of E) used.add(e.l);
        return drop.size;
      }
    };
  }

  // ---------- DXF R12 ----------
  function toDxf(E, ext, layersOn) {
    const o = [], g = (c, v) => o.push(c, v), f = x => (+x).toFixed(3);
    const used = new Set(E.map(e => e.l));
    for (const e of E) {
      if (e.t === 'poly') { g(0, 'POLYLINE'); g(8, e.l); g(66, 1); g(70, e.closed ? 1 : 0); g(10, '0.0'); g(20, '0.0'); g(30, '0.0');
        for (const p of e.pts) { g(0, 'VERTEX'); g(8, e.l); g(10, f(p[0])); g(20, f(p[1])); g(30, '0.0'); } g(0, 'SEQEND'); g(8, e.l); }
      else if (e.t === 'circle') { g(0, 'CIRCLE'); g(8, e.l); g(10, f(e.c[0])); g(20, f(e.c[1])); g(30, '0.0'); g(40, f(e.r)); }
      else if (e.t === 'solid') { g(0, 'SOLID'); g(8, e.l); const [a, b, c, d] = e.q; [a, b, d, c].forEach((p, i) => { g(10 + i, f(p[0])); g(20 + i, f(p[1])); g(30 + i, '0.0'); }); }
      else if (e.t === 'text') { g(0, 'TEXT'); g(8, e.l); g(10, f(e.p[0])); g(20, f(e.p[1])); g(30, '0.0'); g(40, f(e.h)); g(1, e.s);
        if (e.rot) g(50, (+e.rot).toFixed(1)); if (e.al || e.va) { g(72, e.al); g(11, f(e.p[0])); g(21, f(e.p[1])); g(31, '0.0'); if (e.va) g(73, e.va); } }
    }
    const h = [], G = (c, v) => h.push(c, v);
    G(999, 'lt-zemelapis.lt – 2D planas'); G(999, 'Koordinatės LKS94 (EPSG:3346), metrai; aukščiai LAS07');
    G(0, 'SECTION'); G(2, 'HEADER'); G(9, '$ACADVER'); G(1, 'AC1009'); G(9, '$DWGCODEPAGE'); G(3, 'ANSI_1257'); G(9, '$INSUNITS'); G(70, 6);
    G(9, '$EXTMIN'); G(10, f(ext[0])); G(20, f(ext[1])); G(30, '0.0'); G(9, '$EXTMAX'); G(10, f(ext[2])); G(20, f(ext[3])); G(30, '0.0');
    G(9, '$LIMMIN'); G(10, f(ext[0])); G(20, f(ext[1])); G(9, '$LIMMAX'); G(10, f(ext[2])); G(20, f(ext[3])); G(0, 'ENDSEC');
    G(0, 'SECTION'); G(2, 'TABLES');
    const asp = (ext[2] - ext[0]) / (ext[3] - ext[1]);
    G(0, 'TABLE'); G(2, 'VPORT'); G(70, 1); G(0, 'VPORT'); G(2, '*ACTIVE'); G(70, 0); G(10, '0.0'); G(20, '0.0'); G(11, '1.0'); G(21, '1.0');
    G(12, f((ext[0] + ext[2]) / 2)); G(22, f((ext[1] + ext[3]) / 2)); G(13, '0.0'); G(23, '0.0'); G(14, '1.0'); G(24, '1.0'); G(15, '0.0'); G(25, '0.0');
    G(16, '0.0'); G(26, '0.0'); G(36, '1.0'); G(17, '0.0'); G(27, '0.0'); G(37, '0.0'); G(40, f((ext[3] - ext[1]) * 1.05)); G(41, asp.toFixed(3)); G(42, '50.0');
    G(43, '0.0'); G(44, '0.0'); G(50, '0.0'); G(51, '0.0'); G(71, 0); G(72, 100); G(73, 1); G(74, 3); G(75, 0); G(76, 0); G(77, 0); G(78, 0); G(0, 'ENDTAB');
    G(0, 'TABLE'); G(2, 'LTYPE'); G(70, 2);
    G(0, 'LTYPE'); G(2, 'CONTINUOUS'); G(70, 0); G(3, 'Solid line'); G(72, 65); G(73, 0); G(40, '0.0');
    G(0, 'LTYPE'); G(2, 'DASHED'); G(70, 0); G(3, '__ __ __'); G(72, 65); G(73, 2); G(40, '1.0'); G(49, '0.6'); G(49, '-0.4'); G(0, 'ENDTAB');
    G(0, 'TABLE'); G(2, 'STYLE'); G(70, 1); G(0, 'STYLE'); G(2, 'STANDARD'); G(70, 0); G(40, '0.0'); G(41, '0.85'); G(50, '0.0'); G(71, 0); G(42, '2.5'); G(3, 'arial.ttf'); G(4, ''); G(0, 'ENDTAB');
    const ls = LAYERS.filter(l => used.has(l[0]));
    G(0, 'TABLE'); G(2, 'LAYER'); G(70, ls.length);
    for (const [nm, col] of ls) { G(0, 'LAYER'); G(2, nm); G(70, 0); G(62, layersOn(nm) ? col : -col); G(6, DASHED(nm) ? 'DASHED' : 'CONTINUOUS'); }
    G(0, 'ENDTAB'); G(0, 'ENDSEC');
    G(0, 'SECTION'); G(2, 'ENTITIES');
    let s = ''; for (let i = 0; i < h.length; i += 2) s += String(h[i]).padStart(3) + '\r\n' + h[i + 1] + '\r\n';
    for (let i = 0; i < o.length; i += 2) s += String(o[i]).padStart(3) + '\r\n' + o[i + 1] + '\r\n';
    return s + '  0\r\nENDSEC\r\n  0\r\nEOF\r\n';
  }

  // ---------- spausdinimui: lapo milimetrai (x į dešinę, y žemyn) ----------
  const col = l => LCOL[l] || RGB[LMAP.get(l)?.[1]] || [20, 20, 20];
  const lw = l => WIDTH[l] ?? 0.18;
  function toSvg(E, S, layersOn) {
    const { W, H, tx, ty, k } = S, n = v => +v.toFixed(2), esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const by = new Map(); for (const e of E) { if (!layersOn(e.l)) continue; (by.get(e.l) || by.set(e.l, []).get(e.l)).push(e); }
    let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}" font-family="Arial, Helvetica, sans-serif"><rect width="${W}" height="${H}" fill="#fff"/>`;
    for (const [l, es] of by) {
      const c = `rgb(${col(l).join(',')})`, dash = DASHED(l) ? ' stroke-dasharray="1.6 1"' : '';
      out += `<g id="${l}" stroke="${c}" stroke-width="${lw(l)}" fill="none" stroke-linejoin="round" stroke-linecap="round"${dash}>`;
      for (const e of es) {
        if (e.t === 'poly') out += `<path d="M${e.pts.map(p => n(tx(p[0])) + ' ' + n(ty(p[1]))).join('L')}${e.closed ? 'Z' : ''}"/>`;
        else if (e.t === 'circle') out += `<circle cx="${n(tx(e.c[0]))}" cy="${n(ty(e.c[1]))}" r="${n(Math.max(0.15, e.r / k))}"/>`;
        else if (e.t === 'solid') out += `<path d="M${e.q.map(p => n(tx(p[0])) + ' ' + n(ty(p[1]))).join('L')}Z" fill="${c}" fill-opacity="${FILLED[l] ?? 0.4}" stroke="none"/>`;
        else if (e.t === 'text') { const x = n(tx(e.p[0])), y = n(ty(e.p[1]));
          out += `<text x="${x}" y="${y}" font-size="${n(e.h / k)}" fill="${c}" stroke="none"${e.al ? ` text-anchor="${e.al === 1 ? 'middle' : 'end'}"` : ''}${e.va === 2 ? ' dominant-baseline="central"' : ''}${e.rot ? ` transform="rotate(${n(-e.rot)} ${x} ${y})"` : ''}>${esc(e.s)}</text>`; }
      }
      out += '</g>';
    }
    return out + '</svg>';
  }
  // PDF be išorinių bibliotekų: Helvetica su lietuviškomis raidėmis (/Differences), vektoriniai keliai, tikras lapo dydis
  const HV = ' !"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~';
  const HW = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015,
    667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333,
    556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  const EXT = [['ą', 'aogonek', 556], ['č', 'ccaron', 500], ['ę', 'eogonek', 556], ['ė', 'edotaccent', 556], ['į', 'iogonek', 222], ['š', 'scaron', 500], ['ų', 'uogonek', 556], ['ū', 'umacron', 556], ['ž', 'zcaron', 500],
    ['Ą', 'Aogonek', 667], ['Č', 'Ccaron', 722], ['Ę', 'Eogonek', 667], ['Ė', 'Edotaccent', 667], ['Į', 'Iogonek', 278], ['Š', 'Scaron', 667], ['Ų', 'Uogonek', 722], ['Ū', 'Umacron', 722], ['Ž', 'Zcaron', 611],
    ['–', 'endash', 556], ['·', 'periodcentered', 278], ['°', 'degree', 400], ['²', 'twosuperior', 333], ['„', 'quotedblbase', 333], ['“', 'quotedblleft', 333], ['×', 'multiply', 584],
    ['′', 'quotesingle', 191], ['ä', 'adieresis', 556], ['ö', 'odieresis', 556], ['ü', 'udieresis', 556], ['é', 'eacute', 556], ['ó', 'oacute', 556], ['≈', 'asciitilde', 584], ['—', 'emdash', 1000], ['…', 'ellipsis', 1000]];
  const CODE = new Map(), WID = new Map();
  [...HV].forEach((ch, i) => { CODE.set(ch, ch.charCodeAt(0)); WID.set(ch, HW[i]); });
  EXT.forEach(([ch, , w], i) => { CODE.set(ch, 128 + i); WID.set(ch, w); });
  CODE.set('≥', CODE.get('>')); WID.set('≥', 584); CODE.set('≤', CODE.get('<')); WID.set('≤', 584);
  const pdfStr = s => { let o = ''; for (const ch of s.normalize('NFC')) { const c = CODE.get(ch) ?? 63; o += c === 40 || c === 41 || c === 92 ? '\\' + String.fromCharCode(c) : c > 126 ? '\\' + c.toString(8).padStart(3, '0') : String.fromCharCode(c); } return o; };
  const textW = s => { let w = 0; for (const ch of s) w += WID.get(ch) ?? 556; return w / 1000; };
  function toPdf(E, S, layersOn) {
    const { W, H, tx, ty, k } = S, pt = 72 / 25.4, n = v => (+v).toFixed(2);
    const X = x => n(tx(x) * pt), Y = y => n((H - ty(y)) * pt);
    const c = [];
    c.push('1 J 1 j');
    const by = new Map(); for (const e of E) { if (!layersOn(e.l)) continue; (by.get(e.l) || by.set(e.l, []).get(e.l)).push(e); }
    for (const [l, es] of by) {
      const [r, g, b] = col(l).map(v => (v / 255).toFixed(3)), rgb = `${r} ${g} ${b}`;
      c.push(`${rgb} RG ${rgb} rg ${n(lw(l) * pt)} w ${DASHED(l) ? `[${n(1.6 * pt)} ${n(1 * pt)}] 0 d` : '[] 0 d'}`);
      for (const e of es) {
        if (e.t === 'poly') c.push(e.pts.map((p, i) => `${X(p[0])} ${Y(p[1])} ${i ? 'l' : 'm'}`).join(' ') + (e.closed ? ' h' : '') + ' S');
        else if (e.t === 'circle') { const cx = tx(e.c[0]) * pt, cy = (H - ty(e.c[1])) * pt, rr = Math.max(0.15, e.r / k) * pt, m = rr * 0.5523;
          c.push(`${n(cx + rr)} ${n(cy)} m ${n(cx + rr)} ${n(cy + m)} ${n(cx + m)} ${n(cy + rr)} ${n(cx)} ${n(cy + rr)} c ${n(cx - m)} ${n(cy + rr)} ${n(cx - rr)} ${n(cy + m)} ${n(cx - rr)} ${n(cy)} c ${n(cx - rr)} ${n(cy - m)} ${n(cx - m)} ${n(cy - rr)} ${n(cx)} ${n(cy - rr)} c ${n(cx + m)} ${n(cy - rr)} ${n(cx + rr)} ${n(cy - m)} ${n(cx + rr)} ${n(cy)} c S`); }
        else if (e.t === 'solid') { const a = FILLED[l] ?? 0.4; c.push(`q /GS${Math.round(a * 100)} gs ` + e.q.map((p, i) => `${X(p[0])} ${Y(p[1])} ${i ? 'l' : 'm'}`).join(' ') + ' h f Q'); }
        else if (e.t === 'text') {
          const sz = e.h / k * pt * 1.0, wd = textW(e.s) * sz * 0.85, r2 = e.rot * Math.PI / 180, cs = Math.cos(r2), sn = Math.sin(r2);
          const dx = e.al === 1 ? -wd / 2 : e.al === 2 ? -wd : 0, dy = e.va === 2 ? -sz * 0.35 : 0;
          const px = tx(e.p[0]) * pt + dx * cs - dy * sn, py = (H - ty(e.p[1])) * pt + dx * sn + dy * cs;
          c.push(`BT /F1 ${n(sz)} Tf 85 Tz ${n(cs)} ${n(sn)} ${n(-sn)} ${n(cs)} ${n(px)} ${n(py)} Tm (${pdfStr(e.s)}) Tj ET`);
        }
      }
    }
    const content = c.join('\n');
    const alphas = [...new Set(E.filter(e => e.t === 'solid').map(e => Math.round((FILLED[e.l] ?? 0.4) * 100)))];
    const objs = [];
    objs.push('<< /Type /Catalog /Pages 2 0 R >>');
    objs.push('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(W * pt)} ${n(H * pt)}] /Resources << /Font << /F1 5 0 R >> /ExtGState << ${alphas.map(a => `/GS${a} << /ca ${a / 100} >>`).join(' ')} >> >> /Contents 4 0 R >>`);
    const bytes = new TextEncoder().encode(content);   // turinys – tik ASCII (raidės užkoduotos aštuntainiais kodais)
    objs.push(`<< /Length ${bytes.length} >>\nstream\n${content}\nendstream`);
    objs.push(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding << /Type /Encoding /BaseEncoding /WinAnsiEncoding /Differences [128 ${EXT.map(x => '/' + x[1]).join(' ')}] >> >>`);
    let pdf = '%PDF-1.4\n'; const offs = [];
    objs.forEach((o, i) => { offs.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = pdf.length;
    pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return new TextEncoder().encode(pdf);
  }

  const EN = ([lo, la]) => toLKS94(lo, la);
  const ringsOf = g => { g = g?.geometry || g; if (!g) return []; return g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []; };
  const linesOf = g => { g = g?.geometry || g; if (!g) return []; return g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : g.type === 'Polygon' ? g.coordinates : g.type === 'MultiPolygon' ? g.coordinates.flat() : []; };
  const clip = (geom, area) => { try { return turf.intersect(turf.featureCollection([turf.feature(geom.geometry || geom), area])); } catch { return null; } };
  const clipLine = (coords, area) => { try { const ln = turf.lineString(coords); if (turf.booleanWithin(ln, area)) return [coords]; const sp = turf.lineSplit(ln, turf.polygonToLine(area)); return (sp.features.length ? sp.features : [ln]).filter(s => { const c = turf.along(s, turf.length(s) / 2); return turf.booleanPointInPolygon(c, area); }).map(s => s.geometry.coordinates); } catch { return []; } };
  const midOf = pts => { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); let acc = 0; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (acc + d >= L / 2) { const u = (L / 2 - acc) / (d || 1), a = pts[i - 1], b = pts[i]; let rot = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; if (rot > 90) rot -= 180; if (rot < -90) rot += 180; return { p: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], rot, L }; } acc += d; } return { p: pts[0], rot: 0, L }; };

  function sheet(o, { size = 'A3', view = 'visi', formats = ['dxf', 'svg', 'pdf'] } = {}) {
    const { lidar = false, lidarYear = '', poly, props = {}, name = '', area, mesh, ground, buildings = [], lines = [], osm = [], zones = [], nets = {}, trees = [], noise = [], areas = [], points = [], sections = [], date = new Date() } = o;
    const V = VIEWS[view] || VIEWS.visi, [SW, SH] = SHEETS[size] || SHEETS.A3, PAN = PANEL[size] || 95;
    const allow = V.all ? null : new Set(V.layers);
    const layersOn = nm => V.all ? (LMAP.get(nm)?.[2] ?? 1) === 1 : true;
    // ---------- mastelis: sklypas su aplinka telpa žemėlapio lauke ----------
    const MAPW = SW - 25 - PAN, MAPH = SH - 20;
    const pc = turf.bbox(poly), pcs = [[pc[0], pc[1]], [pc[2], pc[1]], [pc[2], pc[3]], [pc[0], pc[3]]].map(EN);
    const px0 = Math.min(...pcs.map(c => c[0])), px1 = Math.max(...pcs.map(c => c[0])), py0 = Math.min(...pcs.map(c => c[1])), py1 = Math.max(...pcs.map(c => c[1]));
    const sz = Math.max(px1 - px0, py1 - py0), mg = Math.max(15, V.ctx * sz);
    const eb = turf.bbox(area), ecs = [[eb[0], eb[1]], [eb[2], eb[3]]].map(EN);
    const X0 = Math.max(px0 - mg, ecs[0][0]), X1 = Math.min(px1 + mg, ecs[1][0]), Y0 = Math.max(py0 - mg, ecs[0][1]), Y1 = Math.min(py1 + mg, ecs[1][1]);
    // stambiausias mastelis, kuriame telpa sklypas su bent nedidele aplinka; likęs laukas užpildomas aplinka (kiek jos surinkta)
    const need = Math.max(8, 0.08 * sz), fits = (s, w, h) => w * 1000 / s <= MAPW && h * 1000 / s <= MAPH;
    const scale = SCALES.find(s => fits(s, px1 - px0 + 2 * need, py1 - py0 + 2 * need) && (s >= 500 || fits(s, X1 - X0, Y1 - Y0))) || SCALES[SCALES.length - 1];
    const k = scale / 1000, th = 2.5 * k, cx = (px0 + px1) / 2, cy = (py0 + py1) / 2;
    const m0 = [cx - MAPW / 2 * k, cy - MAPH / 2 * k], m1 = [cx + MAPW / 2 * k, cy + MAPH / 2 * k];
    const P = (x, y) => [m0[0] + x * k, m0[1] + y * k];   // mm nuo žemėlapio lauko apatinio kairiojo kampo → modelis
    const w = Rec(allow, [m0[0], m0[1], m1[0], m1[1]]);
    // apkarpymui – lapo žemėlapio laukas (WGS84 stačiakampis, apimantis lauką), ne buferio forma (kitaip zonos gautų apvalius kampus)
    const fc = [m0, [m1[0], m0[1]], m1, [m0[0], m1[1]]].map(fromEN);
    const cut = turf.bboxPolygon([Math.min(...fc.map(c => c[0])), Math.min(...fc.map(c => c[1])), Math.max(...fc.map(c => c[0])), Math.max(...fc.map(c => c[1]))]);

    // ---------- turinys ----------
    let iv = null;
    const wantContours = !allow || allow.has('HORIZONTALES') || allow.has('HORIZ_PAGRINDINES');
    if (wantContours && mesh?.pos?.length && window.modelExport?.contours) {
      const c = modelExport.contours(mesh); iv = c.iv; let labels = 0;
      for (const ln of c.lines) {
        const pts = ln.pts.map(([x, y]) => [x + mesh.E0, y + mesh.N0]); const major = modelExport.isMajor(ln.z, c.iv);
        if (!major && allow && !allow.has('HORIZONTALES')) continue;
        w.poly(major ? 'HORIZ_PAGRINDINES' : 'HORIZONTALES', pts);
        if (!major && allow && allow.has('HORIZONTALES') && !allow.has('HORIZ_ZYMES')) continue;
        const every = (major ? 60 : 90) * k; let acc = every * 0.4;
        for (let i = 1; i < pts.length && labels < 1500; i++) { acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (acc < every) continue; acc = 0; labels++;
          const a = pts[i - 1], b = pts[i]; let rot = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; if (rot > 90) rot -= 180; if (rot < -90) rot += 180;
          w.text('HORIZ_ZYMES', [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], th * 0.72, fmtN(ln.z, ln.z % 1 ? 2 : 0), { rot, al: 1, va: 2 }); }
      }
    }
    const parcels = new Map();
    for (const ln of lines) {
      const pts = ln.pts.map(p => [p[0], p[1]]);
      if (ln.layer === 'SKLYPAI') { w.poly('KAIMYNINIAI_SKLYPAI', pts); const nr = (ln.name || '').replace(/^Sklypas\s*/, ''); if (nr) { const a = parcels.get(nr) || []; a.push(...pts); parcels.set(nr, a); } }
      else if (ln.layer === 'KELIU_KRASTAI') w.poly('GATVIU_KRASTAI', pts);
      else if (ln.layer === 'KELIU_ASYS') { w.poly('GATVES_ASYS', pts); const m = midOf(pts); if (ln.name && m.L > 30 * k) w.text('GATVIU_PAVADINIMAI', m.p, th, ln.name, { rot: m.rot, al: 1, va: 2 }); }
      else if (/TAK/.test(ln.layer)) w.poly('GATVIU_KRASTAI', pts);
      else if (/VAND/.test(ln.layer)) w.poly('VANDUO', pts);
    }
    for (const [nr, pts] of parcels) { if (nr === props.cadastral_number) continue; const c = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]); w.text('KADASTRO_NR', c, th * 0.72, nr, { al: 1, va: 2 }); }
    for (const e of osm) {
      const t = e.tags || {}; if (!e.geometry || e.geometry.length < 2) continue;
      const lay = t.railway === 'rail' || t.railway === 'light_rail' ? 'GELEZINKELIAI' : t.waterway || t.natural === 'water' ? 'VANDUO' : null; if (!lay || (allow && !allow.has(lay))) continue;
      for (const part of clipLine(e.geometry.map(p => [p.lon, p.lat]), cut)) w.poly(lay, part.map(EN), false);
    }
    for (const b of buildings) {
      const rs = ringsOf(b.geom); if (!rs.length) continue;
      let any = false;
      for (const p of rs) for (const r of p) { const e = r.map(EN); if (e.some(([E, N]) => E >= m0[0] && E <= m1[0] && N >= m0[1] && N <= m1[1])) { w.poly('PASTATAI', e, true); any = true; } }
      const h = b.p?.hm ?? b.p?.h ?? b.h; if (!any || !h || (allow && !allow.has('PASTATU_AUKSCIAI'))) continue;
      try { const c = EN(turf.pointOnFeature(turf.feature(b.geom)).geometry.coordinates); w.text('PASTATU_AUKSCIAI', c, th * 0.68, fmtN(h, 1) + ' m', { al: 1, va: 2 }); } catch {}
    }
    const ZL = { el: 'APSAUGOS_ZONA_ELEKTRA', gas: 'APSAUGOS_ZONA_DUJOS', road: 'APSAUGOS_ZONA_KELIAI', rail: 'APSAUGOS_ZONA_GELEZINKELIS' };
    for (const z of zones) {
      const lay = ZL[z.kind] || 'APSAUGOS_ZONA_KELIAI'; if (allow && !allow.has(lay)) continue;
      const g = clip(z.zone, cut); if (!g) continue;
      for (const p of ringsOf(g)) for (const r of p) w.poly(lay, r.map(EN), true);
      try { const c = EN(turf.pointOnFeature(g).geometry.coordinates); w.text('APSAUGOS_ZONU_UZRASAI', c, th * 0.8, `${z.name || ''} – apsaugos zona ${z.width} m`, { al: 1, va: 2 }); } catch {}
    }
    for (const a of areas) {
      if (allow && !allow.has(a.layer)) continue;
      let g = null; try { g = clip(turf.feature(a.geom), cut); } catch {} if (!g) continue;
      for (const p of ringsOf(g)) for (const r of p) w.poly(a.layer, r.map(EN), true);
      if (!a.label) continue;
      // užrašas – toje ploto dalyje, kuri matoma lape
      try { const c = EN(turf.pointOnFeature(g).geometry.coordinates);
        w.text(a.textLayer || (a.layer === 'FUNKCINES_ZONOS' ? 'FUNKCINIU_ZONU_UZRASAI' : 'ZONU_UZRASAI_KITI'), c, th * 0.8, a.label, { al: 1, va: 2 }); } catch {}
    }
    for (const p of points) {
      if (allow && !allow.has(p.layer)) continue;
      const c = EN(p.c);
      if (p.mark) { const r = 1.2 * k; w.poly(p.layer, [[c[0] - r, c[1] - r], [c[0] + r, c[1] - r], [c[0] + r, c[1] + r], [c[0] - r, c[1] + r]], true); }
      if (p.label) w.text(p.layer, p.mark ? [c[0] + 2 * k, c[1] + 1 * k] : c, th * (p.mark ? 0.75 : 0.68), p.label, p.mark ? {} : { al: 1, va: 2 });
    }
    for (const q of sections) {
      const a = EN(q.a), b = EN(q.b), L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!(L > 0)) continue;
      const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, nx = -uy, ny = ux, t = 4 * k;
      w.line('PJUVIU_LINIJOS', a, b);
      for (const [p, s2, lb] of [[a, -1, q.lab], [b, 1, q.lab + '′']]) {
        w.line('PJUVIU_LINIJOS', [p[0] - nx * t, p[1] - ny * t], [p[0] + nx * t, p[1] + ny * t]);
        w.text('PJUVIU_LINIJOS', [p[0] + ux * s2 * 3 * k + nx * 4 * k, p[1] + uy * s2 * 3 * k + ny * 4 * k], th * 1.4, lb, { al: 1, va: 2 });
      }
    }
    if (!allow || allow.has('TINKLAI_ELEKTRA')) for (const f of nets.el || []) for (const c of linesOf(f)) for (const part of clipLine(c, cut)) { const e = part.map(EN); w.poly('TINKLAI_ELEKTRA', e); const m = midOf(e); if (m.L > 40 * k) w.text('TINKLU_UZRASAI', m.p, th * 0.8, `${f.properties?.v || ''} kV${f.properties?.u ? ' (požeminė)' : ''}`, { rot: m.rot, al: 1, va: 2 }); }
    if (!allow || allow.has('TINKLAI_DUJOS')) for (const f of nets.gas || []) for (const c of linesOf(f)) for (const part of clipLine(c, cut)) { const e = part.map(EN); w.poly('TINKLAI_DUJOS', e); const m = midOf(e); if (m.L > 40 * k) w.text('TINKLU_UZRASAI', m.p, th * 0.8, 'Dujotiekis', { rot: m.rot, al: 1, va: 2 }); }
    if (!allow || allow.has('MEDZIAI')) for (const t of trees) { const c = EN(t.c); w.circle('MEDZIAI', c, Math.max(0.8, t.r)); w.circle('MEDZIAI', c, 0.25); if (t.h) w.text('MEDZIU_AUKSCIAI', [c[0] + 0.3, c[1] + 0.3], th * 0.6, fmtN(t.h, 0)); }
    if (!allow || allow.has('TRIUKSMAS_LDVN')) for (const s of noise) { if (s.i !== 'd') continue; for (const p of ringsOf(s.g)) for (const r of p) w.poly('TRIUKSMAS_LDVN', r.map(EN), true); try { const c = EN(turf.pointOnFeature(s.g).geometry.coordinates); w.text('TRIUKSMAS_LDVN', c, th * 0.7, s.v + ' dB', { al: 1, va: 2 }); } catch {} }
    // aukščių žymos (topo planas): tinklelis kas ~16 mm lape, ne ant pastatų; aukštis – iš LiDAR reljefo
    if (ground && allow && allow.has('AUKSCIU_ZYMES')) {
      const stp = 16 * k, bl = buildings.map(b => { try { return turf.feature(b.geom); } catch { return null; } }).filter(Boolean);
      const blBox = bl.map(b => turf.bbox(b));
      let n = 0;
      for (let N = Math.ceil(m0[1] / stp) * stp + stp / 2; N < m1[1] && n < 900; N += stp) for (let E = Math.ceil(m0[0] / stp) * stp + stp / 2; E < m1[0] && n < 900; E += stp) {
        const ll = fromEN([E, N]); if (!turf.booleanPointInPolygon(ll, area)) continue;
        if (bl.some((b, i) => ll[0] >= blBox[i][0] && ll[0] <= blBox[i][2] && ll[1] >= blBox[i][1] && ll[1] <= blBox[i][3] && turf.booleanPointInPolygon(ll, b))) continue;
        const z = ground(ll[0], ll[1]); if (!Number.isFinite(z)) continue; n++;
        w.circle('AUKSCIU_TASKAI', [E, N], 0.35 * k);
        w.text('AUKSCIU_ZYMES', [E + 0.9 * k, N + 0.4 * k], th * 0.72, fmtN(z, 2));
      }
    }
    if (ground && (!allow || allow.has('NUOLYDIS_10_20') || allow.has('NUOLYDIS_VIRS_20'))) {
      const pb = turf.bbox(poly), stp = Math.max(1, Math.min(10, Math.sqrt(turf.area(poly)) / 60)), dLon = stp / (111320 * Math.cos(pb[1] * Math.PI / 180)), dLat = stp / 110540;
      let n = 0;
      for (let la = pb[1] + dLat / 2; la < pb[3] && n < 20000; la += dLat) for (let lo = pb[0] + dLon / 2; lo < pb[2]; lo += dLon) {
        if (!turf.booleanPointInPolygon([lo, la], poly)) continue; n++;
        const zx = (ground(lo + dLon / 2, la) - ground(lo - dLon / 2, la)) / stp, zy = (ground(lo, la + dLat / 2) - ground(lo, la - dLat / 2)) / stp, sl = Math.hypot(zx, zy) * 100;
        if (!(sl >= 10)) continue;
        const [E, N] = EN([lo, la]), h2 = stp / 2;
        w.solid(sl > 20 ? 'NUOLYDIS_VIRS_20' : 'NUOLYDIS_10_20', [E - h2, N - h2], [E + h2, N - h2], [E + h2, N + h2], [E - h2, N + h2]);
      }
    }
    let buildA = null;
    try {
      let free = turf.feature(poly.geometry || poly);
      for (const z of zones) { const d = turf.difference(turf.featureCollection([free, turf.feature(z.zone.geometry || z.zone)])); free = d || null; if (!free) break; }
      if (free) { const inner = turf.buffer(free, -0.003, { units: 'kilometers' }); if (inner && turf.area(inner) > 5) {
        buildA = turf.area(inner);
        for (const p of ringsOf(inner)) { const rs = p.map(r => r.map(EN)); rs.forEach(r => w.poly('STATYBOS_ZONA', r, true)); w.hatch('STATYBOS_ZONA_UZPILDAS', rs, 4 * k, 45); }
      } }
    } catch (e) { console.warn('statybos zona', e); }
    const corners = [], cornerBoxes = [];
    for (const p of ringsOf(poly)) {
      const r = p[0].map(EN); w.poly('SKLYPO_RIBA', r, true);
      const pts = r.slice(0, -1).filter((q, i, a) => i === 0 || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > 0.05);
      const cxp = pts.reduce((a, q) => a + q[0] / pts.length, 0), cyp = pts.reduce((a, q) => a + q[1] / pts.length, 0);
      pts.forEach((q, i) => {
        const nr = corners.length + 1, nx = pts[(i + 1) % pts.length], d = Math.hypot(nx[0] - q[0], nx[1] - q[1]);
        corners.push({ nr, E: q[0], N: q[1], d });
        const dx = q[0] - cxp, dy = q[1] - cyp, dl = Math.hypot(dx, dy) || 1;
        w.circle('SKLYPO_KAMPAI', q, 0.6 * k); w.text('SKLYPO_KAMPAI', [q[0] + dx / dl * 3 * k, q[1] + dy / dl * 3 * k], th, String(nr), { al: 1, va: 2 });
        cornerBoxes.push([q[0] - 0.8 * k, q[1] - 0.8 * k, q[0] + 0.8 * k, q[1] + 0.8 * k]);
        if (d > 6 * k) { let rot = Math.atan2(nx[1] - q[1], nx[0] - q[0]) * 180 / Math.PI; if (rot > 90) rot -= 180; if (rot < -90) rot += 180; const mx = (q[0] + nx[0]) / 2, my = (q[1] + nx[1]) / 2, ox = mx - cxp, oy = my - cyp, ol = Math.hypot(ox, oy) || 1;
          w.text('SKLYPO_KRASTINES', [mx + ox / ol * 1.8 * k, my + oy / ol * 1.8 * k], th * 0.8, fmtN(d), { rot, al: 1, va: 2 }); }
      });
    }
    // užrašai, kurie užliptų ant kitų, praleidžiami (svarbesni lieka); tik įjungtų sluoksnių
    const dropped = w.declutter(layersOn, cornerBoxes);
    const contentUsed = new Set(w.used);

    // ---------- rėmelis, legenda, spaudas ----------
    w.frame(true);
    const R = (lay, a, b) => w.poly(lay, [a, [b[0], a[1]], b, [a[0], b[1]]], true);
    const sheet0 = P(-20, -10), sheet1 = P(MAPW + PAN + 5, MAPH + 10);
    R('REMELIS', sheet0, sheet1); R('REMELIS', m0, m1); R('REMELIS', P(MAPW, 0), P(MAPW + PAN, MAPH));
    const gs = nice((m1[0] - m0[0]) / (MAPW / 50));
    for (let E = Math.ceil(m0[0] / gs) * gs; E < m1[0]; E += gs) {
      for (let N = Math.ceil(m0[1] / gs) * gs; N < m1[1]; N += gs) { w.line('KOORD_TINKLAS', [E - 3 * k, N], [E + 3 * k, N]); w.line('KOORD_TINKLAS', [E, N - 3 * k], [E, N + 3 * k]); }
      w.line('KOORD_TINKLAS', [E, m0[1]], [E, m0[1] + 3 * k]); w.line('KOORD_TINKLAS', [E, m1[1]], [E, m1[1] - 3 * k]);
      w.text('KOORD_TINKLAS', [E, m0[1] - 4 * k], th * 0.72, 'Y ' + E.toFixed(0), { al: 1 });
    }
    for (let N = Math.ceil(m0[1] / gs) * gs; N < m1[1]; N += gs) {
      w.line('KOORD_TINKLAS', [m0[0], N], [m0[0] + 3 * k, N]); w.line('KOORD_TINKLAS', [m1[0], N], [m1[0] - 3 * k, N]);
      w.text('KOORD_TINKLAS', [m0[0] - 2 * k, N], th * 0.72, 'X ' + N.toFixed(0), { rot: 90, al: 1 });
    }
    const na = P(12, MAPH - 25);
    w.poly('REMELIS', [[na[0], na[1] + 14 * k], [na[0] + 4 * k, na[1]], [na[0], na[1] + 4 * k], [na[0] - 4 * k, na[1]]], true);
    w.solid('REMELIS', [na[0], na[1] + 14 * k], [na[0], na[1] + 4 * k], [na[0] + 4 * k, na[1]]);
    w.text('REMELIS', [na[0], na[1] + 16 * k], th * 1.4, 'Š', { al: 1 });
    const sb = nice(MAPW * k / 10), sbp = P(8, 8);
    for (let i = 0; i < 4; i++) { const a = [sbp[0] + i * sb / 2, sbp[1]], b = [sbp[0] + (i + 1) * sb / 2, sbp[1] + 1.5 * k]; R('REMELIS', a, b); if (i % 2 === 0) w.solid('REMELIS', a, [b[0], a[1]], b, [a[0], b[1]]); }
    w.text('REMELIS', [sbp[0], sbp[1] + 3 * k], th * 0.8, '0'); w.text('REMELIS', [sbp[0] + 2 * sb, sbp[1] + 3 * k], th * 0.8, sb * 2 + ' m', { al: 1 });
    // dešinė juosta: legenda (tik lape esantys sluoksniai), ribos taškų koordinatės, spaudas
    const STAMP = 58, px = MAPW + 5, colW = PAN - 10;
    const legend = LAYERS.filter(([nm, , , desc]) => desc && contentUsed.has(nm) && !/HORIZ_ZYMES|AUKSCIU_TASKAI|UZRASAI|AUKSCIAI|KAMPAI|KRASTINES|KADASTRO_NR|PAVADINIMAI|UZPILDAS|ASYS/.test(nm));
    const avail = MAPH - 8 - STAMP - 6, cornerRows = Math.min(corners.length, Math.max(3, Math.floor((avail * 0.42 - 10) / 3.6)));
    const legendBottom = STAMP + 6 + (10 + cornerRows * 3.6 + (corners.length > cornerRows ? 3.6 : 0));
    let y = MAPH - 8;
    w.text('LEGENDA', P(px, y), th * 1.3, 'SUTARTINIAI ŽENKLAI'); y -= 7;
    const maxChars = Math.floor((colW - 13) / (2.1 * 0.62));
    let shown = 0;
    for (const [nm, , on, desc] of legend) {
      if (y < legendBottom + 2) break;
      const a = P(px, y + 1), b = P(px + 10, y + 1);
      if (/NUOLYDIS/.test(nm)) w.solid(nm, a, b, P(px + 10, y + 3), P(px, y + 3));
      else if (nm === 'MEDZIAI') w.circle(nm, P(px + 5, y + 1.5), 1.5 * k);
      else if (nm === 'STATYBOS_ZONA') { R(nm, P(px, y - 0.5), P(px + 10, y + 3)); w.hatch('STATYBOS_ZONA_UZPILDAS', [[P(px, y - 0.5), P(px + 10, y - 0.5), P(px + 10, y + 3), P(px, y + 3), P(px, y - 0.5)]], 1 * k); }
      else if (nm === 'PAVELDAS') R(nm, P(px + 4, y), P(px + 6.4, y + 2.4));
      else if (nm === 'AUKSCIU_ZYMES') { w.circle('AUKSCIU_TASKAI', P(px + 2, y + 1), 0.35 * k); w.text('LEGENDA', P(px + 3, y + 0.2), th * 0.7, '45,12'); }
      else w.line(nm, a, b);
      let t = desc + (V.all && !on ? ' (išjungtas)' : ''); if (t.length > maxChars) t = t.slice(0, maxChars - 1) + '…';
      w.text('LEGENDA', P(px + 13, y), th * 0.84, t); y -= 5; shown++;
    }
    if (shown < legend.length) { w.text('LEGENDA', P(px + 13, y + 1), th * 0.7, `… ir dar ${legend.length - shown} – žr. sluoksnius`); }
    y = legendBottom - 3;
    w.text('KAMPU_KOORDINATES', P(px, y), th * 1.0, 'RIBOS TAŠKŲ KOORDINATĖS (LKS94)'); y -= 5;
    const cw = colW / 88, cX = [0, 8, 36, 64].map(v => v * cw);
    w.text('KAMPU_KOORDINATES', P(px + cX[0], y), th * 0.76, 'Nr.'); w.text('KAMPU_KOORDINATES', P(px + cX[1], y), th * 0.76, 'X (šiaurė)'); w.text('KAMPU_KOORDINATES', P(px + cX[2], y), th * 0.76, 'Y (rytai)'); w.text('KAMPU_KOORDINATES', P(px + cX[3], y), th * 0.76, 'Iki kito, m');
    y -= 1.5; w.line('KAMPU_KOORDINATES', P(px, y), P(px + colW, y)); y -= 4;
    for (const c of corners.slice(0, cornerRows)) { w.text('KAMPU_KOORDINATES', P(px + cX[0], y), th * 0.76, String(c.nr)); w.text('KAMPU_KOORDINATES', P(px + cX[1], y), th * 0.76, fmtN(c.N)); w.text('KAMPU_KOORDINATES', P(px + cX[2], y), th * 0.76, fmtN(c.E)); w.text('KAMPU_KOORDINATES', P(px + cX[3], y), th * 0.76, fmtN(c.d)); y -= 3.6; }
    if (corners.length > cornerRows) w.text('KAMPU_KOORDINATES', P(px, y), th * 0.72, `… dar ${corners.length - cornerRows} taškų – kampai_LKS94.csv`);
    const s0 = MAPW; R('SPAUDAS', P(s0, 0), P(s0 + PAN, STAMP));
    const fit = (t, hm) => { const mx = Math.floor((PAN - 6) / (2.5 * hm * 0.6)); return t.length > mx ? t.slice(0, mx - 1) + '…' : t; };
    const rows = [
      [V.title, 1.6],
      [props.cadastral_number ? `Sklypas ${props.cadastral_number}` : (name || 'Pasirinktas plotas'), 1.1],
      [[props.area_ha ? `${fmtN(props.area_ha, 4)} ha` : `${fmtN(turf.area(poly) / 10000, 4)} ha`, props.purpose].filter(Boolean).join(' · '), 0.82],
      [buildA && (V.all || allow.has('STATYBOS_ZONA')) ? `Galima statybos zona ~${fmtN(buildA, 0)} m² (be SŽNS, 3 m nuo ribų)` : '', 0.76],
      [`Mastelis M 1:${scale}   ·   Lapas ${size}`, 1.0],
      [`LKS94 (EPSG:3346), aukščiai LAS07${iv && (V.all || allow.has('HORIZONTALES') || allow.has('HORIZ_PAGRINDINES')) ? `, horiz. kas ${String(iv).replace('.', ',')} m` : ''}`, 0.76],
      [`Parengta ${date.toISOString().slice(0, 10)} · lt-zemelapis.lt`, 0.76],
      ['Šaltiniai: RC, NŽT GRPK, TPDR, AAA, VSTT, KVR, OSM, LiDAR.', 0.68],
      [view === 'topo' ? `Iš LiDAR (© NŽT${lidarYear ? ', ' + lidarYear + ' m.' : ''}) – orientacinis, ne geodezinė nuotrauka.` : 'Orientacinis planas – ne geodezinė nuotrauka.', 0.68]
    ];
    let yy = STAMP - 6; for (const [t, hm] of rows) { if (t) w.text('SPAUDAS', P(s0 + 3, yy), th * hm, fit(t, hm)); yy -= hm >= 1.5 ? 7 : 5.2; }
    w.line('SPAUDAS', P(s0, STAMP - 9.5), P(s0 + PAN, STAMP - 9.5));

    const ext = [sheet0[0], sheet0[1], sheet1[0], sheet1[1]];
    const S = { W: SW, H: SH, k, tx: x => (x - sheet0[0]) / k, ty: yv => SH - (yv - sheet0[1]) / k };
    const res = { scale, size, view, title: V.title, file: V.file, dropped, legend: legend.length };
    if (formats.includes('dxf')) res.dxf = modelExport.cp1257(toDxf(w.E, ext, layersOn));
    if (formats.includes('svg')) res.svg = toSvg(w.E, S, layersOn);
    if (formats.includes('pdf')) res.pdf = toPdf(w.E, S, layersOn);
    return res;
  }
  // LKS94 → WGS84 (atvirkštinė, užrašų vietai) – per toLKS94 iteracijomis (pakanka metro tikslumo)
  function fromEN([E, N]) {
    let lo = 24 + (E - 500000) / 64000, la = N / 111200;
    for (let i = 0; i < 6; i++) { const [e, n] = toLKS94(lo, la); lo += (E - e) / (111320 * Math.cos(la * Math.PI / 180)); la += (N - n) / 111200; }
    return [lo, la];
  }
  const dxf = o => sheet(o, { size: 'A3', view: 'visi', formats: ['dxf'] }).dxf;
  window.Plan2D = { dxf, sheet, VIEWS, SHEETS, SCALES };
})();
