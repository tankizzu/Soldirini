// 42 · scelta di Ste (14/12, scheda delle 16:12): nel Riepilogo la cascata d'ingresso (variante A, entro 1,8 s) riparte uguale all'apertura
// quando cambia il periodo: frecce del mese (e scorrimento col dito, che le tocca), Mese ↔ Anno. Tocchi veloci: la nuova sostituisce
// quella in corso. Con «Riduci animazioni» niente. Il Calendario resta com'era. Dati inventati (D-089).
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
const fai = (page, t, js) => page.evaluate(([t, js]) => {
  (0, eval)(js);
  const A = document.getAnimations().filter(a => !(a instanceof CSSAnimation) && !(a instanceof CSSTransition));
  const nome = e => e.id ? '#' + e.id : e.dataset.day ? 'day:' + e.dataset.day : (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).join('.') : e.tagName) + ':' + (e.textContent || '').trim().slice(0, 14);
  const op = a => a.effect.getKeyframes().some(f => f.opacity !== undefined);
  const L = A.map(a => { const r = a.effect.target.getBoundingClientRect(); return { el: nome(a.effect.target) + (a.effect.pseudoElement || ''), delay: a.effect.getTiming().delay, dur: a.effect.getTiming().duration,
    op: op(a), k: a.effect.getKeyframes().map(f => f.opacity === undefined ? null : +f.opacity), top: r.top, left: r.left, ps: a.effect.pseudoElement || '',
    cont: op(a) && !a.effect.pseudoElement && A.some(b => b !== a && op(b) && !b.effect.pseudoElement && a.effect.target.contains(b.effect.target)), c: typeof a.effect.target.className === 'string' ? a.effect.target.className : '' }; })
    .sort((a, b) => a.delay - b.delay);
  return { n: +document.getElementById('v-' + t).dataset.pezzi, righe: +document.getElementById('v-' + t).dataset.righe, L,
    sotto: [...document.querySelectorAll(`#v-${t} *`)].filter(e => e.getBoundingClientRect().top > innerHeight + 40 && e.getAnimations().length).length };
}, [t, js]);
const apri = (page, t) => fai(page, t, `document.querySelector('.tabs button[data-tab="${t}"]').click()`);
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


// tutto visibile alla fine: nessun elemento (né ::before/::after) del Riepilogo resta a opacità 0 o con un'animazione dell'ingresso addosso
const tuttoVisibile = page => page.evaluate(() => [...document.querySelectorAll('#v-rie *')].filter(e => e.checkVisibility() &&
  (getComputedStyle(e).opacity === '0' || e.getAnimations().some(a => !(a instanceof CSSAnimation) && !(a instanceof CSSTransition)) ||
  ['::before', '::after'].some(p => getComputedStyle(e, p).content !== 'none' && getComputedStyle(e, p).opacity === '0')))
  .map(e => e.id || e.className || e.tagName));
const scorrimento = page => page.evaluate(() => ['rieTot', 'rieAnno'].filter(id => document.getElementById(id)?.classList.contains('mA-r') || document.getElementById(id)?.classList.contains('mA-l')));

test.describe('42 · nel Riepilogo la cascata riparte cambiando periodo, uguale all’apertura', () => {
  for (const [nome, js] of [['freccia avanti', "document.getElementById('srDopo').click()"], ['freccia indietro', "document.getElementById('srPrima').click()"]])
    test(`C1 ${nome}: stessi tempi e ordine dell’apertura, niente compare subito, niente scorrimento di lato`, async ({ browser }) => {
      const { page, errori } = await telefono(browser);
      const a = await apri(page, 'rie'); await page.waitForTimeout(2000);
      const r = await fai(page, 'rie', js);
      // 55 (S2): le frecce sono quelle della scena; la scena resta ferma (non riparte), la cascata è quella sotto
      expect(r.L.length).toBe(r.n); expect(r.n).toBeGreaterThan(5); expect(Math.abs(r.n - a.n)).toBeLessThanOrEqual(Math.max(6, a.n / 2)); // 55: sotto la scena entrano meno pezzi, cambiano di più da un mese all'altro
      tempi(r.L); dallAlto(r.L); expect(r.L.filter(x => x.cont)).toEqual([]);
      expect(r.L.filter(x => /^#sr(?!Frase|Dove|EU|BarreEU)|scelta|eroe/.test(x.el))).toEqual([]); expect(r.L.some(x => x.el.startsWith('#srDove'))).toBe(true); // 60 (S5): in Tutto niente frase, entra «Dove guardare»
      expect(await scorrimento(page)).toEqual([]);
      await page.evaluate(() => { for (const a of document.getAnimations()) { a.pause(); a.currentTime = 60; } });
      expect(await subito(page, 'rie')).toEqual([]);
      await page.evaluate(() => { for (const a of document.getAnimations()) a.play(); });
      await page.waitForTimeout(1900); expect(await fermo(page)).toBe(0); expect(await tuttoVisibile(page)).toEqual([]);
      expect(errori).toEqual([]);
    });

  test('C2 Mese → Anno → Mese: ogni volta la cascata riparte; un nuovo disegno dello stesso periodo no', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await apri(page, 'rie'); await page.waitForTimeout(2000);
    const anno = await fai(page, 'rie', "document.getElementById('srQuando').click()"); // 55 (S2): tocco sul nome del mese
    expect(await page.evaluate(() => rieMode)).toBe('anno'); expect(anno.L.length).toBe(anno.n); expect(anno.n).toBeGreaterThan(5); tempi(anno.L); dallAlto(anno.L);
    await page.waitForTimeout(2000); expect(await tuttoVisibile(page)).toEqual([]);
    const mese = await fai(page, 'rie', "document.getElementById('srQuando').click()");
    expect(await page.evaluate(() => rieMode)).toBe('mese'); expect(mese.L.length).toBe(mese.n); expect(mese.n).toBeGreaterThan(5); tempi(mese.L);
    await page.waitForTimeout(2000);
    // stesso periodo, nessun cambio: un nuovo disegno (es. dopo un salvataggio) non rifà la cascata
    expect(await fai(page, 'rie', 'render()').then(x => x.L.length)).toBe(0);
    expect(errori).toEqual([]);
  });

  test('C3 tocchi veloci sulle frecce: la cascata nuova sostituisce quella in corso; alla fine nessun pezzo resta invisibile', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await apri(page, 'rie'); await page.waitForTimeout(2000);
    for (let i = 0; i < 6; i++) { await page.locator('#srDopo').click({ force: true }); await page.waitForTimeout(70); }
    await page.locator('#srPrima').click({ force: true });
    // 63 (riquadro 12): il nome del mese ha la sua uscita verso la freccia, fuori dalla cascata
    const r = await page.evaluate(() => { const A = document.getAnimations().filter(a => !(a instanceof CSSAnimation) && !(a instanceof CSSTransition) && a.effect?.target?.id !== 'srQTesto');
      return { attive: A.length, pezzi: +document.getElementById('v-rie').dataset.pezzi, cur }; });
    expect(r.cur).toBe('2027-05'); expect(r.attive).toBe(r.pezzi); // solo l'ultima cascata, nessuna rimasta a metà
    await page.waitForTimeout(1900); expect(await fermo(page)).toBe(0); expect(await tuttoVisibile(page)).toEqual([]);
    expect(errori).toEqual([]);
  });

  test('C4 «Riduci animazioni»: cambiando periodo o Mese/Anno niente cascata e niente scorrimento, tutto subito', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { reducedMotion: 'reduce' });
    await apri(page, 'rie');
    for (const js of ["document.getElementById('srDopo').click()", "document.getElementById('srQuando').click()"]) {
      const n = await page.evaluate(js => { (0, eval)(js); return document.getAnimations().filter(a => !(a instanceof CSSAnimation) && !(a instanceof CSSTransition)).length; }, js);
      expect(n).toBe(0); expect(await scorrimento(page)).toEqual([]); expect(await tuttoVisibile(page)).toEqual([]);
    }
    expect(errori).toEqual([]);
  });

  test('C5 dalla 56 (Scena S3, 02 §9) anche nel Calendario le frecce del mese rifanno la cascata, senza scorrimento di lato', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await apri(page, 'cal'); await page.waitForTimeout(2000);
    expect((await fai(page, 'cal', "document.getElementById('next').click()")).L.length).toBeGreaterThan(0);
    expect(await page.evaluate(() => document.getElementById('grid').classList.contains('mA-r'))).toBe(false);
    expect(errori).toEqual([]);
  });
});
