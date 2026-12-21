// 24c.44 · preparazione del trasloco (D-061, D-122, D-188 n. 17; fase 0). Il ponte è spento nella versione: qui si accende solo nella
// prova, con un config.js finto e un indirizzo finto (mai un'organizzazione vera). R-T1 (formato dei dati, attivo anche a ponte spento),
// avviso del ponte (stati A, C, D, E, H, I, G; B1-B6; G4), R-T2 («Resta su questo indirizzo»), R-T3 («Cancella i dati da questo indirizzo»),
// prove T1-T4 di 03 t33 e quelle automatiche di 03 t31 §2.4. Solo dati inventati (D-089). SOLDIRINI_SITO: controprova sul codice di prima.
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, accediEsistente, aspettaSync, sincronizza, dopoAvvio, BASE } = require('./helpers/app');
const NUOVO = 'https://org-esempio.invalid/'; // <org> finto: il dominio .invalid non esiste
const CONFIG = (ponte, indirizzo = NUOVO) => `window.SOLDIRINI_CONFIG=Object.freeze({PONTE:${ponte},NUOVO_INDIRIZZO:'${indirizzo}',FORMATO_DATI:2});`; // v26: formato 2

async function telefono(browser, { ponte = true, login = true, drive = new DriveFinto(), indirizzo, guscio = false } = {}) {
  const d = await nuovoDispositivo(browser, { drive, ora: '2026-12-05T10:00:00+01:00', telefono: true });
  // prima l'accesso (o «Prova senza accedere») con la versione normale: col ponte acceso un telefono vuoto vede solo G
  if (login) await accedi(d.page); else { await d.page.evaluate(() => { D().fissi = { f0: { id: 'f0', cat: 'casa', nome: 'Rata', importo: '50', giorno: '3', dal: '2026-01', al: '', rate: '', nota: '', updatedAt: 1 } }; changed(); }); }
  await d.page.evaluate(() => window.Archivio && Archivio.salvato && Archivio.salvato());
  await d.ctx.route(BASE + 'config.js', r => r.fulfill({ contentType: 'text/javascript', body: CONFIG(ponte, indirizzo) }));
  // G4: la vecchia app Android apre il sito con document.referrer «android-app://io.github.tankizzu.twa»
  if (guscio) await d.ctx.addInitScript(() => Object.defineProperty(document, 'referrer', { get: () => 'android-app://io.github.tankizzu.twa/' }));
  // «Passa» apre il nuovo indirizzo: qui si annota soltanto
  await d.ctx.addInitScript(() => { window.__aperti = []; window.open = (u) => { window.__aperti.push(String(u)); return null; }; });
  await d.page.reload(); await d.page.waitForFunction(() => window.Ponte && window.Copia && Archivio.avviata);
  await dopoAvvio(d.page);
  return { ...d, drive };
}
const stato = page => page.evaluate(() => Ponte.stato());
const fisso = page => page.evaluate(() => { D().fissi = { f1: { id: 'f1', cat: 'casa', nome: 'Affitto', importo: '500', giorno: '3', dal: '2026-01', al: '', rate: '', nota: '', updatedAt: 1 } }; changed(); });
const datoFile = drive => drive.fileDati()[0];
const vaiRie = page => page.evaluate(() => vaiA('rie'));

test.describe('24c.44 · ponte spento (la versione)', () => {
  test('con PONTE spento, o acceso senza un indirizzo https valido, non si vede niente di nuovo', async ({ browser }) => {
    for (const [p, ind] of [[false, NUOVO], [true, ''], [true, 'http://esempio.invalid/'], [true, BASE]]) {
      const { page, ctx, errori } = await telefono(browser, { ponte: p, indirizzo: ind });
      await vaiRie(page);
      await expect(page.locator('#ponte')).toBeHidden();
      expect(await page.evaluate(() => [Ponte.attivo, Ponte.stato(), document.body.classList.contains('ponte-solo')])).toEqual([false, null, false]);
      await fisso(page); await aspettaSync(page);
      expect(errori).toEqual([]); await ctx.close();
    }
  });
  test('il config.js pubblicato ha il ponte spento e nessun indirizzo', async ({ browser }) => {
    const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), telefono: true });
    expect(await d.page.evaluate(() => ({ ...SOLDIRINI_CONFIG }))).toEqual({ PONTE: false, NUOVO_INDIRIZZO: '', FORMATO_DATI: 2 });
    expect(await d.page.evaluate(() => window.Ponte.attivo)).toBe(false);
    await d.ctx.close();
  });
});

test.describe('R-T1 · formato dei dati', () => {
  test('il numero si scrive nel file dati anche senza modifiche, e anche con PONTE spento; le altre proprietà restano', async ({ browser }) => {
    const drive = new DriveFinto();
    const { page, ctx, errori } = await telefono(browser, { ponte: false, drive });
    expect(datoFile(drive).appProperties).toEqual({ soldirini: 'dati', soldirini_formato: '2' });
    // un file dati di prima (senza il numero) lo riceve alla prima sincronizzazione, senza una revisione nuova del contenuto
    await sincronizza(page); await sincronizza(page);
    delete datoFile(drive).appProperties.soldirini_formato; const rev = datoFile(drive).rev;
    await sincronizza(page);
    expect([datoFile(drive).appProperties.soldirini_formato, datoFile(drive).rev]).toEqual(['2', rev]);
    expect(errori).toEqual([]); await ctx.close();
  });
  test('T1: con un formato più alto su Drive non si scrive niente su Drive; ponte → stato I (solo l’avviso), I1 con modifiche non inviate', async ({ browser }) => {
    const drive = new DriveFinto();
    const { page, ctx, errori } = await telefono(browser, { drive });
    await fisso(page); await aspettaSync(page);
    const f = datoFile(drive); f.appProperties.soldirini_formato = '3'; const corpo = f.corpo, rev = f.rev, n = drive.fileDati().length;
    await page.evaluate(() => { D().fissi.f1.importo = '650'; D().fissi.f1.updatedAt = 2; changed(); });
    await sincronizza(page);
    expect([f.corpo, f.rev, drive.fileDati().length, f.appProperties.soldirini_formato]).toEqual([corpo, rev, n, '3']);
    expect(await stato(page)).toBe('I');
    await expect(page.locator('#sync')).toHaveText('Non sincronizza');
    await expect(page.locator('#ponte h2')).toHaveText('🚚Soldirini si usa dal nuovo indirizzo');
    expect(await page.locator('#sync').getAttribute('aria-label')).toBe('Google Drive: non sincronizza da qui'); // col ponte: niente finestra (02 t92 D1)
    await page.evaluate(() => { tab = 'rie'; render(); }); // 60 (N3): nel Calendario la nuvola non c'è
    await page.click('#sync'); await expect(page.locator('#toast')).toHaveText('Su Drive ci sono dati di una versione più nuova di Soldirini. Apri Soldirini dal nuovo indirizzo.'); // 02 t87 (7)
    await expect(page.locator('#dlg')).toBeHidden();
    await expect(page.locator('#ponte [data-ponteb="I1"]')).toContainText('Alcune modifiche fatte qui non sono su Google Drive');
    await expect(page.locator('nav.tabs')).toBeHidden(); await expect(page.locator('#v-rie')).toBeHidden();
    await expect(page.locator('#ponte [data-ponte]')).toHaveText(['Passa al nuovo indirizzo']); // niente «Resta su questo indirizzo»
    // anche dopo una riapertura non scrive
    await page.reload(); await page.waitForFunction(() => window.Ponte);
    await page.evaluate(() => sync(true));
    expect([f.corpo, f.rev]).toEqual([corpo, rev]); expect(await stato(page)).toBe('I');
    await page.click('#ponte [data-ponte=passa]');
    expect(await page.evaluate(() => __aperti)).toEqual([NUOVO]);
    expect(errori).toEqual([]); await ctx.close();
  });
  test('T1 a ponte spento: nemmeno la versione normale scrive su Drive (solo «Non sincronizza»); con una versione che conosce il formato riparte', async ({ browser }) => {
    const drive = new DriveFinto();
    const { page, ctx, errori } = await telefono(browser, { ponte: false, drive });
    const f = datoFile(drive); f.appProperties.soldirini_formato = '3'; const corpo = f.corpo;
    await fisso(page); await sincronizza(page);
    expect(f.corpo).toBe(corpo); await expect(page.locator('#sync')).toHaveText('Non sincronizza');
    expect(await page.locator('#sync').getAttribute('aria-label')).toBe('Non sincronizza: apri la spiegazione'); // 25: 02 t92 D1
    await page.evaluate(() => { tab = 'rie'; render(); });
    await page.click('#sync'); await expect(page.locator('#dlg')).toBeVisible();
    await expect(page.locator('#dlgMsg')).toHaveText('Su Google Drive ci sono dati salvati da una versione più nuova di Soldirini, quindi qui la sincronizzazione è ferma. Chiudi e riapri l’app con internet per aggiornarla: le modifiche fatte su questo telefono restano e si uniscono dopo.');
    await expect(page.locator('#dlgBtns button')).toHaveText(['Ho capito']); await page.click('#dlgBtns [data-i="0"]'); await expect(page.locator('#dlg')).toBeHidden();
    await expect(page.locator('#sync')).toHaveText('Non sincronizza'); expect(f.corpo).toBe(corpo);
    await expect(page.locator('#ponte')).toBeHidden(); await expect(page.locator('nav.tabs')).toBeVisible();
    // la versione dopo (formato 2) toglie il segno e sincronizza
    await ctx.route(BASE + 'config.js', r => r.fulfill({ contentType: 'text/javascript', body: CONFIG(false).replace('FORMATO_DATI:2', 'FORMATO_DATI:3') }));
    await page.reload(); await page.waitForFunction(() => window.Ponte && Archivio.avviata);
    await sincronizza(page);
    expect(JSON.parse(f.corpo).fissi.f1.importo).toBe('500'); expect(await page.evaluate(() => DB.meta.formatoNuovo)).toBe(null);
    expect(errori).toEqual([]); await ctx.close();
  });
});

test.describe('Avviso del ponte con Google Drive (A, B, H; R-T2)', () => {
  test('A: avviso in cima al Riepilogo, non si chiude; «Come fare» chiuso; nessuna email o numero', async ({ browser }) => {
    const { page, ctx, errori } = await telefono(browser);
    await vaiRie(page); await aspettaSync(page);
    const box = page.locator('#ponte');
    await expect(box).toBeVisible(); expect(await stato(page)).toBe('A');
    await expect(box.locator('h2')).toHaveText('🚚Soldirini cambia indirizzo');
    await expect(box).toContainText(`Da ora si apre da ${NUOVO}. Questo indirizzo funziona ancora per qualche mese.`);
    await expect(box).toContainText('I tuoi dati sono su Google Drive: al nuovo indirizzo accedi con lo stesso account e ritrovi tutto.');
    await expect(box.locator('.pnletto')).toHaveText('Quando hai letto, scrivi a chi ti ha dato Soldirini per dirgli che lo sai.');
    await expect(box.locator('details')).not.toHaveAttribute('open');
    await expect(box.locator('[data-ponte=passa]')).not.toHaveAttribute('aria-disabled');
    expect(await box.innerText()).not.toMatch(/@|\+39|\d{3}\s?\d{3}\s?\d{3,4}/);
    await expect(box.locator('.pnguscio')).toHaveCount(0);
    // sopra il riquadro dei soldi; nelle altre sezioni non c'è
    expect(await page.evaluate(() => $('ponte').getBoundingClientRect().bottom <= $('rieTot').getBoundingClientRect().top)).toBe(true);
    await expect(box.locator('ol li').nth(2)).toContainText('Poi aprila una volta: solo dopo «Condividi» verso Soldirini funziona.'); // 02 t87 (8)
    await expect(box.locator('h2 span')).toHaveAttribute('aria-hidden', 'true');
    await page.evaluate(() => vaiA('cal')); await expect(box).toBeHidden();
    expect(errori).toEqual([]); await ctx.close();
  });
  test('T3 e 03 t31 §2.4 (3): «Passa» bloccato con modifiche non inviate, busta in attesa, senza rete, Drive in pausa; una frase sola, nell’ordine B2, B4, B3, B1', async ({ browser }) => {
    const { page, ctx, errori } = await telefono(browser);
    await vaiRie(page); await aspettaSync(page);
    const why = page.locator('#ponte .pnwhy'), passa = page.locator('#ponte [data-ponte=passa]');
    // B1: modifiche ancora sul telefono (sincronizzazione rimandata)
    await page.evaluate(() => { D().fissi = { f1: { id: 'f1', cat: 'casa', nome: 'Affitto', importo: '500', giorno: '3', dal: '2026-01', al: '', rate: '', nota: '', updatedAt: 1 } }; DB.meta.seq++; persist(); clearTimeout(syncTimer); renderSync(); });
    await expect(why).toHaveText('Aspetta un momentoAlcune modifiche sono ancora solo su questo telefono. Quando in alto compare «Sincronizzato» puoi passare.');
    await expect(passa).toHaveAttribute('aria-disabled', 'true');
    await passa.dispatchEvent('click'); expect(await page.evaluate(() => [__aperti.length, !!DB.meta.ponte?.passato])).toEqual([0, false]);
    // B3 prima di B1: una busta in attesa
    await page.evaluate(() => { D().buste = { b1: { id: 'b1', mese: '2026-11', daCaricare: true, updatedAt: 1 } }; renderSync(); });
    await expect(why).toHaveText('1 busta paga o cedolino non è ancora su Google DriveResta su questa pagina finché in alto compare «Sincronizzato».');
    await page.evaluate(() => { D().buste.b2 = { id: 'b2', mese: '2026-10', daCaricare: true, updatedAt: 1 }; renderSync(); });
    await expect(why.locator('b')).toHaveText('2 buste paga o cedolini non sono ancora su Google Drive');
    // B4 prima di B3: Drive in pausa (con il gesto vero)
    await page.evaluate(() => { DB.meta.drivePausa = { gen: 2, il: '2026-12-01' }; renderSync(); });
    await expect(why).toHaveText('Google Drive non riceve i datiSoldirini non riesce a inviare le ultime modifiche. Tocca la nuvola in basso e rispondi alla domanda.');
    // B2 prima di tutto il resto: senza rete
    await ctx.setOffline(true); await page.evaluate(() => window.dispatchEvent(new Event('offline')));
    await expect(why).toHaveText('Sei senza connessioneLe ultime modifiche partono appena torna internet. Poi puoi passare.');
    // tutto risolto: il pulsante si attiva da solo
    await ctx.setOffline(false); await page.evaluate(() => { DB.meta.drivePausa = null; D().buste = {}; window.dispatchEvent(new Event('online')); scheduleSync(0); });
    await aspettaSync(page);
    await expect(why).toHaveCount(0); await expect(passa).not.toHaveAttribute('aria-disabled');
    // B4 con un errore di invio: tocca la scritta e riprova
    await page.evaluate(() => { needLogin = true; renderSync(); });
    await expect(why).toContainText('Tocca la scritta «Accedi di nuovo» in alto e accedi con Google.');
    await page.evaluate(() => { needLogin = false; lastErr = 'Drive non risponde'; renderSync(); });
    await expect(why).toContainText('Tocca la scritta in alto: Soldirini riprova a inviare le modifiche.');
    expect(errori).toEqual([]); await ctx.close();
  });
  test('R-T2: dopo «Passa» solo l’avviso H, nessuna sincronizzazione da sola (anche riaperta); «Resta su questo indirizzo» la riattiva', async ({ browser }) => {
    const drive = new DriveFinto();
    const { page, ctx, errori } = await telefono(browser, { drive });
    await fisso(page); await aspettaSync(page); await vaiRie(page);
    await page.click('#ponte [data-ponte=passa]');
    expect(await page.evaluate(() => __aperti)).toEqual([NUOVO]);
    expect(await stato(page)).toBe('H');
    await expect(page.locator('#ponte h2')).toHaveText('🚚Sei passato al nuovo indirizzo');
    await expect(page.locator('#ponte [data-ponte]')).toHaveText(['Apri il nuovo indirizzo', 'Cancella i dati da questo indirizzo', 'Resta su questo indirizzo']);
    await expect(page.locator('nav.tabs')).toBeHidden(); await expect(page.locator('#sync')).toHaveText('Non sincronizza');
    // un altro telefono cambia i dati su Drive: questo non li prende e non scrive
    const f = datoFile(drive), o = JSON.parse(f.corpo); o.fissi.f1.importo = '700'; o.fissi.f1.updatedAt = 5; f.corpo = JSON.stringify(o); drive.nuovaRevisione(f); const rev = f.rev;
    await page.reload(); await page.waitForFunction(() => window.Ponte && Archivio.avviata); await page.waitForTimeout(500);
    await page.evaluate(() => sync(true));
    expect(await stato(page)).toBe('H'); expect(f.rev).toBe(rev);
    expect(await page.evaluate(() => D().fissi.f1.importo)).toBe('500');
    await page.click('#ponte [data-ponte=resta]');
    await expect(page.locator('#toast')).toHaveText('✓ Qui Soldirini sincronizza di nuovo con Google Drive.');
    await expect.poll(() => page.evaluate(() => D().fissi.f1.importo)).toBe('700');
    expect(await stato(page)).toBe('A');
    await expect(page.locator('nav.tabs')).toBeVisible();
    expect(errori).toEqual([]); await ctx.close();
  });
  test('G4: aperto dalla vecchia app Android: riga in più e «Come fare» senza iPhone, con «Disinstalla»; anche dopo una ricarica', async ({ browser }) => {
    const { page, ctx, errori } = await telefono(browser, { guscio: true });
    await vaiRie(page); await aspettaSync(page);
    await expect(page.locator('#ponte .pnguscio')).toHaveText('Stai usando la vecchia app Android di Soldirini. Dopo il passaggio installa Soldirini dal nuovo indirizzo con il navigatore, poi togli questa app dal telefono.');
    const ol = page.locator('#ponte ol li');
    await expect(ol.nth(2)).not.toContainText('iPhone'); await expect(ol.nth(3)).toContainText('Disinstalla');
    expect(errori).toEqual([]); await ctx.close();
  });
});

test.describe('Avviso del ponte senza Google Drive (C, D, E, B5, B6; F2)', () => {
  test('C → copia → D; B6 se cambi qualcosa dopo la copia; «Passa» → E; con l’accesso fatto e la cartella mai scelta: B5', async ({ browser }) => {
    const { page, ctx, errori } = await telefono(browser, { login: false });
    await fisso(page); await vaiRie(page);
    expect(await stato(page)).toBe('C');
    await expect(page.locator('#ponte')).toContainText('I tuoi dati sono solo su questo telefono. Per portarli al nuovo indirizzo salva una copia: lì la riprendi con «Riprendi da una copia».');
    await expect(page.locator('#ponte [data-ponte]')).toHaveText(['Salva una copia per il trasloco']);
    await page.evaluate(() => { DB.meta.copia = { password: false }; });
    await page.click('#ponte [data-ponte=copia]');
    await expect(page.locator('#cpTit')).toHaveText('Il file non sarà protetto');
    await Promise.all([page.waitForEvent('download'), page.click('[data-cp=salvano]')]);
    expect(await stato(page)).toBe('D');
    await expect(page.locator('#ponte')).toContainText(`Copia salvata. Ora apri ${NUOVO}, vai in Impostazioni e tocca Riprendi da una copia.`);
    await expect(page.locator('#ponte [data-ponte]')).toHaveText(['Passa al nuovo indirizzo', 'Salva una copia per il trasloco']);
    // B6
    await page.evaluate(() => { D().fissi.f1.importo = '520'; D().fissi.f1.updatedAt = 3; changed(); });
    await expect(page.locator('#ponte .pnwhy')).toHaveText('Hai cambiato qualcosa dopo la copiaSalva una copia nuova, così porti anche le ultime modifiche.');
    await expect(page.locator('#ponte [data-ponte=passa]')).toHaveAttribute('aria-disabled', 'true');
    await page.evaluate(() => Ponte.copiaFatta());
    await expect(page.locator('#ponte .pnwhy')).toHaveCount(0);
    await page.click('#ponte [data-ponte=passa]');
    expect(await stato(page)).toBe('E'); // senza Drive niente H: l'app resta sotto
    await expect(page.locator('#ponte')).toContainText('Hai aperto il nuovo indirizzo? Controlla lì che ci sia tutto, poi da qui puoi cancellare i dati.');
    await expect(page.locator('#ponte [data-ponte]')).toHaveText(['Passa al nuovo indirizzo', 'Cancella i dati da questo indirizzo']);
    await expect(page.locator('nav.tabs')).toBeVisible();
    expect(errori).toEqual([]); await ctx.close();
  });
  test('T3 (cartella non scelta): B5 al posto di «Passa», con «Scegli la cartella» e «Salva una copia per il trasloco»', async ({ browser }) => {
    const { page, ctx, errori } = await telefono(browser, { login: false });
    await page.evaluate(() => { DB.meta.account = { email: 'prova@esempio.invalid', name: 'Prova' }; DB.meta.skipWelcome = true; persist(); vaiA('rie'); });
    await fisso(page);
    expect([await stato(page), await page.evaluate(() => Ponte.blocco())]).toEqual(['C', 'B5']);
    await expect(page.locator('#ponte .pnwhy')).toHaveText('I tuoi dati sono solo su questo telefonoScegli la cartella di Google Drive, oppure salva una copia.');
    await expect(page.locator('#ponte [data-ponte]')).toHaveText(['Scegli la cartella', 'Salva una copia per il trasloco']);
    await page.click('#ponte [data-ponte=cartella]'); await expect(page.locator('#setup')).toBeVisible();
    expect(errori).toEqual([]); await ctx.close();
  });
});

// T2 e 03 t31 §2.4 (7): dopo «Cancella i dati da questo indirizzo» di Soldirini non resta niente; le voci finte di Strafobico restano
async function metti(page) {
  await page.evaluate(async () => {
    localStorage.setItem('strafobico-dati', '{"finto":1}'); localStorage.setItem('rimborsi-pwa-v1', '{"finto":1}'); sessionStorage.setItem('strafobico-s', '1');
    localStorage.setItem('soldirini-notif-2026-12-05', '1'); localStorage.setItem('soldirini-lock', '{"salt":"x"}'); localStorage.setItem('soldirini-nascosti', '[]');
    localStorage.setItem('soldirini-occhio', '1'); localStorage.setItem('soldirini-posto', '{}'); localStorage.setItem('soldirini-v1-illeggibile', 'x');
    sessionStorage.setItem('soldirini-spesa-attesa', '{}');
    await new Promise(ok => { const r = indexedDB.open('strafobico', 1); r.onupgradeneeded = () => r.result.createObjectStore('s'); r.onsuccess = () => { const d = r.result, t = d.transaction('s', 'readwrite'); t.objectStore('s').put('finto', 'k'); t.oncomplete = () => { d.close(); ok(); }; }; });
    await new Promise(ok => { const r = indexedDB.open('soldirini-file', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => { const d = r.result, t = d.transaction('f', 'readwrite'); t.objectStore('f').put('pdf finto', 'x'); t.oncomplete = () => { d.close(); ok(); }; }; });
    for (const c of ['soldirini-24c.66', 'font-soldirini', 'promemoria-soldirini', 'condividi-soldirini', 'strafobico-v3']) await (await caches.open(c)).put('x', new Response('1'));
  });
}
const resto = page => page.evaluate(async () => ({
  ls: Object.keys(localStorage).sort(), ss: Object.keys(sessionStorage).sort(),
  idb: (await indexedDB.databases()).map(d => d.name).sort(), cache: (await caches.keys()).sort(),
  straf: await new Promise(ok => { const r = indexedDB.open('strafobico', 1); r.onsuccess = () => { const d = r.result, q = d.transaction('s').objectStore('s').get('k'); q.onsuccess = () => { d.close(); ok(q.result); }; }; })
}));
test.describe('R-T3 · Cancella i dati da questo indirizzo', () => {
  test('T2 con Drive (F): solo i nomi di Soldirini, Strafobico intatto; poi G, anche riaperto; i dati su Drive restano', async ({ browser }) => {
    const drive = new DriveFinto();
    const { page, ctx, errori } = await telefono(browser, { drive });
    await fisso(page); await aspettaSync(page); await vaiRie(page);
    await metti(page);
    await page.click('#ponte [data-ponte=passa]');
    await page.click('#ponte [data-ponte=cancella]');
    await expect(page.locator('#dlgMsg')).toContainText('Cancellare i dati di Soldirini da questo indirizzo?');
    await expect(page.locator('#dlgMsg')).toContainText(`Prima apri ${NUOVO} e controlla che ci siano le tue attività.`);
    await expect(page.locator('#dlgMsg')).toContainText('Qui Soldirini cancella dati, copie messe da parte, impostazioni e accesso a Google. I dati su Google Drive restano.');
    await expect(page.locator('#dlgBtns button')).toHaveText(['Annulla', 'Cancella i dati']);
    await page.click('#dlgBtns [data-i="0"]'); expect(await stato(page)).toBe('H');
    await page.click('#ponte [data-ponte=cancella]'); await page.click('#dlgBtns [data-i="1"]');
    await expect.poll(() => stato(page)).toBe('G');
    const r = await resto(page);
    expect(r.ls).toEqual(['rimborsi-pwa-v1', 'strafobico-dati']);
    expect(r.ss).toEqual(['strafobico-s']);
    expect(r.idb).toEqual(['strafobico']); expect(r.straf).toBe('finto');
    expect(r.cache).toEqual(['strafobico-v3']);
    await expect(page.locator('#ponte h2')).toHaveText('🚚Soldirini ha cambiato indirizzo');
    await expect(page.locator('#ponte')).toContainText(`Qui non resta niente di Soldirini. Da ora usa ${NUOVO}.`);
    await expect(page.locator('#ponte .pnnota')).toHaveText(['Se hai l’app installata da qui, puoi togliere la vecchia icona.',
      'Se avevi acceso lo sblocco con l’impronta, nel telefono può restare una chiave «Soldirini» di tankizzu.github.io. Non contiene dati: se vuoi, toglila dalle impostazioni delle passkey del telefono.']); // 03 t87 §2
    await expect(page.locator('#welcome')).toBeHidden(); await expect(page.locator('nav.tabs')).toBeHidden();
    // niente si salva più: nemmeno una modifica o la chiusura della pagina
    await page.evaluate(() => { changed(); window.dispatchEvent(new Event('pagehide')); });
    expect((await resto(page)).ls).toEqual(['rimborsi-pwa-v1', 'strafobico-dati']);
    expect(drive.fileDati().length).toBe(1); expect(JSON.parse(datoFile(drive).corpo).fissi.f1.nome).toBe('Affitto');
    await page.click('#ponte [data-ponte=apri]'); expect(await page.evaluate(() => __aperti.at(-1))).toBe(NUOVO);
    await page.reload(); await page.waitForFunction(() => window.Ponte && Archivio.avviata);
    expect(await stato(page)).toBe('G'); await expect(page.locator('#ponte')).toBeVisible();
    expect(errori).toEqual([]); await ctx.close();
  });
  test('F2 senza Drive: «Cancella i dati» si attiva solo con la casella spuntata (vuota a ogni apertura); poi G', async ({ browser }) => {
    const { page, ctx, errori } = await telefono(browser, { login: false });
    await fisso(page); await vaiRie(page); await metti(page);
    await page.evaluate(() => Ponte.copiaFatta()); await page.click('#ponte [data-ponte=passa]');
    await page.click('#ponte [data-ponte=cancella]');
    await expect(page.locator('#dlgMsg')).toContainText('Qui Soldirini cancella tutti i dati di questo telefono. Per riaverli ti servirà la copia che hai salvato.');
    const si = page.locator('#dlgBtns [data-i="1"]');
    await expect(si).toHaveAttribute('aria-disabled', 'true');
    await si.dispatchEvent('click'); await expect(page.locator('#dlg')).toBeVisible(); // non succede niente
    await page.check('#pnFatto'); await expect(si).not.toHaveAttribute('aria-disabled');
    await page.click('#dlgBtns [data-i="0"]');
    await page.click('#ponte [data-ponte=cancella]'); await expect(page.locator('#pnFatto')).not.toBeChecked();
    await page.check('#pnFatto'); await si.click();
    await expect.poll(() => stato(page)).toBe('G');
    const r = await resto(page);
    expect([r.ls, r.idb, r.cache]).toEqual([['rimborsi-pwa-v1', 'strafobico-dati'], ['strafobico'], ['strafobico-v3']]);
    expect(errori).toEqual([]); await ctx.close();
  });
  test('senza una copia e con il pulsante bloccato non si cancella niente', async ({ browser }) => {
    const { page, ctx, errori } = await telefono(browser, { login: false });
    await fisso(page); await vaiRie(page);
    await page.evaluate(() => { DB.meta.ponte = { passato: true }; persist(); render(); });
    expect(await stato(page)).toBe('E');
    await page.click('#ponte [data-ponte=cancella]'); await expect(page.locator('#dlg')).toBeHidden();
    expect(await page.evaluate(() => datiPieni(D()))).toBe(true);
    expect(errori).toEqual([]); await ctx.close();
  });
});

test.describe('T4 e 03 t31 §2.4 (1, 5): un altro indirizzo con lo stesso account', () => {
  test('un secondo telefono con lo stesso Drive trova lo stesso file dati (nessun file nuovo) e il formato resta', async ({ browser }) => {
    const drive = new DriveFinto();
    const A = await telefono(browser, { ponte: false, drive });
    await fisso(A.page); await aspettaSync(A.page);
    const id = datoFile(drive).id;
    const B = await nuovoDispositivo(browser, { drive, ora: '2026-12-05T11:00:00+01:00', telefono: true });
    await accediEsistente(B.page);
    expect(await B.page.evaluate(() => [DB.meta.dataId, D().fissi.f1.nome])).toEqual([id, 'Affitto']);
    expect(drive.fileDati().map(f => [f.id, f.appProperties.soldirini_formato])).toEqual([[id, '2']]);
    expect([...A.errori, ...B.errori]).toEqual([]); await A.ctx.close(); await B.ctx.close();
  });
});
