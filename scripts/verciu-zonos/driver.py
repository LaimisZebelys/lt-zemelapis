import json,glob,os,subprocess,unicodedata,sys
from concurrent.futures import ThreadPoolExecutor
fold=lambda s:''.join(c for c in unicodedata.normalize('NFD',s) if unicodedata.category(c)!='Mn').lower()
S=[f['properties']['name'] for f in json.load(open('/home/claude/lt-zemelapis/data/savivaldybes.json'))['features']]
jobs=[]
for f in sorted(glob.glob('/mnt/user-data/uploads/*_sav_2025.pdf')):
    tag=os.path.basename(f).split('-',1)[1].replace('_2025.pdf','')
    if tag in('Vilniaus_m_sav','Valstybes_teritorijos') or os.path.exists(f'{tag}_res.json'): continue
    parts=tag.split('_'); kind={'r':'rajono','m':'miesto'}.get(parts[-2],'') if len(parts)>2 else ''
    stem=fold(' '.join(parts[:-2] if kind else parts[:-1]))
    c=[n for n in S if fold(n).startswith(stem+' ') and (not kind or kind in n) and (kind or ('rajono' not in n and 'miesto' not in n))]
    if not c: c=[n for n in S if fold(n).startswith(stem)]
    jobs.append((f,tag,c[0] if c else None))
for j in jobs: print(j[1],'->',j[2])
sys.stdout.flush()
def run(j):
    f,tag,n=j
    if not n: return f'== {tag}: NO MUNI'
    r=subprocess.run(['timeout','500','python3','muni.py',f,n],capture_output=True,text=True)
    lines=[l for l in (r.stdout+r.stderr).splitlines() if any(k in l for k in ('assigned','paired','rror','prefix'))]
    return f'== {tag} ({n})\n'+'\n'.join(lines[-4:])
with ThreadPoolExecutor(2) as ex:
    for out in ex.map(run,jobs): print(out); sys.stdout.flush()
print('DONE')
