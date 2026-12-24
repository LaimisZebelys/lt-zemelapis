// Naujos versijos patikrinimas: įdiegta programėlė (ir ilgai atvertas skirtukas) dažnai tik atkuriama iš atminties,
// todėl grįžus į ją patikriname, ar svetainėje nėra naujesnės versijos, ir pasiūlome atnaujinti vienu paspaudimu.
(() => {
  const cur = document.querySelector('script[src*="app.js?v="]')?.getAttribute('src').match(/v=(\d+)/)?.[1];
  if (!cur) return;
  let shown = false, last = 0;
  // po atnaujinimo – išvalyti pagalbinį parametrą iš adreso
  if (/[?&]atn=/.test(location.search)) { try { const q = new URLSearchParams(location.search); q.delete('atn'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); } catch {} }
  const tried = () => { try { return sessionStorage.getItem('ltz-upd') || ''; } catch { return ''; } };
  async function check() {
    if (shown || Date.now() - last < 60000) return;
    last = Date.now();
    try {
      const r = await fetch(location.pathname + '?atn=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) return;
      const v = (await r.text()).match(/app\.js\?v=(\d+)/)?.[1];
      // jei ką tik bandyta atnaujinti į šią versiją, bet serveris dar grąžina senąją – neberodyti iš naujo šioje sesijoje
      if (v && v !== cur && tried() !== v) show(v);
    } catch (e) {}
  }
  // atnaujinimas: puslapis atsiunčiamas iš naujo pro serverio ir naršyklės talpyklas (paprastas reload GitHub Pages
  // talpykloje iki 10 min. gali grąžinti senąją versiją – tada juosta vėl iššokdavo)
  async function update(v, b) {
    b.innerHTML = '<span>Atnaujinama…</span>'; b.classList.add('busy');
    try { sessionStorage.setItem('ltz-upd', v); } catch {}
    try { const rs = await navigator.serviceWorker?.getRegistrations?.(); await Promise.all((rs || []).map(r => r.update().catch(() => {}))); } catch {}
    try { if (window.caches) for (const k of await caches.keys()) { const c = await caches.open(k); for (const q of await c.keys()) if (new URL(q.url).pathname === location.pathname) await c.delete(q); } } catch {}
    const q = new URLSearchParams(location.search); q.set('atn', v);
    location.replace(location.pathname + '?' + q + location.hash);
  }
  function show(v) {
    shown = true;
    const b = document.createElement('div');
    b.id = 'updBar'; b.setAttribute('role', 'status');
    b.innerHTML = '<span>Yra nauja versija</span><button type="button" class="upd-go">Atnaujinti</button><button type="button" class="upd-x" aria-label="Vėliau">×</button>';
    b.querySelector('.upd-go').onclick = e => { e.stopPropagation(); update(v, b); };
    b.querySelector('.upd-x').onclick = e => { e.stopPropagation(); b.remove(); };
    document.body.append(b);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  window.addEventListener('focus', check);
  window.addEventListener('pageshow', e => { if (e.persisted) check(); });
  setInterval(check, 15 * 60000);
  setTimeout(check, 20000);
})();
