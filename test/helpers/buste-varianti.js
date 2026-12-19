// Buste paga INVENTATE con i nomi delle voci trovati nelle guide pubbliche (ricerca del 18/12/2026,
// knowledge/coordinamento/consegne/ricerca-etichette-buste-paga-2026-12-18.md). Stesso formato di buste-generiche.js: [testo, x, y, destra?] su un foglio largo 1240,
// y dall'alto, altezza del testo 20; con D il testo è allineato a destra e x è il bordo destro.
// TUTTI I DATI SONO DI FANTASIA (D-089): aziende, nomi, importi e date. Nessun valore viene da una busta vera.
// I valori attesi sono quelli GIUSTI per una persona che legge la busta: dove il lettore di oggi non ci arriva, la prova
// lo mostra (vedi il §6 del documento). I casi sono scritti per aiutare 01, non sono prove già verdi.
const D = true;

// V01 · stile Zucchetti (fac-simile pubblico di uno studio, 2024): tabella con TRATTENUTE prima di COMPETENZE, colonne SOGG /
// IMPORTO BASE / RIFERIMENTO, codici Z00001…, contributo IVS come riga della tabella (base = imponibile, riferimento = %),
// totali in riquadri con il numero sotto, RATEI con Residuo AP / Maturato / Goduto / Saldo e la riga «Perm.P.A.R», PROGRESSIVI
const V01 = [
  ['ESEMPIO UTENSILI SRL', 60, 60], ['PERIODO DI RETRIBUZIONE', 820, 60], ['Novembre 2026', 820, 90],
  ['COGNOME E NOME', 60, 110], ['ROSSI ANNA', 60, 140], ['Data Assunzione', 500, 110], ['01/03/2019', 500, 140],
  ['SOGG', 60, 200], ['VOCI VARIABILI DEL MESE', 140, 200], ['IMPORTO BASE', 560, 200], ['RIFERIMENTO', 720, 200], ['TRATTENUTE', 880, 200], ['COMPETENZE', 1040, 200],
  ['*', 60, 240], ['Z00001 Retribuzione', 140, 240], ['11,01190', 680, 240, D], ['168,00', 840, 240, D], ['1.850,00', 1180, 240, D],
  ['*', 60, 275], ['Z00250 Ferie godute', 140, 275], ['11,01190', 680, 275, D], ['16,00', 840, 275, D], ['176,19', 1180, 275, D],
  ['ZP9960 Arrotond. mese pr.', 140, 310], ['0,42', 1180, 310, D],
  ['Z00000 Contributo IVS', 140, 345], ['2.026,19', 680, 345, D], ['9,19000 %', 840, 345, D], ['186,21', 1010, 345, D],
  ['F02000 Imponibile IRPEF', 140, 380], ['1.839,98', 680, 380, D],
  ['F02010 IRPEF lorda', 140, 415], ['423,20', 680, 415, D],
  ['F02500 Detrazioni lav.dip.', 140, 450], ['181,90', 680, 450, D],
  ['F03020 Ritenute IRPEF', 140, 485], ['241,30', 1010, 485, D],
  ['ZPS000 Trattenuta sindacale', 140, 520], ['12,00', 1010, 520, D],
  ['TOTALE TRATTENUTE', 60, 600], ['TOTALE COMPETENZE', 330, 600], ['ARROTONDAMENTO', 600, 600], ['NETTO DEL MESE', 870, 600],
  ['439,51', 300, 635, D], ['2.026,61', 570, 635, D], ['0,90', 840, 635, D], ['1.588,00', 1150, 635, D],
  ['PROGRESSIVI', 60, 700], ['Imp. INPS', 60, 735], ['Imp. IRPEF', 330, 735], ['IRPEF pagata', 600, 735],
  ['22.410,00', 300, 770, D], ['20.350,00', 570, 770, D], ['2.700,00', 840, 770, D],
  ['RATEI', 60, 840], ['Residuo AP', 300, 840], ['Maturato', 470, 840], ['Goduto', 640, 840], ['Saldo', 800, 840],
  ['Ferie ORE', 60, 875], ['24,00', 400, 875, D], ['160,00', 570, 875, D], ['120,00', 730, 875, D], ['64,00', 900, 875, D],
  ['Perm.P.A.R ORE', 60, 910], ['10,00', 400, 910, D], ['94,00', 570, 910, D], ['40,00', 730, 910, D], ['64,00', 900, 910, D],
];
const V01_ATT = { mese: '2026-11', lordo: 2026.61, trattenute: 439.51, netto: 1588, ferie: 64, unita: 'ore', rol: 64, exfest: null, imponibilePrev: 2026.19, contribLav: 186.21 };

// V02 · stile Zucchetti, altra impostazione dei ratei (guida pubblica 2023): Maturato / Goduto / Residuo / Residuo A.P, cioè il
// residuo dell'anno prima IN FONDO; «Variabili di 10/2026» (calendario differito: è il mese delle ore, non della busta)
const V02 = [
  ['ESEMPIO LOGISTICA SPA', 60, 60], ['PERIODO DI RETRIBUZIONE', 820, 60], ['Novembre 2026', 820, 90], ['Variabili di 10/2026', 820, 120],
  ['TOTALE COMPETENZE', 60, 300], ['2.310,40', 1150, 300, D],
  ['TOTALE TRATTENUTE', 60, 340], ['512,77', 1150, 340, D],
  ['ARROTONDAMENTO', 60, 380], ['0,37', 1150, 380, D],
  ['NETTO A PAGARE', 60, 420], ['1.798,00', 1150, 420, D],
  ['Imp. INPS', 60, 480], ['2.310,00', 500, 480, D], ['Contributo IVS', 620, 480], ['212,29', 1150, 480, D],
  ['Maturato', 300, 560], ['Goduto', 470, 560], ['Residuo', 640, 560], ['Residuo A.P', 790, 560],
  ['Ferie GG', 60, 600], ['22,92', 400, 600, D], ['12,00', 570, 600, D], ['14,92', 730, 600, D], ['4,00', 900, 600, D],
  ['Permessi ORE', 60, 640], ['66,00', 400, 640, D], ['30,00', 570, 640, D], ['48,00', 730, 640, D], ['12,00', 900, 640, D],
];
const V02_ATT = { mese: '2026-11', lordo: 2310.4, trattenute: 512.77, netto: 1798, ferie: 14.92, unita: 'giorni', rol: 48, imponibilePrev: 2310, contribLav: 212.29 };

// V03 · stile banca (guida sindacale del credito cooperativo, programma Allitude): etichette in minuscolo, colonne
// Ore/Giorni · Importo unitario · Competenze · Trattenute · Importi figurati (una colonna IN PIÙ dopo le trattenute), arrotondamento
// precedente e attuale, IRPEF come «Imposta netta», ratei con righe «Ferie AP», «Ferie», «Ex-Festività», «Banca Ore» in giorni
const V03 = [
  ['BANCA DI CREDITO ESEMPIO', 60, 60], ['Novembre 2026', 1000, 60],
  ['Codice e descrizione della voce', 60, 200], ['Ore/Giorni', 480, 200], ['Importo unitario', 600, 200], ['Competenze', 800, 200], ['Trattenute', 950, 200], ['Importi figurati', 1060, 200],
  ['0001 Stipendio', 60, 240], ['2.650,00', 900, 240, D],
  ['0100 Scatti di anzianita', 60, 275], ['120,00', 900, 275, D],
  ['0350 Buono pasto', 60, 310], ['20', 540, 310, D], ['7,00', 740, 310, D], ['140,00', 1200, 310, D],
  ['F001 Fondo pensione lavoratori dipendenti 9,19%', 60, 345], ['254,56', 1050, 345, D],
  ['F002 Fondo sostegno al reddito 0,12%', 60, 380], ['3,32', 1050, 380, D],
  ['I001 Imposta netta', 60, 415], ['498,10', 1050, 415, D],
  ['Totale competenze', 60, 500], ['2.770,00', 900, 500, D],
  ['Totale trattenute', 60, 535], ['755,98', 1050, 535, D],
  ['Arrotondamento precedente', 60, 570], ['0,27', 900, 570, D],
  ['Arrotondamento attuale', 60, 605], ['0,29', 1050, 605, D],
  ['Netto a pagare', 60, 650], ['2.014,00', 1200, 650, D],
  ['Imponibile previdenziale', 60, 700], ['2.770,00', 600, 700, D],
  ['Spettanti', 330, 760], ['Godute', 500, 760], ['Residue', 670, 760],
  ['Ferie AP', 60, 795], ['3,00', 430, 795, D], ['3,00', 600, 795, D], ['0,00', 770, 795, D],
  ['Ferie', 60, 830], ['22,00', 430, 830, D], ['9,00', 600, 830, D], ['13,00', 770, 830, D],
  ['Ex-Festivita', 60, 865], ['4,00', 430, 865, D], ['1,00', 600, 865, D], ['3,00', 770, 865, D],
  ['Banca Ore', 60, 900], ['12,00', 430, 900, D], ['0,00', 600, 900, D], ['12,00', 770, 900, D],
];
const V03_ATT = { mese: '2026-11', lordo: 2770, trattenute: 755.98, netto: 2014, ferie: 13, rol: null, exfest: 3, imponibilePrev: 2770, contribLav: 254.56 };

// V04 · fac-simile testuale di una guida pubblica (2016): MESE DI RETRIBUZIONE con il mese sotto, contatori con l'unità nel nome
// della riga («FERIE (GIORNI)», «PERMESSI RIDUZIONE ORARIO (ORE)», «PERMESSI EX FESTIVITA' (ORE)») e colonne RES. ANNI PREC. /
// MATURATI / GODUTI / RESIDUI TOTALI; IMPONIBILE CONTRIBUTIVO e TOTALE CONTRIBUTI; ARR. PRECEDENTE / ARR. ATTUALE; NETTO IN BUSTA
const V04 = [
  ['ESEMPIO COMMERCIO SRL', 60, 60], ['MESE DI RETRIBUZIONE', 820, 60], ['NOVEMBRE 2026', 820, 90],
  ['RES. ANNI PREC.', 360, 160], ['MATURATI', 560, 160], ['GODUTI', 720, 160], ['RESIDUI TOTALI', 860, 160],
  ['FERIE (GIORNI)', 60, 195], ['2,00', 480, 195, D], ['21,67', 650, 195, D], ['15,00', 800, 195, D], ['8,67', 1000, 195, D],
  ['PERMESSI RIDUZIONE ORARIO (ORE)', 60, 230], ['0,00', 480, 230, D], ['60,00', 650, 230, D], ['24,00', 800, 230, D], ['36,00', 1000, 230, D],
  ["PERMESSI EX FESTIVITA' (ORE)", 60, 265], ['0,00', 480, 265, D], ['29,33', 650, 265, D], ['8,00', 800, 265, D], ['21,33', 1000, 265, D],
  ['VOCE', 60, 330], ['DESCRIZIONE', 140, 330], ['Quantita', 560, 330], ['Base', 700, 330], ['TRATTENUTE', 860, 330], ['COMPETENZE', 1040, 330],
  ['0001', 60, 365], ['Retribuzione ordinaria', 140, 365], ['26,00', 640, 365, D], ['76,1712', 800, 365, D], ['1.980,45', 1180, 365, D],
  ['IMPONIBILE CONTRIBUTIVO', 60, 450], ['TOTALE CONTRIBUTI', 400, 450], ['IMPONIBILE FISCALE', 700, 450], ['IRPEF NETTA', 980, 450],
  ['1.980,00', 340, 485, D], ['181,96', 640, 485, D], ['1.798,04', 920, 485, D], ['220,67', 1180, 485, D],
  ['TOTALE COMPETENZE', 60, 560], ['TOTALE TRATTENUTE', 330, 560], ['ARR. PRECEDENTE', 600, 560], ['ARR. ATTUALE', 800, 560], ['NETTO IN BUSTA', 980, 560],
  ['1.980,45', 300, 595, D], ['402,63', 570, 595, D], ['0,52', 760, 595, D], ['0,34', 940, 595, D], ['1.578,00', 1180, 595, D],
];
const V04_ATT = { mese: '2026-11', lordo: 1980.45, trattenute: 402.63, netto: 1578, ferie: 8.67, unita: 'giorni', rol: 36, exfest: 21.33, imponibilePrev: 1980, contribLav: 181.96 };

// V05 · stile NoiPA (guide pubbliche NoiPA, 2022-2026): «RATA» con il mese sotto, sezioni COMPETENZE FISSE / ACCESSORIE / RITENUTE,
// colonne RITENUTE prima di COMPETENZE, contributi del pubblico su più righe (INPDAP 8,80%, FONDO CREDITO 0,35%, OPERA DI
// PREVIDENZA 2,50 su 80), righe trappola «IRPEF AD ALIQUOTA MASSIMA» e «IRPEF MEDIA» (percentuali), progressivi AC
const V05 = [
  ['MINISTERO ESEMPIO', 60, 60], ['RATA', 820, 60], ['Novembre 2026', 820, 90], ['ID CEDOLINO', 1000, 60], ['01234567', 1000, 90],
  ['COD', 60, 180], ['DESCRIZIONE', 160, 180], ['RITENUTE', 830, 180], ['COMPETENZE', 1010, 180],
  ['COMPETENZE FISSE', 160, 215],
  ['001', 60, 250], ['STIPENDIO TABELLARE', 160, 250], ['1.905,40', 1150, 250, D],
  ['002', 60, 285], ['IIS CONGLOBATA', 160, 285], ['64,60', 1150, 285, D],
  ['COMPETENZE ACCESSORIE', 160, 320],
  ['120', 60, 355], ["INDENNITA' DI AMMINISTRAZIONE", 160, 355], ['230,00', 1150, 355, D],
  ['RITENUTE', 160, 390],
  ['510', 60, 425], ['INPDAP 8,80%', 160, 425], ['193,60', 950, 425, D],
  ['511', 60, 460], ['FONDO CREDITO 0,35%', 160, 460], ['7,70', 950, 460, D],
  ['512', 60, 495], ['OPERA DI PREVIDENZA 2,50 SU 80', 160, 495], ['44,00', 950, 495, D],
  ['700', 60, 530], ['IRPEF', 160, 530], ['330,15', 950, 530, D],
  ['715', 60, 565], ['ADDIZIONALE REGIONALE', 160, 565], ['31,40', 950, 565, D],
  ['716', 60, 600], ['ADDIZIONALE COMUNALE', 160, 600], ['14,20', 950, 600, D],
  ['Totale', 160, 660], ['621,05', 950, 660, D], ['2.200,00', 1150, 660, D],
  ['TOTALE NETTO', 160, 710], ['1.578,95', 1150, 710, D],
  ['Imponibile previdenziale', 60, 780], ['2.200,00', 600, 780, D],
  ['IRPEF AD ALIQUOTA MASSIMA', 60, 815], ['35,00', 600, 815, D], ['IRPEF MEDIA', 700, 815], ['17,25', 1150, 815, D],
  ['Imponibile AC', 60, 850], ['21.540,00', 600, 850, D], ['IRPEF AC', 700, 850], ['3.120,00', 1150, 850, D],
];
const V05_ATT = { mese: '2026-11', lordo: 2200, trattenute: 621.05, netto: 1578.95, ferie: null, rol: null, exfest: null, imponibilePrev: 2200, contribLav: 245.3 };

// V06 · lavoro domestico (prospetto paga vuoto di un'associazione dei datori, CCNL lavoro domestico): mese e anno in due caselle
// separate («PAGA MESE» / «ANNO»), tabella Descrizione · Ore/Giorni · Trattenute · Competenze, contributi INPS e CASSA MALATTIA
// in ore, TOTALE LORDO / RIEPILOGO TRATTENUTE / TOTALE NETTO DA PAGARE, nessuna IRPEF (il datore domestico non la trattiene)
const V06 = [
  ['PROSPETTO PAGA - Lavoro domestico', 60, 60],
  ['PAGA MESE', 60, 110], ['NOVEMBRE', 200, 110], ['ANNO', 420, 110], ['2026', 500, 110],
  ['Descrizione', 60, 180], ['Ore/Giorni', 500, 180], ['Trattenute', 760, 180], ['Competenze', 1000, 180],
  ['Lavoro ordinario', 60, 215], ['86,00', 600, 215, D], ['602,86', 1150, 215, D],
  ['Ferie / Festivita', 60, 250], ['4,00', 600, 250, D], ['28,04', 1150, 250, D],
  ['Trattenute', 60, 320], ['Ore contributi', 300, 320], ['Quota oraria', 560, 320], ['Trattenute', 800, 320],
  ['INPS', 60, 355], ['90', 400, 355, D], ['0,43', 660, 355, D], ['38,70', 950, 355, D],
  ['CASSA MALATTIA', 60, 390], ['90', 400, 390, D], ['0,02', 660, 390, D], ['1,80', 950, 390, D],
  ['TOTALE LORDO', 60, 460], ['630,90', 1150, 460, D],
  ['RIEPILOGO TRATTENUTE', 60, 495], ['40,50', 1150, 495, D],
  ['TOTALE NETTO DA PAGARE', 60, 530], ['590,40', 1150, 530, D],
];
const V06_ATT = { mese: '2026-11', lordo: 630.9, trattenute: 40.5, netto: 590.4, ferie: null, imponibilePrev: null, contribLav: 38.7 };

// V07 · colf a ore, busta fatta con un foglio di calcolo (esempio pubblico 2026): «Mese di riferimento», etichette in minuscolo,
// «Totale lordo», «Contributi INPS», «Cassa Colf», nessun totale trattenute, «Netto a pagare»
const V07 = [
  ['Ricevuta di pagamento colf', 60, 60], ['Mese di riferimento', 60, 110], ['Novembre 2026', 330, 110],
  ['Retribuzione ordinaria 80 h x 7,01', 60, 200], ['560,80', 1150, 200, D],
  ['Festivita (retr. 1/6)', 60, 235], ['23,37', 1150, 235, D],
  ['Totale lordo', 60, 280], ['584,17', 1150, 280, D],
  ['Contributi INPS', 60, 325], ['36,12', 1150, 325, D],
  ['Cassa Colf', 60, 360], ['1,68', 1150, 360, D],
  ['Netto a pagare', 60, 420], ['546,37', 1150, 420, D],
];
const V07_ATT = { mese: '2026-11', lordo: 584.17, trattenute: 37.8, netto: 546.37, contribLav: 36.12 };

// V08 · etichette su due righe dentro i riquadri (07 §3.5, mai provato): «TOTALE» a capo «COMPETENZE», «NETTO» a capo «DEL MESE»
const V08 = [
  ['ESEMPIO IMPIANTI SNC', 60, 60], ['MESE RETRIBUZIONE', 820, 60], ['11/2026', 820, 90],
  ['TOTALE', 60, 300], ['TOTALE', 330, 300], ['NETTO', 870, 300],
  ['COMPETENZE', 60, 325], ['TRATTENUTE', 330, 325], ['DEL MESE', 870, 325],
  ['1.920,00', 300, 365, D], ['401,25', 570, 365, D], ['1.518,75', 1150, 365, D],
];
const V08_ATT = { mese: '2026-11', lordo: 1920, trattenute: 401.25, netto: 1518.75 };

// V09 · ferie dell'anno prima e dell'anno in corso su due righe («FERIE AP» e «FERIE AC», guida di un consulente del lavoro):
// il residuo da mostrare è la somma; colonne MATURATE / GODUTE / RESIDUE senza colonna dell'anno prima
const V09 = [
  ['ESEMPIO SERVIZI SRL', 60, 60], ['MESE DI', 720, 60], ['NOVEMBRE 2026', 840, 60],
  ['TOTALE COMPETENZE', 60, 200], ['1.850,00', 1150, 200, D],
  ['TOTALE TRATTENUTE', 60, 240], ['378,40', 1150, 240, D],
  ['NETTO DEL MESE', 60, 280], ['1.471,60', 1150, 280, D],
  ['MATURATE', 470, 360], ['GODUTE', 640, 360], ['RESIDUE', 800, 360],
  ['FERIE AP GG', 60, 400], ['3,00', 570, 400, D], ['1,00', 730, 400, D], ['2,00', 900, 400, D],
  ['FERIE AC GG', 60, 440], ['22,92', 570, 440, D], ['10,00', 730, 440, D], ['12,92', 900, 440, D],
];
const V09_ATT = { mese: '2026-11', lordo: 1850, trattenute: 378.4, netto: 1471.6, ferie: 14.92, unita: 'giorni' };

// V10 · stile banca grande (guida bilingue al «Bollettino Stipendio», 2023): colonna «Data» con il mese di competenza di ogni
// voce (un arretrato di 09/2026), «Imponibile previdenziale», «Ritenute prev. IVS», «Imposta lorda» / «Imposta netta», «Data valuta»
const V10 = [
  ['BANCA ESEMPIO SPA', 60, 60], ['Bollettino Stipendio', 700, 60], ['Novembre 2026', 1000, 60],
  ['Voce e descrizione', 60, 180], ['Data', 480, 180], ['Ore/Giorni', 600, 180], ['Trattenute', 830, 180], ['Competenze', 1010, 180],
  ['1000 Stipendio', 60, 215], ['11/2026', 480, 215], ['2.840,00', 1150, 215, D],
  ['1200 Straordinari', 60, 250], ['09/2026', 480, 250], ['6,00', 700, 250, D], ['132,60', 1150, 250, D],
  ['Imponibile previdenziale', 60, 320], ['2.972,60', 600, 320, D], ['Ritenute prev. IVS', 700, 320], ['273,18', 1150, 320, D],
  ['Imponibile fiscale', 60, 355], ['2.699,42', 600, 355, D], ['Imposta lorda', 700, 355], ['758,36', 1150, 355, D],
  ['Detrazioni fiscali', 60, 390], ['112,40', 600, 390, D], ['Imposta netta', 700, 390], ['645,96', 1150, 390, D],
  ['Totale competenze', 60, 460], ['2.972,60', 1150, 460, D],
  ['Totale trattenute', 60, 495], ['919,14', 1150, 495, D],
  ['Data valuta', 60, 540], ['27/11/2026', 330, 540], ['Netto a pagare', 700, 540], ['2.053,46', 1150, 540, D],
];
const V10_ATT = { mese: '2026-11', lordo: 2972.6, trattenute: 919.14, netto: 2053.46, imponibilePrev: 2972.6, contribLav: 273.18 };

// V11 · stile università (allegato pubblico di un ateneo): «Retribuzione mese di Novembre 2026», timbro di elaborazione con data e
// ora («09/11/2026 13:23 Liq. 100 Pag. 1 di 1»), codici a 5 cifre, «Ritenute Previdenziali ed Assistenziali», «Ritenute Fiscali»,
// «Trattenute Extraerariali», «Netto» da solo
const V11 = [
  ['UNIVERSITA ESEMPIO', 60, 60], ['N. 1 ---- 09/11/2026 13:23 Liq. 100 ---- Pag. 1 di 1', 600, 60],
  ['Retribuzione mese di Novembre 2026', 60, 110],
  ['Codice', 60, 180], ['Descrizione', 200, 180], ['Competenze', 820, 180], ['Trattenute', 1010, 180],
  ['00003', 60, 215], ['Retribuzione complessiva', 200, 215], ['2.415,30', 950, 215, D],
  ['01386', 60, 250], ['Indennita di Ateneo', 200, 250], ['98,70', 950, 250, D],
  ['00990', 60, 285], ['Ritenute Previdenziali ed Assistenziali', 200, 285], ['279,98', 1150, 285, D],
  ['00991', 60, 320], ['Ritenute Fiscali', 200, 320], ['402,11', 1150, 320, D],
  ['00994', 60, 355], ['Trattenute Extraerariali', 200, 355], ['25,00', 1150, 355, D],
  ['Totale', 200, 420], ['2.514,00', 950, 420, D], ['707,09', 1150, 420, D],
  ['Netto', 200, 470], ['1.806,91', 1150, 470, D],
];
const V11_ATT = { mese: '2026-11', lordo: 2514, trattenute: 707.09, netto: 1806.91, contribLav: 279.98 };

// V12 · sigle delle guide generiche (2026): «Periodo di paga», «IMP. PREV.», «CONTRIBUTI c/DIPENDENTE», «IMP. FISC.», «DETR.»,
// «Retribuzione lorda», «Totale ritenute», «Netto in busta paga»
const V12 = [
  ['ESEMPIO EDILIZIA SRL', 60, 60], ['Periodo di paga', 720, 60], ['11/2026', 920, 60],
  ['Retribuzione lorda', 60, 200], ['2.105,00', 1150, 200, D],
  ['Totale ritenute', 60, 240], ['453,72', 1150, 240, D],
  ['Netto in busta paga', 60, 280], ['1.651,28', 1150, 280, D],
  ['IMP. PREV.', 60, 360], ['2.105,00', 500, 360, D], ['CONTRIBUTI c/DIPENDENTE', 620, 360], ['193,45', 1150, 360, D],
  ['IMP. FISC.', 60, 400], ['1.911,55', 500, 400, D], ['DETR.', 620, 400], ['150,20', 1150, 400, D],
];
const V12_ATT = { mese: '2026-11', lordo: 2105, trattenute: 453.72, netto: 1651.28, imponibilePrev: 2105, contribLav: 193.45 };

// V13 · tredicesima in busta a parte (guide pubbliche: «Dicembre 2026 - 13ma», Zucchetti «Dicembre 2026 AGG.»): il mese è dicembre,
// ma è una busta AGGIUNTIVA, non la busta di dicembre. Il lettore oggi non ha un campo per dirlo: il valore atteso del mese è
// dicembre e la prova serve a ricordare che va segnata a parte (07 §2.1, report 51 «Non fatto»)
const V13 = [
  ['ESEMPIO UTENSILI SRL', 60, 60], ['PERIODO DI RETRIBUZIONE', 820, 60], ['Dicembre 2026 - 13ma', 820, 90],
  ['TOTALE COMPETENZE', 60, 300], ['1.850,00', 1150, 300, D],
  ['TOTALE TRATTENUTE', 60, 340], ['489,46', 1150, 340, D],
  ['NETTO DEL MESE', 60, 380], ['1.360,54', 1150, 380, D],
];
const V13_ATT = { mese: '2026-12', lordo: 1850, trattenute: 489.46, netto: 1360.54 };

// V14 · calendario differito (guide Zucchetti): le ore sono del mese prima, voci «… MP» (mese precedente) e «Recupero anticipo MP»;
// il mese della busta resta quello stampato accanto a «PERIODO DI RETRIBUZIONE»
const V14 = [
  ['ESEMPIO LOGISTICA SPA', 60, 60], ['PERIODO DI RETRIBUZIONE', 820, 60], ['NOVEMBRE 2026', 820, 90],
  ['Variabili di 10/2026', 60, 120],
  ['Z00010 Anticipo Retribuzione', 60, 200], ['1.000,00', 1150, 200, D],
  ['Z00020 Retribuzione Ordinaria MP', 60, 235], ['1.880,00', 1150, 235, D],
  ['Z00015 Recupero Anticipo MP', 60, 270], ['1.000,00', 950, 270, D],
  ['TOTALE COMPETENZE', 60, 340], ['2.880,00', 1150, 340, D],
  ['TOTALE TRATTENUTE', 60, 380], ['1.402,80', 1150, 380, D],
  ['NETTO DEL MESE', 60, 420], ['1.477,20', 1150, 420, D],
];
const V14_ATT = { mese: '2026-11', lordo: 2880, trattenute: 1402.8, netto: 1477.2 };

// V15 · TeamSystem stampato da uno studio paghe, poi salvato di nuovo in PDF da un telefono o da Chrome (PDFium): la FORMA della
// busta vera che non si legge (19/12/2026, solo la forma, tutti i valori inventati). Le etichette piccole (L) arrivano dal PDF
// UNA LETTERA PER PEZZO, attaccate tra loro («M»,«E»,«N»,«S»… per MENSILITA'): il lettore non trova nessuna etichetta. Il netto
// è stampato con gli spazi («1 . 359 , 00», S). In margine ci sono scritte in verticale, una lettera per riga (V).
// Etichette sopra e numeri sotto (riquadri), tabella COMPETENZE · TRATTENUTE con la colonna DATI STATISTICI in mezzo
// (quota TFR, «(Mese p. …)»), ARROTONDAMENTO PRECEDENTE nella colonna trattenute e ATTUALE nella colonna competenze, TOTALI con
// due numeri sotto, NETTO BUSTA, riquadro IRPEF con righe MESE e ANNO (l'ANNO è progressivo ma non c'è la parola PROGRESSIVI),
// ratei ANNO PREC. · MATURATO · GODUTO · RESIDUO · PROIEZIONE con caselle vuote e «h» per le ore.
// Si usa con pezziFini(V15) (non con pezziDi); disegnaGenerica e pdfGenerica non rifanno le lettere staccate.
const L = 'L', S = 'S', V = 'V';
const V15 = [
  ['Ditta', 180, 40, 0, L], ['ESEMPIO SOC. COOP. SOCIALE', 300, 80], ['Foglio N.', 920, 165, 0, L], ['00123', 1020, 170],
  ["MENSILITA'", 60, 190, 0, L], ['COD. AZIE', 215, 190, 0, L], ['COGNOME E NOME', 660, 190, 0, L], ['DATA NASCITA', 1070, 190, 0, L],
  ['NOVEMBRE', 60, 218], ['2026', 165, 218], ['0001', 265, 218], ['ROSSI ANNA', 660, 218], ['01/01/1990', 1070, 218],
  ['LIVELLO', 60, 370, 0, L], ['QUALIFICA', 125, 370, 0, L], ['TIPO RETRIBUZIONE', 375, 370, 0, L], ['RETR. DI FATTO', 515, 370, 0, L], ['RETR. ORARIA CONTR.', 645, 370, 0, L],
  ['3', 60, 400], ['OPERATORE ESEMPIO', 125, 400], ['Fissa mensile', 375, 400], ['1.650,00', 630, 400, D], ['11,00000', 760, 400, D],
  ['VOCE', 60, 418, 0, L], ['CTR IRP', 135, 418, 0, L], ['DESCRIZIONE', 195, 418, 0, L], ['ORE/GIORNI', 495, 418, 0, L], ['BASE', 595, 418, 0, L], ['DATI STATISTICI', 735, 418, 0, L], ['COMPETENZE', 885, 418, 0, L], ['TRATTENUTE', 1080, 418, 0, L],
  ['MC01', 85, 445], ['PAGA BASE', 195, 445], ['(Mese p.', 495, 445], ['1.650,00)', 680, 445, D], ['1.650,00', 875, 445, D],
  ['MCT', 95, 466], ['TOTALE RETRIBUZIONE', 195, 466], ['(Mese p.', 495, 466], ['1.650,00)', 680, 466, D], ['1.650,00', 875, 466, D],
  ['0001', 85, 516], ['*', 135, 516], ['*', 165, 516], ['LAVORO ORDINARIO ORE', 195, 516], ['130,00', 580, 516, D], ['11,00000', 700, 516, D], ['1.430,00', 1020, 516, D],
  ['0045', 85, 537], ['*', 135, 537], ['*', 165, 537], ['FEST. NON GODUTA (ore)', 195, 537], ['6,00', 580, 537, D], ['11,00000', 700, 537, D], ['66,00', 1020, 537, D],
  ['0046', 85, 558], ['*', 135, 558], ['*', 165, 558], ["EX FESTIVITA' 4 NOVEMBRE", 195, 558], ['6,00', 580, 558, D], ['11,00000', 700, 558, D], ['66,00', 1020, 558, D],
  ['0300', 85, 583], ['*', 135, 583], ['*', 165, 583], ['TREDICESIMA DOD. PTIME', 195, 583], ['1,00', 580, 583, D], ['137,50000', 700, 583, D], ['137,50', 1020, 583, D],
  ['0400', 85, 608], ['*', 135, 608], ['*', 165, 608], ['ASSENZE (ore)', 195, 608], ['4,00', 580, 608, D], ['-11,00000', 700, 608, D], ['-44,00', 1020, 608, D],
  ['0500', 85, 629], ['*', 135, 629], ['*', 165, 629], ['MAGG. 30% DOMEN/FEST', 195, 629], ['12,00', 580, 629, D], ['3,30000', 700, 629, D], ['39,60', 1020, 629, D],
  ['0900', 85, 650], ['QUOTA TFR MESE INPS', 195, 650], ['125,45', 860, 650, D],
  ['0910', 85, 675], ['CREDITO FGTFR-INPS', 195, 675], ['2,10', 860, 675, D],
  ['10001', 75, 720], ['CONTRIBUTI INPS', 195, 720], ['155,77', 1185, 720, D],
  ['10002', 75, 766], ['RITENUTE IRPEF', 195, 766], ['180,40', 1185, 766, D],
  ['10003', 75, 812], ['ARROTONDAMENTO PRECEDENTE', 195, 812], ['0,53', 1185, 812, D],
  ['10004', 75, 833], ['ARROTONDAMENTO ATTUALE', 195, 833], ['0,60', 1020, 833, D],
  ['IBAN', 60, 1312, 0, L], ['TOTALI', 835, 1312, 0, L], ['1.695,70', 1020, 1318, D], ['336,70', 1185, 1318, D],
  ['NETTO BUSTA', 885, 1333, 0, L], ['1 . 359 , 00', 1075, 1355, 0, S],
  ['ONERI DED.', 140, 1380, 0, L], ['IMPONIBILE IRPEF', 225, 1380, 0, L], ['IRPEF LORDA', 380, 1380, 0, L], ['DET. CONIU.', 540, 1380, 0, L], ['DET. LAVORO', 755, 1380, 0, L], ['IRPEF NETTA', 1000, 1380, 0, L],
  ['MESE', 60, 1404, 0, L], ['1.539,33', 360, 1408, D], ['354,05', 530, 1408, D], ['173,65', 860, 1408, D], ['180,40', 1185, 1408, D],
  ['ANNO', 60, 1425, 0, L], ['16.932,63', 360, 1429, D], ['3.894,50', 530, 1429, D], ['1.910,15', 860, 1429, D], ['1.984,35', 1185, 1429, D],
  ['CONGUAGLIO', 60, 1446, 0, L],
  ['ANNO PREC.', 140, 1467, 0, L], ['MATURATO', 222, 1467, 0, L], ['GODUTO', 302, 1467, 0, L], ['RESIDUO', 383, 1467, 0, L], ['PROIEZIONE', 462, 1467, 0, L],
  ['FERIE', 60, 1488, 0, L], ['h', 145, 1492], ['141,63', 295, 1492, D], ['24,00', 375, 1492, D], ['117,63', 455, 1492, D], ['160,00', 535, 1492, D],
  ['PERMESSI', 60, 1508, 0, L], ['R.O.L.', 60, 1529, 0, L],
  ['EX FEST.', 60, 1550, 0, L], ['h', 145, 1554], ['18,00', 295, 1554, D], ['18,00', 455, 1554, D], ['24,00', 535, 1554, D],
  ['IMPONIBILE INAIL MESE', 545, 1554, 0, L], ['IMPONIBILE CONTR. MESE', 735, 1554, 0, L], ['IMPONIBILE CONTR. ANNO', 933, 1554, 0, L], ['CONTRIBUTI ANNO', 1120, 1554, 0, L],
  ['FLESS.', 60, 1571, 0, L], ['1.695,00', 700, 1575, D], ['1.695,00', 900, 1575, D], ['18.640,00', 1095, 1575, D], ['1.713,02', 1235, 1575, D],
  ['BANCA ORE', 60, 1592, 0, L],
  ['stampato il 05/12/26 alle ore 10:00:00 presso Studio Esempio', 1210, 640, 0, V],
];
const V15_ATT = { mese: '2026-11', lordo: 1695.7, trattenute: 336.7, netto: 1359, ferie: 117.63, unita: 'ore', rol: null, exfest: 18, imponibilePrev: 1695, contribLav: 155.77 };

// pezzi come li dà pdf.js per V15: L = una lettera per pezzo (larghezza 8, altezza 14, attaccate; spazio = 6), S = ogni pezzo
// separato da uno spazio largo, V = una lettera per riga in verticale; il resto come pezziDi (una parola per pezzo)
function pezziFini(b) {
  const out = [];
  for (const [t, x, y, dx, tipo] of b) {
    if (tipo === L) { let xx = x; for (const ch of t) { if (ch === ' ') { xx += 6; continue; } out.push({ t: ch, x0: xx, x1: xx + 8, y0: y - 11, y1: y + 3 }); xx += 8; } }
    else if (tipo === V) { let yy = y; for (const ch of t) { if (ch !== ' ') out.push({ t: ch, x0: x, x1: x + 8, y0: yy - 11, y1: yy + 3 }); yy += 9; } }
    else if (tipo === S) { let xx = x; for (const w of t.split(' ')) { out.push({ t: w, x0: xx, x1: xx + w.length * 11, y0: y - 16, y1: y + 4 }); xx += w.length * 11 + 9; } }
    else { let xx = dx ? x - t.length * 11 : x; for (const w of t.split(' ').filter(Boolean)) { out.push({ t: w, x0: xx, x1: xx + w.length * 11, y0: y - 16, y1: y + 4 }); xx += w.length * 11 + 6; } }
  }
  return out;
}

const VARIANTI = {
  'V01 Zucchetti tabella+ratei': [V01, V01_ATT], 'V02 Zucchetti residuo AP in fondo': [V02, V02_ATT],
  'V03 banca BCC minuscolo': [V03, V03_ATT], 'V04 contatori (GIORNI)/(ORE)': [V04, V04_ATT], 'V05 NoiPA RATA': [V05, V05_ATT],
  'V06 domestico prospetto': [V06, V06_ATT], 'V07 colf foglio di calcolo': [V07, V07_ATT], 'V08 etichette su due righe': [V08, V08_ATT],
  'V09 ferie AP e AC': [V09, V09_ATT], 'V10 banca bollettino': [V10, V10_ATT], 'V11 universita': [V11, V11_ATT],
  'V12 sigle IMP. PREV.': [V12, V12_ATT], 'V13 tredicesima a parte': [V13, V13_ATT], 'V14 calendario differito': [V14, V14_ATT],
};
// V15 va letta con pezziFini, non con pezziDi
const FINI = { 'V15 TeamSystem lettere staccate': [V15, V15_ATT] };
module.exports = { VARIANTI, FINI, pezziFini };
