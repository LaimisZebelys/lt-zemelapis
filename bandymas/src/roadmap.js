// „Ruošiama“: kas planuojama kiekviename skyriuje. Rodoma meniu „Ruošiama“ ir kiekvieno skyriaus apačioje („Netrukus šiame skyriuje“).
// menu – esamo meniu mygtuko tekstas; naujiems skyriams (dar nėra meniu) – null.
window.ROADMAP = [
  { name: 'Reljefas ir 3D', menu: 'Reljefas', items: [
    ['Tikslus LiDAR reljefas (0,5 m)', 'pradedant bandymu Kaune'], ['Tikslios horizontalės iš LiDAR', 'kas 0,25–1 m'],
    ['Pastatai su tikra stogo forma (LOD2)', 'iš lazerinio skenavimo'], ['Medžiai', 'aukštis ir laja'], ['Saulės potencialas ant stogų', ''],
    ['Gražus 3D miesto vaizdas', 'stogai iš LiDAR, spalvos iš ortofoto, fasadai pagal statybos laikotarpį'],
    ['Tipinių daugiabučių serijų modeliai', 'atpažįstami iš kontūro ir aukščio'], ['Fasadai iš gatvės nuotraukų', 'Mapillary – pirmiausia Vilnius']] },
  { name: 'Sklypai ir ribos', menu: 'Sklypai', items: [
    ['Kadastro vietovių pavadinimai', 'iš RC klasifikatoriaus'],
    ['NT sandorių kainų tendencijos', 'pagal vietoves']] },
  { name: 'Gamta ir aplinka', menu: 'Gamta', items: [
    ['Maudyklų vandens tyrimų rezultatai', ''], ['Leidimai kirsti mišką (biržės)', 'kai Valstybinė miškų tarnyba juos atvers'],
    ['AAA stočių matavimai realiuoju laiku', 'kai AAA atvers duomenis']] },
  { name: 'Keliai ir tinklai', menu: 'Keliai ir tinklai', items: [
    ['Keliai su kategorijomis ir apsaugos zonomis', ''], ['Viešasis transportas', 'maršrutai ir stotelės'], ['Geležinkeliai ir Rail Baltica', ''],
    ['Dviračių takai', ''], ['Eismo intensyvumas', ''], ['Laisvos elektros prijungimo galios', 'ESO – saulės ir vėjo parkams'], ['Saulės ir vėjo elektrinės', '']] },
  { name: 'Planai ir statyba', menu: 'Planai', items: [
    ['Rengiami planai ir jų viešinimas', '„Kas planuojama šalia“'], ['3D leistini aukščiai', ''], ['Apribojimai', 'paveldas, specialiosios sąlygos (SŽNS)'],
    ['Statybos leidimai sklype ir šalia', 'Infostatyba – ir projektuotojo pakete'], ['Raudonosios linijos', 'kur pasiekiama']] },
  { name: 'Gyvenimas', menu: 'Gyvenimas', items: [
    ['Brandos egzaminų rezultatai mokyklose', ''], ['Vaistinės ir šeimos gydytojai', ''],
    ['Pavojingiausi kelių ruožai ir ankstesnių metų eismo įvykiai', ''], ['Vidutinio greičio matavimo ruožai', ''],
    ['Nusikalstamumas', 'pagal seniūnijas'], ['„Ar gera čia gyventi“ indeksas', 'mokyklos, transportas, triukšmas, oras, paslaugos']] },
  { name: 'Statistika ir ekonomika', menu: 'Statistika', items: [
    ['3D stulpeliai statistikai', 'pakreipus žemėlapį – savivaldybės, seniūnijos ir gyventojų gardelė iškyla pagal reikšmę'], ['Įmonės pagal adresą', 'Registrų centras'], ['Atlyginimai įmonėse', 'Sodros atviri duomenys'], ['ES investicijų projektai', ''],
    ['Viešieji pirkimai', 'pagal savivaldybes'], ['Gyventojų projekcijos ir migracija', ''], ['Palyginimas su Latvija ir Estija', '']] },
  { name: 'Valdžia ir rinkimai', menu: 'Valdžia', items: [
    ['Seimo rinkimai 2008 ir 2012 m.', 'VRK archyve – tik pagal tuometes apygardas'], ['Merai ir tarybos iki 2011 m.', ''], ['Apygardų ribų pokyčiai', '']] },
  { name: 'Istorija', menu: 'Istorija', items: [
    ['Aukštos raiškos senieji topografiniai žemėlapiai ir jų palyginimas', 'bibliotekų serveriai dažnai neveikia – laikyti patiems, jei leidžia licencija'],
    ['Tikslesnės istorinės sienos', ''], ['Bajorų dvarai ir didikų valdos', 'dvarai taškais, didžiųjų giminių valdos'],
    ['Tremties keliai', ''], ['Išnykę kaimai', ''], ['Seni žemėlapiai sluoksniu', '1930-ųjų WIG (1944 m. aerofotos, istoriniai planai ir sovietinis topografinis jau yra)'],
    ['Istorinės savivaldybių ribos', '1990–2000 m.']] },
  { name: 'Kultūra ir paveldas', menu: null, items: [
    ['Tarmės ir patarmės', ''], ['Etninė sudėtis istoriniuose surašymuose', '1897, 1923, 1959–1989 m.; 2001–2021 m. jau yra Statistikoje'], ['Muziejų nuotraukos ir darbo laikas', '']] },
  { name: 'Valstybės paslaugos', menu: null, items: [
    ['Daugiau gyvenimo situacijų', 'su žingsniais ir terminais'], ['Įstaigos žemėlapyje', 'Sodra, VMI, Regitra, seniūnijos ir kt.'],
    ['„Ką daryti su šiuo sklypu“', 'nuorodos į reikiamas paslaugas']] },
  { name: 'Braižymas ir eksportas', menu: null, items: [
    ['Aplankai brėžiniams', ''], ['Sujungimas su Google Disku', ''], ['GLB ir LandXML eksportas', ''], ['Savo 3D modelio įkėlimas', 'IFC, GLB'],
    ['„Sklypo paketas“ profesionalams', 'reglamentai, tikslus reljefas, ataskaita']] },
  { name: 'Svetainė', menu: 'Apie', items: [
    ['Pilna anglų kalba', 'meniu ir mygtukai jau angliškai (mygtukas EN); dar – aprašai, kortelės ir statistikos rodikliai'], ['Patogesnė telefono versija', '']] }];

(() => {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const list = items => `<ul class="road-list">${items.map(([t, d]) => `<li>${esc(t)}${d ? ` <small>${esc(d)}</small>` : ''}</li>`).join('')}</ul>`;
  const panel = document.getElementById('roadPanel');
  if (panel) panel.innerHTML = `<details class="geo-grp road-all"><summary>Ruošiama – kas atsiras žemėlapyje <span class="geo-n">(${ROADMAP.reduce((a, s) => a + s.items.length, 0)})</span></summary><p class="hint">Tvarka gali keistis – pasiūlymai laukiami.</p>` +
    ROADMAP.map(s => `<details class="road-sec"><summary>${esc(s.name)} <b>${s.items.length}</b></summary>${list(s.items)}</details>`).join('') + '</details>';
  if (panel) panel.insertAdjacentHTML('beforeend', '');
  // kiekvieno skyriaus apačioje – „Netrukus šiame skyriuje“ (pridedama atidarant meniu, nes kai kurie skydeliai pildomi vėliau)
  document.querySelectorAll('#menu .menu-item').forEach(mi => {
    const btn = mi.querySelector('.menu-btn'), label = btn?.childNodes[0]?.textContent.trim(), sec = ROADMAP.find(s => s.menu && s.menu === label);
    if (!sec) return;
    if (sec.soon) {   // dar nesukurtas skyrius – pilkas, su „netrukus bus“
      mi.querySelector('.drop').innerHTML = `<h2>${esc(sec.name)}</h2><p class="soon-note">Netrukus bus. Šiame skyriuje atsiras:</p>${list(sec.items)}`;
      return;
    }
    btn.addEventListener('click', () => setTimeout(() => {
      const drop = mi.querySelector('.drop'); if (!drop || drop.querySelector('.road-soon')) return;
      const d = document.createElement('details'); d.className = 'road-soon';
      d.innerHTML = `<summary>Netrukus šiame skyriuje</summary>${list(sec.items)}`;
      drop.append(d);
    }, 0));
  });
})();
