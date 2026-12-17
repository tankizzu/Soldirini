// 51 · buste paga INVENTATE nelle forme della ricerca di 07 (consegne/07-forme-buste-paga.md §1 e §5 punto 7).
// TUTTI I DATI SONO DI FANTASIA (D-089): aziende, nomi, importi e date. Nessun valore viene da una busta vera.
// Ogni busta è un elenco di scritte [testo, x, y, destra?] su un foglio largo 1240 (y dall'alto, altezza del testo 20):
// la stessa busta diventa «pezzi» (come li dà la lettura), un PDF con il testo (pdf-lib) o un'immagine da fotografare.
const D = true; // importo allineato a destra: x è il bordo destro

// F1 «etichetta e numero sulla stessa riga» (stile Zucchetti/Inaz, 07 §1): nomi nuovi (ELEMENTI POSITIVI/NEGATIVI, IMP. INPS,
// CONTRIBUTO IVS), mese abbreviato «NOV 2026», arrotondamenti vicino al netto, ferie con RES. A.P. / FRUITO / RIMANENZA, P.A.R., BANCA ORE
const F1 = [
  ['ESEMPIO MECCANICA SRL', 60, 60], ['CEDOLINO PAGA', 900, 60],
  ['DIPENDENTE BIANCHI LUCA', 60, 110], ['MESE DI', 720, 110], ['NOV 2026', 840, 110],
  ['DATA ASSUNZIONE 03/02/2021', 60, 150], ['LIVELLO 4', 720, 150],
  ['TOTALE ELEMENTI POSITIVI', 60, 300], ['1.687,45', 1150, 300, D],
  ['TOTALE ELEMENTI NEGATIVI', 60, 340], ['372,18', 1150, 340, D],
  ['ARR. PRECEDENTE', 60, 380], ['0,35', 1150, 380, D],
  ['ARR. ATTUALE', 60, 420], ['0,62', 1150, 420, D],
  ['NETTO A PAGARE', 60, 470], ['1.315,00', 1150, 470, D],
  ['IMP. INPS', 60, 540], ['1.687,00', 500, 540, D], ['CONTRIBUTO IVS', 620, 540], ['155,04', 1150, 540, D],
  ['RES. A.P.', 300, 620], ['MATURATO', 470, 620], ['FRUITO', 640, 620], ['RIMANENZA', 780, 620],
  ['FERIE GG', 60, 660], ['4,50', 400, 660, D], ['20,83', 570, 660, D], ['8,00', 730, 660, D], ['17,33', 900, 660, D],
  ['P.A.R. ORE', 60, 700], ['10,00', 400, 700, D], ['58,00', 570, 700, D], ['20,00', 730, 700, D], ['48,00', 900, 700, D],
  ['EX FEST. ORE', 60, 740], ['0,00', 400, 740, D], ['24,00', 570, 740, D], ['8,00', 730, 740, D], ['16,00', 900, 740, D],
  ['BANCA ORE', 60, 780], ['5,00', 400, 780, D], ['0,00', 570, 780, D], ['0,00', 730, 780, D], ['5,00', 900, 780, D],
];
const F1_ATT = { mese: '2026-11', lordo: 1687.45, trattenute: 372.18, netto: 1315, ferie: 17.33, unita: 'giorni', rol: 48, exfest: 16, imponibilePrev: 1687, contribLav: 155.04 };

// F2 «riquadri: etichette sopra, numeri sotto» (stile ADP/Zucchetti, 07 §1): periodo DAL…AL, riquadro dei PROGRESSIVI con le
// stesse etichette (anche NETTO), ferie con RESIDUO A.P. / GODUTO / SALDO e ore scritte «47:30»
const F2 = [
  ['SERVIZI ESEMPIO SPA', 60, 60],
  ['PERIODO DI RETRIBUZIONE', 60, 110], ['DAL 01/11/2026 AL 30/11/2026', 60, 145],
  ['TOTALE COMPETENZE', 60, 300], ['TOTALE TRATTENUTE', 330, 300], ['ARROTONDAMENTO', 600, 300], ['NETTO DEL MESE', 870, 300],
  ['2.143,90', 300, 335, D], ['498,36', 570, 335, D], ['0,46', 840, 335, D], ['1.646,00', 1150, 335, D],
  ['IMPONIBILE INPS', 60, 420], ['CONTRIBUTI INPS', 330, 420], ['IMPONIBILE FISCALE', 600, 420], ['IRPEF NETTA', 870, 420],
  ['2.143,00', 300, 455, D], ['196,94', 570, 455, D], ['1.946,06', 840, 455, D], ['301,42', 1150, 455, D],
  ['PROGRESSIVI ANNO', 60, 560],
  ['IMPONIBILE INPS', 60, 600], ['CONTRIBUTI INPS', 330, 600], ['IRPEF', 600, 600], ['NETTO', 870, 600],
  ['23.581,40', 300, 635, D], ['2.167,13', 570, 635, D], ['3.311,62', 840, 635, D], ['18.102,65', 1150, 635, D],
  ['RESIDUO A.P.', 280, 720], ['MATURATO', 470, 720], ['GODUTO', 640, 720], ['SALDO', 800, 720],
  ['FERIE GG', 60, 760], ['4,00', 400, 760, D], ['22,92', 570, 760, D], ['10,00', 730, 760, D], ['16,92', 900, 760, D],
  ['ROL ORE', 60, 800], ['12:00', 400, 800, D], ['66:00', 570, 800, D], ['30:30', 730, 800, D], ['47:30', 900, 800, D],
  ['EX FESTIVITA ORE', 60, 840], ['0,00', 400, 840, D], ['32,00', 570, 840, D], ['8,00', 730, 840, D], ['24,00', 900, 840, D],
];
const F2_ATT = { mese: '2026-11', lordo: 2143.9, trattenute: 498.36, netto: 1646, ferie: 16.92, unita: 'giorni', rol: 47.5, exfest: 24, imponibilePrev: 2143, contribLav: 196.94 };

// F3 «tabella delle voci» con le colonne al contrario, prima RITENUTE poi COMPETENZE (stile NoiPA, 07 §1): «Rata del mese di»,
// riga «Totale» con due importi, «Totale netto», e la riga «TOTALE RITENUTE FISCALI…» che NON è il totale delle trattenute
const F3 = [
  ['AMMINISTRAZIONE ESEMPIO', 60, 60],
  ['Rata del mese di', 60, 100], ['Novembre 2026', 260, 100],
  ['CODICE', 60, 200], ['DESCRIZIONE', 200, 200], ['RITENUTE', 830, 200], ['COMPETENZE', 1010, 200],
  ['0001', 60, 240], ['STIPENDIO TABELLARE', 200, 240], ['1.802,15', 1150, 240, D],
  ['0120', 60, 275], ['INDENNITA DI AMMINISTRAZIONE', 200, 275], ['214,25', 1150, 275, D],
  ['0510', 60, 310], ['RITENUTE PREVIDENZIALI', 200, 310], ['195,59', 950, 310, D],
  ['0700', 60, 345], ['IRPEF', 200, 345], ['312,48', 950, 345, D],
  ['0715', 60, 380], ['ADDIZIONALE REGIONALE', 200, 380], ['34,10', 950, 380, D],
  ['0716', 60, 415], ['ADDIZIONALE COMUNALE', 200, 415], ['21,30', 950, 415, D],
  ['Totale', 200, 480], ['563,47', 950, 480, D], ['2.016,40', 1150, 480, D],
  ['Totale netto', 200, 530], ['1.452,93', 1150, 530, D],
  ['TOTALE RITENUTE FISCALI AL NETTO DELLE DETRAZIONI', 60, 600], ['312,48', 1150, 600, D],
  ['Imponibile previdenziale', 60, 640], ['2.016,40', 600, 640, D],
];
const F3_ATT = { mese: '2026-11', lordo: 2016.4, trattenute: 563.47, netto: 1452.93, ferie: null, rol: null, exfest: null, imponibilePrev: 2016.4, contribLav: 195.59 };

// F4 conguaglio e trattenute a parte (07 §2.3 e §3.2): i TOTALI della tabella non comprendono contributi e IRPEF, stampati in un
// riquadro sotto con il CONGUAGLIO IRPEF di dicembre negativo («125,40-», rimborso). Il netto stampato è giusto.
const F4 = [
  ['STUDIO ESEMPIO SNC', 60, 60],
  ['MESE RETRIBUITO', 60, 110], ['12/2026', 300, 110],
  ['VOCE', 60, 200], ['DESCRIZIONE', 200, 200], ['ORE/GG', 620, 200], ['COMPETENZE', 820, 200], ['TRATTENUTE', 1020, 200],
  ['0001', 60, 240], ['RETRIBUZIONE', 200, 240], ['168,00', 700, 240, D], ['1.900,00', 950, 240, D],
  ['0890', 60, 275], ['QUOTA SINDACALE', 200, 275], ['18,30', 1150, 275, D],
  ['0895', 60, 310], ['FONDO SANITARIO', 200, 310], ['24,00', 1150, 310, D],
  ['TOTALI', 200, 380], ['1.900,00', 950, 380, D], ['42,30', 1150, 380, D],
  ['CONTRIBUTI INPS', 60, 460], ['174,61', 500, 460, D], ['IRPEF NETTA', 620, 460], ['236,85', 1150, 460, D],
  ['CONGUAGLIO IRPEF', 60, 500], ['125,40-', 500, 500, D],
  ['NETTO IN BUSTA', 620, 560], ['1.571,64', 1150, 560, D],
];
const F4_ATT = { mese: '2026-12', lordo: 1900, trattenute: 328.36, netto: 1571.64, ferie: null, imponibilePrev: null, contribLav: 174.61 };

const BUSTE = { F1: [F1, F1_ATT], F2: [F2, F2_ATT], F3: [F3, F3_ATT], F4: [F4, F4_ATT] };

// pezzi come li darebbe la lettura: una parola per pezzo, 11 di larghezza per carattere, altezza 20
function pezziDi(b) {
  return b.flatMap(([t, x, y, dx]) => { let xx = dx ? x - t.length * 11 : x;
    return t.split(' ').filter(Boolean).map(w => { const p = { t: w, x0: xx, x1: xx + w.length * 11, y0: y - 16, y1: y + 4 }; xx += w.length * 11 + 6; return p; }); });
}
// nel browser: immagine PNG (1240 × 1000) della busta
function disegnaGenerica(b) {
  const c = document.createElement('canvas'); c.width = 1240; c.height = 1000; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#111'; g.font = '20px Arial, Helvetica, sans-serif';
  for (const [t, x, y, dx] of b) g.fillText(t, dx ? x - g.measureText(t).width : x, y);
  return c.toDataURL('image/png');
}
// nel browser: PDF con il testo (pdf-lib dell'app), pagina A4; restituisce il File
async function pdfGenerica(b) {
  const { PDFDocument, StandardFonts } = window.PDFLib; const doc = await PDFDocument.create(); const pag = doc.addPage([595, 842]);
  const f = await doc.embedFont(StandardFonts.Helvetica), k = 595 / 1240, S = 20 * k * 0.8;
  for (const [t, x, y, dx] of b) pag.drawText(t, { x: (dx ? x - f.widthOfTextAtSize(t, S) / k : x) * k, y: 842 - y * k - 40, size: S, font: f });
  return new File([await doc.save()], 'busta-inventata.pdf', { type: 'application/pdf' });
}
module.exports = { BUSTE, pezziDi, disegnaGenerica, pdfGenerica };
