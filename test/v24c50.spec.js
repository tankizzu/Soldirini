// 24c.50 · correzioni fiscali del commercialista (07): regole e casi di 04 (consegne/04-correzioni-07-t99.md v1.1), testi di 02
// (consegne/02-testi-correzioni-07-t99.md). Conti sulle funzioni pure di stipcalc.js e prove nella pagina. Solo dati inventati (D-089).
// Orologio fisso: venerdì 4 dicembre 2026.
const path = require('path');
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');

const OGGI = '2026-12-04T10:00:00+01:00';
async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, telefono: true });
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && Archivio.avviata); await dopoAvvio(d.page); return d;
}
// lavori a paga mensile, senza turni (stima dal contratto); pensione; progetti con compensi
async function dati(page, { lavori = [], pensione = null, progetti = [], add = null } = {}) {
  await page.evaluate(([lavori, pensione, progetti, add]) => {
    D().lavori = {}; D().turni = {}; D().buste = {}; D().pensione = D().pensione || {}; D().pensione.profilo = null;
    for (const [id, x] of lavori) { const l = Stip15.nuovoLavoro('mensile'); Object.assign(l, { id, nome: 'Lavoro ' + id, paga: { tipo: 'mensile', importo: '1000', divisore: 168 }, dal: '2026-01-01', al: '' }, x); D().lavori[id] = l; }
    if (pensione) D().pensione.profilo = Object.assign({ lordoMese: '1000', dal: '2020-01', annoNascita: '1956', anniContributi: '30', prima: 'dipendente', updatedAt: Date.now() }, pensione);
    for (const [nome, data, fisso] of progetti) { const p = nuovoProgetto(); p.nome = nome; p.ore.attivo = true; p.ore.categoria = 'occasionale'; D().progetti[p.id] = p;
      const id = uid(); D().eventi[id] = { id, pid: p.id, data, tipo: 'altro', titolo: '', ore: true, fasce: [], rimborso: false, spese: [], fisso, created: Date.now(), updatedAt: Date.now() }; }
    if (add != null) { const I = impost(); I.tasse = I.tasse || {}; I.tasse['2026'] = { altri: '', add }; }
    changed(); cur = '2026-12'; tab = 'tas'; render();
  }, [lavori, pensione, progetti, add]);
}
const card = page => page.locator('#tasList details[data-fold="tas:730"]');
const apri = async page => { await page.evaluate(() => { const d = document.querySelector('#tasList details[data-fold="tas:730"]'); if (d) d.open = true; }); return card(page); };
const conti = page => page.evaluate(() => { const x = dati730('2026'); return x && StipCalc.stima730(x.dati); });
const eurIt = v => v.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' }) + ' €';

globalThis.window = globalThis;
const SITO = process.env.SOLDIRINI_SITO || path.join(__dirname, '..', 'soldirini');
require(path.join(SITO, 'numeri.js')); require(path.join(SITO, 'stipcalc.js')); require(path.join(SITO, 'pencalc.js'));
const SC = globalThis.StipCalc;
const S730 = d => SC.stima730(Object.assign({ y: 2026 }, d));

test.describe('24c.50 · A3: quando la dichiarazione va presentata (R-A3-1…4)', () => {
  const A = { tipo: 'dip', R: 22000, dal: '2026-01-01', al: '2026-06-30' }, B = { tipo: 'dip', R: 22000, dal: '2026-07-01' };
  test('A3-1 · due lavori senza conguaglio: trattenute 6.660,81 (3.344,62 + 3.316,19), netta 11.199,14, da pagare 4.538,33', () => {
    const r = S730({ lavori: [A, B] });
    expect(r.buste.map(b => b.irpef)).toEqual([3344.62, 3316.19]); expect([r.irpefTratt, r.netta, r.risultato, r.separati]).toEqual([6660.81, 11199.14, 4538.33, 2]);
  });
  test('A3-2 · il nuovo datore ha fatto il conguaglio: un reddito solo, il conto è già giusto', () => {
    const r = S730({ lavori: [Object.assign({ cong: true }, A), B] });
    expect(r.buste).toEqual([{ tipo: 'dip', R: 44000, g: 365, irpef: 11199.14, cuneo: 0, ti: 0 }]); expect([r.risultato, r.separati]).toEqual([0, 1]);
    // il conguaglio va al datore che inizia dopo la fine, non a uno prima
    expect(S730({ lavori: [B, Object.assign({ cong: true }, A)] }).separati).toBe(1);
    expect(S730({ lavori: [Object.assign({ cong: true }, B), A] }).separati).toBe(2);
  });

  // il riquadro nella pagina Tasse con risultati scelti (la stima vera è sostituita solo qui)
  const riquadro = async (page, x) => { await page.evaluate(x => { const vera = StipCalc.stima730;
    StipCalc.stima730 = d => Object.assign(vera(d), x); render(); }, x); return apri(page); };
  test('A3-3, A3-4 · testi: oltre 12 € «va presentata», da 10,34 a 12 € «anche se non paghi», fino a 10,33 € niente, credito «ti conviene»', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await dati(page, { lavori: [['a', { al: '2026-06-30' }], ['b', { dal: '2026-07-01' }]] });
    const base = await conti(page); const nota = '.note';
    let c = await riquadro(page, { netta: base.irpefTratt + 4538.33, ritProgetti: 0, restituisce: false, risultato: 4538.33 });
    await expect(c.locator(nota)).toHaveText('Con questo risultato la dichiarazione va presentata.Hai avuto più redditi nell’anno e nessun datore li ha sommati: le tasse trattenute non bastano.');
    await expect(c).toContainText('È una stima: per presentarla puoi usare il 730 precompilato o chiedere al CAF o al commercialista.');
    c = await riquadro(page, { netta: base.irpefTratt + 11, ritProgetti: 0, restituisce: false, risultato: 0 });
    await expect(c.locator(nota)).toHaveText('La dichiarazione va presentata, anche se con questo importo non paghi niente.Sotto 12 € non si paga, ma la dichiarazione serve lo stesso.');
    c = await riquadro(page, { netta: base.irpefTratt + 8, ritProgetti: 0, restituisce: false, risultato: 0 });
    await expect(c.locator(nota)).toHaveCount(0); await expect(c).not.toContainText('per presentarla puoi usare');
    c = await riquadro(page, { netta: base.irpefTratt - 300, ritProgetti: 0, restituisce: false, risultato: -300 });
    await expect(c.locator('.note.neutra')).toHaveText('Non sei obbligato, ma ti conviene presentarla per avere il rimborso di 300,00 €.');
    // D-238: con integrativo o cuneo da restituire il riquadro c'è anche con l'IRPEF a posto
    c = await riquadro(page, { netta: base.irpefTratt, ritProgetti: 0, restituisce: true, risultato: 50 });
    await expect(c.locator(nota)).toContainText('Con questo risultato la dichiarazione va presentata.');
    expect(errori).toEqual([]);
  });
  test('A3-5 · solo colf: la famiglia non trattiene niente, IRPEF netta oltre 12 € → «va presentata» anche con il rimborso di integrativo e cuneo', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await dati(page, { lavori: [['a', { tipoRapporto: 'dom', paga: { tipo: 'mensile', importo: '875', divisore: 168 } }]] });
    const r = await conti(page); expect(r.netta).toBeGreaterThan(12); expect(r.risultato).toBeLessThan(0);
    const c = await apri(page);
    await expect(c.locator('.note')).toHaveText('Con questo risultato la dichiarazione va presentata.');
    expect(errori).toEqual([]);
  });
  test('A3-2 nella pagina: con «Sì» al conguaglio la stima del 730 sparisce; la domanda c’è solo nel lavoro finito prima di un altro', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await dati(page, { lavori: [['a', { al: '2026-06-30', modo: 'turni' }], ['b', { dal: '2026-07-01', modo: 'turni' }]] });
    await expect(card(page)).toHaveCount(1);
    await page.evaluate(() => { tab = 'pro'; render(); document.querySelector('[data-lav="b"]').click(); });
    await expect(page.locator('#lvCongBox')).toBeHidden();
    await page.click('#lvClose'); await page.evaluate(() => document.querySelector('[data-lav="a"]').click());
    await expect(page.locator('#lvCongBox')).toBeAttached(); expect(await page.locator('#lvCongBox').evaluate(e => e.hidden)).toBe(false);
    await expect(page.locator('#lvCongNota')).toHaveText('Succede se gli hai dato la Certificazione Unica di questo lavoro: lo vedi nella busta di dicembre del nuovo lavoro, alla riga del conguaglio. Se non lo sai, Soldirini fa il conto come se non l’avesse fatto.');
    await page.locator('#lvModal summary', { hasText: 'Netto e contratto' }).click(); await page.selectOption('#lvCong', 'si'); await page.click('#lvSave');
    expect(await page.evaluate(() => D().lavori.a.conguaglio)).toBe('si');
    await page.evaluate(() => { tab = 'tas'; render(); });
    await expect(page.locator('#tasList details').first()).toBeVisible(); await expect(card(page)).toHaveCount(0);
    // «Non so» vale No (R-A3-3): la stima torna
    await page.evaluate(() => { D().lavori.a.conguaglio = 'nonso'; changed(); render(); });
    await expect(card(page)).toHaveCount(1);
    expect(errori).toEqual([]);
  });
});

test.describe('24c.50 · M1: il trattamento integrativo spetta anche allo stagista (R-M1-1, supera D-227 n. 20)', () => {
  const st = imp => ({ id: 'L1', nome: 'Stage di prova', modo: 'turni', tipoRapporto: 'stag', paga: { tipo: 'mensile', importo: String(imp), divisore: 168 }, magg: {}, nott: {}, tipi: [], oreMese: '', dal: '', al: '', tratt: '' });
  const mese = (lv, ym) => SC.stimaStipendio(lv, ym, { turni: [], buste: [], oggi: '2026-03-15' });
  test('M1-1 · 1.000 € al mese (12.000): lorda 2.760 > 1.955 − 75 → integrativo 100 al mese, 1.200 nel 730; niente cuneo né contributi', () => {
    const m = mese(st(1000), '2026-03'); expect([m.contributi, m.cuneo, m.ti]).toEqual([0, 0, 100]);
    const r = S730({ lavori: [{ tipo: 'stag', R: 12000 }, { tipo: 'stag', R: 0.01 }] }); // la stima vuole più redditi: il secondo non sposta niente
    expect([r.lorda, r.detrazioni.c1, r.ti.spetta, r.cuneo.spetta, r.detrazioni.ult]).toEqual([2760, 1955, 1200, 0, 0]);
  });
  test('M1-2 · 600 € al mese (7.200): lorda 1.656 < 1.880 → integrativo 0 (incapiente, come prima)', () => {
    expect(mese(st(600), '2026-03').ti).toBe(0);
    expect(S730({ lavori: [{ tipo: 'stag', R: 7200 }, { tipo: 'stag', R: 0.01 }] }).ti.spetta).toBe(0);
  });
});

test.describe('24c.50 · B1: aliquota dei contributi del tipo di rapporto nel 730 (R-B1-1)', () => {
  test('B1-1 · apprendista con una busta da 1.000 € senza contributi scritti: nel 730 contano 5,84%, non 9,19%', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await dati(page, { lavori: [['a', { tipoRapporto: 'appr', dal: '2026-03-01', al: '2026-03-31' }], ['c', { tipoRapporto: 'cococo', dal: '2026-04-01', al: '2026-04-30' }]] });
    const r = await page.evaluate(() => { for (const [lid, ym] of [['a', '2026-03'], ['c', '2026-04']]) D().buste[`${lid}|${ym}`] = { lid, mese: ym, lordo: 1000, netto: 900, updatedAt: 1 };
      changed(); return { R: redditiLavori730(2026).lavori.map(l => [l.tipo, l.R]), aliq: StipCalc.aliqContributi(D().lavori.c, 2026, { turni: [], buste: {}, oggi: '2026-12-04' }) }; });
    expect(r.R).toEqual([['appr', 941.6], ['cococo', +(1000 - 1000 * r.aliq).toFixed(2)]]);
    expect(r.aliq).toBeGreaterThan(0.1); // collaborazione: un terzo dell'aliquota della gestione separata, non 9,19%
    expect(errori).toEqual([]);
  });
});
