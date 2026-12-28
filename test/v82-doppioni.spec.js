// 82: incasso forse segnato due volte, come prestazione occasionale e come fattura della Partita IVA. Prototipo di 02 approvato da
// Ste il 28/12 (artifact YA4J3yAbZRvYY5Ht27MNAp), testi in consegne/02-modifiche-82-doppioni.md, regola di 04. Dati inventati.
const { test, expect } = require('./helpers/prova');
const { nuovoDispositivo } = require('./helpers/app');
const { OGGI, base, conFattura } = require('./helpers/fatture');

// un progetto occasionale con un compenso pagato
async function occasionale(page, lordo, pagato, ym = '2026-11') {
  await page.evaluate(([lordo, pagato, ym]) => {
    const p = nuovoProgetto({ id: 'po', nome: 'Consulenza Esempio' }); p.ore.attivo = true; p.ore.categoria = 'occasionale'; p.ore.ritenuta = 20; D().progetti.po = p;
    D().eventi.eo = { id: 'eo', pid: 'po', data: ym + '-05', tipo: 'altro', titolo: '', ore: true, fisso: String(lordo), fasce: [], rimborso: false, spese: [], created: 1, updatedAt: 1 };
    D().pagamenti = D().pagamenti || {}; D().pagamenti[`po|${ym}|o`] = { pagato: true, data: pagato, updatedAt: 1 }; changed(); render();
  }, [lordo, pagato, ym]);
}
const testo = t => t.replace(/\s+/g, ' ').trim();

test('82 · in Tasse: avviso in cima alla Partita IVA, «Sono due incassi diversi» lo nasconde con «Annulla»', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
  await base(page); const fid = await conFattura(page); await occasionale(page, 1000, '2026-11-10');
  const apriTasse = () => page.evaluate(() => { vaiA('tas'); for (const d of document.querySelectorAll('#tasList details')) d.open = true; });
  await apriTasse();
  const box = page.locator('[data-fid="piva"] .dopp, details[data-fold="tas:piva"] .dopp');
  await expect(box).toHaveCount(1);
  expect(testo(await box.evaluate(e => e.firstChild.textContent))).toBe('⚠ Forse hai segnato due volte lo stesso incasso: 1.000,00 € in «Consulenza Esempio» (prestazione occasionale, 10/11) e 1.042,00 € nella fattura n. 14 a Cliente Esempio Srl (19/11, compenso 1.000,00 €). Così conta sia nell’IRPEF sia nella Partita IVA. Tieni solo quello giusto.');
  await expect(box.locator('button')).toHaveText(['Apri «Consulenza Esempio»', 'Apri la fattura n. 14', 'Sono due incassi diversi']);
  // la cifra tra € e spazio non va a capo
  expect(await box.evaluate(e => e.firstChild.textContent.includes('1.000,00\u00a0€'))).toBe(true);
  // apri il progetto: c'è lo stesso avviso, con due pulsanti
  await box.locator('button', { hasText: 'Apri «Consulenza Esempio»' }).click();
  const pj = page.locator('#pjDopp .dopp');
  await expect(pj).toHaveCount(1);
  expect(testo(await pj.evaluate(e => e.firstChild.textContent))).toBe('⚠ Forse questo incasso è segnato due volte: 1.000,00 € qui (10/11) e 1.042,00 € nella fattura n. 14 a Cliente Esempio Srl (19/11, compenso 1.000,00 €). Così conta sia nell’IRPEF sia nella Partita IVA. Tieni solo quello giusto.');
  await expect(pj.locator('button')).toHaveText(['Apri la fattura n. 14', 'Sono due incassi diversi']);
  // «Apri la fattura»: si chiude il progetto e si apre la fattura
  await pj.locator('button', { hasText: 'Apri la fattura n. 14' }).click();
  await expect(page.locator('#pjModal')).toBeHidden();
  expect(await page.evaluate(() => [FattNuova.stato().DET, $('faModal').hidden])).toEqual([fid, false]);
  await page.evaluate(() => FattNuova.chiudi()); await apriTasse();
  // «Sono due incassi diversi»: sparisce, toast con «Annulla»
  await page.locator('#tasList .dopp button', { hasText: 'Sono due incassi diversi' }).click();
  await expect(page.locator('#tasList .dopp')).toHaveCount(0);
  await expect(page.locator('#toast')).toContainText('✓ Non te lo dico più per questi due incassi');
  expect(await page.evaluate(() => impost().doppiNo)).toEqual([`po|2026-11|${fid}`]);
  await page.locator('#toast button', { hasText: 'Annulla' }).click();
  await expect(page.locator('#tasList .dopp')).toHaveCount(1); await apriTasse();
  expect(await page.evaluate(() => impost().doppiNo)).toEqual([]);
  // nascosto anche nel progetto
  await page.locator('#tasList .dopp button', { hasText: 'Sono due incassi diversi' }).click();
  await page.evaluate(() => openProj('po')); await expect(page.locator('#pjDopp')).toBeHidden();
  expect(errori).toEqual([]);
});

test('82 · regola di 04: compenso, imponibile o totale, a meno di 31 giorni; mai per la fattura dello stesso compenso', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
  await base(page); await conFattura(page);
  const casi = async () => page.evaluate(() => doppi([2026]).map(x => [x.cifra, x.lordo, x.gm, x.gmF]));
  await occasionale(page, 1040, '2026-11-10'); expect(await casi()).toEqual([['imponibile', 1040, '10/11', '19/11']]);
  await occasionale(page, 1042, '2026-11-10'); expect(await casi()).toEqual([['totale', 1042, '10/11', '19/11']]);
  await page.evaluate(() => vaiA('tas'));
  expect(testo(await page.locator('#tasList .dopp').evaluate(e => e.firstChild.textContent))).toContain('1.042,00 € nella fattura n. 14 a Cliente Esempio Srl (19/11). Così'); // col totale niente «compenso»
  await occasionale(page, 1000, '2026-10-19', '2026-10'); expect(await casi()).toEqual([]); // 31 giorni: no
  await occasionale(page, 1000, '2026-10-20', '2026-10'); expect((await casi()).length).toBe(1); // 30 giorni: sì
  await occasionale(page, 999.99, '2026-11-10'); expect(await casi()).toEqual([]);
  // la fattura di quel compenso (stesso progetto e mese) non è un doppione; senza Partita IVA accesa niente
  await page.evaluate(() => { const f = Object.values(D().fatture)[0]; f.pid = 'po'; f.mesi = ['2026-11']; changed(); });
  await occasionale(page, 1000, '2026-11-10'); expect(await casi()).toEqual([]);
  await page.evaluate(() => { const f = Object.values(D().fatture)[0]; f.pid = 'pa'; D().piva.conf.attiva = false; changed(); });
  expect(await casi()).toEqual([]);
  expect(errori).toEqual([]);
});

test('82 · copia ripristinata: delle coppie «diverse» restano solo i testi nel formato giusto (03)', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
  const r = await page.evaluate(() => CopiaCalc.pulisci({ impost: { doppiNo: ['po|2026-11|abc123', '<img src=x>', 7, 'a|b|c', 'pa|2026-01|f_1-2'] } }, Date.now(), emptyData).impost.doppiNo);
  expect(r).toEqual(['po|2026-11|abc123', 'pa|2026-01|f_1-2']);
  expect(errori).toEqual([]);
});
