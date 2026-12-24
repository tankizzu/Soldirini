// 78.4 · «Cioè circa il N% di ogni compenso netto» in Tasse (scelta A di 02 del 24/12/2026).
// La riga resta solo quando le tasse vengono tutte dai compensi: niente con lo stipendio o la pensione (il conguaglio del 730
// la gonfiava, es. 159%), niente con l'ordinario, mai sopra il 100%. Dati inventati.
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');

const OGGI = '2026-12-10T10:00:00+01:00';
async function telefono(browser, w = 412) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, telefono: true, contesto: { viewport: { width: w, height: 800 } } });
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && Archivio.avviata && window.StipCalc); await dopoAvvio(d.page); return d;
}
async function dati(page, { lavoro = 0, pensione = 0, compenso = 0, altri = '' } = {}) {
  await page.evaluate(([lavoro, pensione, compenso, altri]) => {
    D().lavori = {}; D().turni = {}; D().buste = {}; D().cu = {}; D().progetti = {}; D().eventi = {};
    D().pensione = D().pensione || {}; D().pensione.profilo = null;
    const pad = m => String(m).padStart(2, '0');
    if (lavoro) { const l = Stip15.nuovoLavoro('mensile'); Object.assign(l, { id: 'a', nome: 'Lavoro Esempio', paga: { tipo: 'mensile', importo: String(lavoro), divisore: 168 }, dal: '2026-01-01', al: '', pagaMese: 'stesso' }); D().lavori.a = l;
      for (let m = 1; m <= 12; m++) D().buste[`a|2026-${pad(m)}`] = { lid: 'a', mese: `2026-${pad(m)}`, lordo: String(lavoro), contribLav: (Math.round(lavoro * 9.19) / 100).toFixed(2), netto: String(lavoro - 500), updatedAt: Date.now() }; }
    if (pensione) D().pensione.profilo = { lordoMese: String(pensione), dal: '2020-01', annoNascita: '1956', anniContributi: '30', prima: 'dipendente', updatedAt: Date.now() };
    if (compenso) { const p = nuovoProgetto(); p.nome = 'Progetto Esempio'; p.ore.attivo = true; p.ore.categoria = 'occasionale'; D().progetti[p.id] = p;
      const id = uid(); D().eventi[id] = { id, pid: p.id, data: '2026-03-10', tipo: 'altro', titolo: '', ore: true, fasce: [], rimborso: false, spese: [], fisso: String(compenso), created: Date.now(), updatedAt: Date.now() }; }
    const I = impost(); I.tasse = I.tasse || {}; I.tasse['2026'] = { altri, add: '2,5' };
    changed(); cur = '2026-12'; vaiA('tas');
  }, [lavoro, pensione, compenso, altri]);
}
const riga = page => page.locator('#v-tas > #tasBox small.det', { hasText: 'di ogni compenso netto' });
const conti = page => page.evaluate(() => { const S = stimaTasse('2026'); return { tot: S.daParte.tot, netto: S.A.tot.netto, inps: occAnno('2026').tua, pct: TasseCalc.percCompensi(S, S._X, S._dip, S._inps) }; });

test('solo compensi: la riga c\'è e torna con il conto (tasse da parte ÷ compensi netti)', async ({ browser }) => {
  const { page, errori } = await telefono(browser);
  await dati(page, { compenso: 3000, altri: '20000' });
  const c = await conti(page); console.log('solo compensi', JSON.stringify(c));
  expect(c).toEqual({ tot: 165, netto: 2400, inps: 0, pct: 7 }); // 04: 690 di IRPEF in più − 600 di ritenuta + circa 75 di addizionali = 165 → 7%
  await expect(riga(page)).toHaveText(`Cioè circa il ${c.pct}% di ogni compenso netto`);
  expect(errori).toEqual([]);
});

for (const [nome, d] of [['lo stipendio', { lavoro: 2800, compenso: 3000 }], ['la pensione', { pensione: 1500, compenso: 3000 }]])
  test(`con ${nome} la riga non c'è e al suo posto non c'è niente`, async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await dati(page, d);
    const c = await conti(page); console.log(nome, JSON.stringify(c));
    expect(c.tot).toBeGreaterThan(0); expect(c.pct).toBeNull();
    await expect(page.locator('#v-tas > #tasBox small.tit')).toHaveText('Da mettere da parte'); await expect(riga(page)).toHaveCount(0);
    expect(errori).toEqual([]);
  });

// 04 (24/12): oltre i 5.000 € di occasionali i compensi netti tolgono anche la quota INPS già trattenuta, che resta fuori dal totale (D1)
test('oltre i 5.000 € di occasionali il netto toglie anche la quota INPS', async ({ browser }) => {
  const { page, errori } = await telefono(browser);
  await dati(page, { compenso: 25000, altri: '20000' });
  const c = await conti(page); console.log('oltre 5000', JSON.stringify(c));
  expect(c).toEqual({ tot: 2276.96, netto: 20000, inps: 2248, pct: 13 }); // 2.276,96 ÷ (20.000 − 2.248); senza togliere la quota sarebbe 11%
  expect(c.pct).toBe(Math.round(c.tot / (c.netto - c.inps) * 100)); expect(c.pct).not.toBe(Math.round(c.tot / c.netto * 100));
  await expect(riga(page)).toHaveText(`Cioè circa il ${c.pct}% di ogni compenso netto`);
  expect(errori).toEqual([]);
});

test('regole del conto: ordinario, sopra il 100%, sotto zero', async ({ browser }) => {
  const { page } = await telefono(browser);
  const r = await page.evaluate(() => { const P = TasseCalc.percCompensi, A = n => ({ tot: { netto: n } });
    return [P({ A: A(1000), daParte: { tot: 270 } }, null, []), P({ A: A(1000), daParte: { tot: 270, ord: true } }, null, []), P({ A: A(1000), daParte: { tot: 1590 } }, null, []),
      P({ A: A(1000), daParte: { tot: 1000 } }, null, []), P({ A: A(1000), daParte: { tot: 0 } }, null, []), P({ A: A(0), daParte: { tot: 50 } }, null, []),
      P({ A: A(1000), daParte: { tot: 270 } }, { dati: { lavori: [{}] } }, []), P({ A: A(1000), daParte: { tot: 270 } }, { dati: { lavori: [], pensione: {} } }, []), P({ A: A(1000), daParte: { tot: 270 } }, null, [{}]), P({ A: A(1000), daParte: { tot: 270 } }, null, [], 100), P({ A: A(1000), daParte: { tot: 270 } }, null, [], 1000)]; });
  expect(r).toEqual([27, null, null, 100, null, null, null, null, null, 30, null]);
});
