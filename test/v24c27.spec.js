// 24c.27 · D-213: «🔄 Rileggi le buste». Rilegge dal Drive (finto) le buste già caricate e scrive SOLO i campi vuoti;
// un campo già pieno non si tocca mai (D-117) e, se diverso, la busta va tra quelle da controllare. Solo buste inventate (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');
const { creaAlapagwin } = require('./helpers/busta-alapagwin');

async function telefono(browser) {
  const drive = new DriveFinto();
  const d = await nuovoDispositivo(browser, { drive, ora: '2026-12-01T10:00:00+01:00', telefono: true }); await accedi(d.page);
  await d.page.waitForFunction(() => window.Stip15 && Archivio.avviata); await dopoAvvio(d.page);
  const console_ = []; d.page.on('console', m => console_.push(m.text()));
  return Object.assign(d, { drive, console_ });
}
// mette nel Drive finto il PDF inventato di un mese e restituisce l'id
async function pdfSuDrive(d, periodo, varianti = {}) {
  const b64 = await creaAlapagwin(d.page, Object.assign({ periodo }, varianti));
  const id = d.drive.nuovoId(); d.drive.file[id] = { id, name: `Busta ${periodo}.pdf`, mimeType: 'application/pdf', corpo: Buffer.from(b64, 'base64'), mt: Date.now(), ct: Date.now() };
  return id;
}
// lavoro «la» a giornata con buste «vecchie» (solo i campi della 24c.21 o scritti a mano); b = [{mese, file, campi}]
async function conBuste(page, B) {
  await page.evaluate(B => { const l = Stip15.nuovoLavoro('turni'); Object.assign(l, { id: 'la', nome: 'Troupe Esempio', paga: { tipo: 'giornaliera', importo: '101.37', divisore: 168 }, dal: '2026-01-01', oreGiorno: '8' });
    D().lavori = { la: l }; D().turni = {}; D().buste = {};
    for (const b of B) D().buste['la|' + b.mese] = Object.assign({ lid: 'la', mese: b.mese, nomeFile: `busta-${b.mese}.pdf`, unitaFerie: 'giorni', unitaPerm: 'ore', lettura: { auto: ['lordo', 'netto'], manca: [] }, updatedAt: 1 },
      b.file ? { file: { id: b.file, link: 'https://drive.google.com/file/d/' + b.file } } : {}, b.campi);
    changed(); cur = '2026-10'; vaiA('dlav'); }, B);
}
const VECCHIA = { lordo: '1926.03', trattenute: '413.57', netto: '1512.46' };
const busta = (page, m) => page.evaluate(m => JSON.parse(JSON.stringify(D().buste['la|' + m])), m);
const apriSez = page => page.evaluate(() => document.querySelectorAll('#v-dlav details').forEach(x => { x.open = true; }));
const tocca = async (page, sel) => { await apriSez(page); await page.locator(sel).first().click(); };
const rileggi = async page => { await tocca(page, '#v-dlav [data-bpril="la"]'); await expect(page.locator('#bpRis')).toBeVisible({ timeout: 60000 }); };

test.describe('24c.27 · Rileggi le buste (D-213)', () => {
  test('pulsante solo con almeno una busta su Drive, nella pagina del lavoro e nell’archivio, alto 44 px', async ({ browser }) => {
    const d = await telefono(browser); const { page } = d;
    await conBuste(page, [{ mese: '2026-10', campi: VECCHIA }]);
    await expect(page.locator('#v-dlav [data-bpril]')).toHaveCount(0);
    const id = await pdfSuDrive(d, 'OTTOBRE 2026');
    await conBuste(page, [{ mese: '2026-10', file: id, campi: VECCHIA }]);
    await apriSez(page); const btn = page.locator('#v-dlav [data-bpril="la"]').first();
    await expect(btn).toHaveText('🔄 Rileggi le buste'); await expect(btn).toHaveClass(/ghost/);
    expect((await btn.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await tocca(page, '#v-dlav [data-bparch="la"]');
    await expect(page.locator('#bpArch [data-bpril="la"]')).toBeVisible();
  });

  test('scrive solo i campi vuoti; un campo scritto a mano resta e la busta è da controllare; senza file, file che non si apre; nessuna traccia del file', async ({ browser }) => {
    const d = await telefono(browser); const { page, errori } = d;
    const ott = await pdfSuDrive(d, 'OTTOBRE 2026'), set = await pdfSuDrive(d, 'SETTEMBRE 2026');
    await conBuste(page, [
      { mese: '2026-10', file: ott, campi: VECCHIA }, // vecchia: senza «Altri dati»
      { mese: '2026-09', file: set, campi: Object.assign({}, VECCHIA, { netto: '1498.37', irpefMese: '171.43' }) }, // netto e IRPEF scritti a mano, diversi
      { mese: '2026-08', campi: VECCHIA }, // senza file su Drive
      { mese: '2026-07', file: 'manca-su-drive', campi: VECCHIA }]); // file tolto da Drive
    const prima = { set: await busta(page, '2026-09'), ago: await busta(page, '2026-08'), lug: await busta(page, '2026-07') };
    await rileggi(page);
    const o = await busta(page, '2026-10');
    expect(o).toMatchObject({ irpefMese: '175.15', regDov: '328.13', regRata: '29.83', comDov: '73.81', p4: '2490.97', fondoMese: '19.26', tfrTot: '1987.36', imponibilePrev: '1926.03', contribLav: '182.2' });
    expect(o).toMatchObject(VECCHIA); expect(o.updatedAt).toBeGreaterThan(1);
    expect(o.daControllare).toEqual(expect.arrayContaining(['imponibilePrev', 'contribLav'])); // letti in automatico: da controllare, come al caricamento
    const s = await busta(page, '2026-09');
    expect(s.netto).toBe('1498.37'); expect(s.irpefMese).toBe('171.43'); expect(s.regDov).toBe('328.13'); // i suoi restano, i vuoti si riempiono
    expect(await busta(page, '2026-08')).toEqual(prima.ago); expect(await busta(page, '2026-07')).toEqual(prima.lug);
    const ris = page.locator('#bpRis');
    await expect(ris).toContainText('Ho riletto 2 buste: 2 aggiornate, 0 già complete.');
    await expect(ris).toContainText('1 busta ha numeri diversi da quelli salvati: controllala.');
    await expect(ris).toContainText('1 busta non ha il file su Drive: ricaricala a mano.');
    await expect(ris).toContainText('1 busta non si è potuta leggere.');
    await expect(ris.locator('[data-bped]')).toHaveText(['Settembre 2026']);
    await expect(ris).toContainText('Agosto 2026'); await expect(ris).toContainText('Luglio 2026');
    // nessuna traccia del file: niente in IndexedDB dei file in attesa, in localStorage, nella console
    const tracce = await page.evaluate(async () => { const ls = Object.keys(localStorage).map(k => localStorage.getItem(k) || '').join(' ');
      const n = await new Promise(ok => { const r = indexedDB.open('soldirini-file', 1); r.onupgradeneeded = () => r.result.createObjectStore('f');
        r.onsuccess = () => { const q = r.result.transaction('f').objectStore('f').count(); q.onsuccess = () => ok(q.result); }; });
      return { ls: /%PDF|JVBERi|ALAPAGWIN/.test(ls), file: n }; });
    expect(tracce).toEqual({ ls: false, file: 0 });
    expect(d.console_.some(t => /%PDF|ALAPAGWIN|NETTO|T\.F\.R/.test(t))).toBe(false);
    // la busta da controllare si apre con un tocco nella sua finestra
    await ris.locator('[data-bped]').click(); await expect(page.locator('#bpStep2')).toBeVisible();
    await expect(page.locator('#bp-netto')).toHaveValue(/1498[.,]37/);
    expect(errori).toEqual([]);
  });

  test('una busta già completa: niente cambia (calcoli uguali); la seconda volta tutte «già complete»', async ({ browser }) => {
    const d = await telefono(browser); const { page } = d;
    const ott = await pdfSuDrive(d, 'OTTOBRE 2026');
    await conBuste(page, [{ mese: '2026-10', file: ott, campi: VECCHIA }]);
    await rileggi(page); await page.click('#bpFine');
    const dopo1 = await busta(page, '2026-10');
    const stima = () => page.evaluate(() => JSON.stringify(StipCalc.stimaStipendio(D().lavori.la, '2026-12', { turni: [], buste: Object.values(D().buste), oggi: '2026-12-01' })));
    const s1 = await stima();
    await rileggi(page);
    await expect(page.locator('#bpRis')).toContainText('Ho riletto 1 busta: 0 aggiornate, 1 già completa.');
    await expect(page.locator('#bpRis')).not.toContainText('controllal');
    expect(await busta(page, '2026-10')).toEqual(dopo1); expect(await stima()).toBe(s1);
  });

  test('«Annulla» a metà: la prima busta aggiornata, le altre come prima', async ({ browser }) => {
    const d = await telefono(browser); const { page } = d;
    const ids = [];for (const p of ['LUGLIO 2026', 'AGOSTO 2026', 'SETTEMBRE 2026']) ids.push(await pdfSuDrive(d, p));
    await conBuste(page, [{ mese: '2026-07', file: ids[0], campi: VECCHIA }, { mese: '2026-08', file: ids[1], campi: VECCHIA }, { mese: '2026-09', file: ids[2], campi: VECCHIA }]);
    const prima = [await busta(page, '2026-08'), await busta(page, '2026-09')];
    await tocca(page, '#v-dlav [data-bpril="la"]');
    await expect(page.locator('#bpFase')).toHaveText('Rileggo la busta 1 di 3…'); await page.click('#bpAnnulla');
    await expect(page.locator('#bpRis')).toBeVisible({ timeout: 60000 });
    await expect(page.locator('#bpRis')).toContainText('Ho riletto 1 busta: 1 aggiornata, 0 già complete.');
    await expect(page.locator('#bpRis')).toContainText('Ti sei fermato alla busta 1 di 3: le altre restano come prima.');
    expect((await busta(page, '2026-07')).irpefMese).toBe('175.15');
    expect([await busta(page, '2026-08'), await busta(page, '2026-09')]).toEqual(prima);
  });

  test('senza connessione: il messaggio di sempre e nessun cambiamento', async ({ browser }) => {
    const d = await telefono(browser); const { page } = d;
    const ott = await pdfSuDrive(d, 'OTTOBRE 2026');
    await conBuste(page, [{ mese: '2026-10', file: ott, campi: VECCHIA }]);
    const prima = await busta(page, '2026-10');
    await page.context().setOffline(true);
    await tocca(page, '#v-dlav [data-bpril="la"]');
    await expect(page.locator('#toast')).toContainText('Serve la connessione e l’accesso con Google.');
    await expect(page.locator('#bpModal')).toBeHidden();
    expect(await busta(page, '2026-10')).toEqual(prima);
    await page.context().setOffline(false);
  });
});
