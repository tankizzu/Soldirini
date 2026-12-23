// v30 · P5 Partita IVA «Correzioni e casi speciali» (compito 01-sviluppo-piva-p5, t98).
// Casi di 04 t98 (SC1-SC5, NC1-NC7, XN1-XN6, EN1-EN4, SN1-SN6, TS1-TS4, RE1-RE5), prove ostili di 03 t98 (XP1-XP15), testi di 02 t98 v3.
// Dati tutti inventati (D-089): i casi partono dal 3° trimestre 2026 di P4 (helpers/comm.js, T3). PDF letti con pdftotext.
const { test, expect } = require('./helpers/prova');
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const { nuovoDispositivo, DriveFinto, accedi, accediEsistente, aspettaSync, sincronizza } = require('./helpers/app');
const { PIVA_C, CF_P, base } = require('./helpers/fatture');
const { xml } = require('./helpers/fattxml');
const { OGGI_P4, fatture, T3, nota, N1 } = require('./helpers/comm');

// ---------- aiuti ----------
const res = (page, tipo, ref) => page.evaluate(([t, r]) => { const x = CommCalc.resoconto(Fatture.vive(), CommCalc.periodo(t, r), today());
  return { em: [x.emesse.n, x.emesse.tot], inc: [x.incassate.n, x.incassate.tot], ric: x.ricevute, da: [x.daIncassare.n, x.daIncassare.tot], bolli: [x.bolliN, x.bolliImp],
    ann: [x.annullate.n, x.annullate.tot], note: [x.note.n, x.note.tot], c2: x.noteC2.map(f => f.id), sc: [x.scartateR.n, x.scartateR.tot], carta: [x.carta.n, x.carta.tot],
    ts: x.ts && [x.ts.anno, x.ts.n, x.ts.tot, x.ts.entro], nc: x.mancantiNC }; }, [tipo, ref]);
const Q3 = { y: 2026, q: 3 }, Q4 = { y: 2026, q: 4 }, ANNO = { y: 2026 };
const det = (page, id) => page.evaluate(id => FattNuova.dettaglio(id), id);
const corr = async (page, voce) => { await page.click('#faBody [data-fd="corr"]'); await page.click(`#dlgMsg [data-o]:has-text("${voce}")`); };
const SEGNA = '#dlgBtns button:has-text("Segna scartata")';
const stima = page => page.evaluate(() => Fatture.incassiAnno(2026).inc);
const voci = page => page.evaluate(() => Fatture.vive().length);
const dati = (page, id) => page.evaluate(id => { const f = D().fatture[id]; return f && JSON.parse(JSON.stringify(f)); }, id);
const notaDi = (page, rif) => page.evaluate(rif => { const n = Object.values(D().fatture).find(f => f.tipoDoc === 'nota-credito' && f.rif === rif && !f.deleted); return n && JSON.parse(JSON.stringify(n)); }, rif);
const tutteNote = page => page.evaluate(() => Object.values(D().fatture).filter(f => f.tipoDoc === 'nota-credito' && !f.deleted).length);
// file scelto da «📂 Allega una fattura» (pagina Fatture) o da un pulsante del dettaglio
async function allega(page, buf, nome = 'nota.xml', sel = '#faAllegaBtn') {
  if (sel === '#faAllegaBtn') await page.evaluate(() => { FattNuova.chiudi(); if (tab !== 'fat') { tab = 'fat'; render(); } });
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click(sel)]);
  await fc.setFiles({ name: nome, mimeType: nome.endsWith('.pdf') ? 'application/pdf' : 'text/xml', buffer: Buffer.isBuffer(buf) ? buf : Buffer.from(buf) });
}
// TD04 inventato: nota della 18/2026 (1.000 + 40 di rivalsa), bollo sì; o = {totale, collegate, numero, cedente, cliente}
const td04 = (o = {}) => xml({ td: 'TD04', numero: o.numero || '5', data: o.data || '2026-09-10', righe: [{ desc: 'Storno della fattura 18/2026', q: '1.00', prezzo: '1000.00', tot: '1000.00' }],
  cassa: [{ importo: '40.00' }], riepilogo: [{ imp: '1040.00', iva: '0.00' }], totale: o.totale || '1040.00', bollo: o.bollo === undefined ? '2.00' : o.bollo,
  collegate: o.collegate === undefined ? [{ id: '18/2026' }] : o.collegate }, { cedente: o.cedente, cliente: o.cliente });
// documento su carta scritto nei dati come lo salva l'app; o = {id, numero, data, sedute, prezzo, inc}
async function carta(page, o) {
  return page.evaluate(o => {
    const t = FattCalc.totali([{ desc: 'Prestazione sanitaria', q: o.sedute ?? 2, prezzo: o.prezzo ?? 60 }], { rivalsa: false, bollo: true }, 'gs', false);
    const p = D().clienti.p1; D().fatture = D().fatture || {};
    D().fatture[o.id] = { id: o.id, anno: +o.data.slice(0, 4), numero: o.numero, serie: '', data: o.data, tipoDoc: 'fattura-carta', stato: o.inc ? 'pagata' : 'emessa', dataIncasso: o.inc || '',
      cliente: Object.assign(Fatture.pulisciCliente(p), { id: 'p1' }), pid: '', mesi: [], righe: [{ desc: 'Prestazione sanitaria', q: o.sedute ?? 2, prezzo: o.prezzo ?? 60 }],
      regole: { rivalsa: false, bollo: true, prev: 'gs' }, totali: Object.assign({}, t, { bolloDaVersare: 0 }), createdAt: Date.now(), updatedAt: Date.now() };
    changed(); render();
  }, o);
}
// sanitario: attività sanitaria accesa e un paziente inventato (D-089)
async function sanitario(page) {
  await page.evaluate(cf => {
    D().piva.conf = Object.assign({}, D().piva.conf, { sanitaria: true, updatedAt: Date.now() });
    D().clienti.p1 = { id: 'p1', tipo: 'persona', nome: 'Paziente Esempio', cf, via: 'Via Lago 2', cap: '10100', comune: 'Torino', prov: 'TO', naz: 'IT', updatedAt: Date.now() };
    changed(); render();
  }, CF_P);
}
const sp = s => s.replace(/[ \t]+/g, ' ');
function pdfTesto(buf) { const f = path.join(os.tmpdir(), `v30-${process.pid}-${Math.random().toString(36).slice(2)}.pdf`); fs.writeFileSync(f, buf); try { return { t: sp(execFileSync('pdftotext', ['-layout', f, '-']).toString()), info: execFileSync('pdfinfo', [f]).toString() }; } finally { fs.unlinkSync(f); } }
// anche con pdf-lib ancora in caricamento (anteprima o salvataggio appena fatti): dalla correzione di loadScript il secondo PDF aspetta il primo
const pdfDi = async (page, id, o = {}) => pdfTesto(Buffer.from(await page.evaluate(async ([id, o]) => Array.from(await FattPdf.crea(Fatture.fattura(id), today(), o)), [id, o])));

// ======================= 1 · scartata dallo SdI (04 t98 §1 e §10) =======================
test.describe('v30 · scartata dallo SdI (SC1-SC5, RE4)', () => {
  test.describe.configure({ mode: 'serial' });
  let d, page;
  test.beforeAll(async ({ browser }) => {
    d = await nuovoDispositivo(browser, { ora: '2026-10-05T10:00:00+02:00' }); page = d.page;
    await base(page); await fatture(page, [...T3, { id: 'f23', numero: 23, data: '2026-10-02' }]); await nota(page, N1);
  });
  test.afterAll(() => d.ctx.close());

  test('SC1c: notifica prima della fattura o dopo oggi → errore e non salva', async () => {
    await det(page, 'f23'); await corr(page, 'Lo SdI l’ha scartata');
    await expect(page.locator('#dlgMsg .dlgt')).toHaveText('La 23/2026 è stata scartata dallo SdI?');
    await expect(page.locator('#faScD')).toHaveValue('2026-10-05');
    await expect(page.locator('#faScDN')).toHaveText('Se la notifica è arrivata prima di oggi, scrivi quel giorno: i 5 giorni contano da lì.');
    await page.fill('#faScD', '2026-10-01'); await page.click(SEGNA);
    await expect(page.locator('#faScDErr')).toHaveText('La notifica non può essere prima della fattura (02/10/2026).');
    await expect(page.locator('#faScD')).toHaveAttribute('aria-invalid', 'true');
    await page.fill('#faScD', '2026-10-06'); await page.locator('#faScD').blur();
    await expect(page.locator('#faScDErr')).toHaveText('Scegli un giorno fino a oggi.');
    await page.click(SEGNA); await expect(page.locator('#faScDErr')).toHaveText('Scegli un giorno fino a oggi.');
    await page.click('#dlgBtns button:has-text("Annulla")');
    expect(await page.evaluate(() => [D().fatture.f23.stato, D().fatture.f23.dataScarto])).toEqual(['emessa', undefined]);
  });

  test('SC1b: notifica del 03/10 → «rimandala entro il 08/10/2026»; [L’ho rimandata] la rimette com’era', async () => {
    await corr(page, 'Lo SdI l’ha scartata'); await page.fill('#faScD', '2026-10-03'); await page.click(SEGNA);
    await expect(page.locator('#faBody')).toContainText('Rimandala entro il 08/10/2026.');
    await page.click('[data-fd="rimandata"]'); await expect(page.locator('#toast')).toHaveText('✓ La 23/2026 è di nuovo emessa.');
    expect(await page.evaluate(() => [D().fatture.f23.stato, D().fatture.f23.dataScarto])).toEqual(['emessa', undefined]);
  });

  test('SC1 + RE4: scartata il 05/10 → etichetta rossa, entro il 10/10; 4° trimestre: fuori da Emesse e bolli, dentro Da incassare; numero 23 occupato', async () => {
    const prima = await res(page, 'T', Q4);
    await corr(page, 'Lo SdI l’ha scartata'); await page.click(SEGNA);
    await expect(page.locator('#faBody .fatag.err')).toHaveText('Scartata dallo SdI');
    await expect(page.locator('#faBody')).toContainText('Rimandala entro il 10/10/2026.');
    await expect(page.locator('#faBody .fascart')).toHaveText('Una fattura scartata non è emessa. Correggila nel tuo programma e rimandala entro 5 giorni dalla notifica di scarto, con lo stesso numero e la stessa data. Poi correggi qui gli stessi dati.');
    // niente «Devi correggere?» su una scartata (03 Z20)
    await expect(page.locator('#faBody [data-fd="corr"]')).toHaveCount(0);
    expect(await dati(page, 'f23')).toMatchObject({ stato: 'scartata', dataScarto: '2026-10-05', numero: 23, data: '2026-10-02' });
    await page.evaluate(() => { FattNuova.chiudi(); tab = 'fat'; render(); });
    await expect(page.locator('.fariga[data-faapri="f23"]')).toContainText('rimandala entro il 10/10/2026');
    const r = await res(page, 'T', Q4);
    expect(prima).toMatchObject({ em: [1, 1042], bolli: [1, 2], da: [2, 1356], sc: [0, 0] });
    expect(r).toMatchObject({ em: [0, 0], bolli: [0, 0], da: [2, 1356], sc: [1, 1042] });
    expect(await page.evaluate(() => FattCalc.prossimoNumero(Fatture.vive(), 2026))).toBe(24);
    // RE4 nella pagina del 4° trimestre
    await page.evaluate(() => Comm.apri('fat')); await page.evaluate(() => { Comm.stato().P = CommCalc.periodo('T', { y: 2026, q: 4 }); Comm.renderPagina(); });
    await expect(page.locator('#comBody .kv', { hasText: 'Scartate da rimandare' })).toContainText('1 · 1.042,00 €');
    await expect(page.locator('#comBody')).toContainText('⚠ La 23/2026 è scartata dallo SdI');
  });

  test('SC4: ancora scartata l’11/10 → «Sono passati più di 5 giorni…»', async () => {
    await page.clock.setFixedTime(new Date('2026-10-11T10:00:00+02:00'));
    await det(page, 'f23');
    await expect(page.locator('#faBody .faavv')).toHaveText('Sono passati più di 5 giorni dallo scarto: chiedi al commercialista se puoi ancora rimandarla con lo stesso numero.');
    await page.evaluate(() => { FattNuova.chiudi(); tab = 'fat'; render(); });
    await expect(page.locator('.fariga[data-faapri="f23"]')).toContainText('più di 5 giorni: chiedi al commercialista');
  });

  test('SC2: [L’ho rimandata] → di nuovo emessa con lo stesso numero e la stessa data, rientra in Emesse e nei bolli', async () => {
    await det(page, 'f23'); await page.click('[data-fd="rimandata"]');
    expect(await dati(page, 'f23')).toMatchObject({ stato: 'emessa', numero: 23, data: '2026-10-02' });
    expect(await res(page, 'T', Q4)).toMatchObject({ em: [1, 1042], bolli: [1, 2], sc: [0, 0] });
    expect(d.errori).toEqual([]);
  });
});

test('v30 · SC3: fattura da pro-forma già pagata e poi scartata → resta in Incassate e nella stima, fuori da Emesse e bolli, «24/2026 scartata: rimandala.»', async ({ browser }) => {
  const { ctx, page, errori } = await nuovoDispositivo(browser, { ora: OGGI_P4 });
  await base(page); await fatture(page, [...T3,
    { id: 'pf5', numero: 5, tipo: 'pf', data: '2026-09-10', comp: 500, riv: 20, inc: '2026-09-20', collegata: 'f24' },
    { id: 'f24', numero: 24, data: '2026-09-20', comp: 500, riv: 20, inc: '2026-09-20', collegata: 'pf5' }]); await nota(page, N1);
  const s0 = await stima(page), prima = await res(page, 'T', Q3);
  await page.evaluate(() => { D().fatture.f24.dataScarto = '2026-09-25'; changed(); render(); });
  const r = await res(page, 'T', Q3);
  expect(prima).toMatchObject({ em: [8, 5558.8], inc: [7, 4464.8], bolli: [8, 16] });
  expect(r).toMatchObject({ em: [7, 5036.8], inc: [7, 4464.8], da: [1, 314], bolli: [7, 14], sc: [1, 522] });
  expect(await stima(page)).toBe(s0);
  await page.evaluate(() => Comm.apri('fat')); await page.evaluate(() => { Comm.stato().P = CommCalc.periodo('T', { y: 2026, q: 3 }); Comm.renderPagina(); });
  await expect(page.locator('#comBody')).toContainText('⚠ 24/2026 scartata: rimandala.');
  expect(errori).toEqual([]); await ctx.close();
});

// ======================= 2 · nota di credito fatta dall'app (04 t98 §2) =======================
test.describe('v30 · nota di credito dall’app (NC1-NC7, C2)', () => {
  test.describe.configure({ mode: 'serial' });
  let d, page;
  test.beforeAll(async ({ browser }) => { d = await nuovoDispositivo(browser, { ora: OGGI_P4 }); page = d.page; await base(page); await fatture(page, T3); });
  test.afterAll(() => d.ctx.close());

  test('NC7: data prima della fattura → errore; numero vuoto → errore; niente si salva', async () => {
    await det(page, 'f18'); await corr(page, 'Annulla con una nota di credito');
    await expect(page.locator('#ncModal')).toBeVisible();
    await expect(page.locator('#ncBody .ncann b')).toHaveText('Annulla la fattura 18/2026');
    await expect(page.locator('#ncBody .kv.big')).toContainText('1.040,00');
    await expect(page.locator('#ncBody')).toContainText('Il bollo di 2,00 € della fattura resta dovuto e non va nella nota.');
    await expect(page.locator('#ncBollo')).toBeChecked();
    await page.fill('#ncData', '2026-08-30'); await page.locator('#ncData').blur();
    await expect(page.locator('#ncDataErr')).toHaveText('La nota non può avere una data prima della fattura (01/09/2026).');
    await page.click('[data-ncsalva]');
    await expect(page.locator('#ncNumErr')).toHaveText('Scrivi il numero della nota di credito.');
    expect(await tutteNote(page)).toBe(0);
  });

  test('NC1: nota N1 del 10/09 sulla 18 non pagata → −1.040,00 con bollo, la 18 «Annullata», Da incassare −1.042, stima invariata', async () => {
    const s0 = await stima(page), prima = await res(page, 'T', Q3);
    await page.fill('#ncNum', 'N1'); await page.fill('#ncData', '2026-09-10');
    await expect(page.locator('[data-ncsalva]')).toHaveText('Salva e annulla la 18/2026');
    await page.click('[data-ncsalva]');
    await expect(page.locator('#toast')).toHaveText('✓ Nota di credito salvata: la 18/2026 è annullata.');
    await expect(page.locator('#ncModal')).toBeHidden();
    await expect(page.locator('#faBody .fatag').first()).toHaveText('Annullata');
    await expect(page.locator('#faBody')).toContainText('Annullata con la nota di credito N1 del 10/09/2026.');
    const n = await notaDi(page, 'f18');
    expect(n).toMatchObject({ tipoDoc: 'nota-credito', numTesto: 'N1', data: '2026-09-10', effetto: 'c1', forma: 'copia', rif: 'f18', rifNome: '18/2026' });
    expect(n.totali).toMatchObject({ compenso: -1000, rivalsa: -40, totale: -1040, bolloDaVersare: 2 });
    expect(prima).toMatchObject({ da: [2, 1356], bolli: [6, 12] });
    expect(await res(page, 'T', Q3)).toMatchObject({ em: [7, 5036.8], ann: [1, 1042], note: [1, -1040], inc: [6, 3942.8], ric: 3742.8, da: [1, 314], bolli: [7, 14] });
    expect(await stima(page)).toBe(s0);
    // la nota nell'archivio: importo con il meno, «annulla la 18/2026»
    await page.evaluate(() => { FattNuova.chiudi(); tab = 'fat'; render(); });
    await expect(page.locator(`.fariga[data-faapri="${n.id}"]`)).toContainText('annulla la 18/2026');
    await expect(page.locator(`.fariga[data-faapri="${n.id}"] .amt`)).toHaveText('− 1.040,00 €');
  });

  test('NC6: seconda nota sulla 18 già annullata → non si può (nessun «Devi correggere?», errore dal codice)', async () => {
    await det(page, 'f18');
    await expect(page.locator('#faBody [data-fd="corr"]')).toHaveCount(0);
    // anche aprendo la finestra a mano (03 Z20) la 18 non è annullabile
    expect(await page.evaluate(() => FattNota.annullabile(Fatture.fattura('f18')))).toBe(false);
    await page.evaluate(() => FattNota.apri(Fatture.fattura('f18'), 'c1'));
    await page.fill('#ncNum', 'N2'); await page.fill('#ncData', '2026-09-11'); await page.click('[data-ncsalva]');
    await expect(page.locator('#ncNumErr')).toHaveText('La 18/2026 è già annullata con la nota N1.');
    await page.evaluate(() => FattNota.chiudi());
    expect(await tutteNote(page)).toBe(1);
  });

  test('NC4: fattura 17 da 72,80 non pagata → nota −72,80 senza bollo (niente scheda del bollo)', async () => {
    await page.evaluate(() => { const f = D().fatture.f17; f.stato = 'emessa'; f.dataIncasso = ''; changed(); render(); });
    await det(page, 'f17'); await corr(page, 'Annulla con una nota di credito');
    await expect(page.locator('#ncBollo')).toHaveCount(0);
    await page.fill('#ncNum', 'N2'); await page.fill('#ncData', '2026-09-15'); await page.click('[data-ncsalva]');
    await expect(page.locator('#toast')).toContainText('la 17/2026 è annullata');
    const n = await notaDi(page, 'f17');
    expect(n.totali).toMatchObject({ totale: -72.8, bolloDaVersare: 0 });
    await expect(page.locator('#faBody .fatag').first()).toHaveText('Annullata');
  });

  test('NC5: fattura 10/2026 del 2° trimestre, nota del 05/07 → nel 2° trimestre era ancora da incassare; nota nel 3°', async () => {
    await page.evaluate(() => { const f = D().fatture.h10; f.stato = 'emessa'; f.dataIncasso = ''; changed(); render(); });
    await det(page, 'h10'); await corr(page, 'Annulla con una nota di credito');
    await page.fill('#ncNum', 'N3'); await page.fill('#ncData', '2026-07-05'); await page.click('[data-ncsalva]');
    await expect(page.locator('#toast')).toContainText('la 10/2026 è annullata');
    const q2 = await res(page, 'T', { y: 2026, q: 2 }), q3 = await res(page, 'T', Q3);
    expect(q2).toMatchObject({ ann: [1, 52], note: [0, 0] });
    expect(q2.da).toEqual([2, 314]); // la 10 (52,00) e la 11 (262,00, pagata il 03/07)
    expect(q3.note).toEqual([3, -1164.8]); // N1, N2 (17) e N3
  });

  test('C2: nota su fattura pagata → avviso, la nota si allega (XML scelto), la fattura resta pagata, totali invariati, riga in «Da controllare»', async () => {
    const s0 = await stima(page), prima = await res(page, 'T', Q3);
    await det(page, 'f14'); await corr(page, 'Annulla con una nota di credito');
    await expect(page.locator('#dlgMsg')).toContainText('La 14/2026 è già pagata: annullarla cambia i ricavi dell’anno, quindi è un caso da vedere con il commercialista. Soldirini salva la nota solo come allegato e non cambia i totali.');
    const x = xml({ td: 'TD04', numero: 'N4', data: '2026-09-20', righe: [{ desc: 'Storno', q: '1.00', prezzo: '1000.00', tot: '1000.00' }], cassa: [{ importo: '40.00' }], riepilogo: [{ imp: '1040.00', iva: '0.00' }], totale: '1040.00', bollo: '2.00', collegate: [{ id: '14/2026' }] });
    await allega(page, x, 'nota.xml', '#dlgBtns button:has-text("Allega la nota di credito")');
    await expect(page.locator('#ncModal')).toBeVisible();
    await expect(page.locator('#ncEsito')).toContainText('La 14/2026 è già pagata');
    await expect(page.locator('[data-ncsalva]')).toHaveText('Salva solo come allegato');
    await page.click('[data-ncsalva]'); await expect(page.locator('#toast')).toHaveText('✓ Nota di credito salvata.');
    expect(await notaDi(page, 'f14')).toMatchObject({ effetto: 'c2', forma: 'all', rif: 'f14' });
    expect((await dati(page, 'f14')).stato).toBe('pagata');
    const r = await res(page, 'T', Q3);
    expect({ inc: r.inc, em: r.em, da: r.da, note: r.note }).toEqual({ inc: prima.inc, em: prima.em, da: prima.da, note: prima.note });
    expect(r.c2.length).toBe(1);
    expect(await stima(page)).toBe(s0);
    await page.evaluate(() => { FattNuova.chiudi(); Comm.apri('fat'); Comm.stato().P = CommCalc.periodo('T', { y: 2026, q: 3 }); Comm.renderPagina(); });
    await expect(page.locator('#comBody')).toContainText('⚠ Nota N4 su fattura già pagata (o parziale): da vedere con il commercialista. Importo − 1.040,00 €, fuori dai totali.');
  });

  test('«L’ho salvata per sbaglio» sulla nota: conferma, la nota va nel cestino e la fattura torna da incassare', async () => {
    const n = await notaDi(page, 'f17');
    await det(page, n.id); await page.click('[data-fd="ntogli"]');
    await expect(page.locator('#dlgMsg')).toContainText('Togliere la nota N2 da Soldirini? La fattura 17/2026 torna in arrivo.');
    await page.click('#dlgBtns button:has-text("Togli la nota")');
    await expect(page.locator('#toast')).toHaveText('Nota tolta da Soldirini: la recuperi dal cestino per 30 giorni.');
    expect(await page.evaluate(id => [D().fatture[id].deleted, Fatture.annullata(Fatture.fattura('f17'))], n.id)).toEqual([true, false]);
    expect(d.errori).toEqual([]);
  });
});

// ======================= 3 · nota di credito da XML, TD04 (04 t98 §3, 03 t98 XP6-XP11) =======================
test.describe('v30 · nota da XML (XN1-XN6, XP6-XP11)', () => {
  let d, page;
  test.beforeEach(async ({ browser }) => { d = await nuovoDispositivo(browser, { ora: OGGI_P4 }); page = d.page; await base(page); await fatture(page, T3); });
  test.afterEach(async () => { expect(d.errori).toEqual([]); await d.ctx.close(); });

  test('XN1: TD04 n. 5 sulla 18/2026 → proposta, «La 18/2026 diventa «Annullata».», nota −1.040,00 con bollo nel 3° trimestre', async () => {
    await allega(page, td04());
    await expect(page.locator('#ncTitle')).toHaveText('Nota di credito da importare');
    await expect(page.locator('#ncBody .faopz.on')).toContainText('18/2026');
    await expect(page.locator('#ncBody .ncprop')).toHaveText('Proposta dal file: controlla che sia quella giusta.');
    await expect(page.locator('#ncEsito')).toHaveText('La 18/2026 diventa «Annullata».');
    await expect(page.locator('#ncNomeStd')).toHaveText('Si salva come «Nota di credito 5-2026.xml».');
    await page.click('[data-ncsalva]'); await expect(page.locator('#toast')).toHaveText('✓ Nota di credito salvata: la 18/2026 è annullata.');
    const n = await notaDi(page, 'f18');
    expect(n).toMatchObject({ effetto: 'c1', forma: 'all', numTesto: '5' }); expect(n.totali).toMatchObject({ totale: -1040, bolloDaVersare: 2 });
    expect(await res(page, 'T', Q3)).toMatchObject({ ann: [1, 1042], note: [1, -1040], da: [1, 314], bolli: [7, 14] });
    expect(await page.evaluate(async id => !!(await soldiriniFile.fget('fattx|' + id)), n.id)).toBe(true);
  });

  test('XN2: senza DatiFattureCollegate → nessuna scelta fatta; senza scelta errore; scelta la 18 → come XN1', async () => {
    await allega(page, td04({ collegate: [] }));
    await expect(page.locator('#ncBody .faopz.on')).toHaveCount(0);
    await page.click('[data-ncsalva]'); await expect(page.locator('#ncSceltaErr')).toHaveText('Scegli la fattura, oppure «Nessuna di queste».');
    await page.click('#ncBody [data-ncf="f18"]');
    await expect(page.locator('#ncEsito')).toHaveText('La 18/2026 diventa «Annullata».');
    await page.click('[data-ncsalva]'); await expect(page.locator('#toast')).toContainText('la 18/2026 è annullata');
    expect((await notaDi(page, 'f18')).effetto).toBe('c1');
  });

  test('XN3: IdDocumento 99/2026 che non c’è → «scegli tu»; «Nessuna di queste» → solo allegato, nessun totale cambia', async () => {
    const prima = await res(page, 'T', Q3);
    await allega(page, td04({ collegate: [{ id: '99/2026' }] }));
    await expect(page.locator('#ncBody')).toContainText('Il file nomina la 99/2026, che non c’è in Soldirini o non si può annullare: scegli tu.');
    await page.click('#ncBody [data-ncf="no"]');
    await expect(page.locator('#ncEsito')).toHaveText('Soldirini salva la nota solo come allegato e non cambia i totali.');
    await page.click('[data-ncsalva]'); await expect(page.locator('#toast')).toHaveText('✓ Nota di credito salvata.');
    const r = await res(page, 'T', Q3);
    expect([r.em, r.inc, r.da, r.note]).toEqual([prima.em, prima.inc, prima.da, prima.note]);
    // il bollo della nota elettronica si paga comunque (04 t98 §7.2, come NC3)
    expect([prima.bolli, r.bolli, r.c2.length]).toEqual([[6, 12], [7, 14], 1]);
  });

  test('XN4 e XN5: TD04 di 1.042,00 (con il bollo) o −1.040,00 → nota totale, la 18 annullata', async () => {
    await allega(page, td04({ totale: '1042.00' })); await page.click('[data-ncsalva]'); await expect(page.locator('#toast')).toContainText('la 18/2026 è annullata');
    expect((await notaDi(page, 'f18')).totali.totale).toBe(-1042);
    await page.evaluate(() => { const n = Object.values(D().fatture).find(f => f.tipoDoc === 'nota-credito'); n.deleted = true; n.deletedAt = Date.now(); changed(); render(); });
    await allega(page, td04({ totale: '-1040.00', numero: '6' }));
    await expect(page.locator('#ncEsito')).toHaveText('La 18/2026 diventa «Annullata».');
    await page.click('[data-ncsalva]'); await expect(page.locator('#ncModal')).toBeHidden();
    expect((await notaDi(page, 'f18')).totali.totale).toBe(-1040);
  });

  test('XN6 = XP6: TD04 di un’altra partita IVA → E11, non resta niente; XP11: totale 0,00 → E13', async () => {
    await allega(page, td04({ cedente: '11111111115' }));
    await expect(page.locator('#fzErr .err-t')).toHaveText('Questa fattura non è stata emessa con la tua partita IVA: non si può importare. Se è la fattura di un fornitore, conservala: serve per legge, ma non cambia i calcoli di Soldirini.');
    await expect(page.locator('#ncModal')).toBeHidden();
    await allega(page, xml({ td: 'TD04', righe: [{ desc: 'a', q: '1.00', prezzo: '0.00', tot: '0.00' }], riepilogo: [{ imp: '0.00', iva: '0.00' }], totale: '0.00' }));
    await expect(page.locator('#fzErr .err-t')).toHaveText('Il totale di questa fattura è zero o meno: non porta soldi in entrata, quindi non si può importare.');
    expect(await tutteNote(page)).toBe(0);
  });

  test('XP11: TD04 con totale −100,00 → letto come 100,00, nota parziale: solo allegato (C2)', async () => {
    await allega(page, td04({ totale: '-100.00' }));
    await expect(page.locator('#ncEsito')).toContainText('Questa nota annulla solo una parte della 18/2026 (100,00 € su 1.040,00 €)');
    await page.click('[data-ncsalva]'); await expect(page.locator('#toast')).toContainText('✓');
    expect(await notaDi(page, 'f18')).toMatchObject({ effetto: 'c2', parziale: true });
    expect((await dati(page, 'f18')).stato).toBe('emessa');
  });

  test('XP7: IdDocumento «../../x» o di 40 caratteri → nessuna proposta, scelta a mano; nome del file pulito', async () => {
    for (const id of ['../../x', 'A'.repeat(40)]) {
      await allega(page, td04({ collegate: [{ id }], numero: '../7' }));
      await expect(page.locator('#ncBody .faopz.on')).toHaveCount(0);
      await expect(page.locator('#ncBody .ncprop')).toHaveCount(0);
      const t = await page.locator('#ncNomeStd').textContent();
      expect(t).not.toContain('/'); expect(t).not.toContain('..');
      await page.evaluate(() => FattNota.chiudi());
    }
  });

  test('XP8: TD04 di una fattura pagata → proposta ma solo allegato (C2), totali invariati', async () => {
    const prima = await res(page, 'T', Q3);
    await allega(page, td04({ collegate: [{ id: '14/2026' }] }));
    await expect(page.locator('#ncEsito')).toContainText('La 14/2026 è già pagata');
    await page.click('[data-ncsalva]'); await expect(page.locator('#toast')).toContainText('✓');
    expect((await notaDi(page, 'f14')).effetto).toBe('c2');
    const r = await res(page, 'T', Q3); expect([r.inc, r.em, r.da]).toEqual([prima.inc, prima.em, prima.da]);
  });

  test('XP9: cliente della nota diverso da quello della fattura → avviso, nessun cliente nuovo', async () => {
    const n0 = await page.evaluate(() => Object.keys(D().clienti).length);
    await allega(page, td04({ cliente: { piva: '11111111115', nome: 'Altro Cliente Esempio Srl' } }));
    await expect(page.locator('#ncBody .faavv')).toHaveText('⚠ Controlla: il cliente della nota è diverso da quello della fattura.');
    await page.click('[data-ncsalva]'); await expect(page.locator('#toast')).toContainText('✓');
    expect(await page.evaluate(() => Object.keys(D().clienti).length)).toBe(n0);
  });

  test('XP10: TD04 su un pro-forma o su una fattura già annullata → non annullabile', async () => {
    await nota(page, N1);
    await allega(page, td04({ collegate: [{ id: '18/2026' }] }));
    await expect(page.locator('#ncBody')).toContainText('La 18/2026 è già annullata con la nota N1.');
    await expect(page.locator('#ncBody [data-ncf="f18"]')).toHaveCount(0);
    await page.evaluate(() => FattNota.chiudi());
    await allega(page, td04({ collegate: [{ id: 'PF 4/2026' }] }));
    await expect(page.locator('#ncBody .faopz.on')).toHaveCount(0);
    await expect(page.locator('#ncBody [data-ncf="pf4"]')).toHaveCount(0);
  });
});

// ======================= 4 · copia per il cliente estero (04 t98 §4) =======================
test.describe('v30 · cliente estero (EN1-EN4)', () => {
  const DIC = 'Reverse charge – art. 196 Direttiva 2006/112/CE';
  let d, page;
  test.beforeEach(async ({ browser }) => {
    d = await nuovoDispositivo(browser, { ora: OGGI_P4 }); page = d.page; await base(page);
    await page.evaluate(dic => { D().clienti.e1 = { id: 'e1', tipo: 'estero', nome: 'Gamma Esempio GmbH', ivaEstero: 'DE123456789', via: 'Hauptstraße 1', comune: 'Berlin', naz: 'DE', dicitura: dic, updatedAt: Date.now() }; changed(); render(); }, DIC);
  });
  test.afterEach(async () => { expect(d.errori).toEqual([]); await d.ctx.close(); });
  const estera = (o = {}) => fatture(page, [{ id: 'x1', numero: 40, data: '2026-12-01', desc: 'Consulenza', cliente: { tipo: 'estero', nome: 'Gamma Esempio GmbH', ivaEstero: 'DE123456789', naz: 'DE', comune: 'Berlin', dicitura: DIC }, ...o }]);

  test('EN1: nuova copia per l’estero → lingua «Italiano e inglese», avviso XXXXXXX, dicitura del cliente; 1.042,00; PDF con le diciture in italiano e in inglese; bollo contato', async () => {
    await page.evaluate(() => FattNuova.nuova()); await page.click('#faCli'); await page.click('[data-facl="e1"]');
    await page.check('input[name=faTipo][value=copia]');
    await expect(page.locator('[data-falingua].on')).toHaveText('Italiano e inglese');
    await expect(page.locator('#faBody .fawbox', { hasText: 'XXXXXXX' })).toHaveText('Ricorda: i dati di questa fattura vanno mandati anche allo SdI, con un altro programma (codice destinatario XXXXXXX). Soldirini non li invia.');
    await expect(page.locator('#faBody .fadic')).toContainText(`Sulla copia: «${DIC}».`);
    await page.fill('#faNum', '40'); await page.fill('#faData', '2026-12-01');
    await page.click('[data-fariga]'); await page.fill('#faD0', 'Consulenza'); await page.fill('#faP0', '1000');
    await page.click('[data-favedi]');
    await expect(page.locator('.fadoc .faen').first()).toHaveText('Invoice no. 40/2026 dated 01/12/2026 – courtesy copy');
    await page.click('[data-fasalva]'); await expect(page.locator('#toast')).toHaveText('✓ Fattura 40/2026 salvata.');
    const f = await page.evaluate(() => JSON.parse(JSON.stringify(Fatture.vive()[0])));
    expect([f.lingua, f.totali.totale, f.totali.bolloDaVersare]).toEqual(['it-en', 1042, 2]);
    const { t } = await pdfDi(page, f.id);
    for (const s of ['Customer', 'Fee', 'INPS social security surcharge 4%', 'Stamp duty reimbursement', 'Total', 'Transaction without Italian VAT', 'Stamp duty paid virtually on the electronic', 'Italian Exchange System (SdI)', 'Reverse charge', '1.042,00'])
      expect(t, s).toContain(s);
    expect(t).not.toContain('XXXXXXX');
    expect((await res(page, 'T', Q4)).bolli).toEqual([1, 2]);
  });

  test('EN2: «Solo italiano» → stessa copia senza inglese, conti uguali', async () => {
    await estera(); await page.evaluate(() => { D().fatture.x1.lingua = 'it'; changed(); });
    const { t } = await pdfDi(page, 'x1');
    expect(t).toContain('Rimborso imposta di bollo'); expect(t).toContain('1.042,00');
    for (const s of ['Invoice', 'Customer', 'Stamp duty']) expect(t, s).not.toContain(s);
    expect(t).not.toMatch(/\bTotal\b/);
  });

  test('EN3: 60,00 senza rivalsa → niente bollo, né in italiano né in inglese', async () => {
    await estera({ comp: 60, riv: 0 }); await page.evaluate(() => { D().fatture.x1.lingua = 'it-en'; changed(); });
    const f = await dati(page, 'x1'); expect([f.totali.totale, f.totali.bolloDaVersare]).toEqual([60, 0]);
    const { t } = await pdfDi(page, 'x1');
    for (const s of ['bollo', 'Stamp duty']) expect(t, s).not.toContain(s);
    expect(t).toContain('Transaction without Italian VAT'); // la copia resta in due lingue
  });

  test('EN4: bollo pagato dal professionista → 1.040,00, riga del bollo virtuale sì, «Rimborso imposta di bollo» no', async () => {
    await estera({ bollo: false });
    await page.evaluate(() => { const f = D().fatture.x1; f.lingua = 'it-en'; f.regole.bollo = false; Object.assign(f.totali, { bolloDaVersare: 2, bolloDovuto: true }); changed(); });
    const { t } = await pdfDi(page, 'x1');
    expect(t).toContain('1.040,00'); expect(t).toContain('Imposta di bollo assolta in modo virtuale'); expect(t).toContain('Stamp duty paid virtually');
    expect(t).not.toContain('Rimborso imposta di bollo'); expect(t).not.toContain('Stamp duty reimbursement');
  });
});

// ======================= 5 · fattura su carta dei sanitari (04 t98 §5, 03 t98) =======================
test.describe('v30 · sanitari (SN1-SN6, SC5, XP4, XP14)', () => {
  test.describe.configure({ mode: 'serial' });
  let d, page;
  test.beforeAll(async ({ browser }) => { d = await nuovoDispositivo(browser, { ora: OGGI_P4 }); page = d.page; await base(page); });
  test.afterAll(() => d.ctx.close());

  test('Impostazioni: «Attività sanitaria verso pazienti» con la nota sul PIN; si salva', async () => {
    await page.evaluate(() => { tab = 'pro'; render(); }); await page.locator('#foldPiva summary').click();
    await expect(page.locator('#pvPinNota')).toBeHidden();
    await page.check('#pvSan');
    await expect(page.locator('#pvPinNota')).toBeVisible();
    await expect(page.locator('#pvPinNota p')).toHaveText('Ci saranno i nomi dei tuoi pazienti: se altri usano questo telefono, accendi il PIN.');
    await page.click('#pvSalva'); await expect(page.locator('#toast')).toHaveText('✓ Partita IVA salvata.');
    expect(await page.evaluate(() => D().piva.conf.sanitaria)).toBe(true);
  });

  test('XP4: paziente senza codice fiscale o con l’ultima lettera sbagliata → errore, non si salva', async () => {
    await page.evaluate(() => Clienti.apri({})); await page.check('input[name=clTipo][value=persona]');
    await page.fill('#clNome', 'Paziente Esempio'); await page.click('[data-clsalva]');
    await expect(page.locator('#clCfErr')).toHaveText('Scrivi il codice fiscale del paziente: va sulla fattura.');
    await page.fill('#clCf', CF_P.slice(0, 15) + (CF_P[15] === 'A' ? 'B' : 'A')); await page.click('[data-clsalva]');
    await expect(page.locator('#clCfErr')).toHaveText('Controlla il codice fiscale: l’ultimo carattere non torna.');
    expect(await page.evaluate(() => Object.values(D().clienti).filter(c => c.tipo === 'persona').length)).toBe(0);
    await page.fill('#clCf', CF_P); await page.click('[data-clsalva]');
    await expect(page.locator('#clModal')).toBeHidden();
    await page.evaluate(() => { const c = Object.values(D().clienti).find(c => c.tipo === 'persona'); D().clienti.p1 = Object.assign({}, c, { id: 'p1', via: 'Via Lago 2', cap: '10100', comune: 'Torino', prov: 'TO' }); if (c.id !== 'p1') delete D().clienti[c.id]; changed(); });
  });

  test('SN1: 2 sedute da 60,00 al paziente → su carta, 122,00 con la marca; PDF con «Paziente», codice fiscale, diciture, riquadro; fuori dai bolli, dentro Emesse', async () => {
    // senza rivalsa INPS, come un sanitario con la sua cassa (04 t98 SN1: 120 + 2)
    await page.evaluate(() => { D().piva.conf.rivalsa = false; changed(); });
    await page.evaluate(() => FattNuova.nuova()); await page.click('#faCli'); await page.click('[data-facl="p1"]');
    await expect(page.locator('input[name=faTipo]')).toHaveCount(0);
    await expect(page.locator('#faBody .facartan')).toHaveText('Fattura su carta per il paziente: è l’originale. La stampi o la mandi in PDF.');
    await expect(page.locator('label[for=faQ0]')).toHaveText('Sedute (facoltativo)');
    await page.fill('#faNum', '4'); await page.fill('#faData', '2026-11-10');
    await page.fill('#faQ0', '2'); await page.fill('#faP0', '60');
    await page.click('[data-favedi]'); await page.click('[data-fasalva]'); await expect(page.locator('#toast')).toHaveText('✓ Fattura 4/2026 salvata.');
    const f = await page.evaluate(() => JSON.parse(JSON.stringify(Fatture.vive().find(f => f.numero === 4))));
    expect([f.tipoDoc, f.totali.totale, f.totali.bolloDaVersare, f.totali.bolloDovuto, f.cliente.cf]).toEqual(['fattura-carta', 122, 0, true, CF_P]);
    await page.evaluate(id => { D().fatture[id].id = id; }, f.id);
    const { t } = await pdfDi(page, f.id);
    for (const s of ['Fattura n. 4/2026 del 10/11/2026', 'Paziente', 'Paziente Esempio', 'C.F. ' + CF_P, 'Prestazione sanitaria', 'Sedute', 'Rimborso imposta di bollo', '122,00', 'Documento emesso in forma cartacea', 'regime forfettario', 'Marca da bollo'])
      expect(t, s).toContain(s);
    expect(t).not.toContain('Copia di cortesia');
    const c = await pdfDi(page, f.id, { copia: true });
    expect(c.t).toContain('Imposta di bollo'); expect(c.t).toContain('assolta sull’originale'); expect(c.t).not.toContain('Marca da bollo');
    expect(await res(page, 'T', Q4)).toMatchObject({ em: [1, 122], bolli: [0, 0], carta: [1, 122] });
    await page.evaluate(id => { window.__sn1 = id; }, f.id);
  });

  test('SN2 e SN4: 2 sedute da 35,00 → 70,00 senza marca né riquadro; la sua nota su carta senza marca', async () => {
    await carta(page, { id: 's2', numero: 5, data: '2026-11-11', sedute: 2, prezzo: 35 });
    const f = await dati(page, 's2'); expect([f.totali.totale, f.totali.bolloDovuto]).toEqual([70, false]);
    expect((await pdfDi(page, 's2')).t).not.toContain('Marca da bollo');
    await det(page, 's2'); await corr(page, 'Annulla con una nota di credito');
    await expect(page.locator('#ncBody .famarcan')).toHaveCount(0);
    await page.fill('#ncData', '2026-11-12'); await page.click('[data-ncsalva]'); await expect(page.locator('#ncModal')).toBeHidden();
    const n = await notaDi(page, 's2'); expect([n.serie, n.numero, n.forma, n.totali.totale, n.totali.bolloDovuto]).toEqual(['NC', 1, 'carta', -70, false]);
    expect((await pdfDi(page, n.id)).t).not.toContain('Marca da bollo');
  });

  test('SC5 + SN3: su carta niente «Lo SdI l’ha scartata»; nota NC 2/2026 −120,00 con la marca, la 4 «Annullata», fuori da Da incassare, il suo bollo resta', async () => {
    const id = await page.evaluate(() => window.__sn1);
    await det(page, id); await page.click('#faBody [data-fd="corr"]');
    await expect(page.locator('#dlgMsg [data-o] b')).toHaveText(['Annulla con una nota di credito']);
    await page.click('#dlgMsg [data-o="0"]');
    await expect(page.locator('#ncNum')).toHaveValue('2');
    await expect(page.locator('#ncBody .famarcan')).toHaveText('Sull’originale della nota va una marca da 2 €.');
    await page.fill('#ncData', '2026-11-12'); await page.click('[data-ncsalva]');
    await expect(page.locator('#toast')).toHaveText('✓ Nota di credito salvata: la 4/2026 è annullata.');
    await expect(page.locator('#faBody')).toContainText('Annullata con la nota di credito NC 2/2026 del 12/11/2026.');
    const n = await notaDi(page, id);
    expect([n.serie, n.numero, n.totali.totale, n.totali.bolloDaVersare, n.totali.bolloDovuto]).toEqual(['NC', 2, -120, 0, true]);
    expect(await page.evaluate(id => FattPdf.nomeFile(Fatture.fattura(id)), n.id)).toBe('Nota di credito NC 2-2026.pdf');
    const { t } = await pdfDi(page, n.id);
    for (const s of ['Nota di credito n. NC 2/2026 del 12/11/2026', 'Storno totale della fattura n. 4/2026 del 10/11/2026', 'Paziente Esempio', 'Marca da bollo']) expect(t, s).toContain(s);
    const r = await res(page, 'T', Q4);
    expect(r).toMatchObject({ bolli: [0, 0], ann: [2, 192] });
    expect(r.da).toEqual([0, 0]);
  });

  test('SN6: note su carta NC 1, NC 2 e NC 4 → «Manca la NC 3/2026» nella finestra; nel resoconto «Numeri mancanti fra le note su carta nel 2026: NC 3.»', async () => {
    await carta(page, { id: 's6', numero: 6, data: '2026-11-20' });
    await det(page, 's6'); await corr(page, 'Annulla con una nota di credito');
    await page.fill('#ncNum', '4'); await page.locator('#ncData').focus();
    await expect(page.locator('#ncAvv .fawbox')).toHaveText('⚠ Manca la NC 3/2026: le note su carta vanno numerate senza buchi. Controlla il numero prima di salvare.');
    await page.click('[data-ncsalva]'); await expect(page.locator('#ncModal')).toBeHidden();
    expect((await res(page, 'A', ANNO)).nc).toEqual([3]);
    await page.evaluate(() => { FattNuova.chiudi(); Comm.apri('fat'); Comm.stato().P = CommCalc.periodo('A', { y: 2026 }); Comm.renderPagina(); });
    await expect(page.locator('#comBody')).toContainText('Numeri mancanti fra le note su carta nel 2026: NC 3.');
  });

  test('SN5 = TS3: nota su una fattura su carta già pagata → avviso C2 e del Sistema TS; nota da vedere con il commercialista', async () => {
    await carta(page, { id: 's5', numero: 7, data: '2026-11-21', inc: '2026-11-22' });
    await det(page, 's5'); await corr(page, 'Annulla con una nota di credito');
    await expect(page.locator('#dlgMsg')).toContainText('La 7/2026 è già pagata');
    await expect(page.locator('#dlgMsg')).toContainText('Se l’avevi già comunicata al Sistema TS, va corretta: chiedi al commercialista.');
    await page.click('#dlgBtns button:has-text("Prepara la nota su carta")');
    await expect(page.locator('#ncBody .fawbox', { hasText: 'Sistema TS' })).toContainText('La 7/2026 è già pagata');
    await expect(page.locator('[data-ncsalva]')).toHaveText('Salva la nota');
    await page.click('[data-ncsalva]'); await expect(page.locator('#ncModal')).toBeHidden();
    const n = await notaDi(page, 's5'); expect([n.effetto, n.forma, n.numero]).toEqual(['c2', 'carta', 5]);
    expect((await dati(page, 's5')).stato).toBe('pagata');
    await det(page, n.id); await expect(page.locator('#faBody')).toContainText('Se l’avevi già comunicata al Sistema TS, va corretta: chiedi al commercialista.');
  });

  test('XP14: la fattura originale nel cestino → la nota su carta resta collegata e con i dati del paziente', async () => {
    const n0 = await notaDi(page, 's6');
    await page.evaluate(() => Fatture.nelCestino('s6'));
    const n = await page.evaluate(id => JSON.parse(JSON.stringify(Fatture.fattura(id))), n0.id);
    expect([n.rif, n.rifNome, n.cliente.nome, n.cliente.cf, !!n.deleted]).toEqual(['s6', '6/2026', 'Paziente Esempio', CF_P, false]);
    await det(page, n.id); await expect(page.locator('#faBody')).toContainText('6/2026');
    expect((await pdfDi(page, n.id)).t).toContain('Paziente Esempio');
    expect(d.errori).toEqual([]);
  });
});

// ======================= 6 · Sistema Tessera Sanitaria (04 t98 §6, 03 Z10) =======================
test.describe('v30 · promemoria del Sistema TS (TS1, TS2, TS4, XP2)', () => {
  const FRASE = (y, d) => `Ricorda: le spese sanitarie pagate nel ${y} vanno comunicate al Sistema Tessera Sanitaria entro il ${d}. Soldirini non le invia.`;
  test('TS4: nessuna fattura su carta pagata → nessun promemoria; TS1 + XP2: pagata il 12/11 → riga «…entro il 01/02/2027»; dal 02/01/2027 in evidenza con [L’ho fatto], senza nomi né importi', async ({ browser }) => {
    const { ctx, page, errori } = await nuovoDispositivo(browser, { ora: OGGI_P4 });
    await base(page); await sanitario(page); await carta(page, { id: 's1', numero: 4, data: '2026-11-10' });
    await page.evaluate(() => { tab = 'fat'; render(); });
    await expect(page.locator('#fatBody .fats, #fatBody .fatsr')).toHaveCount(0);
    await page.evaluate(() => { D().fatture.s1.stato = 'pagata'; D().fatture.s1.dataIncasso = '2026-11-12'; changed(); render(); });
    await expect(page.locator('#fatBody .fatsr')).toHaveText(FRASE(2026, '01/02/2027'));
    await expect(page.locator('#fatBody .fats')).toHaveCount(0);
    // XP2: tre pazienti, stessa frase
    await carta(page, { id: 's2', numero: 5, data: '2026-11-11', inc: '2026-11-15' }); await carta(page, { id: 's3', numero: 6, data: '2026-11-12', inc: '2026-11-16' });
    await page.clock.setFixedTime(new Date('2027-01-02T09:00:00+01:00')); await page.evaluate(() => { tab = 'fat'; render(); });
    await expect(page.locator('#fatBody .fats p').first()).toHaveText(FRASE(2026, '01/02/2027'));
    const testo = await page.locator('#fatBody .fats').textContent();
    expect(testo).not.toMatch(/Paziente|122|366|\b3\b/);
    await page.click('#fatBody [data-fats="2026"]');
    expect(await page.evaluate(() => D().piva.ts['2026'])).toBe(true);
    await expect(page.locator('#fatBody .fats')).toHaveCount(0);
    await expect(page.locator('#fatBody .fatsr')).toHaveText(FRASE(2026, '01/02/2027'));
    // dopo la scadenza niente più
    await page.clock.setFixedTime(new Date('2027-02-02T09:00:00+01:00')); await page.evaluate(() => render());
    await expect(page.locator('#fatBody .fats, #fatBody .fatsr')).toHaveCount(0);
    expect(errori).toEqual([]); await ctx.close();
  });

  test('TS2: carta del 20/12/2026 pagata l’08/01/2027 → spesa 2027 («entro il 31/01/2028»), non conta nel 2026', async ({ browser }) => {
    const { ctx, page, errori } = await nuovoDispositivo(browser, { ora: '2027-01-10T10:00:00+01:00' });
    await base(page); await sanitario(page); await carta(page, { id: 's1', numero: 9, data: '2026-12-20', inc: '2027-01-08' });
    await page.evaluate(() => { tab = 'fat'; render(); });
    await expect(page.locator('#fatBody .fats')).toHaveCount(0);
    await expect(page.locator('#fatBody .fatsr')).toHaveText(FRASE(2027, '31/01/2028'));
    expect((await res(page, 'A', ANNO)).ts).toBe(null);
    expect((await res(page, 'A', { y: 2027 })).ts).toEqual([2027, 1, 122, '2028-01-31']);
    expect(errori).toEqual([]); await ctx.close();
  });
});

// ======================= 7 · resoconto per il commercialista con P5 (04 t98 §7.2, 03 XP13) =======================
test('v30 · RE3, RE5, XP13: 4° trimestre con la carta pagata e la scartata; anno = stima P1; elenco con nome e codice fiscale del paziente, senza descrizione; zip con la copia della carta', async ({ browser }) => {
  test.setTimeout(120000);
  const { ctx, page, errori } = await nuovoDispositivo(browser, { ora: OGGI_P4 });
  await base(page); await sanitario(page);
  await fatture(page, [...T3, { id: 'f23', numero: 23, data: '2026-10-02' }]); await nota(page, N1);
  await carta(page, { id: 's1', numero: 22, data: '2026-11-10', inc: '2026-11-12' });
  await page.evaluate(() => { Object.assign(D().fatture.f23, { stato: 'scartata', dataScarto: '2026-10-05' }); changed(); render(); }); // RE4
  await nota(page, { id: 'n2', num: 'N2', data: '2026-09-20', rif: 'f14', eff: 'c2', forma: 'all', file: 'xml' }); // NC2: nota su fattura pagata
  const q4 = await res(page, 'T', Q4);
  expect(q4).toMatchObject({ em: [1, 122], inc: [1, 122], bolli: [0, 0], carta: [1, 122], sc: [1, 1042], da: [2, 1356], ts: [2026, 1, 122, '2027-02-01'] });
  const a = await res(page, 'A', ANNO);
  expect(a.inc[1]).toBe(await stima(page)); expect(a.c2).toEqual(['n2']); expect(a.note).toEqual([1, -1040]);
  await page.evaluate(() => { Comm.apri('fat'); Comm.stato().P = CommCalc.periodo('T', { y: 2026, q: 4 }); Comm.renderPagina(); });
  await expect(page.locator('#comBody .kv', { hasText: 'Fatture su carta' })).toContainText('1 · 122,00 €');
  await expect(page.locator('#comBody')).toContainText('Fatture su carta pagate nel 2026: 1 · 122,00 €: da comunicare al Sistema TS entro il 01/02/2027.');
  await expect(page.locator('#comBody .cmk12')).toContainText('dei tuoi pazienti');
  // XP13: elenco Excel e resoconto PDF dell'anno
  await page.evaluate(() => { Comm.stato().P = CommCalc.periodo('A', { y: 2026 }); Comm.renderPagina(); });
  const scarica = async k => { const [dl] = await Promise.all([page.waitForEvent('download'), page.click(`[data-cmscarica="${k}"]`)]); return fs.readFileSync(await dl.path()); };
  const x = await page.evaluate(async b => { const z = await JSZip.loadAsync(new Uint8Array(b)); return [await z.file('xl/worksheets/sheet1.xml').async('string'), await z.file('xl/worksheets/sheet2.xml').async('string')]; }, [...await scarica('xlsx')]);
  expect(x[0]).toContain('Paziente Esempio'); expect(x[0]).toContain(CF_P); expect(x[0]).toContain('su carta'); expect(x[0]).toContain('nota di credito');
  expect(x[0]).not.toContain('Prestazione sanitaria');
  expect(x[1]).toContain('Fatture su carta pagate nel 2026');
  const r = pdfTesto(await scarica('pdf'));
  expect(r.t).toContain('Paziente Esempio'); expect(r.t).not.toContain('Prestazione sanitaria'); expect(r.t).toContain('Sistema TS');
  const nomi = await page.evaluate(async b => Object.keys((await JSZip.loadAsync(new Uint8Array(b))).files), [...await scarica('zip')]);
  expect(nomi).toEqual(expect.arrayContaining(['Documenti P.IVA 2026/Fattura 22-2026.pdf', 'Documenti P.IVA 2026/Nota di credito N1-2026.pdf']));
  expect(errori).toEqual([]); await ctx.close();
});

// ======================= 8 · privacy e sicurezza (03 t98 XP1, XP3, XP5, XP15) =======================
test.describe('v30 · dati dei pazienti (XP1, XP3, XP5, XP15)', () => {
  let d, page;
  test.beforeEach(async ({ browser }) => { d = await nuovoDispositivo(browser, { ora: OGGI_P4 }); page = d.page; await base(page); await sanitario(page); await carta(page, { id: 's1', numero: 4, data: '2026-11-10' }); });
  test.afterEach(async () => { expect(d.errori).toEqual([]); await d.ctx.close(); });

  test('XP1: segnata pagata → nessun nome del paziente in toast, storico, nome del file, metadati del PDF; nessun evento nuovo', async () => {
    const ev0 = await page.evaluate(() => Object.keys(D().eventi).length);
    await det(page, 's1'); await page.fill('#faInc', '2026-11-12'); await page.click('[data-fd="fapaga"]');
    await expect(page.locator('#toast')).toHaveText('✓ Segnata pagata il 12/11/2026.');
    const r = await page.evaluate(() => [JSON.stringify(D().storico || []), FattPdf.nomeFile(Fatture.fattura('s1')), Object.keys(D().eventi).length]);
    expect(r[0]).not.toContain('Paziente'); expect(r[1]).toBe('Fattura 4-2026.pdf'); expect(r[2]).toBe(ev0);
    const { info } = await pdfDi(page, 's1'); expect(info).not.toContain('Paziente'); expect(info).toContain('Fattura 4-2026');
  });

  test('XP3: descrizione con <img onerror> e U+202E → resta testo nella pagina e nel PDF', async () => {
    const D0 = '<img src=x onerror="window.__xp3=1">‮abc';
    await page.evaluate(d => { D().fatture.s1.righe[0].desc = d; changed(); render(); }, D0);
    await det(page, 's1'); await page.click('#faBody [data-fd="doc"]');
    await expect(page.locator('.fadoc td').first()).toContainText('<img src=x onerror=');
    expect(await page.evaluate(() => window.__xp3)).toBeUndefined();
    const { t } = await pdfDi(page, 's1'); expect(t).toContain('img src=x onerror');
  });

  test('XP5: copia di sicurezza con una fattura su carta, senza password → «i nomi dei tuoi pazienti» due volte', async () => {
    await page.evaluate(() => { tab = 'pro'; render(); (e => { for (let d = e && e.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; })($('cpBox')); document.querySelector('#cpBox [data-cp=salva]').click(); });
    await expect(page.locator('#cpBody .cpfatt')).toHaveText('Le fatture sono dentro la copia. Contiene i dati dei tuoi clienti e i nomi dei tuoi pazienti: proteggila con la password.');
    await page.click('.cpopt[data-pw="0"]'); await page.click('[data-cp=continua]');
    await expect(page.locator('#cpBody .cpfatt')).toContainText('Senza password chi apre il file vede anche i dati dei tuoi clienti e i nomi dei tuoi pazienti.');
  });

  test('XP15: «Elimina i dati di un mese» con una fattura su carta nel mese → la frase di F27 e la fattura resta', async () => {
    await page.evaluate(() => EliminaMese.apri('2026-11'));
    await expect(page.locator('.emfatt')).toHaveText('Fatture e clienti restano: sono documenti fiscali, che si conservano per anni.');
    expect(JSON.stringify(await page.evaluate(() => EliminaMese.raccogli('2026-11')))).not.toContain('Paziente');
    expect(await page.evaluate(() => !!Fatture.fattura('s1'))).toBe(true);
  });
});

// ======================= 9 · telefono con la versione di prima (03 t98 Z8, XP12) =======================
// con SOLDIRINI_SITI_PRIMA (cartelle dei siti della v28 e della v29) gira sul codice vero; senza, solo con la v30 su tutti e due i telefoni
const PRIMA = (process.env.SOLDIRINI_SITI_PRIMA || '').split(',').filter(Boolean).map(x => path.resolve(x));
for (const sito of [null, ...PRIMA]) test(`v30 · XP12: un telefono con la versione di prima non mostra carta e note e non le cancella${sito ? ' · ' + path.basename(path.dirname(sito)) : ''}`, async ({ browser }) => {
  const drive = new DriveFinto();
  const A = await nuovoDispositivo(browser, { drive, ora: OGGI_P4 }); await accedi(A.page); await base(A.page); await sanitario(A.page);
  await fatture(A.page, [{ id: 'f18', numero: 18, data: '2026-09-01' }]); await nota(A.page, N1); await carta(A.page, { id: 's1', numero: 19, data: '2026-11-10', inc: '2026-11-12' });
  await aspettaSync(A.page);
  const B = await nuovoDispositivo(browser, { drive, ora: OGGI_P4, ...(sito ? { sito } : {}) }); await accediEsistente(B.page);
  const vede = await B.page.evaluate(() => !!(window.Fatture && Fatture.fattura('s1')) || !!(window.Fatture && Fatture.fattura('n1')));
  expect(vede).toBe(!sito);
  await B.page.evaluate(() => { D().fissi = { f9: { id: 'f9', cat: 'casa', nome: 'Affitto', importo: '500', giorno: '3', dal: '2026-01', al: '', rate: '', nota: '', updatedAt: Date.now() } }; changed(); });
  await sincronizza(B.page);
  const j = JSON.parse(drive.fileDati()[0].corpo);
  expect([j.fissi.f9.importo, j.fatture.s1.tipoDoc, j.fatture.s1.cliente.cf, j.fatture.n1.tipoDoc, j.fatture.n1.rif, j.fatture.n1.totali.totale]).toEqual(['500', 'fattura-carta', CF_P, 'nota-credito', 'f18', -1040]);
  await sincronizza(A.page);
  expect(await A.page.evaluate(() => [Fatture.fattura('s1').totali.totale, Fatture.annullata(Fatture.fattura('f18')), D().fissi.f9.importo])).toEqual([122, true, '500']);
  expect(A.errori).toEqual([]); expect(B.errori).toEqual([]);
});

// ======================= 10 · cosa non cambia =======================
test('v30 · versione 30, FORMATO_DATI 2, CSP uguale; senza partita IVA niente di nuovo; informativa con carta, note e Sistema TS', async ({ browser }) => {
  const { ctx, page, errori } = await nuovoDispositivo(browser, { ora: OGGI_P4 });
  expect(await page.evaluate(() => [window.SOLDIRINI_CONFIG.FORMATO_DATI, APP_VERSIONE, $('ncModal').hidden, !!document.querySelector('#pvSan, #fatBody .fats, #fatBody .fatsr')])).toEqual([2, '68', true, false]);
  await page.evaluate(() => { tab = 'pro'; render(); }); await expect(page.locator('#pvSan')).toHaveCount(0);
  const html = await page.evaluate(async () => (await (await fetch('index.html')).text()));
  expect(html).toContain(`content="default-src 'self'`);
  const t = await page.evaluate(async () => (await (await fetch('privacy.html')).text()));
  expect(t).toContain('(versione 67.2)'); expect(t).toContain('fatture su carta</b> (solo per i sanitari) <b>e note di credito'); expect(t).toContain('Sistema Tessera Sanitaria');
  expect(errori).toEqual([]); await ctx.close();
});

// ======================= 11 · loadScript (problema di prima, chiesto da 00 nella verifica di P5) =======================
test('v30 · due pdfLib() e due pdfJs() insieme: il secondo aspetta l’oggetto giusto, niente errore «caricamento»; un file che non si carica dà errore a tutti e due', async ({ browser }) => {
  const { ctx, page, errori } = await nuovoDispositivo(browser, { ora: OGGI_P4 });
  const r = await page.evaluate(async () => {
    const t0 = Date.now(), L = await Promise.all([pdfLib(), pdfLib(), pdfJs(), pdfJs()]);
    return { lib: L[0] === window.PDFLib && L[1] === window.PDFLib && !!L[0].PDFDocument, js: L[2] === window.pdfjsLib && L[3] === window.pdfjsLib, ms: Date.now() - t0,
      script: document.querySelectorAll('script[src="lib/pdf-lib.min.js"]').length };
  });
  expect(r.lib).toBe(true); expect(r.js).toBe(true); expect(r.script).toBe(1); expect(r.ms).toBeLessThan(10000);
  // file che non si carica: anche chi aspetta riceve l'errore, subito (non dopo 15 s)
  await page.route('**/lib/nonce.js', r => r.abort());
  const e = await page.evaluate(async () => (await Promise.allSettled([loadScript('lib/nonce.js'), loadScript('lib/nonce.js')])).map(x => x.status + ':' + (x.reason ? x.reason.message : '')));
  expect(e).toEqual(['rejected:Non riesco a caricare lib/nonce.js', 'rejected:Non riesco a caricare lib/nonce.js']);
  expect(errori).toEqual([]); await ctx.close();
});
