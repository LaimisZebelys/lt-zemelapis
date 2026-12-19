// Legendų langelis dešinėje viršuje: kiekvienas įjungtas sluoksnis prideda savo skiltį.
// Langelį galima suskleisti (įsimenama), o kiekvienoje skiltyje „Kas tai?“ – paprastas paaiškinimas.
(function () {
  const sections = new Map();
  let box;
  const collapsed = () => localStorage.getItem('ltz-legend-collapsed') === '1';
  function render() {
    box ||= document.getElementById('legendDock');
    if (!box) return;
    box.hidden = !sections.size;
    if (!sections.size) return;
    const c = collapsed();
    box.classList.toggle('collapsed', c);
    box.innerHTML = `<header><b>Legenda</b><span class="ld-n">${sections.size > 1 ? sections.size : ''}</span>
        <button class="iconbtn" data-ld="toggle" aria-label="${c ? 'Išskleisti legendą' : 'Suskleisti legendą'}" title="${c ? 'Išskleisti' : 'Suskleisti'}">${c ? '▾' : '▴'}</button></header>
      ${c ? '' : [...sections.entries()].map(([k, s]) => `<details class="ld-sec" data-k="${k}" ${s.closed ? '' : 'open'}><summary>${s.title}</summary>${s.html || ''}
        ${s.about ? `<details class="ld-about"><summary>Kas tai?</summary><p>${s.about}</p></details>` : ''}</details>`).join('')}`;
  }
  document.addEventListener('click', e => {
    if (e.target.closest('[data-ld="toggle"]')) { localStorage.setItem('ltz-legend-collapsed', collapsed() ? '0' : '1'); render(); }
  });
  document.addEventListener('toggle', e => {
    const d = e.target; if (!d.classList?.contains('ld-sec')) return;
    const s = sections.get(d.dataset.k); if (s) s.closed = !d.open;
  }, true);
  window.LegendDock = {
    set(key, s) { const old = sections.get(key); sections.set(key, { ...s, closed: old?.closed }); render(); },
    remove(key) { if (sections.delete(key)) render(); }
  };
})();
