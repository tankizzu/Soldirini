// Voce 6 · affitto incassato, IMU e tasse sull'affitto: conti puri di casacalc.js (dati inventati, D-089).
// Casi e numeri: report/06-piano-imu-affitto-2026-12-22.md; regole: consegne/04-conferme-voce6-imu-affitto.md.
const { test, expect } = require('./helpers/prova');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { SITO } = require('./helpers/google-finto');

const leggi = f => fs.readFileSync(path.join(SITO, f), 'utf8');
// senza Date.now né document: se casacalc.js li usasse, qui si vedrebbe
function carica() {
  const w = { console }; w.window = w; const c = vm.createContext(w);
  for (const f of ['numeri.js', 'pencalc.js']) vm.runInContext(leggi(f), c);
  vm.runInContext(leggi('stipcalc.js'), c); vm.runInContext(leggi('entratecalc.js'), c); vm.runInContext("Date.now=()=>{throw new Error('orologio')}", c); vm.runInContext(leggi('casacalc.js'), c); return w;
}
const W = carica(), K = W.CasaCalc, J = x => JSON.parse(JSON.stringify(x));
const casa = (aff, altro) => Object.assign({ id: 'c1', nome: 'Casa finta', created: 1, affitto: Object.assign({ on: true, canoni: [{ dal: '2026-06', importo: 600 }], giorno: 5, dal: '2026-06', al: '', contratto: 'libero', tassa: 'cedolare', morosoDal: '' }, aff) }, altro);
const stima = R => q => W.StipCalc.stima730({ y: 2026, lavori: R ? [{ id: 'a', tipo: 'dip', R, dal: null, al: null }] : [], pensione: null, progetti: { R: 0, rit: 0 }, add: { reg: '1,73', com: '0,8' }, affitto: q });
const conto = (R, aff, pagati) => K.tasse({ CA: { c1: casa(aff) }, y: 2026, stima: stima(R), pagati });
const anno600 = { canoni: [{ dal: '2026-01', importo: 600 }], dal: '2026-01' };

test.describe('voce 6: tasse sull’affitto', () => {
  test('i cinque casi del piano, al centesimo', () => {
    const v = T => [T.canoni, T.imposta, T.irpef, T.add, T.tot];
    expect(v(conto(24000))).toEqual([4200, 882, 318.42, 0, 1200.42]);
    expect(v(conto(24000, { tassa: 'irpef' }))).toEqual([4200, 0, 1217.91, 100.95, 1318.86]);
    expect(v(conto(24000, { contratto: 'concordato' }))).toEqual([4200, 420, 318.42, 0, 738.42]);
    expect(v(conto(30000, anno600))).toEqual([7200, 1512, 1339.95, 0, 2851.95]);
    expect(v(conto(0, anno600))).toEqual([7200, 1512, 0, 0, 1512]);
  });
  test('IRPEF: conta il 95% del canone, il 66,5% se concordato', () => {
    expect(conto(24000, { tassa: 'irpef' }).fab).toBe(3990);
    expect(conto(24000, { tassa: 'irpef', contratto: 'concordato' }).fab).toBe(2793);
  });
  test('acconti: soglie 51,65 e 257,52, cedolare e IRPEF separati, acconti già pagati tolti dal saldo', () => {
    expect(J(conto(24000).acconti)).toEqual({ ced: { primo: 352.8, secondo: 529.2 }, irpef: { primo: 127.37, secondo: 191.05 } });
    const di = canone => J(conto(0, { canoni: [{ dal: '2026-12', importo: canone }], dal: '2026-12' }).acconti.ced);
    expect(di(245.95)).toEqual({ primo: 0, secondo: 0 }); // 51,65
    expect(di(246)).toEqual({ primo: 0, secondo: 51.66 });
    expect(di(1226.29)).toEqual({ primo: 0, secondo: 257.52 });
    expect(di(1226.34)).toEqual({ primo: 103.01, secondo: 154.52 }); // 257,53
    expect(conto(24000, {}, 352.8).saldoCed).toBe(529.2);
    expect(conto(24000, {}, 1000).saldoCed).toBe(-118); // credito
  });
  test('regola di 04: la cedolare conta nei limiti di reddito, non nella capienza del trattamento integrativo', () => {
    const s = (R, aff) => { const x = W.StipCalc.stima730({ y: 2026, lavori: [{ id: 'a', tipo: 'dip', R, dal: null, al: null }], pensione: null, progetti: { R: 0, rit: 0 }, add: {}, affitto: aff ? { ced: 4200, fab: 0, imposta: 882 } : null }); return J([x.Rd, x.lorda, x.detrazioni.c1, x.ti, x.risultato]); };
    // 14.000 + 4.200: oltre 15.000 € l'integrativo si perde (1.200) e la detrazione scende da 1.955,00 a 1.910 + 1.190 × 0,7538 = 2.807,02; l'imposta lorda resta quella dello stipendio
    expect(s(14000)).toEqual([14000, 3220, 1955, { spetta: 1200, ricevuto: 1200 }, 0]); expect(s(14000, 1)).toEqual([18200, 3220, 2807.02, { spetta: 0, ricevuto: 1200 }, 1229.98]);
    // 8.000 + 4.200: l'imposta lorda (1.840) non supera 1.955 − 75, e i 4.200 della cedolare non la alzano: niente integrativo
    expect(s(8000, 1)).toEqual([12200, 1840, 1955, { spetta: 0, ricevuto: 0 }, 882]); expect(s(10000, 1)).toEqual([14200, 2300, 1955, { spetta: 1200, ricevuto: 1200 }, 882]);
  });
  test('compensi occasionali con l’assegno del coniuge: la detrazione guarda il reddito complessivo (04)', () => {
    // 3.000 + 37.000 = 40.000 €: 500 × 0,4545 = 227,25 per gli occasionali, 700 × 0,4545 = 318,15 con l'assegno: vale la più alta
    const x = W.StipCalc.stima730({ y: 2026, lavori: [], pensione: null, progetti: { R: 3000, rit: 600 }, assegno: { ric: 37000 }, add: {} }); expect([x.Rd, x.detrazioni.c5, x.detrazioni.c5b]).toEqual([40000, 0, 318.15]);
  });
  test('senza affitto da tassare non cambia niente', () => {
    for (const CA of [{}, null, { c1: casa({ on: false }) }, { c1: casa({}, { deleted: true }) }, { c1: casa({ dal: '2027-01' }) }]) expect(K.tasse({ CA, y: 2026, stima: stima(24000) })).toBeNull();
    for (const R of [0, 8000, 18000, 24000, 30000, 45000, 60000]) expect(J(stima(R)({ ced: 0, fab: 0 }))).toEqual(J(stima(R)(null)));
  });
  test('più case: la cedolare si somma per aliquota, l’IRPEF a parte', () => {
    const CA = { a: casa({}, { id: 'a' }), b: casa({ contratto: 'concordato' }, { id: 'b', created: 2 }), c: casa({ tassa: 'irpef' }, { id: 'c', created: 3 }) };
    const T = J(K.redditi(CA, 2026)); expect([T.canoni, T.ced, T.fab, T.imposta]).toEqual([12600, 8400, 3990, 1302]);
    expect(T.righe.map(r => [r.perc, r.imposta])).toEqual([[21, 882], [10, 420]]); expect(T.case.map(c => c.id)).toEqual(['a', 'b', 'c']);
  });
});

test.describe('voce 6: affitto mese per mese', () => {
  test('cambiare il canone non cambia i mesi passati', () => {
    const L = K.cambiaCanone([{ dal: '2026-06', importo: 600 }], '2026-10', '650,00'), c = casa({ canoni: L });
    expect(J(L)).toEqual([{ dal: '2026-06', importo: 600 }, { dal: '2026-10', importo: 650 }]);
    expect(['2026-05', '2026-06', '2026-09', '2026-10', '2027-03'].map(m => K.canoneDi(c, m))).toEqual([0, 600, 600, 650, 650]);
    expect(K.canoniAnno(c, 2026).tot).toBe(600 * 4 + 650 * 3);
    expect(J(K.cambiaCanone(L, '2026-10', 600))).toEqual([{ dal: '2026-06', importo: 600 }]);
    expect(J(K.cambiaCanone(L, 'storto', 700))).toEqual(J(L)); expect(J(K.cambiaCanone(L, '2026-11', ''))).toEqual(J(L));
  });
  test('fine del contratto e sfratto avviato: i mesi dopo non contano, quelli prima sì', () => {
    expect(J(K.canoniAnno(casa({ al: '2026-08' }), 2026))).toEqual({ mesi: 3, tot: 1800 });
    expect(J(K.canoniAnno(casa({ morosoDal: '2026-12' }), 2026))).toEqual({ mesi: 6, tot: 3600 });
    expect(J(K.canoniAnno(casa({ morosoDal: '2026-12' }), 2027))).toEqual({ mesi: 0, tot: 0 });
  });
  test('«È entrato»: conta nel mese della data; date future, storte o di case tolte non contano', () => {
    const CA = { c1: casa(), c2: casa({}, { id: 'c2', deleted: true }) };
    const E = { 'aff|c1|2026-06': { entrato: true, data: '2026-06-05', importo: 600 }, 'aff|c1|2026-07': { entrato: true, data: '2026-08-02', importo: 550 }, 'aff|c1|2026-08': { entrato: true, data: '2026-08-05', importo: null }, 'aff|c1|2026-11': { entrato: true, data: '2026-12-01', meseConto: '2026-11', importo: 600 },
      'aff|c1|2026-12': { entrato: true, data: '2026-12-30', importo: 600 }, 'aff|c1|2026-09': { entrato: true, data: '2026-02-30', importo: 600 }, 'aff|c1|2026-10': { entrato: false, data: '2026-10-05', importo: 600 },
      'aff|c2|2026-06': { entrato: true, data: '2026-06-05', importo: 600 }, 'lav|c1|2026-06': { entrato: true, data: '2026-06-27', importo: 1480 } };
    expect(J(K.incassi({ CA, E, oggi: '2026-12-22' }))).toEqual({ '2026-06': 600, '2026-08': 1150, '2026-11': 600 });
    const r = m => J(K.affittiMese({ CA, E, oggi: '2026-12-22' }, m));
    expect(r('2026-05')).toEqual([]); expect(r('2026-06')).toMatchObject([{ key: 'aff|c1|2026-06', atteso: '2026-06-05', importo: 600, ent: { data: '2026-06-05' } }]); expect(r('2026-12')).toMatchObject([{ ent: null, canone: 600, importo: 0 }]);
  });
  test('giorno 31 nei mesi corti', () => { expect(K.giornoAff(casa({ giorno: 31 }), '2027-02')).toBe('2027-02-28'); expect(K.giornoAff(casa({ giorno: '' }), '2027-02')).toBe('2027-02-01'); });
  test('dati rovinati dal Drive: niente errori e niente numeri strani', () => {
    for (const c of [null, 5, 'x', [], { affitto: 3, imu: 'no' }, { affitto: { on: true, canoni: 'x' } }, { affitto: { on: true, dal: '2026-13', canoni: [null, { dal: 'x', importo: 1 }, { dal: '2026-01', importo: -5 }, { dal: '2026-01', importo: 'NaN' }] } }, { imu: { on: true, anni: { 2026: { giu: 7, dic: { importo: 'boh', pagata: true, data: 'ieri' } }, x: 1 } } }]) {
      const CA = { c1: c }; expect(J(K.incassi({ CA, E: { 'aff|c1|2026-06': 4 }, oggi: '2026-12-22' }))).toEqual({}); expect(J(K.affittiMese({ CA, E: null, oggi: '2026-12-22' }, '2026-06'))).toEqual([]);
      expect(K.redditi(CA, 2026).canoni).toBe(0); expect(K.imuMese(CA, '2026-12').tot).toBe(0); K.scadenze(CA, 2026);
    }
  });
});

test.describe('voce 6: IMU', () => {
  const conImu = anni => ({ c1: { id: 'c1', nome: 'Casa finta', created: 1, imu: { on: true, anni } } });
  test('date: 16 giugno e 16 dicembre, il lunedì se cadono di sabato o domenica', () => {
    expect(J([2026, 2027, 2028, 2029, 2030].map(y => K.dateImu(y)))).toEqual([['2026-06-16', '2026-12-16'], ['2027-06-16', '2027-12-16'], ['2028-06-16', '2028-12-18'], ['2029-06-18', '2029-12-17'], ['2030-06-17', '2030-12-16']]);
  });
  test('conta nel mese in cui la paghi, altrimenti in quello della scadenza', () => {
    const CA = conImu({ 2026: { giu: { importo: 210, pagata: true, data: '2026-07-02' }, dic: { importo: '215,50' } } });
    expect(['2026-06', '2026-07', '2026-12'].map(m => K.imuMese(CA, m).tot)).toEqual([0, 210, 215.5]);
    expect(K.imuMese(conImu({ 2026: { dic: { importo: 100, pagata: true, data: '2027-01-10' } } }), '2027-01').tot).toBe(100);
  });
  test('righe per il calendario delle scadenze e «Pagata» con annullo', () => {
    const CA = conImu({ 2027: { giu: { importo: 210 } } });
    expect(J(K.scadenze(CA, 2027))).toEqual([{ k: 'imu|c1|2027-1', data: '2027-06-16', titolo: 'IMU, acconto', importo: 210, pagata: false, tipo: 'imu', casa: 'Casa finta' }, { k: 'imu|c1|2027-2', data: '2027-12-16', titolo: 'IMU, saldo', importo: null, pagata: false, tipo: 'imu', casa: 'Casa finta' }]);
    expect(K.scadenze(CA, 2027, y => [`${y}-06-17`, `${y}-12-17`])[0].data).toBe('2027-06-17');
    const prima = JSON.stringify(CA), c = K.segnaImu(CA, 'imu|c1|2027-1', '2027-06-10', 99);
    expect(JSON.stringify(CA)).toBe(prima); expect(J(c.imu.anni[2027].giu)).toEqual({ importo: 210, pagata: true, data: '2027-06-10' }); expect(c.updatedAt).toBe(99); expect(K.scadenze({ c1: c }, 2027)[0].pagata).toBe(true);
    expect(J(K.segnaImu({ c1: c }, 'imu|c1|2027-1', null, 100).imu.anni[2027].giu)).toEqual({ importo: 210, pagata: false });
    for (const [k, d] of [['imu|no|2027-1', '2027-06-10'], ['imu|c1|2027-3', '2027-06-10'], ['imu|c1|2027-1', '2027-06-31'], ['x', null]]) expect(K.segnaImu(CA, k, d, 1)).toBeNull();
  });
});
