// 73 · voce 3: rate dei bonus casa (ristrutturazione, risparmio energetico, mobili, superbonus) nella stima del 730. Piano
// report/voce3-piano-bonus-casa-2026-12-22.md, conferme di 04, privacy di 03 (BC-1…BC-5), prototipo approvato da Ste il 23/12/2026.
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
const B = (rata, fino, o = {}) => Object.assign({ id: 'b' + rata + fino, tipo: 'ristr', rata, da: 2026, fino }, o);
const dati = (d, L, y = 2026, T = {}) => { const V = TC.per730(T, null, null, L, y); return Object.assign({ y }, d, { casa: V.casa, altre: V.altre }); };
const S = (d, L, y, T) => SC.stima730(dati(d, L, y, T));

test.describe('73 · conti (04)', () => {
  for (const [nome, R, b, usata, persa, effetto] of [
    ['la rata si toglie tutta', 30000, B(480, 2035), 480, 0, -480],
    ['tasse basse: il resto si perde, non si rimborsa', 12000, B(1500, 2035), 805, 695, -805],
    ['niente tasse: si perde tutta', 8000, B(500, 2035), 0, 500, 0],
    ['spesa del 2021: conta anche per l’integrativo', 16000, B(900, 2030), 671.63, 228.37, -900],
    ['spesa del 2022: per l’integrativo non conta', 16000, B(900, 2031), 671.63, 228.37, -671.63],
    ['superbonus con spesa del 2021', 16000, B(900, 2029, { tipo: 'altro', spesa: 2021 }), 671.63, 228.37, -900],
    ['superbonus con spesa del 2023', 16000, B(900, 2026, { tipo: 'altro', spesa: 2023 }), 671.63, 228.37, -671.63]
  ]) test(nome, () => { const x = S(dip(R), [b]); expect([x.casa.usata, x.casa.persa]).toEqual([usata, persa]); expect(r2(x.risultato - S(dip(R)).risultato)).toBe(effetto); });
  test('ogni anno conta solo le sue rate', () => {
    const L = [B(480, 2028), B(150, 2026, { tipo: 'mobili' })]; expect([2025, 2026, 2027, 2028, 2029].map(y => S(dip(30000), L, y).casa.tot)).toEqual([0, 630, 480, 480, 0]);
  });
  test('sopra 75.000 €: le rate di spese dal 2025 entrano nel limite con la quota di spesa; quelle di prima no', () => {
    const f = (R, L, T) => { const x = S(dip(R), L, 2026, T); return [x.casa.tot, x.casa.fuori, x.casa.usata]; };
    // 80.000 €, senza figli: massimo 14.000 × 0,5 = 7.000 € di spesa. Rata 4.800 al 50% = 9.600 € di spesa → ne restano 7.000 → 3.500 €
    expect(f(80000, [B(4800, 2034)])).toEqual([4800, 1300, 3500]); expect(f(80000, [B(4800, 2033)])).toEqual([4800, 0, 4800]); expect(f(75000, [B(4800, 2034)])).toEqual([4800, 0, 4800]);
    expect(f(80000, [B(3600, 2034, { perc: 36 })])).toEqual([3600, 1080, 2520]); // spesa 10.000 → 7.000 × 36%
    expect(f(80000, [B(4800, 2034)], { figliCarico: 1 })).toEqual([4800, 0, 4800]); expect(f(110000, [B(4800, 2034)])).toEqual([4800, 2800, 2000]);
    expect(f(80000, [B(800, 2034, { tipo: 'mobili' })])).toEqual([800, 0, 800]);
    // con le altre spese il limite è uno: restano prima quelle che rendono di più (50% prima del 19%)
    const x = S(dip(80000), [B(3000, 2034)], 2026, { altre: [{ id: 'a', tipo: 'uni', imp: 3000 }] }); expect([x.casa.fuori, x.altre.righe[0].dentro, x.altre.tot, x.altre.limite.fuori]).toEqual([0, 1000, 190, 2000]);
  });
  test('senza bonus il conto è identico a prima, a tutti i redditi', () => {
    for (const R of [0, 6000, 9500, 15000, 28000, 40000, 90000]) expect(SC.stima730({ y: 2026, ...dip(R), casa: null })).toEqual(SC.stima730({ y: 2026, ...dip(R) }));
    expect(TC.per730({}, null, null, undefined, 2026).casa).toBeNull(); expect(TC.per730({}, null, null, [B(100, 2025, { da: 2024 })], 2026).casa).toBeNull();
  });
  test('pagina: la cifra in alto è l’effetto vero e le righe tornano, anche con le altre voci', () => {
    const T = { colf: { on: true, contr: 1180, bad: true, stip: 5000 }, altre: [{ id: 'a', tipo: 'uni', imp: 2000 }, { id: 'c', tipo: 'affitto', contratto: 'libero', mesi: 12 }] };
    for (const R of [8000, 9500, 12000, 16000, 26000, 45000, 90000]) for (const L of [[B(500, 2035)], [B(900, 2029)], [B(4800, 2034), B(800, 2034, { tipo: 'mobili' })]]) for (const t of [{}, T]) {
      const V = TC.per730(t, null, { ded: t.colf ? 1000 : 0 }, L, 2026), X = { dati: { y: 2026, ...dip(R), casa: V.casa, altre: V.altre, oneri: { fondo: V.fondo, colf: V.colf ? V.colf.ded : 0 }, badante: V.colf ? { spesa: V.colf.stip } : null } };
      const M = TC.menoTasse730(X), a = S(dip(R)), b = SC.stima730(X.dati); expect(M.meno).toBe(r2(a.calcolato.irpef - b.calcolato.irpef)); expect(M.casa).toBe(b.casa.usata);
      expect(r2(M.altre + M.fondo + M.colf + M.bad + M.casa - M.perso + M.extra)).toBe(M.meno); expect(Math.abs(M.extra - r2(b.ti.spetta - a.ti.spetta))).toBeLessThan(0.02); expect(b.netta).toBeGreaterThanOrEqual(0);
    }
  });
  test('la scheda del 730 compare con un reddito solo, se la rata serve a qualcosa', () => {
    const V = L => TC.per730({}, null, null, L, 2026); expect([TC.daFarValere730(S(dip(30000), [B(480, 2035)]), V([B(480, 2035)])), TC.daFarValere730(S(dip(8000), [B(480, 2035)]), V([B(480, 2035)]))]).toEqual([true, false]);
  });
  test('copia (BC-2): tipo, rata e anni, niente altro, al massimo 50', () => {
    const pul = bonusCasa => CC.pulisci({ impost: { bonusCasa } }, 1000, () => ({ impost: {} })).impost.bonusCasa;
    expect(pul([Object.assign(B(480, 2035), { indirizzo: 'Via Inventata 1', ditta: 'x', perc: 50 })])).toEqual([B(480, 2035, { perc: 50 })]);
    expect(pul([B(480, 2035, { perc: 99 }), B(480, 2033, { perc: 50 })])).toEqual([B(480, 2035), B(480, 2033)]);
    for (const x of [{ tipo: 'altroancora' }, { rata: -5 }, { rata: 'NaN' }, { rata: Infinity }, { rata: 0 }, { da: 26 }, { da: 2036 }, { fino: 9999 }, { da: 2020 }, { da: 2026.5 }, { da: '' }, { id: '<b>' }]) expect(pul([Object.assign(B(480, 2035), x)])).toEqual([]);
    expect(pul(Array.from({ length: 80 }, (_, i) => B(10 + i, 2035)))).toHaveLength(50); for (const v of ['testo', { a: 1 }, 5]) expect(pul(v)).toEqual([]); expect(pul(undefined)).toBeUndefined();
  });
  test('informativa: la frase di 03 c’è', () => { expect(fs.readFileSync(path.join(SITO, 'privacy.html'), 'utf8')).toContain('le rate dei bonus casa che segni (tipo di lavoro, importo della rata, anni e, se la scegli, la percentuale): niente indirizzo né dati della casa.'); });
});

const OGGI = '2026-12-04T10:00:00+01:00';
async function telefono(browser, { drive = new DriveFinto(), casa = null, paga = '2000', tasse = {} } = {}) {
  const d = await nuovoDispositivo(browser, { drive, ora: OGGI, telefono: true });
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && Archivio.avviata); await dopoAvvio(d.page);
  await d.page.evaluate(({ casa, paga, tasse }) => {
    D().lavori = {}; D().turni = {}; D().buste = {};
    const l = Stip15.nuovoLavoro('mensile'); Object.assign(l, { id: 'a', nome: 'Lavoro a', paga: { tipo: 'mensile', importo: paga, divisore: 168 }, dal: '2026-01-01', al: '' }); D().lavori.a = l;
    const I = impost(); I.tasse = tasse; if (casa) I.bonusCasa = casa; I.updatedAt = 1; changed(); cur = '2026-12'; tab = 'tas'; render();
  }, { casa, paga, tasse });
  return d;
}
const riga = p => p.locator('#detrBody [data-p7="casa"]');
const apri = async p => { await p.click('#per730'); await riga(p).locator('summary').click(); };
const salvato = p => p.evaluate(() => impost().bonusCasa);
const anno = (p, y) => p.evaluate(y => { cur = y + '-12'; render(); }, y);
const bottone = (p, nome) => p.locator('#dlg').getByRole('button', { name: nome, exact: true });

test.describe('73 · pagina', () => {
  test('dal vuoto: aggiungo, la cifra scende dappertutto, vale anche gli anni dopo e sull’altro telefono', async ({ browser }) => {
    const drive = new DriveFinto(), { page, errori } = await telefono(browser, { drive }); await expect(page.locator('#per730 .sum')).toHaveText('Nessuna'); await apri(page);
    await page.click('[data-casanuovo]'); await expect(page.locator('#casaSave')).toBeDisabled(); await page.click('[data-casatipo="ristr"]'); await expect(page.locator('#casaSpesa')).toHaveCount(0); await expect(page.locator('[data-casaperc]')).toHaveCount(0);
    await page.click('#casaSave'); await expect(page.locator('#casaErr')).toHaveText('Scrivi quanto vale la rata di quest’anno.'); await expect(page.locator('#casaRata')).toBeFocused();
    await page.fill('#casaRata', '5.000'); await expect(page.locator('#casaAlta')).toContainText('È una cifra alta per una rata'); await page.fill('#casaRata', '480'); await expect(page.locator('#casaAlta')).toBeHidden();
    await expect(page.locator('#casaFino')).toContainText('Ultima rata nel 2035.'); for (let i = 0; i < 7; i++) await page.click('[data-casaanni="-1"]'); await expect(page.locator('#casaFino')).toHaveText('Ultima rata nel 2028. Ogni anno il conto scende da solo.');
    await page.click('#casaSave'); await expect(page.locator('#casaModal')).toBeHidden(); await expect(riga(page).locator('.sum')).toHaveText('480,00 €'); await expect(page.locator('#p7Tot')).toHaveText('480,00 €'); await expect(riga(page)).toContainText('Ristrutturazioneancora 3 anni, fino al 2028480,00 €');
    expect(await salvato(page)).toEqual([{ id: expect.any(String), tipo: 'ristr', rata: 480, da: 2026, fino: 2028 }]);
    await anno(page, 2028); await expect(riga(page)).toContainText('ultima rata'); await anno(page, 2029); await expect(riga(page).locator('[data-casa]')).toHaveCount(0); await anno(page, 2025); await expect(riga(page).locator('[data-casa]')).toHaveCount(0); await anno(page, 2026);
    await sincronizza(page); const D2 = await nuovoDispositivo(browser, { drive, ora: OGGI, telefono: true }); await accediEsistente(D2.page); await dopoAvvio(D2.page); expect(await salvato(D2.page)).toEqual(await salvato(page));
    await page.waitForTimeout(500); await page.click('#tondoInd'); await expect(page.locator('#per730 .sum')).toHaveText('480,00 €'); await expect(page.locator('#tasList')).toContainText('meno i bonus casa1 rata− 480,00 €'); await expect(page.locator('#tasList')).toContainText('IRPEF dopo le altre detrazioni'); expect(errori).toEqual([]);
  });
  test('superbonus: serve l’anno della spesa; modifica', async ({ browser }) => {
    const { page } = await telefono(browser); await apri(page); await page.click('[data-casanuovo]'); await page.click('[data-casatipo="altro"]'); await page.fill('#casaRata', '900');
    for (const v of ['', '26', '2027']) { await page.fill('#casaSpesa', v); await page.click('#casaSave'); await expect(page.locator('#casaErr')).toHaveText('Scrivi l’anno in cui hai pagato i lavori.'); }
    await page.fill('#casaSpesa', '2023'); await page.click('#casaSave'); expect((await salvato(page))[0]).toMatchObject({ tipo: 'altro', rata: 900, spesa: 2023 });
    await riga(page).locator('[data-casa]').click(); await expect(page.locator('#casaRata')).toHaveValue('900,00'); await page.click('[data-casatipo="mobili"]'); await expect(page.locator('#casaRata')).toHaveValue('900,00'); await page.fill('#casaRata', '250,50'); await page.click('#casaSave');
    expect(await salvato(page)).toEqual([{ id: expect.any(String), tipo: 'mobili', rata: 250.5, da: 2026, fino: 2035 }]);
  });
  test('«Togli»: dal 2026 in poi lascia gli anni prima com’erano; da tutti gli anni non lascia niente (BC-3)', async ({ browser }) => {
    const b = { id: 'x', tipo: 'ristr', rata: 480, da: 2025, fino: 2031 }; const { page } = await telefono(browser, { casa: [b] }); await apri(page);
    const togli = async v => { await riga(page).locator('[data-casa]').click(); await page.click('#casaDel'); await bottone(page, v).click(); };
    await togli('Annulla'); expect(await salvato(page)).toEqual([b]); await page.click('#casaClose');
    await togli('Dal 2026 in poi'); await expect(riga(page).locator('[data-casa]')).toHaveCount(0); expect(await salvato(page)).toEqual([{ ...b, fino: 2025, spesa: 2022 }]); // l'anno della spesa resta giusto: il 2025 non cambia
    await anno(page, 2025); await expect(riga(page).locator('[data-casa]')).toHaveCount(1); await togli('Togli'); expect(await salvato(page)).toBeUndefined();
    await page.evaluate(b => { impost().bonusCasa = [b]; cur = '2026-12'; render(); }, b); await togli('Da tutti gli anni'); expect(await salvato(page)).toBeUndefined();
  });
  test('tasse a zero: la parte persa è scritta nella pagina e nella dichiarazione', async ({ browser }) => {
    const { page } = await telefono(browser, { paga: '900', casa: [{ id: 'x', tipo: 'ristr', rata: 3000, da: 2026, fino: 2030 }] }); await apri(page);
    await expect(riga(page).locator('.casaPersa')).toContainText('di bonus casa quest’anno vanno persi.'); await expect(page.locator('#p7Nota')).toContainText('Le tue tasse arrivano a zero'); const tot = await page.locator('#p7Tot').textContent(); expect(tot).not.toBe('0,00 €');
    await page.waitForTimeout(500); await page.click('#tondoInd'); await expect(page.locator('#tasList .casaPersa')).toContainText('Quello che avanza non viene rimborsato e non passa all’anno dopo. Le rate dei prossimi anni restano.'); await expect(page.locator('#tasList')).toContainText('rate di 3.000,00 €, ne usi');
  });
  test('sopra 75.000 €: chiede la percentuale e i figli; con le altre spese i figli si chiedono una volta sola', async ({ browser }) => {
    const { page } = await telefono(browser, { paga: '7500', casa: [{ id: 'x', tipo: 'ristr', rata: 4800, da: 2026, fino: 2034 }] }); await apri(page); const c0 = riga(page).locator('.casaFuori'); await expect(c0).toContainText('di rate restano fuori'); await expect(riga(page)).toContainText('spesa al 50%');
    await riga(page).locator('[data-casa]').click(); await expect(page.locator('[data-casaperc]')).toHaveText(['50%', '36%']); await expect(page.locator('[data-casaperc="50"]')).toHaveAttribute('aria-pressed', 'true'); await page.click('[data-casaperc="36"]'); await page.click('#casaSave'); await expect(riga(page)).toContainText('spesa al 36%'); expect((await salvato(page))[0].perc).toBe(36);
    await expect(page.locator('#altreFigli')).toHaveText('0'); await riga(page).locator('[data-altrefigli="1"]').click(); await expect(page.locator('#altreFigli')).toHaveText('1'); expect(await page.evaluate(() => impost().tasse['2026'].figliCarico)).toBe(1);
    await page.evaluate(() => { impost().tasse['2026'].altre = [{ id: 'a', tipo: 'uni', imp: 3000 }]; render(); }); await expect(page.locator('#altreFigli')).toHaveCount(1); await expect(page.locator('[data-p7="altre"] #altreFigli')).toHaveCount(1);
  });
  for (const [w, tema] of [[320, 'light'], [360, 'dark'], [390, 'light'], [390, 'dark']]) test(`niente che esce dallo schermo a ${w} px (${tema})`, async ({ browser }) => {
    const { page, errori } = await telefono(browser, { paga: '7500', casa: [{ id: 'x', tipo: 'energia', rata: 4800, da: 2026, fino: 2034 }, { id: 'z', tipo: 'altro', rata: 12000.5, da: 2026, fino: 2029, spesa: 2023 }] }); await page.setViewportSize({ width: w, height: 800 });
    await page.evaluate(t => { impost().tema = t; applyTema(); vai730(); document.querySelector('#detrBody [data-p7="casa"]').open = true; }, tema); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(900);
    const fuori = q => page.evaluate(q => [...document.querySelectorAll(q + ' *')].filter(x => x.checkVisibility() && !x.closest('.vh') && x.getBoundingClientRect().right > document.documentElement.clientWidth + 1).map(x => x.id || x.className || x.tagName), q); expect(await fuori('#v-detr')).toEqual([]);
    if (process.env.FOTO) await page.addStyleTag({ content: '#toast{display:none!important}' }), await page.screenshot({ path: `${process.env.FOTO}/casa-${w}-${tema}.png`, fullPage: true });
    await riga(page).locator('[data-casa="x"]').click(); await page.waitForTimeout(700); expect(await fuori('#casaModal')).toEqual([]); for (const n of [-1, 1]) { const b = await page.locator(`[data-casaanni="${n}"]`).boundingBox(); expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44); }
    if (process.env.FOTO) await page.screenshot({ path: `${process.env.FOTO}/casa-foglio-${w}-${tema}.png` }); expect(errori).toEqual([]);
  });
});
