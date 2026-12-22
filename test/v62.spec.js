// 62 (N1 e N2, scelte di Ste del 21/12 portate da 02): in Spese le righe della scena si toccano e portano alla loro sezione,
// senza la riga doppia «Uscite fisse»; nei titoli delle sezioni interne le emoji diventano icone a tratto. Solo dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo } = require('./helpers/app');

const OGGI = '2026-12-18T10:00:00+01:00';
async function telefono(browser, fissi = true) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, contesto: { viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' } });
  await d.page.waitForFunction(() => window.Entrate && window.Stip15 && window.Archivio && Archivio.avviata && window.ScenaArg);
  await d.page.evaluate(fissi => {
    D().entrate = { 'v24|risposta': { risposta: 'no', updatedAt: 1 } };
    D().fissi = fissi ? { f1: { id: 'f1', nome: 'Affitto inventato', cat: 'altro', importo: '450', giorno: '3', dal: '2026-01', al: '', rate: '', updatedAt: 1 } } : {};
    D().spesePers = {}; for (let i = 1; i <= 14; i++) D().spesePers['s' + i] = { id: 's' + i, data: `2026-12-${String(i).padStart(2, '0')}`, importo: 10 + i, cat: 'bar', nota: 'Spesa ' + i, created: 1, updatedAt: 1 };
    changed(); cur = '2026-12'; rieMode = 'mese'; vaiA('rie'); scrollTo(0, 0);
  }, fissi);
  return d;
}

test.describe('62 · N1 righe di Spese che portano alla sezione', () => {
  test('niente riga doppia; «Uscite fisse» apre e chiude l’elenco e lo dice al lettore; «Spese giornaliere» scorre all’elenco', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.click('#scenaRie [data-arg=dsp]');
    const fx = page.locator('[data-srsez=fx]'), gi = page.locator('[data-srsez=giorn]');
    await expect(fx).toHaveJSProperty('tagName', 'BUTTON');
    await expect(fx).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#v-dsp #rieFix summary')).toBeHidden();
    await expect(page.locator('#v-dsp #rieFix details')).toBeHidden();
    await fx.click();
    await expect(page.locator('#v-dsp #rieFix details')).toBeVisible();
    await expect(fx).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#v-dsp #rieFix')).toContainText('Affitto inventato');
    await expect(page.locator('#v-dsp #rieFix')).toBeInViewport();
    await fx.click();
    await expect(page.locator('#v-dsp #rieFix details')).toBeHidden();
    await expect(fx).toHaveAttribute('aria-expanded', 'false');
    await page.evaluate(() => scrollTo(0, 0));
    await gi.click();
    await expect(page.locator('#spGiorn')).toBeInViewport();
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(100);
    expect(errori).toEqual([]);
  });

  test('senza uscite fisse «Uscite fisse» porta allo stato vuoto', async ({ browser }) => {
    const { page, errori } = await telefono(browser, false);
    await page.click('#scenaRie [data-arg=dsp]');
    await page.locator('[data-srsez=fx]').click();
    await expect(page.locator('#rieFixVuoto')).toBeInViewport();
    expect(errori).toEqual([]);
  });
});

test.describe('62 · N2 icone a tratto nei titoli', () => {
  test('titoli senza emoji, con l’icona da 20 px a tratto 1,5; le emoji delle categorie nelle righe restano', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.click('#scenaRie [data-arg=dsp]');
    const h = page.locator('#rieSpese h3').first();
    await expect(h).toHaveText(/^Spese giornaliere/);
    const ic = h.locator('svg.icT');
    await expect(ic).toHaveCount(1);
    expect(await ic.evaluate(s => [s.getAttribute('width'), s.getAttribute('stroke-width'), s.getAttribute('aria-hidden')])).toEqual(['20', '1.5', 'true']);
    expect(await ic.locator('.f').first().evaluate(e => getComputedStyle(e).fillOpacity)).toBe('0.6');
    await expect(page.locator('#rieSpese')).toContainText('☕');
    await page.evaluate(() => { D().risparmi = {}; changed(); vaiA('ris'); });
    await expect(page.locator('#risBody > details.fold > summary .st svg.icT')).toHaveCount(4);
    expect(errori).toEqual([]);
  });
});

test.describe('62 · §6 barra in basso a sinistra o a destra (per i mancini)', () => {
  test('di base a sinistra; «A destra» sposta la barra, il + resta sopra «Calendario», la nuvola va a sinistra; resta dopo la riapertura', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => { vaiA('pro'); render(); });
    const sx = page.locator('#barraPast [data-barra=sx]'), dx = page.locator('#barraPast [data-barra=dx]');
    await page.evaluate(() => { const d = document.getElementById('barraPast').closest('details'); if (d) d.open = true; });
    await expect(sx).toHaveAttribute('aria-checked', 'true');
    await expect(dx).toHaveAttribute('aria-checked', 'false');
    expect(await page.evaluate(() => document.documentElement.dataset.barra)).toBeUndefined();
    expect((await page.locator('nav.tabs').boundingBox()).x).toBe(14);
    await dx.click();
    await expect(dx).toHaveAttribute('aria-checked', 'true');
    expect(await page.evaluate(() => [document.documentElement.dataset.barra, impost().barra, localStorage.getItem('soldirini-barra')])).toEqual(['dx', 'dx', 'dx']);
    // 64: la nuvola si vede solo con qualcosa da sincronizzare
    await page.evaluate(() => { clearTimeout(syncTimer); DB.meta.seq++; vaiA('cal'); render(); scrollTo(0, 0); });
    await page.waitForTimeout(600);
    const n = await page.locator('nav.tabs').boundingBox(), cal = await page.locator('nav.tabs [data-tab=cal]').boundingBox(), fab = await page.locator('.fab').boundingBox(), sy = await page.locator('#sync').boundingBox();
    expect(Math.round(n.x + n.width)).toBe(376);
    expect(Math.abs((fab.x + fab.width / 2) - (cal.x + cal.width / 2))).toBeLessThan(1);
    expect(Math.round(sy.x)).toBe(32);
    // frecce tra le due scelte, come un gruppo
    await page.evaluate(() => { vaiA('pro'); render(); const d = document.getElementById('barraPast').closest('details'); if (d) d.open = true; });
    await dx.focus(); await page.keyboard.press('ArrowLeft');
    await expect(sx).toHaveAttribute('aria-checked', 'true');
    expect(await page.evaluate(() => [document.documentElement.dataset.barra, impost().barra, localStorage.getItem('soldirini-barra')])).toEqual([undefined, 'sx', null]);
    await dx.click();
    await page.reload();
    expect(await page.evaluate(() => document.documentElement.dataset.barra)).toBe('dx');
    expect(errori).toEqual([]);
  });
});

test.describe('62 · I1 e R7 Impostazioni della tela', () => {
  test('titolo da 34, righe con lo stato sotto il nome; una sezione si apre come pagina col tondo Indietro sopra «Impostazioni» (a destra con la barra a destra)', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => { const l = Stip15.nuovoLavoro('fisso'); l.nome = 'Ditta inventata'; l.dal = '2026-01-01'; D().lavori[l.id] = l; changed(); vaiA('pro'); render(); });
    const tit = page.locator('#v-pro h2.impTit');
    await expect(tit).toHaveText('Impostazioni'); expect(await tit.evaluate(e => getComputedStyle(e).fontSize)).toBe('34px');
    await expect(page.locator('#foldLav > summary .stato')).toHaveText('1 lavoro');
    expect(Math.round((await page.locator('#foldLav > summary').boundingBox()).height)).toBeGreaterThanOrEqual(64);
    await page.click('#foldLav > summary');
    await expect(page.locator('#foldLav')).toHaveClass(/pagina/); await expect(page.locator('#foldPiva')).toBeHidden();
    const t = page.getByRole('button', { name: 'Torna alle Impostazioni' }), imp = page.locator('nav.tabs [data-tab=pro]');
    await expect(t).toBeVisible();
    const [a, b] = [await t.boundingBox(), await imp.boundingBox()];
    expect(Math.abs((a.x + a.width / 2) - (b.x + b.width / 2))).toBeLessThan(2); expect(a.y + a.height).toBeLessThan(b.y);
    await t.click();
    await expect(page.locator('#foldLav')).not.toHaveAttribute('open', ''); await expect(page.locator('#foldPiva')).toBeVisible(); await expect(t).toBeHidden();
    // con la barra a destra il tondo segue la pillola
    await page.evaluate(() => { impost().barra = 'dx'; applyTema(); });
    await page.click('#foldLav > summary'); await page.waitForTimeout(600);
    const [c, d] = [await t.boundingBox(), await imp.boundingBox()];
    expect(Math.abs((c.x + c.width / 2) - (d.x + d.width / 2))).toBeLessThan(2);
    expect(errori).toEqual([]);
  });
});

test.describe('62 · Nuova attività della tela (scelte di 02)', () => {
  test('giorno nel titolo, accesa solo Spesa, il pulsante dice cosa salva; Uscita fissa è una riga; Turno con le pastiglie e le ore di lavoro', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => { const l = Stip15.nuovoLavoro('turni'); l.nome = 'Reparto inventato'; l.dal = '2026-01-01'; D().lavori[l.id] = l; changed(); openEv(['2026-12-21']); });
    await expect(page.locator('#evTitle')).toHaveText('Nuovo per lunedì 21 dicembre');
    await expect(page.locator('#evGiorno')).toBeVisible();
    expect(await page.locator('#evCosa .cosaq').evaluateAll(b => b.map(x => [x.dataset.cosa, x.getAttribute('aria-pressed')]))).toEqual([['secSpese', 'true'], ['secLav', 'false'], ['secExtra', 'false'], ['secProg', 'false']]);
    const salva = page.locator('#evSave');
    await expect(salva).toHaveText('Salva la spesa');
    await page.click('[data-cosa=secLav]'); await expect(salva).toHaveText('Salva tutto');
    await page.click('[data-cosa=secSpese]'); await expect(salva).toHaveText('Salva il turno');
    await page.click('[data-cosa=secLav]'); await expect(salva).toHaveText('Salva l’attività');
    await page.click('[data-cosa=secExtra]'); await expect(salva).toHaveText('Salva l’entrata'); await page.click('[data-cosa=secExtra]');
    await page.click('[data-cosa=secProg]'); await expect(salva).toHaveText('Salva il progetto'); await page.click('[data-cosa=secProg]');
    const fx = page.locator('#evCosa .cosar[data-cosa=secFix]');
    await fx.click(); await expect(fx).toHaveAttribute('aria-pressed', 'true'); await expect(salva).toHaveText('Salva l’uscita fissa'); await fx.click();
    // con un lavoro a turni c'è anche la riga «Turni da foto»
    await expect(page.locator('#evCosa .cosarighe #evFotoBtn')).toBeVisible();
    // Turno: «Che turno» a pastiglie, la scelta è scura; le ore di lavoro accanto alla pausa
    await page.click('[data-cosa=secLav]');
    await expect(page.locator('#evLavTipT')).toHaveText('Che turno');
    const m = page.locator('#evLav .tuchips [data-lt]', { hasText: 'Mattina' });
    await m.click(); await expect(page.locator('#evLav .tuchips .chip.on')).toHaveText(/Mattina/);
    expect(await page.locator('#evLav .tuchips .chip.on').evaluate(e => [getComputedStyle(e).borderRadius, Math.round(e.getBoundingClientRect().height)])).toEqual(['22px', 44]);
    await page.fill('#evLav [data-lk=da]', '06:00'); await page.fill('#evLav [data-lk=a]', '14:00'); await page.fill('#evLav [data-lk=pausa]', '30');
    await expect(page.locator('#evLavOre')).toHaveText('7 ore e 30 di lavoro');
    expect(errori).toEqual([]);
  });
});
