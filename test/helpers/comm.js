// Aiuti delle prove di P4 (v29, «Per il commercialista»). Dati inventati (D-089): casi di 04 t97 §5 (3° trimestre 2026),
// P5 (v30): con nota() e N1 la 18/2026 torna annullata dalla nota N1 (04 t98 RE1, RE2).
'use strict';
const { PIVA_C } = require('./fatture');
const OGGI_P4 = '2026-12-06T10:00:00+01:00';

// scrive le fatture nei dati come le salva l'app; o = {id, numero, numTesto, desc, driveId, data, tipo:'copia'|'xml'|'pdf'|'senza'|'pf', comp, riv, bollo, stato, inc, rit, contributi, collegata, acconto, cliente}
async function fatture(page, L) {
  return page.evaluate(([L, pc]) => {
    D().fatture = D().fatture || {};
    const cli = Object.assign({ id: 'c1' }, Fatture.pulisciCliente(D().clienti.c1));
    for (const o of L) {
      const comp = o.comp ?? 1000, riv = o.riv ?? FattCalc.r2(comp * 0.04), lordo = FattCalc.r2(comp + riv);
      const conBollo = o.bollo ?? lordo > 77.47, tot = FattCalc.r2(lordo + (conBollo ? 2 : 0));
      const pf = o.tipo === 'pf', all = ['xml', 'pdf', 'senza'].includes(o.tipo);
      const tratt = [...(o.rit ? [{ tipo: 'RT01', importo: o.rit }] : []), ...(o.contributi ? [{ tipo: 'RT04', importo: o.contributi }] : [])];
      const rit = FattCalc.r2(tratt.reduce((a, t) => a + t.importo, 0));
      const totali = { compenso: comp, rivalsa: riv, imponibile: lordo, bollo: conBollo ? 2 : 0, totale: tot, daIncassare: tot, bolloDaVersare: conBollo && !pf ? 2 : 0, bolloDovuto: conBollo, ritenuta: rit, ...(all ? { ricevuto: FattCalc.r2(tot - rit) } : {}) };
      const anno = +(o.data || '2026').slice(0, 4);
      D().fatture[o.id] = Object.assign({
        id: o.id, anno, numero: o.numero, serie: pf ? 'PF' : '', data: o.data, tipoDoc: pf ? 'pro-forma' : all ? 'fattura' : 'copia-cortesia', stato: o.stato || (o.inc ? 'pagata' : 'emessa'), dataIncasso: o.inc || '',
        cliente: o.cliente ? Object.assign({ id: '' }, Fatture.pulisciCliente(o.cliente)) : cli, pid: '', mesi: [], righe: [{ desc: o.desc || 'Progettazione grafica', q: 1, prezzo: comp }],
        regole: { rivalsa: riv > 0, bollo: conBollo, prev: 'gs' }, totali, createdAt: Date.now(), updatedAt: Date.now()
      }, all ? { numTesto: o.numTesto || String(o.numero), acconto: !!o.acconto, trattenute: tratt, allegato: o.tipo === 'senza' ? null : { tipo: o.tipo, id: o.driveId || '', link: '' } } : {},
      o.collegata ? { collegata: o.collegata } : {}, o.ricevuto ? { ricevuto: o.ricevuto } : {}, o.deleted ? { deleted: true, deletedAt: Date.now() } : {});
    }
    changed(); render();
  }, [L, PIVA_C]);
}
// file allegato sul telefono (come lo salva P3), per lo zip
const fileAll = (page, id, testo, tipo = 'xml') => page.evaluate(([id, t, tipo]) => soldiriniFile.fset('fattx|' + id, { nome: 'x', tipo: tipo === 'pdf' ? 'application/pdf' : 'application/xml', blob: new Blob([t], { type: tipo === 'pdf' ? 'application/pdf' : 'application/xml' }) }), [id, testo, tipo]);

// 3° trimestre 2026 di 04 §5: 1-10, 12, 13 nel 1° semestre (senza bollo, per non cambiare i bolli dei casi), poi i documenti del caso
const T3 = [
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13].map(n => ({ id: 'h' + n, numero: n, data: `2026-0${1 + Math.floor((n - 1) / 3)}-1${n % 3}`, comp: 50, riv: 2, bollo: false, inc: `2026-0${1 + Math.floor((n - 1) / 3)}-2${n % 3}` })),
  { id: 'f11', numero: 11, data: '2026-06-28', comp: 250, riv: 10, inc: '2026-07-03' },
  { id: 'f14', numero: 14, data: '2026-07-03', inc: '2026-07-10' },
  { id: 'f15', numero: 15, data: '2026-07-10', comp: 500, riv: 20, inc: '2026-08-02', collegata: 'pf3' },
  { id: 'pf3', numero: 3, tipo: 'pf', data: '2026-07-01', comp: 500, riv: 20, inc: '2026-08-02', collegata: 'f15' },
  { id: 'f16', numero: 16, tipo: 'xml', data: '2026-07-20', inc: '2026-07-25' },
  { id: 'f17', numero: 17, data: '2026-08-05', comp: 70, riv: 2.8, inc: '2026-08-05' },
  { id: 'f18', numero: 18, data: '2026-09-01' },
  { id: 'f19', numero: 19, tipo: 'xml', data: '2026-09-12', comp: 1000, riv: 0, rit: 200, inc: '2026-09-20' },
  { id: 'f21', numero: 21, tipo: 'senza', data: '2026-09-28', comp: 300, riv: 12 },
  { id: 'pf4', numero: 4, tipo: 'pf', data: '2026-09-15', comp: 500, riv: 20 }
];
// P5 (v30): nota di credito scritta nei dati come la salva l'app; o = {id, num, data, rif, eff:'c1'|'c2', forma:'copia'|'all'|'carta', comp, riv, bollo, file:'xml'|'pdf'|null}
async function nota(page, o) {
  return page.evaluate(o => {
    const f = o.rif ? Fatture.fattura(o.rif) : null, comp = o.comp ?? (f ? f.totali.compenso : 1000), riv = o.riv ?? (f ? f.totali.rivalsa : 0), tot = FattCalc.r2(comp + riv), carta = o.forma === 'carta';
    const bollo = o.bollo ?? tot > 77.47;
    D().fatture[o.id] = Object.assign({ id: o.id, tipoDoc: 'nota-credito', serie: carta ? 'NC' : '', numero: carta ? o.num : (/^\d+$/.test(o.num) ? +o.num : null), numTesto: carta ? '' : String(o.num), anno: +o.data.slice(0, 4), data: o.data, stato: 'emessa',
      forma: o.forma || 'copia', effetto: o.eff || 'c1', parziale: !!o.parziale, rif: o.rif || '', rifNome: f ? Fatture.nome(f) : '', rifData: f ? f.data : '',
      cliente: f ? Object.assign({}, f.cliente) : Object.assign({ id: 'c1' }, Fatture.pulisciCliente(D().clienti.c1)), righe: f ? f.righe.map(r => ({ desc: r.desc, q: r.q, prezzo: r.prezzo })) : [],
      totali: { compenso: -comp, rivalsa: -riv, imponibile: -tot, bollo: 0, totale: -tot, bolloDaVersare: bollo && !carta ? 2 : 0, bolloDovuto: bollo }, createdAt: Date.now(), updatedAt: Date.now() },
      o.file ? { allegato: { tipo: o.file, id: '', link: '' } } : {});
    changed(); render();
  }, o);
}
// RE1 di 04 t98: la 18/2026 annullata con la nota N1 del 10/09/2026 (−1.040,00, bollo sì), copia di cortesia
const N1 = { id: 'n1', num: 'N1', data: '2026-09-10', rif: 'f18', eff: 'c1', forma: 'copia' };
module.exports = { OGGI_P4, fatture, fileAll, T3, nota, N1 };
