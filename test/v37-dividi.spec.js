// 37 · S1 «Dividi per prodotti» nell'app: riga nella finestra della spesa, lettura, finestra «Dividi la spesa», salvataggio,
// privacy P1-P8 di 03 (consegne/03-scontrino-prodotti.md) e testi di 02 (consegne/02-scontrino-prodotti.md).
// La lettura vera (Tesseract) si prova in v24c25; qui Scontrino.leggi è sostituita con un testo INVENTATO (03 P8, D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, dopoAvvio, BASE } = require('./helpers/app');

const T1 = `MARKET DI PROVA
P.IVA 01234567890
DESCRIZIONE IVA Prezzo(€)
PASTA SPAGHETTI 500G 4% 0,79
OLIO EXTRAVERGINE 1L 4% 7,49
SCONTO 20% -1,50
DETERSIVO PIATTI 22% 1,89
MELE GOLDEN 4% 2,37
BISCOTTI FROLLINI 10% 1,98
CROCCHETTE GATTO 22% 4,50
SHAMPOO 22% 2,79
PRODOTTO STRANO XYZ 22% 1,00
BUONO SCONTO -2,00
SUBTOTALE 19,31
TOTALE COMPLESSIVO 19,31
Pagamento elettronico 19,31`;
const NOMI = ['PASTA SPAGHETTI', 'OLIO EXTRAVERGINE', 'DETERSIVO PIATTI', 'MELE GOLDEN', 'BISCOTTI FROLLINI', 'CROCCHETTE GATTO', 'SHAMPOO', 'PRODOTTO STRANO'];

async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: '2026-12-13T10:00:00+01:00', telefono: true });
  await d.page.waitForFunction(() => window.Veloce && window.Dividi && window.Prodotti && Archivio.avviata); await dopoAvvio(d.page);
  d.console = []; d.page.on('console', m => d.console.push(m.text()));
  // lettura finta: modo 'ok' (testo), 'rete' (senza internet), 'vuoto' (nessuna riga), 'lenta' (aspetta finché non si annulla)
  await d.page.evaluate(() => {
    window.__T = ''; window.__modo = 'ok';
    Scontrino.leggi = async (f, st) => {
      if (__modo === 'rete') { const e = new Error('rete'); e.rete = true; throw e; }
      if (__modo === 'lenta') await new Promise(ok => { const t = setInterval(() => { if (st.annullata) { clearInterval(t); ok(); } }, 20); });
      const t = __modo === 'vuoto' ? 'TOTALE 19,31' : __T;
      const r = Scontrino.analizza(t, t, '2026-12-13'); r.righe = Prodotti.unisci(Prodotti.righe(t), Prodotti.righe(t), r.totale); return r;
    };
  });
  return d;
}
async function spesa(page, imp = '19,31') {
  await page.evaluate(i => Veloce.daLink({ spesa: i, dove: 'Market di Prova', data: '2026-12-13' }), imp);
  await expect(page.locator('#vlModal')).toBeVisible();
  await page.selectOption('#vlCat', 'spesa');
}
const leggi = (page, t = T1) => page.evaluate(x => { window.__T = x; }, t).then(() =>
  page.setInputFiles('#vlDivFile', { name: 'scontrino-finto.jpg', mimeType: 'image/jpeg', buffer: Buffer.from([0xff, 0xd8, 0xff, 0xd9]) }));
const spese = page => page.evaluate(() => Object.values(D().spesePers || {}).map(s => [s.data, s.cat, s.importo, s.nota]).sort((a, b) => b[2] - a[2]));
const memorie = page => page.evaluate(async () => {
  const out = [JSON.stringify({ ...localStorage }), JSON.stringify({ ...sessionStorage })];
  for (const { name } of (await indexedDB.databases())) {
    const db = await new Promise((ok, ko) => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result); r.onerror = ko; });
    for (const st of db.objectStoreNames) out.push(JSON.stringify(await new Promise(ok => { const r = db.transaction(st).objectStore(st).getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); })));
    db.close();
  }
  return out.join('\n');
});
const senzaProdotti = async page => {
  const m = await memorie(page), dom = await page.evaluate(() => document.documentElement.outerHTML);
  for (const n of NOMI) { expect(m).not.toContain(n); expect(dom).not.toContain(n); }
  await expect(page.locator('#dvModal')).toHaveCount(0);
};

test.describe('37 · Dividi per prodotti', () => {
  test('la riga compare solo con 🛒 Supermercato (P7) e ha i testi di 02', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await spesa(page);
    await expect(page.locator('#vlDiv')).toBeVisible();
    await expect(page.locator('#vlDiv')).toContainText('📷 Dividi per prodotti');
    await expect(page.locator('#vlDiv')).toContainText('Non salva la foto né i prodotti');
    await expect(page.locator('#vlDivL6')).toBeHidden();
    await page.selectOption('#vlCat', 'casa'); await expect(page.locator('#vlDiv')).toBeHidden();
    await page.selectOption('#vlCat', 'spesa'); await expect(page.locator('#vlDiv')).toBeVisible();
    expect(await page.locator('#vlDivFile').getAttribute('name')).toBeNull();
    expect(errori).toEqual([]);
  });

  test('S1: lettura → finestra divisa; Salva 2 spese → due spese col negozio della banca, somma = banca; niente prodotti in memoria (P1, P6, P8a/b)', async ({ browser }) => {
    const d = await telefono(browser), { page, errori } = d;
    await spesa(page); await leggi(page);
    await expect(page.locator('#dvModal')).toBeVisible();
    await expect(page.locator('#dvNeg')).toHaveText('Market di Prova · domenica 13 dicembre');
    await expect(page.locator('#dvStato')).toHaveText('✓ Lo scontrino torna con la banca.');
    await expect(page.locator('details[data-parte]')).toHaveCount(2);
    await expect(page.locator('details[data-parte="spesa"] .dvv')).toHaveText(/17,60/);
    await expect(page.locator('details[data-parte="casa"] .dvv')).toHaveText(/1,71/);
    await expect(page.locator('.dvdicui')).toHaveCount(2);
    await expect(page.locator('.dvresto')).toContainText('Il resto');
    await expect(page.locator('#dvOk')).toHaveText('Salva 2 spese'); await expect(page.locator('#dvOk')).toBeEnabled();
    // P2: campi senza name; P4: P.IVA, totale e pagamento non diventano righe
    await page.locator('details[data-parte="spesa"] summary').click();
    await expect(page.locator('#dvModal .dvrb', { hasText: 'P.IVA' })).toHaveCount(0);
    await expect(page.locator('#dvModal .dvrb', { hasText: 'Pagamento' })).toHaveCount(0);
    await page.locator('.dvrb', { hasText: 'SHAMPOO' }).click();
    expect(await page.locator('#dvPrezzo').getAttribute('name')).toBeNull();
    expect(await page.locator('#dvPrezzo').getAttribute('autocomplete')).toBe('off');
    await page.locator('.dvrb', { hasText: 'SHAMPOO' }).click();
    await page.click('#dvOk');
    await expect(page.locator('#vlModal')).toBeHidden();
    await expect(page.locator('.toast').last()).toContainText('2 spese segnate: 19,31');
    expect(await spese(page)).toEqual([['2026-12-13', 'spesa', 17.6, 'Market di Prova'], ['2026-12-13', 'casa', 1.71, 'Market di Prova']]);
    await senzaProdotti(page);
    expect(d.console.filter(t => NOMI.some(n => t.includes(n)))).toEqual([]);
    // L6: dalla seconda volta la frase sullo scontrino lungo; il segno in memoria è solo «1»
    expect(await page.evaluate(() => localStorage.getItem('soldirini-dividi-usato'))).toBe('1');
    await spesa(page, '5,00'); await expect(page.locator('#vlDivL6')).toBeVisible();
    expect(errori).toEqual([]);
  });

  test('chiudere senza salvare non lascia niente; «Sposta in» e «Correggi il prezzo»; S4 toglie il Salva', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await spesa(page); await leggi(page);
    // «di cui 🐾 Animali» spostato in Altro → una parte in più
    await page.locator('select[data-gruppo="animali"]').selectOption('altro');
    await expect(page.locator('details[data-parte]')).toHaveCount(3);
    await expect(page.locator('details[data-parte="altro"] .dvv')).toHaveText(/4,/);
    await expect(page.locator('#dvOk')).toHaveText('Salva 3 spese');
    // prezzo sbagliato oltre la banca → S4, Salva spento
    await page.locator('details[data-parte="spesa"] summary').click();
    await page.locator('.dvrb', { hasText: 'SHAMPOO' }).click();
    await page.fill('#dvPrezzo', '12,79'); await page.locator('#dvPrezzo').dispatchEvent('change');
    await expect(page.locator('#dvStato')).toContainText('Le righe fanno più della spesa');
    await expect(page.locator('#dvOk')).toBeDisabled();
    // «Togli la riga» (l'editor della riga resta aperto dopo la correzione) → S3, Salva di nuovo acceso
    await page.click('[data-togli]');
    await expect(page.locator('#dvStato')).toContainText('Controlla quelle in arancione');
    await expect(page.locator('#dvOk')).toBeEnabled();
    await page.click('#dvClose');
    await senzaProdotti(page);
    expect(await spese(page)).toEqual([]);
    await expect(page.locator('#vlModal')).toBeVisible(); // la spesa della banca resta da confermare
    expect(errori).toEqual([]);
  });

  test('P8d: un nome con HTML resta testo; S2 scontrino diverso dalla banca', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await spesa(page, '20,00');
    await leggi(page, T1.replace('PRODOTTO STRANO XYZ', '<img src=x onerror=window.__x=1>'));
    await expect(page.locator('#dvStato')).toContainText('Lo scontrino è di 19,31');
    await expect(page.locator('#dvStato')).toContainText('vale la cifra della banca');
    await page.locator('details[data-parte="spesa"] summary').click();
    await expect(page.locator('#dvModal img')).toHaveCount(0);
    await expect(page.locator('.dvrb', { hasText: 'ONERROR' })).toHaveCount(1); // < e > tolti già dalla lettura delle righe
    expect(await page.evaluate(() => window.__x)).toBeUndefined();
    await page.click('#dvOk');
    expect((await spese(page)).reduce((s, x) => s + Math.round(x[2] * 100), 0)).toBe(2000);
    expect(errori).toEqual([]);
  });

  test('«Salva come una spesa sola»; senza internet L4; nessuna riga L5; Annulla durante la lettura', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await spesa(page); await page.evaluate(() => { __modo = 'rete'; }); await leggi(page);
    await expect(page.locator('#vlDivMsg')).toHaveText(/Per leggere lo scontrino serve internet/);
    await page.evaluate(() => { __modo = 'vuoto'; }); await leggi(page);
    await expect(page.locator('#vlDivMsgT')).toHaveText(/Lo scontrino non si legge/);
    await page.evaluate(() => { __modo = 'lenta'; }); await leggi(page);
    await expect(page.locator('#vlLeggo')).toBeVisible();
    await expect(page.locator('#vlLeggo')).toContainText('Soldirini sta leggendo lo scontrino…');
    await page.click('#vlLeggoNo'); await expect(page.locator('#vlLeggo')).toBeHidden();
    await page.waitForTimeout(100); await expect(page.locator('#dvModal')).toHaveCount(0);
    await page.evaluate(() => { __modo = 'ok'; }); await leggi(page);
    await page.click('#dvUna');
    await expect(page.locator('#vlModal')).toBeHidden();
    expect(await spese(page)).toEqual([['2026-12-13', 'spesa', 19.31, 'Market di Prova']]);
    await senzaProdotti(page);
    expect(errori).toEqual([]);
  });

  test('doppione dopo una spesa divisa: solo avviso, [Segna lo stesso] salva', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await spesa(page); await leggi(page); await page.click('#dvOk'); await expect(page.locator('#vlModal')).toBeHidden();
    await spesa(page); await leggi(page); await page.click('#dvOk');
    await expect(page.locator('#dvDoppio')).toBeVisible();
    await expect(page.locator('#dvDoppioT')).toHaveText('C’è già una spesa di 19,31 € il 13/12 (Market di Prova, divisa in 2). È la stessa?');
    await page.click('#dvDopNo'); await expect(page.locator('#dvDoppio')).toBeHidden(); await expect(page.locator('#dvOk')).toBeVisible();
    await page.click('#dvOk'); await page.click('#dvDopSi');
    await expect(page.locator('#vlModal')).toBeHidden();
    expect((await spese(page)).length).toBe(4);
    expect(errori).toEqual([]);
  });
});
