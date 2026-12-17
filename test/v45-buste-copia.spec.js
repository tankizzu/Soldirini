// 45 · F1 dell'app nativa, parte «nel sito»: le regole della lettura delle buste paga e del cedolino (bustecalc.js) e quelle della
// copia di sicurezza (copiacalc.js) sono in file puri, usati dal sito e domani dall'app nativa. Più la nota N1 di 04 sulla 44:
// meseContoDi di entratecalc.js è uguale a quello di attivita.js. Tutto in Node, con dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { SITO } = require('./helpers/google-finto');

const leggi = f => fs.readFileSync(path.join(SITO, f), 'utf8');
function carica(...file) { const ctx = { window: {} }; for (const f of ['numeri.js', ...file]) vm.runInNewContext(leggi(f), ctx); return ctx.window; }
const senzaCommenti = f => leggi(f).split('\n').filter(r => !/^\s*\/\//.test(r)).join('\n');
const VIETATI = [/\bD\(\)/, /\bdocument\b/, /\blocalStorage\b/, /\bfetch\(/, /\btoday\(\)/, /new Date\(\)/, /Date\.now\(\)/, /Tesseract/, /pdfjs|getDocument/, /crypto/, /JSZip/, /https?:\/\//, /\$\(/, /console\./, /\bDB\./];
// righe di una busta inventata: ogni parola è un pezzo con la sua posizione, l'importo a destra
const pezzi = righe => righe.flatMap(([testo, importo], i) => { const y = 40 + i * 20; let x = 20;
  const out = testo.split(' ').map(t => { const p = { t, x0: x, x1: x + t.length * 6, y0: y, y1: y + 10 }; x += t.length * 6 + 4; return p; });
  if (importo) out.push({ t: importo, x0: 400, x1: 450, y0: y, y1: y + 10 }); return out; });

test.describe('45 · buste e copia in file puri', () => {
  test('B0 bustecalc.js e copiacalc.js si caricano da soli e non usano pagina, lettori, cifratura, rete, memoria o orologio', () => {
    const w = carica('pencalc.js', 'bustecalc.js', 'copiacalc.js');
    expect(Object.keys(w.BusteCalc).sort()).toEqual(['ALTRI_DATI', 'analizzaBusta', 'analizzaCedolino', 'formaBusta', 'formaParola', 'numIt', 'numeriIn', 'struttura', 'suggerisci', 'unisciNumeri']); // 51: forma della busta per l'assistenza
    expect(typeof w.CopiaCalc.pulisci).toBe('function');
    for (const f of ['bustecalc.js', 'copiacalc.js']) for (const v of VIETATI) expect(senzaCommenti(f), `${f}: ${v}`).not.toMatch(v);
  });

  test('B1 buste.js usa le regole di bustecalc.js; una busta inventata dà le voci giuste', () => {
    const w = carica('pencalc.js', 'bustecalc.js');
    const r = w.BusteCalc.analizzaBusta(pezzi([['CEDOLINO PAGA OTTOBRE 2026'], ['TOTALE COMPETENZE', '2.500,00'], ['TOTALE TRATTENUTE', '600,00'], ['NETTO DEL MESE', '1.900,00']]));
    expect([r.mese, r.lordo, r.trattenute, r.netto]).toEqual(['2026-10', 2500, 600, 1900]);
    const s = leggi('buste.js');
    expect(s).toMatch(/=\s?g\.BusteCalc;/);
    for (const n of ['function struttura', 'function analizzaBusta', 'function analizzaCedolino', 'function suggerisci', 'function unisciNumeri']) expect(s, n).not.toContain(n);
  });

  test('K1 copia: password, pulizia del file non fidato con l’ora data, voci cancellate, file attesi', () => {
    const C = carica('copiacalc.js').CopiaCalc;
    expect(['corta', 'aaaaaaaa', '12345678', 'abcdefgh', 'pane-vino-1'].map(p => C.controllaPassword(p))).toEqual(['corta', 'facile', 'facile', 'facile', '']);
    const vuoti = () => ({ impost: {}, eventi: {} });
    const o = C.parseSicuro('{"eventi":{"a":{"data":"2026-01-01","pid":"p","updatedAt":9e15},"b":{"data":3},"__proto__":{"x":1}},"sconosciuta":{"z":{}},"bancaImpronte":{"xyz":{"updatedAt":1},"' + 'a'.repeat(64) + '":{"updatedAt":5,"altro":1}}}');
    const d = C.pulisci(o, 1000, vuoti);
    expect(d.eventi).toEqual({ a: { data: '2026-01-01', pid: 'p', updatedAt: 1000 } }); // data nel futuro → l'ora data; voce rotta scartata
    expect(d.sconosciuta).toBeUndefined();
    expect(d.bancaImpronte).toEqual({ ['a'.repeat(64)]: { updatedAt: 5 } });
    let tipo = null; try { C.pulisci([], 1, vuoti); } catch (e) { tipo = e.tipo; } expect(tipo).toBe('rovinato');
    const n = C.conCancellate({ eventi: {} }, { eventi: { v: { data: '2026-01-02', pid: 'p', deletedAt: 3 } } }, 777);
    expect(n.eventi.v).toEqual({ data: '2026-01-02', pid: 'p', deleted: true, updatedAt: 777 });
    expect(C.fileAtteso({ buste: { 'l1|2026-10': { daCaricare: true } } }, 'l1|2026-10')).toBe(true);
    expect(C.fileAtteso({ buste: {} }, 'l1|2026-10')).toBe(false);
    expect([C.FORMATO, C.ITER]).toEqual([1, 600000]);
  });

  test('K2 copia.js usa copiacalc.js (stessi nomi di prima, l’ora e i dati vuoti dall’app)', () => {
    const s = leggi('copia.js');
    expect(s).toContain('const CC = g.CopiaCalc;');
    expect(s).toContain('CC.pulisci(o, Date.now(), emptyData)');
    expect(s).toContain('CC.conCancellate(nuovi, vecchi, Date.now())');
    for (const n of ['function controllaPassword', 'function conteggi', 'function fileAtteso', 'const RACCOLTE =']) expect(s, n).not.toContain(n);
  });

  test('N1 meseContoDi di entratecalc.js = quello di attivita.js', () => {
    const E = carica('entratecalc.js').EntrateCalc;
    const riga = fs.readFileSync(path.join(__dirname, 'dati', 'regole-45', 'righe.js'), 'utf8').split('\n'); // 46: le righe della 45 (ora in spesecalc.js)
    const prendi = p => riga.find(x => x.startsWith(p));
    const ctx = { window: {} };
    vm.runInNewContext(["const pad=n=>String(n).padStart(2,'0');", prendi('const RE_MESE='), prendi('const mesePrima='), prendi('window.meseContoDi=')].join('\n'), ctx);
    const A = ctx.window.meseContoDi;
    const mc = [undefined, null, 3, '', 'x', '2026-13', '2026-00', '2025-12', '2026-01', '2026-02', '2026-03', '2027-01'];
    for (const data of ['2026-01-15', '2026-02-01', '2026-03-31', '2027-01-01', '2026-12-31']) for (const m of mc) expect(E.meseContoDi(data, m), `${data} ${m}`).toBe(A(data, m));
  });
});
