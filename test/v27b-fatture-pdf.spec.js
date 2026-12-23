// v27 · P2b Partita IVA: PDF delle fatture, cartella su Drive, coda, copia di sicurezza con i PDF, informativa (compito 01-sviluppo-v26-p2, parte P2b).
// 02 t93 §6.1 (scheda «File»), §7 (PDF A4 F1/F2); 03 t93 D (F14-F19), E (F20-F23), G (informativa), prove H. Dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const fs = require('fs'), path = require('path');
const { nuovoDispositivo, DriveFinto, accedi, accediEsistente, aspettaSync, sincronizza } = require('./helpers/app');
const { OGGI, PIVA_U, PIVA_C, IBAN, base, conFattura } = require('./helpers/fatture');
const SITO = path.resolve(process.env.SOLDIRINI_SITO || path.join(__dirname, '..', 'soldirini'));

// copia di cortesia 14/2026 dal progetto (novembre) salvata come fa l'utente; restituisce l'id quando il PDF è pronto
async function salvaCopia(page, { numero = '14', mesi = ['2026-11'] } = {}) {
  await page.evaluate(() => FattNuova.nuova({ pid: 'pa' }));
  await page.check('input[name=faTipo][value=copia]'); await page.fill('#faNum', numero);
  for (const m of mesi) await page.click(`[data-famese="${m}"]`);
  await page.click('[data-favedi]'); await page.click('[data-fasalva]');
  return pdfPronto(page, { numero: +numero });
}
async function pdfPronto(page, chi) { // chi = {numero} oppure {tipoDoc}
  const h = await page.waitForFunction(chi => { const f = Object.values(D().fatture || {}).find(x => x.stato !== 'bozza' && Object.keys(chi).every(k => x[k] === chi[k])); return f && (f.daCaricare || (f.pdf && f.pdf.id)) ? f.id : null; }, chi);
  return h.jsonValue();
}
// PDF letto come lo leggerebbe un altro programma: metadati con pdf-lib, testo con pdf.js
const leggiPdf = (page, id) => page.evaluate(async id => {
  const x = await soldiriniFile.fget('fatt|' + id); const buf = new Uint8Array(await x.blob.arrayBuffer());
  const L = await pdfLib(); const d = await L.PDFDocument.load(buf, { updateMetadata: false });
  const J = await pdfJs(); const doc = await J.getDocument({ data: buf.slice(), isEvalSupported: false }).promise; const testo = [];
  for (let n = 1; n <= doc.numPages; n++) { const tc = await (await doc.getPage(n)).getTextContent(); testo.push(tc.items.map(i => i.str).join(' ').replace(/\s+/g, ' ')); }
  return { inizio: String.fromCharCode(...buf.slice(0, 5)), nome: x.nome, tipo: x.tipo, titolo: d.getTitle(), autore: d.getAuthor() ?? null, oggetto: d.getSubject() ?? null, parole: d.getKeywords() ?? null,
    creatore: d.getCreator(), produttore: d.getProducer(), catalogo: d.catalog.keys().map(k => k.asString()).sort(), pagine: doc.numPages, testo, byte: buf.length };
}, id);

test.describe('v27 · PDF A4 (02 §7, 03 F14, F16)', () => {
  test('F1 copia di cortesia: testo vero con T3, emittente, Spett.le, righe, totali, T5, T4, IBAN, «Pagina 1 di 1»; metadati puliti; scheda «File» sul telefono', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await base(page);
    const id = await salvaCopia(page, { mesi: ['2026-10', '2026-11'] });
    const p = await leggiPdf(page, id);
    expect([p.inizio, p.nome, p.tipo, p.pagine]).toEqual(['%PDF-', 'Fattura 14-2026.pdf', 'application/pdf', 1]);
    // 03 F16: titolo = nome senza estensione, Soldirini come creatore e produttore, niente cliente, IBAN o descrizioni; niente JavaScript, moduli, allegati
    expect([p.titolo, p.autore, p.oggetto, p.parole, p.creatore, p.produttore]).toEqual(['Fattura 14-2026', null, null, null, 'Soldirini', 'Soldirini']);
    expect(p.catalogo).toEqual(['/Lang', '/Pages', '/Type']);
    const t = p.testo[0];
    for (const s of ['Copia di cortesia. L’originale è la fattura elettronica trasmessa al Sistema di Interscambio (SdI).', 'Fattura n. 14/2026', 'DATA 19/11/2026',
      'Laura Esempio · Via Verdi 3, Torino', `C.F. BNCLRA85M41L219X · P.IVA ${PIVA_U}`, `SPETT.LE Cliente Esempio Srl · Via Roma 1, 20100 Milano (MI) · P.IVA ${PIVA_C}`,
      'Descrizione Q.tà Prezzo Importo', 'Alfa Design – ottobre 2026 1 960,00 960,00', 'Alfa Design – novembre 2026 1 1.000,00 1.000,00',
      'Compenso 1.960,00 €', 'Rivalsa INPS 4% 78,40 €', 'Imposta di bollo 2,00 €', 'Totale 2.040,40 €',
      'Operazione effettuata ai sensi dell’art. 1, commi da 54 a 89, della Legge n. 190/2014 – Regime forfettario. Operazione senza applicazione dell’IVA.',
      'Compenso non soggetto a ritenuta d’acconto ai sensi dell’art. 1, c. 67, L. 190/2014.', 'Imposta di bollo assolta in modo virtuale (art. 6, D.M. 17/06/2014).',
      'Pagamento: bonifico su IT60 X054 2811 1010 0000 0123 456', 'Pagina 1 di 1']) expect(t).toContain(s);
    expect(t).not.toContain('Soldirini'); // D-012: nessun nome dell'app sul documento
    // 02 t94 C5: con Helvetica «€», «’» e «–» escono giusti, nessun carattere sostituito con «?»
    expect([(t.match(/€/g) || []).length, (t.match(/’/g) || []).length, (t.match(/–/g) || []).length, t.includes('?')]).toEqual([4, 5, 3, false]);
    // dati dell'emittente salvati con la fattura: cambiare il profilo dopo non cambia il documento (fattura salvata)
    expect(await page.evaluate(id => D().fatture[id].emittente, id)).toEqual({ nome: 'Laura Esempio', via: 'Via Verdi 3', comune: 'Torino', cf: 'BNCLRA85M41L219X', piva: PIVA_U, iban: IBAN });
    // scheda «File» (02 §6.1) senza Google: sul telefono e nella copia
    const card = page.locator('#faBody .fafile');
    await expect(card.locator('h3')).toHaveText('File'); await expect(card.locator('.fafn')).toHaveText('Fattura 14-2026.pdfSul telefono · nella copia di sicurezza');
    await expect(card.locator('button')).toHaveText(['Invia al cliente', 'Apri il PDF', 'Allega l’XML']); // v28: §5.2 di 02 t95
    expect(errori).toEqual([]);
  });

  test('F2 pro-forma: riquadro T6, «Pro-forma PF 1/2026», «Pagamento entro il», bollo «(sarà sulla fattura)», «Totale richiesto», niente T4; nome «Pro-forma PF 1-2026.pdf»', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await base(page);
    await page.evaluate(() => FattNuova.nuova({ pid: 'pa' })); await page.check('input[name=faTipo][value=pf]'); await page.fill('#faEntro', '2026-12-15');
    await page.click('[data-famese="2026-11"]'); await page.click('[data-favedi]'); await page.click('[data-fasalva]');
    const id = await pdfPronto(page, { tipoDoc: 'pro-forma' });
    const p = await leggiPdf(page, id), t = p.testo[0];
    expect([p.nome, p.titolo]).toEqual(['Pro-forma PF 1-2026.pdf', 'Pro-forma PF 1-2026']);
    for (const s of ['PRO-FORMA – Documento non valido ai fini fiscali. La fattura sarà emessa al pagamento.', 'Pro-forma PF 1/2026', 'DATA 19/11/2026', 'PAGAMENTO ENTRO IL 15/12/2026',
      'Imposta di bollo (sarà sulla fattura) 2,00 €', 'Totale richiesto 1.042,00 €', 'Regime forfettario', 'Pagamento: bonifico su']) expect(t).toContain(s);
    expect(t).not.toContain('assolta in modo virtuale');
    expect([t.includes('PRO-FORMA – Documento'), t.includes('?')]).toEqual([true, false]); // 02 t94 C5: «–» di T6
    await expect(page.locator('#faBody .fafn b')).toHaveText('Pro-forma PF 1-2026.pdf');
    expect(errori).toEqual([]);
  });

  test('F4 bollo pagato dal professionista: niente riga del bollo né T4; F2 sotto soglia: niente bollo; molte righe vanno su due pagine con «Pagina 1 di 2»', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await base(page, { conf: { bollo: false } });
    const a = await salvaCopia(page);
    let t = (await leggiPdf(page, a)).testo[0];
    expect(t).toContain('Totale 1.040,00 €'); expect(t).not.toContain('Imposta di bollo');
    await page.evaluate(() => FattNuova.chiudi());
    // 40 righe
    await page.evaluate(() => FattNuova.nuova()); await page.click('#faCli'); await page.click('[data-facl="c1"]'); await page.check('input[name=faTipo][value=copia]'); await page.fill('#faNum', '15');
    for (let i = 0; i < 40; i++) { await page.click('[data-fariga]'); await page.fill(`#faD${i}`, `Voce di prova numero ${i + 1}`); await page.fill(`#faP${i}`, '1'); }
    await page.click('[data-favedi]'); await page.click('[data-fasalva]');
    const b = await pdfPronto(page, { numero: 15 }); const p = await leggiPdf(page, b);
    expect(p.pagine).toBe(2); expect(p.testo[0]).toContain('Pagina 1 di 2'); expect(p.testo[1]).toContain('Pagina 2 di 2');
    expect(p.testo[1]).toContain('Descrizione Q.tà Prezzo Importo'); expect(p.testo[1]).toContain('Voce di prova numero 40'); expect(p.testo[1]).toContain('Totale 41,60 €');
    expect(errori).toEqual([]);
  });

  test('03 F14, F16, F2: nomi senza cliente anche con numeri strani; caratteri che il font non ha sostituiti; testo malevolo scritto come testo', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await base(page);
    expect(await page.evaluate(() => [FattPdf.nomeFile({ tipoDoc: 'copia-cortesia', numero: '../3', anno: '2026/..' }), FattPdf.nomeFile({ tipoDoc: 'pro-forma', numero: '4\u0000\\x', anno: 2026 })]))
      .toEqual(['Fattura 3-2026.pdf', 'Pro-forma PF 4x-2026.pdf']);
    await page.evaluate(() => { D().clienti.c1.nome = '<img src=x onerror="window.__xss=1">漢字 Esempio 🙂 Srl'; D().clienti.c1.updatedAt = Date.now(); changed(); });
    const id = await salvaCopia(page);
    const p = await leggiPdf(page, id);
    expect(p.testo[0]).toContain('<img src=x onerror="window.__xss=1">?? Esempio ? Srl');
    expect(p.nome).toBe('Fattura 14-2026.pdf'); expect(JSON.stringify([p.titolo, p.oggetto, p.parole])).not.toContain('Esempio');
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();
    expect(errori).toEqual([]);
  });

  test('«Invia al cliente» usa il menu Condividi con il solo PDF (03 F17); senza menu scarica il file; «Apri il PDF» apre il documento', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await page.evaluate(() => { navigator.canShare = o => !!(o && o.files); navigator.share = async o => { window.__condiviso = o.files.map(f => [f.name, f.type, f.size > 1000]).concat([o.title, Object.keys(o).sort().join()]); }; });
    await base(page);
    await salvaCopia(page);
    await page.click('[data-fd="invia"]');
    await page.waitForFunction(() => window.__condiviso);
    expect(await page.evaluate(() => window.__condiviso)).toEqual([['Fattura 14-2026.pdf', 'application/pdf', true], 'Fattura 14-2026.pdf', 'files,title']);
    await page.evaluate(() => { delete navigator.canShare; navigator.canShare = undefined; });
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-fd="invia"]')]);
    expect(dl.suggestedFilename()).toBe('Fattura 14-2026.pdf');
    await page.evaluate(() => { HTMLAnchorElement.prototype.click = function () { window.__aperto = [this.href.slice(0, 5), this.target, this.rel, this.hasAttribute('download')]; }; });
    await page.click('[data-fd="apripdf"]'); await page.waitForFunction(() => window.__aperto);
    expect(await page.evaluate(() => window.__aperto)).toEqual(['blob:', '_blank', 'noopener', false]);
    expect(errori).toEqual([]);
  });
});

test.describe('v27 · Drive: Soldirini / Partita IVA / <anno> e coda (02 §6.1, 03 F15, F19)', () => {
  test('con Google: PDF nella cartella dell’anno con appProperties solo id e tipo; scheda con il percorso; l’altro telefono non manda un doppione e apre lo stesso documento', async ({ browser }) => {
    const drive = new DriveFinto();
    const A = await nuovoDispositivo(browser, { drive, ora: OGGI }); await accedi(A.page); await base(A.page); await aspettaSync(A.page);
    const id = await salvaCopia(A.page);
    await A.page.waitForFunction(id => D().fatture[id].pdf && D().fatture[id].pdf.id && !D().fatture[id].daCaricare, id);
    const F = Object.values(drive.file), pdf = F.filter(f => f.name === 'Fattura 14-2026.pdf');
    expect(pdf.length).toBe(1);
    const anno = drive.file[pdf[0].parents[0]], pi = drive.file[anno.parents[0]];
    expect([anno.name, anno.appProperties, pi.name, pi.appProperties, pi.parents[0]]).toEqual(['2026', { soldirini: 'piva-anno' }, 'Partita IVA', { soldirini: 'piva' }, await A.page.evaluate(() => D().root.id)]);
    expect(pdf[0].appProperties).toEqual({ soldirini: 'fattura', fid: id });
    expect(pdf[0].corpo.slice(0, 5).toString('latin1')).toBe('%PDF-');
    await expect(A.page.locator('#faBody .fafn')).toHaveText('Fattura 14-2026.pdfDrive › Soldirini › Partita IVA › 2026');
    // seconda fattura: stessa cartella, nessuna cartella nuova
    await A.page.evaluate(() => FattNuova.chiudi()); await salvaCopia(A.page, { numero: '15', mesi: ['2026-10'] });
    await A.page.waitForFunction(() => Object.values(D().fatture).every(f => f.pdf && f.pdf.id));
    expect(Object.values(drive.file).filter(f => f.name === 'Partita IVA' || f.name === '2026').length).toBe(2);
    await sincronizza(A.page);
    // altro telefono
    const B = await nuovoDispositivo(browser, { drive, ora: OGGI }); await accediEsistente(B.page); await sincronizza(B.page);
    expect(await B.page.evaluate(() => Object.keys(D().fatture).length)).toBe(2);
    expect(Object.values(drive.file).filter(f => /^Fattura 1[45]-2026\.pdf$/.test(f.name)).length).toBe(2);
    await B.page.evaluate(id => FattNuova.apri(id), id);
    await expect(B.page.locator('#faBody .fafn')).toHaveText('Fattura 14-2026.pdfDrive › Soldirini › Partita IVA › 2026');
    const x = await B.page.evaluate(async id => { const r = await FattPdf.blob(id); const b = new Uint8Array(await r.blob.arrayBuffer()); return [r.nome, String.fromCharCode(...b.slice(0, 5))]; }, id);
    expect(x).toEqual(['Fattura 14-2026.pdf', '%PDF-']);
  });

  test('senza rete: «⏳ in attesa di invio» nella scheda e nella lista; al ritorno della rete la coda lo carica una volta sola; «Esci» avvisa del PDF non ancora su Drive', async ({ browser }) => {
    const drive = new DriveFinto();
    const A = await nuovoDispositivo(browser, { drive, ora: OGGI }); await accedi(A.page); await base(A.page); await aspettaSync(A.page);
    await A.ctx.setOffline(true);
    const id = await salvaCopia(A.page);
    await expect(A.page.locator('#faBody .fafn')).toHaveText('Fattura 14-2026.pdf⏳ in attesa di invio');
    await A.page.evaluate(() => { FattNuova.chiudi(); tab = 'fat'; render(); });
    await expect(A.page.locator('.falista .fariga').first()).toContainText('⏳ in attesa di invio');
    // «Esci» con il PDF in attesa (03 F19)
    await A.page.evaluate(() => { confermaFileInAttesa(); });
    await expect(A.page.locator('#dlgMsg b')).toHaveText('1 PDF di una fattura non è ancora su Google Drive');
    await A.page.click('#dlgBtns [data-i="0"]');
    await A.ctx.setOffline(false);
    await sincronizza(A.page); await sincronizza(A.page);
    expect(await A.page.evaluate(id => [!!D().fatture[id].pdf.id, D().fatture[id].daCaricare], id)).toEqual([true, false]);
    expect(Object.values(drive.file).filter(f => f.name === 'Fattura 14-2026.pdf').length).toBe(1);
    await A.page.evaluate(() => render()); await expect(A.page.locator('.falista')).not.toContainText('in attesa di invio');
    await sincronizza(A.page); expect(Object.values(drive.file).filter(f => f.name === 'Fattura 14-2026.pdf').length).toBe(1);
  });

  test('correzione di una scartata: lo stesso file su Drive si aggiorna con i dati nuovi, nessun file in più', async ({ browser }) => {
    const drive = new DriveFinto();
    const A = await nuovoDispositivo(browser, { drive, ora: OGGI }); await accedi(A.page); await base(A.page); await aspettaSync(A.page);
    const id = await salvaCopia(A.page);
    await A.page.waitForFunction(id => D().fatture[id].pdf && D().fatture[id].pdf.id, id);
    const fid = await A.page.evaluate(id => D().fatture[id].pdf.id, id);
    await A.page.evaluate(id => { Fatture.cambiaStato(id, 'scartata'); FattNuova.nuova({ id }); }, id);
    await A.page.fill('#faP0', '900'); await A.page.click('[data-favedi]'); await A.page.click('[data-fasalva]');
    await A.page.waitForFunction(([id, fid]) => D().fatture[id].pdf && D().fatture[id].pdf.id === fid && !D().fatture[id].daCaricare && D().fatture[id].totali.totale === 938, [id, fid]);
    await expect.poll(() => drive.file[fid].corpo.toString('latin1').length).toBeGreaterThan(1000);
    expect(Object.values(drive.file).filter(f => f.name === 'Fattura 14-2026.pdf').length).toBe(1);
    expect((await leggiPdf(A.page, id)).testo[0]).toContain('Totale 938,00 €');
  });
});

test.describe('v27 · copia di sicurezza con i PDF (03 F20-F23)', () => {
  test('avviso T22 con le dimensioni prima di salvare; senza password una riga in più; ripresa su un telefono vuoto: stesse fatture e stessi PDF', async ({ browser }) => {
    const A = await nuovoDispositivo(browser, { ora: OGGI }); await base(A.page);
    const id = await salvaCopia(A.page); await A.page.evaluate(() => FattNuova.chiudi());
    await A.page.evaluate(() => { tab = 'pro'; render(); (e => { for (let d = e && e.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; })($('cpBox')); document.querySelector('#cpBox [data-cp=salva]').click(); });
    await expect(A.page.locator('#cpBody .cpfatt')).toHaveText('Le fatture sono dentro la copia. Contiene i dati dei tuoi clienti: proteggila con la password.');
    await expect(A.page.locator('#cpDim .kv span')).toHaveText(['Dati dell’app', 'File delle fatture (1)', 'Copia']);
    await A.page.click('.cpopt[data-pw="0"]'); await A.page.click('[data-cp=continua]');
    await expect(A.page.locator('#cpBody .cpfatt')).toContainText('Senza password chi apre il file vede anche i dati dei tuoi clienti.');
    const [dl] = await Promise.all([A.page.waitForEvent('download'), A.page.click('[data-cp=salvano]')]);
    const copia = fs.readFileSync(await dl.path());
    const prima = await A.page.evaluate(async id => [...new Uint8Array(await (await soldiriniFile.fget('fatt|' + id)).blob.arrayBuffer())].length, id);
    const B = await nuovoDispositivo(browser, { ora: OGGI });
    await B.page.evaluate(() => { tab = 'pro'; render(); (e => { for (let d = e && e.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; })($('cpBox')); document.querySelector('#cpBox [data-cp=riprendi]').click(); });
    await B.page.setInputFiles('#cpFile', { name: 'copia-esempio.soldirini', mimeType: 'application/octet-stream', buffer: copia });
    await B.page.click('[data-cp=usa]');
    await expect(B.page.locator('#toast')).toContainText('✓ Copia ripresa'); // i file si rimettono dopo i dati
    const r = await B.page.evaluate(async id => { const x = await soldiriniFile.fget('fatt|' + id); return [x.nome, x.tipo, (await x.blob.arrayBuffer()).byteLength]; }, id);
    expect(r).toEqual(['Fattura 14-2026.pdf', 'application/pdf', prima]);
  });

  test('ripresa di una copia cambiata da altri: un «PDF» che è un HTML e uno oltre 5 MB si saltano, il nome si rifà, la ripresa continua e lo dice (03 F22)', async ({ browser }) => {
    const A = await nuovoDispositivo(browser, { ora: OGGI }); await base(A.page);
    for (const n of [11, 12, 13]) await conFattura(A.page, { id: 'x' + n, numero: n, mesi: [], pid: '' });
    // file finti messi a mano nella memoria del telefono: un HTML, uno grande, uno vero con un nome sbagliato
    await A.page.evaluate(async () => {
      const vero = await FattPdf.crea(Fatture.fattura('x13'));
      await soldiriniFile.fset('fatt|x11', { nome: 'Fattura 11-2026.pdf', tipo: 'application/pdf', blob: new Blob(['<html><script>alert(1)</script></html>'], { type: 'application/pdf' }) });
      const g = new Uint8Array(5 * 1024 * 1024 + 10); g.set([0x25, 0x50, 0x44, 0x46, 0x2d]);
      await soldiriniFile.fset('fatt|x12', { nome: 'Fattura 12-2026.pdf', tipo: 'application/pdf', blob: new Blob([g], { type: 'application/pdf' }) });
      await soldiriniFile.fset('fatt|x13', { nome: '../Cliente Esempio Srl.pdf', tipo: 'application/pdf', blob: new Blob([vero], { type: 'application/pdf' }) });
    });
    const copia = Buffer.from(await A.page.evaluate(async () => [...await Copia.crea(null)]));
    const B = await nuovoDispositivo(browser, { ora: OGGI });
    await B.page.evaluate(() => { tab = 'pro'; render(); (e => { for (let d = e && e.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; })($('cpBox')); document.querySelector('#cpBox [data-cp=riprendi]').click(); });
    await B.page.setInputFiles('#cpFile', { name: 'copia-esempio.soldirini', mimeType: 'application/octet-stream', buffer: copia });
    await B.page.click('[data-cp=usa]');
    await expect(B.page.locator('#toast')).toContainText('2 file delle fatture non si leggevano, quindi Soldirini non li ha ripresi. Li rifai con «Apri il PDF» in ogni fattura.');
    expect(await B.page.evaluate(async () => [Fatture.vive().length, !!(await soldiriniFile.fget('fatt|x11')), !!(await soldiriniFile.fget('fatt|x12')), (await soldiriniFile.fget('fatt|x13')).nome])).toEqual([3, false, false, 'Fattura 13-2026.pdf']);
  });
});

test.describe('v27 · ritocchi di 03 t94 (d1, d3) e testi di 02 t94', () => {
  test('d3: togliere una fattura o un pro-forma già su Drive dice che il PDF resta nella cartella; senza Drive la frase non c’è', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI }); await base(page);
    await conFattura(page, { id: 'fd', numero: 15, pdf: { id: 'fileDrive1', link: '' } });
    await conFattura(page, { id: 'fp', numero: 1, serie: 'PF', tipoDoc: 'pro-forma', pdf: { id: 'fileDrive2', link: '' } });
    await conFattura(page, { id: 'fn', numero: 16 });
    const drive = ' Il PDF resta nella cartella Partita IVA del tuo Drive: lo togli tu, se vuoi.';
    await page.evaluate(() => FattNuova.dettaglio('fd')); await page.click('[data-fd="corr"]'); await page.click('#dlgMsg [data-o="2"]'); // v30: scelte in righe (02 t98 §1)
    await expect(page.locator('#dlgMsg')).toHaveText('Tolgo la 15/2026 da Soldirini? La fattura elettronica nel tuo programma non cambia.' + drive);
    await page.click('#dlgBtns [data-i="1"]'); await expect(page.locator('#toast')).toHaveText('Fattura tolta da Soldirini: la recuperi dal cestino per 30 giorni.');
    await page.evaluate(() => FattNuova.dettaglio('fp')); await page.click('[data-fd="elpf"]');
    await expect(page.locator('#dlgMsg')).toHaveText('Elimino il pro-forma PF 1/2026? Il numero PF 1 non si riusa.' + drive);
    await page.click('#dlgBtns [data-i="1"]'); await expect(page.locator('#toast')).toHaveText('Pro-forma nel cestino: lo recuperi per 30 giorni.');
    await page.evaluate(() => FattNuova.dettaglio('fn')); await page.click('[data-fd="corr"]'); await page.click('#dlgMsg [data-o="2"]');
    await expect(page.locator('#dlgMsg')).toHaveText('Tolgo la 16/2026 da Soldirini? La fattura elettronica nel tuo programma non cambia.');
    expect(errori).toEqual([]);
  });

  test('d1: il PDF di una fattura uscita dal cestino (oltre 30 giorni) si toglie dal telefono, quello di una fattura ancora nel cestino resta', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI }); await base(page);
    const giorno = 864e5;
    for (const [id, n, fa] of [['vecchia', 11, 31], ['recente', 12, 5], ['viva', 13, 0]]) {
      await conFattura(page, { id, numero: n });
      await page.evaluate(async ([id, fa, giorno]) => {
        await soldiriniFile.fset('fatt|' + id, { nome: 'x.pdf', tipo: 'application/pdf', blob: new Blob([await FattPdf.crea(Fatture.fattura(id))], { type: 'application/pdf' }) });
        if (fa) Object.assign(D().fatture[id], { deleted: true, deletedAt: Date.now() - fa * giorno });
      }, [id, fa, giorno]);
    }
    expect(await page.evaluate(() => FattPdf.pulisciCestino())).toBe(1);
    expect(await page.evaluate(async () => Promise.all(['vecchia', 'recente', 'viva'].map(async id => !!(await soldiriniFile.fget('fatt|' + id))))))
      .toEqual([false, true, true]);
    expect(await page.evaluate(() => FattPdf.pulisciCestino())).toBe(0); // una seconda volta non trova niente
    expect(errori).toEqual([]);
  });
});

test.describe('v27 · informativa (03 t93 G)', () => {
  test('parte C ridotta a P2: partita IVA con pro-forma e copie di cortesia, IBAN, SdI, clienti e pazienti, base giuridica, cartella «Partita IVA», niente XML né Sistema Tessera Sanitaria', async () => {
    const t = fs.readFileSync(path.join(SITO, 'privacy.html'), 'utf8');
    expect(t).toContain('<i>Aggiornata il 23 dicembre 2026 (versione 67.2)</i>');
    for (const s of ['i documenti che crei: <b>pro-forma, copie di cortesia, fatture su carta</b> (solo per i sanitari) <b>e note di credito</b>', // v30 (03 t98 §F) 'L’<b>IBAN</b> è facoltativo', 'Soldirini <b>non invia niente al Sistema di Interscambio</b> (SdI)',
      '<h2>Dati dei tuoi clienti e pazienti</h2>', 'per quei dati sei tu il titolare del trattamento', 'è un <b>dato sulla salute</b>',
      'la base giuridica è quella della tua attività', '<b>“Soldirini / Partita IVA”</b>', '<b>mai il nome del cliente o del paziente</b>', 'la cartella <b>“Partita IVA”</b> con fatture e pro-forma',
      'Soldirini non è un sistema di conservazione a norma']) expect(t).toContain(s);
    for (const s of [/* v30: Sistema Tessera Sanitaria, note di credito e fatture su carta sono nell'informativa (03 t98 §F) */ 'non il numero di partita IVA']) expect(t).not.toContain(s);
    expect(t).toContain('Soldirini non invia niente al Sistema Tessera Sanitaria');
  });
});
