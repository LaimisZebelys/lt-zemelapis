// Valdžia ir finansai kortelėse: savivaldybės taryba (VRK, 2023 m. rinkimai) ir biudžetas (VDA),
// valstybei – Seimas (VRK, 2024 m. rinkimai) ir valdžios sektoriaus finansai (VDA).
// Duomenys: data/tarybos.json (scripts/tarybos-vrk.py), data/finansai.json (scripts/finansai.py).
window.Government = (() => {
  let tarybos = null, fin = null, vad = null;
  const load = () => Promise.all([
    tarybos || fetch('data/tarybos.json').then(r => r.json()).then(j => (tarybos = j)).catch(() => null),
    vad || fetch('data/vadovybe.json').then(r => r.json()).then(j => (vad = j)).catch(() => null),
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
      <ul class="members">${members(g).map(m => { const k = String(m).match(/^(.*?) \((.+)\)$/); return `<li>${k ? `${esc(k[1])}<small>${esc(k[2])}</small>` : esc(m)}</li>`; }).join('')}</ul></details>`).join('');
  }

  function councilHtml(name, key = 'councils') {
    const c = tarybos?.[key]?.[name]; if (!c) return '';
    const when = key === 'councils2019' ? 'Išrinkta 2019-03-03 (VRK).' : 'Išrinkta 2023-03-05 (VRK).';
    const col = colors(c.lists.map(l => l.name));
    return `<section class="gov"><p class="el-h">Savivaldybės taryba <small>· ${c.seats} ${seatsWord(c.seats)}</small></p>
      ${seatsBar(c.lists, col)}${partyList(c.lists, col, l => l.members || [])}
      <p class="hint">${when} Vėlesni mandatų perėmimai ir koalicijų pokyčiai neatspindėti. Paspausk sąrašą – matysi narius.</p></section>`;
  }

  // Savivaldybės vadovybė: vicemerai, administracijos direktorius ir pavaduotojai (data/vadovybe.json, scripts/vadovybe.py).
  // Partija – ta, kurios sąraše asmuo išrinktas į tarybą 2023 m. (ne dabartinė narystė); valdančioji dauguma – įvertis.
  function leadHtml(name) {
    const v = vad?.sav?.[name]; if (!v) return '';
    const c = tarybos?.councils?.[name], col = c ? colors(c.lists.map(l => l.name)) : {};
    // partija: išrinktas ar tik kandidatavo 2023 m. sąraše; kitaip – „partija nenurodyta“
    const who = x => `<b>${esc(x.name)}</b> <small>${x.list ? `<i class="pdot" style="background:${col[x.list] || '#888'}"></i>${esc(shortName(x.list))} · ${x.elected ? (/[aė]$/.test(x.name.split(' ')[0]) ? 'išrinkta' : 'išrinktas') : 'kandidatavo'} 2023 m.` : 'partija nenurodyta'}</small>`;
    const rows = [];
    if (v.vice?.length) rows.push(`<div class="lead-r"><span>${v.vice.length > 1 ? 'Vicemerai' : 'Vicemeras'}</span><div>${v.vice.map(x => '<div>' + who(x) + '</div>').join('')}</div></div>`);
    if (v.dir) rows.push(`<div class="lead-r"><span>${esc(v.dir.title || 'Administracijos direktorius')}</span><div>${who(v.dir)}</div></div>`);
    if (v.deps?.length) rows.push(`<div class="lead-r"><span>Direktoriaus ${v.deps.length > 1 ? 'pavaduotojai' : 'pavaduotojas'}</span><div>${v.deps.map(x => '<div>' + who(x) + '</div>').join('')}</div></div>`);
    let maj = '';
    if (v.ruling?.length && c) {
      const seats = c.lists.filter(l => v.ruling.includes(l.name)).reduce((s, l) => s + l.seats, 0), half = c.seats / 2;
      maj = `<div class="lead-r"><span>Valdančioji dauguma <small class="lead-q">(įvertis)</small></span><div>${v.ruling.map(n => `<span class="pchip"><i class="pdot" style="background:${col[n] || '#888'}"></i>${esc(shortName(n))}</span>`).join(' ')}
        <small class="lead-n">${seats} iš ${c.seats} vietų${seats > half ? '' : ' – mažiau nei pusė, tikėtina, kad dauguma platesnė'}</small></div></div>`;
    }
    if (!rows.length) return '';
    return `<section class="gov lead"><p class="el-h">Savivaldybės vadovybė</p>${rows.join('')}${maj}
      <p class="hint">Šaltinis – lrvalstybe.lt savivaldybių kontaktai (tikrinta ${esc(vad.checked)}). Partija – 2023 m. savivaldos rinkimų sąrašas (VRK), dabar narystė gali skirtis. Nuo 2023 m. vicemerus skiria meras, jie gali būti ne tarybos nariai. Dauguma – įvertis pagal mero ir vicemerų partijas.${v.url ? ` <a href="${esc(v.url)}" target="_blank" rel="noopener">Savivaldybės svetainė ↗</a>` : ''}</p></section>`;
  }

  // horizontalios juostos: [pavadinimas, reikšmė]
  function bars(items, total, unit, digits = 0) {
    const max = Math.max(...items.map(i => i[1]));
    return `<div class="fbars">${items.map(([n, v]) => `<div class="fbar"><span>${esc(n)}</span><em style="width:${(v / max * 100).toFixed(1)}%"></em><b>${nf(v, digits)} ${unit}<small> · ${nf(v / total * 100, 0)} %</small></b></div>`).join('')}</div>`;
  }
  const EXP_ORDER = ['Švietimas', 'Socialinė apsauga', 'Ekonomika', 'Poilsis, kultūra ir religija', 'Bendros valstybės paslaugos', 'Būstas ir komunalinis ūkis',
    'Sveikatos apsauga', 'Aplinkos apsauga', 'Gynyba', 'Viešoji tvarka ir visuomenės apsauga'];
  const EXP_LT = { 'Ekonomika': 'Ekonomika (keliai, transportas ir kt.)', 'Bendros valstybės paslaugos': 'Valdymas, skolos palūkanos', 'Būstas ir komunalinis ūkis': 'Būstas ir komunalinis ūkis' };

  function budgetHtml(name, pop, { open = false } = {}) {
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
      <details class="party"${open ? ' open' : ''}><summary><span>Kam išleidžiama</span></summary>${bars(items, tot / 1000, 'mln. €', 1)}</details>
      <details class="party"><summary><span>Iš kur pajamos</span></summary>${bars(revItems, rev / 1000, 'mln. €', 1)}</details>
      <details class="party"><summary><span>Išlaidos per ${years.length} metus</span></summary><div class="ftrend">${trend.map(([yy, v]) => `<div title="${yy}: ${nf(v, 1)} mln. €"><em style="height:${(v / tmax * 100).toFixed(0)}%"></em><small>${yy.slice(2)}</small></div>`).join('')}</div></details>
      <p class="hint">Šaltinis: Valstybės duomenų agentūra, savivaldybių biudžetų vykdymas (CC BY 4.0).</p></section>`;
  }

  // Seimo frakcijos dabar (narių skaičiai apytiksliai, pagal lrvalstybe.lt ir Seimo frakcijų sąrašus, 2026-12)
  const FRAK = { asOf: '2026 m. gruodžio', groups: [
    { name: 'Lietuvos socialdemokratų partijos frakcija', seats: 52, gov: true },
    { name: 'Demokratų frakcija „Vardan Lietuvos“', seats: 14, gov: true },
    { name: 'Lietuvos valstiečių, žaliųjų ir krikščioniškų šeimų sąjungos frakcija', seats: 9, gov: true },
    { name: 'Tėvynės sąjungos-Lietuvos krikščionių demokratų frakcija', seats: 28 },
    { name: 'Partijos „Nemuno aušra“ frakcija', seats: 17 },
    { name: 'Liberalų sąjūdžio frakcija', seats: 11 },
    { name: 'Mišri Seimo narių grupė', seats: 10 }],
    gov: 'Vyriausybė – Ministras Pirmininkas Mindaugas Sinkevičius (prisiekė 2026-07-14). Seimo Pirmininkas – Juozas Olekas.' };
  function factionsHtml() {
    const g = FRAK.groups, col = colors(g.map(x => x.name.replace('Lietuvos socialdemokratų', 'socialdemokrat')));
    const c = {}; g.forEach(x => c[x.name] = col[x.name.replace('Lietuvos socialdemokratų', 'socialdemokrat')]);
    c['Mišri Seimo narių grupė'] = '#8a8f98';
    const govS = g.filter(x => x.gov).reduce((a, x) => a + x.seats, 0), all = g.reduce((a, x) => a + x.seats, 0);
    const row = x => `<div class="row"><span><i class="swatch" style="background:${c[x.name]}"></i> ${esc(x.name)}</span><b>${x.seats}</b></div>`;
    return `<section class="gov"><p class="el-h">Valdančioji dauguma ir frakcijos <small>· ${FRAK.asOf} mėn.</small></p>
      ${seatsBar([...g.filter(x => x.gov), ...g.filter(x => !x.gov)], c)}
      <p class="hint" style="margin:6px 0 2px"><b>Dauguma – ${govS} iš ${all}</b> (socialdemokratai, „Vardan Lietuvos“, valstiečiai)</p>${g.filter(x => x.gov).map(row).join('')}
      <p class="hint" style="margin:6px 0 2px"><b>Opozicija ir kiti – ${all - govS}</b></p>${g.filter(x => !x.gov).map(row).join('')}
      <p class="hint">${FRAK.gov} Frakcijų dydžiai apytiksliai, keičiasi Seimo nariams pereinant; tikslūs – lrs.lt. Šaltiniai: lrvalstybe.lt, LRT.</p></section>`;
  }

  function seimasHtml() {
    const s = tarybos?.seimas; if (!s) return '';
    const col = colors(s.parties.map(p => p.name));
    // dabartinė padėtis – frakcijos; 2024 m. rinkimų rezultatas – tik suskleistas narių sąrašas (kad neatrodytų kaip ta pati informacija du kartus)
    return factionsHtml() + `<details class="party gov-sub"><summary><span>Seimo nariai pagal 2024 m. rinkimus</span><b>${s.seats}</b></summary>
      ${partyList(s.parties, col, p => p.members.map(m => m.name + (m.district === 'Daugiamandatė' ? '' : ` (${m.district.replace(/^\d+\.\s*/, '')})`)))}
      <p class="hint">Pagal partiją, kuri iškėlė 2024 m. spalio rinkimuose (VRK); dabartinės frakcijos – aukščiau. Po vardu – vienmandatė apygarda.</p></details>`;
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
      Šaltinis: Valstybės duomenų agentūra (CC BY 4.0).</p></section>` + stateBudgetAreasHtml();
  }

  // Valstybės biudžeto asignavimai pagal veiklos sritis (Finansų ministerija, 2026-10-16; tūkst. €: 2024 faktas, 2025 faktas, 2026 planas, 2027 projektas)
  const VVS = [['Socialinė apsauga ir užimtumas', 5814092, 6651971, 7267582, 7690324], ['Valstybės saugumas ir gynyba', 2521297, 3505045, 4909422, 4951667],
    ['Švietimas, mokslas ir sportas', 2910797, 3323809, 3811136, 4002485], ['Viešieji finansai ir statistika', 1631117, 1840674, 2519524, 2788857],
    ['Sveikata', 1301141, 1558269, 1734416, 1983094], ['Transportas ir ryšiai', 1398715, 1244209, 1372043, 1231947],
    ['Žemės ūkis, kaimo plėtra, žuvininkystė', 1169034, 1298241, 1126552, 1130288], ['Viešasis saugumas (policija, ugniagesiai, pasieniečiai)', 832344, 821660, 882076, 921847],
    ['Aplinka, miškai, klimatas, žemėtvarka', 389424, 427167, 645939, 694530], ['Energetika', 363444, 491966, 913444, 554213],
    ['Ekonomika ir valstybės informaciniai ištekliai', 614788, 730277, 1015104, 510554], ['Kultūra ir visuomenės informavimas', 428453, 463100, 480810, 490155],
    ['Teisingumas', 361126, 363520, 378485, 394503], ['Valstybės valdymas, regioninė politika', 247369, 238809, 313247, 369408], ['Užsienio politika', 130713, 136897, 145661, 164461]];
  function stateBudgetAreasHtml() {
    const tot = VVS.reduce((a, r) => a + r[4], 0), tot26 = VVS.reduce((a, r) => a + r[3], 0);
    const items = VVS.map(r => [r[0], r[4] / 1e6]).sort((a, b) => b[1] - a[1]);
    const ch = VVS.map(r => `<div class="row"><span>${esc(r[0])}</span><b>${(r[4] - r[3]) >= 0 ? '+' : '–'}${nf(Math.abs(r[4] - r[3]) / 1000, 0)} mln. €</b></div>`).join('');
    return `<section class="gov"><p class="el-h">Valstybės biudžetas 2027 m. pagal sritis</p>
      <div class="fsum"><div><span>Asignavimai 2027 m.</span><b>${nf(tot / 1e6, 1)} mlrd. €</b></div><div><span>2026 m. planas</span><b>${nf(tot26 / 1e6, 1)} mlrd. €</b></div></div>
      <details class="party" open><summary><span>Kam skiriama (ministerijų sritys)</span></summary>${bars(items, tot / 1e6, 'mlrd. €', 2)}</details>
      <details class="party"><summary><span>Pokytis, palyginti su 2026 m.</span></summary>${ch}</details>
      <p class="hint">Seimui pateiktas 2027–2029 m. biudžeto projektas (Finansų ministerija, 2026-10); Seimas biudžetą priėmė 2026-12-22, galutinės sumos gali šiek tiek skirtis. Tik valstybės biudžetas – be „Sodros“, ligonių kasų ir savivaldybių.</p></section>`;
  }

  let hsav = null;
  const loadHist = () => hsav ? Promise.resolve(hsav) : fetch('data/istorija-sav.json?v=' + (window.APP_V || '')).then(r => r.json()).then(j => (hsav = j)).catch(() => null);
  const TERMS = [[1990, 1995, 'Aukščiausiosios Tarybos laikotarpis – savivaldybės dar senosios (rajonai ir miestai)'], [1995, 1997], [1997, 2000], [2000, 2003], [2003, 2007], [2007, 2011], [2011, 2015], [2015, 2019], [2019, 2023], [2023, 2027]];
  // 2009–2015 m. rinkimai (data/istorija-sav.json 'old', scripts/rinkimai-2009-2015.py)
  const OLD_T = { tarybos: 'Savivaldybės tarybos rinkimai', prez: 'Prezidento rinkimai', ep: 'Europos Parlamento rinkimai', merai: 'Merų rinkimai' };
  function oldTitle(k) {
    const y = (k.match(/(19|20)\d\d/) || [''])[0], low = k.toLowerCase();
    const kind = Object.keys(OLD_T).find(x => low.includes(x)) || '';
    const round = /(-|_)(2|ii)\b|2tur|turas2|r2/i.test(k) ? ', II turas' : /(-|_)(1|i)\b|1tur|turas1|r1/i.test(k) ? ', I turas' : '';
    return [y, (OLD_T[kind] || k) + round];
  }
  function oldElectionsHtml(name, t) {
    const o = hsav?.old?.[name]; if (!o || !t) return '';
    const ks = Object.keys(o).filter(k => { const y = +oldTitle(k)[0]; return y >= t[0] && y < t[1]; }).sort();
    return ks.map(k => { const [y, tt] = oldTitle(k), e = o[k], top = e.r.slice(0, 6);
      const hasSeats = top.some(r => r.length > 2);
      return `<details class="party"><summary><span>${y} m. ${esc(tt)}</span>${e.t ? `<small>aktyvumas ${nf(e.t, 1)} %</small>` : ''}</summary>
        ${top.map(r => `<div class="row"><span>${esc(r[0])}</span><b>${nf(r[1], 1)} %${hasSeats && r[2] != null ? ` · ${r[2]} ${seatsWord(r[2])}` : ''}</b></div>`).join('')}
        </details>`; }).join('');
  }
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
    else if (t && t[0] === 2015) mayor = m['2015'] ? `${esc(m['2015'].name)} <small>(${esc(m['2015'].party || '')}; pirmieji tiesioginiai merų rinkimai)</small>` : '<small>pirmieji tiesioginiai merų rinkimai (2015) – duomenys ruošiami</small>';
    else if (t) mayor = '<small>merą rinko taryba – duomenys ruošiami</small>';
    if (mayor) rows.push(`<div class="row"><span>Meras${t ? ` (${t[0]}–${t[1]} m. kadencija)` : ''}</span><b>${mayor}</b></div>`);
    const oldE = oldElectionsHtml(name, t);
    return `<section class="gov hist-sav"><p class="el-h">Istorinis vaizdas · ${y} m.</p>${rows.join('')}${council}${oldE}
      <p class="hint">Gyventojai – VDA, dabartinėmis savivaldybių ribomis (nuo 1996 m.). Merai ir tarybos – VRK rinkimų rezultatai (nuo 2019 m.${oldE ? '; 2009–2015 m. – VRK archyvas' : ''}).</p></section>`;
  }
  return { load, loadHist, histSavHtml, councilHtml, leadHtml, budgetHtml, seimasHtml, stateFinanceHtml };
})();
