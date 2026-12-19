// Prova veloce in node (senza browser) delle buste inventate di buste-varianti.js contro soldirini/bustecalc.js.
// Uso: node test/helpers/prova-varianti-node.js   (dalla cartella del repo). Stampa per ogni busta le voci che non tornano.
const vm = require('vm'), fs = require('fs'), path = require('path');
const R = path.resolve(__dirname, '..', '..'), g = {}; g.window = g; g.globalThis = g; vm.createContext(g);
for (const f of ['pencalc.js', 'bustecalc.js']) vm.runInContext(fs.readFileSync(path.join(R, 'soldirini', f), 'utf8'), g);
const { VARIANTI } = require('./buste-varianti'), { pezziDi } = require('./buste-generiche');
let tot = 0, ok = 0, sbagliati = 0;
for (const [n, [b, att]] of Object.entries(VARIANTI)) {
  const r = g.BusteCalc.analizzaBusta(pezziDi(b)), diff = [];
  for (const k of Object.keys(att)) { tot++; if (r[k] === att[k]) ok++; else { if (r[k] != null && r[k] !== 0 || r[k] === 0 && att[k] !== 0) sbagliati++; diff.push(`${k}: atteso ${att[k]}, letto ${r[k]}`); } }
  console.log(n.padEnd(34), diff.length ? '✗ ' + diff.join(' · ') : '✓');
}
console.log(`voci giuste ${ok}/${tot}, valori sbagliati (non vuoti) ${sbagliati}`);
