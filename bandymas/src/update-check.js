// Naujos versijos patikrinimas: įdiegta programėlė (ir ilgai atvertas skirtukas) dažnai tik atkuriama iš atminties,
// todėl grįžus į ją patikriname, ar svetainėje nėra naujesnės versijos, ir pasiūlome atnaujinti vienu paspaudimu.
(() => {
  const cur = document.querySelector('script[src*="app.js?v="]')?.getAttribute('src').match(/v=(\d+)/)?.[1];
  if (!cur) return;
  let shown = false, last = 0;
  async function check() {
    if (shown || Date.now() - last < 60000) return;
    last = Date.now();
    try {
      const r = await fetch(location.pathname + '?atn=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) return;
      const v = (await r.text()).match(/app\.js\?v=(\d+)/)?.[1];
      if (v && v !== cur) show();
    } catch (e) {}
  }
  function show() {
    shown = true;
    const b = document.createElement('div');
    b.id = 'updBar'; b.setAttribute('role', 'status');
    b.innerHTML = '<span>Yra nauja versija</span><button type="button" class="upd-go">Atnaujinti</button><button type="button" class="upd-x" aria-label="Vėliau">×</button>';
    b.querySelector('.upd-go').onclick = () => location.reload();
    b.querySelector('.upd-x').onclick = () => b.remove();
    document.body.append(b);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  window.addEventListener('focus', check);
  window.addEventListener('pageshow', e => { if (e.persisted) check(); });
  setInterval(check, 15 * 60000);
  setTimeout(check, 20000);
})();
