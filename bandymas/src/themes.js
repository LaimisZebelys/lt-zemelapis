// Teminiai sluoksniai (vektoriniai, iš anksto paruošti iš INSPIRE geoportalo: scripts/teminiai.py → data/tem/).
// Kiekvienas sluoksnis įdedamas į savo meniu (Gamta, Gyvenimas, Istorija, Statistika), paspaudus rodoma kortelė.
(function () {
  const K = (o) => ['match', ['get', 'k'], ...Object.entries(o).flatMap(([k, v]) => [k, v[1]]), '#888'];
  // saugomos teritorijos
  const SAUG = { np: ['Nacionalinis parkas', '#1b7f3b'], rp: ['Regioninis parkas', '#5fae3e'], rez: ['Rezervatas', '#0d4f2a'],
    dr: ['Valstybinis draustinis', '#8bc34a'], drs: ['Savivaldybės draustinis', '#c5e1a5'], bio: ['Biosferos rezervatas ar poligonas', '#26a69a'] };
  const NAT = { b: ['Buveinių apsaugai svarbi teritorija (BAST)', '#2e86c1'], p: ['Paukščių apsaugai svarbi teritorija (PAST)', '#e67e22'] };
  const GPO = { bot: ['Medžiai, augalai (botaninis)', '#43a047'], geo: ['Akmenys, atodangos (geologinis)', '#8d6e63'], geom: ['Kalvos, daubos (geomorfologinis)', '#a1887f'],
    hgeo: ['Šaltiniai (hidrogeologinis)', '#29b6f6'], hidr: ['Upių, ežerų objektai (hidrografinis)', '#1e88e5'], zoo: ['Gyvūnų vietos (zoologinis)', '#ab47bc'] };
  const FLOOD = { 10: ['Užliejama kartą per 10 metų (didelė tikimybė)', '#08519c'], 100: ['Kartą per 100 metų (vidutinė tikimybė)', '#4292c6'], 1000: ['Kartą per 1000 metų (ekstremalus potvynis)', '#9ecae1'] };
  const PAV = { pil: ['Piliakalniai, pilys, alkakalniai', '#b71c1c'], baz: ['Bažnyčios, koplyčios, sinagogos', '#6a1b9a'], dvr: ['Dvarai ir rūmai', '#c2185b'],
    kar: ['Partizanų, sukilėlių, karų, tremties ir Holokausto vietos', '#212121'], kap: ['Kapinės, kapinynai, pilkapiai', '#5d4037'], arc: ['Senovės gyvenvietės, akmenys, šventvietės', '#ef6c00'],
    pam: ['Paminklai, kryžiai, koplytstulpiai', '#00838f'], ind: ['Malūnai, tiltai, tvirtovės, technikos paveldas', '#546e7a'], sod: ['Sodybos, namai, pastatai', '#8d6e63'],
    urb: ['Miestų, miestelių senosios dalys', '#795548'], prk: ['Parkai ir sodai', '#689f38'], kt: ['Kita', '#9e9e9e'] };
  const IST = { dar: ['Darželis', '#f9a825'], mok: ['Mokykla', '#1565c0'], nef: ['Neformalusis švietimas (meno, sporto mokyklos ir kt.)', '#7e57c2'], prof: ['Profesinė mokykla', '#00897b'],
    aukst: ['Universitetas, kolegija', '#283593'], svp: ['Švietimo pagalba, valdymas', '#90a4ae'],
    amb: ['Poliklinika, ambulatorija', '#e53935'], lig: ['Ligoninė', '#b71c1c'],
    ugn: ['Ugniagesių komanda', '#ff5722'], pol: ['Policijos komisariatas', '#0d47a1'], gelb: ['Pajūrio gelbėjimo stotis', '#00acc1'], heli: ['Sraigtasparnių aikštelė', '#607d8b'],
    min: ['Ministerija, Vyriausybės įstaiga', '#4e342e'], prd: ['Priedanga (kolektyvinės apsaugos statinys)', '#2e7d32'], sir: ['Perspėjimo sirena', '#d84315'] };
  // ikonėlės (icons.js): priartinus taškai virsta spalvotais skrituliais su ikonėle
  const IST_ICO = { dar: 'baby-carriage', mok: 'backpack', nef: 'palette', prof: 'tools', aukst: 'school', svp: 'users', amb: 'stethoscope', lig: 'building-hospital',
    ugn: 'flame', pol: 'shield', gelb: 'lifebuoy', heli: 'helicopter-landing', min: 'building-estate', prd: 'home-shield', sir: 'speakerphone' };
  const EV = { sus: ['Transporto priemonių susidūrimas', '#e53935'], gyv: ['Susidūrimas su gyvūnu', '#8d6e63'], stov: ['Atsitrenkimas į stovinčią transporto priemonę', '#fb8c00'],
    kl: ['Atsitrenkimas į kliūtį', '#6d4c41'], pes: ['Pėsčiojo partrenkimas', '#8e24aa'], dvi: ['Dviratininko partrenkimas', '#00897b'], moto: ['Su motociklu ar mopedu', '#3949ab'],
    apv: ['Apvirtimas', '#fdd835'], trau: ['Su traukiniu', '#000'], kt: ['Kiti įvykiai', '#9e9e9e'] };
  // kraštovaizdžio etnokultūrinės pozonės (perbraižyta iš Etninės kultūros globos tarybos žemėlapio: scripts/etnozonos/)
  const ETZ = { Ia: ["Ia – Kuršių nerijos kopininkų gyvenvietės, žmonių apželdintos didžiosios kopos", '#4fccc5'], Ib: ["Ib – Nemuno deltos pievininkų įsisavintos užliejamosios pievos, pelkininkų sausintos didžiosios aukštapelkės", '#7dfeec'], Ic: ["Ic – Laukininkų intensyvios žemdirbystės kraštovaizdis", '#799cff'], Id: ["Id – Paribių sukultūrintos girios su miškininkų sodybomis ir gyvenvietėmis", '#01caf8'], IIa: ["IIa – Pakuršės kaimų kraštovaizdis", '#bfa57c'], IIb: ["IIb – Kalvotosios Žemaitijos viensėdžių kraštovaizdis", '#cc7b7b'], IIc: ["IIc – Paprūsės reguliariųjų kaimų kraštovaizdis", '#b08989'], IId: ["IId – Senosios Žemaitijos žemdirbių suformuotas kraštovaizdis", '#bf9c59'], IIIa: ["IIIa – Palatvės (pietinės Žiemgalos) intensyvios žemdirbystės kraštovaizdis", '#ff6b01'], IIIb: ["IIIb – Vidurio lygumų kraštovaizdis – didieji dirbami plotai, gatviniai ir vienkieminiai kiemai", '#ff8b00'], IIIc: ["IIIc – Šiaurryčių Aukštaitijos kraštovaizdis", '#ff8a7a'], IIId: ["IIId – Kalvotosios Aukštaitijos nedidelių kaimų ir viensėdžių kraštovaizdis", '#ffbf73'], IVa: ["IVa – Vilnijos dzūkų gatvinių kaimų ir viensėdžių kraštovaizdis", '#c7ff42'], IVb: ["IVb – Šiaurrytinės Vilnijos mažesnių kaimų ir viensėdžių kraštovaizdis", '#9cde0e'], IVc: ["IVc – Miškinių dzūkų tarpmiškių gyvenviečių ir girių kraštovaizdis", '#47ff0d'], IVd: ["IVd – Žemdirbių dzūkų kaimų kraštovaizdis", '#85e54e'], IVe: ["IVe – Užnemunės dzūkų vienkiemių kraštovaizdis", '#67fd12'], Va: ["Va – Paprūsės zanavykų vienkiemių kraštovaizdis", '#ffd55a'], Vb: ["Vb – Lygumų kapsų intensyvios žemdirbystės plotai", '#fffe63'], Vc: ["Vc – Kalvynų vienkiemių kraštovaizdis", '#e6e639'] };
  const DVAR = { d: ['Dvaras (išlikę pastatai ar parkas)', '#8a5a2b'], v: ['Dvarvietė (buvusio dvaro vieta)', '#b08d6a'] };
  const GIM = { rad: ["Radvilos", '#8e24aa'], tis: ["Tiškevičiai", '#1565c0'], zub: ["Zubovai", '#e53935'], ogi: ["Oginskiai", '#fb8c00'], cho: ["Chodkevičiai", '#2e7d32'], val: ["Valstybės (karaliaus) valda", '#ffffff'], rop: ["Ropai (von der Ropp)", '#8d6e63'], kar: ["Karpiai", '#00acc1'], tyz: ["Tyzenhauzai, Pšezdzieckiai", '#d81b60'], gor: ["Gorskiai", '#546e7a'], pac: ["Pacai", '#00695c'], kom: ["Komarai", '#f06292'], vas: ["Vasilčikovai", '#0288d1'], bur: ["Burbos", '#512da8'], sap: ["Sapiegos", '#283593'], olk: ["Olelkaičiai", '#bf360c'], ilj: ["Iljiničiai", '#827717'] };
  // giminių herbai (Wikimedia Commons; žr. scripts/dvarai/herbai.json)
  const HERB = {"rad": ["Trąbos", "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5b/POL_COA_Tr%C4%85by.svg/250px-POL_COA_Tr%C4%85by.svg.png"], "sap": ["Lapinas (Lis)", "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b4/POL_COA_Lis.svg/250px-POL_COA_Lis.svg.png"], "tis": ["Leliwa", "https://upload.wikimedia.org/wikipedia/commons/thumb/8/87/POL_COA_Leliwa.svg/250px-POL_COA_Leliwa.svg.png"], "ogi": ["Brama", "https://upload.wikimedia.org/wikipedia/commons/thumb/8/8a/POL_COA_Brama.svg/250px-POL_COA_Brama.svg.png"], "pac": ["Gozdawa", "https://upload.wikimedia.org/wikipedia/commons/thumb/5/55/POL_COA_Gozdawa.svg/250px-POL_COA_Gozdawa.svg.png"], "cho": ["Chodkevičių", "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5a/POL_COA_Chodkiewicz.svg/250px-POL_COA_Chodkiewicz.svg.png"], "tyz": ["Bawół", "https://upload.wikimedia.org/wikipedia/commons/thumb/9/98/POL_COA_Baw%C3%B3%C5%82_I.svg/250px-POL_COA_Baw%C3%B3%C5%82_I.svg.png"], "kar": ["Karp", "https://upload.wikimedia.org/wikipedia/commons/thumb/3/36/POL_COA_Karp.svg/250px-POL_COA_Karp.svg.png"], "zub": ["Zubovų", "https://upload.wikimedia.org/wikipedia/commons/thumb/3/35/Zubov_coat_of_arms.jpg/250px-Zubov_coat_of_arms.jpg"], "rop": ["Ropų", "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6b/Wappen_von_der_Ropp_Gotha.png/250px-Wappen_von_der_Ropp_Gotha.png"], "kom": ["Komar", "https://upload.wikimedia.org/wikipedia/commons/thumb/8/86/POL_COA_Komar.svg/250px-POL_COA_Komar.svg.png"], "vas": ["Vasilčikovų", "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9d/Vasilchikov_11-5.png/250px-Vasilchikov_11-5.png"], "bur": ["Burbų", "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9c/COA_Burba.png/250px-COA_Burba.png"], "gor": ["Bożawola", "https://upload.wikimedia.org/wikipedia/commons/thumb/4/45/POL_COA_Bo%C5%BCawola.svg/250px-POL_COA_Bo%C5%BCawola.svg.png"], "olk": ["Olelkaičių", "https://upload.wikimedia.org/wikipedia/commons/thumb/c/cb/Alelkavi%C4%8Dy._%D0%90%D0%BB%D0%B5%D0%BB%D1%8C%D0%BA%D0%B0%D0%B2%D1%96%D1%87%D1%8B_%28B._%C5%A0adurka%2C_1753%29.jpg/250px-Alelkavi%C4%8Dy._%D0%90%D0%BB%D0%B5%D0%BB%D1%8C%D0%BA%D0%B0%D0%B2%D1%96%D1%87%D1%8B_%28B._%C5%A0adurka%2C_1753%29.jpg"], "ilj": ["Iljiničių", "https://upload.wikimedia.org/wikipedia/commons/thumb/0/07/Ilinicz.svg/250px-Ilinicz.svg.png"], "val": ["Vytis", "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a6/Coat_of_arms_of_the_Grand_Duchy_of_Lithuania.svg/250px-Coat_of_arms_of_the_Grand_Duchy_of_Lithuania.svg.png"]};
  const HERB_Q = {"rad": "POL COA Trąby", "sap": "POL COA Lis", "tis": "POL COA Leliwa", "ogi": "POL COA Brama", "pac": "POL COA Gozdawa", "cho": "POL COA Kościesza", "tyz": "POL COA Bawół", "kar": "POL COA Karp", "val": "Coat of arms of the Grand Duchy of Lithuania"};
  const herbSrc = k => window.LtIcons?.herbSrc('herb:' + k);
  const ETZZ = { I: 'Mažoji Lietuva', II: 'Žemaitija', III: 'Aukštaitija', IV: 'Dzūkija', V: 'Suvalkija' };
  const VZL = {"u": ["zonoje tokių sklypų nėra", "201–2 500", "2 501–2 800", "2 801–3 000", "3 001–3 300", "3 301–3 600", "3 601–3 900", "3 901–4 500", "4 501–5 000", "5 001–6 000", "6 001–6 500", "6 501–8 000", "8 001–10 000", "10 001–15 000", "15 001–30 000", "30 001–100 000", "100 001–2 000 000"], "v": ["zonoje tokių sklypų nėra", "16–50", "51–65", "66–75", "76–90", "91–110", "111–130", "131–160", "161–300", "301–500", "501–700", "701–900", "901–1 400", "1 401–3 000", "3 001–6 000", "6 001–10 000", "10 001–52 000"], "k": ["zonoje tokių sklypų nėra", "37–50", "51–65", "66–75", "76–85", "86–100", "101–125", "126–160", "161–200", "201–300", "301–450", "451–650", "651–1 000", "1 001–1 500", "1 501–3 000", "3 001–6 000", "6 001–60 000"], "s": ["zonoje tokių sklypų nėra", "46–70", "71–110", "111–150", "151–190", "191–250", "251–330", "331–440", "441–570", "571–800", "801–1 100", "1 101–1 500", "1 501–3 000", "3 001–14 000"], "p": ["zonoje tokių sklypų nėra", "17–20", "21–27", "28–32", "33–40", "41–47", "48–55", "56–70", "71–90", "91–120", "121–180", "181–270", "271–390", "391–600", "601–1 200", "1 201–2 500", "2 501–40 000"]};
  const VZC = ['#ffffcc', '#fff3b0', '#ffe795', '#fed976', '#fec45f', '#feb24c', '#fd9f44', '#fd8d3c', '#fc6c32', '#fc4e2a', '#ef3b2c', '#e31a1c', '#cc0c22', '#b10026', '#8c0028', '#67001f'];
  const VZ = [[0, '#9aa0a6'], ...VZC.map((c, i) => [i + 1, c])];  // 0 – gyvenamųjų vertė zonoje nenustatyta (pilka, ne tuščia)
  const POP = [[0, '#fff5eb'], [5, '#fee6ce'], [20, '#fdd0a2'], [50, '#fdae6b'], [100, '#fd8d3c'], [300, '#f16913'], [1000, '#d94801'], [3000, '#a63603'], [8000, '#7f2704']];

  // file – data/tem/<file>.json.gz; keys – rodomos rūšys (k), jei vienas failas dalijamas į kelis sluoksnius
  const DEFS = [
    { menu: '#geoPanel', group: 'Saugomos teritorijos', items: [
      { id: 'saug', file: 'saugomos', label: 'Parkai, rezervatai, draustiniai', hint: '1 085 teritorijos', type: 'fill', classes: SAUG, color: K(SAUG), legToggle: true,
        about: 'Valstybės saugomos teritorijos: nacionaliniai ir regioniniai parkai, rezervatai, draustiniai. Juose galioja ūkinės veiklos ir statybos apribojimai.' },
      { id: 'nat', file: 'natura', label: 'Natura 2000', hint: 'BAST ir PAST', type: 'fill', classes: NAT, color: K(NAT), pattern: true, legToggle: true,
        about: 'Europos Sąjungos saugomų teritorijų tinklas: BAST saugo retas buveines ir augalų bei gyvūnų rūšis, PAST – paukščius. Planuojant veiklą šalia gali reikėti poveikio reikšmingumo įvertinimo.' },
      { id: 'gpo', file: 'gamtos-paveldas', label: 'Gamtos paveldo objektai', hint: 'ąžuolai, akmenys, šaltiniai, atodangos', type: 'circle', classes: GPO, color: K(GPO), legToggle: true,
        about: 'Valstybės ir savivaldybių saugomi gamtos paveldo objektai: seni medžiai, dideli akmenys, šaltiniai, atodangos ir kt.' },
      { id: 'unesco', file: 'unesco', label: 'UNESCO pasaulio paveldas', hint: 'Kuršių nerija, Kernavė, Vilniaus senamiestis…', type: 'fill', classes: { u: ['UNESCO pasaulio paveldo vietovė', '#f5b700'] }, color: '#f5b700',
        about: 'UNESCO pasaulio paveldo sąrašo vietovės Lietuvoje (pagal saugomų teritorijų kadastrą).' }
    ] },
    { menu: '#geoPanel', group: 'Vanduo ir pavojai', items: [
      { id: 'flood', file: 'potvyniai', noLine: true, label: 'Potvynių grėsmė', hint: 'užliejamos teritorijos', type: 'fill', classes: FLOOD, legToggle: true, legKey: 'r', color: ['match', ['get', 'r'], 10, FLOOD[10][1], 100, FLOOD[100][1], FLOOD[1000][1]],
        about: 'Teritorijos, kurias gali užlieti upių (pavasario, liūčių) ar jūros ir marių potvyniai. „Kartą per 100 metų“ reiškia 1 % tikimybę kasmet. Duomenys – Aplinkos apsaugos agentūros potvynių grėsmės žemėlapiai.' },
      { id: 'bath', file: 'maudyklos', label: 'Maudyklos', hint: '121 oficiali maudykla', type: 'circle', classes: { m: ['Maudykla', '#00b4d8'] }, color: '#00b4d8', radius: 6, ico: { one: ['swimming', '#00b4d8'] },
        about: 'Oficialios maudyklos, kurių vandens kokybę maudymosi sezonu tikrina visuomenės sveikatos specialistai.' }
    ] },
    // chips – rūšys, kurias galima junginėti atskirai (mygtukai vienoje eilutėje); [raktas, trumpas pavadinimas]
    { menu: '#lifePanel', group: 'Švietimas', items: [
      { id: 'edu', file: 'istaigos', chips: [['dar', 'Darželiai'], ['mok', 'Mokyklos'], ['aukst', 'Universitetai']], label: 'Darželiai, mokyklos, universitetai', type: 'circle', classes: IST, color: K(IST),
        about: 'Švietimo įstaigos pagal Švietimo ir mokslo institucijų registrą (ŠMIR).' },
      { id: 'edu2', file: 'istaigos', chips: [['prof', 'Profesinės'], ['nef', 'Neformalusis'], ['svp', 'Pagalba']], label: 'Profesinės mokyklos, neformalusis švietimas, švietimo pagalba', type: 'circle', classes: IST, color: K(IST),
        about: 'Profesinės mokyklos; neformaliojo švietimo įstaigos (meno, muzikos, sporto mokyklos ir kt.); švietimo pagalbos tarnybos ir švietimo valdymo įstaigos.' }
    ] },
    { menu: '#lifePanel', group: 'Sveikata', items: [
      { id: 'health', file: 'istaigos', chips: [['lig', 'Ligoninės'], ['amb', 'Poliklinikos, ambulatorijos']], label: 'Ligoninės ir poliklinikos', type: 'circle', classes: IST, color: K(IST), radius: 5,
        about: 'Sveikatos priežiūros įstaigos (Higienos instituto duomenys).' }
    ] },
    { menu: '#lifePanel', group: 'Saugumas ir civilinė sauga', items: [
      { id: 'resc', file: 'istaigos', chips: [['ugn', 'Ugniagesiai'], ['pol', 'Policija'], ['gelb', 'Gelbėtojai']], label: 'Ugniagesiai, policija, gelbėtojai', type: 'circle', classes: IST, color: K(IST), radius: 5 },
      { id: 'shel', file: 'istaigos', chips: [['prd', 'Priedangos'], ['sir', 'Sirenos'], ['heli', 'Sraigtasparniams']], label: 'Priedangos, sirenos, sraigtasparnių aikštelės', type: 'circle', classes: IST, color: K(IST),
        about: 'Kolektyvinės apsaugos statiniai (priedangos), kuriuose galima pasislėpti ekstremaliosios situacijos ar karo atveju (6 570), perspėjimo sirenos (1 181) ir sraigtasparnių nusileidimo aikštelės. Duomenys – PAGD, SSVA. Kaip pasiruošti – lt72.lt.' }
    ] },
    { menu: '#lifePanel', group: 'Valstybės įstaigos', items: [
      { id: 'gov', file: 'istaigos', chips: [['min', 'Ministerijos ir Vyriausybės įstaigos']], label: 'Ministerijos', type: 'circle', classes: IST, color: K(IST), radius: 6 }
    ] },
    { menu: '#lifePanel', group: 'Eismas', items: [
      { id: 'acc', file: 'eismas', label: 'Eismo įvykiai 2023 m.', hint: '24 142 įvykiai; toli – tankio žemėlapis', type: 'circle', heat: true, classes: EV, color: K(EV), legToggle: true,
        about: 'Visi policijos užregistruoti 2023 m. eismo įvykiai. Nutolinus rodoma, kur jų daugiausia; priartinus – kiekvienas įvykis (didesnis taškas – žuvo ar buvo sužeista žmonių).' }
    ] },
    { menu: '#histDrop', group: 'Dvarai ir giminės', items: [
      { id: 'dvar', file: 'dvarai', label: 'Dvarai', hint: '612 dvarų ir dvarviečių', type: 'circle', classes: DVAR, color: K(DVAR), radius: 6, legToggle: true,
        ico: { kinds: { d: ['dvaras', DVAR.d[1]], v: ['dvaras', DVAR.v[1]] } },
        about: 'Dvarai ir dvarvietės iš Kultūros vertybių registro – po vieną tašką kiekvienam dvarui (visi jo registruoti pastatai ir parkas kartu). Paspaudus – registro duomenys ir, jei yra, Vikipedijos aprašas su savininkais ir giminėmis. Istoriniame režime (varnelė „Dvarai“) dvarai rodomi pagal gyvavimo metus: pradžia – Wikidata įkūrimo data ar pirmasis žinomas savininkas, dvarai be žinomos pradžios datos nerodomi; pabaiga – panaikinimo data arba 1940 m. sovietinė nacionalizacija.' },
      { id: 'gim', file: 'gimines', label: 'Didžiųjų giminių valdos', hint: '44 valdos visoje LDK: Radvilos, Sapiegos, Tiškevičiai…', type: 'fill', classes: GIM, color: K(GIM), legToggle: true, opacity: ['case', ['has', 'ldk'], ['match', ['get', 'k'], 'val', 0.6, 0.55], ['match', ['get', 'k'], 'val', 0.8, 0.88]], herbs: true, lineW: ['interpolate', ['linear'], ['zoom'], 5, ['case', ['has', 'ldk'], 1.6, 2.4], 8, ['case', ['has', 'ldk'], 2.2, 3.2], 11, ['case', ['has', 'ldk'], 2.6, 4]], line: ['case', ['has', 'ldk'], ['match', ['get', 'k'], 'val', '#5a4a1a', K(GIM)], '#111111'],
        about: 'Didžiausios giminių ir valstybės (karaliaus) žemės valdos LDK ir Lietuvoje XIV–XX a. Dabartinėje Lietuvoje ribos apytikslės – nubrėžtos pagal tarpukario valsčius, kurie dažnai susiformavo iš buvusių dvarų valdų; už jos ribų (Baltarusijoje) – tik herbas valdos centre (Gardino ir Brastos–Kobrino ekonomijos – žinomo ploto apskritimu); ta pati vieta skirtingais laikotarpiais galėjo priklausyti kelioms giminėms. Paspaudus – valdos istorija.' }
    ] },
    { menu: '#histDrop', group: 'Kraštovaizdžio etnokultūrinės zonos', items: [
      { id: 'etz', file: 'etnozonos', label: 'Etnokultūrinės zonos ir pozonės', hint: '5 zonos, 20 pozonių', type: 'fill', classes: ETZ, color: K(ETZ), legToggle: true, opacity: 0.45, line: 'rgba(45,35,25,0.6)',
        about: 'Lietuvos kaimo kraštovaizdžio etnokultūrinės zonos (Mažoji Lietuva, Žemaitija, Aukštaitija, Dzūkija, Suvalkija) ir jų pozonės – kur kokie kaimai, sodybos ir žemdirbystė susiklostė istoriškai. Ribos perbraižytos iš Etninės kultūros globos tarybos skelbiamo žemėlapio – apytikslės (keli km). Paspaudus – pozonės aprašas.' },
      { id: 'etza', file: 'etnozonos-a', label: 'Aukštaitėjimo arealai', hint: 'pereinamosios juostos', type: 'fill', classes: { a: ['Etnokultūrinių zonų aukštaitėjimo arealai', '#9b1c1c'] }, color: '#9b1c1c', pattern: true, opacity: 0.22,
        about: 'Pereinamosios juostos tarp etnokultūrinių zonų, kuriose kraštovaizdis įgauna aukštaitiškų bruožų (originale – raudona brūkšniuotė). Ribos apytikslės.' }
    ] },
    { menu: '#histDrop', group: 'Kultūros paveldas (saugomas)', items: [
      { id: 'pv1', file: 'paveldas', chips: [['pil', 'Piliakalniai, pilys'], ['arc', 'Senovės gyvenvietės, akmenys'], ['kap', 'Kapinės, pilkapiai']], label: 'Senovė', type: 'circle', classes: PAV, color: K(PAV),
        about: 'Piliakalniai – kalvos, kuriose I tūkstantmetyje – XIV a. stovėjo medinės pilys. Duomenys – Kultūros vertybių registras.' },
      { id: 'pv2', file: 'paveldas', chips: [['baz', 'Bažnyčios, sinagogos'], ['dvr', 'Dvarai, rūmai'], ['prk', 'Parkai']], label: 'Bažnyčios ir dvarai', type: 'circle', classes: PAV, color: K(PAV) },
      { id: 'pv3', file: 'paveldas', chips: [['kar', 'Partizanai, karai, Holokaustas'], ['pam', 'Paminklai, kryžiai']], label: 'Atmintis', type: 'circle', classes: PAV, color: K(PAV) },
      { id: 'pv4', file: 'paveldas', chips: [['sod', 'Sodybos, namai'], ['ind', 'Technika, tvirtovės'], ['urb', 'Senamiesčiai'], ['kt', 'Kita']], label: 'Pastatai', type: 'circle', classes: PAV, color: K(PAV) }
    ] },
    // be meniu eilutės – įjungiama iš Statistika → Gyventojai → „Tankis detaliau“
    { menu: '#ribosPanel', group: 'Nekilnojamojo turto kadastras', open: false, items: [
      { id: 'vz', file: 'verciu-zonos', label: 'Žemės vertė pagal verčių zonas', hint: '1 558 zonos su numeriais · aro kaina', type: 'fill', steps: VZ, opacity: 0.55,
        classes: { ...Object.fromEntries(VZL.v.slice(1).map((t, i) => [i + 1, [t + ' €/a', VZC[i]]])), 99: ['gyvenamųjų vertė nenustatyta', '#9aa0a6'] },
        about: 'Registrų centro masinio žemės vertinimo (vertinimo data 2025-08-01, galioja nuo 2026 m.) verčių zonos. Spalva – gyvenamųjų teritorijų žemės vidutinė 1 aro vertė zonoje; paspaudus zoną matyti ir kitų žemės grupių (žemės ūkio, komercinės, sodų, pramonės) vertės. Ribos perkeltos iš valstybės ataskaitos žemėlapio (M 1:770 000), todėl tikslumas ~100–300 m. Zonų numeriai ir orientacinė aro vertė apskaičiuoti pagal visų 60 savivaldybių ataskaitų vertinimo modelius (zonų koeficientai, bazinė kaina, ploto pataisa); numeriai nuskaityti nuo ataskaitų žemėlapių, todėl pavienėse zonose galimos klaidos, o ~2 % zonų numerio neturi. Tikslią konkretaus sklypo vertę rodo Registrų centro paieška pagal unikalų numerį.' },
      { id: 'kv', file: 'kadastro-vietoves', label: 'Kadastro vietovės', hint: '1 423 · pagal sklypų numerius', type: 'fill', classes: { v: ['Kadastro vietovė', '#7b2cbf'] }, color: '#7b2cbf', opacity: 0.05,
        about: 'Kadastro vietovė – teritorija, pagal kurią numeruojami žemės sklypai: pirmi 4 sklypo kadastro numerio skaitmenys yra vietovės kodas (pvz. 4400-1234-5678 → 4400). Ribos atkurtos iš visų sklypų (~30 m tikslumu), tarpai tarp sklypų priskirti artimiausiai vietovei.' }
    ] },
    { menu: null, group: 'Gyventojai tiksliau', items: [
      { id: 'pop', file: 'gyventojai-1km', label: 'Gyventojų skaičius 1 km² gardelėje', hint: '2021 m. surašymas', type: 'fill', steps: POP, opacity: 0.7,
        classes: Object.fromEntries(POP.map(([v, c], i) => [v, [(POP[i + 1] ? `${v}–${POP[i + 1][0] - 1}` : `${v} ir daugiau`) + ' gyv.', c]])),
        about: 'Kiek žmonių gyvena kiekviename 1 × 1 km kvadrate (2021 m. visuotinis surašymas, Valstybės duomenų agentūra). Tušti kvadratai – negyvenami.' }
    ] }
  ];
  function pick(o, ks) { return Object.fromEntries(ks.map(k => [k, o[k]])); }
  const ALL = DEFS.flatMap(g => g.items);
  const fmtN = n => Number(n).toLocaleString('lt-LT');

  window.Themes = function ({ map, esc, showCard, pointRows, beforeLayer }) {
    const data = {}, on = new Set();
    const gz = async url => { const r = await fetch(url); if (!r.ok) throw new Error(r.status); return JSON.parse(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text()); };
    const load = file => data[file] ||= gz(`data/tem/${file}.json.gz?v=${window.APP_V || ''}`).catch(e => { delete data[file]; throw e; });
    // meniu
    // kategorijos – tokios pat varnelės kaip kiti sluoksniai (su spalvos tašku); .tem-chip.on – įjungta kategorija
    const chipBtns = l => `<div class="tem-chips">${l.chips.map(([k, t]) => `<label class="row tem-chip" data-chip="${l.id}" data-k="${k}"><input type="checkbox" data-chip-k="${k}"><i style="background:${l.classes[k][1]}"></i><span>${esc(t)}</span></label>`).join('')}</div>`;
    for (const g of DEFS) {
      const host = g.menu && document.querySelector(g.menu); if (!host) continue;
      let box = host.querySelector(':scope > .tem-box');
      if (!box) { box = document.createElement('div'); box.className = 'tem-box'; const op = host.querySelector(':scope > .geo-op'); op ? host.insertBefore(box, op) : host.append(box); const env = host.querySelector(':scope > #envGrp'); if (env) box.after(env); }
      box.insertAdjacentHTML('beforeend', `<details class="geo-grp tem-grp"${g.open ? ' open' : ''}><summary>${esc(g.group)} <span class="geo-n"></span></summary>${g.items.map(l => l.chips ? chipBtns(l) :
        `<label class="row"><input type="checkbox" data-tem="${l.id}"> ${esc(l.label)}${l.hint ? ` <small>${esc(l.hint)}</small>` : ''}</label>`).join('')}<p class="note tem-note" hidden></p></details>`);
    }
    document.addEventListener('change', e => {
      const id = e.target.dataset?.tem; if (!id) return;
      const l = ALL.find(x => x.id === id); set(l, e.target.checked, e.target);
    });
    document.addEventListener('change', e => {
      const b = e.target.dataset?.chipK != null && e.target.closest('.tem-chip'); if (!b) return;
      const l = ALL.find(x => x.id === b.dataset.chip); l.active ||= new Set();
      const k = b.dataset.k; e.target.checked ? l.active.add(k) : l.active.delete(k);
      b.classList.toggle('on', e.target.checked);
      set(l, l.active.size > 0, b);
    });
    const lid = l => 'tem-' + l.id;
    const keysOf = l => l.chips ? l.chips.map(c => c[0]) : null;
    const offFilt = l => l.off?.size ? ['!', ['in', ['to-string', ['get', l.legKey || 'k']], ['literal', [...l.off]]]] : null;
    const baseFilt = l => l.chips ? ['in', ['get', 'k'], ['literal', [...(l.active || [])]]] : offFilt(l);
    // istorinis režimas gali pridėti metų filtrą (window.LT_TEM_YEAR[id] – išraiška), pvz. dvarai pagal gyvavimo metus
    const PT = ['==', ['geometry-type'], 'Point'];
    const fOf = (l, id) => { const f = filt(l); return id.endsWith('-s') ? (f ? ['all', PT, f] : PT) : (l.herbs ? (f ? ['all', ['!', PT], f] : ['!', PT]) : f); };
    const filt = l => { const a = baseFilt(l), y = window.LT_TEM_YEAR?.[l.id]; return a && y ? ['all', a, y] : (a || y || null); };
    // legendoje – varnelė kiekvienai rūšiai (parkai, rezervatai, draustiniai; BAST ir PAST ir kt.)
    document.addEventListener('change', e => {
      const k = e.target.dataset?.temOff; if (k == null) return;
      const l = ALL.find(x => x.id === e.target.dataset.temL); if (!l) return;
      l.off ||= new Set(); e.target.checked ? l.off.delete(k) : l.off.add(k);
      for (const id of layerIds(l)) if (map.getLayer(id)) map.setFilter(id, fOf(l, id));
    });
    // šaltiniai žemėlapio apačioje (rodomi, kol sluoksnis įjungtas)
    const TEM_ATTR = { saugomos: 'Saugomos teritorijos: VSTT (Saugomų teritorijų kadastras)', natura: 'Natura 2000: VSTT', 'gamtos-paveldas': 'Gamtos paveldas: VSTT',
      unesco: 'UNESCO pasaulio paveldas: Kultūros paveldo departamentas', potvyniai: 'Potvynių grėsmė: Aplinkos apsaugos agentūra', maudyklos: 'Maudyklos: Higienos institutas',
      istaigos: 'Įstaigos: ŠMIR, Higienos institutas, PAGD, VRM (INSPIRE geoportalas)', eismas: 'Eismo įvykiai: Policijos departamentas', paveldas: 'Kultūros paveldas: Kultūros vertybių registras (KPD)',
      'kadastro-vietoves': '© Registrų centras (CC BY 4.0)', gimines: 'Giminių valdos: apytikslė rekonstrukcija (tarpukario valsčių ribos – geoportal.lt); herbai – Wikimedia Commons (CC BY-SA, T. Gajl herbarzo pagrindu)', dvarai: 'Dvarai: Kultūros vertybių registras (KPD); aprašai – Vikipedija (CC BY-SA)', etnozonos: 'Etnokultūrinės zonos: perbraižyta iš Etninės kultūros globos tarybos žemėlapio (apytikslė)', 'etnozonos-a': 'Etnokultūrinės zonos: perbraižyta iš Etninės kultūros globos tarybos žemėlapio (apytikslė)', 'verciu-zonos': 'Žemės verčių zonos: Registrų centras, masinis žemės vertinimas 2025-08-01 (patvirtino NŽT)', 'gyventojai-1km': 'Gyventojai: Valstybės duomenų agentūra, 2021 m. surašymas (CC BY 4.0)' };
    async function set(l, show, input) {
      const grp = input?.closest('.tem-grp'); const note = grp?.querySelector('.tem-note');
      if (show) {
        on.add(l);
        if (!map.getSource(lid(l))) {
          if (note) { note.hidden = false; note.textContent = 'Kraunama…'; }
          let fc; try { fc = await load(l.file); } catch { if (note) note.textContent = 'Nepavyko įkelti duomenų.'; return; }
          if (note) note.hidden = true;
          if (!on.has(l) || map.getSource(lid(l))) return;
          if (l.chips) { const ks = keysOf(l); fc = { type: 'FeatureCollection', features: fc.features.filter(f => ks.includes(f.properties.k)) }; }
          map.addSource(lid(l), { type: 'geojson', data: fc, generateId: true, attribution: TEM_ATTR[l.file] || 'INSPIRE geoportalas' });
          addLayers(l);
        }
        for (const id of layerIds(l)) if (map.getLayer(id)) { map.setLayoutProperty(id, 'visibility', 'visible'); if ((l.chips && !id.endsWith('-h')) || l.legToggle) map.setFilter(id, fOf(l, id)); }
      } else {
        on.delete(l);
        for (const id of layerIds(l)) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'none');
      }
      if (grp) { const n = grp.querySelectorAll('input:checked').length; grp.querySelector('.geo-n').textContent = n ? `(${n})` : ''; }
      legend(l, show);
    }
    const layerIds = l => l.type === 'fill' ? [lid(l) + '-f', lid(l) + '-l', ...(l.herbs ? [lid(l) + '-s'] : [])] : l.heat ? [lid(l) + '-h', lid(l) + '-c'] : [lid(l) + '-c'];
    const before = () => map.getLayer(beforeLayer) ? beforeLayer : undefined;
    function addLayers(l) {
      const src = lid(l), f = filt(l);
      const w = x => f ? { ...x, filter: f } : x;
      if (l.type === 'fill') {
        const color = l.steps ? ['step', ['get', 'v'], l.steps[0][1], ...l.steps.slice(1).flat()] : l.color;
        map.addLayer(w({ id: src + '-f', type: 'fill', source: src, paint: { ...(l.noLine ? { 'fill-antialias': false } : {}), 'fill-color': color, 'fill-opacity': l.opacity ?? ['interpolate', ['linear'], ['zoom'], 7, 0.35, 13, 0.25] } }), before());
        if (!l.noLine) map.addLayer(w({ id: src + '-l', type: 'line', source: src, paint: { 'line-color': l.line || (l.steps ? 'rgba(120,60,20,0.25)' : color), 'line-width': l.lineW || ['interpolate', ['linear'], ['zoom'], 7, 0.6, 14, 1.8],
          ...(l.pattern ? { 'line-dasharray': [3, 2] } : {}) }, ...(l.steps ? { minzoom: 10 } : {}) }), before());
        if (l.herbs) {
          if (l.herbs) { map.setFilter(src + '-f', fOf(l, src + '-f')); map.setFilter(src + '-l', fOf(l, src + '-l')); }
          if (window.LtIcons) for (const [k, [nm, c]] of Object.entries(l.classes)) LtIcons.herb(map, 'herb:' + k, HERB[k]?.[1], c === '#ffffff' ? '#7a6a2a' : c, nm[0], HERB_Q[k]);
          map.addLayer({ id: src + '-s', type: 'symbol', source: src, filter: fOf(l, src + '-s'), minzoom: 5,
            layout: { 'icon-image': ['concat', 'herb:', ['get', 'k']], 'icon-size': ['interpolate', ['linear'], ['zoom'], 5, 0.26, 7, 0.34, 9, 0.55, 11, 0.85, 13, 1.1], 'icon-allow-overlap': true, 'icon-ignore-placement': true,
              'text-field': ['step', ['zoom'], '', 7.5, ['format', ['get', 'n'], {}, '\n', {}, ['get', 'g'], { 'font-scale': 0.88 }]], 'text-size': 11,
              'text-offset': ['interpolate', ['linear'], ['zoom'], 7.5, ['literal', [0, 1.8]], 9, ['literal', [0, 2.7]], 11, ['literal', [0, 4.2]], 13, ['literal', [0, 5.6]]],
              'text-anchor': 'top', 'text-optional': true, 'text-font': ['Noto Sans Medium'], 'text-max-width': 10 },
            paint: { 'text-color': '#1a1a1a', 'text-halo-color': '#fff', 'text-halo-width': 1.4 } });
          // istorijos metai – per globalią būseną ir permatomumą (filtro keitimas perpiešdavo visą sluoksnį ir valdos mirksėdavo)
          try { if (map.getGlobalState?.().histY == null) { map.setGlobalStateProperty('histOn', false); map.setGlobalStateProperty('histY', 0); } } catch { }
          const YR = ['any', ['!', ['to-boolean', ['global-state', 'histOn']]], ['all', ['<=', ['get', 'y0'], ['to-number', ['global-state', 'histY']]], ['>', ['get', 'y1'], ['to-number', ['global-state', 'histY']]]]];
          const wrap = (id, prop, dflt) => { if (!map.getLayer(id)) return; const v = map.getPaintProperty(id, prop) ?? dflt; map.setPaintProperty(id, prop, ['case', YR, v, 0]); };
          wrap(src + '-f', 'fill-opacity', 0.5); wrap(src + '-l', 'line-opacity', 1); wrap(src + '-s', 'icon-opacity', 1); wrap(src + '-s', 'text-opacity', 1);
        }
        return;
      }
      if (l.heat) {
        map.addLayer(w({ id: src + '-h', type: 'heatmap', source: src, maxzoom: 12, paint: {
          'heatmap-weight': ['+', 0.3, ['*', 0.4, ['coalesce', ['get', 'i'], 0]], ['*', 2, ['coalesce', ['get', 'f'], 0]]],
          'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 6, 4, 11, 14], 'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 6, 0.6, 11, 1.5],
          'heatmap-opacity': ['interpolate', ['linear'], ['zoom'], 10, 0.85, 12, 0],
          'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(0,0,0,0)', 0.15, '#ffffb2', 0.4, '#fecc5c', 0.65, '#fd8d3c', 0.85, '#f03b20', 1, '#bd0026'] } }), before());
      }
      const r = l.radius || 4;
      const rad = l.heat ? ['interpolate', ['linear'], ['zoom'], 10, ['case', ['has', 'f'], 5, ['has', 'i'], 3.5, 2.5], 16, ['case', ['has', 'f'], 10, ['has', 'i'], 7, 5]]
        : ['interpolate', ['linear'], ['zoom'], 6, r * 0.45, 10, r * 0.8, 15, r * 1.6];
      map.addLayer(w({ id: src + '-c', type: 'circle', source: src, ...(l.heat ? { minzoom: 10 } : {}), paint: {
        'circle-color': l.color, 'circle-radius': rad, 'circle-stroke-color': '#fff', 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 8, 0.3, 14, 1.2],
        ...(l.heat ? { 'circle-opacity': ['interpolate', ['linear'], ['zoom'], 10, 0, 11, 1] } : {}) } }), before());
      const ico = l.file === 'istaigos' ? { kinds: Object.fromEntries(Object.entries(IST_ICO).map(([k, n]) => [k, [n, IST[k][1]]])) } : l.ico;
      if (ico && window.LtIcons) LtIcons.attach(map, src + '-c', ico);
    }
    function legend(l, show) {
      if (!window.LegendDock) return;
      const key = 'tem:' + l.id;
      if (!show) { LegendDock.remove(key); return; }
      const ent = l.chips ? l.chips.filter(c => l.active?.has(c[0])).map(c => [c[0], l.classes[c[0]]]) : Object.entries(l.classes);
      const icoOf = k => l.file === 'istaigos' ? IST_ICO[k] : l.ico?.one?.[0] || l.ico?.kinds?.[k]?.[0];
      const dot = (c, k) => l.herbs && herbSrc(k) ? `<i style="background:${c}"></i><img src="${herbSrc(k)}" alt="" style="height:16px;vertical-align:-3px;margin-right:4px">` : window.LtIcons && l.type === 'circle' && icoOf(k) ? LtIcons.html(icoOf(k), c) : `<i style="background:${c}${l.type === 'circle' ? ';border-radius:50%' : ''}"></i>`;
      // dviem stulpeliais, bet skaitoma iš viršaus žemyn: kairysis stulpelis – pirma pusė, dešinysis – antra
      const html = `<ul class="geo-sw${l.legToggle ? ' geo-sw-tg' : ''}" style="--rows:${Math.ceil(ent.length / 2)}">${ent.map(([k, [t, c]]) => l.legToggle
        ? `<li><label title="Rodyti / slėpti šią rūšį"><input type="checkbox" data-tem-l="${l.id}" data-tem-off="${esc(String(k))}"${l.off?.has(String(k)) ? '' : ' checked'}>${dot(c, k)}${esc(t)}</label></li>`
        : `<li>${dot(c, k)}${esc(t)}</li>`).join('')}</ul>`;
      LegendDock.set(key, { match: `^tem-${l.id}(-|$)`, title: l.chips ? l.chips.filter(c => l.active?.has(c[0])).map(c => c[1]).join(', ') : l.label, html, about: l.about });
    }

    // įsikrovus herbui – perpiešti legendą (kad rodytų herbus)
    document.addEventListener('lt-herb', () => { for (const l of on) if (l.herbs) legend(l, true); });
    // ---------- kortelės ----------
    const row = (k, v) => v == null || v === '' ? '' : `<div class="kv"><span>${esc(k)}</span><b>${v}</b></div>`;
    const ex = t => t ? `<p class="geo-ex">${esc(t)}</p>` : '';
    const card = {
      saug: p => `<h3>${esc(p.n)}</h3>${row('Rūšis', esc(SAUG[p.k]?.[0] || ''))}${row('Įsteigta', p.y)}${p.d ? `<p class="geo-ex"><b>Tikslas:</b> ${esc(p.d)}</p>` : ''}${p.t ? `<p class="hint">${esc(p.t)}</p>` : ''}`,
      nat: p => `<h3>${esc(p.n)}</h3>${row('Rūšis', esc(NAT[p.k]?.[0] || ''))}${row('Kodas', esc(p.c || ''))}${p.d ? `<p class="geo-ex"><b>${p.k === 'p' ? 'Saugomi paukščiai' : 'Saugoma'}:</b> ${esc(p.d)}</p>` : ''}
        ${p.c ? `<p class="hint"><a href="https://natura2000.eea.europa.eu/Natura2000/SDF.aspx?site=${encodeURIComponent(p.c)}" target="_blank" rel="noopener">Teritorijos aprašas (EEA) ↗</a></p>` : ''}`,
      gpo: p => `<h3>${esc(p.n)}</h3>${row('Rūšis', esc(GPO[p.k]?.[0] || ''))}${row('Saugo', p.s === 'v' ? 'valstybė' : 'savivaldybė')}${row('Paskelbta', p.y)}${p.d ? ex(p.d) : ''}`,
      unesco: p => `<h3>${esc(p.n)}</h3>${ex(p.d)}`,
      dvar: p => `<h3>${esc(p.n)}</h3>${row('Gyvavo', p.y0 ? `${p.y0}–${p.y1 || 1940}${p.y1 ? '' : ' (nacionalizuota)'}` : (p.y1 ? `?–${p.y1}` : ''))}${p.y0 ? `<p class="hint">Pradžia – ankstyviausias žinomas paminėjimas (${p.yk === 1 ? 'Wikidata' : 'pagal Vikipedijos straipsnį, apytiksliai'}).</p>` : ''}${''}${row('Registre', esc(p.m || ''))}${p.own ? `<p class="geo-ex"><b>Savininkai (Wikidata):</b> ${esc(p.own)}</p>` : ''}${p.p ? row('Registruotų objektų', p.p) : ''}${p.d ? `<p class="hint">Dar: ${esc(p.d)}</p>` : ''}
        <div class="dv-wiki" data-n="${esc(p.n)}" data-wt="${esc(p.wt || '')}"><p class="hint">Ieškoma Vikipedijoje…</p></div>
        <p class="ov-links">${p.c ? `<a href="https://kvr.kpd.lt/heritage/Pages/KVRDetail.aspx?lang=lt&MC=${encodeURIComponent(p.c)}" target="_blank" rel="noopener">Kultūros vertybių registre ↗</a>` : ''}</p>`,
      gim: p => `<h3>${esc(p.n)}</h3>${row('Giminė', esc(p.g) + (herbSrc(p.k) ? ` <img src="${herbSrc(p.k)}" alt="" style="height:22px;vertical-align:middle;margin-left:6px"> <small>herbas ${esc(HERB[p.k][0])}</small>` : ''))}${row('Laikotarpis', esc(p.y))}${row('Centras', esc(p.c))}${ex(p.d)}<p class="hint">${p.ldk ? 'Plotas apytikslis: ' + esc(p.v) + '.' : 'Ribos apytikslės – pagal tarpukario valsčius (' + esc(p.v) + ').'}</p>`,
      etz: p => `<h3>${esc(p.k)} – ${esc(p.n)}</h3>${row('Etnokultūrinė zona', esc(p.z || ''))}<p class="hint">Ribos apytikslės – perbraižytos iš žemėlapio, tikslumas keli kilometrai.</p>`,
      etza: p => `<h3>Aukštaitėjimo arealas</h3><p class="hint">Pereinamoji juosta, kur kaimyninės zonos kraštovaizdis įgauna aukštaitiškų bruožų.</p>`,
      bath: p => `<h3>${esc(p.n)} – maudykla</h3><p class="hint">Vandens kokybė tikrinama maudymosi sezonu (birželio–rugpjūčio mėn.).</p>`,
      acc: p => `<h3>${esc(EV[p.k]?.[0] || 'Eismo įvykis')}</h3>${row('Laikas', esc(p.t || ''))}${row('Žuvo', p.f)}${row('Sužeista', p.i)}${!p.f && !p.i ? '<p class="hint">Be žuvusių ir sužeistų.</p>' : ''}`,
      vz: p => `<h3>Žemės verčių zona${p.zn ? ' ' + esc(p.zn) : ''}</h3>${p.zn ? `<p class="hint">Orientacinė 1 aro vertė pagal Registrų centro modelį (2026 m.), kai sklypas be apribojimų ir neužstatytas:</p>${row('Gyvenamoji (10 a sklypas)', p.gv ? fmtN(p.gv) + ' €/a' : '')}${row('Komercinė (10 a)', p.kv ? fmtN(p.kv) + ' €/a' : '')}${row('Pramonės, sandėliavimo (10 a)', p.pv ? fmtN(p.pv) + ' €/a' : '')}${row('Mėgėjų sodas (6 a)', p.sv ? fmtN(p.sv) + ' €/a' : '')}${row('Žemės ūkio (1 ha)', p.uv ? fmtN(p.uv) + ' €/ha' : '')}<hr class="geo-hr"><p class="hint">Zonoje esančių sklypų vidutinės vertės:</p>` : '<p class="hint">Vidutinė žemės vertė zonoje pagal masinį vertinimą (2025-08-01).</p>'}${row('Gyvenamųjų teritorijų', esc(VZL.v[p.v] || '–') + (p.v ? ' €/a' : ''))}${row('Komercinė', esc(VZL.k[p.k] || '–') + (p.k ? ' €/a' : ''))}${row('Pramonės, sandėliavimo', esc(VZL.p[p.p] || '–') + (p.p ? ' €/a' : ''))}${row('Mėgėjų sodų', esc(VZL.s[p.s] || '–') + (p.s ? ' €/a' : ''))}${row('Žemės ūkio', esc(VZL.u[p.u] || '–') + (p.u ? ' €/ha' : ''))}<p class="geo-ex">Tai zonos vidurkių intervalai, ne konkretaus sklypo vertė. Sklypo vertę lemia ir plotas, paskirtis, apribojimai – tikslią rodo Registrų centro paieška (sklypo kortelėje „Vertė“).</p>`,
      kv: p => `<h3>Kadastro vietovė ${esc(p.kodas)}</h3>${row('Savivaldybė', esc(p.sav || ''))}${row('Žemės sklypų', fmtN(p.n))}${row('Sklypų plotas', fmtN(p.ha) + ' ha')}
        <p class="hint">Sklypų kadastro numeriai šioje vietovėje prasideda <b>${esc(p.kodas)}-</b>. Ribos apytikslės – atkurtos iš sklypų.</p>`,
      pop: p => `<h3>${fmtN(p.v)} gyv.</h3><p class="hint">Gyventojų šiame 1 × 1 km kvadrate (2021 m. surašymas).</p>`
    };
    const istCard = p => `<h3>${esc(p.n || IST[p.k]?.[0] || '')}</h3>${row('Rūšis', esc(IST[p.k]?.[0] || ''))}`;
    // ilgi registro pavadinimai: antraštėje – sutrumpintas, visas – po ja; nuorodos į registrą ir Vikipediją
    const pvCard = p => { const n = p.n || '', sh = n.length > 80 ? n.slice(0, 76).replace(/\s\S*$/, '') + '…' : n;
      return `<h3>${esc(sh)}</h3>${sh !== n ? `<p class="ov-desc">${esc(n)}</p>` : ''}${row('Grupė', esc(PAV[p.k]?.[0] || ''))}${row('Unikalus kodas', esc(p.c || ''))}
      <p class="ov-links">${p.c ? `<a href="https://kvr.kpd.lt/heritage/Pages/KVRDetail.aspx?lang=lt&MC=${encodeURIComponent(p.c)}" target="_blank" rel="noopener">Kultūros vertybių registre (aprašas, nuotraukos) ↗</a> · ` : ''}<a href="https://lt.wikipedia.org/w/index.php?search=${encodeURIComponent(n.split(/[,(]/)[0].slice(0, 80))}" target="_blank" rel="noopener">Vikipedija ↗</a></p>`; };
    const SRC = { saug: 'VSTT saugomų teritorijų kadastras', nat: 'VSTT, Natura 2000', gpo: 'VSTT saugomų teritorijų kadastras', unesco: 'VSTT saugomų teritorijų kadastras',
      gim: 'Projekto rekonstrukcija pagal VLE, Vikipediją ir dvarų istorijas; ribos – tarpukario valsčiai (geoportal.lt)', dvar: 'Kultūros vertybių registras (KPD); aprašas – lietuviškoji Vikipedija (CC BY-SA)', flood: 'Aplinkos apsaugos agentūra', kv: 'Registrų centras (sklypai, CC BY 4.0), apdorota', bath: 'Higienos institutas', acc: 'Policijos departamentas (EIIS)', pop: 'Valstybės duomenų agentūra', etz: 'Etninės kultūros globos taryba (perbraižyta, apytikslė)', etza: 'Etninės kultūros globos taryba (perbraižyta, apytikslė)' };
    const title = l => l.file === 'paveldas' ? 'Kultūros paveldas' : DEFS.find(g => g.items.includes(l)).group;
    const visibleIds = () => [...on].flatMap(l => layerIds(l).filter(id => !id.endsWith('-h') && map.getLayer(id)));
    function hits(pt) {
      const ids = visibleIds(); if (!ids.length) return [];
      const box = [[pt.x - 4, pt.y - 4], [pt.x + 4, pt.y + 4]];
      const pts = ids.filter(id => id.endsWith('-c')), fills = ids.filter(id => !id.endsWith('-c'));
      return [...(pts.length ? map.queryRenderedFeatures(box, { layers: pts }) : []), ...(fills.length ? map.queryRenderedFeatures(pt, { layers: fills }) : [])];
    }
    function click(e) {
      const hs = hits(e.point); if (!hs.length) return false;
      const seen = new Set(), byL = new Map();
      for (const h of hs) {
        const l = ALL.find(x => h.layer.id.startsWith(lid(x) + '-') && h.layer.id.length - lid(x).length === 2);
        if (!l) continue;
        if (l.herbs) { const g = map.getGlobalState?.() || {}; if (g.histOn && !(h.properties.y0 <= g.histY && h.properties.y1 > g.histY)) continue; }
        const key = l.id + ':' + (l.herbs ? h.properties.n + '|' + h.properties.y : h.id); if (seen.has(key)) continue; seen.add(key);
        (byL.get(l) || byL.set(l, []).get(l)).push(h.properties);
      }
      for (const [l, ps] of byL) {
        let body;
        if (l.id === 'kv' && window.ltAreaCard) { window.ltAreaCard('kv', ps[0], e.lngLat); continue; }
        if (l.id === 'flood') {
          const r = Math.min(...ps.map(p => p.r)), coast = ps.some(p => p.c);
          body = `<h3>${esc(FLOOD[r][0])}</h3><p class="hint">${coast ? 'Jūros ar marių' : 'Upių'} potvynio grėsmės zona. ${r === 10 ? 'Tai dažniausiai užliejama vieta.' : r === 100 ? 'Kasmet tikimybė apie 1 %.' : 'Užlieja tik retas, ekstremalus potvynis.'}</p>`;
        } else {
          const f = l.file === 'istaigos' ? istCard : l.file === 'paveldas' ? pvCard : card[l.id];
          const list = ps.slice(0, 5).map(f);
          body = list.join('<hr class="geo-hr">') + (ps.length > 5 ? `<p class="hint">Ir dar ${ps.length - 5} šalia – priartink.</p>` : '');
        }
        const src = l.file === 'istaigos' ? 'ŠMIR, Higienos institutas, PAGD, Vidaus reikalų ministerija' : l.file === 'paveldas' ? 'Kultūros paveldo departamentas (KVR)' : SRC[l.id];
        showCard(`<p class="eyebrow">${esc(title(l))}</p>${body}<p class="src">Šaltinis: ${l.id === 'vz' ? 'Registrų centras, masinis žemės vertinimas 2025-08-01 (patvirtino NŽT).' : l.id === 'kv' ? '© Registrų centras (CC BY 4.0).' : l.id.startsWith('etz') || l.id === 'dvar' || l.id === 'gim' ? esc(src) + '.' : esc(src) + ', per INSPIRE geoportalą.'}</p>`);
      }
      if (byL.size) setTimeout(() => document.querySelectorAll('#cardBody .dv-wiki[data-n]').forEach(el => dvarWiki(el, e.lngLat)), 0);
      return byL.size > 0;
    }
    // dvaro aprašas ir savininkai: lietuviškoji Vikipedija (straipsnis šalia taško) ir Wikidata „savininkas“ (P127)
    async function dvarWiki(el, ll) {
      const n = el.dataset.n, wt = el.dataset.wt; el.removeAttribute('data-n');
      const api = 'https://lt.wikipedia.org/w/api.php?origin=*&format=json&';
      const stem = n.split(' ')[0].toLowerCase().slice(0, Math.max(4, n.split(' ')[0].length - 3));
      try {
        if (wt === '-') { el.innerHTML = '<p class="hint">Vikipedijoje atskiro straipsnio apie šį dvarą nėra.</p>'; return; }
        let hit = null;
        if (wt) { const t = await fetch(api + `action=query&titles=${encodeURIComponent(wt)}&redirects=1`).then(r => r.json()); const pg = Object.values(t.query?.pages || {})[0]; if (pg && !('missing' in pg)) hit = { pageid: pg.pageid }; }
        const geo = hit ? {} : await fetch(api + `action=query&list=geosearch&gscoord=${ll.lat}|${ll.lng}&gsradius=4000&gslimit=40`).then(r => r.json());
        if (!hit) hit = (geo.query?.geosearch || []).find(x => /dvar|palivark/i.test(x.title) && x.title.toLowerCase().startsWith(stem));
        if (!hit) { const t = await fetch(api + `action=query&titles=${encodeURIComponent(n)}&redirects=1`).then(r => r.json()); const pg = Object.values(t.query?.pages || {})[0]; if (pg && !('missing' in pg)) hit = { pageid: pg.pageid }; }
        if (!hit) { el.innerHTML = '<p class="hint">Vikipedijoje atskiro straipsnio apie šį dvarą nėra.</p>'; return; }
        const q = await fetch(api + `action=query&prop=extracts|pageprops|info|pageimages&explaintext=1&exlimit=1&inprop=url&ppprop=wikibase_item&piprop=thumbnail&pithumbsize=320&pageids=${hit.pageid}`).then(r => r.json());
        const pg = Object.values(q.query?.pages || {})[0]; if (!pg) return;
        const txt = (pg.extract || '').split(/\n==/)[0].replace(/\s+/g, ' ').trim();
        const all = (pg.extract || '').replace(/==[^=]+==/g, ' ').replace(/\s+/g, ' ');
        const sents = all.match(/[^.!?]+[.!?]+/g) || [];
        const intro = (txt.match(/[^.!?]+[.!?]+/g) || []).slice(0, 3).join(' ').trim();
        const OWN = /valdė|valdyt|savinink|priklausė|įsigijo|nupirko|paveldėj|giminė|giminės|dovanoj|perėjo|kraitį|įkūrė/i;
        const own = sents.filter(x => OWN.test(x) && !intro.includes(x.trim())).slice(0, 5).map(x => x.trim());
        let wd = '';
        const qid = pg.pageprops?.wikibase_item;
        if (qid) try {
          const w = await fetch(`https://www.wikidata.org/w/api.php?origin=*&format=json&action=wbgetentities&ids=${qid}&props=claims`).then(r => r.json());
          const ids = (w.entities?.[qid]?.claims?.P127 || []).map(c => c.mainsnak?.datavalue?.value?.id).filter(Boolean).slice(0, 8);
          if (ids.length) { const L = await fetch(`https://www.wikidata.org/w/api.php?origin=*&format=json&action=wbgetentities&ids=${ids.join('|')}&props=labels&languages=lt|en|pl`).then(r => r.json());
            wd = ids.map(i => L.entities?.[i]?.labels).filter(Boolean).map(l => (l.lt || l.en || l.pl).value).join(', '); }
        } catch { }
        el.innerHTML = `${pg.thumbnail ? `<img class="dv-img" src="${esc(pg.thumbnail.source)}" alt="" loading="lazy">` : ''}<p class="geo-ex">${esc(intro)}</p>
          ${own.length ? `<p class="geo-ex"><b>Savininkai ir giminės:</b> ${esc(own.join(' '))}</p>` : ''}${wd ? `<p class="geo-ex"><b>Valdytojai (Wikidata):</b> ${esc(wd)}</p>` : ''}
          <p class="ov-links"><a href="${esc(pg.fullurl)}" target="_blank" rel="noopener">Visas straipsnis Vikipedijoje ↗</a></p>`;
      } catch { el.innerHTML = '<p class="hint">Vikipedijos aprašo įkelti nepavyko.</p>'; }
    }
    function hover(e, tip) {
      const h = hits(e.point)[0]; if (!h) return false;
      const p = h.properties, l = ALL.find(x => h.layer.id.startsWith(lid(x) + '-'));
      const t = l?.id === 'pop' ? `${fmtN(p.v)} gyv./km²` : l?.id === 'flood' ? FLOOD[p.r]?.[0] : l?.id === 'acc' ? `${EV[p.k]?.[0] || ''} · ${p.t || ''}` : p.n || l?.classes?.[p.k]?.[0];
      if (!t) return false;
      tip.textContent = t.length > 70 ? t.slice(0, 66).replace(/\s\S*$/, '') + '…' : t; tip.style.transform = `translate(${e.point.x + 14}px, ${e.point.y + 14}px)`; tip.hidden = false;
      map.getCanvas().style.cursor = 'pointer';
      return true;
    }
    // įjungti / išjungti iš kito meniu (pvz. Statistika → „Tankis detaliau“)
    function toggle(id, show) { const l = ALL.find(x => x.id === id); if (l && show !== on.has(l)) set(l, show); }
    // perpiešti filtrą (pvz. pasikeitus istorijos metams) ir pakeisti duomenis (pvz. papildytus datomis)
    function refilter(id) { const l = ALL.find(x => x.id === id); if (!l) return; for (const lid2 of layerIds(l)) if (map.getLayer(lid2)) map.setFilter(lid2, fOf(l, lid2)); }
    const isOn = id => [...on].some(l => l.id === id);
    async function setData(id, fn) { const l = ALL.find(x => x.id === id); if (!l) return; const fc = await load(l.file); fn(fc); map.getSource(lid(l))?.setData(fc); }
    const getData = id => { const l = ALL.find(x => x.id === id); return l ? load(l.file) : null; };
    const api = { click, hover, toggle, refilter, isOn, setData, getData, active: () => on.size > 0 };
    window.ltThemes = api;
    return api;
  };
})();
