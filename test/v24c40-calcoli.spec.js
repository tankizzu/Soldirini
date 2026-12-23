// 24c.40 · «Stima del 730» (R-730 di consegne/04-regole-stima-730.md v2, casi P1-P13; report 04 t84). Conti sulla funzione pura
// StipCalc.stima730 di soldirini/stipcalc.js. Solo numeri inventati (D-089). SOLDIRINI_SITO: per la controprova sul codice di prima.
const path = require('path');
const { test, expect } = require('./helpers/prova');
globalThis.window = globalThis;
const SITO = process.env.SOLDIRINI_SITO || path.join(__dirname, '..', 'soldirini');
require(path.join(SITO, 'numeri.js'));
require(path.join(SITO, 'stipcalc.js'));
require(path.join(SITO, 'pencalc.js'));
const C = globalThis.StipCalc;
const S = d => C.stima730(Object.assign({ y: 2026 }, d));

test.describe('24c.40 · casi di 04 (R-730)', () => {
  test('P1 · due lavori tutto l’anno (12.000 e 10.000): +4.016,81, acconto 180,32 + 270,49 (P8), va presentata (P13)', () => {
    const r = S({ lavori: [{ tipo: 'dip', R: 12000 }, { tipo: 'dip', R: 10000 }] });
    expect(r.buste.map(b => [b.irpef, b.ti, b.cuneo])).toEqual([[805, 1200, 636], [345, 1200, 530]]);
    expect([r.R, r.lorda, r.detrazioni.c1, r.detrazioni.ult, r.netta]).toEqual([22000, 5060, 2459.19, 1000, 1600.81]);
    expect([r.cuneo.spetta, r.ti.spetta]).toEqual([0, 0]);
    expect(r.risultato).toBe(4016.81);
    expect(r.acconto).toEqual({ base: 450.81, primo: 180.32, secondo: 270.49 });
    expect(r.restituisce).toBe(true);
  });
  test('P3 · pensione 14.000 + lavoro 8.000 dal 1° luglio: giorni sovrapposti al lavoro (184 + 181), netta 2.777,63', () => {
    const r = S({ lavori: [{ tipo: 'dip', R: 8000, dal: '2026-07-01' }], pensione: { R: 14000 } });
    expect(r.pensione.irpef).toBe(1619.04); expect([r.buste[0].irpef, r.buste[0].ti]).toEqual([854.47, 604.93]);
    expect(r.giorni).toEqual({ lavoro: 184, pensione: 181 });
    expect(r.detrazioni).toEqual({ c1: 1239.7, c3: 538.56, ult: 504.11, c5: 0, c5b: 0, fam: 0, san: 0 }); // 50: familiari e spese sanitarie
    expect(r.netta).toBe(2777.63);
    // ⚠ per 04: in busta il cuneo ha la percentuale del reddito rapportato all'anno (L. 207/2024 c. 5, come la stima dello
    // stipendio): 8.000 in 184 giorni → 15.870 → 4,8% = 384,00 (04 scrive 7,1% = 568,00 e +1.477,05)
    expect(r.buste[0].cuneo).toBe(384);
    expect(r.risultato).toBe(1293.05);
  });
  test('P3b · con tutti i giorni alla pensione la netta sarebbe 3.973,96: 1.196,33 in più (per questo prima il lavoro)', () => {
    const r = S({ lavori: [{ tipo: 'dip', R: 8000, dal: '2026-07-01' }], pensione: { R: 14000 } });
    // controprova: gli 8.000 senza giorni di lavoro (come un reddito senza detrazione) → tutti i 365 giorni alla pensione
    const tutti = S({ pensione: { R: 14000 }, progetti: { R: 8000 } });
    expect([tutti.detrazioni.c3, tutti.netta]).toEqual([1086.04, 3973.96]);
    expect(Math.round((tutti.netta - r.netta) * 100) / 100).toBe(1196.33);
  });
  test('P4 · lavoro 20.000 + progetti 3.000 (ritenuta 600): +324,54; P4b con Regione 1,73% e Comune 0,80%: +400,44', () => {
    const r = S({ lavori: [{ tipo: 'dip', R: 20000 }], progetti: { R: 3000, rit: 600 } });
    expect([r.buste[0].irpef, r.buste[0].cuneo, r.netta, r.risultato]).toEqual([1957.79, 960, 1922.33, 324.54]);
    const b = S({ lavori: [{ tipo: 'dip', R: 20000 }], progetti: { R: 3000, rit: 600 }, add: { reg: '1,73', com: '0,80' } });
    expect(b.voci).toEqual({ irpef: 324.54, reg: 51.9, com: 24, ced: 0 }); expect(b.risultato).toBe(400.44);
    // senza aliquote: niente addizionali (la frase è nella pagina)
    expect(S({ lavori: [{ tipo: 'dip', R: 20000 }], progetti: { R: 3000, rit: 600 } }).aliquote).toBe(false);
  });
  test('P5 · cambio lavoro a metà anno (9.000 + 9.000): giorni 365, netta 1.314,65, integrativo 1.200 da restituire', () => {
    const r = S({ lavori: [{ tipo: 'dip', R: 9000, al: '2026-06-30' }, { tipo: 'dip', R: 9000, dal: '2026-07-01' }] });
    expect(r.buste.map(b => [b.irpef, b.ti])).toEqual([[1100.53, 595.07], [1084.47, 604.93]]);
    expect([r.giorni.lavoro, r.detrazioni.c1, r.netta, r.cuneo.spetta, r.ti.spetta]).toEqual([365, 2825.35, 1314.65, 864, 0]);
    // ⚠ per 04: in busta 9.000 in 181 (184) giorni → rapportato 18.149 (17.853) → 4,8% = 432,00 ciascuno (04: 5,3% = 477,00 e +419,65)
    expect(r.buste.map(b => b.cuneo)).toEqual([432, 432]);
    expect(r.risultato).toBe(329.65); expect(r.restituisce).toBe(true);
  });
  test('P6 · solo progetti 4.000 (ritenuta 800): detrazione c. 5 non rapportata, −800,00', () => {
    const r = S({ progetti: { R: 4000, rit: 800 } });
    expect([r.lorda, r.detrazioni.c5, r.netta, r.risultato]).toEqual([920, 1265, 0, -800]); expect(r.acconto).toBe(null);
  });
  test('P7 · colf 10.500: nessuna trattenuta in busta, cuneo 556,50 (⚠) e integrativo 1.200 nel 730: −1.296,50', () => {
    const r = S({ lavori: [{ tipo: 'dom', R: 10500 }] });
    expect(r.buste[0]).toMatchObject({ irpef: 0, cuneo: 0, ti: 0 });
    expect([r.netta, r.cuneo.spetta, r.ti.spetta, r.risultato]).toEqual([460, 556.5, 1200, -1296.5]); expect(r.restituisce).toBe(false);
  });
  test('P8, P8b, P8c · acconto: oltre 257,52 € 40% + 60%; fino a 257,52 € una rata a novembre; fino a 51,65 € niente', () => {
    expect(C.acconto730(450.81)).toEqual({ base: 450.81, primo: 180.32, secondo: 270.49 });
    expect(C.acconto730(200)).toEqual({ base: 200, primo: 0, secondo: 200 });
    expect(C.acconto730(257.52)).toEqual({ base: 257.52, primo: 0, secondo: 257.52 });
    expect(C.acconto730(51.65)).toBe(null); expect(C.acconto730(40)).toBe(null); expect(C.acconto730(-100)).toBe(null);
  });
  test('P9 e P9b · 12 € per ogni imposta: IRPEF +8,40 → 0, regionale 17,30 resta, comunale 8,00 → 0: +17,30', () => {
    // lavoro 20.000 + progetti 1.000 con una ritenuta che lascia l'IRPEF a +8,40 (281,51 − 273,11)
    const r = S({ lavori: [{ tipo: 'dip', R: 20000 }], progetti: { R: 1000, rit: 273.11 }, add: { reg: 1.73, com: 0.8 } });
    expect(r.calcolato).toEqual({ irpef: 8.4, reg: 17.3, com: 8, ced: 0 });
    expect(r.voci).toEqual({ irpef: 0, reg: 17.3, com: 0, ced: 0 }); expect(r.risultato).toBe(17.3);
    const p9 = S({ lavori: [{ tipo: 'dip', R: 20000 }], progetti: { R: 1000, rit: 273.11 } });
    expect([p9.calcolato.irpef, p9.risultato]).toEqual([8.4, 0]);
    // 12,00 compreso; −12,00 compreso
    expect(S({ lavori: [{ tipo: 'dip', R: 20000 }], progetti: { R: 1000, rit: 269.51 } }).risultato).toBe(0);
    expect(S({ lavori: [{ tipo: 'dip', R: 20000 }], progetti: { R: 1000, rit: 269.50 } }).risultato).toBe(12.01);
  });
  test('P11 e P12 · chi paga o rimborsa l’anno dopo: lavoro a luglio, pensione (agosto-settembre), nessuno (F24 / dicembre)', () => {
    expect(S({ lavori: [{ tipo: 'dom', R: 10500 }] }).quando).toBe('senza');
    expect(S({ lavori: [{ tipo: 'dip', R: 8000, dal: '2026-07-01' }], pensione: { R: 14000 }, luglio: 'pensione' }).quando).toBe('pensione');
    expect(S({ lavori: [{ tipo: 'dip', R: 12000 }, { tipo: 'dip', R: 10000 }], luglio: 'lavoro' }).quando).toBe('lavoro');
  });
});

test.describe('24c.40 · altri controlli', () => {
  test('collaborazione: detrazione c. 1 e integrativo, niente cuneo né ulteriore; stagista: solo detrazione c. 1', () => {
    const r = S({ lavori: [{ tipo: 'cococo', R: 12000 }, { tipo: 'stag', R: 6000 }] });
    expect(r.buste.map(b => [b.cuneo, b.ti > 0])).toEqual([[0, true], [0, false]]);
    expect(r.cuneo.spetta).toBe(0); expect(r.detrazioni.ult).toBe(0);
  });
  test('giorni sovrapposti di due lavori contano una volta; periodi fuori dall’anno tagliati', () => {
    const r = S({ lavori: [{ tipo: 'dip', R: 6000, dal: '2025-05-01', al: '2026-06-30' }, { tipo: 'dip', R: 6000, dal: '2026-03-01', al: '2027-02-28' }] });
    expect(r.giorni.lavoro).toBe(365);
  });
  test('pensione «con la detrazione del lavoro» (anno del pensionamento): l’INPS non dà la detrazione c. 3', () => {
    const r = S({ lavori: [{ tipo: 'dip', R: 9000, al: '2026-06-30' }], pensione: { R: 6000, dal: '2026-07-01', senzaDetrazione: true } });
    expect(r.pensione.irpef).toBe(1380); expect(r.detrazioni.c3).toBe(0);
  });
  test('dati strani (da Drive): nessun errore, niente cifre inventate', () => {
    const strani = [{}, { lavori: null }, { lavori: [null, 5, 'x', { tipo: 'boh', R: 1000 }, { tipo: 'dip', R: 'abc' }, { tipo: 'dip', R: -5 }] },
      { lavori: [{ tipo: 'dip', R: 1000, dal: 'ieri', al: 42 }] }, { pensione: { R: NaN } }, { progetti: { R: '1.000', rit: null } }, { add: { reg: 'tanto', com: 99 } },
      { lavori: [{ tipo: 'dip', R: 1000, dal: '2026-12-31', al: '2026-01-01' }] }];
    for (const d of strani) { let r; expect(() => { r = S(d); }).not.toThrow(); expect(Number.isFinite(r.risultato)).toBe(true); }
    expect(S({ lavori: [{ tipo: 'boh', R: 1000 }, { tipo: 'dip', R: 'abc' }] }).R).toBe(0);
    expect(S({ progetti: { R: 1000 }, add: { reg: 'tanto', com: 99 } }).aliquote).toBe(false);
    expect(S({ lavori: [{ tipo: 'dip', R: 1000, dal: '2026-12-31', al: '2026-01-01' }] }).R).toBe(0);
  });
});

// 53 (04 F1, consegne/04-revisione-sito-53.md): senza IRPEF netta niente addizionali (art. 50 c. 3 D.Lgs. 446/1997, art. 1 c. 4 D.Lgs. 360/1998)
test('53 · addizionali solo con IRPEF netta: 5.000 € di occasionali → 0; 6.000 € → 103,80 €', () => {
  const a = S({ progetti: { R: 5000, rit: 1000 }, add: { reg: 1.73 } });
  expect([a.lorda, a.netta, a.calcolato.reg, a.risultato]).toEqual([1150, 0, 0, -1000]);
  const b = S({ progetti: { R: 6000, rit: 1200 }, add: { reg: 1.73 } });
  expect([b.netta, b.calcolato.reg, b.risultato]).toEqual([132.06, 103.8, -964.14]);
});
