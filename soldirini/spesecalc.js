'use strict';
// ================= Soldirini 46 · F4: regole delle spese giornaliere, senza schermate =================
// Le stesse regole di attivita.js (D-152, D-155, 24c.12) e di veloce.js (L3-L5 di 03, doppioni di 37), spostate qui come funzioni
// pure: ricevono i dati e restituiscono risultati; niente DOM, niente D(), niente orologio (il giorno di oggi arriva come argomento).
// Le usano attivita.js e veloce.js nel sito e le userà l'app nativa (piano F4, report/01-sviluppo-piano-f4-nativa-2026-12-15.md).
// Serve numeri.js prima (Comuni, importoUscita).
(function (g) {
  const { pad, mesePrima } = g.Comuni;
  const RE_MESE = /^\d{4}-(0[1-9]|1[0-2])$/;

  // ---------- categorie pronte (attivita.js): chiave, icona, nome. «Altro» sempre ultima ----------
  const CATS = [['online', '📦', 'Online'], ['negozio', '🛍️', 'Negozio'], ['spesa', '🛒', 'Supermercato'], ['bar', '☕', 'Bar e ristoranti'], ['amici', '🍻', 'Amici e uscite'], ['trasporti', '🚗', 'Trasporti e benzina'], ['casa', '🏠', 'Casa e bollette'], ['salute', '💊', 'Salute'], ['altro', '•', 'Altro']]; // 50: Salute (piano 730, bozza 02)

  // ---------- spese valide (speseDel di attivita.js) ----------
  // SP = D().spesePers; fn = filtro. Solo voci vere, non cancellate, con la data AAAA-MM-GG; in ordine di data e di creazione
  const dataSpesa = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
  const speseDel = (SP, fn) => Object.values(SP || {}).filter(s => s && typeof s === 'object' && !s.deleted && dataSpesa(s.data) && fn(s)).sort((a, b) => (a.data + a.created).localeCompare(b.data + b.created));

  // ---------- mese in cui conta una spesa ----------
  // 24c.11 (D-152): "meseConto" (salvato dall'importazione della banca) vale solo se è il mese della data o quello prima: un valore
  // diverso (file su Drive rovinato) si ignora e conta la data. Anche mc === mese della data (24c.12): conta lì
  const meseContoDi = (data, mc) => { const m = data.slice(0, 7); return typeof mc === 'string' && RE_MESE.test(mc) && mc === mesePrima(m) ? mc : m; };
  // 24c.12 (D-155): date degli stipendi e delle pensioni segnati entrati fino a oggi. E = D().entrate; lavIds = id dei lavori (Set o elenco)
  function stipendiEntrati(E, oggi, lavIds) {
    const lid = lavIds instanceof Set ? lavIds : new Set(lavIds || []), out = [];
    for (const [k, e] of Object.entries(E || {})) {
      if (!e || typeof e !== 'object' || e.entrato !== true || typeof e.data !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(e.data) || e.data > oggi) continue;
      const p = k.split('|'); if (p[0] === 'pen' || (p[0] === 'lav' && lid.has(p[1]))) out.push(e.data);
    }
    return out;
  }
  // spese importate dalla banca prima della regola dello stipendio (origine "banca" e nessun "meseConto"): se nello stesso mese c'è
  // uno stipendio o una pensione entrati con una data dopo la spesa, la spesa conta nel mese prima. stip = stipendiEntrati(…)
  function meseSpesa(s, stip) {
    if (s.origine === 'banca' && s.meseConto === undefined) { const m = s.data.slice(0, 7); return (stip || []).some(d => d.slice(0, 7) === m && d > s.data) ? mesePrima(m) : m; }
    return meseContoDi(s.data, s.meseConto);
  }

  // ---------- spesa veloce da un link o da «Condividi» (veloce.js, requisiti L3-L5 di 03) ----------
  const TETTO = 5000, MAXN = 60;
  const valida = d => { if (!/^\d{4}-\d{2}-\d{2}$/.test(d || '')) return false; const x = new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10))); return x.toISOString().slice(0, 10) === d; };
  const annoPrima = d => `${+d.slice(0, 4) - 1}${d.slice(4)}`;
  // L3: {v} oppure {err:'tetto'|'nonvalido'}. «12,50», «12.50», «1.234,56»; «12.500» è ambiguo (migliaia o decimali?) e non si indovina
  function importo(t) {
    t = String(t ?? '').trim().replace(/^€\s*|\s*(€|eur|euro)$/i, ''); let n = null;
    if (/^\d{1,7}([.,]\d{1,2})?$/.test(t)) n = +t.replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(t)) n = +t.replace(/\./g, '').replace(',', '.');
    if (n == null || !(n > 0)) return { err: 'nonvalido' }; if (n > TETTO) return { err: 'tetto' }; return { v: Math.round(n * 100) / 100 };
  }
  // L4: solo testo, senza caratteri di controllo né quelli che invertono la direzione; al massimo 60
  const dove = t => String(t ?? '').replace(/[\u0000-\u001f\u007f-\u009f؜​-‏‪-‮⁦-⁩﻿]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAXN);
  // L5: {v} con v sempre valida; err se non valida o nel futuro (resta oggi); vecchia se oltre un anno fa. o = oggi (AAAA-MM-GG)
  function data(t, o) {
    t = String(t ?? '').trim(); if (!t) return { v: o }; let d = null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(t)) d = t; else { const m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/.exec(t); if (m) d = `${m[3]}-${pad(+m[2])}-${pad(+m[1])}`; }
    if (!d || !valida(d) || d > o) return { v: o, err: true }; return d < annoPrima(o) ? { v: d, vecchia: true } : { v: d };
  }
  // testo condiviso (es. la notifica della banca copiata): importo solo se ce n'è uno (più importi diversi = non si indovina), data, «presso …»
  function daTesto(t) {
    t = String(t || '').slice(0, 2000);
    const RD = /(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})|(\d{4}-\d{2}-\d{2})/; const md = RD.exec(t);
    const senzaDate = t.replace(new RegExp(RD.source, 'g'), ' ').replace(/\b\d{1,2}:\d{2}\b/g, ' ');
    const I = [...new Set([...senzaDate.matchAll(/(?:^|[^\d.,])(\d{1,3}(?:\.\d{3})+,\d{2}|\d{1,7}[.,]\d{2})(?![\d.,]?\d)/g)].map(m => m[1]))];
    const V = [...new Set(I.map(x => importo(x)).filter(x => x.v != null).map(x => x.v))];
    const p = /(?:presso|c\/o)\s+(.+?)(?:\s+(?:il|in data|alle|del|con|per)\b|[\n,;]|\.\s|$)/i.exec(t);
    return { spesa: V.length === 1 ? String(V[0]).replace('.', ',') : I.length ? '?' : '', dove: p ? p[1] : '', data: md ? md[0] : '' };
  }
  // grezzo = {spesa, dove, data} come arrivati; da = 'link' | 'condividi'; o = oggi
  function prepara(grezzo, da, o) {
    const i = grezzo.spesa == null || String(grezzo.spesa).trim() === '' ? { err: 'nonvalido' } : importo(grezzo.spesa), d = data(grezzo.data, o), w = dove(grezzo.dove);
    return { imp: i.v ?? null, impErr: i.err || '', dove: w, data: d.v, dataErr: d.err ? 'err' : d.vecchia ? 'vecchia' : '', da };
  }

  // ---------- doppioni (37): stessa cifra lo stesso giorno, oppure più spese dello stesso negozio che sommate fanno la cifra ----------
  // (maiuscole e spazi non contano), per una spesa già divisa per prodotti. Solo un avviso, mai un blocco. L = spese valide del giorno
  const chiave = t => String(t || '').toLowerCase().replace(/\s+/g, '');
  function doppione(imp, nome, L) {
    const c = Math.round(imp * 100), U = g.importoUscita;
    const x = (L || []).find(s => Math.round(U(s.importo) * 100) === c); if (x) return { x };
    const k = chiave(nome); if (!k) return null; const S = (L || []).filter(s => chiave(s.nota) === k);
    return S.length > 1 && Math.round(S.reduce((a, s) => a + U(s.importo), 0) * 100) === c ? { somma: S.length } : null;
  }

  // ---------- 50 · spese sanitarie da detrarre nel 730: solo la spunta «san» messa dall'utente (03 SA-1, SA-2) ----------
  // SP = D().spesePers; y = anno. Conta la data della spesa (anno solare, come il 730), non il mese in cui conta nel resoconto
  function sanitarieAnno(SP, y) {
    const L = speseDel(SP, s => s.san === true && s.data.slice(0, 4) === String(y));
    return { n: L.length, tot: Math.round(L.reduce((a, s) => a + (+s.importo > 0 ? +s.importo : 0), 0) * 100) / 100 };
  }
  g.SpeseCalc = { CATS, sanitarieAnno, RE_MESE, dataSpesa, speseDel, meseContoDi, stipendiEntrati, meseSpesa, TETTO, MAXN, valida, importo, dove, data, daTesto, prepara, chiave, doppione };
})(typeof window !== 'undefined' ? window : globalThis);
