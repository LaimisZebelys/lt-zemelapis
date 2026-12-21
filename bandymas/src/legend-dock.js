// Legendų langelis dešinėje viršuje: kiekvienas įjungtas sluoksnis prideda savo skiltį.
// Langelį galima suskleisti (įsimenama), o kiekvienoje skiltyje „Kas tai?“ – paprastas paaiškinimas.
(function () {
  const sections = new Map();
  let box;
  const collapsed = () => localStorage.getItem('ltz-legend-collapsed') === '1';
  // naudotojo pasirinkta tvarka: sąraše pirmas – žemėlapyje viršuje (virš automatinės tvarkos)
  let prio = (() => { try { return JSON.parse(localStorage.getItem('ltz-layer-prio')) || []; } catch { return []; } })();
  const savePrio = () => { localStorage.setItem('ltz-layer-prio', JSON.stringify(prio)); document.dispatchEvent(new CustomEvent('legend-order')); };
  const ordBtns = (k, s) => s.match ? `<span class="ld-ord"><button data-ld-up="${k}" title="Rodyti virš kitų sluoksnių" aria-label="Į viršų">▲</button><button data-ld-down="${k}" title="Rodyti po kitais sluoksniais" aria-label="Į apačią">▼</button></span>` : '';
  let render = function () {
    box ||= document.getElementById('legendDock');
    if (!box) return;
    box.hidden = !sections.size;
    if (!sections.size) return;
    const c = collapsed();
    box.classList.toggle('collapsed', c);
    box.innerHTML = `<header><b>Legenda</b><span class="ld-n">${sections.size > 1 ? sections.size : ''}</span>
        <button class="iconbtn" data-ld="toggle" aria-label="${c ? 'Išskleisti legendą' : 'Suskleisti legendą'}" title="${c ? 'Išskleisti' : 'Suskleisti'}">${c ? '▾' : '▴'}</button></header>
      ${c ? '' : [...sections.entries()].sort((a, b) => rank(a[0]) - rank(b[0])).map(([k, s]) => `<details class="ld-sec" data-k="${k}" ${s.closed ? '' : 'open'}><summary>${typeof s.title === 'function' ? s.title() : s.title}${ordBtns(k, s)}</summary>${s.el ? `<div class="ld-el" data-el="${k}"></div>` : s.html || ''}
        ${s.about ? `<details class="ld-about"><summary>Kas tai?</summary><p>${s.about}</p></details>` : ''}</details>`).join('')}`;
  }
  const mountEls = () => { for (const [k, s] of sections) if (s.el) { const ph = box.querySelector(`.ld-el[data-el="${CSS.escape(k)}"]`); if (ph) ph.appendChild(s.el); } };
  const rank = k => { const i = prio.indexOf(k); return i < 0 ? 1e3 : i; };
  const render0 = render;
  render = function () { render0(); if (box && !collapsed()) mountEls(); };
  document.addEventListener('click', e => {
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
    adopt(el, { key, title, match }) {
      if (!el) return;
      const home = el.parentNode;
      const sync = () => {
        if (!el.hidden) { if (!sections.has(key)) { sections.set(key, { title, el, match }); render(); document.dispatchEvent(new CustomEvent('legend-order')); } }
        else if (sections.has(key)) { sections.delete(key); home?.appendChild(el); render(); }
      };
      new MutationObserver(sync).observe(el, { attributes: true, attributeFilter: ['hidden'] }); sync();
    },
    // sluoksnio tvarkos pakeitimas: +n – kelti virš (didesnis – aukščiau), −n – nuleisti žemiau automatinės tvarkos, 0 – automatiškai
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
