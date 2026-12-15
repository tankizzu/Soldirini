'use strict';
// ================= Soldirini 46 · F4: scelte proprie delle spese e delle uscite fisse, senza schermate =================
// Le stesse regole di scelte.js (24c.20, D-180, D-190; 02 tornata 62 §2), spostate qui come funzioni pure: ricevono D().scelte e
// restituiscono risultati; niente DOM, niente D(). Le usa scelte.js nel sito e le userà l'app nativa (piano F4). Serve numeri.js prima.
// S = D().scelte = {id: {id, lista:'spese'|'fissi', nome, ico, importo, giorno, creata, updatedAt, deleted?}}
(function (g) {
  const MAX = 12, MAXL = 24; // 02 §2.2: 12 scelte per elenco, 24 lettere per nome
  // 02 §2.2: 24 icone che nell'app non hanno già un altro significato, più «•» (nessuna icona)
  const ICONE = [['•', 'Nessuna icona'], ['☕', 'Tazza'], ['🍕', 'Pizza'], ['🥐', 'Cornetto'], ['🍺', 'Birra'], ['🚌', 'Autobus'], ['🚗', 'Auto'], ['⛽', 'Benzina'], ['🐶', 'Cane'],
    ['🏋️', 'Palestra'], ['🎮', 'Giochi'], ['🎵', 'Musica'], ['📚', 'Libri'], ['💊', 'Medicine'], ['✂️', 'Parrucchiere'], ['🎁', 'Regalo'], ['🧒', 'Bambini'], ['🌳', 'Parco'],
    ['✈️', 'Viaggio'], ['🎟️', 'Biglietto'], ['👕', 'Vestiti'], ['🔧', 'Attrezzi'], ['🐾', 'Animali'], ['🧴', 'Cura della persona']];
  const LISTA = { spese: 'spese giornaliere', fissi: 'uscite fisse' };
  // leggere non crea niente (24c.18)
  const tutte = S => S && typeof S === 'object' ? Object.values(S).filter(s => s && typeof s === 'object' && typeof s.id === 'string') : [];
  const nomeOk = s => typeof s.nome === 'string' && s.nome.trim() !== '';
  const icoOk = v => ICONE.some(i => i[0] === v) ? v : '•';
  const elenco = (S, lista) => tutte(S).filter(s => s.lista === lista && !s.deleted && nomeOk(s)).sort((a, b) => (a.creata || 0) - (b.creata || 0) || String(a.id).localeCompare(String(b.id)));
  const prendi = (S, id) => { const s = (S || {})[id]; return s && typeof s === 'object' && nomeOk(s) ? s : null; };
  // categoria di una voce: [chiave, icona, nome]; null se la chiave non è di una scelta propria
  function cat(S, k, voce) {
    if (typeof k !== 'string' || !k.startsWith('sc:')) return null; const s = prendi(S, k.slice(3));
    if (s) return [k, icoOk(s.ico), s.nome.trim()];
    return [k, voce && typeof voce.catIco === 'string' ? icoOk(voce.catIco) : '•', voce && typeof voce.catNome === 'string' && voce.catNome.trim() ? voce.catNome.trim().slice(0, MAXL) : 'Altro'];
  }
  // copia di nome e icona da salvare nella voce
  function copia(S, k) { const c = cat(S, k); return c ? { catNome: c[2], catIco: c[1] } : {}; }

  // ---------- controlli dei campi della finestra «Nuova scelta» (testi di 02) ----------
  const lettere = v => [...v].length;
  // pronte = categorie pronte della lista (CATS delle spese, FCAT_PRONTE + Altro delle uscite fisse); id = scelta che si modifica (o null)
  function erroreNome(S, lista, id, v, pronte) {
    v = String(v || '').trim(); if (!v) return 'Scrivi un nome per la scelta.';
    if (lettere(v) > MAXL) return `Il nome può avere al massimo ${MAXL} lettere.`;
    const n = v.toLocaleLowerCase('it');
    const doppio = (pronte || []).some(c => String(c[2]).toLocaleLowerCase('it') === n) || elenco(S, lista).some(s => s.id !== id && s.nome.trim().toLocaleLowerCase('it') === n);
    return doppio ? 'C’è già una scelta con questo nome. Scrivine un altro.' : '';
  }
  function erroreImporto(v) { v = String(v || '').trim(); if (!v) return ''; const n = g.leggiNumero(v, true); return n > 0 ? '' : 'Scrivi un importo più grande di 0.'; }
  function erroreGiorno(lista, v) { if (lista !== 'fissi') return ''; v = String(v || '').trim(); if (!v) return ''; const n = Number(v); return Number.isInteger(n) && n >= 1 && n <= 31 ? '' : 'Scrivi il giorno di addebito (1–31).'; }
  // la voce da salvare (senza updatedAt, creata e id: li mette chi salva); null se un campo non va
  function voce(lista, nome, ico, imp, giorno) {
    const i = String(imp || '').trim(), gg = String(giorno || '').trim();
    return { lista, nome: String(nome || '').trim(), ico: icoOk(ico), importo: i ? String(Math.round(g.leggiNumero(i, true) * 100) / 100) : '', giorno: lista === 'fissi' && gg ? String(Number(gg)) : '' };
  }

  g.ScelteCalc = { MAX, MAXL, ICONE, LISTA, tutte, nomeOk, icoOk, elenco, prendi, cat, copia, lettere, erroreNome, erroreImporto, erroreGiorno, voce };
})(typeof window !== 'undefined' ? window : globalThis);
