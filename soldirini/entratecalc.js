'use strict';
// ================= Soldirini 43 · F1: regole di «conta quando entra», senza schermate =================
// Le stesse regole di entrate.js (D-009, D-051, D-052, D-071, D-152, D-253, 24c.61), spostate qui come funzioni pure: ricevono i
// dati e restituiscono risultati; niente DOM, niente D(), niente orologio (il giorno di oggi arriva come argomento). Quello che
// serve sapere dal resto dell'app (lavori, buste, pensione, compensi) arriva come funzioni nell'argomento. Le usa entrate.js nel
// sito e le userà l'app nativa (piano F1, report/01-sviluppo-piano-app-nativa-2026-12-14.md §2.1). Serve numeri.js prima.
(function (g) {
  const { r2, addMese, mesePrima } = g.Comuni; // numeri.js (44, nota di 04)
  const RE_YM = /^\d{4}-(0[1-9]|1[0-2])$/;
  const mesiTra = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5) - +a.slice(5));
  function mesiDa(da, a) { const out = []; if (!da || da > a) return out; for (let ym = da; ym <= a; ym = addMese(ym, 1)) out.push(ym); return out; }

  // ---------- lettura dei dati (03, requisito 1: i dati del file su Drive non sono fidati) ----------
  function dataValida(d) {
    if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false; const [y, m, gg] = d.split('-').map(Number); const x = new Date(y, m - 1, gg);
    return x.getFullYear() === y && x.getMonth() === m - 1 && x.getDate() === gg;
  }
  const importoValido = v => typeof v === 'number' && isFinite(v);
  // 24c.11 (D-152): mese in cui conta nei soldi: il «meseConto» dell'importazione della banca, se è il mese prima della data o lo stesso
  // (24c.12); altrimenti quello della data (come window.meseContoDi di attivita.js)
  const meseContoDi = (data, mc) => { const m = data.slice(0, 7); return typeof mc === 'string' && RE_YM.test(mc) && mc === mesePrima(m) ? mc : m; };
  // voce entrata: {data, importo|null, mese} se valida; altrimenti null (= in attesa). oggi = 'AAAA-MM-GG'
  // 24c.6 (R-D3, D-052): una data dopo oggi vale «non ancora entrata» fino a quel giorno
  function leggi(r, oggi) { if (!r || typeof r !== 'object' || r.entrato !== true || !dataValida(r.data) || r.data > oggi) return null; return { data: r.data, importo: importoValido(r.importo) ? r.importo : null, mese: meseContoDi(r.data, r.meseConto) }; }
  function leggiPag(p, oggi) { if (!p || typeof p !== 'object' || p.pagato !== true || !dataValida(p.data) || p.data > oggi) return null; return { data: p.data, importo: importoValido(p.importo) ? p.importo : null, mese: meseContoDi(p.data, p.meseConto) }; }

  // ---------- stipendio proposto per un mese di lavoro (E-3; 24c.21, 24c.35b, 24c.36) ----------
  // x = {M (mese del lavoro: lordo, T:{lav,pagate}), S (stima di StipCalc o null), busta (o null), inContratto (funzione: il mese è nel contratto?)}
  function propostaLav(x) {
    const { M, S, busta } = x, T = M.T || {}, num = v => g.leggiNumero(v);
    const c = !!busta || (T.lav || 0) > 0 || (T.pagate || 0) > 0 || (M.lordo || 0) > 0 || !!S; if (!c) return null;
    // 24c.36 (02 TFR §2, T13): la busta del mese dopo «Al» senza il TFR di fine contratto: la stima del TFR resta e si somma
    if (busta && busta.netto !== '' && num(busta.netto) != null) return S && S.tfrFine ? { imp: r2(num(busta.netto) + S.totale), fonte: 'busta', st: S } : { imp: num(busta.netto), fonte: 'busta' };
    if (S) return { imp: S.totale, fonte: 'stima', st: S };
    // 24c.35b: busta del mese salvata senza un netto leggibile e senza stima: il netto resta da scrivere
    if (busta) return { imp: null, fonte: 'busta', lordo: M.lordo || null };
    if (!x.inContratto()) return null;
    return { imp: null, fonte: M.lordo ? 'lordo' : null, lordo: M.lordo || null };
  }

  // ---------- mese in cui si mostra lo stipendio (24c.46, D-253) ----------
  const pagaDopo = l => !l || l.pagaMese !== 'stesso';
  const meseLavoroIn = (l, ym) => pagaDopo(l) ? addMese(ym, -1) : ym; // mese di lavoro (della busta) dello stipendio che entra in ym
  const tfrVoce = v => !!(v.pr && v.pr.st && v.pr.st.tfrFine && v.pr.fonte === 'stima');
  const mesePaga = v => v.tipo === 'lav' && pagaDopo(v.l) && !tfrVoce(v) ? addMese(v.ym, 1) : v.ym;
  // 24c.45: con la busta del mese che ha il netto conta la busta, sempre
  const dallaBusta = pr => !!pr && pr.fonte === 'busta' && pr.imp != null;
  const importoDi = v => v.ent ? (v.tipo === 'lav' && dallaBusta(v.pr) ? v.pr.imp : v.ent.importo != null ? v.ent.importo : (v.pr.imp || 0)) : 0;

  // ---------- 24c.61: mese che conta = il più tardi tra mese di paga e mese della data (solo lavoro dipendente) ----------
  // k = chiave della voce, e = leggi(…), l = il lavoro (o null), voce = funzione che dà la voce della chiave (solo se serve)
  function meseConta(k, e, l, voce) {
    const m = /^lav\|([^|]+)\|(\d{4}-\d{2})$/.exec(k); if (!m || !e) return e && e.mese;
    if (!l || e.mese > m[2]) return e.mese; const mp = !pagaDopo(l) ? m[2] : (v => v ? mesePaga(v) : m[2])(voce(k)); return mp > e.mese ? mp : e.mese;
  }
  // ---------- soldi entrati per mese (E-2) ----------
  // x = {E (entrate), oggi, lavoroDi(id), haBusta(lid, ym), propostaLav(l, ym), propostaPen(ym), voce(key), dovuti (elenco con d.pag, d.imp)}
  function indice(x) {
    const I = {}; const add = (ym, k, v) => { const y = I[ym] || (I[ym] = { lav: 0, pen: 0, prog: 0 }); y[k] = r2(y[k] + v); };
    for (const [k, r] of Object.entries(x.E)) {
      const e = leggi(r, x.oggi); if (!e) continue;
      let m = /^lav\|([^|]+)\|(\d{4}-\d{2})$/.exec(k);
      if (m) {
        const l = x.lavoroDi(m[1]); if (!l) continue;
        const pr = e.importo == null || x.haBusta(m[1], m[2]) ? x.propostaLav(l, m[2]) : null; const imp = dallaBusta(pr) ? pr.imp : e.importo != null ? e.importo : (pr || {}).imp || 0; const mc = meseConta(k, e, l, x.voce); add(mc, 'lav', imp);
        if (mc !== e.mese) { const da = I[e.mese] || (I[e.mese] = { lav: 0, pen: 0, prog: 0 }), a = I[mc]; (da.lavAnt || (da.lavAnt = [])).push({ data: e.data, imp, a: mc }); (a.lavPrima || (a.lavPrima = [])).push({ data: e.data, imp }); } // 24c.61: per le note del Riepilogo
        continue;
      }
      m = /^pen\|(\d{4}-\d{2})$/.exec(k); if (m) { const imp = e.importo != null ? e.importo : (x.propostaPen(m[1]) || {}).imp || 0; add(e.mese, 'pen', imp); }
    }
    for (const d of x.dovuti) { const e = leggiPag(d.pag, x.oggi); if (!e) continue; add(e.mese, 'prog', e.importo != null ? e.importo : d.imp); }
    return I;
  }

  g.EntrateCalc = { RE_YM, addMese, mesiTra, mesiDa, dataValida, meseContoDi, leggi, leggiPag, propostaLav, pagaDopo, meseLavoroIn, tfrVoce, mesePaga, dallaBusta, importoDi, meseConta, indice };
})(typeof window !== 'undefined' ? window : globalThis);
