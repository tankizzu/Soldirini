// 24c.58 · due richieste di Ste (10/12/2026, schede di decisione):
// 1. i soldi messi da parte si tolgono SEMPRE dai soldi rimanenti del mese della loro data (la casella in Risparmi non c'è più);
// 2. «Ancora da incassare» non è più nel riquadro in alto del Riepilogo; resta «Entrate da confermare» solo se ce ne sono.
// Testi di 02 (consegne/02-testi-24c58.md, T58-1…T58-5) e avviso «Novità» una volta sola (02 §4, scelta di 00).
// Telefono 390 × 844, orologio fisso al 10/12/2026, dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, sincronizza, dopoAvvio } = require('./helpers/app');

const OGGI = '2026-12-10T08:00:00+01:00';
async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, telefono: true });
  await accedi(d.page); await d.page.waitForFunction(() => window.Risparmi && window.EntrateExtra && window.Entrate && Archivio.avviata); await dopoAvvio(d.page);
  return d;
}
const mv = (data, importo) => ({ data, importo: String(importo), ob: '', nota: '', updatedAt: 1 });

test.describe('24c.58 · risparmi sempre tolti dal mese', () => {
  test('senza la casella: 100 € messi da parte il 2/11 tolgono 100 € a novembre, 30 € prelevati il 15/12 tornano a dicembre; le tasse no', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => { impost().salvaToglie = true; D().spesePers = {}; D().risparmi = {}; changed(); });
    const prima = await page.evaluate(() => [contiMese('2026-11').rimanenti, contiMese('2026-12').rimanenti, JSON.stringify(stimaTasse('2026'))]);
    // anche con il vecchio valore «spenta» nei dati, i movimenti contano
    await page.evaluate(m => { impost().salvaToglie = false; D().risparmi = { 'mv:a': m[0], 'mv:b': m[1] }; changed(); }, [mv('2026-11-02', 100), mv('2026-12-15', -30)]);
    const dopo = await page.evaluate(() => [contiMese('2026-11').rimanenti, contiMese('2026-12').rimanenti, JSON.stringify(stimaTasse('2026'))]);
    expect([Math.round((prima[0] - dopo[0]) * 100) / 100, Math.round((dopo[1] - prima[1]) * 100) / 100, dopo[2] === prima[2]]).toEqual([100, 30, true]);
    // pagina Risparmi: niente casella, la nota di 02 (T58-1)
    await page.evaluate(() => vaiA('ris'));
    await page.locator('#risBody summary', { hasText: 'Metti da parte o preleva' }).click();
    await expect(page.locator('#rsTogli')).toHaveCount(0);
    await expect(page.locator('#risBody .rsdue + p.muted')).toHaveText('Quello che metti da parte si toglie dai soldi rimanenti del mese di quel giorno, e quello che prelevi ci torna. Esempio: il 2 dicembre metti da parte 100 €, e i soldi rimanenti di dicembre scendono di 100 €; il 15 prelevi 30 €, e risalgono di 30 €. Le tasse non cambiano.');
    // la finestra del movimento: la riga sotto il giorno dice la direzione (T58-2, T58-3)
    await page.click('#rsMv');
    await expect(page.locator('#mvConta')).toHaveText('Si toglie dai soldi di dicembre.');
    await page.click('#mvTipo [data-t="out"]'); await expect(page.locator('#mvConta')).toHaveText('Torna nei soldi di dicembre.');
    await page.fill('#mvData', '2027-01-03'); await expect(page.locator('#mvConta')).toHaveText('Torna nei soldi di gennaio 2027.');
    await page.click('#mvAnn');
    await page.click('#rsPrel'); await expect(page.locator('#mvConta')).toHaveText('Torna nei soldi di dicembre.');
    expect(errori).toEqual([]);
  });

  test('«Novità» una volta sola per chi aveva la casella spenta e ha movimenti; poi la scelta resta segnata nei dati', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(m => { delete impost().salvaToglie; D().risparmi = { 'mv:a': m }; changed(); }, mv('2026-11-02', 100));
    await sincronizza(page);
    await expect(page.locator('#toast')).toHaveText('Novità: da questa versione quello che metti da parte si toglie sempre dai soldi rimanenti del mese, anche nei mesi passati.');
    expect(await page.evaluate(() => impost().salvaToglie)).toBe(true);
    await page.evaluate(() => { toast('altro'); }); await sincronizza(page);
    await expect(page.locator('#toast')).toHaveText('altro'); // non torna
    // senza movimenti nessun avviso e nessun dato cambiato
    const d2 = await telefono(browser);
    await d2.page.evaluate(() => { delete impost().salvaToglie; D().risparmi = {}; changed(); });
    await sincronizza(d2.page);
    await expect(d2.page.locator('#toast')).not.toContainText('Novità');
    expect(await d2.page.evaluate(() => 'salvaToglie' in impost())).toBe(false);
    expect(errori).toEqual([]); expect(d2.errori).toEqual([]);
  });
});

test.describe('24c.58 · «Ancora da incassare» fuori dal riquadro', () => {
  test('un compenso da incassare non ha più la casella; le entrate della banca da riconoscere sì, con la somma e «non conta ancora»', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => { const p = nuovoProgetto(); p.nome = 'Progetto Esempio'; p.ore.attivo = true; D().progetti = { [p.id]: p }; const id = uid();
      D().eventi = { [id]: { id, pid: p.id, data: '2026-12-02', tipo: 'altro', titolo: '', ore: true, fasce: [], fisso: '200', rimborso: false, spese: [], created: 1, updatedAt: 1 } };
      changed(); tab = 'rie'; rieMode = 'mese'; cur = '2026-12'; render(); });
    const nomi = () => page.locator('#heroDet > * > small:first-child').allTextContents();
    expect(await nomi()).not.toContain('Ancora da incassare');
    expect(await page.evaluate(() => dovuti().filter(d => !d.pag).length)).toBe(1); // il compenso resta da incassare (lo segni con «È entrato»)
    const rim = await page.evaluate(() => contiMese('2026-12').rimanenti);
    // due entrate della lista movimenti da riconoscere
    await page.evaluate(() => { D().daConfermare = { c1: { id: 'c1', data: '2026-12-03', importo: 50, nome: 'ESEMPIO UNO', meseConto: '2026-12', origine: 'banca', created: 1, updatedAt: 1 },
      c2: { id: 'c2', data: '2026-12-04', importo: 25.5, nome: 'ESEMPIO DUE', meseConto: '2026-12', origine: 'banca', created: 1, updatedAt: 1 } }; changed(); render(); });
    const cella = page.locator('#heroDet [data-vai="dinc"]');
    await expect(cella.locator('small').first()).toHaveText('Entrate da confermare');
    await expect(cella.locator('b')).toHaveText('75,50 €');
    await expect(cella.locator('.nota')).toHaveText('2 entrate, non contano ancora');
    expect(await page.evaluate(() => contiMese('2026-12').rimanenti)).toBe(rim); // non contano
    await cella.click(); await expect(page.locator('#v-dinc')).toBeVisible(); await expect(page.locator('#dcCard .ir')).toHaveCount(2);
    await page.evaluate(() => { delete D().daConfermare.c2; changed(); tab = 'rie'; render(); });
    await expect(page.locator('#heroDet [data-vai="dinc"] .nota')).toHaveText('1 entrata, non conta ancora');
    expect(errori).toEqual([]);
  });
});
