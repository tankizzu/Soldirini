// 38 · Strada A (regola di Ste del 14/12: niente dati nell'indirizzo): l'app per Android parla con Soldirini su un canale
// postMessage di Chrome. Qui il canale si simula con un MessageChannel e un evento «message» con l'origine dell'app
// (come lo consegna Chrome: primo messaggio con una porta). Regole di 03: solo l'origine android-app:// della nostra app,
// solo la porta ricevuta. Solo dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, dopoAvvio, BASE } = require('./helpers/app');

const APP = 'android-app://tankizzu.github.io/io.github.tankizzu.soldirini';
const K = i => (i + 1).toString(16).padStart(24, '0');
const VOCI = [
  { k: K(0), c: 1250, n: 'Bar di Prova', t: '2026-12-14T08:15', nu: 1 },
  { k: K(1), c: 4830, n: 'Market Finto', t: '2026-12-13T19:05', nu: 1 }
];

async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: '2026-12-14T10:00:00+01:00', telefono: true });
  await d.page.waitForFunction(() => window.SpeseBanca && window.Androide && window.Veloce && Archivio.avviata); await dopoAvvio(d.page);
  await d.page.evaluate(() => { try { localStorage.setItem('soldirini-banca-chiesto', '1'); } catch (e) {} });
  return d;
}
// apre un canale come farebbe Chrome; ciò che la pagina rimanda all'app finisce in window.__app
const canale = (page, origine = APP, porte = 1) => page.evaluate(([o, n]) => {
  const c = new MessageChannel(); window.__app = window.__app || []; window.__lato = c.port2;
  c.port2.onmessage = m => __app.push(JSON.parse(m.data));
  window.dispatchEvent(new MessageEvent('message', { origin: o, data: '', ports: n ? [c.port1] : [] }));
}, [origine, porte]);
const dallApp = (page, o) => page.evaluate(x => __lato.postMessage(JSON.stringify(x)), o);
const ricevuti = page => page.evaluate(() => window.__app || []);

test.describe('38 · canale tra app e Soldirini (strada A)', () => {
  test('origine sbagliata o senza porta: ignorato; origine dell’app: risponde «pronta» e mostra la voce con lo stato', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await canale(page, 'https://tankizzu.github.io');
    await canale(page, 'android-app://tankizzu.github.io/com.altra.app');
    await canale(page, APP, 0);
    await page.waitForTimeout(200);
    expect(await ricevuti(page)).toEqual([]);
    expect(await page.evaluate(() => Androide.inApp())).toBe(false);
    await canale(page);
    await expect.poll(() => ricevuti(page)).toEqual([{ t: 'pronta' }]);
    await dallApp(page, { t: 'stato', lettura: 1, v: 4 });
    await expect.poll(() => page.evaluate(() => Androide.stato())).toBe(1);
    await expect(page.locator('#lbTag')).toHaveText('Da completare');
    // stato con valori strani: si butta il valore, non si rompe niente
    await dallApp(page, { t: 'stato', lettura: 7, v: 'x' });
    await expect.poll(() => page.evaluate(() => Androide.stato())).toBeNull();
    await dallApp(page, 'testo libero'); await page.evaluate(() => __lato.postMessage('{rotto'));
    expect(errori).toEqual([]);
  });

  test('coda dall’app: l’elenco si apre; i codici decisi tornano all’app sulla porta', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await canale(page);
    await dallApp(page, { t: 'coda', voci: VOCI });
    await expect(page.locator('#sbModal')).toBeVisible();
    await page.locator('#sbLista li').nth(1).getByRole('button', { name: /^Ignora/ }).click();
    await page.click('#sbClose');
    await page.waitForTimeout(5300);
    await expect.poll(() => ricevuti(page)).toEqual([{ t: 'pronta' }, { t: 'fatte', k: [K(1)] }]);
    expect(errori).toEqual([]);
  });

  test('«Aggiungi» dell’avviso (apri = codice): si apre subito la spesa da confermare, poi il codice torna all’app', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await canale(page);
    await dallApp(page, { t: 'coda', voci: VOCI, apri: K(1) });
    await expect(page.locator('#vlModal')).toBeVisible();
    await expect(page.locator('#sbModal')).toBeHidden();
    await expect(page.locator('#vlModal')).toContainText('Arrivata dalla notifica della banca');
    await page.click('#vlOk');
    await expect.poll(() => ricevuti(page)).toEqual([{ t: 'pronta' }, { t: 'fatte', k: [K(1)] }]);
    expect(errori).toEqual([]);
  });

  test('spesa di un link #spesa aperto con l’app: arriva sul canale, l’indirizzo resta pulito', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await canale(page);
    await dallApp(page, { t: 'spesa', spesa: '17,35', dove: 'Bar Canale Prova', data: '2026-12-13' });
    await expect(page.locator('#vlModal')).toBeVisible();
    await expect(page.locator('#vlDove')).toHaveValue('Bar Canale Prova'); await expect(page.locator('#vlImp')).toHaveValue('17,35');
    expect(await page.evaluate(() => location.href)).not.toMatch(/spesa|dove|#/);
    expect(errori).toEqual([]);
  });

  test('un vecchio #app=android nell’indirizzo non vale più: si toglie e non accende niente', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.goto(BASE + '#app=android&v=4&lettura=2');
    await page.waitForFunction(() => window.Androide && Archivio.avviata);
    expect(await page.evaluate(() => location.hash)).toBe('');
    expect(await page.evaluate(() => [Androide.inApp(), Androide.stato()])).toEqual([false, null]);
    expect(errori).toEqual([]);
  });
});
