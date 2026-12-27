'use strict';
// ================= Voce 5 · «Prossime scadenze» per tutti: lista in Tasse, fogli, riga nel Riepilogo =================
// Prototipo approvato da Ste il 23/12/2026 (stile-scena/prototipo-scadenze); piano report/05-voce-scadenze-piano-2026-12-22.md; dati e
// avviso con le condizioni SC-1…SC-9 di 03. Le date e l'elenco sono in scadcalc.js. Dati in D().scadenze: il bollo dell'auto e i segni
// «Fatto». I segni della Partita IVA restano dove sono (piva.s<AAAA>). Segnare «Fatto» non crea spese e, tranne
// gli acconti della Partita IVA (come già nella sua scheda), non cambia nessun conto.
(function (g) {
  const SC = g.ScadCalc, E = v => eur(v).replace(/\s/g, '\u00a0');
  const SD = scrivi => { const d = D(); if (scrivi && !d.scadenze) d.scadenze = {}; return d.scadenze || {}; }; // chi legge non crea la raccolta

  // ---------- da dove vengono i dati (si leggono solo risultati già calcolati dall'app) ----------
  function irpefDi(y) {
    try { const O = g.Piva && Piva.ordDi ? Piva.ordDi(y) : null;
      const X = raccolta730(String(y)); if (!X || !X.n) return null; const S = StipCalc.stima730(X.dati);
      // 79 · A1: l'IRPEF di quell'anno è nel saldo della Partita IVA; restano solo gli acconti della cedolare, imposta a parte (04 del 26/12)
      if (O && O.unico) return { facoltativo: true, risultato: 0, acconto: null, cedolare: S.affitto ? TasseCalc.cedIsa(S.affitto.acconto) : null, conCed: false, quando: 'senza' };
      return SC.dal730(X, S, TasseCalc.daFarValere730(S, voci730(String(y)))); } catch (e) { return null; }
  }
  function pivaDi() {
    if (!g.Piva || !Piva.attiva()) return null;
    return { anno: Piva.conf().anno, stima: y => { try { return Piva.stimaDi(y); } catch (e) { return null; } }, spunte: Piva.spunte };
  }
  const ordDi = y => { try { return g.Piva && Piva.scadenzeOrd ? Piva.scadenzeOrd(y) : []; } catch (e) { return []; } };
  const elenco = avanti => SC.elenco({ oggi: today(), avanti, irpef: irpefDi, piva: pivaDi(), scadenze: SD(), altre: [-1, 0, 1].flatMap(n => [...(g.Casa ? Casa.scadenze(+today().slice(0, 4) + n) : []), ...ordDi(+today().slice(0, 4) + n)]) }); // altre: IMU della voce 6, Partita IVA ordinaria (78)

  // ---------- righe ----------
  const IC = {
    cal: '<rect class="f" x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    auto: '<path class="f" d="M4 16v-3l2-5.5A2 2 0 0 1 7.900 6h8.200a2 2 0 0 1 1.900 1.500L20 13v3a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M4.500 12.500h15M7 17v2M17 17v2M7.500 14.800h.01M16.500 14.800h.01"/>',
    casa: '<path class="f" d="M5 11v9h14v-9"/><path d="M3 12l9-8 9 8M10 20v-5h4v5"/>',
    doc: '<path class="f" d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>'
  };
  const FRECCIA = '<svg class="scfr" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
  const icona = t => `<span class="srTondo" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" focusable="false" style="--f:rgba(236,143,134,.45)">${IC[t === 'bollo' ? 'auto' : t === 'imu' ? 'casa' : t === '730' || t === 'redditi' || t === 'iva' ? 'doc' : 'cal']}</svg></span>`;
  const unita = t => t.replace(/(il |l’)(\d+º?) /g, (x, a, g) => a.replace(' ', '\u00a0') + g + '\u00a0'); // la data va a capo tutta insieme (02, voce 6 N2)
  const testo = (v, o) => { const s = SC.sotto(v, today(), o.anno);
    return `<b>${esc(v.titolo).replace(/ · /g, '\u00a0· ')/* 80 (02) */}</b><small${s.vicina ? ' class="vic"' : ''}>${esc(unita(s.t))}</small>${v.sotto2 ? `<small>${esc(v.sotto2)}</small>` : ''}`; };
  const cifra = v => v.importo > 0 ? `<span class="scimp">${E(v.importo)}</span>` : '';
  const riga = v => `<div class="scr">${icona(v.tipo)}<span class="tx">${testo(v, { anno: true })}</span>${cifra(v)}</div>`;

  // Tasse: le prime tre da fare, poi il pulsante (il blocco sta in argomenti.js, tasseB)
  function blocco() {
    const L = elenco(), F = L.filter(v => !v.pagata), T = '<h2>Prossime scadenze</h2>';
    if (!L.length) return `<div class="srBlocco scad">${T}<p class="scvuoto">Nessuna scadenza in vista. Se hai un’auto, aggiungi il bollo.</p><button type="button" class="srConf" data-sczagg>Aggiungi una scadenza</button></div>`;
    return `<div class="srBlocco scad">${T}${F.length ? F.slice(0, 3).map(riga).join('') : '<p class="scvuoto">Le scadenze in vista sono tutte fatte.</p>'}<button type="button" class="srConf" data-scztutte>Tutte le scadenze</button></div>`;
  }
  // Riepilogo › Tutto: una riga sopra «Dove guardare», solo negli ultimi 15 giorni o se è passata e non è segnata
  function rigaRiepilogo(prima) {
    let b = document.getElementById('scadRie'); const v = SC.vicina(elenco(SC.PRESTO), today());
    if (!v) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'scadRie'; b.className = 'scad'; }
    const h = `<button type="button" class="scr" data-scztutte>${icona(v.tipo)}<span class="tx">${testo(v, {})}</span>${cifra(v)}${FRECCIA}</button>`;
    if (b._h !== h) { b._h = h; b.innerHTML = h; } if (b.nextElementSibling !== prima) prima.before(b);
  }

  // ---------- foglio «Tutte le scadenze» ----------
  document.body.insertAdjacentHTML('beforeend', `<div class="modal" id="sczModal" hidden><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sczTit"><div class="sheethead"><h2 id="sczTit">Tutte le scadenze</h2><button type="button" class="x" id="sczClose" aria-label="Chiudi">×</button></div>
    <div class="scad" id="sczBody"></div><div class="foot"><button type="button" class="btn" data-sczagg>Aggiungi una scadenza</button></div></div></div>
  <div class="modal" id="bolModal" hidden><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="bolTit"><div class="sheethead"><h2 id="bolTit">Bollo auto</h2><button type="button" class="x" id="bolClose" aria-label="Chiudi">×</button></div>
    <div class="g2"><label class="s2">Che veicolo è?<input id="bolNome" maxlength="${SC.MAX_NOME}" autocomplete="off" aria-describedby="bolAiuto bolTarga"><small class="muted sbaiuto" id="bolAiuto">Per esempio «Panda». Non scrivere la targa.</small></label>
      <label class="s2">Entro quale mese lo paghi?<select id="bolMese">${SC.MESI.map((m, i) => `<option value="${i + 1}">${m[0].toUpperCase() + m.slice(1)}</option>`).join('')}</select></label>
      <label class="s2">Importo € (se lo sai)<input id="bolImp" inputmode="decimal" autocomplete="off" aria-describedby="bolErr"></label></div>
    <p class="sm vcavv" id="bolTarga" role="status" hidden>Sembra una targa: meglio un nome, per esempio «Panda».</p>
    <p class="sm err" id="bolErr" role="alert" hidden></p>
    <p class="muted sm">Il mese è scritto sull’ultima ricevuta o sul sito della tua Regione. Te lo ricordo ogni anno, l’ultimo giorno di quel mese.</p>
    <div class="foot"><button type="button" class="btn danger" id="bolDel" hidden>Elimina</button><button type="button" class="btn" id="bolOk">Salva il bollo</button></div></div></div>`);
  const mese = ym => { const [y, m] = ym.split('-'); return `${SC.MESI[+m - 1][0].toUpperCase() + SC.MESI[+m - 1].slice(1)} ${y}`; };
  function rigaFoglio(v) {
    const n = SC.nota(v), pt = v.parti.map(p => `${esc(p.nome)}: ${E(p.importo)}${p.pagata && !v.pagata ? ' (fatto)' : ''}`).join('<br>'); // il dettaglio sta sotto, largo
    const sw = v.segni.length ? `<input type="checkbox" class="pvsw" role="switch" data-sczseg="${esc(v.k)}"${v.pagata ? ' checked' : ''} aria-label="${esc(`Fatto: ${v.titolo}, ${SC.entro(v.data)}`)}">` : '';
    return `<div class="scr${v.pagata ? ' fatta' : ''}">${icona(v.tipo)}<span class="tx">${testo(v, {}).replace('</b>', `</b>${v.importo > 0 ? `<span class="scimp sotto">${E(v.importo)}</span>` : ''}`)}${v.bollo ? `<button type="button" class="sczmod" data-sczmod="${esc(v.bollo)}" aria-label="Modifica ${esc(v.titolo)}">Modifica</button>` : ''}</span>${cifra(v)}${sw}</div>${pt || n ? `<p class="scdett">${[pt, esc(n)].filter(Boolean).join('<br>')}</p>` : ''}`;
  }
  function disegna() {
    const L = elenco(); let ym = '', h = '';
    if (!L.length) h = '<p class="scvuoto">Nessuna scadenza in vista. Se hai un’auto, aggiungi il bollo.</p>';
    else { h = '<p class="muted sm scintro">Quando l’hai pagata o mandata, tocca l’interruttore a destra.</p>';
      for (const v of L) { if (v.data.slice(0, 7) !== ym) { ym = v.data.slice(0, 7); h += `<h3>${mese(ym)}</h3>`; } h += rigaFoglio(v); }
      if (L.some(v => v.ord)) h += '<p class="muted sm scintro">Gli importi sono stime e si aggiornano con le fatture e le spese che segni.</p>'; } // 78 (O4)
    $('sczBody').innerHTML = h;
  }
  const libera = () => { if ([...document.querySelectorAll('.modal')].every(m => m.hidden)) document.body.classList.remove('noscroll'); };
  function apri() { disegna(); $('sczModal').hidden = false; $('sczModal').querySelector('.sheet').scrollTop = 0; document.body.classList.add('noscroll'); }
  function chiudi() { $('sczModal').hidden = true; libera(); }
  // «Fatto»: ogni parte ha il suo segno, uno solo per cosa: quelli della Partita IVA sono gli stessi della scheda «Acconti»
  function segna(k, si) {
    const v = elenco().find(x => x.k === k); if (!v) return; const now = Date.now(), anni = {};
    for (const s of v.segni) {
      if (s.dove === 'piva') { const a = anni[s.anno] || (anni[s.anno] = Piva.spunte(s.anno)); if (si) a[s.k] = true; else delete a[s.k]; }
      else if (s.dove === 'altre') { if (g.Casa) Casa.segnaImu(s.k, si); } // 75: l'IMU tiene il suo segno nella casa
      else if (s.dove === 'scad') { const id = 'fatto|' + s.k; SD(true)[id] = si ? { id, data: today(), updatedAt: now } : { id, deleted: true, updatedAt: now }; }
    }
    for (const [a, x] of Object.entries(anni)) Piva.salvaSpunte(+a, x);
    changed(); render(); disegna(); const el = $('sczBody').querySelector(`[data-sczseg="${CSS.escape(k)}"]`); if (el) el.focus();
  }

  // ---------- foglio «Bollo auto» ----------
  let B = null; // id del bollo aperto, '' = nuovo
  function apriBollo(id) {
    const b = id ? SC.bolli(SD()).find(x => x.id === id) : null; if (id && !b) return; B = id || '';
    $('bolNome').value = b ? b.nome : ''; $('bolMese').value = String(b ? b.mese : +today().slice(5, 7)); $('bolImp').value = b && b.importo ? eur(b.importo).replace(/\s*€/, '') : '';
    $('bolDel').hidden = !b; $('bolErr').hidden = true; targa(); $('bolModal').hidden = false; $('bolModal').querySelector('.sheet').scrollTop = 0; document.body.classList.add('noscroll');
  }
  function chiudiBollo() { $('bolModal').hidden = true; B = null; libera(); }
  function targa() { $('bolTarga').hidden = !SC.pareTarga($('bolNome').value); }
  const dopo = msg => { chiudiBollo(); changed(); render(); if (!$('sczModal').hidden) disegna(); toast(msg); };
  function salva() {
    const t = $('bolImp').value.trim(), n = t ? leggiNumero(t, true) : null;
    if (t && !(n > 0 && n < 1e6)) { $('bolErr').textContent = 'Controlla l’importo, per esempio 190,00. Se non lo sai, lascialo vuoto.'; $('bolErr').hidden = false; $('bolImp').focus(); return; }
    const id = B || uid(), v = SC.valida(id, { tipo: 'bollo', nome: $('bolNome').value, mese: +$('bolMese').value, importo: n, updatedAt: Date.now() });
    if (!v) return; SD(true)[id] = v; dopo('✓ Bollo salvato');
  }
  async function elimina() {
    const id = B; if (!id || !await conferma('Tolgo questo bollo dalle scadenze?', 'Elimina', 'danger')) return;
    // SC-6: resta solo il segno, senza nome né importo; via anche i «Fatto» di quel bollo
    const S = SD(true), now = Date.now(); S[id] = { id, deleted: true, updatedAt: now };
    for (const k of Object.keys(S)) if (k.startsWith(`fatto|bollo|${id}|`)) S[k] = { id: k, deleted: true, updatedAt: now };
    dopo('Bollo tolto');
  }

  $('sczClose').onclick = chiudi; $('bolClose').onclick = chiudiBollo; $('bolOk').onclick = salva; $('bolDel').onclick = elimina;
  $('bolNome').addEventListener('input', targa); $('bolImp').addEventListener('input', () => { $('bolErr').hidden = true; });
  $('sczBody').addEventListener('change', e => { const t = e.target.closest('[data-sczseg]'); if (t) segna(t.dataset.sczseg, t.checked); });
  document.addEventListener('click', e => {
    if (e.target.closest('[data-scztutte]')) return apri(); if (e.target.closest('[data-sczagg]')) return apriBollo('');
    const m = e.target.closest('[data-sczmod]'); if (m) apriBollo(m.dataset.sczmod);
  });

  // ---------- promemoria (tasse.js): solo data, codice del tipo e quante (SC-1) ----------
  const perAvviso = avanti => SC.perAvviso(elenco(avanti)).filter(p => p.data >= today());
  g.Scadenze = { elenco, blocco, rigaRiepilogo, apri, apriBollo, perAvviso };
})(window);
