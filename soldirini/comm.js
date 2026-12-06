'use strict';
// ================= P4 Partita IVA (v29) · «Per il commercialista»: pagina, resoconto PDF, elenco Excel, zip e invio =================
// Schermate e testi: consegne/02-piva-p4-t97.md (v2.1, §1-§7); regole: consegne/04-piva-p4-regole-t97.md (con §6); sicurezza: consegne/03-piva-p4-t97.md (K1-K16).
// Calcoli in commcalc.js. Non salva niente (FORMATO_DATI resta 2): i file si fanno in memoria, si scaricano o si mandano con il menu del telefono.
// Nessuna rete nuova: solo i file allegati che non sono sul telefono si scaricano da Drive per id (come «Scarica il file», con forma()).
// P5 (v30, 02 t98 §9, 04 t98 §7.2): righe di annullate, note di credito, scartate, fatture su carta e Sistema TS; colonna «Collegata a»
// nell'elenco; nello zip anche le note e la copia delle fatture su carta (03 t98 Z23).
(function (g) {
  const CC = () => g.CommCalc, FX = () => g.Fatture, FC = () => g.FattCalc, FP = () => g.FattPdf;
  const MAX_ZIP = 100 * 1024 * 1024; // 03 K4
  const n2 = v => (+v || 0).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' });
  const e2 = v => n2(v) + ' €';
  const gm = d => CC().gm(d);
  const ordinale = q => `${q}° trim.`;
  // stato della pagina (si perde uscendo: il periodo scelto non si ricorda, 02 §2.1)
  let S = null;
  const nuovoStato = origine => ({ origine: origine || 'fat', P: CC().iniziale(today()), dal: '', al: '', errD: {}, sel: { pdf: true, xlsx: true, zip: true }, nota: '', manc: {}, err: {}, lavoro: false, pagine: {}, peso: {} });

  // ---------- dati dell'utente per l'intestazione ----------
  function utente() {
    const pr = D().profilo || {}, em = g.FattNuova ? g.FattNuova.emittente() : {};
    return { nome: FC().testo([pr.nome, pr.cognome].filter(Boolean).join(' '), 80), piva: em.piva || '', cf: FC().testo(pr.cf, 16).toUpperCase() };
  }
  const sanitaria = () => !!(g.Piva && g.Piva.conf && g.Piva.conf().sanitaria === true);
  const R = () => CC().resoconto(FX().vive(), S.P, today());

  // ======================= pagina (02 §2) =======================
  const pulsante = () => '<button type="button" class="btn ghost" data-comm="apri">Per il commercialista</button>';
  function apri(origine) { S = nuovoStato(origine); if (typeof vaiA === 'function') vaiA('com'); else { tab = 'com'; render(); } }
  function indietro() { const o = S ? S.origine : 'fat'; S = null; if (o === 'tas') { if (typeof vaiA === 'function') vaiA('tas'); } else if (FX().apriPagina) FX().apriPagina(); }

  // «nel 3° trimestre 2026», «a dicembre 2026», «nel 2026», «dal 15/07/2026 al 30/09/2026» (già senza caratteri da sfuggire)
  const nel = P => P.tipo === 'M' ? 'a ' + P.titolo : P.tipo === 'D' ? P.titolo : 'nel ' + P.titolo;
  const kv = (a, b, cls = '') => `<div class="kv${cls ? ' ' + cls : ''}"><span>${a}</span><b>${b}</b></div>`;
  const nE = (n, v) => `${n} · ${e2(v)}`;
  const frNC = r => `Numeri mancanti fra le note su carta nel ${r.numeri.anno}: ${r.mancantiNC.map(n => 'NC ' + n).join(', ')}.`;
  const nMeno = (n, v) => `${n} · − ${e2(Math.abs(v))}`;
  // riga del Sistema TS nel resoconto (02 t98 §9: documento per il commercialista, qui i numeri vanno bene)
  const fraseTS = t => `Fatture su carta pagate nel ${t.anno}: ${t.n} · ${e2(t.tot)}: da comunicare al Sistema TS entro il ${gm(t.entro)}.`;
  // «da vedere con il commercialista» (R-P5-7) e scartata già pagata (SC3)
  const fraseC2 = n => `⚠ Nota ${FX().nome(n)} su fattura già pagata (o parziale): da vedere con il commercialista. Importo − ${e2(Math.abs(n.totali.totale))}, fuori dai totali.`;
  function htmlPeriodo() {
    const P = S.P, T = [['T', 'Trimestre'], ['M', 'Mese'], ['A', 'Anno'], ['D', 'Dal… al…']];
    let h = `<div class="card cmper"><h3>Periodo</h3><div class="fafil" role="radiogroup" aria-label="Periodo">${T.map(([k, t]) => `<button type="button" class="fapill${P.tipo === k ? ' on' : ''}" role="radio" aria-checked="${P.tipo === k}" data-cmtipo="${k}">${t}</button>`).join('')}</div>`;
    if (P.tipo === 'D') {
      h += `<div class="g2"><div><label for="cmDal">Dal</label><input type="date" id="cmDal" value="${esc(S.dal || P.da)}" max="${today()}" aria-describedby="cmDalErr"><p class="sm err pverr" id="cmDalErr" role="alert"${S.errD.dal ? '' : ' hidden'}>${esc(S.errD.dal || '')}</p></div>
        <div><label for="cmAl">Al</label><input type="date" id="cmAl" value="${esc(S.al || P.a)}" max="${today()}" aria-describedby="cmAlErr"><p class="sm err pverr" id="cmAlErr" role="alert"${S.errD.al ? '' : ' hidden'}>${esc(S.errD.al || '')}</p></div></div>`;
    } else {
      const nomi = { T: ['Trimestre prima', 'Trimestre dopo'], M: ['Mese prima', 'Mese dopo'], A: ['Anno prima', 'Anno dopo'] }[P.tipo];
      const avanti = CC().puoAvanti(P, today());
      h += `<div class="monthbar cmsel"><button class="ib" data-cmpasso="-1" aria-label="${nomi[0]}">‹</button><span class="cmtit" aria-live="polite"><b>${esc(P.titolo)}</b>${P.sotto ? `<small>${esc(P.sotto)}</small>` : ''}</span><button class="ib" data-cmpasso="1" aria-label="${nomi[1]}"${avanti ? '' : ' disabled'}>›</button></div>`;
    }
    return h + `<p class="sm muted" id="cmPerNota"${P.a >= today() ? '' : ' hidden'}>${notaPer(P)}</p></div>`;
  }
  const notaPer = P => `${{ T: 'Il trimestre', M: 'Il mese', A: 'L’anno', D: 'Il periodo' }[P.tipo]} non è ancora finito: ci sono le fatture fino a oggi.`;
  function htmlDentro(r) {
    let h = '<div class="card cmdentro"><h3>Cosa c’è dentro</h3>';
    if (r.vuoto && !r.pf.aperti.length && !r.pf.pagatiSenza.length) return h + `<p>Nessuna fattura ${nel(S.P)}. Scegli un altro periodo, oppure allega le fatture fatte con un altro programma.</p>${g.FattAllega ? '<div class="acts"><button type="button" class="btn ghost" data-faallega="">📂 Allega una fattura</button></div>' : ''}</div>`;
    if (r.vuoto && !r.pf.pagatiSenza.length) h += `<p>${(s => s[0].toUpperCase() + s.slice(1))(nel(S.P))} ci sono solo pro-forma: non sono fatture e nel resoconto stanno a parte.</p>`;
    else {
      h += kv('Emesse', nE(r.emesse.n, r.emesse.tot));
      if (r.annullate.n) h += kv('· di cui annullate con nota', nE(r.annullate.n, r.annullate.tot), 'cmsub');
      if (r.note.n) h += kv('Note di credito', nMeno(r.note.n, r.note.tot));
      h += kv('Incassate', nE(r.incassate.n, r.incassate.tot), 'big cminc');
      if (r.ritenute) h += kv('· di cui ritenute', e2(r.ritenute), 'cmsub');
      if (r.contributi) h += kv('· di cui contributi trattenuti', e2(r.contributi), 'cmsub');
      if (r.incassate.pfN) h += kv('· di cui pro-forma pagati senza fattura', nE(r.incassate.pfN, r.incassate.pfTot), 'cmsub');
      if (Math.abs(r.ricevute - r.incassate.tot) > 0.004) h += kv('Ricevute (soldi arrivati)', e2(r.ricevute));
      h += kv(`Da incassare al ${gm(r.al)}`, nE(r.daIncassare.n, r.daIncassare.tot));
      if (r.scartateR.n) h += kv('Scartate da rimandare', nE(r.scartateR.n, r.scartateR.tot));
      if (r.carta.n) h += kv('Fatture su carta', `${nE(r.carta.n, r.carta.tot)}<small class="sm muted" style="display:block;font-weight:400">bollo con marca, fuori dal conto</small>`);
      h += kv('Bolli', nE(r.bolliN, r.bolliImp));
      if (r.ts) h += `<p class="sm">${esc(fraseTS(r.ts))}</p>`;
    }
    if (r.pf.aperti.length) h += `<div class="cmsep"></div>` + kv('Pro-forma aperti (a parte)', nE(r.pf.aperti.length, r.pf.apertiTot), 'cmpf');
    h += '<p class="sm muted">Emesse per data della fattura, incassate per data di incasso: le incassate sono i ricavi del periodo. I pro-forma non sono fatture e stanno a parte.</p>';
    if (!avvisi(r).some(a => a.warn)) h += '<p class="sm cmok">✓ Numeri senza buchi, tutte le fatture hanno il file.</p>';
    return h + '</div>';
  }
  // ---------- Da controllare (02 §2.3, A1-A8) ----------
  const btnApri = (id, t) => `<button type="button" class="btn ghost sm" data-cmapri="${esc(id)}">${esc(t)}</button>`;
  function avvisi(r) {
    const A = [], N = r.numeri, y = N.anno;
    if (N.mancanti) A.push({ warn: true, t: `⚠ Numeri mancanti nel ${y}: ${N.mancantiTesto}. Se le hai fatte con un altro programma, allegale.`, b: g.FattAllega ? '<button type="button" class="btn ghost sm" data-faallega="">Allega una fattura</button>' : '' });
    if (r.mancantiNC.length) A.push({ warn: true, t: `⚠ ${frNC(r)}` }); // 04 t98 SN6
    for (const d of N.doppi) A.push({ warn: true, t: `⚠ Numero doppio: ${d.nome} (${d.n} fatture). Controlla quale è giusta: un doppione si toglie con «L’ho salvata per sbaglio».`, b: btnApri(d.fatture[0].id, `Apri le fatture ${d.nome}`) });
    if (r.senzaFile.length) {
      const L = r.senzaFile.map(f => FX().nome(f)), t = L.length > 5 ? L.slice(0, 5).join(', ') + ` e altre ${L.length - 5}` : L.join(', ');
      A.push({ warn: true, t: L.length === 1 ? `⚠ Senza file: ${t}. Allega il PDF o l’XML: nello zip manca.` : `⚠ Senza file: ${t}.`, b: L.length === 1 ? btnApri(r.senzaFile[0].id, `Apri la ${L[0]}`) : '' });
    }
    for (const x of r.pf.pagatiSenza) A.push({ warn: true, t: `⚠ Manca la fattura elettronica per ${FX().nome(x.f)}: andava fatta entro il ${gm(x.entro)}.`, b: btnApri(x.f.id, `Apri il ${FX().nome(x.f)}`) });
    for (const f of r.senzaBollo) A.push({ warn: true, t: `⚠ La fattura ${FX().nome(f)} supera 77,47 € ma non ha il bollo: l’Agenzia potrebbe metterla nell’elenco B.`, b: btnApri(f.id, `Apri la ${FX().nome(f)}`) });
    for (const f of r.scartate) A.push({ warn: true, t: f.stato === 'pagata' ? `⚠ ${FX().nome(f)} scartata: rimandala.` : `⚠ La ${FX().nome(f)} è scartata dallo SdI: nel resoconto è da incassare e fuori dai bolli finché non la rimandi.`, b: btnApri(f.id, `Apri la ${FX().nome(f)}`) });
    for (const n of r.noteC2) A.push({ warn: true, t: fraseC2(n), b: btnApri(n.id, `Apri la nota ${FX().nome(n)}`) });
    if (r.ritenute) A.push({ warn: false, t: `Ritenute subite nel periodo: ${e2(r.ritenute)}. Chiedi ai clienti la certificazione (di solito la CU): servono al commercialista.` });
    const u = utente();
    if (!u.piva) A.push({ warn: true, t: '⚠ Nel resoconto manca la tua partita IVA. Scrivila in Impostazioni → Partita IVA → Per le fatture.', b: '<button type="button" class="btn ghost sm" data-cmvai="fatt">Apri Per le fatture</button>' });
    if (!u.nome) A.push({ warn: true, t: '⚠ Nel resoconto manca il tuo nome. Scrivilo in Account → I tuoi dati.', b: '<button type="button" class="btn ghost sm" data-cmvai="dati">Apri I tuoi dati</button>' });
    return A;
  }
  function htmlControlli(r) {
    const A = avvisi(r); if (!A.length) return '';
    return `<div class="card cmctl"><h3>Da controllare</h3>${A.map(a => `<div class="cmav" role="status"><p class="sm ${a.warn ? 'faavv' : 'muted'}">${esc(a.t)}</p>${a.b ? `<div class="acts cmava">${a.b}</div>` : ''}</div>`).join('')}</div>`;
  }
  // ---------- Bolli (02 §2.4) ----------
  function righeBolli(r, conPulsanti) {
    const L = []; if (!r.bolli.length) return L;
    const anno = r.P.tipo === 'A';
    if (anno) { for (const b of r.bolli) L.push({ kv: [`Bolli del ${b.q}° trimestre`, nE(b.n, b.imp)] }); L.push({ kv: ['Totale', nE(r.bolli.reduce((a, b) => a + b.n, 0), r.bolli.reduce((a, b) => a + b.imp, 0))] }); }
    else { const b = r.bolli[0]; if (!b.n) L.push({ p: `Nessuna fattura con il bollo nel ${b.q}° trimestre.` }); else L.push({ kv: [`Bolli del ${b.q}° trimestre`, nE(b.n, b.imp)] }); }
    const oggi = today();
    if (r.proposta) {
      L.push({ prox: `Entro il ${gm(r.proposta.data)}: ${e2(r.proposta.imp)} (1°, 2° e 3° trimestre).${r.P.anno > 2026 ? ' Salvo proroghe.' : ''}` });
      L.push({ p: `Puoi anche pagare ogni trimestre alla sua scadenza (${CC().ggmm(r.proposta.s1)} e ${CC().ggmm(r.proposta.s2)}).` });
      if (anno) { const b4 = r.bolli[3]; L.push({ prox: `Scadenza del 4° trimestre: ${gm(b4.scad.data)}${b4.scad.proroghe ? ' (salvo proroghe)' : ''} · codice tributo ${b4.scad.codice}.` }); }
    } else {
      for (const b of anno ? r.bolli : [r.bolli[0]]) {
        L.push({ prox: `Scadenza del ${b.q}° trimestre: ${gm(b.scad.data)}${b.scad.proroghe ? ' (salvo proroghe)' : ''} · codice tributo ${b.scad.codice}.` });
        if (b.scad.data < oggi) L.push({ p: 'Scadenza passata.', mut: true });
      }
    }
    L.push({ p: 'È un controllo: l’importo ufficiale lo calcola l’Agenzia nel tuo cassetto fiscale (Fatture e Corrispettivi).' });
    for (const b of r.bolli) for (const f of b.fine3) L.push({ warn: `⚠ La fattura ${FX().nome(f)} del ${gm(f.data)} potrebbe contare nel trimestre dopo, se lo SdI l’ha consegnata dopo il ${CC().ggmm(b.fineTrim)}.` });
    return L;
  }
  function htmlBolli(r) {
    if (!r.bolli.length) return '';
    return `<div class="card cmbolli"><h3>Bolli da pagare<span class="stima">controllo</span></h3>${righeBolli(r).map(x => x.kv ? kv(esc(x.kv[0]), esc(x.kv[1])) : x.prox ? `<p class="prox">${esc(x.prox)}</p>` : x.warn ? `<p class="sm faavv">${esc(x.warn)}</p>` : `<p class="sm${x.mut ? ' muted' : ''}">${esc(x.p)}</p>`).join('')}</div>`;
  }
  // ---------- File da consegnare (02 §2.5) ----------
  function htmlFile(r) {
    const N = CC().nomi(S.P), nf = [...r.emesseL, ...r.noteL].filter(CC().haFile).length;
    const pag = S.pagine[S.P.sigla], peso = S.peso[S.P.sigla];
    const subPdf = r.vuoto && !r.pf.aperti.length && !r.pf.pagatiSenza.length ? `${pag ? (pag === 1 ? '1 pagina · ' : `${pag} pagine · `) : ''}nessuna fattura` : `${pag ? (pag === 1 ? '1 pagina · ' : `${pag} pagine · `) : ''}totali, elenco${r.bolli.length ? ', bolli' : ''} e controlli`;
    const subZip = nf ? `resoconto, elenco e ${nf === 1 ? '1 file' : nf + ' file'} delle fatture${peso ? ' · ' + mb(peso) : ''}` : 'resoconto ed elenco, nessuna fattura';
    const riga = (k, tit, nome, sub) => `<div class="cmfrow"><label class="cmfc"><input type="checkbox" data-cmsel="${k}"${S.sel[k] ? ' checked' : ''}${S.lavoro ? ' disabled' : ''}><span><b>${tit}</b><br><span class="cmfn">${esc(nome)}</span><br><span class="sm muted" id="cmSub_${k}">${esc(sub)}</span></span></label><button type="button" class="btn ghost sm" data-cmscarica="${k}" aria-label="Scarica ${esc(nome)}"${S.lavoro ? ' disabled' : ''}>Scarica</button></div>` +
      (S.err[k] ? `<p class="sm err" role="alert">${esc(S.err[k])}</p>` : '');
    let h = '<div class="card cmfile"><h3>File da consegnare</h3>' + riga('pdf', 'Resoconto (PDF)', N.pdf, subPdf) + riga('xlsx', 'Elenco per Excel', N.xlsx, r.vuoto ? 'nessuna fattura' : 'una riga per documento') + riga('zip', 'Tutto in uno zip', N.zip, subZip);
    const manc = S.manc[S.P.sigla];
    if (manc && manc.length) h += `<p class="sm faavv" role="status">⚠ ${manc.length === 1 ? '1 file non c’è: lo zip si fa senza. Nel resoconto è nella sezione «Fatture senza file».' : `${manc.length} file non ci sono: lo zip si fa senza. Nel resoconto sono nella sezione «Fatture senza file».`}</p>${!navigator.onLine ? '<div class="acts cmava"><button type="button" class="btn ghost sm" data-cmriprova="">Riprova</button></div>' : ''}`;
    h += `<p class="sm cmk12">${sanitaria() ? 'Dentro ci sono i dati dei tuoi clienti e dei tuoi pazienti (nomi, partite IVA, codici fiscali). Mandali solo al tuo commercialista.' : 'Dentro ci sono i dati dei tuoi clienti (nomi, partite IVA, codici fiscali). Mandali solo al tuo commercialista.'}</p>`;
    const nessuno = !S.sel.pdf && !S.sel.xlsx && !S.sel.zip;
    h += `<div class="acts"><button type="button" class="btn" data-cminvia=""${nessuno || S.lavoro ? ' disabled' : ''}>${S.lavoro ? 'Preparazione dei file…' : 'Invia al commercialista'}</button></div>`;
    if (S.nota) h += `<p class="sm muted cmnota">${esc(S.nota)}</p>`;
    return h + '</div>';
  }
  const mb = b => b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toLocaleString('it-IT', { maximumFractionDigits: 1 })} MB`;

  function renderPagina() {
    const box = $('comBody'); if (!box) return;
    if (!S) S = nuovoStato('fat');
    const r = R();
    box.innerHTML = `<div class="monthbar"><h2>Per il commercialista</h2></div>` + htmlPeriodo() + `<div id="cmResto">${htmlResto(r)}</div>`;
    stime(r);
  }
  const htmlResto = r => htmlDentro(r) + htmlControlli(r) + htmlBolli(r) + htmlFile(r);
  // solo le schede sotto il periodo: le date di Dal… al… restano quelle che l'utente sta toccando (fuoco e selettore della data)
  function renderResto() {
    const box = $('cmResto'); if (!box || !S) return renderPagina();
    const r = R(); box.innerHTML = htmlResto(r); const n = $('cmPerNota'); if (n) { n.textContent = notaPer(S.P); n.hidden = !(S.P.a >= today()); }
    stime(r);
  }
  // numero di pagine del PDF e peso dello zip (dai file sul telefono), calcolati dopo e scritti nella riga .sm
  let stimaN = 0;
  async function stime(r) {
    const k = S.P.sigla, mio = ++stimaN;
    if (S.pagine[k] == null) { try { const p = await disegnaPdf(r, [], true); if (mio === stimaN && S && S.P.sigla === k) { S.pagine[k] = p; const e = $('cmSub_pdf'); if (e) e.textContent = (p === 1 ? '1 pagina · ' : `${p} pagine · `) + e.textContent; } } catch (e) { } }
    if (S && S.peso[k] == null) { try { const b = await pesoLocale(r); if (b && mio === stimaN && S && S.P.sigla === k) { S.peso[k] = b; const e = $('cmSub_zip'); if (e && !/ · \d/.test(e.textContent)) e.textContent += ' · ' + mb(b); } } catch (e) { } }
  }
  async function pesoLocale(r) {
    let tot = 0;
    for (const f of [...r.emesseL, ...r.noteL]) {
      if (!CC().haFile(f)) continue;
      const k = FP().soloFile(f) ? FP().chiaveAll(f.id) : 'fatt|' + f.id; // su carta: la copia pesa come l'originale
      const x = await g.soldiriniFile.fget(k).catch(() => null); if (!x || !x.blob) return 0; tot += x.blob.size;
      if (!FP().soloFile(f) && f.allegato) { const y = await g.soldiriniFile.fget(FP().chiaveAll(f.id)).catch(() => null); if (!y || !y.blob) return 0; tot += y.blob.size; }
    }
    return tot;
  }

  // ======================= file =======================
  // ---------- resoconto PDF (02 §4, 03 K15-K16): pdf-lib, testo vero, stile di pagineReport, nessun nome dell'app sulla pagina ----------
  const PX = 0.75; // 1 px del modello di pagineReport (794 px = A4) in punti
  async function disegnaPdf(r, mancanti, soloPagine) {
    const L = await pdfLib(); const { PDFDocument, StandardFonts, rgb } = L;
    const doc = await PDFDocument.create({ updateMetadata: false });
    const F = await doc.embedFont(StandardFonts.Helvetica), B = await doc.embedFont(StandardFonts.HelveticaBold);
    const ok = new Set(F.getCharacterSet());
    const pulito = s => [...String(s ?? '').normalize('NFC').replace(/[   ]/g, ' ').replace(/−/g, '-')].map(c => ok.has(c.codePointAt(0)) ? c : '?').join('');
    const A4 = [595.28, 841.89], ML = 40 * PX, W = 714 * PX, TOP = 46 * PX, BASSO = 56 * PX, RH = 18 * PX, FS = 8.4, FS0 = FS;
    const NERO = rgb(0x2a / 255, 0x2c / 255, 0x30 / 255), INK = rgb(0.067, 0.067, 0.067), GR = rgb(0x55 / 255, 0x55 / 255, 0x55 / 255), LINEA = rgb(0xd8 / 255, 0xde / 255, 0xdc / 255), FONDO = rgb(0xec / 255, 0xeb / 255, 0xe8 / 255), FONDO2 = rgb(0xf3 / 255, 0xf6 / 255, 0xf5 / 255);
    const pagine = []; let pg, y;
    const nuova = () => { pg = doc.addPage(A4); pagine.push(pg); y = A4[1] - TOP; };
    const spazio = h => { if (y - h < BASSO) { nuova(); return true; } return false; };
    const larg = (s, f, z) => f.widthOfTextAtSize(pulito(s), z);
    const taglia = (s, f, z, w) => { s = pulito(s); if (f.widthOfTextAtSize(s, z) <= w) return s; while (s.length > 1 && f.widthOfTextAtSize(s + '…', z) > w) s = s.slice(0, -1); return s + '…'; };
    const testo = (s, x, yy, f = F, z = FS, c = INK) => pg.drawText(pulito(s), { x, y: yy, font: f, size: z, color: c });
    function avvolgi(s, f, z, w) { const out = []; let riga = ''; for (const p of pulito(s).split(' ')) { const t = riga ? riga + ' ' + p : p; if (f.widthOfTextAtSize(t, z) <= w || !riga) riga = t; else { out.push(riga); riga = p; } } if (riga) out.push(riga); return out; }
    const para = (s, { f = F, z = FS, c = INK, dopo = 3 } = {}) => { for (const l of avvolgi(s, f, z, W)) { spazio(z * 1.3); testo(l, ML, y - z, f, z, c); y -= z * 1.3; } y -= dopo; };
    const titoloSez = s => { spazio(32 * PX + RH * 2); y -= 14 * PX; testo(s, ML, y - 11.5, B, 11.5, NERO); y -= 11.5 + 6 * PX; };
    // tabella: cols [{t, w(px), al}]; righe = array di valori; opz {piede, grassetto:Set di indici}
    function tabella(cols, righe, opz = {}) {
      const FS = opz.fs || FS0, ws = cols.map(c => c.w * PX), xs = []; let x = ML; for (const w of ws) { xs.push(x); x += w; }
      const tw = ws.reduce((a, b) => a + b, 0);
      const riga = (vals, f, sfondo, bordo) => {
        if (sfondo) pg.drawRectangle({ x: ML, y: y - RH, width: tw, height: RH, color: sfondo });
        vals.forEach((v, i) => { const s = taglia(v ?? '', f, FS, ws[i] - 4 * PX); if (cols[i].al === 'right') testo(s, xs[i] + ws[i] - 2 * PX - f.widthOfTextAtSize(s, FS), y - RH / 2 - FS * 0.35, f, FS); else testo(s, xs[i] + 2 * PX, y - RH / 2 - FS * 0.35, f, FS); });
        pg.drawLine({ start: { x: ML, y: y - RH }, end: { x: ML + tw, y: y - RH }, thickness: bordo || 0.75, color: bordo ? NERO : LINEA }); y -= RH;
      };
      const testa = () => riga(cols.map(c => c.t), B, FONDO, 1.1);
      if (spazio(RH * 2)) { } testa();
      righe.forEach((v, k) => { if (spazio(RH)) testa(); riga(v, opz.grassetto && opz.grassetto.has(k) ? B : F); });
      if (opz.piede) { if (spazio(RH)) testa(); riga(opz.piede, B, FONDO2, 1.1); }
    }
    nuova();
    const P = r.P, u = utente();
    // 4.1 intestazione
    const tit = P.tipo === 'T' ? `Resoconto fatture · ${P.titolo}` : P.tipo === 'M' ? `Resoconto fatture · ${P.titolo}` : P.tipo === 'A' ? `Resoconto fatture · anno ${P.titolo}` : 'Resoconto fatture';
    testo(taglia(tit, B, 17, W), ML, y - 17, B, 17, NERO); y -= 17 + 5;
    testo(`dal ${gm(P.da)} al ${gm(P.a)}`, ML, y - 9.5, F, 9.5); y -= 9.5 + 4;
    para([u.nome, u.piva ? 'P.IVA ' + u.piva : '', u.cf ? 'C.F. ' + u.cf : '', 'Regime forfettario', 'creato il ' + gm(today())].filter(Boolean).join(' · '), { z: 9.5, dopo: 2 });
    para('Emesse per data della fattura; incassate per data di incasso (principio di cassa): le incassate sono i ricavi del periodo. Pro-forma a parte.', { c: GR, dopo: 4 });
    // 4.2 totali
    titoloSez('1 · Totali');
    const T = [['Emesse nel periodo', String(r.emesse.n), n2(r.emesse.tot)]];
    if (r.annullate.n) T.push(['· di cui annullate con nota di credito', String(r.annullate.n), n2(r.annullate.tot)]);
    if (r.note.n) T.push(['Note di credito', String(r.note.n), '-' + n2(Math.abs(r.note.tot))]);
    T.push(['Incassate nel periodo', String(r.incassate.n), n2(r.incassate.tot)]);
    if (r.ritenute) T.push(['· di cui ritenute subite', '', n2(r.ritenute)]);
    if (r.contributi) T.push(['· di cui contributi trattenuti', '', n2(r.contributi)]);
    if (r.incassate.pfN) T.push(['· di cui pro-forma pagati senza fattura', String(r.incassate.pfN), n2(r.incassate.pfTot)]);
    if (Math.abs(r.ricevute - r.incassate.tot) > 0.004) T.push(['Ricevute (incassate meno ritenute)', '', n2(r.ricevute)]);
    T.push([`Da incassare al ${gm(r.al)}`, String(r.daIncassare.n), n2(r.daIncassare.tot)]);
    if (r.scartateR.n) T.push(['Scartate da rimandare', String(r.scartateR.n), n2(r.scartateR.tot)]);
    if (r.carta.n) T.push(['Fatture su carta (bollo con marca, fuori dal conto)', String(r.carta.n), n2(r.carta.tot)]);
    if (r.pf.aperti.length) T.push(['Pro-forma aperti (non sono fatture)', String(r.pf.aperti.length), n2(r.pf.apertiTot)]);
    tabella([{ t: 'Voce', w: 310 }, { t: 'N.', w: 44, al: 'right' }, { t: 'Importo', w: 88, al: 'right' }], T, { grassetto: new Set([T.findIndex(x => x[0] === 'Incassate nel periodo')]) });
    if (r.ts) { y -= 4; para(fraseTS(r.ts)); }
    // 4.3 elenco
    titoloSez('2 · Elenco dei documenti');
    const conContr = r.righe.some(x => x.contributi);
    // colonne di 02 §4.3, ritoccate perché le date e «emessa nel 2° trim.» entrino intere con il testo a 7,4 pt
    const cols = [{ t: 'N.', w: 46 }, { t: 'Data', w: 54 }, { t: 'Cliente', w: conContr ? 62 : 98 }, { t: 'Compenso', w: 56, al: 'right' }, { t: 'Rivalsa', w: 44, al: 'right' }, { t: 'Bollo', w: 34, al: 'right' }, { t: 'Totale', w: 56, al: 'right' }, { t: 'Ritenuta', w: 46, al: 'right' },
      ...(conContr ? [{ t: 'Contributi', w: 48, al: 'right' }] : []), { t: 'Incassata il', w: 58 }, { t: 'Tipo', w: conContr ? 80 : 92 }, { t: 'Periodo e note', w: 94 }, { t: 'File', w: 36 }]; // 714 px in tutto
    const manc = new Map((mancanti || []).map(m => [m.f.id, m.motivo]));
    // P5: per note e annullate il collegamento («annulla la 18/2026», «annullata: N1»)
    const periodoDi = x => x.nota ? (x.f.effetto === 'c1' ? `annulla la ${x.collegata}` : x.collegata ? `riferita alla ${x.collegata}` : 'da vedere') : x.annullata ? `annullata: ${x.collegata}` : !x.prima ? '' : x.f.data.slice(0, 4) === P.da.slice(0, 4) && P.tipo !== 'A' ? `emessa nel ${ordinale(CC().trimDi(x.f.data).q)}` : `emessa nel ${x.f.data.slice(0, 4)}`;
    const v0 = v => v ? n2(v) : '';
    const righe = r.righe.map(x => [x.nome, gm(x.data), x.cliente.nome || '', n2(x.compenso), v0(x.rivalsa), x.bolloTuo ? '2,00*' : v0(x.bollo), n2(x.totale), v0(x.ritenuta), ...(conContr ? [v0(x.contributi)] : []),
      x.stato === 'pagata' ? gm(x.incasso) : x.scartata ? 'scartata' : x.annullata ? 'annullata' : '', x.tipo, periodoDi(x), x.file && !manc.has(x.f.id) ? 'sì' : 'manca']);
    if (righe.length) {
      const t = r.totRighe;
      tabella(cols, righe, { fs: 7.4, piede: ['Totale', '', '', n2(t.compenso), v0(t.rivalsa), v0(t.bollo), n2(t.totale), v0(t.ritenuta), ...(conContr ? [v0(t.contributi)] : []), '', '', '', ''] });
      if (r.righe.some(x => x.bolloTuo)) para('* bollo pagato da te, non nel totale', { c: GR });
      para(r.noteL.length ? 'Il totale comprende solo le fatture emesse nel periodo; le note di credito sono a parte.' : 'Il totale comprende solo le fatture emesse nel periodo.', { c: GR });
    } else para('Nessuna fattura nel periodo.');
    // 4.4 bolli
    if (r.bolli.length) {
      titoloSez('3 · Bolli');
      if (P.tipo === 'A') tabella([{ t: 'Trimestre', w: 110 }, { t: 'Bolli', w: 50, al: 'right' }, { t: 'Importo', w: 80, al: 'right' }, { t: 'Scadenza', w: 120 }, { t: 'Codice tributo', w: 90 }],
        r.bolli.map(b => [`${b.q}° trimestre`, String(b.n), n2(b.imp), gm(b.scad.data) + (b.scad.proroghe ? ' (salvo proroghe)' : ''), b.scad.codice]), { piede: ['Totale', String(r.bolli.reduce((a, b) => a + b.n, 0)), n2(r.bolli.reduce((a, b) => a + b.imp, 0)), '', ''] });
      for (const x of righeBolli(r)) { if (P.tipo === 'A' && x.kv) continue; para(x.kv ? `${x.kv[0]}: ${x.kv[1]}` : x.prox || (x.warn && x.warn.replace(/^⚠ /, '')) || x.p, { f: x.prox ? B : F, c: x.mut ? GR : INK }); }
    }
    // 4.5 controlli, pro-forma e nota
    titoloSez(`${r.bolli.length ? 4 : 3} · Controlli`);
    const N = r.numeri;
    if (!N.mancanti && !N.doppi.length) para(`Numerazione del ${N.anno}: nessun numero mancante o doppio.`);
    if (N.mancanti) para(`Numeri mancanti nel ${N.anno}: ${N.mancantiTesto}.`);
    for (const d of N.doppi) para(`Numero doppio: ${d.nome} (${d.n} fatture).`);
    if (r.mancantiNC.length) para(frNC(r));
    const SF = [...r.senzaFile.map(f => `${FX().nome(f)} · nessun file`), ...(mancanti || []).map(m => `${FX().nome(m.f)} · ${m.motivo}`)];
    if (SF.length) { para('Fatture senza file:', { f: B, dopo: 1 }); for (const s of SF) para(s, { dopo: 1 }); y -= 2; } else para('Tutte le fatture hanno il file.');
    if (r.ritenute) para(`Ritenute subite nel periodo: ${e2(r.ritenute)}. Chiedi ai clienti la certificazione (di solito la CU): servono al commercialista.`);
    for (const f of r.scartate) para(f.stato === 'pagata' ? `${FX().nome(f)} scartata: rimandala.` : `${FX().nome(f)} scartata dallo SdI: da incassare e fuori dai bolli finché non è rimandata.`);
    for (const n of r.noteC2) para(fraseC2(n).replace(/^⚠ /, ''));
    if (r.pf.aperti.length) { para('Pro-forma aperti', { f: B, dopo: 1 }); tabella([{ t: 'N.', w: 70 }, { t: 'Data', w: 70 }, { t: 'Cliente', w: 200 }, { t: 'Totale', w: 80, al: 'right' }], r.pf.aperti.map(f => [FX().nome(f), gm(f.data), f.cliente.nome || '', n2(f.totali.totale)])); y -= 4; }
    if (r.pf.pagatiSenza.length) {
      para('Pro-forma pagati senza fattura', { f: B, dopo: 1 });
      tabella([{ t: 'N.', w: 70 }, { t: 'Pagato il', w: 70 }, { t: 'Cliente', w: 200 }, { t: 'Importo', w: 80, al: 'right' }], r.pf.pagatiSenza.map(x => [FX().nome(x.f), gm(x.f.dataIncasso), x.f.cliente.nome || '', n2(FX().incasso(x.f))])); y -= 4;
      for (const x of r.pf.pagatiSenza) para(`Manca la fattura elettronica per ${FX().nome(x.f)}: andava fatta entro il ${gm(x.entro)}.`);
      para('I pro-forma pagati sono già ricavi: il commercialista ha bisogno delle fatture elettroniche.');
    }
    y -= 6; para('Importi presi dai dati delle fatture inseriti o allegati: confrontali con le fatture elettroniche nel cassetto fiscale.', { c: GR });
    if (soloPagine) return pagine.length;
    pagine.forEach((p, i) => { pg = p; const sx = taglia([u.nome, 'Resoconto ' + P.sigla].filter(Boolean).join(' · '), F, 8, W - 80); testo(sx, ML, 22 * PX, F, 8, GR); const dx = `pagina ${i + 1} di ${pagine.length}`; testo(dx, ML + W - larg(dx, F, 8), 22 * PX, F, 8, GR); });
    const quando = new Date();
    doc.setTitle(CC().nomi(P).pdf.replace(/\.pdf$/, '')); doc.setCreator('Soldirini'); doc.setProducer('Soldirini'); doc.setCreationDate(quando); doc.setModificationDate(quando); doc.setLanguage('it-IT');
    return doc.save();
  }

  // ---------- elenco Excel (02 §4.6, 03 K7-K10): modello tpl/elenco.xlsx, testi inlineStr, numeri come numeri, date come date ----------
  // K8: oltre a FattCalc.testo (controllo e direzione del testo), via U+FFFE, U+FFFF e i surrogati spaiati
  const cella = (s, n = 200) => FC().testo(String(s ?? '').replace(/[￾￿]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, ''), n);
  const num = v => Number.isFinite(+v) ? FC().r2(+v) : null;
  async function creaXlsx(r, mancanti) {
    const b = await XL.Book.open(await tpl('elenco.xlsx'));
    const sh = await b.sheet(0), st = await b.sheet(1);
    const rT = sh.snapshot(2), rTot = sh.snapshot(3); sh.removeRowsFrom(2);
    const manc = new Set((mancanti || []).map(m => m.f.id));
    const idCl = c => cella(c.piva || c.cf || c.ivaEstero || '', 30);
    const stato = x => x.nota ? (x.f.effetto === 'c1' ? 'annulla la fattura' : 'da vedere con il commercialista') : x.annullata ? 'annullata' : x.scartata ? (x.stato === 'pagata' ? 'incassata, scartata' : 'scartata') : x.stato === 'pagata' ? 'incassata' : 'da incassare';
    // tipo: quello dell'archivio; P5 «scartata» al posto del tipo (02 t98 §9)
    const tipo = x => x.scartata ? 'scartata' : x.tipo;
    let n = 2;
    // colonne A-R: «Collegata a» (C) dopo il numero (P5); le note hanno compenso, rivalsa e totale negativi e il loro bollo positivo
    const L = r.righe.map(x => ({ A: cella(tipo(x), 40), B: cella(x.nome, 30), C: cella(x.collegata, 30), D: x.data ? { d: x.data } : null, E: cella(x.cliente.nome, 80), F: idCl(x.cliente), G: num(x.compenso), H: num(x.rivalsa), I: num(x.bollo || (x.bolloTuo ? 2 : 0)),
      J: num(x.ritenuta), K: x.contributi ? num(x.contributi) : null, L: num(x.totale), M: x.ricevuto != null ? num(x.ricevuto) : null, N: stato(x), O: x.incasso ? { d: x.incasso } : null, P: x.trimEm, Q: x.trimInc, R: x.file && !manc.has(x.f.id) ? 'sì' : 'manca' }));
    for (const f of r.pf.aperti) L.push({ A: 'Pro-forma (escluso)', B: cella(FX().nome(f), 30), C: '', D: { d: f.data }, E: cella(f.cliente.nome, 80), F: idCl(f.cliente), G: num(f.totali.compenso), H: num(f.totali.rivalsa), I: null, J: null, K: null, L: num(f.totali.totale), M: null, N: 'pro-forma aperto', O: null, P: CC().sigleTrim(f.data), Q: '', R: 'sì' });
    for (const { f } of r.pf.pagatiSenza) L.push({ A: 'Pro-forma pagato senza fattura', B: cella(FX().nome(f), 30), C: '', D: { d: f.data }, E: cella(f.cliente.nome, 80), F: idCl(f.cliente), G: num(f.totali.compenso), H: num(f.totali.rivalsa), I: null, J: null, K: null, L: num(f.totali.totale), M: num(FX().incasso(f)), N: 'incassata', O: { d: f.dataIncasso }, P: CC().sigleTrim(f.data), Q: CC().sigleTrim(f.dataIncasso), R: 'sì' });
    for (const c of L) sh.placeRow(rT, n++, c);
    const t = r.totRighe;
    sh.placeRow(rTot, n, { A: 'Totale', B: `emesse: ${r.emesse.n}`, G: num(t.compenso), H: num(t.rivalsa), I: num(t.bollo), J: num(t.ritenuta), K: t.contributi ? num(t.contributi) : null, L: num(t.totale) });
    // foglio Totali: intestazione come il PDF, righe del §4.2, poi i bolli
    const u = utente(), s1 = st.snapshot(5), s2 = st.snapshot(6); st.removeRowsFrom(5);
    st.set('A1', cella([u.nome, u.piva ? 'P.IVA ' + u.piva : '', u.cf ? 'C.F. ' + u.cf : '', 'Regime forfettario'].filter(Boolean).join(' · '), 200));
    st.set('A2', `Resoconto fatture · ${r.P.titolo} · dal ${gm(r.P.da)} al ${gm(r.P.a)}`);
    let k = 5; const riga = (tpl, c) => st.placeRow(tpl, k++, c);
    riga(s1, { A: 'Emesse nel periodo', B: r.emesse.n, C: num(r.emesse.tot) });
    if (r.annullate.n) riga(s1, { A: '· di cui annullate con nota di credito', B: r.annullate.n, C: num(r.annullate.tot) });
    if (r.note.n) riga(s1, { A: 'Note di credito', B: r.note.n, C: num(r.note.tot) });
    riga(s2, { A: 'Incassate nel periodo', B: r.incassate.n, C: num(r.incassate.tot) });
    if (r.ritenute) riga(s1, { A: '· di cui ritenute subite', C: num(r.ritenute) });
    if (r.contributi) riga(s1, { A: '· di cui contributi trattenuti', C: num(r.contributi) });
    if (r.incassate.pfN) riga(s1, { A: '· di cui pro-forma pagati senza fattura', B: r.incassate.pfN, C: num(r.incassate.pfTot) });
    if (Math.abs(r.ricevute - r.incassate.tot) > 0.004) riga(s1, { A: 'Ricevute (incassate meno ritenute)', C: num(r.ricevute) });
    riga(s1, { A: `Da incassare al ${gm(r.al)}`, B: r.daIncassare.n, C: num(r.daIncassare.tot) });
    if (r.scartateR.n) riga(s1, { A: 'Scartate da rimandare', B: r.scartateR.n, C: num(r.scartateR.tot) });
    if (r.carta.n) riga(s1, { A: 'Fatture su carta (bollo con marca, fuori dal conto)', B: r.carta.n, C: num(r.carta.tot) });
    if (r.pf.aperti.length) riga(s1, { A: 'Pro-forma aperti (non sono fatture)', B: r.pf.aperti.length, C: num(r.pf.apertiTot) });
    if (r.ts) riga(s1, { A: `Fatture su carta pagate nel ${r.ts.anno}: da comunicare al Sistema TS entro il ${gm(r.ts.entro)}`, B: r.ts.n, C: num(r.ts.tot) });
    for (const bb of r.bolli) riga(s1, { A: `Bolli del ${bb.q}° trimestre`, B: bb.n, C: num(bb.imp), D: { d: bb.scad.data }, E: bb.scad.codice });
    const nomeF = n => n.replace(/[\\/?*[\]:]/g, '-').slice(0, 31);
    return b.build([{ name: nomeF(`Fatture ${r.P.sigla}`), src: 0, sheet: sh }, { name: nomeF(`Totali ${r.P.sigla}`), src: 1, sheet: st }]);
  }

  // ---------- zip (03 K1-K6): resoconto, elenco e i file dei documenti emessi nel periodo, nomi rifatti dall'app ----------
  async function fileDocumenti(r) {
    const out = [], mancanti = [];
    for (const f of [...r.emesseL, ...r.noteL]) {
      if (!CC().haFile(f)) continue; // nella sezione «Fatture senza file» con «nessun file»
      try {
        if (FX().carta(f) || (FX().nota(f) && f.forma === 'carta')) {
          // su carta: l'originale è del paziente; nello zip la copia del professionista (04 t98 §7.2, R-P5-19)
          const b = await FP().crea(f, new Date(f.updatedAt || f.createdAt || Date.now()), { copia: true }); out.push({ nome: FP().nomeFile(f), blob: new Blob([b], { type: 'application/pdf' }) });
        } else if (FP().soloFile(f)) {
          const x = await FP().fileAllegato(f.id, { salva: false });
          if (x && x.blob) out.push({ nome: FP().nomeAll(f), blob: x.blob }); else mancanti.push({ f, motivo: 'non scaricato da Google Drive' });
        } else {
          const x = await FP().blob(f.id); if (x && x.blob) out.push({ nome: FP().nomeFile(f), blob: x.blob }); else mancanti.push({ f, motivo: 'nessun file' });
          if (f.allegato) { const y = await FP().fileAllegato(f.id, { salva: false }).catch(() => null); if (y && y.blob) out.push({ nome: FP().nomeAll(f), blob: y.blob }); else mancanti.push({ f, motivo: 'XML non scaricato da Google Drive' }); }
        }
      } catch (e) { mancanti.push({ f, motivo: 'non scaricato da Google Drive' }); }
    }
    return { out, mancanti };
  }
  class Troppo extends Error { }
  async function creaZip(r) {
    const { out, mancanti } = await fileDocumenti(r);
    const tot = out.reduce((a, x) => a + x.blob.size, 0); if (tot > MAX_ZIP) throw new Troppo();
    const N = CC().nomi(r.P), usati = new Set();
    const pdf = await disegnaPdf(r, mancanti), xlsx = await creaXlsx(r, mancanti);
    if (tot + pdf.length + xlsx.length > MAX_ZIP) throw new Troppo();
    const z = new JSZip(), cart = z.folder(N.cartella);
    cart.file(CC().unico(N.pdf, usati), pdf); cart.file(CC().unico(N.xlsx, usati), xlsx);
    for (const x of out) cart.file(CC().unico(x.nome, usati), x.blob);
    const bytes = await z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
    return { bytes, mancanti };
  }

  // ---------- creare, scaricare, inviare (02 §3, 03 K11-K14) ----------
  const MIME = { pdf: 'application/pdf', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', zip: 'application/zip' };
  const ERR = { pdf: 'Il resoconto non si è creato: riprova. Se succede ancora, chiudi e riapri l’app.', xlsx: 'L’elenco non si è creato: riprova. Se succede ancora, chiudi e riapri l’app.', zip: 'Lo zip non si è creato: riprova. Se succede ancora, chiudi e riapri l’app.' };
  // st = stato della pagina quando si è premuto: se nel frattempo si esce (S = null) o si cambia periodo, il lavoro finisce senza toccare la pagina
  async function crea(k, r, st) {
    // i file che mancano li dice lo zip, per periodo: il resoconto e l'elenco fatti dopo li riportano uguali
    if (k === 'zip') { const z = await creaZip(r); st.manc[r.P.sigla] = z.mancanti; return z.bytes; }
    const m = st.manc[r.P.sigla] || []; return k === 'pdf' ? disegnaPdf(r, m) : creaXlsx(r, m);
  }
  const ridisegna = st => { if (S === st && tab === 'com') renderResto(); };
  async function lavora(st, fn) {
    if (st.lavoro) return; const t = setTimeout(() => { st.lavoro = true; ridisegna(st); }, 300);
    try { await fn(); } finally { clearTimeout(t); st.lavoro = false; ridisegna(st); }
  }
  const TROPPI = 'I file di questo periodo sono troppi per un solo zip. Scegli un periodo più breve, per esempio un mese.';
  async function scarica(k) {
    const st = S, r = R(); st.err = {};
    await lavora(st, async () => {
      let b; try { b = await crea(k, r, st); } catch (e) { st.err[k] = e instanceof Troppo ? TROPPI : ERR[k]; if (!(e instanceof Troppo)) console.warn('Soldirini:', e); return; }
      download(b, CC().nomi(r.P)[k], MIME[k]);
      toast({ pdf: '✓ Resoconto scaricato.', xlsx: '✓ Elenco scaricato: si apre con Excel.', zip: '✓ Zip scaricato.' }[k]);
    });
  }
  const NOMI_MENU = { zip: 'lo zip', xlsx: 'l’elenco', pdf: 'il resoconto' };
  const elenco = t => t.length > 1 ? t.slice(0, -1).join(', ') + ' e ' + t[t.length - 1] : t[0];
  async function invia() {
    const st = S, r = R(), N = CC().nomi(r.P); st.err = {}; st.nota = '';
    const scelti = ['pdf', 'xlsx', 'zip'].filter(k => st.sel[k]); if (!scelti.length) return;
    await lavora(st, async () => {
      // lo zip prima: dice quali file mancano, e il resoconto e l'elenco scelti da soli li riportano uguali
      const ord = scelti.includes('zip') ? ['zip', ...scelti.filter(k => k !== 'zip')] : scelti, file = {};
      for (const k of ord) { try { file[k] = new File([await crea(k, r, st)], N[k], { type: MIME[k] }); } catch (e) { st.err[k] = e instanceof Troppo ? TROPPI : ERR[k]; if (!(e instanceof Troppo)) console.warn('Soldirini:', e); } }
      const pronti = scelti.filter(k => file[k]); if (!pronti.length) return;
      // K13: canShare con il file vero; quello che il menu non accetta si scarica, mai cambiando tipo o estensione
      const puo = k => { try { return !!(navigator.canShare && navigator.canShare({ files: [file[k]] })); } catch (e) { return false; } };
      const si = pronti.filter(puo), no = pronti.filter(k => !si.includes(k));
      for (const k of no) download(file[k], N[k], MIME[k]);
      if (no.length) { const t = elenco(no.map(k => NOMI_MENU[k]));
        st.nota = no.length === 1 ? `Il menu per inviare non accetta ${t}, quindi Soldirini l’ha scaricato: lo trovi nei Download.` : `Il menu per inviare non accetta ${t}, quindi Soldirini li ha scaricati: li trovi nei Download.`; }
      if (si.length) {
        // K11: nel menu solo il nome del documento, mai importi o nomi
        const titolo = (si.includes('zip') ? N.zip : si.includes('pdf') ? N.pdf : N.xlsx).replace(/\.(zip|pdf|xlsx)$/, '');
        try { await navigator.share({ files: si.map(k => file[k]), title: titolo, text: titolo }); }
        catch (e) { if (e && e.name !== 'AbortError') { for (const k of si) download(file[k], N[k], MIME[k]); const t = elenco(si.map(k => NOMI_MENU[k]));
          st.nota = si.length === 1 ? `Il menu per inviare non si è aperto, quindi Soldirini ha scaricato ${t}: lo trovi nei Download.` : `Il menu per inviare non si è aperto, quindi Soldirini ha scaricato ${t}: li trovi nei Download.`; } }
      }
    });
  }

  // ======================= eventi =======================
  function cambiaPeriodo(P) { S.P = P; S.nota = ''; S.err = {}; renderPagina(); }
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.comm === 'apri') { e.preventDefault(); apri(typeof tab !== 'undefined' && tab === 'tas' ? 'tas' : 'fat'); return; }
    if (!b.closest('#v-com')) return;
    if (b.id === 'comBack') { indietro(); return; }
    if (!S) return;
    if (b.dataset.cmtipo) { const k = b.dataset.cmtipo; if (k === S.P.tipo) return; S.errD = {}; S.dal = S.al = ''; cambiaPeriodo(k === 'D' ? CC().periodo('D', { da: S.P.da, a: S.P.a < today() ? S.P.a : today() }) : CC().diTipo(k, S.P.a < today() ? S.P.a : today(), S.P)); $('comBody').querySelector(`[data-cmtipo="${k}"]`)?.focus(); return; }
    if (b.dataset.cmpasso) { const p = +b.dataset.cmpasso; if (p > 0 && !CC().puoAvanti(S.P, today())) return; cambiaPeriodo(CC().sposta(S.P, p)); $('comBody').querySelector(`[data-cmpasso="${p}"]`)?.focus(); return; }
    if (b.dataset.cmapri) { g.FattNuova && g.FattNuova.dettaglio(b.dataset.cmapri); return; }
    if (b.dataset.cmvai === 'fatt') { g.Piva.vaiImpostazioni(); requestAnimationFrame(() => requestAnimationFrame(() => $('pvFatt')?.scrollIntoView({ block: 'start' }))); return; }
    if (b.dataset.cmvai === 'dati') { if (typeof vaiA === 'function') vaiA('pro'); requestAnimationFrame(() => { const d = $('accDati'); if (d) { d.open = true; d.scrollIntoView({ block: 'start' }); } }); return; }
    if (b.dataset.cmscarica) { scarica(b.dataset.cmscarica); return; }
    if (b.hasAttribute('data-cminvia')) { invia(); return; }
    if (b.hasAttribute('data-cmriprova')) { delete S.manc[S.P.sigla]; S.sel.zip = true; scarica('zip'); return; }
  });
  document.addEventListener('change', e => {
    const t = e.target; if (!S || !t.closest || !t.closest('#v-com')) return;
    if (t.dataset.cmsel) { S.sel[t.dataset.cmsel] = t.checked; const inv = $('comBody').querySelector('[data-cminvia]'); if (inv) inv.disabled = !S.sel.pdf && !S.sel.xlsx && !S.sel.zip; }
  });
  // Dal… al…: errori alla perdita del fuoco (P4-5, T12); i campi non si ridisegnano, così il fuoco e il selettore della data restano dove sono
  document.addEventListener('focusout', e => {
    const t = e.target; if (!S || (t.id !== 'cmDal' && t.id !== 'cmAl')) return;
    S.dal = $('cmDal').value; S.al = $('cmAl').value; S.errD = {};
    const oggi = today(), ok = d => FC().dataValida(d);
    if (ok(S.dal) && S.dal > oggi) S.errD.dal = 'Scegli un giorno fino a oggi.';
    if (ok(S.al) && S.al > oggi) S.errD.al = 'Scegli un giorno fino a oggi.';
    else if (ok(S.dal) && ok(S.al) && S.al < S.dal) S.errD.al = `Scegli una data dopo il ${gm(S.dal)}.`;
    for (const k of ['dal', 'al']) { const p = $(k === 'dal' ? 'cmDalErr' : 'cmAlErr'); if (p) { p.textContent = S.errD[k] || ''; p.hidden = !S.errD[k]; } }
    if (ok(S.dal) && ok(S.al) && !S.errD.dal && !S.errD.al) { const P = CC().periodo('D', { da: S.dal, a: S.al }); if (P.sigla !== S.P.sigla) { S.P = P; S.nota = ''; S.err = {}; renderResto(); } }
  });

  // ======================= collegamenti =======================
  if (typeof SUB !== 'undefined') SUB.com = 'rie';
  const _render = render;
  render = function () {
    const r = _render.apply(this, arguments);
    try { if (tab === 'com') { if (!FX().attive()) { tab = 'rie'; return _render.apply(this, arguments); } renderPagina(); } } catch (e) { console.warn('Soldirini:', e); }
    return r;
  };
  // Tasse, scheda «Per il commercialista» (02 §1): sotto una linea tratteggiata, solo con la partita IVA accesa
  if (typeof commHtml === 'function') {
    const _comm = commHtml;
    commHtml = function (y) {
      const h = _comm.apply(this, arguments); if (!FX().attive()) return h;
      return h.replace(/<\/div>$/, '<div class="cmdash"></div><p class="sm" style="margin:0">Fatture della partita IVA: resoconto per trimestre, con i file delle fatture.</p><div class="acts"><button type="button" class="btn ghost" data-comm="apri">Apri il resoconto delle fatture</button></div></div>');
    };
  }
  g.Comm = { pulsante, apri, renderPagina, stato: () => S, disegnaPdf, creaXlsx, creaZip, fileDocumenti, MAX_ZIP };
})(window);
