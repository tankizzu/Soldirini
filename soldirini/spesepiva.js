'use strict';
// ================= Soldirini 77 · Spese dell'attività della partita IVA ordinaria (O3; prototipo di 02 approvato da Ste il 23/12/2026) =================
// Regole di 04 (consegne/04-regole-piva-ordinaria-2026-12-22.md §3, §11 punti 2-3): i conti sono in pivaordcalc.js (spesa, costi,
// speseTra). Privacy di 03 (consegne/03-piano-piva-ordinaria.md PO-1…PO-11): la raccolta spesePiva sta solo nei dati dell'app (DB, Drive,
// copie); mai nell'indirizzo, in localStorage o nella console. Una spesa cancellata resta solo come segno, senza descrizione né importi.
// Qui: la riga e il pulsante in Tasse › «Partita IVA · ordinario», il foglio con l'elenco e il foglio della spesa.
(function () {
  const O = () => window.PivaOrdCalc;
  const SP = () => D().spesePiva || (D().spesePiva = {}), leggi = () => D().spesePiva || {}; // chi legge non crea la raccolta
  const NOMI = { lavoro: 'Lavoro', auto: 'Auto', tel: 'Telefono e internet', vitto: 'Vitto e alloggio', taxi: 'Taxi o NCC', altro: 'Altro' };
  const E = v => eur(v).replace(/\s/g, '\u00a0');
  const scritto = v => v > 0 || v === 0 ? eur(v).replace(/\s*€/, '') : '';
  const meseNome = ym => { const m = MESI[+ym.slice(5, 7) - 1]; return m[0].toUpperCase() + m.slice(1); };
  const giorno = d => `${+d.slice(8)} ${MESI[+d.slice(5, 7) - 1].slice(0, 3)}`;
  const attiva = () => !!(window.Piva && Piva.attiva && Piva.attiva() && Piva.conf().regime === 'ord');

  // compensi dell'anno senza IVA, per il tetto del 2% di vitto e alloggio: gli incassi della partita IVA meno IVA e bollo delle fatture
  function compensi(y) {
    let inc = 0; try { inc = Piva.incassi(y).inc; } catch (e) { return 0; }
    if (window.Fatture && Fatture.attive()) for (const f of Fatture.vive()) {
      if (!Fatture.contata(f) || !String(f.dataIncasso || '').startsWith(String(y)) || !f.totali) continue;
      inc -= (+f.totali.iva || 0) + (+f.totali.bollo || 0);
    }
    return Math.max(0, r2(inc));
  }
  // fatture dell'ordinario dell'anno con IVA e senza IVA insieme: l'IVA delle spese si recupera solo in parte (pro-rata, 04 §1)
  function proRata(y) {
    if (!(window.Fatture && Fatture.attive())) return false; let con = false, senza = false;
    for (const f of Fatture.vive()) {
      if (f.stato === 'bozza' || !String(f.data || '').startsWith(String(y)) || !f.regole || f.regole.regime !== 'ord') continue;
      if (f.regole.iva && f.regole.iva.esente) senza = true; else if (+(f.totali && f.totali.iva) > 0) con = true;
    }
    return con && senza;
  }
  // periodo dei totali: 'tri' = i 3 mesi dell'IVA di oggi (di base), 'anno' = l'anno intero
  let PER = 'tri';
  function periodo(p) {
    const T = O().trimestre(today());
    return p === 'anno' ? { y: T.y, da: `${T.y}-01-01`, a: `${T.y}-12-31`, nome: `Anno ${T.y}` }
      : { y: T.y, da: T.da, a: T.a, nome: `${meseNome(T.da.slice(0, 7))} – ${MESI[+T.a.slice(5, 7) - 1]}`, primo: MESI[+T.da.slice(5, 7) - 1] };
  }
  const conti = p => { const q = periodo(p); return Object.assign(q, O().speseTra(leggi(), q.da, q.a, compensi(q.y))); };

  // ---------- testi di una spesa ----------
  const pn = p => String(p).replace('.', ','), pct = (p, tutto) => p >= 100 ? tutto : pn(p) + '%';
  function sotto(s) {
    const [pI, pC] = O().percDi(s), x = O().spesa(s), tipo = s.desc.trim().toLowerCase() === NOMI[s.tipo].toLowerCase() ? '' : NOMI[s.tipo];
    const parti = [giorno(s.data)]; if (tipo) parti.push(tipo);
    let avv = '';
    if (x.avvisi.includes('contanti')) { parti.push('pagato in contanti'); avv = 'Non conta: pagato in contanti'; if (s.tipo === 'vitto' && s.fattura === true) { parti.push('con fattura', 'IVA recuperata tutta'); avv = 'Il costo non conta: pagato in contanti'; } } // 80 · M1 (04): in contanti il costo non conta, l'IVA con la fattura sì
    else {
      if (x.avvisi.includes('ammortamento')) avv = 'Si divide in più anni: chiedi al commercialista';
      else parti.push(pC >= 100 ? 'conta tutto' : `conta ${pn(pC)}% del costo`);
      if (s.tipo === 'vitto') parti.push(s.fattura === true ? 'con fattura' : 'senza fattura'); // 80 · M1 (02)
      parti.push(pI >= 100 ? 'IVA recuperata tutta' : pI > 0 ? `IVA recuperata ${pn(pI)}%` : 'IVA no');
    }
    return { testo: parti.join(' · '), avv };
  }
  function riga(s) {
    const t = sotto(s);
    return `<button type="button" class="sparow" data-spf="${esc(s.id)}"><span class="tx"><b>${esc(s.desc)}</b><small>${esc(t.testo)}</small>${t.avv ? `<small class="spaAvv">${t.avv}</small>` : ''}</span><b class="spaImp">${E(s.imponibile)}\u00a0›</b></button>`;
  }

  // ---------- foglio con l'elenco ----------
  const DOC = '<span class="srTondo spaTondo" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" focusable="false" style="--f:transparent"><path class="f" d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/></svg></span>';
  function disegnaLista() {
    const b = $('spaBody'); if (!b) return;
    if (!O().speseVive(leggi()).length) {
      b.innerHTML = `<section class="card spaVuoto">${DOC}<h3>Ancora nessuna spesa dell’attività</h3><p class="muted">Segna qui quello che compri per lavorare: software, telefono, auto, pranzi di lavoro. Ti servono le fatture con la tua partita IVA.</p><p class="muted">Non cambiano i conti del mese: abbassano le tasse della partita IVA.</p></section>`;
      $('spaNew').textContent = 'Aggiungi la prima spesa'; return;
    }
    const C = conti(PER), A = periodo('anno'), T = periodo('tri');
    let h = `<section class="card spaTot" aria-labelledby="spaQT"><h3 id="spaQT">Quanto contano</h3><div class="pvpills spaPer" role="group" aria-label="Periodo">
      ${[['tri', T.nome], ['anno', A.nome]].map(([k, t]) => `<button type="button" class="fapill${PER === k ? ' on' : ''}" data-spaper="${k}" aria-pressed="${PER === k}">${t}</button>`).join('')}</div>
      <div class="kv big"><span>Spese che contano</span><b>${E(C.costo)}</b></div><div class="kv"><span>IVA delle spese che recuperi</span><b>${E(C.ivaDetr)}</b></div>
      <p class="muted sm">Non cambiano i conti del mese: servono solo per le tasse della partita IVA.</p>
      ${proRata(C.y) ? '<p class="sm spaAvv">⚠ Hai fatture con IVA e fatture senza IVA: l’IVA delle spese si recupera solo in parte. Chiedi al commercialista quanta.</p>' : ''}</section>`;
    const mesi = []; for (const s of C.spese) { const ym = s.data.slice(0, 7); if (!mesi.length || mesi[mesi.length - 1][0] !== ym) mesi.push([ym, []]); mesi[mesi.length - 1][1].push(s); }
    const vitto = C.spese.some(s => s.tipo === 'vitto' && !(s.contanti));
    mesi.forEach(([ym, L], i) => {
      h += `<section class="card spaMese" aria-labelledby="spaM${ym}"><h3 id="spaM${ym}">${meseNome(ym)}</h3>${L.map(riga).join('')}` +
        (vitto && i === mesi.length - 1 ? `<p class="muted sm">Vitto e alloggio contano al massimo il 2% dei compensi: nel ${C.y} fino a ${E(C.tettoVitto)}.</p>` : '') + '</section>';
    });
    if (!mesi.length) h += `<p class="muted sm">${PER === 'tri' ? `Nessuna spesa da ${T.primo}.` : `Nessuna spesa nel ${A.y}.`}</p>`;
    b.innerHTML = h; $('spaNew').textContent = 'Aggiungi una spesa';
  }
  function chiudiTutto() { if ([...document.querySelectorAll('.modal')].every(m => m.hidden)) document.body.classList.remove('noscroll'); }
  function apriLista() { if (!attiva()) return; PER = 'tri'; disegnaLista(); $('spaModal').hidden = false; $('spaModal').querySelector('.sheet').scrollTop = 0; document.body.classList.add('noscroll'); }
  function chiudiLista() { $('spaModal').hidden = true; chiudiTutto(); }

  // ---------- foglio della spesa ----------
  let F = null; // {id ('' = nuova), tipo}
  const leggiImp = id => { const t = $(id).value.trim(); if (!t) return null; const v = leggiNumero(t, true); return v == null ? NaN : v; };
  function bozza() {
    const imp = leggiImp('spfImp'), iva = leggiImp('spfIva'), perc = leggiImp('spfPerc');
    return { tipo: F.tipo, perc: F.tipo === 'altro' ? perc : undefined, imponibile: imp > 0 ? imp : 0, iva: iva > 0 ? iva : 0, contanti: $('spfCont').checked, bene: $('spfBene').checked, fattura: F.tipo === 'vitto' && $('spfFatt').checked };
  }
  function quantoConta() {
    const s = bozza(), x = O().spesa(s), [pI, pC] = O().percDi(s), kv = (a, b, c = '') => `<div class="kv ${c}"><span>${a}</span><b>${b}</b></div>`;
    let h = '<h3>Quanto conta</h3>';
    if (x.avvisi.includes('contanti')) h += kv('Costo che conta', E(0)) + kv('IVA che recuperi', E(x.ivaDetr)) + /* 80 · M1: con la fattura l'IVA si recupera anche in contanti (04) */
      '<p class="sm spaAvv">⚠ Dal 2025 vitto, alloggio, viaggi e trasporti pagati in contanti non contano per le tasse. La prossima volta paga con carta o bonifico.</p>';
    else if (x.avvisi.includes('ammortamento')) h += kv(`IVA che recuperi${pI > 0 ? ` (${pct(pI, 'tutta')})` : ''}`, E(x.ivaDetr)) + kv('Costo che conta quest’anno', 'da chiedere', 'spaChiedi') +
      '<p class="sm spaAvv">⚠ Un bene sopra 516,46 € si divide in più anni. Soldirini per ora non lo conta nel costo: chiedi al commercialista quanto conta ogni anno.</p>';
    else {
      h += kv(`Costo che conta (${pct(pC, 'tutto')})`, E(x.costo)) + kv(`IVA che recuperi${pI > 0 ? ` (${pct(pI, 'tutta')})` : ''}`, E(x.ivaDetr));
      if (s.tipo === 'auto') h += '<p class="muted sm">Per l’auto usata anche per te l’app fa una stima semplice. Se la compri, chiedi al commercialista: il costo si divide in più anni.</p>';
    }
    $('spfConta').innerHTML = h;
  }
  function pastiglie() {
    $('spfTipi').innerHTML = Object.entries(NOMI).map(([k, t]) => `<label class="pvpill"><input type="radio" name="spfTipo" value="${k}"${F.tipo === k ? ' checked' : ''}><span>${t}</span></label>`).join('');
    $('spfPercBox').hidden = F.tipo !== 'altro'; $('spfFattBox').hidden = F.tipo !== 'vitto';
  }
  function apri(id) {
    if (!attiva()) return; const s = id ? O().speseVive(leggi()).find(x => x.id === id) : null; if (id && !s) return;
    F = { id: id || '', tipo: s ? s.tipo : 'lavoro' };
    $('spfTit').textContent = s ? 'Spesa dell’attività' : 'Nuova spesa dell’attività';
    $('spfDesc').value = s ? s.desc : ''; $('spfData').value = s ? s.data : today();
    $('spfPerc').value = s && s.tipo === 'altro' ? String(s.perc).replace('.', ',') : '';
    $('spfImp').value = s ? scritto(s.imponibile) : ''; $('spfIva').value = s ? scritto(s.iva) : '';
    $('spfCont').checked = !!(s && s.contanti); $('spfBene').checked = !!(s && s.bene); $('spfFatt').checked = !!(s && s.fattura === true);
    $('spfDel').hidden = !s; $('spfErr').hidden = true; pastiglie(); quantoConta();
    $('spfModal').hidden = false; $('spfModal').querySelector('.sheet').scrollTop = 0; document.body.classList.add('noscroll');
    if (!s) $('spfDesc').focus({ preventScroll: true });
  }
  function chiudi() { $('spfModal').hidden = true; F = null; chiudiTutto(); }
  function err(t, id) { $('spfErr').textContent = t; $('spfErr').hidden = false; vaiAlCampo(id); }
  function dopo(id, prima, msg) {
    chiudi(); changed(); render(); disegnaLista();
    toastAzione(msg, 'Annulla', () => { SP()[id] = prima ? Object.assign({}, prima, { updatedAt: Date.now() }) : { id, deleted: true, updatedAt: Date.now() }; changed(); render(); disegnaLista(); });
  }
  function salva() {
    if (!F) return; const prima = F.id ? leggi()[F.id] : null; if (F.id && (!prima || prima.deleted)) return chiudi();
    const desc = $('spfDesc').value.trim(), data = $('spfData').value, imp = leggiImp('spfImp'), iva = leggiImp('spfIva'), perc = leggiImp('spfPerc');
    if (!desc) return err('Scrivi cosa hai comprato.', 'spfDesc');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return err('Scegli la data della fattura.', 'spfData');
    if (F.tipo === 'altro' && !(perc != null && perc >= 0 && perc <= 100)) return err('Scrivi un numero da 0 a 100.', 'spfPerc');
    if (!(imp > 0 && imp < 1e7)) return err('Scrivi l’importo senza IVA, per esempio 82,00.', 'spfImp');
    if (iva !== null && !(iva >= 0 && iva < 1e7)) return err('Controlla l’IVA, per esempio 18,04.', 'spfIva');
    const id = F.id || uid(), ora = Date.now();
    const s = O().spesaPulita(id, { data, desc, tipo: F.tipo, perc: F.tipo === 'altro' ? perc : undefined, imponibile: r2(imp), iva: r2(iva || 0),
      contanti: $('spfCont').checked, bene: $('spfBene').checked, fattura: F.tipo === 'vitto' && $('spfFatt').checked, created: prima && prima.created || ora, updatedAt: ora });
    if (!s) return err('Controlla i dati della spesa.', 'spfDesc');
    SP()[id] = s; dopo(id, prima, '✓ Spesa salvata');
  }
  async function elimina() {
    if (!F || !F.id) return; const id = F.id, prima = leggi()[id];
    if (!await conferma('Eliminare questa spesa dell’attività?', 'Elimina', 'danger')) return;
    SP()[id] = { id, deleted: true, updatedAt: Date.now() }; // 03 PO-5: resta solo il segno, senza descrizione né importi
    dopo(id, prima, '✓ Spesa eliminata');
  }

  // ---------- fogli ----------
  document.body.insertAdjacentHTML('beforeend',
    '<div class="modal" id="spaModal" hidden><div class="sheet fasheet" role="dialog" aria-modal="true" aria-labelledby="spaTit"><div class="sheethead"><h2 id="spaTit">Spese dell’attività</h2><button type="button" class="x" id="spaClose" aria-label="Chiudi">×</button></div><div id="spaBody"></div><div class="spaAct"><button type="button" class="btn" id="spaNew">Aggiungi una spesa</button></div></div></div>' +
    '<div class="modal" id="spfModal" hidden><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="spfTit"><div class="sheethead"><h2 id="spfTit">Nuova spesa dell’attività</h2><button type="button" class="x" id="spfClose" aria-label="Chiudi">×</button></div>' +
    '<section class="card spfCard"><label>Descrizione<input id="spfDesc" maxlength="200" autocomplete="off" aria-describedby="spfDescN"></label><p class="muted sm" id="spfDescN">Per esempio «Toner stampante»: non serve il nome di chi te l’ha venduta.</p><label class="spfData">Data<input id="spfData" type="date"></label>' +
    '<fieldset class="pvfs"><legend>Che spesa è</legend><div class="pvpills" id="spfTipi"></div></fieldset>' +
    '<div id="spfPercBox" hidden><label>Quanto la usi per il lavoro? (%)<input id="spfPerc" inputmode="decimal" maxlength="5" autocomplete="off" aria-describedby="spfPercN"></label><p class="muted sm" id="spfPercN">La stessa percentuale vale per il costo e per l’IVA.</p></div>' +
    '<div class="g2 spfImp"><label>Senza IVA €<input id="spfImp" inputmode="decimal" autocomplete="off" aria-describedby="spfImpN"></label><label>IVA €<input id="spfIva" inputmode="decimal" autocomplete="off" aria-describedby="spfImpN"></label></div>' +
    '<p class="muted sm" id="spfImpN">Li trovi sulla fattura: deve avere la tua partita IVA.</p>' +
    // 80 · M1 (prototipo di 02 approvato da Ste il 27/12): solo con «Vitto e alloggio», spento all'inizio
    '<label class="fasw" for="spfFatt" id="spfFattBox" hidden><span class="tx"><span>Ho la fattura con la mia partita IVA</span><small>Così l’IVA si recupera. Lascialo spento per i pranzi con i clienti: sono spese di rappresentanza e la loro IVA non si recupera.</small></span><input type="checkbox" class="pvsw" role="switch" id="spfFatt"></label>' +
    '<label class="fasw" for="spfCont"><span class="tx"><span>Pagata in contanti</span><small>Vitto, alloggio, viaggi e trasporti pagati in contanti non contano.</small></span><input type="checkbox" class="pvsw" role="switch" id="spfCont"></label>' +
    '<label class="fasw" for="spfBene"><span class="tx"><span>Bene che dura, sopra 516,46&nbsp;€</span><small>Per esempio computer, mobili, attrezzi.</small></span><input type="checkbox" class="pvsw" role="switch" id="spfBene"></label></section>' +
    '<section class="card" id="spfConta" aria-live="polite"></section><button type="button" class="btn danger" id="spfDel" hidden>Elimina la spesa</button>' +
    '<p class="sm err" id="spfErr" role="alert" hidden></p><div class="spaAct"><button type="button" class="btn" id="spfOk">Salva la spesa</button></div></div></div>');
  $('spaClose').onclick = chiudiLista; $('spaNew').onclick = () => apri('');
  $('spfClose').onclick = chiudi; $('spfOk').onclick = salva; $('spfDel').onclick = elimina;
  for (const [m, f] of [['spaModal', chiudiLista], ['spfModal', chiudi]]) $(m).addEventListener('click', e => { if (e.target.id === m) f(); });
  $('spfModal').addEventListener('input', () => { if (F) { $('spfErr').hidden = true; quantoConta(); } });
  $('spfModal').addEventListener('change', e => { if (!F) return; if (e.target.name === 'spfTipo') { F.tipo = e.target.value; $('spfPercBox').hidden = F.tipo !== 'altro'; $('spfFattBox').hidden = F.tipo !== 'vitto'; } quantoConta(); });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-spa],[data-spf],[data-spaper]'); if (!b) return; const d = b.dataset;
    if ('spaper' in d) { PER = d.spaper === 'anno' ? 'anno' : 'tri'; disegnaLista(); $('spaBody').querySelector(`[data-spaper="${PER}"]`).focus({ preventScroll: true }); }
    else if ('spf' in d) apri(d.spf); else apriLista();
  });
  window.SpesePiva = { apriLista, apri, compensi, proRata, conti };
})();
