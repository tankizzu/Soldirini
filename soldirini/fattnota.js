'use strict';
// ================= P5 Partita IVA (v30) · nota di credito: finestra «Nota di credito», nota da XML (TD04), dettaglio della nota =================
// Disegno e testi: consegne/02-piva-p5-t98.md v3 (§3, §4, §4.1) e il mockup 02-mockup-piva-p5-t98.html (schermate 2-4);
// regole e casi: consegne/04-piva-p5-regole-t98.md (R-P5-5…14, NC1-NC7, XN1-XN6); sicurezza: consegne/03-piva-p5-t98.md (Z13, Z17-Z21).
// Dati in fatture.js (tipoDoc 'nota-credito'); lettura del file in fattxml.js e fattallega.js; PDF della nota in fattpdf.js.
// Nessun totale cambia prima di [Salva e annulla …] o [Salva solo come allegato] (03 Z18). Il collegamento è per id (Z13) e lo
// sceglie sempre l'utente: il file lo propone soltanto (Z19). Nessun cliente nuovo da un TD04.
(function (g) {
  const FC = () => g.FattCalc, FX = () => g.Fatture, FN = () => g.FattNuova, FP = () => g.FattPdf, FA = () => g.FattAllega;
  const gm = d => FX().gm(d);
  const r2 = n => FC().r2(n);
  const C2 = n => `La ${n} è già pagata: annullarla cambia i ricavi dell’anno, quindi è un caso da vedere con il commercialista. Soldirini salva la nota solo come allegato e non cambia i totali.`;
  const C2P = (n, a, b) => `Questa nota annulla solo una parte della ${n} (${eur(a)} su ${eur(b)}): cambia i ricavi dell’anno, quindi è un caso da vedere con il commercialista. Soldirini salva la nota solo come allegato e non cambia i totali.`;
  const C2N = 'Soldirini salva la nota solo come allegato e non cambia i totali.';
  const TS = 'Se l’avevi già comunicata al Sistema TS, va corretta: chiedi al commercialista.';
  const BOLLO_DUBBIO = 'Per la tariffa del bollo anche le note sopra 77,47 € lo pagano. Nel dubbio, chiedi al commercialista.';
  const importoDi = f => r2(f.totali.compenso + f.totali.rivalsa); // R-P5-5: compenso + rivalsa, senza il bollo
  const stato = f => f.stato === 'pagata' ? 'pagata' : 'in arrivo';
  const errP = (S, id) => `<p class="sm err pverr" id="${id}Err" role="alert"${S.err[id] ? '' : ' hidden'}>${esc(S.err[id] || '')}</p>`;
  // fatture che si possono annullare (03 Z20): non pro-forma, bozze, note, annullate, scartate, nel Cestino
  const annullabile = f => f && !f.deleted && !FX().pf(f) && !FX().nota(f) && f.stato !== 'bozza' && (f.stato === 'emessa' || f.stato === 'pagata') && !FX().scartata(f) && !FX().annullata(f);

  document.body.insertAdjacentHTML('beforeend', '<div class="modal" id="ncModal" hidden><div class="sheet fasheet" role="dialog" aria-modal="true" aria-labelledby="ncTitle"><div class="sheethead"><h2 id="ncTitle">Nota di credito</h2><button type="button" class="x" id="ncClose" aria-label="Chiudi">×</button></div><div id="ncBody"></div></div></div>');
  let N = null; // finestra aperta: {modo:'app'|'xml'|'pdf', …}
  const apriModal = () => { $('ncModal').hidden = false; document.body.classList.add('noscroll'); $('ncModal').querySelector('.sheet').scrollTop = 0; };
  function chiudi() { $('ncModal').hidden = true; N = null; if ($('faModal').hidden && $('fzModal').hidden && $('pjModal').hidden && $('evModal').hidden && $('clModal').hidden) document.body.classList.remove('noscroll'); }

  // ======================= «Annulla con una nota di credito» (02 §3, §4) =======================
  async function inizia(fid) {
    const f = FX().fattura(fid); if (!annullabile(f)) return;
    if (f.stato !== 'pagata') return apri(f, 'c1');
    // C2: fattura già pagata (R-P5-7); per la carta anche il Sistema TS (04 §6, TS3)
    const ca = FX().carta(f);
    const v = await ask(`<b class="dlgt">Nota di credito su una fattura pagata</b><span class="dlgp">${esc(C2(FX().nome(f)))}</span>${ca ? `<span class="dlgp">${esc(TS)}</span>` : ''}`,
      [{ t: ca ? 'Prepara la nota su carta' : '📂 Allega la nota di credito', v: true }, { t: 'Annulla', v: false, cls: 'ghost' }], true);
    if (!v) return;
    if (ca) return apri(f, 'c2');
    FN().chiudi(); FA().scegli({ notaPer: f.id });
  }
  // finestra «Nota di credito» fatta dall'app: copie, allegati e carta (02 §3.1)
  function apri(f, effetto) {
    const ca = FX().carta(f), imp = importoDi(f);
    N = { modo: 'app', fid: f.id, effetto, carta: ca, numero: ca ? String(FC().prossimoNC(FX().tutte(), +today().slice(0, 4))) : '', data: today(), bollo: FC().bolloNotaDovuto(imp), err: {}, sporco: false };
    FN().chiudi(); $('ncTitle').textContent = 'Nota di credito'; disegna(); apriModal();
    requestAnimationFrame(() => { const a = document.activeElement; if (!($('ncModal').contains(a) && a.matches('input,select,textarea'))) $('ncNum')?.focus(); }); // non toglie il campo in cui si scrive già
  }
  const annoN = () => FC().dataValida(N.data) ? +N.data.slice(0, 4) : +today().slice(0, 4);
  function testa(f, c1) {
    const t = f.totali;
    return `<div class="note ncann"><b>${c1 ? 'Annulla la fattura' : 'Nota della fattura'} ${esc(FX().nome(f))}</b><br><span class="sm">${esc([f.cliente.nome, gm(f.data), eur(f.stato === 'pagata' ? t.totale : FX().incasso(f) || t.totale), stato(f)].filter(Boolean).join(' · '))}</span></div>`;
  }
  function htmlApp() {
    const f = FX().fattura(N.fid); if (!f) return '';
    const c1 = N.effetto === 'c1', ca = N.carta, t = f.totali, imp = importoDi(f), dov = FC().bolloNotaDovuto(imp), n = FX().nome(f);
    let h = testa(f, c1);
    h += `<div class="card facard"><h3>Numero e data</h3><div class="g2"><div>${ca
      ? `<label for="ncNum">Numero</label><div class="fanum"><span class="muted">NC</span><input id="ncNum" inputmode="numeric" maxlength="6" autocomplete="off" value="${esc(N.numero)}" aria-describedby="ncNumErr"><span class="muted">/${annoN()}</span></div>`
      : `<label for="ncNum">Numero della nota</label><input id="ncNum" maxlength="20" autocomplete="off" value="${esc(N.numero)}" aria-describedby="ncNumErr ncNumN">`}${errP(N, 'ncNum')}</div>
      <div><label for="ncData">Data</label><input type="date" id="ncData" value="${esc(N.data)}" max="${today()}" aria-describedby="ncDataErr">${errP(N, 'ncData')}</div></div>
      ${ca ? '' : '<p class="sm muted" id="ncNumN">Scrivi il numero che il tuo programma ha dato alla nota di credito.</p>'}</div>`;
    h += `<div class="card facard"><h3>Importi</h3><div class="kv"><span>Compenso</span><b>${FA().mostra(t.compenso)}</b></div>${t.rivalsa ? `<div class="kv"><span>Rivalsa INPS 4%</span><b>${FA().mostra(t.rivalsa)}</b></div>` : ''}
      <div class="kv big"><span>Nota di credito</span><b>${eur(imp)}</b></div>${t.bollo > 0 ? `<p class="sm muted">Il bollo di ${eur(t.bollo)} della fattura resta dovuto e non va nella nota.</p>` : ''}</div>`;
    if (dov) h += ca ? '<div class="card facard"><h3>Bollo della nota</h3><p class="sm famarcan">Sull’originale della nota va una marca da 2 €.</p></div>'
      : `<div class="card facard"><h3>Bollo della nota</h3><label class="fasw" for="ncBollo"><span class="tx"><span>Bollo sulla nota ${eur(2)}</span><small>Lo paghi tu: non si addebita al cliente.</small></span><input type="checkbox" class="pvsw" role="switch" id="ncBollo"${N.bollo ? ' checked' : ''}></label><p class="sm muted">${BOLLO_DUBBIO}</p></div>`;
    h += c1 ? `<p class="sm">Dopo il salvataggio la ${esc(n)} diventa «Annullata»: esce da «In arrivo». Il numero ${esc(String(f.numTesto || f.numero))} non si riusa.</p>` : `<div class="fawbox" role="note">${esc(C2(n))}${ca ? ' ' + esc(TS) : ''}</div>`;
    if (!ca) h += '<div class="card facard"><h3>File</h3><div class="acts"><button type="button" class="btn ghost sm" data-ncxml="">📂 Allega l’XML della nota</button></div></div>';
    if (ca) { const M = FC().mancantiNC(FX().tutte().concat(N.numero && /^\d+$/.test(N.numero) ? [{ id: '_', tipoDoc: 'nota-credito', serie: 'NC', numero: +N.numero, anno: annoN() }] : []), annoN()).filter(k => k < +N.numero);
      h += `<div id="ncAvv" aria-live="polite">${M.slice(0, 3).map(k => `<div class="fawbox" role="note">⚠ Manca la NC ${k}/${annoN()}: le note su carta vanno numerate senza buchi. Controlla il numero prima di salvare.</div>`).join('')}</div>`; }
    h += `<div class="acts fafine"><button type="button" class="btn${c1 ? ' danger' : ''}" data-ncsalva="">${c1 ? `Salva e annulla la ${esc(n)}` : 'Salva la nota'}</button><button type="button" class="btn ghost" data-ncannulla="">Annulla</button></div>`;
    return h;
  }

  // ======================= nota da un file: XML (TD04) o PDF (02 §4.1) =======================
  // o = {file, dati (null per il PDF), per: {notaPer?}}
  function apriImport(o) {
    const d = o.dati, per = o.per || {};
    N = { modo: d ? 'xml' : 'pdf', file: o.file, d, err: {}, sporco: false, tutte: false, scelta: null, proposta: null, nomina: '', gia: null,
      numero: d ? d.numero : '', data: d ? d.data : today(), importo: d ? (d.totale == null ? '' : FA().mostra(d.totale)) : '', bollo: d ? d.bollo > 0 : false, bolloToccato: false };
    if (per.notaPer && annullabile(FX().fattura(per.notaPer))) N.scelta = per.notaPer;
    else if (d && d.collegate.length) {
      // 03 Z19: l'IdDocumento (e la data, se c'è) si confronta come testo con chiaveNum; propone, non decide
      const c = d.collegate[0], k = FC().chiaveNum({ numTesto: c.id });
      const L = FX().vive().filter(f => !FX().pf(f) && !FX().nota(f) && f.stato !== 'bozza' && (FC().chiaveNum(f) === k || FC().chiaveNum({ numTesto: FX().nome(f) }) === k) && (!c.data || c.data === f.data));
      const f = L[0] || null;
      if (f && FX().annullata(f)) N.gia = f.id;
      else if (f && annullabile(f)) { N.scelta = f.id; N.proposta = f.id; }
      else N.nomina = c.id;
    }
    if (g.FattNuova && !$('faModal').hidden) FN().chiudi();
    $('ncTitle').textContent = 'Nota di credito da importare'; disegna(); apriModal();
  }
  const importoOra = () => { const v = N.modo === 'xml' ? (N.d.totale == null ? FA().leggiNum(N.importo) : N.d.totale) : FA().leggiNum(N.importo); return Number.isFinite(v) && v > 0 ? r2(v) : null; };
  const stessoCliente = (a, b) => !!a && !!b && ((a.piva && a.piva === b.piva) || (a.cf && a.cf === b.cf) || (a.ivaEstero && a.ivaEstero === b.ivaEstero));
  // esito (R-P5-12): totale su fattura non pagata → c1; tutto il resto → c2 (solo allegato)
  function esito() {
    const f = N.scelta && N.scelta !== 'no' ? FX().fattura(N.scelta) : null, v = importoOra();
    if (!f) return { c1: false, f: null, testo: N.scelta === 'no' ? C2N : '' };
    const tot = v != null && FC().notaTotale(f, v), rit = N.d && N.d.trattenute && N.d.trattenute.length > 0;
    if (tot && f.stato !== 'pagata' && !rit) return { c1: true, f };
    const n = FX().nome(f), ts = FX().carta(f) && f.stato === 'pagata' ? ' ' + TS : '';
    return { c1: false, f, testo: (f.stato === 'pagata' ? C2(n) : v != null && !tot ? C2P(n, v, importoDi(f)) : C2N) + ts, parziale: v != null && !tot };
  }
  function rigaF(f, on) {
    return `<button type="button" class="faopz${on ? ' on' : ''}" data-ncf="${esc(f.id)}" aria-pressed="${on}"><b>${esc(FX().nome(f))} · ${esc(f.cliente.nome || '')}</b><small>${esc(`${gm(f.data)} · ${eur(f.totali.totale)} · ${stato(f)}`)}</small></button>`;
  }
  function htmlImport() {
    const xml = N.modo === 'xml', d = N.d, F = N.file, v = importoOra();
    let h = xml ? `<p class="sm fztesta">Soldirini ha letto il file: nota ${esc(N.numero || '—')}${N.data ? ` del ${gm(N.data)}` : ''}${v != null ? ` · ${eur(v)}` : ''}.</p>`
      : '<p class="sm fztesta">Soldirini non legge i dati dal PDF: scrivi tu numero, data e importo. Li trovi sulla nota.</p>';
    h += `<div class="card facard"><h3>File</h3><p class="fafn"><b>${esc(FC().testo(F.nome, 120))}</b><br><span class="sm muted">${F.tipo === 'pdf' ? 'PDF' : F.tipo === 'p7m' ? 'Nota di credito firmata (.p7m)' : 'Nota di credito elettronica'} · ${FA().kb(F.size)}</span></p>
      <p class="sm" id="ncNomeStd"${String(N.numero ?? '').trim() ? '' : ' hidden'}>Si salva come «${esc(FA().nomeStd(N.numero, annoN(), F.tipo, 'Nota di credito'))}».</p></div>`;
    h += `<div class="card facard"><h3>Nota</h3><div class="kv"><span>Tipo</span><b>Nota di credito</b></div>
      <div class="g2"><div><label for="ncNum">Numero</label><input id="ncNum" maxlength="20" autocomplete="off" value="${esc(N.numero)}" aria-describedby="ncNumErr">${errP(N, 'ncNum')}</div>
      <div><label for="ncData">Data</label><input type="date" id="ncData" value="${esc(N.data)}" max="${today()}" aria-describedby="ncDataErr">${errP(N, 'ncData')}</div></div>`;
    if (xml && d.totale != null) h += `<div class="kv big"><span>Nota di credito</span><b>${eur(d.totale)}</b></div>`;
    else h += `<label for="ncImp" class="fzbig">Importo della nota</label><input id="ncImp" inputmode="decimal" autocomplete="off" value="${esc(N.importo)}" aria-describedby="ncImpErr">${errP(N, 'ncImp')}`;
    if (xml) { if (d.bollo > 0) h += `<div class="kv"><span>Bollo sulla nota</span><b>${eur(2)}</b></div>`; }
    else if (v != null && FC().bolloNotaDovuto(v)) h += `<label class="fasw" for="ncBollo"><span class="tx"><span>Bollo sulla nota ${eur(2)}</span><small>Lo paghi tu: non si addebita al cliente.</small></span><input type="checkbox" class="pvsw" role="switch" id="ncBollo"${N.bollo ? ' checked' : ''}></label><p class="sm muted">${BOLLO_DUBBIO}</p>`;
    h += '</div>';
    // scheda «A quale fattura si riferisce questa nota?»: sempre la scelta dell'utente (Z19)
    const A = FX().vive().filter(annullabile).sort((a, b) => b.data.localeCompare(a.data));
    const cl = d ? d.cliente : null, stessi = cl ? A.filter(f => stessoCliente(f.cliente, cl)) : [];
    let vis = N.tutte ? A : (stessi.length ? stessi : A.slice(0, 5));
    const sel = N.scelta && N.scelta !== 'no' ? FX().fattura(N.scelta) : null;
    if (sel && !vis.some(f => f.id === sel.id)) vis = [sel, ...vis]; // fattura() dà ogni volta un oggetto nuovo: si confronta l'id
    if (N.proposta) vis = [...vis.filter(f => f.id === N.proposta), ...vis.filter(f => f.id !== N.proposta)];
    h += `<div class="card facard" id="ncScelta"><h3>A quale fattura si riferisce questa nota?</h3>`;
    if (N.gia) { const f = FX().fattura(N.gia), n = FX().notaDi(f); h += `<p class="sm err-t" role="alert">La ${esc(FX().nome(f))} è già annullata con la nota ${esc(n ? FX().nome(n) : '')}.</p>`; }
    else if (N.nomina) h += `<p class="sm muted">Il file nomina la ${esc(N.nomina)}, che non c’è in Soldirini o non si può annullare: scegli tu.</p>`;
    h += `<div class="faopzl" role="group" aria-label="Fattura">${vis.map(f => rigaF(f, N.scelta === f.id) + (f.id === N.proposta ? '<p class="sm muted ncprop">Proposta dal file: controlla che sia quella giusta.</p>' : '')).join('')}`;
    if (!N.tutte && vis.length < A.length) h += '<button type="button" class="btn ghost sm" data-nctutte="">Mostra tutte le fatture</button>';
    h += `<button type="button" class="faopz${N.scelta === 'no' ? ' on' : ''}" data-ncf="no" aria-pressed="${N.scelta === 'no'}"><b>Nessuna di queste</b><small>La salvi solo come allegato.</small></button></div>${errP(N, 'ncScelta')}`;
    if (sel && cl && (cl.piva || cl.cf || cl.ivaEstero) && !stessoCliente(sel.cliente, cl)) h += '<p class="sm faavv" role="note">⚠ Controlla: il cliente della nota è diverso da quello della fattura.</p>';
    h += '</div>';
    const E = esito();
    if (E.c1) h += `<p class="sm" id="ncEsito">La ${esc(FX().nome(E.f))} diventa «Annullata».</p>`;
    else if (E.testo) h += `<div class="fawbox" id="ncEsito" role="note">${esc(E.testo)}</div>`;
    h += `<div class="acts fafine"><button type="button" class="btn${E.c1 ? ' danger' : ''}" data-ncsalva="">${E.c1 ? `Salva e annulla la ${esc(FX().nome(E.f))}` : 'Salva solo come allegato'}</button><button type="button" class="btn ghost" data-ncannulla="">Annulla</button></div>`;
    return h;
  }

  function disegna(fuoco) {
    const box = $('ncBody'); const att = fuoco || (document.activeElement && box.contains(document.activeElement) ? document.activeElement.id : null);
    box.innerHTML = N.modo === 'app' ? htmlApp() : htmlImport();
    if (att && $(att) && box.contains($(att))) $(att).focus();
  }
  function leggi() {
    if (!N) return; const v = id => $(id) ? $(id).value : null;
    if (v('ncNum') != null) N.numero = v('ncNum'); if (v('ncData') != null) N.data = v('ncData'); if (v('ncImp') != null) N.importo = v('ncImp');
    if ($('ncBollo')) N.bollo = $('ncBollo').checked;
  }
  // ---------- controlli (02 §3.1 errori, alla perdita del fuoco) ----------
  function fatturaOra() { const id = N.modo === 'app' ? N.fid : N.scelta && N.scelta !== 'no' ? N.scelta : null; return id ? FX().fattura(id) : null; }
  function errore(id) {
    const f = fatturaOra();
    if (id === 'ncNum') {
      const s = String(N.numero ?? '').trim(); if (!s || (N.carta && (!/^\d{1,6}$/.test(s) || +s < 1))) return 'Scrivi il numero della nota di credito.';
      const x = N.carta ? { id: null, anno: annoN(), serie: 'NC', numero: +s } : { id: null, anno: annoN(), serie: '', numTesto: s };
      const dop = FC().notaDoppia(FX().vive(), x); return dop ? `La nota ${N.carta ? `NC ${+s}/${annoN()}` : s} c’è già.` : '';
    }
    if (id === 'ncData') {
      if (!FC().dataValida(N.data)) return 'Scegli la data della nota.';
      if (N.data > today()) return 'La nota non può avere una data dopo oggi.';
      if (f && N.data < f.data) return `La nota non può avere una data prima della fattura (${gm(f.data)}).`;
      return '';
    }
    if (id === 'ncImp') { const v = FA().leggiNum(N.importo); return v == null ? 'Scrivi l’importo della nota.' : !Number.isFinite(v) ? 'Scrivi un importo, per esempio 960 o 960,50.' : !(v > 0) ? 'Il totale di questa fattura è zero o meno: non porta soldi in entrata, quindi non si può importare.' : ''; }
    if (id === 'ncScelta') return N.scelta ? '' : 'Scegli la fattura, oppure «Nessuna di queste».';
    return '';
  }
  function segna(id) { const e = errore(id); N.err[id] = e; const p = $(id + 'Err'), el = $(id); if (p) { p.textContent = e; p.hidden = !e; } if (el) el.setAttribute('aria-invalid', e ? 'true' : 'false'); return e; }
  function controllaTutto() {
    const ids = ['ncNum', 'ncData', ...($('ncImp') ? ['ncImp'] : []), ...(N.modo === 'app' ? [] : ['ncScelta'])];
    let primo = null; for (const id of ids) if (segna(id) && !primo) primo = id;
    if (N.modo === 'app') { const f = FX().fattura(N.fid), n = f && FX().notaDi(f); if (n) { N.err.ncNum = `La ${FX().nome(f)} è già annullata con la nota ${FX().nome(n)}.`; segna2('ncNum'); primo = primo || 'ncNum'; } } // NC6
    if (primo) { const el = $(primo) || $(primo + 'Err'); if (el) { el.focus && el.focus(); el.scrollIntoView && el.scrollIntoView({ block: 'center' }); } return false; }
    return true;
  }
  function segna2(id) { const p = $(id + 'Err'); if (p) { p.textContent = N.err[id]; p.hidden = !N.err[id]; } }

  // ---------- salvataggio ----------
  async function salva() {
    leggi(); if (!controllaTutto()) return;
    const f = fatturaOra(), id = uid(), now = Date.now(), anno = annoN(), s = String(N.numero).trim();
    let o;
    if (N.modo === 'app') {
      const ca = N.carta, t = f.totali, imp = importoDi(f);
      o = { id, tipoDoc: 'nota-credito', serie: ca ? 'NC' : '', numero: ca ? +s : (/^\d{1,6}$/.test(s) ? +s : null), numTesto: ca ? '' : FC().testo(s, 20), anno, data: N.data, stato: 'emessa',
        forma: ca ? 'carta' : f.tipoDoc === 'copia-cortesia' ? 'copia' : 'all', effetto: N.effetto, rif: f.id, rifNome: FX().nome(f), rifData: f.data,
        cliente: Object.assign(FX().pulisciCliente(f.cliente), { id: f.cliente.id || '' }), righe: f.righe.filter(r => !r.bollo).map(r => ({ desc: r.desc, q: r.q, prezzo: r.prezzo })),
        totali: { compenso: -Math.abs(t.compenso), rivalsa: -Math.abs(t.rivalsa), imponibile: -imp, bollo: 0, totale: -imp, bolloDaVersare: !ca && N.bollo && FC().bolloNotaDovuto(imp) ? FC().BOLLO : 0, bolloDovuto: FC().bolloNotaDovuto(imp) && (ca || N.bollo) },
        emittente: f.emittente || FN().emittente(), createdAt: now };
    } else {
      const E = esito(), v = importoOra(), d = N.d, F = N.file;
      const cl = f ? Object.assign(FX().pulisciCliente(f.cliente), { id: f.cliente.id || '' }) : Object.assign(FX().pulisciCliente(d ? d.cliente : {}) || {}, { id: '' });
      const comp = d ? Math.abs(d.compenso) : v, riv = d ? Math.abs(d.rivalsa) : 0;
      o = { id, tipoDoc: 'nota-credito', serie: '', numero: /^\d{1,6}$/.test(s) ? +s : null, numTesto: FC().testo(s, 20), anno, data: N.data, stato: 'emessa', forma: 'all',
        effetto: E.c1 ? 'c1' : 'c2', parziale: !!E.parziale, ritenuteFile: !!(d && d.trattenute && d.trattenute.length), rif: f ? f.id : '', rifNome: f ? FX().nome(f) : '', rifData: f ? f.data : '', cliente: cl, righe: [],
        totali: { compenso: -r2(comp), rivalsa: -r2(riv), imponibile: -r2(comp + riv), bollo: 0, totale: -v, bolloDaVersare: (d ? d.bollo > 0 : N.bollo && FC().bolloNotaDovuto(v)) ? FC().BOLLO : 0 },
        allegato: { tipo: F.tipo }, allDaCaricare: true, createdAt: now };
      await soldiriniFile.fset(FP().chiaveAll(id), { nome: FA().nomeStd(s, anno, F.tipo, 'Nota di credito'), tipo: FA().mime(F.tipo), blob: new Blob([F.bytes], { type: FA().mime(F.tipo) }) });
    }
    FX().salvaFattura(o);
    const nota = FX().fattura(id), c1 = o.effetto === 'c1';
    if (typeof logStorico === 'function') logStorico('Fattura', `${FX().titolo(nota)} salvata`);
    changed(); chiudi(); render();
    toast(c1 && f ? `✓ Nota di credito salvata: la ${FX().nome(f)} è annullata.` : '✓ Nota di credito salvata.');
    FN().dettaglio(f ? f.id : id);
    if (o.forma === 'copia' || o.forma === 'carta') FP().dopoSalvataggio(id); else FP().caricaAllegato(id).catch(() => { });
  }
  async function esci() {
    if (!N) return chiudi();
    if (!N.sporco && N.modo === 'app') return chiudi();
    const v = await ask(N.modo === 'app' ? 'Esco senza salvare? La fattura resta com’era.' : 'Esco senza salvare? Il file non resta in Soldirini.',
      [{ t: 'Esci senza salvare', v: 'esci' }, { t: N.modo === 'app' ? 'Torna alla nota' : 'Torna alla nota', v: 'torna', cls: 'ghost' }]);
    if (v === 'esci') chiudi();
  }

  // ======================= dettaglio della nota (02 §3.3), dentro la finestra delle fatture =======================
  function htmlDet(n) {
    const f = n.rif ? FX().fattura(n.rif) : null, c1 = n.effetto === 'c1', t = n.totali;
    const tag = c1 ? '<span class="fatag mut">Nota di credito</span>' : '<span class="fatag warn">Da vedere con il commercialista</span>';
    const kv = (a, b, cl = '') => `<div class="kv ${cl}"><span>${a}</span>${b}</div>`;
    const rif = f ? `<button type="button" class="lnk" data-faapri="${esc(f.id)}">${esc(FX().nome(f))}</button>` : `<span>${esc(n.rifNome || '—')}</span>`;
    let h = `<div class="card facard"><h3>${esc(n.cliente.nome || 'Cliente')} ${tag}</h3>` + kv('Data', `<b>${gm(n.data)}</b>`) +
      (n.rif || n.rifNome ? kv(c1 ? 'Annulla la fattura' : 'Riferita alla fattura', rif) : '') + kv('Importo', `<b>${FX().meno(t.totale)}</b>`, 'big') +
      (t.bolloDaVersare ? kv('Bollo della nota', `<b>${eur(t.bolloDaVersare)}</b>`) : n.forma === 'carta' && t.bolloDovuto ? kv('Bollo della nota', '<b>marca da 2,00 €</b>') : '');
    if (!c1) h += `<p class="sm faavv" role="note">⚠ Nota ${esc(FX().nome(n))} su fattura già pagata (o parziale): da vedere con il commercialista.</p>`;
    if (!c1 && f && FX().carta(f) && f.stato === 'pagata') h += `<p class="sm faavv">${esc(TS)}</p>`;
    h += (n.forma !== 'all' ? '<div class="acts"><button type="button" class="btn ghost sm" data-fd="doc">Vedi il documento</button></div>' : '') + '</div>';
    if (FP()) h += FP().scheda(n);
    if (n.forma !== 'carta') h += '<div class="acts"><button type="button" class="btn ghost" data-fd="ntogli">L’ho salvata per sbaglio</button></div>';
    return h;
  }
  async function azione(a, n) {
    if (a === 'ntogli' && FX().nota(n)) {
      const f = n.rif ? FX().fattura(n.rif) : null;
      const ok = await conferma(n.effetto === 'c1' && f ? `Togliere la nota ${FX().nome(n)} da Soldirini? La fattura ${FX().nome(f)} torna in arrivo.` : `Togliere la nota ${FX().nome(n)} da Soldirini?`, 'Togli la nota', 'danger');
      if (ok) { FX().nelCestino(n.id); FN().chiudi(); toast('Nota tolta da Soldirini: la recuperi dal cestino per 30 giorni.'); if (f) FN().dettaglio(f.id); }
      return true;
    }
    return false;
  }

  // ======================= eventi =======================
  $('ncClose').onclick = esci;
  $('ncModal').addEventListener('click', e => {
    if (e.target.id === 'ncModal') return esci();
    const b = e.target.closest('button'); if (!b || !N) return;
    if (b.hasAttribute('data-ncsalva')) return salva();
    if (b.hasAttribute('data-ncannulla')) return esci();
    if (b.hasAttribute('data-ncxml')) { const fid = N.fid; chiudi(); FA().scegli({ notaPer: fid }); return; }
    if (b.hasAttribute('data-nctutte')) { leggi(); N.tutte = true; disegna(); $('ncBody').querySelector('[data-ncf]')?.focus(); return; }
    if (b.dataset.ncf) { leggi(); N.scelta = b.dataset.ncf; N.sporco = true; N.err.ncScelta = ''; if (N.scelta !== 'no' && N.gia === N.scelta) N.gia = null; disegna(); $('ncBody').querySelector(`[data-ncf="${b.dataset.ncf}"]`)?.focus(); if (N.err.ncData) segna('ncData'); return; }
  });
  $('ncModal').addEventListener('input', e => {
    if (!N) return; N.sporco = true; leggi();
    if (e.target.id === 'ncNum') { const p = $('ncNomeStd'); if (p && N.file) { p.hidden = !String(N.numero).trim(); p.textContent = `Si salva come «${FA().nomeStd(N.numero, annoN(), N.file.tipo, 'Nota di credito')}».`; } }
  });
  $('ncModal').addEventListener('change', e => {
    if (!N) return; N.sporco = true; leggi();
    if (e.target.id === 'ncBollo') return;
    if (e.target.id === 'ncData') { if (N.err.ncData) segna('ncData'); }
  });
  $('ncModal').addEventListener('focusout', e => {
    if (!N) return; const id = e.target.id; if (!id) return; leggi();
    if (id === 'ncImp') { const v = FA().leggiNum(e.target.value); if (Number.isFinite(v) && FA().mostra(v) !== e.target.value) { e.target.value = FA().mostra(v); N.importo = e.target.value; } }
    if (['ncNum', 'ncData', 'ncImp'].includes(id)) {
      segna(id);
      // numero NC e importo cambiano gli avvisi e l'esito: si ridisegnano solo quelle parti, il campo resta com'è
      if (id === 'ncNum' && N.modo === 'app' && N.carta) { const t = document.createElement('div'); t.innerHTML = htmlApp(); const a = t.querySelector('#ncAvv'); if (a && $('ncAvv')) $('ncAvv').replaceWith(a); }
      if (id === 'ncImp' && N.modo === 'pdf') { const t = document.createElement('div'); t.innerHTML = htmlImport(); for (const k of ['ncEsito']) { const x = t.querySelector('#' + k), y = $(k); if (x && y) y.replaceWith(x); else if (x || y) { disegna(); break; } } }
    }
  });
  document.addEventListener('keydown', e => { if (e.key !== 'Escape' || $('ncModal').hidden || !$('dlg').hidden) return; esci(); e.stopPropagation(); }, true);

  g.FattNota = { inizia, apri, apriImport, chiudi, htmlDet, azione, annullabile, importoDi, stato: () => N };
})(window);
