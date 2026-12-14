// 24c.24 (D-181) · regole della lettura dello scontrino (scontrino.js), in Node senza Tesseract: girano anche su GitHub.
// I testi qui sotto imitano quello che Tesseract legge dagli scontrini inventati di tools/scontrini-finti.py (D-089: tutto inventato).
// Regole dello studio di 01 (§2) e di 03 (S8): totale sicuro solo con la riga di conferma e mai oltre 5.000 €; data sicura solo
// se le due letture A e B danno la stessa data e non è nel futuro; negozio sempre una proposta.
const path = require('path');
const { test, expect } = require('@playwright/test');
globalThis.window = globalThis;
require(path.join(__dirname, '..', 'soldirini', 'scontrinocalc.js'));
require(path.join(__dirname, '..', 'soldirini', 'scontrino.js'));
const S = globalThis.Scontrino;
const OGGI = '2026-11-30';
const testo = (righe) => righe.join('\n');
const SUPER = testo(['SUPERMERCATO ESEMPIO', 'VIA DELLE PROVE 27 - ESEMPIO', 'P.IVA 01234567897', 'DOCUMENTO COMMERCIALE', 'di vendita o prestazione',
  'DESCRIZIONE PREZZO(EUR)', 'PANE COMUNE 1,37', 'LATTE INTERO 1,29', 'TOTALE COMPLESSIVO 7,95', 'DI CUI IVA 1,43', 'PAGAMENTO ELETTRONICO 7,95', 'IMPORTO PAGATO 7,95',
  '27/11/2026 08:51', 'DOCUMENTO N. 0012-0034', 'RT 99MEX012345']);

test.describe('24c.24 · scontrino: regole della lettura (studio D-181 §2, 03 S8, D-190 punto 5)', () => {
  test('totale sicuro solo con la riga di conferma; trappole SUBTOTALE, DI CUI IVA, CONTANTE più alto', () => {
    expect(S.totaleDa(SUPER)).toEqual({ v: 7.95, conf: true });
    // contante − resto conferma il totale; «PAGAMENTO CONTANTE» più alto del totale non è il totale
    expect(S.totaleDa(testo(['TOTALE COMPLESSIVO 2,72', 'DI CUI IVA 0,49', 'PAGAMENTO CONTANTE 5,00', 'RESTO 2,28']))).toEqual({ v: 2.72, conf: true });
    // farmacia con lo sconto: il SUBTOTALE è più alto del totale
    expect(S.totaleDa(testo(['SUBTOTALE 21,44', 'SCONTO -2,17', 'TOTALE COMPLESSIVO 19,27', 'DI CUI IVA 3,47', 'IMPORTO PAGATO 19,27']))).toEqual({ v: 19.27, conf: true });
    // senza conferma: letto ma non sicuro
    expect(S.totaleDa(testo(['TOTALE 12,48', 'DI CUI IVA 2,25']))).toEqual({ v: 12.48, conf: false });
    // conferma diversa dal totale (una cifra letta male): non sicuro
    expect(S.totaleDa(testo(['TOTALE 12,48', 'PAGAMENTO ELETTRONICO 12,43']))).toEqual({ v: 12.48, conf: false });
    // senza la riga «TOTALE» la conferma vale solo come «da controllare»
    expect(S.totaleDa(testo(['TOTALE COMPLESSIVO 2, T2', 'IMPORTO PAGATO 2,72']))).toEqual({ v: 2.72, conf: false });
    expect(S.totaleDa('niente da leggere')).toEqual({ v: null, conf: false });
    // migliaia con il punto
    expect(S.totaleDa(testo(['TOTALE COMPLESSIVO 5.348,72', 'IMPORTO PAGATO 5.348,72']))).toEqual({ v: 5348.72, conf: true });
  });
  test('due letture: una confermata basta; due confermate diverse = da controllare; oltre 5.000 € mai sicuro (03 S8)', () => {
    const conf = v => testo([`TOTALE ${v}`, `IMPORTO PAGATO ${v}`]);
    expect(S.analizza(conf('7,95'), 'TOTALE 7,96', OGGI)).toMatchObject({ totale: 7.95, totaleSicuro: true });
    expect(S.analizza('TOTALE 7,96', conf('7,95'), OGGI)).toMatchObject({ totale: 7.95, totaleSicuro: true });
    expect(S.analizza(conf('7,95'), conf('7,96'), OGGI)).toMatchObject({ totale: 7.95, totaleSicuro: false });
    expect(S.analizza('TOTALE 7,95', 'TOTALE 7,95', OGGI)).toMatchObject({ totale: 7.95, totaleSicuro: false });
    expect(S.analizza(conf('5.348,72'), conf('5.348,72'), OGGI)).toMatchObject({ totale: 5348.72, totaleSicuro: false });
    expect(S.analizza(conf('4.999,87'), conf('4.999,87'), OGGI)).toMatchObject({ totale: 4999.87, totaleSicuro: true });
    expect(S.MAX_SICURO).toBe(5000);
  });
  test('data: formati, giorno che esiste, anno 2020-2030; sicura solo se A = B e non nel futuro', () => {
    expect(S.dataDa('27/11/2026 08:51')).toBe('2026-11-27');
    expect(S.dataDa('DATA 21-11-2026 ORA 07:42')).toBe('2026-11-21');
    expect(S.dataDa('14/11/26 19:22')).toBe('2026-11-14');
    expect(S.dataDa('18.11.2026 17:05')).toBe('2026-11-18');
    expect(S.dataDa('31/02/2026')).toBeNull(); // giorno che non esiste
    expect(S.dataDa('12/11/2031')).toBeNull(); // anno fuori dal 2020-2030
    expect(S.dataDa('DOCUMENTO N. 0012-0034 RT 99MEX012345 GASOLIO 21,37 L')).toBeNull(); // numeri che non sono date
    const t = d => testo(['TOTALE 7,95', d]);
    expect(S.analizza(t('27/11/2026'), t('27/11/2026'), OGGI)).toMatchObject({ data: '2026-11-27', dataSicura: true });
    expect(S.analizza(t('27/11/2026'), t('21/11/2026'), OGGI)).toMatchObject({ data: '2026-11-27', dataSicura: false }); // A e B diverse
    expect(S.analizza(t('27/11/2026'), t('niente'), OGGI)).toMatchObject({ data: '2026-11-27', dataSicura: false }); // una sola lettura
    expect(S.analizza(t('27/11/2028'), t('27/11/2028'), OGGI)).toMatchObject({ data: '2028-11-27', dataSicura: false }); // nel futuro
    // data non letta: nessuna data (mai quella di oggi messa dall'app, D-190 punto 5)
    expect(S.analizza(SUPER.replace('27/11/2026 08:51', ''), SUPER.replace('27/11/2026 08:51', ''), OGGI)).toMatchObject({ data: null, dataSicura: false, totale: 7.95 });
  });
  test('negozio: la prima riga con un nome, mai indirizzo, partita IVA o titolo del documento; sempre una proposta', () => {
    expect(S.negozioDa(SUPER)).toBe('Supermercato Esempio');
    expect(S.negozioDa(testo(['BAR DELLA PIAZZA', 'PIAZZA ESEMPIO 3 - PROVA', 'P.IVA 01234567897']))).toBe('Bar della Piazza');
    expect(S.negozioDa(testo(['~ . —', 'VIA DI PROVA 8 - ESEMPIO', 'P.IVA 01234567897', 'DOCUMENTO COMMERCIALE', 'NEGOZIO ESEMPIO']))).toBe('Negozio Esempio');
    expect(S.negozioDa(testo(['DOCUMENTO COMMERCIALE', 'TOTALE 7,95']))).toBe('');
    expect(S.negozioDa('X'.repeat(90)).length).toBeLessThanOrEqual(60); // stessa lunghezza massima delle altre spese (03 S5)
    // il risultato non contiene il testo letto (03 S3): solo i cinque valori
    expect(Object.keys(S.analizza(SUPER, SUPER, OGGI)).sort()).toEqual(['data', 'dataSicura', 'negozio', 'totale', 'totaleSicuro']);
  });
  test('categoria proposta dal nome, anche con le scelte proprie (D-180)', () => {
    expect(S.categoriaDa('Bar Centrale Esempio', [{ id: 'k3x9', nome: 'Bar Centrale' }])).toBe('sc:k3x9');
    expect(S.categoriaDa('Alimentari Esempio', [])).toBe('spesa');
    expect(S.categoriaDa('Stazione di Servizio Esempio', [])).toBe('trasporti');
    expect(S.categoriaDa('', [])).toBe('');
    globalThis.Banca = { catDaNome: n => /trattor/.test(n) ? 'bar' : 'negozio' };
    expect(S.categoriaDa('Trattoria Esempio', [])).toBe('bar'); delete globalThis.Banca;
  });
});
