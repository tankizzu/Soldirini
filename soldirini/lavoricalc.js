'use strict';
// ================= Soldirini 47 · F5: lavori, stime dello stipendio, pensione del mese e voci delle entrate, senza schermate =================
// Le stesse letture di stipendio.js, pensione.js ed entrate.js (D-187, D-189, D-253, 24c.21, 24c.35, 24c.40, 24c.46, 24c.50, 24c.66),
// spostate qui come funzioni pure: ricevono i dati e restituiscono risultati; niente DOM, niente D(), niente orologio.
// Le usano le pagine del sito e le userà l'app nativa (piano F5, report/01-sviluppo-piano-f5-nativa-2026-12-15.md).
// Leggere non crea raccolte nei dati (24c.18). Servono numeri.js, stipcalc.js, pencalc.js ed entratecalc.js prima.
// ctx = {d: i dati (D()), oggi: 'AAAA-MM-GG', cache: Map (facoltativa, la svuota chi chiama quando i dati cambiano),
//        vociSport: (y, escludi) => [{ord, lordo}] (tasse.js, facoltativa), soglia: k => numero (tasse.js, facoltativa)}
(function (g) {
  const C = () => g.StipCalc, P = () => g.PenCalc, EC = () => g.EntrateCalc;
  const bn = v => g.leggiNumero(v, true);
  const { pad, r2 } = g.Comuni;
  const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  const MESE = ym => MESI[+ym.slice(5) - 1];

  // ---------- lavori, turni e buste ----------
  const lavori = d => Object.values(d.lavori || {}).filter(l => !l.deleted).sort((a, b) => (a.ordine ?? 0) - (b.ordine ?? 0) || a.nome.localeCompare(b.nome));
  const lav = (d, id) => (d.lavori || {})[id];
  const lavoroDi = (d, id) => lavori(d).find(l => l.id === id); // solo i lavori non cancellati (entrate.js)
  // 24c.6 (R-D9): un turno senza data valida (file su Drive rovinato) si salta in silenzio in calendario, ore, paga e saldi
  const turniDi = (d, lid) => Object.values(d.turni || {}).filter(t => t && t.lid === lid && !t.deleted && C().dataOk(t.data));
  // 24c.42 · D-188 n. 16: una busta senza un mese AAAA-MM valido non conta da nessuna parte; resta nell'archivio, «Da controllare»
  const meseBustaOk = b => typeof b.mese === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(b.mese);
  const busteDi = (d, lid) => { const o = {}; for (const [k, b] of Object.entries(d.buste || {})) if (b && typeof b === 'object' && b.lid === lid && !b.deleted && meseBustaOk(b)) o[k] = b; return o; };
  const busteSenzaMese = (d, lid) => Object.entries(d.buste || {}).filter(([, b]) => b && typeof b === 'object' && b.lid === lid && !b.deleted && !meseBustaOk(b));

  // ---------- stima dello stipendio (24c.21, D-187) ----------
  const cacheDi = ctx => ctx.cache || (ctx.cache = new Map());
  function stimaLav(ctx, l, ym) {
    if (l && l.daCU && (l.paga || {}).importo === '') return null; // 24c.66 · M4: un lavoro aggiunto dalla CU, finché non ha la paga, non ha stime
    const cache = cacheDi(ctx), ck = 'st|' + l.id + '|' + ym; if (cache.has(ck)) return cache.get(ck);
    const d = ctx.d;
    // 24c.35: lo Sportivo dilettante conta nel contatore unico con i progetti sportivi e gli altri lavori sportivi (tasse.js vociSport)
    const sp = C().tipoRapportoDi(l) === 'sport' ? { sportAltri: y => ctx.vociSport ? ctx.vociSport(y, l.id) : [], soglieSport: typeof ctx.soglia === 'function' ? { tasse: ctx.soglia('sport15'), contrib: ctx.soglia('sport5') } : null } : {};
    const r25 = ym.startsWith('2026') ? { r2025: reddito2025(ctx) } : {}; // 24c.50 · A1: solo i mesi del 2026 lo chiedono
    let S = null; try { S = C().stimaStipendio(l, ym, Object.assign({ turni: turniDi(d, l.id), buste: busteDi(d, l.id), oggi: ctx.oggi, cache, entrate: d.entrate }, sp, r25)); } catch (e) { S = null; }
    cache.set(ck, S); return S;
  }
  // 24c.50 · A1: reddito di lavoro dipendente 2025 che l'app conosce: il punto 1 delle CU 2025 di lavoro dipendente, se ci sono;
  // altrimenti i lavori del 2025 come nel 730. null = non si sa
  function reddito2025(ctx) {
    const cache = cacheDi(ctx), k = 'r2025'; if (cache.has(k)) return cache.get(k); cache.set(k, null); let v = null;
    const cu = Object.values(ctx.d.cu || {}).filter(c => c && !c.deleted && String(c.anno) === '2025' && c.tipo === 'dipendente' && !c.sport);
    if (cu.length) v = C().r2(cu.reduce((a, c) => a + (bn(c.p1) || 0), 0));
    else { try { const L = redditiLavori730(ctx, 2025).lavori; if (L.length) v = C().r2(L.reduce((a, x) => a + x.R, 0)); } catch (e) { /* non si sa */ } }
    cache.set(k, v); return v;
  }
  // nei mesi passati e in quello di oggi, senza turni con la paga oraria o a giornata, nessuna stima: la media e il contratto servono
  // solo per i mesi che devono ancora venire (D-189)
  function stimaVisibile(ctx, l, ym) {
    const S = stimaLav(ctx, l, ym); if (!S) return null; if (ym > ctx.oggi.slice(0, 7)) return S;
    if ((S.base === 'media' || S.base === 'contratto') && (l.paga || {}).tipo !== 'mensile') return null; return S;
  }
  // 24c.35: lordi dei lavori «Sportivo dilettante» dell'anno y, per il contatore unico dei compensi sportivi (tasse.js)
  function lordiLavoriSport(ctx, y, escludi) {
    const out = [], d = ctx.d;
    for (const l of lavori(d)) {
      if (l.id === escludi || C().tipoRapportoDi(l) !== 'sport') continue;
      try { for (const v of C().lordiSport(l, +y, { turni: turniDi(d, l.id), buste: busteDi(d, l.id), oggi: ctx.oggi })) out.push({ y: String(y), ord: v.ord, lordo: v.lordo }); } catch (e) { /* lavoro saltato */ }
    }
    return out;
  }
  // 24c.40 (R-730 di 04 §1.2): redditi dei lavori dell'anno y per la stima del 730. Per ogni mese: la busta caricata (lordo − contributi)
  // oppure la stima della pagina del lavoro (imponibile del mese + mensilità). Niente TFR (P10). Gli Sportivi dilettanti contano come
  // compensi sportivi. Nessun dato salvato.
  function redditiLavori730(ctx, y) {
    y = +y; const out = [], d = ctx.d, SP = C().SP; let luglio = false, ritSport = 0;
    for (const l of lavori(d)) {
      const TR = C().tipoRapportoDi(l);
      if (TR === 'sport') { try { for (let m = 1; m <= 12; m++) { const ym = `${y}-${C().pad(m)}`; if (!SP.inContratto(l, ym)) continue; const S = stimaVisibile(ctx, l, ym); if (S && S.irpef > 0) ritSport += S.irpef; } } catch (e) { /* saltato */ } continue; }
      try {
        if (TR !== 'dom' && SP.inContratto(l, `${y + 1}-07`)) luglio = true;
        const B = busteDi(d, l.id); let R = 0, mesi = 0, aliq = null, b15 = 0;
        // 24c.50 · B1: una busta senza contributi scritti usa l'aliquota del tipo di rapporto (come la stima), non sempre il 9,19%
        const aliqTipo = () => aliq != null ? aliq : (aliq = C().aliqContributi(l, y, { turni: turniDi(d, l.id), buste: B, oggi: ctx.oggi }));
        const mese = (ym, con15) => {
          const b = B[`${l.id}|${ym}`]; const L = b ? bn(b.lordo) : null;
          if (L > 0) { const c = bn(b.contribLav); mesi++; if (con15 && bn(b.sostPct) === 15) b15 += SP.baseSost(b); return L - (c != null && c >= 0 ? c : L * aliqTipo()) - SP.baseSost(b); }
          const S = stimaVisibile(ctx, l, ym); if (!S || !(S.imponibile >= 0)) return 0; mesi++; if (con15) b15 += S.b15 || 0;
          return S.imponibile - (S.b15 || 0) + (S.mensilita || []).reduce((a, x) => a + (+x.imponibile || 0), 0);
        };
        // 24c.50 · A2 (D-260): reddito dell'anno fiscale: dicembre pagato dopo il 12 gennaio conta nell'anno dopo
        const E = d.entrate, dd = SP.dicDopo(l, y, E, ctx.oggi), dp = SP.dicDopo(l, y - 1, E, ctx.oggi); let dic = 0;
        for (let m = 1; m <= 12; m++) {
          const ym = `${y}-${C().pad(m)}`; if (!SP.inContratto(l, ym)) continue;
          if (m === 12 && dd.dopo) { const n = mesi; dic = mese(ym, false); mesi = n; continue; } R += mese(ym, true);
        }
        if (dp.dopo && SP.inContratto(l, `${y - 1}-12`)) R += mese(`${y - 1}-12`, false);
        const dicSenza = SP.inContratto(l, `${y}-12`) && dd.fonte == null; // T99-20: nessuna risposta e nessuna data
        if (mesi && R > 0) out.push({ id: l.id, tipo: TR, R: C().r2(R), dal: l.dal || null, al: l.al || null, nome: l.nome, cong: l.conguaglio === 'si', b15: C().r2(b15), dicDopo: dd.dopo && SP.inContratto(l, `${y}-12`), dic: C().r2(dic), dicSenza });
      } catch (e) { /* lavoro saltato */ }
    }
    return { lavori: out, luglio, ritSport: C().r2(ritSport) };
  }
  function datiMese(ctx, l, ym) {
    const d = ctx.d, T = turniDi(d, l.id); const M = C().calcolaMese(l, T, ym); const B = busteDi(d, l.id); const b = B[`${l.id}|${ym}`]; const S = stimaVisibile(ctx, l, ym);
    return { M, S, netto: S ? S.totale : null, busta: b, saldi: C().saldi(l, T, B, ym) };
  }
  // stipendio come lo contava la v23 (percentuale dell'ultima busta, oppure il lordo): solo per la domanda del primo avvio della v24 (E-10)
  function stipendioV23(ctx, l, ym) {
    const M = C().calcolaMese(l, turniDi(ctx.d, l.id), ym); const tr = C().trattenute(l, busteDi(ctx.d, l.id));
    return M.lordo != null && tr ? r2(M.lordo * (1 - tr.p)) : (M.lordo || 0);
  }
  // netto del mese di un lavoro: dalla busta se c'è, altrimenti la stima (netto, o lordo se manca il netto)
  function nettoMese(ctx, l, ym) {
    const { M, S, netto, busta } = datiMese(ctx, l, ym); const bN = busta ? bn(busta.netto) : null;
    if (bN != null) return S && S.tfrFine ? { v: r2(bN + S.totale), fonte: 'stima' } : { v: bN, fonte: 'busta' };
    if (netto != null) return { v: netto, fonte: 'stima' }; if (M.lordo) return { v: M.lordo, fonte: 'lordo' }; return { v: 0, fonte: null };
  }
  function totaleLavoro(ctx, periodo) {
    const L = lavori(ctx.d); let v = 0, stima = false;
    for (const l of L) {
      const mesi = periodo.length === 4 ? Array.from({ length: 12 }, (_, i) => `${periodo}-${pad(i + 1)}`) : [EC() ? EC().meseLavoroIn(l, periodo) : periodo]; // 24c.46 (entratecalc.js si carica dopo stipendio.js: prima del suo arrivo vale il mese stesso, come nella 46)
      for (const ym of mesi) { const n = nettoMese(ctx, l, ym); v += n.v; if (n.fonte && n.fonte !== 'busta') stima = true; }
    }
    return { v: r2(v), stima };
  }

  // ---------- pensione del mese (D-040, decisione 2 di 02 del 16/11/2026) ----------
  const n = v => P().n(v), z = v => n(v) || 0;
  const profilo = d => { const p = (d.pensione || {}).profilo; return p && !p.deleted && n(p.lordoMese) > 0 ? p : null; };
  const cedolini = d => Object.values(d.cedolini || {}).filter(c => c && !c.deleted && c.mese).sort((a, b) => a.mese.localeCompare(b.mese));
  const cedDi = (d, ym) => { const c = (d.cedolini || {})[ym]; return c && !c.deleted ? c : null; };
  const fondoDi = (d, y) => { const f = (d.fondi || {})[y]; return f && !f.deleted ? f : null; };
  const ymDi = (y, m) => `${y}-${pad(m)}`;
  function mesiPensione(p, y, oggi) {
    const per = P().periodo(p, y); if (!per.mesi) return []; const ora = oggi.slice(0, 7); const ult = +y < +ora.slice(0, 4) ? 12 : +y === +ora.slice(0, 4) ? +ora.slice(5) : 0;
    const out = []; for (let m = per.primoMese; m <= ult; m++) out.push(ymDi(y, m)); return out;
  }
  function nelPeriodo(p, ym) { const per = P().periodo(p, +ym.slice(0, 4)); return per.mesi > 0 && +ym.slice(5) >= per.primoMese; }
  // netto del cedolino se c'è, altrimenti la stima
  function pensioneMese(d, ym) {
    const p = profilo(d); const c = cedDi(d, ym);
    if (c && n(c.netto) != null) return { v: r2(z(c.netto)), stima: false, ced: c };
    if (!p || !nelPeriodo(p, ym)) return { v: 0, stima: false };
    const s = P().stimaMese(p, ym); return { v: s || 0, stima: true };
  }
  // 24c.40 (R-730 di 04 §1.2): pensione dell'anno y per la stima del 730. Con i cedolini di tutti i mesi dell'anno, la somma della
  // pensione lorda dei cedolini; altrimenti la stima di pencalc.js (12 mensilità + tredicesima, senza la quattordicesima esente)
  function pensione730(d, y) {
    y = +y; const p = profilo(d); if (!p) return null; const per = P().periodo(p, y); if (!per.mesi) return null;
    const mesi = []; for (let m = per.primoMese; m <= 12; m++) mesi.push(ymDi(y, m)); const CC = mesi.map(ym => cedDi(d, ym));
    const R = CC.every(c => c && n(c.pensioneLorda) != null) ? r2(CC.reduce((a, c) => a + z(c.pensioneLorda), 0)) : P().stimaAnno(p, y).pensione;
    const dopo = P().periodo(p, y + 1);
    return { R, dal: `${y}-${pad(per.primoMese)}-01`, al: `${y}-12-31`, senzaDetrazione: p.detrazione === 'lavoro' && per.mesi < 12, luglio: dopo.mesi > 0 && dopo.primoMese <= 7, add: { reg: p.addReg, com: p.addCom } };
  }

  // ---------- voci di «È entrato» (E-1, E-3, D-187, D-189, 24c.36) ----------
  // pr = {d, oggi, cache, vociSport, soglia} come ctx, più i progetti (F6 nell'app): dovuti: [{key, t, ym, pid, p, imp, pag}],
  // coperto(key) (compensi dentro una fattura da incassare), meseIncasso(pid, ym, t), prog(pid)
  const RE_YM = /^\d{4}-(0[1-9]|1[0-2])$/;
  function primoMeseLavoro(d, l) {
    const c = []; if (l.dal && RE_YM.test(String(l.dal).slice(0, 7))) c.push(String(l.dal).slice(0, 7));
    for (const t of turniDi(d, l.id)) if (t.data) c.push(t.data.slice(0, 7));
    for (const b of Object.values(d.buste || {})) if (b && b.lid === l.id && !b.deleted && RE_YM.test(b.mese || '')) c.push(b.mese);
    return c.length ? c.sort()[0] : null;
  }
  // stipendio di un lavoro per il mese di competenza: importo proposto (E-3) e da dove viene; la busta del mese vince sempre.
  // Fuori dal contratto nessuna stima (SP-K); nei mesi futuri la stima c'è anche senza turni (D-189)
  function propostaLav(ctx, l, ym) { const { M, S, busta } = datiMese(ctx, l, ym); return EC().propostaLav({ M, S, busta, inContratto: () => C().SP.inContratto(l, ym) }); }
  // 24c.36: nel mese dopo «Al» la voce è il TFR di fine contratto (stima), non uno stipendio
  const titoloLav = (pr, ym) => pr && pr.st && pr.st.tfrFine && pr.fonte === 'stima' ? 'TFR di fine contratto' : `Stipendio di ${MESE(ym)}`;
  function propostaPen(d, ym) { const x = pensioneMese(d, ym); if (!x || !(x.v > 0)) return null; return { imp: x.v, fonte: x.ced ? 'cedolino' : 'stima' }; }
  function mesiPen(d, oggi) {
    const p = profilo(d); const c = [];
    if (p && p.dal && RE_YM.test(String(p.dal).slice(0, 7))) c.push(String(p.dal).slice(0, 7));
    for (const k of Object.keys(d.cedolini || {})) if (RE_YM.test(k) && d.cedolini[k] && !d.cedolini[k].deleted) c.push(k);
    return c.length ? EC().mesiDa(c.sort()[0], oggi.slice(0, 7)) : [];
  }
  const EN = d => d.entrate || {};
  const leggi = (pr, r) => EC().leggi(r, pr.oggi), leggiPag = (pr, x) => EC().leggiPag(x, pr.oggi);
  const pagamenti = d => d.pagamenti || {};
  const dovutiDi = pr => pr.dovuti || [];
  // tutte le voci fino al mese `fino` compreso
  function voci(pr, fino) {
    const d = pr.d; fino = fino || pr.oggi.slice(0, 7); const out = []; const E = EN(d);
    for (const l of lavori(d)) {
      for (const ym of EC().mesiDa(primoMeseLavoro(d, l), fino)) {
        const p = propostaLav(pr, l, ym); if (!p) continue; const k = `lav|${l.id}|${ym}`;
        out.push({ key: k, tipo: 'lav', ym, l, titolo: titoloLav(p, ym), fonteNome: l.nome || 'Lavoro', pr: p, ent: leggi(pr, E[k]) });
      }
    }
    for (const ym of mesiPen(d, pr.oggi)) {
      if (ym > fino) continue; const p = propostaPen(d, ym); if (!p) continue; const k = `pen|${ym}`;
      out.push({ key: k, tipo: 'pen', ym, titolo: `Pensione di ${MESE(ym)}`, fonteNome: 'Pensione', pr: p, ent: leggi(pr, E[k]) });
    }
    for (const x of dovutiDi(pr)) {
      if (x.ym > fino) continue; if (!x.pag && pr.coperto && pr.coperto(x.key)) continue; // v27 · P2a: compensi dentro una fattura da incassare
      const k = 'prog|' + x.key;
      out.push({ key: k, tipo: 'prog', t: x.t, ym: x.ym, pid: x.pid, titolo: `${x.t === 'r' ? 'Rimborsi' : 'Compensi'} di ${MESE(x.ym)}`, fonteNome: x.p.nome, pr: { imp: x.imp, fonte: 'calcolo' }, previsto: pr.meseIncasso ? pr.meseIncasso(x.pid, x.ym, x.t) : null, ent: leggiPag(pr, pagamenti(d)[x.key]) });
    }
    // 75 (voce 6): affitto di una casa propria; i mesi con lo sfratto avviato non si aspettano
    const K = g.CasaCalc;
    if (K) for (const c of K.caseVive(d.case)) for (const ym of EC().mesiDa(K.daAspettare(c), fino)) {
      const canone = K.canoneDi(c, ym), k = K.chiaveAff(c.id, ym), ent = leggi(pr, E[k]); if (!canone || (K.moroso(c, ym) && !ent)) continue;
      out.push(voceAff(c, ym, k, ent));
    }
    return out;
  }
  const voceAff = (c, ym, key, ent) => ({ key, tipo: 'aff', ym, titolo: `Affitto di ${MESE(ym)}`, fonteNome: g.CasaCalc.nomeDi(c), pr: { imp: g.CasaCalc.canoneDi(c, ym) || null, fonte: 'canone' }, ent });
  // una voce per chiave (anche di mesi futuri)
  function voce(pr, key) {
    const d = pr.d;
    if (/^aff\|/.test(key)) { const K = g.CasaCalc, q = K && K.leggiChiave(key), c = q && K.caseVive(d.case).find(x => x.id === q.id); return c ? voceAff(c, q.ym, key, leggi(pr, EN(d)[key])) : null; } // 75
    const m = /^(lav)\|([^|]+)\|(\d{4}-\d{2})$/.exec(key) || /^(pen)\|(\d{4}-\d{2})$/.exec(key) || /^prog\|([^|]+)\|(\d{4}-\d{2})\|([or])$/.exec(key); if (!m) return null;
    if (m[1] === 'lav') {
      const l = lavoroDi(d, m[2]); if (!l) return null; const ym = m[3]; const p = propostaLav(pr, l, ym) || { imp: null, fonte: null };
      return { key, tipo: 'lav', ym, l, titolo: titoloLav(p, ym), fonteNome: l.nome || 'Lavoro', pr: p, ent: leggi(pr, EN(d)[key]) };
    }
    if (m[1] === 'pen') { const ym = m[2]; const p = propostaPen(d, ym) || { imp: null, fonte: null }; return { key, tipo: 'pen', ym, titolo: `Pensione di ${MESE(ym)}`, fonteNome: 'Pensione', pr: p, ent: leggi(pr, EN(d)[key]) }; }
    const pk = key.slice(5); const x = dovutiDi(pr).find(v => v.key === pk); const [pid, ym, t] = pk.split('|'); const p = pr.prog ? pr.prog(pid) : null; if (!p) return null;
    return { key, tipo: 'prog', t, ym, pid, titolo: `${t === 'r' ? 'Rimborsi' : 'Compensi'} di ${MESE(ym)}`, fonteNome: p.nome, pr: { imp: x ? x.imp : null, fonte: 'calcolo' }, previsto: pr.meseIncasso ? pr.meseIncasso(pid, ym, t) : null, ent: leggiPag(pr, pagamenti(d)[pk]) };
  }
  // indice delle entrate per mese (EntrateCalc.indice) con le proposte di stipendio e pensione; leggere non crea raccolte (v24c17:546)
  function indice(pr) {
    const d = pr.d, B = d.buste;
    const I = EC().indice({ E: EN(d), oggi: pr.oggi, lavoroDi: id => lavoroDi(d, id), haBusta: (lid, ym) => !!(B && B[`${lid}|${ym}`]), propostaLav: (l, ym) => propostaLav(pr, l, ym), propostaPen: ym => propostaPen(d, ym), voce: k => voce(pr, k), dovuti: dovutiDi(pr) });
    // 75: l'affitto entrato, nel mese della data; il mese lo ha solo se c'è
    if (g.CasaCalc) for (const [ym, v] of Object.entries(g.CasaCalc.incassi({ CA: d.case, E: EN(d), oggi: pr.oggi }))) (I[ym] || (I[ym] = { lav: 0, pen: 0, prog: 0 })).aff = v;
    return I;
  }

  g.LavoriCalc = {
    MESI, lavori, lav, lavoroDi, turniDi, meseBustaOk, busteDi, busteSenzaMese,
    stimaLav, reddito2025, stimaVisibile, lordiLavoriSport, redditiLavori730, datiMese, stipendioV23, nettoMese, totaleLavoro,
    profilo, cedolini, cedDi, fondoDi, mesiPensione, nelPeriodo, pensioneMese, pensione730,
    primoMeseLavoro, propostaLav, titoloLav, propostaPen, mesiPen, voci, voce, indice,
  };
})(typeof window !== 'undefined' ? window : globalThis);
