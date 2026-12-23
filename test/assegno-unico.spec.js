// Voce 4 · Assegno unico dentro Entrate extra (ok di Ste del 23/12/2026; piano consegne/assegno-unico-piano-2026-12-22.md,
// testi fiscali di 04 in consegne/04-conferme-voce4-assegno-unico.md). Solo dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { SITO } = require('./helpers/google-finto');
const { DriveFinto, nuovoDispositivo, dopoAvvio, accedi, accediEsistente, sincronizza } = require('./helpers/app');

const OGGI = '2026-12-21T10:00:00+01:00';
const leggi = f => fs.readFileSync(path.join(SITO, f), 'utf8');
const calc = (f, k) => { const ctx = { window: {} }; vm.runInNewContext(leggi(f), ctx); return ctx.window[k]; };
const j = x => JSON.parse(JSON.stringify(x));
async function telefono(browser, { ora = OGGI, largo = 390, tema = 'light', drive = new DriveFinto() } = {}) {
  const d = await nuovoDispositivo(browser, { drive, ora, contesto: { viewport: { width: largo, height: 844 }, colorScheme: tema, reducedMotion: 'reduce' } });
  await d.page.waitForFunction(() => window.Assegno && window.Archivio && Archivio.avviata && window.ScenaArg);
  return d;
}
const metti = (page, { importi = [{ dal: '2026-10', imp: 230 }], al, extra = { e1: { id: 'e1', data: '2026-12-03', importo: 40, tipo: 'regalo', nota: '', updatedAt: 1 } }, mese = '2026-12' } = {}) =>
  page.evaluate(([importi, al, extra, mese]) => { D().entrateFisse = { assegno: { id: 'assegno', tipo: 'assegno', importi, ...(al ? { al } : {}), created: 1, updatedAt: 1 } };
    D().entrateExtra = extra; changed(); cur = mese; rieMode = 'mese'; vaiA('ext'); render(); }, [importi, al, extra, mese]);
const conti = (page, ym) => page.evaluate(ym => { const c = contiMese(ym); return [c.ext, c.rimanenti]; }, ym);

test.describe('assegnocalc.js (funzioni pure)', () => {
  const A = calc('assegnocalc.js', 'AssegnoCalc');
  const v = (importi, al) => A.voci({ assegno: { id: 'assegno', tipo: 'assegno', importi, al } })[0];

  test('si carica in Node da solo, senza pagina, dati o orologio', () => {
    const s = leggi('assegnocalc.js').split('\n').filter(r => !/^\s*\/\//.test(r)).join('\n');
    for (const x of [/\bD\(\)/, /\bdocument\b/, /\blocalStorage\b/, /\bfetch\(/, /\btoday\(\)/, /new Date\(\)/, /Date\.now\(\)/, /\$\(/]) expect(s).not.toMatch(x);
  });

  test('casi 2 e 3 di 04: 230 fino a febbraio, 245 da marzo = 2.910 nel 2027; con fine ad agosto 1.930', () => {
    const anno = x => { let t = 0; for (let m = 1; m <= 12; m++) t += A.atteso(x, `2027-${String(m).padStart(2, '0')}`, [], '2027-12') || 0; return t; };
    const L = [{ dal: '2027-03', imp: 245 }, { dal: '2026-10', imp: 230 }];
    expect(anno(v(L))).toBe(2910);
    expect(anno(v(L, '2027-08'))).toBe(1930);
    expect(A.atteso(v(L, '2027-08'), '2027-09', [], '2027-12')).toBe(null);
  });

  test('in arrivo: non prima dell’inizio, non nel futuro, non se è già arrivato', () => {
    const x = v([{ dal: '2026-10', imp: 230 }]), E = (id, tipo, mese) => [{ id, tipo, mese, data: mese + '-20', importo: 230 }];
    expect(A.atteso(x, '2026-09', [], '2026-12')).toBe(null);
    expect(A.atteso(x, '2027-01', [], '2026-12')).toBe(null);
    expect(A.atteso(x, '2026-12', [], '2026-12')).toBe(230);
    expect(A.atteso(x, '2026-12', E('assegno-2026-12', 'altro', '2026-12'), '2026-12')).toBe(null); // salvato da una versione vecchia come «Altro»
    expect(A.atteso(x, '2026-12', E('abc', 'assegno', '2026-12'), '2026-12')).toBe(null);
    expect(A.atteso(x, '2026-12', E('abc', 'regalo', '2026-12'), '2026-12')).toBe(230);
    expect(A.atteso(x, '2026-12', E('assegno-2026-11', 'assegno', '2026-12'), '2026-12')).toBe(230); // novembre arrivato a dicembre non copre dicembre
  });

  test('nuovo importo: i mesi prima restano; dopo una fine i mesi in mezzo restano vuoti; i campi sconosciuti restano', () => {
    const x = { id: 'assegno', tipo: 'assegno', importi: [{ dal: '2026-10', imp: 230 }, { dal: '2027-03', imp: 245 }], altro: 7, created: 1 };
    expect(j(A.conImporto(x, '2027-01', 240, 9))).toEqual({ id: 'assegno', tipo: 'assegno', importi: [{ dal: '2026-10', imp: 230 }, { dal: '2027-01', imp: 240 }], altro: 7, created: 1, updatedAt: 9 });
    const y = A.conImporto({ ...x, al: '2027-08' }, '2028-01', 200, 9), w = v(y.importi, y.al);
    expect(['2027-08', '2027-09', '2027-12', '2028-01'].map(m => A.atteso(w, m, [], '2028-12'))).toEqual([245, null, null, 200]);
    expect(j(A.conImporto({ id: 'assegno', deleted: true }, '2026-12', 100, 9))).toEqual({ id: 'assegno', tipo: 'assegno', created: 9, importi: [{ dal: '2026-12', imp: 100 }], updatedAt: 9 });
  });

  test('dati non fidati: voci rovinate saltate; un solo assegno; altri tipi con il loro id', () => {
    expect(A.voci(null)).toHaveLength(0);
    expect(A.voci({ a: null, b: { tipo: 'assegno', importi: [{ dal: '2026-10', imp: 1 }] }, assegno: { tipo: 'assegno', importi: [{ dal: '2026-13', imp: 1 }, { dal: '2026-10', imp: 'x' }, { dal: '2026-10', imp: -3 }] } })).toHaveLength(0);
    const m = A.voci({ m1: { tipo: 'mantenimento', importi: [{ dal: '2026-10', imp: 300 }] } })[0];
    expect(A.idMese(m, '2026-12')).toBe('mantenimento-m1-2026-12');
    expect(A.dataArrivo('2026-12', '2026-12-21')).toBe('2026-12-21');
    expect(A.dataArrivo('2028-02', '2028-04-01')).toBe('2028-02-29');
  });

  test('banca: stesso importo → assegno proposto; già segnato → «no»; importo diverso → entrata extra', () => {
    const B = calc('entratabancacalc.js', 'EntrataBancaCalc');
    const a = { key: 'ass|2026-12', tipo: 'ass', nome: 'INPS', imp: 230, ym: '2026-12', mp: '2026-12', ent: null };
    const pen = { key: 'pen|2026-12', tipo: 'pen', nome: 'Pensione', imp: 228, ym: '2026-12', ent: null };
    expect(B.proponi({ imp: 230, data: '2026-12-19', chi: 'INPS' }, [a, pen], [])).toMatchObject({ scelta: 'extra', tipo: 'assegno', key: 'ass|2026-12' });
    expect(B.proponi({ imp: 229, data: '2026-12-19', chi: 'INPS' }, [a, pen], [])).toMatchObject({ scelta: 'stip', key: 'pen|2026-12' });
    expect(B.proponi({ imp: 229, data: '2026-12-19', chi: '' }, [a], [])).toMatchObject({ scelta: 'extra', key: null });
    expect(B.proponi({ imp: 230, data: '2026-12-19', chi: '' }, [{ ...a, ent: { data: '2026-12-18', importo: 230 } }], [])).toMatchObject({ scelta: 'no', gia: { key: 'ass|2026-12' } });
  });
});

test.describe('Assegno unico nella pagina', () => {
  test('da «Nuova attività»: si salva ogni mese, resta in arrivo; «È entrato» lo conta (caso 1)', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => { D().entrateExtra = { e1: { id: 'e1', data: '2026-12-03', importo: 40, tipo: 'regalo', nota: '', updatedAt: 1 } }; changed(); cur = '2026-12'; vaiA('ext'); });
    const [ext0, rim0] = await conti(page, '2026-12'); expect(ext0).toBe(40);
    await page.click('#extNuovo');
    await expect(page.locator('#evExMeseL')).toBeHidden();
    await page.click('#evExTipi [data-ext=assegno]');
    await expect(page.locator('#evExIntro')).toHaveText('L’importo che l’INPS versa a te. Lo vedi sul sito dell’INPS o nel bonifico.');
    await expect(page.locator('#evExTasse')).toHaveText('Non è tassato e non va nel 730. Sostituisce le detrazioni per i figli sotto i 21 anni.');
    await expect(page.locator('#evExNotaL')).toBeHidden();
    await expect(page.locator('#evExMese')).toBeChecked();
    await page.fill('#evExImp', '230');
    await page.click('#evSave');
    await expect(page.locator('#toast')).toHaveText('Salvato: assegno unico, in arrivo.');
    expect(await page.evaluate(() => D().entrateFisse.assegno.importi)).toEqual([{ dal: '2026-12', imp: 230 }]);
    expect(await conti(page, '2026-12')).toEqual([40, rim0]); // in arrivo non conta (D-009)
    await page.evaluate(() => { vaiA('rie'); });
    await expect(page.locator('#heroDet [data-vai="ext"]').first()).toContainText('230,00\u00a0€ in arrivo');
    await page.evaluate(() => { vaiA('ext'); });
    const s = page.locator('#rieAssegno');
    await expect(s.locator('.ir')).toContainText('In arrivo a dicembre');
    await expect(s.locator('.ir small')).toHaveText('Conta quando è entrato');
    await s.getByRole('button', { name: /è entrato/ }).click();
    await expect(page.locator('#toast')).toHaveText('✓ Assegno unico entrato.');
    await expect(s.locator('.ir')).toContainText('Entrato il 21 dicembre');
    expect(await conti(page, '2026-12')).toEqual([270, Math.round((rim0 + 230) * 100) / 100]);
    expect(await page.evaluate(() => { const x = D().entrateExtra['assegno-2026-12']; return [x.data, x.importo, x.tipo]; })).toEqual(['2026-12-21', 230, 'assegno']);
    await expect(page.locator('#rieExtra')).toContainText('👶 Assegno unico');
    expect(errori).toEqual([]);
  });

  test('senza «Arriva ogni mese» è un’entrata sola; con un assegno già scritto l’interruttore parte spento e copre il mese in arrivo', async ({ browser }) => {
    const { page } = await telefono(browser);
    const nuova = async imp => { await page.evaluate(() => { cur = '2026-12'; vaiA('ext'); }); await page.click('#extNuovo'); await page.click('#evExTipi [data-ext=assegno]'); await page.fill('#evExImp', imp); };
    await nuova('100'); await page.locator('#evExMese').uncheck(); await page.click('#evSave');
    expect(await page.evaluate(() => [Object.values(D().entrateExtra).map(x => [x.tipo, x.importo]), D().entrateFisse || null])).toEqual([[['assegno', 100]], null]);
    await metti(page, { extra: {} });
    await nuova('235'); await expect(page.locator('#evExMese')).not.toBeChecked(); await page.click('#evSave');
    expect(await page.evaluate(() => Object.keys(D().entrateExtra))).toEqual(['assegno-2026-12']);
    await expect(page.locator('#rieAssegno #auEn')).toHaveCount(0);
  });

  test('foglio: importo nuovo da un mese, fine, errori, eliminazione; i mesi entrati restano', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { ora: '2027-03-10T10:00:00+01:00' });
    await metti(page, { mese: '2027-03' });
    const s = page.locator('#rieAssegno');
    await expect(s).toContainText('Da marzo l’importo segue l’ISEE nuovo: controlla se è cambiato.');
    await expect(s.locator('.auOgni small')).toHaveText('da ottobre 2026');
    await s.getByRole('button', { name: 'Cambia l’importo ›' }).click();
    await expect(page.locator('#auImp')).toHaveValue('230');
    await expect(page.locator('#auDal')).toHaveValue('2027-03');
    await page.fill('#auImp', ''); await page.click('#auOk');
    await expect(page.locator('#auErr')).toHaveText('Scrivi l’importo.');
    await page.fill('#auImp', '245'); await page.click('#auOk');
    await expect(page.locator('#auModal')).toBeHidden();
    await expect(s).not.toContainText('ISEE'); await expect(s).toContainText('In arrivo a marzo'); await expect(s.locator('.ir .imp')).toHaveText('245,00\u00a0€');
    await page.evaluate(() => { cur = '2027-02'; render(); }); await expect(s.locator('.ir .imp')).toHaveText('230,00\u00a0€');
    // un mese passato: conta nel suo mese
    await page.click('#auEn'); expect(await page.evaluate(() => D().entrateExtra['assegno-2027-02'].data)).toBe('2027-02-28');
    // aprire da febbraio e scrivere solo la fine non tocca l'importo di marzo
    await page.click('.auOgni'); await page.click('#auFine'); await page.fill('#auAl', '2026-08'); await page.click('#auOk');
    await expect(page.locator('#auErr')).toHaveText('Scegli un ultimo mese da ottobre 2026 in poi.');
    await page.fill('#auAl', '2027-08'); await page.click('#auOk');
    expect(await page.evaluate(() => { const x = D().entrateFisse.assegno; return [x.importi, x.al]; })).toEqual([[{ dal: '2026-10', imp: 230 }, { dal: '2027-03', imp: 245 }], '2027-08']);
    await expect(s.locator('.auOgni small')).toHaveText('fino ad agosto 2027');
    await page.click('.auOgni'); await page.click('#auDel'); await page.locator('#dlgBtns button', { hasText: 'Elimina' }).click();
    await expect(s).toBeEmpty();
    expect(await page.evaluate(() => [D().entrateFisse.assegno.deleted, 'importi' in D().entrateFisse.assegno, !!D().entrateExtra['assegno-2027-02'].deleted])).toEqual([true, false, false]);
    expect(errori).toEqual([]);
  });

  test('«Modifica»: eliminato torna in arrivo; cambiato in Regalo cambia id e il mese torna in arrivo', async ({ browser }) => {
    const { page } = await telefono(browser);
    await metti(page); await page.click('#auEn');
    await page.click('#rieExtra [data-xe="assegno-2026-12"]'); await page.click('#xeDel'); await page.locator('#dlgBtns button', { hasText: 'Elimina' }).click();
    await expect(page.locator('#auEn')).toBeVisible(); await page.click('#auEn');
    await page.click('#rieExtra [data-xe="assegno-2026-12"]'); await page.click('#xeTipi [data-xt=regalo]'); await page.click('#xeOk');
    await expect(page.locator('#auEn')).toBeVisible();
    expect(await page.evaluate(() => Object.values(D().entrateExtra).filter(x => !x.deleted).map(x => [x.tipo, x.importo, /^assegno-/.test(x.id)]))).toEqual([['regalo', 40, false], ['regalo', 230, false]]);
    // stesso importo già nel mese: chiede prima di segnarlo
    await page.click('#auEn'); await expect(page.locator('#dlgMsg')).toContainText('Dicembre 2026 ha già un’entrata extra di 230,00');
    await page.locator('#dlgBtns button', { hasText: 'Annulla' }).click(); await expect(page.locator('#auEn')).toBeVisible();
  });

  test('notifica della banca con lo stesso importo: proposta «Assegno unico», segna il mese', async ({ browser }) => {
    const { page } = await telefono(browser);
    await metti(page);
    await page.evaluate(() => EntrateExtra.daNotifica({ imp: 230, data: '2026-12-19', chi: 'INPS' }, () => { window.__ok = 1; }));
    await expect(page.locator('#xeProp')).toHaveText('Sembra l’assegno unico di dicembre 2026.');
    await expect(page.locator('#xeSStip')).toBeHidden();
    await expect(page.locator('#xeTipi [data-xt=assegno]')).toHaveAttribute('aria-pressed', 'true');
    await page.click('#xeOk');
    // novembre non è mai stato segnato: il mese proposto è quello della notifica
    expect(await page.evaluate(() => [D().entrateExtra['assegno-2026-12'].data, D().entrateExtra['assegno-2026-11'] || null, window.__ok])).toEqual(['2026-12-19', null, 1]);
    await page.evaluate(() => EntrateExtra.daNotifica({ imp: 230, data: '2026-12-20', chi: 'INPS' }, () => {}));
    await expect(page.locator('#xeProp')).toContainText('Già segnato come entrato il 19/12/2026: Assegno unico (dicembre 2026).');
  });

  test('il 730 e «Da mettere da parte» sono identici con e senza assegno (caso 4)', async ({ browser }) => {
    const { page } = await telefono(browser);
    const r = await page.evaluate(() => { const l = Stip15.nuovoLavoro('fisso'); l.id = 'lx'; l.nome = 'Ditta Esempio'; l.dal = '2026-01-01'; l.paga = { tipo: 'mensile', importo: '1800', divisore: 168 };
      D().lavori = { lx: l }; D().entrateExtra = {}; changed(); const f = () => JSON.stringify([StipCalc.stima730(raccolta730('2026').dati), stimaTasse('2026').daParte]);
      const a = f(); D().entrateFisse = { assegno: { id: 'assegno', tipo: 'assegno', importi: [{ dal: '2026-01', imp: 230 }], updatedAt: 1 } };
      D().entrateExtra = { 'assegno-2026-12': { id: 'assegno-2026-12', data: '2026-12-20', importo: 230, tipo: 'assegno', updatedAt: 1 } }; changed(); return [a === f(), a.length > 200]; });
    expect(r).toEqual([true, true]);
  });

  test('copia di sicurezza e unione: la raccolta resta; vince la modifica più recente; «Elimina i dati di un mese» fa tornare il mese in arrivo', async ({ browser }) => {
    const { page } = await telefono(browser);
    await metti(page); await page.click('#auEn');
    const r = await page.evaluate(() => { const d = JSON.parse(JSON.stringify(D())), p = Copia.pulisci(d);
      const x = n => ({ entrateFisse: { assegno: { id: 'assegno', tipo: 'assegno', importi: [{ dal: '2026-10', imp: n }], updatedAt: n } } });
      const vuoto = CopiaCalc.conCancellate({ entrateFisse: {} }, d, 9);
      return [p.entrateFisse.assegno.importi, p.entrateExtra['assegno-2026-12'].importo, mergeData(x(5), x(7)).entrateFisse.assegno.updatedAt, mergeData(x(7), {}).entrateFisse.assegno.updatedAt, vuoto.entrateFisse.assegno.deleted]; });
    expect(r).toEqual([[{ dal: '2026-10', imp: 230 }], 230, 7, 7, true]);
    await page.evaluate(() => { const e = D().entrateExtra['assegno-2026-12']; D().entrateExtra['assegno-2026-12'] = { id: e.id, data: e.data, deleted: true, updatedAt: Date.now() }; changed(); render(); }); // come eliminamese.js
    await expect(page.locator('#auEn')).toBeVisible();
  });

  test('ripristino di una copia non fidata (AU-1 di 03): solo i campi conosciuti, importi veri, al massimo 120; l’informativa lo nomina', async ({ browser }) => {
    const { page } = await telefono(browser);
    const r = await page.evaluate(() => {
      const P = EF => CopiaCalc.pulisci({ entrateFisse: EF }, 1000, emptyData).entrateFisse, i = { dal: '2026-10', imp: 230 };
      const tanti = Array.from({ length: 150 }, (_, n) => ({ dal: `${2010 + Math.floor(n / 12)}-${String(n % 12 + 1).padStart(2, '0')}`, imp: n }));
      return [
        P({ assegno: { id: 'x', tipo: 'assegno', nome: 'Prova', figli: 2, al: '2026-13', created: 1, updatedAt: 5,
          importi: [{ ...i, nota: 'x' }, { dal: '2026-1', imp: 1 }, { dal: ['2026-11'], imp: 1 }, { dal: '2026-11', imp: -1 }, { dal: '2026-11', imp: '9' }, { dal: '2026-11', imp: null }, null] } }).assegno,
        P({ assegno: { tipo: 'assegno', importi: [i], al: '2026-12', updatedAt: 99999 } }).assegno,
        P({ assegno: { tipo: 'altro', importi: [i] } }), P({ secondo: { tipo: 'assegno', importi: [i] } }), P({ assegno: { tipo: 'assegno', importi: 'x' } }),
        P({ assegno: { tipo: 'assegno', deleted: true, importi: [i], updatedAt: 5 } }).assegno, P({ assegno: { tipo: 'assegno', importi: tanti } }).assegno.importi.map(x => x.imp)];
    });
    expect(r[0]).toEqual({ id: 'assegno', tipo: 'assegno', importi: [{ dal: '2026-10', imp: 230 }], created: 1, updatedAt: 5 });
    expect(r[1]).toEqual({ id: 'assegno', tipo: 'assegno', importi: [{ dal: '2026-10', imp: 230 }], al: '2026-12', created: 0, updatedAt: 1000 });
    expect(r.slice(2, 5)).toEqual([{}, {}, {}]);
    expect(r[5]).toEqual({ id: 'assegno', tipo: 'assegno', deleted: true, updatedAt: 5 });
    expect(r[6].length).toBe(120); expect(r[6][0]).toBe(30); expect(r[6][119]).toBe(149);
    expect(require('fs').readFileSync(require('path').join(__dirname, '../soldirini/privacy.html'), 'utf8')).toContain('l’Assegno Unico che ricevi (solo gli importi per mese: niente nomi né età dei figli, niente ISEE)');
  });

  test('due telefoni sullo stesso Drive: tutti e due toccano «È entrato», il mese conta una volta sola', async ({ browser }) => {
    const drive = new DriveFinto(); const a = await telefono(browser, { drive });
    await accedi(a.page); await dopoAvvio(a.page); await metti(a.page, { extra: {} }); await sincronizza(a.page);
    const b = await telefono(browser, { drive }); await accediEsistente(b.page); await dopoAvvio(b.page);
    await b.page.evaluate(() => { cur = '2026-12'; vaiA('ext'); render(); });
    await a.page.click('#auEn'); await b.page.click('#auEn');
    await sincronizza(a.page); await sincronizza(b.page); await sincronizza(a.page);
    for (const t of [a, b]) { expect((await conti(t.page, '2026-12'))[0]).toBe(230); expect(await t.page.evaluate(() => D().entrateFisse.assegno.importi[0].imp)).toBe(230); }
  });

  for (const tema of ['light', 'dark']) for (const largo of [320, 390])
    test(`grafica ${tema} ${largo}: niente esce dai lati, tocchi da 44 px`, async ({ browser }) => {
      const { page, errori } = await telefono(browser, { largo, tema, ora: '2027-03-10T10:00:00+01:00' });
      await metti(page, { importi: [{ dal: '2026-10', imp: 1230.5 }], mese: '2027-03' });
      const misura = sel => page.evaluate(sel => { const q = [...document.querySelectorAll(sel)].filter(e => e.offsetParent); return { fuori: q.filter(e => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + .5; }).length,
        bassi: q.filter(e => e.matches('button') && e.getBoundingClientRect().height < 43.5).map(e => e.id || e.className), n: q.length, largo: document.documentElement.scrollWidth <= innerWidth }; }, sel);
      let m = await misura('#rieAssegno *'); expect(m.n).toBeGreaterThan(5); expect([m.fuori, m.bassi, m.largo]).toEqual([0, [], true]);
      await page.click('.auOgni'); await page.click('#auFine');
      m = await misura('#auModal .sheet *'); expect(m.n).toBeGreaterThan(10); expect([m.fuori, m.bassi, m.largo]).toEqual([0, [], true]);
      expect(errori).toEqual([]);
    });
});
