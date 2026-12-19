// Prova veloce in node (senza browser) delle buste inventate di buste-varianti.js contro soldirini/bustecalc.js.
// Uso: node test/helpers/prova-varianti-node.js   (SITO=<cartella>/soldirini per provare un'altra copia del sito). Stampa per ogni busta le voci che non tornano.
const vm = require('vm'), fs = require('fs'), path = require('path');
const R = process.env.SITO ? path.resolve(process.env.SITO, '..') : path.resolve(__dirname, '..', '..'), g = {}; g.window = g; g.globalThis = g; vm.createContext(g);
for (const f of ['pencalc.js', 'bustecalc.js']) vm.runInContext(fs.readFileSync(path.join(R, 'soldirini', f), 'utf8'), g);
const { VARIANTI, FINI, pezziFini } = require('./buste-varianti'), { pezziDi } = require('./buste-generiche');
const TUTTE = Object.entries(VARIANTI).map(([n, v]) => [n, v, pezziDi]).concat(Object.entries(FINI).map(([n, v]) => [n, v, pezziFini]));
let tot = 0, ok = 0, sbagliati = 0;
for (const [n, [b, att], pz] of TUTTE) {
  const r = g.BusteCalc.analizzaBusta(pz(b)), diff = [];
  for (const k of Object.keys(att)) { tot++; if (r[k] === att[k]) ok++; else { if (r[k] != null && r[k] !== 0 || r[k] === 0 && att[k] !== 0) sbagliati++; diff.push(`${k}: atteso ${att[k]}, letto ${r[k]}`); } }
  console.log(n.padEnd(34), diff.length ? '✗ ' + diff.join(' · ') : '✓');
}
console.log(`voci giuste ${ok}/${tot}, valori sbagliati (non vuoti) ${sbagliati}`);
