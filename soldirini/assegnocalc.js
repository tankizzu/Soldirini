'use strict';
// ================= Soldirini · Assegno unico: regole senza schermate (voce 4, ok di Ste del 23/12/2026) =================
// Entrate che tornano ogni mese con un importo scritto dalla persona. Raccolta D().entrateFisse (sincronizzata voce per voce):
//   entrateFisse{id} = {id, tipo:'assegno', importi:[{dal:'AAAA-MM', imp}], al?:'AAAA-MM', created, updatedAt, deleted?}
//   L'assegno è uno solo: id fisso 'assegno', così due telefoni non lo raddoppiano. Altri tipi (mantenimento, voce 9) possono avere
//   più voci e campi loro: qui si leggono a lista e i campi che non si conoscono restano come sono.
//   imp 0 = nessun importo da quel mese (la pausa tra la fine e un nuovo inizio).
// Il mese arrivato è una voce normale di entrateExtra con id fisso (assegno-AAAA-MM): conta solo quando la persona tocca «È entrato»
// (D-009). Non è reddito (D.Lgs. 230/2021): tasse, CU, soglie e 730 non leggono né entrateFisse né entrateExtra.
// Funzioni pure: niente pagina, niente dati dell'app, niente orologio. Le usa assegno.js nel sito e l'app nativa.
(function (g) {
  const ID = 'assegno', RE_YM = /^\d{4}-(0[1-9]|1[0-2])$/, MAX = 1e6;
  const ymOk = x => typeof x === 'string' && RE_YM.test(x);
  const impOk = v => typeof v === 'number' && isFinite(v) && v >= 0 && v < MAX;
  const r2 = v => Math.round((v + Number.EPSILON) * 100) / 100;
  const dopo = ym => { const y = +ym.slice(0, 4), m = +ym.slice(5); return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`; };
  const puliti = L => (Array.isArray(L) ? L : []).filter(x => x && typeof x === 'object' && ymOk(x.dal) && impOk(x.imp)).map(x => ({ dal: x.dal, imp: r2(x.imp) })).sort((a, b) => (a.dal < b.dal ? -1 : a.dal > b.dal ? 1 : 0));

  // voci vive e leggibili (i dati di Drive non sono fidati): [{id, tipo, importi in ordine, al}]
  function voci(EF, tipo) {
    const out = [];
    for (const [id, x] of Object.entries(EF && typeof EF === 'object' ? EF : {})) {
      if (!x || typeof x !== 'object' || x.deleted || typeof x.tipo !== 'string' || (tipo && x.tipo !== tipo)) continue;
      if (x.tipo === 'assegno' && id !== ID) continue; // uno solo
      const importi = puliti(x.importi); if (!importi.length) continue;
      out.push({ id, tipo: x.tipo, importi, al: ymOk(x.al) ? x.al : null });
    }
    return out;
  }
  // l'importo che vale nel mese: {imp, dal} oppure null
  function importoNel(v, ym) {
    if (!v || !ymOk(ym) || (v.al && ym > v.al)) return null;
    let u = null; for (const x of v.importi) if (x.dal <= ym) u = x;
    return u && u.imp > 0 ? { imp: u.imp, dal: u.dal } : null;
  }
  // id della voce di entrateExtra che segna il mese come arrivato
  const idMese = (v, ym) => (v.tipo === 'assegno' ? `assegno-${ym}` : `${v.tipo}-${v.id}-${ym}`);
  const fisso = (v, id) => id.startsWith(v.tipo === 'assegno' ? 'assegno-' : `${v.tipo}-${v.id}-`);
  // l'entrata extra che copre il mese: quella con l'id del mese, oppure una scritta a mano con lo stesso tipo che conta in quel mese
  // (solo l'assegno unico, che è uno: con due mantenimenti un'entrata a mano, per esempio un arretrato, non copre nessuno dei due)
  // (extra = le entrate extra vive: [{id, tipo, mese, data, importo}])
  function arrivato(v, ym, extra) {
    const k = idMese(v, ym), L = Array.isArray(extra) ? extra : [];
    return L.find(e => e.id === k) || (v.tipo === 'assegno' && L.find(e => e.tipo === v.tipo && e.mese === ym && !fisso(v, String(e.id)))) || null;
  }
  // l'importo ancora in arrivo nel mese, oppure null (mesi futuri, già arrivati, fuori dal periodo)
  function atteso(v, ym, extra, oggiYm) {
    if (!(ym <= oggiYm) || arrivato(v, ym, extra)) return null;
    const x = importoNel(v, ym); return x ? x.imp : null;
  }
  const inArrivo = (V, ym, extra, oggiYm) => r2(V.reduce((a, v) => a + (atteso(v, ym, extra, oggiYm) || 0), 0));
  // «È entrato»: oggi per il mese in corso, l'ultimo giorno del mese per un mese passato (così conta nel suo mese)
  function dataArrivo(ym, oggi) {
    if (oggi.slice(0, 7) === ym) return oggi;
    return `${ym}-${String(new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5), 0)).getUTCDate()).padStart(2, '0')}`;
  }
  // x = la voce com'è salvata (o null): nuovo importo dal mese scelto in poi. I mesi prima restano com'erano; se l'assegno era finito
  // prima, i mesi in mezzo restano senza importo. nuova = {id, tipo} di una voce nuova che non è l'assegno unico (voce 9).
  function conImporto(x, dal, imp, ora, nuova) {
    const viva = x && typeof x === 'object' && !x.deleted, o = viva ? Object.assign({}, x) : Object.assign({ id: ID, tipo: 'assegno', created: ora }, nuova);
    const L = viva ? puliti(x.importi).filter(y => y.dal < dal) : [];
    if (viva && ymOk(x.al) && x.al < dal) { if (dopo(x.al) < dal) { for (let i = L.length - 1; i >= 0; i--) if (L[i].dal > x.al) L.splice(i, 1); L.push({ dal: dopo(x.al), imp: 0 }); } delete o.al; }
    L.push({ dal, imp: r2(imp) }); o.importi = L; o.updatedAt = ora; return o;
  }
  // l'ultimo mese (al), oppure senza fine (al vuoto)
  function conFine(x, al, ora) { const o = Object.assign({}, x, { updatedAt: ora }); if (ymOk(al)) o.al = al; else delete o.al; return o; }

  g.AssegnoCalc = { ID, ymOk, voci, importoNel, idMese, arrivato, atteso, inArrivo, dataArrivo, conImporto, conFine };
})(typeof window !== 'undefined' ? window : globalThis);
