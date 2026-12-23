// 70 · voce 7: i versamenti al fondo pensione fatti dal proprio conto entrano nel 730, quelli in busta no (niente doppio conto).
// Regole e casi di 04 (consegne/04-conferme-voce7-fondo-pensione.md, 04-conferme-voce8-colf.md §2), prototipo approvato da Ste il 23/12/2026.
// Solo dati inventati (D-089). Orologio fisso: venerdì 4 dicembre 2026.
const path = require('path');
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, accediEsistente, dopoAvvio, sincronizza } = require('./helpers/app');

globalThis.window = globalThis;
const SITO = process.env.SOLDIRINI_SITO || path.join(__dirname, '..', 'soldirini');
for (const f of ['numeri.js', 'stipcalc.js', 'pencalc.js', 'spesecalc.js', 'tassecalc.js', 'copiacalc.js']) require(path.join(SITO, f));
const SC = globalThis.StipCalc, PC = globalThis.PenCalc, TC = globalThis.TasseCalc, CC = globalThis.CopiaCalc;
const r2 = n => Math.round(n * 100) / 100, dip = R => ({ lavori: [{ tipo: 'dip', R }] });
const S = (d, fondo) => SC.stima730(Object.assign({ y: 2026 }, d, fondo ? { oneri: { fondo } } : {}));

test.describe('70 · conti (04)', () => {
  for (const [nome, f, d, tolti, effetto] of [
    ['2.000 dal conto, reddito 26.000', { propri: '2000', come: 'solo' }, dip(26000), 2000, -460],
    ['2.000 in busta', { propri: '2000', come: 'busta' }, dip(26000), 0, 0],
    ['3.000, metà dal conto, più 3.000 del datore', { propri: '3000', fuori: '1.500,00', datore: '3000', come: 'misto' }, dip(26000), 800, -184],
    ['due scaglioni', { propri: '4000', come: 'solo' }, dip(30000), 4000, -1120],
    ['oltre il limite di 5.300', { propri: '7000', come: 'solo' }, dip(45000), 5300, -1749],
    ['niente tasse da togliere', { propri: '2000', come: 'solo' }, dip(8000), 2000, 0],
    ['pensione', { propri: '1000', come: 'solo' }, { pensione: { R: 20000 } }, 1000, -230],
    ['il datore usa tutto il limite', { propri: '1000', datore: '6000', come: 'solo' }, dip(26000), 0, 0],
    ['reddito 16.000: tasse azzerate e un po’ di integrativo', { propri: '3000', come: 'solo' }, dip(16000), 3000, -690]
  ]) test(nome, () => { const F = PC.fondo730(f, 2026); expect(F.ded).toBe(tolti); expect(r2(S(d, F.ded).risultato - S(d).risultato)).toBe(effetto); });
  test('senza risposta non conta niente; «Entrambi» senza la cifra nemmeno; TFR fuori; limite 2025 a 5.164,57', () => {
    expect(PC.fondo730({ propri: '2000' }, 2026)).toMatchObject({ manca: true, ded: 0 });
    expect(PC.fondo730({ propri: '2000', come: 'misto', fuori: '' }, 2026)).toMatchObject({ manca: true, ded: 0 });
    expect(PC.fondo730({ tfr: '3000', come: 'solo' }, 2026)).toBeNull(); expect(PC.fondo730({ propri: '', datore: '900' }, 2026)).toBeNull();
    expect(PC.fondo730({ propri: '9000', tfr: '3000', come: 'solo' }, 2025).ded).toBe(5164.57);
    expect(PC.fondo730({ propri: '1000', fuori: '4000', come: 'misto' }, 2026)).toMatchObject({ fuori: 1000, busta: 0, ded: 1000 });
  });
  test('senza versamenti il conto è identico, a tutti i redditi da lavoro', () => {
    for (const R of [0, 6000, 9500, 14999, 15000, 15001, 21000, 28000, 50000, 90000]) expect(SC.stima730({ y: 2026, ...dip(R), oneri: { fondo: 0 } })).toEqual(SC.stima730({ y: 2026, ...dip(R) }));
  });
  test('integrativo fino a 15.000 €: i versamenti non lo tolgono; i compensi occasionali e la pensione non lo fanno nascere', () => {
    expect([S(dip(9500)).ti.spetta, S(dip(9500), 2000).ti.spetta]).toEqual([1200, 1200]);
    const occ = SC.stima730({ y: 2026, ...dip(8000), progetti: { R: 4000, rit: 800 } }); expect([occ.R, occ.ti.spetta]).toEqual([12000, 0]);
    const piu = SC.stima730({ y: 2026, ...dip(9500), progetti: { R: 5500, rit: 1100, ded: 400 } }); expect([piu.R, piu.ti.spetta]).toEqual([15000, 1200]);
    expect(SC.stima730({ y: 2026, ...dip(5000), pensione: { R: 6000 } }).ti.spetta).toBe(0);
    // due lavori insieme invece sì: sono tutti e due redditi che danno diritto
    expect(SC.stima730({ y: 2026, lavori: [{ tipo: 'dip', R: 5000 }, { tipo: 'dom', R: 5000 }] }).ti.spetta).toBe(1200);
  });
  test('addizionali: si abbassa solo la base che la busta non ha già tassato, mai sotto zero', () => {
    const d = { ...dip(18000), progetti: { R: 3000, rit: 600 }, add: { reg: 2 } };
    expect([S(d).senzaAdd, S(d, 1000).senzaAdd, S(d, 5000).senzaAdd, S(dip(18000), 5000).senzaAdd]).toEqual([3000, 2000, 0, 0]);
  });
  test('pagina: la cifra in alto è l’effetto vero, anche con le spese e quando le tasse arrivano a zero', () => {
    for (const R of [8000, 9500, 16000, 26000, 45000]) for (const san of [0, 3000]) {
      const X = { dati: { y: 2026, ...dip(R), oneri: { fondo: 3000 }, sanitarie: { base: san } } }, M = TC.menoTasse730(X);
      const a = SC.stima730({ y: 2026, ...dip(R) }), b = SC.stima730(X.dati); expect(M.meno).toBe(r2(a.calcolato.irpef - b.calcolato.irpef));
      expect(r2(M.san + M.fondo - M.perso + M.extra)).toBe(M.meno); expect(Math.abs(M.extra - r2(b.ti.spetta - a.ti.spetta))).toBeLessThan(0.02); expect(M.perso).toBeGreaterThanOrEqual(0);
    }
    expect(TC.menoTasse730({ dati: { y: 2026, ...dip(26000), oneri: { fondo: 2000 } } })).toMatchObject({ meno: 460, fondo: 460, perso: 0, extra: 0 });
  });
  test('nella copia passano solo le risposte conosciute e una cifra', () => {
    const pul = f => CC.pulisci({ fondi: { 2026: f } }, 1000, () => ({ fondi: {}, impost: {} })).fondi['2026'];
    expect(pul({ propri: '100', come: 'misto', fuori: '1.500,00', updatedAt: 1 })).toMatchObject({ come: 'misto', fuori: '1.500,00' });
    const v = pul({ propri: '100', come: 'altro', fuori: 'testo libero', updatedAt: 1 }); expect([v.come, v.fuori, v.propri]).toEqual([undefined, undefined, '100']);
  });
});

const OGGI = '2026-12-04T10:00:00+01:00';
async function telefono(browser, { drive = new DriveFinto(), fondo = null, paga = '2000' } = {}) {
  const d = await nuovoDispositivo(browser, { drive, ora: OGGI, telefono: true });
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && Archivio.avviata); await dopoAvvio(d.page);
  await d.page.evaluate(({ fondo, paga }) => {
    D().lavori = {}; D().turni = {}; D().buste = {};
    const l = Stip15.nuovoLavoro('mensile'); Object.assign(l, { id: 'a', nome: 'Lavoro a', paga: { tipo: 'mensile', importo: paga, divisore: 168 }, dal: '2026-01-01', al: '' }); D().lavori.a = l;
    D().fondi = fondo ? { 2026: Object.assign({ anno: '2026', updatedAt: 1 }, fondo) } : {}; changed(); cur = '2026-12'; tab = 'tas'; render();
  }, { fondo, paga });
  return d;
}
const riga = p => p.locator('#detrBody [data-p7="fondo"]');
const apri = async p => { await p.click('#per730'); await riga(p).locator('summary').click(); };

test.describe('70 · pagina e foglio', () => {
  test('dal vuoto: aggiungo i versamenti, rispondo «Dal mio conto» e le tasse scendono dappertutto', async ({ browser }) => {
    const { page, errori } = await telefono(browser); await expect(page.locator('#per730 .sum')).toHaveText('Nessuna'); await apri(page);
    await expect(riga(page)).toContainText('Se versi a un fondo pensione dal tuo conto, il 730 toglie quei soldi dal reddito e paghi meno tasse.');
    await riga(page).locator('[data-fpedit]').click(); await expect(page.locator('#fpComeBox')).toBeHidden();
    await page.fill('#fpPropri', '2000'); await expect(page.locator('#fpComeBox')).toBeVisible(); await expect(page.locator('#fpComeBox [aria-pressed=true]')).toHaveCount(0); // mai scelta da sola
    await expect(page.locator('#fpLive')).toContainText('Rispondi qui sopra: così il 730 conta solo quello che serve.');
    for (const b of await page.locator('[data-fpcome]').all()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await page.click('[data-fpcome=solo]'); await expect(page.locator('#fpLive')).toContainText('Nel 730 si tolgono dal reddito 2.000,00 €.'); await expect(page.locator('#fpFuoriL')).toBeHidden();
    await page.click('#fpSave'); await expect(page.locator('#fpModal')).toBeHidden(); await expect(riga(page)).toHaveAttribute('open', '');
    await expect(riga(page)).toContainText('Versati dal tuo conto2.000,00 € ›'); await expect(riga(page)).toContainText('Tolti dal redditolimite 5.300,00 €2.000,00 €');
    const tot = await page.locator('#p7Tot').textContent(); expect(tot).toMatch(/^\d+,\d\d €$/); await expect(riga(page).locator('.sum')).toHaveText(tot); expect(tot).not.toBe('0,00 €');
    expect(await page.evaluate(() => [D().fondi['2026'].come, D().fondi['2026'].fuori])).toEqual(['solo', '']);
    await page.waitForTimeout(500); await page.click('#tondoInd'); await expect(page.locator('#per730 .sum')).toHaveText(tot);
    await expect(page.locator('#tasFondo')).toHaveText('meno quello che hai versato al fondo dal tuo conto− 2.000,00 €');
    await expect(page.locator('#tasList')).toContainText('Il 730 rifà il conto con le voci che il datore di lavoro o l’INPS non conoscono.'); expect(errori).toEqual([]);
  });
  test('dati di prima, senza risposta: niente cambia e la riga dice «da completare»', async ({ browser }) => {
    const { page } = await telefono(browser, { fondo: { propri: '2000' } }); await expect(page.locator('#tasFondo')).toHaveCount(0); await expect(page.locator('#per730 .sum')).toHaveText('—'); await apri(page);
    await expect(riga(page).locator('.sum')).toHaveText('da completare'); await expect(page.locator('#p7Tot')).toHaveText('0,00 €');
    await expect(riga(page)).toContainText('manca una risposta: in busta o dal tuo conto?'); await expect(riga(page)).toContainText('Finché non rispondi, nel 730 non contano.');
    await riga(page).locator('[data-fpedit]').click(); await page.click('[data-fpcome=busta]'); await expect(page.locator('#fpLive')).toContainText('Nel 730 non cambia niente: il datore li ha già tolti dalle tasse.');
    await page.click('#fpSave'); await expect(riga(page).locator('.sum')).toHaveText('già in busta'); await expect(riga(page)).toContainText('Quelli in busta il datore li ha già tolti dalle tasse'); await expect(page.locator('#p7Tot')).toHaveText('0,00 €');
  });
  test('«Entrambi»: solo la parte dal conto, nel limite; tolta la scelta la cifra si svuota; passa con Drive', async ({ browser }) => {
    const drive = new DriveFinto(), { page } = await telefono(browser, { drive, fondo: { propri: '3000', datore: '3000' } }); await apri(page); await riga(page).locator('[data-fpedit]').click();
    await page.click('[data-fpcome=misto]'); await expect(page.locator('#fpLive')).toContainText('Rispondi qui sopra'); await page.fill('#fpFuori', '1500');
    await expect(page.locator('#fpLive')).toContainText('Nel 730 si tolgono dal reddito 800,00 €.Gli altri li ha già tolti il datore di lavoro dalla busta.');
    await page.click('#fpSave'); await expect(riga(page)).toContainText('limite 5.300,00 €, di cui 4.500,00 € già usati in busta800,00 €'); await sincronizza(page);
    const B = await nuovoDispositivo(browser, { drive, ora: OGGI, telefono: true }); await accediEsistente(B.page); await dopoAvvio(B.page);
    expect(await B.page.evaluate(() => { const f = D().fondi['2026']; return [f.come, f.fuori]; })).toEqual(['misto', '1500']);
    await riga(page).locator('[data-fpedit]').first().click(); await expect(page.locator('#fpFuori')).toHaveValue('1500'); await page.click('[data-fpcome=solo]'); await page.click('#fpSave');
    expect(await page.evaluate(() => { const f = D().fondi['2026']; return [f.come, f.fuori]; })).toEqual(['solo', '']);
  });
  for (const [w, tema] of [[320, 'light'], [360, 'dark'], [390, 'light'], [390, 'dark']]) test(`niente che esce dallo schermo a ${w} px (${tema})`, async ({ browser }) => {
    const { page, errori } = await telefono(browser, { fondo: { propri: '3000', datore: '3000', come: 'misto', fuori: '1500' } }); await page.setViewportSize({ width: w, height: 800 });
    await page.evaluate(t => { impost().tema = t; applyTema(); vai730(); document.querySelector('#detrBody [data-p7="fondo"]').open = true; }, tema); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(700);
    const fuori = sel => page.evaluate(s => [...document.querySelectorAll(s)].filter(x => x.checkVisibility() && !x.closest('.vh') && x.getBoundingClientRect().right > document.documentElement.clientWidth + 1).map(x => x.id || x.className || x.tagName), sel);
    expect(await fuori('#v-detr *')).toEqual([]); if (process.env.FOTO) { await page.waitForTimeout(900); await page.screenshot({ path: `${process.env.FOTO}/p7-${w}-${tema}.png`, fullPage: true }); }
    await riga(page).locator('[data-fpedit]').click(); await page.waitForTimeout(700); expect(await fuori('#fpModal .sheet *')).toEqual([]); if (process.env.FOTO) await page.screenshot({ path: `${process.env.FOTO}/foglio-${w}-${tema}.png` });
    await page.locator('#fpDel').scrollIntoViewIfNeeded(); const m = await page.evaluate(() => { const r = i => { const e = document.getElementById(i), g = document.createRange(); g.selectNodeContents(e); return { w: e.offsetWidth, h: e.offsetHeight, righe: new Set([...g.getClientRects()].map(q => Math.round(q.top))).size }; }; return { del: r('fpDel'), salva: r('fpSave') }; });
    expect(await page.evaluate(() => { const f = document.querySelector('#fpModal .foot'); return f.scrollWidth - f.clientWidth; })).toBe(0);
    expect([m.del.righe, m.salva.righe]).toEqual([1, 1]); expect(m.salva.w).toBeGreaterThan(m.del.w * 1.8); expect(m.del.h).toBeGreaterThanOrEqual(44);
    if (process.env.FOTO) await page.screenshot({ path: `${process.env.FOTO}/piede-${w}-${tema}.png` });
    await page.click('#fpDel'); await expect(page.getByText('Eliminare i versamenti del 2026?')).toBeVisible();
    expect(errori).toEqual([]);
  });
});
