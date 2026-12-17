// INSPIRE geologijos ir žemės dangos terminų vertimai „Žemė“ informacijos kortelei.
(function () {
  const age = {
    Holocene: 'holocenas (kvarteras)', Weichselian: 'Nemuno ledynmetis (vėlyvasis pleistocenas)', Weichselianr: 'Nemuno ledynmetis (vėlyvasis pleistocenas)',
    Saalian: 'Medininkų ledynmetis (vidurinis pleistocenas)',
    Neogene: 'neogenas', Piacenzian: 'pjačencas (pliocenas, neogenas)', Paleogene: 'paleogenas',
    Priabonian: 'priabonas (eocenas, paleogenas)', Bartonian: 'bartonas (eocenas, paleogenas)', Selandian: 'selandas (paleocenas, paleogenas)', Danian: 'danas (paleocenas, paleogenas)',
    Maastrichtian: 'mastrichtas (vėlyvoji kreida)', Campanian: 'kampanas (vėlyvoji kreida)', Santonian: 'santonas (vėlyvoji kreida)', Coniacian: 'konjakas (vėlyvoji kreida)',
    Turonian: 'turonas (vėlyvoji kreida)', Cenomanian: 'cenomanas (vėlyvoji kreida)', Albian: 'albas (ankstyvoji kreida)',
    Oxfordian: 'oksfordas (vėlyvoji jura)', Callovian: 'kelovėjus (vidurinė jura)', Induan: 'indas (ankstyvasis triasas)',
    Wuchiapingian: 'vučiapingas (vėlyvasis permas)', Artinskian: 'artinskas (ankstyvasis permas)', Tournaisian: 'turnėjus (ankstyvasis karbonas)',
    Famennian: 'famenas (vėlyvasis devonas)', Frasnian: 'franas (vėlyvasis devonas)', Givetian: 'živetas (vidurinis devonas)', Eifelian: 'eifelis (vidurinis devonas)',
    Pridoli: 'pržidolis (silūras)', Homerian: 'homeris (silūras)'
  };
  const corine = {
    111: 'Ištisinis miestų užstatymas', 112: 'Neištisinis miestų užstatymas', 121: 'Pramonės ir komercijos teritorijos', 122: 'Keliai, geležinkeliai ir jų aplinka',
    123: 'Uostai', 124: 'Oro uostai', 131: 'Naudingųjų iškasenų karjerai', 132: 'Sąvartynai', 133: 'Statybvietės', 141: 'Žalieji miesto plotai', 142: 'Sporto ir poilsio vietos',
    211: 'Nedrėkinama ariamoji žemė', 212: 'Nuolat drėkinama žemė', 213: 'Ryžių laukai', 221: 'Vynuogynai', 222: 'Sodai ir uogynai', 223: 'Alyvmedžių giraitės', 231: 'Ganyklos ir pievos',
    241: 'Vienmečių ir daugiamečių pasėlių mišiniai', 242: 'Mišrūs dirbamos žemės plotai', 243: 'Žemės ūkio plotai su natūralios augmenijos intarpais', 244: 'Agromiškininkystės plotai',
    311: 'Lapuočių miškai', 312: 'Spygliuočių miškai', 313: 'Mišrūs miškai', 321: 'Natūralios pievos', 322: 'Viržynai ir krūmynai', 323: 'Kietalapė augmenija',
    324: 'Kertamas ar želiantis miškas, krūmynai', 331: 'Paplūdimiai, kopos, smėlynai', 332: 'Plikos uolos', 333: 'Retos augmenijos plotai', 334: 'Išdegę plotai', 335: 'Ledynai',
    411: 'Pelkės', 412: 'Durpynai (aukštapelkės)', 421: 'Sūriosios pelkės', 422: 'Druskožemiai', 423: 'Potvynių ir atoslūgių zona',
    511: 'Upės ir kanalai', 512: 'Ežerai ir tvenkiniai', 521: 'Marios (lagūnos)', 522: 'Upių žiotys', 523: 'Jūra'
  };
  const material = {
    sand: 'smėlis', gravel: 'žvyras', pebble: 'gargždas', clay: 'molis', silt: 'aleuritas (dulkis)', peat: 'durpės', sandstone: 'smiltainis', siltstone: 'aleurolitas',
    limestone: 'klintis', dolomite: 'dolomitas', chalk: 'kreida', 'carbonate rich mudstone': 'mergelis', 'gypsum or anhydrite': 'gipsas arba anhidritas',
    conglomerate: 'konglomeratas', breccia: 'brekčija', 'biogenic silica sedimentary rock': 'biogeninė silicinė uoliena (opoka)',
    'dolomitic or magnesian sedimentary rock': 'dolomitinė uoliena', 'impure carbonate sedimentary rock': 'priemaišinga karbonatinė uoliena', unknown: 'nežinoma'
  };
  const aeol = 'vėjo (eolinė) aplinka';
  const env = {
    'alluvial plain setting': 'upių slėnių lyguma (aliuvinė)', 'basin bog setting': 'baseino pelkė', 'bog setting': 'pelkė', 'carbonate shelf setting': 'karbonatinis šelfas (jūra)',
    'coastal dune field setting': 'pajūrio kopos', 'coastal plain setting': 'pajūrio lyguma', 'Coastal plain setting': 'pajūrio lyguma', 'continental shelf setting': 'kontinentinis šelfas (jūra)',
    'delta plain setting': 'deltos lyguma', 'Delta plain setting': 'deltos lyguma', 'earth surface setting': 'žemės paviršius', 'englacial setting': 'ledyno vidus',
    'glacial outwash plain setting': 'ledyno tirpsmo vandenų (zandrinė) lyguma', 'glacier related setting': 'ledyno aplinka', 'glacier terminus setting': 'ledyno pakraštys',
    'glaciofluvial setting': 'ledyno tirpsmo vandenys (fliuvioglacialinė)', 'glaciolacustrine setting': 'prieledyninis ežeras (limnoglacialinė)', 'Glaciolacustrine setting': 'prieledyninis ežeras (limnoglacialinė)',
    'hillslope setting': 'šlaitas', 'lacustrine setting': 'ežeras', 'lagoonal setting': 'lagūna (marios)', 'marine setting': 'jūra', 'shoreline setting': 'kranto linija',
    'subaqueous setting': 'po vandeniu', 'subglacial setting': 'po ledynu', 'swamp or marsh setting': 'pelkė, raistas', 'terrestrial setting': 'sausuma', 'wetland setting': 'šlapynė',
    aeolian: aeol, 'Aeolian process seting': aeol, 'aeolian process seting': aeol, 'aeolian process setting': aeol
  };
  const proc = {
    'deposition from water': 'vandens sąnašos', 'deposition by or from moving ice': 'ledyno sąnašos', 'Deposition by or from moving  ice': 'ledyno sąnašos',
    'deposition from air': 'vėjo sąnašos', 'mass wasting deposition': 'šlaitų nuošliaužų nuogulos', 'organic accumulation': 'organinių medžiagų kaupimasis',
    deposition: 'sedimentacija', erosion: 'erozija'
  };
  const geom = {
    'alluvial and fluvial features': 'upių slėnių formos', 'coastal wetland features': 'pajūrio šlapynės', 'eolian features': 'vėjo (eolinės) formos, kopos',
    'erosion surface': 'erozinis paviršius', 'fluvial features': 'upių formos', 'glacial features': 'ledyninės formos (moreniniai gūbriai, lygumos)',
    'glaciofluvial features': 'ledyno tirpsmo vandenų formos', 'glaciolacustrine features': 'prieledyninių ežerų lygumos', 'lacustrine features': 'ežerinės formos',
    'litoral features': 'pakrantės (litoralinės) formos', 'slope features': 'šlaitų formos'
  };
  // vandeningųjų sluoksnių aprašymai: „Upper Devonian Stipinai aquifer“ → „viršutinio devono Stipinų...“
  const words = [
    [/\bUpper\b/g, 'viršutinio'], [/\bMiddle\b/g, 'vidurinio'], [/\bLower\b/g, 'apatinio'],
    [/\bDevonian\b/g, 'devono'], [/\bCretaceous\b/g, 'kreidos'], [/\bJurassic\b/g, 'juros'], [/\bPermian\b/g, 'permo'], [/\bCarboniferous\b/g, 'karbono'],
    [/\(Cenomanian\)/g, '(cenomano)'], [/\(Callovian\)/g, '(kelovėjaus)'], [/\(Oxfordian\)/g, '(oksfordo)'],
    [/\baquifer\b/g, 'vandeningasis sluoksnis'], [/\baquitard\b/g, 'vandensparis (silpnai laidus sluoksnis)'], [/-/g, ' – ']
  ];
  const desc = v => words.reduce((s, [re, to]) => s.replace(re, to), v).replace(/^./, c => c.toUpperCase());
  window.GEO_LT = {
    material_title: material, eventenvironment_title: env, eventprocess_title: proc,
    oldernamedage_title: age, youngernamedage_title: age, naturalgeomorphologicfeaturetype_title: geom, class_href: corine,
    conditionofgroundwaterbody_title: { lightlyModified: 'mažai pakitęs', modified: 'pakitęs' },
    mineralization_title: { freshWater: 'gėlas', brackishWater: 'sūrokas' },
    description: new Proxy({}, { get: (_, v) => typeof v === 'string' ? desc(v) : undefined })
  };
})();
