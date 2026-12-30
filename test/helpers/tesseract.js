// 84: Tesseract 5.1.1 (motore e modelli inglese e italiano) è servito dal sito stesso, in soldirini/lib/tesseract (controllo esterno
// P4): le prove lo usano così com'è, senza pacchetti scaricati a parte e senza jsDelivr. serviTesseract tiene solo l'elenco dei file
// del lettore chiesti dalla pagina (percorso dentro il sito, per esempio /lib/tesseract/lingue/ita.traineddata.gz).
async function serviTesseract(ctx, richieste = []) {
  ctx.on('request', r => { const u = new URL(r.url()); if (/\/lib\/tesseract\//.test(u.pathname)) richieste.push(u.pathname); });
}
const mancanti = () => [];
module.exports = { serviTesseract, mancanti };
