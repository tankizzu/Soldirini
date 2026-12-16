// 47 · F5 dell'app nativa, parte «nel sito»: le letture di lavori, turni, buste, stime dello stipendio, pensione del mese e voci delle
// entrate (stipendio.js, pensione.js, entrate.js) sono in un file puro, lavoricalc.js, usato dal sito e domani dall'app nativa.
// Qui: 1) il file si carica in Node da solo, senza pagina, dati dell'app né orologio; 2) su molti dati inventati (D-089) dà gli
// stessi risultati delle righe della 46 (dati/regole-46/lavori.js); 3) nella pagina, stime ed entrate sono quelle di lavoricalc.js.
const { test, expect } = require('./helpers/prova');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { SITO } = require('./helpers/google-finto');
const { nuovoDispositivo, avviata } = require('./helpers/app');

const leggi = f => fs.readFileSync(path.join(SITO, f), 'utf8');
const CALC = ['numeri.js', 'stipcalc.js', 'pencalc.js', 'entratecalc.js', 'lavoricalc.js'];
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const pad = n => String(n).padStart(2, '0');

// dati inventati, sempre gli stessi (seme fisso)
function seme(s) { return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function dati(R) {
  const int = (a, b) => a + Math.floor(R() * (b - a + 1)), uno = L => L[int(0, L.length - 1)], soldi = (a, b) => Math.round((a + R() * (b - a)) * 100) / 100;
  const ym = () => `${int(2025, 2026)}-${pad(int(1, 12))}`, data = () => `${int(2025, 2026)}-${pad(int(1, 12))}-${pad(int(1, 28))}`;
  const d = { lavori: {}, turni: {}, buste: {}, entrate: {}, cedolini: {}, cu: {}, pagamenti: {} };
  const nL = int(0, 3);
  for (let i = 0; i < nL; i++) {
    const modo = uno(['fisso', 'turni']), tp = modo === 'fisso' ? uno(['mensile', 'mensile', 'oraria']) : uno(['oraria', 'giornaliera', 'mensile']);
    const tipi = modo === 'fisso'
      ? [{ id: 'S', nome: 'Straordinario', cat: 'lavoro', aggiunta: true }, { id: 'F', nome: 'Ferie', cat: 'ferie' }, { id: 'Pe', nome: 'Permesso', cat: 'permesso' }, { id: 'Ma', nome: 'Malattia', cat: 'malattia' }].map(t => ({ da: '', a: '', pausa: '', ore: '', ...t }))
      : [{ id: 'M', nome: 'Mattina', cat: 'lavoro', da: '06:00', a: '14:00' }, { id: 'N', nome: 'Notte', cat: 'lavoro', da: '22:00', a: '06:00' }, { id: 'R', nome: 'Riposo', cat: 'riposo' }, { id: 'F', nome: 'Ferie', cat: 'ferie' }, { id: 'Ma', nome: 'Malattia', cat: 'malattia' }].map(t => ({ pausa: '', ore: '', ...t }));
    const l = { id: 'L' + i, nome: 'Lavoro prova ' + i, ordine: int(0, 2), modo, dal: ym() + '-01', al: R() < 0.3 ? data() : '',
      paga: { tipo: tp, importo: R() < 0.05 ? '' : String(tp === 'mensile' ? soldi(900, 2500) : tp === 'oraria' ? soldi(7, 18) : soldi(50, 120)), divisore: 168 },
      oreMese: '', oreGiorno: modo === 'turni' ? uno(['', '8', '7,5']) : '', settimana: modo === 'fisso' ? { 1: { da: '09:00', a: '17:00', pausa: '60' }, 3: { da: '09:00', a: '13:00', pausa: '' }, 5: { da: '08:30', a: '16:30', pausa: '30' } } : {},
      tipi, magg: { stra: uno(['', '25']), nott: '', fest: '', dom: '' }, nott: { da: '22:00', a: '06:00' }, locali: '', ferie: { unita: 'giorni', anno: '26', residuo: '' }, perm: { unita: 'ore', anno: '' }, tratt: uno(['', '', '22']), contratto: '' };
    const tr = uno([undefined, 'dip', 'appr', 'stag', 'dom', 'cococo', 'sport']); if (tr) l.tipoRapporto = tr;
    if (R() < 0.3) l.pagaMese = 'stesso'; if (R() < 0.5) l.tfrPaga = uno(['fine', 'mese', 'fondo']); if (R() < 0.08) { l.daCU = true; l.paga.importo = ''; }
    if (R() < 0.1) l.deleted = true;
    d.lavori[l.id] = l;
    for (let k = int(0, 25); k > 0; k--) { const id = `t${i}_${k}`; d.turni[id] = { id, lid: l.id, data: R() < 0.03 ? '2026-13-01' : data(), tipo: uno(tipi).id, ...(R() < 0.05 ? { deleted: true } : {}) }; }
    for (let k = int(0, 4); k > 0; k--) { const m = ym(); const b = { lid: l.id, mese: R() < 0.1 ? 'x' : m, lordo: String(soldi(800, 2600)), netto: R() < 0.2 ? '' : String(soldi(700, 2000)), contribLav: R() < 0.5 ? String(soldi(50, 250)) : '', ...(R() < 0.05 ? { deleted: true } : {}) }; d.buste[`${l.id}|${b.mese}`] = b; }
    for (let k = int(0, 4); k > 0; k--) { const m = ym(); d.entrate[`lav|${l.id}|${m}`] = R() < 0.8 ? { entrato: true, data: data(), importo: R() < 0.3 ? '' : String(soldi(500, 2000)) } : { entrato: false, data: '' }; }
  }
  if (R() < 0.5) {
    d.pensione = { profilo: { lordoMese: String(soldi(600, 2500)), dal: ym(), detrazione: uno(['pensione', 'lavoro']), addReg: uno(['', '1,73']), addCom: '' } };
    for (let k = int(0, 4); k > 0; k--) { const m = ym(); d.cedolini[m] = { mese: m, netto: R() < 0.2 ? '' : String(soldi(500, 2000)), pensioneLorda: String(soldi(600, 2500)) }; }
    for (let k = int(0, 2); k > 0; k--) d.entrate[`pen|${ym()}`] = { entrato: true, data: data(), importo: String(soldi(500, 2000)) };
  }
  if (R() < 0.3) d.cu.c1 = { anno: '2025', tipo: 'dipendente', p1: String(soldi(5000, 30000)) };
  const oggi = data();
  return { d, oggi };
}
const PROG = { p1: { id: 'p1', nome: 'Progetto prova' } };
const DOVUTI = [{ key: 'p1|2026-03|o', t: 'o', ym: '2026-03', pid: 'p1', p: PROG.p1, imp: 120, pag: null }, { key: 'p1|2026-05|r', t: 'r', ym: '2026-05', pid: 'p1', p: PROG.p1, imp: 40, pag: null }];

// i due mondi: le righe della 46 e lavoricalc.js, sugli stessi dati
function mondi(x) {
  const ctx = { window: null, MESI, pad, r2: v => { const z = +v || 0; return Math.sign(z) * Math.round(+(Math.abs(z) * 100).toPrecision(12)) / 100; },
    D: () => x.d, today: () => x.oggi, DB: { meta: { seq: 1 } }, setTimeout: () => 0,
    dovuti: () => DOVUTI, prog: id => PROG[id], pagamenti: () => x.d.pagamenti, meseIncasso: (pid, ym) => ym, Fatture: { coperto: k => k === 'p1|2026-05|r' } };
  ctx.window = ctx;
  for (const f of CALC) vm.runInNewContext(leggi(f), ctx);
  ctx.Entrate = { meseLavoroIn: ctx.EntrateCalc.meseLavoroIn }; // nel sito Entrate.meseLavoroIn è quella di entratecalc.js
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'dati', 'regole-46', 'lavori.js'), 'utf8'), ctx);
  const pr = { d: x.d, oggi: x.oggi, cache: new Map(), dovuti: DOVUTI, prog: ctx.prog, meseIncasso: ctx.meseIncasso, coperto: k => !!ctx.Fatture.coperto(k) };
  return { V: ctx.vecchio, L: ctx.LavoriCalc, pr };
}
const j = v => JSON.parse(JSON.stringify(v === undefined ? null : v));

test.describe('47 · lavori, stime, pensione ed entrate in un file puro', () => {
  test('P0 si carica in Node senza pagina e non usa pagina, dati dell’app, memoria o orologio', () => {
    const w = { window: {} }; for (const f of CALC) vm.runInNewContext(leggi(f), w);
    expect(typeof w.window.LavoriCalc.stimaVisibile).toBe('function'); expect(typeof w.window.LavoriCalc.voci).toBe('function');
    const s = leggi('lavoricalc.js').split('\n').filter(r => !/^\s*\/\//.test(r)).join('\n');
    for (const vietato of [/\bD\(\)/, /\bdocument\b/, /\blocalStorage\b/, /\bindexedDB\b/, /\bfetch\(/, /\btoday\(\)/, /new Date\(\)/, /Date\.now\(\)/, /\$\(/, /\bwindow\.\w/, /\bDB\./])
      expect(s, String(vietato)).not.toMatch(vietato);
    // le pagine usano il file e non tengono copie proprie delle letture
    const st = leggi('stipendio.js'), pe = leggi('pensione.js'), en = leggi('entrate.js');
    for (const n of ['C.stimaStipendio(', 'aliqContributi(', 'function primoMeseLavoro', 'r2025:reddito2025()']) expect(st + en, n).not.toContain(n);
    for (const n of ['return {v:s||0,stima:true}', 'C.every(c=>c&&n(c.pensioneLorda)']) expect(pe, n).not.toContain(n);
    expect(st).toContain('const LC=window.LavoriCalc;'); expect(pe).toContain('const LC=window.LavoriCalc;'); expect(en).toContain('const LC=window.LavoriCalc;');
    for (const f of ['archivio.js', 'sw.js']) { const t = leggi(f); expect(t.indexOf("'lavoricalc.js'"), f).toBeGreaterThan(t.indexOf("'pencalc.js'")); expect(t.indexOf("'lavoricalc.js'")).toBeLessThan(t.indexOf("'stipendio.js'")); }
  });

  test('U1 su 150 gruppi di dati inventati dà gli stessi risultati delle righe della 46', () => {
    const R = seme(20261215); let confronti = 0, stime = 0, voci = 0;
    for (let n = 0; n < 150; n++) {
      const x = dati(R); const { V, L, pr } = mondi(x); const d = x.d;
      expect(j(L.lavori(d)), 'lavori').toEqual(j(V.lavori()));
      const tutti = Object.values(d.lavori);
      for (const l of tutti) {
        expect(j(L.turniDi(d, l.id))).toEqual(j(V.turniDi(l.id))); expect(j(L.busteDi(d, l.id))).toEqual(j(V.busteDi(l.id))); expect(j(L.busteSenzaMese(d, l.id))).toEqual(j(V.busteSenzaMese(l.id)));
        expect(L.primoMeseLavoro(d, l)).toBe(V.primoMeseLavoro(l));
        for (const m of ['2025-01', '2025-06', '2025-12', '2026-01', '2026-02', '2026-07', '2026-12', '2027-01', '2027-03']) {
          const ctx = { d, oggi: x.oggi, cache: new Map() };
          const st = L.stimaVisibile(ctx, l, m); if (st && st.totale > 0) stime++;
          expect(j(st), `${n} ${l.id} ${m} stima`).toEqual(j(V.stimaVisibile(l, m)));
          expect(j(L.datiMese(ctx, l, m)), `${n} ${l.id} ${m} datiMese`).toEqual(j(V.datiMese(l, m)));
          expect(j(L.nettoMese(ctx, l, m))).toEqual(j(V.nettoMese(l, m)));
          expect(L.stipendioV23(ctx, l, m)).toBe(V.stipendioV23(l, m));
          expect(j(L.propostaLav(ctx, l, m))).toEqual(j(V.propostaLav(l, m)));
          confronti += 5;
        }
      }
      const c = () => ({ d, oggi: x.oggi, cache: new Map() });
      for (const p of ['2025', '2026', '2026-03', '2026-11']) expect(j(L.totaleLavoro(c(), p)), `${n} totale ${p}`).toEqual(j(V.totaleLavoro(p)));
      for (const y of [2025, 2026]) { expect(j(L.redditiLavori730(c(), y)), `${n} 730 ${y}`).toEqual(j(V.redditiLavori730(y))); expect(j(L.lordiLavoriSport(c(), y))).toEqual(j(V.lordiLavoriSport(y))); expect(j(L.pensione730(d, y))).toEqual(j(V.pensione730(y))); }
      expect(L.reddito2025(c())).toBe(V.reddito2025());
      expect(j(L.profilo(d))).toEqual(j(V.profilo())); expect(j(L.cedolini(d))).toEqual(j(V.cedolini()));
      for (const m of ['2025-03', '2026-01', '2026-06', '2027-02']) { expect(j(L.pensioneMese(d, m))).toEqual(j(V.pensioneMese(m))); expect(j(L.propostaPen(d, m))).toEqual(j(V.propostaPen(m))); }
      const p = L.profilo(d); if (p) for (const y of [2025, 2026]) expect(L.mesiPensione(p, y, x.oggi)).toEqual(V.mesiPensione(p, y));
      expect(L.mesiPen(d, x.oggi)).toEqual(V.mesiPen());
      for (const f of [undefined, '2026-06', '2027-02']) { const vv = L.voci(pr, f); voci += vv.length; expect(j(vv), `${n} voci ${f}`).toEqual(j(V.voci(f))); }
      for (const k of [...Object.keys(d.entrate), 'lav|L0|2026-04', 'pen|2026-02', 'prog|p1|2026-03|o', 'prog|p9|2026-03|o', 'x|y']) expect(j(L.voce(pr, k)), `${n} voce ${k}`).toEqual(j(V.voce(k)));
      expect(j(L.indice(pr)), `${n} indice`).toEqual(j(V.indice()));
      confronti += 20;
    }
    expect(confronti).toBeGreaterThan(3000); expect(stime).toBeGreaterThan(300); expect(voci).toBeGreaterThan(300); // dati che fanno davvero lavorare le regole
  });

  test('U2 leggere non crea raccolte nei dati', () => {
    const w = { window: {} }; for (const f of CALC) vm.runInNewContext(leggi(f), w); const L = w.window.LavoriCalc;
    const d = {}; const pr = { d, oggi: '2026-12-15' };
    L.lavori(d); L.turniDi(d, 'a'); L.busteDi(d, 'a'); L.voci(pr); L.indice(pr); L.pensioneMese(d, '2026-12'); L.totaleLavoro(pr, '2026'); L.redditiLavori730(pr, 2026);
    expect(Object.keys(d)).toEqual([]);
  });

  test('C1 nella pagina stime, voci e pensione sono quelle di lavoricalc.js sugli stessi dati', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: '2026-12-14T10:00:00' }); await avviata(page); await page.waitForFunction(() => window.Entrate && window.LavoriCalc && window.stimaLavoro);
    const r = await page.evaluate(() => {
      const d = D();
      d.lavori = { L1: { id: 'L1', nome: 'Lavoro prova', ordine: 0, modo: 'fisso', dal: '2026-09-01', al: '', paga: { tipo: 'mensile', importo: '1500', divisore: 168 }, oreMese: '', oreGiorno: '', settimana: { 1: { da: '09:00', a: '17:00', pausa: '60' }, 2: { da: '09:00', a: '17:00', pausa: '60' }, 3: { da: '09:00', a: '17:00', pausa: '60' }, 4: { da: '09:00', a: '17:00', pausa: '60' }, 5: { da: '09:00', a: '17:00', pausa: '60' } }, tipi: [{ id: 'F', nome: 'Ferie', cat: 'ferie', da: '', a: '', pausa: '', ore: '' }], magg: {}, nott: { da: '22:00', a: '06:00' }, locali: '', ferie: { unita: 'giorni', anno: '', residuo: '' }, perm: { unita: 'ore', anno: '' }, tratt: '', contratto: '' } };
      d.buste = { 'L1|2026-10': { lid: 'L1', mese: '2026-10', lordo: '1500', netto: '1180' } };
      d.entrate = Object.assign(d.entrate || {}, { 'lav|L1|2026-10': { entrato: true, data: '2026-11-10', importo: '' } });
      d.pensione = { profilo: { lordoMese: '900', dal: '2026-06' } };
      changed();
      const ctx = { d, oggi: today() }, pr = Object.assign(window.ctxLavori(), { dovuti: dovuti(), meseIncasso, prog });
      const mesi = ['2026-10', '2026-11', '2026-12', '2027-01'];
      return { pag: [mesi.map(m => stimaLavoro(d.lavori.L1, m)), mesi.map(m => pensioneMese(m)), Entrate.indice(), totaleLavoro('2026')],
        puro: [mesi.map(m => LavoriCalc.stimaVisibile(ctx, d.lavori.L1, m)), mesi.map(m => LavoriCalc.pensioneMese(d, m)), LavoriCalc.indice(pr), LavoriCalc.totaleLavoro(ctx, '2026')] };
    });
    expect(JSON.stringify(r.pag)).toBe(JSON.stringify(r.puro));
    expect(r.pag[0][3]).not.toBe(null); expect(r.pag[1][2].v).toBeGreaterThan(0);
    expect(errori).toEqual([]);
  });
});
