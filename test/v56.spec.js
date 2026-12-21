// 56: stile «Scena» S3 di 02 (Calendario con la fascia della stagione, sezioni senza riquadri sotto la scena, stati vuoti con
// la frase e il pulsante, colori nuovi in «Nuova attività»). Solo dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo } = require('./helpers/app');

const OGGI = '2026-12-18T10:00:00+01:00';
async function telefono(browser, contesto = {}) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, contesto: { viewport: { width: 360, height: 740 }, ...contesto } });
  await d.page.waitForFunction(() => window.Entrate && window.Archivio && Archivio.avviata && window.ScenaArg && window.ScenaRie);
  await d.page.evaluate(() => { const p = nuovoProgetto(); p.id = 'pq'; p.nome = 'Squadra Esempio'; p.ore.attivo = true; D().progetti = { pq: p };
    D().entrate = { 'v24|risposta': { risposta: 'no', updatedAt: 1 } }; changed(); cur = '2026-12'; vaiA('cal'); scrollTo(0, 0); });
  return d;
}
const fascia0 = page => page.evaluate(() => { const f = document.getElementById('calStag'), cs = getComputedStyle(f), r = f.getBoundingClientRect();
  return { fondo: cs.backgroundColor, img: cs.backgroundImage, nome: document.getElementById('stNome').textContent, titolo: getComputedStyle(document.getElementById('mese')).color,
    casella: getComputedStyle(document.querySelector('#grid .day:not(.empty)')).backgroundColor, sx: r.left, larga: r.width, vw: document.documentElement.clientWidth,
    sotto: document.getElementById('grid').getBoundingClientRect().bottom <= r.bottom }; });
// il fondo cambia con una transizione di 0,5 s: si legge quando è finita
const fascia = async page => { await page.waitForFunction(() => !document.getElementById('calStag').getAnimations().length); return fascia0(page); };

test.describe('56 · stile Scena S3', () => {
  for (const tema of ['light', 'dark']) test(`Calendario (${tema}): fascia della stagione da bordo a bordo, testo scuro, caselle bianche al 55 %`, async ({ browser }) => {
    const { page, errori } = await telefono(browser, { colorScheme: tema });
    // 62 (tela R9): nel tema scuro ogni colore della stagione è × 0,8
    const K = c => tema === 'dark' ? 'rgb(' + c.map(v => Math.round(v * 0.8)).join(', ') + ')' : 'rgb(' + c.join(', ') + ')';
    let f = await fascia(page);
    expect(f).toMatchObject({ fondo: K([207, 224, 238]), img: 'none', nome: 'Inverno', titolo: 'rgb(27, 28, 30)', casella: 'rgba(255, 255, 255, 0.55)', sx: 0, sotto: true });
    expect(f.larga).toBe(f.vw);
    await page.evaluate(() => { cur = '2026-08'; render(); });
    f = await fascia(page); expect(f).toMatchObject({ fondo: K([246, 215, 122]), nome: 'Estate' });
    await page.evaluate(() => { cur = '2026-10'; render(); });
    f = await fascia(page); expect(f).toMatchObject({ fondo: K([230, 211, 187]), nome: 'Autunno' });
    // marzo e giugno: mesi di passaggio, sfumatura a 160° con il primo colore pieno fino al 30 %
    await page.evaluate(() => { cur = '2026-03'; render(); });
    f = await fascia(page); expect(f.nome).toBe('Inverno → Primavera'); expect(f.img).toBe(`linear-gradient(160deg, ${K([207, 224, 238])} 0%, ${K([207, 224, 238])} 30%, ${K([205, 231, 192])} 100%)`);
    // con le frecce del mese cambia anche la fascia
    await page.click('#next'); f = await fascia(page); expect(f).toMatchObject({ fondo: K([205, 231, 192]), img: 'none', nome: 'Primavera' });
    expect(errori).toEqual([]);
  });

  test('i messaggi del Calendario stanno sotto la fascia', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const dentro = await page.evaluate(() => ['sbBox', 'occAvv', 'confBanner', 'paCons'].filter(id => document.getElementById('calStag').contains(document.getElementById(id))));
    expect(dentro).toEqual([]);
    expect(await page.evaluate(() => document.getElementById('calStag').nextElementSibling.id)).toBe('sbBox');
    expect(errori).toEqual([]);
  });

  test('sotto la scena le sezioni non hanno riquadro: niente fondo né angoli, una riga di 1 px sopra', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => vaiA('tas'));
    const s = await page.evaluate(() => [...document.querySelectorAll('#v-tas .cards>.card')].filter(e => e.checkVisibility()).map(e => { const cs = getComputedStyle(e);
      return [cs.backgroundColor, cs.borderTopWidth, cs.borderLeftWidth, cs.borderTopLeftRadius, cs.boxShadow].join(' '); }));
    expect(s.length).toBeGreaterThan(2);
    for (const x of s) expect(x).toBe('rgba(0, 0, 0, 0) 1px 0px 0px none');
    expect(await page.evaluate(() => Math.round(document.querySelector('#v-tas .cards>.card.fold>summary').getBoundingClientRect().height))).toBeGreaterThanOrEqual(72);
    expect(errori).toEqual([]);
  });

  test('stati vuoti: la frase come quelle della scena, in grassetto, in un riquadro tenue, e il pulsante che dice cosa fare', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => vaiA('dsp'));
    await expect(page.locator('#rieSpeseVuoto')).toHaveText('A dicembre non ci sono ancora spese giornaliere. Aggiungile qui sotto o importa i movimenti della banca.');
    await expect(page.locator('#rieSpeseVuoto b')).toHaveText('A dicembre non ci sono ancora spese giornaliere.');
    await expect(page.locator('#rieFixVuoto b')).toHaveText('A dicembre non ci sono ancora uscite fisse.');
    await expect(page.locator('#rieSpeseAddBtn')).toBeVisible();
    const st = await page.evaluate(() => { const cs = getComputedStyle(document.getElementById('rieFixVuoto')); return [cs.borderTopLeftRadius, cs.backgroundColor !== 'rgba(0, 0, 0, 0)']; });
    expect(st).toEqual(['20px', true]);
    await page.evaluate(() => vaiA('dlav'));
    await expect(page.locator('#lavVuoto b')).toHaveText('Non hai ancora un lavoro.');
    await expect(page.locator('#lavVuotoNew')).toBeVisible();
    expect(errori).toEqual([]);
  });

  test('Nuova attività: i quadratini hanno i colori dei pulsantoni del Riepilogo, con l’icona scura', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => openEv(['2026-12-04']));
    // 62 (tela, scelte di 02): quattro quadrati come i pulsantoni (Spesa, Turno, Entrata, Progetti), icona scura; Uscita fissa è una riga
    const q = await page.evaluate(() => [...document.querySelectorAll('.cosaq')].map(b => [b.dataset.cosa, b.style.getPropertyValue('--c'), getComputedStyle(b.querySelector('svg.qi')).color]));
    expect(q).toEqual([['secSpese', '#f6a47c', 'rgb(27, 28, 30)'], ['secLav', '#b7a2e6', 'rgb(27, 28, 30)'], ['secExtra', '#f3a5c8', 'rgb(27, 28, 30)'],
      ['secProg', '#7fc4ec', 'rgb(27, 28, 30)']].filter(([id]) => q.some(x => x[0] === id)));
    await expect(page.locator('#evCosa .cosar[data-cosa=secFix]')).toHaveCount(1);
    expect(q.length).toBeGreaterThan(2);
    expect(errori).toEqual([]);
  });
});
