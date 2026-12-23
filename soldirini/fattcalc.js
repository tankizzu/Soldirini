'use strict';
// ================= P2a Partita IVA (v26) · calcoli e controlli delle fatture, senza schermate =================
// Regole: consegne/04-piva-p2-regole-t93.md (casi F1-F4, F2b, F3b, F4b, F8, N1-N4, N2b, D1-D4, P1-P3); specifica unica §2.3-§2.7;
// controlli dei dati: consegne/03-piva-p2-t93.md (F2, F8). Funzioni pure: niente DOM, niente dati dell'app.
(function (g) {
  const r2 = n => { const x = +n || 0; return Math.sign(x) * Math.round(+(Math.abs(x) * 100).toPrecision(12)) / 100; };
  const cent = n => Math.round(+(r2(n) * 100).toPrecision(12));
  const SOGLIA_BOLLO = 7747, BOLLO = 2, RIVALSA = 4; // centesimi: bollo oltre 77,47 € (stretto); rivalsa INPS 4%

  // ---------- totali (04 §1.1, R-ARR: ogni riga arrotondata al centesimo, rivalsa una volta sul compenso) ----------
  // regole = {rivalsa: bool, bollo: bool (a carico del cliente)}; prev = 'gs'|'art'|'com'|'cassa'; pf = pro-forma
  function importoRiga(r) { return r2((+r.q || 0) * (+r.prezzo || 0)); }
  // Ordinario (O2, regole.regime 'ord'): IVA, ritenuta del 20% su compenso + rivalsa, cliente pubblico (split) e inversione contabile
  // come PivaOrdCalc.fattura (04 §1, §6); il bollo solo sulle fatture senza IVA sopra 77,47 (mai con IVA, reverse o split, 04 del
  // 23/12). In più: iva, aliq, ivaDebito, ritenuta, ricevuto (= quello che arriva in banca, lo usa Fatture.incasso).
  const ALIQ_ORD = [22, 10, 5, 4];
  // aliq 0 senza esente né inversione = «Senza IVA» scelto senza il perché (solo in bozza: prima del documento si chiede)
  function regoleOrd(R) {
    const I = R && typeof R.iva === 'object' && R.iva ? R.iva : {};
    const esente = I.esente === 'n18' || I.esente === 'n20' ? I.esente : '', reverse = !esente && I.reverse === true;
    return { aliq: esente || reverse ? 0 : ALIQ_ORD.includes(+I.aliq) || +I.aliq === 0 ? +I.aliq : 22, esente, split: !esente && !reverse && I.split === true, reverse };
  }
  function totaliOrd(righe, regole, prev, pf) {
    const compenso = r2((righe || []).reduce((a, r) => a + importoRiga(r), 0));
    const rivalsa = prev === 'gs' && !!regole.rivalsa ? r2(compenso * RIVALSA / 100) : 0, imponibile = r2(compenso + rivalsa);
    const I = regoleOrd(regole), iva = r2(imponibile * I.aliq / 100);
    const dovuto = !!I.esente && cent(imponibile) > SOGLIA_BOLLO, bollo = dovuto && !!regole.bollo ? BOLLO : 0;
    // 04 (come per la 52): il bollo riaddebitato al cliente entra nella base della ritenuta; la rivalsa INPS 4% sì (il contributo integrativo delle casse no: oggi con la cassa non c'è rivalsa)
    const ritenuta = regole.ritenuta ? r2((imponibile + bollo) * 20 / 100) : 0, totale = r2(imponibile + iva + bollo);
    const ricevuto = r2(totale - ritenuta - (I.split ? iva : 0));
    return { compenso, rivalsa, imponibile, aliq: I.aliq, iva, ivaDebito: I.split || I.reverse ? 0 : iva, bollo, totale, ritenuta, ricevuto, daIncassare: ricevuto,
      bolloDaVersare: dovuto && !pf ? BOLLO : 0, bolloDovuto: dovuto };
  }
  function totali(righe, regole, prev, pf) {
    if (regole && regole.regime === 'ord') return totaliOrd(righe, regole, prev, pf);
    const compenso = r2((righe || []).reduce((a, r) => a + importoRiga(r), 0));
    const conRivalsa = prev === 'gs' && !!(regole && regole.rivalsa);
    const rivalsa = conRivalsa ? r2(compenso * RIVALSA / 100) : 0;
    const imponibile = r2(compenso + rivalsa);
    const dovuto = cent(imponibile) > SOGLIA_BOLLO;
    const alCliente = dovuto && !!(regole && regole.bollo);
    const bollo = alCliente ? BOLLO : 0;
    const totale = r2(imponibile + bollo);
    // il pro-forma non è una fattura: il bollo (se la fattura lo avrà) è solo una riga «sarà sulla fattura», niente bolli da versare
    return { compenso, rivalsa, imponibile, bollo, totale, daIncassare: totale, bolloDaVersare: dovuto && !pf ? BOLLO : 0, bolloDovuto: dovuto, ritenuta: 0 };
  }

  // ---------- date ----------
  const dataValida = d => { if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false; const [y, m, x] = d.split('-').map(Number); const t = new Date(y, m - 1, x); return t.getFullYear() === y && t.getMonth() === m - 1 && t.getDate() === x; };
  const pad = n => String(n).padStart(2, '0');
  const piuGiorni = (d, n) => { const [y, m, x] = d.split('-').map(Number); const t = new Date(y, m - 1, x + n); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`; };
  // T7: 12 giorni di calendario dal giorno dopo il pagamento, senza spostare sabato e festivi (04 §1.4)
  const entro12 = d => piuGiorni(d, 12);

  // ---------- numeri (04 §1.2) ----------
  // fatture = elenco delle voci salvate {id, anno, numero, serie, data, stato, tipoDoc, deleted}
  // contano nei controlli: non pro-forma, non bozze, non cancellate (le annullate di P5 sì: il numero non si riusa)
  // P5 (04 t98 R-P5-9, R-P5-20): le note di credito hanno una serie a parte (NC per la carta); la fattura su carta è nella serie unica
  const contaNumero = f => f && !f.deleted && f.serie !== 'PF' && f.tipoDoc !== 'pro-forma' && f.tipoDoc !== 'nota-credito' && f.stato !== 'bozza' && Number.isInteger(+f.numero) && +f.numero > 0;
  // P3 (03 t95 §C.1): il numero di una fattura fatta altrove è un testo («FPR 13/2026»); il doppione si confronta sul testo
  // in maiuscolo senza spazi, nello stesso anno, tra i documenti che non sono pro-forma (copie di cortesia e fatture allegate)
  const chiaveNum = f => String((f && (f.numTesto || f.numero)) ?? '').toUpperCase().replace(/\s+/g, '');
  const contaDoc = f => f && !f.deleted && f.serie !== 'PF' && f.tipoDoc !== 'pro-forma' && f.tipoDoc !== 'nota-credito' && f.stato !== 'bozza' && chiaveNum(f) !== '' && chiaveNum(f) !== '0';
  function numeriAnno(fatture, anno, salvo) { return fatture.filter(f => contaNumero(f) && +f.anno === +anno && f.id !== salvo); }
  // numero proposto: l'ultimo salvato nell'anno + 1, oppure 1
  function prossimoNumero(fatture, anno) { const L = numeriAnno(fatture, anno); return L.length ? Math.max(...L.map(f => +f.numero)) + 1 : 1; }
  // serie PF: non si riusa mai, nemmeno di un pro-forma eliminato
  function prossimoPF(fatture, anno) { const L = fatture.filter(f => f && (f.serie === 'PF' || f.tipoDoc === 'pro-forma') && +f.anno === +anno && Number.isInteger(+f.numero) && +f.numero > 0); return L.length ? Math.max(...L.map(f => +f.numero)) + 1 : 1; }
  // controllo di una copia di cortesia: {doppione: voce già salvata | null, manca: [numeri], indietro: {a, dataA} | null, futuro: bool}
  function controlla(fatture, x, oggi) {
    const L = numeriAnno(fatture, x.anno, x.id), n = +x.numero, k = chiaveNum(x);
    const doppione = fatture.find(f => contaDoc(f) && +f.anno === +x.anno && f.id !== x.id && chiaveNum(f) === k) || null;
    const sotto = L.filter(f => +f.numero < n).sort((a, b) => b.numero - a.numero);
    const manca = []; if (sotto.length) for (let k = +sotto[0].numero + 1; k < n && manca.length < 50; k++) manca.push(k);
    const prima = sotto[0];
    const indietro = prima && dataValida(prima.data) && dataValida(x.data) && x.data < prima.data ? { a: +prima.numero, dataA: prima.data } : null;
    return { doppione, manca, indietro, futuro: dataValida(x.data) && x.data > oggi };
  }
  // numeri che mancano nell'anno, tra il più piccolo e il più grande salvati (avviso sopra la lista, 02 §3)
  function buchi(fatture, anno) {
    const S = new Set(numeriAnno(fatture, anno).map(f => +f.numero)); if (S.size < 2) return [];
    const v = [...S], a = Math.min(...v), b = Math.max(...v), out = [];
    for (let k = a + 1; k < b && out.length < 50; k++) if (!S.has(k)) out.push(k);
    return out;
  }
  // 02 B1 (P3): i numeri che mancano in un anno come intervalli [da, a] e quanti sono in tutto (dai numeri presenti ordinati, senza scorrere i numeri uno a uno)
  function mancanti(fatture, anno) {
    const v = [...new Set(numeriAnno(fatture, anno).map(f => +f.numero))].sort((a, b) => a - b), iv = []; let tot = 0;
    for (let i = 1; i < v.length; i++) if (v[i] - v[i - 1] > 1) { iv.push([v[i - 1] + 1, v[i] - 1]); tot += v[i] - v[i - 1] - 1; }
    return { tot, iv };
  }

  // ---------- P5 · note di credito (04 t98 R-P5-5…9) ----------
  // note su carta: serie NC n/anno, proposta e controllata come le fatture ma a parte; note delle copie e degli allegati: numero
  // del programma (testo), solo il controllo del doppione nello stesso anno
  const contaNC = f => f && !f.deleted && f.tipoDoc === 'nota-credito' && f.serie === 'NC' && Number.isInteger(+f.numero) && +f.numero > 0;
  function prossimoNC(fatture, anno) { const L = fatture.filter(f => contaNC(f) && +f.anno === +anno); return L.length ? Math.max(...L.map(f => +f.numero)) + 1 : 1; }
  function mancantiNC(fatture, anno) {
    const v = [...new Set(fatture.filter(f => contaNC(f) && +f.anno === +anno).map(f => +f.numero))].sort((a, b) => a - b), out = [];
    for (let i = 1; i < v.length; i++) for (let k = v[i - 1] + 1; k < v[i] && out.length < 50; k++) out.push(k);
    return out;
  }
  // numero della nota già usato nello stesso anno (testo in maiuscolo senza spazi, NC compresa)
  const chiaveNota = f => (f.serie === 'NC' ? 'NC' : '') + chiaveNum(f);
  const notaDoppia = (fatture, x) => fatture.find(f => f && !f.deleted && f.tipoDoc === 'nota-credito' && f.id !== x.id && +f.anno === +x.anno && chiaveNota(f) === chiaveNota(x)) || null;
  // R-P5-12: totale se uguale a compenso + rivalsa, oppure al totale con il bollo
  const notaTotale = (fattura, importo) => { const t = fattura.totali, v = cent(Math.abs(importo)); return v === cent(t.compenso + t.rivalsa) || v === cent(t.totale); };
  // R-P5-6: bollo della nota sopra 77,47 €
  const bolloNotaDovuto = importo => cent(Math.abs(importo)) > SOGLIA_BOLLO;
  // ---------- P5 · Sistema Tessera Sanitaria (04 t98 R-P5-23): 31/01 dell'anno dopo, sabato e domenica al lunedì ----------
  function scadenzaTS(anno) { const t = new Date(+anno + 1, 0, 31), d = t.getDay(); if (d === 6) t.setDate(t.getDate() + 2); else if (d === 0) t.setDate(t.getDate() + 1); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`; }

  // ---------- controlli dei dati (03 F2, F8): mai indovinare ----------
  // testo senza caratteri di controllo né quelli che girano il testo (come veloce.js), spazi uniti, al massimo n caratteri
  const testo = (t, n) => String(t ?? '').replace(/[\u0000-\u001f\u007f-\u009f؜​-‏‪-‮⁦-⁩﻿]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
  // partita IVA italiana: 11 cifre con la cifra di controllo (algoritmo di Luhn come l'Agenzia delle Entrate)
  function pivaOk(s) {
    s = String(s ?? '').replace(/\s/g, ''); if (!/^\d{11}$/.test(s) || /^0{11}$/.test(s)) return false;
    let t = 0; for (let i = 0; i < 10; i++) { let c = +s[i]; if (i % 2) { c *= 2; if (c > 9) c -= 9; } t += c; }
    return (10 - t % 10) % 10 === +s[10];
  }
  // codice fiscale: 16 caratteri con il carattere di controllo, oppure 11 cifre (enti e società)
  const DISP = { 0: 1, 1: 0, 2: 5, 3: 7, 4: 9, 5: 13, 6: 15, 7: 17, 8: 19, 9: 21, A: 1, B: 0, C: 5, D: 7, E: 9, F: 13, G: 15, H: 17, I: 19, J: 21, K: 2, L: 4, M: 18, N: 20, O: 11, P: 3, Q: 6, R: 8, S: 12, T: 14, U: 16, V: 10, W: 22, X: 25, Y: 24, Z: 23 };
  function cfOk(s) {
    s = String(s ?? '').replace(/\s/g, '').toUpperCase(); if (/^\d{11}$/.test(s)) return pivaOk(s);
    if (!/^[A-Z]{6}[0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]$/.test(s)) return false;
    let t = 0; for (let i = 0; i < 15; i++) { const c = s[i]; t += i % 2 ? (/\d/.test(c) ? +c : c.charCodeAt(0) - 65) : DISP[c]; }
    return String.fromCharCode(65 + t % 26) === s[15];
  }
  // IBAN: lettere e cifre, 15-34 caratteri senza spazi, controllo mod 97 (ISO 13616); per l'Italia 27 caratteri
  function ibanPulito(s) { return String(s ?? '').replace(/\s/g, '').toUpperCase(); }
  function ibanOk(s) {
    s = ibanPulito(s); if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s)) return false; if (s.startsWith('IT') && s.length !== 27) return false;
    const r = (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, c => String(c.charCodeAt(0) - 55));
    let m = 0; for (const c of r) m = (m * 10 + +c) % 97; return m === 1;
  }
  // in Impostazioni a campo chiuso: «IT60 … 1234» (03 F9)
  const ibanCorto = s => { s = ibanPulito(s); return s ? `${s.slice(0, 4)} … ${s.slice(-4)}` : ''; };
  const capOk = s => /^\d{5}$/.test(String(s ?? ''));
  const provOk = s => /^[A-Z]{2}$/.test(String(s ?? ''));
  const nazOk = s => /^[A-Z]{2}$/.test(String(s ?? ''));
  // numero e anno nei nomi dei file e dei documenti: solo cifre, lettere e «-» (03 F14)
  const numeroFile = s => String(s ?? '').replace(/[^0-9A-Za-z-]/g, '').slice(0, 20);
  // P3: per i file allegati «/», «\», spazio e «.» diventano «-» prima (03 t95 §C.1: «13/2026» → «13-2026»)
  const numeroAll = s => numeroFile(String(s ?? '').replace(/[\/\\ .]+/g, '-')).replace(/^-+|-+$/g, '');

  g.FattCalc = { r2, importoRiga, totali, regoleOrd, ALIQ_ORD, dataValida, piuGiorni, entro12, contaNumero, prossimoNumero, prossimoPF, controlla, buchi, mancanti,
    testo, pivaOk, cfOk, ibanPulito, ibanOk, ibanCorto, capOk, provOk, nazOk, numeroFile, numeroAll, chiaveNum, contaDoc, SOGLIA_BOLLO: 77.47, BOLLO,
    contaNC, prossimoNC, mancantiNC, notaDoppia, notaTotale, bolloNotaDovuto, scadenzaTS, cent };
})(window);
