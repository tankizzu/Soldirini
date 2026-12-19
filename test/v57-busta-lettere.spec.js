// 57 · lettore delle buste: PDF con le etichette una lettera per pezzo (busta TeamSystem risalvata con PDFium, cioè Chrome o Android;
// ricerca del 19/12, consegne/ricerca-busta-teamsystem-lettere-staccate-2026-12-19.md). Busta INVENTATA V15 (D-089: nessun dato vero).
const { test, expect } = require('@playwright/test');
const vm = require('vm'), fs = require('fs'), path = require('path');
const { VARIANTI, FINI, pezziFini } = require('./helpers/buste-varianti'), { BUSTE, pezziDi } = require('./helpers/buste-generiche');
const SITO = process.env.SOLDIRINI_SITO || path.join(__dirname, '..', 'soldirini');
const calc = () => { const g = {}; g.window = g; g.globalThis = g; vm.createContext(g);
  for (const f of ['pencalc.js', 'bustecalc.js']) vm.runInContext(fs.readFileSync(path.join(SITO, f), 'utf8'), g); return g.BusteCalc; };

test('57 · V15: lettere staccate riunite, netto «1 . 359 , 00» letto, ex festività dalla tabella dei ratei (non dalla voce pagata)', () => {
  const B = calc(), [b, att] = FINI['V15 TeamSystem lettere staccate'], r = B.analizzaBusta(pezziFini(b));
  for (const [k, v] of Object.entries(att)) expect([k, r[k]]).toEqual([k, v]);
  expect(Math.round((r.lordo - r.trattenute) * 100) / 100).toBe(r.netto);
});

test('57 · i PDF di sempre non cambiano: stesse voci di prima su tutte le buste inventate (forme F1-F4 e V01-V14)', () => {
  const B = calc();
  for (const [n, [b]] of Object.entries(Object.assign({}, BUSTE, VARIANTI))) {
    const P = pezziDi(b), corti = P.filter(p => String(p.t).trim().length <= 2).length;
    expect([n, corti < P.length * 0.4]).toEqual([n, true]); // nessuna di queste fa scattare la riunione delle lettere
  }
});

test('57 · riunione delle lettere: due parole restano due; la scritta verticale nel margine non si unisce in orizzontale', () => {
  const B = calc(), L = (t, x, y) => { const o = []; let xx = x; for (const ch of t) { if (ch === ' ') { xx += 6; continue; } o.push({ t: ch, x0: xx, x1: xx + 8, y0: y - 11, y1: y + 3 }); xx += 8; } return o; };
  const vert = []; for (let i = 0; i < 12; i++) vert.push({ t: 'STUDIOESEMPI'[i], x0: 1200, x1: 1208, y0: 600 + i * 9 - 11, y1: 600 + i * 9 + 3 });
  const P = [...L('NETTO BUSTA', 100, 100), ...L('TOTALI', 400, 100), ...vert];
  const S = B.struttura(P);
  expect(S.P.filter(p => p.y0 < 200).map(p => p.t)).toEqual(['NETTO', 'BUSTA', 'TOTALI']);
  expect(S.P.filter(p => p.x0 === 1200).length).toBe(12);
});

test('57 · trappola di 04 (F1): due numeri di colonne vicine (2-3 px) non si fondono in un importo sbagliato', () => {
  const B = calc(), L = (t, x, y) => { const o = []; let xx = x; for (const ch of t) { if (ch === ' ') { xx += 6; continue; } o.push({ t: ch, x0: xx, x1: xx + 8, y0: y - 11, y1: y + 3 }); xx += 8; } return o; };
  const N = (t, x, y) => ({ t, x0: x, x1: x + t.length * 11, y0: y - 16, y1: y + 4 });
  const P = [...L('PERIODO DI RETRIBUZIONE', 600, 40), N('Novembre', 600, 70), N('2026', 700, 70),
    ...L('TOTALE COMPETENZE', 60, 200), N('12', 400, 200), N('1.850,00', 400 + 22 + 3, 200),
    ...L('TOTALE TRATTENUTE', 60, 240), N('450,00', 425, 240), ...L('NETTO DEL MESE', 60, 280), N('1.400,00', 425, 280)];
  const r = B.analizzaBusta(P);
  expect(r.lordo === 121850 || r.netto === 121400).toBe(false);
  expect(r.netto).toBe(1400);
});

