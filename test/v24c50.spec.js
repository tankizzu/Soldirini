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

test.describe('24c.50 · M2, B2 e lettura dell’imposta sostitutiva (R-A1-6, R-M2-1, R-B2-1); M4 frase sulle addizionali', () => {
  // busta TeamSystem a pezzi (come v24c22), con le righe che servono
  const leggi = (page, righe) => page.evaluate(righe => {
    const riga = (y, celle) => celle.flatMap(([t, x]) => { let xx = x; return t.split(' ').map(w => { const p = { t: w, x0: xx, x1: xx + w.length * 11, y0: y, y1: y + 20 }; xx += w.length * 11 + 11; return p; }); });
    const dx = (t, xr) => [t, xr - t.length * 11];
    const P = [...riga(120, [['MESE RETRIBUZIONE', 40], ['OTTOBRE 2026', 300]]),
      ...riga(205, [['0001', 40], ['RETRIBUZIONE ORDINARIA', 120], dx('140,00', 560), dx('18,64893', 700), dx('2.610,85', 1040)]),
      ...righe.flatMap(([cod, testo, imp], i) => riga(239 + i * 34, [[cod, 40], [testo, 120], dx(imp, 1190)])),
      ...riga(490, [['TOTALI', 120], dx('2.610,85', 1040), dx('348,78', 1190)]),
      ...riga(545, [['IMPONIBILE IRPEF', 40], dx('2.400,00', 400), ['NETTO BUSTA', 860], dx('2.262,07', 1190)])];
    const x = Buste.analizzaBusta(P); return { sost: x.sost, sostPct: x.sostPct, nonLetti: x.nonLetti }; }, righe);
  test('A1-8, M2-1, B2-1 · «Imp. sost. 15%», «… 5% rinnovi», «… 1%»: voce «Imposta sostitutiva» con la percentuale; senza percentuale solo l’importo', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    expect(await leggi(page, [['0750', 'IMP. SOST. 15%', '37,50']])).toEqual({ sost: 37.5, sostPct: 15, nonLetti: [] });
    expect(await leggi(page, [['0751', 'IMP. SOST. 5% RINNOVI', '4,50']])).toEqual({ sost: 4.5, sostPct: 5, nonLetti: [] });
    expect(await leggi(page, [['0752', 'IMPOSTA SOSTITUTIVA PREMIO 1%', '9,20']])).toEqual({ sost: 9.2, sostPct: 1, nonLetti: [] });
    expect(await leggi(page, [['0753', 'IMPOSTA SOSTITUTIVA L. 199/2025', '37,50']])).toEqual({ sost: 37.5, sostPct: null, nonLetti: [] });
    expect(await leggi(page, [['0750', 'IMP. SOST. 15%', '37,50'], ['0751', 'IMP. SOST. 5% RINNOVI', '4,50']])).toEqual({ sost: 42, sostPct: null, nonLetti: [] });
    // l'imposta sulla rivalutazione del TFR non è questa voce
    expect(await leggi(page, [['0760', 'IMPOSTA SOSTITUTIVA RIVALUT. TFR', '3,10']])).toEqual({ sost: null, sostPct: null, nonLetti: [] });
    expect(errori).toEqual([]);
  });
  test('la sostitutiva non va nel «resto» e la sua base esce dal reddito dell’anno (anche nel 730)', () => {
    const lv = { id: 'L1', nome: 'Lavoro di prova', modo: 'turni', tipoRapporto: 'dip', paga: { tipo: 'mensile', importo: '2000', divisore: 168 }, magg: {}, nott: {}, tipi: [], oreMese: '', dal: '2026-01-01', al: '', tratt: '' };
    const b = x => Object.assign({ id: 'L1|2026-10', lid: 'L1', mese: '2026-10', lordo: '2250', contribLav: '206.78', netto: '1700' }, x);
    const X = (bb) => SC.SP.contesto(lv, { turni: [], buste: [bb], oggi: '2026-11-15' });
    const senza = X(b({})), con = X(b({ sost: '37.5', sostPct: '15' }));
    expect(SC.SP.baseSost(b({ sost: '37.5', sostPct: '15' }))).toBe(250); expect(SC.SP.baseSost(b({ sost: '37.5' }))).toBe(0);
    expect(Math.round((senza.anno(2026, 0.0919).R - con.anno(2026, 0.0919).R) * 100) / 100).toBe(250);
  });
  test('M4 e M2 · le frasi: sotto le addizionali (stima e 730) e sotto la stima senza buste del 2026', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await dati(page, { lavori: [['a', {}]], progetti: [['Progetto Esempio', '2026-03-10', '1000']], add: '1,5' });
    const M4 = 'Le addizionali sono stimate con una sola percentuale: molte Regioni e Comuni hanno scaglioni ed esenzioni, e con più datori il 730 le ricalcola sul totale. La cifra può cambiare di qualche decina di euro.';
    await page.evaluate(() => document.querySelectorAll('#tasList details').forEach(d => d.open = true));
    await expect(page.locator('#tasList details[data-fold="tas:stima"]')).toContainText(M4);
    await expect(card(page)).toContainText(M4);
    const M2 = 'Se il tuo contratto è stato rinnovato dal 2024, una parte degli aumenti del 2026 paga solo il 5%: il netto vero può essere un po’ più alto.';
    await page.evaluate(() => { cur = '2026-10'; vaiA('dlav'); });
    await expect(page.locator('#v-dlav')).toContainText(M2);
    // con una busta caricata la frase non c'è più
    await page.evaluate(() => { D().buste['a|2026-09'] = { lid: 'a', mese: '2026-09', lordo: '1000', netto: '820', updatedAt: 1 }; changed(); render(); });
    await expect(page.locator('#srQTesto')).toBeVisible(); // 55 (S2): il periodo lo dice la scena await expect(page.locator('#v-dlav')).not.toContainText(M2);
    expect(errori).toEqual([]);
  });
});

test.describe('24c.50 · A1: imposta del 15% su notti, festivi e domeniche (R-A1-1…R-A1-8)', () => {
  test('A1-1 · 34.500 + 1.500 al 15%: sostitutiva 225,00, lorda 8.585,00, art. 13 1.410,60, ulteriore 687,50, netta 6.486,90 → 6.711,90', () => {
    const r = S730({ lavori: [{ tipo: 'dip', R: 34500, b15: 1500 }] });
    expect([r.lorda, r.detrazioni.c1, r.detrazioni.ult, r.netta, r.sost15.imposta]).toEqual([8585, 1410.6, 687.5, 6486.9, 225]);
    expect(Math.round((r.netta + r.sost15.imposta) * 100) / 100).toBe(6711.9);
  });
  test('A1-4 · 900 al 15%: sostitutiva 135,00, reddito 35.100 → 7.012,05', () => {
    const r = S730({ lavori: [{ tipo: 'dip', R: 35100, b15: 900 }] });
    expect(Math.round((r.netta + r.sost15.imposta) * 100) / 100).toBe(7012.05);
  });
  test('A1-6 · 9.500 di cui 1.500 di notte: netta 0, integrativo 1.200 (con i 1.500 la lorda supera 1.880), cuneo 7,1% su 8.000 = 568', () => {
    const r = S730({ lavori: [{ tipo: 'dip', R: 8000, b15: 1500 }] });
    expect([r.netta, r.ti.spetta, r.cuneo.spetta, r.sost15.imposta]).toEqual([0, 1200, 568, 225]);
    expect(S730({ lavori: [{ tipo: 'dip', R: 8000 }] }).ti.spetta).toBe(0); // senza aggiungerli: 1.840 < 1.880
  });
  test('A1-7 · due datori con 1.000 al 15% ciascuno: nel 730 1.500 restano al 15%, 500 tornano a IRPEF', () => {
    const r = S730({ lavori: [{ tipo: 'dip', R: 20000, b15: 1000, al: '2026-06-30' }, { tipo: 'dip', R: 20000, b15: 1000, dal: '2026-07-01' }] });
    expect([r.R, r.sost15.base, r.sost15.oltre, r.sost15.imposta]).toEqual([40500, 1500, 500, 225]);
  });

  // lavoro di notte (22-06, lunedì-venerdì), 10 € l'ora, notturno +25%
  const n8 = { da: '22:00', a: '06:00', pausa: '' };
  const notti = x => Object.assign({ id: 'L1', nome: 'Notti', modo: 'fisso', tipoRapporto: 'dip', paga: { tipo: 'oraria', importo: '10', divisore: 168 }, magg: { nott: '25' }, nott: { da: '22:00', a: '06:00' },
    settimana: { 1: n8, 2: n8, 3: n8, 4: n8, 5: n8 }, tipi: [], oreMese: '', dal: '2026-01-01', al: '', tratt: '' }, x);
  const q = (lv, o = {}) => SC.SP.contesto(lv, Object.assign({ turni: [], buste: [], oggi: '2026-03-15', r2025: 30000 }, o)).anno(2026, 0.0919).q15;
  test('A1-5 · il tetto di 1.500 si consuma mese per mese: gennaio-marzo interi, aprile il resto, poi IRPEF; il mese ha le due righe', () => {
    const Q = q(notti());
    expect(Object.keys(Q.map)).toEqual(['2026-01', '2026-02', '2026-03', '2026-04']); expect(Q.tot).toBe(1500);
    expect(Q.map['2026-04']).toBe(Math.round((1500 - Q.map['2026-01'] - Q.map['2026-02'] - Q.map['2026-03']) * 100) / 100);
    const gen = SC.stimaStipendio(notti(), '2026-01', { turni: [], buste: [], oggi: '2026-03-15', r2025: 30000 });
    expect([gen.b15, gen.sost15]).toEqual([Q.map['2026-01'], Math.round(Q.map['2026-01'] * 15) / 100]);
    const senza = SC.stimaStipendio(notti({ sost15: 'no' }), '2026-01', { turni: [], buste: [], oggi: '2026-03-15', r2025: 30000 });
    expect(gen.netto).toBeGreaterThan(senza.netto); expect(senza.b15).toBe(0);
  });
  test('chi ce l’ha: Sì/No, «Non so» con il reddito 2025 (≤ 40.000 sì), senza reddito la risposta in più; mai nel 2027, mai pubblico o collaborazione', () => {
    expect(q(notti()).applica).toBe(true);
    expect(q(notti({ sost15: 'no' })).applica).toBe(false);
    expect(q(notti(), { r2025: 41000 }).applica).toBe(false);                         // A1-2
    expect(q(notti({ sost15: 'si' }), { r2025: 41000 }).applica).toBe(true);
    expect(q(notti(), { r2025: null }).applica).toBe(false);
    expect(q(notti({ oltre40: 'no' }), { r2025: null }).applica).toBe(true);
    expect(q(notti({ mens: { c: 'pubblico' } })).applica).toBe(false);              // A1-9
    expect(q(notti({ tipoRapporto: 'cococo' })).applica).toBe(false);
    expect(SC.SP.applica15(notti({ sost15: 'si' }), 2027, [], 30000)).toBe(false);  // R-A1-8
  });
  test('A1-8 · una busta del 2026 con «Imp. sost. 15%» vale Sì e consuma il tetto con la sua base', () => {
    const b = { id: 'L1|2026-01', lid: 'L1', mese: '2026-01', lordo: '2000', contribLav: '183.80', netto: '1700', sost: '37.50', sostPct: '15' };
    const Q = q(notti({ sost15: 'no' }), { buste: [b] });
    expect(Q.applica).toBe(true); expect(Q.map['2026-01']).toBeUndefined(); expect(Q.tot).toBe(1250); expect(Q.piu).toBe(1500);
  });

  test('la domanda nel lavoro: testi di 02 (T99-3…T99-8); nascosta per il pubblico impiego e la collaborazione', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await dati(page, { lavori: [['a', { modo: 'turni' }]] });
    const apri = async () => { await page.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); tab = 'pro'; render(); document.querySelector('[data-lav="a"]').click(); });
      await page.locator('#lvPagaBox > summary').click(); };
    await apri();
    await expect(page.locator('#lvS15Box')).toBeVisible(); await expect(page.locator('#lvS15')).toHaveValue('nonso');
    await expect(page.locator('#lvS15Info')).toHaveText('Dal 2026 le maggiorazioni per notti, festivi, riposo e turni pagano il 15% al posto dell’IRPEF, fino a 1.500 € l’anno, se nel 2025 hai guadagnato fino a 40.000 €. Lo vedi nella busta, alla riga «Imposta sostitutiva».');
    // senza reddito 2025 (il lavoro inizia nel 2026, nessuna CU): la domanda in più
    await expect(page.locator('#lvO40Box')).toBeVisible(); await expect(page.locator('#lvO40N')).toHaveText('Guarda il punto 1 della Certificazione Unica 2026. Se nel 2025 non lavoravi, rispondi No.');
    await page.selectOption('#lvO40', 'no'); await page.click('#lvSave');
    expect(await page.evaluate(() => [D().lavori.a.sost15, D().lavori.a.oltre40])).toEqual([undefined, 'no']);
    // con una CU 2025 da 32.000: «lo conta come Sì»
    await page.evaluate(() => { D().cu = { c1: { id: 'c1', anno: 2025, tipo: 'dipendente', comm: 'Ditta Esempio', p1: '32000', updatedAt: 1 } }; changed(); });
    await apri(); await expect(page.locator('#lvS15N')).toHaveText('Soldirini lo conta come Sì: datore privato e reddito 2025 di 32.000,00 €.'); await expect(page.locator('#lvO40Box')).toBeHidden();
    await page.evaluate(() => { D().cu.c1.p1 = '41000'; changed(); });
    await apri(); await expect(page.locator('#lvS15N')).toHaveText('Soldirini lo conta come No: nel 2025 hai guadagnato più di 40.000 €.');
    await page.selectOption('#lvS15', 'no'); await expect(page.locator('#lvS15N')).toHaveText('Se hai chiesto per scritto al datore di non applicarlo, rispondi No.');
    await page.click('#lvSave'); expect(await page.evaluate(() => D().lavori.a.sost15)).toBe('no');
    // A1-8: la busta di ottobre con la sostitutiva al 15% mette Sì
    await page.evaluate(() => { D().buste['a|2026-10'] = { lid: 'a', mese: '2026-10', lordo: '1000', netto: '850', sost: '37.5', sostPct: '15', updatedAt: 1 }; changed(); });
    await apri(); await expect(page.locator('#lvS15')).toHaveValue('si');
    await expect(page.locator('#lvS15N')).toHaveText('Risposta messa a Sì dalla busta di ottobre, che ha la riga «Imposta sostitutiva».');
    // A1-9 e gli altri tipi: niente domanda
    await page.evaluate(() => { D().lavori.a.tipoRapporto = 'cococo'; changed(); }); await apri(); await expect(page.locator('#lvS15Box')).toBeHidden();
    expect(errori).toEqual([]);
  });
  test('T99-13 · nel 730 con più datori oltre il tetto: il riquadro con le cifre', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await dati(page, { lavori: [['a', { al: '2026-06-30' }], ['b', { dal: '2026-07-01' }]] });
    await page.evaluate(() => { const vera = StipCalc.stima730; StipCalc.stima730 = d => Object.assign(vera(d), { sost15: { base: 1500, imposta: 225, oltre: 500, tot: 2000 } }); render(); });
    const c = await apri(page);
    await expect(c.locator('.note').first()).toHaveText('Il 15% vale fino a 1.500 € in tutto l’anno.I datori l’hanno applicato su 2.000,00 €: la parte in più, 500,00 €, va a IRPEF nel 730.');
    expect(errori).toEqual([]);
  });
});

test.describe('24c.50 · A2: anno delle tasse per data di pagamento (D-260, R-A2-1…3)', () => {
  // 07 A2-1: dal 01/03/2026, 2.000 al mese (contributi a 0 per leggere l'imponibile), tredicesima con la busta di dicembre
  const lav = x => Object.assign({ id: 'L1', nome: 'Ufficio', modo: 'mensile', tipoRapporto: 'dip', paga: { tipo: 'mensile', importo: '2000', divisore: 168 },
    mens: { c: 'altro', t13: 'si' }, dal: '2026-03-01', al: '', tratt: '', tipi: [] }, x);
  const A = (lv, y = 2026, o = {}) => SC.SP.contesto(lv, Object.assign({ turni: [], buste: [], oggi: '2026-12-04' }, o)).anno(y, 0);
  const ent = (data, x = {}) => ({ 'lav|L1|2026-12': Object.assign({ entrato: true, data, importo: 1800, updatedAt: 7 }, x) });
  test('A2-1 · «No»: 2026 = 18.000 (marzo-novembre), 306 giorni, cuneo 4,8%; nel 730 netta 1.771,35 e cuneo 864,00; dicembre e 13ª nel 2027', () => {
    const a = A(lav({ dic12: 'no' }));
    expect([a.R, a.giorni, a.dicDopo, a.dic, a.pct]).toEqual([18000, 306, true, 3666.67, 0.048]);
    const r = S730({ lavori: [{ tipo: 'dip', R: 18000, dal: '2026-03-01' }] });
    expect([r.netta, r.cuneo.spetta]).toEqual([1771.35, 864]);
    // nel 2027 entrano dicembre 2026 e la sua tredicesima; esce dicembre 2027 (11 × 2.000 + 2.000 + 1.666,67)
    const b = A(lav({ dic12: 'no' }), 2027);
    expect([b.R, b.dicPrima, b.giorni]).toEqual([25666.67, 3666.67, 365]);
  });
  test('A2-2, A2-3, A2-6 · «Sì», «Lo stesso mese», «Varia» o nessuna risposta: 21.666,67 come prima', () => {
    for (const x of [{ dic12: 'si' }, { pagaMese: 'stesso', dic12: 'no' }, { dic12: 'varia' }, {}]) {
      const a = A(lav(x)); expect([a.R, a.dicDopo, a.pct]).toEqual([21666.67, false, 0]);
    }
    expect(SC.SP.dicDopo(lav({}), 2026, {}, '2026-12-04')).toEqual({ dopo: false, fonte: null, data: null });
    expect(SC.SP.dicDopo(lav({ dic12: 'varia' }), 2026, {}, '2026-12-04').fonte).toBe('varia');
  });
  test('A2-7, A2-8 · la data vera di «È entrato» vince sulla risposta; una data dopo oggi non conta ancora', () => {
    expect(A(lav({ dic12: 'varia' }), 2026, { entrate: ent('2027-01-18'), oggi: '2027-01-20' }).R).toBe(18000);   // A2-7
    expect(A(lav({ dic12: 'varia' }), 2026, { entrate: ent('2027-01-18'), oggi: '2027-01-15' }).R).toBe(21666.67);
    expect(A(lav({ dic12: 'no' }), 2026, { entrate: ent('2027-01-09'), oggi: '2027-01-20' }).R).toBe(21666.67);   // A2-8
    expect(A(lav({ dic12: 'si' }), 2026, { entrate: ent('2027-01-12'), oggi: '2027-01-20' }).R).toBe(21666.67);   // il 12 è ancora dentro
    expect(A(lav({ dic12: 'si' }), 2026, { entrate: ent('2027-01-13'), oggi: '2027-01-20' }).R).toBe(18000);
    // la data messa dalla domanda del primo avvio della v24 (ultimo giorno del mese, stessa updatedAt della risposta) non è vera
    const v24 = Object.assign(ent('2027-01-31', { updatedAt: 5 }), { 'v24|risposta': { risposta: 'si', updatedAt: 5 } });
    expect(A(lav({ dic12: 'si' }), 2026, { entrate: v24, oggi: '2027-02-20' }).R).toBe(21666.67);
  });
  test('A2-4 · dal 01/12/2025 con la busta pagata dopo il 12 gennaio: 2025 = 0 con 31 giorni; il 2026 la conta', () => {
    const l = lav({ dal: '2025-12-01', mens: null, dic12: 'no' });
    const a = A(l, 2025), b = A(l, 2026), c = A(lav({ dal: '2025-12-01', mens: null }), 2026);
    expect([a.R, a.giorni]).toEqual([0, 31]); expect(b.R).toBe(24000); expect(c.R).toBe(24000); // 2026: 11 mesi + dicembre 2025 = 12 mesi come «Sì»
    expect(A(lav({ dal: '2025-12-01', mens: null }), 2025).R).toBe(2000);
  });
  test('il 15% del 2026 non si consuma con il dicembre che passa al 2027', () => {
    const n8 = { da: '22:00', a: '06:00', pausa: '' };
    const l = x => Object.assign({ id: 'L1', nome: 'Notti', modo: 'fisso', tipoRapporto: 'dip', paga: { tipo: 'oraria', importo: '2', divisore: 168 }, magg: { nott: '25' }, nott: { da: '22:00', a: '06:00' },
      settimana: { 1: n8, 2: n8, 3: n8, 4: n8, 5: n8 }, tipi: [], oreMese: '', dal: '2026-01-01', al: '', tratt: '' }, x);
    const q = lv => SC.SP.contesto(lv, { turni: [], buste: [], oggi: '2026-03-15', r2025: 30000 }).anno(2026, 0.0919).q15;
    expect(q(l({ dic12: 'si' })).map['2026-12']).toBeGreaterThan(0); expect(q(l({ dic12: 'no' })).map['2026-12']).toBeUndefined();
  });
  test('nella finestra del lavoro: la domanda solo con «Il mese dopo», testi di 02 (T99-15…T99-19); nel lavoro e nel 730 T99-20 e T99-21', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await dati(page, { lavori: [['a', { dal: '2026-03-01', modo: 'turni', paga: { tipo: 'mensile', importo: '2202.40', divisore: 168 } }], ['b', { dal: '2026-01-01', al: '2026-02-28', modo: 'turni' }]] });
    const lavoro = async () => { await page.evaluate(() => { tab = 'pro'; render(); document.querySelector('[data-lav="a"]').click(); document.querySelectorAll('#lvModal details').forEach(d => { d.open = true; }); }); };
    await lavoro();
    const box = page.locator('#lvDicBox');
    await expect(box).toBeVisible();
    await expect(box.locator('label')).toContainText('Lo stipendio di dicembre di solito arriva entro il 12 gennaio?');
    expect(await page.locator('#lvDic option').allTextContents()).toEqual(['Scegli', 'Sì', 'No', 'Varia']);
    await expect(page.locator('#lvDicInfo')).toHaveText('Serve per le tasse: se arriva entro il 12 gennaio conta nell’anno prima, se arriva dopo conta nell’anno nuovo. Quando segni «È entrato», Soldirini usa quella data.');
    await expect(page.locator('#lvDicN')).toBeHidden();
    await page.selectOption('#lvDic', 'varia');
    await expect(page.locator('#lvDicN')).toHaveText('Soldirini guarda il giorno in cui segni «È entrato». Finché non lo segni, nella stima lo conta nel 2026.');
    await page.selectOption('#lvPagaMese', 'stesso'); await expect(box).toBeHidden();
    await page.selectOption('#lvPagaMese', 'dopo'); await page.selectOption('#lvDic', 'no');
    await page.click('#lvSave');
    expect(await page.evaluate(() => D().lavori.a.dic12)).toBe('no');
    // T99-21 nel 730 (due redditi): la busta di dicembre passa al 2027
    await page.evaluate(() => { tab = 'tas'; cur = '2026-12'; render(); });
    const c = await apri(page);
    await expect(c).toContainText('La busta di dicembre, pagata nel 2027, conta nel 2027.');
    await expect(c).toContainText('Reddito del 2026 contato per le tasse:');
    // T99-19: la data di «È entrato» dice il contrario della risposta (con oggi spostato non serve: la data è già passata nel 2025)
    await page.evaluate(() => { D().lavori.a.dal = '2025-03-01'; D().entrate = D().entrate || {}; D().entrate['lav|a|2025-12'] = { entrato: true, data: '2026-01-09', importo: 1800, updatedAt: 9 }; changed(); });
    await lavoro();
    await expect(page.locator('#lvDicN')).toHaveText('Lo stipendio di dicembre 2025 è entrato il 09/01/2026: conta nelle tasse del 2025.');
    await page.click('#lvClose');
    // T99-20 senza risposta: nel 730 la frase grigia
    await page.evaluate(() => { delete D().lavori.a.dic12; D().lavori.a.dal = '2026-03-01'; changed(); tab = 'tas'; render(); });
    const c2 = await apri(page);
    await expect(c2).toContainText('Se lo stipendio di dicembre arriva dopo il 12 gennaio, conta nelle tasse dell’anno dopo. Rispondi nel lavoro alla domanda «Lo stipendio di dicembre di solito arriva entro il 12 gennaio?».');
    expect(errori).toEqual([]);
  });
  test('T99-22 · sotto il conguaglio stimato sulla busta di dicembre: «può arrivare anche con la busta di gennaio o di febbraio»', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => {
      const lf = Stip15.nuovoLavoro('fisso'); lf.pagaMese = 'stesso'; lf.id = 'lf'; lf.nome = 'Ufficio Esempio'; lf.dal = '2025-01-01'; lf.al = ''; lf.paga = { tipo: 'mensile', importo: '1600', divisore: 168 };
      for (const d of [1, 2, 3, 4, 5]) lf.settimana[d] = { da: '09:00', a: '17:00', pausa: '' }; lf.mens = { c: 'metalmeccanici' }; D().lavori = { lf }; D().buste = {};
      for (const m of ['2026-08', '2026-09', '2026-10']) D().buste[`lf|${m}`] = { lid: 'lf', mese: m, lordo: '1600', netto: '1392.18', updatedAt: 1 };
      Object.assign(D().buste['lf|2026-10'], { p1: '14529.6', p4: '900', p6: '697.4' }); changed();
      tab = 'rie'; rieMode = 'mese'; cur = '2026-12'; render(); vaiA('dlav'); document.querySelectorAll('#rieLav details').forEach(d => { d.open = true; }); });
    const c = page.locator('#rieLav details.lavcard');
    await expect(c).toContainText('Il conguaglio è il pareggio delle tasse');
    await expect(c).toContainText('Il conguaglio può arrivare anche con la busta di gennaio o di febbraio.');
    await page.evaluate(() => { cur = '2026-11'; render(); document.querySelectorAll('#rieLav details').forEach(d => { d.open = true; }); });
    await expect(c).not.toContainText('busta di gennaio o di febbraio');
    expect(errori).toEqual([]);
  });
});

test.describe('24c.50 · M5: TFR, rivalutazione ISTAT e ricalcolo dell’Agenzia (D-259, 04 t99 §6 R-M5-3…7)', () => {
  const Q = 1795.93; // 26.000 € l'anno: 26.000 ÷ 13,5 − 0,50% (casi di 04)
  test('TR1 · 2023-2025: 2024 41,67 (imposta 7,08), 2025 83,81 (14,25); in tutto +104,15, imposte 21,33', () => {
    expect(SC.SP.rivTfr({ 2023: Q, 2024: Q, 2025: Q }, 0, 2023, '2025-12-31')).toEqual({ righe: [{ y: 2024, r: 41.67, t: 7.08, stima: false }, { y: 2025, r: 83.81, t: 14.25, stima: false }],
      lorda: 125.48, imposta: 21.33, netta: 104.15, stima: false });
  });
  test('TR2 · fine il 30/06/2026: coefficiente di giugno 2,786543% sul fondo 5.491,94 = 153,04, imposta 26,02 (fondo 6.516,92)', () => {
    const R = SC.SP.rivTfr({ 2023: Q, 2024: Q, 2025: Q, 2026: 897.96 }, 0, 2023, '2026-06-30');
    expect(R.righe[2]).toEqual({ y: 2026, r: 153.04, t: 26.02, stima: false });
    expect(Math.round((3 * Q + 897.96 + R.netta) * 100) / 100).toBe(6516.92);
    // fine il 14 luglio: ancora giugno; il 15: luglio (dal 15 del mese al 14 del dopo)
    expect(SC.SP.rivTfr({ 2025: Q, 2026: 900 }, 0, 2025, '2026-07-14').righe[0].r).toBe(Math.round(Q * 2.786543) / 100);
    expect(SC.SP.rivTfr({ 2025: Q, 2026: 900 }, 0, 2025, '2026-07-15').righe[0].r).toBe(Math.round(Q * 3.136358) / 100);
    expect(SC.SP.rivTfr({ 2025: Q, 2026: 10 }, 0, 2025, '2026-01-10').righe).toEqual([]); // prima del 15 gennaio: niente nel 2026
  });
  test('TR3 · contratto di 6 mesi nel 2026: nessuna rivalutazione', () => {
    expect(SC.SP.rivTfr({ 2026: 897.96 }, 0, 2026, '2026-06-30').lorda).toBe(0);
  });
  test('TR4 · fine il 31/03/2027: 2026 con ottobre fermo (stima), 2027 = 0,577787% (1,5% e 75% × 1,081531% per 3/12)', () => {
    expect(SC.SP.coeffTfr(2026, 12)).toEqual({ c: 5.234938, stima: true });
    expect(SC.SP.coeffTfr(2027, 3)).toEqual({ c: 0.577787, stima: true });
    const R = SC.SP.rivTfr({ 2025: Q, 2026: Q, 2027: 400 }, 0, 2025, '2027-03-31');
    expect(R.righe.map(x => [x.y, x.stima])).toEqual([[2026, true], [2027, true]]); expect(R.stima).toBe(true);
  });
  test('TR5 · indice in calo (2020): solo l’1,5%; tabella unica con i coefficienti di 04', () => {
    expect(SC.SP.coeffTfr(2020, 12)).toEqual({ c: 1.5, stima: false });
    expect(SC.SP.TFR_RIV.anni).toEqual({ 2018: 2.24184, 2019: 1.79383, 2020: 1.5, 2021: 4.359238, 2022: 9.974576, 2023: 1.944162, 2024: 2.320017, 2025: 2.311148 });
    expect(SC.SP.coeffTfr(2017, 12)).toEqual({ c: 1.5, stima: true });
  });
  test('nella pagina: righe «Rivalutazione {anno}» e «Imposta sulla rivalutazione (17%)», frasi T99-37, stima e T99-34', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => { const l = Stip15.nuovoLavoro('fisso'); l.pagaMese = 'stesso'; l.id = 'lt'; l.nome = 'Lavoro Esempio'; l.paga = { tipo: 'mensile', importo: '2000', divisore: 168 };
      l.dal = '2024-01-01'; l.al = '2026-12-31'; for (const d of [1, 2, 3, 4, 5]) l.settimana[d] = { da: '09:00', a: '17:00', pausa: '' }; l.mens = { c: 'altro', t13: 'si', t14: 'no', m14: '' }; l.tfrPaga = 'fine';
      D().lavori = { lt: l }; D().turni = {}; D().buste = {}; changed(); cur = '2027-01'; rieMode = 'mese'; tab = 'rie'; render(); vaiA('dlav'); document.querySelectorAll('#rieLav details.lavcard').forEach(d => { d.open = true; }); });
    const T = await page.evaluate(() => StipCalc.tfrFine(D().lavori.lt, { turni: [], buste: [], oggi: today() }));
    // fondo 2024 1.795,93 × 2,311148% (2025) = 41,51; poi il 2026 con ottobre (stima)
    expect(T.riv.righe.map(x => [x.y, x.r, x.stima])).toEqual([[2025, 41.51, false], [2026, T.riv.righe[1].r, true]]);
    const c = page.locator('#rieLav details.lavcard'); await c.locator('details[data-tfrdet] summary').click();
    const kv = await c.locator('details[data-tfrdet] .kv').allTextContents();
    expect(kv.slice(3, 7)).toEqual(['Rivalutazione 2025+ 41,51 €', 'Imposta sulla rivalutazione (17%)− 7,06 €', `Rivalutazione 2026+ ${eurIt(T.riv.righe[1].r)}`, `Imposta sulla rivalutazione (17%)− ${eurIt(T.riv.righe[1].t)}`]);
    expect(kv[7]).toBe('TFR che ricevi, stima' + eurIt(T.netto));
    await expect(c.locator('details[data-tfrdet] p')).toHaveText(['Le tasse sul TFR sono separate dallo stipendio: non cambiano il conguaglio né le altre trattenute.',
      'Ogni anno il TFR cresce dell’1,5% più tre quarti dell’inflazione. Con il contratto di meno di un anno non cresce.',
      'La rivalutazione degli ultimi mesi è una stima: il valore vero lo pubblica l’ISTAT ogni mese.',
      'Dopo qualche anno l’Agenzia delle Entrate ricalcola la tassa sul TFR: può chiederti una piccola differenza o rimborsarla.']);
    expect(errori).toEqual([]);
  });
});

test.describe('24c.50 · informativa (testo di 03)', () => {
  test('il punto dell’imposta sostitutiva subito dopo le addizionali; data e versione', async ({ browser }) => {
    const { page } = await telefono(browser);
    const t = await page.evaluate(async () => (await (await fetch('privacy.html')).text()));
    const a = t.indexOf("<li>le addizionali regionale e comunale:"), s = t.indexOf("<li>l'imposta sostitutiva del mese e la sua percentuale (15%, 5% o 1%), per tenere fuori dal reddito su cui si pagano le tasse la parte di stipendio già tassata così;</li>");
    expect(a).toBeGreaterThan(0); expect(s).toBeGreaterThan(a); expect(t.slice(a, s).match(/<li>/g).length).toBe(1);
    expect(t).toContain("<i>Aggiornata il 23 dicembre 2026 (versione 67.2)</i>");
  });
});
