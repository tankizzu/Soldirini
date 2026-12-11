// 24c.65 · D-012 (scelta di Ste dell'11/12/2026, «Toglila»): nei documenti per le società non compare il nome dell'app.
// PDF «Per il commercialista» senza «creato con Soldirini il …»; file dei rimborsi senza «Soldirini» quando manca il cognome.
// Dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { nuovoDispositivo } = require('./helpers/app');

test.describe('24c.65 · niente nome dell\'app nei documenti', () => {
  test('PDF «Per il commercialista»: nome e codice fiscale restano, il nome dell\'app no', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { telefono: false, ora: '2026-12-11T08:00:00+01:00' });
    const t = await page.evaluate(() => {
      DB.data = emptyData(); DB.meta.seq = (DB.meta.seq || 0) + 1;
      Object.assign(D().profilo, { nome: 'Mario', cognome: 'Esempio', cf: 'XXXXXX00X00X000X' });
      const p = nuovoProgetto(); p.nome = 'Associazione Esempio'; p.ore.attivo = true; p.ore.categoria = 'occasionale'; D().progetti[p.id] = p;
      const id = uid(); D().eventi[id] = { id, pid: p.id, data: '2026-03-10', tipo: 'altro', titolo: '', ore: true, fasce: [], fisso: '100', rimborso: false, spese: [], created: Date.now(), updatedAt: Date.now() };
      DB.meta.seq++;
      return pagineReport('2026').map(pg => pg.innerText || pg.textContent).join('\n');
    });
    expect(t).toContain('Mario Esempio · C.F. XXXXXX00X00X000X');
    expect(t).not.toMatch(/soldirini/i);
    expect(t).not.toContain('creato con');
    expect(errori).toEqual([]);
  });

  test('file dei rimborsi: con il cognome «Cognome - …», senza cognome solo il nome del file', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { telefono: false, ora: '2026-12-11T08:00:00+01:00' });
    const nomi = await page.evaluate(async () => {
      DB.data = emptyData(); DB.meta.seq = (DB.meta.seq || 0) + 1;
      const p = nuovoProgetto(); p.nome = 'Squadra Esempio'; p.rimborso.attivo = true; D().progetti[p.id] = p;
      const id = uid(); D().eventi[id] = { id, pid: p.id, data: '2026-03-10', tipo: 'altro', titolo: '', ore: false, fasce: [], fisso: '', rimborso: true, spese: [{ id: uid(), desc: 'Pedaggio', importo: 12 }], created: Date.now(), updatedAt: Date.now() };
      DB.meta.seq++;
      // niente Drive: si guardano solo i nomi dei file
      const out = []; window.saveSheet = async (k, slot, name) => { out.push(name); };
      window.ensureFolder = async () => ({ id: 'x' }); window.tpl = async () => new ArrayBuffer(0); window.logoSrc = async () => null;
      MODELLI.ricevute = async () => new Uint8Array(0); MODELLI.note = async () => new Uint8Array(0);
      D().profilo.cognome = ''; await exportRimborsi(p.id, '2026');
      D().profilo.cognome = 'Esempio'; await exportRimborsi(p.id, '2026');
      return out;
    });
    expect(nomi).toEqual(['Ricevute rimborso 2026', 'Nota Riepilogativa 2026', 'Esempio - Ricevute rimborso 2026', 'Esempio - Nota Riepilogativa 2026']);
    expect(errori).toEqual([]);
  });
});
