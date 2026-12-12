// 24c.61 · M3 della prova generale, con la regola di Ste del 10/12/2026 (scheda «Sì, procedi»):
// lo stipendio può entrare in anticipo (dal 20 del mese), ma conta nel suo mese di paga, per tenere separati i mesi.
// Mese che conta = il più tardi tra mese di paga e mese della data segnata (in ritardo: conta quando entra). Dati salvati invariati.
// Nel Riepilogo: nel mese in cui è entrato «1.400,00 € entrati il 22/12, contano a gennaio»; nel mese di paga «entrato il 22/12».
// Orologio fisso al 23/12/2026, dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo } = require('./helpers/app');

const OGGI = '2026-12-23T10:00:00+01:00';
async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI });
  await d.page.waitForFunction(() => window.Entrate && window.Stip15); return d;
}
const LAVORO = (page, stesso) => page.evaluate(stesso => {
  const l = Stip15.nuovoLavoro('fisso'); l.nome = 'Ditta Esempio'; l.dal = '2026-09-01'; if (stesso) l.pagaMese = 'stesso';
  for (const d of [1, 2, 3, 4, 5]) l.settimana[d] = { da: '09:00', a: '17:00', pausa: '60' };
  l.paga = { tipo: 'mensile', importo: '2100', divisore: '' }; l.tratt = '24'; D().lavori = { [l.id]: l };
  D().buste = { [`${l.id}|2026-12`]: { lid: l.id, mese: '2026-12', lordo: '', trattenute: '', netto: '1400', updatedAt: 1 } };
  D().entrate = { 'v24|risposta': { risposta: 'no', updatedAt: 1 } }; changed(); return l.id;
}, stesso);
const entra = (page, k, data, importo) => page.evaluate(([k, data, importo]) => { D().entrate[k] = { entrato: true, data, importo, updatedAt: Date.now() }; changed(); }, [k, data, importo]);
const lav = (page, ym) => page.evaluate(ym => contiMese(ym).lav.v, ym);
const cella = (page, ym) => page.evaluate(ym => { cur = ym; rieMode = 'mese'; tab = 'rie'; render();
  const c = document.querySelector('#rieQuad [data-vai="dlav"]'); return c ? c.innerText.replace(/\s+/g, ' ').replace(' , apri la pagina', '').trim() : null; }, ym);

test.describe('24c.61 · lo stipendio entrato in anticipo conta nel mese di paga', () => {
  test('conti: «il mese dopo» → gennaio; «lo stesso mese» → dicembre; in ritardo → mese della data', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    let lid = await LAVORO(page, false);
    await entra(page, `lav|${lid}|2026-12`, '2026-12-22', 1400);
    expect([await lav(page, '2026-12'), await lav(page, '2027-01')]).toEqual([0, 1400]);
    expect(await page.evaluate(() => contiAnno('2026').lav)).toBe(0); // l'anno in corso arriva fino a dicembre
    // in ritardo: lo stipendio di settembre (pagato a ottobre) segnato il 15/11 conta a novembre
    await entra(page, `lav|${lid}|2026-09`, '2026-11-15', 1300);
    expect([await lav(page, '2026-10'), await lav(page, '2026-11')]).toEqual([0, 1300]);
    // «Lo stesso mese»: lo stipendio di dicembre segnato il 22/12 conta a dicembre; segnato il 20/11 conta comunque a dicembre
    lid = await LAVORO(page, true);
    await entra(page, `lav|${lid}|2026-12`, '2026-12-22', 1400);
    expect([await lav(page, '2026-12'), await lav(page, '2027-01')]).toEqual([1400, 0]);
    await entra(page, `lav|${lid}|2026-12`, '2026-11-20', 1400);
    expect([await lav(page, '2026-11'), await lav(page, '2026-12')]).toEqual([0, 1400]);
    // i dati salvati non cambiano: la data resta quella scritta
    expect(await page.evaluate(lid => D().entrate[`lav|${lid}|2026-12`].data, lid)).toBe('2026-11-20');
    expect(errori).toEqual([]);
  });

  test('Riepilogo e finestra «È entrato»: note dei due mesi, niente più «stipendio previsto» a gennaio, messaggio con il mese giusto', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const lid = await LAVORO(page, false);
    expect(await cella(page, '2027-01')).toContain('stipendio previsto'); // prima di segnarlo entrato: la busta di dicembre, prevista
    await page.evaluate(lid => Entrate.apri(`lav|${lid}|2026-12`), lid);
    await expect(page.locator('#enModal')).toBeVisible();
    await page.fill('#enData', '2026-12-22'); await page.click('#enSave');
    await expect(page.locator('#toast')).toHaveText('Entrato il 22/12/2026: conta nei soldi di gennaio 2027.');
    expect(await cella(page, '2026-12')).toBe('Lavoro dipendente 0,00 € 1.400,00 € entrati il 22/12, contano a gennaio');
    expect(await cella(page, '2027-01')).toBe('Lavoro dipendente 1.400,00 € entrato il 22/12');
    expect(errori).toEqual([]);
  });
});
