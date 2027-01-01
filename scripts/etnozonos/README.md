# Kraštovaizdžio etnokultūrinės zonos

Šaltinis – Etninės kultūros globos tarybos skelbiamas žemėlapis „Lietuvos kraštovaizdžio etnokultūrinės zonos“ (paveikslėlis, 2576×1527; į repozitoriją nededamas).

1. `georef.py` – šalies kontūro sutapdinimas (ECC, afininė transformacija LKS94) → `geo.json`.
2. `classify.py` – pikselių klasifikavimas pagal 20 pozonių spalvų; raudona brūkšniuotė atskirai.
3. `build.py` – užpildymas suliejimu, didžiausia dalis kiekvienai pozonei, vektorizavimas, apkarpymas Lietuvos kontūru; Ia = Neringos savivaldybė; Visagino kraštas – IVb.
4. `out.py` – `data/tem/etnozonos.gz.json` (k, z, n) ir `data/tem/etnozonos-a.gz.json` (aukštaitėjimo arealai).

Tikslumas – keli kilometrai. Rodoma istorijos meniu (themes.js, `etz`, `etza`).
