'use strict';
// ================= P1 Partita IVA (v26) · «La mia partita IVA», scheda in Tasse, tipo di compenso «Partita IVA» =================
// Disegno e testi: consegne/02-piva-p1-t91.md (§1-§5); regole: consegne/04-piva-p1-regole-t91.md; calcoli in pivacalc.js.
// Dati (sincronizzati, raccolta D().piva, una voce per argomento così due telefoni non si sovrascrivono a vicenda):
//   conf      = {attiva, regime:'forf'|'ord', anno:'AAAA', att, ateco, aliq:15|5, prev:'gs'|'art'|'com'|'cassa', altraPrev, rid35,
//                rivalsa, bollo, sanitaria, updatedAt} (rivalsa e bollo: valori di partenza per P2, D-124 n. 4; qui non si vedono;
//                sanitaria: P5, «Attività sanitaria verso pazienti», 02 t98 §6.1)
//   y<AAAA>   = {versati, impPrec, redPrec, cuP1, updatedAt}   dati scritti per l'anno AAAA (contributi pagati nell'anno, imposta e reddito dell'anno
//                prima; cuP1: punto 1 della CU dell'anno prima, solo se scritto, M3 della 24c.50)
//   s<AAAA>   = {v:{chiave:true}, updatedAt}              spunte «Pagato» delle scadenze dell'anno AAAA (decisione A di 06, D-188 n. 18)
//   fatt      = {piva, iban, updatedAt}                  P2 (v27): numero di partita IVA e IBAN per le fatture (scheda «Per le fatture», 02 t93 §2)
// FORMATO_DATI resta 2: la raccolta si unisce come le altre (stipendio.js) e le versioni prima la conservano.
// Chi non accende la partita IVA e non ha progetti «Partita IVA» vede le stesse cifre di prima.
(function (g) {
  const PC = () => g.PivaCalc;
  const P = () => D().piva || (D().piva = {});
  const CONF0 = { attiva: false, regime: 'forf', anno: '', att: '', ateco: '', aliq: 15, prev: '', altraPrev: null, rid35: false, rivalsa: true, bollo: true, sanitaria: false,
    ivaPer: 'tri', ivaAliq: 22, esente: '', ritenuta: true, cassaAnno: null };
  const conf = () => Object.assign({}, CONF0, P().conf || {});
  const datiAnno = y => Object.assign({ versati: null, impPrec: null, redPrec: null }, P()['y' + y] || {});
  const spunte = y => Object.assign({}, (P()['s' + y] || {}).v || {});
  const annoOggi = () => +today().slice(0, 4);
  const attiva = () => !!conf().attiva;
  const annoOk = (a, max) => /^\d{4}$/.test(String(a || '')) && +a >= 1900 && +a <= (max || annoOggi());
  const completa = c => c.regime === 'ord' || !!(PC().attivita(c.att) && ['gs', 'art', 'com', 'cassa'].includes(c.prev) && annoOk(c.anno));
  function salvaVoce(k, v) { P()[k] = Object.assign({}, v, { updatedAt: Date.now() }); changed(); }

  // ---------- numeri scritti dall'utente: «2910», «2910,50», «2.910,50», «4.000,00 €» ----------
  const RE_IMP = /^(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$|^\d+\.\d{1,2}$/;
  function leggiImporto(s) { s = String(s ?? '').replace(/[€\s]/g, ''); if (!s) return { vuoto: true, v: null }; if (!RE_IMP.test(s)) return { err: true };
    return { v: r2(/,/.test(s) || /^\d{1,3}(\.\d{3})+$/.test(s) ? +s.replace(/\./g, '').replace(',', '.') : +s) }; }
  const mostraImp = v => v == null || v === '' ? '' : (+v).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  // ---------- chi ha anche stipendio o pensione nell'app ----------
  const haLavoro = () => Object.values(D().lavori || {}).some(l => l && !l.deleted);
  const haPensione = () => { const p = (D().pensione || {}).profilo; return !!(p && !p.deleted && +p.lordoMese > 0); };
  // 24c.50 · M3 (04 t99 R-M3-1, testi di 02 T99-31 e T99-32): la soglia dei 35.000 € guarda il REDDITO di lavoro dipendente e pensione
  // dell'anno prima (punto 1 della CU, lordo meno contributi), non il lordo dell'anno. Un lavoro finito entro il 31/12 di quell'anno non
  // conta; una pensione in corso sì. Prima il punto 1 scritto qui (y<AAAA>.cuP1), poi le CU di lavoro dipendente di quell'anno caricate
  // in Tasse, poi i conti dell'app (buste o stima, come nel 730).
  const num = v => typeof g.leggiNumero === 'function' ? g.leggiNumero(v, true) : (v === '' || v == null ? null : +v);
  // lavori ancora in corso alla fine dell'anno yp (gli sportivi dilettanti contano come compensi sportivi)
  const lavoriAperti = yp => Object.values(D().lavori || {}).filter(l => l && !l.deleted && (l.tipoRapporto || 'dip') !== 'sport' &&
    String(l.dal || '') <= `${yp}-12-31` && !(l.al && String(l.al) <= `${yp}-12-31`));
  function cuPrima(yp) { const L = Object.values(D().cu || {}).filter(c => c && !c.deleted && String(c.anno) === String(yp) && c.tipo === 'dipendente' && !c.sport);
    return L.length ? r2(L.reduce((a, c) => a + (+num(c.p1) || 0), 0)) : null; }
  // senza CU e senza buste dell'anno prima di un lavoro ancora in corso: si chiede il punto 1 (T99-32)
  const chiediCu = y => { const yp = y - 1, L = lavoriAperti(yp); if (!L.length || cuPrima(yp) != null) return false;
    const B = D().buste || {}; return !L.some(l => Object.keys(B).some(k => k.startsWith(l.id + '|' + yp + '-') && B[k] && !B[k].deleted)); };
  function redditoDipPrima(y) { const yp = y - 1, d = datiAnno(y);
    if (d.cuP1 != null && d.cuP1 !== '' && isFinite(+d.cuP1)) return r2(+d.cuP1);
    const cu = cuPrima(yp); if (cu != null) return cu;
    let t = 0;
    try { if (typeof g.redditiLavori730 === 'function') for (const x of g.redditiLavori730(yp).lavori || []) if (!(x.al && String(x.al) <= `${yp}-12-31`) && x.tipo !== 'sport') t += +x.R || 0; } catch (e) { }
    try { const pn = typeof g.pensione730 === 'function' ? g.pensione730(yp) : null; if (pn) t += +pn.R || 0; } catch (e) { }
    return r2(t); }

  // ---------- incassato: compensi «Entrati» dei progetti «Partita IVA» con la data nell'anno (R-P1-1, principio di cassa) ----------
  // P2 (v27, specifica §2.7, S9): una fattura pagata conta con il suo totale al posto dei compensi collegati, mai due volte
  function incassi(y) {
    let inc = 0, rit = 0; const FX = g.Fatture && g.Fatture.attive() ? g.Fatture : null, via = FX ? FX.chiaviContate() : null;
    for (const i of elencoPagamenti(String(y))) { if (i.tp !== 'o' || !i.data || catOf(i.p) !== 'piva') continue; if (via && via.has(`${i.pid}|${i.ym}|o`)) continue; inc += +i.lordo || 0; rit += +i.rit || 0; }
    if (FX) inc += FX.incassiAnno(y).inc;
    return { inc: r2(inc), rit: r2(rit) };
  }
  // stima completa dell'anno con i dati salvati
  function stimaDi(y) {
    const c = conf(); if (!c.attiva || !completa(c) || c.regime === 'ord') return null;
    const d = datiAnno(y), I = incassi(y), primoAnno = +c.anno >= +y;
    // 67 (prova di Ste del 22/12, punto 5; 04 §5; scelta D3): il primo anno i contributi non si deducono (si pagano l'anno dopo).
    // Dal secondo anno, se i contributi pagati nell'anno non sono scritti, si stimano: quelli dell'anno prima (dal reddito dell'anno
    // prima: incassi segnati, o il reddito scritto), altrimenti come quelli di quest'anno. La cifra scritta vince sempre.
    const scritti = d.versati != null && d.versati !== '' && isFinite(+d.versati);
    let versati = primoAnno ? 0 : scritti ? +d.versati : 0, versatiStima = false;
    if (!primoAnno && !scritti) {
      const A = PC().attivita(c.att), coef = A ? A.coef : 0, Ip = incassi(y - 1).inc;
      const red = Ip > 0 ? r2(Ip * coef / 100) : d.redPrec != null && d.redPrec !== '' ? +d.redPrec : r2(I.inc * coef / 100);
      const C = PC().contributi({ reddito: red, prev: c.prev, altraPrev: !!c.altraPrev, rid35: !!c.rid35, y: y - 1 });
      versati = C ? C.totale : 0; versatiStima = versati > 0;
    }
    const S = PC().stima({ y, incassato: I.inc, att: c.att, aliq: +c.aliq === 5 ? 5 : 15, prev: c.prev, altraPrev: !!c.altraPrev, rid35: !!c.rid35,
      versati, impPrec: d.impPrec, redPrec: d.redPrec, primoAnno, spunte: spunte(y), oggi: today(), redDip: redditoDipPrima(y), annoApertura: c.anno });
    return Object.assign(S, { c, d, I, primoAnno, versati, versatiStima });
  }

  // ======================= Impostazioni → «Partita IVA» =======================
  let F = null, annoDati = null, errori = {};
  const Y = () => annoDati || annoOggi();
  function sommario() {
    const s = $('foldPivaSum'); if (!s) return; const c = conf(); s.classList.toggle('warn', false); s.classList.remove('pvwarn');
    if (!c.attiva) { s.textContent = 'Spenta'; return; }
    if (!completa(c)) { s.textContent = '⚠ Da completare'; s.classList.add('pvwarn'); return; }
    s.textContent = c.regime === 'ord' ? 'Ordinario' : `Forfettario · ${PC().attivita(c.att).coef}%`;
  }
  const radio = (name, val, cur, titolo, sotto, destra, extra = '') => `<label class="paopt pvopt"><input type="radio" name="${name}" value="${val}"${String(cur) === String(val) ? ' checked' : ''}${extra}><span><b>${titolo}</b>${sotto ? `<small>${sotto}</small>` : ''}</span>${destra ? `<em class="pvpc">${destra}</em>` : ''}</label>`;
  const pill = (name, val, cur, t) => `<label class="pvpill"><input type="radio" name="${name}" value="${val}"${String(cur) === String(val) ? ' checked' : ''}><span>${t}</span></label>`;
  const errP = (id) => `<p class="sm err pverr" id="${id}Err" role="alert"${errori[id] ? '' : ' hidden'}>${esc(errori[id] || '')}</p>`;
  function htmlForm() {
    const c = F, y = Y(), yp = y - 1;
    if (!c.attiva) return `<p class="sm" style="margin-top:0">Hai la partita IVA con il regime forfettario? Soldirini stima imposta e contributi dai compensi che segni nei progetti.</p>
      <div class="acts"><button type="button" class="btn" id="pvAccendi">Accendi la partita IVA</button></div>`;
    let h = `<section class="pvsch" aria-labelledby="pvT1"><h4 id="pvT1">La tua attività</h4>
      <label>Regime<select id="pvRegime"><option value="forf"${c.regime !== 'ord' ? ' selected' : ''}>Forfettario</option><option value="ord"${c.regime === 'ord' ? ' selected' : ''}>Ordinario</option></select></label>`;
    const anno = `<label for="pvAnno">In che anno hai aperto la partita IVA?</label><input id="pvAnno" inputmode="numeric" maxlength="4" autocomplete="off" value="${esc(c.anno || '')}" aria-describedby="pvAnnoErr">${errP('pvAnno')}`;
    if (c.regime === 'ord') return h + anno + `</section>` + rigaProgetti() + htmlOrd(c) + perLeFatture(c) + bottoni(); // 02 N3: i progetti anche nell'ordinario
    h += `<label for="pvAnno">In che anno hai aperto la partita IVA?</label><input id="pvAnno" inputmode="numeric" maxlength="4" autocomplete="off" value="${esc(c.anno || '')}" aria-describedby="pvAnnoErr">${errP('pvAnno')}
      <fieldset class="pvfs" aria-describedby="pvAttErr"><legend>Che attività fai?</legend><div class="pvlista">${PC().ATTIVITA.map(a => radio('pvAtt', a.id, c.att, esc(a.nome), '', a.coef + '%')).join('')}</div>${errP('pvAtt')}</fieldset>
      <p class="sm muted">Esempi: programmatore (62.01) → Altre attività 67%; grafico (74.10) → Professioni 78%; idraulico (43.22) → Costruzioni 86%.</p>
      <p class="sm muted">Hai più di un’attività? Per ora Soldirini ne gestisce una sola: chiedi al commercialista.</p>
      <label>Codice ATECO (facoltativo)<input id="pvAteco" autocomplete="off" maxlength="12" value="${esc(c.ateco || '')}" aria-describedby="pvAtecoNota"></label>
      <p class="sm muted" id="pvAtecoNota">Il coefficiente si sceglie ancora dal vecchio codice ATECO 2007: se non sei sicuro, chiedi al commercialista.</p>
      <fieldset class="pvfs"><legend>Imposta sostitutiva</legend><div class="pvpills">${pill('pvAliq', 5, c.aliq, '5% · primi 5 anni')}${pill('pvAliq', 15, c.aliq, '15%')}</div><div id="pvF5">${frase5(c)}</div></fieldset></section>`;
    h += rigaProgetti(); // 53 (prova di Ste): il collegamento progetto → partita IVA si vede e si fa da qui
    // contributi
    h += `<section class="pvsch" aria-labelledby="pvT2"><h4 id="pvT2">Contributi</h4>
      <fieldset class="pvfs" aria-describedby="pvPrevErr"><legend>A chi paghi i contributi?</legend><div class="pvlista">
      ${radio('pvPrev', 'gs', c.prev, 'Gestione separata INPS', 'Professionisti senza una cassa propria.')}
      ${radio('pvPrev', 'art', c.prev, 'Artigiani INPS', 'Contributo fisso in 4 rate, più una parte sul reddito.')}
      ${radio('pvPrev', 'com', c.prev, 'Commercianti INPS', 'Contributo fisso in 4 rate, più una parte sul reddito.')}
      ${radio('pvPrev', 'cassa', c.prev, 'Cassa professionale', 'Avvocati, psicologi, ingegneri, medici e altri iscritti a un albo con una cassa propria.')}</div>${errP('pvPrev')}</fieldset>`;
    if (c.prev === 'gs') {
      const prop = c.altraPrev == null && (haLavoro() || haPensione());
      const val = c.altraPrev == null ? (prop ? 'si' : '') : c.altraPrev ? 'si' : 'no';
      h += `<fieldset class="pvfs"><legend>Hai anche la pensione o un’altra previdenza obbligatoria, per esempio con un lavoro dipendente?</legend>
        <div class="pvpills">${pill('pvAltra', 'si', val, 'Sì')}${pill('pvAltra', 'no', val, 'No')}</div>
        <p class="sm muted">Con il sì i contributi sono al 24% invece del 26,07%.</p>${prop ? `<p class="sm muted" id="pvProposta">Proposto perché in Soldirini hai anche ${haLavoro() ? 'lo stipendio' : 'la pensione'}.</p>` : ''}</fieldset>`;
    }
    if (c.prev === 'art' || c.prev === 'com') {
      h += `<fieldset class="pvfs"><legend>Hai chiesto la riduzione del 35% dei contributi?</legend><div class="pvpills">${pill('pvRid', 'si', c.rid35 ? 'si' : 'no', 'Sì')}${pill('pvRid', 'no', c.rid35 ? 'si' : 'no', 'No')}</div>
        <p class="sm muted">Si chiede all’INPS entro il 28 febbraio.</p></fieldset>`;
      h += `<div id="pvR50">${String(c.anno) === '2025' ? '<p class="sm muted">Se ti sei iscritto all’INPS nel 2025 puoi avere anche la riduzione del 50%: non è in questa stima, chiedi al commercialista.</p>' : ''}</div>`;
    }
    if (c.prev === 'cassa') h += `<p class="sm muted">I contributi della tua cassa non sono in questa stima: la stima mostra solo l’imposta. Scrivi qui sotto i contributi che hai già pagato, perché si tolgono dal reddito.</p>`;
    h += `</section>`;
    // dati dell'anno prima
    if (annoOk(c.anno) && +c.anno >= y) h += `<section class="pvsch" id="pvDati"><p class="sm" style="margin:0">Primo anno: quest’anno non ci sono acconti da pagare. I contributi non si tolgono dal reddito: li paghi l’anno dopo e li togli allora.</p></section>`;
    else {
      const campo = (id, et, sotto, v) => `<label for="${id}">${et}</label><input id="${id}" inputmode="decimal" autocomplete="off" value="${esc(v)}" aria-describedby="${id}Nota ${id}Err">${errP(id)}<p class="sm muted" id="${id}Nota">${sotto}</p>`;
      h += `<section class="pvsch" id="pvDati" aria-labelledby="pvT3"><h4 id="pvT3">Dati del ${yp}</h4>
        ${campo('pvVersati', `Contributi già pagati nel ${y}`, `Somma degli F24 dei contributi pagati da gennaio: il saldo del ${yp} e gli acconti del ${y}. Si tolgono dal reddito.`, F._versati)}
        ${campo('pvImpPrec', `Imposta sostitutiva del ${yp}`, 'È nella dichiarazione dell’anno scorso (rigo LM42), o te la dice il commercialista. Serve per gli acconti.', F._impPrec)}
        ${c.prev === 'cassa' ? '' : campo('pvRedPrec', `Reddito forfettario del ${yp}`, 'Serve per gli acconti dei contributi. Lo trovi nella dichiarazione o te lo dice il commercialista.', F._redPrec)}</section>`;
    }
    // 24c.50 · M3 (02 T99-32): punto 1 della CU dell'anno prima, solo quando l'app non ha né CU né buste di quell'anno
    if (chiediCu(y) || (F._cuP1 || '') !== '') h += `<section class="pvsch" id="pvCu"><label for="pvCuP1">Quanto dice il punto 1 della tua Certificazione Unica ${y}?</label><input id="pvCuP1" inputmode="decimal" autocomplete="off" value="${esc(F._cuP1 || '')}" aria-describedby="pvCuP1Nota pvCuP1Err">${errP('pvCuP1')}<p class="sm muted" id="pvCuP1Nota">Se il lavoro è finito entro il 31/12/${y - 1}, non conta: lascia vuoto.</p></section>`;
    return h + perLeFatture(c) + bottoni();
  }
  // ---------- O2: impostazioni dell'ordinario (prototipo di 02 approvato da Ste il 23/12) ----------
  function htmlOrd(c) {
    const es = String(c.ivaAliq) === 'es';
    let h = `<section class="pvsch" aria-labelledby="pvTI"><h4 id="pvTI">IVA</h4>
      <fieldset class="pvfs"><legend>Ogni quanto versi l’IVA?</legend><div class="pvpills">${pill('pvIvaPer', 'tri', c.ivaPer === 'mens' ? 'mens' : 'tri', 'Ogni 3 mesi')}${pill('pvIvaPer', 'mens', c.ivaPer === 'mens' ? 'mens' : 'tri', 'Ogni mese')}</div>
      <p class="sm muted">Quasi tutti i professionisti la versano ogni 3 mesi, con l’1% in più. Ogni mese serve solo sopra 800.000 € di compensi o se l’hai scelto.</p></fieldset>
      <fieldset class="pvfs"><legend>Che IVA metti di solito in fattura?</legend><div class="pvpills">${[22, 10, 5, 4].map(a => pill('pvIvaAliq', a, c.ivaAliq, a + '%')).join('')}${pill('pvIvaAliq', 'es', c.ivaAliq, 'Senza IVA')}</div>
      <p class="sm muted" id="pvIvaNota">${es ? 'Senza IVA metti il bollo da 2 € sulle fatture sopra 77,47 €.' : 'Per quasi tutti i professionisti è il 22%. Puoi cambiarla nella singola fattura.'}</p></fieldset>`;
    if (es) h += `<fieldset class="pvfs" aria-describedby="pvEsenteErr"><legend>Perché è senza IVA?</legend><div class="pvlista">
      ${radio('pvEsente', 'n18', c.esente, 'Prestazioni sanitarie', 'Medici, psicologi, fisioterapisti e altre professioni sanitarie. Art. 10 n. 18.')}
      ${radio('pvEsente', 'n20', c.esente, 'Formazione e insegnamento', 'Corsi e lezioni riconosciuti. Art. 10 n. 20.')}</div>${errP('pvEsente')}
      <p class="sm muted">Se non sei sicuro, chiedi al commercialista.</p></fieldset>`;
    const rit = c.ritenuta === false ? 'no' : 'si';
    h += `</section><section class="pvsch" aria-labelledby="pvTR"><h4 id="pvTR">Ritenuta d’acconto</h4>
      <fieldset class="pvfs"><legend>I tuoi clienti di solito trattengono il 20% di ritenuta?</legend><div class="pvpills">${pill('pvRit', 'si', rit, 'Sì')}${pill('pvRit', 'no', rit, 'No')}</div>
      <p class="sm muted">Succede quando il cliente è un’azienda o un professionista: trattiene il 20% e lo versa allo Stato per te. Con le persone private no. Puoi cambiarla nella singola fattura.</p></fieldset></section>`;
    h += `<section class="pvsch" aria-labelledby="pvT2"><h4 id="pvT2">Contributi</h4>
      <fieldset class="pvfs" aria-describedby="pvPrevErr"><legend>A chi paghi i contributi?</legend><div class="pvlista">
      ${radio('pvPrev', 'gs', c.prev, 'Gestione separata INPS', 'Professionisti senza una cassa propria.')}
      ${radio('pvPrev', 'cassa', c.prev, 'Cassa professionale', 'Avvocati, psicologi, ingegneri, medici e altri iscritti a un albo con una cassa propria.')}</div>${errP('pvPrev')}</fieldset>`;
    if (c.prev === 'gs') {
      const prop = c.altraPrev == null && (haLavoro() || haPensione());
      const val = c.altraPrev == null ? (prop ? 'si' : '') : c.altraPrev ? 'si' : 'no';
      h += `<fieldset class="pvfs"><legend>Hai anche la pensione o un’altra previdenza obbligatoria, per esempio con un lavoro dipendente?</legend>
        <div class="pvpills">${pill('pvAltra', 'si', val, 'Sì')}${pill('pvAltra', 'no', val, 'No')}</div>
        <p class="sm muted">Con il sì i contributi sono al 24% invece del 26,07%.</p>${prop ? `<p class="sm muted" id="pvProposta">Proposto perché in Soldirini hai anche ${haLavoro() ? 'lo stipendio' : 'la pensione'}.</p>` : ''}</fieldset>`;
    }
    if (c.prev === 'cassa') h += `<label for="pvCassa">Quanto paghi alla cassa in un anno? (€)</label><input id="pvCassa" inputmode="decimal" autocomplete="off" value="${esc(F._cassa)}" aria-describedby="pvCassaNota pvCassaErr">${errP('pvCassa')}
      <p class="sm muted" id="pvCassaNota">Lo trovi nei bollettini o nel sito della tua cassa. Soldirini lo toglie dal reddito, senza calcolarlo.</p>`;
    h += `</section>`;
    // 78 (O4): dati dell'anno prima, per gli acconti (IRPEF, contributi, IVA di dicembre) e i contributi pagati nell'anno
    const y = Y(), yp = y - 1;
    if (annoOk(c.anno) && +c.anno >= y) return h + `<section class="pvsch" id="pvDati"><p class="sm" style="margin:0">Primo anno: quest’anno non ci sono acconti da pagare. I contributi non si tolgono dal reddito: li paghi l’anno dopo e li togli allora.</p></section>`;
    const campo = (id, et, sotto, v) => `<label for="${id}">${et}</label><input id="${id}" inputmode="decimal" autocomplete="off" value="${esc(v)}" aria-describedby="${id}Nota ${id}Err">${errP(id)}<p class="sm muted" id="${id}Nota">${sotto}</p>`;
    return h + `<section class="pvsch" id="pvDati" aria-labelledby="pvT3"><h4 id="pvT3">Dati del ${yp}</h4>
      ${c.prev === 'cassa' ? '' : campo('pvVersati', `Contributi già pagati nel ${y}`, `Somma degli F24 dei contributi pagati da gennaio: il saldo del ${yp} e gli acconti del ${y}. Si tolgono dal reddito.`, F._versati)}
      ${campo('pvImpPrec', `IRPEF del ${yp}, tolte detrazioni e ritenute`, 'È la «differenza» nella dichiarazione dell’anno scorso, o te la dice il commercialista. Serve per gli acconti.', F._impPrec)}
      ${c.prev === 'cassa' ? '' : campo('pvRedPrec', `Reddito dell’attività del ${yp}`, 'Serve per gli acconti dei contributi. Lo trovi nella dichiarazione o te lo dice il commercialista.', F._redPrec)}
      ${campo('pvIvaPrec', `IVA ${c.ivaPer === 'mens' ? 'di dicembre' : 'del 4° trimestre'} del ${yp}`, `Quella versata con il saldo, più l’acconto di dicembre se l’hai pagato, senza interessi. Serve per l’acconto di dicembre: se non la scrivi, Soldirini la calcola dalle fatture del ${yp}.`, F._ivaPrec)}</section>`;
  }
  // ---------- P2 (v27): scheda «Per le fatture» (02 t93 §2; 03 t93 F7-F9: IBAN facoltativo, controllato, accorciato a campo chiuso) ----------
  const fatt = () => Object.assign({ piva: '', iban: '' }, P().fatt || {});
  const ibanVisto = () => F._ibanAperto || !F._iban || !PF().ibanOk(F._iban) ? F._iban : PF().ibanCorto(F._iban);
  const PF = () => g.FattCalc;
  const sw = (id, t, sotto, on) => `<label class="fasw pvswf" for="${id}"><span class="tx"><span>${t}</span><small>${sotto}</small></span><input type="checkbox" class="pvsw" role="switch" id="${id}"${on ? ' checked' : ''}></label>`;
  function perLeFatture(c) {
    if (!PF()) return '';
    return `<section class="pvsch" id="pvFatt" aria-labelledby="pvT4"><h4 id="pvT4">Per le fatture</h4>
      <p class="sm muted" style="margin:0">Nome, codice fiscale e indirizzo vengono da Account → I tuoi dati.</p><button type="button" class="btn ghost sm pvlnk" id="pvTuoiDati" style="align-self:flex-start">Apri I tuoi dati</button>
      <label for="pvPiva">Numero di partita IVA</label><input id="pvPiva" inputmode="numeric" maxlength="11" autocomplete="off" value="${esc(F._piva)}" aria-describedby="pvPivaErr">${errP('pvPiva')}
      <label for="pvIban">IBAN (facoltativo)</label><input id="pvIban" maxlength="42" autocomplete="off" autocapitalize="characters" value="${esc(ibanVisto())}" aria-describedby="pvIbanNota pvIbanErr">${errP('pvIban')}
      <p class="sm muted" id="pvIbanNota">Lo stampo in fondo a fatture e pro-forma. Resta solo nei tuoi dati.</p>
      ${c.prev === 'gs' ? sw('pvRiv', 'Rivalsa INPS 4% a carico del cliente', 'Si aggiunge al compenso. Puoi spegnerla in una singola fattura.', c.rivalsa !== false) : ''}
      ${sw('pvBollo', 'Bollo da 2 € a carico del cliente', c.regime === 'ord' ? 'Solo sulle fatture senza IVA sopra 77,47 €. Puoi spegnerlo in una singola fattura.' : 'Si aggiunge alle fatture sopra 77,47 €. Puoi spegnerlo in una singola fattura.', c.bollo !== false)}
      ${sw('pvSan', 'Attività sanitaria verso pazienti', 'Per i pazienti Soldirini prepara la fattura su carta. Le prestazioni sanitarie alle persone non vanno in fattura elettronica.', c.sanitaria === true)}
      ${notaPin(c)}</section>`;
  }
  // 03 t98 Z9: con i nomi dei pazienti sul telefono, invito non bloccante al PIN (non si vede se il PIN è già acceso)
  function notaPin(c) {
    const pin = typeof lockCfg === 'function' && !!lockCfg();
    return `<div class="note" id="pvPinNota"${c.sanitaria === true && !pin ? '' : ' hidden'}><p style="margin:0 0 4px">Ci saranno i nomi dei tuoi pazienti: se altri usano questo telefono, accendi il PIN.</p><button type="button" class="btn ghost sm" id="pvApriPin">Apri il PIN</button></div>`;
  }
  function erroreFatt(id) {
    const v = String(id === 'pvPiva' ? F._piva : F._iban || '').replace(/\s/g, '').toUpperCase(); if (!v) return '';
    if (id === 'pvPiva') return !/^\d{11}$/.test(v) ? 'La partita IVA ha 11 cifre.' : PF().pivaOk(v) ? '' : 'Controlla la partita IVA: l’ultima cifra non torna.';
    if (PF().ibanOk(v)) return '';
    return v.startsWith('IT') && v.length !== 27 ? 'L’IBAN italiano ha 27 caratteri e comincia con IT.' : 'Controlla l’IBAN: lettere e cifre non tornano.';
  }
  const bottoni = () => `<div class="acts pvacts"><button type="button" class="btn" id="pvSalva">Salva la Partita IVA</button><button type="button" class="btn ghost" id="pvSpegni">Spegni la partita IVA</button></div>`;
  function frase5(c) {
    if (!annoOk(c.anno)) return '';
    const a = +c.anno, fino = a + 4, y = annoOggi();
    if (a >= y - 4) return `<p class="sm muted" id="pvFrase5">Aperta nel ${a}: il 5% può valere fino al ${fino}, se nei 3 anni prima non avevi un’attività simile. Chiedi al commercialista.</p>`;
    if (+c.aliq === 5) return `<p class="sm warn" id="pvFrase5">⚠ Controlla: il 5% vale solo nei primi 5 anni, quindi fino al ${fino} per chi ha aperto nel ${a}.</p>`;
    return '';
  }
  function nuovoF() {
    const c = conf(), d = datiAnno(Y());
    F = Object.assign(c, { _versati: mostraImp(d.versati), _impPrec: mostraImp(d.impPrec), _redPrec: mostraImp(d.redPrec), _ivaPrec: mostraImp(d.ivaPrec), _cuP1: mostraImp(d.cuP1), _piva: fatt().piva || '', _iban: fatt().iban || '', _ibanAperto: false, _cassa: mostraImp(c.cassaAnno) }); errori = {};
    F._base = base(); F._sporco = false;
  }
  // impronta dei dati da cui è nato il modulo: se arrivano dati nuovi (sincronizzazione, copia) e l'utente non ha toccato niente,
  // il modulo si ridisegna; altrimenti «Salva» scriverebbe sopra i dati nuovi quelli vecchi rimasti sullo schermo
  const base = () => JSON.stringify([P().conf || null, P()['y' + Y()] || null, P().fatt || null]);
  function aggiornaSeCambiato() {
    const f = $('foldPiva'); if (!F || !f || !f.open || F._sporco || F._base === base()) return;
    F = null; disegna();
  }
  // legge i campi in F (così un ridisegno non perde quello che è stato scritto)
  function leggiForm() {
    const box = $('pivaBox'); if (!box || !F) return; const q = s => box.querySelector(s);
    if (q('#pvRegime')) F.regime = q('#pvRegime').value;
    if (q('#pvAnno')) F.anno = q('#pvAnno').value.trim();
    const r = n => { const x = q(`input[name="${n}"]:checked`); return x ? x.value : null; };
    if (q('[name=pvAtt]')) F.att = r('pvAtt') || '';
    if (q('#pvAteco')) F.ateco = q('#pvAteco').value.trim();
    if (q('[name=pvAliq]')) F.aliq = +(r('pvAliq') || 15);
    if (q('[name=pvPrev]')) F.prev = r('pvPrev') || '';
    if (q('[name=pvAltra]')) { const a = r('pvAltra'); F.altraPrev = a === 'si' ? true : a === 'no' ? false : F.altraPrev; }
    if (q('[name=pvRid]')) F.rid35 = r('pvRid') === 'si';
    if (q('[name=pvIvaPer]')) F.ivaPer = r('pvIvaPer') === 'mens' ? 'mens' : 'tri';
    if (q('[name=pvIvaAliq]')) { const a = r('pvIvaAliq'); F.ivaAliq = a === 'es' ? 'es' : +a || 22; }
    if (q('[name=pvEsente]')) F.esente = r('pvEsente') || '';
    if (q('[name=pvRit]')) F.ritenuta = r('pvRit') !== 'no';
    if (q('#pvCassa')) F._cassa = q('#pvCassa').value;
    for (const [id, k] of [['pvVersati', '_versati'], ['pvImpPrec', '_impPrec'], ['pvRedPrec', '_redPrec'], ['pvIvaPrec', '_ivaPrec'], ['pvCuP1', '_cuP1']]) if (q('#' + id)) F[k] = q('#' + id).value;
    if (q('#pvPiva')) F._piva = q('#pvPiva').value.trim();
    if (q('#pvIban') && q('#pvIban').value !== PF().ibanCorto(F._iban)) F._iban = q('#pvIban').value.trim();
    if (q('#pvRiv')) F.rivalsa = q('#pvRiv').checked;
    if (q('#pvBollo')) F.bollo = q('#pvBollo').checked;
    if (q('#pvSan')) F.sanitaria = q('#pvSan').checked;
  }
  function disegna(fuoco) {
    const box = $('pivaBox'); if (!box) return; if (!F) nuovoF();
    const att = fuoco || (document.activeElement && box.contains(document.activeElement) ? (document.activeElement.id || document.activeElement.name + '=' + document.activeElement.value) : null);
    box.innerHTML = htmlForm(); sommario();
    if (att) { const el = att.includes('=') ? box.querySelector(`input[name="${att.split('=')[0]}"][value="${att.split('=')[1]}"]`) : $(att); if (el && box.contains(el)) el.focus(); }
  }
  function aggiornaParti() {
    const tmp = document.createElement('div'); tmp.innerHTML = htmlForm(); sommario();
    for (const id of ['pvF5', 'pvR50', 'pvDati']) { const n = $(id), m = tmp.querySelector('#' + id); if (n && m) n.replaceWith(m); }
  }
  // errori alla perdita del fuoco (D-221)
  function controllaCampo(id) {
    const box = $('pivaBox'), el = $(id); if (!el || !box.contains(el)) return true; let e = '';
    if (id === 'pvAnno') { const v = el.value.trim(); if (v && !annoOk(v)) e = `Scrivi l’anno con 4 cifre, fino al ${annoOggi()}.`; }
    else if (id === 'pvPiva' || id === 'pvIban') { leggiForm(); e = erroreFatt(id); }
    else { const r = leggiImporto(el.value); if (r.err) e = 'Scrivi un importo, per esempio 2910 o 2910,50.'; }
    errori[id] = e; const p = $(id + 'Err'); if (p) { p.textContent = e; p.hidden = !e; } el.setAttribute('aria-invalid', e ? 'true' : 'false'); return !e;
  }
  async function salva() {
    leggiForm(); const c = F; errori = {};
    if (c.regime !== 'ord') {
      if (!annoOk(c.anno)) errori.pvAnno = `Scrivi l’anno con 4 cifre, fino al ${annoOggi()}.`;
      if (!PC().attivita(c.att)) errori.pvAtt = 'Scegli una voce.';
      if (!['gs', 'art', 'com', 'cassa'].includes(c.prev)) errori.pvPrev = 'Scegli una voce.';
      for (const [id, k] of [['pvVersati', '_versati'], ['pvImpPrec', '_impPrec'], ['pvRedPrec', '_redPrec'], ['pvCuP1', '_cuP1']]) if ($(id) && leggiImporto(c[k]).err) errori[id] = 'Scrivi un importo, per esempio 2910 o 2910,50.';
      for (const id of ['pvPiva', 'pvIban']) if ($(id)) { const e = erroreFatt(id); if (e) errori[id] = e; }
    }
    else {
      if (c.anno && !annoOk(c.anno)) errori.pvAnno = `Scrivi l’anno con 4 cifre, fino al ${annoOggi()}.`;
      if (!['gs', 'cassa'].includes(c.prev)) errori.pvPrev = 'Scegli una voce.';
      if (String(c.ivaAliq) === 'es' && !['n18', 'n20'].includes(c.esente)) errori.pvEsente = 'Scegli una voce.';
      if ($('pvCassa') && leggiImporto(c._cassa).err) errori.pvCassa = 'Scrivi un importo, per esempio 2910 o 2910,50.';
      for (const [id, k] of [['pvVersati', '_versati'], ['pvImpPrec', '_impPrec'], ['pvRedPrec', '_redPrec'], ['pvIvaPrec', '_ivaPrec']]) if ($(id) && leggiImporto(c[k]).err) errori[id] = 'Scrivi un importo, per esempio 2910 o 2910,50.';
      for (const id of ['pvPiva', 'pvIban']) if ($(id)) { const e = erroreFatt(id); if (e) errori[id] = e; }
    }
    const ordine = ['pvAnno', 'pvAtt', 'pvPrev', 'pvEsente', 'pvCassa', 'pvVersati', 'pvImpPrec', 'pvRedPrec', 'pvIvaPrec', 'pvCuP1', 'pvPiva', 'pvIban'];
    const primo = ordine.find(k => errori[k]);
    if (primo) { if (primo === 'pvIban') F._ibanAperto = true; disegna('__'); const el = primo === 'pvAtt' || primo === 'pvPrev' || primo === 'pvEsente' ? $('pivaBox').querySelector(`input[name="${primo}"]`) : $(primo); if (el) el.focus(); return; }
    // la proposta del 24% vale come risposta solo se resta scelta (si salva quello che si legge, 02 §2.5)
    if (c.prev === 'gs' && c.altraPrev == null && $('pivaBox').querySelector('input[name=pvAltra][value=si]:checked')) c.altraPrev = true;
    const v = {}; for (const k of Object.keys(CONF0)) v[k] = c[k];
    v.attiva = true; v.aliq = +c.aliq === 5 ? 5 : 15; v.sanitaria = c.sanitaria === true;
    if (c.regime === 'ord') { if (String(c.ivaAliq) !== 'es') v.esente = ''; if (c.prev === 'cassa') { v.cassaAnno = leggiImporto(c._cassa).v; v.rivalsa = false; } }
    P().conf = Object.assign({}, v, { updatedAt: Date.now() });
    if ($('pvVersati') || $('pvImpPrec')) {
      const d0 = datiAnno(Y()), d = { versati: $('pvVersati') ? leggiImporto(c._versati).v : d0.versati, impPrec: leggiImporto(c._impPrec).v, redPrec: $('pvRedPrec') ? leggiImporto(c._redPrec).v : d0.redPrec };
      if ($('pvIvaPrec')) d.ivaPrec = leggiImporto(c._ivaPrec).v; // 78 (O4): solo nell'ordinario
      P()['y' + Y()] = Object.assign(datiAnno(Y()), d, { updatedAt: Date.now() });
    }
    if ($('pvCuP1')) { const v = leggiImporto(c._cuP1).v, d0 = datiAnno(Y()); // 24c.50 · M3: vuoto = toglie la risposta
      if ((v == null ? null : v) !== (d0.cuP1 == null ? null : +d0.cuP1)) { const d1 = Object.assign({}, d0); if (v == null) delete d1.cuP1; else d1.cuP1 = v; P()['y' + Y()] = Object.assign(d1, { updatedAt: Date.now() }); } }
    if ($('pvPiva')) { const pv = String(c._piva || '').replace(/\s/g, ''), ib = PF().ibanPulito(c._iban), f0 = fatt();
      if (pv !== (f0.piva || '') || ib !== (f0.iban || '')) P().fatt = { piva: pv, iban: ib, updatedAt: Date.now() }; }
    changed(); F = null; toast('✓ Partita IVA salvata.'); disegna(); render();
  }
  async function accendi() {
    const c = conf(); c.attiva = true; salvaVoce('conf', c); F = null; disegna('pvRegime');
    const altri = progetti().filter(p => catOf(p) !== 'piva');
    if (altri.length) await scegliProgetti(altri);
    render();
  }
  // 53: «Progetti della partita IVA: N» con i nomi e [Collega progetti] (la stessa finestra di quando si accende)
  function rigaProgetti() {
    const L = progetti().filter(p => catOf(p) === 'piva'), altri = progetti().filter(p => catOf(p) !== 'piva');
    return `<div class="pvpjrow" id="pvProgetti"><p class="sm" style="margin:0"><b>Progetti della partita IVA: ${L.length}</b>${L.length ? ` · ${L.map(p => esc(p.nome)).join(', ')}` : ''}</p>
      <p class="sm muted" style="margin:2px 0 0">${L.length ? (conf().regime === 'ord' ? 'I loro compensi contano come entrate della partita IVA.' : 'I loro compensi contano nella stima del forfettario.') : conf().regime === 'ord' ? 'Nessun progetto collegato: i loro compensi non contano come entrate della partita IVA.' : 'Nessun progetto collegato: i loro compensi contano nell’IRPEF, non nel forfettario.'}</p>
      ${altri.length ? `<div class="acts"><button type="button" class="btn ghost sm" id="pvCollega">Collega progetti</button></div>` : ''}</div>`;
  }
  function spegni() { const c = conf(); c.attiva = false; salvaVoce('conf', c); F = null; toast('Partita IVA spenta: i dati restano, li ritrovi se la riaccendi.'); disegna(); render(); }
  // finestra «Quali progetti sono della partita IVA?» (02 §1.2): nessuna casella già scelta
  async function scegliProgetti(L) {
    const righe = L.map(p => `<label class="check pvpj"><input type="checkbox" data-pvpj="${esc(p.id)}"><i style="--c:${colOk(p.colore)}" aria-hidden="true"></i>${esc(p.nome)}</label>`).join('');
    const pr = ask(`<b class="dlgt">Quali progetti sono della partita IVA?</b><span class="dlgp">${conf().regime === 'ord' ? 'I compensi di questi progetti contano come entrate della partita IVA.' : 'I compensi di questi progetti contano nella stima del forfettario e non più nell’IRPEF.'}</span><span class="pvpjl">${righe}</span>`,
      [{ t: 'Non ora', v: false, cls: 'ghost' }, { t: 'Segna questi progetti', v: true }], true);
    const ok = $('dlgBtns').querySelector('[data-i="1"]'); ok.disabled = true;
    const ch = () => { ok.disabled = !$('dlgMsg').querySelector('[data-pvpj]:checked'); };
    $('dlgMsg').addEventListener('change', ch);
    const si = await pr; $('dlgMsg').removeEventListener('change', ch);
    if (!si) return;
    const ids = [...$('dlgMsg').querySelectorAll('[data-pvpj]:checked')].map(x => x.dataset.pvpj); const now = Date.now();
    for (const id of ids) { const p = prog(id); if (!p) continue; p.ore = Object.assign({}, p.ore, { categoria: 'piva' }); p.updatedAt = now; }
    if (ids.length) { changed(); toast(ids.length === 1 ? '✓ 1 progetto segnato come partita IVA.' : `✓ ${ids.length} progetti segnati come partita IVA.`); }
  }
  // apre Impostazioni → «Partita IVA» (anche da Tasse e dal progetto); sezione: 'dati' per «Dati del …»
  function vaiImpostazioni(sezione, anno) {
    annoDati = anno ? +anno : null; F = null;
    if (!$('pjModal').hidden && typeof closeProj === 'function') closeProj();
    if (typeof vaiA === 'function') vaiA('pro'); else { tab = 'pro'; render(); }
    requestAnimationFrame(() => { const f = $('foldPiva'); if (!f) return; f.open = true; disegna();
      const el = sezione === 'dati' ? ($('pvVersati') || $('pvImpPrec') || $('pvDati')) : $('pivaBox').querySelector('input,select,button');
      (sezione === 'dati' && $('pvDati') ? $('pvDati') : f).scrollIntoView({ block: 'start' }); if (el && el.focus) el.focus(); });
  }

  // ======================= Tasse: tre schede prima di «Quanto mettere da parte» =======================
  const dIt2 = s => { const [a, m, d] = s.split('-'); return `${+d}/${+m}/${a}`; };
  function schedeTasse(y) {
    const c = conf(); if (!c.attiva) return '';
    const tit = `<h3>Partita IVA · ${c.regime === 'ord' ? 'ordinario' : 'forfettario'}<span class="stima">stima</span></h3>`; // O2: col profilo ordinario non «forfettario»
    if (c.regime === 'ord') return schedeOrd(y, tit); // 78 (O4): stima dell'ordinario
    if (!completa(c)) return `<div class="card" data-fid="piva" data-sum="⚠ Da completare"><h3>Partita IVA · forfettario</h3><p class="sm" style="margin-top:0">Per la stima servono il tipo di attività, a chi paghi i contributi e l’anno di apertura.</p>
      <div class="acts"><button type="button" class="btn" data-pvvai="">Completa i dati</button></div></div>`;
    const S = stimaDi(y); const kv = (a, b, cl = '', descr = '') => `<div class="kv ${cl}"${descr ? ` aria-describedby="${descr}"` : ''}><span>${a}</span><b>${b}</b></div>`; const sm = t => `<p class="muted sm pvsm">${t}</p>`;
    const C = S.contributi, V = S.V, vecchi = V.vecchi ? sm(`Valori ${V.anno}: quelli del ${y} escono a febbraio.`) : '';
    let h = `<div class="card" data-fid="piva" data-sum="${eur(S.ancora)}">${tit}${g.doppiHtml ? g.doppiHtml(y) : ''}
      <div class="hero small"><div><small>${y}</small><b>Ancora da pagare: ${eur(S.ancora)}</b></div>${S.alMese ? `<div><small>Al mese, da qui a dicembre</small><b>${eur(S.alMese)}</b></div>` : ''}</div>`;
    h += kv(`Entrati nel ${y}`, eur(S.I.inc));
    if (!S.I.inc) h += sm(`Nessun compenso della partita IVA entrato nel ${y}. Li segni nei progetti con il tipo di compenso «Partita IVA».`);
    h += kv(`Reddito (× ${S.A.coef}%, ${S.A.breve})`, eur(S.reddito));
    if (c.prev === 'gs') h += kv(`Contributi Gestione separata (${nf(C.aliq)}%)`, eur(C.totale)) + vecchi;
    else if (c.prev === 'art' || c.prev === 'com') h += kv(`Contributi ${c.prev === 'art' ? 'artigiani' : 'commercianti'}`, eur(C.totale), '', c.rid35 ? 'pvn-rid35' : '') +
      sm(`Fisso ${eur(C.fisso)} in 4 rate, più ${eur(C.sulReddito)} sul reddito oltre ${eur(V.minimale).replace(',00 €', ' €')}${c.rid35 ? ', con la riduzione del 35%' : ''}.`) +
      (c.rid35 ? `<p class="muted sm pvsm pvnota" id="pvn-rid35">Con la riduzione del 35% l’importo può cambiare di pochi euro: controlla con il commercialista.</p>` : '') + vecchi;
    else h += kv('Contributi della cassa', '—') + sm('Non sono in questa stima: chiedi alla tua cassa o al commercialista.');
    h += kv(`Imposta sostitutiva (${+c.aliq === 5 ? 5 : 15}%)`, eur(S.imposta));
    if (S.versati) h += sm(`Imposta su ${eur(S.reddito)} di reddito meno ${eur(S.versati)} di contributi ${S.versatiStima ? 'pagati nell’anno (stima: come quelli di un anno; scrivi la cifra degli F24 nelle Impostazioni della Partita IVA)' : 'già pagati'}.`);
    else if (S.primoAnno) h += sm('Il primo anno i contributi non si tolgono dal reddito: li paghi l’anno dopo e li togli allora.');
    if (!S.primoAnno) h += kv(`Acconti del ${y} già pagati`, `− ${eur(S.giaPagati)}`);
    h += kv(`Ancora da pagare per il ${y}`, eur(S.ancora), 'big') + sm(`Comprende gli acconti non ancora pagati e il saldo, che si paga nel ${y + 1}.`);
    const pc = Math.min(100, S.I.inc / 85000 * 100);
    h += `<div class="soglia${S.I.inc > 85000 ? ' bad' : ''}"><div class="sh"><b>Soglia del regime</b><span>${eur(S.I.inc)} di ${eur(85000)}</span></div><div class="meter"><i style="width:${pc.toFixed(1)}%"></i></div></div>`;
    const AV = {
      s7: `Nel ${y} sono entrati più di 100.000 €: esci dal forfettario subito, dalla fattura che supera la soglia, e da quella fattura in poi c’è l’IVA. Chiedi subito al commercialista.`,
      s6: `Nel ${y} sono entrati più di 85.000 €: dal ${y + 1} passi al regime ordinario. Chiedi al commercialista.`,
      s10: `<b>Nel ${y - 1} il tuo reddito da lavoro dipendente ha superato 35.000 €: nel ${y} non puoi stare nel forfettario.</b><br><span class="sm">Conta il punto 1 della Certificazione Unica, non il lordo. Chiedi al commercialista.</span>`, // 24c.50 · M3 (02 T99-31)
      a6: 'I contributi pagati sono più alti del reddito: l’imposta è 0. La parte in più si può togliere da altri redditi: chiedi al commercialista.',
      r50: 'Se ti sei iscritto all’INPS nel 2025 puoi avere la riduzione del 50% dei contributi: non è in questa stima, chiedi al commercialista.'
    };
    for (const k of S.avvisi) h += `<div class="note pvavv" data-pvavv="${k}">${AV[k]}</div>`;
    if (S.I.rit > 0) h += `<div class="note pvavv" data-pvavv="rit">In alcuni compensi il cliente ha trattenuto la ritenuta: qui conta il lordo. Chiedi al cliente la certificazione della ritenuta (di solito la CU) e al commercialista come recuperarla.</div>`;
    h += sm('Stima. Non tiene conto di altri redditi, detrazioni e crediti: l’importo vero lo calcola il tuo commercialista nella dichiarazione.') + sm('Vuoi pagare acconti più bassi? Si può, ma va calcolato con il commercialista.') + '</div>';
    h += schedaAcconti(S, y) + schedaDopo(S, y);
    return h;
  }
  function schedaAcconti(S, y) {
    const oggi = today(), L = S.scadenze, d = S.d, c = S.c;
    const daPag = L.filter(s => !s.pagato);
    const sum = !L.length ? 'Nessun acconto' : !daPag.length ? 'Tutti pagati' : daPag.length === 1 ? '1 da pagare' : `${daPag.length} da pagare`;
    let h = `<div class="card" data-fid="pivaacc" data-sum="${sum}"><h3>Acconti del ${y}</h3>`;
    const fut = daPag.filter(s => s.data >= oggi);
    if (fut.length) { const dt = fut[0].data, tot = r2(fut.filter(s => s.data === dt).reduce((a, s) => a + s.importo, 0)); h += `<p class="pvprox"><b>Prossima scadenza: ${dIt2(dt)} · ${eur(tot)} (stima)</b></p>`; }
    // 02 t92 A: una riga piccola sotto la sola voce che usa un valore ⚠ (04 t91), letta con la voce (aria-describedby)
    const yp = y - 1, ip = d.impPrec == null ? null : +d.impPrec, artCom = c.prev === 'art' || c.prev === 'com';
    const primaInps = artCom ? (L.find(s => s.tipo === 'inps') || {}).k : null;
    const notaDi = s => s.k === 'impu' ? `Un acconto solo perché l’imposta del ${yp} è sotto 206 €: controlla con il commercialista.`
      : s.k === 'imp1' && ip != null && ip >= 206 && ip <= 257.52 ? `Due rate perché l’imposta del ${yp} è di almeno 206 €: controlla con il commercialista.`
      : s.k === primaInps ? 'Acconti sulla parte oltre il minimale: controlla gli importi con il commercialista.' : '';
    for (const s of L) {
      const lab = `Pagato: ${s.titolo.replace(' · ', ', ')}, ${eur(s.importo)}, entro il ${dIt2(s.data)}`, nota = notaDi(s);
      h += `<div class="pvsc"><span class="tx"><span>${esc(s.titolo)} · <b class="tnum">${eur(s.importo)}</b></span><small>entro il ${dIt2(s.data)}</small>${nota ? `<small class="muted pvnota" id="pvn-${s.k}">${nota}</small>` : ''}${!s.pagato && s.data < oggi ? `<small class="warn pvscad">⚠ Scaduto il ${dIt2(s.data)}: se l’hai pagato, tocca «Pagato».</small>` : ''}</span>
        <label class="pvswl"><span>Pagato</span><input type="checkbox" class="pvsw" role="switch" data-pvsp="${s.k}" data-anno="${y}"${s.pagato ? ' checked' : ''} aria-label="${esc(lab)}"${nota ? ` aria-describedby="pvn-${s.k}"` : ''}></label></div>`;
    }
    const imp = L.some(s => s.tipo === 'imp');
    if (S.primoAnno) h += `<p class="sm">Primo anno: quest’anno non ci sono acconti da pagare.</p>`;
    else if (!imp && d.impPrec != null && +d.impPrec <= 51.65) h += `<p class="sm">Con un’imposta del ${y - 1} fino a 51,65 € l’acconto non si paga.</p>`;
    else if (d.impPrec == null || (c.prev !== 'cassa' && d.redPrec == null)) h += `<p class="sm">Per calcolare gli acconti scrivi l’imposta${c.prev === 'cassa' ? '' : ' e il reddito'} del ${y - 1}.</p><div class="acts"><button type="button" class="btn ghost" data-pvvai="dati" data-anno="${y}">Scrivi i dati del ${y - 1}</button></div>`;
    const D = PC().dateImposta(y);
    if (L.length) h += `<p class="muted sm">Calcolati dai dati del ${y - 1}. ${D.proroghe ? `Il 1° acconto e il saldo si pagano di solito entro il 30/6, salvo proroghe.` : `Nel ${y} il 1° acconto e il saldo si pagano entro il ${dIt2(D.saldo).slice(0, -5)} (o entro il ${dIt2(PC().VALORI[y].saldoMagg).slice(0, -5)} con lo 0,80% in più).`} La data dei contributi può cambiare: controlla con il commercialista.</p>`;
    return h + '</div>';
  }
  function schedaDopo(S, y) {
    let h = `<div class="card" data-fid="pivadopo" data-sum="${eur(S.totDopo)}"><h3>Acconti per il ${y + 1}<span class="stima">stima</span></h3>`;
    for (const x of S.dopo) h += `<div class="kv"><span>${esc(x.titolo)}</span><b>${eur(x.importo)}</b></div>`;
    if (!S.dopo.some(x => x.k.startsWith('imp'))) h += `<p class="sm">Con questa stima, nel ${y + 1} l’acconto dell’imposta non si paga.</p>`;
    return h + `<p class="muted sm">Calcolati dalla stima del ${y}, con le aliquote di oggi. Il saldo e il 1° acconto si pagano di solito entro il 30/6, salvo proroghe. È una stima: verifica con il commercialista.</p></div>`;
  }
  // ======================= 78 · O4: stima dell'ordinario (prototipo di 02 approvato da Ste il 23/12) =======================
  // I numeri li fa PivaOrdCalc.annoOrd; qui si raccolgono i dati: fatture (IVA per data della fattura, ritenute per data
  // d'incasso), spese dell'attività, compensi entrati, dati dell'anno prima scritti nelle Impostazioni, segni «Pagato».
  const scr = v => v != null && v !== '' && isFinite(+v);
  function datiOrd(y) {
    const c = conf(), d = datiAnno(y), FX = g.Fatture && g.Fatture.attive() ? g.Fatture : null, fatture = [];
    let rit = 0; try { rit = incassi(y).rit; } catch (e) { rit = 0; }
    if (FX) for (const f of FX.vive()) {
      if (!f.totali || FX.pf(f) || f.stato === 'bozza' || f.stato === 'scartata' || (f.regole && f.regole.regime && f.regole.regime !== 'ord')) continue;
      const iv = +f.totali.ivaDebito || 0; if (f.data) fatture.push({ data: f.data, ivaDebito: FX.nota(f) ? -iv : iv }); // la nota di credito toglie la sua IVA
      if (FX.contata(f) && String(f.dataIncasso).startsWith(String(y))) rit += +f.totali.ritenuta || 0;
    }
    let add = 2.5, addCom = null; try { if (typeof tasseImp === 'function') { const TI = tasseImp(String(y)); add = +String(TI.add).replace(',', '.'); addCom = typeof TI.addCom === 'number' ? TI.addCom : null; } } catch (e) { add = 2.5; } // la stessa % del 730 (Tasse › Impostazioni); 80: «di cui comunale»
    if (!(add >= 0)) add = 2.5;
    // 79 · A1: stipendio, pensione e NASpI dell'anno (i dati del 730 dell'app, tasse.js raccolta730): l'IRPEF si fa una volta sola su tutto
    let altri = null; try { if (typeof g.raccolta730 === 'function') altri = g.raccolta730(String(y)).dati; } catch (e) { altri = null; }
    return { addCom, altri, y, per: c.ivaPer === 'mens' ? 'mens' : 'trim', fatture, spese: D().spesePiva || {}, compensi: g.SpesePiva ? g.SpesePiva.compensi(y) : 0, ritenute: r2(rit),
      prev: c.prev === 'cassa' ? 'cassa' : 'gs', altraPrev: !!c.altraPrev, cassa: c.prev === 'cassa' ? +c.cassaAnno || 0 : 0,
      versati: scr(d.versati) ? +d.versati : null, impPrec: scr(d.impPrec) ? +d.impPrec : null, redPrec: scr(d.redPrec) ? +d.redPrec : null, ivaPrec: scr(d.ivaPrec) ? +d.ivaPrec : null,
      primoAnno: annoOk(c.anno) && +c.anno >= y, add, spunte: spunte(y) };
  }
  // l'anno y con l'anno prima (un livello solo: crediti IVA, acconti e contributi stimati quando i dati non sono scritti)
  function ordDi(y, conPrima = true) {
    const c = conf(); y = +y; if (!c.attiva || c.regime !== 'ord' || !(y > 1900)) return null;
    if (annoOk(c.anno) && +c.anno > y) return null;
    const x = datiOrd(y); x.prima = conPrima && !x.primoAnno ? ordDi(y - 1, false) : null;
    const A = g.PivaOrdCalc.annoOrd(x); A.c = c; A.d = datiAnno(y); return A;
  }
  // 79 (02): {altro} e {chi} dei testi del conto unico
  const unicoAltro = U => [U.lav && 'lo stipendio', U.pen && 'la pensione', U.naspi && 'la NASpI'].filter(Boolean).join(' e ');
  const unicoChi = U => U.lav && (U.pen || U.naspi) ? 'in busta e sul cedolino' : U.lav ? 'dal datore di lavoro' : 'dall’INPS';
  const dm = (s, y) => { const [a, m, d] = s.split('-'); return `${+d}/${+m}${+a === +y ? '' : '/' + a}`; };
  const giorniA = (da, a) => Math.round((Date.parse(a + 'T12:00:00Z') - Date.parse(da + 'T12:00:00Z')) / 864e5);
  // riga piccola di una voce da pagare: «Pagato il 18/5», «Entro il 28/12, tra 5 giorni · …» (arancione da 15 giorni), «⚠ Scaduto il …»
  function sottoOrd(r, y, extra = []) {
    if (r.pagato) return { t: `Pagato il ${dm(r.data, y)}` };
    const n = giorniA(today(), r.data);
    if (n < 0) return { t: `⚠ Scaduto il ${dm(r.data, y)}: se l’hai già pagato, tocca l’interruttore.`, vic: true };
    return { t: [`Entro il ${dm(r.data, y)}${n > 15 ? '' : n === 0 ? ', oggi' : n === 1 ? ', domani' : `, tra ${n} giorni`}`, ...extra].join(' · '), vic: n <= 15 };
  }
  // 80 · M2 (02): «Pagato il 30/6 · 30% della comunale del 2025», anche da pagata
  const comSotto = (a, y) => { const s = sottoOrd(a, y); return Object.assign({}, s, { t: `${s.t.replace(': se l’hai già pagato, tocca l’interruttore.', ': di solito si paga insieme al saldo. Se l’hai già pagato, tocca l’interruttore.')} · 30% della comunale del ${a.com}` }); }; // 02: frase sua per lo scaduto
  const rigaOrd = (tit, imp, sotto, sw) => `<div class="kv pvo"><span>${String(tit).replace(/ · /g, '\u00a0· ')/* 80 (02): il punto resta attaccato alla parola prima */}${sotto ? `<small${sotto.vic ? ' class="vic"' : ''}>${sotto.t}</small>` : ''}</span><b>${imp}</b>${sw || ''}</div>`;
  const swOrd = (r, y) => `<input type="checkbox" class="pvsw" role="switch" data-pvsp="${r.k}" data-anno="${y}"${r.pagato ? ' checked' : ''} aria-label="${esc(`Pagato: ${r.titolo.replace(' · ', ', ')}, ${eur(r.importo)}, entro il ${dIt2(r.data)}`)}">`;
  function schedeOrd(y, tit) {
    const A = ordDi(y); if (!A) return '';
    const I = A.iva, c = A.c, kv = (a, b, cl = '') => `<div class="kv ${cl}"><span>${a}</span><b>${b}</b></div>`, sm = t => `<p class="muted sm pvsm">${t}</p>`;
    // --- IVA del y
    let h = `<div class="card" data-fid="pivaiva" data-sum="${eur(I.ancora)}"><h3>IVA del ${y}<span class="stima">stima</span></h3>
      <div class="hero small"><div><small>Ancora da versare</small><b>${eur(I.ancora)}</b></div>${I.prossimo ? `<div><small>Prossimo, entro il ${dm(I.prossimo.data, y)}</small><b>${eur(I.prossimo.importo)}</b></div>` : ''}</div>`;
    for (const r of I.righe) {
      if (r.importo > 0) {
        const ex = r.tipo === 'acc' ? [`88% dell’IVA di fine ${y - 1}`] : r.conAcconto ? ['già tolto l’acconto'] : [];
        h += rigaOrd(r.titolo, eur(r.importo), sottoOrd(r, y, ex), swOrd(r, y));
      } else if (r.credito > 0) h += rigaOrd(r.titolo, '—', { t: `A credito ${eur(r.credito)}: si toglie dal prossimo` });
      else if (r.rimandato) h += rigaOrd(r.titolo, '—', { t: 'Sotto 100 €: si versa con il prossimo' });
      else h += rigaOrd(r.titolo, eur(0), { t: `Niente da versare · entro il ${dm(r.data, y)}` });
    }
    h += kv(`IVA da versare per il ${y}`, eur(I.totale), 'big');
    h += sm(`È l’IVA delle tue fatture (${eur(I.debito)}) meno quella delle spese dell’attività (${eur(I.detraibile)})${I.per === 'trim' ? ', più l’1% di interessi ogni 3 mesi' : ''}. Non sono soldi tuoi: li hai incassati per lo Stato.`);
    h += '<button type="button" class="btn ghost spaVedi" data-spa="">Vedi le spese dell’attività</button></div>';
    // --- Partita IVA · ordinario
    const gs = c.prev !== 'cassa', aliq = gs ? PC().contributi({ reddito: 1, prev: 'gs', altraPrev: !!c.altraPrev, y }).aliq : 0;
    const U = A.unico; // 79 · A1: una sola IRPEF con stipendio, pensione o NASpI (testi di 02 del 26/12)
    // 79 (02, R1): l'avviso dei dati che mancano in cima alla scheda, prima della cifra
    const avvisoDati = !U && (haLavoro() || haPensione()) ? `<div class="note pvavv">⚠ Mancano i dati ${haLavoro() ? 'dello stipendio' : 'della pensione'}: questa stima conta solo la Partita IVA. Con tutti i redditi insieme puoi dover pagare molto di più. Segna ${haLavoro() ? 'le buste paga' : 'i cedolini'} o la CU, oppure chiedi al commercialista.</div>` : '';
    h += `<div class="card" data-fid="piva" data-sum="${eur(Math.max(0, A.ancora))}">${tit}${g.doppiHtml ? g.doppiHtml(y) : ''}${avvisoDati}
      <div class="hero small"><div><small>${y}</small><b>Ancora da pagare: ${eur(Math.max(0, A.ancora))}</b></div><div><small>Con l’IVA da versare</small><b>${eur(A.conIva)}</b></div></div>`;
    h += kv(`Compensi entrati nel ${y}, senza IVA`, eur(A.compensi));
    if (!A.compensi) h += sm(`Nessun compenso della partita IVA entrato nel ${y}. Contano le fatture pagate e i compensi dei progetti con il tipo «Partita IVA».`);
    if (A.costo) h += kv('Spese dell’attività che contano', `− ${eur(A.costo)}`);
    h += kv(U ? 'Reddito della Partita IVA' : 'Reddito dell’attività', eur(A.redditoLav)); // 79 (02, R2)
    if (gs) h += kv(`Contributi Gestione separata (${nf(aliq)}%)`, eur(A.contributi));
    else h += kv('Contributi della cassa', eur(A.cassa)) + sm('Li paghi alla tua cassa: si tolgono dal reddito, ma non sono in questo conto.');
    if (U) {
      for (const [k, t] of [['lav', 'Reddito dello stipendio'], ['pen', 'Reddito della pensione'], ['naspi', 'Reddito della NASpI']]) if (U[k]) h += kv(t, eur(U[k]));
      h += kv('Reddito per l’IRPEF', eur(U.imponibile)) + sm(`È la somma dei redditi meno i contributi della Partita IVA pagati nel ${y}.`);
      h += kv('IRPEF', eur(U.lorda));
      if (U.detrLav) h += kv('Detrazione per lavoro', `− ${eur(U.detrLav)}`) + sm('Ne spetta una sola, la più alta tra lavoro dipendente, pensione e lavoro autonomo.');
      if (U.altre) h += kv('Altre detrazioni', `− ${eur(U.altre)}`) + sm('Familiari a carico e spese che hai segnato per il 730.'); // 02
      if (U.ritenute) h += kv('Ritenute trattenute dai clienti', `− ${eur(U.ritenute)}`);
      if (U.tratt) h += kv(`IRPEF già trattenuta ${unicoChi(U)}`, `− ${eur(U.tratt)}`);
      if (U.bonus > 0) h += kv('Bonus in busta da restituire', eur(U.bonus)) + sm('Il datore te l’ha dato pensando che avessi solo lo stipendio. Con tutti i redditi insieme te ne spetta meno.');
      if (U.ced) h += kv('Cedolare secca sull’affitto', eur(U.ced));
    } else {
      h += kv('Reddito per l’IRPEF', eur(A.complessivo));
      if (A.primoAnno) h += sm('Il primo anno i contributi non si tolgono dal reddito: li paghi l’anno dopo e li togli allora.');
      else if (A.versati) h += sm(`È il reddito meno i contributi pagati nel ${y} (${eur(A.versati)})${A.versatiStima ? ', stimati come quelli di un anno: scrivi la cifra degli F24 nelle Impostazioni della Partita IVA' : ''}.`);
      h += kv('IRPEF', eur(A.lorda));
      if (A.detrazione) h += kv('Detrazione per lavoro autonomo', `− ${eur(A.detrazione)}`);
      if (A.ritenute) h += kv('Ritenute trattenute dai clienti', `− ${eur(A.ritenute)}`);
    }
    h += kv('Addizionali regionale e comunale', eur(A.add));
    if (!A.primoAnno) h += kv(`Acconti del ${y} già pagati`, `− ${eur(A.giaPagati)}`);
    if (A.saldoPagato && A.saldo) h += kv('Saldo già pagato', `− ${eur(A.saldo)}`);
    h += A.ancora < 0 ? kv(`Pagato in più per il ${y}`, eur(-A.ancora), 'big') + sm('Si recupera nella dichiarazione: chiedi al commercialista.') : kv(`Ancora da pagare per il ${y}`, eur(A.ancora), 'big');
    h += sm(`${gs ? 'IRPEF, addizionali e contributi' : 'IRPEF e addizionali'}: il saldo si paga entro il ${dIt2(A.date.saldo)}. L’IRAP i professionisti non la pagano più dal 2022.`);
    h += `<div class="note pvavv">È una stima con le regole del ${y}: verifica con il commercialista.</div></div>`;
    // --- Acconti del y
    const L = A.acconti, daPag = L.filter(a => !a.pagato);
    h += `<div class="card" data-fid="pivaacc" data-sum="${A.primoAnno || !L.length ? 'Nessun acconto' : `${eur(A.giaPagati)} pagati`}"><h3>Acconti del ${y}</h3>`;
    for (const a of L) h += rigaOrd(esc(a.titolo), eur(a.importo), a.tipo === 'add' ? comSotto(a, y) : sottoOrd(a, y), swOrd(a, y));
    if (A.primoAnno) h += '<p class="sm">Primo anno: quest’anno non ci sono acconti da pagare.</p>';
    else if (A.mancano) h += `<p class="sm">Per calcolare gli acconti scrivi l’IRPEF${gs ? ' e il reddito' : ''} del ${y - 1}.</p><div class="acts"><button type="button" class="btn ghost" data-pvvai="dati" data-anno="${y}">Scrivi i dati del ${y - 1}</button></div>`;
    else if (!L.length) h += `<p class="sm">Con i dati del ${y - 1} nel ${y} non ci sono acconti da pagare.</p>`;
    else if (daPag.length) h += sm(`Calcolati dai dati del ${y - 1}. Quando li paghi, tocca l’interruttore.`);
    h += '</div>';
    // --- Acconti per il y+1 (fuori dal totale del y: sono soldi dell'anno dopo)
    h += `<div class="card" data-fid="pivadopo" data-sum="${eur(A.totDopo)}"><h3>Acconti per il ${y + 1}<span class="stima">stima</span></h3>`;
    for (const a of A.dopo) h += rigaOrd(esc(a.titolo), eur(a.importo), { t: `Entro il ${dIt2(a.data)}${a.perc ? ` · ${a.perc}% dei contributi` : ''}${a.tipo === 'add' ? ` · 30% della comunale del ${a.com}` : ''}` });
    if (!A.dopoIrpef.length) h += `<p class="sm">Con questa stima, nel ${y + 1} l’acconto dell’IRPEF non si paga.</p>`;
    if (A.dopoIrpef.length === 2) h += sm('Gli acconti sono in due metà uguali, come per chi ha gli ISA. Se il commercialista ti dice 40% e 60%, cambia solo la divisione: il totale resta questo.'); // 79 · B1 (02)
    h += sm(`Calcolati dalla stima del ${y}. Il ${dIt2(A.date.saldo)} paghi insieme il saldo del ${y} e il 1° acconto: mettili da parte prima.`) + '</div>';
    return h;
  }
  // Scadenze: le voci dell'ordinario che si pagano nell'anno yy (IVA, dichiarazione IVA, saldo e acconti)
  function scadenzeOrd(yy) {
    yy = +yy; const A = ordDi(yy), P0 = ordDi(yy - 1), out = [], mesi = MESI || [];
    if (!A && !P0) return out;
    const titIva = (r, per) => r.tipo === 'acc' ? 'Acconto IVA' : r.tipo === 'res' ? 'IVA rimandata (sotto 100 €)'
      : per === 'mens' ? `IVA di ${mesi[r.n - 1]}${r.tipo === 'saldo' ? ' e saldo' : ''}` : `IVA del ${r.n}° trimestre${r.tipo === 'saldo' ? ' e saldo' : ''}`;
    for (const X of [P0, A]) if (X) for (const r of X.iva.righe) if (r.importo > 0 && r.data.startsWith(String(yy)))
      out.push({ k: `ord|${X.y}|${r.k}`, ord: true, tipo: 'iva', data: r.data, titolo: titIva(r, X.iva.per), importo: r.importo, pagata: r.pagato, segni: [{ dove: 'piva', anno: X.y, k: r.k }] });
    if (P0 && (P0.iva.debito || P0.iva.detraibile)) { const dv = PC().lavorativo(`${yy}-04-30`);
      out.push({ k: `ord|${P0.y}|odich`, ord: true, tipo: 'redditi', data: dv, titolo: 'Dichiarazione IVA', sotto2: 'La manda il commercialista', importo: null, pagata: !!spunte(P0.y).odich, segni: [{ dove: 'piva', anno: P0.y, k: 'odich' }] }); }
    const D = PC().dateImposta(yy), gs = conf().prev !== 'cassa', acc = A ? A.acconti : [];
    const primi = acc.filter(a => a.data === D.saldo && a.tipo !== 'add'), secondi = acc.filter(a => a.data !== D.saldo && a.tipo !== 'add');
    const saldo = P0 && P0.saldo > 0 ? P0.saldo : 0, parti = [...primi.map(a => ({ a, anno: yy }))];
    if (saldo || primi.length) {
      const seg = [...(saldo ? [{ dove: 'piva', anno: yy - 1, k: 'osaldo' }] : []), ...primi.map(a => ({ dove: 'piva', anno: yy, k: a.k }))];
      const pag = (saldo ? P0.saldoPagato : true) && primi.every(a => a.pagato), resta = r2((saldo && !P0.saldoPagato ? saldo : 0) + primi.filter(a => !a.pagato).reduce((t, a) => t + a.importo, 0));
      const tutto = r2(saldo + primi.reduce((t, a) => t + a.importo, 0));
      out.push({ k: `ord|${yy}|saldo`, ord: true, tipo: 'saldo', data: D.saldo, titolo: saldo && primi.length ? `Saldo ${yy - 1} e 1° acconto ${yy}` : saldo ? `Saldo ${yy - 1}` : `1° acconto ${yy}`,
        sotto2: saldo ? (P0.unico ? (gs ? 'IRPEF di tutti i redditi, addizionali e INPS' : 'IRPEF di tutti i redditi e addizionali') : gs ? 'IRPEF, addizionali e INPS' : 'IRPEF e addizionali') : primi.some(a => a.tipo === 'inps') ? 'IRPEF e INPS' : 'IRPEF', importo: pag ? tutto : resta, pagata: pag, segni: seg });
    }
    // 80 · M2 (02): l'acconto della comunale è una riga a sé a giugno, con il suo interruttore
    for (const a of acc.filter(x => x.tipo === 'add')) out.push({ k: `ord|${yy}|${a.k}`, ord: true, tipo: 'saldo', data: a.data, titolo: a.titolo, sotto2: `30% della comunale del ${a.com}`,
      importo: a.importo, pagata: !!a.pagato, segni: [{ dove: 'piva', anno: yy, k: a.k }] });
    if (secondi.length) {
      const pag = secondi.every(a => a.pagato), unico = secondi.length === 1 && secondi[0].k === 'oiu';
      out.push({ k: `ord|${yy}|acconto`, ord: true, tipo: 'acconto', data: D.secondo, titolo: unico ? `Acconto unico ${yy}` : `2° acconto ${yy}`,
        sotto2: secondi.some(a => a.tipo === 'inps') ? (secondi.some(a => a.tipo === 'irpef') ? 'IRPEF e INPS' : 'INPS') : 'IRPEF',
        importo: r2(secondi.filter(a => pag || !a.pagato).reduce((t, a) => t + a.importo, 0)), pagata: pag, segni: secondi.map(a => ({ dove: 'piva', anno: yy, k: a.k })) });
    }
    return out;
  }
  // riga del c. 75 (domanda 40, consiglio C) nelle stime IRPEF: partita IVA accesa e stipendio o pensione nell'app
  const rigaC75 = () => attiva() && (haLavoro() || haPensione()) ? '<p class="muted sm pvc75">Il reddito della partita IVA può ridurre alcune detrazioni dello stipendio: la stima non ne tiene conto.</p>' : '';

  // ---------- Riepilogo: riga sul pulsante «Tasse» (02 §4) ----------
  let rigaTasse0 = null;
  function rigaTasse() {
    const sm = document.querySelector('.subnav button[data-goto="tas"] .tx small'); if (!sm) return; if (rigaTasse0 == null) rigaTasse0 = sm.textContent;
    const c = conf(); if (c.attiva && c.regime === 'ord') { const A = ordDi(cur.slice(0, 4)); sm.textContent = A && A.conIva > 0 ? `Partita IVA: ancora ${eur(A.conIva)} (stima)` : rigaTasse0; return; } // 78 (O4)
    if (!c.attiva || !completa(c)) { sm.textContent = rigaTasse0; return; }
    const S = stimaDi(cur.slice(0, 4)); sm.textContent = S && S.ancora > 0 ? `Partita IVA: ancora ${eur(S.ancora)} (stima)` : 'Partita IVA: acconti pagati (stima)';
  }

  // ---------- progetto: tipo di compenso «Partita IVA» (02 §1.3) ----------
  function infoProgetto() {
    const box = $('pjPivaBox'); if (!box) return; const piva = $('pjCat').value === 'piva';
    const rit = +String($('pjO-ritenuta').value || '0').replace(',', '.') || 0;
    box.innerHTML = !piva ? '' : (rit ? '<p class="sm warn" id="pjPivaRit">⚠ Controlla: con il forfettario di solito il cliente non trattiene la ritenuta.</p>' : '') +
      (attiva() ? '' : '<p class="muted sm" style="margin:6px 0 0">Per vedere la stima accendi la partita IVA.</p><button type="button" class="btn ghost sm pvlnk" id="pjPivaVai">Accendi la partita IVA</button>');
  }

  // ======================= collegamenti =======================
  g.CAT_NOMI_PIVA = true;
  const _render = render;
  render = function () { const r = _render.apply(this, arguments); try { aggiornaSeCambiato(); sommario(); rigaTasse(); } catch (e) { } return r; };
  const _renderTasse = renderTasse;
  renderTasse = function () {
    const r = _renderTasse.apply(this, arguments);
    try { const h = schedeTasse(+cur.slice(0, 4)); if (h) { $('tasList').insertAdjacentHTML('afterbegin', h); foldify($('tasList'), 'tas'); } } catch (e) { console.warn('Soldirini:', e); }
    return r;
  };
  const _openProj = openProj;
  openProj = function () { const r = _openProj.apply(this, arguments); infoProgetto(); return r; };
  function bind() {
    const box = $('pivaBox'); if (!box) return;
    $('foldPiva').addEventListener('toggle', () => { if ($('foldPiva').open) { if (!F) nuovoF(); disegna(); } else { F = null; annoDati = null; } });
    box.addEventListener('click', e => {
      const id = e.target.closest('button')?.id;
      if (id === 'pvAccendi') accendi(); else if (id === 'pvSalva') salva(); else if (id === 'pvSpegni') spegni();
      else if (id === 'pvCollega') scegliProgetti(progetti().filter(p => catOf(p) !== 'piva')).then(() => { const r = $('pvProgetti'); if (r) r.outerHTML = rigaProgetti(); render(); });
      else if (id === 'pvApriPin') { const s = $('sicBox'); if (s) { s.scrollIntoView({ block: 'center' }); (s.querySelector('#pinSet') || s.querySelector('button'))?.focus(); } }
      else if (id === 'pvTuoiDati') { const d = $('accDati'); if (d) { d.open = true; d.scrollIntoView({ block: 'start' }); $('pf-cognome')?.focus(); } }
    });
    box.addEventListener('input', e => { if (F) F._sporco = true; const id = e.target.id; if (errori[id] && ['pvAnno', 'pvVersati', 'pvImpPrec', 'pvRedPrec', 'pvIvaPrec', 'pvPiva', 'pvIban', 'pvCassa'].includes(id)) controllaCampo(id); }); // l'errore va via appena il campo è giusto
    box.addEventListener('change', e => {
      const t = e.target; if (F) F._sporco = true; leggiForm();
      if (t.id === 'pvSan') { const n = $('pvPinNota'); if (n) n.outerHTML = notaPin(F); }
      if (t.name === 'pvEsente') { errori.pvEsente = ''; const p = $('pvEsenteErr'); if (p) p.hidden = true; }
      if (t.id === 'pvRegime' || ['pvPrev', 'pvAliq', 'pvAtt', 'pvAltra', 'pvIvaAliq'].includes(t.name)) { if (t.name === 'pvAtt') errori.pvAtt = ''; if (t.name === 'pvPrev') errori.pvPrev = ''; if (t.name === 'pvAltra') $('pvProposta')?.remove(); if (t.id === 'pvRegime' || t.name !== 'pvAtt') disegna(); else { const p = $('pvAttErr'); if (p) p.hidden = true; } }
    });
    // l'anno cambia solo le parti che dipendono da lui: niente ridisegno di tutto mentre il dito tocca un'altra scelta
    box.addEventListener('focusout', e => { const t = e.target; if (!['pvAnno', 'pvVersati', 'pvImpPrec', 'pvRedPrec', 'pvIvaPrec', 'pvPiva', 'pvIban', 'pvCassa'].includes(t.id)) return;
      const ok = controllaCampo(t.id); leggiForm(); if (t.id === 'pvAnno' && ok) aggiornaParti();
      if (t.id === 'pvIban' && F) { F._ibanAperto = !ok; if (ok && PF().ibanOk(F._iban)) t.value = PF().ibanCorto(F._iban); } });
    // IBAN intero solo mentre si scrive (03 F9: a campo chiuso è accorciato)
    box.addEventListener('focusin', e => { if (e.target.id !== 'pvIban' || !F) return; F._ibanAperto = true; if (e.target.value !== F._iban) e.target.value = F._iban; });
    $('tasList').addEventListener('change', e => { const t = e.target.closest('[data-pvsp]'); if (!t) return; const y = t.dataset.anno; const v = spunte(y);
      if (t.checked) v[t.dataset.pvsp] = true; else delete v[t.dataset.pvsp]; salvaVoce('s' + y, { v }); renderTasse(); const n = $('tasList').querySelector(`[data-pvsp="${t.dataset.pvsp}"]`); if (n) n.focus(); });
    $('tasList').addEventListener('click', e => { const b = e.target.closest('[data-pvvai]'); if (b) vaiImpostazioni(b.dataset.pvvai, b.dataset.anno); });
    $('pjCat').addEventListener('change', () => { infoProgetto(); if ($('pjCat').value === 'piva') $('pjCatInfo').textContent = CAT_INFO.piva; });
    $('pjO-ritenuta').addEventListener('input', infoProgetto);
    $('pjModal').addEventListener('click', e => { if (e.target.id === 'pjPivaVai') vaiImpostazioni(); });
  }
  bind(); sommario();
  g.Piva = { unicoAltro, conf, attiva, completa, stimaDi, ordDi, scadenzeOrd, incassi, redditoDipPrima, rigaC75, spunte, salvaSpunte: (y, v) => salvaVoce('s' + y, { v }), vaiImpostazioni, leggiImporto, accendiDaPrimo: () => { const c = conf(); if (!c.attiva) { c.attiva = true; P().conf = Object.assign({}, c, { updatedAt: Date.now() }); } } };
})(window);
