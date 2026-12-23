'use strict';
// ================= Soldirini 74 · Assegno di mantenimento: regole senza schermate (voce 9, ok di Ste del 23/12/2026) =================
// Piano consegne/assegno-mantenimento-piano-2026-12-22.md; regole di 04 in consegne/04-conferme-voce9-mantenimento.md; dati di 03 (MA-1…MA-8).
// mant = {chi:'coniuge'|'figli'|'tutti', parte?, uff?}: per chi è, la parte del coniuge (solo con «tutti») e se c'è un documento ufficiale.
// Mai nomi, codici fiscali, date o tribunali. Sta in:
//   fissi{id} con cat 'mantenimento'            = pagato ogni mese
//   entrateFisse{id} con tipo 'mantenimento'    = ricevuto ogni mese (più voci possibili); regole dei mesi in assegnocalc.js
//   entrateExtra{id} con tipo 'mantenimento'    = mese arrivato (id mantenimento-<id>-AAAA-MM) oppure un assegno arrivato una volta sola
//   impost().tasse[anno].mant = {pag?, ric?}    = totale dell'anno scritto a mano, che vince
// Tasse: la parte del coniuge o ex si toglie dal reddito di chi paga (art. 10 c. 1 lett. c TUIR) ed è un reddito di chi riceve (art. 50
// lett. i), solo se l'ha stabilita un giudice o un accordo ufficiale. Quella dei figli non conta per nessuno dei due. Senza una parte
// scritta nel documento vale la metà (DPR 42/1988 art. 3), qualunque sia il numero dei figli.
// Funzioni pure: niente pagina, niente dati dell'app, niente orologio. Servono numeri.js, soldicalc.js e assegnocalc.js.
(function (g) {
  const TIPO = 'mantenimento', CHI = ['coniuge', 'figli', 'tutti'], MAX = 1e6;
  const r2 = v => Math.round((v + Number.EPSILON) * 100) / 100;
  const numOk = v => typeof v === 'number' && isFinite(v) && v >= 0 && v < MAX;
  const piano = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const ID_OK = /^[A-Za-z0-9_-]{1,40}$/;
  // solo i campi conosciuti (MA-3); null se manca «per chi è»
  function pulito(m) {
    if (!piano(m) || !CHI.includes(m.chi)) return null; const o = { chi: m.chi };
    if (m.chi === 'tutti' && numOk(m.parte)) o.parte = r2(m.parte);
    if (m.chi !== 'figli' && typeof m.uff === 'boolean') o.uff = m.uff;
    return o;
  }
  function manoPulita(t) {
    if (!piano(t)) return null; const o = {};
    for (const k of ['pag', 'ric']) if (numOk(t[k])) o[k] = r2(t[k]);
    return Object.keys(o).length ? o : null;
  }
  // la parte dell'importo che conta per le tasse
  function quota(m, imp) {
    const o = pulito(m); if (!o || o.uff !== true || !(imp > 0)) return 0;
    return o.chi === 'coniuge' ? r2(imp) : o.parte != null ? Math.min(r2(imp), o.parte) : r2(imp / 2);
  }
  const mesi = y => Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, '0')}`);
  // le voci ricevute ogni mese, con il loro mant
  function voci(EF) { return g.AssegnoCalc.voci(EF, TIPO).filter(v => ID_OK.test(v.id)).map(v => Object.assign(v, { mant: pulito(EF[v.id].mant) })); }
  // la voce mensile a cui appartiene un'entrata extra, dal suo id
  const RE_MESE = /^mantenimento-(.+)-(\d{4}-(?:0[1-9]|1[0-2]))$/;
  const daId = id => { const m = RE_MESE.exec(String(id)); return m ? { voce: m[1], ym: m[2] } : null; };
  // il mant che vale per un'entrata: quello della voce mensile se c'è ancora (così una risposta corretta vale per tutti i mesi), se no la sua copia
  function mantDi(e, V) { const d = daId(e.id), v = d && V.find(x => x.id === d.voce); return v ? v.mant : pulito(e.mant); }
  // x = {y, FX: fissi, EF: entrateFisse, extra: entrate extra vive [{id, tipo, data, mese, importo, mant?}], mano: tasse[anno].mant}
  // Ricevuto: conta l'anno in cui i soldi arrivano (data dell'entrata); i mesi non ancora segnati come entrati contano per l'importo previsto
  // → {pag, ric (quelli che valgono), pagAuto, ricAuto, nP, nR (mesi con una parte del coniuge), attesi, manoP, manoR}
  function anno(x) {
    const y = String(x.y), M = mesi(y), V = voci(piano(x.EF) ? x.EF : {}), X = Array.isArray(x.extra) ? x.extra : [], T = manoPulita(x.mano) || {};
    let pag = 0, nP = 0, ric = 0, nR = 0, attesi = 0;
    for (const ym of M) {
      const q = r2(g.SoldiCalc.fissiDel(x.FX || {}, ym).filter(z => z.f.cat === TIPO).reduce((a, z) => a + quota(z.f.mant, g.importoUscita(z.f.importo)), 0));
      if (q) { pag += q; nP++; }
    }
    const conta = new Set(); // mesi diversi: due assegni nello stesso mese sono un mese
    for (const e of X) if (e.tipo === TIPO && String(e.data).slice(0, 4) === y) { const q = quota(mantDi(e, V), e.importo); if (q) { ric += q; const d = daId(e.id); conta.add(d ? d.ym : e.mese); } }
    const att = new Set();
    for (const v of V) for (const ym of M) {
      const i = g.AssegnoCalc.importoNel(v, ym); if (!i || g.AssegnoCalc.arrivato(v, ym, X)) continue;
      const q = quota(v.mant, i.imp); if (q) { ric += q; conta.add(ym); att.add(ym); }
    }
    nR = conta.size; attesi = att.size; pag = r2(pag); ric = r2(ric);
    return { pag: T.pag != null ? T.pag : pag, ric: T.ric != null ? T.ric : ric, pagAuto: pag, ricAuto: ric, nP, nR, attesi, manoP: T.pag != null, manoR: T.ric != null };
  }
  g.MantCalc = { TIPO, CHI, MAX, ID_OK, pulito, manoPulita, quota, voci, daId, mantDi, anno };
})(typeof window !== 'undefined' ? window : globalThis);
