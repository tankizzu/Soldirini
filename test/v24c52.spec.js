// 24c.52 · piano di stabilizzazione delle funzioni di base (Ste, 08/12/2026): le prove ripetono quello che fa la persona col dito,
// sul telefono (390 × 844). Orologio fisso all'08/12/2026, dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');

const OGGI = '2026-12-08T21:00:00+01:00';
async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, telefono: true });
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && window.Entrate && Archivio.avviata); await dopoAvvio(d.page);
  return d;
}
const spese = page => page.evaluate(() => Object.values(D().spesePers || {}).filter(x => !x.deleted).map(x => [x.data, x.importo, x.cat, x.nota]).sort());
// apre una sezione di «Nuova attività» col tocco, se è chiusa
const apriSez = async (page, t) => { const d = page.locator('#evModal details', { has: page.locator('summary', { hasText: t }) }).first();
  if ((await d.getAttribute('open')) === null) await d.locator('summary').first().click(); await expect(d).toHaveAttribute('open', ''); };
const nuovaSpesa = async (page, cat, imp, nota = '') => {
  await page.click('nav.tabs button:has-text("Calendario")'); await page.click('#fab'); await expect(page.locator('#evModal')).toBeVisible();
  await apriSez(page, 'Spese giornaliere'); await page.click(`#evModal button:has-text("${cat}")`); await page.fill('#spPImp', imp); if (nota) await page.fill('#spPNota', nota);
};

test.describe('24c.52 · 3: chiudere «Nuova attività» con qualcosa di non salvato chiede prima', () => {
  test('spesa aggiunta e ×: «Resta qui» non chiude, «Non salvare» chiude senza salvare, «Salva» salva', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await nuovaSpesa(page, 'Bar e ristoranti', '4', 'caffè'); await page.click('#spPAdd');
    await page.click('#evClose');
    await expect(page.locator('#dlg')).toBeVisible(); await expect(page.locator('#dlgMsg')).toContainText('Salvare quello che hai scritto?'); await expect(page.locator('#dlgMsg')).toContainText('Spese giornaliere');
    await page.click('#dlgBtns button:has-text("Resta qui")'); await expect(page.locator('#dlg')).toBeHidden(); await expect(page.locator('#evModal')).toBeVisible();
    await page.click('#evClose'); await page.click('#dlgBtns button:has-text("Non salvare")');
    await expect(page.locator('#evModal')).toBeHidden(); expect(await spese(page)).toEqual([]);
    await nuovaSpesa(page, 'Bar e ristoranti', '4', 'caffè'); await page.click('#spPAdd');
    await page.click('#evClose'); await page.click('#dlgBtns button:has-text("Salva")');
    await expect(page.locator('#evModal')).toBeHidden(); expect(await spese(page)).toEqual([['2026-12-08', 4, 'bar', 'caffè']]);
    expect(errori).toEqual([]);
  });

  test('anche solo l’importo scritto (senza «+ Aggiungi spesa»), toccando fuori o con Esc; senza niente di scritto chiude subito', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await nuovaSpesa(page, 'Supermercato', '12,30');
    await page.keyboard.press('Escape'); await expect(page.locator('#dlg')).toBeVisible();
    await page.click('#dlgBtns button:has-text("Salva")'); await expect(page.locator('#evModal')).toBeHidden();
    expect(await spese(page)).toEqual([['2026-12-08', 12.3, 'spesa', '']]);
    await page.click('#fab'); await expect(page.locator('#evModal')).toBeVisible();
    await page.click('#evClose'); await expect(page.locator('#evModal')).toBeHidden(); await expect(page.locator('#dlg')).toBeHidden();
    await page.click('#fab'); await page.mouse.click(195, 20); await expect(page.locator('#evModal')).toBeHidden(); await expect(page.locator('#dlg')).toBeHidden();
    expect(errori).toEqual([]);
  });
});
