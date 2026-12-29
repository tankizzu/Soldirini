'use strict';
// ================= Soldirini 43 · F1: calcoli delle tasse (Tasse e 730), senza schermate =================
// Le stesse regole di tasse.js, spostate qui come funzioni pure: ricevono i dati già raccolti e restituiscono numeri; niente DOM,
// niente D(), niente orologio (il giorno di oggi arriva come argomento). Le usa tasse.js nel sito e le userà l'app nativa
// (piano F1, report/01-sviluppo-piano-app-nativa-2026-12-14.md §2.1). Per la stima del 730 usa StipCalc (stipcalc.js, già puro),
// se c'è; serve numeri.js prima.
(function (g) {
  const { r2 } = g.Comuni; // numeri.js (44, nota di 04)
  // numero scritto a mano (campo «Altri redditi»): come itNumParse di tasse.js
  const itNumParse = s => { s = String(s ?? '').trim().replace(/[€\s]/g, ''); if (!s) return 0; if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); return +s || 0; };

  // ---------- IRPEF a scaglioni ----------
  const SCAGLIONI = y => (+y >= 2026 ? [[28000, 23], [50000, 33], [Infinity, 43]] : [[28000, 23], [50000, 35], [Infinity, 43]]);
  function irpef(x, y) { let t = 0, prev = 0; for (const [lim, al] of SCAGLIONI(y)) { if (x > prev) t += (Math.min(x, lim) - prev) * al / 100; prev = lim; } return t; }

  // ---------- CU (24c.66 · M4, 04 R-CU-1…11) ----------
  const cuN = v => v === '' || v == null ? 0 : (+v || 0);
  // CU di lavoro dipendente collegate a un lavoro (lid): le quattro voci di quel datore (R-CU-1). Le CU senza lavoro restano fuori (R-CU-6)
  function cuDip730(L) {
    const out = {}; for (const c of L) if (c.tipo === 'dipendente' && !c.sport && c.lid)
      out[c.lid] = { R: r2(cuN(c.p1) + cuN(c.p2)), irpef: cuN(c.p21), cuneo: cuN(c.p725), ti: cuN(c.p391) }; return out;
  }
  // CU da lavoro autonomo fuori dal 730: punto 10 (R-CU-9b), causale A (R-CU-11), compensi sportivi. pids = progetti vivi della CU,
  // catDi(pid) = categoria del progetto
  const cuAutFuori = (c, pids, catDi) => cuN(c.p10) > 0 ? 'p10' : String(c.causale || '').trim().toUpperCase() === 'A' ? 'A' : pids.some(id => catDi(id) === 'sportivo') ? 'sport' : '';
  // CU da autonomo collegate a progetti: reddito = punto 8 (o 4 − 7), ritenute = punto 9 (R-CU-8); R-CU-10b: solo quelle salvate dalla 24c.66 (v66)
  function cuAut730(L, pidsDi, catDi) {
    return L.filter(c => c.tipo === 'autonomo' && c.v66 && pidsDi(c).length && !cuAutFuori(c, pidsDi(c), catDi))
      .map(c => ({ c, pids: pidsDi(c), R: r2(c.p8 !== '' && c.p8 != null ? cuN(c.p8) : Math.max(0, cuN(c.p4) - cuN(c.p7))), rit: cuN(c.p9) }));
  }

  // ---------- 730 con più redditi: i redditi dell'anno messi insieme (raccolta730 di tasse.js) ----------
  // x = {y, L (redditiLavori730), Pn (pensione730 o null), CD (cuDip730), extra (lavori con CU ma senza mesi: [{id,tipo,lv}]),
  //      per ([{pid,cat,lordo,rit,nome}] dei progetti dell'anno), CA (cuAut730), sportL, soglia (sport15), addMano (campo «addizionale»),
  //      dedInps (52: quota INPS delle occasionali a carico del prestatore)}
  function raccolta730(x) {
    let L = x.L; const Pn = x.Pn, CD = x.CD, cuNomi = [];
    L = Object.assign({}, L, { lavori: L.lavori.map(l => CD[l.id] ? Object.assign({}, l, { cu: CD[l.id], dicDopo: false, dicSenza: false }) : l) });
    for (const e of x.extra) {
      if (L.lavori.some(l => l.id === e.id)) continue; const lv = e.lv, TR = e.tipo;
      if (!lv || TR === 'sport' || TR === 'dom') continue;
      L.lavori.push({ id: e.id, tipo: TR, R: 0, dal: lv.dal || null, al: lv.al || null, nome: lv.nome, cong: lv.conguaglio === 'si', b15: 0, dicDopo: false, dic: 0, dicSenza: false, cu: CD[e.id] });
    }
    for (const l of L.lavori) if (l.cu) cuNomi.push(l.nome);
    const by = { occasionale: 0, sportivo: 0, altro: 0 };
    const CA = x.CA, coperti = new Set(CA.flatMap(c => c.pids)); // R-CU-10: la CU sostituisce i numeri dell'app di quei progetti
    for (const t of x.per) { if (coperti.has(t.pid)) continue; if (by[t.cat] != null) by[t.cat] = r2(by[t.cat] + (+t.lordo || 0)); }
    for (const c of CA) for (const nome of c.nomi) if (!cuNomi.includes(nome)) cuNomi.push(nome);
    const sportL = x.sportL;
    const prSenza = r2(by.occasionale + by.altro + Math.max(0, by.sportivo + sportL - x.soglia));
    const prR = r2(prSenza + CA.reduce((a, c) => a + c.R, 0));
    // v26: senza i progetti «Partita IVA» · 24c.66 (R-CU-10): senza i progetti coperti da una CU, più le ritenute delle CU
    const prRit = r2(x.per.filter(t => t.cat !== 'piva' && t.cat !== 'vendita' && !coperti.has(t.pid)).reduce((a, t) => a + (+t.rit || 0), 0) + CA.reduce((a, c) => a + c.rit, 0) + (+L.ritSport || 0));
    const n = L.lavori.length + (Pn ? 1 : 0) + (prR > 0 ? 1 : 0);
    const cuTutti = cuNomi.length > 0 && L.lavori.every(l => l.cu) && !Pn && !(prSenza > 0) && !x.affitto;
    const add = Pn && (String(Pn.add.reg ?? '').trim() || String(Pn.add.com ?? '').trim()) ? { reg: Pn.add.reg, com: Pn.add.com, unica: false } : { reg: x.addMano, com: null, unica: true };
    // 50 · voci del 730 scritte dall'utente (piano 01-sviluppo-piano-730-voci): x.v730 = per730(tasse[anno], spese sanitarie segnate)
    const V = x.v730 || null, naspi = V && V.naspi ? V.naspi : null, pag = V && V.mant ? +V.mant.pag || 0 : 0, ric = V && V.mant ? +V.mant.ric || 0 : 0;
    // 52 (04, rigo E21): quota INPS delle prestazioni occasionali a carico del prestatore (ProgCalc.occMap(...).tua), onere deducibile
    const ded = r2(Math.min(prR, Math.max(0, +x.dedInps || 0)));
    const dati = { y: +x.y, lavori: L.lavori, pensione: Pn, progetti: { R: prR, rit: prRit, ded }, add, luglio: L.luglio ? 'lavoro' : Pn && Pn.luglio ? 'pensione' : null,
      familiari: V ? { lista: V.familiari, busta: V.famBusta } : null, sanitarie: V ? { base: V.sanTot } : null, naspi, altre: V ? V.altre || null : null,
      oneri: V && (V.fondo > 0 || V.colf && V.colf.ded > 0 || pag > 0) ? Object.assign({}, V.fondo > 0 ? { fondo: V.fondo } : {}, V.colf && V.colf.ded > 0 ? { colf: V.colf.ded } : {}, pag > 0 ? { mant: pag } : {}) : null, //  70, 72, 74: oneri deducibili scritti dall'utente (fondo pensione, contributi di colf e badanti, assegno al coniuge)
      affitto: x.affitto && (x.affitto.ced > 0 || x.affitto.fab > 0) ? { ced: x.affitto.ced, fab: x.affitto.fab, imposta: x.affitto.imposta, pagati: +x.affitto.pagati || 0 } : null, // 75 (voce 6): affitto incassato (CasaCalc.redditi) e acconti cedolare già pagati
      assegno: ric > 0 ? { ric } : null, // 74: assegno ricevuto dal coniuge, un reddito senza ritenute
      casa: V ? V.casa || null : null, // 73: rate dei bonus casa
      badante: V && V.colf && V.colf.stip > 0 ? { spesa: V.colf.stip, altri: Math.max(0, +x.rifExtra || 0) } : null }; // 72: detrazione 19%; rifExtra = reddito forfettario, conta solo per il limite di 40.000 € (04 §5)
    return { dati, n: n + (naspi ? 1 : 0) + (ric > 0 ? 1 : 0) + (dati.affitto ? 1 : 0), sportL: r2(sportL), ritSport: +L.ritSport || 0, cu: { nomi: cuNomi, tutti: cuTutti } };
  }

  // 53: ci sono voci che solo il 730 fa valere (familiari, spese sanitarie, altre spese, fondo pensione, NASpI)?
  const SENZA_VOCI = { familiari: null, sanitarie: null, altre: null, naspi: null, oneri: null, badante: null, casa: null, assegno: null };
  const TC_voci = d => !!((d.familiari && (d.familiari.lista || []).length) || (d.sanitarie && +d.sanitarie.base > 0) || (d.altre && (d.altre.lista || []).length) || (d.oneri && (+d.oneri.fondo > 0 || +d.oneri.colf > 0 || +d.oneri.mant > 0)) || (d.assegno && +d.assegno.ric > 0) || (d.badante && +d.badante.spesa > 0) || (d.casa && (d.casa.lista || []).length) || d.naspi);
  // ---------- «Quanto mettere da parte» (stimaTasse di tasse.js) ----------
  // x = {y, oggi ('AAAA-MM-GG'), per ([{cat,lordo,rit}] dei progetti dell'anno), X (raccolta730 o null), dip (CU di lavoro dipendente non
  //      sportive), altriMano (campo «Altri redditi»), add (addizionale %, testo), soglia (sport15), dedInps (52, senza X)}
  // 75: il reddito scritto a mano (o preso da una CU) come lavoro di tutto l'anno: serve a stimare quanto cambia con l'affitto
  const datiAltri = (y, R, add) => ({ y: +y, lavori: [{ id: 'altri', tipo: 'dip', R, dal: null, al: null }], pensione: null, progetti: { R: 0, rit: 0 }, add });
  function stimaTasse(x) {
    const y = x.y, X = x.X; const by = { occasionale: 0, sportivo: 0, altro: 0 };
    for (const t of x.per) by[t.cat] = r2(by[t.cat] + t.lordo);
    // 24c.56 (04 §5 n. 2): i lavori «Sportivo dilettante» sono compensi sportivi, con le loro ritenute, come nel 730
    if (X && X.sportL) by.sportivo = r2(by.sportivo + X.sportL);
    const dip = x.dip; // 24c.42 · D-188 n. 15 (domanda 51 A): la CU dei compensi sportivi non si somma due volte
    const altri = dip.length ? dip.reduce((a, c) => a + (+c.p1 || 0), 0) : itNumParse(x.altriMano);
    const sportEcc = Math.max(0, by.sportivo - x.soglia);
    const imp = r2(by.occasionale + by.altro + sportEcc);
    const mesiRest = String(+x.oggi.slice(0, 4)) === String(y) ? 12 - (+x.oggi.slice(5, 7) - 1) : 12;
    // 52 (E21): la quota INPS delle occasionali si toglie dal reddito per IRPEF e addizionali, non per la detrazione art. 13 c. 5 (E6)
    const ded = r2(Math.min(imp, Math.max(0, X ? +X.dati.progetti.ded || 0 : +x.dedInps || 0)));
    const addP = r2((imp - ded) * (+String(x.add).replace(',', '.') || 0) / 100), rit = r2(x.per.filter(t => t.cat !== 'piva' && t.cat !== 'vendita').reduce((a, t) => a + (+t.rit || 0), 0) + (X ? X.ritSport : 0)); // v26: la ritenuta dei progetti «Partita IVA» non si scala dall'IRPEF (04 t91 §1.2); 81: nemmeno quella della vendita a domicilio (a titolo d'imposta)
    // 24c.56 (A1, 04 R-DP-1/2): con lavori o pensione nell'app, la stessa stima del 730 fatta con e senza i compensi; la differenza
    // (IRPEF netta − cuneo − integrativo che spettano) è l'IRPEF in più. Campo a mano e CU non si usano (sono già i redditi dell'app)
    const SC = g.StipCalc;
    // 53 · saldo unico (P2, 04 consegne/04-risposta-saldo-unico-53.md): «Da mettere da parte» = risultato della stima del 730, con
    // familiari, spese sanitarie e NASpI scritti. Le righe di prima restano (A); poi «conguaglio di lavoro e pensione» (B0 − A) e
    // «voci del 730» (B − B0, l'effetto vero: R1). Le addizionali sono quelle del 730 (R3). Il 730 si usa anche senza lavoro né
    // pensione quando ci sono voci del 730 (R2), ma non con un reddito scritto a mano o da CU che il 730 dell'app non conosce.
    const voci = X && X.dati ? TC_voci(X.dati) : false;
    // 75: la cedolare secca ha i suoi acconti per l'anno dopo, con le stesse soglie dell'IRPEF (04)
    const accCed = S => { const a = S.affitto && S.affitto.acconto; return { accCedLuglio: a ? a.primo : 0, accCedNovembre: a ? a.secondo : 0 }; };
    const unico = (A, base) => {
      if (!X || !SC || !SC.stima730 || !(X.dati.lavori.length || X.dati.pensione || voci || X.dati.affitto)) return Object.assign(base, { saldo: A, saldoApp: A, conguaglio: 0, voci730: 0, affitto: 0, unico: false, accontoLuglio: 0, accontoNovembre: 0, accCedLuglio: 0, accCedNovembre: 0 });
      // il risultato prima della regola dei 12 € per imposta (la scheda del 730 la spiega): niente righe di pochi euro che si annullano
      const crudo = S => r2(S.calcolato.irpef + S.calcolato.reg + S.calcolato.com + S.calcolato.ced);
      // 75: B0 = senza voci e senza affitto, B1 = con le voci, B = con tutto; l'affitto (cedolare, IRPEF e detrazioni che si riducono) ha la sua riga
      const aff = !!X.dati.affitto, dV = Object.assign({}, X.dati, { affitto: null });
      const R0 = SC.stima730(Object.assign({}, dV, SENZA_VOCI)), R1 = voci ? SC.stima730(dV) : R0, R = aff ? SC.stima730(X.dati) : R1, B0 = crudo(R0), B1 = crudo(R1), B = crudo(R);
      // 53 (04, ok di Ste 17/12): quando la base IRPEF lo richiede si pagano anche gli acconti IRPEF dell'anno dopo (40% a luglio e 60% a novembre,
      // o tutto a novembre sotto 257,52 €): riga a parte, non sommata al saldo
      const acc = R.acconto || null; /* 04: l'acconto dipende dalla base IRPEF, non dal saldo: c'è anche quando il saldo è a credito */
      return Object.assign(base, { saldo: B, saldoApp: A, conguaglio: r2(B0 - A), voci730: r2(B1 - B0), affitto: r2(B - B1), unico: true,
        accontoLuglio: acc ? acc.primo : 0, accontoNovembre: acc ? acc.secondo : 0, ...accCed(R) });
    };
    if (X && (X.dati.lavori.length || X.dati.pensione) && SC && SC.stima730) {
      const netto = S => S.netta - S.cuneo.spetta - S.ti.spetta;
      const XA = Object.assign({}, X.dati, SENZA_VOCI, { affitto: null }); // il conto di prima (A) resta senza le voci del 730
      const senza = SC.stima730(Object.assign({}, XA, { progetti: { R: 0, rit: 0, ded: 0 } }));
      const con = X.dati.progetti.R > 0 ? SC.stima730(XA) : senza;
      const irp = imp > 0 ? r2(netto(con) - netto(senza)) : 0, add = imp > 0 ? addP : 0;
      return unico(r2(irp + add - rit), { by, altri: senza.R, daApp: true, daCU: false, sportEcc, imp, ded, irpL: irp, detr: 0, irp, add, rit, mesiRest });
    }
    // 24c.42 · D-188 n. 15 (domanda 7 A): senza lavoro dipendente si toglie la detrazione di base dei redditi senza detrazione
    // di lavoro (art. 13 c. 5 TUIR, la stessa della stima del 730); con IRPEF netta zero niente addizionali (come la pensione, D-042)
    const irpL = r2(irpef(altri + imp - ded, y) - irpef(altri, y)); const detr = !altri && imp > 0 && SC && SC.detrOcc730 ? r2(Math.min(irpL, SC.detrOcc730(imp))) : 0;
    const irp = r2(irpL - detr); const add = detr && !irp ? 0 : addP;
    const base = { by, altri, daApp: false, daCU: !!dip.length, sportEcc, imp, ded, irpL, detr, irp, add, rit, mesiRest };
    if (altri > 0) {
      // 75: reddito scritto a mano o preso da una CU: l'affitto si conta sopra quel reddito, trattato come lavoro di tutto l'anno (stima)
      const AF = X && X.dati.affitto && SC && SC.stima730 ? X.dati.affitto : null; let aff = 0, ac = { accCedLuglio: 0, accCedNovembre: 0 }, acI = [0, 0];
      if (AF) {
        const conto = a => SC.stima730(Object.assign(datiAltri(y, altri, X.dati.add), { affitto: a }));
        const S0 = conto(null), S1 = conto(AF), v = S => S.calcolato.irpef + S.calcolato.reg + S.calcolato.com + S.calcolato.ced; aff = r2(v(S1) - v(S0)); ac = accCed(S1); if (S1.acconto) acI = [S1.acconto.primo, S1.acconto.secondo];
      }
      return Object.assign(base, { saldo: r2(irp + add - rit + aff), saldoApp: r2(irp + add - rit), conguaglio: 0, voci730: 0, affitto: aff, unico: false, accontoLuglio: acI[0], accontoNovembre: acI[1], ...ac });
    }
    return unico(r2(irp + add - rit), base);
  }

  // ---------- 50 · voci del 730 (spese sanitarie, familiari a carico, NASpI) salvate in impost().tasse[anno] ----------
  // T = tasse[anno] ({sanMano, familiari, famBusta, naspi}); segnate = SpeseCalc.sanitarieAnno(...). Solo numeri e scelte, mai nomi (03 FA-1).
  const numV = v => { if (v == null || String(v).trim() === '') return null; const n = typeof v === 'number' ? v : itNumParse(v); return n != null && isFinite(n) && n >= 0 && n <= 1e7 ? r2(n) : null; };
  const RE_DATA = /^\d{4}-\d{2}-\d{2}$/, RE_YM = /^\d{4}-(0[1-9]|1[0-2])$/;
  function famPulito(f) {
    if (!f || typeof f !== 'object' || !['coniuge', 'figlio', 'genitore'].includes(f.tipo)) return null;
    const mesi = Math.max(1, Math.min(12, Math.round(+f.mesi || 12)));
    const o = { id: String(f.id || ''), tipo: f.tipo, mesi };
    if (f.tipo === 'figlio') { o.nato = RE_YM.test(String(f.nato || '')) ? f.nato : ''; o.quota = f.quota === 50 ? 50 : 100; o.disabile = f.disabile === true; }
    return o;
  }
  // 69 · altre spese da detrarre: tasse[anno].altre = [{id, tipo, imp, quando?, meta?, ente?, contratto?, mesi?}], niente nomi
  const ALTRE_TIPI = ['mutuo', 'affitto', 'nido', 'scuola', 'uni', 'fuorisede', 'mezzi', 'sport', 'assic', 'vet', 'funebri', 'dona'];
  const uno = (v, L) => L.includes(v) ? v : '';
  function altraPulita(e) {
    if (!e || typeof e !== 'object' || !ALTRE_TIPI.includes(e.tipo)) return null;
    const imp = numV(e.imp) || 0, o = { id: /^[A-Za-z0-9_-]{1,40}$/.test(e.id) ? e.id : '', tipo: e.tipo, imp: imp > 0 && imp < 1e7 ? imp : 0 };
    if (e.tipo === 'mutuo') { o.quando = uno(e.quando, ['21', '24', '25']); o.meta = e.meta === true; if (!o.quando) return null; }
    if (e.tipo === 'assic') o.quando = uno(e.quando, ['24', '25']) || '24';
    if (e.tipo === 'dona') { o.ente = uno(e.ente, ['ets', 'odv', 'asd']); if (!o.ente) return null; }
    if (e.tipo === 'affitto') { o.contratto = uno(e.contratto, ['libero', 'conc', 'giovani', 'trasf']); o.mesi = Math.max(1, Math.min(12, Math.round(+e.mesi || 12))); o.meta = e.meta === true; if (!o.contratto) return null; if (o.contratto !== 'giovani') o.imp = 0; }
    return o.imp > 0 || (e.tipo === 'affitto' && o.contratto !== 'giovani') ? o : null;
  }
  // figli per il limite sopra 75.000 €: il numero scritto; se manca, quelli già aggiunti fra i familiari
  function altre730(T, familiari) {
    const lista = (Array.isArray(T.altre) ? T.altre : []).map(altraPulita).filter(Boolean);
    return lista.length ? Object.assign({ lista }, figliLimite(T, familiari)) : null;
  }
  function figliLimite(T, familiari) {
    const F = familiari.filter(f => f.tipo === 'figlio'), n = T.figliCarico == null || T.figliCarico === '' ? NaN : Math.round(+T.figliCarico);
    return { figli: n >= 0 && n <= 20 ? n : F.length, disabile: typeof T.figliDis === 'boolean' ? T.figliDis : F.some(f => f.disabile) };
  }
  // 69 · pagina «Per il 730»: quanto cambiano le tasse con le voci scritte. X = raccolta730(...). I familiari già in busta non si sommano
  // (li conta il datore) e la NASpI è un reddito, non una spesa. meno = effetto vero sul risultato; extra = la parte che viene da
  // trattamento integrativo e addizionali, che le righe non mostrano
  function menoTasse730(X) {
    const SC = g.StipCalc, d = X.dati, crudo = S => r2(S.calcolato.irpef + S.calcolato.reg + S.calcolato.com);
    const S = SC.stima730(d), inBusta = S.familiari.busta, base = SC.stima730(Object.assign({}, d, { sanitarie: null, altre: null, oneri: null, badante: null, casa: null }, inBusta ? {} : { familiari: null }));
    const altre = S.altre ? r2(S.altre.tot + S.altre.affitto) : 0, fam = inBusta ? 0 : S.familiari.tot;
    const D = S.detrazioni, di = D.c1 + D.c3 + D.ult + D.c5 + D.c5b, spazio = Math.max(0, S.lorda - di);
    // 70: il fondo pensione abbassa il reddito: vale l'imposta lorda in meno; sotto le detrazioni di base non c'è più niente da togliere
    // 72: con anche i contributi della colf la differenza si divide fra le due righe (prima il fondo)
    // 74: poi l'assegno pagato al coniuge
    const conC = S.oneri.mant > 0 ? SC.stima730(Object.assign({}, d, { oneri: { fondo: S.oneri.fondo, colf: S.oneri.colf } })) : S;
    const conF = S.oneri.colf > 0 ? SC.stima730(Object.assign({}, d, { oneri: { fondo: S.oneri.fondo } })) : conC;
    const fondo = r2(base.lorda - conF.lorda), colf = r2(conF.lorda - conC.lorda), mant = r2(conC.lorda - S.lorda), bad = S.badante.detr, casa = S.casa.usata, persoF = Math.max(0, di - S.lorda) - Math.max(0, di - base.lorda);
    const perso = r2(S.perso + Math.max(0, fam - spazio) + persoF);
    const meno = r2(crudo(base) - crudo(S));
    // 73: dei bonus casa si conta solo la parte usata; quella persa la dice la sua sezione
    return { S, meno, perso, san: S.sanitarie.detr, altre, fam, inBusta, fondo, colf, mant, bad, casa, extra: r2(meno - (S.sanitarie.detr + altre + fam + fondo + colf + mant + bad + casa - perso)) };
  }
  // 72 · colf e badanti (voce 8): tasse[anno].colf = {on:true, contr?, quota?, bad?:true, stip?}. Solo due sì e tre importi (03 CB-1, CB-5);
  // le chiavi spente o vuote non ci sono (CB-6). contr = contributi INPS pagati nell'anno, quota = parte di chi lavora, stip = stipendio della badante
  function colfPulita(c) {
    if (!c || typeof c !== 'object' || Array.isArray(c) || c.on !== true) return null; const o = { on: true };
    for (const k of ['contr', 'quota']) { const v = numV(c[k]); if (v != null) o[k] = v; }
    if (c.bad === true) { o.bad = true; const v = numV(c.stip); if (v != null) o.stip = v; }
    return o;
  }
  // quota vuota = un quarto dei contributi (04 §4); la quota di chi lavora non si toglie mai, anche se la paga la famiglia (04 §3)
  function colf730(c) {
    const o = colfPulita(c); if (!o) return null; const M = (g.StipCalc && g.StipCalc.COLF730) || { max: 1549.37, quota: 0.25 };
    const contr = o.contr || 0, stimata = o.quota == null, quota = Math.min(contr, stimata ? r2(contr * M.quota) : o.quota), tua = r2(contr - quota);
    return { contr, quota, stimata, troppa: !stimata && o.quota > contr, tua, ded: Math.min(M.max, tua), tetto: tua > M.max, bad: o.bad === true, stip: o.stip || 0 };
  }
  // 73 · bonus casa a rate (voce 3): impost().bonusCasa = [{id, tipo, rata, da, fino, spesa?, perc?}], uguale per tutti gli anni da «da» a «fino».
  // Solo il tipo, la rata e gli anni (03 BC-1). spesa = anno della spesa, per «altro» e per le voci accorciate; perc = percentuale, solo per le spese dal 2025
  const CASA_TIPI = ['ristr', 'energia', 'mobili', 'altro'], CASA_MAX = 50;
  const annoOk = (v, a, b) => (typeof v === 'number' || /^\d{4}$/.test(v)) && Number.isInteger(+v) && +v >= a && +v <= b;
  function casaPulita(b) {
    if (!b || typeof b !== 'object' || !CASA_TIPI.includes(b.tipo)) return null; const rata = numV(b.rata);
    if (!(rata > 0) || !annoOk(b.da, 2000, 2100) || !annoOk(b.fino, 2000, 2100) || +b.fino < +b.da || +b.fino - +b.da > 9) return null;
    const o = { id: /^[A-Za-z0-9_-]{1,40}$/.test(b.id) ? b.id : '', tipo: b.tipo, rata, da: +b.da, fino: +b.fino };
    if (annoOk(b.spesa, 1990, o.fino)) o.spesa = +b.spesa;
    if (b.tipo !== 'mobili' && casaPercentuali(o).includes(b.perc)) o.perc = b.perc;
    return o;
  }
  // percentuali fra cui scegliere, dall'anno della spesa: 2025-2026 50% (casa dove abiti) o 36%, dal 2027 per legge 36% o 30% (il 50% resta fra le scelte se venisse prorogato); «altro» anche 75% (barriere) e 65%
  function casaPercentuali(b) {
    const a = +b.spesa || (b.tipo === 'altro' ? 0 : +b.fino - 9); if (b.tipo === 'mobili' || a < 2025) return [];
    return (b.tipo === 'altro' ? [75, 65] : []).concat(a >= 2027 ? [50, 36, 30] : [50, 36]);
  }
  function casa730(L, y, T, familiari) {
    const lista = (Array.isArray(L) ? L : []).slice(0, CASA_MAX).map(casaPulita).filter(b => b && b.da <= +y && b.fino >= +y);
    return lista.length ? Object.assign({ lista }, figliLimite(T, familiari)) : null;
  }
  // fondo = PenCalc.fondo730(fondi[anno]) o null: qui serve solo la parte che si toglie dal reddito
  // mant = MantCalc.anno(...) o null (74): il totale dell'anno pagato e ricevuto, solo la parte del coniuge
  function per730(T, segnate, fondo, casa, y, mant) {
    T = T || {}; const sanMano = numV(T.sanMano) || 0, seg = segnate || { n: 0, tot: 0 };
    const familiari = (Array.isArray(T.familiari) ? T.familiari : []).map(famPulito).filter(Boolean);
    const N = T.naspi && typeof T.naspi === 'object' && T.naspi.on !== false ? T.naspi : null, R = N ? numV(N.R) : null;
    const naspi = N && R > 0 ? { dal: RE_DATA.test(N.dal || '') ? N.dal : null, al: RE_DATA.test(N.al || '') ? N.al : null, R, irpef: numV(N.irpef), cuneo: numV(N.cuneo), detr: N.detr === true, rinuncia: N.rinuncia === true } : null;
    return { sanSegnate: seg.tot, sanN: seg.n, sanMano, sanTot: r2(seg.tot + sanMano), familiari, famBusta: ['si', 'no', 'nonso'].includes(T.famBusta) ? T.famBusta : null, naspi, altre: altre730(T, familiari), colf: colf730(T.colf), casa: casa730(casa, y, T, familiari), fondo: fondo && +fondo.ded > 0 ? r2(+fondo.ded) : 0,
      mant: mant && (mant.pag > 0 || mant.ric > 0) ? { pag: mant.pag, ric: mant.ric } : null };
  }
  // c'è qualcosa che solo il 730 fa valere? (la scheda compare anche con un reddito solo, piano §«Quando compare»)
  // S = stima730; spese sanitarie oltre la franchigia, familiari non già in busta, NASpI insieme a un altro reddito
  function daFarValere730(S, V) {
    if (!S || !V) return false;
    if (S.sanitarie && S.sanitarie.detr > 0) return true;
    if (S.altre && S.altre.tot + S.altre.affitto > 0) return true;
    if (S.oneri && (S.oneri.fondo > 0 || S.oneri.colf > 0 || S.oneri.mant > 0)) return true; //  70, 72, 74
    if (S.badante && S.badante.detr > 0) return true; // 72
    if (S.casa && S.casa.usata > 0) return true; // 73
    if (S.familiari && S.familiari.tot > 0 && !S.familiari.busta) return true;
    return !!((V.naspi || S.assegno) && S.separati >= 2);
  }
  // 67 (prova di Ste del 22/12, punto 1; regole di 04 §1; scelta D1 di Ste): UN solo totale «da mettere da parte» = saldo della
  // dichiarazione (un rimborso lo riduce, ma il totale non va mai sotto zero) + imposta e contributi del forfettario meno gli acconti
  // di quest'anno già pagati + acconti per l'anno dopo (IRPEF del 730, imposta sostitutiva, contributi della P.IVA).
  // La quota INPS delle prestazioni occasionali NON entra: la trattiene il committente (si mostra «già trattenuta»).
  // S = stimaTasse, P = PivaCalc.stima dell'anno (o null)
  // 78 (O4): O = stima dell'ordinario (Piva.ordDi): entra l'ancora da pagare dell'anno più l'IVA ancora da versare; gli acconti
  // dell'anno dopo no (prototipo di 02 approvato da Ste il 23/12, punto 4)
  function totaleDaParte(S, P, O) {
    const saldo = r2(+S.saldo || 0), accIrpef = r2((+S.accontoLuglio || 0) + (+S.accontoNovembre || 0)), accCed = r2((+S.accCedLuglio || 0) + (+S.accCedNovembre || 0)); // 75: anche gli acconti della cedolare
    let piva = 0, accPiva = 0, versati = 0, dovuto = 0;
    if (P) {
      dovuto = r2((+P.imposta || 0) + (P.contributi ? +P.contributi.totale || 0 : 0));
      versati = r2((P.scadenze || []).filter(s => s.pagato && ['imp', 'inps', 'fis'].includes(s.tipo)).reduce((a, s) => a + (+s.importo || 0), 0));
      piva = r2(Math.max(0, dovuto - versati)); accPiva = r2(+P.totDopo || 0);
    }
    let ordIva = 0, ordAltro = 0;
    if (!P && O) { ordIva = r2(Math.max(0, +O.iva.ancora || 0)); ordAltro = r2(Math.max(0, +O.ancora || 0)); piva = r2(ordIva + ordAltro); }
    const anno = r2(saldo + piva), acconti = r2(accIrpef + accCed + accPiva), tot = r2(Math.max(0, anno + acconti));
    // 04 §1: un rimborso si toglie dal totale, ma il totale non va sotto zero; quello che resta è il rimborso probabile, al netto degli acconti
    return { tot, anno, acconti, saldo, piva, dovuto, versati, accIrpef, accCed, accPiva, ord: !!(!P && O), ordIva, ordAltro, rimborso: !tot && anno + acconti < 0 ? r2(-(anno + acconti)) : 0 };
  }
  // 78.4 (scelta A di 02 del 24/12): «Cioè circa il N% di ogni compenso netto» solo quando le tasse vengono tutte dai compensi:
  // niente con lo stipendio o la pensione (il conguaglio del 730 gonfiava la percentuale, es. 159%), niente con l'ordinario e mai
  // sopra il 100%. Restituisce la percentuale o null. inps = quota INPS degli occasionali oltre i 5.000 € già trattenuta (04, 24/12):
  // resta fuori dal totale (scelta D1 di Ste), quindi esce anche dai compensi netti.
  function percCompensi(S, X, dip, inps) {
    const stip = !!(X && X.dati && ((X.dati.lavori || []).length || X.dati.pensione)) || (dip || []).length > 0;
    const D = S.daParte || {}, netto = r2((S.A && S.A.tot ? S.A.tot.netto : 0) - (+inps || 0));
    if (netto <= 0) return null;
    if (!(D.tot > 0) || !netto || D.ord || stip) return null;
    const p = Math.round(D.tot / netto * 100); return p > 100 ? null : p;
  }
  // 79 (04 del 26/12): con la partita IVA ordinaria (ISA) anche gli acconti della cedolare sono 50 e 50 (ris. 93/E/2019, ⚠ come B1);
  // il 40 e 60 resta per chi non ha la partita IVA. a = {primo, secondo} come S.affitto.acconto; con un acconto solo non cambia nulla
  // 80 · M2 (03): «di cui comunale %», un numero finito da 0 a 3,33 (testo o numero); altrimenti null
  const addComPulita = v => { const x = typeof v === 'number' ? v : typeof v === 'string' && /^\s*\d{1,2}([.,]\d{1,3})?\s*$/.test(v) ? +v.trim().replace(',', '.') : NaN; return Number.isFinite(x) && x >= 0 && x <= 3.33 ? Math.round(x * 1000) / 1000 : null; };
  const cedIsa = a => { if (!a || !(a.primo > 0)) return a || null; const t = r2((+a.primo || 0) + (+a.secondo || 0)), p = r2(t / 2); return Object.assign({}, a, { primo: p, secondo: r2(t - p) }); };
  g.TasseCalc = { addComPulita, cedIsa, percCompensi, totaleDaParte, per730, altraPulita, colfPulita, colf730, casaPulita, casaPercentuali, CASA_MAX, ALTRE_TIPI, menoTasse730, daFarValere730, famPulito, SCAGLIONI, irpef, itNumParse, cuN, cuDip730, cuAutFuori, cuAut730, raccolta730, datiAltri, stimaTasse };
})(typeof window !== 'undefined' ? window : globalThis);

const ARGINE_LUPINO = 0x5d1;
