// 52.1 · cedolino della pensione INPS nella forma del 2026 (PDF «OpenPDF»: intestazione con «rata MM/AAAA» e «Importo», tabella
// DESCRIZIONE | IMPORTO | SCADENZA con segno ed euro staccati, righe «=» informative sotto). Forma da
// consegne/00-formato-cedolino-pensione-inps-2026.md. TUTTI I DATI SONO INVENTATI (D-089): nomi, IBAN, certificato e importi.
// Ogni riga è [testo, x, y, allineata a destra] come in buste-generiche.js (pezziDi, disegnaGenerica, pdfGenerica).
function cedolinoInps({ dicembre = false } = {}) {
  const mm = dicembre ? '12' : '11', netto = dicembre ? '2.360,40' : '1.124,40', b = [];
  const r = (t, x, y, dx) => b.push([t, x, y, dx]);
  r(`Pensione / prestazione rata ${mm}/2026`, 420, 60); r(`Data valuta 01/${mm}/2026`, 470, 90); r(`Importo ${netto}   €`, 500, 120);
  r('Beneficiario', 200, 180); r('ROSSI M*****', 420, 180); r('CREDITO BANCA ESEMPIO', 420, 205); r('00000 IT***00000**************000', 420, 230);
  r('Stato pagamento', 160, 260); r(`Pagamento Disposto - Data valuta: 01/${mm}/2026`, 420, 260); r('Certificato: *****0000', 900, 285);
  if (dicembre) { r('PAL: 18000.00', 90, 330); r('ISCRIZIONE: 00000000', 500, 330); r('TRED. NETTA: -', 900, 330); r('ALIQUOTA MASSIMA: 33', 200, 360); r('ALIQUOTA MEDIA: 18.50', 650, 360); }
  else { r('PAL: 18.000,00 €', 90, 330); r('ISCRIZIONE: 00000000', 500, 330); r('TRED. NETTA: 1.200,00 €', 900, 330); r('ALIQUOTA MASSIMA: 33,00 %', 200, 360); r('ALIQUOTA MEDIA: 18,50 %', 650, 360); }
  r('DESCRIZIONE', 250, 410); r('IMPORTO', 820, 410); r('SCADENZA', 1000, 410);
  const voci = dicembre
    ? [['PENSIONE MENSILE LORDA', '+ 1.500,00 €'], ['IMPONIBILE LORDO TREDICESIMA', '+ 1.500,00 €'], ['FONDO CREDITO', '- 2,10 €'], ['IRPEF NETTA TREDICESIMA', '- 300,00 €'],
      ['TRATTENUTA OBBLIGATORIA', '- 100,00 €', 'Scad. 12/2027'], ['IRPEF NETTA', '- 237,50 €'], ['IMPORTO RATA IN PAGAMENTO 12/2026', '+ 2.360,40 €']]
    : [['PENSIONE MENSILE LORDA', '+ 1.500,00 €'], ['FONDO CREDITO', '- 2,10 €'], ['ADDIZIONALE COMUNALE', '- 12,00 €', 'Scad. 11/2026'], ['ACCONTO ADDIZIONALE COMUNALE', '- 4,00 €', 'Scad. 11/2026'],
      ['ADDIZIONALE REGIONALE', '- 20,00 €', 'Scad. 11/2026'], ['TRATTENUTA OBBLIGATORIA', '- 100,00 €', 'Scad. 12/2027'], ['IRPEF NETTA', '- 237,50 €'], ['IMPORTO RATA IN PAGAMENTO 11/2026', '+ 1.124,40 €']];
  voci.forEach(([d, v, s], i) => { const y = 450 + i * 32; r(d, 40, y); r(v, 930, y, true); if (s) r(s, 1000, y); });
  const y = 450 + voci.length * 32 + 20;
  r('IRPEF LORDA = - 300,00 €', 40, y); r('DETRAZIONE PER NUCLEO FAMILIARE = + 2,50 €', 40, y + 30); r('DETRAZIONE PER REDDITO = + 60,00 €', 40, y + 60);
  r(`Stampa elaborata il 01/${mm}/2026 alle 10:00`, 700, 940);
  return b;
}
const ATTESI_INPS = {
  dicembre: { pensioneLorda: 1500, lordoPagamento: null, irpef: 537.5, addReg: null, addComSaldo: null, addComAcconto: null, conguagliDebito: null, altreTrattenute: 102.1, netto: 2360.4,
    crediti: [{ tipo: '13', descr: 'Tredicesima', importo: 1500 }], mese: '2026-12', dataAccredito: '2026-12-01' },
  novembre: { pensioneLorda: 1500, lordoPagamento: null, irpef: 237.5, addReg: 20, addComSaldo: 12, addComAcconto: 4, conguagliDebito: null, altreTrattenute: 102.1, netto: 1124.4,
    crediti: [], mese: '2026-11', dataAccredito: '2026-11-01' },
};
module.exports = { cedolinoInps, ATTESI_INPS };
