// 24c.34 · D-222 punto 1: «Malattia pagata: Solo la parte INPS». I 13 casi del libro di 04 (consegne/04-regole-malattia.md §3),
// rifatti sul file dell'app soldirini/stipcalc.js (calcolaMese). Con «Sì» e con «No» le cifre sono quelle di prima (D-117).
// Solo numeri inventati (D-089). Calendario reale del 2026 (02/03/2026 = lunedì).
// SOLDIRINI_SITO: per la controprova sul codice di prima (una cartella con un'altra copia del sito).
const path = require('path');
const { test, expect } = require('./helpers/prova');
globalThis.window = globalThis;
const SITO = process.env.SOLDIRINI_SITO || path.join(__dirname, '..', 'soldirini');
require(path.join(SITO, 'numeri.js'));
require(path.join(SITO, 'stipcalc.js'));
const C = globalThis.StipCalc;

const pad = n => String(n).padStart(2, '0');
const giorniDa = (da, a) => { const out = []; for (let d = new Date(da + 'T12:00:00Z'); d.toISOString().slice(0, 10) <= a; d.setUTCDate(d.getUTCDate() + 1)) out.push(d.toISOString().slice(0, 10)); return out; };
const TIPI = [{ id: 'L', nome: 'Turno', cat: 'lavoro', da: '08:00', a: '14:00', pausa: '', ore: '' },
  { id: 'M', nome: 'Malattia', cat: 'malattia', pausa: '', ore: '' }];
const SETT8 = { 1: { da: '09:00', a: '17:00', pausa: '' }, 2: { da: '09:00', a: '17:00', pausa: '' }, 3: { da: '09:00', a: '17:00', pausa: '' }, 4: { da: '09:00', a: '17:00', pausa: '' }, 5: { da: '09:00', a: '17:00', pausa: '' } };
const lavoro = (mal, x = {}) => Object.assign({ id: 'L1', nome: 'Lavoro di prova', modo: 'fisso', settimana: SETT8, paga: { tipo: 'mensile', importo: '1800', divisore: 168 },
  magg: {}, nott: {}, tipi: TIPI, oreMese: '', dal: '', al: '', tratt: '' }, mal === undefined ? {} : { assPagate: { ferie: true, permessi: true, malattia: mal, chiuso: false } }, x);
let n = 0;
const turno = (data, tipo, x = {}) => Object.assign({ id: 't' + (n++), lid: 'L1', data, tipo }, x);
const malattia = giorni => giorni.map(d => turno(d, 'M'));
const lordo = (lv, turni, ym) => C.calcolaMese(lv, turni, ym).lordo;
// le tre scelte sugli stessi turni: [Solo INPS, Sì, No]
const tre = (x, turni, ym) => [lordo(lavoro('inps', x), turni, ym), lordo(lavoro(true, x), turni, ym), lordo(lavoro(false, x), turni, ym)];

test.describe('24c.34 · malattia «Solo la parte INPS» (R-MAL-1…6, casi MAL di 04)', () => {
  test('MAL-1: paga mensile, lunedì-venerdì 2-6/3: 1.560,00 (Sì 1.800,00, No 1.371,43)', () => {
    expect(tre({}, malattia(giorniDa('2026-03-02', '2026-03-06')), '2026-03')).toEqual([1560, 1800, 1371.43]);
  });
  test('MAL-2: paga mensile, 2-26/3 (25 giorni, dal 21° al 66,66%): 1.009,98', () => {
    expect(tre({}, malattia(giorniDa('2026-03-02', '2026-03-26')), '2026-03')).toEqual([1009.98, 1800, 171.43]);
  });
  test('MAL-3: sabato 7 - lunedì 9/3, tutta carenza: come «No», 1.714,29', () => {
    expect(tre({}, malattia(giorniDa('2026-03-07', '2026-03-09')), '2026-03')).toEqual([1714.29, 1800, 1714.29]);
  });
  test('MAL-4: a cavallo di due mesi, 28/1 - 6/2: gennaio 1.590,00 (giorni 1-4), febbraio 1.620,00 (giorni 5-10)', () => {
    const T = malattia(giorniDa('2026-01-28', '2026-02-06'));
    expect(tre({}, T, '2026-01')).toEqual([1590, 1800, 1542.86]);
    expect(tre({}, T, '2026-02')).toEqual([1620, 1800, 1371.43]);
  });
  test('MAL-5: il fine settimana non segnato non spezza la malattia (5, 6, 9, 10/3): 1.547,14', () => {
    expect(tre({}, malattia(['2026-03-05', '2026-03-06', '2026-03-09', '2026-03-10']), '2026-03')).toEqual([1547.14, 1800, 1457.14]);
  });
  test('MAL-6: paga oraria 10 €, 4 turni di malattia da 6 ore (lun-gio): 30,00', () => {
    const x = { modo: 'turni', settimana: {}, paga: { tipo: 'oraria', importo: '10' } };
    const T = malattia(['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05']).map(t => Object.assign(t, { ore: '6' }));
    expect(tre(x, T, '2026-03')).toEqual([30, 240, 0]);
  });
  test('MAL-7: paga oraria, turni lun-mer-ven, malattia 26/1 - 6/2 sui soli turni: gennaio 30,00, febbraio 90,00', () => {
    const x = { modo: 'turni', settimana: {}, paga: { tipo: 'oraria', importo: '10' } };
    const T = malattia(['2026-01-26', '2026-01-28', '2026-01-30', '2026-02-02', '2026-02-04', '2026-02-06']).map(t => Object.assign(t, { ore: '6' }));
    expect(tre(x, T, '2026-01')).toEqual([30, 180, 0]);
    expect(tre(x, T, '2026-02')).toEqual([90, 180, 0]);
  });
  test('MAL-8: a giornata 80 €, orario fisso lun-ven, segnati 9-15/3: 80,00 (sabato e domenica valgono 0)', () => {
    const x = { paga: { tipo: 'giornaliera', importo: '80', divisore: 8 } };
    // gli altri 17 giorni lavorativi di marzo valgono 17 × 80 = 1.360,00 con tutte e tre le scelte: la malattia è la differenza
    const [inps, si, no] = tre(x, malattia(giorniDa('2026-03-09', '2026-03-15')), '2026-03');
    expect(no).toBe(1360);
    expect(inps - no).toBe(80);
    // 24c.35 · D-229: anche «Sì» conta solo i giorni con orario (prima contava anche sabato e domenica: 560,00)
    expect(si - no).toBe(400);
  });
  test('24c.35 · D-229: a giornata «Sì» non paga la malattia nei giorni senza orario (festa, fuori dal contratto); con i turni non cambia', () => {
    const x = { paga: { tipo: 'giornaliera', importo: '80', divisore: 8 } };
    // giugno 2026: 21 giorni lavorativi (il 2 è festa). Malattia 2-5/6: la festa non vale una giornata, 3-5/6 sì
    const giu = malattia(giorniDa('2026-06-02', '2026-06-05'));
    expect(tre(x, giu, '2026-06')).toEqual([1480, 1680, 1440]);
    expect(C.calcolaMese(lavoro('inps', x), giu, '2026-06').malInps.tolto).toBe(200);
    // dopo la data «Al» non c'è orario: niente giornata con nessuna delle tre scelte
    expect(tre(Object.assign({ al: '2026-06-10' }, x), malattia(['2026-06-15']), '2026-06')).toEqual([560, 560, 560]);
    // con i turni ogni giorno di malattia segnato conta come prima: domenica 7/6 pagata con «Sì»
    const tu = [turno('2026-06-05', 'L'), turno('2026-06-07', 'M')];
    expect(tre(Object.assign({ modo: 'turni' }, x), tu, '2026-06')).toEqual([80, 160, 80]);
  });
  test('MAL-9: paga oraria 10 €, orario fisso 8 ore, 2-31/3 (22 giorni lavorativi): 853,30', () => {
    const x = { paga: { tipo: 'oraria', importo: '10' } };
    expect(tre(x, malattia(giorniDa('2026-03-02', '2026-03-31')), '2026-03')).toEqual([853.3, 1760, 0]);
  });
  test('R-MAL-2: oltre il 180° giorno l\'INPS non paga (malattia dal 1/1 al 31/7/2026, paga mensile)', () => {
    const T = malattia(giorniDa('2026-01-01', '2026-07-31'));
    // giugno: giorni 152-181, il 181° (30/6) a 0: 1.800 − (1.800 − 29 × 39,996) = 1.159,88
    expect(lordo(lavoro('inps'), T, '2026-06')).toBe(1159.88);
    expect(lordo(lavoro('inps'), T, '2026-07')).toBe(0); // giorni 182-212: niente, come «No»
    expect(lordo(lavoro(false), T, '2026-07')).toBe(0);
  });
  test('MAL-10 e MAL-11: lavoro senza assPagate, con malattia:true e con malattia:false: cifre di prima', () => {
    const T = malattia(giorniDa('2026-03-02', '2026-03-06'));
    expect(lordo(lavoro(undefined), T, '2026-03')).toBe(1800);
    expect(lordo(lavoro(true), T, '2026-03')).toBe(1800);
    expect(lordo(lavoro(false), T, '2026-03')).toBe(1371.43);
  });
  test('MAL-12: un telefono con il codice di prima legge «inps» come «Sì»', () => {
    // assenzaPagata (anche nella 24c.33) controlla solo === false: il valore nuovo vale «pagata»
    expect(C.assenzaPagata(lavoro('inps'), 'malattia')).toBe(true);
  });
  test('MAL-13: «Solo la parte INPS» in un mese senza malattia: stessa stima di «Sì»', () => {
    const T = [turno('2026-03-10', 'L', { ore: '2' })];
    expect(lordo(lavoro('inps'), T, '2026-03')).toBe(lordo(lavoro(true), T, '2026-03'));
    expect(lordo(lavoro('inps'), [], '2026-03')).toBe(1800);
  });
  test('riga della pagina: giorni segnati, malattie del mese e quanto toglie la stima', () => {
    const M = C.calcolaMese(lavoro('inps'), malattia(['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06', '2026-03-23', '2026-03-24']), '2026-03');
    expect(M.malInps).toMatchObject({ giorni: 7, episodi: 2 });
    expect(M.lordo).toBe(+(1800 - M.malInps.tolto).toFixed(2));
    expect(C.calcolaMese(lavoro(true), malattia(['2026-03-02']), '2026-03').malInps).toBeNull();
  });
  test('un giorno di lavoro o un\'altra assenza spezzano la malattia: due carenze', () => {
    const T = [...malattia(['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05']), turno('2026-03-06', 'L'), ...malattia(['2026-03-09', '2026-03-10', '2026-03-11', '2026-03-12'])];
    // lavoro a turni: il 6/3 c'è un turno di lavoro, quindi due episodi; giorno 4 di ognuno al 50%
    const x = { modo: 'turni', settimana: {}, paga: { tipo: 'oraria', importo: '10' } };
    T.forEach(t => { if (t.tipo === 'M') t.ore = '6'; });
    expect(lordo(lavoro('inps', x), T, '2026-03')).toBe(60 + 30 + 30);
  });
});
