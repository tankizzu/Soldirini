// 40 · scelta di Ste (14/12, proposta di 03 in consegne/03-revisione-39.md): un link nel formato vecchio …/?spesa=…&dove=… non si apre
// più (quella parte arriva anche al sito): l'indirizzo si pulisce subito e un avviso spiega di rifarlo con #. Nessun valore del link vecchio
// resta in memoria. Il formato con # e la Condivisione (?condividi=1) non cambiano. Solo dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, dopoAvvio, BASE } = require('./helpers/app');

async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: '2026-12-14T10:00:00+01:00', telefono: true });
  await d.page.waitForFunction(() => window.Veloce && Archivio.avviata); await dopoAvvio(d.page); return d;
}
const apri = async (page, q) => { await page.goto(BASE + q); await page.waitForFunction(() => window.Veloce && Archivio.avviata); };
const memorie = page => page.evaluate(async () => {
  const out = [JSON.stringify({ ...localStorage }), JSON.stringify({ ...sessionStorage })];
  for (const { name } of (await indexedDB.databases())) {
    const db = await new Promise((ok, ko) => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result); r.onerror = ko; });
    for (const st of db.objectStoreNames) out.push(JSON.stringify(await new Promise(ok => { const r = db.transaction(st).objectStore(st).getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); })));
    db.close();
  }
  return out.join('\n');
});

test.describe('40 · link delle spese nel formato vecchio', () => {
  for (const q of ['?spesa=9,99&dove=Bar%20Vecchio%20Prova&data=2026-12-13', '?dove=Bar%20Vecchio%20Prova', '?spesa=9,99&tab=tas&nuovo=1'])
    test(`V1 ${q}: avviso, niente finestra della spesa, indirizzo pulito, niente in memoria`, async ({ browser }) => {
      const { page, errori } = await telefono(browser);
      await apri(page, q);
      await expect(page.locator('#dlg')).toBeVisible();
      await expect(page.locator('#dlgMsg b')).toHaveText('Questo link non funziona più');
      await expect(page.locator('#dlgMsg')).toContainText('Per questo Soldirini non lo apre e non salva niente.');
      await expect(page.locator('#dlgMsg .dlgcod')).toHaveText('…/Soldirini/#spesa=12,50&dove=Bar');
      await expect(page.locator('#vlModal')).toBeHidden();
      expect(page.url()).toBe(BASE);
      const m = await memorie(page);
      for (const v of ['9,99', '9.99', 'Bar Vecchio', 'Bar%20Vecchio', '2026-12-13']) expect(m).not.toContain(v);
      await page.locator('#dlgBtns button', { hasText: 'Ho capito' }).click(); await expect(page.locator('#dlg')).toBeHidden();
      expect(await page.evaluate(() => [tab, Object.keys(D().spesePers || {}).length])).toEqual(['cal', 0]);
      await page.reload(); await page.waitForFunction(() => window.Veloce && Archivio.avviata);
      await expect(page.locator('#dlg')).toBeHidden(); await expect(page.locator('#vlModal')).toBeHidden();
      expect(errori).toEqual([]);
    });
  test('V2: il formato con # funziona come prima; con ? e # insieme vale # senza avviso', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await apri(page, '?spesa=1&dove=Vecchio#spesa=2,30&dove=Nuovo%20Prova');
    await expect(page.locator('#vlModal')).toBeVisible(); await expect(page.locator('#vlImp')).toHaveValue('2,30');
    await expect(page.locator('#dlg')).toBeHidden();
    expect(page.url()).toBe(BASE);
    expect(errori).toEqual([]);
  });
  test('V3 (41, nota di 03 t86 1a): anche col link vecchio si cancella una condivisione rimasta a metà', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(async () => { const c = await caches.open('condividi-soldirini'); await c.put('testo', new Response('Spesa inventata 3,20')); });
    await apri(page, '?spesa=9,99&dove=Bar%20Prova');
    await expect(page.locator('#dlg')).toBeVisible();
    await expect.poll(() => page.evaluate(() => caches.has('condividi-soldirini'))).toBe(false);
    await expect(page.locator('#vlModal')).toBeHidden();
    expect(errori).toEqual([]);
  });
});
