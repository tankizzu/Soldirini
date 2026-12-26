'use strict';
// ================= Voce 5 · «Prossime scadenze»: date, elenco e avvisi, senza schermate =================
// Piano: report/05-voce-scadenze-piano-2026-12-22.md; date confermate da 04 (consegne/04-conferme-voce5-scadenze.md), dati e avviso da
// 03 (consegne/03-voce5-scadenze.md, SC-1…SC-9). Funzioni pure: il giorno di oggi, i risultati del 730 e della Partita IVA arrivano
// come argomenti. Qui non si calcola nessuna tassa: si leggono risultati già fatti (stima730, PivaCalc.stima). Le usano il sito
// (scadenze.js), il service worker (solo il testo dell'avviso) e l'app nativa.
(function (g) {
  const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  const r2 = x => Math.round(((+x || 0) + (x < 0 ? -1e-9 : 1e-9)) * 100) / 100;
  const pad = n => String(n).padStart(2, '0');
  const piano = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const GIORNI = 864e5, giorno = s => Date.parse(s + 'T12:00:00Z');
  const piuGiorni = (s, n) => new Date(giorno(s) + n * GIORNI).toISOString().slice(0, 10);
  const mancano = (data, oggi) => Math.round((giorno(data) - giorno(oggi)) / GIORNI);
  const dataVera = s => { if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false; const t = giorno(s); return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s; };
  const fineMese = (y, m) => `${y}-${pad(m)}-${pad(new Date(Date.UTC(y, m, 0)).getUTCDate())}`;
  const lavorativo = s => g.PivaCalc.lavorativo(s);
  const PRESTO = 15, SCADUTA = 30; // giorni: quando la riga compare nel Riepilogo e per quanto resta una data passata non segnata

  // ---------- date fisse dell'anno in cui si paga ----------
  // saldo e secondo acconto: con la Partita IVA le date di PivaCalc (nel 2026: 20/7), senza 30/6 e 30/11
  const dateIrpef = (y, piva) => { if (piva) { const D = g.PivaCalc.dateImposta(y); return { saldo: D.saldo, secondo: D.secondo }; } return { saldo: lavorativo(`${y}-06-30`), secondo: lavorativo(`${y}-11-30`) }; };
  // pagare dopo, con la maggiorazione: entro 30 giorni +0,40%; solo nel 2026, per la Partita IVA, entro il 20/8 +0,80% (DL 89/2026)
  const MAGG_PIVA = { 2026: { data: '2026-08-20', perc: 0.8 } };
  const maggiorazione = (y, piva) => piva && MAGG_PIVA[y] ? MAGG_PIVA[y] : { data: lavorativo(`${y}-07-30`), perc: 0.4 };
  const imu = y => [lavorativo(`${y}-06-16`), lavorativo(`${y}-12-16`)]; // le usa la voce 6

  // ---------- dati salvati: D().scadenze (SC-4, SC-5) ----------
  // bollo: {id, tipo:'bollo', nome, mese:1-12, importo|null, updatedAt} · segno: {id:'fatto|<chiave>', data, updatedAt}
  const MAX_NOME = 40, CHIAVE = /^(irpef\|\d{4}-(saldo|2)|(730|redditi)\|\d{4}|bollo\|[A-Za-z0-9_-]{1,40}\|\d{4})$/;
  const nome = s => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_NOME).trim();
  const importoOk = v => typeof v === 'number' && Number.isFinite(v) && v > 0 && v < 1e6;
  // una voce della raccolta, controllata: quella buona oppure null (si scarta). Restano solo i campi conosciuti
  function valida(id, v) {
    if (!piano(v) || typeof id !== 'string') return null; const quando = Number.isFinite(+v.updatedAt) ? +v.updatedAt : 0;
    const segno = id.startsWith('fatto|'); if (segno ? !CHIAVE.test(id.slice(6)) : !/^[A-Za-z0-9_-]{1,40}$/.test(id)) return null;
    if (v.deleted) return { id, deleted: true, updatedAt: quando };
    if (segno) return dataVera(v.data) ? { id, data: v.data, updatedAt: quando } : null;
    if (v.tipo !== 'bollo' || !Number.isInteger(v.mese) || v.mese < 1 || v.mese > 12) return null;
    return { id, tipo: 'bollo', nome: nome(typeof v.nome === 'string' ? v.nome : ''), mese: v.mese, importo: importoOk(v.importo) ? r2(v.importo) : null, updatedAt: quando };
  }
  const vive = S => Object.entries(S || {}).map(([id, v]) => valida(id, v)).filter(v => v && !v.deleted);
  const bolli = S => vive(S).filter(v => v.tipo === 'bollo');
  // due lettere, tre cifre, due lettere, anche con spazi o trattini: un consiglio, non un blocco
  const pareTarga = s => /(^|[^A-Za-z0-9])[A-Za-z]{2}[\s-]?\d{3}[\s-]?[A-Za-z]{2}($|[^A-Za-z0-9])/.test(String(s || ''));

  // ---------- che cosa dice il 730 (gli stessi casi della scheda «Dichiarazione dell'anno») ----------
  // X = raccolta730, S = stima730, conta = daFarValere730: con un reddito solo e niente da far valere il 730 è facoltativo
  function dal730(X, S, conta) {
    if (!X || !S || !X.n || !(S.R > 0 || S.affitto)) return null;
    const dom = X.dati.lavori.some(l => l.tipo === 'dom') || !!X.dati.assegno || !!X.dati.affitto; // 74: nemmeno sull'assegno del coniuge qualcuno trattiene le tasse
    if (!dom && !conta && (X.n < 2 || S.separati < 2)) return { facoltativo: true, risultato: 0, acconto: null, cedolare: null, quando: S.quando };
    return { facoltativo: false, risultato: S.risultato, acconto: S.acconto || null, cedolare: S.affitto ? S.affitto.acconto || null : null, conCed: !!(S.affitto && S.affitto.imposta > 0), quando: S.quando }; // 75: la cedolare secca si paga insieme all'IRPEF, con acconti suoi
  }

  // ---------- elenco ----------
  // x = {oggi, avanti (giorni, base 365), irpef(anno) → dal730 dei redditi dell'anno, scadenze (D().scadenze),
  //      piva: null | {anno (apertura), stima(anno) → PivaCalc.stima con c, d, I, primoAnno (o null), spunte(anno) → {chiave:true}},
  //      altre: [{k, tipo, data, titolo, importo, pagata}] (IMU della voce 6, P.IVA ordinaria)}
  // → [{k, tipo, data, titolo, sotto2, importo, parti, pagata, trattenuta, segni:[{dove, anno, k}], f24, facoltativo, magg}] per data
  // trattenuta = 'lavoro' | 'pensione': la paga il sostituto, quindi niente interruttore e niente avviso
  function elenco(x) {
    const oggi = x.oggi, da = piuGiorni(oggi, -SCADUTA), a = piuGiorni(oggi, x.avanti == null ? 365 : x.avanti), T = +oggi.slice(0, 4), out = [];
    const dentro = d => d >= da && d <= a, S = x.scadenze || {}, P = x.piva || null, val = vive(S);
    const fatti = new Set(val.filter(v => v.data).map(v => v.id.slice(6)));
    const memo = {}, irpef = y => y in memo ? memo[y] : (memo[y] = x.irpef ? x.irpef(y) : null);
    const memoP = {}, stima = y => y in memoP ? memoP[y] : (memoP[y] = P ? P.stima(y) : null);
    for (let y = T - 1; y <= T + 1; y++) {
      const conP = !!(P && +P.anno <= y - 1), D = dateIrpef(y, conP), righe = {};
      // le parti da pagare lo stesso giorno sono una riga sola; il dettaglio resta in «parti»
      const parte = (gruppo, data, nomeP, importo, segno) => {
        if (!dentro(data) || !(r2(importo) > 0)) return;
        (righe[gruppo] || (righe[gruppo] = { data, parti: [] })).parti.push({ nome: nomeP, importo: r2(importo), pagata: segno.dove === 'piva' ? !!(P.spunte(segno.anno) || {})[segno.k] : fatti.has(segno.k), segno });
      };
      // IRPEF e 730 dei redditi dell'anno prima. Con la Partita IVA non c'è il 730: si paga da sé con F24
      if (dentro(D.saldo) || dentro(D.secondo) || dentro(`${y}-07-31`) || dentro(lavorativo(`${y}-09-30`))) {
        const I = irpef(y - 1), q = I && !conP && I.quando !== 'senza' ? I.quando : '';
        const saldo = I ? Math.max(0, I.risultato) : 0, C = I && I.cedolare, A = I && I.acconto, nIrpef = I && I.conCed ? 'IRPEF e cedolare' : 'IRPEF';
        const primo = r2((A ? A.primo : 0) + (C ? C.primo : 0)), secondo = r2((A ? A.secondo : 0) + (C ? C.secondo : 0));
        if (I && q) {
          if (dentro(`${y}-07-31`) && saldo + primo > 0) out.push({ k: `irpef|${y}-saldo`, tipo: 'saldo', data: `${y}-07-31`, titolo: saldo ? 'Saldo del 730' : 'Primo acconto', importo: r2(saldo + primo),
            parti: primo && saldo ? [{ nome: 'Saldo', importo: saldo }, { nome: 'Primo acconto', importo: primo }] : [], trattenuta: q, pagata: false, segni: [] });
          if (secondo && dentro(D.secondo)) out.push({ k: `irpef|${y}-2`, tipo: 'acconto', data: D.secondo, titolo: primo ? 'Secondo acconto' : 'Acconto unico', importo: secondo, parti: [], trattenuta: q, pagata: false, segni: [] });
        } else if (I) {
          parte('saldo', D.saldo, 'Saldo ' + nIrpef, saldo, { dove: 'scad', k: `irpef|${y}-saldo` });
          if (A && A.primo) parte('saldo', D.saldo, 'Primo acconto IRPEF', A.primo, { dove: 'scad', k: `irpef|${y}-saldo` });
          if (A) parte('acconto', D.secondo, A.primo ? 'Secondo acconto IRPEF' : 'Acconto unico IRPEF', A.secondo, { dove: 'scad', k: `irpef|${y}-2` });
          if (C && C.primo) parte('saldo', D.saldo, 'Primo acconto cedolare', C.primo, { dove: 'scad', k: `irpef|${y}-saldo` });
          if (C) parte('acconto', D.secondo, C.primo ? 'Secondo acconto cedolare' : 'Acconto unico cedolare', C.secondo, { dove: 'scad', k: `irpef|${y}-2` });
        }
        const d730 = lavorativo(`${y}-09-30`);
        if (I && !conP && dentro(d730)) out.push({ k: `730|${y}`, tipo: '730', data: d730, titolo: '730', importo: null, parti: [], facoltativo: I.facoltativo, pagata: fatti.has(`730|${y}`), segni: [{ dove: 'scad', k: `730|${y}` }] });
      }
      if (P) {
        const dR = lavorativo(`${y}-10-31`);
        if (conP && dentro(dR)) out.push({ k: `redditi|${y}`, tipo: 'redditi', data: dR, titolo: 'Dichiarazione dei redditi', importo: null, parti: [], pagata: fatti.has(`redditi|${y}`), segni: [{ dove: 'scad', k: `redditi|${y}` }] });
        partiPiva(y, { dentro, stima, parte, conP, D, aperta: +P.anno });
      }
      for (const [gr, R] of Object.entries(righe)) {
        const P1 = R.parti, soloIrpef = P1.every(p => p.segno.dove === 'scad'), n = s => P1.some(p => s.test(p.nome)), resta = P1.filter(p => !p.pagata), pagata = !resta.length;
        const segni = []; for (const p of P1) if (!segni.some(z => z.dove === p.segno.dove && z.k === p.segno.k && z.anno === p.segno.anno)) segni.push(p.segno);
        const titolo = gr.startsWith('fis') ? P1[0].nome : gr === 'saldo' ? (n(/^Saldo/) ? (n(/acconto/i) ? 'Saldo e primo acconto' : 'Saldo') : 'Primo acconto') : n(/^Secondo/) || n(/2° acconto/) ? 'Secondo acconto' : 'Acconto unico';
        out.push({ k: `${soloIrpef ? 'irpef' : 'piva'}|${y}-${gr}`, tipo: gr.startsWith('fis') ? 'contributi' : gr, data: R.data, titolo,
          sotto2: !gr.startsWith('fis') && n(/contributi/) ? 'Tasse e contributi' : P1.every(p => /cedolare/.test(p.nome)) ? 'Cedolare secca sull’affitto' : '', /* 79 (02): acconti della sola cedolare */ importo: r2((pagata ? P1 : resta).reduce((t, p) => t + p.importo, 0)), parti: P1.length > 1 ? P1.map(({ nome: n1, importo, pagata: p1 }) => ({ nome: n1, importo, pagata: p1 })) : [],
          pagata, segni, f24: soloIrpef, magg: gr === 'saldo' ? maggiorazione(y, conP) : null,
          proroghe: !g.PivaCalc.VALORI[y], misto: !soloIrpef && P1.some(p => p.segno.dove === 'scad') });
      }
      // bollo auto: l'ultimo giorno del mese scelto, ogni anno, senza spostarlo (04 §5)
      for (const b of val) if (b.tipo === 'bollo') { const d = fineMese(y, b.mese), k = `bollo|${b.id}|${y}`;
        if (dentro(d)) out.push({ k, tipo: 'bollo', bollo: b.id, data: d, titolo: b.nome ? `Bollo auto · ${b.nome}` : 'Bollo auto', importo: b.importo, parti: [], pagata: fatti.has(k), segni: [{ dove: 'scad', k }] }); }
    }
    for (const v of x.altre || []) if (piano(v) && dataVera(v.data) && dentro(v.data)) out.push(Object.assign({ parti: [], segni: [{ dove: 'altre', k: v.k }] }, v, { pagata: !!v.pagata }));
    // passate: restano solo quelle da pagare non segnate (quelle trattenute no)
    return out.filter(v => v.data >= oggi || (!v.pagata && !v.trattenuta)).sort((p, q) => p.data.localeCompare(q.data) || ORDINE.indexOf(p.tipo) - ORDINE.indexOf(q.tipo) || p.k.localeCompare(q.k));
  }
  // Partita IVA forfettaria nell'anno y: saldo dell'anno prima, acconti (scritti da chi ha già i dati, se no quelli stimati), rate fisse
  function partiPiva(y, { dentro, stima, parte, conP, D, aperta }) {
    // la 4ª rata dell'anno y si paga a febbraio dell'anno dopo, quindi le rate si leggono dall'anno loro
    const rate = aperta <= y && g.PivaCalc.rateFisse(y).some(dentro), saldo = conP && (dentro(D.saldo) || dentro(D.secondo));
    if (!rate && !saldo) return;
    const S = stima(y); if (!S) return;
    if (rate) for (const s of S.scadenze) if (s.tipo === 'fis') parte(s.k, s.data, s.titolo, s.importo, { dove: 'piva', anno: y, k: s.k });
    if (!saldo) return; const prima = stima(y - 1); if (!prima) return;
    if (prima.I.inc > 0) parte('saldo', D.saldo, prima.contributi ? 'Saldo imposta e contributi' : 'Saldo imposta', prima.ancora, { dove: 'piva', anno: y, k: 'saldo' });
    const scritto = v => v != null && v !== '', acc = [...S.scadenze.filter(s => s.tipo === 'imp' || s.tipo === 'inps')];
    for (const s of prima.I.inc > 0 ? prima.dopo : []) if (!scritto(s.k.startsWith('imp') ? S.d.impPrec : S.d.redPrec)) acc.push(s);
    for (const s of acc) { const due = /(2|u)$/.test(s.k), che = s.k.startsWith('imp') ? 'imposta' : 'contributi';
      parte(due ? 'acconto' : 'saldo', due ? D.secondo : D.saldo, s.k === 'impu' ? 'Acconto unico imposta' : `${due ? '2°' : '1°'} acconto ${che}`, s.importo, { dove: 'piva', anno: y, k: s.k }); }
  }
  const ORDINE = ['bollo', 'imu', 'saldo', 'contributi', 'iva', '730', 'redditi', 'acconto'];

  // ---------- testi ----------
  const gm = s => `${+s.slice(8) === 1 ? '1º' : +s.slice(8)} ${MESI[+s.slice(5, 7) - 1]}`;
  const ART = s => /^(8|11) /.test(s) ? 'l’' : 'il '; // «entro l’8 marzo»
  const entro = s => `entro ${ART(gm(s))}${gm(s)}`;
  const alta = s => s[0].toUpperCase() + s.slice(1);
  // «entro il 31 dicembre, tra 7 giorni», «entro domani, 31 dicembre», «entro oggi, 31 dicembre»
  const presto = (s, n) => n === 0 ? `entro oggi, ${gm(s)}` : n === 1 ? `entro domani, ${gm(s)}` : `${entro(s)}, tra ${n} giorni`;
  // la riga piccola: {t, vicina}. anno = scrivi anche l'anno (in Tasse sì; nel foglio no, c'è già il titolo del mese)
  function sotto(v, oggi, anno) {
    const n = mancano(v.data, oggi), y = v.data.slice(0, 4);
    if (v.trattenuta) { const pen = v.trattenuta === 'pensione', nov = v.tipo === 'acconto';
      return { t: `${nov ? 'A novembre' : pen ? 'Da agosto o settembre' : 'Da luglio'} ${y} lo trattiene ${pen ? 'l’INPS' : 'il datore'}: non devi pagarlo tu`, vicina: false }; }
    if (v.pagata) return { t: `Fatto · ${entro(v.data)}`, vicina: false };
    if (n < 0) return { t: `Era ${entro(v.data)}: se l’hai ${v.importo == null && v.tipo !== 'bollo' && v.tipo !== 'imu' ? 'mandata' : 'pagata'}, segnala come fatta`, vicina: true };
    if (n <= PRESTO) return { t: v.facoltativo ? 'Se lo fai, ' + presto(v.data, n) : alta(presto(v.data, n)), vicina: !v.facoltativo };
    return { t: `${v.facoltativo ? 'Se lo fai, ' + entro(v.data) : alta(entro(v.data))}${anno ? ' ' + y : ''}${v.f24 ? ', con F24' : ''}`, vicina: false };
  }
  const nota = v => v.magg && !v.pagata ? `È una stima${v.proroghe ? ', salvo proroghe' : ''}. Fino al ${gm(v.magg.data)} si può pagare con lo ${v.magg.perc.toFixed(2).replace('.', ',')}% in più.`
    + (v.misto ? ' Con la Partita IVA di solito anche l’IRPEF si paga in questa data: controlla con il commercialista.' : '') : '';
  // la riga del Riepilogo: la prima da pagare entro 15 giorni, o passata e non segnata
  const vicina = (L, oggi) => L.find(v => !v.pagata && !v.trattenuta && !v.facoltativo && mancano(v.data, oggi) <= PRESTO) || null;

  // ---------- avviso (SC-1, SC-2): solo data, codice del tipo e quante; il testo si compone qui, senza nomi né importi ----------
  const NOMI = { bollo: 'Bollo auto', imu: 'IMU', saldo: 'Saldo delle tasse', acconto: 'Acconto delle tasse', contributi: 'Contributi fissi', iva: 'IVA', 730: '730', redditi: 'Dichiarazione dei redditi' };
  // L = elenco → [{data, tipo, n}] delle scadenze da avvisare (una voce per giorno: il primo tipo e quante sono)
  function perAvviso(L) {
    const per = {}; for (const v of L) { if (v.pagata || v.trattenuta || v.facoltativo || !NOMI[v.tipo]) continue; const p = per[v.data] || (per[v.data] = { data: v.data, tipo: String(v.tipo), n: 0 }); p.n++; }
    return Object.values(per);
  }
  const diOggi = (A, oggi) => (Array.isArray(A) ? A : []).filter(p => p && dataVera(p.data) && NOMI[p.tipo] && [0, 7].includes(mancano(p.data, oggi)));
  function avviso(p, oggi) {
    const q = presto(p.data, mancano(p.data, oggi)), n = NOMI[p.tipo];
    return p.n > 1 ? `${p.n} scadenze ${q}: ${n} e ${p.n === 2 ? 'un’altra' : `altre ${p.n - 1}`}` : `${n}: ${q}`;
  }
  // SC-n1 di 03: i segni «già avvisato» (notificato-scad-<scadenza>-<giorno dell'avviso>) più vecchi di 7 giorni si tolgono
  const segnoVecchio = (chiave, oggi) => { const m = /notificato-scad-\d{4}-\d{2}-\d{2}-(\d{4}-\d{2}-\d{2})$/.exec(String(chiave)); return !!m && mancano(m[1], oggi) < -7; };
  async function pulisci(cache, oggi) { for (const r of await cache.keys()) if (segnoVecchio(r.url || r, oggi)) await cache.delete(r); }
  g.ScadCalc = { MESI, NOMI, PRESTO, SCADUTA, MAX_NOME, dateIrpef, maggiorazione, imu, fineMese, mancano, piuGiorni, nome, valida, vive, bolli, pareTarga, dal730, elenco, sotto, nota, vicina, perAvviso, diOggi, avviso, segnoVecchio, pulisci, gm, entro };
})(typeof window !== 'undefined' ? window : globalThis);
