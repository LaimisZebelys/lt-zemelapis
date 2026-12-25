// Amžiaus piramidės (data/demografija/piramides.json, scripts/piramides.py): Lietuva, apskritys, savivaldybės.
// AgePyramid.load() → Promise; AgePyramid.svg(raktas, {w, cmp}) – SVG eilutė; AgePyramid.stats(raktas) – santraukos rodikliai.
window.AgePyramid = (() => {
  let D = null, P = null;
  const load = () => D ? Promise.resolve(D) : (P = P || fetch('data/demografija/piramides.json?v=' + (window.APP_V || '')).then(r => r.json()).then(j => (D = j)).catch(() => null));
  const has = k => !!D?.d?.[k];
  const sum = a => a.reduce((x, y) => x + y, 0);
  const nf = (v, d = 0) => Number(v).toLocaleString('lt-LT', { minimumFractionDigits: d, maximumFractionDigits: d });
  function stats(k) {
    const r = D?.d?.[k]; if (!r) return null;
    const t = r.m.map((v, i) => v + r.f[i]), T = sum(t);
    const kids = t[0] + t[1] + t[2], old = sum(t.slice(13)), work = T - kids - old;
    // mediana iš 5 m. grupių (tiesinė interpoliacija grupės viduje)
    let acc = 0, med = null;
    for (let i = 0; i < t.length; i++) { if (acc + t[i] >= T / 2) { med = i * 5 + (T / 2 - acc) / t[i] * 5; break; } acc += t[i]; }
    const t0 = r.m0.map((v, i) => v + r.f0[i]), T0 = sum(t0);
    return { T, men: sum(r.m), women: sum(r.f), kids: kids / T * 100, old: old / T * 100, dep: (kids + old) / work * 100, med, T0, old0: sum(t0.slice(13)) / T0 * 100, y: D.y, y0: D.y0 };
  }
  // Piramidė: vyrai kairėje, moterys dešinėje, dalis nuo visų gyventojų (%); kontūras – prieš 10 m.; punktyras – Lietuva (jei cmp)
  function svg(k, o = {}) {
    const r = D?.d?.[k]; if (!r) return '';
    const W = o.w || 320, rowH = o.rowH || 11, n = 18, top = 16, H = top + n * rowH + 18, mid = W / 2, lab = 44;
    const T = sum(r.m) + sum(r.f), T0 = sum(r.m0) + sum(r.f0);
    const L = D.d.LT, TL = sum(L.m) + sum(L.f), cmp = o.cmp !== false && k !== 'LT';
    const sh = (a, tot) => a.map(v => v / tot * 100);
    const m = sh(r.m, T), f = sh(r.f, T), m0 = sh(r.m0, T0), f0 = sh(r.f0, T0), lm = sh(L.m, TL), lf = sh(L.f, TL);
    const mx = Math.max(...m, ...f, ...m0, ...f0, ...(cmp ? [...lm, ...lf] : [])) * 1.05;
    const sc = v => v / mx * (mid - lab / 2 - 4);
    const y = i => top + (n - 1 - i) * rowH;
    let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px;display:block;font:9px system-ui,sans-serif" role="img" aria-label="Amžiaus piramidė">`;
    s += `<text x="${mid - lab / 2 - 4}" y="10" text-anchor="end" fill="#4a7fc1" font-weight="600">Vyrai ${nf(sum(r.m) / T * 100, 1)} %</text><text x="${mid + lab / 2 + 4}" y="10" fill="#d0604f" font-weight="600">Moterys ${nf(sum(r.f) / T * 100, 1)} %</text>`;
    for (let i = 0; i < n; i++) {
      const yy = y(i), h = rowH - 2;
      s += `<rect x="${mid - lab / 2 - sc(m[i])}" y="${yy}" width="${sc(m[i])}" height="${h}" fill="#4a7fc1" opacity=".85"><title>${D.g[i]} m. vyrai: ${nf(r.m[i])} (${nf(m[i], 1)} %)</title></rect>`;
      s += `<rect x="${mid + lab / 2}" y="${yy}" width="${sc(f[i])}" height="${h}" fill="#d0604f" opacity=".85"><title>${D.g[i]} m. moterys: ${nf(r.f[i])} (${nf(f[i], 1)} %)</title></rect>`;
      if (i % 2 === 0 || rowH >= 12) s += `<text x="${mid}" y="${yy + h - 1}" text-anchor="middle" fill="currentColor" opacity=".75">${D.g[i]}</text>`;
    }
    const path = (a, side) => a.map((v, i) => { const x = side < 0 ? mid - lab / 2 - sc(v) : mid + lab / 2 + sc(v); return `${i ? 'L' : 'M'}${x.toFixed(1)},${(y(i) + rowH - 2).toFixed(1)}L${x.toFixed(1)},${y(i).toFixed(1)}`; }).join('');
    s += `<path d="${path(m0, -1)}" fill="none" stroke="currentColor" stroke-width="1.2" opacity=".7"/><path d="${path(f0, 1)}" fill="none" stroke="currentColor" stroke-width="1.2" opacity=".7"/>`;
    if (cmp) s += `<path d="${path(lm, -1)}" fill="none" stroke="#f2b705" stroke-width="1.2" stroke-dasharray="2 2"/><path d="${path(lf, 1)}" fill="none" stroke="#f2b705" stroke-width="1.2" stroke-dasharray="2 2"/>`;
    s += `<text x="${mid}" y="${H - 4}" text-anchor="middle" fill="currentColor" opacity=".7">${D.y} m. pradžia · linija – ${D.y0} m.${cmp ? ' · geltonas punktyras – Lietuva' : ''}</text></svg>`;
    return s;
  }
  return { load, has, svg, stats, src: () => D?.src || '' };
})();
