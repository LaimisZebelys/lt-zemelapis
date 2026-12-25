// Dešinės pusės išdėstymas (kompiuteryje): statiški skydai (legenda, istorija, apklausos) prie dešinio krašto,
// paspaudimu atsirandanti kortelė – kairiau nuo jų.
(() => {
  const ORDER = ['legendDock', 'histPanel', 'pollPanel'], BASE = 56, GAP = 12;
  const vis = el => el && !el.hidden && getComputedStyle(el).display !== 'none';
  let raf = 0;
  const layout = () => {
    raf = 0;
    const desk = innerWidth > 900;
    let r = BASE;
    for (const id of ORDER) {
      const el = document.getElementById(id); if (!el) continue;
      if (!desk) { if (el.style.right) el.style.right = ''; continue; }
      if (!vis(el)) continue;
      if (el.style.right !== r + 'px') el.style.right = r + 'px'; r += el.offsetWidth + GAP;
    }
    const card = document.getElementById('card');
    if (card) { const v = desk && r > BASE ? r + 'px' : ''; if (card.style.right !== v) card.style.right = v; }
  };
  const ask = () => { if (!raf) raf = requestAnimationFrame(layout); };
  const ro = new ResizeObserver(ask), mo = new MutationObserver(ask);
  const watch = () => {
    for (const id of [...ORDER, 'card']) {
      const el = document.getElementById(id);
      if (el && !el.__dl) { el.__dl = 1; ro.observe(el); mo.observe(el, { attributes: true, attributeFilter: ['hidden', 'class', 'style'] }); }
    }
    ask();
  };
  addEventListener('resize', ask);
  new MutationObserver(watch).observe(document.body, { childList: true });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
})();
