// 37 · S1: conti di prodotti.js senza interfaccia (righe, unione A+B, gruppi, divisione). Solo scontrini INVENTATI (03 P8).
const path = require('path');
const { test, expect } = require('./helpers/prova');
require(path.join(__dirname, '..', 'soldirini', 'prodotti.js'));
const P = globalThis.Prodotti;
const c = v => Math.round(v * 100);

// testo come lo darebbe Tesseract per uno scontrino inventato
const T1 = `MARKET DI PROVA
Corso Finto 3 - Milano
P.IVA 01234567890
DOCUMENTO COMMERCIALE
di vendita o prestazione
DESCRIZIONE IVA Prezzo(€)
PASTA SPAGHETTI 500G 4% 0,79
OLIO EXTRAVERGINE 1L 4% 7,49
SCONTO 20% -1,50
DETERSIVO PIATTI 22% 1,89
MELE GOLDEN 4% 2,37
1,185 kg x 2,00 EUR/kg
BISCOTTI FROLLINI 10% 1,98
2 x 0,99
CROCCHETTE GATTO 22% 4,50
SHAMPOO 22% 2,79
PRODOTTO STRANO XYZ 22% 1,00
BUONO SCONTO -2,00
SUBTOTALE 19,31
TOTALE COMPLESSIVO 19,31
di cui IVA 2,28
Pagamento elettronico 19,31
Importo pagato 19,31
11-12-2026 18:32`;

test.describe('37 · prodotti.js: righe di una lettura', () => {
  test('prodotti, sconto sotto il prodotto, buono generale; righe di peso e quantità saltate; intestazione e pagamento fuori', () => {
    const R = P.righe(T1);
    expect(R.map(x => [x.d, x.v, x.tipo])).toEqual([
      ['PASTA SPAGHETTI 500G', 0.79, 'p'], ['OLIO EXTRAVERGINE 1L', 7.49, 'p'], ['SCONTO', -1.5, 's'], ['DETERSIVO PIATTI', 1.89, 'p'],
      ['MELE GOLDEN', 2.37, 'p'], ['BISCOTTI FROLLINI', 1.98, 'p'], ['CROCCHETTE GATTO', 4.5, 'p'], ['SHAMPOO', 2.79, 'p'],
      ['PRODOTTO STRANO XYZ', 1, 'p'], ['BUONO SCONTO', -2, 'g']]);
    expect(c(P.somma(R))).toBe(1931);
  });
  test('P4: codice fiscale, carta, tessera, punti, IVA e pagamento non diventano mai righe (CARTA IGIENICA sì)', () => {
    const t = `DESCRIZIONE IVA Prezzo(€)
CARTA IGIENICA 4 ROT 22% 2,49
C.F. XXXXXX00X00X000X 0,00
CODICE FISCALE XXXXXX00X00X000X 1,00
XXXXXX00X00X000X 4,00
CARTA ****1234 12,00
CARTA DI CREDITO 12,00
TESSERA 0001234567 5,00
PUNTI FEDELTA 12,00
DI CUI IVA 2,28
BANCOMAT 12,00
LATTE 1L 10% 1,29
TOTALE 3,78`;
    expect(P.righe(t).map(x => x.d)).toEqual(['CARTA IGIENICA 4 ROT', 'LATTE 1L']);
  });
  test('dopo il SUBTOTALE contano solo sconti e buoni sul totale; dopo il TOTALE niente', () => {
    const t = `DESCRIZIONE
PANE 4% 2,10
SUBTOTALE 2,10
SCONTO SOCI -0,10
TOTALE 2,00
LATTE 1,00`;
    expect(P.righe(t).map(x => [x.d, x.v, x.tipo])).toEqual([['PANE', 2.1, 'p'], ['SCONTO SOCI', -0.1, 'g']]);
  });
  test('P5: nomi tagliati a 40 caratteri', () => {
    const r = P.righe('DESCRIZIONE\n' + 'A'.repeat(70) + ' 22% 1,00\n');
    expect(r[0].d.length).toBe(40);
  });
});

test.describe('37 · prodotti.js: unione delle letture A e B', () => {
  const A = [{ d: 'PANE', v: 2.1, tipo: 'p' }, { d: 'FARINA 00', v: 6.69, tipo: 'p' }, { d: 'LATTE', v: 1.29, tipo: 'p' }];
  const B = [{ d: 'PANE', v: 2.1, tipo: 'p' }, { d: 'FARINA 06', v: 0.69, tipo: 'p' }, { d: 'LATTE', v: 1.29, tipo: 'p' }];
  test('se una lettura torna con il totale si usa quella', () => { expect(P.unisci(A, B, 4.08).map(x => x.v)).toEqual([2.1, 0.69, 1.29]); });
  test('se nessuna torna, la combinazione riga per riga che fa tornare il totale', () => {
    const A2 = [...A, { d: 'BURRO', v: 2.29, tipo: 'p' }], B2 = [...B, { d: 'BURRO', v: 2.89, tipo: 'p' }];
    const U = P.unisci(A2, B2, 6.37); expect(U.map(x => x.v)).toEqual([2.1, 0.69, 1.29, 2.29]); expect(U.some(x => x.incerta)).toBe(false);
  });
  test('se niente torna, i prezzi diversi restano «da controllare»', () => {
    const U = P.unisci(A, B, 9.99); expect(U.filter(x => x.incerta).map(x => x.d)).toEqual(['FARINA 00']);
  });
});

test.describe('37 · prodotti.js: gruppi e categorie', () => {
  test('elenco di parole: cibo, casa, persona, bimbi, animali; il resto senza gruppo', () => {
    const G = n => P.gruppo(n);
    expect(['LATTE P.S. 1L', 'MOZZ.FDL 125G', 'PASSATA POMODORO', 'ACQUA NAT 6X1,5L', 'CAFFE MACINATO'].map(G)).toEqual(['cibo', 'cibo', 'cibo', 'cibo', 'cibo']);
    expect(['DET.PIATTI LIM', 'CARTA IGIENICA 4 ROT', 'CANDEGGINA', 'SACCHETTO BIO', 'SPUGNE CUCINA'].map(G)).toEqual(['casa', 'casa', 'casa', 'casa', 'casa']);
    expect(['SHAMPOO', 'DENTIFRICIO', 'SALVIETTE'].map(G)).toEqual(['persona', 'persona', 'persona']);
    expect(['PANNOLINI 4', 'OMOGENEIZZATO'].map(G)).toEqual(['bimbi', 'bimbi']);
    expect(['CROCCHETTE GATTO', 'LETTIERA'].map(G)).toEqual(['animali', 'animali']);
    expect(['PRODOTTO STRANO XYZ', 'ART. 123'].map(G)).toEqual(['', '']);
  });
  test('di partenza casa → 🏠 Casa e bollette, il resto nella categoria della spesa; una scelta propria con un nome adatto prende il suo gruppo', () => {
    expect([P.categoria('cibo', 'spesa', []), P.categoria('casa', 'spesa', []), P.categoria('animali', 'spesa', []), P.categoria('', 'spesa', [])]).toEqual(['spesa', 'casa', 'spesa', 'spesa']);
    const S = [{ id: 'a1', nome: 'Animali' }, { id: 'b1', nome: 'Pulizie' }];
    expect([P.categoria('animali', 'spesa', S), P.categoria('casa', 'spesa', S), P.categoria('bimbi', 'spesa', S)]).toEqual(['sc:a1', 'sc:b1', 'spesa']);
  });
});

test.describe('37 · prodotti.js: divisione (la somma è sempre l’importo della banca)', () => {
  const R0 = () => P.prepara(P.righe(T1), 'spesa', []);
  test('S1: torna; sconto sotto l’olio tolto dall’olio; buono in proporzione; parti = importo della banca al centesimo', () => {
    const D = P.dividi(R0(), 19.31, 19.31, 'spesa');
    expect(D.stato).toBe('S1'); expect(D.ok).toBe(true);
    expect(D.parti.map(p => p.cat)).toEqual(['spesa', 'casa']);
    expect(c(D.parti.reduce((s, p) => s + p.importo, 0))).toBe(1931);
    // casa = 1,89 meno la sua parte del buono (2,00 × 1,89 / 21,31 = 0,18)
    expect(D.parti[1].importo).toBe(1.71);
    expect(D.parti[0].gruppi).toEqual({ animali: 4.5, persona: 2.79 });
    expect(D.resto).toBe(0.91); // righe senza gruppo
  });
  test('S2: scontrino diverso dalla banca → vale la banca, la differenza in «Il resto»', () => {
    const D = P.dividi(R0(), 20, 19.31, 'spesa');
    expect(D.stato).toBe('S2'); expect(c(D.parti.reduce((s, p) => s + p.importo, 0))).toBe(2000); expect(D.resto).toBe(1.6);
  });
  test('S3: righe che non tornano con lo scontrino → differenza nel resto; S4: righe oltre la banca → niente Salva', () => {
    const R = R0(); R.find(x => x.d === 'SHAMPOO').tolta = true;
    const D = P.dividi(R, 19.31, 19.31, 'spesa'); expect(D.stato).toBe('S3'); expect(D.resto).toBe(3.68); expect(c(D.parti.reduce((s, p) => s + p.importo, 0))).toBe(1931);
    const R2 = R0(); R2.find(x => x.d === 'SHAMPOO').v = 12.79;
    const E = P.dividi(R2, 19.31, 19.31, 'spesa'); expect(E.stato).toBe('S4'); expect(E.ok).toBe(false);
  });
  test('una riga spostata a mano va nella sua categoria; il resto resta nella categoria della spesa', () => {
    const R = R0(); R.find(x => x.d === 'CROCCHETTE GATTO').cat = 'altro';
    const D = P.dividi(R, 19.31, 19.31, 'spesa');
    expect(D.parti.map(p => p.cat).sort()).toEqual(['altro', 'casa', 'spesa']); expect(c(D.parti.reduce((s, p) => s + p.importo, 0))).toBe(1931);
  });
});
