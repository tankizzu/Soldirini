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
  // 81 (03): solo i tipi conosciuti; un valore sconosciuto (per esempio da una copia ripristinata) vale «occasionale»
  const CATEGORIE = ['occasionale', 'sportivo', 'altro', 'piva', 'vendita'];
  const catOf = p => (CATEGORIE.includes(p?.ore?.categoria) ? p.ore.categoria : 'occasionale');
  // 52 (04 Q3): committente privato, non sostituto d'imposta: niente ritenuta e nessuna quota INPS calcolata
  const occPrivato = p => !!p && p.occPrivato === true && catOf(p) === 'occasionale';

  // ---------- ore e compensi (app.js) ----------
  // D-188 n. 13: una fascia che finisce prima di iniziare va oltre la mezzanotte (22:00-02:00 = 4 ore)
  const oreFasce = f => r2((f || []).reduce((s, q) => { const a = min(q.da), b = min(q.a); return s + (a != null && b != null && b !== a ? ((b - a + 1440) % 1440) / 60 : 0); }, 0));
  const oreOf = e => e.oreMan != null && e.oreMan !== '' ? +e.oreMan : oreFasce(e.fasce);
  const isFisso = e => e.fisso != null && e.fisso !== '';
  function soldiOreBase(x, e) {
    if (!e.ore) return { ore: 0, lordo: 0, rit: 0, netto: 0 };
    const p = prog(x, e.pid); const tar = e.tariffa ?? p?.ore?.tariffa ?? 0, rp = catOf(p) === 'vendita' ? VEND_DEF.rit : occPrivato(p) ? 0 : e.rit ?? p?.ore?.ritenuta ?? 20; // 81: vendita a domicilio, sempre 17,94%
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
  // bollo a carico del prestatore per il compenso occasionale del mese (stesso conto di occMap: lordo del mese oltre 77,47 €)
  function bolloMioDi(x, p, ym) {
    if (!p || catOf(p) !== 'occasionale' || p.occBollo !== 'mio') return 0; const V = occValori(ym.slice(0, 4));
    const L = contiAttivita(x, eventi(x).filter(e => e.pid === p.id && e.ore && e.data.startsWith(ym))).lordo; return L > V.bolloSopra ? V.bollo : 0;
  }
  function dovuti(x, prefix) {
    const out = []; const seen = new Set();
    for (const e of eventi(x)) { const p = prog(x, e.pid); if (!p || p.deleted) continue; const ym = e.data.slice(0, 7); if (prefix && !ym.startsWith(prefix)) continue;
      if (e.rimborso || (e.spese || []).length) seen.add(`${e.pid}|${ym}|r`); if (e.ore) seen.add(`${e.pid}|${ym}|o`); }
    for (const k of seen) { const [pid, ym, t] = k.split('|'); const p = prog(x, pid);
      let imp = t === 'r' ? docData(x, pid, ym).tot : contiAttivita(x, eventi(x).filter(e => e.pid === pid && e.ore && e.data.startsWith(ym))).netto;
      // 67 (prova di Ste del 22/12, punto 7, scelta D2): la marca da bollo da 2 € sopra 77,47 €, se è a tuo carico, scende dal netto
      if (t === 'o') imp = r2(imp - bolloMioDi(x, p, ym));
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
    for (const i of elencoPagamentiBase(x, y)) { if (i.tp !== 'o' || !i.lordo) continue; const c = catOf(i.p), o = i.data ? u : a; o[c] = r2((o[c] || 0) + i.lordo); }
    // 52 (O8): i compensi delle CU occasionali di committenti non nell'app contano come già entrati
    const cu = occMap(x, y).daCU; if (cu) u.occasionale = r2((u.occasionale || 0) + cu);
    return soglie.map(s => ({ ...s, usato: u[s.cat] || 0, arrivo: a[s.cat] || 0, ...(s.cat === 'occasionale' && cu ? { daCU: cu } : {}) })); }
  function elencoPagamentiBase(x, y) {
    const out = [];
    for (const ym of [...new Set(eventi(x).map(e => e.data.slice(0, 7)))].sort()) {
      for (const [pid, t] of Object.entries(riepilogo(x, ym).per)) { if (!t.n) continue;
        for (const [tp, val] of [['o', t.lordo], ['r', t.rimb]]) { if (!val) continue; const mi = meseIncasso(x, pid, ym, tp), mf = meseFiscale(x, pid, ym, tp); if (!mf.startsWith(y)) continue;
          const p = pagamenti(x)[`${pid}|${ym}|${tp}`];
          out.push({ pid, p: t.p, ym, tp, mi, mf, data: pagOk(x, p) ? p.data : null, prev: prevOk(x, p), ore: tp === 'o' ? t.ore : 0, lordo: tp === 'o' ? t.lordo : 0, rit: tp === 'o' ? t.rit : 0, netto: tp === 'o' ? r2(t.netto - bolloMioDi(x, t.p, ym)) : 0, rimb: tp === 'r' ? t.rimb : 0, km: tp === 'r' ? t.km : 0 }); } } }
    return out.sort((a, b) => (a.data || a.mi + '-99').localeCompare(b.data || b.mi + '-99') || a.p.nome.localeCompare(b.p.nome));
  }
  // 52: i compensi occasionali hanno anche la quota INPS a carico del prestatore (inps) e il bollo se è suo (bollo).
  // Ste (17/12/2026): il netto NON li toglie; la quota è una stima a parte (Tasse e Riepilogo). Solo la ricevuta li toglie
  function elencoPagamenti(x, y) {
    const M = occMap(x, y).voci;
    return elencoPagamentiBase(x, y).map(i => { const q = i.tp === 'o' ? M[`${i.pid}|${i.ym}`] : null;
      return q && (q.tua || q.bolloMio) ? { ...i, inps: q.tua, bollo: q.bolloMio } : i; });
  }

  // ---------- 52 · prestazioni occasionali oltre i 5.000 € (07 consegne/07-occasionali-oltre-5000.md O1-O3, O6, O8; 04 Q2, Q3, E21) ----------
  // Un solo contatore per cassa: «prima» = compensi occasionali che contano nello stesso anno (meseFiscale, per le occasionali è la cassa),
  // nell'ordine di elencoPagamenti (prima gli entrati per data, poi quelli in arrivo per mese), più all'inizio i compensi delle CU
  // occasionali di committenti che non sono nell'app (causale M, nessun progetto). Sulla parte oltre la soglia: contributo Gestione
  // Separata (33,72% o 24% con un'altra previdenza), 1/3 a carico del prestatore (tua) e 2/3 del committente (comm).
  // Il bollo (2 € sopra 77,47 €) non conta né per la soglia né per la ritenuta; scende dal netto solo se è a carico del prestatore.
  const OCC_DEF = { soglia: 5000, aliq: 33.72, aliqRidotta: 24, bollo: 2, bolloSopra: 77.47 };
  const occValori = y => Object.assign({}, OCC_DEF, (g.PenCalc && g.PenCalc.valori ? g.PenCalc.valori(+y).occ : null) || {});
  // 04 Q2: il 24% vale per il pagamento se in quel mese c'è un lavoro dipendente (non co.co.co. né sportivo) o una pensione segnati
  // nell'app, oppure se per l'anno l'utente ha detto di avere un'altra previdenza che non segna (impost.tasse[anno].occAltra === true)
  function occCoperto(x, ym) { // 04 F1: co.co.co., sport e stage (tirocinio, senza previdenza obbligatoria) non coprono
    if (typeof x.occCoperto === 'function') return x.occCoperto(ym) || '';
    const LC = g.LavoriCalc, SC = g.StipCalc; if (!LC || !SC) return '';
    try { if (LC.lavori(x.d).some(l => !['cococo', 'sport', 'stag'].includes(SC.tipoRapportoDi(l)) && SC.SP.inContratto(l, ym))) return 'lavoro';
      const p = LC.profilo(x.d); if (p && LC.nelPeriodo(p, ym)) return 'pensione'; } catch (e) { /* senza lavori o pensione leggibili: nessuna copertura */ }
    return '';
  }
  const occAltra = (x, y) => ((x.d.impost || {}).tasse || {})[y]?.occAltra === true;
  // O8: CU da lavoro autonomo occasionale (causale M) di committenti non nell'app: il compenso (punto 4) conta nella soglia dell'anno della CU
  const cuNum = v => v === '' || v == null ? 0 : (+v || 0);
  const occCU = (x, y) => Object.values(x.d.cu || {}).filter(c => c && !c.deleted && c.tipo === 'autonomo' && String(c.anno) === String(y)
    && String(c.causale || '').trim().toUpperCase() === 'M' && !(Array.isArray(c.pids) ? c.pids : c.pid ? [c.pid] : []).some(id => prog(x, id) && !prog(x, id).deleted)
    && cuNum(c.p4) > 0).map(c => ({ id: c.id, comm: c.comm || '', lordo: r2(cuNum(c.p4)) }));
  function occMap(x, y) {
    y = String(y); const k = 'occ|' + y; if (x.cache && x.cache.has(k)) return x.cache.get(k);
    const V = occValori(y), T = +(x.soglia5 ?? V.soglia) || V.soglia, altra = occAltra(x, y), cu = occCU(x, y);
    let cum = r2(cu.reduce((s, c) => s + c.lordo, 0));
    const R = { y, soglia: T, aliq: V.aliq, aliqRidotta: V.aliqRidotta, altra, cu, daCU: cum, voci: {}, usato: 0, arrivo: 0, oltre: 0, tot: 0, tua: 0, comm: 0, a80: null, superata: null };
    const segna = (dove, i) => { if (!R[dove]) R[dove] = i ? { data: i.data, mi: i.mi, pid: i.pid, ym: i.ym } : { data: null, mi: null, cu: true }; };
    if (cum >= T * 0.8) segna('a80', null); if (cum > T) segna('superata', null);
    for (const i of elencoPagamentiBase(x, y)) {
      if (i.tp !== 'o' || !i.lordo || catOf(i.p) !== 'occasionale') continue;
      const prima = cum, dopo = r2(prima + i.lordo); cum = dopo; if (i.data) R.usato = r2(R.usato + i.lordo); else R.arrivo = r2(R.arrivo + i.lordo);
      const oltre = r2(Math.max(0, dopo - Math.max(T, prima))), priv = occPrivato(i.p);
      const cop = altra ? 'altra' : occCoperto(x, i.mi), aliq = cop ? V.aliqRidotta : V.aliq;
      const tot = priv ? 0 : r2(oltre * aliq / 100), tua = r2(tot / 3), comm = r2(tot - tua);
      const bollo = i.lordo > V.bolloSopra ? V.bollo : 0, bolloMio = bollo && i.p.occBollo === 'mio' ? bollo : 0;
      R.voci[`${i.pid}|${i.ym}`] = { pid: i.pid, ym: i.ym, mi: i.mi, data: i.data, lordo: i.lordo, prima, oltre, aliq, cop, priv, tot, tua, comm, bollo, bolloMio };
      if (dopo >= T * 0.8) segna('a80', i); if (dopo > T) segna('superata', i);
      if (!priv) { R.oltre = r2(R.oltre + oltre); R.tot = r2(R.tot + tot); R.tua = r2(R.tua + tua); R.comm = r2(R.comm + comm); }
    }
    R.cumulo = cum; if (x.cache) x.cache.set(k, R); return R;
  }
  // 81 · vendita a domicilio (L. 173/2005, regole di 04): l'azienda trattiene il 23% sul 78% delle provvigioni (17,94%), a titolo
  // d'imposta. Fino a 5.000 € di reddito (78% del lordo = 6.410,26 € lordi, tutte le aziende) niente contributi; sulla parte oltre
  // Gestione separata 33,72% (24% con un'altra previdenza o nei mesi con lavoro dipendente o pensione, come le occasionali):
  // 1/3 all'incaricato (trattenuto dall'azienda), 2/3 all'azienda. Soglia in lordi (impost.soglie 'vend', di base 6.410,26).
  // Avviso dall'80% (a80); superata = la prima vendita oltre: la Partita IVA va aperta entro 30 giorni.
  const VEND_DEF = { rit: 17.94, quota: 78, reddito: 5000, soglia: 6410.26, aliq: 33.72, aliqRidotta: 24 };
  function vendMap(x, y) {
    y = String(y); const k = 'vend|' + y; if (x.cache && x.cache.has(k)) return x.cache.get(k);
    const V = VEND_DEF, T = +(x.sogliaVend ?? V.soglia) || V.soglia, altra = occAltra(x, y);
    let cum = 0;
    const R = { y, soglia: T, aliq: V.aliq, aliqRidotta: V.aliqRidotta, altra, voci: {}, usato: 0, arrivo: 0, lordo: 0, rit: 0, oltre: 0, tot: 0, tua: 0, comm: 0, netto: 0, a80: null, superata: null };
    const segna = (dove, i) => { if (!R[dove]) R[dove] = { data: i.data, mi: i.mi, pid: i.pid, ym: i.ym }; };
    for (const i of elencoPagamentiBase(x, y)) {
      if (i.tp !== 'o' || !i.lordo || catOf(i.p) !== 'vendita') continue;
      const prima = cum, dopo = r2(prima + i.lordo); cum = dopo; if (i.data) R.usato = r2(R.usato + i.lordo); else R.arrivo = r2(R.arrivo + i.lordo);
      const oltre = r2(Math.max(0, dopo - Math.max(T, prima))), cop = altra ? 'altra' : occCoperto(x, i.mi), aliq = cop ? V.aliqRidotta : V.aliq;
      const tot = r2(oltre * V.quota / 100 * aliq / 100), tua = r2(tot / 3), comm = r2(tot - tua), rit = r2(+i.rit || 0);
      R.voci[`${i.pid}|${i.ym}`] = { pid: i.pid, ym: i.ym, mi: i.mi, data: i.data, lordo: i.lordo, rit, prima, oltre, aliq, cop, tot, tua, comm, netto: r2(i.lordo - rit - tua) };
      if (i.data && dopo >= T * 0.8) segna('a80', i); if (i.data && dopo > T) segna('superata', i); // avvisi solo con i soldi entrati (02 §5)
      R.lordo = r2(R.lordo + i.lordo); R.rit = r2(R.rit + rit); R.oltre = r2(R.oltre + oltre); R.tot = r2(R.tot + tot); R.tua = r2(R.tua + tua); R.comm = r2(R.comm + comm);
    }
    R.netto = r2(R.lordo - R.rit - R.tua); R.cumulo = cum; if (x.cache) x.cache.set(k, R); return R;
  }
  function vendPagamento(x, pid, ym) { const p = prog(x, pid); if (catOf(p) !== 'vendita') return null;
    const mf = meseFiscale(x, pid, ym, 'o'); return vendMap(x, mf.slice(0, 4)).voci[`${pid}|${ym}`] || null; }
  // la voce di un compenso (progetto e mese del lavoro), nell'anno in cui si incassa; null se non è un compenso occasionale
  function occPagamento(x, pid, ym) { const p = prog(x, pid); if (catOf(p) !== 'occasionale') return null;
    const mf = meseFiscale(x, pid, ym, 'o'); return occMap(x, mf.slice(0, 4)).voci[`${pid}|${ym}`] || null; }
  // attività previste (programma) con la data già passata: da confermare
  const daConfermare = x => eventiDel(x, e => e.stato === 'previsto' && e.data <= x.oggi, true);
  const nomeMese = ym => { const [y, m] = ym.split('-').map(Number); return `${MESI[m - 1]} ${y}`; };

  // 67 (prova di Ste del 22/12, punto 8; regola di 04 §8): CU attese = una per ogni committente sostituto d'imposta con compensi PAGATI
  // nell'anno (cassa: la data di «Entrato»). Il committente privato (52) non manda la CU. Conta i compensi con ritenuta e le occasionali.
  // cu = elenco delle CU dell'anno, pids(c) = progetti collegati a una CU. Arrivano entro il 16 marzo dell'anno dopo.
  function cuAttese(x, y, cu, pids) {
    const ha = new Set(); for (const c of cu || []) for (const id of pids(c)) ha.add(id);
    const per = {};
    for (const i of elencoPagamentiBase(x, y)) {
      if (i.tp !== 'o' || !i.lordo || !i.data || !i.data.startsWith(String(y)) || occPrivato(i.p)) continue;
      if (!(i.rit > 0) && catOf(i.p) !== 'occasionale') continue;
      per[i.pid] = per[i.pid] || { pid: i.pid, nome: i.p.nome, lordo: 0, ha: ha.has(i.pid) }; per[i.pid].lordo = r2(per[i.pid].lordo + i.lordo);
    }
    const L = Object.values(per).sort((a, b) => a.nome.localeCompare(b.nome));
    return { attese: L, n: L.filter(c => c.ha).length, m: L.length, entro: `${+y + 1}-03-16` };
  }
  g.ProgCalc = { cuAttese, bolloMioDi, progetti, prog, eventiTutti, eventi, eventiDel, catOf, oreFasce, oreOf, isFisso, soldiOreBase, soldiOre, sportProgetti, vociSport, sportMap,
    occPrivato, occValori, occCoperto, occAltra, occCU, occMap, occPagamento, VEND_DEF, vendMap, vendPagamento,
    contiAttivita, kmOf, motivo, etichetta, meseExtra, speseMese, docData, riepilogo, dovuti, meseIncasso, meseFiscale, aggrega, soglieAnno, elencoPagamenti, elencoPagamentiBase,
    daConfermare, pagOk, prevOk, dataOk, addMesi, nomeMese, TIPI };
})(window);
