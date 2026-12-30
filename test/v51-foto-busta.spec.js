// 51 · busta paga da foto (Ste, 17/12/2026: con la 49.2 la busta della compagna si legge ancora male). Le regole di lettura non
// sono cambiate da metà novembre (stessa busta finta letta da ogni versione); il problema sono le foto vere: ombra, luce non
// uniforme, sfocatura e foglio un po' storto. Ora la foto della busta si schiarisce come quella del cedolino e i pezzi letti
// con Tesseract si raddrizzano. Tesseract vero, solo in locale (test/.tesseract). SOLO DATI INVENTATI (D-089).
const { test, expect } = require('./helpers/prova');
const fs = require('fs'), path = require('path');
const { nuovoDispositivo } = require('./helpers/app');
const { sitoDaCommit } = require('./helpers/versione');
const { disegnaBustaFinta, fileDa } = require('./helpers/busta-finta');
const { serviTesseract, mancanti } = require('./helpers/tesseract');
const GIUSTI = { mese: '2026-10', lordo: 1235.2, trattenute: 230.76, netto: 1004.44, ferie: 78.64, rol: 24.22 };
// [pendenza in gradi, ombra (0-1), sfocatura (px a 1240), larghezza della foto]
const FOTO = [[0, 0.5, 0.5, 3000], [1, 0.5, 0.7, 3000], [-1.5, 1, 1, 4000], [0, 1, 1, 3000], [2.5, 1, 1, 4000]];
async function leggi(page, src) {
  return page.evaluate(async ([src, FOTO]) => {
    if (src) eval(src); const out = [];
    for (const [g, ombra, blur, w] of FOTO) {
      const im = new Image(); im.src = disegnaBustaFinta({ mese: 'nome' }); await im.decode();
      const H = Math.round(w * im.height / im.width) + 200, c = document.createElement('canvas'); c.width = w + 200; c.height = H; const x = c.getContext('2d');
      x.fillStyle = '#ddd'; x.fillRect(0, 0, c.width, c.height); x.save(); x.translate(c.width / 2, c.height / 2); x.rotate(g * Math.PI / 180);
      if (blur) x.filter = `blur(${blur * w / 1240}px)`; x.drawImage(im, -w / 2, -(H - 200) / 2, w, H - 200); x.restore(); x.filter = 'none';
      const gr = x.createLinearGradient(0, 0, c.width, c.height); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${0.35 * ombra})`); x.fillStyle = gr; x.fillRect(0, 0, c.width, c.height);
      const r = Buste.analizzaBusta(await Buste.testoBusta(fileDa(c.toDataURL('image/jpeg', 0.85), 'foto.jpg'))); delete r.testo; out.push(r);
    }
    return out; }, [src, FOTO]);
}
const conta = R => R.reduce((a, r) => a + Object.keys(GIUSTI).filter(k => r[k] === GIUSTI[k]).length, 0);

test('foto della busta in ombra, sfocata o un po’ storta: le voci si trovano, mai sbagliate; la 49.2 ne perdeva molte', async ({ browser }) => {
  const manca = mancanti();
  test.skip(manca.length > 0, 'pacchetti di Tesseract non scaricati (vedi test/LEGGIMI.md): ' + manca.join(', '));
  test.setTimeout(400000);
  const { ctx, page, errori } = await nuovoDispositivo(browser, { telefono: false }); await serviTesseract(ctx, []);
  await page.evaluate(([a, b]) => { eval('window.disegnaBustaFinta=' + a); eval('window.fileDa=' + b); }, [disegnaBustaFinta.toString(), fileDa.toString()]);
  const ora = await leggi(page, null);
  ora.forEach((r, i) => { for (const k of ['lordo', 'trattenute', 'netto']) expect(r[k], `foto ${FOTO[i]} ${k}`).toBe(GIUSTI[k]); // le tre voci principali sempre
    for (const k of Object.keys(GIUSTI)) if (r[k] != null) expect(r[k], `foto ${FOTO[i]} ${k}`).toBe(GIUSTI[k]); });
  const prima = sitoDaCommit('1f58efb', 'SOLDIRINI_49_2');
  if (prima.sito) { // la 49.2 (sul telefono di Ste) sulle stesse foto
    const src = ['bustecalc.js', 'buste.js'].map(f => fs.readFileSync(path.join(prima.sito, f), 'utf8')).join('\n;\n')
      // 84: Tesseract ora è nel sito e la CSP non lascia più jsDelivr: il codice della 49.2 legge con gli stessi file, presi dal sito
      .replace("'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js'", "'lib/tesseract/tesseract.min.js'")
      .replace('{langPath:`https://cdn.jsdelivr.net/npm/@tesseract.js-data/${lingua}@1.0.0/4.0.0_best_int`,', "{workerPath:new URL('lib/tesseract/worker.min.js',location.href).href,corePath:new URL('lib/tesseract/core',location.href).href,langPath:new URL('lib/tesseract/lingue',location.href).href,");
    const vec = await leggi(page, src);
    expect(conta(ora)).toBeGreaterThan(conta(vec) + 5);
  }
  expect(errori).toEqual([]);
});
