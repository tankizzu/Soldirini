// 35-36-40 · dissolvenza d'ingresso «ogni pezzetto da solo» (scelte di Ste del 13/12; 02 prova-ingresso-dissolvenza §3 e §4).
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
  const op = a => a.effect.getKeyframes().some(f => f.opacity !== undefined);
  const L = A.map(a => { const r = a.effect.target.getBoundingClientRect(); return { el: nome(a.effect.target) + (a.effect.pseudoElement || ''), delay: a.effect.getTiming().delay, dur: a.effect.getTiming().duration,
    op: op(a), k: a.effect.getKeyframes().map(f => f.opacity === undefined ? null : +f.opacity), top: r.top, left: r.left, ps: a.effect.pseudoElement || '',
    cont: op(a) && !a.effect.pseudoElement && A.some(b => b !== a && op(b) && !b.effect.pseudoElement && a.effect.target.contains(b.effect.target)), c: typeof a.effect.target.className === 'string' ? a.effect.target.className : '' }; })
    .sort((a, b) => a.delay - b.delay);
  return { n: +document.getElementById('v-' + t).dataset.pezzi, righe: +document.getElementById('v-' + t).dataset.righe, L,
    sotto: [...document.querySelectorAll(`#v-${t} *`)].filter(e => e.getBoundingClientRect().top > innerHeight + 40 && e.getAnimations().length).length };
}, t);
// 40 (02 §6): fermate le animazioni a 60 ms dal tocco, nessun testo, icona o fondo sullo schermo è già lì «da solo»:
// ogni testo (o immagine, svg, campo, ::before/::after con contenuto) sta dentro un pezzo che entra in dissolvenza, e ogni fondo, bordo
// od ombra fuori da quei pezzi entra con i suoi colori. Restituisce l'elenco di quelli che non lo fanno.
const subito = (page, t) => page.evaluate(t => {
  const A = document.getAnimations().filter(a => !(a instanceof CSSAnimation) && !(a instanceof CSSTransition));
  const opac = new Set(A.filter(a => !a.effect.pseudoElement && a.effect.getKeyframes().some(f => f.opacity !== undefined)).map(a => a.effect.target));
  const colori = new Set(A.filter(a => !a.effect.pseudoElement && !a.effect.getKeyframes().some(f => f.opacity !== undefined)).map(a => a.effect.target));
  const pseudo = new Set(A.filter(a => a.effect.pseudoElement).map(a => a.effect.target));
  const dentro = e => { for (let x = e; x; x = x.parentElement) if (opac.has(x)) return true; return false; };
  const radici = [document.getElementById('v-' + t), ...(t === 'cal' ? [document.getElementById('fab')] : [])];
  const niente = c => !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c);
  const fuori = [];
  for (const R of radici) for (const e of [R, ...R.querySelectorAll('*')]) {
    if (e === R && R.id) continue; if (e.closest('[hidden],[data-senza-cascata]') || (e.checkVisibility && !e.checkVisibility())) continue;
    const r = e.getBoundingClientRect(); if (r.width <= 1 || r.height <= 1 || r.top >= innerHeight || r.bottom <= 0) continue; // .vh (1 px) solo per i lettori di schermo
    const cs = getComputedStyle(e), testo = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) || /^(IMG|SVG|INPUT|SELECT|TEXTAREA|PROGRESS|CANVAS)$/i.test(e.tagName);
    if (testo && !dentro(e)) fuori.push('testo:' + (e.id || e.className || e.tagName) + ':' + (e.textContent || '').trim().slice(0, 20));
    const fondo = !niente(cs.backgroundColor) || cs.backgroundImage !== 'none' || cs.boxShadow !== 'none';
    if (fondo && !dentro(e) && !colori.has(e)) fuori.push('fondo:' + (e.id || e.className || e.tagName));
    for (const ps of ['::before', '::after']) { const c = getComputedStyle(e, ps); if (c.content === 'none' || c.content === 'normal' || c.display === 'none') continue;
      const vede = !/^(""|'')$/.test(c.content) || !niente(c.backgroundColor) || c.backgroundImage !== 'none';
      if (vede && !dentro(e) && !pseudo.has(e)) fuori.push('pseudo:' + (e.id || e.className || e.tagName) + ps); }
  }
  return fuori;
}, t);

const D = 455, MAX = 1300; // 65 (A10): ogni pezzo 455 ms (35% di 1,3 s), fine entro 1,3 s
const fermo = page => page.evaluate(() => document.getAnimations().filter(a => !(a instanceof CSSAnimation) && !(a instanceof CSSTransition)).length);
// dall'alto in basso: in ordine di partenza il bordo alto non risale mai (oltre i 4 px); nella stessa riga da sinistra
function dallAlto(L) { for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i];
  if (Math.abs(b.top - a.top) <= 4) { if (b.delay > a.delay) expect(b.left, `${a.el} → ${b.el}`).toBeGreaterThanOrEqual(a.left - 0.5); }
  else expect(b.top, `${a.el} → ${b.el}`).toBeGreaterThan(a.top - 4); } }
// tempi della variante A per righe: passo tra le righe ≤ 60 ms, dentro la riga ≤ 30 ms, ogni pezzo 500 ms, fine entro 1,8 s
function tempi(L) { for (const a of L) expect(a.dur).toBeCloseTo(D, 3);
  expect(Math.max(...L.map(a => a.delay + a.dur))).toBeLessThanOrEqual(MAX + 0.01);
  for (let i = 1; i < L.length; i++) expect(L[i].delay - L[i - 1].delay).toBeGreaterThanOrEqual(-0.01); }

test.describe('36-40 · dissolvenza d’ingresso dall’alto in basso (variante A, pezzi trovati da soli)', () => {
  test('Calendario: tutti i pezzi entrano, niente compare subito; dall’alto in basso per righe; niente opacità annidata; fermi entro 1,9 s', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.locator('.tabs button[data-tab="rie"]').click(); await page.waitForTimeout(2000);
    const r = await apri(page, 'cal');
    const N = r.L.length; expect(N).toBe(r.n); expect(N).toBeGreaterThan(100); expect(r.righe).toBeGreaterThan(20);
    tempi(r.L); dallAlto(r.L);
    for (const a of r.L) if (a.op) expect(a.k).toEqual([0, 1]);
    expect(r.L.filter(a => a.cont)).toEqual([]); // niente opacità annidata
    expect(r.L.find(a => a.el === '#calGiorno').op).toBe(false); // la scheda del resoconto è una cornice: entrano i suoi colori
    const pos = n => r.L.findIndex(a => a.el.startsWith(n));
    expect(pos('#prev')).toBeLessThan(pos('#next')); expect(pos('#next')).toBeLessThan(pos('day:2026-12-01'));
    expect(pos('.dow:dom')).toBeLessThan(pos('day:2026-12-01'));
    for (let g = 1; g < 31; g++) expect(pos(`day:2026-12-${String(g).padStart(2, '0')}`)).toBeLessThan(pos(`day:2026-12-${String(g + 1).padStart(2, '0')}`));
    expect(pos('#calGiornoT')).toBeGreaterThan(pos('day:2026-12-31'));
    expect(pos('#fab')).toBeGreaterThan(pos('day:2026-12-31')); // anche il + entra
    expect(r.L.some(a => /tabs|apphdr/.test(a.el))).toBe(false);
    expect(r.sotto).toBe(0);
    await page.evaluate(() => { for (const a of document.getAnimations()) { a.pause(); a.currentTime = 60; } });
    expect(await subito(page, 'cal')).toEqual([]);
    await page.evaluate(() => { for (const a of document.getAnimations()) a.play(); });
    await page.waitForTimeout(1900);
    expect(await fermo(page)).toBe(0);
    expect(await page.evaluate(() => [...document.querySelectorAll('#v-cal .day, #v-cal .dow, .monthbar>*, #calGiornoT, .sprow')].filter(e => getComputedStyle(e).opacity !== '1').length)).toBe(0);
    expect(await page.evaluate(() => document.getElementById('v-cal').classList.contains('cascata'))).toBe(false); // tolta dopo MAX + 100 ms
    expect(errori).toEqual([]);
  });

  test('toccare di nuovo la stessa voce rifà l’ingresso; dalla 56 (02 §9) anche cambiare mese, senza scorrimento di lato', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const a = await apri(page, 'cal'); expect(a.L.length).toBeGreaterThan(100);
    await page.waitForTimeout(2000);
    const b = await apri(page, 'cal'); expect(b.L.length).toBe(a.L.length);
    await page.waitForTimeout(2000);
    const m = await page.evaluate(() => { document.getElementById('next').click(); return document.getAnimations().filter(a => !(a instanceof CSSAnimation) && !(a instanceof CSSTransition)).length; });
    expect(m).toBeGreaterThan(0);
    expect(await page.evaluate(() => document.getElementById('grid').classList.contains('mA-r'))).toBe(false);
    expect(errori).toEqual([]);
  });

  test('Riepilogo: la scena in cima resta ferma, sotto entra tutto dall’alto in basso (frase, quadrati); niente compare subito', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const r = await apri(page, 'rie');
    expect(r.L.filter(a => a.cont)).toEqual([]); dallAlto(r.L); tempi(r.L);
    // 55 (S2): il riquadro scuro è nascosto, in cima c'è la scena: ha la sua entrata e resta fuori dalla cascata; la frase sotto entra, poi i quadrati
    expect(r.L.filter(x => /^#sr(?!Frase|Dove|EU|BarreEU)|scelta|eroe/.test(x.el))).toEqual([]); // 60 (S5): in Tutto sotto la scena entrano «Dove guardare» e «Entrate e uscite»
    const pos = n => r.L.findIndex(a => a.el.startsWith(n));
    expect(pos('#srDove')).toBeGreaterThanOrEqual(0);
    const q = r.L.map((a, i) => [a.el, i]).filter(([e]) => e.startsWith('.hcel')); q.forEach(([, i]) => expect(i).toBeGreaterThan(pos('#srDove')));
    await page.evaluate(() => { for (const a of document.getAnimations()) { a.pause(); a.currentTime = 60; } });
    expect(await subito(page, 'rie')).toEqual([]);
    await page.evaluate(() => { for (const a of document.getAnimations()) a.play(); });
    await page.waitForTimeout(1900); expect(await fermo(page)).toBe(0); expect(await page.locator('#srDove').evaluate(e => getComputedStyle(e).opacity)).toBe('1');
    expect(errori).toEqual([]);
  });

  test('Impostazioni: le righe sono cornici, il loro contenuto (e la freccia ›) entra dall’alto in basso; poi i link e i puntini in fondo', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { ...MUOVE, viewport: { width: 390, height: 1400 } });
    const r = await apri(page, 'pro');
    // 62 (tela I1): le righe non sono più schede; la cornice è il tondo grigio dell'icona, che entra senza dissolvenza
    const righe = r.L.filter(a => a.c === 'ic'); expect(righe.length).toBeGreaterThanOrEqual(8); expect(righe.every(a => !a.op)).toBe(true);
    // entrano dall'alto il titolo, nome e stato di ogni riga (la spiegazione è nella riga sotto, al posto dello stato quando non c'è), e i titoli dei gruppi
    expect(r.L.filter(a => a.c === 'impTit').length).toBe(1);
    expect(r.L.filter(a => a.c === 'nome').length).toBeGreaterThanOrEqual(8); expect(r.L.filter(a => a.c === 'stato').length).toBeGreaterThanOrEqual(8); expect(r.L.filter(a => a.c === 'sezt').length).toBe(3);
    dallAlto(r.L); tempi(r.L);
    const link = r.L.map(a => a.el).filter(e => e.startsWith('A:')); expect(link).toEqual(['A:Privacy', 'A:Termini', 'A:Licenze']);
    await page.evaluate(() => { for (const a of document.getAnimations()) { a.pause(); a.currentTime = 60; } });
    expect(await subito(page, 'pro')).toEqual([]);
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
    expect(t.n).toBeGreaterThan(100);
    expect(t.fine).toBeGreaterThanOrEqual(1250); expect(t.fine).toBeLessThanOrEqual(1300.01); // 65 (A10): 1,3 s; // tempi scritti nelle animazioni
    expect(t.vero).toBeGreaterThanOrEqual(1250); expect(t.vero).toBeLessThan(1900); // misurati sull’orologio della pagina (margine per il carico)
    expect(errori).toEqual([]);
  });
});
