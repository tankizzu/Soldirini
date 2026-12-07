// 24c.35b · Busta di novembre salvata senza un netto leggibile: il mese spariva da «In arrivo» senza avviso (paga a giornata,
// mese passato senza turni, quindi senza stima). Ora resta in «In arrivo» con «importo da scrivere». Solo dati inventati (D-089).
// Lettura: un «NETTO» dentro «IMP. FISCALE NETTO» (riquadro fiscale del mese sopra le voci) veniva preso per il netto in busta.
// Orologio fisso: giovedì 3 dicembre 2026.
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');
const { creaAlapagwin, leggiAlapagwin } = require('./helpers/busta-alapagwin');

const OGGI = '2026-12-03T10:00:00+01:00';
// busta inventata della forma ALAPAGWIN dell'ultimo contratto: periodo novembre, data di cessazione a dicembre, NETTO sotto l'etichetta
const NOV = { periodo: 'NOVEMBRE 2026', cessazione: '19/12/2026', malMatAliq: '2,22', malMat: '42,76', totTratt: '456,33', netto: '1.469,70', tfr: '', nettoSotto: true };
async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, telefono: true });
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && Archivio.avviata); await dopoAvvio(d.page); return d;
}
// lavoro «lg» a giornata (troupe), dal 3 novembre al 19 dicembre; turni solo a dicembre; buste = {mese: campi}
async function lavoro(page, buste = {}) {
  await page.evaluate(B => { const l = Stip15.nuovoLavoro('turni'); l.pagaMese = 'stesso'; l.id = 'lg'; l.nome = 'Troupe Esempio'; l.dal = '2026-11-03'; l.al = '2026-12-19';
    l.paga = { tipo: 'giornaliera', importo: '101.37', divisore: 8 }; D().lavori = { lg: l }; D().turni = {}; D().buste = {};
    const tipo = l.tipi.find(t => t.cat === 'lavoro').id;
    for (const g of ['2026-12-01', '2026-12-02']) { const id = uid(); D().turni[id] = { id, lid: 'lg', data: g, tipo, da: '09:00', a: '17:00', pausa: '', ore: '', nota: '', updatedAt: 1 }; }
    for (const [m, v] of Object.entries(B)) D().buste['lg|' + m] = Object.assign({ lid: 'lg', mese: m, deleted: false, updatedAt: 1 }, v);
    changed(); cur = '2026-12'; rieMode = 'mese'; tab = 'rie'; render(); vaiA('dlav'); }, buste);
}
const inArrivo = page => page.locator('#lavIn .ir');

test('busta di novembre caricata con la finestra e salvata senza netto: novembre resta in «In arrivo» con l’importo da scrivere', async ({ browser }) => {
  const { page, errori } = await telefono(browser); await lavoro(page);
  const b64 = await creaAlapagwin(page, NOV);
  await page.evaluate(() => document.querySelector('[data-bpnew="lg"]').click());
  await page.setInputFiles('#bpFile', { name: 'busta-novembre.pdf', mimeType: 'application/pdf', buffer: Buffer.from(b64, 'base64') });
  await expect(page.locator('#bpStep2')).toBeVisible();
  await expect(page.locator('#bpMese')).toHaveValue('2026-11'); await expect(page.locator('#bp-netto')).toHaveValue('1469.7');
  await page.locator('#bp-netto').fill(''); // il netto che manca (letto male o cancellato)
  await page.click('#bpSave'); await expect(page.locator('#bpModal')).toBeHidden();
  expect(await page.evaluate(() => [D().buste['lg|2026-11'].netto, D().buste['lg|2026-11'].lordo])).toEqual(['', '1926.03']);
  await page.evaluate(() => { render(); vaiA('dlav'); });
  const nov = inArrivo(page).filter({ hasText: 'Stipendio di novembre' });
  await expect(nov).toHaveCount(1);
  await expect(nov).toContainText('Troupe Esempio · importo da scrivere');
  await expect(inArrivo(page).filter({ hasText: 'Stipendio di dicembre' })).toContainText('stima');
  // «È entrato»: niente importo proposto, si scrive quello della banca
  await nov.locator('button').click();
  const m = page.locator('#enModal');
  await expect(m.locator('#enSub')).toHaveText('Troupe Esempio · busta di novembre');
  await expect(m.locator('#enImp')).toHaveValue(''); await expect(m.locator('#enImp')).toHaveAttribute('placeholder', 'scrivi quanto è entrato');
  await expect(m.locator('#enImpNota')).toHaveText('Nella busta salvata manca il netto: scrivi quanto è entrato in banca, oppure completa la busta.');
  await m.locator('#enImp').fill('1469,70'); await m.locator('#enData').fill('2026-12-02'); await m.locator('#enSave').click();
  expect(await page.evaluate(() => D().entrate['lav|lg|2026-11'])).toEqual(expect.objectContaining({ entrato: true, data: '2026-12-02', importo: 1469.7 }));
  await expect(inArrivo(page).filter({ hasText: 'Stipendio di novembre' })).toHaveCount(0);
  expect(errori).toEqual([]);
});

test('netto illeggibile salvato: stessa riga; la busta con il netto resta come prima; senza busta né turni novembre non c’è', async ({ browser }) => {
  const { page, errori } = await telefono(browser);
  await lavoro(page, { '2026-11': { lordo: '1926.03', trattenute: '', netto: 'x' } });
  await expect(inArrivo(page).filter({ hasText: 'Stipendio di novembre' })).toContainText('importo da scrivere');
  await lavoro(page, { '2026-11': { lordo: '1926.03', trattenute: '456.33', netto: '1469.7' } });
  const nov = inArrivo(page).filter({ hasText: 'Stipendio di novembre' });
  await expect(nov).toContainText('1.469,70 €'); await expect(nov).not.toContainText('importo da scrivere');
  await lavoro(page, {});
  await expect(inArrivo(page).filter({ hasText: 'Stipendio di novembre' })).toHaveCount(0);
  await expect(inArrivo(page).filter({ hasText: 'Stipendio di dicembre' })).toHaveCount(1);
  expect(errori).toEqual([]);
});

test('la riga di stato del mese dice che manca il netto', async ({ browser }) => {
  const { page } = await telefono(browser);
  await lavoro(page, { '2026-11': { lordo: '1926.03', trattenute: '456.33', netto: '' } });
  expect(await page.evaluate(() => Entrate.voce('lav|lg|2026-11').pr)).toEqual({ imp: null, fonte: 'busta', lordo: null });
  expect(await page.evaluate(() => { const d = document.createElement('div'); d.innerHTML = Entrate.rigaStato('lav|lg|2026-11'); return d.querySelector('small').textContent; })).toBe('Busta ✓ · scrivi il netto');
});

// forma annotata da 00 sulla busta vera: totali senza etichetta, MAL/MAT e voci C/AZIENDA nelle colonne centrali, IBAN sotto il NETTO,
// riquadro fiscale del mese sopra le voci, ogni parola un pezzo di testo a sé
const VERA = Object.assign({}, NOV, { formaVera: true, fiscaleInAlto: true, paroleSeparate: true });
test('lettura: il NETTO di «IMP. FISCALE NETTO» in alto non è il netto in busta', async ({ browser }) => {
  const { page, errori } = await telefono(browser);
  for (const v of [VERA, Object.assign({}, VERA, { paroleSeparate: false }), Object.assign({}, VERA, { fiscaleInAlto: false }), NOV]) {
    const r = await leggiAlapagwin(page, v);
    expect([r.mese, r.lordo, r.trattenute, r.netto, r.contribLav]).toEqual(['2026-11', 1926.03, 456.33, 1469.7, 182.2]);
  }
  // la finestra propone il netto giusto e novembre arriva in «In arrivo» con quello
  await lavoro(page); const b64 = await creaAlapagwin(page, VERA);
  await page.evaluate(() => document.querySelector('[data-bpnew="lg"]').click());
  await page.setInputFiles('#bpFile', { name: 'busta-novembre.pdf', mimeType: 'application/pdf', buffer: Buffer.from(b64, 'base64') });
  await expect(page.locator('#bp-netto')).toHaveValue('1469.7'); await expect(page.locator('#bp-trattenute')).toHaveValue('456.33');
  await page.click('#bpSave'); await expect(page.locator('#bpModal')).toBeHidden();
  await page.evaluate(() => { render(); vaiA('dlav'); });
  await expect(inArrivo(page).filter({ hasText: 'Stipendio di novembre' })).toContainText('1.469,70 €');
  expect(errori).toEqual([]);
});
