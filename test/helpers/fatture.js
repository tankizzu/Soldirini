// Aiuti delle prove delle fatture (v27, P2a e P2b). Dati inventati (D-089).
'use strict';
const OGGI = '2026-11-19T10:00:00+01:00';
const PIVA_U = '01234567897', PIVA_C = '09876543217', PIVA_D = '11111111115', IBAN = 'IT60X0542811101000000123456', CF_P = 'RSSMRA80A01H501U';
// dati inventati: progetto «Partita IVA» Alfa Design con 960 € a ottobre e 1.000 € a novembre, Gestione separata, rivalsa e bollo accesi
async function base(page, { conf = {}, fatt = { piva: PIVA_U, iban: IBAN }, cliente = true, attiva = true } = {}) {
  await page.evaluate(([conf, fatt, cl, attiva, pc]) => {
    const ora = Date.now(); const p = nuovoProgetto({ id: 'pa', nome: 'Alfa Design' }); p.ore.attivo = true; p.ore.categoria = 'piva'; p.ore.ritenuta = 0; p.updatedAt = ora; D().progetti.pa = p;
    const ev = (id, data, v) => { D().eventi[id] = { id, pid: 'pa', data, tipo: 'altro', titolo: 'Grafica', ore: true, fisso: String(v), fasce: [], rimborso: false, spese: [], created: ora, updatedAt: ora }; };
    ev('e10', '2026-10-05', 960); ev('e11', '2026-11-03', 1000);
    D().piva = { conf: Object.assign({ attiva, regime: 'forf', anno: '2019', att: 'prof', ateco: '', aliq: 15, prev: 'gs', altraPrev: false, rid35: false, rivalsa: true, bollo: true, updatedAt: ora }, conf) };
    if (fatt) D().piva.fatt = Object.assign({ updatedAt: ora }, fatt);
    Object.assign(D().profilo, { nome: 'Laura', cognome: 'Esempio', cf: 'BNCLRA85M41L219X', via: 'Via Verdi 3', residenza: 'Torino', updatedAt: ora });
    if (cl) D().clienti = { c1: { id: 'c1', tipo: 'azienda', nome: 'Cliente Esempio Srl', piva: pc, via: 'Via Roma 1', cap: '20100', comune: 'Milano', prov: 'MI', naz: 'IT', pid: 'pa', updatedAt: ora } };
    changed(); tab = 'rie'; render();
  }, [conf, fatt, cliente, attiva, PIVA_C]);
}
// fattura già salvata, scritta nei dati come la salva l'app
async function conFattura(page, o = {}) {
  return page.evaluate(o => {
    const id = o.id || uid(), t = FattCalc.totali(o.righe || [{ desc: 'Alfa Design – novembre 2026', q: 1, prezzo: 1000, ym: '2026-11' }], { rivalsa: true, bollo: true }, 'gs', o.tipoDoc === 'pro-forma');
    D().fatture = D().fatture || {};
    D().fatture[id] = Object.assign({ id, anno: 2026, numero: 14, serie: '', data: '2026-11-19', tipoDoc: 'copia-cortesia', stato: 'emessa', cliente: Object.assign({ id: 'c1' }, Fatture.pulisciCliente(D().clienti.c1)),
      pid: 'pa', mesi: ['2026-11'], righe: [{ desc: 'Alfa Design – novembre 2026', q: 1, prezzo: 1000, ym: '2026-11' }], regole: { rivalsa: true, bollo: true, prev: 'gs' }, totali: t, createdAt: Date.now(), updatedAt: Date.now() }, o);
    changed(); render(); return id;
  }, o);
}
module.exports = { OGGI, PIVA_U, PIVA_C, PIVA_D, IBAN, CF_P, base, conFattura };
