'use strict';
// ================= Soldirini 59 · soldi in entrata dalle notifiche della banca, senza schermate =================
// Piano report/01-sviluppo-piano-entrate-banca-2026-12-19.md (scelta di Ste del 19/12: «chiede sempre», niente si somma da solo),
// condizioni EB-1…EB-9 di 03 (consegne/03-piano-entrate-banca.md). Funzioni pure: ricevono i dati e restituiscono risultati;
// niente DOM, niente D(), niente orologio. Le usano extra.js e spesebanca.js nel sito e l'app nativa (copia in src/calcoli/sito).
// Le stesse idee della scelta per i bonifici dell'estratto conto (banca.js, D-165, MB12): nome in comune, importo atteso.
(function (g) {
  const MAXN = 60;
  const TETTO = 1e6; // un'entrata più grande di un milione non è una notifica credibile: si scarta

  // EB-1: il nome di chi manda serve solo a proporre la scelta. Senza IBAN né cifre lunghe (conto, carta, codici), al massimo
  // 60 caratteri, senza caratteri di controllo né di direzione del testo (stesso elenco di nomePulito nelle app, EB-n1 di 03). Non si salva mai (EB-2): resta nella memoria della pagina.
  function chi(s) {
    let t = String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u061c\u200b-\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069\ufeff]/g, ' ');
    t = t.replace(/\b[a-z]{2}\d{2}(?:\s?[a-z0-9]){11,30}\b/gi, ' ')       // IBAN (anche a gruppi di 4)
      .replace(/[*•xX]{2,}\s?\d+/g, ' ')                                    // carte e conti mascherati: ****1234, xx 5678
      .replace(/\d(?:[\s.\-/]?\d){3,}/g, ' ');                              // 4 o più cifre di fila (anche con spazi)
    t = t.replace(/\s+/g, ' ').replace(/^[\s,.;:·\-–]+|[\s,.;:·\-–]+$/g, '').trim();
    return t.slice(0, MAXN).trim();
  }

  // stesse regole di banca.js per le parole in comune
  const VUOTE = new Set(['spa', 'srl', 'srls', 'snc', 'sas', 'coop', 'societa', 'italia', 'servizi', 'the', 'and', 'per', 'del', 'della', 'dei', 'con']);
  const parole = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !VUOTE.has(w));
  const nomeComune = (a, b) => { const B = parole(b); return parole(a).some(w => B.includes(w)); };
  const cent = v => Math.round(v * 100);
  const giorni = (a, b) => Math.round((Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10)) - Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10))) / 864e5);

  // punti di una voce attesa (stipendio, pensione, compensi o rimborsi di un progetto) per questa entrata
  // - stipendio e pensione: importo entro il 10% (almeno 1 €) di quello atteso = 3; nome in comune con il lavoro = 2;
  //   «INPS» in chi manda per la pensione = 3 (MB12 di 04 per l'estratto conto)
  // - progetti: importo uguale al centesimo = 4; nome in comune con il progetto = 2 (come i bonifici di banca.js)
  function punti(e, v) {
    const atteso = typeof v.imp === 'number' && v.imp > 0 ? v.imp : null;
    // voce 4 · assegno unico: solo lo stesso importo al centesimo; con «INPS» in chi manda vince anche sulla pensione
    if (v.tipo === 'ass') return atteso != null && cent(atteso) === cent(e.imp) ? (/\binps\b/i.test(e.chi || '') ? 7 : 4) : 0;
    if (v.tipo === 'prog') return (atteso != null && cent(atteso) === cent(e.imp) ? 4 : 0) + (nomeComune(e.chi, v.nome) ? 2 : 0);
    const vicino = atteso != null && Math.abs(e.imp - atteso) <= Math.max(1, atteso * 0.10);
    // P1 di 04: il nome da solo vale se l'importo è tra la metà e una volta e mezza dell'atteso (o se l'atteso manca):
    // un rimborso spese di 80 € dal datore o un arretrato dell'INPS non diventano lo stipendio o la pensione
    const plausibile = atteso == null || (e.imp >= atteso * 0.5 && e.imp <= atteso * 1.5);
    const nome = plausibile && (v.tipo === 'pen' ? /\binps\b/i.test(e.chi || '') : nomeComune(e.chi, v.nome));
    return (vicino ? 3 : 0) + (nome ? (v.tipo === 'pen' ? 3 : 2) : 0);
  }

  // La proposta per un'entrata (la persona sceglie sempre: niente si salva da qui).
  // e = {imp, data 'AAAA-MM-GG', chi}
  // voci = [{key, tipo 'lav'|'pen'|'prog'|'ass', t?, nome, imp (atteso) | null, ym, mp? (mese in cui si paga, EntrateCalc.mesePaga),
  //   ent: {data, importo?} | null}] (Entrate.voci fino al mese dell'entrata)
  // A parità di punti vince la voce che si paga proprio nel mese dell'entrata, poi una già da pagare, poi la più recente
  // (lo stipendio di novembre pagato il 10 dicembre non si scambia con quello di dicembre).
  // extra = [{data, importo}] (entrate extra già salvate)
  // → {scelta 'stip'|'prog'|'extra'|'no', key | null, gia: {key, data} | null, doppia: {data, importo} | null, voce | null,
  //    insieme: [{key, imp}, {key, imp}] | null (compensi + rimborsi pagati insieme), altro: {key, data, importo, voce} | null}
  function proponi(e, voci, extra) {
    const V = (Array.isArray(voci) ? voci : []).filter(v => v && typeof v.key === 'string' && ['lav', 'pen', 'prog', 'ass'].includes(v.tipo));
    const ymE = String(e && e.data || '').slice(0, 7);
    const quando = v => { const mp = typeof v.mp === 'string' ? v.mp : v.ym || ''; return mp === ymE ? 0 : mp < ymE ? 1 : 2; };
    const C = V.map(v => ({ v, p: punti(e, v), insieme: null }));
    // P3 di 04: compensi e rimborsi dello stesso progetto e mese pagati con un solo bonifico (somma al centesimo = 4 punti)
    for (const o of V) {
      const m = o.tipo === 'prog' && !o.ent && typeof o.imp === 'number' ? /^prog\|(.+)\|(\d{4}-\d{2})\|o$/.exec(o.key) : null; if (!m) continue;
      const r = V.find(x => x.key === `prog|${m[1]}|${m[2]}|r` && !x.ent && typeof x.imp === 'number' && x.imp > 0);
      if (r && cent(o.imp + r.imp) === cent(e.imp)) C.push({ v: o, p: 4 + (nomeComune(e.chi, o.nome) ? 2 : 0), insieme: [{ key: o.key, imp: o.imp }, { key: r.key, imp: r.imp }] });
    }
    const P = C.filter(x => x.p >= 2)
      .sort((a, b) => b.p - a.p || quando(a.v) - quando(b.v) || (b.v.ym || '').localeCompare(a.v.ym || '') || a.v.key.localeCompare(b.v.key));
    const fine = (x) => ({ scelta: 'no', key: x.v.key, gia: { key: x.v.key, data: x.v.ent.data }, doppia: null, voce: x.v, insieme: null, altro: null });
    const libera = P.find(x => !x.v.ent);
    // già segnata (la stessa entrata, scritta a mano o dall'estratto conto): una voce entrata con la data entro 3 giorni
    const vicine = P.filter(x => x.v.ent && typeof x.v.ent.data === 'string' && Math.abs(giorni(x.v.ent.data, e.data)) <= 3);
    // P2 di 04: «no» se è proprio la stessa (stesso importo, stesso giorno) o se non c'è una voce libera con almeno gli stessi punti;
    // altrimenti si propone la voce libera e si avvisa di quella già segnata (due mesi pagati a un giorno di distanza)
    const stessa = vicine.find(x => typeof x.v.ent.importo === 'number' && cent(x.v.ent.importo) === cent(e.imp) && giorni(x.v.ent.data, e.data) === 0);
    if (stessa) return fine(stessa);
    const presa = vicine[0];
    if (presa && (!libera || presa.p > libera.p)) return fine(presa);
    if (libera && libera.v.tipo === 'ass') return { scelta: 'extra', tipo: 'assegno', key: libera.v.key, gia: null, doppia: null, voce: libera.v, insieme: null, altro: null };
    if (libera) return { scelta: libera.v.tipo === 'prog' ? 'prog' : 'stip', key: libera.v.key, gia: null, doppia: null, voce: libera.v, insieme: libera.insieme,
      altro: presa ? { key: presa.v.key, data: presa.v.ent.data, importo: typeof presa.v.ent.importo === 'number' ? presa.v.ent.importo : null, voce: presa.v } : null };
    // entrata extra con lo stesso importo nei 2 giorni prima o dopo: forse è già scritta
    const d = (Array.isArray(extra) ? extra : []).find(x => x && typeof x.data === 'string' && typeof x.importo === 'number' && cent(x.importo) === cent(e.imp) && Math.abs(giorni(x.data, e.data)) <= 2);
    if (d) return { scelta: 'no', key: null, gia: null, doppia: { data: d.data, importo: d.importo }, voce: null, insieme: null, altro: null };
    return { scelta: 'extra', key: null, gia: null, doppia: null, voce: null, insieme: null, altro: null };
  }

  g.EntrataBancaCalc = { MAXN, TETTO, chi, parole, nomeComune, punti, proponi };
})(typeof window !== 'undefined' ? window : globalThis);
