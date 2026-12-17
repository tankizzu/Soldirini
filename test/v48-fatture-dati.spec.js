// 48 · F6 dell'app nativa: la lettura e lo stato delle fatture (clienti, fatture, note di credito; annullata, scartata, aperta,
// contata, incasso, da incassare, mesi occupati, incassi dell'anno) sono in un file puro, fattdati.js, usato da fatture.js e
// domani dall'app nativa. Qui: 1) il file si carica in Node da solo; 2) su molti dati inventati (D-089) legge come fatture.js della 47
// (dati/regole-47/fatture.js); 3) nella pagina Fatture e «Per il commercialista» danno gli stessi risultati di FattDati.
const { test, expect } = require('./helpers/prova');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { SITO } = require('./helpers/google-finto');
const { nuovoDispositivo, avviata } = require('./helpers/app');

const leggi = f => fs.readFileSync(path.join(SITO, f), 'utf8');
const pad = n => String(n).padStart(2, '0');

function seme(s) { return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function dati(R) {
  const int = (a, b) => a + Math.floor(R() * (b - a + 1)), uno = L => L[int(0, L.length - 1)], soldi = (a, b) => Math.round((a + R() * (b - a)) * 100) / 100;
  const data = () => R() < 0.04 ? uno(['', '2026-02-30', 'x']) : `${int(2025, 2026)}-${pad(int(1, 12))}-${pad(int(1, 28))}`;
  const ym = () => `${int(2025, 2026)}-${pad(int(1, 12))}`;
  const cliente = i => ({ id: 'c' + i, tipo: uno(['azienda', 'persona', 'estero', 'x']), nome: uno(['Cliente prova', 'Ditta finta', '', 'Studio finto']), piva: uno(['', '01234567897', '12345']), cf: uno(['', 'RSSMRA80A01H501U']),
    via: 'Via finta 2', cap: uno(['00100', '1']), comune: 'Città finta', prov: uno(['RM', 'x']), naz: uno(['IT', 'DE', '']), ...(R() < 0.1 ? { deleted: true } : {}), updatedAt: 1 });
  const d = { clienti: {}, fatture: {} };
  for (let i = int(0, 4); i > 0; i--) d.clienti['c' + i] = cliente(i);
  const ids = [];
  for (let i = int(0, 14); i > 0; i--) {
    const id = 'f' + i; ids.push(id);
    const tipoDoc = uno(['copia-cortesia', 'copia-cortesia', 'pro-forma', 'fattura', 'fattura-carta', 'nota-credito', 'boh']);
    const stato = uno(['bozza', 'emessa', 'emessa', 'pagata', 'pagata', 'scartata', 'x']);
    const tot = soldi(50, 3000);
    const f = { anno: int(2025, 2026), numero: uno([i, i, '', 0, 'x']), data: data(), tipoDoc, stato, cliente: cliente(i), pid: uno(['', 'p1', 'p2']), mesi: R() < 0.6 ? [ym(), ...(R() < 0.3 ? [ym()] : [])] : [],
      righe: [{ desc: 'Lezioni di prova', q: int(1, 10), prezzo: soldi(10, 100) }], regole: { rivalsa: R() < 0.5, bollo: R() < 0.8, prev: uno(['gs', 'art', 'com', 'cassa', 'x']) },
      totali: R() < 0.1 ? { totale: 'rotto' } : { compenso: tot, rivalsa: 0, imponibile: tot, bollo: 2, totale: tot + 2, bolloDaVersare: uno([0, 2]), ...(R() < 0.3 ? { ricevuto: soldi(10, tot) } : {}) },
      dataIncasso: R() < 0.6 ? data() : '', collegata: R() < 0.2 ? uno(ids) || '' : '', createdAt: i, updatedAt: i, ...(R() < 0.08 ? { deleted: true } : {}) };
    if (tipoDoc === 'fattura') { f.numTesto = uno(['', 'A' + i, i + '/2026']); f.trattenute = R() < 0.4 ? [{ tipo: 'RT01', importo: soldi(5, 200) }] : []; f.acconto = R() < 0.2; }
    if (tipoDoc === 'pro-forma') { f.serie = 'PF'; if (R() < 0.5) f.ricevuto = soldi(10, tot); f.pagamentoEntro = data(); }
    if (tipoDoc === 'nota-credito') { f.forma = uno(['copia', 'all', 'carta']); f.numTesto = uno(['N' + i, '']); f.rif = uno(ids) || ''; f.effetto = uno(['c1', 'c2']); f.totali = { compenso: -tot, rivalsa: 0, totale: uno([-tot, tot]), bolloDaVersare: uno([0, 2]) }; }
    if (stato === 'scartata' || stato === 'pagata') if (R() < 0.4) f.dataScarto = data();
    if (R() < 0.15) f.allegato = { tipo: uno(['xml', 'p7m', 'pdf', 'x']), id: 'abc' + i, link: uno(['https://drive.google.com/x', 'http://altro']) };
    d.fatture[id] = f;
  }
  return { d, oggi: `${int(2025, 2026)}-${pad(int(1, 12))}-${pad(int(1, 28))}`, attiva: R() < 0.8 };
}

function mondi(x) {
  const ctx = { window: null, D: () => x.d, today: () => x.oggi, $: () => null, render() { }, document: { addEventListener() { } }, Piva: { attiva: () => x.attiva } };
  ctx.window = ctx;
  for (const f of ['numeri.js', 'fattcalc.js']) vm.runInNewContext(leggi(f), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'dati', 'regole-47', 'fatture.js'), 'utf8'), ctx);
  const n = { window: null }; n.window = n;
  for (const f of ['numeri.js', 'fattcalc.js', 'fattdati.js']) vm.runInNewContext(leggi(f), n);
  return { V: ctx.Fatture, N: n.FattDati.crea({ d: x.d, oggi: x.oggi, attive: () => x.attiva }) };
}
const j = v => JSON.parse(JSON.stringify(v === undefined ? null : v, (k, v) => v instanceof Set ? [...v].sort() : v));

test.describe('48 · lettura e stato delle fatture in un file puro', () => {
  test('P0 si carica in Node senza pagina e non usa pagina, dati dell’app, memoria o orologio', () => {
    const w = { window: {} }; for (const f of ['numeri.js', 'fattcalc.js', 'fattdati.js']) vm.runInNewContext(leggi(f), w);
    const F = w.window.FattDati.crea({ d: {}, oggi: '2026-12-16', attive: () => true });
    for (const f of ['vive', 'incasso', 'annullata', 'coperto', 'incassiAnno']) expect(typeof F[f], f).toBe('function');
    const s = leggi('fattdati.js').split('\n').filter(r => !/^\s*\/\//.test(r)).join('\n');
    for (const vietato of [/\bD\(\)/, /\bdocument\b/, /\blocalStorage\b/, /\bfetch\(/, /new Date\(\)/, /Date\.now\(\)/, /\$\(/, /\bwindow\.\w/, /\bDB\./])
      expect(s, String(vietato)).not.toMatch(vietato);
    const fa = leggi('fatture.js'); for (const n of ['function leggiFattura', 'function leggiNota', 'function coperte', 'function incasso']) expect(fa, n).not.toContain(n);
    for (const f of ['archivio.js', 'sw.js']) { const t = leggi(f); expect(t.indexOf("'fattdati.js'"), f).toBeGreaterThan(t.indexOf("'fattcalc.js'")); expect(t.indexOf("'fattdati.js'")).toBeLessThan(t.indexOf("'fatture.js'")); }
  });

  test('U1 su 300 gruppi di dati inventati legge come fatture.js della 47', () => {
    const R = seme(20261217); let confronti = 0, vive = 0, aperte = 0;
    for (let n = 0; n < 300; n++) {
      const x = dati(R); const { V, N } = mondi(x);
      for (const k of ['tutte', 'vive', 'clienti', 'coperte', 'totDaInc', 'chiaviContate']) { expect(j(N[k]()), `${n} ${k}`).toEqual(j(V[k]())); confronti++; }
      for (const id of Object.keys(x.d.clienti)) expect(j(N.cliente(id))).toEqual(j(V.cliente(id)));
      const L = V.vive(); vive += L.length;
      for (const f of L) {
        for (const k of ['nome', 'titolo', 'tipoTesto', 'annullata', 'notaDi', 'scartata', 'entroScarto', 'copiaDi', 'aperta', 'contata', 'chiavi', 'incasso', 'pf', 'nota', 'carta', 'allegata'])
          expect(j(N[k](f)), `${n} ${f.id} ${k}`).toEqual(j(V[k](f)));
        for (const e of ['c1', 'c2']) expect(j(N.noteDi(f, e))).toEqual(j(V.noteDi(f, e)));
        if (V.aperta(f)) aperte++; confronti += 18;
      }
      for (const id of Object.keys(x.d.fatture)) { expect(j(N.fattura(id))).toEqual(j(V.fattura(id))); expect(j(N.leggiFattura(id, x.d.fatture[id]))).toEqual(j(V.leggiFattura(id, x.d.fatture[id]))); }
      for (const pid of ['p1', 'p2']) expect(j(N.mesiOccupati(pid))).toEqual(j(V.mesiOccupati(pid)));
      for (const y of [2025, 2026]) expect(j(N.incassiAnno(y))).toEqual(j(V.incassiAnno(y)));
      for (const k of ['p1|2026-03|o', 'p2|2025-11|o']) expect(N.coperto(k)).toBe(V.coperto(k));
    }
    expect(confronti).toBeGreaterThan(5000); expect(vive).toBeGreaterThan(500); expect(aperte).toBeGreaterThan(100);
  });

  test('U2 leggere non crea raccolte nei dati', () => {
    const w = { window: {} }; for (const f of ['numeri.js', 'fattcalc.js', 'fattdati.js']) vm.runInNewContext(leggi(f), w);
    const d = {}; const F = w.window.FattDati.crea({ d, oggi: '2026-12-16', attive: () => true });
    F.vive(); F.clienti(); F.totDaInc(); F.coperto('p|2026-01|o'); F.incassiAnno(2026); F.fattura('x'); F.cliente('x');
    expect(Object.keys(d)).toEqual([]);
  });

  test('C1 nella pagina le fatture sono quelle di FattDati sugli stessi dati', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: '2026-12-16T10:00:00' }); await avviata(page); await page.waitForFunction(() => window.Fatture && window.FattDati);
    const r = await page.evaluate(() => {
      const d = D();
      d.fatture = { a: { anno: 2026, numero: 1, data: '2026-03-10', tipoDoc: 'copia-cortesia', stato: 'emessa', cliente: { id: 'c', tipo: 'persona', nome: 'Cliente prova' }, pid: 'P1', mesi: ['2026-02'],
        righe: [{ desc: 'Lezioni', q: 4, prezzo: 50 }], regole: { rivalsa: false, bollo: true, prev: 'gs' }, totali: { compenso: 200, rivalsa: 0, imponibile: 200, bollo: 2, totale: 202, bolloDaVersare: 2 }, createdAt: 1, updatedAt: 1 },
      b: { anno: 2026, numero: 2, data: '2026-05-10', tipoDoc: 'copia-cortesia', stato: 'pagata', dataIncasso: '2026-06-01', cliente: { id: 'c', tipo: 'persona', nome: 'Cliente prova' }, pid: 'P1', mesi: ['2026-04'],
        righe: [{ desc: 'Lezioni', q: 2, prezzo: 50 }], regole: { rivalsa: false, bollo: false, prev: 'gs' }, totali: { compenso: 100, rivalsa: 0, imponibile: 100, bollo: 0, totale: 100, bolloDaVersare: 0 }, createdAt: 2, updatedAt: 2 } };
      changed();
      const F = FattDati.crea({ d, oggi: today(), attive: () => Fatture.attive() });
      return { pag: [Fatture.vive(), Fatture.incassiAnno(2026), Fatture.mesiOccupati('P1'), Fatture.vive().map(Fatture.incasso)], puro: [F.vive(), F.incassiAnno(2026), F.mesiOccupati('P1'), F.vive().map(F.incasso)] };
    });
    expect(JSON.stringify(r.pag)).toBe(JSON.stringify(r.puro)); expect(r.pag[0].length).toBe(2);
    expect(errori).toEqual([]);
  });
});
