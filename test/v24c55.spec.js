// 24c.55 · il riassunto di «Riprendi da una copia» conta anche le entrate extra (Ste, 09/12/2026, scheda di decisione).
// La riga c'è solo quando nella copia c'è almeno un'entrata extra, come la riga «Pensione». Dati inventati.
const fs = require('fs');
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, dopoAvvio, accedi } = require('./helpers/app');

const ORA = '2026-12-09T08:00:00+01:00';
async function telefono(browser) { const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: ORA, telefono: true }); await accedi(d.page); await dopoAvvio(d.page); return d; }
async function apriSez(page, id) { if ((await page.locator('#' + id).getAttribute('open')) === null) await page.click('[data-cosa="' + id + '"]'); }
async function piu(page) { await page.click('nav.tabs button:has-text("Calendario")'); await page.click('#fab'); }
async function spesa(page, imp) { await piu(page); await apriSez(page, 'secSpese'); await page.click('#evModal button:has-text("Supermercato")'); await page.fill('#spPImp', imp); await page.click('#spPAdd'); await page.click('#evSave'); }
async function extra(page, imp) { await piu(page); await apriSez(page, 'secExtra'); await page.locator('#evExTipi button, #evExTipi label').first().click(); await page.fill('#evExImp', imp); await page.click('#evSave'); }
// copia senza password, come la scarica chi la salva
async function salvaCopia(page) {
  await page.evaluate(() => { tab = 'pro'; render(); });
  await page.evaluate(() => document.querySelector('#cpBox [data-cpw="0"]').click());
  await page.evaluate(() => document.querySelector('#cpBox [data-cp=salva]').click());
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-cp=salvano]')]);
  return fs.readFileSync(await dl.path());
}
async function riassunto(page, copia) {
  await page.evaluate(() => { tab = 'pro'; render(); document.querySelector('#cpBox [data-cp=riprendi]').click(); });
  await page.setInputFiles('#cpFile', { name: 'c.soldirini', mimeType: 'application/octet-stream', buffer: copia });
  await expect(page.locator('#cpBody .cpsum')).toBeVisible();
  return page.locator('#cpBody .cpsum');
}

test.describe('24c.55 · entrate extra nel riassunto della copia', () => {
  test('con due entrate extra la riga dice «Entrate extra 2», tra la pensione e le uscite fisse', async ({ browser }) => {
    const A = await telefono(browser);
    await spesa(A.page, '30'); await extra(A.page, '100'); await extra(A.page, '25');
    const copia = await salvaCopia(A.page);
    const B = await telefono(browser);
    const s = await riassunto(B.page, copia);
    await expect(s.locator('.kv:has-text("Entrate extra") b')).toHaveText('2');
    const righe = (await s.locator('.kv > span').allInnerTexts()).map(t => t.trim());
    expect(righe).toEqual(['Attività', 'Progetti', 'Lavori e buste paga', 'Entrate extra', 'Uscite fisse', 'Spese giornaliere']);
    expect(A.errori).toEqual([]); expect(B.errori).toEqual([]);
  });

  test('senza entrate extra la riga non c\'è; un\'entrata extra eliminata non conta', async ({ browser }) => {
    const A = await telefono(browser);
    await spesa(A.page, '30');
    const B = await telefono(browser);
    let s = await riassunto(B.page, await salvaCopia(A.page));
    await expect(s.locator('.kv:has-text("Entrate extra")')).toHaveCount(0);
    await expect(s.locator('.kv:has-text("Spese giornaliere") b')).toHaveText('1');
    await B.page.click('#cpBody [data-cp=annulla]');
    // entrata extra eliminata: è nel cestino, non è un'entrata da riprendere
    await extra(A.page, '40');
    await A.page.evaluate(() => { const id = Object.keys(D().entrateExtra).find(k => !D().entrateExtra[k].deleted); const now = Date.now(); D().entrateExtra[id] = Object.assign({}, D().entrateExtra[id], { deleted: true, deletedAt: now, updatedAt: now }); changed(); });
    s = await riassunto(B.page, await salvaCopia(A.page));
    await expect(s.locator('.kv:has-text("Entrate extra")')).toHaveCount(0);
    expect(A.errori).toEqual([]); expect(B.errori).toEqual([]);
  });
});
