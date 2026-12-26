// 71 · O1 P.IVA ordinaria: calcoli di pivaordcalc.js (regole consegne/04-regole-piva-ordinaria-2026-12-22.md, caso §9 con il
// troncamento del 23/12). Solo funzioni pure, niente schermate. Dati inventati.
const { test, expect } = require('./helpers/prova');
const { nuovoDispositivo } = require('./helpers/app');

const OGGI = '2026-11-10T10:00:00+01:00';
test.describe('71 · calcoli della P.IVA ordinaria', () => {
  let page;
  test.beforeAll(async ({ browser }) => { ({ page } = await nuovoDispositivo(browser, { telefono: false, ora: OGGI })); await page.waitForFunction(() => window.PivaOrdCalc); });
  const C = (fn, a) => page.evaluate(([src, x]) => (0, eval)('(' + src + ')')(window.PivaOrdCalc, x), [fn.toString(), a]);

  test('caso §9 di 04: IVA 7.777, reddito 35.000, INPS 9.124,50, IRPEF 8.750, detrazione 340,90, saldo 409,10, acconti', async () => {
    const r = await C(O => {
      // 40.000 di compensi in 4 trimestri uguali, tutti con ritenuta; 5.000 di spese per il lavoro con IVA 22%
      const fat = [], sp = [];
      for (const m of ['02', '05', '08', '11']) {
        const f = O.fattura({ compenso: 10000, aliq: 22, ritenuta: true }); fat.push({ data: `2026-${m}-10`, ...f });
        sp.push({ data: `2026-${m}-12`, ...O.spesa({ tipo: 'lavoro', imponibile: 1250, iva: 275 }) });
      }
      const L = O.liquidazioni({ y: 2026, per: 'trim', fatture: fat, spese: sp });
      const K = O.costi([1, 2, 3, 4].map(() => ({ tipo: 'lavoro', imponibile: 1250, iva: 275 })), 40000);
      const S = O.stima({ y: 2026, compensi: 40000, costo: K.costo, prev: 'gs', contribVersati: 0, ritenute: fat.reduce((a, f) => a + f.ritenuta, 0), primoAnno: true });
      return { iva: L.totale, date: L.periodi.map(p => p.data), costo: K.costo, red: S.redditoLav, inps: S.contributi, lorda: S.lorda, detr: S.detrAut, netta: S.netta, rit: S.ritenute, saldo: S.saldo,
        acc: S.accIrpef.map(a => a.importo), inpsAcc: S.accInps.reduce((a, x) => a + x.importo, 0), quando: S.date };
    });
    expect(r).toEqual({ iva: 7777, date: ['2026-05-18', '2026-08-20', '2026-11-16', '2027-03-16'], costo: 5000, red: 35000, inps: 9124.5, lorda: 8750, detr: 340.9, netta: 8409.1, rit: 8000, saldo: 409.1,
      acc: [204.55, 204.55], inpsAcc: 7299.6, quando: { saldo: '2027-06-30', secondo: '2027-11-30' } });
  });

  test('caso §9, 2° anno (04 del 26/12): con 9.124,50 di contributi versati la detrazione resta sul complessivo di 35.000', async () => {
    const r = await C(O => { const S = O.stima({ y: 2026, compensi: 40000, costo: 5000, prev: 'gs', contribVersati: 9124.5, ritenute: 8000, primoAnno: false });
      return [S.complessivo, S.lorda, S.detrAut, S.netta, S.saldo, S.credito, S.accIrpef.length]; });
    expect(r).toEqual([25875.5, 5951.37, 340.9, 5610.47, 0, 2389.53, 0]); // sul reddito meno i contributi sarebbe 572,22
  });

  test('fatture: IVA, ritenuta su compenso + rivalsa, split, reverse, esente con bollo sopra 77,47', async () => {
    const r = await C(O => [
      O.fattura({ compenso: 1000, rivalsa: true, aliq: 22, ritenuta: true }),
      O.fattura({ compenso: 1000, aliq: 22, split: true, ritenuta: true }),
      O.fattura({ compenso: 1000, aliq: 22, reverse: true }),
      O.fattura({ compenso: 100, esente: 'n18' }), O.fattura({ compenso: 77.47, esente: 'n18' }), O.fattura({ compenso: 100, aliq: 10 })
    ].map(f => [f.imponibile, f.iva, f.ivaDebito, f.bollo, f.ritenuta, f.totale, f.daIncassare]));
    expect(r).toEqual([
      [1040, 228.8, 228.8, 0, 208, 1268.8, 1060.8],
      [1000, 220, 0, 0, 200, 1220, 800],
      [1000, 0, 0, 0, 0, 1000, 1000],
      [100, 0, 0, 2, 0, 102, 102], [77.47, 0, 0, 0, 0, 77.47, 77.47], [100, 10, 10, 0, 0, 110, 110]]);
  });

  test('spese: auto 22,64, telefono 88,80, vitto 75% fino al 2% dei compensi, contanti, beni sopra 516,46, altro con %', async () => {
    const r = await C(O => {
      const s = x => { const v = O.spesa(x); return [v.ivaDetr, v.costo, v.avvisi]; };
      const k = O.costi([{ tipo: 'vitto', imponibile: 1000, iva: 100 }, { tipo: 'lavoro', imponibile: 100, iva: 22 }], 10000);
      return [s({ tipo: 'auto', imponibile: 100, iva: 22 }), s({ tipo: 'tel', imponibile: 100, iva: 22 }), s({ tipo: 'vitto', imponibile: 100, iva: 10 }),
        s({ tipo: 'vitto', imponibile: 100, iva: 10, contanti: true }), s({ tipo: 'lavoro', imponibile: 30, iva: 0, contanti: true, taxi: true }), s({ tipo: 'lavoro', imponibile: 30, iva: 0, contanti: true }),
        s({ tipo: 'lavoro', imponibile: 800, iva: 176, bene: true }), s({ tipo: 'altro', perc: 50, imponibile: 100, iva: 22 }),
        [k.ivaDetr, k.costo, k.vitto, k.vittoUsato, k.avvisi]];
    });
    expect(r).toEqual([[8.8, 22.64, []], [11, 88.8, []], [0, 82.5, []], [0, 0, ['contanti']], [0, 0, ['contanti']], [0, 30, []],
      [176, 0, ['ammortamento']], [11, 55.5, []], [22, 300, 825, 200, ['tettoVitto']]]);
  });

  test('liquidazioni: sotto 100 € si rimanda (residui entro il 16/12, saldo sopra 10,33), il credito passa avanti, l\'acconto si toglie dal saldo, mensile senza 1%', async () => {
    const r = await C(O => {
      const f = (data, ivaDebito) => ({ data, ivaDebito }), s = (data, ivaDetr) => ({ data, ivaDetr });
      const a = O.liquidazioni({ y: 2026, per: 'trim', fatture: [f('2026-01-10', 20), f('2026-04-10', 100), f('2026-07-10', 50), f('2026-10-10', 300)], spese: [s('2026-07-11', 150)] });
      const b = O.liquidazioni({ y: 2026, per: 'trim', credPrec: 40, acconto: 100, fatture: [f('2026-03-01', 30), f('2026-12-01', 500)] });
      const c = O.liquidazioni({ y: 2026, per: 'mens', fatture: [f('2026-01-05', 100), f('2026-12-05', 150)] });
      const e = O.liquidazioni({ y: 2026, per: 'trim', fatture: [f('2026-02-10', 30), f('2026-05-10', 30), f('2026-08-10', 30), f('2026-11-10', 10.33)] });
      const m = O.liquidazioni({ y: 2026, per: 'mens', fatture: [f('2026-11-10', 99.99), f('2026-12-10', 10.34)] });
      return [[e.periodi.map(p => [p.versa, p.rimandato]), e.residui, e.totale], [m.residui, m.periodi[11].versa, m.periodi[11].data, m.totale],
        a.periodi.map(p => [p.saldo, p.versa, p.rimandato]), a.totale, b.periodi.map(p => [p.saldo, p.versa]), b.baseAcconto, [c.periodi[0].versa, c.periodi[0].data, c.periodi[11].versa, c.periodi[11].data]];
    });
    expect(r).toEqual([
      [[[0, 30], [0, 60], [0, 90], [0, 0]], { saldo: 90, interessi: 0.9, versa: 90.9, data: '2026-12-16' }, 90.9],
      [{ saldo: 99.99, interessi: 0, versa: 99.99, data: '2026-12-16' }, 10.34, '2027-03-16', 110.33],
      [[20, 0, 20], [120, 121.2, 0], [-100, 0, 0], [200, 202, 0]], 323.2,
      [[-10, 0], [-10, 0], [-10, 0], [390, 393.9]], 490,
      [100, '2026-02-16', 150, '2027-01-18']]);
  });

  test('acconto IVA di dicembre: 88%, niente nel primo anno, dopo il forfettario o sotto 103,29; date 2026 e 2027', async () => {
    const r = await C(O => [O.accontoIva({ base: 1000 }), O.accontoIva({ base: 1000, primoAnno: true }), O.accontoIva({ base: 1000, regPrec: 'forf' }),
      O.accontoIva({ base: 117 }), O.accontoIva({ base: 118 }), O.accontoIva({ base: -50 }), O.dateIva(2026).acconto, O.dateIva(2027).periodi, O.dateIva(2027).acconto, O.dateIva(2026).dichiarazione, O.dateIva(2027).dichiarazione]);
    expect(r).toEqual([880, 0, 0, 0, 103.84, 0, '2026-12-28', ['2027-05-17', '2027-08-20', '2027-11-16', '2028-03-16'], '2027-12-27', '2027-04-30', '2028-05-02']);
  });

  test('detrazione autonomi (troncamento, +50 tra 11.000 e 17.000), una sola detrazione con lo stipendio, ritenute oltre l\'IRPEF', async () => {
    const r = await C(O => {
      const d = [5000, 5500, 11000, 12000, 17000, 17001, 28000, 50000, 60000].map(x => O.detrAutonomi(x));
      const a = O.stima({ y: 2026, compensi: 10000, costo: 0, altriRedditi: 15000, detrAltra: 1200, prev: 'gs' });
      const b = O.stima({ y: 2026, compensi: 10000, costo: 0, prev: 'gs', ritenute: 2000 });
      return [d, [a.complessivo, a.detrazione, a.usata], [b.netta, b.saldo, b.credito, b.accIrpef]];
    });
    expect(r).toEqual([[1265, 1265, 1077.96, 1093.99, 923.93, 873.93, 500, 0, 0], [25000, 1200, 'altra'], [1188, 0, 812, []]]);
  });

  test('maggiorazione del saldo: 0,80% nel 2026, 0,40% negli altri anni', async () => {
    const r = await page.evaluate(() => [PivaCalc.conMaggiorazione(1455), PivaCalc.conMaggiorazione(1455, 2026), PivaCalc.conMaggiorazione(1000, 2027), PivaCalc.maggiorazione(2025)]);
    expect(r).toEqual([1466.64, 1466.64, 1004, 0.4]);
  });
});
