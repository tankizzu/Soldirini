// 85 (punto 6 di 02, eccezioni di 04 del 30/12): importi e date assurdi. Vale per tutti i campi importo (inputmode="decimal")
// e per tutti i campi data e mese del sito, anche quelli disegnati dopo. Finché un campo ha un valore fuori dai limiti:
// - la pagina non riceve i suoi «input» e «change», così nessun conto e nessun salvataggio automatico lo usa;
// - un pulsante che salva, vicino al campo, non parte: compare il messaggio rosso di sempre e si va al campo (vaiAlCampo).
// Annulla, ✕ e i pulsanti chiari (.ghost) funzionano sempre, così non si resta chiusi dentro una finestra.
(function (g) {
  const MAX = 9999999.99, ANNO_MAX = 2100;
  // 04: importi che possono andare sotto zero (saldi di ore e giorni, conguagli e altre trattenute del cedolino, IRPEF del mese
  // con il conguaglio, interessi, reddito dell'attività dell'anno prima che può essere una perdita)
  const MENO = new Set(['bp-ferie', 'bp-rol', 'bp-exfest', 'bp-irpefMese', 'lvFerieR', 'lvBoIniz', 'boOre', 'tuCassaOre',
    'cd-irpef', 'cd-addReg', 'cd-addComSaldo', 'cd-addComAcconto', 'cd-altreTrattenute', 'irImp', 'pvRedPrec']);
  // 04: date che possono essere prima del 2000 (nascita, inizio del lavoro, pensione, affitto, mantenimento)
  const DAL1900 = new Set(['pf-dataNascita', 'famNato', 'lvDal', 'penDal', 'csDal', 'maDal']);
  const importo = el => el.tagName === 'INPUT' && el.getAttribute('inputmode') === 'decimal' && el.type !== 'number';
  const data = el => el.tagName === 'INPUT' && (el.type === 'date' || el.type === 'month');
  const numero = v => { // stessa lettura di itNumParse (tasse.js), ma «niente numero» resta niente
    let s = String(v ?? '').trim().replace(/[€\s\u00a0]/g, '').replace(/^[−–]/, '-'); if (!s) return null;
    if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    const n = +s; return Number.isFinite(n) ? n : null;
  };
  function errore(el) {
    if (!el || el.disabled || el.readOnly) return '';
    if (importo(el)) {
      const n = numero(el.value); if (n == null) return '';
      if (Math.abs(n) > MAX) return 'Questo importo sembra troppo grande: controlla gli zeri. Il massimo è 9.999.999,99\u00a0€.';
      if (n < 0 && !MENO.has(el.id) && el.dataset.meno == null) return 'L’importo non può essere sotto zero: scrivilo senza il meno.';
      return '';
    }
    if (data(el)) {
      const m = /^(\d{4,6})-/.exec(el.value || ''); if (!m) return '';
      const y = +m[1], min = DAL1900.has(el.id) || el.dataset.dal1900 != null ? 1900 : 2000;
      return y < min || y > ANNO_MAX ? `L’anno ${y} è troppo lontano: scegli una data tra il ${min} e il ${ANNO_MAX}.` : '';
    }
    return '';
  }
  const zona = el => el.closest('.modal,#dlg,.sheet') || el.closest('details,.card,section,form') || document.body;
  const libero = b => b.matches('.ghost,.x,.close,.chiudi,[data-chiudi],[aria-label="Chiudi"]') || /^(annulla|chiudi|indietro|✕)$/i.test((b.textContent || '').trim());
  function primoErrato(z) {
    for (const el of z.querySelectorAll('input')) { if (el.offsetParent === null && !el.closest('details:not([open])')) continue; /* nascosto: non si salva */ const t = errore(el); if (t) return [el, t]; }
    return null;
  }
  function avvisa(el, t) { if (g.toast) toast(t, 'err'); if (g.vaiAlCampo) vaiAlCampo(el); else el.focus(); }
  // i conti e i salvataggi automatici non vedono un valore fuori dai limiti
  for (const tipo of ['input', 'change']) document.addEventListener(tipo, e => {
    const el = e.target; if (!(el instanceof HTMLInputElement)) return;
    const t = errore(el); if (!t) return;
    e.stopImmediatePropagation(); if (tipo === 'change') avvisa(el, t);
  }, true);
  // il pulsante che salva non parte finché nella sua finestra c'è un campo fuori dai limiti
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button,.btn,[role="button"]'); if (!b || libero(b)) return;
    const x = primoErrato(zona(b)); if (!x) return;
    e.preventDefault(); e.stopImmediatePropagation(); avvisa(x[0], x[1]);
  }, true);
  document.addEventListener('submit', e => { const x = primoErrato(e.target); if (x) { e.preventDefault(); e.stopImmediatePropagation(); avvisa(x[0], x[1]); } }, true);
  g.Limiti = { errore, MAX, MENO, DAL1900 };
})(window);
