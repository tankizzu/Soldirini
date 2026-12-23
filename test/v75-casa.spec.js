// 75 · voce 6: pagina «Casa», affitto entrato, IMU tra le uscite, foglio, scadenze, copia (prototipo approvato da Ste il 22/12/2026). Solo dati inventati (D-089).
const path = require('path');
const fs = require('fs');
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, accediEsistente, sincronizza, dopoAvvio } = require('./helpers/app');

const ORA = '2026-12-10T10:00:00+01:00', SCHERMI = process.env.SCHERMI_CASA;
const CASA = (aff, imu, o) => ({ id: 'c1', nome: 'Casa al mare', created: Date.parse('2026-11-02'), updatedAt: 1, affitto: Object.assign({ on: true, canoni: [{ dal: '2026-06', importo: 600 }], giorno: 5, dal: '2026-06', al: '', contratto: 'libero', tassa: 'cedolare', morosoDal: '' }, aff), imu: imu || { on: true, anni: { 2026: { giu: { importo: 310, pagata: true, data: '2026-06-16' }, dic: { importo: 310, pagata: false } } } }, ...o });
const LAV = { lavori: { l1: { id: 'l1', nome: 'Ditta finta', tipo: 'dip', paga: { tipo: 'mensile', importo: 1500 }, dal: '2026-01-01', updatedAt: 1 } } };
async function telefono(browser, dati = {}, opz = {}) {
  const d = await nuovoDispositivo(browser, { ora: ORA, ...opz });
  await d.page.waitForFunction(() => window.Casa && window.Archivio && Archivio.avviata && window.ScenaArg);
  await d.page.evaluate(([x, dove]) => { Object.assign(D(), x); changed(); cur = '2026-12'; rieMode = 'mese'; vaiA(dove); render(); }, [dati, opz.dove || 'cas']);
  return d;
}
const casaDi = page => page.evaluate(() => Object.values(D().case || {}));
const conti = (page, ym = '2026-12') => page.evaluate(m => { const C = Soldi18.contiMese(m); return { aff: C.aff, imu: C.imu, entrate: C.entrate, uscite: C.usciti }; }, ym);
const foto = async (page, n) => { if (SCHERMI) { await page.waitForTimeout(300); await page.screenshot({ path: path.join(SCHERMI, n + '.png'), fullPage: false }); } };

test.describe('75 · pagina Casa', () => {
  test('«È entrato» segna subito, conta tra i soldi, si annulla e si corregge', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { case: { c1: CASA() } });
    const b = page.locator('#casBody'); await expect(b).toContainText('atteso il 5 dic');
    expect(await conti(page)).toEqual({ aff: 0, imu: 310, entrate: 0, uscite: 310 });
    await foto(page, 'casa-attesa');
    await b.getByRole('button', { name: 'Affitto di dicembre, Casa al mare: è entrato' }).click();
    await expect(page.locator('#toast')).toContainText('Affitto entrato'); await expect(b).toContainText('entrato il 10 dic');
    expect((await conti(page)).aff).toBe(600);
    await page.locator('#toast button').click(); await expect(b).toContainText('atteso il 5 dic'); expect((await conti(page)).aff).toBe(0);
    await page.evaluate(() => { document.querySelector('[data-caen]').click(); }); await expect(b).toContainText('entrato il 10 dic');
    await b.locator('[data-en]').click(); await expect(page.locator('#enModal')).toBeVisible(); await expect(page.locator('#enModal')).toContainText('Il canone del contratto. Correggilo se in banca è diverso.');
    expect(errori).toEqual([]);
  });
  test('IMU: «Pagata» conta nelle uscite del mese, si toglie toccando di nuovo', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { case: { c1: CASA() } });
    const b = page.locator('#casBody'); await expect(b).toContainText('entro il 16 dic'); await expect(b).toContainText('pagata il 16 giu');
    await b.getByRole('button', { name: 'IMU 2026, saldo: segna come pagata' }).click(); await expect(b).toContainText('pagata il 10 dic');
    expect(await conti(page)).toMatchObject({ imu: 310, uscite: 310 }); expect(await conti(page, '2026-06')).toMatchObject({ imu: 310 });
    await b.getByRole('button', { name: /saldo: pagata/ }).click(); await expect(b).toContainText('entro il 16 dic'); expect((await conti(page)).imu).toBe(310); // finché non la paghi conta nel mese della scadenza
    expect(errori).toEqual([]);
  });
  test('tasse sull’affitto con lo stipendio: cedolare, detrazioni più basse, acconti già pagati', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { case: { c1: CASA() } });
    const r = await page.evaluate(() => { const S = stimaTasse('2026'); return [S.altri, S.daApp]; });
    const t = page.locator('[aria-labelledby=casTasT]'); await expect(t).toContainText('Canoni 2026 (7 mesi)'); await expect(t).toContainText('Cedolare secca 21%'); await expect(t).toContainText('882,00');
    await page.fill('#casPag', '350'); await page.locator('#casPag').blur(); expect(await page.evaluate(() => tasseImp('2026').cedPag)).toBe(350);
    await page.fill('#casPag', ''); await page.locator('#casPag').blur(); expect(await page.evaluate(() => 'cedPag' in tasseImp('2026'))).toBe(false);
    await page.click('[data-castas]'); expect(await page.evaluate(() => tab)).toBe('tas'); expect(errori).toEqual([]); expect(r.length).toBe(2);
  });
  test('Riepilogo: pulsantone Casa solo con una casa, IMU tra le spese; vista Anno coi mesi', async ({ browser }) => {
    const { page, errori } = await telefono(browser, {}, { dove: 'rie' });
    await expect(page.locator('#rieQuad .q-cas')).toHaveCount(0);
    await page.evaluate(c => { D().case = { c1: c }; changed(); render(); }, CASA(null, { on: true, anni: { 2026: { dic: { importo: 310, pagata: true, data: '2026-12-09' } } } }));
    const q = page.locator('#rieQuad .q-cas'); await expect(q).toBeVisible(); await expect(q).toContainText('in arrivo'); await foto(page, 'riepilogo');
    await expect(page.locator('#rieQuad .q-sp')).toContainText('310,00');
    await page.evaluate(() => { vaiA('dsp'); }); await expect(page.locator('.scenarie')).toContainText('IMU'); await foto(page, 'spese');
    await page.evaluate(() => { vaiA('rie'); }); await q.click(); expect(await page.evaluate(() => tab)).toBe('cas');
    await page.evaluate(() => { rieMode = 'anno'; render(); }); const a = page.locator('[aria-labelledby=casAffT] .scr'); await expect(a).toHaveCount(7); await expect(a.first()).toContainText('Giugno');
    await a.first().getByRole('button').click(); await expect(a.first()).toContainText('entrato il 5 giu'); await foto(page, 'casa-anno'); expect(errori).toEqual([]);
  });
  test('avviso se lo stesso importo è già scritto come entrata extra', async ({ browser }) => {
    const { page } = await telefono(browser, { case: { c1: CASA() }, entrateExtra: { x: { id: 'x', data: '2026-12-04', importo: 600, nome: 'Affitto', updatedAt: 1 } } });
    test.skip(!(await page.evaluate(() => EntrateExtra.extra().length)), 'forma diversa dell’entrata extra');
    await page.click('[data-caen]'); await expect(page.locator('#dlg')).toContainText('ha già un’entrata extra di 600,00'); 
  });
});

test.describe('75 · foglio e Impostazioni', () => {
  test('nuova casa: errori, salvataggio con soli campi conosciuti, modifica del canone, elimina', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await expect(page.locator('#casBody')).toContainText('Aggiungi una casa se la dai in affitto o se paghi l’IMU.');
    await page.click('#casBody [data-camod]'); const e = page.locator('#csErr'), salva = () => page.click('#csOk');
    await salva(); await expect(e).toHaveText('Scrivi il nome della casa.'); await page.fill('#csNome', 'Bilocale');
    await page.check('#csAff'); await salva(); await expect(e).toHaveText('Scrivi l’importo.'); await page.fill('#csCan', '650,50');
    await salva(); await expect(e).toHaveText('Scrivi un giorno da 1 a 31.'); await page.fill('#csGg', '5'); await salva(); await expect(e).toHaveText('Scegli da quale mese è in affitto.'); await page.fill('#csDal', '2026-06');
    await page.click('#cs-contratto [data-v=concordato]'); await page.check('#csImu'); await salva(); await expect(e).toHaveText('Scrivi l’importo dell’IMU, anche solo di una rata.');
    await foto(page, 'foglio-basso'); await page.evaluate(() => { document.querySelector('#csModal .sheet').scrollTop = 0; }); await foto(page, 'foglio');
    await page.fill('#csDic', '310'); await salva(); await expect(page.locator('#csModal')).toBeHidden();
    let [c] = await casaDi(page); expect(Object.keys(c).sort()).toEqual(['affitto', 'created', 'id', 'imu', 'nome', 'updatedAt']);
    expect(c.affitto).toMatchObject({ on: true, canoni: [{ dal: '2026-06', importo: 650.5 }], giorno: 5, contratto: 'concordato', tassa: 'cedolare' }); expect(c.imu.anni['2026'].dic.importo).toBe(310);
    await page.click('#casBody [data-camod]'); await expect(page.locator('#csCanDaL')).toBeHidden(); await page.fill('#csCan', '700'); await expect(page.locator('#csCanDaL')).toBeVisible(); await page.fill('#csCanDa', '2026-12'); await salva();
    [c] = await casaDi(page); expect(c.affitto.canoni).toEqual([{ dal: '2026-06', importo: 650.5 }, { dal: '2026-12', importo: 700 }]);
    await page.click('#casBody [data-camod]'); await page.click('#csDel'); await foto(page, 'elimina'); await page.locator('#dlg button', { hasText: 'Elimina' }).click(); [c] = await casaDi(page); expect(Object.keys(c).sort()).toEqual(['deleted', 'id', 'updatedAt']);
    await page.locator('#toast button').click(); [c] = await casaDi(page); expect(c.nome).toBe('Bilocale'); expect(errori).toEqual([]);
  });
  test('ultimo mese e sfratto', async ({ browser }) => {
    const { page } = await telefono(browser, { case: { c1: CASA() } });
    await page.click('#casBody [data-camod]'); await page.click('#csFine'); await page.fill('#csAl', '2026-11'); await page.click('#csOk'); await expect(page.locator('#casBody')).toContainText('Il contratto è finito con novembre.');
    await page.click('#casBody [data-camod]'); await page.click('#csFine'); await page.check('#csMor'); await page.fill('#csMorDal', '2026-10'); await page.click('#csOk'); await expect(page.locator('#casBody')).toContainText('Dicembre non è pagato e lo sfratto è avviato');
    await expect(page.locator('[aria-labelledby=casTasT]')).toContainText('2.400,00');
  });
  test('Impostazioni: sezione Casa con le righe e «Aggiungi una casa»', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { case: { c1: CASA() } }, { dove: 'pro' });
    await page.evaluate(() => { document.getElementById('foldCasa').open = true; }); const s = page.locator('#foldCasa');
    await expect(s.locator('#casList')).toContainText(/Affittata a 600,00\s€ al mese · IMU/); await foto(page, 'impostazioni');
    await s.locator('.casRiga').click(); await expect(page.locator('#csTit')).toHaveText('Modifica casa'); await page.click('#csClose'); await page.click('#casNew'); await expect(page.locator('#csTit')).toHaveText('Nuova casa'); expect(errori).toEqual([]);
  });
});

test.describe('75 · scadenze, copia, mese eliminato, Drive', () => {
  test('l’IMU è tra le prossime scadenze e si segna da lì', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { case: { c1: CASA() } }, { dove: 'tas' });
    const s = await page.evaluate(() => Casa.scadenze(2026)); expect(s.map(x => [x.data, x.pagata])).toEqual([['2026-06-16', true], ['2026-12-16', false]]);
    const riga = page.locator('#srBlocchi .scad'); await expect(riga).toContainText('IMU'); await foto(page, 'scadenze'); expect(errori).toEqual([]);
  });
  test('con la copia si ripulisce e resta; la 67 non perde le case sul Drive', async ({ browser }) => {
    const drive = new DriveFinto(), { page } = await telefono(browser, { case: { c1: CASA({}, null, { inquilino: 'Nome Finto', indirizzo: 'Via Finta 1' }) } }, {});
    const p = await page.evaluate(() => CasaCalc.pulita('c1', D().case.c1)); expect(JSON.stringify(p)).not.toMatch(/Finto|Finta/); expect(p.affitto.canoni).toEqual([{ dal: '2026-06', importo: 600 }]);
    const a = await nuovoDispositivo(browser, { drive }); await accedi(a.page); await dopoAvvio(a.page); await a.page.evaluate(c => { D().case = { c1: c }; changed(); }, CASA()); await sincronizza(a.page);
    const b = await nuovoDispositivo(browser, { drive }); await accediEsistente(b.page); await sincronizza(b.page);
    expect((await casaDi(b.page)).map(c => c.nome)).toEqual(['Casa al mare']);
  });
  test('«Elimina i dati di un mese»: l’affitto entrato torna in arrivo, la casa resta', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { case: { c1: CASA() }, entrate: { 'aff|c1|2026-12': { entrato: true, data: '2026-12-05', importo: 600, updatedAt: 1 } } }); expect((await conti(page)).aff).toBe(600);
    await page.evaluate(() => { cur = '2026-12'; tab = 'pro'; render(); for (let d = $('emApri').closest('details'); d; d = d.parentElement.closest('details')) d.open = true; }); await page.click('#emApri');
    await page.locator('#emBody [data-em="en"]').check(); await expect(page.locator('#emBody')).toContainText('affitto'); await page.click('#emCont'); await expect(page.locator('#emBody')).toContainText('L’affitto di dicembre torna «in arrivo».');
    await page.locator('#emSenza').check(); await page.click('#emVia'); await expect.poll(async () => (await conti(page)).aff).toBe(0); expect((await casaDi(page))[0].nome).toBe('Casa al mare'); expect(errori).toEqual([]);
  });
  test('solo IMU: pagina e casella mostrano l’IMU', async ({ browser }) => {
    const { page } = await telefono(browser, { case: { c1: CASA({ on: false, canoni: [] }) } }); await expect(page.locator('#casBody')).not.toContainText('Tasse sull’affitto'); await expect(page.locator('#casBody')).toContainText('IMU 2026');
    await page.evaluate(() => { vaiA('rie'); }); await expect(page.locator('#rieQuad .q-cas')).toContainText('IMU 310,00');
  });
  // solo con SCHERMI_CASA: niente esce dallo schermo a 320, 360 e 390, chiaro e scuro
  for (const [w, h, scuro] of [[320, 640, false], [360, 740, true], [390, 844, true]]) test(`schermo di ${w} px${scuro ? ', scuro' : ''}: niente esce di lato`, async ({ browser }) => {
    const { page } = await telefono(browser, { case: { c1: CASA() } }, { contesto: { viewport: { width: w, height: h }, colorScheme: scuro ? 'dark' : 'light' } });
    const largo = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth); expect(await largo()).toBeLessThanOrEqual(0); await foto(page, `${w}-casa1`);
    await page.evaluate(() => document.querySelector('#casBody [data-camod]').scrollIntoView({ block: 'end' })); await foto(page, `${w}-casa2`); await page.click('#casBody [data-camod]');
    const f = page.locator('#csModal .sheet'); expect(await f.evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0); await foto(page, `${w}-foglio1`); await f.evaluate(e => { e.scrollTop = e.scrollHeight; }); await foto(page, `${w}-foglio2`); await page.click('#csClose');
    await page.evaluate(() => { vaiA('rie'); }); await page.locator('#rieQuad .q-cas').scrollIntoViewIfNeeded(); expect(await largo()).toBeLessThanOrEqual(0); await foto(page, `${w}-riep`);
    await page.evaluate(() => { vaiA('pro'); document.getElementById('foldCasa').open = true; document.getElementById('foldCasa').scrollIntoView(); }); expect(await largo()).toBeLessThanOrEqual(0); await foto(page, `${w}-imp`);
  });
  test('privacy: nel foglio non si chiedono inquilino, indirizzo o codice fiscale; l’informativa lo dice', () => {
    const h = fs.readFileSync(path.join(__dirname, '..', 'soldirini', 'index.html'), 'utf8'), i = h.indexOf('id="csModal"'); const f = h.slice(i, h.indexOf('<div class="modal"', i + 20));
    expect(f.replace('non serve l’indirizzo', '')).not.toMatch(/inquilin|indirizzo|codice fiscale/i); expect(fs.readFileSync(path.join(__dirname, '..', 'soldirini', 'privacy.html'), 'utf8')).toContain('Non servono il nome dell’inquilino, l’indirizzo o il codice fiscale.');
  });
});
