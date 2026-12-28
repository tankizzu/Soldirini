'use strict';
// ================= Soldirini 45 · F1: regole della copia di sicurezza, senza schermate =================
// Le regole di copia.js che non dipendono da pagina, dati dell'app, file o cifratura, spostate qui così come sono: costanti del
// formato (FORMATO 1, PBKDF2-SHA-256 600.000 iterazioni, AES-GCM 256), controllo della password (D-059, V3), pulizia dei dati di un
// file «non fidato» (V5-V8), file attesi, voci tolte da «Sostituisci tutto» che restano come cancellate, conteggi. L'ora e i dati
// vuoti arrivano come argomenti. Le usa copia.js nel sito e le userà l'app nativa (piano F1 §2.1). La cifratura e lo zip restano
// in copia.js (WebCrypto e JSZip): per l'app vanno scelti con 03.
(function (g) {
  const FORMATO = 1, ITER = 600000, ITER_MAX = 5000000, MAX_FILE = 200 * 1024 * 1024, MAX_ESTRATTO = 500 * 1024 * 1024, GG = 864e5;
  const VIETATI = new Set(['__proto__', 'constructor', 'prototype']);
  // parti conosciute di DB.data (V6): le altre si scartano
  const RACCOLTE = ['pagamenti', 'progetti', 'eventi', 'mesi', 'files', 'cu', 'lavori', 'turni', 'buste', 'cedolini', 'spesePers', 'risparmi', 'fondi', 'fissi', 'entrate', 'gcal', 'bancaImpronte', 'entrateExtra', 'daConfermare', 'scelte', 'stimeSpese', 'speseMesi', 'bancaPeriodi', 'piva', 'fatture', 'clienti', 'entrateFisse', 'scadenze', 'case', 'spesePiva']; // 77 (O3): spese dell'attività; voce 6: case (affitto e IMU); voce 5: scadenze (bollo e segni «Fatto»); voce 4: assegno unico; 24c.43 (D-188 n. 14): stime, mesi completi, periodi delle liste; 24c.20 (D-180): scelte proprie; 24c.12 (P1 di 03): impronte dei movimenti della banca; 24c.13 (D-074, D-165)
  const OGGETTI = ['impost', 'profilo', 'root', 'pensione'];
  // raccolte in cui chi legge salta già le voci "deleted": qui una voce tolta da "Sostituisci tutto" resta come cancellata
  // (domanda 1 di 03, consiglio). Pagamenti, entrate, mesi e file di Drive non hanno questo segno: lì la voce si toglie e basta.
  const CON_CANCELLATE = ['eventi', 'progetti', 'lavori', 'turni', 'buste', 'cedolini', 'fissi', 'spesePers', 'cu', 'fondi', 'risparmi', 'bancaImpronte', 'entrateExtra', 'daConfermare', 'scelte', 'fatture', 'clienti', 'entrateFisse', 'scadenze', 'case', 'spesePiva'];
  const TIPI = { 'application/pdf': [0x25, 0x50, 0x44, 0x46], 'image/jpeg': [0xff, 0xd8, 0xff], 'image/png': [0x89, 0x50, 0x4e, 0x47] };
  const piano = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const parseSicuro = t => JSON.parse(t, (k, v) => VIETATI.has(k) ? undefined : v);
  const haChiave = (o, k) => piano(o) && Object.prototype.hasOwnProperty.call(o, k);
  const vive = x => Object.values(x || {}).filter(v => piano(v) && !v.deleted);
  // errore con il tipo del messaggio (MSG di copia.js): copia.js lo trasforma nel suo errore per l'utente
  const errore = t => Object.assign(new Error(t), { tipo: t });

  // ---------- conteggi (21b, 21c, 22): sempre ricalcolati dai dati, mai presi dal file ----------
  function conteggi(d) {
    const ev = vive(d.eventi), date = ev.map(e => e.data).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x || '')).sort();
    return { att: ev.length, dal: date[0] || '', al: date[date.length - 1] || '', prog: vive(d.progetti).length, lav: vive(d.lavori).length,
      buste: vive(d.buste).length, ced: vive(d.cedolini).length, fissi: vive(d.fissi).length, spese: vive(d.spesePers).length, extra: vive(d.entrateExtra).length };
  }
  // ---------- password (D-059, ritocco B di 03, V3) ----------
  function controllaPassword(p) {
    if ([...p].length < 8) return 'corta';
    const c = [...p.toLowerCase()];
    if (c.every(x => x === c[0])) return 'facile';
    const cod = c.map(x => x.codePointAt(0)), passo = cod[1] - cod[0];
    if ((passo === 1 || passo === -1) && (/^[0-9]+$/.test(p) || /^[a-z]+$/i.test(p)) && cod.every((x, i) => !i || x - cod[i - 1] === passo)) return 'facile';
    return '';
  }
  // assegno unico: la voce ripulita, oppure null se non è leggibile (chi aggiunge un tipo aggiunge qui i suoi campi)
  const meseOk = x => typeof x === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(x);
  function entrataFissa(id, v) {
    const t = x => (Number.isFinite(+x) ? +x : 0);
    const mt = v.tipo === 'mantenimento' && !!g.MantCalc && g.MantCalc.ID_OK.test(id); // 74 (voce 9, MA-3 di 03)
    if (!(v.tipo === 'assegno' && id === 'assegno') && !mt) return null;
    if (v.deleted) return { id, tipo: v.tipo, deleted: true, updatedAt: t(v.updatedAt) };
    const importi = (Array.isArray(v.importi) ? v.importi : []).filter(x => piano(x) && meseOk(x.dal) && typeof x.imp === 'number' && x.imp >= 0 && x.imp < 1e6)
      .map(x => ({ dal: x.dal, imp: x.imp })).slice(-120);
    if (!importi.length) return null;
    return Object.assign({ id, tipo: v.tipo, importi, created: t(v.created), updatedAt: t(v.updatedAt) }, meseOk(v.al) ? { al: v.al } : {}, mt && g.MantCalc.pulito(v.mant) ? { mant: g.MantCalc.pulito(v.mant) } : {});
  }
  // ora = l'ora di adesso in millisecondi, da chi chiama; vuoti() = i dati vuoti dell'app (emptyData)
  function pulisci(o, ora, vuoti) {
    if (!piano(o)) throw errore('rovinato');
    const lim = ora;
    const fix = v => { if (v.updatedAt != null && !(+v.updatedAt <= lim)) v.updatedAt = Number.isFinite(+v.updatedAt) ? ora : 0; return v; };
    const d = vuoti();
    for (const k of RACCOLTE) {
      if (o[k] == null) continue; if (!piano(o[k])) throw errore('rovinato');
      const m = {};
      for (const [id, v] of Object.entries(o[k])) {
        if (VIETATI.has(id) || !piano(v)) continue;
        if (k === 'eventi' && !v.deleted && (typeof v.data !== 'string' || typeof v.pid !== 'string')) continue;
        // impronte: solo codici SHA-256 (64 caratteri 0-9a-f) con {updatedAt} ed eventualmente deleted, niente altro
        if (k === 'bancaImpronte') { if (!/^[0-9a-f]{64}$/.test(id)) continue; m[id] = fix({ updatedAt: Number.isFinite(+v.updatedAt) ? +v.updatedAt : 0, ...(v.deleted ? { deleted: true } : {}) }); continue; }
        // voce 4 (AU-1 di 03): importi del mese; solo i campi conosciuti, al massimo 120 importi
        if (k === 'entrateFisse') { const x = entrataFissa(id, v); if (x) m[id] = fix(x); continue; }
        // voce 5 (03 SC-5): solo le scadenze scritte come le scrive l'app; senza scadcalc.js non entrano
        if (k === 'scadenze') { const s = g.ScadCalc ? g.ScadCalc.valida(id, v) : null; if (s) m[id] = fix(s); continue; }
        // 75 (voce 6): di una casa solo nome, affitto e IMU come li scrive l'app; senza casacalc.js non entrano
        if (k === 'case') { const c = g.CasaCalc ? g.CasaCalc.pulita(id, v) : null; if (c) m[id] = fix(c); continue; }
        // 77 (O3, 03 PO-2): delle spese dell'attività solo i campi conosciuti; senza pivaordcalc.js non entrano
        if (k === 'spesePiva') { const x = g.PivaOrdCalc ? g.PivaOrdCalc.spesaPulita(id, v) : null; if (x) m[id] = fix(x); continue; }
        // 74 (MA-3): del mantenimento solo per chi è, la parte del coniuge e il sì o no del documento, sulla sua uscita o entrata
        if ((k === 'fissi' || k === 'entrateExtra') && v.mant !== undefined) { const x = (v.cat || v.tipo) === 'mantenimento' && g.MantCalc ? g.MantCalc.pulito(v.mant) : null; if (x) v.mant = x; else delete v.mant; }
        m[id] = fix(v);
      }
      d[k] = m;
    }
    for (const k of OGGETTI) {
      if (o[k] === null && k === 'root') { d.root = null; continue; }
      if (o[k] == null) continue; if (!piano(o[k])) throw errore('rovinato');
      d[k] = fix(o[k]);
    }
    if (d.impost.soglie != null && !Array.isArray(d.impost.soglie)) d.impost.soglie = null;
    // 82: le coppie dette «due incassi diversi» (progetto|mese|fattura), solo testi in quel formato
    if (d.impost.doppiNo != null) d.impost.doppiNo = (Array.isArray(d.impost.doppiNo) ? d.impost.doppiNo : []).filter(k => typeof k === 'string' && /^[\w-]{1,60}\|\d{4}-\d{2}\|[\w-]{1,200}$/.test(k)).slice(-200);
    // 70 (voce 7): del fondo pensione la risposta conosciuta e un importo, niente testo libero
    if (piano(d.fondi)) for (const f of Object.values(d.fondi)) {
      if (!piano(f)) continue;
      if (f.come != null && !['busta', 'solo', 'misto', ''].includes(f.come)) delete f.come;
      if (f.fuori != null && !/^[\d.,\s€]{0,20}$/.test(String(f.fuori))) delete f.fuori;
    }
    // 69 (03 D12-1): altre spese da detrarre, solo tipi, importi e scelte conosciuti; figli da 0 a 20; disabilità sì o no
    if (piano(d.impost.tasse)) for (const T of Object.values(d.impost.tasse)) {
      if (!piano(T)) continue;
      if (T.altre != null) T.altre = (Array.isArray(T.altre) && g.TasseCalc ? T.altre : []).map(e => g.TasseCalc.altraPulita(e)).filter(e => e && e.id).slice(0, 100);
      if (T.colf != null) { const c = g.TasseCalc ? g.TasseCalc.colfPulita(T.colf) : null; if (c) T.colf = c; else delete T.colf; } // 72 (03 CB-5): due sì e tre importi, niente altro
      if (T.mant !== undefined) { const x = g.MantCalc ? g.MantCalc.manoPulita(T.mant) : null; if (x) T.mant = x; else delete T.mant; } // 74 (MA-3): due totali
      if (T.cedPag != null) { const c = g.importoUscita(T.cedPag); if (c > 0) T.cedPag = c; else delete T.cedPag; } // 75: acconti della cedolare già pagati, un importo
      if (T.addCom != null) { const c = g.TasseCalc ? g.TasseCalc.addComPulita(T.addCom) : null; if (c != null && typeof T.addCom === 'number') T.addCom = c; else delete T.addCom; } // 80 (03): numero finito 0-3,33
      if (T.figliCarico != null && !(Number.isInteger(T.figliCarico) && T.figliCarico >= 0 && T.figliCarico <= 20)) delete T.figliCarico;
      if (T.figliDis != null && typeof T.figliDis !== 'boolean') delete T.figliDis;
    }
    // 73 (03 BC-2): bonus casa a rate, solo tipo, rata e anni conosciuti, al massimo 50
    if (d.impost.bonusCasa != null) d.impost.bonusCasa = (Array.isArray(d.impost.bonusCasa) && g.TasseCalc ? d.impost.bonusCasa : []).map(b => g.TasseCalc.casaPulita(b)).filter(b => b && b.id).slice(0, 50);
    // O2 (03 O2-1): dell'ordinario solo le scelte conosciute; il resto torna al valore di base di piva.js
    const pc = piano(d.piva) && piano(d.piva.conf) ? d.piva.conf : null;
    // 78 (O4, come O2-1): l'IVA dell'anno prima scritta nelle Impostazioni, solo un importo valido
    if (piano(d.piva)) for (const [k, v] of Object.entries(d.piva)) if (/^y\d{4}$/.test(k) && piano(v) && v.ivaPrec != null && !(typeof v.ivaPrec === 'number' && Number.isFinite(v.ivaPrec) && v.ivaPrec >= 0 && v.ivaPrec < 1e7)) delete v.ivaPrec;
    if (pc) {
      if (pc.ivaPer != null && !['tri', 'mens'].includes(pc.ivaPer)) delete pc.ivaPer;
      if (pc.ivaAliq != null && ![22, 10, 5, 4, 'es'].includes(pc.ivaAliq)) delete pc.ivaAliq;
      if (pc.esente != null && !['', 'n18', 'n20'].includes(pc.esente)) delete pc.esente;
      if (pc.ritenuta != null && typeof pc.ritenuta !== 'boolean') delete pc.ritenuta;
      if (pc.cassaAnno !== undefined && pc.cassaAnno !== null && !(typeof pc.cassaAnno === 'number' && Number.isFinite(pc.cassaAnno) && pc.cassaAnno >= 0 && pc.cassaAnno < 1e7)) delete pc.cassaAnno;
    }
    if (Array.isArray(o.storico)) d.storico = o.storico.filter(x => piano(x) && typeof x.id === 'string' && Number.isFinite(+x.t)).slice(-400);
    return d;
  }
  // v27: fattura salvata (non bozza, non cancellata) che ha il suo PDF
  const fatturaConPdf = (d, id) => haChiave(d.fatture, id) && piano(d.fatture[id]) && !d.fatture[id].deleted && ['emessa', 'pagata', 'scartata'].includes(d.fatture[id].stato);
  const MAX_PDF = 5 * 1024 * 1024;
  // v28: fattura salvata con un file allegato (allegata, o copia di cortesia con l'XML)
  const TIPI_ALL = { 'application/xml': 'xml', 'application/pkcs7-mime': 'p7m', 'application/pdf': 'pdf' };
  const fatturaConFile = (d, id) => fatturaConPdf(d, id) && piano(d.fatture[id].allegato) && Object.values(TIPI_ALL).includes(d.fatture[id].allegato.tipo);
  // V8: solo i file di buste, cedolini e contratti presenti nei dati e ancora da caricare; v27: i PDF delle fatture salvate
  function fileAtteso(d, k) {
    let m;
    if ((m = /^fatt\|(.+)$/.exec(k))) return fatturaConPdf(d, m[1]);
    if ((m = /^fattx\|(.+)$/.exec(k))) return fatturaConFile(d, m[1]);
    if ((m = /^ced\|(\d{4}-\d{2})$/.exec(k))) return haChiave(d.cedolini, m[1]) && !d.cedolini[m[1]].deleted && !!d.cedolini[m[1]].daCaricare;
    if ((m = /^contr\|(.+)$/.exec(k))) return haChiave(d.lavori, m[1]) && !d.lavori[m[1]].deleted && !!(d.lavori[m[1]].contrattoFile && d.lavori[m[1]].contrattoFile.daCaricare);
    if (/^[^|]+\|\d{4}-\d{2}$/.test(k)) return haChiave(d.buste, k) && !d.buste[k].deleted && !!d.buste[k].daCaricare;
    return false;
  }
  // le voci che c'erano e che nei dati nuovi non ci sono restano come cancellate (domanda 1 di 03, consiglio: provvisorio)
  function conCancellate(nuovi, vecchi, ora) {
    const o = Object.assign({}, nuovi);
    for (const k of CON_CANCELLATE) {
      const v = (vecchi && vecchi[k]) || {}; let m = null;
      for (const [id, x] of Object.entries(v)) {
        if (VIETATI.has(id) || !piano(x) || x.deleted || haChiave(o[k], id)) continue;
        m = m || Object.assign({}, o[k] || {});
        if (k === 'spesePiva') { m[id] = { id, deleted: true, updatedAt: ora }; continue; } // 03 PO-5: solo il segno, senza descrizione né importi
        m[id] = Object.assign({}, x, { deleted: true, updatedAt: ora });
        delete m[id].deletedAt; // non finisce nel cestino: è una voce tolta dalla sostituzione
      }
      if (m) o[k] = m;
    }
    return o;
  }
  g.CopiaCalc = { FORMATO, ITER, ITER_MAX, MAX_FILE, MAX_ESTRATTO, GG, VIETATI, RACCOLTE, OGGETTI, CON_CANCELLATE, TIPI, TIPI_ALL, MAX_PDF,
    piano, parseSicuro, haChiave, vive, conteggi, controllaPassword, pulisci, fatturaConPdf, fatturaConFile, fileAtteso, conCancellate };
})(typeof window !== 'undefined' ? window : globalThis);
