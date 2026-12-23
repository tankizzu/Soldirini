// v29 · P4 Partita IVA: «Per il commercialista» (compito 01-sviluppo-piva-p4, t97).
// Casi di 04 t97 (PC1-PC12, con §6 sui pro-forma pagati), prove ostili di 03 t97 (XK1-XK15), testi ed errori di 02 t97 v2.1.
// Con P5 (v30) la parte 1 ha di nuovo la nota N1 che annulla la 18/2026: PC1 e PC2 con i numeri di RE1 e RE2 di 04 t98. Dati tutti inventati (D-089).
// PDF letto come testo con pdftotext, Excel e zip aperti con JSZip e DOMParser nella pagina.
const { test, expect } = require('./helpers/prova');
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const { nuovoDispositivo, DriveFinto, accedi, accediEsistente, aspettaSync } = require('./helpers/app');
const { PIVA_C, base } = require('./helpers/fatture');
const { xml } = require('./helpers/fattxml');
const { OGGI_P4, fatture, fileAll, T3, nota, N1 } = require('./helpers/comm');

// ---------- aiuti ----------
const XML16 = '<?xml version="1.0"?><p:FatturaElettronica versione="FPR12">sedici</p:FatturaElettronica>';
const XML19 = '<?xml version="1.0"?><p:FatturaElettronica versione="FPR12">diciannove</p:FatturaElettronica>';
async function conT3(page, extra = []) { await base(page); await fatture(page, [...T3, ...extra]); await fileAll(page, 'f16', XML16); await fileAll(page, 'f19', XML19); }
const apri = async page => { await page.evaluate(() => Comm.apri('fat')); await expect(page.locator('#comBody h2')).toHaveText('Per il commercialista'); };
const periodo = (page, tipo, ref) => page.evaluate(([t, r]) => { Comm.stato().P = CommCalc.periodo(t, r); Comm.renderPagina(); }, [tipo, ref]);
const righe = (page, sel) => page.evaluate(s => [...document.querySelectorAll(s)].map(e => [e.children[0].textContent, e.children[1].textContent]), sel);
const testi = (page, sel) => page.evaluate(s => [...document.querySelectorAll(s)].map(e => e.textContent), sel);
const res = (page, tipo, ref) => page.evaluate(([t, r]) => { const x = CommCalc.resoconto(Fatture.vive(), CommCalc.periodo(t, r), today());
  return { em: [x.emesse.n, x.emesse.tot], inc: [x.incassate.n, x.incassate.tot], pf: [x.incassate.pfN, x.incassate.pfTot], rit: x.ritenute, ric: x.ricevute, da: [x.daIncassare.n, x.daIncassare.tot, x.al], bolli: [x.bolliN, x.bolliImp] }; }, [tipo, ref]);
async function scarica(page, k) {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click(`[data-cmscarica="${k}"]`)]);
  return { nome: dl.suggestedFilename(), buf: fs.readFileSync(await dl.path()) };
}
const sp = s => s.replace(/[ \t]+/g, ' ');
function pdfTesto(buf) { const f = path.join(os.tmpdir(), `v29-${process.pid}-${Math.random().toString(36).slice(2)}.pdf`); fs.writeFileSync(f, buf); try { return { t: sp(execFileSync('pdftotext', ['-layout', f, '-']).toString()), info: execFileSync('pdfinfo', [f]).toString() }; } finally { fs.unlinkSync(f); } }
// xlsx e zip aperti nella pagina (JSZip dell'app, DOMParser del browser: «parsererror» = file che Excel direbbe danneggiato)
async function leggiXlsx(page, buf) {
  return page.evaluate(async b => {
    const z = await JSZip.loadAsync(new Uint8Array(b)), P = t => new DOMParser().parseFromString(t, 'application/xml'), file = {};
    const out = { rotti: [], f: 0, link: 0, fogli: [], celle: [] };
    for (const n of Object.keys(z.files)) { if (z.files[n].dir) continue; const t = await z.file(n).async('string'); file[n] = t;
      if (/\.(xml|rels)$/.test(n)) { const d = P(t); if (d.getElementsByTagName('parsererror').length) out.rotti.push(n); out.f += d.getElementsByTagName('f').length; out.link += d.getElementsByTagName('hyperlink').length + d.getElementsByTagName('hyperlinks').length; } }
    out.fogli = [...P(file['xl/workbook.xml']).getElementsByTagName('sheet')].map(s => s.getAttribute('name'));
    out.ss = !!file['xl/sharedStrings.xml'];
    for (let i = 1; i <= out.fogli.length; i++) {
      const C = {}; for (const c of P(file[`xl/worksheets/sheet${i}.xml`]).getElementsByTagName('c')) {
        const t = c.getAttribute('t'), v = t === 'inlineStr' ? c.getElementsByTagName('is')[0].textContent : (c.getElementsByTagName('v')[0] || {}).textContent;
        if (v == null) continue; C[c.getAttribute('r')] = t === 'inlineStr' ? v : t ? `${t}:${v}` : +v; }
      out.celle.push(C);
    }
    out.core = file['docProps/core.xml'] || ''; out.app = file['docProps/app.xml'] || ''; out.tutto = Object.values(file).join('\n');
    return out;
  }, [...buf]);
}
const leggiZip = (page, buf) => page.evaluate(async b => {
  const z = await JSZip.loadAsync(new Uint8Array(b)), L = [];
  for (const n of Object.keys(z.files)) { if (z.files[n].dir) continue; const u = await z.file(n).async('uint8array'); L.push({ nome: n, dim: u.length, testo: /\.xml$/.test(n) ? new TextDecoder().decode(u) : '' }); }
  return L;
}, [...buf]);
const colonna = (C, k) => Object.keys(C).filter(r => r.match(/^[A-Z]+/)[0] === k && +r.slice(k.length) > 1).sort((a, b) => +a.slice(k.length) - +b.slice(k.length)).map(r => C[r]);
const nomiZip = L => L.map(x => x.nome).sort();

// ======================= parte 1 · 3° trimestre 2026 (04 §5: PC1-PC9, PC12) =======================
test.describe('v29 · resoconto del 3° trimestre 2026 (04 PC1-PC9, PC12)', () => {
  test.describe.configure({ mode: 'serial' }); // le prove usano lo stesso telefono, una dopo l'altra
  let page, errori;
  test.beforeAll(async ({ browser }) => { ({ page, errori } = await nuovoDispositivo(browser, { ora: OGGI_P4 })); await conT3(page); await nota(page, N1); }); // RE1: la 18 annullata da N1
  test.afterAll(() => expect(errori).toEqual([]));

  test('pulsante in Fatture; PC1, PC2 (= RE1, RE2 con la nota N1), PC6, PC7, PC8 nella pagina: totali, controlli, bolli e file', async () => {
    await page.evaluate(() => { tab = 'fat'; render(); });
    await expect(page.locator('#v-fat .faacts button')).toHaveText(['+ Nuova fattura', '📂 Allega una fattura', 'Clienti', 'Per il commercialista']);
    await page.click('#v-fat [data-comm="apri"]');
    await expect(page.locator('#v-com')).toBeVisible();
    await expect(page.locator('#comBody .cmtit')).toHaveText('3° trimestre 2026luglio – settembre');
    expect(await righe(page, '#comBody .cmdentro .kv')).toEqual([['Emesse', '7 · 5.036,80 €'], ['· di cui annullate con nota', '1 · 1.042,00 €'], ['Note di credito', '1 · − 1.040,00 €'], ['Incassate', '6 · 3.942,80 €'], ['· di cui ritenute', '200,00 €'], ['Ricevute (soldi arrivati)', '3.742,80 €'],
      ['Da incassare al 30/09/2026', '1 · 314,00 €'], ['Bolli', '7 · 14,00 €'], ['Pro-forma aperti (a parte)', '1 · 522,00 €']]);
    expect(await testi(page, '#comBody .cmctl .cmav > p')).toEqual(['⚠ Numeri mancanti nel 2026: 20. Se le hai fatte con un altro programma, allegale.', '⚠ Senza file: 21/2026. Allega il PDF o l’XML: nello zip manca.',
      'Ritenute subite nel periodo: 200,00 €. Chiedi ai clienti la certificazione (di solito la CU): servono al commercialista.']);
    await expect(page.locator('#comBody .cmctl [data-faallega]')).toHaveText('Allega una fattura');
    await expect(page.locator('#comBody .cmctl [data-cmapri]')).toHaveText('Apri la 21/2026');
    await expect(page.locator('#comBody .cmok')).toHaveCount(0);
    expect(await righe(page, '#comBody .cmbolli .kv')).toEqual([['Bolli del 3° trimestre', '7 · 14,00 €']]); // RE2: 14, 15, 16, 18 annullata, 19, 21 e la nota N1
    expect(await testi(page, '#comBody .cmbolli p')).toEqual(['Scadenza del 3° trimestre: 30/11/2026 · codice tributo 2523.', 'Scadenza passata.',
      'È un controllo: l’importo ufficiale lo calcola l’Agenzia nel tuo cassetto fiscale (Fatture e Corrispettivi).', '⚠ La fattura 21/2026 del 28/09/2026 potrebbe contare nel trimestre dopo, se lo SdI l’ha consegnata dopo il 30/09.']);
    await expect(page.locator('#comBody .cmfn')).toHaveText(['Resoconto P.IVA 2026-T3.pdf', 'Elenco P.IVA 2026-T3.xlsx', 'Documenti P.IVA 2026-T3.zip']);
    await expect(page.locator('#cmSub_pdf')).toHaveText('1 pagina · totali, elenco, bolli e controlli');
    await expect(page.locator('#cmSub_zip')).toHaveText('resoconto, elenco e 7 file delle fatture'); // senza peso: i PDF delle copie non sono sul telefono (si rifanno dai dati)
    await expect(page.locator('#comBody .cmk12')).toHaveText('Dentro ci sono i dati dei tuoi clienti (nomi, partite IVA, codici fiscali). Mandali solo al tuo commercialista.');
    await expect(page.locator('[data-cminvia]')).toHaveText('Invia al commercialista');
    // [Apri la 21/2026] apre il dettaglio; ‹ indietro torna a Fatture
    await page.click('#comBody .cmctl [data-cmapri]');
    await expect(page.locator('#faBody')).toContainText('28/09/2026'); await expect(page.locator('#faBody')).toContainText('Nessun file');
    await page.evaluate(() => FattNuova.chiudi());
    await apri(page); await page.click('#comBack');
    await expect(page.locator('#v-fat')).toBeVisible();
  });

  test('PC1-PC8 nel PDF: intestazione, totali, elenco, bolli, controlli e pro-forma; metadati senza nomi (XK10)', async () => {
    await apri(page);
    const { nome, buf } = await scarica(page, 'pdf');
    await expect(page.locator('#toast')).toHaveText('✓ Resoconto scaricato.');
    expect(nome).toBe('Resoconto P.IVA 2026-T3.pdf');
    const { t, info } = pdfTesto(buf);
    for (const s of ['Resoconto fatture · 3° trimestre 2026', 'dal 01/07/2026 al 30/09/2026', 'Laura Esempio · P.IVA 01234567897 · C.F. BNCLRA85M41L219X · Regime forfettario · creato il 06/12/2026',
      '1 · Totali', 'Emesse nel periodo 7 5.036,80', '· di cui annullate con nota di credito 1 1.042,00', 'Note di credito 1 -1.040,00', 'Incassate nel periodo 6 3.942,80', '· di cui ritenute subite 200,00', 'Ricevute (incassate meno ritenute) 3.742,80', 'Da incassare al 30/09/2026 1 314,00',
      '18/2026 01/09/2026 Cliente Esempio Srl 1.000,00 40,00 2,00 1.042,00 annullata copia di cortesia annullata: N1 sì', 'N1 10/09/2026 Cliente Esempio Srl -1.000,00 -40,00 2,00* -1.040,00 nota di credito annulla la 18/2026 sì',
      'Pro-forma aperti (non sono fatture) 1 522,00', '2 · Elenco dei documenti', '11/2026 28/06/2026 Cliente Esempio Srl 250,00 10,00 2,00 262,00 03/07/2026 copia di cortesia emessa nel 2° trim. sì',
      '16/2026 20/07/2026', 'XML allegato', '19/2026 12/09/2026 Cliente Esempio Srl 1.000,00 2,00 1.002,00 200,00 20/09/2026', '21/2026 28/09/2026', 'senza file', 'manca',
      'Totale 4.870,00 154,80 12,00 5.036,80 200,00', 'Il totale comprende solo le fatture emesse nel periodo; le note di credito sono a parte.', '3 · Bolli', 'Bolli del 3° trimestre: 7 · 14,00 €', 'Scadenza del 3° trimestre: 30/11/2026 · codice tributo 2523.',
      'La fattura 21/2026 del 28/09/2026 potrebbe contare nel trimestre dopo', '4 · Controlli', 'Numeri mancanti nel 2026: 20.', 'Fatture senza file:', '21/2026 · nessun file',
      'Ritenute subite nel periodo: 200,00 €. Chiedi ai clienti la certificazione', 'Pro-forma aperti', 'PF 4/2026 15/09/2026 Cliente Esempio Srl 522,00', 'Laura Esempio · Resoconto 2026-T3', 'pagina 1 di 1']) expect(t).toContain(s);
    expect(t).not.toContain('Soldirini'); // D-012
    expect(t).not.toContain('Progettazione grafica'); // descrizioni mai nel resoconto (XK11)
    expect(t).not.toMatch(/PF 3\/2026|pagati senza fattura/); // PF 3 è diventato la 15: non è aperto né pagato senza fattura
    expect(info).toMatch(/Title:\s+Resoconto P\.IVA 2026-T3\n/); expect(info).toMatch(/Creator:\s+Soldirini\n/); expect(info).toMatch(/Producer:\s+Soldirini\n/); expect(info).not.toMatch(/Author|Subject|Keywords/);
    expect(info).toMatch(/Pages:\s+1\n/);
  });

  test('PC4, PC5, PC6 nell’Excel: una riga per documento, numeri come numeri, foglio Totali; XK1 nessuna formula né collegamento', async () => {
    await apri(page);
    const { nome, buf } = await scarica(page, 'xlsx');
    await expect(page.locator('#toast')).toHaveText('✓ Elenco scaricato: si apre con Excel.');
    expect(nome).toBe('Elenco P.IVA 2026-T3.xlsx');
    const x = await leggiXlsx(page, buf);
    expect([x.rotti, x.f, x.link, x.ss, x.fogli]).toEqual([[], 0, 0, false, ['Fatture 2026-T3', 'Totali 2026-T3']]);
    const C = x.celle[0];
    // v30: colonna «Collegata a» (C) dopo il numero; le altre spostate di una (A-R)
    expect([C.A1, C.B1, C.C1, C.L1, C.M1, C.R1]).toEqual(['Tipo', 'Numero', 'Collegata a', 'Totale', 'Ricevuto', 'File']);
    expect(colonna(C, 'B')).toEqual(['11/2026', '14/2026', '15/2026', '16/2026', '17/2026', '18/2026', 'N1', '19/2026', '21/2026', 'PF 4/2026', 'emesse: 7']);
    expect(colonna(C, 'A')).toEqual(['copia di cortesia', 'copia di cortesia', 'copia di cortesia', 'XML allegato', 'copia di cortesia', 'copia di cortesia', 'nota di credito', 'XML allegato', 'senza file', 'Pro-forma (escluso)', 'Totale']);
    expect([C.C7, C.C8]).toEqual(['N1', '18/2026']); // la 18 porta la nota, la nota la 18
    expect(colonna(C, 'L')).toEqual([262, 1042, 522, 1042, 72.8, 1042, -1040, 1002, 314, 522, 5036.8]);
    expect(colonna(C, 'G').slice(5, 7)).toEqual([1000, -1000]); expect(colonna(C, 'I').slice(5, 7)).toEqual([2, 2]); // la nota: compenso negativo, il suo bollo positivo
    expect(colonna(C, 'J')).toEqual([0, 0, 0, 0, 0, 0, 0, 200, 0, 200]); // ritenuta della 19 e totale
    expect(colonna(C, 'M')).toEqual([262, 1042, 522, 1042, 72.8, 802]);
    expect(colonna(C, 'N')).toEqual(['incassata', 'incassata', 'incassata', 'incassata', 'incassata', 'annullata', 'annulla la fattura', 'incassata', 'da incassare', 'pro-forma aperto']);
    expect(colonna(C, 'P')).toEqual(['2026-T2', '2026-T3', '2026-T3', '2026-T3', '2026-T3', '2026-T3', '2026-T3', '2026-T3', '2026-T3', '2026-T3']);
    expect(colonna(C, 'R')).toEqual(['sì', 'sì', 'sì', 'sì', 'sì', 'sì', 'sì', 'sì', 'manca', 'sì']);
    expect(colonna(C, 'F')[0]).toBe(PIVA_C);
    expect(typeof C.D2).toBe('number'); // data come data (numero di serie con formato)
    const T = x.celle[1];
    expect([T.A1, T.A2]).toEqual(['Laura Esempio · P.IVA 01234567897 · C.F. BNCLRA85M41L219X · Regime forfettario', 'Resoconto fatture · 3° trimestre 2026 · dal 01/07/2026 al 30/09/2026']);
    expect(colonna(T, 'A').slice(2)).toEqual(['Emesse nel periodo', '· di cui annullate con nota di credito', 'Note di credito', 'Incassate nel periodo', '· di cui ritenute subite', 'Ricevute (incassate meno ritenute)', 'Da incassare al 30/09/2026', 'Pro-forma aperti (non sono fatture)', 'Bolli del 3° trimestre']);
    expect([T.B5, T.C5, T.B6, T.C6, T.B7, T.C7, T.B8, T.C8, T.C9, T.C10, T.B11, T.C11, T.B13, T.C13, T.E13]).toEqual([7, 5036.8, 1, 1042, 1, -1040, 6, 3942.8, 200, 3742.8, 1, 314, 7, 14, '2523']);
    expect(x.tutto).not.toMatch(/Progettazione grafica|Soldirini ha|<f>/);
    // XK10: nessun nome, email o cliente nelle proprietà
    expect(x.core).not.toMatch(/Laura|Esempio|Cliente|creator|lastModifiedBy|@/);
    expect(x.app).not.toMatch(/Laura|Esempio|Cliente|Openpyxl/);
    // D-012, 03 K16: il nome dell'app non c'è in nessuna parte dell'xlsx mandato al commercialista
    expect(x.tutto).not.toMatch(/soldirini/i);
    expect(x.app).toMatch(/<Application><\/Application>|<Application\/>/);
  });

  test('PC4, PC6, PC8 nello zip: resoconto, elenco e i file delle fatture emesse, nomi rifatti; senza la 21, il PF 4 e la 11', async () => {
    await apri(page);
    const { nome, buf } = await scarica(page, 'zip');
    await expect(page.locator('#toast')).toHaveText('✓ Zip scaricato.');
    expect(nome).toBe('Documenti P.IVA 2026-T3.zip');
    const L = await leggiZip(page, buf), d = 'Documenti P.IVA 2026-T3/';
    expect(nomiZip(L)).toEqual([d + 'Elenco P.IVA 2026-T3.xlsx', d + 'Fattura 14-2026.pdf', d + 'Fattura 15-2026.pdf', d + 'Fattura 16-2026.xml', d + 'Fattura 17-2026.pdf', d + 'Fattura 18-2026.pdf', d + 'Fattura 19-2026.xml', d + 'Nota di credito N1-2026.pdf', d + 'Resoconto P.IVA 2026-T3.pdf']);
    expect([L.find(x => x.nome.endsWith('16-2026.xml')).testo, L.find(x => x.nome.endsWith('19-2026.xml')).testo]).toEqual([XML16, XML19]);
    await expect(page.locator('#comBody .cmfile .faavv')).toHaveCount(0); // nessun file che manca (la 21 non ha file: è nei controlli)
    // il PDF dentro lo zip è lo stesso resoconto
    const pdf = await page.evaluate(async b => { const z = await JSZip.loadAsync(new Uint8Array(b)); return [...await z.file('Documenti P.IVA 2026-T3/Resoconto P.IVA 2026-T3.pdf').async('uint8array')]; }, [...buf]);
    expect(pdfTesto(Buffer.from(pdf)).t).toContain('Emesse nel periodo 7 5.036,80');
  });

  test('PC7: numero doppio con due telefoni uniti; Dal… al… con errori alla perdita del fuoco; frecce e pillole', async () => {
    await fatture(page, [{ id: 'h12b', numero: 12, data: '2026-04-22', comp: 50, riv: 2, bollo: false, inc: '2026-04-25' }]);
    await apri(page);
    await expect(page.locator('#comBody .cmctl .cmav > p').nth(1)).toHaveText('⚠ Numero doppio: 12/2026 (2 fatture). Controlla quale è giusta: un doppione si toglie con «L’ho salvata per sbaglio».');
    await expect(page.locator('#comBody .cmctl [data-cmapri]').first()).toHaveText('Apri le fatture 12/2026');
    await page.evaluate(() => { delete D().fatture.h12b; changed(); });
    // frecce: › fino al trimestre di oggi, poi ferma; «non è ancora finito»
    await page.click('[data-cmpasso="1"]');
    await expect(page.locator('#comBody .cmtit b')).toHaveText('4° trimestre 2026');
    await expect(page.locator('[data-cmpasso="1"]')).toBeDisabled();
    await expect(page.locator('#comBody .cmper p')).toHaveText('Il trimestre non è ancora finito: ci sono le fatture fino a oggi.');
    await page.click('[data-cmpasso="-1"]'); await page.click('[data-cmpasso="-1"]');
    await expect(page.locator('#comBody .cmtit b')).toHaveText('2° trimestre 2026');
    // pillole: Mese parte dall'ultimo mese del periodo scelto
    await page.click('[data-cmtipo="M"]');
    await expect(page.locator('#comBody .cmtit b')).toHaveText('giugno 2026');
    await expect(page.locator('#comBody .cmfn').first()).toHaveText('Resoconto P.IVA 2026-06.pdf');
    await page.click('[data-cmtipo="A"]');
    await expect(page.locator('#comBody .cmtit b')).toHaveText('2026');
    await expect(page.locator('#comBody .cmfn').first()).toHaveText('Resoconto P.IVA 2026.pdf');
    // Dal… al… (02 §2.1, T12)
    await page.click('[data-cmtipo="D"]');
    await expect(page.locator('#cmDal')).toHaveValue('2026-01-01'); await expect(page.locator('#cmAl')).toHaveValue('2026-12-06');
    await page.fill('#cmDal', '2026-12-10'); await page.locator('#cmDal').blur();
    await expect(page.locator('#cmDalErr')).toHaveText('Scegli un giorno fino a oggi.');
    await page.fill('#cmDal', '2026-07-15'); await page.locator('#cmDal').blur();
    await expect(page.locator('#cmDalErr')).toBeHidden();
    await page.fill('#cmAl', '2026-07-01'); await page.locator('#cmAl').blur();
    await expect(page.locator('#cmAlErr')).toHaveText('Scegli una data dopo il 15/07/2026.');
    await page.fill('#cmAl', '2026-09-30'); await page.locator('#cmAl').blur();
    await expect(page.locator('#cmAlErr')).toBeHidden();
    await expect(page.locator('#comBody .cmfn')).toHaveText(['Resoconto P.IVA 2026-07-15 2026-09-30.pdf', 'Elenco P.IVA 2026-07-15 2026-09-30.xlsx', 'Documenti P.IVA 2026-07-15 2026-09-30.zip']);
    expect(await righe(page, '#comBody .cmdentro .kv')).toEqual([['Emesse', '5 · 3.472,80 €'], ['· di cui annullate con nota', '1 · 1.042,00 €'], ['Note di credito', '1 · − 1.040,00 €'], ['Incassate', '4 · 2.638,80 €'], ['· di cui ritenute', '200,00 €'], ['Ricevute (soldi arrivati)', '2.438,80 €'],
      ['Da incassare al 30/09/2026', '1 · 314,00 €'], ['Bolli', '5 · 10,00 €'], ['Pro-forma aperti (a parte)', '1 · 522,00 €']]); // dal 15/07: senza la 14, la 15 (10/07) e la 11 (incassata il 03/07); con la nota N1
    await expect(page.locator('#comBody .cmbolli')).toHaveCount(0); // la scheda dei bolli è solo per trimestri e anni
    const { t } = pdfTesto((await scarica(page, 'pdf')).buf);
    expect(t).toContain('Resoconto fatture\n'); expect(t).toContain('dal 15/07/2026 al 30/09/2026');
  });

  test('PC5, PC9: anno 2026, Incassate = stima P1 al centesimo; bolli per trimestre con le scadenze (4° il 01/03/2027)', async () => {
    await apri(page); await page.click('[data-cmtipo="A"]');
    const r = await res(page, 'A', { y: 2026 }), stima = await page.evaluate(() => Fatture.incassiAnno(2026).inc);
    expect(r.inc[1]).toBe(stima);
    expect(r.inc).toEqual([18, 4566.8]); // 12 da 52,00 + 11 (262) + 14 + 15 + 16 + 17 + 19
    expect(await righe(page, '#comBody .cmbolli .kv')).toEqual([['Bolli del 1° trimestre', '0 · 0,00 €'], ['Bolli del 2° trimestre', '1 · 2,00 €'], ['Bolli del 3° trimestre', '7 · 14,00 €'], ['Bolli del 4° trimestre', '0 · 0,00 €'], ['Totale', '8 · 16,00 €']]);
    expect(await testi(page, '#comBody .cmbolli p.prox')).toEqual(['Scadenza del 1° trimestre: 01/06/2026 · codice tributo 2521.', 'Scadenza del 2° trimestre: 30/09/2026 · codice tributo 2522.',
      'Scadenza del 3° trimestre: 30/11/2026 · codice tributo 2523.', 'Scadenza del 4° trimestre: 01/03/2027 · codice tributo 2524.']);
    const { t } = pdfTesto((await scarica(page, 'pdf')).buf);
    for (const s of ['Resoconto fatture · anno 2026', 'Incassate nel periodo 18 4.566,80', '1° trimestre 0 0,00 01/06/2026 2521', '4° trimestre 0 0,00 01/03/2027 2524', 'Totale 8 16,00']) expect(t).toContain(s);
    // PC5: la 19 da sola (ritenuta 200,00): incassata 1.002,00, ricevuta 802,00
    const d = await res(page, 'D', { da: '2026-09-20', a: '2026-09-20' });
    expect([d.inc, d.rit, d.ric]).toEqual([[1, 1002], 200, 802]);
  });

  test('PC12: PF 5 pagato il 20/09 senza fattura è dentro Incassate («di cui») e Ricevute; PC12b: con la copia 24 Incassate non cambia', async () => {
    await fatture(page, [{ id: 'pf5', numero: 5, tipo: 'pf', data: '2026-09-15', comp: 500, riv: 20, inc: '2026-09-20' }]);
    await apri(page);
    expect(await righe(page, '#comBody .cmdentro .kv')).toEqual([['Emesse', '7 · 5.036,80 €'], ['· di cui annullate con nota', '1 · 1.042,00 €'], ['Note di credito', '1 · − 1.040,00 €'], ['Incassate', '7 · 4.464,80 €'], ['· di cui ritenute', '200,00 €'], ['· di cui pro-forma pagati senza fattura', '1 · 522,00 €'],
      ['Ricevute (soldi arrivati)', '4.264,80 €'], ['Da incassare al 30/09/2026', '1 · 314,00 €'], ['Bolli', '7 · 14,00 €'], ['Pro-forma aperti (a parte)', '1 · 522,00 €']]);
    await expect(page.locator('#comBody .cmctl .cmav > p').nth(2)).toHaveText('⚠ Manca la fattura elettronica per PF 5/2026: andava fatta entro il 02/10/2026.');
    await expect(page.locator('#comBody .cmctl [data-cmapri]').nth(1)).toHaveText('Apri il PF 5/2026');
    const a = await res(page, 'A', { y: 2026 }); expect(a.inc[1]).toBe(await page.evaluate(() => Fatture.incassiAnno(2026).inc)); // PC9 torna anche con il pro-forma pagato
    expect(a.inc[1]).toBe(5088.8);
    const { t } = pdfTesto((await scarica(page, 'pdf')).buf);
    for (const s of ['Incassate nel periodo 7 4.464,80', '· di cui pro-forma pagati senza fattura 1 522,00', 'Ricevute (incassate meno ritenute) 4.264,80', 'Pro-forma pagati senza fattura', 'PF 5/2026 20/09/2026 Cliente Esempio Srl 522,00',
      'Manca la fattura elettronica per PF 5/2026: andava fatta entro il 02/10/2026.', 'I pro-forma pagati sono già ricavi: il commercialista ha bisogno delle fatture elettroniche.']) expect(t).toContain(s);
    // zip ed elenco: il PF 5 non è un file dello zip; nell'elenco ha la sua riga
    const L = await leggiZip(page, (await scarica(page, 'zip')).buf);
    expect(L.length).toBe(9); // con la nota N1
    const x = await leggiXlsx(page, (await scarica(page, 'xlsx')).buf);
    expect(colonna(x.celle[0], 'A').slice(-3)).toEqual(['Pro-forma (escluso)', 'Pro-forma pagato senza fattura', 'Totale']);
    expect(colonna(x.celle[1], 'A')).toContain('· di cui pro-forma pagati senza fattura');
    // PC12b: l'08/10 la copia 24/2026 dal PF 5, con la data del pagamento (20/09) e il bollo
    await page.evaluate(() => { D().fatture.pf5.collegata = 'f24'; });
    await fatture(page, [{ id: 'f24', numero: 24, data: '2026-09-20', comp: 500, riv: 20, inc: '2026-09-20', collegata: 'pf5' }]);
    await apri(page);
    expect(await righe(page, '#comBody .cmdentro .kv')).toEqual([['Emesse', '8 · 5.558,80 €'], ['· di cui annullate con nota', '1 · 1.042,00 €'], ['Note di credito', '1 · − 1.040,00 €'], ['Incassate', '7 · 4.464,80 €'], ['· di cui ritenute', '200,00 €'], ['Ricevute (soldi arrivati)', '4.264,80 €'],
      ['Da incassare al 30/09/2026', '1 · 314,00 €'], ['Bolli', '8 · 16,00 €'], ['Pro-forma aperti (a parte)', '1 · 522,00 €']]);
    await expect(page.locator('#comBody .cmctl')).not.toContainText('PF 5/2026');
    expect(await page.evaluate(() => Fatture.incassiAnno(2026).inc)).toBe(5088.8); // stima P1 invariata
    await page.evaluate(() => { delete D().fatture.pf5; delete D().fatture.f24; changed(); });
  });

  test('XK12, XK13: Invia con il menu del telefono: solo il nome del documento; quello che il menu non accetta si scarica', async () => {
    await apri(page);
    await page.evaluate(() => { window.__share = []; navigator.canShare = o => !window.__rifiuta.some(e => o.files[0].name.endsWith(e)); navigator.share = async o => { window.__share.push({ title: o.title, text: o.text, file: o.files.map(f => [f.name, f.type]) }); }; });
    // tutti accettati: un solo menu con i tre file
    await page.evaluate(() => { window.__rifiuta = []; });
    await page.click('[data-cminvia]');
    await page.waitForFunction(() => window.__share.length === 1);
    expect(await page.evaluate(() => window.__share[0])).toEqual({ title: 'Documenti P.IVA 2026-T3', text: 'Documenti P.IVA 2026-T3', file: [['Resoconto P.IVA 2026-T3.pdf', 'application/pdf'],
      ['Elenco P.IVA 2026-T3.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'], ['Documenti P.IVA 2026-T3.zip', 'application/zip']] });
    // il menu non accetta lo zip (E3): lo zip si scarica, con il suo tipo e la sua estensione
    await page.evaluate(() => { window.__rifiuta = ['.zip']; });
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-cminvia]')]);
    expect(dl.suggestedFilename()).toBe('Documenti P.IVA 2026-T3.zip');
    await expect(page.locator('#comBody .cmnota')).toHaveText('Il menu per inviare non accetta lo zip, quindi Soldirini l’ha scaricato: lo trovi nei Download.');
    await page.waitForFunction(() => window.__share.length === 2);
    expect(await page.evaluate(() => window.__share[1])).toEqual({ title: 'Resoconto P.IVA 2026-T3', text: 'Resoconto P.IVA 2026-T3', file: [['Resoconto P.IVA 2026-T3.pdf', 'application/pdf'], ['Elenco P.IVA 2026-T3.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']] });
    // né zip né Excel: due download e la frase al plurale
    await page.evaluate(() => { window.__rifiuta = ['.zip', '.xlsx']; });
    const scaricati = []; const h = d => scaricati.push(d.suggestedFilename()); page.on('download', h);
    await page.click('[data-cminvia]');
    await expect(page.locator('#comBody .cmnota')).toHaveText('Il menu per inviare non accetta l’elenco e lo zip, quindi Soldirini li ha scaricati: li trovi nei Download.');
    await expect.poll(() => scaricati.sort()).toEqual(['Documenti P.IVA 2026-T3.zip', 'Elenco P.IVA 2026-T3.xlsx']);
    page.off('download', h);
    // solo il PDF scelto
    await page.uncheck('[data-cmsel="xlsx"]'); await page.uncheck('[data-cmsel="zip"]');
    await page.evaluate(() => { window.__rifiuta = []; });
    await page.click('[data-cminvia]');
    await page.waitForFunction(() => window.__share.length === 4);
    expect(await page.evaluate(() => window.__share[3].file.map(f => f[0]))).toEqual(['Resoconto P.IVA 2026-T3.pdf']);
    await page.uncheck('[data-cmsel="pdf"]');
    await expect(page.locator('[data-cminvia]')).toBeDisabled();
    // il menu che non si apre (errore diverso da «annullato»): si scarica
    await page.check('[data-cmsel="pdf"]');
    await page.evaluate(() => { navigator.share = async () => { throw new DOMException('no', 'NotAllowedError'); }; });
    const [dl2] = await Promise.all([page.waitForEvent('download'), page.click('[data-cminvia]')]);
    expect(dl2.suggestedFilename()).toBe('Resoconto P.IVA 2026-T3.pdf');
    await expect(page.locator('#comBody .cmnota')).toHaveText('Il menu per inviare non si è aperto, quindi Soldirini ha scaricato il resoconto: lo trovi nei Download.');
  });

  test('XK14: dopo scarica e invia niente di nuovo nei dati, nei file del telefono e in localStorage; nessuna richiesta fuori dal sito', async () => {
    const foto = () => page.evaluate(async () => {
      const k = []; await new Promise(ok => { const r = indexedDB.open('soldirini-file'); r.onsuccess = () => { const db = r.result; try { const t = db.transaction(db.objectStoreNames[0], 'readonly').objectStore(db.objectStoreNames[0]).getAllKeys(); t.onsuccess = () => { k.push(...t.result); db.close(); ok(); }; t.onerror = () => { db.close(); ok(); }; } catch (e) { db.close(); ok(); } }; r.onerror = ok; });
      return { d: JSON.stringify(D()), ls: JSON.stringify(Object.entries(localStorage).filter(([k]) => k !== 'soldirini-posto').sort()), file: k.map(String).sort() }; // soldirini-posto: solo la pagina aperta
    });
    await page.evaluate(() => Archivio.salvato && Archivio.salvato());
    const prima = await foto(), rete = [];
    const h = r => { const u = r.url(); if (!u.startsWith('blob:') && !u.startsWith('data:')) rete.push(u); }; page.on('request', h);
    await apri(page);
    for (const k of ['pdf', 'xlsx', 'zip']) await scarica(page, k);
    await page.evaluate(() => { navigator.canShare = () => true; navigator.share = async () => {}; });
    await page.click('[data-cminvia]'); await expect(page.locator('[data-cminvia]')).toBeEnabled();
    await page.click('#comBack');
    page.off('request', h);
    expect(await foto()).toEqual(prima);
    expect(rete.filter(u => !u.startsWith(new URL(page.url()).origin))).toEqual([]);
  });
});

// ======================= parte 2 · altri casi di 04 (PC2b, PC3, PC10, PC11) =======================
test.describe('v29 · bolli e date (04 PC2b, PC3, PC10, PC11)', () => {
  test('PC2b: 1° trimestre 4 bolli, 2° 5 bolli; proposta «Entro il 30/11/2026: 30,00 €» fino al 30/11; scadenze spostate e feste', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: '2026-11-15T10:00:00+01:00' });
    const con = { h1: {}, h2: {}, h3: {}, h4: {}, h7: { data: '2026-04-15' }, h10: {}, h12: {}, h13: {} };
    await base(page); await fatture(page, T3.map(o => con[o.id] ? Object.assign({}, o, { bollo: true }, con[o.id]) : o));
    await apri(page);
    await expect(page.locator('#comBody .cmtit b')).toHaveText('3° trimestre 2026');
    expect(await testi(page, '#comBody .cmbolli p.prox')).toEqual(['Entro il 30/11/2026: 30,00 € (1°, 2° e 3° trimestre).']);
    await page.click('[data-cmpasso="-1"]');
    expect(await righe(page, '#comBody .cmbolli .kv')).toEqual([['Bolli del 2° trimestre', '5 · 10,00 €']]);
    expect(await testi(page, '#comBody .cmbolli p')).toEqual(['Entro il 30/11/2026: 30,00 € (1°, 2° e 3° trimestre).', 'Puoi anche pagare ogni trimestre alla sua scadenza (01/06 e 30/09).',
      'È un controllo: l’importo ufficiale lo calcola l’Agenzia nel tuo cassetto fiscale (Fatture e Corrispettivi).', '⚠ La fattura 11/2026 del 28/06/2026 potrebbe contare nel trimestre dopo, se lo SdI l’ha consegnata dopo il 30/06.']);
    await page.click('[data-cmpasso="-1"]');
    expect(await righe(page, '#comBody .cmbolli .kv')).toEqual([['Bolli del 1° trimestre', '4 · 8,00 €']]);
    await expect(page.locator('#comBody .cmbolli p.prox')).toHaveText('Entro il 30/11/2026: 30,00 € (1°, 2° e 3° trimestre).');
    // scadenze (04 §2.2): fine settimana e feste spostano al primo giorno lavorativo; dal 2027 «salvo proroghe»
    expect(await page.evaluate(() => [CommCalc.scadenza(2026, 1), CommCalc.scadenza(2026, 2), CommCalc.scadenza(2026, 3), CommCalc.scadenza(2026, 4), CommCalc.scadenza(2027, 1)].map(s => [s.data, s.codice, s.proroghe])))
      .toEqual([['2026-06-01', '2521', false], ['2026-09-30', '2522', false], ['2026-11-30', '2523', false], ['2027-03-01', '2524', false], ['2027-05-31', '2521', true]]);
    expect(await page.evaluate(() => [CommCalc.lavorativo('2026-04-06'), CommCalc.lavorativo('2027-03-29'), CommCalc.lavorativo('2026-12-25'), CommCalc.lavorativo('2026-08-15'), CommCalc.lavorativo('2026-06-02')]))
      .toEqual(['2026-04-07', '2027-03-30', '2026-12-28', '2026-08-17', '2026-06-03']); // Pasquetta 2026 e 2027, Natale + S. Stefano, Ferragosto di sabato, 2 giugno
    expect(errori).toEqual([]);
  });

  test('PC3: fattura di dicembre pagata a gennaio: emessa nel 4° trimestre 2026 con il bollo (01/03/2027), incassata nel 1° 2027, ricavo del 2027 nella stima', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: '2027-01-20T10:00:00+01:00' });
    await base(page); await fatture(page, [{ id: 'f22', numero: 22, data: '2026-12-15', inc: '2027-01-12' }]);
    await apri(page);
    await expect(page.locator('#comBody .cmtit b')).toHaveText('4° trimestre 2026');
    expect(await righe(page, '#comBody .cmdentro .kv')).toEqual([['Emesse', '1 · 1.042,00 €'], ['Incassate', '0 · 0,00 €'], ['Da incassare al 31/12/2026', '1 · 1.042,00 €'], ['Bolli', '1 · 2,00 €']]);
    expect(await testi(page, '#comBody .cmbolli p.prox')).toEqual(['Scadenza del 4° trimestre: 01/03/2027 · codice tributo 2524.']);
    await page.click('[data-cmpasso="1"]');
    expect(await righe(page, '#comBody .cmdentro .kv')).toEqual([['Emesse', '0 · 0,00 €'], ['Incassate', '1 · 1.042,00 €'], ['Da incassare al 20/01/2027', '0 · 0,00 €'], ['Bolli', '0 · 0,00 €']]);
    expect(await testi(page, '#comBody .cmbolli p')).toEqual(['Nessuna fattura con il bollo nel 1° trimestre.', 'Scadenza del 1° trimestre: 31/05/2027 (salvo proroghe) · codice tributo 2521.',
      'È un controllo: l’importo ufficiale lo calcola l’Agenzia nel tuo cassetto fiscale (Fatture e Corrispettivi).']); // nessuna proposta: niente da unire
    const { t } = pdfTesto((await scarica(page, 'pdf')).buf);
    expect(t).toContain('22/2026 15/12/2026 Cliente Esempio Srl 1.000,00 40,00 2,00 1.042,00 12/01/2027 copia di cortesia emessa nel 2026');
    expect(await page.evaluate(() => [Fatture.incassiAnno(2026).inc, Fatture.incassiAnno(2027).inc])).toEqual([0, 1042]);
    expect(errori).toEqual([]);
  });

  test('PC10 acconto e saldo; PC11 scartata: da incassare, fuori da Emesse e dai bolli; dopo «Rimandata» torna normale', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI_P4 });
    await base(page);
    await fatture(page, [{ id: 'a7', numero: 7, tipo: 'xml', acconto: true, data: '2026-03-10', comp: 298, riv: 0, bollo: true, inc: '2026-03-20' },
      { id: 's9', numero: 9, tipo: 'xml', data: '2026-04-10', comp: 698, riv: 0, bollo: true, inc: '2026-04-20' },
      { id: 'x23', numero: 23, data: '2026-10-05', stato: 'scartata' }]);
    const q1 = await res(page, 'T', { y: 2026, q: 1 }), q2 = await res(page, 'T', { y: 2026, q: 2 }), a = await res(page, 'A', { y: 2026 });
    expect([q1.inc, q2.inc, a.inc[1], q1.bolli, q2.bolli]).toEqual([[1, 300], [1, 700], 1000, [1, 2], [1, 2]]);
    await apri(page); await page.click('[data-cmpasso="1"]');
    await expect(page.locator('#comBody .cmtit b')).toHaveText('4° trimestre 2026');
    expect(await righe(page, '#comBody .cmdentro .kv')).toEqual([['Emesse', '0 · 0,00 €'], ['Incassate', '0 · 0,00 €'], ['Da incassare al 06/12/2026', '1 · 1.042,00 €'], ['Scartate da rimandare', '1 · 1.042,00 €'], ['Bolli', '0 · 0,00 €']]); // v30: riga «Scartate da rimandare» (RE4)
    await expect(page.locator('#comBody .cmctl')).toContainText('⚠ La 23/2026 è scartata dallo SdI: nel resoconto è da incassare e fuori dai bolli finché non la rimandi.');
    expect(await righe(page, '#comBody .cmbolli .kv')).toEqual([]);
    await expect(page.locator('#comBody .cmbolli p').first()).toHaveText('Nessuna fattura con il bollo nel 4° trimestre.');
    const x = await leggiXlsx(page, (await scarica(page, 'xlsx')).buf);
    expect([colonna(x.celle[0], 'B'), colonna(x.celle[0], 'N')]).toEqual([['23/2026', 'emesse: 0'], ['scartata']]);
    await page.evaluate(() => { D().fatture.x23.stato = 'emessa'; changed(); Comm.renderPagina(); }); // «Rimandata»
    expect(await righe(page, '#comBody .cmdentro .kv')).toEqual([['Emesse', '1 · 1.042,00 €'], ['Incassate', '0 · 0,00 €'], ['Da incassare al 06/12/2026', '1 · 1.042,00 €'], ['Bolli', '1 · 2,00 €']]);
    await expect(page.locator('#comBody .cmctl')).not.toContainText('scartata');
    expect(errori).toEqual([]);
  });
});

// ======================= parte 3 · prove ostili di 03 (XK1-XK11, XK15) =======================
test.describe('v29 · file sicuri (03 XK1-XK11)', () => {
  test('XK1 formule e collegamenti come testo; XK2 importo negativo come numero; XK3 caratteri rotti: l’xlsx si apre e il testo è pulito', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI_P4 });
    await base(page);
    const nomi = ['=HYPERLINK("http://x","clic")', '+1+1', '-2', '@SUM(A1)', "=cmd|' /C calc'!A0"];
    await fatture(page, nomi.map((n, i) => ({ id: 'k' + i, numero: i + 1, data: `2026-10-0${i + 1}`, cliente: { tipo: 'azienda', nome: n, piva: PIVA_C, via: 'Via Roma 1', cap: '20100', comune: 'Milano', prov: 'MI', naz: 'IT' } })));
    const P = { tipo: 'M', ref: { y: 2026, m: 10 } };
    await apri(page); await periodo(page, P.tipo, P.ref);
    const x = await leggiXlsx(page, (await scarica(page, 'xlsx')).buf);
    expect([x.rotti, x.f, x.link]).toEqual([[], 0, 0]);
    expect(colonna(x.celle[0], 'E')).toEqual(nomi);
    // XK2 e XK3 sul solo scrittore dell'elenco
    const y = await page.evaluate(async P => {
      const r = CommCalc.resoconto(Fatture.vive(), CommCalc.periodo(P.tipo, P.ref), today());
      r.righe[0].compenso = -12.5; r.righe[1].cliente = { nome: 'A￾B\uD800C‮D<b>x</b>\u0007' }; r.righe[2].tipo = '\uDC00tipo￿';
      return [...await Comm.creaXlsx(r, [])];
    }, P);
    const z = await leggiXlsx(page, Buffer.from(y));
    expect(z.rotti).toEqual([]);
    expect([z.celle[0].G2, typeof z.celle[0].G2]).toEqual([-12.5, 'number']);
    expect(z.celle[0].E3).toBe('ABC D<b>x</b>'); // U+202E diventa uno spazio (FattCalc.testo), il resto si toglie
    expect(z.celle[0].A4).toBe('tipo');
    expect(z.tutto).not.toMatch(/[￾￿‮\u0007]/);
    // il PDF con gli stessi nomi: testo vero, si legge
    const { t } = pdfTesto((await scarica(page, 'pdf')).buf);
    expect(t).toContain("=cmd|' /C calc'!A0");
    expect(errori).toEqual([]);
  });

  test('XK4 nomi nello zip rifatti dall’app; XK5 nomi uguali con « (2)»; XK9 pro-forma, bozza, cestino e anno prima fuori dallo zip', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI_P4 });
    await base(page);
    await fatture(page, [{ id: 'z1', numero: 1, numTesto: '../../x', tipo: 'xml', data: '2026-10-01' }, { id: 'z2', numero: 2, numTesto: 'FPR 13/2026', tipo: 'xml', data: '2026-10-02' },
      { id: 'z3', numero: 13, data: '2026-10-03' }, { id: 'z4', numero: 4, numTesto: '13', tipo: 'pdf', data: '2026-10-04' },
      { id: 'z5', numero: 6, tipo: 'pf', data: '2026-10-05' }, { id: 'z6', numero: 14, data: '2026-10-06', stato: 'bozza' }, { id: 'z7', numero: 15, data: '2026-10-07', deleted: true },
      { id: 'z8', numero: 40, data: '2025-12-30', inc: '2026-10-08' }]);
    await fileAll(page, 'z1', '<x>uno</x>'); await fileAll(page, 'z2', '<x>due</x>'); await fileAll(page, 'z4', '%PDF-1.4 quattro', 'pdf');
    await apri(page); await periodo(page, 'M', { y: 2026, m: 10 });
    const L = await leggiZip(page, (await scarica(page, 'zip')).buf), d = 'Documenti P.IVA 2026-10/';
    const nomi = nomiZip(L).map(n => n.slice(d.length));
    expect(nomiZip(L).every(n => n.startsWith(d) && !n.slice(d.length).includes('/'))).toBe(true);
    expect(nomi).toEqual(['Elenco P.IVA 2026-10.xlsx', 'Fattura 13-2026 (2).pdf', 'Fattura 13-2026.pdf', 'Fattura FPR-13-2026.xml', 'Fattura x-2026.xml', 'Resoconto P.IVA 2026-10.pdf']);
    expect(nomi.join()).not.toMatch(/\.\.|Mario|Rossi|PF|Pro-forma/);
    const x = await leggiXlsx(page, (await scarica(page, 'xlsx')).buf);
    expect(colonna(x.celle[0], 'B')).toEqual(['40/2025', '../../x', 'FPR 13/2026', '13/2026', '13/2026', 'PF 6/2026', 'emesse: 4']);
    expect(errori).toEqual([]);
  });

  test('XK8: 25 file da 5 MB: messaggio di 03 K4 sotto lo zip e nessuno zip; XK11 sanitario: nessuna descrizione nei file, frase con i pazienti', async ({ browser }) => {
    test.setTimeout(120000);
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI_P4 });
    await base(page, { conf: { sanitaria: true } });
    await fatture(page, [...Array(25)].map((_, i) => ({ id: 'g' + i, numero: i + 1, tipo: 'pdf', data: '2026-11-02', desc: 'Seduta per lombalgia' })));
    await page.evaluate(async () => { const b = new Uint8Array(5 * 1024 * 1024); b.set([0x25, 0x50, 0x44, 0x46]); for (let i = 0; i < 25; i++) await soldiriniFile.fset('fattx|g' + i, { nome: 'x', tipo: 'application/pdf', blob: new Blob([b], { type: 'application/pdf' }) }); });
    await apri(page); await periodo(page, 'M', { y: 2026, m: 11 });
    await expect(page.locator('#cmSub_zip')).toHaveText('resoconto, elenco e 25 file delle fatture · 125 MB', { timeout: 20000 }); // il peso si legge da 125 MB nel telefono: sotto carico ci mette di più
    await expect(page.locator('#comBody .cmk12')).toHaveText('Dentro ci sono i dati dei tuoi clienti e dei tuoi pazienti (nomi, partite IVA, codici fiscali). Mandali solo al tuo commercialista.');
    let n = 0; page.on('download', () => n++);
    await page.click('[data-cmscarica="zip"]');
    await expect(page.locator('#comBody .cmfile .err')).toHaveText('I file di questo periodo sono troppi per un solo zip. Scegli un periodo più breve, per esempio un mese.');
    await expect(page.locator('#comBody .cmfile .err')).toHaveAttribute('role', 'alert');
    expect(n).toBe(0);
    // XK11: la descrizione non è nell'elenco né nel resoconto
    const x = await leggiXlsx(page, (await scarica(page, 'xlsx')).buf);
    expect(x.tutto).not.toMatch(/lombalgia|Seduta/i);
    expect(pdfTesto((await scarica(page, 'pdf')).buf).t).not.toMatch(/lombalgia|Seduta/i);
    expect(errori).toEqual([]);
  });

  test('XK6, XK7, XK15: allegati solo su Drive: su un altro telefono si scaricano per id; un HTML o un file assente o senza rete restano fuori e si contano; stessi totali', async ({ browser }) => {
    test.setTimeout(120000);
    const drive = new DriveFinto();
    const A = await nuovoDispositivo(browser, { drive, ora: OGGI_P4 }); await accedi(A.page); await base(A.page);
    await fatture(A.page, [{ id: 'd1', numero: 1, tipo: 'xml', data: '2026-10-01', driveId: 'dx1' }, { id: 'd2', numero: 2, tipo: 'xml', data: '2026-10-02', driveId: 'dx2' },
      { id: 'd3', numero: 3, tipo: 'xml', data: '2026-10-03', driveId: 'dx3' }, { id: 'd4', numero: 4, data: '2026-10-04', inc: '2026-10-20' }]);
    const x1 = xml({ numero: '1' }), x2 = xml({ numero: '2' });
    for (const [id, t] of [['d1', x1], ['d2', x2], ['d3', xml({ numero: '3' })]]) await fileAll(A.page, id, t);
    const ora = Date.now();
    drive.file.dx1 = { id: 'dx1', name: 'Fattura 1-2026.xml', mimeType: 'application/xml', corpo: x1, parents: [], mt: ora };
    drive.file.dx2 = { id: 'dx2', name: 'Fattura 2-2026.xml', mimeType: 'application/xml', corpo: '<html><script>alert(1)</script></html>', parents: [], mt: ora }; // XK7
    // dx3 non c'è su Drive
    await aspettaSync(A.page);
    const B = await nuovoDispositivo(browser, { drive, ora: OGGI_P4 }); await accediEsistente(B.page);
    const M = { y: 2026, m: 10 };
    expect(await res(B.page, 'M', M)).toEqual(await res(A.page, 'M', M)); // XK15: stessi totali
    // A ha tutti i file
    await apri(A.page); await periodo(A.page, 'M', M);
    const LA = await leggiZip(A.page, (await scarica(A.page, 'zip')).buf);
    expect(LA.length).toBe(6);
    // B: d1 da Drive (per id), d2 HTML e d3 assente fuori; la copia d4 si rifà dai dati
    await apri(B.page); await periodo(B.page, 'M', M);
    const req = []; B.page.on('request', r => req.push(r.method() + ' ' + new URL(r.url()).pathname));
    const zb = await scarica(B.page, 'zip'), LB = await leggiZip(B.page, zb.buf), d = 'Documenti P.IVA 2026-10/';
    expect(nomiZip(LB)).toEqual([d + 'Elenco P.IVA 2026-10.xlsx', d + 'Fattura 1-2026.xml', d + 'Fattura 4-2026.pdf', d + 'Resoconto P.IVA 2026-10.pdf']);
    expect(LB.find(x => x.nome.endsWith('1-2026.xml')).testo).toBe(x1);
    await expect(B.page.locator('#comBody .cmfile .faavv')).toHaveText('⚠ 2 file non ci sono: lo zip si fa senza. Nel resoconto sono nella sezione «Fatture senza file».');
    await expect(B.page.locator('[data-cmriprova]')).toHaveCount(0); // con internet niente [Riprova]
    expect(req.filter(r => /googleapis|drive/.test(r) || r.includes('/drive/'))).toEqual(expect.arrayContaining(['GET /drive/v3/files/dx1', 'GET /drive/v3/files/dx2', 'GET /drive/v3/files/dx3']));
    // nulla resta nella memoria del telefono (XK14), nemmeno il file buono
    expect(await B.page.evaluate(async () => [!!await soldiriniFile.fget('fattx|d1'), !!await soldiriniFile.fget('fattx|d2')])).toEqual([false, false]);
    const pdfB = LB.find(x => x.nome.endsWith('Resoconto P.IVA 2026-10.pdf'));
    const pb = await B.page.evaluate(async b => { const z = await JSZip.loadAsync(new Uint8Array(b)); return [...await z.file('Documenti P.IVA 2026-10/Resoconto P.IVA 2026-10.pdf').async('uint8array')]; }, [...zb.buf]);
    expect(pdfB).toBeTruthy();
    const t = pdfTesto(Buffer.from(pb)).t;
    for (const s of ['Fatture senza file:', '2/2026 · non scaricato da Google Drive', '3/2026 · non scaricato da Google Drive']) expect(t).toContain(s);
    // XK15: l'elenco di B è quello di A, cambia solo la colonna File
    const xa = await leggiXlsx(A.page, (await scarica(A.page, 'xlsx')).buf);
    // l'elenco di B ricorda i file che mancavano allo zip di prima
    const xb = await leggiXlsx(B.page, (await scarica(B.page, 'xlsx')).buf);
    const senzaQ = C => Object.fromEntries(Object.entries(C).filter(([k]) => !k.startsWith('R'))); // colonna File (R dalla v30)
    expect(senzaQ(xb.celle[0])).toEqual(senzaQ(xa.celle[0]));
    expect([colonna(xa.celle[0], 'R'), colonna(xb.celle[0], 'R')]).toEqual([['sì', 'sì', 'sì', 'sì'], ['sì', 'manca', 'manca', 'sì']]);
    // XK6: senza rete anche d1 resta fuori; c'è [Riprova]
    await B.page.context().setOffline(true); drive.guasto = () => 503; // le richieste finte passano anche «offline»: Drive non risponde
    await apri(B.page); await periodo(B.page, 'M', M);
    const LC = await leggiZip(B.page, (await scarica(B.page, 'zip')).buf);
    expect(nomiZip(LC)).toEqual([d + 'Elenco P.IVA 2026-10.xlsx', d + 'Fattura 4-2026.pdf', d + 'Resoconto P.IVA 2026-10.pdf']);
    await expect(B.page.locator('#comBody .cmfile .faavv')).toHaveText('⚠ 3 file non ci sono: lo zip si fa senza. Nel resoconto sono nella sezione «Fatture senza file».');
    await expect(B.page.locator('[data-cmriprova]')).toHaveText('Riprova');
    await B.page.context().setOffline(false); drive.guasto = null;
    expect(A.errori).toEqual([]); expect(B.errori).toEqual([]);
  });
});

// ======================= parte 4 · testi di 02 (V1-V3, E4, A8, Tasse) e cose che non cambiano =======================
test.describe('v29 · testi di 02 e cose che non cambiano', () => {
  test('V1, V2: nessuna fattura: pulsante c’è lo stesso, frase e [Allega]; i file si fanno lo stesso; V3 solo pro-forma; A8 nome e P.IVA mancanti', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI_P4 });
    await base(page, { fatt: null });
    await page.evaluate(() => { D().profilo.nome = ''; D().profilo.cognome = ''; changed(); tab = 'fat'; render(); });
    await page.click('#v-fat [data-comm="apri"]');
    await expect(page.locator('#comBody .cmdentro p').first()).toHaveText('Nessuna fattura nel 3° trimestre 2026. Scegli un altro periodo, oppure allega le fatture fatte con un altro programma.');
    await expect(page.locator('#comBody .cmdentro [data-faallega]')).toHaveText('📂 Allega una fattura');
    await expect(page.locator('#cmSub_pdf')).toHaveText('1 pagina · nessuna fattura');
    await expect(page.locator('#cmSub_zip')).toHaveText('resoconto ed elenco, nessuna fattura');
    expect(await testi(page, '#comBody .cmctl .cmav > p')).toEqual(['⚠ Nel resoconto manca la tua partita IVA. Scrivila in Impostazioni → Partita IVA → Per le fatture.', '⚠ Nel resoconto manca il tuo nome. Scrivilo in Account → I tuoi dati.']);
    await expect(page.locator('#comBody [data-cmvai]')).toHaveText(['Apri Per le fatture', 'Apri I tuoi dati']);
    const { t } = pdfTesto((await scarica(page, 'pdf')).buf);
    expect(t).toContain('Nessuna fattura nel periodo.');
    expect((await leggiZip(page, (await scarica(page, 'zip')).buf)).length).toBe(2);
    await page.click('#comBody [data-cmvai="dati"]');
    await expect(page.locator('#accDati')).toHaveAttribute('open', '');
    // V3: solo pro-forma
    await fatture(page, [{ id: 'p1', numero: 1, tipo: 'pf', data: '2026-08-01' }]);
    await apri(page);
    await expect(page.locator('#comBody .cmdentro p').first()).toHaveText('Nel 3° trimestre 2026 ci sono solo pro-forma: non sono fatture e nel resoconto stanno a parte.');
    expect(await righe(page, '#comBody .cmdentro .kv')).toEqual([['Pro-forma aperti (a parte)', '1 · 1.042,00 €']]);
    expect(errori).toEqual([]);
  });

  test('E4: PDF, Excel o zip non riusciti: messaggio sotto la riga; nessun file', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI_P4 });
    await conT3(page); await apri(page);
    await page.evaluate(() => { window.pdfLib = async () => { throw new Error('prova'); }; });
    let n = 0; page.on('download', () => n++);
    await page.click('[data-cmscarica="pdf"]');
    await expect(page.locator('#comBody .cmfile .err')).toHaveText('Il resoconto non si è creato: riprova. Se succede ancora, chiudi e riapri l’app.');
    await page.click('[data-cmscarica="zip"]');
    await expect(page.locator('#comBody .cmfile .err')).toHaveText('Lo zip non si è creato: riprova. Se succede ancora, chiudi e riapri l’app.');
    await page.evaluate(() => { window.tpl = async () => { throw new Error('prova'); }; });
    await page.click('[data-cmscarica="xlsx"]');
    await expect(page.locator('#comBody .cmfile .err')).toHaveText('L’elenco non si è creato: riprova. Se succede ancora, chiudi e riapri l’app.');
    expect(n).toBe(0);
    expect(errori).toEqual([]);
  });

  test('Tasse: riga «Fatture della partita IVA» con [Apri il resoconto delle fatture]; ‹ torna a Tasse; senza partita IVA niente di nuovo', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI_P4 });
    await conT3(page);
    await page.evaluate(() => vaiA('tas'));
    await expect(page.locator('#tasComm')).toContainText('Fatture della partita IVA: resoconto per trimestre, con i file delle fatture.');
    await page.locator('#tasComm summary', { hasText: 'Per il commercialista' }).click();
    await page.click('#tasComm [data-comm="apri"]');
    await expect(page.locator('#comBody .cmtit b')).toHaveText('3° trimestre 2026');
    await page.click('#comBack');
    await expect(page.locator('#v-tas')).toBeVisible();
    // senza partita IVA
    const B = await nuovoDispositivo(browser, { ora: OGGI_P4 });
    await base(B.page, { attiva: false });
    await B.page.evaluate(() => vaiA('tas'));
    await expect(B.page.locator('#tasComm')).not.toContainText('Fatture della partita IVA');
    await expect(B.page.locator('[data-comm="apri"]')).toHaveCount(0);
    await B.page.evaluate(() => { tab = 'com'; render(); });
    expect(await B.page.evaluate(() => tab)).toBe('rie');
    expect(errori).toEqual([]); expect(B.errori).toEqual([]);
  });

  test('versione 30, FORMATO_DATI 2, CSP uguale, informativa versione 30 con «Per il commercialista»; modello dell’elenco nel service worker', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI_P4 });
    expect(await page.evaluate(() => [window.SOLDIRINI_CONFIG.FORMATO_DATI, APP_VERSIONE])).toEqual([2, '67.2']);
    const html = await page.evaluate(async () => (await (await fetch('index.html')).text()));
    expect(html).toContain(`content="default-src 'self'`);
    const t = await page.evaluate(async () => (await (await fetch('privacy.html')).text()));
    expect(t).toContain('Aggiornata il 23 dicembre 2026 (versione 67.2)');
    expect(t).toContain('Con «Per il commercialista» Soldirini prepara sul tuo dispositivo un resoconto (PDF), un elenco (Excel) e uno zip con i file delle fatture del periodo. Non li conserva e non li invia: li mandi tu, con il menu del telefono, a chi scegli.');
    const sw = await page.evaluate(async () => (await (await fetch('sw.js')).text()));
    for (const s of ["'soldirini-67-2'", 'commcalc.js', 'comm.js', 'tpl/elenco.xlsx']) expect(sw).toContain(s);
    expect(errori).toEqual([]);
  });
});
