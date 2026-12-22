// 63 · zone dei gesti (tela di Ste, consegne/02-tela-scena-modifiche-2026-12-21.md §7 G1-G6, riquadri 12 e 23, D7).
// Scena = mese, centro = argomento, ultima sezione = pagina; 24 px liberi ai bordi; nei fogli niente. Dati inventati, telefono 390 × 844.
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo } = require('./helpers/app');

const OGGI = '2026-12-08T10:00:00+01:00';
async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI });
  await d.page.waitForFunction(() => window.Entrate && window.Stip15 && window.Archivio && Archivio.avviata && window.Gesti);
  await d.page.evaluate(() => {
    const l = Stip15.nuovoLavoro('fisso'); l.id = 'lx'; l.nome = 'Ditta Esempio'; l.dal = '2026-01-01'; l.paga = { tipo: 'mensile', importo: '1800', divisore: 168 };
    for (const g of [1, 2, 3, 4, 5]) l.settimana[g] = { da: '09:00', a: '17:00', pausa: '60' };
    D().lavori = { lx: l }; D().buste = {}; D().entrate = { 'v24|risposta': { risposta: 'no', updatedAt: 1 } };
    D().spesePers = { s1: { id: 's1', data: '2026-12-08', cat: 'spesa', importo: 20, nota: 'Super Finto', created: 1, updatedAt: 1 } };
    changed(); cur = '2026-12'; rieMode = 'mese'; vaiA('rie');
  });
  return d;
}
// un dito che parte da (x, y) dentro l'elemento (di base al centro) e scorre di dx in ms millisecondi; restituisce [pagina, mese]
const trascina = (page, sel, dx, { dy = 0, ms = 300, x = null, guarda = false } = {}) => page.evaluate(async ([sel, dx, dy, ms, x, guarda]) => {
  const el = document.querySelector(sel); el.scrollIntoView({ block: 'center' });
  // il dito si appoggia dove il pezzo sta fermo: si aspetta che finisca di rientrare dal gesto prima
  for (let a = el; a; a = a.parentElement) for (const x of a.getAnimations()) if (x.effect && x.effect.getTiming().iterations !== Infinity) await x.finished.catch(() => {});
  const r = el.getBoundingClientRect();
  const x0 = x == null ? r.left + r.width / 2 : x, y0 = r.top + Math.min(r.height / 2, 24);
  const t = (cx, cy) => new Touch({ identifier: 1, target: el, clientX: cx, clientY: cy });
  const ev = (n, p) => el.dispatchEvent(new TouchEvent(n, { bubbles: true, cancelable: true, touches: n === 'touchend' ? [] : [p], changedTouches: [p] }));
  ev('touchstart', t(x0, y0)); let visto = null;
  for (let k = 1; k <= 4; k++) { await new Promise(f => setTimeout(f, ms / 4)); ev('touchmove', t(x0 + dx * k / 4, y0 + dy * k / 4));
    if (guarda && k === 3) { const g = document.getElementById('gestoZona'); visto = [g.classList.contains('su'), g.textContent]; } }
  ev('touchend', t(x0 + dx, y0 + dy));
  const r2 = [tab, cur]; if (guarda) r2.push(visto); return r2;
}, [sel, dx, dy, ms, x, guarda]);

test.describe('63 · zone dei gesti sul sito', () => {
  test('Tutto: la scena cambia il mese, il centro l’argomento, «Entrate e uscite» la pagina; etichetta e linea durante il dito', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await expect(page.locator('#srEU')).toBeVisible();
    // scena (G1): dito a sinistra = mese dopo, a destra = mese prima; l'argomento resta
    expect(await trascina(page, '#srCifraBox', -160, { guarda: true })).toEqual(['rie', '2027-01', [true, 'Mese']]);
    expect(await trascina(page, '#srCifraBox', 160)).toEqual(['rie', '2026-12']);
    // centro (G2): «Dove guardare» cambia argomento nell'ordine delle pillole, il mese resta
    expect(await trascina(page, '#srDove', -160, { guarda: true })).toEqual(['dlav', '2026-12', [true, 'Argomento']]);
    await expect(page.locator('#scenaRie [data-arg=dlav]')).toHaveAttribute('aria-pressed', 'true');
    expect(await trascina(page, '#scenaRie .sotto', 160)).toEqual(['rie', '2026-12']);
    // riquadro 23: sotto un terzo della larghezza e lento non cambia; corto ma veloce sì
    expect(await trascina(page, '#srDove', -110)).toEqual(['rie', '2026-12']);
    expect(await trascina(page, '#srDove', -60, { ms: 60 })).toEqual(['dlav', '2026-12']);
    expect(await trascina(page, '#scenaRie .sotto', 160)).toEqual(['rie', '2026-12']);
    // più in verticale che di lato: niente
    expect(await trascina(page, '#srDove', -90, { dy: 160 })).toEqual(['rie', '2026-12']);
    // G6: dal bordo (24 px) niente, né nella scena né al centro
    expect(await trascina(page, '#srCifraBox', 200, { x: 12 })).toEqual(['rie', '2026-12']);
    expect(await trascina(page, '#srDove', -200, { x: 380 })).toEqual(['rie', '2026-12']);
    // ultima sezione (G3): cambia pagina come la barra (Calendario · Riepilogo · Impostazioni)
    expect(await trascina(page, '#srEU', -160, { guarda: true })).toEqual(['pro', '2026-12', [true, 'Pagina']]);
    expect(await trascina(page, '#v-pro', 160)).toEqual(['rie', '2026-12']);
    expect(await trascina(page, '#srEU', 160)).toEqual(['cal', '2026-12']);
    // la linea e l'etichetta spariscono a fine gesto
    await expect(page.locator('#gestoZona')).not.toHaveClass(/su/);
    expect(errori).toEqual([]);
  });

  test('Anno e Tasse: la scena cambia l’anno; nelle pagine interne il centro non cambia argomento', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.click('#srCambio'); expect(await page.evaluate(() => rieMode)).toBe('anno');
    expect(await trascina(page, '#srCifraBox', 160, { guarda: true })).toEqual(['rie', '2025-12', [true, 'Anno']]);
    await page.click('#srCambio');
    await page.click('#scenaRie [data-arg=tas]');
    expect(await trascina(page, '#srCifraBox', -160)).toEqual(['tas', '2026-12']);
    // Tasse è l'ultima pillola: oltre non si va
    expect(await trascina(page, '#scenaRie .sotto', -160)).toEqual(['tas', '2026-12']);
    await page.evaluate(() => vaiA('ext'));
    expect(await trascina(page, '#scenaRie .sotto', -160)).toEqual(['ext', '2026-12']);
    expect(await trascina(page, '#srCifraBox', -160)).toEqual(['ext', '2027-01']);
    expect(errori).toEqual([]);
  });

  test('Calendario: la scena cambia il mese; il resoconto del giorno ha le pillole (D7) e il dito cambia argomento', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.click('.tabs [data-tab=cal]');
    const p = page.locator('#calGiorno .scelta');
    await expect(p.locator('button')).toHaveText(['Tutto', 'Lavoro', 'Spese', 'Progetti']);
    await expect(p.locator('[data-garg=tutto]')).toHaveAttribute('aria-pressed', 'true');
    // Tutto: turno e spesa del giorno
    await expect(page.locator('#daySpese .sprow')).toBeVisible(); await expect(page.locator('#dayTurni')).toBeVisible();
    // il dito sul resoconto: Lavoro (solo i turni), poi Spese (solo le spese)
    expect(await trascina(page, '#calGiornoT', -160, { guarda: true })).toEqual(['cal', '2026-12', [true, 'Argomento']]);
    await expect(p.locator('[data-garg=dlav]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#daySpese')).toBeHidden(); await expect(page.locator('#dayTurni')).toBeVisible();
    await trascina(page, '#calGiornoT', -160);
    await expect(page.locator('#daySpese .sprow')).toBeVisible(); await expect(page.locator('#dayTurni')).toBeHidden();
    await expect(page.locator('#calSpesi')).toBeVisible();
    // Progetti: niente quel giorno → la frase vuota dice di cosa
    await p.locator('[data-garg=dinc]').click();
    await expect(page.locator('#calVuoto')).toHaveText('Niente di Progetti in questo giorno.');
    await p.locator('[data-garg=tutto]').click(); await expect(page.locator('#calVuoto')).toBeHidden();
    // la scena (mese, giorni, griglia) cambia il mese
    expect(await trascina(page, '#mese', -160, { guarda: true })).toEqual(['cal', '2027-01', [true, 'Mese']]);
    expect(await trascina(page, '#grid', 160)).toEqual(['cal', '2026-12']);
    expect(errori).toEqual([]);
  });

  test('F1: con un foglio aperto il dito di lato non fa niente; con le frecce il nome del mese esce dalla sua parte', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => openEv(['2026-12-08']));
    await expect(page.locator('#evModal')).toBeVisible();
    expect(await trascina(page, '#evModal .sheet', -200)).toEqual(['rie', '2026-12']);
    await page.evaluate(() => { $('evModal').hidden = true; document.body.classList.remove('noscroll'); });
    expect(await trascina(page, '#srDove', -160)).toEqual(['dlav', '2026-12']);
    // riquadro 12: con la freccia il nome esce verso la freccia e il nuovo entra (due animazioni da 220 ms), poi c'è il mese nuovo
    await page.emulateMedia({ reducedMotion: 'no-preference' }); await page.click('#srDopo');
    expect(await page.evaluate(() => new Promise(f => requestAnimationFrame(() => requestAnimationFrame(() => f($('srQTesto').getAnimations().length)))))).toBeGreaterThan(0);
    await expect(page.locator('#srQTesto')).toHaveText('Gennaio 2027');
    expect(await page.evaluate(() => cur)).toBe('2027-01');
    expect(errori).toEqual([]);
  });
});
