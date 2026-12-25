// Skyrių puslapiai (/istorija/, /rinkimai/, /3d/, /sklypai/, /gamta/, /statistika/): atidarius – iškart įjungiama ta sritis,
// o įžangos langelį (jis yra HTML – kad matytų ir paieškos sistemos) galima suskleisti į mažą mygtuką.
(() => {
  const slug = document.documentElement.dataset.section;
  const intro = document.getElementById('secIntro');
  if (!slug) return;
  window.__ltNoWelcome = true;
  const $ = s => document.querySelector(s);
  const openMenu = id => { const b = $(`#${id} .menu-btn`); if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); };
  const check = id => { const c = document.getElementById(id); if (c && !c.checked) { c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); } };
  const u0 = window.__ltInitUrl ?? '', hasView = /#\d/.test(u0) || /[?&](kad|g|b|l|s|e)=/.test(u0);
  const ACT = {
    istorija: m => { if (!hasView) m.jumpTo({ center: [25.5, 54.6], zoom: 4.6 }); openMenu('histMenu'); setTimeout(() => $('#histEras button[data-i="0"]')?.click(), 80); },
    rinkimai: () => { openMenu('elMenu'); check('elOn'); },
    '3d': m => { if (!hasView) m.jumpTo({ center: [25.2875, 54.6825], zoom: 16.2, pitch: 62, bearing: -25 }); setTimeout(() => { check('bld3d'); check('terrain3d'); }, 400); },
    sklypai: () => { check('lyr-parcels'); setTimeout(() => window.ltAddr?.open('addr'), 150); },
    gamta: () => openMenu('geoMenu'),
    statistika: () => { openMenu('statMenu'); setTimeout(() => $('#statPresets button[data-id]')?.click(), 120); }
  };
  // įžanga: suskleidus lieka mažas mygtukas grąžinti
  const collapse = () => {
    intro.classList.add('min');
    if (!document.getElementById('secPill')) {
      const p = document.createElement('button'); p.id = 'secPill'; p.type = 'button'; p.className = 'sec-pill';
      p.textContent = 'ⓘ ' + (intro.querySelector('h1')?.textContent || 'Apie skyrių');
      p.onclick = () => { intro.classList.remove('min'); p.remove(); };
      document.body.append(p);
    }
  };
  if (intro) {
    intro.querySelector('.si-x')?.addEventListener('click', collapse);
    intro.querySelector('.si-go')?.addEventListener('click', collapse);
    // telefone įžanga uždengtų žemėlapį – po trumpos pauzės suskleidžiama pati, jei žmogus pradeda judinti žemėlapį
    const auto = () => { if (!intro.classList.contains('min')) collapse(); };
    const wait = setInterval(() => { if (window.ltMap) { clearInterval(wait); ltMap.once('dragstart', auto); ltMap.once('zoomstart', e => { if (e.originalEvent) auto(); }); } }, 300);
  }
  const run = () => { try { ACT[slug]?.(window.ltMap); } catch (e) { console.warn('skyrius', e); } };
  if (window.ltMap?.loaded()) setTimeout(run, 300); else setTimeout(function w() { window.ltMap?.loaded() ? setTimeout(run, 300) : setTimeout(w, 300); }, 300);
})();
