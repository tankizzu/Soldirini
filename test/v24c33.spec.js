// 24c.33 · D-224: programma settimanale più semplice. Programmi indipendenti, attività che contano subito,
// modifiche solo da domani, dati della 24c.30 portati avanti. Solo dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio, ferma } = require('./helpers/app');

const OGGI = '2026-11-16T10:00:00+01:00'; // lunedì 16 novembre 2026
async function telefono(browser, o = {}) {
  const d = await nuovoDispositivo(browser, Object.assign({ drive: new DriveFinto(), ora: OGGI, telefono: true }, o.tema ? { contesto: { colorScheme: o.tema } } : {}));
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && Archivio.avviata); await dopoAvvio(d.page); return d;
}
// progetto inventato con 3 luoghi, rimborso km e ore
async function progetto(page) {
  return page.evaluate(() => {
    const p = nuovoProgetto(); p.nome = 'Squadra Esempio';
    Object.assign(p.rimborso, { attivo: true, origine: 'Comune Esempio', tariffa: 0.37, luoghi: [
      { id: 'lA', nome: 'Palestra Esempio A', km: 12.4 }, { id: 'lB', nome: 'Palestra Esempio B', km: 23.7 }, { id: 'lC', nome: 'Palestra Esempio C', km: 8.3 }] });
    Object.assign(p.ore, { attivo: true, tariffa: 13.37, ritenuta: 20, fasce: [{ id: 'f1', nome: 'Sera', da: '19:00', a: '21:00' }] });
    D().progetti[p.id] = p; D().eventi = {}; changed(); tab = 'pro'; render(); return p.id;
  });
}
const apri = async (page, id) => { await page.evaluate(id => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); openProj(id); }, id); await page.locator('#pjProgBox > summary').click(); };
async function riga(page, pi, ri, wd, luogo, da, a) {
  const R = s => page.locator(`#pjProg [data-pi="${pi}"] [data-ri="${ri}"] ${s}`);
  await R('[data-rk="wd"]').selectOption(String(wd)); await R('[data-rk="luogo"]').selectOption(luogo);
  await R('[data-rk="da"]').fill(da); await R('[data-rk="a"]').fill(a);
}
// «+ Aggiungi un programma» e lo scrive: righe = [[giorno 0-6, luogo, dalle, alle], …]
async function aggiungi(page, dal, al, righe) {
  const pi = await page.locator('#pjProg .prper').count();
  await page.click('#pjProgAdd');
  await page.fill(`#pjProg [data-pi="${pi}"] [data-pk="dal"]`, dal); await page.fill(`#pjProg [data-pi="${pi}"] [data-pk="al"]`, al);
  for (let i = 0; i < righe.length; i++) { if (i) await page.click(`#pjProg [data-pi="${pi}"] [data-radd]`); await riga(page, pi, i, ...righe[i]); }
  return pi;
}
const salva = async page => { await page.click('#pjSave'); await expect(page.locator('#pjModal')).toBeHidden(); };
const tutte = (page, id) => page.evaluate(id => Object.values(D().eventi).filter(e => e.pid === id).map(e => JSON.parse(JSON.stringify(e))), id);
const wd = s => (new Date(s + 'T12:00').getDay() + 6) % 7;
// giorni attesi (lunedì = 0), senza le feste nazionali
const giorni = (page, dal, al, wds) => page.evaluate(([dal, al, wds]) => { const o = [];
  for (let d = parseYmd(dal); ymd(d) <= al; d.setDate(d.getDate() + 1)) if (wds.includes((d.getDay() + 6) % 7) && !StipCalc.festivo(ymd(d))) o.push(ymd(d)); return o; }, [dal, al, wds]);
const conti = (page, k) => page.evaluate(k => { const t = riepilogo(k).tot; return { netto: t.netto, km: t.km }; }, k);

test.describe('24c.33 · programma settimanale più semplice', () => {
  test('S1 · due programmi nello stesso progetto, sovrapposti e con giorni diversi: si creano tutti e due, il primo resta intatto', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const id = await progetto(page);
    await apri(page, id);
    await aggiungi(page, '2026-09-07', '2027-06-30', [[0, 'lA', '18:00', '20:00'], [2, 'lB', '17:00', '19:00']]);
    await salva(page);
    const prima = await tutte(page, id); const per1 = (await page.evaluate(id => prog(id).programma, id))[0];
    // il secondo: dal 2/11/2026 al 31/3/2027, martedì e giovedì
    await apri(page, id);
    await expect(page.locator('#pjProg [data-pi="0"] [data-ptit]')).toHaveText('Dal 7/9/2026 al 30/6/2027');
    await aggiungi(page, '2026-11-02', '2027-03-31', [[1, 'lC', '16:00', '17:30'], [3, 'lC', '16:00', '17:30']]);
    await expect(page.locator('#pjProg [data-pi="1"] [data-ptit]')).toHaveText('Dal 2/11/2026 al 31/3/2027');
    await expect(page.locator('#pjProgDal, #pjProgNuovo')).toHaveCount(0);
    await expect(page.locator('#pjProgSum')).toHaveText('2 programmi');
    await salva(page);
    await expect(page.locator('#dlg')).toBeHidden(); // nessuna domanda: non si toglie niente
    const per = await page.evaluate(id => prog(id).programma, id);
    expect(per).toHaveLength(2); expect(per[0]).toEqual(per1); expect(per[1]).toMatchObject({ dal: '2026-11-02', al: '2027-03-31' });
    const dopo = await tutte(page, id);
    // il primo resta intatto: stesse attività, uguali
    expect(dopo.filter(e => e.serie === per1.id)).toEqual(prima);
    // il secondo: tutti i martedì e giovedì, anche quelli già passati (programma nuovo), e contano subito
    const sec = dopo.filter(e => e.serie === per[1].id);
    expect(sec.map(e => e.data).sort()).toEqual(await giorni(page, '2026-11-02', '2027-03-31', [1, 3]));
    expect(sec.every(e => !e.stato && !e.deleted && e.luogoId === 'lC' && e.fasce[0].da === '16:00')).toBe(true);
    // un programma che si sovrappone anche nello stesso giorno della settimana non è un doppione (D-224)
    const n = await page.evaluate(id => { const p = prog(id); const P = Programma.programmaDi(p);
      const terzo = { id: 'terzo', dal: '2026-11-23', al: '2026-12-14', righe: [{ id: 't1', wd: 0, luogoId: 'lB', fasce: [{ da: '09:00', a: '10:00' }] }], updatedAt: 1 };
      return Programma.piano(p, P, [...P, terzo], Object.values(D().eventi), today()).crea.length; }, id);
    expect(n).toBe(4); // lunedì 23/11, 30/11, 7/12, 14/12
    expect(errori).toEqual([]);
  });

  test('S2 · le attività create contano subito: ottobre cresce come con attività scritte a mano uguali; niente «Da confermare»', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const id = await progetto(page);
    const c0 = await conti(page, '2026-10');
    // attività scritta a mano martedì 6/10 dalla finestra: luogo B, 17:00-19:00
    await page.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); openEv(['2026-10-06']); if ($('secProg')) $('secProg').open = true; });
    await page.selectOption('#evLuogo', 'lB');
    await page.locator('#evFasce [data-k="da"]').fill('17:00'); await page.locator('#evFasce [data-k="a"]').fill('19:00');
    await page.click('#evSave'); await expect(page.locator('#evModal')).toBeHidden();
    const c1 = await conti(page, '2026-10');
    // programma del mercoledì, stesso luogo e orario: in ottobre 7, 14, 21, 28
    await apri(page, id); await aggiungi(page, '2026-09-07', '2027-06-30', [[2, 'lB', '17:00', '19:00']]); await salva(page);
    const c2 = await conti(page, '2026-10');
    const mano = { netto: c1.netto - c0.netto, km: c1.km - c0.km };
    expect(mano.km).toBeCloseTo(23.7, 2); expect(mano.netto).toBeGreaterThan(0);
    expect(c2.km - c1.km).toBeCloseTo(4 * mano.km, 2);
    // 24c.41 (D-188 n. 13): la ritenuta si calcola sul totale del mese, non attività per attività: al massimo 1 centesimo di differenza
    expect(Math.abs(c2.netto - c1.netto - 4 * mano.netto)).toBeLessThanOrEqual(0.0101);
    const r = await page.evaluate(id => { const ev = Object.values(D().eventi).filter(e => e.pid === id && !e.deleted);
      const man = ev.find(e => e.data === '2026-10-06'), gen = ev.find(e => e.data === '2026-10-07');
      return { m: [soldiOre(man), kmOf(man)], g: [soldiOre(gen), kmOf(gen)], previste: ev.filter(e => e.stato === 'previsto').length, dc: daConfermare().length }; }, id);
    expect(r.g).toEqual(r.m); expect(r.previste).toBe(0); expect(r.dc).toBe(0);
    // e anche un mese futuro conta subito (gennaio 2027: 4 mercoledì, il 6 è l'Epifania)
    const g = await conti(page, '2027-01'); expect(g.km).toBeCloseTo(3 * 23.7, 2);
    expect(errori).toEqual([]);
  });

  test('S3 · un allenamento eliminato a mano non torna: risalvando, cambiando l’orario del giorno, dopo il Cestino', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const id = await progetto(page);
    await apri(page, id); await aggiungi(page, '2026-09-07', '2027-06-30', [[0, 'lA', '18:00', '20:00']]); await salva(page);
    // eliminato a mano dal calendario: lunedì 30/11 (futuro) e lunedì 9/11 (passato), «Solo questa»
    for (const d of ['2026-11-30', '2026-11-09']) {
      await page.evaluate(([id, d]) => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); const e = Object.values(D().eventi).find(x => x.pid === id && x.data === d && !x.deleted); openEv([d], e); }, [id, d]);
      await page.click('#evDel'); await page.locator('#dlgBtns button', { hasText: 'Solo questa' }).click(); await expect(page.locator('#evModal')).toBeHidden();
    }
    const vivi = async () => (await tutte(page, id)).filter(e => !e.deleted).map(e => e.data);
    const via = ['2026-11-30', '2026-11-09'];
    // risalvare
    await apri(page, id); await salva(page);
    expect((await vivi()).filter(d => via.includes(d))).toEqual([]);
    // orario del lunedì cambiato: le attività future si rifanno con l'orario nuovo, il 30/11 resta tolto
    await apri(page, id); await page.fill('#pjProg [data-pi="0"] [data-ri="0"] [data-rk="da"]', '17:30'); await page.click('#pjSave');
    await expect(page.locator('#dlgMsg')).toHaveText(/^Aggiornare le attività del calendario\?Da domani in poi: \d+ attività tolte e \d+ nuove\.I giorni passati e le attività che hai cambiato tu restano come sono\.$/);
    await page.locator('#dlgBtns button', { hasText: 'Aggiorna le attività' }).click(); await expect(page.locator('#pjModal')).toBeHidden();
    let E = (await tutte(page, id)).filter(e => !e.deleted);
    expect(E.filter(e => via.includes(e.data))).toEqual([]);
    expect(E.filter(e => e.data > '2026-11-16').every(e => e.fasce[0].da === '17:30')).toBe(true);
    expect(E.filter(e => e.data <= '2026-11-16').every(e => e.fasce[0].da === '18:00')).toBe(true);
    expect(E.filter(e => e.data > '2026-11-16').map(e => e.data)).toEqual((await giorni(page, '2026-11-17', '2027-06-30', [0])).filter(d => !via.includes(d)));
    // dopo 30 giorni il Cestino riduce le voci, ma il giorno resta tolto
    await page.evaluate(() => { for (const e of Object.values(D().eventi)) if (e.deleted && e.deletedAt) e.deletedAt -= 31 * 864e5; svuotaVecchi(); changed(); });
    const ridotta = await page.evaluate(id => Object.values(D().eventi).find(e => e.pid === id && e.data === '2026-11-30'), id);
    expect(ridotta.tipo).toBeUndefined(); expect(ridotta.serie).toBeTruthy(); expect(ridotta.progRiga).toBeTruthy();
    await apri(page, id); await salva(page);
    E = (await tutte(page, id)).filter(e => !e.deleted);
    expect(E.filter(e => via.includes(e.data))).toEqual([]);
    // il giorno passa da lunedì a martedì; poi un lunedì nuovo al mattino: i lunedì tolti dal programma non bloccano,
    // il 30/11 tolto a mano sì
    await apri(page, id); await page.locator('#pjProg [data-pi="0"] [data-ri="0"] [data-rk="wd"]').selectOption('1'); await page.click('#pjSave');
    await page.locator('#dlgBtns button', { hasText: 'Aggiorna le attività' }).click(); await expect(page.locator('#pjModal')).toBeHidden();
    await apri(page, id); await page.click('#pjProg [data-pi="0"] [data-radd]'); await riga(page, 0, 1, 0, 'lB', '09:00', '10:00'); await salva(page);
    E = (await tutte(page, id)).filter(e => !e.deleted && e.data > '2026-11-16');
    expect(E.filter(e => wd(e.data) === 0).map(e => e.data)).toEqual((await giorni(page, '2026-11-17', '2027-06-30', [0])).filter(d => !via.includes(d)));
    expect(E.filter(e => wd(e.data) === 0).every(e => e.luogoId === 'lB' && e.fasce[0].da === '09:00')).toBe(true);
    expect(E.filter(e => wd(e.data) === 1).map(e => e.data)).toEqual(await giorni(page, '2026-11-17', '2027-06-30', [1]));
    expect(errori).toEqual([]);
  });

  test('S4 · un giorno cambiato e «Al» accorciato: cambiano solo i giorni da domani; passato e modificate a mano restano', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const id = await progetto(page);
    await apri(page, id); await aggiungi(page, '2026-09-07', '2027-06-30', [[0, 'lA', '18:00', '20:00'], [2, 'lB', '17:00', '19:00']]); await salva(page);
    // modificate a mano: mercoledì 2/12 (futuro) e lunedì 19/4/2027 (dopo il nuovo «Al»)
    const mod = await page.evaluate(id => { const L = Object.values(D().eventi).filter(e => e.pid === id);
      return ['2026-12-02', '2027-04-19'].map(d => { const a = L.find(e => e.data === d); D().eventi[a.id] = Object.assign({}, a, { note: 'cambiata', updatedAt: a.updatedAt + 5 }); return a.id; }); }, id);
    const prima = await tutte(page, id);
    await apri(page, id);
    await page.fill('#pjProg [data-pi="0"] [data-ri="1"] [data-rk="da"]', '18:00'); await page.fill('#pjProg [data-pi="0"] [data-ri="1"] [data-rk="a"]', '20:00');
    await page.fill('#pjProg [data-pi="0"] [data-pk="al"]', '2027-03-31');
    await page.click('#pjProg [data-pi="0"] [data-radd]'); await riga(page, 0, 2, 4, 'lC', '19:00', '21:00'); // un giorno nuovo: venerdì
    await expect(page.locator('#pjProg [data-pi="0"] [data-ptit]')).toHaveText('Dal 7/9/2026 al 31/3/2027');
    await page.click('#pjSave');
    const msg = page.locator('#dlgMsg'); await expect(msg).toHaveText(/^Aggiornare le attività del calendario\?Da domani in poi: \d+ attività tolte e \d+ nuove\./);
    const [, nTolte, nCreo] = (await msg.textContent()).match(/(\d+) attività tolte e (\d+) nuove/).map(Number);
    await expect(page.locator('#dlgBtns button')).toHaveText(['Annulla', 'Aggiorna le attività']);
    await page.locator('#dlgBtns button', { hasText: 'Aggiorna le attività' }).click(); await expect(page.locator('#pjModal')).toBeHidden();
    const dopo = await tutte(page, id); const vive = dopo.filter(e => !e.deleted);
    // passato e modificate a mano uguali
    expect(dopo.filter(e => e.data <= '2026-11-16')).toEqual(prima.filter(e => e.data <= '2026-11-16'));
    for (const m of mod) expect(dopo.find(e => e.id === m)).toEqual(prima.find(e => e.id === m));
    // mercoledì futuri: 18-20 (tranne la modificata), nessun doppione il 2/12
    const mer = vive.filter(e => e.data > '2026-11-16' && wd(e.data) === 2);
    expect(mer.filter(e => e.data === '2026-12-02').map(e => e.id)).toEqual([mod[0]]);
    expect(mer.filter(e => e.id !== mod[0]).every(e => e.fasce[0].da === '18:00' && e.fasce[0].a === '20:00' && !e.stato)).toBe(true);
    expect(mer.map(e => e.data).sort()).toEqual(await giorni(page, '2026-11-17', '2027-03-31', [2]));
    // lunedì futuri fino al 31/3: le stesse attività di prima; dopo il 31/3 solo la modificata a mano
    expect(vive.filter(e => e.data > '2026-11-16' && e.data <= '2027-03-31' && wd(e.data) === 0)).toEqual(prima.filter(e => e.data > '2026-11-16' && e.data <= '2027-03-31' && wd(e.data) === 0));
    expect(vive.filter(e => e.data > '2027-03-31').map(e => e.id)).toEqual([mod[1]]);
    const tolte = dopo.filter(e => e.deleted); expect(tolte.length).toBe(nTolte); expect(tolte.every(e => e.progVia === true && e.data > '2026-11-16')).toBe(true);
    expect(vive.length - (prima.length - nTolte)).toBe(nCreo);
    expect(vive.filter(e => wd(e.data) === 4).map(e => e.data).sort()).toEqual(await giorni(page, '2026-11-17', '2027-03-31', [4])); // venerdì solo da domani
    expect(errori).toEqual([]);
  });

  test('S5 · dati della 24c.30 con periodi collegati e previste: programmi indipendenti; dopo «Salva progetto» le intatte contano', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const id = await progetto(page);
    // come li avrebbe salvati la 24c.30: lunedì fino al 6/1/2027, poi giovedì; tutte previste
    const T0 = 1789000000000;
    await page.evaluate(([id, T0]) => { const p = prog(id);
      p.programma = [{ id: 'v1', dal: '2026-09-07', al: '2027-01-06', righe: [{ id: 'q1', wd: 0, luogoId: 'lA', fasce: [{ da: '18:00', a: '20:00' }] }], updatedAt: T0 },
        { id: 'v2', dal: '2027-01-07', al: '2027-06-30', righe: [{ id: 'q2', wd: 3, luogoId: 'lB', fasce: [{ da: '17:00', a: '19:00' }] }], updatedAt: T0 }];
      let i = 0; for (const x of p.programma) for (let d = parseYmd(x.dal); ymd(d) <= x.al; d.setDate(d.getDate() + 1)) {
        const s = ymd(d), r = x.righe[0]; if ((d.getDay() + 6) % 7 !== r.wd || StipCalc.festivo(s)) continue; const l = p.rimborso.luoghi.find(q => q.id === r.luogoId);
        const e = Object.assign(defaultsEv(p), { id: 'g' + (i++), data: s, luogoId: l.id, luogo: l.nome, km: l.km, fasce: [{ da: r.fasce[0].da, a: r.fasce[0].a }], spese: [], created: T0 + i, updatedAt: T0, stato: 'previsto', serie: x.id, progRiga: r.id, progTs: T0 });
        D().eventi[e.id] = e; }
      const L = Object.values(D().eventi);
      const a = L.find(e => e.data === '2026-10-12'), b = L.find(e => e.data === '2027-02-11'), c = L.find(e => e.data === '2026-11-02');
      D().eventi[a.id] = Object.assign({}, a, { note: 'cambiata', updatedAt: T0 + 7 }); // prevista modificata a mano (passata)
      D().eventi[b.id] = Object.assign({}, b, { note: 'cambiata', updatedAt: T0 + 7 }); // prevista modificata a mano (futura)
      const cc = Object.assign({}, c, { updatedAt: T0 + 9 }); delete cc.stato; D().eventi[c.id] = cc; // confermata
      changed(); }, [id, T0]);
    const prima = await tutte(page, id);
    const nPrev = prima.filter(e => e.stato === 'previsto').length;
    // all'avvio non cambia niente
    await page.reload(); await page.waitForFunction(() => window.Programma && Archivio.avviata); await dopoAvvio(page);
    expect(await tutte(page, id)).toEqual(prima);
    // due programmi indipendenti, senza «Nuovo periodo dal…»
    await apri(page, id);
    await expect(page.locator('#pjProg [data-ptit]')).toHaveText(['Dal 7/9/2026 al 6/1/2027', 'Dal 7/1/2027 al 30/6/2027']);
    await expect(page.locator('#pjProgDal, #pjProgNuovo')).toHaveCount(0);
    await page.click('#pjSave'); await expect(page.locator('#pjModal')).toBeHidden();
    const nFatte = nPrev - 2;
    await expect(page.locator('#toast')).toHaveText(`${nFatte} attività previste del programma ora contano nei compensi.`);
    const dopo = await tutte(page, id);
    expect(dopo.length).toBe(prima.length); // niente creato, niente tolto
    for (const e of prima) { const n = dopo.find(x => x.id === e.id);
      if (e.stato === 'previsto' && e.updatedAt === e.progTs) { const { stato, updatedAt, progTs, ...r } = n; const { stato: s0, updatedAt: u0, progTs: t0, ...r0 } = e;
        expect(stato).toBeUndefined(); expect(updatedAt).toBe(progTs); expect(updatedAt).toBeGreaterThan(T0); expect(r).toEqual(r0); }
      else expect(n).toEqual(e); }
    expect(dopo.filter(e => e.stato === 'previsto').map(e => e.data).sort()).toEqual(['2026-10-12', '2027-02-11']);
    expect(await page.evaluate(() => daConfermare().map(e => e.data))).toEqual(['2026-10-12']);
    expect(await page.evaluate(id => prog(id).programma.map(x => [x.id, x.dal, x.al, x.updatedAt]), id)).toEqual([['v1', '2026-09-07', '2027-01-06', T0], ['v2', '2027-01-07', '2027-06-30', T0]]);
    // risalvare non cambia più niente
    await apri(page, id); await salva(page);
    expect(await tutte(page, id)).toEqual(dopo);
    test.info().annotations.push({ type: 'voci', description: `${prima.length} attività, ${nPrev} previste: ${nFatte} diventano fatte, 2 modificate a mano restano previste, 1 confermata invariata` });
    expect(errori).toEqual([]);
  });

  test('S6 · progetto senza programma invariato, con attività a mano e una ripetizione prevista', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const id = await progetto(page);
    await page.evaluate(id => { const p = prog(id);
      D().eventi.mano1 = Object.assign(defaultsEv(p), { id: 'mano1', data: '2026-11-18', created: 1, updatedAt: 1, spese: [] });
      for (const [k, d] of [['r1', '2026-11-10'], ['r2', '2026-11-24'], ['r3', '2026-12-01']])
        D().eventi[k] = Object.assign(defaultsEv(p), { id: k, data: d, created: 2, updatedAt: 2, spese: [], serie: 'rip1' }, d > '2026-11-16' ? { stato: 'previsto' } : {});
      changed(); }, id);
    const prima = await tutte(page, id);
    await page.evaluate(id => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); openProj(id); }, id);
    await expect(page.locator('#pjProgBox')).not.toHaveAttribute('open', '');
    await page.click('#pjSave'); await expect(page.locator('#pjModal')).toBeHidden();
    expect(await tutte(page, id)).toEqual(prima);
    expect(await page.evaluate(id => 'programma' in prog(id), id)).toBe(false);
    expect(errori).toEqual([]);
  });

  test('vista: «Elimina il programma» con la conferma; la riga del giorno a 390 px su più righe', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const id = await progetto(page);
    await apri(page, id); await aggiungi(page, '2026-09-07', '2027-06-30', [[0, 'lA', '18:00', '20:00']]); await salva(page);
    const prima = await tutte(page, id);
    await apri(page, id); await ferma(page); // prove-data: si misura a finestra ferma (apertura animata)
    // riga: Giorno e «Togli riga» sulla stessa riga, il Luogo sotto a tutta larghezza, gli orari sotto ancora
    const box = async s => page.locator(`#pjProg [data-pi="0"] [data-ri="0"] ${s}`).boundingBox();
    const [g, x, l, da, a] = [await box('.pr-wd'), await box('.pr-x'), await box('.pr-lu'), await box('.pr-da'), await box('.pr-a')];
    expect(Math.abs(g.y - x.y) < g.height).toBe(true); expect(l.y).toBeGreaterThan(g.y + g.height - 1);
    expect(l.width).toBeGreaterThan(2 * g.width - 20); expect(da.y).toBeGreaterThan(l.y + l.height - 1); expect(Math.abs(da.y - a.y)).toBeLessThan(2);
    expect(x.height).toBeGreaterThanOrEqual(44); await expect(page.locator('#pjProg [data-ri="0"] .pr-x')).toHaveText('Togli riga');
    // «Annulla» non toglie niente
    await page.click('#pjProg [data-pi="0"] [data-pdel]');
    await expect(page.locator('#dlgMsg')).toHaveText(/^Eliminare il programma dal 7\/9\/2026 al 30\/6\/2027\?Tolgo dal calendario \d+ attività da domani in poi\.I giorni passati e le attività che hai cambiato tu restano\.$/);
    await page.locator('#dlgBtns button', { hasText: 'Annulla' }).click(); await expect(page.locator('#pjProg .prper')).toHaveCount(1);
    await page.click('#pjProg [data-pi="0"] [data-pdel]'); await page.locator('#dlgBtns button', { hasText: 'Elimina il programma' }).click();
    await expect(page.locator('#pjProg .prper')).toHaveCount(0);
    await page.click('#pjSave'); await expect(page.locator('#dlgMsg')).toHaveText(/^Aggiornare le attività del calendario\?Da domani in poi: \d+ attività tolte\.I giorni passati/);
    await page.locator('#dlgBtns button', { hasText: 'Aggiorna le attività' }).click(); await expect(page.locator('#pjModal')).toBeHidden();
    const dopo = await tutte(page, id);
    for (const e of prima) { const n = dopo.find(y => y.id === e.id); if (e.data > '2026-11-16') expect(n.deleted).toBe(true); else expect(n).toEqual(e); }
    expect(await page.evaluate(id => prog(id).programma, id)).toEqual([]);
    expect(errori).toEqual([]);
  });
});
