// 80 · M1 (IVA di vitto e alloggio con la fattura) e M2 (acconto dell'addizionale comunale) della P.IVA ordinaria. Regole di 04
// (consegne/04-regole-prova-commercialista-2026-12-26.md M1, M2), condizioni di 03, prototipo di 02 approvato da Ste il 27/12
// (consegne/02-modifiche-vendita-domicilio-e-80.md). Dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { nuovoDispositivo } = require('./helpers/app');
const { OGGI: OGGI_F, base } = require('./helpers/fatture');
const { OGGI, anno } = require('./helpers/ordinario');

const righe = loc => loc.evaluate(t => [...t.querySelectorAll('.kv')].map(r => r.innerText.replace(/\s+/g, ' ').trim()));
const apriTasse = page => page.evaluate(() => { vaiA('tas'); for (const d of document.querySelectorAll('#tasList details')) d.open = true; });

test('M1 · conti: 60 + 6 con la fattura fanno costo 45,00 e IVA 6,00; senza 49,50 e 0; in contanti costo 0; 03: fattura solo se === true e solo vitto', async ({ browser }) => {
  const { page } = await nuovoDispositivo(browser, { telefono: false, ora: OGGI_F });
  const r = await page.evaluate(() => { const O = PivaOrdCalc, s = o => Object.assign({ tipo: 'vitto', imponibile: 60, iva: 6, contanti: false, bene: false }, o), x = v => [v.costo, v.ivaDetr];
    const P = (o) => O.spesaPulita('s1', Object.assign({ data: '2026-11-10', desc: 'Pranzo di lavoro', tipo: 'vitto', imponibile: 60, iva: 6, created: 1, updatedAt: 1 }, o));
    return { con: x(O.spesa(s({ fattura: true }))), senza: x(O.spesa(s({}))), cont: x(O.spesa(s({ fattura: true, contanti: true }))), lav: x(O.spesa(s({ tipo: 'lavoro', fattura: true }))),
      tetto: O.costi([s({ fattura: true })], 1000).costo, // il tetto del 2% dei compensi vale anche con la fattura
      pul: [P({ fattura: true }).fattura, 'fattura' in P({ fattura: 'true' }), 'fattura' in P({}), 'fattura' in P({ tipo: 'lavoro', fattura: true })] }; });
  expect(r.con).toEqual([45, 6]); expect(r.senza).toEqual([49.5, 0]); expect(r.cont).toEqual([0, 6]); expect(r.lav).toEqual([60, 6]); // con «Lavoro» la casella non conta
  expect(r.tetto).toBe(20); expect(r.pul).toEqual([true, false, false, false]);
});

test('M1 · foglio: l’interruttore c’è solo con «Vitto e alloggio», spento all’inizio; «Quanto conta» si aggiorna; in elenco «con fattura»', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { telefono: true, ora: OGGI_F });
  await base(page, { conf: { regime: 'ord' } });
  await page.evaluate(() => { tab = 'tas'; render(); for (const d of document.querySelectorAll('#tasList details[data-fold^="tas:piva"]')) d.open = true; });
  await page.locator('#tasList .spaVedi').click(); await page.click('#spaNew');
  const f = page.locator('#spfModal');
  await expect(f.locator('#spfFattBox')).toBeHidden();
  await f.locator('#spfDesc').fill('Pranzo di lavoro'); await f.locator('#spfData').fill('2026-11-10');
  await f.locator('input[name=spfTipo][value=vitto]').check();
  await expect(f.locator('#spfFattBox')).toBeVisible(); await expect(f.locator('#spfFatt')).not.toBeChecked();
  await expect(f.locator('label[for=spfFatt]')).toHaveText('Ho la fattura con la mia partita IVACosì l’IVA si recupera. Lascialo spento per i pranzi con i clienti: sono spese di rappresentanza e la loro IVA non si recupera.');
  // sotto «Li trovi sulla fattura…», prima di «Pagata in contanti»
  expect(await f.locator('.spfCard').evaluate(c => [...c.querySelectorAll('#spfImpN, #spfFattBox, label[for=spfCont]')].map(e => e.id || 'cont'))).toEqual(['spfImpN', 'spfFattBox', 'cont']);
  await f.locator('#spfImp').fill('60'); await f.locator('#spfIva').fill('6');
  expect(await righe(page.locator('#spfConta'))).toEqual(['Costo che conta (75%) 49,50 €', 'IVA che recuperi 0,00 €']);
  await f.locator('label[for=spfFatt]').click();
  expect(await righe(page.locator('#spfConta'))).toEqual(['Costo che conta (75%) 45,00 €', 'IVA che recuperi (tutta) 6,00 €']);
  // 04: in contanti il costo non conta, l'IVA con la fattura sì
  await f.locator('label[for=spfCont]').click();
  expect(await righe(page.locator('#spfConta'))).toEqual(['Costo che conta 0,00 €', 'IVA che recuperi 6,00 €']);
  await f.locator('label[for=spfCont]').click();
  await f.locator('input[name=spfTipo][value=lavoro]').check(); await expect(f.locator('#spfFattBox')).toBeHidden();
  await f.locator('input[name=spfTipo][value=vitto]').check();
  await f.locator('#spfOk').click(); await expect(f).toBeHidden();
  const m = page.locator('#spaModal');
  await expect(m.locator('.sparow')).toHaveText(['Pranzo di lavoro10 nov · Vitto e alloggio · conta 75% del costo · con fattura · IVA recuperata tutta60,00 €\u00a0›']);
  expect(await page.evaluate(() => Object.values(D().spesePiva).map(s => [s.tipo, s.fattura]))).toEqual([['vitto', true]]);
  // riaperta, l'interruttore è acceso; spento e salvata, la spesa non ha più la fattura
  await m.locator('.sparow').click(); await expect(f.locator('#spfFatt')).toBeChecked();
  await f.locator('label[for=spfFatt]').click(); await f.locator('#spfOk').click();
  await expect(m.locator('.sparow')).toContainText('· senza fattura · IVA no');
  expect(await page.evaluate(() => Object.values(D().spesePiva).map(s => 'fattura' in s))).toEqual([false]);
  expect(await page.evaluate(() => JSON.stringify(localStorage) + location.href)).not.toContain('Pranzo di lavoro');
  // in contanti con la fattura la riga dice anche l'IVA recuperata
  await m.locator('.sparow').click(); await f.locator('label[for=spfFatt]').click(); await f.locator('label[for=spfCont]').click(); await f.locator('#spfOk').click();
  await expect(m.locator('.sparow')).toContainText('· pagato in contanti · con fattura · IVA recuperata tutta');
  await expect(m.locator('.sparow')).toContainText('Il costo non conta: pagato in contanti'); // 02: non contraddice l'IVA recuperata
  expect(errori).toEqual([]);
});

test('M2 · acconto della comunale: 30% della comunale dell’anno prima a giugno, righe in Acconti, Acconti per il 2027 e Scadenze', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
  await anno(page);
  const r = await page.evaluate(() => { const A = Piva.ordDi(2026);
    return { com: [A.comunale, A.comPerc, A.dopoCom], acc: A.acconti.filter(a => a.tipo === 'add').map(a => [a.titolo, a.importo, a.data, a.com, a.pagato]),
      sc: Piva.scadenzeOrd(2027).filter(v => v.data.startsWith('2027-06')).map(v => [v.titolo, v.importo, v.sotto2]) }; });
  expect(r.com).toEqual([172, 0.8, 51.6]); // 21.500 × 0,8%; acconto del 2027 = 30%
  expect(r.acc).toEqual([['Addizionale comunale · acconto', 44.24, '2026-07-20', 2025, false]]); // (24.932,90 − contributi stimati 6.500,01) × 0,8% × 30% (dati scritti del 2025, 04)
  expect(r.sc).toEqual([['Saldo 2026 e 1° acconto 2027', 6686.65, 'IRPEF, addizionali e INPS'], ['Addizionale comunale · acconto', 51.6, '30% della comunale del 2026']]);
  await apriTasse(page);
  const acc = page.locator('details[data-fold="tas:pivaacc"]'), dopo = page.locator('details[data-fold="tas:pivadopo"]');
  await expect(acc.locator('.kv', { hasText: 'Addizionale comunale' })).toContainText('30% della comunale del 2025');
  await expect(dopo.locator('.kv', { hasText: 'Addizionale comunale' })).toHaveText(/Addizionale comunale[\s\u00a0]· accontoEntro il 30\/6\/2027 · 30% della comunale del 2026\s*51,60[\s\u00a0]€/);
  // l'interruttore segna l'acconto pagato: «Pagato il 20/7 · 30% della comunale del 2025»
  await acc.locator('.kv', { hasText: 'Addizionale comunale' }).locator('input[data-pvsp]').check();
  await expect(page.locator('details[data-fold="tas:pivaacc"] .kv', { hasText: 'Addizionale comunale' })).toContainText('Pagato il 20/7 · 30% della comunale del 2025');
  expect(await page.evaluate(() => Piva.spunte(2026).oac)).toBe(true);
  // nelle Scadenze del 2027 una riga a sé con l'interruttore
  await page.evaluate(() => { const R = Scadenze.elenco(400).find(v => v.titolo === 'Addizionale comunale · acconto'); window.__r = R; });
  await page.evaluate(() => Scadenze.apri()); // 02: il punto resta attaccato a «comunale»
  expect(await page.locator('#sczBody .scr b', { hasText: 'Addizionale comunale' }).first().evaluate(b => b.textContent)).toBe('Addizionale comunale\u00a0· acconto');
  expect(await page.evaluate(() => [__r.data, __r.importo, __r.sotto2, __r.segni])).toEqual(['2027-06-30', 51.6, '30% della comunale del 2026', [{ dove: 'piva', anno: 2027, k: 'oac' }]]);
  expect(errori).toEqual([]);
});

test('M2 · campo «di cui comunale %»: accanto ad «Addizionali %», vuoto = 0,8%; 03: solo un numero da 0 a 3,33; solo con l’ordinario', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
  await anno(page); await apriTasse(page);
  const c = page.locator('#tasAddCom');
  await expect(c).toHaveAttribute('placeholder', '0,8'); await expect(c).toHaveValue('');
  // 02: «Addizionali %» con la virgola; scritta così, la stima dell'ordinario la legge uguale
  await expect(page.locator('#tasAdd')).toHaveValue('2,53');
  await page.locator('#tasAdd').fill('2,53'); await page.locator('#tasAdd').dispatchEvent('change');
  expect(await page.evaluate(() => Piva.ordDi(2026).add)).toBe(543.95);
  await expect(page.locator('label', { has: c })).toHaveText('di cui comunale %');
  expect(await page.evaluate(() => { const a = document.getElementById('tasAdd').closest('label'); return a.nextElementSibling && a.nextElementSibling.contains(document.getElementById('tasAddCom')); })).toBe(true);
  await expect(page.locator('#tasAddComN')).toHaveText('Se lo lasci vuoto conta lo 0,8%. Serve per l’acconto della comunale che paghi a giugno con la Partita IVA. Alcuni Comuni non la fanno pagare sotto una certa soglia di reddito: controlla sul sito del tuo Comune.');
  await c.fill('0,5'); await c.dispatchEvent('change');
  expect(await page.evaluate(() => [impost().tasse['2026'].addCom, Piva.ordDi(2026).dopoCom])).toEqual([0.5, 32.25]);
  await expect(page.locator('#tasAddCom')).toHaveValue('0,5');
  await page.locator('#tasAddCom').fill('9'); await page.locator('#tasAddCom').dispatchEvent('change');
  expect(await page.evaluate(() => ['addCom' in impost().tasse['2026'], Piva.ordDi(2026).dopoCom])).toEqual([false, 51.6]);
  expect(await page.evaluate(() => [TasseCalc.addComPulita('3,33'), TasseCalc.addComPulita(3.34), TasseCalc.addComPulita('abc'), TasseCalc.addComPulita(-1), TasseCalc.addComPulita(0)])).toEqual([3.33, null, null, null, 0]);
  // la copia tiene addCom solo se è un numero da 0 a 3,33
  expect(await page.evaluate(() => [0.8, 3.33, 3.4, '0,8', NaN, -1].map(x => { const d = CopiaCalc.pulisci({ impost: { tasse: { 2026: { add: 2.53, addCom: x } } } }, Date.now(), emptyData); return d.impost.tasse[2026].addCom; })))
    .toEqual([0.8, 3.33, undefined, undefined, undefined, undefined]);
  // senza l'ordinario il campo non c'è
  // errore che c'era già prima della 80 (anche con «Addizionali %», segnalato a 00): cambiando il campo in Tasse con l'ordinario
  // sparisce «Cambia i limiti» delle soglie. Non è di questa versione: qui si controlla che non ce ne siano altri
  expect(errori.filter(e => e !== "Cannot set properties of null (setting 'innerHTML')")).toEqual([]);
  const p2 = (await nuovoDispositivo(browser, { telefono: true, ora: OGGI_F })).page;
  await base(p2, { conf: { regime: 'forf' } }); await p2.evaluate(() => { tab = 'tas'; render(); });
  await expect(p2.locator('#tasAdd')).toHaveCount(1); await expect(p2.locator('#tasAddCom')).toHaveCount(0);
});
