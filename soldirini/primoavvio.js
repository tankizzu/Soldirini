'use strict';
// ================= v25 · Primo avvio (D-035, D-054, D-056, D-057, D-247, D-248) =================
// Disegno e testi: consegne/02-v25-primo-avvio-t88.md (+ mockup). Requisiti: consegne/03-v25-primo-avvio-t88.md (V1-V22).
// Passi: benvenuto (#welcome) → «Come guadagni?» → «Dove vuoi salvare i dati?» → cartella su Drive oppure avviso della copia
// → inserimento rapido → calendario. «Ho già Soldirini» dal benvenuto: accesso con Google o ripresa da una copia (V22).
// Dati tecnici, solo su questo telefono (DB.meta, mai nei dati sincronizzati: FORMATO_DATI resta 1):
//   DB.meta.accettazione = {termini, privacy, il}   (V2; il:'precedente' per chi usava già l'app, V18)
//   DB.meta.salva        = 'telefono' | 'drive'     (V14: un altro valore vale «nessuna scelta»)
//   DB.meta.primo        = {passo}                  (passo dove si era, per riprendere dopo una chiusura; V15)
//   DB.meta.primoFatto   = true                     (il primo avvio non torna più)
//   DB.meta.guadagni     = {dip,pen,col,piva}       (risposta a «Come guadagni?», salvata solo dopo la scelta di dove salvare)
//   DB.meta.consiglio    = 'turni' | 'fisso'        (riga una volta sola in cima al calendario, §6 di 02)
(function (g) {
  // Versioni di Termini e informativa accettate col primo avvio: cambiale solo con un cambiamento importante (V5);
  // una prova controlla che siano quelle scritte in cima a termini.html e privacy.html.
  const TERMINI = '24c.21', PRIVACY = '59'; // v59: soldi in entrata dalle notifiche della banca (EB-8 di 03); v50: spese sanitarie e familiari a carico per il 730 (frase di 03, consegne/03-730-voci-privacy.md); v40: i link con ? non si aprono più (proposta di 03, scelta di Ste del 14/12); v38: «Spese dalla banca» nell'app per Android (B1 di 03 + frasi del 14/12; cronologia del browser per i link con #); v37: «Dividi per prodotti» (testo di 03, consegne/03-scontrino-prodotti.md §3); v31: v31: spesa dal link dopo # (03, R1); v30: fatture su carta, note di credito, Sistema TS (03 t98 §F); v29: «Per il commercialista» (03 t97 §E); v28: fatture allegate (03 t95 F); v27: informativa con le fatture (03 t93 G); v26: partita IVA (03 t92 A)
  const PASSI = ['benv', 'guadagni', 'salva', 'cartella', 'copia', 'rapido'];
  const S = { guadagni: null, reso: null, err: '', occupato: false, lavori: 1, accesso: false }; // accesso: un accesso a Google partito da qui, finché non si chiude il primo avvio
  const M = () => DB.meta;
  const salva = () => ['telefono', 'drive'].includes(M().salva) ? M().salva : null; // V14
  const passo = () => { const p = M().primo && M().primo.passo; return PASSI.includes(p) ? p : 'benv'; };
  const vai = p => { M().primo = { passo: p }; S.err = ''; persist(); render(); };
  // SOLO PER LE PROVE (revisione 03, t89): le prove di sempre partono come prima della v25 (senza primo avvio); quelle della v25 lo tolgono.
  // Va letta soltanto da questa variabile della pagina: non leggerla mai dall'indirizzo, da localStorage, da Drive o da un file.
  const saltaProve = () => g.__provePrimoAvvio === 'fatto';

  // ---------- chi ha già dati (V18, V19) ----------
  if (!M().accettazione && (M().account || datiPieni(D()))) {
    M().accettazione = { termini: TERMINI, privacy: PRIVACY, il: 'precedente' };
    M().primoFatto = true;
    if (!salva()) M().salva = M().account ? 'drive' : 'telefono';
    persist();
  }

  function attivo() {
    if (saltaProve() || M().primoFatto || datiPieni(D())) return false;
    if (g.Ponte && Ponte.attivo === true) return false; // con il ponte acceso comanda l'avviso del trasloco
    // durante e dopo un accesso partito dal primo avvio resta il primo avvio, anche dietro le finestre (01d)
    return !M().account || S.accesso || ['guadagni', 'cartella', 'rapido'].includes(passo());
  }

  // ---------- disegno ----------
  const INDIETRO = '<button type="button" class="back indietro" data-pa="indietro" aria-label="Indietro"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg><span>Indietro</span></button>';
  // 62 (tela R8): i puntini dei passi (benvenuto + 4, quello di adesso è una lineetta); «Passo n di 4» resta per il lettore di schermo
  const punti = n => `<div class="padots" aria-hidden="true">${[0, 1, 2, 3, 4].map(i => `<i${i === n ? ' class="on"' : ''}></i>`).join('')}</div>`;
  const testa = (n, tit, indietro = true) => `${indietro ? INDIETRO : ''}${punti(n)}<p class="muted sm papasso">Passo ${n} di 4</p><h2 tabindex="-1">${tit}</h2>`;
  const errRiga = () => `<p class="err sm paerr" id="paErr" role="alert"${S.err ? '' : ' hidden'}>${esc(S.err)}</p>`;
  const iphone = () => { const u = navigator.userAgent || ''; const ios = /iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1);
    const casa = navigator.standalone === true || (g.matchMedia && matchMedia('(display-mode: standalone)').matches); return ios && !casa; };

  function htmlGuadagni() {
    const G = S.guadagni || {};
    const opt = (k, t, s) => `<label class="paopt"><input type="checkbox" data-gu="${k}"${G[k] ? ' checked' : ''}><span><b>${t}</b><small>${s}</small></span></label>`;
    return testa(1, 'Come guadagni?') + '<p class="muted sm">Scegli tutto quello che vale per te. Serve a mostrarti solo le parti che ti servono.</p>'
      + '<div class="pagruppo" role="group" aria-label="Come guadagni?">'
      + opt('dip', 'Lavoro dipendente', 'Stipendio con busta paga, a turni o a orario fisso.')
      + opt('pen', 'Pensione', 'La pensione che ricevi ogni mese.')
      + opt('col', 'Collaborazioni e compensi', 'Allenamenti, lezioni, serate, collaborazioni, prestazioni occasionali.')
      + opt('piva', 'Partita IVA', 'Compensi e stima delle tasse del forfettario.') // v26 (02 t91 §1.4); con P2 torna «Fatture e regime forfettario.»
      + '</div><p class="muted sm">Puoi aggiungere tutto anche dopo, da Impostazioni.</p>'
      + '<div class="pabtn"><button type="button" class="btn" data-pa="aSalva">Scegli dove salvare i dati</button><button type="button" class="btn ghost" data-pa="salta">Salta questa domanda</button></div>';
  }
  function htmlSalva() {
    const s = S.sceltaSalva || null;
    const ios = iphone() ? '<p class="sm pawarn">⚠ Su iPhone aggiungi prima Soldirini alla schermata Home: senza, Safari può cancellare i dati dopo qualche giorno che non la apri.</p><details class="paios"><summary>Come si fa</summary><p class="sm">In Safari tocca <b>Condividi</b>, poi <b>Aggiungi alla schermata Home</b>. Da quel momento apri Soldirini dall’icona.</p></details>' : '';
    const opt = (v, t, come, rischio, piu) => `<label class="paopt paradio"><input type="radio" name="paSalva" value="${v}"${s === v ? ' checked' : ''}><span><b>${t}</b><small>${come}</small><small>${piu}</small><small class="parischio">${rischio}</small>${v === 'telefono' ? ios : ''}</span></label>`;
    const btn = s === 'telefono' ? '<button type="button" class="btn" data-pa="telefono">Usa solo il telefono</button>'
      : s === 'drive' ? '<button type="button" class="btn google" data-pa="drive">Accedi con Google</button>'
        : '<button type="button" class="btn" aria-disabled="true" data-pa="nessuna">Scegli dove salvare</button>';
    return testa(2, 'Dove vuoi salvare i dati?') + '<div class="pagruppo" role="radiogroup" aria-label="Dove vuoi salvare i dati?">'
      + opt('telefono', '📱 Solo su questo telefono', 'Non serve un account. I dati non escono dal telefono.',
        'Se cancelli i dati del browser, disinstalli l’app, perdi o cambi telefono, i dati spariscono. Per questo serve una copia di sicurezza ogni tanto.',
        'Nessun altro li vede. Ogni mese Soldirini ti ricorda di salvare una copia.')
      + opt('drive', '☁️ Su questo telefono e su Google Drive', 'I dati restano anche sul telefono e si copiano in una cartella del tuo Google Drive.',
        'Serve un account Google. I dati sono protetti dal tuo account; Google li conserva secondo le sue regole, e chi ha accesso alla cartella li vede.',
        'Se cambi o perdi il telefono, ritrovi tutto accedendo con lo stesso account.')
      + '</div><p class="muted sm">Puoi cambiare idea dopo, da Impostazioni.</p>' + errRiga() + `<div class="pabtn">${btn}</div>`;
  }
  function htmlCartella() {
    return testa(3, 'Dove metto la cartella Soldirini?') + '<p>Creo una cartella <b>Soldirini</b> sul tuo Drive. Dentro ci saranno le cartelle dei progetti e i Fogli Google. Soldirini vede solo i file che crea lei.</p>'
      + errRiga() + '<div class="pabtn"><button type="button" class="btn" data-pa="mio">Crea la cartella in “Il mio Drive”</button><button type="button" class="btn ghost" data-pa="scegli">Scegli un’altra cartella</button></div>';
  }
  function htmlCopia() {
    return testa(3, 'Una cosa importante: la copia di sicurezza') + '<p>La copia di sicurezza è un file con tutti i tuoi dati, protetto da una password che scegli tu. Con quel file riprendi tutto su un altro telefono.</p>'
      + '<p>Tienilo in un posto sicuro fuori dal telefono, per esempio una chiavetta o una mail a te stesso.</p>'
      + '<p class="muted sm">Chi ha il file e la password vede tutti i tuoi dati: non mandarlo ad altri.</p>'
      + '<div class="pabtn"><button type="button" class="btn" data-pa="aRapido">Ho capito, aggiungi i tuoi dati</button></div>';
  }
  const seg = (nome, voci, scelto) => `<div class="paseg" role="radiogroup">${voci.map(([v, t]) => `<label><input type="radio" name="${nome}" value="${v}"${v === scelto ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>`;
  const campo = (id, et, attr = '') => `<label for="${id}">${et}</label><input id="${id}" ${attr} aria-describedby="${id}E"><p class="err sm" id="${id}E" hidden></p>`;
  function htmlLavoro(i) {
    return `<div class="card paris" data-lav="${i}"><h3><span aria-hidden="true">💼</span> ${i ? 'Un altro lavoro' : 'Il tuo lavoro'}</h3>`
      + campo('paLN' + i, 'Nome', 'autocomplete="off" placeholder="Per esempio «Supermercato»"')
      + `<p class="palab" id="paLM${i}L">Come lavori?</p>` + seg('paLM' + i, [['turni', 'A turni'], ['fisso', 'A orario fisso']], 'turni').replace('role="radiogroup"', `role="radiogroup" aria-labelledby="paLM${i}L"`)
      + `<p class="palab" id="paLP${i}L">Come ti pagano?</p>` + seg('paLP' + i, [['mensile', 'Al mese'], ['oraria', 'All’ora']], 'mensile').replace('role="radiogroup"', `role="radiogroup" aria-labelledby="paLP${i}L"`)
      + campo('paLI' + i, 'Quanto, prima delle tasse (€)', 'inputmode="decimal" autocomplete="off"')
      + '<p class="muted sm">È un lavoro dipendente. Se sei apprendista, stagista, colf o collaboratore, lo cambi dopo nel lavoro.</p></div>';
  }
  function htmlRapido() {
    const G = S.guadagni && Object.values(S.guadagni).some(Boolean) ? S.guadagni : (M().guadagni && Object.values(M().guadagni).some(Boolean) ? M().guadagni : { dip: true, pen: true, col: true });
    let h = testa(4, 'Aggiungi i tuoi dati', salva() === 'telefono');
    if (G.dip) { for (let i = 0; i < S.lavori; i++) h += htmlLavoro(i); h += '<p><button type="button" class="lnk" data-pa="altroLav">Aggiungi un altro lavoro</button></p>'; }
    if (G.pen) h += '<div class="card paris" data-pen="1"><h3><span aria-hidden="true">🏛️</span> La tua pensione</h3>' + campo('paPL', 'Pensione lorda al mese (€)', 'inputmode="decimal" autocomplete="off"') + '<p class="muted sm">Quella prima delle tasse: la trovi sul cedolino. Il resto lo completi dopo nella pagina Pensione.</p></div>';
    if (G.col || G.piva) h += '<div class="card paris" data-col="1"><h3><span aria-hidden="true">🤝</span> Collaborazioni e compensi</h3>' + campo('paCN', 'Nome del progetto', 'autocomplete="off" placeholder="Per esempio «Palestra»"')
      + '<p class="palab" id="paCCL">Compenso (€)</p><div class="pacomp"><input id="paCC" inputmode="decimal" autocomplete="off" aria-labelledby="paCCL" aria-describedby="paCCE">'
      + seg('paCT', [['ora', 'all’ora'], ['volta', 'a volta']], 'ora').replace('role="radiogroup"', 'role="radiogroup" aria-label="Il compenso è"') + '</div><p class="err sm" id="paCCE" hidden></p></div>';
    return h + '<div class="pabtn"><button type="button" class="btn" data-pa="salvaDati">Salva e apri il calendario</button><button type="button" class="btn ghost" data-pa="dopo">Aggiungi dopo</button></div>';
  }

  function disegna() {
    const on = attivo(), w = $('welcome'), box = $('primo');
    document.body.classList.toggle('primo-on', on);
    document.body.classList.toggle('pa-presto', on && !salva() && !M().account);
    if (!on) { if (w) w.hidden = true; if (box) { box.hidden = true; box.innerHTML = ''; } S.reso = null; disegnaExtra(); return; }
    const p = passo();
    w.hidden = p !== 'benv'; box.hidden = p === 'benv';
    if (S.reso !== p) {
      const prima = S.reso; S.reso = p;
      box.innerHTML = p === 'guadagni' ? htmlGuadagni() : p === 'salva' ? htmlSalva() : p === 'cartella' ? htmlCartella() : p === 'copia' ? htmlCopia() : p === 'rapido' ? htmlRapido() : '';
      if (prima !== null) { const h = (p === 'benv' ? w : box).querySelector('h2'); if (h) { h.setAttribute('tabindex', '-1'); try { h.focus({ preventScroll: true }); } catch (e) { } } scrollTo(0, 0); }
    }
    const e = $('paErr'); if (e) { e.textContent = S.err; e.hidden = !S.err; }
    disegnaExtra();
  }

  // ---------- consiglio nel calendario (§6) e riga dell'informativa aggiornata (V5, §6c) ----------
  function disegnaExtra() {
    const c = $('paCons');
    if (c) { const k = M().consiglio, testo = k === 'turni' ? 'Tocca un giorno per segnare il tuo primo turno.' : k === 'fisso' ? 'Scrivi il tuo orario nel lavoro, in Impostazioni: poi i giorni si segnano da soli.' : '';
      c.hidden = !testo || tab !== 'cal' || attivo(); if (testo && c.dataset.k !== k) { c.dataset.k = k; c.innerHTML = `<span>${testo}</span><button type="button" class="lnk" data-pa="chiudiCons">Chiudi questo consiglio</button>`; } }
    const a = $('paAgg'), A = M().accettazione;
    if (a) { const t = !!A && A.termini !== TERMINI, pr = !!A && A.privacy !== PRIVACY;
      const k = t && pr ? 'entrambi' : t ? 'termini' : pr ? 'privacy' : '';
      a.hidden = !k || tab !== 'rie';
      if (k && a.dataset.k !== k) { a.dataset.k = k; const cosa = k === 'entrambi' ? 'i Termini e l’informativa' : k === 'termini' ? 'i Termini' : 'l’informativa';
        a.innerHTML = `<span>Soldirini ha aggiornato ${cosa}: <a href="${k === 'termini' ? 'termini.html' : 'privacy.html'}" data-pa="letto">leggi cosa cambia</a>.</span><button type="button" class="lnk" data-pa="letto">Chiudi</button>`; } }
  }

  // ---------- azioni ----------
  function accetta() { M().accettazione = { termini: TERMINI, privacy: PRIVACY, il: today() }; persist(); }
  function leggiGuadagni() { const o = {}; document.querySelectorAll('#primo [data-gu]').forEach(x => { o[x.dataset.gu] = x.checked; }); return o; }
  // V15: la risposta resta in memoria fino alla scelta di dove salvare
  function tieniGuadagni() { if (S.guadagni) M().guadagni = Object.assign({}, S.guadagni); }
  function finisci(cons) {
    M().primoFatto = true; S.accesso = false; delete M().primo; if (cons) M().consiglio = cons; S.guadagni = null; S.lavori = 1;
    // v26 (02 t91 §1.4): con «Partita IVA» scelta la partita IVA si accende, con le domande ancora vuote («⚠ Da completare»)
    if ((M().guadagni || {}).piva && g.Piva && !Piva.attiva()) { Piva.accendiDaPrimo(); changed(); }
    persist(); tab = 'cal'; cur = today().slice(0, 7); render(); scrollTo(0, 0);
    if (g.Androide) setTimeout(Androide.chiedi, 600); // 38: nell'app per Android, dopo il primo avvio la domanda «Spese dalla banca»
  }
  // accesso fatto e poi «Indietro» (o «Annulla» dopo «Ho già Soldirini»): l'app torna senza account, niente è salvato
  function staccaDrive() {
    try { if (TOK && TOK.access && g.google && google.accounts && google.accounts.oauth2) google.accounts.oauth2.revoke(TOK.access, () => { }); } catch (e) { }
    TOK = null; S.accesso = false; try { localStorage.removeItem('soldirini-tok'); } catch (e) { }
    M().account = null; M().dataId = null; M().lastSync = 0; showSetup = false; needLogin = false; lastErr = ''; clearTimeout(syncTimer);
    if (M().salva === 'drive') delete M().salva; persist();
  }
  // accesso a Google; risponde 'trovati' (file dati su Drive), 'vuoto' (serve la cartella) o un errore (testo)
  async function accedi() {
    S.accesso = true;
    await prepGis(true);
    await login();
    if (!M().account) return 'L’accesso a Google non è finito, quindi non è cambiato niente. Riprova, oppure torna indietro e scegli «Solo su questo telefono».';
    if (M().dataId) return 'trovati';
    if (showSetup || cartellaMancante()) return 'vuoto';
    return lastErr || 'Google Drive non risponde. Riprova tra poco.';
  }
  function trovati() { M().salva = 'drive'; finisci(); toast('✓ Soldirini ha trovato i tuoi dati su Drive.'); }

  async function azione(a, b) {
    if (S.occupato) return;
    const p = passo();
    if (a === 'indietro') {
      if (p === 'guadagni') { S.guadagni = leggiGuadagni(); vai('benv'); }
      else if (p === 'salva') vai('guadagni');
      else if (p === 'cartella') { staccaDrive(); vai(S.daHo ? 'benv' : 'salva'); }
      else if (p === 'copia') vai('salva');
      else if (p === 'rapido') vai(salva() === 'telefono' ? 'copia' : 'cartella');
      return;
    }
    if (a === 'accetta') { accetta(); vai('guadagni'); return; }
    if (a === 'ho') { apriHo(); return; }
    if (a === 'aSalva' || a === 'salta') {
      S.guadagni = a === 'salta' ? null : leggiGuadagni();
      // dopo «Ho già Soldirini» → «Comincia con questo account» la scelta è già Google Drive (§1b di 02)
      if (M().account && salva() === 'drive') { tieniGuadagni(); vai('cartella'); } else vai('salva');
      return;
    }
    if (a === 'nessuna') { const r = $('primo').querySelector('[name=paSalva]'); if (r) r.focus(); return; }
    if (a === 'telefono') {
      M().salva = 'telefono'; tieniGuadagni();
      try { if (g.Archivio && Archivio.chiediProtezione) await Archivio.chiediProtezione(); } catch (e) { } // V9
      vai('copia'); return;
    }
    if (a === 'drive') {
      tieniGuadagni(); S.occupato = true; b.setAttribute('aria-busy', 'true');
      let r; try { r = await accedi(); } finally { S.occupato = false; b.removeAttribute('aria-busy'); }
      if (r === 'trovati') { trovati(); return; }
      if (r === 'vuoto') { M().salva = 'drive'; vai('cartella'); return; }
      S.err = r; disegna(); return;
    }
    if (a === 'mio' || a === 'scegli') {
      S.occupato = true; try { await setupRoot(a); } finally { S.occupato = false; }
      if (M().dataId) { M().salva = 'drive'; vai('rapido'); } else render(); return;
    }
    if (a === 'aRapido') { vai('rapido'); return; }
    if (a === 'altroLav') { const v = leggiRapido(); S.lavori++; S.reso = null; disegna(); scriviRapido(v); const n = $('paLN' + (S.lavori - 1)); if (n) n.focus(); return; }
    if (a === 'dopo') { finisci(); return; }
    if (a === 'salvaDati') { salvaRapido(); return; }
    if (a === 'chiudiCons') { delete M().consiglio; persist(); disegnaExtra(); return; }
    if (a === 'letto') { const A = M().accettazione; if (A) { A.termini = TERMINI; A.privacy = PRIVACY; persist(); } setTimeout(disegnaExtra, 0); return; }
  }

  // ---------- inserimento rapido (§5 di 02) ----------
  const val = id => ($(id) && $(id).value || '').trim();
  const radio = n => { const r = document.querySelector(`#primo [name="${n}"]:checked`); return r ? r.value : ''; };
  function leggiRapido() { const v = {}; document.querySelectorAll('#primo input').forEach(x => { v[x.id || x.name + '=' + x.value] = x.type === 'radio' ? x.checked : x.value; }); return v; }
  function scriviRapido(v) { document.querySelectorAll('#primo input').forEach(x => { const k = x.id || x.name + '=' + x.value; if (!(k in v)) return; if (x.type === 'radio') x.checked = v[k]; else x.value = v[k]; }); }
  function errore(id, msg) { const e = $(id + 'E'); if (e) { e.textContent = msg || ''; e.hidden = !msg; } const i = $(id); if (i) i.setAttribute('aria-invalid', msg ? 'true' : 'false'); return !!msg; }
  // importi in euro: «1.500» vale 1500 € (come gli importi della busta, stipendio.js), si salva scritto senza punto («1500», «9,5»)
  const numero = v => { let n = leggiNumero(v, true); if (n == null && capisciNumero(v, true).stato === 'ambiguo') n = leggiNumero(String(v).replace(/\./g, ''), true);
    return n != null && n > 0 && n <= 1e7 ? n : null; };
  const scritto = n => String(n).replace('.', ',');
  function salvaRapido() {
    const lav = [], errori = [];
    document.querySelectorAll('#primo [data-lav]').forEach(c => {
      const i = c.dataset.lav, nome = val('paLN' + i), imp = val('paLI' + i);
      errore('paLN' + i, ''); errore('paLI' + i, '');
      if (!nome && !imp) return; // scheda vuota: non crea niente
      if (!nome && errore('paLN' + i, 'Scrivi il nome del lavoro.')) errori.push('paLN' + i);
      if (numero(imp) == null && errore('paLI' + i, 'Scrivi quanto ti pagano, per esempio 1.500 o 9,50.')) errori.push('paLI' + i);
      lav.push({ nome, imp, modo: radio('paLM' + i) || 'turni', tipo: radio('paLP' + i) || 'mensile' });
    });
    let pen = null;
    if ($('paPL')) { errore('paPL', ''); const v = val('paPL'); if (v) { if (numero(v) == null && errore('paPL', 'Scrivi la pensione lorda al mese, per esempio 1.250.')) errori.push('paPL'); pen = v; } }
    let col = null;
    if ($('paCN')) { errore('paCN', ''); errore('paCC', ''); const nome = val('paCN'), c = val('paCC');
      if (nome || c) { if (!nome && errore('paCN', 'Scrivi il nome del progetto.')) errori.push('paCN');
        if (c && numero(c) == null && errore('paCC', 'Scrivi il compenso, per esempio 25 o 12,50.')) errori.push('paCC');
        col = { nome, c, tipo: radio('paCT') || 'ora' }; } }
    if (errori.length) { $(errori[0]).focus(); return; }
    const now = Date.now(); let cons = null;
    for (const l of lav) {
      const x = Stip15.nuovoLavoro(l.modo); x.nome = l.nome; x.paga.tipo = l.tipo; x.paga.importo = scritto(numero(l.imp)); x.updatedAt = now;
      (D().lavori || (D().lavori = {}))[x.id] = x; if (!cons) cons = l.modo;
    }
    if (pen) { const P = D().pensione || (D().pensione = {}); P.profilo = { lordoMese: scritto(numero(pen)), deleted: false, updatedAt: now }; }
    if (col) {
      const p = nuovoProgetto({ nome: col.nome }); p.ore.attivo = true;
      // v26 (02 t91 §1.4): con «Partita IVA» scelta (e senza «Collaborazioni») il progetto nasce con il tipo «Partita IVA» e ritenuta 0 %
      const Gs = M().guadagni || {}; if (Gs.piva && !Gs.col) { p.ore.categoria = 'piva'; p.ore.ritenuta = 0; }
      if (col.c && col.tipo === 'ora') p.ore.tariffa = numero(col.c);
      if (col.c && col.tipo === 'volta') p.def = Object.assign({}, p.def, { fisso: numero(col.c) }); // compenso fisso proposto a ogni attività (defaultsEv)
      p.updatedAt = now; D().progetti[p.id] = p;
      if (DB.meta.account) DB.meta.queue['folder|' + p.id] = now;
    }
    const creato = lav.length || pen || col;
    if (!creato) { finisci(); return; }
    changed(); finisci(cons);
    toast('✓ Salvato. Puoi completare tutto in Impostazioni, nel lavoro o nel progetto.');
    if (salva() === 'telefono' && !DB.meta.account) primaCopia(); // V11
  }
  async function primaCopia() {
    const r = await ask('<b class="dlgt">Salva la prima copia di sicurezza</b><span class="dlgp">Adesso che hai dei dati, salvane una copia fuori dal telefono. Con una password è più protetta.</span>',
      [{ t: 'Più tardi', v: false, cls: 'ghost' }, { t: 'Salva una copia', v: true }], true);
    if (r && g.Copia) Copia.salvaUnaCopia();
    else { const c = DB.meta.copia || (DB.meta.copia = {}); c.piuTardi = Date.now(); persist(); } // il promemoria del Riepilogo torna dopo 7 giorni (D-058)
  }

  // ---------- «Ho già Soldirini» (§1b di 02, V22) ----------
  const HO = () => $('paHoModal');
  function apriHo() { HO().hidden = false; document.body.classList.add('noscroll'); $('paHoErr').hidden = true; try { $('paHoG').focus(); } catch (e) { } }
  function chiudiHo() { HO().hidden = true; if ([...document.querySelectorAll('.modal')].every(m => m.hidden)) document.body.classList.remove('noscroll'); }
  async function hoGoogle(b) {
    if (S.occupato) return; accetta(); S.occupato = true; b.setAttribute('aria-busy', 'true');
    let r; try { r = await accedi(); } finally { S.occupato = false; b.removeAttribute('aria-busy'); }
    if (r === 'trovati') { chiudiHo(); trovati(); return; }
    if (r === 'vuoto') {
      chiudiHo();
      const si = await ask('<b class="dlgt">Su questo account non ci sono dati di Soldirini</b><span class="dlgp">Puoi cominciare da capo con questo account.</span>',
        [{ t: 'Annulla', v: false, cls: 'ghost' }, { t: 'Comincia con questo account', v: true }], true);
      if (si) { M().salva = 'drive'; S.daHo = true; vai('guadagni'); } else { staccaDrive(); disegna(); }
      return;
    }
    $('paHoErr').textContent = r.replace(', oppure torna indietro e scegli «Solo su questo telefono»', ''); $('paHoErr').hidden = false;
  }
  function hoCopia() { accetta(); chiudiHo(); if (g.Copia) Copia.riprendi({ primo: true }); }
  // copia.js la chiama quando la copia è stata ripresa durante il primo avvio
  function dopoCopia() { M().salva = 'telefono'; finisci(); }

  // ---------- collegamenti ----------
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-pa]'); if (!b) return;
    if (b.tagName === 'A') { azione(b.dataset.pa, b); return; } // «leggi cosa cambia»: la pagina si apre
    e.preventDefault(); azione(b.dataset.pa, b);
  });
  document.addEventListener('change', e => {
    if (e.target.name === 'paSalva') { S.sceltaSalva = e.target.value; S.err = '';
      if (S.sceltaSalva === 'drive') prepGis(true); // V16: lo script di Google si scarica solo dopo questa scelta
      const pb = $('primo').querySelector('.pabtn'); if (pb) { S.reso = null; const v = S.sceltaSalva; disegna(); const r = $('primo').querySelector(`[name=paSalva][value="${v}"]`); if (r) r.focus(); } }
  });
  $('paHoG').onclick = e => hoGoogle(e.currentTarget); $('paHoC').onclick = hoCopia; $('paHoX').onclick = chiudiHo;
  HO().addEventListener('click', e => { if (e.target === HO()) chiudiHo(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !HO().hidden) chiudiHo(); });

  g.Primo = { attivo, disegna, dopoCopia, salva, TERMINI, PRIVACY };
  render();
})(window);
