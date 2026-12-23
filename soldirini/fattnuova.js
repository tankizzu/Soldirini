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
      tipo: base ? (FX().pf(base) ? 'pf' : FX().carta(base) ? 'carta' : 'copia') : P ? 'copia' : null, lingua: base && base.tipoDoc === 'copia-cortesia' && base.cliente.tipo === 'estero' ? base.lingua : null,
      numero: base && base.numero && !FX().pf(base) ? String(base.numero) : '', data: base && base.data ? base.data : P ? P.dataIncasso : today(),
      entro: base ? base.pagamentoEntro : '', mesi: new Set(src ? src.mesi : []),
      righe: src ? src.righe.map(r => ({ desc: r.desc, q: String(r.q).replace('.', ','), prezzo: mostra(r.prezzo), ...(r.ym ? { ym: r.ym } : {}) })) : [],
      regole: src ? regoleDa(src.regole) : regoleNuove(c), altro: false, ritToccata: !!src,
      scartata: !!(base && FX().scartata(base)), sporco: false, err: {}, picker: false, cerca: '', pivaU: pivaUtente()
    };
    if (!E.cid && E.pid) { const cl = FX().clienti().find(x => x.pid === E.pid); if (cl) E.cid = cl.id; }
    if (E.daPF && !E.base) E.numero = '';
    tipoDaCliente();
    $('faTitle').textContent = base ? (base.stato === 'bozza' ? (FX().pf(base) ? 'Bozza di pro-forma' : 'Bozza di fattura') : 'Correggi la ' + FX().nome(base)) : 'Nuova fattura';
    DET = null; disegna(); apriModal();
  }
  // O2: regole di una fattura dell'ordinario (IVA, ritenuta, cliente pubblico, inversione contabile). Una fattura salvata senza regime resta
  // del forfettario anche se dopo le Impostazioni passano all'ordinario (e il contrario).
  const regoleDa = R => R.regime === 'ord' ? { regime: 'ord', rivalsa: R.rivalsa, bollo: R.bollo, iva: Object.assign({}, R.iva), ritenuta: !!R.ritenuta } : { rivalsa: R.rivalsa, bollo: R.bollo };
  // 02/04: la ritenuta c'è solo se il cliente ha la partita IVA (azienda o professionista); con le persone private e l'estero no
  const ritDef = (c, cl) => c.ritenuta !== false && (!cl || cl.tipo === 'azienda');
  function regoleNuove(c, cl) {
    const r = { rivalsa: c.prev === 'gs' && c.rivalsa !== false, bollo: c.bollo !== false };
    if (c.regime !== 'ord') return r;
    const es = String(c.ivaAliq) === 'es';
    return Object.assign(r, { regime: 'ord', iva: { aliq: es ? 0 : FC().ALIQ_ORD.includes(+c.ivaAliq) ? +c.ivaAliq : 22, esente: es ? (c.esente === 'n20' ? 'n20' : c.esente === 'n18' ? 'n18' : '') : '', split: false, reverse: false }, ritenuta: ritDef(c, cl) });
  }
  const ord = () => E.regole.regime === 'ord';
  const mostra = v => v == null || v === '' ? '' : (+v).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const leggiQ = s => { s = String(s ?? '').trim(); if (!s) return null; if (!/^\d{1,6}([.,]\d{1,2})?$/.test(s)) return NaN; return +s.replace(',', '.'); };
  const leggiPrezzo = s => { const r = PV().leggiImporto(s); return r.vuoto ? null : r.err ? NaN : r.v; };
  const righeNum = () => E.righe.map(r => ({ desc: FC().testo(r.desc, 200), q: Number.isFinite(leggiQ(r.q)) ? leggiQ(r.q) : E.tipo === 'carta' && leggiQ(r.q) === null ? 1 : 0, prezzo: Number.isFinite(leggiPrezzo(r.prezzo)) ? leggiPrezzo(r.prezzo) : 0, ...(r.ym ? { ym: r.ym } : {}) }));
  const prev = () => conf().prev || 'gs';
  // «Senza IVA» scelto senza il perché: i conti sono quelli dell'esente (il bollo è uguale per n. 18 e n. 20), il perché si chiede prima del documento
  const senzaPerche = () => ord() && !E.regole.iva.reverse && !E.regole.iva.esente && +E.regole.iva.aliq === 0;
  const regoleConti = () => senzaPerche() ? Object.assign({}, E.regole, { iva: Object.assign({}, E.regole.iva, { esente: 'n18' }) }) : E.regole;
  const totaliOra = () => FC().totali(righeNum(), regoleConti(), prev(), E.tipo === 'pf');
  const annoOra = () => E.tipo === 'pf' ? +today().slice(0, 4) : FC().dataValida(E.data) ? +E.data.slice(0, 4) : +today().slice(0, 4);
  const pfNumero = () => E.base && FX().pf(E.base) && E.base.numero ? E.base.numero : FC().prossimoPF(FX().tutte(), annoOra());
  const clienteOra = () => (E.cid && FX().cliente(E.cid)) || (E.clienteCopia && E.clienteCopia.nome ? E.clienteCopia : null);
  // ---------- P5: fattura su carta per i pazienti (02 t98 §6.3) e copia per l'estero (§5) ----------
  const sanitaria = () => !!(PV() && PV().conf && PV().conf().sanitaria === true);
  const perPaziente = () => { const c = clienteOra(); return sanitaria() && !!c && c.tipo === 'persona'; };
  // con un paziente la domanda T2 non c'è: la fattura è su carta (un'impresa o un ente fa la fattura elettronica come gli altri)
  function tipoDaCliente() {
    if (E.daPF || (E.base && E.base.stato !== 'bozza')) return;
    if (ord() && !E.ritToccata) E.regole.ritenuta = ritDef(conf(), clienteOra());
    if (perPaziente()) {
      if (E.tipo !== 'carta') { E.tipo = 'carta'; if (!E.righe.length) E.righe.push({ desc: 'Prestazione sanitaria', q: '', prezzo: '' }); if (!String(E.numero).trim()) E.numero = String(FC().prossimoNumero(FX().vive(), annoOra())); }
    } else if (E.tipo === 'carta') E.tipo = null;
  }
  const estero = () => E.tipo === 'copia' && !!clienteOra() && clienteOra().tipo === 'estero';
  const linguaOra = () => E.lingua || (clienteOra() && clienteOra().lingua) || 'it-en';
  const T15 = 'Ricorda: i dati di questa fattura vanno mandati anche allo SdI, con un altro programma (codice destinatario XXXXXXX). Soldirini non li invia.';
  function htmlLingua() {
    if (!estero()) return ''; const L = linguaOra();
    return `<div class="card facard"><h3>Lingua della copia</h3><div class="fapills" role="radiogroup" aria-label="Lingua della copia">${[['it-en', 'Italiano e inglese'], ['it', 'Solo italiano']].map(([k, t]) => `<button type="button" class="fapill${L === k ? ' on' : ''}" role="radio" aria-checked="${L === k}" data-falingua="${k}">${t}</button>`).join('')}</div><p class="sm muted">Ogni dicitura resta in italiano, con sotto la traduzione in inglese.</p></div>`;
  }
  // T9 per la carta (02 t98 §6.3): riquadro arancio sopra [Vedi il documento], non blocca
  function avvisoCarta() {
    if (E.tipo !== 'carta' || E.scartata) return ''; const n = +E.numero; if (!Number.isInteger(n) || n < 1 || !FC().dataValida(E.data)) return '';
    const r = FC().controlla(FX().vive(), { id: E.id, anno: annoOra(), numero: n, data: E.data }, today()); if (r.doppione) return '';
    return r.manca.slice(0, 3).map(k => `<div class="fawbox" role="note">⚠ Manca il n. ${k}/${annoOra()}: le fatture vanno numerate senza buchi. Controlla il numero prima di salvare.</div>`).join('');
  }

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
    if (c && c.tipo === 'estero' && E.tipo !== 'pf' && c.dicitura) h += `<p class="sm fadic">Sulla copia: «${esc(c.dicitura)}». <button type="button" class="lnk" data-fadic="">Cambia</button></p>`;
    if (!pivaUtente()) h += `<div class="note fapivau"><label for="faPivaU">Numero di partita IVA</label><input id="faPivaU" inputmode="numeric" maxlength="11" autocomplete="off" value="${esc(E.pivaU)}" aria-describedby="faPivaUErr faPivaUNota">${errP('faPivaU')}<p class="sm muted" id="faPivaUNota" style="margin:2px 0 0">Si salva anche in Impostazioni.</p></div>`;
    return h + '</div>';
  }
  function htmlDomanda() {
    if (E.tipo === 'carta') return '<div class="note facartan" role="note">Fattura su carta per il paziente: è l’originale. La stampi o la mandi in PDF.</div>';
    if (E.base || E.daPF) return '';
    const opz = (v, t, s) => `<label class="paopt pvopt"><input type="radio" name="faTipo" value="${v}"${E.tipo === v ? ' checked' : ''}><span><b>${t}</b><small>${s}</small></span></label>`;
    return `<div class="card facard"><fieldset class="pvfs" aria-describedby="faTipoErr"><legend><h3 style="margin:0">Hai già fatto la fattura elettronica?</h3></legend><div class="pvlista">
      ${opz('copia', 'Sì, con il mio programma', clienteOra() && clienteOra().tipo === 'estero' ? 'Prepara la copia per il cliente estero, con lo stesso numero e la stessa data.' : 'Prepara la copia di cortesia, con lo stesso numero e la stessa data.')}
      ${opz('pf', 'No, non ancora', 'Prepara un pro-forma da mandare al cliente. Non è una fattura.')}</div>${errP('faTipo')}</fieldset></div>`;
  }
  function htmlNumero() {
    if (E.tipo === 'pf') return `<div class="card facard"><h3>Pro-forma</h3><p class="fapfn">Pro-forma <b>PF ${pfNumero()}/${annoOra()}</b> del ${gm(E.base && E.base.stato !== 'bozza' ? E.base.data : today())}</p>
      <label for="faEntro">Pagamento entro il (facoltativo)</label><input type="date" id="faEntro" value="${esc(E.entro)}"></div>`;
    if (E.tipo !== 'copia' && E.tipo !== 'carta') return '';
    const P = E.daPF ? FX().fattura(E.daPF) : null, lock = E.scartata;
    return `<div class="card facard"><h3>Numero e data</h3>${P ? `<p class="sm fadapf">Dal pro-forma ${esc(FX().nome(P))}: scrivi il numero della fattura elettronica.</p>` : ''}
      <div class="g2"><div><label for="faNum">Numero</label><div class="fanum"><input id="faNum" inputmode="numeric" maxlength="6" autocomplete="off" value="${esc(E.numero)}" aria-describedby="faNumErr"${lock ? ' disabled' : ''}><span class="muted">/${annoOra()}</span></div>${errP('faNum')}</div>
      <div><label for="faData">Data</label><input type="date" id="faData" value="${esc(E.data)}" max="${today()}" aria-describedby="faDataErr"${lock ? ' disabled' : ''}>${errP('faData')}</div></div>
      ${lock ? '<p class="sm muted">Restano uguali alla fattura scartata.</p>' : E.tipo === 'carta' ? '' : '<p class="sm muted">Scrivi numero e data della tua fattura elettronica.</p>'}<div id="faAvv" aria-live="polite">${avvisiNumero()}</div></div>`;
  }
  function avvisiNumero() {
    if (E.tipo !== 'copia' || E.scartata) return E.tipo === 'carta' && !E.scartata ? avvisoIndietro() : ''; const n = +E.numero; if (!Number.isInteger(n) || n < 1 || !FC().dataValida(E.data)) return '';
    const r = FC().controlla(FX().vive(), { id: E.id, anno: annoOra(), numero: n, data: E.data }, today()); if (r.doppione) return '';
    let h = r.manca.slice(0, 3).map(k => `<p class="sm faavv">⚠ Manca il n. ${k}/${annoOra()}. Se l’hai fatta con un altro programma, puoi allegarla dopo.</p>`).join('');
    if (r.indietro) h += `<p class="sm faavv">⚠ La fattura ${n} ha una data precedente alla ${r.indietro.a}: controlla.</p>`;
    return h;
  }
  function avvisoIndietro() { const n = +E.numero; if (!Number.isInteger(n) || n < 1 || !FC().dataValida(E.data)) return ''; const r = FC().controlla(FX().vive(), { id: E.id, anno: annoOra(), numero: n, data: E.data }, today()); return r.indietro && !r.doppione ? `<p class="sm faavv">⚠ La fattura ${n} ha una data precedente alla ${r.indietro.a}: controlla.</p>` : ''; }
  function htmlRighe() {
    if (!E.tipo) return '';
    const p = E.pid ? prog(E.pid) : null, M = mesiProgetto();
    const ca = E.tipo === 'carta';
    let h = `<div class="card facard"><h3>${ca ? 'Prestazione' : 'Righe'}</h3>`;
    if (M.length) h += `<p class="sm fapt">Compensi da mettere in fattura</p><div class="fapills">${M.map(x => x.occ
      ? `<span class="fapill off" aria-disabled="true">${esc(monthName(x.ym))} · in ${esc(FX().nome(x.occ))}</span>`
      : `<button type="button" class="fapill${E.mesi.has(x.ym) ? ' on' : ''}" data-famese="${x.ym}" aria-pressed="${E.mesi.has(x.ym)}">${esc(monthName(x.ym))} · ${eur(x.lordo)}</button>`).join('')}</div>`;
    h += E.righe.map((r, i) => {
      const imp = FC().importoRiga({ q: leggiQ(r.q) || 0, prezzo: leggiPrezzo(r.prezzo) || 0 });
      return `<div class="farg" data-i="${i}"><div class="fargh"><label for="faD${i}">Descrizione</label><button type="button" class="x" data-favia="${i}" aria-label="${esc('Togli la riga ' + (FC().testo(r.desc, 60) || (i + 1)))}">×</button></div>
        <input id="faD${i}" data-k="desc" maxlength="200" value="${esc(r.desc)}" autocomplete="off"${ca ? ` aria-describedby="faD${i}N"` : ''}>${ca ? `<p class="sm muted" id="faD${i}N" style="margin:2px 0 0">Non scrivere il motivo della visita, la diagnosi o la terapia.</p>` : ''}
        <div class="g2"><div><label for="faQ${i}">${ca ? 'Sedute (facoltativo)' : 'Quantità'}</label><input id="faQ${i}" data-k="q" inputmode="decimal" value="${esc(r.q)}" autocomplete="off" aria-describedby="faQ${i}Err">${errP('faQ' + i)}</div>
        <div><label for="faP${i}">Prezzo €</label><input id="faP${i}" data-k="prezzo" inputmode="decimal" value="${esc(r.prezzo)}" autocomplete="off" aria-describedby="faP${i}Err">${errP('faP' + i)}</div></div>
        <p class="sm muted faimp" id="faI${i}">Importo ${eur(imp)}</p></div>`;
    }).join('');
    h += `<div class="acts"><button type="button" class="btn ghost sm" data-fariga="">+ Aggiungi riga</button></div>${errP('faRighe')}`;
    return h + '</div>';
  }
  // O2 (prototipo di 02): totali dell'ordinario
  const NORMA = { n18: 'art. 10 n. 18', n20: 'art. 10 n. 20' };
  function htmlTotaliOrd(t, c) {
    const pf = E.tipo === 'pf', gs = prev() === 'gs', I = E.regole.iva, def = regoleNuove(c, clienteOra()), dI = def.iva || {};
    const solo = (on, d) => on !== d ? '<small class="fasolo">Solo per questa fattura.</small>' : '';
    const sw = (k, testo, sotto, on, d, aria) => `<div class="fasw"><span class="tx"><span>${testo}</span>${sotto ? `<small>${sotto}</small>` : ''}${solo(on, d)}</span><input type="checkbox" class="pvsw" role="switch" data-fareg="${k}"${on ? ' checked' : ''} aria-label="${aria}"></div>`;
    const nonEs = !I.reverse;
    let h = `<div class="kv"><span>Compenso</span><b>${eur(t.compenso)}</b></div>`;
    if (gs) h += sw('rivalsa', `Rivalsa INPS 4% · <b>${eur(t.rivalsa)}</b>`, '', E.regole.rivalsa, c.rivalsa !== false, 'Rivalsa INPS 4%');
    h += `<div class="kv"><span>Imponibile</span><b>${eur(t.imponibile)}</b></div>`;
    if (nonEs) {
      const cur = I.esente || +I.aliq === 0 ? 'es' : String(I.aliq);
      h += `<fieldset class="pvfs faiva"><legend>IVA</legend><div class="pvpills">${[22, 10, 5, 4].map(a => `<label class="pvpill"><input type="radio" name="faIva" value="${a}"${cur === String(a) ? ' checked' : ''}><span>${a}%</span></label>`).join('')}<label class="pvpill"><input type="radio" name="faIva" value="es"${cur === 'es' ? ' checked' : ''}><span>Senza IVA</span></label></div></fieldset>`;
      if (cur === 'es' && !(dI.esente && I.esente === dI.esente)) h += `<fieldset class="pvfs" aria-describedby="faEsenteErr"><legend>Perché è senza IVA?</legend><div class="pvlista">
        <label class="paopt pvopt"><input type="radio" name="faEsente" value="n18"${I.esente === 'n18' ? ' checked' : ''}><span><b>Prestazioni sanitarie</b><small>Medici, psicologi, fisioterapisti e altre professioni sanitarie. Art. 10 n. 18.</small></span></label>
        <label class="paopt pvopt"><input type="radio" name="faEsente" value="n20"${I.esente === 'n20' ? ' checked' : ''}><span><b>Formazione e insegnamento</b><small>Corsi e lezioni riconosciuti. Art. 10 n. 20.</small></span></label></div>${errP('faEsente')}</fieldset>`;
    }
    // 02 N1: etichetta «IVA» e a destra il perché, senza trattino
    h += I.reverse ? '<div class="kv"><span>IVA</span><b>inversione contabile</b></div>'
      : I.esente || +I.aliq === 0 ? `<div class="kv"><span>IVA</span><b>esente${I.esente ? ' · ' + NORMA[I.esente] : ''}</b></div>` : `<div class="kv"><span>IVA ${t.aliq}%</span><b>${eur(t.iva)}</b></div>`;
    if (t.bolloDovuto) {
      const on = E.regole.bollo;
      h += `<div class="fasw"><span class="tx">${on ? `<span>${pf ? 'Imposta di bollo (sarà sulla fattura)' : 'Imposta di bollo'} · <b>${eur(2)}</b></span><small>a carico del cliente</small>`
        : `<span>Imposta di bollo · la paghi tu · <b>—</b></span>${pf ? '' : '<small>Non è nel totale. Conta nei bolli del trimestre.</small>'}`}${solo(on, c.bollo !== false)}</span>
        <input type="checkbox" class="pvsw" role="switch" data-fareg="bollo"${on ? ' checked' : ''} aria-label="Bollo a carico del cliente"></div>`;
    }
    h += `<div class="kv"><span>Totale fattura</span><b>${eur(t.totale)}</b></div>`;
    h += sw('ritenuta', `Ritenuta d’acconto 20% · <b>${E.regole.ritenuta ? '− ' + eur(t.ritenuta) : '—'}</b>`,
      E.regole.ritenuta ? 'La trattiene il cliente e la versa allo Stato per te: conta come tasse già pagate.' : 'Spenta: con le persone private non c’è.', E.regole.ritenuta, def.ritenuta, 'Ritenuta d’acconto 20%');
    if (I.split) h += `<div class="kv"><span>IVA che versa il cliente</span><b>− ${eur(t.iva)}</b></div>`;
    h += `<div class="kv big"><span>Ti arrivano in banca</span><b>${eur(t.ricevuto)}</b></div>`;
    const aperto = E.altro || I.split || I.reverse;
    h += `<details class="faaltro"${aperto ? ' open' : ''}><summary>Altro: cliente pubblico e casi rari</summary>
      ${sw('split', 'Cliente pubblico (scissione dei pagamenti)', 'Scuole, Comuni, ASL: l’IVA la versa il cliente allo Stato, non a te.', !!I.split, false, 'Cliente pubblico (scissione dei pagamenti)')}
      ${sw('reverse', 'Inversione contabile', 'Solo in pochi casi, per esempio alcuni lavori in edilizia. Se non sei sicuro, chiedi al commercialista.', !!I.reverse, false, 'Inversione contabile')}</details>`;
    return h;
  }
  function htmlTotali() {
    if (!E.tipo) return '';
    if (ord()) return `<div class="card facard" id="faTot"><h3>Totali</h3>${htmlTotaliOrd(totaliOra(), conf())}${estero() ? '<p class="sm muted" id="faEsteroOrd">Cliente estero: chiedi al commercialista come fare la fattura nell’ordinario.</p><p class="sm muted">Tutto in euro. Se il cliente paga in un’altra moneta, alla data in cui entrano scrivi gli euro arrivati.</p>' : ''}</div>`;
    const t = totaliOra(), c = conf(), pf = E.tipo === 'pf', gs = prev() === 'gs';
    const solo = (on, def) => on !== def ? '<small class="fasolo">Solo per questa fattura.</small>' : '';
    let h = `<div class="kv"><span>Compenso</span><b>${eur(t.compenso)}</b></div>`;
    if (gs) h += `<div class="fasw"><span class="tx"><span>Rivalsa INPS 4% · <b>${eur(t.rivalsa)}</b></span>${solo(E.regole.rivalsa, c.rivalsa !== false)}</span><input type="checkbox" class="pvsw" role="switch" data-fareg="rivalsa"${E.regole.rivalsa ? ' checked' : ''} aria-label="Rivalsa INPS 4%"></div>`;
    h += '<div class="kv"><span>IVA</span><span class="sm muted">non applicata (forfettario)</span></div>';
    if (t.bolloDovuto && E.tipo === 'carta') {
      h += `<div class="fasw"><span class="tx"><span>Rimborso imposta di bollo ${eur(2)} a carico del paziente</span>${solo(E.regole.bollo, c.bollo !== false)}</span><input type="checkbox" class="pvsw" role="switch" data-fareg="bollo"${E.regole.bollo ? ' checked' : ''} aria-label="Rimborso imposta di bollo a carico del paziente"></div>`;
    } else if (t.bolloDovuto) {
      const on = E.regole.bollo;
      h += `<div class="fasw"><span class="tx">${on ? `<span>${pf ? 'Imposta di bollo (sarà sulla fattura)' : 'Imposta di bollo'} · <b>${eur(2)}</b></span><small>a carico del cliente</small>`
        : `<span>Imposta di bollo · la paghi tu · <b>—</b></span>${pf ? '' : '<small>Non è nel totale. Conta nei bolli del trimestre.</small>'}`}${solo(on, c.bollo !== false)}</span>
        <input type="checkbox" class="pvsw" role="switch" data-fareg="bollo"${on ? ' checked' : ''} aria-label="Bollo a carico del cliente"></div>`;
    }
    h += `<div class="kv big"><span>${E.tipo === 'carta' ? 'Totale' : 'Totale in arrivo'}</span><b>${eur(t.totale)}</b></div>`;
    if (E.tipo === 'carta' && t.bolloDovuto) h += '<p class="sm famarcan">Sull’originale va una marca da bollo da 2 €, con una data uguale o precedente a quella della fattura.</p>';
    if (estero()) h += '<p class="sm muted">Tutto in euro. Se il cliente paga in un’altra moneta, alla data in cui entrano scrivi gli euro arrivati.</p>';
    return `<div class="card facard" id="faTot"><h3>Totali</h3>${h}</div>`;
  }
  function disegna(fuoco) {
    const box = $('faBody'); const att = fuoco || (document.activeElement && box.contains(document.activeElement) ? document.activeElement.id : null);
    const daElim = E.base && E.base.stato === 'bozza';
    box.innerHTML = htmlCliente() + htmlDomanda() + htmlLingua() + htmlNumero() + htmlRighe() + htmlTotali() +
      (E.scartata ? `<div class="note fascart">${SCARTATA}</div>` : '') + `<div id="faCartaAvv" aria-live="polite">${avvisoCarta()}</div>` + (estero() && !E.scartata ? `<div class="fawbox" role="note">${T15}</div>` : '') +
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
    if (id === 'faEsente') return senzaPerche() ? 'Scegli una voce.' : '';
    if (id === 'faRighe') return righeNum().some(r => FC().importoRiga(r) > 0) ? '' : 'Aggiungi almeno una riga con un importo.';
    return '';
  }
  function segna(id) { const e = errore(id); E.err[id] = e; const p = $(id + 'Err'), el = $(id); if (p) { p.textContent = e; p.hidden = !e; } if (el) { el.setAttribute('aria-invalid', e ? 'true' : 'false'); el.classList.toggle('bad', !!e); } return e; }
  function controllaTutto() {
    const ids = ['faCli', ...(pivaUtente() ? [] : ['faPivaU']), 'faTipo', ...(E.tipo === 'copia' || E.tipo === 'carta' ? ['faNum', 'faData'] : []), ...E.righe.flatMap((r, i) => ['faQ' + i, 'faP' + i]), 'faRighe', ...(senzaPerche() ? ['faEsente'] : [])];
    let primo = null; for (const id of ids) if (segna(id) && !primo) primo = id;
    // T13: un compenso in una sola fattura (i dati possono essere cambiati da un altro telefono)
    if (!primo && E.pid) { const occ = FX().mesiOccupati(E.pid, new Set([E.id, E.daPF, E.base && E.base.collegata].filter(Boolean))), p = prog(E.pid);
      for (const ym of E.mesi) if (occ[ym]) { E.err.faRighe = `I compensi di ${meseNome(ym)} di ${p ? p.nome : ''} sono già nella fattura ${FX().nome(occ[ym])}.`; segnaTesto('faRighe'); primo = 'faRighe'; break; } }
    if (primo) { const el = $(primo) || $(primo + 'Err') || (primo === 'faTipo' ? $('faBody').querySelector('input[name=faTipo]') : primo === 'faEsente' ? $('faBody').querySelector('input[name=faEsente]') : null); if (el) { el.focus && el.focus(); el.scrollIntoView && el.scrollIntoView({ block: 'center' }); } return false; }
    return true;
  }
  function segnaTesto(id) { const p = $(id + 'Err'); if (p) { p.textContent = E.err[id]; p.hidden = !E.err[id]; } }

  // ---------- il record da salvare ----------
  function record(stato) {
    const c = clienteOra(), pfx = E.tipo === 'pf', righe = righeNum().filter(r => r.desc || r.prezzo), t = FC().totali(righe, E.regole, prev(), pfx);
    const vecchio = E.id ? FX().FT()[E.id] || {} : {};
    const mesi = [...E.mesi].filter(m => righe.some(r => r.ym === m)).sort();
    const o = Object.assign({}, vecchio, {
      id: E.id || uid(), tipoDoc: pfx ? 'pro-forma' : E.tipo === 'carta' ? 'fattura-carta' : 'copia-cortesia', serie: pfx ? 'PF' : '', stato,
      cliente: c ? Object.assign(FX().pulisciCliente(c), { id: E.cid || c.id || '' }) : { id: '' }, pid: E.pid || '', mesi, righe,
      regole: Object.assign({ rivalsa: prev() === 'gs' && !!E.regole.rivalsa, bollo: !!E.regole.bollo, prev: prev() }, ord() ? { regime: 'ord', iva: FC().regoleOrd(E.regole), ritenuta: !!E.regole.ritenuta } : {}), totali: t
    });
    if (pfx) { o.numero = stato === 'bozza' ? (vecchio.numero || null) : pfNumero(); o.data = stato === 'bozza' && !vecchio.numero ? '' : (vecchio.stato && vecchio.stato !== 'bozza' ? vecchio.data : today()); o.anno = o.data ? +o.data.slice(0, 4) : annoOra(); o.pagamentoEntro = FC().dataValida(E.entro) ? E.entro : ''; }
    else if (!E.scartata) { const n = +String(E.numero).trim(); o.numero = Number.isInteger(n) && n > 0 && n < 1e6 ? n : null; o.data = FC().dataValida(E.data) ? E.data : ''; o.anno = annoOra(); }
    if (E.daPF) o.collegata = E.daPF;
    // P5: la carta ha la marca (fuori dal conto dei bolli, 04 t98 R-P5-22); la copia per l'estero ricorda la lingua (R-P5-15)
    if (E.tipo === 'carta') o.totali = Object.assign({}, t, { bolloDaVersare: 0, bolloDovuto: t.bolloDovuto });
    if (estero()) o.lingua = linguaOra(); else delete o.lingua;
    if (stato !== 'bozza' && E.daPF && !E.base) { const P = FX().fattura(E.daPF); if (P && P.stato === 'pagata') { o.stato = 'pagata'; o.dataIncasso = P.dataIncasso; } }
    return o;
  }
  function salvaPivaUtente() {
    if (pivaUtente()) return; const v = String(E.pivaU || '').replace(/\s/g, ''); if (!FC().pivaOk(v)) return;
    const P = D().piva || (D().piva = {}); P.fatt = Object.assign({}, fatt(), { piva: v, updatedAt: Date.now() });
  }
  function salvaBozza() {
    leggiTutto(); salvaPivaUtente();
    const o = FX().salvaFattura(Object.assign(record('bozza'), { tipoDoc: E.tipo === 'pf' ? 'pro-forma' : E.tipo === 'carta' ? 'fattura-carta' : 'copia-cortesia' }));
    changed(); chiudiModal(); render(); toast('✓ Bozza salvata.');
    return o;
  }
  function salvaDefinitiva() {
    leggiTutto(); if (!controllaTutto()) { chiudiPrev(); return; }
    salvaPivaUtente();
    const em = emittente(); if (!em.piva) em.piva = pivaUtente();
    const stato = E.scartata ? (E.base.stato === 'pagata' ? 'pagata' : 'scartata') : 'emessa', o = FX().salvaFattura(Object.assign(record(stato), { emittente: em }));
    if (o.lingua && E.cid) { const cl = FX().CL()[E.cid]; if (cl && cl.lingua !== o.lingua) FX().CL()[E.cid] = Object.assign({}, cl, { lingua: o.lingua, updatedAt: Date.now() }); }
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
  // ---------- P5 · modelli F3 (carta), F4 (copia per l'estero, anche bilingue), F5 (nota su carta) e nota copia di cortesia ----------
  // 02 t98 §8, 04 t98 R-P5-16/19/21 e la tabella bilingue §4. Una descrizione sola, disegnata dall'anteprima (qui) e dal PDF (fattpdf.js).
  const REG = 'Operazione senza applicazione dell’IVA, effettuata ai sensi dell’art. 1, commi 54-89, della L. 190/2014 (regime forfettario).';
  const REG_EN = 'Transaction without Italian VAT, under Article 1, paragraphs 54-89, of Law no. 190/2014 (Italian flat-rate scheme).';
  const CARTA = 'Documento emesso in forma cartacea (art. 10-bis D.L. 119/2018).';
  const BOLLO_EL = 'Imposta di bollo assolta in modo virtuale sull’originale elettronico.', BOLLO_EL_EN = 'Stamp duty paid virtually on the electronic original.';
  const SDI_EST = 'I dati di questa fattura sono comunicati al Sistema di Interscambio italiano (art. 1, c. 3-bis, D.Lgs. 127/2015).', SDI_EST_EN = 'The data of this invoice are reported to the Italian Exchange System (SdI).';
  const ASSOLTA = 'Imposta di bollo assolta sull’originale';
  // O2: diciture dell'ordinario per PDF e copia (04, 23/12). «Ti arrivano in banca» resta solo a schermo; sul documento «Netto a pagare».
  const ORD = { n18: 'Operazione esente IVA ai sensi dell’art. 10, comma 1, n. 18, DPR 633/1972', n20: 'Operazione esente IVA ai sensi dell’art. 10, comma 1, n. 20, DPR 633/1972',
    split: 'Scissione dei pagamenti, art. 17-ter DPR 633/1972', reverse: 'Inversione contabile, art. 17, comma 6, DPR 633/1972',
    rit: 'Ritenuta d’acconto 20% ai sensi dell’art. 25 DPR 600/1973', riv: 'Rivalsa INPS 4% ai sensi dell’art. 1, comma 212, L. 662/1996' };
  const ordF = f => !!(f.regole && f.regole.regime === 'ord');
  function dicOrd(f) {
    const I = f.regole.iva || {}, t = f.totali;
    return [...(I.esente ? [ORD[I.esente]] : []), ...(I.split ? [ORD.split] : []), ...(I.reverse ? [ORD.reverse] : []), ...(t.ritenuta ? [ORD.rit] : []), ...(t.rivalsa ? [ORD.riv] : [])];
  }
  // righe dei totali di una pro-forma o copia di cortesia: [etichetta, importo]; fin = riga in grassetto; dopo = ritenuta e netto (solo ordinario)
  function righeTot(f) {
    const t = f.totali, pfx = f.tipoDoc === 'pro-forma', bollo = t.bollo ? [[pfx ? 'Imposta di bollo (sarà sulla fattura)' : 'Imposta di bollo', t.bollo]] : [];
    const fin = [pfx ? 'Totale richiesto' : 'Totale', t.totale];
    if (!ordF(f)) return { tot: [['Compenso', t.compenso], ...(t.rivalsa ? [['Rivalsa INPS 4%', t.rivalsa]] : []), ...bollo], fin, dopo: [] };
    const I = f.regole.iva || {};
    const tot = [['Compenso', t.compenso], ...(t.rivalsa ? [['Rivalsa INPS 4%', t.rivalsa]] : []), ['Imponibile', t.imponibile], ...(t.iva ? [[`IVA ${t.aliq}%`, t.iva]] : []), ...bollo];
    const dopo = [...(t.ritenuta ? [['Ritenuta d’acconto 20%', -t.ritenuta]] : []), ...(I.split && t.iva ? [['IVA che versa il cliente', -t.iva]] : [])];
    return { tot, fin: [pfx ? 'Totale richiesto' : 'Totale fattura', t.totale], dopo: dopo.length ? [...dopo, ['Netto a pagare', t.ricevuto]] : [] };
  }
  const nuovi = f => FX().nota(f) || FX().carta(f) || (f.tipoDoc === 'copia-cortesia' && f.cliente && f.cliente.tipo === 'estero');
  const n2m = v => (+v).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' });
  const menoN = v => '− ' + n2m(Math.abs(v)), menoE = v => menoN(v) + ' €';
  // o = {copia: true} per la copia della fattura su carta che resta al professionista (zip del commercialista)
  function modello(f, em0, o = {}) {
    const em = em0 || f.emittente || emittente(), c = f.cliente, t = f.totali, nt = FX().nota(f), cartaF = FX().carta(f), cartaN = nt && f.forma === 'carta', su = cartaF || cartaN;
    const en = !nt && !su && f.lingua === 'it-en';
    const emRighe = [[em.nome, riga2(em)].filter(Boolean).join(' · '), [em.cf ? 'C.F. ' + em.cf : '', em.piva ? 'P.IVA ' + em.piva : ''].filter(Boolean).join(' · ')].filter(Boolean);
    const idCl = c.tipo === 'persona' ? (c.cf ? 'C.F. ' + c.cf : '') : idCliente(c);
    const cl = { et: su ? ['Paziente'] : nt ? ['Spett.le'] : ['Cliente', en ? 'Customer' : ''], righe: [c.nome, riga2(c), idCl].filter(Boolean) };
    const num = nt ? FX().nome(f) : `${f.numero}/${f.anno}`;
    const m = { en, emRighe, cl, marca: null, riquadro: null, sotto: [] };
    if (nt) {
      m.titolo = [`Nota di credito n. ${num} del ${gm(f.data)}`];
      m.sotto = [`Storno totale della fattura n. ${f.rifNome} del ${gm(f.rifData)}`];
      if (!su) m.riquadro = T3;
      m.cols = su ? [{ t: ['Descrizione'], w: 0.62 }, { t: ['Sedute'], w: 0.14, al: 'r' }, { t: ['Importo'], w: 0.24, al: 'r' }] : [{ t: ['Descrizione'], w: 0.76 }, { t: ['Importo'], w: 0.24, al: 'r' }];
      const L = f.righe.length ? f.righe : [{ desc: su ? 'Prestazione sanitaria' : '', q: 1, prezzo: Math.abs(t.compenso) }];
      m.righe = L.map(r => su ? [r.desc, String(r.q).replace('.', ','), menoN(FC().importoRiga(r))] : [r.desc, menoN(FC().importoRiga(r))]);
      m.totali = [...(!su ? [[['Compenso'], menoE(t.compenso)]] : []), ...(t.rivalsa ? [[['Rivalsa INPS 4%'], menoE(t.rivalsa)]] : [])];
      m.fin = [['Totale'], menoE(t.totale)];
      m.dic = [...(ordF(f) ? dicOrd(f).map(x => [x]) : [[su ? REG : T5[0]]]), ...(su ? [[CARTA]] : t.bolloDaVersare ? [[BOLLO_EL]] : [])];
      if (su && t.bolloDovuto) m.marca = o.copia ? 'copia' : 'orig';
      return m;
    }
    const n2r = v => n2m(v);
    if (cartaF) {
      m.titolo = [`Fattura n. ${num} del ${gm(f.data)}`];
      m.cols = [{ t: ['Descrizione'], w: 0.5 }, { t: ['Sedute'], w: 0.12, al: 'r' }, { t: ['Prezzo'], w: 0.19, al: 'r' }, { t: ['Importo'], w: 0.19, al: 'r' }];
      m.righe = f.righe.map(r => [r.desc, String(r.q).replace('.', ','), n2r(r.prezzo), n2r(FC().importoRiga(r))]);
      m.totali = [[['Compenso'], eur(t.compenso)], ...(t.rivalsa ? [[['Rivalsa INPS 4%'], eur(t.rivalsa)]] : []), ...(t.iva ? [[[`IVA ${t.aliq}%`], eur(t.iva)]] : []), ...(t.bollo ? [[['Rimborso imposta di bollo'], eur(t.bollo)]] : [])];
      m.fin = [['Totale'], eur(t.totale)];
      m.dic = [...(ordF(f) ? dicOrd(f).map(x => [x]) : [[REG]]), [CARTA], ...(em.iban ? [['Pagamento: bonifico su ' + ibanGruppi(em.iban)]] : [])];
      if (t.bolloDovuto) m.marca = o.copia ? 'copia' : 'orig';
      return m;
    }
    // copia per l'estero (F4): ogni etichetta in italiano e, se scelto, sotto in inglese; l'«Altra dicitura» solo in italiano
    m.titolo = [`Fattura n. ${num} del ${gm(f.data)} – copia di cortesia`, en ? `Invoice no. ${num} dated ${gm(f.data)} – courtesy copy` : ''];
    m.cols = [{ t: ['Descrizione', en ? 'Description' : ''], w: 0.76 }, { t: ['Compenso', en ? 'Fee' : ''], w: 0.24, al: 'r' }];
    m.righe = f.righe.map(r => [r.desc, n2r(FC().importoRiga(r))]);
    m.totali = [[['Compenso', en ? 'Fee' : ''], eur(t.compenso)], ...(t.rivalsa ? [[['Rivalsa INPS 4%', en ? 'INPS social security surcharge 4%' : ''], eur(t.rivalsa)]] : []),
      ...(t.iva ? [[[`IVA ${t.aliq}%`, en ? `VAT ${t.aliq}%` : ''], eur(t.iva)]] : []), ...(t.bollo ? [[['Rimborso imposta di bollo', en ? 'Stamp duty reimbursement' : ''], eur(t.bollo)]] : [])];
    m.fin = [['Totale', en ? 'Total' : ''], eur(t.totale)];
    m.dic = [...(ordF(f) ? dicOrd(f).map(x => [x]) : [[REG, en ? REG_EN : '']]), ...(t.bolloDaVersare ? [[BOLLO_EL, en ? BOLLO_EL_EN : '']] : []), [SDI_EST, en ? SDI_EST_EN : ''], ...(c.dicitura ? [[c.dicitura]] : []), ...(em.iban ? [['Pagamento: bonifico su ' + ibanGruppi(em.iban)]] : [])];
    return m;
  }
  function docModello(f, em, o) {
    const m = modello(f, em, o), two = a => `${esc(a[0])}${a[1] ? `<span class="faen">${esc(a[1])}</span>` : ''}`;
    const head = m.cols.map(c => `<th${c.al ? ' class="r"' : ''}>${two(c.t)}</th>`).join('');
    const righe = m.righe.map(r => `<tr>${r.map((v, i) => `<td${m.cols[i].al ? ' class="r"' : ''}>${esc(v)}</td>`).join('')}</tr>`).join('');
    const tot = m.totali.map(([a, v]) => `<div><span>${two(a)}</span><span>${esc(v)}</span></div>`).join('') + `<div class="fin"><span>${two(m.fin[0])}</span><span>${esc(m.fin[1])}</span></div>`;
    return `<div class="a4 fadoc" aria-label="${esc(m.titolo[0])}">${m.riquadro ? `<div class="tipo">${esc(m.riquadro)}</div>` : ''}
      <h2>${esc(m.titolo[0])}</h2>${m.titolo[1] ? `<p class="faen">${esc(m.titolo[1])}</p>` : ''}${m.sotto.map(x => `<p><b>${esc(x)}</b></p>`).join('')}
      <div>${m.emRighe.map(esc).join('<br>')}</div>
      <div class="box cl"><small>${two(m.cl.et)}</small>${m.cl.righe.map(esc).join('<br>')}</div>
      <table><thead><tr>${head}</tr></thead><tbody>${righe}</tbody></table>
      <div class="tot">${tot}</div><div class="dic">${m.dic.map(d => `<p>${esc(d[0])}${d[1] ? `<span class="faen">${esc(d[1])}</span>` : ''}</p>`).join('')}</div>
      ${m.marca ? `<div class="famarca">${m.marca === 'copia' ? esc(ASSOLTA) : 'Marca da bollo'}</div>` : ''}<div class="piede">Pagina 1 di 1</div></div>`;
  }
  function docHtml(f, em0, o) {
    if (nuovi(f)) return docModello(f, em0, o);
    const em = em0 || f.emittente || emittente(), c = f.cliente, t = f.totali, pfx = f.tipoDoc === 'pro-forma', num = pfx ? `PF ${f.numero}/${f.anno}` : `${f.numero}/${f.anno}`;
    const idCl = idCliente(c);
    const n2 = v => (+v).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' });
    const righe = f.righe.map(r => `<tr><td>${esc(r.desc)}</td><td class="r">${esc(String(r.q).replace('.', ','))}</td><td class="r">${n2(r.prezzo)}</td><td class="r">${n2(FC().importoRiga(r))}</td></tr>`).join('');
    const RT = righeTot(f), v = b => b < 0 ? menoE(b) : eur(b);
    const tot = RT.tot.map(([a, b]) => `<div><span>${esc(a)}</span><span>${v(b)}</span></div>`).join('') + `<div class="fin"><span>${esc(RT.fin[0])}</span><span>${eur(RT.fin[1])}</span></div>`
      + RT.dopo.map(([a, b], i) => `<div${i === RT.dopo.length - 1 ? ' class="fin"' : ''}><span>${esc(a)}</span><span>${v(b)}</span></div>`).join('');
    const dic = [...(ordF(f) ? dicOrd(f) : T5), ...(!pfx && t.bollo ? [T4] : []), ...(em.iban ? ['Pagamento: bonifico su ' + ibanGruppi(em.iban)] : [])].map(x => `<p>${esc(x)}</p>`).join('');
    return `<div class="a4 fadoc" aria-label="${pfx ? 'Pro-forma' : 'Copia di cortesia'} ${esc(num)}"><div class="tipo${pfx ? ' pf' : ''}">${pfx ? T6 : T3}</div>
      <div class="testa4"><div><h2>${pfx ? 'Pro-forma ' + esc(num) : 'Fattura n. ' + esc(num)}</h2>${esc(em.nome)}${riga2(em) ? ' · ' + esc(riga2(em)) : ''}<br>${[em.cf ? 'C.F. ' + esc(em.cf) : '', em.piva ? 'P.IVA ' + esc(em.piva) : ''].filter(Boolean).join(' · ')}</div>
      <div class="boxes"><div class="box"><small>Data</small>${gm(f.data)}</div>${pfx && f.pagamentoEntro ? `<div class="box"><small>Pagamento entro il</small>${gm(f.pagamentoEntro)}</div>` : ''}</div></div>
      <div class="box cl"><small>Spett.le</small>${esc(c.nome)}${riga2(c) ? ' · ' + esc(riga2(c)) : ''}${idCl ? ' · ' + esc(idCl) : ''}</div>
      <table><thead><tr><th>Descrizione</th><th class="r">Q.tà</th><th class="r">Prezzo</th><th class="r">Importo</th></tr></thead><tbody>${righe}</tbody></table>
      <div class="tot">${tot}</div><div class="dic">${dic}</div><div class="piede">Pagina 1 di 1</div></div>`;
  }
  function apriPrev(f, salvabile, em) {
    $('faPrevT').textContent = f.tipoDoc === 'pro-forma' ? (f.numero ? `Pro-forma PF ${f.numero}/${f.anno}` : 'Pro-forma') : FX().nota(f) ? FX().titolo(f) : `Fattura ${f.numero}/${f.anno}`;
    $('faPrevBody').innerHTML = docHtml(f, em);
    $('faPrevBtns').innerHTML = salvabile ? `<button type="button" class="btn" data-fasalva="">${E.scartata ? 'Salva le correzioni' : f.tipoDoc === 'pro-forma' ? 'Salva il pro-forma' : 'Salva la fattura'}</button><button type="button" class="btn ghost" data-faprevchiudi="">Torna a modificare</button>`
      : '<button type="button" class="btn ghost" data-faprevchiudi="">Chiudi</button>';
    $('faPrev').hidden = false; $('faPrev').querySelector('.sheet').scrollTop = 0; requestAnimationFrame(() => $('faPrevBtns').querySelector('button')?.focus());
  }
  function chiudiPrev() { $('faPrev').hidden = true; }
  function vedi() {
    leggiTutto(); if (!controllaTutto()) return;
    const o = record(E.scartata ? E.base.stato : 'emessa'); if (E.tipo === 'pf') { o.numero = pfNumero(); o.data = E.base && E.base.stato !== 'bozza' ? E.base.data : today(); o.anno = +o.data.slice(0, 4); }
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
    if (FX().nota(f) && g.FattNota) { $('faBody').innerHTML = g.FattNota.htmlDet(f); if (fuoco && $(fuoco)) $(fuoco).focus(); return; }
    const pfx = FX().pf(f), p = f.pid ? prog(f.pid) : null, copia = pfx ? FX().copiaDi(f) : null, nA = FX().notaDi(f), sc = FX().scartata(f);
    const tag = nA ? '<span class="fatag mut">Annullata</span>' : sc ? '<span class="fatag err">Scartata dallo SdI</span>' : f.stato === 'pagata' ? (pfx ? (copia ? `<span class="fatag mut">Diventato fattura ${esc(FX().nome(copia))}</span>` : '<span class="fatag warn">Manca la fattura elettronica</span>') : `<span class="fatag ok">Pagata il ${gm(f.dataIncasso)}</span>`)
      : f.stato === 'scartata' ? '<span class="fatag err">Scartata dallo SdI</span>' : pfx ? '<span class="fatag mut">Pro-forma</span>' : '<span class="fatag warn">In arrivo</span>';
    const all = FX().allegata(f), FA = g.FattAllega, t = f.totali, conRit = all && t.ritenuta > 0;
    let h = `<div class="card facard"><h3>${esc(f.cliente.nome || 'Cliente')} ${tag}</h3>` + kv('Data', `<b>${gm(f.data)}</b>`) + kv('Tipo', `<span class="sm">${esc(FX().tipoTesto(f))}</span>`) +
      (p && f.mesi.length ? kv('Progetto', `<span class="sm">${esc(p.nome)} · ${esc(elencoMesi(f.mesi))}</span>`) : '') +
      (pfx && f.pagamentoEntro ? kv('Pagamento entro il', `<b>${gm(f.pagamentoEntro)}</b>`) : '') +
      // P3 (02 t95 §5.1): con una ritenuta, Totale · Ritenuta − · Ricevuto (o «Da incassare» finché non è pagata)
      (conRit ? kv('Totale', `<b>${eur(t.totale)}</b>`) + f.trattenute.map(r => kv(r.tipo === 'RT01' || r.tipo === 'RT02' ? 'Ritenuta d’acconto' : `Contributi ${esc(g.FattXml.FONDI[r.tipo] || '')}`, `<span>− ${eur(r.importo)}</span>`)).join('') +
        kv(f.stato === 'pagata' ? 'Ricevuto' : 'In arrivo', `<b${nA ? ' class="fabarr"' : ''}>${eur(t.ricevuto)}</b>`, 'big')
        : kv(f.stato === 'pagata' || nA ? 'Totale' : 'Totale in arrivo', `<b${nA ? ' class="fabarr"' : ''}>${eur(t.totale)}</b>`, 'big'));
    // P5 (02 t98 §3.3): annullata con la nota; la fattura resta con i suoi dati (03 t98 Z14)
    if (nA) h += `<p class="sm">Annullata con la nota di credito ${esc(FX().nome(nA))} del ${gm(nA.data)}.</p><div class="acts"><button type="button" class="btn ghost sm" data-faapri="${esc(nA.id)}">Apri la nota</button></div>`;
    const c2 = FX().avvisoC2(f); if (c2) h += `<p class="sm faavv" role="note">${esc(c2)}</p>`;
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
    if (nA && p) h += `<div class="note fanprog" role="note"><p>La ${esc(FX().nome(f))} era collegata al progetto «${esc(p.nome)}»: il compenso stimato resta. Se non lo aspetti più, toglilo dal progetto.</p><button type="button" class="btn ghost sm" data-fd="progetto">Apri il progetto</button></div>`;
    if (f.stato === 'emessa' && !nA) {
      h += `<div class="card facard"><h3>È arrivato il pagamento?</h3>${campoIncasso(today(), pfx ? '✓ Segna come pagato' : '✓ Segna come pagata', 'fapaga')}`;
      if (p && f.mesi.length) h += `<p class="sm muted">Segna «Entrati» anche i compensi di ${esc(elencoMesi(f.mesi))} di ${esc(p.nome)}, con la stessa data: i soldi si contano una volta sola.</p>`;
      h += '</div>';
    }
    if (g.FattPdf) h += g.FattPdf.scheda(f);
    if (pfx && f.stato === 'pagata' && !copia) h += `<div class="note fat7">Ora fai la fattura elettronica con il tuo programma, entro il ${gm(FC().entro12(f.dataIncasso))} (12 giorni dal pagamento).</div><div class="acts"><button type="button" class="btn" data-fd="hofatto">Ho fatto la fattura elettronica</button><button type="button" class="btn ghost" data-fd="allegaxml">Allega l’XML</button></div>`;
    if (pfx && copia) h += `<div class="acts"><button type="button" class="btn ghost" data-faapri="${esc(copia.id)}">Apri la fattura ${esc(FX().nome(copia))}</button></div>`;
    const xmlAll = all && f.allegato && f.allegato.tipo !== 'pdf';
    if (sc) { const e = FX().entroScarto(f);
      h += `${e && today() > e ? '<p class="sm faavv" role="note">Sono passati più di 5 giorni dallo scarto: chiedi al commercialista se puoi ancora rimandarla con lo stesso numero.</p>' : e ? `<p class="sm">Rimandala entro il ${gm(e)}.</p>` : ''}<div class="note fascart" role="note">${SCARTATA}</div><div class="acts">${xmlAll ? '<button type="button" class="btn" data-fd="allegaxml">Allega l’XML corretto</button>' : '<button type="button" class="btn" data-fd="correggi">Correggi i dati</button>'}<button type="button" class="btn ghost" data-fd="rimandata">L’ho rimandata</button></div>`; }
    // 03 t98 Z20: niente «Devi correggere?» su pro-forma, bozze, annullate, scartate (e Cestino, serie PF)
    if (!pfx && (f.stato === 'emessa' || f.stato === 'pagata') && !nA && !sc) h += '<div class="acts"><button type="button" class="btn ghost" data-fd="corr">Devi correggere questa fattura?</button></div>';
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
  const campoIncasso = (v, bt, cls) => `<label for="faInc">Entrati il</label><input type="date" id="faInc" value="${esc(v)}" max="${today()}" aria-describedby="faIncErr"><p class="sm err pverr" id="faIncErr" role="alert" hidden></p>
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
    if (a === 'togli') { FX().togliPagamento(f.id); disegnaDet(); toast('Pagamento tolto: la fattura è di nuovo in arrivo.'); return; }
    if (a === 'doc') { apriPrev(f, false); return; }
    if (a === 'allegaxml') { g.FattAllega.allegaXml(f.id); return; }
    if (a === 'scaricaxml') { g.FattPdf.scaricaAllegato(f.id); return; }
    if (a === 'ricpf') { DETRIC = true; disegnaDet('faRicPF'); return; }
    if (a === 'annullaric') { DETRIC = false; disegnaDet(); return; }
    if (a === 'salvaric') {
      const v = g.FattAllega.leggiNum($('faRicPF')?.value), ok = Number.isFinite(v) && v > 0 && v <= 1e9, e = $('faRicPFErr');
      if (!ok) { if (e) { e.textContent = $('faRicPF')?.value.trim() ? 'L’importo arrivato deve essere più di 0.' : 'Scrivi l’importo arrivato.'; e.hidden = false; } $('faRicPF')?.setAttribute('aria-invalid', 'true'); $('faRicPF')?.focus(); return; }
      FX().salvaFattura(Object.assign({}, FX().FT()[f.id], { ricevuto: FC().r2(v) })); changed(); render(); DETRIC = false; disegnaDet(); toast('✓ Importo ricevuto cambiato.'); return;
    }
    if (a === 'invia') { g.FattPdf.invia(f.id); return; }
    if (a === 'apripdf') { g.FattPdf.apri(f.id); return; }
    if (a === 'hofatto') { nuova({ daPF: f.id }); return; }
    if (a === 'correggi') { if (FX().allegata(f)) g.FattAllega.correggiAMano(f.id); else nuova({ id: f.id }); return; }
    if (a === 'rimandata') { FX().rimandata(f.id); disegnaDet(); toast(`✓ La ${FX().nome(f)} è di nuovo emessa.`); return; }
    if (a === 'progetto') { const pid = f.pid; chiudiModal(); if (pid && prog(pid) && typeof openProj === 'function') openProj(pid); return; }
    if (g.FattNota && await g.FattNota.azione(a, f)) return; // azione è async: si aspetta la risposta
    // 03 t94 d3: se il PDF è su Drive, resta lì
    const suDrive = f => f.pdf && f.pdf.id ? ' Il PDF resta nella cartella Partita IVA del tuo Drive: lo togli tu, se vuoi.' : '';
    if (a === 'elpf') { if (await conferma(`Elimino il pro-forma ${FX().nome(f)}? Il numero PF ${f.numero} non si riusa.${suDrive(f)}`, 'Elimina il pro-forma', 'danger')) { FX().nelCestino(f.id); chiudiModal(); toast('Pro-forma nel cestino: lo recuperi per 30 giorni.'); } return; }
    if (a === 'corr') {
      // 02 t98 §1: scelte in righe; la fattura su carta è l'originale: per lei solo la nota (04 t98 R-P5-1, SC5)
      const el = !FX().carta(f);
      const v = await scelta('Devi correggere questa fattura?', [
        ...(el ? [{ t: 'Lo SdI l’ha scartata', s: 'Torna modificabile, con lo stesso numero e la stessa data.', v: 'sc' }] : []),
        { t: 'Annulla con una nota di credito', s: 'Per una fattura arrivata al cliente ma sbagliata (per esempio il cliente o l’importo).', v: 'nc' },
        ...(el ? [{ t: 'L’ho salvata per sbaglio', s: 'Toglila da Soldirini: la fattura vera non cambia.', v: 'sb' }] : [])]);
      if (v === 'sc') { const d = await chiediScarto(f); if (d) { FX().segnaScartata(f.id, d); disegnaDet(); } }
      if (v === 'nc' && g.FattNota) g.FattNota.inizia(f.id);
      if (v === 'sb' && await conferma(`Tolgo la ${FX().nome(f)} da Soldirini? La fattura elettronica nel tuo programma non cambia.${suDrive(f)}`, 'Togli da Soldirini', 'danger')) { FX().nelCestino(f.id); chiudiModal(); toast('Fattura tolta da Soldirini: la recuperi dal cestino per 30 giorni.'); }
    }
  }

  // ---------- P5: finestra con le scelte in righe (02 t98 §1) e data della notifica di scarto (§2) ----------
  function scelta(tit, L) {
    return new Promise(res => {
      const m = $('dlg'), msg = $('dlgMsg'), bt = $('dlgBtns');
      msg.innerHTML = `<b class="dlgt">${esc(tit)}</b><span class="faopzl">${L.map((o, i) => `<button type="button" class="faopz" data-o="${i}"><b>${esc(o.t)}</b><small>${esc(o.s)}</small></button>`).join('')}</span>`;
      bt.innerHTML = '<button class="btn ghost" data-i="0">Annulla</button>'; m.hidden = false;
      const fine = v => { m.hidden = true; msg.onclick = null; bt.onclick = null; res(v); };
      msg.onclick = e => { const x = e.target.closest('[data-o]'); if (x) fine(L[+x.dataset.o].v); };
      bt.onclick = e => { if (e.target.closest('[data-i]')) fine(null); };
      requestAnimationFrame(() => msg.querySelector('[data-o]')?.focus());
    });
  }
  const erroreScarto = (f, v) => !FC().dataValida(v) || v > today() ? 'Scegli un giorno fino a oggi.' : v < f.data ? `La notifica non può essere prima della fattura (${gm(f.data)}).` : '';
  async function chiediScarto(f) {
    let v = today(), e = '';
    for (;;) {
      const ok = await ask(`<b class="dlgt">La ${esc(FX().nome(f))} è stata scartata dallo SdI?</b><span class="fascd"><label for="faScD">Data della notifica di scarto</label><input type="date" id="faScD" value="${esc(v)}" max="${today()}" data-min="${esc(f.data)}" aria-describedby="faScDErr faScDN"${e ? ' aria-invalid="true"' : ''}><span class="sm err pverr" id="faScDErr" role="alert"${e ? '' : ' hidden'}>${esc(e)}</span><span class="sm muted" id="faScDN">Se la notifica è arrivata prima di oggi, scrivi quel giorno: i 5 giorni contano da lì.</span></span>`,
        [{ t: 'Segna scartata', v: true }, { t: 'Annulla', v: false, cls: 'ghost' }], true);
      if (!ok) return null;
      v = $('faScD') ? $('faScD').value : ''; e = erroreScarto(f, v); if (!e) return v;
    }
  }
  // errore alla perdita del fuoco, senza chiudere la finestra
  document.addEventListener('focusout', e => { if (e.target.id !== 'faScD') return; const f = FX().fattura(DET); if (!f) return; const x = erroreScarto(f, e.target.value), p = $('faScDErr'); if (p) { p.textContent = x; p.hidden = !x; } e.target.setAttribute('aria-invalid', x ? 'true' : 'false'); });

  // ======================= eventi =======================
  $('faClose').onclick = () => { if (DET) chiudiModal(); else esci(); };
  $('faModal').addEventListener('click', e => {
    if (e.target.id === 'faModal') { if (DET) chiudiModal(); else esci(); return; }
    const b = e.target.closest('button'); if (!b) return;
    if (DET) { if (b.dataset.fd) azioneDet(b.dataset.fd); return; }
    if (!E) return;
    if (b.id === 'faCli') { leggiTutto(); E.picker = !E.picker; disegna(E.picker ? 'faCerca' : 'faCli'); return; }
    if (b.dataset.facl) { leggiTutto(); E.cid = b.dataset.facl; E.clienteCopia = null; E.lingua = null; const c = FX().cliente(E.cid); if (c && c.pid && !E.pid) E.pid = c.pid; E.picker = false; E.sporco = true; E.err.faCli = ''; tipoDaCliente(); disegna('faCli'); return; }
    if (b.hasAttribute('data-faclnuovo')) { leggiTutto(); g.Clienti.apri({ pid: E.pid, poi: id => { if (!E) return; E.cid = id; E.clienteCopia = null; E.lingua = null; const c = FX().cliente(id); if (c && c.pid && !E.pid) E.pid = c.pid; E.picker = false; E.sporco = true; E.err.faCli = ''; tipoDaCliente(); disegna('faCli'); } }); return; }
    if (b.dataset.falingua) { leggiTutto(); E.lingua = b.dataset.falingua; E.sporco = true; disegna(); $('faBody').querySelector(`[data-falingua="${E.lingua}"]`)?.focus(); return; }
    if (b.hasAttribute('data-fadic')) { leggiTutto(); const id = E.cid; if (id && FX().cliente(id)) g.Clienti.apri({ id, poi: () => { if (E) disegna('faCli'); } }); return; }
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
    if (t.dataset.fareg) { const k = t.dataset.fareg;
      if (k === 'split' || k === 'reverse') { E.regole.iva = Object.assign({}, E.regole.iva, { [k]: t.checked }); if (t.checked) { E.altro = true; if (k === 'reverse') E.regole.iva.split = false; else E.regole.iva.reverse = false; } }
      else { E.regole[k] = t.checked; if (k === 'ritenuta') E.ritToccata = true; }
      aggiornaTotali(); $('faBody').querySelector(`[data-fareg="${k}"]`)?.focus(); return; }
    if (t.name === 'faIva') { const v = t.value, I = E.regole.iva, dI = regoleNuove(conf()).iva || {};
      E.regole.iva = Object.assign({}, I, v === 'es' ? { aliq: 0, esente: dI.esente || '' } : { aliq: +v, esente: '' }); aggiornaTotali(); $('faBody').querySelector(`input[name=faIva][value="${v}"]`)?.focus(); return; }
    if (t.name === 'faEsente') { E.regole.iva = Object.assign({}, E.regole.iva, { esente: t.value }); E.err.faEsente = ''; aggiornaTotali(); $('faBody').querySelector(`input[name=faEsente][value="${t.value}"]`)?.focus(); return; }
    if (t.id === 'faData') { leggiTutto(); disegna('faData'); return; }
  });
  $('faModal').addEventListener('toggle', e => { if (E && e.target.classList && e.target.classList.contains('faaltro')) E.altro = e.target.open; }, true);
  $('faModal').addEventListener('focusout', e => {
    if (!E) return; const id = e.target.id; if (!id) return; leggiTutto();
    if (['faNum', 'faData', 'faPivaU'].includes(id) || /^fa[QP]\d+$/.test(id)) { segna(id); if (id === 'faNum' || id === 'faData') { const a = $('faAvv'); if (a) a.innerHTML = avvisiNumero(); const c = $('faCartaAvv'); if (c) c.innerHTML = avvisoCarta(); } }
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

  g.FattNuova = { nuova, apri: dettaglio, dettaglio, docHtml, emittente, scelta, chiediScarto, apriModal, mostra, chiudi: chiudiModal, stato: () => ({ E, DET }), ridisegna: () => { if (DET) disegnaDet(); },
    TESTI: { T3, T4, T5, T6, REG, REG_EN, CARTA, BOLLO_EL, BOLLO_EL_EN, SDI_EST, SDI_EST_EN, ASSOLTA, ORD }, riga2, idCliente, ibanGruppi, modello, nuovi, righeTot, dicOrd, ordF };
})(window);
