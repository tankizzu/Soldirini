// 24c.30 · D-219: programma settimanale nei progetti. Solo dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');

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
// scrive una riga del periodo i (luogo e orario)
async function riga(page, pi, ri, wd, luogo, da, a) {
  const R = page.locator(`#pjProg [data-pi="${pi}"] [data-ri="${ri}"]`);
  await R.locator('[data-rk="wd"]').selectOption(String(wd));
  await page.locator(`#pjProg [data-pi="${pi}"] [data-ri="${ri}"] [data-rk="luogo"]`).selectOption(luogo);
  await page.locator(`#pjProg [data-pi="${pi}"] [data-ri="${ri}"] [data-rk="da"]`).fill(da);
  await page.locator(`#pjProg [data-pi="${pi}"] [data-ri="${ri}"] [data-rk="a"]`).fill(a);
}
// programma lun/mer/ven dal 7/9/2026 al 30/6/2027 scritto dalla finestra
async function programmaLMV(page, id) {
  await apri(page, id);
  await page.click('#pjProgAdd');
  await page.fill('#pjProg [data-pi="0"] [data-pk="dal"]', '2026-09-07');
  await page.fill('#pjProg [data-pi="0"] [data-pk="al"]', '2027-06-30');
  await riga(page, 0, 0, 0, 'lA', '18:00', '20:00');
  await page.click('#pjProg [data-pi="0"] [data-radd]'); await riga(page, 0, 1, 2, 'lB', '17:00', '19:00');
  await page.click('#pjProg [data-pi="0"] [data-radd]'); await riga(page, 0, 2, 4, 'lC', '19:00', '21:00');
  await page.click('#pjSave'); await expect(page.locator('#pjModal')).toBeHidden();
}
const ATTESO = { 0: ['lA', 'Palestra Esempio A', 12.4, '18:00', '20:00'], 2: ['lB', 'Palestra Esempio B', 23.7, '17:00', '19:00'], 4: ['lC', 'Palestra Esempio C', 8.3, '19:00', '21:00'] };
const tutte = (page, id) => page.evaluate(id => Object.values(D().eventi).filter(e => e.pid === id).map(e => JSON.parse(JSON.stringify(e))), id);

test.describe('24c.30 · programma settimanale', () => {
  test('P1 + P3 · lun/mer/ven con 3 luoghi e orari: giorni giusti, tutte previste, niente feste nazionali, niente doppioni', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const id = await progetto(page);
    // P3: mercoledì 9/9 c'è già un'attività scritta a mano dello stesso progetto
    await page.evaluate(id => { const e = Object.assign(defaultsEv(prog(id)), { id: 'mano1', data: '2026-09-09', created: 1, updatedAt: 1, spese: [] }); D().eventi[e.id] = e; changed(); }, id);
    await programmaLMV(page, id);
    await expect(page.locator('#toast')).toHaveText(/^Create \d+ attività · saltate \d+ feste$/);
    const E = await tutte(page, id); const gen = E.filter(e => e.serie);
    const att = await page.evaluate(() => { const out = [], fe = []; for (let d = new Date(2026, 8, 7); d <= new Date(2027, 5, 30); d.setDate(d.getDate() + 1)) {
      const s = ymd(d), w = (d.getDay() + 6) % 7; if (![0, 2, 4].includes(w)) continue; if (StipCalc.festivo(s)) fe.push(s); else if (s !== '2026-09-09') out.push(s); } return { out, fe }; });
    expect(gen.map(e => e.data).sort()).toEqual(att.out);
    expect(await page.locator('#toast').textContent()).toBe(`Create ${att.out.length} attività · saltate ${att.fe.length} feste`);
    for (const f of ['2026-12-08', '2026-12-25', '2026-12-26', '2027-01-01', '2027-01-06', '2027-03-29', '2027-04-25', '2027-05-01', '2027-06-02'])
      expect(gen.some(e => e.data === f)).toBe(false);
    expect(att.fe).toEqual(expect.arrayContaining(['2026-12-25', '2027-01-01', '2027-01-06', '2027-03-29'])); // venerdì, venerdì, mercoledì, Pasquetta
    const per = await page.evaluate(id => prog(id).programma, id);
    expect(per).toHaveLength(1); expect(per[0]).toMatchObject({ dal: '2026-09-07', al: '2027-06-30' });
    for (const e of gen) {
      const w = (new Date(e.data + 'T12:00').getDay() + 6) % 7, [l, nome, km, da, a] = ATTESO[w];
      expect(e).toMatchObject({ stato: 'previsto', serie: per[0].id, luogoId: l, luogo: nome, km, rimborso: true, ore: true, tipo: 'allenamento' });
      expect(e.fasce).toEqual([{ da, a }]); expect(e.updatedAt).toBe(e.progTs);
    }
    // P3: il 9/9 solo l'attività scritta a mano
    expect(E.filter(e => e.data === '2026-09-09').map(e => e.id)).toEqual(['mano1']);
    // le passate stanno in «Da confermare» come le ripetizioni di oggi
    expect(await page.evaluate(() => daConfermare().length)).toBe(att.out.filter(d => d <= '2026-11-16').length);
    // risalvare il progetto non crea niente di nuovo
    await apri(page, id); await page.click('#pjSave'); await expect(page.locator('#pjModal')).toBeHidden();
    expect((await tutte(page, id)).length).toBe(E.length);
    // un giorno aggiunto a un periodo già iniziato: solo i martedì da domani, mai quelli passati (D-117)
    await apri(page, id); await page.click('#pjProg [data-pi="0"] [data-radd]'); await riga(page, 0, 3, 1, 'lA', '18:00', '20:00');
    await page.click('#pjSave'); await expect(page.locator('#pjModal')).toBeHidden();
    const mar = (await tutte(page, id)).filter(e => (new Date(e.data + 'T12:00').getDay() + 6) % 7 === 1).map(e => e.data).sort();
    const marAtt = await page.evaluate(() => { const o = []; for (let d = new Date(2026, 10, 17); d <= new Date(2027, 5, 30); d.setDate(d.getDate() + 1)) if (d.getDay() === 2 && !StipCalc.festivo(ymd(d))) o.push(ymd(d)); return o; });
    expect(mar).toEqual(marAtt);
    expect(errori).toEqual([]);
  });

  test('P2 · conti invariati prima della conferma; confermata = uguale a un\'attività scritta a mano', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const id = await progetto(page);
    const conti = () => page.evaluate(() => JSON.stringify(['2026-10', '2026-11', '2026', '2027'].map(k => { const r = riepilogo(k); return [r.tot, Object.values(r.per).map(x => Object.assign({}, x, { p: x.p.id }))]; })));
    const prima = await conti();
    await programmaLMV(page, id);
    expect(await conti()).toBe(prima);
    // attività scritta a mano martedì 6/10 dalla finestra: luogo B, 17:00-19:00
    await page.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); openEv(['2026-10-06']); if ($('secProg')) $('secProg').open = true; });
    await page.selectOption('#evLuogo', 'lB');
    await page.locator('#evFasce [data-k="da"]').fill('17:00'); await page.locator('#evFasce [data-k="a"]').fill('19:00');
    await page.click('#evSave'); await expect(page.locator('#evModal')).toBeHidden();
    const r = await page.evaluate(id => {
      const ev = Object.values(D().eventi).filter(e => e.pid === id && !e.deleted);
      const man = ev.find(e => e.data === '2026-10-06'), gen = ev.find(e => e.data === '2026-10-07');
      const prima = riepilogo('2026-10').tot; confermaEv([gen.id], true); const dopo = riepilogo('2026-10').tot;
      return { m: [soldiOre(man), kmOf(man)], g: [soldiOre(gen), kmOf(gen)], stato: D().eventi[gen.id].stato, prima, dopo, man: riepilogo('2026-10').tot };
    }, id);
    expect(r.stato).toBeUndefined(); expect(r.g).toEqual(r.m); expect(r.m[1]).toBe(23.7); expect(r.m[0].ore).toBe(2);
    // la confermata aggiunge ai conti del mese quanto aggiunge la scritta a mano
    expect(r.dopo.netto - r.prima.netto).toBeCloseTo(r.m[0].netto, 2); expect(r.dopo.km - r.prima.km).toBeCloseTo(23.7, 2);
    expect(errori).toEqual([]);
  });

  test('P4 · nuovo periodo dal 7/1/2027 (mercoledì → giovedì): prima uguale, dopo i giovedì; modificata a mano e confermata restano', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const id = await progetto(page);
    await programmaLMV(page, id);
    const prima = (await tutte(page, id)).filter(e => e.data < '2027-01-07');
    // a mano: una prevista modificata (mercoledì 13/1) e una confermata (mercoledì 20/1)
    const [mod, conf] = await page.evaluate(id => { const L = Object.values(D().eventi).filter(e => e.pid === id);
      const a = L.find(e => e.data === '2027-01-13'), b = L.find(e => e.data === '2027-01-20');
      D().eventi[a.id] = Object.assign({}, a, { note: 'cambiata', updatedAt: a.updatedAt + 5 }); confermaEv([b.id], true); return [a.id, b.id]; }, id);
    await apri(page, id);
    await page.fill('#pjProgDal', '2027-01-07'); await page.click('#pjProgNuovo');
    await expect(page.locator('#pjProg [data-pi="0"] [data-pk="al"]')).toHaveValue('2027-01-06');
    await expect(page.locator('#pjProg [data-pi="1"] [data-pk="dal"]')).toHaveValue('2027-01-07');
    await expect(page.locator('#pjProg [data-pi="1"] [data-pk="al"]')).toHaveValue('2027-06-30');
    await page.locator('#pjProg [data-pi="1"] [data-ri="1"] [data-rk="wd"]').selectOption('3'); // mercoledì → giovedì
    await page.click('#pjSave');
    const msg = page.locator('#dlgMsg'); await expect(msg).toHaveText(/^Tolgo \d+ attività previste dall’8 gennaio 2027 e ne creo \d+\.$/);
    const [, nTolte, nCreo] = (await msg.textContent()).match(/Tolgo (\d+) .* creo (\d+)/).map(Number);
    await page.locator('#dlgBtns button', { hasText: 'Togli e crea' }).click(); await expect(page.locator('#pjModal')).toBeHidden();
    const dopo = await tutte(page, id); const vive = dopo.filter(e => !e.deleted);
    // prima del 7/1 tutto uguale
    expect(dopo.filter(e => e.data < '2027-01-07')).toEqual(prima);
    // dopo: niente mercoledì previsti intatti, giovedì nuovi; la modificata e la confermata restano
    const wd = s => (new Date(s + 'T12:00').getDay() + 6) % 7;
    const per1New = (await page.evaluate(id => prog(id).programma, id))[1].id;
    expect(vive.filter(e => e.data >= '2027-01-07' && wd(e.data) === 2).map(e => e.id).sort()).toEqual([mod, conf].sort());
    const gio = vive.filter(e => e.data >= '2027-01-07' && wd(e.data) === 3);
    expect(vive.filter(e => e.serie === per1New).length).toBe(nCreo); expect(gio.length).toBeGreaterThan(20); expect(gio.every(e => e.luogoId === 'lB' && e.fasce[0].da === '17:00' && e.stato === 'previsto')).toBe(true);
    expect(dopo.filter(e => e.deleted).length).toBe(nTolte);
    expect(vive.filter(e => e.data >= '2027-01-07' && [0, 4].includes(wd(e.data))).every(e => e.serie !== prima[0].serie)).toBe(true); // lunedì e venerdì del nuovo periodo
    const per = await page.evaluate(id => prog(id).programma, id);
    expect(per.map(x => [x.dal, x.al])).toEqual([['2026-09-07', '2027-01-06'], ['2027-01-07', '2027-06-30']]);
    // P5 · periodo eliminato (il primo, già iniziato): tolte solo le sue previste future e intatte
    await page.evaluate(id => { const L = Object.values(D().eventi).filter(e => e.pid === id && !e.deleted && e.data === '2026-11-25'); confermaEv([L[0].id], true); }, id);
    const p5 = await tutte(page, id);
    await apri(page, id); await page.click('#pjProg [data-pi="0"] [data-pdel]'); await page.click('#pjSave');
    await expect(page.locator('#dlgMsg')).toHaveText(/^Tolgo \d+ attività previste dal 18 novembre 2026 e ne creo 0\.$/);
    await page.locator('#dlgBtns button', { hasText: 'Togli e crea' }).click(); await expect(page.locator('#pjModal')).toBeHidden();
    const d5 = await tutte(page, id); const per1 = per[0].id;
    for (const e of p5) { const n = d5.find(x => x.id === e.id);
      const via = !e.deleted && e.serie === per1 && e.stato === 'previsto' && e.updatedAt === e.progTs && e.data > '2026-11-16';
      if (via) expect(n.deleted).toBe(true); else expect(n).toEqual(e); }
    expect(d5.find(e => e.data === '2026-11-25' && !e.deleted).stato).toBeUndefined(); // confermata intatta
    expect(d5.some(e => e.serie === per1 && e.data <= '2026-11-16' && e.stato === 'previsto' && !e.deleted)).toBe(true); // passate intatte
    expect(errori).toEqual([]);
  });

  test('P6 · dati rovinati da Drive: nessun errore, righe e periodi rovinati saltati', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const id = await progetto(page);
    await page.evaluate(id => { prog(id).programma = [
      { id: 'a1', dal: '2026-13-01', al: '2027-01-01', righe: [{ id: 'r0', wd: 0, luogoId: 'lA', fasce: [{ da: '18:00', a: '20:00' }] }] },
      'x', null, 42,
      { id: 'a2', dal: '2026-11-23', al: '2026-12-20', righe: [{ id: 'r1', wd: 9, luogoId: 'lA', fasce: [{ da: '18:00', a: '20:00' }] },
        { id: 'r2', wd: 1, luogoId: 'lA', fasce: [{ da: '', a: '' }] }, { id: 'r3', wd: 3, luogoId: 'lC', fasce: [{ da: '18:00', a: '20:00' }] },
        { id: '<img src=x onerror=alert(1)>', wd: 2, fasce: [{ da: '18:00', a: '20:00' }] }, 'riga', null] }]; changed(); }, id);
    await apri(page, id);
    await expect(page.locator('#pjProg .prper')).toHaveCount(1); await expect(page.locator('#pjProg .prriga')).toHaveCount(1);
    await expect(page.locator('#pjProg [data-ri="0"] [data-rk="wd"]')).toHaveValue('3');
    await page.click('#pjSave'); await expect(page.locator('#pjModal')).toBeHidden();
    const E = (await tutte(page, id)).map(e => e.data).sort();
    expect(E).toEqual(['2026-11-26', '2026-12-03', '2026-12-10', '2026-12-17']); // solo i giovedì della riga buona
    expect(await page.evaluate(id => prog(id).programma, id)).toEqual([expect.objectContaining({ id: 'a2', righe: [{ id: 'r3', wd: 3, luogoId: 'lC', fasce: [{ da: '18:00', a: '20:00' }] }] })]);
    expect(errori).toEqual([]);
  });

  test('P7 · progetto senza programma: aprire e salvare non crea niente e non aggiunge il campo', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const id = await progetto(page);
    await page.evaluate(id => { const e = Object.assign(defaultsEv(prog(id)), { id: 'mano1', data: '2026-11-18', created: 1, updatedAt: 1, spese: [] }); D().eventi[e.id] = e; changed(); }, id);
    const prima = await tutte(page, id);
    await page.evaluate(id => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); openProj(id); }, id);
    if (await page.locator('#pjProgBox').count()) await expect(page.locator('#pjProgBox')).not.toHaveAttribute('open', '');
    await page.click('#pjSave'); await expect(page.locator('#pjModal')).toBeHidden();
    expect(await tutte(page, id)).toEqual(prima);
    expect(await page.evaluate(id => 'programma' in prog(id), id)).toBe(false);
    expect(errori).toEqual([]);
  });

  test('periodo finito: si legge e non si cambia; «+ Nuovo programma»; salvando non tocca le sue attività', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const id = await progetto(page);
    await page.evaluate(id => { prog(id).programma = [{ id: 'v1', dal: '2025-09-08', al: '2026-06-30', righe: [{ id: 'q1', wd: 0, luogoId: 'lA', fasce: [{ da: '18:00', a: '20:00' }] }], updatedAt: 1 }];
      const e = Object.assign(defaultsEv(prog(id)), { id: 'g1', data: '2026-06-29', created: 1, updatedAt: 5, progTs: 5, stato: 'previsto', serie: 'v1', progRiga: 'q1', spese: [] }); D().eventi[e.id] = e; changed(); }, id);
    const prima = await tutte(page, id);
    await apri(page, id);
    await expect(page.locator('#pjProg .prper.fin .prtit')).toHaveText('Dall’8 settembre 2025 al 30 giugno 2026 · finito');
    await expect(page.locator('#pjProg .prper.fin input, #pjProg .prper.fin select, #pjProg .prper.fin [data-pdel]')).toHaveCount(0);
    await expect(page.locator('#pjProg .prper.fin li')).toHaveText(['Lunedì · Palestra Esempio A · 18:00–20:00']);
    await expect(page.locator('#pjProgAdd')).toHaveText('+ Nuovo programma');
    await page.click('#pjSave'); await expect(page.locator('#pjModal')).toBeHidden();
    expect(await tutte(page, id)).toEqual(prima);
    expect(errori).toEqual([]);
  });

  test('controlli della finestra: periodo oltre 12 mesi, orario mancante, luogo nuovo con i km; chiusa a ogni apertura', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const id = await progetto(page);
    await apri(page, id); await page.click('#pjProgAdd');
    await expect(page.locator('#pjProg [data-pk="dal"]')).toHaveValue('2026-11-16'); await expect(page.locator('#pjProg [data-pk="al"]')).toHaveValue('2027-06-30');
    await page.fill('#pjProg [data-pk="al"]', '2027-12-01'); await page.click('#pjSave');
    await expect(page.locator('#pjProg [data-perr]')).toHaveText('Al massimo 12 mesi: la fine può essere fino al 15 novembre 2027.');
    await page.fill('#pjProg [data-pk="al"]', '2026-12-31'); await page.click('#pjSave');
    await expect(page.locator('#pjProg [data-perr]')).toHaveText('Scrivi l’orario di ogni giorno: dalle… alle…, con la fine dopo l’inizio.');
    // orario tipico del progetto e luogo nuovo
    await page.locator('#pjProg [data-rk="tipico"]').selectOption('0');
    await expect(page.locator('#pjProg [data-rk="da"]')).toHaveValue('19:00');
    await page.locator('#pjProg [data-rk="luogo"]').selectOption('__new');
    await page.click('#pjSave'); await expect(page.locator('#pjProg [data-perr]')).toHaveText('Scrivi il nome e i km andata e ritorno del luogo nuovo.');
    await page.fill('#pjProg [data-rk="nlnome"]', 'Palestra Esempio D'); await page.fill('#pjProg [data-rk="nlkm"]', '15,6');
    await page.click('#pjSave'); await expect(page.locator('#pjModal')).toBeHidden();
    const r = await page.evaluate(id => { const p = prog(id); const l = p.rimborso.luoghi.find(x => x.nome === 'Palestra Esempio D');
      const ev = Object.values(D().eventi).filter(e => e.pid === id); return { l, n: ev.length, ok: ev.every(e => e.luogoId === l.id && e.km === 15.6 && e.data >= '2026-11-16') }; }, id);
    expect(r.l.km).toBe(15.6); expect(r.n).toBe(7); expect(r.ok).toBe(true); // lunedì dal 16/11 al 28/12
    await page.evaluate(id => openProj(id), id); await expect(page.locator('#pjProgBox')).not.toHaveAttribute('open', '');
    await expect(page.locator('#pjProgSum')).toHaveText('1 periodo');
    expect(errori).toEqual([]);
  });
});
