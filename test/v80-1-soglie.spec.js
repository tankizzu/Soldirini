// 80.1: «Cambia i limiti» delle soglie non sparisce più. Se Tasse si ridisegna mentre un campo di #tasList è cambiato e ancora
// col cursore (per esempio il giro di 60 secondi mentre scrivi «Addizionali %»), il browser manda «change» nel mezzo del disegno:
// il secondo disegno, dentro il primo, buttava via la scheda delle soglie con #soglieEd (errore in renderImpost). Dati inventati.
const { test, expect } = require('./helpers/prova');
const { nuovoDispositivo } = require('./helpers/app');
const { OGGI, anno } = require('./helpers/ordinario');

const apriTasse = page => page.evaluate(() => { vaiA('tas'); for (const d of document.querySelectorAll('#tasList details')) d.open = true; });
const soglie = page => page.evaluate(() => ({ ed: document.querySelectorAll('#soglieEd input[data-sg]').length, cambia: !!document.querySelector('details[data-fold="tasc:Soglie dell’anno"] #soglieCambia') }));

test('Tasse si ridisegna mentre scrivi «Addizionali %»: il valore si salva, le soglie e «Cambia i limiti» restano, nessun errore', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
  await anno(page); await apriTasse(page);
  const prima = await soglie(page); expect(prima.ed).toBeGreaterThan(0); expect(prima.cambia).toBe(true);
  await page.locator('#tasAdd').fill('2,6'); // il cursore resta nel campo
  await page.evaluate(() => renderTasse()); // come il giro di 60 secondi
  await page.waitForTimeout(200);
  expect(await soglie(page)).toEqual(prima);
  expect(await page.evaluate(() => impost().tasse['2026'].add)).toBe('2,6');
  await expect(page.locator('#tasAdd')).toHaveValue('2,6');
  expect(errori).toEqual([]);
});

test('anche con «change» mandato dalla pagina e poi il campo tolto (come nelle prove): le soglie restano', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
  await anno(page); await apriTasse(page);
  const prima = await soglie(page);
  await page.locator('#tasAdd').fill('2,6'); await page.locator('#tasAdd').dispatchEvent('change');
  await page.waitForTimeout(200);
  expect(await soglie(page)).toEqual(prima);
  // e i limiti si cambiano ancora
  await page.locator('#soglieEd input[data-sg="0"]').fill('16000'); await page.locator('#soglieEd input[data-sg="0"]').press('Tab');
  expect(await page.evaluate(() => impost().soglie[0].limite)).toBe(16000);
  expect(errori).toEqual([]);
});
