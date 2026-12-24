// 33 · Restyling R2 di 02 (consegne/02-restyling-2026-12-10.md §2.3 Riepilogo, §2.6 Tasse, G1; piano S1-S10 e revisione di 02).
// Solo aspetto: i numeri sono quelli di sempre. Prove del §7: tocchi ≥ 44 px, «Riduci movimento», niente scorrimento orizzontale
// a 375 e 390 px, aria-label. Orologio fisso al 12/12/2026, telefono 390 × 844, dati inventati.
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo } = require('./helpers/app');

const OGGI = '2026-12-12T10:00:00+01:00';
const MUOVE = { reducedMotion: 'no-preference' };
async function telefono(browser, contesto, { entrato = false, novembre = true } = {}) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, contesto });
  await d.page.waitForFunction(() => window.Entrate && window.Stip15 && window.Archivio && Archivio.avviata);
  await d.page.evaluate(([entrato, novembre]) => {
    const l = Stip15.nuovoLavoro('fisso'); l.id = 'lx'; l.nome = 'Ditta Esempio'; l.dal = '2026-11-01'; l.paga = { tipo: 'mensile', importo: '1800', divisore: 168 };
    for (const g of [1, 2, 3, 4, 5]) l.settimana[g] = { da: '09:00', a: '17:00', pausa: '60' };
    D().lavori = { lx: l }; D().buste = {};
    D().spesePers = { s1: { id: 's1', data: '2026-12-02', importo: 480, cat: 'spesa', nota: 'Spesa inventata', created: 1, updatedAt: 1 } };
    if (novembre) D().spesePers.s0 = { id: 's0', data: '2026-11-03', importo: 30, cat: 'spesa', nota: 'Spesa inventata', created: 1, updatedAt: 1 };
    const p = nuovoProgetto(); p.id = 'pq'; p.nome = 'Squadra Esempio'; p.ore.attivo = true; D().progetti = { pq: p };
    D().eventi = { e1: { id: 'e1', pid: 'pq', data: '2026-12-04', tipo: 'altro', titolo: 'Allenamento', ore: true, fasce: [], rimborso: false, spese: [], fisso: 40, created: 1, updatedAt: 1 } };
    D().entrate = { 'v24|risposta': { risposta: 'no', updatedAt: 1 } };
    if (entrato) D().entrate['lav|lx|2026-11'] = { entrato: true, data: '2026-12-10', importo: 1500, updatedAt: 1 };
    changed(); cur = '2026-12'; rieMode = 'mese'; vaiA('rie'); scrollTo(0, 0);
  }, [entrato, novembre]);
  return d;
}
const box = (page, sel) => page.locator(sel).first().evaluate(e => { const r = e.getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right, w: r.width, h: r.height }; });
const stile = (page, sel, p, ps) => page.locator(sel).first().evaluate((e, [p, ps]) => getComputedStyle(e, ps || null)[p], [p, ps]);
// ordine dall'alto in basso dei blocchi visibili del Riepilogo
const ordine = page => page.evaluate(() => [['rim', '#rieTot .rim'], ['arrivo', '#rieIn'], ['quadrati', '#rieQuad .heroDet > :first-child'], ['pagine', '#v-rie .subnav > button:not([hidden])'], ['mesiPrima', '#rieRimPosto']]
  .map(([k, s]) => { const e = document.querySelector(s); const r = e && e.getBoundingClientRect(); return r && r.height ? [k, r.top] : null; }).filter(Boolean).sort((a, b) => a[1] - b[1]).map(x => x[0]));

test.describe('33 · Riepilogo (§2.3)', () => {
  test('revisione di 02: al massimo 2 righe in arrivo, poi «Altri N in arrivo» che si apre al suo posto', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => { D().lavori.lx.dal = '2026-08-01'; changed(); render(); });
    const sc = page.locator('#rieIn section[aria-labelledby="inStT"]'), righe = sc.locator('.ir:visible'), piu = sc.locator('button.irpiu');
    await expect(righe).toHaveCount(2); await expect(righe.first()).toContainText('Stipendio di agosto'); await expect(righe.first()).toContainText('Da più di 2 mesi');
    await expect(piu).toHaveText('Altri 2 in arrivo›'); await expect(piu).toHaveAttribute('aria-expanded', 'false'); expect((await piu.boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => { const r = $('rieQuad').getBoundingClientRect(); return r.top < innerHeight; })).toBe(true); // i quadrati si vedono senza scorrere
    await piu.click(); await expect(righe).toHaveCount(4); await expect(piu).toHaveAttribute('aria-expanded', 'true'); await expect(piu.locator('span')).toHaveText('Chiudi');
    await piu.click(); await expect(righe).toHaveCount(2);
    await page.evaluate(() => { D().lavori.lx.dal = '2026-10-01'; changed(); render(); }); await expect(righe).toHaveCount(2); await expect(piu).toHaveCount(0); // con 2 non cambia niente
    expect(errori).toEqual([]);
  });

  test('riga del mese con Mese | Anno a destra; riquadro scuro fisso «Sei sotto di», cifra 40 px, barra, due importi; poi stipendi, quadrati, pagine, «Dai mesi prima»', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    // 55 (S2): la riga del mese e il riquadro scuro diventano la scena in cima (‹ Dicembre 2026 ⇆ ›, cifra, frase); il riquadro resta nascosto con gli stessi testi
    await expect(page.locator('#v-rie .monthbar')).toBeHidden(); await expect(page.locator('#rieTot .rim')).toBeHidden();
    expect(await page.evaluate(() => [...document.getElementById('v-rie').children].indexOf(document.getElementById('scenaRie')))).toBe(0);
    expect(await ordine(page)).toEqual(['arrivo', 'quadrati', 'pagine', 'mesiPrima']);
    // S1: non è più un pulsante che apre e chiude; i quadrati si vedono sempre
    await expect(page.locator('#rieTot button.rim, #rieTot [aria-expanded]')).toHaveCount(0);
    await expect(page.locator('#rieQuad .heroDet')).toBeVisible(); // 55 (S2): il riquadro è nascosto, niente tocco
    // S2 con il ritocco di 02: sotto zero «Sei sotto di», cifra rosa col segno meno
    await expect(page.locator('#rieTot .rim small.tit')).toHaveText('Sei sotto di');
    await expect(page.locator('#rieTot .rim b')).toHaveText('480,00 €'); // revisione di 02: con «Sei sotto di» niente meno
    expect(await stile(page, '#rieTot .rim b', 'fontSize')).toBe('40px');
    expect(await stile(page, '#rieTot .rim b', 'color')).toBe('rgb(255, 180, 171)');
    await expect(page.locator('#rieTot .rim small.det')).toHaveText('Entrate 0,00 € · Uscite 480,00 €');
    // barra: tutta rosa (solo uscite); 55 (S2): il riquadro è nascosto, si controllano solo i colori
    expect(await stile(page, '#rieTot .rim .barra', 'backgroundColor')).toBe('rgb(116, 192, 140)');
    expect(await stile(page, '#rieTot .rim .barra i', 'backgroundColor')).toBe('rgb(255, 180, 171)');
    expect(errori).toEqual([]);
  });

  test('«Ti restano» con la cifra positiva; la barra divide entrate e uscite; con 0 e 0 la barra è grigia', async ({ browser }) => {
    const { page, errori } = await telefono(browser, undefined, { entrato: true });
    await expect(page.locator('#rieTot .rim small.tit')).toHaveText('Ti restano');
    await expect(page.locator('#rieTot .rim b')).toHaveText('1.020,00 €');
    const b = await box(page, '#rieTot .rim .barra'), i = await box(page, '#rieTot .rim .barra i'); void b; void i; // 55 (S2): il riquadro è nascosto
    // 55 (S2, 02 §4); 60 (tela S5): in Tutto il grafico sta in «Entrate e uscite», Entrate (colore della stagione) e Uscite (grigio), con il valore accanto
    const w = await page.locator('#srBarreEU .barra').evaluateAll(L => L.map(e => [e.querySelector('.n').textContent, +e.style.getPropertyValue('--w'), e.querySelector('b').textContent]));
    expect(w).toEqual([['Entrati', 1, '1.500,00\u00a0€'], ['Usciti', 0.32, '480,00\u00a0€']]);
    await page.evaluate(() => { cur = '2027-03'; render(); });
    await expect(page.locator('#rieTot .rim .barra')).toHaveClass(/vuota/);
    expect(errori).toEqual([]);
  });

  test('stipendi in arrivo: una riga per stipendio con «importo · stima» e il pulsante giallo; testata solo per il lettore di schermo', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const r = page.locator('#rieIn section[aria-labelledby="inStT"] .ir').first();
    await expect(r.locator('.tx > b')).toHaveText('Stipendio di novembre');
    await expect(r.locator('.tx > small').first()).toHaveText(/^[\d.]+,\d\d € · Ditta Esempio · stima$/);
    const btn = r.locator('.btn'); expect(await btn.evaluate(e => getComputedStyle(e).backgroundColor)).toBe('rgb(224, 169, 58)');
    const bb = await btn.boundingBox(); expect(bb.height).toBeGreaterThanOrEqual(44);
    expect(await page.locator('#inStT').evaluate(e => e.closest('.inhead').getBoundingClientRect().width)).toBeLessThanOrEqual(1);
    // i compensi: stessa forma, «Entrati» non pieno
    const c = page.locator('#rieIn section[aria-labelledby="inCmpT"] .ir').first();
    await expect(c.locator('.btn')).toHaveText('Entrati'); await expect(c.locator('.btn')).toHaveClass(/ghost/);
    expect(errori).toEqual([]);
  });

  test('quadrati (54: pulsantoni C): alti almeno 92 px, colore della sezione, testo scuro; Tasse e Risparmi senza cifra con «Tasse, apri»; un tocco apre la pagina', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const Q = await page.locator('#rieQuad .heroDet > button.hcel').evaluateAll(L => L.map(e => [e.dataset.vai, Math.round(e.getBoundingClientRect().height), getComputedStyle(e).backgroundColor, getComputedStyle(e).color, !!e.querySelector('svg.qi')]));
    expect(Q.map(q => q[0])).toEqual(['dlav', 'drit', 'dsp']); // ordine del §1.5
    for (const q of Q) { expect(q[1]).toBeGreaterThanOrEqual(92); expect(q[3]).toBe('rgb(27, 28, 30)'); expect(q[4]).toBe(true); }
    expect(Q.map(q => q[2])).toEqual(['rgb(183, 162, 230)', 'rgb(127, 196, 236)', 'rgb(246, 164, 124)']); // 54: lilla Lavoro, azzurro Progetti (la ritenuta), arancio Spese
    // 54 (revisione S1 di 02, punto 1): una griglia sola con i quadrati delle pagine, due per riga; solo se sono dispari l'ultimo prende la riga
    const g = await page.evaluate(() => { const L = [...document.querySelectorAll('#rieQuad .heroDet > button.hcel:not(.qriga), #v-rie .subnav > button')].filter(b => !b.hidden), W = document.getElementById('rieGriglia').getBoundingClientRect().width;
      return [L.length, ...L.map((b, i) => Math.abs(b.getBoundingClientRect().width - (i === L.length - 1 && L.length % 2 ? W : (W - 4) / 2)) <= 1)]; });
    expect(g.slice(1).every(Boolean)).toBe(true); expect(g[0]).toBeGreaterThanOrEqual(4);
    const sp = await box(page, '#rieQuad [data-vai="dsp"]'), q = await box(page, '#rieGriglia'); expect(Math.abs(sp.w - (q.w - 4) / 2)).toBeLessThanOrEqual(1); // Spese accanto a Tasse (60, D4: 4 px fra le colonne)
    // nota corta su una riga, intera nell'aria-label
    const nota = page.locator('#rieQuad [data-vai="dlav"] small.nota');
    expect(await nota.evaluate(e => getComputedStyle(e).whiteSpace)).toBe('nowrap');
    expect(await page.locator('#rieQuad [data-vai="dlav"]').getAttribute('aria-label')).toMatch(/^Lavoro dipendente, 0,00 €, [\d.]+,\d\d € in arrivo, apri la pagina$/);
    // quadrati delle pagine (D2)
    const tas = page.locator('#v-rie .subnav [data-goto="tas"]');
    await expect(tas).toHaveAttribute('aria-label', 'Tasse, apri');
    await expect(page.locator('#v-rie .subnav [data-goto="ris"]')).toHaveAttribute('aria-label', 'Risparmi, apri');
    expect(await tas.evaluate(e => [getComputedStyle(e).backgroundColor, Math.round(e.getBoundingClientRect().height), e.innerText.trim()])).toEqual(['rgb(236, 143, 134)', 92, 'Tasse']); // G1: la frase sotto il nome non si vede più; 54: Tasse rosa corallo #ec8f86, alto 92
    await page.locator('#rieQuad [data-vai="dsp"]').click(); await expect.poll(() => page.evaluate(() => tab)).toBe('dsp');
    await page.evaluate(() => vaiA('rie')); await tas.click(); await expect.poll(() => page.evaluate(() => tab)).toBe('tas');
    expect(errori).toEqual([]);
  });

  test('«Dai mesi prima»: riga in fondo con l\'importo a destra, rossa sotto zero; si apre al suo posto con le righe di sempre', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const d = page.locator('#rieRimPosto details.rimprima');
    await expect(d.locator('summary .st')).toHaveText('Dai mesi prima');
    await expect(d.locator('summary .sum')).toHaveText('−30,00 €'); await expect(d.locator('summary .sum')).toHaveClass(/neg/);
    expect(await d.locator('summary .sum').evaluate(e => getComputedStyle(e).color)).toBe('rgb(163, 58, 40)');
    await d.locator('summary').click(); await expect(d.locator('.kv.big b')).toHaveText('−510,00 €');
    // vista Anno: stessa forma, senza «Dai mesi prima»
    await page.click('#srQuando'); // 55 (S2): Mese ↔ Anno è il tocco sul nome del periodo nella scena
    await expect(page.locator('#rieRim')).toHaveCount(0); await expect(page.locator('#rieRimPosto details')).toHaveAttribute('data-fold', 'rie:annonota'); // al suo posto «Come conta l’anno»
    await expect(page.locator('#rieTot .rim small.dm')).toHaveText('somma dei mesi da gennaio a dicembre');
    expect((await page.locator('#rieQuad .heroDet > button.hcel').count())).toBeGreaterThan(0);
    expect(errori).toEqual([]);
  });
});

test.describe('33 · Tasse (§2.6)', () => {
  test('«‹ Riepilogo», riquadro scuro col risultato e il 27%; «Come è calcolato» chiusa; righe nell\'ordine di 02', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => vaiA('tas'));
    await expect(page.locator('#v-tas .back.indietro')).toHaveText('Riepilogo'); await expect(page.locator('#v-tas .back.indietro')).toBeHidden(); // 55 (S2): c'è la scena
    const tb = page.locator('#v-tas > #tasBox'); await expect(tb).toHaveCount(1);
    await expect(tb.locator('small.tit')).toHaveText('Da mettere da parte');
    expect(await tb.locator('> b').evaluate(e => getComputedStyle(e).fontSize)).toBe('40px');
    await expect(tb.locator('small.det', { hasText: 'di ogni compenso netto' })).toHaveCount(0); // 78.4 (02, scelta A): con lo stipendio la percentuale non c'è (prova in v78-1-barra-tema)
    const righe = await page.locator('#v-tas details.fold > summary .st').evaluateAll(L => L.map(e => e.textContent.trim()));
    await expect(page.locator('#tasList #per730')).toHaveText(/^Per il 730 · 2026/); // 69: apre la pagina sua
    expect(righe.filter(t => !/Partita IVA/.test(t))).toEqual(['Come è calcolato', 'Dichiarazione dell’anno (stima)', 'Soglie dell’anno', 'Certificazioni Uniche', 'Per il commercialista']); // 50: «Per il 730» sotto la dichiarazione (02 §2)
    const come = page.locator('#tasList details[data-fold="tas:stima"]'); expect(await come.evaluate(e => e.open)).toBe(false);
    await come.locator('summary').click(); await expect(come.locator('#tasAdd')).toBeVisible(); await expect(come.locator('.kv.big span')).toHaveText('Probabile da pagare');
    // ridisegno (render): un riquadro solo, le soglie restano al loro posto
    await page.evaluate(() => { render(); render(); });
    await expect(page.locator('#tasBox')).toHaveCount(1); await expect(page.locator('details[data-fold="tasc:Soglie dell’anno"]')).toHaveCount(1);
    for (const s of await page.locator('#v-tas details.fold > summary').all()) expect((await s.boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect(errori).toEqual([]);
  });

  test('revisione di 02 (G1): nella vista Anno la frase lunga diventa la riga chiusa «Come conta l’anno» in fondo', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => { rieMode = 'anno'; render(); });
    await expect(page.locator('#rieTot p.annonote')).toHaveCount(0);
    await expect(page.locator('#rieTot .rim .dm')).toHaveText('somma dei mesi da gennaio a dicembre');
    const d = page.locator('#rieRimPosto details[data-fold="rie:annonota"]');
    await expect(d.locator('summary')).toContainText('Come conta l’anno'); expect(await d.evaluate(e => e.open)).toBe(false);
    expect(await page.evaluate(() => $('rieRimPosto').getBoundingClientRect().top >= document.querySelector('#v-rie .subnav').getBoundingClientRect().bottom)).toBe(true);
    await d.locator('summary').click(); await expect(d).toContainText('Ogni lavoro conta nell’anno in cui ti pagano'); await expect(d).toContainText('Così dicembre 2025 pagato a gennaio entra nel 2026.');
    await page.evaluate(() => { rieMode = 'mese'; render(); }); await expect(page.locator('#rieAnnoNota')).toHaveCount(0);
    expect(errori).toEqual([]);
  });

  test('78 (revisione di 02): con la Partita IVA il riquadro non dice più «per i compensi» né «Senza la Partita IVA…», ma «comprende la partita IVA»', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => vaiA('tas'));
    await expect(page.locator('#tasBox small.tit')).toHaveText('Da mettere da parte'); await expect(page.locator('#tasBox small.senza')).toHaveCount(0);
    await page.evaluate(() => { const ora = Date.now(); const p = nuovoProgetto({ id: 'pv', nome: 'Studio Esempio' }); p.ore.attivo = true; p.ore.categoria = 'piva'; p.ore.ritenuta = 0; D().progetti.pv = p;
      D().eventi.e9 = { id: 'e9', pid: 'pv', data: '2026-03-02', tipo: 'altro', titolo: 'Consulenza', ore: true, fisso: '18000', fasce: [], rimborso: false, spese: [], created: ora, updatedAt: ora };
      D().pagamenti['pv|2026-03|o'] = { pagato: true, data: '2026-03-10', updatedAt: ora };
      D().piva = { conf: { attiva: true, regime: 'forf', anno: '2019', att: 'prof', ateco: '', aliq: 15, prev: 'gs', altraPrev: false, rid35: false, updatedAt: ora }, y2026: { versati: 2000, impPrec: 1500, redPrec: 15000, updatedAt: ora } };
      changed(); render(); });
    const tb = page.locator('#v-tas > #tasBox');
    await expect(tb).toHaveCount(1); await expect(tb.locator('small.tit')).toHaveText(/^(Da mettere da parte|Probabile rimborso|In pari)$/);
    await expect(tb.locator('small.senza')).toHaveCount(0); await expect(tb.locator('small.det', { hasText: 'comprende la partita IVA' })).toHaveText(/^comprende la partita IVA: [\d.,]+ € di imposta e contributi/);
    await page.evaluate(() => render()); await expect(tb.locator('small.senza')).toHaveCount(0); await expect(page.locator('#v-tas #tasBox')).toHaveCount(1); // un solo riquadro e una sola riga a ogni disegno
    expect(errori).toEqual([]);
  });

  test('revisione di 02: Certificazioni Uniche senza CU dice «Nessuna», in grigio', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => vaiA('tas'));
    const s = page.locator('#tasList details[data-fold="tas:cu"] summary .sum');
    await expect(s).toHaveText('Nessuna'); await expect(s).toHaveClass(/nessuna/);
    expect(await s.evaluate(e => getComputedStyle(e).color)).toBe(await page.evaluate(() => { const x = document.createElement('i'); x.style.color = 'var(--mut)'; document.body.append(x); const c = getComputedStyle(x).color; x.remove(); return c; }));
    expect(errori).toEqual([]);
  });

  test('«Probabile rimborso» e «In pari» senza la frase del %; soglia superata: «1 superata» in --warn sulla riga', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => { const r = stimaTasse; window.stimaTasse = y => Object.assign(r(y), { saldo: -50, daParte: TasseCalc.totaleDaParte({ saldo: -50 }, null) }); vaiA('tas'); });
    await expect(page.locator('#tasBox small.tit')).toHaveText('Probabile rimborso'); await expect(page.locator('#tasBox > b')).toHaveText('50,00 €');
    await expect(page.locator('#tasBox small.det')).toHaveCount(0);
    await page.evaluate(() => { const r = stimaTasse; window.stimaTasse = y => Object.assign(r(y), { saldo: 0, daParte: TasseCalc.totaleDaParte({ saldo: 0 }, null) }); render(); });
    await expect(page.locator('#tasBox small.tit')).toHaveText('In pari');
    await page.evaluate(() => { const I = impost(); I.soglie = I.soglie.map(s => Object.assign({}, s, { limite: 10 }));
      for (const i of elencoPagamenti(String(new Date().getFullYear()))) if (!i.data) pagamenti()[i.pid + '|' + i.ym + '|' + i.tp] = { pagato: true, data: new Date().toISOString().slice(0, 10), updatedAt: Date.now() }; // 51: le soglie contano solo gli entrati
      changed(); render(); });
    const s = page.locator('details[data-fold="tasc:Soglie dell’anno"] summary .sum');
    await expect(s).toHaveText('1 superata'); expect(await s.evaluate(e => getComputedStyle(e).color)).toBe(await page.evaluate(() => { const x = document.createElement('i'); x.style.color = 'var(--warn)'; document.body.append(x); const c = getComputedStyle(x).color; x.remove(); return c; }));
    expect(errori).toEqual([]);
  });
});

test.describe('33 · prove del §7', () => {
  for (const w of [375, 390]) test(`a ${w} px: niente scorrimento orizzontale, tocchi di almeno 44 px in Riepilogo e Tasse`, async ({ browser }) => {
    const { page, errori } = await telefono(browser, { viewport: { width: w, height: 812 } });
    const largo = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const piccoli = sel => page.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.width < 44 || r.height < 44); }).map(e => (e.id || e.className) + ' ' + Math.round(e.getBoundingClientRect().width) + '×' + Math.round(e.getBoundingClientRect().height)), sel);
    expect(await largo()).toBe(0);
    expect(await piccoli('#scenaRie .quando button, #scenaRie .scelta button, #rieIn .btn, #rieQuad button, #v-rie .subnav button, #rieRimPosto summary')).toEqual([]);
    await page.click('#srQuando'); expect(await page.evaluate(() => rieMode)).toBe('anno'); expect(await largo()).toBe(0); // 55 (S2)
    await page.evaluate(() => vaiA('tas')); expect(await largo()).toBe(0);
    expect(await piccoli('#scenaRie .quando button:not(:disabled), #v-tas summary')).toEqual([]); // 55 (S2): le frecce della scena
    expect(errori).toEqual([]);
  });

  test('animazioni: la barra si riempie (700 ms × --t) all\'arrivo; con «Riduci movimento» niente', async ({ browser }) => {
    const { page, errori } = await telefono(browser, MUOVE);
    await page.evaluate(() => { vaiA('cal'); vaiA('rie'); });
    expect(await stile(page, '#rieTot .rim .barra i', 'animationName')).toBe('r2barra');
    expect(await stile(page, '#rieTot .rim .barra i', 'animationDuration')).toBe('0.49s');
    const d = await telefono(browser); // nuovoDispositivo accende «Riduci movimento»
    await d.page.evaluate(() => { vaiA('cal'); vaiA('rie'); });
    expect(await d.page.locator('#rieTot .rim .barra i').evaluate(e => getComputedStyle(e).animationName === 'none' || getComputedStyle(e).animationDuration === '0.001s')).toBe(true);
    expect(errori).toEqual([]); expect(d.errori).toEqual([]);
  });

  test('M2 e M3: le cifre grandi del Riepilogo e delle Tasse contano fino al valore; «È entrato» diventa verde con la ✓ e un piccolo rimbalzo', async ({ browser }) => {
    const { page, errori } = await telefono(browser, MUOVE);
    // M2: la cifra grande conta all'arrivo e quando cambia (qui: dopo «È entrato» passa da «Sei sotto di 480,00 €» a 1.020,00 €)
    const segui = () => page.evaluate(() => { window._v = []; const t = $('rieTot'); new MutationObserver(() => { const b = t.querySelector('.rim > b'); if (b && window._v.at(-1) !== b.textContent) window._v.push(b.textContent); }).observe(t, { childList: true, characterData: true, subtree: true }); });
    await page.evaluate(() => vaiA('cal')); await page.evaluate(() => vaiA('rie'));
    await expect(page.locator('#rieTot .rim > b')).toHaveText('480,00 €');
    await page.evaluate(() => vaiA('tas'));
    const fin = await page.evaluate(() => eur(Math.abs(stimaTasse('2026').saldo)));
    await expect(page.locator('#tasBox > b')).toHaveText(fin);
    // M3: dal Riepilogo, «È entrato» sullo stipendio di novembre
    await page.evaluate(() => vaiA('rie')); await segui();
    const bt = page.locator('#rieIn .ir').filter({ hasText: 'Stipendio di novembre' }).locator('button');
    await bt.click(); await page.locator('#enImp').fill('1500');
    // 53 (00): su una macchina lenta il rimbalzo finisce (e la riga sparisce) prima di poterlo leggere: lo si registra quando parte
    await page.evaluate(() => { window._rimb = null; document.addEventListener('animationstart', e => { if (e.animationName === 'r2rimb' && !window._rimb) { const t = e.target;
      window._rimb = [t.classList.contains('fatto'), t.textContent.trim(), e.animationName, getComputedStyle(t).animationDuration]; } }, true); });
    await page.locator('#enSave').click();
    await expect.poll(() => page.evaluate(() => window._rimb), { timeout: 10000 }).toEqual([true, '✓ Entrato', 'r2rimb', '0.224s']); // 320 ms × --t (0,7)
    await expect(page.locator('#rieIn .ir').filter({ hasText: 'Stipendio di novembre' })).toHaveCount(0);
    await expect(page.locator('#rieTot .rim .tit')).toHaveText('Ti restano'); await expect(page.locator('#rieTot .rim > b')).toHaveText('1.020,00 €');
    // la cifra passa per valori intermedi e finisce sul valore giusto (il primo disegno ha già la cifra finale, poi il conteggio riparte)
    await expect.poll(() => page.evaluate(() => [window._v.length >= 3, window._v.at(-1)])).toEqual([true, '1.020,00 €']);
    expect(errori).toEqual([]);
  });
});
