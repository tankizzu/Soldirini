// 68 · §1 della spec di 02 (consegne/02-spec-68.md): ogni pagina finisce con uno spazio, così l'ultima riga resta sopra la barra,
// il + e il tondo Indietro con almeno 24 px d'aria. 104 px con la sola barra, 164 px con il + o il tondo (più la safe area).
// Barra larga, stretta e a destra; 390×844 e 540×1170. Solo dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo } = require('./helpers/app');

const OGGI = '2026-12-18T10:00:00+01:00';
async function telefono(browser, [w, h]) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, contesto: { viewport: { width: w, height: h }, reducedMotion: 'reduce' } });
  await d.page.waitForFunction(() => window.Entrate && window.Stip15 && window.Archivio && Archivio.avviata && window.ScenaArg);
  await d.page.evaluate(() => {
    const l = Stip15.nuovoLavoro('fisso'); l.id = 'lx'; l.nome = 'Ditta Esempio'; l.dal = '2025-01-01'; l.paga = { tipo: 'mensile', importo: '1800', divisore: 168 };
    for (const g of [1, 2, 3, 4, 5]) l.settimana[g] = { da: '09:00', a: '17:00', pausa: '60' };
    D().lavori = { lx: l }; D().buste = {}; D().pensione = D().pensione || {}; D().pensione.profilo = { lordoMese: '1000', dal: '2020-01', annoNascita: '1956', anniContributi: '30', prima: 'dipendente', updatedAt: 1 }; D().entrate = { 'v24|risposta': { risposta: 'no', updatedAt: 1 } };
    D().spesePers = { s1: { id: 's1', data: '2026-12-02', importo: 48.5, cat: 'spesa', nota: 'Spesa inventata', created: 1, updatedAt: 1 } };
    D().entrateExtra = { e1: { id: 'e1', data: '2026-12-03', importo: 40, tipo: 'regalo', nota: 'Regalo inventato', meseConto: '2026-12', updatedAt: 1 } };
    changed(); cur = '2026-12'; rieMode = 'mese'; vaiA('rie'); scrollTo(0, 0);
  });
  return d;
}
// in fondo alla pagina: aria fra l'ultima cosa visibile della sezione e la cosa più alta che galleggia (barra, +, tondi)
const misura = page => page.evaluate(async () => {
  scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }); await new Promise(r => setTimeout(r, 150));
  const vede = e => { if (!e) return false; const s = getComputedStyle(e), r = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0; };
  // dentro un <details> chiuso si vede solo il suo <summary> (e solo se lui stesso non è dentro un altro chiuso)
  const chiuso = e => { for (let d = e.parentElement && e.parentElement.closest('details'); d; d = d.parentElement && d.parentElement.closest('details')) {
    if (!d.open) { const s = e.closest('summary'); if (!s || s.parentElement !== d) return true; } } return false; };
  const sez = [...document.querySelectorAll('main>section')].find(vede);
  let basso = 0; for (const e of sez.querySelectorAll('*')) { if (!vede(e) || e.closest('[hidden]')) continue; if (chiuso(e)) continue; const p = getComputedStyle(e).position; if (p === 'fixed' || p === 'sticky') continue;
    if (e.children.length && [...e.children].some(vede)) continue; basso = Math.max(basso, e.getBoundingClientRect().bottom); }
  const gall = ['nav.tabs', '.fab', '#tondoInd', '#tondoImp'].map(s => document.querySelector(s)).filter(vede);
  const sopra = Math.min(...gall.map(e => e.getBoundingClientRect().top));
  let ult = null; for (const e of sez.querySelectorAll('*')) { if (vede(e) && !chiuso(e) && !e.closest('[hidden]') && Math.round(e.getBoundingClientRect().bottom) === Math.round(basso)) ult = e.tagName + '.' + e.className + ' ' + (e.textContent || '').slice(0, 25); }
  return { ult, h: innerHeight, sh: document.documentElement.scrollHeight, y: scrollY, sez: sez.id, aria: Math.round(sopra - basso), pad: getComputedStyle(document.querySelector('main')).paddingBottom, conTondo: document.body.classList.contains('conTondo') || document.body.classList.contains('impPagina') };
});
const PAGINE = [['rie', 104], ['cal', 164], ['tas', 104], ['pen', 164], ['ris', 164], ['ext', 164], ['pro', 104]];

for (const misure of [[390, 844], [540, 1170]]) for (const barra of ['larga', 'stretta', 'destra'])
  test(`spazio in fondo · ${misure.join('×')} · barra ${barra}`, async ({ browser }) => {
    const { page, errori } = await telefono(browser, misure);
    if (barra === 'destra') await page.evaluate(() => { impost().barra = 'dx'; document.documentElement.dataset.barra = 'dx'; });
    for (const [t, pad] of PAGINE) {
      await page.evaluate(x => vaiA(x), t); await page.waitForTimeout(100);
      if (barra === 'stretta') await page.evaluate(() => document.body.classList.add('barStretta'));
      const m = await misura(page);
      expect.soft(m.pad, `${t}: spazio in fondo (${JSON.stringify(m)})`).toBe(pad + 'px');
      expect.soft(m.conTondo || t === 'cal', `${t}: tondo o + come atteso`).toBe(pad === 164);
      expect.soft(m.aria, `${t}: aria sopra la barra (${JSON.stringify(m)})`).toBeGreaterThanOrEqual(24);
    }
    // Impostazioni, una sezione aperta come pagina (tondo Indietro delle Impostazioni): 164
    await page.evaluate(() => { vaiA('pro'); scrollTo(0, 0); });
    await page.locator('#v-pro details.fold > summary', { hasText: 'Account' }).first().click();
    await expect(page.locator('body')).toHaveClass(/impPagina/); await page.waitForTimeout(500);
    if (barra === 'stretta') await page.evaluate(() => document.body.classList.add('barStretta'));
    const m = await misura(page);
    expect.soft(m.pad, 'Impostazioni › Account: spazio in fondo').toBe('164px');
    expect.soft(m.aria, `Impostazioni › Account: aria (${JSON.stringify(m)})`).toBeGreaterThanOrEqual(24);
    expect(errori).toEqual([]);
  });

// 68 · nota di 02: a 320 px la riga dei Movimenti dei risparmi non schiaccia la scritta (almeno metà della larghezza)
test('Risparmi › Movimenti a 320 px: la scritta ha almeno metà della riga e non va a capo parola per parola', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: '2026-12-18T10:00:00+01:00', contesto: { viewport: { width: 320, height: 700 }, reducedMotion: 'reduce' } });
  await page.waitForFunction(() => window.Archivio && Archivio.avviata);
  await page.evaluate(() => { const r = D().risparmi || (D().risparmi = {}); r['mv:prova1'] = { id: 'prova1', data: '2026-12-03', importo: 50, nota: '', updatedAt: 1 }; changed(); vaiA('ris'); });
  const riga = page.locator('#risBody .fxr').first();
  await riga.evaluate(e => { e.closest('details') && (e.closest('details').open = true); });
  await expect(riga).toBeVisible();
  const m = await riga.evaluate(e => { const r = e.getBoundingClientRect(), t = e.querySelector('.tx').getBoundingClientRect(), b = e.querySelector('.tx b'); return { riga: r.width, tx: t.width, righe: Math.round(b.getBoundingClientRect().height / parseFloat(getComputedStyle(b).lineHeight || 20)) }; });
  expect(m.tx).toBeGreaterThanOrEqual(m.riga / 2);
  expect(m.righe).toBeLessThanOrEqual(1);
  expect(errori).toEqual([]);
});

// 68, revisione di 02 (23/12): sotto i 360 px l'icona dei pulsantoni va dietro la scritta, al 35 %, più in basso e a destra;
// la riga piccola va a capo senza puntini. Sopra i 360 px resta tutto come prima.
test('pulsantoni del Riepilogo a 320 e a 390 px: icona e riga piccola', async ({ browser }) => {
  const leggi = async w => {
    const { page } = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, contesto: { viewport: { width: w, height: 800 }, reducedMotion: 'reduce' } });
    await page.waitForFunction(() => window.Archivio && Archivio.avviata);
    await page.evaluate(() => {
      D().entrate = { 'v24|risposta': { risposta: 'no', updatedAt: 1 } };
      D().daConfermare = { c1: { id: 'c1', data: '2026-12-10', importo: 230, nome: 'Nome Inventato', meseConto: '2026-12', impronta: 'x', origine: 'banca', created: 1, updatedAt: 1 } };
      changed(); cur = '2026-12'; rieMode = 'mese'; vaiA('rie');
    });
    return page.evaluate(() => {
      const b = [...document.querySelectorAll('#rieQuad .heroDet>button.hcel')].find(x => /da confermare/.test(x.textContent));
      const ic = getComputedStyle(b.querySelector('svg.qi')), n = b.querySelector('small.nota'), tx = b.querySelector('b');
      return { op: +ic.opacity, right: ic.right, zIc: +ic.zIndex, zTx: +getComputedStyle(tx).zIndex, ws: getComputedStyle(n).whiteSpace, righe: Math.round(n.getBoundingClientRect().height / parseFloat(getComputedStyle(n).lineHeight || 16)) };
    });
  };
  const s = await leggi(320), l = await leggi(390);
  expect([s.op, s.right, s.ws]).toEqual([0.35, '-22px', 'normal']);
  expect(s.zTx).toBeGreaterThan(s.zIc);
  expect([l.op, l.right, l.ws]).toEqual([0.75, '-10px', 'nowrap']);
});
