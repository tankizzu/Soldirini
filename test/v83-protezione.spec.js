// 83: protezione da copie (piano di 03 approvato da Ste il 28/12, punto A): avviso «noai» nelle pagine, © nelle pagine fisse,
// sezione «Codice e grafica» nei Termini, link ai Termini dalle Licenze, nomi interni di riconoscimento.
const { test, expect } = require('./helpers/prova');
const fs = require('fs');
const path = require('path');
const { nuovoDispositivo } = require('./helpers/app');
const { SITO } = require('./helpers/google-finto');
const leggi = f => fs.readFileSync(path.join(SITO, f), 'utf8');
const PAGINE = ['index.html', 'privacy.html', 'termini.html', 'licenze/index.html'];

test('83 · ogni pagina ha <meta name="robots" content="noai, noimageai">, il CSP non cambia', () => {
  const html = []; const giro = d => { for (const f of fs.readdirSync(path.join(SITO, d))) { const p = path.join(d, f);
    if (fs.statSync(path.join(SITO, p)).isDirectory()) { if (f !== 'lib') giro(p); } else if (f.endsWith('.html')) html.push(p); } };
  giro('');
  expect(html.sort()).toEqual([...PAGINE].sort());
  const csp = h => h.match(/<meta http-equiv="Content-Security-Policy" content="[^"]+">/)[0];
  for (const f of PAGINE) expect(leggi(f)).toContain('<meta name="robots" content="noai, noimageai">');
  for (const f of ['termini.html', 'licenze/index.html']) expect(csp(leggi(f))).toBe(csp(leggi('privacy.html')));
});

test('83 · © 2026 Stefano Tanca nelle pagine fisse, Termini con «Codice e grafica», Licenze → Termini', async ({ browser }) => {
  for (const f of ['privacy.html', 'termini.html', 'licenze/index.html']) expect(leggi(f)).toContain('© 2026\u00a0Stefano\u00a0Tanca · Tutti\u00a0i\u00a0diritti\u00a0riservati');
  const t = leggi('termini.html');
  expect(t).toContain('<h2>8. Codice e grafica</h2>');
  expect(t).toContain('Non è permesso copiare, smontare (decompilare), modificare, ridistribuire o ripubblicare il codice o la grafica di Soldirini');
  expect(leggi('primoavvio.js')).toContain("const TERMINI = '84'");
  const { page, errori } = await nuovoDispositivo(browser);
  await page.goto(new URL('licenze/', page.url()).href);
  await page.locator('a', { hasText: 'Termini' }).first().click();
  await expect(page).toHaveTitle('Soldirini – Termini');
  expect(errori).toEqual([]);
});

test('83 · termini.html è nella copia senza rete', () => {
  expect(leggi('sw.js')).toMatch(/'termini\.html'/);
});
