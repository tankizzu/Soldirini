// 24c.44 (D-061, D-122, D-188 n. 17; fase 0 del trasloco): avviso del «ponte» al vecchio indirizzo.
// Spento finché config.js non ha PONTE = true e un NUOVO_INDIRIZZO https valido: fino ad allora qui non si disegna e non si fa niente.
// Testi e stati: 02 t33 §2 e mockup t34 (A, C, D, E, H, I, G; pulsante bloccato B1-B6 nell'ordine B5, B2, B4, B3, B1, B6; riga G4).
// R-T2 (03 t33): dopo «Passa» questo telefono non sincronizza più da solo, finché non tocchi «Resta su questo indirizzo».
// R-T3 (03 t33): «Cancella i dati da questo indirizzo» toglie solo ciò che è di Soldirini, per nome (mai localStorage.clear(),
// Clear-Site-Data o tutti i database): l'indirizzo vecchio è condiviso con altre pagine (Strafobico). Elenco nel report 01 24c.44.
(function (g) {
  const CFG = g.SOLDIRINI_CONFIG || {};
  const NUOVO = (() => { try { const u = new URL(CFG.NUOVO_INDIRIZZO); return u.protocol === 'https:' && u.origin !== location.origin ? u.href : ''; } catch (e) { return ''; } })();
  const ATTIVO = !!CFG.PONTE && !!NUOVO;
  const GUSCIO_ID = 'android-app://io.github.tankizzu.twa';
  // G4 (03 t33 §2): la vecchia app Android «guscio». document.referrer c'è solo alla prima apertura: si ricorda per la finestra aperta.
  const guscio = () => { try { if (String(document.referrer || '').startsWith(GUSCIO_ID)) sessionStorage.setItem('soldirini-guscio', '1'); return sessionStorage.getItem('soldirini-guscio') === '1'; } catch (e) { return false; } };
  const P = () => DB.meta.ponte || (DB.meta.ponte = {});
  let cancellato = false, fermo = false; // fermo: cancellazione in corso o finita (niente sincronizzazione); cancellato: finita, stato G

  // ---------- stato dell'avviso ----------
  const conDrive = () => !!DB.meta.account && !cartellaMancante();
  function stato() {
    if (cancellato) return 'G';
    if (DB.meta.formatoNuovo) return 'I';
    if (!DB.meta.account && !datiPieni(D())) return 'G'; // qui non c'è (più) niente di Soldirini
    if (conDrive()) return P().passato ? 'H' : 'A';
    if (P().passato) return 'E';
    return P().copiaSeq == null ? 'C' : 'D';
  }
  // una sola frase, nell'ordine B5, B2, B4, B3, B1, B6 (02 t33 §2.3). B5 è lo stato C con l'accesso fatto e la cartella mai scelta.
  function blocco() {
    if (conDrive()) {
      if (!navigator.onLine) return 'B2';
      if (DB.meta.drivePausa || lastErr || needLogin || datiIllegibili) return 'B4';
      if (fileInAttesa()) return 'B3';
      if (pendingCount() || syncing || !DB.meta.lastSync) return 'B1';
      return null;
    }
    if (DB.meta.account && P().copiaSeq == null) return 'B5';
    if (P().copiaSeq != null && DB.meta.seq > P().copiaSeq) return 'B6';
    return null;
  }
  function gestoB4() { // testi di 02 t87 §2 (2-4): il gesto vero per far ripartire Drive
    if (DB.meta.drivePausa) return 'Tocca la nuvola in basso e rispondi alla domanda.'; // 32: testo di 02 (revisione R1)
    if (needLogin) return 'Tocca la scritta «Accedi di nuovo» in alto e accedi con Google.';
    return 'Tocca la scritta in alto: Soldirini riprova a inviare le modifiche.';
  }
  function riquadro(b) {
    if (!b) return '';
    const n = fileInAttesa();
    const T = {
      B1: ['Aspetta un momento', 'Alcune modifiche sono ancora solo su questo telefono. Quando in alto compare «Sincronizzato» puoi passare.'],
      B2: ['Sei senza connessione', 'Le ultime modifiche partono appena torna internet. Poi puoi passare.'],
      B3: [n === 1 ? '1 busta paga o cedolino non è ancora su Google Drive' : `${n} buste paga o cedolini non sono ancora su Google Drive`, 'Resta su questa pagina finché in alto compare «Sincronizzato».'],
      B4: ['Google Drive non riceve i dati', 'Soldirini non riesce a inviare le ultime modifiche. ' + gestoB4()],
      B5: ['I tuoi dati sono solo su questo telefono', 'Scegli la cartella di Google Drive, oppure salva una copia.'],
      B6: ['Hai cambiato qualcosa dopo la copia', 'Salva una copia nuova, così porti anche le ultime modifiche.'],
      I1: ['Alcune modifiche fatte qui non sono su Google Drive', 'Rifalle al nuovo indirizzo.']
    }[b];
    return `<div class="pnwhy" role="status" data-ponteb="${b}"><b>${esc(T[0])}</b>${esc(T[1])}</div>`;
  }
  const addr = () => `<span class="pnaddr">${esc(NUOVO)}</span>`;
  const btn = (az, testo, cls, off) => `<button type="button" class="btn ${cls || ''}${off ? ' off' : ''}" data-ponte="${az}"${off ? ' aria-disabled="true"' : ''}>${testo}</button>`;
  const LETTO = '<p class="pnletto">Quando hai letto, scrivi a chi ti ha dato Soldirini per dirgli che lo sai.</p>';
  const PRIMA = () => `<p>Da ora si apre da ${addr()}. Questo indirizzo funziona ancora per qualche mese.</p>`;
  // G4: testo del mockup di 02 t34 (provvisorio: dipende dalla prova con una vecchia app vera)
  const GUSCIO = () => guscio() ? '<p class="pnguscio"><b>Stai usando la vecchia app Android di Soldirini.</b> Dopo il passaggio installa Soldirini dal nuovo indirizzo con il navigatore, poi togli questa app dal telefono.</p>' : '';
  function comeFare() {
    const g4 = guscio();
    return `<details class="pncome"><summary>Come fare (2 minuti) ›</summary><ol>
<li>Tocca <b>Passa al nuovo indirizzo</b>: si apre nel navigatore.</li>
<li>Tocca <b>Accedi con Google</b> con lo stesso account di qui.</li>
<li>Installa l’app dal nuovo indirizzo (menu ⋮ → <b>Installa app</b>${g4 ? '' : '; su iPhone Condividi → <b>Aggiungi alla schermata Home</b>'}). Poi aprila una volta: solo dopo «Condividi» verso Soldirini funziona.</li>
<li>${g4 ? 'Controlla che ci siano le tue attività, poi togli la vecchia app Soldirini (tieni premuta l’icona → <b>Disinstalla</b>).' : 'Controlla che ci siano le tue attività, poi togli la vecchia icona.'}</li></ol>
<p class="sm muted">Il PIN e le preferenze di questo telefono non passano: li reimposti in Impostazioni.</p></details>`;
  }
  const TITOLO = t => `<h2><span aria-hidden="true">🚚</span>${t}</h2>`;
  function html(s, b) {
    switch (s) {
      case 'A': return TITOLO('Soldirini cambia indirizzo') + PRIMA() + '<p>I tuoi dati sono su Google Drive: al nuovo indirizzo accedi con lo stesso account e ritrovi tutto.</p>'
        + GUSCIO() + riquadro(b) + btn('passa', 'Passa al nuovo indirizzo', '', !!b) + comeFare() + LETTO;
      case 'C': return TITOLO('Soldirini cambia indirizzo') + PRIMA() + GUSCIO() + (b === 'B5'
        ? riquadro(b) + btn('cartella', 'Scegli la cartella') + btn('copia', 'Salva una copia per il trasloco', 'ghost')
        : '<p>I tuoi dati sono solo su questo telefono. Per portarli al nuovo indirizzo salva una copia: lì la riprendi con «Riprendi da una copia».</p>' + btn('copia', 'Salva una copia per il trasloco')) + LETTO;
      case 'D': return TITOLO('Soldirini cambia indirizzo') + `<p>Copia salvata. Ora apri ${addr()}, vai in Impostazioni e tocca <b>Riprendi da una copia</b>.</p>`
        + GUSCIO() + riquadro(b) + btn('passa', 'Passa al nuovo indirizzo', '', !!b) + btn('copia', 'Salva una copia per il trasloco', 'ghost') + LETTO;
      case 'E': return TITOLO('Soldirini cambia indirizzo') + '<p>Hai aperto il nuovo indirizzo? Controlla lì che ci sia tutto, poi da qui puoi cancellare i dati.</p>'
        + GUSCIO() + riquadro(b) + btn('passa', 'Passa al nuovo indirizzo', 'ghost', !!b) + btn('cancella', 'Cancella i dati da questo indirizzo', 'danger', !!b) + LETTO;
      case 'H': return TITOLO('Sei passato al nuovo indirizzo') + `<p>Su questo telefono Soldirini ora si usa da ${addr()}.</p>`
        + '<p>Da qui le modifiche non vanno più su Google Drive: così i tuoi dati non vengono cambiati da una versione vecchia.</p>' + GUSCIO() + riquadro(b)
        + btn('apri', 'Apri il nuovo indirizzo') + btn('cancella', 'Cancella i dati da questo indirizzo', 'danger', !!b)
        + btn('resta', 'Resta su questo indirizzo', 'link'); // 02 t87 §2 (1)
      case 'I': return TITOLO('Soldirini si usa dal nuovo indirizzo') + '<p>I tuoi dati su Google Drive sono stati aggiornati da una versione più nuova di Soldirini, al nuovo indirizzo.</p>'
        + '<p>Da qui Soldirini non li modifica più, per non rovinarli. Apri il nuovo indirizzo con lo stesso account: ritrovi tutto.</p>'
        + riquadro(DB.meta.seq > DB.meta.synced || fileInAttesa() ? 'I1' : null) + btn('passa', 'Passa al nuovo indirizzo');
      case 'G': return TITOLO('Soldirini ha cambiato indirizzo') + `<p>Qui non resta niente di Soldirini. Da ora usa ${addr()}.</p>`
        + btn('apri', 'Apri il nuovo indirizzo') + '<p class="sm muted pnnota">Se hai l’app installata da qui, puoi togliere la vecchia icona.</p>'
        // 03 t87 §2: la chiave dell'impronta (WebAuthn, tasse.js) una pagina non la può togliere; testo provvisorio di 03, da rivedere con 02
        + `<p class="sm muted pnnota">Se avevi acceso lo sblocco con l’impronta, nel telefono può restare una chiave «Soldirini» di ${esc(location.hostname)}. Non contiene dati: se vuoi, toglila dalle impostazioni delle passkey del telefono.</p>`;
    }
    return '';
  }
  // H, I e G: solo l'avviso, niente app sotto (mockup di 02 t34)
  const SOLO = { H: 1, I: 1, G: 1 };
  let ultimo = '';
  function disegna() {
    const box = $('ponte'); if (!box) return;
    if (!ATTIVO) { box.hidden = true; return; }
    const s = stato(), b = s === 'I' || s === 'G' ? null : blocco(), solo = !!SOLO[s];
    document.body.classList.toggle('ponte-solo', solo);
    box.hidden = !(solo || tab === 'rie');
    box.dataset.stato = s;
    const h = html(s, b);
    if (h !== ultimo) { const aperto = box.querySelector('details[open]'); ultimo = h; box.innerHTML = h; if (aperto) { const d = box.querySelector('details'); if (d) d.open = true; } }
  }

  // ---------- azioni ----------
  const apri = () => { try { g.open(NUOVO, '_blank', 'noopener'); } catch (e) { } };
  function passa() { apri(); if (stato() !== 'I') { P().passato = true; persist(); } render(); }
  function resta() { P().passato = false; persist(); render(); toast('✓ Qui Soldirini sincronizza di nuovo con Google Drive.'); scheduleSync(0); }

  // F e F2 di 02 (t33 §2.4, t34): conferma; senza Drive «Cancella i dati» si attiva solo con la casella spuntata
  async function conferma() {
    const tit = '<b class="dlgt">Cancellare i dati di Soldirini da questo indirizzo?</b>';
    if (conDrive()) return ask(tit + `<span class="dlgp">Prima apri <b>${esc(NUOVO)}</b> e controlla che ci siano le tue attività.</span>`
      + '<span class="dlgp">Qui Soldirini cancella dati, copie messe da parte, impostazioni e accesso a Google. I dati su Google Drive restano.</span>',
      [{ t: 'Annulla', v: false, cls: 'ghost' }, { t: 'Cancella i dati', v: true, cls: 'danger' }], true);
    const p = ask(tit + '<span class="dlgp">Qui Soldirini cancella tutti i dati di questo telefono. Per riaverli ti servirà la copia che hai salvato.</span>'
      + '<label class="check pncheck"><input type="checkbox" id="pnFatto"> Ho già ripreso la copia al nuovo indirizzo e ho controllato che ci siano le mie attività</label>',
      [{ t: 'Annulla', v: false, cls: 'ghost' }, { t: 'Cancella i dati', v: true, cls: 'danger' }], true);
    const bt = $('dlgBtns'), si = bt.querySelector('[data-i="1"]'), ck = $('pnFatto');
    const segna = () => { const on = !!ck.checked; si.classList.toggle('off', !on); if (on) si.removeAttribute('aria-disabled'); else si.setAttribute('aria-disabled', 'true'); };
    const ferma = e => { if (e.target.closest('[aria-disabled="true"]')) { e.stopPropagation(); e.preventDefault(); } };
    segna(); ck.addEventListener('change', segna); bt.addEventListener('click', ferma, true);
    try { return await p; } finally { bt.removeEventListener('click', ferma, true); }
  }

  // R-T3: solo i nomi di Soldirini. Ogni passo va avanti anche se il precedente non riesce.
  const CACHE_ALTRE = ['font-soldirini', 'promemoria-soldirini', 'condividi-soldirini'];
  const diSoldirini = k => typeof k === 'string' && k.startsWith('soldirini-');
  const chiavi = st => { const o = []; try { for (let i = 0; i < st.length; i++) o.push(st.key(i)); } catch (e) { } return o; };
  const togliDb = nome => new Promise(ok => { try { const r = indexedDB.deleteDatabase(nome); r.onsuccess = r.onerror = () => ok(); setTimeout(ok, 4000); } catch (e) { ok(); } });
  async function cancellaTutto() {
    fermo = true;
    // da qui in poi niente si salva più sul telefono: dati, posto della pagina, promemoria per il service worker
    for (const f of ['persist', 'salvaPosto', 'aggiornaPromemoriaCache', 'scheduleSync']) if (typeof g[f] === 'function') g[f] = () => { };
    try { if (TOK?.access && g.google?.accounts?.oauth2) google.accounts.oauth2.revoke(TOK.access, () => { }); } catch (e) { }
    TOK = null;
    if (g.Archivio && Archivio.chiudi) await Archivio.chiudi(); // ferma le scritture, avvisa le altre schede, chiude IndexedDB
    for (const k of chiavi(localStorage)) if (diSoldirini(k)) try { localStorage.removeItem(k); } catch (e) { }
    for (const k of chiavi(sessionStorage)) if (diSoldirini(k)) try { sessionStorage.removeItem(k); } catch (e) { }
    await togliDb('soldirini'); await togliDb('soldirini-file');
    try { if (g.caches) for (const k of await caches.keys()) if (diSoldirini(k) || CACHE_ALTRE.includes(k)) await caches.delete(k); } catch (e) { }
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg && reg.scope === new URL('./', location.href).href) {
        try { if (reg.periodicSync) await reg.periodicSync.unregister('soldirini-promemoria'); } catch (e) { }
        await reg.unregister();
      }
    } catch (e) { }
    DB = { data: emptyData(), meta: { dataId: null, seq: 0, synced: 0, lastSync: 0, queue: {}, account: null, skipWelcome: true } };
    cancellato = true; tab = 'rie'; render();
  }
  async function cancella() {
    if (blocco()) return;
    if (!conDrive() && P().copiaSeq == null) return; // senza Drive solo dopo «Salva una copia per il trasloco» (R-T3)
    if (!await conferma()) return;
    await cancellaTutto();
  }

  function azione(e) {
    const b = e.target.closest('[data-ponte]'); if (!b) return;
    if (b.getAttribute('aria-disabled') === 'true') { const w = $('ponte').querySelector('.pnwhy'); if (w) w.focus?.(); return; }
    const a = b.dataset.ponte;
    if (a === 'passa') passa();
    else if (a === 'apri') apri();
    else if (a === 'resta') resta();
    else if (a === 'copia') { if (g.Copia) Copia.salvaUnaCopia(); }
    else if (a === 'cartella') { showSetup = true; render(); const s = $('setup'); if (s) s.scrollIntoView({ block: 'center' }); }
    else if (a === 'cancella') cancella();
  }

  if (ATTIVO) {
    const _rs = g.renderSync; g.renderSync = function () { _rs.apply(this, arguments); try { disegna(); } catch (e) { console.warn(e); } };
    $('ponte').addEventListener('click', azione);
    g.addEventListener('online', disegna); g.addEventListener('offline', disegna);
  }
  // R-T1, 02 t87 §2 (7): la riga che spiega «Non sincronizza» quando la scritta si tocca
  // 25 (C2 di 03 t92, testo definitivo di 02 t92 D1): a ponte spento, perché è ferma e cosa fare; col ponte acceso resta la frase del ponte
  // («chiudi e riapri» lì non aggiorna niente: la versione nuova è al nuovo indirizzo)
  const spiegaFormato = () => ATTIVO ? 'Su Drive ci sono dati di una versione più nuova di Soldirini. Apri Soldirini dal nuovo indirizzo.'
    : 'Su Google Drive ci sono dati salvati da una versione più nuova di Soldirini, quindi qui la sincronizzazione è ferma. Chiudi e riapri l’app con internet per aggiornarla: le modifiche fatte su questo telefono restano e si uniscono dopo.';
  g.Ponte = {
    attivo: ATTIVO, nuovo: NUOVO, spiegaFormato, stato: () => ATTIVO ? stato() : null, blocco: () => ATTIVO ? blocco() : null,
    // R-T2: con il ponte acceso, dopo «Passa» (con Drive) niente sincronizzazione da sola su questo telefono
    fermo: () => ATTIVO && !!(DB.meta.ponte && DB.meta.ponte.passato) && conDrive() || ATTIVO && fermo,
    // dopo una copia di sicurezza salvata (copia.js): da qui si misura B6
    copiaFatta: () => { if (!ATTIVO) return; P().copiaSeq = DB.meta.seq; persist(); },
    disegna
  };
})(window);
