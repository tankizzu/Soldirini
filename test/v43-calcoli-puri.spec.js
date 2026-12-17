// 43 · F1 dell'app nativa, parte «nel sito di oggi» (via di Ste del 14/12): le regole di spese stimate, tasse/730 e «conta quando
// entra» sono in tre file puri (stimecalc.js, tassecalc.js, entratecalc.js), usati dal sito e domani dall'app nativa. Qui:
// 1) i file si caricano in Node da soli (solo numeri.js, e stipcalc.js per il 730): niente pagina, niente dati dell'app, niente orologio;
// 2) i casi delle regole, con numeri inventati, sulle funzioni pure. Le prove della pagina (tutta la suite) restano quelle di prima.
const { test, expect } = require('./helpers/prova');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { SITO } = require('./helpers/google-finto');

const leggi = f => fs.readFileSync(path.join(SITO, f), 'utf8');
function carica(...file) { const ctx = { window: {} }; for (const f of ['numeri.js', ...file]) vm.runInNewContext(leggi(f), ctx); return ctx.window; }
const PURI = ['stimecalc.js', 'tassecalc.js', 'entratecalc.js'];

test.describe('43 · file di calcolo puri', () => {
  test('P0 si caricano in Node senza pagina e non usano pagina, dati dell’app, memoria o orologio', () => {
    const w = carica('stipcalc.js', ...PURI);
    expect(Object.keys(w).filter(k => /Calc$/.test(k)).sort()).toEqual(['EntrateCalc', 'StimeCalc', 'StipCalc', 'TasseCalc']);
    for (const f of PURI) {
      const s = leggi(f).split('\n').filter(r => !/^\s*\/\//.test(r)).join('\n');
      for (const vietato of [/\bD\(\)/, /\bdocument\b/, /\blocalStorage\b/, /\bsessionStorage\b/, /\bindexedDB\b/, /\bfetch\(/, /\btoday\(\)/, /new Date\(\)/, /Date\.now\(\)/, /\bimpost\(\)/, /\$\(/])
        expect(s, `${f}: ${vietato}`).not.toMatch(vietato);
    }
  });

  test('S1 spese stimate: valore, stima del mese (SS-7), copertura dalla banca (SS-13), conti del mese, media', () => {
    const C = carica('stimecalc.js').StimeCalc;
    // «1.200» da solo è ambiguo per numeri.js (1.200 € o 1,2 €): non vale, come oggi nel sito; «1.200,00» sì
    expect([C.valore('400'), C.valore('400,50'), C.valore('1.200,00'), C.valore('1.200'), C.valore('-1'), C.valore('12,345'), C.valore('2000000')]).toEqual([400, 400.5, 1200, null, null, null, null]);
    const S = { '2026-09': { importo: 300 }, '2026-11': { importo: 450 }, '2027-01': { importo: 0 }, '2026-10': { importo: 999, deleted: true } };
    expect(['2026-08', '2026-09', '2026-10', '2026-11', '2026-12', '2027-01', '2027-03'].map(m => C.stimaDel(S, m))).toEqual([0, 300, 300, 450, 450, 0, 0]);
    // stipendi il 27/9, il 27/10 e il 27/11; la lista va dal 25/9 al 15/11: settembre (27/9 → 26/10) è coperto tutto, ottobre (27/10 → 26/11) no
    const PER = { a: { dal: '2026-09-25', al: '2026-11-15', stip: ['2026-09-27', '2026-10-27', '2026-11-27'] }, x: { dal: '2026-13-01', al: '2026-12-01' } };
    expect(C.confini('2026-10', C.periodi(PER))).toEqual({ dal: '2026-10-27', al: '2026-11-26' });
    expect(C.confini('2026-11', C.periodi(PER))).toEqual({ dal: '2026-11-27', al: '2026-11-30' });
    expect(C.copertura(PER, '2026-09')).toEqual({ completo: true, fino: null });
    expect(C.copertura(PER, '2026-10')).toEqual({ completo: false, fino: '2026-11-15' });
    expect(C.copertura(PER, '2026-11')).toEqual({ completo: false, fino: null });
    const dati = { stimeSpese: S, speseMesi: { '2026-12': { stato: 'tutte' }, '2026-09': { stato: 'stima' } }, bancaPeriodi: PER };
    expect(C.completo(dati, '2026-09')).toBe(''); // «Usa di nuovo la stima» su un mese completo dalla banca
    expect(C.completo({ ...dati, speseMesi: {} }, '2026-09')).toBe('banca'); expect(C.completo(dati, '2026-12')).toBe('tutte'); expect(C.completo(dati, '2026-11')).toBe('');
    expect(C.contiSpese(dati, '2026-11', 200)).toEqual({ spStima: 450, spContate: 450, spDaStima: true, completo: '' });
    expect(C.contiSpese(dati, '2026-11', 500)).toEqual({ spStima: 450, spContate: 500, spDaStima: false, completo: '' });
    expect(C.contiSpese(dati, '2026-12', 100)).toEqual({ spStima: 450, spContate: 100, spDaStima: false, completo: 'tutte' });
    expect(C.contiSpese({ stimeSpese: {}, speseMesi: {}, bancaPeriodi: {} }, '2026-12', 80)).toEqual({ spStima: 0, spContate: 80, spDaStima: false, completo: '' });
    const D2 = { stimeSpese: {}, speseMesi: { '2026-10': { stato: 'tutte' }, '2026-11': { stato: 'tutte' } }, bancaPeriodi: {} };
    expect(C.media(D2, '2026-12', m => ({ '2026-10': 401, '2026-11': 500 })[m] || 0)).toEqual({ v: 451, mesi: ['2026-10', '2026-11'] });
    expect(C.media(D2, '2026-11', () => 1)).toBe(null); // un solo mese completo
    expect(C.perCatena({ rimanenti: 100, spContate: 450, sp: 200, spDaStima: true })).toBe(100); // decisione Q: conta con la stima
    expect(C.periodoLista('2026-11-01', '2026-11-30', ['2026-11-27', 'x'], { dal: '2026-11-01', al: '2026-11-30', stip: ['2026-11-02'] }))
      .toEqual({ id: 'p2026-11-01_2026-11-30', valore: { dal: '2026-11-01', al: '2026-11-30', stip: ['2026-11-02', '2026-11-27'] } });
    expect(C.periodoLista('2026-11-31', '2026-12-01', [])).toBe(null);
  });

  test('T1 tasse: IRPEF a scaglioni, «Quanto mettere da parte» senza lavori, soglia sportiva, CU', () => {
    const T = carica('stipcalc.js', 'tassecalc.js').TasseCalc;
    expect([T.irpef(30000, 2026), T.irpef(30000, 2025), T.irpef(60000, 2026)].map(x => Math.round(x * 100) / 100)).toEqual([7100, 7140, 18000]);
    expect([T.itNumParse('1.200'), T.itNumParse('1.200,50'), T.itNumParse('€ 3 000'), T.itNumParse('')]).toEqual([1200, 1200.5, 3000, 0]);
    const base = { y: 2026, oggi: '2026-12-14', X: null, dip: [], altriMano: '', add: '2,5', soglia: 15000 };
    const S = T.stimaTasse({ ...base, per: [{ cat: 'occasionale', lordo: 3000, rit: 600 }, { cat: 'sportivo', lordo: 16000, rit: 0 }, { cat: 'piva', lordo: 9000, rit: 1800 }] });
    expect([S.imp, S.sportEcc, S.rit, S.mesiRest, S.daApp, S.daCU]).toEqual([4000, 1000, 600, 1, false, false]);
    const SC = carica('stipcalc.js').StipCalc, r2 = x => Math.round(x * 100) / 100;
    expect(S.irpL).toBe(920); expect(S.detr).toBe(r2(Math.min(920, SC.detrOcc730(4000)))); expect(S.irp).toBe(r2(920 - S.detr));
    expect(S.add).toBe(S.detr && !S.irp ? 0 : 100); expect(S.saldo).toBe(r2(S.irp + S.add - S.rit));
    expect(T.stimaTasse({ ...base, oggi: '2025-03-01', per: [] }).mesiRest).toBe(12);
    // con altri redditi scritti a mano (30.000): l'IRPEF in più è quella del 33%, nessuna detrazione
    const A = T.stimaTasse({ ...base, altriMano: '30.000', per: [{ cat: 'occasionale', lordo: 1000, rit: 200 }] });
    expect([A.altri, A.irpL, A.detr, A.irp]).toEqual([30000, 330, 0, 330]);
    // con una CU di lavoro dipendente vale il punto 1 della CU, non il campo a mano
    expect(T.stimaTasse({ ...base, altriMano: '99', dip: [{ p1: '20000' }], per: [] }).daCU).toBe(true);
    const cu = [{ tipo: 'dipendente', lid: 'l1', p1: '20000', p2: '500', p21: '3000', p725: '', p391: '100' }, { tipo: 'dipendente', p1: '1' },
      { tipo: 'autonomo', v66: true, pids: ['a'], p8: '', p4: '2000', p7: '500', p9: '300' }, { tipo: 'autonomo', v66: true, pids: ['b'], p10: '5' }, { tipo: 'autonomo', pids: ['a'], p8: '1' }];
    expect(T.cuDip730(cu)).toEqual({ l1: { R: 20500, irpef: 3000, cuneo: 0, ti: 100 } });
    const pidsDi = c => c.pids || [], catDi = () => 'occasionale';
    expect(T.cuAut730(cu, pidsDi, catDi).map(x => [x.pids, x.R, x.rit])).toEqual([[['a'], 1500, 300]]);
    expect([T.cuAutFuori(cu[3], ['b'], catDi), T.cuAutFuori({ causale: ' a ' }, [], catDi), T.cuAutFuori({}, ['s'], () => 'sportivo')]).toEqual(['p10', 'A', 'sport']);
  });

  test('T2 730: i redditi dell’anno messi insieme (progetti coperti da una CU, soglia sportiva, addizionale)', () => {
    const T = carica('stipcalc.js', 'tassecalc.js').TasseCalc;
    const X = T.raccolta730({
      y: '2026', L: { lavori: [{ id: 'l1', tipo: 'dip', R: 18000, nome: 'Ditta Esempio' }], luglio: true, ritSport: 50 }, Pn: null,
      CD: { l1: { R: 20000, irpef: 3000, cuneo: 0, ti: 0 }, l2: { R: 5000, irpef: 0, cuneo: 0, ti: 0 } },
      extra: [{ id: 'l1', tipo: 'dip', lv: {} }, { id: 'l2', tipo: 'dip', lv: { nome: 'Bar Prova', dal: '2026-03-01', conguaglio: 'si' } }],
      per: [{ pid: 'a', cat: 'occasionale', lordo: 2000, rit: 400 }, { pid: 'b', cat: 'occasionale', lordo: 700, rit: 140 }, { pid: 'c', cat: 'sportivo', lordo: 14000, rit: 0 }, { pid: 'd', cat: 'piva', lordo: 5000, rit: 1000 }],
      CA: [{ pids: ['b'], R: 900, rit: 180, nomi: ['Corso Prova'] }], sportL: 2000, soglia: 15000, addMano: '2,5',
    });
    expect(X.dati.lavori.map(l => [l.id, l.nome, !!l.cu, l.cong ?? null])).toEqual([['l1', 'Ditta Esempio', true, null], ['l2', 'Bar Prova', true, true]]);
    expect(X.dati.progetti).toEqual({ R: 3900, rit: 630, ded: 0 }); // 52: ded = quota INPS delle occasionali (qui sotto i 5.000 €) · 2000 + (14000 + 2000 − 15000) + CU 900; ritenute 400 + 180 + 50 (b coperto, d P.IVA)
    expect([X.n, X.sportL, X.ritSport, X.dati.luglio, X.dati.add]).toEqual([3, 2000, 50, 'lavoro', { reg: '2,5', com: null, unica: true }]);
    expect(X.cu).toEqual({ nomi: ['Ditta Esempio', 'Bar Prova', 'Corso Prova'], tutti: false });
  });

  test('E1 conta quando entra: lettura delle voci, stipendio proposto, mese di paga, anticipo (24c.61), soldi per mese', () => {
    const E = carica('entratecalc.js').EntrateCalc;
    expect([E.dataValida('2026-02-29'), E.dataValida('2028-02-29'), E.dataValida('2026-13-01')]).toEqual([false, true, false]);
    expect(E.leggi({ entrato: true, data: '2026-12-20', importo: 1200 }, '2026-12-14')).toBe(null); // dopo oggi: non ancora entrata
    expect(E.leggi({ entrato: true, data: '2026-12-01', importo: 'x', meseConto: '2026-11' }, '2026-12-14')).toEqual({ data: '2026-12-01', importo: null, mese: '2026-11' });
    expect(E.leggi({ entrato: true, data: '2026-12-01', meseConto: '2026-10' }, '2026-12-14').mese).toBe('2026-12');
    expect(E.leggiPag({ pagato: true, data: '2026-11-05', importo: 80 }, '2026-12-14')).toEqual({ data: '2026-11-05', importo: 80, mese: '2026-11' });
    const M = { lordo: 1500, T: { lav: 20 } }, dentro = () => true;
    expect(E.propostaLav({ M, S: null, busta: { netto: '1.234,50' }, inContratto: dentro })).toEqual({ imp: 1234.5, fonte: 'busta' });
    expect(E.propostaLav({ M, S: { totale: 300, tfrFine: true }, busta: { netto: '1000' }, inContratto: dentro })).toEqual({ imp: 1300, fonte: 'busta', st: { totale: 300, tfrFine: true } });
    expect(E.propostaLav({ M, S: { totale: 1180 }, busta: null, inContratto: dentro }).imp).toBe(1180);
    expect(E.propostaLav({ M, S: null, busta: { netto: '' }, inContratto: dentro })).toEqual({ imp: null, fonte: 'busta', lordo: 1500 });
    expect(E.propostaLav({ M: { T: {} }, S: null, busta: null, inContratto: dentro })).toBe(null);
    expect(E.propostaLav({ M: { lordo: 900 }, S: null, busta: null, inContratto: () => false })).toBe(null);
    const l = { id: 'l1' }, stesso = { id: 'l2', pagaMese: 'stesso' };
    expect([E.mesePaga({ tipo: 'lav', l, ym: '2026-12', pr: {} }), E.mesePaga({ tipo: 'lav', l: stesso, ym: '2026-12', pr: {} }), E.meseLavoroIn(l, '2027-01')]).toEqual(['2027-01', '2026-12', '2026-12']);
    expect(E.importoDi({ tipo: 'lav', ent: { importo: 1000 }, pr: { fonte: 'busta', imp: 1100 } })).toBe(1100);
    expect(E.importoDi({ tipo: 'pen', ent: { importo: null }, pr: { imp: 900 } })).toBe(900);
    // stipendio di novembre (paga a dicembre) entrato il 22/11: conta a dicembre; entrato in ritardo a gennaio: conta a gennaio
    const voce = k => ({ tipo: 'lav', l, ym: k.slice(-7), pr: {} });
    expect(E.meseConta('lav|l1|2026-11', { mese: '2026-11' }, l, voce)).toBe('2026-12');
    expect(E.meseConta('lav|l1|2026-11', { mese: '2027-01' }, l, voce)).toBe('2027-01');
    expect(E.meseConta('pen|2026-11', { mese: '2026-11' }, null, voce)).toBe('2026-11');
    const I = E.indice({
      E: { 'lav|l1|2026-11': { entrato: true, data: '2026-11-22', importo: 1200 }, 'pen|2026-12': { entrato: true, data: '2026-12-01' }, 'lav|zz|2026-11': { entrato: true, data: '2026-11-01', importo: 5 }, 'v24|risposta': { risposta: 'si' } },
      oggi: '2026-12-14', lavoroDi: id => id === 'l1' ? l : null, haBusta: () => false, propostaLav: () => null, propostaPen: () => ({ imp: 800 }), voce,
      dovuti: [{ pag: { pagato: true, data: '2026-12-03', importo: null }, imp: 150 }, { pag: null, imp: 99 }],
    });
    expect(I).toEqual({ '2026-11': { lav: 0, pen: 0, prog: 0, lavAnt: [{ data: '2026-11-22', imp: 1200, a: '2026-12' }] },
      '2026-12': { lav: 1200, pen: 800, prog: 150, lavPrima: [{ data: '2026-11-22', imp: 1200 }] } });
  });
});
