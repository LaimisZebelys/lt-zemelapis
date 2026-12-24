#!/usr/bin/env python3
"""Bandomoji svetainės kopija: <adresas>/bandymas/ – tie patys duomenys (data/, vendor/), bet savas kodas (bandymas/src/).
  python3 scripts/bandymas.py atnaujinti   – nukopijuoja dabartinį kodą (src/, index.html) į bandymas/ (pradėti naują darbą)
  python3 scripts/bandymas.py perkelti     – patikrintą bandymo kodą perkelia į viešą svetainę (bandymas/src → src, index.html)
Darbo tvarka: keičiami failai bandymas/src/ ir bandymas/index.html → įkeliama → patikrinama adresu …/bandymas/ → „perkelti“ → įkeliama.
Pastaba: duomenys (data/) bendri – jų pakeitimai matomi iškart abiejose versijose."""
import os, re, shutil, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); B = os.path.join(ROOT, 'bandymas')
MARK = '<!-- BANDYMAS -->'
# atskiros programėlės: vieša ir bandomoji (savas manifestas, ikona su juosta „BANDYMAS“)
PUB_APP = '<link rel="apple-touch-icon" href="/ikonos/ikona-180.png">\n<link rel="manifest" href="/manifest.webmanifest">\n<meta name="apple-mobile-web-app-title" content="LT žemėlapis">'
STG_APP = '<link rel="apple-touch-icon" href="/ikonos/bandymas-180.png">\n<link rel="manifest" href="/bandymas/manifest.webmanifest">\n<meta name="apple-mobile-web-app-title" content="LT bandymas">'
def to_staging(html):
    html = html.replace('<head>', '<head>\n' + MARK + '\n<base href="../">\n<meta name="robots" content="noindex">', 1)
    html = re.sub(r'(src|href)="src/', r'\1="bandymas/src/', html)
    html = html.replace('<body>', '<body>\n<div id="stagingBadge" style="position:fixed;left:8px;bottom:44px;z-index:60;background:#c1121f;color:#fff;font:600 12px sans-serif;padding:4px 9px;border-radius:6px">BANDYMAS – ne vieša versija</div>', 1)
    html = html.replace(PUB_APP, STG_APP)
    return html.replace('<title>Lietuvos žemėlapis</title>', '<title>BANDYMAS – Lietuvos žemėlapis</title>')
def to_public(html):
    html = html.replace('\n' + MARK + '\n<base href="../">\n<meta name="robots" content="noindex">', '')
    html = re.sub(r'(src|href)="bandymas/src/', r'\1="src/', html)
    html = re.sub(r'\n<div id="stagingBadge"[^\n]*</div>', '', html)
    html = html.replace(STG_APP, PUB_APP)
    return html.replace('<title>BANDYMAS – Lietuvos žemėlapis</title>', '<title>Lietuvos žemėlapis</title>')
cmd = sys.argv[1] if len(sys.argv) > 1 else ''
if cmd == 'atnaujinti':
    shutil.rmtree(os.path.join(B, 'src'), ignore_errors=True); os.makedirs(B, exist_ok=True)
    shutil.copytree(os.path.join(ROOT, 'src'), os.path.join(B, 'src'))
    open(os.path.join(B, 'index.html'), 'w').write(to_staging(open(os.path.join(ROOT, 'index.html')).read()))
    print('bandymas/ atnaujintas iš viešos versijos')
elif cmd == 'perkelti':
    shutil.rmtree(os.path.join(ROOT, 'src')); shutil.copytree(os.path.join(B, 'src'), os.path.join(ROOT, 'src'))
    open(os.path.join(ROOT, 'index.html'), 'w').write(to_public(open(os.path.join(B, 'index.html')).read()))
    print('bandymo versija perkelta į viešą')
else: print(__doc__)
