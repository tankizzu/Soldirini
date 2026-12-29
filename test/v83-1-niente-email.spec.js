// 83 (richiesta di Ste del 29/12: «Non deve mostrare la mia mail»): in soldirini/ nessun indirizzo email vero.
// Sono ammessi solo indirizzi di esempio nei suggerimenti dei campi (dominio di esempio). Le librerie di altri (lib/) restano fuori.
const { test, expect } = require('./helpers/prova');
const fs = require('fs');
const path = require('path');
const { SITO } = require('./helpers/google-finto');
const ESEMPIO = /@(societa\.it|example\.(com|org)|users\.noreply\.github\.com)$/i; // societa.it: suggerimento del campo email del progetto

test('83 · nessun indirizzo email vero nei file del sito', () => {
  const trovati = [];
  const giro = d => { for (const f of fs.readdirSync(path.join(SITO, d))) { const p = path.join(d, f);
    if (fs.statSync(path.join(SITO, p)).isDirectory()) { if (f !== 'lib') giro(p); continue; }
    if (!/\.(html|js|css|json|txt|webmanifest)$/.test(f) || p.startsWith('licenze')) continue;
    for (const m of fs.readFileSync(path.join(SITO, p), 'utf8').matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g))
      if (!ESEMPIO.test(m[0])) trovati.push(`${p}: ${m[0]}`); } };
  giro('');
  expect(trovati).toEqual([]);
  expect(fs.readFileSync(path.join(SITO, 'privacy.html'), 'utf8')).not.toContain('mailto:');
  expect(fs.readFileSync(path.join(SITO, 'termini.html'), 'utf8')).not.toContain('mailto:');
});
