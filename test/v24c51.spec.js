// 24c.51 (02, tocchi a 44 px dell'08/12/2026): campi (T1), sezioni riducibili di Impostazioni (T2), «Intestazione della società
// e logo» (T3), colore del lavoro (T4), link «PensAMi» e «Trova le aliquote del tuo Comune» (T5). Telefono 390 × 844, temi
// chiaro e scuro, orologio fisso all'08/12/2026, dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');

const OGGI = '2026-12-08T10:00:00+01:00';
async function telefono(browser, contesto) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, telefono: true, contesto });
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && window.Pensione && Archivio.avviata); await dopoAvvio(d.page);
  await d.page.evaluate(() => {
    const l = Stip15.nuovoLavoro('fisso'); l.id = 'lx'; l.nome = 'Ditta Esempio'; l.pagaMese = 'stesso'; l.dal = '2026-01-01'; l.paga = { tipo: 'mensile', importo: '1800', divisore: 168 };
    for (const g of [1, 2, 3, 4, 5]) l.settimana[g] = { da: '09:00', a: '17:00', pausa: '60' };
    D().lavori = { lx: l }; changed(); });
  return d;
}
const chiudiFinestre = page => page.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); document.body.classList.remove('noscroll'); });
// altezza e larghezza dei riquadri visibili di un selettore
const misure = (page, sel) => page.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden')
  .map(e => { const r = e.getBoundingClientRect(); return { id: e.id || e.textContent.trim().slice(0, 30) || e.outerHTML.slice(0, 60), h: Math.round(r.height * 10) / 10, w: Math.round(r.width * 10) / 10 }; }), sel);
const CAMPI = 'input:not([type=checkbox]):not([type=radio]):not([type=color]):not([type=file]):not([type=hidden]),select';

for (const colorScheme of ['light', 'dark']) {
  test.describe(`24c.51 · tocchi a 44 px (${colorScheme})`, () => {
    test('T1 campi e T2 sezioni riducibili di Impostazioni', async ({ browser }) => {
      const { page, errori } = await telefono(browser, { colorScheme });
      expect(await page.evaluate(() => innerWidth)).toBe(390);
      // 62 (tela R7): le sezioni si aprono come pagine, una alla volta: le misuro una per una
      const { campi, sez } = await page.evaluate(async sel => {
        vaiA('pro'); const campi = [], sez = [], aspetta = () => new Promise(r => setTimeout(r, 60));
        for (const d of document.querySelectorAll('#v-pro .stack>details.fold')) {
          d.open = true; await aspetta(); d.querySelectorAll('details').forEach(x => x.open = true); await aspetta();
          const q = (x, out) => d.querySelectorAll(x).forEach(e => { const r = e.getBoundingClientRect(); if (r.height) out.push({ id: e.id || e.textContent.trim().slice(0, 30), h: Math.round(r.height * 10) / 10 }); });
          q(`:is(${sel})`, campi); q('.subfold>summary', sez); d.open = false; await aspetta(); }
        return { campi, sez }; }, CAMPI);
      expect(campi.length).toBeGreaterThan(5);
      for (const c of campi) expect(c.h, c.id).toBeGreaterThanOrEqual(44);
      expect(sez.length).toBe(7);
      for (const s of sez) { expect(s.h, s.id).toBeGreaterThanOrEqual(44); expect(s.h, s.id).toBeLessThan(58); } // 62 (tela R7): righe che si aprono alte 56
      // Tasse (soglie) e «Nuova attività»: stessi 44 px, il campo data resta 44
      await page.evaluate(() => vaiA('tas'));
      for (const c of await misure(page, `#v-tas :is(${CAMPI})`)) expect(c.h, c.id).toBeGreaterThanOrEqual(44);
      await page.evaluate(() => openEv(['2026-12-08']));
      for (const id of ['secExtra', 'secFix']) await page.click(`[data-cosa="${id}"]`); // 34: i moduli si aprono dai riquadri di «Cosa aggiungi?» (62: Spesa è già accesa)
      const ev = await misure(page, `#evModal :is(${CAMPI})`);
      expect(ev.length).toBeGreaterThan(2);
      for (const c of ev) { expect(c.h, c.id).toBeGreaterThanOrEqual(44); if (c.id !== 'evDate') expect(c.h, c.id).toBeLessThan(c.id === 'spPImp' ? 58 : 54); } // 62: il campo data invisibile copre il titolo (anche su due righe) // 62 (tela F1): nei fogli i campi sono alti 52 // 34 (02 §2.5): «Quanto hai speso» è il campo grande (24 px)
      // le spunte tengono la loro misura
      for (const c of await misure(page, '.check input')) expect(c.h, c.id).toBeLessThan(30);
      expect(errori).toEqual([]);
    });

    test('T2 la › gira con la durata legata a --t; T3 «Intestazione della società e logo» alta 44 px come le altre', async ({ browser }) => {
      const { page, errori } = await telefono(browser, { colorScheme, reducedMotion: 'no-preference' });
      await page.evaluate(() => vaiA('pro'));
      const dur = await page.evaluate(() => getComputedStyle(document.querySelector('#accDati>summary'), '::after').transitionDuration);
      expect(parseFloat(dur)).toBeCloseTo(0.154, 3); // 220 ms × 0,7
      await page.evaluate(() => $('projNew').click());
      const sm = page.locator('#pjModal details.subfold>summary', { hasText: 'Intestazione della società e logo' });
      await expect(sm).toHaveCount(1);
      expect(await sm.getAttribute('style')).toBeNull();
      const h = (await sm.boundingBox()).height; expect(Math.round(h)).toBeGreaterThanOrEqual(44); expect(h).toBeLessThan(48);
      await sm.click(); await expect(page.locator('#pjA-riga1')).toBeVisible();
      for (const c of await misure(page, `#pjModal :is(${CAMPI})`)) expect(c.h, c.id).toBeGreaterThanOrEqual(44);
      expect(errori).toEqual([]);
    });

    test('T2 con «Riduci movimento» la › non si anima', async ({ browser }) => {
      const { page } = await telefono(browser, { colorScheme, reducedMotion: 'reduce' });
      await page.evaluate(() => vaiA('pro'));
      const dur = await page.evaluate(() => getComputedStyle(document.querySelector('#accDati>summary'), '::after').transitionDuration);
      expect(parseFloat(dur)).toBeLessThanOrEqual(0.001);
    });

    test('T4 colore del lavoro 44 px, stessa larghezza e stessa riga', async ({ browser }) => {
      const { page, errori } = await telefono(browser, { colorScheme });
      await page.evaluate(() => { vaiA('pro'); document.querySelector('[data-lav="lx"]').click(); });
      const c = await page.locator('#lvColore').boundingBox();
      expect(c.height).toBeGreaterThanOrEqual(44); expect(c.width).toBeLessThanOrEqual(64);
      const r = await page.evaluate(() => [...document.querySelectorAll('[name=lvModo]')].map(x => x.closest('label').getBoundingClientRect().top)
        .concat([$('lvColore').closest('label').getBoundingClientRect().top]));
      expect(Math.max(...r) - Math.min(...r)).toBeLessThan(2); // stessa riga: Orario fisso · A turni · Colore
      for (const x of await misure(page, `#lvModal :is(${CAMPI})`)) expect(x.h, x.id).toBeGreaterThanOrEqual(44);
      expect(errori).toEqual([]);
    });

    test('T5 «PensAMi» e «Trova le aliquote del tuo Comune» alti 44 px', async ({ browser }) => {
      const { page, errori } = await telefono(browser, { colorScheme });
      await page.evaluate(() => { vaiA('dlav'); document.querySelectorAll('#v-dlav details').forEach(x => x.open = true); });
      const pa = page.locator('#v-dlav a', { hasText: 'PensAMi' });
      await expect(pa).toBeVisible(); expect((await pa.boundingBox()).height).toBeGreaterThanOrEqual(44);
      await chiudiFinestre(page);
      await page.evaluate(() => { vaiA('pro'); document.querySelector('[data-penedit]').click(); $('penAddBox').open = true; });
      const al = page.locator('#penModal a', { hasText: 'Trova le aliquote del tuo Comune' });
      await expect(al).toBeVisible(); expect((await al.boundingBox()).height).toBeGreaterThanOrEqual(44);
      for (const x of await misure(page, `#penModal :is(${CAMPI})`)) expect(x.h, x.id).toBeGreaterThanOrEqual(44);
      expect(errori).toEqual([]);
    });
  });
}
