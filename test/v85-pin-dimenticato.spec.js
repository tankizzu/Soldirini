// 85 (03, 30/12): «Ho dimenticato il PIN» non mostra mai i dati. Prima della 85 toglieva il PIN e sbloccava, e solo dopo
// chiedeva di uscire: con «Annulla», o senza account, Soldirini restava aperta. Ora due conferme, poi si cancellano i dati
// di questo dispositivo (e il token di Google) e per ultimo il PIN; le attese dei PIN sbagliati restano. Dati inventati.
const { test, expect } = require('./helpers/prova');
const { nuovoDispositivo, avviata, DriveFinto, accedi } = require('./helpers/app');
const OGGI = '2026-12-30T10:00:00+01:00';
const LOCALE = 'Soldirini non può recuperare il PIN. Puoi cancellare i dati di questo telefono e ricominciare: poi li riprendi dalla tua ultima copia di sicurezza, se ne hai una.';
const DRIVE = 'Soldirini non può recuperare il PIN. Puoi cancellare i dati di questo dispositivo: rientrando con Google tornano da Drive. Le modifiche non ancora salvate su Drive si perdono.';
const btn = (page, t) => page.locator('#dlgBtns button', { hasText: t });

async function conPin(page) {
  await page.evaluate(() => { impostaPin(); });
  const frase = await page.locator('#pinDim').textContent();
  await page.fill('#pin1', '4826'); await page.fill('#pin2', '4826'); await page.locator('#dlgBtns button').last().click();
  await expect.poll(() => page.evaluate(() => !!localStorage.getItem('soldirini-lock'))).toBe(true);
  return frase;
}
const segna = page => page.evaluate(() => { const I = impost(); I.oraPromemoria = '07:35'; I.updatedAt = Date.now(); changed(); });

test('85 · PIN dimenticato, solo telefono: «Annulla» resta bloccata; dopo le due conferme dati e PIN cancellati, attese tenute', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
  expect(await conPin(page)).toBe('Se lo dimentichi, dovrai cancellare i dati di questo telefono e riprenderli da una copia: fanne una ogni tanto.');
  await segna(page);
  await page.waitForTimeout(600); await page.reload(); await avviata(page);
  await expect(page.locator('#lock')).toBeVisible();
  for (let i = 0; i < 5; i++) await page.evaluate(async () => { $('lockPin').value = '1111'; await provaPin(); });
  expect(await page.evaluate(() => !!localStorage.getItem('soldirini-lock-errori'))).toBe(true);
  // 1ª finestra: si vede sopra il blocco (il clic vero va sul pulsante), «Annulla» non sblocca
  await page.click('#lockForgot');
  await expect(page.locator('#dlgMsg')).toHaveText('Hai dimenticato il PIN?' + LOCALE);
  await btn(page, 'Annulla').click();
  await expect(page.locator('#lock')).toBeVisible();
  // 2ª finestra: «Annulla» non sblocca neanche lì
  await page.click('#lockForgot'); await btn(page, 'Cancella i dati e ricomincia').click();
  await expect(page.locator('#dlgMsg')).toHaveText('Ultima confermaTutto quello che hai inserito sparisce da questo telefono. Non si può annullare.');
  await btn(page, 'Annulla').click();
  await expect(page.locator('#lock')).toBeVisible();
  expect(await page.evaluate(() => [!!localStorage.getItem('soldirini-lock'), impost().oraPromemoria])).toEqual([true, '07:35']);
  // due conferme: si ricarica senza dati e senza PIN
  await page.click('#lockForgot'); await btn(page, 'Cancella i dati e ricomincia').click();
  await Promise.all([page.waitForEvent('load'), btn(page, 'Cancella i dati e ricomincia').click()]);
  await avviata(page);
  await expect(page.locator('#lock')).toBeHidden();
  expect(await page.evaluate(() => [localStorage.getItem('soldirini-lock'), !!localStorage.getItem('soldirini-lock-errori'), impost().oraPromemoria || ''])).toEqual([null, true, '']);
  expect(errori).toEqual([]);
});

test('85 · PIN dimenticato, con Google Drive: frase del modo Drive; dopo le due conferme niente token né account', async ({ browser }) => {
  const drive = new DriveFinto();
  const { page, errori } = await nuovoDispositivo(browser, { drive, ora: OGGI });
  await accedi(page);
  expect(await conPin(page)).toBe('Se lo dimentichi, cancelli i dati di questo dispositivo e rientrando con Google tornano da Drive.');
  await page.waitForTimeout(600); await page.reload(); await avviata(page);
  await expect(page.locator('#lock')).toBeVisible();
  await page.click('#lockForgot');
  await expect(page.locator('#dlgMsg')).toHaveText('Hai dimenticato il PIN?' + DRIVE);
  await btn(page, 'Cancella i dati e ricomincia').click();
  await expect(page.locator('#dlgMsg')).toHaveText('Ultima confermaTutto quello che hai inserito sparisce da questo dispositivo. Non si può annullare.');
  await Promise.all([page.waitForEvent('load'), btn(page, 'Cancella i dati e ricomincia').click()]);
  await avviata(page);
  await expect(page.locator('#lock')).toBeHidden();
  expect(await page.evaluate(() => [localStorage.getItem('soldirini-lock'), localStorage.getItem('soldirini-tok'), DB.meta.account])).toEqual([null, null, null]);
  expect(errori).toEqual([]);
});
