// Legendų langelis dešinėje viršuje: kiekvienas įjungtas sluoksnis prideda savo skiltį.
// Langelį galima suskleisti (įsimenama), o kiekvienoje skiltyje „Kas tai?“ – paprastas paaiškinimas.
(function () {
  const sections = new Map();
  let box;
  const collapsed = () => localStorage.getItem('ltz-legend-collapsed') === '1';
  // naudotojo pasirinkta tvarka: sąraše pirmas – žemėlapyje viršuje (virš automatinės tvarkos)
  let prio = (() => { try { return JSON.parse(localStorage.getItem('ltz-layer-prio')) || []; } catch { return []; } })();
  const savePrio = () => { localStorage.setItem('ltz-layer-prio', JSON.stringify(prio)); document.dispatchEvent(new CustomEvent('legend-order')); };
  // „×“ – išjungia sluoksnį tiesiai legendoje: atžymimi meniu valdikliai (tie patys, kuriais sluoksnis įjungtas)
  const OFF = { plan: '[data-plan]', bld: '#bld3d', stat: '#statClear', relief: '#reliefColor', el: '#elOn', net: '[data-net]', osm: '[data-osm]',
    osmr: '#lyr-osmr', kd: '#lyr-danga', gat: '#lyr-gatves', lidar: '#lyr-lidar-rel, #lyr-lidar-bld, #lyr-lidar-med', szns: '#lyr-szns' };
  const offSel = k => k.startsWith('geo:') ? `[data-geo="${k.slice(4)}"]` : k.startsWith('tem:') ? `[data-tem="${k.slice(4)}"], .tem-chip.on[data-chip="${k.slice(4)}"]` : OFF[k];
  function turnOff(k) {
    const s = sections.get(k);
    if (typeof s?.off === 'function') return s.off();
    const sel = offSel(k); if (!sel) return;
    for (const el of document.querySelectorAll(sel)) {
      if (el.matches('input[type=checkbox]')) { if (el.checked) { el.checked = false; el.dispatchEvent(new Event('change', { bubbles: true })); } }
      else if (el.matches('button')) el.click();
    }
    if (sections.has(k) && !s?.el) { sections.delete(k); render(); }  // jei modulis pats nepašalino
  }
  const xBtn = (k, s) => (s.off || offSel(k)) ? `<button class="ld-x" data-ld-off="${k}" title="Išjungti sluoksnį" aria-label="Išjungti sluoksnį">×</button>` : '';
  const ordBtns0 = (k, s) => s.match ? `<span class="ld-ord"><button data-ld-up="${k}" title="Rodyti virš kitų sluoksnių" aria-label="Į viršų">▲</button><button data-ld-down="${k}" title="Rodyti po kitais sluoksniais" aria-label="Į apačią">▼</button></span>` : '';
  const ordBtns = (k, s) => `<span class="ld-tools">${ordBtns0(k, s)}${xBtn(k, s)}</span>`;
  // ---- ryškumas kiekvienoje skiltyje ----
  // skiltis gali turėti savo valdiklį (opacity: {get, set}); kitaip – bendras daugiklis visiems jos sluoksniams žemėlapyje
  let map = null;
  let opK = (() => { try { return JSON.parse(localStorage.getItem('ltz-ld-op')) || {}; } catch { return {}; } })();
  const PROPS = { fill: ['fill-opacity'], line: ['line-opacity'], circle: ['circle-opacity', 'circle-stroke-opacity'], symbol: ['icon-opacity', 'text-opacity'],
    raster: ['raster-opacity'], heatmap: ['heatmap-opacity'], 'fill-extrusion': ['fill-extrusion-opacity'], 'color-relief': ['color-relief-opacity'] };
  const base = new Map(), lastSet = new Map();
  const mul = (v, k) => {
    if (typeof v === 'number') return Math.round(v * k * 1000) / 1000;
    if (Array.isArray(v) && v[0] === 'interpolate') return [...v.slice(0, 3), ...v.slice(3).map((x, i) => i % 2 ? mul(x, k) : x)];
    if (Array.isArray(v) && v[0] === 'step') return [v[0], v[1], mul(v[2], k), ...v.slice(3).map((x, i) => i % 2 ? mul(x, k) : x)];
    return ['*', k, v];
  };
  const opVal = (k, s) => s.opacity ? s.opacity.get() : (opK[k] ?? 1);
  function applyGeneric(k) {
    const s = sections.get(k); if (!map || !s?.match || s.opacity) return;
    const f = opK[k] ?? 1, re = new RegExp(s.match);
    for (const l of map.getStyle()?.layers || []) {
      if (!re.test(l.id) && !re.test(l.source || '')) continue;
      for (const p of PROPS[l.type] || []) {
        const key = l.id + '|' + p, cur = map.getPaintProperty(l.id, p);
        // jei modulis pats pakeitė ryškumą (pvz. perpiešus spalvas) – tai nauja bazė
        if (!base.has(key) || JSON.stringify(cur) !== JSON.stringify(lastSet.get(key))) { if (f === 1 && !base.has(key)) continue; base.set(key, cur ?? 1); }
        const v = f === 1 ? base.get(key) : mul(base.get(key), f);
        try { map.setPaintProperty(l.id, p, v); lastSet.set(key, map.getPaintProperty(l.id, p)); } catch { /* išraiška su masteliu viduje – paliekam */ }
      }
    }
  }
  const opRow = (k, s) => (s.opacity || s.match) ? `<div class="ld-op"><span>Ryškumas</span><input type="range" min="0.1" max="1" step="0.05" value="${opVal(k, s)}" data-ld-op="${k}" aria-label="Ryškumas"><output>${Math.round(opVal(k, s) * 100)} %</output></div>` : '';
  document.addEventListener('input', e => {
    const k = e.target.dataset?.ldOp; if (!k) return;
    const s = sections.get(k), v = +e.target.value; if (!s) return;
    e.target.nextElementSibling.textContent = Math.round(v * 100) + ' %';
    if (s.opacity) s.opacity.set(v);
    else { opK[k] = v; localStorage.setItem('ltz-ld-op', JSON.stringify(opK)); applyGeneric(k); }
  });
  let render = function () {
    box ||= document.getElementById('legendDock');
    if (!box) return;
    box.hidden = !sections.size;
    if (!sections.size) return;
    const c = collapsed();
    box.classList.toggle('collapsed', c);
    box.innerHTML = `<header><b>Legenda</b><span class="ld-n">${sections.size > 1 ? sections.size : ''}</span>
        <button class="iconbtn" data-ld="toggle" aria-label="${c ? 'Išskleisti legendą' : 'Suskleisti legendą'}" title="${c ? 'Išskleisti' : 'Suskleisti'}">${c ? '▾' : '▴'}</button></header>
      ${c ? '' : [...sections.entries()].sort((a, b) => rank(a[0]) - rank(b[0])).map(([k, s]) => `<details class="ld-sec" data-k="${k}" ${s.closed ? '' : 'open'}><summary>${typeof s.title === 'function' ? s.title() : s.title}${ordBtns(k, s)}</summary>${opRow(k, s)}${s.el ? `<div class="ld-el" data-el="${k}"></div>` : s.html || ''}
        ${s.about ? `<details class="ld-about"><summary>Kas tai?</summary><p>${s.about}</p></details>` : ''}</details>`).join('')}`;
  }
  const mountEls = () => { for (const [k, s] of sections) if (s.el) { const ph = box.querySelector(`.ld-el[data-el="${CSS.escape(k)}"]`); if (ph) ph.appendChild(s.el); } };
  const rank = k => { const i = prio.indexOf(k); return i < 0 ? 1e3 : i; };
  const render0 = render;
  // suskleidus legendą perimti elementai (rinkimų, statistikos ir kt.) laikomi paslėptoje dėžutėje – kitaip jie liktų matomi senoje vietoje
  const parking = document.createElement('div'); parking.hidden = true; parking.id = 'ldParking';
  render = function () {
    render0();
    if (box && !collapsed()) mountEls();
    else { if (!parking.isConnected) document.body.appendChild(parking); for (const s of sections.values()) if (s.el && s.el.parentNode !== parking) parking.appendChild(s.el); }
  };
  document.addEventListener('click', e => {
    const off = e.target.closest('[data-ld-off]')?.dataset.ldOff;
    if (off) { e.preventDefault(); e.stopPropagation(); turnOff(off); return; }
    const up = e.target.closest('[data-ld-up]')?.dataset.ldUp, dn = e.target.closest('[data-ld-down]')?.dataset.ldDown;
    if (up || dn) {
      e.preventDefault(); e.stopPropagation();
      const k = up || dn; prio = prio.filter(x => x !== k && x !== '~' + k);
      if (up) prio.unshift(k); else prio.push('~' + k); // „~“ – žemiau automatinės tvarkos
      savePrio(); render(); return;
    }
    if (e.target.closest('[data-ld="toggle"]')) { localStorage.setItem('ltz-legend-collapsed', collapsed() ? '0' : '1'); render(); }
  });
  document.addEventListener('toggle', e => {
    const d = e.target; if (!d.classList?.contains('ld-sec')) return;
    const s = sections.get(d.dataset.k); if (s) s.closed = !d.open;
  }, true);
  window.LegendDock = {
    set(key, s) { const old = sections.get(key); sections.set(key, { ...s, closed: old?.closed }); render(); document.dispatchEvent(new CustomEvent('legend-order')); },
    remove(key) { if (sections.delete(key)) render(); },
    // esamas legendos elementas (pvz. planų, pastatų, statistikos) perkeliamas į šį langelį; rodomas, kol elementas nepaslėptas
    adopt(el, { key, title, match, opacity }) {
      if (!el) return;
      const home = el.parentNode;
      const sync = () => {
        if (!el.hidden) { if (!sections.has(key)) { sections.set(key, { title, el, match, opacity }); render(); document.dispatchEvent(new CustomEvent('legend-order')); } }
        else if (sections.has(key)) { sections.delete(key); home?.appendChild(el); render(); }
      };
      new MutationObserver(sync).observe(el, { attributes: true, attributeFilter: ['hidden'] }); sync();
    },
    // sluoksnio tvarkos pakeitimas: +n – kelti virš (didesnis – aukščiau), −n – nuleisti žemiau automatinės tvarkos, 0 – automatiškai
    setMap(m) { map = m; let t; map.on('styledata', () => { clearTimeout(t); t = setTimeout(() => { for (const k of sections.keys()) if ((opK[k] ?? 1) !== 1) applyGeneric(k); }, 80); }); },
    rankOf(layer) {
      for (const [k, s] of sections) {
        if (!s.match) continue;
        const re = new RegExp(s.match); if (!re.test(layer.id) && !re.test(layer.source || '')) continue;
        const i = prio.indexOf(k), j = prio.indexOf('~' + k);
        if (i >= 0) return 1000 - i; if (j >= 0) return -1; return 0;
      }
      return 0;
    }
  };
})();
