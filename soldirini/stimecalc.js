'use strict';
// ================= Soldirini 43 · F1: regole delle spese stimate, senza schermate =================
// Le stesse regole di stime.js (04: SS-1…SS-14), spostate qui come funzioni pure: ricevono i dati e restituiscono risultati;
// niente DOM, niente D(), niente salvataggi, niente orologio (il mese di oggi arriva come argomento). Le usa stime.js nel sito e
// le userà l'app nativa (piano F1, report/01-sviluppo-piano-app-nativa-2026-12-14.md §2.1). Serve numeri.js prima (leggiNumero, Comuni).
// dati = {stimeSpese, speseMesi, bancaPeriodi} come in D() (vedi l'intestazione di stime.js).
(function (g) {
  const RE_YM = /^\d{4}-(0[1-9]|1[0-2])$/, RE_D = /^\d{4}-\d{2}-\d{2}$/;
  // ⚠ Decisione Q (D-241, «sì»): nella catena «Rimasti dai mesi prima» un mese passato NON completo conta con la stima (SS-12).
  const STIMA_IN_CATENA = true;
  const { pad, r2, meseDopo, mesePrima } = g.Comuni; // numeri.js (44, nota di 04)
  const vivo = x => !!x && typeof x === 'object' && !Array.isArray(x) && !x.deleted;
  const giorno = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 864e5; // numero del giorno
  const daGiorno = n => new Date(n * 864e5).toISOString().slice(0, 10);
  const ultimo = ym => `${ym}-${pad(new Date(+ym.slice(0, 4), +ym.slice(5), 0).getDate())}`;
  const dataOk = d => typeof d === 'string' && RE_D.test(d) && daGiorno(giorno(d)) === d;

  // ---------- SS-9: valore della stima ----------
  // numero ≥ 0 con al massimo 2 decimali e non oltre 1.000.000 €; null = non valido. Accetta «400», «400,50», «1.200,00» («1.200» da solo è ambiguo, numeri.js).
  function valore(v) {
    const n = typeof v === 'number' ? v : g.leggiNumero(v); if (n == null || !isFinite(n) || n < 0 || n > 1e6) return null;
    return Math.abs(n * 100 - Math.round(n * 100)) < 1e-6 ? n : null;
  }
  // SS-7: la stima di un mese è quella salvata con il mese di inizio più recente non dopo quel mese
  function stimaDel(S, ym) {
    S = S || {}; let k = null; for (const m of Object.keys(S)) if (RE_YM.test(m) && m <= ym && vivo(S[m]) && (!k || m > k)) k = m;
    if (!k) return 0; const v = valore(S[k].importo); return v > 0 ? v : 0;
  }
  const haStime = S => Object.values(S || {}).some(vivo);

  // ---------- SS-13: mese completo dalle liste della banca ----------
  function periodi(PER) { return Object.values(PER || {}).filter(p => vivo(p) && dataOk(p.dal) && dataOk(p.al) && p.dal <= p.al); }
  function stipendi(P) { const s = new Set(); for (const p of P) if (Array.isArray(p.stip)) for (const d of p.stip) if (dataOk(d)) s.add(d); return [...s].sort(); }
  // inizio(M): giorno dello stipendio di M trovato in una lista (il primo, se ce n'è più d'uno), altrimenti il giorno 1;
  // fine(M): giorno prima dello stipendio di M+1 trovato in una lista, altrimenti l'ultimo giorno di M. P = periodi(…)
  function confini(ym, P) {
    const S = stipendi(P), dopo = meseDopo(ym);
    const a = S.find(d => d.startsWith(ym + '-')), b = S.find(d => d.startsWith(dopo + '-'));
    return { dal: a || ym + '-01', al: b ? daGiorno(giorno(b) - 1) : ultimo(ym) };
  }
  // parti coperte (unione dei periodi delle liste) dentro [dal, al]
  function coperte(dal, al, P) {
    const A = giorno(dal), B = giorno(al); const I = P.map(p => [Math.max(giorno(p.dal), A), Math.min(giorno(p.al), B)]).filter(x => x[0] <= x[1]).sort((x, y) => x[0] - y[0]);
    const U = []; for (const x of I) { const u = U[U.length - 1]; if (u && x[0] <= u[1] + 1) u[1] = Math.max(u[1], x[1]); else U.push([x[0], x[1]]); } return U;
  }
  function copertura(PER, ym) {
    const P = periodi(PER); if (!P.length) return { completo: false, fino: null }; const c = confini(ym, P), U = coperte(c.dal, c.al, P);
    const completo = U.length === 1 && U[0][0] === giorno(c.dal) && U[0][1] === giorno(c.al);
    // E6: una lista che parte dall'inizio del mese e si ferma prima della fine → «L’estratto conto arriva fino al …»
    const fino = !completo && U.length && U[0][0] === giorno(c.dal) ? daGiorno(U[0][1]) : null;
    return { completo, fino };
  }
  // stato del mese scelto dall'utente: 'tutte', 'stima' o ''
  function statoMese(SM, ym) { const x = (SM || {})[ym]; return vivo(x) && (x.stato === 'tutte' || x.stato === 'stima') ? x.stato : ''; }
  // SS-3: mese completo: 'tutte' (pulsante) o 'banca' (liste che coprono tutto il mese), '' altrimenti
  function completo(dati, ym) {
    const s = statoMese(dati.speseMesi, ym); if (s === 'tutte') return 'tutte'; if (s === 'stima') return '';
    return copertura(dati.bancaPeriodi, ym).completo ? 'banca' : '';
  }

  // ---------- SS-2, SS-3, SS-6, SS-11: spese giornaliere contate nel mese ----------
  // sp = spese segnate (o importate) del mese. Senza stima nel mese: come prima.
  function contiSpese(dati, ym, sp) {
    const st = stimaDel(dati.stimeSpese, ym); if (!st) return { spStima: 0, spContate: sp, spDaStima: false, completo: '' };
    const c = completo(dati, ym), daStima = !c && st >= sp; return { spStima: st, spContate: daStima ? st : sp, spDaStima: daStima, completo: c };
  }

  // ---------- SS-8, SS-14: media dei mesi passati ----------
  // solo i mesi completi tra gli ultimi 3 prima del mese in corso (ora), almeno 2; spese(ym) = spese giornaliere segnate; all'euro
  function media(dati, ora, spese) {
    const M = []; let m = ora; for (let i = 0; i < 3; i++) { m = mesePrima(m); if (completo(dati, m)) M.push({ m, v: spese(m) }); }
    if (M.length < 2) return null; M.reverse(); return { v: Math.round(M.reduce((a, x) => a + x.v, 0) / M.length), mesi: M.map(x => x.m) };
  }

  // ---------- SS-12: catena «Rimasti dai mesi prima» ----------
  // quanto porta nella catena un mese passato (c = contiMese). Con STIMA_IN_CATENA il numero che il mese mostra.
  const perCatena = c => STIMA_IN_CATENA || !c.spDaStima ? c.rimanenti : r2(c.rimanenti + c.spContate - c.sp);

  // ---------- liste della banca: il periodo nuovo da salvare (segnaLista di stime.js) ----------
  // v = periodo già salvato con lo stesso id (o niente); restituisce {id, valore senza updatedAt} oppure null se le date non vanno
  function periodoLista(dal, al, stip, v) {
    if (!dataOk(dal) || !dataOk(al) || dal > al) return null; const id = `p${dal}_${al}`;
    const s = new Set([...(vivo(v) && Array.isArray(v.stip) ? v.stip : []), ...(stip || [])].filter(dataOk));
    return { id, valore: { dal, al, stip: [...s].sort() } };
  }

  g.StimeCalc = { STIMA_IN_CATENA, RE_YM, valore, stimaDel, haStime, periodi, confini, copertura, statoMese, completo, contiSpese, media, perCatena, periodoLista, dataOk, mesePrima, meseDopo };
})(typeof window !== 'undefined' ? window : globalThis);
