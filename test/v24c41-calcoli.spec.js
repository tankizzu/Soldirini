// 24c.41 · D-188 n. 4 (domanda 102, consiglio A): due turni dello stesso giorno che si sovrappongono, le ore in comune contano
// una volta. Conti sulla funzione pura StipCalc.calcolaMese di soldirini/stipcalc.js. Solo numeri inventati (D-089).
// SOLDIRINI_SITO: per la controprova sul codice di prima.
const path = require('path');
const { test, expect } = require('./helpers/prova');
globalThis.window = globalThis;
const SITO = process.env.SOLDIRINI_SITO || path.join(__dirname, '..', 'soldirini');
require(path.join(SITO, 'numeri.js'));
require(path.join(SITO, 'stipcalc.js'));
const C = globalThis.StipCalc;
const LAV = (x = {}) => Object.assign({ id: 'l1', modo: 'turni', paga: { tipo: 'oraria', importo: '10' }, tipi: [] }, x);
const T = (data, da, a, x = {}) => Object.assign({ id: data + da + a, lid: 'l1', data, da, a }, x);
const mese = (turni, lv = LAV()) => { const M = C.calcolaMese(lv, turni, '2026-11'); return { lordo: M.lordo, ore: M.T.lav }; };

test.describe('24c.41 · D-188 n. 4: turni sovrapposti nello stesso giorno', () => {
  test('caso del resoconto: 07:00-14:30 e 14:00-21:00 a 10 €/h → 14 ore, 140,00 € (prima 14,5 ore e 145,00 €)', () => {
    expect(mese([T('2026-11-10', '07:00', '14:30'), T('2026-11-10', '14:00', '21:00')])).toEqual({ lordo: 140, ore: 14 });
    // l'ordine in cui sono scritti non cambia niente
    expect(mese([T('2026-11-10', '14:00', '21:00'), T('2026-11-10', '07:00', '14:30')])).toEqual({ lordo: 140, ore: 14 });
  });
  test('stesse cifre di prima senza sovrapposizioni: turni attaccati, giorni diversi, un turno solo, turno di notte', () => {
    expect(mese([T('2026-11-10', '07:00', '14:00'), T('2026-11-10', '14:00', '21:00')])).toEqual({ lordo: 140, ore: 14 });
    expect(mese([T('2026-11-10', '07:00', '14:30'), T('2026-11-11', '14:00', '21:00')])).toEqual({ lordo: 145, ore: 14.5 });
    expect(mese([T('2026-11-10', '08:00', '12:30')])).toEqual({ lordo: 45, ore: 4.5 });
    expect(mese([T('2026-11-10', '22:00', '06:00')])).toEqual({ lordo: 80, ore: 8 });
  });
  test('un turno dentro l’altro conta zero; tre turni; pausa tolta dalla parte che resta; oltre la mezzanotte', () => {
    expect(mese([T('2026-11-10', '08:00', '16:00'), T('2026-11-10', '10:00', '12:00')])).toEqual({ lordo: 80, ore: 8 });
    expect(mese([T('2026-11-10', '08:00', '12:00'), T('2026-11-10', '11:00', '15:00'), T('2026-11-10', '14:00', '18:00')])).toEqual({ lordo: 100, ore: 10 });
    // 08-14 e 12-20 con 30 minuti di pausa nel secondo: 6 + (6 − 0,5) = 11,5 ore
    expect(mese([T('2026-11-10', '08:00', '14:00'), T('2026-11-10', '12:00', '20:00', { pausa: 30 })])).toEqual({ lordo: 115, ore: 11.5 });
    // 20:00-02:00 e 23:00-03:00: le ore dalle 23 alle 2 una volta → 7 ore
    expect(mese([T('2026-11-10', '20:00', '02:00'), T('2026-11-10', '23:00', '03:00')])).toEqual({ lordo: 70, ore: 7 });
  });
  test('maggiorazione di notte: le ore in comune non si pagano due volte', () => {
    const lv = LAV({ nott: { da: '22:00', a: '06:00' }, magg: { nott: '20' } });
    const M = C.calcolaMese(lv, [T('2026-11-10', '20:00', '02:00'), T('2026-11-10', '23:00', '03:00')], '2026-11');
    expect(M.T.lav).toBe(7); expect(M.T.nott).toBe(5); // dalle 22 alle 3
  });
  test('turni con le sole ore (senza orario): si sommano come prima; dati strani: nessun errore', () => {
    expect(mese([T('2026-11-10', '', '', { ore: 4 }), T('2026-11-10', '', '', { ore: 3 })])).toEqual({ lordo: 70, ore: 7 });
    for (const t of [[T('2026-11-10', '07:00', '07:00'), T('2026-11-10', '07:00', '09:00')], [T('2026-11-10', 'boh', '14:00'), T('2026-11-10', '08:00', '10:00')], [{ data: '2026-11-10' }, null, 5]])
      expect(() => C.calcolaMese(LAV(), t, '2026-11')).not.toThrow();
  });
});
