// 24c.28 · D-214: barra Calendario / Riepilogo / Impostazioni fissa in basso, vicina al pollice. Il contenuto, il «+» e i messaggi
// stanno sopra la barra; le finestre la coprono con il piede visibile; con un campo della pagina in uso la barra si nasconde.
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');

async function telefono(browser, w = 390, h = 800) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: '2026-12-01T10:00:00+01:00', telefono: true, contesto: { viewport: { width: w, height: h } } });
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && Archivio.avviata); await dopoAvvio(d.page); return d;
}
const box = (page, sel) => page.locator(sel).first().boundingBox();
// 54 (barra D): scorrendo in giù la barra si stringe e resta solo la voce scelta; il primo tocco la riapre, poi si sceglie
const vai = async (page, t) => {
  if (await page.evaluate(() => document.body.classList.contains('barStretta'))) { await page.locator('nav.tabs button.on').click(); await expect(page.locator('body')).not.toHaveClass(/barStretta/); await page.waitForTimeout(550); }
  await page.locator(`nav.tabs button[data-tab="${t}"]`).click(); await page.waitForTimeout(250); };

test.describe('24c.28 · barra delle sezioni in basso (D-214)', () => {
  // 54 (stile Scena S1, barra D di 02): pillola in basso a sinistra; la voce scelta è larga 148 px con icona e nome, le altre 50 px solo icona
  for (const w of [390, 360]) test(`in basso in tutte e tre le schede a ${w} px: barra D, voce scelta larga con l’etichetta, le altre solo icona`, async ({ browser }) => {
    const { page, errori } = await telefono(browser, w);
    const nav = page.locator('nav.tabs');
    await expect(nav).toHaveAttribute('aria-label', 'Sezioni');
    await expect(nav.locator('button')).toHaveText(['Calendario', 'Riepilogo', 'Impostazioni']); // il nome resta per il lettore dello schermo
    for (const t of ['cal', 'rie', 'pro']) {
      await vai(page, t); await page.waitForTimeout(400);
      expect(await nav.evaluate(e => getComputedStyle(e).position)).toBe('fixed');
      const b = await box(page, 'nav.tabs'); expect(Math.round(b.y + b.height)).toBe(788); expect(Math.round(b.height)).toBe(66); expect(Math.round(b.x)).toBe(14);
      const on = nav.locator(`button[data-tab="${t}"]`); await expect(on).toHaveClass(/on/); await expect(on).toHaveAttribute('aria-current', 'page');
      await expect(nav.locator('button[aria-current="page"]')).toHaveCount(1);
      for (const x of await nav.locator('button').evaluateAll(L => L.map(e => [e.classList.contains('on'), Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().height)])))
        expect([x[1], x[2] >= 44]).toEqual([x[0] ? 148 : 50, true]);
      const sv = await nav.locator('button svg').evaluateAll(L => L.map(s => [s.getAttribute('width'), s.getAttribute('stroke-width'), s.getAttribute('aria-hidden')]));
      expect(sv).toEqual(Array(3).fill(['22', '1.9', 'true']));
      // nella voce scelta l'icona sta a sinistra del nome, che si vede
      const [si, sp] = [await on.locator('svg').boundingBox(), await on.locator('span').boundingBox()]; expect(si.x + si.width).toBeLessThanOrEqual(sp.x + 1); expect(sp.width).toBeGreaterThan(30);
    }
    // la vecchia barra in alto non c'è più: subito sotto l'intestazione c'è il contenuto
    const h = await box(page, 'header.top'), m = await box(page, 'main'); expect(m.y).toBeLessThanOrEqual(h.y + h.height + 1);
    expect(errori).toEqual([]);
  });

  test('il contenuto non finisce sotto la barra: in fondo a Riepilogo e Impostazioni l’ultima riga si vede; il calendario si ferma sopra', async ({ browser }) => {
    const { page } = await telefono(browser, 360);
    const sopra = async sel => { const b = await box(page, sel), n = await box(page, 'nav.tabs'); return b.y + b.height <= n.y + 0.5; };
    await vai(page, 'pro'); await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(200);
    expect(await sopra('#v-pro .lnkw, #v-pro footer, #v-pro .piede')).toBe(true);
    // gli elementi dentro una sezione chiusa non si vedono: non contano
    const ultimo = await page.evaluate(() => { const L = [...document.querySelectorAll('#v-pro *')].filter(e => e.offsetParent && e.getBoundingClientRect().height && !e.closest('details:not([open]) > :not(summary)')); const e = L.sort((a, b) => b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom)[0]; return e.getBoundingClientRect().bottom; });
    expect(ultimo).toBeLessThanOrEqual((await box(page, 'nav.tabs')).y + 0.5);
    await vai(page, 'rie'); await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(200);
    const ultimoR = await page.evaluate(() => Math.max(...[...document.querySelectorAll('#v-rie *')].filter(e => e.offsetParent && !e.closest('details:not([open]) > :not(summary)')).map(e => e.getBoundingClientRect().bottom)));
    expect(ultimoR).toBeLessThanOrEqual((await box(page, 'nav.tabs')).y + 0.5);
    await vai(page, 'cal'); await page.evaluate(() => { scrollTo(0, 0); adattaCalendario(); });
    expect(await sopra('#grid')).toBe(true);
  });

  test('«+» sopra la pillola «Calendario» senza coprire la barra (60), messaggi sopra; una finestra copre la barra con «Salva» visibile e toccabile', async ({ browser }) => {
    const { page } = await telefono(browser, 360);
    const n = await box(page, 'nav.tabs'), f = await box(page, '#fab');
    // 60 (tela R11, revisione 02 C1): il «+» tondo da 56 sta SOPRA la pillola «Calendario» della barra, centrato su di lei
    const pc = await box(page, 'nav.tabs [data-tab="cal"]');
    expect(Math.round(f.width)).toBe(56); expect(f.y + f.height).toBeLessThanOrEqual(pc.y + 4); expect(Math.abs((f.x + f.width / 2) - (pc.x + pc.width / 2))).toBeLessThanOrEqual(2);
    await page.evaluate(() => toast('Messaggio di prova'));
    await expect(page.locator('#toast')).toHaveClass(/show/); await page.waitForTimeout(400);
    const t = await box(page, '#toast'); expect(t.y + t.height).toBeLessThanOrEqual(f.y);
    await page.click('#fab'); await expect(page.locator('#evModal')).toBeVisible(); await page.waitForTimeout(400);
    const s = await box(page, '#evSave'); expect(s.y + s.height).toBeLessThanOrEqual(800);
    const sopraTutto = await page.evaluate(() => { const r = document.getElementById('evSave').getBoundingClientRect(); const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!e && e.closest('#evSave') !== null; });
    expect(sopraTutto).toBe(true);
    const navSotto = await page.evaluate(() => { const r = document.querySelector('nav.tabs').getBoundingClientRect(); const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !e.closest('nav.tabs'); });
    expect(navSotto).toBe(true); // la finestra (o il suo fondo) copre la barra
  });

  test('tastiera: con un campo della pagina in uso la barra e il «+» si nascondono e il campo resta visibile; in una finestra no', async ({ browser }) => {
    const { page } = await telefono(browser);
    await vai(page, 'pro');
    // Impostazioni → Account → I tuoi dati, aperti con il tocco come fa l'utente
    const acc = page.locator('#v-pro details.fold', { has: page.locator('summary', { hasText: 'Account' }) });
    if ((await acc.getAttribute('open')) === null) await acc.locator('summary').first().click(); await page.waitForTimeout(300);
    if ((await page.locator('#accDati').getAttribute('open')) === null) await page.locator('#accDati > summary').click();
    await page.locator('#pf-cognome').scrollIntoViewIfNeeded(); await page.locator('#pf-cognome').click();
    await expect(page.locator('body')).toHaveClass(/kbd/); await expect(page.locator('nav.tabs')).toBeHidden(); await expect(page.locator('#fab')).toBeHidden();
    await page.setViewportSize({ width: 390, height: 480 }); // la tastiera aperta rimpicciolisce la pagina (Android)
    await page.evaluate(() => document.getElementById('pf-cognome').scrollIntoView({ block: 'nearest' })); await page.waitForTimeout(150);
    const c = await box(page, '#pf-cognome'); expect(c.y).toBeGreaterThanOrEqual(0); expect(c.y + c.height).toBeLessThan(481); // 24c.51: lo scorrimento è a pixel interi, con i campi da 44 px il bordo può sporgere di mezzo pixel
    await page.locator('#pf-cognome').blur(); await page.setViewportSize({ width: 390, height: 800 });
    await expect(page.locator('nav.tabs')).toBeVisible(); await expect(page.locator('body')).not.toHaveClass(/kbd/);
    // un menu o una data della pagina non nascondono la barra; un campo in una finestra nemmeno (la finestra copre già tutto)
    await page.focus('#contiDa'); await expect(page.locator('nav.tabs')).toBeVisible();
    await page.keyboard.press('Escape'); await expect(page.locator('#v-pro details.fold[open]')).toHaveCount(0); // 54: il foglio copre la barra, prima si chiude
    await vai(page, 'cal'); await page.click('#fab'); await expect(page.locator('#evModal')).toBeVisible();
    await page.locator('#evModal input[type="date"], #evModal input').first().focus(); await expect(page.locator('body')).not.toHaveClass(/kbd/);
  });
});
