// 78.5 · in un giorno nuovo l'app riparte dal mese di oggi (scelta di Ste del 26/12/2026). Il 26/12 il Riepilogo era rimasto su
// gennaio (ultimo mese guardato) e le spese del giorno sembravano a zero. Vale alla riapertura (posto salvato di un altro giorno) e
// quando l'app torna dal sottofondo dopo la mezzanotte. Lo stesso giorno il mese scelto resta. Dati inventati.
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo } = require('./helpers/app');

async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: '2026-12-26T09:00:00+01:00' });
  await d.page.waitForFunction(() => window.Entrate && window.Stip15 && window.Pensione); return d;
}
const dove = page => page.evaluate(() => ({ tab, cur, selDay }));
const nascondi = (page, h) => page.evaluate(h => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, h);

test('riapertura: il mese salvato vale solo nello stesso giorno', async ({ browser }) => {
  const { page, errori } = await telefono(browser);
  await page.evaluate(() => { tab = 'rie'; cur = '2027-01'; render(); });
  await page.reload(); await page.waitForFunction(() => window.Entrate && window.Stip15 && window.Pensione);
  expect(await dove(page)).toMatchObject({ tab: 'rie', cur: '2027-01' }); // stesso giorno: resta gennaio
  await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('soldirini-posto')); p.g = '2026-12-25'; localStorage.setItem('soldirini-posto', JSON.stringify(p)); postoPronto = false; });
  await page.reload(); await page.waitForFunction(() => window.Entrate && window.Stip15 && window.Pensione);
  expect(await dove(page)).toMatchObject({ tab: 'rie', cur: '2026-12' }); // scritto ieri: la pagina resta, il mese è quello di oggi
  await page.evaluate(() => { localStorage.setItem('soldirini-posto', JSON.stringify({ tab: 'rie', sub: null, cur: '2027-01', rieMode: 'mese' })); postoPronto = false; });
  await page.reload(); await page.waitForFunction(() => window.Entrate && window.Stip15 && window.Pensione);
  expect((await dove(page)).cur).toBe('2026-12'); // posto delle versioni prima (senza giorno): mese di oggi
  expect(errori).toEqual([]);
});

test('dal sottofondo dopo la mezzanotte: Riepilogo e Calendario tornano a oggi; nello stesso giorno no', async ({ browser }) => {
  const { page, errori } = await telefono(browser);
  await page.evaluate(() => { tab = 'rie'; cur = '2027-01'; render(); });
  await nascondi(page, true); await page.clock.setFixedTime(new Date('2026-12-26T11:00:00+01:00')); await nascondi(page, false);
  expect(await dove(page)).toMatchObject({ tab: 'rie', cur: '2027-01' }); // stesso giorno: niente cambia
  await nascondi(page, true); await page.clock.setFixedTime(new Date('2026-12-27T07:00:00+01:00')); await nascondi(page, false); // 27/12 alle 07:00
  expect(await dove(page)).toMatchObject({ tab: 'rie', cur: '2026-12', selDay: '2026-12-27' });
  await expect(page.locator('#srQTesto')).toHaveText('Dicembre 2026');
  await page.evaluate(() => { tab = 'cal'; cur = '2026-10'; selDay = '2026-10-03'; render(); });
  await nascondi(page, true); await page.clock.setFixedTime(new Date('2026-12-28T07:00:00+01:00')); await nascondi(page, false); // 28/12
  expect(await dove(page)).toMatchObject({ tab: 'cal', cur: '2026-12', selDay: '2026-12-28' });
  expect(errori).toEqual([]);
});
