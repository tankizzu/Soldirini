// 49.2 · la busta paga legge di nuovo ESATTAMENTE come nella 48; le novità della 49 (lettore italiano, foto schiarita e raddrizzata,
// virgola letta come punto) restano solo per il cedolino della pensione. Segnalazione di Ste del 17/12/2026: dopo la 49 la busta
// vera non si leggeva più bene, sia da foto sia da PDF. SOLO DATI INVENTATI (D-089).
const { test, expect } = require('./helpers/prova');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { nuovoDispositivo } = require('./helpers/app');
const { SITO } = require('./helpers/google-finto');
const { sitoDaCommit } = require('./helpers/versione');
const { creaAlapagwin } = require('./helpers/busta-alapagwin');
const { disegnaBustaFinta, fileDa } = require('./helpers/busta-finta');
const { serviTesseract, mancanti } = require('./helpers/tesseract');
const BASE_48 = '0f20822';
const carica = dir => { const ctx = { window: {} }; for (const f of ['numeri.js', 'pencalc.js', 'bustecalc.js']) vm.runInNewContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx); return ctx.window.BusteCalc; };
const senza = r => { const x = Object.assign({}, r); delete x.testo; return x; };
// pezzi di una busta come li dà una foto storta (pendenza g gradi) o con la virgola letta come punto: la 49 li raddrizzava anche qui
const storta = (g, netto = '1.900,00') => { const t = Math.tan(g * Math.PI / 180), out = [];
  [['CEDOLINO PAGA OTTOBRE 2026'], ['TOTALE COMPETENZE', '2.500,00'], ['TOTALE TRATTENUTE', '600,00'], ['CONTRIBUTI INPS', '229,75'], ['NETTO DEL MESE', netto]].forEach(([testo, imp], i) => {
    const y = 40 + i * 22; let x = 20;
    for (const w of testo.split(' ')) { out.push({ t: w, x0: x, x1: x + w.length * 7, y0: y + x * t, y1: y + 10 + x * t }); x += w.length * 7 + 5; }
    if (imp) out.push({ t: imp, x0: 420, x1: 470, y0: y + 420 * t, y1: y + 10 + 420 * t }); });
  return out; };

test.describe('49.2 · busta paga come nella 48', () => {
  test('regole: su PDF finti e foto storte la busta dà le stesse voci della 48; il cedolino resta come nella 49', async ({ browser }) => {
    const prima = sitoDaCommit(BASE_48, 'SOLDIRINI_48');
    test.skip(!prima.sito, prima.motivo);
    const V = carica(prima.sito), N = carica(SITO);
    const { page, errori } = await nuovoDispositivo(browser, { telefono: false });
    let n = 0;
    for (const v of [{}, { formaVera: true }, { paroleSeparate: true }, { fiscaleInAlto: true }, { nettoSotto: true }, { formaVera: true, paroleSeparate: true, fiscaleInAlto: true }]) {
      const b64 = await creaAlapagwin(page, v);
      const pezzi = await page.evaluate(async b64 => { const s = atob(b64); const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return Buste.testoBusta(new File([a], 'b.pdf', { type: 'application/pdf' })); }, b64);
      expect(senza(N.analizzaBusta(pezzi)), JSON.stringify(v)).toEqual(senza(V.analizzaBusta(pezzi))); n++;
    }
    for (const g of [-4, -2, -1, 0, 1, 2, 4]) { const p = storta(g); expect(senza(N.analizzaBusta(p)), `${g}°`).toEqual(senza(V.analizzaBusta(p))); n++; }
    for (const netto of ['1.900.00', '1,900,00']) { const p = storta(0, netto); expect(senza(N.analizzaBusta(p)), netto).toEqual(senza(V.analizzaBusta(p))); n++; }
    expect(n).toBe(15);
    // il cedolino tiene le novità della 49: con 3° di pendenza la 48 perdeva la pensione lorda, la 49.2 no
    const t = Math.tan(3 * Math.PI / 180), ced = [];
    const riga = (lab, val, y) => { let x = 60; for (const w of lab.split(' ')) { ced.push({ t: w, x0: x, x1: x + w.length * 18, y0: y + x * t, y1: y + 30 + x * t, ocr: 1 }); x += w.length * 18 + 14; }
      if (val) ced.push({ t: val, x0: 1700, x1: 1850, y0: y + 1700 * t, y1: y + 30 + 1700 * t, ocr: 1 }); };
    riga('CEDOLINO DELLA PENSIONE RATA DI MARZO 2026', '', 20); riga('PENSIONE LORDA', '1.480,32', 100); riga('TRATTENUTE IRPEF', '201,17', 160); riga('IMPORTO NETTO DEL PAGAMENTO', '1.251,10', 220);
    expect(N.analizzaCedolino(ced).pensioneLorda).toBe(1480.32);
    expect(V.analizzaCedolino(ced).pensioneLorda).not.toBe(1480.32);
    expect(errori).toEqual([]);
  });

  test('lettore: la foto della busta usa il modello inglese, quella del cedolino il modello italiano (Tesseract vero, solo in locale)', async ({ browser }) => {
    const manca = mancanti();
    test.skip(manca.length > 0, 'pacchetti di Tesseract non scaricati (vedi test/LEGGIMI.md): ' + manca.join(', '));
    test.setTimeout(240000);
    const { ctx, page, errori } = await nuovoDispositivo(browser, { telefono: false }); const richieste = []; await serviTesseract(ctx, richieste);
    const leggi = (ced) => page.evaluate(async ([a, b, ced]) => { eval(a); eval(b); return (await Buste.testoBusta(fileDa(disegnaBustaFinta({ mese: 'nome' }), 'b.png'), null, ced)).length; }, [disegnaBustaFinta.toString(), fileDa.toString(), ced]);
    expect(await leggi(false)).toBeGreaterThan(15);
    const lingue = () => [...new Set(richieste.map(u => (u.match(/\/lingue\/(\w+)\.traineddata/) || [])[1]).filter(Boolean))];
    expect(lingue()).toEqual(['eng']);
    expect(await leggi(true)).toBeGreaterThan(15);
    expect(lingue()).toEqual(['eng', 'ita']);
    // pensione.js passa sempre «cedolino», stipendio.js mai
    const s = f => fs.readFileSync(path.join(SITO, f), 'utf8');
    expect(s('pensione.js').match(/Buste\.testoBusta\([^)]*\)/g)).toEqual(['Buste.testoBusta(file,prog,true)', 'Buste.testoBusta(f,prog,true)']);
    for (const c of s('stipendio.js').match(/Buste\.testoBusta\([^)]*\)/g)) expect(c).not.toMatch(/true/);
    expect(errori).toEqual([]);
  });
  test('PDF con il testo: niente raddrizzamento, nemmeno per il cedolino (la 49 a volte credeva storto un foglio dritto)', async () => {
    const prima = sitoDaCommit('4346fa6', 'SOLDIRINI_49');
    test.skip(!prima.sito, prima.motivo);
    const V49 = carica(prima.sito), N = carica(SITO);
    // fogli dritti inventati, con righe un po' irregolari come nei PDF (caratteri di altezze diverse sulla stessa riga)
    let seme = 7; const R = () => { seme = (seme * 16807) % 2147483647; return seme / 2147483647; };
    const foglio = () => { const P = [], righe = 10 + Math.floor(R() * 50), dy = 8 + R() * 10, col = []; let x = 20; while (x < 560) { col.push(x); x += 30 + R() * 120; }
      for (let r = 0; r < righe; r++) { const b = 60 + r * dy + (R() < 0.2 ? R() * 4 : 0); for (const c of col) { if (R() < 0.55) continue; const h = 5 + Math.floor(R() * 6), y1 = b + (R() < 0.5 ? 0 : R() * 2);
        P.push({ t: (Math.floor(R() * 900) + 100) + ',' + String(Math.floor(R() * 90) + 10), x0: c, x1: c + 10 + R() * 60, y0: y1 - h, y1 }); } }
      return P; };
    const righe = (B, P, ced) => B.struttura(P, ced).righe.map(r => r.el.map(p => p.t).join(' '));
    let spostati49 = 0;
    for (let k = 0; k < 1500; k++) { const P = foglio();
      expect(righe(N, P, true)).toEqual(righe(N, P, false)); // dalla 49.2: dritto resta dritto
      if (JSON.stringify(righe(V49, P)) !== JSON.stringify(righe(N, P, false))) spostati49++; }
    expect(spostati49).toBeGreaterThan(0); // nella 49 qualche foglio dritto veniva «raddrizzato» e le righe cambiavano
  });
});
