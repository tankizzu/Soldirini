// 24c.43 · D-188 n. 14 (03 t36 S1-S3, L8): «Condividi verso Soldirini». Il service worker (soldirini/sw.js) provato in Node con una
// cache finta: solo il POST a ./condividi, solo foto o testo fino a 10 MB, poi sempre a ./?condividi=1. Il manifesto ha share_target.
// Solo dati inventati (D-089). SOLDIRINI_SITO: per la controprova sul codice di prima.
const path = require('path'), fs = require('fs'), vm = require('vm');
const { test, expect } = require('./helpers/prova');
const SITO = process.env.SOLDIRINI_SITO || path.join(__dirname, '..', 'soldirini');
const SCOPE = 'https://esempio.test/Soldirini/';

function sw() {
  const H = {}, cache = new Map(), C = { deleted: 0 };
  const caches = {
    open: async () => ({ put: async (k, r) => cache.set(k, r), match: async k => cache.get(k), addAll: async () => {} }),
    delete: async () => { C.deleted++; cache.clear(); return true; }, keys: async () => [], match: async () => undefined
  };
  const self = { addEventListener: (t, f) => { H[t] = f; }, registration: { scope: SCOPE, showNotification() {} }, clients: {}, skipWaiting() {} };
  const ctx = vm.createContext({ self, caches, location: new URL(SCOPE), URL, Request, Response, FormData, Blob, File, fetch: async () => { throw new Error('rete'); }, console });
  vm.runInContext(fs.readFileSync(path.join(SITO, 'sw.js'), 'utf8'), ctx);
  // risposta del service worker per una richiesta (undefined = lasciata al browser)
  const manda = async req => { let p; H.fetch({ request: req, respondWith: x => { p = x; } }); return p ? await p : undefined; };
  return { manda, cache, C };
}
const post = (fd, url = SCOPE + 'condividi') => new Request(url, { method: 'POST', body: fd });

test('S1-S3: foto condivisa nella cache a parte, poi a ./?condividi=1 (303)', async () => {
  const { manda, cache } = sw();
  const fd = new FormData(); fd.append('title', 'Titolo'); fd.append('foto', new File([new Uint8Array([1, 2, 3])], 'scontrino.png', { type: 'image/png' }));
  const r = await manda(post(fd));
  expect([r.status, r.headers.get('location')]).toEqual([303, SCOPE + '?condividi=1']);
  expect([...cache.keys()]).toEqual(['file']);
  expect(cache.get('file').headers.get('content-type')).toBe('image/png');
});
test('S2-S3: testo condiviso (titolo, testo e indirizzo) al massimo 2.000 caratteri; file troppo grande o di altro tipo = rifiutato', async () => {
  let s = sw(); let fd = new FormData(); fd.append('text', 'Pagamento di 4,50 EUR presso BAR ESEMPIO'); fd.append('url', 'https://esempio.test/x');
  await s.manda(post(fd));
  expect(await s.cache.get('testo').text()).toBe('Pagamento di 4,50 EUR presso BAR ESEMPIO\nhttps://esempio.test/x');
  s = sw(); fd = new FormData(); fd.append('text', 'x'.repeat(5000)); await s.manda(post(fd));
  expect((await s.cache.get('testo').text()).length).toBe(2000);
  s = sw(); fd = new FormData(); fd.append('foto', new File(['%PDF-1.4'], 'a.pdf', { type: 'application/pdf' })); await s.manda(post(fd));
  expect([...s.cache.keys()]).toEqual(['rifiutato']);
  s = sw(); fd = new FormData(); fd.append('foto', new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'g.jpg', { type: 'image/jpeg' })); await s.manda(post(fd));
  expect([...s.cache.keys()]).toEqual(['rifiutato']);
  s = sw(); fd = new FormData(); fd.append('foto', new File(['Spesa 3,20 EUR presso BAR'], 't.txt', { type: 'text/plain' })); await s.manda(post(fd));
  expect(await s.cache.get('testo').text()).toBe('Spesa 3,20 EUR presso BAR');
});
test('03 t86 (1b, 1c): SVG e altri tipi di immagine rifiutati; jpeg, webp e heic accettati; un errore porta il messaggio, non il silenzio', async () => {
  for (const [tipo, k] of [['image/svg+xml', 'rifiutato'], ['image/gif', 'rifiutato'], ['image/jpeg', 'file'], ['image/webp', 'file'], ['image/heic', 'file']]) {
    const s = sw(); const fd = new FormData(); fd.append('foto', new File([new Uint8Array([1, 2])], 'x', { type: tipo })); await s.manda(post(fd));
    expect([tipo, ...s.cache.keys()]).toEqual([tipo, k]);
  }
  const s = sw(); const r = await s.manda(new Request(SCOPE + 'condividi', { method: 'POST', headers: { 'Content-Type': 'multipart/form-data; boundary=x' }, body: 'non è un modulo' }));
  expect([r.status, r.headers.get('location'), ...s.cache.keys()]).toEqual([303, SCOPE + '?condividi=1', 'rifiutato']);
});
test('S1: nessun altro POST è preso dal service worker (né altri indirizzi né altri siti); i GET restano come prima', async () => {
  const { manda, cache } = sw();
  expect(await manda(post(new FormData(), SCOPE + 'altro'))).toBeUndefined();
  expect(await manda(post(new FormData(), 'https://altro.test/Soldirini/condividi'))).toBeUndefined();
  expect(cache.size).toBe(0);
});
test('manifesto: share_target con POST multipart verso ./condividi, solo immagini e testo', async () => {
  const m = JSON.parse(fs.readFileSync(path.join(SITO, 'manifest.json'), 'utf8'));
  expect(m.share_target).toEqual({ action: './condividi', method: 'POST', enctype: 'multipart/form-data',
    params: { title: 'title', text: 'text', url: 'url', files: [{ name: 'foto', accept: ['image/*', 'text/plain'] }] } });
  expect(m.shortcuts.map(s => s.url)).toEqual(['./?nuovo=1', './?tab=rie']); // le scorciatoie di prima restano
});
