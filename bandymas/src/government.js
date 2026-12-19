// Valdžia ir finansai kortelėse: savivaldybės taryba (VRK, 2023 m. rinkimai) ir biudžetas (VDA),
// valstybei – Seimas (VRK, 2024 m. rinkimai) ir valdžios sektoriaus finansai (VDA).
// Duomenys: data/tarybos.json (scripts/tarybos-vrk.py), data/finansai.json (scripts/finansai.py).
window.Government = (() => {
  let tarybos = null, fin = null;
  const load = () => Promise.all([
    tarybos || fetch('data/tarybos.json').then(r => r.json()).then(j => (tarybos = j)).catch(() => null),
    fin || fetch('data/finansai.json').then(r => r.json()).then(j => (fin = j)).catch(() => null)]);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const seatsWord = n => (n % 10 === 1 && n % 100 !== 11) ? 'vieta' : (n % 10 === 0 || (n % 100 >= 11 && n % 100 <= 19)) ? 'vietų' : 'vietos';
  const nf = (v, d = 0) => v == null ? '–' : Number(v).toLocaleString('lt-LT', { minimumFractionDigits: d, maximumFractionDigits: d });

  // partijų spalvos (pagal pavadinimo dalį); komitetai ir kiti – pilki atspalviai
  const PC = [['socialdemokrat', '#d7191c'], ['Tėvynės sąjung', '#0b8f8a'], ['Centro dešinės koalicija', '#0b8f8a'], ['Nemuno', '#1f3a93'],
    ['Vardan Lietuvos', '#7b4fb0'], ['Liberalų sąjūd', '#f28e1c'], ['valstiečių', '#3a9d23'], ['lenkų rinkimų', '#a0522d'],
    ['Laisvės partija', '#e75ca7'], ['Laisvė ir teisingumas', '#90a4ae'], ['Nacionalinis susivienijimas', '#5d4037'], ['Darbo partija', '#00838f'],
    ['Krikščionių sąjunga', '#9e9d24'], ['regionų partija', '#26a69a'], ['žaliųjų partija', '#66bb6a'], ['Tautos ir teisingumo', '#795548'],
    ['Išsikėlė pats', '#b0b0b0']];
  const OTHER = ['#6d7b8d', '#8d7b6d', '#7b8d6d', '#8d6d85', '#6d8d89', '#9a8f5a'];
  function colors(names) {
    let k = 0; const m = {};
    for (const n of names) { const hit = PC.find(([s]) => n.toLowerCase().includes(s.toLowerCase())); m[n] = hit ? hit[1] : OTHER[k++ % OTHER.length]; }
    return m;
  }
  // vietų juosta: po kvadratėlį kiekvienam mandatui
  const seatsBar = (groups, col) => `<div class="seats">${groups.map(g => `<i style="background:${col[g.name]}" title="${esc(g.name)}: ${g.seats}"></i>`.repeat(g.seats)).join('')}</div>`;
  const shortName = n => n.replace(/^Politinis komitetas\s*/, 'Komitetas ').replace(/^Politinė partija\s*/, '').replace('Tėvynės sąjunga-Lietuvos krikščionys demokratai', 'Tėvynės sąjunga-LKD');

  function partyList(groups, col, members) {
    return groups.map(g => `<details class="party"><summary><i style="background:${col[g.name]}"></i><span>${esc(shortName(g.name))}</span><b>${g.seats}</b></summary>
      <p class="members">${members(g).map(esc).join(', ')}</p></details>`).join('');
  }

  function councilHtml(name, key = 'councils') {
    const c = tarybos?.[key]?.[name]; if (!c) return '';
    const when = key === 'councils2019' ? 'Išrinkta 2019-03-03 (VRK).' : 'Išrinkta 2023-03-05 (VRK).';
    const col = colors(c.lists.map(l => l.name));
    return `<section class="gov"><p class="el-h">Savivaldybės taryba <small>· ${c.seats} ${seatsWord(c.seats)}</small></p>
      ${seatsBar(c.lists, col)}${partyList(c.lists, col, l => l.members || [])}
      <p class="hint">${when} Vėlesni mandatų perėmimai ir koalicijų pokyčiai neatspindėti. Paspausk sąrašą – matysi narius.</p></section>`;
  }

  // horizontalios juostos: [pavadinimas, reikšmė]
  function bars(items, total, unit, digits = 0) {
    const max = Math.max(...items.map(i => i[1]));
    return `<div class="fbars">${items.map(([n, v]) => `<div class="fbar"><span>${esc(n)}</span><em style="width:${(v / max * 100).toFixed(1)}%"></em><b>${nf(v, digits)} ${unit}<small> · ${nf(v / total * 100, 0)} %</small></b></div>`).join('')}</div>`;
  }
  const EXP_ORDER = ['Švietimas', 'Socialinė apsauga', 'Ekonomika', 'Poilsis, kultūra ir religija', 'Bendros valstybės paslaugos', 'Būstas ir komunalinis ūkis',
    'Sveikatos apsauga', 'Aplinkos apsauga', 'Gynyba', 'Viešoji tvarka ir visuomenės apsauga'];
  const EXP_LT = { 'Ekonomika': 'Ekonomika (keliai, transportas ir kt.)', 'Bendros valstybės paslaugos': 'Valdymas, skolos palūkanos', 'Būstas ir komunalinis ūkis': 'Būstas ir komunalinis ūkis' };

  function budgetHtml(name, pop) {
    const b = fin?.sav?.[name]; if (!b) return '';
    const years = Object.keys(b.exp).sort(); const y = years[years.length - 1];
    const e = b.exp[y], r = b.rev[y] || {};
    const tot = e['Iš viso'], rev = r['Viso pajamų'];
    const per = pop ? ` · ${nf(tot * 1000 / pop)} € vienam gyventojui` : '';
    const items = EXP_ORDER.filter(k => e[k] > 0).map(k => [EXP_LT[k] || k, e[k] / 1000]).sort((a, b) => b[1] - a[1]);
    const revItems = [['Gyventojų pajamų mokestis', r['Gyventojų pajamų mokestis']], ['Dotacijos iš valstybės ir ES', r['Dotacijos']],
      ['Turto mokesčiai', r['Turto mokesčiai']], ['Kitos pajamos', (r['Kitos pajamos'] || 0) + (r['Prekių ir paslaugų mokesčiai'] || 0) + (r['Sandoriai dėl materialiojo ir nematerialiojo turto'] || 0)]]
      .filter(i => i[1] > 0).map(([n, v]) => [n, v / 1000]);
    const trend = years.map(yy => [yy, b.exp[yy]['Iš viso'] / 1000]);
    const tmax = Math.max(...trend.map(t => t[1]));
    return `<section class="gov"><p class="el-h">Biudžetas ${y} m.</p>
      <div class="fsum"><div><span>Išlaidos</span><b>${nf(tot / 1000, 1)} mln. €</b></div><div><span>Pajamos</span><b>${nf(rev / 1000, 1)} mln. €</b></div></div>
      <p class="hint">${per ? per.slice(3) : ''}</p>
      <details class="party" open><summary><span>Kam išleidžiama</span></summary>${bars(items, tot / 1000, 'mln. €', 1)}</details>
      <details class="party"><summary><span>Iš kur pajamos</span></summary>${bars(revItems, rev / 1000, 'mln. €', 1)}</details>
      <details class="party"><summary><span>Išlaidos per ${years.length} metus</span></summary><div class="ftrend">${trend.map(([yy, v]) => `<div title="${yy}: ${nf(v, 1)} mln. €"><em style="height:${(v / tmax * 100).toFixed(0)}%"></em><small>${yy.slice(2)}</small></div>`).join('')}</div></details>
      <p class="hint">Šaltinis: Valstybės duomenų agentūra, savivaldybių biudžetų vykdymas (CC BY 4.0).</p></section>`;
  }

  function seimasHtml() {
    const s = tarybos?.seimas; if (!s) return '';
    const col = colors(s.parties.map(p => p.name));
    return `<section class="gov"><p class="el-h">Seimas <small>· ${s.seats} ${seatsWord(s.seats)}, 2024–2028</small></p>
      ${seatsBar(s.parties, col)}${partyList(s.parties, col, p => p.members.map(m => m.name + (m.district === 'Daugiamandatė' ? '' : ` (${m.district.replace(/^\d+\.\s*/, '')})`)))}
      <p class="hint">Išrinkti 2024 m. spalio rinkimuose (VRK), pagal iškėlusią partiją. Frakcijų ir valdančiosios daugumos pokyčiai po rinkimų neatspindėti. Skliaustuose – vienmandatė apygarda.</p></section>`;
  }

  const COFOG_GOV = ['Socialinė apsauga', 'Sveikatos apsauga', 'Švietimas', 'Ekonomika', 'Bendros valstybės paslaugos', 'Gynyba', 'Viešoji tvarka ir visuomenės apsauga',
    'Poilsis, kultūra ir religija', 'Būstas ir komunalinis ūkis', 'Aplinkos apsauga'];
  function stateFinanceHtml() {
    const g = fin?.gov; if (!g) return '';
    const ys = Object.keys(g.cofog.all).sort(); const y = ys[ys.length - 1]; const c = g.cofog.all[y];
    const tot = c['Iš viso'];
    const fy = Object.keys(g.flows).sort(); const f = g.flows[fy[fy.length - 1]]; const yf = fy[fy.length - 1];
    const items = COFOG_GOV.filter(k => c[k] > 0).map(k => [k === 'Bendros valstybės paslaugos' ? 'Valdymas, skolos palūkanos' : k === 'Ekonomika' ? 'Ekonomika (keliai, transportas ir kt.)' : k, c[k] / 1000]).sort((a, b) => b[1] - a[1]);
    const rev = [['Socialinio draudimo įmokos', f['Socialinio draudimo įmokos']], ['Pajamų ir pelno mokesčiai', f['Pajamų ir pelno mokesčiai']],
      ['PVM', f['PVM']], ['Akcizai ir kiti gaminių mokesčiai', (f['Gaminių mokesčiai (PVM, akcizai ir kt.)'] || 0) - (f['PVM'] || 0)],
      ['Kitos pajamos (ES lėšos ir kt.)', f['Pajamos iš viso'] - f['Socialinio draudimo įmokos'] - f['Pajamų ir pelno mokesčiai'] - (f['Gaminių mokesčiai (PVM, akcizai ir kt.)'] || 0)]]
      .filter(i => i[1] > 0).map(([n, v]) => [n, v / 1000]);
    const bal = f['Perteklius (+) / deficitas (–)'];
    return `<section class="gov"><p class="el-h">Viešieji finansai ${yf} m.</p>
      <div class="fsum"><div><span>Pajamos</span><b>${nf(f['Pajamos iš viso'] / 1000, 1)} mlrd. €</b></div><div><span>Išlaidos</span><b>${nf(f['Išlaidos iš viso'] / 1000, 1)} mlrd. €</b></div>
        <div><span>${bal < 0 ? 'Deficitas' : 'Perteklius'}</span><b>${nf(Math.abs(bal) / 1000, 1)} mlrd. €</b></div></div>
      <details class="party" open><summary><span>Kam išleidžiama (${y} m.)</span></summary>${bars(items, tot / 1000, 'mlrd. €', 1)}</details>
      <details class="party"><summary><span>Iš kur pajamos</span></summary>${bars(rev, f['Pajamos iš viso'] / 1000, 'mlrd. €', 1)}</details>
      <p class="hint">Visa valdžia: valstybės biudžetas, savivaldybės, „Sodra“ ir ligonių kasos kartu (be dvigubo skaičiavimo). Vien centrinės valdžios išlaidos ${y} m. – ${nf(g.cofog.central?.[y]?.['Iš viso'] / 1000, 1)} mlrd. €.
      Šaltinis: Valstybės duomenų agentūra (CC BY 4.0).</p></section>`;
  }

  let hsav = null;
  const loadHist = () => hsav ? Promise.resolve(hsav) : fetch('data/istorija-sav.json?v=' + (window.APP_V || '')).then(r => r.json()).then(j => (hsav = j)).catch(() => null);
  const TERMS = [[1990, 1995, 'Aukščiausiosios Tarybos laikotarpis – savivaldybės dar senosios (rajonai ir miestai)'], [1995, 1997], [1997, 2000], [2000, 2003], [2003, 2007], [2007, 2011], [2011, 2015], [2015, 2019], [2019, 2023], [2023, 2027]];
  function histSavHtml(name, y) {
    const pop = hsav?.pop?.[name] || {}, m = hsav?.mayors?.[name] || {};
    const t = TERMS.find(([a, b]) => y >= a && y < b);
    const py = pop[String(y)], pnow = pop[Object.keys(pop).sort().pop()];
    const rows = [];
    rows.push(`<div class="row"><span>Gyventojai ${y} m. pradžioje</span><b>${py ? nf(py) : 'duomenų nėra'}</b></div>`);
    if (py && pnow && y < 2026) { const ch = (pnow - py) / py * 100; rows.push(`<div class="row"><span>Pokytis iki dabar</span><b>${ch > 0 ? '+' : ''}${nf(ch, 1)} %</b></div>`); }
    let mayor = '', council = '';
    if (t && t[0] >= 2023) { mayor = m.now ? `${esc(m.now.name)} <small>(${esc(m.now.party || '')})</small>` : ''; council = councilHtml(name, 'councils'); }
    else if (t && t[0] === 2019) { mayor = m['2019'] ? `${esc(m['2019'].name)} <small>(${esc(m['2019'].party || '')})</small>` : ''; council = councilHtml(name, 'councils2019'); }
    else if (t && t[0] === 2015) mayor = '<small>pirmieji tiesioginiai merų rinkimai (2015) – duomenys ruošiami</small>';
    else if (t) mayor = '<small>merą rinko taryba – duomenys ruošiami</small>';
    if (mayor) rows.push(`<div class="row"><span>Meras${t ? ` (${t[0]}–${t[1]} m. kadencija)` : ''}</span><b>${mayor}</b></div>`);
    return `<section class="gov hist-sav"><p class="el-h">Istorinis vaizdas · ${y} m.</p>${rows.join('')}${council}
      <p class="hint">Gyventojai – VDA, dabartinėmis savivaldybių ribomis (nuo 1996 m.). Merai ir tarybos – VRK rinkimų rezultatai (nuo 2019 m.).</p></section>`;
  }
  return { load, loadHist, histSavHtml, councilHtml, budgetHtml, seimasHtml, stateFinanceHtml };
})();
