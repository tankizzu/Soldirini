// 57 (richiesta di Ste del 19/12): nella scena del Riepilogo niente più colonne dei mesi sotto la cifra,
// e la cifra (anche il totale dell'anno) resta sempre dentro i margini di 16 px (60, tela S3; prima 20) dello schermo. Solo dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo } = require('./helpers/app');

const OGGI = '2026-12-18T10:00:00+01:00';
async function telefono(browser, largo, grande, moto = 'reduce') {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, contesto: { viewport: { width: largo, height: 740 }, reducedMotion: moto } });
  await d.page.waitForFunction(() => window.Entrate && window.Stip15 && window.Archivio && Archivio.avviata && window.ScenaArg);
  await d.page.evaluate(grande => {
    const l = Stip15.nuovoLavoro('fisso'); l.id = 'lx'; l.nome = 'Ditta Esempio'; l.dal = '2025-01-01'; l.paga = { tipo: 'mensile', importo: '1800', divisore: 168 };
    for (const g of [1, 2, 3, 4, 5]) l.settimana[g] = { da: '09:00', a: '17:00', pausa: '60' };
    D().lavori = { lx: l }; D().buste = {}; D().entrate = { 'v24|risposta': { risposta: 'no', updatedAt: 1 } };
    D().spesePers = {}; if (grande) for (const m of ['03', '06', '09', '11']) D().spesePers['s' + m] = { id: 's' + m, data: `2026-${m}-05`, importo: 287654.32, cat: 'spesa', nota: 'Spesa inventata', created: 1, updatedAt: 1 };
    changed(); cur = '2026-12'; rieMode = 'mese'; vaiA('rie'); scrollTo(0, 0);
  }, grande);
  await d.page.evaluate(() => document.fonts.ready);
  return d;
}
// la cifra intera (numero ed €) sta fra 16 px e (larghezza − 16 px), e nulla del numero è tagliato
const misura = page => page.evaluate(() => {
  const b = document.getElementById('srCifraBox'), n = document.getElementById('srCifra'), e = b.lastElementChild;
  const rb = b.getBoundingClientRect(), rn = n.getBoundingClientRect(), re = e.getBoundingClientRect();
  return { sx: rb.left, dx: rb.right, vw: innerWidth, nDx: rn.right, eDx: re.right, taglia: b.scrollWidth > b.clientWidth + 1, testo: n.textContent, px: parseFloat(getComputedStyle(n).fontSize) };
});

test.describe('57 · scena senza mesi, cifra dentro lo schermo', () => {
  test('nessun argomento ha le colonne dei mesi; le frecce cambiano ancora il mese', async ({ browser }) => {
    const { page, errori } = await telefono(browser, 360, false);
    for (const t of ['rie', 'dlav', 'dsp', 'dinc', 'tas']) {
      await page.click(`#scenaRie [data-arg=${t}]`);
      await expect(page.locator('#scenaRie .colonne, #srCol')).toHaveCount(0);
    }
    await page.click('#scenaRie [data-arg=rie]');
    // una spesa inventata a dicembre, con la data del telefono (18/12): la frase non dipende dall'orologio della macchina
    await page.evaluate(() => { D().spesePers.sx = { id: 'sx', data: '2026-12-02', importo: 48.5, cat: 'spesa', nota: 'Spesa inventata', created: 1, updatedAt: 1 }; changed(); render(); });
    await expect(page.locator('#srFrase')).toBeHidden(); // 60 (S5): in Tutto niente frase sotto la scena (prima: «A dicembre non ci sono ancora entrate e sono usciti …»)
    await page.click('#srPrima'); expect(await page.evaluate(() => cur)).toBe('2026-11');
    expect(errori).toEqual([]);
  });

  for (const largo of [320, 360, 412])
    test(`${largo} px: il totale dell'anno, anche enorme, resta dentro i margini`, async ({ browser }) => {
      const { page, errori } = await telefono(browser, largo, true);
      await page.click('#srQuando'); expect(await page.evaluate(() => rieMode)).toBe('anno');
      for (const t of ['dsp', 'rie']) {
        await page.click(`#scenaRie [data-arg=${t}]`);
        // la misura si fa al fotogramma dopo il disegno
        await expect.poll(async () => { const x = await misura(page); return x.dx <= x.vw - 16 + 0.5 && !x.taglia; }).toBe(true);
        const m = await misura(page);
        expect(m.testo.replace(/\D/g, '').length).toBeGreaterThanOrEqual(8); // almeno 6 cifre prima della virgola
        expect(m.sx).toBeGreaterThanOrEqual(16 - 0.5);
        expect(m.dx).toBeLessThanOrEqual(m.vw - 16 + 0.5);
        expect(m.eDx).toBeLessThanOrEqual(m.dx + 0.5); // anche il simbolo € è dentro
        expect(m.taglia).toBe(false); // niente tagliato: la cifra si è rimpicciolita
        expect(m.px).toBeLessThan(64);
      }
      // il confronto sotto (media al mese) va a capo invece di uscire
      const s = await page.locator('#srScarto').evaluate(e => [e.getBoundingClientRect().right, e.scrollWidth <= e.clientWidth + 1, innerWidth]);
      expect(s[0]).toBeLessThanOrEqual(s[2] - 16 + 0.5); expect(s[1]).toBe(true);
      expect(errori).toEqual([]);
    });

  test('con le animazioni: alla fine della corsa la cifra dell’anno è dentro i margini e niente è tagliato', async ({ browser }) => {
    const { page, errori } = await telefono(browser, 360, true, 'no-preference');
    await page.click('#srQuando'); await page.click('#scenaRie [data-arg=dsp]');
    await expect.poll(async () => { const m = await misura(page); return m.testo === '1.150.617,28' && m.dx <= m.vw - 16 + 0.5 && m.eDx <= m.dx + 0.5 && !m.taglia; }, { timeout: 3000 }).toBe(true);
    expect(errori).toEqual([]);
  });

  test('una cifra corta resta grande; girando lo schermo la grandezza si rifà', async ({ browser }) => {
    const { page, errori } = await telefono(browser, 360, true);
    await page.click('#scenaRie [data-arg=dsp]'); // a dicembre niente spese: 0,00 (le spese grandi sono in altri mesi)
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    let m = await misura(page); expect(m.testo).toBe('0,00'); expect(m.px).toBeGreaterThanOrEqual(64);
    await page.click('#scenaRie [data-arg=rie]'); await page.click('#srQuando');
    await page.setViewportSize({ width: 320, height: 740 });
    await expect.poll(async () => { const x = await misura(page); return x.dx <= x.vw - 16 + 0.5 && !x.taglia; }).toBe(true);
    const stretto = (await misura(page)).px;
    await page.setViewportSize({ width: 740, height: 360 });
    await expect.poll(async () => (await misura(page)).px).toBeGreaterThan(stretto); // più spazio: la cifra torna più grande
    m = await misura(page); expect(m.taglia).toBe(false);
    expect(errori).toEqual([]);
  });
});
