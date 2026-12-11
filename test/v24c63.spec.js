// 24c.63 · M6 della prova generale (testo di 03, punto 4; scelta di Ste dell'11/12/2026, «Sì, procedi»):
// l'informativa nomina lo storico delle modifiche tra i «Dati che inserisci». Solo testo. Dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');

test('informativa: lo storico delle modifiche è tra i «Dati che inserisci»; data e versione 24c.63', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: '2026-12-11T08:00:00+01:00', telefono: true });
  await accedi(page); await dopoAvvio(page);
  await page.goto(page.url().replace(/[^/]*$/, 'privacy.html'));
  // la data e la versione le controllano anche le prove dell'informativa (v24c23 e altre); qui basta che ci siano, perché i rami P.IVA le cambiano
  await expect(page.locator('p i').first()).toHaveText(/^Aggiornata .+ \(versione [^)]+\)$/);
  const li = page.locator('li', { hasText: 'Dati che inserisci' });
  await expect(li).toHaveCount(1);
  await expect(li).toContainText('dati per ricevute e note spese (ad esempio nome, indirizzo, codice fiscale, auto), l’elenco delle ultime modifiche (storico), con data, tipo e nome della voce.');
  expect(errori).toEqual([]);
});
