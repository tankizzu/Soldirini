// 24c.26 · D-206 (TFR «Ogni mese in busta»), D-208 (trattenute dalle buste con correzione), D-209 (lavoro chiuso: solo i giorni che
// avresti lavorato, sopra i turni), D-210 (media senza i mesi fatti solo di assenze), D-211 («Quando non lavori, ti pagano?»).
// Regole e casi: 04 t71 (R-TFR-M1…M6, TFR-M1…M7, LC-3…LC-6); testi: 02 t71; requisiti: 03 t71 R1-R2. Solo dati inventati (D-089).
const path = require('path');
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');
const { leggiAlapagwin } = require('./helpers/busta-alapagwin');
globalThis.window = globalThis;
for (const f of ['numeri.js', 'stipcalc.js', 'pencalc.js']) require(path.join(__dirname, '..', 'soldirini', f));
const C = globalThis.StipCalc;

const TIPI = [{ id: 'M', nome: 'Mattina', cat: 'lavoro', da: '09:00', a: '17:00', pausa: '', ore: '' }, { id: 'F', nome: 'Ferie', cat: 'ferie', ore: '' },
  { id: 'R', nome: 'Altra pagata', cat: 'retribuita', ore: '' }, { id: 'N', nome: 'Non pagata', cat: 'nonretr', ore: '' }];
const GIORNO = imp => ({ tipo: 'giornaliera', importo: imp, divisore: 168 });
const lavoro = (o = {}) => Object.assign({ id: 'L1', nome: 'Lavoro di prova', modo: 'turni', paga: GIORNO('102.37'), magg: {}, nott: { da: '22:00', a: '06:00' }, tipi: TIPI,
  oreMese: '', oreGiorno: '8', dal: '2026-01-01', al: '', tratt: '', ferie: { unita: 'giorni', anno: '26', residuo: '' }, perm: { unita: 'ore', anno: '72' } }, o);
const t = (data, tipo) => ({ id: data + tipo, lid: 'L1', data, tipo, da: '', a: '', pausa: '', ore: '' });
const giorni = (ym, n, salta = []) => { const out = []; for (let d = 1; out.length < n; d++) { const iso = `${ym}-${String(d).padStart(2, '0')}`; const g = new Date(iso + 'T12:00:00Z').getUTCDay(); if (g && g !== 6 && !salta.includes(iso)) out.push(iso); } return out; };
const stima = (l, ym, T, o = {}) => C.stimaStipendio(l, ym, Object.assign({ turni: T, buste: [], oggi: '2026-11-30' }, o));
const SETT = ['12', '13', '14', '15', '16', '17', '18'].map(g => '2026-10-' + g); // lunedì 12 – domenica 18 ottobre 2026

test.describe('24c.26 · conti', () => {
  test('D-206 · quota del TFR: casi TFR-M1, M3, M4, M5 (metà in su: 11,385 → 11,39 e 12,535 → 12,54), M6 senza paga', () => {
    expect(C.tfrMese(1945.03, 2026)).toEqual({ base: 1945.03, quota: 134.35, imposta: 30.9, netto: 103.45 });
    expect(C.tfrMese(3187.46, 2026)).toEqual({ base: 3187.46, quota: 220.17, imposta: 53.21, netto: 166.96 });
    expect(C.tfrMese(716.59, 2026)).toMatchObject({ quota: 49.5, imposta: 11.39, netto: 38.11 });
    expect(C.tfrMese(789.04, 2026)).toMatchObject({ quota: 54.5, imposta: 12.54, netto: 41.96 });
    expect(C.tfrMese(0, 2026)).toBeNull();
    expect([C.tfrComeDi({ tfrPaga: 'mese' }), C.tfrComeDi({}), C.tfrComeDi({ tfrPaga: 'ogni mese' }), C.tfrComeDi({ tfrPaga: 1 })]).toEqual(['mese', 'fine', 'fine', 'fine']); // 03 R1
  });
  test('D-206 · «Ogni mese in busta»: il totale cresce della quota netta; contributi, IRPEF e conguaglio uguali (R-TFR-M3); M7 come oggi', () => {
    const T = giorni('2026-10', 19).map(d => t(d, 'M'));
    const fine = stima(lavoro(), '2026-10', T), mese = stima(lavoro({ tfrPaga: 'mese' }), '2026-10', T), strano = stima(lavoro({ tfrPaga: 'boh' }), '2026-10', T);
    expect(mese.lordo).toBe(1945.03); expect(mese.tfr).toMatchObject({ quota: 134.35, netto: 103.45 });
    expect(mese.totale).toBe(Math.round((fine.totale + 103.45) * 100) / 100);
    for (const k of ['contributi', 'imponibile', 'irpef', 'cuneo', 'ti', 'netto', 'reddito']) expect(mese[k]).toBe(fine[k]);
    expect(fine.tfr).toBeNull(); expect(strano).toEqual(fine);
    // TFR-M5: ultimo mese, contratto finito il 12/10 (8 giornate × 98,63): solo la quota del mese, conguaglio uguale
    const l5 = o => lavoro(Object.assign({ paga: GIORNO('98.63'), al: '2026-10-12' }, o)), T5 = giorni('2026-10', 8).map(d => t(d, 'M'));
    const f5 = stima(l5(), '2026-10', T5), m5 = stima(l5({ tfrPaga: 'mese' }), '2026-10', T5);
    expect(m5.lordo).toBe(789.04); expect(m5.tfr.netto).toBe(41.96); expect(m5.conguaglio).toEqual(f5.conguaglio);
    expect(m5.totale).toBe(Math.round((f5.totale + 41.96) * 100) / 100);
  });
  test('D-208 · trattenute scritte valide solo tra 0 e 100; le altre valgono vuoto (la stima usa le regole)', () => {
    expect(['18.7', '0', '100', '150', '-3', 'abc', ''].map(v => C.trattScritte({ tratt: v }))).toEqual([18.7, 0, 100, null, null, null, null]);
    const T = giorni('2026-10', 19).map(d => t(d, 'M'));
    expect(stima(lavoro({ tratt: '150' }), '2026-10', T)).toEqual(stima(lavoro(), '2026-10', T));
    expect(stima(lavoro({ tratt: '18.7' }), '2026-10', T)).toMatchObject({ aff: { fonte: 'percentuale' }, netto: 1581.31 }); // 1.945,03 × 81,3%
  });
  test('D-208 · percentuale delle buste che la stima usa (24c.29: somma ÷ somma, qui lordi uguali), una cifra; senza buste null', () => {
    const l = lavoro({ paga: { tipo: 'mensile', importo: '1612.43', divisore: 168 }, modo: 'fisso', settimana: { 1: { da: '09:00', a: '17:00', pausa: '' } } });
    const B = [['2026-08', '1301.37'], ['2026-09', '1298.84'], ['2026-10', '1305.12']].map(([mese, netto]) => ({ lid: 'L1', mese, lordo: '1612.43', netto, contribLav: '148.18', imponibilePrev: '1612.43' }));
    const r = C.trattenuteBuste(l, '2026-11', { turni: [], buste: B, oggi: '2026-11-30' });
    const atteso = Math.round(B.reduce((a, b) => a + 1 - b.netto / b.lordo, 0) / 3 * 1000) / 10;
    expect(r).toMatchObject({ perc: atteso, n: 3 }); expect(atteso).toBe(19.3);
    expect(C.trattenuteBuste(l, '2026-11', { turni: [], buste: [], oggi: '2026-11-30' })).toBeNull();
  });
  test('D-209 · lavoro chiuso a turni: pagato solo nei giorni con un turno (3 × 102,37 = 307,11); non pagato 0; LC-3', () => {
    const T = [...SETT.map(d => t(d, 'chiuso')), ...['2026-10-12', '2026-10-14', '2026-10-16'].map(d => t(d, 'M'))];
    const si = C.calcolaMese(lavoro({ assPagate: { chiuso: true } }), T, '2026-10'), no = C.calcolaMese(lavoro(), T, '2026-10');
    expect(si.lordo).toBe(307.11); expect(si.T).toMatchObject({ giorniLav: 0, giorniPag: 3, chiuso: 3 });
    expect(no.lordo).toBe(0); expect(C.calcolaMese(lavoro(), SETT.map(d => t(d, 'chiuso')), '2026-10').lordo).toBe(0); // LC-3
    expect(C.saldi(lavoro({ assPagate: { chiuso: true } }), T, {}, '2026-10')).toMatchObject({ ferie: { saldo: 26 }, rol: { saldo: 72 } });
    // il turno sotto resta nei dati, non conta come lavoro e si segna per il calendario
    const g = C.vociGiorno(lavoro(), [t('2026-10-12', 'M'), t('2026-10-12', 'chiuso')], '2026-10-12');
    expect(g.voci.find(v => v.cat === 'lavoro').sottoChiuso).toBe(true); expect(g.annulla).toBe(true);
  });
  test('D-209 · LC-4: orario fisso lun-ven, chiuso da mercoledì a martedì, pagato → 5 giornate (493,15); paga mensile non pagata: tolti solo i giorni con orario', () => {
    const sett5 = {}; for (const d of [1, 2, 3, 4, 5]) sett5[d] = { da: '09:00', a: '17:00', pausa: '' };
    const P = ['14', '15', '16', '17', '18', '19', '20'].map(g => t('2026-10-' + g, 'chiuso'));
    const f = o => lavoro(Object.assign({ modo: 'fisso', settimana: sett5, paga: GIORNO('98.63'), assPagate: { chiuso: true } }, o));
    const M = C.calcolaMese(f(), P, '2026-10');
    expect(M.T.giorniPag).toBe(5); expect(Math.round(M.T.giorniPag * 98.63 * 100) / 100).toBe(493.15);
    expect(M.lordo).toBe(C.calcolaMese(f(), [], '2026-10').lordo); // pagato: come se avesse lavorato quei 5 giorni
    const mens = C.calcolaMese(f({ paga: { tipo: 'mensile', importo: '1612.43', divisore: 168 }, assPagate: {} }), P, '2026-10');
    expect(mens.T.nonretr).toBe(40); // 5 giorni × 8 ore, sabato e domenica 0
  });
  test('D-210 · LC-5: un mese tutto chiuso e non pagato non entra nella media (1.996,22); LC-6: sotto il minimo → contratto', () => {
    const lug = giorni('2026-07', 19).map(d => t(d, 'M')), set = giorni('2026-09', 20).map(d => t(d, 'M'));
    const ago = giorni('2026-08', 21).flatMap(d => [t(d, 'M'), t(d, 'chiuso')]); // turni segnati, poi tutto chiuso, «Non pagato»
    expect(C.calcolaMese(lavoro(), lug, '2026-07').lordo).toBe(1945.03); expect(C.calcolaMese(lavoro(), set, '2026-09').lordo).toBe(2047.4);
    expect(C.calcolaMese(lavoro(), ago, '2026-08')).toMatchObject({ lordo: 0, T: { giorniLav: 0, nonretr: 168 } });
    expect(stima(lavoro(), '2027-01', [...lug, ...ago, ...set])).toMatchObject({ base: 'media', lordo: 1996.22 });
    const S6 = stima(lavoro(), '2027-01', [...ago, ...set]); expect(S6.base).toBe('contratto'); // LC-6
  });
  test('D-211 · «Altra assenza pagata» sempre pagata (anche con altre:false già salvato); «Assenza non pagata» mai', () => {
    expect(C.assenzaPagata({ assPagate: { altre: false } }, 'retribuita')).toBe(true);
    const T = [t('2026-10-05', 'M'), t('2026-10-06', 'R'), t('2026-10-07', 'N')];
    expect(C.calcolaMese(lavoro({ assPagate: { altre: false } }), T, '2026-10').T).toMatchObject({ giorniLav: 1, giorniPag: 1, nonretr: 8 });
  });
});

async function telefono(browser, tema) {
  const d = await nuovoDispositivo(browser, Object.assign({ drive: new DriveFinto(), ora: '2026-11-30T10:00:00+01:00', telefono: true }, tema ? { contesto: { colorScheme: tema } } : {}));
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && Archivio.avviata); await dopoAvvio(d.page); return d;
}
// lavoro a turni a giornata «lc» con turni di Mattina nei giorni dati; extra = campi del lavoro
async function conLavoro(page, giorniTurno = [], extra = {}) {
  await page.evaluate(([g, x]) => { const l = Stip15.nuovoLavoro('turni'); Object.assign(l, { id: 'lc', nome: 'Troupe Esempio', paga: { tipo: 'giornaliera', importo: '102.37', divisore: 168 }, dal: '2026-01-01', oreGiorno: '8' }, x);
    D().lavori = { lc: l }; D().turni = {}; D().buste = {}; const m = l.tipi.find(y => y.cat === 'lavoro');
    for (const d of g) { const id = uid(); D().turni[id] = { id, lid: 'lc', data: d, tipo: m.id, da: '', a: '', pausa: '', ore: '', nota: '', updatedAt: 1 }; }
    changed(); tab = 'cal'; cur = '2026-10'; render(); }, [giorniTurno, extra]);
}
const voci = page => page.evaluate(() => Object.values(D().turni).filter(x => !x.deleted).map(x => x.data + ':' + (x.tipo === 'chiuso' ? 'chiuso' : D().lavori.lc.tipi.find(y => y.id === x.tipo)?.cat)).sort());
const apriLavoro = page => page.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); tab = 'pro'; render(); document.querySelector('[data-lav="lc"]').click(); });
async function chiusoDalGiorno(page, dal, al) {
  await page.evaluate(d => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); apriGiorno(d); }, dal);
  await page.evaluate(() => document.querySelectorAll('#dayTurni details.cambia34').forEach(d => { d.open = true; })); /* 34: «Cambia questo giorno» */ await page.locator('#dayTurni [data-tuq="lc|chiuso"]').click(); await expect(page.locator('#tuPeriodo')).toBeVisible();
  await page.fill('#tuAl', al); await page.click('#tuSave');
}

test.describe('24c.26 · finestra del lavoro', () => {
  test('D-211 · «🏢 Quando non lavori, ti pagano?»: 4 righe, voci Pagate/Non pagate, una frase sola; altre:false conservato e ignorato', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await conLavoro(page, [], { assPagate: { ferie: false, permessi: true, malattia: true, altre: false } });
    await apriLavoro(page); await expect(page.locator('#lvModal')).toBeVisible();
    const box = page.locator('#lvApBox'); await expect(box.locator('summary')).toHaveText('🏢 Quando non lavori, ti pagano?');
    await expect(box.locator('summary [aria-hidden="true"]')).toHaveText('🏢');
    await box.locator('summary').click();
    await expect(box.locator('.lvap label:not(.lvpct label)')).toHaveText([/^Ferie/, /^Permessi/, /^Malattia/, /^Lavoro chiuso/]);
    await expect(page.locator('#lvAp-altre')).toHaveCount(0);
    expect(await page.locator('#lvAp-ferie option').allTextContents()).toEqual(['Pagate', 'Non pagate']);
    expect(await page.locator('#lvAp-chiuso option').allTextContents()).toEqual(['Pagato', 'Non pagato']);
    await expect(page.locator('#lvApNota')).toHaveText('I giorni non pagati valgono 0 € nella stima. Il saldo di ferie e permessi scende lo stesso.');
    await expect(page.locator('#lvApN-chiuso')).toHaveText('Giorni in cui l’azienda è chiusa o il lavoro è sospeso. Se sei in cassa integrazione, usa il tipo «Cassa integrazione». Scegli «Pagato» solo se te li paga il datore di lavoro.'); // 24c.38 (02 t82 B5)
    expect(await page.evaluate(() => ['ferie', 'permessi', 'malattia', 'chiuso'].map(k => document.getElementById('lvAp-' + k).value))).toEqual(['no', 'si', 'si', 'no']);
    for (const k of ['ferie', 'permessi', 'malattia', 'chiuso']) expect((await page.locator('#lvAp-' + k).boundingBox()).height).toBeGreaterThanOrEqual(44);
    await page.click('#lvSave'); await expect(page.locator('#lvModal')).toBeHidden();
    expect(await page.evaluate(() => D().lavori.lc.assPagate)).toEqual({ altre: false, ferie: false, permessi: true, malattia: true, chiuso: false });
    expect(errori).toEqual([]);
  });
  test('D-206 · «Come ti pagano il TFR?» sotto la tredicesima, frasi di 02; «Ogni mese» salvato e riga nella pagina del lavoro', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await conLavoro(page, giorni('2026-10', 19), { tfrPaga: 'qualcosa' }); // 03 R1: valore sconosciuto = «Alla fine del contratto»
    await apriLavoro(page); await page.locator('#lvModal summary', { hasText: 'Netto e contratto' }).click();
    const sotto = await page.evaluate(() => { const a = document.getElementById('lvMens'), b = document.getElementById('lvTfr'); return !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING); });
    expect(sotto).toBe(true);
    await expect(page.locator('#lvTfr')).toHaveValue('fine');
    expect(await page.locator('#lvTfr option').allTextContents()).toEqual(['Alla fine del contratto', 'Ogni mese in busta', 'Al fondo pensione']); // 24c.36: terza voce (D-227 n. 12)
    await expect(page.locator('#lvTfrNota')).toHaveText('Il TFR non è nella stima dei mesi. Lo ricevi alla fine del contratto.');
    expect((await page.locator('#lvTfr').boundingBox()).height).toBeGreaterThanOrEqual(44);
    await page.selectOption('#lvTfr', 'mese');
    await expect(page.locator('#lvTfrNota')).toHaveText('Ogni mese la stima comprende la quota di TFR che ti pagano in busta, già al netto delle tasse.');
    await page.click('#lvSave'); await expect(page.locator('#lvModal')).toBeHidden();
    expect(await page.evaluate(() => D().lavori.lc.tfrPaga)).toBe('mese');
    const html = await page.evaluate(() => Stip15.cardMese(D().lavori.lc, '2026-10'));
    expect(html).toContain('Comprende il TFR del mese (103,45 €).');
    await page.evaluate(() => { D().lavori.lc.tfrPaga = 'fine'; changed(); });
    expect(await page.evaluate(() => Stip15.cardMese(D().lavori.lc, '2026-10'))).not.toContain('TFR del mese');
    expect(errori).toEqual([]);
  });
  test('D-208 · trattenute: senza buste, dalle buste, «Correggi», «Usa le buste», valore non valido; lavoro vecchio con la cifra la tiene', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await conLavoro(page, [], { modo: 'fisso', paga: { tipo: 'mensile', importo: '1612.43', divisore: 168 }, settimana: { 1: { da: '09:00', a: '17:00', pausa: '' } } });
    const riga = page.locator('#lvTrattRiga'), apriNetto = async () => { await apriLavoro(page); await page.locator('#lvModal summary', { hasText: 'Netto e contratto' }).click(); };
    await apriNetto();
    await expect(riga).toHaveText('Nessuna busta caricata: la stima usa le regole generali.');
    await expect(page.locator('#lvTrattCampo')).toBeHidden(); await expect(page.locator('#lvTrattBuste')).toBeHidden();
    await page.evaluate(() => { for (const [m, n] of [['2026-08', '1301.37'], ['2026-09', '1298.84'], ['2026-10', '1305.12']])
      D().buste['lc|' + m] = { lid: 'lc', mese: m, lordo: '1612.43', netto: n, contribLav: '148.18', imponibilePrev: '1612.43', updatedAt: 1 }; changed(); });
    await apriNetto();
    await expect(riga).toHaveText('Trattenute dalle tue buste: circa 19,3% (ultime 3 buste).');
    expect((await page.locator('#lvTrattCorreggi').boundingBox()).height).toBeGreaterThanOrEqual(44);
    await page.click('#lvTrattCorreggi'); await expect(page.locator('#lvTratt')).toHaveValue(''); // 24c.29: si apre vuoto, la cifra delle buste è l'esempio grigio
    await expect(page.locator('#lvTratt')).toHaveAttribute('placeholder', '19,3');
    await page.fill('#lvTratt', '150'); await page.locator('#lvTratt').blur();
    await expect(page.locator('#lvTrattErr')).toHaveText('Scrivi un numero da 0 a 100.');
    await page.click('#lvSave'); await expect(page.locator('#lvModal')).toBeVisible(); // niente salvato
    await page.fill('#lvTratt', '21.4'); await expect(page.locator('#lvTrattErr')).toBeHidden();
    await expect(riga).toHaveText('Trattenute dalle tue buste: circa 19,3% (ultime 3 buste).'); // 24c.29 (02 t72): a campo aperto resta la riga delle buste
    await page.click('#lvSave'); await expect(page.locator('#lvModal')).toBeHidden();
    expect(await page.evaluate(() => D().lavori.lc.tratt)).toBe('21.4');
    expect(await page.evaluate(() => StipCalc.stimaStipendio(D().lavori.lc, '2026-11', { turni: [], buste: Object.values(D().buste), oggi: '2026-11-30' }).aff.fonte)).toBe('percentuale');
    await apriNetto(); await expect(riga).toHaveText('Trattenute scritte da te: 21,4%'); await expect(page.locator('#lvTrattBuste')).toBeVisible();
    await page.click('#lvTrattBuste'); await expect(riga).toHaveText('Trattenute dalle tue buste: circa 19,3% (ultime 3 buste).');
    await page.click('#lvSave'); expect(await page.evaluate(() => D().lavori.lc.tratt)).toBe('');
    // valore rovinato da Drive: vale vuoto, si vede la riga delle buste
    await page.evaluate(() => { D().lavori.lc.tratt = 'abc'; changed(); }); await apriNetto();
    await expect(riga).toHaveText('Trattenute dalle tue buste: circa 19,3% (ultime 3 buste).');
    expect(errori).toEqual([]);
  });
});

test.describe('24c.26 · lavoro chiuso sopra i turni (D-209)', () => {
  test('sopra i turni: nessuna domanda, i turni restano; calendario con solo 🚧 «Ch»; giorno aperto e Google Calendar; togliendolo il turno torna', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await conLavoro(page, ['2026-10-12', '2026-10-14', '2026-10-16'], { assPagate: { chiuso: true } });
    await chiusoDalGiorno(page, '2026-10-12', '2026-10-18');
    await expect(page.locator('#dlg')).toBeHidden(); await expect(page.locator('#tuModal')).toBeHidden();
    expect(await voci(page)).toEqual([...SETT.map(d => d + ':chiuso'), '2026-10-12:lavoro', '2026-10-14:lavoro', '2026-10-16:lavoro'].sort());
    expect(await page.evaluate(() => StipCalc.calcolaMese(D().lavori.lc, Object.values(D().turni), '2026-10').lordo)).toBe(307.11);
    await page.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); document.body.classList.remove('noscroll'); tab = 'cal'; cur = '2026-10'; render(); });
    for (const d of SETT) await expect(page.locator(`#grid [data-day="${d}"] .ev.tu .tus`)).toHaveText(['Ch']);
    await expect(page.locator('#grid [data-day="2026-10-12"] .ev.tu')).toHaveCount(1); await expect(page.locator('#grid [data-day="2026-10-12"] .ev.tu')).toContainText('Lavoro chiuso'); // nome per il lettore di schermo
    await page.evaluate(() => apriGiorno('2026-10-14'));
    await expect(page.locator('#dayTurni .tuv')).toHaveCount(2);
    await expect(page.locator('#dayTurni .tuv', { hasText: 'Mattina' })).toContainText('Il turno resta segnato, ma quel giorno conta come «Lavoro chiuso».');
    const ev = await page.evaluate(() => { D().gcal = { cfg: { attivo: true, dal: '2026-10-01' } }; return Object.values(GCal.desiderati()).filter(e => e.start?.date?.startsWith('2026-10-1') || e.start?.dateTime?.startsWith('2026-10-1')).map(e => e.summary); });
    expect(ev.filter(s => s.startsWith('Assenza')).length).toBe(7); expect(ev.some(s => /Mattina/.test(s))).toBe(false);
    // tolto il lavoro chiuso del 14, il turno torna
    await page.locator('#dayTurni .tuv').filter({ has: page.locator('b', { hasText: /^🚧 Lavoro chiuso · (non )?pagato$/ }) }).locator('[data-tued]').click();
    await page.click('#tuDel'); if (await page.locator('#dlg').isVisible()) await page.locator('#dlgBtns button').last().click();
    await page.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); document.body.classList.remove('noscroll'); tab = 'cal'; render(); });
    await expect(page.locator('#grid [data-day="2026-10-14"] .ev.tu .tus')).toHaveText(['M']);
    expect(errori).toEqual([]);
  });
  test('con assenze nel periodo: domanda di 02 (singolare e plurale); «Annulla» non salva; «Sostituisci» toglie le ferie e lascia i turni', async ({ browser }) => {
    const { page } = await telefono(browser);
    await conLavoro(page, ['2026-10-12', '2026-10-13']);
    const ferie = async d => page.evaluate(d => { const f = D().lavori.lc.tipi.find(y => y.cat === 'ferie'); const id = uid(); D().turni[id] = { id, lid: 'lc', data: d, tipo: f.id, da: '', a: '', pausa: '', ore: '', nota: '', updatedAt: 1 }; changed(); }, d);
    await ferie('2026-10-15');
    await chiusoDalGiorno(page, '2026-10-12', '2026-10-16');
    await expect(page.locator('#dlgMsg')).toHaveText('Sostituire con «Lavoro chiuso»?In 1 giorno del periodo c’è già un’assenza. La sostituisco con «Lavoro chiuso»?I turni di lavoro di quei giorni restano segnati.'); // riga grigia di 02 t72 §3.1 (24c.29)
    await expect(page.locator('#dlgBtns button', { hasText: 'Sostituisci' })).toHaveClass(/danger/);
    const prima = await voci(page);
    await page.locator('#dlgBtns button', { hasText: 'Annulla' }).click();
    expect(await voci(page)).toEqual(prima); await expect(page.locator('#tuModal')).toBeVisible();
    await ferie('2026-10-16'); await page.click('#tuSave');
    await expect(page.locator('#dlgMsg')).toContainText('In 2 giorni del periodo ci sono già assenze. Le sostituisco con «Lavoro chiuso»?');
    await page.locator('#dlgBtns button', { hasText: 'Sostituisci' }).click(); await expect(page.locator('#tuModal')).toBeHidden();
    expect(await voci(page)).toEqual([...['12', '13', '14', '15', '16'].map(g => `2026-10-${g}:chiuso`), '2026-10-12:lavoro', '2026-10-13:lavoro'].sort());
  });
  test('errori delle date sotto i campi (02 t71 §1.5), nella finestra del giorno e in Nuova attività', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await conLavoro(page);
    await chiusoDalGiorno(page, '2026-10-12', '2026-10-09');
    await expect(page.locator('#tuAlErr')).toHaveText('L’ultimo giorno non può essere prima del primo.'); await expect(page.locator('#tuDalErr')).toBeHidden();
    await page.fill('#tuDal', ''); await page.fill('#tuAl', ''); await page.click('#tuSave');
    await expect(page.locator('#tuDalErr')).toHaveText('Scegli il primo giorno.'); await expect(page.locator('#tuAlErr')).toHaveText('Scegli l’ultimo giorno.');
    await page.fill('#tuDal', '2026-01-01'); await page.fill('#tuAl', '2027-03-01'); await page.click('#tuSave');
    await expect(page.locator('#tuAlErr')).toHaveText('Il periodo può durare al massimo un anno. Scegli un ultimo giorno più vicino.');
    await page.fill('#tuAl', '2026-01-03'); await page.locator('#tuAl').blur(); await expect(page.locator('#tuAlErr')).toBeHidden();
    expect(await voci(page)).toEqual([]);
    await page.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); openEv(['2026-10-30']); });
    await page.locator('[data-cosa="secLav"]').click(); await page.locator('#evLav [data-lt="chiuso"]').click();
    await page.fill('#evLav [data-lk="al"]', '2026-10-20'); await page.click('#evSave');
    await expect(page.locator('#evLav [data-lkerr="al"]')).toHaveText('L’ultimo giorno non può essere prima del primo.');
    await expect(page.locator('#evModal')).toBeVisible(); expect(await voci(page)).toEqual([]);
    expect(errori).toEqual([]);
  });
});

test.describe('24c.26 · busta: competenza «T.F.R.» del mese (D-206, 04 §1.4 T1)', () => {
  test('con la voce letta: tfrMese = la voce; senza: vuoto (resta il calcolo dai totali); il totale del TFR si legge come prima', async ({ browser }) => {
    const { page } = await telefono(browser);
    const con = await leggiAlapagwin(page, { tfrVoce: '134,35' }), senza = await leggiAlapagwin(page);
    expect(con.tfrMese).toBe(134.35); expect(con.tfrTot).toBe(1987.36);
    expect(senza.tfrMese).toBeNull(); expect(senza.tfrTot).toBe(1987.36);
    // una cifra impossibile per un mese (più del lordo ÷ 13,5, ma non più del doppio) non vale: campo vuoto da controllare
    const strana = await leggiAlapagwin(page, { tfrVoce: '234,35' }); expect(strana.tfrMese).toBeNull(); expect(strana.nonLetti).toContain('tfrMese'); expect(strana.tfrFine).toBe(false);
    // 24c.36 (04 §1.6, D-227 n. 15): più del doppio della quota di un mese è il TFR di fine rapporto: solo il sì, nessun importo, nessun dubbio
    const fine = await leggiAlapagwin(page, { tfrVoce: '934,35' }); expect(fine.tfrMese).toBeNull(); expect(fine.nonLetti).not.toContain('tfrMese'); expect(fine.tfrFine).toBe(true);
  });
});
