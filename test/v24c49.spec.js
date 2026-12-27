// 24c.49 (02, proposta 08/12/2026, §5): interfaccia più ordinata e animazioni. Solo aspetto: spazi (A1), barra del mese (A2),
// caselle del riquadro (A3), calendario (A4), Mese/Anno (A5), domande dal basso (A6), soglie (A7), «In arrivo» (A9), pillole del
// giorno (A10), animazioni M1-M8; tocchi di almeno 44 px, «Riduci movimento» che spegne tutto, niente scorrimento orizzontale.
// Orologio fisso all'08/12/2026, telefono 390 × 844 (e 375), dati inventati.
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');

const OGGI = '2026-12-08T10:00:00+01:00';
const MUOVE = { reducedMotion: 'no-preference' };
async function telefono(browser, contesto) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, contesto });
  await d.page.waitForFunction(() => window.Entrate && window.Stip15 && window.Archivio && Archivio.avviata);
  await d.page.evaluate(() => {
    const l = Stip15.nuovoLavoro('fisso'); l.id = 'lx'; l.nome = 'Ditta Esempio'; l.dal = '2026-08-01'; l.paga = { tipo: 'mensile', importo: '1800', divisore: 168 };
    for (const g of [1, 2, 3, 4, 5]) l.settimana[g] = { da: '09:00', a: '17:00', pausa: '60' };
    D().lavori = { lx: l }; D().buste = {};
    D().spesePers = { s1: { id: 's1', data: '2026-12-02', importo: 480, cat: 'spesa', nota: 'Spesa inventata', created: 1, updatedAt: 1 } };
    const p = nuovoProgetto(); p.id = 'pq'; p.nome = 'Squadra Esempio'; p.ore.attivo = true; D().progetti = { pq: p };
    D().eventi = { e1: { id: 'e1', pid: 'pq', data: '2026-12-04', tipo: 'altro', titolo: 'Allenamento', ore: true, fasce: [], rimborso: false, spese: [], fisso: 40, created: 1, updatedAt: 1 } };
    D().entrate = { 'v24|risposta': { risposta: 'no', updatedAt: 1 } };
    changed(); cur = '2026-12'; rieMode = 'mese'; vaiA('rie');
  });
  return d;
}
const vai = (page, v) => page.evaluate(v => { vaiA(v); scrollTo(0, 0); }, v);
const box = (page, sel) => page.locator(sel).first().evaluate(e => { const r = e.getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right, w: r.width, h: r.height }; });
const prima = (page, sel, prop, pseudo = '::before') => page.locator(sel).first().evaluate((e, [p, ps]) => getComputedStyle(e, ps)[p], [prop, pseudo]);
// spazi tra le superfici (schede, riquadri) di una pagina, dall'alto in basso: [spazio, classe]
const superfici = page => page.evaluate(() => {
  const sec = [...document.querySelectorAll('main>section')].find(s => !s.hidden), out = [];
  const sup = e => { const c = getComputedStyle(e); return c.backgroundColor !== 'rgba(0, 0, 0, 0)' || c.backgroundImage !== 'none' || parseFloat(c.borderTopWidth) > 0; };
  const giu = e => { for (const k of e.children) { const r = k.getBoundingClientRect(); if (!r.height || getComputedStyle(k).position === 'fixed') continue; if (sup(k) && r.width > 250) out.push(k); else giu(k); } };
  giu(sec); let p = null; return out.map(e => { const r = e.getBoundingClientRect(), g = p ? Math.round(r.top - p.bottom) : null; p = r; return [g, (e.className || e.tagName).toString().trim()]; }).slice(1); });
const tx = m => (m === 'none' ? 0 : +m.match(/matrix\(([^)]+)\)/)[1].split(',')[4]);

test.describe('24c.49 · allineamenti e spazi (02 §1)', () => {
  test('A1: 12 px tra le schede, 24 px prima del gruppo Tasse/Risparmi e di «Per la pensione»; in Tasse le schede non si toccano più', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    // 33 (R2): nel Riepilogo i blocchi (riquadro, in arrivo, quadrati, quadrati delle pagine, mesi prima) sono a 12 px l'uno dall'altro, anche fra i quadrati
    const S = await page.evaluate(() => { const q = x => x.getBoundingClientRect(); const L = [...document.querySelectorAll('#v-rie > *')].filter(e => q(e).height > 0 && !e.matches('.monthbar, .mbact, .srEU')); // 60 (tela S5): «Entrate e uscite» è una sezione con la sua linea, non una scheda
      return { blocchi: L.slice(1).map((e, i) => Math.round(q(e).top - q(L[i]).bottom)), quadrati: ['#rieQuad .heroDet', '#v-rie .subnav'].map(x => getComputedStyle(document.querySelector(x)).rowGap) }; });
    expect(S.blocchi.length).toBeGreaterThanOrEqual(2); expect(new Set(S.blocchi)).toEqual(new Set([12])); expect(S.quadrati).toEqual(['8px', '8px']); // 54 (Scena S1): pulsantoni a 8 px come nel prototipo di 02
    await vai(page, 'tas');
    const a = await page.locator('#tasList > *').last().evaluate(e => e.getBoundingClientRect().bottom), b = await page.locator('#tasComm > *').first().evaluate(e => e.getBoundingClientRect().top);
    expect(Math.round(b - a)).toBe(12);
    await vai(page, 'dlav');
    const lav = await box(page, '#rieLav details.lavcard'), tit = await box(page, '#penLav .pgsez'), pz = await page.locator('#penLav > details').evaluateAll(L => L.map(e => e.getBoundingClientRect()).map(r => [r.top, r.bottom]));
    expect(Math.round(tit.t - lav.b)).toBe(24);
    for (let i = 1; i < pz.length; i++) expect(Math.round(pz[i][0] - pz[i - 1][1])).toBe(12);
    expect(errori).toEqual([]);
  });

  test('A2: ‹ Titolo › al centro con frecce di 44 px; le azioni sotto, su una riga, a destra; il titolo della pagina resta sopra a sinistra', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    // 55 (S2): Riepilogo, Tasse e Lavoro hanno la scena (‹ Dicembre 2026 ⇆ ›, prove in v55); qui resta il Calendario
    for (const [v, bar, tit] of [['cal', '#v-cal .monthbar', '#mese']]) {
      await vai(page, v);
      const r = await page.locator(bar).evaluate((b, t) => { const q = x => x.getBoundingClientRect(), B = q(b), [s, d] = [...b.querySelectorAll(':scope > .ib, :scope > button')].map(q), T = document.querySelector(t), R = document.createRange(); R.selectNodeContents(T); const P = R.getBoundingClientRect();
        return { centro: Math.abs((P.left + P.right) / 2 - (B.left + B.right) / 2), s: [s.width, s.height, s.left - B.left], d: [d.width, d.height, B.right - d.right], peso: getComputedStyle(T).fontWeight, size: getComputedStyle(T).fontSize, maiusc: T.textContent.trim()[0] === T.textContent.trim()[0].toUpperCase() || getComputedStyle(T).textTransform === 'capitalize' }; }, tit);
      if (v === 'rie') { // 33 (S1): nel Riepilogo ‹ dicembre 2026 › sta a sinistra, titolo 17 px pesante, frecce di 44 px
        expect(r.s, v).toEqual([44, 44, 0]); expect(r.d.slice(0, 2), v).toEqual([44, 44]);
        expect([r.peso, r.size, r.maiusc], v).toEqual(['800', '17px', true]); continue; }
      expect(r.centro, v).toBeLessThanOrEqual(1);
      expect(r.s, v).toEqual([44, 44, 0]); expect(r.d, v).toEqual([44, 44, 0]);
      expect([r.peso, r.size, r.maiusc], v).toEqual(['750', '17px', true]);
    }
    await vai(page, 'rie');
    const mb = await box(page, '#v-rie .monthbar'), seg = await box(page, '#rieSeg'), act = await box(page, '#v-rie .mbact');
    expect(seg.l).toBeGreaterThanOrEqual(mb.r); expect(Math.abs(seg.t - mb.t)).toBeLessThanOrEqual(1); expect(Math.round(act.r - seg.r)).toBe(0); // 33 (S1): Mese/Anno sulla stessa riga, a destra
    await vai(page, 'cal');
    const cb = await box(page, '#v-cal .monthbar'), lente = await box(page, '#listBtn'), oggi = await box(page, '#oggi'), cal = await box(page, '#calBtn'), riga = await box(page, '#v-cal .mbact');
    for (const x of [lente, oggi, cal]) { expect(x.t).toBeGreaterThanOrEqual(cb.b); expect(x.b).toBeLessThanOrEqual(riga.b + 0.5); }
    expect(cal.l).toBeLessThan(lente.l); expect(Math.round(riga.r - oggi.r)).toBe(0);
    await vai(page, 'dlav');
    const pag = await box(page, '#v-dlav .monthbar h2'), per = await box(page, '#v-dlav .per'), ind = await box(page, '#v-dlav .indietro');
    expect(pag.b).toBeLessThanOrEqual(per.t); expect(Math.round(pag.l - ind.l)).toBe(0); // «Lavoro dipendente» sopra, a sinistra come «Indietro»
    await expect(page.locator('#v-dlav .mbact')).toHaveCount(0); // nelle pagine dei blocchi niente azioni
    expect(errori).toEqual([]);
  });

  test('A3 e A4: caselle del riquadro con il testo in alto; numeri del calendario centrati e 🎉 in basso al centro', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    // 54 (Scena S1, pulsantoni C): icona grande a destra, nome e cifra centrati in altezza (justify-content: center); due pulsantoni vicini alti uguale
    const c = await page.locator('#heroDet > button.hcel').evaluateAll(L => L.slice(0, 2).map(b => { const r = b.getBoundingClientRect(), i = b.querySelector('.qi').getBoundingClientRect();
      return { alta: r.height, jc: getComputedStyle(b).justifyContent, icoDx: r.right - i.right < 0}; }));
    expect(c[0].alta).toBe(c[1].alta); for (const x of c) expect([x.jc, x.icoDx]).toEqual(['center', true]);
    await vai(page, 'cal');
    const g = await page.locator('#grid [data-day="2026-12-25"]').evaluate(d => { const r = d.getBoundingClientRect(), n = d.querySelector('.n').getBoundingClientRect(), f = d.querySelector('.fst')?.getBoundingClientRect();
      return { n: Math.abs((n.left + n.right) / 2 - (r.left + r.right) / 2), f: f && Math.abs((f.left + f.right) / 2 - (r.left + r.right) / 2), basso: f && r.bottom - f.bottom, nTop: n.top - r.top }; });
    // 34 (02 §2.4) al posto di A4: numero in alto a sinistra, 🎉 in alto a destra
    const g2 = await page.locator('#grid [data-day="2026-12-25"]').evaluate(d => { const r = d.getBoundingClientRect(), n = d.querySelector('.n').getBoundingClientRect(), f = d.querySelector('.fst').getBoundingClientRect();
      return { sx: n.left - r.left <= 10, su: n.top - r.top <= 8, dx: r.right - f.right <= 8, fsu: f.top - r.top <= 8 }; });
    expect(g2).toEqual({ sx: true, su: true, dx: true, fsu: true }); expect(g.nTop).toBeLessThanOrEqual(8);
    const oggi = await page.locator('#grid .day.today .n').evaluate(n => { const r = n.getBoundingClientRect(), d = n.parentElement.getBoundingClientRect(); return [Math.round(r.width) >= 20 && getComputedStyle(n).borderRadius !== '0px', r.left - d.left <= 10]; });
    expect(oggi).toEqual([true, true]); // 34: la pastiglia di «oggi» resta, in alto a sinistra
    expect(errori).toEqual([]);
  });

  test('A5 e M4 (55, S2): Mese/Anno è il tocco sul nome del periodo nella scena; il vecchio interruttore è nascosto', async ({ browser }) => {
    const { page, errori } = await telefono(browser, MUOVE);
    await expect(page.locator('#rieSeg')).toBeHidden();
    await page.click('#srQuando'); expect(await page.evaluate(() => rieMode)).toBe('anno'); await expect(page.locator('#srQTesto')).toHaveText(/^Anno \d{4}$/);
    await page.click('#srQuando'); expect(await page.evaluate(() => rieMode)).toBe('mese');
    expect(errori).toEqual([]);
  });

  test('A6: sul telefono la domanda sale dal basso con la maniglia; due pulsanti larghi uguale; con un testo lungo uno sotto l\'altro, il principale sopra', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    page.evaluate(() => { ask('Togliere questa voce?', [{ t: 'Annulla', v: false, cls: 'ghost' }, { t: 'Togli', v: true }]); });
    await expect(page.locator('#dlg')).toBeVisible();
    await expect.poll(() => page.locator('#dlg .dlg').evaluate(e => Math.round(innerHeight - e.getBoundingClientRect().bottom))).toBe(0); // finita la salita
    const d = await page.locator('#dlg .dlg').evaluate(e => { const r = e.getBoundingClientRect(), m = getComputedStyle(e, '::before'); return { giu: innerHeight - r.bottom, w: r.width, rag: getComputedStyle(e).borderRadius, man: [m.width, m.height] }; });
    expect(d).toEqual({ giu: 0, w: 390, rag: '28px 28px 0px 0px', man: ['40px', '4px'] }); // 56 (revisione S3 di 02, D3): la domanda (#dlg) ha il raggio dei fogli, il resto resta com'era
    let b = await page.locator('#dlgBtns .btn').evaluateAll(L => L.map(x => x.getBoundingClientRect()).map(r => [Math.round(r.width), Math.round(r.top)]));
    expect(b[0][0]).toBe(b[1][0]); expect(b[0][1]).toBe(b[1][1]);
    await page.click('#dlgBtns [data-i="0"]'); await expect(page.locator('#dlg')).toBeHidden();
    page.evaluate(() => { ask('Segno come entrati i mesi passati?', [{ t: 'No, li segno io', v: 'no', cls: 'ghost' }, { t: 'Sì, segnali come entrati', v: 'si' }]); });
    await expect(page.locator('#dlgBtns')).toHaveClass(/impila/);
    b = await page.locator('#dlgBtns .btn').evaluateAll(L => L.map(x => ({ t: x.textContent, r: x.getBoundingClientRect() })).map(x => [x.t, Math.round(x.r.width), Math.round(x.r.top)]));
    expect(b[0][1]).toBe(b[1][1]); expect(b[1][2]).toBeLessThan(b[0][2]); // «Sì, segnali come entrati» sopra
    await page.click('#dlgBtns [data-i="1"]'); await expect(page.locator('#dlg')).toBeHidden();
    expect(errori).toEqual([]);
  });

  test('A7: soglie annue un campo per riga, a tutta larghezza, etichette corte su una riga; una soglia rinominata resta com\'è', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await vai(page, 'tas');
    // 24c.62 (M9): i campi stanno in «Cambia i limiti», in fondo a «Soglie dell’anno»
    await page.evaluate(() => { const c = document.getElementById('soglieCambia'); c.closest('details.fold').open = true; c.open = true; });
    const L = page.locator('#soglieEd label');
    await expect(L).toHaveText([/^Sportivi: esenzione IRPEF/, /^Sportivi: contributi INPS/, /^Prestazioni occasionali: franchigia contributiva INPS/, /^Vendita a domicilio$/]); // 81
    const r = await L.evaluateAll(X => X.map(l => { const i = l.querySelector('input').getBoundingClientRect(), R = document.createRange(); R.setStart(l.firstChild, 0); R.setEnd(l.firstChild, l.firstChild.length); return [Math.round(i.left), Math.round(i.width), R.getClientRects().length]; }));
    expect(new Set(r.map(x => x[0] + '|' + x[1])).size).toBe(1); expect(r.map(x => x[2])).toEqual([1, 1, 1, 1]);
    expect(r[0][1]).toBeGreaterThan(300);
    const nome = await page.evaluate(() => { impost().soglie[0].nome = 'Soglia mia'; renderImpost(); return impost().soglie.map(s => s.nome); });
    await expect(L.first()).toHaveText(/^Soglia mia/); expect(nome[1]).toBe('Compensi sportivi · contributi INPS'); // il dato salvato non cambia
    expect(errori).toEqual([]);
  });

  test('A9 e A10: «In arrivo» con importo e pulsante sulla riga del titolo e l\'avviso sotto a tutta larghezza; pillole del giorno in due colonne, «Altro…» per ultima', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await vai(page, 'dlav');
    const r = await page.locator('#v-dlav .inarr .ir.old').first().evaluate(ir => { const q = s => ir.querySelector(s).getBoundingClientRect(), c = x => (x.top + x.bottom) / 2, t = q('.tx > b'), i = q('b.imp'), b = q('.btn'), w = q('small.w'), R = ir.getBoundingClientRect();
      return { imp: Math.abs(c(i) - c(t)) <= 1, btn: Math.abs(c(b) - c(t)) <= 1, sotto: w.top >= b.bottom - 6, larga: Math.round(w.left - R.left) === 0 && w.width > R.width - 2 }; });
    expect(r).toEqual({ imp: true, btn: true, sotto: true, larga: true });
    // 34: le pillole del giorno sono nel resoconto sotto la griglia (la finestra del giorno non si apre più dal calendario)
    await page.evaluate(() => { selDay = '2026-12-04'; vaiA('cal'); }); await expect(page.locator('#calGiorno #dayTurni')).toBeVisible();
    // revisione R3 di 02: le pastiglie sono dentro «Cambia questo giorno», chiusa all'arrivo
    await page.locator('#calGiorno details.cambia34 > summary').first().click();
    const c = await page.locator('#calGiorno #dayTurni .tuchips').first().evaluate(t => { const L = [...t.children].map(b => ({ t: b.textContent, r: b.getBoundingClientRect() })), w = L.filter(x => x.t !== 'Altro…').map(x => Math.round(x.r.width)), a = L.find(x => x.t === 'Altro…');
      return { uguali: new Set(w).size === 1, due: new Set(L.filter(x => x.t !== 'Altro…').map(x => Math.round(x.r.left))).size === 2, ultima: L.every(x => x === a || x.r.bottom <= a.r.top + 1), larga: Math.round(a.r.width) === Math.round(t.getBoundingClientRect().width), alte: L.every(x => x.r.height >= 44) }; });
    expect(c).toEqual({ uguali: true, due: true, ultima: true, larga: true, alte: true });
    expect(errori).toEqual([]);
  });
});

test.describe('24c.49 · animazioni (02 §2)', () => {
  test('M1 e M2: la finestra sale (54: 480 ms, molla) e quando si chiude scende (220 ms) e non prende i tocchi', async ({ browser }) => {
    const { page, errori } = await telefono(browser, MUOVE);
    const k = await page.evaluate(() => { for (const s of document.styleSheets) { let R; try { R = [...s.cssRules]; } catch (e) { continue; } const L = R.filter(r => r instanceof CSSKeyframesRule && r.name === 'sheetUp'); if (L.length) return [...L.pop().cssRules].map(r => r.keyText + ' ' + r.style.transform); } });
    expect(k).toEqual(['0% translateY(100%)', '100% none']);
    await page.evaluate(() => $('listBtn').click()); // 34: la finestra del giorno non si apre più dal calendario; stessa finestra dal basso: l'elenco
    const a = await page.locator('#listModal > .sheet').evaluate(e => [getComputedStyle(e).animationName, getComputedStyle(e).animationDuration]);
    expect(a).toEqual(['scSale', '0.48s']); // 54 (Scena S1, 02 §8): i fogli salgono in 480 ms con la curva molla
    await page.waitForTimeout(400);
    const chiusa = await page.evaluate(async () => { const m = $('listModal'), s = m.querySelector('.sheet'); chiudiSheets();
      // 24c.52: si guarda fotogramma per fotogramma (al massimo 200 ms, dentro i 220 della chiusura) invece di una sola misura dopo 40 ms,
      // che con la macchina carica (suite completa) arrivava prima che la finestra si muovesse di 1 px
      const sub = await new Promise(res => { const t0 = performance.now(); const f = () => { const r = s.getBoundingClientRect(); const o = { display: getComputedStyle(m).display, tocchi: getComputedStyle(m).pointerEvents, giu: r.top > innerHeight - r.height + 1 };
        if (o.giu || o.display === 'none' || performance.now() - t0 > 200) res(o); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
      await new Promise(r => setTimeout(r, 400)); return { sub, dopo: getComputedStyle(m).display }; });
    expect(chiusa).toEqual({ sub: { display: 'flex', tocchi: 'none', giu: true }, dopo: 'none' });
    expect(errori).toEqual([]);
  });

  // 54 (Scena S1, barra D di 02 §5): niente più sfondo che scivola; la voce scelta si allarga a 148 px in 500 ms con la curva molla
  test('M3: la voce scelta della barra si allarga (500 ms, molla .22,1,.36,1) e le altre tornano icone da 50 px', async ({ browser }) => {
    const { page, errori } = await telefono(browser, MUOVE);
    const tr = await page.locator('nav.tabs button').first().evaluate(b => { const s = getComputedStyle(b); return [s.transitionProperty, s.transitionDuration, s.transitionTimingFunction]; });
    expect(tr[0]).toContain('width'); expect(tr[1]).toContain('0.5s'); expect(tr[2]).toContain('cubic-bezier(0.22, 1, 0.36, 1)');
    for (const t of ['cal', 'rie', 'pro']) {
      await page.click(`nav.tabs [data-tab="${t}"]`);
      await expect.poll(() => page.locator('nav.tabs button').evaluateAll(L => L.map(b => Math.round(b.getBoundingClientRect().width)))).toEqual(['cal', 'rie', 'pro'].map(x => x === t ? 148 : 50));
    }
    expect(errori).toEqual([]);
  });

  test('M5: dopo «Salva» il pulsante «È entrato» si riempie di verde e mostra ✓, poi la voce lascia «In arrivo»', async ({ browser }) => {
    const { page, errori } = await telefono(browser, MUOVE);
    await vai(page, 'dlav');
    const b = page.locator('#v-dlav .inarr [data-en="lav|lx|2026-08"]');
    // la durata del riempimento è sul ::before di sempre (prima del clic): letta dopo, sotto carico il pulsante può essere già sparito
    expect(await b.evaluate(e => getComputedStyle(e, '::before').transitionDuration)).toBe('0.196s');
    // classe e testo registrati nel momento in cui cambiano (dura ~200 ms, poi la voce lascia «In arrivo»)
    await b.evaluate(e => { window.__fatto = null; new MutationObserver(() => { if (e.classList.contains('fatto')) window.__fatto = { fatto: true, testo: e.textContent }; }).observe(e, { attributes: true, childList: true, characterData: true, subtree: true }); });
    await b.click(); await expect(page.locator('#enModal')).toBeVisible();
    await page.click('#enSave');
    await expect.poll(() => page.evaluate(() => window.__fatto)).toEqual({ fatto: true, testo: '✓ Entrato' });
    await expect(b).toHaveCount(0); await expect(page.locator('#v-dlav .inarr [data-en="lav|lx|2026-09"]')).toBeVisible();
    expect(await page.evaluate(() => D().entrate['lav|lx|2026-08'].entrato)).toBe(true);
    expect(errori).toEqual([]);
  });

  test('M6 e M8: il cambio di periodo entra da 24 px; scorrimento del calendario e toast seguono --t', async ({ browser }) => {
    const { page, errori } = await telefono(browser, MUOVE);
    const k = await page.evaluate(() => { const o = {}; for (const s of document.styleSheets) { let R; try { R = [...s.cssRules]; } catch (e) { continue; } for (const r of R) if (r instanceof CSSKeyframesRule && (r.name === 'inR' || r.name === 'inL')) o[r.name] = r.cssRules[0].style.transform; } return o; });
    expect(k).toEqual({ inR: 'translateX(24px)', inL: 'translateX(-24px)' });
    const d = await page.evaluate(() => { const g = document.createElement('div'); g.className = 'grid swl'; document.body.append(g); const t = document.createElement('div'); t.className = 'toast'; document.body.append(t);
      const r = [getComputedStyle(g).animationDuration, getComputedStyle(t).transitionDuration]; g.remove(); t.remove(); return r; });
    expect(d).toEqual(['0.182s', '0.3s, 0.25s']); // 65 (A7): l'avviso scende in 300 ms; sale in 420 col rimbalzo
    expect(errori).toEqual([]);
  });
});

test.describe('24c.49 · prove del §5 di 02', () => {
  test('«Riduci movimento» spegne tutto: finestre che si chiudono subito, barra e Mese/Anno senza scivolare, «È entrato» senza attesa', async ({ browser }) => {
    const { page, errori } = await telefono(browser); // nuovoDispositivo accende «Riduci movimento»
    expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
    for (const [s, p] of [['nav.tabs', 'transitionDuration'], ['#rieSeg', 'transitionDuration']]) expect((await prima(page, s, p)).split(', ').every(x => x === '0.001s')).toBe(true);
    await page.evaluate(() => $('listBtn').click()); // 34: l'elenco al posto della finestra del giorno
    expect(await page.locator('#listModal > .sheet').evaluate(e => getComputedStyle(e).animationDuration)).toBe('0.001s');
    await page.evaluate(() => chiudiSheets());
    await expect.poll(() => page.evaluate(() => getComputedStyle($('listModal')).display), { intervals: [20], timeout: 120 }).toBe('none'); // al massimo un paio di fotogrammi
    await vai(page, 'dlav');
    await page.locator('#v-dlav .inarr [data-en="lav|lx|2026-08"]').click(); await page.click('#enSave');
    await expect(page.locator('#v-dlav .inarr [data-en="lav|lx|2026-08"]')).toHaveCount(0, { timeout: 100 });
    await expect(page.locator('#v-dlav .inarr .fatto')).toHaveCount(0);
    expect(errori).toEqual([]);
  });

  test('tocchi di almeno 44 × 44 px: barre del mese, azioni, Mese/Anno, barra in basso, caselle, «In arrivo», pillole del giorno, domande', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const piccoli = sel => page.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.width < 44 || r.height < 44); }).map(e => (e.id || e.className) + ' ' + Math.round(e.getBoundingClientRect().width) + '×' + Math.round(e.getBoundingClientRect().height)), sel);
    const T = { rie: '#v-rie .monthbar button, #v-rie .mbact button, #heroDet button, #v-rie .inarr button, .subnav button', cal: '#v-cal .monthbar button, #v-cal .mbact button, #grid .day', dlav: '#v-dlav .per button, #v-dlav .inarr button, #v-dlav .indietro', tas: '#v-tas .monthbar button, #v-tas summary' };
    for (const [v, sel] of Object.entries(T)) { await vai(page, v); expect(await piccoli(sel), v).toEqual([]); }
    expect(await piccoli('nav.tabs button')).toEqual([]);
    await page.evaluate(() => { selDay = '2026-12-04'; vaiA('cal'); }); await page.locator('#calGiorno details.cambia34 > summary').first().click(); await expect(page.locator('.premuto')).toHaveCount(0);
    // tolta la pressione il pulsante torna da scale .93 a 1 col rimbalzo (A1): si misura a ritorno finito (41 = 44 × .93), non a metà
    await page.evaluate(() => Promise.all(document.getElementById('calGiorno').getAnimations({ subtree: true }).filter(a => a.effect && a.effect.getTiming().iterations !== Infinity).map(a => a.finished.catch(() => {}))));
    expect(await piccoli('#calGiorno .tuchips .chip, #calGiorno button, #calGiorno summary')).toEqual([]); // 34: resoconto sotto la griglia
    await page.evaluate(() => { chiudiSheets(); ask('Togliere questa voce?', [{ t: 'Annulla', v: false, cls: 'ghost' }, { t: 'Togli', v: true }]); });
    // la finestra entra con la molla (riquadro 34, scale .96 → 1 in 350 ms): si misura a entrata finita, non a metà
    await page.evaluate(() => Promise.all(document.getElementById('dlg').getAnimations({ subtree: true }).filter(a => a.effect && a.effect.getTiming().iterations !== Infinity).map(a => a.finished.catch(() => {}))));
    expect(await piccoli('#dlgBtns .btn')).toEqual([]);
    expect(errori).toEqual([]);
  });

  for (const w of [375, 390]) test(`niente scorrimento orizzontale a ${w} px, nelle pagine e nelle finestre`, async ({ browser }) => {
    const { page, errori } = await telefono(browser, { viewport: { width: w, height: 812 } });
    const largo = () => page.evaluate(() => [document.documentElement.scrollWidth - document.documentElement.clientWidth, ...[...document.querySelectorAll('.modal:not([hidden]) .sheet')].map(s => s.scrollWidth - s.clientWidth)].filter(x => x > 0));
    for (const v of ['cal', 'rie', 'dlav', 'dsp', 'drit', 'dinc', 'pen', 'ris', 'tas', 'pro']) { await vai(page, v); expect(await largo(), v).toEqual([]); }
    await page.evaluate(() => { selDay = '2026-12-04'; vaiA('cal'); }); expect(await largo(), 'giorno').toEqual([]); // 34: resoconto sotto la griglia
    await page.evaluate(() => { chiudiSheets(); vaiA('cal'); }); await page.click('#fab'); await expect(page.locator('#evModal')).toBeVisible(); expect(await largo(), 'nuova attività').toEqual([]);
    await page.evaluate(() => { $('evModal').hidden = true; ask('<b>Novità: i soldi contano quando entrano</b><br>Segno come entrati stipendi e pensioni dei mesi passati?', [{ t: 'No, li segno io', v: 'no', cls: 'ghost' }, { t: 'Sì, segnali come entrati', v: 'si' }], true); });
    await expect(page.locator('#dlg')).toBeVisible(); expect(await largo(), 'domanda').toEqual([]);
    expect(errori).toEqual([]);
  });
});

test('R1 (revisione di 02): nella riga del Calendario «Tutti», 🔍 e «Oggi» sono alti 44 px e centrati in altezza (±1 px); «Tutti» resta una pillola', async ({ browser }) => {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: '2026-12-08T10:00:00+01:00', telefono: true });
  const page = d.page; await accedi(page); await page.waitForFunction(() => window.Stip15 && Archivio.avviata); await dopoAvvio(page);
  for (const w of [390, 375]) {
    await page.setViewportSize({ width: w, height: 844 });
    await page.evaluate(() => { if (!Object.keys(D().progetti).length) { const p = nuovoProgetto(); p.nome = 'Squadra Esempio'; D().progetti[p.id] = p; changed(); } tab = 'cal'; render(); });
    const m = await page.evaluate(() => ['#filtri .calbtn', '#listBtn', '#oggi'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return { h: r.height, c: r.top + r.height / 2, rad: parseFloat(getComputedStyle(document.querySelector(s)).borderTopLeftRadius) }; }));
    for (const x of m) expect(Math.round(x.h)).toBe(44);
    for (const x of m) expect(Math.abs(x.c - m[0].c)).toBeLessThanOrEqual(1);
    expect(m[0].rad).toBeGreaterThanOrEqual(22); // pillola
  }
});
