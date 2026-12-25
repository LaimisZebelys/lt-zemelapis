// Žemės sluoksniai: geologija, hidrogeologija, naudingosios iškasenos, dirvožemiai, žemės danga.
// Šaltinis – Lietuvos INSPIRE geoportalo WMS paslaugos (Lietuvos geologijos tarnyba, NŽT, EEA CORINE ir kt.).
// Geoportalas nesiunčia CORS antraščių, todėl WebGL plytelių naudoti negalima: vaizdas rodomas kaip
// <img> per visą matomą žemėlapio plotą (GetMap) ir perpiešiamas sustojus. Informacija paspaudus –
// iš iš anksto paruoštų duomenų (data/zeme/, scripts/zeme-duomenys.py); didžiuliams sluoksniams – nuoroda į geoportalą.
(function () {
  const BASE = 'https://www.inspire-geoportal.lt/geoserver/';
  const NASUMAS = 'https://www.geoportal.lt/mapproxy/nzt_dirv_dr10lt_vert/MapServer';
  const GROUPS = [
    { title: 'Geologija', layers: [
      { ws: 'ge', name: 'GE.GeologicUnit.LithogeneticUnit', label: 'Paviršiaus nuogulos (gruntai)', hint: 'kvartero geologinis žemėlapis 1:200 000', local: 'litho', about: 'Kokia žemė (gruntas) slypi po dirvožemiu, iki kelių metrų gylio. Beveik visa ji susidarė per ledynmečius: ledynas paliko moreną (molio, smėlio ir akmenų mišinį), tirpsmo vandenys – smėlį ir žvyrą, prieledyniniai ežerai – molį. Svarbu statyboms ir šuliniams: smėlis vandenį praleidžia, molis – ne.' },
      { ws: 'ge', name: 'GE.GeologicUnit.BiostratigraphicUnit', label: 'Prekvartero uolienos', hint: 'senesni sluoksniai po kvarteru, pagal amžių', local: 'bio', about: 'Senosios uolienos po ledynų suneštais sluoksniais – dažniausiai keliasdešimties ar šimtų metrų gylyje. Spalva rodo, kada uoliena susidarė: nuo silūro (prieš ~430 mln. metų) iki neogeno (prieš kelis mln. metų). Daugumą jų suklostė jūros, tuomet dengusios Lietuvą. Iš jų kasama klintis, dolomitas, kreida, gipsas.' },
      { ws: 'ge', name: 'GE.GeomorphologicFeature', label: 'Geomorfologija', hint: 'reljefo formos ir jų kilmė', local: 'geom', about: 'Kaip susidarė vietovės reljefas: ledyno supiltos kalvos ir lygumos, tirpsmo vandenų smėlio lygumos, buvusių ežerų dugnai, upių slėniai, kopos. Beveik visas Lietuvos paviršius – paskutinio ledynmečio palikimas (prieš ~25–12 tūkst. metų).' },
      { ws: 'ge', name: 'GE.GeologicFault', label: 'Tektoniniai lūžiai', thin: true, about: 'Senos žemės plutos plyšimo linijos giliai po žeme. Šiandien jos ramios ir paviršiuje nematomos, bet svarbios geologams ir požeminiam vandeniui.' }
    ] },
    { title: 'Požeminis vanduo', layers: [
      { ws: 'ge_hg', name: 'GE.GroundWaterbody', label: 'Požeminio vandens telkiniai', local: 'gwb', thin: true, about: 'Plotai, iš kurių imamas požeminis (šulinių ir vandenviečių) vanduo. Būklė rodo, ar vanduo pakitęs dėl žmogaus veiklos.' },
      { ws: 'ge_hg', name: 'GE.Aquifer', label: 'Vandeningieji sluoksniai', hint: 'tik senesni (kreidos–devono) – ne visoje šalyje', local: 'aquifer', about: 'Požeminiai sluoksniai (smėlis, smiltainis, plyšiuota klintis), kuriuose kaupiasi ir teka vanduo – iš jų tiekiamas geriamasis vanduo. Sluoksniai guli vienas ant kito, todėl vienoje vietoje jų gali būti keli. Rinkinyje (Lietuvos geologijos tarnyba, INSPIRE) yra tik viršutinės kreidos, juros, permo ir kai kurie viršutinio devono vandeningieji sluoksniai – jie paplitę vakarų, pietvakarių ir šiaurės Lietuvoje. Šiaurės rytuose ir rytuose jų nėra: ten vanduo imamas iš kvartero ir vidurinio devono sluoksnių, kurie į šį rinkinį neįtraukti, todėl ten žemėlapis tuščias.' },
      { ws: 'ge_hg', name: 'GE.Aquitard', label: 'Silpnai laidūs sluoksniai', local: 'aquitard', about: 'Vandeniui sunkiai praeinami sluoksniai (molis, mergelis). Jie skiria vandeningus sluoksnius ir saugo giluminį vandenį nuo taršos iš paviršiaus.' }
    ] },
    { title: 'Naudingosios iškasenos', layers: [
      { ws: 'mr', name: 'MR.Mine', local: 'mine', label: 'Karjerų tankumas', hint: 'karjerų skaičius 10 km gardelėse', about: 'Kiek karjerų (žvyro, smėlio, molio, durpių) yra kiekviename 10 × 10 km kvadrate – rodo, kur daugiausia kasama naudingųjų iškasenų.' },
      { ws: 'lc', name: 'LC.LandCoverSurfaces.Peatland_2026', raster: 'peat', label: 'Durpžemiai (organinės nuogulos)', minzoom: 9, about: 'Plotai, kur žemė susidariusi iš durpių – nesupuvusių pelkių augalų. Tai esamos ar nusausintos pelkės: drėgna, minkšta, statyti sunku.' }
    ] },
    { title: 'Dirvožemiai', layers: [
      { arc: NASUMAS, show: '0,1,2,3', name: 'nasumas', label: 'Žemės našumas (derlingumas)', hint: 'našumo balas 0–100; priartinus – kiekvienas kontūras, toliau – vidurkiai pagal kadastro vietoves, seniūnijas, savivaldybes', identify: [0, 1, 2, 3], about: 'Kiek žemė tinka ūkininkauti: 100 balų – geriausia, 30–40 ir mažiau – menkos, smėlėtos ar šlapios žemės. Balas naudojamas žemės vertei nustatyti.' },
      { ws: 'so', name: 'SO.SoilBody', raster: 'soil', label: 'Dirvožemių žemėlapis', hint: 'M 1:10 000, grupės pagal LTDK-99', minzoom: 12, about: 'Viršutinis derlingas žemės sluoksnis pagal tipus. Išplautžemiai ir rudžemiai – derlingiausi, smėlžemiai – smėlėti ir nederlingi, šlynžemiai – šlapi, per daug drėgni.' },
      { ws: 'lc', name: 'LC.LandCoverSurfaces.SoilErosion_2026', raster: 'erosion', label: 'Dirvožemio erozija', minzoom: 9, about: 'Kur dirvą nuplauna lietus ar nupusto vėjas – dažniausiai kalvų šlaituose. Ten dirvožemis plonesnis ir mažiau derlingas.' }
    ] },
    { title: 'Žemės danga ir naudojimas', layers: [
      { ws: 'lc', name: 'LC.LandCoverSurfaces.CORINE', label: 'CORINE žemės danga', hint: 'miškai, laukai, užstatyta, pelkės, vandenys (2018)', local: 'corine', about: 'Kas dengia žemę: miškai, laukai, pievos, miestai, vandenys, pelkės. Europos žemėlapis pagal palydovines nuotraukas (2018 m.), mažiausias pažymėtas plotas – 25 ha.' },
      { ws: 'lc', name: 'LC.LandCoverSurfaces.AgriculturalArea_2026', raster: 'agri', label: 'Žemės ūkio naudmenos', minzoom: 9, about: 'Žemės ūkio plotai: dirbama žemė, pievos ir ganyklos, sodai.' },
      { ws: 'lc', name: 'LC.LandCoverSurfaces.EcoLandscapeElement_2026', raster: 'eco', label: 'Kraštovaizdžio elementai', hint: 'gyvatvorės, medžių juostos, tvenkiniai', minzoom: 9, about: 'Smulkūs gamtos elementai tarp laukų: gyvatvorės, medžių eilės, pavieniai medžiai, tvenkiniai. Svarbūs paukščiams ir vabzdžiams.' }
    ] }
  ];
  // Savi spalvų stiliai (SLD_BODY): geoportalo numatytasis geologijos stilius rodo tik kontūrus arba nieko.
  // like – dalis reikšmės (nepaisant raidžių dydžio), eq – tiksli reikšmė.
  // Dirvožemio našumo balas (NŽT / ŽŪDC, Dirv_DR10LT vertinimas) – ArcGIS MapServer, vaizdas per export (EPSG:3857)
  const STYLES = {
    // spalvos – kaip paslaugos legendoje (paslauga pati piešia, čia tik legenda)
    nasumas: { title: 'Našumo balas', legendOnly: true, rules: [
      ['iki 22', '#ffffbe'], ['22–27', '#ffff73'], ['27–32', '#eddbaf'], ['32–37', '#f7be43'], ['37–42', '#ffbebe'], ['42–47', '#ff8f7a'],
      ['47–52', '#f27066'], ['52–57', '#ffbee8'], ['57–62', '#ff73df'], ['62–67', '#ca7af5'], ['daugiau nei 67', '#a900e6'], ['nėra duomenų (ne žemės ūkio naudmenos)', '#beffe8']
    ] },
    'GE.GeologicUnit.LithogeneticUnit': { field: 'eventenvironment_title', title: 'Nuogulų kilmė', rules: [
      ['Moreninės (ledyno) nuogulos', '#d6b37a', { like: ['glacier', 'subglacial', 'englacial'] }],
      ['Ledyno tirpsmo vandenų (smėlis, žvyras)', '#f3d46b', { like: ['glaciofluvial', 'outwash'] }],
      ['Prieledyninių ežerų (molis, aleuritas)', '#a9c6e6', { like: ['laciolacustrine'] }],
      ['Ežerų nuogulos', '#7fb2d4', { eq: ['lacustrine setting'] }],
      ['Upių slėnių nuogulos', '#9fd39d', { like: ['alluvial', 'elta'] }],
      ['Pelkių nuogulos, durpės', '#8a6a49', { like: ['bog', 'swamp', 'wetland'] }],
      ['Vėjo (eolinės) nuogulos, kopos', '#fbeab0', { like: ['eolian', 'dune'] }],
      ['Jūros, marių, pajūrio nuogulos', '#4f9cc0', { like: ['marine', 'lagoonal', 'oastal plain', 'shoreline', 'shelf'] }],
      ['Šlaitų ir kitos', '#c8c8c8', { else: true }]
    ] },
    'GE.GeologicUnit.BiostratigraphicUnit': { field: 'oldernamedage_title', title: 'Geologinis periodas', rules: [
      ['Neogenas', '#ffe619', { eq: ['Piacenzian', 'Neogene'] }],
      ['Paleogenas', '#fd9a52', { eq: ['Danian', 'Selandian', 'Bartonian', 'Priabonian', 'Paleogene'] }],
      ['Vėlyvoji kreida', '#a6d84a', { eq: ['Cenomanian', 'Turonian', 'Coniacian', 'Santonian', 'Campanian', 'Maastrichtian'] }],
      ['Ankstyvoji kreida', '#8ccd57', { eq: ['Albian'] }],
      ['Jura', '#34b2c9', { eq: ['Callovian', 'Oxfordian'] }],
      ['Triasas', '#9c5fa8', { eq: ['Induan'] }],
      ['Permas', '#f04028', { eq: ['Artinskian', 'Wuchiapingian'] }],
      ['Karbonas', '#67a599', { eq: ['Tournaisian'] }],
      ['Devonas', '#cb8c37', { eq: ['Eifelian', 'Givetian', 'Frasnian', 'Famennian'] }],
      ['Silūras', '#b3e1b6', { eq: ['Homerian', 'Pridoli'] }]
    ] },
    // dirvožemiai: LTDK-99 kodo pirmosios raidės – I lygio grupė (numatytasis geoportalo stilius matomas tik iki 1:10 000)
    'LC.LandCoverSurfaces.Peatland_2026': { field: 'class_title', rules: [['Durpžemis (durpinis dirvožemis)', '#8a6a49', { eq: ['drp'] }]] },
    'LC.LandCoverSurfaces.SoilErosion_2026': { field: 'class_title', rules: [['Eroduotas dirvožemis', '#e57373', { eq: ['sle'] }]] },
    'LC.LandCoverSurfaces.AgriculturalArea_2026': { field: 'class_title', rules: [
      ['Ariama žemė', '#f3df7a', { eq: ['Arable land'] }], ['Daugiametės pievos ir ganyklos', '#9ccc65', { eq: ['Permanent grassland'] }],
      ['Sodai, uogynai, daugiamečiai sodiniai', '#ef9a3c', { eq: ['Permanent crop'] }]] },
    'LC.LandCoverSurfaces.EcoLandscapeElement_2026': { field: 'class_title', outline: [{ max: 25000, w: 0.4, op: 0.5 }], rules: [
      ['Medžių ir krūmų juostos, giraitės', '#2e7d32', { eq: ['Woody'] }], ['Šlapynės, tvenkiniai', '#1e88e5', { eq: ['Wet'] }]] },
    'MR.Mine': { field: 'description', outline: [{ w: 0.5, op: 0.5 }], rules: [
      ['1 karjeras', '#ffe0b2', { eq: ['Mine count in one polygon 1'] }], ['2 karjerai', '#ffb74d', { eq: ['Mine count in one polygon 2'] }],
      ['3–4 karjerai', '#fb8c00', { eq: ['Mine count in one polygon 3', 'Mine count in one polygon 4'] }], ['5 ir daugiau karjerų', '#d84315', { else: true }]] },
    'SO.SoilBody': { field: 'soilbodylabel', title: 'Dirvožemių grupės (LTDK-99)', maxScale: 150000, rules: [
      ['Išplautžemiai (ID)', '#d9a05b', { pre: ['ID'] }],
      ['Rudžemiai (RD)', '#b5783a', { pre: ['RD'] }],
      ['Balkšvažemiai (JI)', '#e8d8b0', { pre: ['JI'] }],
      ['Palvažemiai (PD)', '#cdb98a', { pre: ['PD'] }],
      ['Jauražemiai (JD)', '#f0c9a8', { pre: ['JD'] }],
      ['Smėlžemiai (SD)', '#f6e7a1', { pre: ['SD'] }],
      ['Šlynžemiai (GL)', '#8fb3c9', { pre: ['GL'] }],
      ['Salpžemiai (AD)', '#9fd39d', { pre: ['AD'] }],
      ['Pradžiažemiai, eroduoti (PR)', '#e3a3a3', { pre: ['PR'] }],
      ['Durpžemiai ir kiti', '#8a6a49', { else: true }]
    ] },
    // CORINE: standartinės CORINE spalvos; ribos tik priartinus ir plonos (numatytasis stilius toli – juoda košė)
    'LC.LandCoverSurfaces.CORINE': { field: 'class_href', title: 'Žemės danga (CORINE)',
      outline: [{ max: 60000, w: 0.5, op: 0.45 }, { min: 60000, max: 200000, w: 0.3, op: 0.2 }], rules: [
      ['Miestų užstatymas', '#e6004d', { like: ['/11'] }],
      ['Pramonė, keliai, uostai, oro uostai', '#cc4df2', { like: ['/12'] }],
      ['Karjerai, sąvartynai, statybvietės', '#a600cc', { like: ['/13'] }],
      ['Parkai, sporto ir poilsio vietos', '#ffa6ff', { like: ['/14'] }],
      ['Ariama žemė', '#ffffa8', { like: ['/21'] }],
      ['Sodai ir uogynai', '#f2a64d', { like: ['/22'] }],
      ['Pievos ir ganyklos', '#e6e64d', { like: ['/23'] }],
      ['Mišrūs žemės ūkio plotai', '#ffe64d', { like: ['/24'] }],
      ['Lapuočių miškai', '#80ff00', { like: ['/311'] }],
      ['Spygliuočių miškai', '#00a600', { like: ['/312'] }],
      ['Mišrūs miškai', '#4dff00', { like: ['/313'] }],
      ['Krūmynai, kirtavietės, natūralios pievos', '#ccf24d', { like: ['/32'] }],
      ['Kopos, smėlynai, retos augmenijos plotai', '#e6e6e6', { like: ['/33'] }],
      ['Pelkės', '#a6a6ff', { like: ['/411'] }],
      ['Durpynai (aukštapelkės)', '#4d4dff', { like: ['/412'] }],
      ['Upės, ežerai, tvenkiniai', '#80f2e6', { like: ['/51'] }],
      ['Marios ir jūra', '#00ccf2', { like: ['/52'] }]
    ] },
    'GE.GeomorphologicFeature': { field: 'naturalgeomorphologicfeaturetype_title', title: 'Reljefo kilmė', rules: [
      ['Ledyninės formos (moreninės)', '#d6b37a', { eq: ['glacial features'] }],
      ['Ledyno tirpsmo vandenų formos', '#f3d46b', { eq: ['glaciofluvial features'] }],
      ['Prieledyninių ežerų lygumos', '#a9c6e6', { eq: ['glaciolacustrine features'] }],
      ['Ežerinės formos', '#7fb2d4', { eq: ['lacustrine features'] }],
      ['Upių slėniai', '#9fd39d', { eq: ['alluvial and fluvial features', 'fluvial features'] }],
      ['Šlaitai', '#c9b8a0', { eq: ['slope features'] }],
      ['Vėjo formos, kopos', '#fbeab0', { eq: ['eolian features'] }],
      ['Pajūrio šlapynės ir pakrantės', '#4f9cc0', { eq: ['coastal wetland features', 'litoral features'] }],
      ['Erozinis paviršius', '#e2a3a3', { eq: ['erosion surface'] }]
    ] }
  };
  const xesc = v => v.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  // kompaktiškas SLD (be vardų erdvių – GeoServer jį priima), nes GET užklausa ribojama ~8 000 simbolių
  function sld(name) {
    const st = STYLES[name]; if (!st || st.legendOnly) return '';
    const P = `<PropertyName>${st.field}</PropertyName>`;
    const cond = r => r.else ? null : [
      ...(r.pre || []).map(v => `<PropertyIsLike wildCard='*' singleChar='.' escape='!'>${P}<Literal>${xesc(v)}*</Literal></PropertyIsLike>`),
      ...(r.like || []).map(v => `<PropertyIsLike wildCard='*' singleChar='.' escape='!'>${P}<Literal>*${xesc(v)}*</Literal></PropertyIsLike>`),
      ...(r.eq || []).map(v => `<PropertyIsEqualTo>${P}<Literal>${xesc(v)}</Literal></PropertyIsEqualTo>`)];
    const rules = st.rules.map(([, color, r]) => {
      const c = cond(r);
      const filter = !c ? '<ElseFilter/>' : `<Filter>${c.length > 1 ? `<Or>${c.join('')}</Or>` : c[0]}</Filter>`;
      const sc = st.maxScale ? `<MaxScaleDenominator>${st.maxScale}</MaxScaleDenominator>` : '';
      return `<Rule>${filter}${sc}<PolygonSymbolizer><Fill><CssParameter name='fill'>${color}</CssParameter></Fill></PolygonSymbolizer></Rule>`;
    }).join('');
    const scale = o => (o.min ? `<MinScaleDenominator>${o.min}</MinScaleDenominator>` : '') + (o.max ? `<MaxScaleDenominator>${o.max}</MaxScaleDenominator>` : '');
    const outline = st.outline || [{ max: Math.min(st.maxScale || 1e9, 60000), w: 0.4, op: 0.6 }, ...(st.maxScale && st.maxScale <= 60000 ? [] : [{ min: 60000, max: Math.min(st.maxScale || 1e9, 300000), w: 0.25, op: 0.3 }])];
    const line = `<FeatureTypeStyle>${outline.map(o => `<Rule>${scale(o)}<PolygonSymbolizer><Stroke><CssParameter name='stroke'>#5a5048</CssParameter><CssParameter name='stroke-width'>${o.w}</CssParameter>${o.op < 1 ? `<CssParameter name='stroke-opacity'>${o.op}</CssParameter>` : ''}</Stroke></PolygonSymbolizer></Rule>`).join('')}</FeatureTypeStyle>`;
    return `<StyledLayerDescriptor version='1.0.0'><NamedLayer><Name>${name}</Name><UserStyle><FeatureTypeStyle>${rules}</FeatureTypeStyle>${line}</UserStyle></NamedLayer></StyledLayerDescriptor>`;
  }
  // koduojami tik būtini simboliai (encodeURIComponent ištęstų užklausą ~1,5 karto)
  const qenc = v => v.replace(/[%<>"# &+\n]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0'));
  const ALL = GROUPS.flatMap(g => g.layers);
  // šaltinis žemėlapio apačioje: geologija – LGT, dirvožemiai ir naudmenos – NŽT, CORINE – Copernicus (EEA)
  const geoAttr = l => l.name === 'LC.LandCoverSurfaces.CORINE' ? 'Žemės danga: Copernicus CORINE Land Cover (EEA)'
    : /^(ge|ge_hg|mr)$/.test(l.ws) ? 'Geologija: Lietuvos geologijos tarnyba (INSPIRE geoportalas)'
    : l.name === 'nasumas' ? 'Žemės našumas: NŽT (geoportal.lt)'
    : l.ws === 'so' ? 'Dirvožemiai: NŽT (INSPIRE geoportalas)' : 'INSPIRE geoportalas (NŽT, AAA)';
  ALL.forEach(l => l.id = 'geo-' + l.name.replace(/[^A-Za-z0-9]+/g, '-').toLowerCase());
  const R = 20037508.342789244;
  const merc = (lng, lat) => [lng * R / 180, Math.log(Math.tan((90 + lat) * Math.PI / 360)) * R / Math.PI];
  const unmerc = (x, y) => [x / R * 180, Math.atan(Math.exp(y / R * Math.PI)) * 360 / Math.PI - 90];
  const legendUrl = l => `${BASE}${l.ws}/ows?service=WMS&version=1.3.0&request=GetLegendGraphic&format=image/png&width=16&height=16&layer=${l.name}&LEGEND_OPTIONS=fontAntiAliasing:true;fontSize:11;fontColor:0xECEBE8;bgColor:0x2B2A28;dpi:192&transparent=false`;
  const T = window.GEO_LT || {};
  const fieldOf = f => f === 'age' ? 'oldernamedage_title' : f;
  const tr1 = (field, x) => T[fieldOf(field)]?.[x] ?? T.any?.[x] ?? x;
  const tr = (field, v) => !v ? '' : (T[fieldOf(field)]?.[v] ?? T.any?.[v] ?? v.split(',').map(x => tr1(field, x.trim())).join(', '));
  const FIELD_LT = {
    material_title: 'Nuogulos', eventenvironment_title: 'Susidarymo aplinka', eventprocess_title: 'Procesas',
    oldernamedage_title: 'Amžius (nuo)', youngernamedage_title: 'Amžius (iki)', naturalgeomorphologicfeaturetype_title: 'Reljefo tipas',
    localid: 'Kodas', age: 'Amžius', relatedactivity_title: 'Kasimo būdas', conditionofgroundwaterbody_title: 'Būklė', mineralization_title: 'Mineralizacija', description: 'Aprašymas', class_href: 'Žemės danga'
  };

  window.GeoLayers = function ({ map, root, esc, showCard, pointRows, beforeLayer }) {
    const on = new Set(); let opacity = +(localStorage.getItem('ltz-geo-opacity') || 0.75);
    // kiekvieno sluoksnio ryškumas (keičiamas legendoje); jei nenustatytas – bendras iš meniu
    const perOp = (() => { try { return JSON.parse(localStorage.getItem('ltz-geo-op-each')) || {}; } catch { return {}; } })();
    const opOf = l => perOp[l.id] ?? opacity;
    const local = {}; // id → Promise({fields, values, features})
    root.innerHTML = `<h2>Gamta, žemė ir gelmės</h2>
      ${GROUPS.map(g => `<details class="geo-grp"><summary>${g.title} <span class="geo-n"></span></summary>` + g.layers.map(l => `
        <label class="row"><input type="checkbox" data-geo="${l.id}"> ${l.label}${l.hint || l.minzoom ? ` <small>${[l.hint, l.minzoom ? `matoma priartinus (nuo ${l.minzoom} mastelio)` : ''].filter(Boolean).join(' · ')}</small>` : ''}</label>`).join('') + '</details>').join('')}
      <div class="geo-op"><label for="geoOp">Ryškumas</label><input type="range" id="geoOp" min="0.2" max="1" step="0.05" value="${opacity}"><output>${Math.round(opacity * 100)} %</output></div>
      <p class="note" id="geoNote" hidden></p>
      <p class="hint">Paspaudus žemėlapį rodoma, kas yra toje vietoje. Šaltinis – <a href="https://www.inspire-geoportal.lt" target="_blank" rel="noopener">INSPIRE geoportalas</a> (Lietuvos geologijos tarnyba, NMA, NŽT, EEA); žemės našumas – <a href="https://www.geoportal.lt" target="_blank" rel="noopener">geoportal.lt</a> (NŽT, ŽŪDC).</p>`;
    const $ = s => root.querySelector(s);

    // ---------- vaizdas: <img> virš žemėlapio ----------
    const box = document.createElement('div'); box.className = 'geo-overlay';
    map.getCanvasContainer().insertBefore(box, map.getCanvas().nextSibling);
    const imgs = new Map(); // id → {el, bbox}
    const place = o => { if (map.getZoom() >= 9 && [...on].some(l => imgs.get(l.id) === o && nativeOk(l))) { o.el.hidden = true; return; } OverlayWarp.place(map, o.el, o.bbox, o.css); };
    // ---------- vietiniai duomenys piešiami pačiame žemėlapyje (ne <img> virš jo), kad keliai ir kitos linijos galėtų būti viršuje ----------
    const NATIVE_Z = 9; // nuo šio mastelio – vietiniai duomenys; toliau – geoportalo vaizdas
    const ruleColor = (st, v) => {
      let s0 = String(v ?? '').toLowerCase(); if (/^\d+$/.test(s0)) s0 = '/' + s0; // CORINE vietiniuose duomenyse – tik kodas (111), taisyklėse – „…/11“
      for (const [, c, r] of st.rules) {
        if (!r || r.else) return c;
        if ((r.eq || []).some(x => s0 === String(x).toLowerCase())) return c;
        if ((r.like || []).some(x => s0.includes(String(x).toLowerCase()))) return c;
        if ((r.pre || []).some(x => s0.startsWith(String(x).toLowerCase()))) return c;
      }
      return null;
    };
    const nativeOk = l => (l.local && STYLES[l.name]?.field && !STYLES[l.name].legendOnly) || (l.raster && STYLES[l.name]?.rules);
    const nat = new Map(); // id → { keys:Set, feats:[], layers:[] }
    const natBefore = () => map.getLayer(beforeLayer) ? beforeLayer : undefined;
    async function nativeVector(l) {
      const st = STYLES[l.name], src = 'gl-' + l.id;
      let n = nat.get(l.id); if (!n) nat.set(l.id, n = { keys: new Set(), feats: [], layers: [src + '-f'] });
      const meta = await loadLocal(l.local); if (!meta || !on.has(l)) return;
      const fi = meta.fields.indexOf(st.field);
      const conv = d => (d?.features || []).map(f => { const col = ruleColor(st, fi >= 0 ? d.values[fi][f.p[fi]] : null); return col && { type: 'Feature', properties: { col }, geometry: f.g }; }).filter(Boolean);
      if (TILED.has(l.local)) {
        const b = map.getBounds(), ks = [];
        for (let ix = Math.floor((b.getWest() - meta.x0) / meta.dx); ix <= Math.floor((b.getEast() - meta.x0) / meta.dx); ix++)
          for (let iy = Math.floor((b.getSouth() - meta.y0) / meta.dy); iy <= Math.floor((b.getNorth() - meta.y0) / meta.dy); iy++) { const k = ix + '_' + iy; if (meta.tiles.includes(k) && !n.keys.has(k)) ks.push(k); }
        for (const k of ks.slice(0, forceNative ? 40 : 12)) { n.keys.add(k); const t = await cached(l.local + '/' + k, `data/zeme/${l.local}/${k}.json.gz`); n.feats.push(...conv({ ...meta, features: t?.features })); }
        if (!ks.length && map.getSource(src)) return;
      } else if (!n.keys.has('*')) { n.keys.add('*'); n.feats = conv(meta); }
      if (!on.has(l)) return;
      const fc = { type: 'FeatureCollection', features: n.feats };
      if (map.getSource(src)) map.getSource(src).setData(fc);
      else { map.addSource(src, { type: 'geojson', data: fc, attribution: geoAttr(l) }); map.addLayer({ id: src + '-f', type: 'fill', source: src, minzoom: forceNative ? 0 : NATIVE_Z, paint: { 'fill-color': ['get', 'col'], 'fill-opacity': opOf(l), 'fill-antialias': false } }, natBefore()); }
    }
    // rastro langelis (kodų PNG) → spalvotas paveikslėlis pagal legendą
    async function cellUrl(l, k, cols) {
      const img = new Image(); img.src = `data/zeme-r/${l.raster}/${k}.png`; await img.decode().catch(() => null); if (!img.naturalWidth) return null;
      const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
      const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0);
      const d = ctx.getImageData(0, 0, c.width, c.height), px = d.data;
      for (let i = 0; i < px.length; i += 4) { const v = px[i], cc = v && cols[v - 1]; if (cc) { px[i] = cc[0]; px[i + 1] = cc[1]; px[i + 2] = cc[2]; px[i + 3] = 255; } else px[i + 3] = 0; }
      ctx.putImageData(d, 0, 0);
      return c.toDataURL('image/png');
    }
    // ataskaitų vaizdams: nurodytus sluoksnius nupiešia KITAME (paslėptame) žemėlapyje M, pagrindinio žemėlapio neliečia
    async function renderOn(M, keys, b) { // b – [vakarai, pietūs, rytai, šiaurė]
      const added = [], before = M.getLayer('snap-ol-case') ? 'snap-ol-case' : undefined;
      for (const l of ALL.filter(l => (keys.includes(l.local) || keys.includes(l.raster)) && nativeOk(l))) {
        const st = STYLES[l.name], op = Math.max(0.8, opOf(l));
        if (l.raster) {
          const m = await (rmeta[l.raster] ||= fetch(`data/zeme-r/${l.raster}/meta.json`).then(r => r.ok ? r.json() : null).catch(() => null)); if (!m) continue;
          const cols = st.rules.map(r => r[1].match(/\w\w/g).map(h => parseInt(h, 16)));
          for (let ix = Math.floor((b[0] - m.x0) / m.dx); ix <= Math.floor((b[2] - m.x0) / m.dx); ix++)
            for (let iy = Math.floor((b[1] - m.y0) / m.dy); iy <= Math.floor((b[3] - m.y0) / m.dy); iy++) {
              const k = ix + '_' + iy; if (!m.cells.includes(k)) continue;
              const url = await cellUrl(l, k, cols); if (!url) continue;
              const x0 = m.x0 + ix * m.dx, y0 = m.y0 + iy * m.dy, id = `sg-${l.id}-${k}`;
              M.addSource(id, { type: 'image', url, attribution: geoAttr(l), coordinates: [[x0, y0 + m.dy], [x0 + m.dx, y0 + m.dy], [x0 + m.dx, y0], [x0, y0]] });
              M.addLayer({ id, type: 'raster', source: id, paint: { 'raster-opacity': op, 'raster-resampling': 'linear', 'raster-fade-duration': 0 } }, before);
              added.push(id);
            }
        } else {
          const meta = await loadLocal(l.local); if (!meta) continue;
          const fi = meta.fields.indexOf(st.field), feats = [];
          const conv = d => (d?.features || []).forEach(f => { const col = ruleColor(st, fi >= 0 ? d.values[fi][f.p[fi]] : null); if (col) feats.push({ type: 'Feature', properties: { col }, geometry: f.g }); });
          if (TILED.has(l.local)) {
            const ks = [];
            for (let ix = Math.floor((b[0] - meta.x0) / meta.dx); ix <= Math.floor((b[2] - meta.x0) / meta.dx); ix++)
              for (let iy = Math.floor((b[1] - meta.y0) / meta.dy); iy <= Math.floor((b[3] - meta.y0) / meta.dy); iy++) { const k = ix + '_' + iy; if (meta.tiles.includes(k)) ks.push(k); }
            for (const k of ks.slice(0, 80)) { const t = await cached(l.local + '/' + k, `data/zeme/${l.local}/${k}.json.gz`); conv({ ...meta, features: t?.features }); }
          } else conv(meta);
          const id = 'sg-' + l.id;
          M.addSource(id, { type: 'geojson', data: { type: 'FeatureCollection', features: feats } });
          M.addLayer({ id, type: 'fill', source: id, paint: { 'fill-color': ['get', 'col'], 'fill-opacity': op, 'fill-antialias': true } }, before);
          added.push(id);
        }
      }
      return () => { for (const id of added) { if (M.getLayer(id)) M.removeLayer(id); if (M.getSource(id)) M.removeSource(id); } };
    }
    async function nativeRaster(l) {
      const st = STYLES[l.name];
      let n = nat.get(l.id); if (!n) nat.set(l.id, n = { keys: new Set(), layers: [] });
      const m = await (rmeta[l.raster] ||= fetch(`data/zeme-r/${l.raster}/meta.json`).then(r => r.ok ? r.json() : null).catch(() => null)); if (!m || !on.has(l)) return;
      const b = map.getBounds(), cols = st.rules.map(r => r[1].match(/\w\w/g).map(h => parseInt(h, 16)));
      for (let ix = Math.floor((b.getWest() - m.x0) / m.dx); ix <= Math.floor((b.getEast() - m.x0) / m.dx); ix++)
        for (let iy = Math.floor((b.getSouth() - m.y0) / m.dy); iy <= Math.floor((b.getNorth() - m.y0) / m.dy); iy++) {
          const k = ix + '_' + iy; if (!m.cells.includes(k) || n.keys.has(k)) continue; n.keys.add(k);
          const url = await cellUrl(l, k, cols); if (!url || !on.has(l)) continue;
          const x0 = m.x0 + ix * m.dx, y0 = m.y0 + iy * m.dy, id = `gr-${l.id}-${k}`;
          map.addSource(id, { type: 'image', url, attribution: geoAttr(l), coordinates: [[x0, y0 + m.dy], [x0 + m.dx, y0 + m.dy], [x0 + m.dx, y0], [x0, y0]] });
          map.addLayer({ id, type: 'raster', source: id, minzoom: forceNative ? 0 : Math.max(NATIVE_Z, l.minzoom || 0), paint: { 'raster-opacity': opOf(l), 'raster-resampling': 'nearest', 'raster-fade-duration': 0 } }, natBefore());
          n.layers.push(id);
        }
    }
    function nativeOff(l) {
      const n = nat.get(l.id); if (!n) return;
      for (const id of n.layers) { if (map.getLayer(id)) map.removeLayer(id); if (map.getSource(id)) map.removeSource(id); }
      const src = 'gl-' + l.id; if (map.getSource(src)) map.removeSource(src);
      nat.delete(l.id);
    }
    const note = (txt, err) => { const n = $('#geoNote'); n.hidden = !txt; n.textContent = txt || ''; n.dataset.err = err ? 1 : ''; };
    let reqT;
    function refresh() {
      clearTimeout(reqT);
      reqT = setTimeout(() => {
        if (!on.size) return;
        box.hidden = false; if (!$('#geoNote').dataset.err) note('');
        const v = OverlayWarp.view(map), { bbox, W, H } = v;
        for (const l of on) {
          const o = imgs.get(l.id);
          if (l.minzoom && map.getZoom() < l.minzoom) { o.el.hidden = true; continue; }
          if (nativeOk(l) && (forceNative || map.getZoom() >= NATIVE_Z)) { o.el.hidden = true; (l.raster ? nativeRaster(l) : nativeVector(l)).catch(e => console.warn('geo', e)); continue; }
          const url = l.arc ? `${l.arc}/export?bbox=${bbox.join(',')}&bboxSR=3857&imageSR=3857&size=${W},${H}&dpi=${v.dpi}&format=png32&transparent=true&layers=show:${l.show}&f=image` : `${BASE}${l.ws}/wms?service=WMS&version=1.1.1&request=GetMap&layers=${l.name}&styles=&format=image/png&transparent=true&srs=EPSG:3857&bbox=${bbox.join(',')}&width=${W}&height=${H}` + (STYLES[l.name] && !l.arc ? '&SLD_BODY=' + qenc(sld(l.name)) : '');
          const im = new Image();
          im.onload = () => { if (!on.has(l)) return; o.el.src = im.src; o.bbox = bbox; o.css = v.css; o.el.hidden = false; place(o); };
          im.onerror = () => note(`„${l.label}“: geoportalas vaizdo negrąžino – gali būti laikinai neprieinamas.`, true);
          im.src = url;
        }
      }, 250);
    }
    map.on('move', () => imgs.forEach(place));
    map.on('moveend', refresh);
    map.on('resize', refresh);

    function setLayer(l, show) {
      if (show) {
        if (!imgs.has(l.id)) { const el = document.createElement('img'); el.alt = ''; el.hidden = true; el.style.opacity = opOf(l);
          // geoportalo stilius – plonos juodos linijos, palydovinėje nuotraukoje beveik nematomos: storinamos ir apvedamos šviesiai
          if (l.thin) el.style.filter = 'drop-shadow(0 0 0.7px #000) drop-shadow(0 0 0.7px #000) drop-shadow(0 0 1.6px #fff) drop-shadow(0 0 1.6px #fff)'; imgs.set(l.id, { el, bbox: null }); }
        on.add(l);
        // tvarka: viršutinis meniu sluoksnis – virš kitų
        [...ALL].filter(x => on.has(x)).reverse().forEach(x => box.append(imgs.get(x.id).el));
        if (l.local) loadLocal(l.local);
      } else { on.delete(l); nativeOff(l); const o = imgs.get(l.id); if (o) { o.el.remove(); o.el.hidden = true; o.bbox = null; } }
      root.querySelectorAll('.geo-grp').forEach(d => { const n = d.querySelectorAll('input:checked').length; d.querySelector('.geo-n').textContent = n || ''; });
      note(''); legend(); refresh();
    }
    // legendos – atskirame langelyje dešinėje viršuje (LegendDock), ne meniu
    const shownLeg = new Set();
    function legend() {
      for (const k of shownLeg) if (![...on].some(l => 'geo:' + l.id === k)) { LegendDock.remove(k); shownLeg.delete(k); }
      for (const l of on) {
        const st = STYLES[l.name] || STYLES[l.name === 'nasumas' ? 'nasumas' : ''];
        const html = st ? `<ul class="geo-sw">${st.rules.map(([t, c]) => `<li><i style="background:${c}"></i>${t}</li>`).join('')}</ul>`
          : l.arc ? '' : `<img src="${legendUrl(l)}" alt="Legenda: ${l.label}" loading="lazy" onload="if(this.naturalWidth>20)this.style.width=(this.naturalWidth/2)+'px'" onerror="this.replaceWith(Object.assign(document.createElement('small'),{textContent:'Legenda nepasiekiama'}))">`;
        LegendDock.set('geo:' + l.id, { title: l.label, html, about: l.about, match: `^g[lr]-${l.id}(-|$)`, opacity: { get: () => opOf(l), set: v => setOp(l, v) } });
        shownLeg.add('geo:' + l.id);
      }
    }
    root.addEventListener('change', e => { const id = e.target.dataset.geo; if (id) setLayer(ALL.find(l => l.id === id), e.target.checked); });
    $('#geoOp').addEventListener('input', e => {
      opacity = +e.target.value; $('.geo-op output').textContent = Math.round(opacity * 100) + ' %';
      localStorage.setItem('ltz-geo-opacity', opacity);
      for (const k in perOp) delete perOp[k]; localStorage.removeItem('ltz-geo-op-each');
      for (const l of ALL) applyOp(l);
      legend();
    });
    function applyOp(l) {
      const v = opOf(l), im = imgs.get(l.id); if (im) im.el.style.opacity = v;
      const n = nat.get(l.id); if (n) for (const id of n.layers) if (map.getLayer(id)) map.setPaintProperty(id, map.getLayer(id).type === 'raster' ? 'raster-opacity' : 'fill-opacity', v);
    }
    function setOp(l, v) { perOp[l.id] = v; localStorage.setItem('ltz-geo-op-each', JSON.stringify(perOp)); applyOp(l); }

    // ---------- informacija paspaudus ----------
    async function gz(url) {
      const r = await fetch(url); if (!r.ok) throw new Error(r.status);
      return JSON.parse(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text());
    }
    const TILED = new Set(['litho', 'geom', 'corine']); // dideli sluoksniai suskaidyti kvadratais (data/zeme/<id>/)
    const cached = (key, url) => local[key] ||= gz(url).catch(() => { delete local[key]; return null; });
    function loadLocal(id) { return cached(id, TILED.has(id) ? `data/zeme/${id}/meta.json.gz` : `data/zeme/${id}.json.gz`); }
    async function dataAt(id, lngLat) {
      const meta = await loadLocal(id); if (!meta || !TILED.has(id)) return meta;
      const k = `${Math.floor((lngLat.lng - meta.x0) / meta.dx)}_${Math.floor((lngLat.lat - meta.y0) / meta.dy)}`;
      if (!meta.tiles.includes(k)) return { ...meta, features: [] };
      const t = await cached(id + '/' + k, `data/zeme/${id}/${k}.json.gz`);
      return t && { ...meta, features: t.features };
    }
    const inside = (g, pt) => { try { return turf.booleanPointInPolygon(pt, g); } catch { return false; } };
    function lookup(d, lngLat) {
      const pt = [lngLat.lng, lngLat.lat], hits = [];
      for (const f of d.features) {
        const b = f.b; if (pt[0] < b[0] || pt[0] > b[2] || pt[1] < b[1] || pt[1] > b[3]) continue;
        if (inside(f.g, pt)) hits.push(f);
        if (hits.length >= 4) break;
      }
      return hits.map(f => {
        const kv = d.fields.map((k, i) => [k, d.values[i][f.p[i]]]).filter(([, v]) => v);
        const o = kv.find(x => x[0] === 'oldernamedage_title'), y = kv.find(x => x[0] === 'youngernamedage_title');
        if (o && y && (o[1] === y[1] || (y[1] || '').startsWith(o[1]))) { o[0] = 'age'; return kv.filter(x => x !== y); }
        return kv;
      });
    }
    const explain = (k, v) => [...new Set(String(v).split(',').map(x => T.explain?.[fieldOf(k)]?.[x.trim()]).filter(Boolean))].join(' ');
    const rows = kv => kv.map(([k, v]) => { const ex = explain(k, v); return `<div class="kv"><span>${esc(FIELD_LT[k] || k)}</span><b>${esc(tr(k, v))}</b></div>${ex ? `<p class="geo-ex">${esc(ex)}</p>` : ''}`; }).join('');
    function infoUrl(l, lngLat) {
      const res = 2 * R / (512 * 2 ** map.getZoom()), [x, y] = merc(lngLat.lng, lngLat.lat), h = 50;
      const bbox = [x - h * res, y - h * res, x + h * res, y + h * res].join(',');
      return `${BASE}${l.ws}/wms?service=WMS&version=1.1.1&request=GetFeatureInfo&layers=${l.name}&query_layers=${l.name}&styles=&srs=EPSG:3857&bbox=${bbox}&width=101&height=101&x=50&y=50&feature_count=5&info_format=text/html`;
    }
    // ArcGIS identify: našumo balas ir jo sudedamosios dalys
    const NAS_LT = { BALAS: 'Našumo balas', BAZ_BALAS: 'Bazinis balas', VIETOVE: 'Kadastro vietovė', SAVIVALDYB: 'Savivaldybė', TIPAS: 'Dirvožemis', Humusas: 'Humusas, %', pH_I: 'pH', P2O5: 'P₂O₅, mg/kg', K2O: 'K₂O, mg/kg', AKMENUOT: 'Akmenuotumo pataisa', KLIMAT: 'Klimato pataisa', MARGUM: 'Margumo pataisa', AGROCHEM: 'Agrochem. pataisa', DREKINAM: 'Melioruota', PLOTAS_N: 'Naudmenų plotas, ha' };
    function arcUrl(l, lngLat, f) {
      const c = map.getCanvas(), b = map.getBounds(), [x0, y0] = merc(b.getWest(), b.getSouth()), [x1, y1] = merc(b.getEast(), b.getNorth()), [x, y] = merc(lngLat.lng, lngLat.lat);
      return `${l.arc}/identify?geometry=${x},${y}&geometryType=esriGeometryPoint&sr=3857&layers=visible:${l.identify.join(',')}&tolerance=1&mapExtent=${x0},${y0},${x1},${y1}&imageDisplay=${c.clientWidth},${c.clientHeight},96&returnGeometry=false&f=${f}`;
    }
    async function arcInfo(l, lngLat) {
      const link = `<a href="${arcUrl(l, lngLat, 'html')}" target="_blank" rel="noopener">duomenys geoportale ↗</a>`;
      try {
        const r = await fetch(arcUrl(l, lngLat, 'json')); const d = await r.json();
        const res = (d.results || []).filter(x => x.attributes); if (!res.length) return '<p class="hint">Šioje vietoje vertinimo nėra (ne žemės ūkio naudmenos).</p>';
        const a = res[0].attributes, lvl = res[0].layerName.replace(/^Dirvožemio našumo balas ?/, '').replace(/[()]/g, '');
        const num = v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) && n >= 0 ? n.toLocaleString('lt-LT', { maximumFractionDigits: 2 }) : null; };
        const b = num(a.BALAS);
        let h = `<div class="kv"><span>Našumo balas${lvl ? ' (vidurkis: ' + esc(lvl) + ')' : ''}</span><b>${b ?? 'nėra duomenų'}</b></div>`;
        for (const [k, t] of Object.entries(NAS_LT)) {
          if (k === 'BALAS' || a[k] == null || a[k] === '' || a[k] === 'Null') continue;
          const v = typeof a[k] === 'number' || /^-?[\d.,]+$/.test(a[k]) ? num(a[k]) : a[k]; if (v == null) continue;
          h += `<div class="kv"><span>${t}</span><b>${esc(String(v))}</b></div>`;
        }
        return h + '<p class="hint">Balas – sutartinis žemės ūkio naudmenų derlingumo įvertis (kuo didesnis, tuo derlingesnė žemė).</p>';
      } catch { return `<p class="hint">${link}</p>`; }
    }
    // klasių rastrai (data/zeme-r/<id>/, scripts/zeme-rastrai.py): pikselio reikšmė = legendos klasės numeris
    const rmeta = {}, rcells = new Map();
    async function rasterAt(id, lngLat) {
      const m = await (rmeta[id] ||= fetch(`data/zeme-r/${id}/meta.json`).then(r => r.ok ? r.json() : null).catch(() => null));
      if (!m) return null;
      const ix = Math.floor((lngLat.lng - m.x0) / m.dx), iy = Math.floor((lngLat.lat - m.y0) / m.dy), k = `${ix}_${iy}`;
      if (!m.cells.includes(k)) return 0;
      let ctx = rcells.get(id + k);
      if (!ctx) {
        const img = new Image(); img.src = `data/zeme-r/${id}/${k}.png`; await img.decode();
        const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
        ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0);
        rcells.set(id + k, ctx); if (rcells.size > 24) rcells.delete(rcells.keys().next().value);
      }
      const W = ctx.canvas.width, Hh = ctx.canvas.height;
      const px = Math.min(W - 1, Math.floor((lngLat.lng - (m.x0 + ix * m.dx)) / m.dx * W)), py = Math.min(Hh - 1, Math.floor(((m.y0 + (iy + 1) * m.dy) - lngLat.lat) / m.dy * Hh));
      return ctx.getImageData(px, py, 1, 1).data[0];
    }
    // paprasti klasių paaiškinimai (dirvožemių grupės)
    const CLASS_EX = {
      'SO.SoilBody': ['', 'Derlingi priemolio ir molio dirvožemiai: molio dalelės išplautos į gilesnį sluoksnį. Vieni geriausių ūkininkauti.',
        'Rudi, dažnai karbonatingi dirvožemiai – patys derlingiausi (pvz. Vidurio Lietuvos lyguma).',
        'Su balkšvu išplautu sluoksniu po armeniu; vidutinio derlingumo, dažnai rūgštūs.',
        'Laikinai permirkstantys: po viršutiniu sluoksniu yra tankus, vandeniui nelaidus sluoksnis.',
        'Rūgštūs, smėlingi, nederlingi dirvožemiai – dažniausiai po pušynais.',
        'Smėlio dirvožemiai – sausi, greitai išdžiūsta, nederlingi.',
        'Nuolat drėgni dirvožemiai: gruntinis vanduo arti paviršiaus, dažnai reikia sausinti.',
        'Upių salpų dirvožemiai, kuriuos užlieja potvyniai; dažnai derlingi, bet drėgni.',
        'Ploni, nesusiformavę dirvožemiai – dažniausiai nuplauti kalvų šlaituose.',
        'Durpžemiai, supilti ar sumaišyti (miestų, karjerų) ir kiti retesni dirvožemiai.'],
      'LC.LandCoverSurfaces.SoilErosion_2026': ['', 'Čia dirvą plauna lietus ar pusto vėjas – viršutinis derlingas sluoksnis plonesnis.'],
      'LC.LandCoverSurfaces.Peatland_2026': ['', 'Žemė iš durpių – esama ar nusausinta pelkė. Drėgna, minkšta, statyti sunku; dirbama žemė čia slūgsta.']
    };
    async function rasterInfo(l, lngLat) {
      const v = await rasterAt(l.raster, lngLat);
      if (v == null) return '<p class="hint">Klasių duomenys neįkelti.</p>';
      if (!v) return '<p class="hint">Šioje vietoje nėra (pagal legendą).</p>';
      const st = STYLES[l.name], r = st?.rules[v - 1]; if (!r) return '<p class="hint">Nežinoma klasė.</p>';
      const ex = CLASS_EX[l.name]?.[v];
      return `<div class="kv"><span>Legendoje</span><b><i class="geo-dot" style="background:${r[1]}"></i>${esc(r[0])}</b></div>${ex ? `<p class="geo-ex">${esc(ex)}</p>` : ''}`;
    }
    function click(e) { if (!on.size) return false; query(e); return true; }
    async function query(e) {
      const layers = [...on];
      showCard(`<p class="eyebrow">Žemė ir gelmės</p><h3>Šioje vietoje</h3><div id="geoInfo">${layers.map(l => `<section data-l="${l.id}"><p class="el-h">${l.label}</p><p class="hint">${l.local || l.raster ? 'Ieškoma…' : ''}</p></section>`).join('')}</div>
        <details class="more"><summary>Daugiau informacijos</summary>${pointRows(e.lngLat)}</details>
        <p class="src">Šaltinis: INSPIRE geoportalas (inspire-geoportal.lt): Lietuvos geologijos tarnyba, NMA, NŽT, EEA${layers.some(l => l.arc) ? '; našumas – NŽT, ŽŪDC (Dirv_DR10LT), geoportal.lt' : ''}.</p>`);
      for (const l of layers) {
        const sec = document.querySelector(`#geoInfo section[data-l="${l.id}"]`); if (!sec) continue;
        if (l.arc) { sec.innerHTML = `<p class="el-h">${l.label}</p>` + await arcInfo(l, e.lngLat); continue; }
        if (l.raster) { sec.innerHTML = `<p class="el-h">${l.label}</p>` + await rasterInfo(l, e.lngLat); continue; }
        const link = `<a href="${infoUrl(l, e.lngLat)}" target="_blank" rel="noopener">geoportalo duomenys apie šią vietą ↗</a>`;
        if (!l.local) { sec.innerHTML = `<p class="el-h">${l.label}</p><p class="hint">${link}</p>`; continue; }
        const d = await dataAt(l.local, e.lngLat);
        if (!d) { sec.innerHTML = `<p class="el-h">${l.label}</p><p class="hint">Duomenys neįkelti – ${link}</p>`; continue; }
        const hits = lookup(d, e.lngLat);
        sec.innerHTML = `<p class="el-h">${l.label}</p>` + (hits.length ? hits.map(rows).join('<hr class="geo-hr">') : '<p class="hint">Šioje vietoje objektų nėra.</p>');
      }
    }

    // ---------- sudėtis sklype (ar kitame plote): kiekvienai klasei – dalis ir plotas ----------
    // Plote tolygiai paimama iki ~1200 taškų ir suskaičiuojama, kas juose yra.
    const fmt = (v, d = 0) => Number(v).toLocaleString('lt-LT', { maximumFractionDigits: d });
    const LABEL = { litho: ['eventenvironment_title', 'material_title'], bio: ['oldernamedage_title'], geom: ['naturalgeomorphologicfeaturetype_title'],
      corine: ['class_href'], gwb: ['localid'], aquifer: ['description'], aquitard: ['description'], mine: ['description'] };
    function samplePoints(poly) {
      const [w, s0, e, n] = turf.bbox(poly), area = turf.area(poly);
      const stepM = Math.max(4, Math.sqrt(area / 1200));
      const dLat = stepM / 111320, dLon = stepM / (111320 * Math.cos((s0 + n) / 2 * Math.PI / 180));
      const pts = [];
      for (let y = s0 + dLat / 2; y < n; y += dLat) for (let x = w + dLon / 2; x < e; x += dLon) if (turf.booleanPointInPolygon([x, y], poly)) pts.push({ lng: x, lat: y });
      if (!pts.length) { const c = turf.pointOnFeature(poly).geometry.coordinates; pts.push({ lng: c[0], lat: c[1] }); }
      return { pts, area };
    }
    const pctRows = (counts, total, area) => [...counts.entries()].sort((a, b) => b[1].n - a[1].n).map(([lab, { n, color, ex }]) =>
      `<div class="kv geo-share"><span>${color ? `<i class="geo-dot" style="background:${color}"></i>` : ''}${esc(lab)}</span><b>${fmt(n / total * 100, n / total < 0.1 || n / total > 0.99 ? 1 : 0)} % <small>${fmt(area * n / total / 1e4, 2)} ha</small></b></div>${ex ? `<p class="geo-ex">${esc(ex)}</p>` : ''}`).join('');
    async function layerSummary(l, pts, area, out) {
      const counts = new Map(); let none = 0;
      const add = (lab, color, ex) => { const c = counts.get(lab) || { n: 0, color, ex }; c.n++; counts.set(lab, c); };
      for (const p of pts) {
        if (l.raster) {
          const v = await rasterAt(l.raster, p); if (v == null) return '<p class="hint">Klasių duomenys neįkelti.</p>';
          const r = v && STYLES[l.name]?.rules[v - 1];
          r ? add(r[0], r[1], CLASS_EX[l.name]?.[v]) : none++;
        } else if (l.local) {
          const d = await dataAt(l.local, p); if (!d) return '<p class="hint">Duomenys neįkelti.</p>';
          const hits = lookup(d, p);
          if (!hits.length) { none++; continue; }
          for (const kv of hits) {
            const want = LABEL[l.local] || [kv[0]?.[0]];
            const lab = want.map(f => { const x = kv.find(q => q[0] === f || (f === 'oldernamedage_title' && q[0] === 'age')); return x ? tr(x[0], x[1]) : ''; }).filter(Boolean).join(' · ') || '—';
            const st = STYLES[l.name], fv = st?.field && kv.find(q => q[0] === st.field || (st.field === 'oldernamedage_title' && q[0] === 'age'));
            add(lab, fv ? ruleColor(st, fv[1]) : undefined);
          }
        }
      }
      if (out) { out.rows = [...counts.entries()].sort((a, b) => b[1].n - a[1].n).map(([lab, { n, color }]) => ({ lab, color, share: n / pts.length })); out.none = none / pts.length; }
      if (!counts.size) return '<p class="hint">Šiame plote nėra (pagal legendą).</p>';
      return pctRows(counts, pts.length, area) + (none ? `<div class="kv geo-share"><span>Nepažymėta</span><b>${fmt(none / pts.length * 100, none / pts.length > 0.99 || none / pts.length < 0.1 ? 1 : 0)} %</b></div>` : '');
    }
    // poly – GeoJSON poligonas (pvz. žemės sklypas), title – kortelės antraštė
    function summary(poly, lngLat, title = 'Žemės sklype') {
      if (!on.size) return false;
      const layers = [...on];
      showCard(`<p class="eyebrow">Žemė ir gelmės</p><h3>${esc(title)}</h3><p class="hint">Kas yra visame plote – dalis ir plotas.</p>
        <div id="geoInfo">${layers.map(l => `<section data-l="${l.id}"><p class="el-h">${l.label}</p><p class="hint">Skaičiuojama…</p></section>`).join('')}</div>
        <p class="src">Šaltinis: INSPIRE geoportalas (inspire-geoportal.lt): Lietuvos geologijos tarnyba, NMA, NŽT, EEA. Dalys apskaičiuotos iš tolygiai išdėstytų taškų – apytikslės.</p>`);
      (async () => {
        const { pts, area } = samplePoints(poly);
        for (const l of layers) {
          const sec = document.querySelector(`#geoInfo section[data-l="${l.id}"]`); if (!sec) continue;
          let html;
          if (l.raster || l.local) html = await layerSummary(l, pts, area);
          else if (l.arc) html = await arcInfo(l, lngLat) + '<p class="hint">Rodoma paspaustame taške.</p>';
          else html = `<p class="hint"><a href="${infoUrl(l, lngLat)}" target="_blank" rel="noopener">geoportalo duomenys apie paspaustą vietą ↗</a></p>`;
          sec.innerHTML = `<p class="el-h">${l.label}</p>` + html;
        }
      })();
      return true;
    }

    // informaciniams paketams: sluoksnių sudėtis plote nepriklausomai nuo to, ar sluoksnis įjungtas
    // keys – vietinių (local) ar rastrinių (raster) sluoksnių raktai, pvz. ['litho', 'corine', 'soil']
    async function report(poly, keys, { maxPts } = {}) {
      const all = GROUPS.flatMap(g => g.layers);
      let { pts, area } = samplePoints(poly);
      if (maxPts && pts.length > maxPts) { const k = pts.length / maxPts; pts = pts.filter((_, i) => Math.floor(i % k) === 0).slice(0, maxPts); }
      const out = [];
      for (const key of keys) {
        const l = all.find(x => x.local === key || x.raster === key); if (!l) continue;
        const o = {}; let html; try { html = await layerSummary(l, pts, area, o); } catch (e) { html = '<p class="hint">Nepavyko: ' + esc(e.message) + '</p>'; }
        out.push({ key, id: l.id, label: l.label, about: l.about || '', html, rows: o.rows || [], none: o.none || 0, native: !!nativeOk(l) });
      }
      return out;
    }

    // ataskaitos vaizdui: įjungiami tik nurodyti sluoksniai, piešiami žemėlapyje bet kokiu masteliu; grąžina atstatymo funkciją
    let forceNative = false;
    async function isolate(keys) {
      const prev = [...on], want = ALL.filter(l => keys.includes(l.local) || keys.includes(l.raster));
      for (const l of prev) if (!want.includes(l)) setLayer(l, false);
      forceNative = true;
      for (const l of want) if (!on.has(l)) setLayer(l, true);
      for (const l of want) if (nativeOk(l)) await (l.raster ? nativeRaster(l) : nativeVector(l)).catch(() => {});
      return () => {
        forceNative = false;
        for (const l of want) nativeOff(l);
        for (const l of want) if (!prev.includes(l)) { setLayer(l, false); }
        for (const l of prev) if (!on.has(l)) setLayer(l, true);
        root.querySelectorAll('[data-geo]').forEach(cb => { cb.checked = [...on].some(l => l.id === cb.dataset.geo); });
        refresh();
      };
    }

    return { click, summary, report, isolate, renderOn, active: () => on.size > 0 };
  };
})();
