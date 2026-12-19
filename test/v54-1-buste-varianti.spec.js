// 54.1 · lettore delle buste: le 14 buste INVENTATE della ricerca delle etichette (consegne/ricerca-etichette-buste-paga-2026-12-18.md,
// test/helpers/buste-varianti.js). Prova senza browser, sullo stesso bustecalc.js del sito (D-089: nessun dato vero).
// Regola di sempre: meglio vuoto che sbagliato. Qui nessun valore sbagliato, e le voci già lette restano lette.
const { test, expect } = require('@playwright/test');
const vm = require('vm'), fs = require('fs'), path = require('path');
const { VARIANTI } = require('./helpers/buste-varianti'), { BUSTE, pezziDi } = require('./helpers/buste-generiche');
const SITO = process.env.SOLDIRINI_SITO || path.join(__dirname, '..', 'soldirini');
const calc = () => { const g = {}; g.window = g; g.globalThis = g; vm.createContext(g);
  for (const f of ['pencalc.js', 'bustecalc.js']) vm.runInContext(fs.readFileSync(path.join(SITO, f), 'utf8'), g); return g.BusteCalc; };
// voci che il lettore della 54.1 non legge ancora (vuote, mai sbagliate): restano vuote finché non c'è una regola sicura
const VUOTE = { 'V01 Zucchetti tabella+ratei': ['imponibilePrev'], 'V03 banca BCC minuscolo': ['ferie'], 'V04 contatori (GIORNI)/(ORE)': ['ferie'], 'V05 NoiPA RATA': ['contribLav'],
  'V06 domestico prospetto': ['mese', 'contribLav'], 'V10 banca bollettino': ['mese'] };

test('54.1 · buste inventate della ricerca: nessun valore sbagliato; F1-F4 di prima sempre giuste', () => {
  const B = calc(), sbagliati = [], vuoti = [];
  for (const [n, [b, att]] of Object.entries(Object.assign({}, BUSTE, VARIANTI))) {
    const r = B.analizzaBusta(pezziDi(b));
    for (const [k, v] of Object.entries(att)) { if (r[k] === v) continue;
      if (r[k] == null && v != null) vuoti.push(n + ' ' + k); else sbagliati.push(`${n} ${k}: atteso ${v}, letto ${r[k]}`); }
  }
  expect(sbagliati).toEqual([]);
  expect(vuoti.sort()).toEqual(Object.entries(VUOTE).flatMap(([n, L]) => L.map(k => n + ' ' + k)).sort());
});

test('54.1 · i quattro difetti della ricerca, uno per uno', () => {
  const B = calc(), r = n => B.analizzaBusta(pezziDi(VARIANTI[Object.keys(VARIANTI).find(k => k.startsWith(n))][0]));
  // riga di voce con base e aliquota: il contributo è dopo il «%», la base no
  expect([r('V01').contribLav, r('V01').netto]).toEqual([186.21, 1588]);
  // «TOTALE» di un riquadro e «NETTO» di un altro sulla stessa riga non sono «TOTALE NETTO»
  expect([r('V08').netto, r('V08').trattenute]).toEqual([1518.75, 401.25]);
  // ferie dell'anno prima + anno in corso («FERIE AC») su due righe = somma; con «Ferie AP» e un «Ferie» generico (che può già
  // essere il totale) il residuo resta vuoto (04, F2); la riga AP da sola non vale
  expect([r('V03').ferie, r('V09').ferie]).toEqual([null, 14.92]);
  // «Ferie / Festività» nella tabella delle voci pagate (colf) non è il residuo
  expect(r('V06').ferie).toBeNull();
  // etichette nuove dei contributi e dell'imponibile
  expect([r('V03').contribLav, r('V10').contribLav, r('V12').contribLav, r('V12').imponibilePrev]).toEqual([254.56, 273.18, 193.45, 2105]);
});

// trappole inventate di 04 (consegne/04-revisione-buste-54-1.md)
const riga = (y, ...p) => p.map(([t, x, d]) => [t, x, y, !!d]);
test('54.1 · trappole di 04: un «%» lontano non toglie il valore; «Ferie A.P. 5» + «Ferie 25» (totale) non fa 30', () => {
  const B = calc(), leggi = b => B.analizzaBusta(pezziDi(b));
  const testa = [['ESEMPIO SRL', 60, 60], ['PERIODO DI RETRIBUZIONE', 820, 60], ['Novembre 2026', 820, 90]];
  const F1 = [...testa, ...riga(200, ['TOTALE COMPETENZE', 60], ['2.026,61', 500, 1], ['MAGG.', 700], ['15', 800, 1], ['%', 820]),
    ...riga(240, ['TOTALE TRATTENUTE', 60], ['439,51', 500, 1]), ...riga(280, ['NETTO DEL MESE', 60], ['1.587,10', 500, 1], ['PART TIME', 700], ['75,00', 880, 1], ['%', 900])];
  expect([leggi(F1).lordo, leggi(F1).netto]).toEqual([2026.61, 1587.1]);
  const F2 = [...testa, ...riga(200, ['TOTALE COMPETENZE', 60], ['1.900,00', 1150, 1]), ...riga(240, ['TOTALE TRATTENUTE', 60], ['400,00', 1150, 1]),
    ...riga(280, ['NETTO DEL MESE', 60], ['1.500,00', 1150, 1]), ...riga(360, ['Spettanti', 330], ['Godute', 500], ['Residue', 670]),
    ...riga(400, ['Ferie A.P.', 60], ['5,00', 430, 1], ['0,00', 600, 1], ['5,00', 770, 1]), ...riga(440, ['Ferie', 60], ['30,00', 430, 1], ['5,00', 600, 1], ['25,00', 770, 1])];
  expect(leggi(F2).ferie).toBeNull();
});
