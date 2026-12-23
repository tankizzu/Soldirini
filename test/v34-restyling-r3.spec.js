// 34 · Restyling R3 di 02 (consegne/02-restyling-2026-12-10.md §2.4 Calendario con D3, §2.5 Nuova attività; piano C1-C5, N1-N5 e revisione di 02).
// Solo aspetto e tocchi: i dati e i conti sono quelli di sempre. Prove del §7: tocchi ≥ 44 px, «Riduci movimento», niente scorrimento
// orizzontale a 375 e 390 px, lettore di schermo. Orologio fisso al 12/12/2026, telefono 390 × 844, dati inventati.
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo } = require('./helpers/app');

const OGGI = '2026-12-12T10:00:00+01:00';
const MUOVE = { reducedMotion: 'no-preference' };
async function telefono(browser, contesto) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, contesto });
  await d.page.waitForFunction(() => window.Entrate && window.Stip15 && window.Archivio && Archivio.avviata && window.IconaQ);
  await d.page.evaluate(() => {
    const l = Stip15.nuovoLavoro('fisso'); l.id = 'lx'; l.nome = 'Ditta Esempio'; l.dal = '2026-11-01'; l.paga = { tipo: 'mensile', importo: '1800', divisore: 168 };
    for (const g of [1, 2, 3, 4, 5]) l.settimana[g] = { da: '09:00', a: '17:00', pausa: '60' };
    D().lavori = { lx: l }; D().buste = {};
    D().spesePers = { s1: { id: 's1', data: '2026-12-02', importo: 48, cat: 'spesa', nota: 'Spesa inventata', created: 1, updatedAt: 1 },
      s2: { id: 's2', data: '2026-12-02', importo: 2.5, cat: 'bar', nota: '', created: 2, updatedAt: 2 } };
    const p = nuovoProgetto(); p.id = 'pq'; p.nome = 'Squadra Esempio'; p.ore.attivo = true; D().progetti = { pq: p };
    D().eventi = { e1: { id: 'e1', pid: 'pq', data: '2026-12-04', tipo: 'altro', titolo: 'Allenamento', ore: true, fasce: [{ da: '18:00', a: '20:00' }], rimborso: false, spese: [], created: 1, updatedAt: 1 } };
    D().entrate = { 'v24|risposta': { risposta: 'no', updatedAt: 1 } };
    changed(); cur = '2026-12'; selDay = '2026-12-12'; vaiA('cal'); scrollTo(0, 0);
  });
  return d;
}
const giorno = (page, d) => page.locator(`#grid [data-day="${d}"]`);
const box = (page, sel) => page.locator(sel).first().evaluate(e => { const r = e.getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right, w: r.width, h: r.height }; });
const riquadro = (page, id) => page.locator(`#evCosa [data-cosa="${id}"]`);
const accesi = page => page.locator('#evCosa [aria-pressed="true"]').evaluateAll(b => b.map(x => x.dataset.cosa));
const visibili = page => page.locator('#evModal details.sez').evaluateAll(s => s.filter(x => !x.hidden && x.getBoundingClientRect().height > 0).map(x => x.id));

test.describe('34 · Calendario (§2.4, D3)', () => {
  test('un tocco sceglie subito il giorno e cambia il resoconto, senza aprire finestre', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await expect(page.locator('#calGiornoT')).toHaveText('Oggi, sabato 12 dicembre');
    await giorno(page, '2026-12-09').click();
    // subito, senza aspettare i 270 ms del doppio tocco
    await expect(page.locator('#calGiornoT')).toHaveText('Mercoledì 9 dicembre');
    await expect(giorno(page, '2026-12-09')).toHaveClass(/\bsel\b/);
    await page.waitForTimeout(400);
    await expect(page.locator('#dayModal')).toBeHidden(); await expect(page.locator('#evModal')).toBeHidden();
    // due tocchi lontani nel tempo sono due scelte, non un doppio tocco
    await giorno(page, '2026-12-10').click(); await page.waitForTimeout(350); await giorno(page, '2026-12-10').click(); await page.waitForTimeout(350);
    await expect(page.locator('#evModal')).toBeHidden(); await expect(page.locator('#calGiornoT')).toHaveText('Giovedì 10 dicembre');
    // un tocco su un giorno e uno subito su un altro: due scelte
    await giorno(page, '2026-12-14').click(); await giorno(page, '2026-12-15').click(); await page.waitForTimeout(350);
    await expect(page.locator('#evModal')).toBeHidden(); await expect(page.locator('#calGiornoT')).toHaveText('Martedì 15 dicembre');
    expect(errori).toEqual([]);
  });

  test('due tocchi sullo stesso giorno aprono «Nuova attività» su quel giorno, con nessun riquadro acceso', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await giorno(page, '2026-12-09').dblclick();
    await expect(page.locator('#evModal')).toBeVisible(); await expect(page.locator('#evTitle')).toHaveText('Nuovo per mercoledì 9 dicembre'); // 62 (tela): il giorno è il titolo
    await expect(page.locator('#evGiornoT')).toHaveText('Nuovo per mercoledì 9 dicembre'); await expect(page.locator('#evDate')).toHaveValue('2026-12-09');
    expect(await accesi(page)).toEqual(['secSpese']); expect(await visibili(page)).toEqual(['secSpese']); // 62 (02): accesa solo Spesa
    await expect(page.locator('#dayModal')).toBeHidden();
    expect(errori).toEqual([]);
  });

  test('tenere premuto seleziona più giorni; trascinare non seleziona', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const c = await box(page, '#grid [data-day="2026-12-09"]');
    await page.mouse.move(c.l + c.w / 2, c.t + c.h / 2); await page.mouse.down(); await page.waitForTimeout(650); await page.mouse.up();
    expect(await page.evaluate(() => [multi, [...selected]])).toEqual([true, ['2026-12-09']]);
    await expect(page.locator('#calGiorno')).toBeHidden(); await expect(page.locator('#evModal')).toBeHidden();
    await giorno(page, '2026-12-10').click();
    expect(await page.evaluate(() => [...selected].sort())).toEqual(['2026-12-09', '2026-12-10']);
    await page.evaluate(() => esciMulti()); await expect(page.locator('#calGiorno')).toBeVisible();
    // il dito si sposta: niente selezione
    const d = await box(page, '#grid [data-day="2026-12-16"]');
    await page.mouse.move(d.l + d.w / 2, d.t + d.h / 2); await page.mouse.down(); await page.mouse.move(d.l + d.w / 2 + 30, d.t + d.h / 2 + 20, { steps: 4 });
    await page.waitForTimeout(650); await page.mouse.up();
    expect(await page.evaluate(() => multi)).toBe(false);
    expect(errori).toEqual([]);
  });

  test('lettore di schermo: il doppio tocco è il tocco normale; per aggiungere c’è il + (60, R6: «Aggiungi a questo giorno» tolto)', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const etichetta = await giorno(page, '2026-12-09').getAttribute('aria-label');
    await giorno(page, '2026-12-09').focus(); await page.keyboard.press('Enter');
    await expect(page.locator('#calGiornoT')).toHaveText('Mercoledì 9 dicembre'); await page.waitForTimeout(350);
    await expect(page.locator('#evModal')).toBeHidden();
    expect(await giorno(page, '2026-12-09').getAttribute('aria-label')).toBe(etichetta); // l'aria-label del giorno resta quello di sempre
    await expect(page.getByRole('button', { name: 'Aggiungi a questo giorno', exact: true })).toBeHidden();
    const agg = page.locator('.fab');
    await expect(agg).toBeVisible(); expect((await agg.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await expect(page.locator('#calGiorno')).toHaveAttribute('aria-labelledby', 'calGiornoT');
    await agg.click();
    await expect(page.locator('#evModal')).toBeVisible(); await expect(page.locator('#evDate')).toHaveValue('2026-12-09');
    expect(await accesi(page)).toEqual(['secSpese']); // 62 (02): accesa solo Spesa
    expect(errori).toEqual([]);
  });

  test('resoconto: titolo, «2 spese, in tutto …» (60, R6), righe, festa prima della riga delle attività, vuoto', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    // giorno con due spese: «Spesi» con il totale e le righe di sempre
    await giorno(page, '2026-12-02').click();
    await expect(page.locator('#calGiornoT')).toHaveText('Mercoledì 2 dicembre');
    await expect(page.locator('#calSpesi')).toBeVisible(); await expect(page.locator('#calSpesi')).toHaveText('2 spese, in tutto 50,50 €');
    await expect(page.locator('#calGiorno .sprow')).toHaveCount(2); await expect(page.locator('#calVuoto')).toBeHidden();
    // giorno con un'attività: la riga «… attività · … ore» resta, sotto il titolo, in --mut 13 px
    await giorno(page, '2026-12-04').click(); await expect(page.locator('#calGiornoT')).toHaveText('Venerdì 4 dicembre');
    await expect(page.locator('#calGiorno .evrow')).toHaveCount(1); await expect(page.locator('#calSpesi')).toBeHidden();
    const sum = page.locator('#calGiorno #daySum'); await expect(sum).toBeVisible(); await expect(sum).toContainText('2 ore');
    expect(await sum.evaluate(e => [getComputedStyle(e).fontSize, getComputedStyle(e).color === getComputedStyle(document.documentElement).getPropertyValue('--mut').trim() || getComputedStyle(e).color])).toEqual(['13px', expect.anything()]);
    expect((await box(page, '#calGiorno #daySum')).t).toBeGreaterThan((await box(page, '#calGiornoT')).b - 1);
    // festa: prima la festa, poi la riga delle attività
    await page.evaluate(() => { D().eventi.e2 = { id: 'e2', pid: 'pq', data: '2026-12-08', tipo: 'altro', titolo: 'Torneo', ore: true, fasce: [{ da: '10:00', a: '12:00' }], rimborso: false, spese: [], created: 3, updatedAt: 3 }; changed(); render(); });
    await giorno(page, '2026-12-08').click(); await expect(page.locator('#calGiornoT')).toHaveText('Martedì 8 dicembre');
    await expect(page.locator('#calGiorno #dayFesta')).toBeVisible();
    expect((await box(page, '#calGiorno #dayFesta')).b).toBeLessThanOrEqual((await box(page, '#calGiorno #daySum')).t + 1);
    // domenica senza niente: «Niente di segnato in questo giorno.», e il «Niente in questo giorno.» del lavoro non si ripete
    await giorno(page, '2026-12-13').click();
    await expect(page.locator('#calVuoto')).toBeVisible(); await expect(page.locator('#calVuoto')).toHaveText('Niente di segnato in questo giorno.');
    await expect(page.locator('#calGiorno .tubox > p.muted')).toBeHidden();
    // revisione R3 di 02: le scelte veloci sono in una riga «Cambia questo giorno · ferie, malattia, permesso…», chiusa all'arrivo
    const cambia = page.locator('#calGiorno details.cambia34');
    await expect(cambia).toHaveCount(1); await expect(cambia).not.toHaveAttribute('open', '');
    await expect(cambia.locator('summary .ct')).toHaveText('Cambia questo giorno'); await expect(cambia.locator('summary .cs')).toHaveText('ferie, malattia, permesso…');
    expect((await cambia.locator('summary').boundingBox()).height).toBeGreaterThanOrEqual(44);
    await expect(page.locator('#calGiorno .tuchips .chip').first()).toBeHidden();
    await cambia.locator('summary').click(); await expect(page.locator('#calGiorno .tuchips .chip').first()).toBeVisible();
    // un tocco su Ferie: il giorno la mostra nella riga, che resta apribile
    await page.locator('#calGiorno [data-tuq$="|ferie"], #calGiorno .tuchips .chip:has-text("Ferie")').first().click();
    await expect(page.locator('#calGiorno details.cambia34 .cs')).toContainText('Ferie');
    await expect(page.locator('#calGiorno details.cambia34')).not.toHaveAttribute('open', '');
    expect(errori).toEqual([]);
  });

  test('caselle alte 66 px; in fondo c’è posto per il + e la barra (gennaio 2027, che finisce di domenica)', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    for (const d of ['2026-12-01', '2026-12-12', '2026-12-31']) expect(Math.round((await box(page, `#grid [data-day="${d}"]`)).h)).toBe(66);
    await page.evaluate(() => { cur = '2027-01'; selDay = '2027-01-31'; render(); });
    await expect(page.locator('#calGiornoT')).toHaveText('Domenica 31 gennaio');
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(300);
    const fondo = await page.evaluate(() => { const r = $('calGiorno').getBoundingClientRect(), u = document.querySelector('#grid [data-day="2027-01-31"]').getBoundingClientRect();
      const piu = [...document.querySelectorAll('button')].find(b => b.offsetParent && getComputedStyle(b).position === 'fixed' && b.textContent.trim() === '+'), bar = document.querySelector('nav.tabs,#tabs,.tabbar');
      return { res: r.bottom, ultima: u.bottom, piu: piu ? piu.getBoundingClientRect().top : innerHeight, bar: bar ? bar.getBoundingClientRect().top : innerHeight, pad: parseFloat(getComputedStyle(document.querySelector('main')).paddingBottom) }; }); // 68 (02 §1): lo spazio in fondo è di main (164 px), non più di #v-cal
    expect(fondo.pad).toBeGreaterThanOrEqual(148);
    expect(fondo.res).toBeLessThanOrEqual(fondo.piu); expect(fondo.res).toBeLessThanOrEqual(fondo.bar);
    expect(fondo.ultima).toBeLessThanOrEqual(fondo.piu);
    expect(errori).toEqual([]);
  });
});

test.describe('34 · Nuova attività (§2.5)', () => {
  test('giorno «‹ Oggi, sabato 12 dicembre ›»: le frecce spostano il giorno, il campo data resta', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => openEv(['2026-12-12']));
    await expect(page.locator('#evGiornoT')).toHaveText('Nuovo per sabato 12 dicembre'); await expect(page.locator('#evTitle')).toHaveText('Nuovo per sabato 12 dicembre'); // 62 (tela): il giorno è il titolo
    const avanti = page.getByRole('button', { name: 'Giorno dopo' }), indietro = page.getByRole('button', { name: 'Giorno prima' });
    for (const b of [avanti, indietro]) { const r = await b.boundingBox(); expect(r.height).toBeGreaterThanOrEqual(44); expect(r.width).toBeGreaterThanOrEqual(44); }
    await avanti.click(); await expect(page.locator('#evGiornoT')).toHaveText('Nuovo per domenica 13 dicembre'); await expect(page.locator('#evDate')).toHaveValue('2026-12-13');
    expect(await page.evaluate(() => md.dates)).toEqual(['2026-12-13']);
    await indietro.click(); await indietro.click(); await indietro.click(); await indietro.click(); await indietro.click(); await indietro.click(); await indietro.click(); await indietro.click(); await indietro.click(); await indietro.click(); await indietro.click();
    await expect(page.locator('#evGiornoT')).toHaveText('Nuovo per mercoledì 2 dicembre');
    // «Già segnato» segue il giorno
    await expect(page.locator('#evGiaT')).toHaveText('Già segnato:2 voci');
    // il campo data si apre toccando il testo: è sopra il testo, grande quanto lui
    const t = await box(page, '#evGiorno .gtx'), i = await box(page, '#evDate');
    expect(Math.abs(t.w - i.w) + Math.abs(t.h - i.h)).toBeLessThan(2);
    await page.locator('#evDate').fill('2027-01-05'); await expect(page.locator('#evGiornoT')).toHaveText('Nuovo per martedì 5 gennaio 2027');
    // più giorni: niente frecce, la riga di sempre
    await page.evaluate(() => { closeEv(); openEv(['2026-12-14', '2026-12-15', '2026-12-16']); });
    await expect(page.locator('#evGiorno')).toBeHidden(); await expect(page.locator('#evSub')).toHaveText('14, 15, 16 dicembre');
    expect(errori).toEqual([]);
  });

  test('«Già segnato: 2 voci» su una riga; «Modifica» apre l’elenco di sempre al suo posto', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => openEv(['2026-12-02']));
    await expect(page.locator('#evGiaT')).toHaveText('Già segnato:2 voci');
    await expect(page.locator('#evGia .rg').first()).toBeHidden();
    const m = page.locator('#evGiaApri'); expect((await m.boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect((await box(page, '#evGia')).h).toBeLessThan(80);
    await m.click(); await expect(page.locator('#evGia .rg')).toHaveCount(2); await expect(page.locator('#evGia .rg').first()).toBeVisible();
    await expect(m).toHaveCount(0); await expect(page.locator('#evGia .rg button').first()).toBeFocused();
    // a ogni apertura torna su una riga
    await page.evaluate(() => { closeEv(); openEv(['2026-12-02']); }); await expect(page.locator('#evGia .rg').first()).toBeHidden();
    expect(errori).toEqual([]);
  });

  test('«Cosa aggiungi?»: i riquadri si accendono e si spengono, i moduli si aprono nell’ordine della griglia', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => openEv(['2026-12-12']));
    // 62 (tela, scelte di 02): «Cosa aggiungi», quattro quadrati da 92 come i pulsantoni e la riga «Uscita fissa» sotto
    await expect(page.locator('#evCosaT')).toHaveText('Cosa aggiungi'); await expect(page.locator('#evCosa .cosasub')).toHaveCount(0);
    expect(await page.locator('#evCosa [data-cosa]').evaluateAll(b => b.map(x => x.textContent.trim()))).toEqual(['Spesa', 'Turno', 'Entrata', 'Progetti', 'Uscita fissa']);
    for (const b of await page.locator('#evCosa .cosaq').all()) { const r = await b.boundingBox(); expect(r.height).toBeGreaterThanOrEqual(92); }
    expect((await page.locator('#evCosa .cosar[data-cosa=secFix]').boundingBox()).height).toBeGreaterThanOrEqual(56);
    // due colonne
    const [a, b] = await Promise.all([box(page, '[data-cosa="secSpese"]'), box(page, '[data-cosa="secLav"]')]); expect(Math.abs(a.t - b.t)).toBeLessThan(1); expect(b.l).toBeGreaterThan(a.r);
    await expect(page.locator('#evAggiungi + p.muted')).toBeHidden();
    // accendo Entrata extra e poi Spese: i moduli sono nell'ordine della griglia, non in quello dei tocchi
    await riquadro(page, 'secExtra').click(); // Spesa è già accesa
    expect(await accesi(page)).toEqual(['secSpese', 'secExtra']); await expect(page.locator('#evSave')).toHaveText('Salva tutto'); expect(await visibili(page)).toEqual(['secSpese', 'secExtra']);
    await expect(riquadro(page, 'secSpese')).toHaveAttribute('aria-pressed', 'true');
    // acceso: bordo scuro di 2 px e la spunta (62, tela); gli spenti non sono sbiaditi
    await expect.poll(() => riquadro(page, 'secSpese').evaluate(e => { const s = getComputedStyle(e); return [s.borderTopWidth, s.borderTopColor, s.opacity]; })).toEqual(['2px', 'rgb(27, 28, 30)', '1']);
    await expect(riquadro(page, 'secSpese').locator('.qv')).toBeVisible(); await expect(riquadro(page, 'secLav').locator('.qv')).toBeHidden();
    expect(await riquadro(page, 'secLav').evaluate(e => getComputedStyle(e).opacity)).toBe('1');
    // ogni modulo ha il suo titolo, che non apre e non chiude
    await expect(page.locator('#secSpese > summary .st')).toBeVisible(); await page.locator('#secSpese > summary').click();
    expect(await visibili(page)).toEqual(['secSpese', 'secExtra']);
    // spengo Entrata extra: il modulo si chiude
    await riquadro(page, 'secExtra').click(); expect(await visibili(page)).toEqual(['secSpese']);
    await expect(riquadro(page, 'secExtra')).toHaveAttribute('aria-pressed', 'false'); await expect(page.locator('#evSave')).toHaveText('Salva la spesa');
    // più giorni: niente Entrata extra né Uscita fissa (come oggi)
    await page.evaluate(() => { closeEv(); openEv(['2026-12-14', '2026-12-15']); });
    expect(await page.locator('#evCosa [data-cosa]:visible').evaluateAll(b => b.map(x => x.dataset.cosa))).toEqual(['secSpese', 'secLav', 'secProg']);
    expect(await accesi(page)).toEqual(['secSpese']);
    expect(errori).toEqual([]);
  });

  test('spegnere un riquadro scritto chiede «Togliere quello che hai scritto in …?»; uno vuoto si spegne e basta; un solo Salva salva tutti i moduli accesi', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => openEv(['2026-12-12']));
    // vuoto: si spegne senza domande
    await riquadro(page, 'secLav').click(); await riquadro(page, 'secLav').click();
    await expect(page.locator('#dlg')).toBeHidden(); expect(await accesi(page)).toEqual(['secSpese']);
    await page.locator('#spPImp').fill('12,30');
    await riquadro(page, 'secExtra').click(); await page.locator('#evExImp').fill('40'); await page.locator('#evExNota').fill('Regalo inventato');
    // scritto: «Annulla» lo lascia acceso con quello che c'è scritto
    await riquadro(page, 'secSpese').click();
    await expect(page.locator('#dlgMsg')).toHaveText('Togliere quello che hai scritto in Spesa?');
    await expect(page.locator('#dlgBtns button:has-text("Togli")')).toHaveClass(/danger/);
    await page.click('#dlgBtns button:has-text("Annulla")');
    await expect(riquadro(page, 'secSpese')).toHaveAttribute('aria-pressed', 'true'); await expect(page.locator('#spPImp')).toHaveValue('12,30');
    // «Togli»: il modulo si svuota e si chiude; riaccendendolo è vuoto
    await riquadro(page, 'secSpese').click(); await page.click('#dlgBtns button:has-text("Togli")');
    await expect(page.locator('#secSpese')).toBeHidden(); await expect(riquadro(page, 'secSpese')).toHaveAttribute('aria-pressed', 'false');
    await riquadro(page, 'secSpese').click(); await expect(page.locator('#spPImp')).toHaveValue(''); await riquadro(page, 'secSpese').click();
    await expect(page.locator('#dlg')).toBeHidden();
    const s = page.locator('#evSave'); const r = await s.boundingBox(), sh = await box(page, '#evModal .sheet');
    expect(r.width).toBeGreaterThan(sh.w - 60); expect(r.height).toBeGreaterThanOrEqual(44);
    await s.click(); await expect(page.locator('#evModal')).toBeHidden();
    const dopo = await page.evaluate(() => ({ sp: Object.values(D().spesePers).filter(x => x.data === '2026-12-12' && !x.deleted).length,
      ex: (window.EntrateExtra?.delGiorno?.('2026-12-12') || []).map(x => x.importo) }));
    expect(dopo).toEqual({ sp: 0, ex: [40] });
    // spesa ed entrata accese insieme: un Salva le salva tutte e due
    await page.evaluate(() => openEv(['2026-12-11']));
    await page.locator('#spPImp').fill('7');
    await riquadro(page, 'secExtra').click(); await page.locator('#evExImp').fill('15');
    await page.locator('#evSave').click(); await expect(page.locator('#evModal')).toBeHidden();
    expect(await page.evaluate(() => [Object.values(D().spesePers).filter(x => x.data === '2026-12-11' && !x.deleted).map(x => x.importo), (EntrateExtra.delGiorno('2026-12-11') || []).map(x => x.importo)])).toEqual([[7], [15]]);
    expect(errori).toEqual([]);
  });

  test('errori: Spese accesa e vuota porta al campo con «Scrivi quanto hai speso.»; senza riquadri non c’è niente da salvare', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => openEv(['2026-12-12']));
    await riquadro(page, 'secSpese').click(); await expect(page.locator('#evSave')).toHaveText('Salva l’attività'); // 62: spengo Spesa, accesa di partenza
    await page.locator('#evSave').click();
    await expect(page.locator('#toast')).toHaveText('Non c’è niente da salvare: scegli cosa aggiungi e compilalo.');
    await riquadro(page, 'secSpese').click(); await page.evaluate(() => { $('toast').className = 'toast'; }); await page.locator('#evSave').click();
    // revisione R3 di 02: la frase sotto il campo (24c.54), non nel toast
    await expect(page.locator('#spPErr')).toHaveText('Scrivi quanto hai speso.'); await expect(page.locator('#spPErr')).toHaveAttribute('role', 'alert');
    await expect(page.locator('#toast')).not.toHaveClass(/show/);
    expect((await box(page, '#spPErr')).t).toBeGreaterThanOrEqual((await box(page, '#spPImp')).b - 1);
    await expect(page.locator('#spPImp')).toBeFocused(); await expect(page.locator('#spPImp')).toHaveClass(/campo-manca/);
    await page.locator('#spPImp').fill('3'); await expect(page.locator('#spPErr')).toBeHidden();
    // Entrata extra accesa con la nota ma senza importo: l'errore di sempre (24c.54), cursore nel campo
    await page.evaluate(() => { closeEv(); openEv(['2026-12-12']); });
    await riquadro(page, 'secExtra').click(); await page.locator('#evExNota').fill('Senza importo'); await page.locator('#evSave').click();
    await expect(page.locator('#evExErr')).toBeVisible(); await expect(page.locator('#evModal')).toBeVisible();
    expect(errori).toEqual([]);
  });

  test('spesa: «Quanto hai speso» grande con €, «Che spesa è?» a pastiglie senza emoji; da [+ Aggiungi spesa] è accesa solo Spese', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => openEv(['2026-12-12'])); // 62: Spesa è accesa di partenza
    const imp = page.locator('#spPImp');
    await expect(imp).toHaveAttribute('inputmode', 'decimal'); expect(await imp.evaluate(e => getComputedStyle(e).fontSize)).toBe('24px');
    await expect(page.getByLabel('Quanto hai speso')).toHaveCount(1);
    const eu = await box(page, '#evSpP .speur34 span'), ib = await box(page, '#spPImp'); expect(eu.r).toBeGreaterThan(ib.r - 40); expect(eu.r).toBeLessThanOrEqual(ib.r);
    await expect(page.locator('#spPCatsT')).toHaveText('Che spesa è?');
    const chip = page.locator('#spPCats [data-spc="spesa"]');
    await expect(chip.locator('.ce')).toBeHidden(); await expect(chip).toHaveText('🛒 Supermercato'); // l'emoji resta nel testo, nascosta
    await chip.click(); await expect(chip).toHaveAttribute('aria-pressed', 'true');
    const [bg, pri] = await chip.evaluate(e => [getComputedStyle(e).backgroundColor, (() => { const d = document.createElement('i'); d.style.color = 'var(--pri)'; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; })()]);
    expect(bg).toBe(pri);
    for (const c of await page.locator('#spPCats .chip').all()) expect((await c.boundingBox()).height).toBeGreaterThanOrEqual(44);
    // M8-a: dal Riepilogo
    await page.evaluate(() => { closeEv(); vaiA('rie'); });
    await page.evaluate(() => $('rieSpeseAddBtn').click());
    await expect(page.locator('#evModal')).toBeVisible(); await expect.poll(() => accesi(page)).toEqual(['secSpese']);
    expect(await visibili(page)).toEqual(['secSpese']);
    expect(errori).toEqual([]);
  });

  test('«Modifica attività» resta senza griglia', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => openEv([D().eventi.e1.data], clone(D().eventi.e1)));
    await expect(page.locator('#evTitle')).toHaveText('Modifica attività');
    await expect(page.locator('#evCosa')).toBeHidden(); await expect(page.locator('#secProg')).toBeVisible();
    expect(await page.evaluate(() => $('secProg').open)).toBe(true);
    await expect(page.locator('#secSpese')).toBeHidden(); await expect(page.locator('#secLav')).toBeHidden();
    // poi una nuova attività ha di nuovo la griglia, con Progetti spenta
    await page.evaluate(() => { closeEv(); openEv(['2026-12-12']); });
    await expect(page.locator('#evCosa')).toBeVisible(); await expect(page.locator('#secProg')).toBeHidden();
    expect(errori).toEqual([]);
  });
});

test.describe('34 · regole del §7', () => {
  for (const w of [375, 390]) for (const tema of ['light', 'dark']) test(`${w} px, tema ${tema === 'light' ? 'chiaro' : 'scuro'}: niente scorrimento orizzontale, tocchi ≥ 44 px`, async ({ browser }) => {
    const { page, errori } = await telefono(browser, { viewport: { width: w, height: 800 }, colorScheme: tema });
    const largo = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(await largo()).toBeLessThanOrEqual(0);
    await giorno(page, '2026-12-02').click(); expect(await largo()).toBeLessThanOrEqual(0);
    for (const b of await page.locator('#calGiorno button:visible').all()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await page.evaluate(() => openEv(['2026-12-02']));
    for (const id of ['secSpese', 'secLav', 'secProg', 'secExtra', 'secFix']) await riquadro(page, id).click();
    expect(await page.evaluate(() => { const s = document.querySelector('#evModal .sheet'); return s.scrollWidth - s.clientWidth; })).toBeLessThanOrEqual(0);
    for (const b of await page.locator('#evGiorno button, #evGia button, #evCosa button, #evClose, #evSave').all()) if (await b.isVisible()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect(errori).toEqual([]);
  });

  test('«Riduci movimento» spegne le animazioni del resoconto e dei moduli; senza, si vedono', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await giorno(page, '2026-12-09').click(); await expect(page.locator('#calGiornoCorpo')).not.toHaveClass(/apri34/);
    await page.evaluate(() => openEv(['2026-12-12'])); await riquadro(page, 'secSpese').click(); await riquadro(page, 'secSpese').click(); await expect(page.locator('#secSpese')).not.toHaveClass(/apri34/); // 62: spenta e riaccesa
    const d = await telefono(browser, MUOVE);
    await giorno(d.page, '2026-12-09').click(); await expect(d.page.locator('#calGiornoCorpo')).toHaveClass(/apri34/);
    await d.page.evaluate(() => openEv(['2026-12-12'])); await riquadro(d.page, 'secSpese').click(); await riquadro(d.page, 'secSpese').click(); await expect(d.page.locator('#secSpese')).toHaveClass(/apri34/);
    expect(errori).toEqual([]); expect(d.errori).toEqual([]);
  });
});
