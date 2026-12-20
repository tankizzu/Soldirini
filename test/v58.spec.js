// 58 · ottimizzazione approvata da Ste (19/12): librerie dei PDF solo quando servono; service worker che apre dalla copia
// e prende le novità con il solo sw.js. Solo dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo } = require('./helpers/app');
const vm = require('vm'), fs = require('fs'), path = require('path');
const SITO = process.env.SOLDIRINI_SITO || path.join(__dirname, '..', 'soldirini');

test('all’avvio jsPDF e html2canvas non ci sono; si caricano la prima volta che si crea un PDF, una volta sola', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: '2026-12-18T10:00:00+01:00' });
  await page.waitForFunction(() => window.Archivio && Archivio.avviata);
  expect(await page.evaluate(() => [!!window.jspdf, !!window.html2canvas, !!window.JSZip, !!document.querySelector('script[src*="jspdf"], script[src*="html2canvas"]')])).toEqual([false, false, true, false]);
  const r = await page.evaluate(async () => { const pg = document.createElement('div'); pg.innerHTML = '<p>Pagina inventata</p>'; const b = await pagesToPdf([pg]); const n = b.byteLength || b.length;
    await libPdf(); return [n > 500, !!window.jspdf, !!window.html2canvas, document.querySelectorAll('script[src*="jspdf"]').length]; });
  expect(r).toEqual([true, true, true, 1]);
  expect(errori).toEqual([]);
});

// il service worker in Node (come v31 H5), con una cache vera per nome
const SCOPE = 'https://esempio.test/Soldirini/';
function sw() {
  const H = {}, cassetti = new Map(), rete = [];
  const cassetto = n => { if (!cassetti.has(n)) cassetti.set(n, new Map()); const m = cassetti.get(n);
    const k = x => { const u = new URL(typeof x === 'string' ? x : x.url, SCOPE); return u; };
    return { put: async (x, r) => m.set(k(x).href, r), addAll: async L => { for (const x of L) { const u = k(x); rete.push('install ' + u.href + ' ' + (x.cache || '')); m.set(u.href, new Response('copia ' + u.pathname)); } },
      match: async (x, o = {}) => { const u = k(x); if (o.ignoreSearch) { u.search = ''; } const v = m.get(u.href); return v ? v.clone() : undefined; } }; };
  const caches = { open: async n => cassetto(n), delete: async n => cassetti.delete(n), keys: async () => [...cassetti.keys()], match: async (x, o) => { for (const n of cassetti.keys()) { const r = await cassetto(n).match(x, o); if (r) return r; } } };
  let giu = false;
  const self = { addEventListener: (t, f) => { H[t] = f; }, registration: { scope: SCOPE, showNotification() {} }, clients: { claim: async () => {} }, skipWaiting() {} };
  const ctx = vm.createContext({ self, caches, location: new URL(SCOPE), URL, Request, Response, FormData, Blob, File, console,
    fetch: async r => { rete.push(typeof r === 'string' ? r : r.url); if (giu) throw new Error('rete'); return new Response('dal sito', { status: 200 }); } });
  vm.runInContext(fs.readFileSync(path.join(SITO, 'sw.js'), 'utf8'), ctx);
  const manda = async req => { let p; H.fetch({ request: req, respondWith: x => { p = x; } }); return p ? await p : undefined; };
  const installa = async () => { let p; H.install({ waitUntil: x => { p = x; } }); await p; };
  return { manda, installa, rete, spegni: () => { giu = true; } };
}
const naviga = url => ({ method: 'GET', url, mode: 'navigate' });

test('service worker: dopo l’installazione la pagina e i file vengono dalla copia, senza chiedere niente al sito', async () => {
  const s = sw(); await s.installa();
  expect(s.rete.every(x => x.endsWith(' reload'))).toBe(true); // i file della versione nuova presi dal sito, non dalla memoria del browser
  s.rete.length = 0;
  expect(await (await s.manda(naviga(SCOPE + '?tab=cal&spesa=3,00'))).text()).toBe('copia /Soldirini/');
  expect(await (await s.manda(new Request(SCOPE + 'app.js'))).text()).toBe('copia /Soldirini/app.js');
  expect(await (await s.manda(naviga(SCOPE + 'privacy.html?x=1'))).text()).toBe('copia /Soldirini/privacy.html');
  expect(s.rete).toEqual([]);
});
test('service worker: un file che non è nella copia si chiede al sito (senza «?…» per le pagine) e se ne tiene la copia; senza rete la pagina di sempre', async () => {
  const s = sw(); await s.installa(); s.rete.length = 0;
  expect(await (await s.manda(new Request(SCOPE + 'nuovo.png'))).text()).toBe('dal sito');
  expect(s.rete).toEqual([SCOPE + 'nuovo.png']);
  await new Promise(r => setTimeout(r, 10));
  expect(await (await s.manda(new Request(SCOPE + 'nuovo.png'))).text()).toBe('dal sito'); // dalla copia
  expect(s.rete).toEqual([SCOPE + 'nuovo.png']);
  s.spegni();
  expect(await (await s.manda(naviga(SCOPE + 'sconosciuta.html?spesa=1'))).text()).toBe('copia /Soldirini/index.html');
  expect(s.rete.filter(u => /spesa=/.test(u))).toEqual([]);
});
test('service worker: nessuna ricarica da sola (né reload né controllerchange) e una sola VERSIONE uguale a quella dell’app', () => {
  const t = fs.readFileSync(path.join(SITO, 'sw.js'), 'utf8'), ui = fs.readFileSync(path.join(SITO, 'ui.js'), 'utf8');
  expect(/reload\(|navigate\(|controllerchange/.test(t)).toBe(false);
  // anche le versioni di correzione: 'soldirini-59-1' nel service worker è APP_VERSIONE '59.1'
  const sw = t.match(/const VERSIONE = 'soldirini-(\d+(?:-\d+)?)'/), app = ui.match(/APP_VERSIONE='(\d+(?:\.\d+)?)'/);
  expect(sw && app).toBeTruthy();
  expect(sw[1].replace('-', '.')).toBe(app[1]);
});
