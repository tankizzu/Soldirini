'use strict';
// ================= Soldirini 48 · F6: conti dei progetti, senza schermate =================
// Le stesse righe di app.js (ore, compensi, ritenuta per ricevuta, km, riepilogo), plus.js (spese del mese, rimborso del mese,
// dovuti, mese d'incasso, anno, da confermare) e tasse.js (ritenuta dei compensi sportivi oltre la soglia, soglie, pagamenti
// dell'anno), spostate qui come funzioni pure. Le usa il sito e le userà l'app nativa (piano F6, report/01-sviluppo-piano-f6-nativa).
// Niente pagina, niente D(), niente orologio: tutto arriva nel contesto x = {d, oggi, soglia15, lavoriSport(y, escludi), cache}.
//   d: i dati (progetti, eventi, mesi, profilo, pagamenti); oggi: 'AAAA-MM-GG'; soglia15: soglia dei compensi sportivi (15.000 €);
//   lavoriSport: lordi dei lavori «Sportivo dilettante» (LavoriCalc.lordiLavoriSport), facoltativo; cache: Map facoltativa, usata
//   solo per il contatore dei compensi sportivi (nel sito vale finché non cambiano i dati, come prima).
// Leggere non crea raccolte: i richiami del sito creano «pagamenti» come prima.
(function (g) {
  const C = () => g.Comuni; // numeri.js
  const r2 = n => C().r2(n), pad = n => C().pad(n);
  const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  const TIPI = { allenamento: 'Allenamento', partita: 'Partita', amichevole: 'Amichevole', lavoro: 'Lavoro', altro: 'Altro' };
  const lastDay = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
  const addMesi = (ym, n) => { const [a, b] = ym.split('-').map(Number); const d = new Date(a, b - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
  const dataOk = d => { if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false; const [y, m, gg] = d.split('-').map(Number); const x = new Date(y, m - 1, gg); return x.getFullYear() === y && x.getMonth() === m - 1 && x.getDate() === gg; };
  // 24c.7 (D-142, R-D3): un pagamento con la data dopo oggi vale «non ancora entrato» fino a quel giorno
  const pagOk = (x, p) => !!p && typeof p === 'object' && p.pagato === true && dataOk(p.data) && p.data <= x.oggi;
  // 51 (Ste, 17/12/2026): per un pagamento non ancora entrato si può scegliere il mese in cui arriverà (principio di cassa)
  const prevOk = (x, p) => !!p && typeof p === 'object' && !pagOk(x, p) && /^\d{4}-(0[1-9]|1[0-2])$/.test(String(p.prevista || ''));
  const min = t => { const m = /^(\d{1,2})[:.](\d{2})$/.exec(String(t || '').trim()); return m ? (+m[1]) * 60 + (+m[2]) : null; };

  // ---------- dati (app.js) ----------
  const progetti = (x, all) => Object.values(x.d.progetti || {}).filter(p => all || !p.deleted).sort((a, b) => (a.ordine ?? 0) - (b.ordine ?? 0) || String(a.nome || '').localeCompare(String(b.nome || '')));
  const prog = (x, id) => (x.d.progetti || {})[id];
  const eventiTutti = x => Object.values(x.d.eventi || {}).filter(e => !e.deleted);
  const eventi = x => eventiTutti(x).filter(e => e.stato !== 'previsto');
  const eventiDel = (x, fn, tutti) => (tutti ? eventiTutti(x) : eventi(x)).filter(fn).sort((a, b) => (a.data + (a.ora || '') + a.created).localeCompare(b.data + (b.ora || '') + b.created));
  const pagamenti = x => x.d.pagamenti || {};
  const catOf = p => p?.ore?.categoria || 'occasionale';

  // ---------- ore e compensi (app.js) ----------
  // D-188 n. 13: una fascia che finisce prima di iniziare va oltre la mezzanotte (22:00-02:00 = 4 ore)
  const oreFasce = f => r2((f || []).reduce((s, q) => { const a = min(q.da), b = min(q.a); return s + (a != null && b != null && b !== a ? ((b - a + 1440) % 1440) / 60 : 0); }, 0));
  const oreOf = e => e.oreMan != null && e.oreMan !== '' ? +e.oreMan : oreFasce(e.fasce);
  const isFisso = e => e.fisso != null && e.fisso !== '';
  function soldiOreBase(x, e) {
    if (!e.ore) return { ore: 0, lordo: 0, rit: 0, netto: 0 };
    const p = prog(x, e.pid); const tar = e.tariffa ?? p?.ore?.tariffa ?? 0, rp = e.rit ?? p?.ore?.ritenuta ?? 20;
    const ore = isFisso(e) ? 0 : oreOf(e);
    const lordo = isFisso(e) ? r2(e.fisso) : r2(ore * tar);
    const rit = r2(lordo * rp / 100);
    return { ore, lordo, rit, netto: r2(lordo - rit), tar, rp };
  }
  // ---------- ritenuta dei compensi sportivi: solo oltre i 15.000 € dell'anno (tasse.js) ----------
  // 24c.35 (04 t81 §2.3): un solo contatore all'anno. Entrano anche i lavori «Sportivo dilettante» (nel mese dello stipendio);
  // nello stesso mese prima i lavori (ord 'AAAA-MM0…'), poi i progetti (ord 'AAAA-MM1…', per data)
  function sportProgetti(x) {
    const L = []; for (const e of eventi(x)) { if (!e.ore) continue; const p = prog(x, e.pid); if (!p || catOf(p) !== 'sportivo') continue; const s = soldiOreBase(x, e);
      const mi = meseFiscale(x, e.pid, e.data.slice(0, 7), 'o'); L.push({ id: e.id, y: mi.slice(0, 4), ord: mi + '1' + e.data + (e.created || 0), lordo: s.lordo, pct: s.rp }); }
    return L;
  }
  const lavoriSport = (x, y, escludi) => typeof x.lavoriSport === 'function' ? x.lavoriSport(y, escludi) : [];
  // voci dello stesso anno per la stima di un lavoro sportivo (tutte tranne quelle del lavoro stesso)
  const vociSport = (x, y, escludi) => lavoriSport(x, y, escludi).concat(sportProgetti(x).filter(q => q.y === String(y)).map(q => ({ ord: q.ord, lordo: q.lordo })));
  function sportMap(x) {
    if (x.cache && x.cache.has('sport')) return x.cache.get('sport');
    const P = sportProgetti(x); const L = P.concat([...new Set(P.map(q => q.y))].flatMap(y => lavoriSport(x, y, null)));
    L.sort((a, b) => a.ord.localeCompare(b.ord)); const T = x.soglia15 ?? 15000; const cum = {}; const m = {};
    for (const q of L) { const b = cum[q.y] || 0, a = b + q.lordo; cum[q.y] = a; if (q.id) m[q.id] = r2(Math.max(0, a - Math.max(T, b)) * q.pct / 100); }
    if (x.cache) x.cache.set('sport', m); return m;
  }
  function soldiOre(x, e) {
    const s = soldiOreBase(x, e); if (!e.ore) return s; const p = prog(x, e.pid); if (catOf(p) !== 'sportivo') return s;
    const rit = sportMap(x)[e.id] ?? 0; return { ...s, rit, netto: r2(s.lordo - rit), rp: s.lordo ? Math.round(rit / s.lordo * 10000) / 100 : 0, pct: s.rp };
  }
  // D-188 n. 13 (R-ARR): la ritenuta si calcola sul totale della ricevuta (stesso progetto, mese e percentuale), non attività per attività.
  // Compensi sportivi (pct): la ritenuta resta quella della soglia, attività per attività.
  function contiAttivita(x, evs) {
    const t = { ore: 0, lordo: 0, rit: 0, netto: 0 }, gr = {}; let ritS = 0;
    for (const e of evs || []) { if (!e || !e.ore) continue; const s = soldiOre(x, e); t.ore += s.ore; t.lordo += s.lordo;
      if ('pct' in s) ritS += s.rit; else { const k = `${e.pid}|${String(e.data).slice(0, 7)}|${s.rp}`; const q = gr[k] || (gr[k] = { lordo: 0, rp: +s.rp || 0 }); q.lordo += s.lordo; } }
    t.rit = ritS; for (const q of Object.values(gr)) t.rit += r2(r2(q.lordo) * q.rp / 100);
    t.ore = r2(t.ore); t.lordo = r2(t.lordo); t.rit = r2(t.rit); t.netto = r2(t.lordo - t.rit); return t;
  }
  const kmOf = e => e.rimborso ? (+e.km || 0) : 0;
  function motivo(x, e) {
    const p = prog(x, e.pid); const sq = e.squadra || p?.rimborso.squadra || '';
    if (e.tipo === 'allenamento') return `Allenamento${sq ? ' ' + sq : ''}`;
    if (e.tipo === 'partita') return `Partita${sq ? ' ' + sq : ''}${e.titolo ? ' vs ' + e.titolo : ''}`;
    if (e.tipo === 'amichevole') return e.titolo ? `Amichevole con ${e.titolo}` : `Amichevole${sq ? ' ' + sq : ''}`;
    return e.titolo || TIPI[e.tipo] || '';
  }
  const etichetta = (x, e) => e.tipo === 'allenamento' ? motivo(x, e) : (e.titolo ? `${TIPI[e.tipo]}: ${e.titolo}` : TIPI[e.tipo]);

  // ---------- rimborso del mese (app.js meseExtra, plus.js speseMese e docData) ----------
  const meseKey = (pid, ym) => `${pid}|${ym}`;
  function meseExtra(x, pid, ym) { const p = prog(x, pid); return Object.assign({ pedaggi: 0, altro: 0, altroDesc: '', pernN: '', pernEur: 0, pastiN: '', pastiEur: 0, allegati: '', dataFirma: '', tariffa: p.rimborso.tariffa, tariffaData: p.rimborso.tariffaData }, (x.d.mesi || {})[meseKey(pid, ym)] || {}); }
  function speseMese(x, pid, ym) {
    const s = { pedaggi: 0, altro: 0, altroTipi: new Set(), pasti: 0, pastiN: 0, pern: 0, pernN: 0, foto: [], voci: [] };
    for (const e of eventiDel(x, e => e.pid === pid && e.data.startsWith(ym))) for (const q of (e.spese || [])) {
      const v = r2(q.importo); s.voci.push({ ...q, data: e.data }); if (q.foto) s.foto.push({ ...q, data: e.data, att: etichetta(x, e) });
      if (q.tipo === 'pedaggio') s.pedaggi += v; else if (q.tipo === 'pasto') { s.pasti += v; s.pastiN++; } else if (q.tipo === 'pernottamento') { s.pern += v; s.pernN++; } else { s.altro += v; s.altroTipi.add(q.tipo === 'parcheggio' ? 'Parcheggio' : (q.nota || 'Altro')); }
    }
    for (const k of ['pedaggi', 'altro', 'pasti', 'pern']) s[k] = r2(s[k]);
    return s;
  }
  function docData(x, pid, ym) {
    const p = prog(x, pid), R = p.rimborso, m = meseExtra(x, pid, ym), pr = x.d.profilo || {}, sp = speseMese(x, pid, ym);
    const rows = eventiDel(x, e => e.pid === pid && e.rimborso && e.data.startsWith(ym) && kmOf(e) > 0)
      .map(e => ({ date: e.data, itinerary: R.origine ? `${R.origine} - ${e.luogo || ''} - ${R.origine}` : (e.luogo || ''), reason: motivo(x, e), km: kmOf(e) }));
    const km = r2(rows.reduce((s, r) => s + r.km, 0)), rate = +m.tariffa || 0, kmEur = r2(km * rate);
    const pedaggi = r2(+m.pedaggi + sp.pedaggi), altro = r2(+m.altro + sp.altro), pernEur = r2(+m.pernEur + sp.pern), pastiEur = r2(+m.pastiEur + sp.pasti);
    const altroDesc = sp.altro && !+m.altro ? [...sp.altroTipi].join(', ') : m.altroDesc;
    const totViaggio = r2(kmEur + pedaggi + altro), totSogg = r2(pernEur + pastiEur);
    return { p: { cognome: pr.cognome, natoA: pr.natoA, dataNascita: pr.dataNascita, residenza: pr.residenza, via: pr.via, cf: pr.cf }, assoc: R.assoc, auto: pr.auto, occasione: R.occasione, mansione: R.mansione,
      from: `${ym}-01`, to: `${ym}-${pad(lastDay(ym))}`, rate, rateDate: m.tariffaData, km, kmEur, pedaggi, altro, altroDesc,
      pernN: m.pernN || (sp.pernN || ''), pernEur, pastiN: m.pastiN || (sp.pastiN || ''), pastiEur,
      dataFirma: m.dataFirma || `${ym}-${pad(lastDay(ym))}`, allegati: m.allegati || (sp.foto.length || ''), totViaggio, totSogg, tot: r2(totViaggio + totSogg), rows, foto: sp.foto };
  }

  // ---------- riepilogo di un mese o di un anno (app.js) ----------
  function riepilogo(x, prefix) { // prefix: 'AAAA-MM' o 'AAAA'
    const per = {}; const tot = { km: 0, rimb: 0, ore: 0, lordo: 0, rit: 0, netto: 0, n: 0 };
    for (const p of progetti(x)) per[p.id] = { p, km: 0, rimb: 0, ore: 0, lordo: 0, rit: 0, netto: 0, n: 0 };
    const mesi = new Set();
    const evP = {};
    for (const e of eventi(x)) { if (!e.data.startsWith(prefix) || !per[e.pid]) continue; const t = per[e.pid]; t.n++;
      (evP[e.pid] || (evP[e.pid] = [])).push(e);
      if (e.rimborso && kmOf(e) > 0) t.km += kmOf(e); if ((e.rimborso && kmOf(e) > 0) || (e.spese || []).length) mesi.add(e.pid + '|' + e.data.slice(0, 7)); }
    for (const pid in evP) { const c = contiAttivita(x, evP[pid]), t = per[pid]; t.ore = c.ore; t.lordo = c.lordo; t.rit = c.rit; t.netto = c.netto; }
    for (const k of mesi) { const [pid, ym] = k.split('|'); per[pid].rimb += docData(x, pid, ym).tot; }
    for (const t of Object.values(per)) { for (const k of ['km', 'rimb', 'ore', 'lordo', 'rit', 'netto']) { t[k] = r2(t[k]); tot[k] = r2(tot[k] + t[k]); } tot.n += t.n; }
    return { per, tot };
  }

  // ---------- pagamenti: dovuti e mese d'incasso (plus.js) ----------
  function dovuti(x, prefix) {
    const out = []; const seen = new Set();
    for (const e of eventi(x)) { const p = prog(x, e.pid); if (!p || p.deleted) continue; const ym = e.data.slice(0, 7); if (prefix && !ym.startsWith(prefix)) continue;
      if (e.rimborso || (e.spese || []).length) seen.add(`${e.pid}|${ym}|r`); if (e.ore) seen.add(`${e.pid}|${ym}|o`); }
    for (const k of seen) { const [pid, ym, t] = k.split('|'); const p = prog(x, pid);
      const imp = t === 'r' ? docData(x, pid, ym).tot : contiAttivita(x, eventi(x).filter(e => e.pid === pid && e.ore && e.data.startsWith(ym))).netto;
      if (imp > 0) out.push({ key: k, pid, ym, t, p, imp, pag: pagOk(x, pagamenti(x)[k]) ? pagamenti(x)[k] : null }); }
    return out.sort((a, b) => a.ym.localeCompare(b.ym) || a.p.nome.localeCompare(b.p.nome));
  }
  // mese in cui arrivano i soldi: la data segnata come pagata, altrimenti quella prevista dal progetto
  function meseIncasso(x, pid, ym, t) { const p = pagamenti(x)[`${pid}|${ym}|${t}`]; if (pagOk(x, p)) return p.data.slice(0, 7); if (prevOk(x, p)) return p.prevista; return addMesi(ym, +(prog(x, pid)?.pagamento?.ritardo || 0)); }

  // 51 (scelta di Ste del 17/12/2026, pareri di 07 e 04): i compensi dei progetti SPORTIVI sono di solito una co.co.co. sportiva,
  // reddito assimilato (art. 50 c. 1 lett. c-bis TUIR): vale la regola del 12 gennaio (art. 51 c. 1, richiamato dall'art. 52).
  // Pagati entro il 12 gennaio, contano nell'anno del lavoro. Con la data vera vince il giorno; senza (mese previsto o del
  // progetto) un gennaio conta nell'anno prima, la scelta prudente come per lo stipendio (A2, D-260). Occasionali e «altro»: cassa pura.
  // È il mese per tasse, 730, CU e soglie; meseIncasso resta il mese in cui arrivano i soldi (In arrivo, Entrate).
  function meseFiscale(x, pid, ym, t) { const mi = meseIncasso(x, pid, ym, t); if (t !== 'o' || mi.slice(5) !== '01' || ym.slice(0, 4) >= mi.slice(0, 4)) return mi;
    if (catOf(prog(x, pid)) !== 'sportivo') return mi; const p = pagamenti(x)[`${pid}|${ym}|${t}`];
    if (pagOk(x, p) && p.data.slice(8, 10) > '12') return mi; return `${+mi.slice(0, 4) - 1}-12`; }

  // ---------- anno (plus.js aggrega, tasse.js soglie ed elenco dei pagamenti) ----------
  function aggrega(x, y) {
    const z = () => ({ km: 0, rimb: 0, ore: 0, lordo: 0, rit: 0, netto: 0, n: 0 });
    const per = {}; for (const p of progetti(x)) per[p.id] = { p, ...z() }; const tot = z(); const mesi = Array.from({ length: 12 }, z);
    const add = (dst, t, keys) => keys.forEach(k => dst[k] = r2(dst[k] + t[k]));
    for (const ym of new Set(eventi(x).map(e => e.data.slice(0, 7)))) {
      for (const [pid, t] of Object.entries(riepilogo(x, ym).per)) { if (!per[pid] || !t.n) continue;
        const O = ['ore', 'lordo', 'rit', 'netto'], R = ['km', 'rimb']; let c = false;
        if (t.lordo) { const m = meseFiscale(x, pid, ym, 'o'); if (m.startsWith(y)) { add(per[pid], t, O); add(tot, t, O); add(mesi[+m.slice(5) - 1], t, O); c = true; } }
        if (t.rimb) { const m = meseIncasso(x, pid, ym, 'r'); if (m.startsWith(y)) { add(per[pid], t, R); add(tot, t, R); add(mesi[+m.slice(5) - 1], t, R); c = true; } }
        if (!t.lordo && !t.rimb && ym.startsWith(y)) c = true;
        if (c) { per[pid].n += t.n; tot.n += t.n; } } }
    mesi.forEach(m => m.n = m.lordo || m.rimb ? 1 : 0);
    return { per, tot, mesi };
  }
  // soglie = impost().soglie del sito ({id, nome, limite, cat})
  // 51 (scelta di Ste, 17/12/2026): usato = compensi lordi GIÀ entrati nell'anno; arrivo = quelli non ancora entrati che contano nell'anno
  function soglieAnno(x, y, soglie) { const u = {}, a = {};
    for (const i of elencoPagamenti(x, y)) { if (i.tp !== 'o' || !i.lordo) continue; const c = catOf(i.p), o = i.data ? u : a; o[c] = r2((o[c] || 0) + i.lordo); }
    return soglie.map(s => ({ ...s, usato: u[s.cat] || 0, arrivo: a[s.cat] || 0 })); }
  function elencoPagamenti(x, y) {
    const out = [];
    for (const ym of [...new Set(eventi(x).map(e => e.data.slice(0, 7)))].sort()) {
      for (const [pid, t] of Object.entries(riepilogo(x, ym).per)) { if (!t.n) continue;
        for (const [tp, val] of [['o', t.lordo], ['r', t.rimb]]) { if (!val) continue; const mi = meseIncasso(x, pid, ym, tp), mf = meseFiscale(x, pid, ym, tp); if (!mf.startsWith(y)) continue;
          const p = pagamenti(x)[`${pid}|${ym}|${tp}`];
          out.push({ pid, p: t.p, ym, tp, mi, mf, data: pagOk(x, p) ? p.data : null, prev: prevOk(x, p), ore: tp === 'o' ? t.ore : 0, lordo: tp === 'o' ? t.lordo : 0, rit: tp === 'o' ? t.rit : 0, netto: tp === 'o' ? t.netto : 0, rimb: tp === 'r' ? t.rimb : 0, km: tp === 'r' ? t.km : 0 }); } } }
    return out.sort((a, b) => (a.data || a.mi + '-99').localeCompare(b.data || b.mi + '-99') || a.p.nome.localeCompare(b.p.nome));
  }
  // attività previste (programma) con la data già passata: da confermare
  const daConfermare = x => eventiDel(x, e => e.stato === 'previsto' && e.data <= x.oggi, true);
  const nomeMese = ym => { const [y, m] = ym.split('-').map(Number); return `${MESI[m - 1]} ${y}`; };

  g.ProgCalc = { progetti, prog, eventiTutti, eventi, eventiDel, catOf, oreFasce, oreOf, isFisso, soldiOreBase, soldiOre, sportProgetti, vociSport, sportMap,
    contiAttivita, kmOf, motivo, etichetta, meseExtra, speseMese, docData, riepilogo, dovuti, meseIncasso, meseFiscale, aggrega, soglieAnno, elencoPagamenti,
    daConfermare, pagOk, prevOk, dataOk, addMesi, nomeMese, TIPI };
})(window);
