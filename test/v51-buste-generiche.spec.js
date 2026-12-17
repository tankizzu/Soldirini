// 51 · lettore generico della busta paga (Ste, 17/12/2026: «deve leggere qualsiasi busta»). Regole dalla ricerca di 07
// (consegne/07-forme-buste-paga.md §5): più nomi per ogni voce, riquadri con i numeri sotto, colonne al contrario (NoiPA),
// progressivi dell'anno, conguagli e trattenute stampate a parte, numeri negativi e ore «hh:mm», controlli con i conti.
// Buste INVENTATE in quattro forme (helpers/buste-generiche.js), lette come pezzi, come PDF e come foto. SOLO DATI INVENTATI (D-089).
const { test, expect } = require('./helpers/prova');
const fs = require('fs'), path = require('path');
const { nuovoDispositivo } = require('./helpers/app');
const { sitoDaCommit } = require('./helpers/versione');
const { BUSTE, pezziDi, disegnaGenerica, pdfGenerica } = require('./helpers/buste-generiche');
const { fileDa } = require('./helpers/busta-finta');
const { serviTesseract, mancanti } = require('./helpers/tesseract');
const leggi = (page, pezzi) => page.evaluate(p => { const r = Buste.analizzaBusta(p); delete r.testo; return r; }, pezzi);
const conta = (r, att) => Object.keys(att).filter(k => r[k] === att[k]).length;

test.describe('51 · buste di forme diverse (pezzi inventati)', () => {
  for (const [nome, [b, att]] of Object.entries(BUSTE)) test(`forma ${nome}: tutte le voci`, async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { telefono: false });
    expect(await leggi(page, pezziDi(b))).toEqual(expect.objectContaining(att));
    expect(errori).toEqual([]);
  });

  test('la 51 prima del lettore generico (6bcbe1b) leggeva meno voci e in F3/F4 dava valori sbagliati', async ({ browser }) => {
    const prima = sitoDaCommit('6bcbe1b', 'SOLDIRINI_51_PRIMA');
    test.skip(!prima.sito, 'versione di prima non disponibile');
    const { page } = await nuovoDispositivo(browser, { telefono: false });
    const src = fs.readFileSync(path.join(prima.sito, 'bustecalc.js'), 'utf8');
    const R = await page.evaluate(([src, B]) => { const g = {}; new Function('window', 'globalThis', src)(g, g);
      return Object.fromEntries(Object.entries(B).map(([n, pz]) => { const r = g.BusteCalc.analizzaBusta(pz); delete r.testo; return [n, r]; })); },
    [src, Object.fromEntries(Object.entries(BUSTE).map(([n, [b]]) => [n, pezziDi(b)]))]);
    let prima_ = 0, ora = 0;
    for (const [n, [b, att]] of Object.entries(BUSTE)) { prima_ += conta(R[n], att); ora += conta(await leggi(page, pezziDi(b)), att); }
    expect(ora).toBe(Object.values(BUSTE).reduce((a, [, att]) => a + Object.keys(att).length, 0));
    expect(prima_).toBeLessThan(ora - 10);
    expect(R.F3.trattenute).toBe(312.48); // prima: «TOTALE RITENUTE FISCALI…» preso per il totale delle trattenute
    expect(R.F4.netto).toBe(1857.7);      // prima: netto ricalcolato dai TOTALI, che non comprendono contributi e IRPEF
  });

  test('riquadro vuoto: il numero del riquadro accanto non si prende', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { telefono: false });
    const [F2] = BUSTE.F2; const senza = pezziDi(F2.filter(([t, , y]) => !(t === '196,94' && y === 455)));
    const r = await leggi(page, senza);
    expect([r.contribLav, r.imponibilePrev, r.netto]).toEqual([null, 2143, 1646]); // prima del 51: 1.946,06 (imponibile fiscale) e poi scartato
  });

  test('progressivi dell\'anno: le stesse etichette nel riquadro PROGRESSIVI non contano per il mese', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { telefono: false });
    const [F2] = BUSTE.F2; // senza il riquadro del mese restano solo i progressivi: le voci restano vuote, mai quelle dell'anno
    const soloAnno = pezziDi(F2.filter(([, , y]) => y < 290 || y > 470));
    const r = await leggi(page, soloAnno);
    expect([r.netto, r.imponibilePrev, r.contribLav]).toEqual([null, null, null]);
  });

  test('netto che non torna: con contributi, IRPEF e conguaglio a parte vale il netto stampato; se non si capisce, vuoti', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { telefono: false });
    const [F4] = BUSTE.F4;
    // senza il conguaglio la differenza non si spiega: netto e trattenute vuoti (bordo rosso), mai 1.857,70
    let r = await leggi(page, pezziDi(F4.filter(([t]) => !/CONGUAGLIO|125,40/.test(t))));
    expect([r.lordo, r.trattenute, r.netto]).toEqual([1900, null, null]);
    // netto illeggibile e trattenute più piccole dei contributi: niente netto ricalcolato
    r = await leggi(page, pezziDi(F4.map(c => c[0] === '1.571,64' ? ['1.57164', ...c.slice(1)] : c)));
    expect([r.lordo, r.trattenute, r.netto]).toEqual([1900, null, null]);
  });

  test('numeri: meno in coda o tra parentesi, ultimo separatore per i centesimi, ore «hh:mm», centesimi anche con gli spazi', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { telefono: false });
    const n = await page.evaluate(() => { const { numero } = BusteCalc.struttura([]); return ['125,40-', '(125,40)', '-125,40', '1.234.56', '1,234,56', '1.234,56', '€1.234,56', '1.234,56EUR', '47:30', '12:00', '1.234'].map(numero); });
    expect(n).toEqual([-125.4, -125.4, -125.4, 1234.56, 1234.56, 1234.56, 1234.56, 1234.56, 47.5, 12, 1234]);
    const c = await page.evaluate(() => { const { conCentesimi } = BusteCalc.struttura([]); return ['1. 234, 50', '(125,40)', '1.234,56 EUR', '1.23500', '1004'].map(t => conCentesimi({ t })); });
    expect(c).toEqual([true, true, true, false, false]);
    // trattenute più grandi del lordo: nessun netto ricalcolato negativo
    const r = await leggi(page, pezziDi([['TOTALE COMPETENZE', 60, 100], ['500,00', 600, 100, true], ['TOTALE TRATTENUTE', 60, 140], ['700,00', 600, 140, true]]));
    expect([r.lordo, r.trattenute, r.netto]).toEqual([500, 700, null]);
  });

  test('mese: abbreviato, «2026/11» vicino all\'etichetta, periodo DAL…AL di un mese intero', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { telefono: false });
    const riga = (y, t) => pezziDi([[t, 60, y]]);
    const mese = async (...rr) => (await leggi(page, rr.flat())).mese;
    expect(await mese(riga(100, 'MESE DI SETT. 2026'))).toBe('2026-09');
    expect(await mese(riga(100, 'MESE/ANNO 2026/11'))).toBe('2026-11');
    expect(await mese(riga(100, 'PERIODO PAGA'), riga(130, 'DAL 01/02/2026 AL 28/02/2026'))).toBe('2026-02');
    expect(await mese(riga(100, 'PERIODO PAGA'), riga(130, 'DAL 01/02/2026 AL 15/02/2026'))).toBeNull();
    expect(await mese(riga(100, 'RIF. 2026/11'))).toBeNull(); // «2026/11» lontano dall'etichetta del mese non vale
    expect(await mese(riga(100, 'DATA ASSUNZIONE 03/02/2021'))).toBeNull();
  });
});

test.describe('51 · buste di forme diverse da PDF e da foto', () => {
  test('PDF con il testo: tutte le voci in tutte le forme', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { telefono: false });
    await page.addScriptTag({ url: 'lib/pdf-lib.min.js' }); await page.evaluate(a => { eval('window.pdfGenerica=' + a); }, pdfGenerica.toString());
    for (const [nome, [b, att]] of Object.entries(BUSTE)) {
      const r = await page.evaluate(async b => { const r = Buste.analizzaBusta(await Buste.testoBusta(await pdfGenerica(b))); delete r.testo; return r; }, b);
      expect(r, nome).toEqual(expect.objectContaining(att));
    }
    expect(errori).toEqual([]);
  });

  test('foto (Tesseract, solo in locale): storte, in ombra e sfocate; le voci lette sono giuste, mai un valore sbagliato', async ({ browser }) => {
    const manca = mancanti();
    test.skip(manca.length > 0, 'pacchetti di Tesseract non scaricati (vedi test/LEGGIMI.md): ' + manca.join(', '));
    test.setTimeout(400000);
    const { ctx, page, errori } = await nuovoDispositivo(browser, { telefono: false }); await serviTesseract(ctx, []);
    await page.evaluate(([a, b]) => { eval('window.disegnaGenerica=' + a); eval('window.fileDa=' + b); }, [disegnaGenerica.toString(), fileDa.toString()]);
    // [pendenza in gradi, ombra (0-1), sfocatura (px a 1240), larghezza della foto]
    const FOTO = [[2.5, 1, 1, 4000], [-1.5, 1, 1, 4000], [0, 0.5, 0.5, 3000], [1, 1, 0.7, 3000]];
    let giuste = 0, tutte = 0;
    for (const [nome, [b, att]] of Object.entries(BUSTE)) for (const f of FOTO) {
      const r = await page.evaluate(async ([b, [g, ombra, blur, w]]) => {
        const im = new Image(); im.src = disegnaGenerica(b); await im.decode(); const H = Math.round(w * im.height / im.width) + 200;
        const c = document.createElement('canvas'); c.width = w + 200; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#ddd'; x.fillRect(0, 0, c.width, c.height);
        x.save(); x.translate(c.width / 2, c.height / 2); x.rotate(g * Math.PI / 180); x.filter = `blur(${blur * w / 1240}px)`; x.drawImage(im, -w / 2, -(H - 200) / 2, w, H - 200); x.restore(); x.filter = 'none';
        const gr = x.createLinearGradient(0, 0, c.width, c.height); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${0.35 * ombra})`); x.fillStyle = gr; x.fillRect(0, 0, c.width, c.height);
        const r = Buste.analizzaBusta(await Buste.testoBusta(fileDa(c.toDataURL('image/jpeg', 0.85), 'foto.jpg'))); delete r.testo; return r; }, [b, f]);
      for (const k of Object.keys(att)) { tutte++; if (r[k] === att[k]) giuste++;
        else if (r[k] != null) expect(r[k], `${nome} ${f} ${k}`).toBe(att[k]); } // mai un valore sbagliato: giusto o vuoto
    }
    expect(giuste / tutte).toBeGreaterThan(0.9); // il 17/12/2026: 140 su 144 (le altre 4 vuote: virgola persa nella foto)
    expect(errori).toEqual([]);
  });
});
