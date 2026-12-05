'use strict';
// ================= P2a Partita IVA (v27) · nuova fattura, anteprima del documento, dettaglio di una fattura =================
// Disegno e testi: consegne/02-piva-p2-t93.md §5-§7 (P2-7…P2-14); testi del documento T3-T7 della specifica unica §3 con la riga in più
// di T5 (04 t93 §1.5); regole e casi: consegne/04-piva-p2-regole-t93.md. Il PDF vero (pdf-lib) e i file su Drive arrivano con P2b:
// qui l'anteprima A4 è la stessa pagina che il PDF riprodurrà.
(function (g) {
  const FC = () => g.FattCalc, FX = () => g.Fatture, PV = () => g.Piva;
  const gm = d => FX().gm(d);
  const meseNome = ym => MESI[+ym.slice(5) - 1];
  const elencoMesi = L => { const s = [...L].sort(), anni = new Set(s.map(m => m.slice(0, 4))); const n = s.map(m => meseNome(m) + (anni.size > 1 ? ' ' + m.slice(0, 4) : ''));
    return (n.length > 1 ? n.slice(0, -1).join(', ') + ' e ' + n[n.length - 1] : n[0] || '') + (anni.size === 1 ? ' ' + [...anni][0] : ''); };
  const T3 = 'Copia di cortesia. L’originale è la fattura elettronica trasmessa al Sistema di Interscambio (SdI).';
  const T4 = 'Imposta di bollo assolta in modo virtuale (art. 6, D.M. 17/06/2014).';
  const T5 = ['Operazione effettuata ai sensi dell’art. 1, commi da 54 a 89, della Legge n. 190/2014 – Regime forfettario. Operazione senza applicazione dell’IVA.',
    'Compenso non soggetto a ritenuta d’acconto ai sensi dell’art. 1, c. 67, L. 190/2014.'];
  const T6 = 'PRO-FORMA – Documento non valido ai fini fiscali. La fattura sarà emessa al pagamento.';
  const SCARTATA = 'Una fattura scartata non è emessa. Correggila nel tuo programma e rimandala entro 5 giorni dalla notifica di scarto, con lo stesso numero e la stessa data. Poi correggi qui gli stessi dati.';

  // ---------- dati di chi emette: «I tuoi dati» + «Per le fatture» ----------
  const fatt = () => Object.assign({ piva: '', iban: '' }, (D().piva || {}).fatt || {});
  const pivaUtente = () => { const v = String(fatt().piva || ''); return FC().pivaOk(v) ? v : ''; };
  const ibanUtente = () => { const v = FC().ibanPulito(fatt().iban); return FC().ibanOk(v) ? v : ''; };
  const ibanGruppi = s => s.replace(/(.{4})/g, '$1 ').trim();
  function emittente() {
    const pr = D().profilo || {};
    return { nome: FC().testo([pr.nome, pr.cognome].filter(Boolean).join(' '), 80), via: FC().testo(pr.via, 80), comune: FC().testo(pr.residenza, 60),
      cf: FC().testo(pr.cf, 16).toUpperCase(), piva: pivaUtente(), iban: ibanUtente() };
  }
  const conf = () => PV().conf();

  // ======================= finestre =======================
  document.body.insertAdjacentHTML('beforeend',
    '<div class="modal" id="faModal" hidden><div class="sheet fasheet" role="dialog" aria-modal="true" aria-labelledby="faTitle"><div class="sheethead"><h2 id="faTitle">Nuova fattura</h2><button type="button" class="x" id="faClose" aria-label="Chiudi">×</button></div><div id="faBody"></div></div></div>' +
    '<div class="modal" id="faPrev" hidden><div class="sheet fasheet" role="dialog" aria-modal="true" aria-labelledby="faPrevT"><div class="sheethead"><h2 id="faPrevT">Documento</h2><button type="button" class="x" id="faPrevClose" aria-label="Chiudi">×</button></div><div id="faPrevBody"></div><div class="acts" id="faPrevBtns"></div></div></div>');
  let E = null, DET = null; // E = fattura in modifica; DET = id della fattura aperta nel dettaglio
  const apriModal = () => { $('faModal').hidden = false; document.body.classList.add('noscroll'); $('faModal').querySelector('.sheet').scrollTop = 0; };
  function chiudiModal() { $('faModal').hidden = true; E = null; DET = null; if ($('pjModal').hidden && $('evModal').hidden && $('clModal').hidden) document.body.classList.remove('noscroll'); }

  // ======================= nuova fattura (02 §5) =======================
  // o = {pid} da un progetto · {id} bozza o scartata da modificare · {daPF} pro-forma pagato da trasformare
  function nuova(o = {}) {
    const c = conf(), base = o.id ? FX().fattura(o.id) : null, P = o.daPF ? FX().fattura(o.daPF) : null, src = base || P;
    E = {
      id: base ? base.id : null, base, daPF: P ? P.id : (base && !FX().pf(base) ? base.collegata || null : null),
      cid: src ? src.cliente.id : '', clienteCopia: src ? src.cliente : null, pid: src ? src.pid : o.pid || '',
      tipo: base ? (FX().pf(base) ? 'pf' : 'copia') : P ? 'copia' : null,
      numero: base && base.numero && !FX().pf(base) ? String(base.numero) : '', data: base && base.data ? base.data : P ? P.dataIncasso : today(),
      entro: base ? base.pagamentoEntro : '', mesi: new Set(src ? src.mesi : []),
      righe: src ? src.righe.map(r => ({ desc: r.desc, q: String(r.q).replace('.', ','), prezzo: mostra(r.prezzo), ...(r.ym ? { ym: r.ym } : {}) })) : [],
      regole: src ? { rivalsa: src.regole.rivalsa, bollo: src.regole.bollo } : { rivalsa: c.prev === 'gs' && c.rivalsa !== false, bollo: c.bollo !== false },
      scartata: !!(base && base.stato === 'scartata'), sporco: false, err: {}, picker: false, cerca: '', pivaU: pivaUtente()
    };
    if (!E.cid && E.pid) { const cl = FX().clienti().find(x => x.pid === E.pid); if (cl) E.cid = cl.id; }
    if (E.daPF && !E.base) E.numero = '';
    $('faTitle').textContent = base ? (base.stato === 'bozza' ? (FX().pf(base) ? 'Bozza di pro-forma' : 'Bozza di fattura') : 'Correggi la ' + FX().nome(base)) : 'Nuova fattura';
    DET = null; disegna(); apriModal();
  }
  const mostra = v => v == null || v === '' ? '' : (+v).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const leggiQ = s => { s = String(s ?? '').trim(); if (!s) return null; if (!/^\d{1,6}([.,]\d{1,2})?$/.test(s)) return NaN; return +s.replace(',', '.'); };
  const leggiPrezzo = s => { const r = PV().leggiImporto(s); return r.vuoto ? null : r.err ? NaN : r.v; };
  const righeNum = () => E.righe.map(r => ({ desc: FC().testo(r.desc, 200), q: Number.isFinite(leggiQ(r.q)) ? leggiQ(r.q) : 0, prezzo: Number.isFinite(leggiPrezzo(r.prezzo)) ? leggiPrezzo(r.prezzo) : 0, ...(r.ym ? { ym: r.ym } : {}) }));
  const prev = () => conf().prev || 'gs';
  const totaliOra = () => FC().totali(righeNum(), E.regole, prev(), E.tipo === 'pf');
  const annoOra = () => E.tipo === 'pf' ? +today().slice(0, 4) : FC().dataValida(E.data) ? +E.data.slice(0, 4) : +today().slice(0, 4);
  const pfNumero = () => E.base && FX().pf(E.base) && E.base.numero ? E.base.numero : FC().prossimoPF(FX().tutte(), annoOra());
  const clienteOra = () => (E.cid && FX().cliente(E.cid)) || (E.clienteCopia && E.clienteCopia.nome ? E.clienteCopia : null);

  // ---------- compensi del progetto (02 §5.5): mesi non entrati e non già in un'altra fattura ----------
  function mesiProgetto() {
    const p = E.pid ? prog(E.pid) : null; if (!p || catOf(p) !== 'piva') return [];
    const salvo = new Set([E.id, E.daPF, E.base && E.base.collegata].filter(Boolean)), occ = FX().mesiOccupati(E.pid, salvo);
    const mesi = new Set((typeof dovuti === 'function' ? dovuti() : []).filter(d => d.pid === E.pid && d.t === 'o' && (!d.pag || E.mesi.has(d.ym))).map(d => d.ym));
    for (const m of E.mesi) mesi.add(m);
    return [...mesi].sort().map(ym => { const c = contiAttivita(eventi().filter(e => e.pid === E.pid && e.ore && e.data.startsWith(ym))); return { ym, lordo: c.lordo, ore: c.ore, occ: occ[ym] || null }; }).filter(x => x.lordo > 0 || E.mesi.has(x.ym));
  }
  const descMese = (p, x) => `${FC().testo(p.nome, 80)} – ${monthName(x.ym)}${x.ore ? ` · ${nf(x.ore, x.ore % 1 ? 2 : 0)} ore` : ''}`;

  // ---------- disegno ----------
  const errP = id => `<p class="sm err pverr" id="${id}Err" role="alert"${E.err[id] ? '' : ' hidden'}>${esc(E.err[id] || '')}</p>`;
  function htmlCliente() {
    const c = clienteOra();
    let h = `<div class="card facard"><h3>Cliente</h3><button type="button" class="fasel${E.err.faCli ? ' bad' : ''}" id="faCli" aria-expanded="${E.picker}" aria-describedby="faCliErr"><span>${c ? esc(c.nome) : 'Scegli il cliente'}</span><span aria-hidden="true">›</span></button>${errP('faCli')}`;
    if (E.picker) {
      const q = E.cerca.toLowerCase(), L = FX().clienti().filter(x => !q || x.nome.toLowerCase().includes(q)).sort((a, b) => a.nome.localeCompare(b.nome, 'it'));
      h += `<div class="fapick"><label for="faCerca" class="vh">Cerca un cliente</label><input id="faCerca" type="search" placeholder="Cerca" value="${esc(E.cerca)}" autocomplete="off">
        ${L.map(x => `<button type="button" class="fapr" data-facl="${esc(x.id)}"><b>${esc(x.nome)}</b><small>${esc([g.Clienti.TIPO_CORTO[x.tipo], g.Clienti.ident(x)].filter(Boolean).join(' · '))}</small></button>`).join('')}
        <button type="button" class="btn ghost sm" data-faclnuovo="">+ Nuovo cliente</button></div>`;
    }
    if (!pivaUtente()) h += `<div class="note fapivau"><label for="faPivaU">Numero di partita IVA</label><input id="faPivaU" inputmode="numeric" maxlength="11" autocomplete="off" value="${esc(E.pivaU)}" aria-describedby="faPivaUErr faPivaUNota">${errP('faPivaU')}<p class="sm muted" id="faPivaUNota" style="margin:2px 0 0">Si salva anche in Impostazioni.</p></div>`;
    return h + '</div>';
  }
  function htmlDomanda() {
    if (E.base || E.daPF) return '';
    const opz = (v, t, s) => `<label class="paopt pvopt"><input type="radio" name="faTipo" value="${v}"${E.tipo === v ? ' checked' : ''}><span><b>${t}</b><small>${s}</small></span></label>`;
    return `<div class="card facard"><fieldset class="pvfs" aria-describedby="faTipoErr"><legend><h3 style="margin:0">Hai già fatto la fattura elettronica?</h3></legend><div class="pvlista">
      ${opz('copia', 'Sì, con il mio programma', 'Prepara la copia di cortesia, con lo stesso numero e la stessa data.')}
      ${opz('pf', 'No, non ancora', 'Prepara un pro-forma da mandare al cliente. Non è una fattura.')}</div>${errP('faTipo')}</fieldset></div>`;
  }
  function htmlNumero() {
    if (E.tipo === 'pf') return `<div class="card facard"><h3>Pro-forma</h3><p class="fapfn">Pro-forma <b>PF ${pfNumero()}/${annoOra()}</b> del ${gm(E.base && E.base.stato !== 'bozza' ? E.base.data : today())}</p>
      <label for="faEntro">Pagamento entro il (facoltativo)</label><input type="date" id="faEntro" value="${esc(E.entro)}"></div>`;
    if (E.tipo !== 'copia') return '';
    const P = E.daPF ? FX().fattura(E.daPF) : null, lock = E.scartata;
    return `<div class="card facard"><h3>Numero e data</h3>${P ? `<p class="sm fadapf">Dal pro-forma ${esc(FX().nome(P))}: scrivi il numero della fattura elettronica.</p>` : ''}
      <div class="g2"><div><label for="faNum">Numero</label><div class="fanum"><input id="faNum" inputmode="numeric" maxlength="6" autocomplete="off" value="${esc(E.numero)}" aria-describedby="faNumErr"${lock ? ' disabled' : ''}><span class="muted">/${annoOra()}</span></div>${errP('faNum')}</div>
      <div><label for="faData">Data</label><input type="date" id="faData" value="${esc(E.data)}" max="${today()}" aria-describedby="faDataErr"${lock ? ' disabled' : ''}>${errP('faData')}</div></div>
      <p class="sm muted">${lock ? 'Restano uguali alla fattura scartata.' : 'Scrivi numero e data della tua fattura elettronica.'}</p><div id="faAvv" aria-live="polite">${avvisiNumero()}</div></div>`;
  }
  function avvisiNumero() {
    if (E.tipo !== 'copia' || E.scartata) return ''; const n = +E.numero; if (!Number.isInteger(n) || n < 1 || !FC().dataValida(E.data)) return '';
    const r = FC().controlla(FX().vive(), { id: E.id, anno: annoOra(), numero: n, data: E.data }, today()); if (r.doppione) return '';
    let h = r.manca.slice(0, 3).map(k => `<p class="sm faavv">⚠ Manca il n. ${k}/${annoOra()}. Se l’hai fatta con un altro programma, puoi allegarla dopo.</p>`).join('');
    if (r.indietro) h += `<p class="sm faavv">⚠ La fattura ${n} ha una data precedente alla ${r.indietro.a}: controlla.</p>`;
    return h;
  }
  function htmlRighe() {
    if (!E.tipo) return '';
    const p = E.pid ? prog(E.pid) : null, M = mesiProgetto();
    let h = '<div class="card facard"><h3>Righe</h3>';
    if (M.length) h += `<p class="sm fapt">Compensi da mettere in fattura</p><div class="fapills">${M.map(x => x.occ
      ? `<span class="fapill off" aria-disabled="true">${esc(monthName(x.ym))} · in ${esc(FX().nome(x.occ))}</span>`
      : `<button type="button" class="fapill${E.mesi.has(x.ym) ? ' on' : ''}" data-famese="${x.ym}" aria-pressed="${E.mesi.has(x.ym)}">${esc(monthName(x.ym))} · ${eur(x.lordo)}</button>`).join('')}</div>`;
    h += E.righe.map((r, i) => {
      const imp = FC().importoRiga({ q: leggiQ(r.q) || 0, prezzo: leggiPrezzo(r.prezzo) || 0 });
      return `<div class="farg" data-i="${i}"><div class="fargh"><label for="faD${i}">Descrizione</label><button type="button" class="x" data-favia="${i}" aria-label="${esc('Togli la riga ' + (FC().testo(r.desc, 60) || (i + 1)))}">×</button></div>
        <input id="faD${i}" data-k="desc" maxlength="200" value="${esc(r.desc)}" autocomplete="off">
        <div class="g2"><div><label for="faQ${i}">Quantità</label><input id="faQ${i}" data-k="q" inputmode="decimal" value="${esc(r.q)}" autocomplete="off" aria-describedby="faQ${i}Err">${errP('faQ' + i)}</div>
        <div><label for="faP${i}">Prezzo €</label><input id="faP${i}" data-k="prezzo" inputmode="decimal" value="${esc(r.prezzo)}" autocomplete="off" aria-describedby="faP${i}Err">${errP('faP' + i)}</div></div>
        <p class="sm muted faimp" id="faI${i}">Importo ${eur(imp)}</p></div>`;
    }).join('');
    h += `<div class="acts"><button type="button" class="btn ghost sm" data-fariga="">+ Aggiungi riga</button></div>${errP('faRighe')}`;
    return h + '</div>';
  }
  function htmlTotali() {
    if (!E.tipo) return '';
    const t = totaliOra(), c = conf(), pf = E.tipo === 'pf', gs = prev() === 'gs';
    const solo = (on, def) => on !== def ? '<small class="fasolo">Solo per questa fattura.</small>' : '';
    let h = `<div class="kv"><span>Compenso</span><b>${eur(t.compenso)}</b></div>`;
    if (gs) h += `<div class="fasw"><span class="tx"><span>Rivalsa INPS 4% · <b>${eur(t.rivalsa)}</b></span>${solo(E.regole.rivalsa, c.rivalsa !== false)}</span><input type="checkbox" class="pvsw" role="switch" data-fareg="rivalsa"${E.regole.rivalsa ? ' checked' : ''} aria-label="Rivalsa INPS 4%"></div>`;
    h += '<div class="kv"><span>IVA</span><span class="sm muted">non applicata (forfettario)</span></div>';
    if (t.bolloDovuto) {
      const on = E.regole.bollo;
      h += `<div class="fasw"><span class="tx">${on ? `<span>${pf ? 'Imposta di bollo (sarà sulla fattura)' : 'Imposta di bollo'} · <b>${eur(2)}</b></span><small>a carico del cliente</small>`
        : `<span>Imposta di bollo · la paghi tu · <b>—</b></span>${pf ? '' : '<small>Non è nel totale. Conta nei bolli del trimestre.</small>'}`}${solo(on, c.bollo !== false)}</span>
        <input type="checkbox" class="pvsw" role="switch" data-fareg="bollo"${on ? ' checked' : ''} aria-label="Bollo a carico del cliente"></div>`;
    }
    h += `<div class="kv big"><span>Totale da incassare</span><b>${eur(t.totale)}</b></div>`;
    return `<div class="card facard" id="faTot"><h3>Totali</h3>${h}</div>`;
  }
  function disegna(fuoco) {
    const box = $('faBody'); const att = fuoco || (document.activeElement && box.contains(document.activeElement) ? document.activeElement.id : null);
    const daElim = E.base && E.base.stato === 'bozza';
    box.innerHTML = htmlCliente() + htmlDomanda() + htmlNumero() + htmlRighe() + htmlTotali() +
      (E.scartata ? `<div class="note fascart">${SCARTATA}</div>` : '') +
      `<div class="acts fafine">${E.tipo ? '<button type="button" class="btn" data-favedi="">Vedi il documento</button>' : ''}${E.scartata ? '' : '<button type="button" class="btn ghost" data-fabozza="">Salva come bozza</button>'}${daElim ? '<button type="button" class="btn danger" data-faelbozza="">Elimina la bozza</button>' : ''}</div>`;
    if (att && $(att) && box.contains($(att))) $(att).focus();
  }
  function aggiornaTotali() { const t = $('faTot'); if (!t) return; const tmp = document.createElement('div'); tmp.innerHTML = htmlTotali(); t.replaceWith(tmp.firstElementChild); }
  function aggiornaImporti() { E.righe.forEach((r, i) => { const p = $('faI' + i); if (p) p.textContent = 'Importo ' + eur(FC().importoRiga({ q: leggiQ(r.q) || 0, prezzo: leggiPrezzo(r.prezzo) || 0 })); }); }

  // ---------- controlli (alla perdita del fuoco e prima del documento, D-221) ----------
  function errore(id) {
    if (id === 'faCli') return clienteOra() ? '' : 'Scegli il cliente.';
    if (id === 'faTipo') return E.tipo ? '' : 'Scegli una voce.';
    if (id === 'faPivaU') { const v = String(E.pivaU || '').replace(/\s/g, ''); return pivaUtente() ? '' : !/^\d{11}$/.test(v) ? 'La partita IVA ha 11 cifre.' : FC().pivaOk(v) ? '' : 'Controlla la partita IVA: l’ultima cifra non torna.'; }
    if (id === 'faNum') {
      if (E.scartata) return ''; const s = String(E.numero).trim(), n = +s; if (!/^\d{1,6}$/.test(s) || n < 1) return 'Scrivi il numero della fattura.';
      const r = FC().controlla(FX().vive(), { id: E.id, anno: annoOra(), numero: n, data: E.data }, today());
      return r.doppione ? `Il numero ${n}/${annoOra()} c’è già (${r.doppione.cliente.nome}, ${gm(r.doppione.data)}).` : '';
    }
    if (id === 'faData') { if (E.scartata) return ''; if (!FC().dataValida(E.data)) return 'Scegli la data della fattura.'; return E.data > today() ? 'La data della fattura non può essere dopo oggi.' : ''; }
    let m = /^faQ(\d+)$/.exec(id); if (m) { const v = leggiQ((E.righe[+m[1]] || {}).q); return v === null || Number.isFinite(v) ? '' : 'Scrivi una quantità, per esempio 1 o 1,5.'; }
    m = /^faP(\d+)$/.exec(id); if (m) { const v = leggiPrezzo((E.righe[+m[1]] || {}).prezzo); return v === null || Number.isFinite(v) ? '' : 'Scrivi un importo, per esempio 960 o 960,50.'; }
    if (id === 'faRighe') return righeNum().some(r => FC().importoRiga(r) > 0) ? '' : 'Aggiungi almeno una riga con un importo.';
    return '';
  }
  function segna(id) { const e = errore(id); E.err[id] = e; const p = $(id + 'Err'), el = $(id); if (p) { p.textContent = e; p.hidden = !e; } if (el) { el.setAttribute('aria-invalid', e ? 'true' : 'false'); el.classList.toggle('bad', !!e); } return e; }
  function controllaTutto() {
    const ids = ['faCli', ...(pivaUtente() ? [] : ['faPivaU']), 'faTipo', ...(E.tipo === 'copia' ? ['faNum', 'faData'] : []), ...E.righe.flatMap((r, i) => ['faQ' + i, 'faP' + i]), 'faRighe'];
    let primo = null; for (const id of ids) if (segna(id) && !primo) primo = id;
    // T13: un compenso in una sola fattura (i dati possono essere cambiati da un altro telefono)
    if (!primo && E.pid) { const occ = FX().mesiOccupati(E.pid, new Set([E.id, E.daPF, E.base && E.base.collegata].filter(Boolean))), p = prog(E.pid);
      for (const ym of E.mesi) if (occ[ym]) { E.err.faRighe = `I compensi di ${meseNome(ym)} di ${p ? p.nome : ''} sono già nella fattura ${FX().nome(occ[ym])}.`; segnaTesto('faRighe'); primo = 'faRighe'; break; } }
    if (primo) { const el = $(primo) || $(primo + 'Err') || (primo === 'faTipo' ? $('faBody').querySelector('input[name=faTipo]') : null); if (el) { el.focus && el.focus(); el.scrollIntoView && el.scrollIntoView({ block: 'center' }); } return false; }
    return true;
  }
  function segnaTesto(id) { const p = $(id + 'Err'); if (p) { p.textContent = E.err[id]; p.hidden = !E.err[id]; } }

  // ---------- il record da salvare ----------
  function record(stato) {
    const c = clienteOra(), pfx = E.tipo === 'pf', righe = righeNum().filter(r => r.desc || r.prezzo), t = FC().totali(righe, E.regole, prev(), pfx);
    const vecchio = E.id ? FX().FT()[E.id] || {} : {};
    const mesi = [...E.mesi].filter(m => righe.some(r => r.ym === m)).sort();
    const o = Object.assign({}, vecchio, {
      id: E.id || uid(), tipoDoc: pfx ? 'pro-forma' : 'copia-cortesia', serie: pfx ? 'PF' : '', stato,
      cliente: c ? Object.assign(FX().pulisciCliente(c), { id: E.cid || c.id || '' }) : { id: '' }, pid: E.pid || '', mesi, righe,
      regole: { rivalsa: prev() === 'gs' && !!E.regole.rivalsa, bollo: !!E.regole.bollo, prev: prev() }, totali: t
    });
    if (pfx) { o.numero = stato === 'bozza' ? (vecchio.numero || null) : pfNumero(); o.data = stato === 'bozza' && !vecchio.numero ? '' : (vecchio.stato && vecchio.stato !== 'bozza' ? vecchio.data : today()); o.anno = o.data ? +o.data.slice(0, 4) : annoOra(); o.pagamentoEntro = FC().dataValida(E.entro) ? E.entro : ''; }
    else if (!E.scartata) { const n = +String(E.numero).trim(); o.numero = Number.isInteger(n) && n > 0 && n < 1e6 ? n : null; o.data = FC().dataValida(E.data) ? E.data : ''; o.anno = annoOra(); }
    if (E.daPF) o.collegata = E.daPF;
    if (stato !== 'bozza' && E.daPF && !E.base) { const P = FX().fattura(E.daPF); if (P && P.stato === 'pagata') { o.stato = 'pagata'; o.dataIncasso = P.dataIncasso; } }
    return o;
  }
  function salvaPivaUtente() {
    if (pivaUtente()) return; const v = String(E.pivaU || '').replace(/\s/g, ''); if (!FC().pivaOk(v)) return;
    const P = D().piva || (D().piva = {}); P.fatt = Object.assign({}, fatt(), { piva: v, updatedAt: Date.now() });
  }
  function salvaBozza() {
    leggiTutto(); salvaPivaUtente();
    const o = FX().salvaFattura(Object.assign(record('bozza'), { tipoDoc: E.tipo === 'pf' ? 'pro-forma' : 'copia-cortesia' }));
    changed(); chiudiModal(); render(); toast('✓ Bozza salvata.');
    return o;
  }
  function salvaDefinitiva() {
    leggiTutto(); if (!controllaTutto()) { chiudiPrev(); return; }
    salvaPivaUtente();
    const em = emittente(); if (!em.piva) em.piva = pivaUtente();
    const stato = E.scartata ? 'scartata' : 'emessa', o = FX().salvaFattura(Object.assign(record(stato), { emittente: em }));
    if (o.collegata && o.tipoDoc === 'copia-cortesia') { const P = FX().FT()[o.collegata]; if (P) FX().FT()[o.collegata] = Object.assign({}, P, { collegata: o.id, updatedAt: Date.now() }); }
    if (typeof logStorico === 'function') logStorico('Fattura', `${FX().titolo(FX().leggiFattura(o.id, o))} salvata`);
    changed(); chiudiPrev(); render();
    toast(o.tipoDoc === 'pro-forma' ? `✓ Pro-forma PF ${o.numero}/${o.anno} salvato.` : E.scartata ? `✓ Fattura ${o.numero}/${o.anno} corretta.` : `✓ Fattura ${o.numero}/${o.anno} salvata.`);
    dettaglio(o.id);
    if (g.FattPdf) g.FattPdf.dopoSalvataggio(o.id); // P2b: PDF nella coda verso Drive (02 §5.7)
  }
  function leggiTutto() {
    const box = $('faBody'); if (!box || !E) return;
    if ($('faNum') && !E.scartata) E.numero = $('faNum').value; if ($('faData') && !E.scartata) E.data = $('faData').value; if ($('faEntro')) E.entro = $('faEntro').value;
    if ($('faPivaU')) E.pivaU = $('faPivaU').value;
    box.querySelectorAll('.farg').forEach(d => { const r = E.righe[+d.dataset.i]; if (!r) return; d.querySelectorAll('[data-k]').forEach(x => { r[x.dataset.k] = x.value; }); });
  }
  async function esci() {
    if (!E || !E.sporco) return chiudiModal();
    const nuovo = !E.base;
    const v = await ask(nuovo ? 'Esco senza salvare? La fattura non resta nemmeno come bozza.' : 'Esco senza salvare le modifiche?',
      E.scartata ? [{ t: 'Salva le modifiche', v: 'salva' }, { t: 'Esci senza salvare', v: 'esci', cls: 'ghost' }] : [{ t: nuovo ? 'Salva come bozza' : 'Salva le modifiche', v: 'bozza' }, { t: 'Esci senza salvare', v: 'esci', cls: 'ghost' }]);
    if (v === 'bozza') salvaBozza(); else if (v === 'salva') vedi(); else if (v === 'esci') chiudiModal();
  }

  // ======================= documento A4 (02 §7, modelli F1 e F2) =======================
  const riga2 = c => [c.via, [c.cap, c.comune].filter(Boolean).join(' ') + (c.prov ? ` (${c.prov})` : ''), c.naz && c.naz !== 'IT' ? c.naz : ''].filter(x => x && x.trim()).join(', ');
  const idCliente = c => c.tipo === 'azienda' ? (c.piva ? 'P.IVA ' + c.piva : '') : c.tipo === 'persona' ? (c.cf ? 'C.F. ' + c.cf : '') : (c.ivaEstero ? 'VAT ' + c.ivaEstero : '');
  function docHtml(f, em0) {
    const em = em0 || f.emittente || emittente(), c = f.cliente, t = f.totali, pfx = f.tipoDoc === 'pro-forma', num = pfx ? `PF ${f.numero}/${f.anno}` : `${f.numero}/${f.anno}`;
    const idCl = idCliente(c);
    const n2 = v => (+v).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' });
    const righe = f.righe.map(r => `<tr><td>${esc(r.desc)}</td><td class="r">${esc(String(r.q).replace('.', ','))}</td><td class="r">${n2(r.prezzo)}</td><td class="r">${n2(FC().importoRiga(r))}</td></tr>`).join('');
    const tot = [['Compenso', t.compenso], ...(t.rivalsa ? [['Rivalsa INPS 4%', t.rivalsa]] : []), ...(t.bollo ? [[pfx ? 'Imposta di bollo (sarà sulla fattura)' : 'Imposta di bollo', t.bollo]] : [])]
      .map(([a, b]) => `<div><span>${a}</span><span>${eur(b)}</span></div>`).join('') + `<div class="fin"><span>${pfx ? 'Totale richiesto' : 'Totale'}</span><span>${eur(t.totale)}</span></div>`;
    const dic = [...T5, ...(!pfx && t.bollo ? [T4] : []), ...(em.iban ? ['Pagamento: bonifico su ' + ibanGruppi(em.iban)] : [])].map(x => `<p>${esc(x)}</p>`).join('');
    return `<div class="a4 fadoc" aria-label="${pfx ? 'Pro-forma' : 'Copia di cortesia'} ${esc(num)}"><div class="tipo${pfx ? ' pf' : ''}">${pfx ? T6 : T3}</div>
      <div class="testa4"><div><h2>${pfx ? 'Pro-forma ' + esc(num) : 'Fattura n. ' + esc(num)}</h2>${esc(em.nome)}${riga2(em) ? ' · ' + esc(riga2(em)) : ''}<br>${[em.cf ? 'C.F. ' + esc(em.cf) : '', em.piva ? 'P.IVA ' + esc(em.piva) : ''].filter(Boolean).join(' · ')}</div>
      <div class="boxes"><div class="box"><small>Data</small>${gm(f.data)}</div>${pfx && f.pagamentoEntro ? `<div class="box"><small>Pagamento entro il</small>${gm(f.pagamentoEntro)}</div>` : ''}</div></div>
      <div class="box cl"><small>Spett.le</small>${esc(c.nome)}${riga2(c) ? ' · ' + esc(riga2(c)) : ''}${idCl ? ' · ' + esc(idCl) : ''}</div>
      <table><thead><tr><th>Descrizione</th><th class="r">Q.tà</th><th class="r">Prezzo</th><th class="r">Importo</th></tr></thead><tbody>${righe}</tbody></table>
      <div class="tot">${tot}</div><div class="dic">${dic}</div><div class="piede">Pagina 1 di 1</div></div>`;
  }
  function apriPrev(f, salvabile, em) {
    $('faPrevT').textContent = f.tipoDoc === 'pro-forma' ? (f.numero ? `Pro-forma PF ${f.numero}/${f.anno}` : 'Pro-forma') : `Fattura ${f.numero}/${f.anno}`;
    $('faPrevBody').innerHTML = docHtml(f, em);
    $('faPrevBtns').innerHTML = salvabile ? `<button type="button" class="btn" data-fasalva="">${E.scartata ? 'Salva le correzioni' : f.tipoDoc === 'pro-forma' ? 'Salva il pro-forma' : 'Salva la fattura'}</button><button type="button" class="btn ghost" data-faprevchiudi="">Torna a modificare</button>`
      : '<button type="button" class="btn ghost" data-faprevchiudi="">Chiudi</button>';
    $('faPrev').hidden = false; $('faPrev').querySelector('.sheet').scrollTop = 0; requestAnimationFrame(() => $('faPrevBtns').querySelector('button')?.focus());
  }
  function chiudiPrev() { $('faPrev').hidden = true; }
  function vedi() {
    leggiTutto(); if (!controllaTutto()) return;
    const o = record(E.scartata ? 'scartata' : 'emessa'); if (E.tipo === 'pf') { o.numero = pfNumero(); o.data = E.base && E.base.stato !== 'bozza' ? E.base.data : today(); o.anno = +o.data.slice(0, 4); }
    const em = emittente(); if (!em.piva) em.piva = String(E.pivaU || '').replace(/\s/g, '');
    apriPrev(FX().leggiFattura(o.id, o), true, em);
  }

  // ======================= dettaglio (02 §6) =======================
  function dettaglio(id) {
    const f = FX().fattura(id); if (!f) return chiudiModal();
    if (f.stato === 'bozza') return nuova({ id });
    E = null; DET = id; DETDATA = false; DETRIC = false; $('faTitle').textContent = FX().titolo(f); disegnaDet(); apriModal();
  }
  const kv = (a, b, cl = '') => `<div class="kv ${cl}"><span>${a}</span>${b}</div>`;
  function disegnaDet(fuoco) {
    const f = FX().fattura(DET); if (!f) return chiudiModal();
    const pfx = FX().pf(f), p = f.pid ? prog(f.pid) : null, copia = pfx ? FX().copiaDi(f) : null;
    const tag = f.stato === 'pagata' ? (pfx ? (copia ? `<span class="fatag mut">Diventato fattura ${esc(FX().nome(copia))}</span>` : '<span class="fatag warn">Manca la fattura elettronica</span>') : `<span class="fatag ok">Pagata il ${gm(f.dataIncasso)}</span>`)
      : f.stato === 'scartata' ? '<span class="fatag err">Scartata dallo SdI</span>' : pfx ? '<span class="fatag mut">Pro-forma</span>' : '<span class="fatag warn">Da incassare</span>';
    const all = FX().allegata(f), FA = g.FattAllega, t = f.totali, conRit = all && t.ritenuta > 0;
    let h = `<div class="card facard"><h3>${esc(f.cliente.nome || 'Cliente')} ${tag}</h3>` + kv('Data', `<b>${gm(f.data)}</b>`) + kv('Tipo', `<span class="sm">${esc(FX().tipoTesto(f))}</span>`) +
      (p && f.mesi.length ? kv('Progetto', `<span class="sm">${esc(p.nome)} · ${esc(elencoMesi(f.mesi))}</span>`) : '') +
      (pfx && f.pagamentoEntro ? kv('Pagamento entro il', `<b>${gm(f.pagamentoEntro)}</b>`) : '') +
      // P3 (02 t95 §5.1): con una ritenuta, Totale · Ritenuta − · Ricevuto (o «Da incassare» finché non è pagata)
      (conRit ? kv('Totale', `<b>${eur(t.totale)}</b>`) + f.trattenute.map(r => kv(r.tipo === 'RT01' || r.tipo === 'RT02' ? 'Ritenuta d’acconto' : `Contributi ${esc(g.FattXml.FONDI[r.tipo] || '')}`, `<span>− ${eur(r.importo)}</span>`)).join('') +
        kv(f.stato === 'pagata' ? 'Ricevuto' : 'Da incassare', `<b>${eur(t.ricevuto)}</b>`, 'big')
        : kv(f.stato === 'pagata' ? 'Totale' : 'Totale da incassare', `<b>${eur(t.totale)}</b>`, 'big'));
    // P3 (04 t95 §4): il pro-forma pagato si corregge solo nell'importo ricevuto
    if (pfx && f.stato === 'pagata') h += DETRIC ? `<div id="faRicBox"><label for="faRicPF">Importo ricevuto</label><input id="faRicPF" inputmode="decimal" autocomplete="off" value="${esc(FA.mostra(f.ricevutoPF))}" aria-describedby="faRicPFErr"><p class="sm err pverr" id="faRicPFErr" role="alert" hidden></p>
      <div class="acts"><button type="button" class="btn" data-fd="salvaric">Salva l’importo</button><button type="button" class="btn ghost" data-fd="annullaric">Annulla</button></div></div>`
      : kv('Importo ricevuto', `<b>${eur(f.ricevutoPF)}</b> <button type="button" class="btn ghost sm" data-fd="ricpf">Correggi l’importo</button>`);
    if (all) h += avvisoPF(f) + FA.avvisiTrattenute(f.trattenute);
    const contata = FX().contata(f) ? f : copia && FX().contata(copia) ? copia : null;
    if (f.stato === 'pagata' && !pfx) h += `<p class="sm muted">Contata negli Entrati di ${esc(monthName(f.dataIncasso.slice(0, 7)))}.</p>`;
    else if (f.stato === 'pagata' && pfx && contata) h += `<p class="sm muted">Pagato il ${gm(f.dataIncasso)}: contato negli Entrati di ${esc(monthName(f.dataIncasso.slice(0, 7)))}.</p>`;
    if (f.stato === 'pagata' && !(pfx && copia)) h += `<div id="faCambia">${DETDATA ? campoIncasso(f.dataIncasso, 'Salva la data', 'fasalvadata') : `<div class="acts"><button type="button" class="btn ghost sm" data-fd="cambia">Cambia la data</button><button type="button" class="btn ghost sm" data-fd="togli">Non è ancora pagata</button></div>`}</div>`;
    h += `<p class="sm muted">${pfx ? 'Un pro-forma salvato' : 'Una fattura salvata'} non cambia negli importi.</p>${all ? '' : '<div class="acts"><button type="button" class="btn ghost sm" data-fd="doc">Vedi il documento</button></div>'}</div>`;
    // da incassare: «È arrivato il pagamento?»
    if (f.stato === 'emessa') {
      h += `<div class="card facard"><h3>È arrivato il pagamento?</h3>${campoIncasso(today(), pfx ? '✓ Segna come pagato' : '✓ Segna come pagata', 'fapaga')}`;
      if (p && f.mesi.length) h += `<p class="sm muted">Segna «Entrati» anche i compensi di ${esc(elencoMesi(f.mesi))} di ${esc(p.nome)}, con la stessa data: i soldi si contano una volta sola.</p>`;
      h += '</div>';
    }
    if (g.FattPdf) h += g.FattPdf.scheda(f);
    if (pfx && f.stato === 'pagata' && !copia) h += `<div class="note fat7">Ora fai la fattura elettronica con il tuo programma, entro il ${gm(FC().entro12(f.dataIncasso))} (12 giorni dal pagamento).</div><div class="acts"><button type="button" class="btn" data-fd="hofatto">Ho fatto la fattura elettronica</button><button type="button" class="btn ghost" data-fd="allegaxml">Allega l’XML</button></div>`;
    if (pfx && copia) h += `<div class="acts"><button type="button" class="btn ghost" data-faapri="${esc(copia.id)}">Apri la fattura ${esc(FX().nome(copia))}</button></div>`;
    const xmlAll = all && f.allegato && f.allegato.tipo !== 'pdf';
    if (f.stato === 'scartata') h += `<div class="note fascart" role="note">${SCARTATA}</div><div class="acts">${xmlAll ? '<button type="button" class="btn" data-fd="allegaxml">Allega l’XML corretto</button>' : '<button type="button" class="btn" data-fd="correggi">Correggi i dati</button>'}<button type="button" class="btn ghost" data-fd="rimandata">L’ho rimandata</button></div>`;
    if (!pfx && (f.stato === 'emessa' || f.stato === 'pagata')) h += '<div class="acts"><button type="button" class="btn ghost" data-fd="corr">Devi correggere questa fattura?</button></div>';
    if (pfx && f.stato === 'emessa') h += '<div class="acts"><button type="button" class="btn danger" data-fd="elpf">Elimina il pro-forma</button></div>';
    if (!pfx && f.collegata) { const P = FX().fattura(f.collegata); if (P) h += `<p class="sm muted">Dal pro-forma ${esc(FX().nome(P))}.</p>`; }
    $('faBody').innerHTML = h;
    if (fuoco && $(fuoco)) $(fuoco).focus();
  }
  let DETDATA = false, DETRIC = false;
  // XI30 (04 t95 §4): la fattura di un pro-forma pagato con un importo diverso da quello arrivato
  function avvisoPF(f) {
    const P = f.collegata ? FX().fattura(f.collegata) : null; if (!P || !FX().pf(P) || P.stato !== 'pagata' || P.collegata !== f.id) return '';
    const rit = f.totali.ritenuta > 0, ric = rit ? f.totali.ricevuto : f.totali.totale;
    if (Math.abs(ric - P.ricevutoPF) <= 0.005) return '';
    return `<p class="sm faavv" role="note">⚠ Controlla: il pro-forma ${esc(FX().nome(P))} era di ${eur(P.ricevutoPF)}, questa fattura è di ${eur(ric)}${rit ? ' ricevuti' : ''}.</p><p class="sm muted">Se il cliente ha pagato un’altra cifra, dopo il salvataggio correggila nel pro-forma, con «Correggi l’importo».</p>`;
  }
  const campoIncasso = (v, bt, cls) => `<label for="faInc">Data di incasso</label><input type="date" id="faInc" value="${esc(v)}" max="${today()}" aria-describedby="faIncErr"><p class="sm err pverr" id="faIncErr" role="alert" hidden></p>
    <div class="acts"><button type="button" class="btn paid" data-fd="${cls}">${bt}</button>${cls === 'fasalvadata' ? '<button type="button" class="btn ghost" data-fd="annulladata">Annulla</button>' : ''}</div>`;
  function leggiIncasso() {
    const v = $('faInc') ? $('faInc').value : ''; const ok = FC().dataValida(v) && v <= today(); const p = $('faIncErr');
    if (p) { p.textContent = ok ? '' : 'Scegli un giorno fino a oggi.'; p.hidden = ok; } $('faInc')?.setAttribute('aria-invalid', ok ? 'false' : 'true');
    if (!ok) $('faInc')?.focus(); return ok ? v : null;
  }
  async function azioneDet(a) {
    const f = FX().fattura(DET); if (!f) return chiudiModal(); const pfx = FX().pf(f);
    if (a === 'fapaga' || a === 'fasalvadata') { const d = leggiIncasso(); if (!d) return; FX().segnaPagata(f.id, d); DETDATA = false; disegnaDet(); toast(pfx ? `✓ Segnato pagato il ${gm(d)}.` : `✓ Segnata pagata il ${gm(d)}.`); return; }
    if (a === 'cambia') { DETDATA = true; disegnaDet('faInc'); return; }
    if (a === 'annulladata') { DETDATA = false; disegnaDet(); return; }
    if (a === 'togli') { FX().togliPagamento(f.id); disegnaDet(); toast('Pagamento tolto: la fattura è di nuovo da incassare.'); return; }
    if (a === 'doc') { apriPrev(f, false); return; }
    if (a === 'allegaxml') { g.FattAllega.allegaXml(f.id); return; }
    if (a === 'scaricaxml') { g.FattPdf.scaricaAllegato(f.id); return; }
    if (a === 'ricpf') { DETRIC = true; disegnaDet('faRicPF'); return; }
    if (a === 'annullaric') { DETRIC = false; disegnaDet(); return; }
    if (a === 'salvaric') {
      const v = g.FattAllega.leggiNum($('faRicPF')?.value), ok = Number.isFinite(v) && v > 0 && v <= 1e9, e = $('faRicPFErr');
      if (!ok) { if (e) { e.textContent = $('faRicPF')?.value.trim() ? 'L’importo arrivato deve essere più di 0.' : 'Scrivi l’importo arrivato.'; e.hidden = false; } $('faRicPF')?.setAttribute('aria-invalid', 'true'); $('faRicPF')?.focus(); return; }
      FX().salvaFattura(Object.assign({}, FX().FT()[f.id], { ricevuto: FC().r2(v) })); changed(); render(); DETRIC = false; disegnaDet(); toast(`✓ Importo ricevuto cambiato: ${eur(v)}.`); return;
    }
    if (a === 'invia') { g.FattPdf.invia(f.id); return; }
    if (a === 'apripdf') { g.FattPdf.apri(f.id); return; }
    if (a === 'hofatto') { nuova({ daPF: f.id }); return; }
    if (a === 'correggi') { if (FX().allegata(f)) g.FattAllega.correggiAMano(f.id); else nuova({ id: f.id }); return; }
    if (a === 'rimandata') { FX().cambiaStato(f.id, 'emessa'); disegnaDet(); toast(`✓ Fattura ${FX().nome(f)} di nuovo da incassare.`); return; }
    // 03 t94 d3: se il PDF è su Drive, resta lì
    const suDrive = f => f.pdf && f.pdf.id ? ' Il PDF resta nella cartella Partita IVA del tuo Drive: lo togli tu, se vuoi.' : '';
    if (a === 'elpf') { if (await conferma(`Elimino il pro-forma ${FX().nome(f)}? Il numero PF ${f.numero} non si riusa.${suDrive(f)}`, 'Elimina il pro-forma', 'danger')) { FX().nelCestino(f.id); chiudiModal(); toast('Pro-forma nel cestino: lo recuperi per 30 giorni.'); } return; }
    if (a === 'corr') {
      const btn = f.stato === 'emessa' ? [{ t: 'Lo SdI l’ha scartata', v: 'sc', cls: 'ghost' }] : [];
      const v = await ask('Devi correggere questa fattura?', [...btn, { t: 'L’ho salvata per sbaglio', v: 'sb', cls: 'ghost' }, { t: 'Annulla', v: null, cls: 'ghost' }]);
      if (v === 'sc' && await conferma(`Segno la ${FX().nome(f)} come scartata? Potrai correggerla con lo stesso numero e la stessa data.`, 'Segna scartata')) { FX().cambiaStato(f.id, 'scartata'); disegnaDet(); }
      if (v === 'sb' && await conferma(`Tolgo la ${FX().nome(f)} da Soldirini? La fattura elettronica nel tuo programma non cambia.${suDrive(f)}`, 'Togli da Soldirini', 'danger')) { FX().nelCestino(f.id); chiudiModal(); toast('Fattura tolta da Soldirini: la recuperi dal cestino per 30 giorni.'); }
    }
  }

  // ======================= eventi =======================
  $('faClose').onclick = () => { if (DET) chiudiModal(); else esci(); };
  $('faModal').addEventListener('click', e => {
    if (e.target.id === 'faModal') { if (DET) chiudiModal(); else esci(); return; }
    const b = e.target.closest('button'); if (!b) return;
    if (DET) { if (b.dataset.fd) azioneDet(b.dataset.fd); return; }
    if (!E) return;
    if (b.id === 'faCli') { leggiTutto(); E.picker = !E.picker; disegna(E.picker ? 'faCerca' : 'faCli'); return; }
    if (b.dataset.facl) { leggiTutto(); E.cid = b.dataset.facl; E.clienteCopia = null; const c = FX().cliente(E.cid); if (c && c.pid && !E.pid) E.pid = c.pid; E.picker = false; E.sporco = true; E.err.faCli = ''; disegna('faCli'); return; }
    if (b.hasAttribute('data-faclnuovo')) { leggiTutto(); g.Clienti.apri({ pid: E.pid, poi: id => { if (!E) return; E.cid = id; E.clienteCopia = null; const c = FX().cliente(id); if (c && c.pid && !E.pid) E.pid = c.pid; E.picker = false; E.sporco = true; E.err.faCli = ''; disegna('faCli'); } }); return; }
    if (b.dataset.famese) {
      leggiTutto(); const ym = b.dataset.famese, p = prog(E.pid); E.sporco = true;
      if (E.mesi.has(ym)) { E.mesi.delete(ym); E.righe = E.righe.filter(r => r.ym !== ym); }
      else { const x = mesiProgetto().find(m => m.ym === ym); if (x && p) { E.mesi.add(ym); E.righe.push({ desc: descMese(p, x), q: '1', prezzo: mostra(x.lordo), ym }); } }
      E.err.faRighe = ''; disegna(); $('faBody').querySelector(`[data-famese="${ym}"]`)?.focus(); return;
    }
    if (b.hasAttribute('data-fariga')) { leggiTutto(); E.righe.push({ desc: '', q: '1', prezzo: '' }); E.sporco = true; E.err.faRighe = ''; disegna('faD' + (E.righe.length - 1)); return; }
    if (b.dataset.favia != null) { leggiTutto(); const r = E.righe[+b.dataset.favia]; E.righe.splice(+b.dataset.favia, 1); if (r && r.ym && !E.righe.some(x => x.ym === r.ym)) E.mesi.delete(r.ym); E.sporco = true; E.err = {}; disegna(); $('faBody').querySelector('[data-fariga]')?.focus(); return; }
    if (b.hasAttribute('data-favedi')) { vedi(); return; }
    if (b.hasAttribute('data-fabozza')) { salvaBozza(); return; }
    if (b.hasAttribute('data-faelbozza')) { const id = E.id; chiudiModal(); FX().nelCestino(id); toast('Bozza nel cestino: la recuperi per 30 giorni.'); return; }
  });
  $('faModal').addEventListener('input', e => {
    if (!E) return; const t = e.target; E.sporco = true;
    if (t.id === 'faCerca') { E.cerca = t.value; const pos = t.selectionStart; disegna('faCerca'); const n = $('faCerca'); if (n) n.setSelectionRange(pos, pos); return; }
    leggiTutto(); if (t.dataset.k) { aggiornaImporti(); aggiornaTotali(); }
    if (t.dataset.k === 'desc') { const i = +t.closest('.farg').dataset.i, x = $('faBody').querySelector(`[data-favia="${i}"]`); if (x) x.setAttribute('aria-label', 'Togli la riga ' + (FC().testo(t.value, 60) || (i + 1))); }
  });
  $('faModal').addEventListener('change', e => {
    if (!E) return; const t = e.target; E.sporco = true;
    if (t.name === 'faTipo') { leggiTutto(); E.tipo = t.value; E.err.faTipo = ''; disegna(); $('faBody').querySelector(`input[name=faTipo][value="${t.value}"]`)?.focus(); return; }
    if (t.dataset.fareg) { E.regole[t.dataset.fareg] = t.checked; aggiornaTotali(); $('faBody').querySelector(`[data-fareg="${t.dataset.fareg}"]`)?.focus(); return; }
    if (t.id === 'faData') { leggiTutto(); disegna('faData'); return; }
  });
  $('faModal').addEventListener('focusout', e => {
    if (!E) return; const id = e.target.id; if (!id) return; leggiTutto();
    if (['faNum', 'faData', 'faPivaU'].includes(id) || /^fa[QP]\d+$/.test(id)) { segna(id); if (id === 'faNum' || id === 'faData') { const a = $('faAvv'); if (a) a.innerHTML = avvisiNumero(); } }
  });
  $('faPrevClose').onclick = chiudiPrev;
  $('faPrev').addEventListener('click', e => { if (e.target.id === 'faPrev') return chiudiPrev(); const b = e.target.closest('button'); if (!b) return; if (b.hasAttribute('data-fasalva')) salvaDefinitiva(); else if (b.hasAttribute('data-faprevchiudi')) chiudiPrev(); });
  document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!$('faPrev').hidden) { chiudiPrev(); e.stopPropagation(); } else if (!$('faModal').hidden && $('dlg').hidden && $('clModal').hidden) { if (DET) chiudiModal(); else esci(); e.stopPropagation(); } }, true);

  // ---------- progetto «Partita IVA»: «Fai la fattura» (02 §5.1) ----------
  const pjBox = document.createElement('div'); pjBox.id = 'pjFattBox'; $('pjPivaBox')?.after(pjBox);
  function bottoneProgetto() {
    const id = typeof pe !== 'undefined' && pe && !pe.isNew ? pe.p.id : null, ok = id && FX().attive() && $('pjCat') && $('pjCat').value === 'piva' && prog(id);
    pjBox.innerHTML = ok ? '<button type="button" class="btn ghost sm pvlnk" id="pjFattura">Fai la fattura</button>' : '';
  }
  if (typeof openProj === 'function') { const _op = openProj; openProj = function () { const r = _op.apply(this, arguments); bottoneProgetto(); return r; }; }
  $('pjCat')?.addEventListener('change', bottoneProgetto);
  pjBox.addEventListener('click', e => { if (e.target.id !== 'pjFattura') return; const id = pe.p.id; if (typeof closeProj === 'function') closeProj(); nuova({ pid: id }); });

  g.FattNuova = { nuova, apri: dettaglio, dettaglio, docHtml, emittente, chiudi: chiudiModal, stato: () => ({ E, DET }), ridisegna: () => { if (DET) disegnaDet(); },
    TESTI: { T3, T4, T5, T6 }, riga2, idCliente, ibanGruppi };
})(window);
