// 78.1 · la barra stretta resta un tondo anche col tema scelto a mano (Impostazioni › Tema: data-theme su <html>).
// Screenshot di Ste del 24/12 (telefono Android, tema scuro scelto a mano): la pillola restava larga 148 px e la barra alta 66,
// perché le regole «:root[data-theme] nav.tabs…» pesavano più di quelle di body.barStretta. Dati inventati.
const { test, expect } = require('./helpers/prova');
const { nuovoDispositivo } = require('./helpers/app');
const misure = () => { const n = document.querySelector('nav.tabs'), b = n.querySelector('button.on'), r = n.getBoundingClientRect(), s = getComputedStyle(b);
  return { nav: [Math.round(r.width), Math.round(r.height)], on: [Math.round(b.getBoundingClientRect().width), s.paddingLeft], altri: [...n.querySelectorAll('button:not(.on)')].map(x => Math.round(x.getBoundingClientRect().width)) }; };
for (const cs of ['dark', 'light']) test(`barra stretta uguale con il tema del telefono e con il tema scelto a mano (${cs})`, async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { contesto: { colorScheme: cs, viewport: { width: 412, height: 915 } } });
  await page.evaluate(() => { vaiA('rie'); document.body.classList.add('barStretta'); }); await page.waitForTimeout(700);
  const sistema = await page.evaluate(misure);
  expect(sistema.nav).toEqual([58, 58]); expect(sistema.on[0]).toBe(48);
  for (const t of ['dark', 'light']) {
    await page.evaluate(t => { document.documentElement.dataset.theme = t; }, t); await page.waitForTimeout(700);
    expect(await page.evaluate(misure)).toEqual(sistema);
  }
  // tornando su la barra si riapre larga come prima
  await page.evaluate(() => document.body.classList.remove('barStretta')); await page.waitForTimeout(700);
  expect(await page.evaluate(() => Math.round(document.querySelector('nav.tabs button.on').getBoundingClientRect().width))).toBe(148);
  expect(errori).toEqual([]);
});

// 78.1 (02, scelta B): la linea sopra «Entrate e uscite» sta dentro i margini di 16 px, come le altre linee della pagina
test('la linea sopra «Entrate e uscite» parte e finisce come le altre', async ({ browser }) => {
  const { DriveFinto } = require('./helpers/app');
  for (const w of [320, 390]) {
    const { page, errori } = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: '2026-12-15T10:00:00', contesto: { viewport: { width: w, height: 800 } } });
    await page.waitForFunction(() => window.Stip15 && window.Archivio && Archivio.avviata);
    await page.evaluate(() => { const l = Stip15.nuovoLavoro('fisso'); l.id = 'lx'; l.nome = 'Ditta Esempio'; l.dal = '2026-01-01'; l.paga = { tipo: 'mensile', importo: '1800', divisore: 168 };
      D().lavori = { lx: l }; D().spesePers = { s1: { id: 's1', data: '2026-12-08', cat: 'spesa', importo: 20, nota: 'Super Finto', created: 1, updatedAt: 1 } };
      changed(); cur = '2026-12'; rieMode = 'mese'; vaiA('rie'); });
    await expect(page.locator('#srEU')).toBeVisible();
    const r = await page.evaluate(() => { const q = e => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right)]; }; return [q(document.getElementById('srEU')), [16, innerWidth - 16]]; });
    expect(r[0]).toEqual(r[1]);
    expect(errori).toEqual([]); await page.context().close();
  }
});

// 78.2 (richiesta di Ste del 24/12): trascinando in giù in cima alla pagina Chrome per Android non ricarica più Soldirini
test('niente «tira giù per aggiornare»: overscroll-behavior-y contain su html e body', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { contesto: { viewport: { width: 390, height: 800 } } });
  expect(await page.evaluate(() => [getComputedStyle(document.documentElement).overscrollBehaviorY, getComputedStyle(document.body).overscrollBehaviorY])).toEqual(['contain', 'contain']);
  expect(errori).toEqual([]);
});

// 78.3 · col tema scelto a mano la pillola e il + avevano il loro fondo anche durante la goccia (che li disegna nel canvas):
// restavano fermi sopra l'animazione. Ora sono uguali al tema del telefono.
for (const cs of ['light', 'dark']) test(`goccia: pillola e + uguali col tema scelto a mano e col tema del telefono (${cs})`, async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { contesto: { colorScheme: cs, viewport: { width: 390, height: 800 } } });
  await page.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' });
  await page.evaluate(() => { vaiA('cal'); document.body.classList.add('goccia'); });
  const f = () => page.evaluate(() => { document.body.classList.add('goccia'); return ['nav.tabs button.on', '#fab'].map(q => { const s = getComputedStyle(document.querySelector(q)); return [s.backgroundColor, s.backgroundImage, s.boxShadow]; }); });
  const sistema = await f();
  expect(sistema[0][0]).toBe('rgba(0, 0, 0, 0)');
  await page.evaluate(t => { document.documentElement.dataset.theme = t; }, cs);
  expect(await f()).toEqual(sistema);
  expect(errori).toEqual([]);
});

// 78.3 (nota di 02 del 24/12): in «Entrate e uscite» con «Entrati 0,00 €» non resta la barretta chiara
test('«Entrate e uscite»: con 0 € la barra non si vede, con una cifra sì', async ({ browser }) => {
  const { DriveFinto } = require('./helpers/app');
  const { page, errori } = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: '2026-12-15T10:00:00', contesto: { viewport: { width: 390, height: 800 } } });
  await page.waitForFunction(() => window.Stip15 && window.Archivio && Archivio.avviata);
  await page.evaluate(() => { D().spesePers = { s1: { id: 's1', data: '2026-12-08', cat: 'spesa', importo: 20, nota: 'Super Finto', created: 1, updatedAt: 1 } }; changed(); cur = '2026-12'; rieMode = 'mese'; vaiA('rie'); });
  await expect(page.locator('#srBarreEU .barra')).toHaveCount(2);
  expect(await page.evaluate(() => [...document.querySelectorAll('#srBarreEU .barra')].map(b => [b.textContent.replace(/\s/g, ' '), getComputedStyle(b.querySelector('.pista i')).visibility]))).toEqual([['Entrati0,00 €', 'hidden'], ['Usciti20,00 €', 'visible']]);
  expect(errori).toEqual([]);
});
