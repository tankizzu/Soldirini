'use strict';
// ================= 71 · P.IVA in regime ORDINARIO, solo calcoli (O1), senza schermate =================
// Regole: consegne/04-regole-piva-ordinaria-2026-12-22.md (§1-§9, risposte §11-§12) e piano report/01-sviluppo-piano-piva-ordinaria-2026-12-22.md.
// Primo caso coperto: professionista in Gestione separata (o con cassa: solo importo scritto), contabilità semplificata, per cassa.
// Funzioni pure come pivacalc.js: ricevono i dati e restituiscono numeri; niente DOM, niente D(), niente salvataggi, niente console.
// Arrotondamento R-ARR (r2 di numeri.js) riga per riga. È una stima: le schermate dicono sempre «verifica con il commercialista».
(function (g) {
  const R = x => g.Comuni.r2(x);
  const P = () => g.PivaCalc;
  const n = x => +x || 0;

  // ---------- IVA delle fatture (04 §1, §6) ----------
  const ALIQ = [22, 10, 5, 4, 0];
  const RIVALSA = 4, RITENUTA = 20, BOLLO = 2, SOGLIA_BOLLO = 77.47;
  // f: {compenso, rivalsa:bool (4% della Gestione separata), aliq, esente:''|'n18'|'n20', split:bool, reverse:bool, ritenuta:bool}
  // ritenuta 20% su compenso + rivalsa; netto in banca = imponibile + IVA − ritenuta (split: senza IVA); bollo 2 € solo sulle esenti
  // sopra 77,47 (sulle fatture con IVA non c'è). L'IVA dello split e del reverse non è a debito di chi fattura.
  function fattura(f) {
    const compenso = R(n(f.compenso)), rivalsa = f.rivalsa ? R(compenso * RIVALSA / 100) : 0, imponibile = R(compenso + rivalsa);
    const aliq = f.esente || f.reverse ? 0 : (ALIQ.includes(+f.aliq) ? +f.aliq : 22);
    const iva = R(imponibile * aliq / 100);
    const bollo = f.esente && imponibile > SOGLIA_BOLLO ? BOLLO : 0;
    const ritenuta = f.ritenuta ? R(imponibile * RITENUTA / 100) : 0;
    const totale = R(imponibile + iva + bollo);
    const daIncassare = R(totale - ritenuta - (f.split ? iva : 0));
    return { compenso, rivalsa, imponibile, aliq, iva, ivaDebito: f.split || f.reverse ? 0 : iva, bollo, ritenuta, totale, daIncassare };
  }

  // ---------- spese dell'attività (04 §3, §11 punti 2-3) ----------
  // s: {tipo:'lavoro'|'auto'|'tel'|'vitto'|'altro', perc (solo altro), imponibile, iva, contanti:bool, taxi:bool (taxi o NCC), bene:bool,
  //     fattura:bool (solo vitto, 80)}
  // L'IVA che non si detrae diventa costo con la stessa percentuale. Vitto e alloggio: IVA 0, costo 75% (il tetto del 2% dei
  // compensi è sull'anno, in costi()). Alberghi, ristoranti, taxi e NCC pagati in contanti: costo 0 (L. 207/2024 c. 81).
  // Beni sopra 516,46 €: ammortamento, costo 0 nella stima e avviso.
  const TIPI = { lavoro: [100, 100], auto: [40, 20], tel: [50, 80], vitto: [0, 75], taxi: [100, 100] }; // taxi: «Taxi o NCC» (04, 77)
  const SOGLIA_BENE = 516.46;
  function spesa(s) {
    const imp = R(n(s.imponibile)), iva = R(n(s.iva));
    const [pIva, pCosto] = percDi(s);
    const ivaDetr = R(iva * pIva / 100);
    const avvisi = [];
    let costo = R((imp + iva - ivaDetr) * pCosto / 100);
    if (s.contanti && (s.tipo === 'vitto' || s.tipo === 'taxi' || s.taxi)) { costo = 0; avvisi.push('contanti'); }
    if (s.bene && imp > SOGLIA_BENE) { costo = 0; avvisi.push('ammortamento'); }
    return { ivaDetr, costo, vitto: s.tipo === 'vitto' ? costo : 0, avvisi };
  }
  // somma dell'anno: il vitto conta al massimo il 2% dei compensi incassati
  function costi(spese, compensi) {
    let ivaDetr = 0, costo = 0, vitto = 0; const avvisi = new Set();
    for (const s of spese || []) { const x = spesa(s); ivaDetr += x.ivaDetr; costo += x.costo - x.vitto; vitto += x.vitto; x.avvisi.forEach(a => avvisi.add(a)); }
    const tettoVitto = R(n(compensi) * 2 / 100), vittoUsato = R(Math.min(vitto, tettoVitto));
    if (vitto > tettoVitto) avvisi.add('tettoVitto');
    return { ivaDetr: R(ivaDetr), costo: R(costo + vittoUsato), vitto: R(vitto), vittoUsato, tettoVitto, avvisi: [...avvisi] };
  }

  // ---------- 77 (O3): spese dell'attività salvate, raccolta spesePiva (03 PO-2, PO-5) ----------
  // Una voce: {id, data AAAA-MM-GG, desc (al massimo 200 caratteri), tipo, perc (solo «altro», 0-100), imponibile, iva, contanti, bene,
  // created, updatedAt}. Una voce cancellata resta solo come segno {id, deleted, updatedAt}. Una voce sbagliata si scarta (null).
  const TIPI_SPESA = ['lavoro', 'auto', 'tel', 'vitto', 'taxi', 'altro'];
  const ID_SPESA = /^[0-9A-Za-z_-]{1,40}$/;
  const dataOk = x => typeof x === 'string' && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(x);
  const impOk = x => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x < 1e7;
  const ora = x => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : 0);
  function spesaPulita(id, v) {
    if (!ID_SPESA.test(id) || !v || typeof v !== 'object' || Array.isArray(v)) return null;
    if (v.deleted) return { id, deleted: true, updatedAt: ora(v.updatedAt) };
    const desc = typeof v.desc === 'string' ? v.desc.replace(/[\u0000-\u001f<>]/g, '').trim() : ''; // 03 O3-1: niente caratteri di controllo né < >
    if (!desc || desc.length > 200 || !dataOk(v.data) || !TIPI_SPESA.includes(v.tipo) || !impOk(v.imponibile) || !impOk(v.iva)) return null;
    if (v.tipo === 'altro' && !(typeof v.perc === 'number' && Number.isFinite(v.perc) && v.perc >= 0 && v.perc <= 100)) return null;
    return Object.assign({ id, data: v.data, desc, tipo: v.tipo }, v.tipo === 'altro' ? { perc: v.perc } : {},
      { imponibile: R(v.imponibile), iva: R(v.iva), contanti: v.contanti === true, bene: v.bene === true },
      v.tipo === 'vitto' && v.fattura === true ? { fattura: true } : {}, /* 80 (03): fattura solo se === true e solo con vitto */
      { created: ora(v.created), updatedAt: ora(v.updatedAt) });
  }
  const speseVive = S => Object.values(S || {}).filter(s => s && typeof s === 'object' && !s.deleted && dataOk(s.data));
  // i 3 mesi dell'IVA (trimestre) della data iso: {y, q, da, a}
  function trimestre(iso) { const y = +String(iso).slice(0, 4), q = Math.ceil(+String(iso).slice(5, 7) / 3), p2 = m => String(m).padStart(2, '0');
    return { y, q, da: `${y}-${p2(q * 3 - 2)}-01`, a: `${y}-${p2(q * 3)}-31` }; }
  // spese con la data tra da e a (comprese), dalla più recente, e i loro totali (il tetto del vitto sui compensi dell'anno)
  function speseTra(S, da, a, compensi) {
    const L = speseVive(S).filter(s => s.data >= da && s.data <= a).sort((x, y) => (y.data > x.data) - (y.data < x.data) || ora(y.created) - ora(x.created));
    return Object.assign({ spese: L }, costi(L, compensi));
  }
  // percentuali di una spesa: [IVA che si recupera, costo che conta]
  // 80 · M1 (04 del 26/12): vitto e alloggio con la fattura intestata alla partita IVA → IVA recuperata tutta, costo 75% del senza IVA
  const percDi = s => s.tipo === 'vitto' && s.fattura === true ? [100, 75] : s.tipo === 'altro' ? [Math.min(100, Math.max(0, n(s.perc))), Math.min(100, Math.max(0, n(s.perc)))] : (TIPI[s.tipo] || TIPI.lavoro);

  // ---------- liquidazioni IVA (04 §2, §11 punti 4-5) ----------
  // soglie (04 §2 corretto il 23/12): i versamenti periodici sotto 100 € passano al periodo dopo (D.Lgs. 1/2024 art. 9, che cambia
  // l'art. 1 c. 4 DPR 100/1998), ma quello che si è accumulato fino a novembre (mensili) o al 3° trimestre va pagato entro il 16/12;
  // il saldo annuale si versa solo sopra 10,33 €. Per i mensili la soglia di 10,33 vale per dicembre, che chiude l'anno.
  const SOGLIA_VERS = 100, SOGLIA_SALDO = 10.33, SOGLIA_ACC = 103.29, ACC = 88, INT_TRIM = 1;
  // date dell'anno y: trimestrali 16/5, 20/8, 16/11 e saldo 16/3 dell'anno dopo; mensili il 16 del mese dopo; acconto 27/12;
  // residui sotto 100 € il 16/12. Tutte spostate al primo giorno lavorativo (2026: 18/5 e 28/12; 2027: 17/5).
  function dateIva(y, per) {
    y = +y; const L = d => P().lavorativo(d), pad = x => String(x).padStart(2, '0');
    const periodi = per === 'mens'
      ? Array.from({ length: 12 }, (_, i) => i < 11 ? L(`${y}-${pad(i + 2)}-16`) : L(`${y + 1}-01-16`))
      : [L(`${y}-05-16`), L(`${y}-08-20`), L(`${y}-11-16`), L(`${y + 1}-03-16`)];
    return { periodi, residui: L(`${y}-12-16`), acconto: L(`${y}-12-27`), dichiarazione: L(`${y + 1}-04-30`) };
  }
  // periodo di una data: trimestre 1-4 o mese 1-12
  const periodoDi = (iso, per) => { const m = +String(iso).slice(5, 7); return per === 'mens' ? m : Math.ceil(m / 3); };
  // d: {y, per:'trim'|'mens', fatture:[{data, ivaDebito}], spese:[{data, ivaDetr}], credPrec, acconto (versato a dicembre)}
  // Per ogni periodo: debito − detraibile + resto del periodo prima (credito o importo sotto 100 €). I trimestrali pagano l'1% su
  // quanto versano (sull'acconto no: l'1% del saldo annuale si calcola dopo averlo tolto, 04 del 23/12). L'acconto di dicembre si
  // toglie dall'ultimo periodo (saldo annuale dei trimestrali, dicembre dei mensili).
  function liquidazioni(d) {
    const y = +d.y, per = d.per === 'mens' ? 'mens' : 'trim', N = per === 'mens' ? 12 : 4, D = dateIva(y, per);
    const deb = Array(N).fill(0), det = Array(N).fill(0);
    for (const f of d.fatture || []) if (String(f.data).slice(0, 4) === String(y)) deb[periodoDi(f.data, per) - 1] += n(f.ivaDebito);
    for (const s of d.spese || []) if (String(s.data).slice(0, 4) === String(y)) det[periodoDi(s.data, per) - 1] += n(s.ivaDetr);
    const conInt = x => per === 'trim' ? R(x * INT_TRIM / 100) : 0;
    let resto = -R(n(d.credPrec)), residui = null; const out = [];
    for (let i = 0; i < N; i++) {
      const ultimo = i === N - 1;
      if (ultimo && resto > 0) { // residui sotto 100 € accumulati: entro il 16/12
        const interessi = conInt(resto); residui = { saldo: resto, interessi, versa: R(resto + interessi), data: D.residui }; resto = 0;
      }
      let saldo = R(deb[i] - det[i] + resto);
      if (ultimo) saldo = R(saldo - n(d.acconto));
      let versa = 0, interessi = 0, rimandato = 0;
      if (ultimo ? saldo > SOGLIA_SALDO : saldo >= SOGLIA_VERS) { interessi = conInt(saldo); versa = R(saldo + interessi); resto = 0; }
      else if (saldo > 0) { rimandato = ultimo ? 0 : saldo; resto = ultimo ? 0 : saldo; }
      else resto = saldo;
      // mensili: dicembre sotto i 100 € non si paga il 16/1 ma con il saldo annuale, il 16/3 (04 del 23/12, ⚠ ricavato dalla regola)
      const data = ultimo && per === 'mens' && versa > 0 && saldo < SOGLIA_VERS ? P().lavorativo(`${y + 1}-03-16`) : D.periodi[i];
      out.push({ n: i + 1, debito: R(deb[i]), detraibile: R(det[i]), saldo, interessi, versa, rimandato, data });
    }
    const ultimo = out[N - 1];
    return {
      per, periodi: out, residui, totale: R(out.reduce((a, p) => a + p.versa, 0) + (residui ? residui.versa : 0)), creditoFinale: resto < 0 ? R(-resto) : 0,
      // base dell'acconto dell'anno dopo: il debito del saldo annuale senza l'1% e prima di togliere l'acconto (04 §11 punto 4)
      baseAcconto: R(Math.max(0, ultimo.saldo + n(d.acconto)))
    };
  }
  // acconto IVA di dicembre col metodo storico: 88% della base; niente nel primo anno, se l'anno prima era forfettario, se la base
  // è a credito o zero, se l'acconto è sotto 103,29
  function accontoIva({ base, primoAnno, regPrec }) {
    if (primoAnno || regPrec === 'forf') return 0;
    const a = R(Math.max(0, n(base)) * ACC / 100);
    return a < SOGLIA_ACC ? 0 : a;
  }

  // ---------- IRPEF (04 §4) ----------
  // detrazione per lavoro autonomo (art. 13 c. 5 TUIR), rapporto troncato alla 4ª cifra (c. 6, 04 del 23/12), + 50 € con reddito
  // complessivo tra 11.000 e 17.000 (c. 5-ter, ⚠ 04)
  const tronca4 = x => Math.floor(x * 1e4 + 1e-9) / 1e4;
  function detrAutonomi(Rc) {
    Rc = Math.max(0, n(Rc)); let d;
    if (Rc <= 5500) d = 1265; else if (Rc <= 28000) d = 500 + 765 * tronca4((28000 - Rc) / 22500); else if (Rc <= 50000) d = 500 * tronca4((50000 - Rc) / 22000); else d = 0;
    if (Rc > 11000 && Rc <= 17000) d += 50;
    return R(d);
  }
  function irpefLorda(Rc, y) { let t = 0, prev = 0; for (const [lim, al] of g.PenCalc.valori(y).scaglioni) { if (Rc > prev) t += (Math.min(Rc, lim) - prev) * al / 100; prev = lim; } return R(t); }

  // ---------- stima dell'anno y (04 §4-§7, caso di prova §9) ----------
  // d: {y, compensi (incassati, senza IVA), costo (deducibile, da costi()), altriRedditi, detrAltra (detrazione di lavoro dipendente o
  //     pensione dello stesso anno: se ce n'è una si prende solo la più alta), contribVersati (versati nell'anno, si deducono),
  //     prev:'gs'|'cassa', altraPrev, cassa (contributi alla cassa scritti), ritenute (subite nell'anno), primoAnno}
  function stima(d) {
    const y = +d.y;
    const redditoLav = R(n(d.compensi) - n(d.costo));
    const contributi = d.prev === 'gs' ? P().contributi({ reddito: Math.max(0, redditoLav), prev: 'gs', altraPrev: d.altraPrev, y }).totale : R(n(d.cassa));
    const complessivo = R(Math.max(0, redditoLav + n(d.altriRedditi) - n(d.contribVersati)));
    const lorda = irpefLorda(complessivo, y);
    // 79 (04 del 26/12): la detrazione si calcola sul reddito complessivo, PRIMA dei contributi (oneri dell'art. 10, che servono solo
    // per l'imponibile su cui si fa l'IRPEF lorda)
    const detrAut = detrAutonomi(Math.max(0, redditoLav + n(d.altriRedditi))), detrAltra = R(n(d.detrAltra));
    const detrazione = Math.max(detrAut, detrAltra), usata = detrAut >= detrAltra && detrAut > 0 ? 'aut' : detrAltra > 0 ? 'altra' : '';
    const netta = R(Math.max(0, lorda - detrazione));
    const saldo = R(netta - n(d.ritenute));
    // acconti per l'anno dopo: IRPEF 100% dell'imposta netta meno ritenute (rate 50/50 ⚠ ISA), Gestione separata 80% in 40 + 40
    const accIrpef = P().accontiImposta(Math.max(0, saldo)).map(a => ({ n: a.n, importo: a.importo }));
    const r40 = d.prev === 'gs' ? R(contributi * 0.4) : 0;
    const accInps = r40 ? [{ n: 1, importo: r40 }, { n: 2, importo: r40 }] : [];
    const D = P().dateImposta(y + 1);
    return {
      y, redditoLav, contributi, complessivo, lorda, detrAut, detrazione, usata, netta, ritenute: R(n(d.ritenute)),
      saldo: Math.max(0, saldo), credito: saldo < 0 ? R(-saldo) : 0, accIrpef, accInps,
      date: { saldo: D.saldo, secondo: D.secondo },
      irap: false // le persone fisiche non la pagano dal 2022 (L. 234/2021): la schermata lo scrive
    };
  }

  // ---------- 78 · O4: l'anno intero dell'ordinario (prototipo di 02 approvato da Ste il 23/12; regole 04 §2, §4-§7, §11) ----------
  // x = {y, oggi, per:'tri'|'mens', fatture:[{data, ivaDebito}] (le note di credito con ivaDebito negativa), spese (voci vive di spesePiva),
  //      compensi (entrati, senza IVA né bollo), ritenute (trattenute dai clienti nell'anno), prev:'gs'|'cassa', altraPrev, cassa,
  //      versati (contributi pagati nell'anno, null = stima), impPrec (IRPEF dell'anno prima meno detrazioni e ritenute, base degli
  //      acconti), redPrec (reddito dell'attività dell'anno prima, per gli acconti INPS), ivaPrec (IVA a debito del saldo annuale
  //      dell'anno prima, base dell'acconto di dicembre), regPrec ('forf' se l'anno prima era forfettario), primoAnno, add (% delle addizionali), spunte {chiave: true},
  //      prima (annoOrd dell'anno prima, o null: serve quando mancano i dati scritti)}
  // Chiavi dei segni «Pagato» (piva.s<anno>): iva1…iva4 (o iva1…iva12), ivaacc, ivares, oi1, oi2, oiu (IRPEF), oc1, oc2 (INPS), osaldo
  // (saldo dell'anno, pagato l'anno dopo), odich (dichiarazione IVA mandata). Diverse da quelle del forfettario: cambiare regime non le confonde.
  const scritto = v => v != null && v !== '' && isFinite(+v);
  const NOMI_MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  function annoOrd(x) {
    const y = +x.y, sp = x.spunte || {}, prima = x.prima || null, per = x.per === 'mens' ? 'mens' : 'trim', gs = x.prev === 'gs';
    const S0 = speseTra(x.spese || [], `${y}-01-01`, `${y}-12-31`, n(x.compensi));
    // IVA: acconto di dicembre (metodo storico) dalla base scritta o dall'anno prima nell'app; liquidazioni con il credito dell'anno prima
    const baseAcc = scritto(x.ivaPrec) ? +x.ivaPrec : prima ? prima.iva.baseAcconto : 0;
    const accIva = accontoIva({ base: baseAcc, primoAnno: !!x.primoAnno, regPrec: x.regPrec }); // 04 (rev. 78): forfettario l'anno prima → 0
    const L = liquidazioni({ y, per, fatture: x.fatture || [], spese: S0.spese.map(s => ({ data: s.data, ivaDetr: spesa(s).ivaDetr })),
      credPrec: prima ? prima.iva.creditoFinale : 0, acconto: accIva });
    const DI = dateIva(y, per), N = L.periodi.length, righeIva = [];
    for (const p of L.periodi) {
      const ultimo = p.n === N;
      if (ultimo && accIva > 0) righeIva.push({ k: 'ivaacc', tipo: 'acc', titolo: 'Acconto di dicembre', importo: accIva, data: DI.acconto, base: baseAcc });
      if (ultimo && L.residui) righeIva.push({ k: 'ivares', tipo: 'res', titolo: 'IVA rimasta sotto 100 €', importo: L.residui.versa, data: L.residui.data });
      righeIva.push({ k: 'iva' + p.n, tipo: ultimo ? 'saldo' : 'per', n: p.n, titolo: per === 'mens' ? NOMI_MESI[p.n - 1][0].toUpperCase() + NOMI_MESI[p.n - 1].slice(1) + (ultimo ? ' e saldo' : '') : `${p.n}° trimestre${ultimo ? ' e saldo' : ''}`,
        importo: p.versa, data: p.data, rimandato: p.rimandato, credito: p.saldo < 0 ? R(-p.saldo) : 0, conAcconto: ultimo && accIva > 0 });
    }
    for (const r of righeIva) r.pagato = r.importo > 0 && !!sp[r.k];
    const debito = R(L.periodi.reduce((a, p) => a + p.debito, 0)), detraibile = R(L.periodi.reduce((a, p) => a + p.detraibile, 0));
    const totIva = R(L.totale + accIva), ivaPagata = R(righeIva.filter(r => r.pagato).reduce((a, r) => a + r.importo, 0));
    const daVersare = righeIva.filter(r => r.importo > 0 && !r.pagato), prossimo = daVersare.slice().sort((a, b) => a.data.localeCompare(b.data))[0] || null;
    const iva = { per, righe: righeIva, debito, detraibile, interessi: R(L.periodi.reduce((a, p) => a + p.interessi, 0) + (L.residui ? L.residui.interessi : 0)),
      totale: totIva, pagata: ivaPagata, ancora: R(totIva - ivaPagata), prossimo, creditoFinale: L.creditoFinale, baseAcconto: L.baseAcconto, acconto: accIva };
    // contributi pagati nell'anno: quelli scritti; se no, come i contributi di un anno (dell'anno prima, o dal reddito dell'anno prima)
    let versati = 0, versatiStima = false;
    if (!x.primoAnno) {
      if (scritto(x.versati)) versati = +x.versati;
      else if (gs) { const c = prima && prima.compensi > 0 ? prima.contributi : scritto(x.redPrec) ? P().contributi({ reddito: +x.redPrec, prev: 'gs', altraPrev: x.altraPrev, y: y - 1 }).totale : 0; versati = c; versatiStima = c > 0; }
      else if (scritto(x.cassa)) { versati = +x.cassa; versatiStima = true; }
    }
    const T = stima({ y, compensi: x.compensi, costo: S0.costo, prev: gs ? 'gs' : 'cassa', altraPrev: x.altraPrev, cassa: x.cassa, contribVersati: versati, ritenute: x.ritenute });
    // 79 · A1 (04 del 26/12): con stipendio, pensione o NASpI nello stesso anno una sola IRPEF su tutti i redditi (modello Redditi):
    // il conto del 730 dell'app (StipCalc.stima730, x.altri = dati di raccolta730) con il reddito della P.IVA, i contributi versati e le
    // ritenute delle fatture. Il risultato («Differenza») comprende la parte dello stipendio: niente 730 per quell'anno
    const A7 = x.altri, conAltri = !!(A7 && ((A7.lavori || []).some(l => +l.R > 0 || (l.cu && +l.cu.R > 0)) || (A7.pensione && +A7.pensione.R > 0) || (A7.naspi && +A7.naspi.R > 0)));
    const U = conAltri && g.StipCalc ? g.StipCalc.stima730(Object.assign({}, A7, { y, piva: { R: T.redditoLav, contrib: x.primoAnno ? 0 : versati, rit: n(x.ritenute) } })) : null;
    const baseAdd = U ? (U.netta > 0 ? U.senzaAdd : 0) : T.netta > 0 ? T.complessivo : 0, addP = Math.max(0, n(x.add));
    const add = R(baseAdd * addP / 100);
    // 80 · M2 (04 del 26/12): l'addizionale comunale (dentro «add») ha un acconto del 30% a giugno dell'anno dopo, con il saldo.
    // La % comunale è quella scritta («di cui comunale», 0-3,33), se no lo 0,8%; mai più della % di tutte e due
    const comP = Math.min(addP, x.addCom != null && Number.isFinite(+x.addCom) && +x.addCom >= 0 ? +x.addCom : 0.8), comunale = R(baseAdd * comP / 100);
    // acconti pagati nell'anno: dai dati scritti dell'anno prima, se no dalla stima dell'anno prima nell'app
    const D = P().dateImposta(y), acconti = []; let mancano = false;
    if (!x.primoAnno) {
      const AI = scritto(x.impPrec) ? P().accontiImposta(+x.impPrec) : prima && prima.compensi > 0 ? prima.dopoIrpef : null;
      const AC = !gs ? [] : scritto(x.redPrec) ? (r => r ? [r, r] : [])(R(P().contributi({ reddito: +x.redPrec, prev: 'gs', altraPrev: x.altraPrev, y: y - 1 }).totale * 0.4)) : prima && prima.compensi > 0 ? prima.dopoInps : null;
      if (AI == null || AC == null) mancano = true;
      for (const a of AI || []) acconti.push({ k: 'oi' + a.n, tipo: 'irpef', titolo: a.n === 'u' ? 'IRPEF · acconto unico' : `IRPEF · ${a.n}° acconto`, importo: a.importo, data: a.n === 1 ? D.saldo : D.secondo });
      (AC || []).forEach((v, i) => acconti.push({ k: 'oc' + (i + 1), tipo: 'inps', titolo: `INPS · ${i + 1}° acconto`, importo: v, data: i ? D.secondo : D.saldo }));
      // 80 · M2: acconto della comunale pagato a giugno, il 30% della comunale dell'anno prima (dalla stima dell'anno prima nell'app;
      // con i soli dati scritti dal reddito dell'anno prima, ⚠ stima)
      // 80 · M2 (04): senza l'anno prima nell'app, base = reddito scritto meno i contributi (stimati sul reddito scritto, come i versati)
      const contrPrec = !scritto(x.redPrec) ? 0 : gs ? P().contributi({ reddito: Math.max(0, +x.redPrec), prev: 'gs', altraPrev: x.altraPrev, y: y - 1 }).totale : scritto(x.cassa) ? +x.cassa : 0;
      const accCom = prima && prima.compensi > 0 ? prima.dopoCom : scritto(x.redPrec) ? R(Math.max(0, +x.redPrec - contrPrec) * comP / 100 * 0.3) : 0;
      if (accCom > 0) acconti.push({ k: 'oac', tipo: 'add', titolo: 'Addizionale comunale · acconto', importo: accCom, data: D.saldo, com: y - 1 });
      for (const a of acconti) a.pagato = !!sp[a.k];
    }
    const giaPagati = R(acconti.filter(a => a.pagato).reduce((t, a) => t + a.importo, 0));
    const ced = U ? R(U.calcolato.ced) : 0; // 79: la cedolare secca dell'affitto, che senza 730 si paga qui
    const irpefSaldo = U ? R(U.calcolato.irpef) : R(T.netta - T.ritenute), dovuto = R(irpefSaldo + add + ced + (gs ? T.contributi : 0));
    const saldoPagato = !!sp.osaldo;
    const ancora0 = R(dovuto - giaPagati), tuttiAcconti = R(acconti.reduce((t, a) => t + a.importo, 0));
    const saldo = R(Math.max(0, dovuto - tuttiAcconti)), credito = R(Math.max(0, tuttiAcconti - dovuto)); // il saldo dell'anno si paga l'anno dopo con il 1° acconto
    const ancora = R(ancora0 - (saldoPagato ? saldo : 0)); // segno «osaldo»: il saldo pagato (Scadenze dell'anno dopo)
    // acconti per l'anno dopo: IRPEF 100% (rate 50/50 ⚠ ISA), Gestione separata 40% + 40%
    const D1 = P().dateImposta(y + 1), dopoIrpef = P().accontiImposta(Math.max(0, U ? U.baseAcc : irpefSaldo)), r40 = gs ? R(T.contributi * 0.4) : 0, dopoInps = r40 ? [r40, r40] : [];
    const dopo = dopoIrpef.map(a => ({ k: 'oi' + a.n, tipo: 'irpef', titolo: a.n === 'u' ? 'IRPEF · acconto unico' : `IRPEF · ${a.n}° acconto`, importo: a.importo, data: a.n === 1 ? D1.saldo : D1.secondo }))
      .concat(dopoInps.map((v, i) => ({ k: 'oc' + (i + 1), tipo: 'inps', titolo: `INPS · ${i + 1}° acconto`, importo: v, data: i ? D1.secondo : D1.saldo, perc: 40 })));
    const dopoCom = R(comunale * 0.3); // 80 · M2
    if (dopoCom > 0) dopo.push({ k: 'oac', tipo: 'add', titolo: 'Addizionale comunale · acconto', importo: dopoCom, data: D1.saldo, com: y });
    const totDopo = R(dopo.reduce((t, a) => t + a.importo, 0));
    return {
      y, ord: true, compensi: R(n(x.compensi)), costo: S0.costo, spese: S0, redditoLav: T.redditoLav, contributi: gs ? T.contributi : 0, cassa: gs ? 0 : R(n(x.cassa)),
      versati: R(versati), versatiStima, complessivo: T.complessivo, lorda: T.lorda, detrAut: T.detrAut, detrazione: T.detrazione, netta: T.netta, ritenute: T.ritenute,
      add, addPerc: n(x.add), comunale, comPerc: comP, dopoCom, dovuto, acconti, giaPagati, ancora, saldo, credito, saldoPagato, mancano, primoAnno: !!x.primoAnno, dopo, dopoIrpef, dopoInps, totDopo,
      date: { saldo: D1.saldo, secondo: D1.secondo, proroghe: D1.proroghe }, iva, conIva: R(Math.max(0, ancora) + iva.ancora),
      unico: U ? unicoDi(U, T, A7, n(x.ritenute), ced) : null
    };
  }

  // 79: le righe del conto unico per la schermata (testi di 02 del 26/12). detrLav = la detrazione per lavoro (una sola, più l'ulteriore
  // detrazione dei dipendenti); altre = familiari, spese e bonus casa; bonus = cuneo e integrativo dati in busta che non spettano più
  function unicoDi(U, T, A7, ritPiva, ced) {
    const d = U.detrazioni, detrLav = R(d.c1 + d.c3 + d.c5 + d.c5b + d.ult), altre = R(Math.max(0, U.lorda - detrLav - U.netta));
    const lav = R((A7.lavori || []).reduce((a, l) => a + (l.cu && +l.cu.R > 0 ? +l.cu.R : +l.R || 0), 0)), pen = A7.pensione ? R(+A7.pensione.R || 0) : 0, naspi = A7.naspi ? R(+A7.naspi.R || 0) : 0;
    const bonus = R((U.cuneo.ricevuto - U.cuneo.spetta) + (U.ti.ricevuto - U.ti.spetta));
    return { piva: T.redditoLav, lav, pen, naspi, altri: R(U.R - T.redditoLav - lav - pen - naspi), imponibile: U.imponibile, lorda: U.lorda, detrLav, usata: U.piva ? U.piva.usata : '', altre,
      netta: U.netta, ritenute: R(ritPiva + (+(A7.progetti || {}).rit || 0)), tratt: U.irpefTratt, bonus, ced, irpef: R(U.calcolato.irpef), base: U.baseAcc };
  }

  g.PivaOrdCalc = { ALIQ, fattura, TIPI, SOGLIA_BENE, TIPI_SPESA, spesa, costi, spesaPulita, speseVive, trimestre, speseTra, percDi, dateIva, periodoDi, liquidazioni, accontoIva, detrAutonomi, irpefLorda, stima, annoOrd };
})(window);
