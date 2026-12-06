'use strict';
// ================= P4 Partita IVA (v29) · «Per il commercialista»: calcoli del resoconto (solo lettura, nessun dato nuovo) =================
// Regole e casi: consegne/04-piva-p4-regole-t97.md (R-P4-1…6, §2 bolli e scadenze, §4 numeri, PC1-PC11). Testi: consegne/02-piva-p4-t97.md.
// Funzioni pure sulle fatture lette (Fatture.vive()): niente DOM, niente salvataggi. Le date sono testi 'AAAA-MM-GG'.
// Tre totali con tre date che non si mescolano: Emesse per data della fattura, Incassate per data di incasso (i ricavi del periodo,
// al lordo delle ritenute), Da incassare alla fine del periodo. I pro-forma stanno sempre a parte.
// P5 (v30, 04 t98 §7.2, 02 t98 §9): note di credito a parte (per la loro data), annullate dentro Emesse («di cui»), scartate fuori da
// Emesse e bolli ma dentro Da incassare, fatture su carta dentro i totali e fuori dal conto dei bolli (marca), riga del Sistema TS.
(function (g) {
  const FC = () => g.FattCalc, FX = () => g.Fatture;
  const r2 = n => Math.round((+n + Number.EPSILON) * 100) / 100;
  const pad = n => String(n).padStart(2, '0');
  const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  const gm = d => d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : '';
  const ggmm = d => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
  const ultimo = (y, m) => new Date(y, m, 0).getDate(); // m = 1..12
  const trimDi = d => ({ y: +d.slice(0, 4), q: Math.floor((+d.slice(5, 7) - 1) / 3) + 1 });

  // ---------- periodi (02 §2.1) ----------
  // tipo: 'T' trimestre, 'M' mese, 'A' anno, 'D' dal… al…; ref: {y, q} · {y, m} · {y} · {da, a}
  function periodo(tipo, ref) {
    let da, a, titolo, sotto = '', sigla, nome;
    if (tipo === 'T') {
      const { y, q } = ref; da = `${y}-${pad(q * 3 - 2)}-01`; a = `${y}-${pad(q * 3)}-${ultimo(y, q * 3)}`;
      titolo = `${q}° trimestre ${y}`; sotto = `${MESI[q * 3 - 3]} – ${MESI[q * 3 - 1]}`; sigla = `${y}-T${q}`; nome = 'trimestre';
    } else if (tipo === 'M') {
      const { y, m } = ref; da = `${y}-${pad(m)}-01`; a = `${y}-${pad(m)}-${ultimo(y, m)}`;
      titolo = `${MESI[m - 1]} ${y}`; sigla = `${y}-${pad(m)}`; nome = 'mese';
    } else if (tipo === 'A') {
      const { y } = ref; da = `${y}-01-01`; a = `${y}-12-31`; titolo = String(y); sigla = String(y); nome = 'anno';
    } else {
      da = ref.da; a = ref.a; titolo = `dal ${gm(da)} al ${gm(a)}`; sigla = `${da} ${a}`; nome = 'periodo';
    }
    return { tipo, ref: Object.assign({}, ref), da, a, titolo, sotto, sigla, nome, anno: +a.slice(0, 4) };
  }
  // periodo di partenza: il trimestre appena finito (D-125 n. 5)
  function iniziale(oggi) { const { y, q } = trimDi(oggi); return q === 1 ? periodo('T', { y: y - 1, q: 4 }) : periodo('T', { y, q: q - 1 }); }
  // freccia ‹ › (passo −1 o +1): la › si ferma al periodo che contiene oggi
  function sposta(P, passo) {
    const r = P.ref;
    if (P.tipo === 'T') { let q = r.q + passo, y = r.y; if (q < 1) { q = 4; y--; } if (q > 4) { q = 1; y++; } return periodo('T', { y, q }); }
    if (P.tipo === 'M') { let m = r.m + passo, y = r.y; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } return periodo('M', { y, m }); }
    if (P.tipo === 'A') return periodo('A', { y: r.y + passo });
    return P;
  }
  const puoAvanti = (P, oggi) => P.tipo !== 'D' && P.a < oggi;
  // periodo di un tipo che contiene una data (cambio delle pillole)
  function diTipo(tipo, d, P) {
    const { y, q } = trimDi(d);
    if (tipo === 'T') return periodo('T', { y, q });
    if (tipo === 'M') return periodo('M', { y, m: +d.slice(5, 7) });
    if (tipo === 'A') return periodo('A', { y });
    return periodo('D', { da: P.da, a: P.a });
  }
  const sigleTrim = d => { const t = trimDi(d); return `${t.y}-T${t.q}`; };

  // ---------- scadenze del bollo (04 §2.2): fine settimana e feste nazionali spostano al primo giorno lavorativo dopo ----------
  function pasqua(y) { // calcolo gregoriano (Meeus/Jones/Butcher)
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), gg = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - gg + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const mese = Math.floor((h + l - 7 * m + 114) / 31), giorno = ((h + l - 7 * m + 114) % 31) + 1; return new Date(y, mese - 1, giorno);
  }
  const iso = t => `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
  function festa(t) {
    const md = `${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
    if (['01-01', '01-06', '04-25', '05-01', '06-02', '08-15', '11-01', '12-08', '12-25', '12-26'].includes(md)) return true;
    const p = pasqua(t.getFullYear()); p.setDate(p.getDate() + 1); return iso(p) === iso(t); // lunedì dell'Angelo
  }
  function lavorativo(d) { const [y, m, x] = d.split('-').map(Number); const t = new Date(y, m - 1, x); while (t.getDay() === 0 || t.getDay() === 6 || festa(t)) t.setDate(t.getDate() + 1); return iso(t); }
  // trimestre → {data, codice}: 31/05, 30/09, 30/11 dello stesso anno, 28/02 dell'anno dopo (04 §2.2); codici F24 2521-2524
  function scadenza(y, q) { const base = [`${y}-05-31`, `${y}-09-30`, `${y}-11-30`, `${y + 1}-02-28`][q - 1]; return { data: lavorativo(base), codice: String(2520 + q), proroghe: y > 2026 }; }

  // ---------- documenti ----------
  const pf = f => f.tipoDoc === 'pro-forma';
  const doc = f => f && !f.deleted && !f.guasta && !pf(f) && !FX().nota(f) && f.stato !== 'bozza'; // copie di cortesia, fatture allegate e su carta
  // la scartata non è emessa (decisione B), anche se era già pagata (SC3: stato «pagata» con la data dello scarto)
  const emessa = f => doc(f) && !FX().scartata(f) && (f.stato === 'emessa' || f.stato === 'pagata');
  // P5: note di credito vive; c1 = annulla la fattura (dentro «Note di credito»), c2 = solo allegato (in «Da controllare», fuori dai totali)
  const notaViva = f => f && !f.deleted && !f.guasta && FX().nota(f) && !!f.data;
  // la nota elettronica oltre 77,47 € ha il suo bollo virtuale (04 R-P5-6); quella su carta ha la marca, fuori dal conto
  const notaBollo = f => notaViva(f) && f.forma !== 'carta' && +f.totali.bolloDaVersare > 0;
  // annullata alla data «al»: la fattura esce da Da incassare solo dalla data della nota (NC5)
  const annullataAl = (f, al) => { const n = FX().notaDi(f); return !!n && n.data <= al; };
  const dentro = (d, P) => !!d && d >= P.da && d <= P.a;
  // bollo (04 §2.1): quello del documento; per la copia di cortesia anche il bollo pagato da te (F4), mai per una scartata o un pro-forma
  const bolloDi = f => { const t = f.totali || {}; const v = t.bolloDaVersare != null ? +t.bolloDaVersare : +t.bollo || 0; return v > 0 ? 2 : 0; };
  const bolloTuo = f => bolloDi(f) > 0 && !(+f.totali.bollo > 0); // pagato da te, non nel totale (F4)
  // ritenute (04 §3): RT01/RT02 ritenuta d'acconto; RT03-RT06 contributi trattenuti (ENASARCO…), colonne a parte
  const ritenutaDi = f => r2((f.trattenute || []).filter(t => t.tipo === 'RT01' || t.tipo === 'RT02').reduce((a, t) => a + (+t.importo || 0), 0) || ((f.trattenute || []).length ? 0 : +f.totali.ritenuta || 0));
  const contributiDi = f => r2((f.trattenute || []).filter(t => t.tipo !== 'RT01' && t.tipo !== 'RT02').reduce((a, t) => a + (+t.importo || 0), 0));
  const somma = (L, fn) => r2(L.reduce((a, f) => a + (+fn(f) || 0), 0));
  const ordina = L => L.sort((a, b) => (a.data || '').localeCompare(b.data || '') || String(FC().chiaveNum(a)).localeCompare(String(FC().chiaveNum(b)), 'it', { numeric: true }));

  // ---------- pro-forma (tenuti a parte, 04 §1; logica isolata: la scelta su «Incassate» può cambiare, risposta di 04 attesa) ----------
  const PF_IN_INCASSATE = true; // 04 §6 R-P4-7 (t98): i pro-forma pagati senza fattura sono già ricavi, quindi dentro Incassate e Ricevute (riga «di cui»)
  function proForma(tutte, P) {
    const aperti = ordina(tutte.filter(f => pf(f) && !f.deleted && !f.guasta && f.stato === 'emessa' && !FX().copiaDi(f) && dentro(f.data, P)));
    const pagatiSenza = ordina(tutte.filter(f => pf(f) && !f.deleted && !f.guasta && f.stato === 'pagata' && !FX().copiaDi(f) && dentro(f.dataIncasso, P)))
      .map(f => ({ f, entro: FC().entro12(f.dataIncasso) }));
    return { aperti, apertiTot: somma(aperti, f => f.totali.totale), pagatiSenza, pagatiTot: somma(pagatiSenza, x => FX().incasso(x.f)) };
  }

  // ---------- numeri dell'anno fino alla fine del periodo (04 §4) ----------
  function numeri(tutte, y, fino) {
    const L = tutte.filter(f => FC().contaDoc(f) && +f.anno === y && (!f.data || f.data <= fino));
    const M = FC().mancanti(L, y);
    const testo = M.iv.map(([a, b]) => a === b ? String(a) : `${a}-${b}`).join(', ');
    const per = {}; for (const f of L) { const k = FC().chiaveNum(f); (per[k] || (per[k] = [])).push(f); }
    const doppi = Object.values(per).filter(x => x.length > 1).map(x => ({ nome: FX().nome(x[0]), n: x.length, fatture: x }));
    return { anno: y, mancanti: M.tot, mancantiTesto: testo, primo: M.iv.length ? M.iv[0][0] : null, doppi };
  }

  // ---------- bolli di un trimestre (04 §2.1, §2.3) ----------
  function bolliTrim(tutte, y, q) {
    const P = periodo('T', { y, q });
    const L = ordina(tutte.filter(f => (emessa(f) && bolloDi(f) > 0 || notaBollo(f)) && dentro(f.data, P)));
    const fine = `${y}-${pad(q * 3)}-${pad(ultimo(y, q * 3) - 2)}`; // ultimi 3 giorni del trimestre
    return { y, q, n: L.length, imp: r2(L.length * 2), fatture: L, fine3: L.filter(f => f.data >= fine), fineTrim: P.a, scad: scadenza(y, q) };
  }
  // proposta del 30/11 (04 §2.2, domanda 41): 1° + 2° fino a 5.000 € si pagano con il 3°; dopo il 30/11 non si mostra
  function proposta(tutte, y, oggi) {
    const s3 = scadenza(y, 3); if (oggi > s3.data) return null;
    const T = [1, 2, 3].map(q => bolliTrim(tutte, y, q)); if (T[0].imp + T[1].imp > 5000 || !(T[0].imp + T[1].imp)) return null; // senza bolli del 1° e del 2° non c'è niente da unire
    return { data: s3.data, imp: r2(T[0].imp + T[1].imp + T[2].imp), s1: scadenza(y, 1).data, s2: scadenza(y, 2).data };
  }

  // ---------- il resoconto di un periodo ----------
  // tutte = Fatture.vive() (non cancellate); oggi = 'AAAA-MM-GG'
  function resoconto(tutte, P, oggi) {
    const em = ordina(tutte.filter(f => emessa(f) && dentro(f.data, P)));
    const sc = ordina(tutte.filter(f => doc(f) && FX().scartata(f) && dentro(f.data, P)));
    const note = ordina(tutte.filter(f => notaViva(f) && dentro(f.data, P))), nc1 = note.filter(n => n.effetto === 'c1'), nc2 = note.filter(n => n.effetto !== 'c1');
    const ann = em.filter(f => FX().annullata(f)), carta = em.filter(f => FX().carta(f));
    const inc = ordina(tutte.filter(f => doc(f) && f.stato === 'pagata' && dentro(f.dataIncasso, P)));
    const prima = inc.filter(f => !(f.data >= P.da)); // incassate ora, emesse prima del periodo
    const al = P.a < oggi ? P.a : oggi; // situazione alla fine del periodo (o a oggi, se non è finito)
    const daInc = ordina(tutte.filter(f => doc(f) && f.data && f.data <= al && (f.stato === 'emessa' || f.stato === 'scartata' || (f.stato === 'pagata' && f.dataIncasso > al)) && !annullataAl(f, al)));
    const PF = proForma(tutte, P);
    const pfInc = PF_IN_INCASSATE ? PF.pagatiSenza.map(x => x.f) : [];
    // il pro-forma pagato conta con il suo totale, come nella stima P1 (incassiAnno, PC9); l'importo arrivato va in Ricevute
    const incassate = { n: inc.length + pfInc.length, tot: r2(somma(inc, f => f.totali.totale) + somma(pfInc, f => f.totali.totale)), pfN: pfInc.length, pfTot: somma(pfInc, f => f.totali.totale) };
    const ritenute = somma(inc, ritenutaDi), contributi = somma(inc, contributiDi);
    const ricevute = r2(somma(inc, f => FX().incasso(f)) + somma(pfInc, f => FX().incasso(f)));
    // elenco (02 §4.3): emesse e scartate del periodo, poi le incassate ora ed emesse prima; ordine per data, poi numero
    const righe = ordina([...em, ...sc, ...prima, ...note]).map(f => ({
      f, nome: FX().nome(f), data: f.data, cliente: f.cliente || {}, compenso: +f.totali.compenso || 0, rivalsa: +f.totali.rivalsa || 0,
      bollo: +f.totali.bollo || 0, bolloTuo: bolloTuo(f), totale: +f.totali.totale || 0, ritenuta: ritenutaDi(f), contributi: contributiDi(f),
      ricevuto: f.stato === 'pagata' ? FX().incasso(f) : null, stato: f.stato, incasso: f.stato === 'pagata' ? f.dataIncasso : '',
      tipo: FX().tipoTesto(f), prima: !(f.data >= P.da), trimEm: f.data ? sigleTrim(f.data) : '', trimInc: f.stato === 'pagata' && f.dataIncasso ? sigleTrim(f.dataIncasso) : '',
      file: haFile(f), nota: FX().nota(f), annullata: !FX().nota(f) && FX().annullata(f), scartata: FX().scartata(f),
      // «Collegata a» (02 t98 §9): la nota porta la sua fattura, la fattura annullata la sua nota
      collegata: FX().nota(f) ? (f.rifNome || '') : FX().annullata(f) ? FX().nome(FX().notaDi(f)) : ''
    }));
    const quarters = P.tipo === 'T' ? [P.ref.q] : P.tipo === 'A' ? [1, 2, 3, 4] : [];
    const bolli = quarters.map(q => bolliTrim(tutte, P.anno, q));
    const conBollo = [...em.filter(f => bolloDi(f) > 0), ...note.filter(notaBollo)];
    const senzaFile = ordina([...em, ...sc, ...note].filter(f => !haFile(f)));
    const senzaBollo = em.filter(f => FX().allegata(f) && f.allegato && +f.totali.totale > FC().SOGLIA_BOLLO && !(bolloDi(f) > 0)); // A5
    return {
      P, oggi, al, finito: P.a < oggi,
      emesse: { n: em.length, tot: somma(em, f => f.totali.totale) }, incassate, ritenute, contributi, ricevute,
      daIncassare: { n: daInc.length, tot: somma(daInc, f => FX().incasso(f)), al }, bolliN: conBollo.length, bolliImp: r2(conBollo.length * 2),
      annullate: { n: ann.length, tot: somma(ann, f => f.totali.totale) }, note: { n: nc1.length, tot: somma(nc1, f => f.totali.totale), L: nc1 }, noteC2: nc2, noteL: note,
      scartateR: { n: sc.length, tot: somma(sc, f => f.totali.totale) }, carta: { n: carta.length, tot: somma(carta, f => f.totali.totale) },
      ts: P.tipo === 'A' || (P.tipo === 'T' && P.ref.q === 4) ? ts(tutte, P.anno) : null, sc3: sc.filter(f => f.stato === 'pagata'),
      pf: PF, righe, emesseL: em, scartate: sc, incassateL: inc,
      totRighe: { compenso: somma(em, f => f.totali.compenso), rivalsa: somma(em, f => f.totali.rivalsa), bollo: somma(em, f => f.totali.bollo), totale: somma(em, f => f.totali.totale), ritenuta: somma(em, ritenutaDi), contributi: somma(em, contributiDi) },
      bolli, proposta: quarters.length && (P.tipo === 'A' || P.ref.q <= 3) ? proposta(tutte, P.anno, oggi) : null,
      numeri: numeri(tutte, P.anno, P.a), mancantiNC: FC().mancantiNC(tutte.filter(f => !f.data || f.data <= P.a), P.anno), senzaFile, senzaBollo, vuoto: !em.length && !sc.length && !inc.length && !note.length,
      soloPF: !em.length && !sc.length && !inc.length && !note.length && (PF.aperti.length + PF.pagatiSenza.length) > 0
    };
  }
  // ha un file: la copia di cortesia sempre (il PDF si rifà dai dati), la fattura allegata (o la nota presa dal programma) solo con il suo allegato
  const haFile = f => !(FX().allegata(f) || (FX().nota(f) && f.forma === 'all')) || !!f.allegato;
  // Sistema Tessera Sanitaria (02 t98 §9): fatture su carta pagate nell'anno, da comunicare entro il 31/01 dell'anno dopo (spostato se festivo)
  function ts(tutte, y) {
    const L = tutte.filter(f => doc(f) && FX().carta(f) && f.stato === 'pagata' && String(f.dataIncasso || '').startsWith(y + '-'));
    return L.length ? { anno: y, n: L.length, tot: somma(L, f => f.totali.totale), entro: FC().scadenzaTS(y) } : null;
  }

  // ---------- nomi dei file (specifica §2.12, 03 K2) ----------
  const nomi = P => ({ pdf: `Resoconto P.IVA ${P.sigla}.pdf`, xlsx: `Elenco P.IVA ${P.sigla}.xlsx`, zip: `Documenti P.IVA ${P.sigla}.zip`, cartella: `Documenti P.IVA ${P.sigla}` });
  // nomi unici nello zip: « (2)» prima dell'estensione, mai sovrascrivere (K2, XK5)
  function unico(nome, usati) {
    if (!usati.has(nome)) { usati.add(nome); return nome; }
    const m = /^(.*?)((?:\.xml)?\.[a-z0-9]+)$/i.exec(nome) || [nome, nome, ''];
    for (let i = 2; ; i++) { const n = `${m[1]} (${i})${m[2]}`; if (!usati.has(n)) { usati.add(n); return n; } }
  }

  g.CommCalc = { periodo, iniziale, sposta, puoAvanti, diTipo, sigleTrim, trimDi, scadenza, lavorativo, pasqua, bolliTrim, proposta, numeri,
    resoconto, nomi, unico, gm, ggmm, MESI, bolloDi, ritenutaDi, contributiDi, haFile, PF_IN_INCASSATE, ts, notaBollo };
})(window);
