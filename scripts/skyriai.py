#!/usr/bin/env python3
"""Skyrių puslapiai paieškos sistemoms: /istorija/, /rinkimai/, /3d/, /sklypai/, /gamta/, /statistika/.
Kiekvienas – tas pats žemėlapis (kopija iš index.html), bet su savo pavadinimu, aprašu, kanonine nuoroda, matomu įžangos tekstu
ir iškart įjungta sritimi (src/sections.js pagal <html data-section>). Taip pat – bandymo kopijos /bandymas/<skyrius>/ (noindex).
  python3 scripts/skyriai.py bandymas – tik bandymo kopijos (/bandymas/<skyrius>/)
  python3 scripts/skyriai.py viesa    – viešos (/<skyrius>/) ir sitemap.xml; paleisti po „bandymas.py perkelti“ ir versijos pakėlimo"""
import os, re, html as H
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://lt-zemelapis.lt'

SECTIONS = [
  ('istorija', 'Lietuvos istorijos žemėlapis – sienos, valdovai, mūšiai | LT žemėlapis',
   'Interaktyvus Lietuvos istorijos žemėlapis: valstybės sienos nuo Mindaugo iki šių dienų, LDK ir Abiejų Tautų Respublika, gubernijos, tarpukaris, partizanų apygardos, valdovai, pilys ir mūšiai.',
   'Lietuvos istorija žemėlapyje',
   'Pasirink laikotarpį ir matyk, kaip keitėsi Lietuvos sienos – nuo Mindaugo karalystės ir didžiausio LDK išplitimo iki tarpukario, okupacijų ir Nepriklausomybės atkūrimo.',
   ['Valstybės sienos per daugiau nei 700 metų laiko juostoje', 'LDK ir Abiejų Tautų Respublikos vaivadijos, Rusijos imperijos gubernijos', 'Valdovai, sostinės, pilys ir mūšiai su trumpais aprašymais', 'Lietuvos partizanų apygardos 1949 m.']),
  ('rinkimai', 'Rinkimų rezultatai žemėlapyje – Seimas, prezidentas, savivalda | LT žemėlapis',
   'Lietuvos rinkimų rezultatai žemėlapyje pagal apylinkes ir apygardas: Seimo, Prezidento, Europos Parlamento ir savivaldybių tarybų rinkimai 2016–2024 m., aktyvumas ir partijų reitingai.',
   'Rinkimų rezultatai žemėlapyje',
   'Kas laimėjo tavo apylinkėje? Seimo, Prezidento, Europos Parlamento ir savivaldybių rinkimų rezultatai kiekvienoje apylinkėje ir apygardoje.',
   ['Seimo rinkimai 2016, 2020 ir 2024 m.', 'Prezidento rinkimai 2019 ir 2024 m., Europos Parlamento – 2019 ir 2024 m.', 'Savivaldybių tarybų rinkimai 2019 ir 2023 m.', 'Laimėtojai, aktyvumas, partijų reitingai']),
  ('3d', '3D Lietuvos žemėlapis – pastatai, reljefas, LiDAR | LT žemėlapis',
   '3D Lietuvos žemėlapis: visos Lietuvos pastatai trimačiu vaizdu, tikslus LiDAR reljefas ir 3D modelio atsisiuntimas IFC, DXF, OBJ, GLB formatais pasirinktam sklypui ar plotui.',
   '3D Lietuvos žemėlapis',
   'Visos Lietuvos pastatai ir reljefas trimačiu vaizdu. Pakreipk žemėlapį, apžiūrėk miestą ar savo sklypą ir atsisiųsk 3D modelį projektavimui.',
   ['3D pastatai visoje Lietuvoje', '3D reljefas ir tikslus 0,5 m LiDAR paviršius', 'Sklypo ar ploto 3D modelis: IFC (Revit, ArchiCAD), DXF, OBJ, GLB, LandXML', 'Šešėlių ir insoliacijos skaičiavimas']),
  ('sklypai', 'Sklypų žemėlapis – paieška pagal adresą ir kadastro numerį | LT žemėlapis',
   'Žemės sklypų žemėlapis: rask sklypą pagal adresą ar kadastro numerį, pamatyk plotą, paskirtį, planų reglamentus, apsaugos zonas ir atsisiųsk 2D planą (DXF, PDF) bei projektuotojo paketą.',
   'Sklypai ir kadastras',
   'Rask sklypą pagal adresą ar kadastro numerį ir iškart matyk jo plotą, paskirtį, galiojančių planų reglamentus, apsaugos zonas ir reljefą.',
   ['Paieška pagal adresą arba kadastro numerį', 'Sklypo kortelė: plotas, paskirtis, reglamentai, apribojimai', '2D brėžiniai A4–A1 (DXF ir PDF), 3D modelis', 'Projektuotojo paketas su ataskaita ir pjūviais']),
  ('gamta', 'Gamtos žemėlapis – saugomos teritorijos, vanduo, potvyniai, triukšmas | LT žemėlapis',
   'Lietuvos gamtos žemėlapis: saugomos teritorijos ir Natura 2000, vandens telkiniai ir pakrantės, potvynių zonos, žemės danga, miškai, triukšmo žemėlapiai ir oro tarša.',
   'Gamta ir aplinka',
   'Saugomos teritorijos, vandenys, potvynių grėsmė, žemės danga, triukšmas ir oro tarša – viename žemėlapyje, su paaiškinimais paspaudus bet kurią vietą.',
   ['Saugomos teritorijos ir Natura 2000', 'Vandens telkiniai, potvynių grėsmės zonos', 'Žemės danga ir miškai', 'Triukšmo žemėlapiai ir oro tarša']),
  ('statistika', 'Statistikos žemėlapis – savivaldybės ir seniūnijos | LT žemėlapis',
   'Lietuvos statistika žemėlapyje: daugiau nei 1 200 Valstybės duomenų agentūros rodiklių savivaldybėse ir seniūnijose – gyventojai, amžius, pajamos, švietimas, sveikata, būstas.',
   'Statistika žemėlapyje',
   'Daugiau nei 1 200 oficialių rodiklių savivaldybėse ir seniūnijose – palygink regionus vienu žvilgsniu.',
   ['Gyventojų skaičius, tankis ir amžius', 'Pajamos, darbas, švietimas, sveikata', 'Savivaldybių ir seniūnijų lygmuo', 'Rodiklių katalogas su paieška']),
]

def page(base_html, slug, title, desc, h1, lead, items, staging):
    s = base_html
    url = f'{SITE}/{slug}/'
    s = s.replace('<html lang="lt">', f'<html lang="lt" data-section="{slug}">', 1)
    # pradinis adresas – prieš žemėlapiui įrašant savo vaizdą (#zoom/lat/lng), kad žinotume, ar nuoroda jau turėjo vaizdą
    s = s.replace('</title>', '</title>\n<script>window.__ltInitUrl = location.search + location.hash;</script>', 1)
    # santykiniai keliai (src/, vendor/, data/) – nuo svetainės šaknies
    if staging: s = s.replace('<base href="../">', '<base href="../../">', 1)
    else: s = s.replace('<head>', '<head>\n<base href="../">', 1)
    s = re.sub(r'<title>[^<]*</title>', f'<title>{"BANDYMAS – " if staging else ""}{H.escape(title)}</title>', s, count=1)
    s = re.sub(r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{H.escape(desc)}">', s, count=1)
    s = re.sub(r'<meta property="og:title" content="[^"]*">', f'<meta property="og:title" content="{H.escape(title.split(" | ")[0])}">', s, count=1)
    s = re.sub(r'<meta property="og:description" content="[^"]*">', f'<meta property="og:description" content="{H.escape(desc)}">', s, count=1)
    s = re.sub(r'<meta property="og:url" content="[^"]*">', f'<meta property="og:url" content="{url}">', s, count=1)
    s = re.sub(r'<link rel="canonical" href="[^"]*">', f'<link rel="canonical" href="{url}">', s, count=1)
    others = ''.join(f'<a href="{"bandymas/" if staging else ""}{o[0]}/">{H.escape(o[3])}</a>' for o in SECTIONS if o[0] != slug)
    intro = (f'<section id="secIntro" class="sec-intro" aria-labelledby="secH1"><button type="button" class="si-x" aria-label="Suskleisti">×</button>'
             f'<p class="si-eyebrow">Lietuvos žemėlapis</p><h1 id="secH1">{H.escape(h1)}</h1><p>{H.escape(lead)}</p>'
             f'<ul>{"".join(f"<li>{H.escape(i)}</li>" for i in items)}</ul>'
             f'<button type="button" class="si-go">Žiūrėti žemėlapį</button>'
             f'<nav class="si-nav" aria-label="Kiti skyriai"><span>Kiti skyriai:</span> <a href="{"bandymas/" if staging else "./"}">Visas žemėlapis</a>{others}</nav></section>')
    s = s.replace('<body>', '<body>\n' + intro, 1)
    return s

def nav_links(staging):
    pre = 'bandymas/' if staging else ''
    return ('<nav id="secLinks" class="sec-links" aria-label="Žemėlapio skyriai">'
            + ''.join(f'<a href="{pre}{o[0]}/">{H.escape(o[3])}</a>' for o in SECTIONS) + f'<a href="{pre}paketas/">Projektuotojo paketas</a></nav>')

def build(index_path, out_root, staging):
    src = open(index_path).read()
    # pagrindiniame puslapyje – nuorodos į skyrius (paieškos sistemoms ir ekrano skaitytuvams)
    src = re.sub(r'\n?<nav id="secLinks"[^\n]*</nav>', '', src)
    src = src.replace('</header>', '</header>\n' + nav_links(staging), 1)
    open(index_path, 'w').write(src)
    base = re.sub(r'\n?<nav id="secLinks"[^\n]*</nav>', '', src)
    for slug, title, desc, h1, lead, items in SECTIONS:
        d = os.path.join(out_root, slug); os.makedirs(d, exist_ok=True)
        open(os.path.join(d, 'index.html'), 'w').write(page(base, slug, title, desc, h1, lead, items, staging))

def paketas(staging):
    t = open(os.path.join(ROOT, 'scripts', 'paketas.html')).read()
    t = t.replace('{{BASE}}', '../../' if staging else '../').replace('{{P}}', 'bandymas/' if staging else '')
    t = t.replace('{{ROBOTS}}', '<meta name="robots" content="noindex">\n' if staging else '').replace('{{TITLEPRE}}', 'BANDYMAS – ' if staging else '')
    d = os.path.join(ROOT, 'bandymas' if staging else '', 'paketas'); os.makedirs(d, exist_ok=True)
    open(os.path.join(d, 'index.html'), 'w').write(t)

import sys
mode = sys.argv[1] if len(sys.argv) > 1 else ''
if mode == 'bandymas':
    build(os.path.join(ROOT, 'bandymas', 'index.html'), os.path.join(ROOT, 'bandymas'), True); paketas(True)
elif mode == 'viesa':
    build(os.path.join(ROOT, 'index.html'), ROOT, False); paketas(False)
    from datetime import date
    urls = [f'{SITE}/'] + [f'{SITE}/{o[0]}/' for o in SECTIONS] + [f'{SITE}/paketas/']
    open(os.path.join(ROOT, 'sitemap.xml'), 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
      + ''.join(f'  <url><loc>{u}</loc><lastmod>{date.today().isoformat()}</lastmod><changefreq>weekly</changefreq></url>\n' for u in urls) + '</urlset>\n')
else:
    print(__doc__); sys.exit()
print('skyriai:', ', '.join(o[0] for o in SECTIONS), '(' + mode + ')')
