'use strict';
// ================= Soldirini 48 · F6: lettura e stato delle fatture, senza schermate =================
// Le stesse righe di fatture.js (P2a-P5): lettura dei dati non fidati (clienti, fatture, note di credito), stati (annullata,
// scartata, aperta, contata), incasso, da incassare, mesi occupati, incassi dell'anno. Spostate qui come funzioni pure:
// FattDati.crea(fx) dà le funzioni sui dati di fx = {d, oggi, attive()}; d.fatture e d.clienti, oggi 'AAAA-MM-GG',
// attive(): la partita IVA è accesa. Niente pagina, niente D(), niente orologio; leggere non crea raccolte.
// Le usa fatture.js nel sito e le userà l'app nativa (anche per commcalc.js, che chiede lo stato a Fatture).
(function (g) {
  const FC = () => g.FattCalc;
  function crea(fx) {
    const FT = () => fx.d.fatture || {}, CL = () => fx.d.clienti || {};
    const today = () => fx.oggi, attive = () => !!(typeof fx.attive === 'function' ? fx.attive() : fx.attive);
    const obj = x => x && typeof x === 'object' && !Array.isArray(x);
    const gm = d => FC().dataValida(d) ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : '';
    const gmCorta = d => FC().dataValida(d) ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : '';
    const STATI = ['bozza', 'emessa', 'pagata', 'scartata'], TIPI = ['copia-cortesia', 'pro-forma', 'fattura', 'fattura-carta', 'nota-credito'], TIPI_ALL = ['xml', 'p7m', 'pdf'], TIPI_CL = ['azienda', 'persona', 'estero'];
  
    // ======================= lettura (03 F2: i dati da Drive o da una copia non sono fidati; valore rovinato → campo vuoto) =======================
    const T = (s, n) => FC().testo(s, n);
    function pulisciCliente(r) {
      if (!obj(r)) return null;
      const tipo = TIPI_CL.includes(r.tipo) ? r.tipo : 'azienda';
      const piva = String(r.piva ?? '').replace(/\s/g, ''), cf = String(r.cf ?? '').replace(/\s/g, '').toUpperCase();
      const prov = String(r.prov ?? '').trim().toUpperCase(), naz = String(r.naz ?? '').trim().toUpperCase();
      return {
        tipo, nome: T(r.nome, 80), piva: FC().pivaOk(piva) ? piva : '', cf: FC().cfOk(cf) ? cf : '',
        ivaEstero: T(r.ivaEstero, 30).toUpperCase().replace(/[^A-Z0-9]/g, ''), via: T(r.via, 80), cap: FC().capOk(r.cap) ? String(r.cap) : '',
        comune: T(r.comune, 60), prov: FC().provOk(prov) ? prov : '', naz: FC().nazOk(naz) ? naz : (tipo === 'estero' ? '' : 'IT'),
        // P5 (02 t98 §5): solo per l'estero; «Altra dicitura» è un testo dell'utente (come la descrizione, fino a 200 caratteri)
        ...(tipo === 'estero' ? { lingua: r.lingua === 'it' ? 'it' : 'it-en', dicitura: T(r.dicitura, 200) } : {})
      };
    }
    function leggiCliente(id, r) {
      if (!obj(r) || typeof id !== 'string') return null; const c = pulisciCliente(r);
      return Object.assign(c, { id, pid: typeof r.pid === 'string' ? r.pid : '', deleted: !!r.deleted, deletedAt: +r.deletedAt || 0, updatedAt: +r.updatedAt || 0 });
    }
    function leggiEmittente(e) {
      const piva = String(e.piva ?? '').replace(/\s/g, ''), iban = FC().ibanPulito(e.iban);
      return { nome: T(e.nome, 80), via: T(e.via, 80), comune: T(e.comune, 60), cf: T(e.cf, 16).toUpperCase().replace(/[^A-Z0-9]/g, ''), piva: FC().pivaOk(piva) ? piva : '', iban: FC().ibanOk(iban) ? iban : '' };
    }
    const num = (v, min, max) => { const x = +v; return Number.isFinite(x) && x >= min && x <= max ? x : null; };
    // P5: nota di credito (04 t98 R-P5-5…9): importi negativi, collegata per id alla fattura, con i dati della fattura copiati
    const neg = v => -Math.abs(FC().r2(+v || 0));
    function leggiNota(id, r) {
      const guasta = () => r.deleted ? { id, deleted: true, deletedAt: +r.deletedAt || 0, anno: +r.anno || 0, numero: 0, serie: r.serie === 'NC' ? 'NC' : '', tipoDoc: 'nota-credito', stato: 'emessa', guasta: true } : null;
      const data = FC().dataValida(r.data) ? r.data : '', forma = ['copia', 'all', 'carta'].includes(r.forma) ? r.forma : 'all', carta = forma === 'carta';
      const numero = Number.isInteger(+r.numero) && +r.numero > 0 && +r.numero < 1e6 ? +r.numero : null, numTesto = carta ? '' : T(r.numTesto, 20);
      const S = obj(r.totali) ? r.totali : {}, tot = Number.isFinite(+S.totale) ? +S.totale : NaN;
      if (!data || (carta ? !numero : !numTesto) || !(tot < 0) || tot < -1e9 || typeof r.rif !== 'string' || (!r.rif && r.effetto === 'c1')) return guasta();
      const compenso = neg(S.compenso), rivalsa = neg(S.rivalsa), bv = !carta && +S.bolloDaVersare > 0 ? FC().BOLLO : 0;
      const marca = carta && (S.bolloDovuto === true || +S.bolloDaVersare > 0); // nota su carta: marca da bollo sull'originale, fuori dal conto dei bolli (04 R-P5-6)
      const C = obj(r.cliente) ? r.cliente : {};
      const allegato = !carta && obj(r.allegato) && TIPI_ALL.includes(r.allegato.tipo)
        ? { tipo: r.allegato.tipo, id: typeof r.allegato.id === 'string' && /^[\w-]{1,200}$/.test(r.allegato.id) ? r.allegato.id : '', link: /^https:\/\/(drive|docs)\.google\.com\//.test(r.allegato.link || '') ? r.allegato.link : '' } : null;
      return {
        id, tipoDoc: 'nota-credito', serie: carta ? 'NC' : '', numero: carta ? numero : (/^\d{1,6}$/.test(numTesto) ? +numTesto : null), numTesto, anno: +data.slice(0, 4), data, stato: 'emessa',
        forma, rif: r.rif, rifNome: T(r.rifNome, 30), rifData: FC().dataValida(r.rifData) ? r.rifData : '', effetto: r.effetto === 'c1' ? 'c1' : 'c2', parziale: r.parziale === true, ritenuteFile: r.ritenuteFile === true,
        cliente: Object.assign(pulisciCliente(C) || {}, { id: typeof C.id === 'string' ? C.id : '' }), pid: '', mesi: [],
        righe: (Array.isArray(r.righe) ? r.righe : []).slice(0, 100).filter(obj).map(x => ({ desc: T(x.desc, 200), q: num(x.q, -1e6, 1e6) ?? 0, prezzo: num(x.prezzo, -1e7, 1e7) ?? 0 })),
        regole: { rivalsa: false, bollo: false, prev: 'gs' },
        totali: { compenso, rivalsa, imponibile: FC().r2(compenso + rivalsa), bollo: 0, totale: FC().r2(tot), daIncassare: 0, ricevuto: 0, ritenuta: 0, bolloDaVersare: bv, bolloDovuto: bv > 0 || marca },
        dataIncasso: '', collegata: '', createdAt: +r.createdAt || 0, updatedAt: +r.updatedAt || 0, deleted: !!r.deleted, deletedAt: +r.deletedAt || 0,
        ...(obj(r.emittente) ? { emittente: leggiEmittente(r.emittente) } : {}),
        pdf: obj(r.pdf) && typeof r.pdf.id === 'string' && /^[\w-]{1,200}$/.test(r.pdf.id) ? { id: r.pdf.id, link: /^https:\/\/(drive|docs)\.google\.com\//.test(r.pdf.link || '') ? r.pdf.link : '' } : null,
        daCaricare: r.daCaricare === true, allegato, allDaCaricare: !!allegato && r.allDaCaricare === true
      };
    }
    function leggiFattura(id, r) {
      if (!obj(r) || typeof id !== 'string') return null;
      if (r.tipoDoc === 'nota-credito') return leggiNota(id, r);
      const stato = STATI.includes(r.stato) ? r.stato : null, tipoDoc = TIPI.includes(r.tipoDoc) ? r.tipoDoc : null;
      if (!stato || !tipoDoc) return r.deleted ? { id, deleted: true, deletedAt: +r.deletedAt || 0, anno: +r.anno || 0, numero: +r.numero || 0, serie: r.serie === 'PF' ? 'PF' : '', tipoDoc: tipoDoc || '', stato: stato || '', guasta: true } : null;
      const data = FC().dataValida(r.data) ? r.data : '';
      const anno = data ? +data.slice(0, 4) : num(r.anno, 2000, 2100) || (stato === 'bozza' ? +today().slice(0, 4) : null);
      const numero = Number.isInteger(+r.numero) && +r.numero > 0 && +r.numero < 1e6 ? +r.numero : null;
      const all = tipoDoc === 'fattura', numTesto = all ? T(r.numTesto, 20) || (numero ? String(numero) : '') : '';
      if ((stato !== 'bozza' && (!data || (all ? !numTesto : !numero))) || (all && stato === 'bozza') || !anno) return r.deleted ? { id, deleted: true, deletedAt: +r.deletedAt || 0, anno: anno || 0, numero: numero || 0, serie: tipoDoc === 'pro-forma' ? 'PF' : '', tipoDoc, stato, guasta: true } : null;
      const righe = (Array.isArray(r.righe) ? r.righe : []).slice(0, all ? 500 : 100).filter(obj).map(x => ({
        desc: T(x.desc, 200), q: num(x.q, -1e6, 1e6) ?? 0, prezzo: num(x.prezzo, -1e7, 1e7) ?? 0, ...(typeof x.ym === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(x.ym) ? { ym: x.ym } : {}),
        ...(all && num(x.imp, -1e9, 1e9) != null ? { imp: +x.imp } : {})
      }));
      const R = obj(r.regole) ? r.regole : {};
      const regole = { rivalsa: R.rivalsa === true, bollo: R.bollo !== false, prev: ['gs', 'art', 'com', 'cassa'].includes(R.prev) ? R.prev : 'gs' };
      // O2: fattura dell'ordinario (IVA, ritenuta). Senza regime salvato resta del forfettario (le fatture di prima).
      if (!all && R.regime === 'ord') Object.assign(regole, { regime: 'ord', iva: FC().regoleOrd(R), ritenuta: R.ritenuta === true });
      const pf = tipoDoc === 'pro-forma';
      // totali salvati (03 F24, specifica §2.7): non si ricalcolano; solo se rovinati si rifanno dalle righe e dalle regole salvate
      const calc = FC().totali(righe, regole, regole.prev, pf), S = obj(r.totali) ? r.totali : null;
      // P3: totali di una fattura allegata (scritti dal file o a mano: non si rifanno dalle righe). Rovinati → la voce non si legge.
      let totAll = null, trattenute = [];
      if (all) {
        const v = k => S && Number.isFinite(+S[k]) ? +S[k] : null;
        if (v('totale') == null || !(v('totale') > 0) || v('totale') > 1e9) return r.deleted ? { id, deleted: true, deletedAt: +r.deletedAt || 0, anno, numero: numero || 0, numTesto, serie: '', tipoDoc, stato, guasta: true } : null;
        trattenute = (Array.isArray(r.trattenute) ? r.trattenute : []).slice(0, 20).filter(x => obj(x) && /^RT0[1-6]$/.test(x.tipo) && Number.isFinite(+x.importo) && +x.importo > 0).map(x => ({ tipo: x.tipo, importo: FC().r2(+x.importo) }));
        const tot = FC().r2(v('totale')), rit = FC().r2(trattenute.reduce((a, x) => a + x.importo, 0)), ric = v('ricevuto');
        totAll = { compenso: FC().r2(v('compenso') || 0), rivalsa: FC().r2(v('rivalsa') || 0), imponibile: FC().r2((v('compenso') || 0) + (v('rivalsa') || 0)), bollo: FC().r2(v('bollo') || 0),
          totale: tot, ritenuta: rit, ricevuto: ric != null && ric > 0 && ric <= tot ? FC().r2(ric) : FC().r2(tot - rit) > 0 ? FC().r2(tot - rit) : tot,
          bolloDaVersare: v('bolloDaVersare') > 0 ? FC().BOLLO : 0, bolloDovuto: v('bolloDaVersare') > 0, rivalsaNome: T(S.rivalsaNome, 40), ...(v('iva') > 0 ? { iva: FC().r2(v('iva')) } : {}) };
        totAll.daIncassare = totAll.ricevuto;
      }
      const ord = regole.regime === 'ord', kOrd = ord ? ['iva', 'ritenuta', 'ricevuto'] : [];
      const totali = totAll || (ord && S && ['compenso', 'rivalsa', 'imponibile', 'bollo', 'totale', 'bolloDaVersare', ...kOrd].every(k => Number.isFinite(+S[k]))
        ? { compenso: +S.compenso, rivalsa: +S.rivalsa, imponibile: +S.imponibile, aliq: regole.iva.aliq, iva: +S.iva, ivaDebito: regole.iva.split || regole.iva.reverse ? 0 : +S.iva, bollo: +S.bollo, totale: +S.totale,
          ritenuta: +S.ritenuta, ricevuto: +S.ricevuto, daIncassare: +S.ricevuto, bolloDaVersare: +S.bolloDaVersare, bolloDovuto: +S.bolloDaVersare > 0 || (pf && +S.bollo > 0) || !!S.bolloDovuto } : null)
        || (!ord && S && ['compenso', 'rivalsa', 'imponibile', 'bollo', 'totale', 'bolloDaVersare'].every(k => Number.isFinite(+S[k]))
        ? { compenso: +S.compenso, rivalsa: +S.rivalsa, imponibile: +S.imponibile, bollo: +S.bollo, totale: +S.totale, daIncassare: +S.totale, bolloDaVersare: +S.bolloDaVersare, bolloDovuto: +S.bolloDaVersare > 0 || (pf && +S.bollo > 0) || !!S.bolloDovuto, ritenuta: 0 } : calc);
      const C = obj(r.cliente) ? r.cliente : {};
      const dataIncasso = FC().dataValida(r.dataIncasso) && r.dataIncasso <= today() ? r.dataIncasso : '';
      const allegato = (all || tipoDoc === 'copia-cortesia') && obj(r.allegato) && TIPI_ALL.includes(r.allegato.tipo) && (r.allegato.tipo !== 'pdf' || all)
        ? { tipo: r.allegato.tipo, id: typeof r.allegato.id === 'string' && /^[\w-]{1,200}$/.test(r.allegato.id) ? r.allegato.id : '', link: /^https:\/\/(drive|docs)\.google\.com\//.test(r.allegato.link || '') ? r.allegato.link : '' } : null;
      return {
        id, anno, numero, ...(all ? { numTesto, acconto: r.acconto === true, trattenute } : {}), serie: pf ? 'PF' : '', data, tipoDoc, stato: stato === 'pagata' && !dataIncasso ? 'emessa' : stato,
        pagamentoEntro: pf && FC().dataValida(r.pagamentoEntro) ? r.pagamentoEntro : '',
        // P5: data della notifica di scarto (04 t98 R-P5-4), lingua della copia per l'estero (R-P5-15)
        // SC3: una fattura già pagata e poi scartata resta «pagata» (i soldi sono arrivati) con la data dello scarto
        dataScarto: (stato === 'scartata' || (stato === 'pagata' && dataIncasso)) && FC().dataValida(r.dataScarto) ? r.dataScarto : '', lingua: r.lingua === 'it-en' ? 'it-en' : 'it',
        cliente: Object.assign(pulisciCliente(C) || {}, { id: typeof C.id === 'string' ? C.id : '' }),
        pid: typeof r.pid === 'string' ? r.pid : '', mesi: (Array.isArray(r.mesi) ? r.mesi : []).filter(m => typeof m === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(m)).slice(0, 24),
        righe, regole, totali, dataIncasso: stato === 'pagata' ? dataIncasso : '', collegata: typeof r.collegata === 'string' ? r.collegata : '',
        createdAt: +r.createdAt || 0, updatedAt: +r.updatedAt || 0, deleted: !!r.deleted, deletedAt: +r.deletedAt || 0,
        // P2b: dati dell'emittente stampati (la fattura salvata non cambia), PDF su Drive (03 F15: solo id e collegamento di Drive)
        ...(obj(r.emittente) ? { emittente: leggiEmittente(r.emittente) } : {}),
        pdf: obj(r.pdf) && typeof r.pdf.id === 'string' && /^[\w-]{1,200}$/.test(r.pdf.id) ? { id: r.pdf.id, link: /^https:\/\/(drive|docs)\.google\.com\//.test(r.pdf.link || '') ? r.pdf.link : '' } : null,
        daCaricare: r.daCaricare === true,
        allegato, allDaCaricare: !!allegato && r.allDaCaricare === true,
        // P3 (04 t95 §4): importo arrivato con un pro-forma pagato (di partenza il totale; si corregge se il cliente ha pagato altro)
        ...(pf ? { ricevutoPF: Number.isFinite(+r.ricevuto) && +r.ricevuto > 0 && +r.ricevuto <= 1e9 ? FC().r2(+r.ricevuto) : totali.totale } : {})
      };
    }
    const tutte = () => Object.entries(FT()).map(([id, r]) => leggiFattura(id, r)).filter(Boolean);
    const vive = () => tutte().filter(f => !f.deleted && !f.guasta);
    const fattura = id => { const r = FT()[id]; const f = r ? leggiFattura(id, r) : null; return f && !f.deleted && !f.guasta ? f : null; };
    const clienti = () => Object.entries(CL()).map(([id, r]) => leggiCliente(id, r)).filter(c => c && !c.deleted && c.nome);
    const cliente = id => { const c = leggiCliente(id, CL()[id]); return c && !c.deleted && c.nome ? c : null; };
  
    // ======================= stati e conti =======================
    const pf = f => f.tipoDoc === 'pro-forma';
    const numAll = f => f.numTesto ? (f.numTesto.includes('/') ? f.numTesto : `${f.numTesto}/${f.anno}`) : `${f.numero}/${f.anno}`;
    // P5: la nota si chiama con il numero come l'ha scritto l'utente («N1»), su carta «NC 1/2026» (02 t98 §3)
    const nota = f => !!f && f.tipoDoc === 'nota-credito', carta = f => !!f && f.tipoDoc === 'fattura-carta';
    const nome = f => pf(f) ? `PF ${f.numero}/${f.anno}` : nota(f) ? (f.serie === 'NC' ? `NC ${f.numero}/${f.anno}` : f.numTesto) : f.tipoDoc === 'fattura' ? numAll(f) : `${f.numero}/${f.anno}`;
    // la nota che annulla una fattura (c1, 04 t98 R-P5-5) e le note solo allegate (c2): si cercano nei dati grezzi, poi si leggono
    const noteDi = (f, eff) => { if (!f || nota(f)) return []; return Object.entries(FT()).filter(([, r]) => r && r.tipoDoc === 'nota-credito' && !r.deleted && r.rif === f.id && (eff === 'c1' ? r.effetto === 'c1' : r.effetto !== 'c1'))
      .map(([id, r]) => leggiNota(id, r)).filter(n => n && !n.deleted && !n.guasta).sort((a, b) => a.data.localeCompare(b.data)); };
    const notaDi = f => noteDi(f, 'c1')[0] || null;
    const annullata = f => !!notaDi(f);
    // scartata: «rimandala entro il {notifica + 5}» (giorni di calendario, 04 t98 R-P5-4); null senza la data (fatture di prima)
    const scartata = f => !!f && (f.stato === 'scartata' || (f.stato === 'pagata' && !!f.dataScarto));
    const entroScarto = f => scartata(f) && f.dataScarto ? FC().piuGiorni(f.dataScarto, 5) : null;
    const titolo = f => f.stato === 'bozza' ? (pf(f) ? 'Bozza di pro-forma' : 'Bozza di fattura') : pf(f) ? `Pro-forma PF ${f.numero}/${f.anno}` : nota(f) ? `Nota di credito ${nome(f)}` : `Fattura ${nome(f)}`;
    const allegata = f => f && f.tipoDoc === 'fattura';
    // tipo nella riga e nel dettaglio (02 t95 P3-18; P5: nota di credito, su carta)
    const tipoTesto = f => pf(f) ? 'pro-forma' : nota(f) ? 'nota di credito' : carta(f) ? 'su carta' : !allegata(f) ? 'copia di cortesia' : !f.allegato ? 'senza file' : (f.allegato.tipo === 'pdf' ? 'PDF allegato' : 'XML allegato') + (f.acconto ? ' · acconto' : ''); // 02 A5: anche nella riga dell'archivio
    // la copia di cortesia fatta da un pro-forma pagato (specifica §2.6): il pro-forma «è diventato fattura»
    const copiaDi = p => { if (!p.collegata) return null; const c = fattura(p.collegata); return c && !pf(c) && c.stato !== 'bozza' && c.collegata === p.id ? c : null; };
    // da incassare: copie emesse o scartate (decisione B), pro-forma aperti (mai una bozza)
    // P5: le note non si incassano; l'annullata con nota esce da «Da incassare» (04 t98 R-P5-5)
    const aperta = f => !f.deleted && !f.guasta && !nota(f) && (f.stato === 'emessa' || f.stato === 'scartata') && !(pf(f) && copiaDi(f)) && !annullata(f);
    // i soldi di un pagamento si contano una volta sola: la copia, oppure il pro-forma pagato che non ha ancora la copia
    const contata = f => !f.deleted && !f.guasta && !nota(f) && f.stato === 'pagata' && !!f.dataIncasso && !(pf(f) && copiaDi(f));
    const chiavi = f => f.pid ? f.mesi.map(m => `${f.pid}|${m}|o`) : [];
    function coperte() { const s = new Set(); for (const f of vive()) if (aperta(f)) for (const k of chiavi(f)) s.add(k); return s; }
    const coperto = key => attive() && coperte().has(key);
    const aperte = () => vive().filter(aperta).sort((a, b) => a.data.localeCompare(b.data));
    // soldi (04 t95 §1.7 e §4): il ricevuto (totale meno ritenute); per la fattura di un pro-forma pagato, l'importo arrivato con il
    // pro-forma, contato una volta sola. La stima (incassiAnno) conta invece il totale del documento fiscale.
    function incasso(f) {
      if (pf(f)) return f.ricevutoPF ?? f.totali.totale;
      if (f.collegata) { const P = fattura(f.collegata); if (P && pf(P) && P.stato === 'pagata' && P.collegata === f.id) return P.ricevutoPF ?? P.totali.totale; }
      return f.totali.ricevuto ?? f.totali.totale;
    }
    const totDaInc = () => attive() ? FC().r2(aperte().reduce((a, f) => a + incasso(f), 0)) : 0;
    // mesi dei progetti già in una fattura (non bozza), tranne quelle in `salvo` (la fattura stessa e il suo pro-forma o la sua copia)
    function mesiOccupati(pid, salvo) {
      const m = {}; for (const f of vive()) { if (f.stato === 'bozza' || f.pid !== pid || (salvo && salvo.has(f.id))) continue;
        if (pf(f) && copiaDi(f)) continue; for (const ym of f.mesi) if (!m[ym]) m[ym] = f; }
      return m;
    }
    // stima del forfettario (P1, S9): incassato = totale delle fatture pagate al posto dei compensi collegati
    function incassiAnno(y) {
      let inc = 0; const via = new Set();
      for (const f of vive()) { if (!contata(f)) continue; for (const k of chiavi(f)) via.add(k); if (f.dataIncasso.startsWith(String(y))) inc += f.totali.totale; }
      return { inc: FC().r2(inc), via };
    }
    // chiavi dei compensi pagati con una fattura (tutte, di ogni anno): nella stima contano con la fattura
    function chiaviContate() { const s = new Set(); for (const f of vive()) if (contata(f)) for (const k of chiavi(f)) s.add(k); return s; }
    // 82 (04, 02): lo stesso incasso forse segnato due volte, come prestazione occasionale e come fattura. occ = compensi occasionali
    // pagati [{pid, ym, lordo, data}]; no = coppie già dette «diverse» ('pid|ym|idFattura'). La cifra dell'occasionale uguale al compenso,
    // all'imponibile o al totale della fattura, date a meno di 31 giorni. Niente se la fattura è proprio di quel compenso (stesso mese
    // del progetto). Solo un avviso: i conti non cambiano.
    function doppi(occ, no) {
      if (!attive()) return []; const N = new Set(Array.isArray(no) ? no.filter(k => typeof k === 'string') : []), out = [];
      const giorni = (a, b) => Math.abs(Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10)) - Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10))) / 864e5;
      const F = vive().filter(f => !nota(f) && f.stato !== 'bozza' && !(pf(f) && copiaDi(f)) && !annullata(f) && f.totali);
      for (const o of occ || []) {
        if (!o || !(o.lordo > 0) || !FC().dataValida(o.data)) continue; const v = FC().r2(o.lordo);
        for (const f of F) {
          const df = f.dataIncasso || f.data; if (!FC().dataValida(df) || giorni(df, o.data) >= 31) continue;
          if (chiavi(f).includes(`${o.pid}|${o.ym}|o`)) continue;
          const T = f.totali, cifra = FC().r2(+T.totale || 0) === v ? 'totale' : FC().r2(+T.compenso || 0) === v ? 'compenso' : FC().r2(+T.imponibile || 0) === v ? 'imponibile' : '';
          if (!cifra) continue; const k = `${o.pid}|${o.ym}|${f.id}`; if (N.has(k)) continue;
          out.push({ k, pid: o.pid, ym: o.ym, lordo: v, data: o.data, f, dataF: df, cifra, numero: f.numTesto || (f.numero ? String(f.numero) : ''), cliente: f.cliente && f.cliente.nome || '', totale: FC().r2(+T.totale || 0), compenso: FC().r2(+T.compenso || 0) });
        }
      }
      return out;
    }
    return { doppi, attive, obj, gm, gmCorta, STATI, TIPI, TIPI_ALL, TIPI_CL, pulisciCliente, leggiCliente, leggiEmittente, leggiNota, leggiFattura, tutte, vive, fattura, clienti, cliente, pf, numAll, nota, carta, nome, noteDi, notaDi, annullata, scartata, entroScarto, titolo, allegata, tipoTesto, copiaDi, aperta, contata, chiavi, coperte, coperto, aperte, incasso, totDaInc, mesiOccupati, incassiAnno, chiaviContate };
  }
  g.FattDati = { crea };
})(window);

const CIOTTOLO_VERMIGLIO = 0x2b7;
