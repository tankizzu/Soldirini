'use strict';
// ================= P3 Partita IVA (v28) · «Allega una fattura»: fatture fatte con un altro programma (XML, .xml.p7m, PDF) =================
// Disegno e testi: consegne/02-piva-p3-t95.md (§1-§6, P3-1…P3-18, errori E1-E14) e il mockup 02-mockup-piva-p3-t95.html;
// regole e casi: consegne/04-piva-p3-regole-t95.md (§1, XI1-XI30d); sicurezza: consegne/03-piva-p3-t95.md (X1-X17, XA1-XA12, §G).
// Lettura in fattxml.js e p7m.js; dati in fatture.js; file su Drive e nella coda in fattpdf.js; dettaglio in fattnuova.js.
// Niente si salva senza [Salva nell'archivio]; dopo un rifiuto o «Annulla» non resta niente (XA11): né dati, né file, né coda.
(function (g) {
  const FC = () => g.FattCalc, FX = () => g.Fatture, FP = () => g.FattPdf;
  const gm = d => FX().gm(d);
  const ACCEPT = '.xml,.p7m,.pdf,application/pdf,text/xml,application/xml,application/pkcs7-mime';
  // errori del file (02 t95 §4): sotto il pulsante, --err, role=alert, terza persona, con il rimedio
  const ERR = {
    E1: 'Questo file non è una fattura elettronica né un PDF. Scegli il file .xml, .xml.p7m o .pdf della fattura.',
    E2: 'Soldirini non apre i file .zip. Estrai il file della fattura con l’app File del telefono e sceglilo.',
    E3: 'Il file è più grande di 5 MB, il massimo di una fattura elettronica. Controlla di aver scelto il file giusto.',
    E4: 'Il PDF è più grande di 5 MB. Scarica dal tuo programma il PDF della sola fattura e riprova.',
    E5: 'Il file contiene più di 50 fatture. Scarica dal tuo programma una fattura alla volta.',
    E6: 'Questa fattura ha più di 500 righe, troppe per leggerla. Puoi scrivere tu i dati.',
    E7: 'Soldirini non riesce a leggere questo file. Puoi scrivere tu i dati.',
    E8: 'Soldirini non riesce ad aprire questo file firmato. Scegli il file .xml della stessa fattura, se il tuo programma lo dà, oppure scrivi tu i dati.',
    E9: 'Questo file non sembra un PDF: forse è rovinato. Scaricalo di nuovo dal tuo programma e riprova.',
    E10: 'Questa fattura non è in euro: non si può importare. Puoi scrivere tu i dati, con gli importi in euro.',
    E11: 'Questa fattura non è stata emessa con la tua partita IVA: non si può importare. Se è la fattura di un fornitore, conservala: serve per legge, ma non cambia i calcoli di Soldirini.',
    E12: 'Questo tipo di documento non si può importare: non porta soldi in entrata.',
    E13: 'Il totale di questa fattura è zero o meno: non porta soldi in entrata, quindi non si può importare.',
    E14: 'Per controllare che la fattura sia tua serve la tua partita IVA.',
    EG: 'Il file è troppo grande o contiene troppe fatture.' // 03 t95 XA2 (oltre 200.000 elementi): testo di 03, non nell'elenco di 02
  };
  const SCRIVI = ['E6', 'E7', 'E8', 'E10'];
  const NON_NOTA = 'Questo file non è una nota di credito: scegli il file della nota.';
  // E1-E14 nella riga della fattura di un lotto: senza «Puoi scrivere tu i dati» (02 t95 §2.1)
  // motivo breve nella riga «La fattura {i} di {N} non si può importare: {motivo}.» (02 t95 P3-7); testi da confermare con 02
  const MOTIVO = { E6: 'ha più di 500 righe', E7: 'Soldirini non riesce a leggerla', E10: 'non è in euro', E11: 'non è stata emessa con la tua partita IVA', E12: 'non porta soldi in entrata', E13: 'il totale è zero o meno' };
  const motivo = c => MOTIVO[c] || MOTIVO.E7;
  const RITENUTA = v => `⚠ In questa fattura il cliente ha trattenuto una ritenuta d’acconto di ${eur(v)}. Con il regime forfettario di solito non si applica: chiedi al cliente la certificazione della ritenuta (di solito la CU) e al commercialista come recuperarla.`;
  const CONTRIBUTI = (v, f) => `⚠ In questa fattura il cliente ha trattenuto ${eur(v)} di contributi ${f}. Se non sai come contano, chiedi al commercialista.`;
  const SANITARI = 'Questa fattura elettronica è intestata a una persona. Per le prestazioni sanitarie alle persone la fattura elettronica non va fatta: se è una prestazione sanitaria, chiedi al commercialista come sistemarla.';
  const REGIME = 'In questa fattura il regime non è quello forfettario: controlla con il commercialista.';
  // O2 (prototipo di 02): profilo dell'ordinario
  const REGIME_ORD = '⚠ Questa fattura è del regime forfettario (RF19), ma in Impostazioni la tua partita IVA è nell’ordinario. Se hai cambiato regime quest’anno va bene così. Se no, controlla le Impostazioni o chiedi al commercialista.';
  const RICEVUTO_ORD = 'Quello che è arrivato in banca.';
  const ordP = () => !!(g.Piva && g.Piva.conf().regime === 'ord');
  const CONTROLLA = '⚠ Controlla: nel file questo valore non si legge. Scrivilo tu.';
  const GRIGIA_TOT = 'Si salva il numero qui sopra. Se non è quello giusto, correggilo prima di salvare.';
  const RICEVUTO_NOTA = 'Totale meno ritenuta: sono i soldi arrivati. Contano nei soldi del mese; nella stima delle tasse conta il totale.';
  // O2: nell'ordinario la ritenuta è normale (sta già nei totali): l'avviso «Con il regime forfettario…» solo nel forfettario
  const avvisiTrattenute = L => (L || []).filter(r => !(ordP() && (r.tipo === 'RT01' || r.tipo === 'RT02'))).map(r => `<div class="note fzrit" role="note">${esc(r.tipo === 'RT01' || r.tipo === 'RT02' ? RITENUTA(r.importo) : CONTRIBUTI(r.importo, g.FattXml.FONDI[r.tipo]))}</div>`).join('');
  const etTratt = r => r.tipo === 'RT01' || r.tipo === 'RT02' ? (ordP() ? 'Ritenuta d’acconto' : 'Ritenuta d’acconto trattenuta dal cliente') : `Contributi ${g.FattXml.FONDI[r.tipo]} trattenuti dal cliente`;

  // ---------- dati dell'utente ----------
  const fatt = () => Object.assign({ piva: '', iban: '' }, (D().piva || {}).fatt || {});
  const pivaUtente = () => { const v = String(fatt().piva || ''); return FC().pivaOk(v) ? v : ''; };
  const sanitaria = () => !!(g.Piva && g.Piva.conf && g.Piva.conf().sanitaria === true); // l'interruttore arriva con P5 (04 t95 XI7)
  const kb = n => n < 1024 * 1024 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toLocaleString('it-IT', { maximumFractionDigits: 1 }) + ' MB';
  const mime = t => t === 'pdf' ? 'application/pdf' : t === 'p7m' ? 'application/pkcs7-mime' : 'application/xml';
  const ext = t => t === 'pdf' ? 'pdf' : t === 'p7m' ? 'xml.p7m' : 'xml';
  // «Fattura 13-2026.xml» (03 XH13); un numero che finisce già con l'anno («13/2026», «FPR 13/2026») non lo ripete
  // P5: la nota «Nota di credito 5-2026.xml» (06 §2.7, 03 t98 Z21)
  const nomeStd = (num, anno, t, pre = 'Fattura') => { const n = FC().numeroAll(num) || 'senza-numero'; return `${pre} ${n.endsWith('-' + anno) ? n : `${n}-${anno}`}.${ext(t)}`; };
  // importi scritti: «1000», «1000,50», «1.000,50», anche negativi per le righe (sconti); fino a 8 decimali per prezzi e quantità
  function leggiNum(s, dec = 2, neg = false) {
    s = String(s ?? '').replace(/[€\s]/g, ''); if (!s) return null;
    const re = neg ? /^-?(\d{1,3}(\.\d{3})+|\d{1,11})(,\d+)?$|^-?\d{1,11}\.\d+$/ : /^(\d{1,3}(\.\d{3})+|\d{1,11})(,\d+)?$|^\d{1,11}\.\d+$/;
    if (!re.test(s)) return NaN;
    const v = /,/.test(s) || /^-?\d{1,3}(\.\d{3})+$/.test(s) ? +s.replace(/\./g, '').replace(',', '.') : +s;
    const d = (String(v).split('.')[1] || '').length; return d > dec ? NaN : v;
  }
  const mostra = (v, max = 2) => v == null || v === '' || !Number.isFinite(+v) ? '' : (+v).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: max, useGrouping: 'always' });

  // ======================= pagina Fatture: pulsante, riga, errori del file (02 t95 §1, §4) =======================
  let ERRF = null;      // {cod} errore del file sotto il pulsante (resta finché non si sceglie un altro file)
  let ATTESA = null;    // E14: il file letto aspetta la partita IVA dell'utente
  let PER = null;       // per cosa si sceglie il file: {aCopia: id} · {daPF: id} · {corregge: id} · {pdfPer: true} (dati a mano)
  let LENTO = false;
  const pulsante = () => `<button type="button" class="btn ghost" data-faallega="" id="faAllegaBtn"${LENTO ? ' disabled' : ''}>${LENTO ? 'Lettura del file…' : '📂 Allega una fattura'}</button>`;
  function sottoPulsante() {
    let h = '<p class="sm muted faallnota">File XML della fattura elettronica (anche firmato .p7m) o PDF.</p>';
    if (ATTESA) h += `<div class="fzerr" role="alert"><p class="sm err-t">${esc(ERR.E14)}</p><label for="fzPivaU">Numero di partita IVA</label><input id="fzPivaU" inputmode="numeric" maxlength="11" autocomplete="off" aria-describedby="fzPivaUErr fzPivaUNota"><p class="sm err pverr" id="fzPivaUErr" role="alert" hidden></p><p class="sm muted" id="fzPivaUNota" style="margin:2px 0 0">Si salva anche in Impostazioni.</p></div>`;
    else if (ERRF) h += `<div class="fzerr" id="fzErr" role="alert"><p class="sm err-t">${esc(ERR[ERRF.cod] || ERR.E7)}</p>${SCRIVI.includes(ERRF.cod) ? '<button type="button" class="btn ghost sm" data-fzscrivi="">Scrivi tu i dati</button>' : ''}</div>`;
    return h;
  }
  const ridisegnaPagina = () => { if (typeof tab !== 'undefined' && tab === 'fat') FX().renderPagina(); };
  // il selettore di file (uno solo, nascosto). accept aiuta a scegliere, non è un controllo (XA1)
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = ACCEPT; inp.id = 'fzFile'; inp.hidden = true; inp.setAttribute('aria-hidden', 'true'); document.body.appendChild(inp);
  function scegli(per) { PER = per || null; inp.value = ''; inp.click(); }
  inp.addEventListener('change', async () => {
    const file = inp.files && inp.files[0]; inp.value = ''; // XA11: nessun riferimento al file nel campo
    if (!file) return;
    const per = PER; PER = null; ERRF = null; ATTESA = null;
    const t0 = setTimeout(() => { LENTO = true; ridisegnaPagina(); }, 300);
    let r = null, cod = null;
    try { r = await leggi(file); } catch (e) { cod = e instanceof g.FattXml.Rifiuto ? e.cod : 'E7'; if (!(e instanceof g.FattXml.Rifiuto)) console.warn('Soldirini: lettura del file', e && e.name); }
    clearTimeout(t0); LENTO = false;
    if (cod) return errore(cod, per);
    if (r === 'E14') return ridisegnaPagina();
    dopoLettura(r, per);
  });
  function errore(cod, per) {
    if (per && (per.aCopia || per.notaPer)) { toastErr(cod); return; } // dal dettaglio: il messaggio nella pagina che si vede
    ERRF = { cod }; if (typeof tab !== 'undefined' && tab !== 'fat' && FX().apriPagina) { FX().apriPagina(); ERRF = { cod }; }
    if (g.FattNuova && $('faModal') && !$('faModal').hidden) g.FattNuova.chiudi();
    ridisegnaPagina(); requestAnimationFrame(() => $('fzErr')?.scrollIntoView({ block: 'center' }));
  }
  const toastErr = cod => toast(ERR[cod] || ERR.E7, 'err');
  // XA2: dimensioni prima di leggere i byte; poi il tipo dai primi byte (XA1)
  async function leggi(file) {
    const testa = new Uint8Array(await file.slice(0, 16).arrayBuffer()), t = g.FattXml.tipoTesta(testa);
    if (file.size > g.FattXml.MB5) throw new g.FattXml.Rifiuto(t === 'pdf' ? 'E4' : t === 'zip' ? 'E2' : t === 'altro' ? (/\.pdf$/i.test(file.name) ? 'E4' : 'E3') : 'E3');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const opz = { piva: pivaUtente(), oggi: today(), sanitaria: sanitaria(), regime: ordP() ? 'ord' : 'forf' };
    if (!opz.piva && t !== 'pdf' && t !== 'zip' && t !== 'altro') { ATTESA = { nome: file.name, size: file.size, bytes }; ERRF = null; return 'E14'; }
    const r = g.FattXml.leggiFile(bytes, opz, file.name);
    return Object.assign(r, { nome: file.name, size: file.size });
  }
  // E14: con la partita IVA giusta si salva in «Per le fatture» e il file si legge da solo
  document.addEventListener('input', e => {
    if (e.target.id !== 'fzPivaU' || !ATTESA) return; const v = e.target.value.replace(/\s/g, '');
    const p = $('fzPivaUErr'); if (v.length < 11) { if (p) p.hidden = true; return; }
    const err = !/^\d{11}$/.test(v) ? 'La partita IVA ha 11 cifre.' : FC().pivaOk(v) ? '' : 'Controlla la partita IVA: l’ultima cifra non torna.';
    if (err) { if (p) { p.textContent = err; p.hidden = false; } e.target.setAttribute('aria-invalid', 'true'); return; }
    const P = D().piva || (D().piva = {}); P.fatt = Object.assign({}, fatt(), { piva: v, updatedAt: Date.now() }); changed();
    const a = ATTESA; ATTESA = null;
    let r = null, cod = null;
    try { r = Object.assign(g.FattXml.leggiFile(a.bytes, { piva: v, oggi: today(), sanitaria: sanitaria(), regime: ordP() ? 'ord' : 'forf' }, a.nome), { nome: a.nome, size: a.size }); } catch (x) { cod = x instanceof g.FattXml.Rifiuto ? x.cod : 'E7'; }
    if (cod) return errore(cod, null);
    ridisegnaPagina(); dopoLettura(r, null);
  });

  // ======================= dopo la lettura: finestra, lotto, copia di cortesia (02 t95 §2, §5.2) =======================
  function dopoLettura(r, per) {
    ERRF = null; ridisegnaPagina();
    const file = { tipo: r.tipo, nome: r.nome, size: r.size, bytes: r.bytes };
    // P5: la nota di credito (TD04, o un PDF scelto da «Allega la nota di credito») va nella sua finestra (fattnota.js)
    if (per && per.notaPer) {
      if (r.tipo === 'pdf') return g.FattNota.apriImport({ file, dati: null, per });
      const L0 = r.letti.fatture, k = L0.findIndex(x => x.ok);
      if (k < 0) return toastErr(L0[0].err);
      if (!L0[k].dati.nota) return toast(NON_NOTA, 'err');
      return g.FattNota.apriImport({ file, dati: L0[k].dati, per });
    }
    if (r.tipo !== 'pdf') {
      const L0 = r.letti.fatture;
      // un file con una sola nota: «Nota di credito da importare»; in un lotto le note non si importano (E12, come prima)
      if (L0.length === 1 && L0[0].ok && L0[0].dati.nota && !(per && (per.aCopia || per.daPF || per.corregge))) return g.FattNota.apriImport({ file, dati: L0[0].dati, per: per || {} });
      for (const x of L0) if (x.ok && x.dati.nota) { x.ok = false; x.err = 'E12'; delete x.dati; }
    }
    if (r.tipo === 'pdf') {
      if (per && per.aCopia) return toastErr('E1');
      if (per && per.pdfPer && X && X.modo === 'mano') { X.file = file; X.sporco = true; disegna(); return; }
      return apri({ modo: 'pdf', file, per });
    }
    const L = r.letti.fatture;
    if (per && per.aCopia) { const i = L.findIndex(x => x.ok); if (i < 0) return toastErr(L[0].err); return allegaACopia(per.aCopia, file, L[i].dati); }
    if (L.length === 1 && !L[0].ok) return errore(L[0].err, per);
    if (!L.some(x => x.ok)) return errore(L[0].err, per);
    apri({ modo: 'xml', file, per, lotto: L.length > 1 ? { L, i: -1, salvate: 0 } : null, dati: L.length === 1 ? L[0].dati : null });
  }

  // ======================= finestra «Fattura da importare» / «Fattura da allegare» =======================
  document.body.insertAdjacentHTML('beforeend', '<div class="modal" id="fzModal" hidden><div class="sheet fasheet" role="dialog" aria-modal="true" aria-labelledby="fzTitle"><div class="sheethead"><h2 id="fzTitle">Fattura da importare</h2><button type="button" class="x" id="fzClose" aria-label="Chiudi">×</button></div><div id="fzBody"></div></div></div>');
  let X = null;
  const apriModal = () => { $('fzModal').hidden = false; document.body.classList.add('noscroll'); $('fzModal').querySelector('.sheet').scrollTop = 0; };
  function chiudi() { $('fzModal').hidden = true; X = null; if ($('faModal').hidden && $('pjModal').hidden && $('evModal').hidden && $('clModal').hidden) document.body.classList.remove('noscroll'); }
  const clienteUguale = c => FX().clienti().find(x => (c.piva && x.piva === c.piva) || (c.cf && x.cf === c.cf && !c.piva) || (c.tipo === 'estero' && c.ivaEstero && x.ivaEstero === c.ivaEstero)) || null;

  // o = {modo:'xml'|'pdf'|'mano', file, dati, lotto, per, base}
  function apri(o) {
    if (o.lotto) { o.lotto.i = o.lotto.L.findIndex(x => x.ok); o.dati = o.lotto.L[o.lotto.i].dati; }
    const per = o.per || {}, P = per.daPF ? FX().fattura(per.daPF) : null, B = per.corregge ? FX().fattura(per.corregge) : null;
    X = { modo: o.modo, file: o.modo === 'mano' ? null : o.file, lotto: o.lotto || null, daPF: P ? P.id : null, corregge: B ? B.id : null, err: {}, sporco: false, picker: false, cerca: '' };
    if (o.modo === 'xml') caricaDati(o.dati);
    else {
      const b = B && FX().allegata(B) ? B : null;
      Object.assign(X, { numero: b ? b.numTesto : '', data: b ? b.data : '', cid: b ? b.cliente.id : '', clienteCopia: b ? b.cliente : null, totale: b ? mostra(b.totali.totale) : '',
        rivalsa: b && b.totali.rivalsa ? mostra(b.totali.rivalsa) : '', bollo: b ? b.totali.bolloDaVersare > 0 : false, ritenuta: b && b.totali.ritenuta ? mostra(b.totali.ritenuta) : '',
        ricevuto: b && b.totali.ritenuta ? mostra(b.totali.ricevuto) : '', ricMano: !!(b && b.totali.ritenuta), pid: b ? b.pid : '', mesi: new Set(b ? b.mesi : []), tieni: b ? b.allegato : null });
    }
    if (B && o.modo !== 'xml') { X.numero = B.numTesto || String(B.numero); X.data = B.data; } // con un XML corretto si controllano quelli del file
    X.pagata = false; X.dataInc = today();
    $('fzTitle').textContent = o.modo === 'xml' ? 'Fattura da importare' : 'Fattura da allegare';
    if (g.FattNuova && !$('faModal').hidden) g.FattNuova.chiudi(); // dal dettaglio: una finestra sola alla volta
    disegna(); apriModal();
  }
  function caricaDati(d) {
    const B = X.corregge ? FX().fattura(X.corregge) : null;
    Object.assign(X, {
      d, numero: d.numero, data: d.data, td: d.td, acconto: d.acconto,
      cliente: Object.assign({}, d.cliente), clBad: Object.assign({}, d.clienteBad), clGia: clienteUguale(d.cliente),
      righe: d.righe.map(r => ({ desc: r.desc, q: r.q == null ? '' : mostra(r.q, 8), prezzo: r.prezzo == null ? '' : mostra(r.prezzo, 8), qBad: r.qBad, pBad: r.pBad, bollo: r.bollo, imp: r.importo })),
      totale: d.totale == null ? '' : mostra(d.totale), totBad: !!d.bad.totale, ricevuto: d.ricevuto == null ? '' : mostra(d.ricevuto), ricMano: false, pillola: null,
      numBad: !!d.bad.numero, dataBad: !!d.bad.data, pid: B ? B.pid : '', mesi: new Set(B ? B.mesi : [])
    });
  }
  const pivaP = () => (X.daPF ? FX().fattura(X.daPF) : null);
  const annoOra = () => FC().dataValida(X.data) ? +X.data.slice(0, 4) : +today().slice(0, 4);
  const clienteOra = () => X.modo === 'xml' ? X.cliente : (X.cid && FX().cliente(X.cid)) || (X.clienteCopia && X.clienteCopia.nome ? X.clienteCopia : null);
  const totaleOra = () => { const v = leggiNum(X.totale); return Number.isFinite(v) ? v : null; };
  const trattenute = () => X.modo === 'xml' ? X.d.trattenute : (() => { const v = leggiNum(X.ritenuta); return Number.isFinite(v) && v > 0 ? [{ tipo: 'RT01', importo: FC().r2(v) }] : []; })();
  const ritenutaOra = () => FC().r2(trattenute().reduce((a, r) => a + r.importo, 0));
  const ivaSplit = () => X.modo === 'xml' && X.d.split ? X.d.iva : 0;
  const ricevutoCalc = () => { const t = totaleOra(); return t == null ? null : FC().r2(t - ritenutaOra() - ivaSplit()); };
  const ricevutoOra = () => { if (!ritenutaOra() && !ivaSplit()) return totaleOra(); const v = leggiNum(X.ricevuto); return X.ricMano ? (Number.isFinite(v) ? v : null) : ricevutoCalc(); };
  const compensoOra = () => FC().r2((X.righe || []).filter(r => !r.bollo).reduce((a, r) => { const q = leggiNum(r.q, 8), p = leggiNum(r.prezzo, 8, true); return a + (Number.isFinite(q) && Number.isFinite(p) ? FC().r2(q * p) : 0); }, 0));
  const errP = id => `<p class="sm err pverr" id="${id}Err" role="alert"${X.err[id] ? '' : ' hidden'}>${esc(X.err[id] || '')}</p>`;
  const warn = (id, t) => `<p class="sm faavv" id="${id}">${esc(t)}</p>`;

  // ---------- schede ----------
  function htmlFile() {
    const L = X.lotto, F = X.file;
    let h = '<div class="card facard"><h3>File</h3>';
    if (L) h += `<p class="sm fzlotto">Il file contiene ${L.L.length} fatture: questa è la <b>${L.i + 1} di ${L.L.length}</b>.</p>` + (L.L.slice(0, L.i).map((x, k) => !x.ok && !L.detti?.has(k) ? `<p class="sm err-t" role="alert">La fattura ${k + 1} di ${L.L.length} non si può importare: ${esc(motivo(x.err))}.</p>` : '').join(''));
    if (!F && X.tieni) return h + `<p class="fafn"><b>${esc(FP().nomeAll(FX().fattura(X.corregge)))}</b></p></div>`;
    if (!F) return h + `<p class="fafn">Nessun file</p><div class="acts"><button type="button" class="btn ghost sm" data-fzpdf="">📂 Allega il PDF</button></div></div>`;
    const desc = F.tipo === 'pdf' ? 'PDF' : F.tipo === 'p7m' ? 'Fattura elettronica firmata (.p7m)' : 'Fattura elettronica';
    h += `<p class="fafn"><b>${esc(FC().testo(F.nome, 120))}</b><br><span class="sm muted">${desc} · ${kb(F.size)}</span></p>`;
    h += `<p class="sm" id="fzNomeStd"${String(X.numero ?? '').trim() ? '' : ' hidden'}>Si salva come «${esc(nomeStd(X.numero, annoOra(), F.tipo))}».</p>`;
    const n = X.d && X.d.allegati;
    if (n) h += `<p class="sm muted">${n === 1 ? 'Dentro il file c’è 1 allegato: Soldirini non lo apre, ma resta nel file salvato.' : `Dentro il file ci sono ${n} allegati: Soldirini non li apre, ma restano nel file salvato.`}</p>`;
    return h + '</div>';
  }
  function htmlFattura() {
    const lock = !!X.corregge;
    let h = '<div class="card facard"><h3>Fattura</h3>';
    if (X.modo === 'xml') h += `<div class="kv"><span>Tipo</span><b>${X.acconto ? 'Fattura (acconto)' : 'Fattura'}</b></div>`;
    h += `<div class="g2"><div><label for="fzNum">Numero</label><div class="fanum"><input id="fzNum" maxlength="20" autocomplete="off" value="${esc(X.numero)}" aria-describedby="fzNumErr"${X.numBad ? ' class="fzbad"' : ''}><span class="muted">/${annoOra()}</span></div>${lock ? '' : errP('fzNum')}${X.numBad ? warn('fzNumW', CONTROLLA) : ''}</div>
      <div><label for="fzData">Data</label><input type="date" id="fzData" value="${esc(X.data)}" max="${today()}" aria-describedby="fzDataErr"${X.dataBad ? ' class="fzbad"' : ''}>${lock ? '' : errP('fzData')}${X.dataBad ? warn('fzDataW', CONTROLLA) : ''}</div></div>`;
    if (lock) h += errP('fzNum') + errP('fzData'); // 02 B3: nella correzione l'errore «Deve restare…» va a tutta larghezza, sotto i due campi
    h += `<div id="fzAvvNum" aria-live="polite">${avvisiNumero()}</div>`;
    return h + '</div>';
  }
  function avvisiNumero() {
    const n = String(X.numero).trim(); if (!n || !FC().dataValida(X.data) || X.corregge) return ''; // 02 B3: nella correzione di una scartata numero e data restano quelli di prima, niente T9 e T10
    const r = FC().controlla(FX().vive(), { id: X.corregge, anno: annoOra(), numero: /^\d+$/.test(n) ? +n : null, numTesto: n, data: X.data }, today());
    if (r.doppione) return '';
    let h = /^\d+$/.test(n) ? r.manca.slice(0, 3).map(k => `<p class="sm faavv">⚠ Manca il n. ${k}/${annoOra()}. Se l’hai fatta con un altro programma, puoi allegarla dopo.</p>`).join('') : ''; // 02 B2
    if (r.indietro && /^\d+$/.test(n)) h += `<p class="sm faavv">⚠ La fattura ${esc(n)} ha una data precedente alla ${r.indietro.a}: controlla.</p>`;
    return h;
  }
  function htmlCliente() {
    let h = '<div class="card facard"><h3>Cliente</h3>';
    if (X.modo === 'xml') {
      const c = X.cliente, id = g.FattNuova.idCliente(c), r2 = g.FattNuova.riga2(c);
      h += `<p class="fzcl"><b>${c.nome ? esc(c.nome) : '—'}</b>${id ? `<br><span class="sm">${esc(id)}</span>` : ''}${r2 ? `<br><span class="sm muted">${esc(r2)}</span>` : ''}</p>`;
      if (X.clBad.nome || X.clBad.piva || X.clBad.cf) h += warn('fzClW', CONTROLLA);
      h += `<button type="button" class="lnk" data-fzclmod="">Modifica</button>${errP('fzCli')}`;
      h += `<p class="sm muted">${X.clGia ? 'Cliente già in elenco. In questa fattura restano i dati del file.' : 'Cliente nuovo: verrà aggiunto all’elenco.'}</p>`;
      if (X.d.sanitario) h += `<div class="note" role="note">${esc(SANITARI)}</div>`;
      return h + '</div>';
    }
    const c = clienteOra();
    h += `<button type="button" class="fasel${X.err.fzCli ? ' bad' : ''}" id="fzCli" aria-expanded="${X.picker}" aria-describedby="fzCliErr"><span>${c ? esc(c.nome) : 'Scegli il cliente'}</span><span aria-hidden="true">›</span></button>${errP('fzCli')}`;
    if (X.picker) {
      const q = X.cerca.toLowerCase(), L = FX().clienti().filter(x => !q || x.nome.toLowerCase().includes(q)).sort((a, b) => a.nome.localeCompare(b.nome, 'it'));
      h += `<div class="fapick"><label for="fzCerca" class="vh">Cerca un cliente</label><input id="fzCerca" type="search" placeholder="Cerca" value="${esc(X.cerca)}" autocomplete="off">
        ${L.map(x => `<button type="button" class="fapr" data-fzcl="${esc(x.id)}"><b>${esc(x.nome)}</b><small>${esc([g.Clienti.TIPO_CORTO[x.tipo], g.Clienti.ident(x)].filter(Boolean).join(' · '))}</small></button>`).join('')}
        <button type="button" class="btn ghost sm" data-fzclnuovo="">+ Nuovo cliente</button></div>`;
    }
    return h + '</div>';
  }
  function htmlRighe() {
    if (X.modo !== 'xml') return '';
    const h = X.righe.map((r, i) => {
      const q = leggiNum(r.q, 8), p = leggiNum(r.prezzo, 8, true), imp = Number.isFinite(q) && Number.isFinite(p) ? FC().r2(q * p) : null;
      return `<div class="farg" data-i="${i}"><label for="fzD${i}">Descrizione</label><input id="fzD${i}" data-k="desc" maxlength="200" value="${esc(r.desc)}" autocomplete="off">
        <div class="g2"><div><label for="fzQ${i}">Quantità</label><input id="fzQ${i}" data-k="q" inputmode="decimal" value="${esc(r.q)}" autocomplete="off" aria-describedby="fzQ${i}Err"${r.qBad ? ' class="fzbad"' : ''}>${errP('fzQ' + i)}${r.qBad ? warn('fzQ' + i + 'W', CONTROLLA) : ''}</div>
        <div><label for="fzP${i}">Prezzo €</label><input id="fzP${i}" data-k="prezzo" inputmode="decimal" value="${esc(r.prezzo)}" autocomplete="off" aria-describedby="fzP${i}Err"${r.pBad ? ' class="fzbad"' : ''}>${errP('fzP' + i)}${r.pBad ? warn('fzP' + i + 'W', CONTROLLA) : ''}</div></div>
        <p class="sm muted faimp" id="fzI${i}">Importo ${imp == null ? '—' : eur(imp)}</p></div>`;
    }).join('');
    return `<div class="card facard"><h3>Righe</h3>${h || '<p class="sm muted">Nessuna riga nel file.</p>'}</div>`;
  }
  function htmlTotali() {
    const xml = X.modo === 'xml', T = trattenute(), rit = ritenutaOra();
    let h = '';
    if (xml) {
      h += `<div class="kv"><span>Compenso</span><b id="fzComp">${eur(compensoOra())}</b></div>`;
      if (X.d.rivalsa) h += `<div class="kv"><span>${esc(X.d.rivalsaNome)}</span><b>${eur(X.d.rivalsa)}</b></div>`;
      if (X.d.bollo) h += `<div class="kv"><span>Imposta di bollo</span><b>${eur(X.d.bollo)}</b></div>`;
      if (ordP()) h += X.d.iva ? `<div class="kv"><span>${X.d.aliqIva != null ? `IVA ${String(X.d.aliqIva).replace('.', ',')}%` : 'IVA'}</span><b>${eur(X.d.iva)}</b></div>`
        : '<div class="kv"><span>IVA</span><span class="sm muted">non applicata</span></div>';
    }
    h += `<label for="fzTot" class="fzbig">Totale</label><input id="fzTot" inputmode="decimal" autocomplete="off" value="${esc(X.totale)}" aria-describedby="fzTotErr fzTotW"${X.totBad ? ' class="fzbad"' : ''}>${errP('fzTot')}`;
    if (xml && X.totBad) h += warn('fzTotW', CONTROLLA);
    else if (xml && X.d.totAvviso) h += warn('fzTotW', X.d.totAvviso === 'manca' ? '⚠ Controlla il totale: nel file non c’è. Soldirini l’ha calcolato da imponibile più IVA.' : `⚠ Controlla il totale: nel file c’è scritto ${mostra(X.d.totaleFile)}, ma imponibile più IVA fanno ${mostra(X.d.riepilogo)}.`) + `<p class="sm muted">${GRIGIA_TOT}</p>`;
    if (!xml) h += `<details class="fold fzfac"${X.foldAperto ? ' open' : ''}><summary>Rivalsa, bollo e ritenuta (facoltativi)</summary>
      <label for="fzRiv">Rivalsa INPS</label><input id="fzRiv" inputmode="decimal" autocomplete="off" value="${esc(X.rivalsa)}" aria-describedby="fzRivErr">${errP('fzRiv')}
      <div class="fasw"><span class="tx"><span>C’è il bollo da 2 €</span></span><input type="checkbox" class="pvsw" role="switch" id="fzBollo"${X.bollo ? ' checked' : ''} aria-label="C’è il bollo da 2 €"></div>
      <label for="fzRit">Ritenuta d’acconto trattenuta dal cliente</label><input id="fzRit" inputmode="decimal" autocomplete="off" value="${esc(X.ritenuta)}" aria-describedby="fzRitErr">${errP('fzRit')}</details>`;
    if (rit || ivaSplit()) {
      if (xml && ivaSplit()) h += `<div class="kv"><span>IVA che versa il cliente</span><b>− ${eur(X.d.iva)}</b></div>`;
      if (xml) h += T.map(r => `<div class="kv"><span>${esc(etTratt(r))}</span><b>− ${eur(r.importo)}</b></div>`).join('');
      h += `<label for="fzRic" class="fzbig">Ricevuto</label><input id="fzRic" inputmode="decimal" autocomplete="off" value="${esc(X.ricMano ? X.ricevuto : mostra(ricevutoCalc()))}" aria-describedby="fzRicErr fzRicNota">${errP('fzRic')}<p class="sm muted" id="fzRicNota">${ordP() ? RICEVUTO_ORD : RICEVUTO_NOTA}</p>`;
      const pa = xml && X.d.pagAvviso;
      if (pa) h += warn('fzPagW', `⚠ Controlla l’importo ricevuto: nel file c’è scritto ${mostra(pa.file)} da pagare, ma totale meno ritenuta fa ${mostra(pa.calc)}.`) +
        `<div class="fapills" role="group" aria-label="Importo ricevuto">${[pa.calc, pa.file].map(v => `<button type="button" class="fapill${X.pillola === v ? ' on' : ''}" data-fzpill="${v}" aria-pressed="${X.pillola === v}">${eur(v)}</button>`).join('')}</div>`;
    }
    const P = pivaP();
    if (P) {
      const ric = ricevutoOra(), pr = P.ricevutoPF;
      if (ric != null && Math.abs(ric - pr) > 0.005) h += warn('fzPfW', `⚠ Controlla: il pro-forma ${FX().nome(P)} era di ${eur(pr)}, questa fattura è di ${eur(ric)}${rit ? ' ricevuti' : ''}.`) + '<p class="sm muted">Se il cliente ha pagato un’altra cifra, dopo il salvataggio correggila nel pro-forma, con «Correggi l’importo».</p>';
    }
    if (xml && X.d.regimeAvviso) h += warn('fzRegW', ordP() ? REGIME_ORD : REGIME);
    return `<div class="card facard" id="fzTotCard"><h3>Totali</h3>${h}</div>` + avvisiTrattenute(T);
  }
  function htmlPagamento() {
    const P = pivaP();
    if (P) return `<div class="card facard"><h3>Pagamento</h3><p>Pagata il ${gm(P.dataIncasso)}, come il pro-forma ${esc(FX().nome(P))}.</p></div>`;
    if (X.corregge) return '';
    return `<div class="card facard"><h3>Pagamento</h3><div class="fasw"><span class="tx"><span>Già pagata</span></span><input type="checkbox" class="pvsw" role="switch" id="fzPagata"${X.pagata ? ' checked' : ''} aria-label="Già pagata"></div>
      ${X.pagata ? `<label for="fzInc">Entrati il</label><input type="date" id="fzInc" value="${esc(X.dataInc)}" max="${today()}" aria-describedby="fzIncErr">${errP('fzInc')}` : ''}</div>`;
  }
  function htmlProgetto() {
    if (X.daPF || X.corregge) return '';
    const P = Object.values(D().progetti || {}).filter(p => p && !p.deleted && catOf(p) === 'piva').sort((a, b) => String(a.nome).localeCompare(String(b.nome), 'it'));
    if (!P.length) return '';
    let h = `<div class="card facard"><h3>Progetto (facoltativo)</h3><label for="fzProg" class="vh">Progetto</label><select id="fzProg"><option value="">Scegli un progetto</option>${P.map(p => `<option value="${esc(p.id)}"${X.pid === p.id ? ' selected' : ''}>${esc(p.nome)}</option>`).join('')}</select>`;
    if (X.pid) {
      const occ = FX().mesiOccupati(X.pid, new Set());
      const mesi = new Set((typeof dovuti === 'function' ? dovuti() : []).filter(d => d.pid === X.pid && d.t === 'o' && !d.pag).map(d => d.ym)); for (const m of X.mesi) mesi.add(m);
      const M = [...mesi].sort();
      if (M.length) h += `<p class="sm fapt">Compensi da mettere in fattura</p><div class="fapills">${M.map(ym => occ[ym] ? `<span class="fapill off" aria-disabled="true">${esc(monthName(ym))} · in ${esc(FX().nome(occ[ym]))}</span>`
        : `<button type="button" class="fapill${X.mesi.has(ym) ? ' on' : ''}" data-fzmese="${ym}" aria-pressed="${X.mesi.has(ym)}">${esc(monthName(ym))}</button>`).join('')}</div>`;
    }
    return h + '</div>';
  }
  function disegna(fuoco) {
    const box = $('fzBody'); const att = fuoco || (document.activeElement && box.contains(document.activeElement) ? document.activeElement.id : null);
    const P = pivaP(), L = X.lotto;
    let h = X.modo === 'xml' ? '<p class="sm fztesta">Soldirini ha letto questi dati dal file. Controllali prima di salvare: puoi correggerli tutti.</p>'
      : '<p class="sm fztesta">Soldirini non legge i dati dal PDF: scrivi tu numero, data, cliente e totale. Li trovi sulla fattura.</p>';
    if (X.corregge) h += `<p class="sm muted">Correzione della fattura scartata ${esc(FX().nome(FX().fattura(X.corregge)))}.</p>`; // 02 B3: in cima
    if (P) h += `<p class="sm fadapf">Dal pro-forma ${esc(FX().nome(P))}: allega la fattura elettronica fatta per questo pagamento.</p>`;
    h += htmlFile() + htmlFattura() + htmlCliente() + htmlRighe() + htmlTotali() + htmlPagamento() + htmlProgetto();
    const prossima = L ? L.L.findIndex((x, k) => k > L.i && x.ok) : -1;
    h += `<div class="acts fafine"><button type="button" class="btn" data-fzsalva="">${prossima >= 0 ? `Salva e vai alla ${prossima + 1} di ${L.L.length}` : 'Salva nell’archivio'}</button><button type="button" class="btn ghost" data-fzannulla="">Annulla</button></div>`;
    box.innerHTML = h;
    if (att && $(att) && box.contains($(att))) $(att).focus();
  }
  function aggiorna() { // totali, ricevuto e nome del file mentre si scrive, senza ridisegnare i campi
    const t = $('fzTotCard'); if (t) { const a = document.activeElement && document.activeElement.id, tmp = document.createElement('div'); tmp.innerHTML = htmlTotali(); while (t.nextElementSibling && t.nextElementSibling.classList.contains('fzrit')) t.nextElementSibling.remove(); t.replaceWith(...tmp.children); if (a && $(a)) { const el = $(a), v = el.value; el.focus(); try { el.setSelectionRange(v.length, v.length); } catch (e) { } } }
    const n = $('fzNomeStd'); if (n && X.file) { n.hidden = !String(X.numero ?? '').trim(); n.textContent = `Si salva come «${nomeStd(X.numero, annoOra(), X.file.tipo)}».`; } // 02 B4: senza numero la riga non si vede
    (X.righe || []).forEach((r, i) => { const p = $('fzI' + i); if (!p) return; const q = leggiNum(r.q, 8), pr = leggiNum(r.prezzo, 8, true); p.textContent = 'Importo ' + (Number.isFinite(q) && Number.isFinite(pr) ? eur(FC().r2(q * pr)) : '—'); });
    const c = $('fzComp'); if (c) c.textContent = eur(compensoOra());
  }
  function leggiCampi() {
    if (!X) return; const v = id => $(id) ? $(id).value : null;
    if (v('fzNum') != null) X.numero = v('fzNum'); if (v('fzData') != null) X.data = v('fzData'); if (v('fzTot') != null) X.totale = v('fzTot');
    if (v('fzRic') != null) { if (X.ricMano || $('fzRic').dataset.toccato) X.ricevuto = v('fzRic'); }
    if (v('fzRiv') != null) X.rivalsa = v('fzRiv'); if (v('fzRit') != null) X.ritenuta = v('fzRit'); if ($('fzBollo')) X.bollo = $('fzBollo').checked;
    if (v('fzInc') != null) X.dataInc = v('fzInc'); if ($('fzProg')) X.pid = $('fzProg').value;
    const f = $('fzModal').querySelector('.fzfac'); if (f) X.foldAperto = f.open;
    $('fzBody').querySelectorAll('.farg').forEach(d => { const r = X.righe[+d.dataset.i]; if (!r) return; d.querySelectorAll('[data-k]').forEach(x => { r[x.dataset.k] = x.value; }); });
  }

  // ---------- controlli (02 t95 §2-§3; T8, T11, T12) ----------
  function errore1(id) {
    const n = String(X.numero ?? '').trim();
    if (id === 'fzNum') {
      if (!n) return 'Scrivi il numero della fattura.';
      const B = X.corregge ? FX().fattura(X.corregge) : null;
      if (B && FC().chiaveNum({ numTesto: n }) !== FC().chiaveNum(B)) return `Deve restare ${FX().nome(B)} del ${gm(B.data)}: la fattura corretta si rimanda con lo stesso numero e la stessa data.`;
      const r = FC().controlla(FX().vive(), { id: X.corregge, anno: annoOra(), numero: /^\d+$/.test(n) ? +n : null, numTesto: n, data: X.data }, today());
      if (r.doppione) { X.doppione = r.doppione; return `Il numero ${FX().nome(r.doppione)} c’è già (${r.doppione.cliente.nome}, ${gm(r.doppione.data)}).`; }
      return '';
    }
    if (id === 'fzData') {
      if (!FC().dataValida(X.data)) return 'Scegli la data della fattura.'; if (X.data > today()) return 'La data della fattura non può essere dopo oggi.';
      const B = X.corregge ? FX().fattura(X.corregge) : null; if (B && X.data !== B.data) return `Deve restare ${FX().nome(B)} del ${gm(B.data)}: la fattura corretta si rimanda con lo stesso numero e la stessa data.`;
      return '';
    }
    if (id === 'fzCli') { const c = clienteOra(); return c && FC().testo(c.nome, 80) ? '' : X.modo === 'xml' ? 'Scrivi il nome del cliente.' : 'Scegli il cliente.'; }
    if (id === 'fzTot') { const v = leggiNum(X.totale); return v == null || v === 0 ? 'Scrivi il totale della fattura.' : !Number.isFinite(v) ? 'Scrivi un importo, per esempio 960 o 960,50.' : v < 0 ? 'Il totale di questa fattura è zero o meno: non porta soldi in entrata, quindi non si può importare.' : ''; }
    if (id === 'fzRiv') { const v = leggiNum(X.rivalsa); return v == null || Number.isFinite(v) ? '' : 'Scrivi un importo, per esempio 960 o 960,50.'; }
    if (id === 'fzRit') { const v = leggiNum(X.ritenuta); if (v == null) return ''; if (!Number.isFinite(v)) return 'Scrivi un importo, per esempio 960 o 960,50.'; const t = totaleOra(); return t != null && v >= t ? 'La ritenuta deve essere meno del totale.' : ''; }
    if (id === 'fzRic') { if (!ritenutaOra() && !ivaSplit()) return ''; const v = ricevutoOra(); const t = totaleOra(); return v == null || !(v > 0) ? 'Scrivi l’importo ricevuto.' : t != null && v > t ? 'Il ricevuto non può essere più del totale.' : ''; }
    if (id === 'fzInc') { if (!X.pagata) return ''; return FC().dataValida(X.dataInc) && X.dataInc <= today() ? '' : 'Scegli un giorno fino a oggi.'; }
    let m = /^fz([QP])(\d+)$/.exec(id); if (m) { const r = X.righe[+m[2]] || {}; const v = m[1] === 'Q' ? leggiNum(r.q, 8) : leggiNum(r.prezzo, 8, true); return v == null ? 'Scrivi un importo, per esempio 960 o 960,50.' : Number.isFinite(v) ? '' : 'Scrivi un importo, per esempio 960 o 960,50.'; }
    return '';
  }
  function segna(id) {
    const e = errore1(id); X.err[id] = e; const p = $(id + 'Err'), el = $(id);
    let h = esc(e);
    // numero già usato da una copia di cortesia senza XML: al posto dell'errore, «Aggiungi il file» (02 t95 §5.2)
    if (id === 'fzNum' && X.doppione && e && X.file && X.file.tipo !== 'pdf' && X.doppione.tipoDoc === 'copia-cortesia' && !X.doppione.allegato && !X.corregge) {
      const d = X.doppione; h = `${esc(`La ${FX().nome(d)} c’è già come copia di cortesia (${d.cliente.nome}). Aggiungi questo file a quella?`)} <button type="button" class="btn ghost sm" data-fzacopia="${esc(d.id)}">Aggiungi il file alla ${esc(FX().nome(d))}</button>`;
    }
    // si riscrive solo se cambia: un pulsante nella riga resta lo stesso quando il campo perde il fuoco toccandolo
    if (p) { if ((g.htmlSenzaTocco ? g.htmlSenzaTocco(p) : p.innerHTML) !== h) p.innerHTML = h; p.hidden = !e; } if (el) el.setAttribute('aria-invalid', e ? 'true' : 'false');
    if (id === 'fzNum' && !e) X.doppione = null;
    return e;
  }
  function controllaTutto() {
    const ids = ['fzNum', 'fzData', 'fzCli', ...(X.righe || []).flatMap((r, i) => [r.qBad || r.q !== '' ? 'fzQ' + i : null, r.pBad || r.prezzo !== '' ? 'fzP' + i : null]).filter(Boolean), 'fzTot', 'fzRiv', 'fzRit', 'fzRic', 'fzInc'];
    let primo = null; for (const id of ids) if (segna(id) && !primo) primo = id;
    if (primo) { const el = $(primo) || $(primo + 'Err'); if (el) { el.focus && el.focus(); el.scrollIntoView && el.scrollIntoView({ block: 'center' }); } return false; }
    return true;
  }

  // ---------- salvataggio ----------
  async function salva() {
    leggiCampi(); if (!controllaTutto()) return;
    const P = pivaP(), B = X.corregge ? FX().fattura(X.corregge) : null, xml = X.modo === 'xml';
    let c = clienteOra(), cid = '';
    if (xml) { const gia = X.clGia; c = FX().pulisciCliente(c); if (gia) cid = gia.id; } else { c = FX().pulisciCliente(c); cid = X.cid || (X.clienteCopia && X.clienteCopia.id) || ''; }
    const n = String(X.numero).trim(), T = trattenute(), tot = FC().r2(totaleOra()), ric = FC().r2(ricevutoOra());
    const righe = xml ? X.righe.map(r => { const q = leggiNum(r.q, 8), p = leggiNum(r.prezzo, 8, true); return { desc: FC().testo(r.desc, 200), q, prezzo: p, imp: FC().r2(q * p), ...(r.bollo ? { bollo: true } : {}) }; }) : [];
    const riv = xml ? X.d.rivalsa : (leggiNum(X.rivalsa) || 0), bollo = xml ? X.d.bollo : (X.bollo ? FC().BOLLO : 0);
    const id = B ? B.id : uid(), now = Date.now(), vecchio = B ? FX().FT()[B.id] : {};
    const o = Object.assign({}, vecchio, {
      id, tipoDoc: 'fattura', acconto: xml ? !!X.acconto : false, numTesto: n, numero: /^\d{1,6}$/.test(n) && +n > 0 ? +n : null, serie: '', anno: +X.data.slice(0, 4), data: X.data,
      cliente: Object.assign(c, { id: cid }), pid: X.pid || '', mesi: [...(X.mesi || [])].sort(), righe,
      regole: { rivalsa: riv > 0, bollo: bollo > 0, prev: (g.Piva && g.Piva.conf().prev) || 'gs' },
      totali: { compenso: xml ? compensoOra() : FC().r2(tot - riv - bollo), rivalsa: riv, rivalsaNome: xml ? X.d.rivalsaNome : riv ? 'Rivalsa INPS' : '', bollo, totale: tot, ritenuta: FC().r2(T.reduce((a, r) => a + r.importo, 0)), ricevuto: ric, bolloDaVersare: bollo > 0 ? FC().BOLLO : 0, ...(xml && X.d.iva ? { iva: X.d.iva } : {}) },
      trattenute: T.map(r => ({ tipo: r.tipo, importo: r.importo })), stato: B ? B.stato : 'emessa', dataIncasso: B ? B.dataIncasso || '' : '',
      allegato: X.file ? { tipo: X.file.tipo, ...(B && B.allegato && B.allegato.id ? { id: B.allegato.id, link: B.allegato.link } : {}) } : X.tieni || null,
      allDaCaricare: !!X.file || (!!X.tieni && !!(B && B.allDaCaricare))
    });
    if (P) { o.stato = 'pagata'; o.dataIncasso = P.dataIncasso; o.collegata = P.id; }
    // cliente nuovo: entra nell'elenco solo ora, con i controlli di F2 (03 t95 §A)
    if (!cid && c.nome && xml) { const nid = uid(); FX().CL(true)[nid] = Object.assign({}, c, { id: nid, pid: X.pid || '', createdAt: now, updatedAt: now }); o.cliente.id = nid; }
    // il file intero, così com'è, sul telefono (XA10): chiave diversa dal PDF fatto dall'app
    if (X.file) await soldiriniFile.fset(FP().chiaveAll(id), { nome: nomeStd(n, o.anno, X.file.tipo), tipo: mime(X.file.tipo), blob: new Blob([X.file.bytes], { type: mime(X.file.tipo) }) });
    FX().salvaFattura(o);
    if (P) FX().FT()[P.id] = Object.assign({}, FX().FT()[P.id], { collegata: id, updatedAt: Date.now() });
    if (X.pagata && !P && !B) FX().segnaPagata(id, X.dataInc);
    if (typeof logStorico === 'function') logStorico('Fattura', `Fattura ${FX().nome(FX().leggiFattura(id, FX().FT()[id]))} ${B ? 'corretta' : 'allegata'}`);
    changed(); render();
    const L = X.lotto, nomeF = FX().nome(FX().fattura(id));
    if (X.file && FP()) FP().caricaAllegato(id).catch(() => { });
    if (L) { L.salvate++; return prossimaDelLotto(); }
    chiudi(); toast(B ? `✓ Fattura ${nomeF} corretta.` : `✓ Fattura ${nomeF} salvata.`);
    g.FattNuova.dettaglio(id);
  }
  function prossimaDelLotto() {
    const L = X.lotto, k = L.L.findIndex((x, j) => j > L.i && x.ok);
    if (k < 0) { const tot = L.L.length, s = L.salvate; chiudi(); toast(`✓ ${s} ${s === 1 ? 'fattura' : 'fatture'} su ${tot} salvate.`); return; }
    L.detti = new Set([...(L.detti || []), ...L.L.map((x, j) => j).filter(j => j < L.i)]);
    L.i = k; const file = X.file; X = Object.assign({ modo: 'xml', file, lotto: L, daPF: null, corregge: null, err: {}, sporco: false, picker: false, cerca: '' });
    caricaDati(L.L[k].dati); X.pagata = false; X.dataInc = today(); disegna(); $('fzModal').querySelector('.sheet').scrollTop = 0;
  }
  async function esci() {
    if (!X) return chiudi();
    const v = await ask('Esco senza salvare? Il file non resta in Soldirini.', [{ t: 'Salva nell’archivio', v: 'salva' }, { t: 'Esci senza salvare', v: 'esci', cls: 'ghost' }]);
    if (v === 'salva') salva(); else if (v === 'esci') chiudi();
  }

  // ======================= un file per una copia di cortesia (02 t95 §5.2) =======================
  async function allegaACopia(cid, file, d) {
    const C = FX().fattura(cid); if (!C || C.tipoDoc !== 'copia-cortesia') return;
    const diff = [];
    if (FC().chiaveNum({ numTesto: d.numero }) !== FC().chiaveNum(C)) diff.push(`nel file il numero è ${d.numero || '—'}, nella copia ${C.numero}`);
    if (d.data !== C.data) diff.push(`nel file la data è ${gm(d.data) || '—'}, nella copia ${gm(C.data)}`);
    if (d.totale == null || Math.abs(d.totale - C.totali.totale) > 0.005) diff.push(`nel file il totale è ${d.totale == null ? '—' : eur(d.totale)}, nella copia ${eur(C.totali.totale)}`);
    if (diff.length) {
      const v = await ask(`Il file non corrisponde alla copia ${FX().nome(C)}: ${diff.join('; ')}. La copia non cambia.`, [{ t: 'Allega lo stesso', v: true }, { t: 'Annulla', v: false, cls: 'ghost' }]);
      if (!v) return;
    }
    await soldiriniFile.fset(FP().chiaveAll(cid), { nome: nomeStd(C.numero, C.anno, file.tipo), tipo: mime(file.tipo), blob: new Blob([file.bytes], { type: mime(file.tipo) }) });
    FX().salvaFattura(Object.assign({}, FX().FT()[cid], { allegato: { tipo: file.tipo }, allDaCaricare: true }));
    changed(); render(); toast(`✓ File allegato alla ${FX().nome(C)}.`);
    if (X) chiudi();
    if (g.FattNuova) g.FattNuova.dettaglio(cid);
    FP().caricaAllegato(cid).catch(() => { });
  }

  // ======================= eventi =======================
  $('fzClose').onclick = esci;
  $('fzModal').addEventListener('click', e => {
    if (e.target.id === 'fzModal') return esci();
    const b = e.target.closest('button'); if (!b || !X) return;
    if (b.hasAttribute('data-fzsalva')) return salva();
    if (b.hasAttribute('data-fzannulla')) return esci();
    if (b.hasAttribute('data-fzpdf')) { leggiCampi(); return scegli({ pdfPer: true }); }
    if (b.dataset.fzacopia) { const f = X.file, d = Object.assign({}, X.d || {}, { numero: X.numero, data: X.data, totale: totaleOra() }); return allegaACopia(b.dataset.fzacopia, f, d); }
    if (b.dataset.fzpill) { leggiCampi(); X.pillola = +b.dataset.fzpill; X.ricMano = true; X.ricevuto = mostra(X.pillola); X.sporco = true; X.err.fzRic = ''; disegna(); $('fzBody').querySelector(`[data-fzpill="${b.dataset.fzpill}"]`)?.focus(); return; }
    if (b.hasAttribute('data-fzclmod')) {
      leggiCampi(); const prima = X.cliente;
      g.Clienti.apri({ dati: prima, soloDati: true, poi: v => { if (!X) return; X.cliente = v; X.clBad = {}; X.clGia = clienteUguale(v); X.sporco = true; X.err.fzCli = ''; document.body.classList.add('noscroll'); disegna('fzCli'); } });
      return;
    }
    if (b.id === 'fzCli') { leggiCampi(); X.picker = !X.picker; disegna(X.picker ? 'fzCerca' : 'fzCli'); return; }
    if (b.dataset.fzcl) { leggiCampi(); X.cid = b.dataset.fzcl; X.clienteCopia = null; const c = FX().cliente(X.cid); if (c && c.pid && !X.pid) X.pid = c.pid; X.picker = false; X.sporco = true; X.err.fzCli = ''; disegna('fzCli'); return; }
    if (b.hasAttribute('data-fzclnuovo')) { leggiCampi(); g.Clienti.apri({ poi: id => { if (!X) return; X.cid = id; X.clienteCopia = null; X.picker = false; X.sporco = true; X.err.fzCli = ''; document.body.classList.add('noscroll'); disegna('fzCli'); } }); return; }
    if (b.dataset.fzmese) { leggiCampi(); const ym = b.dataset.fzmese; if (X.mesi.has(ym)) X.mesi.delete(ym); else X.mesi.add(ym); X.sporco = true; disegna(); $('fzBody').querySelector(`[data-fzmese="${ym}"]`)?.focus(); return; }
  });
  $('fzModal').addEventListener('input', e => {
    if (!X) return; const t = e.target; X.sporco = true;
    if (t.id === 'fzCerca') { X.cerca = t.value; const pos = t.selectionStart; disegna('fzCerca'); const n = $('fzCerca'); if (n) n.setSelectionRange(pos, pos); return; }
    if (t.id === 'fzRic') { t.dataset.toccato = '1'; X.ricMano = true; X.pillola = null; }
    if (t.id === 'fzTot' && !X.ricMano) X.ricevuto = '';
    leggiCampi();
    for (const id of ['fzTot', 'fzRic', 'fzRit', 'fzNum', 'fzData']) if (t.id === id && X.err[id]) segna(id);
    if (/^fz[QP]\d+$/.test(t.id) && X.err[t.id]) segna(t.id);
    if (['fzTot', 'fzRit', 'fzRiv', 'fzNum', 'fzData'].includes(t.id) || t.dataset.k) aggiorna();
  });
  $('fzModal').addEventListener('change', e => {
    if (!X) return; const t = e.target; X.sporco = true; leggiCampi();
    if (t.id === 'fzPagata') { X.pagata = t.checked; disegna('fzPagata'); return; }
    if (t.id === 'fzBollo') return;
    if (t.id === 'fzProg') { X.mesi = new Set(); disegna('fzProg'); return; }
    if (t.id === 'fzData') { const a = $('fzAvvNum'); if (a) a.innerHTML = avvisiNumero(); aggiorna(); }
  });
  $('fzModal').addEventListener('focusout', e => {
    if (!X) return; const id = e.target.id; if (!id) return;
    // 02 B5: alla perdita del fuoco gli importi si scrivono come gli altri (1.000,00); il valore letto non cambia
    if (['fzTot', 'fzRiv', 'fzRit', 'fzRic'].includes(id)) { const v = leggiNum(e.target.value); if (Number.isFinite(v) && mostra(v) !== e.target.value) e.target.value = mostra(v); }
    leggiCampi();
    if (['fzNum', 'fzData', 'fzTot', 'fzRiv', 'fzRit', 'fzRic', 'fzInc'].includes(id) || /^fz[QP]\d+$/.test(id)) { segna(id); if (id === 'fzNum' || id === 'fzData') { const a = $('fzAvvNum'); if (a) a.innerHTML = avvisiNumero(); } }
  });
  document.addEventListener('keydown', e => { if (e.key !== 'Escape' || $('fzModal').hidden || !$('dlg').hidden || !$('clModal').hidden) return; esci(); e.stopPropagation(); }, true);
  // pagina Fatture: «📂 Allega una fattura», [Allega] sulla riga del numero che manca, [Scrivi tu i dati]
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-faallega')) { e.preventDefault(); scegli(null); return; }
    if (b.hasAttribute('data-fzscrivi')) { ERRF = null; ridisegnaPagina(); apri({ modo: 'mano' }); return; }
  });

  g.FattAllega = {
    pulsante, sottoPulsante, scegli, apri, chiudi, leggi, ERR, kb, clienteUguale, nomeStd, mime, ext, avvisiTrattenute, etTratt, RITENUTA, leggiNum, mostra,
    // dal dettaglio (fattnuova.js): [Allega l'XML] di una copia o di un pro-forma pagato, [Allega l'XML corretto] di una scartata
    allegaXml: id => { const f = FX().fattura(id); if (!f) return; scegli(FX().pf(f) ? { daPF: id } : f.tipoDoc === 'copia-cortesia' ? { aCopia: id } : { corregge: id }); },
    correggiAMano: id => { const f = FX().fattura(id); if (!f) return; apri({ modo: f.allegato && f.allegato.tipo === 'pdf' ? 'pdf' : 'mano', per: { corregge: id }, file: null }); },
    stato: () => X, errore: () => ERRF, azzera: () => { ERRF = null; ATTESA = null; }
  };
})(window);
