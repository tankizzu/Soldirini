// 24c.38 · parte A: scelta di Google Calendar per malattia, infortunio e maternità (03 t82 S1, D1 consiglio A; testi di 02 t82 A2).
// Solo dati inventati (D-089). Orologio fisso: venerdì 4 dicembre 2026.
const { test, expect } = require('./helpers/prova');
const { DriveFinto, CalendarFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');

const OGGI = '2026-12-04T10:00:00+01:00';
const GIORNI = { '2026-12-07': 'malattia', '2026-12-08': 'infortunio', '2026-12-09': 'maternita', '2026-12-10': 'congedo' };
async function conCalendar(browser, larghezza) {
  const calendar = new CalendarFinto();
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), calendar, ora: OGGI, telefono: true, contesto: larghezza ? { viewport: { width: larghezza, height: 800 } } : undefined });
  const { page } = d; await accedi(page); await page.waitForFunction(() => window.Stip15 && Archivio.avviata); await dopoAvvio(page);
  await page.evaluate(GIORNI => { const l = Stip15.nuovoLavoro('turni'); l.id = 'lt'; l.nome = 'Lavoro Esempio'; l.dal = '2026-01-01'; D().lavori = { lt: l }; D().turni = {};
    const mal = l.tipi.find(t => t.cat === 'malattia').id;
    for (const [data, k] of Object.entries(GIORNI)) { const id = uid(); D().turni[id] = { id, lid: 'lt', data, tipo: k === 'malattia' ? mal : k, da: '', a: '', pausa: '', ore: '', nota: 'nota di prova ' + k, updatedAt: 1 }; }
    changed(); }, GIORNI);
  await page.click('nav [data-tab=pro]');
  for (const sel of ['details.fold:has(#gcalBody)', '#accCal']) if (await page.locator(sel).getAttribute('open') === null) await page.locator(sel + ' > summary').click();
  await page.click('#gcalOn');
  await expect(page.locator('#gcModal')).toContainText('I giorni di malattia, infortunio e maternità compaiono come «Assenza». Puoi cambiarlo in Impostazioni.');
  await page.click('#gcSi'); await expect(page.locator('#toast')).toContainText(/Google Calendar attivo/);
  const titoli = () => { const ev = Object.values(calendar.cal).flatMap(c => Object.values(c.ev)); return Object.fromEntries(Object.keys(GIORNI).map(g => [g, ev.filter(e => (e.start.date || '').startsWith(g)).map(e => [e.summary, e.description])[0]])); };
  return Object.assign(d, { calendar, titoli });
}
const NASCOSTI = { '2026-12-07': ['Assenza · Lavoro Esempio', ''], '2026-12-08': ['Assenza · Lavoro Esempio', ''], '2026-12-09': ['Assenza · Lavoro Esempio', ''], '2026-12-10': ['Congedo parentale · Lavoro Esempio', 'nota di prova congedo'] };

test.describe('24c.38 · S1 e D1: la scelta per esteso', () => {
  test('(c) di base: malattia, infortunio e maternità «Assenza», senza note e senza la parola; il congedo col suo nome', async ({ browser }) => {
    const { page, errori, calendar, titoli } = await conCalendar(browser);
    expect(titoli()).toEqual(NASCOSTI);
    expect(JSON.stringify(calendar.cal)).not.toMatch(/Malattia|Infortunio|Maternità|nota di prova (malattia|infortunio|maternita)/);
    await expect(page.locator('#gcalMal')).not.toBeChecked();
    await expect(page.locator('label.check', { has: page.locator('#gcalMal') })).toHaveText('Scrivi malattia, infortunio e maternità nel calendario Google');
    await expect(page.locator('label.check:has(#gcalMal) + p')).toHaveText('Di base i giorni di malattia, infortunio e maternità compaiono come “Assenza”: chi vede il tuo calendario non ne conosce il motivo. Accendi questa scelta solo se vuoi leggere il loro nome.');
    expect(errori).toEqual([]);
  });
  test('(a) scelta accesa prima della 24c.38 (solo malattiaEstesa): «Malattia» resta, infortunio e maternità «Assenza», interruttore spento', async ({ browser }) => {
    const { page, errori, calendar, titoli } = await conCalendar(browser);
    await page.evaluate(() => { const c = D().gcal.cfg; c.malattiaEstesa = true; c.updatedAt = Date.now(); changed(); });
    await page.click('#gcalNow'); await expect(page.locator('#toast')).toContainText(/aggiornat|Calendario/i);
    expect(titoli()).toEqual(Object.assign({}, NASCOSTI, { '2026-12-07': ['🤒 Malattia · Lavoro Esempio', 'nota di prova malattia'] }));
    expect(JSON.stringify(calendar.cal)).not.toMatch(/Infortunio|Maternità|nota di prova (infortunio|maternita)/);
    await expect(page.locator('#gcalMal')).not.toBeChecked();
    // (b) riconferma con la finestra nuova: tutti e tre per esteso; il focus parte da «Annulla»
    await page.locator('#gcalMal').click();
    await expect(page.locator('#dlgMsg')).toHaveText('Scrivere il nome di queste assenze nel calendario?Nei calendari “Soldirini · …” i giorni di malattia, infortunio e maternità avranno il loro nome. Se condividi questi calendari con qualcuno, lo vedrà anche lui.');
    await expect(page.locator('#dlgBtns button')).toHaveText(['Annulla', 'Scrivi i nomi']);
    await expect(page.locator('#dlgBtns button').first()).toBeFocused();
    await page.getByRole('button', { name: 'Scrivi i nomi' }).click();
    await expect(page.locator('#toast')).toHaveText('Calendario aggiornato: malattia, infortunio e maternità ora hanno il loro nome.');
    expect(titoli()).toEqual(Object.assign({}, NASCOSTI, { '2026-12-07': ['🤒 Malattia · Lavoro Esempio', 'nota di prova malattia'], '2026-12-08': ['Infortunio · Lavoro Esempio', 'nota di prova infortunio'], '2026-12-09': ['Maternità · Lavoro Esempio', 'nota di prova maternita'] }));
    await expect(page.locator('#gcalMal')).toBeChecked();
    expect(await page.evaluate(() => [D().gcal.cfg.malattiaEstesa, D().gcal.cfg.saluteEstesa])).toEqual([true, true]);
    // (c) spenta: tutti e tre «Assenza», senza note
    await page.locator('#gcalMal').click();
    await expect(page.locator('#toast')).toHaveText('Calendario aggiornato: malattia, infortunio e maternità ora compaiono come «Assenza».');
    expect(titoli()).toEqual(NASCOSTI);
    expect(JSON.stringify(calendar.cal)).not.toMatch(/Malattia|Infortunio|Maternità/);
    expect(errori).toEqual([]);
  });
  test('«Annulla» nella finestra: niente cambia', async ({ browser }) => {
    const { page, errori, titoli } = await conCalendar(browser);
    await page.locator('#gcalMal').click(); await page.getByRole('button', { name: 'Annulla' }).click();
    await expect(page.locator('#gcalMal')).not.toBeChecked();
    expect(await page.evaluate(() => [!!D().gcal.cfg.malattiaEstesa, !!D().gcal.cfg.saluteEstesa])).toEqual([false, false]);
    expect(titoli()).toEqual(NASCOSTI);
    expect(errori).toEqual([]);
  });
  test('etichetta della scelta a 360 px: al massimo due righe (02 t82 A2)', async ({ browser }) => {
    const { page } = await conCalendar(browser, 360);
    const r = await page.locator('label.check:has(#gcalMal)').evaluate(e => { const t = [...e.childNodes].find(n => n.nodeType === 3 && n.textContent.trim()); const g = document.createRange(); g.selectNodeContents(t);
      return new Set([...g.getClientRects()].map(x => Math.round(x.top))).size; });
    expect(r).toBeLessThanOrEqual(2);
  });
});
