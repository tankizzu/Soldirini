// 24c.25 · scontrino fotografato → spesa giornaliera da confermare (D-181, D-190 punti 5-6; 02 §19 C1-C4; 03 S1-S10).
// Prima parte: interfaccia con la lettura sostituita (gira anche su GitHub). Seconda parte: Tesseract vero sulle immagini
// inventate di test/dati/scontrini (tools/scontrini-finti.py), solo dove i pacchetti ci sono. Tutti i dati sono inventati (D-089).
const path = require('path');
const fs = require('fs');
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio, ferma } = require('./helpers/app');
const { serviTesseract, mancanti } = require('./helpers/tesseract');
const DIR = path.join(__dirname, 'dati', 'scontrini');
const ATTESI = JSON.parse(fs.readFileSync(path.join(DIR, 'scontrini.json'), 'utf8'));
const FRASE = 'Soldirini usa la foto solo per leggere i numeri, sul telefono, e non la salva.';

async function telefono(browser, tess) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: '2026-11-30T10:00:00+01:00', telefono: true });
  if (tess) await serviTesseract(d.ctx);
  await accedi(d.page); await d.page.waitForFunction(() => window.Scontrino && window.Scelte && Archivio.avviata); await dopoAvvio(d.page);
  return d;
}
// lettura sostituita: dà sempre r (oppure aspetta finché la prova non la libera)
const sostituisci = (page, r) => page.evaluate(r => { Scontrino.leggi = async () => (r && r.errore ? Promise.reject(Object.assign(new Error('x'), r.errore)) : r); }, r);
const foto = (page, sel = '#v-dsp input[data-scofile]', file = 'scontrino-supermercato.jpg') => page.setInputFiles(sel, path.join(DIR, file));
const speseSalvate = page => page.evaluate(() => Object.values(D().spesePers || {}));
// tutto quello che l'app conserva: dati, localStorage, IndexedDB (soldirini e soldirini-file)
const conservato = page => page.evaluate(async () => {
  const idb = nome => new Promise(ok => { const q = indexedDB.open(nome); q.onsuccess = () => { const db = q.result, out = [];
    const st = [...db.objectStoreNames]; if (!st.length) return ok('');
    const t = db.transaction(st); let n = st.length; for (const s of st) { const g = t.objectStore(s).getAll(); g.onsuccess = () => { out.push(JSON.stringify(g.result)); if (!--n) ok(out.join('')); }; g.onerror = () => { if (!--n) ok(out.join('')); }; } };
    q.onerror = () => ok(''); });
  let ls = ''; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); ls += k + localStorage.getItem(k); }
  return JSON.stringify(D()) + ls + await idb('soldirini') + await idb('soldirini-file');
});

test.describe('24c.25 · scontrino fotografato: interfaccia (02 §19, 03 S1-S10)', () => {
  test('C1: pulsante in cima alle spese giornaliere, nella pagina Spese e in Nuova attività, con la frase di 03; nessun permesso nuovo', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => vaiA('dsp'));
    const b = page.locator('#v-dsp .scobox');
    await expect(b.locator('label.scofoto')).toHaveText('📷 Fotografa lo scontrino'); await expect(b.locator('.sm')).toHaveText(FRASE);
    expect(await b.locator('input[data-scofile]').evaluate(i => [i.type, i.accept, i.getAttribute('capture')])).toEqual(['file', 'image/*', 'environment']);
    // prima delle schede delle spese giornaliere, dopo le uscite fisse
    expect(await page.evaluate(() => { const s = document.querySelector('#v-dsp .scobox'); return !!(document.getElementById('spGiorn').compareDocumentPosition(s) & 4) && !!(s.compareDocumentPosition(document.getElementById('rieSpese')) & 4); })).toBe(true);
    expect((await b.locator('label.scofoto').boundingBox()).height).toBeGreaterThanOrEqual(44);
    await page.evaluate(() => { openEv(['2026-11-20']); document.getElementById('secSpese').open = true; });
    const n = page.locator('#evSpP .scobox'); await expect(n.locator('label.scofoto')).toBeVisible(); await expect(n.locator('.sm')).toHaveText(FRASE);
    expect(await page.evaluate(() => document.querySelector('#evSpP').firstElementChild.classList.contains('scobox'))).toBe(true); // prima dei campi
    // nessuna richiesta della fotocamera dal codice: solo il campo file con capture (03 S7)
    const codice = await page.evaluate(async () => (await (await fetch('scontrino.js')).text()));
    expect(codice).not.toContain('getUserMedia'); expect(codice).not.toMatch(/console\./); expect(codice).not.toMatch(/localStorage|indexedDB|toDataURL/);
    expect(errori).toEqual([]);
  });
  test('C2 → C3: data non letta = campo VUOTO con «⚠ Data non letta: scrivila tu.»; «Segna la spesa» spento finché manca; si salvano solo i 4 dati', async ({ browser }) => {
    const { page, errori } = await telefono(browser); await page.evaluate(() => vaiA('dsp'));
    await page.evaluate(() => { window.__libera = null; Scontrino.leggi = () => new Promise(ok => { window.__libera = ok; }); });
    await foto(page);
    await expect(page.locator('#scoTit')).toHaveText('Leggo lo scontrino…'); await expect(page.locator('#scoRiga')).toHaveText('Ci vogliono pochi secondi.');
    await expect(page.locator('#scoLeggo')).toContainText('La foto non viene salvata.'); await expect(page.locator('#scoStop')).toHaveText('Annulla');
    await page.evaluate(() => __libera({ totale: 23.47, totaleSicuro: true, data: null, dataSicura: false, negozio: 'Supermercato Esempio' }));
    await expect(page.locator('#scoTit')).toHaveText('Controlla la spesa');
    await expect(page.locator('#scoFrase')).toHaveText('Soldirini ha letto questi dati dallo scontrino. Controllali prima di salvare.');
    await expect(page.locator('#scoTot')).toHaveValue('23,47'); await expect(page.locator('#scoTotW')).toBeHidden();
    await expect(page.locator('#scoData')).toHaveValue(''); // mai la data di oggi già scritta (D-190 punto 5)
    await expect(page.locator('#scoDataW')).toHaveText('⚠ Data non letta: scrivila tu.'); await expect(page.locator('#scoData')).toHaveClass(/nonsicuro/);
    await expect(page.locator('#scoNome')).toHaveValue('Supermercato Esempio');
    await expect(page.locator('#scoCat')).toHaveValue('spesa'); await expect(page.locator('#scoCatNota')).toHaveText('Categoria proposta dal nome. Puoi cambiarla.');
    await expect(page.locator('#scoOk')).toHaveText('Segna la spesa'); await expect(page.locator('#scoOk')).toBeDisabled();
    await ferma(page); // prove-data-3: la finestra si apre con un'animazione; il clic forzato non aspetta e sotto carico il pulsante era ancora fuori dallo schermo
    await page.locator('#scoOk').click({ force: true }); expect(await speseSalvate(page)).toEqual([]); // spento: niente si salva
    await page.fill('#scoData', '2026-11-27');
    await expect(page.locator('#scoDataW')).toBeHidden(); await expect(page.locator('#scoOk')).toBeEnabled();
    await page.click('#scoOk');
    await expect(page.locator('#scoModal')).toBeHidden(); await expect(page.locator('#toast')).toContainText('✓ Spesa segnata: 23,47 € · Supermercato Esempio.');
    const L = await speseSalvate(page); expect(L).toHaveLength(1);
    expect(Object.keys(L[0]).sort()).toEqual(['cat', 'created', 'data', 'id', 'importo', 'nota', 'updatedAt']); // 03 S4
    expect(L[0]).toMatchObject({ data: '2026-11-27', cat: 'spesa', importo: 23.47, nota: 'Supermercato Esempio' });
    expect(await page.locator('#rieSpese').textContent()).toContain('23,47');
    expect(errori).toEqual([]);
  });
  test('totale letto ma incerto, oltre 5.000 € (03 S8): «⚠ Da controllare»; totale non letto: vuoto con «⚠ Totale non letto: scrivilo tu.» e poi l\'errore rosso', async ({ browser }) => {
    const { page } = await telefono(browser); await page.evaluate(() => vaiA('dsp'));
    // lettura vera delle regole: totale confermato ma oltre 5.000 €, data uguale nelle due letture
    await page.evaluate(() => { const t = ['ELETTRODOMESTICI ESEMPIO', 'VIA DEI TEST 300 - ESEMPIO', 'TOTALE COMPLESSIVO 5.348,72', 'IMPORTO PAGATO 5.348,72', '25/11/2026 11:02'].join('\n');
      Scontrino.leggi = async () => Scontrino.analizza(t, t, '2026-11-30'); });
    await foto(page);
    await expect(page.locator('#scoTot')).toHaveValue('5348,72');
    await expect(page.locator('#scoTotW')).toHaveText('⚠ Da controllare: la lettura non è sicura.'); await expect(page.locator('#scoTot')).toHaveClass(/nonsicuro/);
    await expect(page.locator('#scoData')).toHaveValue('2026-11-25'); await expect(page.locator('#scoDataW')).toBeHidden();
    await expect(page.locator('#scoOk')).toBeEnabled(); // il totale c'è: si può salvare dopo averlo controllato
    await page.fill('#scoTot', '5.348,72'); await expect(page.locator('#scoTotW')).toBeHidden(); // toccato: controllato
    await page.click('#scoAnnulla'); expect(await speseSalvate(page)).toEqual([]);
    // totale non letto
    await sostituisci(page, { totale: null, totaleSicuro: false, data: '2026-11-24', dataSicura: false, negozio: '' });
    await foto(page);
    await expect(page.locator('#scoTot')).toHaveValue(''); await expect(page.locator('#scoTotW')).toHaveText('⚠ Totale non letto: scrivilo tu.');
    await expect(page.locator('#scoDataW')).toHaveText('⚠ Da controllare: la lettura non è sicura.');
    await expect(page.locator('#scoNome')).toHaveValue(''); await expect(page.locator('#scoCatNota')).toBeHidden(); await expect(page.locator('#scoCat')).toHaveValue('altro');
    await expect(page.locator('#scoOk')).toBeDisabled();
    await page.focus('#scoTot'); await page.focus('#scoNome'); // toccato e lasciato vuoto: l'arancio lascia il posto al rosso, mai insieme
    await expect(page.locator('#scoTotE')).toHaveText('Scrivi un importo più grande di 0.'); await expect(page.locator('#scoTotW')).toBeHidden();
    await page.fill('#scoTot', '0'); await expect(page.locator('#scoOk')).toBeDisabled();
    await page.fill('#scoTot', '14,63'); await expect(page.locator('#scoTotE')).toBeHidden(); await expect(page.locator('#scoOk')).toBeEnabled();
  });
  test('C4: lettura non riuscita → finestra vuota con il riquadro arancio e «Riprova», nessuna riga ⚠; errori rossi solo dopo averli toccati', async ({ browser }) => {
    const { page } = await telefono(browser); await page.evaluate(() => vaiA('dsp'));
    await sostituisci(page, { totale: null, totaleSicuro: false, data: null, dataSicura: false, negozio: '' });
    await foto(page);
    await expect(page.locator('#scoTit')).toHaveText('Controlla la spesa');
    await expect(page.locator('#scoAvv')).toHaveText("Lo scontrino non si è letto bene.Scrivi i dati qui sotto, oppure riprova con un'altra foto: scontrino dritto, ben illuminato e tutto dentro l'immagine.");
    await expect(page.locator('#scoRiprova')).toHaveText("📷 Riprova con un'altra foto"); await expect(page.locator('#scoFrase')).toBeHidden();
    for (const id of ['#scoTot', '#scoData', '#scoNome']) await expect(page.locator(id)).toHaveValue('');
    expect(await page.locator('#scoForm .sm.warn:not([hidden]), #scoForm .sm.err:not([hidden])').count()).toBe(0);
    await page.focus('#scoData'); await page.focus('#scoNome');
    await expect(page.locator('#scoDataE')).toHaveText('Scegli un giorno.'); await expect(page.locator('#scoTotE')).toBeHidden();
    // «Riprova» legge un'altra foto
    await sostituisci(page, { totale: 6.12, totaleSicuro: true, data: '2026-11-26', dataSicura: true, negozio: 'Edicola Esempio' });
    await foto(page, '#scoRiprova input[data-scofile]', 'scontrino-senza-data.jpg');
    await expect(page.locator('#scoAvv')).toBeHidden(); await expect(page.locator('#scoTot')).toHaveValue('6,12'); await expect(page.locator('#scoOk')).toBeEnabled();
  });
  test('Annulla (durante la lettura e dopo) e prima lettura senza Internet: niente salvato, campi svuotati', async ({ browser }) => {
    const { page } = await telefono(browser); await page.evaluate(() => vaiA('dsp'));
    await page.evaluate(() => { Scontrino.leggi = (f, st) => new Promise(ok => { window.__libera = () => ok({ totale: 9.99, totaleSicuro: true, data: '2026-11-09', dataSicura: true, negozio: 'Negozio Esempio' }); }); });
    await foto(page); await page.click('#scoStop'); await expect(page.locator('#scoModal')).toBeHidden();
    await page.evaluate(() => __libera()); await page.waitForTimeout(200);
    await expect(page.locator('#scoModal')).toBeHidden(); expect(await speseSalvate(page)).toEqual([]); // la lettura annullata non apre niente
    await sostituisci(page, { totale: 9.99, totaleSicuro: true, data: '2026-11-09', dataSicura: true, negozio: 'Negozio Esempio' });
    await foto(page); await expect(page.locator('#scoTot')).toHaveValue('9,99'); await page.click('#scoClose');
    expect(await page.evaluate(() => ['scoTot', 'scoData', 'scoNome'].map(i => document.getElementById(i).value))).toEqual(['', '', '']);
    expect(await speseSalvate(page)).toEqual([]);
    await sostituisci(page, { errore: { rete: true } });
    await foto(page);
    await expect(page.locator('#scoRete')).toHaveText('La prima volta per leggere gli scontrini serve Internet. Collegati e riprova, oppure scrivi i dati a mano.');
    await expect(page.locator('#scoRiga')).toBeHidden(); await expect(page.locator('#scoForm')).toBeHidden();
    await page.click('#scoStop'); expect(await speseSalvate(page)).toEqual([]);
  });
  test('da Nuova attività; categoria proposta anche dalle scelte proprie (D-180), con la copia di nome e icona come le altre spese', async ({ browser }) => {
    const { page } = await telefono(browser);
    await page.evaluate(() => { D().scelte = { k7q2: { id: 'k7q2', lista: 'spese', nome: 'Bar Centrale', ico: '☕', creata: 1, updatedAt: 1 } }; changed(); openEv(['2026-11-20']); document.getElementById('secSpese').open = true; });
    await sostituisci(page, { totale: 4.37, totaleSicuro: true, data: '2026-11-20', dataSicura: true, negozio: 'Bar Centrale Esempio' });
    await foto(page, '#evSpP input[data-scofile]');
    await expect(page.locator('#scoCat')).toHaveValue('sc:k7q2'); await expect(page.locator('#scoCat option:checked')).toHaveText('☕ Bar Centrale');
    await page.click('#scoOk');
    const L = await speseSalvate(page); expect(L).toHaveLength(1);
    expect(L[0]).toMatchObject({ data: '2026-11-20', cat: 'sc:k7q2', importo: 4.37, nota: 'Bar Centrale Esempio', catNome: 'Bar Centrale', catIco: '☕' });
  });
  test('nome letto dalla foto = testo non fidato (03 S5): resta testo, mai HTML', async ({ browser }) => {
    const { page } = await telefono(browser); await page.evaluate(() => vaiA('dsp'));
    await sostituisci(page, { totale: 3.17, totaleSicuro: true, data: '2026-11-28', dataSicura: true, negozio: '<img src=x onerror=alert(1)>' });
    await foto(page); await expect(page.locator('#scoNome')).toHaveValue('<img src=x onerror=alert(1)>'); await page.click('#scoOk');
    expect(await page.locator('#rieSpese img').count()).toBe(0); await expect(page.locator('#rieSpese')).toContainText('3,17');
  });
  test('informativa: voce «Scontrini delle spese giornaliere» e «File che carichi» di 03; versione 24c.25', async ({ browser }) => {
    const { page } = await telefono(browser);
    const t = await page.evaluate(async () => (await (await fetch('privacy.html')).text()));
    expect(t).toContain('<i>Aggiornata il 10 dicembre 2026 (versione 24c.57)</i>');
    expect(t).toContain('<li><b>Scontrini delle spese giornaliere</b>, se usi «📷 Fotografa lo scontrino»: Soldirini legge la foto solo sul tuo dispositivo e ti propone il totale, la data, il nome del negozio e una categoria, che puoi cambiare. Salva solo questi quattro dati, e solo quando tocchi «Segna la spesa».');
    expect(t).toContain('foto e scansioni dei turni (lette sul dispositivo e non conservate), foto degli scontrini delle spese giornaliere (lette sul dispositivo e non conservate, vedi sotto) e foto degli scontrini delle <b>spese di un progetto</b>');
    expect(t).not.toContain('foto e scansioni (turni, scontrini)');
    expect(await page.evaluate(() => APP_VERSIONE)).toBe('24c.62');
    const sw = await page.evaluate(async () => (await (await fetch('sw.js')).text()));
    expect(sw).toContain("const VERSIONE = 'soldirini-24c.62';"); expect(sw).toContain("'scontrino.js'");
  });
});

test.describe('24c.25 · scontrino fotografato: lettura vera (Tesseract 5.1.1, immagini inventate)', () => {
  test.describe.configure({ timeout: 300000 });
  test.beforeEach(() => { const m = mancanti(); test.skip(m.length > 0, 'pacchetti di Tesseract non scaricati (vedi test/LEGGIMI.md): ' + m.join(', ')); });
  test('ogni immagine: totale, data e negozio come il generatore; nessun valore sbagliato dato per sicuro; oltre 5.000 € mai sicuro', async ({ browser }) => {
    const { page, errori } = await telefono(browser, true);
    for (const [f, a] of Object.entries(ATTESI)) {
      const b64 = fs.readFileSync(path.join(DIR, f)).toString('base64');
      const r = await page.evaluate(async b64 => { const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
        return Scontrino.leggi(new File([a], 'foto.jpg', { type: 'image/jpeg' })); }, b64);
      expect.soft(r.totale, f).toBe(a.totale); expect.soft(r.data, f).toBe(a.data);
      expect.soft((r.negozio || '').toUpperCase() || null, f).toBe(a.negozio);
      if (r.totaleSicuro) expect(r.totale, f + ': totale dato per sicuro').toBe(a.totale);
      if (r.dataSicura) expect(r.data, f + ': data data per sicura').toBe(a.data);
      if (a.totale > 5000) expect(r.totaleSicuro, f).toBe(false);
    }
    expect(errori).toEqual([]);
  });
  test('dalla foto alla spesa: niente foto né testo letto nei dati, in localStorage, in IndexedDB o nella console; immagine liberata', async ({ browser }) => {
    const { page, errori } = await telefono(browser, true);
    const console_ = []; page.on('console', m => console_.push(m.text()));
    await page.evaluate(() => { window.__url = { c: 0, r: 0 }; const c = URL.createObjectURL, r = URL.revokeObjectURL;
      URL.createObjectURL = o => { __url.c++; return c.call(URL, o); }; URL.revokeObjectURL = u => { __url.r++; return r.call(URL, u); }; vaiA('dsp'); });
    const tele = await page.evaluate(() => document.querySelectorAll('canvas').length);
    await foto(page, '#v-dsp input[data-scofile]', 'scontrino-farmacia.jpg');
    await expect(page.locator('#scoForm')).toBeVisible({ timeout: 120000 });
    await expect(page.locator('#scoTot')).toHaveValue('19,27'); await expect(page.locator('#scoData')).toHaveValue('2026-11-18');
    await expect(page.locator('#scoNome')).toHaveValue('Farmacia Esempio'); await expect(page.locator('#scoTotW')).toBeHidden(); await expect(page.locator('#scoDataW')).toBeHidden();
    const u = await page.evaluate(() => __url); expect(u.c).toBeGreaterThanOrEqual(1); expect(u.r).toBe(u.c); // ogni indirizzo creato (immagine e lettore) è già revocato (03 S1)
    expect(await page.evaluate(() => document.querySelectorAll('canvas').length)).toBe(tele); // le tele della lettura non entrano nella pagina
    await page.click('#scoOk');
    const L = await speseSalvate(page); expect(L).toHaveLength(1); expect(L[0]).toMatchObject({ data: '2026-11-18', importo: 19.27, nota: 'Farmacia Esempio' });
    await page.waitForTimeout(600); // scrittura in IndexedDB
    const tutto = await conservato(page);
    for (const v of ['data:image', 'blob:', 'DOCUMENTO COMMERCIALE', 'P.IVA', '01234567897', 'ARTICOLO', 'RT 99MEX', 'CORSO DELLE PROVE', 'DI CUI IVA']) expect(tutto, v).not.toContain(v);
    for (const v of ['ESEMPIO', '19,27', '19.27', 'ARTICOLO']) expect(console_.join('\n'), 'console: ' + v).not.toContain(v);
    expect(await page.evaluate(() => document.getElementById('v-dsp').querySelector('input[data-scofile]').files.length)).toBe(0);
    expect(errori).toEqual([]);
  });
  test('data non letta sulla foto: campo vuoto con il ⚠; foto senza scontrino: finestra C4 vuota', async ({ browser }) => {
    const { page } = await telefono(browser, true); await page.evaluate(() => vaiA('dsp'));
    await foto(page, '#v-dsp input[data-scofile]', 'scontrino-senza-data.jpg');
    await expect(page.locator('#scoForm')).toBeVisible({ timeout: 120000 });
    await expect(page.locator('#scoTot')).toHaveValue('6,12'); await expect(page.locator('#scoData')).toHaveValue('');
    await expect(page.locator('#scoDataW')).toHaveText('⚠ Data non letta: scrivila tu.'); await expect(page.locator('#scoOk')).toBeDisabled();
    await page.click('#scoAnnulla');
    await foto(page, '#v-dsp input[data-scofile]', 'scontrino-vuoto.jpg');
    await expect(page.locator('#scoAvv')).toBeVisible({ timeout: 120000 }); await expect(page.locator('#scoTot')).toHaveValue('');
    await page.click('#scoAnnulla'); expect(await speseSalvate(page)).toEqual([]);
  });
});
