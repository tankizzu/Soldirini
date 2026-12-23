// 69 · altre spese da detrarre nel 730 (voci 1 e 2) e pagina «Per il 730»: prototipo approvato da Ste il 23/12/2026.
// Regole e casi di 04 (consegne/04-conferme-voci1-2-altre-spese.md), grafica di 02, condizioni di 03 (D12-1…D12-4).
// Solo dati inventati (D-089). Orologio fisso: venerdì 4 dicembre 2026.
const path = require('path');
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, accediEsistente, dopoAvvio, sincronizza } = require('./helpers/app');

globalThis.window = globalThis;
const SITO = process.env.SOLDIRINI_SITO || path.join(__dirname, '..', 'soldirini');
for (const f of ['numeri.js', 'stipcalc.js', 'pencalc.js', 'spesecalc.js', 'tassecalc.js', 'copiacalc.js']) require(path.join(SITO, f));
const SC = globalThis.StipCalc, TC = globalThis.TasseCalc, CC = globalThis.CopiaCalc;
const e = (tipo, imp, x = {}) => Object.assign({ id: tipo + imp, tipo, imp, mesi: 12, meta: false }, x);
const S = (R, lista, x = {}) => SC.stima730(Object.assign({ y: 2026, lavori: [{ tipo: 'dip', R }], altre: { lista, figli: 0, disabile: false } }, x));
const senza = (R, x = {}) => SC.stima730(Object.assign({ y: 2026, lavori: [{ tipo: 'dip', R }] }, x));
const r2 = n => Math.round(n * 100) / 100;

const OGGI = '2026-12-04T10:00:00+01:00';
async function telefono(browser, { drive = new DriveFinto(), tasse = null, paga = '1500', contesto } = {}) {
  const d = await nuovoDispositivo(browser, { drive, ora: OGGI, telefono: true, contesto });
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && Archivio.avviata); await dopoAvvio(d.page);
  await d.page.evaluate(({ tasse, paga }) => {
    D().lavori = {}; D().turni = {}; D().buste = {};
    const l = Stip15.nuovoLavoro('mensile'); Object.assign(l, { id: 'a', nome: 'Lavoro a', paga: { tipo: 'mensile', importo: paga, divisore: 168 }, dal: '2026-01-01', al: '' }); D().lavori.a = l;
    if (tasse) { const I = impost(); I.tasse = I.tasse || {}; I.tasse['2026'] = Object.assign({ altri: '', add: 2.5 }, tasse); }
    changed(); cur = '2026-12'; tab = 'tas'; render();
  }, { tasse, paga });
  return d;
}
const T26 = page => page.evaluate(() => JSON.parse(JSON.stringify(impost().tasse['2026'] || {})));
const apriAltre = page => page.evaluate(() => { document.querySelector('#detrBody [data-p7="altre"]').open = true; });
async function aggiungi(page, tipo, imp) { await page.click('[data-altranuova]'); await page.click(`[data-altipo="${tipo}"]`); if (imp) await page.fill('#altreImp', imp); }

test.describe('69 · conti (04)', () => {
  test('senza altre spese il conto è identico a prima, a tutti i redditi', () => {
    for (const R of [0, 6000, 9000, 14000, 17400, 28000, 50000, 90000, 150000, 210000]) {
      const a = senza(R), b = S(R, []); for (const k of ['R', 'lorda', 'netta', 'reg', 'com', 'ti', 'calcolato', 'detrazioni', 'cuneo']) expect(b[k], R + k).toEqual(a[k]);
    }
  });
  test('19% con i tetti di ogni voce: mutuo 4.000, nido 632, scuola 1.000, sport 210, mezzi 250, assicurazione 530, veterinario oltre 129,11 fino a 550', () => {
    const d = (x) => S(28000, [x]).altre.righe[0].detr;
    expect([d(e('mutuo', 5000, { quando: '21' })), d(e('mutuo', 5000, { quando: '21', meta: true })), d(e('nido', 900)), d(e('scuola', 1200)), d(e('sport', 400)), d(e('mezzi', 400)), d(e('assic', 800, { quando: '24' })), d(e('vet', 800)), d(e('vet', 100))])
      .toEqual([760, 380, 120.08, 190, 39.9, 47.5, 100.7, 79.97, 0]);
  });
  test('ogni figlio ha il suo tetto: due asili nido da 700 € danno 240,16 €', () => {
    expect(S(28000, [e('nido', 700), e('nido', 700, { id: 'b' })]).altre.tot).toBe(240.16);
  });
  test('la detrazione scende dalle tasse in modo uguale; oltre le tasse non si recupera', () => {
    const L = [e('scuola', 1000)]; expect(r2(senza(28000).netta - S(28000, L).netta)).toBe(190);
    const p = S(9000, [e('mutuo', 4000, { quando: '21' })]); expect(p.netta).toBe(0); expect(p.perso).toBeGreaterThan(0);
  });
  test('l’affitto oltre le tasse torna indietro (art. 16)', () => {
    const p = S(9000, [e('affitto', 0, { contratto: 'conc' })]);
    expect(p.altre.affitto).toBe(495.8); expect(p.altre.affRimborso).toBe(380.8); expect(r2(p.altre.affUsato + p.altre.affRimborso)).toBe(495.8);
  });
  test('sopra 75.000 € il limite: 90.000 €, senza figli e con figli', () => {
    const L = [e('uni', 6000), e('scuola', 1000), e('mutuo', 4000, { quando: '25' })];
    const zero = S(90000, L).altre, tre = S(90000, L, { altre: { lista: L, figli: 3, disabile: false } }).altre, dis = S(90000, L, { altre: { lista: L, figli: 1, disabile: true } }).altre;
    expect([zero.limite.max, zero.limite.fuori > 0, tre.limite.max, dis.limite.max]).toEqual([7000, true, 14000, 14000]);
    expect(S(75000, L).altre.limite).toBeFalsy();
    const vecchio = S(90000, [e('mutuo', 4000, { quando: '21' })]).altre; expect(vecchio.righe[0].detr).toBe(760); expect(vecchio.limite.tot).toBe(0);
  });
  test('anni prima: niente limite prima del 2025, scuola a 800 €', () => {
    const a = S(90000, [e('scuola', 1000), e('uni', 9000)], { y: 2024 }).altre; expect(a.limite).toBeFalsy(); expect(a.righe[0].detr).toBe(152);
  });
  test('menoTasse730: la cifra della pagina è l’effetto vero sul risultato', () => {
    const X = { dati: { y: 2026, lavori: [{ tipo: 'dip', R: 28000 }], altre: { lista: [e('scuola', 1000)], figli: 0, disabile: false }, sanitarie: { base: 1000 } } };
    const M = TC.menoTasse730(X); expect([M.meno, M.san, M.altre, M.perso, M.extra]).toEqual([355.47, 165.47, 190, 0, 0]);
  });
  test('03 D12-1: nella copia passano solo tipi, importi e scelte conosciuti', () => {
    const vuoti = () => ({ impost: {} }), copia = T => CC.pulisci({ impost: { updatedAt: 1, tasse: { 2026: T } } }, 1000, vuoti).impost.tasse[2026];
    expect(copia({ altre: [{ id: 'a', tipo: 'scuola', imp: 500, nome: 'Istituto X', nota: 'z' }, { id: 'b', tipo: 'altro', imp: 5 }, { id: 'c', tipo: 'uni', imp: -3 }, null, { id: 'd', tipo: 'affitto', contratto: 'libero', mesi: 40 }, { id: 'nome e cognome', tipo: 'scuola', imp: 9 }], figliCarico: 99, figliDis: 'si' }))
      .toEqual({ altre: [{ id: 'a', tipo: 'scuola', imp: 500 }, { id: 'd', tipo: 'affitto', imp: 0, contratto: 'libero', mesi: 12, meta: false }] });
    expect(copia({ altre: 'x', figliCarico: 2, figliDis: true })).toEqual({ altre: [], figliCarico: 2, figliDis: true });
  });
});

test.describe('69 · pagina e foglio', () => {
  test('la riga di Tasse apre la pagina; aggiungo la scuola; il tondo riporta a Tasse con la cifra aggiornata', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await expect(page.locator('#per730')).toHaveText('Per il 730 · 2026Nessuna'); await page.click('#per730');
    await expect(page.locator('#p7Tit')).toHaveText('Per il 730 · 2026'); await expect(page.locator('#p7Tot')).toHaveText('0,00 €');
    await expect(page.locator('#detrBody summary .st')).toHaveText(['Spese sanitarie', 'Altre spese da detrarre', 'Bonus casa a rate', 'Colf e badante', 'Familiari a carico', 'Assegno di mantenimento', 'NASpI', 'Fondo pensione']);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await page.click('#detrBody [data-p7="altre"] summary'); await page.click('[data-altranuova]');
    await expect(page.locator('#altreSave')).toBeDisabled();
    await page.click('[data-altipo="scuola"]'); await page.fill('#altreImp', '1.200,50');
    await expect(page.locator('#altreAnt')).toContainText('Detrazione stimata190,00 €');
    await page.click('#altreSave'); await expect(page.locator('#altreModal')).toBeHidden();
    await expect(page.locator('[data-altra]')).toHaveText('Scuola1.200,50 €, contano 1.000,00 €190,00 € ›');
    await expect(page.locator('#p7Tot')).toHaveText('190,00 €');
    await expect(page.locator('#detrBody [data-p7="altre"]')).toHaveAttribute('open', ''); // resta aperta dopo il salvataggio
    const L = (await T26(page)).altre; expect(L.map(x => Object.keys(x).sort())).toEqual([['id', 'imp', 'tipo']]);
    await page.waitForTimeout(500);
    await expect(page.locator('#tondoInd')).toHaveAttribute('aria-label', 'Torna a Tasse'); await page.click('#tondoInd');
    await expect(page.locator('#v-tas')).toBeVisible(); await expect(page.locator('#per730 .sum')).toHaveText('190,00 €');
    await expect(page.locator('#tasList details[data-fold="tas:730"]')).toContainText('Altre spese da detrarrescuola− 190,00 €');
    // da Tasse il tondo riporta ancora al Riepilogo
    expect(errori).toEqual([]);
  });
  test('Indietro del telefono: dalla pagina a Tasse; col foglio aperto chiude prima il foglio', async ({ browser }) => {
    const { page } = await telefono(browser); await page.click('#per730'); await apriAltre(page); await page.click('[data-altranuova]');
    await page.goBack(); await expect(page.locator('#altreModal')).toBeHidden(); await expect(page.locator('#v-detr')).toBeVisible();
    await page.goBack(); await expect(page.locator('#v-tas')).toBeVisible();
  });
  test('affitto: contratto, mesi, in due; il mutuo c’è una volta sola; si modifica e si toglie', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { paga: '1000' }); await page.click('#per730'); await apriAltre(page);
    await aggiungi(page, 'affitto'); await page.click('[data-alcontratto="conc"]'); { const b = await page.locator('[data-almesi="-1"]').boundingBox(); expect([b.width >= 44, b.height >= 44]).toEqual([true, true]); } await page.click('[data-almesi="-1"]'); await page.click('[data-almeta="1"]');
    await page.click('#altreSave'); await expect(page.locator('[data-altra]')).toContainText('Affitto di casacontratto concordato · 11 mesi · metà');
    await aggiungi(page, 'mutuo', '3000'); await expect(page.locator('#altreSave')).toBeDisabled(); await page.click('[data-alquando="21"]'); await page.click('#altreSave');
    await page.click('[data-altranuova]'); await expect(page.locator('[data-altipo="mutuo"]')).toHaveCount(0); await expect(page.locator('[data-altipo="affitto"]')).toHaveCount(0); await page.click('#altreClose');
    await page.locator('[data-altra]').nth(1).click(); await expect(page.locator('#altreTit')).toHaveText('Mutuo prima casa'); await expect(page.locator('#altreImp')).toHaveValue('3.000,00');
    await page.fill('#altreImp', '2000'); await page.click('#altreSave'); expect((await T26(page)).altre[1].imp).toBe(2000);
    await page.locator('[data-altra]').nth(1).click(); await page.click('#altreDel'); await page.locator('#dlgBtns button', { hasText: 'Togli' }).click();
    await expect(page.locator('[data-altra]')).toHaveCount(1); expect(errori).toEqual([]);
  });
  test('sopra 75.000 €: figli a carico e disabilità, solo numeri e sì/no; sotto non si chiede', async ({ browser }) => {
    const altre = [{ id: 'u', tipo: 'uni', imp: 9000 }];
    const { page } = await telefono(browser, { paga: '8000', tasse: { altre } }); await page.click('#per730'); await apriAltre(page);
    await expect(page.locator('#detrBody')).toContainText('contano al massimo 7.000,00 € di spese: 2.000,00 € restano fuori');
    await expect(page.locator('#detrBody')).toContainText('Rispondi solo sì o no: non serve dire quale figlio né quale disabilità.');
    await page.click('[data-altrefigli="1"]'); await expect(page.locator('#altreFigli')).toHaveText('1'); await expect(page.locator('#detrBody')).toContainText('9.800,00 €');
    await page.locator('#altreDis').check(); await expect(page.locator('#detrBody')).toContainText('14.000,00 €');
    await expect(page.locator('#toast')).toContainText('I dati sulla salute sono dati delicati: Soldirini ti consiglia una password per le copie.');
    const T = await T26(page); expect([T.figliCarico, T.figliDis]).toEqual([1, true]);
    const b = await telefono(browser, { tasse: { altre } }); await b.page.click('#per730'); await apriAltre(b.page); await expect(b.page.locator('#altreDis')).toHaveCount(0);
  });
  test('due telefoni: le altre spese passano con Drive', async ({ browser }) => {
    const drive = new DriveFinto(), A = await telefono(browser, { drive });
    await A.page.click('#per730'); await apriAltre(A.page); await aggiungi(A.page, 'nido', '900'); await A.page.click('#altreSave'); await sincronizza(A.page);
    const B = await nuovoDispositivo(browser, { drive, ora: OGGI, telefono: true }); await accediEsistente(B.page); await dopoAvvio(B.page);
    expect((await T26(B.page)).altre).toEqual((await T26(A.page)).altre); expect((await T26(B.page)).altre[0].imp).toBe(900);
  });
  for (const [w, tema] of [[320, 'light'], [390, 'dark'], [1200, 'light']]) test(`niente che esce dallo schermo a ${w} px (${tema}); l’ultima riga resta sopra il tondo`, async ({ browser }) => {
    const altre = [{ id: 'm', tipo: 'mutuo', imp: 3800, quando: '21', meta: false }, { id: 's', tipo: 'fuorisede', imp: 2600 }, { id: 'a', tipo: 'affitto', imp: 0, contratto: 'trasf', mesi: 12, meta: false }];
    const { page, errori } = await telefono(browser, { tasse: { altre, sanMano: '9000' } }); await page.setViewportSize({ width: w, height: 800 });
    await page.evaluate(t => { impost().tema = t; applyTema(); vai730(); document.querySelectorAll('#detrBody details').forEach(d => { d.open = true; }); }, tema);
    await page.evaluate(() => document.fonts.ready); await expect(page.locator('#tondoInd')).toBeVisible(); await page.waitForTimeout(700); // pagina e goccia ferme
    const v = await page.evaluate(() => { scrollTo(0, 1e6); const W = document.documentElement.clientWidth, u = document.querySelector('#detrBody details:last-of-type').getBoundingClientRect(), t = document.getElementById('tondoInd').getBoundingClientRect();
      return { fuori: [...document.querySelectorAll('#v-detr *')].filter(x => x.checkVisibility() && !x.closest('.vh') && x.getBoundingClientRect().right > W + 1).map(x => x.className || x.tagName), sopra: !t.height || u.bottom <= t.top }; });
    expect(v).toEqual({ fuori: [], sopra: true });
    if (process.env.FOTO) { await page.waitForTimeout(900); await page.screenshot({ path: `${process.env.FOTO}/p7-${w}-fondo.png` }); await page.evaluate(() => { document.querySelectorAll('#detrBody details').forEach((d, i) => { d.open = i === 1; }); scrollTo(0, 0); }); await page.waitForTimeout(300); await page.screenshot({ path: `${process.env.FOTO}/p7-${w}.png` });
      await page.click('[data-altranuova]'); await page.click('[data-altipo="nido"]'); await page.fill('#altreImp', '900'); await page.waitForTimeout(700); await page.screenshot({ path: `${process.env.FOTO}/p7-${w}-foglio.png` }); await page.click('#altreClose'); await page.waitForTimeout(500); await page.click('#tondoInd').catch(() => {}); await page.waitForTimeout(1500); await page.locator('#per730').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${process.env.FOTO}/p7-${w}-tasse.png` }); }
    expect(errori).toEqual([]);
  });
});
