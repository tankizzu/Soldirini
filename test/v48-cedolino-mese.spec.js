// 48 · B1 (revisione F5 di 04, ok di Ste del 16/12): un cedolino scritto a mano spostato in un altro mese resta «Scritto a mano».
// Prima il vecchio veniva segnato tolto prima di leggerlo, quindi la lettura non passava e l'etichetta diventava «Cedolino ✓».
// Il file non passa al mese nuovo (è salvato con il mese vecchio), come prima. Solo dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi } = require('./helpers/app');

const ORA = '2026-12-03T10:00:00+01:00';

test('cedolino scritto a mano spostato da novembre a ottobre: resta «Scritto a mano», il vecchio è tolto', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { ora: ORA, drive: new DriveFinto() });
  await accedi(page);
  await page.evaluate(() => { D().pensione = D().pensione || {}; D().pensione.profilo = { lordoMese: '1000', dal: '2020-01', annoNascita: '1956', anniContributi: '30', prima: 'dipendente', updatedAt: Date.now() }; changed(); render(); });
  // scritto a mano a novembre
  await page.evaluate(() => Pensione.apriCedolino('2026-11', false));
  await page.click('#cdManuale');
  await page.fill('#cd-pensioneLorda', '1000'); await page.fill('#cd-netto', '898');
  await page.click('#cdSave');
  await expect(page.locator('#cdModal')).toBeHidden();
  expect(await page.evaluate(() => D().cedolini['2026-11'].lettura)).toEqual({ manuale: true });
  // riaperto e spostato a ottobre
  await page.evaluate(() => Pensione.apriCedolino('2026-11', true));
  await page.fill('#cdMese', '2026-10');
  await page.click('#cdSave');
  await expect(page.locator('#cdModal')).toBeHidden();
  const [nuovo, vecchio] = await page.evaluate(() => [D().cedolini['2026-10'], D().cedolini['2026-11']]);
  expect(vecchio.deleted).toBe(true);
  expect(nuovo).toMatchObject({ mese: '2026-10', pensioneLorda: '1000', netto: '898', deleted: false, lettura: { manuale: true } });
  expect(nuovo.file).toBeUndefined();
  // l'etichetta nella pagina Pensione
  await page.evaluate(() => { tab = 'pen'; render(); });
  await expect(page.locator('#penBody [data-cdm="2026-10"] small')).toHaveText('Scritto a mano');
  await expect(page.locator('#penBody [data-cdm="2026-11"] .tx')).toContainText('Manca il cedolino');
  expect(errori).toEqual([]);
});
