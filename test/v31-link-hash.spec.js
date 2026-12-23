// 31 · R1 di 03 (consegne/03-revisione-piano-app-android.md e 03-revisione-piano-r1.md): la spesa dal link si scrive dopo #
// (…/#spesa=…&dove=…&data=…), parte che il browser non manda mai al sito; ?spesa= valeva per i link vecchi fino alla 39 (dalla 40 avviso «formato vecchio»), e il service
// worker chiede le pagine al sito senza «?…». Casi H1-H7 del piano report/01-sviluppo-piano-r1-spesa-hash-2026-12-12.md.
// Solo dati inventati (D-089). SOLDIRINI_SITO: per la controprova sul codice di prima.
const path = require('path'), fs = require('fs'), vm = require('vm');
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, dopoAvvio, BASE } = require('./helpers/app');
const SITO = process.env.SOLDIRINI_SITO || path.join(__dirname, '..', 'soldirini');

async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: '2026-12-12T10:00:00+01:00', telefono: true });
  await d.page.waitForFunction(() => window.Veloce && Archivio.avviata); await dopoAvvio(d.page); return d;
}
// server (00, 23/12): la pagina pulisce subito l'indirizzo, e sul runner lento il goto può finire con ERR_ABORTED anche se la
// pagina si apre bene. Si accetta solo quell'errore e poi si aspetta l'avvio come sempre: tutte le verifiche dopo restano uguali.
const apri = async (page, q) => {
  await page.goto(BASE + q).catch(e => { if (!/ERR_ABORTED/.test(e.message)) throw e; });
  await page.waitForLoadState('domcontentloaded'); await page.waitForFunction(() => window.Veloce && Archivio.avviata);
};
// tutto quello che la pagina tiene in memoria sul telefono, come testo: localStorage, sessionStorage e IndexedDB
const memorie = page => page.evaluate(async () => {
  const out = [JSON.stringify({ ...localStorage }), JSON.stringify({ ...sessionStorage })];
  for (const { name } of (await indexedDB.databases())) {
    const db = await new Promise((ok, ko) => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result); r.onerror = ko; });
    for (const st of db.objectStoreNames) out.push(JSON.stringify(await new Promise(ok => { const r = db.transaction(st).objectStore(st).getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); })));
    db.close();
  }
  return out.join('\n');
});

test.describe('31 · spesa dal link dopo #', () => {
  test('H1: …/#spesa=… (app già aperta e prima apertura) apre la spesa da confermare; indirizzo pulito; nessuna memoria oltre la finestra aperta', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await apri(page, '#spesa=17,35&dove=Bar%20Hash%20Prova&data=2026-12-11');
    await expect(page.locator('#vlModal')).toBeVisible();
    await expect(page.locator('#vlDa')).toHaveText('Arrivata da un link: controlla prima di salvare.');
    await expect(page.locator('#vlImp')).toHaveValue('17,35'); await expect(page.locator('#vlDove')).toHaveValue('Bar Hash Prova');
    await expect(page.locator('#vlData')).toHaveValue('2026-12-11');
    expect(page.url()).toBe(BASE);
    expect(await page.evaluate(() => location.href)).not.toMatch(/spesa|dove|data|#/);
    // a finestra aperta la spesa sta solo in sessionStorage («soldirini-spesa-attesa», 24c.43: torna dopo un ricaricamento e si
    // cancella quando scegli o chiudi la finestra; informativa «una spesa arrivata da un link… solo nella finestra aperta»)
    const m = await page.evaluate(async () => { const v = sessionStorage.getItem('soldirini-spesa-attesa'); sessionStorage.removeItem('soldirini-spesa-attesa'); return v; });
    expect(m).toContain('Bar Hash Prova');
    const resto = await memorie(page);
    await page.evaluate(v => sessionStorage.setItem('soldirini-spesa-attesa', v), m);
    for (const v of ['17,35', '17.35', 'Bar Hash Prova', 'Bar%20Hash', '2026-12-11']) expect(resto).not.toContain(v);
    expect(await page.evaluate(() => Object.keys(D().spesePers || {}).length)).toBe(0);
    await page.click('#vlNo'); await expect(page.locator('#vlModal')).toBeHidden();
    for (const v of ['17,35', '17.35', 'Bar Hash Prova', 'Bar%20Hash', '2026-12-11']) expect(await memorie(page)).not.toContain(v);
    // di nuovo, a pagina chiusa e riaperta (prima apertura con #), e questa volta si salva
    await page.goto('about:blank'); await apri(page, '#spesa=17,35&dove=Bar%20Hash%20Prova&data=2026-12-11');
    await expect(page.locator('#vlModal')).toBeVisible(); await expect(page.locator('#vlImp')).toHaveValue('17,35');
    expect(page.url()).toBe(BASE);
    await page.click('#vlOk'); await expect(page.locator('#vlModal')).toBeHidden();
    expect(await page.evaluate(() => Object.values(D().spesePers).map(s => [s.data, s.importo, s.nota]))).toEqual([['2026-12-11', 17.35, 'Bar Hash Prova']]);
    await page.reload(); await page.waitForFunction(() => window.Veloce); await expect(page.locator('#vlModal')).toBeHidden();
    expect(errori).toEqual([]);
  });
  test('H2: con ? e # insieme vale #; H3: un # senza spesa né dove non apre niente; H4: ?spesa= dalla 40 non vale più', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await apri(page, '?spesa=99&dove=Dal%20Punto%20Domanda#spesa=4,20&dove=Dal%20Cancelletto');
    await expect(page.locator('#vlModal')).toBeVisible();
    await expect(page.locator('#vlImp')).toHaveValue('4,20'); await expect(page.locator('#vlDove')).toHaveValue('Dal Cancelletto');
    expect(page.url()).toBe(BASE);
    await page.click('#vlNo'); await expect(page.locator('#vlModal')).toBeHidden();
    await apri(page, '#altro=1');
    await page.waitForTimeout(300); await expect(page.locator('#vlModal')).toBeHidden();
    expect(page.url()).toBe(BASE + '#altro=1');
    // 40: ?spesa= non si legge più: avviso «formato vecchio», niente finestra della spesa, indirizzo pulito
    await apri(page, '?spesa=8,40&dove=Link%20Vecchio');
    await expect(page.locator('#dlgMsg b')).toHaveText('Questo link non funziona più');
    await expect(page.locator('#vlModal')).toBeHidden();
    expect(page.url()).toBe(BASE);
    expect(errori).toEqual([]);
  });
  test('H7: senza service worker, con # nessuna richiesta al sito porta spesa o dove; con ? sì (è il limite scritto nell’informativa)', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const viste = []; page.context().on('request', r => viste.push(r.url()));
    await page.goto('about:blank'); await apri(page, '#spesa=5,10&dove=Solo%20Telefono');
    await expect(page.locator('#vlModal')).toBeVisible();
    expect(viste.length).toBeGreaterThan(0);
    expect(viste.filter(u => /spesa=|dove=|Solo%20Telefono/.test(u))).toEqual([]);
    await page.click('#vlNo');
    viste.length = 0;
    await apri(page, '?spesa=5,10&dove=Link%20Vecchio');
    // il link vecchio arriva comunque al sito (non si può evitare): dalla 40 però non si apre, avvisa e basta
    expect(viste.filter(u => /spesa=/.test(u)).length).toBeGreaterThan(0);
    await expect(page.locator('#dlgMsg b')).toHaveText('Questo link non funziona più'); await expect(page.locator('#vlModal')).toBeHidden();
    expect(errori).toEqual([]);
  });
  test('H6: informativa 31 con la frase di 03 (D1); Primo.PRIVACY 31', async ({ browser }) => {
    const { page } = await telefono(browser);
    const t = await page.evaluate(async () => (await (await fetch('privacy.html')).text()));
    expect(t).toContain('<i>Aggiornata il 23 dicembre 2026 (versione 67.2)</i>');
    expect(t).toContain('poi toglie i dati della spesa dall’indirizzo nella barra. Scrivi i dati <b>dopo il segno #</b> (per esempio …/Soldirini/#spesa=12,50&amp;dove=Bar&amp;data=2026-12-12): quella parte del link non arriva al sito. Il browser però la salva nella sua <b>cronologia</b>'); // 38: prova H4 (cronologia di Chrome)
    expect(t).toContain('I link scritti con <b>?</b> (…/Soldirini/?spesa=…), il formato di prima, <b>non si aprono più</b>: quella parte del link arriva a GitHub, che ospita l’app, già quando lo apri, e resta nella cronologia del browser. Se ne apri uno, Soldirini toglie subito i dati dall’indirizzo, non li legge e ti spiega come rifare il link con #. Usa i link con # e, meglio ancora, falli aprire all’app Soldirini per Android.'); // 40
    expect(t).not.toContain('Il link non manda dati a nessuno');
    expect(t).not.toContain('dalla barra e dalla cronologia');
    expect(await page.evaluate(() => [Primo.PRIVACY, APP_VERSIONE])).toEqual(['67.2', '67.2']);
  });
});

// ================= H5: il service worker in Node, come v24c43-sw =================
const SCOPE = 'https://esempio.test/Soldirini/';
function sw() {
  const H = {}, cache = new Map(), rete = [];
  const caches = { open: async () => ({ put: async (k, r) => cache.set(k, r), match: async k => cache.get(k), addAll: async () => {} }), delete: async () => true, keys: async () => [], match: async () => undefined };
  const self = { addEventListener: (t, f) => { H[t] = f; }, registration: { scope: SCOPE, showNotification() {} }, clients: {}, skipWaiting() {} };
  const ctx = vm.createContext({ self, caches, location: new URL(SCOPE), URL, Request, Response, FormData, Blob, File, console,
    fetch: async r => { rete.push(typeof r === 'string' ? r : r.url); return new Response('ok', { status: 200 }); } });
  vm.runInContext(fs.readFileSync(path.join(SITO, 'sw.js'), 'utf8'), ctx);
  const manda = async req => { let p; H.fetch({ request: req, respondWith: x => { p = x; } }); return p ? await p : undefined; };
  return { manda, cache, rete };
}
// una navigazione (in Node new Request non accetta mode 'navigate': basta un oggetto con gli stessi campi)
const naviga = url => ({ method: 'GET', url, mode: 'navigate' });

test('H5: le pagine vanno al sito senza «?…» (anche ?tab=&spesa=); gli altri file come prima; la copia salvata senza parametri', async () => {
  const { manda, cache, rete } = sw();
  await manda(naviga(SCOPE + '?spesa=12,50&dove=Bar&data=2026-12-12'));
  await manda(naviga(SCOPE + '?tab=pro&spesa=3,00&dove=Altro#x'));
  await manda(naviga(SCOPE + 'privacy.html?spesa=1'));
  await manda(new Request(SCOPE + 'app.js?x=1'));
  // 58: dalla seconda volta la pagina viene dalla copia salvata (sotto l'indirizzo senza parametri), senza chiedere al sito
  expect(rete).toEqual([SCOPE, SCOPE + 'privacy.html', SCOPE + 'app.js?x=1']);
  expect(rete.filter(u => /spesa=|dove=/.test(u))).toEqual([]);
  await new Promise(r => setTimeout(r, 20));
  expect([...cache.keys()].filter(k => /[?#]/.test(k))).toEqual([]);
});
test('H5: nessun fetch nel codice dell’app chiede la pagina con l’indirizzo completo (location.search o location.href)', () => {
  const js = fs.readdirSync(SITO).filter(f => f.endsWith('.js'));
  const trovati = js.filter(f => /fetch\([^)]*location\.(search|href)/.test(fs.readFileSync(path.join(SITO, f), 'utf8')));
  expect(trovati).toEqual([]);
});
