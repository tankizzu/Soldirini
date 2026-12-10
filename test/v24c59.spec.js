// 24c.59 · M1 della prova generale (scelta di Ste del 10/12/2026, «Sì, procedi»):
// con il rimborso km acceso e la tariffa €/km vuota i km valgono 0 €. L'app ora lo dice in tre posti:
// la finestra del progetto (sotto il campo), l'attività con i km e la scheda del mese in «Rimborsi spese».
// Il conto e i dati salvati non cambiano. Telefono 390 × 844, orologio fisso al 10/12/2026, dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');

const OGGI = '2026-12-10T08:00:00+01:00';
const AVVISO = 'Manca la tariffa €/km: i rimborsi di questo progetto valgono 0 €.';
async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, telefono: true });
  await accedi(d.page); await dopoAvvio(d.page);
  return d;
}

test.describe('24c.59 · avviso «Manca la tariffa €/km»', () => {
  test('finestra del progetto: l\'avviso c\'è con il rimborso acceso e la tariffa vuota, sparisce con la tariffa o con il rimborso spento; il progetto si salva lo stesso', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => openProj());
    const avv = page.locator('#pjR-tarAvv');
    await expect(page.locator('#pjRimb')).toBeChecked();
    await expect(avv).toBeVisible(); await expect(avv).toHaveText(AVVISO);
    await page.fill('#pjR-tariffa', '0,40'); await expect(avv).toBeHidden();
    await page.fill('#pjR-tariffa', '0'); await expect(avv).toBeVisible();
    await page.fill('#pjR-tariffa', ''); await page.uncheck('#pjRimb'); await expect(avv).toBeHidden();
    await page.check('#pjRimb'); await expect(avv).toBeVisible();
    await page.fill('#pjNome', 'Società Esempio'); await page.click('#pjSave');
    await expect(page.locator('#pjModal')).toBeHidden();
    const p = await page.evaluate(() => { const p = progetti().find(x => x.nome === 'Società Esempio'); return [p.rimborso.attivo, p.rimborso.tariffa]; });
    expect(p).toEqual([true, 0]);
    // riaperto con la tariffa scritta: niente avviso
    await page.evaluate(() => { const p = progetti().find(x => x.nome === 'Società Esempio'); p.rimborso.tariffa = 0.4; changed(); openProj(p.id); });
    await expect(avv).toBeHidden();
    expect(errori).toEqual([]);
  });

  test('attività e scheda del mese: avviso solo senza tariffa; i soldi restano gli stessi', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => {
      const a = nuovoProgetto({ nome: 'Società Senza Tariffa' }), b = nuovoProgetto({ nome: 'Società Con Tariffa' });
      b.rimborso.tariffa = 0.4; a.ordine = 0; b.ordine = 1; b.colore = '#3a7bd5';
      D().progetti[a.id] = a; D().progetti[b.id] = b;
      const ev = (id, pid) => ({ id, pid, data: '2026-12-09', tipo: 'allenamento', stato: 'fatto', rimborso: true, km: 24, luogo: 'Palestra Esempio', ore: false, spese: [], updatedAt: Date.now() });
      D().eventi.e1 = ev('e1', a.id); D().eventi.e2 = ev('e2', b.id);
      changed(); render();
    });
    const righe = page.locator('#lista .evrow');
    await expect(righe).toHaveCount(2);
    await expect(page.locator('#lista .evrow[data-ev="e1"] small')).toHaveText('Società Senza Tariffa · 24 km · Palestra Esempio · manca la tariffa €/km');
    await expect(page.locator('#lista .evrow[data-ev="e2"] small')).toHaveText('Società Con Tariffa · 24 km · Palestra Esempio');
    await expect(page.locator('#lista .evrow[data-ev="e2"] .avvtar')).toHaveCount(0);
    // scheda del mese in «Rimborsi spese»
    await page.evaluate(() => vaiA('drim'));
    const carta = t => page.locator('#docList .card', { hasText: t });
    await expect(carta('Società Senza Tariffa').locator('p.note', { hasText: 'Manca la tariffa' })).toHaveText(AVVISO);
    await expect(carta('Società Con Tariffa').locator('p.note', { hasText: 'Manca la tariffa' })).toHaveCount(0);
    await expect(carta('Società Con Tariffa')).toContainText('9,60');
    // con la tariffa del solo mese (Altre spese e dati della ricevuta) l'avviso sparisce anche nell'attività
    await page.evaluate(() => { const a = progetti().find(x => x.nome === 'Società Senza Tariffa'); D().mesi[meseKey(a.id, '2026-12')] = { tariffa: 0.35, updatedAt: Date.now() }; changed(); render(); });
    await expect(carta('Società Senza Tariffa').locator('p.note', { hasText: 'Manca la tariffa' })).toHaveCount(0);
    expect(await page.evaluate(() => evRow(D().eventi.e1).includes('avvtar'))).toBe(false);
    // rimborso spento nel progetto: i km non contano, nessun avviso
    expect(await page.evaluate(() => { const a = progetti().find(x => x.nome === 'Società Senza Tariffa'); delete D().mesi[meseKey(a.id, '2026-12')]; a.rimborso.attivo = false; return evRow(D().eventi.e1).includes('avvtar'); })).toBe(false);
    expect(errori).toEqual([]);
  });
});
