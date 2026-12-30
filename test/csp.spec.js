// v24csp (D-048, D-055): politica di sicurezza dei contenuti (CSP) nel <meta>, anti-riquadro, diagnostica.
// Tutti i dati sono inventati. Le prove che provocano blocchi apposta chiamano consentiBlocchiCsp().
const fs = require('fs');
const path = require('path');
const { test, expect, consentiBlocchiCsp } = require('./helpers/prova');
const { BASE, DriveFinto, nuovoDispositivo, accedi } = require('./helpers/app');
const { SITO } = require('./helpers/google-finto');
const { sitoDaCommit } = require('./helpers/versione');

const BASE_23B = '091612a'; // 23b pubblicata: il prima per il confronto dei documenti
const POLITICA = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' https://accounts.google.com/gsi/client https://apis.google.com; worker-src 'self' blob:; connect-src 'self' https://www.googleapis.com https://oauth2.googleapis.com https://accounts.google.com/gsi/ https://nominatim.openstreetmap.org https://router.project-osrm.org; img-src 'self' data: blob:; font-src 'self' data:; style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style; frame-src https://accounts.google.com/gsi/ https://docs.google.com; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'";
const SECONDARIE = "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'";

test.describe('CSP · la politica è attiva', () => {
  test('il <meta> è il secondo elemento di <head>, prima di ogni link e script, con la politica approvata', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser);
    const r = await page.evaluate(() => { const h = [...document.head.children];
      return { primo: h[0].outerHTML, secondo: h[1].getAttribute('http-equiv'), politica: h[1].getAttribute('content'),
        primaDiLink: h.findIndex(e => e.matches('link,script,style')) > 1 }; });
    expect(r.primo).toBe('<meta charset="utf-8">');
    expect(r.secondo).toBe('Content-Security-Policy');
    expect(r.politica).toBe(POLITICA);
    expect(r.primaDiLink).toBe(true);
    const script = r.politica.split(';').find(d => d.trim().startsWith('script-src'));
    expect(script).not.toMatch(/'unsafe-inline'|'unsafe-eval'/); // regola B2
  });

  test('codice in <img onerror>, <script> aggiunto alla pagina ed eval non vengono eseguiti', async ({ browser }) => {
    const blocchi = consentiBlocchiCsp();
    const { page } = await nuovoDispositivo(browser);
    await page.evaluate(() => {
      document.body.insertAdjacentHTML('beforeend', '<img src="x-non-esiste" onerror="window.__img=1">');
      const s = document.createElement('script'); s.textContent = 'window.__script=1'; document.body.appendChild(s);
      // eval chiamato dall'app (in un'attesa), non dallo strumento di prova
      setTimeout(() => { try { eval('window.__eval=1'); } catch (e) { window.__evalErr = e.name; }
        try { new Function('window.__fn=1')(); } catch (e) { window.__fnErr = e.name; } }, 0);
    });
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => [window.__img, window.__script, window.__eval, window.__fn, window.__evalErr, window.__fnErr]))
      .toEqual([undefined, undefined, undefined, undefined, 'EvalError', 'EvalError']);
    expect(blocchi.map(b => `${b.direttiva}:${b.bloccato}`).sort()).toEqual(['script-src-attr:inline', 'script-src-elem:inline', 'script-src:eval', 'script-src:eval'].sort());
  });

  test('pagine Privacy e Licenze: hanno la loro politica e si aprono senza blocchi', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser);
    for (const p of ['privacy.html', 'licenze/']) {
      await page.goto(BASE + p);
      await expect(page.locator('h1')).toBeVisible();
      expect(await page.evaluate(() => [document.head.children[1].getAttribute('http-equiv'), document.head.children[1].getAttribute('content')]))
        .toEqual(['Content-Security-Policy', SECONDARIE]);
    }
  });
});

test('anti-riquadro: dentro un iframe di un altro sito l\'app non legge i dati e mostra solo «Apri Soldirini» (84, N3 di 03); aperta da sola sì', async ({ browser }) => {
  const { ctx, page } = await nuovoDispositivo(browser);
  await expect(page.locator('body')).toBeVisible();
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).display)).not.toBe('none');
  await ctx.route('https://altro-sito.test/**', r => r.fulfill({ contentType: 'text/html', body: `<!doctype html><h1>Altro sito</h1><iframe id="f" src="${BASE}" width="390" height="600"></iframe>` }));
  const p2 = await ctx.newPage();
  const caricati = []; p2.on('request', r => { if (r.url().startsWith(BASE) && /\.js$/.test(r.url())) caricati.push(r.url().slice(BASE.length)); });
  await p2.goto('https://altro-sito.test/');
  const f = p2.frameLocator('#f');
  await expect(f.locator('body')).toHaveText('Soldirini si apre solo da sola, per proteggere i tuoi dati.Apri Soldirini');
  const a = f.locator('#apriDaSola');
  expect(await a.evaluate(e => [e.target, e.rel, e.getAttribute('href') === location.href])).toEqual(['_top', 'noopener', true]);
  const frame = p2.frames().find(x => x.url().startsWith(BASE));
  expect(await frame.evaluate(() => [Archivio.riquadro, Archivio.avviata, typeof IN_RIQUADRO, typeof DB, !!document.querySelector('nav.tabs')])).toEqual([true, false, 'undefined', 'undefined', false]);
  expect(caricati.filter(u => !/^(tema|archivio)\.js/.test(u))).toEqual([]); // nessun altro file dell'app
  await expect(f.locator('#toast')).toHaveCount(0);
});

// 24c.42 · D-188 n. 16 (D-137): il riquadro «Soldirini ha bloccato qualcosa» non è più nella vista. La CSP blocca come prima e i
// blocchi restano solo in memoria (ora, direttiva, nome del sito), per queste prove.
test.describe('CSP · niente riquadro nella vista, blocchi solo in memoria', () => {
  test('con un blocco: nessun riquadro in Impostazioni → Account; in memoria solo il nome del sito, niente nel telefono né nei dati', async ({ browser }) => {
    consentiBlocchiCsp();
    const { page } = await nuovoDispositivo(browser, { drive: new DriveFinto() });
    await accedi(page);
    await page.evaluate(() => { setTimeout(() => { fetch('https://sito-estraneo.test/percorso/privato?token=SEGRETO123&cf=RSSMRA90E12H501X').catch(() => {}); }, 0); });
    await page.waitForFunction(() => CSP_BLOCCHI.length === 1);
    await page.click('nav [data-tab=pro]');
    await page.evaluate(() => { const d = $('accBox').closest('details'); if (d) d.open = true; });
    await expect(page.locator('#accBox')).toBeVisible();
    await expect(page.locator('#cspBox')).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText('Soldirini ha bloccato qualcosa');
    expect(await page.evaluate(() => CSP_BLOCCHI.map(b => [b.dir, b.da]))).toEqual([['connect-src', 'sito-estraneo.test']]);
    expect(await page.evaluate(() => JSON.stringify(CSP_BLOCCHI))).not.toMatch(/SEGRETO|RSSMRA|percorso|token/);
    expect(await page.evaluate(() => JSON.stringify(localStorage).includes('sito-estraneo') || JSON.stringify(DB).includes('sito-estraneo'))).toBe(false);
  });
});

test.describe('CSP · documenti identici alla 23b', () => {
  // stessi dati inventati nelle due versioni; confronto pixel per pixel delle pagine prima della compressione in PDF
  async function pagine(browser, sito) {
    const { page } = await nuovoDispositivo(browser, { sito });
    return page.evaluate(async () => {
      const pr = D().profilo; Object.assign(pr, { nome: 'Mario', cognome: 'Prova', via: 'Via Inventata 1', residenza: 'Paese di prova', cf: 'PRVMRA80A01H501Z' });
      const p = nuovoProgetto(); p.nome = 'Squadra di prova'; p.colore = '#4a5f8a';
      Object.assign(p.rimborso, { attivo: true, origine: 'Paese di prova', tariffa: 0.4, occasione: 'Allenatore', mansione: 'Allenatore', squadra: 'Under 15' });
      p.rimborso.assoc = { riga1: 'Spett.le', nome: 'Associazione di prova', nomeBig: 'PROVA', via: 'Via Esempio 2', citta: 'Città di prova', cf: '' };
      p.rimborso.luoghi = [{ id: 'l1', nome: 'Palestra di prova', km: 12.5 }];
      Object.assign(p.ore, { attivo: true, tariffa: '15', categoria: 'occasionale' });
      D().progetti[p.id] = p;
      const ev = (id, data, campi) => { D().eventi[id] = Object.assign({ id, pid: p.id, data, tipo: 'allenamento', titolo: '', ore: false, fasce: [], rimborso: false, spese: [], created: 1, updatedAt: 1 }, campi); };
      ev('e1', '2026-10-05', { rimborso: true, km: 25, luogo: 'Palestra di prova', spese: [{ tipo: 'pedaggi', importo: '3.20' }] });
      ev('e2', '2026-10-12', { rimborso: true, km: 25, luogo: 'Palestra di prova' });
      ev('e3', '2026-10-14', { ore: true, fasce: [{ da: '17:00', a: '19:30' }] });
      ev('e4', '2026-10-21', { ore: true, fasce: [{ da: '17:00', a: '19:00' }] });
      if (window.libPdf) await libPdf(); const foto = []; const orig = window.html2canvas; // 58: le librerie dei PDF si caricano quando servono
      window.html2canvas = async (...a) => { const c = await orig(...a); foto.push(c.toDataURL('image/png')); return c; };
      try { await pdfRimbBytes(p.id, '2026-10'); const n = foto.length; await pagesToPdf(pagineOre('2026-10')); return { rimborso: foto.slice(0, n), ore: foto.slice(n) }; }
      finally { window.html2canvas = orig; }
    });
  }
  test('ricevuta, nota spese e prospetto ore: stesse pagine, pixel per pixel', async ({ browser }) => {
    const prima = sitoDaCommit(BASE_23B, 'SOLDIRINI_23B');
    test.skip(!prima.sito, prima.motivo);
    const a = await pagine(browser, prima.sito);
    const b = await pagine(browser, SITO);
    expect(a.rimborso.length).toBeGreaterThanOrEqual(2); // ricevuta + nota spese
    expect(a.ore.length).toBeGreaterThanOrEqual(1);
    expect(b.rimborso.length).toBe(a.rimborso.length);
    expect(b.ore.length).toBe(a.ore.length);
    a.rimborso.forEach((x, i) => expect(b.rimborso[i] === x, `pagina ${i + 1} del rimborso`).toBe(true));
    a.ore.forEach((x, i) => expect(b.ore[i] === x, `pagina ${i + 1} del prospetto ore`).toBe(true));
  });
});

test('senza rete: l\'app si apre dalla copia sul telefono e la politica resta attiva', async ({ browser }) => {
  const blocchi = consentiBlocchiCsp();
  const ctx = await browser.newContext({ serviceWorkers: 'allow', locale: 'it-IT' });
  // senza primo avvio, come le altre prove: col primo avvio (v25) nav.tabs si nasconde dopo l'avvio (body.primo-on) e, sotto
  // carico, la prova la guardava quando era già nascosta (run 48958249216)
  await ctx.addInitScript(() => { window.__provePrimoAvvio = 'fatto'; });
  await require('./helpers/google-finto').collega(ctx, {});
  const page = await ctx.newPage();
  await page.goto(BASE);
  await page.waitForFunction(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!(r && r.active); }, null, { timeout: 30000 });
  // tutti i file dell'elenco FILE di sw.js nella copia della versione, non solo la cache aperta
  const sw = fs.readFileSync(path.join(SITO, 'sw.js'), 'utf8');
  const versione = /const VERSIONE = '([^']+)'/.exec(sw)[1], file = eval(/const FILE = (\[[\s\S]*?\]);/.exec(sw)[1]);
  await page.waitForFunction(async ([v, F]) => { if (!(await caches.has(v))) return false; const c = await caches.open(v);
    for (const f of F) if (!(await c.match(new URL(f, location.href).href))) return false; return true; }, [versione, file], { timeout: 30000 });
  await page.reload(); // ora la pagina è servita dal service worker
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
  await ctx.setOffline(true);
  await page.reload();
  await expect(page.locator('nav.tabs')).toBeVisible();
  expect(await page.evaluate(() => [navigator.onLine, !!navigator.serviceWorker.controller, document.head.children[1].getAttribute('http-equiv')])).toEqual([false, true, 'Content-Security-Policy']);
  await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<img src="x-non-esiste" onerror="window.__img=1">'));
  // sotto carico (runner di GitHub) il blocco arriva anche dopo 200 ms: si aspetta il blocco, poi si controlla che l'onerror non sia partito
  await expect.poll(() => blocchi.some(b => b.direttiva === 'script-src-attr'), { timeout: 10000 }).toBe(true);
  expect(await page.evaluate(() => window.__img)).toBeUndefined();
  await ctx.close();
});

// 84 (controllo esterno P4): Tesseract 5.1.1 è servito dal sito (soldirini/lib/tesseract): lettura di un'immagine inventata sotto la
// CSP, senza nessuna richiesta fuori dal sito.
test('Tesseract dal sito sotto la CSP: lettura di un\'immagine inventata senza blocchi e senza jsDelivr', async ({ browser }) => {
  test.setTimeout(180000);
  const { page } = await nuovoDispositivo(browser);
  const richieste = [], fuori = [];
  page.on('request', r => { const u = r.url(); if (u.startsWith(BASE)) richieste.push(u.slice(BASE.length)); else if (!/^(blob|data):/.test(u)) fuori.push(u); });
  const testo = await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 900; c.height = 260; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 900, 260); g.fillStyle = '#000'; g.font = '48px Arial';
    g.fillText('PROVA LETTURA', 40, 100); g.fillText('SOLDIRINI 2026', 40, 190);
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    const r = await Buste.testoBusta(new File([blob], 'prova.png', { type: 'image/png' }));
    const visti = new WeakSet(); const testo = (x, d = 0) => typeof x === 'string' ? x : (x && typeof x === 'object' && d < 6 && !visti.has(x) && (visti.add(x), true)) ? Object.values(x).map(v => testo(v, d + 1)).join(' ') : '';
    return testo(r);
  });
  expect(testo).toMatch(/PROVA/);
  expect(testo).toMatch(/SOLDIRINI/);
  expect(fuori).toEqual([]);
  expect(richieste).toEqual(expect.arrayContaining(['lib/tesseract/tesseract.min.js', 'lib/tesseract/worker.min.js', 'lib/tesseract/lingue/eng.traineddata.gz']));
  expect(richieste.some(u => /^lib\/tesseract\/core\/tesseract-core-(simd-)?lstm\.wasm\.js$/.test(u))).toBe(true);
});
