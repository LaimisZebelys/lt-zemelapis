// Istorinis režimas: metų slankiklis su apytikslėmis Lietuvos valstybės ribomis nuo XIII a. iki dabar.
// Ribos iki 1945 m. – aourednik/historical-basemaps (GPL-3.0), supaprastintos, tik Lietuvos apylinkės (data/istorija.json).
// 1945–1990 m. ir dabar – dabartinė valstybės siena (LTSR ribos iš esmės sutapo su dabartinėmis).
window.History = (map) => {
  const EP = [
    { y: 1279, k: 1279, t: 'Lietuvos Didžioji Kunigaikštystė', d: 'XIII a. pabaiga: Traidenio laikai. Lietuva – viena paskutinių pagoniškų valstybių Europoje, vakaruose kovoja su Vokiečių ordinu.' },
    { y: 1400, k: 1400, t: 'Lietuva ir Lenkija – Krėvos unija', d: 'Vytauto laikai. LDK ir Lenkija – dvi valstybės, susietos bendru valdovu; žemėlapyje parodyta bendra jų teritorija (atskiros LDK ribos šiame šaltinyje nėra). LDK siekė Juodąją jūrą.' },
    { y: 1500, k: 1500, t: 'LDK ir Lenkija', d: 'XVI a. pradžia. LDK vis dar didžiulė, bet rytuose ją spaudžia Maskvos kunigaikštystė. Bendra LDK ir Lenkijos teritorija.' },
    { y: 1600, k: 1600, t: 'Abiejų Tautų Respublika', d: 'Po 1569 m. Liublino unijos – bendra Lenkijos ir Lietuvos valstybė. Ukrainos žemės perėjo Lenkijai.' },
    { y: 1700, k: 1700, t: 'Abiejų Tautų Respublika', d: 'XVIII a. pradžia. Klaipėda ir Mažoji Lietuva – Prūsijos dalis.' },
    { y: 1783, k: 1783, t: 'Abiejų Tautų Respublika po I padalijimo', d: 'Po 1772 m. pirmojo padalijimo valstybė sumažėjo. 1795 m. trečiuoju padalijimu ji išnyko – Lietuva atiteko Rusijos imperijai.' },
    { y: 1815, k: 1815, t: 'Rusijos imperijos dalis', d: 'Lietuva – Rusijos imperijos gubernijos (Vilniaus, vėliau ir Kauno), Klaipėdos kraštas – Prūsijoje. Savos valstybės nėra; žemėlapyje punktyru – dabartinė siena palyginimui.', none: true },
    { y: 1914, k: 1914, t: 'Rusijos imperijos dalis', d: 'Prieš Pirmąjį pasaulinį karą. Spaudos draudimas jau panaikintas (1904 m.), 1918 m. vasario 16 d. bus paskelbta nepriklausomybė.', none: true },
    { y: 1920, k: 1920, t: 'Atkurta Lietuvos valstybė', d: '1920 m. Maskvos sutartimi Rusija pripažino Lietuvą su Vilniumi, bet tų pačių metų spalį Vilniaus kraštą užėmė Lenkija. Ribos apytikslės.' },
    { y: 1930, k: 1930, t: 'Tarpukario Lietuva', d: 'Sostinė – Kaunas (laikinoji). Vilniaus kraštas – Lenkijoje, Klaipėdos kraštas prijungtas 1923 m.' },
    { y: 1938, k: 1938, t: 'Tarpukario Lietuva', d: '1939 m. kovą Vokietija atėmė Klaipėdos kraštą, spalį Lietuvai grąžinta dalis Vilniaus krašto. 1940 m. birželį – sovietų okupacija.' },
    { y: 1940, k: 'now', t: 'Lietuvos TSR (sovietų okupacija)', d: '1940–1941 ir 1944–1990 m. Lietuva okupuota ir įjungta į SSRS. Respublikos ribos – beveik dabartinės (Klaipėdos kraštas grąžintas, Vilnius – sostinė).', occ: true },
    { y: 1990, k: 'now', t: 'Atkurta nepriklausomybė', d: '1990 m. kovo 11 d. atkurta nepriklausoma Lietuvos valstybė. Savivaldybės: 1995 m. – 56, nuo 2000 m. – 60.' },
    { y: 2026, k: 'now', t: 'Dabar', d: 'Dabartinė Lietuvos Respublika.' }];
  const NAMES = { 'Teutonic Knights': 'Vokiečių ordinas', 'Poland': 'Lenkija', 'Novgorod': 'Naugardas', 'Holy Roman Empire': 'Šventoji Romos imperija', 'Sweden': 'Švedija',
    'Denmark': 'Danija', 'Kalmar Union': 'Kalmaro unija', 'Grand Duchy of Moscow': 'Maskvos kunigaikštystė', 'Tsardom of Muscovy': 'Maskvos carystė', 'Prussia': 'Prūsija',
    'Russian Empire': 'Rusijos imperija', 'German Empire': 'Vokietijos imperija', 'Germany': 'Vokietija', 'East Prussia': 'Rytų Prūsija', 'Latvia': 'Latvija', 'Estonia': 'Estija',
    'USSR': 'SSRS', 'White Russia': 'Baltarusija', 'Ukraine': 'Ukraina', 'Austrian Empire': 'Austrija', 'Danzig': 'Dancigas', 'Pskov': 'Pskovas', 'Blue Horde': 'Aukso Orda',
    'Lithuania': 'Lietuva', 'Poland-Lithuania': 'Lenkija ir Lietuva', 'Polish–Lithuanian Commonwealth': 'Abiejų Tautų Respublika', 'Denmark-Norway': 'Danija-Norvegija',
    'Sweden–Norway': 'Švedija-Norvegija', 'Novgorod-Seversky': 'Naugardas Severskis', 'Ryazan': 'Riazanė' };
  let data = null, on = false, idx = EP.length - 1, labels = [], era = 4, year = 2026;
  const $ = s => document.querySelector(s), $$ = s => document.querySelectorAll(s);
  async function ensure() {
    if (data) return;
    data = await fetch('data/istorija.json').then(r => r.json());
    map.addSource('hist', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'hist-fill', type: 'fill', source: 'hist', paint: { 'fill-color': ['case', ['==', ['get', 'lt'], 1], '#f2b705', '#8a8f99'], 'fill-opacity': ['case', ['==', ['get', 'lt'], 1], 0.32, 0.06] } });
    map.addLayer({ id: 'hist-line', type: 'line', source: 'hist', paint: { 'line-color': ['case', ['==', ['get', 'lt'], 1], '#b8860b', '#6b6f80'], 'line-width': ['case', ['==', ['get', 'lt'], 1], 2.4, 0.8] } });
  }
  function draw() {
    const e = EP[idx];
    const yl = ERAS[era].yearly ? (year === 2026 ? 'Dabar' : year + ' m.') : e.y + ' m.';
    $('#histYear').textContent = yl;
    $('#histTitle').textContent = e.t; $('#histDesc').textContent = e.d;
    labels.forEach(m => m.remove()); labels = [];
    if (!on) return;
    const feats = e.k === 'now' ? [] : (data[e.k] || []);
    map.getSource('hist').setData({ type: 'FeatureCollection', features: feats });
    // dabartinė siena: tikrais metais nuo 1945 – kaip pagrindinė, kitur – punktyru palyginimui
    if (map.getLayer('valstybe-line')) {
      map.setLayoutProperty('valstybe-line', 'visibility', 'visible');
      map.setPaintProperty('valstybe-line', 'line-dasharray', e.k === 'now' ? [1, 0] : [2, 2]);
      map.setPaintProperty('valstybe-line', 'line-opacity', e.k === 'now' ? 1 : 0.6);
    }
    for (const f of feats) {
      if (!f.properties.lt && turf.area(f) < 4e10) continue;
      const c = turf.pointOnFeature(f).geometry.coordinates;
      const el = document.createElement('div'); el.className = 'hist-label' + (f.properties.lt ? ' lt' : '');
      el.textContent = f.properties.n === 'Poland-Lithuania' && e.y >= 1569 ? 'Abiejų Tautų Respublika' : (NAMES[f.properties.n] || f.properties.n);
      labels.push(new maplibregl.Marker({ element: el }).setLngLat(c).addTo(map));
    }
    $('#histBanner').hidden = false;
    $('#histBanner').innerHTML = `<b>${yl}</b> · ${e.t}${e.occ && (!ERAS[era].yearly || year < 1990) ? ' <small>okupacija</small>' : ''}`;
  }
  async function toggle(v) {
    on = v; if (on) await ensure();
    for (const l of ['hist-fill', 'hist-line']) if (map.getLayer(l)) map.setLayoutProperty(l, 'visibility', on ? 'visible' : 'none');
    if (!on) {
      $('#histBanner').hidden = true;
      if (map.getLayer('valstybe-line')) { map.setPaintProperty('valstybe-line', 'line-dasharray', [1, 0]); map.setPaintProperty('valstybe-line', 'line-opacity', 1); map.setLayoutProperty('valstybe-line', 'visibility', $('#lyr-valstybe').checked ? 'visible' : 'none'); }
    }
    draw();
    if (on && EP[idx].k !== 'now' && map.getZoom() > 6) map.easeTo({ zoom: 5.2, center: [25, 54.5] });
  }
  // Laikotarpiai: senesniems – svarbiausi kadrai (šuoliais), nuo 1918 m. – kiekvieni metai
  const ERAS = [
    { n: 'Senoji Lietuva', from: 1279, to: 1795, keys: [0, 1, 2, 3, 4, 5] },
    { n: 'Imperijų laikai', from: 1795, to: 1918, keys: [6, 7] },
    { n: 'Tarpukaris', from: 1918, to: 1940, yearly: true },
    { n: 'Okupacija', from: 1940, to: 1990, yearly: true },
    { n: 'Nepriklausoma Lietuva', from: 1990, to: 2026, yearly: true }];
  // kadencijos (merai ir tarybos renkami kas 4 m., tiesiogiai – nuo 2015 m.)
  const TERMS = [[1995, 1997], [1997, 2000], [2000, 2002], [2003, 2007], [2007, 2011], [2011, 2015], [2015, 2019], [2019, 2023], [2023, 2027]];
  const SEIMAS = [[1990, 1992, 'Aukščiausioji Taryba – Atkuriamasis Seimas'], [1992, 1996], [1996, 2000], [2000, 2004], [2004, 2008], [2008, 2012], [2012, 2016], [2016, 2020], [2020, 2024], [2024, 2028]];
  const sl = $('#histSlider');
  const epFor = y => { let i = 0; EP.forEach((e, j) => { if (e.y <= y) i = j; }); if (y >= 1918 && y < 1920) i = EP.findIndex(e => e.y === 1920); return i; };
  function modernInfo(y) {
    if (y < 1990) return '';
    const t = TERMS.find(([a, b]) => y >= a && y < b), s = SEIMAS.find(([a, b]) => y >= a && y < b);
    const parts = [];
    if (s) parts.push(`<b>Seimas:</b> ${s[2] || `${s[0]}–${s[1]} m. kadencija`}`);
    if (t) parts.push(`<b>Savivaldybių tarybos ir merai:</b> ${t[0]}–${t[1]} m. kadencija${t[0] >= 2015 ? ' (merai renkami tiesiogiai)' : ' (merus rinko tarybos)'}`);
    if (t && t[0] === 2023) parts.push('Spausk savivaldybę – matysi tarybą, merą ir biudžetą.');
    else if (t && t[0] === 2019) parts.push('Šios kadencijos rinkimų rezultatai – meniu „Rinkimai“ (2019 m. savivaldybių rinkimai). Tarybų sudėtis kortelėse – ruošiama.');
    else parts.push('Šių metų merai ir tarybų sudėtis – ruošiama.');
    return parts.map(p => `<p class="hint">${p}</p>`).join('');
  }
  function renderEra() {
    const e = ERAS[era];
    if (!$('#histEras button')) {
      $('#histEras').innerHTML = ERAS.map((x, i) => `<button type="button" data-i="${i}">${x.n}<small>${x.from}–${x.to === 2026 ? 'dabar' : x.to}</small></button>`).join('');
      $$('#histEras button').forEach(b => b.onclick = ev => { ev.stopPropagation(); era = +b.dataset.i; const x = ERAS[era]; year = x.yearly ? (x.to === 2026 ? 2026 : x.from + 1) : EP[x.keys[0]].y; renderEra(); go(); });
    }
    $$('#histEras button').forEach(b => b.classList.toggle('on', +b.dataset.i === era));
    if (e.yearly) { sl.min = e.from; sl.max = e.to; sl.step = 1; sl.value = year; $('#histTicks').innerHTML = [e.from, Math.round((e.from + e.to) / 2), e.to].map(v => `<span>${v}</span>`).join(''); }
    else { sl.min = 0; sl.max = e.keys.length - 1; sl.step = 1; sl.value = e.keys.indexOf(epFor(year)) < 0 ? e.keys.length - 1 : e.keys.indexOf(epFor(year)); $('#histTicks').innerHTML = e.keys.map(k => `<span>${EP[k].y}</span>`).join(''); }
  }
  function go() {
    idx = epFor(year);
    if (!on) { $('#lyr-hist').checked = true; toggle(true); } else { draw(); if (EP[idx].k !== 'now' && map.getZoom() > 6) map.easeTo({ zoom: 5.2, center: [25, 54.5] }); }
    $('#histModern').innerHTML = modernInfo(year);
  }
  sl.oninput = () => { const e = ERAS[era]; year = e.yearly ? +sl.value : EP[e.keys[+sl.value]].y; go(); };
  $('#lyr-hist').onchange = e => toggle(e.target.checked);
  renderEra(); draw(); $('#histModern').innerHTML = modernInfo(year);
  return { toggle, active: () => on };
};
