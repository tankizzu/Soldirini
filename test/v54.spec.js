// 54: stile «Scena» S1 di 02 (caratteri, barra in basso D, pulsantoni C, Impostazioni a elenco, fogli dal basso, pulsanti col
// verbo) e diagnosi di «Spese dalla banca» tolta. Qui il velo dei fogli resta vero (window.__veloVero): un tocco fuori chiude.
// Solo dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');

async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: '2026-12-18T10:00:00+01:00', telefono: true, contesto: { viewport: { width: 360, height: 740 } } });
  await accedi(d.page); await d.page.waitForFunction(() => window.Scena && Archivio.avviata); await dopoAvvio(d.page);
  // il velo vero: tolgo lo stile che le prove vecchie usano per farlo passare (helpers/prova.js), anche dopo un ricaricamento
  const vero = () => { window.__veloVero = true; for (const s of document.querySelectorAll('style')) if (s.textContent.includes('summary::before{pointer-events:none}')) s.remove(); };
  await d.ctx.addInitScript(vero); await d.page.evaluate(vero);
  return d;
}
const larghezza = (page, sel) => page.locator(sel).evaluate(e => Math.round(e.getBoundingClientRect().width));

test.describe('54 · stile Scena S1', () => {
  test('barra in basso D: pillola fissa, voce scelta larga con l’etichetta; scorrendo si stringe e resta solo l’icona scelta', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const nav = page.locator('nav.tabs');
    expect(await nav.evaluate(n => getComputedStyle(n).position)).toBe('fixed');
    expect(await nav.evaluate(n => Math.round(n.getBoundingClientRect().height))).toBe(66);
    expect(await larghezza(page, 'nav.tabs button.on')).toBe(148);
    for (const w of await page.locator('nav.tabs button:not(.on)').evaluateAll(L => L.map(b => Math.round(b.getBoundingClientRect().width)))) expect(w).toBe(50);
    await page.click('nav [data-tab=rie]');
    await expect(page.locator('nav [data-tab=rie]')).toHaveClass(/on/);
    await page.evaluate(() => { document.body.style.minHeight = '3000px'; scrollTo(0, 400); });
    await expect(page.locator('body')).toHaveClass(/barStretta/);
    // 64 (riquadro 54 A): un tondo da 58 con la pillola da 48
    await expect.poll(() => nav.evaluate(n => Math.round(n.getBoundingClientRect().height))).toBe(58);
    await expect.poll(() => larghezza(page, 'nav.tabs button.on')).toBe(48);
    await page.evaluate(() => scrollTo(0, 0));
    await expect(page.locator('body')).not.toHaveClass(/barStretta/);
    expect(errori).toEqual([]);
  });

  test('Impostazioni a elenco: gruppi, righe con icona, nome, spiegazione e freccia; ogni sezione si apre come foglio, una alla volta', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.click('nav [data-tab=pro]');
    await expect(page.locator('#v-pro h3.sezt')).toHaveText(['Lavoro e soldi', 'Il tuo account', 'App']);
    const righe = page.locator('#v-pro .stack > details.fold > summary');
    expect(await righe.count()).toBeGreaterThanOrEqual(8);
    for (const r of await righe.all()) {
      await expect(r.locator('.ic svg')).toHaveCount(1);
      await expect(r.locator('.nome')).not.toHaveText('');
      await expect(r.locator('.spieg')).not.toHaveText('');
      await expect(r.locator('.freccia')).toHaveCount(1);
      expect(await r.evaluate(s => Math.round(s.getBoundingClientRect().height))).toBeGreaterThanOrEqual(64); // 62 (tela I1): righe da 64
    }
    // la sezione Aspetto: foglio fisso dal basso, titolo senza emoji, la × lo chiude
    const asp = page.locator('#v-pro details.fold', { has: page.locator('summary .nome', { hasText: /^Aspetto$/ }) });
    await asp.locator('summary').click();
    await expect(asp).toHaveAttribute('open', '');
    expect(await asp.locator('.fbody').evaluate(b => getComputedStyle(b).position)).toBe('fixed');
    await expect(asp.locator('.fpTesta h2')).toHaveText('Aspetto');
    await expect(asp.locator('.fbody')).toHaveAttribute('role', 'dialog');
    await asp.locator('.fpTesta .x').click();
    await expect(asp).not.toHaveAttribute('open', '');
    // 62 (tela I1/R7): Lavoro è una pagina, non un foglio: si chiude col tondo Indietro sopra «Impostazioni»
    await page.click('#foldLav > summary');
    await expect(page.locator('#foldLav')).toHaveAttribute('open', '');
    await page.click('#tondoImp');
    await expect(page.locator('#foldLav')).not.toHaveAttribute('open', '');
    expect(errori).toEqual([]);
  });

  test('fogli: Indietro chiude il foglio e resta sulla pagina; chiudere un foglio in una pagina interna non riporta al Riepilogo', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    // la finestra di una nuova attività è un foglio: ha la maniglia, Indietro la chiude e la pagina resta il Calendario
    await page.click('#fab');
    await expect(page.locator('#evModal')).toBeVisible();
    await expect(page.locator('#evModal .maniglia')).toHaveCount(1);
    await page.goBack();
    await expect(page.locator('#evModal')).toBeHidden();
    await expect(page.locator('#v-cal')).toBeVisible();
    // pagina Risparmi: un movimento salvato chiude il foglio e si resta su Risparmi (prima della correzione si tornava al Riepilogo)
    await page.evaluate(() => vaiA('ris'));
    await page.locator('#risBody summary', { hasText: 'Metti da parte o preleva' }).click();
    await page.click('#rsMv');
    await expect(page.locator('#mvModal')).toBeVisible();
    await page.locator('#mvImp').fill('10'); await page.locator('#mvData').fill('2026-12-02');
    await page.click('#mvSave');
    await expect(page.locator('#mvModal')).toBeHidden();
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => tab)).toBe('ris');
    await expect(page.locator('#rsPrel')).toBeVisible();
    // Indietro adesso esce da Risparmi, come prima
    await page.goBack();
    await expect.poll(() => page.evaluate(() => tab)).toBe('rie');
    expect(errori).toEqual([]);
  });

  test('una finestra aperta da un foglio delle Impostazioni sta sopra il foglio e si tocca', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.click('nav [data-tab=pro]');
    const dati = page.locator('#v-pro details.fold:has(#cpBox)');
    await dati.locator('> summary').click();
    await expect(dati).toHaveAttribute('open', '');
    await page.locator('#datCopia > summary').click();
    await page.locator('#cpBox [data-cp=salva]').click();
    await expect(page.locator('#cpModal')).toBeVisible();
    // la finestra sale dal basso (.48s): si guarda quando è ferma, e il pulsante deve essere sopra il foglio
    await expect.poll(() => page.locator('#cpBody [data-cp=continua]').evaluate(b => { const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); })).toBe(true);
    await page.click('#cpX');
    await expect(page.locator('#cpModal')).toBeHidden();
    await expect(dati).toHaveAttribute('open', '');
    expect(errori).toEqual([]);
  });

  test('pulsanti col verbo e diagnosi di «Spese dalla banca» tolta', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const testi = await page.evaluate(() => Object.fromEntries(['evSave', 'tuSave', 'penSave', 'fpSave', 'fxSave', 'obSave', 'enSave', 'famSave', 'spmOk', 'xeOk', 'cuSave'].map(id => [id, document.getElementById(id)?.textContent.trim()])));
    expect(testi).toEqual({ evSave: 'Salva l’attività', tuSave: 'Salva il turno', penSave: 'Salva la pensione', fpSave: 'Salva il fondo pensione', fxSave: 'Salva l’uscita fissa', obSave: 'Salva l’obiettivo', enSave: 'Salva l’entrata', famSave: 'Salva il familiare', spmOk: 'Salva la spesa', xeOk: 'Salva l’entrata', cuSave: 'Salva la CU' });
    await expect(page.locator('#lbDiag')).toHaveCount(0);
    expect(await page.evaluate(() => typeof (window.Androide || {})._nota)).toBe('undefined');
    expect(+(await page.evaluate(() => APP_VERSIONE))).toBeGreaterThanOrEqual(54);
    // revisione S1 di 02, punto 4: «Chiudi» dove il lavoro è già salvato
    expect(await page.locator('#bcFatto').textContent()).toBe('Chiudi');
    expect(errori).toEqual([]);
  });

  test('revisione S1 di 02: foglio Aspetto con pastiglie, leva e «Scegli un mese»; la cifra lunga scende a 18 px (16 se non ci sta) e la scritta non arriva all’icona', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.click('nav [data-tab=pro]');
    const asp = page.locator('#v-pro details.fold:has(#temaPast)');
    await asp.locator('> summary').click(); await expect(asp).toHaveAttribute('open', '');
    // tema: tre pastiglie, una scelta; il menu di sempre resta nascosto e tiene il valore
    const P = asp.locator('#temaPast > button');
    await expect(P).toHaveText(['Come il telefono', 'Chiaro', 'Scuro']);
    await expect(asp.locator('#tema')).toBeHidden();
    await expect(P.nth(0)).toHaveAttribute('aria-checked', 'true');
    await P.nth(2).click();
    await expect(P.nth(2)).toHaveAttribute('aria-checked', 'true'); await expect(P.nth(0)).toHaveAttribute('aria-checked', 'false');
    expect(await page.evaluate(() => [impost().tema, document.documentElement.dataset.theme || ''])).toEqual(['dark', expect.any(String)]);
    await expect(asp.locator('summary .spieg')).toHaveText('Tema scuro · barra a sinistra'); await expect(asp.locator('summary .sum')).toHaveText(''); // 62 (tela Foglio Aspetto): tema e lato della barra sotto il nome
    await P.nth(0).click(); expect(await page.evaluate(() => impost().tema)).toBe('auto');
    // feste: una leva da 52×32 (stessa casella di sempre)
    const leva = asp.locator('#festeCal');
    expect(await leva.evaluate(e => [e.getAttribute('role'), Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().height)])).toEqual(['switch', 52, 32]);
    await leva.click(); expect(await page.evaluate(() => impost().festeCal)).toBe(false);
    await leva.click(); expect(await page.evaluate(() => impost().festeCal)).toBe(true);
    // inizio dei conti: «Dal primo mese con dati» e «Scegli un mese»; scelto, il mese e «Togli»
    await expect(asp.locator('#contiDaPrimo')).toHaveText('Dal primo mese con dati'); await expect(asp.locator('#contiDa')).toBeHidden();
    await asp.locator('#contiDaScegli').click();
    expect(await page.evaluate(() => impost().contiDa)).toBe('2026-12');
    await expect(asp.locator('#contiDa')).toBeVisible(); await expect(asp.locator('#contiDaPrimo')).toBeHidden();
    await asp.locator('#contiDaScegli').click();
    expect(await page.evaluate(() => impost().contiDa)).toBeUndefined();
    await expect(asp.locator('#contiDaPrimo')).toBeVisible(); await expect(asp.locator('#contiDaScegli')).toHaveText('Scegli un mese');
    // pulsantoni: cifra oltre 8 caratteri a 18 px, mai a capo; nome e cifra al massimo fino a 100% − 44 px
    await page.keyboard.press('Escape');
    await page.evaluate(() => { const p = nuovoProgetto({ id: 'pq', nome: 'Committente Esempio' }); p.ore.attivo = true; p.ore.categoria = 'occasionale'; p.ore.ritenuta = 20; D().progetti = { pq: p };
      D().eventi = { e1: { id: 'e1', pid: 'pq', data: '2026-12-02', tipo: 'lavoro', titolo: 'Consulenza', ore: true, fasce: [], rimborso: false, spese: [], fisso: 7000, creato: 1, updatedAt: 1 } };
      D().pagamenti = { 'pq|2026-12|o': { pagato: true, data: '2026-12-02', importo: 5600, updatedAt: 1 } }; changed(); vaiA('rie'); });
    const rit = page.locator('#rieQuad [data-vai="drit"]');
    await expect(rit.locator('> b')).toHaveText('1.400,00 €');
    await expect.poll(() => rit.locator('> b').evaluate(b => getComputedStyle(b).fontSize)).toBe('16px');
    const m = await rit.evaluate(c => { const b = c.querySelector(':scope>b'), n = c.querySelector(':scope>small'), cs = getComputedStyle(c), lim = c.getBoundingClientRect().right - parseFloat(cs.paddingRight) - 44;
      return [b.className, getComputedStyle(b).fontSize, getComputedStyle(b).whiteSpace, Math.round(b.getBoundingClientRect().right) <= Math.round(lim) && b.scrollWidth <= b.clientWidth, Math.round(n.getBoundingClientRect().right) <= Math.round(lim), getComputedStyle(n).webkitLineClamp]; });
    expect(m).toEqual(['lunga lunghissima', '16px', 'nowrap', true, true, '2']); // giro 2 di 02: a 18 px «1.400,00 €» non ci sta a 360 px, scende a 16
    expect(errori).toEqual([]);
  });
});
