// 55: stile «Scena» S2 di 02 (scena del Riepilogo con le stagioni, argomenti Tutto · Lavoro · Spese · Progetti · Tasse, dito,
// frase-risultato e barre). Le cifre della scena vengono dagli stessi conti di prima (contiMese, contiAnno, stimaTasse).
// Solo dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo } = require('./helpers/app');

const OGGI = '2026-12-18T10:00:00+01:00';
async function telefono(browser, contesto = {}) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, contesto: { viewport: { width: 360, height: 740 }, ...contesto } });
  await d.page.waitForFunction(() => window.Entrate && window.Stip15 && window.Archivio && Archivio.avviata && window.ScenaArg);
  await d.page.evaluate(() => {
    const l = Stip15.nuovoLavoro('fisso'); l.id = 'lx'; l.nome = 'Ditta Esempio'; l.dal = '2026-10-01'; l.paga = { tipo: 'mensile', importo: '1800', divisore: 168 };
    for (const g of [1, 2, 3, 4, 5]) l.settimana[g] = { da: '09:00', a: '17:00', pausa: '60' };
    D().lavori = { lx: l }; D().buste = {};
    D().spesePers = { s1: { id: 's1', data: '2026-12-02', importo: 480, cat: 'spesa', nota: 'Spesa inventata', created: 1, updatedAt: 1 },
      s0: { id: 's0', data: '2026-11-03', importo: 30, cat: 'spesa', nota: 'Spesa inventata', created: 1, updatedAt: 1 } };
    const p = nuovoProgetto(); p.id = 'pq'; p.nome = 'Squadra Esempio'; p.ore.attivo = true; D().progetti = { pq: p };
    D().eventi = { e1: { id: 'e1', pid: 'pq', data: '2026-12-04', tipo: 'altro', titolo: 'Allenamento', ore: true, fasce: [], rimborso: false, spese: [], fisso: 40, created: 1, updatedAt: 1 } };
    D().entrate = { 'v24|risposta': { risposta: 'no', updatedAt: 1 }, 'lav|lx|2026-11': { entrato: true, data: '2026-12-10', importo: 1500, updatedAt: 1 } };
    changed(); cur = '2026-12'; rieMode = 'mese'; vaiA('rie'); scrollTo(0, 0);
  });
  return d;
}
// la cifra attesa, calcolata con i conti di sempre
const attesa = (page, t) => page.evaluate(t => {
  const a = ARGOMENTI[t], y = cur.slice(0, 4);
  const v = t === 'tas' ? stimaTasse(y).saldo : rieMode === 'anno' ? a.val(contiAnno(y)) : a.val(contiMese(cur));
  return eur(Math.abs(Math.round(v * 100) / 100)).replace(/\s*€\s*$/, '');
}, t);
const cifra = page => page.locator('#srCifra');

test.describe('55 · stile Scena S2', () => {
  test('ogni argomento mostra la cifra dei conti di prima, con l’etichetta, il confronto col mese prima (57: senza le colonne dei mesi)', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const sc = page.locator('#scenaRie');
    await expect(sc).toBeVisible();
    expect(await page.evaluate(() => document.getElementById('v-rie').firstElementChild.id)).toBe('scenaRie');
    for (const [t, dici] of [['rie', /^(Restano|Sei sotto di)$/], ['dlav', /^Stipendio netto$/], ['dsp', /^Spese$/], ['dinc', /^Entrati$/]]) {
      await page.click(`#scenaRie [data-arg=${t}]`);
      expect(await page.evaluate(() => tab)).toBe(t);
      expect(await page.evaluate(t => document.getElementById('scenaRie').parentElement.id, t)).toBe('v-' + t);
      await expect(page.locator(`#scenaRie [data-arg=${t}]`)).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('#srDici')).toHaveText(dici);
      await expect(cifra(page)).toHaveText(await attesa(page, t));
      await expect(page.locator('#srQTesto')).toHaveText('Dicembre 2026');
      // revisione 02 (C3): il confronto solo se novembre ha un movimento di questo argomento (Tutto e Spese sì, Lavoro e Progetti no)
      if (t === 'rie' || t === 'dsp') await expect(page.locator('#srScarto')).toContainText('rispetto a novembre'); else await expect(page.locator('#srScarto')).toHaveText('');
      await expect(page.locator('#srCol')).toHaveCount(0); // 57 (Ste): niente mesi sotto la cifra
      if (t === 'rie') await expect(page.locator('#srFrase')).toBeHidden(); else await expect(page.locator('#srFrase')).toContainText('A dicembre'); // 60 (S5): in Tutto niente frase sotto la scena
      // la pagina di prima resta sotto, senza Indietro e senza la sua riga del mese
      if (t !== 'rie') { await expect(page.locator(`#v-${t} > .back`)).toBeHidden(); await expect(page.locator(`#v-${t} > .monthbar`)).toBeHidden(); }
    }
    expect(errori).toEqual([]);
  });

  test('Tasse: solo l’anno, niente colonne; le frecce cambiano anno; il nome dell’anno non si tocca', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.click('#scenaRie [data-arg=tas]');
    await expect(page.locator('#srQTesto')).toHaveText('2026'); // 61 (T1): in Tasse solo l'anno
    await expect(page.locator('#srDici')).toHaveText(/^(Da mettere da parte|Probabile rimborso|In pari) nel 2026$/);
    await expect(cifra(page)).toHaveText(await attesa(page, 'tas'));
    await expect(cifra(page)).not.toHaveText(/[−-]/);
    await expect(page.locator('#srCol')).toHaveCount(0);
    await expect(page.locator('#srQuando')).toBeDisabled();
    await page.click('#srPrima');
    expect(await page.evaluate(() => cur)).toBe('2025-12');
    await expect(page.locator('#srQTesto')).toHaveText('2025');
    await page.click('#srDopo');
    await expect(page.locator('#srQTesto')).toHaveText('2026');
    expect(errori).toEqual([]);
  });

  test('Mese ⇆ Anno: tocco sul nome del mese, cifra dell’anno, frecce di un anno', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.click('#srQuando');
    expect(await page.evaluate(() => rieMode)).toBe('anno');
    await expect(page.locator('#srQTesto')).toHaveText('Anno 2026');
    await expect(cifra(page)).toHaveText(await attesa(page, 'rie'));
    await expect(page.locator('#srScarto')).toContainText('al mese');
    await page.click('#srPrima'); expect(await page.evaluate(() => cur)).toBe('2025-12');
    await page.click('#srDopo'); await page.click('#srQuando');
    expect(await page.evaluate(() => [rieMode, cur])).toEqual(['mese', '2026-12']);
    // 57: senza colonne il mese si cambia con le frecce
    await page.click('#srPrima');
    expect(await page.evaluate(() => cur)).toBe('2026-11');
    await expect(page.locator('#srQTesto')).toHaveText('Novembre 2026');
    expect(errori).toEqual([]);
  });

  test('Indietro: da Tutto il pulsantone aggiunge un passo; la pillola lo sostituisce; Tutto torna indietro', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const lung = () => page.evaluate(() => history.length);
    const n0 = await lung();
    await page.evaluate(() => vaiA('dsp')); // come il pulsantone «Spese» di Tutto
    expect(await page.evaluate(() => [tab, history.state && history.state.sub])).toEqual(['dsp', 'dsp']);
    const n1 = await lung(); expect(n1).toBe(n0 + 1);
    await page.click('#scenaRie [data-arg=dlav]');
    expect(await page.evaluate(() => [tab, history.state && history.state.sub])).toEqual(['dlav', 'dlav']);
    expect(await lung()).toBe(n1);
    await page.click('#scenaRie [data-arg=rie]');
    await expect.poll(() => page.evaluate(() => tab)).toBe('rie');
    expect(await page.evaluate(() => history.state && history.state.sub)).toBeFalsy();
    // Indietro del telefono da un argomento aperto col pulsantone
    await page.evaluate(() => vaiA('dinc')); await page.goBack();
    await expect.poll(() => page.evaluate(() => tab)).toBe('rie');
    expect(errori).toEqual([]);
  });

  test('da un’altra voce della barra vaiA apre l’argomento con la scena in cima', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.click('nav [data-tab=cal]');
    await page.evaluate(() => vaiA('dlav'));
    expect(await page.evaluate(() => [tab, document.getElementById('scenaRie').parentElement.id])).toEqual(['dlav', 'v-dlav']);
    await expect(page.locator('#scenaRie [data-arg=dlav]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#v-rie')).toBeHidden();
    expect(errori).toEqual([]);
  });

  test('l’occhio nasconde la cifra, il confronto e le cifre della frase', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => document.body.classList.add('nascondi'));
    await page.click('#scenaRie [data-arg=dsp]'); // 60 (S5): in Tutto non c'è la frase
    await page.waitForTimeout(300); // 85: «•••» al posto della sfocatura, niente filter
    for (const s of ['#srCifra', '#srScarto', '#srFrase b']) expect(await page.locator(s).first().evaluate(e => [getComputedStyle(e).filter, /\d/.test(e.textContent)]), s).toEqual(['none', false]);
    expect(errori).toEqual([]);
  });

  test('con la P.IVA le fatture stanno in fondo a Progetti; senza, restano nella loro pagina', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.click('#scenaRie [data-arg=dinc]');
    expect(await page.evaluate(() => document.getElementById('fatBody').parentElement.id)).toBe('v-fat');
    await page.evaluate(() => { Piva.attiva = () => true; render(); });
    expect(await page.evaluate(() => document.getElementById('fatBody').parentElement.id)).toBe('v-dinc');
    expect(await page.evaluate(() => document.getElementById('fatBody').textContent.trim().length)).toBeGreaterThan(0);
    await page.click('#scenaRie [data-arg=dlav]');
    expect(await page.evaluate(() => document.getElementById('fatBody').parentElement.id)).toBe('v-fat');
    expect(errori).toEqual([]);
  });

  test('360 px, chiaro e scuro: la scena è larga tutto lo schermo, niente scorrimento di lato', async ({ browser }) => {
    for (const colorScheme of ['light', 'dark']) {
      const { page, errori } = await telefono(browser, { colorScheme });
      for (const t of ['rie', 'dlav', 'dsp', 'dinc', 'tas']) {
        await page.click(`#scenaRie [data-arg=${t}]`);
        expect(await page.locator('#scenaRie').evaluate(e => Math.round(e.getBoundingClientRect().width))).toBe(360);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
      }
      expect(errori).toEqual([]);
    }
  });

  test('«Riduci animazioni»: la cifra è subito quella giusta, niente animazioni della scena', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { reducedMotion: 'reduce' });
    const r = await page.evaluate(() => { document.querySelector('#scenaRie [data-arg=dsp]').click();
      return { cifra: document.getElementById('srCifra').textContent, anim: document.getAnimations().filter(a => !(a instanceof CSSTransition)).length }; });
    expect(r.cifra).toBe(await attesa(page, 'dsp'));
    expect(r.anim).toBe(0);
    expect(errori).toEqual([]);
  });

  test('revisione 02: frasi senza le parti a zero, «Come a novembre», niente confronto con un mese vuoto, Tasse senza riquadro scuro', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    // mese vuoto (luglio): nessuna entrata né uscita, niente confronto
    await page.evaluate(() => { cur = '2026-07'; render(); });
    await expect(page.locator('#srFrase')).toBeHidden(); // 60 (S5): in Tutto niente frase sotto la scena
    await expect(page.locator('#srScarto')).toHaveText('');
    await page.click('#scenaRie [data-arg=dsp]');
    await expect(page.locator('#srFrase')).toHaveText('A luglio non ci sono ancora uscite.');
    await page.click('#scenaRie [data-arg=dinc]');
    await expect(page.locator('#srFrase')).toHaveText(/^A luglio non ci sono ancora entrate dai progetti\./);
    // dicembre: solo spese giornaliere (niente uscite fisse) → una parte sola
    await page.click('#scenaRie [data-arg=dsp]'); await page.evaluate(() => { cur = '2026-12'; render(); });
    await expect(page.locator('#srFrase')).toHaveText('A dicembre sono usciti 480,00\u00a0€ di spese giornaliere.');
    // uguale al mese prima
    await page.evaluate(() => { D().spesePers.s0.importo = 480; changed(); render(); });
    await expect(page.locator('#srScarto')).toHaveText('Come a novembre');
    // Tasse: niente riquadro scuro, le sue righe sotto la frase
    await page.click('#scenaRie [data-arg=tas]');
    await expect(page.locator('#tasBox')).toBeHidden();
    const righe = await page.locator('#tasBox small:not(.tit)').evaluateAll(L => L.map(x => x.textContent.trim()).filter(Boolean));
    await expect(page.locator('#srRighe .srRiga')).toHaveText(righe);
    expect(errori).toEqual([]);
  });
});
