// Meniu „Apie“: apie projektą, kas naujo, šaltiniai ir licencijos, atsakomybė, privatumas, pranešti apie klaidą, paremti.
(() => {
  const REPO = 'https://github.com/LaimisZebelys/lt-zemelapis';
  const SITE_ROOT = location.pathname.startsWith('/bandymas') ? '/bandymas/' : '/';
  // el. paštas „Pranešti apie klaidą“ laiškui; sudedamas iš dalių, kad robotai nesurinktų jo iš puslapio kodo
  const CONTACT_EMAIL = ['lt.zemelapis', 'gmail.com'].join('@');
  const DONATE_URL = '';      // aukų nuoroda (Contribee, Buy Me a Coffee ir pan.) – kai bus sukurta paskyra
  const NEWS = [
    ['2027-01-02', 'Telefone (stačiai) kortelė, istorija, legenda, braižymas ir rodiklių sąrašas nebeužkloja vienas kito: jie sudėti į vieną apatinį lapą su skirtukais – tarp jų keiti braukdamas pirštu į šonus, rodyklėmis arba paspaudęs skirtuką; uždarius kortelę grįžtama į ankstesnį langą.'],
    ['2027-01-02', 'Istoriniame režime – varnelės „Dvarai“ ir „Giminių valdos“: einant per laikotarpius dvarai ir valdos atsiranda ir išnyksta pagal savo gyvavimo metus (dvarų datos ir savininkai – iš Wikidata; rodomi tik dvarai su žinoma data; jei pabaiga nežinoma – iki 1940 m. nacionalizacijos).'],
    ['2027-01-02', 'Istorijoje nauja grupė „Dvarai ir giminės“: 612 dvarų ir dvarviečių (po vieną tašką kiekvienam dvarui, paspaudus – registro duomenys, Vikipedijos aprašas su savininkais ir giminėmis) ir 44 didžiųjų giminių bei valstybės valdos visoje LDK (Radvilos, Sapiegos, Olelkaičiai, Tiškevičiai, Zubovai, Oginskiai, Komarai, Vasilčikovai, Burbos, Chodkevičiai, Ropai, Karpiai, Pacai, Šiaulių ir Alytaus ekonomijos ir kt.) su istorija. Gyvenimo sluoksniuose, muziejuose ir turizmo objektuose priartinus rodomos ikonėlės.'],
    ['2027-01-02', 'Istorijoje – kraštovaizdžio etnokultūrinės zonos: Mažoji Lietuva, Žemaitija, Aukštaitija, Dzūkija, Suvalkija ir 20 jų pozonių (kokie kaimai, sodybos ir žemdirbystė kur susiklostė), taip pat aukštaitėjimo arealai. Ribos perbraižytos iš Etninės kultūros globos tarybos žemėlapio, apytikslės.'],
    ['2027-01-01', 'Statistikoje nauja grupė „Tautybė, kalba ir tikėjimas“: lietuvių, lenkų, rusų, baltarusių, ukrainiečių dalis (2021 m., lenkų ir rusų – ir 2001, 2011 m.), gimtoji kalba, anglų ir rusų kalbos mokėjimas, Romos katalikai, stačiatikiai ir netikintys (2001–2021 m.). Legendoje saugomų teritorijų, Natura 2000, gamtos paveldo, potvynių ir eismo įvykių rūšis galima rodyti ar slėpti atskiromis varnelėmis.'],
    ['2027-01-01', 'Telefone sudedant teritorijas vėl matomas sudedamų dalių sąrašas ir mygtukai „Išsaugoti kaip brėžinį“ bei „Išvalyti“; kiti įrankiai tuo metu paslepiami, kad liktų daugiau žemėlapio.'],
    ['2027-01-01', 'Savivaldybės kortelėje biudžeto skiltis „Kam išleidžiama“ iš pradžių suskleista – išskleidžiama paspaudus.'],
    ['2026-12-31', 'Telefone: kompaktiškesni meniu, o aerofoto metų juosta ir palyginimas „užuolaida“ priglausti apačioje (gulsčiai – dviejų eilučių juosta).'],
    ['2026-12-31', 'Keliai ir gatvės matomi ir iš toli: atitolinus – magistralės, artinant prisideda krašto, rajoniniai, vietiniai keliai ir galiausiai gatvės bei takai. Telefone laisva ranka piešiama pirštu – žemėlapis nejuda (stumdyti dviem pirštais).'],
    ['2026-12-31', 'Paveikslėlis dalinimuisi: pasirenkamas užrašų dydis, o žemėlapis paruošiamas kaip dideliame ekrane – telefone padarytas paveikslėlis toks pat raiškus ir tvarkingas. Telefone sutvarkyti legendos mygtukai.'],
    ['2026-12-31', 'Statistika: užrašai ant žemėlapio (pavadinimai ir (ar) reikšmės kiekvienoje teritorijoje) ir „Paveikslėlis dalinimuisi“ – gražus PNG socialiniams tinklams: keli formatai (1:1, 1,91:1, 4:5, 9:16), švarus arba žemėlapio stilius, 3D stulpeliai su šviesos kryptimi, antraštė, legenda ir šaltinis.'],
    ['2026-12-31', 'Gyvenamųjų ir kadastro vietovių kortelės: paspaudus vietovę – visa jos riba, plotas, gyventojai ir tankis (pagal 2021 m. surašymo 1 km gardelę), seniūnija ir savivaldybė, Vikipedijos aprašas su nuotrauka. Vietovę galima sudėti su kitomis teritorijomis, išsaugoti kaip brėžinį (keisti formą) ir gauti teritorijos apžvalgą ar gamtos ir žemės paketą.'],
    ['2026-12-31', 'Statistikoje – gyventojų skaičius pagal seniūnijas (2021 m. surašymas). 3D režime ribos slepiamos, stulpelių aukštį galima keisti slankikliu, o neigiamos reikšmės ir pokyčiai rodomi kaip duobės.'],
    ['2026-12-31', 'Istorija: „Baltų gentys“ laikotarpis prailgintas į senovę – du nauji žemėlapiai: baltų archeologinės kultūros geležies amžiuje (VI–III a. pr. Kr., pagal M. Gimbutienę) ir baltai su kaimynais IX–X a. (pagal Ju. Koriakovą), su goliadais prie Maskvos, slavų ir finų gentimis.'],
    ['2026-12-31', 'Statistika: du nauji būdai žiūrėti. „Palyginti su laikotarpiu“ – pasirinkus antrus metus žemėlapis rodo pokytį tarp jų (skirtumą arba procentais; mėlyna – didėjo, raudona – mažėjo). Mygtukas „3D“ legendoje – teritorijos iškyla stulpeliais pagal reikšmę.'],
    ['2026-12-30', 'Paketai patogesni: paketus galima atsisiųsti iškart nubraižius plotą; dideliems plotams (virš 100 ha) siūloma teritorijos apžvalga vietoj projektuotojo paketo; „Ką ir kur galima statyti“ – planų kodai iššifruoti ir paaiškinti paprastai; schemose – neryškus ortofoto fonas; paspaudus priartintą žemėlapį be sklypo – pasiūlymas nubraižyti savo teritoriją.'],
    ['2026-12-30', 'Savivaldybės kortelėje po meru – „Daugiau apie vadovybę“: vicemerai, administracijos direktorius ir pavaduotojai su partija, kurios sąraše jie kandidatavo 2023 m., ir valdančiosios daugumos įvertis.'],
    ['2026-12-30', 'Meniu valdymas suvienodintas: visi sluoksniai, taip pat įstaigų ir paveldo kategorijos, įjungiami varnelėmis. Legendoje atsirado mygtukas „Išjungti viską“ – vienu paspaudimu išjungia visus įjungtus sluoksnius.'],
    ['2026-12-30', 'Projektuotojo pakete – keturi nauji skyriai: melioracija (melioruota žemė, drenažo rinktuvai ir sausintuvai, grioviai su schema), miškai (miško žemė pagal miškų kadastrą, vyraujantys medžiai, amžius, miškų grupė, kertinės buveinės), orientacinė žemės vertė pagal Registrų centro verčių zoną ir išsamesni esami pastatai – kiekvieno paskirtis registre, užstatytas plotas ir dabartinis užstatymo tankis.'],
    ['2026-12-29', 'Telefone pataisyta: pasukus ekraną ir atsukus atgal žemėlapis likdavo paslinktas – dingdavo pagrindo mygtukas, o paspaudimai pataikydavo ne ten. Dabar puslapis nebegali pasislinkti, o pasukus žemėlapio dydis perskaičiuojamas.'],
    ['2026-12-29', 'Sklypo kortelėje – nauja eilutė „Pastatai sklype“: kokie pastatai jame įregistruoti (pvz. vieno buto gyvenamasis namas, garažas). Kai sklypo paskirtis tik „Kitos paskirties žemė“, taip matyti, kas jame iš tikrųjų stovi. Saulės spinduliuotės žemėlapis – smulkesnė gradacija (kas 2 kWh/m²) ir ryškesnė spalvų skalė.'],
    ['2026-12-29', 'Dalijantis nuoroda dabar išsaugo ir ortofoto pagal metus būseną: pasirinktus metus, palyginimą „užuolaida“ ir skirtuko vietą – gavėjas mato lygiai tą patį vaizdą.'],
    ['2026-12-29', 'Topografinio pagrindo legendoje nebėra ryškumo slankiklio – tai pagrindas, ne sluoksnis.'],
    ['2026-12-29', 'Pagrindo žemėlapio mygtukas perkeltas į viršutinį kairį žemėlapio kampą ir rodo dabartinio pagrindo pavadinimą. Ortofoto pagal metus: palyginimo pusės juda sklandžiai (be drebėjimo), istorinės nuotraukos visada virš pagrindo (net su Topografiniu). Topografinio pagrindo legendoje nebėra „×“.'],
    ['2026-12-29', 'Nauja: Istorija → „Ortofoto pagal metus“ – visos Nacionalinės žemės tarnybos aerofotonuotraukų epochos nuo 1944 iki 2024–2026 m. (9 laikotarpiai) su laiko juosta ir palyginimu „užuolaida“: kairėje vieni metai, dešinėje kiti, skirtuką galima tempti. Kompiuteryje laikotarpį galima keisti ir Alt + ← / →.'],
    ['2026-12-29', 'Savivaldybės ar seniūnijos pavadinimas prie pelės nebelydi priartinus ir tempiant žemėlapį – rodomas tik iš toli arba kai įjungtas statistikos rodiklis.'],
    ['2026-12-29', 'Kompiuteryje pataisyta: atsisiuntimų programos (pvz. Internet Download Manager) ir kai kurie naršyklių plėtiniai „gaudydavo“ fone kraunamus žemėlapio duomenis (.gz) ir siūlydavo juos atsisiųsti. Dabar duomenys pateikiami kaip įprasti svetainės duomenys; jei tarpinis serveris ar VPN juos išpakuoja – svetainė tai atpažįsta ir vis tiek veikia.'],
    ['2026-12-29', 'Telefone pataisyta: palietus sklypą ar vietą, naršyklės „šešėlinis paspaudimas“ kartais pataikydavo į ką tik atsidariusios kortelės mygtuką (pvz. DXF) ir be noro pradėdavo atsisiuntimą. Dabar pirmą akimirką po atsidarymo kortelės mygtukai nereaguoja.'],
    ['2026-12-29', 'Projektuotojo paketo ataskaitoje (skyrius „Ką ir kur galima statyti“) dabar įvertinamos ir pakrantės apsaugos juostos bei vandens telkinių apsaugos zonos – su plotu sklype, schema ir apribojimais. Pakrantės juosta mažina laisvą statyboms plotą, apsaugos zona – tik riboja veiklą. Ačiū už pastebėjimą!'],
    ['2026-12-29', 'Vietos informacijoje rodoma, kada toje vietoje darytos Lietuvos ortofoto nuotraukos (pvz. „2025-06-15, aerofotografuota“) – taip aišku, kodėl naujausi statiniai dar gali nesimatyti.'],
    ['2026-12-28', 'Paskirtys patikrintos su Registrų centro klasifikatoriumi: sklypų paskirčių kodai sutampa; pataisyta, kad valstybinio vandenų fondo ir laisvos valstybinės žemės fondo sklypai nebebūtų priskiriami „Vandens ūkio“ ar „Kitos paskirties“ grupei. Pastato kortelėje paskirtis dabar aiškiai pažymėta kaip registruota NT registre.'],
    ['2026-12-28', 'Pataisyta: darželių, mokyklų ir kitų švietimo įstaigų sluoksniuose buvo rodomos ir jau uždarytos ar reorganizuotos įstaigos (~4 200, kai kurios – nuo 2001 m.). Dabar rodomos veikiančios pagal Švietimo ir mokslo institucijų registrą. Mokyklų ikimokyklinio ugdymo skyriai, 2024–2025 m. išregistruoti kaip atskiri padaliniai (dažnai ugdymas tęsiamas mokykloje), paliekami su pastaba, jei šalia nėra kito darželio.'],
    ['2026-12-28', 'Pritaikyta įvairiems įrenginiams: pasuktame telefone siauresnė viršutinė juosta ir telpa visas meniu, kortelės ir istorijos juosta – šone, šaltinių eilutė suskleista; valdikliai neužlenda po ekrano įpjova; meniu aukštis prisitaiko prie naršyklės juostų; lietimo ekranuose didesni paspaudimo plotai.'],
    ['2026-12-28', 'Meniu sutvarkytas: 10 skilčių vietoj 13. „Sklypai“ – pirmi (su kadastru ir administracinėmis ribomis), keliai perkelti į „Keliai ir tinklai“, kultūros paveldas – į „Istoriją“, muziejai, kempingai ir maudyklos – į „Gyvenimą“, valstybės paslaugų nuorodos – į „Apie“. Pagrindo žemėlapis keičiamas mygtuku žemėlapio kampe (po priartinimo mygtukais).'],
    ['2026-12-28', 'Istorija: naujai nubraižytos baltų genčių ribos (XI–XII a.) – lygios, pagal lietuviškų istorijos atlasų schemą, su mišriai gyvenamais plotais (šviesiau) ir genčių žemių pavadinimais (Deltuva, Upytė, Nalšia, Karšuva, Semba, Sūduva ir kt.). Kaimyninių valstybių sienos istoriniame režime neberodomos.'],
    ['2026-12-28', 'Ištaisyta: priartinus neberodė žemės ūkio naudmenų, kraštovaizdžio elementų, durpžemių, dirvožemių ir erozijos sluoksnių, taip pat teritorijų planų sprendinių.'],
    ['2026-12-28', 'Kempingai, poilsiavietės ir OSM tinklų papildymai veikia ir tada, kai pagrindinis OpenStreetMap (Overpass) serveris neveikia – naudojami atsarginiai.'],
    ['2026-12-28', '3D valdymas kaip Google Earth: sukant (du kartus spustelėjus ir laikant arba dešiniuoju mygtuku) žemė sukasi kartu su pele, abu būdai – ta pačia kryptimi. 3D reljefe kamera nebenusileidžia po žeme, todėl artinant prie kalvų vaizdas nebešokinėja.'],
    ['2026-12-28', 'Bandymas: realistinis Kauno senamiesčio 3D – stogai, reljefas ir medžiai iš LiDAR matavimų, ortofoto spalvos, upės, dangus ir saulė. Nuoroda – meniu „Reljefas“ → „LiDAR Kaunas“.'],
    ['2026-12-27', 'Telefone sluoksnių paaiškinimai meniu užima visą eilutės plotį – nebelieka tuščios dešinės pusės.'],
    ['2026-12-27', 'Gamtos meniu: „Klimatas“ pakeltas aukščiau – iškart po „Triukšmas ir oro tarša“, virš upių ir ežerų.'],
    ['2026-12-27', 'Klimato skiltyje pašalintas ir paskutinis nuskenuotas atlaso lapas (klimatinis rajonavimas) – liko tik nauji vektoriniai žemėlapiai.'],
    ['2026-12-27', 'Nauji klimato žemėlapiai: temperatūra (metų, sausio, liepos), krituliai, saulės spinduliuotė, vėjas, aktyviųjų temperatūrų suma ir vegetacijos trukmė. Vektoriniai – ryškūs bet kokiu masteliu, su izolinijomis; paspaudus rodoma vietos reikšmė. Duomenys – WorldClim 2.1 (1970–2000 m.). Nuskenuoti atlaso lapai pakeisti.'],
    ['2026-12-27', 'Herbai kraunami iš mūsų serverio – greitai, patikimai ir be balto fono. Ištaisyta klaida, dėl kurios herbas kartais neatsirasdavo.'],
    ['2026-12-27', 'Amžiaus piramidėje kompiuteriu galima nuspausti ir tempti per kelias eilutes – rodoma visos pasirinktos amžiaus grupės dalis (pvz. 20–64 m.).'],
    ['2026-12-27', 'Miškų kadastre legendoje galima pasirinkti kvartalus, sklypus ar abu. Miškų grupės perpieštos: nebeuždengia visų miškų šviesiu lapu – spalvomis rodomi tik saugomi miškai, ūkiniai – tik riba.'],
    ['2026-12-27', 'Meniu: ilgi sluoksnių pavadinimai lūžta šalia varnelės, nebelieka tuščių plotų.'],
    ['2026-12-27', 'Gamtos meniu paprastesnis: oro kokybė dabar – skiltyje „Triukšmas ir oro tarša“, kempingai, takai ir maudyklos – naujame poskyryje „Poilsis“, potvynių grėsmė – prie „Upės, ežerai ir pakrantės“.'],
    ['2026-12-27', 'Plyni kirtimai iš palydovų matomi ir iš toli: spalva pagal kirtimo laikotarpį, ryškūs kraštai. Savivaldybių herbai rodomi be balto fono.'],
    ['2026-12-27', 'Amžiaus piramidėse parašytos visos amžiaus grupės, o užvedus pelę (telefone – paspaudus) ant eilutės rodoma grupė ir vyrų bei moterų dalis.'],
    ['2026-12-27', 'Duomenys atnaujinami automatiškai: statistika, ribos, gatvės, saugomos teritorijos ir tinklai – kas mėnesį, sklypai – kas ketvirtį, valdžios pokyčiai tikrinami kas savaitę, o išorinių sluoksnių veikimas – kasdien. Skiltyje „Duomenų šviežumas“ matyti, kada kas atnaujinta. Seni miestų planai nebesislenka artinant.'],
    ['2026-12-26', 'Nauja meniu tvarka: Ribos prieš Reljefą; naujas skyrius „Kultūra“ (lankytinos vietos, kultūros paveldas, Holokausto atmintis, etnografiniai regionai); „Istorija“ – sienos, laiko juosta, seni žemėlapiai ir istoriniai administraciniai vienetai; „Ruošiama“ perkelta į „Apie“.'],
    ['2026-12-26', 'Miestų ir miestelių planai XVIII–XIX a. vėl rodomi (perprojektuojami iš LKS-94 plytelių), iš toli matyti rėmeliai, kur jų yra; 1944 m. aerofotonuotraukos – nuo mažesnio mastelio. Muziejai, piliakalniai, religinis paveldas ir Holokausto vietos – vektoriniai taškai su aprašymu ir nuorodomis. Paveldo objektų ilgi pavadinimai sutrumpinti, kortelėje – nuoroda į registrą ir Vikipediją.'],
    ['2026-12-26', 'Tarpukario apskritys ir valsčiai – tikri vektoriniai kontūrai (spalvinimas pasirinktinai) ir istorijos režime 1918–1940 m. kaip vidiniai vienetai; istorijos režime ir įjungus tarpukario ribas dabartinės ribos paslepiamos.'],
    ['2026-12-26', 'Rinkimai 2009–2015: 2015 m. tarybos ir pirmieji tiesioginiai merai (su II turu), 2011 m. tarybos, 2014 ir 2009 m. Prezidento, 2014 ir 2009 m. Europos Parlamento rinkimai – rinkimų režime savivaldybių lygiu ir istorijos režimo savivaldybės kortelėje (VRK archyvas).'],
    ['2026-12-26', 'Istorija: naujas laikotarpis „Baltų gentys“ (98–1236 m.) – aisčiai, pirmasis Lietuvos paminėjimas 1009 m., 1219 m. sutartis; lietuvių, žemaičių, kuršių, žiemgalių, sėlių, latgalių, skalvių, nadruvių, prūsų ir jotvingių žemės (apytiksliai). Valdžia: dabartinė valdančioji dauguma ir Seimo frakcijos, 2027 m. valstybės biudžetas pagal ministerijų sritis ir pokytis nuo 2026 m.'],
    ['2026-12-26', 'Gamta: upės, ežerai ir tvenkiniai (UETK), pakrantės apsaugos juostos ir vandens apsaugos zonos (ir 2D plane), miškų kadastras ir palydovais nustatyti plyni kirtimai, medžioklės plotų vienetai, klimato žemėlapiai, oro kokybė ir orai dabar, kempingai ir pažintiniai takai. Tinklai: melioracija – melioruota žemė, drenažas ir grioviai. Istorija: etnografiniai regionai, tarpukario apskritys ir valsčiai, muziejai, piliakalniai, religinis paveldas, Holokausto vietos, 1944 m. aerofotonuotraukos, XVIII–XIX a. miestų planai ir sovietinis topografinis žemėlapis.'],
    ['2026-12-26', 'Savivaldybės, apskrities, seniūnijos ir valstybės kortelėje – „Daugiau demografijos“: amžiaus piramidė, mediana, vaikų ir senjorų dalys. Klimato žemėlapiai ir etnografiniai regionai apkarpyti Lietuvos kontūru (be balto fono), neįkeltos plytelės bandomos dar kartą; ryškesnės legendos; tarpukario apskritys – skirtingomis spalvomis; Lietuvos ortofoto toli atitolinus ir už sienos papildomas palydoviniu vaizdu; be 3D reljefo tiltai rodomi kaip plokštės ant žemės.'],
    ['2026-12-26', 'Teritorijos apžvalgoje (savivaldybei ir apskričiai) – amžiaus piramidė su 2016 m. ir Lietuvos palyginimu, amžiaus mediana, vaikų ir senjorų dalys. Tiltų atramos – ten, kur jos matyti LiDAR taškuose po deniu, sudėtos pagal tikrą vietą ir storį.'],
    ['2026-12-26', 'Tiltai: denio profilis dabar išlygintas išilgai tilto ir derinamas prie rodomo reljefo – nebėra laiptelių ir išsišokusių plokščių; kontūrai be dantukų; aukštiems tiltams pridėtos atramos (apytiksliai kas 30 m).'],
    ['2026-12-26', 'Tiltai: LiDAR tiltai Kaune dabar suskaidyti į ~5 m juostas su tikru denio aukščiu – denis eina nuo vieno kranto iki kito, o ne viena plokštuma ore. 3D modelio eksporte tiltų keliai ir geležinkeliai nebeseka slėnio dugno, o tiesiasi tarp krantų.'],
    ['2026-12-25', 'Sudėtų sklypų „Užpildyti tarpus“ dabar užpildo ir įlankas – nepažymėtus sklypus ar kiemus, į kuriuos veda siauras tarpas (pvz. privažiavimas). Paieška vėl veikia naršyklėse su reklamų blokatoriumi.'],
    ['2026-12-25', 'Nauja: žemės vertė pagal verčių zonas (Ribos → Nekilnojamojo turto kadastras). Visos 1 558 Registrų centro masinio vertinimo zonos su vidutine aro kaina; paspaudus zoną – gyvenamosios, komercinės, pramonės, sodų ir žemės ūkio žemės vertės. Visose 60 savivaldybių – zonų numeriai ir orientacinė aro kaina pagal Registrų centro modelį.'],
    ['2026-12-25', 'Sklypo kortelėje – nuoroda į Registrų centro vidutinės rinkos vertės paiešką (sklypo unikalus Nr. nukopijuojamas automatiškai).'],
    ['2026-12-25', 'Telefone: legendos, kortelės ir meniu nebegalima ištempti po viršutine juosta – rankenėlė ir mygtukai visada lieka matomi (jei buvo ištempta per daug, aukštis pataisomas savaime).'],
    ['2026-12-25', 'Partizanų apygardos (1946–1953) perbraižytos pagal Lietuvos gyventojų genocido ir rezistencijos tyrimo centro žemėlapį: patikslintos ribos, Klaipėdos kraštas ir pajūris – Žemaičių ir Kęstučio apygardose.'],
    ['2026-12-25', 'Naujas pagrindas „LT ortofoto“ – Nacionalinės žemės tarnybos aerofotonuotraukos (ORT10LT, ~0,25 m raiška), ryškesnės ir naujesnės nei pasaulinės. Jos naudojamos ir paketų ataskaitų schemose.'],
    ['2026-12-25', '2D lapuose – naujas „Topo planas (LiDAR)“: aukščių žymos, horizontalės, medžiai ir pastatai su aukščiais, šlaitai. Orientacinis, tik LiDAR aprėptyje (kol kas Kaunas).'],
    ['2026-12-25', 'Projektuotojo paketo puslapis su laukiančiųjų sąrašu (lt-zemelapis.lt/paketas/). Patikslinti šaltiniai: žemėlapio apačioje rodomas kiekvieno įjungto sluoksnio šaltinis, „Apie → Šaltiniai“ – su nuorodomis, ataskaitose ir ZIP – pilnas sąrašas.'],
    ['2026-12-25', 'Atskiri skyrių adresai: /istorija/, /rinkimai/, /3d/, /sklypai/, /gamta/, /statistika/ – atidarius iškart įjungiama ta sritis, su trumpu aprašu. Jais patogu dalintis, juos randa ir paieškos sistemos.'],
    ['2026-12-25', 'Pataisyta: „Yra nauja versija → Atnaujinti“ dabar tikrai parsiunčia naują versiją (anksčiau serverio talpykla kartais grąžindavo senąją ir juosta iššokdavo vėl).'],
    ['2026-12-25', 'Telefone: paruošti failai (ZIP, DXF, IFC, PDF lapai) nebedingsta „Atsisiuntimuose“ – iššoka langelis „Siųsti sau“ (paštas, Drive, iCloud, Messenger…). Paketo lange – mygtukas „Tęsti kompiuteryje“: nusiunti sau nuorodą, kuri kompiuteryje atidaro tą patį sklypą ar plotą su mygtuku paketui atidaryti.'],
    ['2026-12-24', 'Gamtos meniu: „Triukšmas ir oro tarša“ perkelta prie kitų temų (šalia „Saugomos teritorijos“ ir „Vanduo ir pavojai“), o ilgas paaiškinimas paslėptas po „Kur yra triukšmo duomenys?“.'],
    ['2026-12-24', 'Paieška: galima ieškoti pagal adresą arba kadastro numerį (pvz. 1901/0123:456). Radus atidaroma to sklypo kortelė su paskirtimi, 3D, brėžiniais ir paketais – nebereikia papildomai spausti sklypo.'],
    ['2026-12-24', '2D brėžiniai – gatavi lapai A4, A3, A2 ar A1: situacijos, apribojimų, reglamentų ir reljefo planai, kiekvienas su savo legenda, rėmeliu ir spaudu, DXF (AutoCAD) ir PDF (spausdinti tiksliu masteliu). Užrašai nebeužlenda vienas ant kito, turinys apkarpomas pagal lapą, mastelis parenkamas pagal sklypą.'],
    ['2026-12-24', 'Greitesnis atidarymas: programos kodas kraunamas nestabdant puslapio, 3D/DXF eksporto ir 2D plano moduliai – tik kai jų prireikia. Antrą kartą svetainė ir programėlė atsidaro iš įrenginio talpyklos (veikia ir be ryšio, išskyrus žemėlapio duomenis).'],
    ['2026-12-24', 'Projektuotojo paketas: prieš atidarant pasiūloma nusibraižyti savus vidinius pjūvius tiesiai žemėlapyje (galima praleisti). Pjūviai patenka į ataskaitą, į pjūvių DXF ir į 2D planą (pjūvių linijos su žymėmis A–A′, C–C′…), taigi ir į ZIP.'],
    ['2026-12-24', 'Paketas: skyriuje „Ką ir kur galima statyti“ – schema ant ortofoto, kur kokia plano zona, ir trumpa išvada tekstu (zona, aukštis, tankis, intensyvumas, kas leidžiama); visi planų įrašai su nuorodomis – suskleisti. Saulės žemėlapiai – ant ortofoto su aplinka. Brėžinį galima ištrinti tiesiog jį paspaudus.'],
    ['2026-12-24', 'Sudedant teritorijas mygtukai „Užpildyti tarpus“ ir „Tik skyles“ yra iškart, dar prieš išsaugant – išsaugotą plotą galima iškart keisti tempiant kampus.'],
    ['2026-12-24', 'Telefone brėžinių skydelis ir „Dalintis“ atsiveria apačioje per visą plotį (aukštį galima keisti tempiant rankenėlę). Sudėtų teritorijų plotą dabar galima keisti tempiant kampų taškus (anksčiau per tikslios koordinatės neleisdavo).'],
    ['2026-12-24', '2D planas (DXF) papildytas: planų funkcinės zonos ir reglamentai iš TPDR (pirmiausia detalusis planas), potvynių zonos, saugomos teritorijos, Natura 2000, kultūros paveldo objektai su KVR kodais ir pastatų numeriai – kiekvienas atskirame sluoksnyje.'],
    ['2026-12-24', 'Partizanų apygardos (1946–1953) perdarytos: vietoje trijų apytikslių sričių – 10 apygardų (Žemaičių, Kęstučio, Prisikėlimo, Algimanto, Dariaus ir Girėno, Vyčio, Vytauto, Didžiosios Kovos, Tauro, Dainavos) su ribomis, atsektomis iš istorinio apygardų žemėlapio, o ne iš dabartinių savivaldybių. Klaipėda, pajūris ir Kuršių nerija – be apygardos.'],
    ['2026-12-24', 'Istorijos režimas: iš toli persidengiantys pavadinimai ir ženklai paslepiami (lieka svarbiausi), priartinus atsiranda. Prie kiekvieno laikotarpio – visi valdovai iki kito laikotarpio (anksčiau dalis praleista, pvz. Augustas III), pažymėti tarpuvaldžiai; pridėtas Daumantas (1282–1285) ir A. Brazauskas kaip laikinai einantis Prezidento pareigas (1992–1993).'],
    ['2026-12-24', 'Telefone meniu ir legendos aukštį lengviau keisti: rankenėlė didesnė (patogu pagauti pirštu), tempiant paryškinama; dukart bakstelėjus – per visą ekraną.'],
    ['2026-12-24', 'Paketai telefone: viršuje mygtukas „← Grįžti į žemėlapį“ (programėlėje anksčiau nebuvo kaip išeiti), lentelės ir grafikai nebeišlenda už ekrano – plačios lentelės slenkamos į šoną.'],
    ['2026-12-24', 'Įdiegtoje programėlėje (iPhone, iOS 26) viršutinė juosta nebeužsilieja (reikia programėlę pridėti prie pradžios ekrano iš naujo); telefone juosta šiek tiek aukštesnė.'],
    ['2026-12-24', 'Žemėlapį galima įdiegti kaip programėlę: „Dalintis“ → „Įdiegti“ (Android ir kompiuteryje – vienu paspaudimu, iPhone – trumpa instrukcija). Telefone, apsilankius kelis kartus, kartą pasiūloma apačioje.'],
    ['2026-12-23', 'Naujas 2D situacijos planas AutoCAD (DXF): visi sluoksniai atskirai (sklypo riba, kampų koordinatės ir kraštinių ilgiai, kaimyniniai sklypai, pastatai su aukščiais, gatvės ir pavadinimai, horizontalės, apsaugos zonos, tinklai, LiDAR medžiai, nuolydžio zonos, triukšmas, galima statybos zona), A3 rėmelis su spaudu, LKS-94 koordinačių tinklu, šiaurės rodykle, mastelio juosta ir legenda.'],
    ['2026-12-23', 'Pjūviai: be automatinių A–A ir B–B galima nusibraižyti iki 8 savų pjūvių tiesiai plane; pjūviai kerta pastatus, atsisiunčiami DXF 1:1. ZIP rinkinyje galima pasirinkti, kokius formatus įtraukti.'],
    ['2026-12-23', 'Brėžiniai: paketai, 2D planas ir 3D failai dabar – paspaudus užbaigtą figūrą žemėlapyje. Sudėtoms teritorijoms (pvz. sklypams, tarp kurių valstybinė žemė) – mygtukas „Užpildyti tarpus“: tarpai ir skylės užpildomi tiesiomis kraštinėmis, po to formą galima keisti tempiant taškus.'],
    ['2026-12-23', 'Rinkimų procentai dabar skaičiuojami kaip VRK – nuo dalyvavusių rinkėjų (įskaitant negaliojančius biuletenius), todėl sutampa su oficialiais (pvz. 2024 m. Seimo: LSDP 19,32 %, TS-LKD 18,00 %). Pataisyta: projektuotojo pakete neužpildyti reglamentai nebėra rodomi kaip „0“; ryškesni tektoniniai lūžiai ir požeminio vandens telkiniai.'],
    ['2026-12-23', 'Oro tarša dabar 10 miestų ir jų apylinkėms (Vilnius, Kaunas, Klaipėda, Šiauliai, Panevėžys, Alytus, Marijampolė, Jonava, Kėdainiai, Mažeikiai): AAA sklaidos modeliavimas 44 m tikslumu – NO₂, KD₁₀, KD₂,₅ (2022–2024 m.), 2024 m. ir paros KD₁₀, valandinis NO₂, SO₂, CO. Paspaudus – reikšmės vietoje; projektuotojo pakete – visi rodikliai ir metų eiga.'],
    ['2026-12-23', 'Triukšmo žemėlapyje pašalintos klaidingos formos (dideli trikampiai prie magistralių) – šaltinio duomenyse dalis kontūrų buvo neuždaryti.'],
    ['2026-12-23', 'Triukšmo žemėlapiai dabar visai Lietuvai: visi pagrindiniai keliai ir geležinkeliai, o Vilniuje, Kaune, Klaipėdoje ir Šiauliuose – visos gatvės, geležinkelis, pramonė ir oro uostas (oficialūs NVSC strateginiai žemėlapiai, galioja iki 2028 m.). Tie patys duomenys – projektuotojo pakete.'],
    ['2026-12-23', 'Naujas skyrius Gamta → „Triukšmas ir oro tarša“: strateginiai triukšmo žemėlapiai (pagrindiniai keliai visoje Lietuvoje ir Vilniaus gatvės, geležinkelis, pramonė, oro uostas; paros ir nakties rodikliai) ir Vilniaus oro taršos modeliavimas (NO₂, kietosios dalelės, benzo(a)pirenas) su AAA oro kokybės stotimis. Paspaudus – lygiai toje vietoje.'],
    ['2026-12-23', 'Projektuotojo pakete – skyrius „Triukšmas ir oro kokybė“ (kokia ploto dalis viršija ribines vertes, triukšmo žemėlapis aplink) ir vaizdai naujiems skyriams: Lietuvos schema su įšalo gyliu, prisijungimų planas su atstumais, saulės žemėlapiai trims dienoms ir saulės kelias, kasimo ir pylimo žemėlapis bei kreivė, planų aplink schema, reglamentų juostos.'],
    ['2026-12-23', 'Paspaudus apskritį, savivaldybę ar seniūniją, oranžinis paryškinimas dabar sutampa su detaliomis ribomis; tos pačios tikslios ribos naudojamos ir 3D eksportui.'],
    ['2026-12-23', 'Projektuotojo pakete nauji skyriai: projektavimo sąlygos (sniego ir vėjo zonos, įšalo gylis, betono poveikio klasės), prisijungimai ir atstumai iki kelių bei tinklų, saulė ir šešėliai (saulės valandos lygiadienį, birželio ir gruodžio 21 d.), žemės darbų tūriai lygiai aikštelei, rengiami planai aplink. Nauji failai: GLB (visas 3D modelis su spalvomis) ir LandXML (reljefas Civil 3D).'],
    ['2026-12-23', 'Projektuotojo pakete – skyrius „Ką ir kur galima statyti“: planų reglamentai skaičiais (aukštis, tankis, intensyvumas, apželdinimas) ir kiek tai reiškia sklypui, apsaugos zonos sklype su brėžiniu ir likęs plotas statyboms. Meniu Tinklai – režimas „Apsaugos zonos (SŽNS)“. Kelių linijų plotis žemėlapyje pataisytas (buvo per siauras).'],
    ['2026-12-23', 'Telefone meniu ir legendos aukštį keiti tempdamas rankenėlę (meniu – apačioje, legendos – viršuje); dukart bakstelėjus – per visą ekraną.'],
    ['2026-12-23', 'Telefone kompaktiškiau: žemesnė viršutinė juosta, tankesni meniu, legenda ir kortelė – apačioje per visą plotį, šaltinių juosta suskleista.'],
    ['2026-12-23', 'LiDAR medžiai atrodo kaip medžiai: kamienas ir siaurėjanti laja.'],
    ['2026-12-22', 'Projektuotojo 3D failuose pastatai su sienomis, perdangomis kiekviename aukšte ir stogu (LiDAR zonoje – dvišlaičiai ir keturšlaičiai stogai), iki 0,5 km² ploto. Keliai, geležinkeliai ir vandenys 3D modeliui dabar imami iš OpenFreeMap – greičiau ir patikimiau.'],
    ['2026-12-22', 'LiDAR medžiai patikslinti: tiltai, stulpai, žibintai ir pastatų kraštai nebelaikomi medžiais – jie rodomi kaip atskiri objektai (tiltai, stulpai, registre nesantys statiniai).'],
    ['2026-12-22', 'LiDAR „Tikslus reljefas“ dabar tikras 3D: žemėlapio paviršius iškeliamas pagal LiDAR (realiu masteliu), pastatai ir medžiai stovi ant jo; už LiDAR ribų – įprastas reljefas.'],
    ['2026-12-22', 'Legendoje prie kiekvieno sluoksnio – mygtukas ×: sluoksnį išjungsi neieškodamas jo meniu.'],
    ['2026-12-22', 'LiDAR bandymas Kaune (100 km²): tikslus reljefas 0,5 m, išmatuoti pastatų aukščiai su stogo tipais ir medžiai 3D (meniu Reljefas). Projektuotojo paketas šioje teritorijoje naudoja LiDAR reljefą (1–2 m tinklelis) ir išmatuotus pastatų aukščius.'],
    ['2026-12-22', 'Vienas sluoksnis „Keliai ir gatvės“: visi keliai, gatvės, privažiavimai ir takai visoje Lietuvoje (OpenFreeMap). Legendoje renkiesi – linijos ar tikras plotis, spalvos pagal kategoriją, pavadinimai, numeriai, pločio užrašai ir kurios kategorijos rodomos.'],
    ['2026-12-22', 'Projektuotojo paketas: atskiras DXF planas Revit plano vaizdui (sutampa su IFC modeliu), OBJ modelis su spalvomis Blender programai.'],
    ['2026-12-22', '3D failai – pagal tikrą ploto formą: „be aplinkos“ – tik pats sklypas ar nubraižytas plotas (be kvadrato aplink), su aplinka – juosta pasirinkto pločio aplink formą; keliai, vanduo ir sklypai apkerpami pagal ją'],
    ['2026-12-22', 'DXF planas – švarus: pastatai, keliai ir vanduo užpildais (be trikampių), kelių kraštai ir krantai, aukščių užrašai išilgai horizontalių, trumpi pastatų aukščiai (paskirtis – atskiras sluoksnis); 3D paviršiai – atskiri, išjungti sluoksniai. OBJ – ties pradžia (Blender rodo iškart). Instrukcijos: Revit plano vaizdas, Blender'],
    ['2026-12-22', 'Projektuotojo ataskaitoje – du reljefo pjūviai (išilgai ir skersai ploto) su schema, kur jie eina; skyriuje „Teritorijų planavimas“ – bendrųjų ir detaliųjų planų vaizdai su ploto riba ir jame esančių zonų legenda (TPDR)'],
    ['2026-12-22', 'Ribos: „Keliai pagal kategoriją“ (OpenStreetMap) – magistraliniai, krašto, rajoniniai, gatvės, takai; linijos storis – tikras plotis metrais, kelių numeriai (A1, 141) ir pavadinimai, paspaudus – juostos, danga, greitis'],
    ['2026-12-22', 'Ribos: gatvių pavadinimai (pasirinktinai) ir „Kelių ir gatvių danga“ – tikri važiuojamosios dalies plotai su pločiu (GRPK). 3D: pasirenkama aplinka (0–200 m), sklypas ir aplinka – atskiri sluoksniai; AutoCAD atsidaro ties plotu; Revit – modelis ties projekto pradžia ir reljefo taškų failas redaguojamam Toposolid. Brėžinių gyventojai – pagal 1 km² gardeles'],
    ['2026-12-22', '3D modeliai (IFC, DXF, OBJ) – su aplinka: reljefas iki ~200 m aplink plotą, visi pastatai (nebereikia įjungti sluoksnio), keliai ir takai juostomis ant reljefo, geležinkeliai, upės ir telkiniai (OpenStreetMap), kaimyniniai sklypai (RC). Revit – per Insert › Link IFC'],
    ['2026-12-22', 'Ataskaitų žemėlapio vaizdai ruošiami atskirai – pagrindinis žemėlapis nejuda, gali toliau naršyti. Paketų lange – „Kaip atsidaryti failus“ (Revit, ArchiCAD, AutoCAD, Blender, QGIS). DXF: lietuviškos raidės, plane – riba, horizontalės ir pastatai (3D reljefas – sluoksnis RELJEFAS). Kortelių mygtukai suskirstyti grupėmis'],
    ['2026-12-22', 'Paketuose – „Atsisiųsti viską (ZIP)“: ataskaita, 3D failai (IFC, DXF, OBJ), kontūras (GeoJSON, KML), kontūro taškai LKS94 (CSV) ir aprašas viename faile. Ataskaitoje – numeris, santrauka, puslapių numeriai spausdinant'],
    ['2026-12-22', 'Kiekvienoje legendos skiltyje – savas ryškumo slankiklis. Rinkimų rezultatai ir nustatymai (balsavimas, apylinkės / apygardos / savivaldybės, spalvos) perkelti į legendą dešinėje, meniu liko tik rinkimų pasirinkimas'],
    ['2026-12-22', 'Braižyme – „Sudėti teritorijas“: spaudi sklypus, seniūnijas, savivaldybes, gyvenamąsias vietoves ar savo brėžinius, ir jie sujungiami į vieną plotą (spausk dar kartą – atimama). Tą patį galima pradėti iš sklypo ar savivaldybės kortelės'],
    ['2026-12-22', 'Visos legendos – viename lange, be persidengimų; ▲▼ keičia, kuris sluoksnis rodomas viršuje (pvz., CORINE virš planų). Paketuose – diagramos, gyventojų kaita, aukščių pasiskirstymas ir kiekvieno sluoksnio žemėlapio vaizdas'],
    ['2026-12-22', 'Informaciniai paketai: projektuotojo (sklypui ar nubraižytam plotui), gamtos ir žemės, teritorijos apžvalga (savivaldybei, seniūnijai, apskričiai) – spausdinama ataskaita; 3D failuose – sluoksniai, spalvos, horizontalės su aukščiais, sklypo riba ir savybės; linijos automatiškai virš plotų, tvarką galima keisti legendoje'],
    ['2026-12-21', '3D sukimas kaip Google Earth: du kartus spustelėk, antrą kartą laikyk nuspaudęs ir tempk – vaizdas sukasi ir verčiasi aplink tą tašką'],
    ['2026-12-21', 'Braižymas: pasirinkto brėžinio forma redaguojama iškart (tempiami taškai), ploto ir ilgio vienetus galima pasirinkti (m², arai, ha, km²; m, km); švarios linijos be švytėjimo (paryškinimą galima įsijungti)'],
    ['2026-12-20', 'Adresų paieška (1,13 mln. Registrų centro adresų, klavišas /); skyriuje „Ribos“ – gyvenamosios vietovės, gatvės ir 1 423 kadastro vietovės; meniu juosta nebesispaudžia – slenkama į šonus'],
    ['2026-12-20', 'Istorinės LDK, Lenkijos ir gubernijų sienos perbraižytos pagal Lenkijos mokslų akademijos „Atlas Fontium“ istorinius GIS duomenis, o ne pagal dabartines ribas; pridėtos vasalinės Kuršo, Livonijos ir Prūsijos kunigaikštystės; 1918–1920 m. šiaurinė siena – iki arbitražo su Latvija'],
    ['2026-12-20', 'Nauji sluoksniai: saugomos teritorijos, Natura 2000, gamtos paveldas, UNESCO, potvynių grėsmė, maudyklos; skyrius „Gyvenimas“ (mokyklos, gydymo įstaigos, priedangos, sirenos, 2023 m. eismo įvykiai); 21 tūkst. kultūros paveldo objektų; gyventojai 1 km² gardelėje; horizontalės; skyrius „Paslaugos“'],
    ['2026-12-20', 'Nauja meniu tvarka, skyriai „Ruošiama“ ir „Apie“; istorinių sienų pataisymai (Klaipėdos kraštas, ankstyvoji LDK, 1939–1940 m.)'],
    ['2026-12-19', 'Istorinis režimas: LDK ir Lenkija atskirai, kunigaikštystės, vaivadijos, gubernijos, valdovai, mūšiai, pilys, sostinės; to meto merai, tarybos ir gyventojai'],
    ['2026-12-19', 'Savivaldybės kortelėje – taryba ir biudžetas; valstybės kortelė – Seimas ir viešieji finansai'],
    ['2026-12-19', 'Sklypai matomi iš toliau; paspaudus sklypą – dirvožemių ir žemės dangos sudėtis visame sklype; 3D modelis sklypui'],
    ['2026-12-19', 'Viena kortelė visiems įjungtiems sluoksniams; legendos langelis; tinklai iš OpenStreetMap'],
    ['2026-12-18', '3D modelių eksportas IFC (Revit, ArchiCAD) ir DXF (AutoCAD); 3D pastatai visai Lietuvai; žemės sklypai'],
    ['2026-12-18', 'Teritorijų planavimo dokumentai; spalvų skalių redaktorius statistikai ir rinkimams; žemės našumas'],
    ['2026-12-17', 'Geologija, dirvožemiai, žemės danga, inžineriniai tinklai; brėžiniai kaip sluoksniai (KMZ, KML)'],
    ['2026-12-17', 'Visi VRK rinkimai nuo 2016 m.; 1 219 statistikos rodiklių; merai kortelėse'],
    ['2026-12-16', 'Pirmoji versija: pagrindai, reljefas, administracinės ribos, braižymas ir matavimai']];
  // [kas, šaltinis, licencija, nuoroda]
  const SRC = [
    ['Klimato žemėlapiai (temperatūra, krituliai, spinduliuotė, vėjas, aktyviųjų temperatūrų suma, vegetacijos trukmė)', 'WorldClim 2.1 – Fick, S.E. ir R.J. Hijmans (2017), 1970–2000 m. normos', 'CC BY 4.0', 'https://www.worldclim.org/'],
    ['Administracinės ribos, gyvenamosios vietovės, gatvės, žemės sklypai, kadastro vietovės, kadastro numerių paieška', '© Registrų centras (per govlt/national-boundaries)', 'CC BY 4.0', 'https://github.com/govlt/national-boundaries'],
    ['Žemės verčių zonos ir vidutinės vertės', 'Registrų centras, masinis žemės vertinimas 2025-08-01 (valstybės teritorijos ataskaita, patvirtino NŽT)', 'vieši vertinimo rezultatai', 'https://nzt.lrv.lt/lt/veiklos-sritys/masinio-zemes-vertinimo-dokumentai/'],
    ['Upės, ežerai, pakrantės juostos ir apsaugos zonos', 'Aplinkos apsaugos agentūra (UETK)', 'vieši duomenys', 'https://uetk.biip.lt/'],
    ['Dvarai (taškai)', 'Kultūros paveldo departamentas, Kultūros vertybių registras; aprašai – lietuviškoji Vikipedija, Wikidata', 'vieši duomenys; CC BY-SA', 'https://kvr.kpd.lt/'],
    ['Didžiųjų giminių valdos (apytikslė rekonstrukcija)', 'Visuotinė lietuvių enciklopedija, Vikipedija, dvarų istorijos; ribos – tarpukario valsčiai', 'projekto rekonstrukcija', 'https://www.vle.lt/'],
    ['Ikonėlės', 'Tabler Icons', 'MIT', 'https://tabler.io/icons'],
    ['Giminių herbai', 'Wikimedia Commons (pagal T. Gajl „Herbarz polski“; Vytis – LDK herbas)', 'CC BY-SA 3.0 / vieša nuosavybė', 'https://commons.wikimedia.org/wiki/Category:Coats_of_arms_of_Polish_noble_families'],
    ['Kraštovaizdžio etnokultūrinės zonos ir pozonės (perbraižyta, apytikslė)', 'Etninės kultūros globos taryba', 'žemėlapis ekgt.lt', 'https://www.ekgt.lt/'],
    ['Melioracija, klimatas, tarpukario suskirstymas, muziejai, etnografiniai regionai, 1944 m. nuotraukos ir kt.', 'geoportal.lt paslaugos (NŽT, ŽŪDC, LNKC, LKI ir kt.)', 'vieši duomenys', 'https://www.geoportal.lt/'],
    ['Miškų kadastras, kirtimų leidimai, plyni kirtimai', 'Valstybinė miškų tarnyba', 'vieši duomenys', 'https://amvmt.lrv.lt/'],
    ['Medžioklės plotų vienetai', 'Medžioklės informacinė sistema (BIIP)', 'vieši duomenys', 'https://medziokle.biip.lt/'],
    ['Oro kokybė ir orai dabar', 'Copernicus CAMS per Open-Meteo', 'CC BY 4.0', 'https://open-meteo.com/'],
    ['Adresai (paieška)', '© Registrų centras, Adresų registras (per INSPIRE geoportalą)', 'CC BY 4.0', 'https://www.geoportal.lt'],
    ['Statistika, savivaldybių biudžetai, viešieji finansai, gyventojai, gyventojai 1 km gardelėje (2021 m. surašymas)', 'Valstybės duomenų agentūra, Lietuvos duomenų portalas', 'CC BY 4.0', 'https://data.gov.lt'],
    ['Rinkimai, tarybos, Seimas', 'Vyriausioji rinkimų komisija', 'vieši duomenys', 'https://www.vrk.lt'],
    ['Partijų reitingai', 'viešai paskelbtos apklausos (Spinter tyrimai, Vilmorus, Baltijos tyrimai ir kt.) – kiekvienos šaltinis nurodytas lentelėje', 'citata su šaltiniu', ''],
    ['Pastatų kontūrai, inžineriniai tinklai ir jų apsaugos zonos', 'NŽT, Georeferencinio pagrindo kadastras (GRPK); AAA (per INSPIRE geoportalą)', 'CC BY 4.0', 'https://www.geoportal.lt'],
    ['Pastatų aukščiai', 'EK Jungtinis tyrimų centras, Digital Building Stock Model (DBSM R2025); OpenStreetMap', 'CC BY 4.0; ODbL', 'https://data.jrc.ec.europa.eu'],
    ['Tikslus reljefas, pastatai ir medžiai (LiDAR bandymas)', '© Nacionalinė žemės tarnyba prie Aplinkos ministerijos, Lidar_DR_LT', 'CC BY 4.0', 'https://www.geoportal.lt'],
    ['Geologija, požeminis vanduo, karjerai', 'Lietuvos geologijos tarnyba (per INSPIRE geoportalą)', 'pagal teikėjo sąlygas', 'https://www.lgt.lt'],
    ['Dirvožemiai, žemės našumas, žemės ūkio naudmenos, erozija, durpžemiai', 'NŽT, ŽŪDC (per geoportal.lt)', 'pagal teikėjų sąlygas', 'https://www.geoportal.lt'],
    ['CORINE žemės danga', 'Copernicus Land Monitoring Service, Europos aplinkos agentūra', 'nemokama, su šaltinio nuoroda', 'https://land.copernicus.eu'],
    ['Teritorijų planavimo dokumentai, funkcinės zonos ir reglamentai', 'Teritorijų planavimo dokumentų registras (TPDR)', 'vieši duomenys', 'https://www.planuojustatau.lt'],
    ['Saugomos teritorijos, Natura 2000, gamtos paveldas', 'Valstybinė saugomų teritorijų tarnyba, Saugomų teritorijų kadastras (per INSPIRE geoportalą)', 'pagal teikėjo sąlygas', 'https://vstt.lrv.lt'],
    ['Kultūros paveldas, UNESCO vietovės', 'Kultūros paveldo departamentas, Kultūros vertybių registras', 'pagal teikėjo sąlygas', 'https://kvr.kpd.lt'],
    ['Potvynių grėsmė, oro taršos sklaida, vandens telkiniai', 'Aplinkos apsaugos agentūra', 'pagal teikėjo sąlygas', 'https://aaa.lrv.lt'],
    ['Strateginiai triukšmo žemėlapiai', 'Nacionalinis visuomenės sveikatos centras (per INSPIRE geoportalą)', 'pagal teikėjo sąlygas', 'https://nvsc.lrv.lt'],
    ['Maudyklos', 'Higienos institutas', 'pagal teikėjo sąlygas', 'https://www.hi.lt'],
    ['Švietimo, sveikatos, saugumo įstaigos, priedangos, sirenos', 'ŠMIR, Higienos institutas, PAGD, VRM (per INSPIRE geoportalą)', 'pagal teikėjų sąlygas', 'https://www.geoportal.lt'],
    ['Eismo įvykiai', 'Policijos departamentas (per INSPIRE geoportalą)', 'pagal teikėjo sąlygas', 'https://www.geoportal.lt'],
    ['Smulkieji tinklai, keliai ir takai, pastatų numeriai 2D plane', '© OpenStreetMap bendraautoriai; plytelės – OpenFreeMap, © OpenMapTiles', 'ODbL', 'https://www.openstreetmap.org/copyright'],
    ['Lietuvos ortofoto (pagrindas „LT ortofoto“, ataskaitų schemos)', 'ORT10LT © Nacionalinė žemės tarnyba prie Aplinkos ministerijos (per geoportal.lt)', 'CC BY 4.0', 'https://data.gov.lt/datasets/2564/'],
    ['Pagrindo žemėlapiai ir pasaulinis ortofoto', 'Powered by Esri – Esri, Vantor, Earthstar Geographics, HERE, Garmin ir GIS naudotojų bendruomenė; © OpenStreetMap bendraautoriai', 'pagal Esri naudojimo sąlygas; ODbL', 'https://www.esri.com/en-us/legal/terms/full-master-agreement'],
    ['Aukščiai (reljefas visai Lietuvai)', 'Mapzen / AWS Terrain Tiles (SRTM, EU-DEM ir kt. – žr. šaltinių sąrašą)', 'pagal šaltinių sąlygas', 'https://github.com/tilezen/joerd/blob/master/docs/attribution.md'],
    ['Istorinės sienos', 'Atlas Fontium (IH PAN): ATR vaivadijos ~1619 ir ~1772 m. (S. Litak, KUL), gubernijos ~1900 m., Lenkijos Karalystė 1816 m.; A. Ourednik „historical-basemaps“; CShapes 2.0 (ETH Zürich); Natural Earth; projekto rekonstrukcija', 'pagal Atlas Fontium sąlygas; GPL-3.0; viešas domenas', 'https://atlasfontium.pl'],
    ['Partizanų apygardos (1946–1953)', 'Lietuvos gyventojų genocido ir rezistencijos tyrimo centras – partizanų apygardų žemėlapis; ribos atsektos, apytikslė rekonstrukcija', '', 'https://www.genocid.lt/centras/lt/66/a/'],
    ['Projektavimo sąlygos (sniegas, vėjas, įšalas, poveikio klasės)', 'LST EN 1991-1-3, LST EN 1991-1-4 nacionaliniai priedai, LST EN 206 – preliminarus priskyrimas pagal vietą', '', ''],
    ['Horizontalės', 'apskaičiuotos naršyklėje iš aukščių duomenų', '', ''],
    ['Herbai, valdovų portretai, aprašymų nuorodos', 'Wikidata, Wikimedia Commons, Vikipedija', 'pagal kiekvieno failo licenciją (dažniausiai CC BY-SA)', 'https://commons.wikimedia.org'],
    ['Programos bibliotekos', 'MapLibre GL JS (BSD-3), PMTiles (BSD-3), Turf.js (MIT), Terra Draw (MIT), maplibre-contour (BSD-3), fflate (MIT); šriftai Noto Sans, Inter, Spectral (SIL OFL)', 'atvirasis kodas', 'https://maplibre.org']];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // „Pranešti apie klaidą“: forma puslapyje; siųsti galima per Gmail, kitą pašto programą arba nukopijuoti.
  // (vien mailto: nuoroda kompiuteryje be pašto programos atidaro tuščią kortelę)
  function report() {
    const box = document.getElementById('reportBox');
    if (!box.hidden) { box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML = `<label for="repText">Kas neteisinga? Kur žemėlapyje?</label>
      <textarea id="repText" rows="4" placeholder="Pvz.: Kauno r. savivaldybės riba ties Garliava nukrypusi…"></textarea>
      <div class="btnrow"><button type="button" class="primary" data-rep="gmail">Siųsti per Gmail</button><button type="button" data-rep="mail">Kita pašto programa</button><button type="button" data-rep="copy">Kopijuoti</button></div>
      <p class="hint" id="repNote">Laiškas bus siunčiamas adresu ${esc(CONTACT_EMAIL)}. Kartu pridedama dabartinė žemėlapio vieta ir naršyklė.</p>`;
    box.querySelector('textarea').focus();
    box.onclick = async e => {
      const a = e.target.closest('[data-rep]')?.dataset.rep; if (!a) return;
      const subj = 'Lietuvos žemėlapis – klaida';
      const body = `${box.querySelector('textarea').value.trim() || '(aprašymas)'}\n\nKur (nuoroda): ${location.href}\nNaršyklė: ${navigator.userAgent}`;
      if (a === 'gmail') window.open(`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(CONTACT_EMAIL)}&su=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`, '_blank', 'noopener');
      if (a === 'mail') location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`;
      if (a === 'copy') {
        const txt = `Kam: ${CONTACT_EMAIL}\nTema: ${subj}\n\n${body}`;
        try { await navigator.clipboard.writeText(txt); document.getElementById('repNote').textContent = `Nukopijuota. Įklijuok į laišką ir siųsk adresu ${CONTACT_EMAIL}.`; }
        catch { document.getElementById('repNote').textContent = `Nepavyko nukopijuoti. Rašyk adresu ${CONTACT_EMAIL}.`; }
      }
    };
  }
  const p = document.getElementById('aboutPanel'); if (!p) return;
  p.innerHTML = `
    <h2>Apie žemėlapį <span class="beta">Beta</span></h2>
    <p>Viena vieta visai viešai informacijai apie Lietuvą: ribos ir sklypai, gamta, tinklai, planai, statistika, valdžia ir rinkimai, istorija. Kuria KTU statybos inžinerijos studentas, nemokamai.</p>
    <p class="about-links">Skyriai: ${[['istorija', 'Istorija'], ['rinkimai', 'Rinkimai'], ['3d', '3D'], ['sklypai', 'Sklypai'], ['gamta', 'Gamta'], ['statistika', 'Statistika']].map(([u, t]) => `<a href="${SITE_ROOT}${u}/">${t}</a>`).join(' · ')}<br>Projektuotojams: <a href="${SITE_ROOT}paketas/"><b>Projektuotojo paketas ir laukiančiųjų sąrašas →</b></a></p>
    <div class="about-btns">
      <button type="button" id="aboutReport">Pranešti apie klaidą</button>
      <button type="button" id="aboutWelcome">Nuo ko pradėti?</button>
      ${DONATE_URL ? `<a class="about-donate" href="${esc(DONATE_URL)}" target="_blank" rel="noopener">Paremti projektą</a>` : `<span class="about-donate off">Paremti – netrukus</span>`}
    </div>
    <div id="reportBox" class="report-box" hidden></div>
    <details class="about-sec" open><summary>Kas naujo</summary><ul class="road-list">${NEWS.map(([d, t]) => `<li><small>${d}</small> ${esc(t)}</li>`).join('')}</ul></details>
    <details class="about-sec"><summary>Šaltiniai ir licencijos</summary><ul class="road-list">${SRC.map(([w, s, l, u]) => `<li><b>${esc(w)}</b> – ${u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(s)}</a>` : esc(s)}${l ? ` <small>(${esc(l)})</small>` : ""}</li>`).join('')}</ul>
      <p class="hint">Programos kodas ir paruošti duomenys – <a href="${REPO}" target="_blank" rel="noopener">GitHub</a>.</p></details>
    <details class="about-sec" id="aboutFresh"><summary>Duomenų šviežumas</summary>
      <p class="hint"><b>Gyvai iš šaltinio</b> (atsinaujina kartu su juo): valstybiniai WMS / ArcGIS sluoksniai – upės, miškai ir kirtimai, melioracija, geologija ir dirvožemiai, paveldo ribos, seni žemėlapiai, ortofoto, teritorijų planavimas; keliai ir gatvės (OpenStreetMap); orai ir oro kokybė (kas valandą). Jų veikimas tikrinamas automatiškai kasdien.</p>
      <ul class="road-list" id="freshList"><li><small>kraunama…</small></li></ul>
      <p class="hint">Praeities rinkimai, istorija ir LiDAR modeliai nesikeičia.</p></details>
    <details class="about-sec"><summary>Atsakomybė</summary>
      <ul class="road-list">
        <li>Tai <b>neoficialus</b> žemėlapis – ne valstybės institucijos svetainė. Oficialūs duomenys – jų teikėjų sistemose.</li>
        <li>Duomenys gali būti pasenę ar netikslūs. Sklypų ribos, aukščiai, reljefas ir 3D modeliai <b>nepakeičia geodezinės nuotraukos</b>, kadastro ar planavimo dokumentų.</li>
        <li>Planų informacija – iš TPDR, bet teisinę galią turi tik patys dokumentai.</li>
        <li>Istorinės sienos – apytikslė rekonstrukcija; aprašymai – trumpi, galimos netikslumų.</li>
        <li>Rinkimų, tarybų ir Seimo sudėtis – po rinkimų; vėlesni pokyčiai gali būti neatspindėti.</li>
      </ul></details>
    <details class="about-sec"><summary>Privatumas</summary>
      <ul class="road-list">
        <li>Slapukų nenaudojame, prisijungti nereikia.</li>
        <li>Brėžiniai ir nustatymai saugomi tik jūsų naršyklėje – niekur nesiunčiami.</li>
        <li>Žemėlapio vaizdai ir kai kurie sluoksniai kraunami tiesiai iš jų teikėjų (Esri, OpenStreetMap, INSPIRE geoportalas, TPDR, Vikipedija) – jie mato įprastą užklausą (IP adresą).</li>
      </ul></details>`;
  const FRESH = [['stat', 'Statistika, biudžetai, amžiaus piramidės', 'kas mėnesį'], ['rc', 'Administracinės ribos, gyvenvietės, gatvės', 'kas mėnesį'],
    ['tem', 'Saugomos teritorijos, Natura 2000, paveldas, potvyniai, maudyklos, įstaigos', 'kas mėnesį'], ['tinklai', 'Elektros linijos, vamzdynai, atliekos', 'kas mėnesį'],
    ['sklypai', 'Žemės sklypai, kadastro vietovės', 'kas ketvirtį'], ['valdzia', 'Vyriausybė, merai, frakcijos', 'pokyčiai tikrinami kas savaitę'],
    ['adresai', 'Adresų paieška', 'rankomis'], ['pastatai', '3D pastatai', 'rankomis, kartą per metus']];
  fetch(new URL('data/atnaujinta.json', document.baseURI)).then(r => r.json()).then(j => {
    document.getElementById('freshList').innerHTML = FRESH.map(([k, t, how]) => `<li><b>${esc(t)}</b> – ${j[k] ? esc(j[k]) : 'nežinoma'} <small>(${how})</small></li>`).join('');
  }).catch(() => { document.getElementById('freshList').innerHTML = ''; });
  document.getElementById('aboutReport').onclick = report;
  document.getElementById('aboutWelcome').onclick = () => window.showWelcome?.();
})();
