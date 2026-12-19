// „Ruošiama“: kas planuojama kiekviename skyriuje. Rodoma meniu „Ruošiama“ ir kiekvieno skyriaus apačioje („Netrukus šiame skyriuje“).
// menu – esamo meniu mygtuko tekstas; naujiems skyriams (dar nėra meniu) – null.
window.ROADMAP = [
  { name: 'Reljefas ir 3D', menu: 'Reljefas', items: [
    ['Tikslus LiDAR reljefas (0,5 m)', 'pradedant bandymu Kaune'], ['Horizontalės', 'kas 0,25–1 m'],
    ['Pastatai su tikra stogo forma (LOD2)', 'iš lazerinio skenavimo'], ['Medžiai', 'aukštis ir laja'], ['Saulės potencialas ant stogų', '']] },
  { name: 'Ribos ir sklypai', menu: 'Ribos', items: [
    ['Paieška pagal adresą', ''], ['Kadastro vietovės', ''], ['Žemės ir NT verčių zonos', 'Registrų centro masinis vertinimas'],
    ['NT sandorių kainų tendencijos', 'pagal vietoves']] },
  { name: 'Gamta ir aplinka', menu: 'Gamta', items: [
    ['Saugomos teritorijos ir Natura 2000', ''], ['Upės, ežerai ir jų apsaugos zonos', ''], ['Potvynių grėsmė', ''],
    ['Miškų kirtimai', 'VMT leidimai'], ['Oro kokybė realiu laiku', 'AAA stotys'], ['Triukšmo žemėlapiai', ''], ['Maudyklų vandens kokybė', ''],
    ['Klimatas', 'temperatūra, krituliai, sniegas, saulė'], ['Pažintiniai takai, kempingai, medžioklės plotai', '']] },
  { name: 'Tinklai ir transportas', menu: 'Tinklai', items: [
    ['Keliai su kategorijomis ir apsaugos zonomis', ''], ['Viešasis transportas', 'maršrutai ir stotelės'], ['Geležinkeliai ir Rail Baltica', ''],
    ['Dviračių takai', ''], ['Eismo intensyvumas', ''], ['Laisvos elektros prijungimo galios', 'ESO – saulės ir vėjo parkams'], ['Saulės ir vėjo elektrinės', '']] },
  { name: 'Planai ir statyba', menu: 'Planai', items: [
    ['Rengiami planai ir jų viešinimas', '„Kas planuojama šalia“'], ['3D leistini aukščiai', ''], ['Apribojimai', 'paveldas, specialiosios sąlygos (SŽNS)'],
    ['Statybos leidimai šalia', 'Infostatyba'], ['Raudonosios linijos', 'kur pasiekiama']] },
  { name: 'Gyvenimas', menu: 'Gyvenimas', soon: true, items: [
    ['Mokyklos ir darželiai', 'su brandos egzaminų rezultatais'], ['Sveikata', 'poliklinikos, ligoninės, vaistinės'],
    ['Civilinė sauga', 'priedangos ir sirenos'], ['Eismo įvykiai ir pavojingos vietos', ''], ['Vidutinio greičio matavimo ruožai', ''],
    ['Nusikalstamumas', 'pagal seniūnijas'], ['„Ar gera čia gyventi“ indeksas', 'mokyklos, transportas, triukšmas, oras, paslaugos']] },
  { name: 'Statistika ir ekonomika', menu: 'Statistika', items: [
    ['Įmonės pagal adresą', 'Registrų centras'], ['Atlyginimai įmonėse', 'Sodros atviri duomenys'], ['ES investicijų projektai', ''],
    ['Viešieji pirkimai', 'pagal savivaldybes'], ['Gyventojų projekcijos ir migracija', ''], ['Palyginimas su Latvija ir Estija', '']] },
  { name: 'Valdžia ir rinkimai', menu: 'Valdžia', items: [
    ['Dabartinė valdančioji dauguma ir frakcijos', ''], ['Ministerijų biudžetai', ''], ['Merai ir tarybos iki 2019 m.', ''],
    ['2014–2015 m. ir senesni rinkimai', ''], ['Apygardų ribų pokyčiai', '']] },
  { name: 'Istorija ir kultūra', menu: 'Istorija', items: [
    ['Tikslesnės istorinės sienos', ''], ['Etnografiniai regionai', 'Aukštaitija, Žemaitija, Dzūkija, Suvalkija, Mažoji Lietuva'],
    ['Tarmės ir patarmės', ''], ['Etninė sudėtis', '2021 m. ir istoriniai surašymai'], ['Piliakalniai, dvarai, bažnyčios, muziejai, UNESCO', ''],
    ['Partizanai, tremtis, Holokausto vietos', ''], ['Išnykę kaimai', ''], ['Seni žemėlapiai sluoksniu', '1930-ųjų ir sovietiniai'],
    ['Istorinės savivaldybių ribos', '1990–2000 m.']] },
  { name: 'Valstybės paslaugos', menu: 'Paslaugos', soon: true, items: [
    ['Paslaugos pagal gyvenimo situacijas', '„Perku sklypą“, „Statau namą“, „Kuriu įmonę“…'], ['Įstaigos žemėlapyje', 'Sodra, VMI, Regitra, seniūnijos ir kt.'],
    ['„Ką daryti su šiuo sklypu“', 'nuorodos į reikiamas paslaugas']] },
  { name: 'Braižymas ir eksportas', menu: null, items: [
    ['Aplankai brėžiniams', ''], ['Sujungimas su Google Disku', ''], ['GLB ir LandXML eksportas', ''], ['Savo 3D modelio įkėlimas', 'IFC, GLB'],
    ['„Sklypo paketas“ profesionalams', 'reglamentai, tikslus reljefas, ataskaita']] },
  { name: 'Svetainė', menu: 'Apie', items: [
    ['Apie, šaltiniai ir atsakomybė', ''], ['Pranešti apie klaidą', ''], ['Kas naujo', ''], ['Anglų kalba', ''], ['Patogesnė telefono versija', '']] }];

(() => {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const list = items => `<ul class="road-list">${items.map(([t, d]) => `<li>${esc(t)}${d ? ` <small>${esc(d)}</small>` : ''}</li>`).join('')}</ul>`;
  const panel = document.getElementById('roadPanel');
  if (panel) panel.innerHTML = `<h2>Ruošiama</h2><p class="hint">Kas atsiras žemėlapyje. Tvarka gali keistis – pasiūlymai laukiami.</p>` +
    ROADMAP.map(s => `<details class="road-sec"><summary>${esc(s.name)} <b>${s.items.length}</b></summary>${list(s.items)}</details>`).join('');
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
