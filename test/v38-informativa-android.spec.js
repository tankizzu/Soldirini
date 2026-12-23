// 38 (testo B1 fatto per la 35, rimasto fermo) · informativa: «Spese dalla banca (app per Android)» (testo di 03, tono di 02)
const path = require('path'), fs = require('fs');
const { test, expect } = require('./helpers/prova');

const t = fs.readFileSync(path.join(__dirname, '..', 'soldirini', 'privacy.html'), 'utf8');

test('informativa 38: sezione nuova dopo «Notifiche» e prima di «Età minima», con lo sblocco «(da Android 12)»', () => {
  expect(t).toContain('<i>Aggiornata il 23 dicembre 2026 (versione 67.2)</i>');
  const h2 = [...t.matchAll(/<h2>([^<]+)<\/h2>/g)].map(m => m[1]);
  const i = h2.indexOf('Spese dalla banca (app per Android)');
  expect(i).toBeGreaterThan(0);
  expect([h2[i - 1], h2[i + 1]]).toEqual(['Notifiche', 'Età minima']);
  expect(t).toContain('È <b>facoltativa</b>: resta spenta finché non la accendi tu.');
  expect(t).toContain('Il testo della notifica non viene salvato.');
  expect(t).toContain('Tiene al massimo 50 spese. Ognuna resta al massimo 7 giorni');
  expect(t).toContain('devi sbloccare il telefono (da Android 12).');
});

test('informativa 38: una riga in «Perché questi trattamenti sono leciti» e una in «Cancellare i dati»', () => {
  expect(t).toContain('copia di sicurezza salvata da te, spese dalla banca nell’app per Android) si attivano solo quando le scegli tu.');
  const can = t.slice(t.indexOf('<h2>Cancellare i dati</h2>'));
  expect(can).toContain('<p><b>Spese dalla banca (Android).</b> Le spese trovate e non ancora aggiunte si cancellano da sole dopo 7 giorni.');
  expect(can.indexOf('Spese dalla banca (Android)')).toBeLessThan(can.indexOf('<b>Tutti i tuoi dati.</b>'));
});

test('Primo.PRIVACY è 50 (dalla 50)', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', 'soldirini', 'primoavvio.js'), 'utf8');
  expect(js).toMatch(/PRIVACY = '67.2'/);
});

test('informativa 38: le frasi del 14/12 (03 §5) e la cronologia del browser per i link con #', () => {
  expect(t).toContain('la prima volta Soldirini te lo chiede; poi Impostazioni → Account → Spese dalla banca');
  expect(t).toContain('passa a Soldirini nello stesso telefono per mostrartelo: non arriva al sito, non si salva e sparisce quando chiudi Soldirini. Si salvano solo le spese che aggiungi e le entrate che scegli, senza il nome di chi manda i soldi.');
  expect(t).toContain('non nell’indirizzo della pagina, quindi non finiscono nella cronologia del browser');
  expect(t).toContain('non mandarlo all’orologio, all’auto o ad altri dispositivi collegati');
  expect(t).toContain('Il browser però la salva nella sua <b>cronologia</b>');
  expect(t).not.toContain('quella parte del link resta sul telefono e non arriva a nessuno');
});
