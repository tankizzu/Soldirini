// 72 · voce 8: contributi INPS di colf e badanti pagati dalla famiglia (deduzione) e detrazione 19% della badante di una persona non
// autosufficiente. Regole di 04 (consegne/04-conferme-voce8-colf.md), privacy di 03 (CB-1…CB-8), prototipo approvato da Ste il 23/12/2026.
// Solo dati inventati (D-089). Orologio fisso: venerdì 4 dicembre 2026.
const path = require('path');
const fs = require('fs');
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, accediEsistente, dopoAvvio, sincronizza } = require('./helpers/app');

globalThis.window = globalThis;
const SITO = process.env.SOLDIRINI_SITO || path.join(__dirname, '..', 'soldirini');
for (const f of ['numeri.js', 'stipcalc.js', 'pencalc.js', 'spesecalc.js', 'tassecalc.js', 'copiacalc.js']) require(path.join(SITO, f));
const SC = globalThis.StipCalc, TC = globalThis.TasseCalc, CC = globalThis.CopiaCalc;
const r2 = n => Math.round(n * 100) / 100, dip = R => ({ lavori: [{ tipo: 'dip', R }] });
const dati = (d, colf, o = {}) => { const V = TC.per730({ colf }, null, o.fondo ? { ded: o.fondo } : null);
  return Object.assign({ y: 2026 }, d, { oneri: { fondo: V.fondo, colf: V.colf ? V.colf.ded : 0 }, badante: V.colf && V.colf.stip ? { spesa: V.colf.stip, altri: o.altri || 0 } : null }); };
const S = (d, colf, o) => SC.stima730(dati(d, colf, o));

test.describe('72 · conti (04)', () => {
  for (const [nome, R, c, tolti, detr, effetto] of [
    ['quota vuota: un quarto', 25063.56, { on: true, contr: 1180 }, 885, 0, -203.55],
    ['con la badante e il tetto dei contributi', 25063.56, { on: true, contr: 2080, quota: 520, bad: true, stip: 11400 }, 1549.37, 399, -755.36],
    ['reddito sopra 40.000: la badante non spetta', 45000, { on: true, contr: 2080, quota: 520, bad: true, stip: 11400 }, 1549.37, 0, -511.29],
    ['reddito 9.000: l’integrativo non si perde', 9000, { on: true, contr: 1180 }, 885, 0, -115],
    ['quota più alta dei contributi: non si toglie niente', 25063.56, { on: true, contr: 500, quota: 900 }, 0, 0, 0],
    ['quota zero', 25063.56, { on: true, contr: 500, quota: 0 }, 500, 0, -115],
    ['stipendio della badante sotto 2.100', 25063.56, { on: true, bad: true, stip: 1000 }, 0, 190, -190],
    ['niente tasse da togliere', 8000, { on: true, contr: 1180, bad: true, stip: 5000 }, 885, 399, 0]
  ]) test(nome, () => { const x = S(dip(R), c); expect([x.oneri.colf, x.badante.detr]).toEqual([tolti, detr]); expect(r2(x.risultato - S(dip(R)).risultato)).toBe(effetto); });
  test('limite di 40.000 €: 40.000,00 sì, 40.000,01 no; conta anche il reddito forfettario; i contributi non lo abbassano', () => {
    const c = { on: true, contr: 4000, bad: true, stip: 3000 };
    expect([S(dip(40000), c).badante.detr, S(dip(40000.01), c).badante.detr]).toEqual([399, 0]);
    expect([S(dip(30000), c, { altri: 10000 }).badante.detr, S(dip(30000), c, { altri: 10000.01 }).badante.detr]).toEqual([399, 0]);
    expect(S(dip(30000), c, { altri: 5000 }).R).toBe(30000); // il forfettario serve solo per il limite
  });
  test('integrativo: fino a 15.000 € i contributi non lo tolgono, tra 15.001 e 28.000 € si guarda la tassa già ridotta', () => {
    const c = { on: true, contr: 1180 }, fam = { familiari: { lista: [{ id: 'f', tipo: 'coniuge', mesi: 12 }, { id: 'g', tipo: 'figlio', nato: '2004-01', mesi: 12, quota: 100 }], busta: 'no' } };
    for (const R of [9000, 9500, 12000, 15000]) for (const f of [{}, fam]) expect(S({ ...dip(R), ...f }, c).ti.spetta).toBe(S({ ...dip(R), ...f }).ti.spetta);
    expect([S(dip(9000), c).ti.spetta, S(dip(15000), c).ti.spetta]).toEqual([1200, 1200]);
    for (const R of [15001, 16000, 20000, 28000]) { const a = S({ ...dip(R), ...fam }), b = S({ ...dip(R), ...fam }, c); expect(b.ti.spetta).toBeGreaterThanOrEqual(a.ti.spetta); expect(b.ti.spetta).toBeLessThanOrEqual(1200); expect(b.lorda).toBeLessThan(a.lorda); }
  });
  test('senza colf il conto è identico a prima, a tutti i redditi', () => {
    for (const R of [0, 6000, 9500, 15000, 15001, 28000, 40000, 90000]) expect(SC.stima730({ y: 2026, ...dip(R), oneri: { colf: 0 }, badante: { spesa: 0 } })).toEqual(SC.stima730({ y: 2026, ...dip(R) }));
    for (const v of [undefined, null, {}, { contr: 900 }, { on: false, contr: 900 }, [], 'x']) expect(TC.per730({ colf: v }).colf).toBeNull();
  });
  test('insieme al fondo pensione: si tolgono tutti e due, mai sotto zero, e le addizionali solo dove l’app le conta', () => {
    const c = { on: true, contr: 1180 }, x = S(dip(26000), c, { fondo: 2000 }); expect([x.oneri.fondo, x.oneri.colf, x.imponibile]).toEqual([2000, 885, 23115]);
    expect(S({ progetti: { R: 1500 } }, c, { fondo: 1000 }).oneri).toMatchObject({ fondo: 1000, colf: 500 });
    const d = { ...dip(18000), progetti: { R: 1000, rit: 200 }, add: { reg: 2 } }; expect([S(d).senzaAdd, S(d, c).senzaAdd, S(dip(18000), c).senzaAdd]).toEqual([1000, 115, 0]);
  });
  test('pagina: la cifra in alto è l’effetto vero e le righe tornano', () => {
    const c = { on: true, contr: 2080, quota: 520, bad: true, stip: 11400 };
    for (const R of [8000, 9500, 16000, 26000, 45000]) for (const fondo of [0, 3000]) for (const san of [0, 3000]) {
      const X = { dati: Object.assign(dati(dip(R), c, { fondo }), { sanitarie: { base: san } }) }, M = TC.menoTasse730(X), a = S(dip(R)), b = SC.stima730(X.dati);
      expect(M.meno).toBe(r2(a.calcolato.irpef - b.calcolato.irpef)); expect(r2(M.san + M.fondo + M.colf + M.bad - M.perso + M.extra)).toBe(M.meno);
      expect(Math.abs(M.extra - r2(b.ti.spetta - a.ti.spetta))).toBeLessThan(0.02);
    }
    expect(TC.menoTasse730({ dati: dati(dip(26000), { on: true, contr: 1180 }) })).toMatchObject({ meno: 203.55, colf: 203.55, bad: 0, fondo: 0, perso: 0, extra: 0 });
  });
  test('copia (CB-5, CB-6): due sì e tre importi, niente altro', () => {
    const pul = colf => CC.pulisci({ impost: { tasse: { 2026: { colf } } } }, 1000, () => ({ impost: {} })).impost.tasse['2026'];
    expect(pul({ on: true, contr: 900, quota: 100, bad: true, stip: 5000, nome: 'Persona', malattia: 'x' })).toEqual({ colf: { on: true, contr: 900, quota: 100, bad: true, stip: 5000 } });
    expect(pul({ on: true, contr: -5, quota: 'NaN', bad: 'si', stip: 5000 }).colf).not.toHaveProperty('bad'); expect(pul({ on: true, contr: -5, stip: 9 }).colf).toEqual({ on: true });
    for (const v of ['testo', [1], { on: 'si', contr: 5 }, { contr: 5 }]) expect(pul(v)).not.toHaveProperty('colf');
  });
  test('informativa: la frase di 03 c’è', () => { expect(fs.readFileSync(path.join(SITO, 'privacy.html'), 'utf8')).toContain('La spunta è un dato sulla salute: non serve altro, né nomi né malattie né certificati. Come le spese sanitarie, resta sul telefono o nel tuo Drive e non va nei file per il commercialista.'); });
});

const OGGI = '2026-12-04T10:00:00+01:00';
async function telefono(browser, { drive = new DriveFinto(), colf = null, paga = '2000' } = {}) {
  const d = await nuovoDispositivo(browser, { drive, ora: OGGI, telefono: true });
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && Archivio.avviata); await dopoAvvio(d.page);
  await d.page.evaluate(({ colf, paga }) => {
    D().lavori = {}; D().turni = {}; D().buste = {};
    const l = Stip15.nuovoLavoro('mensile'); Object.assign(l, { id: 'a', nome: 'Lavoro a', paga: { tipo: 'mensile', importo: paga, divisore: 168 }, dal: '2026-01-01', al: '' }); D().lavori.a = l;
    const I = impost(); I.tasse = colf ? { 2026: { colf } } : {}; I.updatedAt = 1; changed(); cur = '2026-12'; tab = 'tas'; render();
  }, { colf, paga });
  return d;
}
const riga = p => p.locator('#detrBody [data-p7="colf"]');
const apri = async p => { await p.click('#per730'); await riga(p).locator('summary').click(); };
const salvato = (p, y = '2026') => p.evaluate(y => (impost().tasse[y] || {}).colf, y);

test.describe('72 · pagina', () => {
  test('dal vuoto: accendo, scrivo i contributi, poi la badante; le tasse scendono dappertutto', async ({ browser }) => {
    const drive = new DriveFinto(), { page, errori } = await telefono(browser, { drive }); await expect(page.locator('#per730 .sum')).toHaveText('Nessuna'); await apri(page);
    await expect(riga(page)).toContainText('Se invece sei tu a fare la colf o la badante, aggiungilo tra i tuoi lavori in Impostazioni.'); await expect(page.locator('#coContr')).toHaveCount(0);
    await page.check('#coOn'); await expect(page.locator('#coOn')).toBeFocused(); await expect(riga(page).locator('.sum')).toHaveText('da completare'); expect(await salvato(page)).toEqual({ on: true });
    await expect(page.locator('#coBad')).not.toBeChecked(); // CB-4
    await page.fill('#coContr', '1.180'); await page.press('#coContr', 'Tab'); await expect(page.locator('#coQuota')).toBeFocused(); // il campo dopo resta aperto
    await expect(page.locator('#coContr')).toHaveValue('1.180,00'); await expect(page.locator('#coQuota')).toHaveAttribute('placeholder', '295,00');
    await expect(page.locator('#coConto')).toContainText('Si toglie dal reddito1.180,00 € meno 295,00 € (stima)885,00 €'); const uno = await page.locator('#p7Tot').textContent(); expect(uno).toMatch(/^\d+,\d\d €$/); expect(uno).not.toBe('0,00 €');
    await expect(riga(page).locator('.sum')).toHaveText(uno); await expect(page.locator('#coConto')).toContainText('Tasse in meno (stima)' + uno);
    await page.fill('#coContr', '2080'); await page.fill('#coQuota', '520'); await page.press('#coQuota', 'Tab'); await expect(page.locator('#coConto')).toContainText('la tua quota è 1.560,00 €, massimo 1.549,37 €1.549,37 €');
    await page.check('#coBad'); await expect(page.locator('#toast, .toast').filter({ hasText: 'I dati sulla salute sono dati delicati: Soldirini ti consiglia una password per le copie.' }).first()).toBeVisible(); expect(await page.evaluate(() => impost().avvisoSan)).toBe(true);
    await page.fill('#coStip', '11.400'); await page.press('#coStip', 'Tab'); await expect(page.locator('#coBadConto')).toContainText('Detrazione 19%su 2.100,00 € · massimo 2.100 €399,00 €');
    expect(await salvato(page)).toEqual({ on: true, contr: 2080, quota: 520, bad: true, stip: 11400 });
    const tot = await page.locator('#p7Tot').textContent(); await expect(riga(page).locator('.sum')).toHaveText(tot); await sincronizza(page);
    const B = await nuovoDispositivo(browser, { drive, ora: OGGI, telefono: true }); await accediEsistente(B.page); await dopoAvvio(B.page); expect(await salvato(B.page)).toEqual({ on: true, contr: 2080, quota: 520, bad: true, stip: 11400 });
    await page.waitForTimeout(500); await page.click('#tondoInd'); await expect(page.locator('#per730 .sum')).toHaveText(tot);
    await expect(page.locator('#tasColf')).toHaveText('Contributi colf e badantesi tolgono dal reddito− 1.549,37 €'); await expect(page.locator('#tasList')).toContainText('Badante (19%)su 2.100,00 €− 399,00 €'); expect(errori).toEqual([]);
  });
  test('spegnere la badante toglie la spunta e lo stipendio; spegnere tutto chiede conferma e toglie la voce; ogni anno per sé', async ({ browser }) => {
    const { page } = await telefono(browser, { colf: { on: true, contr: 1180, bad: true, stip: 5000 } }); await apri(page);
    await page.uncheck('#coBad'); expect(await salvato(page)).toEqual({ on: true, contr: 1180 }); await expect(page.locator('#coStip')).toHaveCount(0);
    await page.locator('#coOn').click(); await expect(page.getByText('Togliere colf e badante del 2026?')).toBeVisible(); await page.getByRole('button', { name: 'Togli', exact: true }).click();
    await expect(page.locator('#coContr')).toHaveCount(0); expect(await page.evaluate(() => 'colf' in impost().tasse['2026'])).toBe(false); await expect(page.locator('#p7Tot')).toHaveText('0,00 €');
    await page.check('#coOn'); await page.fill('#coContr', '700'); await page.press('#coContr', 'Tab'); await page.evaluate(() => { cur = '2025-12'; render(); }); await expect(page.locator('#coOn')).not.toBeChecked(); expect(await salvato(page, '2025')).toBeUndefined(); expect(await salvato(page)).toEqual({ on: true, contr: 700 });
  });
  test('sopra 40.000 €: la badante non spetta e lo dice; quota troppo alta: lo dice', async ({ browser }) => {
    const { page } = await telefono(browser, { colf: { on: true, contr: 1180, bad: true, stip: 5000 }, paga: '4500' }); await apri(page);
    await expect(page.locator('#coBadConto')).toHaveText('Il tuo reddito del 2026 supera 40.000 €: questa detrazione non spetta. I contributi qui sopra contano lo stesso.');
    await page.fill('#coQuota', '2000'); await page.press('#coQuota', 'Tab'); await expect(page.locator('#coConto')).toContainText('non può superare i contributi'); await expect(page.locator('#p7Tot')).toHaveText('0,00 €');
    await page.fill('#coQuota', ''); await page.press('#coQuota', 'Tab'); expect(await salvato(page)).not.toHaveProperty('quota'); await expect(page.locator('#coConto')).toContainText('(stima)');
  });
  test('limite dei 40.000 €: il reddito forfettario conta tolti i contributi versati (04)', async ({ browser }) => {
    const { page } = await telefono(browser, { colf: { on: true, bad: true, stip: 5000 } }); await apri(page); await expect(page.locator('#coBadConto')).toContainText('399,00 €');
    const con = x => page.evaluate(x => { Piva.stimaDi = () => x; const X = raccolta730('2026'); return [X.dati.badante.altri, StipCalc.stima730(X.dati).badante.oltre]; }, x);
    expect(await con({ reddito: 50000, imponibile: 5000 })).toEqual([5000, false]); expect(await con({ reddito: 50000, imponibile: 39000 })).toEqual([39000, true]); expect(await con(null)).toEqual([0, false]);
  });
  test('avviso della password già mostrato dalle spese sanitarie: non si ripete (CB-2)', async ({ browser }) => {
    const { page } = await telefono(browser, { colf: { on: true } }); await page.evaluate(() => { impost().avvisoSan = true; }); await apri(page); await page.check('#coBad'); await page.waitForTimeout(1500); await expect(page.getByText('Soldirini ti consiglia una password per le copie')).toHaveCount(0);
  });
  for (const [w, tema] of [[320, 'light'], [360, 'dark'], [390, 'light'], [390, 'dark']]) test(`niente che esce dallo schermo a ${w} px (${tema})`, async ({ browser }) => {
    const { page, errori } = await telefono(browser, { colf: { on: true, contr: 2080, quota: 520, bad: true, stip: 11400 } }); await page.setViewportSize({ width: w, height: 800 });
    await page.evaluate(t => { impost().tema = t; applyTema(); vai730(); document.querySelector('#detrBody [data-p7="colf"]').open = true; }, tema); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(700);
    expect(await page.evaluate(() => [...document.querySelectorAll('#v-detr *')].filter(x => x.checkVisibility() && !x.closest('.vh') && x.getBoundingClientRect().right > document.documentElement.clientWidth + 1).map(x => x.id || x.className || x.tagName))).toEqual([]);
    for (const s of ['#coOn', '#coBad']) expect((await page.locator(`label[for="${s.slice(1)}"]`).boundingBox()).height).toBeGreaterThanOrEqual(44);
    if (process.env.FOTO) { await page.waitForTimeout(900); await page.screenshot({ path: `${process.env.FOTO}/colf-${w}-${tema}.png`, fullPage: true }); } expect(errori).toEqual([]);
  });
});
