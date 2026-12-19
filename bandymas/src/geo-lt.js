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
  const desc = v => { const m = /Mine count in one polygon (\d+)/.exec(v); if (m) return `Karjerų šiame 10 × 10 km kvadrate: ${m[1]}`;
    return words.reduce((s, [re, to]) => s.replace(re, to), v).replace(/^./, c => c.toUpperCase()); };
  // amžius: prieš kiek metų (tarptautinė chronostratigrafinė skalė, ICS 2023; ledynmečiai – Lietuvos stratigrafija)
  const years = {
    Holocene: '11,7 tūkst. metų – dabar', Weichselian: '~115–11,7 tūkst. metų', Weichselianr: '~115–11,7 tūkst. metų', Saalian: '~300–130 tūkst. metų',
    Neogene: '23–2,6 mln. metų', Piacenzian: '3,6–2,6 mln. metų', Paleogene: '66–23 mln. metų',
    Priabonian: '37,7–33,9 mln. metų', Bartonian: '41,2–37,7 mln. metų', Selandian: '61,6–59,2 mln. metų', Danian: '66–61,6 mln. metų',
    Maastrichtian: '72–66 mln. metų', Campanian: '84–72 mln. metų', Santonian: '86–84 mln. metų', Coniacian: '90–86 mln. metų',
    Turonian: '94–90 mln. metų', Cenomanian: '100–94 mln. metų', Albian: '113–100 mln. metų',
    Oxfordian: '161–155 mln. metų', Callovian: '165–161 mln. metų', Induan: '~252 mln. metų',
    Wuchiapingian: '259–254 mln. metų', Artinskian: '290–283 mln. metų', Tournaisian: '359–347 mln. metų',
    Famennian: '372–359 mln. metų', Frasnian: '383–372 mln. metų', Givetian: '388–383 mln. metų', Eifelian: '393–388 mln. metų',
    Pridoli: '423–419 mln. metų', Homerian: '430–427 mln. metų'
  };
  for (const k in age) if (years[k]) age[k] += ' · prieš ' + years[k];
  // paprastas paaiškinimas, kas tuo metu vyko Lietuvos vietoje
  const period = (keys, text) => Object.fromEntries(keys.map(k => [k, text]));
  const ageEx = {
    ...period(['Holocene'], 'Dabartinis laikotarpis po ledynmečio: augo pelkės ir durpės, upės ir ežerai kaupė nuosėdas, pajūryje vėjas supustė kopas.'),
    ...period(['Weichselian', 'Weichselianr'], 'Paskutinis ledynmetis: storas ledynas iš Skandinavijos dengė didžiąją Lietuvos dalį ir, tirpdamas, suformavo dabartines kalvas, ežerus ir lygumas.'),
    ...period(['Saalian'], 'Ankstesnis ledynmetis: ledynas dengė visą Lietuvą; jo paliktos nuogulos dabar dažniausiai po jaunesniais sluoksniais.'),
    ...period(['Neogene', 'Piacenzian'], 'Lietuva buvo sausuma su upėmis ir ežerais, klimatas šiltesnis nei dabar.'),
    ...period(['Paleogene', 'Priabonian', 'Bartonian', 'Selandian', 'Danian'], 'Pietų ir vakarų Lietuvą dengė jūra – jos dugne nusėdo smėlis ir molis.'),
    ...period(['Maastrichtian', 'Campanian', 'Santonian', 'Coniacian', 'Turonian', 'Cenomanian', 'Albian'], 'Kreidos periodas: Lietuvą dengė šilta jūra, jos dugne iš mažyčių kriauklių susidarė kreida ir mergelis, pakraščiuose – smėlis.'),
    ...period(['Oxfordian', 'Callovian'], 'Juros periodas: vakarinę Lietuvą dengė jūra – susidarė molis, smėlis ir klintis.'),
    ...period(['Induan'], 'Triaso pradžia: karšta, sausa sausuma ir seklūs baseinai – raudonas molis ir smėlis.'),
    ...period(['Wuchiapingian', 'Artinskian'], 'Permo periodas: sekli, sūri jūra – klintis, dolomitas, gipsas.'),
    ...period(['Tournaisian'], 'Karbono pradžia: jūros pakraštys – smėlis ir molis.'),
    ...period(['Famennian', 'Frasnian', 'Givetian', 'Eifelian'], 'Devono periodas: Lietuvą dengė sekli šilta jūra ir lagūnos – susidarė smiltainiai, molis, dolomitas (iš jų – Šiaurės Lietuvos dolomitas ir gipsas).'),
    ...period(['Pridoli', 'Homerian'], 'Silūro periodas: gilesnė jūra – jos dugne susikaupė mergelis ir molis.')
  };
  const sea = 'Susidarė jūros dugne – tuo metu ši vieta buvo po jūra.';
  const envEx = {
    'glacier related setting': 'Ledyno palikta morena – molio, smėlio, žvyro ir akmenų mišinys, kurį ledynas atstūmė ir paliko ištirpęs.',
    'subglacial setting': 'Susidarė po ledynu: ledynas sutrynė ir suspaudė molį, smėlį ir akmenis į tankią moreną.',
    'englacial setting': 'Medžiaga, kurią nešė pats ledynas ir paliko ištirpęs.',
    'glacier terminus setting': 'Ledyno pakraštys: ledynas čia ilgiau stovėjo ir supylė kalvų juostas (galines morenas).',
    'glaciofluvial setting': 'Ledyno tirpsmo upių suneštas smėlis ir žvyras – tokiose vietose dažni žvyro karjerai.',
    'glacial outwash plain setting': 'Tirpsmo vandenų išlyginta smėlio lyguma priešais ledyną (zandras) – pvz. Dainavos smėlėtos lygumos.',
    'glaciolacustrine setting': 'Ežerų, telkšojusių prie tirpstančio ledyno, dugne nusėdęs molis ir smulkus smėlis.',
    'Glaciolacustrine setting': 'Ežerų, telkšojusių prie tirpstančio ledyno, dugne nusėdęs molis ir smulkus smėlis.',
    'lacustrine setting': 'Ežero dugne susikaupusios nuosėdos – dabartinių arba jau išnykusių ežerų.',
    'alluvial plain setting': 'Upių suneštos nuogulos slėniuose ir salpose (pievose, kurias užlieja potvyniai).',
    'delta plain setting': 'Upės žiotyse (deltoje) sunešta medžiaga.', 'Delta plain setting': 'Upės žiotyse (deltoje) sunešta medžiaga.',
    'bog setting': 'Pelkėje susikaupusios durpės – nesupuvusių augalų liekanos.', 'basin bog setting': 'Pelkėje susikaupusios durpės – nesupuvusių augalų liekanos.',
    'swamp or marsh setting': 'Pelkėse ir raistuose susikaupusios durpės ir dumblas.', 'wetland setting': 'Šlapynėse susikaupusios durpės ir dumblas.',
    'coastal dune field setting': 'Pajūrio kopos – vėjo supustytas jūros smėlis.',
    'aeolian': 'Vėjo supustytas smėlis – kopos ir smėlio kalvelės.', 'Aeolian process seting': 'Vėjo supustytas smėlis – kopos ir smėlio kalvelės.', 'aeolian process seting': 'Vėjo supustytas smėlis – kopos ir smėlio kalvelės.', 'aeolian process setting': 'Vėjo supustytas smėlis – kopos ir smėlio kalvelės.',
    'marine setting': sea, 'continental shelf setting': sea + ' Tai buvo atviros jūros šelfas – sekli dalis prie žemyno.',
    'carbonate shelf setting': 'Seklios šiltos jūros dugne iš kriauklių ir kalkių susidarė klintis, dolomitas ar mergelis – tuomet čia buvo jūra.',
    'lagoonal setting': 'Susidarė lagūnoje – nuo jūros atskirtose mariose (kaip dabar Kuršių marios).',
    'coastal plain setting': 'Senos jūros pakrantės lyguma – kai Baltijos jūros pirmtakų krantas buvo čia.', 'Coastal plain setting': 'Senos jūros pakrantės lyguma – kai Baltijos jūros pirmtakų krantas buvo čia.',
    'shoreline setting': 'Seno jūros ar ežero kranto nuogulos – vanduo kadaise siekė iki čia.',
    'hillslope setting': 'Nuo šlaitų nuslinkusios ar lietaus nuplautos nuogulos.', 'subaqueous setting': 'Susidarė po vandeniu.',
    'terrestrial setting': 'Susidarė sausumoje.', 'earth surface setting': 'Susidarė žemės paviršiuje.'
  };
  const geomEx = {
    'glacial features': 'Kalvos, gūbriai ir banguotos lygumos, kurias suformavo ledynas – pvz. Žemaičių ir Baltijos aukštumos.',
    'glaciofluvial features': 'Tirpsmo vandenų supilti smėlio ir žvyro gūbriai (ozai), kalvelės (kamai) ir lygumos.',
    'glaciolacustrine features': 'Lygūs buvusių prieledyninių ežerų dugnai – dažnai su moliu, šlapesni.',
    'lacustrine features': 'Dabartinių ir išnykusių ežerų dugnai ir krantai.',
    'alluvial and fluvial features': 'Upių slėniai, salpos ir terasos – upės išgraužtas ir užneštas reljefas.', 'fluvial features': 'Upių slėniai, salpos ir terasos – upės išgraužtas ir užneštas reljefas.',
    'slope features': 'Šlaitai – slėnių ir kalvų kraštai, kur žemė slenka ir yra plaunama žemyn.',
    'eolian features': 'Vėjo supustytos kopos ir smėlio kalvelės – žemyne jos dažniausiai apaugusios mišku.',
    'coastal wetland features': 'Pajūrio ir marių pakrančių šlapynės.',
    'litoral features': 'Senų jūrų ir marių kranto formos (paplūdimiai, terasos, skardžiai), kai vanduo stovėjo aukščiau nei dabar.',
    'erosion surface': 'Paviršius, kurį nuardė vanduo – čia senesni sluoksniai išplauti.'
  };
  window.GEO_LT = {
    explain: { eventenvironment_title: envEx, naturalgeomorphologicfeaturetype_title: geomEx, oldernamedage_title: ageEx, youngernamedage_title: ageEx },
    material_title: material, eventenvironment_title: env, eventprocess_title: proc,
    oldernamedage_title: age, youngernamedage_title: age, naturalgeomorphologicfeaturetype_title: geom, class_href: corine,
    conditionofgroundwaterbody_title: { lightlyModified: 'mažai pakitęs', modified: 'pakitęs' },
    mineralization_title: { freshWater: 'gėlas', brackishWater: 'sūrokas' },
    relatedactivity_title: { quarry: 'atviras karjeras', dredging: 'kasimas iš vandens (žemsiurbe)', underground: 'požeminis kasimas' },
    description: new Proxy({}, { get: (_, v) => typeof v === 'string' ? desc(v) : undefined })
  };
})();
