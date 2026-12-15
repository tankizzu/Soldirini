// 44 · F1 dell'app nativa, parte «nel sito»: 1) gli aiuti doppi dei file di calcolo puri (nota di 04 sulla 43) stanno una volta sola
// in numeri.js (Comuni) e sono uguali a quelli del resto dell'app; 2) le regole della lettura dello scontrino sono in un file puro
// (scontrinocalc.js), usato da scontrino.js e domani dall'app nativa. Tutto in Node, con dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { SITO } = require('./helpers/google-finto');

const leggi = f => fs.readFileSync(path.join(SITO, f), 'utf8');
// 46: le righe di attivita.js e soldi.js di prima sono in dati/regole-45 (le regole ora stanno in spesecalc.js e soldicalc.js)
const leggiR = f => f === 'regole-45' ? fs.readFileSync(path.join(__dirname, 'dati', 'regole-45', 'righe.js'), 'utf8') : leggi(f);
function carica(...file) { const ctx = { window: {} }; for (const f of ['numeri.js', ...file]) vm.runInNewContext(leggi(f), ctx); return ctx.window; }
// la definizione di una riga «const nome=…;» presa dal file così com'è (con pad, se serve)
function definizione(file, nome) {
  const r = leggiR(file).split('\n').find(x => x.startsWith(`const ${nome}=`));
  if (!r) throw new Error(`${nome} non trovato in ${file}`);
  return vm.runInNewContext(`var pad=n=>String(n).padStart(2,'0');${r.replace(/^const /, 'var ')};${nome}`, {});
}
// numeri «difficili» per l'arrotondamento e mesi di ogni tipo, generati con un seme fisso
function casuali(n) { let s = 44; const x = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648); return Array.from({ length: n }, x); }

test.describe('44 · aiuti in comune e scontrino puro', () => {
  test('C1 Comuni (numeri.js) = r2 e pad di app.js, mesePrima di attivita.js, meseDopo e addMese di soldi.js', () => {
    const { Comuni } = carica();
    const r2 = definizione('app.js', 'r2'), pad = definizione('app.js', 'pad');
    const mesePrima = definizione('regole-45', 'mesePrima'), meseDopo = definizione('regole-45', 'meseDopo'), addMese = definizione('regole-45', 'addMese');
    const N = [0, -0, 1.005, -1.005, 2.675, 0.125, 1e-9, 123456.785, -0.005, NaN, '12,5', null, undefined, '3.335',
      ...casuali(2000).map((v, i) => (i % 2 ? -1 : 1) * Math.round(v * 1e7) / 1000)];
    for (const v of N) expect(Comuni.r2(v), String(v)).toBe(r2(v));
    for (const v of [0, 1, 9, 10, 12, 99, '7']) expect(Comuni.pad(v)).toBe(pad(v));
    const M = []; for (let y = 2019; y <= 2031; y++) for (let m = 1; m <= 12; m++) M.push(`${y}-${pad(m)}`);
    for (const m of M) {
      expect(Comuni.mesePrima(m), m).toBe(mesePrima(m));
      expect(Comuni.meseDopo(m), m).toBe(meseDopo(m));
      for (const k of [-25, -13, -12, -1, 0, 1, 11, 12, 13, 30]) expect(Comuni.addMese(m, k), `${m} ${k}`).toBe(addMese(m, k));
    }
    expect(Object.isFrozen(Comuni)).toBe(true);
  });

  test('C2 i file di calcolo puri usano Comuni e non hanno più copie proprie', () => {
    for (const f of ['stimecalc.js', 'entratecalc.js', 'tassecalc.js']) {
      const s = leggi(f);
      expect(s, f).toContain('= g.Comuni;');
      for (const n of ['r2', 'pad', 'mesePrima', 'meseDopo', 'addMese']) expect(s, `${f}: ${n}`).not.toMatch(new RegExp(`const ${n} = `));
    }
  });

  test('SC0 scontrinocalc.js si carica da solo e non usa pagina, rete, memoria o orologio', () => {
    const w = carica('scontrinocalc.js');
    expect(Object.keys(w.ScontrinoCalc).sort()).toEqual(['MAXN', 'MAX_SICURO', 'analizza', 'categoriaDa', 'dataDa', 'importi', 'negozioDa', 'totaleDa']);
    const s = leggi('scontrinocalc.js').split('\n').filter(r => !/^\s*\/\//.test(r)).join('\n');
    for (const vietato of [/\bD\(\)/, /\bdocument\b/, /\blocalStorage\b/, /\bfetch\(/, /\btoday\(\)/, /new Date\(\)/, /Date\.now\(\)/, /Tesseract/, /https?:/, /\$\(/, /console\./])
      expect(s, String(vietato)).not.toMatch(vietato);
  });

  test('SC1 scontrino.js usa le regole di scontrinocalc.js (stessi risultati) e il testo letto non esce', () => {
    const ctx = { window: {} };
    for (const f of ['numeri.js', 'scontrinocalc.js', 'scontrino.js']) vm.runInNewContext(leggi(f), ctx);
    const { Scontrino: S, ScontrinoCalc: C } = ctx.window;
    const A = ['BAR DI PROVA', 'VIA ESEMPIO 1', 'CAFFE 1,20', 'TOTALE 3,40', 'PAGAMENTO ELETTRONICO 3,40', '12/12/2026 08:00'].join('\n');
    const B = ['BAR DI PROVA', 'TOTALE 3,40', 'CARTA 3,40', '12-12-2026'].join('\n');
    const r = S.analizza(A, B, '2026-12-14');
    expect(r).toEqual({ totale: 3.4, totaleSicuro: true, data: '2026-12-12', dataSicura: true, negozio: 'Bar di Prova' });
    expect(C.analizza(A, B, '2026-12-14')).toEqual(r);
    expect(JSON.stringify(r)).not.toContain('CAFFE');
    expect(S.analizza(A, B, '2026-12-11').dataSicura).toBe(false); // data nel futuro
    expect(C.analizza('TOTALE 6.000,00\nPAGAMENTO ELETTRONICO 6.000,00', '', '2026-12-14').totaleSicuro).toBe(false); // 03 S8
    expect(S.totaleDa).toBe(C.totaleDa); expect(S.dataDa).toBe(C.dataDa); expect(S.negozioDa).toBe(C.negozioDa); expect(S.MAX_SICURO).toBe(5000);
  });

  test('SC2 categoria proposta: scelta propria, parole dello scontrino, poi la funzione della banca se c’è', () => {
    const C = carica('scontrinocalc.js').ScontrinoCalc;
    const scelte = [{ id: 'x1', nome: 'Palestra' }];
    expect(C.categoriaDa('Palestra Esempio', scelte)).toBe('sc:x1');
    expect(C.categoriaDa('Panificio Prova', [])).toBe('spesa');
    expect(C.categoriaDa('Stazione di Servizio Prova', [])).toBe('trasporti');
    expect(C.categoriaDa('Libreria Prova', [])).toBe('negozio');
    expect(C.categoriaDa('Libreria Prova', [], n => (n.includes('libreria') ? 'svago' : 'negozio'))).toBe('svago');
    expect(C.categoriaDa('  ', scelte)).toBe('');
  });
});
