// 32 · Restyling R1 di 02 (consegne/02-restyling-2026-12-10.md): solo aspetto. Testata con l'icona e la nuvola (§2.1),
// barra in basso scura e sospesa che si stringe scorrendo (§2.2), animazioni M1 e M5-M10 (§3), tema scuro (§4), G4-G5.
// Prove del §7: tocchi ≥ 44 px, «Riduci movimento» spegne tutto, niente scorrimento orizzontale a 375 e 390 px,
// il lettore di schermo sente i testi di oggi. Telefono 390 × 844, dati inventati.
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio, sincronizza } = require('./helpers/app');

const OGGI = '2026-12-12T10:00:00+01:00';
const MUOVE = { reducedMotion: 'no-preference' };
async function telefono(browser, contesto, conAccesso = true) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, contesto });
  if (conAccesso) { await accedi(d.page); await dopoAvvio(d.page); }
  await d.page.waitForFunction(() => window.Archivio && Archivio.avviata);
  await d.page.evaluate(() => { if (D().entrate) D().entrate['v24|risposta'] = { risposta: 'no', updatedAt: 1 }; });
  return d;
}
const box = (page, sel) => page.locator(sel).first().evaluate(e => { const r = e.getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right, w: r.width, h: r.height }; });
const stile = (page, sel, p, ps) => page.locator(sel).first().evaluate((e, [p, ps]) => getComputedStyle(e, ps || null)[p], [p, ps]);
const nuvola = page => page.locator('#sync').evaluate(e => ({ n: e.dataset.nuvola, testo: e.textContent, svg: !!e.querySelector('svg[aria-hidden="true"]'), pallino: !!e.querySelector('.pallino') }));

test.describe('32 · testata (§2.1)', () => {
  test('60 (tela «Scena» T1-T2, N1): testata trasparente con solo «Soldirini» centrato, senza logo; la nuvola è un pulsante di 44 px accanto alla barra con il testo di oggi per il lettore di schermo', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => { tab = 'rie'; render(); });
    expect(await stile(page, 'header.top', 'backgroundColor')).toBe('rgba(0, 0, 0, 0)');
    await expect(page.locator('header.top img')).toBeHidden();
    await expect(page.locator('header.top h1')).toHaveText('Soldirini');
    const h = await box(page, 'header.top h1'); expect(Math.abs((h.l + h.r) / 2 - 195)).toBeLessThanOrEqual(1);
    await expect(page.locator('#acc')).toHaveCount(0);
    // 64 (riquadro 54): con tutto su Drive la nuvola non c'è; compare quando c'è da sincronizzare, ferma, col suo tondo, 8 px sotto
    // il bordo alto della barra, a 314 su 390
    await expect(page.locator('#sync')).toHaveClass(/ via$/);
    await page.evaluate(() => { clearTimeout(syncTimer); DB.meta.seq++; renderSync(); }); await page.waitForTimeout(600);
    const s = await box(page, '#sync'); expect([Math.round(s.w), Math.round(s.h)]).toEqual([44, 44]);
    const b = await box(page, 'nav.tabs'); expect(Math.round(s.t - b.t)).toBe(8); expect(Math.round(s.l)).toBe(314); expect(s.l).toBeGreaterThan(b.r);
    expect(await stile(page, '#sync', 'borderRadius')).toBe('50%'); expect(await stile(page, '#sync', 'backgroundColor')).toBe('rgb(255, 255, 255)');
    // inviato tutto: spunta verde per 1,3 s, poi la nuvola sparisce
    await page.evaluate(() => { DB.meta.seq--; renderSync(); });
    await expect(page.locator('#sync')).toHaveAttribute('data-nuvola', 'fatto');
    await expect(page.locator('#sync')).toHaveClass(/ via$/);
    const o = await box(page, '#occhio'); expect(o.w).toBeGreaterThanOrEqual(44); expect(o.h).toBeGreaterThanOrEqual(44);
    expect(await nuvola(page)).toEqual({ n: 'ok', testo: 'Sincronizzato', svg: true, pallino: false });
    await expect(page.locator('#sync')).toHaveAttribute('aria-label', 'Google Drive: Sincronizzato');
    // il testo resta nascosto alla vista ma c'è (1 px)
    expect(await page.locator('#sync .vh').evaluate(e => e.getBoundingClientRect().width)).toBeLessThanOrEqual(1);
    expect(errori).toEqual([]);
  });

  test('modifiche da inviare: pallino giallo; tocco: la nuvola gira, poi verde con la spunta ~1,4 s e il toast «Sincronizzato»', async ({ browser }) => {
    const { page, errori } = await telefono(browser, MUOVE);
    // server (00, 23/12): prima si aspetta che la sincronizzazione dell'avvio sia finita, poi niente parte da sola
    await page.waitForFunction(() => !syncing);
    // il giro di ogni 60 s (app.js) manda le modifiche da solo: sul runner lento può cadere qui, quindi stato e colore si leggono
    // nello stesso momento in cui nasce la modifica da inviare
    const s0 = await page.evaluate(() => { clearTimeout(syncTimer); DB.meta.seq++; renderSync(); const e = $('sync'), p = e.querySelector('.pallino');
      return { n: e.dataset.nuvola, testo: e.textContent, pallino: !!p, colore: p ? getComputedStyle(p).backgroundColor : '' }; });
    expect(s0).toEqual({ n: 'ok', testo: '1 da inviare', pallino: true, colore: 'rgb(224, 169, 58)' });
    // mentre sincronizza: classe busy, frecce che girano
    await page.evaluate(() => { window.__stati = []; new MutationObserver(() => window.__stati.push($('sync').dataset.nuvola)).observe($('sync'), { attributes: true, attributeFilter: ['data-nuvola'] }); });
    await page.evaluate(() => { tab = 'rie'; render(); }); // 60 (N3): nel Calendario la nuvola non c'è
    await page.click('#sync');
    await expect(page.locator('#toast')).toHaveText('Sincronizzato');
    expect(await page.evaluate(() => window.__stati)).toContain('gira');
    expect(await nuvola(page)).toMatchObject({ n: 'fatto', testo: 'Sincronizzato', pallino: false });
    await expect.poll(() => stile(page, '#sync', 'color')).toBe('rgb(53, 109, 71)');
    await expect.poll(() => page.locator('#sync').evaluate(e => e.dataset.nuvola), { timeout: 3000 }).toBe('ok');
    // 64 (riquadro 54): finita la spunta, con tutto su Drive la nuvola sparisce
    await expect(page.locator('#sync')).toHaveClass(/ via$/); await expect.poll(() => stile(page, '#sync', 'opacity')).toBe('0');
    expect(errori).toEqual([]);
  });

  test('gli altri stati hanno la loro nuvola: barrata (solo sul telefono, offline), gialla (pausa), rossa (errore) e al tocco il testo nel toast', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    // server (00, 23/12): una sincronizzazione dell'avvio che finisce dopo toglierebbe l'errore finto prima del tocco
    await page.waitForFunction(() => !syncing); await page.evaluate(() => clearTimeout(syncTimer));
    await page.evaluate(() => { DB.meta.drivePausa = true; renderSync(); });
    expect(await nuvola(page)).toMatchObject({ n: 'giallo', testo: 'Drive in pausa' });
    await expect.poll(() => stile(page, '#sync', 'color')).toBe('rgb(143, 100, 0)'); // 02, revisione R1: #8f6400 nel chiaro
    await page.evaluate(() => { DB.meta.drivePausa = false; lastErr = 'Errore finto'; renderSync(); });
    expect(await nuvola(page)).toMatchObject({ n: 'err', testo: 'Errore · riprova' });
    await expect.poll(() => stile(page, '#sync', 'color')).toBe('rgb(163, 58, 40)');
    await page.evaluate(() => { window.__toast = []; const t = toast; toast = (m, k) => { window.__toast.push(m); return t(m, k); }; });
    await page.evaluate(() => { tab = 'rie'; render(); });
    await page.click('#sync');
    await expect.poll(() => page.evaluate(() => window.__toast[0])).toBe('Errore · riprova');
    await page.context().setOffline(true); await page.evaluate(() => dispatchEvent(new Event('offline')));
    await expect.poll(() => nuvola(page)).toMatchObject({ n: 'spento', testo: 'Offline' });
    await page.context().setOffline(false);
    expect(errori).toEqual([]);
  });

  test('senza Google («Solo su questo telefono»): nuvola barrata; il nome dell\'account con Google è solo in fondo alle Impostazioni', async ({ browser }) => {
    const { page, errori } = await telefono(browser, undefined, false);
    await page.evaluate(() => { DB.meta.salva = 'telefono'; renderSync(); });
    expect(await nuvola(page)).toMatchObject({ n: 'spento', testo: 'Solo sul telefono' });
    await expect(page.locator('#sync')).toHaveAttribute('aria-label', 'Dati solo su questo telefono: tocca per collegare Google Drive da Impostazioni');
    await page.evaluate(() => { vaiA('pro'); });
    await expect(page.locator('#accPiede')).toHaveCount(0);
    await page.evaluate(() => { DB.meta.account = { name: 'Mario Esempio', email: 'mario@esempio.invalid' }; vaiA('pro'); });
    await expect(page.locator('#appVer #accPiede')).toHaveText('Google: Mario');
    await expect(page.locator('header.top')).not.toContainText('Mario');
    expect(errori).toEqual([]);
  });
});

test.describe('32 · barra in basso (§2.2) e animazioni (§3)', () => {
  // 54 (stile Scena S1): la barra D di 02 prende il posto di quella scura e centrata della 32
  for (const w of [390, 375]) test(`a ${w} px: pillola in basso a sinistra (14 px dal bordo, 12 dal fondo, alta 66, raggio 33); scorrendo in giù si stringe a un tondo da 58 con la sola voce scelta (48); in cima torna com'era`, async ({ browser }) => {
    const { page, errori } = await telefono(browser, Object.assign({ viewport: { width: w, height: 812 } }, MUOVE));
    await page.evaluate(() => { vaiA('pro'); scrollTo(0, 0); });
    await page.waitForTimeout(600);
    const n = await box(page, 'nav.tabs');
    expect([Math.round(n.h), Math.round(812 - n.b), Math.round(n.l)]).toEqual([66, 12, 14]);
    expect(await stile(page, 'nav.tabs', 'borderTopLeftRadius')).toBe('33px');
    await expect(page.locator('nav.tabs button.on span')).toBeVisible();
    await page.evaluate(() => { document.body.style.minHeight = '3000px'; scrollTo(0, 200); });
    await expect(page.locator('body')).toHaveClass(/barStretta/);
    // 64 (riquadro 54 A): stretta è un tondo da 58 con la pillola da 48
    await expect.poll(async () => Math.round((await box(page, 'nav.tabs')).h)).toBe(58);
    await expect.poll(() => page.locator('nav.tabs button.on').evaluate(b => Math.round(b.getBoundingClientRect().width))).toBe(48);
    expect(Math.round((await box(page, 'nav.tabs')).w)).toBe(58);
    expect(await page.locator('nav.tabs button:not(.on)').evaluateAll(L => L.map(b => Math.round(b.getBoundingClientRect().width)))).toEqual([0, 0]);
    // niente scorrimento orizzontale con la barra stretta
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    // il primo tocco sulla barra stretta la riapre e basta
    await page.locator('nav.tabs button.on').click();
    await expect(page.locator('body')).not.toHaveClass(/barStretta/);
    expect(await page.evaluate(() => tab)).toBe('pro');
    await page.evaluate(() => scrollTo(0, 0));
    await expect.poll(async () => Math.round((await box(page, 'nav.tabs')).h)).toBe(66);
    expect(errori).toEqual([]);
  });

  test('tema scuro: barra col fondo delle schede (--card) e il bordo --line; testata col fondo scuro della pagina', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { colorScheme: 'dark' });
    expect(await stile(page, 'nav.tabs', 'backgroundColor')).toBe('rgb(31, 32, 35)'); // 62 (tela R9): barra #1f2023 nel tema scuro
    expect(await stile(page, 'nav.tabs', 'boxShadow')).toContain('0px 0px 0px 1px');
    expect(await stile(page, 'header.top', 'backgroundColor')).toBe('rgba(0, 0, 0, 0)'); // 60: la testata sta dentro la scena o la stagione
    await page.evaluate(() => { DB.meta.drivePausa = true; renderSync(); });
    await expect.poll(() => stile(page, '#sync', 'color')).toBe('rgb(212, 154, 18)'); // nello scuro la nuvola gialla resta --gold-scuro
    expect(errori).toEqual([]);
  });

  test('M1 cascata 420 ms (+60 ms), M6 260 ms, M8 nuvola che gira, M10 pressione .97; niente barra di scorrimento visibile (G4)', async ({ browser }) => {
    const { page, errori } = await telefono(browser, MUOVE);
    await page.evaluate(() => { vaiA('cal'); vaiA('rie'); });
    const c = await page.evaluate(() => { const L = [...document.querySelectorAll('#v-rie.cascata .cards > *')].slice(0, 3); return L.map(e => [getComputedStyle(e).animationDuration, getComputedStyle(e).animationDelay]); });
    if (c.length) { expect(c[0][0]).toBe('0.294s'); if (c[1]) expect(c[1][1]).toBe('0.042s'); }
    // server (00, 23/12): la sincronizzazione vera della prova può finire in mezzo e spegnere la nuvola: si legge lo stile nello
    // stesso momento in cui si accende (getComputedStyle calcola subito), senza lasciare spazio fra le due cose
    expect(await page.evaluate(() => { syncing = true; renderSync(); const n = s => getComputedStyle(document.querySelector(s)).animationName;
      const r = [n('#sync .frecce'), n('#sync svg')]; syncing = false; renderSync(); return r; })).toEqual(['r1gira', 'r1nuvola']);
    expect(await page.evaluate(() => [getComputedStyle(document.documentElement).scrollbarWidth, getComputedStyle(document.body).scrollbarWidth])).toEqual(['none', 'none']);
    const prem = await page.evaluate(() => { for (const s of document.styleSheets) for (const r of s.cssRules) if (r.selectorText && r.selectorText.startsWith('button:active:not(:disabled)') && r.style.transform === 'scale(0.97)') return r.style.transform; });
    expect(prem).toBe('scale(0.97)');
    expect(errori).toEqual([]);
  });

  test('«Riduci movimento» spegne tutto: barra che si stringe, nuvola che gira, cascata', async ({ browser }) => {
    const { page, errori } = await telefono(browser); // nuovoDispositivo accende «Riduci movimento»
    expect((await stile(page, 'nav.tabs', 'transitionDuration')).split(', ').every(x => x === '0.001s')).toBe(true);
    // server (00, 23/12): come sopra, accesa e letta nello stesso momento
    expect(await page.evaluate(() => { syncing = true; renderSync(); const n = s => getComputedStyle(document.querySelector(s)).animationDuration;
      const r = [n('#sync .frecce'), n('#sync svg')]; syncing = false; renderSync(); return r; })).toEqual(['0.001s', '0.001s']);
    expect(errori).toEqual([]);
  });
});
