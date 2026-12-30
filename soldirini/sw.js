// Soldirini funziona anche senza rete.
// Quando cambi i file su GitHub, aumenta il numero di versione qui sotto.
const VERSIONE = 'soldirini-85';
const FILE = ['./', 'index.html', 'tema.js', 'archivio.js', 'config.js', 'limiti.js', 'numeri.js', 'progcalc.js', 'app.js', 'plus.js', 'tassecalc.js', 'tasse.js', 'ui.js', 'nascondi.js', 'word.js', 'pdfdoc.js', 'stipcalc.js', 'pencalc.js', 'bustecalc.js', 'lavoricalc.js', 'buste.js', 'stipendio.js', 'sceltecalc.js', 'scelte.js', 'spesecalc.js', 'attivita.js', 'programma.js', 'fototurni.js', 'scontrinocalc.js', 'scontrino.js', 'prodotti.js', 'gcal.js', 'stimecalc.js', 'stime.js', 'entratecalc.js', 'entratabancacalc.js', 'casacalc.js', 'soldicalc.js', 'soldi.js', 'risparmi.js', 'pensione.js', 'entrate.js', 'extra.js', 'assegnocalc.js', 'assegno.js', 'mantcalc.js', 'mant.js', 'casa.js', 'banca.js', 'veloce.js', 'dividi.js', 'spesebanca.js', 'androide.js', 'copiacalc.js', 'copia.js', 'ponte.js', 'pivacalc.js', 'pivaordcalc.js', 'piva.js', 'spesepiva.js', 'fattcalc.js', 'fattdati.js', 'fatture.js', 'clienti.js', 'fattnuova.js', 'fattpdf.js', 'p7m.js', 'fattxml.js', 'fattallega.js', 'fattnota.js', 'commcalc.js', 'comm.js', 'scadcalc.js', 'scadenze.js', 'primoavvio.js', 'eliminamese.js', 'giorno.js', 'aspetto.js', 'nuova.js', 'animazioni.js', 'xlsx.js', 'modelli.js', 'docs.js', 'fonts.css', 'bricolage.woff2', 'instrument.woff2', 'scena.css', 'scena.js', 'scenarie.js', 'argomenti.js', 'per730.js', 'gesti.js', 'manifest.json', 'privacy.html', 'termini.html',
  'licenze/', 'licenze/index.html', 'licenze/OFL-Bricolage.txt', 'licenze/OFL-Instrument.txt', 'licenze/OFL-Carlito.txt', 'licenze/LICENSE-Liberation.txt', 'licenze/GUST-FONT-LICENSE.txt', 'licenze/LPPL-1.3c.txt',
  'licenze/LICENSE-jszip.txt', 'licenze/MIT-pako.txt', 'licenze/MIT-jspdf.txt', 'licenze/MIT-html2canvas.txt', 'licenze/MIT-pdf-lib.txt', 'licenze/Apache-2.0.txt',
  'soldirini-tonda-192.png', 'soldirini-tonda-512.png', 'soldirini-quadrata-192.png', 'soldirini-quadrata-512.png',
  'lib/jszip.min.js', 'lib/jspdf.umd.min.js', 'lib/html2canvas.min.js', 'lib/pdf.min.js', 'lib/pdf.worker.min.js', 'lib/pdf-lib.min.js', 'tpl/ricevuta.xlsx', 'tpl/nota.xlsx', 'tpl/ore.xlsx', 'tpl/elenco.xlsx'];

self.addEventListener('install', e => {
  // 58: i file della versione nuova si prendono dal sito, mai dalla memoria del browser (cache: 'reload')
  e.waitUntil(caches.open(VERSIONE).then(c => c.addAll(FILE.map(f => new Request(new URL(f, location.href).href, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => (k.startsWith('soldirini-') && k !== VERSIONE) || k === 'font-soldirini').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// 24c.43 (D-188 n. 14, 03 t36 S1-S3): «Condividi verso Soldirini» (share_target nel manifesto). Il browser manda un POST a
// ./condividi: qui si prende solo una foto (jpeg, png, webp, heic) o un testo, fino a 10 MB, si mette in una cache a parte e si porta l'app a
// ./?condividi=1, che legge e cancella subito (veloce.js). Nient'altro accetta un POST; niente va in rete.
// 03 t86 (1b, 1c): solo i tipi di foto di uno scontrino (niente SVG); se qualcosa va storto la pagina mostra il messaggio.
const CONDIVIDI = 'condividi-soldirini', MAX_CONDIVISO = 10 * 1024 * 1024;
const TIPI_FOTO = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
async function riceviCondivisione(req) {
  try {
    await caches.delete(CONDIVIDI); const c = await caches.open(CONDIVIDI);
    const fd = await req.formData(); const f = fd.getAll('foto').find(x => x && typeof x === 'object' && x.size > 0);
    const testo = ['title', 'text', 'url'].map(k => fd.get(k)).filter(v => typeof v === 'string' && v.trim()).join('\n').slice(0, 2000);
    if (f) {
      const tipo = String(f.type || '').toLowerCase();
      if (f.size > MAX_CONDIVISO || !(TIPI_FOTO.includes(tipo) || tipo === 'text/plain')) await c.put('rifiutato', new Response('1'));
      else if (tipo === 'text/plain') await c.put('testo', new Response((await f.text()).slice(0, 2000)));
      else await c.put('file', new Response(f, { headers: { 'Content-Type': tipo } }));
    } else if (testo) await c.put('testo', new Response(testo));
  } catch (e) { try { await (await caches.open(CONDIVIDI)).put('rifiutato', new Response('1')); } catch (e2) { } }
  return Response.redirect(new URL('./?condividi=1', self.registration.scope).href, 303);
}
const senzaParametri = x => { const u = new URL(x); u.search = ''; u.hash = ''; return u.href; };
// 58 (ottimizzazione approvata da Ste il 19/12): prima la copia sul telefono, così Soldirini si apre subito anche con la rete lenta.
// Le novità arrivano con un file solo: a ogni apertura il browser chiede al sito questo sw.js; se VERSIONE è cambiata, il
// service worker nuovo scarica tutti i file della versione nuova (install) e prende il posto del vecchio. La pagina aperta resta
// com'è (niente ricariche da sole): la versione nuova si vede all'apertura dopo. Un file che non è nella copia si chiede al sito
// e se ne tiene una copia. Prima (fino alla 57) ogni apertura richiedeva al sito tutti gli 80 file.
const dallaRete = req => fetch(new Request(req.mode === 'navigate' ? senzaParametri(req.url) : req.url, { cache: 'no-cache', credentials: 'same-origin' })).then(res => {
  // 24c.42 · D-188 n. 16 (03 t36 L8): la copia si salva sotto l'indirizzo senza parametri (?tab=, ?nuovo=…), mai quello completo
  if (res.ok) { const copy = res.clone(), u = new URL(req.url); u.search = ''; u.hash = ''; caches.open(VERSIONE).then(c => c.put(u.href, copy)); }
  return res;
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method === 'POST' && req.url.split(/[?#]/)[0] === new URL('./condividi', self.registration.scope).href) { e.respondWith(riceviCondivisione(req)); return; }
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // 31 (R1 di 03): le pagine si cercano senza «?…» (spesa, dove, data, tab…): la pagina li legge lo stesso dal suo indirizzo
  const chiave = req.mode === 'navigate' ? senzaParametri(req.url) : req.url;
  e.respondWith(caches.open(VERSIONE).then(c => c.match(chiave, { ignoreSearch: true })).catch(() => null)
    .then(r => r || dallaRete(req).catch(() => caches.match(req, { ignoreSearch: true }).then(x => x || caches.match('index.html')))));
});

// Voce 5: i testi degli avvisi delle scadenze si compongono qui, da una tabella fissa (scadcalc.js; 03 SC-1)
try { importScripts('scadcalc.js'); } catch (e) { /* senza il file, niente avvisi delle scadenze */ }
// Promemoria anche ad app chiusa (Chrome con app installata): controllo le attività previste di oggi
async function controllaPromemoria() {
  const c = await caches.open('promemoria-soldirini');
  const r = await c.match('promemoria.json'); if (!r) return;
  const p = await r.json(); if (!p.on && !(p.scad || []).length) return;
  const n = new Date(); const oggi = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
  const [hh, mm] = (p.ora || '21:00').split(':').map(Number); if (n.getHours() * 60 + n.getMinutes() < hh * 60 + mm) return;
  if (self.ScadCalc) await self.ScadCalc.pulisci(c, oggi).catch(() => { });
  if (self.ScadCalc) for (const s of self.ScadCalc.diOggi(p.scad, oggi)) {
    const k = `notificato-scad-${s.data}-${oggi}`; if (await c.match(k)) continue; await c.put(k, new Response('1'));
    await self.registration.showNotification('Soldirini', { body: self.ScadCalc.avviso(s, oggi), icon: 'soldirini-tonda-192.png', tag: `scadenza-${s.data}`, data: { apri: './?tab=tas' } });
  }
  if (!p.on) return;
  const L = (p.eventi || []).filter(e => e.data === oggi); if (!L.length) return;
  if (await c.match('notificato-' + oggi)) return;
  await c.put('notificato-' + oggi, new Response('1'));
  await self.registration.showNotification('Soldirini', { body: L.map(e => e.testo).join('\n') + '\nL’hai fatta? Tocca per confermare.', icon: 'soldirini-tonda-192.png', tag: 'conferma-' + oggi });
}
self.addEventListener('periodicsync', e => { if (e.tag === 'soldirini-promemoria') e.waitUntil(controllaPromemoria()); });
self.addEventListener('notificationclick', e => {
  e.notification.close(); const dove = (e.notification.data && e.notification.data.apri) || './?conferma=1';
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow(dove)));
});
