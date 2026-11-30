// 24c.24 · D-202: «Assenze pagate dal datore di lavoro». Per ogni tipo (ferie, permessi, malattia, altre assenze pagate) una scelta
// Sì/No nel lavoro. «No» = l'assenza vale 0 come «Assenza non pagata»; il turno del giorno resta sostituito (D-110) e il saldo scende lo
// stesso. Campo mancante = «Sì» (lavori già salvati e altri telefoni, D-117); lavori nuovi a giornata = «No».
// Conti in Node con stipcalc.js; finestra del lavoro nel browser. Solo dati inventati (D-089).
const path = require('path');
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');
globalThis.window = globalThis;
for (const f of ['numeri.js', 'stipcalc.js', 'pencalc.js']) require(path.join(__dirname, '..', 'soldirini', f));
const C = globalThis.StipCalc;

const TIPI = [{ id: 'M', nome: 'Mattina', cat: 'lavoro', da: '09:00', a: '17:00', pausa: '', ore: '' }, { id: 'F', nome: 'Ferie', cat: 'ferie', ore: '' },
  { id: 'P', nome: 'Permesso', cat: 'permesso', ore: '' }, { id: 'L', nome: 'Malattia', cat: 'malattia', ore: '' }, { id: 'R', nome: 'Altra pagata', cat: 'retribuita', ore: '' },
  { id: 'N', nome: 'Non pagata', cat: 'nonretr', ore: '' }];
const GIORNO = { tipo: 'giornaliera', importo: '101.37', divisore: 168 }, MESE = { tipo: 'mensile', importo: '1612.43', divisore: 168 }, ORA = { tipo: 'oraria', importo: '9.53', divisore: 168 };
const lavoro = (paga, ap) => Object.assign({ id: 'L1', nome: 'Lavoro di prova', modo: 'turni', paga, magg: {}, nott: { da: '22:00', a: '06:00' }, tipi: TIPI, oreMese: '', oreGiorno: '8',
  dal: '2026-01-01', al: '', tratt: '', ferie: { unita: 'giorni', anno: '26', residuo: '' }, perm: { unita: 'ore', anno: '72' } }, ap === undefined ? {} : { assPagate: ap });
const t = (data, tipo) => ({ id: data + tipo, lid: 'L1', data, tipo, da: '', a: '', pausa: '', ore: '' });
const TUTTI_SI = { ferie: true, permessi: true, malattia: true, altre: true };
// ottobre 2026: un giorno lavorato, un giorno di ferie SU un turno (sostituito, D-110), un giorno di ferie SENZA turno
const OTT = [t('2026-10-05', 'M'), t('2026-10-06', 'M'), t('2026-10-06', 'F'), t('2026-10-07', 'F')];
const cm = (l, T) => C.calcolaMese(l, T, '2026-10');

test.describe('24c.24 · D-202, conti: assenze non pagate dal lavoro', () => {
  test('a giornata, ferie «No»: ferie su un giorno con turno e su un giorno senza turno valgono 0; con «Sì» come oggi', () => {
    const no = cm(lavoro(GIORNO, { ferie: false, permessi: true, malattia: true, altre: true }), OTT);
    expect(no.T).toMatchObject({ giorniLav: 1, giorniPag: 0, pagate: 0, nonretr: 16, ferie: 2 }); expect(no.lordo).toBe(101.37);
    const si = cm(lavoro(GIORNO, TUTTI_SI), OTT);
    expect(si.T).toMatchObject({ giorniLav: 1, giorniPag: 2, pagate: 16, nonretr: 0, ferie: 2 }); expect(si.lordo).toBe(304.11); // 3 × 101,37, come nella 24c.23
    // il turno sostituito resta sostituito anche con «No» (D-110): il 6 non diventa una giornata lavorata
    expect(no.giorni.find(g => g.data === '2026-10-06').min).toBe(0);
  });
  test('ogni tipo ha la sua scelta: permessi, malattia, altre assenze pagate', () => {
    const T = [t('2026-10-05', 'M'), t('2026-10-07', 'P'), t('2026-10-08', 'L'), t('2026-10-09', 'R')];
    const conNo = k => cm(lavoro(GIORNO, Object.assign({}, TUTTI_SI, { [k]: false })), T).T.giorniPag;
    expect(cm(lavoro(GIORNO, TUTTI_SI), T).T.giorniPag).toBe(3);
    expect([conNo('permessi'), conNo('malattia'), conNo('altre'), conNo('ferie')]).toEqual([2, 2, 2, 3]);
    // a ore: le ore dell'assenza non pagata non sono ore pagate
    expect(cm(lavoro(ORA, Object.assign({}, TUTTI_SI, { malattia: false })), T).lordo).toBeCloseTo(cm(lavoro(ORA, TUTTI_SI), T).lordo - 76.24, 2); // 8 × 9,53
  });
  test('paga mensile, malattia «No»: toglie una giornata come l\'assenza non pagata (D-110 punto 3)', () => {
    const l = lavoro(MESE, { ferie: true, permessi: true, malattia: false, altre: true });
    const mal = cm(l, [t('2026-10-05', 'M'), t('2026-10-08', 'L')]), non = cm(lavoro(MESE), [t('2026-10-05', 'M'), t('2026-10-08', 'N')]);
    expect(mal.lordo).toBe(non.lordo); expect(mal.lordo).toBe(1535.65); // 1.612,43 − 8 ore × 1.612,43/168
    expect(cm(lavoro(MESE), [t('2026-10-05', 'M'), t('2026-10-08', 'L')]).lordo).toBe(1612.43); // campo mancante = «Sì»
  });
  test('lavoro già salvato senza il campo: stima uguale al centesimo a «tutti Sì» (e alla 24c.23); valori sconosciuti = «Sì»', () => {
    const T = [...OTT, t('2026-10-08', 'L'), t('2026-10-12', 'M'), t('2026-10-13', 'P')];
    for (const paga of [GIORNO, MESE, ORA]) {
      const s0 = C.stimaStipendio(lavoro(paga), '2026-10', { turni: T, buste: [], oggi: '2026-11-30' });
      const s1 = C.stimaStipendio(lavoro(paga, TUTTI_SI), '2026-10', { turni: T, buste: [], oggi: '2026-11-30' });
      const s2 = C.stimaStipendio(lavoro(paga, { ferie: 'no', permessi: null, malattia: 0 }), '2026-10', { turni: T, buste: [], oggi: '2026-11-30' });
      expect(s0).toEqual(s1); expect(s0).toEqual(s2);
    }
    // valori della 24c.23 (stesso caso, calcolati con lo stipcalc.js di e83d22a)
    expect(C.stimaStipendio(lavoro(GIORNO), '2026-10', { turni: OTT, buste: [], oggi: '2026-11-30' })).toMatchObject({ lordo: 304.11 });
  });
  test('saldo di ferie e permessi: scende anche con «No»', () => {
    const T = [...OTT, t('2026-10-13', 'P')];
    const s = ap => C.saldi(lavoro(GIORNO, ap), T, {}, '2026-10');
    expect(s({ ferie: false, permessi: false, malattia: false, altre: false })).toEqual(s(TUTTI_SI));
    expect(s({ ferie: false, permessi: false, malattia: false, altre: false })).toMatchObject({ ferie: { saldo: 24 }, rol: { saldo: 64 } }); // 26 − 2 giorni, 72 − 8 ore
  });
  test('media dei mesi con turni (D-189): i mesi con ferie «No» contano con le ferie a 0', () => {
    const T = [t('2026-08-03', 'M'), t('2026-08-04', 'F'), t('2026-08-05', 'F'), t('2026-09-07', 'M'), t('2026-09-08', 'F')];
    const b = ap => C.stimaStipendio(lavoro(GIORNO, ap), '2027-01', { turni: T, buste: [], oggi: '2026-11-30' });
    expect(b(TUTTI_SI)).toMatchObject({ lordo: 253.43, base: 'media' }); // (3 + 2) × 101,37 / 2
    expect(b({ ferie: false })).toMatchObject({ lordo: 101.37, base: 'media' }); // (1 + 1) × 101,37 / 2
  });
});

async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: '2026-11-30T10:00:00+01:00', telefono: true }); await accedi(d.page);
  await d.page.waitForFunction(() => window.Stip15 && Archivio.avviata); await dopoAvvio(d.page); return d;
}
const apriLg = page => page.evaluate(() => { tab = 'pro'; render(); document.querySelector('[data-lav="lg"]').click(); });
const valori = page => page.evaluate(() => ['ferie', 'permessi', 'malattia', 'altre'].map(k => document.getElementById('lvAp-' + k).value));

test.describe('24c.24 · D-202, finestra del lavoro: «Assenze pagate dal datore di lavoro»', () => {
  test('sezione, testi, menu da 44 px; lavoro NUOVO: a giornata «No», a mese o a ore «Sì»; dopo un tocco la scelta resta', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => { tab = 'pro'; render(); document.getElementById('lavNew').click(); });
    await page.locator('.dlg button', { hasText: 'A turni' }).click();
    await expect(page.locator('#lvModal')).toBeVisible();
    const box = page.locator('#lvApBox');
    await expect(box.locator('summary')).toHaveText('Assenze pagate dal datore di lavoro');
    expect(await box.getAttribute('open')).toBeNull(); // chiusa a ogni apertura (D-010)
    await box.locator('summary').click();
    await expect(box.locator('label')).toHaveText([/^Ferie/, /^Permessi/, /^Malattia/, /^Altre assenze pagate/, /^Lavoro chiuso/]);
    expect(await page.locator('#lvAp-chiuso').inputValue()).toBe('no'); // D-203
    await expect(box.locator('.fbody > p')).toHaveText('Con «No» quei giorni non entrano nella stima dello stipendio, come un’assenza non pagata. Il saldo di ferie e permessi scende lo stesso.');
    await expect(page.locator('#lvApN-ferie')).toHaveText('Un giorno di ferie è pagato come un giorno di lavoro.');
    for (const k of ['ferie', 'permessi', 'malattia', 'altre', 'chiuso']) expect((await page.locator('#lvAp-' + k).boundingBox()).height).toBeGreaterThanOrEqual(44);
    await page.selectOption('#lvAp-chiuso', 'si'); await page.selectOption('#lvAp-chiuso', 'no'); // toccare «Lavoro chiuso» non ferma le altre
    await page.locator('#lvPagaBox summary').click();
    await page.selectOption('#lvPagaTipo', 'giornaliera'); expect(await valori(page)).toEqual(['no', 'no', 'no', 'no']);
    await page.selectOption('#lvPagaTipo', 'mensile'); expect(await valori(page)).toEqual(['si', 'si', 'si', 'si']);
    await page.selectOption('#lvPagaTipo', 'giornaliera'); await page.selectOption('#lvAp-malattia', 'si');
    await page.selectOption('#lvPagaTipo', 'oraria'); expect(await valori(page)).toEqual(['no', 'no', 'si', 'no']); // toccata: non segue più la paga
    await page.fill('#lvNome', 'Troupe Esempio'); await page.fill('#lvPaga', '9.53'); await page.click('#lvSave');
    await expect(page.locator('#lvModal')).toBeHidden();
    expect(await page.evaluate(() => Object.values(D().lavori).find(l => l.nome === 'Troupe Esempio').assPagate)).toEqual({ ferie: false, permessi: false, malattia: true, altre: false, chiuso: false });
    expect(errori).toEqual([]);
  });
  test('lavoro GIÀ SALVATO a giornata senza il campo: tutto «Sì» e nessun cambiamento finché non lo tocchi (D-117); la scheda del mese con «No»', async ({ browser }) => {
    const { page } = await telefono(browser);
    await page.evaluate(() => { const l = Stip15.nuovoLavoro('turni'); l.id = 'lg'; l.nome = 'Lavoro Esempio'; l.paga = { tipo: 'giornaliera', importo: '101.37', divisore: 168 }; l.dal = '2026-01-01';
      l.oreGiorno = '8'; delete l.assPagate; const tf = l.tipi.find(x => x.cat === 'ferie'), tl = l.tipi.find(x => x.cat === 'lavoro');
      D().lavori = { lg: l }; D().turni = {}; for (const [d, tp] of [['2026-10-05', tl], ['2026-10-06', tf], ['2026-10-07', tf]]) { const id = uid(); D().turni[id] = { id, lid: 'lg', data: d, tipo: tp.id, da: '', a: '', pausa: '', ore: '', nota: '', updatedAt: 1 }; }
      changed(); tab = 'pro'; render(); });
    const lordo = () => page.evaluate(() => StipCalc.calcolaMese(D().lavori.lg, Object.values(D().turni), '2026-10').lordo);
    const prima = await lordo();
    await apriLg(page); await expect(page.locator('#lvModal')).toBeVisible();
    expect(await valori(page)).toEqual(['si', 'si', 'si', 'si']); expect(await page.locator('#lvAp-chiuso').inputValue()).toBe('no'); // D-203: «No» anche nei lavori già salvati
    await page.locator('#lvPagaBox summary').click(); await page.selectOption('#lvPagaTipo', 'giornaliera'); expect(await valori(page)).toEqual(['si', 'si', 'si', 'si']); // non è nuovo: non cambia da solo
    await page.click('#lvSave'); await expect(page.locator('#lvModal')).toBeHidden();
    expect(await lordo()).toBe(prima); // salvato com'era: nessun cambiamento nei conti
    await apriLg(page); await page.locator('#lvApBox summary').click(); await page.selectOption('#lvAp-ferie', 'no'); await page.click('#lvSave');
    expect(await lordo()).toBe(Math.round((prima - 2 * 101.37) * 100) / 100);
    // pagina del lavoro: le ore delle ferie non pagate si vedono come «ore non pagate»; i giorni di ferie restano
    const html = await page.evaluate(() => Stip15.cardMese(D().lavori.lg, '2026-10'));
    expect(html).toContain('2 giorni di ferie'); expect(html).toContain('16 ore non pagate');
  });
});

// ================= D-203: «Lavoro chiuso» =================
const SETT = ['12', '13', '14', '15', '16'].map(d => '2026-10-' + d); // da lunedì 12 a venerdì 16 ottobre 2026
test.describe('24c.24 · D-203, conti: «Lavoro chiuso»', () => {
  test('periodo di 5 giorni a giornata: con «No» vale 0 e il saldo ferie non cambia; con «Sì» 5 giornate pagate', () => {
    const T = [t('2026-10-05', 'M'), ...SETT.map(d => t(d, 'chiuso'))];
    for (const ap of [undefined, TUTTI_SI, { chiuso: false }]) { // campo mancante, lavoro con le quattro scelte ma senza la quinta, «No» scritto
      const x = cm(lavoro(GIORNO, ap), T);
      expect(x.T).toMatchObject({ giorniLav: 1, giorniPag: 0, pagate: 0, nonretr: 40, chiuso: 5 }); expect(x.lordo).toBe(101.37);
    }
    const si = cm(lavoro(GIORNO, { chiuso: true }), T);
    expect(si.T).toMatchObject({ giorniLav: 1, giorniPag: 5, pagate: 40, nonretr: 0, chiuso: 5 }); expect(si.lordo).toBe(608.22); // 6 × 101,37
    for (const ap of [undefined, { chiuso: true }]) expect(C.saldi(lavoro(GIORNO, ap), T, {}, '2026-10')).toMatchObject({ ferie: { saldo: 26 }, rol: { saldo: 72 } });
    expect(C.CAT.chiuso).toBe('Lavoro chiuso'); expect(C.tipoDi(lavoro(GIORNO), 'chiuso')).toMatchObject({ cat: 'chiuso', nome: 'Lavoro chiuso' });
  });
  test('il turno di un giorno chiuso non conta (D-110); a orario fisso sostituisce l\'orario abituale; a paga mensile «No» toglie le ore', () => {
    const T = [t('2026-10-12', 'M'), t('2026-10-12', 'chiuso'), t('2026-10-13', 'M')];
    expect(cm(lavoro(GIORNO), T).T).toMatchObject({ giorniLav: 1, giorniPag: 0 });
    const fisso = Object.assign(lavoro(MESE), { modo: 'fisso', settimana: { 1: { da: '09:00', a: '17:00', pausa: '' }, 2: { da: '09:00', a: '17:00', pausa: '' } } });
    const f = cm(fisso, [t('2026-10-12', 'chiuso')]);
    expect(f.giorni.find(g => g.data === '2026-10-12').voci.some(v => v.implicito)).toBe(false);
    expect(f.lordo).toBe(1535.65); // 1.612,43 − 8 ore × 1.612,43/168
  });
  test('periodo a cavallo di due mesi: ogni mese conta i suoi giorni', () => {
    const T = ['2026-10-29', '2026-10-30', '2026-10-31', '2026-11-01', '2026-11-02'].map(d => t(d, 'chiuso'));
    const l = lavoro(GIORNO, { chiuso: true });
    expect([C.calcolaMese(l, T, '2026-10').T.chiuso, C.calcolaMese(l, T, '2026-11').T.chiuso]).toEqual([3, 2]);
    expect([C.calcolaMese(l, T, '2026-10').lordo, C.calcolaMese(l, T, '2026-11').lordo]).toEqual([304.11, 202.74]);
  });
});

async function conLavoro(browser, extra) {
  const d = await telefono(browser); const { page } = d;
  await page.evaluate(x => { const l = Stip15.nuovoLavoro('turni'); l.id = 'lc'; l.nome = 'Lavoro Esempio'; l.paga = { tipo: 'giornaliera', importo: '101.37', divisore: 168 }; l.dal = '2026-01-01'; l.oreGiorno = '8';
    D().lavori = { lc: l }; D().turni = {}; const m = l.tipi.find(y => y.cat === 'lavoro');
    for (const g of x || []) { const id = uid(); D().turni[id] = { id, lid: 'lc', data: g, tipo: m.id, da: '', a: '', pausa: '', ore: '', nota: '', updatedAt: 1 }; }
    changed(); tab = 'cal'; render(); }, extra);
  return d;
}
const voci = page => page.evaluate(() => Object.values(D().turni).filter(x => !x.deleted).map(x => x.data + ':' + (x.tipo === 'chiuso' ? 'chiuso' : 'turno')).sort());
async function periodoDalGiorno(page, dal, al) {
  await page.evaluate(d => apriGiorno(d), dal);
  await page.locator('#dayTurni [data-tuq="lc|chiuso"]').click();
  await expect(page.locator('#tuModal')).toBeVisible(); await expect(page.locator('#tuPeriodo')).toBeVisible();
  await expect(page.locator('#tuDal')).toHaveValue(dal); await page.fill('#tuAl', al);
  await page.click('#tuSave');
}

test.describe('24c.24 · D-203, finestra del giorno, Nuova attività e calendario', () => {
  test('dalla finestra del giorno: 5 giorni con una sola operazione, sigla in ogni giorno del calendario, Google Calendar «Assenza · lavoro»', async ({ browser }) => {
    const { page, errori } = await conLavoro(browser);
    await periodoDalGiorno(page, '2026-10-12', '2026-10-16');
    await expect(page.locator('#tuModal')).toBeHidden();
    expect(await voci(page)).toEqual(SETT.map(d => d + ':chiuso'));
    await page.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); document.body.classList.remove('noscroll'); cur = '2026-10'; tab = 'cal'; render(); });
    for (const d of SETT) await expect(page.locator(`#grid [data-day="${d}"] .ev.tu .tus`)).toHaveText('Ch');
    await expect(page.locator('#grid [data-day="2026-10-17"] .ev.tu')).toHaveCount(0);
    const ev = await page.evaluate(() => { D().gcal = { cfg: { attivo: true, dal: '2026-10-01' } }; return Object.values(GCal.desiderati()).map(e => e.summary); });
    expect(ev.filter(x => x.startsWith('Assenza'))).toEqual(SETT.map(() => 'Assenza · Lavoro Esempio'));
    expect(errori).toEqual([]);
  });
  test('periodo sopra turni già segnati: chiede se sostituirli; con «Annulla» resta tutto, con «Sostituisci» i turni vanno via', async ({ browser }) => {
    const { page } = await conLavoro(browser, ['2026-10-13', '2026-10-14', '2026-10-20']);
    const prima = await voci(page);
    await periodoDalGiorno(page, '2026-10-12', '2026-10-16');
    await expect(page.locator('#dlg')).toBeVisible();
    await expect(page.locator('#dlgMsg')).toHaveText('In 2 giorni del periodo ci sono già turni o assenze. Li sostituisco con «Lavoro chiuso»?');
    await page.locator('#dlgBtns button', { hasText: 'Annulla' }).click();
    expect(await voci(page)).toEqual(prima); await expect(page.locator('#tuModal')).toBeVisible();
    await page.click('#tuSave'); await page.locator('#dlgBtns button', { hasText: 'Sostituisci' }).click();
    await expect(page.locator('#tuModal')).toBeHidden();
    expect(await voci(page)).toEqual([...SETT.map(d => d + ':chiuso'), '2026-10-20:turno']);
  });
  test('da Nuova attività con «Dal–Al» a cavallo di due mesi; poi si cancella un giorno solo', async ({ browser }) => {
    const { page, errori } = await conLavoro(browser);
    await page.evaluate(() => openEv(['2026-10-30']));
    await page.locator('#secLav > summary').click();
    await page.locator('#evLav [data-lt="chiuso"]').click();
    await expect(page.locator('#evLav [data-lk="dal"]')).toHaveValue('2026-10-30');
    await expect(page.locator('#evLav')).toContainText('Non scala ferie né permessi.');
    await expect(page.locator('#evLav [data-lk="ore"]')).toHaveCount(0);
    await page.fill('#evLav [data-lk="al"]', '2026-11-02');
    await page.click('#evSave');
    await expect(page.locator('#evModal')).toBeHidden();
    const P = ['2026-10-30', '2026-10-31', '2026-11-01', '2026-11-02'];
    expect(await voci(page)).toEqual(P.map(d => d + ':chiuso'));
    // un giorno solo: si apre, si modifica o si toglie da solo
    await page.evaluate(() => apriGiorno('2026-10-31'));
    await page.locator('#dayTurni [data-tued]').first().click();
    await expect(page.locator('#tuModal')).toBeVisible(); await expect(page.locator('#tuPeriodo')).toBeHidden();
    await page.click('#tuDel');
    if (await page.locator('#dlg').isVisible()) await page.locator('#dlgBtns button').last().click();
    await expect.poll(() => voci(page)).toEqual(['2026-10-30:chiuso', '2026-11-01:chiuso', '2026-11-02:chiuso']);
    expect(errori).toEqual([]);
  });
  test('«Al» prima di «Dal»: avviso e niente salvato', async ({ browser }) => {
    const { page } = await conLavoro(browser);
    await periodoDalGiorno(page, '2026-10-12', '2026-10-09');
    await expect(page.locator('#tuModal')).toBeVisible();
    expect(await voci(page)).toEqual([]);
  });
});
