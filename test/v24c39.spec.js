// 24c.39 · «Banca ore» nell'app (D-222 parte 7; testi di 02 t83 §1, requisiti di 03 t83 B1-B6). I conti sono in v24c39-calcoli.spec.js.
// Solo dati inventati (D-089). Orologio fisso: venerdì 4 dicembre 2026.
const { test, expect } = require('./helpers/prova');
const { DriveFinto, CalendarFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');

const OGGI = '2026-12-04T10:00:00+01:00';
async function telefono(browser, x = {}) {
  const d = await nuovoDispositivo(browser, Object.assign({ drive: new DriveFinto(), ora: OGGI, telefono: true }, x));
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && Archivio.avviata); await dopoAvvio(d.page); return d;
}
const SETT = '{"1":{"da":"09:00","a":"17:00","pausa":""},"2":{"da":"09:00","a":"17:00","pausa":""},"3":{"da":"09:00","a":"17:00","pausa":""},"4":{"da":"09:00","a":"17:00","pausa":""},"5":{"da":"09:00","a":"17:00","pausa":""}}';
// lavoro «lt» a orario fisso (8 ore al giorno), 1.680 € al mese con divisore 168 (10 €/ora), straordinario al 25%.
// giorni = [[tipo, data, ore]]: tipo 'stra' = il tipo «Straordinario» del lavoro, una categoria = il tipo del lavoro, altrimenti l'id fisso
async function lavoro(page, x = {}, giorni = []) {
  await page.evaluate(([x, sett, giorni]) => { const l = Stip15.nuovoLavoro('fisso'); l.pagaMese = 'stesso'; l.id = 'lt'; l.nome = 'Lavoro Esempio'; l.paga = { tipo: 'mensile', importo: '1680', divisore: 168 }; l.dal = '2026-01-01'; l.al = '';
    l.settimana = JSON.parse(sett); l.magg = { stra: '25' }; l.assPagate = { ferie: true, permessi: true, malattia: true, chiuso: false };
    Object.assign(l, x); D().lavori = { lt: l }; D().turni = {}; D().buste = {};
    for (const [k, data, ore, nota] of giorni) { const tipo = k === 'stra' ? l.tipi.find(t => t.aggiunta).id : (l.tipi.find(t => t.cat === k) || { id: k }).id;
      const id = uid(); D().turni[id] = { id, lid: 'lt', data, tipo, da: '', a: '', pausa: '', ore: ore == null ? '' : String(ore), nota: nota || '', updatedAt: 1 }; }
    changed(); tab = 'pro'; render(); }, [x, SETT, giorni]);
}
const chiudiTutto = page => page.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); document.body.classList.remove('noscroll'); });
const apriLav = async page => { await chiudiTutto(page); await page.evaluate(() => { tab = 'pro'; render(); document.querySelector('[data-lav="lt"]').click(); });
  for (const s of ['📋 Netto e contratto', '📈 Maggiorazioni', '🏖️ Ferie e permessi', 'Quando non lavori']) await page.locator('#lvModal details.fold > summary', { hasText: s }).click(); };
const dato = page => page.evaluate(() => JSON.parse(JSON.stringify(D().lavori.lt)));
const scheda = async (page, ym) => { await chiudiTutto(page); await page.evaluate(ym => { cur = ym; rieMode = 'mese'; tab = 'rie'; render(); vaiA('dlav');
  document.querySelectorAll('#rieLav details').forEach(d => { d.open = true; }); }, ym); return page.locator('#rieLav details.lavcard'); };
const chip = async (page, d = '2026-12-02') => { await chiudiTutto(page); await page.evaluate(d => Stip15.apriTurno([d], 'lt'), d); return page.locator('#tuTipi .chip').allTextContents(); };
const NOTE = { mese: 'Le ore di straordinario sono nella stima del mese in cui le fai.',
  banca: 'Le ore di straordinario non sono pagate subito: vanno nel tuo saldo della banca ore. Le usi come permesso o te le pagano più avanti.',
  magg: 'Le ore vanno nella banca ore; nella stima del mese c’è solo la maggiorazione. Scegli questa voce se la tua busta la paga a parte.' };

test.describe('24c.39 · la scelta nel lavoro (02 t83 §1.1, §1.3; decisione O)', () => {
  test('menu, frasi, frase dopo un cambio, ore non usate, codici fissi salvati; un lavoro mai toccato resta senza campo (D-117)', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await lavoro(page); await apriLav(page);
    await expect(page.locator('label', { has: page.locator('#lvBo') })).toContainText('Come ti pagano gli straordinari?');
    expect(await page.locator('#lvBo option').allTextContents()).toEqual(['Nel mese, in busta', 'In banca ore', 'In banca ore, con la maggiorazione in busta']);
    await expect(page.locator('#lvBo')).toHaveValue('mese'); await expect(page.locator('#lvBoN')).toHaveText(NOTE.mese);
    await expect(page.locator('#lvBoScadBox')).toBeHidden(); await expect(page.locator('#lvBoL')).toBeHidden();
    // salvare senza toccare: nessun campo nuovo
    await page.click('#lvSave'); expect((await dato(page)).bo).toBeUndefined();
    await apriLav(page);
    for (const m of ['banca', 'magg']) { await page.selectOption('#lvBo', m); await expect(page.locator('#lvBoN')).toHaveText(NOTE[m]); }
    await expect(page.locator('#lvBoCambio')).toHaveText('Con la nuova scelta la stima dei mesi senza busta è cambiata. I mesi con la busta restano quelli della busta.');
    await expect(page.locator('#lvBoScadBox')).toBeVisible(); await expect(page.locator('#lvBoL')).toBeVisible();
    expect(await page.locator('#lvBoScad option').allTextContents()).toEqual(['A gennaio, quelle dell’anno prima', 'Dopo un numero di mesi', 'Solo quando lo chiedo']);
    await expect(page.locator('#lvBoScadN')).toHaveText('Le ore rimaste a fine anno sono nella stima di gennaio. Alla fine del contratto le ore rimaste sono nella stima dell’ultimo mese (prov.).');
    await expect(page.locator('#lvBoMesiL')).toBeHidden();
    await page.selectOption('#lvBoScad', 'mesi'); await expect(page.locator('#lvBoMesiL')).toBeVisible();
    // errori alla perdita del fuoco; «Salva» porta al campo
    for (const v of ['0', '121', 'abc', '2,5']) { await page.fill('#lvBoMesi', v); await page.locator('#lvBoMesi').blur(); await expect(page.locator('#lvBoMesiE'), v).toHaveText('Scrivi un numero di mesi da 1 a 120.'); }
    await page.click('#lvSave'); await expect(page.locator('#lvModal')).toBeVisible(); await expect(page.locator('#lvBoMesi')).toBeFocused();
    await page.fill('#lvBoMesi', '24');
    for (const v of ['abc', '2001', '1,234']) { await page.fill('#lvBoIniz', v); await page.locator('#lvBoIniz').blur(); await expect(page.locator('#lvBoIE'), v).toBeVisible(); }
    await expect(page.locator('#lvBoIE')).toHaveText('Scrivi un numero di ore, per esempio 12,5.');
    await expect(page.locator('#lvBoIN')).toHaveText('Le trovi nella busta, alla voce della banca ore o delle ore accantonate. Se non le sai, lascia vuoto.');
    await page.fill('#lvBoIniz', '12,5'); await page.fill('#lvBoIM', '2026-11'); await expect(page.locator('#lvBoIE')).toBeHidden();
    await page.click('#lvSave'); await expect(page.locator('#lvModal')).toBeHidden();
    expect((await dato(page)).bo).toEqual({ modo: 'magg', scad: 'mesi', mesi: '24', iniz: '12,5', inizMese: '2026-11' });
    // riaperto: i valori salvati; tornare a «Nel mese, in busta» scrive il codice e tiene il resto
    await apriLav(page);
    await expect(page.locator('#lvBo')).toHaveValue('magg'); await expect(page.locator('#lvBoMesi')).toHaveValue('24'); await expect(page.locator('#lvBoIniz')).toHaveValue('12,5');
    await expect(page.locator('#lvBoCambio')).toHaveText('');
    await page.selectOption('#lvBo', 'mese'); await page.fill('#lvBoIniz', ''); await page.click('#lvSave');
    expect((await dato(page)).bo).toEqual({ modo: 'mese', scad: 'mesi', mesi: '24' });
    expect(errori).toEqual([]);
  });
  test('solo Dipendente e Apprendista; per gli altri la scelta è nascosta e il dato salvato resta (D-117)', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await lavoro(page, { bo: { modo: 'banca' } }); await apriLav(page);
    for (const [t, vis] of [['appr', true], ['dom', false], ['cococo', false], ['stag', false], ['sport', false], ['dip', true]]) {
      await page.selectOption('#lvTipo', t);
      await expect(page.locator('#lvBoBox'), t).toBeVisible({ visible: vis }); await expect(page.locator('#lvBoIBox'), t).toBeVisible({ visible: vis });
    }
    await page.selectOption('#lvTipo', 'dom'); await page.click('#lvSave');
    expect((await dato(page)).bo).toEqual({ modo: 'banca' });
    expect(errori).toEqual([]);
  });
  test('dati strani da Drive: la finestra si apre con i valori di partenza, nessun errore; il dato strano resta finché non si salva', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    for (const bo of ['xyz', 5, [], { modo: 'xyz', scad: 7, mesi: 'abc', iniz: 'NaN', inizMese: 'ieri', pag: 'x' }, { iniz: '1e9' }]) {
      await lavoro(page, { bo }, [['stra', '2026-11-10', 10]]); await apriLav(page);
      await expect(page.locator('#lvBo'), JSON.stringify(bo)).toHaveValue('mese'); await expect(page.locator('#lvBoScad')).toHaveValue('gen');
      await expect(page.locator('#lvBoIniz')).toHaveValue(''); await expect(page.locator('#lvBoMesi')).toHaveValue('');
      const c = await scheda(page, '2026-11');
      await expect(c.locator('.kv').filter({ has: page.locator('span', { hasText: /^Straordinari$/ }) })).toContainText('125,00 €');
      await expect(c).not.toContainText('Banca ore'); await expect(c).not.toContainText('NaN');
    }
    expect(errori).toEqual([]);
  });
});

test.describe('24c.39 · «Banca ore» nel calendario (02 t83 §1.4)', () => {
  test('nel menu subito dopo «Permesso» solo con la banca ore in uso e con Dipendente o Apprendista; anche in Nuova attività', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await lavoro(page);
    expect(await chip(page)).not.toContain('Banca ore');
    await lavoro(page, { bo: { modo: 'banca' } });
    let c = await chip(page);
    expect(c[c.indexOf('⏱️ Permesso') + 1]).toBe('Banca ore');
    await lavoro(page, { bo: { iniz: '4' } }); expect(await chip(page)).toContain('Banca ore'); // con «Nel mese, in busta» ma ore di partenza
    await lavoro(page, {}, [['bancaore', '2026-11-11', 8]]); expect(await chip(page)).toContain('Banca ore'); // un giorno già segnato
    await lavoro(page, { bo: { modo: 'banca' }, tipoRapporto: 'dom' }); expect(await chip(page)).not.toContain('Banca ore');
    await lavoro(page, { bo: { modo: 'banca' }, tipoRapporto: 'appr' }); expect(await chip(page)).toContain('Banca ore');
    await chiudiTutto(page);
    await page.evaluate(() => { openEv(['2026-12-02']); const s = document.getElementById('secLav'); if (s && !s.open) s.open = true; });
    expect(await page.locator('#evLav [data-lt]').allTextContents()).toContain('Banca ore');
    // i tipi scritti a mano non possono prendere la categoria (id fisso)
    const cat = await page.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); tab = 'pro'; render(); document.querySelector('[data-lav="lt"]').click();
      return [...document.querySelectorAll('#lvTipi select[data-k="cat"]')[0].options].map(o => o.value); });
    expect(cat).not.toContain('bancaore');
    expect(errori).toEqual([]);
  });
  test('finestra del turno: campo «Ore dalla banca ore» con le ore del giorno, errore, ore in parte salvate; nota libera', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await lavoro(page, { bo: { modo: 'banca' } });
    await chip(page, '2026-12-09'); await page.locator('#tuTipi [data-tut="bancaore"]').click();
    await expect(page.locator('#tuCassaLb')).toHaveText('Ore dalla banca ore');
    await expect(page.locator('#tuCassaN')).toHaveText('Se quel giorno hai lavorato in parte, scrivi solo le ore che prendi dalla banca ore.');
    await expect(page.locator('#tuCassaOre')).toHaveValue('8'); await expect(page.locator('#tuPeriodo')).toBeHidden(); await expect(page.locator('#tuNotaL')).toBeVisible();
    await page.fill('#tuCassaOre', '9'); await page.locator('#tuCassaOre').blur(); await expect(page.locator('#tuCassaE')).toHaveText('Scrivi un numero di ore da 0,5 a 8.');
    await page.click('#tuSave'); await expect(page.locator('#tuCassaOre')).toBeFocused();
    await page.fill('#tuCassaOre', '4'); await page.fill('#tuNota', 'nota di prova'); await page.click('#tuSave'); await expect(page.locator('#tuModal')).toBeHidden();
    expect(await page.evaluate(() => Object.values(D().turni).filter(t => !t.deleted).map(t => [t.data, t.tipo, t.ore, t.nota]))).toEqual([['2026-12-09', 'bancaore', '4', 'nota di prova']]);
    // a giornata intera il dato resta senza ore; la cassa ha ancora la sua etichetta
    await chip(page, '2026-12-10'); await page.locator('#tuTipi [data-tut="bancaore"]').click(); await page.click('#tuSave');
    expect(await page.evaluate(() => Object.values(D().turni).filter(t => !t.deleted && t.data === '2026-12-10').map(t => t.ore))).toEqual(['']);
    await chip(page, '2026-12-11'); await page.locator('#tuTipi [data-tut="cassa"]').click(); await expect(page.locator('#tuCassaLb')).toHaveText('Ore in cassa integrazione');
    // nel calendario: sigla Bo, testo --ink sul fondo dei permessi, il lettore dice il nome
    await chiudiTutto(page); await page.evaluate(() => { tab = 'cal'; cur = '2026-12'; render(); });
    const ev = page.locator('#grid [data-day="2026-12-10"] .ev.tu').first();
    await expect(ev.locator('.tus')).toHaveText('Bo'); await expect(ev.locator('.vh')).toHaveText('Lavoro Esempio, Banca ore');
    expect(await ev.evaluate(e => getComputedStyle(e).getPropertyValue('--c').trim())).toBe('#1c7ed6');
    expect(errori).toEqual([]);
  });
});

test.describe('24c.39 · pagina del lavoro (02 t83 §1.2, §1.3, §1.5, §1.6)', () => {
  test('«In banca ore»: riga dello straordinario, saldo, «Questo mese», ore usate, saldo sotto zero con «⚠ Controlla»', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await lavoro(page, { bo: { modo: 'banca' } }, [['stra', '2026-11-10', 10], ['stra', '2026-12-01', 2], ['bancaore', '2026-12-02', 8]]);
    let c = await scheda(page, '2026-11');
    await expect(c.locator('.kv').filter({ has: page.locator('span', { hasText: /^Straordinari$/ }) })).toHaveCount(0);
    await expect(c.locator('p', { hasText: 'banca ore' }).first()).toHaveText('Le 10 ore di straordinario di questo mese vanno nella banca ore: non sono nella stima.');
    await expect(c.locator('p', { hasText: 'Saldi:' })).toContainText('Banca ore: 10 ore');
    await expect(c.locator('p', { hasText: /^Questo mese:/ })).toHaveCount(0); // solo nel mese di oggi
    c = await scheda(page, '2026-12');
    await expect(c.locator('p', { hasText: 'Saldi:' })).toContainText('Banca ore: 4 ore');
    await expect(c.locator('p', { hasText: /^Questo mese:/ })).toHaveText('Questo mese: +2 ore di straordinario, −8 ore usate.');
    await expect(c.locator('.kv', { hasText: 'Assenze' })).toContainText('8 ore dalla banca ore');
    await expect(c.locator('[data-bopag]')).toHaveText('Segna ore pagate');
    await expect(c.locator('.warn', { hasText: 'Controlla' })).toHaveCount(0);
    await lavoro(page, { bo: { modo: 'banca' } }, [['stra', '2026-12-01', 1], ['bancaore', '2026-12-02', 4]]);
    c = await scheda(page, '2026-12');
    await expect(c.locator('p', { hasText: 'Saldi:' })).toContainText('Banca ore: −3 ore');
    await expect(c.locator('p.warn', { hasText: 'Controlla' })).toHaveText('⚠ Controlla: hai usato più ore di quelle nella banca ore. Controlla le ore usate o il saldo di partenza.');
    await expect(c.locator('p', { hasText: 'straordinario di questo mese' })).toHaveText('L’ora di straordinario di questo mese va nella banca ore: non è nella stima.');
    expect(errori).toEqual([]);
  });
  test('«con la maggiorazione in busta»: riga con l’importo; a gennaio le ore rimaste pagate; «Solo quando lo chiedo» con la frase della scadenza', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await lavoro(page, { bo: { modo: 'magg' } }, [['stra', '2026-11-10', 10]]);
    let c = await scheda(page, '2026-11');
    await expect(c.locator('.kv').filter({ has: page.locator('span', { hasText: /^Straordinari$/ }) })).toContainText('25,00 €');
    await expect(c.locator('p', { hasText: 'banca ore' }).first()).toHaveText('Le 10 ore di straordinario vanno nella banca ore; nella stima c’è la maggiorazione (25,00 €).');
    await lavoro(page, { bo: { modo: 'banca' } }, [['stra', '2026-11-10', 2]]);
    c = await scheda(page, '2027-01');
    await expect(c.locator('.kv', { hasText: 'Banca ore pagata' })).toContainText('25,00 €');
    await expect(c.locator('p', { hasText: 'Comprende 2 ore della banca ore' })).toHaveText('Comprende 2 ore della banca ore non usate, pagate a scadenza (25,00 €).');
    await expect(c.locator('p', { hasText: 'Saldi:' })).toContainText('Banca ore: 0 ore');
    await lavoro(page, { bo: { modo: 'banca', scad: 'mano' } }, [['stra', '2026-11-10', 2]]);
    c = await scheda(page, '2027-01');
    await expect(c.locator('.kv', { hasText: 'Banca ore pagata' })).toHaveCount(0);
    await expect(c.locator('p', { hasText: 'scadenza' })).toHaveText('Se il tuo contratto paga le ore non usate a una scadenza, segnale con «Segna ore pagate».');
    // fine del contratto: le ore rimaste nell'ultimo mese
    await lavoro(page, { bo: { modo: 'banca', scad: 'mano' }, al: '2026-12-31' }, [['stra', '2026-11-10', 6]]);
    c = await scheda(page, '2026-12');
    await expect(c.locator('p', { hasText: 'rimaste' })).toHaveText('Comprende le 6 ore rimaste nella banca ore (75,00 €), pagate con l’ultima busta.');
    // con la busta del mese le righe della stima non ci sono
    await lavoro(page, { bo: { modo: 'banca' } }, [['stra', '2026-11-10', 10]]);
    await page.evaluate(() => { D().buste['lt|2026-11'] = { id: 'lt|2026-11', lid: 'lt', mese: '2026-11', lordo: '1680', netto: '1300', updatedAt: 1 }; changed(); });
    c = await scheda(page, '2026-11');
    await expect(c.locator('p', { hasText: 'vanno nella banca ore' })).toHaveCount(0);
    expect(errori).toEqual([]);
  });
  test('«Segna ore pagate»: finestra, errori, ore salvate nel mese, riga e saldo; «Annulla» non cambia niente', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await lavoro(page, { bo: { modo: 'banca', scad: 'mano' } }, [['stra', '2026-11-10', 10]]);
    let c = await scheda(page, '2026-12');
    await c.locator('[data-bopag]').click();
    await expect(page.locator('#boModal')).toBeVisible(); await expect(page.locator('#boTit')).toHaveText('Ore della banca ore pagate in busta');
    await expect(page.locator('#boModal label')).toHaveText(['Quante ore', 'In quale mese']);
    await expect(page.locator('#boMese')).toHaveValue('2026-12'); await expect(page.locator('#boMese option:checked')).toHaveText('dicembre 2026');
    await expect(page.locator('#boModal p.muted')).toHaveText('Segna qui le ore che il datore di lavoro ti paga invece di fartele usare, per esempio a fine anno.');
    await expect(page.locator('#boModal .foot button')).toHaveText(['Annulla', 'Segna le ore']);
    await page.click('#boAnn'); await expect(page.locator('#boModal')).toBeHidden(); expect((await dato(page)).bo.pag).toBeUndefined();
    await c.locator('[data-bopag]').click();
    for (const v of ['', '0', '11', 'abc']) { await page.fill('#boOre', v); await page.click('#boOk'); await expect(page.locator('#boOreE'), v).toHaveText('Scrivi un numero di ore da 0,5 a 10.'); }
    await page.fill('#boOre', '4'); await page.click('#boOk'); await expect(page.locator('#boModal')).toBeHidden();
    await expect(page.locator('#toast')).toHaveText('Ore pagate segnate.');
    expect((await dato(page)).bo).toEqual({ modo: 'banca', scad: 'mano', pag: { '2026-12': '4' } });
    c = await scheda(page, '2026-12');
    await expect(c.locator('p', { hasText: 'Comprende 4 ore' })).toHaveText('Comprende 4 ore della banca ore pagate (50,00 €).');
    await expect(c.locator('p', { hasText: 'Saldi:' })).toContainText('Banca ore: 6 ore');
    // ancora nello stesso mese: si sommano, al massimo il saldo rimasto
    await c.locator('[data-bopag]').click(); await page.fill('#boOre', '7'); await page.click('#boOk'); await expect(page.locator('#boOreE')).toHaveText('Scrivi un numero di ore da 0,5 a 6.');
    await page.fill('#boOre', '1,5'); await page.click('#boOk');
    expect((await dato(page)).bo.pag).toEqual({ '2026-12': '5.5' });
    expect(errori).toEqual([]);
  });
});

test.describe('24c.39 · Google Calendar e informativa (03 t83 B3, riga 19)', () => {
  test('il giorno «Banca ore» col suo nome e la nota, senza saldo né importi', async ({ browser }) => {
    const calendar = new CalendarFinto();
    const { page, errori } = await telefono(browser, { calendar });
    await lavoro(page, { bo: { modo: 'banca' } }, [['stra', '2026-12-01', 10], ['bancaore', '2026-12-14', 4, 'nota di prova']]);
    await page.click('nav [data-tab=pro]');
    for (const sel of ['details.fold:has(#gcalBody)', '#accCal']) if (await page.locator(sel).getAttribute('open') === null) await page.locator(sel + ' > summary').click();
    await page.click('#gcalOn'); await page.click('#gcSi'); await expect(page.locator('#toast')).toContainText(/Google Calendar attivo/);
    const ev = Object.values(calendar.cal).flatMap(c => Object.values(c.ev)).filter(e => (e.start.date || e.start.dateTime || '').startsWith('2026-12-14'));
    // a orario fisso il giorno ha il lavoro e, a parte, le ore dalla banca ore (come un permesso di qualche ora)
    expect(ev.map(e => [e.summary, e.description])).toEqual([['Lavoro Esempio', ''], ['Banca ore (4 h)', 'nota di prova']]);
    expect(JSON.stringify(calendar.cal)).not.toMatch(/€|saldo|Saldo|Banca ore: /);
    expect(errori).toEqual([]);
  });
  test('informativa: «ore recuperate dalla banca ore» nella riga delle assenze, fuori dalla frase sulla salute; versione 24c.39', async ({ browser }) => {
    const { page } = await telefono(browser);
    const t = await page.evaluate(async () => (await (await fetch('privacy.html')).text()));
    expect(t).toContain('giorni di ferie, permesso, ore recuperate dalla banca ore, <b>malattia</b>, <b>infortunio</b>, <b>maternità</b>, congedo parentale, cassa integrazione o lavoro chiuso,');
    expect(t).toContain('I giorni di malattia, infortunio e maternità possono rivelare dati sulla salute');
    expect(t).toContain('(versione 67.2)'); // v27: informativa con le fatture; v26: partita IVA
  });
});
