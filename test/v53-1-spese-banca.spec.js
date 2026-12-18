// 53.1 · C2 dell'analisi 01-analisi-spese-banca-perse-2026-12-18.md: una spesa della banca non si segna mai come «fatta»
// (e quindi l'app non la toglie dalla coda) se nella finestra «Nuova spesa da confermare» è stata sostituita da un'altra spesa.
// Dati INVENTATI (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, dopoAvvio } = require('./helpers/app');

const K0 = '1'.padStart(24, '0');
const V = [{ k: K0, c: 1250, n: 'Bar di Prova', t: '2026-12-14T08:15' }];
const LINK = { spesa: '7,00', dove: 'Link Finto', data: '2026-12-14' };

async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: '2026-12-14T10:00:00+01:00', telefono: true });
  await d.page.waitForFunction(() => window.SpeseBanca && window.Androide && window.Veloce && Archivio.avviata); await dopoAvvio(d.page);
  await d.page.evaluate(() => {
    window.__fatte = []; SpeseBanca.collega(k => __fatte.push(...k));
    try { localStorage.setItem('soldirini-banca-chiesto', '1'); localStorage.setItem('soldirini-avviso-link-cronologia', '1'); } catch (e) {}
    Androide._dallApp(JSON.stringify({ t: 'stato', v: 4, lettura: 2 }));
  });
  return d;
}
const spese = page => page.evaluate(() => Object.values(D().spesePers || {}).filter(s => !s.deleted).map(s => [s.importo, s.nota]));
const aggiungiBanca = async page => {
  await page.evaluate(x => { SpeseBanca.ricevi(x); SpeseBanca.apri(); }, V);
  await expect(page.locator('#sbModal')).toBeVisible();
  await page.locator('#sbLista li').getByRole('button', { name: /^Aggiungi/ }).click();
  await expect(page.locator('#vlModal')).toBeVisible();
  await expect(page.locator('#vlImp')).toHaveValue('12,50');
};
const scelta = (page, t) => page.locator('#dlg').getByRole('button', { name: t }).click();

test.describe('53.1 · spesa della banca sostituita nella finestra da confermare', () => {
  test('banca aperta, arriva un link, «Sostituisci»: si salva il link e la spesa della banca resta in coda', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await aggiungiBanca(page);
    await page.evaluate(x => Veloce.daIndirizzo(x), LINK);
    await scelta(page, 'Sostituisci');
    await expect(page.locator('#vlImp')).toHaveValue('7,00');
    await page.click('#vlOk');
    await expect(page.locator('#vlModal')).toBeHidden();
    expect(await spese(page)).toEqual([[7, 'Link Finto']]);
    await expect(page.locator('#sbLista li')).toHaveCount(1); // la riga della banca è ancora lì
    await page.click('#sbClose');
    expect(await page.evaluate(() => __fatte)).toEqual([]); // prima: [K0], e l'app la toglieva senza averla salvata
    await expect(page.locator('#sbBox')).toBeVisible();
    expect(errori).toEqual([]);
  });

  test('banca aperta, arriva un link, «Tieni quella di prima»: salvando la banca parte il suo codice', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await aggiungiBanca(page);
    await page.evaluate(x => Veloce.daIndirizzo(x), LINK);
    await scelta(page, 'Tieni quella di prima');
    await expect(page.locator('#vlImp')).toHaveValue('12,50');
    await page.click('#vlOk');
    await expect(page.locator('#sbModal')).toBeHidden(); // ultima riga: l'elenco si chiude
    expect(await spese(page)).toEqual([[12.5, 'Bar di Prova']]);
    expect(await page.evaluate(() => __fatte)).toEqual([K0]);
    expect(errori).toEqual([]);
  });

  test('link in attesa, poi Aggiungi dalla banca: prima si chiede; la spesa della banca non va mai in sessionStorage', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(x => Veloce.daIndirizzo(x), LINK);
    await expect(page.locator('#vlImp')).toHaveValue('7,00');
    // la finestra in attesa copre l'elenco: Aggiungi qui si tocca dal codice (come l'apertura subito dall'avviso dell'app)
    await page.evaluate(x => { SpeseBanca.ricevi(x); SpeseBanca.apri(); }, V);
    const aggiungi = () => page.evaluate(() => document.querySelector('#sbLista li .btn:not(.ghost)').click());
    await aggiungi();
    await scelta(page, 'Tieni quella di prima');
    await expect(page.locator('#vlModal')).toBeVisible();
    await expect(page.locator('#vlImp')).toHaveValue('7,00');
    await expect(page.locator('#sbLista li')).toHaveCount(1);
    expect(await page.evaluate(() => __fatte)).toEqual([]);
    // di nuovo, ora «Sostituisci»: la finestra ha la spesa della banca, e sessionStorage non ha più niente della spesa
    await aggiungi();
    await scelta(page, 'Sostituisci');
    await expect(page.locator('#vlImp')).toHaveValue('12,50');
    const ss = await page.evaluate(() => JSON.stringify({ ...sessionStorage }));
    expect(ss).not.toContain('Bar di Prova');
    expect(ss).not.toContain('Link Finto');
    expect(errori).toEqual([]);
  });
});

// 53.1 · il Chrome di oggi consegna il canale con l'origine corta «android-app://tankizzu.github.io» (il pacchetto si perde
// nella conversione a origine, MessagePortProvider::PostMessageToFrame); la 38 accettava solo la forma intera (log di Ste del 18/12).
const canale = (page, origine, porte = 1) => page.evaluate(([o, n]) => {
  const c = new MessageChannel(); window.__app = window.__app || []; window.__lato = c.port2;
  c.port2.onmessage = m => __app.push(JSON.parse(m.data));
  window.dispatchEvent(new MessageEvent('message', { origin: o, data: '', ports: n ? [c.port1, new MessageChannel().port1].slice(0, n) : [] }));
}, [origine, porte]);
const ricevuti = page => page.evaluate(() => window.__app || []);
async function pagina(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: '2026-12-14T10:00:00+01:00', telefono: true });
  await d.page.waitForFunction(() => window.SpeseBanca && window.Androide && window.Veloce && Archivio.avviata); await dopoAvvio(d.page);
  await d.page.evaluate(() => { try { localStorage.setItem('soldirini-banca-chiesto', '1'); } catch (e) {} });
  return d;
}

test.describe('53.1 · origine del canale e diagnosi', () => {
  for (const o of ['android-app://tankizzu.github.io', 'android-app://tankizzu.github.io/io.github.tankizzu.soldirini']) {
    test(`accettata: ${o}`, async ({ browser }) => {
      const { page, errori } = await pagina(browser);
      await canale(page, o);
      await expect.poll(() => ricevuti(page)).toEqual([{ t: 'pronta' }]);
      expect(await page.locator('#lbDiag').textContent()).toBe(`Prova del canale: arrivato dall’app (${o}).`);
      expect(errori).toEqual([]);
    });
  }

  test('scartate: altre app, altri siti, https, «null», due porte; la diagnosi tiene solo origine e porte', async ({ browser }) => {
    const { page, errori } = await pagina(browser);
    for (const o of ['https://tankizzu.github.io', 'android-app://tankizzu.github.io/com.altra.app', 'android-app://altro.github.io',
      'android-app://tankizzu.github.io.altro.com', 'null', ''])
      await canale(page, o);
    await canale(page, 'android-app://tankizzu.github.io', 2);
    await page.waitForTimeout(200);
    expect(await ricevuti(page)).toEqual([]);
    expect(await page.evaluate(() => sessionStorage.getItem('soldirini-app-diagnosi'))).toBe('{"o":"android-app://tankizzu.github.io","p":2,"ok":false,"presto":false}');
    expect(await page.locator('#accLettura').getAttribute('hidden')).toBeNull(); // la voce c'è (in Impostazioni → Account)
    expect(await page.locator('#lbDiag').textContent()).toBe('Prova del canale: messaggio scartato, origine «android-app://tankizzu.github.io», porte 2.');
    await canale(page, 'null');
    expect(await page.locator('#lbDiag').textContent()).toBe('Prova del canale: messaggio scartato, origine «null», porte 1.');
    // un messaggio senza porte (di qualsiasi pagina) non cambia la diagnosi
    await page.evaluate(() => window.dispatchEvent(new MessageEvent('message', { origin: 'https://esempio.it', data: 'x' })));
    expect(await page.locator('#lbDiag').textContent()).toBe('Prova del canale: messaggio scartato, origine «null», porte 1.');
    expect(errori).toEqual([]);
  });
});
