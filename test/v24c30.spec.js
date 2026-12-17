// 24c.30 · D-219: programma settimanale nei progetti. Solo dati inventati (D-089).
// 24c.33 (D-224): le attività create contano subito; P2 e P4 (previste da confermare, «Nuovo periodo dal…») sono in v24c33.spec.js (S2, S4).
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
  test('P1 + P3 · lun/mer/ven con 3 luoghi e orari: giorni giusti, contano subito, niente feste nazionali, niente doppioni', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const id = await progetto(page);
    // P3: mercoledì 9/9 c'è già un'attività scritta a mano dello stesso progetto
    await page.evaluate(id => { const e = Object.assign(defaultsEv(prog(id)), { id: 'mano1', data: '2026-09-09', created: 1, updatedAt: 1, spese: [] }); D().eventi[e.id] = e; changed(); }, id);
    await programmaLMV(page, id);
    await expect(page.locator('#toast')).toHaveText(/^Create \d+ attività\. Saltate \d+ feste nazionali\.$/);
    const E = await tutte(page, id); const gen = E.filter(e => e.serie);
    const att = await page.evaluate(() => { const out = [], fe = []; for (let d = new Date(2026, 8, 7); d <= new Date(2027, 5, 30); d.setDate(d.getDate() + 1)) {
      const s = ymd(d), w = (d.getDay() + 6) % 7; if (![0, 2, 4].includes(w)) continue; if (StipCalc.festivo(s)) fe.push(s); else if (s !== '2026-09-09') out.push(s); } return { out, fe }; });
    expect(gen.map(e => e.data).sort()).toEqual(att.out);
    expect(await page.locator('#toast').textContent()).toBe(`Create ${att.out.length} attività. Saltate ${att.fe.length} feste nazionali.`);
    for (const f of ['2026-12-08', '2026-12-25', '2026-12-26', '2027-01-01', '2027-01-06', '2027-03-29', '2027-04-25', '2027-05-01', '2027-06-02'])
      expect(gen.some(e => e.data === f)).toBe(false);
    expect(att.fe).toEqual(expect.arrayContaining(['2026-12-25', '2027-01-01', '2027-01-06', '2027-03-29'])); // venerdì, venerdì, mercoledì, Pasquetta
    const per = await page.evaluate(id => prog(id).programma, id);
    expect(per).toHaveLength(1); expect(per[0]).toMatchObject({ dal: '2026-09-07', al: '2027-06-30' });
    for (const e of gen) {
      const w = (new Date(e.data + 'T12:00').getDay() + 6) % 7, [l, nome, km, da, a] = ATTESO[w];
      expect(e.stato).toBeUndefined(); expect(e).toMatchObject({ serie: per[0].id, luogoId: l, luogo: nome, km, rimborso: true, ore: true, tipo: 'lavoro' }); /* 53: «Lavoro» di base per un progetto occasionale */
      expect(e.fasce).toEqual([{ da, a }]); expect(e.updatedAt).toBe(e.progTs);
    }
    // P3: il 9/9 solo l'attività scritta a mano
    expect(E.filter(e => e.data === '2026-09-09').map(e => e.id)).toEqual(['mano1']);
    // 24c.33: niente in «Da confermare»
    expect(await page.evaluate(() => daConfermare().length)).toBe(0);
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

  test('periodo finito: si legge e non si cambia; «+ Aggiungi un programma»; salvando la prevista intatta diventa fatta (24c.33)', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const id = await progetto(page);
    await page.evaluate(id => { prog(id).programma = [{ id: 'v1', dal: '2025-09-08', al: '2026-06-30', righe: [{ id: 'q1', wd: 0, luogoId: 'lA', fasce: [{ da: '18:00', a: '20:00' }] }], updatedAt: 1 }];
      const e = Object.assign(defaultsEv(prog(id)), { id: 'g1', data: '2026-06-29', created: 1, updatedAt: 5, progTs: 5, stato: 'previsto', serie: 'v1', progRiga: 'q1', spese: [] }); D().eventi[e.id] = e; changed(); }, id);
    const prima = await tutte(page, id);
    await apri(page, id);
    await expect(page.locator('#pjProg .prper.fin .prtit')).toHaveText('Dal 8/9/2025 al 30/6/2026 · finito');
    await expect(page.locator('#pjProg .prper.fin input, #pjProg .prper.fin select, #pjProg .prper.fin [data-pdel]')).toHaveCount(0);
    await expect(page.locator('#pjProg .prper.fin li')).toHaveText(['Lunedì · Palestra Esempio A · 18:00–20:00']);
    await expect(page.locator('#pjProgAdd')).toHaveText('+ Aggiungi un programma');
    await page.click('#pjSave'); await expect(page.locator('#pjModal')).toBeHidden();
    const dopo = await tutte(page, id); expect(dopo).toHaveLength(1);
    const { stato, updatedAt, progTs, ...resto } = dopo[0]; const { stato: s0, updatedAt: u0, progTs: t0, ...resto0 } = prima[0];
    expect(stato).toBeUndefined(); expect(updatedAt).toBe(progTs); expect(updatedAt).toBeGreaterThan(u0); expect(resto).toEqual(resto0);
    expect(errori).toEqual([]);
  });

  test('controlli della finestra: periodo oltre 12 mesi, orario mancante, luogo nuovo con i km; chiusa a ogni apertura', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const id = await progetto(page);
    await apri(page, id); await page.click('#pjProgAdd');
    await expect(page.locator('#pjProg [data-pk="dal"]')).toHaveValue('2026-11-16'); await expect(page.locator('#pjProg [data-pk="al"]')).toHaveValue('2027-06-30');
    await page.fill('#pjProg [data-pk="al"]', '2027-12-01'); await page.click('#pjSave');
    await expect(page.locator('#pjProg [data-perr]')).toHaveText('Un programma dura al massimo 12 mesi. Accorcia la fine, oppure aggiungi un secondo programma.');
    await page.fill('#pjProg [data-pk="al"]', '2026-12-31'); await page.click('#pjSave');
    await expect(page.locator('#pjProg [data-perr]')).toHaveText('L’ora di fine deve essere dopo quella di inizio.');
    // orario tipico del progetto e luogo nuovo
    await page.locator('#pjProg [data-rk="tipico"]').selectOption('0');
    await expect(page.locator('#pjProg [data-rk="da"]')).toHaveValue('19:00');
    await page.locator('#pjProg [data-rk="luogo"]').selectOption('__new');
    await page.click('#pjSave'); await expect(page.locator('#pjProg [data-perr]')).toHaveText('Scrivi il nome del luogo nuovo.');
    await page.fill('#pjProg [data-rk="nlnome"]', 'Palestra Esempio D');
    await page.click('#pjSave'); await expect(page.locator('#pjProg [data-perr]')).toHaveText('Scrivi i chilometri del luogo nuovo, oppure tocca «Calcola km».');
    await page.fill('#pjProg [data-rk="nlkm"]', '15,6');
    await page.click('#pjSave'); await expect(page.locator('#pjModal')).toBeHidden();
    const r = await page.evaluate(id => { const p = prog(id); const l = p.rimborso.luoghi.find(x => x.nome === 'Palestra Esempio D');
      const ev = Object.values(D().eventi).filter(e => e.pid === id); return { l, n: ev.length, ok: ev.every(e => e.luogoId === l.id && e.km === 15.6 && e.data >= '2026-11-16') }; }, id);
    expect(r.l.km).toBe(15.6); expect(r.n).toBe(7); expect(r.ok).toBe(true); // lunedì dal 16/11 al 28/12
    await page.evaluate(id => openProj(id), id); await expect(page.locator('#pjProgBox')).not.toHaveAttribute('open', '');
    await expect(page.locator('#pjProgSum')).toHaveText('1 programma');
    expect(errori).toEqual([]);
  });
});
