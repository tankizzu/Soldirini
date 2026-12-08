// 24c.36 · TFR stimato nel mese dopo «Al» (D-222 parte 4, D-227 n. 12-15): casi F1…F12 di consegne/04-regole-tfr-fine-contratto.md,
// TF1 di report/04-fisco-tornata81-… §1.3, requisiti T1-T3 di report/03-sicurezza-tornata80-… §2, rifatti sul file dell'app
// soldirini/stipcalc.js (stimaStipendio, tfrFine). Solo numeri inventati (D-089).
// SOLDIRINI_SITO: per la controprova sul codice di prima (una cartella con un'altra copia del sito).
const path = require('path');
const { test, expect } = require('./helpers/prova');
globalThis.window = globalThis;
const SITO = process.env.SOLDIRINI_SITO || path.join(__dirname, '..', 'soldirini');
require(path.join(SITO, 'numeri.js'));
require(path.join(SITO, 'stipcalc.js'));
require(path.join(SITO, 'pencalc.js'));
const C = globalThis.StipCalc;
const OGGI = '2026-12-03';

const giorniDa = (da, a) => { const out = []; for (let d = new Date(da + 'T12:00:00Z'); d.toISOString().slice(0, 10) <= a; d.setUTCDate(d.getUTCDate() + 1)) out.push(d.toISOString().slice(0, 10)); return out; };
const ore8 = () => ({ da: '09:00', a: '17:00', pausa: '' });
const SETT5 = { 1: ore8(), 2: ore8(), 3: ore8(), 4: ore8(), 5: ore8() };
const TIPI = [{ id: 'M', nome: 'Malattia', cat: 'malattia', pausa: '', ore: '' }];
// un contratto a termine a orario fisso, paga mensile, con la sola tredicesima
const lavoro = (x = {}) => Object.assign({ id: 'L1', nome: 'Lavoro di prova', modo: 'fisso', settimana: SETT5, paga: { tipo: 'mensile', importo: '1500', divisore: 168 },
  magg: {}, nott: {}, tipi: TIPI, oreMese: '', dal: '2026-01-01', al: '2026-12-31', tratt: '', mens: { c: 'altro', t13: 'si', t14: 'no' } }, x);
const stima = (lv, ym, o = {}) => C.stimaStipendio(lv, ym, Object.assign({ turni: [], buste: [], oggi: OGGI }, o));
const tfr = (lv, o = {}) => C.tfrFine(lv, Object.assign({ turni: [], buste: [], oggi: OGGI }, o));
const busta = (mese, lordo, x = {}) => Object.assign({ lid: 'L1', mese, lordo: String(lordo), netto: String(Math.round(lordo * 78) / 100) }, x);
const conti = (base, mesi, y = 2026) => C.SP.tfrTassa(C.SP.tfrDiBase(base), mesi, y);
const quattro = T => [T.lordo, T.rif, T.imposta, T.netto];

test.describe('24c.36 · conti di R-TFR-F (04 §1.3-1.5): libro dei casi', () => {
  test('F1-F5, F9, F10: TFR lordo, riferimento, imposta e netto al centesimo', () => {
    expect(quattro(conti(19500, 12))).toEqual([1346.94, 16163.28, 309.8, 1037.14]); // F1
    expect(quattro(conti(8666.67, 4))).toEqual([598.65, 21551.4, 137.69, 460.96]); // F2
    expect(quattro(conti(9000, 5))).toEqual([621.67, 17904.1, 142.98, 478.69]); // F3a
    expect(quattro(conti(8400, 4))).toEqual([580.22, 20887.92, 133.45, 446.77]); // F3b
    expect(quattro(conti(104000, 24))).toEqual([7183.7, 43102.2, 1903.95, 5279.75]); // F4: secondo scaglione
    expect(quattro(C.SP.tfrTassa(2400 + C.SP.tfrDiBase(4800), 24, 2026))).toEqual([2731.56, 16389.36, 628.26, 2103.3]); // F5
    expect(quattro(conti(23400, 12))).toEqual([1616.33, 19395.96, 371.76, 1244.57]); // F9
    expect(quattro(conti(22609.98, 12)).slice(0, 1).concat(conti(22609.98, 12).imposta)).toEqual([1561.76, 359.2]); // F9b (controprova)
    expect(quattro(conti(11180, 12))).toEqual([772.25, 9267, 177.62, 594.63]); // F10
  });
  test('mesi per la tassa: il primo e l\'ultimo contano con almeno 15 giorni (F3a 5, F3b 4); minimo 1', () => {
    expect(C.SP.mesiTfr('2026-03-10', '2026-07-20')).toBe(5);
    expect(C.SP.mesiTfr('2026-03-20', '2026-07-20')).toBe(4);
    expect(C.SP.mesiTfr('2026-05-05', '2026-05-10')).toBe(1);
    expect(C.SP.mesiTfr('2026-01-01', '2026-12-31')).toBe(12);
  });
});

test.describe('24c.36 · stima nel mese dopo «Al» (04 §1.1-1.2, D-227 n. 14)', () => {
  test('F1: contratto 2026 da 1.500 € × 13 → gennaio 2027 TFR 1.037,14, solo il TFR; febbraio niente', () => {
    const s = stima(lavoro(), '2027-01');
    expect(s).toMatchObject({ ym: '2027-01', base: 'tfr', lordo: 0, netto: 0, totale: 1037.14, mensilita: [], tfr: null, conguaglio: null, aff: { fonte: 'tfr', senzaBuste: false } });
    expect(s.tfrFine).toMatchObject({ ym: '2027-01', al: '2026-12', base: 19500, mesi: 12, lordo: 1346.94, imposta: 309.8, netto: 1037.14, totale: 1037.14, dom: false, partenza: null, bustaSenza: null });
    expect(stima(lavoro(), '2027-02')).toBeNull();
  });
  test('«Al» a metà mese (12/10) → novembre; mese già passato: la stima resta', () => {
    expect(stima(lavoro({ al: '2026-10-12' }), '2026-11').ym).toBe('2026-11');
    expect(stima(lavoro({ al: '2026-03-31', dal: '2026-01-01' }), '2026-04').totale).toBeGreaterThan(0);
  });
  test('F4: due anni da 4.000 € × 13 (secondo scaglione) → 5.279,75; 24c.50 · M5: più la rivalutazione 2026 netta (156,06) = 5.435,81', () => {
    const T = tfr(lavoro({ dal: '2025-01-01', paga: { tipo: 'mensile', importo: '4000', divisore: 168 } }));
    expect(T).toMatchObject({ base: 104000, mesi: 24, lordo: 7183.7, imposta: 1903.95, netto: 5435.81 });
    // fondo al 31/12/2025 3.591,85 × 5,234938% (ottobre 2026, dicembre non ancora uscito: stima) = 188,03; imposta 17% 31,97
    expect(T.riv).toEqual({ righe: [{ y: 2026, r: 188.03, t: 31.97, stima: true }], lorda: 188.03, imposta: 31.97, netta: 156.06, stima: true });
  });
  test('F5: si parte dal «TOTALE T.F.R.» della busta di settembre (2.400) e si aggiungono ottobre-dicembre → 2.103,30', () => {
    const lv = lavoro({ dal: '2025-01-01', paga: { tipo: 'mensile', importo: '1600', divisore: 168 }, mens: { c: 'altro', t13: 'no', t14: 'no' } });
    const T = tfr(lv, { buste: [busta('2026-08', 1600, { tfrTot: '2290.00' }), busta('2026-09', 1600, { tfrTot: '2400.00' })] });
    expect(T).toMatchObject({ base: 4800, lordo: 2731.56, imposta: 628.26, netto: 2103.3, partenza: { mese: '2026-09', tot: 2400, k: 3 } });
  });
  test('busta del mese di «Al» con «TOTALE T.F.R.»: k = 0, vale quello', () => {
    const T = tfr(lavoro(), { buste: [busta('2026-12', 1500, { tfrTot: '1346.94' })] });
    expect(T).toMatchObject({ lordo: 1346.94, netto: 1037.14, partenza: { mese: '2026-12', k: 0 } });
  });
  test('F9: un mese con 25 giorni di malattia «Solo INPS» conta con la paga piena (23.400 €, non 22.609,98)', () => {
    const lv = lavoro({ paga: { tipo: 'mensile', importo: '1800', divisore: 168 }, assPagate: { ferie: true, permessi: true, malattia: 'inps', chiuso: false } });
    const turni = giorniDa('2026-03-02', '2026-03-26').map((d, i) => ({ id: 'm' + i, lid: 'L1', data: d, tipo: 'M' }));
    expect(C.calcolaMese(lv, turni, '2026-03').lordo).toBe(1009.98);
    expect(tfr(lv, { turni })).toMatchObject({ base: 23400, lordo: 1616.33, imposta: 371.76, netto: 1244.57 });
  });
  test('F10: colf 860 € al mese con la tredicesima → il TFR prima delle tasse, 772,25 (D-227 n. 13)', () => {
    const lv = lavoro({ tipoRapporto: 'dom', paga: { tipo: 'mensile', importo: '860', divisore: 168 } });
    const s = stima(lv, '2027-01');
    expect(s.totale).toBe(772.25); expect(s.tfrFine).toMatchObject({ dom: true, lordo: 772.25, netto: 594.63, totale: 772.25 });
  });
  test('Apprendista: come Dipendente', () => {
    expect(stima(lavoro({ tipoRapporto: 'appr' }), '2027-01').totale).toBe(1037.14);
  });
});

test.describe('24c.36 · quando NON c\'è la stima (F6-F8, F12, TF1)', () => {
  test('F6 «Ogni mese in busta», TF1 «Al fondo pensione», F7 senza «Al», F12 Collaborazione (e Stagista, Sportivo dilettante)', () => {
    expect(stima(lavoro({ tfrPaga: 'mese' }), '2027-01')).toBeNull();
    expect(stima(lavoro({ tfrPaga: 'fondo' }), '2027-01')).toBeNull();
    expect(tfr(lavoro({ al: '' }))).toBeNull();
    for (const t of ['cococo', 'stag', 'sport']) expect(stima(lavoro({ tipoRapporto: t }), '2027-01')).toBeNull();
    // un valore sconosciuto del menu vale «Alla fine del contratto» (03 t71 R1)
    expect(stima(lavoro({ tfrPaga: 'boh' }), '2027-01').totale).toBe(1037.14);
  });
  test('F8: vince la busta con il TFR di fine rapporto (sì letto, o competenza TFR più del doppio della quota di un mese), nel mese di «Al» o in quello dopo', () => {
    expect(stima(lavoro(), '2027-01', { buste: [busta('2027-01', 1400, { tfrFine: 1 })] })).toBeNull();
    expect(stima(lavoro(), '2027-01', { buste: [busta('2026-12', 3000, { tfrFine: 1 })] })).toBeNull();
    expect(stima(lavoro(), '2027-01', { buste: [busta('2026-12', 2900, { tfrMese: '1400' })] })).toBeNull(); // 1.400 > 2 × 2.900 ÷ 13,5
    // una quota normale del mese non è il TFR di fine rapporto: la stima resta
    expect(stima(lavoro(), '2027-01', { buste: [busta('2026-12', 1500, { tfrMese: '111.11' })] }).totale).toBeGreaterThan(0);
    // il sì di una busta di un altro mese non conta
    expect(stima(lavoro(), '2027-01', { buste: [busta('2026-10', 1500, { tfrFine: 1 })] }).totale).toBe(1037.14);
  });
  test('busta del mese dopo «Al» senza il TFR: la stima resta e lo dice (T13)', () => {
    const s = stima(lavoro(), '2027-01', { buste: [busta('2027-01', 200)] });
    expect(s.tfrFine).toMatchObject({ netto: 1037.14, bustaSenza: '2027-01' });
  });
});

test.describe('24c.36 · busta vera di fine contratto: «TOTALE T.F.R.» vuoto (compito 24c.36 punto B)', () => {
  test('ultima busta con il riquadro vuoto e nessuna voce TFR: si calcola dai lordi dei mesi, come senza buste', () => {
    // dicembre: la busta comprende la tredicesima (3.000 €), come quella vera dell'ultimo mese
    const vuota = busta('2026-12', 3000, { tfrTot: '', tfrMese: '' });
    const T = tfr(lavoro(), { buste: [busta('2026-10', 1500, { tfrTot: '' }), busta('2026-11', 1500, { tfrTot: '' }), vuota] });
    expect(T).toMatchObject({ base: 19500, netto: 1037.14, partenza: null });
    expect(stima(lavoro(), '2027-01', { buste: [vuota] }).totale).toBe(1037.14);
  });
});

test.describe('24c.36 · dati rovinati da Drive (03 t80 T3)', () => {
  test('«Dal» o «Al» non validi, «Dal» dopo «Al», più di 600 mesi, paga zero: nessuna stima, mai NaN', () => {
    for (const x of [{ dal: 'xx' }, { dal: '' }, { al: '2026-13-01' }, { dal: '2027-01-01' }, { dal: '1000-01-01' }, { paga: { tipo: 'mensile', importo: '0', divisore: 168 } }, { paga: { tipo: 'mensile', importo: 'abc', divisore: 168 } }])
      expect(tfr(lavoro(x))).toBeNull();
    expect(tfr(lavoro({ dal: '1977-01-01' }))).not.toBeNull(); // 600 mesi esatti: sì
    expect(tfr(lavoro({ dal: '1976-12-01' }))).toBeNull(); // 601
    const t0 = Date.now(); tfr(lavoro({ dal: '0001-01-01' })); expect(Date.now() - t0).toBeLessThan(200);
  });
  test('«TOTALE T.F.R.» strano (testo, negativo, Infinity) non vale: si fa il conto senza', () => {
    for (const v of ['abc', '-5', 'Infinity', '', null, {}]) expect(tfr(lavoro(), { buste: [busta('2026-09', 1500, { tfrTot: v })] })).toMatchObject({ netto: 1037.14, partenza: null });
  });
  test('buste rovinate nell\'elenco (null, numeri, mese strano) non fanno errori', () => {
    expect(tfr(lavoro(), { buste: [null, 5, 'x', { mese: 'boh', tfrFine: 1 }, { deleted: true, mese: '2027-01', tfrFine: 1 }] }).netto).toBe(1037.14);
  });
});

test.describe('24c.36 · controprova: i mesi fino ad «Al» non cambiano (D-117)', () => {
  test('«Alla fine del contratto», «Ogni mese in busta», «Al fondo pensione» e senza «Al»: stesse cifre di prima dal mese di «Al» in giù', () => {
    for (const ym of ['2026-01', '2026-06', '2026-12']) {
      const fine = stima(lavoro(), ym), fondo = stima(lavoro({ tfrPaga: 'fondo' }), ym);
      expect(fondo).toEqual(fine);
      expect(stima(lavoro({ tfrPaga: 'mese' }), ym).netto).toBe(fine.netto);
    }
    for (const ym of ['2026-06', '2026-11']) expect(stima(lavoro({ al: '' }), ym)).toEqual(stima(lavoro(), ym));
  });
});
