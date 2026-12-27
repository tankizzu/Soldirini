// 79 · A1 + B1: P.IVA ordinaria con stipendio, pensione o NASpI → una sola IRPEF su tutti i redditi (modello Redditi), come nella prova
// da commercialista di 07 e nelle regole di 04 del 26/12 (consegne/07-prova-commercialista-78-4-2026-12-26.md, 04-regole-prova-commercialista-
// 2026-12-26.md); testi di 02 (consegne/02-testi-79-a1-b1.md). Persona dell'ordinario del prototipo (helpers/ordinario) più un lavoro
// o una pensione. Dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { nuovoDispositivo } = require('./helpers/app');
const { OGGI, anno } = require('./helpers/ordinario');

const apriTasse = page => page.evaluate(() => { vaiA('tas'); for (const d of document.querySelectorAll('#tasList details[data-fold^="tas:piva"]')) d.open = true; });
const righe = loc => loc.evaluate(t => [...t.querySelectorAll(':scope > .kv, :scope > div > .kv')].map(r => r.innerText.replace(/\s+/g, ' ').trim()));
// lavoro dipendente con una busta al mese (lordo − contributi 9,19%), come v24c56
const conLavoro = (page, lordo) => page.evaluate(lordo => {
  const pad = m => String(m).padStart(2, '0'), l = Stip15.nuovoLavoro('mensile');
  Object.assign(l, { id: 'a', nome: 'Lavoro Esempio', paga: { tipo: 'mensile', importo: String(lordo), divisore: 168 }, dal: '2026-01-01', al: '', pagaMese: 'stesso' }); D().lavori = { a: l }; D().buste = {};
  for (let m = 1; m <= 12; m++) D().buste[`a|2026-${pad(m)}`] = { lid: 'a', mese: `2026-${pad(m)}`, lordo: String(lordo), contribLav: (Math.round(lordo * 9.19) / 100).toFixed(2), netto: String(lordo - 500), updatedAt: Date.now() };
  changed(); render();
}, lordo);

test('il conto di 07: stipendio 25.000 € e P.IVA 20.000 € → 8.050,58 € più l’ulteriore detrazione data in busta', async ({ browser }) => {
  const { page } = await nuovoDispositivo(browser, { ora: OGGI });
  const r = await page.evaluate(() => { const S = StipCalc.stima730({ y: 2026, lavori: [{ tipo: 'dip', R: 25000 }], piva: { R: 20000, contrib: 0, rit: 0 } });
    // stipendio basso: vince la detrazione per lavoro autonomo (c. 5, con i 50 € del c. 5-ter tra 11.000 e 17.000 €)
    const B = StipCalc.stima730({ y: 2026, lavori: [{ tipo: 'dip', R: 3000, dal: '2026-10-01' }], piva: { R: 11000, contrib: 1000, rit: 400 } });
    return { a: [S.imponibile, S.lorda, S.detrazioni.c1, S.detrazioni.ult, S.irpefTratt, S.calcolato.irpef, S.baseAcc, S.piva.usata],
      b: [B.R, B.imponibile, B.detrazioni.c1, B.detrazioni.c5, B.piva.usata, B.piva.ded] }; });
  // 07: 12.050,00 − 433,95 = 11.616,05; il datore ha trattenuto 5.750,00 − 2.184,53 − 1.000 (ulteriore detrazione, che a 45.000 € non spetta)
  expect(r.a).toEqual([45000, 12050, 433.95, 0, 2565.47, 9050.58, 9050.58, 'lav']);
  expect(r.b).toEqual([14000, 13000, 0, 1025.98, 'aut', 1000]); // 500 + 765 × 0,6222 (troncato a 4 decimali) = 975,98, più 50 (c. 5-ter); il c. 1 per 3 mesi ne darebbe circa 816
});

test('ordinario + stipendio: una sola IRPEF, niente 730 né saldo in busta, righe e testi di 02; B1 sotto gli acconti', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
  await anno(page); await conLavoro(page, 2000);
  const r = await page.evaluate(() => { const A = Piva.ordDi(2026), X = raccolta730('2026');
    const U = StipCalc.stima730(Object.assign({}, X.dati, { piva: { R: A.redditoLav, contrib: A.versati, rit: A.ritenute } }));
    const S = stimaTasse('2026');
    return { u: A.unico, irpef: U.calcolato.irpef, base: U.baseAcc, dopo1: A.dopoIrpef.map(a => a.importo), daParte: [S.daParte.saldo, S.daParte.tot, S.daParte.ordIva, S.daParte.ordAltro, S.accontoNovembre],
      scad: Piva.scadenzeOrd(2027).filter(v => v.tipo === 'saldo' && v.titolo.startsWith('Saldo')).map(v => v.sotto2)}; });
  expect(r.u).not.toBeNull(); expect(r.u.irpef).toBe(r.irpef); expect(r.u.base).toBe(r.base);
  expect(r.u.lav).toBeGreaterThan(20000); expect(r.u.piva).toBe(28000); expect(r.u.tratt).toBeGreaterThan(0); expect(r.u.usata).toBe('lav');
  expect(r.dopo1.reduce((a, b) => a + b, 0)).toBeCloseTo(r.base, 1); // acconti 2027 sulla Differenza intera
  expect(r.daParte[0]).toBe(0); expect(r.daParte[4]).toBe(0); expect(r.daParte[1]).toBeCloseTo(r.daParte[2] + r.daParte[3], 2); // niente 730 contato due volte
  expect(r.scad).toEqual(['IRPEF di tutti i redditi, addizionali e INPS']);
  await apriTasse(page);
  const pv = page.locator('details[data-fold="tas:piva"]');
  const R = await righe(pv);
  for (const t of ['Reddito della Partita IVA', 'Reddito dello stipendio', 'Reddito per l’IRPEF', 'IRPEF', 'Detrazione per lavoro', 'Ritenute trattenute dai clienti', 'IRPEF già trattenuta dal datore di lavoro', 'Addizionali regionale e comunale'])
    expect(R.some(x => x.startsWith(t + ' '))).toBe(true);
  expect(R.some(x => x.startsWith('Reddito dell’attività '))).toBe(false); // 02 (R2)
  await expect(pv).toContainText('È la somma dei redditi meno i contributi della Partita IVA pagati nel 2026.');
  await expect(pv).toContainText('Ne spetta una sola, la più alta tra lavoro dipendente, pensione e lavoro autonomo.');
  await expect(pv).not.toContainText('Hai anche lo stipendio'); await expect(pv.locator('.note.pvavv', { hasText: 'Mancano i dati' })).toHaveCount(0);
  await expect(page.locator('#tasUnico')).toHaveText('Partita IVA e lo stipendio insieme: l’IRPEF si calcola una volta sola su tutti i tuoi redditi, come nella dichiarazione dei redditi. Il saldo si paga il 30 giugno, con quello della Partita IVA.');
  await expect(page.locator('#tasList [data-fid="730"], #tasList [data-fold="tas:730"]')).toHaveCount(0);
  await expect(page.locator('details[data-fold="tas:pivadopo"] p.pvsm', { hasText: 'due metà' })).toHaveCount(1);
  // Scadenze: niente «Saldo del 730» da luglio 2027
  const sc = await page.evaluate(() => { const S = window.Scadenze && Scadenze.elenco ? Scadenze.elenco(400) : []; return S.map(v => v.titolo); });
  expect(sc).toContain('Saldo 2026 e 1° acconto 2027'); expect(sc.filter(t => /730/.test(t))).toEqual([]);
  expect(errori).toEqual([]);
});

test('ordinario + pensione: «dall’INPS», «Reddito della pensione»; senza dati dello stipendio resta l’avviso arancio', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
  await anno(page);
  await page.evaluate(() => { D().pensione = D().pensione || {}; D().pensione.profilo = { lordoMese: '1500', dal: '2020-01', annoNascita: '1956', anniContributi: '30', prima: 'dipendente', updatedAt: Date.now() }; changed(); render(); });
  await apriTasse(page);
  const pv = page.locator('details[data-fold="tas:piva"]');
  const R = await righe(pv);
  expect(R.some(x => x.startsWith('Reddito della pensione '))).toBe(true); expect(R.some(x => x.startsWith('IRPEF già trattenuta dall’INPS '))).toBe(true);
  await expect(page.locator('#tasUnico')).toContainText('Partita IVA e la pensione insieme');
  // un lavoro senza buste né CU: niente conto unico, avviso di 02
  await page.evaluate(() => { D().pensione.profilo = null; D().lavori = { l1: { id: 'l1', nome: 'Lavoro', tipoRapporto: 'dip', updatedAt: 1 } }; changed(); render(); });
  await apriTasse(page);
  expect(await page.evaluate(() => Piva.ordDi(2026).unico)).toBeNull();
  await expect(pv.locator('.note.pvavv').first()).toHaveText('⚠ Mancano i dati dello stipendio: questa stima conta solo la Partita IVA. Con tutti i redditi insieme puoi dover pagare molto di più. Segna le buste paga o la CU, oppure chiedi al commercialista.');
  // 02 (R1): in cima alla scheda, prima del riquadro scuro
  expect(await pv.evaluate(c => { const n = c.querySelector('.note.pvavv'), h = c.querySelector('.hero'); return !!(n.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING); })).toBe(true);
  expect((await righe(pv)).some(x => x.startsWith('Reddito dell’attività '))).toBe(true);
  expect(errori).toEqual([]);
});

test('con l’affitto in cedolare: la cedolare è nel conto unico, i suoi acconti restano a parte (04 del 26/12)', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
  await anno(page); await conLavoro(page, 2000);
  const prima = await page.evaluate(() => stimaTasse('2026').daParte.tot);
  await page.evaluate(() => { D().case = { c1: { id: 'c1', nome: 'Casa Esempio', created: 1, updatedAt: 1, affitto: { on: true, canoni: [{ dal: '2026-06', importo: 600 }], giorno: 5, dal: '2026-06', al: '', contratto: 'libero', tassa: 'cedolare', morosoDal: '' }, imu: { on: false, anni: {} } } }; changed(); render(); });
  const r = await page.evaluate(() => { const S = stimaTasse('2026'), U = Piva.ordDi(2026).unico;
    return { ced: U.ced, l: S.accCedLuglio, n: S.accCedNovembre, tot: S.daParte.tot, sc: Scadenze.elenco(400).map(v => [v.titolo, v.data, v.importo, v.sotto2 || '']) }; });
  expect(r.ced).toBe(882); expect([r.l, r.n]).toEqual([441, 441]); // 21% di 7 canoni da 600 €; acconto 100% della cedolare dell'anno
  expect(r.tot).toBeCloseTo(prima + 882 + 882 + 17.76, 1); // saldo della cedolare nel conto unico + acconti a parte; l'affitto conta per le soglie: la detrazione per lavoro (17,76) non spetta più
  // acconti della cedolare 2027 da soli, 50 e 50 con la partita IVA (ISA, 04 del 26/12), accanto alle righe della Partita IVA; niente 730
  expect(r.sc).toContainEqual(['Primo acconto', '2027-06-30', 441, 'Cedolare secca sull’affitto']); expect(r.sc).toContainEqual(['Secondo acconto', '2027-11-30', 441, 'Cedolare secca sull’affitto']); // riga piccola di 02 expect(r.sc.filter(v => /730/.test(v[0]))).toEqual([]);
  expect(errori).toEqual([]);
});
