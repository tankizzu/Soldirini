// 39 · K1 di 03 (consegne/03-revisione-38.md), scelta di Ste «Avviso + guida»: la prima volta che una spesa arriva da un link
// aperto nel browser (…/#spesa=…, anche ad app già aperta) compare un avviso: il link resta nella cronologia del browser.
// Il link funziona lo stesso; dal canale dell'app Android (Androide._dallApp) l'avviso non compare. Solo dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, dopoAvvio, BASE } = require('./helpers/app');

async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: '2026-12-14T10:00:00+01:00', telefono: true });
  await d.page.waitForFunction(() => window.Veloce && Archivio.avviata); await dopoAvvio(d.page); return d;
}
const apri = async (page, q) => { await page.goto(BASE + q); await page.waitForFunction(() => window.Veloce && Archivio.avviata); };
const CRON = 'soldirini-avviso-link-cronologia';

test.describe('39 · avviso cronologia per i link delle spese', () => {
  test('A1: link nel browser → avviso la prima volta, poi mai più; la spesa arriva lo stesso; in memoria solo il segno', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await expect(page.locator('#vlCron')).toBeHidden();
    await apri(page, '#spesa=6,40&dove=Bar%20Avviso%20Prova&data=2026-12-13');
    await expect(page.locator('#vlModal')).toBeVisible();
    await expect(page.locator('#vlCron')).toBeVisible();
    await expect(page.locator('#vlCron')).toContainText('cronologia del browser');
    await expect(page.locator('#vlImp')).toHaveValue('6,40');
    expect(await page.evaluate(k => localStorage.getItem(k), CRON)).toBe('1');
    const ls = await page.evaluate(() => JSON.stringify({ ...localStorage }));
    for (const v of ['6,40', '6.40', 'Bar Avviso Prova', '2026-12-13']) expect(ls).not.toContain(v);
    await page.click('#vlOk'); await expect(page.locator('#vlModal')).toBeHidden();
    expect(await page.evaluate(() => Object.values(D().spesePers).map(s => [s.importo, s.nota]))).toEqual([[6.4, 'Bar Avviso Prova']]);
    // seconda volta: la spesa si apre, l'avviso no
    await apri(page, '#spesa=2,10&dove=Edicola%20Prova');
    await expect(page.locator('#vlModal')).toBeVisible(); await expect(page.locator('#vlImp')).toHaveValue('2,10');
    await expect(page.locator('#vlCron')).toBeHidden();
    await page.click('#vlNo'); await expect(page.locator('#vlModal')).toBeHidden();
    expect(errori).toEqual([]);
  });
  test('A2: link ad app già aperta (hashchange) → avviso; chiudendo la finestra l\'avviso sparisce', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => { location.hash = 'spesa=3,30&dove=Forno%20Prova'; });
    await expect(page.locator('#vlModal')).toBeVisible(); await expect(page.locator('#vlImp')).toHaveValue('3,30');
    await expect(page.locator('#vlCron')).toBeVisible();
    await page.click('#vlNo'); await expect(page.locator('#vlModal')).toBeHidden(); await expect(page.locator('#vlCron')).toBeHidden();
    expect(await page.evaluate(k => localStorage.getItem(k), CRON)).toBe('1');
    expect(errori).toEqual([]);
  });
  test('A3: spesa dal canale dell\'app Android → niente avviso e niente segno', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => Androide._dallApp(JSON.stringify({ t: 'spesa', spesa: '8,90', dove: 'Market Canale Prova', data: '2026-12-13' })));
    await expect(page.locator('#vlModal')).toBeVisible(); await expect(page.locator('#vlImp')).toHaveValue('8,90');
    await expect(page.locator('#vlCron')).toBeHidden();
    expect(await page.evaluate(k => localStorage.getItem(k), CRON)).toBeNull();
    await page.click('#vlNo');
    // anche Veloce.daLink (usato dal canale) non mostra l'avviso
    await page.evaluate(() => Veloce.daLink({ spesa: '1,00', dove: 'Prova Diretta', data: null }));
    await expect(page.locator('#vlModal')).toBeVisible(); await expect(page.locator('#vlCron')).toBeHidden();
    expect(errori).toEqual([]);
  });
  test('A4: senza localStorage (eccezione) il link funziona e l\'avviso non blocca niente', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => { Storage.prototype._get = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { if (k === 'soldirini-avviso-link-cronologia') throw new Error('vietato'); return this._get(k); }; });
    await page.evaluate(() => { location.hash = 'spesa=5&dove=Prova%20Senza%20Memoria'; });
    await expect(page.locator('#vlModal')).toBeVisible(); await expect(page.locator('#vlImp')).toHaveValue('5,00');
    await expect(page.locator('#vlCron')).toBeHidden();
    expect(errori).toEqual([]);
  });
});

// 39 · segnalazione di Ste (14/12, telefono, 38): in Nuova attività il nome del turno che si scrive non si leggeva
// (campo largo 18 px a 360-412 px, nella riga con i due orari e i pulsanti). Ora il nome sta su una riga sua.
test.describe('39 · nome del turno leggibile e allenamenti ogni settimana', () => {
  const conProgetto = page => page.evaluate(() => {
    const p = nuovoProgetto(); p.nome = 'Squadra Prova'; p.ore.attivo = true; p.ore.categoria = 'sportivo'; p.rimborso.attivo = false; // 68: «Allenamento» solo con i compensi sportivi
    p.ore.fasce = [{ id: 'f1', nome: 'Allenamento under 15 martedì', da: '18:00', a: '19:30' }]; D().progetti[p.id] = p; return p.id;
  });
  for (const w of [360, 412]) test(`T1 (${w} px): il nome del turno nuovo e quello in modifica sono larghi quasi quanto la finestra`, async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.setViewportSize({ width: w, height: 800 });
    await conProgetto(page); await page.evaluate(() => { openEv(['2026-12-15']); document.getElementById('secProg').open = true; });
    await page.check('#evTurniOn'); await page.click('#evTurniPiu'); await page.click('[data-tedit="f1"]');
    await page.fill('#tnNome', 'Allenamento under 15 del giovedì');
    for (const s of ['#tnNome', '[data-tm="nome"]']) {
      const [larga, scatola] = await page.locator(s).evaluate(e => [e.getBoundingClientRect().width, e.closest('.tpick').getBoundingClientRect().width]);
      expect(larga).toBeGreaterThan(scatola * 0.85);
    }
    // gli orari restano leggibili (non tagliati)
    for (const s of ['#tnDa', '[data-tm="da"]']) expect(await page.locator(s).evaluate(e => e.getBoundingClientRect().width)).toBeGreaterThan(90);
    expect(errori).toEqual([]);
  });
  test('T2: allenamento con turno che si ripete martedì e giovedì: tutte le date hanno il turno, le future sono «previste»', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const pid = await conProgetto(page);
    await page.evaluate(() => { openEv(['2026-12-15']); document.getElementById('secProg').open = true; });
    await page.click('#evTipo [data-t="allenamento"]');
    await page.check('#evTurniOn'); await page.click('#evTurniPiu'); await page.click('[data-tuse="f1"]');
    await page.check('#evRip'); await page.click('#evRipGiorni [data-wd="3"]');
    await page.fill('#evRipFino', '2027-01-14');
    await page.click('#evSave');
    await expect(page.locator('#evModal')).toBeHidden();
    const L = await page.evaluate(pid => Object.values(D().eventi).filter(e => e.pid === pid && !e.deleted).sort((a, b) => a.data < b.data ? -1 : 1)
      .map(e => [e.data, e.tipo, (e.fasce || []).map(f => f.da + '-' + f.a).join(','), e.stato || '', !!e.serie]), pid);
    expect(L.map(x => x[0])).toEqual(['2026-12-15', '2026-12-17', '2026-12-22', '2026-12-24', '2026-12-29', '2026-12-31', '2027-01-05', '2027-01-07', '2027-01-12', '2027-01-14']);
    for (const x of L) { expect(x[1]).toBe('allenamento'); expect(x[2]).toBe('18:00-19:30'); expect(x[3]).toBe('previsto'); expect(x[4]).toBe(true); }
    expect(errori).toEqual([]);
  });
});
