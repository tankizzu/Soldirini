// 24c.53 · cestino anche per spese, entrate extra e uscite fisse (Ste, 009/12/2026, scheda di decisione): una voce eliminata
// per sbaglio si recupera per 30 giorni da Impostazioni → Dati e copie di sicurezza → Cestino. Le prove ripetono quello che fa
// la persona col dito, sul telefono (390 × 844). Orologio fisso al 009/12/2026, dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio, barra } = require('./helpers/app');

const OGGI = '2026-12-09T08:00:00+01:00';
async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, telefono: true });
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && window.Entrate && Archivio.avviata); await dopoAvvio(d.page);
  return d;
}
const vive = (page, racc) => page.evaluate(r => Object.values(D()[r] || {}).filter(x => !x.deleted).map(x => x.id).sort(), racc);
const rimasti = page => page.evaluate(() => contiMese('2026-12'));
async function apriCestino(page) {
  await barra(page, 'Impostazioni');
  const dati = page.locator('details:has(> summary:has-text("Dati e copie di sicurezza"))');
  if ((await dati.getAttribute('open')) === null) await dati.locator('> summary').click();
  if ((await page.locator('#datCest').getAttribute('open')) === null) await page.click('#datCest > summary');
  await expect(page.locator('#datCest')).toHaveAttribute('open', '');
  return page.locator('#cestBox');
}
async function conDati(page) {
  await page.evaluate(() => { const now = Date.now();
    D().spesePers = { s1: { id: 's1', data: '2026-12-09', importo: 30, cat: 'spesa', nota: 'prova', created: now, updatedAt: now } };
    D().entrateExtra = { x1: { id: 'x1', data: '2026-12-09', importo: 100, tipo: 'regalo', nota: 'prova', created: now, updatedAt: now } };
    D().fissi = { f1: { id: 'f1', cat: 'casa', nome: 'Affitto prova', importo: '500', giorno: '5', dal: '2026-12', al: '', rate: '', nota: '', updatedAt: now } };
    changed(); render(); });
}

test.describe('24c.53 · cestino per spese, entrate extra e uscite fisse', () => {
  test('spesa eliminata dal giorno: va nel cestino con nome, importo e data; «Ripristina» la rimette e i conti tornano', async ({ browser }) => {
    const { page, errori } = await telefono(browser); await conDati(page);
    const prima = await rimasti(page);
    await page.click('nav.tabs button:has-text("Calendario")'); await page.evaluate(() => { selDay = '2026-12-09'; render(); }) /* 34: il giorno è sotto la griglia */;
    await page.click('#calGiorno [data-spapri]'); await page.click('#spmDel') /* 60: niente × nella riga */; await expect(page.locator('#dlgMsg')).toHaveText('Eliminare la spesa di 30,00 €?');
    await page.click('#dlgBtns button:has-text("Elimina")');
    await expect(page.locator('#toast')).toHaveText('✓ Spesa eliminata: è nel cestino per 30 giorni.');
    expect(await vive(page, 'spesePers')).toEqual([]);
    expect(await page.evaluate(() => { const s = D().spesePers.s1; return [s.deleted, s.importo, s.cat, typeof s.deletedAt]; })).toEqual([true, 30, 'spesa', 'number']);
    // 34: niente finestra del giorno da chiudere (il giorno è sotto la griglia)
    const box = await apriCestino(page);
    await expect(page.locator('#datCest > p')).toHaveText('Le attività, i progetti, i lavori (con i loro turni e le buste), le spese, le entrate extra e le uscite fisse eliminati restano qui 30 giorni.');
    const riga = box.locator('.due', { hasText: 'Supermercato' });
    await expect(riga.locator('b')).toHaveText('🛒 Supermercato · 30,00 €');
    await expect(riga.locator('small')).toHaveText('spesa del 09/12/2026 · eliminata il 09/12/2026');
    await riga.locator('button:has-text("Ripristina")').click();
    await expect(page.locator('#toast')).toHaveText('Ripristinato');
    await expect(box.locator('.due', { hasText: 'Supermercato' })).toHaveCount(0);
    expect(await vive(page, 'spesePers')).toEqual(['s1']);
    expect(await page.evaluate(() => 'deletedAt' in D().spesePers.s1)).toBe(false);
    expect(await rimasti(page)).toEqual(prima);
    expect(await page.evaluate(() => D().storico.slice(-1)[0].d)).toBe('🛒 Supermercato · 30,00 € (spesa del 09/12/2026) ripristinata');
    expect(errori).toEqual([]);
  });

  test('spesa eliminata dalla sua finestra (pagina Spese) e uscita fissa eliminata da Impostazioni: anche loro nel cestino', async ({ browser }) => {
    const { page, errori } = await telefono(browser); await conDati(page);
    await page.click('nav.tabs button:has-text("Calendario")'); await page.evaluate(() => { selDay = '2026-12-09'; render(); }) /* 34: il giorno è sotto la griglia */; await page.click('#calGiorno [data-spapri]');
    await page.locator('.modal:not([hidden]) button:has-text("Elimina")').last().click();
    await page.click('#dlgBtns button:has-text("Elimina")'); await expect(page.locator('#toast')).toHaveText('✓ Spesa eliminata: è nel cestino per 30 giorni.');
    if (await page.isVisible('#dayModal')) await page.click('#dayClose');
    await barra(page, 'Impostazioni');
    const fissi = page.locator('details:has(> summary:has-text("Uscite fisse"))'); if ((await fissi.getAttribute('open')) === null) await fissi.locator('> summary').click();
    await page.click('#fixList [data-fx="f1"]'); await page.click('#fxDel'); await expect(page.locator('#dlgMsg')).toHaveText('Eliminare “Affitto prova”?');
    await page.click('#dlgBtns button:has-text("Elimina")'); await expect(page.locator('#toast')).toHaveText('✓ Uscita fissa eliminata: è nel cestino per 30 giorni.');
    expect(await vive(page, 'fissi')).toEqual([]);
    const box = await apriCestino(page);
    await expect(box.locator('.due b')).toHaveCount(2);
    expect((await box.locator('.due b').allInnerTexts()).sort()).toEqual(['💳 Affitto prova · 500,00 €', '🛒 Supermercato · 30,00 €']); // l'orologio delle prove è fermo: stessa ora di eliminazione
    const fx = box.locator('.due', { hasText: 'Affitto prova' });
    await expect(fx.locator('small')).toHaveText('uscita fissa · eliminata il 09/12/2026');
    await fx.locator('button:has-text("Ripristina")').click();
    expect(await vive(page, 'fissi')).toEqual(['f1']); expect(await page.evaluate(() => contiMese('2026-12').fTot)).toBe(500);
    expect(errori).toEqual([]);
  });

  test('entrata extra: resta intera nel cestino 30 giorni (prima spariva subito), poi resta solo il segno (D-164)', async ({ browser }) => {
    const { page, errori } = await telefono(browser); await conDati(page);
    await page.click('nav.tabs button:has-text("Calendario")'); await page.evaluate(() => { selDay = '2026-12-09'; render(); }) /* 34: il giorno è sotto la griglia */;
    await page.locator('#calGiorno [data-xe]').first().click(); await page.click('#xeDel'); await page.click('#dlgBtns button:has-text("Elimina")');
    await expect(page.locator('#toast')).toHaveText('✓ Entrata extra eliminata: è nel cestino per 30 giorni.');
    expect(await page.evaluate(() => contiMese('2026-12').ext)).toBe(0);
    expect(await page.evaluate(() => { const x = D().entrateExtra.x1; return [x.deleted, x.importo, x.tipo, x.nota]; })).toEqual([true, 100, 'regalo', 'prova']);
    if (await page.isVisible('#dayModal')) await page.click('#dayClose');
    const box = await apriCestino(page);
    const riga = box.locator('.due', { hasText: 'Regalo' });
    await expect(riga.locator('b')).toHaveText('🎁 Regalo · +100,00 €'); await expect(riga.locator('small')).toHaveText('entrata extra del 09/12/2026 · eliminata il 09/12/2026');
    await riga.locator('button:has-text("Ripristina")').click();
    expect(await page.evaluate(() => contiMese('2026-12').ext)).toBe(100);
    // la elimino di nuovo e la porto a 31 giorni fa: alla prossima apertura resta solo il segno, e il cestino è vuoto
    await page.evaluate(() => { const x = D().entrateExtra.x1; x.deleted = true; x.deletedAt = Date.now() - 31 * 864e5; x.updatedAt = Date.now(); changed(); });
    await page.waitForTimeout(300); await page.reload(); await dopoAvvio(page);
    expect(await page.evaluate(() => Object.keys(D().entrateExtra.x1).sort())).toEqual(['deleted', 'deletedAt', 'id', 'updatedAt']);
    const box2 = await apriCestino(page); await expect(box2).toHaveText('Il cestino è vuoto.');
    expect(errori).toEqual([]);
  });

  test('le voci tolte con «Elimina i dati di un mese» o eliminate prima della 24c.53 (senza data di eliminazione) non compaiono', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => { const now = Date.now();
      D().spesePers = { s9: { id: 's9', data: '2026-12-01', importo: 12, cat: 'bar', deleted: true, updatedAt: now }, s8: { id: 's8', data: '2026-12-02', deleted: true, updatedAt: now } };
      D().entrateExtra = { x9: { id: 'x9', deleted: true, updatedAt: now } }; D().fissi = { f9: { id: 'f9', nome: 'Vecchia', importo: '10', deleted: true, updatedAt: now } };
      changed(); render(); });
    const box = await apriCestino(page); await expect(box).toHaveText('Il cestino è vuoto.');
    expect(errori).toEqual([]);
  });
});
