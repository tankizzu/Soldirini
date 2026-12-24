// 50 · nel 730 anche spese sanitarie (R1), familiari a carico (R2) e NASpI (R3): scelte di Ste del 17/12/2026.
// Piano report/01-sviluppo-piano-730-voci-2026-12-17.md; regole di 07 e 04 (D1-D7), schermate di 02, condizioni di 03 (SA, FA).
// Conti sulle funzioni pure e prove nella pagina. Solo dati inventati (D-089). Orologio fisso: venerdì 4 dicembre 2026.
const path = require('path');
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, accediEsistente, dopoAvvio, sincronizza } = require('./helpers/app');

globalThis.window = globalThis;
const SITO = process.env.SOLDIRINI_SITO || path.join(__dirname, '..', 'soldirini');
require(path.join(SITO, 'numeri.js')); require(path.join(SITO, 'stipcalc.js')); require(path.join(SITO, 'pencalc.js'));
require(path.join(SITO, 'spesecalc.js')); require(path.join(SITO, 'tassecalc.js'));
const SC = globalThis.StipCalc, SPC = globalThis.SpeseCalc, TC = globalThis.TasseCalc;
const S730 = d => SC.stima730(Object.assign({ y: 2026 }, d));

const OGGI = '2026-12-04T10:00:00+01:00';
async function telefono(browser, drive = new DriveFinto()) {
  const d = await nuovoDispositivo(browser, { drive, ora: OGGI, telefono: true });
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && Archivio.avviata); await dopoAvvio(d.page); return d;
}
// un lavoro a paga mensile (1.500 € al mese, tutto l'anno) e la pagina Tasse del 2026
async function unLavoro(page, { tasse = null } = {}) {
  await page.evaluate(tasse => {
    D().lavori = {}; D().turni = {}; D().buste = {};
    const l = Stip15.nuovoLavoro('mensile'); Object.assign(l, { id: 'a', nome: 'Lavoro a', paga: { tipo: 'mensile', importo: '1500', divisore: 168 }, dal: '2026-01-01', al: '' }); D().lavori.a = l;
    if (tasse) { const I = impost(); I.tasse = I.tasse || {}; I.tasse['2026'] = Object.assign({ altri: '', add: 2.5 }, tasse); }
    changed(); cur = '2026-12'; tab = 'tas'; render();
  }, tasse);
}
// 69: «Per il 730» è una pagina sua; apri(page,'per730') ci va e apre tutte le sezioni
const apri = async (page, fid) => {
  if (fid === 'per730') { await page.evaluate(() => { vai730(); document.querySelectorAll('#detrBody details.fold').forEach(d => { d.open = true; }); }); return page.locator('#detrBody'); }
  if (await page.evaluate(() => tab) === 'detr') await page.evaluate(() => { tab = 'tas'; render(); });
  await page.evaluate(fid => { const d = document.querySelector(`#tasList details[data-fold="tas:${fid}"]`); if (d) d.open = true; }, fid); return page.locator(`#tasList details[data-fold="tas:${fid}"]`); };
const T26 = page => page.evaluate(() => JSON.parse(JSON.stringify(impost().tasse['2026'] || {})));

test.describe('50 · conti (07, 04)', () => {
  test('R1 · spese sanitarie: 19% oltre 129,11 €; sopra 15.493,71 € «rate»; l’esempio di 07 (17.400 €, 800 € di spese)', () => {
    expect([SC.sanitarie730(100), SC.sanitarie730(800), SC.sanitarie730(20000)]).toEqual([
      { base: 100, detr: 0, rate: false }, { base: 800, detr: 127.47, rate: false }, { base: 20000, detr: 3775.47, rate: true }]);
    const r = S730({ lavori: [{ tipo: 'dip', R: 17400 }], sanitarie: { base: 800 } });
    expect([r.cuneo.spetta, r.detrazioni.san, r.sanitarie.detr]).toEqual([835.2, 127.47, 127.47]);
    const senza = S730({ lavori: [{ tipo: 'dip', R: 17400 }] });
    expect(Math.round((senza.netta - r.netta) * 100) / 100).toBe(127.47);
    expect(r.ti).toEqual(senza.ti); // D2: le spese sanitarie non toccano il trattamento integrativo
  });
  test('R2 · familiari: coniuge 690 €, figlio di 22 anni al 50% (coefficiente troncato a 4 cifre), figlio sotto 21 anni senza detrazione', () => {
    const f = SC.familiari730([{ tipo: 'coniuge', mesi: 12 }, { tipo: 'figlio', nato: '2004-05', mesi: 12, quota: 50 }, { tipo: 'figlio', nato: '2015-03', mesi: 12, quota: 100 }], 17400, 2026);
    expect(f).toEqual({ tot: 1077.98, righe: [{ tipo: 'coniuge', mesi: 12, detr: 690 }, { tipo: 'figlio', mesi: 12, detr: 387.98 }, { tipo: 'figlio', mesi: 0, detr: 0 }], n: 2 });
  });
  test('R2 · due figli che danno la detrazione alzano la soglia a 110.000 €; genitore per 6 mesi; F1 di 04: il figlio con disabilità solo dai 21 anni, anche dopo i 30', () => {
    const f = SC.familiari730([{ tipo: 'figlio', nato: '1997-03', mesi: 12, quota: 100 }, { tipo: 'figlio', nato: '2003-01', mesi: 12, quota: 100 }, { tipo: 'genitore', mesi: 6 }], 30000, 2026);
    expect(f).toEqual({ tot: 1616.06, righe: [{ tipo: 'figlio', mesi: 12, detr: 690.84 }, { tipo: 'figlio', mesi: 12, detr: 690.84 }, { tipo: 'genitore', mesi: 6, detr: 234.38 }], n: 3 });
    const g = SC.familiari730([{ tipo: 'figlio', nato: '1997-03', mesi: 12, quota: 100 }, { tipo: 'figlio', nato: '2010-01', mesi: 12, quota: 100, disabile: true }, { tipo: 'genitore', mesi: 6 }], 30000, 2026);
    expect(g).toEqual({ tot: 884.37, righe: [{ tipo: 'figlio', mesi: 12, detr: 649.99 }, { tipo: 'figlio', mesi: 0, detr: 0 }, { tipo: 'genitore', mesi: 6, detr: 234.38 }], n: 2 });
    const h = SC.familiari730([{ tipo: 'figlio', nato: '1997-03', mesi: 12, quota: 100 }, { tipo: 'figlio', nato: '2003-01', mesi: 12, quota: 100 }, { tipo: 'figlio', nato: '1990-06', mesi: 12, quota: 100, disabile: true }], 30000, 2026);
    expect(h.righe.map(r => [r.mesi, r.detr])).toEqual([[12, 722], [12, 722], [12, 722]]);
    expect(SC.mesiFiglio730({ nato: '2005-09', mesi: 12, disabile: true }, 2026)).toBe(4);
  });
  test('D7 · il figlio conta fino al mese prima dei 30 anni; D3 · un solo tetto a zero', () => {
    expect(SC.familiari730([{ tipo: 'figlio', nato: '1996-07', mesi: 12, quota: 100 }], 20000, 2026).righe[0].mesi).toBe(6);
    const r = S730({ lavori: [{ tipo: 'dip', R: 9000 }], sanitarie: { base: 5000 }, familiari: { lista: [{ tipo: 'coniuge', mesi: 12 }], busta: 'no' } });
    expect(r.netta).toBe(0);
  });
  test('R3 · NASpI senza detrazioni chieste: ritenuta piena 23%, niente detrazioni né integrativo, il cuneo sì (d’ufficio dal 2026, 07 e 04 P1) salvo rinuncia; con le detrazioni tutto', () => {
    const L = [{ tipo: 'dip', R: 12000, dal: '2026-05-01' }];
    const no = S730({ lavori: L, naspi: { R: 4000, dal: '2026-01-01', al: '2026-04-30', detr: false } });
    expect(no.buste[1]).toEqual({ tipo: 'naspi', R: 4000, g: 120, irpef: 920, cuneo: 212, ti: 0 });
    const rin = S730({ lavori: L, naspi: { R: 4000, dal: '2026-01-01', al: '2026-04-30', detr: false, rinuncia: true } });
    expect(rin.buste[1].cuneo).toBe(0);
    expect(S730({ lavori: L, naspi: { R: 4000, dal: '2026-01-01', al: '2026-04-30', detr: true, rinuncia: true } }).buste[1].cuneo).toBe(0);
    expect(S730({ y: 2025, lavori: [{ tipo: 'dip', R: 12000, dal: '2025-05-01' }], naspi: { R: 4000, dal: '2025-01-01', al: '2025-04-30', detr: false } }).buste[1].cuneo).toBe(0);
    const si = S730({ lavori: L, naspi: { R: 4000, dal: '2026-01-01', al: '2026-04-30', detr: true } });
    expect(si.buste[1]).toEqual({ tipo: 'naspi', R: 4000, g: 120, irpef: 277.26, cuneo: 212, ti: 394.52 });
    expect([no.R, no.naspi, no.separati]).toEqual([16000, { R: 4000 }, 2]);
  });
  test('raccolta: solo le spese con la spunta e dell’anno; la NASpI spenta non conta; i familiari senza nome', () => {
    const SP = { a: { data: '2026-03-01', importo: 50, cat: 'salute', san: true }, b: { data: '2026-04-01', importo: 30, cat: 'salute' }, c: { data: '2025-12-30', importo: 99, san: true }, d: { data: '2026-05-01', importo: 20, san: true, deleted: true } };
    expect(SPC.sanitarieAnno(SP, '2026')).toEqual({ n: 1, tot: 50 });
    const V = TC.per730({ sanMano: '100,50', familiari: [{ id: 'x', tipo: 'coniuge', mesi: 12, nome: 'Mario', cf: 'XXX' }], naspi: { on: false, R: '4000' } }, { n: 1, tot: 50 });
    expect([V.sanTot, V.naspi, V.familiari.length]).toEqual([150.5, null, 1]);
    expect(Object.keys(V.familiari[0]).sort()).not.toContain('nome');
    expect(Object.keys(V.familiari[0]).sort()).not.toContain('cf');
  });
});

test.describe('50 · pagina Tasse', () => {
  test('con un reddito solo e niente da far valere: «Nessuna» e il pulsante apre «Per il 730»', async ({ browser }) => {
    const { page } = await telefono(browser); await unLavoro(page);
    await expect(page.locator('#tasList details[data-fold="tas:730vuota"] summary')).toContainText('Nessuna');
    await expect(page.locator('#tasList details[data-fold="tas:730"]')).toHaveCount(0);
    await (await apri(page, '730vuota')).locator('[data-apri730]').click();
    await expect(page.locator('#v-detr')).toBeVisible();
    await expect(page.locator('#p7Tit')).toHaveText('Per il 730 · 2026');
  });
  // 53 · saldo unico (P2, 04): ora «Da mettere da parte» comprende le spese scritte, con la riga delle voci del 730 (prima non cambiava)
  test('spese sanitarie scritte a mano: la dichiarazione compare con la riga e il rimborso; «Da mettere da parte» dà lo stesso rimborso', async ({ browser }) => {
    const { page } = await telefono(browser); await unLavoro(page);
    const st = () => page.evaluate(() => { const x = Object.assign({}, stimaTasse('2026')); delete x.T; return JSON.stringify(x); }); // T = le impostazioni scritte
    const prima = await st();
    await apri(page, 'per730'); await page.fill('#tasSanMano', '1000'); await page.locator('#tasSanMano').blur();
    expect((await T26(page)).sanMano).toBe('1000');
    const c = await apri(page, '730');
    await expect(c).toContainText('Spese sanitarie (19%)su 1.000,00 €− 165,47 €');
    await expect(c).toContainText('Aggiungi altre voci per il 730 ›');
    const dopo = JSON.parse(await st()), p0 = JSON.parse(prima);
    expect([p0.saldo, dopo.saldo, dopo.saldoApp, dopo.conguaglio, dopo.voci730]).toEqual([0, -165.47, 0, 0, -165.47]);
    for (const k of ['imp', 'irp', 'add', 'rit', 'altri']) expect(dopo[k], k).toBe(p0[k]); // le righe di prima non cambiano
    await expect(page.locator('#tasBox small.tit')).toHaveText('Probabile rimborso'); await expect(page.locator('#tasBox > b')).toHaveText('165,47 €');
    const st2 = await apri(page, 'stima');
    await expect(st2.locator('#tasVoci')).toContainText('Voci del 730familiari, spese da detrarre, bonus casa, colf e badante, mantenimento, fondo pensione, NASpI'); await expect(st2.locator('#tasVoci b')).toHaveText('− 165,47 €');
    await expect(st2).toContainText('È il risultato della dichiarazione qui sotto, con le voci che hai scritto.');
    await expect(page.locator('#per730 .sum')).toHaveText('165,47 €'); // 69: quanto si risparmia, non quanto si è speso
  });
  test('sopra 15.493,71 € l’avviso delle 4 rate', async ({ browser }) => {
    const { page } = await telefono(browser); await unLavoro(page, { tasse: { sanMano: '16000' } });
    await expect(await apri(page, 'per730')).toContainText('Sopra 15.493,71 € la detrazione si divide in 4 anni: chiedi al commercialista.');
  });
  test('foglio del familiare: «No» sul reddito non salva; figlio senza mese di nascita: errore; due figli «Figlio 1» e «Figlio 2»; niente nome', async ({ browser }) => {
    const { page } = await telefono(browser); await unLavoro(page);
    await (await apri(page, 'per730')).locator('[data-famnuovo]').click();
    await expect(page.locator('#famModal')).toBeVisible();
    await expect(page.locator('#famSave')).toBeDisabled();
    await page.click('[data-famtipo="figlio"]'); await page.click('[data-famred="no"]');
    await expect(page.locator('#famBody')).toContainText('Allora non è a carico per le tasse: non serve aggiungerlo.');
    await expect(page.locator('#famSave')).toBeDisabled();
    await page.click('[data-famred="si"]'); await page.click('#famSave');
    await expect(page.locator('#famErr')).toHaveText('Scegli il mese e l’anno di nascita.');
    await page.fill('#famNato', '2004-05'); await page.click('[data-fammesi="-1"]'); await expect(page.locator('#famMesi')).toHaveText('11');
    await page.click('#famSave'); await expect(page.locator('#famModal')).toBeHidden();
    await expect(page.locator('#detrBody [data-fam]')).toHaveText(['Figlio o figlia · nato 05/2004 · 11 mesi · 50%›']);
    await page.locator('#detrBody [data-famnuovo]').click(); await page.click('[data-famtipo="figlio"]'); await page.click('[data-famred="si"]');
    await page.fill('#famNato', '2003-01'); await page.click('[data-famquota="100"]'); await page.click('#famSave');
    await expect(page.locator('#detrBody [data-fam]')).toHaveText(['Figlio 1 · nato 05/2004 · 11 mesi · 50%›', 'Figlio 2 · nato 01/2003 · 12 mesi›']);
    const L = (await T26(page)).familiari;
    for (const f of L) expect(Object.keys(f).sort()).toEqual(['disabile', 'id', 'mesi', 'nato', 'quota', 'tipo']);
    // la domanda «già in busta» c'è perché c'è uno stipendio; la risposta si salva
    await page.click('[data-fambusta="no"]'); expect((await T26(page)).famBusta).toBe('no');
    await expect(await apri(page, '730')).toContainText('Familiari a carico2 familiari · già in busta: no');
    // togliere
    await apri(page, 'per730'); await page.locator('#detrBody [data-fam]').first().click(); await expect(page.locator('#famDel')).toBeVisible();
  });
  test('revisione 02: il figlio sotto i 21 anni lo dice e la scheda conta «1 familiare su 2»; rimborso senza segno, in verde; detrazione 19% con la riga sotto', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await unLavoro(page, { tasse: { sanMano: '910', famBusta: 'no', familiari: [{ id: 'c1', tipo: 'coniuge', mesi: 12, quota: 100, nato: '', disabile: false }, { id: 'f1', tipo: 'figlio', mesi: 12, quota: 50, nato: '2010-03', disabile: false }] } });
    const p = await apri(page, 'per730');
    await expect(p.locator('[data-fam]')).toHaveText(['Coniuge · 12 mesi›', 'Figlio o figlia · nato 03/2010 · 12 mesi · 50%Nel 2026 non dà detrazione: ha meno di 21 anni.›']);
    await expect(p).toContainText('Detrazione 19%su 910,00 € · franchigia 129,11 €148,37 €');
    const c = await apri(page, '730');
    await expect(c).toContainText('Familiari a carico1 familiare su 2 · già in busta: no');
    const s = c.locator('summary .sum'); await expect(s).toHaveText(/^rimborso \d/); await expect(s).toHaveClass(/\bok\b/);
    expect(errori).toEqual([]);
  });
  test('revisione 02: «da pagare» senza segno e non in verde', async ({ browser }) => {
    const { page } = await telefono(browser);
    await unLavoro(page, { tasse: { naspi: { on: true, dal: '2026-01-01', al: '2026-04-30', R: '4000', irpef: '0' } } });
    const s = (await apri(page, '730')).locator('summary .sum'); await expect(s).toHaveText(/^da pagare \d/); await expect(s).not.toHaveClass(/\bok\b/);
  });
  test('NASpI: interruttore, date e importo salvati nell’anno; spenta senza dati scritti si toglie da sola', async ({ browser }) => {
    const { page } = await telefono(browser); await unLavoro(page);
    await apri(page, 'per730'); await page.locator('#tasNaspi').check();
    await page.fill('[data-na="dal"]', '2026-01-01'); await page.fill('[data-na="al"]', '2026-04-30');
    await page.locator('[data-na="R"]').fill('4000'); await page.locator('[data-na="R"]').blur();
    await page.click('[data-nadetr="si"]');
    expect((await T26(page)).naspi).toEqual({ on: true, dal: '2026-01-01', al: '2026-04-30', R: '4000', detr: true });
    await expect(page.locator('label[for="naRin"]')).toHaveText('Ho chiesto all’INPS di non darmi il taglio del cuneoSe non te lo ricordi, lasciala spenta.'); /* 02 */
    await page.locator('#naRin').check(); expect((await T26(page)).naspi.rinuncia).toBe(true);
    await page.locator('#naRin').uncheck(); expect('rinuncia' in (await T26(page)).naspi).toBe(false);
    await expect(await apri(page, '730')).toContainText('di cui NASpI (INPS)4.000,00 €');
    await expect(page.locator('#per730 .sum')).toHaveText('—');
    // spenta prima di scrivere: nessuna domanda
    await page.evaluate(() => { impost().tasse['2026'].naspi = { on: true }; render(); });
    await apri(page, 'per730'); await page.locator('#tasNaspi').uncheck();
    expect((await T26(page)).naspi).toBeUndefined();
  });
});

test.describe('50 · spunta «Da detrarre nel 730» nella spesa (03 SA-1, SA-2)', () => {
  async function piu(page) { await page.click('nav.tabs button:has-text("Calendario")'); await page.click('#fab'); if ((await page.locator('#secSpese').getAttribute('open')) === null) await page.click('[data-cosa="secSpese"]'); }
  test('si accende solo toccando Salute, si spegne passando a un’altra categoria; la spesa dopo riparte spenta anche con Salute ricordata', async ({ browser }) => {
    const { page } = await telefono(browser);
    await piu(page);
    await expect(page.locator('#spPSan')).not.toBeChecked();
    await page.click('#evModal button:has-text("Salute")'); await expect(page.locator('#spPSan')).toBeChecked();
    await page.click('#evModal button:has-text("Supermercato")'); await expect(page.locator('#spPSan')).not.toBeChecked();
    await page.click('#evModal button:has-text("Salute")'); await page.fill('#spPImp', '12,50'); await page.click('#spPAdd');
    await expect(page.locator('#evSpP .sprow .p730')).toHaveText('730');
    await expect(page.locator('#spPSan')).not.toBeChecked(); // Salute resta scelta, la spunta no
    await page.fill('#spPImp', '3'); await page.click('#spPAdd'); await page.click('#evSave');
    const L = await page.evaluate(() => Object.values(D().spesePers).filter(s => !s.deleted).map(s => [s.importo, s.cat, s.san === true]).sort());
    expect(L).toEqual([[12.5, 'salute', true], [3, 'salute', false]]);
    expect(await page.evaluate(() => SpeseCalc.sanitarieAnno(D().spesePers, '2026'))).toEqual({ n: 1, tot: 12.5 });
  });
  test('il consiglio della password (02 §5, 03 SA-4): una volta sola, e niente se le copie hanno già la password', async ({ browser }) => {
    const { page } = await telefono(browser);
    await page.evaluate(() => { DB.meta.copia = { password: true }; });
    await piu(page); await page.click('#evModal button:has-text("Salute")'); await page.fill('#spPImp', '5'); await page.click('#spPAdd');
    await page.waitForTimeout(1200); await expect(page.locator('#toast')).not.toContainText('password');
    expect(await page.evaluate(() => !!impost().avvisoSan)).toBe(false);
    await page.evaluate(() => { DB.meta.copia = {}; });
    await page.click('#evModal button:has-text("Supermercato")'); await page.click('#evModal button:has-text("Salute")'); await page.fill('#spPImp', '6'); await page.click('#spPAdd');
    await expect(page.locator('#toast')).toContainText('Le spese sanitarie sono dati delicati: Soldirini ti consiglia una password per le copie.');
    expect(await page.evaluate(() => !!impost().avvisoSan)).toBe(true);
  });
  test('nel foglio della spesa la spunta si toglie e non resta niente; la spesa segnata si sincronizza con la spunta', async ({ browser }) => {
    const drive = new DriveFinto();
    const A = await telefono(browser, drive);
    const id = await A.page.evaluate(() => { const id = uid(); D().spesePers[id] = { id, data: '2026-12-04', importo: 40, cat: 'salute', nota: 'Visita', san: true, created: Date.now(), updatedAt: Date.now() }; changed(); return id; });
    await sincronizza(A.page);
    const B = await nuovoDispositivo(browser, { drive, ora: OGGI, telefono: true }); await accediEsistente(B.page); await dopoAvvio(B.page);
    expect(await B.page.evaluate(id => D().spesePers[id].san, id)).toBe(true);
    await A.page.click('nav.tabs button:has-text("Calendario")'); await A.page.click('#grid [data-day="2026-12-04"]');
    await expect(A.page.locator('#daySpese .p730')).toHaveText('730');
    await A.page.click('#daySpese [data-spapri]'); await expect(A.page.locator('#spmSan')).toBeChecked();
    await A.page.locator('#spmSan').uncheck(); await A.page.click('#spmOk'); await expect(A.page.locator('#spModal')).toBeHidden();
    expect(await A.page.evaluate(id => 'san' in D().spesePers[id], id)).toBe(false);
  });
});

test('50 · informativa versione 50 con la frase di 03; Primo.PRIVACY 50', async ({ browser }) => {
  const { page } = await telefono(browser);
  const t = await page.evaluate(async () => (await (await fetch('privacy.html')).text()));
  expect(t).toContain('<i>Aggiornata il 23 dicembre 2026 (versione 77)</i>');
  expect(t).toContain('Se segni una spesa come <b>sanitaria</b>, aggiungi <b>familiari a carico</b> o <b>altre spese da detrarre</b> (per esempio mutuo, affitto, scuola, funerale, donazioni), questi dati restano dove stanno gli altri: sul telefono, o nel tuo Drive se lo scegli. Non vanno nel calendario, negli avvisi né nei file per il commercialista. Soldirini non chiede nomi né codici fiscali: né dei familiari, né di scuole, enti o banche.');
  expect(await page.evaluate(() => [Primo.PRIVACY, APP_VERSIONE])).toEqual(['77', '78.4']);
});
