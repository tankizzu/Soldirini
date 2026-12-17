// 46 · F4 dell'app nativa, parte «nel sito»: le regole delle spese giornaliere (attivita.js, veloce.js) e dei soldi rimanenti
// (soldi.js) sono in due file puri, spesecalc.js e soldicalc.js, usati dal sito e domani dall'app nativa. Qui: 1) i file si caricano in
// Node da soli, senza pagina, dati dell'app né orologio; 2) i casi delle regole, con numeri inventati (D-089); 3) nella pagina, i conti
// di soldi.js sono quelli di soldicalc.js sugli stessi dati. Le prove della pagina di prima (tutta la suite) restano quelle.
const { test, expect } = require('./helpers/prova');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { SITO } = require('./helpers/google-finto');
const { nuovoDispositivo, avviata } = require('./helpers/app');

const leggi = f => fs.readFileSync(path.join(SITO, f), 'utf8');
function carica(...file) { const ctx = { window: {} }; for (const f of ['numeri.js', ...file]) vm.runInNewContext(leggi(f), ctx); return ctx.window; }
const PURI = ['spesecalc.js', 'soldicalc.js', 'sceltecalc.js'];
const TUTTI = ['stimecalc.js', 'entratecalc.js', ...PURI];

test.describe('46 · spese e soldi in file puri', () => {
  test('P0 si caricano in Node senza pagina e non usano pagina, dati dell’app, memoria o orologio', () => {
    const w = carica(...TUTTI);
    expect(typeof w.SpeseCalc.meseSpesa).toBe('function'); expect(typeof w.ScelteCalc.cat).toBe('function'); expect(typeof w.SoldiCalc.contiMese).toBe('function');
    for (const f of PURI) {
      const s = leggi(f).split('\n').filter(r => !/^\s*\/\//.test(r)).join('\n');
      for (const vietato of [/\bD\(\)/, /\bdocument\b/, /\blocalStorage\b/, /\bsessionStorage\b/, /\bindexedDB\b/, /\bfetch\(/, /\btoday\(\)/, /new Date\(\)/, /Date\.now\(\)/, /\bimpost\(\)/, /\$\(/, /\bspesePersonali\b/, /\bwindow\.Entrate\b/])
        expect(s, `${f}: ${vietato}`).not.toMatch(vietato);
    }
    // i file del sito usano queste regole e non ne tengono copie proprie
    const att = leggi('attivita.js'), sol = leggi('soldi.js'), vel = leggi('veloce.js');
    expect(att).toContain('const SC=window.SpeseCalc;'); expect(sol).toContain('const SC=window.SoldiCalc;'); expect(vel).toContain('const SC=g.SpeseCalc');
    for (const n of ["['online','📦','Online']", 'const RE_MESE=', 'const dataSpesa=']) expect(att, n).not.toContain(n);
    for (const n of ['function risMese', 'function primoMeseConDati', 'const rateOk=f=>{', "['netflix','🎬','Netflix']"]) expect(sol, n).not.toContain(n);
    for (const n of ['function importo(', 'function daTesto(', 'const chiave=']) expect(vel, n).not.toContain(n);
    const sce = leggi('scelte.js'); expect(sce).toContain('const SC=window.ScelteCalc'); for (const n of ["const ICONE=[['•'", 'const tutte=', 'const lettere=']) expect(sce, n).not.toContain(n);
    for (const f of ['archivio.js', 'sw.js']) { const s = leggi(f); expect(s.indexOf("'sceltecalc.js'")).toBeLessThan(s.indexOf("'scelte.js'")); expect(s.indexOf("'sceltecalc.js'")).toBeGreaterThan(-1); }
    for (const f of ['archivio.js', 'sw.js']) { const s = leggi(f); expect(s.indexOf("'spesecalc.js'"), f).toBeGreaterThan(-1); expect(s.indexOf("'spesecalc.js'")).toBeLessThan(s.indexOf("'attivita.js'")); expect(s.indexOf("'soldicalc.js'")).toBeLessThan(s.indexOf("'soldi.js'")); }
  });

  test('S1 spese: valide, mese in cui contano (D-152, D-155), categorie', () => {
    const S = carica(...TUTTI).SpeseCalc;
    // meseContoDi uguale alle righe della 45
    const ctx = { window: {} };
    vm.runInNewContext("const pad=n=>String(n).padStart(2,'0');\n" + fs.readFileSync(path.join(__dirname, 'dati', 'regole-45', 'righe.js'), 'utf8'), ctx);
    for (const d of ['2026-01-15', '2026-03-31', '2027-01-01']) for (const m of [undefined, null, '', '2026-13', '2025-12', '2026-01', '2026-02', '2026-12']) expect(S.meseContoDi(d, m), `${d} ${m}`).toBe(ctx.window.meseContoDi(d, m));
    const SP = { a: { id: 'a', data: '2026-11-05', importo: 10, created: 2 }, b: { id: 'b', data: '2026-11-05', importo: 5, created: 1 }, c: { id: 'c', data: '2026-11-0', importo: 1 }, d: { id: 'd', data: '2026-10-30', importo: 3, deleted: true }, e: null, f: 'x' };
    expect(S.speseDel(SP, () => true).map(s => s.id)).toEqual(['b', 'a']);
    expect(S.speseDel(SP, s => s.importo > 6).map(s => s.id)).toEqual(['a']);
    // regola dello stipendio: solo lavori che esistono e pensione, entrati fino a oggi
    const E = { 'lav|L1|2026-10': { entrato: true, data: '2026-11-10' }, 'lav|X|2026-10': { entrato: true, data: '2026-11-01' }, 'pen|2026-11': { entrato: true, data: '2026-12-20' }, 'lav|L1|2026-11': { entrato: false, data: '2026-11-02' } };
    const st = S.stipendiEntrati(E, '2026-12-14', ['L1']);
    expect(st).toEqual(['2026-11-10']);
    expect(S.stipendiEntrati(E, '2026-12-31', new Set(['L1', 'X'])).sort()).toEqual(['2026-11-01', '2026-11-10', '2026-12-20']);
    expect(S.meseSpesa({ data: '2026-11-05', origine: 'banca' }, st)).toBe('2026-10'); // stipendio dopo la spesa nello stesso mese
    expect(S.meseSpesa({ data: '2026-11-12', origine: 'banca' }, st)).toBe('2026-11');
    expect(S.meseSpesa({ data: '2026-11-05' }, st)).toBe('2026-11'); // scritta a mano: mai spostata
    expect(S.meseSpesa({ data: '2026-11-05', origine: 'banca', meseConto: '2026-10' }, [])).toBe('2026-10');
    expect(S.meseSpesa({ data: '2026-11-05', origine: 'banca', meseConto: '2026-08' }, st)).toBe('2026-11');
    expect(S.CATS.map(c => c[0])).toEqual(['online', 'negozio', 'spesa', 'bar', 'amici', 'trasporti', 'casa', 'salute', 'altro']); // 50: Salute
  });

  test('S2 spesa veloce (L3-L5) e doppioni', () => {
    const S = carica(...TUTTI).SpeseCalc;
    expect(['12,50', '12.50', '€ 7', '1.234,56', '12.500', '0', '5000,01', 'abc', '3 euro'].map(t => S.importo(t)))
      .toEqual([{ v: 12.5 }, { v: 12.5 }, { v: 7 }, { v: 1234.56 }, { err: 'nonvalido' }, { err: 'nonvalido' }, { err: 'tetto' }, { err: 'nonvalido' }, { v: 3 }]);
    expect(S.dove('  Bar‮  del\u0007 corso ')).toBe('Bar del corso');
    expect(S.dove('x'.repeat(80)).length).toBe(60);
    const o = '2026-12-14';
    expect([S.data('', o), S.data('13/12/2026', o), S.data('2026-12-15', o), S.data('31/02/2026', o), S.data('2025-12-13', o)])
      .toEqual([{ v: o }, { v: '2026-12-13' }, { v: o, err: true }, { v: o, err: true }, { v: '2025-12-13', vecchia: true }]);
    expect(S.daTesto('Pagamento di 23,40 EUR presso Bar Prova il 12/12/2026 alle 10:31')).toEqual({ spesa: '23,4', dove: 'Bar Prova', data: '12/12/2026' });
    expect(S.daTesto('Saldo 1.000,00 e spesa 5,00').spesa).toBe('?');
    expect(S.prepara({ spesa: '9,9', dove: 'Edicola', data: '2026-12-01' }, 'link', o)).toEqual({ imp: 9.9, impErr: '', dove: 'Edicola', data: '2026-12-01', dataErr: '', da: 'link' });
    const L = [{ importo: 12, nota: 'Super Prova' }, { importo: '8,50', nota: 'super  prova' }, { importo: 4 }];
    expect(S.doppione(4, '', L)).toEqual({ x: L[2] });
    expect(S.doppione(20.5, 'SUPER PROVA', L)).toEqual({ somma: 2 });
    expect(S.doppione(20.5, '', L)).toBe(null);
    expect(S.doppione(3, 'x', [])).toBe(null);
  });

  test('F1 uscite fisse: rate, dal/al, giorno del mese, addebitate fino a oggi', () => {
    const C = carica(...TUTTI).SoldiCalc;
    const FX = {
      a: { nome: 'Affitto prova', importo: 500, giorno: 5 },
      b: { nome: 'Rata prova', importo: '100,00', giorno: 31, rate: 3, dal: '2026-11' },
      c: { nome: 'Senza inizio', importo: 50, giorno: 1, rate: 2 },
      d: { nome: 'Finita', importo: 9, giorno: 20, al: '2026-10' },
      e: { nome: 'Cancellata', importo: 7, giorno: 2, deleted: true },
      f: { nome: 'Rovinata', importo: 'abc', giorno: 10, rate: 0.5 },
    };
    expect(C.fissi(FX).map(f => f.nome)).toEqual(['Senza inizio', 'Affitto prova', 'Rovinata', 'Finita', 'Rata prova']);
    expect(C.fineFisso(FX.b)).toBe('2027-01'); expect(C.senzaInizio(FX.c)).toBe(true); expect(C.rateOk(FX.f)).toBe(false);
    expect(C.fissiDel(FX, '2027-02').map(x => x.data)).toEqual(['2027-02-05', '2027-02-10']);
    expect(C.fissiDel(FX, '2026-02').map(x => x.data)).toEqual(['2026-02-05', '2026-02-10', '2026-02-20']);
    expect(C.giornoNel(FX.b, '2026-11')).toBe('2026-11-30');
    expect(C.fissiMese(FX, '2026-12', '2026-12-14')).toMatchObject({ fTot: 600, fAdd: 500 }); // importo rovinato = 0
    expect(C.fissiMese(FX, '2026-11', '2026-12-14')).toMatchObject({ fTot: 600, fAdd: 600 });
  });

  test('C1 conti del mese e dell’anno, risparmi, catena dei mesi prima, «Inizia i conti da»', () => {
    const w = carica(...TUTTI), C = w.SoldiCalc, S = w.SpeseCalc;
    const SP = {
      s1: { data: '2026-10-03', importo: 40, created: 1 }, s2: { data: '2026-11-04', importo: '12,50', created: 2 },
      s3: { data: '2026-11-20', importo: 'rovinato', created: 3 }, s4: { data: '2026-12-01', importo: 30, origine: 'banca', created: 4 },
    };
    const x = {
      FX: { a: { nome: 'Affitto prova', importo: 300, giorno: 10, dal: '2026-11' } },
      R: { 'mv:1': { data: '2026-11-15', importo: 50 }, 'mv:2': { data: '2026-12-02', importo: -20 }, 'mv:3': { data: '2026-12-40', importo: 10 }, 'x:4': { data: '2026-12-02', importo: 99 } },
      stime: { stimeSpese: { '2026-12': { importo: 200 } }, speseMesi: {}, bancaPeriodi: {} },
      spese: S.speseDel(SP, () => true), meseSpesa: s => S.meseSpesa(s, ['2026-12-10']), oggi: '2026-12-14', contiDa: '',
    };
    const I = { '2026-11': { lav: 1000, pen: 0, prog: 0 }, '2026-12': { lav: 0, pen: 0, prog: 150, ext: 5 } };
    expect(C.risMese(x.R, '2026-12')).toEqual({ messo: 0, preso: 20 });
    const n = C.contiMese(x, '2026-11', I);
    expect(n).toMatchObject({ prog: 0, lav: { v: 1000 }, fTot: 300, fAdd: 300, sp: 42.5, spContate: 42.5, risMesso: 50, entrate: 1000, usciti: 392.5, rimanenti: 607.5 });
    const d = C.contiMese(x, '2026-12', I); // la spesa della banca del 1/12 conta in novembre: lo stipendio del 10/12 la sposta al mese prima (D-155)
    expect(C.speseMese(x, '2026-11')).toBe(42.5);
    expect(d).toMatchObject({ prog: 150, ext: 5, fTot: 300, fAdd: 300, sp: 0, spStima: 200, spContate: 200, spDaStima: true, risPreso: 20, entrate: 175, usciti: 500, rimanenti: -325 });
    expect(C.primoMeseConDati(x, I)).toBe('2026-10');
    expect(C.rimastiPrima(x, '2026-10', I)).toBe(null);
    const ott = C.contiMese(x, '2026-10', I).rimanenti, nov = C.contiMese(x, '2026-11', I).rimanenti;
    expect(ott).toBe(-40); expect(nov).toBe(607.5);
    expect(C.rimastiPrima(x, '2026-12', I)).toBe(567.5);
    expect(C.rimastiPrima({ ...x, contiDa: '2026-11' }, '2026-12', I)).toBe(607.5); // «Inizia i conti da» novembre
    expect(C.rimastiPrima({ ...x, contiDa: '2026-12' }, '2026-12', I)).toBe(null);
    expect(C.rimastiPrima({ ...x, contiDa: '2026-13' }, '2026-12', I)).toBe(567.5); // valore rovinato: come se mancasse
    expect(C.mesiConStima(x, '2027-01', I)).toEqual(['2026-12']);
    // limite dei 1.200 mesi (P6 di 03)
    expect(C.inizioGiro({ ...x, FX: { v: { nome: 'Vecchia', importo: 1, dal: '1900-01' } } }, '2026-12', I)).toBe('1926-12');
    const A = C.contiAnno(x, '2026', I);
    expect(A).toMatchObject({ mesi: 12, lav: 1000, prog: 150, ext: 5, fTot: 600, fResto: 0, spDaStima: true });
    expect(A.rimanenti).toBe(r2(ott + nov - 325));
    const A2 = C.contiAnno({ ...x, oggi: '2026-11-03' }, '2026', I);
    expect(A2).toMatchObject({ mesi: 11, fResto: 300 });
    expect(C.contiAnno(x, '2027', I).mesi).toBe(0);
  });

  test('K1 scelte proprie: elenco, categoria di una voce, controlli dei campi, voce da salvare', () => {
    const K = carica(...TUTTI).ScelteCalc, CATS = carica(...TUTTI).SpeseCalc.CATS;
    const S = { a: { id: 'a', lista: 'spese', nome: ' Palestra ', ico: '🏋️', creata: 2 }, b: { id: 'b', lista: 'spese', nome: 'Cane', ico: 'x', creata: 1 }, c: { id: 'c', lista: 'fissi', nome: 'Box', creata: 3 }, d: { id: 'd', lista: 'spese', nome: 'Tolta', deleted: true }, e: { id: 'e', lista: 'spese', nome: '  ' }, f: 'x' };
    expect(K.elenco(S, 'spese').map(s => s.id)).toEqual(['b', 'a']);
    expect(K.cat(S, 'sc:a')).toEqual(['sc:a', '🏋️', 'Palestra']); expect(K.cat(S, 'sc:b')).toEqual(['sc:b', '•', 'Cane']);
    expect(K.cat(S, 'sc:zz', { catNome: ' Vecchia ', catIco: '☕' })).toEqual(['sc:zz', '☕', 'Vecchia']); expect(K.cat(S, 'sc:zz')).toEqual(['sc:zz', '•', 'Altro']); expect(K.cat(S, 'bar')).toBe(null);
    expect(K.cat(S, 'sc:d')).toEqual(['sc:d', '•', 'Tolta']); // tolta: si vede ancora col suo nome
    expect(K.copia(S, 'sc:a')).toEqual({ catNome: 'Palestra', catIco: '🏋️' }); expect(K.copia(S, 'altro')).toEqual({});
    expect(K.erroreNome(S, 'spese', null, '', CATS)).toBe('Scrivi un nome per la scelta.');
    expect(K.erroreNome(S, 'spese', null, 'x'.repeat(25), CATS)).toBe('Il nome può avere al massimo 24 lettere.');
    expect(K.erroreNome(S, 'spese', null, 'supermercato', CATS)).toBe('C’è già una scelta con questo nome. Scrivine un altro.');
    expect(K.erroreNome(S, 'spese', null, 'PALESTRA', CATS)).toBe('C’è già una scelta con questo nome. Scrivine un altro.');
    expect(K.erroreNome(S, 'spese', 'a', 'Palestra', CATS)).toBe(''); expect(K.erroreNome(S, 'fissi', null, 'Palestra', [])).toBe('');
    expect([K.erroreImporto(''), K.erroreImporto('12,5'), K.erroreImporto('0'), K.erroreImporto('abc')]).toEqual(['', '', 'Scrivi un importo più grande di 0.', 'Scrivi un importo più grande di 0.']);
    expect([K.erroreGiorno('fissi', '31'), K.erroreGiorno('fissi', '32'), K.erroreGiorno('fissi', '2,5'), K.erroreGiorno('spese', '99')]).toEqual(['', 'Scrivi il giorno di addebito (1–31).', 'Scrivi il giorno di addebito (1–31).', '']);
    expect(K.voce('fissi', ' Box ', '🚗', '12,345', ' 05 ')).toEqual({ lista: 'fissi', nome: 'Box', ico: '🚗', importo: '12.35', giorno: '5' });
    expect(K.voce('spese', 'Bar', '??', '', '7')).toEqual({ lista: 'spese', nome: 'Bar', ico: '•', importo: '', giorno: '' });
  });

  test('C2 nella pagina i conti sono quelli di soldicalc.js sugli stessi dati', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: '2026-12-14T10:00:00' }); await avviata(page); await page.waitForFunction(() => window.contiMese && window.Entrate && window.SoldiCalc);
    const r = await page.evaluate(() => {
      const d = D(); d.spesePers = { p1: { id: 'p1', data: '2026-11-04', importo: 12.5, cat: 'bar', created: 1 }, p2: { id: 'p2', data: '2026-12-01', importo: 30, origine: 'banca', created: 2, cat: 'altro' } };
      d.fissi = { f1: { id: 'f1', nome: 'Affitto prova', importo: 300, giorno: 10, dal: '2026-11' } };
      d.risparmi = { 'mv:1': { data: '2026-11-15', importo: 50 } };
      window.svuotaStipendiEntrati();
      const x = { FX: d.fissi, R: d.risparmi, stime: { stimeSpese: d.stimeSpese || {}, speseMesi: d.speseMesi || {}, bancaPeriodi: d.bancaPeriodi || {} }, spese: SpeseCalc.speseDel(d.spesePers, () => true), meseSpesa: s => meseSpesa(s), oggi: today(), contiDa: impost().contiDa };
      const I = Entrate.indice();
      return { pag: [contiMese('2026-11'), contiMese('2026-12'), rimastiPrima('2026-12')], puro: [SoldiCalc.contiMese(x, '2026-11', I), SoldiCalc.contiMese(x, '2026-12', I), SoldiCalc.rimastiPrima(x, '2026-12', I)], cats: window.CATS_SPESE === SpeseCalc.CATS };
    });
    expect(r.pag).toEqual(r.puro); expect(r.cats).toBe(true);
    expect(r.pag[0]).toMatchObject({ fTot: 300, sp: 12.5, risMesso: 50 }); expect(errori).toEqual([]);
  });
});
function r2(n) { return Math.round(n * 100) / 100; }
