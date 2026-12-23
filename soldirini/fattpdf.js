'use strict';
// ================= P2b Partita IVA (v27) · PDF delle fatture, cartella su Drive e coda =================
// 02 t93 §7 (PDF A4, modelli F1 copia di cortesia e F2 pro-forma), §6.1 (scheda «File»); 03 t93 D (F14-F19); specifica unica §2.12.
// PDF con testo vero (pdf-lib, lib/ già nell'app, caricata solo quando serve), Helvetica come pdfdoc.js; metadati puliti (03 F16).
// File sul telefono in soldirini-file con la chiave «fatt|<id>» finché non sono su Drive, poi restano anche sul telefono (copia di sicurezza).
(function (g) {
  const FC = () => g.FattCalc, FX = () => g.Fatture, FN = () => g.FattNuova;
  const A4 = [595.28, 841.89], ML = 46, MR = 46, MT = 52, MB = 52, W = A4[0] - ML - MR;
  const GRIGIO = [0x9a / 255, 0xa5 / 255, 0xa1 / 255], NERO = [0x2a / 255, 0x2c / 255, 0x30 / 255], FONDO = [0xec / 255, 0xeb / 255, 0xe8 / 255];
  const chiave = id => 'fatt|' + id;
  // P3 (03 t95 XA10): il file allegato (XML, .p7m o PDF) resta intero sul telefono con la chiave «fattx|<id>»
  const chiaveAll = id => 'fattx|' + id;
  const MIME_ALL = { xml: 'application/xml', p7m: 'application/pkcs7-mime', pdf: 'application/pdf' };
  // P5: una nota di credito ha il suo nome («Nota di credito N1-2026.xml», 03 Z5)
  const nomeAll = f => g.FattAllega.nomeStd(f.numTesto || f.numero, f.anno, f.allegato ? f.allegato.tipo : 'xml', FX().nota(f) ? 'Nota di credito' : 'Fattura');
  // P5: documenti che hanno solo il file allegato (fattura allegata, nota di credito presa dal suo programma): mai un PDF rifatto
  const soloFile = f => FX().allegata(f) || (FX().nota(f) && f.forma === 'all');
  const n2 = v => (+v).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' });
  const e2 = v => n2(v) + ' €';
  const gm = d => FX().gm(d);

  // 03 F14 · specifica §2.12: solo tipo, numero e anno (mai il cliente); numero e anno ripuliti
  function nomeFile(f) {
    const n = FC().numeroFile(f.numero), a = FC().numeroFile(f.anno);
    if (FX().nota(f)) return f.forma === 'carta' ? `Nota di credito NC ${n}-${a}.pdf` : `Nota di credito ${FC().numeroAll(f.numTesto) || n}-${a}.pdf`;
    return FX().pf(f) ? `Pro-forma PF ${n}-${a}.pdf` : `Fattura ${n}-${a}.pdf`;
  }

  // ---------- disegno ----------
  // o.copia (P5, 04 R-P5-19): la copia della fattura su carta che resta al professionista (nel riquadro della marca: «Imposta di bollo assolta sull'originale»)
  async function crea(f, oggi, o = {}) {
    const L = await pdfLib(); const { PDFDocument, StandardFonts, rgb } = L;
    const doc = await PDFDocument.create({ updateMetadata: false });
    const R = await doc.embedFont(StandardFonts.Helvetica), B = await doc.embedFont(StandardFonts.HelveticaBold);
    const ok = new Set(R.getCharacterSet());
    // un carattere che il font non ha si sostituisce (03 F16), mai un errore al salvataggio
    // P5: il segno meno (U+2212) delle note non c'è in Helvetica WinAnsi: diventa il trattino
    const pulito = s => [...String(s ?? '').normalize('NFC').replace(/[   ]/g, ' ').replace(/\u2212/g, '-')].map(c => ok.has(c.codePointAt(0)) ? c : '?').join('');
    const col = c => rgb(c[0], c[1], c[2]);
    const T = FN().TESTI, pfx = FX().pf(f), em = f.emittente || FN().emittente(), c = f.cliente, t = f.totali;
    const num = pfx ? `PF ${f.numero}/${f.anno}` : `${f.numero}/${f.anno}`;
    const larg = (s, font, size) => font.widthOfTextAtSize(pulito(s), size);
    function avvolgi(s, font, size, w) {
      const out = []; for (const par of pulito(s).split('\n')) {
        let r = ''; for (const p of par.split(' ')) {
          const prova = r ? r + ' ' + p : p;
          if (font.widthOfTextAtSize(prova, size) <= w) { r = prova; continue; }
          if (r) out.push(r);
          r = p; while (font.widthOfTextAtSize(r, size) > w && r.length > 1) { let k = r.length - 1; while (k > 1 && font.widthOfTextAtSize(r.slice(0, k), size) > w) k--; out.push(r.slice(0, k)); r = r.slice(k); }
        }
        out.push(r);
      }
      return out;
    }
    const pagine = []; let pg, y;
    const nuova = () => { pg = doc.addPage(A4); pagine.push(pg); y = A4[1] - MT; };
    const testo = (s, x, yy, font, size, colore) => pg.drawText(pulito(s), { x, y: yy, font, size, color: col(colore || [0.07, 0.07, 0.07]) });
    const destra = (s, xd, yy, font, size, colore) => testo(s, xd - larg(s, font, size), yy, font, size, colore);
    const rett = (x, yy, w, h, o) => pg.drawRectangle(Object.assign({ x, y: yy, width: w, height: h }, o));
    const spazio = h => { if (y - h < MB + 20) { nuova(); return true; } return false; };
    nuova();
    if (FN().nuovi(f)) {
      // P5 (02 t98 §8): note di credito (F1 con il meno, F5), fatture su carta (F3), copie per l'estero (F4) dal modello comune con l'anteprima
      const I = await doc.embedFont(StandardFonts.HelveticaOblique), m = FN().modello(f, em, o), GR = [0.42, 0.42, 0.42];
      // etichetta in italiano e, dopo, la traduzione in corsivo grigio (F4)
      const due = (a, x, yy, font, size) => { testo(a[0], x, yy, font, size, NERO); if (a[1]) { const w = larg(a[0], font, size) + 5; testo(a[1], x + w, yy, I, size - 1, GR); } };
      const largDue = (a, font, size) => larg(a[0], font, size) + (a[1] ? 5 + larg(a[1], I, size - 1) : 0);
      if (m.riquadro) {
        const lt = avvolgi(m.riquadro, B, 9, W - 20), ht = lt.length * 12 + 12;
        rett(ML, y - ht, W, ht, { borderColor: col(NERO), borderWidth: 1.5 });
        lt.forEach((r, i) => testo(r, ML + (W - larg(r, B, 9)) / 2, y - 15 - i * 12, B, 9, NERO));
        y -= ht + 22;
      }
      for (const r of avvolgi(m.titolo[0], B, 15, W)) { testo(r, ML, y - 13, B, 15, NERO); y -= 19; }
      if (m.titolo[1]) for (const r of avvolgi(m.titolo[1], I, 10, W)) { testo(r, ML, y - 9, I, 10, GR); y -= 13; }
      for (const x of m.sotto) for (const r of avvolgi(x, B, 10, W)) { testo(r, ML, y - 11, B, 10, NERO); y -= 14; }
      y -= 8;
      for (const x of m.emRighe) for (const r of avvolgi(x, R, 9, W)) { testo(r, ML, y - 9, R, 9); y -= 11.5; }
      y -= 12;
      const lc = m.cl.righe.flatMap(x => avvolgi(x, R, 10, W - 16)), hc = lc.length * 13 + 22;
      rett(ML, y - hc, W, hc, { borderColor: col(GRIGIO), borderWidth: 1 });
      due([m.cl.et[0].toUpperCase(), m.cl.et[1]], ML + 8, y - 11, R, 6.5); lc.forEach((r, i) => testo(r, ML + 8, y - 25 - i * 13, R, 10));
      y -= hc + 16;
      // righe: colonne del modello (larghezze in frazioni della pagina)
      const cw = m.cols.map(c => c.w * W), cx = cw.map((_, i) => ML + cw.slice(0, i).reduce((a, b) => a + b, 0)), hh = m.en ? 28 : 18;
      const testata = () => {
        rett(ML, y - hh, W, hh, { color: col(NERO), borderColor: col(NERO), borderWidth: 1 });
        m.cols.forEach((c, i) => {
          const sx = s => c.al ? cx[i] + cw[i] - 5 - larg(s, B, 9) : cx[i] + 5;
          testo(c.t[0], sx(c.t[0]), y - 12.5, B, 9, [1, 1, 1]);
          if (c.t[1]) testo(c.t[1], c.al ? cx[i] + cw[i] - 5 - larg(c.t[1], I, 8) : cx[i] + 5, y - 23, I, 8, [0.85, 0.85, 0.85]);
        });
        y -= hh;
      };
      testata();
      for (const r of m.righe) {
        const ld = avvolgi(r[0] || ' ', R, 9.5, cw[0] - 10), h = ld.length * 12 + 8;
        if (spazio(h)) testata();
        cw.forEach((w, i) => rett(cx[i], y - h, w, h, { borderColor: col(GRIGIO), borderWidth: 0.75 }));
        ld.forEach((s, i) => testo(s, cx[0] + 5, y - 13 - i * 12, R, 9.5));
        for (let i = 1; i < r.length; i++) destra(r[i], cx[i] + cw[i] - 5, y - 13, R, 9.5);
        y -= h;
      }
      y -= 14;
      const tw = m.en ? 330 : 250, tx = ML + W - tw; spazio(m.totali.length * 16 + 24);
      for (const [a, v] of m.totali) { due(a, tx + 6, y - 11, R, 9.5); destra(v, tx + tw - 6, y - 11, R, 9.5); y -= 16; }
      rett(tx, y - 20, tw, 20, { color: col(FONDO), borderColor: col(NERO), borderWidth: 1 });
      due(m.fin[0], tx + 6, y - 14, B, 10.5); destra(m.fin[1], tx + tw - 6, y - 14, B, 10.5, NERO);
      y -= 38;
      for (const d of m.dic) {
        const l = avvolgi(d[0], R, 8.5, W), le = d[1] ? avvolgi(d[1], I, 8, W) : [];
        spazio(l.length * 11 + le.length * 10 + 4);
        l.forEach(s => { testo(s, ML, y, R, 8.5, [0.2, 0.2, 0.2]); y -= 11; }); le.forEach(s => { testo(s, ML, y, I, 8, GR); y -= 10; }); y -= 4;
      }
      // riquadro tratteggiato 30 × 25 mm in basso a destra per la marca da bollo (F3, F5)
      if (m.marca) {
        const mw = 30 * 72 / 25.4, mh = 25 * 72 / 25.4; spazio(mh + 10);
        const mx = ML + W - mw, my = Math.min(y - 6, MB + 40 + mh) - mh;
        rett(mx, my, mw, mh, { borderColor: col(NERO), borderWidth: 1, borderDashArray: [4, 3] });
        const lm = avvolgi(m.marca === 'copia' ? FN().TESTI.ASSOLTA : 'Marca da bollo', R, 8, mw - 10);
        lm.forEach((s, i) => testo(s, mx + (mw - larg(s, R, 8)) / 2, my + mh / 2 + (lm.length - 1) * 5 - 3 - i * 10, R, 8, GR));
      }
    } else {

    // riquadro in alto: pieno (copia di cortesia, T3) o tratteggiato (pro-forma, T6)
    const lt = avvolgi(pfx ? T.T6 : T.T3, B, 9, W - 20), ht = lt.length * 12 + 12;
    rett(ML, y - ht, W, ht, { borderColor: col(NERO), borderWidth: 1.5, ...(pfx ? { borderDashArray: [4, 3] } : {}) });
    lt.forEach((r, i) => testo(r, ML + (W - larg(r, B, 9)) / 2, y - 15 - i * 12, B, 9, NERO));
    y -= ht + 22;

    // titolo, emittente e riquadri a destra (Data · Pagamento entro il)
    const box = [['DATA', gm(f.data)], ...(pfx && f.pagamentoEntro ? [['PAGAMENTO ENTRO IL', gm(f.pagamentoEntro)]] : [])], bw = 92, bx0 = ML + W - box.length * (bw + 6) + 6;
    box.forEach(([a, b], i) => { const x = bx0 + i * (bw + 6); rett(x, y - 34, bw, 38, { borderColor: col(GRIGIO), borderWidth: 1 }); testo(a, x + 6, y - 7, R, 6.5, [0.4, 0.4, 0.4]); testo(b, x + 6, y - 24, B, 10, NERO); });
    const lw = bx0 - ML - 12;
    testo(pfx ? 'Pro-forma ' + num : 'Fattura n. ' + num, ML, y - 14, B, 17, NERO); let yy = y - 32;
    const riga2 = FN().riga2;
    for (const r of [...avvolgi([em.nome, riga2(em)].filter(Boolean).join(' · '), R, 9, lw), ...avvolgi([em.cf ? 'C.F. ' + em.cf : '', em.piva ? 'P.IVA ' + em.piva : ''].filter(Boolean).join(' · '), R, 9, lw)]) { testo(r, ML, yy, R, 9); yy -= 11.5; }
    y = Math.min(yy, y - 40) - 12;

    // cliente: «Spett.le» + copia dei dati (03 F4)
    const idCl = FN().idCliente(c);
    const lc = avvolgi([c.nome, riga2(c), idCl].filter(Boolean).join(' · '), R, 10, W - 16), hc = lc.length * 13 + 22;
    rett(ML, y - hc, W, hc, { borderColor: col(GRIGIO), borderWidth: 1 });
    testo('SPETT.LE', ML + 8, y - 11, R, 6.5, [0.4, 0.4, 0.4]); lc.forEach((r, i) => testo(r, ML + 8, y - 25 - i * 13, R, 10));
    y -= hc + 16;

    // righe: Descrizione · Q.tà · Prezzo · Importo
    const cw = [W - 40 - 80 - 84, 40, 80, 84], cx = [ML, ML + cw[0], ML + cw[0] + cw[1], ML + cw[0] + cw[1] + cw[2]];
    const testata = () => {
      rett(ML, y - 18, W, 18, { color: col(NERO), borderColor: col(NERO), borderWidth: 1 });
      [['Descrizione', 0, false], ['Q.tà', 1, true], ['Prezzo', 2, true], ['Importo', 3, true]].forEach(([s, i, r]) => r ? destra(s, cx[i] + cw[i] - 5, y - 12.5, B, 9, [1, 1, 1]) : testo(s, cx[i] + 5, y - 12.5, B, 9, [1, 1, 1]));
      y -= 18;
    };
    testata();
    for (const r of f.righe) {
      const ld = avvolgi(r.desc || ' ', R, 9.5, cw[0] - 10), h = ld.length * 12 + 8;
      if (spazio(h)) testata();
      for (let i = 0; i < 4; i++) rett(cx[i], y - h, cw[i], h, { borderColor: col(GRIGIO), borderWidth: 0.75 });
      ld.forEach((s, i) => testo(s, cx[0] + 5, y - 13 - i * 12, R, 9.5));
      destra(String(r.q).replace('.', ','), cx[1] + cw[1] - 5, y - 13, R, 9.5); destra(n2(r.prezzo), cx[2] + cw[2] - 5, y - 13, R, 9.5); destra(n2(FC().importoRiga(r)), cx[3] + cw[3] - 5, y - 13, R, 9.5);
      y -= h;
    }
    y -= 14;

    // totali (02 §7): il bollo pagato dal professionista (F4) non c'è sul documento
    // O2: con l'ordinario anche imponibile e IVA, poi ritenuta e «Netto a pagare» (04, 23/12)
    const RT = FN().righeTot(f), ev = b => b < 0 ? '- ' + e2(-b) : e2(b);
    const tw = 250, tx = ML + W - tw; spazio((RT.tot.length + RT.dopo.length) * 16 + 48);
    const fin = ([a, b]) => { rett(tx, y - 20, tw, 20, { color: col(FONDO), borderColor: col(NERO), borderWidth: 1 }); testo(a, tx + 6, y - 14, B, 10.5, NERO); destra(ev(b), tx + tw - 6, y - 14, B, 10.5, NERO); y -= 24; };
    for (const [a, b] of RT.tot) { testo(a, tx + 6, y - 11, R, 9.5); destra(ev(b), tx + tw - 6, y - 11, R, 9.5); y -= 16; }
    fin(RT.fin);
    RT.dopo.forEach((r, i) => { if (i === RT.dopo.length - 1) fin(r); else { testo(r[0], tx + 6, y - 11, R, 9.5); destra(ev(r[1]), tx + tw - 6, y - 11, R, 9.5); y -= 16; } });
    y -= 14;

    // diciture: T5 (forfettario); T4 solo con il bollo sulla copia di cortesia; pagamento se c'è l'IBAN
    const dic = [...(FN().ordF(f) ? FN().dicOrd(f) : T.T5), ...(!pfx && t.bollo ? [T.T4] : []), ...(em.iban ? ['Pagamento: bonifico su ' + FN().ibanGruppi(em.iban)] : [])];
    for (const d of dic) { const l = avvolgi(d, R, 8.5, W); spazio(l.length * 11 + 4); l.forEach(s => { testo(s, ML, y, R, 8.5, [0.2, 0.2, 0.2]); y -= 11; }); y -= 4; }
    }

    pagine.forEach((p, i) => { pg = p; destra(`Pagina ${i + 1} di ${pagine.length}`, ML + W, MB - 22, R, 8, [0.4, 0.4, 0.4]); });

    // metadati (03 F16): titolo = nome del file senza estensione; niente cliente, IBAN o descrizioni
    const quando = oggi instanceof Date ? oggi : new Date();
    doc.setTitle(nomeFile(f).replace(/\.pdf$/, '')); doc.setCreator('Soldirini'); doc.setProducer('Soldirini');
    doc.setCreationDate(quando); doc.setModificationDate(quando); doc.setLanguage('it-IT');
    return doc.save();
  }

  // ---------- file sul telefono ----------
  async function blob(id) {
    const f = FX().fattura(id); if (!f || f.stato === 'bozza') return null;
    if (soloFile(f)) { const x = f.allegato && f.allegato.tipo === 'pdf' ? await fileAllegato(id).catch(() => null) : null; return x ? { nome: x.nome, blob: x.blob } : null; } // P3: mai un PDF rifatto
    let x = null; try { x = await g.soldiriniFile.fget(chiave(id)); } catch (e) { }
    if (x && x.blob) return { nome: nomeFile(f), blob: x.blob };
    // altro telefono o fattura di prima: lo stesso documento rifatto dai dati salvati (la fattura non cambia negli importi)
    const b = await crea(f, new Date(f.updatedAt || Date.now()));
    return { nome: nomeFile(f), blob: new Blob([b], { type: 'application/pdf' }) };
  }
  // dopo «Salva la fattura / il pro-forma» (02 §5.7): PDF nella coda verso Drive
  async function dopoSalvataggio(id) {
    const f = FX().fattura(id); if (!f || soloFile(f)) return;
    try {
      const b = await crea(f); await g.soldiriniFile.fset(chiave(id), { nome: nomeFile(f), tipo: 'application/pdf', blob: new Blob([b], { type: 'application/pdf' }) });
      const r = FX().FT()[id]; if (!r) return;
      FX().FT()[id] = Object.assign({}, r, { pdf: Object.assign({}, r.pdf || {}, { nome: nomeFile(f) }), daCaricare: true, updatedAt: Date.now() }); changed();
      if (DB.meta.account && navigator.onLine && D().root?.id) { try { await carica(id); } catch (e) { console.warn('PDF della fattura in attesa', e && e.status); } }
    } catch (e) { console.warn('PDF della fattura non preparato', e && e.message); }
    if (FN().stato().DET === id) FN().ridisegna();
    renderSync();
  }

  // ---------- Drive: Soldirini / Partita IVA / <anno> (03 F15) ----------
  const PV = () => D().piva || (D().piva = {});
  async function cartellaAnno(anno) {
    const root = D().root?.id; if (!root) throw new ErrApp('Manca la cartella Soldirini su Drive.');
    const v = Object.assign({ anni: {} }, PV().drive || {}); v.anni = Object.assign({}, v.anni);
    if (!(v.cartella?.id && await exists(v.cartella.id))) { const c = await createFolder('Partita IVA', root, { soldirini: 'piva' }); v.cartella = { id: c.id, link: c.webViewLink || '' }; v.anni = {}; }
    if (!(v.anni[anno]?.id && await exists(v.anni[anno].id))) { const c = await createFolder(String(anno), v.cartella.id, { soldirini: 'piva-anno' }); v.anni[anno] = { id: c.id, link: c.webViewLink || '' }; }
    PV().drive = Object.assign(v, { updatedAt: Date.now() }); changed();
    return v.anni[anno].id;
  }
  async function carica(id) {
    const f = FX().fattura(id), r = FX().FT()[id]; if (!f || !r || !r.daCaricare) return false;
    // solo il telefono che ha fatto il PDF lo carica: un altro telefono non manda un doppione
    const x = await g.soldiriniFile.fget(chiave(id)); if (!x || !x.blob) return false; const corpo = x.blob;
    const name = nomeFile(f), meta = { name, appProperties: { soldirini: 'fattura', fid: id } }; let up;
    if (r.pdf?.id && await exists(r.pdf.id)) up = await uploadUpdate(r.pdf.id, meta, corpo, 'application/pdf');
    else up = await uploadNew(Object.assign({ parents: [await cartellaAnno(f.anno)] }, meta), corpo, 'application/pdf');
    const ora = FX().FT()[id]; if (!ora) return false;
    FX().FT()[id] = Object.assign({}, ora, { pdf: { nome: name, id: up.id, link: up.webViewLink || '' }, daCaricare: false, updatedAt: Date.now() }); changed();
    return true;
  }
  // P3: il file allegato va nella stessa cartella dell'anno; un file corretto prende il posto del vecchio (stesso id su Drive)
  async function caricaAllegato(id) {
    if (!DB.meta.account || !navigator.onLine || !D().root?.id) return false;
    const f = FX().fattura(id), r = FX().FT()[id]; if (!f || !r || !f.allegato || !f.allDaCaricare) return false;
    const x = await g.soldiriniFile.fget(chiaveAll(id)); if (!x || !x.blob) return false;
    const tipo = MIME_ALL[f.allegato.tipo], name = nomeAll(f), meta = { name, mimeType: tipo, appProperties: { soldirini: 'fattura-file', fid: id } }; let up;
    if (f.allegato.id && await exists(f.allegato.id)) up = await uploadUpdate(f.allegato.id, meta, x.blob, tipo);
    else up = await uploadNew(Object.assign({ parents: [await cartellaAnno(f.anno)] }, meta), x.blob, tipo);
    const ora = FX().FT()[id]; if (!ora || !ora.allegato) return false;
    FX().FT()[id] = Object.assign({}, ora, { allegato: Object.assign({}, ora.allegato, { id: up.id, link: up.webViewLink || '' }), allDaCaricare: false, updatedAt: Date.now() }); changed();
    if (FN().stato().DET === id) FN().ridisegna();
    return true;
  }
  async function caricaPendenti() {
    if (!DB.meta.account || !navigator.onLine || !D().root?.id) return 0; let n = 0;
    for (const f of FX().vive()) {
      if (f.stato !== 'bozza' && f.daCaricare) { if (await carica(f.id)) n++; }
      if (f.allDaCaricare) { if (await caricaAllegato(f.id)) n++; }
    }
    return n;
  }
  // 03 t94 d1: il PDF di una fattura uscita dal cestino (30 giorni) si toglie anche dal telefono
  async function pulisciCestino() {
    const M = (typeof D === 'function' && D() && D().fatture) || {}, lim = Date.now() - 30 * 864e5; let n = 0;
    for (const [id, r] of Object.entries(M)) if (r && r.deleted && +r.deletedAt && +r.deletedAt <= lim) for (const k of [chiave(id), chiaveAll(id)]) if (await soldiriniFile.fget(k) !== undefined) { await soldiriniFile.fset(k, undefined); n++; }
    return n;
  }
  const _pq = processQueue;
  processQueue = async function () { const r = await _pq(); await pulisciCestino().catch(() => {}); await codaPasso('fatture', caricaPendenti); return r; };
  // anche senza account: una volta poco dopo l'avvio, quando i dati sono caricati
  addEventListener('load', () => setTimeout(() => { pulisciCestino().catch(() => {}); }, 5000));

  // ---------- scheda «File» (02 §6.1) ----------
  function percorso(f) {
    if (soloFile(f)) {
      if (f.allegato && f.allegato.id) return `Drive › Soldirini › Partita IVA › ${f.anno}`;
      if (!DB.meta.account) return 'Sul telefono · nella copia di sicurezza';
      return f.allDaCaricare ? '⏳ in attesa di invio' : '';
    }
    if (f.pdf && f.pdf.id) return `Drive › Soldirini › Partita IVA › ${f.anno}`;
    if (!DB.meta.account) return 'Sul telefono · nella copia di sicurezza';
    return f.daCaricare ? '⏳ in attesa di invio' : '';
  }
  function scheda(f) {
    if (f.stato === 'bozza') return '';
    const riga = (nome, perc) => `<p class="fafn"><b>${esc(nome)}</b>${perc ? `<br><span class="sm muted">${esc(perc)}</span>` : ''}</p>`;
    // P3 (02 t95 §5.1): fattura allegata. XML: solo [Scarica il file] (il cliente l'ha già dallo SdI); PDF: come P2; senza file: «Nessun file»
    if (soloFile(f)) {
      if (!f.allegato) return `<div class="card facard fafile"><h3>File</h3><p class="fafn muted">Nessun file</p></div>`;
      const pdf = f.allegato.tipo === 'pdf';
      return `<div class="card facard fafile"><h3>File</h3>${riga(nomeAll(f), percorso(f))}<div class="acts">${pdf ? '<button type="button" class="btn" data-fd="invia">Invia al cliente</button><button type="button" class="btn ghost" data-fd="apripdf">Apri il PDF</button>' : '<button type="button" class="btn ghost" data-fd="scaricaxml">Scarica il file</button>'}</div></div>`;
    }
    // copia di cortesia: il PDF di Soldirini e, se c'è, l'XML allegato (02 t95 §5.2)
    const xml = f.tipoDoc === 'copia-cortesia' && f.allegato && f.allegato.tipo !== 'pdf';
    // P5 (02 t98 §6): su carta il PDF è l'originale per il paziente
    const su = FX().carta(f) || (FX().nota(f) && f.forma === 'carta');
    const bt = su ? '<button type="button" class="btn" data-fd="apripdf">Apri il PDF per stamparlo</button><button type="button" class="btn ghost" data-fd="invia">Invia al paziente</button>'
      : '<button type="button" class="btn" data-fd="invia">Invia al cliente</button><button type="button" class="btn ghost" data-fd="apripdf">Apri il PDF</button>';
    return `<div class="card facard fafile"><h3>File</h3>${riga(nomeFile(f), percorso(f))}
      <div class="acts">${bt}</div>` +
      (f.tipoDoc === 'copia-cortesia' ? (xml ? `${riga(nomeAll(f), f.allegato.id ? `Drive › Soldirini › Partita IVA › ${f.anno}` : !DB.meta.account ? 'Sul telefono · nella copia di sicurezza' : f.allDaCaricare ? '⏳ in attesa di invio' : '')}<div class="acts"><button type="button" class="btn ghost" data-fd="scaricaxml">Scarica il file</button></div>`
        : '<div class="acts"><button type="button" class="btn ghost" data-fd="allegaxml">Allega l’XML</button></div>') : '') + '</div>';
  }
  // il file allegato intero: dal telefono o, da un altro telefono, da Drive. Si scarica, mai aperto in una scheda (03 XA8).
  // salva:false (resoconto per il commercialista, 03 XK14): il file scaricato da Drive non resta nella memoria del telefono
  async function fileAllegato(id, o = {}) {
    const f = FX().fattura(id); if (!f || !f.allegato) return null;
    let x = null; try { x = await g.soldiriniFile.fget(chiaveAll(id)); } catch (e) { }
    if (x && x.blob) return { nome: nomeAll(f), blob: x.blob, tipo: MIME_ALL[f.allegato.tipo] };
    if (!f.allegato.id || !DB.meta.account) return null;
    const r = await gfetch('GET', `${DRIVE}/files/${encodeURIComponent(f.allegato.id)}?alt=media`, { raw: true });
    const b = await r.blob(); if (b.size > 5 * 1024 * 1024) return null;
    // 03 d1: anche il file di Drive passa dagli stessi controlli della copia di sicurezza prima di andare nella memoria del telefono
    if (!g.FattXml || !g.FattXml.forma(new Uint8Array(await b.arrayBuffer()), f.allegato.tipo)) return null;
    const blob = new Blob([b], { type: MIME_ALL[f.allegato.tipo] });
    if (o.salva !== false) try { await g.soldiriniFile.fset(chiaveAll(id), { nome: nomeAll(f), tipo: MIME_ALL[f.allegato.tipo], blob }); } catch (e) { }
    return { nome: nomeAll(f), blob, tipo: MIME_ALL[f.allegato.tipo] };
  }
  async function scaricaAllegato(id) {
    let x = null; try { x = await fileAllegato(id); } catch (e) { x = null; }
    if (!x) { toast(navigator.onLine ? 'Il file non si scarica: riprova più tardi.' : 'Il file è su Google Drive: collegati a internet e riprova.', 'err'); return; }
    download(x.blob, x.nome, x.tipo);
  }
  // 03 F17: «Invia al cliente» con il menu Condividi del telefono; senza menu si scarica il file
  async function invia(id) {
    const x = await blob(id); if (!x) { toast('Il file non si apre: riprova più tardi.', 'err'); return; }
    const file = new File([x.blob], x.nome, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: x.nome }); } catch (e) { if (e && e.name !== 'AbortError') { toast('Il menu per inviare non si è aperto, quindi Soldirini ha scaricato il PDF: lo trovi nei Download.', 'err'); scarica(x); } } return; }
    scarica(x);
  }
  const scarica = x => download(x.blob, x.nome, 'application/pdf');
  async function apri(id) {
    const x = await blob(id); if (!x) { toast('Il file non si apre: riprova più tardi.', 'err'); return; }
    const u = URL.createObjectURL(x.blob), a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(u); a.remove(); }, 60000);
  }

  g.FattPdf = { crea, nomeFile, blob, dopoSalvataggio, carica, caricaPendenti, pulisciCestino, scheda, percorso, invia, apri, chiave,
    chiaveAll, nomeAll, soloFile, caricaAllegato, fileAllegato, scaricaAllegato, MIME_ALL };
})(window);
