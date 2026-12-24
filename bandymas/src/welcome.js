// Pirmo apsilankymo langelis: kas čia yra ir nuo ko pradėti. Rodomas vieną kartą (localStorage), vėl atidaromas iš „Apie“.
(() => {
  const KEY = 'ltz-welcome-v1';
  const openMenu = id => { const b = document.querySelector(`#${id} .menu-btn`); if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); };
  const ACTIONS = [
    ['Mano sklypas', 'Įvesk adresą arba kadastro numerį – atidarysime sklypo kortelę: paskirtis, plotas, reglamentai, 3D modelis, brėžiniai.', () => {
      const c = document.getElementById('lyr-parcels'); if (c && !c.checked) { c.checked = true; c.dispatchEvent(new Event('change')); }
      if (window.ltAddr) window.ltAddr.open('addr'); else document.getElementById('addrBtn')?.click(); }],
    ['Lietuvos istorija', 'Nuo Mindaugo iki šių dienų: sienos, valdovai, mūšiai, pilys.', () => {
      openMenu('histMenu'); setTimeout(() => document.querySelector('#histEras button[data-i="0"]')?.click(), 50); }],
    ['Kas valdo', 'Seimas, savivaldybių tarybos, merai ir biudžetai.', () => document.getElementById('govNowBtn')?.click()],
    ['Statistika', '1 200+ rodiklių savivaldybėse ir seniūnijose.', () => openMenu('statMenu')]];
  function show() {
    if (document.getElementById('welcome')) return;
    const w = document.createElement('div'); w.id = 'welcome';
    w.innerHTML = `<div class="wl-box" role="dialog" aria-label="Sveiki">
      <button class="wl-x" aria-label="Uždaryti">×</button>
      <h2>Sveiki! <span class="beta">Beta</span></h2>
      <p>Tai viena vieta visai viešai informacijai apie Lietuvą – ribos ir sklypai, gamta, tinklai, planai, statistika, valdžia ir istorija.</p>
      <p class="wl-tip"><b>Paspausk bet kur žemėlapyje</b> – matysi, kas ten yra. Meniu viršuje – sluoksniai, „Braižyti“ – matavimai ir 3D eksportas.</p>
      <p class="wl-sub">Nuo ko pradėti?</p>
      <div class="wl-acts">${ACTIONS.map(([t, d], i) => `<button data-i="${i}"><b>${t}</b><small>${d}</small></button>`).join('')}</div>
      <button class="wl-go">Tiesiog žiūrėti žemėlapį</button>
      <p class="hint">Duomenys – iš viešų valstybės šaltinių; tai neoficialus žemėlapis. Daugiau – meniu „Apie“.</p></div>`;
    document.body.append(w);
    const close = () => { w.remove(); try { localStorage.setItem(KEY, '1'); } catch (e) {} };
    w.querySelector('.wl-x').onclick = close; w.querySelector('.wl-go').onclick = close;
    w.onclick = e => { if (e.target === w) close(); };
    w.querySelectorAll('.wl-acts button').forEach(b => b.onclick = () => { close(); setTimeout(ACTIONS[+b.dataset.i][2], 100); });
  }
  window.showWelcome = show;
  let seen = false; try { seen = !!localStorage.getItem(KEY); } catch (e) {}
  const start = () => { if (!seen && !window.__ltNoWelcome && !/[?&](nowelcome|[blse]=|kad=|g=)/.test(location.search)) show(); };
  if (window.ltMap?.loaded()) start(); else setTimeout(function wait() { window.ltMap?.loaded() ? start() : setTimeout(wait, 300); }, 300);
})();
