// Telefone: meniu, legendos ir kortelės (paspaudus žemėlapį) aukštį galima keisti tempiant rankenėlę (meniu – apačioje, legendos – viršuje).
// Dukart bakstelėjus rankenėlę – per visą ekraną / atgal. Aukštis įsimenamas.
(function () {
  const mq = matchMedia('(max-width:600px)');
  const root = document.documentElement;
  const KEY = { drop: 'ltz-h-drop', leg: 'ltz-h-leg', card: 'ltz-h-card', draw: 'ltz-h-draw' };
  const DEF = { drop: 40, leg: 30, card: 45, draw: 50 };   // % ekrano aukščio
  const get = k => { const v = +localStorage.getItem(KEY[k]); return v >= 12 && v <= 100 ? v : DEF[k]; };
  // didžiausias aukštis: lapas negali užlįsti po viršutine juosta (kitaip rankenėlė ir mygtukai tampa nepasiekiami)
  const maxV = k => { const bar = document.getElementById('topbar')?.getBoundingClientRect().bottom || 56, H = innerHeight || 1;
    return Math.max(30, Math.min(100, (H - bar - (k === 'drop' ? 24 : 12)) / H * 100)); };
  const set = (k, v) => { v = Math.max(12, Math.min(maxV(k), v)); root.style.setProperty(`--${k}-h`, v + 'vh'); try { localStorage.setItem(KEY[k], Math.round(v)); } catch {} };
  const all = () => { set('drop', get('drop')); set('leg', get('leg')); set('card', get('card')); set('draw', get('draw')); };
  all(); addEventListener('load', all); addEventListener('resize', () => { clearTimeout(all.t); all.t = setTimeout(all, 200); });

  // rankenėlė kiekvieno meniu apačioje
  // meniu turinys dažnai papildomas vėliau (kiti moduliai prideda grupes) – rankenėlė visada perkeliama į patį galą
  const keepLast = d => { const h = d.querySelector(':scope > .rs-handle'); if (h && d.lastElementChild !== h) d.appendChild(h); };
  const addHandles = () => document.querySelectorAll('.drop').forEach(d => {
    if (d.querySelector(':scope > .rs-handle')) { keepLast(d); return; }
    const h = document.createElement('div'); h.className = 'rs-handle'; h.dataset.rs = 'drop'; h.title = 'Tempk, kad pakeistum aukštį'; h.innerHTML = '<i></i>';
    d.appendChild(h);
    new MutationObserver(() => keepLast(d)).observe(d, { childList: true });
  });
  // apatiniai lapai (brėžinių skydelis) – rankenėlė viršuje
  const addTop = () => { const d = document.getElementById('drawPanel'); if (!d || d.querySelector(':scope > .rs-handle')) return;
    const h = document.createElement('div'); h.className = 'rs-handle rs-top'; h.dataset.rs = 'draw'; h.title = 'Tempk, kad pakeistum aukštį'; h.innerHTML = '<i></i>'; d.prepend(h); };
  addHandles(); addTop(); document.addEventListener('DOMContentLoaded', () => { addHandles(); addTop(); }); setTimeout(() => { addHandles(); addTop(); }, 3000);
  // kai kurie meniu sukuriami vėliau – rankenėlė pridedama atidarant
  document.addEventListener('click', e => { if (e.target.closest('.menu-btn')) setTimeout(addHandles, 0); }, true);

  let drag = null, lastTap = 0;
  document.addEventListener('pointerdown', e => {
    if (!mq.matches) return;
    const h = e.target.closest('.rs-handle, #legendDock header');
    if (!h || e.target.closest('button')) return;
    const k = h.dataset.rs || 'leg', vh = innerHeight / 100;
    const now = Date.now();
    if (now - lastTap < 320) { set(k, get(k) > maxV(k) - 5 ? DEF[k] : maxV(k)); lastTap = 0; e.preventDefault(); return; }  // dukart – visas ekranas / įprastas
    lastTap = now;
    // pradinis aukštis – tikrasis lango aukštis (ne nustatytas maksimumas), kitaip trumpas langas nejuda, kol nepatempi kelių cm
    const panel = h.closest('#legendDock, .drop, #drawPanel, #card, #histPanel, #catPanel');
    const real = panel ? panel.getBoundingClientRect().height : 0;
    drag = { k, y: e.clientY, h0: real > 20 ? real : get(k) * vh, vh, moved: false, el: h, raf: 0, v: null };
    h.classList.add('on'); e.preventDefault();
    h.setPointerCapture?.(e.pointerId);
  });
  document.addEventListener('pointermove', e => {
    if (!drag) return;
    const dy = e.clientY - drag.y; if (Math.abs(dy) > 2) drag.moved = true;
    if (!drag.moved) return;
    e.preventDefault();
    const hpx = drag.k === 'drop' ? drag.h0 + dy : drag.h0 - dy;
    drag.v = hpx / drag.vh;
    if (!drag.raf) drag.raf = requestAnimationFrame(() => { if (drag) { drag.raf = 0; set(drag.k, drag.v); } });
  }, { passive: false });
  const end = () => { if (!drag) return; if (drag.v != null) set(drag.k, drag.v); drag.el?.classList.remove('on'); if (drag.moved) lastTap = 0; drag = null; };
  document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
})();
