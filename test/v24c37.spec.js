// 24c.37 · Infortunio, Maternità e Congedo parentale nell'app (D-222 parte 3; testi di 02 t81 §2, requisiti 03 t81 P5-P7, informativa
// parti B, C, D). I conti sono in v24c37-calcoli.spec.js. Solo dati inventati (D-089). Orologio fisso: venerdì 4 dicembre 2026.
const { test, expect } = require('./helpers/prova');
const { DriveFinto, CalendarFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');

const OGGI = '2026-12-04T10:00:00+01:00';
async function telefono(browser, x = {}) {
  const d = await nuovoDispositivo(browser, Object.assign({ drive: new DriveFinto(), ora: OGGI, telefono: true }, x));
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && Archivio.avviata); await dopoAvvio(d.page); return d;
}
const SETT = '{"1":{"da":"09:00","a":"17:00","pausa":""},"2":{"da":"09:00","a":"17:00","pausa":""},"3":{"da":"09:00","a":"17:00","pausa":""},"4":{"da":"09:00","a":"17:00","pausa":""},"5":{"da":"09:00","a":"17:00","pausa":""}}';
// un lavoro «lt» a orario fisso, 1.800 € al mese; giorni = {tipo: [date]} con i tipi nuovi (id fissi) o i tipi del lavoro per categoria
async function lavoro(page, x = {}, giorni = {}, modo = 'fisso') {
  await page.evaluate(([x, sett, giorni, modo]) => { const l = Stip15.nuovoLavoro(modo); l.pagaMese = 'stesso'; l.id = 'lt'; l.nome = 'Lavoro Esempio'; l.paga = { tipo: 'mensile', importo: '1800', divisore: 168 }; l.dal = '2026-01-01'; l.al = '';
    if (modo === 'fisso') l.settimana = JSON.parse(sett); l.assPagate = { ferie: true, permessi: true, malattia: true, chiuso: false };
    Object.assign(l, x); D().lavori = { lt: l }; D().turni = {};
    for (const [tipo, date] of Object.entries(giorni)) for (const d of date) { const id = uid(); D().turni[id] = { id, lid: 'lt', data: d, tipo, da: '', a: '', pausa: '', ore: '', nota: '', updatedAt: 1 }; }
    changed(); tab = 'pro'; render(); }, [x, SETT, giorni, modo]);
}
const giorniDa = (da, a) => { const out = []; for (let d = new Date(da + 'T12:00:00Z'); d.toISOString().slice(0, 10) <= a; d.setUTCDate(d.getUTCDate() + 1)) out.push(d.toISOString().slice(0, 10)); return out; };
const apriLav = async page => { await page.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); tab = 'pro'; render(); document.querySelector('[data-lav="lt"]').click(); });
  for (const s of ['📋 Netto e contratto', 'Quando non lavori']) await page.locator('#lvModal details.fold > summary', { hasText: s }).click(); };
const dato = page => page.evaluate(() => JSON.parse(JSON.stringify(D().lavori.lt)));
const scheda = async (page, ym) => { await page.evaluate(ym => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); document.body.classList.remove('noscroll'); cur = ym; rieMode = 'mese'; tab = 'rie'; render(); vaiA('dlav');
  document.querySelectorAll('#rieLav details').forEach(d => { d.open = true; }); }, ym); return page.locator('#rieLav details.lavcard'); };
const chipTurno = async page => { await page.evaluate(() => Stip15.apriTurno(['2026-12-02'], 'lt')); return page.locator('#tuTipi .chip').allTextContents(); };
const FRASI = {
  infortunio: 'Il giorno dell’infortunio è pagato per intero, poi il 60% fino al 90° giorno e il 75% dopo (prov.). Se il tuo contratto paga di più, scrivi tu la percentuale.',
  maternita: 'Di solito l’INPS paga l’80% (prov.). Se il tuo contratto integra fino al 100%, cambia la percentuale.',
  congedo: 'Di solito è l’80% per i primi mesi (prov.). Dopo i primi 3 mesi di solito è il 30%: cambia la percentuale.' };

test.describe('24c.37 · tipi di assenza nel menu (02 §2.1, §2.5)', () => {
  test('dopo «Malattia», prima di «Lavoro chiuso»; per tipo di rapporto; anche in Nuova attività', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await lavoro(page, {}, {}, 'turni');
    const dip = await chipTurno(page);
    expect(dip.slice(dip.indexOf('🤒 Malattia'))).toEqual(['🤒 Malattia', 'Infortunio', 'Maternità', 'Congedo parentale', 'Cassa integrazione', '🚧 Lavoro chiuso', 'Orario diverso']); // 24c.38: con la cassa
    for (const [t, attesi] of [['appr', ['Infortunio', 'Maternità', 'Congedo parentale']], ['dom', ['Infortunio', 'Maternità']], ['cococo', []], ['stag', []], ['sport', []]]) {
      await page.evaluate(t => { D().lavori.lt.tipoRapporto = t; }, t);
      const c = await chipTurno(page);
      expect(c.filter(x => ['Infortunio', 'Maternità', 'Congedo parentale'].includes(x)), t).toEqual(attesi);
    }
    // Nuova attività: stesso menu (Stip15.tipiCon)
    await page.evaluate(() => { D().lavori.lt.tipoRapporto = 'dom'; document.querySelectorAll('.modal').forEach(m => m.hidden = true); openEv(['2026-12-02']); const s = document.getElementById('secLav'); if (s && !s.open) s.open = true; });
    const ev = await page.locator('#evLav [data-lt]').allTextContents();
    expect(ev.slice(ev.indexOf('🤒 Malattia'))).toEqual(['🤒 Malattia', 'Infortunio', 'Maternità', '🚧 Lavoro chiuso', 'Orario diverso']);
    // i tipi del lavoro scritti a mano non possono prendere le tre categorie nuove (codici fissi)
    const cat = await page.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); tab = 'pro'; render(); document.querySelector('[data-lav="lt"]').click();
      return [...document.querySelectorAll('#lvTipi select[data-k="cat"]')[0].options].map(o => o.value); });
    for (const k of ['infortunio', 'maternita', 'congedo', 'chiuso']) expect(cat).not.toContain(k);
    expect(errori).toEqual([]);
  });
  test('giorno nel calendario: sigla In/Mt/Cp in --ink sul fondo della malattia, il lettore dice il nome', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await lavoro(page, {}, { infortunio: ['2026-12-01'], maternita: ['2026-12-02'], congedo: ['2026-12-03'] });
    await page.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); tab = 'cal'; cur = '2026-12'; render(); });
    for (const [d, s, n] of [['2026-12-01', 'In', 'Infortunio'], ['2026-12-02', 'Mt', 'Maternità'], ['2026-12-03', 'Cp', 'Congedo parentale']]) {
      const ev = page.locator(`#grid [data-day="${d}"] .ev.tu`).first();
      await expect(ev.locator('.tus')).toHaveText(s);
      await expect(ev.locator('.vh')).toHaveText(`Lavoro Esempio, ${n}`);
      const c = await ev.evaluate(e => { const x = getComputedStyle(e); return [x.color, x.getPropertyValue('--c').trim()]; });
      expect(c[0]).toBe(await page.evaluate(() => { const p = document.createElement('p'); p.style.color = 'var(--ink)'; document.body.append(p); const v = getComputedStyle(p).color; p.remove(); return v; }));
      expect(c[1]).toBe('#c92a2a');
    }
    expect(errori).toEqual([]);
  });
});

test.describe('24c.37 · campo «Pagata al … %» (02 §2.3)', () => {
  test('tre campi con le frasi grigie; segnaposto «regola INAIL»; per tipo di rapporto', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await lavoro(page); await apriLav(page);
    for (const k of ['infortunio', 'maternita', 'congedo']) {
      await expect(page.locator('#lvPctL-' + k)).toBeVisible();
      await expect(page.locator('#lvPctN-' + k)).toHaveText(FRASI[k]);
      await expect(page.locator(`label[for="lvPct-${k}"]`)).toHaveText('Pagata al … %');
      await expect(page.locator('#lvPct-' + k)).toHaveValue('');
      expect((await page.locator('#lvPct-' + k).boundingBox()).height).toBeGreaterThanOrEqual(44);
    }
    await expect(page.locator('#lvPct-infortunio')).toHaveAttribute('placeholder', 'regola INAIL');
    for (const k of ['maternita', 'congedo']) await expect(page.locator('#lvPct-' + k)).toHaveAttribute('placeholder', '80, di partenza');
    await expect(page.locator('#lvPct-maternita')).toHaveAccessibleName('Maternità Pagata al … %'); // 02 t82 A5
    await expect(page.locator('#lvPctL-infortunio')).toHaveAccessibleName('Infortunio');
    for (const [t, vis] of [['dom', ['infortunio', 'maternita']], ['cococo', []], ['stag', []], ['sport', []], ['appr', ['infortunio', 'maternita', 'congedo']]]) {
      await page.selectOption('#lvTipo', t);
      for (const k of ['infortunio', 'maternita', 'congedo']) await expect(page.locator('#lvPctL-' + k), `${t} ${k}`).toBeVisible({ visible: vis.includes(k) });
    }
    expect(errori).toEqual([]);
  });
  test('errore alla perdita del fuoco, salva solo cifre da 0 a 100; vuoto toglie il campo; un campo nascosto resta nel dato', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await lavoro(page); const prima = await dato(page); await apriLav(page);
    await page.click('#lvSave'); await expect(page.locator('#lvModal')).toBeHidden();
    expect(await dato(page)).not.toHaveProperty('assPct'); // senza toccare niente il dato non cambia
    expect(prima).not.toHaveProperty('assPct');
    await apriLav(page);
    const f = page.locator('#lvPct-congedo'), e = page.locator('#lvPctE-congedo');
    await f.fill('150'); await expect(e).toBeHidden(); // l'errore compare solo lasciando il campo
    for (const v of ['150', '-5', 'trenta', '80%']) {
      await f.fill(v); await f.blur();
      await expect(e).toBeVisible(); await expect(e).toHaveText('Scrivi una percentuale da 0 a 100.'); await expect(f).toHaveAttribute('aria-invalid', 'true');
    }
    await page.click('#lvSave'); await expect(page.locator('#lvModal')).toBeVisible(); await expect(f).toBeFocused(); // non salva
    await f.fill('30'); await expect(e).toBeHidden();
    await page.locator('#lvPct-infortunio').fill('100'); await page.locator('#lvPct-maternita').fill('90,5');
    await page.click('#lvSave'); await expect(page.locator('#lvModal')).toBeHidden();
    expect((await dato(page)).assPct).toEqual({ infortunio: '100', maternita: '90,5', congedo: '30' });
    // Lavoro domestico: il congedo è nascosto e resta nel dato; la maternità svuotata si toglie
    await apriLav(page); await expect(f).toHaveValue('30');
    await page.selectOption('#lvTipo', 'dom'); await page.locator('#lvPct-maternita').fill('');
    await page.click('#lvSave'); await expect(page.locator('#lvModal')).toBeHidden();
    expect((await dato(page)).assPct).toEqual({ infortunio: '100', congedo: '30' });
    await apriLav(page); await page.selectOption('#lvTipo', 'dip'); await expect(f).toHaveValue('30');
    expect(errori).toEqual([]);
  });
  test('dati strani da Drive: il campo si apre vuoto, la stima usa il valore di partenza, niente errori; il dato strano non si cancella', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await lavoro(page, { assPct: { congedo: '<img src=x onerror=alert(1)>', maternita: 250, infortunio: { a: 1 }, altro: 'x' } }, { congedo: giorniDa('2026-11-01', '2026-11-30') });
    await apriLav(page);
    for (const k of ['infortunio', 'maternita', 'congedo']) { await expect(page.locator('#lvPct-' + k)).toHaveValue(''); await expect(page.locator('#lvPctE-' + k)).toBeHidden(); }
    await page.click('#lvSave'); await expect(page.locator('#lvModal')).toBeHidden();
    expect((await dato(page)).assPct).toEqual({ congedo: '<img src=x onerror=alert(1)>', maternita: 250, infortunio: { a: 1 }, altro: 'x' }); // D-117: si cambia solo scrivendo
    const c = await scheda(page, '2026-11');
    await expect(c.locator('p', { hasText: 'Comprende' })).toHaveText('Comprende 30 giorni di congedo parentale, pagati all’80% (360,00 € in meno).');
    expect(await page.locator('#rieLav img').count()).toBe(0);
    // tipo di assenza sconosciuto (da una versione più nuova): resta nel dato, nessun errore
    await page.evaluate(() => { const id = uid(); D().turni[id] = { id, lid: 'lt', data: '2026-11-10', tipo: 'paternita-nuova', da: '', a: '', pausa: '', ore: '', nota: '', updatedAt: 1 }; changed(); render(); tab = 'cal'; cur = '2026-11'; render(); });
    expect(await page.evaluate(() => Object.values(D().turni).some(t => t.tipo === 'paternita-nuova'))).toBe(true);
    expect(errori).toEqual([]);
  });
});

test.describe('24c.37 · righe nella pagina del lavoro (02 §2.4-2.5)', () => {
  test('infortunio, maternità, congedo; singolare; niente riga al 100%; colf in congedo; niente righe con la busta', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await lavoro(page, {}, { infortunio: giorniDa('2026-11-02', '2026-11-11'), maternita: ['2026-11-20'] });
    let c = await scheda(page, '2026-11');
    await expect(c.locator('p', { hasText: 'Comprende' })).toHaveText(['Comprende 10 giorni di infortunio, pagati in parte (216,00 € in meno).',
      'Comprende 1 giorno di maternità, pagato all’80% (12,00 € in meno).']);
    await expect(c.locator('p', { hasText: 'Comprende' }).first()).not.toContainText('⚠');
    await page.evaluate(() => { D().lavori.lt.assPct = { infortunio: '100', maternita: '50' }; changed(); });
    c = await scheda(page, '2026-11');
    await expect(c.locator('p', { hasText: 'Comprende' })).toHaveText(['Comprende 1 giorno di maternità, pagato al 50% (30,00 € in meno).']);
    for (const [p, al] of [['8', 'all’8%'], ['1', 'all’1%'], ['11', 'all’11%'], ['1,5', 'all’1,5%'], ['18', 'al 18%'], ['12', 'al 12%'], ['85,5', 'all’85,5%'], ['0', 'allo 0%'], ['0,5', 'allo 0,5%']]) {
      await page.evaluate(p => { D().lavori.lt.assPct = { maternita: p }; changed(); }, p); c = await scheda(page, '2026-11');
      await expect(c.locator('p', { hasText: 'di maternità' })).toContainText('pagato ' + al + ' (');
    }
    // lavoro domestico con giorni di congedo già salvati: 0% e la riga di 02
    await lavoro(page, { tipoRapporto: 'dom' }, { congedo: giorniDa('2026-11-02', '2026-11-06') });
    c = await scheda(page, '2026-11');
    await expect(c.locator('p', { hasText: 'congedo parentale' })).toHaveText('I giorni di congedo parentale nel lavoro domestico non sono pagati.');
    // con la busta del mese le righe non compaiono
    await lavoro(page, {}, { maternita: giorniDa('2026-11-02', '2026-11-06') });
    await page.evaluate(() => { D().buste = D().buste || {}; D().buste['lt|2026-11'] = { id: 'lt|2026-11', lid: 'lt', mese: '2026-11', lordo: '1800', netto: '1400', updatedAt: 1 }; changed(); });
    c = await scheda(page, '2026-11');
    await expect(c.locator('p', { hasText: 'Comprende' })).toHaveCount(0);
    expect(errori).toEqual([]);
  });
});

test.describe('24c.37 · privacy (03 t81 P5-P7, informativa B-D)', () => {
  test('P6: nessuna nota su infortunio e maternità nella finestra del turno e in Nuova attività; il congedo la ha', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await lavoro(page, {}, {}, 'turni');
    await page.evaluate(() => Stip15.apriTurno(['2026-12-02'], 'lt'));
    await page.locator('#tuNota').fill('testo di prova');
    await page.locator('#tuTipi [data-tut="infortunio"]').click(); await expect(page.locator('#tuNotaL')).toBeHidden();
    await page.locator('#tuTipi [data-tut="congedo"]').click(); await expect(page.locator('#tuNotaL')).toBeVisible();
    await page.locator('#tuTipi [data-tut="maternita"]').click(); await expect(page.locator('#tuNotaL')).toBeHidden();
    await page.locator('#tuTipi [data-tut="infortunio"]').click(); await page.click('#tuSave');
    expect(await page.evaluate(() => Object.values(D().turni).filter(t => t.tipo === 'infortunio').map(t => t.nota))).toEqual(['']);
    await page.evaluate(() => Stip15.apriTurno(['2026-12-04'], 'lt')); await page.locator('#tuNota').fill('testo di prova');
    await page.locator('#tuTipi [data-tut="maternita"]').click(); await page.click('#tuSave');
    expect(await page.evaluate(() => Object.values(D().turni).filter(t => t.tipo === 'maternita').map(t => t.nota))).toEqual(['']);
    await page.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); openEv(['2026-12-03']); const s = document.getElementById('secLav'); if (s && !s.open) s.open = true; });
    await page.locator('#evLav [data-lt="congedo"]').click(); await expect(page.locator('#evLav [data-lk="nota"]')).toBeVisible();
    for (const k of ['infortunio', 'maternita']) { await page.locator(`#evLav [data-lt="${k}"]`).click(); await expect(page.locator('#evLav [data-lk="nota"]')).toHaveCount(0); }
    expect(errori).toEqual([]);
  });
  test('P5: in Google Calendar infortunio e maternità sono «Assenza», senza note; con la scelta il loro nome; il congedo sempre col nome; P7 nessuna notifica', async ({ browser }) => {
    const calendar = new CalendarFinto();
    const { page, errori } = await telefono(browser, { calendar });
    await lavoro(page, {}, {}, 'turni');
    await page.evaluate(() => { const id = uid(); D().turni[id] = { id, lid: 'lt', data: '2026-12-07', tipo: 'infortunio', da: '', a: '', pausa: '', ore: '', nota: 'testo vecchio', updatedAt: 1 };
      const m = uid(); D().turni[m] = { id: m, lid: 'lt', data: '2026-12-08', tipo: 'maternita', da: '', a: '', pausa: '', ore: '', nota: 'nota vecchia', updatedAt: 1 };
      const c = uid(); D().turni[c] = { id: c, lid: 'lt', data: '2026-12-09', tipo: 'congedo', da: '', a: '', pausa: '', ore: '', nota: '', updatedAt: 1 }; changed(); });
    await page.click('nav [data-tab=pro]');
    for (const sel of ['details.fold:has(#gcalBody)', '#accCal']) if (await page.locator(sel).getAttribute('open') === null) await page.locator(sel + ' > summary').click();
    await page.click('#gcalOn'); await page.click('#gcSi');
    await expect(page.locator('#toast')).toContainText(/Google Calendar attivo/);
    const eventi = d => Object.values(calendar.cal).flatMap(c => Object.values(c.ev)).filter(e => (e.start.date || e.start.dateTime || '').startsWith(d));
    expect(eventi('2026-12-07').map(e => [e.summary, e.description])).toEqual([['Assenza · Lavoro Esempio', '']]);
    expect(eventi('2026-12-08').map(e => [e.summary, e.description])).toEqual([['Assenza · Lavoro Esempio', '']]);
    expect(eventi('2026-12-09').map(e => e.summary)).toEqual(['Congedo parentale · Lavoro Esempio']);
    expect(JSON.stringify(Object.values(calendar.cal))).not.toMatch(/Infortunio|Maternità|testo vecchio|nota vecchia/);
    await expect(page.locator('label.check', { has: page.locator('#gcalMal') })).toHaveText('Scrivi malattia, infortunio e maternità nel calendario Google');
    await page.locator('#gcalMal').click(); await page.getByRole('button', { name: 'Scrivi i nomi' }).click();
    await expect(page.locator('#toast')).toContainText('Calendario aggiornato');
    expect(eventi('2026-12-07')[0].summary).toBe('Infortunio · Lavoro Esempio');
    expect(eventi('2026-12-08')[0].summary).toBe('Maternità · Lavoro Esempio');
    expect(await page.evaluate(() => typeof Notification === 'undefined' ? 'nessuna' : Notification.permission)).not.toBe('granted');
    expect(errori).toEqual([]);
  });
  test('informativa: assenze, Google Calendar, data e versione', async ({ browser }) => {
    const { page } = await telefono(browser);
    const t = await page.evaluate(async () => (await (await fetch('privacy.html')).text()));
    expect(t).toContain('<li><b>Assenze</b>: se segni nel calendario giorni di ferie, permesso, ore recuperate dalla banca ore, <b>malattia</b>, <b>infortunio</b>, <b>maternità</b>, congedo parentale, cassa integrazione o lavoro chiuso, l’app li conserva per calcolare ore e stipendio. I giorni di malattia, infortunio e maternità possono rivelare dati sulla salute, per esempio una gravidanza: restano sul tuo dispositivo e nel tuo Drive e, se usi Google Calendar, lì compaiono solo come “Assenza” (vedi sotto).</li>');
    expect(t).toContain('i giorni di <b>malattia</b>, <b>infortunio</b> e <b>maternità</b> compaiono solo come “Assenza”, a meno che tu non scelga in Impostazioni → Account → Google Calendar di copiarli per esteso. Il tipo di rapporto non viene copiato. Importi,');
    expect(t).toContain('<i>Aggiornata il 10 dicembre 2026 (versione 24c.57)</i>');
    expect(await page.evaluate(() => APP_VERSIONE)).toBe('24c.62');
  });
});
