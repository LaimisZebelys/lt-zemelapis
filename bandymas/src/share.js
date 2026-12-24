// „Dalintis“: nuoroda į visą svetainę arba į dabartinį vaizdą (vieta, pagrindas, įjungti sluoksniai, statistikos rodiklis, istorijos laikotarpis).
// Nuorodos forma: ?b=sat&l=+lyr-parcels,-lyr-valstybe&s=gyv&lv=seniunijos&e=3#zoom/lat/lng/bearing/pitch
// l – pakeitimai nuo numatytų jungiklių (+ įjungta, - išjungta), kad nuoroda liktų trumpa ir veiktų, net jei numatytieji keisis.
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const SITE = location.origin + location.pathname;
  const boxes = () => $$('#topbar input[type=checkbox][id]');
  let defaults = null;

  // ---------- dabartinio vaizdo nuoroda ----------
  function viewUrl() {
    const p = new URLSearchParams();
    const base = $('#baseSeg button.on')?.dataset.base; if (base) p.set('b', base);
    const diff = boxes().filter(c => defaults && c.id in defaults && c.checked !== defaults[c.id]).map(c => (c.checked ? '+' : '-') + c.id);
    if (diff.length) p.set('l', diff.join(','));
    const stat = $('#statPresets button.on[data-id]')?.dataset.id;
    if (stat) { p.set('s', stat); const lv = $('#statLevel')?.value; if (lv) p.set('lv', lv); }
    if ($('#lyr-hist')?.checked) { const e = $('#histEras button.on')?.dataset.i; if (e != null) p.set('e', e); }
    const q = p.toString().replace(/%2C/g, ',').replace(/%2B/g, '+');
    return SITE + (q ? '?' + q : '') + location.hash;
  }

  // ---------- atidarius nuorodą – atkurti vaizdą ----------
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function until(test, ms = 15000) { const t = Date.now(); while (!test()) { if (Date.now() - t > ms) return false; await wait(200); } return true; }
  function setBox(id, on) {
    const c = document.getElementById(id); if (!c || c.checked === on) return;
    c.checked = on; c.dispatchEvent(new Event('change', { bubbles: true }));
  }
  async function restore(p) {
    const base = p.get('b'); if (base) $(`#baseSeg button[data-base="${CSS.escape(base)}"]`)?.click();
    (p.get('l') || '').split(',').filter(Boolean).forEach(t => setBox(t.slice(1).trim(), t[0] !== '-'));
    const e = p.get('e');
    if (e != null) { setBox('lyr-hist', true); if (await until(() => $('#histEras button'), 5000)) $(`#histEras button[data-i="${CSS.escape(e)}"]`)?.click(); }
    const s = p.get('s');
    if (s) {
      const b = $(`#statPresets button[data-id="${CSS.escape(s)}"]`);
      if (b) {
        b.click();
        const lv = p.get('lv');
        if (lv && await until(() => $(`#statPresets button[data-lv="${CSS.escape(lv)}"]`), 8000)) $(`#statPresets button[data-lv="${CSS.escape(lv)}"]`).click();
      }
    }
    $$('.menu-item.open').forEach(it => { it.classList.remove('open'); it.querySelector('.menu-btn')?.setAttribute('aria-expanded', 'false'); });
    history.replaceState(null, '', SITE + location.hash); // kad toliau dalinantis būtų imamas naujas vaizdas
  }

  (async () => {
    await until(() => window.ltMap?.loaded() && $('#statPresets button[data-id]'), 30000);
    await wait(400);
    defaults = Object.fromEntries(boxes().map(c => [c.id, c.checked]));
    const p = new URLSearchParams(location.search);
    if (['b', 'l', 's', 'e'].some(k => p.has(k))) restore(p).catch(e => console.warn('dalintis', e));
  })();

  // ---------- langelis ----------
  const btn = $('#shareBtn'); if (!btn) return;
  let pop = null;
  const enc = encodeURIComponent;
  const TEXT = 'Lietuvos žemėlapis – sklypai, reljefas, planai, statistika, valdžia ir istorija vienoje vietoje';
  function close() { pop?.remove(); pop = null; btn.setAttribute('aria-pressed', 'false'); document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', esc); }
  const outside = e => { if (pop && !pop.contains(e.target) && !btn.contains(e.target)) close(); };
  const esc = e => { if (e.key === 'Escape') close(); };
  function open() {
    pop = document.createElement('div'); pop.id = 'sharePop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Dalintis');
    pop.innerHTML = `<h3>Dalintis žemėlapiu</h3>
      <div class="sh-opts" role="radiogroup">
        <label><input type="radio" name="shWhat" value="view" checked><span><b>Šis vaizdas</b><small>su vieta ir įjungtais sluoksniais</small></span></label>
        <label><input type="radio" name="shWhat" value="site"><span><b>Visa svetainė</b><small>pradinis žemėlapio langas</small></span></label>
      </div>
      <div class="sh-link"><input type="text" readonly aria-label="Nuoroda"><button type="button" class="sh-copy">Kopijuoti</button></div>
      <div class="sh-net">
        ${navigator.share ? '<button type="button" data-net="native">Siųsti…</button>' : ''}
        <button type="button" data-net="fb">Facebook</button>
        <button type="button" data-net="li">LinkedIn</button>
        <button type="button" data-net="wa">WhatsApp</button>
        <button type="button" data-net="mail">El. paštu</button>
      </div>
      ${window.ltInstall?.can() ? `<div class="sh-inst"><span><b>Programėlė</b><small>${window.ltInstall.ios ? 'Pridėk žemėlapį prie telefono pradžios ekrano' : 'Įdiek žemėlapį – atsidarys kaip atskira programa'}</small></span><button type="button" class="sh-inst-go">Įdiegti</button></div>` : ''}`;
    document.body.append(pop);
    const inp = pop.querySelector('input[type=text]'), copyBtn = pop.querySelector('.sh-copy');
    const url = () => pop.querySelector('input[name=shWhat]:checked').value === 'view' ? viewUrl() : SITE;
    const refresh = () => { inp.value = url(); copyBtn.textContent = 'Kopijuoti'; copyBtn.classList.remove('ok'); };
    pop.querySelectorAll('input[name=shWhat]').forEach(r => r.onchange = refresh); refresh();
    inp.onclick = () => inp.select();
    copyBtn.onclick = async () => {
      const u = url(); inp.value = u;
      try { await navigator.clipboard.writeText(u); } catch (e) { inp.select(); document.execCommand?.('copy'); }
      copyBtn.textContent = 'Nukopijuota ✓'; copyBtn.classList.add('ok');
    };
    pop.querySelector('.sh-net').onclick = e => {
      const b = e.target.closest('button[data-net]'); if (!b) return;
      const u = url(), n = b.dataset.net;
      if (n === 'native') { navigator.share({ title: 'Lietuvos žemėlapis', text: TEXT, url: u }).catch(() => {}); return; }
      const links = {
        fb: `https://www.facebook.com/sharer/sharer.php?u=${enc(u)}`,
        li: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(u)}`,
        wa: `https://wa.me/?text=${enc(TEXT + ' ' + u)}`,
        mail: `mailto:?subject=${enc('Lietuvos žemėlapis')}&body=${enc(TEXT + '\n\n' + u)}`
      };
      if (n === 'mail') location.href = links.mail; else window.open(links[n], '_blank', 'noopener,width=640,height=560');
    };
    const ig = pop.querySelector('.sh-inst-go'); if (ig) ig.onclick = () => { close(); window.ltInstall.run(); };
    btn.setAttribute('aria-pressed', 'true');
    document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', esc);
  }
  btn.onclick = () => pop ? close() : open();
})();
