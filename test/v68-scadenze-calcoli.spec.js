// Voce 5 · «Prossime scadenze»: calcoli puri (scadcalc.js) e PivaCalc.lavorativo. Casi del piano §7
// (report/05-voce-scadenze-piano-2026-12-22.md), date confermate da 04. Tutti i dati sono inventati.
const { test, expect } = require('./helpers/prova');
const fs = require('fs'), path = require('path'), vm = require('vm');
const { SITO } = require('./helpers/google-finto');
const leggi = f => fs.readFileSync(path.join(SITO, f), 'utf8');
const w = (() => { const ctx = { window: {} }; for (const f of ['numeri.js', 'stipcalc.js', 'pencalc.js', 'pivacalc.js', 'scadcalc.js']) vm.runInNewContext(leggi(f), ctx); return ctx.window; })();
const { ScadCalc: C, PivaCalc: P, StipCalc: SC } = w;
const J = x => JSON.parse(JSON.stringify(x));
const senza = (ris, base) => () => ({ facoltativo: false, risultato: ris, acconto: SC.acconto730(base), quando: 'senza' });
const riga = v => [v.k, v.data, v.titolo, v.importo];
const piva = (o = {}) => { // forfettario inventato, primo anno 2026, professioni, Gestione separata, incassati 20.000 nel 2026
  const spunte = o.spunte || {}, dati = o.dati || {}, anno = o.anno || 2026;
  return { anno, spunte: y => spunte[y] || {}, stima: y => { const d = dati[y] || {}, inc = y === 2026 ? 20000 : 0;
    return Object.assign(P.stima({ y, incassato: inc, att: 'prof', aliq: 15, prev: o.prev || 'gs', versati: 0, primoAnno: anno >= y, impPrec: d.impPrec, redPrec: d.redPrec, spunte: spunte[y], oggi: '2026-12-23' }), { d, I: { inc }, primoAnno: anno >= y }); } };
};

test.describe('Voce 5 · scadcalc.js', () => {
  test('file puro: niente pagina, dati dell’app, memoria, rete o orologio (SC-7)', () => {
    const s = leggi('scadcalc.js').split('\n').filter(r => !/^\s*\/\//.test(r)).join('\n');
    for (const v of [/\bD\(\)/, /\bdocument\b/, /Storage\b/, /\bfetch\(/, /\btoday\(\)/, /new Date\(\)/, /Date\.now\(\)/, /console\./, /\blocation\b/]) expect(s).not.toMatch(v);
  });

  test('caso 5: sabati, domeniche e feste nazionali; il bollo resta all’ultimo giorno del mese', () => {
    expect(['2027-10-31', '2027-05-16', '2027-03-28', '2026-10-04', '2025-10-04', '2027-12-25', '2027-06-30'].map(P.lavorativo))
      .toEqual(['2027-11-02', '2027-05-17', '2027-03-30', '2026-10-05', '2025-10-06', '2027-12-27', '2027-06-30']);
    expect(J(C.imu(2029))).toEqual(['2029-06-18', '2029-12-17']); expect(J(C.imu(2027))).toEqual(['2027-06-16', '2027-12-16']);
    expect([C.fineMese(2028, 2), C.fineMese(2027, 2), C.fineMese(2027, 12)]).toEqual(['2028-02-29', '2027-02-28', '2027-12-31']);
    const L = C.elenco({ oggi: '2028-01-10', scadenze: { b1: { tipo: 'bollo', nome: 'Panda', mese: 2, importo: 190, updatedAt: 1 } } });
    expect(L.map(riga)).toEqual([['bollo|b1|2028', '2028-02-29', 'Bollo auto · Panda', 190]]);
    expect([J(C.maggiorazione(2026, true)), J(C.maggiorazione(2026, false)), J(C.maggiorazione(2027, true))])
      .toEqual([{ data: '2026-08-20', perc: 0.8 }, { data: '2026-07-30', perc: 0.4 }, { data: '2027-07-30', perc: 0.4 }]);
    expect([J(C.dateIrpef(2026, true)), J(C.dateIrpef(2026, false))]).toEqual([{ saldo: '2026-07-20', secondo: '2026-11-30' }, { saldo: '2026-06-30', secondo: '2026-11-30' }]);
  });

  test('casi 1 e 2: senza sostituto, saldo e acconti con F24', () => {
    const L = (r, b) => C.elenco({ oggi: '2026-12-23', irpef: y => y === 2026 ? senza(r, b)() : null, scadenze: {} });
    expect(L(620, 620).map(riga)).toEqual([['irpef|2027-saldo', '2027-06-30', 'Saldo e primo acconto', 868], ['730|2027', '2027-09-30', '730', null], ['irpef|2027-acconto', '2027-11-30', 'Secondo acconto', 372]]);
    expect(L(200, 200).filter(v => v.importo).map(riga)).toEqual([['irpef|2027-saldo', '2027-06-30', 'Saldo', 200], ['irpef|2027-acconto', '2027-11-30', 'Acconto unico', 200]]);
    expect(L(40, 40).filter(v => v.importo).map(riga)).toEqual([['irpef|2027-saldo', '2027-06-30', 'Saldo', 40]]);
    expect(L(-100, 620)[0].titolo).toBe('Primo acconto'); // rimborso: resta l'acconto, che dipende dalla base
    const A = L(620, 620), t = A.map(v => C.sotto(v, '2026-12-23', true).t);
    expect(t).toEqual(['Entro il 30 giugno 2027, con F24', 'Entro il 30 settembre 2027', 'Entro il 30 novembre 2027, con F24']);
    expect(C.nota(A[0])).toBe('È una stima, salvo proroghe. Fino al 30 luglio si può pagare con lo 0,40% in più.');
    // segnata: resta nell'elenco, ma non conta più; poi, passata la data, sparisce
    const S = { 'fatto|irpef|2027-saldo': { data: '2027-06-20', updatedAt: 1 } };
    const F = C.elenco({ oggi: '2027-06-25', irpef: y => y === 2026 ? senza(620, 620)() : null, scadenze: S });
    expect([F[0].pagata, C.vicina(F, '2027-06-25'), C.sotto(F[0], '2027-06-25').t]).toEqual([true, null, 'Fatto · entro il 30 giugno']);
    expect(C.elenco({ oggi: '2027-07-02', irpef: y => y === 2026 ? senza(620, 620)() : null, scadenze: S }).map(v => v.k)).not.toContain('irpef|2027-saldo');
  });

  test('caso 3: forfettario, imposta, contributi e acconti in una riga per data; stesso segno della Partita IVA', () => {
    const x = o => ({ oggi: '2026-12-23', irpef: () => null, scadenze: {}, piva: piva(o) });
    const L = C.elenco(x());
    expect(L.map(riga)).toEqual([['piva|2027-saldo', '2027-06-30', 'Saldo e primo acconto', 9203.69], ['redditi|2027', '2027-11-02', 'Dichiarazione dei redditi', null], ['piva|2027-acconto', '2027-11-30', 'Secondo acconto', 2796.77]]);
    expect(J(L[0].parti.map(p => [p.nome, p.importo]))).toEqual([['Saldo imposta e contributi', 6406.92], ['1° acconto imposta', 1170], ['1° acconto contributi', 1626.77]]);
    expect([L[0].sotto2, C.sotto(L[0], '2026-12-23', true).t]).toEqual(['Tasse e contributi', 'Entro il 30 giugno 2027']);
    expect(J(L[0].segni)).toEqual([{ dove: 'piva', anno: 2027, k: 'saldo' }, { dove: 'piva', anno: 2027, k: 'imp1' }, { dove: 'piva', anno: 2027, k: 'inps1' }]);
    // «Pagato» sul primo acconto nella scheda della Partita IVA: qui resta solo quello che manca
    const M = C.elenco(x({ spunte: { 2027: { imp1: true } } }));
    expect([M[0].pagata, M[0].importo]).toEqual([false, 8033.69]);
    expect(C.elenco(x({ spunte: { 2027: { imp1: true, inps1: true, saldo: true } } }))[0].pagata).toBe(true);
    // chi ha già scritto i dati dell'anno prima: valgono quelli, senza contarli due volte
    const N = C.elenco(x({ dati: { 2027: { impPrec: 1000, redPrec: 0 } } }));
    expect(N[0].importo).toBe(6906.92); expect(N[2].importo).toBe(500);
    // apre nel 2027: niente saldo né dichiarazione nel 2027; il 730 resta
    expect(C.elenco({ ...x({ anno: 2027 }), irpef: y => y === 2026 ? senza(40, 40)() : null }).map(v => v.tipo)).toEqual(['saldo', '730']);
    // Partita IVA e un lavoro: l'IRPEF va con le date della Partita IVA, da sé, e il 730 non c'è
    const D = C.elenco({ ...x(), irpef: y => y === 2026 ? { facoltativo: false, risultato: 100, acconto: null, quando: 'lavoro' } : null });
    expect(D.map(v => v.tipo)).toEqual(['saldo', 'redditi', 'acconto']); expect(D[0].importo).toBe(9303.69); expect(C.nota(D[0])).toContain('di solito');
  });

  test('artigiani: le quattro rate fisse, la quarta a febbraio dell’anno dopo', () => {
    const L = C.elenco({ oggi: '2027-01-10', irpef: () => null, scadenze: {}, piva: piva({ prev: 'art' }) }).filter(v => v.tipo === 'contributi');
    expect(L.map(v => v.data)).toEqual(['2027-02-16', '2027-05-17', '2027-08-20', '2027-11-16']);
    expect(L[0].k).toBe('piva|2026-fis4'); expect(L[0].titolo).toBe('Contributi fissi · 4ª rata');
  });

  test('caso 4: lo trattiene il datore o l’INPS: niente interruttore, niente avviso; un reddito solo: «Se lo fai»', () => {
    const L = q => C.elenco({ oggi: '2027-06-28', irpef: y => y === 2026 ? { facoltativo: false, risultato: 60, acconto: SC.acconto730(400), quando: q } : null, scadenze: {} });
    expect(L('lavoro').map(v => [v.titolo, v.importo, v.segni.length, C.sotto(v, '2027-06-28', true).t])).toEqual([
      ['Saldo del 730', 220, 0, 'Da luglio 2027 lo trattiene il datore: non devi pagarlo tu'],
      ['730', null, 1, 'Entro il 30 settembre 2027'],
      ['Secondo acconto', 240, 0, 'A novembre 2027 lo trattiene il datore: non devi pagarlo tu']]);
    expect(C.sotto(L('pensione')[0], '2027-06-28', true).t).toBe('Da agosto o settembre 2027 lo trattiene l’INPS: non devi pagarlo tu');
    expect(J(C.perAvviso(L('lavoro'))).map(p => p.tipo)).toEqual(['730']);
    const X = { n: 1, dati: { lavori: [{ tipo: 'dip' }] } }, S = { R: 20000, separati: 1, risultato: 3, quando: 'lavoro' };
    expect(C.dal730(X, S, false).facoltativo).toBe(true); expect(C.dal730(X, S, true).facoltativo).toBe(false);
    expect(C.dal730({ n: 1, dati: { lavori: [{ tipo: 'dom' }] } }, S, false).facoltativo).toBe(false);
    expect([C.dal730({ n: 0, dati: { lavori: [] } }, { R: 0 }, false), C.dal730(null, null)]).toEqual([null, null]);
    const F = C.elenco({ oggi: '2027-09-20', irpef: () => C.dal730(X, S, false), scadenze: {} })[0];
    expect([C.sotto(F, '2027-09-20', true).t, C.vicina([F], '2027-09-20'), C.perAvviso([F]).length]).toEqual(['Se lo fai, entro il 30 settembre, tra 10 giorni', null, 0]);
  });

  test('caso 6: chi non ha niente vede una lista vuota', () => {
    expect(J(C.elenco({ oggi: '2026-12-23', irpef: () => null, scadenze: {}, piva: null }))).toEqual([]);
    expect(J(C.elenco({ oggi: '2026-12-23', scadenze: undefined }))).toEqual([]);
  });

  test('bollo: ogni anno, passato per 30 giorni, segnato; altre voci (IMU, ordinaria)', () => {
    const S = { b1: { tipo: 'bollo', nome: '', mese: 12, importo: null, updatedAt: 1 } };
    const L = o => C.elenco({ oggi: o, scadenze: S }).map(v => v.k);
    expect(L('2026-12-22')).toEqual(['bollo|b1|2026']); expect(L('2027-01-30')).toEqual(['bollo|b1|2026', 'bollo|b1|2027']); expect(L('2027-01-31')).toEqual(['bollo|b1|2027']);
    const T = o => C.sotto(C.elenco({ oggi: o, scadenze: S })[0], o, true);
    expect([T('2026-12-22'), T('2026-12-30'), T('2026-12-31'), T('2027-01-05'), T('2026-12-01')].map(x => x.t)).toEqual(['Entro il 31 dicembre, tra 9 giorni', 'Entro domani, 31 dicembre', 'Entro oggi, 31 dicembre',
      'Era entro il 31 dicembre: se l’hai pagata, segnala come fatta', 'Entro il 31 dicembre 2026']);
    const S2 = { ...S, 'fatto|bollo|b1|2026': { data: '2026-12-22', updatedAt: 2 } };
    expect(J(C.elenco({ oggi: '2027-01-05', scadenze: S2 }).map(v => v.k))).toEqual(['bollo|b1|2027']);
    const A = C.elenco({ oggi: '2027-06-01', scadenze: {}, altre: [{ k: 'imu|c1|2027-1', tipo: 'imu', data: '2027-06-16', titolo: 'IMU · prima rata', importo: 210, pagata: false }, { k: 'x', data: 'boh' }] });
    expect(A.map(riga)).toEqual([['imu|c1|2027-1', '2027-06-16', 'IMU · prima rata', 210]]);
  });

  test('SC-1…SC-3: l’avviso dice tipo, data e quante; mai il nome né l’importo; 7 giorni prima e il giorno stesso', () => {
    const S = { b1: { tipo: 'bollo', nome: 'Panda di Mario', mese: 12, importo: 190, updatedAt: 1 }, b2: { tipo: 'bollo', nome: 'Moto', mese: 12, importo: 33.33, updatedAt: 1 } };
    const A = C.perAvviso(C.elenco({ oggi: '2026-12-24', avanti: 15, scadenze: S }));
    expect(J(A)).toEqual([{ data: '2026-12-31', tipo: 'bollo', n: 2 }]);
    expect(C.diOggi(A, '2026-12-24').map(p => C.avviso(p, '2026-12-24'))).toEqual(['2 scadenze entro il 31 dicembre, tra 7 giorni: Bollo auto e un’altra']);
    expect(C.diOggi(A, '2026-12-25')).toHaveLength(0); expect(C.avviso(C.diOggi(A, '2026-12-31')[0], '2026-12-31')).toBe('2 scadenze entro oggi, 31 dicembre: Bollo auto e un’altra');
    expect(C.avviso({ data: '2026-12-31', tipo: 'bollo', n: 1 }, '2026-12-24')).toBe('Bollo auto: entro il 31 dicembre, tra 7 giorni');
    expect(C.avviso({ data: '2027-03-08', tipo: 'imu', n: 3 }, '2027-03-08')).toBe('3 scadenze entro oggi, 8 marzo: IMU e altre 2');
    expect(C.avviso({ data: '2027-03-08', tipo: 'imu', n: 1 }, '2027-03-01')).toBe('IMU: entro l’8 marzo, tra 7 giorni');
    expect(C.diOggi([{ data: '2026-12-24', tipo: 'Panda', n: 1 }, null, { data: 'x', tipo: 'bollo' }], '2026-12-24')).toHaveLength(0);
  });

  test('SC-4, SC-5: solo voci conosciute, nome di 40 caratteri, targa riconosciuta', () => {
    const V = (id, v) => J(C.valida(id, v));
    expect(V('b1', { id: 'b1', tipo: 'bollo', nome: '  La\u0007 Panda  ' + 'x'.repeat(60), mese: 12, importo: 190.004, updatedAt: 5, targa: 'AB123CD' }))
      .toEqual({ id: 'b1', tipo: 'bollo', nome: 'La Panda ' + 'x'.repeat(31), mese: 12, importo: 190, updatedAt: 5 });
    for (const m of [0, 13, '12', 1.5, null]) expect(V('b', { tipo: 'bollo', mese: m })).toBe(null);
    for (const i of [Infinity, -1, '190', 1e7, NaN]) expect(V('b', { tipo: 'bollo', mese: 1, importo: i }).importo).toBe(null);
    expect([V('b', { tipo: 'altro', mese: 1 }), V('b<i>', { tipo: 'bollo', mese: 1 }), V('fatto|xx', { data: '2026-01-01' }), V('fatto|730|2027', { data: '2026-02-30' }), V('b', [])]).toEqual([null, null, null, null, null]);
    expect(V('fatto|bollo|b1|2027', { data: '2027-01-02', updatedAt: 3, nota: 'x' })).toEqual({ id: 'fatto|bollo|b1|2027', data: '2027-01-02', updatedAt: 3 });
    expect(V('b1', { tipo: 'bollo', nome: 'Panda', mese: 1, deleted: true, updatedAt: 9 })).toEqual({ id: 'b1', deleted: true, updatedAt: 9 });
    expect(['AB123CD', 'panda ab 123 cd', 'AB-123-CD', 'Panda', 'Audi A3', 'Golf 123'].map(C.pareTarga)).toEqual([true, true, true, false, false, false]);
  });
});
