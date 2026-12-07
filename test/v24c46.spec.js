// 24c.46 (D-253, Ste 07/12/2026): ogni mese mostra lo stipendio che entra in quel mese. Di base arriva il mese dopo: a dicembre la
// scheda del lavoro è quella di novembre (stima finché manca la busta, poi la busta); la stima di dicembre si vede a gennaio.
// Con «Lo stesso mese» nel lavoro tutto resta come prima. I conti (Entrato) non cambiano. Orologio fisso al 07/12/2026, dati inventati.
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo } = require('./helpers/app');

const OGGI = '2026-12-07T10:00:00+01:00';
async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI });
  await d.page.waitForFunction(() => window.Entrate && window.Stip15); return d;
}
const DATI = () => {
  const l = Stip15.nuovoLavoro('fisso'); l.nome = 'Ditta Esempio'; l.dal = '2026-09-01';
  for (const d of [1, 2, 3, 4, 5]) l.settimana[d] = { da: '09:00', a: '17:00', pausa: '60' };
  l.paga = { tipo: 'mensile', importo: '2100', divisore: '' }; l.tratt = '24'; D().lavori = { [l.id]: l };
  D().buste = { [`${l.id}|2026-11`]: { lid: l.id, mese: '2026-11', lordo: '', trattenute: '', netto: '1700', updatedAt: 1 } };
  D().entrate = { 'v24|risposta': { risposta: 'no', updatedAt: 1 },
    [`lav|${l.id}|2026-09`]: { entrato: true, data: '2026-10-10', importo: 1596, updatedAt: 1 },
    [`lav|${l.id}|2026-10`]: { entrato: true, data: '2026-11-10', importo: 1596, updatedAt: 1 } };
  changed(); return l.id;
};
const vaiPag = (page, ym, modo = 'mese') => page.evaluate(([ym, modo]) => { cur = ym; rieMode = modo; tab = 'rie'; render(); vaiA('dlav'); }, [ym, modo]);
const vaiRie = (page, ym) => page.evaluate(ym => { cur = ym; rieMode = 'mese'; tab = 'rie'; render(); }, ym);

test.describe('24c.46 · lo stipendio nel mese in cui entra (D-253)', () => {
  test('dicembre: scheda «Stipendio di novembre · entra a dicembre» con la busta 1.700; nessuna stima di dicembre in «In arrivo»', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const lid = await page.evaluate(DATI);
    await vaiPag(page, '2026-12');
    const card = page.locator('#v-dlav .lavcard').first();
    await expect(page.locator('#v-dlav details.lavcard summary').first()).toContainText('1.700,00 €');
    await expect(card.locator('[data-mesepaga]')).toHaveText('Stipendio di novembre · entra a dicembre');
    await expect(card).toContainText('netto 1.700,00 €');
    const arr = page.locator('#lavIn .inarr');
    await expect(arr.locator('.ir').filter({ hasText: 'Stipendio di novembre' })).toContainText('1.700,00 €');
    await expect(arr.locator('.ir').filter({ hasText: 'Stipendio di dicembre' })).toHaveCount(0);
    // «Carica busta paga» dalla scheda propone novembre
    await page.evaluate(() => { const d = document.querySelector('#v-dlav details.lavcard'); if (d) d.open = true; });
    await card.locator('[data-bpnew]').click();
    await expect(page.locator('#bpModal')).toBeVisible();
    await expect(page.locator('#bpMese')).toHaveValue('2026-11'); // la busta di novembre c'è già: «Sostituisci busta» la apre
    await page.click('#bpClose'); await expect(page.locator('#bpModal')).toBeHidden();
    // segnato entrato oggi: conta 1.700 a dicembre
    await page.evaluate(lid => Entrate.apri(`lav|${lid}|2026-11`), lid);
    await expect(page.locator('#enImp')).toHaveValue('1700');
    await page.locator('#enSave').click();
    expect(await page.evaluate(() => contiMese('2026-12').lav.v)).toBe(1700);
    expect(errori).toEqual([]);
  });

  test('novembre senza busta: la scheda è quella di ottobre con la stima; gennaio (futuro): «stipendio previsto» = stima di dicembre', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const lid = await page.evaluate(DATI);
    const stima = await page.evaluate(lid => [Entrate.voce(`lav|${lid}|2026-10`).pr.imp, Entrate.voce(`lav|${lid}|2026-12`).pr], lid);
    await vaiPag(page, '2026-11');
    const card = page.locator('#v-dlav .lavcard').first();
    await expect(card.locator('[data-mesepaga]')).toHaveText('Stipendio di ottobre · entra a novembre');
    // gennaio: la stima dello stipendio di dicembre
    expect(stima[1].fonte).toBe('stima');
    await vaiRie(page, '2027-01');
    const eur = await page.evaluate(v => eur(v), stima[1].imp);
    await expect(page.locator('#rieTot .hero')).toContainText('Lavoro dipendente');
    await expect(page.locator('#rieTot .hero')).toContainText(eur);
    await vaiPag(page, '2027-01');
    await expect(page.locator('#v-dlav .lavcard').first().locator('[data-mesepaga]')).toHaveText('Stipendio di dicembre · entra a gennaio');
    expect(errori).toEqual([]);
  });

  test('«Lo stesso mese» nel lavoro: tutto come prima (scheda e «In arrivo» del mese stesso); la scelta si salva e si rilegge', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const lid = await page.evaluate(DATI);
    await page.evaluate(lid => { D().lavori[lid].pagaMese = 'stesso'; changed(); }, lid);
    await vaiPag(page, '2026-12');
    const card = page.locator('#v-dlav .lavcard').first();
    await expect(card.locator('[data-mesepaga]')).toHaveCount(0);
    await expect(page.locator('#lavIn .ir').filter({ hasText: 'Stipendio di dicembre' })).toHaveCount(1);
    // finestra del lavoro: la scelta c'è e torna «Il mese dopo» togliendo il campo
    await page.evaluate(id => { tab = 'pro'; render(); document.querySelector(`[data-lav="${id}"]`).click(); }, lid);
    const sel = page.locator('#lvPagaMese');
    await expect(sel).toHaveValue('stesso');
    // 24c.47: testi di 02 (consegne/02-testi-24c46.md, S2, S3, S5)
    expect(await sel.locator('option').allTextContents()).toEqual(['Il mese dopo', 'Lo stesso mese']);
    await expect(page.locator('label').filter({ has: sel })).toContainText('Quando entra lo stipendio?');
    await expect(page.locator('#lvPagaMese').locator('xpath=../following-sibling::p[1]')).toHaveText('Guarda sul conto quando entra lo stipendio di novembre: a dicembre è «Il mese dopo», entro novembre è «Lo stesso mese». Ogni mese Soldirini mostra lo stipendio che entra in quel mese.');
    await page.evaluate(() => { const d = $('lvPagaMese').closest('details'); if (d) d.open = true; });
    await sel.selectOption('dopo'); await page.click('#lvSave');
    expect(await page.evaluate(lid => D().lavori[lid].pagaMese, lid)).toBeUndefined();
    await vaiPag(page, '2026-12');
    await expect(page.locator('#v-dlav .lavcard').first().locator('[data-mesepaga]')).toHaveText('Stipendio di novembre · entra a dicembre');
    expect(errori).toEqual([]);
  });
  test('TFR di fine contratto (Al 31/10): a novembre la scheda dello stipendio di ottobre e quella del TFR; a dicembre il TFR non si ripete', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => { const l = Stip15.nuovoLavoro('fisso'); l.id = 'lt'; l.nome = 'Lavoro Esempio'; l.paga = { tipo: 'mensile', importo: '1500', divisore: 168 };
      l.dal = '2026-03-01'; l.al = '2026-10-31'; for (const d of [1, 2, 3, 4, 5]) l.settimana[d] = { da: '09:00', a: '17:00', pausa: '60' };
      l.mens = { c: 'altro', t13: 'si', t14: 'no', m14: '' }; l.tfrPaga = 'fine'; D().lavori = { lt: l }; D().turni = {}; D().buste = {};
      D().entrate = { 'v24|risposta': { risposta: 'no', updatedAt: 1 } }; changed(); });
    await vaiPag(page, '2026-11');
    await page.evaluate(() => document.querySelectorAll('#v-dlav details').forEach(d => d.open = true));
    const testo = (await page.locator('#v-dlav').innerText()).replace(/\s+/g, ' ');
    expect(testo).toContain('Stipendio di ottobre · entra a novembre');
    expect(testo).toContain('TFR di fine contratto');
    await vaiPag(page, '2026-12'); // oggi: «In arrivo» con lo stipendio di ottobre e il TFR, non ancora segnati
    await expect(page.locator('#lavIn')).toContainText('TFR di fine contratto');
    await expect(page.locator('#lavIn')).toContainText('Stipendio di ottobre');
    await expect(page.locator('#v-dlav [data-tfrfine]')).toHaveCount(0);
    expect(errori).toEqual([]);
  });
  test('24c.48 · domanda dei mesi passati (D-071): non segna lo stipendio di novembre (entra a dicembre); ottobre segnato al 30/11', async ({ browser }) => {
    const { page } = await telefono(browser);
    const lid = await page.evaluate(() => {
      const l = Stip15.nuovoLavoro('fisso'); l.nome = 'Ditta Esempio'; l.dal = '2026-10-01';
      for (const d of [1, 2, 3, 4, 5]) l.settimana[d] = { da: '09:00', a: '17:00', pausa: '60' };
      l.paga = { tipo: 'mensile', importo: '1900', divisore: '' }; l.tratt = ''; D().lavori = { [l.id]: l };
      D().buste = { [`${l.id}|2026-11`]: { lid: l.id, mese: '2026-11', lordo: '', trattenute: '', netto: '1700', updatedAt: 1 } };
      D().entrate = {}; changed(); return l.id; });
    await page.reload(); await page.waitForFunction(() => window.Entrate && window.Stip15);
    await expect(page.locator('#dlgMsg')).toContainText('Segno come entrati stipendi e pensioni dei mesi passati?', { timeout: 5000 });
    await page.getByRole('button', { name: 'Sì, segnali come entrati' }).click();
    const r = await page.evaluate(lid => [D().entrate[`lav|${lid}|2026-10`], D().entrate[`lav|${lid}|2026-11`]], lid);
    expect(r[0]).toEqual(expect.objectContaining({ entrato: true, data: '2026-11-30' }));
    expect(r[1]).toBeUndefined(); // lo stipendio di novembre entra a dicembre: resta «In arrivo»
  });
});
