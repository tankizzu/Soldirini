'use strict';
// ================= P2a Partita IVA (v27) · clienti: elenco e finestra «Nuovo cliente» =================
// Disegno e testi: consegne/02-piva-p2-t93.md §4; dati minimi e controlli: consegne/03-piva-p2-t93.md F1-F6 (niente telefono,
// email, PEC, data di nascita, note); specifica unica §2.3. Dati in fatture.js (D().clienti).
(function (g) {
  const FC = () => g.FattCalc, FX = () => g.Fatture;
  const TIPO = { azienda: 'Azienda o professionista', persona: 'Persona', estero: 'Estero' };
  const TIPO_CORTO = { azienda: 'Azienda', persona: 'Persona', estero: 'Estero' };
  const ER = {
    nome: 'Scrivi il nome del cliente.', pivaL: 'La partita IVA ha 11 cifre.', pivaC: 'Controlla la partita IVA: l’ultima cifra non torna.',
    cfL: 'Il codice fiscale ha 16 caratteri.', cfC: 'Controlla il codice fiscale: l’ultimo carattere non torna.', cap: 'Il CAP ha 5 cifre.',
    prov: 'Scrivi la sigla della provincia, per esempio MI.', naz: 'Scrivi la nazione con 2 lettere, per esempio DE.',
    cfPaz: 'Scrivi il codice fiscale del paziente: va sulla fattura.' // P5 (02 t98 §6.2)
  };
  // P5 (02 t98 §5.3): «Altra dicitura» del cliente estero, scritta una volta e messa su ogni sua copia
  const AIUTO_DIC = 'Per esempio «Inversione contabile – art. 7-ter DPR 633/1972» per un’impresa dell’Unione europea, o «Operazione non soggetta – art. 7-ter DPR 633/1972» fuori dall’Unione. Se non sai quale, chiedi al commercialista.';
  const sanitaria = () => !!(g.Piva && g.Piva.conf && g.Piva.conf().sanitaria === true);
  const NAZ_IT = /^(it|italia|italy)$/i;

  // ======================= elenco (02 §4.1) =======================
  function quante(c) {
    const L = FX().vive().filter(f => f.cliente.id === c.id && f.stato !== 'bozza' && !FX().nota(f)); // P5: le note di credito non si contano
    const n = L.filter(f => !FX().pf(f)).length, p = L.length - n;
    return n ? (n === 1 ? '1 fattura' : `${n} fatture`) : p ? (p === 1 ? '1 pro-forma' : `${p} pro-forma`) : '';
  }
  const ident = c => c.tipo === 'azienda' ? (c.piva ? `P.IVA ${c.piva}` : '') : c.tipo === 'persona' ? (c.cf ? `C.F. ${c.cf}` : '') : (c.naz || '');
  function htmlElenco() {
    const L = FX().clienti().sort((a, b) => a.nome.localeCompare(b.nome, 'it'));
    const righe = L.map(c => {
      const p = c.pid ? prog(c.pid) : null;
      return `<button type="button" class="fariga clriga" data-clmod="${esc(c.id)}"><span class="far1"><b>${p ? `<i class="cldot" style="--c:${colOk(p.colore)}" aria-hidden="true"></i>` : ''}${esc(c.nome)}</b><span class="muted sm">${esc(quante(c))}</span></span>
        <span class="far2">${esc([TIPO_CORTO[c.tipo], ident(c)].filter(Boolean).join(' · '))}</span></button>`;
    }).join('');
    return `<button type="button" class="indietro" data-faelenco="" aria-label="Indietro alle fatture"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg><span>Indietro</span></button>
      <div class="monthbar"><h2>Clienti</h2></div>
      ${L.length ? `<div class="card falista">${righe}</div>` : '<div class="card favuoto"><p>Nessun cliente. Li aggiungi qui o mentre fai una fattura.</p></div>'}
      <div class="acts"><button type="button" class="btn" data-clnuovo="">+ Nuovo cliente</button></div>`;
  }

  // ======================= finestra (02 §4.2) =======================
  document.body.insertAdjacentHTML('beforeend', '<div class="modal" id="clModal" hidden><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="clTitle"><div class="sheethead"><h2 id="clTitle">Nuovo cliente</h2><button type="button" class="x" id="clClose" aria-label="Chiudi">×</button></div><div id="clBody"></div></div></div>');
  let S = null; // {id, c (valori dei campi), pid, err:{}, poi}
  const vuoto = () => ({ tipo: 'azienda', nome: '', piva: '', cf: '', ivaEstero: '', via: '', cap: '', comune: '', prov: '', naz: 'Italia' });
  // dati della società del progetto (rimborsi): nome, via, città, codice fiscale o partita IVA
  function datiProgetto(pid) {
    const p = pid ? prog(pid) : null, A = p && p.rimborso && p.rimborso.assoc; if (!A) return null;
    const nome = FC().testo(A.nome || A.nomeBig || A.riga1, 80); if (!nome) return null;
    const id = String(A.cf || '').replace(/\s/g, '').toUpperCase();
    return { p, v: { nome, via: FC().testo(A.via, 80), comune: FC().testo(A.citta, 60), ...(FC().pivaOk(id) ? { tipo: 'azienda', piva: id } : FC().cfOk(id) ? { tipo: 'persona', cf: id } : {}) } };
  }
  function apri(o = {}) {
    const c = o.id ? FX().cliente(o.id) : null;
    const d = !c && o.dati ? o.dati : null; // P3: dati letti da un file, da correggere senza salvarli nell'elenco (02 t95 §2.3)
    S = { id: c ? c.id : null, pid: c ? c.pid : o.pid || '', err: {}, poi: o.poi || null, soloDati: !!(d && o.soloDati),
      c: c ? Object.assign(vuoto(), c, { naz: c.naz === 'IT' ? 'Italia' : c.naz }) : d ? Object.assign(vuoto(), d, { naz: !d.naz || d.naz === 'IT' ? 'Italia' : d.naz }) : vuoto() };
    $('clTitle').textContent = c ? 'Modifica cliente' : d ? 'Cliente della fattura' : 'Nuovo cliente';
    disegna(); $('clModal').hidden = false; document.body.classList.add('noscroll');
    // se intanto si scrive già in un campo della finestra, il focus non si sposta (54: il fotogramma può arrivare tardi)
    requestAnimationFrame(() => { const a = document.activeElement; if (!($('clModal').contains(a) && a.matches('input,select,textarea'))) $('clNome')?.focus(); });
  }
  function chiudi() { $('clModal').hidden = true; S = null; if ($('faModal')?.hidden !== false && $('fzModal')?.hidden !== false && $('pjModal').hidden && $('evModal').hidden) document.body.classList.remove('noscroll'); }
  const campo = (id, et, v, x = '') => `<label for="${id}">${et}</label><input id="${id}" value="${esc(v)}" autocomplete="off" aria-describedby="${id}Err"${x}><p class="sm err pverr" id="${id}Err" role="alert"${S.err[id] ? '' : ' hidden'}>${esc(S.err[id] || '')}</p>`;
  function disegna() {
    const c = S.c, t = c.tipo, dp = !S.id ? datiProgetto(S.pid) : null;
    let h = dp ? `<div class="note clprog"><span>Dati della società del progetto ${esc(dp.p.nome)}: usali?</span> <button type="button" class="btn ghost sm" data-clusa="">Usa questi dati</button></div>` : '';
    if (S.id) h += '<p class="sm muted" style="margin-top:0">Le fatture già fatte tengono i dati di allora.</p>';
    if (S.soloDati) { S.err = Object.assign({}, S.err); }
    h += `<fieldset class="pvfs"><legend class="vh">Tipo di cliente</legend><div class="pvpills" role="radiogroup" aria-label="Tipo di cliente">${Object.entries(TIPO).map(([k, n]) => `<label class="pvpill"><input type="radio" name="clTipo" value="${k}"${t === k ? ' checked' : ''}><span>${n}</span></label>`).join('')}</div></fieldset>`;
    h += campo('clNome', t === 'azienda' ? 'Ragione sociale o nome' : t === 'persona' ? 'Nome e cognome' : 'Nome', c.nome, ' maxlength="80" autocapitalize="words"');
    if (t === 'azienda') h += campo('clPiva', 'Partita IVA', c.piva, ' inputmode="numeric" maxlength="11"');
    if (t === 'persona') h += campo('clCf', 'Codice fiscale', c.cf, ' maxlength="16" autocapitalize="characters"');
    if (t === 'estero') h += campo('clIva', 'Numero IVA (facoltativo)', c.ivaEstero, ' maxlength="30" autocapitalize="characters"');
    h += campo('clVia', 'Via e numero', c.via, ' maxlength="80"');
    h += `<div class="g2"><div>${campo('clCap', 'CAP', c.cap, t === 'estero' ? ' maxlength="12"' : ' inputmode="numeric" maxlength="5"')}</div>${t === 'estero' ? '' : `<div>${campo('clProv', 'Provincia', c.prov, ' maxlength="2" autocapitalize="characters"')}</div>`}</div>`;
    h += campo('clComune', 'Comune', c.comune, ' maxlength="60"') + campo('clNaz', 'Nazione', c.naz, ' maxlength="20"');
    if (t === 'estero') h += `<label for="clDic">Altra dicitura (te la dà il commercialista)</label><textarea id="clDic" rows="2" maxlength="200" aria-describedby="clDicAiuto">${esc(c.dicitura || '')}</textarea><p class="sm muted" id="clDicAiuto">${esc(AIUTO_DIC)}</p>`;
    h += '<p class="sm muted">Telefono ed email non servono: per mandare la fattura usi «Invia» del telefono.</p>';
    h += `<div class="acts"><button type="button" class="btn" data-clsalva="">${S.soloDati ? 'Usa questi dati' : 'Salva il cliente'}</button><button type="button" class="btn ghost" data-clann="">Annulla</button>${S.id ? '<button type="button" class="btn danger" data-clelim="">Elimina</button>' : ''}</div>`;
    $('clBody').innerHTML = h;
  }
  function leggi() {
    const q = id => $(id) ? $(id).value : null, c = S.c, r = $('clBody').querySelector('input[name=clTipo]:checked');
    if (r) c.tipo = r.value;
    for (const [id, k] of [['clNome', 'nome'], ['clPiva', 'piva'], ['clCf', 'cf'], ['clIva', 'ivaEstero'], ['clVia', 'via'], ['clCap', 'cap'], ['clProv', 'prov'], ['clComune', 'comune'], ['clNaz', 'naz'], ['clDic', 'dicitura']]) if (q(id) != null) c[k] = q(id);
  }
  // un campo: '' se va bene, altrimenti il messaggio (mai un valore indovinato, 03 F2)
  function errore(id) {
    const c = S.c, t = c.tipo, v = s => String(s ?? '').replace(/\s/g, '');
    switch (id) {
      case 'clNome': return FC().testo(c.nome, 80) ? '' : ER.nome;
      case 'clPiva': { const x = v(c.piva); return !/^\d{11}$/.test(x) ? ER.pivaL : FC().pivaOk(x) ? '' : ER.pivaC; }
      case 'clCf': { const x = v(c.cf).toUpperCase(); if (!x && sanitaria()) return ER.cfPaz; return /^\d{11}$/.test(x) ? (FC().pivaOk(x) ? '' : ER.cfC) : x.length !== 16 ? ER.cfL : FC().cfOk(x) ? '' : ER.cfC; }
      case 'clCap': { const x = String(c.cap ?? '').trim(); return !x ? '' : t === 'estero' ? (/^[A-Za-z0-9 -]{2,12}$/.test(x) ? '' : ER.cap) : /^\d{5}$/.test(x) ? '' : ER.cap; }
      case 'clProv': { const x = String(c.prov ?? '').trim(); return !x || /^[A-Za-z]{2}$/.test(x) ? '' : ER.prov; }
      case 'clNaz': { const x = String(c.naz ?? '').trim(); return !x || NAZ_IT.test(x) || /^[A-Za-z]{2}$/.test(x) ? '' : ER.naz; }
      default: return '';
    }
  }
  function mostra(id) { const e = errore(id); S.err[id] = e; const p = $(id + 'Err'), el = $(id); if (p) { p.textContent = e; p.hidden = !e; } if (el) el.setAttribute('aria-invalid', e ? 'true' : 'false'); return e; }
  function salva() {
    leggi(); const ids = ['clNome', 'clPiva', 'clCf', 'clIva', 'clVia', 'clCap', 'clProv', 'clComune', 'clNaz'].filter(id => $(id));
    const primo = ids.find(id => mostra(id)); if (primo) { $(primo).focus(); return; }
    const c = S.c, t = c.tipo, naz = String(c.naz || '').trim();
    const v = FX().pulisciCliente({
      tipo: t, nome: c.nome, piva: t === 'azienda' ? c.piva : '', cf: t === 'persona' ? c.cf : '', ivaEstero: t === 'estero' ? c.ivaEstero : '',
      via: c.via, cap: String(c.cap || '').trim().toUpperCase(), comune: c.comune, prov: t === 'estero' ? '' : String(c.prov || '').trim().toUpperCase(),
      naz: NAZ_IT.test(naz) ? 'IT' : naz.toUpperCase(), ...(t === 'estero' ? { dicitura: c.dicitura, lingua: c.lingua } : {})
    });
    if (t === 'estero') v.cap = FC().testo(String(c.cap || '').toUpperCase().replace(/[^A-Z0-9 -]/g, ''), 12);
    if (S.soloDati) { const poi = S.poi; chiudi(); if (poi) poi(v); return; }
    const id = S.id || uid(), now = Date.now(), prima = FX().CL()[id] || {};
    FX().CL(true)[id] = Object.assign({}, v, { id, pid: S.pid || '', createdAt: prima.createdAt || now, updatedAt: now });
    const poi = S.poi; chiudi(); changed(); render(); toast('✓ Cliente salvato.');
    if (poi) poi(id);
  }
  async function elimina() {
    const c = FX().cliente(S.id); if (!c) return chiudi();
    const n = FX().vive().filter(f => f.cliente.id === c.id && f.stato !== 'bozza').length;
    const ok = await conferma(`Elimino il cliente ${c.nome}?${n ? ` ${n === 1 ? 'La sua fattura resta' : `Le sue ${n} fatture restano`} con i dati di allora.` : ''}`, 'Elimina il cliente', 'danger');
    if (!ok) return;
    const now = Date.now(); FX().CL()[c.id] = Object.assign({}, FX().CL()[c.id], { deleted: true, deletedAt: now, updatedAt: now });
    if (typeof logStorico === 'function') logStorico('Cliente', 'Cliente nel cestino per 30 giorni');
    chiudi(); changed(); render(); toast('Cliente nel cestino: lo recuperi per 30 giorni.');
  }
  $('clClose').onclick = chiudi;
  $('clModal').addEventListener('click', e => {
    if (e.target.id === 'clModal') return chiudi();
    const b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-clsalva')) salva(); else if (b.hasAttribute('data-clann')) chiudi(); else if (b.hasAttribute('data-clelim')) elimina();
    else if (b.hasAttribute('data-clusa')) { leggi(); const dp = datiProgetto(S.pid); if (dp) { Object.assign(S.c, dp.v); S.err = {}; disegna(); $('clNome').focus(); } }
  });
  $('clModal').addEventListener('change', e => { if (e.target.name === 'clTipo') { leggi(); S.err = {}; disegna(); $('clBody').querySelector('input[name=clTipo]:checked')?.focus(); } });
  $('clModal').addEventListener('focusout', e => { const id = e.target.id; if (!S || !id || !id.startsWith('cl') || e.target.name === 'clTipo') return; leggi(); if (String(e.target.value || '').trim() || S.err[id]) mostra(id); });
  document.addEventListener('click', e => {
    const b = e.target.closest(':is(#v-fat, #fatBody) :is([data-clmod], [data-clnuovo])'); if (!b) return;
    apri(b.dataset.clmod ? { id: b.dataset.clmod } : {});
  });
  g.Clienti = { htmlElenco, apri, chiudi, datiProgetto, TIPO_CORTO, ident };
})(window);
