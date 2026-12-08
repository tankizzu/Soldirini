// 24c.35 · «Tipo di rapporto» (D-222 parte 2, D-227): i casi con i numeri di 04, rifatti sui file dell'app soldirini/stipcalc.js
// (stimaStipendio, calcolaMese) e pencalc.js. R-TR-A/D/C di consegne/04-regole-tipo-rapporto.md (t78); MA1-MA4 e AP1 (settore),
// CO1-CO2, ST1-ST2, SD1-SD3 di report/04-fisco-tornata81-verifiche-e-tipi-rapporto-2026-12-03.md. Solo numeri inventati (D-089).
// SOLDIRINI_SITO: per la controprova sul codice di prima (una cartella con un'altra copia del sito).
const path = require('path');
const { test, expect } = require('./helpers/prova');
globalThis.window = globalThis;
const SITO = process.env.SOLDIRINI_SITO || path.join(__dirname, '..', 'soldirini');
require(path.join(SITO, 'numeri.js'));
require(path.join(SITO, 'stipcalc.js'));
require(path.join(SITO, 'pencalc.js'));
const C = globalThis.StipCalc;
const OGGI = '2026-03-15';

const pad = n => String(n).padStart(2, '0');
const giorniDa = (da, a) => { const out = []; for (let d = new Date(da + 'T12:00:00Z'); d.toISOString().slice(0, 10) <= a; d.setUTCDate(d.getUTCDate() + 1)) out.push(d.toISOString().slice(0, 10)); return out; };
const TIPI = [{ id: 'L6', nome: 'Sei ore', cat: 'lavoro', ore: '6' }, { id: 'L2', nome: 'Due ore', cat: 'lavoro', ore: '2' }, { id: 'L10', nome: 'Dieci ore', cat: 'lavoro', ore: '10' },
  { id: 'M', nome: 'Malattia', cat: 'malattia', pausa: '', ore: '' }, { id: 'F', nome: 'Ferie', cat: 'ferie', pausa: '', ore: '' }];
const ore8 = d => ({ da: '09:00', a: '17:00', pausa: '' });
const SETT5 = { 1: ore8(), 2: ore8(), 3: ore8(), 4: ore8(), 5: ore8() };
const lavoro = (x = {}) => Object.assign({ id: 'L1', nome: 'Lavoro di prova', modo: 'turni', paga: { tipo: 'mensile', importo: '1400', divisore: 168 },
  magg: {}, nott: {}, tipi: TIPI, oreMese: '', dal: '', al: '', tratt: '' }, x);
let n = 0;
const turno = (data, tipo) => ({ id: 't' + (n++), lid: 'L1', data, tipo });
const stima = (lv, ym, o = {}) => C.stimaStipendio(lv, ym, Object.assign({ turni: [], buste: [], oggi: OGGI }, o));
const conti = s => [s.lordo, s.contributi, s.irpef, s.cuneo, s.ti, s.netto];
const TREDICESIMA = { c: 'altro', t13: 'si', t14: 'no' };
// ore di lavoro nel mese con turni da 6 ore (e uno da 2 se servono), un giorno dopo l'altro dal 1°
const oreNelMese = (ym, ore) => { const T = []; let d = 1; for (; ore >= 6; ore -= 6) T.push(turno(`${ym}-${pad(d++)}`, 'L6')); if (ore === 2) T.push(turno(`${ym}-${pad(d++)}`, 'L2')); return T; };

test.describe('24c.35 · il dato: valori strani = Dipendente, cifre di prima (D-117, 03 t81 P1)', () => {
  test('A4 e D12: tipo mancante, vuoto, sconosciuto o numero → stessa stima di Dipendente; settore e altraCassa strani → partenza', () => {
    const base = stima(lavoro(), '2026-03');
    expect(base.netto).toBe(1296.33);
    for (const t of [undefined, '', 'xyz', 5, null, { a: 1 }, 'DIP']) expect(stima(lavoro({ tipoRapporto: t }), '2026-03')).toEqual(Object.assign({}, base, { tipoRapporto: 'dip' }));
    expect(C.tipoRapportoDi({ tipoRapporto: 'Apprendista' })).toBe('dip');
    for (const s of ['xyz', 3, '', null]) expect(C.settoreDi({ tipoRapporto: 'dip', settore: s })).toBe('gen');
    expect(C.settoreDi({ tipoRapporto: 'dom', settore: 'pe' })).toBe('gen'); // il settore vale solo per Dipendente e Apprendista
    for (const v of ['si', 1, 'true', {}]) expect(C.altraCassaDi({ tipoRapporto: 'cococo', altraCassa: v })).toBe(false);
    expect(C.altraCassaDi({ tipoRapporto: 'dip', altraCassa: true })).toBe(false);
  });
});

test.describe('24c.35 · R-TR-A Apprendista (04 t78 §2)', () => {
  test('A1: paga mensile 1.400, marzo 2026, nessuna busta: netto 1.330,41 (Dipendente 1.296,33)', () => {
    expect(conti(stima(lavoro({ tipoRapporto: 'appr' }), '2026-03'))).toEqual([1400, 81.76, 51.11, 63.28, 0, 1330.41]);
    expect(conti(stima(lavoro(), '2026-03'))).toEqual([1400, 128.66, 36.03, 61.02, 0, 1296.33]);
  });
  test('A2: tredicesima di 1.400 a dicembre con la stessa aliquota: contributi 81,76', () => {
    const d = stima(lavoro({ tipoRapporto: 'appr', mens: TREDICESIMA }), '2026-12');
    expect(d.mensilita).toHaveLength(1); expect(d.mensilita[0]).toMatchObject({ tipo: '13', lordo: 1400, contributi: 81.76 });
  });
  test('A3: con 3 buste da 5,84% si usano le buste (il tipo non cambia niente)', () => {
    const B = ['2025-12', '2026-01', '2026-02'].map(m => ({ lid: 'L1', mese: m, lordo: '1.400,00', netto: '1.330,41', contribLav: '81,76', imponibilePrev: '1.400,00' }));
    const a = stima(lavoro({ tipoRapporto: 'appr' }), '2026-03', { buste: B }), d = stima(lavoro(), '2026-03', { buste: B });
    expect(a.aff.buste).toBe(3); expect(a.contributi).toBe(81.76); expect(conti(a)).toEqual(conti(d));
  });
  test('A5: trattenute scritte 10% → netto 1.260,00 (prevale la cifra dell’utente, D-208)', () => {
    expect(stima(lavoro({ tipoRapporto: 'appr', tratt: '10' }), '2026-03').netto).toBe(1260);
  });
});

test.describe('24c.35 · R-TR-D Lavoro domestico (04 t78 §3, tabella INPS 2026 confermata in t81 §3)', () => {
  const dom = (x = {}) => lavoro(Object.assign({ tipoRapporto: 'dom' }, x));
  test('D1: busta con contributi 60,50 su 1.100 → stima 1.039,50 (contributi dalle buste, niente IRPEF)', () => {
    const B = [{ lid: 'L1', mese: '2026-02', lordo: '1.100,00', netto: '1.039,50', contribLav: '60,50', imponibilePrev: '1.100,00' }];
    expect(conti(stima(dom({ paga: { tipo: 'mensile', importo: '1100', divisore: 168 } }), '2026-03', { buste: B }))).toEqual([1100, 60.5, 0, 0, 0, 1039.5]);
  });
  test('D2: trattenute scritte 5% su 1.100 → 1.045,00', () => {
    expect(stima(dom({ paga: { tipo: 'mensile', importo: '1100', divisore: 168 }, tratt: '5' }), '2026-03').netto).toBe(1045);
  });
  test('D3: tredicesima di dicembre 1.100,00 netta = lorda; nessun conguaglio', () => {
    const d = stima(dom({ paga: { tipo: 'mensile', importo: '1100', divisore: 168 }, mens: TREDICESIMA }), '2026-12');
    expect(d.mensilita[0]).toMatchObject({ tipo: '13', lordo: 1100, contributi: 0, irpef: 0, netto: 1100 });
    expect(d.conguaglio).toBeNull();
  });
  test('D4: 10 €/ora, 13ª sì, 86 ore nel mese (20 a settimana): quota 0,48, contributi 41,28, netto 818,72', () => {
    const s = stima(dom({ paga: { tipo: 'oraria', importo: '10', divisore: 168 }, mens: TREDICESIMA }), '2026-03', { turni: oreNelMese('2026-03', 86) });
    expect(conti(s)).toEqual([860, 41.28, 0, 0, 0, 818.72]); expect(s.domestico).toMatchObject({ ore: 86, quota: 0.48, pagaEff: 10.83 });
  });
  test('D5: 9 €/ora, 130 ore (30 a settimana, oltre 24): quota 0,31, netto 1.129,70', () => {
    expect(conti(stima(dom({ paga: { tipo: 'oraria', importo: '9', divisore: 168 } }), '2026-03', { turni: Array.from({ length: 13 }, (_, i) => turno(`2026-03-${pad(i + 1)}`, 'L10')) }))).toEqual([1170, 40.3, 0, 0, 0, 1129.7]);
  });
  test('D6: badante convivente, paga mensile 1.200, «Ore al mese» 234 → 0,31, netto 1.127,46', () => {
    expect(conti(stima(dom({ paga: { tipo: 'mensile', importo: '1200', divisore: 168 }, oreMese: '234' }), '2026-03'))).toEqual([1200, 72.54, 0, 0, 0, 1127.46]);
  });
  test('D10 e D10-bis: 9 €/ora, 86 ore; con la 13ª la paga effettiva è 9,75 (0,48), senza 9,00 (0,43)', () => {
    const T = oreNelMese('2026-03', 86);
    expect(conti(stima(dom({ paga: { tipo: 'oraria', importo: '9', divisore: 168 }, mens: TREDICESIMA }), '2026-03', { turni: T }))).toEqual([774, 41.28, 0, 0, 0, 732.72]);
    expect(conti(stima(dom({ paga: { tipo: 'oraria', importo: '9', divisore: 168 } }), '2026-03', { turni: T }))).toEqual([774, 36.98, 0, 0, 0, 737.02]);
  });
  test('D11: orario fisso di 24 ore esatte (lun-mar-mer 8 ore), 10 €/ora, luglio 2026 (104 ore): non «oltre 24» → 0,48, netto 990,08', () => {
    const lv = dom({ modo: 'fisso', settimana: { 1: ore8(), 2: ore8(), 3: ore8() }, paga: { tipo: 'oraria', importo: '10', divisore: 168 } });
    const s = stima(lv, '2026-07', { oggi: '2026-07-01' });
    expect(conti(s)).toEqual([1040, 49.92, 0, 0, 0, 990.08]); expect(s.domestico).toMatchObject({ ore: 104, sett: 24, quota: 0.48 });
  });
  test('malattia: «Solo la parte INPS» già salvato conta come «Sì, tutta» (l’INPS non paga i domestici)', () => {
    const T = giorniDa('2026-03-02', '2026-03-06').map(d => turno(d, 'M'));
    const mal = v => C.calcolaMese(dom({ modo: 'fisso', settimana: SETT5, paga: { tipo: 'mensile', importo: '1800', divisore: 168 }, assPagate: { malattia: v } }), T, '2026-03');
    expect(mal('inps').lordo).toBe(1800); expect(mal('inps').malInps).toBeNull(); expect(mal(true).lordo).toBe(1800);
  });
});

test.describe('24c.35 · R-TR-C Collaborazione (04 t78 §4, t81 §2.1)', () => {
  const co = (x = {}) => lavoro(Object.assign({ tipoRapporto: 'cococo', paga: { tipo: 'mensile', importo: '1000', divisore: 168 } }, x));
  test('CO1: compenso 1.000 € al mese: contributi 116,77, IRPEF 40,22, integrativo 100, niente cuneo → 943,01', () => {
    const s = stima(co(), '2026-03');
    expect(conti(s)).toEqual([1000, 116.77, 40.22, 0, 100, 943.01]); expect(s.imponibile).toBe(883.23); expect(s.irpefLorda).toBe(203.14);
  });
  test('CO2: già in pensione o assicurato altrove (24% ÷ 3) → contributi 80,00', () => {
    expect(stima(co({ altraCassa: true }), '2026-03').contributi).toBe(80);
  });
  test('CO3: trattenute scritte 15% → 850,00', () => { expect(stima(co({ tratt: '15' }), '2026-03').netto).toBe(850); });
  test('CO4: un lavoro con 13ª, TFR in busta e ferie pagate passato a Collaborazione: niente 13ª, TFR e ferie; tornando a Dipendente tutto come prima', () => {
    const x = { modo: 'fisso', settimana: SETT5, paga: { tipo: 'mensile', importo: '1400', divisore: 168 }, mens: TREDICESIMA, tfrPaga: 'mese', assPagate: { ferie: true, permessi: true, malattia: true, chiuso: true } };
    const F = [turno('2026-12-14', 'F'), turno('2026-12-15', 'F')];
    const dip = stima(lavoro(x), '2026-12', { turni: F, oggi: '2026-12-01' }), c = stima(co(x), '2026-12', { turni: F, oggi: '2026-12-01' });
    expect(dip.mensilita).toHaveLength(1); expect(dip.tfr).not.toBeNull();
    expect(c.mensilita).toEqual([]); expect(c.tfr).toBeNull(); expect(c.cuneo).toBe(0);
    expect(C.calcolaMese(co(x), F, '2026-12').T.nonretr).toBeGreaterThan(0); // le ferie non sono pagate
    expect(stima(lavoro(Object.assign({}, x, { tipoRapporto: 'dip' })), '2026-12', { turni: F, oggi: '2026-12-01' })).toEqual(dip);
  });
});

test.describe('24c.35 · Stagista (04 t81 §2.2, D-227 n. 20)', () => {
  const st = imp => lavoro({ tipoRapporto: 'stag', paga: { tipo: 'mensile', importo: String(imp), divisore: 168 }, mens: TREDICESIMA, tfrPaga: 'mese' });
  // 24c.50 · M1 (04 t99 R-M1-1): il trattamento integrativo spetta anche allo stagista (supera D-227 n. 20): +100 € al mese
  test('ST1: indennità 800 € al mese → IRPEF 21,08, nessun contributo né cuneo, integrativo 100,00 (24c.50 · M1): 878,92', () => {
    expect(conti(stima(st(800), '2026-03'))).toEqual([800, 0, 21.08, 0, 100, 878.92]);
  });
  test('ST2: indennità 500 € al mese → niente tasse: 500,00; a dicembre niente 13ª né TFR', () => {
    expect(conti(stima(st(500), '2026-03'))).toEqual([500, 0, 0, 0, 0, 500]);
    const d = stima(st(500), '2026-12', { oggi: '2026-12-01' }); expect(d.mensilita).toEqual([]); expect(d.tfr).toBeNull();
  });
});

test.describe('24c.35 · Sportivo dilettante: un solo contatore con i progetti sportivi (04 t81 §2.3)', () => {
  const sp = (imp, x = {}) => lavoro(Object.assign({ tipoRapporto: 'sport', paga: { tipo: 'mensile', importo: String(imp), divisore: 168 } }, x));
  test('SD2: 1.000 € al mese: a maggio si arriva a 5.000, da giugno contributi 48,43 e netto 951,57; niente tasse', () => {
    expect(stima(sp(1000), '2026-05').netto).toBe(1000);
    for (const m of ['06', '12']) expect(conti(stima(sp(1000), '2026-' + m))).toEqual([1000, 48.43, 0, 0, 0, 951.57]);
    expect(stima(sp(1000), '2026-06').sport).toMatchObject({ prima: 5000, dopo: 6000, soglia: 15000 });
  });
  test('SD3: come SD2 già in pensione → 40,00 al mese', () => { expect(stima(sp(1000, { altraCassa: true }), '2026-06').contributi).toBe(40); });
  test('SD1: lavoro 600 € al mese + progetto sportivo di 9.000 € a ottobre: contributi da settembre (19,37), ritenuta 120,00 a novembre e a dicembre', () => {
    const altri = y => y === 2026 ? [{ ord: '2026-10' + '1' + '2026-10-05', lordo: 9000 }] : [];
    const s = m => stima(sp(600), '2026-' + m, { sportAltri: altri });
    expect(s('09').contributi).toBe(19.37); expect(s('09').sport.dopo).toBe(5400);
    expect(s('10').sport).toMatchObject({ prima: 5400, dopo: 6000, ritenuta: 0 }); // nello stesso mese prima il lavoro, poi il progetto
    expect(s('11').sport).toMatchObject({ prima: 15000, dopo: 15600, ritenuta: 120 });
    expect(s('12').sport).toMatchObject({ prima: 15600, dopo: 16200, ritenuta: 120 });
    expect(s('11').netto).toBe(r(600 - 29.06 - 120));
  });
  test('soglie scritte in Progetti → Impostazioni: valgono anche per il lavoro', () => {
    expect(stima(sp(1000), '2026-04', { soglieSport: { tasse: 3500, contrib: 2000 } }).sport).toMatchObject({ prima: 3000, ritenuta: 100 });
  });
});
const r = v => Math.round(v * 100) / 100;

test.describe('24c.35 · settore per la malattia «Solo la parte INPS» (04 t81 §1.1 e aggiunta AP1)', () => {
  const T25 = giorniDa('2026-03-02', '2026-03-26').map(d => turno(d, 'M'));
  const lv = (settore, x = {}) => lavoro(Object.assign({ modo: 'fisso', settimana: SETT5, paga: { tipo: 'mensile', importo: '1800', divisore: 168 }, assPagate: { ferie: true, permessi: true, malattia: 'inps', chiuso: false }, settore }, x));
  test('MA1-MA3: 1.800 € al mese e 25 giorni di malattia: Generico 1.009,98 · Bar 1.356,00 · Spettacolo 1.152,00', () => {
    expect(['gen', 'pe', 'spet'].map(s => C.calcolaMese(lv(s), T25, '2026-03').lordo)).toEqual([1009.98, 1356, 1152]);
    expect(C.calcolaMese(lv('pe'), T25, '2026-03').malInps).toMatchObject({ giorni: 25, tolto: 444, settore: 'pe' });
  });
  test('MA4: cameriere, 5 giorni: Generico 1.560,00, Bar 1.596,00', () => {
    const T5 = giorniDa('2026-03-02', '2026-03-06').map(d => turno(d, 'M'));
    expect(['gen', 'pe'].map(s => C.calcolaMese(lv(s), T5, '2026-03').lordo)).toEqual([1560, 1596]);
  });
  test('AP1: apprendista di un bar, 1.200 € al mese, 10 giorni: Generico 940,00, Bar 1.024,00', () => {
    const T10 = giorniDa('2026-03-02', '2026-03-11').map(d => turno(d, 'M'));
    expect(['gen', 'pe'].map(s => C.calcolaMese(lv(s, { tipoRapporto: 'appr', paga: { tipo: 'mensile', importo: '1200', divisore: 168 } }), T10, '2026-03').lordo)).toEqual([940, 1024]);
  });
  test('il settore non cambia niente con «Sì, tutta», con «No» e con gli altri tipi', () => {
    for (const mal of [true, false]) expect(['gen', 'pe', 'spet'].map(s => C.calcolaMese(lv(s, { assPagate: { malattia: mal } }), T25, '2026-03').lordo)).toEqual(Array(3).fill(mal ? 1800 : 171.43));
    expect(C.calcolaMese(lv('pe', { tipoRapporto: 'cococo' }), T25, '2026-03').lordo).toBe(1800);
  });
});
