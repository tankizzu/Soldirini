'use strict';
// ================= P2a Partita IVA (v27) · fatture fatte dall'app: dati, pagina Fatture, collegamenti =================
// Disegno e testi: consegne/02-piva-p2-t93.md (§1, §3, §6); regole: consegne/04-piva-p2-regole-t93.md; specifica unica §2.2-§2.7;
// dati e privacy: consegne/03-piva-p2-t93.md (F1-F6, F20-F28). Calcoli in fattcalc.js, clienti in clienti.js, nuova fattura e
// dettaglio in fattnuova.js.
// Dati (sincronizzati; raccolte nuove unite voce per voce come le altre, stipendio.js; le versioni prima le conservano: FORMATO_DATI resta 2):
//   fatture[id] = {id, anno, numero, serie:''|'PF', data, pagamentoEntro, tipoDoc:'copia-cortesia'|'pro-forma', cliente:{id, ...copia dei dati},
//                  pid, mesi:['AAAA-MM'], righe:[{desc, q, prezzo, ym?}], regole:{rivalsa, bollo, prev}, totali:{…salvati},
//                  stato:'bozza'|'emessa'|'pagata'|'scartata', dataIncasso, collegata, createdAt, updatedAt, deleted, deletedAt}
//   P3 (v28): tipoDoc 'fattura' = fattura fatta con un altro programma e allegata (XML, .xml.p7m, PDF o senza file), con
//                  numTesto (numero com'è, 03 t95 §C.1), acconto, totali.{ritenuta, ricevuto}, trattenute:[{tipo:'RT01'…, importo}],
//                  allegato:{tipo:'xml'|'p7m'|'pdf', id, link}, allDaCaricare (file intero sul telefono in soldirini-file «fattx|<id>»).
//                  Una copia di cortesia può avere anche l'allegato XML. Pro-forma pagato: ricevuto = importo arrivato (04 t95 §4).
//                  Le versioni prima (v27) non conoscono 'fattura': non la mostrano e non la cancellano (03 t95 §C).
//   P5 (v30): tipoDoc 'fattura-carta' = fattura su carta dei sanitari (l'originale, PDF F3; bollo con la marca: bolloDaVersare 0);
//                  tipoDoc 'nota-credito' = nota di credito {serie:'NC' solo su carta, numero (carta) o numTesto, rif: id della fattura,
//                  rifNome, rifData, effetto:'c1' (annulla la fattura) | 'c2' (solo allegato), forma:'copia'|'all'|'carta', parziale,
//                  totali negativi con bolloDaVersare della nota}. «Annullata» non è uno stato: si ricava dalla nota c1 (nota.rif).
//                  Scartata: dataScarto (notifica dello SdI). Copia per l'estero: lingua 'it'|'it-en'. Le versioni prima (v29) non
//                  conoscono i due tipi nuovi: non li mostrano e non li cancellano (03 t98 Z8); vedono l'annullata come emessa.
//   clienti[id]  = {id, tipo:'azienda'|'persona'|'estero', nome, piva, cf, ivaEstero, via, cap, comune, prov, naz, pid, updatedAt, deleted, deletedAt}
//                  P5: per l'estero lingua ('it'|'it-en', l'ultima scelta) e dicitura («Altra dicitura», 02 t98 §5.3)
//   piva.fatt    = {piva, iban, updatedAt}  numero di partita IVA e IBAN (voce a parte: la P1 riscrive conf solo con le sue chiavi)
// Chi non accende la partita IVA non vede niente di nuovo e le cifre non cambiano.
(function (g) {
  const FC = () => g.FattCalc;
  // leggere non crea le raccolte (D() resta uguale finché non si salva una fattura o un cliente); FT(true)/CL(true) per scrivere
  const FT = w => D().fatture || (w ? (D().fatture = {}) : {});
  const CL = w => D().clienti || (w ? (D().clienti = {}) : {});
  // 48 (F6): lettura e stato delle fatture in fattdati.js (FattDati, puro); qui i richiami con i dati dell'app
  const attive = () => !!(g.Piva && g.Piva.attiva());
  const V = () => g.FattDati.crea({ d: D(), oggi: today(), attive });
  const obj = x => x && typeof x === 'object' && !Array.isArray(x);
  const gm = d => V().gm(d), gmCorta = d => V().gmCorta(d);
  const T = (s, n) => FC().testo(s, n);
  const pulisciCliente = (...a) => V().pulisciCliente(...a);
  const leggiCliente = (...a) => V().leggiCliente(...a);
  const leggiEmittente = (...a) => V().leggiEmittente(...a);
  const leggiNota = (...a) => V().leggiNota(...a);
  const leggiFattura = (...a) => V().leggiFattura(...a);
  const tutte = (...a) => V().tutte(...a);
  const vive = (...a) => V().vive(...a);
  const fattura = (...a) => V().fattura(...a);
  const clienti = (...a) => V().clienti(...a);
  const cliente = (...a) => V().cliente(...a);
  const pf = (...a) => V().pf(...a);
  const numAll = (...a) => V().numAll(...a);
  const nota = (...a) => V().nota(...a);
  const carta = (...a) => V().carta(...a);
  const nome = (...a) => V().nome(...a);
  const noteDi = (...a) => V().noteDi(...a);
  const notaDi = (...a) => V().notaDi(...a);
  const annullata = (...a) => V().annullata(...a);
  const scartata = (...a) => V().scartata(...a);
  const entroScarto = (...a) => V().entroScarto(...a);
  const titolo = (...a) => V().titolo(...a);
  const allegata = (...a) => V().allegata(...a);
  const tipoTesto = (...a) => V().tipoTesto(...a);
  const copiaDi = (...a) => V().copiaDi(...a);
  const aperta = (...a) => V().aperta(...a);
  const contata = (...a) => V().contata(...a);
  const chiavi = (...a) => V().chiavi(...a);
  const coperte = (...a) => V().coperte(...a);
  const coperto = (...a) => V().coperto(...a);
  const aperte = (...a) => V().aperte(...a);
  const incasso = (...a) => V().incasso(...a);
  const totDaInc = (...a) => V().totDaInc(...a);
  const mesiOccupati = (...a) => V().mesiOccupati(...a);
  const incassiAnno = (...a) => V().incassiAnno(...a);
  const chiaviContate = (...a) => V().chiaviContate(...a);
  function salvaFattura(f) { const now = Date.now(); const o = Object.assign({}, f, { updatedAt: now }); if (!o.createdAt) o.createdAt = now; delete o.guasta; FT(true)[o.id] = o; return o; }

  // ---------- pagata = Entrati (D-125 n. 3) ----------
  const valoreCompenso = key => { const d = (typeof dovuti === 'function' ? dovuti() : []).find(x => x.key === key); return d ? d.imp : null; };
  function segnaCompensi(f, on, data) {
    const now = Date.now(); for (const k of chiavi(f)) {
      if (on) { const imp = valoreCompenso(k); pagamenti()[k] = Object.assign({ pagato: true, data, fattura: f.id, updatedAt: now }, imp != null ? { importo: imp } : {}); }
      else { const g0 = pagamenti()[k]; if (g0 && g0.fattura && g0.fattura !== f.id) continue; pagamenti()[k] = { pagato: false, data: '', updatedAt: now }; }
    }
  }
  function segnaPagata(id, data) {
    const f = fattura(id); if (!f) return null;
    const o = salvaFattura(Object.assign({}, FT()[id], { stato: 'pagata', dataIncasso: data }));
    segnaCompensi(f, true, data);
    if (typeof logStorico === 'function') logStorico('Fattura', `${titolo(f)} pagata il ${gm(data)}`);
    changed(); render(); return o;
  }
  function togliPagamento(id) {
    const f = fattura(id); if (!f) return;
    salvaFattura(Object.assign({}, FT()[id], { stato: 'emessa', dataIncasso: '' })); segnaCompensi(f, false);
    if (typeof logStorico === 'function') logStorico('Fattura', `${titolo(f)}: pagamento tolto`);
    changed(); render();
  }
  function cambiaStato(id, stato) { const f = fattura(id); if (!f) return; salvaFattura(Object.assign({}, FT()[id], { stato })); changed(); render(); }
  // P5 (04 t98 R-P5-3/4): scartata con la data della notifica; «L'ho rimandata» torna com'era (stesso numero e data), pagata se lo era
  // (SC3: la fattura già pagata resta «pagata» con dataScarto, così soldi e stima non cambiano)
  function segnaScartata(id, data) { const f = fattura(id); if (!f) return; salvaFattura(Object.assign({}, FT()[id], { stato: f.stato === 'pagata' ? 'pagata' : 'scartata', dataScarto: data })); changed(); render(); }
  function rimandata(id) { const f = fattura(id); if (!f) return; const r = Object.assign({}, FT()[id]); delete r.dataScarto; salvaFattura(Object.assign(r, { stato: f.stato === 'pagata' ? 'pagata' : 'emessa' })); changed(); render(); }
  function nelCestino(id) {
    const f = fattura(id); if (!f) return; const now = Date.now();
    FT()[id] = Object.assign({}, FT()[id], { deleted: true, deletedAt: now, updatedAt: now });
    if (typeof logStorico === 'function') logStorico('Fattura', `${titolo(f)} nel cestino per 30 giorni`);
    changed(); render();
  }

  // ======================= Riepilogo: pulsante «Fatture» (02 §1) =======================
  function rigaPulsante() {
    const b = $('faVai'); if (!b) return; b.hidden = !attive(); if (b.hidden) return;
    const y = cur.slice(0, 4), A = aperte(), tot = totDaInc(), anno = vive().filter(f => f.stato !== 'bozza' && String(f.anno) === y);
    const t = A.length ? `${A.length} da incassare · ${eur(tot)}` : anno.length ? 'Tutte pagate' : `Nessuna fattura nel ${y}`;
    b.querySelector('.tx small').textContent = t;
    b.setAttribute('aria-label', A.length ? `Fatture: ${A.length} da incassare, ${eur(tot)}. Apri le fatture.` : `Fatture: ${t}. Apri le fatture.`);
  }
  // pagina «Ancora da incassare»: le fatture al posto dei compensi dei mesi che contengono (02 §1)
  function righeDaInc() {
    if (!attive()) return '';
    return aperte().map(f => {
      const p = f.pid ? prog(f.pid) : null, mesi = f.mesi.map(m => MESI[+m.slice(5) - 1]).join(' e ');
      const sotto = [f.stato === 'scartata' ? 'Scartata dallo SdI' : '', f.mesi.length && p ? `al posto dei compensi di ${mesi}` : pf(f) ? 'pro-forma' : gm(f.data)].filter(Boolean).join(' · ');
      return `<button type="button" class="due fadue" data-faapri="${esc(f.id)}" style="--c:#776a52"><span class="bar"></span><span class="tx"><b>${esc(pf(f) ? 'Pro-forma ' + nome(f) : 'Fattura ' + nome(f))} · ${esc(f.cliente.nome)}</b><small>${esc(sotto)}</small></span><b class="amt">${eur(incasso(f))}</b></button>`;
    }).join('');
  }

  // ======================= pagina Fatture (02 §3) =======================
  let fy = null, filtro = 'tutte', vista = 'elenco';
  const Y = () => fy || +cur.slice(0, 4);
  const T1 = 'Per i tuoi clienti la fattura valida è quella elettronica, che fai con un altro programma (per esempio quello gratuito dell’Agenzia delle Entrate). Soldirini prepara pro-forma e copie di cortesia e le conserva per il commercialista, ma non invia niente allo SdI.';
  const LS_T1 = 'soldirini-fatture-t1';
  const t1Letto = () => { try { return localStorage.getItem(LS_T1) === '1'; } catch (e) { return false; } };
  let t1Aperto = false;
  function etichetta(f) {
    if (f.stato === 'bozza') return '<span class="fatag mut">Bozza</span>';
    if (pf(f)) {
      if (f.stato === 'pagata') { const c = copiaDi(f); return c ? `<span class="fatag mut">Diventato fattura ${esc(nome(c))}</span>` : '<span class="fatag warn">Manca la fattura elettronica</span>'; }
      return `<span class="fatag mut">Pro-forma</span>${f.pagamentoEntro ? ` <span class="fasub">pagamento entro il ${gm(f.pagamentoEntro)}</span>` : ''}`;
    }
    // P5 (02 t98 §3.4): nota, annullata, scartata con la data
    if (nota(f)) return f.effetto === 'c1' ? '<span class="fatag mut">Nota di credito</span>' : '<span class="fatag warn">Da vedere con il commercialista</span>';
    if (scartata(f)) { const e = entroScarto(f); return `<span class="fatag err">Scartata dallo SdI</span> <span class="fasub">${!e ? 'rimandala entro 5 giorni' : today() > e ? 'più di 5 giorni: chiedi al commercialista' : `rimandala entro il ${gm(e)}`}</span>`; }
    const n = notaDi(f); if (n) return `<span class="fatag mut">Annullata · ${esc(nome(n))}</span>`;
    if (f.stato === 'pagata') return `<span class="fatag ok">Pagata il ${gmCorta(f.dataIncasso)}</span>`;
    return '<span class="fatag warn">Da incassare</span>';
  }
  const meno = v => '− ' + eur(Math.abs(v));
  // riga «⚠ C'è una nota di credito allegata (4/2026)…» (02 t98 §4) sotto una fattura con una nota c2
  const avvisoC2 = f => { const L = noteDi(f, 'c2'); return L.length ? `⚠ C’è una nota di credito allegata (${L.map(nome).join(', ')}): da vedere con il commercialista.` : ''; };
  function riga(f) {
    const n = f.stato === 'bozza' ? 'Bozza' : pf(f) ? nome(f) : nota(f) ? (f.effetto === 'c1' ? 'Nota di credito ' : 'Nota ') + nome(f) : 'N. ' + nome(f);
    const ric = allegata(f) && f.totali.ritenuta > 0 ? ` · ricevuti ${eur(f.totali.ricevuto)}` : '';
    const attesa = ((f.daCaricare && f.stato !== 'bozza') || f.allDaCaricare) && DB.meta.account;
    const ann = !nota(f) && annullata(f), c2 = nota(f) || pf(f) ? '' : avvisoC2(f);
    const amt = nota(f) ? `<b class="amt${f.effetto === 'c1' ? '' : ' famut'}">${meno(f.totali.totale)}</b>` : `<b class="amt${ann ? ' fabarr' : ''}">${eur(f.totali.totale)}</b>`;
    const sotto = nota(f) ? [gm(f.data), (f.effetto === 'c1' ? 'annulla la ' : 'riferita alla ') + (f.rifNome || '')] : [gm(f.data), tipoTesto(f) + ric];
    return `<button type="button" class="fariga" data-faapri="${esc(f.id)}"><span class="far1"><b>${esc(n)} · ${esc(f.cliente.nome || 'senza cliente')}</b>${amt}</span>
      <span class="far2">${esc(sotto.filter(Boolean).join(' · '))} ${etichetta(f)}${attesa ? ' <span class="fatag mut">⏳ in attesa di invio</span>' : ''}</span>${c2 ? `<span class="sm faavv">${esc(c2)}</span>` : ''}</button>`;
  }
  // ---------- P5 · promemoria del Sistema Tessera Sanitaria (02 t98 §7, 04 t98 R-P5-23/24, 03 t98 Z10: senza nomi né importi) ----------
  const LS_TS = () => (D().piva || {}).ts || {};
  const tsFatto = y => LS_TS()[String(y)] === true;
  const cartaPagate = y => vive().filter(f => carta(f) && f.stato === 'pagata' && f.dataIncasso && f.dataIncasso.startsWith(String(y)));
  const fraseTS = y => `Ricorda: le spese sanitarie pagate nel ${y} vanno comunicate al Sistema Tessera Sanitaria entro il ${gm(FC().scadenzaTS(y))}. Soldirini non le invia.`;
  function htmlTS(y) {
    const oggi = today(), a = +oggi.slice(0, 4) - 1; let su = '', giu = '';
    // dal 02/01 alla scadenza: la frase dell'anno prima in cima, in evidenza, con [L'ho fatto] (poi torna una riga)
    const inEv = oggi >= `${a + 1}-01-02` && oggi <= FC().scadenzaTS(a) && cartaPagate(a).length;
    if (inEv && !tsFatto(a)) su = `<div class="note fats" role="note"><p>${fraseTS(a)}</p><p class="sm">Se non sai se devi inviarle, chiedi al commercialista o al tuo Ordine.</p><button type="button" class="btn sm" data-fats="${a}">L’ho fatto</button></div>`;
    else if (inEv) giu += `<p class="sm fatsr">${fraseTS(a)}</p>`;
    if (y !== a || !inEv) if (cartaPagate(y).length && oggi <= FC().scadenzaTS(y)) giu += `<p class="sm fatsr">${fraseTS(y)}</p>`;
    return { su, giu };
  }
  function renderPagina() {
    const box = $('fatBody'); if (!box) return;
    if (vista === 'clienti' && g.Clienti) { $('fatBack').hidden = true; box.innerHTML = g.Clienti.htmlElenco(); return; }
    $('fatBack').hidden = false;
    const y = Y(), L = vive().filter(f => +f.anno === y);
    const copie = L.filter(f => !pf(f) && !nota(f) && f.stato !== 'bozza');
    const pag = copie.filter(f => f.stato === 'pagata'), da = L.filter(aperta), pfa = L.filter(f => pf(f) && aperta(f)), sc = copie.filter(scartata), ann = copie.filter(annullata), NT = L.filter(nota);
    const s = L2 => eur(FC().r2(L2.reduce((a, f) => a + incasso(f), 0))); // caselle in testa: soldi (ricevuto), 02 t95 §5.1
    const cas = (t, n, v) => `<div class="facas"><small>${t}</small><b>${n}</b>${v ? `<span>${v}</span>` : ''}</div>`;
    let h = `<div class="monthbar faanno"><h2>Fatture</h2><button class="ib" data-faanno="-1" aria-label="Anno prima">‹</button><span class="faan" aria-live="polite">${y}</span><button class="ib" data-faanno="1" aria-label="Anno dopo">›</button></div>`;
    h += `<div class="testa fatesta" style="--sez:#776a52"><div class="fat"><b>Fatture ${y}</b><div class="facasl">${cas('Pagate', pag.length, s(pag))}${cas('⏳ Da incassare', da.length, s(da))}${cas('Pro-forma aperti', pfa.length)}${sc.length ? cas('Scartate', sc.length) : ''}${ann.length ? cas('Annullate', ann.length) : ''}</div></div></div>`;
    const TS = htmlTS(y); h += TS.su + TS.giu;
    h += t1Letto() && !t1Aperto ? `<p class="sm fat1c">Soldirini non invia niente allo SdI. <button type="button" class="ib fainfo" data-fat1="apri" aria-label="Leggi l’avviso per intero">ⓘ</button></p>`
      : `<div class="note fat1" role="note"><p>${T1}</p><button type="button" class="btn sm" data-fat1="letto">Ho capito</button></div>`;
    h += `<div class="acts faacts"><button type="button" class="btn" data-fanuova="">+ Nuova fattura</button>${g.FattAllega ? g.FattAllega.pulsante() : ''}<button type="button" class="btn ghost" data-faclienti="">Clienti</button>${g.Comm ? g.Comm.pulsante() : ''}</div>`; // v29: [Per il commercialista] (02 t97 §1)
    if (g.FattAllega) h += g.FattAllega.sottoPulsante();
    const tutteY = vive().filter(f => +f.anno === y && f.stato !== 'bozza');
    if (tutteY.length) {
      h += `<div class="fafil" role="group" aria-label="Filtro">${[['tutte', 'Tutte'], ['da', 'Da incassare'], ['pagate', 'Pagate'], ['pf', 'Pro-forma'], ...(NT.length ? [['note', 'Note di credito']] : [])].map(([k, t]) => `<button type="button" class="fapill${filtro === k ? ' on' : ''}" data-fafil="${k}" aria-pressed="${filtro === k}">${t}</button>`).join('')}</div>`;
      // avvisi sopra la lista: numeri che saltano (P2-4) e numeri doppi da due telefoni (03 F25)
      // T9 (P3): «puoi allegarla» con [Allega] sulla riga (02 t95 §0)
      // 02 B1: una riga sola per tutti i numeri che mancano, con gli intervalli; [Allega] su una riga sua
      const M = FC().mancanti(vive(), y);
      if (M.tot) {
        const iv = x => `${x[0]}${x[1] > x[0] ? '-' + x[1] : ''}/${y}`, el = M.iv.map(iv), coda = el.length > 1 ? el.slice(0, -1).join(', ') + ' e ' + el[el.length - 1] : el[0];
        const t = M.tot === 1 ? `⚠ Manca il n. ${M.iv[0][0]}/${y}. Se l’hai fatta con un altro programma, puoi allegarla.`
          : `${M.iv.length > 3 ? `⚠ Mancano ${M.tot} numeri del ${y}, dal ${M.iv[0][0]} al ${M.iv[M.iv.length - 1][1]}.` : `⚠ Mancano i n. ${coda}.`} Se le hai fatte con un altro programma, puoi allegarle.`;
        h += `<p class="sm faavv">${t}</p>${g.FattAllega ? '<div class="acts faavva"><button type="button" class="btn ghost sm" data-faallega="">Allega</button></div>' : ''}`;
      }
      const per = {}; for (const f of vive()) if (FC().contaDoc(f) && +f.anno === y) { const k = FC().chiaveNum(f); (per[k] || (per[k] = [])).push(f); }
      for (const F of Object.values(per)) if (F.length > 1) h += `<p class="sm faavv">⚠ Controlla: ${F.length === 2 ? 'due' : F.length} fatture hanno il numero ${esc(nome(F[0]))}, forse salvate da due telefoni. Se una è un doppione, aprila e tocca «Devi correggere questa fattura?» → «L’ho salvata per sbaglio».</p>`; /* 02 t94 A4 */
    }
    const sel = L.filter(f => filtro === 'tutte' ? true : filtro === 'da' ? aperta(f) : filtro === 'pagate' ? !pf(f) && f.stato === 'pagata' : filtro === 'note' ? nota(f) : pf(f) && f.stato !== 'bozza')
      .sort((a, b) => (b.data || '9999').localeCompare(a.data || '9999') || (b.numero || 0) - (a.numero || 0));
    if (!L.length) h += `<div class="card favuoto"><p><b>Nessuna fattura nel ${y}.</b> Con «Nuova fattura» prepari una copia di cortesia o un pro-forma${g.FattAllega ? '; con «Allega una fattura» archivi quelle fatte con un altro programma' : ''}.</p><div class="acts"><button type="button" class="btn" data-fanuova="">+ Nuova fattura</button></div></div>`;
    else h += `<div class="card falista">${sel.map(riga).join('') || '<p class="muted sm">Nessuna fattura con questo filtro.</p>'}</div>`;
    box.innerHTML = h;
  }
  function apriPagina() { vista = 'elenco'; filtro = 'tutte'; fy = null; t1Aperto = false; if (typeof vaiA === 'function') vaiA('fat'); }

  // ======================= cestino (come le attività, 30 giorni) =======================
  const GG30 = 30 * 864e5;
  function nelCestinoOra() {
    const now = Date.now();
    const F = Object.entries(FT()).map(([id, r]) => leggiFattura(id, r)).filter(f => f && f.deleted && !f.guasta && f.deletedAt && now - f.deletedAt < GG30);
    const C = Object.entries(CL()).map(([id, r]) => leggiCliente(id, r)).filter(c => c && c.deleted && c.deletedAt && now - c.deletedAt < GG30);
    return { F, C };
  }
  function righeCestino() {
    const { F, C } = nelCestinoOra(); const il = t => new Date(t).toLocaleDateString('it-IT');
    return F.map(f => `<div class="due" style="--c:#776a52"><span class="bar"></span><span class="tx"><b>${esc(titolo(f))}</b><small>${esc(f.cliente.nome)} · eliminata il ${il(f.deletedAt)}</small></span><button class="btn ghost sm" data-rip="${esc(f.id)}" data-k="fat">Ripristina</button></div>`).join('') +
      C.map(c => `<div class="due" style="--c:#776a52"><span class="bar"></span><span class="tx"><b>Cliente ${esc(c.nome)}</b><small>eliminato il ${il(c.deletedAt)}</small></span><button class="btn ghost sm" data-rip="${esc(c.id)}" data-k="cli">Ripristina</button></div>`).join('');
  }

  // ======================= collegamenti =======================
  if (typeof SUB !== 'undefined') SUB.fat = 'rie';
  const _render = render;
  render = function () { const r = _render.apply(this, arguments); try { rigaPulsante(); if (tab === 'fat') { if (!attive()) { tab = 'rie'; return _render.apply(this, arguments); } renderPagina(); } else if (tab === 'dinc' && attive()) renderPagina(); /* 55 (S2): con la P.IVA le fatture stanno anche in fondo a Progetti */ } catch (e) { console.warn('Soldirini:', e); } return r; };
  // Soldi del mese: la fattura pagata entra con il suo totale, una volta sola (i compensi collegati sono già «Entrati»: si somma la differenza)
  if (g.Entrate) {
    const _ind = g.Entrate.indice;
    g.Entrate.indice = function () {
      const I = _ind.apply(this, arguments); if (!attive()) return I;
      for (const f of vive()) {
        if (!contata(f)) continue; let gia = 0;
        for (const k of chiavi(f)) { const e = g.Entrate.leggiPag(pagamenti()[k]); if (!e) continue; const v = e.importo != null ? e.importo : valoreCompenso(k); gia += +v || 0; }
        const ym = f.dataIncasso.slice(0, 7), x = I[ym] || (I[ym] = { lav: 0, pen: 0, prog: 0 }); x.prog = FC().r2(x.prog + incasso(f) - gia);
      }
      return I;
    };
  }
  // cestino: fatture e clienti tolti, ripristinabili per 30 giorni
  if (typeof renderCestino === 'function') {
    const _rc = renderCestino;
    renderCestino = function () { const r = _rc.apply(this, arguments); const box = $('cestBox'); const h = righeCestino(); if (box && h) { if (box.querySelector('p.muted.sm') && box.children.length === 1) box.innerHTML = h; else box.insertAdjacentHTML('beforeend', h); } return r; };
    const _rip = ripristina;
    ripristina = function (id, kind) {
      if (kind !== 'fat' && kind !== 'cli') return _rip.apply(this, arguments);
      const M = kind === 'fat' ? FT() : CL(), x = M[id]; if (!x) return; const o = Object.assign({}, x, { updatedAt: Date.now() }); delete o.deleted; delete o.deletedAt; M[id] = o;
      if (typeof logStorico === 'function') logStorico('Ripristino', kind === 'fat' ? `${titolo(leggiFattura(id, o) || {})} ripristinata` : 'Cliente ripristinato');
      changed(); render(); toast('Ripristinato');
    };
  }
  document.addEventListener('click', e => {
    const t = e.target;
    const a = t.closest('[data-faapri]'); if (a) { e.preventDefault(); g.FattNuova && g.FattNuova.apri(a.dataset.faapri); return; }
    // 67 (prova di Ste del 22/12, punto 9): dalla 61 il blocco #fatBody si sposta anche in Progetti (#v-dinc, argomenti.js): i tocchi
    // valgono dentro il blocco, ovunque sia (prima solo dentro #v-fat, e in Progetti «Nuova fattura» non faceva niente)
    if (!t.closest('#v-fat, #fatBody')) return;
    const b = t.closest('button'); if (!b) return;
    if (b.dataset.faanno) { fy = Y() + +b.dataset.faanno; renderPagina(); return; }
    if (b.dataset.fafil) { filtro = b.dataset.fafil; renderPagina(); $('fatBody').querySelector(`[data-fafil="${filtro}"]`)?.focus(); return; }
    if (b.dataset.fat1 === 'letto') { try { localStorage.setItem(LS_T1, '1'); } catch (x) { } t1Aperto = false; renderPagina(); $('fatBody').querySelector('[data-fat1="apri"]')?.focus(); return; }
    if (b.dataset.fat1 === 'apri') { t1Aperto = true; renderPagina(); $('fatBody').querySelector('[data-fat1="letto"]')?.focus(); return; }
    if (b.hasAttribute('data-fanuova')) { g.FattNuova && g.FattNuova.nuova(); return; }
    if (b.dataset.fats) { const P = D().piva || (D().piva = {}); P.ts = Object.assign({}, P.ts || {}, { [b.dataset.fats]: true, updatedAt: Date.now() }); changed(); renderPagina(); return; }
    if (b.hasAttribute('data-faclienti')) { vista = 'clienti'; renderPagina(); scrollTo(0, 0); return; }
    if (b.hasAttribute('data-faelenco')) { vista = 'elenco'; renderPagina(); scrollTo(0, 0); return; }
  });
  $('faVai')?.addEventListener('click', apriPagina);

  g.Fatture = {
    nota, carta, noteDi, notaDi, annullata, scartata, entroScarto, segnaScartata, rimandata, avvisoC2, meno, fraseTS, cartaPagate, leggiNota,
    attive, tutte, vive, fattura, incasso, allegata, tipoTesto, clienti, cliente, leggiCliente, leggiFattura, pulisciCliente, salvaFattura, pf, nome, titolo, copiaDi, aperta, contata, chiavi,
    coperto, coperte, totDaInc, righeDaInc, mesiOccupati, incassiAnno, chiaviContate, segnaPagata, togliPagamento, cambiaStato, nelCestino, valoreCompenso,
    gm, renderPagina, apriPagina, vista: v => { if (v) vista = v; return vista; }, FT, CL
  };
})(window);
