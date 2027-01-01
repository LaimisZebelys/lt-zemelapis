// Išoriniai WMS / ArcGIS sluoksniai iš valstybės paslaugų (geoportal.lt, BIIP) – vienu modeliu:
// kiekvienas sluoksnis – plytelių šaltinis su {bbox-epsg-3857}, legenda – GetLegendGraphic / ArcGIS legend,
// paspaudus – GetFeatureInfo (JSON) arba ArcGIS identify. Grupės įterpiamos į meniu skydelius (Gamta, Tinklai, Istorija).
(function () {
  const G = 'https://www.geoportal.lt/mapproxy/';
  const R = G + 'rest/services/';
  const VMT = 'https://kadastras.amvmt.lt/arcgis/rest/services/Webmaps/';
  // savivaldybių melioracijos (drenažo) paslaugų pavadinimai geoportal.lt: vzf_mel_dr2lt_<slug>
  const MEL_SLUGS = 'akmene alytus anyksciai birstonas birzai druskininkai elektrenai ignalina jonava joniskis jurbarkas kaisiadorys kalvarija kaunas kazlu_ruda kedainiai kelme klaipeda kretinga kupiskis lazdijai marijampole mazeikiai moletai pagegiai pakruojis palanga panevezys pasvalys plunge prienai radviliskis raseiniai rietavas rokiskis sakiai salcininkai siauliai silale silute sirvintos skuodas svencionys taurage telsiai trakai ukmerge utena varena vilkaviskis vilnius zarasai'.split(' ');

  const GROUPS = [
    { panel: '#geoPanel', id: 'ovWater', title: 'Upės, ežerai ir pakrantės', items: [
      { id: 'uetk', t: 'Upės, ežerai ir tvenkiniai', d: 'UETK: kadastro kodai, ilgiai ir plotai, užtvankos, hidroelektrinės, vandens matavimo stotys',
        wms: G + 'am_uetk', layers: 'ezerai_tvenkiniai,upes,zemiu_uztvanka,hidroelektrines,vandens_matavimo_stotys', minz: 8,
        attr: 'Upių, ežerų ir tvenkinių kadastras (UETK) – Aplinkos apsaugos agentūra', src: 'https://uetk.biip.lt/',
        about: 'Upių, ežerų ir tvenkinių valstybės kadastras: visi kadastre įregistruoti vandens telkiniai su kodais, ilgiais, plotais ir hidrotechniniais statiniais. Paspaudus telkinį – jo duomenys.' },
      { id: 'pakr', t: 'Pakrantės apsaugos juostos ir vandens apsaugos zonos', d: 'patvirtintos specialiosios žemės naudojimo sąlygos (SŽNS) – matosi priartinus',
        wms: G + 'am_uetk_szns', layers: 'apsaugos_zonos_patvirtintos,apsaugos_juostos_patvirtintos', fixz: 14,
        attr: 'Vandens telkinių apsaugos zonos ir pakrantės apsaugos juostos – Aplinkos apsaugos agentūra (UETK SŽNS)', src: 'https://uetk.biip.lt/',
        about: 'Pakrantės apsaugos juostoje statyti beveik nieko negalima (išimtys – Specialiųjų žemės naudojimo sąlygų įstatymo 100 str.), vandens telkinio apsaugos zonoje galioja ūkinės veiklos ir statybos apribojimai (99 str.). Rodomos patvirtintos ribos. Sluoksnis matomas priartinus (nuo ~1 km mastelio).' },
      { id: 'pakr5', t: '5 m apsaugos juostos prie mažų telkinių', d: 'nesureguliuotos pakrantės (ŽŪDC)',
        wms: G + 'zudc_nesureguliuotos_pakrantes_opendata', layers: 'zudc_nesureguliuotos_pakrantes', minz: 13,
        attr: 'Vandens telkinių 5 m apsaugos juostos – Žemės ūkio duomenų centras', about: 'Mažų upelių, griovių ir kitų telkinių, kuriems neišskirta platesnė juosta, 5 m apsaugos juostos.' }
    ] },
    { panel: '#geoPanel', id: 'ovForest', title: 'Miškai ir medžioklė', items: [
      { id: 'mkd', t: 'Miškų kadastras', d: 'miško kvartalai ir sklypai (VMT)', arc: R + 'vmt_mkd', show: '0,1', minz: 12, subs: [['0', 'Kvartalai'], ['1', 'Miško sklypai']],
        attr: 'Miškų valstybės kadastras – Valstybinė miškų tarnyba', about: 'Miško kvartalai ir taksaciniai sklypai iš Miškų valstybės kadastro. Paspaudus sklypą – kvartalo ir sklypo numeriai, plotas.' },
      { id: 'kirts', t: 'Plyni kirtimai iš palydovų', d: 'VMT nustatyti iš Sentinel-2 vaizdų: kirtimo data, plotas, sklypas', arc: VMT + 'sentinel_plyni_kirtimai', minz: 7,
        // serverio stilius – ploni pilki kontūrai, todėl perpiešiame: spalva pagal laikotarpį, pusiau permatomas užpildas, storas kraštas (matosi ir iš toli)
        dyn: [[255, 152, 0], [244, 67, 54], [233, 30, 99]].map((c, i) => ({ id: i, source: { type: 'mapLayer', mapLayerId: i }, drawingInfo: { renderer: { type: 'simple', symbol: { type: 'esriSFS', style: 'esriSFSSolid', color: [...c, 110], outline: { type: 'esriSLS', style: 'esriSLSSolid', color: [...c, 255], width: 2.2 } } } } })),
        leg: '<div class="ov-leg">' + [['#ff9800', '2023 m. balandis–rugsėjis'], ['#f44336', '2023 m. kovas – 2024 m. kovas'], ['#e91e63', '2024 m. kovas–liepa']].map(([c, t]) => `<span><i style="display:inline-block;width:16px;height:11px;background:${c}70;border:2px solid ${c};margin-right:6px"></i>${t}</span>`).join('') + '</div><p class="ld-txt">Kirtimo laikotarpis (pagal palydovo nuotraukas). Iš toli – taškeliai, priartinus – kirtaviečių ribos.</p>',
        attr: 'Plyni kirtimai pagal Sentinel-2 – Valstybinė miškų tarnyba', about: 'Valstybinė miškų tarnyba palydovinių vaizdų pokyčius automatiškai atpažįsta kaip plynus kirtimus. Paspaudus – kirtimo laikotarpis, plotas, kvartalas ir sklypas, medyno amžius ir aukštis.' },
      { id: 'vmt', t: 'Miškų grupės ir saugomi miško objektai', d: 'miškų pogrupiai, kertinės miško buveinės, genetiniai ištekliai (VMT)', arc: R + 'vmt_miskai', show: '3,7,8', minz: 11,
        // originalus stilius – ištisinis šviesiai žalias „lapas“ ant visų ūkinių miškų ir tankūs brūkšniai; perpiešiame savo spalvomis
        dyn: (() => {
          const sfs = (c, a, oc, w, st = 'esriSFSSolid', ls = 'esriSLSSolid') => ({ type: 'esriSFS', style: st, color: [...c, a], outline: { type: 'esriSLS', style: ls, color: oc, width: w } });
          const G = [['1', [220, 40, 40], 110, 1.4], ['2', [255, 140, 0], 70, 1.1], ['3', [170, 70, 200], 65, 1.1]];
          return [
            { id: 8, source: { type: 'mapLayer', mapLayerId: 8 }, drawingInfo: { renderer: { type: 'simple', symbol: sfs([46, 125, 50], 22, [46, 125, 50, 200], 0.9) } } },
            { id: 7, source: { type: 'mapLayer', mapLayerId: 7 }, drawingInfo: { renderer: { type: 'uniqueValue', field1: 'grupe', defaultSymbol: sfs([0, 0, 0], 0, [90, 160, 90, 130], 0.5, 'esriSFSNull'),
              uniqueValueInfos: G.map(([v, c, a, w]) => ({ value: v, label: v, symbol: sfs(c, a, [...c, 255], w) })) } } },
            { id: 3, source: { type: 'mapLayer', mapLayerId: 3 }, drawingInfo: { renderer: { type: 'simple', symbol: sfs([236, 64, 190], 90, [236, 64, 190, 255], 1.2) } } }];
        })(),
        leg: '<div class="ov-leg">' + [['#dc2828', 'I – rezervatiniai miškai', 1], ['#ff8c00', 'II – ekosistemų apsaugos ir rekreaciniai', 1], ['#aa46c8', 'III – apsauginiai miškai', 1], ['#5aa05a', 'IV – ūkiniai miškai (tik riba)', 0], ['#ec40be', 'kertinės miško buveinės', 1], ['#2e7d32', 'valstybinės reikšmės miškai', 0.2]]
          .map(([c, t, f]) => `<span><i style="display:inline-block;width:16px;height:11px;background:${f ? c + (f === 1 ? '66' : '22') : 'transparent'};border:2px solid ${c};margin-right:6px"></i>${t}</span>`).join('') + '</div>',
        attr: 'Miškų duomenys – Valstybinė miškų tarnyba', about: 'Miškų grupės ir pogrupiai (rezervatiniai, ekosistemų apsaugos, rekreaciniai, ūkiniai), kertinės miško buveinės ir valstybinės reikšmės miškų ribos.' },
      { id: 'medz', t: 'Medžioklės plotų vienetai', d: 'ribos, pavadinimai ir naudotojai (Medžioklės IS)', pm: 'https://cdn.biip.lt/tiles/medziokle/pmtiles/hunting-areas.pmtiles', pmLayer: 'hunting_areas',
        attr: '© Medžioklės informacinė sistema (Aplinkos ministerija, BIIP)', about: 'Medžioklės plotų vienetai: kiekvieno ribos, pavadinimas ir medžioklės plotų naudotojas (būrelis ar klubas). Duomenys – Medžioklės informacinė sistema.' }
    ] },
    { panel: '#geoPanel', id: 'ovLive', title: 'Orai, oro kokybė ir poilsis gamtoje', items: [
      { id: 'aq', t: 'Oro kokybė ir orai dabar', d: 'Europos oro kokybės indeksas miestuose; paspaudus bet kur – KD₁₀, KD₂,₅, NO₂, O₃ ir orai', live: 'aq',
        attr: 'Oro kokybė: Copernicus CAMS (Europos modelis) per Open-Meteo (CC BY 4.0); orai – Open-Meteo', src: 'https://open-meteo.com/',
        about: 'Valandinės oro kokybės ir orų vertės iš Copernicus atmosferos stebėsenos tarnybos (CAMS) Europos modelio (~10 km gardelė), atnaujinamos kas valandą. Tai modeliuotos, ne stočių išmatuotos vertės – AAA stočių duomenys realiuoju laiku viešai per programinę sąsają neteikiami. Indeksas: 0–20 labai geras, 20–40 geras, 40–60 vidutinis, 60–80 prastas, 80–100 labai prastas, > 100 itin prastas.' },
      { id: 'tur', t: 'Kempingai, stovyklavietės, pažintiniai takai', d: 'apžvalgos bokštai ir aikštelės, poilsiavietės, takai (OpenStreetMap)', live: 'tur', minz: 10,
        attr: '© OpenStreetMap bendraautoriai (ODbL), per Overpass API', src: 'https://www.openstreetmap.org/',
        about: 'Turizmo objektai iš OpenStreetMap: kempingai ir stovyklavietės, poilsiavietės, apžvalgos bokštai ir aikštelės, pažintiniai bei turistiniai takai. Duomenis pildo savanoriai, todėl kai kur gali trūkti.' }
    ] },
    // klimatas: savi vektoriniai žemėlapiai iš WorldClim 2.1 (scripts/klimatas.py) – ryškūs bet kokiu masteliu, paspaudus – reikšmė
    { panel: '#geoPanel', id: 'ovClimate', title: 'Klimatas', radio: true, items: [
      ...[['t_metai', 'Vidutinė metinė oro temperatūra'], ['t_sausis', 'Sausio vidutinė temperatūra'], ['t_liepa', 'Liepos vidutinė temperatūra'],
        ['krituliai', 'Metiniai krituliai'], ['krit_silt', 'Šiltojo laikotarpio (IV–X) krituliai'], ['spinduliuote', 'Saulės spinduliuotė per metus'],
        ['vejas', 'Vidutinis vėjo greitis'], ['akt10', 'Aktyviųjų (> 10 °C) temperatūrų suma'], ['veg5', 'Vegetacijos laikotarpio trukmė']]
        .map(([k, t]) => ({ id: 'k_' + k, t, klim: k, opacity: 0.72,
          attr: 'WorldClim 2.1 (Fick & Hijmans, 2017), CC BY 4.0 – 1970–2000 m. vidurkiai, ~1 km tinklelis',
          about: 'Klimato normos iš WorldClim 2.1 – stočių matavimų interpoliacija su reljefu ir palydovų duomenimis (~1 km tinklelis, 1970–2000 m. vidurkiai). Tinka palyginti regionus; konkrečios vietos reikšmė apytikslė. Aktyviųjų temperatūrų suma ir vegetacijos trukmė apskaičiuotos iš mėnesių vidurkių.' }))
    ] },
    { panel: '#netPanel', id: 'ovMel', title: 'Melioracija', items: [
      { id: 'meln', t: 'Melioruota žemė ir statiniai', d: 'melioruoti plotai, būklė, tvenkiniai, hidrotechniniai statiniai (M 1:10 000)', arc: R + 'nzt_mel_dr10lt', minz: 9, maxz: 11,
        attr: 'Mel_DR10LT – melioracinės būklės ir užmirkimo duomenys, NŽT', about: 'Melioruoti žemės plotai, blogos būklės ir iš apskaitos išimti plotai, tvenkiniai ir hidrotechniniai statiniai. Statant melioruotoje žemėje reikia melioracijos techninių sąlygų (kreiptis į savivaldybę).' },
      { id: 'meld', t: 'Drenažas ir grioviai', d: 'rinktuvai, sausintuvai, grioviai, drenažo sistemų ribos (M 1:2 000) – matosi priartinus', mel: true, minz: 14,
        attr: 'Mel_DR2LT – melioruotos žemės ir melioracijos statinių duomenys, savivaldybės (geoportal.lt)', about: 'Detalūs melioracijos statiniai iš savivaldybių Mel_DR2LT duomenų: drenažo rinktuvai ir sausintuvai, grioviai, pylimai, sistemų ribos. Duomenys rodomi savivaldybei, kuri matoma žemėlapio centre. Prieš kasant – būtinai pasitikslinti savivaldybėje.' }
    ] },
    { panel: '#lifePanel', id: 'ovCult', title: 'Lankytinos vietos', items: [
      { id: 'muz', t: 'Muziejai', pts: 'muz', col: '#7e57c2', ico: 'building-bank', attr: 'Lietuvos muziejų žemėlapis (geoportal.lt)', about: 'Lietuvos muziejai ir jų padaliniai. Paspaudus – pavadinimas, adresas, paslaugos ir nuoroda.' }
    ] },
    { panel: '#histDrop', id: 'ovMem', title: 'Holokausto atmintis', items: [
      { id: 'hol', t: 'Holokausto vietos', d: 'žudynių vietos ir getai', pts: 'hol,get', col: '#424242', attr: 'Holokausto vietos Lietuvoje (geoportal.lt)', about: 'Holokausto aukų žudynių vietos ir getai Lietuvoje 1941–1944 m.' }
    ] },
    { panel: '#histDrop', id: 'ovEtn', title: 'Etnografiniai regionai', items: [
      { id: 'etn', t: 'Etnografiniai regionai', d: 'Aukštaitija, Žemaitija, Dzūkija, Suvalkija, Mažoji Lietuva ir jų istorinės dalys', wms: G + 'etnografinis_zemelapis', layers: 'Etnografiniai_regionai,Istorines_regionu_dalys', opacity: 1, clip: 'lt', sat: 0.45, untiled: true,
        attr: 'Lietuvos etnografiniai regionai – Lietuvos nacionalinis kultūros centras (geoportal.lt)', about: 'Etnografinių regionų ribos, nustatytos pagal Etninės kultūros globos tarybos patvirtintą žemėlapį (seniūnijų tikslumu). Paspaudus – regiono pavadinimas.' },
    ] },
    { panel: '#histDrop', id: 'ovAdm', title: 'Istoriniai administraciniai vienetai', items: [
      { id: 'tarp', t: 'Tarpukario apskritys ir valsčiai', d: 'Lietuvos administracinis suskirstymas 1919–1940 m.', gj: 'data/istorija/tarpukaris.json',
        attr: 'Tarpukario Lietuvos administracinis suskirstymas (geoportal.lt)', about: 'Tarpukario Lietuvos apskritys ir valsčiai, įskaitant Klaipėdos kraštą ir Lenkijos okupuotą Vilniaus kraštą. Paspaudus – valsčius ir apskritis. Ribos – vektorinės (iš geoportal.lt duomenų), todėl ryškios bet kuriame mastelyje.' },
    ] },
    { panel: '#histDrop', id: 'ovOld', title: 'Seni žemėlapiai ir nuotraukos', radio: true, items: [
      { id: 'o44', leg: '<p class="ld-txt">Senas žemėlapis ar nuotrauka – sutartiniai ženklai pačiame paveiksle. Ryškumą sumažink, kad matytum dabartinį vaizdą po juo.</p>', t: '1944 m. aerofotonuotraukos', d: 'didelė Lietuvos dalis (vokiečių ir sovietų aerofotografavimas)', arc: R + 'gisc_ort_1944', minz: 7, opacity: 1,
        attr: 'Lietuvos 1944 m. ortofotografiniai žemėlapiai – NŽT (geoportal.lt)', about: 'Ortofotografinis žemėlapis iš 1944 m. aerofotonuotraukų: matosi tarpukario kaimai, vienkiemiai, miestų užstatymas iki pokario. Labai gerai tinka išnykusiems kaimams ir senoms sodyboms rasti.' },
      { id: 'oplan', leg: '<p class="ld-txt">Senas žemėlapis ar nuotrauka – sutartiniai ženklai pačiame paveiksle. Ryškumą sumažink, kad matytum dabartinį vaizdą po juo.</p>', t: 'Miestų ir miestelių planai XVIII–XIX a.', d: 'Lietuvos valstybės istorijos archyvo planai · iš toli – mėlyni rėmeliai, kur yra planai', lks: R.replace('rest/services/', 'rest/services/') + 'lki_lvia_istoriniai_planai/MapServer', minz: 6, opacity: 1,
        attr: 'Lietuvos miestų ir miestelių XVIII–XIX a. planai – LKI ir LVIA (geoportal.lt)', about: 'Georeferencuoti istoriniai miestų ir miestelių planai iš Lietuvos valstybės istorijos archyvo.' },
      { id: 'otop', leg: '<p class="ld-txt">Senas žemėlapis ar nuotrauka – sutartiniai ženklai pačiame paveiksle. Ryškumą sumažink, kad matytum dabartinį vaizdą po juo.</p>', t: 'Sovietinis topografinis žemėlapis M 1:50 000', d: 'LKS-94 perbraižytas (1990-ieji)', arc: 'https://www.geoportal.lt/arcgis/rest/services/NZT/TOP50LKS', minz: 9, opacity: 1,
        attr: 'Topografinis žemėlapis M 1:50 000 – NŽT (geoportal.lt)', about: 'Topografinis M 1:50 000 žemėlapis, sudarytas pagal sovietinius topografinius žemėlapius ir atnaujintas 1990-aisiais: matosi dabar jau išnykę kaimai, keliai, melioracijos grioviai.' }
    ] }
  ];
  const ITEMS = new Map(GROUPS.flatMap(g => g.items.map(it => [it.id, { ...it, group: g }])));

  // pasirenkami ArcGIS posluoksniai (it.subs) – pvz. miškų kadastre kvartalai ir (ar) sklypai
  const subSel = new Map();
  const curShow = it => {
    if (!it.subs) return it.show;
    if (!subSel.has(it.id)) { let v = null; try { v = localStorage.getItem('ltz-sub-' + it.id); } catch { } subSel.set(it.id, new Set(v ? v.split(',') : it.subs.map(x => x[0]))); }
    return [...subSel.get(it.id)].join(',');
  };
  const tileUrl = it => it.wms
    ? `${it.wms}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=${encodeURIComponent(it.layers)}&STYLES=&CRS=EPSG:3857&BBOX={bbox-epsg-3857}&WIDTH=512&HEIGHT=512&FORMAT=image/png&TRANSPARENT=true`
    : `${it.arc}/MapServer/export?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=512,512&dpi=96&format=png32&transparent=true&f=image${curShow(it) ? '&layers=show:' + curShow(it) : ''}${it.dyn ? '&dynamicLayers=' + encodeURIComponent(JSON.stringify(it.dyn)) : ''}`;
  // visos išorinės plytelės – per „ovx://“: pakartotinis bandymas, jei serveris neatsakė (kitaip lieka baltos skylės),
  // ir, jei reikia, apkarpymas Lietuvos kontūru (nuskenuoti atlaso žemėlapiai turi baltą foną už sienos)
  let LT_RING = null;
  const ltRing = () => LT_RING || (LT_RING = fetch('data/lt-kontura-3857.json').then(r => r.json()).then(j => j.r).catch(() => null));
  if (window.maplibregl && !window.__ovxProto) {
    window.__ovxProto = true;
    maplibregl.addProtocol('ovx', async (params, ac) => {
      const m = params.url.match(/^ovx:\/\/([a-z-]+)\/(.*)$/), clip = m[1], url = 'https://' + m[2];
      let blob = null;
      for (let i = 0; i < 3 && !blob; i++) {
        try { const r = await fetch(url, { signal: ac.signal }); if (r.ok) blob = await r.blob(); } catch (e) { if (ac.signal.aborted) throw e; }
        if (!blob) await new Promise(res => setTimeout(res, 500 * (i + 1)));
      }
      if (!blob) throw new Error('plytelė negauta');
      if (clip === 'edges') {
        // tik ribų linijos: tamsūs pilki pikseliai lieka, šviesūs užpildai tampa permatomi (valsčių ribos ant apskričių spalvų)
        const img = await createImageBitmap(blob), cv = new OffscreenCanvas(img.width, img.height), ctx = cv.getContext('2d');
        ctx.drawImage(img, 0, 0); const d = ctx.getImageData(0, 0, img.width, img.height), a = d.data;
        for (let i = 0; i < a.length; i += 4) {
          const r = a[i], g = a[i + 1], b = a[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), lum = 0.3 * r + 0.59 * g + 0.11 * b;
          if (a[i + 3] > 0 && lum < 165 && mx - mn < 40) { a[i] = a[i + 1] = a[i + 2] = 70; a[i + 3] = 210; } else a[i + 3] = 0;
        }
        ctx.putImageData(d, 0, 0);
        return { data: await (await cv.convertToBlob({ type: 'image/png' })).arrayBuffer() };
      }
      if (clip !== 'lt') return { data: await blob.arrayBuffer() };
      const bb = (url.match(/bbox=([-\d.,]+)/i) || [])[1]?.split(',').map(Number), ring = await ltRing();
      if (!bb || !ring) return { data: await blob.arrayBuffer() };
      const img = await createImageBitmap(blob), W = img.width, H = img.height;
      const cv = new OffscreenCanvas(W, H), ctx = cv.getContext('2d'), p = new Path2D();
      ring.forEach(([x, y], i) => { const px = (x - bb[0]) / (bb[2] - bb[0]) * W, py = (bb[3] - y) / (bb[3] - bb[1]) * H; i ? p.lineTo(px, py) : p.moveTo(px, py); });
      ctx.clip(p); ctx.drawImage(img, 0, 0);
      return { data: await (await cv.convertToBlob({ type: 'image/png' })).arrayBuffer() };
    });
  }
  // LKS-94 (EPSG:3346) talpyklos plytelės (ArcGIS „tile“ paslaugos, kurių „export“ neveikia, pvz. istoriniai miestų planai)
  // perprojektuojamos į Web Mercator plytelę naršyklėje: surenkamos 1–9 LKS plytelės ir ištempiamos afinine transformacija.
  const LKS_LODS = [793.752, 529.168, 264.584, 132.292, 66.146, 26.458, 13.229, 6.615, 2.646, 1.323, 0.529, 0.265], LKS_O = [-5122000, 10000100];
  function wgs2lks(lon, lat) {  // skersinė Merkatoriaus projekcija, GRS80, L0 = 24°, k0 = 0,9998, FE = 500 000
    const a = 6378137, f = 1 / 298.257222101, k0 = 0.9998, e2 = f * (2 - f), ep2 = e2 / (1 - e2), d = Math.PI / 180;
    const phi = lat * d, lam = (lon - 24) * d, N = a / Math.sqrt(1 - e2 * Math.sin(phi) ** 2), T = Math.tan(phi) ** 2, C = ep2 * Math.cos(phi) ** 2, A = lam * Math.cos(phi);
    const M = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * phi - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * phi) + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * phi) - (35 * e2 ** 3 / 3072) * Math.sin(6 * phi));
    const x = 500000 + k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep2) * A ** 5 / 120);
    const y = k0 * (M + N * Math.tan(phi) * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep2) * A ** 6 / 720));
    return [x, y];
  }
  const t2ll = (x, y, z) => { const n = 2 ** z; return [x / n * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) * 180 / Math.PI]; };
  if (window.maplibregl && !window.__ovlksProto) {
    window.__ovlksProto = true;
    maplibregl.addProtocol('ovlks', async (params, ac) => {
      const m = params.url.match(/^ovlks:\/\/(.+)\/(\d+)\/(\d+)\/(\d+)$/); const base = 'https://' + m[1], z = +m[2], X = +m[3], Y = +m[4], W = 256;
      const C = [[X, Y], [X + 1, Y], [X, Y + 1], [X + 1, Y + 1]].map(([x, y]) => wgs2lks(...t2ll(x, y, z)));
      const xs = C.map(c => c[0]), ys = C.map(c => c[1]), span = Math.max(...xs) - Math.min(...xs);
      // Talpykloje teisingai sulygiuoti tik 7–9 lygiai (6,6–1,3 m/px): 10–11 lygiuose – kiti lapai, o 0–6 – apžvalginiai, pasislinkę iki 0,5 km.
      // Todėl paveikslas imamas tik iš 7–9 lygių (arčiau – padidinamas), o toli rodomi tik planų rėmeliai (kontūrai).
      const range = L => { const res = LKS_LODS[L]; return { L, res, c0: Math.floor((Math.min(...xs) - LKS_O[0]) / (W * res)), c1: Math.floor((Math.max(...xs) - LKS_O[0]) / (W * res)),
        r0: Math.floor((LKS_O[1] - Math.max(...ys)) / (W * res)), r1: Math.floor((LKS_O[1] - Math.min(...ys)) / (W * res)) }; };
      const n = q => (q.c1 - q.c0 + 1) * (q.r1 - q.r0 + 1);
      let Lw = LKS_LODS.findIndex(r => r <= span / W * 1.4); if (Lw < 0 || Lw > 9) Lw = 9;
      let q = range(Math.max(Lw, 7)), outline = false;
      if (n(q) > 25) { q = range(Math.max(3, Math.min(Lw, 6))); outline = true; if (n(q) > 25) q = range(3); }
      const { L, res, c0, c1, r0, r1 } = q;
      const cv = new OffscreenCanvas((c1 - c0 + 1) * W, (r1 - r0 + 1) * W), ctx = cv.getContext('2d'); let any = false;
      await Promise.all([...Array(r1 - r0 + 1)].flatMap((_, ri) => [...Array(c1 - c0 + 1)].map(async (_, ci) => {
        try { const r = await fetch(`${base}/tile/${L}/${r0 + ri}/${c0 + ci}`, { signal: ac.signal }); if (!r.ok) return;
          const b = await createImageBitmap(await r.blob()); ctx.drawImage(b, ci * W, ri * W); any = true; } catch (e) { if (ac.signal.aborted) throw e; }
      })));
      const out = new OffscreenCanvas(W, W), o = out.getContext('2d');
      if (any) {
        // LKS taškas → stitch pikselis
        const P = ([x, y]) => [(x - LKS_O[0]) / res - c0 * W, (LKS_O[1] - y) / res - r0 * W];
        const [p0, p1, p2] = [P(C[0]), P(C[1]), P(C[2])];  // atitinka išvesties (0,0), (W,0), (0,W)
        // afininė transformacija: stitch → išvestis (atvirkštinė nuo išvesties → stitch)
        const a = (p1[0] - p0[0]) / W, b = (p1[1] - p0[1]) / W, c = (p2[0] - p0[0]) / W, d = (p2[1] - p0[1]) / W, det = a * d - b * c;
        const ia = d / det, ib = -b / det, ic = -c / det, id = a / det;
        o.setTransform(ia, ib, ic, id, -(ia * p0[0] + ic * p0[1]), -(ib * p0[0] + id * p0[1]));
        o.imageSmoothingQuality = 'high'; o.drawImage(cv, 0, 0);
        if (outline) {
          // tik rėmelis: plano ploto kraštas mėlyna linija
          o.setTransform(1, 0, 0, 1, 0, 0); const d = o.getImageData(0, 0, W, W), a = d.data, A = i => a[i * 4 + 3] > 40;
          const e = new Uint8Array(W * W);
          for (let y = 1; y < W - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (A(i) && (!A(i - 1) || !A(i + 1) || !A(i - W) || !A(i + W))) e[i] = 1; }
          for (let i = 0; i < W * W; i++) { const k = i * 4; if (e[i] || (e[i - 1] || e[i + 1]) && A(i)) { a[k] = 30; a[k + 1] = 136; a[k + 2] = 229; a[k + 3] = 255; } else if (A(i)) { a[k] = 30; a[k + 1] = 136; a[k + 2] = 229; a[k + 3] = 38; } else a[k + 3] = 0; }
          o.putImageData(d, 0, 0);
        }
      }
      return { data: await (await out.convertToBlob({ type: 'image/png' })).arrayBuffer() };
    });
  }
  const viaOvx = (u, clip) => u.replace(/^https:\/\//, `ovx://${clip || 'x'}/`);
  const melUrl = slug => `${R}vzf_mel_dr2lt_${slug}/MapServer/export?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=512,512&dpi=96&format=png32&transparent=true&f=image`;
  const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // savivaldybės pavadinimas → Mel_DR2LT paslaugos dalis (naudoja ir projektuotojo paketas)
  window.ltMelSlug = name => { const nm = fold(String(name).split(' ').slice(0, String(name).startsWith('Kazlų') ? 2 : 1).join(' ')).replace(/\s+/g, '_');
    return nm ? MEL_SLUGS.find(x => nm.slice(0, 4) === x.slice(0, 4) && (x !== 'kazlu_ruda' || nm.startsWith('kazlu'))) || null : null; };


  // pakrantės apsaugos juostos ir vandens apsaugos zonos aplink plotą (2D planui, paketams): GetFeatureInfo su geometrija keliuose taškuose
  window.ltWaterSzns = async function (area) {
    const R0 = 20037508.342789244, m = ([lo, la]) => [lo * R0 / 180, Math.log(Math.tan((90 + la) * Math.PI / 360)) * R0 / Math.PI];
    const um = ([x, y]) => [x / R0 * 180, Math.atan(Math.exp(y / R0 * Math.PI)) * 360 / Math.PI - 90];
    const bb = turf.bbox(area), pts = [turf.centroid(area).geometry.coordinates, [bb[0], bb[1]], [bb[2], bb[1]], [bb[2], bb[3]], [bb[0], bb[3]]];
    const res = 4.777, s = res * 256, L = 'apsaugos_zonos_patvirtintos,apsaugos_juostos_patvirtintos', got = new Map();
    await Promise.all(pts.map(async p => {
      const [x, y] = m(p), b = [x - s, y - s, x + s, y + s].join(',');
      const u = `${G}am_uetk_szns?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&LAYERS=${L}&QUERY_LAYERS=${L}&STYLES=&CRS=EPSG:3857&BBOX=${b}&WIDTH=512&HEIGHT=512&I=256&J=256&INFO_FORMAT=application/json&FEATURE_COUNT=30&WITH_GEOMETRY=true&FI_POLYGON_TOLERANCE=40`;
      try { const j = await (await fetch(u)).json(); for (const f of j.features || []) if (f.geometry && !got.has(f.id)) got.set(f.id, f); } catch { }
    }));
    const conv = c => typeof c[0] === 'number' ? um(c) : c.map(conv);
    return [...got.values()].map(f => ({ juosta: /juost/.test(f.id), name: f.properties?.['Paviršinio vandens telkinio pavadinimas'] || '',
      geometry: { type: f.geometry.type, coordinates: conv(f.geometry.coordinates) } }));
  };

  window.Overlays = function ({ map, esc, showCard, beforeLayer }) {
    const on = new Set();
    const before = () => map.getLayer(beforeLayer) ? beforeLayer : undefined;
    // ---- meniu ----
    for (const g of GROUPS) {
      const root = document.querySelector(g.panel); if (!root) continue;
      const h = `<details class="geo-grp ov-grp" id="${g.id}"><summary>${g.title} <span class="geo-n"></span></summary>
        ${g.items.map(it => `<label class="row"><input type="${g.radio ? 'checkbox' : 'checkbox'}" data-ov="${it.id}"> ${esc(it.t)}${it.d ? ` <small>${esc(it.d)}</small>` : ''}</label>`).join('')}</details>`;
      // Gamtoje – prie kitų temų grupių; Istorijoje ir Tinkluose – skydelio gale
      const host = g.panel === '#geoPanel' ? (root.querySelector('#envGrp') || root.querySelector(':scope > .tem-box') || null) : null;
      if (host) host.insertAdjacentHTML('afterend', h); else root.insertAdjacentHTML('beforeend', h);
    }
    const count = g => { const el = document.getElementById(g.id); if (el) el.querySelector('.geo-n').textContent = g.items.some(i => on.has(i.id)) ? `(${g.items.filter(i => on.has(i.id)).length})` : ''; };

    // ---- legenda ----
    const legCache = new Map();
    async function legendHtml(it) {
      if (legCache.has(it.id)) return legCache.get(it.id);
      let h = '';
      try {
        if (it.lks) h = `<p class="ld-txt">Iš toli – mėlyni rėmeliai rodo, kur planų yra; priartinus (nuo ~13 mastelio) rodomas pats planas.</p>`;
        else if (it.klim) h = await klimLegend(it);
        else if (it.leg) h = it.leg;
        else if (it.wms) h = (it.legLayers || it.layers).split(',').map(l => `<img loading="lazy" alt="" src="${it.wms}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetLegendGraphic&FORMAT=image/png&LAYER=${encodeURIComponent(l)}&STYLE=&TRANSPARENT=true&LAYERTITLE=FALSE&ITEMFONTSIZE=18&ITEMFONTCOLOR=%23ECEBE8&SYMBOLWIDTH=13&SYMBOLHEIGHT=8&BOXSPACE=1&SYMBOLSPACE=1.3&LAYERSPACE=1&ICONLABELSPACE=2.6&DPI=96" onload="this.style.width=(this.naturalWidth/2)+'px'">`).join('') + (it.leg2 || '');
        else if (it.arc) {
          const j = await (await fetch(`${it.arc}/MapServer/legend?f=json`)).json();
          const show = it.show ? it.show.split(',').map(Number) : null;
          h = (j.layers || []).filter(l => !show || show.includes(l.layerId)).map(l => `<div class="ov-leg"><b>${esc(l.layerName)}</b>${l.legend.slice(0, 14).map(e => `<span><img alt="" src="data:${e.contentType};base64,${e.imageData}">${esc(e.label || '')}</span>`).join('')}</div>`).join('');
        } else if (it.pts) h = `<div class="ov-leg"><span>${it.ico && window.LtIcons ? LtIcons.html(it.ico, it.col) : `<i style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${it.col};border:2px solid #fff;margin-right:6px"></i>`}${esc(it.t)}</span></div><p class="ld-txt">Paspaudus – aprašymas ir nuorodos. Pavadinimai rodomi priartinus.</p>`;
        else if (it.gj) h = `<label class="row"><input type="checkbox" class="tarp-fill"${tarpFill ? ' checked' : ''}> Spalvinti apskritis</label><div class="ov-leg"><span><i style="display:inline-block;width:18px;height:0;border-top:3px solid #ffb74d;margin-right:6px;vertical-align:middle"></i>apskričių ribos</span><span><i style="display:inline-block;width:18px;height:0;border-top:1px solid #fff3d6;margin-right:6px;vertical-align:middle"></i>valsčių ribos (pavadinimai – priartinus)</span></div><p class="ld-txt">Paspaudus – valsčius ir apskritis. Klaipėdos krašto valsčių duomenyse nėra.</p>`;
        else if (it.pm) h = '<div class="ov-leg"><span><i style="display:inline-block;width:14px;height:10px;border:2px solid #e8590c;margin-right:6px"></i>medžioklės plotų vieneto riba</span></div>';
        else if (it.live === 'aq') h = '<div class="ov-leg">' + EAQI.map((e, i) => `<span><i style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${e[1]};margin-right:6px"></i>${e[2]} (${i ? EAQI[i - 1][0] : 0}${e[0] < 1e8 ? '–' + e[0] : '+'})</span>`).join('') + '</div>';
        else if (it.live === 'tur') h = '<div class="ov-leg">' + Object.entries(T_KIND).filter(([k], i, a) => a.findIndex(x => x[1][0] === T_KIND[k][0]) === i).map(([, v]) => `<span><i style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${v[1]};margin-right:6px"></i>${v[0]}</span>`).join('') + '</div>';
        else if (it.mel) h = '<p class="ld-txt">Žr. „Melioruota žemė ir statiniai“; drenažo linijos – mėlynos, grioviai – žydri.</p>';
      } catch { h = ''; }
      legCache.set(it.id, h); return h;
    }
    async function setLegend(it) {
      if (!window.LegendDock) return;
      const k = 'ov:' + it.id;
      if (!on.has(it.id)) { LegendDock.remove(k); return; }
      const html = await legendHtml(it);
      if (!on.has(it.id)) return;
      LegendDock.set(k, { match: '^ov-' + it.id + '$', title: it.t, off: () => toggle(it.id, false),
        html: (it.subs ? `<div class="ov-subs">${it.subs.map(([l, t]) => `<label class="row"><input type="checkbox" class="ov-sub" data-id="${it.id}" data-l="${l}"${curShow(it).split(',').includes(l) ? ' checked' : ''}> ${esc(t)}</label>`).join('')}</div>` : '') +
          `<div class="ov-legbox">${html}</div><p class="src">Šaltinis: ${esc(it.attr || '')}</p>`, about: it.about });
    }

    // ---- sluoksniai ----
    const gjData = new Map(); let CULT = null;
    window.ltHideModern = () => on.has('tarp');
    let tarpFill = false; try { tarpFill = localStorage.getItem('ltz-tarp-fill') === '1'; } catch { }
    document.addEventListener('change', e => {
      if (!e.target.classList?.contains('ov-sub')) return;
      const it = ITEMS.get(e.target.dataset.id); if (!it) return;
      curShow(it); const set = subSel.get(it.id), l = e.target.dataset.l;
      if (e.target.checked) set.add(l); else if (set.size > 1) set.delete(l); else { e.target.checked = true; return; }
      try { localStorage.setItem('ltz-sub-' + it.id, [...set].join(',')); } catch { }
      map.getSource('ov-' + it.id)?.setTiles([viaOvx(tileUrl(it), it.clip)]);
    });
    document.addEventListener('change', e => {
      if (!e.target.classList?.contains('tarp-fill')) return;
      tarpFill = e.target.checked; try { localStorage.setItem('ltz-tarp-fill', tarpFill ? '1' : '0'); } catch { }
      if (map.getLayer('ov-tarp-f')) map.setLayoutProperty('ov-tarp-f', 'visibility', tarpFill ? 'visible' : 'none');
      legCache.delete('tarp');
    });
    let melSlugs = [];
    function melForView() {
      if (!window.turf) return [];
      const c = map.getCenter(), b = map.getBounds();
      const sav = window.__savFC; if (!sav) return [];
      const bb = turf.bboxPolygon([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]);
      const hits = sav.features.filter(f => { try { return turf.booleanIntersects(f, bb); } catch { return false; } })
        .sort((a, b2) => turf.booleanPointInPolygon([c.lng, c.lat], b2) - turf.booleanPointInPolygon([c.lng, c.lat], a));
      const out = [];
      for (const f of hits) {
        const nm = fold((f.properties.name || f.properties.pavadinimas || '').split(' ').slice(0, f.properties.name?.startsWith('Kazlų') ? 2 : 1).join(' '));
        const s = MEL_SLUGS.find(x => nm.replace(/\s+/g, '_').slice(0, 4) === x.slice(0, 4) && (x !== 'kazlu_ruda' || nm.startsWith('kazlu')));
        if (s && !out.includes(s)) out.push(s);
        if (out.length >= 3) break;
      }
      return out;
    }
    async function ensureSav() {
      if (window.__savFC) return;
      try { window.__savFC = await (await fetch('data/savivaldybes.json')).json(); } catch { }
    }
    function syncMel() {
      if (!on.has('meld')) { for (const s of melSlugs) { if (map.getLayer('ov-meld-' + s)) map.removeLayer('ov-meld-' + s); if (map.getSource('ov-meld-' + s)) map.removeSource('ov-meld-' + s); } melSlugs = []; return; }
      if (map.getZoom() < 13) return;
      const want = melForView();
      for (const s of melSlugs.filter(x => !want.includes(x))) { if (map.getLayer('ov-meld-' + s)) map.removeLayer('ov-meld-' + s); if (map.getSource('ov-meld-' + s)) map.removeSource('ov-meld-' + s); }
      for (const s of want) if (!map.getSource('ov-meld-' + s)) {
        map.addSource('ov-meld-' + s, { type: 'raster', tiles: [viaOvx(melUrl(s))], tileSize: 256, minzoom: 13, maxzoom: 19, attribution: ITEMS.get('meld').attr });
        map.addLayer({ id: 'ov-meld-' + s, type: 'raster', source: 'ov-meld-' + s, minzoom: 13, paint: { 'raster-opacity': 0.9 } }, before());
      }
      melSlugs = want;
    }
    map.on('moveend', () => { if (on.has('meld')) syncMel(); });


    // ---- gyvi sluoksniai: oro kokybė (Open-Meteo / CAMS) ir turizmas (OSM Overpass) ----
    const CITIES = [['Vilnius', 54.687, 25.28], ['Kaunas', 54.898, 23.904], ['Klaipėda', 55.703, 21.144], ['Šiauliai', 55.934, 23.315], ['Panevėžys', 55.734, 24.357],
      ['Alytus', 54.396, 24.046], ['Marijampolė', 54.556, 23.354], ['Mažeikiai', 56.31, 22.34], ['Jonava', 55.074, 24.28], ['Utena', 55.497, 25.6], ['Kėdainiai', 55.288, 23.97],
      ['Telšiai', 55.981, 22.248], ['Tauragė', 55.252, 22.29], ['Ukmergė', 55.245, 24.76], ['Visaginas', 55.594, 26.43], ['Plungė', 55.911, 21.845], ['Druskininkai', 54.016, 23.97], ['Palanga', 55.918, 21.068], ['Nida', 55.304, 21.005], ['Biržai', 56.2, 24.75]];
    const EAQI = [[20, '#50f0e6', 'labai gera'], [40, '#50ccaa', 'gera'], [60, '#f0e641', 'vidutinė'], [80, '#ff5050', 'prasta'], [100, '#960032', 'labai prasta'], [1e9, '#7d2181', 'itin prasta']];
    const eaqi = v => EAQI.find(e => v <= e[0]) || EAQI[5];
    const AQV = 'european_aqi,pm10,pm2_5,nitrogen_dioxide,ozone';
    async function aqLoad() {
      const u = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${CITIES.map(c => c[1]).join(',')}&longitude=${CITIES.map(c => c[2]).join(',')}&current=${AQV}&timezone=Europe%2FVilnius`;
      const j = await (await fetch(u)).json(); const arr = Array.isArray(j) ? j : [j];
      const fc = { type: 'FeatureCollection', features: CITIES.map((c, i) => { const cur = arr[i]?.current || {}; return { type: 'Feature', geometry: { type: 'Point', coordinates: [c[2], c[1]] },
        properties: { n: c[0], a: Math.round(cur.european_aqi ?? -1), col: eaqi(cur.european_aqi ?? 0)[1], t: cur.time || '' } }; }) };
      if (map.getSource('ov-aq')) map.getSource('ov-aq').setData(fc);
      else {
        map.addSource('ov-aq', { type: 'geojson', data: fc, attribution: ITEMS.get('aq').attr });
        map.addLayer({ id: 'ov-aq', type: 'circle', source: 'ov-aq', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 6, 9, 11, 14], 'circle-color': ['get', 'col'], 'circle-stroke-color': '#1a1a1a', 'circle-stroke-width': 1.2, 'circle-opacity': 0.92 } });
        map.addLayer({ id: 'ov-aq-l', type: 'symbol', source: 'ov-aq', layout: { 'text-field': ['concat', ['get', 'n'], ' ', ['to-string', ['get', 'a']]], 'text-size': 11, 'text-offset': [0, 1.5], 'text-anchor': 'top', 'text-font': ['Noto Sans Regular'] },
          paint: { 'text-color': '#111', 'text-halo-color': '#fff', 'text-halo-width': 1.4 } });
      }
    }
    async function aqCard(ll) {
      const u = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${ll.lat.toFixed(3)}&longitude=${ll.lng.toFixed(3)}&current=${AQV}&timezone=Europe%2FVilnius`;
      const w = `https://api.open-meteo.com/v1/forecast?latitude=${ll.lat.toFixed(3)}&longitude=${ll.lng.toFixed(3)}&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,cloud_cover,snow_depth&wind_speed_unit=ms&timezone=Europe%2FVilnius`;
      const [a, b] = await Promise.all([fetch(u).then(r => r.json()).catch(() => null), fetch(w).then(r => r.json()).catch(() => null)]);
      const c = a?.current || {}, o = b?.current || {}, e2 = eaqi(c.european_aqi ?? 0);
      if (c.european_aqi == null && o.temperature_2m == null) return '<p class="eyebrow">Oro kokybė ir orai dabar</p><p class="hint">Duomenų gauti nepavyko – pabandyk vėliau.</p>';
      const kv = (k, v) => v == null || Number.isNaN(v) ? '' : `<div class="kv"><span>${k}</span><b>${v}</b></div>`;
      return `<p class="eyebrow">Oro kokybė ir orai dabar${c.time ? ' · ' + esc(c.time.replace('T', ' ')) : ''}</p>
        ${c.european_aqi != null ? `<h3><i class="env-dot" style="background:${e2[1]}"></i> Oro kokybė ${e2[2]} <small>(indeksas ${Math.round(c.european_aqi)})</small></h3>` : ''}
        ${kv('KD₁₀', c.pm10 != null ? c.pm10.toFixed(0) + ' µg/m³' : null)}${kv('KD₂,₅', c.pm2_5 != null ? c.pm2_5.toFixed(0) + ' µg/m³' : null)}${kv('NO₂', c.nitrogen_dioxide != null ? c.nitrogen_dioxide.toFixed(0) + ' µg/m³' : null)}${kv('O₃', c.ozone != null ? c.ozone.toFixed(0) + ' µg/m³' : null)}
        ${kv('Temperatūra', o.temperature_2m != null ? o.temperature_2m.toFixed(1) + ' °C' : null)}${kv('Vėjas', o.wind_speed_10m != null ? o.wind_speed_10m.toFixed(1) + ' m/s' : null)}${kv('Krituliai (val.)', o.precipitation != null ? o.precipitation + ' mm' : null)}${kv('Debesuotumas', o.cloud_cover != null ? o.cloud_cover + ' %' : null)}${kv('Sniego danga', o.snow_depth ? Math.round(o.snow_depth * 100) + ' cm' : null)}
        <p class="src">${esc(ITEMS.get('aq').attr)}. Modeliuotos vertės (~10 km gardelė).</p>`;
    }
    let aqTimer = null;
    // turizmas: Overpass užklausa pagal z10 plyteles (talpykla), vienu metu – iki 4 plytelių
    const turCache = new Map(); let turBusy = false;
    const T_KIND = { camp_site: ['Kempingas, stovyklavietė', '#2b8a3e'], caravan_site: ['Kemperių aikštelė', '#2b8a3e'], picnic_site: ['Poilsiavietė', '#5c940d'], viewpoint: ['Apžvalgos vieta', '#e67700'], tower: ['Apžvalgos bokštas', '#d9480f'], alpine_hut: ['Pastogė', '#5c940d'], wilderness_hut: ['Pastogė', '#5c940d'], shelter: ['Pastogė', '#5c940d'], trail: ['Pažintinis, turistinis takas', '#ae3ec9'] };
    async function turLoad() {
      if (!on.has('tur') || map.getZoom() < 9.5 || turBusy) return;
      const z = 10, b = map.getBounds(), n = 2 ** z;
      const tx = lo => Math.floor((lo + 180) / 360 * n), ty = la => { const r = la * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n); };
      const tiles = []; for (let x = tx(b.getWest()); x <= tx(b.getEast()); x++) for (let y = ty(b.getNorth()); y <= ty(b.getSouth()); y++) tiles.push([x, y]);
      const need = tiles.filter(([x, y]) => !turCache.has(x + '/' + y)).slice(0, 4);
      turBusy = true;
      try {
        for (const [x, y] of need) {
          const lo = v => v / n * 360 - 180, la = v => Math.atan(Math.sinh(Math.PI * (1 - 2 * v / n))) * 180 / Math.PI;
          const bb = `${la(y + 1)},${lo(x)},${la(y)},${lo(x + 1)}`;
          const q = `[out:json][timeout:25];(nwr["tourism"~"^(camp_site|caravan_site|picnic_site|viewpoint|alpine_hut|wilderness_hut)$"](${bb});nwr["amenity"="shelter"]["shelter_type"!="public_transport"](${bb});nwr["man_made"="tower"]["tower:type"="observation"](${bb});way["highway"~"^(path|footway|track)$"]["name"~"[Pp]ažintinis|[Tt]akas"](${bb});relation["route"="hiking"](${bb}););out center tags geom;`;
          try {
            const j = await window.ltOverpass(q, 30000);
            turCache.set(x + '/' + y, j.elements || []);
          } catch { turCache.set(x + '/' + y, []); }
        }
      } finally { turBusy = false; }
      const feats = [], seen = new Set();
      for (const els of turCache.values()) for (const el of els) {
        const id = el.type + el.id; if (seen.has(id)) continue; seen.add(id);
        const t = el.tags || {};
        const kind = t.tourism && T_KIND[t.tourism] ? t.tourism : t.man_made === 'tower' ? 'tower' : t.amenity === 'shelter' ? 'shelter' : 'trail';
        const props = { k: kind, n: t.name || '', w: t.website || t.url || '', d: t.description || '', op: t.operator || '', len: t.distance || '' };
        if (kind === 'trail') {
          const lines = el.type === 'way' ? [el.geometry] : (el.members || []).filter(m => m.type === 'way' && m.geometry).map(m => m.geometry);
          for (const g of lines) if (g?.length > 1) feats.push({ type: 'Feature', properties: props, geometry: { type: 'LineString', coordinates: g.map(p => [p.lon, p.lat]) } });
        } else {
          const c = el.center || (el.lat != null ? { lat: el.lat, lon: el.lon } : null); if (!c) continue;
          feats.push({ type: 'Feature', properties: props, geometry: { type: 'Point', coordinates: [c.lon, c.lat] } });
        }
      }
      const fc = { type: 'FeatureCollection', features: feats };
      if (map.getSource('ov-tur')) map.getSource('ov-tur').setData(fc);
      else {
        map.addSource('ov-tur', { type: 'geojson', data: fc, attribution: ITEMS.get('tur').attr });
        map.addLayer({ id: 'ov-tur-ln', type: 'line', source: 'ov-tur', filter: ['==', ['geometry-type'], 'LineString'], paint: { 'line-color': '#ae3ec9', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.2, 15, 3], 'line-dasharray': [2, 1.2] } }, before());
        map.addLayer({ id: 'ov-tur', type: 'circle', source: 'ov-tur', filter: ['==', ['geometry-type'], 'Point'],
          paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 4, 15, 7], 'circle-color': ['match', ['get', 'k'], ...Object.entries(T_KIND).flatMap(([k, v]) => [k, v[1]]), '#666'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 } });
        map.addLayer({ id: 'ov-tur-l', type: 'symbol', source: 'ov-tur', minzoom: 12, filter: ['==', ['geometry-type'], 'Point'], layout: { 'text-field': ['get', 'n'], 'text-size': 11, 'text-offset': [0, 1.1], 'text-anchor': 'top', 'text-font': ['Noto Sans Regular'], 'text-optional': true },
          paint: { 'text-color': '#2b2b2b', 'text-halo-color': '#fff', 'text-halo-width': 1.3 } });
        const TI = { camp_site: 'tent', caravan_site: 'caravan', picnic_site: 'picnic-table', viewpoint: 'binoculars', tower: 'building-lighthouse', alpine_hut: 'home', wilderness_hut: 'home', shelter: 'home' };
        if (window.LtIcons) { LtIcons.attach(map, 'ov-tur', { kinds: Object.fromEntries(Object.entries(TI).filter(([k]) => T_KIND[k]).map(([k, n]) => [k, [n, T_KIND[k][1]]])) }); map.setLayoutProperty('ov-tur-l', 'text-offset', [0, 1.4]); }
      }
      if (need.length && tiles.some(([x, y]) => !turCache.has(x + '/' + y))) setTimeout(turLoad, 400);
    }
    map.on('moveend', () => { if (on.has('tur')) turLoad(); });
    function liveOn(it, v) {
      const ids = it.live === 'aq' ? ['ov-aq', 'ov-aq-l'] : ['ov-tur', 'ov-tur-ln', 'ov-tur-l'];
      if (!v) { ids.forEach(l => map.getLayer(l) && map.setLayoutProperty(l, 'visibility', 'none')); if (it.live === 'aq') { clearInterval(aqTimer); aqTimer = null; } return; }
      ids.forEach(l => map.getLayer(l) && map.setLayoutProperty(l, 'visibility', 'visible'));
      if (it.live === 'aq') { aqLoad().catch(er => console.warn('oro kokybė', er)); aqTimer ||= setInterval(() => aqLoad().catch(() => { }), 20 * 60 * 1000); }
      else turLoad();
    }

    // ---- klimatas (data/klimatas/) ----
    let KIX = null; const klimIndex = () => KIX || (KIX = fetch('data/klimatas/index.json?v=' + (window.APP_V || '')).then(r => r.json()));
    let KGRID = null; const klimGrid = () => KGRID || (KGRID = fetch('data/klimatas/tinklelis.json?v=' + (window.APP_V || '')).then(r => r.json()));
    const klimFmt = (v, d) => Number(v).toLocaleString('lt-LT', { minimumFractionDigits: d, maximumFractionDigits: d });
    async function klimAdd(it, id) {
      const [ix, j] = await Promise.all([klimIndex(), fetch('data/klimatas/' + it.klim + '.json?v=' + (window.APP_V || '')).then(r => r.json())]);
      const m = ix.vars[it.klim]; if (map.getLayer(id)) return;
      map.addSource(id, { type: 'geojson', data: j, attribution: it.attr });
      map.addLayer({ id, type: 'fill', source: id, filter: ['has', 'b'], paint: { 'fill-color': ['match', ['get', 'b'], ...m.colors.flatMap((c, i) => [i, c]), '#888'], 'fill-opacity': it.opacity ?? 0.72, 'fill-antialias': false } }, before());
      map.addLayer({ id: id + '-vl', type: 'line', source: id, filter: ['has', 'l'], paint: { 'line-color': 'rgba(255,255,255,0.6)', 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.4, 12, 1.1] } }, before());
      map.addLayer({ id: id + '-vt', type: 'symbol', source: id, filter: ['has', 'l'], minzoom: 6.5,
        layout: { 'symbol-placement': 'line', 'symbol-spacing': 280, 'text-field': ['number-format', ['get', 'l'], { locale: 'lt-LT', 'min-fraction-digits': m.dec, 'max-fraction-digits': m.dec }],
          'text-size': ['interpolate', ['linear'], ['zoom'], 7, 10, 12, 12.5], 'text-font': ['Noto Sans Medium'], 'text-keep-upright': true },
        paint: { 'text-color': '#fff', 'text-halo-color': 'rgba(20,24,30,.85)', 'text-halo-width': 1.4 } });
      if (!on.has(it.id)) for (const l of [id, id + '-vl', id + '-vt']) map.setLayoutProperty(l, 'visibility', 'none');
    }
    async function klimLegend(it) {
      const m = (await klimIndex()).vars[it.klim], n = m.colors.length, L = m.levels, f = v => klimFmt(v, m.dec);
      const bar = m.colors.map(c => `<i style="flex:1;background:${c}"></i>`).join('');
      const k = Math.ceil(n / 5), lastT = Math.floor(n / k) * k, ticks = L.map((v, i) => (i % k === 0 && (i < n || true)) || (i === n && (n - lastT) / n >= 0.14) ? `<span style="left:${i / n * 100}%">${f(v)}</span>` : '').join('');
      return `<div class="klim-bar">${bar}</div><div class="klim-ticks">${ticks}</div><p class="ld-txt">${esc(m.u)} · Lietuvoje nuo ${klimFmt(m.min, m.dec)} iki ${klimFmt(m.max, m.dec)}. Linijos – kas ${f(L[1] - L[0])} ${esc(m.u)}. Paspausk žemėlapyje – vietos reikšmė.</p>`;
    }
    async function klimValue(key, ll) {
      const g = await klimGrid(), a = g.v[key]; if (!a) return null;
      const fx = (ll.lng - g.lon0) / g.dlon, fy = (ll.lat - g.lat0) / g.dlat, x0 = Math.floor(fx), y0 = Math.floor(fy);
      let s = 0, w = 0;
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= g.nx || y >= g.ny) continue;
        const v = a[y * g.nx + x]; if (v == null) continue;
        const k = (1 - Math.abs(fx - x)) * (1 - Math.abs(fy - y)); s += v * k; w += k;
      }
      return w > 0.05 ? s / w : null;
    }

    function addLayer(it) {
      const id = 'ov-' + it.id;
      if (it.mel) { ensureSav().then(syncMel); return; }
      if (it.live) { liveOn(it, true); return; }
      if (map.getLayer(id)) { map.setLayoutProperty(id, 'visibility', 'visible'); if (it.klim) for (const l of ['-vl', '-vt']) map.setLayoutProperty(id + l, 'visibility', 'visible'); if (it.pm) map.setLayoutProperty(id + '-l', 'visibility', 'visible'); if (it.pts) map.setLayoutProperty(id + '-l', 'visibility', 'visible'); if (it.gj) { for (const l of ['-vl', '-l', '-vt']) map.setLayoutProperty(id + l, 'visibility', 'visible'); map.setLayoutProperty(id + '-f', 'visibility', tarpFill ? 'visible' : 'none'); } if (it.untiled) { const v = untiledView(it); map.getSource(id).updateImage({ url: v.url, coordinates: v.coords }); if (map.getLayer(id + '-v')) { map.setLayoutProperty(id + '-v', 'visibility', 'visible'); const v2 = untiledView(it, it.edgesLayers, 'edges'); map.getSource(id + '-v').updateImage({ url: v2.url, coordinates: v2.coords }); } } return; }
      if (it.klim) { klimAdd(it, id); return; }
      if (it.pts) {
        // kultūros taškai – vienas bendras vektorinis šaltinis; simbolių dydis tolygiai didėja artinant (nemažėja kaip WMS paveiksle)
        if (!map.getSource('ov-cult')) { map.addSource('ov-cult', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }); fetch('data/istorija/kultura.json').then(r => r.json()).then(j => { CULT = j.features; map.getSource('ov-cult').setData(j); }).catch(() => {}); }
        const ks = it.pts.split(',');
        map.addLayer({ id, type: 'circle', source: 'ov-cult', filter: ['in', ['get', 'k'], ['literal', ks]],
          paint: { 'circle-color': it.col, 'circle-radius': ['interpolate', ['linear'], ['zoom'], 6, 3, 10, 5, 14, 8, 17, 10], 'circle-stroke-color': '#fff', 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 6, 0.8, 14, 2], 'circle-opacity': 0.95 } });
        map.addLayer({ id: id + '-l', type: 'symbol', source: 'ov-cult', minzoom: 12, filter: ['in', ['get', 'k'], ['literal', ks]],
          layout: { 'text-field': ['get', 'n'], 'text-size': 11, 'text-font': ['Noto Sans Medium'], 'text-offset': [0, 1.1], 'text-anchor': 'top', 'text-max-width': 12, 'text-optional': true },
          paint: { 'text-color': '#fff', 'text-halo-color': it.col, 'text-halo-width': 1.6 } });
        if (it.ico && window.LtIcons) { LtIcons.attach(map, id, { one: [it.ico, it.col] }); map.setLayoutProperty(id + '-l', 'text-offset', [0, 1.4]); }
        return;
      }
      if (it.gj) {
        // vektoriai: ribos kaip pagrindinių administracinių ribų (aiškios linijos, pavadinimai), spalvinimas – tik pasirinktinai
        map.addSource(id, { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, attribution: it.attr });
        fetch(it.gj).then(r => r.json()).then(j => { gjData.set(it.id, j); map.getSource(id)?.setData(j); }).catch(() => {});
        const PAL = ['#d1495b', '#2e86ab', '#edae49', '#3c9d5d', '#8e5ea2', '#e07a5f', '#00a6a6', '#c0a36e', '#5c6bc0'];
        const colr = ['match', ['get', 'c'], ...PAL.flatMap((c, i) => [i, c]), '#999'];
        map.addLayer({ id: id + '-f', type: 'fill', source: id, filter: ['==', ['get', 'k'], 'a'], layout: { visibility: tarpFill ? 'visible' : 'none' }, paint: { 'fill-color': colr, 'fill-opacity': 0.42 } }, before());
        map.addLayer({ id: id + '-vl', type: 'line', source: id, filter: ['==', ['get', 'k'], 'v'], minzoom: 8.3, paint: { 'line-color': '#fff3d6', 'line-width': ['interpolate', ['linear'], ['zoom'], 7, 0.5, 11, 1.2], 'line-opacity': 0.8 } }, before());
        map.addLayer({ id, type: 'line', source: id, filter: ['==', ['get', 'k'], 'a'], paint: { 'line-color': '#ffb74d', 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 1.6, 11, 3] } }, before());
        map.addLayer({ id: id + '-l', type: 'symbol', source: id, filter: ['==', ['get', 'k'], 'ap'], maxzoom: 9.5,
          layout: { 'text-field': ['upcase', ['get', 'n']], 'text-size': ['interpolate', ['linear'], ['zoom'], 6, 9.5, 9, 13], 'text-font': ['Noto Sans Medium'], 'text-letter-spacing': 0.06, 'symbol-placement': 'point' },
          paint: { 'text-color': '#ffe2b0', 'text-halo-color': '#3a2a10', 'text-halo-width': 1.4 } });
        map.addLayer({ id: id + '-vt', type: 'symbol', source: id, filter: ['==', ['get', 'k'], 'vp'], minzoom: 9,
          layout: { 'text-field': ['get', 'n'], 'text-size': 11, 'text-font': ['Noto Sans Regular'], 'symbol-placement': 'point' },
          paint: { 'text-color': '#fff3d6', 'text-halo-color': '#2a2010', 'text-halo-width': 1.3 } });
        return;
      }
      if (it.pm) {
        map.addSource(id, { type: 'vector', url: 'pmtiles://' + it.pm, attribution: it.attr });
        map.addLayer({ id, type: 'line', source: id, 'source-layer': it.pmLayer, paint: { 'line-color': '#e8590c', 'line-width': ['interpolate', ['linear'], ['zoom'], 7, 0.6, 12, 2] } }, before());
        map.addLayer({ id: id + '-f', type: 'fill', source: id, 'source-layer': it.pmLayer, paint: { 'fill-color': '#e8590c', 'fill-opacity': 0.04 } }, before());
        map.addLayer({ id: id + '-l', type: 'symbol', source: id, 'source-layer': it.pmLayer, minzoom: 10,
          layout: { 'text-field': ['get', 'name'], 'text-size': 11, 'text-font': ['Noto Sans Regular'], 'symbol-placement': 'point' },
          paint: { 'text-color': '#7a2e00', 'text-halo-color': '#fff', 'text-halo-width': 1.4 } });
        return;
      }
      const paint = { 'raster-opacity': it.opacity ?? 0.85, 'raster-fade-duration': 150, ...(it.sat ? { 'raster-saturation': it.sat, 'raster-contrast': 0.12 } : {}) };
      if (it.untiled) {
        // vienas paveikslas visam vaizdui (kaip „netiled“ WMS) – užrašai nesikartoja ir nenukerpami plytelių kraštuose
        const v = untiledView(it);
        map.addSource(id, { type: 'image', url: v.url, coordinates: v.coords });
        map.addLayer({ id, type: 'raster', source: id, minzoom: it.minz || 0, paint }, before());
        if (it.edgesLayers) { const v2 = untiledView(it, it.edgesLayers, 'edges'); map.addSource(id + '-v', { type: 'image', url: v2.url, coordinates: v2.coords }); map.addLayer({ id: id + '-v', type: 'raster', source: id + '-v', paint: { 'raster-opacity': 0.9, 'raster-fade-duration': 150 } }, before()); }
        return;
      }
      const z = it.fixz;
      map.addSource(id, { type: 'raster', tiles: [it.lks ? 'ovlks://' + it.lks.replace(/^https:\/\//, '') + '/{z}/{x}/{y}' : viaOvx(tileUrl(it), it.clip)], tileSize: 256, minzoom: z || 0, maxzoom: z || it.maxz || 19, attribution: it.attr });
      map.addLayer({ id, type: 'raster', source: id, minzoom: z ? z - 0.01 : (it.minz || 0), paint: { 'raster-opacity': it.opacity ?? 0.85, 'raster-fade-duration': 150, ...(it.sat ? { 'raster-saturation': it.sat, 'raster-contrast': 0.12 } : {}) } }, before());
    }
    function untiledView(it, layers = it.layers, clip = it.clip) {
      const R0 = 20037508.342789244, mx = lo => lo * R0 / 180, my = la => Math.log(Math.tan((90 + Math.max(-85, Math.min(85, la))) * Math.PI / 360)) * R0 / Math.PI;
      const b = map.getBounds(), dx = (b.getEast() - b.getWest()) * 0.1, dy = (b.getNorth() - b.getSouth()) * 0.1;
      const w = b.getWest() - dx, e = b.getEast() + dx, s0 = Math.max(-85, b.getSouth() - dy), n = Math.min(85, b.getNorth() + dy);
      const c = map.getCanvas(), k = Math.min(window.devicePixelRatio || 1, 2) * 1.2;
      let W = Math.round(c.clientWidth * k), H = Math.round(c.clientHeight * k); const m = Math.max(W, H) / 2048; if (m > 1) { W = Math.round(W / m); H = Math.round(H / m); }
      const bb = [mx(w), my(s0), mx(e), my(n)].map(v => v.toFixed(1)).join(',');
      const url = `${it.wms}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=${encodeURIComponent(layers)}&STYLES=&CRS=EPSG:3857&BBOX=${bb}&WIDTH=${W}&HEIGHT=${H}&FORMAT=image/png&TRANSPARENT=true`;
      return { url: viaOvx(url, clip), coords: [[w, n], [e, n], [e, s0], [w, s0]] };
    }
    let utT = 0;
    map.on('moveend', () => { clearTimeout(utT); utT = setTimeout(() => {
      for (const idv of on) { const it = ITEMS.get(idv); const src = it?.untiled && map.getSource('ov-' + idv); if (src) { const v = untiledView(it); src.updateImage({ url: v.url, coordinates: v.coords }); }
        const s2 = it?.edgesLayers && map.getSource('ov-' + idv + '-v'); if (s2) { const v2 = untiledView(it, it.edgesLayers, 'edges'); s2.updateImage({ url: v2.url, coordinates: v2.coords }); } }
    }, 250); });
    function hideLayer(it) {
      const id = 'ov-' + it.id;
      if (it.mel) { syncMel(); return; }
      if (it.live) { liveOn(it, false); return; }
      for (const l of [id, id + '-f', id + '-l', id + '-v', id + '-vl', id + '-vt']) if (map.getLayer(l)) map.setLayoutProperty(l, 'visibility', 'none');
    }
    function toggle(idv, v) {
      const it = ITEMS.get(idv); if (!it) return;
      if (v && it.group.radio) for (const o of it.group.items) if (o.id !== idv && on.has(o.id)) toggle(o.id, false);
      if (v) on.add(idv); else on.delete(idv);
      document.querySelectorAll(`[data-ov="${idv}"]`).forEach(el => { el.checked = v; });
      if (v) { addLayer(it); if (it.minz && map.getZoom() < it.minz - 0.5) map.easeTo({ zoom: it.minz + 0.5 }); else if (it.fixz && map.getZoom() < it.fixz - 0.3) map.easeTo({ zoom: it.fixz + 0.2 }); }
      else hideLayer(it);
      count(it.group); setLegend(it);
      if (it.gj) window.syncAdminVisibility?.();
      try { const s = new Set(JSON.parse(sessionStorage.getItem('ltz-ov') || '[]')); v ? s.add(idv) : s.delete(idv); sessionStorage.setItem('ltz-ov', JSON.stringify([...s])); } catch { }
    }
    document.addEventListener('change', e => { const k = e.target.dataset?.ov; if (k) toggle(k, e.target.checked); });

    // ---- informacija paspaudus ----
    const SKIP = /^(OBJECTID|FID|Shape|SHAPE|geometry_|GlobalID|tikrinimas|id$|fid$|OBJECTID_1|Shape_Length|Shape_Area)/i;
    const fmtVal = v => { if (v == null || v === '' || v === 'Null') return ''; const s = String(v);
      if (/^https?:\/\//.test(s)) return `<a href="${esc(s)}" target="_blank" rel="noopener">nuoroda</a>`;
      if (typeof v === 'number' && !Number.isInteger(v)) return v.toLocaleString('lt-LT', { maximumFractionDigits: 2 }); return esc(s); };
    const rows = p => Object.entries(p).filter(([k, v]) => !SKIP.test(k) && fmtVal(v)).slice(0, 14).map(([k, v]) => `<div class="kv"><span>${esc(k.replace(/_/g, ' '))}</span><b>${fmtVal(v)}</b></div>`).join('');
    async function identify(it, e) {
      const R0 = 20037508.342789244, x = e.lngLat.lng * R0 / 180, y = Math.log(Math.tan((90 + e.lngLat.lat) * Math.PI / 360)) * R0 / Math.PI;
      const res = 156543.03392804097 / 2 ** Math.max(map.getZoom(), it.fixz || 0) * 1;  // m/px (512 px – kaip plytelėse)
      if (it.wms) {
        const s = res * 256 / 2, bb = [x - s, y - s, x + s, y + s].join(',');
        const ql = it.layers + (it.edgesLayers ? ',' + it.edgesLayers : '');
        const u = `${it.wms}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&LAYERS=${encodeURIComponent(ql)}&QUERY_LAYERS=${encodeURIComponent(ql)}&STYLES=&CRS=EPSG:3857&BBOX=${bb}&WIDTH=512&HEIGHT=512&I=256&J=256&INFO_FORMAT=application/json&FEATURE_COUNT=4&FI_POINT_TOLERANCE=14&FI_LINE_TOLERANCE=8&FI_POLYGON_TOLERANCE=2`;
        const j = await (await fetch(u)).json();
        return (j.features || []).map(f => f.properties || {});
      }
      if (it.arc) {
        const s = res * 256, ext = [x - s, y - s, x + s, y + s].join(',');
        const u = `${it.arc}/MapServer/identify?f=json&geometry=${x},${y}&geometryType=esriGeometryPoint&sr=3857&mapExtent=${ext}&imageDisplay=512,512,96&tolerance=6&returnGeometry=false&layers=${curShow(it) ? 'visible:' + curShow(it) : 'visible'}`;
        const j = await (await fetch(u)).json();
        return (j.results || []).slice(0, 4).map(r => ({ 'Sluoksnis': r.layerName, ...r.attributes }));
      }
      return [];
    }
    return {
      async click(e) {
        if (on.has('tur') && map.getLayer('ov-tur')) {
          const f = map.queryRenderedFeatures([[e.point.x - 6, e.point.y - 6], [e.point.x + 6, e.point.y + 6]], { layers: ['ov-tur', 'ov-tur-ln'] })[0];
          if (f) { const p = f.properties; showCard(`<p class="eyebrow">${esc(T_KIND[p.k]?.[0] || 'Turizmo objektas')}</p><h3>${esc(p.n || T_KIND[p.k]?.[0] || '')}</h3>${rows({ 'Aprašymas': p.d, 'Valdytojas': p.op, 'Ilgis': p.len, 'Svetainė': p.w })}<p class="src">${esc(ITEMS.get('tur').attr)}</p>`); }
        }
        if (on.has('aq')) { const slot = 'aqSlot' + Date.now(); showCard(`<div id="${slot}"><p class="load">Ieškoma oro kokybės…</p></div>`); aqCard(e.lngLat).then(h => { const el = document.getElementById(slot); if (el) el.innerHTML = h; }); }
        const kl = [...on].map(k => ITEMS.get(k)).find(it => it?.klim);
        if (kl) {
          const [v, ix] = await Promise.all([klimValue(kl.klim, e.lngLat), klimIndex()]); const m = ix.vars[kl.klim];
          if (v != null) showCard(`<p class="eyebrow">Klimatas (1970–2000 m. vidurkis)</p><h3>${esc(m.t)}</h3><p class="klim-val"><b>${klimFmt(v, m.dec + (m.dec < 2 ? 1 : 0))}</b> ${esc(m.u)}</p><p class="hint">Lietuvoje nuo ${klimFmt(m.min, m.dec)} iki ${klimFmt(m.max, m.dec)} ${esc(m.u)}. Apytikslė reikšmė iš ~1 km tinklelio.</p><p class="src">Šaltinis: ${esc(kl.attr)}</p>`);
        }
        const act = [...on].map(k => ITEMS.get(k)).filter(it => !it.mel && !it.live && !(it.group.id === 'ovClimate' || it.group.id === 'ovOld'));
        if (!act.length) return on.has('aq') || on.has('tur') || !!kl;
        // medžioklės plotai – vektoriniai: iš karto
        const pmHits = act.filter(it => it.pm).flatMap(it => map.getLayer('ov-' + it.id + '-f') ? map.queryRenderedFeatures(e.point, { layers: ['ov-' + it.id + '-f'] }).slice(0, 1).map(f => ({ it, p: f.properties })) : []);
        for (const h of pmHits) showCard(`<p class="eyebrow">${esc(h.it.t)}</p><h3>${esc(h.p.name || 'Medžioklės plotų vienetas')}</h3>${rows({ 'Naudotojas': h.p.company_name, 'Naudotojo kodas': h.p.company_code })}<p class="src">${esc(h.it.attr)}</p>`);
        for (const it of act.filter(it => it.pts)) {
          const f = map.getLayer('ov-' + it.id) && map.queryRenderedFeatures([[e.point.x - 7, e.point.y - 7], [e.point.x + 7, e.point.y + 7]], { layers: ['ov-' + it.id] })[0];
          if (!f) continue; const p = f.properties; pmHits.push(1);
          const KN = { muz: 'Muziejus', pil: 'Piliakalnis', rel: 'Religinis paveldas', hol: 'Holokausto žudynių vieta', get: 'Getas' };
          const short = t => t && t.length > 260 ? `<span class="ov-short">${esc(t.slice(0, 250).replace(/\s\S*$/, ''))}… </span><details class="ov-more" ontoggle="this.previousElementSibling.hidden=this.open"><summary>Skaityti visą</summary>${esc(t)}</details>` : esc(t || '');
          const wq = encodeURIComponent((p.n || '') + (p.k === 'pil' ? ' piliakalnis' : ''));
          showCard(`<p class="eyebrow">${KN[p.k] || esc(it.t)}</p><h3>${esc(p.n || KN[p.k])}</h3>${p.d ? `<p class="ov-desc">${short(p.d)}</p>` : ''}${rows({ 'Adresas': p.a, 'Data': p.date, 'Aukų (apytiksliai)': p.v, 'Telefonas': p.tel })}
            <p class="ov-links">${p.w ? `<a href="${esc(p.w)}" target="_blank" rel="noopener">${p.k === 'hol' || p.k === 'get' ? 'Holokausto atlasas' : 'Svetainė'} ↗</a> · ` : ''}<a href="https://lt.wikipedia.org/w/index.php?search=${wq}" target="_blank" rel="noopener">Vikipedija ↗</a></p><p class="src">${esc(it.attr)}</p>`);
        }
        for (const it of act.filter(it => it.gj)) {
          const pt = turf.point([e.lngLat.lng, e.lngLat.lat]), F = gjData.get(it.id)?.features || [];
          const hit = F.find(f => f.properties.k === 'v' && turf.booleanPointInPolygon(pt, f)) || F.find(f => f.properties.k === 'a' && turf.booleanPointInPolygon(pt, f));
          if (hit) { pmHits.push(1); showCard(`<p class="eyebrow">${esc(it.t)}</p><h3>${esc(hit.properties.k === 'v' ? hit.properties.n + ' valsčius' : hit.properties.n + ' apskritis')}</h3>${rows({ 'Apskritis': hit.properties.k === 'v' ? hit.properties.a + ' apskritis' : '' })}<p class="src">${esc(it.attr)}</p>`); }
        }
        const rem = act.filter(it => !it.pm && !it.gj && !it.pts && map.getZoom() >= (it.fixz ? it.fixz - 0.5 : (it.minz || 0)));
        if (!rem.length) return pmHits.length > 0;
        const slot = 'ovSlot' + Date.now();
        showCard(`<div id="${slot}"><p class="load">Ieškoma…</p></div>`);
        const out = await Promise.all(rem.map(it => identify(it, e).then(r => ({ it, r })).catch(() => ({ it, r: [] }))));
        const el = document.getElementById(slot); if (!el) return true;
        const h = out.filter(o => o.r.length).map(o => `<p class="eyebrow">${esc(o.it.t)}</p>${o.r.map(p => `<div class="ov-card">${rows(p)}</div>`).join('')}<p class="src">${esc(o.it.attr)}</p>`).join('');
        if (!h) { (el.closest('.card-part') || el).remove(); if (!document.querySelector('#cardBody')?.textContent.trim()) document.getElementById('card').hidden = true; return true; }
        el.innerHTML = h;
        return true;
      },
      restore() { try { for (const k of JSON.parse(sessionStorage.getItem('ltz-ov') || '[]')) if (ITEMS.has(k)) toggle(k, true); } catch { } },
      active: () => [...on]
    };
  };
})();
