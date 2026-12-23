'use strict';
// ================= P3 Partita IVA (v28) · lettura di un file di fattura fatto con un altro programma (XML, .xml.p7m, PDF) =================
// Regole: consegne/04-piva-p3-regole-t95.md §1 (ordine dei controlli, casi XI1-XI30d); sicurezza: consegne/03-piva-p3-t95.md
// (X1-X17, XA1-XA12). Il file NON è fidato: si legge solo sul telefono, senza rete, il testo non diventa mai HTML,
// nessun indirizzo del file si apre, niente XSLT. Funzioni senza schermate: ritornano dati puliti o il codice dell'errore
// (E1-E14 di consegne/02-piva-p3-t95.md §4). Nessun testo del file finisce nei messaggi d'errore o nella console.
(function (g) {
  const FC = () => g.FattCalc;
  const MB5 = 5 * 1024 * 1024, MAX_BODY = 50, MAX_RIGHE = 500, MAX_RIP = 20, MAX_EL = 200000;
  const TD_FATT = ['TD01', 'TD06', 'TD24'], TD_ACC = ['TD02', 'TD03'];
  const FONDI = { RT03: 'INPS', RT04: 'ENASARCO', RT05: 'ENPAM', RT06: 'previdenziali' };
  class Rifiuto extends Error { constructor(cod) { super(cod); this.cod = cod; } }

  // ---------- XA1: che file è, dai primi byte (mai dal nome o dal tipo del browser) ----------
  function tipo(b) {
    let i = 0; if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) i = 3;
    if ((b[0] === 0xff && b[1] === 0xfe) || (b[0] === 0xfe && b[1] === 0xff)) return 'xml'; // UTF-16: lo rifiuta la lettura (XA3)
    while (i < b.length && i < 4096 && (b[i] === 0x20 || b[i] === 0x09 || b[i] === 0x0a || b[i] === 0x0d)) i++;
    const s = String.fromCharCode(...b.subarray(i, i + 12));
    if (s.startsWith('%PDF-')) return 'pdf';
    if (s.startsWith('PK\u0003\u0004') || s.startsWith('PK\u0005\u0006')) return 'zip';
    if (b[i] === 0x3c) return 'xml'; // «<»
    if (b[0] === 0x30) return 'p7m';
    if (s.startsWith('-----BEGIN') || /^[A-Za-z0-9+/]{12}$/.test(s)) return 'p7m'; // base64 o PEM
    return 'altro';
  }

  // ---------- XA3: codifica. Si decodificano i byte; a DOMParser va la stringa ----------
  function decodifica(b) {
    if ((b[0] === 0xff && b[1] === 0xfe) || (b[0] === 0xfe && b[1] === 0xff)) throw new Rifiuto('E7');
    let ini = 0; if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) ini = 3;
    const testa = String.fromCharCode(...b.subarray(ini, ini + 200));
    const m = /^\s*<\?xml[^>]*?encoding\s*=\s*["']([A-Za-z0-9._-]+)["']/i.exec(testa);
    const enc = m ? m[1].toLowerCase() : 'utf-8';
    const ok = { 'utf-8': 'utf-8', utf8: 'utf-8', 'iso-8859-1': 'iso-8859-1', latin1: 'iso-8859-1', 'iso_8859-1': 'iso-8859-1', 'windows-1252': 'windows-1252', cp1252: 'windows-1252' }[enc];
    if (!ok) throw new Rifiuto('E7');
    try { return new TextDecoder(ok, { fatal: true }).decode(b.subarray(ini)); } catch (e) { throw new Rifiuto('E7'); }
  }

  // ---------- campi per nome locale, qualunque prefisso (XA5) ----------
  const figli = (el, n) => el ? [...el.children].filter(c => c.localName === n) : [];
  // 03 C3 (X5): un blocco che il formato vuole unico, se è doppio, rende il file ambiguo → E7. I blocchi che si ripetono (righe, riepiloghi, ritenute, pagamenti, casse) si leggono con figli().
  const figlio = (el, n) => { const f = figli(el, n); if (f.length > 1) throw new Rifiuto('E7'); return f[0] || null; };
  const via = (el, p) => { for (const n of p.split('/')) { el = figlio(el, n); if (!el) return null; } return el; };
  const txt = (el, p) => { const x = p ? via(el, p) : el; return x ? x.textContent : null; };
  // XA6: sempre testo, pulito come i dati dell'app (controllo, direzione del testo, BOM), con la lunghezza massima
  const T = (s, n) => FC().testo(s, n);

  // ---------- formati dei numeri (04 §1.5, schema 1.2.3). null = manca; NaN = fuori formato («Controlla», mai indovinato) ----------
  const fmt = re => s => { if (s == null) return null; s = String(s).trim(); return re.test(s) ? +s : NaN; };
  const imp2 = fmt(/^-?\d{1,11}\.\d{2}$/), dec28 = fmt(/^-?\d{1,11}\.\d{2,8}$/), qta = fmt(/^\d{1,12}\.\d{2,8}$/);
  const r2 = n => FC().r2(n), ok = n => typeof n === 'number' && Number.isFinite(n);

  // ---------- un file XML (già decodificato dai byte) ----------
  // opz = {piva: partita IVA dell'utente, oggi: 'AAAA-MM-GG', sanitaria: bool}
  // → {fatture: [{ok:true, dati} | {ok:false, err}]} oppure eccezione Rifiuto (errore di tutto il file)
  function leggiTesto(s, opz) {
    if (/<!DOCTYPE|<!ENTITY/i.test(s)) throw new Rifiuto('E7'); // XA4: prima del parser
    let doc; try { doc = new DOMParser().parseFromString(s, 'application/xml'); } catch (e) { throw new Rifiuto('E7'); }
    if (doc.doctype || doc.getElementsByTagNameNS('*', 'parsererror').length) throw new Rifiuto('E7');
    const root = doc.documentElement; if (!root || root.localName !== 'FatturaElettronica') throw new Rifiuto('E7');
    if (doc.getElementsByTagName('*').length > MAX_EL) throw new Rifiuto('EG');
    const head = figlio(root, 'FatturaElettronicaHeader'), bodies = figli(root, 'FatturaElettronicaBody');
    if (!head || !bodies.length) throw new Rifiuto('E7');
    if (bodies.length > MAX_BODY) throw new Rifiuto('E5');
    return { fatture: bodies.map(b => { try { return { ok: true, dati: leggiBody(head, b, opz) }; } catch (e) { if (e instanceof Rifiuto) return { ok: false, err: e.cod }; throw e; } }) };
  }

  function leggiCliente(cc) {
    const da = via(cc, 'DatiAnagrafici'), id = via(da, 'IdFiscaleIVA'), sede = via(cc, 'Sede'), an = via(da, 'Anagrafica');
    const paese = String(txt(id, 'IdPaese') ?? '').trim().toUpperCase(), codice = String(txt(id, 'IdCodice') ?? '').replace(/\s/g, '');
    const cf = String(txt(da, 'CodiceFiscale') ?? '').replace(/\s/g, '').toUpperCase();
    const nome = T(txt(an, 'Denominazione') || [txt(an, 'Nome'), txt(an, 'Cognome')].filter(Boolean).join(' '), 80);
    const naz = String(txt(sede, 'Nazione') ?? '').trim().toUpperCase();
    const c = { tipo: 'azienda', nome, piva: '', cf: '', ivaEstero: '', via: T([txt(sede, 'Indirizzo'), txt(sede, 'NumeroCivico')].filter(Boolean).join(' '), 80),
      cap: '', comune: T(txt(sede, 'Comune'), 60), prov: '', naz: /^[A-Z]{2}$/.test(naz) ? naz : 'IT' };
    const bad = {};
    if (id && paese && paese !== 'IT') { c.tipo = 'estero'; c.ivaEstero = T(codice, 30).toUpperCase().replace(/[^A-Z0-9]/g, ''); }
    else if (id) { if (FC().pivaOk(codice)) c.piva = codice; else bad.piva = true; }
    else { c.tipo = 'persona'; if (FC().cfOk(cf)) c.cf = cf; else bad.cf = true; }
    if (c.tipo === 'azienda' && cf && FC().cfOk(cf)) c.cf = cf;
    const cap = String(txt(sede, 'CAP') ?? '').trim(), prov = String(txt(sede, 'Provincia') ?? '').trim().toUpperCase();
    if (c.tipo === 'estero') c.cap = T(cap.toUpperCase().replace(/[^A-Z0-9 -]/g, ''), 12); else if (FC().capOk(cap)) c.cap = cap;
    if (c.tipo !== 'estero' && FC().provOk(prov)) c.prov = prov;
    if (!nome) bad.nome = true;
    return { c, bad, conPiva: !!id };
  }

  function leggiBody(head, b, opz) {
    const dg = via(b, 'DatiGenerali/DatiGeneraliDocumento');
    if (!dg) throw new Rifiuto('E7');
    // 2. Divisa: esattamente EUR (tolti gli spazi); un'altra valuta → E10; mancante o non valida → E7
    const div = txt(dg, 'Divisa'); if (div == null) throw new Rifiuto('E7');
    const dv = div.trim(); if (dv !== 'EUR') throw new Rifiuto(/^[A-Z]{3}$/.test(dv) ? 'E10' : 'E7');
    // 3. chi l'ha emessa: IT + la partita IVA dell'utente (X7: nel rifiuto nessun dato dell'altro)
    const ced = via(head, 'CedentePrestatore/DatiAnagrafici'), cid = via(ced, 'IdFiscaleIVA');
    if (String(txt(cid, 'IdPaese') ?? '').trim().toUpperCase() !== 'IT' || String(txt(cid, 'IdCodice') ?? '').replace(/\s/g, '') !== opz.piva) throw new Rifiuto('E11');
    // 4. tipo (domanda 46): da P5 (v30) il TD04 «Nota di credito» si legge (04 t98 R-P5-10, ex XI4); gli altri tipi restano rifiutati
    const td = String(txt(dg, 'TipoDocumento') ?? '').trim();
    if (!/^TD\d{2}$/.test(td)) throw new Rifiuto('E7');
    const nc = td === 'TD04';
    if (!TD_FATT.includes(td) && !TD_ACC.includes(td) && !nc) throw new Rifiuto('E12');
    const bad = {};
    // 5. righe e importi
    const bs = via(b, 'DatiBeniServizi'), DL = figli(bs, 'DettaglioLinee');
    if (DL.length > MAX_RIGHE) throw new Rifiuto('E6');
    const righe = DL.map(l => {
      const qs = txt(l, 'Quantita'), q = qs == null ? 1 : qta(qs), p = dec28(txt(l, 'PrezzoUnitario')), pt = dec28(txt(l, 'PrezzoTotale'));
      const desc = T(txt(l, 'Descrizione'), 200), natura = String(txt(l, 'Natura') ?? '').trim();
      const r = { desc, q: ok(q) ? q : null, prezzo: ok(p) ? p : null, qBad: !ok(q), pBad: !ok(p) };
      r.importo = ok(pt) ? r2(pt) : ok(q) && ok(p) ? r2(q * p) : 0;
      r.bollo = natura === 'N1' && /bollo/i.test(desc);
      return r;
    });
    // contributo di cassa e rivalsa (dentro il riepilogo, 04 §1.6)
    let rivalsa = 0, rivalsaNome = '', cassaBad = false;
    for (const cp of figli(dg, 'DatiCassaPrevidenziale').slice(0, MAX_RIP)) {
      const v = imp2(txt(cp, 'ImportoContributoCassa')); if (!ok(v)) { cassaBad = true; continue; } rivalsa = r2(rivalsa + v);
      const tc = String(txt(cp, 'TipoCassa') ?? '').trim(), al = dec28(txt(cp, 'AlCassa'));
      const pc = ok(al) ? ` ${String(+al.toFixed(2)).replace('.', ',')}%` : '';
      rivalsaNome = tc === 'TC22' ? `Rivalsa INPS${pc}` : `Contributo cassa previdenziale${pc}`;
    }
    const bolloRighe = r2(righe.filter(r => r.bollo).reduce((a, r) => a + r.importo, 0));
    const ib = imp2(txt(dg, 'DatiBollo/ImportoBollo'));
    // R-P5-13: nella nota gli importi sono di solito positivi; se il programma li scrive negativi si prende il valore assoluto
    const ab = v => nc && ok(v) ? Math.abs(v) : v;
    const bollo = ok(ib) && Math.abs(ib) > 0 ? ab(ib) : ab(bolloRighe); // ImportoBollo non si somma una seconda volta (XI26)
    const compenso = ab(r2(righe.filter(r => !r.bollo).reduce((a, r) => a + r.importo, 0)));
    if (nc) rivalsa = Math.abs(rivalsa);
    // 6. totale (domanda 52): confronto con il riepilogo (imponibile + imposta) più l'arrotondamento del documento
    const RIP = figli(bs, 'DatiRiepilogo'); if (!RIP.length || RIP.length > 100) throw new Rifiuto('E7');
    let riepilogo = 0;
    for (const r of RIP) { const a = imp2(txt(r, 'ImponibileImporto')), i = imp2(txt(r, 'Imposta')); if (!ok(a) || !ok(i)) throw new Rifiuto('E7'); riepilogo += a + i; }
    const arr = imp2(txt(dg, 'Arrotondamento')); if (ok(arr)) riepilogo += arr;
    riepilogo = ab(r2(riepilogo));
    const tf = ab(imp2(txt(dg, 'ImportoTotaleDocumento')));
    let totale, totAvviso = '';
    if (tf === null) { totale = riepilogo; totAvviso = 'manca'; }
    else if (!ok(tf)) { totale = null; bad.totale = true; }
    else { totale = r2(tf); if (Math.abs(totale - riepilogo) > 0.01 + 1e-9) totAvviso = 'diverso'; }
    const perZero = totale == null ? riepilogo : totale;
    if (!(perZero > 0)) throw new Rifiuto('E13');
    // 7. ritenute (domanda 58, regola A): somma di tutti i blocchi; ricevuto = totale − ritenute
    const RIT = figli(dg, 'DatiRitenuta'); if (RIT.length > MAX_RIP) throw new Rifiuto('E7');
    const trattenute = RIT.map(r => {
      const t = String(txt(r, 'TipoRitenuta') ?? '').trim(), v = imp2(txt(r, 'ImportoRitenuta'));
      if (!/^RT0[1-6]$/.test(t) || !ok(v) || v < 0) throw new Rifiuto('E7');
      return { tipo: t, importo: r2(v) };
    });
    const ritenuta = r2(trattenute.reduce((a, r) => a + r.importo, 0));
    // O2: IVA del riepilogo (aliquota unica o «miste»), scissione dei pagamenti (EsigibilitaIVA S: l'IVA la versa il cliente)
    const ivaTot = ab(r2(RIP.reduce((a, r) => a + imp2(txt(r, 'Imposta')), 0)));
    const aliqs = [...new Set(RIP.filter(r => imp2(txt(r, 'Imposta')) !== 0).map(r => dec28(txt(r, 'AliquotaIVA'))).filter(ok).map(v => +v.toFixed(2)))];
    const split = RIP.some(r => String(txt(r, 'EsigibilitaIVA') ?? '').trim() === 'S') && ivaTot > 0;
    const ricevuto = totale == null ? null : r2(totale - ritenuta - (split ? ivaTot : 0));
    if (!nc && ricevuto != null && !(ricevuto > 0)) throw new Rifiuto('E7'); // X5, XI27e
    let pagamento = null, pagN = 0, pagBad = false;
    for (const dp of figli(b, 'DatiPagamento')) for (const x of figli(dp, 'DettaglioPagamento')) {
      if (++pagN > MAX_RIP) throw new Rifiuto('E7');
      const v = imp2(txt(x, 'ImportoPagamento')); if (v === null) continue; if (!ok(v)) { pagBad = true; continue; } pagamento = r2((pagamento || 0) + v);
    }
    const pagAvviso = !pagBad && pagamento != null && ricevuto != null && Math.abs(pagamento - ricevuto) > 0.01 + 1e-9 ? { file: pagamento, calc: ricevuto } : null;
    // 8. regime (RF19 = forfettario), 9. sanitari verso persone
    const regime = String(txt(ced, 'RegimeFiscale') ?? '').trim();
    const cl = leggiCliente(via(head, 'CessionarioCommittente'));
    // numero e data: un valore che non si legge resta vuoto con «Controlla»
    // 03 C2 (X6): oltre 20 caratteri il numero resta vuoto con «Controlla», mai tagliato
    let numero = T(txt(dg, 'Numero'), 21); if (numero.length > 20) numero = ''; if (!numero) bad.numero = true;
    const dRaw = String(txt(dg, 'Data') ?? '').trim(), data = FC().dataValida(dRaw) && dRaw <= opz.oggi ? dRaw : '';
    if (!data) bad.data = true;
    // P5 (03 t98 Z19/Z20): la fattura nominata dalla nota serve solo a PROPORRE il collegamento; oltre 20 blocchi o un
    // IdDocumento di più di 20 caratteri non si usano (si sceglie a mano)
    let collegate = [];
    if (nc) {
      const DFC = figli(via(b, 'DatiGenerali'), 'DatiFattureCollegate');
      if (DFC.length <= MAX_RIP) collegate = DFC.map(x => { const id = T(txt(x, 'IdDocumento'), 21), d = String(txt(x, 'Data') ?? '').trim(); return id && id.length <= 20 ? { id, data: FC().dataValida(d) ? d : '' } : null; }).filter(Boolean);
    }
    return {
      nota: nc, collegate,
      td, acconto: TD_ACC.includes(td), numero, data, cliente: cl.c, clienteBad: cl.bad,
      righe: righe.map(r => ({ desc: r.desc, q: r.q, prezzo: r.prezzo, importo: r.importo, qBad: r.qBad, pBad: r.pBad, bollo: r.bollo })),
      compenso, rivalsa, rivalsaNome: rivalsa ? rivalsaNome || 'Rivalsa INPS' : '', bollo, bolloVirtuale: bollo > 0, cassaBad,
      riepilogo, totaleFile: ok(tf) ? r2(tf) : null, totale, totAvviso, trattenute, ritenuta, ricevuto, pagamento, pagAvviso,
      iva: ivaTot, aliqIva: aliqs.length === 1 ? aliqs[0] : null, split, regime,
      // O2: con il profilo dell'ordinario l'avviso è per la fattura del forfettario (RF19); con il forfettario per ogni altro regime
      regimeAvviso: opz.regime === 'ord' ? regime === 'RF19' : regime !== 'RF19', sanitario: !!opz.sanitaria && !cl.conPiva && cl.c.tipo === 'persona',
      allegati: figli(b, 'Allegati').length, bad
    };
  }

  // ---------- un file scelto: tipo, limiti, .p7m ----------
  // → {tipo:'xml'|'p7m'|'pdf', bytes (il file intero, da conservare così com'è), letti: risultato di leggiTesto (non per il PDF)}
  //   oppure eccezione Rifiuto con il codice dell'errore (E1-E9, E5, EG)
  function leggiFile(bytes, opz, nome) {
    const t = tipo(bytes);
    if (t === 'zip') throw new Rifiuto('E2');
    if (t === 'pdf') { if (bytes.length > MB5) throw new Rifiuto('E4'); return { tipo: 'pdf', bytes }; }
    if (t === 'altro') throw new Rifiuto(/\.pdf$/i.test(String(nome || '')) ? 'E9' : 'E1');
    if (bytes.length > MB5) throw new Rifiuto('E3');
    let xml = bytes;
    if (t === 'p7m') {
      try { xml = g.P7m.estraiTutto(bytes); } catch (e) { throw new Rifiuto('E8'); }
      if (xml.length > MB5) throw new Rifiuto('E3');
      if (tipo(xml) !== 'xml') throw new Rifiuto('E8');
    }
    return { tipo: t, bytes, letti: leggiTesto(decodifica(xml), opz) };
  }
  // copia di sicurezza (v28): un file allegato si riprende solo se è davvero del suo tipo (03 t95 XA12). Solo la forma, nessun dato.
  function forma(bytes, atteso) {
    try {
      if (!bytes || bytes.length > MB5) return false;
      const t = tipo(bytes); if (t !== atteso) return false;
      if (t === 'pdf') return true;
      let xml = bytes;
      if (t === 'p7m') { xml = g.P7m.estraiTutto(bytes); if (xml.length > MB5 || tipo(xml) !== 'xml') return false; }
      const s = decodifica(xml); if (/<!DOCTYPE|<!ENTITY/i.test(s)) return false;
      const doc = new DOMParser().parseFromString(s, 'application/xml');
      if (doc.doctype || doc.getElementsByTagNameNS('*', 'parsererror').length) return false;
      const root = doc.documentElement; return !!root && root.localName === 'FatturaElettronica' && doc.getElementsByTagName('*').length <= MAX_EL;
    } catch (e) { return false; }
  }
  // primi byte di un file per decidere il messaggio prima di leggerlo tutto (XA2)
  const tipoTesta = b => tipo(b);

  g.FattXml = { tipo, tipoTesta, decodifica, leggiTesto, leggiFile, forma, Rifiuto, MB5, FONDI, TD_FATT, TD_ACC };
})(window);
