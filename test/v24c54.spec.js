// 24c.54 · quando «Salva» si ferma per un campo vuoto, la finestra porta a quel campo (Ste, 09/12/2026, scheda di decisione).
// Oltre al messaggio: le sezioni chiuse si aprono, il campo va al centro dello schermo, ha il bordo rosso (classe campo-manca)
// e il cursore; il bordo va via appena si scrive. Telefono 390 × 844, orologio fisso al 09/12/2026, dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');

const OGGI = '2026-12-09T08:00:00+01:00';
async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, telefono: true });
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && window.Entrate && Archivio.avviata); await dopoAvvio(d.page);
  return d;
}
const apriSez = async (page, id) => { if ((await page.locator('#' + id).getAttribute('open')) === null) await page.click(`[data-cosa="${id}"]`); await expect(page.locator('#' + id)).toHaveAttribute('open', ''); };
const nuovaAttivita = async page => { await page.click('nav.tabs button:has-text("Calendario")'); await page.click('#fab'); await expect(page.locator('#evModal')).toBeVisible(); };
// il campo è quello col cursore, ha il bordo rosso ed è tutto dentro lo schermo
async function portatoAl(page, sel) {
  const c = page.locator(sel);
  await expect(c).toHaveClass(/(^|\s)campo-manca(\s|$)/); await expect(c).toBeFocused();
  await expect.poll(() => c.evaluate(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), { message: 'il campo non è nello schermo' }).toBe(true);
  expect(await c.evaluate(e => getComputedStyle(e).outlineStyle)).toBe('solid');
}

test.describe('24c.54 · «Salva» porta al campo che manca', () => {
  test('progetto con rimborso km (acceso di base): senza luogo porta al nome del luogo, poi ai km; scrivendo il bordo va via', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => { const p = nuovoProgetto(); p.nome = 'Corso Esempio'; p.ore.attivo = true; p.ore.tariffa = 15; D().progetti = { [p.id]: p }; changed(); render(); });
    await nuovaAttivita(page); await apriSez(page, 'secProg');
    await expect(page.locator('#evRimb')).toBeChecked();
    const T = page.locator('#evFasce input[type=time]'); await T.nth(0).fill('18:00'); await T.nth(1).fill('20:00');
    await page.evaluate(() => { $('evModal').querySelector('.sheet, .modal-body, form')?.scrollTo?.(0, 99999); });
    await page.click('#evSave');
    await expect(page.locator('#toast')).toHaveText('Scrivi il nome del luogo.'); await expect(page.locator('#evModal')).toBeVisible();
    await portatoAl(page, '#evNewLuogoN');
    await page.keyboard.type('Palestra Esempio'); await expect(page.locator('#evNewLuogoN')).not.toHaveClass(/campo-manca/);
    await page.click('#evSave');
    await expect(page.locator('#toast')).toHaveText('Scrivi i km andata e ritorno, oppure tocca "Calcola km".');
    await portatoAl(page, '#evKm');
    await page.keyboard.type('12'); await page.click('#evSave');
    await expect(page.locator('#evModal')).toBeHidden();
    expect(await page.evaluate(() => Object.values(D().eventi).filter(e => !e.deleted).map(e => [e.luogo, e.km]))).toEqual([['Palestra Esempio', 12]]);
    expect(await page.locator('.campo-manca').count()).toBe(0);
    expect(errori).toEqual([]);
  });

  test('progetto a ore senza orari: porta al primo orario vuoto', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => { const p = nuovoProgetto(); p.nome = 'Corso Esempio'; p.rimborso.attivo = false; p.ore.attivo = true; p.ore.tariffa = 15; D().progetti = { [p.id]: p }; changed(); render(); });
    await nuovaAttivita(page); await apriSez(page, 'secProg');
    await page.click('#evSave');
    await expect(page.locator('#toast')).toHaveText('Indica almeno un orario (es. 9:45 → 14:00).');
    await portatoAl(page, '#evFasce input[type=time] >> nth=0');
    expect(errori).toEqual([]);
  });

  test('uscita fissa ed entrata extra in «Nuova attività»: porta all’importo, poi al giorno', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await nuovaAttivita(page); await apriSez(page, 'secFix');
    await page.locator('#evFixCats button').first().click(); await page.fill('#evFixNome', 'Affitto prova'); await page.fill('#evFixGiorno', ''); // il giorno parte da oggi: lo svuoto
    await page.click('#evSave');
    await expect(page.locator('#evFixErr')).toHaveText('Scrivi l’importo.'); await portatoAl(page, '#evFixImp');
    await page.fill('#evFixImp', '500'); await page.click('#evSave');
    await expect(page.locator('#evFixErr')).toHaveText('Scrivi il giorno di addebito (1–31).'); await portatoAl(page, '#evFixGiorno');
    await expect(page.locator('#evFixImp')).not.toHaveClass(/campo-manca/); // un campo segnato alla volta
    await page.click('#evClose'); await page.click('#dlgBtns button:has-text("Non salvare")'); await expect(page.locator('#evModal')).toBeHidden();
    await nuovaAttivita(page); await apriSez(page, 'secExtra');
    await page.locator('#evExTipi button').first().click(); await page.fill('#evExNota', 'prova');
    await page.click('#evSave');
    await expect(page.locator('#evExErr')).toHaveText('Scrivi l’importo.'); await portatoAl(page, '#evExImp');
    expect(errori).toEqual([]);
  });

  test('uscita fissa da Impostazioni: «Salva» senza importo porta all’importo', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.click('nav.tabs button:has-text("Impostazioni")');
    const fs = page.locator('details:has(> summary:has-text("Uscite fisse"))'); if ((await fs.getAttribute('open')) === null) await fs.locator('> summary').click();
    await page.click('#fixNew'); await expect(page.locator('#fxModal')).toBeVisible();
    await page.click('#fxSave'); await expect(page.locator('#toast')).toHaveText('Scrivi l’importo.');
    await portatoAl(page, '#fxImp');
    expect(errori).toEqual([]);
  });
});
