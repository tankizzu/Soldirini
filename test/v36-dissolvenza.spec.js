// 35-36 · dissolvenza d'ingresso «ogni pezzetto da solo» (scelte di Ste del 13/12; 02 prova-ingresso-dissolvenza §3 e §4).
// A ogni tocco sulla barra in basso: le foglie visibili di Calendario, Riepilogo e Impostazioni compaiono una dopo l'altra dall'alto in basso
// (bordo alto, 4 px di tolleranza, poi da sinistra); variante A: 500 ms, passo = min(60, 1300 / (N − 1)), tempi veri senza × --t. Contenitori fermi;
// sotto lo schermo e con «Riduci animazioni» niente. Dati inventati.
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
    L: A.map(a => ({ el: nome(a.effect.target), delay: a.effect.getTiming().delay, dur: a.effect.getTiming().duration, k: a.effect.getKeyframes().map(f => +f.opacity), top: a.effect.target.getBoundingClientRect().top, left: a.effect.target.getBoundingClientRect().left, h: a.effect.target.getBoundingClientRect().bottom, cont: A.some(b => b !== a && a.effect.target.contains(b.effect.target)), c: typeof a.effect.target.className === 'string' ? a.effect.target.className : '' })),
    sotto: [...document.querySelectorAll(`#v-${t} *`)].filter(e => e.getBoundingClientRect().top > innerHeight + 40 && e.getAnimations().length).length };
}, t);

const D = 500, P = 60, MAX = 1800;
const passoDi = N => N > 1 ? Math.min(P, (MAX - D) / (N - 1)) : 0;
const fermo = page => page.evaluate(() => document.getAnimations().filter(a => !(a instanceof CSSAnimation) && !(a instanceof CSSTransition)).length);
// dall'alto in basso: il bordo alto non risale mai (oltre i 4 px di tolleranza); a pari altezza da sinistra
function dallAlto(L) { for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i];
  const pari = Math.abs(b.top - a.top) <= 4 || Math.abs(b.top + b.h - a.top - a.h) <= 8; // stessa linea: bordi alti o centri alla stessa altezza
  if (pari) expect(b.left, `${a.el} → ${b.el}`).toBeGreaterThanOrEqual(a.left); else expect(b.top, `${a.el} → ${b.el}`).toBeGreaterThan(a.top); } }

test.describe('36 · dissolvenza d’ingresso dall’alto in basso (variante A)', () => {
  test('Calendario: solo foglie, una dopo l’altra dall’alto in basso; durata e passo della variante A; ferme entro 1,9 s', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.locator('.tabs button[data-tab="rie"]').click(); await page.waitForTimeout(2000);
    const r = await apri(page, 'cal');
    const N = r.L.length; expect(N).toBe(r.n); expect(N).toBeGreaterThan(45);
    const passo = passoDi(N);
    r.L.forEach((a, i) => { expect(a.delay).toBeCloseTo(i * passo, 3); expect(a.dur).toBeCloseTo(D, 3); expect(a.k).toEqual([0, 1]); });
    expect(r.L[N - 1].delay + r.L[N - 1].dur).toBeLessThanOrEqual(MAX + 0.01);
    expect(r.L.filter(a => a.cont)).toEqual([]); // nessun contenitore animato: niente opacità annidata
    expect(r.L.some(a => a.el === '#calGiorno')).toBe(false); // la scheda del resoconto resta ferma, entra il suo contenuto
    dallAlto(r.L);
    const pos = n => r.L.findIndex(a => a.el.startsWith(n));
    expect([pos('#prev'), pos('#mese'), pos('#next')]).toEqual([0, 1, 2]); // frecce e titolo sulla stessa linea (4 px)
    expect(pos('.dow:dom')).toBeLessThan(pos('day:2026-12-01'));
    for (let g = 1; g < 31; g++) expect(pos(`day:2026-12-${String(g).padStart(2, '0')}`)).toBe(pos(`day:2026-12-${String(g + 1).padStart(2, '0')}`) - 1);
    expect(pos('#calGiornoT')).toBeGreaterThan(pos('day:2026-12-31'));
    expect(r.L.some(a => /tabs|fab|apphdr/.test(a.el))).toBe(false);
    expect(r.sotto).toBe(0);
    await page.waitForTimeout(1900);
    expect(await fermo(page)).toBe(0);
    expect(await page.evaluate(() => [...document.querySelectorAll('#v-cal .day, #v-cal .dow, .monthbar>*, #calGiornoT')].filter(e => getComputedStyle(e).opacity !== '1').length)).toBe(0);
    expect(await page.evaluate(() => document.getElementById('v-cal').classList.contains('cascata'))).toBe(false); // tolta dopo MAX + 100 ms
    expect(errori).toEqual([]);
  });

  test('toccare di nuovo la stessa voce rifà l’ingresso; cambiare mese no (resta lo scorrimento di lato)', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const a = await apri(page, 'cal'); expect(a.L.length).toBeGreaterThan(45);
    await page.waitForTimeout(2000);
    const b = await apri(page, 'cal'); expect(b.L.length).toBe(a.L.length);
    await page.waitForTimeout(2000);
    const m = await page.evaluate(() => { document.getElementById('next').click(); return document.getAnimations().filter(a => !(a instanceof CSSAnimation) && !(a instanceof CSSTransition)).length; });
    expect(m).toBe(0);
    expect(await page.evaluate(() => document.getElementById('grid').classList.contains('mA-r'))).toBe(true);
    expect(errori).toEqual([]);
  });

  test('Riepilogo: il riquadro resta fermo e le sue parti entrano dall’alto in basso; poi i quadrati; passo 60 ms', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const r = await apri(page, 'rie');
    expect(r.L.filter(a => a.cont)).toEqual([]); dallAlto(r.L);
    expect(r.L.some(a => /^\.hero/.test(a.el) || /^#rieIn$/.test(a.el))).toBe(false);
    const pos = n => r.L.findIndex(a => a.el.startsWith(n));
    expect([pos('#rPrev'), pos('#rieTitle'), pos('#rNext')]).toEqual([0, 1, 2]);
    const tit = pos('.tit:'), cifra = r.L.findIndex(a => a.el.startsWith('B:')), barra = pos('.barra');
    expect(tit).toBeGreaterThan(2); expect(tit).toBeLessThan(cifra); expect(cifra).toBeLessThan(barra);
    expect(pos('.e:Entrate')).toBeLessThan(pos('.u:Uscite'));
    const q = r.L.map((a, i) => [a.el, i]).filter(([e]) => e.startsWith('.hcel')); expect(q.length).toBeGreaterThanOrEqual(2); expect(q[0][1]).toBeGreaterThan(pos('.u:Uscite'));
    expect(passoDi(r.L.length)).toBe(60); expect(r.L[1].delay).toBeCloseTo(60, 3);
    await page.waitForTimeout(1900); expect(await fermo(page)).toBe(0); expect(await page.locator('#v-rie .hero b').evaluate(e => getComputedStyle(e).opacity)).toBe('1');
    expect(errori).toEqual([]);
  });

  test('Impostazioni: ogni riga entra intera, dall’alto in basso; poi i link in fondo', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { ...MUOVE, viewport: { width: 390, height: 1400 } });
    const r = await apri(page, 'pro');
    const righe = r.L.filter(a => /\bcard fold\b/.test(a.c)); expect(righe.length).toBeGreaterThanOrEqual(8);
    expect(r.L.some(a => /summary|\.ic|fbody/.test(a.el))).toBe(false);
    dallAlto(r.L);
    const link = r.L.map(a => a.el).filter(e => e.startsWith('A:')); expect(link).toEqual(['A:Privacy', 'A:Termini', 'A:Licenze']);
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
  test('durata vera con --t 0,7 (00): con molti pezzetti l’ultimo finisce tra 1,5 e 1,8 s dopo il tocco, non prima', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--t').trim())).toBe('.7');
    await page.locator('.tabs button[data-tab="rie"]').click(); await page.waitForTimeout(2000);
    const t = await page.evaluate(() => new Promise(ok => {
      document.querySelector('.tabs button[data-tab="cal"]').click(); const t0 = performance.now();
      const A = document.getAnimations().filter(a => !(a instanceof CSSAnimation) && !(a instanceof CSSTransition));
      const fine = Math.max(...A.map(a => a.effect.getComputedTiming().endTime));
      Promise.all(A.map(a => a.finished)).then(() => ok({ n: A.length, fine, vero: performance.now() - t0 }));
    }));
    expect(t.n).toBeGreaterThan(45);
    expect(t.fine).toBeGreaterThanOrEqual(1500); expect(t.fine).toBeLessThanOrEqual(1800.01); // tempi scritti nelle animazioni
    expect(t.vero).toBeGreaterThanOrEqual(1500); expect(t.vero).toBeLessThan(2300); // misurati sull’orologio della pagina (margine per il carico)
    expect(errori).toEqual([]);
  });
});
