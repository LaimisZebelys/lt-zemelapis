// Telefonas stačiai: visi apatiniai langai (kortelė, istorija, legenda, braižymas, rodiklių sąrašas) – vienas lapas su puslapiais.
// Viršuje skirtukai ir rodyklės su pavadinimais; tarp puslapių keičiama braukiant pirštu į šonus arba paspaudus skirtuką.
// Naujai atsidaręs langas (pvz. kortelė) tampa aktyvus; užsidarius – grįžtama į ankstesnį. Kompiuteryje ir gulsčiame telefone nieko nekeičia.
(function () {
  const PAGES = [['card', 'Kortelė'], ['histPanel', 'Istorija'], ['legendDock', 'Legenda'], ['drawPanel', 'Braižymas'], ['catPanel', 'Rodikliai']];
  const mq = matchMedia('(max-width:600px) and (orientation:portrait), (orientation:landscape) and (max-height:500px)');
  const land = matchMedia('(orientation:landscape) and (max-height:500px)');
  const els = () => PAGES.map(([id, t]) => ({ id, t, el: document.getElementById(id) })).filter(p => p.el);
  let active = null, stack = [], prevVis = new Set();
  const bar = document.createElement('nav'); bar.id = 'sheetTabs'; bar.hidden = true; bar.setAttribute('aria-label', 'Apatiniai langai');
  const shown = el => !el.hidden && getComputedStyle(el).display !== 'none';
  function visible() { return els().filter(p => shown(p.el)); }
  function apply() {
    const on = mq.matches, vis = on ? visible() : [];
    const ids = new Set(vis.map(p => p.id));
    // naujai pasirodęs langas – aktyvus
    const fresh = vis.filter(p => !prevVis.has(p.id));
    const pick = fresh.find(p => p.id === 'card') || fresh[fresh.length - 1];
    if (pick) { if (active && active !== pick.id && ids.has(active)) stack.push(active); active = pick.id; }
    prevVis = ids;
    if (!ids.has(active)) { stack = stack.filter(x => ids.has(x) && x !== active); active = stack.pop() || vis[0]?.id || null; }
    for (const p of els()) p.el.classList.toggle('sheet-off', on && vis.length > 1 && p.id !== active);
    document.body.classList.toggle('sheets-multi', on && vis.length > 1);
    if (!on || vis.length < 2) { bar.hidden = true; return; }
    const i = vis.findIndex(p => p.id === active), prev = vis[i - 1], next = vis[i + 1];
    bar.innerHTML = `<button class="st-arr" data-go="-1"${prev ? '' : ' disabled'} aria-label="${prev ? 'Į ' + prev.t : ''}">‹${prev ? `<small>${prev.t}</small>` : ''}</button>
      <div class="st-tabs">${vis.map(p => `<button data-id="${p.id}"${p.id === active ? ' class="on" aria-current="true"' : ''}>${p.t}</button>`).join('')}</div>
      <button class="st-arr" data-go="1"${next ? '' : ' disabled'} aria-label="${next ? 'Į ' + next.t : ''}">${next ? `<small>${next.t}</small>` : ''}›</button>`;
    bar.classList.toggle('st-many', vis.length > 2); bar.hidden = false; place();
  }
  function place() {
    if (bar.hidden || !active) return;
    if (land.matches) { bar.style.bottom = ''; return; }
    const el = document.getElementById(active), host = bar.offsetParent || bar.parentElement;
    const top = el.getBoundingClientRect().top - host.getBoundingClientRect().top;
    bar.style.bottom = Math.max(0, host.clientHeight - top) + 'px';
  }
  function go(d) { const vis = visible(), i = vis.findIndex(p => p.id === active), n = vis[i + d]; if (n) { active = n.id; stack = []; apply(); } }
  bar.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.id) { active = b.dataset.id; stack = []; apply(); } else go(+b.dataset.go); });
  // braukimas į šonus (ne ant slankiklių, lentelių ir kitko, kas pats slenka į šonus)
  let sx = 0, sy = 0, st = 0, ok = false;
  const NO = 'input[type=range],.hp-slide,canvas,table,.tbl,.scroll-x,.maplibregl-canvas,[data-noswipe],.seg-btns,.st-tabs';
  function scrollsX(t) { for (let n = t; n && n !== document.body; n = n.parentElement) if (n.scrollWidth > n.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return true; return false; }
  document.addEventListener('touchstart', e => {
    ok = false; if (!document.body.classList.contains('sheets-multi') || e.touches.length !== 1) return;
    const t = e.target; if (!t.closest?.('#' + PAGES.map(p => p[0]).join(',#') + ',#sheetTabs') || t.closest(NO) || scrollsX(t)) return;
    ok = true; sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now();
  }, { passive: true });
  document.addEventListener('touchend', e => {
    if (!ok) return; ok = false; const c = e.changedTouches[0], dx = c.clientX - sx, dy = c.clientY - sy;
    if (Math.abs(dx) > 60 && Math.abs(dy) < Math.abs(dx) * 0.6 && Date.now() - st < 800) go(dx < 0 ? 1 : -1);
  }, { passive: true });
  function init() {
    const card = document.getElementById('card'); if (!card) return;
    card.parentElement.append(bar);
    const mo = new MutationObserver(() => requestAnimationFrame(apply));
    for (const p of els()) mo.observe(p.el, { attributes: true, attributeFilter: ['hidden', 'class', 'style'] });
    mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    const ro = new ResizeObserver(() => place()); for (const p of els()) ro.observe(p.el);
    mq.addEventListener?.('change', apply); addEventListener('resize', () => requestAnimationFrame(place));
    apply();
  }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();
})();
