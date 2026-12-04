// 24c.38 · parte B: «Cassa integrazione» (R-CIG di consegne/04-regole-cassa-integrazione.md, casi CI1-CI8) e ricaduta dell'infortunio
// (decisione M, 04 t82 §2 a). Conti sul file dell'app soldirini/stipcalc.js. Solo numeri inventati (D-089). Calendario reale del 2026.
// SOLDIRINI_SITO: per la controprova sul codice di prima.
const path = require('path');
const { test, expect } = require('./helpers/prova');
globalThis.window = globalThis;
const SITO = process.env.SOLDIRINI_SITO || path.join(__dirname, '..', 'soldirini');
require(path.join(SITO, 'numeri.js'));
require(path.join(SITO, 'stipcalc.js'));
require(path.join(SITO, 'pencalc.js'));
const C = globalThis.StipCalc;

const S8 = {}; for (const d of [1, 2, 3, 4, 5]) S8[d] = { da: '09:00', a: '17:00', pausa: '' };
const lavoro = (x = {}) => Object.assign({ id: 'L1', nome: 'Lavoro di prova', modo: 'fisso', settimana: S8, paga: { tipo: 'mensile', importo: '1800', divisore: 168 },
  magg: {}, nott: {}, tipi: [{ id: 'M', nome: 'Malattia', cat: 'malattia', pausa: '', ore: '' }], oreMese: '', dal: '2026-01-01', al: '2026-12-31', tratt: '',
  mens: { c: 'altro', t13: 'si', t14: 'no' }, assPagate: { ferie: true, permessi: true, malattia: 'inps', chiuso: false } }, x);
let n = 0;
const segna = (tipo, giorni, x = {}) => giorni.map(d => Object.assign({ id: 't' + (n++), lid: 'L1', data: d, tipo }, x));
const giorni = (a, b, m = '03') => { const o = []; for (let d = a; d <= b; d++) o.push(`2026-${m}-${String(d).padStart(2, '0')}`); return o; };
const lav5 = (da, m = '03') => { const o = []; for (let d = da; o.length < 5; d++) { const iso = `2026-${m}-${String(d).padStart(2, '0')}`; const g = new Date(iso + 'T12:00:00Z').getUTCDay(); if (g > 0 && g < 6) o.push(iso); } return o; };
const due = x => [x.lordo, x.netto];
const SENZA13 = { mens: null };

test.describe('24c.38 · R-CIG, libro dei casi di 04 (cassaMese)', () => {
  test('CI1 tutto il mese (168 ore): 1.423,69 lordi, 1.340,56 netti (valore della circolare)', () => {
    expect(due(C.cassaMese(lavoro(), 168, 2026))).toEqual([1423.69, 1340.56]);
  });
  test('CI2 metà mese (84 ore): 711,85 e 670,28', () => {
    expect(due(C.cassaMese(lavoro(), 84, 2026))).toEqual([711.85, 670.28]);
  });
  test('CI3 paga oraria 9 €, senza 13ª, 100 ore, 40 ore a settimana: 720,00 e 677,95; CI3b con la 13ª: 780,00 e 734,45', () => {
    const x = { modo: 'turni', settimana: {}, paga: { tipo: 'oraria', importo: '9' } };
    expect(due(C.cassaMese(lavoro(Object.assign({}, x, SENZA13)), 100, 2026))).toEqual([720, 677.95]);
    expect(due(C.cassaMese(lavoro(x), 100, 2026))).toEqual([780, 734.45]);
    expect(C.oreContratto(lavoro(x))).toBeCloseTo(173.333, 2);
  });
  test('CI4 a giornata 80 € (8 ore), 5 giornate in cassa: 320,00 e 301,31', () => {
    expect(due(C.cassaMese(lavoro({ modo: 'turni', settimana: {}, paga: { tipo: 'giornaliera', importo: '80', divisore: 8 }, mens: null }), 40, 2026))).toEqual([320, 301.31]);
  });
  test('CI5 part-time 20 ore, 900 € (divisore 86,67), tutto il mese: 720,00 e 677,95; CI5b con la 13ª: 780,00 e 734,45', () => {
    const x = { paga: { tipo: 'mensile', importo: '900', divisore: '86.67' } };
    expect(due(C.cassaMese(lavoro(Object.assign({}, x, SENZA13)), 86.67, 2026))).toEqual([720, 677.95]);
    expect(due(C.cassaMese(lavoro(x), 86.67, 2026))).toEqual([780, 734.45]);
  });
  test('a orario fisso con 20 ore a settimana e paga oraria: ore del contratto 86,67', () => {
    const S4 = {}; for (const d of [1, 2, 3, 4, 5]) S4[d] = { da: '09:00', a: '13:00', pausa: '' };
    expect(C.oreContratto(lavoro({ settimana: S4, paga: { tipo: 'oraria', importo: '10' } }))).toBeCloseTo(86.667, 2);
  });
});

test.describe('24c.38 · cassa integrazione nel mese (calcolaMese, stimaStipendio)', () => {
  test('CI1 nel calendario: tutto aprile in cassa (22 giorni da 8 ore) vale le 168 ore del contratto: datore 0, cassa 1.340,56', () => {
    const M = C.calcolaMese(lavoro(), segna('cassa', giorni(1, 30, '04')), '2026-04');
    expect([M.lordo, M.T.cassa, M.cassa.ore, M.cassa.lordo, M.cassa.netto, M.cassa.tolto, M.cassa.alMax]).toEqual([0, 176, 168, 1423.69, 1340.56, 459.44, true]);
  });
  test('CI2: 84 ore lavorate e 84 in cassa: 900,00 dal datore + 670,28', () => {
    // 10,5 giorni da 8 ore: 10 giorni interi e mezza giornata scritta a mano
    const T = [...segna('cassa', giorni(16, 30, '03').filter(d => { const g = new Date(d + 'T12:00:00Z').getUTCDay(); return g > 0 && g < 6; }).slice(0, 10)), ...segna('cassa', ['2026-03-31'], { ore: '4' })];
    const M = C.calcolaMese(lavoro(), T, '2026-03');
    expect([M.T.cassa, M.lordo, M.cassa.netto]).toEqual([84, 900, 670.28]);
  });
  test('CI4 nel calendario: a giornata, 5 giornate in cassa: 0 dal datore, 301,31', () => {
    const M = C.calcolaMese(lavoro({ modo: 'turni', settimana: {}, paga: { tipo: 'giornaliera', importo: '80', divisore: 8 }, mens: null, oreGiorno: '8' }), segna('cassa', lav5(16)), '2026-03');
    expect([M.lordo, M.T.cassa, M.cassa.netto]).toEqual([0, 40, 301.31]);
  });
  test('a giornata, giornata lavorata in parte: 4 ore in cassa tolgono 4 ore dalla giornata', () => {
    const x = { modo: 'turni', settimana: {}, paga: { tipo: 'giornaliera', importo: '80', divisore: 8 }, mens: null, tipi: [{ id: 'L', nome: 'Turno', cat: 'lavoro', da: '08:00', a: '12:00', pausa: '', ore: '' }] };
    const M = C.calcolaMese(lavoro(x), [...segna('L', ['2026-03-16']), ...segna('cassa', ['2026-03-16'], { ore: '4' })], '2026-03');
    expect([M.lordo, M.T.cassa, M.cassa.lordo]).toEqual([40, 4, 32]);
  });
  test('CI6: 10 giorni di malattia «Solo INPS» e 40 ore in cassa: lavoro 981,43; cassa 338,97 lordi', () => {
    const T = [...segna('M', giorni(2, 11)), ...segna('cassa', lav5(16))];
    const M = C.calcolaMese(lavoro(), T, '2026-03');
    expect([M.lordo, M.malInps.tolto, M.cassa.lordo]).toEqual([981.43, 390, 338.97]);
    // netto della cassa: con la regola di 04 §1.3 (al massimale, 1.340,56 × 40 ÷ 168) esce 319,18; la tabella di 04 dice 319,17
    // (338,97 × 0,9416). Differenza di 1 centesimo segnalata nel report, non cambio io il numero di 04
    expect(M.cassa.netto).toBe(319.18);
  });
  test('stima del mese: la cassa netta va nel netto e nell’imponibile, senza contributi del 9,19%', () => {
    const T = segna('cassa', lav5(16));
    const s = C.stimaStipendio(lavoro(), '2026-03', { turni: T, buste: [], oggi: '2026-12-04' });
    expect(s.cassa).toBe(319.18);
    expect(s.contributi).toBe(Math.round(s.lordo * 0.0919 * 100) / 100);
    expect(s.imponibile).toBe(Math.round((s.lordo - s.contributi + 319.18) * 100) / 100);
    expect(s.netto).toBe(Math.round((s.lordo + 319.18 - s.contributi - s.irpef + s.cuneo + s.ti - s.resto) * 100) / 100);
    // con la percentuale delle trattenute scritta a mano (D-208) la cassa netta si somma a parte
    const p = C.stimaStipendio(lavoro({ tratt: '20' }), '2026-03', { turni: T, buste: [], oggi: '2026-12-04' });
    expect(p.netto).toBe(Math.round((s.lordo * 0.8 + 319.18) * 100) / 100);
  });
  test('13ª ridotta delle ore in cassa: 40 ore a marzo → − 1.800 ÷ 12 × 40 ÷ 168 = 35,71', () => {
    const s = C.stimaStipendio(lavoro(), '2026-12', { turni: segna('cassa', lav5(16)), buste: [], oggi: '2026-12-04' });
    expect(s.mensilita.map(x => [x.tipo, x.lordo, x.menoCassa])).toEqual([['13', 1764.29, 35.71]]);
  });
  test('TFR di fine contratto: le ore in cassa contano a paga piena (base uguale a quella senza cassa, 13ª compresa)', () => {
    const base = T => C.tfrFine(lavoro(), { turni: T, buste: [], oggi: '2026-12-04' }).base;
    expect(base(segna('cassa', lav5(16)))).toBe(base([]));
  });
  test('per tipo di rapporto: solo Dipendente e Apprendista; per gli altri le ore già salvate valgono come non pagate (02 t82 B6)', () => {
    expect(['dip', 'appr', 'dom', 'cococo', 'stag', 'sport'].map(t => !!C.cassaDi(lavoro({ tipoRapporto: t })))).toEqual([true, true, false, false, false, false]);
    const M = C.calcolaMese(lavoro({ tipoRapporto: 'dom' }), segna('cassa', lav5(16)), '2026-03');
    expect([M.cassa, M.T.nonretr]).toEqual([null, 40]);
  });
  test('CI8 controprova: senza ore in cassa le cifre sono quelle di prima, «Lavoro chiuso» non cambia', () => {
    const M = C.calcolaMese(lavoro(), [], '2026-03');
    expect([M.lordo, M.cassa, M.T.cassa]).toEqual([1800, null, 0]);
    const K = C.calcolaMese(lavoro(), segna('chiuso', lav5(16)), '2026-03');
    expect([K.cassa, K.T.chiuso]).toEqual([null, 5]);
  });
  // IRPEF dell'anno (richiesta di 00 sulla 24c.38): la cassa (lordo − 5,84%) entra nel reddito dell'anno e nel conguaglio come nei mesi.
  // Busta di settembre con P1/P4/P6/P7 uguali alla somma delle stime gennaio-settembre: il conguaglio di dicembre deve tornare 0
  const conBusta = (T, mb = '2026-09') => {
    const st = (ym, b = []) => C.stimaStipendio(lavoro(), ym, { turni: T, buste: b, oggi: '2026-12-04' });
    let p1 = 0, p4 = 0, p6 = 0, p7 = 0, somma = 0;
    for (let m = 1; m <= 12; m++) { const ym = `2026-${String(m).padStart(2, '0')}`; const s = st(ym); const imp = s.imponibile + s.mensilita.reduce((a, z) => a + z.imponibile, 0); somma += imp;
      if (ym <= mb) { p1 += imp; p4 += s.irpef + s.mensilita.reduce((a, z) => a + z.irpef, 0); p6 += s.cuneo; p7 += s.ti; } }
    const sb = st(mb); const r = x => (Math.round(x * 100) / 100).toFixed(2);
    const b = { id: 'L1|' + mb, lid: 'L1', mese: mb, lordo: r(sb.lordo), contribLav: r(sb.contributi), netto: r(sb.netto), p1: r(p1), p4: r(p4), p6: r(p6), p7: r(p7) };
    return { senza: st('2026-12'), con: st('2026-12', [b]), somma };
  };
  const ci2 = m => [...segna('cassa', lav5(2, m).concat(lav5(9, m)).slice(0, 10)), ...segna('cassa', [lav5(16, m)[0]], { ore: '4' })];
  test('IRPEF dell’anno: CI2 a marzo (84 ore) nel reddito dell’anno come nei mesi; conguaglio di dicembre 0 (nessun rimborso finto)', () => {
    const T = ci2('03'); const marzo = C.calcolaMese(lavoro(), T, '2026-03').cassa;
    expect([marzo.ore, marzo.lordo, marzo.netto]).toEqual([84, 711.85, 670.28]);
    const { senza, con, somma } = conBusta(T);
    expect(senza.reddito).toBeCloseTo(somma, 1);
    expect(con.conguaglio.stato).toBe('ok'); expect(con.conguaglio.R).toBeCloseTo(somma, 1);
    expect(con.conguaglio.valore).toBe(0);
  });
  test('IRPEF dell’anno: CI2 a ottobre, dopo la busta di settembre: i mesi stimati del conguaglio contano la cassa; conguaglio 0', () => {
    const T = ci2('10'); expect(C.calcolaMese(lavoro(), T, '2026-10').cassa.ore).toBe(84);
    const { con, somma } = conBusta(T);
    expect(con.conguaglio.stato).toBe('ok'); expect(con.conguaglio.R).toBeCloseTo(somma, 1);
    expect(con.conguaglio.valore).toBe(0);
  });
  test('valori annuali: anno senza valore → l’ultimo disponibile', () => {
    expect(C.cigAnno(2027)).toEqual(C.cigAnno(2026)); expect(C.cigAnno(2020)).toEqual(C.cigAnno(2026));
  });
});

test.describe('24c.38 · ricaduta dell’infortunio entro 30 giorni (decisione M)', () => {
  const inf = d => segna('infortunio', d);
  test('10 giorni, una settimana di lavoro, poi 4 giorni: il conto continua (96,00 invece di 72,00)', () => {
    const A = giorni(2, 11), B = giorni(23, 26);
    expect(C.calcolaMese(lavoro(), inf(A), '2026-03').assEnte.infortunio.tolto).toBe(216);
    expect(C.calcolaMese(lavoro(), inf([...A, ...B]), '2026-03').assEnte.infortunio.tolto).toBe(216 + 96);
  });
  test('oltre 30 giorni è un infortunio nuovo: il conto riparte (1° giorno al 100%)', () => {
    expect(C.calcolaMese(lavoro(), inf(['2026-01-05', '2026-01-06', ...giorni(23, 26)]), '2026-03').assEnte.infortunio.tolto).toBe(72);
  });
  test('la ricaduta porta oltre il 90° giorno: 75%', () => {
    // 2/1 - 1/4 (90 giorni di calendario): l'1/4 è il 90° giorno (60%, perde 24,00); lavoro dal 2 al 12/4,
    // ricaduta 13-17/4 entro 30 giorni: il conto continua, giorni 91-95 al 75% (perde 5 × 15,00 = 75,00)
    const A = []; for (let d = new Date('2026-01-02T12:00:00Z'); d.toISOString().slice(0, 10) <= '2026-04-01'; d.setUTCDate(d.getUTCDate() + 1)) A.push(d.toISOString().slice(0, 10));
    const M = C.calcolaMese(lavoro(), inf([...A, ...giorni(13, 17, '04')]), '2026-04');
    expect(M.assEnte.infortunio.tolto).toBe(24 + 75);
  });
});
