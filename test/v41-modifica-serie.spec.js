// 41 · scelta di Ste (14/12): un'attività che si ripete si modifica «Solo questa» o «Questa e le successive», come l'eliminazione.
// Passano alle successive (stessa serie, dopo questa data, ancora «previste») solo i campi cambiati; le «fatte» restano come sono,
// nessun doppione, giorno e scontrini restano di ciascuna. Solo dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, dopoAvvio } = require('./helpers/app');

async function conSerie(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: '2026-12-14T10:00:00+01:00', telefono: true });
  await d.page.waitForFunction(() => window.Veloce && Archivio.avviata); await dopoAvvio(d.page);
  await d.page.evaluate(() => {
    const p = nuovoProgetto(); p.nome = 'Squadra Serie Prova'; p.ore.attivo = true; p.rimborso.attivo = false;
    p.ore.fasce = [{ id: 'f1', nome: 'Allenamento', da: '18:00', a: '19:30' }]; D().progetti[p.id] = p;
    // martedì e giovedì dal 01/12/2026 al 14/01/2027; oggi è il 14/12: prima di oggi «fatte», da domani «previste»
    const giorni = ['2026-12-01', '2026-12-03', '2026-12-08', '2026-12-10', '2026-12-15', '2026-12-17', '2026-12-22', '2026-12-24', '2026-12-29', '2026-12-31', '2027-01-05', '2027-01-07', '2027-01-12', '2027-01-14'];
    const now = Date.now();
    giorni.forEach((data, i) => { const id = 'e' + i;
      D().eventi[id] = { id, pid: p.id, data, tipo: 'allenamento', squadra: 'Under 15', titolo: '', ore: true, fasce: [{ da: '18:00', a: '19:30', id: 'f1' }], rimborso: false, km: '', spese: [], note: '', serie: 's1', created: now + i, updatedAt: now, ...(data > '2026-12-14' ? { stato: 'previsto' } : {}) }; });
    D().eventi.e8.note = 'Portare i palloni'; // una differenza solo sua: deve restare
    changed(); render(); });
  return d;
}
const apri = (page, id) => page.evaluate(id => { const e = D().eventi[id]; openEv([e.data], e); }, id);
const orari = async (page, da, a) => { const T = page.locator('#evFasce input[type=time]'); await T.nth(0).fill(da); await T.nth(1).fill(a); };
const elenco = page => page.evaluate(() => Object.values(D().eventi).filter(e => !e.deleted).sort((a, b) => a.data < b.data ? -1 : 1)
  .map(e => ({ id: e.id, data: e.data, tipo: e.tipo, f: (e.fasce || []).map(f => f.da + '-' + f.a).join(','), stato: e.stato || 'fatta', note: e.note || '' })));
const scegli = (page, t) => page.locator('#dlg:not([hidden]) #dlgBtns button', { hasText: t }).click();

test.describe('41 · modificare un\'attività che si ripete', () => {
  test('M1: «Questa e le successive»: il nuovo orario va da questa data in poi, solo sulle previste; nessun doppione', async ({ browser }) => {
    const { page, errori } = await conSerie(browser);
    const prima = await elenco(page);
    await apri(page, 'e6'); // 22/12
    await orari(page, '19:00', '20:30');
    await page.click('#evSave');
    await expect(page.locator('#dlgMsg')).toHaveText('Questa attività si ripete. Cosa modifico?Dopo questa ce ne sono ancora 7 previste. Quelle già fatte non cambiano.');
    await expect(page.locator('#dlgMsg b')).toHaveText('Questa attività si ripete. Cosa modifico?');
    await scegli(page, 'Questa e le successive'); await expect(page.locator('#evModal')).toBeHidden();
    await expect(page.locator('#toast')).toHaveText('✓ Modificate 8 attività: questa e le 7 previste dopo.');
    const dopo = await elenco(page);
    expect(dopo.length).toBe(prima.length);
    expect(dopo.map(e => e.id)).toEqual(prima.map(e => e.id));
    for (const e of dopo) {
      const atteso = e.data >= '2026-12-22' ? '19:00-20:30' : '18:00-19:30';
      expect([e.data, e.f]).toEqual([e.data, atteso]);
    }
    // le fatte e la prevista del 15 e del 17 come prima; stato e giorni non cambiano; la nota solo del 29/12 resta
    expect(dopo.map(e => [e.data, e.stato])).toEqual(prima.map(e => [e.data, e.stato]));
    expect(dopo.find(e => e.id === 'e8').note).toBe('Portare i palloni');
    expect(dopo.filter(e => e.note).length).toBe(1);
    expect(errori).toEqual([]);
  });
  test('M2: «Solo questa» cambia solo quella; «Annulla» lascia tutto com\'era e la finestra aperta', async ({ browser }) => {
    const { page, errori } = await conSerie(browser);
    const prima = await elenco(page);
    await apri(page, 'e6'); await orari(page, '17:00', '18:00');
    await page.click('#evSave'); await scegli(page, 'Annulla');
    await expect(page.locator('#evModal')).toBeVisible();
    expect(await elenco(page)).toEqual(prima);
    await page.click('#evSave'); await scegli(page, 'Solo questa'); await expect(page.locator('#evModal')).toBeHidden();
    const dopo = await elenco(page);
    for (const e of dopo) expect(e.f).toBe(e.id === 'e6' ? '17:00-18:00' : '18:00-19:30');
    expect(errori).toEqual([]);
  });
  test('M3: da una data passata già fatta: cambiano lei e le previste dopo; le altre fatte restano; il tipo passa anche lui', async ({ browser }) => {
    const { page, errori } = await conSerie(browser);
    await apri(page, 'e2'); // 08/12, fatta
    await page.click('#evTipo [data-t="partita"]');
    await page.click('#evSave');
    await expect(page.locator('#dlgMsg')).toContainText('Dopo questa ce ne sono ancora 10 previste.');
    await scegli(page, 'Questa e le successive'); await expect(page.locator('#evModal')).toBeHidden();
    const dopo = await elenco(page);
    for (const e of dopo) expect([e.data, e.tipo]).toEqual([e.data, e.data === '2026-12-08' || e.data > '2026-12-14' ? 'partita' : 'allenamento']);
    expect(dopo.find(e => e.data === '2026-12-10').stato).toBe('fatta');
    expect(errori).toEqual([]);
  });
  test('M4: senza altre previste dopo (ultima della serie) o senza serie: nessuna domanda', async ({ browser }) => {
    const { page, errori } = await conSerie(browser);
    await apri(page, 'e13'); await orari(page, '20:00', '21:00'); await page.click('#evSave');
    await expect(page.locator('#evModal')).toBeHidden(); await expect(page.locator('#dlg')).toBeHidden();
    await page.evaluate(() => { delete D().eventi.e0.serie; });
    await apri(page, 'e0'); await orari(page, '16:00', '17:00'); await page.click('#evSave');
    await expect(page.locator('#evModal')).toBeHidden(); await expect(page.locator('#dlg')).toBeHidden();
    const dopo = await elenco(page);
    expect(dopo.filter(e => e.f !== '18:00-19:30').map(e => e.id).sort()).toEqual(['e0', 'e13']);
    expect(errori).toEqual([]);
  });
  test('M5: cambiare solo il giorno di questa non sposta le altre', async ({ browser }) => {
    const { page, errori } = await conSerie(browser);
    await apri(page, 'e6'); await page.fill('#evDate', '2026-12-23'); await page.click('#evSave');
    await scegli(page, 'Questa e le successive'); await expect(page.locator('#evModal')).toBeHidden();
    const dopo = await elenco(page);
    expect(dopo.find(e => e.id === 'e6').data).toBe('2026-12-23');
    expect(dopo.find(e => e.id === 'e7').data).toBe('2026-12-24');
    expect(dopo.every(e => e.f === '18:00-19:30')).toBe(true);
    expect(errori).toEqual([]);
  });
  test('M6: con una sola prevista dopo, testi al singolare', async ({ browser }) => {
    const { page, errori } = await conSerie(browser);
    await apri(page, 'e12'); await orari(page, '19:00', '20:30'); await page.click('#evSave');
    await expect(page.locator('#dlgMsg')).toContainText('Dopo questa ce n’è ancora 1 prevista. Quelle già fatte non cambiano.');
    await scegli(page, 'Questa e le successive');
    await expect(page.locator('#toast')).toHaveText('✓ Modificate 2 attività: questa e quella prevista dopo.');
    expect((await elenco(page)).filter(e => e.f === '19:00-20:30').map(e => e.id)).toEqual(['e12', 'e13']);
    expect(errori).toEqual([]);
  });
});
