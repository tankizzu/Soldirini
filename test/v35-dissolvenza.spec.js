// 35 · dissolvenza d'ingresso, variante più lenta, «ogni pezzetto da solo» (scelta di Ste del 13/12; 02 prova-ingresso-dissolvenza §3).
// A ogni tocco sulla barra in basso: ogni pezzetto visibile di Calendario, Riepilogo e Impostazioni compare da solo, in ordine di lettura,
// 380 ms × --t di sola opacità, passo = min(70, 520 / (N − 1)) ms. Sotto lo schermo e con «Riduci animazioni» niente. Dati inventati.
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo } = require('./helpers/app');

const OGGI = '2026-12-12T10:00:00+01:00';
const MUOVE = { reducedMotion: 'no-preference' };
async function telefono(browser, contesto = MUOVE) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, contesto });
  await d.page.waitForFunction(() => window.Entrate && window.Stip15 && window.Archivio && Archivio.avviata && window.IconaQ);
  await d.page.evaluate(() => {
    const l = Stip15.nuovoLavoro('fisso'); l.id = 'lx'; l.nome = 'Ditta Esempio'; l.dal = '2026-11-01'; l.paga = { tipo: 'mensile', importo: '1800', divisore: 168 };
    for (const g of [1, 2, 3, 4, 5]) l.settimana[g] = { da: '09:00', a: '17:00', pausa: '60' };
    D().lavori = { lx: l }; D().buste = {};
    D().spesePers = { s1: { id: 's1', data: '2026-12-02', importo: 48, cat: 'spesa', nota: 'Spesa inventata', created: 1, updatedAt: 1 } };
    D().entrate = { 'v24|risposta': { risposta: 'no', updatedAt: 1 } };
    changed(); cur = '2026-12'; selDay = '2026-12-12'; vaiA('cal'); scrollTo(0, 0);
  });
  return d;
}
// tocca la voce della barra e legge subito le animazioni dell'ingresso (quelle fatte da animazioni.js, non le CSS)
const apri = (page, t) => page.evaluate(t => {
  document.querySelector(`.tabs button[data-tab="${t}"]`).click();
  const A = document.getAnimations().filter(a => !(a instanceof CSSAnimation) && !(a instanceof CSSTransition));
  const nome = e => e.id ? '#' + e.id : e.dataset.day ? 'day:' + e.dataset.day : (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).join('.') : e.tagName) + ':' + (e.textContent || '').trim().slice(0, 14);
  return { n: +document.getElementById('v-' + t).dataset.pezzi,
    L: A.map(a => ({ el: nome(a.effect.target), delay: a.effect.getTiming().delay, dur: a.effect.getTiming().duration, k: a.effect.getKeyframes().map(f => +f.opacity), c: typeof a.effect.target.className === 'string' ? a.effect.target.className : '' })),
    sotto: [...document.querySelectorAll(`#v-${t} *`)].filter(e => e.getBoundingClientRect().top > innerHeight + 40 && e.getAnimations().length).length };
}, t);

test.describe('35 · dissolvenza d’ingresso', () => {
  test('Calendario: ogni pezzetto da solo, in ordine di lettura; passo e durata giusti; finisce entro 900 ms', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.locator('.tabs button[data-tab="rie"]').click(); await page.waitForTimeout(1100);
    const r = await apri(page, 'cal');
    const N = r.L.length; expect(N).toBe(r.n); expect(N).toBeGreaterThan(45); // frecce, titolo, pulsanti, 7 nomi dei giorni, ogni casella, il resoconto
    const passo = Math.min(70, 520 / (N - 1));
    r.L.forEach((a, i) => { expect(a.delay).toBeCloseTo(i * passo, 3); expect(a.dur).toBeCloseTo(380 * 0.7, 3); expect(a.k).toEqual([0, 1]); });
    expect(r.L[0].delay).toBe(0); expect(r.L[N - 1].delay).toBeLessThanOrEqual(520.001);
    const pos = n => r.L.findIndex(a => a.el.startsWith(n));
    expect([pos('#prev'), pos('#mese'), pos('#next')]).toEqual([0, 1, 2]); // «‹», titolo, «›» come si leggono
    expect(pos('.dow:lun')).toBeLessThan(pos('.dow:dom'));
    expect(pos('.dow:dom')).toBeLessThan(pos('day:2026-12-01'));
    for (let g = 1; g < 31; g++) expect(pos(`day:2026-12-${String(g).padStart(2, '0')}`)).toBe(pos(`day:2026-12-${String(g + 1).padStart(2, '0')}`) - 1); // casella per casella
    expect(pos('#calGiorno')).toBeLessThan(pos('#calGiornoT')); // la scheda prima del suo titolo
    expect(r.L.some(a => /tabs|fab|apphdr/.test(a.el))).toBe(false); // barra in basso, + e testata fermi
    expect(r.sotto).toBe(0); // sotto lo schermo niente animazione
    await page.waitForTimeout(1000);
    expect(await page.evaluate(() => document.getAnimations().filter(a => !(a instanceof CSSAnimation) && !(a instanceof CSSTransition)).length)).toBe(0); // tutte finite
    expect(await page.evaluate(() => [...document.querySelectorAll('#v-cal .day, #v-cal .dow, #calGiorno, .monthbar>*')].filter(e => getComputedStyle(e).opacity !== '1').length)).toBe(0);
    expect(await page.evaluate(() => document.getElementById('v-cal').classList.contains('cascata'))).toBe(false); // tolta dopo 1000 ms
    expect(errori).toEqual([]);
  });

  test('toccare di nuovo la stessa voce rifà l’ingresso; cambiare mese no (resta lo scorrimento di lato)', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const a = await apri(page, 'cal'); expect(a.L.length).toBeGreaterThan(45);
    await page.waitForTimeout(1100);
    const b = await apri(page, 'cal'); expect(b.L.length).toBe(a.L.length);
    await page.waitForTimeout(1100);
    const m = await page.evaluate(() => { document.getElementById('next').click(); return document.getAnimations().filter(a => !(a instanceof CSSAnimation) && !(a instanceof CSSTransition)).length; });
    expect(m).toBe(0);
    expect(await page.evaluate(() => document.getElementById('grid').classList.contains('mA-r'))).toBe(true);
    expect(errori).toEqual([]);
  });

  test('Riepilogo: il riquadro prima delle sue parti, poi i quadrati da sinistra a destra', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const r = await apri(page, 'rie');
    const pos = n => r.L.findIndex(a => a.el.startsWith(n));
    expect([pos('#rPrev'), pos('#rieTitle'), pos('#rNext')]).toEqual([0, 1, 2]);
    const hero = pos('.hero'), tit = pos('.tit:'), cifra = r.L.findIndex(a => a.el.startsWith('B:')), barra = pos('.barra');
    expect(hero).toBeGreaterThan(2); expect(hero).toBeLessThan(tit); expect(tit).toBeLessThan(cifra); expect(cifra).toBeLessThan(barra);
    expect(pos('.e:Entrate')).toBeLessThan(pos('.u:Uscite'));
    const q = r.L.map((a, i) => [a.el, i]).filter(([e]) => e.startsWith('.hcel'));
    expect(q.length).toBeGreaterThanOrEqual(2); expect(q[0][1]).toBeGreaterThan(pos('.u:Uscite'));
    const passo = Math.min(70, 520 / (r.L.length - 1)); expect(r.L[r.L.length - 1].delay).toBeCloseTo((r.L.length - 1) * passo, 3);
    await page.waitForTimeout(1000); expect(await page.locator('#v-rie .hero b').evaluate(e => getComputedStyle(e).opacity)).toBe('1');
    expect(errori).toEqual([]);
  });

  test('Impostazioni: ogni riga è un pezzetto unico; poi i link in fondo; poco più di 10 pezzetti con il passo di 70 ms o quasi', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { ...MUOVE, viewport: { width: 390, height: 1400 } });
    const r = await apri(page, 'pro');
    const righe = r.L.filter(a => /\bcard fold\b/.test(a.c)); expect(righe.length).toBeGreaterThanOrEqual(8);
    expect(r.L.some(a => /summary|\.ic|fbody/.test(a.el))).toBe(false); // la riga entra intera, con icona, nome, valore e ›
    const link = r.L.map(a => a.el).filter(e => e.startsWith('A:')); expect(link).toEqual(['A:Privacy', 'A:Termini', 'A:Licenze']);
    expect(r.L.findIndex(a => a.el === 'A:Privacy')).toBeGreaterThan(r.L.map(a => /\bcard fold\b/.test(a.c)).lastIndexOf(true));
    expect(errori).toEqual([]);
  });

  test('«Riduci animazioni»: nessuna dissolvenza, tutto compare subito', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { reducedMotion: 'reduce' });
    for (const t of ['rie', 'pro', 'cal']) { const r = await apri(page, t); expect(r.L).toEqual([]); }
    expect(await page.evaluate(() => [...document.querySelectorAll('#v-cal .day')].every(e => getComputedStyle(e).opacity === '1'))).toBe(true);
    expect(errori).toEqual([]);
  });

  test('le altre pagine (Tasse) non cambiano: niente dissolvenza pezzetto per pezzetto', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const n = await page.evaluate(() => { vaiA('tas'); return document.getAnimations().filter(a => !(a instanceof CSSAnimation) && !(a instanceof CSSTransition)).length; });
    expect(n).toBe(0);
    expect(errori).toEqual([]);
  });
});
