// 48 · F6 dell'app nativa, parte «nel sito»: i conti dei progetti (ore e compensi, ritenuta per ricevuta e dei compensi sportivi,
// km e rimborso del mese, riepilogo, dovuti, mese d'incasso, anno, soglie, pagamenti dell'anno, attività da confermare) sono in un
// file puro, progcalc.js, usato dal sito e domani dall'app nativa.
// Qui: 1) il file si carica in Node da solo, senza pagina, dati dell'app né orologio; 2) su molti dati inventati (D-089) dà gli
// stessi risultati delle righe della 47 (dati/regole-47/progetti.js); 3) nella pagina, i conti sono quelli di progcalc.js.
const { test, expect } = require('./helpers/prova');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { SITO } = require('./helpers/google-finto');
const { nuovoDispositivo, avviata } = require('./helpers/app');

const leggi = f => fs.readFileSync(path.join(SITO, f), 'utf8');
const pad = n => String(n).padStart(2, '0');
const r2 = v => { const z = +v || 0; return Math.sign(z) * Math.round(+(Math.abs(z) * 100).toPrecision(12)) / 100; };
const SOGLIE = [{ id: 'sport15', nome: 'Compensi sportivi · esenzione IRPEF', limite: 15000, cat: 'sportivo' }, { id: 'sport5', nome: 'Compensi sportivi · contributi INPS', limite: 5000, cat: 'sportivo' }, { id: 'occ5', nome: 'Prestazioni occasionali · contributi INPS', limite: 5000, cat: 'occasionale' }];

// dati inventati, sempre gli stessi (seme fisso)
function seme(s) { return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function dati(R) {
  const int = (a, b) => a + Math.floor(R() * (b - a + 1)), uno = L => L[int(0, L.length - 1)], soldi = (a, b) => Math.round((a + R() * (b - a)) * 100) / 100;
  const data = () => `${int(2025, 2026)}-${pad(int(1, 12))}-${pad(int(1, 28))}`, ora = () => `${pad(int(6, 23))}:${uno(['00', '15', '30', '45'])}`;
  const d = { progetti: {}, eventi: {}, mesi: {}, pagamenti: {}, profilo: { cognome: 'Rossi Prova', natoA: 'Città finta', dataNascita: '1990-01-01', residenza: 'Città finta', via: 'Via finta 1', cf: 'XXXXXXXXXXXXXXXX', auto: { modello: 'Auto finta', targa: 'AA000AA' } } };
  const nP = int(0, 4);
  for (let i = 0; i < nP; i++) {
    const id = 'p' + i;
    d.progetti[id] = { id, nome: uno(['Squadra prova', 'Corso finto', 'Progetto X', 'Associazione Y']) + ' ' + i, colore: '#5b6475', ordine: int(0, 2), cartella: null, parent: null,
      rimborso: { attivo: R() < 0.8, origine: R() < 0.6 ? 'Casa finta' : '', tariffa: uno(['', '0,30', '0.35', '0.4']), tariffaData: uno(['', 'ACI 2026']), occasione: '', mansione: '', squadra: uno(['', 'U14', 'Prima']), assoc: { riga1: 'Spett.le', nome: 'Assoc finta', nomeBig: '', via: '', citta: '', cf: '' }, luoghi: [], logo: null },
      ore: { attivo: R() < 0.7, tariffa: uno(['', '10', '12.5', 15, '20']), ritenuta: uno([20, 0, 4, '20', undefined]), fasce: [], categoria: uno([undefined, 'occasionale', 'sportivo', 'sportivo', 'altro', 'piva']) },
      def: { tipo: 'allenamento' }, ...(R() < 0.4 ? { pagamento: { ritardo: uno([0, 1, 2, '1']) } } : {}), ...(R() < 0.1 ? { deleted: true } : {}), updatedAt: 1 };
    for (let k = int(0, 40); k > 0; k--) {
      const eid = `e${i}_${k}`, ore = R() < 0.6, rimborso = R() < 0.6;
      const e = { id: eid, pid: id, data: data(), tipo: uno(['allenamento', 'partita', 'amichevole', 'lavoro', 'altro']), titolo: uno(['', 'Avversari finti', 'Torneo']), created: int(1, 999999),
        ...(R() < 0.5 ? { ora: ora() } : {}), ...(R() < 0.3 ? { squadra: 'U16' } : {}) };
      if (ore) { e.ore = true; const q = R(); if (q < 0.15) e.fisso = String(soldi(20, 150)); else if (q < 0.3) e.oreMan = uno(['2', '1.5', 3]); else e.fasce = [{ da: ora(), a: ora() }, ...(R() < 0.3 ? [{ da: '22:00', a: '01:30' }] : [])];
        if (R() < 0.2) e.tariffa = soldi(8, 30); if (R() < 0.15) e.rit = uno([0, 10, 20]); }
      if (rimborso) { e.rimborso = true; e.km = uno(['', '12', 30, '45.5', 0]); e.luogo = uno(['', 'Palestra finta', 'Campo prova']); }
      if (R() < 0.25) e.spese = Array.from({ length: int(1, 3) }, () => ({ tipo: uno(['pedaggio', 'parcheggio', 'pasto', 'pernottamento', 'altro']), importo: soldi(1, 80), ...(R() < 0.3 ? { nota: 'Biglietto' } : {}), ...(R() < 0.2 ? { foto: 'f' + k } : {}) }));
      if (R() < 0.12) e.stato = 'previsto'; if (R() < 0.05) e.deleted = true;
      d.eventi[eid] = e;
    }
    for (let k = int(0, 3); k > 0; k--) { const ym = data().slice(0, 7); d.mesi[`${id}|${ym}`] = { pedaggi: uno([0, '5', 12.5]), altro: uno([0, '3']), pernEur: uno([0, 40]), pastiEur: uno([0, '15.5']), ...(R() < 0.3 ? { tariffa: '0.42' } : {}) }; }
    for (let k = int(0, 5); k > 0; k--) d.pagamenti[`${id}|${data().slice(0, 7)}|${uno(['o', 'r'])}`] = { pagato: R() < 0.85, data: R() < 0.1 ? '2026-02-31' : data(), updatedAt: 1 };
  }
  const oggi = data();
  return { d, oggi };
}
// lordi dei lavori «Sportivo dilettante» (inventati): nel sito arrivano da LavoriCalc.lordiLavoriSport
const lavoriSport = (y, escludi) => escludi === 'L1' ? [] : [{ ord: `${y}-030L1`, lordo: 4000, pct: 20 }, { ord: `${y}-090L1`, lordo: 9000, pct: 20 }];

// i due mondi: le righe della 47 e progcalc.js, sugli stessi dati
function mondi(x) {
  const ctx = { window: null, pad, r2, D: () => x.d, today: () => x.oggi, DB: { meta: { seq: 1 } }, impost: () => ({ soglie: SOGLIE }), soglia: id => SOGLIE.find(s => s.id === id).limite };
  ctx.window = ctx; ctx.lordiLavoriSport = lavoriSport;
  vm.runInNewContext(leggi('numeri.js'), ctx); vm.runInNewContext(leggi('progcalc.js'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'dati', 'regole-47', 'progetti.js'), 'utf8'), ctx);
  const px = { d: x.d, oggi: x.oggi, soglia15: 15000, lavoriSport, cache: new Map() };
  return { V: ctx.vecchio, P: ctx.ProgCalc, px };
}
const j = v => JSON.parse(JSON.stringify(v === undefined ? null : v, (k, v) => v instanceof Set ? [...v] : v));

test.describe('48 · conti dei progetti in un file puro', () => {
  test('P0 si carica in Node senza pagina e non usa pagina, dati dell’app, memoria o orologio', () => {
    const w = { window: {} }; vm.runInNewContext(leggi('numeri.js'), w); vm.runInNewContext(leggi('progcalc.js'), w);
    for (const f of ['riepilogo', 'dovuti', 'aggrega', 'soldiOre', 'docData', 'elencoPagamenti', 'daConfermare']) expect(typeof w.window.ProgCalc[f], f).toBe('function');
    const s = leggi('progcalc.js').split('\n').filter(r => !/^\s*\/\//.test(r)).join('\n');
    for (const vietato of [/\bD\(\)/, /\bdocument\b/, /\blocalStorage\b/, /\bindexedDB\b/, /\bfetch\(/, /\btoday\(\)/, /new Date\(\)/, /Date\.now\(\)/, /\$\(/, /\bwindow\.\w/, /\bDB\./])
      expect(s, String(vietato)).not.toMatch(vietato);
    // le pagine usano il file e non tengono copie proprie dei conti
    const ap = leggi('app.js'), pl = leggi('plus.js'), ta = leggi('tasse.js');
    for (const n of ['t.rit=ritS;', 'const lordo=isFisso(e)?r2(e.fisso)', 'mesi.add(e.pid+']) expect(ap, n).not.toContain(n);
    for (const n of ['s.altroTipi.add(', 'const totViaggio=', 'if(imp>0)out.push(', 'const add=(dst,t,keys)']) expect(pl, n).not.toContain(n);
    for (const n of ['const _soldiOre=soldiOre', 'function sportMap', 'out.push({pid,p:t.p,ym,tp,mi']) expect(ta, n).not.toContain(n);
    for (const f of ['archivio.js', 'sw.js']) { const t = leggi(f); expect(t.indexOf("'progcalc.js'"), f).toBeGreaterThan(t.indexOf("'numeri.js'")); expect(t.indexOf("'progcalc.js'")).toBeLessThan(t.indexOf("'app.js'")); }
  });

  test('U1 su 200 gruppi di dati inventati dà gli stessi risultati delle righe della 47', () => {
    const R = seme(20261216); let confronti = 0, conSoldi = 0, sport = 0, saltati12 = 0;
    for (let n = 0; n < 200; n++) {
      const x = dati(R); const { V, P, px } = mondi(x); const d = x.d;
      const ev = Object.values(d.eventi).filter(e => !e.deleted);
      for (const e of ev) {
        const a = P.soldiOre(px, e); if (a.lordo > 0) conSoldi++; if ('pct' in a) sport++;
        expect(j(a), `${n} soldiOre ${e.id}`).toEqual(j(V.soldiOre(e)));
        expect(P.motivo(px, e)).toBe(V.motivo(e)); expect(P.etichetta(px, e)).toBe(V.etichetta(e)); expect(P.kmOf(e)).toBe(V.kmOf(e));
        confronti += 4;
      }
      expect(j(P.contiAttivita(px, ev)), `${n} contiAttivita`).toEqual(j(V.contiAttivita(ev)));
      const yms = [...new Set(ev.map(e => e.data.slice(0, 7)))].slice(0, 6);
      for (const p of Object.values(d.progetti)) for (const ym of yms) {
        expect(j(P.docData(px, p.id, ym)), `${n} docData ${p.id} ${ym}`).toEqual(j(V.docData(p.id, ym)));
        expect(j(P.speseMese(px, p.id, ym))).toEqual(j(V.speseMese(p.id, ym)));
        expect(j(P.meseExtra(px, p.id, ym))).toEqual(j(V.meseExtra(p.id, ym)));
        for (const t of ['o', 'r']) expect(P.meseIncasso(px, p.id, ym, t)).toBe(V.meseIncasso(p.id, ym, t));
        confronti += 5;
      }
      for (const pr of [...yms, '2025', '2026']) expect(j(P.riepilogo(px, pr)), `${n} riepilogo ${pr}`).toEqual(j(V.riepilogo(pr)));
      for (const pr of [undefined, '2025', '2026', '2026-03']) expect(j(P.dovuti(px, pr)), `${n} dovuti ${pr}`).toEqual(j(V.dovuti(pr)));
      // 51 (regola del 12 gennaio dei progetti sportivi): dove l'anno fiscale è diverso dal mese d'incasso i conti cambiano apposta
      // (lo prova v51-cassa); qui si confrontano gli altri gruppi
      const regola12 = Object.values(d.eventi).some(e => e.ore && !e.deleted && P.meseFiscale(px, e.pid, e.data.slice(0, 7), 'o') !== P.meseIncasso(px, e.pid, e.data.slice(0, 7), 'o'));
      if (regola12) { saltati12++; continue; }
      for (const y of ['2025', '2026', '2027']) {
        expect(j(P.aggrega(px, y)), `${n} aggrega ${y}`).toEqual(j(V.aggrega(y)));
        // 51 (principio di cassa): usato = solo entrati, arrivo a parte; insieme danno il vecchio «usato»
        expect(j(P.soglieAnno(px, y, SOGLIE).map(({ arrivo, ...s }) => ({ ...s, usato: r2(s.usato + arrivo) })))).toEqual(j(V.soglieAnno(y)));
        expect(j(P.elencoPagamenti(px, y).map(({ prev, mf, ...i }) => i)), `${n} elenco ${y}`).toEqual(j(V.elencoPagamenti(y))); // 51: «prev» è nuovo
        for (const esc of [null, 'L1']) expect(j(P.vociSport(px, y, esc))).toEqual(j(V.vociSport(y, esc)));
        confronti += 5;
      }
      expect(j(P.daConfermare(px))).toEqual(j(V.daConfermare()));
      confronti += 10;
    }
    expect(saltati12).toBeLessThan(100); expect(confronti).toBeGreaterThan(5000); expect(conSoldi).toBeGreaterThan(1000); expect(sport).toBeGreaterThan(200); // dati che fanno davvero lavorare le regole
  });

  test('U2 leggere non crea raccolte nei dati', () => {
    const w = { window: {} }; vm.runInNewContext(leggi('numeri.js'), w); vm.runInNewContext(leggi('progcalc.js'), w); const P = w.window.ProgCalc;
    const d = {}; const px = { d, oggi: '2026-12-16' };
    P.riepilogo(px, '2026'); P.dovuti(px); P.aggrega(px, '2026'); P.elencoPagamenti(px, '2026'); P.daConfermare(px); P.vociSport(px, 2026, null); P.meseIncasso(px, 'p', '2026-01', 'o');
    expect(Object.keys(d)).toEqual([]);
  });

  test('C1 nella pagina riepilogo, dovuti, anno e compensi sportivi sono quelli di progcalc.js sugli stessi dati', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: '2026-12-16T10:00:00' }); await avviata(page); await page.waitForFunction(() => window.ProgCalc && window.vociSport);
    const r = await page.evaluate(() => {
      const d = D();
      d.progetti = { P1: Object.assign(nuovoProgetto({ id: 'P1', nome: 'Squadra prova' }), { ore: { attivo: true, tariffa: '15', ritenuta: 20, fasce: [], categoria: 'sportivo' }, rimborso: Object.assign(nuovoProgetto().rimborso, { origine: 'Casa finta', tariffa: '0.35' }) }),
        P2: Object.assign(nuovoProgetto({ id: 'P2', nome: 'Corso finto' }), { ore: { attivo: true, tariffa: '20', ritenuta: 20, fasce: [] } }) };
      d.eventi = {};
      for (let g = 1; g <= 20; g++) {
        const dt = `2026-${String(1 + (g % 11)).padStart(2, '0')}-${String(g).padStart(2, '0')}`;
        d.eventi['a' + g] = { id: 'a' + g, pid: 'P1', data: dt, tipo: 'allenamento', ore: true, fisso: '900', rimborso: true, km: '30', luogo: 'Palestra finta', created: g };
        d.eventi['b' + g] = { id: 'b' + g, pid: 'P2', data: dt, tipo: 'lavoro', ore: true, fasce: [{ da: '18:00', a: '20:00' }], created: g };
      }
      d.pagamenti = { 'P2|2026-03|o': { pagato: true, data: '2026-04-10', updatedAt: 1 } };
      changed();
      const x = { d, oggi: today(), soglia15: soglia('sport15'), lavoriSport: (y, e) => window.lordiLavoriSport(y, e) };
      return { pag: [riepilogo('2026'), dovuti(), aggrega('2026'), elencoPagamenti('2026'), soglieAnno('2026'), soldiOre(d.eventi.a20)],
        puro: [ProgCalc.riepilogo(x, '2026'), ProgCalc.dovuti(x), ProgCalc.aggrega(x, '2026'), ProgCalc.elencoPagamenti(x, '2026'), ProgCalc.soglieAnno(x, '2026', impost().soglie), ProgCalc.soldiOre(x, d.eventi.a20)] };
    });
    expect(JSON.stringify(r.pag)).toBe(JSON.stringify(r.puro));
    expect(r.pag[0].tot.lordo).toBeGreaterThan(15000); expect(r.pag[5].rit).toBeGreaterThan(0); // la soglia dei compensi sportivi è superata
    expect(errori).toEqual([]);
  });
});
