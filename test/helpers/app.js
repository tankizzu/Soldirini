// Aiuti comuni: apre Soldirini in un "dispositivo" finto, accede con Google finto, aspetta la sincronizzazione.
'use strict';
const { expect } = require('@playwright/test');
const { BASE, DriveFinto, CalendarFinto, collega } = require('./google-finto');

// Apre un nuovo dispositivo (contesto del browser separato: memoria del telefono propria).
// ora: data e ora fisse del telefono (orologio finto di Playwright), es. '2026-11-17T10:00:00+01:00'
// primo: true = il telefono parte come un telefono nuovo della v25, con il primo avvio. Di base le prove di sempre partono
// senza primo avvio (window.__provePrimoAvvio = 'fatto'), come prima della v25.
async function nuovoDispositivo(browser, { drive, calendar, stato, telefono = true, sito, ora, contesto, primo = false } = {}) {
  const ctx = await browser.newContext({
    reducedMotion: 'reduce', serviceWorkers: 'block', locale: 'it-IT', timezoneId: 'Europe/Rome',
    ...(telefono ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : {}),
    ...(contesto || {}) // 24c.5: opzioni in più del contesto (es. userAgent, colorScheme)
  });
  await collega(ctx, { drive, calendar, sito });
  if (!primo) await ctx.addInitScript(() => { window.__provePrimoAvvio = 'fatto'; });
  if (ora) await ctx.clock.setFixedTime(new Date(ora));
  if (stato) await ctx.addInitScript(([k, v]) => { if (!sessionStorage.getItem('__statoMesso')) { localStorage.setItem(k, v); sessionStorage.setItem('__statoMesso', '1'); } }, ['soldirini-v1', JSON.stringify(stato)]);
  const page = await ctx.newPage();
  conArchivio(page);
  const errori = [];
  page.on('pageerror', e => errori.push(e.message));
  await page.goto(BASE);
  return { ctx, page, errori };
}

// v24b: archivio.js legge i dati da IndexedDB e solo dopo carica gli altri file dell'app, anche dopo l'evento "load".
// Dopo goto/reload si aspetta che l'app sia partita; prima di un reload si aspetta la fine della scrittura in corso
// (come farebbe un telefono che resta aperto). Le versioni vecchie (senza Archivio) non aspettano niente.
const avviata = page => page.waitForFunction(() => !window.Archivio || window.Archivio.avviata === true, null, { timeout: 20000 });
function conArchivio(page) {
  const goto = page.goto.bind(page), reload = page.reload.bind(page);
  page.goto = async (...a) => { const r = await goto(...a); if (String(a[0]).startsWith(BASE)) await avviata(page); return r; };
  page.reload = async (...a) => {
    await page.evaluate(() => window.Archivio && window.Archivio.salvato && window.Archivio.salvato()).catch(() => {});
    // scena.js toglie la voce della cronologia di un foglio appena chiuso con history.back() dopo 260 ms, a meno che la pagina
    // stia partendo (beforeunload). Il reload di Playwright arriva dal browser: «beforeunload» scatta solo quando risponde il
    // server, e un back() nel mezzo annulla il reload, che non arriva più a "load" (server 23/12, v25:145). Come un telefono
    // che ricarica, la pagina sa subito che sta partendo.
    await page.evaluate(() => dispatchEvent(new Event('beforeunload'))).catch(() => {});
    const r = await reload(...a); if (page.url().startsWith(BASE)) await avviata(page); return r;
  };
  return page;
}

async function testoSync(page) { return ((await page.textContent('#sync')) || '').trim(); }

// Stato della sincronizzazione letto dall'app (non solo la scritta).
const statoSync = page => page.evaluate(() => ({ testo: ($('sync').textContent || '').trim(), syncing, lastSync: DB.meta.lastSync || 0,
  dataId: DB.meta.dataId || null, inCoda: pendingCount(), timer: !!syncTimer }));

// Aspetta una sincronizzazione FINITA E RIUSCITA: scritta "Sincronizzato", nessuna sincronizzazione in corso,
// file dati noto, niente da inviare e ultima sincronizzazione successiva a "dopo" (v20b: prima bastava la scritta).
async function aspettaSync(page, { dopo = 0, ms = 20000 } = {}) {
  await expect.poll(async () => { const s = await statoSync(page);
    return s.testo === 'Sincronizzato' && !s.syncing && s.dataId && s.inCoda === 0 && s.lastSync > dopo ? 'ok' : JSON.stringify(s); },
  { timeout: ms, message: 'la sincronizzazione non è finita' }).toBe('ok');
}

// Sincronizza adesso e aspetta che QUESTA sincronizzazione finisca: annulla quella programmata da changed()
// e, se una è già in corso, aspetta che termini (sync() chiamata durante un'altra esce subito senza fare niente).
async function sincronizza(page) {
  return page.evaluate(async () => {
    clearTimeout(syncTimer);
    while (syncing) await new Promise(r => setTimeout(r, 20));
    await sync(true);
  });
}

// Primo accesso con Google finto: crea la cartella su Drive e sincronizza.
// 24b.2: prima si aspetta la libreria di Google (finta), che arriva per conto suo. Su GitHub, più lento, il tocco arrivava
// prima e login() rispondeva "Google non è ancora pronto": la finestra della cartella non compariva (sync.spec.js:12, 18/11).
const googlePronto = page => page.waitForFunction(() => !!(window.google && google.accounts && google.accounts.oauth2), null, { timeout: 20000 });
// v25: il pulsante «Accedi con Google» del benvenuto non c'è più (ora è nel primo avvio); senza primo avvio si accede
// come da Impostazioni → Account, con login()
const accediOra = page => page.evaluate(() => { login(); });
async function accedi(page) {
  await googlePronto(page);
  await accediOra(page);
  await page.waitForSelector('#setup:not([hidden])');
  await page.click('#setupMy');
  await aspettaSync(page);
}

// Accesso su un secondo dispositivo, quando su Drive c'è già il file dati.
async function accediEsistente(page) {
  await googlePronto(page);
  await accediOra(page);
  await aspettaSync(page);
}

// 24c.18: aspetta che sia passata la lettura a tempo di entrate.js (setTimeout di 800 ms subito prima di window.Entrate):
// crea da sola le raccolte vuote che mancano (entrate:{}, a volte buste:{}). Su GitHub Actions poteva partire dopo la
// "fotografia" dei dati di una prova e far sembrare cambiati i dati (v24c17.spec.js:490 run 45900090003, v24c.spec.js:250).
// Entrate si vede dopo il setTimeout: 850 ms dopo averlo visto il timer è già scaduto; il setTimeout(0) finale parte dopo di lui.
async function dopoAvvio(page) {
  await page.waitForFunction(() => window.Entrate);
  const t = await page.evaluate(() => performance.now());
  await page.waitForFunction(t => performance.now() >= t + 850, t, { polling: 50 });
  await page.evaluate(() => new Promise(r => setTimeout(r, 0)));
}
// 24c.31 (U2, D-221): le domande di «Esci» sono finestre dell'app (prima confirm() del browser): tocca «Esci» e, se c'è, «Esci e perdi le modifiche»
async function confermaEsci(page) {
  for (let i = 0; i < 2; i++) {
    const b = page.locator('#dlgBtns button', { hasText: /^Esci( e perdi le modifiche)?$/ }).first();
    try { await b.waitFor({ state: 'visible', timeout: i ? 1000 : 5000 }); } catch (e) { return; }
    // 34: la domanda di prima può essere ancora visibile mentre scende (M7, 220 ms) e sparire durante il tocco: allora è già chiusa,
    // e il tocco senza limite aspettava fino al tempo massimo della prova (v24c43:413 con la macchina carica)
    try { await b.click({ timeout: 3000 }); } catch (e) { if (await b.isVisible()) throw e; }
    await page.waitForTimeout(50);
  }
}
// Apre (o chiude) una sezione <details> toccando il suo <summary> e aspetta l'evento «toggle», con cui l'app ricorda la
// sezione aperta (pensione.js, plus.js). L'evento arriva dopo il tocco, in un compito a parte: un render() chiamato prima
// ricostruirebbe la pagina senza saperlo (con la macchina carica le prove fallivano, prove-data 03/12/2026).
async function tocca(summary) {
  const det = summary.locator('xpath=..');
  await det.evaluate(d => { d.__toggle = new Promise(r => d.addEventListener('toggle', () => r(d.open), { once: true })); });
  await summary.click();
  return det.evaluate(d => d.__toggle);
}

// Aspetta che animazioni e transizioni CSS della pagina siano finite (con «riduci movimento» durano 1 ms, ma con la macchina
// carica il fotogramma dopo può tardare): si misurano colori e posizioni solo a pagina ferma (prove-data 03/12/2026).
const ferma = page => page.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running'));

// 54 (stile Scena S1): tocca una voce della barra in basso come la persona. Un foglio delle Impostazioni aperto copre la barra:
// prima si chiude (Esc, come Indietro); la barra stretta (pagina scorsa in giù) mostra solo la voce scelta: il primo tocco la riapre.
async function barra(page, nome) {
  if (await page.locator('#v-pro .stack > details.fold[open]').count()) { await page.keyboard.press('Escape'); await page.locator('#v-pro .stack > details.fold[open]').first().waitFor({ state: 'detached', timeout: 3000 }).catch(() => {}); }
  if (await page.evaluate(() => document.body.classList.contains('barStretta'))) { await page.locator('nav.tabs button.on').click(); await page.waitForFunction(() => !document.body.classList.contains('barStretta')); await page.waitForTimeout(550); }
  await page.locator('nav.tabs button', { hasText: nome }).click();
}

module.exports = { barra, accediOra, ferma, tocca, confermaEsci, BASE, dopoAvvio, DriveFinto, CalendarFinto, nuovoDispositivo, conArchivio, avviata, accedi, accediEsistente, aspettaSync, sincronizza, statoSync, testoSync };
