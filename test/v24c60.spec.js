// 24c.60 · M2 della prova generale (scelta di Ste del 10/12/2026, «Sì, procedi»):
// quando «Salva lavoro» si ferma, la finestra porta al campo che manca come «Nuova attività» (24c.54):
// la sezione chiusa si apre, il campo va al centro, ha il bordo rosso (campo-manca) e il cursore; il bordo va via scrivendo.
// Telefono 390 × 844, orologio fisso al 10/12/2026, dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');

const OGGI = '2026-12-10T08:00:00+01:00';
async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, telefono: true });
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && Archivio.avviata); await dopoAvvio(d.page);
  return d;
}
async function nuovoLavoro(page, modo) {
  await page.evaluate(() => { tab = 'pro'; render(); $('lavNew').click(); });
  await page.locator('#dlg button', { hasText: modo }).click();
  await expect(page.locator('#lvModal')).toBeVisible();
}
async function portatoAl(page, sel) {
  const c = page.locator(sel);
  await expect(c).toHaveClass(/(^|\s)campo-manca(\s|$)/); await expect(c).toBeFocused();
  await expect.poll(() => c.evaluate(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), { message: 'il campo non è nello schermo' }).toBe(true);
}

test.describe('24c.60 · «Salva lavoro» porta al campo che manca', () => {
  test('orario fisso: senza nome porta al nome; senza orario apre «Orario settimanale» e porta al lunedì «dalle»; scrivendo il bordo va via e poi salva', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await nuovoLavoro(page, 'Orario fisso');
    await page.fill('#lvNome', '');
    await page.click('#lvSave');
    await expect(page.locator('#toast')).toHaveText('Scrivi il nome del lavoro (es. il datore di lavoro).');
    await portatoAl(page, '#lvNome');
    await page.fill('#lvNome', 'Negozio Esempio');
    await expect(page.locator('#lvNome')).not.toHaveClass(/campo-manca/);
    await page.evaluate(() => { const b = $('lvFissoBox'); b.open = false; b.querySelectorAll('input[type=time]').forEach(i => { i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); }); });
    await page.click('#lvSave');
    await expect(page.locator('#toast')).toHaveText('Scrivi l’orario di almeno un giorno della settimana.');
    await expect(page.locator('#lvModal')).toBeVisible();
    await expect(page.locator('#lvFissoBox')).toHaveAttribute('open', '');
    const lun = '#lvSett [data-d="1"] input[data-k="da"]';
    await portatoAl(page, lun);
    await page.fill(lun, '09:00');
    await expect(page.locator(lun)).not.toHaveClass(/campo-manca/);
    await page.fill('#lvSett [data-d="1"] input[data-k="a"]', '13:00');
    await page.click('#lvSave');
    await expect(page.locator('#lvModal')).toBeHidden();
    expect(await page.evaluate(() => Object.values(D().lavori).filter(l => !l.deleted).map(l => l.nome))).toEqual(['Negozio Esempio']);
    expect(errori).toEqual([]);
  });

  test('a turni: ore di una giornata sbagliate aprono «Tipi di turno» e portano al campo', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await nuovoLavoro(page, 'A turni');
    await page.fill('#lvNome', 'Magazzino Esempio');
    await page.evaluate(() => { const i = $('lvOreGiorno'); i.value = '30'; i.closest('details').open = false; });
    await page.click('#lvSave');
    await expect(page.locator('#lvModal')).toBeVisible();
    await expect(page.locator('#lvOreGiornoErr')).toBeVisible();
    await portatoAl(page, '#lvOreGiorno');
    expect(await page.locator('#lvOreGiorno').evaluate(e => e.closest('details').open)).toBe(true);
    expect(errori).toEqual([]);
  });
});
