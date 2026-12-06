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
//   clienti[id]  = {id, tipo:'azienda'|'persona'|'estero', nome, piva, cf, ivaEstero, via, cap, comune, prov, naz, pid, updatedAt, deleted, deletedAt}
//   piva.fatt    = {piva, iban, updatedAt}  numero di partita IVA e IBAN (voce a parte: la P1 riscrive conf solo con le sue chiavi)
// Chi non accende la partita IVA non vede niente di nuovo e le cifre non cambiano.
(function (g) {
  const FC = () => g.FattCalc;
  // leggere non crea le raccolte (D() resta uguale finché non si salva una fattura o un cliente); FT(true)/CL(true) per scrivere
  const FT = w => D().fatture || (w ? (D().fatture = {}) : {});
  const CL = w => D().clienti || (w ? (D().clienti = {}) : {});
  const obj = x => x && typeof x === 'object' && !Array.isArray(x);
  const gm = d => FC().dataValida(d) ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : '';
  const gmCorta = d => FC().dataValida(d) ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : '';
  const STATI = ['bozza', 'emessa', 'pagata', 'scartata'], TIPI = ['copia-cortesia', 'pro-forma', 'fattura'], TIPI_ALL = ['xml', 'p7m', 'pdf'], TIPI_CL = ['azienda', 'persona', 'estero'];
  const attive = () => !!(g.Piva && g.Piva.attiva());

  // ======================= lettura (03 F2: i dati da Drive o da una copia non sono fidati; valore rovinato → campo vuoto) =======================
  const T = (s, n) => FC().testo(s, n);
  function pulisciCliente(r) {
    if (!obj(r)) return null;
    const tipo = TIPI_CL.includes(r.tipo) ? r.tipo : 'azienda';
    const piva = String(r.piva ?? '').replace(/\s/g, ''), cf = String(r.cf ?? '').replace(/\s/g, '').toUpperCase();
    const prov = String(r.prov ?? '').trim().toUpperCase(), naz = String(r.naz ?? '').trim().toUpperCase();
    return {
      tipo, nome: T(r.nome, 80), piva: FC().pivaOk(piva) ? piva : '', cf: FC().cfOk(cf) ? cf : '',
      ivaEstero: T(r.ivaEstero, 30).toUpperCase().replace(/[^A-Z0-9]/g, ''), via: T(r.via, 80), cap: FC().capOk(r.cap) ? String(r.cap) : '',
      comune: T(r.comune, 60), prov: FC().provOk(prov) ? prov : '', naz: FC().nazOk(naz) ? naz : (tipo === 'estero' ? '' : 'IT')
    };
  }
  function leggiCliente(id, r) {
    if (!obj(r) || typeof id !== 'string') return null; const c = pulisciCliente(r);
    return Object.assign(c, { id, pid: typeof r.pid === 'string' ? r.pid : '', deleted: !!r.deleted, deletedAt: +r.deletedAt || 0, updatedAt: +r.updatedAt || 0 });
  }
  function leggiEmittente(e) {
    const piva = String(e.piva ?? '').replace(/\s/g, ''), iban = FC().ibanPulito(e.iban);
    return { nome: T(e.nome, 80), via: T(e.via, 80), comune: T(e.comune, 60), cf: T(e.cf, 16).toUpperCase().replace(/[^A-Z0-9]/g, ''), piva: FC().pivaOk(piva) ? piva : '', iban: FC().ibanOk(iban) ? iban : '' };
  }
  const num = (v, min, max) => { const x = +v; return Number.isFinite(x) && x >= min && x <= max ? x : null; };
  function leggiFattura(id, r) {
    if (!obj(r) || typeof id !== 'string') return null;
    const stato = STATI.includes(r.stato) ? r.stato : null, tipoDoc = TIPI.includes(r.tipoDoc) ? r.tipoDoc : null;
    if (!stato || !tipoDoc) return r.deleted ? { id, deleted: true, deletedAt: +r.deletedAt || 0, anno: +r.anno || 0, numero: +r.numero || 0, serie: r.serie === 'PF' ? 'PF' : '', tipoDoc: tipoDoc || '', stato: stato || '', guasta: true } : null;
    const data = FC().dataValida(r.data) ? r.data : '';
    const anno = data ? +data.slice(0, 4) : num(r.anno, 2000, 2100) || (stato === 'bozza' ? +today().slice(0, 4) : null);
    const numero = Number.isInteger(+r.numero) && +r.numero > 0 && +r.numero < 1e6 ? +r.numero : null;
    const all = tipoDoc === 'fattura', numTesto = all ? T(r.numTesto, 20) || (numero ? String(numero) : '') : '';
    if ((stato !== 'bozza' && (!data || (all ? !numTesto : !numero))) || (all && stato === 'bozza') || !anno) return r.deleted ? { id, deleted: true, deletedAt: +r.deletedAt || 0, anno: anno || 0, numero: numero || 0, serie: tipoDoc === 'pro-forma' ? 'PF' : '', tipoDoc, stato, guasta: true } : null;
    const righe = (Array.isArray(r.righe) ? r.righe : []).slice(0, all ? 500 : 100).filter(obj).map(x => ({
      desc: T(x.desc, 200), q: num(x.q, -1e6, 1e6) ?? 0, prezzo: num(x.prezzo, -1e7, 1e7) ?? 0, ...(typeof x.ym === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(x.ym) ? { ym: x.ym } : {}),
      ...(all && num(x.imp, -1e9, 1e9) != null ? { imp: +x.imp } : {})
    }));
    const R = obj(r.regole) ? r.regole : {};
    const regole = { rivalsa: R.rivalsa === true, bollo: R.bollo !== false, prev: ['gs', 'art', 'com', 'cassa'].includes(R.prev) ? R.prev : 'gs' };
    const pf = tipoDoc === 'pro-forma';
    // totali salvati (03 F24, specifica §2.7): non si ricalcolano; solo se rovinati si rifanno dalle righe e dalle regole salvate
    const calc = FC().totali(righe, regole, regole.prev, pf), S = obj(r.totali) ? r.totali : null;
    // P3: totali di una fattura allegata (scritti dal file o a mano: non si rifanno dalle righe). Rovinati → la voce non si legge.
    let totAll = null, trattenute = [];
    if (all) {
      const v = k => S && Number.isFinite(+S[k]) ? +S[k] : null;
      if (v('totale') == null || !(v('totale') > 0) || v('totale') > 1e9) return r.deleted ? { id, deleted: true, deletedAt: +r.deletedAt || 0, anno, numero: numero || 0, numTesto, serie: '', tipoDoc, stato, guasta: true } : null;
      trattenute = (Array.isArray(r.trattenute) ? r.trattenute : []).slice(0, 20).filter(x => obj(x) && /^RT0[1-6]$/.test(x.tipo) && Number.isFinite(+x.importo) && +x.importo > 0).map(x => ({ tipo: x.tipo, importo: FC().r2(+x.importo) }));
      const tot = FC().r2(v('totale')), rit = FC().r2(trattenute.reduce((a, x) => a + x.importo, 0)), ric = v('ricevuto');
      totAll = { compenso: FC().r2(v('compenso') || 0), rivalsa: FC().r2(v('rivalsa') || 0), imponibile: FC().r2((v('compenso') || 0) + (v('rivalsa') || 0)), bollo: FC().r2(v('bollo') || 0),
        totale: tot, ritenuta: rit, ricevuto: ric != null && ric > 0 && ric <= tot ? FC().r2(ric) : FC().r2(tot - rit) > 0 ? FC().r2(tot - rit) : tot,
        bolloDaVersare: v('bolloDaVersare') > 0 ? FC().BOLLO : 0, bolloDovuto: v('bolloDaVersare') > 0, rivalsaNome: T(S.rivalsaNome, 40) };
      totAll.daIncassare = totAll.ricevuto;
    }
    const totali = totAll || (S && ['compenso', 'rivalsa', 'imponibile', 'bollo', 'totale', 'bolloDaVersare'].every(k => Number.isFinite(+S[k]))
      ? { compenso: +S.compenso, rivalsa: +S.rivalsa, imponibile: +S.imponibile, bollo: +S.bollo, totale: +S.totale, daIncassare: +S.totale, bolloDaVersare: +S.bolloDaVersare, bolloDovuto: +S.bolloDaVersare > 0 || (pf && +S.bollo > 0) || !!S.bolloDovuto, ritenuta: 0 } : calc);
    const C = obj(r.cliente) ? r.cliente : {};
    const dataIncasso = FC().dataValida(r.dataIncasso) && r.dataIncasso <= today() ? r.dataIncasso : '';
    const allegato = (all || tipoDoc === 'copia-cortesia') && obj(r.allegato) && TIPI_ALL.includes(r.allegato.tipo) && (r.allegato.tipo !== 'pdf' || all)
      ? { tipo: r.allegato.tipo, id: typeof r.allegato.id === 'string' && /^[\w-]{1,200}$/.test(r.allegato.id) ? r.allegato.id : '', link: /^https:\/\/(drive|docs)\.google\.com\//.test(r.allegato.link || '') ? r.allegato.link : '' } : null;
    return {
      id, anno, numero, ...(all ? { numTesto, acconto: r.acconto === true, trattenute } : {}), serie: pf ? 'PF' : '', data, tipoDoc, stato: stato === 'pagata' && !dataIncasso ? 'emessa' : stato,
      pagamentoEntro: pf && FC().dataValida(r.pagamentoEntro) ? r.pagamentoEntro : '',
      cliente: Object.assign(pulisciCliente(C) || {}, { id: typeof C.id === 'string' ? C.id : '' }),
      pid: typeof r.pid === 'string' ? r.pid : '', mesi: (Array.isArray(r.mesi) ? r.mesi : []).filter(m => typeof m === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(m)).slice(0, 24),
      righe, regole, totali, dataIncasso: stato === 'pagata' ? dataIncasso : '', collegata: typeof r.collegata === 'string' ? r.collegata : '',
      createdAt: +r.createdAt || 0, updatedAt: +r.updatedAt || 0, deleted: !!r.deleted, deletedAt: +r.deletedAt || 0,
      // P2b: dati dell'emittente stampati (la fattura salvata non cambia), PDF su Drive (03 F15: solo id e collegamento di Drive)
      ...(obj(r.emittente) ? { emittente: leggiEmittente(r.emittente) } : {}),
      pdf: obj(r.pdf) && typeof r.pdf.id === 'string' && /^[\w-]{1,200}$/.test(r.pdf.id) ? { id: r.pdf.id, link: /^https:\/\/(drive|docs)\.google\.com\//.test(r.pdf.link || '') ? r.pdf.link : '' } : null,
      daCaricare: r.daCaricare === true,
      allegato, allDaCaricare: !!allegato && r.allDaCaricare === true,
      // P3 (04 t95 §4): importo arrivato con un pro-forma pagato (di partenza il totale; si corregge se il cliente ha pagato altro)
      ...(pf ? { ricevutoPF: Number.isFinite(+r.ricevuto) && +r.ricevuto > 0 && +r.ricevuto <= 1e9 ? FC().r2(+r.ricevuto) : totali.totale } : {})
    };
  }
  const tutte = () => Object.entries(FT()).map(([id, r]) => leggiFattura(id, r)).filter(Boolean);
  const vive = () => tutte().filter(f => !f.deleted && !f.guasta);
  const fattura = id => { const r = FT()[id]; const f = r ? leggiFattura(id, r) : null; return f && !f.deleted && !f.guasta ? f : null; };
  const clienti = () => Object.entries(CL()).map(([id, r]) => leggiCliente(id, r)).filter(c => c && !c.deleted && c.nome);
  const cliente = id => { const c = leggiCliente(id, CL()[id]); return c && !c.deleted && c.nome ? c : null; };
  function salvaFattura(f) { const now = Date.now(); const o = Object.assign({}, f, { updatedAt: now }); if (!o.createdAt) o.createdAt = now; delete o.guasta; FT(true)[o.id] = o; return o; }

  // ======================= stati e conti =======================
  const pf = f => f.tipoDoc === 'pro-forma';
  const numAll = f => f.numTesto ? (f.numTesto.includes('/') ? f.numTesto : `${f.numTesto}/${f.anno}`) : `${f.numero}/${f.anno}`;
  const nome = f => pf(f) ? `PF ${f.numero}/${f.anno}` : f.tipoDoc === 'fattura' ? numAll(f) : `${f.numero}/${f.anno}`;
  const titolo = f => f.stato === 'bozza' ? (pf(f) ? 'Bozza di pro-forma' : 'Bozza di fattura') : pf(f) ? `Pro-forma PF ${f.numero}/${f.anno}` : `Fattura ${nome(f)}`;
  const allegata = f => f && f.tipoDoc === 'fattura';
  // tipo nella riga e nel dettaglio (02 t95 P3-18)
  const tipoTesto = f => pf(f) ? 'pro-forma' : !allegata(f) ? 'copia di cortesia' : !f.allegato ? 'senza file' : (f.allegato.tipo === 'pdf' ? 'PDF allegato' : 'XML allegato') + (f.acconto ? ' · acconto' : ''); // 02 A5: anche nella riga dell'archivio
  // la copia di cortesia fatta da un pro-forma pagato (specifica §2.6): il pro-forma «è diventato fattura»
  const copiaDi = p => { if (!p.collegata) return null; const c = fattura(p.collegata); return c && !pf(c) && c.stato !== 'bozza' && c.collegata === p.id ? c : null; };
  // da incassare: copie emesse o scartate (decisione B), pro-forma aperti (mai una bozza)
  const aperta = f => !f.deleted && !f.guasta && (f.stato === 'emessa' || f.stato === 'scartata') && !(pf(f) && copiaDi(f));
  // i soldi di un pagamento si contano una volta sola: la copia, oppure il pro-forma pagato che non ha ancora la copia
  const contata = f => !f.deleted && !f.guasta && f.stato === 'pagata' && !!f.dataIncasso && !(pf(f) && copiaDi(f));
  const chiavi = f => f.pid ? f.mesi.map(m => `${f.pid}|${m}|o`) : [];
  function coperte() { const s = new Set(); for (const f of vive()) if (aperta(f)) for (const k of chiavi(f)) s.add(k); return s; }
  const coperto = key => attive() && coperte().has(key);
  const aperte = () => vive().filter(aperta).sort((a, b) => a.data.localeCompare(b.data));
  // soldi (04 t95 §1.7 e §4): il ricevuto (totale meno ritenute); per la fattura di un pro-forma pagato, l'importo arrivato con il
  // pro-forma, contato una volta sola. La stima (incassiAnno) conta invece il totale del documento fiscale.
  function incasso(f) {
    if (pf(f)) return f.ricevutoPF ?? f.totali.totale;
    if (f.collegata) { const P = fattura(f.collegata); if (P && pf(P) && P.stato === 'pagata' && P.collegata === f.id) return P.ricevutoPF ?? P.totali.totale; }
    return f.totali.ricevuto ?? f.totali.totale;
  }
  const totDaInc = () => attive() ? FC().r2(aperte().reduce((a, f) => a + incasso(f), 0)) : 0;
  // mesi dei progetti già in una fattura (non bozza), tranne quelle in `salvo` (la fattura stessa e il suo pro-forma o la sua copia)
  function mesiOccupati(pid, salvo) {
    const m = {}; for (const f of vive()) { if (f.stato === 'bozza' || f.pid !== pid || (salvo && salvo.has(f.id))) continue;
      if (pf(f) && copiaDi(f)) continue; for (const ym of f.mesi) if (!m[ym]) m[ym] = f; }
    return m;
  }
  // stima del forfettario (P1, S9): incassato = totale delle fatture pagate al posto dei compensi collegati
  function incassiAnno(y) {
    let inc = 0; const via = new Set();
    for (const f of vive()) { if (!contata(f)) continue; for (const k of chiavi(f)) via.add(k); if (f.dataIncasso.startsWith(String(y))) inc += f.totali.totale; }
    return { inc: FC().r2(inc), via };
  }
  // chiavi dei compensi pagati con una fattura (tutte, di ogni anno): nella stima contano con la fattura
  function chiaviContate() { const s = new Set(); for (const f of vive()) if (contata(f)) for (const k of chiavi(f)) s.add(k); return s; }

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
    if (f.stato === 'pagata') return `<span class="fatag ok">Pagata il ${gmCorta(f.dataIncasso)}</span>`;
    if (f.stato === 'scartata') return '<span class="fatag err">Scartata dallo SdI</span> <span class="fasub">rimandala entro 5 giorni</span>';
    return '<span class="fatag warn">Da incassare</span>';
  }
  function riga(f) {
    const n = f.stato === 'bozza' ? 'Bozza' : pf(f) ? nome(f) : 'N. ' + nome(f);
    const ric = allegata(f) && f.totali.ritenuta > 0 ? ` · ricevuti ${eur(f.totali.ricevuto)}` : '';
    const attesa = ((f.daCaricare && f.stato !== 'bozza') || f.allDaCaricare) && DB.meta.account;
    return `<button type="button" class="fariga" data-faapri="${esc(f.id)}"><span class="far1"><b>${esc(n)} · ${esc(f.cliente.nome || 'senza cliente')}</b><b class="amt">${eur(f.totali.totale)}</b></span>
      <span class="far2">${[gm(f.data), tipoTesto(f) + ric].filter(Boolean).join(' · ')} ${etichetta(f)}${attesa ? ' <span class="fatag mut">⏳ in attesa di invio</span>' : ''}</span></button>`;
  }
  function renderPagina() {
    const box = $('fatBody'); if (!box) return;
    if (vista === 'clienti' && g.Clienti) { $('fatBack').hidden = true; box.innerHTML = g.Clienti.htmlElenco(); return; }
    $('fatBack').hidden = false;
    const y = Y(), L = vive().filter(f => +f.anno === y);
    const copie = L.filter(f => !pf(f) && f.stato !== 'bozza');
    const pag = copie.filter(f => f.stato === 'pagata'), da = L.filter(aperta), pfa = L.filter(f => pf(f) && aperta(f)), sc = copie.filter(f => f.stato === 'scartata');
    const s = L2 => eur(FC().r2(L2.reduce((a, f) => a + incasso(f), 0))); // caselle in testa: soldi (ricevuto), 02 t95 §5.1
    const cas = (t, n, v) => `<div class="facas"><small>${t}</small><b>${n}</b>${v ? `<span>${v}</span>` : ''}</div>`;
    let h = `<div class="monthbar faanno"><h2>Fatture</h2><button class="ib" data-faanno="-1" aria-label="Anno prima">‹</button><span class="faan" aria-live="polite">${y}</span><button class="ib" data-faanno="1" aria-label="Anno dopo">›</button></div>`;
    h += `<div class="testa fatesta" style="--sez:#776a52"><div class="fat"><b>Fatture ${y}</b><div class="facasl">${cas('Pagate', pag.length, s(pag))}${cas('⏳ Da incassare', da.length, s(da))}${cas('Pro-forma aperti', pfa.length)}${sc.length ? cas('Scartate', sc.length) : ''}</div></div></div>`;
    h += t1Letto() && !t1Aperto ? `<p class="sm fat1c">Soldirini non invia niente allo SdI. <button type="button" class="ib fainfo" data-fat1="apri" aria-label="Leggi l’avviso per intero">ⓘ</button></p>`
      : `<div class="note fat1" role="note"><p>${T1}</p><button type="button" class="btn sm" data-fat1="letto">Ho capito</button></div>`;
    h += `<div class="acts faacts"><button type="button" class="btn" data-fanuova="">+ Nuova fattura</button>${g.FattAllega ? g.FattAllega.pulsante() : ''}<button type="button" class="btn ghost" data-faclienti="">Clienti</button>${g.Comm ? g.Comm.pulsante() : ''}</div>`; // v29: [Per il commercialista] (02 t97 §1)
    if (g.FattAllega) h += g.FattAllega.sottoPulsante();
    const tutteY = vive().filter(f => +f.anno === y && f.stato !== 'bozza');
    if (tutteY.length) {
      h += `<div class="fafil" role="group" aria-label="Filtro">${[['tutte', 'Tutte'], ['da', 'Da incassare'], ['pagate', 'Pagate'], ['pf', 'Pro-forma']].map(([k, t]) => `<button type="button" class="fapill${filtro === k ? ' on' : ''}" data-fafil="${k}" aria-pressed="${filtro === k}">${t}</button>`).join('')}</div>`;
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
    const sel = L.filter(f => filtro === 'tutte' ? true : filtro === 'da' ? aperta(f) : filtro === 'pagate' ? !pf(f) && f.stato === 'pagata' : pf(f) && f.stato !== 'bozza')
      .sort((a, b) => (b.data || '9999').localeCompare(a.data || '9999') || (b.numero || 0) - (a.numero || 0));
    if (!L.length) h += `<div class="card favuoto"><p>Nessuna fattura nel ${y}. Con «Nuova fattura» prepari una copia di cortesia o un pro-forma${g.FattAllega ? '; con «Allega una fattura» archivi quelle fatte con un altro programma' : ''}.</p><div class="acts"><button type="button" class="btn" data-fanuova="">+ Nuova fattura</button></div></div>`;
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
  render = function () { const r = _render.apply(this, arguments); try { rigaPulsante(); if (tab === 'fat') { if (!attive()) { tab = 'rie'; return _render.apply(this, arguments); } renderPagina(); } } catch (e) { console.warn('Soldirini:', e); } return r; };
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
    if (!t.closest('#v-fat')) return;
    const b = t.closest('button'); if (!b) return;
    if (b.dataset.faanno) { fy = Y() + +b.dataset.faanno; renderPagina(); return; }
    if (b.dataset.fafil) { filtro = b.dataset.fafil; renderPagina(); $('fatBody').querySelector(`[data-fafil="${filtro}"]`)?.focus(); return; }
    if (b.dataset.fat1 === 'letto') { try { localStorage.setItem(LS_T1, '1'); } catch (x) { } t1Aperto = false; renderPagina(); $('fatBody').querySelector('[data-fat1="apri"]')?.focus(); return; }
    if (b.dataset.fat1 === 'apri') { t1Aperto = true; renderPagina(); $('fatBody').querySelector('[data-fat1="letto"]')?.focus(); return; }
    if (b.hasAttribute('data-fanuova')) { g.FattNuova && g.FattNuova.nuova(); return; }
    if (b.hasAttribute('data-faclienti')) { vista = 'clienti'; renderPagina(); scrollTo(0, 0); return; }
    if (b.hasAttribute('data-faelenco')) { vista = 'elenco'; renderPagina(); scrollTo(0, 0); return; }
  });
  $('faVai')?.addEventListener('click', apriPagina);

  g.Fatture = {
    attive, tutte, vive, fattura, incasso, allegata, tipoTesto, clienti, cliente, leggiCliente, leggiFattura, pulisciCliente, salvaFattura, pf, nome, titolo, copiaDi, aperta, contata, chiavi,
    coperto, coperte, totDaInc, righeDaInc, mesiOccupati, incassiAnno, chiaviContate, segnaPagata, togliPagamento, cambiaStato, nelCestino, valoreCompenso,
    gm, renderPagina, apriPagina, vista: v => { if (v) vista = v; return vista; }, FT, CL
  };
})(window);
