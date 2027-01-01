// Pagrindinių rodiklių kategorijos meniu „Statistika“.
// Kiekvienas rodiklis – viena VDA lentelė (data/stat/t/<t>.json.gz) su parinktu skaidiniu.
//   t       – lentelės kodas
//   sel     – skaidinio reikšmės {stulpelis: reikšmė}; nenurodyti skaidiniai imami „iš viso“
//   unit    – rodomas vienetas (jei nenurodyta – iš lentelės); unitSrc – kurį lentelės vienetą imti, kai jų keli
//   ratio   – dalis procentais: {dim, num, den} (num / den × 100 toje pačioje lentelėje)
//   perPop  – perskaičiuoti tiek gyventojų (pvz. 1000 → „1000 gyv.“), naudojant tų metų gyventojų skaičių
//   change  – 'diff' (pokytis nuo ankstesnio laikotarpio) arba 'pct' (pokytis procentais)
//   scale   – 'div' – skirtinga spalvų skalė (neigiamos raudonos, teigiamos mėlynos)
//   lv      – kuriems lygiams yra duomenų (numatyta: savivaldybės ir apskritys)
window.STAT_POP = { t: 's3r167_m3010214_lt', sel: { gyvenamoji_vietove: 'Miestas ir kaimas' } };
window.STAT_PRESETS = [
  { cat: 'Gyventojai', items: [
    { id: 'gyv', label: 'Gyventojų skaičius', t: 's3r167_m3010214_lt', sel: { gyvenamoji_vietove: 'Miestas ir kaimas' } },
    { id: 'gyvsen', label: 'Gyventojų skaičius pagal seniūnijas (2021 m. surašymas)', custom: 'senpop' },
    { id: 'tankis', label: 'Gyventojų tankis', t: 's3r170_m3010211_2_lt', unit: 'gyv./km²' },
    { id: 'tankis1km', label: 'Tankis detaliau (2021 m. surašymas)', custom: 'grid' },
    { id: 'kaimo', label: 'Kaimo gyventojų dalis', t: 's3r167_m3010214_lt', ratio: { dim: 'gyvenamoji_vietove', num: 'Kaimas', den: 'Miestas ir kaimas' }, unit: '%' },
    { id: 'mediana', label: 'Medianinis amžius', t: 's3r629_m3010217_lt', unit: 'metai' },
    { id: 'd65', label: '65 m. ir vyresnių dalis', t: 's3r0155_m3010203_1_lt', sel: { amzius: '65 ir vyresni' }, unit: '%' },
    { id: 'd14', label: 'Vaikų iki 14 m. dalis', t: 's3r0155_m3010203_1_lt', sel: { amzius: 'Iki 14 metų' }, unit: '%' },
    { id: 'senatve', label: 'Senatvės koeficientas', t: 's3r094_m3010221_lt', unit: '', hint: 'Kiek 65 m. ir vyresnių žmonių tenka 100 vaikų iki 15 m. Daugiau nei 100 – senjorų daugiau nei vaikų.' }
  ]},
  { cat: 'Tautybė, kalba ir tikėjimas', items: [
    { id: 'tau_lt', label: 'Lietuvių dalis (2021 m.)', t: 's3r778_gbs010301_lt', ratio: { dim: 'tautybe', num: 'Lietuviai', den: 'Iš viso pagal tautybę' }, unit: '%' },
    { id: 'tau_pl', label: 'Lenkų dalis (2021 m.)', t: 's3r778_gbs010301_lt', ratio: { dim: 'tautybe', num: 'Lenkai', den: 'Iš viso pagal tautybę' }, unit: '%' },
    { id: 'tau_ru', label: 'Rusų dalis (2021 m.)', t: 's3r778_gbs010301_lt', ratio: { dim: 'tautybe', num: 'Rusai', den: 'Iš viso pagal tautybę' }, unit: '%' },
    { id: 'tau_by', label: 'Baltarusių dalis (2021 m.)', t: 's3r778_gbs010301_lt', ratio: { dim: 'tautybe', num: 'Baltarusiai', den: 'Iš viso pagal tautybę' }, unit: '%' },
    { id: 'tau_ua', label: 'Ukrainiečių dalis (2021 m.)', t: 's3r778_gbs010301_lt', ratio: { dim: 'tautybe', num: 'Ukrainiečiai', den: 'Iš viso pagal tautybę' }, unit: '%' },
    { id: 'tau_pl0', label: 'Lenkų dalis (2001 ir 2011 m.)', t: 's3r778_gbs010302_lt', ratio: { dim: 'tautybe', num: 'Lenkai', den: 'Iš viso pagal tautybę' }, unit: '%' },
    { id: 'tau_ru0', label: 'Rusų dalis (2001 ir 2011 m.)', t: 's3r778_gbs010302_lt', ratio: { dim: 'tautybe', num: 'Rusai', den: 'Iš viso pagal tautybę' }, unit: '%' },
    { id: 'kalb_lt', label: 'Lietuvių gimtoji kalba (2021 m.)', t: 's3r778_gbs010509_lt', ratio: { dim: 'gimtoji_kalba', num: 'Lietuvių', den: 'Iš viso pagal gimtąją kalbą' }, unit: '%' },
    { id: 'kalb_en', label: 'Moka anglų kalbą (2021 m.)', t: 's3r778_gbs010510_lt', ratio: { dim: 'kitu_kalbu_mokejimas', num: 'Anglų', den: 'Iš viso pagal kitų kalbų mokėjimą' }, unit: '%', hint: 'Dalis gyventojų, nurodžiusių, kad moka anglų kalbą (be gimtosios). Vienas žmogus gali nurodyti kelias kalbas.' },
    { id: 'kalb_ru', label: 'Moka rusų kalbą (2021 m.)', t: 's3r778_gbs010510_lt', ratio: { dim: 'kitu_kalbu_mokejimas', num: 'Rusų', den: 'Iš viso pagal kitų kalbų mokėjimą' }, unit: '%' },
    { id: 'rel_kat', label: 'Romos katalikai (2001, 2011, 2021 m.)', t: 's3r778_gbs010306_1_lt', ratio: { dim: 'religija', num: 'Romos katalikų', den: 'Iš viso pagal religiją' }, unit: '%' },
    { id: 'rel_orto', label: 'Stačiatikiai (2001, 2011, 2021 m.)', t: 's3r778_gbs010306_1_lt', ratio: { dim: 'religija', num: 'Stačiatikių (ortodoksų)', den: 'Iš viso pagal religiją' }, unit: '%' },
    { id: 'rel_ne', label: 'Nepriklauso jokiai religijai (2001, 2011, 2021 m.)', t: 's3r778_gbs010306_1_lt', ratio: { dim: 'religija', num: 'Nė vienai', den: 'Iš viso pagal religiją' }, unit: '%' }
  ]},
  { cat: 'Gimstamumas', items: [
    { id: 'gim', label: 'Gimusieji', t: 's3r180_m3010501_1_lt', unit: 'asm.' },
    { id: 'gim1000', label: 'Gimusieji 1000 gyventojų', t: 's3r692_m3010501_2_lt', unit: '‰' },
    { id: 'suminis', label: 'Vaikų skaičius vienai moteriai', t: 's3r484_m3010510_1_lt', unit: 'vaikų', lv: ['apskritys'] },
    { id: 'jaunos', label: 'Gimę jaunoms motinoms (15–19 m.)', t: 's3r0161_m3010518_lt', sel: { motinos_amzius: '15–19' }, unit: '‰' }
  ]},
  { cat: 'Gyventojų kaita ir migracija', items: [
    { id: 'pokytis', label: 'Gyventojų pokytis per metus', t: 's3r167_m3010214_lt', sel: { gyvenamoji_vietove: 'Miestas ir kaimas' }, change: 'diff', unit: 'asm.', scale: 'div' },
    { id: 'pokytisp', label: 'Gyventojų pokytis per metus, %', t: 's3r167_m3010214_lt', sel: { gyvenamoji_vietove: 'Miestas ir kaimas' }, change: 'pct', unit: '%', scale: 'div' },
    { id: 'mir', label: 'Mirusieji', t: 's3r304_m3010601_1_lt', unit: 'asm.' },
    { id: 'mir1000', label: 'Mirusieji 1000 gyventojų', t: 's3r694_m3010601_2_lt', unit: '‰' },
    { id: 'natkaita', label: 'Natūrali kaita (gimę – mirę)', t: 's3r336_m3010501_1_lt', unit: 'asm.', scale: 'div' },
    { id: 'natkaita1000', label: 'Natūrali kaita 1000 gyventojų', t: 's3r695_m3010501_2_lt', unit: '‰', scale: 'div' },
    { id: 'netomig', label: 'Neto migracija (atvyko – išvyko)', t: 's3r847_m3020101_lt', unit: 'asm.', scale: 'div' },
    { id: 'netotarpt', label: 'Neto tarptautinė migracija 1000 gyv.', t: 's3r756_m3020118_lt', unit: '‰', scale: 'div' },
    { id: 'imigr', label: 'Imigrantai', t: 's3r198_m3020101_lt', unit: 'asm.' },
    { id: 'emigr', label: 'Emigrantai', t: 's3r106_m3020101_lt', unit: 'asm.' }
  ]},
  { cat: 'Ekonomika ir pajamos', items: [
    { id: 'du', label: 'Vidutinis darbo užmokestis (bruto)', t: 's3r0050_m3060838_1_lt', sel: { tipas: 'Bruto', sektorius: 'Šalies ūkis su individualiosiomis įmonėmis' }, unit: '€/mėn.' },
    { id: 'duneto', label: 'Vidutinis darbo užmokestis (neto)', t: 's3r0050_m3060838_1_lt', sel: { tipas: 'Neto', sektorius: 'Šalies ūkis su individualiosiomis įmonėmis' }, unit: '€/mėn.' },
    { id: 'pajamos', label: 'Disponuojamosios pajamos vienam žmogui', t: 's3r585_m3080104_lt', sel: { disponuojamosios_pajamos: 'Piniginės ir natūrinės pajamos' }, unitSrc: 'vienam namų ūkio nariui, EUR', unit: '€/mėn.', lv: ['apskritys'] },
    { id: 'skurdas', label: 'Skurdo rizikos lygis', t: 's3r453_m3080308_lt', unit: '%' },
    { id: 'bvp1', label: 'BVP vienam gyventojui', t: 's7r184_m2110256_2_lt', unitSrc: 'tūkst. EUR', unit: 'tūkst. €', lv: ['apskritys'] },
    { id: 'bvpvid', label: 'BVP vienam gyv., palyginti su vidurkiu', t: 's7r184_m2110256_2_lt', unitSrc: 'Palyginti su šalies vidurkiu, proc.', unit: '% vidurkio', lv: ['apskritys'] },
    { id: 'invest', label: 'Investicijos vienam gyventojui', t: 's8r289_m4040301_2_lt', unit: '€' },
    { id: 'tui', label: 'Užsienio investicijos vienam gyventojui', t: 's7r104_m2030204_2_lt', unit: '€' },
    { id: 'imones', label: 'Veikiančios įmonės 1000 gyventojų', t: 's8r523_m4010112_lt', perPop: 1000, unit: '1000 gyv.' }
  ]},
  { cat: 'Darbas ir socialinė apsauga', items: [
    { id: 'nedarbas', label: 'Nedarbo lygis', t: 's3r347_m3030903_lt', sel: { amzius: '15–74' }, unit: '%', lv: ['apskritys'] },
    { id: 'uzimti', label: 'Užimti gyventojai', t: 's3r532_m3031011_lt', unit: 'tūkst.' },
    { id: 'nedarboism', label: 'Nedarbo išmokų gavėjai 1000 gyv.', t: 's3r0436_m3161601_1_lt', perPop: 1000, unit: '1000 gyv.' },
    { id: 'pensija', label: 'Vidutinė senatvės pensija', t: 's3r574_m3160402_3_lt', sel: { sodros_pensijos_rusis: 'Valstybinio socialinio draudimo senatvės pensija' }, unit: '€/mėn.' },
    { id: 'pasalpa', label: 'Socialinės pašalpos gavėjai 1000 gyv.', t: 's3r0243_m3160702_lt', unit: '1000 gyv.' }
  ]},
  { cat: 'Sveikata', items: [
    { id: 'trukme', label: 'Vidutinė tikėtina gyvenimo trukmė', t: 's3r0433_m3010801_2_lt', sel: { amzius: '0' }, unit: 'metai', lv: ['savivaldybes'] },
    { id: 'trukmev', label: 'Gyvenimo trukmė – vyrai', t: 's3r0433_m3010801_2_lt', sel: { amzius: '0', lytis: 'Vyrai' }, unit: 'metai', lv: ['savivaldybes'] },
    { id: 'trukmem', label: 'Gyvenimo trukmė – moterys', t: 's3r0433_m3010801_2_lt', sel: { amzius: '0', lytis: 'Moterys' }, unit: 'metai', lv: ['savivaldybes'] },
    { id: 'mirt', label: 'Mirtingumas 1000 gyventojų', t: 's3r694_m3010601_2_lt', unit: '‰' }
  ]},
  { cat: 'Švietimas', items: [
    { id: 'mokiniai', label: 'Mokiniai', t: 's3r057_m3110302_3_lt', unit: 'asm.' },
    { id: 'mokiniai1000', label: 'Mokiniai 1000 gyventojų', t: 's3r057_m3110302_3_lt', perPop: 1000, unit: '1000 gyv.' },
    { id: 'darzeliai', label: 'Vaikai darželiuose (1–6 m.), dalis', t: 's3r723_m3110211_2_lt', sel: { amziaus_grupes: '1–6' }, unit: '%' },
    { id: 'darzeliaisk', label: 'Darželių skaičius', t: 's3r195_m3110209_3_lt', unit: 'vnt.' }
  ]},
  { cat: 'Saugumas', items: [
    { id: 'nusik', label: 'Nusikaltimai 100 tūkst. gyv.', t: 's3r816_m3170102_lt', sel: { nusikaltimo_baudziamojo_nusizengimo_rusis: 'Nusikaltimai' }, unit: '100 tūkst. gyv.' },
    { id: 'nuzud', label: 'Nužudymai 100 tūkst. gyv.', t: 's3r816_m3170102_lt', sel: { nusikaltimo_baudziamojo_nusizengimo_rusis: 'Nužudymai' }, unit: '100 tūkst. gyv.' },
    { id: 'smurtas', label: 'Smurtas artimoje aplinkoje', t: 's3r0127_m3170129_1_lt', unitSrc: 'skaičius', perPop: 10000, unit: '10 tūkst. gyv.' },
    { id: 'eismas', label: 'Eismo įvykiai su nukentėjusiais', t: 's5r035_m7030322_1_lt', perPop: 10000, unit: '10 tūkst. gyv.' },
    { id: 'zuvo', label: 'Žuvusieji keliuose', t: 's5r034_m7030322_2_lt', sel: { nukentejusiuju_tipas: 'Žuvusieji' }, unit: 'asm.' }
  ]},
  { cat: 'Būstas ir statyba', items: [
    { id: 'busta', label: 'Pastatyta naujų būstų', t: 's8r047_m4060403_1_lt', sel: { statiniu_pagal_tipa_klasifikatorius_cc_gyvenamieji_pastatai_vieno_ir_dvieju_butu_pastatai: 'Gyvenamieji pastatai, iš viso' }, unit: 'būstų' },
    { id: 'busta1000', label: 'Pastatyta būstų 1000 gyventojų', t: 's8r047_m4060403_1_lt', sel: { statiniu_pagal_tipa_klasifikatorius_cc_gyvenamieji_pastatai_vieno_ir_dvieju_butu_pastatai: 'Gyvenamieji pastatai, iš viso' }, perPop: 1000, unit: '1000 gyv.' },
    { id: 'namai', label: 'Pastatyta individualių namų būstų', t: 's8r047_m4060403_1_lt', sel: { statiniu_pagal_tipa_klasifikatorius_cc_gyvenamieji_pastatai_vieno_ir_dvieju_butu_pastatai: 'Vieno ir dviejų būstų pastatai' }, unit: 'būstų' },
    { id: 'leista', label: 'Leista statyti būstų (ketvirtis)', t: 's8r269_m4060305_2_lt', sel: { statiniu_pagal_tipa_klasifikatorius_cc_gyvenamieji_pastatai_vieno_ir_dvieju_butu_pastatai: 'Gyvenamieji pastatai, iš viso' }, unit: 'būstų' }
  ]},
  { cat: 'Turizmas, transportas, savivaldybės', items: [
    { id: 'auto', label: 'Lengvieji automobiliai 1000 gyv.', t: 's5r086_m7030305_2_lt', unit: '1000 gyv.' },
    { id: 'apgyv', label: 'Apgyvendinimo įstaigos', t: 's8r862_m4090303_4_lt', sel: { apgyvendinimo_tipas: 'Viešbučiai ir panašios laikinos buveinės; poilsiautojų ir kitas trumpalaikis apgyvendinimas; poilsinės transporto priemonės, priekabų aikštelės ir stovyklavietės' }, unit: 'vnt.' },
    { id: 'turistai', label: 'Turistai', t: 's8r867_m4090304_4_lt', sel: { salys_ir_geografines_vietoves: 'IŠ VISO', apgyvendinimo_tipas: 'Viešbučiai ir panašios laikinos buveinės; poilsiautojų ir kitas trumpalaikis apgyvendinimas; poilsinės transporto priemonės, priekabų aikštelės ir stovyklavietės' }, unit: 'asm.' },
    { id: 'uzsturistai', label: 'Užsienio turistai', t: 's8r867_m4090304_4_lt', sel: { salys_ir_geografines_vietoves: 'Užsienio šalys, iš viso', apgyvendinimo_tipas: 'Viešbučiai ir panašios laikinos buveinės; poilsiautojų ir kitas trumpalaikis apgyvendinimas; poilsinės transporto priemonės, priekabų aikštelės ir stovyklavietės' }, unit: 'asm.' },
    { id: 'biudzetas', label: 'Savivaldybės išlaidos vienam gyventojui', t: 's7r248_m2040203_lt', sel: { valstybes_funkciju_klasifikatorius_cofog: 'Iš viso' }, perPop: 1000, unit: '€' },
    { id: 'svietimasb', label: 'Savivaldybės išlaidos švietimui vienam gyv.', t: 's7r248_m2040203_lt', sel: { valstybes_funkciju_klasifikatorius_cofog: 'Švietimas' }, perPop: 1000, unit: '€' }
  ]}
];
