'use strict';
// ================= v25 · Primo avvio (D-035, D-054, D-056, D-057, D-247, D-248) =================
// Disegno e testi: consegne/02-v25-primo-avvio-t88.md (+ mockup). Requisiti: consegne/03-v25-primo-avvio-t88.md (V1-V22).
// 62 (tela R8, condizioni PA-1…PA-9 di 03, consegne/03-primo-avvio-tela.md): tre pagine, poi i passi dopo l'accettazione.
//   1 «Dove vuoi salvare i dati?» (#welcome) → 2 «Che lavoro fai?» → 3 «I tuoi dati restano tuoi» con «Accetto e inizio».
//   Le scelte delle pagine 1 e 2 restano solo in memoria (S): niente si salva e niente va in rete prima di «Accetto e inizio» (PA-1, PA-2).
//   Dopo l'accettazione: solo telefono → avviso della copia → inserimento rapido; Drive → accesso a Google → cartella → inserimento rapido.
//   «Ho già una copia dei dati» dalla pagina 1: si sceglie la via, poi «Accetto e continua», poi Google o la copia (PA-3, V22).
// Dati tecnici, solo su questo telefono (DB.meta, mai nei dati sincronizzati: FORMATO_DATI resta 1):
//   DB.meta.accettazione = {termini, privacy, il}   (V2; il:'precedente' per chi usava già l'app, V18)
//   DB.meta.salva        = 'telefono' | 'drive'     (V14: un altro valore vale «nessuna scelta»; 'drive' solo con l'accesso fatto)
//   DB.meta.primo        = {passo}                  (solo i passi dopo l'accettazione, per riprendere dopo una chiusura)
//   DB.meta.primoFatto   = true                     (il primo avvio non torna più)
//   DB.meta.guadagni     = {dip,pen,col,piva}       (risposta a «Che lavoro fai?», salvata solo con «Accetto e inizio»)
//   DB.meta.consiglio    = 'turni' | 'fisso'        (riga una volta sola in cima al calendario, §6 di 02)
(function (g) {
  // Versioni di Termini e informativa accettate col primo avvio: cambiale solo con un cambiamento importante (V5);
  // una prova controlla che siano quelle scritte in cima a termini.html e privacy.html.
  const TERMINI = '84', PRIVACY = '84'; // v84: Certificazioni Uniche nell'informativa e Tesseract servito dal sito, niente più jsDelivr (03, controllo esterno); v83: niente email dell'autore (Ste 29/12, frasi di 03); termini v83: codice e grafica (03, punto A4 del piano contro le copie); v77: spese dell'attività della partita IVA ordinaria (03 PO-10); v75: affitto di casa e IMU (voce 6, frase da 03); v74: assegno di mantenimento (frase di 03, voce 9, MA-8); v73: bonus casa a rate (frase di 03, voce 3, BC-5); v71: colf e badante (frase di 03, voce 8, CB-8); v69: altre spese da detrarre (frase di 03, voci 1 e 2); v67.2: Assegno Unico, scadenze e interessi (frasi di 03, voci 4, 5 e 10); v59: soldi in entrata dalle notifiche della banca (EB-8 di 03); v50: spese sanitarie e familiari a carico per il 730 (frase di 03, consegne/03-730-voci-privacy.md); v40: i link con ? non si aprono più (proposta di 03, scelta di Ste del 14/12); v38: «Spese dalla banca» nell'app per Android (B1 di 03 + frasi del 14/12; cronologia del browser per i link con #); v37: «Dividi per prodotti» (testo di 03, consegne/03-scontrino-prodotti.md §3); v31: v31: spesa dal link dopo # (03, R1); v30: fatture su carta, note di credito, Sistema TS (03 t98 §F); v29: «Per il commercialista» (03 t97 §E); v28: fatture allegate (03 t95 F); v27: informativa con le fatture (03 t93 G); v26: partita IVA (03 t92 A)
  // pagine prima dell'accettazione (solo in memoria) e passi dopo (salvati in DB.meta.primo per riprendere)
  const PRIMA = ['benv', 'guadagni', 'dati'], DOPO = ['accesso', 'cartella', 'copia', 'rapido'];
  const S = { pag: 'benv', sceltaSalva: null, guadagni: null, reso: null, err: '', occupato: false, lavori: 1, accesso: false, daHo: false, hoVia: null }; // accesso: un accesso a Google partito da qui, finché non si chiude il primo avvio
  const M = () => DB.meta;
  const salva = () => ['telefono', 'drive'].includes(M().salva) ? M().salva : null; // V14
  // «Che lavoro fai?» si salva come passo solo dopo l'accettazione (dopo «Ho già Soldirini» → «Comincia con questo account»)
  const salvato = p => DOPO.includes(p) || (p === 'guadagni' && !!M().accettazione);
  const passo = () => { const p = M().primo && M().primo.passo; return salvato(p) ? p : (PRIMA.includes(S.pag) ? S.pag : 'benv'); };
  const vai = p => {
    S.err = '';
    if (salvato(p)) { M().primo = { passo: p }; persist(); }
    else { S.pag = p; if (M().primo) { delete M().primo; persist(); } } // PA-1: prima dell'accettazione non si salva niente
    render();
  };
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
    return !M().account || S.accesso || ['guadagni', 'accesso', 'cartella', 'rapido'].includes(passo());
  }

  // ---------- disegno ----------
  const INDIETRO = '<button type="button" class="back indietro" data-pa="indietro" aria-label="Indietro"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg><span>Indietro</span></button>';
  // 62 (tela R8): tre puntini, quello della pagina di adesso è una lineetta; «Pagina n di 3» resta per il lettore di schermo
  const punti = n => `<div class="padots" aria-hidden="true">${[0, 1, 2].map(i => `<i${i === n ? ' class="on"' : ''}></i>`).join('')}</div><p class="papasso">Pagina ${n + 1} di 3</p>`;
  // pagine 2 e 3: la fascia d'inverno con l'icona, il titolo grande, la frase e i puntini, come il benvenuto
  const fascia = (n, tit, frase) => `<div class="pafascia"><img class="paicona" src="soldirini-tonda-192.png" alt="" width="89" height="89"><h2 tabindex="-1">${tit}</h2><p>${frase}</p>${punti(n)}</div>`;
  // passi dopo l'accettazione: titolo e, se serve, Indietro
  const testa = (tit, indietro = true) => `${indietro ? INDIETRO : ''}<h2 tabindex="-1">${tit}</h2>`;
  const errRiga = () => `<p class="err sm paerr" id="paErr" role="alert"${S.err ? '' : ' hidden'}>${esc(S.err)}</p>`;
  const iphone = () => { const u = navigator.userAgent || ''; const ios = /iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1);
    const casa = navigator.standalone === true || (g.matchMedia && matchMedia('(display-mode: standalone)').matches); return ios && !casa; };

  const ICO = {
    tel: '<rect x="7" y="2.5" width="10" height="19" rx="2.2" fill="rgba(255,255,255,.6)"/><path d="M11 18.5h2"/>',
    luc: '<rect x="5" y="10.5" width="14" height="10" rx="2.2" fill="rgba(255,255,255,.6)"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5M12 14.5v2.5"/>',
    doc: '<path d="M7 2.5h7l4 4v15H7z" fill="rgba(255,255,255,.6)"/><path d="M14 2.5v4h4M10 12h5M10 15.5h5M10 19h3"/>',
  };
  const ico = k => `<span class="patondo" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${ICO[k]}</svg></span>`;
  const FRECCIA = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';

  // pagina 1 (in #welcome): dove tenere i dati, con i rischi accanto a tutte e due le scelte (V8, PA-6); nessuna già scelta (D-056)
  function htmlScelta() {
    const s = S.sceltaSalva;
    const ios = iphone() ? '<p class="sm pawarn">⚠ Su iPhone aggiungi prima Soldirini alla schermata Home: senza, Safari può cancellare i dati dopo qualche giorno che non la apri.</p><details class="paios"><summary>Come si fa</summary><p class="sm">In Safari tocca <b>Condividi</b>, poi <b>Aggiungi alla schermata Home</b>. Da quel momento apri Soldirini dall’icona.</p></details>' : '';
    const opt = (v, t, come, rischio) => `<label class="paopt paradio"><input type="radio" name="paSalva" value="${v}"${s === v ? ' checked' : ''}><span><b>${t}</b><small>${come}</small><small class="parischio">${rischio}</small>${v === 'telefono' ? ios : ''}</span></label>`;
    return '<div class="pagruppo" role="radiogroup" aria-labelledby="paSalvaT">'
      + opt('telefono', 'Solo su questo telefono', 'Niente esce dal telefono. Non serve un account.',
        'Se cancelli i dati del browser, disinstalli l’app, perdi o cambi telefono, i dati spariscono. Per questo serve una copia di sicurezza ogni tanto.')
      + opt('drive', 'Telefono e il tuo Drive', 'Una copia in una cartella del tuo Google Drive, solo tua. Se cambi telefono ritrovi tutto.',
        'Serve un account Google. I dati sono protetti dal tuo account; Google li conserva secondo le sue regole, e chi ha accesso alla cartella li vede.')
      + '</div>' + errRiga()
      + `<div class="pabtn"><button type="button" class="btn" data-pa="continua"${s ? '' : ' aria-disabled="true"'}>Continua</button><button type="button" class="btn ghost" data-pa="ho">Ho già una copia dei dati</button></div>`;
  }
  // pagina 2: che lavoro fai (testi della tela; «Continua» come sulla tela approvata da Ste, eccezione a U3 decisa da 02)
  function htmlGuadagni() {
    const G = S.guadagni || {};
    const opt = (k, t, s) => `<label class="paopt"><input type="checkbox" data-gu="${k}"${G[k] ? ' checked' : ''}><span><b>${t}</b><small>${s}</small></span></label>`;
    return fascia(1, 'Che lavoro fai?', 'Scegline anche più di uno. Puoi cambiarlo quando vuoi nelle Impostazioni.')
      + '<div class="paacc"><div class="pagruppo" role="group" aria-label="Che lavoro fai?">'
      + opt('dip', 'Lavoro dipendente', 'Busta paga e turni')
      + opt('pen', 'Pensione', 'Cedolino INPS')
      + opt('piva', 'Partita IVA', 'Fatture e tasse')
      + opt('col', 'Lavoro occasionale', 'Ricevute, senza Partita IVA')
      + '</div><div class="pabtn"><button type="button" class="btn" data-pa="aDati">Continua</button><button type="button" class="btn ghost" data-pa="salta">Lo scelgo dopo</button><button type="button" class="btn ghost" data-pa="indietro">Indietro</button></div></div>';
  }
  // pagina 3: dove stanno i dati, detto secondo la scelta della pagina 1 (PA-5), e l'accettazione (V1, V3, V7)
  function htmlDati() {
    const drive = S.sceltaSalva === 'drive';
    const riga = (k, t, s) => `<div class="pariga">${ico(k)}<span><b>${t}</b><small>${s}</small></span></div>`;
    const link = (h, t, l) => `<a href="${h}" target="_blank" rel="noopener" class="lnkfr" aria-label="${l}">${t}</a>`;
    return fascia(2, 'I tuoi dati restano tuoi', 'Tre cose da sapere prima di iniziare.')
      + '<div class="paacc"><div class="parighe">'
      + (drive ? riga('tel', 'Stanno sul telefono e nel tuo Drive', 'In una cartella Soldirini del tuo Google Drive, con il tuo account')
        : riga('tel', 'Stanno sul telefono', 'Solo qui: non escono dal telefono'))
      + (drive ? riga('luc', 'Soldirini non li vede', 'Non ha un suo server. Su Drive li conserva Google, secondo le sue regole')
        : riga('luc', 'Nessuno li vede', 'Soldirini non ha un suo server'))
      + riga('doc', 'Buste e banca si leggono qui', 'Il telefono le legge, non le manda fuori')
      + `<a class="pariga palink" href="privacy.html" target="_blank" rel="noopener"><span><b>Leggi l’informativa completa</b></span>${FRECCIA}</a></div>`
      + `<p class="sm paaccetto">Toccando «Accetto e inizio» accetti i ${link('termini.html', 'Termini', 'Apri i Termini di Soldirini')} e dichiari di aver letto l’${link('privacy.html', 'informativa', 'Apri l’informativa sulla privacy')}. Hai almeno 14 anni, oppure un genitore è d’accordo.</p>`
      + '<div class="pabtn"><button type="button" class="btn" data-pa="accetta">Accetto e inizio</button><button type="button" class="btn ghost" data-pa="indietro">Indietro</button></div></div>';
  }
  // dopo «Accetto e inizio» con Drive: l'accesso a Google parte da qui (PA-2: mai prima)
  function htmlAccesso() {
    return testa('Collega il tuo Google Drive', false) + '<p>Si apre la finestra di Google: scegli il tuo account. Soldirini crea una cartella sul tuo Drive e vede solo i file che crea lei.</p>'
      + errRiga() + '<div class="pabtn"><button type="button" class="btn google" data-pa="drive">Accedi con Google</button><button type="button" class="btn ghost" data-pa="telefono">Usa solo il telefono</button></div>';
  }
  function htmlCartella() {
    return testa('Dove metto la cartella Soldirini?') + '<p>Creo una cartella <b>Soldirini</b> sul tuo Drive. Dentro ci saranno le cartelle dei progetti e i Fogli Google. Soldirini vede solo i file che crea lei.</p>'
      + errRiga() + '<div class="pabtn"><button type="button" class="btn" data-pa="mio">Crea la cartella in “Il mio Drive”</button><button type="button" class="btn ghost" data-pa="scegli">Scegli un’altra cartella</button></div>';
  }
  function htmlCopia() {
    return testa('Una cosa importante: la copia di sicurezza', false) + '<p>La copia di sicurezza è un file con tutti i tuoi dati, protetto da una password che scegli tu. Con quel file riprendi tutto su un altro telefono.</p>'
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
    let h = testa('Aggiungi i tuoi dati', salva() === 'telefono');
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
    box.classList.toggle('pabanda', p === 'guadagni' || p === 'dati');
    if (S.reso !== p) {
      const prima = S.reso; S.reso = p;
      if (p === 'benv') { const c = $('paScelta'); if (c) c.innerHTML = htmlScelta(); box.innerHTML = ''; }
      else { const c = $('paScelta'); if (c) c.innerHTML = ''; box.innerHTML = p === 'guadagni' ? htmlGuadagni() : p === 'dati' ? htmlDati() : p === 'accesso' ? htmlAccesso() : p === 'cartella' ? htmlCartella() : p === 'copia' ? htmlCopia() : p === 'rapido' ? htmlRapido() : ''; }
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
  // PA-1: la risposta resta in memoria fino all'accettazione
  function tieniGuadagni() { if (S.guadagni) M().guadagni = Object.assign({}, S.guadagni); }
  function finisci(cons) {
    M().primoFatto = true; S.accesso = false; delete M().primo; if (cons) M().consiglio = cons; S.guadagni = null; S.sceltaSalva = null; S.pag = 'benv'; S.daHo = false; S.lavori = 1;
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
    if (!M().account) return 'L’accesso a Google non è finito, quindi non è cambiato niente. Riprova, oppure tocca «Usa solo il telefono».';
    if (M().dataId) return 'trovati';
    if (showSetup || cartellaMancante()) return 'vuoto';
    return lastErr || 'Google Drive non risponde. Riprova tra poco.';
  }
  function trovati() { M().salva = 'drive'; finisci(); toast('✓ Soldirini ha trovato i tuoi dati su Drive.'); }

  // V9 dopo l'accettazione (PA-2): la richiesta di tenere i dati al sicuro sul telefono
  async function proteggi() { try { if (g.Archivio && Archivio.chiediProtezione) await Archivio.chiediProtezione(); } catch (e) { } }
  async function soloTelefono() { M().salva = 'telefono'; persist(); await proteggi(); vai('copia'); }

  async function azione(a, b) {
    if (S.occupato) return;
    const p = passo();
    if (a === 'indietro') {
      if (p === 'guadagni') { S.guadagni = leggiGuadagni(); if (S.daHo && M().account) { staccaDrive(); S.daHo = false; } vai('benv'); }
      else if (p === 'dati') vai('guadagni');
      else if (p === 'cartella') { staccaDrive(); if (S.daHo) { S.daHo = false; vai('benv'); } else vai('accesso'); }
      else if (p === 'rapido') vai(salva() === 'telefono' ? 'copia' : 'cartella');
      return;
    }
    if (a === 'continua') {
      if (!S.sceltaSalva) { S.err = 'Scegli dove salvare i dati.'; disegna(); const r = $('paScelta').querySelector('[name=paSalva]'); if (r) r.focus(); return; }
      vai('guadagni'); return;
    }
    if (a === 'ho') { apriHo(); return; }
    if (a === 'aDati' || a === 'salta') {
      S.guadagni = a === 'salta' ? null : leggiGuadagni();
      // dopo «Ho già Soldirini» → «Comincia con questo account» l'accettazione c'è già e la scelta è Google Drive (§1b di 02)
      if (M().accettazione && M().account && salva() === 'drive') { tieniGuadagni(); vai('cartella'); } else vai('dati');
      return;
    }
    if (a === 'accetta') {
      if (!S.sceltaSalva) { vai('benv'); return; }
      // PA-1: accettazione, poi la scelta del salvataggio, poi le risposte sul lavoro
      accetta();
      if (S.sceltaSalva === 'telefono') { M().salva = 'telefono'; tieniGuadagni(); persist(); await proteggi(); vai('copia'); return; }
      tieniGuadagni(); persist(); vai('accesso'); // con Drive 'salva' diventa 'drive' solo ad accesso fatto (V14)
      const bt = $('primo').querySelector('[data-pa=drive]'); if (bt) azione('drive', bt); // l'accesso parte subito, dallo stesso tocco
      return;
    }
    if (a === 'telefono') { await soloTelefono(); return; }
    if (a === 'drive') {
      S.occupato = true; b.setAttribute('aria-busy', 'true');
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
  function mostraHo(via) {
    S.hoVia = via; $('paHo1').hidden = !!via; $('paHo2').hidden = !via; $('paHoErr').hidden = true;
    $('paHoVia').textContent = via === 'google' ? 'Accedi con Google: ritrovi i dati del tuo Drive.' : via === 'copia' ? 'Riprendi da una copia: scegli il file di copia.' : '';
    try { (via ? $('paHoOk') : $('paHoG')).focus(); } catch (e) { }
  }
  function apriHo() { HO().hidden = false; document.body.classList.add('noscroll'); mostraHo(null); }
  function chiudiHo() { HO().hidden = true; S.hoVia = null; if ([...document.querySelectorAll('.modal')].every(m => m.hidden)) document.body.classList.remove('noscroll'); }
  // PA-3: Google o la copia solo dopo «Accetto e continua»
  function hoAccetto(b) { if (S.occupato) return; accetta(); if (S.hoVia === 'google') hoGoogle(b); else if (S.hoVia === 'copia') hoCopia(); }
  async function hoGoogle(b) {
    S.occupato = true; b.setAttribute('aria-busy', 'true');
    let r; try { r = await accedi(); } finally { S.occupato = false; b.removeAttribute('aria-busy'); }
    if (r === 'trovati') { chiudiHo(); trovati(); return; }
    if (r === 'vuoto') {
      chiudiHo();
      const si = await ask('<b class="dlgt">Su questo account non ci sono dati di Soldirini</b><span class="dlgp">Puoi cominciare da capo con questo account.</span>',
        [{ t: 'Annulla', v: false, cls: 'ghost' }, { t: 'Comincia con questo account', v: true }], true);
      if (si) { M().salva = 'drive'; S.daHo = true; vai('guadagni'); } else { staccaDrive(); disegna(); }
      return;
    }
    $('paHoErr').textContent = r.replace(', oppure tocca «Usa solo il telefono»', ''); $('paHoErr').hidden = false;
  }
  function hoCopia() { chiudiHo(); if (g.Copia) Copia.riprendi({ primo: true }); }
  // copia.js la chiama quando la copia è stata ripresa durante il primo avvio
  function dopoCopia() { M().salva = 'telefono'; finisci(); }

  // ---------- collegamenti ----------
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-pa]'); if (!b) return;
    if (b.tagName === 'A') { azione(b.dataset.pa, b); return; } // «leggi cosa cambia»: la pagina si apre
    e.preventDefault(); azione(b.dataset.pa, b);
  });
  document.addEventListener('change', e => {
    // PA-2: la scelta resta in memoria; lo script di Google non si scarica (si scarica solo dopo «Accetto e inizio»)
    if (e.target.name === 'paSalva') { S.sceltaSalva = e.target.value; S.err = ''; S.reso = null; const v = S.sceltaSalva; disegna();
      const r = $('paScelta').querySelector(`[name=paSalva][value="${v}"]`); if (r) r.focus(); }
  });
  $('paHoG').onclick = () => mostraHo('google'); $('paHoC').onclick = () => mostraHo('copia'); $('paHoX').onclick = chiudiHo;
  $('paHoOk').onclick = e => hoAccetto(e.currentTarget); $('paHoInd').onclick = () => mostraHo(null);
  HO().addEventListener('click', e => { if (e.target === HO()) chiudiHo(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !HO().hidden) chiudiHo(); });

  // 67 (prova di Ste, punto 9): «Rivedi introduzione» dalle Impostazioni. Le tre pagine si leggono soltanto: niente si sceglie,
  // niente si salva e niente va in rete (nessun persist, nessun accesso). Le scelte di adesso si vedono segnate.
  let rv = 0;
  function rivediHtml() {
    const sv = salva(), G = M().guadagni || {}, tua = '<small class="prtua">La tua scelta</small>';
    const voce = (t, s, si) => `<div class="paopt"><span><b${si ? ' class="prsi"' : ''}>${t}</b><small>${s}</small>${si ? tua : ''}</span></div>`;
    const riga = (k, t, s) => `<div class="pariga">${ico(k)}<span><b>${t}</b><small>${s}</small></span></div>`;
    const pag = [
      () => fascia(0, 'Dove sono i tuoi dati', 'Così hai scelto all’inizio.') + '<div class="paacc"><div class="pagruppo">'
        + voce('Solo su questo telefono', 'Niente esce dal telefono. Non serve un account.', sv === 'telefono')
        + voce('Telefono e il tuo Drive', 'Una copia in una cartella del tuo Google Drive, solo tua.', sv === 'drive') + '</div>',
      () => fascia(1, 'Che lavoro fai?', 'Puoi cambiarlo quando vuoi nelle Impostazioni.') + '<div class="paacc"><div class="pagruppo">'
        + voce('Lavoro dipendente', 'Busta paga e turni', !!G.dip) + voce('Pensione', 'Cedolino INPS', !!G.pen)
        + voce('Partita IVA', 'Fatture e tasse', !!G.piva) + voce('Lavoro occasionale', 'Ricevute, senza Partita IVA', !!G.col) + '</div>',
      () => fascia(2, 'I tuoi dati restano tuoi', 'Tre cose da sapere.') + '<div class="paacc"><div class="parighe">'
        + (sv === 'drive' ? riga('tel', 'Stanno sul telefono e nel tuo Drive', 'In una cartella Soldirini del tuo Google Drive, con il tuo account')
          + riga('luc', 'Soldirini non li vede', 'Non ha un suo server. Su Drive li conserva Google, secondo le sue regole')
          : riga('tel', 'Stanno sul telefono', 'Solo qui: non escono dal telefono') + riga('luc', 'Nessuno li vede', 'Soldirini non ha un suo server'))
        + riga('doc', 'Buste e banca si leggono qui', 'Il telefono le legge, non le manda fuori')
        + `<a class="pariga palink" href="privacy.html" target="_blank" rel="noopener"><span><b>Leggi l’informativa completa</b></span>${FRECCIA}</a></div>`,
    ];
    const btn = (a, t, cls) => `<button type="button" class="btn${cls ? ' ' + cls : ''}" data-pr="${a}">${t}</button>`;
    return pag[rv]() + '<div class="pabtn">' + (rv < 2 ? btn('avanti', 'Avanti') : btn('chiudi', 'Chiudi'))
      + (rv > 0 ? btn('indietro', 'Indietro', 'ghost') : '') + (rv < 2 ? btn('chiudi', 'Chiudi', 'ghost') : '') + '</div></div>';
  }
  function rivedi() {
    let m = $('paRivedi');
    if (!m) {
      m = document.createElement('div'); m.className = 'modal'; m.id = 'paRivedi'; m.hidden = true;
      m.innerHTML = '<div class="sheet welcome parivedi" role="dialog" aria-modal="true" aria-label="Introduzione"></div>';
      document.body.appendChild(m);
      m.addEventListener('click', e => {
        const b = e.target.closest('[data-pr]'); if (e.target === m) { chiudi(); return; } if (!b) return;
        if (b.dataset.pr === 'chiudi') { chiudi(); return; }
        rv = Math.max(0, Math.min(2, rv + (b.dataset.pr === 'avanti' ? 1 : -1))); disegnaR();
      });
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && !m.hidden) chiudi(); });
    }
    const chiudi = () => { m.hidden = true; document.body.classList.remove('noscroll'); const b = $('impRivedi'); if (b) b.focus(); };
    const disegnaR = () => { const sh = m.querySelector('.sheet'); sh.innerHTML = rivediHtml(); sh.scrollTop = 0; const h = sh.querySelector('h2'); if (h) h.focus(); };
    rv = 0; m.hidden = false; document.body.classList.add('noscroll'); disegnaR();
  }
  document.addEventListener('click', e => { if (e.target.closest('#impRivedi')) rivedi(); });

  g.Primo = { attivo, disegna, dopoCopia, salva, rivedi, TERMINI, PRIVACY };
  render();
})(window);
