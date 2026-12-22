// 66.1 · animazioni rimandate dalla 65 (consegne/02-tela-scena-modifiche-2026-12-21.md §7e): 18 lettura della busta, 32 dividere
// per prodotti, 33 targhetta che cade nel giorno, 40 battito della data. Con «Riduci animazioni» niente. Dati inventati (D-089).
'use strict';
const { test, expect } = require('@playwright/test');
const { nuovoDispositivo } = require('./helpers/app');
const ORA = '2026-12-21T10:00:00+01:00';
const muove = b => nuovoDispositivo(b, { ora: ORA, contesto: { reducedMotion: 'no-preference' } });
const ferma = b => nuovoDispositivo(b, { ora: ORA });
const pronta = p => p.waitForFunction(() => window.Archivio && Archivio.avviata && window.Dividi && window.Prodotti);

// busta finta: la lettura vera (pdf.js + tesseract) è provata altrove; qui conta solo l'attesa
async function bustaFinta(page) {
  await page.evaluate(() => {
    const l = Stip15.nuovoLavoro('fisso'); l.nome = 'Lavoro inventato'; l.dal = '2026-01-01'; D().lavori[l.id] = l; changed();
    Buste.testoBusta = async (f, prog) => { prog(.5, 'Leggo la pagina 1…'); await new Promise(r => setTimeout(r, 300)); return ['finto']; };
    Buste.analizzaBusta = () => ({ mese: '2026-11', lordo: 1910.4, trattenute: 398.4, netto: 1512, nonLetti: [] });
    const b = document.createElement('button'); b.dataset.bpnew = l.id; b.dataset.bpmese = '2026-11'; document.body.append(b); b.click(); b.remove();
  });
  await page.locator('#bpFile').setInputFiles({ name: 'busta.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 finto') });
}

test.describe('18 · lettura della busta', () => {
  test('mentre legge: «Leggo la busta…» e tre strisce grigie; poi «Completato» e le righe bianche le coprono, una ogni 140 ms', async ({ browser }) => {
    const { page, errori } = await muove(browser); await pronta(page);
    await bustaFinta(page);
    await expect(page.locator('#bpTitL')).toHaveText('Leggo la busta…');
    await expect(page.locator('#bpSch .r')).toHaveCount(3);
    await expect(page.locator('#bpSch .vera')).toHaveCount(0);
    // B2 di 02: mentre legge le strisce luccicano (luccica 1,4 s, senza fine)
    expect(await page.locator('#bpSch .r').evaluateAll(v => v.map(x => [getComputedStyle(x).animationName, getComputedStyle(x).animationDuration, getComputedStyle(x).animationIterationCount])))
      .toEqual(Array(3).fill(['luccica', '1.4s', 'infinite']));
    await expect(page.locator('#bpTitL')).toHaveText('Completato');
    // C1 di 02: barra piena e «Fatto: 3 voci trovate»; B2: le strisce si fermano; B1: righe col fondo delle schede, non il grigio dei bordi
    await expect(page.locator('#bpFase')).toHaveText('Fatto: 3 voci trovate');
    expect(await page.locator('#bpBar').evaluate(x => x.style.width)).toBe('100%');
    expect(await page.locator('#bpSch .r').evaluateAll(v => v.map(x => getComputedStyle(x).animationName))).toEqual(['none', 'none', 'none']);
    expect(await page.locator('#bpSch .vera').first().evaluate(x => { const c = document.createElement('div'); c.style.background = 'var(--card)'; x.parentNode.append(c);
      const ok = getComputedStyle(x).backgroundColor === getComputedStyle(c).backgroundColor; c.remove(); return ok; })).toBe(true);
    expect(await page.locator('#bpSch .vera').evaluateAll(v => v.map(x => [x.textContent, getComputedStyle(x).animationDelay, getComputedStyle(x).animationDuration])))
      .toEqual([['Netto1.512,00 €', '0s', '0.55s'], ['Trattenute398,40 €', '0.14s', '0.55s'], ['Lordo1.910,40 €', '0.28s', '0.55s']]);
    await expect(page.locator('#bpStep2')).toBeVisible();
    await expect(page.locator('#bp-netto')).toHaveValue(/1512|1\.512/);
    expect(errori).toEqual([]);
  });
  test('con «Riduci animazioni» i valori arrivano subito, senza righe bianche', async ({ browser }) => {
    const { page, errori } = await ferma(browser); await pronta(page);
    await bustaFinta(page);
    await expect(page.locator('#bpStep2')).toBeVisible();
    await expect(page.locator('#bpSch .vera')).toHaveCount(0);
    expect(await page.locator('#bpSch .r').first().evaluate(x => getComputedStyle(x).animationName)).toBe('none');
    expect(errori).toEqual([]);
  });
});

const scontrino = { imp: 23.4, dove: 'Negozio inventato', data: '2026-12-20', catSpesa: 'spesa', tot: 23.4,
  righe: [{ d: 'PANE', v: 2.2, tipo: 'p' }, { d: 'DETERSIVO', v: 5.4, tipo: 'p' }, { d: 'LATTE', v: 1.5, tipo: 'p' }, { d: 'TOTALE', v: 23.4, tipo: 't' }] };
test('32 · Dividi la spesa: le parti escono dalla spesa con la molla a foglio arrivato, una ogni 90 ms', async ({ browser }) => {
  const { page, errori } = await muove(browser); await pronta(page);
  await page.evaluate(o => Dividi.apri(Object.assign({ salva() {}, una() {}, doppione: () => '' }, o)), scontrino);
  const a = await page.locator('#dvParti > *').evaluateAll(v => v.map(x => x.getAnimations().map(z => [z.effect.getTiming().delay, z.effect.getTiming().duration])[0]));
  expect(a.length).toBeGreaterThan(1);
  expect(a).toEqual(a.map((_, k) => [480 + k * 90, 450])); // C2 di 02: partono a foglio arrivato (480 ms)
  expect(errori).toEqual([]);
});

test('33 · Calendario: la targhetta di un\'attività nuova cade nel giorno; quelle già lì e cambiando mese niente', async ({ browser }) => {
  const { page, errori } = await muove(browser); await pronta(page);
  await page.evaluate(() => { const P = nuovoProgetto(); P.nome = 'Squadra inventata'; D().progetti[P.id] = P; window.__pid = P.id; cur = '2026-12'; tab = 'cal'; render(); });
  // la targhetta che cade: 450 ms con la molla (le altre animazioni della griglia, come la cascata del mese, non contano)
  const cade = () => page.evaluate(() => [...document.querySelectorAll('#grid .ev')].map(x => [x.dataset.e, x.getAnimations().some(a => a.effect.getTiming().duration === 450 && a.effect.getTiming().easing.includes('1.56'))]));
  await page.evaluate(() => { D().eventi.e1 = { id: 'e1', pid: __pid, data: '2026-12-14', tipo: 'allenamento', stato: 'fatto' }; changed(); render(); });
  expect(await cade()).toEqual([['e1', true]]);
  await page.waitForTimeout(500);
  await page.evaluate(() => { D().eventi.e2 = { id: 'e2', pid: __pid, data: '2026-12-16', tipo: 'allenamento', stato: 'fatto' }; changed(); render(); });
  expect(await cade()).toEqual([['e1', false], ['e2', true]]);
  await page.evaluate(() => { cur = '2026-11'; render(); cur = '2026-12'; render(); });
  expect(await cade()).toEqual([['e1', false], ['e2', false]]);
  expect(errori).toEqual([]);
});

test('40 · data: scelta una data, il campo fa un battito (con «Riduci animazioni» no)', async ({ browser }) => {
  for (const [apri, atteso] of [[muove, 1], [ferma, 0]]) {
    const { page, errori, ctx } = await apri(browser); await pronta(page);
    const n = await page.evaluate(() => { const i = document.createElement('input'); i.type = 'date'; document.body.append(i); i.value = '2026-12-20';
      i.dispatchEvent(new Event('change', { bubbles: true })); return i.getAnimations().length; });
    expect(n).toBe(atteso);
    expect(errori).toEqual([]); await ctx.close();
  }
});

// 67.1 (02): nel tema scuro il pallino dell'interruttore spento è chiaro (var(--mut)); acceso resta com'era
test('67.1 · interruttori .pvsw nello scuro: pallino spento chiaro', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { ora: ORA, contesto: { colorScheme: 'dark' } }); await pronta(page);
  expect(await page.evaluate(() => { const box = document.createElement('div'); box.innerHTML = '<input type="checkbox" class="pvsw"><input type="checkbox" class="pvsw" checked><i style="color:var(--mut)"></i><i style="color:var(--card)"></i>';
    document.body.append(box); const [a, b, m, c] = box.children, dopo = x => getComputedStyle(x, '::after').backgroundColor;
    const r = [dopo(a) === getComputedStyle(m).color, dopo(b) === getComputedStyle(c).color]; box.remove(); return r; })).toEqual([true, true]);
  expect(errori).toEqual([]);
});

// 67.1 (voce 5, dalla 62): Impostazioni > Account > Promemoria si apre con tocchi veri e mostra la casella (prima la regola delle
// pagine nascondeva anche lo .stack dentro Promemoria)
test('67.1 · Promemoria in Account: la casella si vede e si usa', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { ora: ORA, contesto: { viewport: { width: 390, height: 844 } } }); await pronta(page);
  await page.locator('nav.tabs [data-tab="pro"]').click();
  await page.locator('#v-pro details.fold > summary', { hasText: 'Account' }).first().click();
  await expect(page.locator('body')).toHaveClass(/impPagina/);
  await page.locator('#accProm > summary').click();
  await expect(page.locator('#promem')).toBeVisible();
  await expect(page.locator('#oraProm')).toBeVisible();
  expect(errori).toEqual([]);
});
