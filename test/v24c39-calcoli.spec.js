// 24c.39 · «Banca ore» (R-BO di consegne/04-regole-banca-ore.md, casi BO1-BO11; requisiti 03 t83 B1-B2). Conti sul file dell'app
// soldirini/stipcalc.js. Solo numeri inventati (D-089). SOLDIRINI_SITO: per la controprova sul codice di prima.
const path = require('path');
const { test, expect } = require('./helpers/prova');
globalThis.window = globalThis;
const SITO = process.env.SOLDIRINI_SITO || path.join(__dirname, '..', 'soldirini');
require(path.join(SITO, 'numeri.js'));
require(path.join(SITO, 'stipcalc.js'));
require(path.join(SITO, 'pencalc.js'));
const C = globalThis.StipCalc;

// 1.680 € al mese con divisore 168 = 10 €/ora; straordinario al 25%. A turni con «Ore al mese oltre le quali è straordinario» 0:
// ogni ora segnata è straordinario, la paga del mese resta 1.680 (paga mensile)
const lavoro = (x = {}) => Object.assign({ id: 'L1', nome: 'Lavoro di prova', modo: 'turni', paga: { tipo: 'mensile', importo: '1680', divisore: 168 },
  magg: { stra: '25' }, nott: {}, tipi: [{ id: 'W', nome: 'Lavoro', cat: 'lavoro', da: '', a: '', pausa: '', ore: '' }], oreMese: '0', dal: '2026-01-01', al: '',
  tratt: '', mens: null, assPagate: {} }, x);
let n = 0;
const turno = (tipo, data, ore, x = {}) => Object.assign({ id: 't' + (n++), lid: 'L1', data, tipo, da: '', a: '', pausa: '', ore: ore == null ? '' : String(ore) }, x);
const stra10 = [turno('W', '2026-02-10', 10)];
const banca = (x = {}) => lavoro(Object.assign({ bo: { modo: 'banca' } }, x));
const mese = (lv, T, ym) => C.calcolaMese(lv, T, ym);

test.describe('24c.39 · R-BO, libro dei casi di 04', () => {
  test('BO1 «Pagato nel mese», 10 ore: +125,00 come oggi, nessun saldo', () => {
    const M = mese(lavoro(), stra10, '2026-02');
    expect([M.lordo, M.E.stra, M.E.banca, M.bo.mese]).toEqual([1805, 125, undefined, undefined]);
  });
  test('BO2 «In banca ore», 10 ore a febbraio: +0,00 nel mese, saldo +10 ore al 25%', () => {
    const M = mese(banca(), stra10, '2026-02');
    expect([M.lordo, M.E.stra, M.bo.gruppi, M.bo.mese.dentro, M.bo.mese.saldo]).toEqual([1680, 0, [{ pct: 0.25, ore: 10 }], 10, 10]);
  });
  test('BO3 «In banca ore, con la maggiorazione in busta», 10 ore: +25,00, saldo +10 ore senza percentuale', () => {
    const M = mese(lavoro({ bo: { modo: 'magg' } }), stra10, '2026-02');
    expect([M.lordo, M.E.stra, M.bo.gruppi, M.bo.mese.saldo]).toEqual([1705, 25, [{ pct: 0, ore: 10 }], 10]);
  });
  test('BO4 BO2, poi 8 ore di «Banca ore» a marzo con la paga mensile: marzo 1.680,00, saldo 2 ore', () => {
    const T = [...stra10, turno('bancaore', '2026-03-10', 8)];
    const M = mese(banca(), T, '2026-03');
    expect([M.lordo, M.T.banca, M.T.nonretr, M.bo.mese.usate, M.bo.mese.saldo]).toEqual([1680, 8, 0, 8, 2]);
  });
  test('BO5 paga oraria 10 €, 8 ore di «Banca ore» in un giorno senza turno: +80,00, saldo −8 ore', () => {
    const lv = lavoro({ paga: { tipo: 'oraria', importo: '10' }, oreMese: '' });
    const M = mese(lv, [turno('bancaore', '2026-03-10', 8)], '2026-03');
    expect([M.lordo, M.bo.mese.saldo]).toEqual([80, -8]);
  });
  test('BO6 «a gennaio»: le 2 ore rimaste al 31/12 si pagano a gennaio, +25,00 (2 × 10 × 1,25); BO6b da BO3 +20,00', () => {
    const T = [...stra10, turno('bancaore', '2026-03-10', 8)];
    const D = mese(banca(), T, '2026-12'), J = mese(banca(), T, '2027-01');
    expect([D.bo.mese.saldo, D.E.banca]).toEqual([2, undefined]);
    expect([J.E.banca, J.lordo, J.bo.mese.scadenza, J.bo.mese.saldo]).toEqual([25, 1705, { ore: 2, imp: 25 }, 0]);
    expect(mese(lavoro({ bo: { modo: 'magg' } }), T, '2027-01').E.banca).toBe(20);
  });
  test('BO7 contratto fino al 30/06, 6 ore rimaste al 25%: giugno +75,00; TFR di fine contratto con giugno nella base (base uguale a «Pagato nel mese»)', () => {
    const T = [turno('W', '2026-02-10', 6)];
    const al = { al: '2026-06-30' };
    const G = mese(banca(al), T, '2026-06');
    expect([G.E.banca, G.lordo, G.bo.mese.fine, G.bo.mese.saldo]).toEqual([75, 1755, { ore: 6, imp: 75 }, 0]);
    // il mese dopo «Al» non paga di nuovo
    expect(mese(banca(al), T, '2026-07').E.banca).toBeUndefined();
    const base = lv => C.tfrFine(lv, { turni: T, buste: [], oggi: '2026-12-04' }).base;
    expect(base(banca(al))).toBe(base(lavoro(al)));
  });
  test('BO8 come BO7 con la paga oraria salita a 10,50 €: giugno +78,75 (paga del momento del pagamento)', () => {
    const lv = banca({ al: '2026-06-30', paga: { tipo: 'oraria', importo: '10.5' } });
    expect(mese(lv, [turno('W', '2026-02-10', 6)], '2026-06').E.banca).toBe(78.75);
  });
  test('BO9 CCNL Turismo: 4 ore di straordinario di notte al 48% in banca, pagate a gennaio: +59,20', () => {
    const lv = banca({ magg: { stra: '20', straNott: '48' }, nott: { da: '22:00', a: '06:00' } });
    const T = [turno('W', '2026-02-10', null, { da: '00:00', a: '04:00' })];
    const F = mese(lv, T, '2026-02');
    expect([F.E.stra, F.bo.gruppi]).toEqual([0, [{ pct: 0.48, ore: 4 }]]);
    expect(mese(lv, T, '2027-01').E.banca).toBe(59.2);
  });
  test('BO10 12 ore usate con un saldo di 10: −2 ore (il saldo va sotto zero, nessuna trattenuta)', () => {
    const T = [...stra10, turno('bancaore', '2026-03-10', 8), turno('bancaore', '2026-03-11', 4)];
    const M = mese(banca(), T, '2026-03');
    expect([M.lordo, M.bo.mese.saldo]).toEqual([1680, -2]);
    // le ore fatte dopo coprono prima il saldo sotto zero
    expect(mese(banca(), [...T, turno('W', '2026-04-10', 5)], '2026-04').bo.mese.saldo).toBe(3);
  });
  test('BO11 controprova: nessuna scelta → nessuna banca ore, stesse cifre di prima (anche con la stima del mese e dell’anno)', () => {
    expect(C.bancaOre(lavoro(), stra10, '2026-02')).toBeNull();
    const M = mese(lavoro(), stra10, '2026-02');
    expect(Object.keys(M.E)).toEqual(['base', 'stra', 'nott', 'fest', 'dom']);
    const s = C.stimaStipendio(lavoro(), '2026-02', { turni: stra10, buste: [], oggi: '2026-12-04' });
    expect(s.lordo).toBe(1805);
  });
});

test.describe('24c.39 · ore non usate, ordine e ore di partenza', () => {
  test('«dopo … mesi» (3): le ore di febbraio si pagano a maggio; «solo quando lo chiedo»: restano finché non si segnano', () => {
    const m3 = banca({ bo: { modo: 'banca', scad: 'mesi', mesi: '3' } });
    expect([mese(m3, stra10, '2026-04').E.banca, mese(m3, stra10, '2026-05').E.banca]).toEqual([undefined, 125]);
    const man = { modo: 'banca', scad: 'mano' };
    expect(mese(banca({ bo: man }), stra10, '2027-01').bo.mese.saldo).toBe(10);
    // «Segna ore pagate»: 4 ore a maggio → +50,00; più ore di quelle che ci sono → solo quelle che ci sono
    const R = mese(banca({ bo: Object.assign({ pag: { '2026-05': '4' } }, man) }), stra10, '2026-05');
    expect([R.E.banca, R.bo.mese.richiesta, R.bo.mese.saldo]).toEqual([50, { ore: 4, imp: 50 }, 6]);
    expect(mese(banca({ bo: Object.assign({ pag: { '2026-05': '40' } }, man) }), stra10, '2026-05').bo.mese.richiesta).toEqual({ ore: 10, imp: 125 });
    // «Segna ore pagate» vale anche con «a gennaio»
    expect(mese(banca({ bo: { modo: 'banca', pag: { '2026-05': '4' } } }), stra10, '2026-05').E.banca).toBe(50);
  });
  test('le ore si usano dalle più vecchie: 10 ore al 25% a febbraio, 4 al 48% di notte a marzo, 10 usate → restano 4 ore al 48%', () => {
    const lv = banca({ magg: { stra: '25', straNott: '48' }, nott: { da: '22:00', a: '06:00' } });
    const T = [...stra10, turno('W', '2026-03-10', null, { da: '00:00', a: '04:00' }), turno('bancaore', '2026-04-10', 10)];
    expect(mese(lv, T, '2027-01').bo.mese.scadenza).toEqual({ ore: 4, imp: 59.2 });
  });
  test('ore già in banca: 12,5 dal mese scritto, con la % dello straordinario; sotto zero; il mese scritto taglia le ore prima', () => {
    const I = { modo: 'banca', iniz: '12,5', inizMese: '2026-03' };
    expect(mese(banca({ bo: I }), stra10, '2026-03').bo.mese.saldo).toBe(12.5); // le 10 ore di febbraio sono prima del mese scritto
    expect(mese(banca({ bo: I }), [...stra10, turno('W', '2026-04-10', 2)], '2026-04').bo.mese.saldo).toBe(14.5);
    expect(mese(banca({ bo: { modo: 'banca', iniz: '-2', inizMese: '2026-01' } }), stra10, '2026-02').bo.mese.saldo).toBe(8);
    // anche con «Pagato nel mese» le ore di partenza fanno il saldo e si pagano a gennaio
    const J = mese(lavoro({ bo: { iniz: '4', inizMese: '2026-01' } }), [], '2027-01');
    expect(J.E.banca).toBe(50);
  });
});

test.describe('24c.39 · dati strani e tipi di rapporto (03 t83 B1, B2)', () => {
  test('valori sconosciuti o rovinati da Drive → valori di partenza, nessun errore', () => {
    for (const bo of ['xyz', 5, null, [], { modo: 'xyz' }, { modo: 5, scad: 'boh', mesi: 'abc', iniz: 'abc', pag: 'x' }, { iniz: 1e9 }, { iniz: 'NaN' }, { pag: { x: '1', '2026-05': '-3', '2026-06': 'abc' } }]) {
      expect(C.bancaOre(lavoro({ bo }), stra10, '2026-12'), JSON.stringify(bo)).toBeNull();
      expect(mese(lavoro({ bo }), stra10, '2026-02').lordo, JSON.stringify(bo)).toBe(1805);
    }
    expect(C.boDi(lavoro({ bo: { mesi: '0' } })).mesi).toBe(12);
    expect(C.boDi(lavoro({ bo: { mesi: '2.5' } })).mesi).toBe(12);
    expect(C.boDi(lavoro({ bo: { iniz: '2001' } })).iniz).toBe(0);
    expect(C.boDi(lavoro({ bo: { iniz: '-2000' } })).iniz).toBe(-2000);
  });
  test('solo Dipendente e Apprendista: per gli altri lo straordinario si paga nel mese e un giorno «Banca ore» già salvato non è pagato', () => {
    expect(mese(banca({ tipoRapporto: 'appr' }), stra10, '2026-02').lordo).toBe(1680);
    for (const t of ['dom', 'cococo', 'stag', 'sport']) {
      const M = mese(banca({ tipoRapporto: t }), [...stra10, turno('bancaore', '2026-02-11', 8)], '2026-02');
      expect([M.E.stra, M.T.banca, M.T.nonretr, M.bo.mese], t).toEqual([125, 0, 8, undefined]);
    }
  });
  test('stima dello stipendio: le ore pagate a gennaio entrano nel lordo, nei contributi e nell’IRPEF come lo straordinario', () => {
    const T = [...stra10, turno('bancaore', '2026-03-10', 8)];
    const s = C.stimaStipendio(banca({ al: '' }), '2027-01', { turni: T, buste: [], oggi: '2026-12-04' });
    const p = C.stimaStipendio(lavoro(), '2027-01', { turni: [], buste: [], oggi: '2026-12-04' });
    expect(s.lordo).toBe(p.lordo + 25);
    expect(s.contributi).toBeGreaterThan(p.contributi);
  });
  test('stima dalla media (a turni, mesi senza turni): le ore della banca ore pagate in un mese non alzano la media', () => {
    // con «a gennaio» le ore di partenza (4) si pagano a gennaio 2027: la media di febbraio non le conta
    const lvI = banca({ paga: { tipo: 'oraria', importo: '10' }, oreMese: '', bo: { modo: 'banca', iniz: '4', inizMese: '2026-09' } });
    const T2 = [turno('W', '2026-10-10', 100), turno('W', '2026-11-10', 100), turno('W', '2027-01-12', 100)];
    const f = C.stimaStipendio(lvI, '2027-02', { turni: T2, buste: [], oggi: '2026-12-04' });
    expect(f.base).toBe('media');
    expect(f.lordo).toBe(1000);
    expect(C.calcolaMese(lvI, T2, '2027-01').lordo).toBe(1050);
  });
});
