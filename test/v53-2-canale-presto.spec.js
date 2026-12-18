// 53.2 · il canale dell'app arriva a fine caricamento, che può venire PRIMA di androide.js (si carica dopo IndexedDB con gli
// altri file): archivio.js tiene da parte l'evento e androide.js lo usa appena caricato. Poi la diagnosi della coda e
// l'apertura di «Aggiungi» che aspetta la finestra libera. Dati INVENTATI (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, dopoAvvio } = require('./helpers/app');

const K0 = '1'.padStart(24, '0'), K1 = '2'.padStart(24, '0');
const VOCI = [{ k: K0, c: 1250, n: 'Bar di Prova', t: '2026-12-14T08:15' }, { k: K1, c: 990, n: 'Market Finto', t: '2026-12-13T19:05' }];

async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: '2026-12-14T10:00:00+01:00', telefono: true });
  await d.page.evaluate(() => { try { localStorage.setItem('soldirini-banca-chiesto', '1'); } catch (e) {} });
  return d;
}
const ricevuti = page => page.evaluate(() => window.__app || []);
const dallApp = (page, o) => page.evaluate(x => __lato.postMessage(JSON.stringify(x)), o);

test.describe('53.2 · canale arrivato prima di androide.js', () => {
  test('il messaggio con la porta a fine caricamento non va perso: «pronta», poi la coda e la spesa da aprire', async ({ browser }) => {
    const { ctx, page, errori } = await telefono(browser);
    await ctx.route('**/androide.js', async r => { await new Promise(ok => setTimeout(ok, 1500)); await r.fallback(); });
    await ctx.addInitScript(() => addEventListener('load', () => {
      const c = new MessageChannel(); window.__app = []; window.__lato = c.port2;
      c.port2.onmessage = m => __app.push(JSON.parse(m.data));
      window.__primaDiAndroide = !window.Androide;
      dispatchEvent(new MessageEvent('message', { origin: 'android-app://tankizzu.github.io', data: '', ports: [c.port1] }));
    }));
    await page.reload(); await dopoAvvio(page);
    expect(await page.evaluate(() => window.__primaDiAndroide)).toBe(true);
    await expect.poll(() => ricevuti(page)).toEqual([{ t: 'pronta' }]);
    expect(await page.evaluate(() => window.__canaleInAttesa)).toBeNull();
    await dallApp(page, { t: 'stato', lettura: 2, v: 5 });
    await dallApp(page, { t: 'coda', voci: VOCI, apri: K0 });
    await expect(page.locator('#vlModal')).toBeVisible();
    await expect(page.locator('#vlImp')).toHaveValue('12,50');
    expect(await page.evaluate(() => document.getElementById('lbDiag').textContent))
      .toBe('Prova del canale: arrivato dall’app (android-app://tankizzu.github.io), prima del caricamento. Spese ricevute: 2 su 2. Da aprire: aperta.');
    expect(await page.evaluate(() => JSON.stringify({ ...sessionStorage }))).not.toContain('Bar di Prova');
    expect(errori).toEqual([]);
  });

  test('«Aggiungi» con un’altra finestra aperta: si apre appena si chiude; codice che non c’è: «non trovata»', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => {
      const c = new MessageChannel(); window.__app = []; window.__lato = c.port2; c.port2.onmessage = m => __app.push(JSON.parse(m.data));
      dispatchEvent(new MessageEvent('message', { origin: 'android-app://tankizzu.github.io', data: '', ports: [c.port1] }));
    });
    await expect.poll(() => ricevuti(page)).toEqual([{ t: 'pronta' }]);
    await page.evaluate(() => { ask('Altra finestra', [{ t: 'Chiudi', v: true }]); });
    await dallApp(page, { t: 'coda', voci: VOCI, apri: K1 });
    await page.waitForTimeout(1800);
    await expect(page.locator('#vlModal')).toBeHidden(); // aspetta
    await page.locator('#dlg').getByRole('button', { name: 'Chiudi' }).click();
    await expect(page.locator('#vlModal')).toBeVisible({ timeout: 3000 });
    await expect(page.locator('#vlImp')).toHaveValue('9,90');
    await page.click('#vlClose');
    await dallApp(page, { t: 'coda', voci: VOCI, apri: 'f'.repeat(24) });
    await expect.poll(() => page.evaluate(() => document.getElementById('lbDiag').textContent)).toContain('Spese ricevute: 2 su 2. Da aprire: non trovata.');
    expect(errori).toEqual([]);
  });
});
