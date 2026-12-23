// O4 · anno dell'ordinario come nel prototipo di 02 (stile-scena/prototipo-stima-ordinario). Dati inventati (D-089).
'use strict';
const { base } = require('./fatture');
const OGGI = '2026-12-23T10:00:00+01:00';
const ORD = { regime: 'ord', anno: '2019', ivaPer: 'tri', ivaAliq: 22, esente: '', ritenuta: true, rivalsa: false, bollo: false };
// 4 fatture (una a trimestre, 30.000 € in tutto, ritenuta sulle prime due), 4 spese da 500 € con l'IVA che si recupera
async function anno(page, { spunte = { oi1: true, oi2: true, oc1: true, oc2: true, iva1: true, iva2: true, iva3: true }, dati = { versati: 6500, impPrec: 1000, redPrec: 24932.9, ivaPrec: 1500 } } = {}) {
  await base(page, { conf: ORD });
  await page.evaluate(([spunte, dati]) => {
    const ora = Date.now(); D().fatture = {};
    [['2026-02-10', 7000, true, '2026-03-01'], ['2026-05-10', 8000, true, '2026-06-01'], ['2026-08-10', 7000, false, '2026-09-01'], ['2026-11-10', 8000, false, '2026-12-10']].forEach(([data, prezzo, rit, inc], i) => {
      const righe = [{ desc: 'Consulenza', q: 1, prezzo }], reg = { regime: 'ord', rivalsa: false, bollo: false, prev: 'gs', iva: { aliq: 22 }, ritenuta: rit };
      D().fatture['o' + i] = { id: 'o' + i, anno: 2026, numero: i + 1, serie: '', data, tipoDoc: 'copia-cortesia', stato: 'pagata', dataIncasso: inc, cliente: { id: 'c1', tipo: 'azienda', nome: 'Cliente Esempio Srl' },
        pid: '', mesi: [], righe, regole: reg, totali: FattCalc.totali(righe, reg, 'gs', false), createdAt: ora, updatedAt: ora };
    });
    D().spesePiva = {}; [['2026-02-12', 80], ['2026-05-12', 70], ['2026-08-12', 90], ['2026-11-12', 60]].forEach(([data, iva], i) => {
      D().spesePiva['s' + i] = { id: 's' + i, data, desc: 'Materiale', tipo: 'lavoro', imponibile: 500, iva, contanti: false, bene: false, created: 1, updatedAt: 1 }; });
    D().piva.y2026 = Object.assign({ updatedAt: ora }, dati); D().piva.s2026 = { v: spunte, updatedAt: ora };
    impost().tasse = { 2026: { altri: '', add: 2.53 } };
    changed(); render();
  }, [spunte, dati]);
}

module.exports = { OGGI, ORD, anno };
