// 24c.21 · D-187: stipendio previsto calcolato davvero. Casi del libro SP di 04 (consegne/04-libro-casi-stipendio-previsto.md),
// colonna «Quando» = 24c.21, rifatti sul file dell'app soldirini/stipcalc.js (stimaStipendio) con pencalc.js per le tasse.
// Solo numeri inventati (D-089). Oggi fisso: 27/11/2026, come nei conti di 04.
const path = require('path');
const { test, expect } = require('./helpers/prova');
globalThis.window = globalThis;
require(path.join(__dirname, '..', 'soldirini', 'numeri.js'));
require(path.join(__dirname, '..', 'soldirini', 'stipcalc.js'));
require(path.join(__dirname, '..', 'soldirini', 'pencalc.js'));
const C = globalThis.StipCalc;
const OGGI = '2026-11-27';

const TIPI = [
  { id: 'M', nome: 'Mattina', cat: 'lavoro', da: '06:00', a: '14:00', pausa: '', ore: '' },
  { id: 'N', nome: 'Notte', cat: 'lavoro', da: '22:00', a: '06:00', pausa: '', ore: '' },
  { id: 'G', nome: 'Giornata lunga', cat: 'lavoro', ore: '15.75' },
  { id: 'F', nome: 'Ferie', cat: 'ferie', pausa: '', ore: '' },
  { id: 'X', nome: 'Assenza non pagata', cat: 'nonretr', pausa: '', ore: '' }];
const lavoro = (x = {}) => Object.assign({ id: 'L1', nome: 'Lavoro di prova', modo: 'turni', paga: { tipo: 'mensile', importo: '1600', divisore: 168 },
  magg: {}, nott: { da: '22:00', a: '06:00' }, tipi: TIPI, oreMese: '', dal: '', al: '', tratt: '', mens: { c: 'metalmeccanici' } }, x);
let n = 0;
const turno = (data, tipo, x = {}) => Object.assign({ id: 't' + (n++), lid: 'L1', data, tipo }, x);
const busta = (mese, lordo, netto, x = {}) => Object.assign({ lid: 'L1', mese, lordo, netto }, x);
const stima = (lv, ym, turni = [], buste = []) => C.stimaStipendio(lv, ym, { turni, buste, oggi: OGGI });
// primi n giorni dal lunedì al venerdì non festivi del mese
const feriali = (ym, k) => { const out = []; for (let d = 1; d <= 31 && out.length < k; d++) { const iso = `${ym}-${String(d).padStart(2, '0')}`;
  if (new Date(iso + 'T12:00:00Z').getUTCMonth() + 1 !== +ym.slice(5)) break; if (C.giornoSett(iso) <= 5 && !C.festivo(iso)) out.push(iso); } return out; };

test.describe('24c.21 · stimaStipendio con le regole R-SP di 04 (libro SP)', () => {
  test('SP-A: paga mensile 1.600 con 3 buste uguali (resto 25): ottobre rifatto, novembre, dicembre con la tredicesima, gennaio 2027 con le regole 2026', () => {
    const lv = lavoro();const B = ['2026-08', '2026-09', '2026-10'].map(m => busta(m, '1.600,00', '1.392,18'));
    expect(stima(lv, '2026-10', [], B).netto).toBe(1392.18); // la busta di ottobre rifatta con le regole è uguale alla busta
    const nov = stima(lv, '2026-11', [], B);
    expect(nov).toMatchObject({ lordo: 1600, contributi: 147.04, imponibile: 1452.96, irpefLorda: 334.18, detrazioni: 228.66, irpef: 105.52, cuneo: 69.74, resto: 25, netto: 1392.18, reddito: 18888.48 });
    expect(nov.aff).toMatchObject({ buste: 3, scartate: 0, senzaBuste: false, mensilita: false });
    const dic = stima(lv, '2026-12', [], B);
    expect(dic.netto).toBe(1392.18);
    expect(dic.mensilita).toHaveLength(1);
    expect(dic.mensilita[0]).toMatchObject({ tipo: '13', lordo: 1600, contributi: 147.04, irpef: 334.18, cuneo: 69.74, netto: 1188.52 });
    expect(dic.totale).toBe(2580.7);
    const gen = stima(lv, '2027-01', [], B);
    expect(gen.netto).toBe(1392.18);
    expect(gen.aff.regole).toBe(2026); // «stima con le regole 2026»
  });

  test('SP-A2 e SP-R: assunto il 01/04/2026 – tredicesima 9/12 e detrazioni ÷ mesi di contratto (correzione di R-SP-4); SP-T con ÷ 12 non torna', () => {
    const lv = lavoro({ dal: '2026-04-01' });
    const dic = stima(lv, '2026-12');
    expect(dic.mensilita[0]).toMatchObject({ lordo: 1200, contributi: 110.28, imponibile: 1089.72, irpef: 250.64, cuneo: 52.31, netto: 891.39 });
    expect(dic.reddito).toBe(14166.36);
    expect(dic.detrazioni).toBe(163.66);   // 1.955 × 275/365 = 1.472,95 ÷ 9
    expect(dic.irpef).toBe(170.52);
    // SP-T: con la regola vecchia (÷ 12) l'IRPEF del mese sarebbe 211,44
    const vecchia = r2(dic.irpefLorda - r2(1472.95 / 12));
    expect(Math.abs(vecchia - 211.44)).toBeLessThanOrEqual(0.01);
    expect(Math.abs(dic.irpef - vecchia)).toBeGreaterThan(40);
    expect(stima(lv, '2026-03')).toBeNull(); // SP-K: prima dell'inizio del contratto nessuna stima
  });

  test('SP-B: turni a paga oraria con notti e feste, 1 busta; dicembre con la tredicesima su 168 ore; gennaio 2027 dalla media dei mesi con turni', () => {
    const lv = lavoro({ paga: { tipo: 'oraria', importo: '10', divisore: 168 }, magg: { nott: '25', fest: '50' } });
    const T = [];
    for (let m = 1; m <= 10; m++) { const ym = `2026-${String(m).padStart(2, '0')}`; for (const d of feriali(ym, 16)) T.push(turno(d, 'M')); }
    for (const d of feriali('2026-11', 15)) T.push(turno(d, 'M'));
    for (const d of ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-14']) T.push(turno(d, 'M'));
    for (const d of ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27']) T.push(turno(d, 'N'));
    // dati di partenza come nei conti di 04
    expect([C.calcolaMese(lv, T, '2026-10').lordo, C.calcolaMese(lv, T, '2026-11').lordo, C.calcolaMese(lv, T, '2026-12').lordo]).toEqual([1280, 1200, 1320]);
    const B = [busta('2026-10', '1.280,00', '1.205,80')];
    expect(stima(lv, '2026-10', T, B).netto).toBe(1205.8); // ottobre rifatto = busta
    const nov = stima(lv, '2026-11', T, B);
    expect(nov).toMatchObject({ reddito: 15437.72, detrazioni: 254.99, irpef: 0, cuneo: 52.31, ti: 0, resto: 0, netto: 1142.03, base: 'turni' });
    const dic = stima(lv, '2026-12', T, B);
    expect(dic.netto).toBe(1235.52);
    expect(dic.mensilita[0]).toMatchObject({ lordo: 1680, irpef: 350.89, cuneo: 73.23, netto: 1247.95 });
    expect(dic.totale).toBe(2483.47);
    const gen = stima(lv, '2027-01', T, B);
    expect(gen).toMatchObject({ base: 'media', lordo: 1266.67, reddito: 15328.73, detrazioni: 255.82, irpef: 8.74, cuneo: 55.21, netto: 1196.73 });
    expect(gen.aff.mesiMedia).toBe(3);
  });

  test('SP-C: orario e paga mensile 1.800 (resto 30): mese con ferie e mese con 2 giornate non pagate', () => {
    const lv = lavoro({ paga: { tipo: 'mensile', importo: '1800', divisore: 26 } });
    const T = [turno('2026-11-16', 'F'), turno('2026-12-14', 'X', { ore: '1' }), turno('2026-12-15', 'X', { ore: '1' })]; // con il divisore 26 l'«ora» vale una giornata
    const B = ['2026-08', '2026-09', '2026-10'].map(m => busta(m, '1.800,00', '1.523,58'));
    expect(C.calcolaMese(lv, T, '2026-12').lordo).toBe(1661.54);
    const nov = stima(lv, '2026-11', T, B);
    expect(nov).toMatchObject({ reddito: 21123.8, detrazioni: 294.95, irpef: 81, cuneo: 0, resto: 30, netto: 1523.58 });
    expect(stima(lv, '2026-12', T, B)).toMatchObject({ lordo: 1661.54, contributi: 152.7, irpef: 52.08, netto: 1426.76 });
  });

  test('SP-D e SP-G: paga 2.200 (+65 € e ulteriore detrazione) e part-time 900 (cuneo 5,3% e trattamento integrativo)', () => {
    const lvD = lavoro({ paga: { tipo: 'mensile', importo: '2200', divisore: 168 } });
    const BD = ['2026-08', '2026-09', '2026-10'].map(m => busta(m, '2.200,00', '1.761,71'));
    expect(stima(lvD, '2026-11', [], BD)).toMatchObject({ reddito: 25971.66, detrazioni: 263.39, irpef: 196.11, resto: 40, netto: 1761.71 });
    expect(stima(lvD, '2026-12', [], BD).mensilita[0].netto).toBe(1538.32);
    const lvG = lavoro({ paga: { tipo: 'mensile', importo: '900', divisore: 168 } });
    const BG = ['2026-08', '2026-09', '2026-10'].map(m => busta(m, '900,00', '925,55'));
    expect(stima(lvG, '2026-11', [], BG)).toMatchObject({ reddito: 10624.77, irpef: 25.06, cuneo: 43.32, ti: 100, resto: 10, netto: 925.55 });
    expect(stima(lvG, '2026-12', [], BG).mensilita[0].netto).toBe(672.63);
  });

  test('SP-E, SP-F, SP-H: busta di dicembre con la tredicesima scartata, busta con il rimborso del 730 scartata, nessuna busta', () => {
    const lv = lavoro();
    const e = stima(lv, '2026-11', [], [busta('2025-12', '3.200,00', '2.600,00')]);
    expect(e.netto).toBe(1417.18);
    expect(e.aff).toMatchObject({ buste: 0, scartate: 1, senzaBuste: false });
    // SP-F: ottobre con 15,75 ore di straordinario (lordo 1.750), agosto con il rimborso del 730
    const lvF = lavoro({ oreMese: '168' });
    const T = feriali('2026-10', 21).map(d => turno(d, 'M')).concat([turno('2026-10-31', 'G')]);
    expect(C.calcolaMese(lvF, T, '2026-10').lordo).toBe(1750);
    // lordo della busta di ottobre = lordo calcolato (scritto così per non avere la cifra nel testo, controllo D-090)
    const lordoF = C.calcolaMese(lvF, T, '2026-10').lordo.toLocaleString('it-IT', { minimumFractionDigits: 2 });
    const BF = [busta('2026-08', '1.600,00', '1.691,15'), busta('2026-09', '1.600,00', '1.391,15'), busta('2026-10', lordoF, '1.502,57')];
    const f = stima(lvF, '2026-11', T, BF);
    expect(f).toMatchObject({ reddito: 19024.69, detrazioni: 227.63, resto: 25, netto: 1391.15 });
    expect(f.aff).toMatchObject({ buste: 2, scartate: 1 });
    const h = stima(lv, '2026-11');
    expect(h.netto).toBe(1417.18);
    expect(h.aff.senzaBuste).toBe(true);
  });

  test('SP-I, SP-K, SP-L e R-SP-9: lordo uguale a calcolaMese, fuori dal contratto nessuna stima, contratto con un solo mese di turni, 12 mesi da oggi', () => {
    // SP-I: mesi inventati con turni, notti, feste e assenze: il lordo della stima è sempre quello di calcolaMese
    const lv = lavoro({ paga: { tipo: 'oraria', importo: '9.5', divisore: 168 }, magg: { stra: '25', nott: '20', fest: '30', dom: '15' }, oreMese: '150' });
    let seme = 7; const caso = k => { seme = (seme * 1103515245 + 12345) % 2147483648; return seme % k; };
    const tipi = ['M', 'N', 'F', 'X', 'M', 'M'];
    const T = [];
    for (let m = 1; m <= 12; m++) for (let d = 1; d <= 28; d++) if (caso(3)) T.push(turno(`2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, tipi[caso(tipi.length)], caso(5) ? {} : { ore: '4' }));
    let provati = 0;
    for (let m = 1; m <= 12; m++) { const ym = `2026-${String(m).padStart(2, '0')}`; const s = stima(lv, ym, T); expect(s.lordo).toBe(C.calcolaMese(lv, T, ym).lordo); provati++; }
    expect(provati).toBe(12);
    // SP-K
    expect(stima(lavoro({ dal: '2027-01-01' }), '2026-12')).toBeNull();
    expect(stima(lavoro({ al: '2026-12-31' }), '2027-01')).toBeNull();
    // SP-L: paga oraria, un solo mese con turni negli ultimi 6 → contratto 168 h × 10 €
    const lvL = lavoro({ paga: { tipo: 'oraria', importo: '10', divisore: 168 } });
    const l = stima(lvL, '2027-01', feriali('2026-09', 10).map(d => turno(d, 'M')));
    expect(l).toMatchObject({ base: 'contratto', lordo: 1680 });
    // R-SP-9: senza fine del contratto fino a 12 mesi da oggi (novembre 2027)
    expect(stima(lavoro(), '2027-11')).not.toBeNull();
    expect(stima(lavoro(), '2027-12')).toBeNull();
    expect(stima(lavoro({ al: '2028-06-30' }), '2028-03')).not.toBeNull();
  });

  test('SP-U e SP-U2: quattordicesima per contratto (Commercio a luglio dalla 67, nota di 04; cooperative sociali metà; logistica: i 15 giorni esatti non contano, studi professionali sì)', () => {
    const u = stima(lavoro({ dal: '2026-04-01', mens: { c: 'commercio' } }), '2026-07');
    expect(u.mensilita.find(x => x.tipo === '14')).toMatchObject({ lordo: 400, contributi: 36.76, imponibile: 363.24, irpef: 83.55, cuneo: 17.44, netto: 297.13 });
    const coop = stima(lavoro({ dal: '2026-04-01', mens: { c: 'coopsociali' } }), '2026-06');
    expect(coop.mensilita.find(x => x.tipo === '14')).toMatchObject({ lordo: 200, meta: true });
    const log = lavoro({ dal: '2026-04-16', mens: { c: 'logistica' } });
    expect(stima(log, '2026-06').mensilita).toHaveLength(0);
    expect(stima(log, '2026-07').mensilita[0]).toMatchObject({ tipo: '14', lordo: 266.67, mesi: 2 });
    const stu = lavoro({ dal: '2026-04-16', mens: { c: 'studi' } });
    expect(stima(stu, '2026-06').mensilita[0]).toMatchObject({ tipo: '14', lordo: 400, mesi: 3 });
    expect(stima(stu, '2026-07').mensilita).toHaveLength(0);
    // correzione della tornata 65: Studi professionali a giugno, Farmacie a luglio
    const mese = id => C.SP.CONTRATTI.find(c => c.id === id).m14;
    expect([mese('studi'), mese('farmacie'), mese('commercio'), mese('turismo'), mese('pulizie'), mese('logistica'), mese('vigilanza'), mese('coopsociali')]).toEqual([6, 7, 7, 7, 7, 7, 7, 6]); // 67: Commercio a luglio (04)
    expect(['metalmeccanici', 'credito', 'domestico', 'pubblico'].map(mese)).toEqual([null, null, null, null]);
  });

  test('SP-U3 (04 tornata 66): Lavoro domestico, i pezzi di mese di 15 giorni o più contano per la tredicesima (al contrario della logistica)', () => {
    const dom = lavoro({ dal: '2026-04-16', paga: { tipo: 'mensile', importo: '1000', divisore: 168 }, mens: { c: 'domestico' } });
    const t = stima(dom, '2026-12').mensilita;
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ tipo: '13', mesi: 9, lordo: 750 }); // aprile (16-30: 15 giorni) conta: da aprile a dicembre
    expect(C.SP.CONTRATTI.find(c => c.id === 'domestico').pezzi).toBe('ge15');
    // stessa assunzione con la logistica: aprile non conta, 8 mesi
    const log = stima(lavoro({ dal: '2026-04-16', paga: { tipo: 'mensile', importo: '1000', divisore: 168 }, mens: { c: 'logistica' } }), '2026-12').mensilita.find(x => x.tipo === '13');
    expect(log).toMatchObject({ mesi: 8, lordo: 666.67 });
  });

  test('24c.21b · D-195: paga mensile, mesi futuri senza turni dalla media dei mesi con turni (maggiorazioni comprese); con un solo mese con turni il contratto', () => {
    const lv = lavoro({ dal: '2026-01-01', paga: { tipo: 'mensile', importo: '1500', divisore: 168 }, magg: { nott: '20' }, mens: {} });
    const notti = (ym, k) => feriali(ym, k).map(d => turno(d, 'N'));
    const T = [...notti('2026-09', 4), ...notti('2026-10', 8)];
    const set = C.calcolaMese(lv, T, '2026-09').lordo, ott = C.calcolaMese(lv, T, '2026-10').lordo;
    expect(set).toBeGreaterThan(1500); expect(ott).toBeGreaterThan(set); // le notti in più contano nel lordo
    const gen = stima(lv, '2027-01', T);
    expect(gen.base).toBe('media'); expect(gen.aff).toMatchObject({ base: 'media', mesiMedia: 2 });
    expect(gen.lordo).toBe(Math.round((set + ott) / 2 * 100) / 100); expect(gen.lordo).not.toBe(1500);
    expect(gen.mensilita).toHaveLength(0); // campo vuoto: nessuna mensilità, nessuna riga
    expect(gen.imponibile).toBe(Math.round((gen.lordo - gen.contributi) * 100) / 100);
    // i mesi con turni non cambiano: il lordo è quello di calcolaMese
    expect(stima(lv, '2026-10', T).lordo).toBe(ott);
    // R-SP-3: il reddito dell'anno usa il lordo nuovo (più alto di quello del solo contratto)
    const solo = stima(lv, '2027-01', notti('2026-10', 8));
    expect(solo).toMatchObject({ base: 'contratto', lordo: 1500 }); expect(solo.aff.base).toBe('contratto');
    expect(gen.reddito).toBeGreaterThan(solo.reddito);
    // senza nessun turno: il contratto, come nella 24c.21
    expect(stima(lv, '2027-01', [])).toMatchObject({ base: 'contratto', lordo: 1500 });
  });

  test('SP-V e D-117: contratto letto dal documento, campo vuoto = nessuna mensilità, «Altro contratto», dati sbagliati da Drive', () => {
    expect(C.SP.contrattoDaNome('CCNL TERZIARIO DISTRIBUZIONE E SERVIZI')).toBe('commercio');
    expect(C.SP.contrattoDaNome('CCNL METALMECCANICI INDUSTRIA')).toBe('metalmeccanici');
    expect(C.SP.contrattoDaNome('CCNL CHIMICO FARMACEUTICO')).toBeNull();
    expect(C.SP.contrattoDaNome('C.C.N.L. Cooperative sociali')).toBe('coopsociali');
    expect(C.SP.contrattoDaNome('')).toBeNull();
    // vuoto (lavori di prima): dicembre senza tredicesima
    expect(stima(lavoro({ mens: undefined }), '2026-12').mensilita).toHaveLength(0);
    // «Altro contratto»: tredicesima sì, quattordicesima a settembre; campi vuoti = non entrano
    const altro = lavoro({ mens: { c: 'altro', t13: 'si', t14: 'si', m14: '9' } });
    expect(stima(altro, '2026-09').mensilita[0]).toMatchObject({ tipo: '14', lordo: 1600 });
    expect(stima(altro, '2026-12').mensilita[0]).toMatchObject({ tipo: '13', lordo: 1600 });
    expect(stima(lavoro({ mens: { c: 'altro', t13: '', t14: 'si', m14: '' } }), '2026-12').mensilita).toHaveLength(0);
    // da Drive: voce sconosciuta, mese fuori misura, testo con HTML → nessuna mensilità e nessun errore
    for (const m of [{ c: '<img src=x>' }, { c: 'altro', t14: 'si', m14: '13' }, 'commercio', null])
      expect(() => stima(lavoro({ mens: m }), '2026-07')).not.toThrow();
    expect(stima(lavoro({ mens: { c: 'nessuno' } }), '2026-12').mensilita).toHaveLength(0);
    // percentuale scritta nel lavoro: vale la regola di prima, anche sulla mensilità
    expect(stima(lavoro({ tratt: '20' }), '2026-12')).toMatchObject({ netto: 1280, totale: 2560 });
  });
});
const r2 = v => Math.round(v * 100) / 100;

// ===================== 24c.22: conguaglio (R-SP-11), buste a giornata (§A.4), addizionali (R-BU-C2), 14ª dalla busta (§A.5) =====================
// buste con il «resto» (R-SP-5) voluto: il netto si ricava con le stesse regole dell'app (l'anno dipende solo da lordo e contributi)
const conResto = (lv, B, resti, turni = []) => {
  const X = C.SP.contesto(lv, { turni, buste: B.map(b => Object.assign({}, b, { netto: b.netto || '1' })), oggi: OGGI });
  return B.map(b => { const r = resti[b.mese]; if (r == null) return b; const y = +b.mese.slice(0, 4); const L = +String(b.lordo).replace(',', '.');
    const c = b.contribLav != null ? +b.contribLav : undefined; const i = +b.imponibilePrev; const A = X.anno(y, c != null && i > 0 ? c / i : undefined);
    const k = X.contiMese(L, y, A, { C: c }); return Object.assign({}, b, { netto: String(r2(L - k.contributi - k.irpef + k.cuneo + k.ti - r)) }); });
};
const mesi = (da, a) => { const out = []; for (let x = da; x <= a; x = C.SP.addYm(x, 1)) out.push(x); return out; };
const tutti25 = ms => Object.fromEntries(ms.map(m => [m, 25]));

test.describe('24c.22 · pezzi di mese e quattordicesima dalla busta (libro SP §A.3, §A.5)', () => {
  test('SP-U4 (Credito, ogni frazione), SP-U5 (Metalmeccanici, più di 15 giorni), SP-X6 (Metalmeccanici con al 15/12)', () => {
    const cr = lavoro({ dal: '2026-04-20', paga: { tipo: 'mensile', importo: '2400', divisore: 168 }, mens: { c: 'credito' } });
    expect(stima(cr, '2026-12').mensilita[0]).toMatchObject({ tipo: '13', mesi: 9, lordo: 1800 });
    const mm = lavoro({ dal: '2026-04-16', paga: { tipo: 'mensile', importo: '2000', divisore: 168 }, mens: { c: 'metalmeccanici' } });
    const t = stima(mm, '2026-12').mensilita; expect(t).toHaveLength(1); expect(t[0]).toMatchObject({ tipo: '13', mesi: 8, lordo: 1333.33 });
    const x6 = lavoro({ dal: '2026-01-01', al: '2026-12-15', mens: { c: 'metalmeccanici' } });
    const d = stima(x6, '2026-12'); expect(d.mensilita[0]).toMatchObject({ tipo: '13', mesi: 11, lordo: 1466.67 });
    expect(d.conguaglio).toMatchObject({ mese: '2026-12', fine: false }); // conguaglio a dicembre come sempre
    // gomma, grafica, calzature separati dal credito: più di 15 giorni
    expect(C.SP.CONTRATTI.find(c => c.id === 'gomma').pezzi).toBe('gt15'); expect(C.SP.contrattoDaNome('CCNL GOMMA PLASTICA')).toBe('gomma');
    expect(C.SP.contrattoDaNome('CCNL CREDITO')).toBe('credito');
  });
  test('SP-U6: la busta di luglio 2025 con la voce della quattordicesima porta la 14ª 2026 a luglio; (a) solo lordo alto: giugno; (b) campo vuoto: niente; (c) al 30/06: giugno', () => {
    const lv = lavoro({ dal: '2025-01-01', mens: { c: 'commercio' } });
    const B = [busta('2025-06', '1600', '1392.18'), busta('2025-07', '3200', '2580.70', { m14: 1 })];
    expect(stima(lv, '2026-06', [], B).mensilita).toHaveLength(0);
    expect(stima(lv, '2026-07', [], B).mensilita[0]).toMatchObject({ tipo: '14', mesi: 12, lordo: 1600 });
    const Ba = [busta('2025-06', '1600', '1392.18'), busta('2025-07', '3200', '2580.70')];
    // 67: per il Commercio il mese del contratto è luglio (04), quindi senza la voce la 14ª resta a luglio
    expect(stima(lv, '2026-07', [], Ba).mensilita[0]).toMatchObject({ tipo: '14', lordo: 1600 });
    expect(stima(lv, '2026-06', [], Ba).mensilita).toHaveLength(0);
    expect(stima(lavoro({ dal: '2025-01-01', mens: {} }), '2026-07', [], B).mensilita).toHaveLength(0);
    const fine = lavoro({ dal: '2025-01-01', al: '2026-06-30', mens: { c: 'commercio' } });
    expect(stima(fine, '2026-06', [], B).mensilita.find(x => x.tipo === '14')).toMatchObject({ mesi: 12, lordo: 1600 });
  });
});

test.describe('24c.22 · conguaglio R-SP-11 (libro SP §A.2, B.3)', () => {
  const lv = lavoro();
  const conTasse = (mese, x, extra = {}) => Object.assign(busta(mese, '1600', '1'), x, extra);
  test('SP-M, SP-Z4, SP-X3: anno regolare con la busta di novembre → conguaglio 0, dicembre 2.580,70', () => {
    const B = conResto(lv, [...mesi('2026-08', '2026-10').map(m => busta(m, '1600')), conTasse('2026-11', { p1: '15982.56', p4: '1160.72', p6: '767.16' })], tutti25(mesi('2026-08', '2026-11')));
    const d = stima(lv, '2026-12', [], B);
    expect(d.conguaglio).toMatchObject({ stato: 'ok', valore: 0, mese: '2026-12', busta: '2026-11', k: 11, n: 11, fine: false });
    expect(d.totale).toBe(2580.7);
    for (const al of ['2026-12-31', '2027-06-30', '']) expect(stima(lavoro({ al }), '2026-12', [], B)).toMatchObject({ totale: 2580.7, conguaglio: { stato: 'ok', valore: 0, mese: '2026-12' } });
  });
  test('SP-N: straordinari a giugno → conguaglio −38,05, dicembre 2.539,19', () => {
    // la somma del cuneo di giugno è più alta (1.907,01 × 4,8%): P6 = 767,16 + 21,80 = 788,96
    const base = [busta('2026-06', '2100', '1700'), ...mesi('2026-08', '2026-10').map(m => busta(m, '1600')), conTasse('2026-11', { p1: '16436.61', p4: '1265.15', p6: '788.96' })];
    const B = conResto(lv, base, tutti25(mesi('2026-08', '2026-11')));
    const d = stima(lv, '2026-12', [], B);
    expect(d.conguaglio.valore).toBe(-38.05); expect(d.totale).toBe(2539.19);
  });
  test('SP-O: familiari 50 € al mese (pfMese 50) → IRPEF di dicembre meno i familiari (T6), conguaglio 0; senza PF il conguaglio non torna', () => {
    const base = [...mesi('2026-08', '2026-10').map(m => busta(m, '1600')), conTasse('2026-11', { p1: '15982.56', p4: '610.72', p6: '767.16', pfMese: '50' })];
    const B = conResto(lv, base, Object.fromEntries(mesi('2026-08', '2026-11').map(m => [m, -25])));
    const d = stima(lv, '2026-12', [], B); expect(d.conguaglio.valore).toBe(0);
    const senza = B.map(b => b.mese === '2026-11' ? Object.assign({}, b, { pfMese: '' }) : b);
    expect(stima(lv, '2026-12', [], senza).conguaglio.valore).toBeLessThan(-500); // SP-O bis: senza PF il conguaglio sbaglia di molto
  });
  test('SP-P (premio a ottobre, oltre 20.000): +3,54 · SP-Q (part-time 900): 0 · SP-R (assunto il 01/04): +4,11', () => {
    const P = conResto(lv, [busta('2026-08', '1600'), busta('2026-09', '1600'), busta('2026-10', '3600', '2800'), conTasse('2026-11', { p1: '17798.76', p4: '1672.03', p6: '854.34' })], { '2026-08': 25, '2026-09': 25, '2026-11': 25 });
    expect(stima(lv, '2026-12', [], P).conguaglio.valore).toBe(3.54);
    const q = lavoro({ paga: { tipo: 'mensile', importo: '900', divisore: 168 } });
    const Q = conResto(q, [...mesi('2026-08', '2026-10').map(m => busta(m, '900')), Object.assign(busta('2026-11', '900'), { p1: '8990.19', p4: '275.66', p6: '476.48', p7: '1100' })], Object.fromEntries(mesi('2026-08', '2026-11').map(m => [m, 10])));
    expect(stima(q, '2026-12', [], Q).conguaglio.valore).toBe(0);
    const r = lavoro({ dal: '2026-04-01' });
    const RR = conResto(r, [...mesi('2026-08', '2026-10').map(m => busta(m, '1600')), conTasse('2026-11', { p1: '11623.68', p4: '1364.16', p6: '557.94', p7: '800' })], tutti25(mesi('2026-08', '2026-11')));
    const dr = stima(r, '2026-12', [], RR); expect(dr.conguaglio).toMatchObject({ valore: 4.11, k: 8, n: 8 });
  });
  test('SP-S, SP-Y, SP-Z1, SP-Z2, SP-Z3: quando si stima e quando no', () => {
    const vecchie = conResto(lv, mesi('2026-08', '2026-11').map(m => busta(m, '1600')), tutti25(mesi('2026-08', '2026-11')));
    const S = stima(lv, '2026-12', [], vecchie); expect(S.conguaglio).toMatchObject({ stato: 'non', mese: '2026-12' }); expect(S.totale).toBe(2580.7);
    const y = vecchie.map(b => b.mese === '2026-11' ? Object.assign({}, b, { p1: '15982.56', p4: '7000.00' }) : b); // P4 > P1 × 43%
    expect(stima(lv, '2026-12', [], y).conguaglio.stato).toBe('non');
    const z1 = conResto(lv, [...mesi('2026-07', '2026-08').map(m => busta(m, '1600')), conTasse('2026-09', { p1: '13076.64', p4: '949.68', p6: '627.66' })], tutti25(mesi('2026-07', '2026-09')));
    const d1 = stima(lv, '2026-12', [], z1); expect(d1.conguaglio).toMatchObject({ stato: 'ok', valore: 0, busta: '2026-09', k: 9, n: 11 }); expect(d1.totale).toBe(2580.7);
    const z2 = conResto(lv, [busta('2026-07', '1600'), conTasse('2026-08', { p1: '11623.68', p4: '844.16', p6: '557.92' })], tutti25(mesi('2026-07', '2026-08')));
    expect(stima(lv, '2026-12', [], z2).conguaglio.stato).toBe('non');
    const z3 = vecchie.map(b => b.mese === '2026-11' ? Object.assign({}, b, { p1: '15982.56', p4: '1160.72', p6: '767.16', pfMese: '', nonLetti: ['pfMese'] }) : b);
    expect(stima(lv, '2026-12', [], z3).conguaglio.stato).toBe('non');
  });
  test('SP-AA, SP-AB: conguaglio in meno più grande dello stipendio di dicembre → 0,00 e resto (solo se strettamente più grande)', () => {
    const B = conResto(lv, [...mesi('2026-08', '2026-10').map(m => busta(m, '1600')), conTasse('2026-11', { p1: '15982.56', p4: '1160.72', p6: '767.16' })], tutti25(mesi('2026-08', '2026-11')));
    const aa = C.stimaStipendio(lv, '2026-12', { turni: [], buste: B, oggi: OGGI, forzaConguaglio: -2900 });
    expect(aa.totale).toBe(0); expect(aa.conguaglio).toMatchObject({ prima: 2580.7, resto: 319.3 });
    const ab = C.stimaStipendio(lv, '2026-12', { turni: [], buste: B, oggi: OGGI, forzaConguaglio: -2580.7 });
    expect(ab.totale).toBe(0); expect(ab.conguaglio.resto).toBe(0);
    expect(stima(lv, '2027-01', [], B).totale).toBe(1392.18); // gennaio senza trattenute in più
  });
});

test.describe('24c.22 · conguaglio nell\'ultimo mese del contratto (D-197, SP-X…SP-AD)', () => {
  test('SP-X: al 30/09, busta di agosto → settembre 1.425,99 + 13ª 891,39 − 2,45 = 2.314,93; dopo niente', () => {
    const lv = lavoro({ dal: '2026-01-01', al: '2026-09-30' });
    const B = conResto(lv, [...mesi('2026-05', '2026-07').map(m => busta(m, '1600')), Object.assign(busta('2026-08', '1600'), { p1: '11623.68', p4: '1373.68', p6: '557.92', p7: '800' })], tutti25(mesi('2026-05', '2026-08')));
    const s = stima(lv, '2026-09', [], B);
    expect(s).toMatchObject({ contributi: 147.04, irpef: 171.71, cuneo: 69.74, ti: 100, resto: 25, netto: 1425.99 });
    expect(s.mensilita[0]).toMatchObject({ tipo: '13', mesi: 9, lordo: 1200, netto: 891.39 });
    expect(s.conguaglio).toMatchObject({ stato: 'ok', valore: -2.45, mese: '2026-09', busta: '2026-08', fine: true, k: 8, n: 8 });
    expect(s.totale).toBe(2314.93);
    // 24c.36: a ottobre nessuno stipendio, solo il TFR di fine contratto stimato (R-TFR-F)
    expect(stima(lv, '2026-10', [], B)).toMatchObject({ base: 'tfr', lordo: 0, mensilita: [], conguaglio: null });
    // SP-AD: conguaglio forzato −2.900 → settembre 0,00, resto 582,62; ottobre e dopo nessuna stima
    const ad = C.stimaStipendio(lv, '2026-09', { turni: [], buste: B, oggi: OGGI, forzaConguaglio: -2900 });
    expect(ad.totale).toBe(0); expect(ad.conguaglio.resto).toBe(582.62);
  });
  test('SP-X2 (al 31/10, busta di settembre): conguaglio 0, ottobre 2.406,50 · SP-X4 (busta con le tasse di giugno): non stimabile, la 13ª resta', () => {
    const lv = lavoro({ dal: '2026-01-01', al: '2026-10-31' });
    const B = conResto(lv, [...mesi('2026-06', '2026-08').map(m => busta(m, '1600')), Object.assign(busta('2026-09', '1600'), { p1: '13076.64', p4: '734.76', p6: '627.66' })], tutti25(mesi('2026-06', '2026-09')));
    const o = stima(lv, '2026-10', [], B);
    expect(o.netto).toBe(1416.06); expect(o.mensilita[0]).toMatchObject({ lordo: 1333.33, netto: 990.44 });
    expect(o.conguaglio).toMatchObject({ stato: 'ok', valore: 0, fine: true }); expect(o.totale).toBe(2406.5);
    const B4 = conResto(lv, [Object.assign(busta('2026-06', '1600'), { p1: '8717.76', p4: '440.86', p6: '418.44' }), ...mesi('2026-07', '2026-09').map(m => busta(m, '1600'))], tutti25(mesi('2026-06', '2026-09')));
    const o4 = stima(lv, '2026-10', [], B4); expect(o4.conguaglio).toMatchObject({ stato: 'non', mese: '2026-10', fine: true }); expect(o4.totale).toBe(2406.5);
  });
  test('SP-X5 (corretto t70): contratto solo di ottobre, nessuna busta → TI di ottobre 88,77, conguaglio 0, netto uguale alla 24c.22', () => {
    const lv = lavoro({ dal: '2026-10-05', al: '2026-10-31' });
    // 04 t70 §1: contratto senza mesi prima di C nell'anno → TI del mese C = 1.200 × 27/365, non 100 €
    const o = stima(lv, '2026-10'); expect(o).toMatchObject({ ti: 88.77, netto: 1421.91 }); // 24c.22: TI 100, netto 1.433,14, conguaglio −11,23
    expect(o.conguaglio).toMatchObject({ stato: 'ok', valore: 0, busta: null, n: 0 }); expect(o.totale).toBe(1520.95); // in tutto come nella 24c.22
  });
  test('SP-X5b: dal 01/10 al 31/10 (g 31) → TI di ottobre 101,92 (nessun tetto a 100 nel mese), conguaglio 0', () => {
    const o = stima(lavoro({ dal: '2026-10-01', al: '2026-10-31' }), '2026-10');
    expect(o.ti).toBe(101.92); expect(o.conguaglio).toMatchObject({ stato: 'ok', valore: 0 }); expect(o.totale).toBe(1555.52);
  });
  test('SP-X5c: dal 01/08 al 30/09, busta di agosto → la regola nuova non si applica: TI di settembre 100, conguaglio con la formula di prima', () => {
    const lv = lavoro({ dal: '2026-08-01', al: '2026-09-30' });
    const B = [busta('2026-08', '1600', '1417.83', { contribLav: '147.04', p1: '1452.96', p4: '21.37', p6: '103.16', p7: '100' })];
    const o = stima(lv, '2026-09', [], B);
    expect(o.ti).toBe(100); expect(o.conguaglio).toMatchObject({ stato: 'ok', valore: -182.3, busta: '2026-08', k: 1, n: 1 }); // uguale alla 24c.22
    expect(o.totale).toBe(1433.61);
  });
  test('SP-TI1…SP-TI4 (04 t70 §3): trattamento integrativo giusto tra 15.000 e 28.000, con i familiari e il tetto 1.200 × g/365', () => {
    const ti = C.SP.tiGiusto;
    expect(ti(18000, 365, 365, 4140, 0)).toBe(0); // SP-TI1: 2.825,35 < 4.140
    expect(ti(18000, 365, 365, 4140, 1500)).toBe(185.35); // SP-TI2
    expect(ti(15600, 245, 365, 3588, 1700)).toBe(155.92); // SP-TI3: 2.043,92 + 1.700 − 3.588, tetto 805,48
    expect(ti(15600, 245, 365, 3588, 3000)).toBe(805.48); // tetto rapportato ai giorni
    // SP-TI4: l'ulteriore detrazione non entra nella somma. A 18.000 vale 0, quindi la prova si fa anche a 21.000 (inventato):
    // 2.550,70 + 2.500 − 4.830 = 220,70; con l'ulteriore (1.000) sarebbe 1.200
    expect(C.SP.ulteriore(21000)).toBe(1000);
    expect(ti(21000, 365, 365, 4830, 2500)).toBe(220.7);
    // e nemmeno i +65 € dell'art. 13 c. 1.1 (26.000, inventato): 2.093,02 + 3.950 − 5.980 = 63,02; con i 65 sarebbe 128,02
    expect(C.SP.detrArt13(26000)).toBe(2158.02); expect(ti(26000, 365, 365, 5980, 3950)).toBe(63.02);
    expect(ti(28500, 365, 365, 6555, 9000)).toBe(0); // oltre 28.000 niente
  });
  test('SP-AC: a giornata (101,37), dal 01/03 al 31/10, 21 giornate a ottobre, busta di settembre → ottobre 1.808,79, conguaglio −195,09, in tutto 1.613,70', () => {
    const lv = lavoro({ dal: '2026-03-01', al: '2026-10-31', paga: { tipo: 'giornaliera', importo: '101.37', divisore: 168 }, mens: {} });
    const T = feriali('2026-10', 21).map(d => turno(d, 'M'));
    const gb = (m, gg, x = {}) => { const L = r2(gg * 101.37); return Object.assign(busta(m, String(L)), { contribLav: String(r2(L * 0.0946)), imponibilePrev: String(L), giornate: String(gg), pagaGiorno: '101.37' }, x); };
    const B = conResto(lv, [gb('2026-07', 18), gb('2026-08', 19), gb('2026-09', 19, { p1: '12486.53', p4: '1502.17', p6: '578.43', p7: '700' })], { '2026-07': 31.84, '2026-08': 31.84, '2026-09': 31.84 }, T);
    const o = stima(lv, '2026-10', T, B);
    expect(o).toMatchObject({ lordo: 2128.77, contributi: 201.38, imponibile: 1927.39, detrazioni: 164.03, irpef: 279.27, cuneo: 92.51, ti: 100, netto: 1808.79 });
    expect(o.conguaglio).toMatchObject({ stato: 'ok', valore: -195.09 }); expect(o.totale).toBe(1613.7);
  });
});

test.describe('24c.22 · buste da usare con la paga a giornata (libro SP §A.4)', () => {
  const lv = lavoro({ dal: '2026-01-01', paga: { tipo: 'giornaliera', importo: '101.37', divisore: 168 }, mens: {} });
  const gb = (m, gg, L, x = {}) => Object.assign(busta(m, String(L)), { contribLav: String(r2(L * 0.0946)), imponibilePrev: String(L) }, x);
  const R4 = { '2026-07': 36.41, '2026-08': 37.02, '2026-09': 35.88, '2026-10': 36.77 };
  const T = feriali('2026-10', 19).map(d => turno(d, 'M'));
  const quattro = (x = {}) => [gb('2026-07', 9, 912.33, x['2026-07']), gb('2026-08', 21, 2128.77, x['2026-08']), gb('2026-09', 14, 1419.18, x['2026-09']), gb('2026-10', 19, 1926.03, x['2026-10'])];
  test('SP-AE: buste vecchie, turni solo a ottobre → nessuna busta scartata, 3 buste, resto 36,77', () => {
    const B = conResto(lv, quattro(), R4, T);
    const n = stima(lv, '2026-11', T, B);
    expect(n.aff).toMatchObject({ buste: 3, scartate: 0 }); expect(n.resto).toBeCloseTo(36.77, 1);
  });
  test('SP-AH: giornate lette 19 e lordo con gli arretrati → scartata; con il lordo giusto → usata. SP-AG: rimborso del 730 → scartata dal resto', () => {
    const conGg = { '2026-10': { giornate: '19', pagaGiorno: '101.37' } };
    const arr = quattro(conGg).map(b => b.mese === '2026-10' ? Object.assign({}, b, { lordo: '2398.51', contribLav: String(r2(2398.51 * 0.0946)), imponibilePrev: '2398.51' }) : b);
    const B = conResto(lv, arr, R4);
    expect(stima(lv, '2026-11', [], B).aff).toMatchObject({ buste: 3, scartate: 1 });
    expect(stima(lv, '2026-11', [], conResto(lv, quattro(conGg), R4)).aff).toMatchObject({ buste: 3, scartate: 0 });
    const G = conResto(lv, quattro(), Object.assign({}, R4, { '2026-09': -275.88 }));
    expect(stima(lv, '2026-11', [], G).aff).toMatchObject({ buste: 3, scartate: 1 });
  });
  test('SP-AF: dicembre 2025 con la tredicesima: con le giornate lette scartata; senza giornate né turni resta e dà il resto di dicembre', () => {
    const dic = (x = {}) => gb('2025-12', 15, 2570.55, x);
    const conG = conResto(lv, [dic({ giornate: '15', pagaGiorno: '101.37' }), ...quattro()], Object.assign({ '2025-12': 61.9 }, R4));
    expect(stima(lv, '2026-12', [], conG).aff.scartate).toBe(1);
    const senza = conResto(lv, [dic(), ...quattro()], Object.assign({ '2025-12': 61.9 }, R4));
    const d = stima(lv, '2026-12', [], senza); expect(d.aff.scartate).toBe(0); expect(d.resto).toBeCloseTo(61.9, 1);
  });
});

test.describe('24c.22 · addizionali nella stima (R-BU-C2, consegna 04 «altri dati» §3)', () => {
  const lv = lavoro();
  const add = { regDov: '328.13', regRata: '29.83', comDov: '73.81', comRata: '6.71' };
  test('BU-C1: busta di ottobre → novembre resto 47,36, dicembre 10,82 · BU-C3: trattenuta regionale sbagliata → solo la comunale', () => {
    const B = conResto(lv, [Object.assign(busta('2026-10', '1600'), add, { regTratt: '298.30', comTratt: '67.10' })], { '2026-10': 47.36 });
    expect(stima(lv, '2026-11', [], B)).toMatchObject({ resto: 47.36 });
    expect(stima(lv, '2026-12', [], B)).toMatchObject({ resto: 10.82 });
    const B3 = B.map(b => Object.assign({}, b, { regTratt: '2983.00' }));
    expect(stima(lv, '2026-11', [], B3).resto).toBe(47.36); expect(stima(lv, '2026-12', [], B3).resto).toBe(40.65);
    expect(stima(lv, '2027-03', [], B).resto).toBe(47.36); // anno dopo: la stessa rata dell'ultima busta
  });
  test('BU-C2: contratto fino al 30/09, busta di agosto → settembre con tutto il residuo, resto 120,44', () => {
    const f = lavoro({ dal: '2026-01-01', al: '2026-09-30' });
    const B = conResto(f, [Object.assign(busta('2026-08', '1600'), add, { regTratt: '238.64', comTratt: '53.68' })], { '2026-08': 47.36 });
    expect(stima(f, '2026-09', [], B).resto).toBe(120.44);
  });
  test('buste senza i numeri delle addizionali: resto come prima', () => {
    const B = conResto(lv, [busta('2026-10', '1600')], { '2026-10': 47.36 });
    expect(stima(lv, '2026-12', [], B).resto).toBe(47.36);
  });
});
