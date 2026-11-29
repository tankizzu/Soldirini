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

  test('SP-U e SP-U2: quattordicesima per contratto (Commercio a giugno, cooperative sociali metà; logistica: i 15 giorni esatti non contano, studi professionali sì)', () => {
    const u = stima(lavoro({ dal: '2026-04-01', mens: { c: 'commercio' } }), '2026-06');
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
    expect([mese('studi'), mese('farmacie'), mese('commercio'), mese('turismo'), mese('pulizie'), mese('logistica'), mese('vigilanza'), mese('coopsociali')]).toEqual([6, 7, 6, 7, 7, 7, 7, 6]);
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
