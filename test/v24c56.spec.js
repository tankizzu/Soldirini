// 24c.56 · «Quanto mettere da parte» (pagina Tasse) conta i lavori e la pensione già nell'app (A1 della prova generale, Ste 10/12/2026).
// Regola e cifre attese: consegne/04-attese-24c56.md (R-DP-1…4, casi a, b, c, d, d2, d3); testi di 02 (T56-1…T56-7).
// Lavori con una busta per ogni mese (lordo − contributi 9,19%), paga nello stesso mese. Orologio fisso al 10/12/2026. Dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');

const OGGI = '2026-12-10T10:00:00+01:00';
async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, telefono: true });
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && Archivio.avviata && window.StipCalc); await dopoAvvio(d.page); return d;
}
// lavori: [id, lordo al mese, dal, al]; pensione: lordo al mese; progetto occasionale con un compenso (ritenuta 20%)
// il riquadro chiuso si apre a ogni nuovo disegno della pagina
const apri = page => page.evaluate(() => { const d = document.querySelector('#tasList details[data-fold="tas:stima"]'); if (d) d.open = true; });
async function dati(page, { lavori = [], pensione = null, compenso = 0, altri = '', cu = null, sport = null } = {}) {
  await page.evaluate(([lavori, pensione, compenso, altri, cu, sport]) => {
    D().lavori = {}; D().turni = {}; D().buste = {}; D().cu = {}; D().progetti = {}; D().eventi = {};
    D().pensione = D().pensione || {}; D().pensione.profilo = null;
    const pad = m => String(m).padStart(2, '0');
    for (const [id, lordo, dal, al] of lavori) {
      const l = Stip15.nuovoLavoro('mensile'); Object.assign(l, { id, nome: 'Lavoro ' + id, paga: { tipo: 'mensile', importo: String(lordo), divisore: 168 }, dal, al: al || '', pagaMese: 'stesso' }); D().lavori[id] = l;
      for (let m = 1; m <= 12; m++) { const ym = `2026-${pad(m)}`; if (ym < dal.slice(0, 7) || (al && ym > al.slice(0, 7))) continue;
        D().buste[`${id}|${ym}`] = { lid: id, mese: ym, lordo: String(lordo), contribLav: (Math.round(lordo * 9.19) / 100).toFixed(2), netto: String(lordo - 500), updatedAt: Date.now() }; }
    }
    if (pensione) D().pensione.profilo = { lordoMese: String(pensione), dal: '2020-01', annoNascita: '1956', anniContributi: '30', prima: 'dipendente', updatedAt: Date.now() };
    if (compenso) { const p = nuovoProgetto(); p.nome = 'Progetto Esempio'; p.ore.attivo = true; p.ore.categoria = 'occasionale'; D().progetti[p.id] = p;
      const id = uid(); D().eventi[id] = { id, pid: p.id, data: '2026-03-10', tipo: 'altro', titolo: '', ore: true, fasce: [], rimborso: false, spese: [], fisso: String(compenso), created: Date.now(), updatedAt: Date.now() }; }
    if (sport) { const l = Stip15.nuovoLavoro('mensile'); Object.assign(l, { id: 'sp', nome: 'Società Esempio', tipoRapporto: 'sport', paga: { tipo: 'mensile', importo: String(sport), divisore: 168 }, dal: '2026-01-01', al: '' }); D().lavori.sp = l; }
    if (cu) { D().cu = { c1: { id: 'c1', anno: '2026', tipo: 'dipendente', comm: 'Datore Esempio', p1: String(cu), updatedAt: Date.now() } }; }
    const I = impost(); I.tasse = I.tasse || {}; I.tasse['2026'] = { altri, add: '2,5' };
    changed(); cur = '2026-12'; tab = 'tas'; render();
  }, [lavori, pensione, compenso, altri, cu, sport]);
  await apri(page);
}
const riquadro = page => page.locator('#tasList details[data-fold="tas:stima"]');
const eurIt = v => v.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' }) + ' €';
const stima = page => page.evaluate(() => { const S = stimaTasse('2026'); return { daApp: S.daApp, altri: S.altri, irp: S.irp, add: S.add, rit: S.rit, saldo: S.saldo, detr: S.detr }; });
// R-DP-2: risultato del 730 con i compensi = 730 senza + saldo del riquadro (a meno della soglia dei 12 € per imposta)
const coerenza = page => page.evaluate(() => { const X = dati730('2026'); const con = StipCalc.stima730(X.dati); const senza = StipCalc.stima730(Object.assign({}, X.dati, { progetti: { R: 0, rit: 0 } }));
  return { con: con.risultato, senza: senza.risultato, saldo: stimaTasse('2026').saldo }; });

test.describe('24c.56 · «Quanto mettere da parte» con lavori e pensione dell’app', () => {
  test('caso a (04): lavoro 2.800 €/mese + occasionale 3.000 € → +914,55 come il 730; niente campo a mano, testi T56-1, T56-4, T56-6', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await dati(page, { lavori: [['a', 2800, '2026-01-01']], compenso: 3000, altri: '18000' }); // il vecchio numero a mano non conta più (R-DP-4)
    expect(await stima(page)).toEqual({ daApp: true, altri: 30512.16, irp: 1439.55, add: 75, rit: 600, saldo: 914.55, detr: 0 });
    const c = coerenza(page); expect(await c).toEqual({ con: 914.55, senza: 0, saldo: 914.55 });
    const r = riquadro(page);
    // 67 (punto 1, D1): il numero grande è il totale unico (saldo 914,55 + acconti IRPEF 839,55); sotto «di cui per il 2026: 914,55»
    await expect(page.locator('#tasBox')).toContainText('Da mettere da parte' + eurIt(1754.10)); // 33 (S8): il riquadro scuro in cima a Tasse
    await expect(page.locator('#tasDi0')).toHaveText('di cui per il 2026: ' + eurIt(914.55) + ' · acconti per il 2027: ' + eurIt(839.55));
    await expect(r.locator('.kv', { hasText: 'Redditi di lavoro e pensione presi da Soldirini' })).toContainText(eurIt(30512.16));
    await expect(r.locator('.kv', { hasText: 'IRPEF in più stimata (sopra lavoro e pensione)' })).toContainText(eurIt(1439.55));
    await expect(r.locator('.kv.big')).toContainText('Probabile da pagare'); await expect(r.locator('.kv.big')).toContainText(eurIt(914.55));
    await expect(r.locator('#tasAltri')).toHaveCount(0); await expect(r.locator('#tasAdd')).toBeVisible();
    await expect(r).toContainText('La stima usa i lavori e la pensione che hai segnato in Soldirini, gli stessi della dichiarazione qui sotto.');
    await expect(r).toContainText('Calcolata come la dichiarazione qui sotto: comprende le detrazioni di lavoro e di pensione, che si riducono quando il reddito sale. Non comprende familiari a carico, spese da detrarre e contributi: verifica con il commercialista.');
    await expect(r).not.toContainText('non lo segni in Soldirini'); await expect(r).not.toContainText('Detrazione di base');
    expect(await page.evaluate(() => impost().tasse['2026'].altri)).toBe('18000'); // il dato vecchio resta salvato (D-117)
    expect(errori).toEqual([]);
  });

  test('caso b (07): due lavori 2.400 €/mese uno dopo l’altro + occasionale 6.000 € → +1.265,68 (52: quota INPS dedotta); il 730 +2.532,06 = 1.266,38 + 1.265,68', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await dati(page, { lavori: [['a', 2400, '2026-01-01', '2026-06-30'], ['b', 2400, '2026-07-01']], compenso: 6000 });
    // 52 (07 O7, 04 E21): oltre i 5.000 € la quota INPS a carico (1.000 × 24% / 3 = 80,00, c'è il lavoro dipendente) si toglie dal reddito
    // prima: irp 2.344,08, add 150, saldo 1.294,08
    // 53 · saldo unico: «Da mettere da parte» = il 730 (2.532,06), con la riga del conguaglio dei due lavori (1.266,38); prima 1.265,68
    expect(await stima(page)).toEqual({ daApp: true, altri: 26153.28, irp: 2317.68, add: 148, rit: 1200, saldo: 2532.06, detr: 0 });
    expect(await page.evaluate(() => { const S = stimaTasse('2026'); return [S.saldoApp, S.conguaglio, S.voci730]; })).toEqual([1265.68, 1266.38, 0]);
    expect(await coerenza(page)).toEqual({ con: 2532.06, senza: 1266.38, saldo: 2532.06 });
    await expect(page.locator('#tasBox')).toContainText('Da mettere da parte' + eurIt(2532.06)); // 33 (S8): il riquadro scuro in cima a Tasse // prima: «Probabile rimborso: 917,94 €»
    await riquadro(page).locator('summary').click();
    await expect(page.locator('#tasCong')).toContainText('Conguaglio stimato di lavoro e pensione'); await expect(page.locator('#tasCong b')).toHaveText('+ ' + eurIt(1266.38));
    await expect(riquadro(page).locator('.kv.big b')).toHaveText(eurIt(2532.06));
    expect(errori).toEqual([]);
  });

  test('caso c (04): pensione 1.200 € × 13 + occasionale 3.000 € → +358,02 come il 730', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await dati(page, { pensione: 1200, compenso: 3000 });
    expect(await page.evaluate(() => pensione730(2026).R)).toBe(15600);
    expect(await stima(page)).toEqual({ daApp: true, altri: 15600, irp: 883.02, add: 75, rit: 600, saldo: 358.02, detr: 0 });
    expect(await coerenza(page)).toEqual({ con: 358.02, senza: 0, saldo: 358.02 });
    expect(errori).toEqual([]);
  });

  test('controprove d, d2, d3 (04): senza lavori né pensione nell’app le cifre restano quelle di prima; testi T56-2, T56-3, T56-5, T56-7', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const r = riquadro(page);
    // d: solo il progetto → detrazione di base, saldo −600
    await dati(page, { compenso: 3000 });
    expect(await stima(page)).toEqual({ daApp: false, altri: 0, irp: 0, add: 0, rit: 600, saldo: -600, detr: 690 });
    await expect(page.locator('#tasBox')).toContainText('Probabile rimborso' + eurIt(600)); // 33 (S8): il riquadro scuro in cima a Tasse
    await expect(r.locator('.kv', { hasText: 'Detrazione di base (senza lavoro né pensione)' })).toContainText('− ' + eurIt(690));
    await expect(r.locator('label', { has: page.locator('#tasAltri') })).toContainText('Lavoro o pensione che non segni in Soldirini, 2026 (€)');
    await expect(r).toContainText('Se hai un lavoro o una pensione che non segni in Soldirini, scrivi qui il reddito dell’anno (o carica la CU), così la stima usa lo scaglione giusto.');
    await expect(r).toContainText('Calcolata con gli scaglioni IRPEF 2026 (23%, 33%, 43%). Se non hai lavoro né pensione, toglie la detrazione di base dei compensi. Non comprende familiari a carico, spese da detrarre e contributi: verifica con il commercialista.');
    await expect(r.locator('.kv', { hasText: 'Redditi di lavoro e pensione presi da Soldirini' })).toHaveCount(0);
    // d2: 20.000 scritti a mano → +165
    await dati(page, { compenso: 3000, altri: '20000' });
    expect(await stima(page)).toEqual({ daApp: false, altri: 20000, irp: 690, add: 75, rit: 600, saldo: 165, detr: 0 });
    await expect(r.locator('.kv', { hasText: 'IRPEF in più stimata (sopra il lavoro dipendente)' })).toContainText(eurIt(690));
    // d3: CU di lavoro dipendente con punto 1 20.000 → +165, campo bloccato
    await dati(page, { compenso: 3000, cu: 20000 });
    expect(await stima(page)).toEqual({ daApp: false, altri: 20000, irp: 690, add: 75, rit: 600, saldo: 165, detr: 0 });
    await expect(r.locator('#tasAltri')).toBeDisabled(); await expect(r).toContainText('Altri redditi presi dalle tue CU di lavoro dipendente.');
    expect(errori).toEqual([]);
  });

  test('solo un lavoro, nessun compenso: «In pari», niente campo a mano; un lavoro «Sportivo dilettante» conta tra i compensi sportivi', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await dati(page, { lavori: [['a', 2800, '2026-01-01']] });
    expect(await stima(page)).toMatchObject({ daApp: true, irp: 0, add: 0, rit: 0, saldo: 0 });
    await expect(page.locator('#tasBox')).toContainText('In pari'); await expect(riquadro(page).locator('#tasAltri')).toHaveCount(0); // 33 (S8)
    // sportivo dilettante: i suoi compensi entrano nel riquadro come nel 730 (prR di dati730)
    await dati(page, { lavori: [['a', 2800, '2026-01-01']], sport: 500 });
    const x = await page.evaluate(() => { const S = stimaTasse('2026'), X = dati730('2026'); return { sport: S.by.sportivo, prR: X ? X.dati.progetti.R : null, imp: S.imp }; });
    expect(x.sport).toBeGreaterThan(0); expect(x.imp).toBe(x.prR ?? 0);
    expect(errori).toEqual([]);
  });
});
