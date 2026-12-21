// 24c.52 · piano di stabilizzazione delle funzioni di base (Ste, 08/12/2026): le prove ripetono quello che fa la persona col dito,
// sul telefono (390 × 844). Orologio fisso all'08/12/2026, dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');

const OGGI = '2026-12-08T21:00:00+01:00';
async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, telefono: true });
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && window.Entrate && Archivio.avviata); await dopoAvvio(d.page);
  return d;
}
const spese = page => page.evaluate(() => Object.values(D().spesePers || {}).filter(x => !x.deleted).map(x => [x.data, x.importo, x.cat, x.nota]).sort());
// apre una sezione di «Nuova attività» col tocco, se è chiusa
const apriSez = async (page, t) => { const d = page.locator('#evModal details', { has: page.locator('summary', { hasText: t }) }).first();
  if ((await d.getAttribute('open')) === null) await page.click(`#evCosa [data-cosa="${await d.getAttribute('id')}"]`); /* 34: riquadro di «Cosa aggiungi?» */ await expect(d).toHaveAttribute('open', ''); };
const nuovaSpesa = async (page, cat, imp, nota = '') => {
  await page.click('nav.tabs button:has-text("Calendario")'); await page.click('#fab'); await expect(page.locator('#evModal')).toBeVisible();
  await apriSez(page, 'Spese giornaliere'); await page.click(`#evModal button:has-text("${cat}")`); await page.fill('#spPImp', imp); if (nota) await page.fill('#spPNota', nota);
};

test.describe('24c.52 · 3: chiudere «Nuova attività» con qualcosa di non salvato chiede prima', () => {
  test('spesa aggiunta e ×: «Resta qui» non chiude, «Non salvare» chiude senza salvare, «Salva» salva', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await nuovaSpesa(page, 'Bar e ristoranti', '4', 'caffè'); await page.click('#spPAdd');
    await page.click('#evClose');
    await expect(page.locator('#dlg')).toBeVisible(); await expect(page.locator('#dlgMsg')).toContainText('Salvare quello che hai scritto?'); await expect(page.locator('#dlgMsg')).toContainText('Spese giornaliere');
    await page.click('#dlgBtns button:has-text("Resta qui")'); await expect(page.locator('#dlg')).toBeHidden(); await expect(page.locator('#evModal')).toBeVisible();
    await page.click('#evClose'); await page.click('#dlgBtns button:has-text("Non salvare")');
    await expect(page.locator('#evModal')).toBeHidden(); expect(await spese(page)).toEqual([]);
    await nuovaSpesa(page, 'Bar e ristoranti', '4', 'caffè'); await page.click('#spPAdd');
    await page.click('#evClose'); await page.click('#dlgBtns button:has-text("Salva")');
    await expect(page.locator('#evModal')).toBeHidden(); expect(await spese(page)).toEqual([['2026-12-08', 4, 'bar', 'caffè']]);
    expect(errori).toEqual([]);
  });

  test('anche solo l’importo scritto (senza «+ Aggiungi spesa»), toccando fuori o con Esc; senza niente di scritto chiude subito', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await nuovaSpesa(page, 'Supermercato', '12,30');
    await page.keyboard.press('Escape'); await expect(page.locator('#dlg')).toBeVisible();
    await page.click('#dlgBtns button:has-text("Salva")'); await expect(page.locator('#evModal')).toBeHidden();
    expect(await spese(page)).toEqual([['2026-12-08', 12.3, 'spesa', '']]);
    await page.click('#fab'); await expect(page.locator('#evModal')).toBeVisible();
    await page.click('#evClose'); await expect(page.locator('#evModal')).toBeHidden(); await expect(page.locator('#dlg')).toBeHidden();
    await page.click('#fab'); await page.mouse.click(195, 20); await expect(page.locator('#evModal')).toBeHidden(); await expect(page.locator('#dlg')).toBeHidden();
    expect(errori).toEqual([]);
  });
});

test.describe('24c.52 · 4: una spesa si modifica con un tocco', () => {
  const unaSpesa = async page => { await nuovaSpesa(page, 'Supermercato', '25,50', 'spesa prova'); await page.click('#spPAdd'); await page.click('#evSave'); await expect(page.locator('#evModal')).toBeHidden(); };
  test('dal giorno del calendario: si tocca la riga e si apre la spesa; niente «Nessuna attività.»', async ({ browser }) => {
    const { page, errori } = await telefono(browser); await unaSpesa(page);
    await page.click('#grid [data-day="2026-12-08"]'); await expect(page.locator('#calGiorno #daySpese')).toBeVisible(); await expect(page.locator('#dayModal')).toBeHidden(); // 34: il giorno è sotto la griglia
    await expect(page.locator('#dayList > p.muted')).toBeHidden(); // «Nessuna attività.»
    const riga = page.locator('#daySpese [data-spapri]'); expect((await riga.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await riga.click(); await expect(page.locator('#spModal')).toBeVisible(); await expect(page.locator('#spmImp')).toHaveValue('25,5');
    await page.fill('#spmImp', '30'); await page.click('#spModal button:has-text("Salva")'); await expect(page.locator('#spModal')).toBeHidden();
    expect(await spese(page)).toEqual([['2026-12-08', 30, 'spesa', 'spesa prova']]);
    await expect(page.locator('#daySpese')).toContainText('30,00 €');
    // 60: niente × nella riga; si elimina dal foglio della spesa, con la domanda
    await riga.click(); await page.click('#spmDel'); await expect(page.locator('#dlg')).toBeVisible(); await page.click('#dlgBtns button:has-text("Elimina")');
    expect(await spese(page)).toEqual([]); await expect(page.locator('#calVuoto')).toBeVisible(); await expect(page.locator('#calVuoto')).toHaveText('Niente di segnato in questo giorno.'); // 34: testo di 02 per il giorno vuoto
    expect(errori).toEqual([]);
  });
  test('dalla pagina Spese: la categoria si apre e mostra le spese, una si tocca e si modifica', async ({ browser }) => {
    const { page, errori } = await telefono(browser); await unaSpesa(page);
    await page.click('nav.tabs button:has-text("Riepilogo")'); await page.click('#rieQuad :text("Spese")'); await expect(page.locator('#v-dsp')).toBeVisible();
    await page.click('#v-dsp .spcat summary:has-text("Supermercato")');
    const r = page.locator('#v-dsp .spcat [data-spapri]'); await expect(r).toContainText('spesa prova'); await r.click();
    await expect(page.locator('#spModal')).toBeVisible(); await page.fill('#spmNota', 'spesa grande'); await page.click('#spModal button:has-text("Salva")');
    expect(await spese(page)).toEqual([['2026-12-08', 25.5, 'spesa', 'spesa grande']]);
    expect(errori).toEqual([]);
  });
});

test.describe('24c.52 · 6: accesso a Google scaduto, scritta più tranquilla', () => {
  test('«Accedi di nuovo» al posto di «Tocca per riconnettere», con un avviso solo la prima volta; i dati restano e si inviano dopo', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => { needLogin = true; renderSync(); });
    await expect(page.locator('#sync')).toHaveText('Accedi di nuovo');
    await expect(page.locator('#sync')).toHaveAttribute('aria-label', /accesso scaduto\. I dati restano sul telefono/);
    await expect(page.locator('#toast')).toContainText('L’accesso a Google è scaduto: i dati restano sul telefono.');
    const w = await page.locator('#sync').evaluate(e => e.scrollWidth <= e.clientWidth + 1); expect(w).toBe(true); // non si taglia
    await page.evaluate(() => { toast('altro'); renderSync(); renderSync(); });
    await expect(page.locator('#toast')).toContainText('altro'); // l'avviso non torna a ogni disegno
    expect(errori).toEqual([]);
  });
});

test.describe('24c.52 · 2: stipendio in arrivo e «È entrato» direttamente nel Riepilogo (Ste: lo segno io)', () => {
  test('la casella dice la cifra attesa; «È entrato» dal Riepilogo; poi conta nelle Entrate e la riga sparisce', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => { const l = Stip15.nuovoLavoro('fisso'); l.id = 'lx'; l.nome = 'Ditta Esempio'; l.pagaMese = 'dopo'; l.dal = '2026-11-01'; l.paga = { tipo: 'mensile', importo: '1800', divisore: 168 };
      for (const g of [1, 2, 3, 4, 5]) l.settimana[g] = { da: '09:00', a: '17:00', pausa: '' }; D().lavori = { lx: l }; D().entrate = { 'v24|risposta': { risposta: 'no', updatedAt: 1 } }; changed(); });
    await page.click('nav.tabs button:has-text("Riepilogo")');
    const sez = page.locator('#rieIn section', { hasText: 'Stipendio in arrivo' });
    await expect(sez).toBeVisible(); await expect(sez).toContainText('Stipendio di novembre');
    const imp = (await sez.locator('.ir .imp').first().textContent()).trim(); expect(imp).toMatch(/^1\.\d{3},\d{2} €$/);
    await expect(page.locator('#rieQuad')).toContainText(imp + ' in arrivo');
    await expect(page.locator('#rieTot')).toContainText('Entrate 0,00 €'); // non conta finché non si segna
    await sez.locator('[data-en]').first().click();
    const fin = page.locator('.modal:not([hidden])', { hasText: 'Stipendio di novembre' }); await expect(fin).toBeVisible();
    await fin.getByRole('button', { name: 'Salva l’entrata', exact: true }).click(); // 51: c'è anche «Salva il mese previsto» (nascosto); 54: il pulsante dice cosa salva await expect(fin).toBeHidden();
    await expect(page.locator('#rieTot')).toContainText('Entrate ' + imp);
    await expect(page.locator('#rieIn')).not.toContainText('Stipendio in arrivo');
    expect(errori).toEqual([]);
  });
});
