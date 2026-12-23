// O2 · P.IVA ordinaria: impostazioni e fatture con IVA e ritenuta (prototipo di 02 approvato da Ste il 23/12; regole di 04,
// consegne/04-regole-piva-ordinaria-2026-12-22.md §1 e §6). Il numero 71 è provvisorio: lo dà 00 alla consegna. Dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { nuovoDispositivo } = require('./helpers/app');
const { OGGI, PIVA_U, base, conFattura } = require('./helpers/fatture');
const { xml } = require('./helpers/fattxml');

const ORD = { regime: 'ord', ivaPer: 'tri', ivaAliq: 22, esente: '', ritenuta: true };
const apriImpostazioni = async page => { await page.evaluate(() => { tab = 'pro'; render(); }); await page.locator('#foldPiva summary').click(); await expect(page.locator('#pivaBox')).toBeVisible(); };
async function nuovaCopia(page) {
  await page.evaluate(() => FattNuova.nuova({ pid: 'pa' }));
  await page.check('input[name=faTipo][value=copia]');
  await page.fill('#faNum', '14');
  await page.click('[data-famese="2026-11"]');
}
const righeTot = page => page.locator('#faTot').evaluate(t => [...t.querySelectorAll(':scope > .kv, :scope > .fasw')].map(r => r.innerText.replace(/\s+/g, ' ').trim()));

test.describe('O2 · conti della fattura dell’ordinario (04 §1, §6)', () => {
  let page;
  test.beforeAll(async ({ browser }) => { ({ page } = await nuovoDispositivo(browser, { telefono: false, ora: OGGI })); });
  test('IVA, ritenuta, cliente pubblico, inversione contabile, esente col bollo; forfettario uguale a prima', async () => {
    const r = await page.evaluate(() => {
      const uno = [{ desc: 'Consulenza', q: 1, prezzo: 1000 }];
      const t = (iva, o = {}) => { const x = FattCalc.totali(uno, Object.assign({ regime: 'ord', rivalsa: true, bollo: true, iva, ritenuta: true }, o), o.prev || 'gs', false);
        return [x.imponibile, x.iva, x.ivaDebito, x.bollo, x.totale, x.ritenuta, x.ricevuto, x.bolloDaVersare]; };
      return {
        iva22: t({ aliq: 22 }), split: t({ aliq: 22, split: true }), reverse: t({ aliq: 22, reverse: true }), iva10: t({ aliq: 10 }, { ritenuta: false, rivalsa: false }),
        n18: t({ esente: 'n18', split: true }, { prev: 'cassa', ritenuta: false }), n18rit: t({ esente: 'n18' }, { prev: 'cassa' }), n18gs: t({ esente: 'n18' }), n20bolloNo: t({ esente: 'n20' }, { bollo: false, ritenuta: false, rivalsa: false }),
        sotto: FattCalc.totali([{ desc: 'x', q: 1, prezzo: 77.47 }], { regime: 'ord', rivalsa: false, bollo: true, iva: { esente: 'n18' }, ritenuta: false }, 'gs', false).bollo,
        forf: (x => [x.totale, x.daIncassare, x.ritenuta, 'iva' in x])(FattCalc.totali(uno, { rivalsa: true, bollo: true }, 'gs', false))
      };
    });
    expect(r.iva22).toEqual([1040, 228.8, 228.8, 0, 1268.8, 208, 1060.8, 0]);
    expect(r.split).toEqual([1040, 228.8, 0, 0, 1268.8, 208, 832, 0]);
    expect(r.reverse).toEqual([1040, 0, 0, 0, 1040, 208, 832, 0]);
    expect(r.iva10).toEqual([1000, 100, 100, 0, 1100, 0, 1100, 0]);
    expect(r.n18).toEqual([1000, 0, 0, 2, 1002, 0, 1002, 2]); // cassa: niente rivalsa; esente: niente scissione
    // 04: il bollo riaddebitato entra nella base della ritenuta (come la 52): 1.000 + 2 → 200,40; con la rivalsa (1.040 + 2) → 208,40
    expect(r.n18rit).toEqual([1000, 0, 0, 2, 1002, 200.4, 801.6, 2]);
    expect(r.n18gs).toEqual([1040, 0, 0, 2, 1042, 208.4, 833.6, 2]);
    expect(r.n20bolloNo).toEqual([1000, 0, 0, 0, 1000, 0, 1000, 2]);
    expect(r.sotto).toBe(0);
    expect(r.forf).toEqual([1042, 1042, 0, false]);
    // 03 O2-1: al ripristino della copia restano solo le scelte conosciute dell'ordinario
    const pc = await page.evaluate(() => { const v = () => ({ impost: {}, piva: {} }); const c = x => CopiaCalc.pulisci({ piva: { conf: Object.assign({ regime: 'ord', updatedAt: 1 }, x) } }, Date.now(), v).piva.conf;
      return [c({ ivaPer: 'mens', ivaAliq: 'es', esente: 'n20', ritenuta: false, cassaAnno: 2400 }), c({ ivaPer: 'x', ivaAliq: '22', esente: '<b>', ritenuta: 'sì', cassaAnno: '2400' }), c({ cassaAnno: null })]; });
    expect(pc[0]).toMatchObject({ ivaPer: 'mens', ivaAliq: 'es', esente: 'n20', ritenuta: false, cassaAnno: 2400 });
    expect(['ivaPer', 'ivaAliq', 'esente', 'ritenuta', 'cassaAnno'].filter(k => k in pc[1])).toEqual([]);
    expect(pc[2].cassaAnno).toBeNull();
  });
  test('fattura salvata: le regole e i totali dell’ordinario si rileggono; una fattura senza regime resta del forfettario', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await base(page, { conf: ORD });
    const righe = [{ desc: 'Consulenza', q: 1, prezzo: 1000, ym: '2026-11' }];
    const reg = { regime: 'ord', rivalsa: true, bollo: true, prev: 'gs', iva: { aliq: 22, split: true }, ritenuta: true };
    const id = await page.evaluate(([righe, reg]) => { const t = FattCalc.totali(righe, reg, 'gs', false); D().fatture = { o1: { id: 'o1', anno: 2026, numero: 15, serie: '', data: '2026-11-19', tipoDoc: 'copia-cortesia', stato: 'emessa',
      cliente: { id: 'c1', tipo: 'azienda', nome: 'Cliente Esempio Srl' }, pid: '', mesi: [], righe, regole: reg, totali: t, createdAt: 1, updatedAt: 1 } }; changed(); return 'o1'; }, [righe, reg]);
    await conFattura(page, { id: 'f1', numero: 14 });
    const r = await page.evaluate(id => { const o = Fatture.fattura(id), f = Fatture.fattura('f1');
      return [o.regole.regime, o.regole.iva, o.regole.ritenuta, o.totali.iva, o.totali.ricevuto, Fatture.incasso(o), f.regole.regime || 'forf', Fatture.incasso(f), Fatture.totDaInc()]; }, id);
    expect(r).toEqual(['ord', { aliq: 22, esente: '', split: true, reverse: false }, true, 228.8, 832, 832, 'forf', 1042, 1874]);
    expect(errori).toEqual([]);
  });
});

test.describe('O2 · Impostazioni dell’ordinario (prototipo di 02)', () => {
  test('sezioni IVA, Ritenuta d’acconto, Contributi e nota; Senza IVA chiede il perché; con la cassa niente rivalsa', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await base(page, { conf: { regime: 'ord' } });
    await apriImpostazioni(page);
    const box = page.locator('#pivaBox');
    await expect(box.locator('h4')).toHaveText(['La tua attività', 'IVA', 'Ritenuta d’acconto', 'Contributi', 'Per le fatture']);
    await expect(box.locator('input[name=pvIvaPer][value=tri]')).toBeChecked();
    await expect(box.locator('input[name=pvIvaAliq][value="22"]')).toBeChecked();
    await expect(box.locator('input[name=pvRit][value=si]')).toBeChecked();
    await expect(box).toContainText('Quasi tutti i professionisti la versano ogni 3 mesi, con l’1% in più. Ogni mese serve solo sopra 800.000 € di compensi o se l’hai scelto.');
    await expect(box.locator('#pvIvaNota')).toHaveText('Per quasi tutti i professionisti è il 22%. Puoi cambiarla nella singola fattura.');
    await expect(box).toContainText('Succede quando il cliente è un’azienda o un professionista: trattiene il 20% e lo versa allo Stato per te. Con le persone private no. Puoi cambiarla nella singola fattura.');
    await expect(box.locator('input[name=pvPrev]')).toHaveCount(2);
    await expect(box.locator('#pvProgetti')).toContainText('I loro compensi contano come entrate della partita IVA.'); // 02 N3 e R1
    await expect(box.locator('#pvOrdNota')).toHaveText('La stima delle tasse dell’ordinario arriva dopo. Per ora Soldirini prepara le fatture con IVA e ritenuta. IVA da versare, IRPEF e contributi arrivano nelle prossime versioni, con le spese dell’attività.');
    await expect(box.locator('#pvRiv')).toBeVisible();
    await expect(box.locator('label[for=pvBollo] small')).toHaveText('Solo sulle fatture senza IVA sopra 77,47 €. Puoi spegnerlo in una singola fattura.');
    // Senza IVA → il perché, obbligatorio
    await box.locator('input[name=pvIvaAliq][value=es]').check();
    await expect(box.locator('#pvIvaNota')).toHaveText('Senza IVA metti il bollo da 2 € sulle fatture sopra 77,47 €.');
    await expect(box.locator('input[name=pvEsente]')).toHaveCount(2);
    await page.click('#pvSalva');
    await expect(page.locator('#pvEsenteErr')).toHaveText('Scegli una voce.');
    await box.locator('input[name=pvEsente][value=n18]').check();
    // cassa: importo dell'anno, niente rivalsa
    await box.locator('input[name=pvPrev][value=cassa]').check();
    await expect(box.locator('#pvRiv')).toHaveCount(0);
    await page.fill('#pvCassa', '2400');
    await box.locator('input[name=pvRit][value=no]').check();
    await box.locator('input[name=pvIvaPer][value=mens]').check();
    await page.click('#pvSalva');
    const c = await page.evaluate(() => { const c = D().piva.conf; return [c.regime, c.ivaPer, c.ivaAliq, c.esente, c.ritenuta, c.prev, c.cassaAnno, c.rivalsa]; });
    expect(c).toEqual(['ord', 'mens', 'es', 'n18', false, 'cassa', 2400, false]);
    await page.evaluate(() => { tab = 'tas'; render(); }); await expect(page.locator('#tasList details[data-fold="tas:piva"] summary')).toContainText('Partita IVA · ordinario'); // in Tasse non «forfettario»
    await expect(page.locator('#pvCassa')).toHaveValue('2400,00') // come gli altri importi delle Impostazioni (mostraImp, it-IT);
    expect(errori).toEqual([]);
  });
});

test.describe('O2 · Nuova fattura dell’ordinario (prototipo di 02)', () => {
  test('22% con rivalsa e ritenuta: righe e importi; ritenuta spenta; cliente pubblico da «Altro»; record salvato', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await base(page, { conf: ORD });
    await nuovaCopia(page);
    expect(await righeTot(page)).toEqual(['Compenso 1.000,00 €', 'Rivalsa INPS 4% · 40,00 €', 'Imponibile 1.040,00 €', 'IVA 22% 228,80 €', 'Totale fattura 1.268,80 €',
      'Ritenuta d’acconto 20% · − 208,00 € La trattiene il cliente e la versa allo Stato per te: conta come tasse già pagate.', 'Ti arrivano in banca 1.060,80 €']);
    await expect(page.locator('#faTot input[name=faIva][value="22"]')).toBeChecked();
    await expect(page.locator('#faTot details.faaltro')).not.toHaveAttribute('open', '');
    await expect(page.locator('#faTot')).not.toContainText('forfettario');
    // ritenuta spenta
    await page.locator('#faTot [data-fareg=ritenuta]').click();
    await expect(page.locator('#faTot .fasw', { hasText: 'Ritenuta' })).toContainText('Spenta: con le persone private non c’è.');
    await expect(page.locator('#faTot .fasw', { hasText: 'Ritenuta' })).toContainText('Solo per questa fattura.');
    await expect(page.locator('#faTot .kv.big')).toHaveText(/Ti arrivano in banca\s*1\.268,80 €/);
    await page.locator('#faTot [data-fareg=ritenuta]').click();
    // cliente pubblico
    await page.locator('#faTot details.faaltro > summary').click();
    await expect(page.locator('#faTot details.faaltro')).toContainText('Scuole, Comuni, ASL: l’IVA la versa il cliente allo Stato, non a te.');
    await expect(page.locator('#faTot details.faaltro')).toContainText('Solo in pochi casi, per esempio alcuni lavori in edilizia. Se non sei sicuro, chiedi al commercialista.');
    await expect(page.locator('#faTot [data-fareg=reverse]')).not.toBeChecked();
    await page.locator('#faTot [data-fareg=split]').click();
    await expect(page.locator('#faTot .kv', { hasText: 'IVA che versa il cliente' })).toHaveText(/IVA che versa il cliente\s*− 228,80 €/);
    await expect(page.locator('#faTot .kv.big')).toHaveText(/Ti arrivano in banca\s*832,00 €/);
    await expect(page.locator('#faTot details.faaltro')).toHaveAttribute('open', '');
    await page.click('[data-favedi]'); await page.click('[data-fasalva]');
    const f = await page.evaluate(() => { const f = Object.values(D().fatture)[0]; return [f.regole, f.totali.iva, f.totali.ritenuta, f.totali.ricevuto, Fatture.totDaInc()]; });
    expect(f).toEqual([{ rivalsa: true, bollo: true, prev: 'gs', regime: 'ord', iva: { aliq: 22, esente: '', split: true, reverse: false }, ritenuta: true }, 228.8, 208, 832, 832]);
    expect(errori).toEqual([]);
  });
  test('Senza IVA in una fattura: chiede il perché, poi esente col bollo; inversione contabile toglie le pillole', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await base(page, { conf: Object.assign({}, ORD, { ritenuta: false }) });
    await nuovaCopia(page);
    await page.locator('#faTot input[name=faIva][value=es]').check();
    await expect(page.locator('#faTot input[name=faEsente]')).toHaveCount(2);
    await expect(page.locator('#faTot .kv', { hasText: 'esente' })).toHaveText(/^IVA\s*esente$/); // 02 N1
    await page.click('[data-favedi]');
    await expect(page.locator('#faEsenteErr')).toHaveText('Scegli una voce.');
    await page.locator('#faTot input[name=faEsente][value=n20]').check();
    expect(await righeTot(page)).toEqual(['Compenso 1.000,00 €', 'Rivalsa INPS 4% · 40,00 €', 'Imponibile 1.040,00 €', 'IVA esente · art. 10 n. 20', 'Imposta di bollo · 2,00 € a carico del cliente',
      'Totale fattura 1.042,00 €', 'Ritenuta d’acconto 20% · — Spenta: con le persone private non c’è.', 'Ti arrivano in banca 1.042,00 €']);
    await page.locator('#faTot input[name=faIva][value="22"]').check();
    await page.locator('#faTot details.faaltro > summary').click();
    await page.locator('#faTot [data-fareg=reverse]').click();
    await expect(page.locator('#faTot input[name=faIva]')).toHaveCount(0);
    await expect(page.locator('#faTot .kv', { hasText: 'inversione contabile' })).toHaveText(/^IVA\s*inversione contabile$/);
    await expect(page.locator('#faTot .kv.big')).toHaveText(/Ti arrivano in banca\s*1\.040,00 €/);
    expect(errori).toEqual([]);
  });
  test('ritenuta di base solo con i clienti con partita IVA; persona privata: spenta; toccata a mano resta; cliente estero: avviso (02, 04)', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await base(page, { conf: ORD });
    await page.evaluate(() => { const c = Object.values(D().clienti)[0]; Object.assign(c, { tipo: 'persona', piva: '', cf: 'RSSMRA80A01H501U', nome: 'Persona Esempio' }); changed(); });
    await nuovaCopia(page);
    const rit = page.locator('#faTot .fasw', { hasText: 'Ritenuta' });
    await expect(page.locator('#faTot [data-fareg=ritenuta]')).not.toBeChecked();
    await expect(rit).toContainText('Spenta: con le persone private non c’è.');
    await expect(rit).not.toContainText('Solo per questa fattura.');
    await page.locator('#faTot [data-fareg=ritenuta]').click();
    await expect(rit).toContainText('Solo per questa fattura.');
    await expect(page.locator('#faEsteroOrd')).toHaveCount(0);
    expect(errori).toEqual([]);
  });
  test('a 320 px l’importo della ritenuta resta su una riga; con la cassa niente riga «Rivalsa INPS 4%»', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI, viewport: { width: 320, height: 800 } });
    await base(page, { conf: Object.assign({}, ORD, { prev: 'cassa' }) });
    await page.setViewportSize({ width: 320, height: 800 });
    await nuovaCopia(page);
    const b = page.locator('#faTot .fasw', { hasText: 'Ritenuta' }).locator('.tx > span > b');
    const h = await b.evaluate(e => { const r = e.getClientRects(); return [r.length, getComputedStyle(e).whiteSpace]; });
    expect(h).toEqual([1, 'nowrap']);
    await expect(page.locator('#faTot')).not.toContainText('Rivalsa');
    expect(errori).toEqual([]);
  });
});

// file FatturaPA inventati: RF01 con IVA 22%, rivalsa e ritenuta (come nel prototipo); RF19 senza IVA
const RF01 = { cassa: [{ importo: '40.00' }], riepilogo: [{ al: '22.00', natura: null, imp: '1040.00', iva: '228.80' }], totale: '1268.80', ritenute: [{ tipo: 'RT01', importo: '208.00' }] };
async function allega(page, buf) {
  await page.evaluate(() => { if (tab !== 'fat') { tab = 'fat'; render(); } });
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('#faAllegaBtn')]);
  await fc.setFiles({ name: 'fattura.xml', mimeType: 'text/xml', buffer: Buffer.from(buf) });
}
test.describe('O2 · fattura elettronica dell’ordinario (RF01) e del forfettario con il profilo ordinario', () => {
  test('lettura: IVA, aliquota, scissione e avviso del regime secondo il profilo', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { telefono: false, ora: OGGI });
    const leggi = (s, o) => page.evaluate(([b, p, o]) => FattXml.leggiFile(new Uint8Array(b), Object.assign({ piva: p, oggi: '2026-11-19' }, o), 'f.xml').letti.fatture[0].dati, [[...Buffer.from(s)], PIVA_U, o]);
    const a = await leggi(xml(RF01, { regime: 'RF01' }), { regime: 'ord' });
    expect([a.iva, a.aliqIva, a.split, a.totale, a.ritenuta, a.ricevuto, a.regimeAvviso]).toEqual([228.8, 22, false, 1268.8, 208, 1060.8, false]);
    const sp = await leggi(xml(Object.assign({}, RF01, { riepilogo: [{ al: '22.00', natura: null, imp: '1040.00', iva: '228.80', esig: 'S' }] }), { regime: 'RF01' }), { regime: 'ord' });
    expect([sp.split, sp.ricevuto]).toEqual([true, 832]);
    expect((await leggi(xml({}, { regime: 'RF19' }), { regime: 'ord' })).regimeAvviso).toBe(true);
    expect((await leggi(xml({}, { regime: 'RF01' }), { regime: 'forf' })).regimeAvviso).toBe(true); // forfettario: come prima
    expect((await leggi(xml({}, { regime: 'RF19' }), {})).regimeAvviso).toBe(false);
    expect(await page.evaluate(() => { const L = [{ tipo: 'RT01', importo: 208 }, { tipo: 'RT04', importo: 40 }]; const n = () => (FattAllega.avvisiTrattenute(L).match(/fzrit/g) || []).length;
      const a = n(); D().piva = { conf: { attiva: true, regime: 'ord' } }; const b = n(); return [a, b]; })).toEqual([2, 1]);
  });
  test('finestra: RF01 con IVA 22%, ritenuta e «Quello che è arrivato in banca.»; RF19 con l’avviso arancione e si salva', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await base(page, { conf: ORD });
    await allega(page, xml(RF01, { regime: 'RF01' }));
    const card = page.locator('#fzTotCard');
    await expect(card.locator('.kv', { hasText: 'IVA 22%' })).toHaveText(/IVA 22%\s*228,80 €/);
    await expect(card.locator('.kv', { hasText: 'Ritenuta' })).toHaveText(/Ritenuta d’acconto\s*− 208,00 €/);
    await expect(page.locator('#fzRic')).toHaveValue('1.060,80');
    await expect(page.locator('#fzRicNota')).toHaveText('Quello che è arrivato in banca.');
    await expect(page.locator('#fzRegW')).toHaveCount(0);
    await expect(page.locator('.fzrit')).toHaveCount(0); // nell'ordinario niente avviso «Con il regime forfettario di solito non si applica»
    await page.click('[data-fzsalva]');
    await expect.poll(() => page.evaluate(() => { const f = Object.values(D().fatture || {})[0]; return f ? [f.totali.iva, f.totali.ricevuto, Fatture.fattura(f.id).totali.iva] : null; })).toEqual([228.8, 1060.8, 228.8]);
    expect(errori).toEqual([]);
  });
  test('finestra: RF19 con il profilo ordinario: «IVA non applicata», avviso arancione, si salva', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await base(page, { conf: ORD });
    const card = page.locator('#fzTotCard');
    await allega(page, xml({ numero: '15', cassa: [{ importo: '40.00' }], riepilogo: [{ imp: '1040.00', iva: '0.00' }], totale: '1040.00' }, { regime: 'RF19' }));
    await expect(card.locator('.kv', { hasText: 'non applicata' })).toHaveText(/^IVA\s*non applicata$/);
    await expect(page.locator('#fzRegW')).toHaveText('⚠ Questa fattura è del regime forfettario (RF19), ma in Impostazioni la tua partita IVA è nell’ordinario. Se hai cambiato regime quest’anno va bene così. Se no, controlla le Impostazioni o chiedi al commercialista.');
    await page.click('[data-fzsalva]');
    await expect.poll(() => page.evaluate(() => Object.keys(D().fatture || {}).length)).toBe(1);
    expect(errori).toEqual([]);
  });
});

test.describe('O2 · documento della fattura dell’ordinario (diciture di 04)', () => {
  test('copia di cortesia: imponibile, IVA, totale fattura, ritenuta, netto a pagare e diciture; esente col bollo; forfettario come prima', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await base(page, { conf: ORD });
    const doc = (o) => page.evaluate(o => { const righe = [{ desc: 'Consulenza', q: 1, prezzo: 1000 }];
      const reg = Object.assign({ rivalsa: true, bollo: true, prev: 'gs' }, o); const t = FattCalc.totali(righe, reg, 'gs', false);
      const f = { id: 'x', anno: 2026, numero: 15, data: '2026-11-19', tipoDoc: 'copia-cortesia', stato: 'emessa', cliente: { tipo: 'azienda', nome: 'Cliente Esempio Srl' }, righe, regole: reg, totali: t };
      const d = document.createElement('div'); d.innerHTML = FattNuova.docHtml(f, { nome: 'Laura Esempio', piva: '01234567897' });
      return [[...d.querySelectorAll('.tot > div')].map(x => [...x.children].map(c => c.textContent.trim()).join(' ')), [...d.querySelectorAll('.dic p')].map(x => x.textContent)]; }, o);
    const [t1, d1] = await doc({ regime: 'ord', iva: { aliq: 22, split: true }, ritenuta: true });
    expect(t1).toEqual(['Compenso 1.000,00 €', 'Rivalsa INPS 4% 40,00 €', 'Imponibile 1.040,00 €', 'IVA 22% 228,80 €', 'Totale fattura 1.268,80 €', 'Ritenuta d’acconto 20% − 208,00 €', 'IVA che versa il cliente − 228,80 €', 'Netto a pagare 832,00 €']);
    expect(d1).toEqual(['Scissione dei pagamenti, art. 17-ter DPR 633/1972', 'Ritenuta d’acconto 20% ai sensi dell’art. 25 DPR 600/1973', 'Rivalsa INPS 4% ai sensi dell’art. 1, comma 212, L. 662/1996']);
    const [t2, d2] = await doc({ regime: 'ord', rivalsa: false, iva: { esente: 'n18' }, ritenuta: false });
    expect(t2).toEqual(['Compenso 1.000,00 €', 'Imponibile 1.000,00 €', 'Imposta di bollo 2,00 €', 'Totale fattura 1.002,00 €']);
    expect(d2).toEqual(['Operazione esente IVA ai sensi dell’art. 10, comma 1, n. 18, DPR 633/1972', 'Imposta di bollo assolta in modo virtuale (art. 6, D.M. 17/06/2014).']);
    const [, d3] = await doc({ regime: 'ord', rivalsa: false, iva: { aliq: 22, reverse: true }, ritenuta: false });
    expect(d3).toEqual(['Inversione contabile, art. 17, comma 6, DPR 633/1972']);
    const [t4, d4] = await doc({});
    expect(t4).toEqual(['Compenso 1.000,00 €', 'Rivalsa INPS 4% 40,00 €', 'Imposta di bollo 2,00 €', 'Totale 1.042,00 €']);
    expect(d4[0]).toMatch(/Regime forfettario/);
    // il PDF si crea senza errori (pdf-lib), con le diciture dell'ordinario
    const ok = await page.evaluate(async () => { const righe = [{ desc: 'Consulenza', q: 1, prezzo: 1000 }], reg = { rivalsa: true, bollo: true, prev: 'gs', regime: 'ord', iva: { aliq: 22 }, ritenuta: true };
      const f = { id: 'x', anno: 2026, numero: 15, data: '2026-11-19', tipoDoc: 'copia-cortesia', stato: 'emessa', cliente: { tipo: 'azienda', nome: 'Cliente Esempio Srl' }, righe, regole: reg, totali: FattCalc.totali(righe, reg, 'gs', false), emittente: { nome: 'Laura Esempio', piva: '01234567897' } };
      const b = await FattPdf.crea(f, new Date('2026-11-19T10:00:00')); return b.length > 1000; });
    expect(ok).toBe(true);
    expect(errori).toEqual([]);
  });
});
