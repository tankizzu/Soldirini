// 24c.42 · D-188 n. 15 (domanda 44 e 43 A: ferie in un giorno di festa o senza orario, mezza giornata) e n. 16 (domanda 26 A, R-D8 di 03:
// saldi rotti in una busta). Conti sulle funzioni pure di soldirini/stipcalc.js e numeri.js. Solo numeri inventati (D-089).
// SOLDIRINI_SITO: per la controprova sul codice di prima.
const path = require('path');
const { test, expect } = require('./helpers/prova');
globalThis.window = globalThis;
const SITO = process.env.SOLDIRINI_SITO || path.join(__dirname, '..', 'soldirini');
require(path.join(SITO, 'numeri.js'));
require(path.join(SITO, 'stipcalc.js'));
const C = globalThis.StipCalc;
// lavoro a orario fisso, lunedì-venerdì 08:00-16:00 (8 ore), ferie contate in giorni, 26 giorni l'anno
const SETT = Object.fromEntries([1, 2, 3, 4, 5].map(g => [g, { da: '08:00', a: '16:00', pausa: '0' }]));
const LAV = (x = {}) => Object.assign({ id: 'l1', modo: 'fisso', dal: '2026-01-01', paga: { tipo: 'mensile', importo: '1500' }, settimana: SETT, oreGiorno: '8',
  tipi: [{ id: 'f', nome: 'Ferie', cat: 'ferie' }, { id: 'p', nome: 'Permesso', cat: 'permesso' }], ferie: { unita: 'giorni', anno: '26', residuo: '' }, perm: { unita: 'ore', anno: '32' } }, x);
const F = (data, x = {}) => Object.assign({ id: 'f' + data, lid: 'l1', data, tipo: 'f' }, x);
const saldo = (turni, buste = {}, lv = LAV()) => C.saldi(lv, turni, buste, '2026-12');

test.describe('24c.42 · D-188 n. 15: ferie che non scalano il saldo e mezza giornata', () => {
  test('ferie di sabato (senza orario) e l’8 dicembre (festa): saldo invariato; un lunedì normale scala 1 giorno', () => {
    expect(saldo([F('2026-11-07')]).ferie.saldo).toBe(26); // sabato: nessun orario previsto
    expect(saldo([F('2026-12-08')]).ferie.saldo).toBe(26); // Immacolata, martedì
    expect(saldo([F('2026-11-09')]).ferie.saldo).toBe(25); // lunedì
    expect(saldo([F('2026-11-07'), F('2026-12-08'), F('2026-11-09')]).ferie.saldo).toBe(25);
  });
  test('mezza giornata: ferie con 4 ore scritte su una giornata di 8 → 26 diventa 25,5; ore oltre la giornata contano 1 giorno', () => {
    expect(saldo([F('2026-11-10', { ore: '4' })]).ferie.saldo).toBe(25.5);
    expect(saldo([F('2026-11-10', { da: '08:00', a: '10:00' })]).ferie.saldo).toBe(25.75);
    expect(saldo([F('2026-11-10', { ore: '10' })]).ferie.saldo).toBe(25);
    // in ore niente cambia: si tolgono le ore
    const lvOre = LAV({ ferie: { unita: 'ore', anno: '208', residuo: '' } });
    expect(saldo([F('2026-11-10', { ore: '4' }), F('2026-11-07')], {}, lvOre).ferie.saldo).toBe(204);
  });
  test('ferie in un giorno con l’orario, senza ore scritte: come prima (1 giorno, 8 ore nella stima del mese)', () => {
    const M = C.calcolaMese(LAV(), [F('2026-11-09')], '2026-11');
    expect(M.T.ferie).toBe(1);
  });
});

test.describe('24c.42 · D-188 n. 16 (R-D8): saldi rotti in una busta', () => {
  const B = (mese, x) => ({ [`l1|${mese}`]: Object.assign({ lid: 'l1', mese, unitaFerie: 'giorni', unitaPerm: 'ore' }, x) });
  test('saldo assurdo nella busta più recente: si usa la busta prima e si segnala il mese; valori buoni come prima', () => {
    const buste = { ...B('2026-10', { ferie: '20', rol: '30' }), ...B('2026-11', { ferie: '99999', rol: '28' }) };
    const S = saldo([], buste);
    expect(S.ferie).toMatchObject({ saldo: 20, fonte: 'busta', mese: '2026-10' });
    expect(S.rol).toMatchObject({ saldo: 28, mese: '2026-11' });
    expect(S.controlla).toBe('2026-11');
    // tre decimali o meno di −999: rotti anche loro
    expect(saldo([], { ...B('2026-10', { ferie: '20' }), ...B('2026-11', { ferie: '12.345' }) }).ferie.saldo).toBe(20);
    expect(saldo([], { ...B('2026-10', { ferie: '20' }), ...B('2026-11', { ferie: '-1000' }) }).controlla).toBe('2026-11');
    // tutto buono: niente «controlla», stesse cifre di prima
    const ok = saldo([], { ...B('2026-10', { ferie: '20' }), ...B('2026-11', { ferie: '18,5', rol: '-12' }) });
    expect(ok.ferie.saldo).toBe(18.5); expect(ok.rol.saldo).toBe(-12); expect(ok.controlla).toBeUndefined();
  });
  test('busta rotta più vecchia di quella buona: nessun segno; senza buste buone: impostazioni', () => {
    expect(saldo([], { ...B('2026-10', { ferie: 'boh' }), ...B('2026-11', { ferie: '18' }) }).controlla).toBeUndefined();
    const S = saldo([], B('2026-11', { ferie: 'boh' }));
    expect(S.ferie).toMatchObject({ saldo: 26, fonte: 'impostazioni' }); expect(S.controlla).toBe('2026-11');
  });
});

test.describe('24c.42 · D-188 n. 16 (R-D4): importo di una spesa o di un’uscita fissa', () => {
  test('conta solo se è più di 0 e al massimo 1.000.000 €', () => {
    const f = globalThis.importoUscita;
    expect(['4,50', 4.5, '1.260,00', '1000000'].map(f)).toEqual([4.5, 4.5, 1260, 1000000]);
    expect(['-100', -100, 0, '0', '1000000,01', 'tanti', '', null, undefined, {}, Infinity].map(f)).toEqual(Array(11).fill(0));
  });
});
