'use strict';
// ================= Soldirini · voce 6: affitto incassato, IMU e tasse sull'affitto di una casa propria, senza schermate =================
// Funzioni pure: ricevono i dati e restituiscono risultati; niente DOM, niente D(), niente orologio (il giorno di oggi arriva come
// argomento). Le usano il sito e l'app nativa. Servono numeri.js ed entratecalc.js; per le tasse anche stipcalc.js (acconto730).
// Piano: report/06-piano-imu-affitto-2026-12-22.md. Regole di 04: consegne/04-conferme-voce6-imu-affitto.md.
//
// Raccolta «case» (in comproprietà l'utente scrive solo la propria parte):
//   {id, nome, affitto: {on, canoni: [{dal: 'AAAA-MM', importo}], giorno, dal: 'AAAA-MM', al: 'AAAA-MM' | '', contratto: 'libero' | 'concordato',
//    tassa: 'cedolare' | 'irpef', morosoDal: 'AAAA-MM' | ''}, imu: {on, anni: {2026: {giu: {importo, pagata, data}, dic: {…}}}},
//    created, updatedAt, deleted}
// Affitto entrato: in «entrate», chiave aff|<idCasa>|AAAA-MM, stessa forma dello stipendio {entrato, data, importo}.
(function (g) {
  const { r2, pad } = g.Comuni; // numeri.js
  const RE_YM = /^\d{4}-(0[1-9]|1[0-2])$/;
  const ymOk = v => typeof v === 'string' && RE_YM.test(v);
  const ogg = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const soldi = v => g.importoUscita(v); // più di 0 e al massimo 1.000.000 €, altrimenti 0 (i dati del Drive non sono fidati)
  const dataOk = d => g.EntrateCalc.dataValida(d);
  const ultimoGiorno = ym => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5), 0)).getUTCDate();
  const mesiAnno = y => Array.from({ length: 12 }, (_, i) => `${y}-${pad(i + 1)}`);

  // ---------- case ----------
  const caseVive = CA => Object.entries(ogg(CA)).filter(([, c]) => c && typeof c === 'object' && !c.deleted).map(([id, c]) => (c.id === id ? c : Object.assign({}, c, { id })))
    .sort((a, b) => (+a.created || 0) - (+b.created || 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const nomeDi = c => (typeof c.nome === 'string' && c.nome.trim()) || 'Casa';

  // ---------- affitto ----------
  const canoni = a => (Array.isArray(a.canoni) ? a.canoni : []).filter(q => q && ymOk(q.dal) && soldi(q.importo) > 0).map(q => ({ dal: q.dal, importo: soldi(q.importo) })).sort((x, y) => (x.dal < y.dal ? -1 : x.dal > y.dal ? 1 : 0));
  // primo mese del contratto: «dal»; se manca, il mese del primo canone
  const inizioAff = a => (ymOk(a.dal) ? a.dal : (canoni(a)[0] || {}).dal || null);
  function affittata(c, ym) {
    const a = ogg(c.affitto); if (!a.on || !ymOk(ym)) return false; const da = inizioAff(a);
    return !!da && ym >= da && (!ymOk(a.al) || ym <= a.al);
  }
  // canone del contratto in quel mese (0 se non è affittata). Prima del primo canone scritto vale il primo
  function canoneDi(c, ym) {
    if (!affittata(c, ym)) return 0; const L = canoni(ogg(c.affitto)); if (!L.length) return 0;
    let v = L[0].importo; for (const q of L) if (q.dal <= ym) v = q.importo; return v;
  }
  // mesi con ingiunzione o sfratto già notificati: il canone non pagato non si tassa e non si aspetta (04 punto 1)
  const moroso = (c, ym) => { const m = ogg(c.affitto).morosoDal; return ymOk(m) && ym >= m; };
  // cambia il canone da un mese in poi: i mesi prima restano com'erano. Restituisce il nuovo elenco
  function cambiaCanone(lista, dal, importo) {
    const L = canoni({ canoni: lista }); if (!ymOk(dal) || !(soldi(importo) > 0)) return L;
    return canoni({ canoni: L.filter(q => q.dal !== dal).concat({ dal, importo: soldi(importo) }) }).filter((q, i, T) => !i || q.importo !== T[i - 1].importo);
  }
  const chiaveAff = (id, ym) => `aff|${id}|${ym}`;
  const leggiChiave = k => { const m = /^aff\|([^|]+)\|(\d{4}-(?:0[1-9]|1[0-2]))$/.exec(k); return m ? { id: m[1], ym: m[2] } : null; };
  const giornoAff = (c, ym) => `${ym}-${pad(Math.min(ultimoGiorno(ym), Math.max(1, Math.round(+ogg(c.affitto).giorno) || 1)))}`;
  // affitto segnato come entrato: stesse regole dello stipendio (una data dopo oggi vale «non ancora entrato»; meseConto della banca)
  const leggiEntrato = (r, oggi) => g.EntrateCalc.leggi(r, oggi);
  // righe «Affitto» di un mese: una per casa affittata (o con l'affitto di quel mese già segnato). x = {CA: case, E: entrate, oggi}
  function affittiMese(x, ym) {
    return caseVive(x.CA).map(c => {
      const key = chiaveAff(c.id, ym), ent = leggiEntrato(ogg(x.E)[key], x.oggi), canone = canoneDi(c, ym), mor = moroso(c, ym);
      if (!ent && !(canone > 0)) return null;
      return { key, id: c.id, nome: nomeDi(c), ym, canone, atteso: giornoAff(c, ym), moroso: mor, ent, importo: ent ? (ent.importo != null ? ent.importo : canone) : 0 };
    }).filter(Boolean);
  }
  // primo mese da ricordare come «in arrivo»: dal mese in cui la casa è stata aggiunta (i mesi prima si segnano a mano dalla pagina Casa)
  function daAspettare(c) {
    const da = inizioAff(ogg(c.affitto)), t = +c.created; if (!da) return null; if (!(t > 0) || t > 8e15) return da;
    const d = new Date(t), m = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; return m > da ? m : da;
  }
  // soldi entrati per mese: contano nel mese della data (o in quello scelto con la banca), solo per le case che ci sono ancora. {ym: importo}
  function incassi(x) {
    const vive = new Map(caseVive(x.CA).map(c => [c.id, c])), I = {};
    for (const [k, r] of Object.entries(ogg(x.E))) {
      const q = leggiChiave(k), e = q && leggiEntrato(r, x.oggi), c = q && vive.get(q.id); if (!e || !c) continue;
      I[e.mese] = r2((I[e.mese] || 0) + (e.importo != null ? e.importo : canoneDi(c, q.ym)));
    }
    return I;
  }

  // ---------- IMU (importi scritti dall'utente; niente calcolo dalla rendita) ----------
  const RATE = [['giu', 1, 'acconto', '06-16'], ['dic', 2, 'saldo', '12-16']];
  // 16 giugno e 16 dicembre; di sabato o domenica si passa al lunedì (nei giorni 16-18 di quei mesi non cadono feste nazionali)
  const dateImu = y => RATE.map(([, , , md]) => { const d = new Date(`${y}-${md}T00:00:00Z`), s = d.getUTCDay(); d.setUTCDate(d.getUTCDate() + (s === 6 ? 2 : s === 0 ? 1 : 0)); return d.toISOString().slice(0, 10); });
  // date(anno) → [giugno, dicembre]: si può passare quella delle scadenze (ScadCalc); senza, dateImu
  function imuAnno(c, y, date) {
    const u = ogg(c.imu); if (!u.on) return []; const A = ogg(ogg(u.anni)[y]), D = (date || dateImu)(+y);
    return RATE.map(([k, n, nome], i) => { const r = ogg(A[k]), imp = soldi(r.importo); return { k, n, nome, scad: D[i], importo: imp > 0 ? imp : null, pagata: r.pagata === true && dataOk(r.data), data: r.pagata === true && dataOk(r.data) ? r.data : null }; });
  }
  // mese in cui conta nelle uscite: quello del pagamento, altrimenti quello della scadenza. Un anno pagato in ritardo conta nel mese in cui si paga
  function imuMese(CA, ym, date) {
    const righe = [];
    for (const c of caseVive(CA)) for (const y of Object.keys(ogg(ogg(c.imu).anni)).filter(a => /^\d{4}$/.test(a)).sort())
      for (const r of imuAnno(c, y, date)) if (r.importo && (r.data || r.scad).slice(0, 7) === ym) righe.push(Object.assign({ id: c.id, casa: nomeDi(c), anno: +y }, r));
    return { righe, tot: r2(righe.reduce((a, r) => a + r.importo, 0)) };
  }
  // primo mese con l'IMU nelle uscite (per «Dai mesi prima»), o null
  function primoMeseImu(CA, date) {
    let p = null; for (const c of caseVive(CA)) for (const y of Object.keys(ogg(ogg(c.imu).anni)).filter(a => /^\d{4}$/.test(a))) for (const r of imuAnno(c, y, date)) { const m = (r.data || r.scad).slice(0, 7); if (r.importo && (!p || m < p)) p = m; }
    return p;
  }
  // per il calendario delle scadenze (voce 5): k = 'imu|<idCasa>|2027-1' (1 giugno, 2 dicembre)
  function scadenze(CA, y, date) {
    return caseVive(CA).flatMap(c => imuAnno(c, y, date).map(r => ({ k: `imu|${c.id}|${y}-${r.n}`, data: r.scad, tipo: 'imu', titolo: `IMU, ${r.nome}`, importo: r.importo, pagata: r.pagata, casa: nomeDi(c) })))
      .sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0));
  }
  // «Pagata» o annullo (data = null): restituisce la casa nuova, senza toccare quella di prima; null se la chiave o la data non vanno
  function segnaImu(CA, k, data, ora) {
    const m = /^imu\|([^|]+)\|(\d{4})-([12])$/.exec(String(k)), c = m && caseVive(CA).find(q => q.id === m[1]); if (!c || (data != null && !dataOk(data))) return null;
    const u = ogg(c.imu), anni = ogg(u.anni), A = ogg(anni[m[2]]), q = RATE[+m[3] - 1][0], r = Object.assign({}, ogg(A[q]), { pagata: data != null }); if (data != null) r.data = data; else delete r.data;
    return Object.assign({}, c, { imu: Object.assign({}, u, { anni: Object.assign({}, anni, { [m[2]]: Object.assign({}, A, { [q]: r }) }) }), updatedAt: ora });
  }

  // ---------- tasse sull'affitto (stima) ----------
  // Canoni dell'anno per competenza: tutti i mesi di contratto, anche non incassati; 0 i mesi con sfratto o ingiunzione (04 punto 1)
  const ALIQ = { libero: 21, concordato: 10 }, QUOTA = { libero: 95, concordato: 66.5 }; // % cedolare · % del canone che conta per l'IRPEF
  function canoniAnno(c, y) { const M = mesiAnno(y).filter(ym => !moroso(c, ym) && canoneDi(c, ym) > 0); return { mesi: M.length, tot: r2(M.reduce((a, ym) => a + canoneDi(c, ym), 0)) }; }
  // Somme per il 730: ced = canoni in cedolare (contano solo per le detrazioni), fab = reddito che entra nell'IRPEF e nelle addizionali
  function redditi(CA, y) {
    const T = { y: +y, case: [], canoni: 0, ced: 0, fab: 0, imposta: 0 }, per = { libero: 0, concordato: 0 };
    for (const c of caseVive(CA)) {
      const q = canoniAnno(c, y); if (!q.tot) continue; const a = ogg(c.affitto), con = a.contratto === 'concordato' ? 'concordato' : 'libero', irpef = a.tassa === 'irpef';
      const v = { id: c.id, nome: nomeDi(c), mesi: q.mesi, canoni: q.tot, contratto: con, tassa: irpef ? 'irpef' : 'cedolare', perc: irpef ? QUOTA[con] : ALIQ[con], fab: irpef ? r2(q.tot * QUOTA[con] / 100) : 0 };
      T.case.push(v); T.canoni = r2(T.canoni + q.tot); if (irpef) T.fab = r2(T.fab + v.fab); else { T.ced = r2(T.ced + q.tot); per[con] = r2(per[con] + q.tot); }
    }
    T.righe = ['libero', 'concordato'].filter(k => per[k] > 0).map(k => ({ contratto: k, perc: ALIQ[k], canoni: per[k], imposta: r2(per[k] * ALIQ[k] / 100) }));
    T.imposta = r2(T.righe.reduce((a, q) => a + q.imposta, 0)); return T;
  }
  // x = {CA, y, stima({ced, fab}) → risultato di StipCalc.stima730 con quei redditi in più, pagati: acconti cedolare già pagati per l'anno}
  // Quello che l'affitto cambia nel 730 è la differenza tra la stima con e senza affitto: IRPEF (o detrazioni perse) e addizionali
  function tasse(x) {
    const T = redditi(x.CA, x.y), pag = soldi(x.pagati); if (!T.canoni) return null;
    const A = x.stima({ ced: 0, fab: 0 }), B = x.stima({ ced: T.ced, fab: T.fab }), dif = k => r2(B.calcolato[k] - A.calcolato[k]);
    const irpef = dif('irpef'), add = r2(dif('reg') + dif('com')), acc = g.StipCalc.acconto730;
    const rata = (S, k) => (S.acconto ? S.acconto[k] : 0), ac = acc(T.imposta) || { primo: 0, secondo: 0 };
    return Object.assign(T, { irpef, add, tot: r2(T.imposta + irpef + add), pagati: pag, saldoCed: r2(T.imposta - pag),
      // acconti dell'anno dopo dovuti in più per l'affitto: la cedolare ha i suoi, l'IRPEF cresce di quello che cambia nel 730
      acconti: { ced: { primo: ac.primo, secondo: ac.secondo }, irpef: { primo: r2(rata(B, 'primo') - rata(A, 'primo')), secondo: r2(rata(B, 'secondo') - rata(A, 'secondo')) } } });
  }

  // ---------- copia di sicurezza e dati da un file (03): solo i campi conosciuti, o null ----------
  const ID_OK = /^[A-Za-z0-9_-]{1,40}$/, MAX_NOME = 40, MAX_ANNI = 30;
  function pulita(id, v) {
    if (!ID_OK.test(id) || !v || typeof v !== 'object' || Array.isArray(v)) return null; const t = x => (Number.isFinite(+x) ? +x : 0);
    if (v.deleted) return { id, deleted: true, updatedAt: t(v.updatedAt) };
    const a = ogg(v.affitto), u = ogg(v.imu), gg = Math.round(+a.giorno), anni = {}, ym = x => (ymOk(x) ? x : '');
    for (const y of Object.keys(ogg(u.anni)).filter(y => /^\d{4}$/.test(y)).sort().slice(-MAX_ANNI)) {
      const A = ogg(u.anni[y]), n = {};
      for (const [k] of RATE) { const r = ogg(A[k]), imp = soldi(r.importo), pag = r.pagata === true && dataOk(r.data); if (imp > 0 || pag) n[k] = Object.assign({ importo: imp > 0 ? imp : null, pagata: pag }, pag ? { data: r.data } : {}); }
      if (Object.keys(n).length) anni[y] = n;
    }
    return { id, nome: String(typeof v.nome === 'string' ? v.nome : '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, MAX_NOME) || 'Casa',
      affitto: { on: a.on === true, canoni: canoni(a).slice(-120), giorno: gg >= 1 && gg <= 31 ? gg : 1, dal: ym(a.dal), al: ym(a.al), contratto: a.contratto === 'concordato' ? 'concordato' : 'libero', tassa: a.tassa === 'irpef' ? 'irpef' : 'cedolare', morosoDal: ym(a.morosoDal) },
      imu: { on: u.on === true, anni }, created: t(v.created), updatedAt: t(v.updatedAt) };
  }

  g.CasaCalc = { MAX_NOME, pulita, daAspettare, primoMeseImu, ymOk, dataOk, caseVive, nomeDi, inizioAff, affittata, canoneDi, moroso, cambiaCanone, chiaveAff, leggiChiave, giornoAff, leggiEntrato, affittiMese, incassi, dateImu, imuAnno, imuMese, scadenze, segnaImu, ALIQ, QUOTA, canoniAnno, redditi, tasse };
})(typeof window !== 'undefined' ? window : globalThis);
