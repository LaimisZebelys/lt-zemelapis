// Istorinis režimas: Lietuvos ribos nuo XIII a. iki dabar, laikotarpių mygtukai ir metų slankiklis,
// vidiniai vienetai (vaivadijos, gubernijos – užrašais), sostinės, pilys, mūšiai ir svarbūs įvykiai.
// Ribos: data/istorija-v2.json (scripts/istorija-ribos.py) – iki 1918 m. A. Ourednik historical-basemaps (GPL-3.0),
// 1918–1940 m. – iš dabartinės sienos, CShapes 2.0 (GPL) ir seniūnijų (Klaipėdos kraštas). Vietos: data/istorija-vietos.json.
window.History = (map) => {
  // k – ribų rinkinys; w – kokių metų mūšiai ir įvykiai rodomi šiame kadre
  // Kadrai – svarbiausi valstybės momentai (sienų pokyčiai, karai, unijos); k – ribų rinkinys (artimiausias turimas žemėlapis)
  const EP = [
    { y: -500, yl: 'VI–III a. pr. Kr.', k: 'gelezies', t: 'Baltų archeologinės kultūros geležies amžiuje', d: 'Ankstyvajame geležies amžiuje baltų protėviai gyveno plačiai – nuo Vyslos iki Dniepro ir Okos aukštupių. Archeologai išskiria kelias kultūras: brūkšniuotosios keramikos (lietuvių, latgalių, sėlių, žiemgalių protėviai), Dniepro–Dauguvos (rytiniai baltai), Vakarų baltų pilkapių grupes ir kitas. Ribos apytikslės, pagal M. Gimbutienę (1963). Paspausk kultūros pavadinimą – trumpas aprašas.' },
    { y: 900, yl: 'IX a. pab. – X a. pr.', k: 'ix', t: 'Baltai ir jų kaimynai IX–X a.', d: 'Prieš pirmąjį Lietuvos paminėjimą baltų gentys jau gyveno siauresniame plote: rytinius baltus buvo apgyvendinę slavai krivičiai, dregovičiai ir viatičiai, o prie Protvos išliko tik goliadai. Šiaurėje kaimynai – finų kilmės lyviai, estai ir vodai. Genčių ribos apytikslės, pagal Ju. Koriakovo žemėlapį (2007); menkai gyventi miškų plotai tarp genčių priskirti artimiausiai genčiai.' },
    { y: 98, k: 'gelezies', t: 'Aisčiai Tacito „Germanijoje“', d: 'Romėnų istorikas Tacitas aprašė aisčius – gintarą renkančią tautą prie Baltijos jūros. Tai pirmoji žinia apie baltus. Žemėlapyje – baltų archeologinės kultūros, kokios buvo romėnų laikų išvakarėse (pagal M. Gimbutienę): Tacito aisčiai – tai vakarų baltai prie Sembos ir Notangos, kur buvo renkamas gintaras.' },
    { y: 1009, k: 'gentys', t: 'Pirmasis Lietuvos vardo paminėjimas', d: 'Kvedlinburgo analuose rašoma, kad „Rusios ir Lietuvos pasienyje“ nužudytas misionierius šv. Brunonas. Lietuviai, žemaičiai, kuršiai, žiemgaliai, sėliai, latgaliai, prūsai ir jotvingiai dar gyveno atskiromis žemėmis. Ribos apytikslės, pagal lietuviškų istorijos atlasų schemą „Baltai XI–XII a.“.' },
    { y: 1219, k: 'gentys', t: 'Sutartis su Voluine – 21 kunigaikštis', d: 'Lietuvos ir žemaičių kunigaikščiai (tarp jų – Živinbudas, Daujotas, Dausprungas ir jaunasis Mindaugas) sudarė taiką su Voluine. Tai rodo, kad žemės jau veikė kartu. Netoliese įsikūrė Kalavijuočių (1202) ir Kryžiuočių ordinai.' },
    { y: 1236, k: 'g1263', t: 'Saulės mūšis', d: 'Žemaičiai ir žiemgaliai sumušė Kalavijuočių ordiną. Lietuvių žemės jungiasi į vieną valstybę. Žemėlapyje – XIII a. vidurio Mindaugo valdos (pagal VLE, E. Gudavičius): Lietuvos žemė, Nalšia, Deltuva, Upytė, dalis Žemaitijos ir Juodoji Rusia; Sūduva (pažymėta šviesiai), Nadruva ir Skalva – jo įtakoje. Žemių ribos – apytikslės.' },
    { y: 1253, k: 'g1263', t: 'Mindaugas – Lietuvos karalius', d: 'Mindaugas apsikrikštijo (1251) ir buvo karūnuotas – vienintelis Lietuvos karalius. Valstybė pripažinta Europoje.' },
    { y: 1260, k: 'g1263', t: 'Durbės mūšis', d: 'Žemaičiai sutriuškino Livonijos ordiną. Netrukus kuršiai ir prūsai sukilo prieš ordinus.' },
    { y: 1263, k: 'g1263', t: 'Mindaugo nužudymas', d: 'Mindaugas nužudytas, Lietuva grįžo prie pagonybės. Prasidėjo vidaus kovos, vėliau – Traidenio valdymas.' },
    { y: 1316, k: 'g1316', t: 'Gedimino valdymo pradžia', d: 'Gediminas tapo didžiuoju kunigaikščiu (apie 1316 m.) – prasidėjo Gediminaičių dinastija ir plėtra į rytus.' },
    { y: 1323, k: 'g1316', t: 'Vilnius – sostinė', d: 'Gedimino laiškuose Europos miestams pirmą kartą paminėtas Vilnius. Kviečiami amatininkai ir pirkliai.' },
    { y: 1345, k: 'g1341', t: 'Algirdas ir Kęstutis', d: 'Valdžią perėmė broliai: Algirdas valdė rytus ir plėtė LDK į Rusios žemes, Kęstutis gynė vakarus nuo kryžiuočių.' },
    { y: 1356, k: 'g1356', t: 'Algirdo plėtra į rytus', d: 'Algirdas prijungė Brianską ir Mogiliovo–Gomelio žemes; Lubartas valdė Voluinę. Kęstutis gynė vakarus.' },
    { y: 1362, k: 'g1362', t: 'Mėlynųjų Vandenų mūšis', d: 'Algirdas sumušė totorius – LDK prisijungė Kijevą ir Podolę. Valstybė tapo viena didžiausių Europoje.' },
    { y: 1385, k: 'g1377', t: 'Krėvos sutartis', d: 'Jogaila tapo Lenkijos karaliumi – prasidėjo Lietuvos ir Lenkijos unija (bendras valdovas, dvi valstybės).' },
    { y: 1387, k: 'g1377', t: 'Lietuvos krikštas', d: 'Aukštaitija pakrikštyta (Žemaitija – 1413 m.). Vilnius gavo Magdeburgo teises.' },
    { y: 1392, k: 'g1392', t: 'Vytauto valdymas', d: 'Astravo sutartimi Vytautas tapo LDK valdovu. LDK siekė Juodąją jūrą.' },
    { y: 1410, k: 'g1392', t: 'Žalgirio mūšis', d: 'Lietuvos ir Lenkijos kariuomenė sumušė Kryžiuočių ordiną – baigėsi beveik 200 metų karai.' },
    { y: 1422, k: 'g1392', t: 'Melno taika', d: 'Žemaitija galutinai liko Lietuvai. Nustatyta siena su Ordinu, išsilaikiusi beveik 500 metų (iki 1919 m.).' },
    { y: 1430, k: 'g1430', t: 'Vytauto mirtis', d: 'Vytauto karūnacija neįvyko. LDK – didžiausio išplitimo metas; po jo – vidaus kovos.' },
    { y: 1492, k: 'g1492', t: 'Karai su Maskva', d: 'Mirus Kazimierui, LDK valdovu tapo Aleksandras. Prasidėjo ilgi karai su Maskva dėl rytinių žemių.' },
    { y: 1503, k: 'g1503', t: 'Rytinių žemių netektis', d: 'Po karo su Maskva LDK neteko maždaug trečdalio teritorijos (Černigovo, Severskio žemės).' },
    { y: 1514, k: 'g1522', t: 'Oršos mūšis ir Smolensko netektis', d: 'LDK kariuomenė laimėjo prie Oršos, bet Smolenskas atiteko Maskvai.' },
    { y: 1529, k: 'g1522', t: 'Pirmasis Lietuvos Statutas', d: 'Pirmasis bendras LDK įstatymų rinkinys. Antrasis – 1566 m., kartu su administracine reforma (vaivadijos, pavietai).' },
    { y: 1569, k: 'g1569', t: 'Liublino unija – Abiejų Tautų Respublika', d: 'LDK ir Lenkija tapo bendra valstybe su bendru seimu ir valdovu. Prieš uniją Lenkijai atiteko Palenkė, Voluinė ir Kijevo žemės.' },
    { y: 1579, k: 'g1569', t: 'Vilniaus universitetas', d: 'Įkurtas Vilniaus universitetas – seniausias Rytų Vidurio Europoje.' },
    { y: 1588, k: 'g1569', t: 'Trečiasis Lietuvos Statutas', d: 'LDK teisės rinkinys, galiojęs iki 1840 m. Išlaikė LDK savarankiškumą ATR.' },
    { y: 1618, k: 'g1618', t: 'Deulino paliaubos', d: 'Po karo su Maskva ATR susigrąžino Smolenską – valstybė pasiekė didžiausią plotą.' },
    { y: 1655, k: 'g1618', t: '„Tvanas“', d: 'Maskva užėmė ir nusiaubė Vilnių, Švedija – Lenkiją. Karas ir maras sunaikino didelę gyventojų dalį.' },
    { y: 1667, k: 'g1667', t: 'Andrusovo paliaubos', d: 'ATR galutinai prarado Smolenską ir kairiakrantę Ukrainą.' },
    { y: 1700, k: 'g1667', t: 'Šiaurės karas', d: '1700–1721 m. per Lietuvą žygiavo Švedijos ir Rusijos kariuomenės; po karo – maro epidemija (1709–1711).' },
    { y: 1772, k: 'g1772', t: 'Pirmasis padalijimas', d: 'Rusija, Prūsija ir Austrija atplėšė dalį ATR žemių (LDK neteko Polocko, Vitebsko ir Mstislavlio žemių dalies).' },
    { y: 1791, k: 'g1772', t: 'Gegužės 3-iosios konstitucija', d: 'Pirmoji Europoje rašytinė konstitucija; tų pačių metų spalį – Abiejų Tautų tarpusavio įžadas.' },
    { y: 1377, k: 'g1377', t: 'Jogaila – didysis kunigaikštis', d: 'Mirus Algirdui, valdžią paveldėjo Jogaila. 1381–1382 m. – kova su Kęstučiu, Kęstutis nužudytas Krėvos pilyje.' },
    { y: 1440, k: 'g1430', t: 'Kazimieras Jogailaitis', d: 'LDK didysis kunigaikštis (nuo 1440), nuo 1447 m. ir Lenkijos karalius. Valdė daugiau kaip 50 metų.' },
    { y: 1506, k: 'g1503', t: 'Žygimantas Senasis', d: 'LDK didysis kunigaikštis ir Lenkijos karalius. Renesanso epocha, karai su Maskva.' },
    { y: 1561, k: 'g1561', t: 'Livonija ir Kuršas – LDK globoje', d: 'Livonijos ordinas, spaudžiamas Maskvos, pasidavė Žygimantui Augustui (Vilniaus sutartis, 1561 m.): Pardaugavio Livonija tapo LDK valda, Kuršo ir Žiemgalos kunigaikštystė – LDK vasalu. Šiaurės Estija atiteko Švedijai.' },
    { y: 1548, k: 'g1522', t: 'Žygimantas Augustas', d: 'Paskutinis Jogailaitis. Valakų reforma (1557). Jo laikais sudaryta Liublino unija.' },
    { y: 1576, k: 'g1569', t: 'Steponas Batoras', d: 'Išrinktas ATR valdovu. Laimėjo karą su Maskva dėl Livonijos; 1579 m. suteikė teises Vilniaus universitetui.' },
    { y: 1587, k: 'g1569', t: 'Vazų dinastija', d: 'Valdovu išrinktas Zigmantas Vaza (1587–1632). Karai su Švedija ir Maskva.' },
    { y: 1648, k: 'g1618', t: 'Jonas Kazimieras', d: 'Valdymo pradžioje – Chmelnyckio sukilimas Ukrainoje, vėliau – „Tvanas“.' },
    { y: 1674, k: 'g1667', t: 'Jonas Sobieskis', d: 'ATR valdovas, 1683 m. sumušęs turkus prie Vienos.' },
    { y: 1697, k: 'g1667', t: 'Saksų Vetinai', d: 'Valdovu išrinktas Saksonijos kurfiurstas Augustas II. Netrukus – Šiaurės karas.' },
    { y: 1764, k: 'g1667', t: 'Stanislovas Augustas Poniatovskis', d: 'Paskutinis ATR valdovas. Edukacinė komisija (1773), reformos, bet ir trys padalijimai.' },
    { y: 1793, k: 'g1793', t: 'Antrasis padalijimas', d: 'Rusija ir Prūsija atplėšė didžiules ATR teritorijas. 1794 m. – Kosciuškos sukilimas.' },
    { y: 1794, k: 'g1794', t: 'Kosciuškos sukilimas', d: 'Sukilimas prieš Rusiją ir Prūsiją: kovo 24 d. Krokuvoje, balandžio 22–23 d. Vilniuje (vadas J. Jasinskis). Sukilėliai kelis mėnesius valdė likusią ATR, bet lapkritį sukilimas numalšintas. Žaliai – sukilėlių valdžioje buvusi teritorija (apytiksliai).' },
    { y: 1795, k: 'g1795', t: 'Trečiasis padalijimas', d: 'ATR išnyko. Spalvomis – kam atiteko likusios žemės: Rusijai – Lietuva iki Nemuno ir Kuršas, Prūsijai – Užnemunė, Palenkė ir Varšuva, Austrijai – Krokuva ir Liublinas (ribos apytikslės, pagal vėlesnes gubernijas).', none: true },
    { y: 1812, k: '1815', t: 'Napoleono žygis', d: 'Napoleono kariuomenė per Lietuvą žygiavo į Maskvą; Vilniuje sudaryta laikinoji vyriausybė. Užnemunė – Lenkijos Karalystėje (nuo 1815).', none: true },
    { y: 1831, k: '1831', t: '1831 m. sukilimas', d: 'Žaliai – sukilėlių kontroliuota teritorija (apytiksliai): Lenkijos Karalystė ir 1831 m. pavasarį dauguma Žemaitijos bei Aukštaitijos apskričių. Sukilimas prieš Rusijos imperiją. Po jo uždarytas Vilniaus universitetas (1832), 1840 m. panaikintas Lietuvos Statutas.', none: true },
    { y: 1843, k: '1880', t: 'Kauno gubernija', d: 'Iš Vilniaus gubernijos išskirta Kauno gubernija – lietuviškiausia imperijos dalis.', none: true },
    { y: 1863, k: '1863', t: '1863 m. sukilimas', d: 'Partizaninis karas prieš Rusijos imperiją (vadai Z. Sierakauskas, A. Mackevičius, K. Kalinauskas). Nuolatinės teritorijos sukilėliai neturėjo – žaliai pažymėta, kur vyko daugiausia kautynių. Sukilimas numalšintas; prasidėjo rusinimas ir 1864 m. spaudos lotyniškais rašmenimis draudimas.' },
    { y: 1883, k: '1880', t: '„Aušra“ ir knygnešiai', d: 'Pirmasis lietuviškas laikraštis „Aušra“ leidžiamas Mažojoje Lietuvoje; knygnešiai gabena spaudą per sieną.', none: true },
    { y: 1904, k: '1900', t: 'Spaudos draudimo panaikinimas', d: 'Po 40 metų vėl leista lietuviška spauda lotyniškais rašmenimis.', none: true },
    { y: 1905, k: '1914', t: 'Didysis Vilniaus Seimas', d: 'Pirmasis lietuvių tautinis suvažiavimas pareikalavo autonomijos.', none: true },
    { y: 1915, k: '1914', t: 'Vokietijos okupacija', d: 'Per Pirmąjį pasaulinį karą Lietuvą užėmė Vokietija (Ober Ost).', none: true },
    { y: 1918, k: '1918', t: 'Atkurta Lietuvos valstybė', d: '1918 m. vasario 16 d. paskelbta nepriklausomybė. Ribos – pagal 1920 m. liepos 12 d. Maskvos taikos sutartį (su Vilniumi, Gardinu ir Lyda).' },
    { y: 1920, k: '1920', t: 'Lietuva be Vilniaus krašto', d: '1920 m. spalį Lenkija užėmė Vilniaus kraštą. Sostinė – Kaunas (laikinoji). Klaipėdos kraštas – Antantės valdomas.' },
    { y: 1923, k: '1923', t: 'Tarpukario Lietuva', d: '1923 m. sausį prijungtas Klaipėdos kraštas. Vilniaus kraštas – Lenkijos užimtas. 1926 m. – perversmas, A. Smetonos valdymas.' },
    { y: 1939, k: '1939b', t: 'Klaipėda prarasta, Vilnius grąžintas', d: '1939 m. kovą Vokietija užėmė Klaipėdos kraštą, spalį grąžinta dalis Vilniaus krašto su Vilniumi. Ribos apytikslės.' },
    { y: 1940, k: '1940', t: 'Sovietų okupacija', d: '1940 m. birželio 15 d. SSRS okupavo Lietuvą; 1941 m. birželį – pirmieji masiniai trėmimai.', occ: true },
    { y: 1941, k: '1940', t: 'Nacių okupacija', d: 'Birželio sukilimas; 1941–1944 m. nacių okupacija, Holokaustas – nužudyta dauguma Lietuvos žydų.', occ: true },
    { y: 1944, k: 'now', t: 'Sovietų reokupacija', d: 'Vėl sovietų okupacija. Partizaninis karas (1944–1953), masiniai trėmimai į Sibirą. Klaipėdos kraštas grąžintas Lietuvos TSR.', occ: true },
    { y: 1945, k: 'now', t: 'Partizaninis karas', d: 'Prasidėjo ginkluotas pasipriešinimas sovietinei okupacijai. 1945 m. gegužės 16 d. Kalniškės mūšyje (Lazdijų r.) žuvo 44 partizanai. 1946–1948 m. partizanai susibūrė į tris sritis (žaliai, ribos apytikslės).', occ: true },
    { y: 1948, k: 'now', t: 'Operacija „Vesna“', d: '1948 m. gegužės 22–23 d. – didžiausias trėmimas: į Sibirą išvežta apie 40 tūkst. žmonių. Partizanų kovos tęsiasi visose srityse.', occ: true },
    { y: 1949, k: 'now', t: 'LLKS deklaracija', d: '1949 m. vasario 16 d. Minaičių bunkeryje (Radviliškio r.) partizanų vadai pasirašė Lietuvos laisvės kovos sąjūdžio deklaraciją – dabar ji pripažinta Lietuvos teisės aktu. Kovo mėn. – operacija „Priboj“, vėl tremiama apie 30 tūkst. žmonių.', occ: true },
    { y: 1953, k: 'now', t: 'Lietuvos TSR', d: 'Suimtas partizanų vadas J. Žemaitis-Vytautas; organizuotas partizaninis pasipriešinimas numalšintas (pavieniai partizanai slapstėsi iki 1965 m.). Sovietinė pramonė, kolūkiai, miestų augimas.', occ: true },
    { y: 1972, k: 'now', t: 'Romo Kalantos auka', d: '1972 m. gegužės 14 d. Kaune protestuodamas prieš okupaciją susidegino R. Kalanta; kilo jaunimo demonstracijos. Veikė pogrindžio spauda – „Lietuvos Katalikų Bažnyčios kronika“ (nuo 1972).', occ: true },
    { y: 1987, k: 'now', t: 'Mitingas prie A. Mickevičiaus paminklo', d: '1987 m. rugpjūčio 23 d. Vilniuje Lietuvos laisvės lyga surengė pirmąjį viešą mitingą, pasmerkusį Molotovo–Ribbentropo paktą.', occ: true },
    { y: 1988, k: 'now', t: 'Sąjūdis', d: 'Įkurtas Lietuvos Persitvarkymo Sąjūdis. 1989 m. rugpjūčio 23 d. – Baltijos kelias.', occ: true },
    { y: 1990, k: 'now', t: 'Atkurta nepriklausomybė', d: '1990 m. kovo 11 d. atkurta nepriklausoma Lietuvos valstybė. 1991 m. sausio 13 d. – sovietų agresija, rugsėjį – pripažinimas.' },
    { y: 1993, k: 'now', t: 'Sovietų kariuomenė išvesta', d: '1993 m. rugpjūčio 31 d. išvesta Rusijos kariuomenė. Įvestas litas.' },
    { y: 2004, k: 'now', t: 'Lietuva – NATO ir ES narė', d: '2004 m. kovą – NATO, gegužės 1 d. – Europos Sąjunga.' },
    { y: 2015, k: 'now', t: 'Euras', d: 'Lietuva įsivedė eurą. Merai pirmą kartą renkami tiesiogiai.' }];
  EP.sort((a, b) => a.y - b.y);
  const ERAS = [
    { n: 'Baltų gentys', from: -600, to: 1236, fl: 'VI a. pr. Kr.' },
    { n: 'Senoji Lietuva', from: 1236, to: 1795 },
    { n: 'Imperijų laikai', from: 1795, to: 1918 },
    { n: 'Tarpukaris', from: 1918, to: 1940, yearly: true },
    { n: 'Okupacija', from: 1940, to: 1990, yearly: true },
    { n: 'Nepriklausoma Lietuva', from: 1990, to: 2026, yearly: true }];
  ERAS.forEach(e => { if (!e.yearly) e.keys = EP.map((x, i) => i).filter(i => EP[i].y >= e.from && EP[i].y < e.to); });
  EP.forEach((e, i) => { e.w = [e.y, i + 1 < EP.length ? EP[i + 1].y : 2100]; });
  const NAMES = { 'Teutonic Knights': 'Vokiečių ordinas', 'Poland': 'Lenkija', 'Novgorod': 'Naugardas', 'Holy Roman Empire': 'Šventoji Romos imperija', 'Sweden': 'Švedija',
    'Denmark': 'Danija', 'Kalmar Union': 'Kalmaro unija', 'Grand Duchy of Moscow': 'Maskvos kunigaikštystė', 'Tsardom of Muscovy': 'Maskvos carystė', 'Prussia': 'Prūsija',
    'Russian Empire': 'Rusijos imperija', 'German Empire': 'Vokietijos imperija', 'Germany': 'Vokietija', 'East Prussia': 'Rytų Prūsija', 'Latvia': 'Latvija', 'Estonia': 'Estija',
    'USSR': 'SSRS', 'White Russia': 'Baltarusija', 'Ukraine': 'Ukraina', 'Austrian Empire': 'Austrija', 'Danzig': 'Dancigas', 'Pskov': 'Pskovas', 'Blue Horde': 'Aukso Orda',
    'Golden Horde': 'Aukso Orda', 'Lithuania': 'Lietuva', 'Poland-Lithuania': 'Lenkija ir Lietuva', 'Polish–Lithuanian Commonwealth': 'Abiejų Tautų Respublika', 'Denmark-Norway': 'Danija-Norvegija',
    'Sweden–Norway': 'Švedija-Norvegija', 'Novgorod-Seversky': 'Naugardas Severskis', 'Ryazan': 'Riazanė', 'Ottoman Empire': 'Osmanų imperija', 'Crimean Khanate': 'Krymo chanatas',
    'Hungary': 'Vengrija', 'Moldavia': 'Moldavija', 'Livonian Order': 'Livonijos ordinas', 'Courland': 'Kuršas' };
  // vidiniai vienetai (užrašai apytikslėse vietose; LDK vaivadijų ribų atvirų duomenų nėra)
  const UNITS = {
    '1236': [['Žemaitija', 22.6, 55.7], ['Aukštaitija', 25.0, 55.3], ['Juodoji Rusia', 25.3, 53.5], ['Jotva', 23.2, 54.0]],
    '1362': [['Žemaitija', 22.5, 55.6], ['Vilniaus kunigaikštystė', 25.6, 54.8], ['Trakų kunigaikštystė', 23.9, 54.3], ['Kijevo kunigaikštystė', 30.5, 50.4], ['Podolė', 27.5, 48.9], ['Voluinė', 25.3, 50.8]],
    '1400': [['Žemaitija (kryžiuočių iki 1411)', 22.5, 55.6], ['Vilniaus kunigaikštystė', 25.6, 54.8], ['Trakų kunigaikštystė', 23.9, 54.3], ['Kijevo kunigaikštystė', 30.5, 50.4], ['Smolenskas', 32.0, 54.8], ['Voluinė', 25.3, 50.8], ['Podolė', 27.5, 48.9]],
    '1492': [['Žemaitijos seniūnija', 22.5, 55.6], ['Vilniaus vaivadija', 26.0, 54.9], ['Trakų vaivadija', 23.9, 54.3], ['Kijevo vaivadija', 30.5, 50.4], ['Polocko žemė', 28.6, 55.6], ['Vitebsko žemė', 30.2, 55.0], ['Smolensko žemė', 32.0, 54.8], ['Voluinė', 25.3, 50.8], ['Palenkė', 22.9, 52.7]],
    '1566': [['Žemaitijos seniūnija', 22.5, 55.6], ['Vilniaus vaivadija', 26.3, 54.9], ['Trakų vaivadija', 23.9, 54.3], ['Naugarduko vaivadija', 25.8, 53.3], ['Brastos vaivadija', 25.0, 52.2], ['Minsko vaivadija', 27.8, 53.6], ['Polocko vaivadija', 28.6, 55.6], ['Vitebsko vaivadija', 30.2, 55.0], ['Mstislavlio vaivadija', 31.4, 53.9], ['Kijevo vaivadija', 30.5, 50.4], ['Palenkės vaivadija', 22.9, 52.7]],
    '1600': [['Žemaitijos seniūnija', 22.5, 55.6], ['Vilniaus vaivadija', 26.3, 54.9], ['Trakų vaivadija', 23.9, 54.3], ['Naugarduko vaivadija', 25.8, 53.3], ['Brastos vaivadija', 25.0, 52.2], ['Minsko vaivadija', 27.8, 53.6], ['Polocko vaivadija', 28.6, 55.6], ['Vitebsko vaivadija', 30.2, 55.0], ['Mstislavlio vaivadija', 31.4, 53.9], ['Smolensko vaivadija', 32.3, 54.8], ['Lenkijos Karalystė', 19.5, 51.8]],
    '1700': [['Žemaitijos seniūnija', 22.5, 55.6], ['Vilniaus vaivadija', 26.3, 54.9], ['Trakų vaivadija', 23.9, 54.3], ['Naugarduko vaivadija', 25.8, 53.3], ['Brastos vaivadija', 25.0, 52.2], ['Minsko vaivadija', 27.8, 53.6], ['Polocko vaivadija', 28.6, 55.6], ['Vitebsko vaivadija', 30.2, 55.0], ['Mstislavlio vaivadija', 31.4, 53.9], ['Lenkijos Karalystė', 19.5, 51.8]],
    '1772': [['Žemaitijos seniūnija', 22.5, 55.6], ['Vilniaus vaivadija', 26.3, 54.9], ['Trakų vaivadija', 23.9, 54.3], ['Naugarduko vaivadija', 25.8, 53.3], ['Brastos vaivadija', 25.0, 52.2], ['Minsko vaivadija', 27.8, 53.6], ['Lenkijos Karalystė', 19.5, 51.8]],
    '1795': [['Vilniaus gubernija', 25.9, 54.6], ['Gardino gubernija', 24.6, 53.2], ['Užnemunė (Lenkijos Karalystė)', 23.1, 54.4], ['Klaipėdos kraštas (Prūsija)', 21.4, 55.4]],
    '1843': [['Kauno gubernija', 23.9, 55.5], ['Vilniaus gubernija', 25.9, 54.6], ['Suvalkų gubernija', 23.1, 54.4], ['Klaipėdos kraštas (Vokietija)', 21.4, 55.4]] };
  const POI_ICON = { cap: '★', castle: '♜', battle: '⚔', event: '●' };
  const POI_NAME = { cap: 'Sostinė', castle: 'Pilis', battle: 'Mūšis', event: 'Įvykis' };
  // Valdovai (LDK, Lenkija iki 1569, ATR, Rusijos imperija, Lietuvos valstybės vadovai); portretai – Vikipedijoje
  const RULERS = [
    ['LDK', 'Mindaugas', 1236, 1263], ['LDK', 'Treniota', 1263, 1264], ['LDK', 'Vaišvilkas', 1264, 1267], ['LDK', 'Švarnas', 1267, 1269], ['LDK', 'Traidenis', 1269, 1282], ['LDK', 'Daumantas', 1282, 1285],
    ['LDK', 'Butigeidis', 1285, 1290], ['LDK', 'Butvydas', 1290, 1295], ['LDK', 'Vytenis', 1295, 1316], ['LDK', 'Gediminas', 1316, 1341], ['LDK', 'Jaunutis', 1341, 1345],
    ['LDK', 'Algirdas', 1345, 1377], ['LDK', 'Jogaila', 1377, 1381], ['LDK', 'Kęstutis', 1381, 1382], ['LDK', 'Jogaila', 1382, 1392], ['LDK', 'Vytautas', 1392, 1430],
    ['LDK', 'Švitrigaila', 1430, 1432], ['LDK', 'Žygimantas Kęstutaitis', 1432, 1440], ['LDK', 'Kazimieras Jogailaitis', 1440, 1492], ['LDK', 'Aleksandras Jogailaitis', 1492, 1506],
    ['LDK', 'Žygimantas Senasis', 1506, 1548], ['LDK', 'Žygimantas Augustas', 1548, 1569],
    ['Lenkija', 'Vladislovas Lokietkas', 1320, 1333], ['Lenkija', 'Kazimieras Didysis', 1333, 1370], ['Lenkija', 'Liudvikas Vengras', 1370, 1382], ['Lenkija', 'Jadvyga', 1384, 1386],
    ['Lenkija', 'Jogaila', 1386, 1434], ['Lenkija', 'Vladislovas Varnietis', 1434, 1444], ['Lenkija', 'Kazimieras Jogailaitis', 1447, 1492], ['Lenkija', 'Jonas Albrechtas', 1492, 1501],
    ['Lenkija', 'Aleksandras Jogailaitis', 1501, 1506], ['Lenkija', 'Žygimantas Senasis', 1506, 1548], ['Lenkija', 'Žygimantas Augustas', 1548, 1569],
    ['ATR', 'Žygimantas Augustas', 1569, 1572], ['ATR', 'Henrikas Valua', 1573, 1574], ['ATR', 'Steponas Batoras', 1576, 1586], ['ATR', 'Zigmantas Vaza', 1587, 1632],
    ['ATR', 'Vladislovas Vaza', 1632, 1648], ['ATR', 'Jonas Kazimieras Vaza', 1648, 1668], ['ATR', 'Mykolas Kaributas Višnioveckis', 1669, 1673], ['ATR', 'Jonas Sobieskis', 1674, 1696],
    ['ATR', 'Augustas II', 1697, 1706], ['ATR', 'Stanislovas Leščinskis', 1706, 1709], ['ATR', 'Augustas II', 1709, 1733], ['ATR', 'Augustas III', 1733, 1763], ['ATR', 'Stanislovas Augustas Poniatovskis', 1764, 1795],
    ['Rusijos imperatorius', 'Kotryna II', 1795, 1796], ['Rusijos imperatorius', 'Paulius I', 1796, 1801], ['Rusijos imperatorius', 'Aleksandras I', 1801, 1825],
    ['Rusijos imperatorius', 'Nikolajus I', 1825, 1855], ['Rusijos imperatorius', 'Aleksandras II', 1855, 1881], ['Rusijos imperatorius', 'Aleksandras III', 1881, 1894], ['Rusijos imperatorius', 'Nikolajus II', 1894, 1918],
    ['Lietuvos Tarybos pirmininkas', 'Antanas Smetona', 1918, 1919], ['Prezidentas', 'Antanas Smetona', 1919, 1920], ['Prezidentas', 'Aleksandras Stulginskis', 1920, 1926],
    ['Prezidentas', 'Kazys Grinius', 1926, 1926], ['Prezidentas', 'Antanas Smetona', 1926, 1940],
    ['LKP(b) pirmasis sekretorius (faktinis valdytojas)', 'Antanas Sniečkus', 1940, 1941], ['Aukščiausiosios Tarybos Prezidiumo pirmininkas (formalus)', 'Justas Paleckis', 1940, 1941],
    ['Nacių generalinis komisaras Lietuvai', 'Adrian von Renteln', 1941, 1944],
    ['LKP pirmasis sekretorius (faktinis valdytojas)', 'Antanas Sniečkus', 1944, 1974], ['Aukščiausiosios Tarybos Prezidiumo pirmininkas (formalus)', 'Justas Paleckis', 1944, 1967],
    ['LLKS Tarybos prezidiumo pirmininkas – partizanų vadas', 'Jonas Žemaitis', 1949, 1953],
    ['LKP pirmasis sekretorius', 'Petras Griškevičius', 1974, 1987], ['LKP pirmasis sekretorius', 'Ringaudas Songaila', 1987, 1988], ['LKP pirmasis sekretorius', 'Algirdas Brazauskas', 1988, 1990],
    ['Aukščiausiosios Tarybos pirmininkas', 'Vytautas Landsbergis', 1990, 1992], ['Seimo pirmininkas, laikinai einantis Prezidento pareigas', 'Algirdas Brazauskas', 1992, 1993], ['Prezidentas', 'Algirdas Brazauskas', 1993, 1998], ['Prezidentas', 'Valdas Adamkus', 1998, 2003],
    ['Prezidentas', 'Rolandas Paksas', 2003, 2004], ['Prezidentas', 'Valdas Adamkus', 2004, 2009], ['Prezidentė', 'Dalia Grybauskaitė', 2009, 2019], ['Prezidentas', 'Gitanas Nausėda', 2019, 2100]];
  // Vikipedijos straipsnių pavadinimai, kur skiriasi nuo vardo
  const WT = { 'Daumantas': 'Daumantas (Lietuvos didysis kunigaikštis)', 'Jadvyga': 'Jadvyga Andegavietė', 'Liudvikas Vengras': 'Liudvikas I Didysis', 'Augustas II': 'Augustas II Stiprusis' };
  const pcache = {};
  function portrait(img) {
    const t = img.dataset.w;
    const set = u => { if (u) { img.src = u; img.hidden = false; } };
    if (t in pcache) return set(pcache[t]);
    fetch('https://lt.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(t.replace(/ /g, '_')))
      .then(r => r.ok ? r.json() : null).then(j => { pcache[t] = j?.thumbnail?.source || null; set(pcache[t]); }).catch(() => {});
  }
  const wiki = n => 'https://lt.wikipedia.org/wiki/' + encodeURIComponent(n.replace(/ /g, '_'));
  // y2 – kito laikotarpio pradžia: rodomi visi valdovai iki jo (kad slenkant laikotarpiais nė vienas nebūtų praleistas)
  function rulersHtml(y, y2 = y + 1) {
    const r = RULERS.filter(([, , a, b]) => a < y2 && (b > y || (a === b && a >= y)));
    if (!r.length) return '';
    const span = y2 - y > 1 ? ` <small>${y}–${y2 - 1} m.</small>` : '';
    const gaps = []; if (y2 - y > 1) { const seq = r.filter(x => x[0] === r[0][0]); for (let i = 1; i < seq.length; i++) if (seq[i][2] > seq[i - 1][3]) gaps.push(`${seq[i - 1][3]}–${seq[i][2]}`); }
    setTimeout(() => $$('#histModern img[data-w]').forEach(portrait), 0);
    return `<p class="hp-sub">Valdovai${span}</p>` + r.map(([t, n, a, b]) => `<div class="hp-ruler">${b <= 1800 ? `<img data-w="${esc(WT[n] || n)}" alt="" hidden>` : ''}<div><span>${esc(t)}</span><a href="${wiki(WT[n] || n)}" target="_blank" rel="noopener">${esc(n)}</a></div><small>${a}–${b >= 2100 ? 'dabar' : b}</small></div>`).join('') + (r.some(x => x[3] <= 1800) ? '<p class="hint">Portretai – tapyti, dažnai vėlesnių laikų dailininkų įsivaizdavimas (Vikipedija). Paspaudus vardą – straipsnis.</p>' : '<p class="hint">Paspaudus vardą – straipsnis Vikipedijoje.</p>') + (gaps.length ? `<p class="hint">Tarpuvaldis (valdovas dar neišrinktas): ${gaps.join(', ')} m.</p>` : '');
  }
  const TERMS = [[1995, 1997], [1997, 2000], [2000, 2002], [2003, 2007], [2007, 2011], [2011, 2015], [2015, 2019], [2019, 2023], [2023, 2027]];
  const SEIMAS = [[1990, 1992, 'Aukščiausioji Taryba – Atkuriamasis Seimas'], [1992, 1996], [1996, 2000], [2000, 2004], [2004, 2008], [2008, 2012], [2012, 2016], [2016, 2020], [2020, 2024], [2024, 2028]];

  let data = null, pois = [], on = false, idx = EP.length - 1, era = 5, year = 2026, markers = [];
  window.__histMarkers = () => markers;
  const $ = s => document.querySelector(s), $$ = s => document.querySelectorAll(s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const showNb = () => $('#histNb')?.checked, showPoi = () => $('#histPoi')?.checked !== false;

  // tarpukario apskritys ir valsčiai (data/istorija/tarpukaris.json, scripts/tarpukaris.py) – vidiniai vienetai 1918–1940 m.
  let senP = null; // baltų senovė: data/istorija/baltai-senove.json (scripts/baltai/build.py) – įkeliama tik atsidarius šiems kadrams
  const loadSen = () => senP || (senP = fetch('data/istorija/baltai-senove.json?v=' + (window.APP_V || '')).then(r => r.json()).then(j => Object.assign(data, j)).catch(() => {}));
  let tarp = null, tarpP = null;
  const loadTarp = () => tarpP || (tarpP = fetch('data/istorija/tarpukaris.json').then(r => r.json()).then(j => { tarp = j.features; }).catch(() => { tarp = []; }));
  async function ensure() {
    if (data) return;
    [data, pois] = await Promise.all([fetch('data/istorija-v2.json?v=' + (window.APP_V || ''), { cache: 'no-cache' }).then(r => r.json()), fetch('data/istorija-vietos.json?v=' + (window.APP_V || ''), { cache: 'no-cache' }).then(r => r.json()).catch(() => [])]);
    const fc = { type: 'FeatureCollection', features: [] };
    const HA = 'Istorinės sienos: Atlas Fontium (IH PAN), A. Ourednik „historical-basemaps“ (GPL-3.0), CShapes 2.0 (ETH Zürich), Natural Earth; partizanų apygardos – LGGRTC (genocid.lt); baltų gentys – pagal lietuviškų istorijos atlasų schemą „Baltai XI–XII a.“; geležies amžiaus kultūros – pagal M. Gimbutienę (1963), perbraižyta iš Joostik žemėlapio (Wikimedia Commons, CC BY-SA 3.0); IX–X a. – pagal Ju. Koriakovo žemėlapį (Wikimedia Commons, CC BY-SA 3.0), perbraižyta, apytiksliai; rekonstrukcija – lt-zemelapis.lt';
    map.addSource('hist', { type: 'geojson', data: fc, attribution: HA });
    map.addSource('hist-nb', { type: 'geojson', data: fc });
    map.addSource('hist-occ', { type: 'geojson', data: fc });
    map.addLayer({ id: 'hist-nb-fill', type: 'fill', source: 'hist-nb', filter: ['!', ['has', 'edge']], paint: { 'fill-color': '#8a8f99', 'fill-opacity': 0.07 } });
    map.addLayer({ id: 'hist-nb-case', type: 'line', source: 'hist-nb', filter: ['has', 'edge'], paint: { 'line-color': '#ffffff', 'line-width': 3.5, 'line-opacity': 0.6 } });
    map.addLayer({ id: 'hist-nb-line', type: 'line', source: 'hist-nb', filter: ['has', 'edge'], paint: { 'line-color': '#3d4252', 'line-width': 1.4 } });
    map.addLayer({ id: 'hist-case', type: 'line', source: 'hist', filter: ['!=', ['get', 'lt'], 8], paint: { 'line-color': '#ffffff', 'line-width': ['match', ['get', 'lt'], 6, 3, 5], 'line-opacity': 0.55 } });
    map.addLayer({ id: 'hist-fill', type: 'fill', source: 'hist', paint: { 'fill-color': ['match', ['get', 'lt'], 6, ['get', 'c'], 7, ['get', 'c'], 8, '#ffffff', 2, '#b5524f', 3, '#d98c1f', 5, '#2e7d32', 4, ['match', ['get', 'pw'], 'ru', '#c62828', 'pr', '#37474f', 'au', '#f9a825', '#888'], '#f2b705'],
      'fill-opacity': ['match', ['get', 'lt'], 6, 0.38, 7, 0.14, 8, 0.45, 2, 0.16, 3, 0.12, 4, 0.3, 5, 0.22, 0.24] } });
    map.addLayer({ id: 'hist-line', type: 'line', source: 'hist', filter: ['!=', ['get', 'lt'], 8], paint: { 'line-color': ['match', ['get', 'lt'], 6, '#5a4a2a', 7, '#7a7a7a', 2, '#8e3431', 3, '#a8650c', 5, '#1b5e20', 4, ['match', ['get', 'pw'], 'ru', '#8e0000', 'pr', '#263238', 'au', '#b07800', '#555'], '#b8860b'],
      'line-width': ['match', ['get', 'lt'], 6, 1.3, 7, 0, 2, 2, 3, 1.6, 4, 1.6, 5, 2.2, 2.6], 'line-dasharray': ['match', ['get', 'lt'], 6, ['literal', [1, 0]], 7, ['literal', [3, 2]], 3, ['literal', [4, 2]], 5, ['literal', [2, 1.5]], ['literal', [1, 0]]] } });
    map.addSource('hist-units', { type: 'geojson', data: fc, attribution: HA });
    map.addLayer({ id: 'hist-units-case', type: 'line', source: 'hist-units', filter: ['!=', ['get', 'k'], 'v'], paint: { 'line-color': '#fffbe8', 'line-width': 2.6, 'line-opacity': 0.35 } });
    map.addLayer({ id: 'hist-units-line', type: 'line', source: 'hist-units', filter: ['!=', ['get', 'k'], 'v'], paint: { 'line-color': '#6b3f00', 'line-width': 1.3, 'line-opacity': 0.75, 'line-dasharray': [3, 2] } });
    // tarpukario valsčiai – ištisinė šviesi linija su tamsiu kraštu, kad matytųsi ir ant palydovinio vaizdo, ir ant šviesaus pagrindo
    map.addLayer({ id: 'hist-vals-case', type: 'line', source: 'hist-units', filter: ['==', ['get', 'k'], 'v'], minzoom: 7, paint: { 'line-color': '#3a2a10', 'line-width': ['interpolate', ['linear'], ['zoom'], 7, 0.8, 11, 2], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 7, 0.12, 10, 0.3] } }, 'hist-units-case');
    map.addLayer({ id: 'hist-vals-line', type: 'line', source: 'hist-units', filter: ['==', ['get', 'k'], 'v'], minzoom: 7, paint: { 'line-color': '#fff1c9', 'line-width': ['interpolate', ['linear'], ['zoom'], 7, 0.4, 11, 1], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 7, 0.3, 10, 0.7] } }, 'hist-units-case');
    map.addLayer({ id: 'hist-occ-fill', type: 'fill', source: 'hist-occ', paint: { 'fill-color': '#c1121f', 'fill-opacity': 0.08 } });
    map.addLayer({ id: 'hist-occ-line', type: 'line', source: 'hist-occ', paint: { 'line-color': '#c1121f', 'line-width': 1.6, 'line-dasharray': [2, 1.5] } });
  }
  const setData = (id, feats) => map.getSource(id)?.setData({ type: 'FeatureCollection', features: feats });
  const yLab = y => y < 0 ? -y + ' m. pr. Kr.' : y + ' m.';
  const label = () => ERAS[era].yearly ? (year === 2026 ? 'Dabar' : year + ' m.') : (EP[idx].yl || yLab(EP[idx].y));
  // pavadinimų ir ženklų „išretinimas“: iš toli persidengiantys užrašai paslepiami, svarbesni (valstybės, didesni plotai) – lieka
  const PRIO = c => /\blt\b/.test(c) ? 100 : /\bpl\b/.test(c) ? 90 : /\bup\b/.test(c) ? 85 : /\bpart\b/.test(c) ? 80 : /\bvas\b/.test(c) ? 70 : /\bocc\b/.test(c) ? 60 : /\bcap\b/.test(c) ? 55 : /\bunit\b/.test(c) ? 40 : /\bland\b/.test(c) ? 20 : 30;
  function addMarker(html, ll, cls, popup, area = 0) {
    const el = document.createElement('div'); el.className = cls; el.innerHTML = html;
    const m = new maplibregl.Marker({ element: el }).setLngLat(ll);
    if (popup) m.setPopup(new maplibregl.Popup({ offset: 12, maxWidth: '300px', className: 'hist-pop' }).setHTML(popup));
    m._prio = PRIO(cls) * 1e3 + Math.min(999, Math.log10(1 + area) * 60);
    markers.push(m.addTo(map));
  }
  let dcRaf = 0;
  function declutter() {
    dcRaf = 0; if (!markers.length) return;
    const placed = [], pad = 3, ord = [...markers].sort((a, b) => b._prio - a._prio);
    for (const m of ord) m.getElement().style.visibility = '';
    const boxes = ord.map(m => m.getElement().getBoundingClientRect());
    ord.forEach((m, i) => {
      const r = boxes[i], el = m.getElement();
      if (!r.width) return;
      const hit = placed.some(q => r.left < q.right + pad && r.right > q.left - pad && r.top < q.bottom + pad && r.bottom > q.top - pad);
      if (hit && !m.getPopup()?.isOpen()) el.style.visibility = 'hidden'; else placed.push(r);
    });
  }
  const queueDeclutter = () => { if (!dcRaf) dcRaf = requestAnimationFrame(declutter); };
  map.on('move', queueDeclutter);
  function draw() {
    const e = EP[idx];
    $('#histYear').textContent = label(); $('#histTitle').textContent = e.t; $('#histDesc').textContent = e.d;
    markers.forEach(m => m.remove()); markers = [];
    const ev0 = y => document.dispatchEvent(new CustomEvent('lt-hist', { detail: { on: on && !!data, y } }));
    if (!on || !data) { ev0(null); return; }
    // Lenkija rodoma tik tada, kai ją su Lietuva sieja unija ir bendras valdovas:
    // 1385–1430 (Jogaila; Vytautas – jo vietininkas), 1447–1492 (Kazimieras), nuo 1501 m. (Aleksandras, Žygimantai, ATR)
    const union = y => (y >= 1385 && y < 1430) || (y >= 1447 && y < 1492) || y >= 1501;
    const polishOnly = f => f.properties.lt === 2 || (f.properties.lt === 3 && /Lenkijos lenas/.test(f.properties.n || ''));
    // okupacijos metais (1944–1990) – Lietuvos TSR siena geltonai, 1946–1953 m. – partizanų apygardos (ribos atsektos iš istorinio žemėlapio)
    if ((e.k === 'gelezies' || e.k === 'ix') && !data[e.k]) { loadSen().then(() => { if (on && data[e.k]) draw(); }); }
    const yy = ERAS[era].yearly ? year : e.y, lssr = e.k === 'now' && yy < 1990;
    const feats = lssr ? [...(data.lssr || []), ...(yy >= 1946 && yy <= 1953 ? data._partizanai || [] : [])]
      : (e.k === 'now' ? [] : (data[e.k] || [])).filter(f => e.y >= 1795 || union(e.y) || !polishOnly(f));
    setData('hist', feats.filter(f => f.properties.lt));
    setData('hist-nb', showNb() ? feats.filter(f => !f.properties.lt) : []);
    // okupuoti / atskirti kraštai tarpukariu
    const occ = [];
    if (['1920', '1923'].includes(e.k)) occ.push({ ...data._vilnius_reg[0], properties: { n: 'Lenkijos okupuotas Vilniaus kraštas (pripažintas Lietuvai 1920 m. Maskvos sutartimi)' } });
    if (['1920', '1939b', '1940'].includes(e.k)) occ.push({ ...data._memel[0], properties: { n: e.k === '1920' ? 'Klaipėdos kraštas – Antantės valdomas' : 'Klaipėdos kraštas – Vokietijos užimtas (1939–1945)' } });
    setData('hist-occ', occ);
    // istoriniais metais dabartinės ribos nerodomos visai (siena, apskritys, savivaldybės, seniūnijos) – kad nesimaišytų su to meto sienomis
    const past = e.k !== 'now' || lssr;
    document.body.classList.toggle('hist-past', past);
    if (past) { for (const l of ['valstybe', 'seniunijos', 'savivaldybes', 'apskritys']) for (const s of ['-line', '-dline', '-fill']) if (map.getLayer(l + s)) map.setLayoutProperty(l + s, 'visibility', 'none'); }
    else { if (map.getLayer('valstybe-line')) { map.setPaintProperty('valstybe-line', 'line-dasharray', [1, 0]); map.setPaintProperty('valstybe-line', 'line-opacity', 0.95); map.setPaintProperty('valstybe-line', 'line-width', ['interpolate', ['linear'], ['zoom'], 6, 2.6, 12, 5]); window.themeLines?.(window.currentBase?.()); } window.syncAdminVisibility?.(); }
    // valstybių pavadinimai
    for (const f of feats) {
      if (f.properties.edge || (!f.properties.lt && (!showNb() || turf.area(f) < 4e10))) continue;
      if (f.properties.lt === 8) continue;
      if (f.properties.lt === 9) { addMarker(esc(f.properties.n), f.geometry.coordinates, 'hist-label land'); continue; }
      const n = f.properties.n === 'LDK' ? (e.y < 1251 ? 'Lietuva' : e.y < 1263 ? 'Lietuvos karalystė' : e.y >= 1569 ? 'LDK (Abiejų Tautų Respublikoje)' : 'Lietuvos Didžioji Kunigaikštystė') : f.properties.n === 'Lenkijos Karalystė' ? (e.y < 1320 ? 'Lenkijos kunigaikštystės (susiskaldžiusi Lenkija)' : e.y >= 1569 ? 'Lenkijos Karūna (ATR)' : 'Lenkijos Karalystė') : f.properties.n === 'Poland-Lithuania' && e.y >= 1569 ? 'Abiejų Tautų Respublika' : f.properties.n === 'Poland-Lithuania' && e.y >= 1385 ? 'Lietuva ir Lenkija (unija)' : (NAMES[f.properties.n] || f.properties.n);
      const c = turf.pointOnFeature(f).geometry.coordinates;
      const ar = turf.area(f);
      addMarker(esc(n), c, 'hist-label' + (f.properties.lt === 1 ? ' lt' : f.properties.lt === 2 ? ' pl' : f.properties.lt === 3 ? ' vas' : f.properties.lt === 4 ? ' part ' + f.properties.pw : f.properties.lt === 5 ? ' up' : f.properties.lt >= 6 ? ' tribe' + (f.properties.lt === 7 ? ' nb' : '') : ''), f.properties.d ? `<h4>${esc(n)}</h4><p>${esc(f.properties.d)}</p>` : null, ar);
    }
    for (const f of occ) addMarker(esc(f.properties.n), turf.pointOnFeature(f).geometry.coordinates, 'hist-label occ');
    // vidiniai vienetai
    const uOn = $('#histUnits')?.checked !== false;
    const interwar = ['1918', '1920', '1923', '1939b'].includes(e.k);
    if (uOn && interwar && !tarp) loadTarp().then(() => { if (on) draw(); });
    let unitF = !uOn ? [] : interwar ? (tarp || []).filter(f => f.properties.k === 'a' || f.properties.k === 'v') : (e.y >= 1795 && e.y < 1918) ? (e.y >= 1867 ? data._gub1867 : e.y >= 1843 ? data._gub1843 : data._gub1795) || [] : (data['u_' + e.k] || []);
    if (interwar && unitF.length && e.k !== '1918') {  // 1918–1919 m. (iki Lenkijos okupacijos) rodomi visi, taip pat Vilniaus krašto, vienetai
      // be Lenkijos valdyto Vilniaus krašto (iki 1939 m. spalio) ir Lenkijos valdytų Augustavo, Suvalkų ir Gardino apskr.
      const occ = e.k !== '1939b' ? data._vilnius_reg?.[0] : null;
      const polA = (tarp || []).filter(f => f.properties.k === 'a' && /^(Augustavo|Suvalkų|Gardino)/.test(f.properties.n || ''));
      const out = f => { let c; try { c = turf.pointOnFeature(f); } catch { return false; } return (occ && turf.booleanPointInPolygon(c, occ)) || polA.some(a => turf.booleanPointInPolygon(c, a)); };
      unitF = unitF.filter(f => !(f._out ??= out(f)));
    }
    const gub = unitF.length > 0 && !interwar;
    setData('hist-units', unitF);
    if (interwar) for (const f of (tarp || []).filter(f => uOn && f.properties.k === 'ap' && !unitF.every(u => u.properties.n !== f.properties.n || u.properties.k !== 'a'))) addMarker(esc(f.properties.n + ' apskr.'), f.geometry.coordinates, 'hist-label unit');
    if (gub) for (const f of unitF) addMarker(esc(f.properties.n === 'Užnemunė' ? (e.y < 1807 ? 'Užnemunė (Prūsija)' : e.y < 1815 ? 'Užnemunė (Varšuvos kunigaikštystė)' : 'Užnemunė (Lenkijos Karalystė)') : f.properties.n), turf.pointOnFeature(f).geometry.coordinates, 'hist-label unit', null, turf.area(f));
    const uk = Object.keys(UNITS).map(Number).filter(k => k <= e.y).pop();
    if ($('#histUnits')?.checked !== false && e.y < 1918 && !gub) for (const [n, lon, lat] of UNITS[uk] || []) addMarker(esc(n), [lon, lat], 'hist-label unit');
    // sostinės, pilys, mūšiai, įvykiai
    if (showPoi()) {
      const y = ERAS[era].yearly ? year : null;
      for (const p of pois) {
        const once = p.from === p.to;
        const vis = y != null ? (once ? (p.from <= y && p.from >= y - 2) : (p.from <= y && p.to >= y))
                              : (once ? (p.from >= e.w[0] && p.from < e.w[1]) : (p.from < e.w[1] && p.to >= e.w[0]));
        if (!vis) continue;
        const yrs = once ? `${p.from} m.` : `${p.from}–${p.to >= 2100 ? 'dabar' : p.to} m.`;
        addMarker(POI_ICON[p.t], p.ll, 'hist-poi ' + p.t, `<p class="eyebrow">${POI_NAME[p.t]} · ${yrs}</p><h4>${esc(p.n)}</h4><p>${esc(p.d)}</p><p class="hp-wiki"><a href="https://lt.wikipedia.org/w/index.php?search=${encodeURIComponent(p.w || p.n)}" target="_blank" rel="noopener">Skaityti Vikipedijoje ↗</a></p>`);
      }
    }
    queueDeclutter(); setTimeout(queueDeclutter, 60);
    $('#histPanel').hidden = false; document.body.classList.add('hist-on');
    $('#histEraName').innerHTML = esc(ERAS[era].n) + (e.occ && (!ERAS[era].yearly || year < 1990) ? ' <small>okupacija</small>' : '');
    // šio laikotarpio mūšiai ir įvykiai – sąrašas, paspaudus – parodo vietoje
    const ev = pois.filter(p => (p.t === 'battle' || p.t === 'event') && (ERAS[era].yearly ? (p.from <= year && p.to >= year - 2 && p.from >= year - 2) || (p.from !== p.to && p.from <= year && p.to >= year) : (p.from >= e.w[0] && p.from < e.w[1])));
    $('#histEvents').innerHTML = ev.length ? `<p class="hp-sub">Šiuo laikotarpiu</p>` + ev.map((p, i) => `<button class="hp-ev" data-i="${pois.indexOf(p)}"><span>${POI_ICON[p.t]}</span>${esc(p.n)} <small>${p.from}${p.to !== p.from ? '–' + p.to : ''}</small></button>`).join('') : '';
    $$('#histEvents .hp-ev').forEach(b => b.onclick = () => { const p = pois[+b.dataset.i]; map.flyTo({ center: p.ll, zoom: Math.max(map.getZoom(), 6) }); const m = markers.find(m => m._lngLat.lng === p.ll[0] && m._lngLat.lat === p.ll[1] && m.getPopup()); if (m && !m.getPopup().isOpen()) m.togglePopup(); });
    ev0(yy);  // kiti moduliai (pvz. dvarai) persipiešia pagal metus
  }
  async function toggle(v) {
    on = v; if (on) await ensure();
    for (const l of ['hist-units-case', 'hist-units-line', 'hist-vals-case', 'hist-vals-line', 'hist-case', 'hist-fill', 'hist-line', 'hist-nb-fill', 'hist-nb-case', 'hist-nb-line', 'hist-occ-line', 'hist-occ-fill']) if (map.getLayer(l)) map.setLayoutProperty(l, 'visibility', on ? 'visible' : 'none');
    if (!on) {
      $('#histPanel').hidden = true; document.body.classList.remove('hist-on'); document.body.classList.remove('hist-past');
      if (map.getLayer('valstybe-line')) { map.setPaintProperty('valstybe-line', 'line-dasharray', [1, 0]); map.setPaintProperty('valstybe-line', 'line-opacity', 0.95); map.setPaintProperty('valstybe-line', 'line-width', ['interpolate', ['linear'], ['zoom'], 6, 2.6, 12, 5]); window.themeLines?.(window.currentBase?.()); }
      window.syncAdminVisibility?.();
    }
    draw(); if (v && map.getZoom() < 4) fit();  // tik įjungiant, jei žemėlapis labai nutolintas
  }
  function fit() {
    if (!on) return;
    const k = EP[idx].k;
    if (k === 'gelezies' || k === 'ix') map.easeTo({ zoom: Math.min(map.getZoom(), 4.6), center: [k === 'ix' ? 29 : 26, k === 'ix' ? 55 : 53.5] });
    else if (k.startsWith('g')) map.easeTo({ zoom: Math.min(map.getZoom(), 4.4), center: [27, 52] });
    else if (['1918', '1279', '1300', '1800', '1815', '1831', '1863', '1880', '1900', '1914'].includes(k)) map.easeTo({ zoom: 5.8, center: [24.5, 54.6] });
    else map.easeTo({ zoom: 6.5, center: [23.9, 55.2] });
  }
  const epFor = y => { let i = 0; EP.forEach((e, j) => { if (e.y <= y) i = j; }); return i; };
  function modernInfo(y) {
    if (y < 1990 || !ERAS[era].yearly) return '';
    const t = TERMS.find(([a, b]) => y >= a && y < b), s = SEIMAS.find(([a, b]) => y >= a && y < b);
    const parts = [];
    if (s) parts.push(`<b>Seimas:</b> ${s[2] || `${s[0]}–${s[1]} m. kadencija`}`);
    if (t) parts.push(`<b>Savivaldybių tarybos ir merai:</b> ${t[0]}–${t[1]} m. kadencija${t[0] >= 2015 ? ' (merai renkami tiesiogiai)' : ' (merus rinko tarybos)'}`);
    parts.push(y >= 1996 ? 'Paspausk savivaldybę – to meto gyventojų skaičius' + (y >= 2019 ? ', meras ir tarybos sudėtis.' : ' (merai ir tarybos iki 2019 m. – ruošiama).') : 'Savivaldybių duomenys – nuo 1996 m.');
    return parts.map(p => `<p class="hint">${p}</p>`).join('');
  }
  const sl = $('#histSlider');
  function renderEra() {
    const e = ERAS[era];
    if (!$('#histEras button')) {
      $('#histEras').innerHTML = ERAS.map((x, i) => `<button type="button" data-i="${i}">${x.n}<small>${x.fl || x.from}–${x.to === 2026 ? 'dabar' : x.to}</small></button>`).join('');
      $$('#histEras button').forEach(b => b.onclick = ev => { ev.stopPropagation(); era = +b.dataset.i; const x = ERAS[era]; year = x.yearly ? (x.to === 2026 ? 2026 : x.from + 1) : EP[x.keys[0]].y; renderEra(); go(true);
        $$('.menu-item.open').forEach(it => { it.classList.remove('open'); it.querySelector('.menu-btn').setAttribute('aria-expanded', 'false'); }); });
    }
    $$('#histEras button').forEach(b => b.classList.toggle('on', +b.dataset.i === era));
    if (e.yearly) { sl.min = e.from; sl.max = e.to; sl.value = year; $('#histTicks').innerHTML = [e.from, Math.round((e.from + e.to) / 2), e.to].map(v => `<span>${v}</span>`).join(''); }
    else { sl.min = 0; sl.max = e.keys.length - 1; const k = e.keys.indexOf(epFor(year)); sl.value = k < 0 ? 0 : k; const ks = e.keys; $('#histTicks').innerHTML = [ks[0], ks[Math.floor(ks.length / 2)], ks[ks.length - 1]].map(k => `<span>${EP[k].y < 0 ? -EP[k].y + ' pr. Kr.' : EP[k].y}</span>`).join(''); }
  }
  // laikotarpio pabaigoje / pradžioje – mygtukas pereiti į kitą / ankstesnį laikotarpį
  function eraJump() {
    let b = $('#histEraJump');
    if (!b) { b = document.createElement('div'); b.id = 'histEraJump'; b.className = 'hist-jump'; $('#histTicks').after(b);
      b.addEventListener('click', ev => { const t = ev.target.closest('button[data-era]'); if (!t) return; ev.stopPropagation();
        era = +t.dataset.era; const x = ERAS[era]; const toEnd = t.dataset.end === '1';
        year = x.yearly ? (toEnd ? x.to - 1 : x.from) : EP[x.keys[toEnd ? x.keys.length - 1 : 0]].y; renderEra(); go(true); }); }
    const e = ERAS[era], v = +sl.value, atEnd = v >= +sl.max, atStart = v <= +sl.min;
    const next = ERAS[era + 1], prev = ERAS[era - 1];
    b.innerHTML = (atStart && prev ? `<button type="button" data-era="${era - 1}" data-end="1">← ${esc(prev.n)}</button>` : '<span></span>') +
      (atEnd && next ? `<button type="button" data-era="${era + 1}" class="next">${esc(next.n)} →</button>` : '');
    b.hidden = !((atEnd && next) || (atStart && prev));
  }
  function go(refit) {
    eraJump();
    const prev = EP[idx].k; idx = epFor(year);
    if (!on) { $('#lyr-hist').checked = true; toggle(true); } else { draw(); }  // vaizdas nebejudinamas savaime (erzino žiūrint iš arti)
    const nextY = ERAS[era].yearly ? null : Math.min(ERAS[era].to, ...EP.filter(x => x.y > EP[idx].y).map(x => x.y));
    $('#histModern').innerHTML = (ERAS[era].yearly ? rulersHtml(year) : rulersHtml(EP[idx].y, nextY)) + modernInfo(year);
  }
  const step = d => { const e = ERAS[era]; sl.value = Math.max(+sl.min, Math.min(+sl.max, +sl.value + d)); sl.oninput(); };
  $('#histPrev').onclick = () => step(-1); $('#histNext').onclick = () => step(1);
  $('#histClose').onclick = () => { $('#lyr-hist').checked = false; toggle(false); };
  sl.oninput = () => { const e = ERAS[era]; year = e.yearly ? +sl.value : EP[e.keys[+sl.value]].y; go(); };
  $('#lyr-hist').onchange = e => toggle(e.target.checked);
  for (const id of ['#histNb', '#histPoi', '#histUnits', '#histDvar', '#histGim']) if ($(id)) $(id).onchange = () => draw();
  renderEra(); eraJump(); draw(); $('#histModern').innerHTML = rulersHtml(year) + modernInfo(year);
  return { toggle, active: () => on, redraw: () => on && draw(), year: () => ERAS[era].yearly ? year : null };
};
