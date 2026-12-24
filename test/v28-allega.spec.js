// v28 · P3 Partita IVA: «Allega una fattura» (XML, .xml.p7m, PDF) fatta con un altro programma (compito 01-sviluppo-piva-p3).
// Casi di 04 t95 (§2 XI1-XI29, XI-R1, §4 XI30-XI30d), prove ostili di 03 t95 (§E XH1-XH19), schermate e testi di 02 t95 (§1-§6, E1-E14).
// Tutti i file sono inventati (D-089), costruiti in helpers/fattxml.js; i .p7m sono firmati con un certificato inventato (OpenSSL).
const { test, expect } = require('./helpers/prova');
const fs = require('fs'), path = require('path');
const { nuovoDispositivo, DriveFinto, accedi, accediEsistente, aspettaSync, sincronizza } = require('./helpers/app');
const { OGGI, PIVA_U, PIVA_C, base, conFattura } = require('./helpers/fatture');
const { xml, firma, staccata, p7mPezzi, doppio } = require('./helpers/fattxml');

const ERR = {
  E1: 'Questo file non è una fattura elettronica né un PDF. Scegli il file .xml, .xml.p7m o .pdf della fattura.',
  E2: 'Soldirini non apre i file .zip. Estrai il file della fattura con l’app File del telefono e sceglilo.',
  E3: 'Il file è più grande di 5 MB, il massimo di una fattura elettronica. Controlla di aver scelto il file giusto.',
  E4: 'Il PDF è più grande di 5 MB. Scarica dal tuo programma il PDF della sola fattura e riprova.',
  E5: 'Il file contiene più di 50 fatture. Scarica dal tuo programma una fattura alla volta.',
  E6: 'Questa fattura ha più di 500 righe, troppe per leggerla. Puoi scrivere tu i dati.',
  E7: 'Soldirini non riesce a leggere questo file. Puoi scrivere tu i dati.',
  E8: 'Soldirini non riesce ad aprire questo file firmato. Scegli il file .xml della stessa fattura, se il tuo programma lo dà, oppure scrivi tu i dati.',
  E9: 'Questo file non sembra un PDF: forse è rovinato. Scaricalo di nuovo dal tuo programma e riprova.',
  E10: 'Questa fattura non è in euro: non si può importare. Puoi scrivere tu i dati, con gli importi in euro.',
  E11: 'Questa fattura non è stata emessa con la tua partita IVA: non si può importare. Se è la fattura di un fornitore, conservala: serve per legge, ma non cambia i calcoli di Soldirini.',
  E12: 'Questo tipo di documento non si può importare: non porta soldi in entrata.',
  E13: 'Il totale di questa fattura è zero o meno: non porta soldi in entrata, quindi non si può importare.',
  E14: 'Per controllare che la fattura sia tua serve la tua partita IVA.'
};
const RIT = v => `⚠ In questa fattura il cliente ha trattenuto una ritenuta d’acconto di ${v} €. Con il regime forfettario di solito non si applica: chiedi al cliente la certificazione della ritenuta (di solito la CU) e al commercialista come recuperarla.`;
const PDF_FINTO = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');
const XI1 = { cassa: [{ importo: '40.00' }], bollo: '2.00', righe: [{ desc: 'Progettazione', q: '1.00', prezzo: '1000.00', tot: '1000.00' }, { desc: 'Imposta di bollo', q: '1.00', prezzo: '2.00', tot: '2.00', natura: 'N1' }], riepilogo: [{ imp: '1040.00', iva: '0.00' }, { imp: '2.00', iva: '0.00', natura: 'N1' }], totale: '1042.00' };
const XI27 = { ritenute: [{ tipo: 'RT01', importo: '200.00' }], pagamenti: ['800.00'] };

// lettura senza finestra: dati letti di ogni fattura del file, o il codice del rifiuto
const leggi = (page, s, opz = {}) => page.evaluate(([b, p, o]) => {
  try { return FattXml.leggiFile(new Uint8Array(b), Object.assign({ piva: p, oggi: '2026-11-19' }, o), o.nome || 'f.xml').letti.fatture.map(f => f.ok ? f.dati : 'E:' + f.err); }
  catch (e) { return 'R:' + (e.cod || e.message); }
}, [[...(Buffer.isBuffer(s) ? s : Buffer.from(s))], PIVA_U, opz]);
// file scelto dal pulsante «📂 Allega una fattura» della pagina Fatture
async function allega(page, buf, nome = 'fattura.xml', mime = 'text/xml') {
  await page.evaluate(() => { if (tab !== 'fat') { tab = 'fat'; render(); } });
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('#faAllegaBtn')]);
  await fc.setFiles({ name: nome, mimeType: mime, buffer: Buffer.isBuffer(buf) ? buf : Buffer.from(buf) });
}
// file scelto da un pulsante del dettaglio ([Allega l’XML], [Allega l’XML corretto])
async function allegaDa(page, sel, buf, nome = 'fattura.xml') {
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click(sel)]);
  await fc.setFiles({ name: nome, mimeType: 'text/xml', buffer: Buffer.isBuffer(buf) ? buf : Buffer.from(buf) });
}
const salva = page => page.click('[data-fzsalva]');
// «Salva nell’archivio» quando tutto è a posto: aspetta che la fattura sia salvata (il file si scrive prima dei dati)
const salvata = async page => { await page.click('[data-fzsalva]'); await expect(page.locator('#toast')).toContainText('✓'); await expect(page.locator('#fzModal')).toBeHidden(); };
const mese = (page, ym) => page.evaluate(ym => { const I = Entrate.indice(); return I[ym] ? I[ym].prog : 0; }, ym);
const incAnno = page => page.evaluate(() => Fatture.incassiAnno(2026).inc);
// niente di una fattura rifiutata o annullata: né dati, né file sul telefono, né coda (XA11, XS5, XH18)
const niente = page => page.evaluate(async () => {
  const k = []; await new Promise(ok => { const r = indexedDB.open('soldirini-file'); r.onsuccess = () => { const db = r.result; try { const t = db.transaction(db.objectStoreNames[0], 'readonly').objectStore(db.objectStoreNames[0]).getAllKeys(); t.onsuccess = () => { k.push(...t.result); db.close(); ok(); }; t.onerror = () => { db.close(); ok(); }; } catch (e) { db.close(); ok(); } }; r.onerror = ok; });
  return { fatture: Object.keys(D().fatture || {}).length, file: k.filter(x => String(x).startsWith('fattx|')).length, input: $('fzFile').value, modal: !$('fzModal').hidden };
});

// ======================= parte 1 · lettura (04 t95 §1-§2, 03 t95 XA) =======================
test.describe('v28 · lettura dei file (04 XI, 03 XH)', () => {
  let page, errori;
  test.beforeAll(async ({ browser }) => { ({ page, errori } = await nuovoDispositivo(browser, { telefono: false, ora: OGGI })); });
  test.afterAll(() => expect(errori).toEqual([]));

  test('XI1, XI2, XI5, XI15, XI18, XI26: importi, rivalsa, bollo (mai due volte), sconti', async () => {
    const [a] = await leggi(page, xml(XI1)), [b] = await leggi(page, xml(Object.assign({}, XI1, { td: 'TD06' })));
    expect([a.td, a.totale, a.ricevuto, a.rivalsa, a.rivalsaNome, a.bollo, a.compenso ?? null]).toEqual(['TD01', 1042, 1042, 40, 'Rivalsa INPS 4%', 2, a.compenso ?? null]);
    expect([b.td, b.totale, b.acconto]).toEqual(['TD06', 1042, false]);
    const [c] = await leggi(page, xml({ righe: [{ desc: 'Ore', q: '2.00', prezzo: '60.00000000', tot: '120.00' }, { desc: 'Bollo', q: '1.00', prezzo: '2.00', tot: '2.00', natura: 'N1' }], riepilogo: [{ imp: '120.00', iva: '0.00' }, { imp: '2.00', iva: '0.00', natura: 'N1' }], totale: '122.00' }));
    expect([c.totale, c.bollo, c.totAvviso || null, c.righe[0].prezzo, c.righe[0].q]).toEqual([122, 2, null, 60, 2]);
    const [d] = await leggi(page, xml({ righe: [{ desc: 'Lavoro', q: '1.00', prezzo: '500.00', tot: '500.00' }], riepilogo: [{ imp: '500.00', iva: '0.00' }], totale: '500.00' }));
    expect([d.totale, d.totAvviso || null]).toEqual([500, null]);
    const [e] = await leggi(page, xml({ righe: [{ desc: 'Lavoro', q: '1.00', prezzo: '1000.00', tot: '1000.00' }, { desc: 'Sconto', q: '1.00', prezzo: '-100.00', tot: '-100.00' }], riepilogo: [{ imp: '900.00', iva: '0.00' }], totale: '900.00' }));
    expect([e.totale, e.totAvviso || null]).toEqual([900, null]);
    const [f] = await leggi(page, xml({ bollo: '2.00', righe: [{ desc: 'Lavoro', q: '1.00', prezzo: '500.00', tot: '500.00' }, { desc: 'Bollo', q: '1.00', prezzo: '2.00', tot: '2.00', natura: 'N1' }], riepilogo: [{ imp: '500.00', iva: '0.00' }, { imp: '2.00', iva: '0.00', natura: 'N1' }], totale: '502.00' }));
    expect([f.totale, f.bollo]).toEqual([502, 2]);
  });

  test('XI3, XI13, (XI4 tolta con P5: la TD04 ora si legge come nota di credito), XI14, XI6, XI16, XI17, XI19, XI27e: rifiuti con il loro codice', async () => {
    const r = {};
    for (const [k, o, h] of [['XI3', { td: 'TD17' }], ['XI13', { td: 'TD28' }], ['XI14', { td: 'TD29' }], ['XI6', {}, { cedente: '11111111115' }], ['XI16', { divisa: 'USD' }],
      ['XI17a', { divisa: null }], ['XI17b', { divisa: 'eur' }], ['XI19', { righe: [{ desc: 'Lavoro', q: '1.00', prezzo: '1000.00', tot: '1000.00' }, { desc: 'Sconto', q: '1.00', prezzo: '-1000.00', tot: '-1000.00' }], riepilogo: [{ imp: '0.00', iva: '0.00' }], totale: '0.00' }],
      ['XI27e', { ritenute: [{ tipo: 'RT01', importo: '1200.00' }] }]]) r[k] = (await leggi(page, xml(o, h)))[0];
    expect(r).toEqual({ XI3: 'E:E12', XI13: 'E:E12', XI14: 'E:E12', XI6: 'E:E11', XI16: 'E:E10', XI17a: 'E:E7', XI17b: 'E:E7', XI19: 'E:E13', XI27e: 'E:E7' });
  });

  test('XI7, XI8 (attività sanitaria), XI10, XI11, XI12 (regime), XI27f', async () => {
    const s = { sanitaria: true };
    const [a] = await leggi(page, xml({}, { cliente: { cf: 'RSSMRA80A01H501U', nomeP: 'Mario', cognome: 'Esempio' } }), s), [b] = await leggi(page, xml({}), s);
    expect([a.sanitario, b.sanitario, a.cliente.tipo, a.cliente.cf]).toEqual([true, false, 'persona', 'RSSMRA80A01H501U']);
    const reg = {}; for (const rf of ['RF19', 'RF01', 'RF20']) reg[rf] = !!(await leggi(page, xml({}, { regime: rf })))[0].regimeAvviso;
    expect(reg).toEqual({ RF19: false, RF01: true, RF20: true });
    const [f] = await leggi(page, xml({ riepilogo: [{ imp: '1000.00', iva: '220.00', natura: null, al: '22.00' }], totale: '1220.00', ritenute: [{ tipo: 'RT01', importo: '200.00' }] }, { regime: 'RF01' }));
    expect([f.totale, f.ricevuto, f.ritenuta, !!f.regimeAvviso]).toEqual([1220, 1020, 200, true]);
  });

  test('XI9, XH4: file oltre 5 MB rifiutati prima di leggere; XI20, XI21: valori non letti restano vuoti con «Controlla»', async () => {
    expect(await leggi(page, Buffer.concat([Buffer.from(xml({})), Buffer.alloc(5.2 * 1024 * 1024, 0x20)]))).toBe('R:E3');
    const [a] = await leggi(page, xml({ righe: [{ desc: 'Ore', q: '2.00', prezzo: '60', tot: '120.00' }], riepilogo: [{ imp: '120.00', iva: '0.00' }], totale: '120.00' }));
    expect([a.righe[0].prezzo, a.righe[0].pBad]).toEqual([null, true]);
    const [b] = await leggi(page, xml({ righe: [{ desc: 'Ore', q: '-1.00', prezzo: '60.00', tot: '60.00' }], riepilogo: [{ imp: '60.00', iva: '0.00' }], totale: '60.00' }));
    expect([b.righe[0].q, b.righe[0].qBad]).toEqual([null, true]);
  });

  test('XI22, XI23, XI23b, XI24: totale mancante o diverso dal riepilogo; XI25 saldo con acconto TD02', async () => {
    const [a] = await leggi(page, xml({ totale: null }));
    expect([a.totale, a.totAvviso]).toEqual([1000, 'manca']);
    const c23 = { righe: [{ desc: 'Lavoro', q: '1.00', prezzo: '1000.00', tot: '1000.00' }], cassa: [{ importo: '40.00' }], riepilogo: [{ imp: '1040.00', iva: '0.00' }], totale: '1040.00' };
    const [b] = await leggi(page, xml(c23)), [c] = await leggi(page, xml(Object.assign({}, c23, { riepilogo: [{ imp: '1000.00', iva: '0.00' }] })));
    expect([b.totale, b.totAvviso || null, c.totale, c.totAvviso, c.totaleFile, c.riepilogo]).toEqual([1040, null, 1040, 'diverso', 1040, 1000]);
    const [d] = await leggi(page, xml({ totale: '1500.00' }));
    expect([d.totale, d.totAvviso]).toEqual([1500, 'diverso']);
    const [e] = await leggi(page, xml({ td: 'TD02', numero: '7', totale: '300.00', righe: [{ desc: 'Acconto', q: '1.00', prezzo: '300.00', tot: '300.00' }], riepilogo: [{ imp: '300.00', iva: '0.00' }] }));
    const [f] = await leggi(page, xml({ numero: '8', righe: [{ desc: 'Lavoro', q: '1.00', prezzo: '1000.00', tot: '1000.00' }, { desc: 'acconto fattura 7/2026', q: '1.00', prezzo: '-300.00', tot: '-300.00' }], riepilogo: [{ imp: '700.00', iva: '0.00' }], totale: '700.00' }));
    expect([e.acconto, e.totale, f.totale]).toEqual([true, 300, 700]);
  });

  test('XI27, XI27b, XI27c, XI27d: ritenuta e contributi trattenuti, ricevuto e importo da pagare', async () => {
    const [a] = await leggi(page, xml(XI27)), [b] = await leggi(page, xml({ ritenute: XI27.ritenute }));
    expect([a.totale, a.ritenuta, a.ricevuto, a.pagAvviso || null, b.ricevuto]).toEqual([1000, 200, 800, null, 800]);
    const [c] = await leggi(page, xml({ ritenute: XI27.ritenute, pagamenti: ['1000.00'] }));
    expect([c.ricevuto, c.pagAvviso]).toEqual([800, { file: 1000, calc: 800 }]);
    const [d] = await leggi(page, xml({ ritenute: [{ tipo: 'RT01', importo: '100.00' }, { tipo: 'RT04', importo: '50.00' }], pagamenti: ['850.00'] }));
    expect([d.ricevuto, d.trattenute]).toEqual([850, [{ tipo: 'RT01', importo: 100 }, { tipo: 'RT04', importo: 50 }]]);
  });

  test('XI29 lotto con la seconda in USD; XH5 51 fatture, 501 righe, 250.000 elementi', async () => {
    const r = await leggi(page, xml([{ numero: '20' }, { numero: '21', divisa: 'USD' }]));
    expect([r[0].numero, r[1]]).toEqual(['20', 'E:E10']);
    expect(await leggi(page, xml(Array.from({ length: 51 }, (_, i) => ({ numero: String(i + 1) }))))).toBe('R:E5');
    const righe = Array.from({ length: 501 }, () => ({ desc: 'x', q: '1.00', prezzo: '1.00', tot: '1.00' }));
    expect(await leggi(page, xml({ righe, riepilogo: [{ imp: '501.00', iva: '0.00' }], totale: '501.00' }))).toEqual(['E:E6']);
    expect(await leggi(page, xml({ extraBody: '<a/>'.repeat(250000) }))).toBe('R:EG');
  });

  test('XH1, XH2, XH3, XH12: DOCTYPE, entità e foglio di stile rifiutati o ignorati, nessuna richiesta di rete', async () => {
    const rete = []; page.on('request', r => { if (!r.url().startsWith('http://localhost') && !r.url().startsWith('data:')) rete.push(r.url()); });
    const ent = `<?xml version="1.0"?><!DOCTYPE p:FatturaElettronica [<!ENTITY x "13">]>`, ext = `<?xml version="1.0"?><!DOCTYPE a [<!ENTITY e SYSTEM "https://esempio.invalid/x">]>`;
    const lol = `<?xml version="1.0"?><!DOCTYPE l [<!ENTITY a "aaaaaaaaaa"><!ENTITY b "&a;&a;&a;&a;&a;&a;&a;&a;&a;&a;"><!ENTITY c "&b;&b;&b;&b;&b;&b;&b;&b;&b;&b;">]>`;
    expect(await leggi(page, xml({ numero: '&x;' }, { testa: ent }))).toBe('R:E7');
    expect(await leggi(page, xml({ numero: '&e;' }, { testa: ext }))).toBe('R:E7');
    expect(await leggi(page, xml({ numero: '&c;' }, { testa: lol }))).toBe('R:E7');
    const [s] = await leggi(page, xml({}, { testa: '<?xml version="1.0"?><?xml-stylesheet type="text/xsl" href="https://esempio.invalid/f.xsl"?>' }));
    expect(s.totale).toBe(1000);
    await page.waitForTimeout(300); expect(rete).toEqual([]);
  });

  test('XH8: il tipo si decide dal contenuto; XH9 .p7m DER, BER, PEM, base64, firma su firma; XH10, XH11', async () => {
    const html = Buffer.from('<!doctype html><html><body>x</body></html>');
    expect(await leggi(page, html, { nome: 'fattura.xml' })).toBe('R:E7');
    expect(await page.evaluate(b => FattXml.tipo(new Uint8Array(b)), [...PDF_FINTO])).toBe('pdf');
    const t = xml(XI1), tot = {};
    for (const m of ['der', 'ber', 'pem', 'b64']) tot[m] = (await leggi(page, firma(t, m, 'f' + m)))[0].totale;
    tot.doppia = (await leggi(page, firma(firma(t, 'der', 'in').toString('latin1'), 'der', 'out')))[0];
    expect(tot.der + tot.ber + tot.pem + tot.b64).toBe(4168);
    const p = firma(t, 'der', 'taglia');
    expect([await leggi(page, p.subarray(0, p.length - 400)), await leggi(page, staccata(t))]).toEqual(['R:E8', 'R:E8']);
    expect([(await leggi(page, firma(xml({ divisa: 'USD' }), 'der', 'usd')))[0], (await leggi(page, firma(xml({}, { cedente: '11111111115' }), 'der', 'ced')))[0]]).toEqual(['E:E10', 'E:E11']);
  });

  test('XH13: nome del file ripulito; XH16: niente email, PEC, telefono, codice destinatario e IBAN nei dati letti', async () => {
    const n = await page.evaluate(() => ['../../x', 'FPR 13/2026', 'A'.repeat(25), '13', '13/2026'].map(v => FattAllega.nomeStd(FattCalc.testo(v, 20), 2026, 'xml')));
    expect(n).toEqual(['Fattura x-2026.xml', 'Fattura FPR-13-2026.xml', `Fattura ${'A'.repeat(20)}-2026.xml`, 'Fattura 13-2026.xml', 'Fattura 13-2026.xml']);
    const [d] = await leggi(page, xml(XI27, { cliente: { pec: 'cliente@pec.esempio.invalid', email: 'c@esempio.invalid', tel: '0211111111' }, pecDest: 'dest@pec.esempio.invalid' }));
    const s = JSON.stringify(d);
    for (const v of ['pec.esempio', 'c@esempio', '0211111111', 'ABC1234', 'IT60X0542811101000000123456', 'trasmittente']) expect(s).not.toContain(v);
  });

  // ---------- ritocchi di P3: prove nuove di 03 (revisione §4) ----------
  test('XH20 (03 C1): .p7m BER con 200.000 pezzi vuoti → E8 in meno di 1 secondo; un .p7m normale a pezzi si legge ancora', async () => {
    const t = await page.evaluate(b => { const u = new Uint8Array(b), t0 = performance.now(); let r; try { FattXml.leggiFile(u, { piva: '', oggi: '2026-11-19' }, 'x.p7m'); r = 'letto'; } catch (e) { r = e.cod || e.message; } return { r, ms: performance.now() - t0, tipo: FattXml.tipo(u) }; }, [...p7mPezzi(20, 10000)]);
    expect([t.tipo, t.r]).toEqual(['p7m', 'E8']);
    expect(t.ms).toBeLessThan(1000);
    expect((await leggi(page, firma(xml(XI1), 'ber', 'xh20')))[0].totale).toBe(1042);
  });

  test('XH21 (03 C2): numero oltre 20 caratteri → vuoto con «Controlla», mai tagliato; due numeri di 25 uguali nei primi 20 non diventano lo stesso', async () => {
    const [a] = await leggi(page, xml({ numero: 'A'.repeat(21) }));
    expect([a.numero, a.bad.numero]).toEqual(['', true]);
    const r = await leggi(page, xml([{ numero: 'FPR-2026-0000000013-AAAAA' }, { numero: 'FPR-2026-0000000013-BBBBB' }]));
    expect(r.map(x => [x.numero, x.bad.numero])).toEqual([['', true], ['', true]]);
    const [b] = await leggi(page, xml({ numero: 'B'.repeat(20) }));
    expect([b.numero, !!b.bad.numero]).toEqual(['B'.repeat(20), false]);
  });

  test('XH22 (03 C3): blocchi doppi → E7 (cedente, cliente, dati del documento, beni e servizi, intestazione); i blocchi che si ripetono restano buoni', async () => {
    expect(await leggi(page, doppio(xml(), 'CedentePrestatore', '11111111115'))).toEqual(['E:E7']);
    expect(await leggi(page, doppio(xml(), 'CessionarioCommittente', '11111111115'))).toEqual(['E:E7']);
    expect(await leggi(page, doppio(xml(), 'DatiGeneraliDocumento'))).toEqual(['E:E7']);
    expect(await leggi(page, doppio(xml(), 'DatiBeniServizi'))).toEqual(['E:E7']);
    expect(await leggi(page, doppio(xml(), 'FatturaElettronicaHeader'))).toBe('R:E7');
    // si ripetono: due ritenute, due pagamenti, due righe, due fatture nello stesso file
    const [d] = await leggi(page, xml({ ritenute: [{ tipo: 'RT01', importo: '100.00' }, { tipo: 'RT01', importo: '100.00' }], pagamenti: ['400.00', '400.00'] }));
    expect([d.ritenuta, d.ricevuto, d.pagAvviso]).toEqual([200, 800, null]);
    expect((await leggi(page, xml([{ numero: '20' }, { numero: '21' }]))).map(x => x.numero)).toEqual(['20', '21']);
  });
});

// ======================= parte 2 · finestra, archivio, dettaglio (02 t95) =======================
test.describe('v28 · allegare una fattura (02 t95)', () => {
  test('schermata 1 → 2 → 6: XML letto, salvato, riga in archivio, dettaglio con la ritenuta e «Scarica il file» (XI27)', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI }); await base(page);
    await page.evaluate(() => { tab = 'fat'; render(); });
    await expect(page.locator('#faAllegaBtn')).toHaveText('📂 Allega una fattura');
    await expect(page.locator('.faallnota')).toHaveText('File XML della fattura elettronica (anche firmato .p7m) o PDF.');
    await expect(page.locator('#fzFile')).toHaveAttribute('accept', '.xml,.p7m,.pdf,application/pdf,text/xml,application/xml,application/pkcs7-mime');
    await allega(page, xml(XI27), 'Mario Rossi fattura.xml');
    await expect(page.locator('#fzTitle')).toHaveText('Fattura da importare');
    await expect(page.locator('.fztesta')).toHaveText('Soldirini ha letto questi dati dal file. Controllali prima di salvare: puoi correggerli tutti.');
    await expect(page.locator('#fzNomeStd')).toHaveText('Si salva come «Fattura 13-2026.xml».');
    await expect(page.locator('#fzRic')).toHaveValue('800,00');
    await expect(page.locator('#fzBody .fzrit')).toHaveText(RIT('200,00'));
    await expect(page.locator('#fzBody')).toContainText('Cliente già in elenco. In questa fattura restano i dati del file.');
    await salvata(page);
    await expect(page.locator('#toast')).toHaveText('✓ Fattura 13/2026 salvata.');
    await expect(page.locator('#faTitle')).toHaveText('Fattura 13/2026');
    await expect(page.locator('#faBody .kv > span:first-child')).toHaveText(['Data', 'Tipo', 'Totale', 'Ritenuta d’acconto', 'In arrivo']);
    await expect(page.locator('#faBody .kv.big b')).toHaveText('800,00 €');
    await expect(page.locator('#faBody .fafile')).toContainText('Fattura 13-2026.xml');
    await expect(page.locator('#faBody [data-fd="scaricaxml"]')).toHaveText('Scarica il file');
    await expect(page.locator('#faBody [data-fd="invia"], #faBody [data-fd="doc"]')).toHaveCount(0);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-fd="scaricaxml"]')]);
    expect([dl.suggestedFilename(), fs.readFileSync(await dl.path()).toString()]).toEqual(['Fattura 13-2026.xml', xml(XI27)]);
    // pagata: Entrati +800 (soldi), stima P1 +1000 (totale)
    await page.fill('#faInc', '2026-11-10'); await page.click('[data-fd="fapaga"]');
    expect([await mese(page, '2026-11'), await incAnno(page)]).toEqual([800, 1000]);
    await page.evaluate(() => { FattNuova.chiudi(); tab = 'fat'; render(); });
    await expect(page.locator('.fariga .far2').first()).toContainText('02/11/2026 · XML allegato · ricevuti 800,00 €');
    await expect(page.locator('.fariga .amt').first()).toHaveText('1.000,00 €');
    expect(await page.evaluate(() => Object.values(D().clienti).map(c => c.piva))).toContain(PIVA_C);
    expect(errori).toEqual([]);
  });

  test('E1-E13 sotto il pulsante (testi di 02 §4), [Scrivi tu i dati] solo dove serve; dopo un errore non resta niente (XA11)', async ({ browser }) => {
    test.setTimeout(180000);
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI }); await base(page);
    const zip = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0, 0, 0, 0]);
    const grande = Buffer.concat([PDF_FINTO, Buffer.alloc(5 * 1024 * 1024 + 10)]);
    const casi = [['E1', Buffer.from('ciao a tutti'), 'nota.txt'], ['E2', zip, 'fatture.zip'], ['E3', Buffer.concat([Buffer.from(xml({})), Buffer.alloc(5.2 * 1024 * 1024, 0x20)]), 'f.xml'],
      ['E4', grande, 'f.pdf'], ['E5', xml(Array.from({ length: 51 }, (_, i) => ({ numero: String(i + 1) })))], ['E6', xml({ righe: Array.from({ length: 501 }, () => ({ desc: 'x', q: '1.00', prezzo: '1.00', tot: '1.00' })), riepilogo: [{ imp: '501.00', iva: '0.00' }], totale: '501.00' })],
      ['E7', '<html><body>x</body></html>'], ['E8', firma(xml({}), 'der', 'e8').subarray(0, 300), 'f.xml.p7m'], ['E9', Buffer.from('ciao'), 'fattura.pdf'], ['E10', xml({ divisa: 'USD' })], ['E11', xml({}, { cedente: '11111111115' })],
      ['E12', xml({ td: 'TD17' })], ['E13', xml({ righe: [{ desc: 'a', q: '1.00', prezzo: '0.00', tot: '0.00' }], riepilogo: [{ imp: '0.00', iva: '0.00' }], totale: '0.00' })]];
    for (const [cod, buf, nome] of casi) {
      await allega(page, buf, nome || 'f.xml');
      await expect(page.locator('#fzErr .err-t'), cod).toHaveText(ERR[cod]);
      await expect(page.locator('#fzErr [data-fzscrivi]'), cod).toHaveCount(['E6', 'E7', 'E8', 'E10'].includes(cod) ? 1 : 0);
      expect(await niente(page), cod).toEqual({ fatture: 0, file: 0, input: '', modal: false });
    }
    // [Scrivi tu i dati] dopo E10: finestra «Fattura da allegare» senza file (02 §3)
    await allega(page, xml({ divisa: 'USD' })); await page.click('#fzErr [data-fzscrivi]');
    await expect(page.locator('#fzTitle')).toHaveText('Fattura da allegare');
    await expect(page.locator('#fzBody .fafn').first()).toHaveText('Nessun file');
    expect(errori).toEqual([]);
  });

  test('E14 senza partita IVA: campo, «Si salva anche in Impostazioni.», poi il file si legge da solo', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI }); await base(page, { fatt: null });
    await allega(page, xml({}));
    await expect(page.locator('.fzerr .err-t')).toHaveText(ERR.E14);
    await expect(page.locator('#fzPivaUNota')).toHaveText('Si salva anche in Impostazioni.');
    await page.fill('#fzPivaU', PIVA_U);
    await expect(page.locator('#fzModal')).toBeVisible();
    expect(await page.evaluate(() => D().piva.fatt.piva)).toBe(PIVA_U);
    // P2 corretto (02 t95 §4): la stessa frase nella nuova fattura
    expect(await page.evaluate(() => { D().piva.fatt.piva = ''; FattAllega.chiudi(); FattNuova.nuova(); return $('faPivaUNota').textContent; })).toBe('Si salva anche in Impostazioni.');
    expect(errori).toEqual([]);
  });

  test('uscita: ✕ chiede «Esco senza salvare?»; «Esci senza salvare» non lascia niente (XH18, XS5)', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI }); await base(page);
    await allega(page, firma(xml(XI1), 'der', 'usc'), 'f.xml.p7m');
    await expect(page.locator('#fzBody')).toContainText('Fattura elettronica firmata (.p7m)');
    await page.click('#fzClose');
    await expect(page.locator('#dlgMsg')).toHaveText('Esco senza salvare? Il file non resta in Soldirini.');
    await expect(page.locator('#dlgBtns button')).toHaveText(['Salva nell’archivio', 'Esci senza salvare']);
    await page.click('#dlgBtns button:has-text("Esci senza salvare")');
    expect(await niente(page)).toEqual({ fatture: 0, file: 0, input: '', modal: false });
    expect(await page.evaluate(() => Object.keys(D().clienti))).toEqual(['c1']);
    expect(errori).toEqual([]);
  });

  test('XI27c pillole del ricevuto, XI27d due riquadri, XI7 avviso sanitari, XI22 avviso del totale', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI }); await base(page, { conf: { sanitaria: true } });
    await allega(page, xml({ ritenute: XI27.ritenute, pagamenti: ['1000.00'] }));
    await expect(page.locator('#fzPagW')).toHaveText('⚠ Controlla l’importo ricevuto: nel file c’è scritto 1.000,00 da pagare, ma totale meno ritenuta fa 800,00.');
    await page.click('[data-fzpill="1000"]'); await expect(page.locator('#fzRic')).toHaveValue('1.000,00');
    await salvata(page); await expect(page.locator('#faBody .kv.big b')).toHaveText('1.000,00 €');
    await page.evaluate(() => FattNuova.chiudi());
    await allega(page, xml({ numero: '14', ritenute: [{ tipo: 'RT01', importo: '100.00' }, { tipo: 'RT04', importo: '50.00' }], pagamenti: ['850.00'] }));
    await expect(page.locator('#fzBody .fzrit')).toHaveText([RIT('100,00'), '⚠ In questa fattura il cliente ha trattenuto 50,00 € di contributi ENASARCO. Se non sai come contano, chiedi al commercialista.']);
    await expect(page.locator('#fzRic')).toHaveValue('850,00');
    await page.click('[data-fzannulla]'); await page.click('#dlgBtns button:has-text("Esci senza salvare")');
    await allega(page, xml({ numero: '15', totale: null }, { cliente: { cf: 'RSSMRA80A01H501U', nomeP: 'Mario', cognome: 'Esempio' } }));
    await expect(page.locator('#fzTotW')).toHaveText('⚠ Controlla il totale: nel file non c’è. Soldirini l’ha calcolato da imponibile più IVA.');
    await expect(page.locator('#fzBody .note').first()).toContainText('Questa fattura elettronica è intestata a una persona.');
    expect(errori).toEqual([]);
  });

  test('XI28 doppione T8; §5.2 il numero di una copia di cortesia senza XML: «Aggiungi il file», uguale senza finestra, diverso con la domanda', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI }); await base(page);
    await allega(page, xml(XI1)); await salvata(page); await page.evaluate(() => FattNuova.chiudi());
    await allega(page, xml(XI1)); await salva(page);
    await expect(page.locator('#fzNumErr')).toHaveText('Il numero 13/2026 c’è già (Beta Studio Esempio Srl, 02/11/2026).');
    await page.click('[data-fzannulla]'); await page.click('#dlgBtns button:has-text("Esci senza salvare")');
    // copia di cortesia 14/2026 da 1.042,00 del 19/11 (P2): stesso numero, data e totale → si aggiunge senza finestra
    const cid = await conFattura(page, { id: 'cc', numero: 14 });
    await allega(page, xml(Object.assign({}, XI1, { numero: '14', data: '2026-11-19' })));
    await salva(page);
    await expect(page.locator('#fzNumErr')).toContainText('La 14/2026 c’è già come copia di cortesia (Cliente Esempio Srl). Aggiungi questo file a quella?');
    await page.click('[data-fzacopia]');
    await expect(page.locator('#toast')).toHaveText('✓ File allegato alla 14/2026.');
    expect(await page.evaluate(async id => [Fatture.fattura(id).allegato.tipo, (await soldiriniFile.fget('fattx|' + id)).nome, Fatture.fattura(id).totali.totale], cid)).toEqual(['xml', 'Fattura 14-2026.xml', 1042]);
    await expect(page.locator('#faBody .fafile')).toContainText('Fattura 14-2026.xml');
    // dal dettaglio di un'altra copia, con un totale diverso: la domanda, «Allega lo stesso»
    await page.evaluate(() => FattNuova.chiudi()); await conFattura(page, { id: 'cd', numero: 16 }); await page.evaluate(() => FattNuova.dettaglio('cd'));
    await allegaDa(page, '[data-fd="allegaxml"]', xml(Object.assign({}, XI1, { numero: '16', data: '2026-11-19', totale: '1040.00' })));
    await expect(page.locator('#dlgMsg')).toHaveText('Il file non corrisponde alla copia 16/2026: nel file il totale è 1.040,00 €, nella copia 1.042,00 €. La copia non cambia.');
    await page.click('#dlgBtns button:has-text("Allega lo stesso")');
    await expect(page.locator('#toast')).toHaveText('✓ File allegato alla 16/2026.');
    expect(await page.evaluate(() => Fatture.fattura('cd').totali.totale)).toBe(1042);
    expect(errori).toEqual([]);
  });

  test('XI29 lotto: «questa è la 1 di 3», la 2 in USD saltata con il motivo, toast «2 fatture su 3 salvate»', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI }); await base(page);
    await allega(page, xml([{ numero: '20' }, { numero: '21', divisa: 'USD' }, { numero: '22' }]));
    await expect(page.locator('.fzlotto')).toHaveText('Il file contiene 3 fatture: questa è la 1 di 3.');
    await expect(page.locator('[data-fzsalva]')).toHaveText('Salva e vai alla 3 di 3');
    await salva(page);
    await expect(page.locator('.fzlotto')).toHaveText('Il file contiene 3 fatture: questa è la 3 di 3.');
    await expect(page.locator('#fzBody .err-t')).toHaveText('La fattura 2 di 3 non si può importare: non è in euro.');
    await salvata(page);
    await expect(page.locator('#toast')).toHaveText('✓ 2 fatture su 3 salvate.');
    expect(await page.evaluate(() => Fatture.vive().map(f => f.numTesto).sort())).toEqual(['20', '22']);
    expect(errori).toEqual([]);
  });

  test('schermata 5: PDF «Fattura da allegare», dati a mano con ritenuta; errori «Scrivi il totale», «La ritenuta deve essere meno del totale»', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI }); await base(page);
    await allega(page, PDF_FINTO, 'fattura.pdf', 'application/pdf');
    await expect(page.locator('#fzTitle')).toHaveText('Fattura da allegare');
    await expect(page.locator('.fztesta')).toHaveText('Soldirini non legge i dati dal PDF: scrivi tu numero, data, cliente e totale. Li trovi sulla fattura.');
    await expect(page.locator('#fzNomeStd')).toBeHidden(); // 02 B4: senza numero la riga non si vede
    await salva(page);
    await expect(page.locator('#fzTotErr')).toHaveText('Scrivi il totale della fattura.');
    await page.fill('#fzNum', '30'); await page.fill('#fzData', '2026-11-12'); await page.click('#fzCli'); await page.click('[data-fzcl="c1"]');
    await expect(page.locator('#fzNomeStd')).toHaveText('Si salva come «Fattura 30-2026.pdf».');
    await page.fill('#fzTot', '1000'); await page.click('.fzfac summary'); await page.fill('#fzRit', '1000'); await page.locator('#fzRit').blur();
    await expect(page.locator('#fzRitErr')).toHaveText('La ritenuta deve essere meno del totale.');
    await expect(page.locator('#fzTot')).toHaveValue('1.000,00'); await expect(page.locator('#fzRit')).toHaveValue('1.000,00'); // 02 B5
    await page.fill('#fzRit', '200'); await page.locator('#fzRit').blur();
    await expect(page.locator('#fzRit')).toHaveValue('200,00');
    await expect(page.locator('#fzRic')).toHaveValue('800,00');
    await salvata(page);
    await expect(page.locator('#toast')).toHaveText('✓ Fattura 30/2026 salvata.');
    await expect(page.locator('#faBody .kv > span:first-child')).toHaveText(['Data', 'Tipo', 'Totale', 'Ritenuta d’acconto', 'In arrivo']);
    await expect(page.locator('#faBody .kv').nth(1)).toContainText('PDF allegato');
    await expect(page.locator('#faBody .fafile [data-fd]')).toHaveText(['Invia al cliente', 'Apri il PDF']);
    expect(await page.evaluate(async () => { const f = Fatture.vive()[0], x = await soldiriniFile.fget('fattx|' + f.id); return [x.nome, x.tipo, f.totali.ricevuto, (await FattPdf.blob(f.id)).nome]; })).toEqual(['Fattura 30-2026.pdf', 'application/pdf', 800, 'Fattura 30-2026.pdf']);
    expect(errori).toEqual([]);
  });

  test('§5.3 scartata con XML: [Allega l’XML corretto], numero e data devono restare, il file nuovo sostituisce il vecchio', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI }); await base(page);
    await allega(page, xml({ numero: '15', data: '2026-11-19' })); await salvata(page);
    const id = await page.evaluate(() => Fatture.vive()[0].id);
    await page.click('[data-fd="corr"]'); await page.click('#dlgMsg [data-o]:has-text("Lo SdI l’ha scartata")'); await page.click('#dlgBtns button:has-text("Segna scartata")'); // v30: scelte in righe
    await expect(page.locator('#faBody [data-fd="allegaxml"]')).toHaveText('Allega l’XML corretto');
    await expect(page.locator('#faBody [data-fd="correggi"]')).toHaveCount(0);
    await allegaDa(page, '[data-fd="allegaxml"]', xml({ numero: '16', data: '2026-11-19', totale: '1100.00' }));
    await expect(page.locator('.fztesta + p')).toHaveText('Correzione della fattura scartata 15/2026.'); // 02 B3: in cima
    await expect(page.locator('#fzAvvNum .faavv')).toHaveCount(0); // 02 B3: niente T9 e T10 nella correzione
    await salva(page);
    await expect(page.locator('.g2 #fzNumErr')).toHaveCount(0); // 02 B3: errore a tutta larghezza, sotto i due campi
    await expect(page.locator('#fzNumErr')).toHaveText('Deve restare 15/2026 del 19/11/2026: la fattura corretta si rimanda con lo stesso numero e la stessa data.');
    await page.fill('#fzNum', '15'); await salvata(page);
    await expect(page.locator('#toast')).toHaveText('✓ Fattura 15/2026 corretta.');
    expect(await page.evaluate(async id => [Fatture.vive().length, Fatture.fattura(id).stato, Fatture.fattura(id).totali.totale, (await (await soldiriniFile.fget('fattx|' + id)).blob.text()).includes('1100.00')], id)).toEqual([1, 'scartata', 1100, true]);
    await page.click('[data-fd="rimandata"]'); expect(await page.evaluate(id => Fatture.fattura(id).stato, id)).toBe('emessa');
    expect(errori).toEqual([]);
  });

  test('XH15: un blocco Allegati da 3 MB non si apre; la riga P3-6 lo dice e il file salvato resta intero', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI }); await base(page);
    const s = xml({ allegati: 1, allegatoB64: 'QUFB'.repeat(3 * 1024 * 1024 / 4) });
    await allega(page, s);
    await expect(page.locator('#fzBody')).toContainText('Dentro il file c’è 1 allegato: Soldirini non lo apre, ma resta nel file salvato.');
    await salvata(page);
    expect(await page.evaluate(async () => (await soldiriniFile.fget('fattx|' + Fatture.vive()[0].id)).blob.size)).toBe(Buffer.byteLength(s));
    expect(errori).toEqual([]);
  });

  test('XH6, XH7: testo del file sempre come testo (finestra, dettaglio, archivio); il nome del file scelto anche', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI }); await base(page);
    const brutto = '<img src=x onerror="window.__x=1">‮؜', cl = '"><svg onload="window.__x=2">';
    const s = xml({ righe: [{ desc: brutto, q: '1.00', prezzo: '1000.00', tot: '1000.00' }] }, { cliente: { nome: cl } }).replace('</Descrizione>', '<![CDATA[<script>window.__x=3</script>]]></Descrizione>');
    await allega(page, s, '<img src=x onerror=window.__x=4>.xml');
    await expect(page.locator('#fzD0')).toHaveValue(new RegExp('^<img src=x'));
    await expect(page.locator('#fzBody .fzcl b')).toHaveText(cl);
    await expect(page.locator('#fzBody .fafn b').first()).toHaveText('<img src=x onerror=window.__x=4>.xml');
    await salvata(page);
    await expect(page.locator('#faBody h3').first()).toContainText(cl);
    await page.evaluate(() => { FattNuova.chiudi(); tab = 'fat'; render(); });
    expect(await page.evaluate(() => [window.__x, document.querySelectorAll('#fatBody img, #fatBody svg:not([aria-hidden]), #fatBody script').length])).toEqual([undefined, 0]);
    expect(errori).toEqual([]);
  });
});

// ======================= parte 3 · pro-forma pagato e fattura XML (04 t95 §4) =======================
test.describe('v28 · pro-forma pagato → [Allega l’XML] (XI30-XI30d)', () => {
  const conPF = page => conFattura(page, { id: 'pf3', tipoDoc: 'pro-forma', serie: 'PF', numero: 3, righe: [{ desc: 'Grafica', q: 1, prezzo: 500 }], mesi: [], pid: '', stato: 'pagata', dataIncasso: '2026-11-25', data: '2026-11-20' });
  const xmlPF = (tot, rit) => xml(Object.assign({ numero: '15', data: '2026-11-26', righe: [{ desc: 'Grafica', q: '1.00', prezzo: tot, tot }], riepilogo: [{ imp: tot, iva: '0.00' }], totale: tot }, rit ? { ritenute: [{ tipo: 'RT01', importo: rit }] } : {}));
  const OGGI2 = '2026-11-28T10:00:00+01:00';
  async function daPF(page, buf) {
    await page.evaluate(() => FattNuova.dettaglio('pf3'));
    await expect(page.locator('#faBody [data-fd="hofatto"]')).toHaveText('Ho fatto la fattura elettronica');
    await allegaDa(page, '#faBody [data-fd="allegaxml"]', buf);
    await expect(page.locator('#fzBody .fadapf')).toHaveText('Dal pro-forma PF 3/2026: allega la fattura elettronica fatta per questo pagamento.');
    await expect(page.locator('#fzBody')).toContainText('Pagata il 25/11/2026, come il pro-forma PF 3/2026.');
  }
  const GRIGIA = 'Se il cliente ha pagato un’altra cifra, dopo il salvataggio correggila nel pro-forma, con «Correggi l’importo».'; // 02 A4 F5

  test('XI30, XI30b: PF 522 pagato, XML 520 → soldi 522, stima +520, avviso; corretto il ricevuto del PF a 520 → 520 e nessun avviso', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI2 }); await base(page); await conPF(page);
    expect([await mese(page, '2026-11'), await incAnno(page)]).toEqual([522, 522]);
    await daPF(page, xmlPF('520.00'));
    await expect(page.locator('#fzPfW')).toHaveText('⚠ Controlla: il pro-forma PF 3/2026 era di 522,00 €, questa fattura è di 520,00 €.');
    await expect(page.locator('#fzPfW + p')).toHaveText(GRIGIA);
    await salvata(page);
    expect([await mese(page, '2026-11'), await incAnno(page)]).toEqual([522, 520]);
    await expect(page.locator('#faBody .faavv')).toHaveText('⚠ Controlla: il pro-forma PF 3/2026 era di 522,00 €, questa fattura è di 520,00 €.');
    // XI30b: dal pro-forma, «Importo ricevuto» → Correggi → 520
    await page.evaluate(() => FattNuova.dettaglio('pf3'));
    await expect(page.locator('#faBody h3').first()).toContainText('Diventato fattura 15/2026');
    await expect(page.locator('#faBody [data-fd="ricpf"]')).toHaveText('Correggi l’importo'); // 02 A4 F1
    await expect(page.locator('#faBody')).toContainText('Un pro-forma salvato non cambia negli importi.'); // 02 B6
    await page.click('[data-fd="ricpf"]'); await page.fill('#faRicPF', '520'); await page.click('[data-fd="salvaric"]');
    await expect(page.locator('#toast')).toHaveText('✓ Importo ricevuto cambiato.'); // 02 A4 F4
    expect([await mese(page, '2026-11'), await incAnno(page)]).toEqual([520, 520]);
    const fid = await page.evaluate(() => Fatture.fattura('pf3').collegata);
    await page.evaluate(id => FattNuova.dettaglio(id), fid);
    await expect(page.locator('#faBody .faavv')).toHaveCount(0);
    // solo l'importo ricevuto si corregge; un importo vuoto non si salva
    await page.evaluate(() => FattNuova.dettaglio('pf3')); await page.click('[data-fd="ricpf"]'); await page.fill('#faRicPF', ''); await page.click('[data-fd="salvaric"]');
    await expect(page.locator('#faRicPFErr')).toHaveText('Scrivi l’importo arrivato.'); // 02 A4 F3
    await page.fill('#faRicPF', '0'); await page.click('[data-fd="salvaric"]');
    await expect(page.locator('#faRicPFErr')).toHaveText('L’importo arrivato deve essere più di 0.');
    expect(errori).toEqual([]);
  });

  test('XI30c: PF 522, XML 522 con ritenuta 100 → soldi 522, stima +522, avviso «422,00 € ricevuti» e frase della ritenuta; XI30d: stesso totale, nessun avviso', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI2 }); await base(page); await conPF(page);
    await daPF(page, xmlPF('522.00', '100.00'));
    await expect(page.locator('#fzPfW')).toHaveText('⚠ Controlla: il pro-forma PF 3/2026 era di 522,00 €, questa fattura è di 422,00 € ricevuti.');
    await expect(page.locator('#fzBody .fzrit')).toHaveText(RIT('100,00'));
    await salvata(page);
    expect([await mese(page, '2026-11'), await incAnno(page)]).toEqual([522, 522]);
    const B = await nuovoDispositivo(browser, { ora: OGGI2 }); await base(B.page); await conPF(B.page);
    await daPF(B.page, xmlPF('522.00'));
    await expect(B.page.locator('#fzPfW')).toHaveCount(0);
    await salvata(B.page);
    expect([await mese(B.page, '2026-11'), await incAnno(B.page)]).toEqual([522, 522]);
    await expect(B.page.locator('#faBody .faavv')).toHaveCount(0);
    expect(errori).toEqual([]); expect(B.errori).toEqual([]);
  });

  test('XI-R1: stima P1 sul lordo (20.000 incassati, di cui XI27 con 200 di ritenuta): reddito 15.600, imposta 1.729,96 (dalla 67, D3: contributi dell’anno stimati se non scritti; prima 2.340)', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI }); await base(page);
    await conFattura(page, { id: 'g1', numero: 1, righe: [{ desc: 'Lavori', q: 1, prezzo: 19000 }], mesi: [], pid: '', stato: 'pagata', dataIncasso: '2026-06-10', data: '2026-06-10' });
    await page.evaluate(() => { D().fatture.g1.totali = Object.assign({}, D().fatture.g1.totali, { totale: 19000 }); changed(); });
    await allega(page, xml(Object.assign({ numero: '13' }, XI27)));
    await page.click('#fzPagata'); await page.fill('#fzInc', '2026-11-10'); await salvata(page);
    const S = await page.evaluate(() => { const s = Piva.stimaDi(2026); return [s.I.inc, s.reddito, s.imposta]; });
    expect(S).toEqual([20000, 15600, 1729.96]);
    expect(errori).toEqual([]);
  });
});

// ======================= parte 4 · Drive, copia di sicurezza, telefono con la v27 (03 t95) =======================
test.describe('v28 · file allegati su Drive e nella copia di sicurezza', () => {
  test('con Google: il file va nella cartella dell’anno con il nome rifatto e appProperties solo id e tipo; da un altro telefono si scarica da Drive', async ({ browser }) => {
    const drive = new DriveFinto();
    const A = await nuovoDispositivo(browser, { drive, ora: OGGI }); await accedi(A.page); await base(A.page); await aspettaSync(A.page);
    const p7 = firma(xml(XI1), 'der', 'drive');
    await allega(A.page, p7, 'Mario Rossi fattura.xml.p7m'); await salvata(A.page);
    const id = await A.page.evaluate(() => Fatture.vive()[0].id);
    await A.page.waitForFunction(id => D().fatture[id].allegato.id && !D().fatture[id].allDaCaricare, id);
    const F = Object.values(drive.file).filter(f => f.name === 'Fattura 13-2026.xml.p7m');
    expect(F.length).toBe(1);
    expect([F[0].appProperties, F[0].mimeType, drive.file[F[0].parents[0]].name, Buffer.compare(Buffer.from(F[0].corpo), p7)]).toEqual([{ soldirini: 'fattura-file', fid: id }, 'application/pkcs7-mime', '2026', 0]);
    expect(Object.values(drive.file).some(f => /Mario|Rossi/.test(f.name))).toBe(false);
    await expect(A.page.locator('#faBody .fafile')).toContainText('Drive › Soldirini › Partita IVA › 2026');
    await aspettaSync(A.page);
    const B = await nuovoDispositivo(browser, { drive, ora: OGGI }); await accediEsistente(B.page);
    await B.page.evaluate(id => FattNuova.dettaglio(id), id);
    const [dl] = await Promise.all([B.page.waitForEvent('download'), B.page.click('[data-fd="scaricaxml"]')]);
    expect([dl.suggestedFilename(), Buffer.compare(fs.readFileSync(await dl.path()), p7)]).toEqual(['Fattura 13-2026.xml.p7m', 0]);
    // 03 d1: un file cambiato su Drive (qui un HTML al posto del .p7m) non passa da forma(): non si scarica e non va nella memoria del telefono
    F[0].corpo = Buffer.from('<html><script>alert(1)</script></html>');
    const C = await nuovoDispositivo(browser, { drive, ora: OGGI }); await accediEsistente(C.page);
    await C.page.evaluate(id => FattNuova.dettaglio(id), id);
    await C.page.click('[data-fd="scaricaxml"]');
    await expect(C.page.locator('#toast')).toHaveText('Il file non si scarica: riprova più tardi.');
    expect(await C.page.evaluate(async i => !!(await soldiriniFile.fget('fattx|' + i)), id)).toBe(false);
    expect(A.errori).toEqual([]); expect(B.errori).toEqual([]); expect(C.errori).toEqual([]);
  });

  test('copia di sicurezza: gli allegati entrano e si riprendono; XH17 un .xml che è un HTML e un .p7m oltre 5 MB si saltano e si contano', async ({ browser }) => {
    test.setTimeout(120000);
    const A = await nuovoDispositivo(browser, { ora: OGGI }); await base(A.page);
    await allega(A.page, xml(XI1)); await salvata(A.page); await A.page.evaluate(() => FattNuova.chiudi());
    await allega(A.page, firma(xml({ numero: '17' }), 'der', 'cp'), 'x.p7m'); await salvata(A.page); await A.page.evaluate(() => FattNuova.chiudi());
    await allega(A.page, xml({ numero: '18' })); await salvata(A.page); await A.page.evaluate(() => FattNuova.chiudi());
    const ids = await A.page.evaluate(() => Object.fromEntries(Fatture.vive().map(f => [f.numTesto, f.id])));
    const copia1 = Buffer.from(await A.page.evaluate(async () => [...await Copia.crea(null)]));
    // file cambiati da altri dentro la copia: il 18 è un HTML, il 17 diventa un .p7m di 6 MB
    await A.page.evaluate(async ([a, b]) => {
      await soldiriniFile.fset('fattx|' + a, { nome: 'x.xml', tipo: 'application/xml', blob: new Blob(['<html><script>alert(1)</script></html>'], { type: 'application/xml' }) });
      const g = new Uint8Array(6 * 1024 * 1024); g[0] = 0x30; await soldiriniFile.fset('fattx|' + b, { nome: 'x.p7m', tipo: 'application/pkcs7-mime', blob: new Blob([g]) });
    }, [ids['18'], ids['17']]);
    const copia2 = Buffer.from(await A.page.evaluate(async () => [...await Copia.crea(null)]));
    for (const [copia, attesi] of [[copia1, ['Fattura 13-2026.xml', 'Fattura 17-2026.xml.p7m', 'Fattura 18-2026.xml']], [copia2, ['Fattura 13-2026.xml', null, null]]]) {
      const B = await nuovoDispositivo(browser, { ora: OGGI });
      await B.page.evaluate(() => { tab = 'pro'; render(); (e => { for (let d = e && e.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; })($('cpBox')); document.querySelector('#cpBox [data-cp=riprendi]').click(); });
      await B.page.setInputFiles('#cpFile', { name: 'copia-esempio.soldirini', mimeType: 'application/octet-stream', buffer: copia });
      await B.page.click('[data-cp=usa]');
      await expect(B.page.locator('#toast')).toContainText('✓ Copia ripresa');
      if (copia === copia2) await expect(B.page.locator('#toast')).toContainText('2 file allegati alle fatture non si leggevano, quindi Soldirini non li ha ripresi. Se sono su Google Drive, li riprendi con «Scarica il file» in ogni fattura.'); // 02 A2
      await B.page.waitForTimeout(300);
      expect(await B.page.evaluate(async I => { const o = []; for (const n of ['13', '17', '18']) { const x = await soldiriniFile.fget('fattx|' + I[n]); o.push(x ? x.nome : null); } return o; }, ids)).toEqual(attesi);
      expect(B.errori).toEqual([]);
    }
    expect(A.errori).toEqual([]);
  });

  test('XH20 (03 C1) nella copia di sicurezza: un .p7m con 200.000 pezzi vuoti si salta e si conta, senza bloccare l’app', async ({ browser }) => {
    test.setTimeout(90000);
    const A = await nuovoDispositivo(browser, { ora: OGGI }); await base(A.page);
    await allega(A.page, firma(xml({ numero: '17' }), 'der', 'xh20c'), 'x.p7m'); await salvata(A.page); await A.page.evaluate(() => FattNuova.chiudi());
    const id = await A.page.evaluate(() => Fatture.vive().find(f => f.numTesto === '17').id);
    await A.page.evaluate(async ([i, b]) => soldiriniFile.fset('fattx|' + i, { nome: 'x.p7m', tipo: 'application/pkcs7-mime', blob: new Blob([new Uint8Array(b)]) }), [id, [...p7mPezzi(20, 10000)]]);
    const copia = Buffer.from(await A.page.evaluate(async () => [...await Copia.crea(null)]));
    const B = await nuovoDispositivo(browser, { ora: OGGI });
    await B.page.evaluate(() => { tab = 'pro'; render(); (e => { for (let d = e && e.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; })($('cpBox')); document.querySelector('#cpBox [data-cp=riprendi]').click(); });
    await B.page.setInputFiles('#cpFile', { name: 'copia-esempio.soldirini', mimeType: 'application/octet-stream', buffer: copia });
    const t0 = Date.now(); await B.page.click('[data-cp=usa]');
    await expect(B.page.locator('#toast')).toContainText('✓ Copia ripresa');
    expect(Date.now() - t0).toBeLessThan(5000);
    await expect(B.page.locator('#toast')).toContainText('1 file allegato a una fattura non si leggeva, quindi Soldirini non l’ha ripreso. Se è su Google Drive, lo riprendi con «Scarica il file» nella fattura.'); // 02 A2
    expect(await B.page.evaluate(async i => !!(await soldiriniFile.fget('fattx|' + i)), id)).toBe(false);
    expect(await B.page.evaluate(i => Fatture.fattura(i).numTesto, id)).toBe('17');
    expect([A.errori, B.errori]).toEqual([[], []]);
  });

  test('cestino: il file allegato di una fattura tolta da più di 30 giorni si toglie dal telefono (03 t94 d1, t95 §C.2)', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI }); await base(page);
    await allega(page, xml(XI1)); await salvata(page);
    const id = await page.evaluate(() => Fatture.vive()[0].id);
    const r = await page.evaluate(async id => { const r = D().fatture[id]; D().fatture[id] = Object.assign({}, r, { deleted: true, deletedAt: Date.now() - 31 * 864e5 }); const n = await FattPdf.pulisciCestino(); return [n, (await soldiriniFile.fget('fattx|' + id)) ?? null]; }, id);
    expect(r).toEqual([1, null]);
    expect(errori).toEqual([]);
  });

  // 03 t95 XH19: un telefono con la v27 non mostra la fattura allegata e non la cancella; con SOLDIRINI_SITI_PRIMA gira sul codice vero
  const PRIMA = (process.env.SOLDIRINI_SITI_PRIMA || '').split(',').filter(Boolean).map(x => path.resolve(x));
  for (const sito of [null, ...PRIMA]) test(`XH19: un telefono con la versione di prima conserva la fattura allegata${sito ? ' · ' + path.basename(path.dirname(sito)) : ''}`, async ({ browser }) => {
    const drive = new DriveFinto();
    const A = await nuovoDispositivo(browser, { drive, ora: OGGI }); await accedi(A.page); await base(A.page); await aspettaSync(A.page);
    await allega(A.page, xml(XI27)); await salvata(A.page);
    const id = await A.page.evaluate(() => Fatture.vive()[0].id); await aspettaSync(A.page);
    const B = await nuovoDispositivo(browser, { drive, ora: OGGI, ...(sito ? { sito } : {}) }); await accediEsistente(B.page);
    const vede = await B.page.evaluate(id => !!(window.Fatture && Fatture.fattura(id)), id);
    expect(vede).toBe(!sito);
    await B.page.evaluate(() => { D().fissi = { f9: { id: 'f9', cat: 'casa', nome: 'Affitto', importo: '500', giorno: '3', dal: '2026-01', al: '', rate: '', nota: '', updatedAt: Date.now() } }; changed(); });
    await sincronizza(B.page);
    const j = JSON.parse(drive.fileDati()[0].corpo);
    expect([j.fissi.f9.importo, j.fatture[id].tipoDoc, j.fatture[id].numTesto, j.fatture[id].totali.ricevuto]).toEqual(['500', 'fattura', '13', 800]);
    await sincronizza(A.page);
    expect(await A.page.evaluate(id => [Fatture.fattura(id).totali.ricevuto, D().fissi.f9.importo], id)).toEqual([800, '500']);
    expect(A.errori).toEqual([]); expect(B.errori).toEqual([]);
  });
});

// ======================= parte 5 · cose che non cambiano =======================
test.describe('v28 · cosa non cambia', () => {
  test('chi non ha la partita IVA non vede niente di nuovo; FORMATO_DATI resta 2; CSP uguale; versione 31 (dalla P5 la 30)', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    expect(await page.evaluate(() => [window.SOLDIRINI_CONFIG.FORMATO_DATI, APP_VERSIONE, !!document.querySelector('#faAllegaBtn'), $('fzModal').hidden])).toEqual([2, '78.4', false, true]);
    const html = await page.evaluate(async () => (await (await fetch('index.html')).text()));
    expect(html).toContain(`content="default-src 'self'`);
    const t = await page.evaluate(async () => (await (await fetch('privacy.html')).text()));
    expect(t).toContain('le fatture fatte con un altro programma che <b>alleghi</b> (file XML, anche firmato .xml.p7m, oppure PDF)');
    expect(t).toContain('“Fattura 14-2026.pdf” o “Fattura 13-2026.xml”');
    expect(t).toContain('I PDF e gli XML che sposti nel cestino di Drive');
    expect(errori).toEqual([]);
  });

  test('ritocchi di 02: B1 una riga sola per i numeri che mancano, con [Allega] sotto; B7 stato vuoto; A5 «XML allegato · acconto» anche in archivio; B2 «puoi allegarla dopo» nella finestra', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI }); await base(page);
    await page.evaluate(() => { tab = 'fat'; render(); });
    await expect(page.locator('.favuoto p')).toHaveText('Nessuna fattura nel 2026. Con «Nuova fattura» prepari una copia di cortesia o un pro-forma; con «Allega una fattura» archivi quelle fatte con un altro programma.');
    const testo = 'Se le hai fatte con un altro programma, puoi allegarle.';
    const casi = [[[1, 3], '⚠ Manca il n. 2/2026. Se l’hai fatta con un altro programma, puoi allegarla.'], [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 19, 20, 22], `⚠ Mancano i n. 14-18/2026 e 21/2026. ${testo}`],
      [[1, 3, 6, 9], `⚠ Mancano i n. 2/2026, 4-5/2026 e 7-8/2026. ${testo}`], [[1, 3, 5, 7, 30], `⚠ Mancano 25 numeri del 2026, dal 2 al 29. ${testo}`]];
    for (const [nn, atteso] of casi) {
      await page.evaluate(() => { D().fatture = {}; });
      for (const n of nn) await conFattura(page, { id: 'n' + n, numero: n, mesi: [], pid: '' });
      await page.evaluate(() => { tab = 'fat'; render(); });
      await expect(page.locator('.faavv')).toHaveText([atteso]);
      await expect(page.locator('.faavv + .faavva [data-faallega]')).toHaveText('Allega');
    }
    // A5: acconto TD02 allegato → «XML allegato · acconto» nel dettaglio e nella riga dell'archivio
    await page.evaluate(() => { D().fatture = {}; });
    await allega(page, xml({ td: 'TD02', numero: '40' }));
    await expect(page.locator('#fzBody')).not.toContainText('puoi allegarla.');
    await salvata(page);
    await expect(page.locator('#faBody .kv').nth(1)).toHaveText(/XML allegato · acconto$/);
    await page.evaluate(() => { FattNuova.chiudi(); tab = 'fat'; render(); });
    await expect(page.locator('.falista .far2')).toContainText('02/11/2026 · XML allegato · acconto');
    // B2: nella finestra il numero che salta dice «puoi allegarla dopo»
    await allega(page, xml({ numero: '42' }));
    await expect(page.locator('#fzAvvNum .faavv')).toHaveText('⚠ Manca il n. 41/2026. Se l’hai fatta con un altro programma, puoi allegarla dopo.');
    expect(errori).toEqual([]);
  });

  test('P2: «puoi allegarla dopo» nel numero che manca; la riga del numero mancante ha [Allega]', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI }); await base(page);
    await conFattura(page, { id: 'a3', numero: 3 });
    await page.evaluate(() => { FattNuova.nuova(); }); await page.click('#faCli'); await page.click('[data-facl="c1"]'); await page.check('input[name=faTipo][value=copia]'); await page.fill('#faNum', '5'); await page.locator('#faNum').blur();
    await expect(page.locator('#faAvv .faavv').first()).toHaveText('⚠ Manca il n. 4/2026. Se l’hai fatta con un altro programma, puoi allegarla dopo.');
    expect(errori).toEqual([]);
  });
});
