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
  await page.evaluate(GIORNI => { const l = Stip15.nuovoLavoro('turni'); l.pagaMese = 'stesso'; l.id = 'lt'; l.nome = 'Lavoro Esempio'; l.dal = '2026-01-01'; D().lavori = { lt: l }; D().turni = {};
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
    await expect(page.locator('#gcalMal')).not.toBeChecked(); // 24c.39 (02 t83 §2.3): spento finché non si conferma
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
    await page.locator('#gcalMal').click(); await expect(page.locator('#gcalMal')).not.toBeChecked(); await page.getByRole('button', { name: 'Annulla' }).click();
    await expect(page.locator('#gcalMal')).not.toBeChecked();
    await expect(page.locator('#gcalMal')).toBeFocused(); // 24c.39 (02 t83 §2.3, D-221): il focus torna sull'interruttore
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

// ———————————————————————————————————————————————————————————————
// 24c.38 · parte B: «Cassa integrazione» nell'app (D-222 parte 6; testi di 02 t82 B1-B6, regole di 04 t82 R-CIG). Conti in v24c38-calcoli.spec.js.
async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, telefono: true });
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && Archivio.avviata); await dopoAvvio(d.page); return d;
}
const SETT = '{"1":{"da":"09:00","a":"17:00","pausa":""},"2":{"da":"09:00","a":"17:00","pausa":""},"3":{"da":"09:00","a":"17:00","pausa":""},"4":{"da":"09:00","a":"17:00","pausa":""},"5":{"da":"09:00","a":"17:00","pausa":""}}';
// lavoro «lt» a orario fisso (8 ore al giorno), 1.800 € al mese con divisore 168; giorni = {tipo: [date]}, ore = {data: ore}
async function lavoroC(page, x = {}, giorni = {}, ore = {}) {
  await page.evaluate(([x, sett, giorni, ore]) => { const l = Stip15.nuovoLavoro('fisso'); l.pagaMese = 'stesso'; l.id = 'lt'; l.nome = 'Lavoro Esempio'; l.paga = { tipo: 'mensile', importo: '1800', divisore: 168 }; l.dal = '2026-01-01'; l.al = '';
    l.settimana = JSON.parse(sett); l.assPagate = { ferie: true, permessi: true, malattia: true, chiuso: false };
    Object.assign(l, x); D().lavori = { lt: l }; D().turni = {};
    for (const [k, date] of Object.entries(giorni)) for (const d of date) { const tipo = (l.tipi.find(t => t.cat === k) || { id: k }).id; const id = uid(); D().turni[id] = { id, lid: 'lt', data: d, tipo, da: '', a: '', pausa: '', ore: ore[d] || '', nota: '', updatedAt: 1 }; }
    changed(); tab = 'pro'; render(); }, [x, SETT, giorni, ore]);
}
const cassaSalvata = page => page.evaluate(() => Object.values(D().turni).filter(t => !t.deleted && t.tipo === 'cassa').map(t => [t.data, t.ore]).sort());
const altriSalvati = page => page.evaluate(() => Object.values(D().turni).filter(t => !t.deleted && t.tipo !== 'cassa').map(t => [t.data, t.tipo]).sort());
const schedaC = async (page, ym) => { await page.evaluate(ym => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); document.body.classList.remove('noscroll'); cur = ym; rieMode = 'mese'; tab = 'rie'; render(); vaiA('dlav');
  document.querySelectorAll('#rieLav details').forEach(d => { d.open = true; }); }, ym); return page.locator('#rieLav details.lavcard'); };
const FRASE_K = 'Se la cassa te la paga direttamente l’INPS, i soldi possono arrivare qualche mese dopo.';

test.describe('24c.38 · Cassa integrazione (02 t82 B1-B6)', () => {
  test('menu: subito prima di «Lavoro chiuso», solo Dipendente e Apprendista; sigla «Ci» libera', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await lavoroC(page);
    for (const [t, c] of [['dip', true], ['appr', true], ['dom', false], ['cococo', false], ['stag', false], ['sport', false]]) {
      await page.evaluate(t => { D().lavori.lt.tipoRapporto = t; document.querySelectorAll('.modal').forEach(m => m.hidden = true); Stip15.apriTurno(['2026-12-02'], 'lt'); }, t);
      const chip = await page.locator('#tuTipi .chip').allTextContents();
      expect(chip.includes('Cassa integrazione'), t).toBe(c);
      if (c) expect(chip[chip.indexOf('Cassa integrazione') + 1]).toBe('🚧 Lavoro chiuso');
    }
    const sigle = await page.evaluate(() => { const l = D().lavori.lt; l.tipoRapporto = 'dip'; return Stip15.tipiCon ? Stip15.tipiCon(l).map(t => t.sigla).filter(Boolean) : []; });
    if (sigle.length) expect(sigle.filter(s => s === 'Ci')).toHaveLength(1);
    expect(errori).toEqual([]);
  });
  test('un giorno: campo delle ore con le ore del giorno, errore alla perdita del fuoco, ore in parte salvate; ore piene non scritte nel dato', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await lavoroC(page);
    await page.evaluate(() => Stip15.apriTurno(['2026-12-02'], 'lt'));
    await expect(page.locator('#tuCassa')).toBeHidden();
    await page.locator('#tuTipi [data-tut="cassa"]').click();
    await expect(page.locator('#tuCassa')).toBeVisible();
    await expect(page.locator('#tuCassa label')).toHaveText('Ore in cassa integrazione');
    await expect(page.locator('#tuCassaN')).toHaveText('Se quel giorno hai lavorato in parte, scrivi solo le ore in cassa.');
    await expect(page.locator('#tuCassaOre')).toHaveValue('8');
    await expect(page.locator('#tuPeriodo')).toBeVisible();
    for (const v of ['0', '9', 'abc', '0,2']) {
      await page.fill('#tuCassaOre', v); await page.locator('#tuCassaOre').blur();
      await expect(page.locator('#tuCassaE'), v).toHaveText('Scrivi un numero di ore da 0,5 a 8.');
      await expect(page.locator('#tuCassaOre')).toHaveAttribute('aria-invalid', 'true');
    }
    await page.click('#tuSave'); await expect(page.locator('#tuModal')).toBeVisible(); await expect(page.locator('#tuCassaOre')).toBeFocused();
    await page.fill('#tuCassaOre', '3,5'); await expect(page.locator('#tuCassaE')).toBeHidden();
    await page.click('#tuSave'); await expect(page.locator('#toast')).toHaveText('Cassa integrazione segnata.');
    expect(await cassaSalvata(page)).toEqual([['2026-12-02', '3.5']]);
    // ore piene: il dato resta senza ore (valgono quelle del giorno)
    await page.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); Stip15.apriTurno(['2026-12-03'], 'lt'); });
    await page.locator('#tuTipi [data-tut="cassa"]').click(); await page.click('#tuSave');
    expect(await cassaSalvata(page)).toEqual([['2026-12-02', '3.5'], ['2026-12-03', '']]);
    // riaperto: il campo mostra le ore salvate
    await page.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); const t = Object.values(D().turni).find(x => x.data === '2026-12-02' && x.tipo === 'cassa'); Stip15.apriTurno(['2026-12-02'], 'lt', t); });
    await expect(page.locator('#tuCassaOre')).toHaveValue('3,5');
    expect(errori).toEqual([]);
  });
  test('periodo Dal–Al: niente campo delle ore; le assenze già segnate si sostituiscono dopo la domanda col nome «Cassa integrazione»', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await lavoroC(page, {}, { ferie: ['2026-12-09'] });
    await page.evaluate(() => Stip15.apriTurno(['2026-12-07'], 'lt'));
    await page.locator('#tuTipi [data-tut="cassa"]').click();
    await page.fill('#tuAl', '2026-12-11'); await page.locator('#tuAl').dispatchEvent('change');
    await expect(page.locator('#tuCassa')).toBeHidden();
    await page.click('#tuSave');
    await expect(page.locator('#dlgMsg')).toContainText('Sostituire con «Cassa integrazione»?In 1 giorno del periodo c’è già un’assenza. La sostituisco con «Cassa integrazione»?');
    await page.getByRole('button', { name: 'Sostituisci' }).click();
    await expect(page.locator('#toast')).toHaveText('Cassa integrazione segnata in 5 giorni.');
    expect((await cassaSalvata(page)).map(x => x[0])).toEqual(['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11']);
    expect(await altriSalvati(page)).toEqual([]);
    expect(errori).toEqual([]);
  });
  test('pagina del lavoro: riga della cassa (80% / fino al massimo, singolare) con la frase di K; nota «previsto · con cassa» nel Riepilogo; frase del lavoro', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    // CI6 senza malattia: 40 ore (5 giorni) a novembre → sotto il massimale? 80% × 40 × 11,6071 = 371,43 > 338,97: al massimo del mese
    await lavoroC(page, {}, { cassa: ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06'] });
    let c = await schedaC(page, '2026-11');
    await expect(c.locator('p', { hasText: 'cassa integrazione' })).toHaveText(['Comprende 40 ore di cassa integrazione, pagate dall’INPS fino al massimo del mese (109,39 € in meno).']);
    await expect(c.locator('p', { hasText: 'direttamente l’INPS' })).toHaveText(FRASE_K);
    // 24c.39 (02 t83 §2.1, R1): sotto la stima netta del mese, «Cassa integrazione dall’INPS (40 ore)»
    await expect(c.locator('.kv', { hasText: 'Cassa integrazione' })).toHaveText('Cassa integrazione dall’INPS (40 ore)319,18 €');
    expect(await c.locator('.kv').evaluateAll(k => { const t = k.map(e => e.querySelector('span').textContent); return t.indexOf('Cassa integrazione dall’INPS (40 ore)') - t.indexOf('Stipendio previsto'); })).toBe(1);
    // ordine: la riga, poi «Comprende…», poi la frase K
    expect(await c.evaluate(e => { const h = e.innerHTML; return [h.indexOf('Cassa integrazione dall’INPS'), h.indexOf('Comprende 40 ore di cassa'), h.indexOf('direttamente l’INPS')].every((x, i, a) => x > 0 && (i === 0 || x > a[i - 1])); })).toBe(true);
    // un'ora sola con 1.200 € al mese: 80% (sotto il massimale), singolare
    await lavoroC(page, { paga: { tipo: 'mensile', importo: '1200', divisore: 168 } }, { cassa: ['2026-11-02'] }, { '2026-11-02': '1' });
    c = await schedaC(page, '2026-11');
    await expect(c.locator('p', { hasText: 'cassa integrazione' })).toHaveText(/^Comprende 1 ora di cassa integrazione, pagata all’80% \([\d,]+ € in meno\)\.$/);
    await expect(c.locator('.kv', { hasText: 'Cassa integrazione' })).toHaveText(/^Cassa integrazione dall’INPS \(1 ora\)[\d,]+ €$/);
    // Riepilogo di gennaio 2027 (stipendio stimato): la nota
    await lavoroC(page, { paga: { tipo: 'mensile', importo: '1200', divisore: 168 } }, { cassa: ['2027-01-11'] }, { '2027-01-11': '1' });
    await page.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); cur = '2027-01'; rieMode = 'mese'; tab = 'rie'; render(); });
    const nota = page.locator('#heroDet [data-vai="dlav"] .nota');
    await expect(nota).toHaveText('previsto · con cassa');
    expect(await page.locator('#heroDet [data-vai="dlav"]').evaluate(e => e.outerHTML)).toContain('stipendio previsto, stimato con 1 ora di cassa integrazione');
    // nel lavoro: la frase senza campo, e «Lavoro chiuso» rimanda al tipo nuovo
    await page.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); tab = 'pro'; render(); document.querySelector('[data-lav="lt"]').click(); });
    for (const s of ['📋 Netto e contratto', 'Quando non lavori']) await page.locator('#lvModal details.fold > summary', { hasText: s }).click();
    await expect(page.locator('#lvCassaN')).toHaveText('La paga l’INPS: circa l’80% delle ore in cassa, fino a 1.423,69 € al mese prima delle trattenute (prov.). Poi si toglie il 5,84%.');
    await expect(page.locator('#lvApN-chiuso')).toContainText('Se sei in cassa integrazione, usa il tipo «Cassa integrazione».');
    await page.selectOption('#lvTipo', 'dom'); await expect(page.locator('#lvCassaL')).toBeHidden();
    // con la busta del mese le righe non compaiono
    await lavoroC(page, {}, { cassa: ['2026-11-02'] });
    await page.evaluate(() => { D().buste = D().buste || {}; D().buste['lt|2026-11'] = { id: 'lt|2026-11', lid: 'lt', mese: '2026-11', lordo: '1800', netto: '1400', updatedAt: 1 }; changed(); });
    c = await schedaC(page, '2026-11');
    await expect(c.locator('p', { hasText: 'cassa integrazione' })).toHaveCount(0);
    await expect(c.locator('.kv', { hasText: 'Cassa integrazione' })).toHaveCount(0);
    expect(errori).toEqual([]);
  });
  test('Google Calendar: la cassa integrazione col suo nome e la sua nota (non è un dato sulla salute, 03 t82)', async ({ browser }) => {
    const { page, errori, calendar } = await conCalendar(browser);
    await page.evaluate(() => { const id = uid(); D().turni[id] = { id, lid: 'lt', data: '2026-12-14', tipo: 'cassa', da: '', a: '', pausa: '', ore: '4', nota: 'nota di prova cassa', updatedAt: 1 }; changed(); });
    await page.click('#gcalNow'); await expect(page.locator('#toast')).toContainText(/aggiornat|Calendario/i);
    const ev = Object.values(calendar.cal).flatMap(c => Object.values(c.ev)).filter(e => (e.start.date || e.start.dateTime || '').startsWith('2026-12-14'));
    expect(ev.map(e => [e.summary, e.description])).toEqual([['Cassa integrazione · Lavoro Esempio (4 h)', 'nota di prova cassa']]);
    expect(errori).toEqual([]);
  });
});
