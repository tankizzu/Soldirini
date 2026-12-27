// 81: vendita a domicilio (L. 173/2005). Prototipo di 02 approvato da Ste il 27/12 (artifact 2NgF127Ar2Ec14MWUYQEii), regole di 04
// (consegne/04-vendite-domicilio-l173-2005.md). Trattenuta 17,94% a titolo d'imposta, soglia 6.410,26 € lordi, INPS 1/3 sulla parte
// oltre. Dati inventati.
const { test, expect } = require('./helpers/prova');
const { nuovoDispositivo } = require('./helpers/app');
const OGGI = '2026-12-20T10:00:00+01:00';

// un progetto «Vendita a domicilio» con le provvigioni del mese come attività (compenso fisso), pagate il 12 del mese dopo
async function vendite(page, mesi, { altri = {} } = {}) {
  await page.evaluate(({ mesi, altri }) => {
    const p = nuovoProgetto(); Object.assign(p, { id: 'pv', nome: 'Cosmetici Esempio', colore: '#7fc4ec' }); p.ore.attivo = true; p.ore.categoria = 'vendita'; p.ore.ritenuta = 20;
    D().progetti = Object.assign({ pv: p }, altri.progetti || {}); D().eventi = {}; D().pagamenti = {};
    for (const [ym, v, pag] of mesi) {
      const id = 'e' + ym; D().eventi[id] = { id, pid: 'pv', data: ym + '-05', tipo: 'altro', titolo: 'Vendite del mese', ore: true, fisso: v, fasce: [], rimborso: false, spese: [], created: 1, updatedAt: 1 };
      if (pag) D().pagamenti[`pv|${ym}|o`] = { pagato: true, data: pag, updatedAt: 1 };
    }
    changed(); render();
  }, { mesi, altri });
}

test('81 · conti: trattenuta 17,94% a titolo d’imposta, niente contributi fino a 6.410,26 €, oltre 1/3 dell’INPS; fuori dalla stima delle tasse', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
  await vendite(page, [['2026-03', 1500, '2026-04-12'], ['2026-06', 2000, '2026-07-12']]);
  let r = await page.evaluate(() => { const V = PC().vendMap(ctxProg(), 2026); return [V.lordo, V.rit, V.tua, V.netto, V.soglia, !!V.a80, !!V.superata]; });
  expect(r).toEqual([3500, 627.9, 0, 2872.1, 6410.26, false, false]); // prototipo: 3.500 → 627,90 e 2.872,10
  // fuori dall'IRPEF: la stima delle tasse non conta né le provvigioni né la loro trattenuta
  expect(await page.evaluate(() => { const S = stimaTasse('2026'); return [S.irp, S.rit]; })).toEqual([0, 0]);
  // oltre la soglia (7.400 €): 989,74 € lordi oltre = 772,00 € di reddito; 33,72% → 86,77 € a carico tuo, 173,55 € dell'azienda
  await vendite(page, [['2026-03', 1500, '2026-04-12'], ['2026-06', 2000, '2026-07-12'], ['2026-09', 2000, '2026-10-12'], ['2026-11', 1900, '2026-12-12']]);
  r = await page.evaluate(() => { const V = PC().vendMap(ctxProg(), 2026); return [V.lordo, V.rit, V.oltre, V.tua, V.comm, V.netto, V.a80 && V.a80.data, V.superata && V.superata.data]; });
  expect(r).toEqual([7400, 1327.56, 989.74, 86.77, 173.55, 5985.67, '2026-10-12', '2026-12-12']);
  // con un'altra previdenza (la stessa domanda delle occasionali): 24%, cioè 8% del reddito oltre
  r = await page.evaluate(() => { impost().tasse = Object.assign(impost().tasse || {}, { 2026: Object.assign(impost().tasse?.[2026] || {}, { occAltra: true }) }); cacheSport.clear?.(); return PC().vendMap(Object.assign(ctxProg(), { cache: null }), 2026).tua; });
  expect(r).toBe(61.76); // 772,00 × 8%
  // la soglia nuova arriva anche a chi ha già le soglie salvate
  expect(await page.evaluate(() => impost().soglie.map(s => [s.id, s.limite]))).toEqual([['sport15', 15000], ['sport5', 5000], ['occ5', 5000], ['vend', 6410.26]]);
  expect(errori).toEqual([]);
});

test('81 · progetto e attività: tipo «Vendita a domicilio (provvigioni)», niente ore né ritenuta; casella «Provvigioni» con il conto', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
  await page.evaluate(() => { vaiA('pro'); openProj(null); });
  await page.locator('#pjNome').fill('Cosmetici Esempio'); await page.selectOption('#pjCat', 'vendita');
  await expect(page.locator('#pjCatInfo')).toHaveText('L’azienda trattiene il 17,94% delle provvigioni (il 23% sul 78%): è la tassa finale. Non c’è altro da pagare e non va nel 730.');
  await expect(page.locator('#pjVendInfo')).toHaveText('Segna ogni vendita, o il totale del mese, come attività di questo progetto, con le provvigioni lorde.');
  await expect(page.locator('label', { has: page.locator('#pjOre') })).toBeHidden(); await expect(page.locator('#pjOreBox')).toBeHidden();
  // tornando a «Prestazione occasionale» tutto come prima
  await page.selectOption('#pjCat', 'occasionale'); await expect(page.locator('label', { has: page.locator('#pjOre') })).toBeVisible(); await expect(page.locator('#pjVendInfo')).toBeHidden();
  await page.selectOption('#pjCat', 'vendita');
  await page.click('#pjSave'); await expect(page.locator('#pjModal')).toBeHidden();
  const p = await page.evaluate(() => { const p = progetti().find(x => x.nome === 'Cosmetici Esempio'); return [p.ore.categoria, p.ore.attivo, p.ore.ritenuta, p.id]; });
  expect(p.slice(0, 3)).toEqual(['vendita', true, 17.94]);
  // un'attività del progetto: 600 € di provvigioni (prototipo: trattenuta 107,64, netto 492,36)
  await page.evaluate(id => { D().eventi = { v1: { id: 'v1', pid: id, data: '2026-12-05', tipo: 'altro', titolo: 'Vendite', ore: true, fisso: null, fasce: [], rimborso: false, spese: [], created: 1, updatedAt: 1 } }; changed(); openEv(['2026-12-05'], D().eventi.v1); }, p[3]);
  await expect(page.locator('label', { has: page.locator('#evOre') })).toHaveText('Provvigioni');
  await expect(page.locator('label', { has: page.locator('#evFisso') })).toBeHidden(); await expect(page.locator('#evFasceBox')).toBeHidden();
  await expect(page.locator('#evFissoBox')).toHaveText('Provvigioni lorde €'); await expect(page.locator('#evRit')).toBeHidden();
  await expect(page.locator('#evVendN')).toHaveText('L’azienda trattiene il 17,94% (il 23% sul 78%): è la tassa finale.');
  await page.locator('#evFissoV').fill('600');
  await expect(page.locator('#evCalc')).toHaveText(/^Lordo 600,00[\s\u00a0]€ · trattenuta 107,64[\s\u00a0]€ · netto 492,36[\s\u00a0]€$/);
  await page.click('#evSave');
  expect(await page.evaluate(() => [D().eventi.v1.fisso, PC().soldiOre(ctxProg(), D().eventi.v1).rit])).toEqual([600, 107.64]);
  expect(errori).toEqual([]);
});

test('81 · Tasse: 0 da mettere da parte, sezione «Vendita a domicilio», soglia con avvisi all’80% e oltre, domanda sulla pensione', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
  await vendite(page, [['2026-03', 1500, '2026-04-12'], ['2026-06', 2000, '2026-07-12']]);
  await page.evaluate(() => { vaiA('tas'); for (const d of document.querySelectorAll('#tasList details')) d.open = true; });
  await expect(page.locator('#tasBox .tit')).toHaveText('Da mettere da parte'); await expect(page.locator('#tasBox > b')).toHaveText(/^0,00/);
  await expect(page.locator('#tasBox')).toContainText('Le provvigioni sono già tassate dall’azienda');
  await expect(page.locator('#srDici')).toHaveText('Da mettere da parte nel 2026'); await expect(page.locator('#srScarto')).toHaveText('Le provvigioni sono già tassate dall’azienda');
  await expect(page.locator('#srRighe')).not.toContainText('già tassate'); // non si ripete sotto
  const card = page.locator('[data-fold="tas:vendita"]');
  await expect(card.locator('summary')).toContainText(/2\.872,10[\s\u00a0]€ netti/);
  const righe = async () => (await card.locator('.kv, p').allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim());
  expect(await righe()).toEqual(['Provvigioni lorde del 2026 3.500,00 €', 'Trattenuta dell’azienda (23% sul 78%) − 627,90 €', 'Contributi INPS trattenuti 0,00 €',
    'Fino a 6.410,26 € di provvigioni lorde in un anno non ci sono contributi.', 'Netto 2.872,10 €', 'La trattenuta è la tassa finale: non c’è altro da pagare, e queste provvigioni non vanno nel 730.']);
  const blocco = page.locator('.srVend');
  await expect(blocco.locator('h2')).toHaveText('Soglia della vendita a domicilio');
  await expect(blocco.locator('.barra')).toHaveText([/Entrati\s*3\.500,00/, /Ancora\s*2\.910,26/]);
  await expect(blocco.locator('p')).toHaveText('6.410,26 € di provvigioni lorde sono 5.000 € di reddito. Sopra servono la Partita IVA e i contributi INPS.');
  await expect(page.locator('#vendAvv')).toHaveCount(0);
  // Soglie dell'anno: riga, soglia e domanda
  const sg = page.locator('details[data-fold="tasc:Soglie dell’anno"]');
  await expect(sg.locator('.kv', { hasText: 'Vendita a domicilio' })).toContainText('3.500,00');
  await expect(sg.locator('.soglia', { hasText: 'Vendita a domicilio · Partita IVA e contributi INPS' })).toContainText(/3\.500,00[\s\u00a0]€ di 6\.410,26[\s\u00a0]€\s*Ti mancano 2\.910,26/);
  await expect(page.locator('#occDomanda p').nth(1)).toHaveText('Sì: contributi al 24%, il 6,24% delle provvigioni a tuo carico. No: 33,72%, l’8,77% a tuo carico. Conta solo oltre i 6.410,26 €.');
  // all'80% (5.900 €): avviso arancio
  await vendite(page, [['2026-03', 1500, '2026-04-12'], ['2026-06', 2000, '2026-07-12'], ['2026-09', 2400, '2026-10-12']]);
  await page.evaluate(() => vaiA('tas'));
  await expect(page.locator('#vendAvv')).toHaveText('⚠ Mancano 510,26 € di provvigioni alla soglia. Sopra servono la Partita IVA, da aprire entro 30 giorni, e i contributi INPS: chiedi al commercialista.');
  // oltre (7.400 €, la vendita che supera è pagata il 12/12): Partita IVA entro l'11/1/2027, contributi nella sezione
  await vendite(page, [['2026-03', 1500, '2026-04-12'], ['2026-06', 2000, '2026-07-12'], ['2026-09', 2000, '2026-10-12'], ['2026-11', 1900, '2026-12-12']]);
  await page.evaluate(() => { vaiA('tas'); for (const d of document.querySelectorAll('#tasList details')) d.open = true; });
  await expect(page.locator('#vendAvv')).toHaveText('⚠ Hai superato la soglia con la vendita del 12/12. La Partita IVA va aperta entro l’11/1/2027 e sulla parte oltre si paga l’IVA: chiedi al commercialista come fare.');
  await expect(page.locator('.srVend .barra')).toHaveText([/Entrati\s*7\.400,00/, /Oltre\s*989,74/]);
  expect((await righe()).slice(2, 5)).toEqual(['Contributi INPS trattenuti − 86,77 €', 'È l’11,24% della parte di reddito oltre i 5.000 € (772,00 €). Altri 173,55 € li paga l’azienda.', 'Netto 5.985,67 €']);
  // la stessa domanda delle occasionali: «Sì» porta al 24%
  await page.locator('[data-occaltra="si"]').click();
  await expect(page.locator('[data-fold="tas:vendita"] .kv', { hasText: 'Contributi INPS' })).toContainText('61,76');
  await expect(page.locator('[data-fold="tas:vendita"] p').first()).toHaveText(/^È l’8% della parte di reddito oltre i 5\.000/);
  expect(errori).toEqual([]);
});

test('81 · attività della vendita che supera la soglia: nel conto anche i contributi INPS di quel pagamento', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
  await vendite(page, [['2026-03', 1500, '2026-04-12'], ['2026-06', 2000, '2026-07-12'], ['2026-09', 2000, '2026-10-12'], ['2026-11', 1900, '2026-12-12']]);
  await page.evaluate(() => openEv(['2026-11-05'], D().eventi['e2026-11']));
  await expect(page.locator('#evCalc')).toHaveText(/^Lordo 1\.900,00[\s\u00a0]€ · trattenuta 340,86[\s\u00a0]€ · netto 1\.472,37[\s\u00a0]€ · contributi INPS 86,77[\s\u00a0]€$/);
  expect(errori).toEqual([]);
});
test('81 · tipo di compenso sconosciuto (per esempio da una copia ripristinata) vale «occasionale» (03)', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { ora: '2026-12-20T10:00:00+01:00' });
  expect(await page.evaluate(() => [catOf({ ore: { categoria: 'xyz' } }), catOf({ ore: { categoria: 'vendita' } }), catOf({}), PC().catOf({ ore: { categoria: '<b>' } })])).toEqual(['occasionale', 'vendita', 'occasionale', 'occasionale']);
  expect(errori).toEqual([]);
});
