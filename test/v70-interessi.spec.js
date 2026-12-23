// Voce 10 · interessi netti ricevuti (ok di Ste del 23/12/2026; piano report/10-interessi-risparmi-piano-2026-12-22.md,
// regole di 04 in consegne/04-conferme-voce10-interessi.md). Ogni interesse sta in un posto solo. Solo dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { nuovoDispositivo, sincronizza, accedi, accediEsistente } = require('./helpers/app');
const { DriveFinto } = require('./helpers/google-finto');

const OGGI = '2026-12-18T10:00:00+01:00';
// dicembre: 1.500 di entrata extra, 900 di uscita fissa, 200 messi da parte (600 nei risparmi in tutto) → Restano 400
async function apriRis(browser, opz = {}) {
  const d = await nuovoDispositivo(browser, { ora: OGGI, ...opz });
  await d.page.evaluate(() => { D().entrate = { 'v24|risposta': { risposta: 'no', updatedAt: 1 } }; impost().salvaToglie = true;
    D().entrateExtra = { base: { id: 'base', data: '2026-12-01', importo: 1500, tipo: 'altro', nota: '', created: 1, updatedAt: 1 } };
    D().spesePers = { s1: { id: 's1', data: '2026-12-02', importo: '900', cat: 'casa', nota: '', updatedAt: 1 } };
    D().risparmi = { 'mv:1': { data: '2026-10-05', importo: '150', updatedAt: 1 }, 'mv:2': { data: '2026-11-04', importo: '250', updatedAt: 1 }, 'mv:3': { data: '2026-12-03', importo: '200', updatedAt: 1 } };
    changed(); cur = '2026-12'; rieMode = 'mese'; vaiA('ris'); });
  return d;
}
const conti = page => page.evaluate(() => { const C = contiMese('2026-12');
  const ris = Risparmi.interessi().filter(x => x.dove === 'ris').reduce((a, x) => a + x.importo, 0);
  return { restano: C.rimanenti, ris: C.ris, tot: r2(Risparmi.totale() + ris) }; });
const sez = page => page.locator('#risBody > details[data-fold="ris:interessi"]');
const apriSez = page => page.evaluate(() => { const d = document.querySelector('#risBody > details[data-fold="ris:interessi"]'); d.open = true; });
async function segna(page, { fonte, imp, data, dove, nota }) {
  await apriSez(page); await page.click('#irNuovo');
  if (fonte) await page.click(`#irFonti [data-irf="${fonte}"]`);
  if (dove) await page.click(`#irDove [data-ird="${dove}"]`);
  await page.fill('#irImp', imp); if (data) await page.fill('#irData', data); if (nota) await page.fill('#irNota', nota);
  await page.click('#irSave'); await expect(page.locator('#irModal')).toBeHidden();
}
const muovi = (page, data, importo) => page.evaluate(([d, i]) => { D().risparmi['mv:x'] = { data: d, importo: i, updatedAt: Date.now() }; changed(); render(); }, [data, importo]);

test.describe('voce 10 · i quattro casi del piano', () => {
  test('conto deposito rimasto lì: il mese non cambia, i risparmi +12,40; poi prelevati: contano una volta sola', async ({ browser }) => {
    const { page, errori } = await apriRis(browser);
    expect(await conti(page)).toEqual({ restano: 400, ris: 200, tot: 600 });
    await expect(sez(page)).toContainText('Qui segni gli interessi del conto deposito');
    await segna(page, { imp: '12,40' });
    expect(await conti(page)).toEqual({ restano: 400, ris: 200, tot: 612.4 });
    await expect(sez(page).locator('summary .sum')).toHaveText('12,40 €');
    await expect(sez(page).locator('.irr')).toContainText('18 dicembre · rimasti nei risparmi');
    await page.evaluate(() => { [...document.querySelectorAll('#risBody details')].forEach(d => { d.open = true; }); });
    await expect(page.locator('#irAnd')).toContainText('12,40 €'); await expect(page.locator('#irTot')).toContainText('612,40 €');
    await muovi(page, '2026-12-15', '-12.4');
    expect(await conti(page)).toEqual({ restano: 412.4, ris: 187.6, tot: 600 });
    expect(errori).toEqual([]);
  });
  test('cedola BTP sul conto: Restano +35, risparmi fermi; poi messa da parte: Restano come prima, risparmi +35 una volta sola', async ({ browser }) => {
    const { page, errori } = await apriRis(browser);
    await segna(page, { fonte: 'btp', imp: '35', data: '2026-12-10', nota: 'cedola' });
    expect(await conti(page)).toEqual({ restano: 435, ris: 200, tot: 600 });
    const v = await page.evaluate(() => Object.values(D().entrateExtra).find(x => x.tipo === 'interessi'));
    expect(v).toMatchObject({ data: '2026-12-10', importo: 35, fonte: 'btp', nota: 'cedola' });
    await muovi(page, '2026-12-12', '35');
    expect(await conti(page)).toEqual({ restano: 400, ris: 235, tot: 635 });
    expect(errori).toEqual([]);
  });
});

test.describe('voce 10 · il foglio', () => {
  test('«Dove sono adesso» segue da dove arrivano finché non si sceglie; il mese nella scheda è quello del giorno', async ({ browser }) => {
    const { page } = await apriRis(browser);
    await apriSez(page); await page.click('#irNuovo');
    const on = page.locator('#irDove .on');
    await expect(on).toHaveAttribute('data-ird', 'ris');
    await page.click('[data-irf="fondo"]'); await expect(on).toHaveAttribute('data-ird', 'conto');
    await page.click('[data-irf="altro"]'); await expect(on).toHaveAttribute('data-ird', 'ris');
    await page.click('[data-ird="conto"]'); await page.click('[data-irf="deposito"]'); await expect(on).toHaveAttribute('data-ird', 'conto');
    await expect(page.locator('#irMese')).toHaveText('Si sommano ai soldi di dicembre');
    await page.fill('#irData', '2025-11-30'); await expect(page.locator('#irMese')).toHaveText('Si sommano ai soldi di novembre 2025');
  });
  test('importi vuoti, zero o a lettere e giorni futuri o vuoti: errore sotto il campo e niente nei dati', async ({ browser }) => {
    const { page } = await apriRis(browser);
    await apriSez(page); await page.click('#irNuovo');
    const prima = await page.evaluate(() => JSON.stringify([D().risparmi, D().entrateExtra]));
    for (const v of ['', '0', '0,001', 'abc', '-5']) { await page.fill('#irImp', v); await page.click('#irSave'); await expect(page.locator('#irImpErr')).toHaveText('Scrivi un importo più grande di 0.'); }
    await page.fill('#irImp', '10'); await expect(page.locator('#irImpErr')).toBeHidden();
    for (const g of ['2026-12-19', '']) { await page.fill('#irData', g); await page.click('#irSave'); await expect(page.locator('#irDataErr')).toHaveText('Scegli un giorno già passato.'); }
    expect(await page.evaluate(() => JSON.stringify([D().risparmi, D().entrateExtra]))).toBe(prima);
    await expect(page.locator('#irModal')).toBeVisible();
  });
  test('cambiare posto a una voce salvata: ne resta una sola, avanti e indietro, e niente va nel cestino', async ({ browser }) => {
    const { page } = await apriRis(browser);
    await segna(page, { imp: '1234,5', data: '2026-12-10' });
    await page.click('.irr'); await expect(page.locator('#irImp')).toHaveValue('1234,50');
    await page.click('[data-ird="conto"]'); await page.click('#irSave');
    expect(await page.evaluate(() => Risparmi.interessi().map(x => [x.dove, x.importo, x.fonte]))).toEqual([['conto', 1234.5, 'deposito']]);
    expect(await conti(page)).toEqual({ restano: 1634.5, ris: 200, tot: 600 });
    await page.click('.irr'); await page.click('[data-ird="ris"]'); await page.click('#irSave');
    expect(await page.evaluate(() => Risparmi.interessi().map(x => [x.dove, x.importo]))).toEqual([['ris', 1234.5]]);
    expect(await conti(page)).toEqual({ restano: 400, ris: 200, tot: 1834.5 });
    expect(await page.evaluate(() => cestino().altre.length)).toBe(0);
  });
  test('modificare senza cambiare posto tiene id, creazione, origine e mese in cui conta', async ({ browser }) => {
    const { page } = await apriRis(browser);
    await page.evaluate(() => { D().entrateExtra.k = { id: 'k', data: '2026-12-01', meseConto: '2026-11', importo: 20, tipo: 'interessi', fonte: 'btp', nota: '', origine: 'banca', created: 5, updatedAt: 5 }; changed(); render(); });
    await apriSez(page); await page.click('.irr'); await expect(page.locator('#irMese')).toHaveText('Si sommano ai soldi di novembre');
    await page.fill('#irImp', '21'); await page.click('#irSave');
    expect(await page.evaluate(() => D().entrateExtra.k)).toMatchObject({ meseConto: '2026-11', importo: 21, origine: 'banca', created: 5, fonte: 'btp' });
    await page.click('.irr'); await page.fill('#irData', '2026-12-02'); await page.click('#irSave');
    expect(await page.evaluate(() => D().entrateExtra.k.meseConto)).toBeUndefined();
  });
  test('eliminare: quelli sul conto vanno nel cestino e si ripristinano interi; quelli nei risparmi si tolgono', async ({ browser }) => {
    const { page } = await apriRis(browser);
    await segna(page, { fonte: 'btp', imp: '35', data: '2026-12-10' });
    const elimina = async () => { await page.click('.irr'); await page.click('#irDel'); await page.locator('.modal:not([hidden]) .btn.danger:visible', { hasText: 'Elimina' }).last().click(); await expect(page.locator('#irModal')).toBeHidden(); };
    await elimina(); expect(await conti(page)).toEqual({ restano: 400, ris: 200, tot: 600 });
    expect(await page.evaluate(() => { const c = cestino().altre; ripristina(c[0].x.id, 'x'); return [c.length, Risparmi.interessi().map(x => x.fonte)]; })).toEqual([1, ['btp']]);
    await page.evaluate(() => { D().entrateExtra = {}; changed(); render(); });
    await segna(page, { imp: '10' }); await elimina();
    expect(await page.evaluate(() => Risparmi.interessi().length)).toBe(0);
  });
  test('da Extra e dal giorno del Calendario «Modifica» apre il foglio degli interessi; Nuova attività ha il tipo «Interessi»', async ({ browser }) => {
    const { page } = await apriRis(browser);
    await segna(page, { fonte: 'fondo', imp: '8', data: '2026-12-10' });
    await page.evaluate(() => vaiA('ext'));
    await expect(page.locator('#v-ext .ir', { hasText: 'Interessi' })).toContainText('Fondi');
    await page.locator('#v-ext .ir', { hasText: 'Interessi' }).locator('[data-xe]').click();
    await expect(page.locator('#irModal')).toBeVisible(); await expect(page.locator('#xeModal')).toBeHidden(); await page.click('#irClose');
    await page.evaluate(() => { vaiA('cal'); apriGiorno('2026-12-10'); });
    await page.locator('#dayExtra [data-xe]').click(); await page.fill('#irImp', '9'); await page.click('#irSave');
    await expect(page.locator('#dayExtra')).toContainText('9,00 €');
    expect(await page.evaluate(() => EntrateExtra.TIPI.map(t => t[0]).filter(t => t !== 'assegno'))).toEqual(['restituzione', 'regalo', 'vendita', 'mantenimento', 'interessi', 'altro']); // «assegno» arriva con la voce 4; «altro» resta l'ultimo
    expect(await page.evaluate(() => [EntrateExtra.tipoDi('boh')[0], EntrateExtra.tipoDi()[0]])).toEqual(['altro', 'altro']);
  });
});

test.describe('voce 10 · dati', () => {
  test('voci rovinate arrivate da Drive: ignorate, e il testo non diventa HTML', async ({ browser }) => {
    const { page, errori } = await apriRis(browser);
    await page.evaluate(() => { Object.assign(D().risparmi, { 'in:1': null, 'in:2': { data: '2026-02-30', importo: '5' }, 'in:3': { data: '2026-12-01', importo: 'x' }, 'in:4': { data: '2027-01-01', importo: '5' },
      'in:5': { data: '2026-12-01', importo: '-5' }, 'in:6': { data: '2026-12-01', importo: '5', tipo: 'boh', nota: '<img src=x onerror=alert(1)>' } }); D().entrateExtra.z = { id: 'z', data: '2026-12-02', importo: 3, tipo: 'interessi', fonte: '<b>boh', updatedAt: 1 }; changed(); render(); });
    expect(await page.evaluate(() => Risparmi.interessi().map(x => [x.id, x.fonte]))).toEqual([['z', 'altro'], ['6', 'altro']]);
    expect(await page.evaluate(async () => (await (await fetch('privacy.html')).text()).includes('niente banca né numero di conto'))).toBe(true);
    expect(await page.locator('#risBody img').count()).toBe(0); expect(errori).toEqual([]);
  });
  test('pagina Tasse e «Per il 730» identici prima e dopo, con interessi in tutti e due i posti', async ({ browser }) => {
    const { page } = await apriRis(browser);
    await page.waitForFunction(() => window.Stip15);
    await page.evaluate(() => { const l = Stip15.nuovoLavoro('mensile'); Object.assign(l, { id: 'a', nome: 'Lavoro a', paga: { tipo: 'mensile', importo: '1500', divisore: 168 }, dal: '2026-01-01', al: '' }); D().lavori = { a: l };
      const I = impost(); I.tasse = I.tasse || {}; I.tasse['2026'] = Object.assign(tasseImp('2026'), { altri: '3000' }); changed(); });
    const tasse = () => page.evaluate(() => { cur = '2026-12'; tab = 'tas'; render(); return [document.querySelector('#tasList').textContent, JSON.stringify([occAnno('2026'), dati730('2026'), raccolta730('2026')])]; });
    const prima = await tasse(); expect(prima[0].length).toBeGreaterThan(200); expect(prima[0]).toContain('730');
    await page.evaluate(() => vaiA('ris'));
    await segna(page, { imp: '12,40' }); await segna(page, { fonte: 'btp', imp: '35' });
    expect(await tasse()).toEqual(prima);
  });
  test('copia e ripristino: gli interessi tornano uguali; ripristinando una copia di prima, spariscono', async ({ browser }) => {
    const { page } = await apriRis(browser);
    const r = await page.evaluate(async () => {
      const prima = JSON.stringify(D()); D().risparmi['in:a'] = { data: '2026-12-01', importo: '12.4', tipo: 'deposito', nota: 'x', updatedAt: 5 };
      D().entrateExtra.b = { id: 'b', data: '2026-12-01', importo: 35, tipo: 'interessi', fonte: 'btp', nota: '', created: 5, updatedAt: 5 };
      const foto = JSON.stringify(Risparmi.interessi()), con = JSON.stringify(D());
      const torna = t => { DB.data = CopiaCalc.conCancellate(CopiaCalc.pulisci(JSON.parse(t), Date.now(), emptyData), D(), Date.now()); return JSON.stringify(Risparmi.interessi()); };
      return [torna(con) === foto, torna(prima)]; });
    expect(r).toEqual([true, '[]']);
  });
  test('due telefoni: gli interessi arrivano dall’altra parte e lo spostamento non raddoppia', async ({ browser }) => {
    const drive = new DriveFinto();
    const A = await apriRis(browser, { drive }); await accedi(A.page);
    await segna(A.page, { imp: '12,40' }); await sincronizza(A.page);
    const B = await nuovoDispositivo(browser, { drive, ora: OGGI }); await accediEsistente(B.page); await sincronizza(B.page);
    const leggi = p => p.evaluate(() => Risparmi.interessi().map(x => [x.dove, x.importo]));
    expect(await leggi(B.page)).toEqual([['ris', 12.4]]);
    await B.page.clock.setFixedTime(new Date('2026-12-18T10:05:00+01:00'));
    await B.page.evaluate(() => { cur = '2026-12'; vaiA('ris'); }); await apriSez(B.page); await B.page.click('.irr'); await B.page.click('[data-ird="conto"]'); await B.page.click('#irSave');
    await sincronizza(B.page); await sincronizza(A.page);
    expect(await leggi(A.page)).toEqual([['conto', 12.4]]); expect(await leggi(B.page)).toEqual([['conto', 12.4]]);
  });
});
