// 24c.64 · M5 della prova generale (testi di 04 approvati da 07, consegne/04-m5-frase-pdf-commercialista.md; scelta di Ste dell'11/12/2026, «Sì, procedi»):
// nel PDF «Per il commercialista» una frase sui rimborsi per ogni tipo di progetto presente, la frase sulle CU sempre; in cima niente più «che non sono reddito».
// Cifre e colonne del PDF non cambiano. Dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { nuovoDispositivo } = require('./helpers/app');

const OC = 'Prestazioni occasionali: i rimborsi spese pagati insieme al compenso di solito fanno parte del compenso e pagano la ritenuta; le spese documentate si tolgono nella dichiarazione.';
const SP = 'Compensi sportivi: i rimborsi documentati delle trasferte fuori dal comune non sono compensi e non contano nei 15.000 €; gli altri rimborsi sì.';
const SR = 'Solo rimborsi: se coprono solo le spese vere, non sono reddito.';
const CU = 'Le ritenute indicate sono quelle calcolate dall’app sulle attività segnate: confrontale con le Certificazioni Uniche ricevute. Nella CU lordo e ritenuta possono essere più alti se ti hanno pagato anche i rimborsi. Chi ti paga da privato non fa la CU.';

// pagine del PDF (solo testo) con i progetti dati: [nome, categoria o null per «Solo rimborsi»]
async function testoPdf(page, progetti) {
  return page.evaluate(L => {
    DB.data = emptyData(); DB.meta.seq = (DB.meta.seq || 0) + 1;
    for (const [nome, cat] of L) {
      const p = nuovoProgetto(); p.nome = nome; p.ore.attivo = !!cat; if (cat) p.ore.categoria = cat; p.rimborso.attivo = true; D().progetti[p.id] = p;
      const id = uid(); D().eventi[id] = { id, pid: p.id, data: '2026-03-10', tipo: 'altro', titolo: '', ore: !!cat, fasce: [], fisso: cat ? '100' : '', rimborso: true, spese: [{ id: uid(), desc: 'Pedaggio', importo: 12 }], created: Date.now(), updatedAt: Date.now() };
      DB.meta.seq++;
    }
    return pagineReport('2026').map(pg => pg.innerText || pg.textContent).join('\n');
  }, progetti);
}

test.describe('24c.64 · rimborsi nel PDF «Per il commercialista»', () => {
  test('una frase per ogni tipo presente, nell\'ordine occasionali, sportivi, solo rimborsi; la frase sulle CU sempre', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { telefono: false, ora: '2026-12-11T08:00:00+01:00' });
    expect(await page.evaluate(() => [
      frasiRimborsiPdf([{ p: { ore: { attivo: true, categoria: 'occasionale' } } }, { p: { ore: { attivo: true, categoria: 'altro' } } }]),
      frasiRimborsiPdf([{ p: { ore: { attivo: true, categoria: 'sportivo' } } }]),
      frasiRimborsiPdf([{ p: { ore: { attivo: false } } }, { p: { ore: { attivo: true, categoria: 'sportivo' } } }, { p: { ore: { attivo: true } } }]),
      frasiRimborsiPdf([]),
    ])).toEqual([[OC, CU], [SP, CU], [OC, SP, SR, CU], [CU]]);
    expect(errori).toEqual([]);
  });

  test('nel PDF: frasi dei tipi presenti in fondo, niente «che non sono reddito» né la vecchia frase sulle CU', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { telefono: false, ora: '2026-12-11T08:00:00+01:00' });
    let t = await testoPdf(page, [['Associazione Esempio', 'occasionale']]);
    expect(t).toContain(OC); expect(t).toContain(CU); expect(t).not.toContain(SP); expect(t).not.toContain(SR);
    expect(t).toContain('Compensi e ritenute sono separati dai rimborsi spese: come contano lo trovi in fondo.');
    expect(t).not.toContain('che non sono reddito'); expect(t).not.toContain('Dati inseriti dall’utente');
    t = await testoPdf(page, [['Squadra Esempio', 'sportivo'], ['Trasferte Esempio', null]]);
    expect(t).toContain(SP); expect(t).toContain(SR); expect(t).toContain(CU); expect(t).not.toContain(OC);
    expect(errori).toEqual([]);
  });
});
