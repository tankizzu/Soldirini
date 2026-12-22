// 67.1 (segnalazione del 22/12): toccando «Salva la spesa», la copia del foglio che scende (animazioni.js, scende) aveva perso gli id:
// le regole «#evModal …» non valevano più (per mezzo secondo stile vecchio) e il pulsante da nascondere era cercato per posizione,
// che cambia quando la spesa entra nella lista (sotto il tondo verde restava il pulsante nero). Dati inventati (D-089).
'use strict';
const { test, expect } = require('@playwright/test');
const { nuovoDispositivo } = require('./helpers/app');

test('Salva la spesa con le animazioni: la copia che scende ha lo stile del foglio e il pulsante premuto nascosto', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { ora: '2026-12-21T10:00:00+01:00', contesto: { reducedMotion: 'no-preference' } });
  await page.evaluate(() => openEv(['2026-12-21']));
  await page.fill('#spPImp', '4,50');
  const vero = await page.evaluate(() => { const t = document.querySelector('#evModal #evTitle'); return getComputedStyle(t).fontSize; });
  await page.click('#evSave');
  const c = page.locator('.modal.copia65');
  await expect(c).toHaveCount(1);
  const r = await c.evaluate(f => {
    const t = f.querySelector('.sheethead h2, .sheethead .gtx span') || f.querySelector('h2');
    const b = [...f.querySelectorAll('.foot .btn')].find(x => /Salva/.test(x.textContent));
    return { id: f.id, font: getComputedStyle(f.querySelector('[id=evTitle]') || t).fontSize, nascosto: b ? getComputedStyle(b).visibility : 'manca' };
  });
  expect(r).toEqual({ id: 'evModal', font: vero, nascosto: 'hidden' });
  // nel resto della pagina gli id restano unici per chi li cerca: il primo è il foglio vero
  expect(await page.evaluate(() => document.getElementById('evModal').classList.contains('copia65'))).toBe(false);
  await expect(c).toHaveCount(0, { timeout: 3000 });
  expect(errori).toEqual([]);
});
