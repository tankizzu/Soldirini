// 24c.37 · D-222 parte 3: Infortunio, Maternità e Congedo parentale (R-MAP-3 di 04, 04 t78 §3, 04 t81 §1.2).
// Conti sul file dell'app soldirini/stipcalc.js (calcolaMese). Solo numeri inventati (D-089). Calendario reale del 2026.
// SOLDIRINI_SITO: per la controprova sul codice di prima (una cartella con un'altra copia del sito).
const path = require('path');
const { test, expect } = require('./helpers/prova');
globalThis.window = globalThis;
const SITO = process.env.SOLDIRINI_SITO || path.join(__dirname, '..', 'soldirini');
require(path.join(SITO, 'numeri.js'));
require(path.join(SITO, 'stipcalc.js'));
require(path.join(SITO, 'pencalc.js'));
const C = globalThis.StipCalc;

const giorniDa = (da, a) => { const out = []; for (let d = new Date(da + 'T12:00:00Z'); d.toISOString().slice(0, 10) <= a; d.setUTCDate(d.getUTCDate() + 1)) out.push(d.toISOString().slice(0, 10)); return out; };
const TIPI = [{ id: 'L', nome: 'Turno', cat: 'lavoro', da: '08:00', a: '16:00', pausa: '', ore: '' },
  { id: 'R', nome: 'Altra assenza pagata', cat: 'retribuita', pausa: '', ore: '' }];
const SETT8 = {}; for (const d of [1, 2, 3, 4, 5]) SETT8[d] = { da: '09:00', a: '17:00', pausa: '' };
const lavoro = (x = {}) => Object.assign({ id: 'L1', nome: 'Lavoro di prova', modo: 'fisso', settimana: SETT8, paga: { tipo: 'mensile', importo: '1500', divisore: 168 },
  magg: {}, nott: {}, tipi: TIPI, oreMese: '', dal: '', al: '', tratt: '' }, x);
let n = 0;
const turno = (data, tipo, x = {}) => Object.assign({ id: 't' + (n++), lid: 'L1', data, tipo }, x);
const segna = (tipo, giorni, x) => giorni.map(d => turno(d, tipo, x));
const mese = (lv, turni, ym) => C.calcolaMese(lv, turni, ym);
const ORARIA = { modo: 'turni', settimana: {}, paga: { tipo: 'oraria', importo: '12' } };

test.describe('24c.37 · R-MAP-3 (casi C1-C3 di 04)', () => {
  test('C1: congedo parentale all’80% per tutto aprile (30 giorni), 1.500 €: 1.200,00', () => {
    const M = mese(lavoro(), segna('congedo', giorniDa('2026-04-01', '2026-04-30')), '2026-04');
    expect(M.lordo).toBe(1200);
    expect(M.assEnte.congedo).toEqual({ giorni: 30, tolto: 300, pct: 80 });
  });
  test('C1 bis: segnati solo i giorni lavorativi, il fine settimana in mezzo conta lo stesso: 1.200,00', () => {
    const lav = giorniDa('2026-04-01', '2026-04-30').filter(d => { const g = new Date(d + 'T12:00:00Z').getUTCDay(); return g > 0 && g < 6; });
    expect(mese(lavoro(), segna('congedo', lav), '2026-04').lordo).toBe(1200);
  });
  test('C2: 10 giorni al 30%: 1.500 − 10 × 50 × 0,70 = 1.150,00', () => {
    expect(mese(lavoro({ assPct: { congedo: '30' } }), segna('congedo', giorniDa('2026-04-06', '2026-04-15')), '2026-04').lordo).toBe(1150);
  });
  test('C3: paga oraria 12 €, 5 turni da 8 ore di maternità all’80%: 384,00 (come «Altra assenza pagata» 480,00)', () => {
    const g = ['2026-04-06', '2026-04-07', '2026-04-08', '2026-04-09', '2026-04-10'];
    expect(mese(lavoro(ORARIA), segna('maternita', g, { ore: '8' }), '2026-04').lordo).toBe(384);
    expect(mese(lavoro(ORARIA), segna('R', g, { ore: '8' }), '2026-04').lordo).toBe(480);
  });
});

test.describe('24c.37 · casi di 04 t81 §1.2 e t78 §3', () => {
  test('maternità per tutto il mese, 1.500 €: 1.200,00', () => {
    expect(mese(lavoro(), segna('maternita', giorniDa('2026-04-01', '2026-04-30')), '2026-04').lordo).toBe(1200);
  });
  test('congedo parentale, primo mese 1.200,00; quarto mese al 30% 450,00', () => {
    const T = segna('congedo', giorniDa('2026-04-01', '2026-07-31'));
    expect(mese(lavoro(), T, '2026-04').lordo).toBe(1200);
    expect(mese(lavoro({ assPct: { congedo: '30' } }), T, '2026-07').lordo).toBe(450); // luglio ha 31 giorni: al massimo 30 (C1)
  });
  test('lavoro domestico in congedo parentale (giorni già salvati): 0,00, e la percentuale scritta non conta', () => {
    const T = segna('congedo', giorniDa('2026-04-01', '2026-04-30'));
    const M = mese(lavoro({ tipoRapporto: 'dom' }), T, '2026-04');
    expect([M.lordo, M.assEnte.congedo.pct]).toEqual([0, 0]);
    expect(mese(lavoro({ tipoRapporto: 'dom', assPct: { congedo: '80' } }), T, '2026-04').lordo).toBe(0);
  });
  test('infortunio, 1.800 € e 10 giorni: 1.800 − 600 + 60 + 9 × 36 = 1.584,00 (regola INAIL)', () => {
    const M = mese(lavoro({ paga: { tipo: 'mensile', importo: '1800', divisore: 168 } }), segna('infortunio', giorniDa('2026-03-02', '2026-03-11')), '2026-03');
    expect(M.lordo).toBe(1584);
    expect(M.assEnte.infortunio).toEqual({ giorni: 10, tolto: 216, pct: null });
  });
  test('infortunio con «Pagata al 100 %» scritto: nessuna differenza, nessun importo tolto', () => {
    const M = mese(lavoro({ paga: { tipo: 'mensile', importo: '1800', divisore: 168 }, assPct: { infortunio: '100' } }), segna('infortunio', giorniDa('2026-03-02', '2026-03-11')), '2026-03');
    expect([M.lordo, M.assEnte.infortunio.tolto, M.assEnte.infortunio.pct]).toEqual([1800, 0, 100]);
  });
  test('infortunio lungo: dal 91° giorno il 75% (marzo-giugno, giugno ha i giorni 92-121)', () => {
    const T = segna('infortunio', giorniDa('2026-03-02', '2026-06-30'));
    // giugno: 1 giorno (91°) al 60%... no: 2/3 → 31/5 sono i giorni 1-91; giugno = giorni 92-121, tutti al 75%: 1.500 − 30 × 50 × 0,25
    expect(mese(lavoro(), T, '2026-06').lordo).toBe(1125);
    // maggio: giorni 61-91; 30 al 60% e il 91° al 75%, su 31 giorni riportati a 30
    expect(mese(lavoro(), T, '2026-05').lordo).toBe(Math.round((1500 - (30 * 50 * 0.4 + 50 * 0.25) * 30 / 31) * 100) / 100);
  });
  test('paga a giornata 80 €, turni: 3 giornate di maternità all’80% tolgono 3 × 16', () => {
    const x = { modo: 'turni', settimana: {}, paga: { tipo: 'giornaliera', importo: '80', divisore: 8 } };
    const g = ['2026-04-06', '2026-04-07', '2026-04-08'];
    expect(mese(lavoro(x), [...segna('L', g), ...segna('maternita', g)], '2026-04').lordo).toBe(192);
  });
});

test.describe('24c.37 · controprove', () => {
  test('«Altra assenza pagata» resta al 100% (D-211)', () => {
    expect(mese(lavoro(), segna('R', giorniDa('2026-04-06', '2026-04-15')), '2026-04').lordo).toBe(1500);
  });
  test('chi non usa i tipi nuovi: nessun assEnte, cifre come prima', () => {
    const M = mese(lavoro(), [], '2026-04');
    expect([M.lordo, M.assEnte]).toEqual([1500, null]);
    const O = mese(lavoro(ORARIA), segna('L', ['2026-04-06', '2026-04-07']), '2026-04');
    expect([O.lordo, O.assEnte]).toEqual([192, null]);
  });
  test('collaborazione, stage, sportivo: i giorni già salvati valgono come non pagati, nessun errore', () => {
    for (const t of ['cococo', 'stag', 'sport']) {
      const M = mese(lavoro({ tipoRapporto: t }), segna('maternita', giorniDa('2026-04-06', '2026-04-10')), '2026-04');
      expect(M.assEnte).toBeNull();
      expect(M.T.nonretr).toBe(40);
    }
  });
  test('dati strani da Drive: percentuale strana = valore di partenza; tipo sconosciuto non dà errori', () => {
    const T = segna('congedo', giorniDa('2026-04-01', '2026-04-30'));
    for (const ap of ['x', null, 7, [], { congedo: 'abc' }, { congedo: '150' }, { congedo: '-5' }, { congedo: {} }, { congedo: '' }])
      expect(mese(lavoro({ assPct: ap }), T, '2026-04').lordo).toBe(1200);
    expect(mese(lavoro({ assPct: { congedo: '50,5' } }), T, '2026-04').lordo).toBe(757.5);
    expect(() => mese(lavoro(), segna('pat-sconosciuto', ['2026-04-06']), '2026-04')).not.toThrow();
    expect(mese(lavoro({ tipoRapporto: 'boh' }), T, '2026-04').lordo).toBe(1200);
  });
  test('menu per tipo di rapporto (02 §2.5)', () => {
    const ids = t => C.tipiEnteDi(lavoro(t ? { tipoRapporto: t } : {})).map(x => x.id).join(',');
    expect([ids(), ids('appr'), ids('dom'), ids('cococo'), ids('stag'), ids('sport')])
      .toEqual(['infortunio,maternita,congedo', 'infortunio,maternita,congedo', 'infortunio,maternita', '', '', '']);
    expect(C.TIPI_ENTE.map(x => x.sigla)).toEqual(['In', 'Mt', 'Cp']);
  });
});

test.describe('24c.37 · TFR di fine contratto (24c.36)', () => {
  // contratto 2026 a 1.500 € con la 13ª: base 19.500 senza assenze. Infortunio e maternità contano la paga piena (art. 2120 c. 3);
  // il congedo parentale no (non è nell'articolo): base più bassa, prudente (da confermare da 04)
  const lv = () => lavoro({ dal: '2026-01-01', al: '2026-12-31', mens: { c: 'altro', t13: 'si', t14: 'no' } });
  const base = turni => C.tfrFine(lv(), { turni, buste: [], oggi: '2026-12-04' }).base;
  test('maternità e infortunio: base piena 19.500; congedo parentale all’80% per aprile: 19.200', () => {
    expect(base([])).toBe(19500);
    expect(base(segna('maternita', giorniDa('2026-04-01', '2026-04-30')))).toBe(19500);
    expect(base(segna('infortunio', giorniDa('2026-04-01', '2026-04-10')))).toBe(19500);
    expect(base(segna('congedo', giorniDa('2026-04-01', '2026-04-30')))).toBe(19200);
  });
});
