// Įdiegimas kaip programėlė: Android / kompiuteryje – naršyklės įdiegimo langas, iPhone – trumpa instrukcija.
// Mygtukas – „Dalintis“ lange; telefone nuo 3-iojo apsilankymo kartą parodomas nedidelis pasiūlymas apačioje.
(() => {
  const ls = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const mobile = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  let deferred = window.__bip || null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; });
  addEventListener('appinstalled', () => { deferred = null; ls.set('ltz-installed', '1'); hideHint(); });

  // „Dalintis“ lange įdiegimas rodomas visada (jei dar ne programėlėje): naršyklė įdiegimo lango gali nesiūlyti,
  // jei programėlė jau įdiegta, naršyklė to nepalaiko ar dar „neapsisprendė“ – tada parodome instrukciją.
  const can = () => !standalone();
  const canHint = () => !standalone() && ls.get('ltz-installed') !== '1' && (!!deferred || ios);
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua) ? 'edge' : /Firefox\//.test(ua) ? 'firefox' : /OPR\/|Opera/.test(ua) ? 'opera' : /Chrome\//.test(ua) ? 'chrome' : /Safari\//.test(ua) ? 'safari' : 'other';

  function helpBox(html) {
    document.getElementById('instHelp')?.remove();
    const d = document.createElement('div'); d.id = 'instHelp'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Įdiegti programėlę');
    d.innerHTML = '<button class="iconbtn inst-x" aria-label="Uždaryti">×</button>' + html;
    document.body.append(d);
    d.querySelector('.inst-x').onclick = () => d.remove();
    setTimeout(() => document.addEventListener('pointerdown', function o(e) { if (!d.contains(e.target)) { d.remove(); document.removeEventListener('pointerdown', o, true); } }, true), 0);
    return d;
  }
  function desktopHelp() {
    const installIco = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" style="vertical-align:-3px"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M12 8v6M9 11l3 3 3-3M8 21h8"/></svg>';
    const steps = {
      chrome: `<ol><li>Adreso juostos dešinėje paspausk įdiegimo ikoną ${installIco}.</li><li>Jei jos nėra – meniu <b>⋮</b> → <b>„Perduoti, išsaugoti ir bendrinti“</b> → <b>„Įdiegti puslapį kaip programą“</b> (arba <b>„Įdiegti Lietuvos žemėlapis“</b>).</li></ol>`,
      edge: `<ol><li>Adreso juostos dešinėje paspausk įdiegimo ikoną ${installIco}.</li><li>Jei jos nėra – meniu <b>⋯</b> → <b>„Programos“</b> → <b>„Įdiegti šią svetainę kaip programą“</b>.</li></ol>`,
      opera: `<ol><li>Adreso juostoje paspausk įdiegimo ikoną ${installIco}, jei ji rodoma.</li><li>Jei ne – atidaryk žemėlapį Chrome arba Edge naršyklėje.</li></ol>`,
      safari: `<ol><li>Meniu juostoje pasirink <b>„Failas“</b> → <b>„Pridėti prie Dock“</b> (<i>Add to Dock</i>).</li></ol>`,
      firefox: `<p>Firefox kompiuteryje programėlių diegti neleidžia. Atidaryk žemėlapį <b>Chrome</b> arba <b>Edge</b> naršyklėje ir ten paspausk „Dalintis“ → „Įdiegti“.</p>`,
      other: `<p>Atidaryk žemėlapį <b>Chrome</b> arba <b>Edge</b> naršyklėje ir ten paspausk „Dalintis“ → „Įdiegti“.</p>`
    };
    helpBox(`<h3>Įdiegti kaip programėlę</h3>${steps[browser]}
      <p class="muted">Jei programėlė jau įdiegta, adreso juostoje vietoj to rodoma <b>„Atidaryti programoje“</b> ikona – per ją žemėlapis atsidarys kaip atskira programa.</p>`);
  }

  function iosHelp() {
    document.getElementById('instHelp')?.remove();
    const d = document.createElement('div'); d.id = 'instHelp'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Pridėti prie pradžios ekrano');
    const shareIco = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';
    d.innerHTML = `<button class="iconbtn inst-x" aria-label="Uždaryti">×</button>
      <h3>Pridėti prie pradžios ekrano</h3>
      <ol>
        <li>Paspausk dalinimosi mygtuką ${shareIco} (Safari apačioje arba po „⋯“ šalia adreso).</li>
        <li>Slink žemyn ir pasirink <b>„Pridėti prie pradžios ekrano“</b> (<i>Add to Home Screen</i>).</li>
        <li>Paspausk <b>„Pridėti“</b>.</li>
      </ol>
      ${navigator.share ? '<button class="inst-share">Atidaryti dalinimo meniu</button><p class="muted inst-note">Jei šiame meniu nėra „Pridėti prie pradžios ekrano“, naudok Safari mygtuką (1 žingsnis).</p>' : ''}
      <p class="muted">Žemėlapis atsidarys kaip programėlė – su savo ikona ir be naršyklės juostos.</p>`;
    document.body.append(d);
    d.querySelector('.inst-x').onclick = () => d.remove();
    const sh = d.querySelector('.inst-share');
    if (sh) sh.onclick = () => navigator.share({ title: document.title.replace(/^BANDYMAS – /, ''), url: location.origin + (location.pathname.startsWith('/bandymas') ? '/bandymas/' : '/') }).catch(() => {});
    setTimeout(() => document.addEventListener('pointerdown', function o(e) { if (!d.contains(e.target)) { d.remove(); document.removeEventListener('pointerdown', o, true); } }, true), 0);
  }

  async function run() {
    hideHint();
    if (deferred) {
      const e = deferred; deferred = null;
      e.prompt();
      try { const r = await e.userChoice; if (r.outcome === 'accepted') ls.set('ltz-installed', '1'); } catch {}
      return;
    }
    if (ios) iosHelp(); else desktopHelp();
  }

  // ---------- vienkartinis pasiūlymas telefone ----------
  let hint = null;
  function hideHint() { hint?.remove(); hint = null; }
  function showHint() {
    if (!canHint() || hint) return;
    hint = document.createElement('div'); hint.id = 'instHint';
    hint.innerHTML = `<img src="${document.querySelector('link[rel=apple-touch-icon]')?.getAttribute('href') || '/ikonos/ikona-192.png'}" alt="" width="36" height="36"><span><b>Žemėlapis kaip programėlė</b><small>Pridėk prie pradžios ekrano – atsidarys vienu paspaudimu</small></span>
      <button class="inst-go">Įdiegti</button><button class="iconbtn inst-x" aria-label="Nerodyti">×</button>`;
    document.body.append(hint);
    hint.querySelector('.inst-go').onclick = () => { ls.set('ltz-inst-hint', 'done'); run(); };
    hint.querySelector('.inst-x').onclick = () => { ls.set('ltz-inst-hint', 'done'); hideHint(); };
  }
  if (!standalone()) {
    const n = (+ls.get('ltz-visits') || 0) + 1; ls.set('ltz-visits', String(n));
    if (mobile && n >= 3 && ls.get('ltz-inst-hint') !== 'done') setTimeout(showHint, 45000);
  }

  // failų talpykla (sw.js svetainės šaknyje) – greitesnis pakartotinis atidarymas ir darbas be ryšio
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) addEventListener('load', () => navigator.serviceWorker.register('/sw.js', { scope: location.pathname.startsWith('/bandymas') ? '/bandymas/' : '/' }).catch(() => {}));
  window.ltInstall = { can, run, ios };
})();
