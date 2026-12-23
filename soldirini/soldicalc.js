'use strict';
// ================= Soldirini 46 · F4: soldi rimanenti, uscite fisse e risparmi del mese, senza schermate =================
// Le stesse regole di soldi.js (D-009, D-066, D-067, D-151, D-157, D-169, D-188 n. 14 e 16, 24c.61), spostate qui come funzioni
// pure: ricevono i dati e restituiscono risultati; niente DOM, niente D(), niente orologio (il giorno di oggi arriva come argomento).
// Le usa soldi.js nel sito e le userà l'app nativa (piano F4, report/01-sviluppo-piano-f4-nativa-2026-12-15.md).
// Servono numeri.js, stimecalc.js ed entratecalc.js prima.
// x = {FX: D().fissi, R: D().risparmi, stime: {stimeSpese, speseMesi, bancaPeriodi}, spese: spese valide (SpeseCalc.speseDel),
//      CA: D().case (voce 6), meseSpesa: mese in cui conta una spesa (funzione), oggi: 'AAAA-MM-GG', contiDa: impost().contiDa}
// I = indice delle entrate per mese (EntrateCalc.indice)
(function (g) {
  const { pad, r2, meseDopo, addMese } = g.Comuni;
  const U = v => g.importoUscita(v);

  // ---------- uscite fisse ----------
  const FCAT = [['netflix', '🎬', 'Netflix'], ['disney', '✨', 'Disney+'], ['mutuo', '🏠', 'Mutuo'], ['rata', '💳', 'Rata'], ['abbonamento', '📱', 'Abbonamento'], ['utenze', '💡', 'Utenze'], ['mantenimento', '🤝', 'Mantenimento'], ['altro', '•', 'Altro']]; // 74: mantenimento (voce 9), con le domande di mant.js
  // 24c.20 (D-180): Netflix e Disney+ non sono più tra le scelte pronte; restano in FCAT perché le uscite già salvate si vedano col loro nome
  const FCAT_PRONTE = FCAT.filter(c => !['netflix', 'disney', 'altro'].includes(c[0])), FCAT_ALTRO = FCAT[FCAT.length - 1];
  const fissi = FX => Object.values(FX || {}).filter(f => !f.deleted).sort((a, b) => (+a.giorno || 0) - (+b.giorno || 0) || a.nome.localeCompare(b.nome));
  // 24.1: "dal" e "al" arrivano anche da Drive: valgono solo se sono AAAA-MM validi (altrimenti come se mancassero)
  const ymOk = v => typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
  // 24c.42 · D-188 n. 16: rate valide solo se intere da 1 a 600; con le rate e senza un mese di inizio valido l'uscita non conta
  const rateOk = f => { const n = +f.rate; return Number.isInteger(n) && n >= 1 && n <= 600; };
  const senzaInizio = f => rateOk(f) && !ymOk(f.dal);
  const fineFisso = f => ymOk(f.al) ? f.al : (rateOk(f) && ymOk(f.dal) ? addMese(f.dal, +f.rate - 1) : '');
  const attivoNel = (f, ym) => !senzaInizio(f) && (!ymOk(f.dal) || ym >= f.dal) && (!fineFisso(f) || ym <= fineFisso(f));
  const giornoNel = (f, ym) => { const n = new Date(+ym.slice(0, 4), +ym.slice(5), 0).getDate(); return `${ym}-${pad(Math.min(n, Math.max(1, +f.giorno || 1)))}`; };
  const fissiDel = (FX, ym) => fissi(FX).filter(f => attivoNel(f, ym)).map(f => ({ f, data: giornoNel(f, ym) }));
  // v24 (D-066): le uscite fisse del mese contano tutte dal primo giorno del mese (fTot); fAdd = già addebitate fino a oggi
  const fissiMese = (FX, ym, oggi) => { const F = fissiDel(FX, ym); return { F, fTot: r2(F.reduce((a, x) => a + U(x.f.importo), 0)), fAdd: r2(F.filter(x => x.data <= oggi).reduce((a, x) => a + U(x.f.importo), 0)) }; };

  // ---------- risparmi (24c.14, D-169; 24c.58: vale sempre) ----------
  // «Metti da parte» = uscita, «Prelevo dai risparmi» = entrata, nel mese della data. Data non valida o importo non numero: ignorati
  const mvOk = (k, m) => k.startsWith('mv:') && !!m && typeof m === 'object' && !m.deleted && typeof m.data === 'string' && g.EntrateCalc.dataValida(m.data);
  function risMese(R, ym) {
    let messo = 0, preso = 0;
    for (const [k, m] of Object.entries(R || {})) {
      if (!mvOk(k, m) || !m.data.startsWith(ym + '-')) continue;
      const v = g.leggiNumero(m.importo); if (v == null || !isFinite(v) || !v) continue; if (v > 0) messo += v; else preso -= v;
    }
    return { messo: r2(messo), preso: r2(preso) };
  }
  const mesiRisparmi = R => Object.entries(R || {}).filter(([k, m]) => mvOk(k, m) && g.leggiNumero(m.importo)).map(([, m]) => m.data.slice(0, 7));

  // ---------- conti del mese: entrate − uscite (D-009, D-067: ogni mese da solo) ----------
  function speseMese(x, ym) { return r2(x.spese.filter(s => x.meseSpesa(s) === ym).reduce((a, s) => a + U(s.importo), 0)); } // 24c.42: importo rovinato = 0
  const dateImu = () => (g.ScadCalc ? g.ScadCalc.imu : undefined); // le date dell'IMU sono quelle delle scadenze
  function contiMese(x, ym, I) {
    const E = (I || {})[ym] || { lav: 0, pen: 0, prog: 0 };
    const { fAdd, fTot } = fissiMese(x.FX, ym, x.oggi), sp = speseMese(x, ym);
    const prog = r2(E.prog), lav = { v: r2(E.lav), stima: false, ant: E.lavAnt || [], prima: E.lavPrima || [] }, pen = { v: r2(E.pen), stima: false };
    const ext = r2(E.ext || 0); // 24c.13 (D-074): entrate extra del mese; mai nei conti fiscali
    const aff = r2(E.aff || 0), imu = g.CasaCalc && x.CA ? g.CasaCalc.imuMese(x.CA, ym, dateImu()).tot : 0; // 75 (voce 6): affitto entrato e IMU
    const R = risMese(x.R, ym);
    // 24c.43 (SS-2/SS-3): spese giornaliere contate = il più alto tra stima e segnate (stimecalc.js)
    const S = g.StimeCalc.contiSpese(x.stime || {}, ym, sp);
    const entrate = r2(prog + lav.v + pen.v + ext + aff + R.preso), usciti = r2(fTot + S.spContate + imu + R.messo);
    return { prog, lav, pen, ext, aff, imu, fAdd, fTot, fArrivo: r2(fTot - fAdd), sp, spStima: S.spStima, spContate: S.spContate, spDaStima: S.spDaStima, completo: S.completo, risMesso: R.messo, risPreso: R.preso, ris: r2(R.messo - R.preso), entrate, usciti, rimanenti: r2(entrate - usciti) };
  }
  // vista Anno (E-13 a): anno in corso fino al mese in corso; anni passati tutti i 12 mesi; anni futuri nessun mese.
  // fResto = uscite fisse dei mesi dopo quello in corso, non contate
  function contiAnno(x, y, I) {
    const T = { prog: 0, lav: 0, pen: 0, ext: 0, aff: 0, imu: 0, risMesso: 0, risPreso: 0, ris: 0, fAdd: 0, fTot: 0, sp: 0, spContate: 0, spDaStima: false, entrate: 0, usciti: 0, rimanenti: 0, fResto: 0, stima: false, penStima: false };
    const ora = x.oggi.slice(0, 7), oy = +ora.slice(0, 4); const ult = +y < oy ? 12 : +y === oy ? +ora.slice(5) : 0; T.mesi = ult;
    for (let m = 1; m <= ult; m++) {
      const c = contiMese(x, `${y}-${pad(m)}`, I); for (const k of ['prog', 'ext', 'aff', 'imu', 'risMesso', 'risPreso', 'ris', 'fAdd', 'fTot', 'sp', 'spContate', 'entrate', 'usciti', 'rimanenti']) T[k] += c[k]; T.lav += c.lav.v; T.pen += c.pen.v;
      if (c.spDaStima) T.spDaStima = true;
    }
    if (+y === oy) for (let m = ult + 1; m <= 12; m++) T.fResto += fissiMese(x.FX, `${y}-${pad(m)}`, x.oggi).fTot;
    for (const k in T) if (typeof T[k] === 'number') T[k] = r2(T[k]);
    return T;
  }

  // ---------- soldi rimasti nei mesi prima, a catena (24c.11, D-151; 24c.12, D-157; 24c.14, P6 di 03) ----------
  function primoMeseConDati(x, I) {
    let p = null; const min = m => { if (ymOk(m) && (!p || m < p)) p = m; };
    for (const s of x.spese) min(x.meseSpesa(s));
    for (const m of Object.keys(I || {})) min(m);
    for (const f of fissi(x.FX)) min(f.dal);
    for (const m of mesiRisparmi(x.R)) min(m);
    if (g.CasaCalc && x.CA) min(g.CasaCalc.primoMeseImu(x.CA, dateImu()));
    return p;
  }
  const contiDa = x => ymOk(x.contiDa) ? x.contiDa : null;
  function inizioConti(x, I) { const p = primoMeseConDati(x, I), d = contiDa(x); return d && (!p || d > p) ? d : p; }
  // il giro parte al massimo 1.200 mesi prima del mese guardato e arriva sempre fino al mese prima
  const meseIndietro = (m, k) => { const t = (+m.slice(0, 4)) * 12 + (+m.slice(5)) - 1 - k; return `${Math.floor(t / 12)}-${pad(t % 12 + 1)}`; };
  const inizioGiro = (x, ym, I) => { const p = inizioConti(x, I); if (!p || p >= ym) return null; const lim = meseIndietro(ym, 1200); return p < lim ? lim : p; };
  // 24c.43 (SS-12): ogni mese porta i suoi «Soldi rimanenti», con la stima se non è completo
  function rimastiPrima(x, ym, I) {
    const p = inizioGiro(x, ym, I); if (!p) return null; let t = 0, m = p;
    while (m < ym) { t += g.StimeCalc.perCatena(contiMese(x, m, I)); m = meseDopo(m); }
    return r2(t);
  }
  function mesiConStima(x, ym, I) {
    const p = inizioGiro(x, ym, I); if (!p || !g.StimeCalc.STIMA_IN_CATENA) return []; const out = []; let m = p;
    while (m < ym) { if (contiMese(x, m, I).spDaStima) out.push(m); m = meseDopo(m); }
    return out;
  }

  // ---------- «Termina» un'uscita fissa (24.1: D-072, D-073, D-076, P-1) ----------
  // giorno = ultimo giorno scelto (AAAA-MM-GG). Se l'addebito del mese di quel giorno cade entro quel giorno, quel mese conta ancora
  // (al = quel mese); altrimenti al = mese prima. Fine prima dell'inizio: errore (si usa Elimina). Non allunga mai una fine che c'è già.
  // Risultato: {err:'giorno'} | {err:'prima', dal} | {err:'fine', fine} | {al, m, add, entro, da, passati: null | [primo, ultimo]}
  const giornoOk = v => { if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false; const [y, m, gg] = v.split('-').map(Number); const x = new Date(y, m - 1, gg); return x.getFullYear() === y && x.getMonth() === m - 1 && x.getDate() === gg; };
  function terminaCon(f, giorno, oggi) {
    if (!giornoOk(giorno)) return { err: 'giorno' };
    const m = giorno.slice(0, 7), add = giornoNel(f, m), entro = add <= giorno, al = entro ? m : addMese(m, -1), fine = fineFisso(f), da = addMese(al, 1);
    if (ymOk(f.dal) && al < f.dal) return { err: 'prima', dal: f.dal };
    if (fine && al >= fine) return { err: 'fine', fine };
    // mesi già passati (prima del mese in corso) che perdono l'uscita
    const ult = addMese(oggi.slice(0, 7), -1), fin = fine && fine < ult ? fine : ult;
    return { al, m, add, entro, da, passati: da <= fin ? [da, fin] : null };
  }

  g.SoldiCalc = { FCAT, FCAT_PRONTE, FCAT_ALTRO, fissi, ymOk, rateOk, senzaInizio, fineFisso, attivoNel, giornoNel, fissiDel, fissiMese, risMese, mesiRisparmi, speseMese, contiMese, contiAnno, primoMeseConDati, contiDa, inizioConti, meseIndietro, inizioGiro, rimastiPrima, mesiConStima, giornoOk, terminaCon };
})(typeof window !== 'undefined' ? window : globalThis);
