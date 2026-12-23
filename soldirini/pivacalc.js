'use strict';
// ================= P1 Partita IVA (v26) · calcoli del forfettario, senza schermate =================
// Regole: consegne/04-piva-p1-regole-t91.md (R-P1-1 … R-P1-8) e i casi del suo §2. Regole generali, non consulenza.
// Funzioni pure: ricevono i dati e restituiscono numeri; niente DOM, niente D(), niente salvataggi.
// Arrotondamento R-ARR (r2 di app.js) riga per riga, come nei documenti veri.
(function (g) {
  const R = x => g.Comuni.r2(x); // 48: r2 di numeri.js (uguale a quello di app.js), così il file si usa anche fuori dal sito

  // ---------- valori dell'anno (FC-16.13, 04 §1.5-§1.6 e §3) ----------
  // Gli anni senza valori propri usano quelli dell'ultimo anno conosciuto, con vecchi=true («valori 2026: quelli del 2027 escono a febbraio»).
  const VALORI = {
    2026: {
      gs: 26.07, gsRid: 24, gsTetto: 122295,                 // Gestione separata (circ. INPS 8/2026)
      minimale: 18808, fascia2: 56224, tetto: 122295,          // artigiani e commercianti (circ. INPS 14/2026); tetto 93.707 solo con contributi prima del 1996
      art: { fisso: 4521.36, aliq: 24, aliq2: 25 },
      com: { fisso: 4611.64, aliq: 24.48, aliq2: 25.48 },
      maternita: 7.44,                                         // resta intera con la riduzione del 35% (consiglio di 05, ⚠ S3b)
      rateFisse: ['2026-05-18', '2026-08-20', '2026-11-16', '2027-02-16'], // ✓ sec. Edotto 10/02/2026
      saldo: '2026-07-20', saldoMagg: '2026-08-20', secondo: '2026-11-30', // DL 89/2026: 20/7, o 20/8 con lo 0,80% (04, 22/12)
      magg: 0.8                                                // maggiorazione del saldo pagato nei 30 giorni dopo (solo 2026, DL 89/2026)
    }
  };
  const ULTIMO = Math.max(...Object.keys(VALORI).map(Number));
  function valori(y) { y = +y; const v = VALORI[y] || VALORI[Math.min(y, ULTIMO)] || VALORI[ULTIMO]; return Object.assign({ anno: VALORI[y] ? y : ULTIMO, vecchi: !VALORI[y] && y > ULTIMO }, v); }
  // una scadenza di sabato, di domenica o in una festa nazionale va al primo giorno lavorativo dopo (DL 330/1994 art. 6 c. 8; 04 §4 del
  // 22/12, consegne/04-conferme-voce5-scadenze.md). Le feste sono quelle di stipcalc.js (con San Francesco dal 2026), senza patroni.
  function lavorativo(iso) {
    const d = new Date(iso + 'T12:00:00Z'); let s = iso;
    while (d.getUTCDay() === 0 || d.getUTCDay() === 6 || g.StipCalc.festivo(s)) { d.setUTCDate(d.getUTCDate() + 1); s = d.toISOString().slice(0, 10); }
    return s;
  }
  // date dell'imposta di un anno: 2026 dal DL 89/2026; gli altri «30/6 e 30/11, salvo proroghe» (04 §3)
  function dateImposta(y) { y = +y; const v = VALORI[y]; return v ? { saldo: v.saldo, secondo: v.secondo, proroghe: false } : { saldo: lavorativo(`${y}-06-30`), secondo: lavorativo(`${y}-11-30`), proroghe: true }; }
  // rate fisse INPS: 2026 da Edotto; dopo, 16/5, 20/8, 16/11 e 16/2 dell'anno dopo spostate al primo giorno lavorativo (⚠, 04 §3)
  function rateFisse(y) {
    y = +y; if (VALORI[y]) return VALORI[y].rateFisse.slice();
    return [`${y}-05-16`, `${y}-08-20`, `${y}-11-16`, `${y + 1}-02-16`].map(lavorativo);
  }

  // ---------- attività: 6 voci (05 §6, 04 §1.3). Il codice ATECO è solo una nota: non sceglie la voce (D-188 n. 18, domanda 38) ----------
  const ATTIVITA = [
    { id: 'prof', nome: 'Professioni, consulenze, sanità, insegnamento, finanza e assicurazioni', breve: 'Professioni', coef: 78 },
    { id: 'cost', nome: 'Costruzioni e immobili', breve: 'Costruzioni', coef: 86 },
    { id: 'agen', nome: 'Agenti e rappresentanti di commercio', breve: 'Agenti', coef: 62 },
    { id: 'amb', nome: 'Commercio ambulante non alimentare', breve: 'Ambulante', coef: 54 },
    { id: 'comm', nome: 'Commercio, ristorazione e alloggio, alimentari', breve: 'Commercio', coef: 40 },
    { id: 'altre', nome: 'Altre attività', breve: 'Altre attività', coef: 67 }
  ];
  const attivita = id => ATTIVITA.find(a => a.id === id) || null;

  // ---------- reddito e imposta (R-P1-3) ----------
  // reddito = incassato × coefficiente; imponibile = reddito − contributi versati nell'anno, mai sotto 0; imposta 15% o 5%
  function imposta({ incassato, coef, aliq, versati }) {
    const reddito = R((+incassato || 0) * coef / 100);
    const imponibile = R(Math.max(0, reddito - (+versati || 0)));
    return { reddito, imponibile, imposta: R(imponibile * (aliq === 5 ? 5 : 15) / 100), eccedenza: R(Math.max(0, (+versati || 0) - reddito)) };
  }

  // ---------- contributi INPS (R-P1-4) ----------
  // prev: 'gs' | 'art' | 'com' | 'cassa' (cassa = non stimati). Restituisce {totale, fisso, sulReddito, aliq} oppure null.
  function contributi({ reddito, prev, altraPrev, rid35, y, tetto }) {
    const V = valori(y); reddito = Math.max(0, +reddito || 0);
    if (prev === 'gs') { const aliq = altraPrev ? V.gsRid : V.gs; return { totale: R(Math.min(reddito, V.gsTetto) * aliq / 100), fisso: 0, sulReddito: 0, aliq }; }
    if (prev !== 'art' && prev !== 'com') return null;
    const A = V[prev], T = tetto || V.tetto;
    const f1 = R(Math.max(0, Math.min(reddito, V.fascia2, T) - V.minimale) * A.aliq / 100);
    const f2 = R(Math.max(0, Math.min(reddito, T) - V.fascia2) * A.aliq2 / 100);
    let fisso = A.fisso, sul = R(f1 + f2);
    if (rid35) { fisso = R(R((A.fisso - V.maternita) * 0.65) + V.maternita); sul = R(sul * 0.65); }
    return { totale: R(fisso + sul), fisso, sulReddito: sul, aliq: A.aliq };
  }
  // la parte sul reddito oltre il minimale, per gli acconti di artigiani e commercianti (con la riduzione se c'è)
  const sulRedditoDi = o => { const c = contributi(o); return c ? c.sulReddito : 0; };

  // ---------- acconti dell'imposta (R-P1-5, metodo storico) ----------
  // fino a 51,65 nessuno; sotto 206 uno solo il 30/11; da 206 in su 50% + 50% (S4, S4b, S4c, A1, S5)
  function accontiImposta(base) {
    base = R(+base || 0); if (base <= 51.65) return [];
    if (base < 206) return [{ n: 'u', importo: base }];
    const a = R(base / 2); return [{ n: 1, importo: a }, { n: 2, importo: R(base - a) }];
  }
  // A1b: dopo la data del saldo, entro 30 giorni, +0,80% nel 2026 (DL 89/2026); negli altri anni la regola è +0,40% (04, 22/12).
  // Senza anno vale l'ultimo anno conosciuto, come prima della 71.
  const maggiorazione = y => { const v = VALORI[y == null ? ULTIMO : +y]; return v && v.magg != null ? v.magg : 0.4; };
  const conMaggiorazione = (x, y) => R((+x || 0) * (1 + maggiorazione(y) / 100));

  // ---------- scadenze dell'anno y (§1.6) ----------
  // d: {prev, altraPrev, rid35, impPrec, redPrec, primoAnno}; voce: {k, tipo, titolo, importo, data}
  function scadenze(y, d) {
    y = +y; const D = dateImposta(y), out = [];
    if (!d.primoAnno && d.impPrec != null) for (const a of accontiImposta(d.impPrec))
      out.push({ k: 'imp' + a.n, tipo: 'imp', titolo: a.n === 'u' ? 'Imposta · acconto unico' : `Imposta · ${a.n}° acconto`, importo: a.importo, data: a.n === 2 || a.n === 'u' ? D.secondo : D.saldo });
    if ((d.prev === 'art' || d.prev === 'com')) {
      const c = contributi({ reddito: 0, prev: d.prev, rid35: d.rid35, y }); const q = R(c.fisso / 4);
      rateFisse(y).forEach((data, i) => out.push({ k: 'fis' + (i + 1), tipo: 'fis', titolo: `Contributi fissi · ${i + 1}ª rata`, importo: i < 3 ? q : R(c.fisso - q * 3), data }));
    }
    if (!d.primoAnno && d.redPrec != null) {
      // acconti INPS: Gestione separata 80% dei contributi sul reddito dell'anno prima con l'aliquota nuova (2 × 40%);
      // artigiani e commercianti: 50% + 50% della parte sul reddito oltre il minimale (A4, ⚠ percentuali)
      let r1 = 0, r2_ = 0;
      if (d.prev === 'gs') { const c = contributi({ reddito: d.redPrec, prev: 'gs', altraPrev: d.altraPrev, y }).totale; r1 = r2_ = R(c * 0.4); }
      else if (d.prev === 'art' || d.prev === 'com') { const s = sulRedditoDi({ reddito: d.redPrec, prev: d.prev, rid35: d.rid35, y }); r1 = R(s / 2); r2_ = R(s - r1); }
      if (r1) out.push({ k: 'inps1', tipo: 'inps', titolo: 'INPS · 1° acconto', importo: r1, data: D.saldo });
      if (r2_) out.push({ k: 'inps2', tipo: 'inps', titolo: 'INPS · 2° acconto', importo: r2_, data: D.secondo });
    }
    return out.sort((a, b) => a.data.localeCompare(b.data) || (a.tipo === 'imp' ? -1 : 1));
  }

  // ---------- stima completa dell'anno (R-P1-6, R-P1-7, R-P1-8) ----------
  // d: {y, incassato, att, aliq, prev, altraPrev, rid35, versati, impPrec, redPrec, primoAnno, spunte:{k:true}, oggi:'AAAA-MM-GG', redDip} (redDip: reddito di lavoro dipendente e pensione dell'anno prima, 24c.50 · M3)
  function stima(d) {
    const y = +d.y, A = attivita(d.att), V = valori(y);
    const I = imposta({ incassato: d.incassato, coef: A ? A.coef : 0, aliq: d.aliq, versati: d.versati });
    const C = contributi({ reddito: I.reddito, prev: d.prev, altraPrev: d.altraPrev, rid35: d.rid35, y });
    const sc = scadenze(y, d).map(s => Object.assign(s, { pagato: !!(d.spunte && d.spunte[s.k]) }));
    const giaPagati = R(sc.filter(s => s.pagato).reduce((a, s) => a + s.importo, 0));
    const daPagare = R(I.imposta + (C ? C.totale : 0));
    const ancora = R(Math.max(0, daPagare - giaPagati));
    const oggi = d.oggi || '';
    const mesiRest = oggi.slice(0, 4) === String(y) ? 12 - (+oggi.slice(5, 7) - 1) : 12;
    // acconti per l'anno dopo (S1c): dalla stima di quest'anno, con le aliquote di oggi
    const dopo = [];
    for (const a of accontiImposta(I.imposta)) dopo.push({ k: 'imp' + a.n, titolo: a.n === 'u' ? `Imposta · acconto unico, entro il 30/11/${y + 1}` : a.n === 1 ? 'Imposta · 1° acconto, con il saldo' : `Imposta · 2° acconto, entro il 30/11/${y + 1}`, importo: a.importo });
    if (C && d.prev === 'gs') { const r = R(C.totale * 0.4); if (r) dopo.push({ k: 'inps1', titolo: 'INPS · 1° acconto, con il saldo', importo: r }, { k: 'inps2', titolo: `INPS · 2° acconto, entro il 30/11/${y + 1}`, importo: r }); }
    else if (C) { const r1 = R(C.sulReddito / 2), r2b = R(C.sulReddito - r1); if (r1) dopo.push({ k: 'inps1', titolo: 'INPS · 1° acconto, con il saldo', importo: r1 }, { k: 'inps2', titolo: `INPS · 2° acconto, entro il 30/11/${y + 1}`, importo: r2b }); }
    const inc = +d.incassato || 0;
    const avvisi = [];
    if (inc > 100000) avvisi.push('s7'); else if (inc > 85000) avvisi.push('s6');
    if ((+d.redDip || 0) > 35000) avvisi.push('s10'); // 24c.50 · M3 (04 t99 R-M3-1): reddito dell'anno prima, non il lordo dell'anno
    if (I.eccedenza > 0 && I.reddito >= 0 && (+d.versati || 0) > I.reddito) avvisi.push('a6');
    if ((d.prev === 'art' || d.prev === 'com') && String(d.annoApertura) === '2025') avvisi.push('r50');
    return {
      y, A, V, reddito: I.reddito, imponibile: I.imponibile, imposta: I.imposta, contributi: C, scadenze: sc, giaPagati, daPagare, ancora,
      mesiRest, alMese: ancora > 0 && mesiRest ? R(ancora / mesiRest) : 0, dopo, totDopo: R(dopo.reduce((a, x) => a + x.importo, 0)), avvisi
    };
  }

  g.PivaCalc = { VALORI, valori, lavorativo, dateImposta, rateFisse, ATTIVITA, attivita, imposta, contributi, accontiImposta, maggiorazione, conMaggiorazione, scadenze, stima };
})(window);
