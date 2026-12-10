// P.IVA · C-P1 di 03 (consegne/03-informativa-piva-cestino.md): fatture, pro-forma e clienti eliminati restano nel cestino
// 30 giorni, poi nei dati resta solo il segno, come le altre voci dalla 24c.57. Dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { nuovoDispositivo, DriveFinto, accedi, dopoAvvio } = require('./helpers/app');
const { OGGI, base, conFattura } = require('./helpers/fatture');

test('C-P1: fattura, pro-forma e cliente eliminati da più di 30 giorni diventano il segno; totali, numeri e unione non cambiano', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, telefono: true });
  await accedi(page); await page.waitForFunction(() => window.Fatture && window.Entrate && Archivio.avviata); await dopoAvvio(page);
  await base(page);
  await conFattura(page, { id: 'f14', numero: 14 }); await conFattura(page, { id: 'f15', numero: 15 });
  await conFattura(page, { id: 'p3', numero: 3, tipoDoc: 'pro-forma' });
  // f15, il pro-forma p3 e il cliente c2 eliminati 31 giorni fa; f14 viva
  await page.evaluate(() => { const via = Date.now() - 31 * 864e5;
    for (const id of ['f15', 'p3']) Object.assign(D().fatture[id], { deleted: true, deletedAt: via });
    D().clienti.c2 = { id: 'c2', tipo: 'persona', nome: 'Paziente Esempio', cf: 'XX', via: 'Via Esempio 1', deleted: true, deletedAt: via, updatedAt: Date.now() };
    changed(); });
  const prima = await page.evaluate(() => [Fatture.vive().map(f => f.id).sort(), Fatture.totDaInc()]);
  // una copia dei dati come li ha ancora un telefono che non ha ridotto le voci (stesso updatedAt)
  const vecchi = await page.evaluate(() => JSON.parse(JSON.stringify(D())));
  await page.waitForTimeout(300); await page.reload(); await dopoAvvio(page); await page.waitForFunction(() => window.Fatture);
  const S = await page.evaluate(() => JSON.parse(JSON.stringify({ f15: D().fatture.f15, p3: D().fatture.p3, c2: D().clienti.c2, f14: D().fatture.f14 })));
  const k = o => Object.keys(o).sort();
  expect(k(S.f15)).toEqual(['anno', 'deleted', 'deletedAt', 'id', 'updatedAt']); expect(S.f15.anno).toBe(2026);
  expect(k(S.p3)).toEqual(['anno', 'deleted', 'deletedAt', 'id', 'updatedAt']);
  expect(k(S.c2)).toEqual(['deleted', 'deletedAt', 'id', 'updatedAt']);
  expect(S.f14.cliente.nome).toBe('Cliente Esempio Srl'); expect(S.f14.totali.totale).toBe(1042);
  expect(JSON.stringify([S.f15, S.p3, S.c2])).not.toMatch(/Esempio|1000|1042|Via/);
  expect(await page.evaluate(() => [Fatture.vive().map(f => f.id).sort(), Fatture.totDaInc()])).toEqual(prima);
  expect(await page.evaluate(() => Fatture.vive().length)).toBe(1);
  // unione con i dati vecchi (voci intere eliminate, stesso updatedAt): sul telefono resta il segno
  const unito = await page.evaluate(v => { const o = mergeData(D(), v); return [Object.keys(o.fatture.f15).sort(), Object.keys(o.clienti.c2).sort()]; }, vecchi);
  expect(unito).toEqual([['anno', 'deleted', 'deletedAt', 'id', 'updatedAt'], ['deleted', 'deletedAt', 'id', 'updatedAt']]);
  await page.evaluate(() => { tab = 'pro'; render(); });
  await expect(page.locator('#cestBox')).not.toContainText('Fattura 15/2026');
  expect(errori).toEqual([]);
});

test('C-P1: informativa con fatture, pro-forma e clienti nel paragrafo «Una voce.»', async ({ browser }) => {
  const { page } = await nuovoDispositivo(browser, { ora: OGGI, telefono: true });
  const t = await page.evaluate(async () => (await (await fetch('privacy.html')).text()));
  expect(t).toContain('e, se usi la partita IVA, una fattura, un pro-forma o un cliente, la voce resta nel <b>cestino per 30 giorni</b>');
  expect(t).toContain('I file delle buste paga e delle fatture già caricati su Google Drive restano lì: li cancelli tu da Drive, se vuoi (per le fatture, ricorda che la legge chiede di conservarle per alcuni anni).');
});
