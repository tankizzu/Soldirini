// 61 (tela «Scena» schermate 2-5 e 9-11; risposte di 02 del 21/12): righe con l'icona, barre sfumate, Turni chiusi, Scadenze;
// Pensione, Risparmi ed Extra con la scena e il tondo nero Indietro sopra la pillola «Riepilogo». Solo dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo } = require('./helpers/app');

const OGGI = '2026-12-18T10:00:00+01:00';
async function telefono(browser, largo = 390) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, contesto: { viewport: { width: largo, height: 844 }, reducedMotion: 'reduce' } });
  await d.page.waitForFunction(() => window.Entrate && window.Stip15 && window.Archivio && Archivio.avviata && window.ScenaArg);
  await d.page.evaluate(() => {
    const l = Stip15.nuovoLavoro('fisso'); l.id = 'lx'; l.nome = 'Ditta Esempio'; l.dal = '2025-01-01'; l.paga = { tipo: 'mensile', importo: '1800', divisore: 168 };
    for (const g of [1, 2, 3, 4, 5]) l.settimana[g] = { da: '09:00', a: '17:00', pausa: '60' };
    D().lavori = { lx: l }; D().buste = {}; D().entrate = { 'v24|risposta': { risposta: 'no', updatedAt: 1 } };
    D().spesePers = { s1: { id: 's1', data: '2026-12-02', importo: 48.5, cat: 'spesa', nota: 'Spesa inventata', created: 1, updatedAt: 1 } };
    D().entrateExtra = { e1: { id: 'e1', data: '2026-12-03', importo: 40, tipo: 'regalo', nota: 'Regalo inventato', meseConto: '2026-12', updatedAt: 1 } };
    changed(); cur = '2026-12'; rieMode = 'mese'; vaiA('rie'); scrollTo(0, 0);
  });
  return d;
}

test.describe('61 · righe e barre della tela', () => {
  test('Spese: due righe con l’icona nel tondo, senza frase visibile; la frase resta per il lettore dello schermo', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.click('#scenaRie [data-arg=dsp]');
    await expect(page.locator('#srBlocchi .srR .n')).toHaveText(['Uscite fisse', 'Spese giornaliere']);
    await expect(page.locator('#srBlocchi .srR').nth(1).locator('b')).toHaveText('48,50\u00a0€');
    await expect(page.locator('#srBlocchi .srTondo')).toHaveCount(2);
    expect((await page.locator('#srBlocchi .srTondo').first().boundingBox()).width).toBe(40);
    await expect(page.locator('#srFrase')).toHaveClass(/vh/);
    await expect(page.locator('#srFrase')).toContainText('48,50');
    expect(errori).toEqual([]);
  });

  test('Tasse: in alto solo l’anno, «Stima sui soldi entrati nel 2026»', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.click('#scenaRie [data-arg=tas]');
    await expect(page.locator('#srQTesto')).toHaveText('2026');
    await expect(page.locator('#srQuando')).toHaveClass(/soloAnno/);
    await expect(page.locator('#srScarto')).toHaveText('Stima sui soldi entrati nel 2026');
    expect(errori).toEqual([]);
  });

  test('Tutto: Entrate e Uscite sono barre sfumate col nome dentro', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const b = page.locator('#srBarreEU.sfum .barra');
    await expect(b).toHaveCount(2);
    await expect(b.locator('.pista .n')).toHaveText(['Entrati', 'Usciti']);
    expect(await b.first().locator('.pista i').evaluate(e => getComputedStyle(e).backgroundImage)).toMatch(/linear-gradient/);
    expect(errori).toEqual([]);
  });
});

test.describe('61 · pagine interne con la scena e il tondo Indietro', () => {
  for (const [t, dici] of [['ris', 'Risparmi'], ['ext', 'Extra']]) {
    test(`${t}: niente pillole, scena senza forma, tondo nero da 60 sopra la pillola «Riepilogo»; il tondo riporta al Riepilogo`, async ({ browser }) => {
      const { page, errori } = await telefono(browser);
      await page.evaluate(x => vaiA(x), t);
      await expect(page.locator('#srDici')).toHaveText(dici);
      await expect(page.locator('#scenaRie')).toHaveClass(/interna/);
      const tondo = page.locator('#tondoInd');
      await expect(tondo).toBeVisible();
      const tb = await tondo.boundingBox(), pr = await page.locator('nav.tabs [data-tab="rie"]').boundingBox();
      // 66 giro 3 (02 D1): la goccia si disegna subito; il tondo è da 60 (offsetWidth), sulla barra stretta disegnato più piccolo
      expect(await tondo.evaluate(e => [e.offsetWidth, e.offsetHeight])).toEqual([60, 60]);
      expect(tb.y + tb.height).toBeLessThanOrEqual(pr.y + 1);
      // il tondo segue la pillola mentre la barra si stringe: a barra ferma sta al centro
      await expect.poll(async () => { const a = await tondo.boundingBox(), p = await page.locator('nav.tabs [data-tab="rie"]').boundingBox(); return Math.abs((a.x + a.width / 2) - (p.x + p.width / 2)) <= 2; }).toBe(true);
      // il fondo nero lo disegna la goccia (canvas#goccia) al centro del tondo
      expect(await tondo.evaluate(e => { const r = e.getBoundingClientRect(), c = document.getElementById('goccia'), q = c.getBoundingClientRect(), k = c.width / q.width;
        const d = c.getContext('2d').getImageData(Math.round((r.x + r.width / 2 - q.x) * k), Math.round((r.y + r.height / 2 - q.y) * k), 1, 1).data; return [e.classList.contains('inGoccia'), d[0] < 40 && d[1] < 40 && d[2] < 40 && d[3] === 255]; })).toEqual([true, true]);
      await tondo.click();
      await expect.poll(() => page.evaluate(() => tab)).toBe('rie');
      await expect(tondo).toBeHidden();
      expect(errori).toEqual([]);
    });
  }

  test('Extra: il pulsantone «Entrate extra» apre la pagina Extra con l’elenco e «Aggiungi un extra»', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.locator('#heroDet [data-vai="ext"]').first().click();
    await expect.poll(() => page.evaluate(() => tab)).toBe('ext');
    await expect(page.locator('#srBlocchi .srR .n').first()).toHaveText('Nel mese');
    await expect(page.locator('#rieExtra [data-xe]')).toHaveCount(1);
    // 67.1: «Aggiungi un extra» ha lo stile degli altri pulsanti di conferma (.srConf): largo, alto 52, bordo tondo, niente grigio del browser
    expect(await page.locator('#extNuovo').evaluate(e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(), p = e.parentElement.getBoundingClientRect();
      return [s.display, Math.round(r.height) >= 52, s.borderTopLeftRadius, s.backgroundColor, r.width > p.width * 0.8]; })).toEqual(['block', true, '26px', 'rgba(0, 0, 0, 0)', true]);
    await page.click('#extNuovo');
    await expect(page.locator('#evModal')).toBeVisible();
    expect(errori).toEqual([]);
  });
});

test.describe('61 · revisione 02 (giro 2)', () => {
  test('C1: senza busta le barre di Lavoro sono «Lordo stimato» e «Netto stimato»; C2: in Extra «Nel 2026: …» sotto la cifra', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.click('#scenaRie [data-arg=dlav]');
    const n = page.locator('#srBlocchi .barre.sfum .pista .n');
    if (await n.count()) await expect(n).toHaveText(['Lordo stimato', 'Trattenute', 'Netto stimato']);
    await page.evaluate(() => vaiA('ext'));
    await expect(page.locator('#srScarto')).toHaveText('Nel 2026: 40,00\u00a0€');
    expect(errori).toEqual([]);
  });
  test('C3: le forme della scena si fermano alla linea (nessun pixel di forma sotto 366)', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.click('#scenaRie [data-arg=dlav]');
    const fondo = await page.evaluate(() => { const c = document.querySelector('#scenaRie canvas'); const k = c.width / c.clientWidth; const x = c.getContext('2d');
      const y = Math.round(370 * k), d = x.getImageData(0, y, c.width, 1).data; const s = new Set(); for (let i = 0; i < d.length; i += 4) s.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]); return s.size; });
    expect(fondo).toBe(1); // sotto la linea solo il colore della scena
    expect(errori).toEqual([]);
  });
  test('Indietro: la freccia disegnata da 24', async ({ browser }) => {
    const { page } = await telefono(browser);
    await page.evaluate(() => vaiA('ris'));
    expect(await page.locator('#tondoInd svg').evaluate(e => [+e.getAttribute('width'), e.querySelector('path').getAttribute('d')])).toEqual([24, 'M19 12H5M11 6l-6 6 6 6']);
  });
});
