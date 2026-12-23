// 74 · voce 9: assegno di mantenimento pagato e ricevuto (prototipo approvato da Ste il 23/12/2026). Piano
// consegne/assegno-mantenimento-piano-2026-12-22.md, casi A-D confermati da 04, privacy di 03 (MA-1…MA-8). Solo dati inventati (D-089).
const path = require('path');
const fs = require('fs');
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');

globalThis.window = globalThis;
const SITO = process.env.SOLDIRINI_SITO || path.join(__dirname, '..', 'soldirini');
for (const f of ['numeri', 'stipcalc', 'pencalc', 'spesecalc', 'stimecalc', 'entratecalc', 'soldicalc', 'assegnocalc', 'mantcalc', 'tassecalc', 'copiacalc', 'scadcalc']) require(path.join(SITO, f + '.js'));
const SC = globalThis.StipCalc, TC = globalThis.TasseCalc, CC = globalThis.CopiaCalc, MC = globalThis.MantCalc, ZC = globalThis.ScadCalc;
const r2 = n => Math.round(n * 100) / 100, add = { reg: 2.5, com: null, unica: true };
const S = d => SC.stima730(Object.assign({ y: 2026, add, luglio: 'lavoro', lavori: [] }, d)), dip = (R, o) => [Object.assign({ tipo: 'dip', R }, o)];
const CON = { chi: 'coniuge', uff: true };
const fisso = (id, imp, mant, o) => ({ [id]: Object.assign({ id, cat: 'mantenimento', nome: 'Mantenimento', importo: String(imp), giorno: '5', dal: '2026-01', rate: '', al: '', mant }, o) });
const voce = (id, imp, mant, o) => ({ [id]: Object.assign({ id, tipo: 'mantenimento', importi: [{ dal: '2026-01', imp }], mant }, o) });
const anno = x => MC.anno(Object.assign({ y: 2026 }, x));

test.describe('74 · conti (04)', () => {
  test('mantcalc.js si carica senza pagina, dati o orologio', () => {
    const s = fs.readFileSync(path.join(SITO, 'mantcalc.js'), 'utf8').split('\n').filter(r => !/^\s*\/\//.test(r)).join('\n');
    for (const x of [/\bD\(\)/, /\bdocument\b/, /\blocalStorage\b/, /\bfetch\(/, /\btoday\(\)/, /new Date\(/, /Date\.now\(\)/, /\$\(/]) expect(s).not.toMatch(x);
  });
  test('la parte che conta: coniuge tutta, entrambi metà o quella scritta, figli e senza documento niente', () => {
    const q = (m, i = 500) => MC.quota(m, i);
    expect([q(CON), q({ chi: 'tutti', uff: true }), q({ chi: 'tutti', uff: true, parte: 200 }), q({ chi: 'tutti', uff: true, parte: 900 }), q({ chi: 'tutti', uff: true, parte: 0 }), q({ chi: 'tutti', uff: true }, 333.33)]).toEqual([500, 250, 200, 500, 0, 166.67]);
    expect([q({ chi: 'figli', uff: true }), q({ chi: 'coniuge', uff: false }), q({ chi: 'coniuge' }), q(null), q({ chi: 'altro', uff: true }), q(CON, 0)]).toEqual([0, 0, 0, 0, 0, 0]);
  });
  test('casi A e A2: chi paga', () => {
    const a = S({ lavori: dip(24000), oneri: { mant: 3600 } }); expect([a.risultato, a.netta, a.oneri.mant, a.R]).toEqual([-828, 1415.96, 3600, 24000]);
    const b = S({ lavori: dip(35000), oneri: { mant: anno({ FX: fisso('f', 500, { chi: 'tutti', uff: true }) }).pag } }); expect([b.oneri.mant, b.risultato]).toEqual([3000, -990]);
  });
  test('casi B e B2: chi riceve solo l’assegno', () => {
    const b = S({ assegno: { ric: 4800 } }); expect([b.risultato, b.netta, b.acconto]).toEqual([0, 0, null]);
    const c = S({ assegno: { ric: 9600 } }); expect([c.netta, c.voci.reg, c.risultato, c.acconto.primo, c.acconto.secondo, c.detrazioni.c5b, c.separati]).toEqual([323.91, 240, 563.91, 129.56, 194.35, 1884.09, 1]);
  });
  test('casi C e C2: con il lavoro vale una sola detrazione, la più alta', () => {
    const c = S({ lavori: dip(16000), assegno: { ric: 3600 } });
    expect([c.lorda, c.detrazioni.c1, c.detrazioni.c5b, c.netta, c.irpefTratt, c.voci, c.risultato, c.acconto.primo, c.acconto.secondo, c.cuneo.spetta, c.ti.spetta]).toEqual([4508, 2678.86, 0, 1829.14, 671.63, { irpef: 1157.51, reg: 90, com: 0, ced: 0 }, 1247.51, 463, 694.51, 768, 0]);
    const d = S({ lavori: dip(6000, { dal: '2026-09-01' }), assegno: { ric: 6000 } });
    expect([d.lorda, d.detrazioni.c1, d.detrazioni.c5b, d.netta, d.irpefTratt, d.voci, d.risultato, d.cuneo, d.ti]).toEqual([2760, 0, 1729.73, 1030.27, 726.55, { irpef: 303.72, reg: 150, com: 0, ced: 0 }, 453.72, { spetta: 288, ricevuto: 288 }, { spetta: 401.1, ricevuto: 401.1 }]);
  });
  test('occasionali e assegno: la detrazione del c. 5 si calcola sul reddito complessivo, assegno compreso (04)', () => {
    const o = (R, ric) => S({ progetti: { R, rit: 0 }, assegno: ric ? { ric } : null }).detrazioni;
    // 5.000 + 40.000 = 45.000: c. 5 = 500 × 5.000/22.000 = 113,60; 5-bis = 700 × 5.000/22.000 = 159,04, la più alta. Prima restavano i 1.265 € di chi guadagna 5.000
    const x = o(5000, 40000); expect([x.c5, x.c5b]).toEqual([0, 159.04]);
    for (const [R, ric] of [[3000, 2000], [5000, 10000], [12000, 9000], [20000, 25000]]) { const d = o(R, ric); expect(d.c5).toBe(0); expect(d.c5b).toBeGreaterThan(SC.detrOcc730(R + ric)); }
    expect(o(5000, 0)).toMatchObject({ c5: 1265, c5b: 0 }); // senza assegno come prima
  });
  test('5-bis senza i 50 € in più della pensione, tra 25.000 e 29.000 €', () => {
    const p = S({ pensione: { R: 27000 } }).detrazioni.c3, a = S({ assegno: { ric: 27000 } }).detrazioni.c5b; expect(r2(p - a)).toBe(50);
  });
  test('caso D e tutto il resto: senza assegno il conto è identico a prima; mai sotto zero', () => {
    expect(anno({ FX: fisso('f', 300, { chi: 'figli' }), EF: voce('v', 300, { chi: 'figli' }) })).toMatchObject({ pag: 0, ric: 0, nP: 0, nR: 0 });
    for (const R of [0, 6000, 15000, 28000, 60000]) expect(S({ lavori: dip(R), assegno: null, oneri: { mant: 0 } })).toEqual(S({ lavori: dip(R) }));
    const x = S({ lavori: dip(10000), oneri: { mant: 50000 } }); expect([x.oneri.mant, x.imponibile, x.netta]).toEqual([10000, 0, 0]);
  });
  test('l’anno: mesi attivi delle uscite, mesi entrati e attesi, totale a mano che vince', () => {
    expect(anno({ FX: { ...fisso('a', 300, CON, { al: '2026-04' }), ...fisso('b', 350, CON, { dal: '2026-05' }), ...fisso('c', 100, CON, { deleted: true }), x: { id: 'x', cat: 'utenze', nome: 'Luce', importo: '50', dal: '2026-01', mant: CON } } })).toMatchObject({ pag: 4000, nP: 12 });
    const EF = voce('v', 400, CON, { importi: [{ dal: '2026-07', imp: 400 }] }), E = (id, data, importo, mant) => ({ id, tipo: 'mantenimento', data, mese: data.slice(0, 7), importo, mant });
    expect(anno({ EF })).toMatchObject({ ric: 2400, nR: 6, attesi: 6 });
    // luglio entrato con un altro importo; dicembre 2025 arrivato a gennaio 2026 conta nel 2026; dicembre 2026 arrivato a gennaio 2027 no (cassa)
    expect(anno({ EF, extra: [E('mantenimento-v-2026-07', '2026-07-05', 380), E('zz', '2026-01-10', 100, CON), E('mantenimento-v-2026-12', '2027-01-04', 400)] })).toMatchObject({ ric: 380 + 1600 + 100, nR: 6, attesi: 4 });
    // la risposta della voce mensile vale anche per i mesi già entrati; se la voce non c'è più vale la copia
    const L = [E('mantenimento-v-2026-07', '2026-07-05', 400, { chi: 'figli' })];
    expect(anno({ EF: voce('v', 400, CON, { importi: [{ dal: '2026-07', imp: 400 }], al: '2026-07' }), extra: L }).ric).toBe(400);
    expect(anno({ EF: { v: { id: 'v', tipo: 'mantenimento', deleted: true } }, extra: L }).ric).toBe(0);
    // due assegni: ognuno i suoi mesi; un'entrata a mano non copre nessuno dei due
    expect(anno({ EF: { ...EF, ...voce('w', 100, CON, { importi: [{ dal: '2026-12', imp: 100 }] }) }, extra: [E('q', '2026-12-02', 50, CON)] })).toMatchObject({ ric: 2550, nR: 6 });
    expect(anno({ FX: fisso('a', 300, CON), EF, mano: { pag: 3000, ric: 0 } })).toMatchObject({ pag: 3000, ric: 0, pagAuto: 3600, ricAuto: 2400, manoP: true, manoR: true });
    expect(anno({ mano: { pag: 1200 } })).toMatchObject({ pag: 1200, nP: 0 });
  });
  const X = (V, d) => { const o = TC.raccolta730(Object.assign({ y: 2026, L: { lavori: [], luglio: false, ritSport: 0 }, Pn: null, CD: {}, extra: [], per: [], CA: [], sportL: 0, soglia: 15000, addMano: 2.5, dedInps: 0 }, d, { v730: V })); return o; };
  test('«Per il 730»: le righe tornano con la cifra in alto, anche con fondo e colf insieme', () => {
    for (const R of [9500, 16000, 26000, 45000, 90000]) for (const pag of [600, 3600, 20000]) for (const ric of [0, 4000]) for (const T of [{}, { colf: { on: true, contr: 1180 } }]) {
      const V = TC.per730(T, null, { ded: T.colf ? 1000 : 0 }, null, 2026, { pag, ric }), x = X(V, { L: { lavori: dip(R), luglio: true, ritSport: 0 } }), M = TC.menoTasse730(x);
      const senza = TC.per730({}, null, null, null, 2026, { pag: 0, ric }), a = SC.stima730(X(senza, { L: { lavori: dip(R), luglio: true, ritSport: 0 } }).dati), c = z => r2(z.calcolato.irpef + z.calcolato.reg);
      expect(M.meno).toBe(r2(c(a) - c(M.S))); expect(r2(M.fondo + M.colf + M.mant - M.perso + M.extra)).toBe(M.meno); expect(M.mant).toBeGreaterThan(0);
    }
  });
  test('«Da mettere da parte»: ricevuto da solo entra nel saldo; pagato lo abbassa', () => {
    const st = (V, L) => TC.stimaTasse({ y: 2026, oggi: '2026-12-04', per: [], X: X(V, { L }), dip: [], altriMano: '', add: 2.5, soglia: 15000, dedInps: 0 });
    const no = { lavori: [], luglio: false, ritSport: 0 }, si = { lavori: dip(24000), luglio: true, ritSport: 0 };
    expect(st(TC.per730({}, null, null, null, 2026, { pag: 0, ric: 9600 }), no)).toMatchObject({ saldo: 563.91, voci730: 563.91, accontoLuglio: 129.56 });
    expect(st(TC.per730({}, null, null, null, 2026, { pag: 3600, ric: 0 }), si)).toMatchObject({ saldo: -828, voci730: -828 });
  });
  test('scheda del 730 e scadenze: ci sono anche con il solo assegno ricevuto', () => {
    const V = TC.per730({}, null, null, null, 2026, { pag: 0, ric: 9600 }), x = X(V), s = SC.stima730(x.dati); expect(x.n).toBe(1);
    expect(ZC.dal730(x, s, TC.daFarValere730(s, V))).toMatchObject({ facoltativo: false, risultato: 563.91 });
    const P = TC.per730({}, null, null, null, 2026, { pag: 3600, ric: 0 }); expect(TC.daFarValere730(S({ lavori: dip(24000), oneri: { mant: 3600 } }), P)).toBe(true);
    expect(TC.per730({}, null, null, null, 2026, { pag: 0, ric: 0 }).mant).toBeNull(); expect(TC.per730({}, null, null, null, 2026).mant).toBeNull();
  });
  test('copia (MA-3): solo i campi conosciuti, il resto si scarta', () => {
    const pul = o => CC.pulisci(o, 1000, () => ({ impost: {} })), sporco = { chi: 'tutti', parte: 150, uff: true, nome: 'Persona Inventata', cf: 'X', tribunale: 'y' };
    const d = pul({ fissi: { a: { id: 'a', cat: 'mantenimento', nome: 'Mantenimento', mant: sporco }, b: { id: 'b', cat: 'utenze', nome: 'Luce', mant: sporco }, c: { id: 'c', cat: 'mantenimento', nome: 'M', mant: { chi: 'vicino', uff: true } } },
      entrateFisse: { v: { tipo: 'mantenimento', importi: [{ dal: '2026-01', imp: 300 }, { dal: 'x', imp: 1 }], mant: sporco, nome: 'Persona Inventata', al: '2026-13' }, '<b>': voce('q', 1, CON).q, z: { tipo: 'boh', importi: [{ dal: '2026-01', imp: 1 }] }, k: { tipo: 'mantenimento', deleted: true, importi: [{ dal: '2026-01', imp: 3 }], updatedAt: 5 } },
      entrateExtra: { e: { id: 'e', tipo: 'mantenimento', data: '2026-01-05', importo: 300, mant: sporco }, g: { id: 'g', tipo: 'regalo', data: '2026-01-05', importo: 3, mant: sporco } },
      impost: { tasse: { 2026: { mant: { pag: 1200, ric: 'x', cf: 'X' } }, 2025: { mant: { pag: Infinity } }, 2024: { mant: 'testo' } } } });
    const ok = { chi: 'tutti', parte: 150, uff: true };
    expect(d.fissi.a.mant).toEqual(ok); expect('mant' in d.fissi.b).toBe(false); expect('mant' in d.fissi.c).toBe(false); expect(d.entrateExtra.e.mant).toEqual(ok); expect('mant' in d.entrateExtra.g).toBe(false);
    expect(d.entrateFisse).toEqual({ v: { id: 'v', tipo: 'mantenimento', importi: [{ dal: '2026-01', imp: 300 }], mant: ok, created: 0, updatedAt: 0 }, k: { id: 'k', tipo: 'mantenimento', deleted: true, updatedAt: 5 } });
    expect(d.impost.tasse).toEqual({ 2026: { mant: { pag: 1200 } }, 2025: {}, 2024: {} });
    expect(MC.pulito({ chi: 'tutti', parte: NaN, uff: 'si' })).toEqual({ chi: 'tutti' }); expect(MC.pulito({ chi: 'coniuge', parte: 5, uff: false })).toEqual({ chi: 'coniuge', uff: false }); expect(MC.pulito([])).toBeNull();
  });
  test('informativa (MA-8) e avvisi (MA-4): la frase di 03 c’è; chi scrive gli avvisi non conosce il mantenimento', () => {
    const leggi = f => fs.readFileSync(path.join(SITO, f), 'utf8');
    expect(leggi('privacy.html')).toContain('se segni un assegno di mantenimento, Soldirini tiene solo per chi è (coniuge o figli), la parte del coniuge e se c’è un documento ufficiale: niente nomi né codici fiscali.');
    for (const f of ['scadenze.js', 'scadcalc.js', 'gcal.js', 'comm.js', 'commcalc.js', 'spesebanca.js', 'androide.js', 'sw.js']) expect(leggi(f).replace(/^\s*\/\/.*$/gm, '')).not.toMatch(/mantenimento|FCAT|\.fissi\b|entrateFisse/i);
  });
});

const OGGI = '2026-12-04T10:00:00+01:00';
async function telefono(browser, { dati = {}, mese = '2026-12', dove = 'ext' } = {}) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, telefono: true, contesto: { reducedMotion: 'reduce' } });
  await d.page.waitForFunction(() => window.Mant && window.Archivio && Archivio.avviata && window.ScenaArg);
  await d.page.evaluate(([dati, mese, dove]) => { Object.assign(D(), dati); changed(); cur = mese; rieMode = 'mese'; vaiA(dove); render(); }, [dati, mese, dove]);
  return d;
}
const vivi = (page, col) => page.evaluate(c => Object.values(D()[c] || {}).filter(x => !x.deleted), col);
const apri730 = page => page.evaluate(() => { cur = '2026-12'; tab = 'tas'; render(); vai730(); document.querySelector('[data-p7=mant]').open = true; });

test.describe('74 · pagato: uscita fissa', () => {
  test('dal foglio: le tre scelte, la parte del coniuge, il documento; cambiando categoria le risposte spariscono', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => { vaiA('rie'); Soldi18.apriFisso(null); });
    const q = page.locator('#fxMant');
    await expect(q).toBeHidden(); await page.click('#fxCats [data-fxc=mantenimento]');
    await expect(page.locator('#fxNomeM')).toHaveText('Non serve il nome dell’altra persona.'); await expect(page.locator('#fxNome')).toHaveAttribute('placeholder', 'Mantenimento');
    await q.getByRole('button', { name: 'Figli' }).click(); await expect(q).toContainText('Non cambia le tasse'); await expect(q).not.toContainText('giudice');
    await q.getByRole('button', { name: 'Entrambi' }).click(); await expect(q.getByRole('button', { name: 'Entrambi' })).toBeFocused(); await expect(q).toContainText('Finché non rispondi, non entra nel 730.');
    await q.getByRole('button', { name: 'Sì' }).click(); await expect(q).toContainText('La parte per il coniuge si toglie dal reddito nel 730.');
    await page.fill('#fxImp', '500'); await page.fill('#fxGiorno', '5'); await page.fill('#fxDal', '2026-01');
    await page.fill('#fxMantParte', '600'); await page.click('#fxSave'); await expect(page.locator('#toast')).toHaveText('La parte per il coniuge non può superare l’importo.'); await expect(page.locator('#fxModal')).toBeVisible();
    await page.fill('#fxMantParte', '300'); await page.click('#fxSave'); await expect(page.locator('#fxModal')).toBeHidden();
    const f = (await vivi(page, 'fissi'))[0]; expect([f.cat, f.nome, f.importo, f.mant]).toEqual(['mantenimento', 'Mantenimento', '500', { chi: 'tutti', parte: 300, uff: true }]);
    expect(await page.evaluate(() => mant730('2026').pag)).toBe(3600);
    await page.evaluate(() => Soldi18.apriFisso(Object.values(D().fissi)[0])); await expect(page.locator('#fxMantParte')).toHaveValue('300');
    await page.click('#fxCats [data-fxc=utenze]'); await expect(q).toBeHidden(); await expect(page.locator('#fxNomeM')).toBeHidden(); await page.click('#fxSave');
    expect('mant' in (await vivi(page, 'fissi'))[0]).toBe(false); expect(errori).toEqual([]);
  });
  test('da «Nuova attività»; un’uscita fissa di un’altra categoria resta com’era', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.click('#extNuovo'); await page.evaluate(() => { $('secFix').hidden = false; $('secFix').open = true; });
    await page.evaluate(() => { document.querySelector('#evFixCats [data-efc=mantenimento]').click(); });
    await page.evaluate(() => { document.querySelector('#evFixMant [data-mchi=coniuge]').click(); document.querySelector('#evFixMant [data-muff=si]').click(); const s = (i, v) => { $(i).value = v; $(i).dispatchEvent(new Event('input', { bubbles: true })); }; s('evFixImp', '300'); s('evFixGiorno', '5'); FissaEv.valida() && FissaEv.salva(); });
    const f = (await vivi(page, 'fissi'))[0]; expect([f.cat, f.nome, f.mant]).toEqual(['mantenimento', 'Mantenimento', { chi: 'coniuge', uff: true }]);
    await page.evaluate(() => { FissaEv.prepara(['2026-12-04'], false); const s = (i, v) => { $(i).value = v; }; s('evFixImp', '40'); s('evFixGiorno', '5'); s('evFixNome', 'Luce'); FissaEv.salva(); });
    expect((await vivi(page, 'fissi')).filter(x => x.nome === 'Luce').map(x => ['mant' in x, x.cat])).toEqual([[false, 'altro']]); expect(errori).toEqual([]);
  });
});

test.describe('74 · ricevuto: pagina Extra', () => {
  test('da «Nuova attività» arriva ogni mese; «È entrato» lo conta e porta le risposte con sé', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { dati: { entrateExtra: { e1: { id: 'e1', data: '2026-12-01', importo: 40, tipo: 'regalo', nota: '', updatedAt: 1 } } } });
    await page.click('#extNuovo'); await page.click('#evExTipi [data-ext=mantenimento]');
    await expect(page.locator('#evExNotaL')).toBeHidden(); await expect(page.locator('#evExTasse')).toBeHidden(); await expect(page.locator('#evExMese')).toBeChecked();
    const q = page.locator('#evExMant'); await q.getByRole('button', { name: 'Coniuge o ex' }).click(); await q.getByRole('button', { name: 'Sì' }).click();
    await expect(q).toContainText('È un reddito: va nel 730 e Soldirini lo conta nelle tasse.'); await expect(q).not.toContainText('somma unica');
    await page.fill('#evExImp', '400'); await page.click('#evSave'); await expect(page.locator('#toast')).toHaveText('Salvato: mantenimento, in arrivo.');
    const v = (await vivi(page, 'entrateFisse'))[0]; expect([v.tipo, v.importi, v.mant]).toEqual(['mantenimento', [{ dal: '2026-12', imp: 400 }], { chi: 'coniuge', uff: true }]);
    await page.evaluate(() => { vaiA('rie'); render(); }); await expect(page.locator('#heroDet [data-vai="ext"]').first()).toContainText('400,00\u00a0€ in arrivo');
    await page.evaluate(() => vaiA('ext')); const s = page.locator('#rieMant');
    await expect(s.locator('.ir')).toContainText('In arrivo a dicembre'); await expect(s.locator('.auOgni small')).toHaveText('Coniuge o ex, da dicembre 2026'); await expect(page.locator('#rieExtra')).toContainText('Non contano per le tasse.');
    expect(await page.evaluate(() => contiMese('2026-12').ext)).toBe(40);
    await s.getByRole('button', { name: /è entrato/ }).click(); await expect(s.locator('.ir')).toContainText('Entrato il 4 dicembre');
    const e = await page.evaluate(id => D().entrateExtra['mantenimento-' + id + '-2026-12'], v.id); expect([e.data, e.importo, e.tipo, e.mant]).toEqual(['2026-12-04', 400, 'mantenimento', { chi: 'coniuge', uff: true }]);
    expect(await page.evaluate(() => contiMese('2026-12').ext)).toBe(440); await expect(page.locator('#rieExtra')).toContainText('tranne il mantenimento per il coniuge: va nel 730'); await expect(page.locator('#rieExtra')).toContainText('🤝 Mantenimento');
    expect(errori).toEqual([]);
  });
  test('foglio: importo nuovo da un mese, risposta corretta anche sui mesi entrati, fine, eliminazione', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { mese: '2026-11', dati: { entrateFisse: { m1: { id: 'm1', tipo: 'mantenimento', importi: [{ dal: '2026-10', imp: 400 }], mant: { chi: 'figli' }, created: 1, updatedAt: 1 } } } });
    await page.click('[data-maen=m1]'); await page.click('[data-maapri=m1]');
    await page.locator('#maDom').getByRole('button', { name: 'Entrambi' }).click(); await page.locator('#maDom').getByRole('button', { name: 'Sì' }).click();
    await page.fill('#maDomParte', '500'); await page.click('#maOk'); await expect(page.locator('#maErr')).toHaveText('La parte per il coniuge non può superare l’importo.');
    await page.fill('#maDomParte', '150'); await page.fill('#maImp', '420'); await page.fill('#maDal', '2026-12'); await page.click('#maOk'); await expect(page.locator('#maModal')).toBeHidden();
    const l = () => page.evaluate(() => [D().entrateFisse.m1, D().entrateExtra['mantenimento-m1-2026-11']]);
    let [v, e] = await l(); expect([v.importi, v.mant, e.mant, e.importo, e.data]).toEqual([[{ dal: '2026-10', imp: 400 }, { dal: '2026-12', imp: 420 }], { chi: 'tutti', parte: 150, uff: true }, { chi: 'tutti', parte: 150, uff: true }, 400, '2026-11-30']);
    expect(await page.evaluate(() => mant730('2026'))).toMatchObject({ ric: 450, nR: 3, attesi: 2 });
    await page.click('[data-maapri=m1]'); await page.click('#maFine'); await page.fill('#maAl', '2026-09'); await page.click('#maOk'); await expect(page.locator('#maErr')).toHaveText('Scegli un ultimo mese da ottobre 2026 in poi.');
    await page.fill('#maAl', '2026-12'); await page.click('#maOk'); await expect(page.locator('#rieMant .auOgni small')).toHaveText('Entrambi, fino a dicembre 2026');
    await page.click('[data-maapri=m1]'); await page.click('#maDel'); await page.locator('#dlgBtns button', { hasText: 'Elimina' }).click(); await expect(page.locator('#rieMant')).toBeEmpty();
    [v, e] = await l(); expect(Object.keys(v).sort()).toEqual(['deleted', 'id', 'tipo', 'updatedAt']); expect(!!e.deleted).toBe(false); expect(await page.evaluate(() => mant730('2026').ric)).toBe(150); expect(errori).toEqual([]);
  });
  test('un’entrata scritta a mano con lo stesso importo segna il mese in arrivo; con un altro importo resta sola', async ({ browser }) => {
    const { page } = await telefono(browser, { dati: { entrateFisse: { m1: { id: 'm1', tipo: 'mantenimento', importi: [{ dal: '2026-12', imp: 400 }], mant: { chi: 'coniuge', uff: true }, created: 1, updatedAt: 1 } } } });
    const nuova = async imp => { await page.click('#extNuovo'); await page.click('#evExTipi [data-ext=mantenimento]'); await expect(page.locator('#evExMese')).not.toBeChecked(); await page.fill('#evExImp', imp); };
    await nuova('400'); await expect(page.locator('#evExMant')).toContainText('È il mantenimento già in arrivo a dicembre'); await page.click('#evSave');
    expect((await vivi(page, 'entrateExtra')).map(x => [x.id, x.mant])).toEqual([['mantenimento-m1-2026-12', { chi: 'coniuge', uff: true }]]);
    await page.evaluate(() => vaiA('ext')); await nuova('90'); await page.locator('#evExMant').getByRole('button', { name: 'Coniuge o ex' }).click(); await page.locator('#evExMant').getByRole('button', { name: 'Sì' }).click();
    await expect(page.locator('#evExMant')).toContainText('Una somma unica al posto dell’assegno mensile invece non è un reddito'); await page.click('#evSave');
    expect(await page.evaluate(() => mant730('2026').ric)).toBe(490);
    // «Modifica»: un altro tipo cambia id e il mese torna in arrivo, senza risposte
    await page.evaluate(() => { vaiA('ext'); }); await page.click('#rieExtra [data-xe="mantenimento-m1-2026-12"]'); await expect(page.locator('#xeMant')).toContainText('È il mantenimento già in arrivo a dicembre');
    await page.click('#xeTipi [data-xt=regalo]'); await expect(page.locator('#xeMant')).toBeHidden(); await expect(page.locator('#xeTasse')).toBeVisible(); await page.click('#xeOk');
    await expect(page.locator('[data-maen=m1]')).toBeVisible(); expect((await vivi(page, 'entrateExtra')).filter(x => x.tipo === 'regalo').map(x => ['mant' in x, x.id.startsWith('mantenimento')])).toEqual([[false, false]]);
  });
  test('dalla banca: mai proposto, solo se si sceglie; il nome di chi manda non si salva (MA-5)', async ({ browser }) => {
    const { page } = await telefono(browser, { dati: { entrateFisse: { m1: { id: 'm1', tipo: 'mantenimento', importi: [{ dal: '2026-12', imp: 400 }], mant: { chi: 'coniuge', uff: true }, created: 1, updatedAt: 1 } } } });
    await page.evaluate(() => EntrateExtra.daNotifica({ imp: 400, data: '2026-12-03', chi: 'Persona Inventata' }, () => {}));
    await expect(page.locator('#xeProp')).not.toContainText(/mantenimento/i); await expect(page.locator('#xeTipi .on')).toHaveText('Altro');
    await page.click('#xeTipi [data-xt=mantenimento]'); await expect(page.locator('#xeMant')).toContainText('È il mantenimento già in arrivo'); await page.click('#xeOk');
    const L = await vivi(page, 'entrateExtra'); expect(L.map(x => x.id)).toEqual(['mantenimento-m1-2026-12']); expect(await page.evaluate(() => JSON.stringify(D()))).not.toContain('Persona Inventata');
  });
});

test.describe('74 · «Per il 730» e dichiarazione', () => {
  test('pagato senza uscita fissa (lo trattiene il datore): il totale scritto si toglie; vuoto torna come prima', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { dati: { lavori: {} } });
    await page.evaluate(() => { const r = raccolta730; window.redditiLavori730 = () => ({ lavori: [{ id: 'l', tipo: 'dip', R: 24000, nome: 'Lavoro' }], luglio: true, ritSport: 0 }); });
    await apri730(page); const s = page.locator('[data-p7=mant]'); expect(await page.locator('[data-p7]').evaluateAll(L => L.map(x => x.dataset.p7))).toEqual(['san', 'altre', 'casa', 'colf', 'fam', 'mant', 'naspi', 'fondo']);
    await s.getByLabel('Pagato al coniuge nel 2026 (€)').fill('3600'); await page.keyboard.press('Tab');
    await expect(s.locator('.sum')).toHaveText('828,00\u00a0€'); await expect(page.locator('#p7Tot')).toContainText('828,00'); await expect(s.locator('#maConto')).toContainText('Tasse in meno (stima)'); await expect(page.locator('#ma730ric')).toBeFocused();
    expect(await page.evaluate(() => impost().tasse['2026'].mant)).toEqual({ pag: 3600 });
    await page.evaluate(() => { tab = 'tas'; render(); }); await expect(page.locator('#tasMant')).toHaveText(/meno l’assegno al coniuge− 3\.600,00/);
    await apri730(page); await page.fill('#ma730pag', ''); await page.keyboard.press('Tab'); await expect(s.locator('.sum')).toHaveText(/—/); expect(await page.evaluate(() => 'mant' in impost().tasse['2026'])).toBe(false); expect(errori).toEqual([]);
  });
  test('ricevuto da solo: la dichiarazione c’è, con il conto e la scadenza; il totale a mano vince', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { dati: { entrateFisse: { m1: { id: 'm1', tipo: 'mantenimento', importi: [{ dal: '2026-01', imp: 800 }], mant: { chi: 'coniuge', uff: true }, created: 1, updatedAt: 1 } } } });
    await page.evaluate(() => { cur = '2026-12'; tab = 'tas'; render(); }); const c = page.locator('[data-fold="tas:730"]');
    await expect(c).toContainText('Sull’assegno del coniuge nessuno trattiene le tasse'); await expect(page.locator('#tasMantR')).toHaveText(/di cui assegno dal coniuge9\.600,00/); await expect(c).toContainText('563,91');
    await apri730(page); const s = page.locator('[data-p7=mant]'); await expect(s).toContainText('12 mesi, dalle entrate, ancora in arrivo'); await expect(s.locator('.sum')).toHaveText('segnato');
    await s.getByLabel('Se nel 2026 hai ricevuto una cifra diversa, scrivi il totale (€)').fill('4800'); await page.keyboard.press('Tab'); await expect(page.locator('#ma730ric')).toHaveValue('4.800,00');
    expect(await page.evaluate(() => StipCalc.stima730(raccolta730('2026').dati).risultato)).toBe(0); expect(errori).toEqual([]);
  });
});
