// 24c.22 (D-196): busta paga FINTA nella forma «ALAPAGWIN» (contratto troupe ex-ENPALS) descritta in
// consegne/00-formato-busta-alapagwin-enpals.md. TUTTI I VALORI SONO INVENTATI (D-089), con centesimi non tondi.
// Nella testata ci sono apposta dati finti che l'app NON deve salvare (D9 di 03): nome, codice fiscale, IBAN,
// una voce sindacale con il nome e una voce «MALATTIA».
// Si crea nel browser con pdf-lib (lib/pdf-lib.min.js dell'app): PDF con testo vero, come la busta vera.
// Etichette su una riga e valori due righe sotto, in colonna; progressivi dell'anno nell'ultima riga fiscale.
const VALORI = {
  periodo: 'OTTOBRE 2026', giornate: '19,00', paga: '101,37', competenzeGiorni: '1.926,03',
  ivsBase: '1.926,03', ivsAliq: '9,19', ivs: '177,00', fisBase: '1.926,03', fisAliq: '0,27', fis: '5,20',
  irpefVoce: '175,15', regDov: '328,13', regTratt: '298,30', regRata: '29,83', comDov: '73,81', comTratt: '67,10', comRata: '6,71',
  sindacato: '11,55', sanitaria: '8,13', totComp: '1.926,03', totTratt: '413,57', netto: '1.512,46',
  impPrev: '1.926,03', impLordo: '1.926,03', impNetto: '1.743,83', ritPrev: '182,20', lorda: '401,08', netta: '175,15',
  detrL207: '', detrLav: '160,68', detrOneri: '', totDeduz: '', totDetr: '225,93',
  coniuge: '41,67', figli: '23,58', altriFam: '', fondoSan: '8,13', fondoPrev: '19,26',
  ifnSuppl: '', impSuppl: '', tif: '', l207: '912,30',
  pImpNetto: '17.842,66', pDeduz: '', pIre: '17.842,66', pLorda: '4.103,81', pDetr: '1.612,84', pPagata: '2.490,97', pCong: '',
  costo: '2.513,40', tfr: '1.987,36', tfrVoce: '', tfrVoceNome: 'QUOTA T.F.R. MENSILE',
  // 24c.35b: forma della busta vera dell'ultimo mese: data di cessazione, voce MAL/MAT con l'importo, NETTO sulla riga sotto l'etichetta
  cessazione: '31/10/2026', malMatAliq: '12,00', malMat: '', nettoSotto: false,
  // 24c.35b: forma annotata da 00 sulla busta vera (pdftotext -layout): totali senza etichetta, MAL/MAT e voci C/AZIENDA con gli
  // importi nelle colonne centrali, IBAN subito sotto il NETTO, saldo ferie con il punto all'estrema destra
  formaVera: false, paroleSeparate: false, fiscaleInAlto: false,
  // 24c.36: riga del TFR di fine rapporto (forma della busta vera dell'ultimo mese); fine = true la disegna, con i valori qui sotto (vuoti di partenza)
  fine: false, ifnFine: '', parteSogg: '', aliqFine: '', impFine: ''
};
async function pdfAlapagwin(v) {
  const { PDFDocument, StandardFonts } = window.PDFLib;
  const doc = await PDFDocument.create(); const pag = doc.addPage([595, 842]); const f = await doc.embedFont(StandardFonts.Helvetica);
  const S = 8, T0 = (t, x, y) => { if (t) pag.drawText(t, { x, y: 842 - y, size: S, font: f }); };
  // variante: ogni parola è un pezzo di testo a sé (come in molti PDF), i numeri restano interi
  const T = (t, x, y) => { if (!t) return; if (!v.paroleSeparate || !/ /.test(t)) return T0(t, x, y); for (const w of t.split(/( +)/)) { if (w.trim()) T0(w, x, y); x += f.widthOfTextAtSize(w, S); } };
  const W = t => f.widthOfTextAtSize(t, S), D = (t, xr, y) => { if (t) T(t, xr - W(t), y); };
  // etichette in fila e valori due righe sotto, nella colonna dell'etichetta (allineati a sinistra)
  const fila = (y, coppie) => { let x = 34; for (const [lab, val] of coppie) { T(lab, x, y); T(val, x, y + 22); x += Math.max(W(lab), W(val || '')) + 16; } };
  // testata (mai salvata)
  T('Ditta  ESEMPIO PRODUZIONI SRL', 34, 30); T('Codice fiscale 01234567890', 330, 30);
  T('Cognome e nome  BIANCHI GIULIA', 34, 44); T('Codice fiscale BNCGLI80A41H501Z', 330, 44);
  T('Residenza  VIA DELLE PROVE 1 ROMA', 34, 58);
  fila(74, [['Data Assunzione', '01/03/2026'], ['Data Cessazione', v.cessazione], ['Scadenza contratt.', '']]);
  fila(112, [['Periodo', v.periodo], ['Contratto Applicato', 'G123-TROUPES CINEAUDIOV.'], ['Matricola', '']]);
  if (!v.formaVera) T('Pag. Accredito su C/C  IBAN IT60X0542811101000000123456', 34, 150);
  // voci del mese
  const FIS1 = [['IMP. PREVIDENZ.', v.impPrev], ['IMP. FISCALE LORDO', v.impLordo], ['IMP. FISCALE NETTO', v.impNetto], ['TOT. RIT. PREV.', v.ritPrev], ['IMPOSTA LORDA', v.lorda], ['IMPOSTA NETTA', v.netta]];
  if (v.fiscaleInAlto) fila(150, FIS1); // variante: riquadro fiscale del mese in alto, sopra le voci
  const C = { num: 330, uni: 400, comp: 480, tratt: 560 }; let y = v.fiscaleInAlto ? 200 : 176;
  T('COD', 34, y); T('DESCRIZIONE', 62, y); D('NUMERO', C.num, y); D('COMPENSO UNITARIO', C.uni + 10, y); D('COMPETENZE', C.comp, y); D('TRATTENUTE', C.tratt, y);
  const voce = (cod, desc, n, u, comp, tr) => { y += 13; T(cod, 34, y); T(desc, 62, y); D(n, C.num, y); D(u, C.uni, y); D(comp, C.comp, y); D(tr, C.tratt, y); };
  voce('1001', 'GIORNI PRESTAZIONE  ++', v.giornate, v.paga, v.competenzeGiorni, '');
  if (v.tfrVoce) voce('1501', v.tfrVoceNome, '', '', v.tfrVoce, ''); // 24c.26: TFR pagato ogni mese (solo se chiesto)
  voce('5010', 'EX-ENPALS POST 95 IVS', v.ivsBase, v.ivsAliq, '', v.ivs);
  if (v.formaVera) voce('5020', 'EX-ENPALS IMP. MAL/MAT', v.ivsBase, v.malMatAliq, v.malMat, ''); else voce('5020', 'EX-ENPALS IMP. MAL/MAT', v.ivsBase, v.malMatAliq, '', v.malMat);
  voce('5030', 'INPS F.DO INTEGR.SALAR.', v.fisBase, v.fisAliq, '', v.fis);
  voce('6001', 'IRPEF A CONGUAGLIO', '', '', '', v.irpefVoce);
  voce('6101', 'ADD.REG. DOVUTA ANNO COR.', v.regDov, '', '', '');
  voce('6102', 'ADD.REG. TRATT. ANNO C.', v.regTratt, '', '', '');
  voce('6103', 'ADD.REG. ANNO CORRENTE', '', '', '', v.regRata);
  voce('6201', 'ADD.COM. DOVUTA ANNO COR.', v.comDov, '', '', '');
  voce('6202', 'ADD.COM. TRATT. ANNO C.', v.comTratt, '', '', '');
  voce('6203', 'ADD.COM. ANNO CORRENTE', '', '', '', v.comRata);
  voce('6301', 'MALATTIA INPS', '2,00', '', '', '');
  voce('7101', 'TRATT. SINDACALE FILCAMS-ESEMPIO', '', '', '', v.sindacato);
  voce('8001', 'F.DO ASSIST. SANITARIA', '', '', '', v.sanitaria);
  voce('9001', 'INAIL IMPONIBILE C/AZIENDA', v.ivsBase, '', '', '');
  if (v.formaVera) { voce('9002', 'INAIL C/AZIENDA', '', '', '18,47', ''); voce('9003', 'INPS F.DO INT.SAL. C/AZ', '34,67', v.fisBase, '1,80', '');
    voce('9004', 'INPS CONTR. IDIS C/AZ', '34,67', v.fisBase, '1,80', ''); voce('9005', 'INPS C/AZIENDA', '', '', '523,91', ''); }
  if (v.formaVera) { y += 20; D(v.totComp, C.comp, y); D(v.totTratt, C.tratt, y);
    y += 20; D('NETTO', C.tratt, y); D(v.netto, C.tratt, y + 13); T('Pag. Accredito su C/C', 34, y + 26); T('IBAN', 34, y + 39); T('IT60X0542811101000000123456', 80, y + 39); y += 20; }
  else { y += 20; T('TOTALE COMPETENZE', 200, y); D(v.totComp, 330, y); T('TOTALE TRATTENUTE', 370, y); D(v.totTratt, C.tratt, y);
  y += 40; T('NETTO', 470, y); if (v.nettoSotto) D(v.netto, C.tratt, y + 13); else D(v.netto, C.tratt, y); }
  // ferie (righe senza nome leggibile: restano vuote)
  y += 22; fila(y, [['ANNO PREC.', ''], ['MATURATE', ''], ['GODUTE', ''], ['SALDO', '']]); if (v.formaVera) D('2.50', 560, y + 11); else T('16,00   8,00   4,00   20,00', 34, y + 11);
  // parte fiscale del mese
  y += 46; if (!v.fiscaleInAlto) fila(y, FIS1);
  y += 40; fila(y, [['DETRAZIONE L207 MESE', v.detrL207], ['DETRAZ. / DEDUZ. LAV. DIPEND', v.detrLav], ['DETRAZ. ONERI', v.detrOneri], ['TOT. DEDUZ.', v.totDeduz], ['TOT. DETRAZ.', v.totDetr]]);
  y += 40; T('DETRAZIONI / DEDUZIONI PER ONERI DI FAMIGLIA', 34, y - 11);
  fila(y, [['CONIUGE', v.coniuge], ['FIGLI', v.figli], ['ALTRI FAM.', v.altriFam], ['F.DO ASSIST. SANITARIA', v.fondoSan], ['F.DO PREVIDENZA COMPL.', v.fondoPrev]]);
  y += 40; fila(y, [['I.F.N. MENS. SUPPL.', v.ifnSuppl], ['IMPOSTA MENS. SUPPL.', v.impSuppl], ['GG', '26'], ['INAIL ORE MESE', ''], ['GG DET.', '31']]);
  y += 40; fila(y, [['CU CREDITO TIF COMPLES.', v.tif], ['CU CREDITO L207 COMPLES.', v.l207]]);
  if (v.fine) { y += 40; fila(y, [['I.F.N. FINE RAPPORTO', v.ifnFine], ['PARTE SOGGETTA', v.parteSogg], ['ALIQUOTA', v.aliqFine], ['IMPOSTA IND. F. RAPP.', v.impFine]]); }
  // progressivi dell'anno (ultima riga fiscale)
  y += 40; fila(y, [['IMP. FISCALE NETTO', v.pImpNetto], ['DEDUZIONI APPLICATE', v.pDeduz], ['IMPONIBILE AI FINI IRE', v.pIre], ['IMPOSTA LORDA', v.pLorda], ['DETRAZIONI APPLICATE', v.pDetr], ['IMPOSTA PAGATA', v.pPagata], ['CONGUAGLIO', v.pCong]]);
  y += 40; fila(y, [['COSTO C/AZIENDA', v.costo], ['TOTALE T.F.R.', v.tfr]]);
  T('Modello per procedure ALAPAGWIN - Riproduzione vietata', 34, 830);
  const b = await doc.save(); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(s);
}
// nella pagina: pdf-lib dell'app, PDF in base64 (variante: valori al posto di quelli di partenza)
async function creaAlapagwin(page, varianti = {}) {
  if (!(await page.evaluate(() => !!window.PDFLib))) await page.addScriptTag({ url: 'lib/pdf-lib.min.js' });
  return page.evaluate(([f, v]) => (new Function('return ' + f)())(v), [pdfAlapagwin.toString(), Object.assign({}, VALORI, varianti)]);
}
// lettura come fa l'app (testoBusta + analizzaBusta), sul PDF finto
async function leggiAlapagwin(page, varianti = {}, opz) {
  const b64 = await creaAlapagwin(page, varianti);
  return page.evaluate(async ([b64, opz]) => { const s = atob(b64); const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    const r = Buste.analizzaBusta(await Buste.testoBusta(new File([a], 'busta-finta.pdf', { type: 'application/pdf' })), opz); delete r.testo; return r; }, [b64, opz]);
}
module.exports = { VALORI, creaAlapagwin, leggiAlapagwin };
