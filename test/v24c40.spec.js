// 24c.40 · «Stima del 730» nella pagina Tasse (D-222 parte 5; decisioni H, I e P = D-238; R-730 di 04 v2). I conti sono in
// v24c40-calcoli.spec.js; qui: quando compare, cosa raccoglie dall'app, testi, nessun dato salvato. Solo dati inventati (D-089).
// Orologio fisso: venerdì 4 dicembre 2026.
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');

const OGGI = '2026-12-04T10:00:00+01:00';
async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, telefono: true });
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && Archivio.avviata); await dopoAvvio(d.page); return d;
}
// lavori a paga mensile, senza turni (stima dal contratto); pensione; progetti con compensi
async function dati(page, { lavori = [], pensione = null, progetti = [], add = null } = {}) {
  await page.evaluate(([lavori, pensione, progetti, add]) => {
    D().lavori = {}; D().turni = {}; D().buste = {}; D().pensione = D().pensione || {}; D().pensione.profilo = null;
    for (const [id, x] of lavori) { const l = Stip15.nuovoLavoro('mensile'); Object.assign(l, { id, nome: 'Lavoro ' + id, paga: { tipo: 'mensile', importo: '1000', divisore: 168 }, dal: '2026-01-01', al: '' }, x); D().lavori[id] = l; }
    if (pensione) D().pensione.profilo = Object.assign({ lordoMese: '1000', dal: '2020-01', annoNascita: '1956', anniContributi: '30', prima: 'dipendente', updatedAt: Date.now() }, pensione);
    for (const [nome, data, fisso] of progetti) { const p = nuovoProgetto(); p.nome = nome; p.ore.attivo = true; p.ore.categoria = 'occasionale'; D().progetti[p.id] = p;
      const id = uid(); D().eventi[id] = { id, pid: p.id, data, tipo: 'altro', titolo: '', ore: true, fasce: [], rimborso: false, spese: [], fisso, created: Date.now(), updatedAt: Date.now() }; }
    if (add != null) { const I = impost(); I.tasse = I.tasse || {}; I.tasse['2026'] = { altri: '', add }; }
    changed(); cur = '2026-12'; tab = 'tas'; render();
  }, [lavori, pensione, progetti, add]);
}
const card = page => page.locator('#tasList details[data-fold="tas:730"]');
const apri = async page => { await page.evaluate(() => { const d = document.querySelector('#tasList details[data-fold="tas:730"]'); if (d) d.open = true; }); return card(page); };
const conti = page => page.evaluate(() => { const x = dati730('2026'); return x && StipCalc.stima730(x.dati); });
const eurIt = v => v.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' }) + ' €';

test.describe('24c.40 · quando compare la stima (R-730 §1.1, D-117)', () => {
  test('P2 · un solo reddito (un lavoro, solo la pensione, solo i progetti): nessuna riga nuova', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    for (const caso of [{ lavori: [['a', {}]] }, { pensione: {} }, { progetti: [['Progetto Esempio', '2026-03-10', '1000']] }, {}]) {
      await dati(page, caso);
      await expect(page.locator('#tasList details').first()).toBeVisible();
      await expect(card(page)).toHaveCount(0); expect(await page.evaluate(() => dati730('2026'))).toBe(null);
      // 50 (02 §3): con un reddito solo la riga resta, con «Nessuna» e il pulsante che apre «Per il 730»
      await expect(page.locator('#tasList details[data-fold="tas:730vuota"] summary')).toContainText('Dichiarazione dell’anno (stima)Nessuna');
    }
    expect(errori).toEqual([]);
  });
  test('due lavori: la stima c’è, con IRPEF sulla somma, integrativo e cuneo da restituire, acconto, mese e «va presentata» (P)', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await dati(page, { lavori: [['a', {}], ['b', { paga: { tipo: 'mensile', importo: '900', divisore: 168 } }]] });
    const r = await conti(page); expect(r.risultato).toBeGreaterThan(0); expect(r.restituisce).toBe(true); expect(r.acconto.primo).toBeGreaterThan(0);
    const c = await apri(page);
    await expect(c.locator('summary')).toContainText('Dichiarazione dell’anno (stima)'); await expect(c.locator('summary .sum')).toHaveText('da pagare ' + eurIt(r.risultato));
    await expect(c).toContainText('Nel 2026 hai più di un reddito: ognuno ha calcolato le tasse solo sul suo. Il 730 rifà il conto sulla somma.');
    await expect(c.locator('.kv', { hasText: 'Redditi del 2026' })).toContainText(eurIt(r.R));
    await expect(c.locator('.kv', { hasText: 'IRPEF sulla somma' })).toContainText(eurIt(r.netta));
    await expect(c.locator('.kv', { hasText: 'IRPEF già trattenuta' })).toContainText('− ' + eurIt(r.irpefTratt));
    await expect(c.locator('.kv', { hasText: 'Trattamento integrativo da restituire' })).toContainText('+ ' + eurIt(r.ti.ricevuto));
    await expect(c.locator('.kv', { hasText: 'Taglio del cuneo da restituire' })).toBeVisible();
    expect(r.detrazioni.ult).toBeGreaterThan(0); await expect(c.locator('.kv', { hasText: 'Taglio del cuneo da restituire' })).toContainText(`al suo posto hai l’ulteriore detrazione di ${eurIt(r.detrazioni.ult)}, già tolta sopra`); // 50 · N1 di 04
    await expect(c.locator('.kv.big')).toContainText('Da pagare col 730 (stima)'); await expect(c.locator('.kv.big')).toContainText(eurIt(r.risultato));
    await expect(c.locator('.kv', { hasText: 'Acconto per il 2027 (stima)' })).toContainText(`${eurIt(r.acconto.primo)} con il saldoe ${eurIt(r.acconto.secondo)} a novembre`); // 67.1: due righe (<br>)
    await expect(c).toContainText('Si paga in busta, in genere da luglio 2027.');
    await expect(c.locator('.note')).toHaveText('Con questo risultato la dichiarazione va presentata.Hai avuto più redditi nell’anno e nessun datore li ha sommati: le tasse trattenute non bastano.'); // 24c.50 · A3 (02 T99-23)
    await expect(c).toContainText('È una stima con le regole generali');
    // l'acconto è sotto il risultato (decisione H)
    expect(await c.evaluate(el => { const k = [...el.querySelectorAll('.kv')].map(x => x.textContent); return k.findIndex(t => t.includes('Acconto')) - k.findIndex(t => t.includes('Da pagare')); })).toBe(1);
    expect(errori).toEqual([]);
  });
  test('lavoro + pensione: giorni al lavoro, pensione dal profilo; lavoro finito e solo la pensione a luglio → «dalla pensione» (P12)', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await dati(page, { lavori: [['a', { dal: '2026-07-01', al: '2026-12-31' }]], pensione: { lordoMese: '1100' } });
    const r = await conti(page);
    expect(r.giorni).toEqual({ lavoro: 184, pensione: 181 }); expect(r.pensione.R).toBe(14300);
    const x = await page.evaluate(() => dati730('2026').dati.luglio); expect(x).toBe('pensione');
    const c = await apri(page);
    await expect(c).toContainText(r.risultato > 0 ? 'Si paga dalla pensione, in genere da agosto o settembre 2027.' : 'Arriva con la pensione, in genere da agosto o settembre 2027.');
    expect(errori).toEqual([]);
  });
  test('lavoro + progetti: ritenute dei progetti e addizionali sui compensi con la percentuale della pagina; senza percentuale la frase', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await dati(page, { lavori: [['a', {}]], progetti: [['Progetto Esempio', '2026-03-10', '3000']], add: '2' });
    const r = await conti(page); expect(r.ritProgetti).toBe(600); expect(r.senzaAdd).toBe(3000); expect(r.calcolato.reg).toBe(60);
    let c = await apri(page);
    await expect(c.locator('.kv', { hasText: 'Ritenute già trattenute' })).toContainText('− 600,00 €');
    await expect(c.locator('.kv', { hasText: 'Addizionali sui redditi senza addizionali in busta' })).toContainText('+ 60,00 €');
    await dati(page, { lavori: [['a', {}]], progetti: [['Progetto Esempio', '2026-03-10', '3000']], add: '' });
    c = await apri(page);
    await expect(c).toContainText('Le addizionali sui compensi non sono nella stima: scrivi la percentuale nelle addizionali qui sopra.');
    expect(errori).toEqual([]);
  });
  test('colf da sola: la stima c’è (la famiglia non trattiene l’IRPEF); credito dall’Agenzia da dicembre (P7, P11)', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await dati(page, { lavori: [['a', { tipoRapporto: 'dom', paga: { tipo: 'mensile', importo: '875', divisore: 168 } }]] });
    const r = await conti(page); expect(r.buste[0]).toMatchObject({ irpef: 0, cuneo: 0, ti: 0 }); expect(r.risultato).toBeLessThan(0);
    const c = await apri(page);
    await expect(c).toContainText('Nel lavoro domestico la famiglia non trattiene le tasse: il conto si fa con il 730.');
    await expect(c.locator('.kv.big')).toContainText('Da avere col 730 (stima)');
    await expect(c).toContainText('Arriva dall’Agenzia delle Entrate, in genere da dicembre 2027.');
    await expect(c.locator('.note')).toHaveText('Con questo risultato la dichiarazione va presentata.'); // 24c.50 · A3-5: IRPEF netta oltre 12 € senza sostituto
    expect(errori).toEqual([]);
  });
});

test.describe('24c.40 · cosa non cambia (decisione I, D-117, P10)', () => {
  test('nessun dato salvato, niente nell’export; il mese dello stipendio non cambia; il TFR non entra (P10)', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await dati(page, { lavori: [['a', {}]] });
    const prima = await page.evaluate(() => [stimaLavoro(D().lavori.a, '2027-07')?.totale, stimaLavoro(D().lavori.a, '2026-12')?.totale]);
    await dati(page, { lavori: [['a', {}], ['b', {}]] });
    const dopo = await page.evaluate(() => [stimaLavoro(D().lavori.a, '2027-07')?.totale, stimaLavoro(D().lavori.a, '2026-12')?.totale]);
    expect(dopo).toEqual(prima);
    const salvato = await page.evaluate(() => JSON.stringify(D()));
    await page.evaluate(() => { render(); document.querySelector('#tasList details[data-fold="tas:730"]').open = true; render(); });
    expect(await page.evaluate(() => JSON.stringify(D()))).toBe(salvato);
    expect(await page.evaluate(() => csvAnno('2026'))).not.toMatch(/730|Dichiarazione/);
    // TFR «Ogni mese in busta» o alla fine: il reddito per il 730 è lo stesso
    const R = t => page.evaluate(t => { D().lavori.a.tfrPaga = t; D().lavori.a.al = '2026-06-30'; changed(); return dati730('2026').dati.lavori.find(l => l.nome === 'Lavoro a').R; }, t);
    expect(await R('mese')).toBe(await R('fine'));
    expect(errori).toEqual([]);
  });
  test('dati strani da Drive: nessun errore, la pagina si apre', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await dati(page, { lavori: [['a', {}], ['b', {}]] });
    await page.evaluate(() => {
      Object.assign(D().lavori.b, { paga: { tipo: 'mensile', importo: 'tanto' }, dal: 'ieri', al: 42, tipoRapporto: 'boh' });
      D().lavori.c = { id: 'c', nome: 'Strano', paga: null, tipi: [] };
      D().pensione.profilo = { lordoMese: '1.000', dal: 'boh', addReg: 'x', addCom: {} };
      D().cedolini = { '2026-01': { mese: '2026-01', pensioneLorda: 'abc' } };
      changed(); render();
    });
    await expect(page.locator('#tasList details').first()).toBeVisible();
    await page.evaluate(() => { document.querySelectorAll('#tasList details').forEach(d => d.open = true); });
    expect(errori).toEqual([]);
  });
});

test.describe('24c.40 · versione e informativa', () => {
  test('versione 24c.40; l’informativa non cambia (nessun dato nuovo: la stima si calcola e non si salva)', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    expect(await page.evaluate(() => APP_VERSIONE)).toBe('67.2');
    const sw = await page.evaluate(async () => (await (await fetch('sw.js')).text())); expect(sw).toContain("const VERSIONE = 'soldirini-67-2';");
    const t = await page.evaluate(async () => (await (await fetch('privacy.html')).text()));
    expect(t).toContain('(versione 67.2)'); // v27: informativa con le fatture; v26: partita IVA expect(t).not.toContain('730');
    expect(errori).toEqual([]);
  });
});
