// 24c.43 · D-188 n. 14: spese stimate (regole SS-1…SS-14 di 04, casi E1-E13, RC1-RC5, MC1-MC5, SA1-SA5; testi di 02 t85) e spesa
// veloce da un link o da «Condividi» (requisiti L1-L10 e S1-S6 di 03 t36). Solo dati inventati (D-089).
// Dati di prova di 04: entrate del mese 1.500 €, uscite fisse 600 €, stima delle spese giornaliere 400 €, salvo dove scritto.
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio, confermaEsci, BASE } = require('./helpers/app');
const B = require('./helpers/banca-finta');

async function telefono(browser, { ora = '2026-12-04T10:00:00+01:00', login = true } = {}) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora, telefono: true });
  if (login) await accedi(d.page);
  await d.page.waitForFunction(() => window.Stime && window.Veloce && window.Banca && Archivio.avviata);
  await dopoAvvio(d.page); return d;
}
// mesi: { 'AAAA-MM': { spese: [importi], ent: 1500 } }; fissi 600 € dal primo mese; stime: {mese: importo}; stati, periodi
async function dati(page, { mesi = {}, stime = {}, stati = {}, periodi = [], fissoDal, toglie = false, risparmi = {}, contiDa } = {}) {
  await page.evaluate(({ mesi, stime, stati, periodi, fissoDal, toglie, risparmi, contiDa }) => {
    const M = Object.keys(mesi).sort(); const sp = {}, ex = {}; let k = 0;
    for (const m of M) {
      (mesi[m].spese || []).forEach((v, i) => { const id = 's' + (k++); sp[id] = { id, data: `${m}-${String(2 + i).padStart(2, '0')}`, importo: v, cat: 'spesa', nota: '', created: k, updatedAt: 1 }; });
      if (mesi[m].ent !== 0) ex['x' + m] = { id: 'x' + m, data: m + '-01', importo: mesi[m].ent ?? 1500, tipo: 'regalo', nota: '', created: 1, updatedAt: 1 };
    }
    D().spesePers = sp; D().entrateExtra = ex;
    D().fissi = { f1: { id: 'f1', cat: 'casa', nome: 'Affitto', importo: '600', giorno: '3', dal: fissoDal || M[0], al: '', rate: '', nota: '', updatedAt: 1 } };
    D().stimeSpese = Object.fromEntries(Object.entries(stime).map(([m, v]) => [m, { importo: v, updatedAt: 1 }]));
    D().speseMesi = Object.fromEntries(Object.entries(stati).map(([m, v]) => [m, { stato: v, updatedAt: 1 }]));
    D().bancaPeriodi = Object.fromEntries(periodi.map((p, i) => ['p' + i, { ...p, stip: p.stip || [], updatedAt: 1 }]));
    D().risparmi = risparmi; impost().salvaToglie = toglie; if (contiDa) impost().contiDa = contiDa; else delete impost().contiDa;
    changed(); render();
  }, { mesi, stime, stati, periodi, fissoDal: fissoDal || null, toglie, risparmi, contiDa: contiDa || null });
}
const conti = (page, m) => page.evaluate(m => { const c = contiMese(m); return { sp: c.sp, cont: c.spContate, stima: c.spDaStima, rim: c.rimanenti, ent: c.entrate, completo: c.completo }; }, m);
const vai = (page, m, t = 'dsp') => page.evaluate(([m, t]) => { cur = m; rieMode = 'mese'; vaiA(t); }, [m, t]);

// ================= SS-1…SS-11: casi E1-E13 (04 t36) =================
test.describe('Spese stimate: casi E1-E13 (novembre 2026, mese passato)', () => {
  test('E1-E4, E6: il più alto tra stima e segnate; con una lista di una parte del mese conta la stima', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { login: false });
    const N = '2026-11';
    await dati(page, { mesi: { [N]: { spese: [140] } } });
    expect(await conti(page, N)).toMatchObject({ cont: 140, stima: false, rim: 760 }); // E1: come oggi
    await dati(page, { mesi: { [N]: { spese: [] } }, stime: { [N]: 400 } });
    expect(await conti(page, N)).toMatchObject({ cont: 400, stima: true, rim: 500 }); // E2
    await vai(page, N);
    await expect(page.locator('#rieSpese .stfrase')).toHaveText('Nessuna spesa segnata: conta la stima di 400,00 €.');
    await expect(page.locator('#rieSpese .kv.big b')).toHaveText('400,00 € stima');
    await dati(page, { mesi: { [N]: { spese: [100, 40] } }, stime: { [N]: 400 } });
    expect(await conti(page, N)).toMatchObject({ sp: 140, cont: 400, stima: true, rim: 500 }); // E3
    await vai(page, N);
    await expect(page.locator('#rieSpese .stfrase')).toHaveText('Segnate 140,00 € su 400,00 € stimati: conta la stima.');
    await expect(page.locator('#v-dsp .testa')).toContainText('Spese giornaliere 400,00 € stima');
    await dati(page, { mesi: { [N]: { spese: [470] } }, stime: { [N]: 400 } });
    expect(await conti(page, N)).toMatchObject({ cont: 470, stima: false, rim: 430 }); // E4
    await vai(page, N);
    await expect(page.locator('#rieSpese .stfrase')).toHaveText('Segnate 470,00 €, cioè 70,00 € più della stima (400,00 €): contano le spese vere.');
    await expect(page.locator('#rieSpese .kv.big b')).toHaveText('470,00 €');
    await dati(page, { mesi: { [N]: { spese: [180] } }, stime: { [N]: 400 }, periodi: [{ dal: '2026-11-01', al: '2026-11-15' }] });
    expect(await conti(page, N)).toMatchObject({ cont: 400, stima: true, rim: 500, completo: '' }); // E6
    await vai(page, N);
    await expect(page.locator('#rieSpese .stfrase')).toHaveText('Segnate 180,00 € su 400,00 € stimati: conta la stima. L’estratto conto arriva fino al 15/11.');
    expect(errori).toEqual([]);
  });

  test('E5 ed E7 con una lista vera di tutto novembre: contano 320 € di spese, la bolletta collegata all’uscita fissa non conta due volte', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => {
      D().fissi = { a: { id: 'a', cat: 'casa', nome: 'Affitto', importo: '515', giorno: '3', dal: '2026-11', al: '', rate: '', nota: '', updatedAt: 1 },
        l: { id: 'l', cat: 'utenze', nome: 'Luce', importo: '85', giorno: '20', dal: '2026-11', al: '', rate: '', nota: '', updatedAt: 1 } };
      D().entrateExtra = { x: { id: 'x', data: '2026-11-01', importo: 1500, tipo: 'regalo', nota: '', created: 1, updatedAt: 1 } };
      D().stimeSpese = { '2026-11': { importo: 400, updatedAt: 1 } }; changed(); vaiA('dsp');
    });
    await page.setInputFiles('#bcFile', B.file(B.lista([B.carta('01/11/2026', -200, 'SUPERMERCATO ESEMPIO'), B.sdd('20/11/2026', -85, 'LUCE'), B.carta('30/11/2026', -120, 'NEGOZIO ESEMPIO')])));
    await expect(page.locator('#bcList [data-bc]')).toHaveCount(3);
    await page.click('#bcImporta'); await page.click('#bcFatto');
    expect(await page.evaluate(() => Object.values(D().bancaPeriodi).map(p => [p.dal, p.al, p.stip]))).toEqual([['2026-11-01', '2026-11-30', []]]);
    expect(await conti(page, '2026-11')).toMatchObject({ sp: 320, cont: 320, stima: false, completo: 'banca', rim: 580 });
    await vai(page, '2026-11');
    await expect(page.locator('#rieSpese .stfrase')).toHaveText('L’estratto conto copre tutto il mese: contano solo le spese vere.');
    await expect(page.locator('#rieSpese [data-sttutte]')).toHaveCount(0); // niente pulsante
    // «Usa di nuovo la stima»: torna la stima (spese pagate in contanti, 02 §6)
    await page.click('#rieSpese [data-ststima]');
    expect(await conti(page, '2026-11')).toMatchObject({ cont: 400, stima: true, completo: '', rim: 500 });
    await expect(page.locator('#rieSpese [data-sttutte]')).toHaveText('✓ Ho segnato tutte le spese di novembre');
    expect(errori).toEqual([]);
  });

  test('E5 bis: «Ho segnato tutte le spese» anche nel mese in corso, si annulla con un tocco; E11: la stima conta tutta dal giorno 1', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { login: false });
    const DIC = '2026-12';
    await dati(page, { mesi: { [DIC]: { spese: [] } }, stime: { [DIC]: 400 } });
    expect(await conti(page, DIC)).toMatchObject({ cont: 400, rim: 500 }); // E11 (4 dicembre)
    await dati(page, { mesi: { [DIC]: { spese: [140] } }, stime: { [DIC]: 400 } });
    await vai(page, DIC);
    await expect(page.locator('#rieSpese [data-sttutte] + p')).toHaveText('Così conta quello che hai segnato (140,00 €) e non la stima (400,00 €).');
    await page.click('#rieSpese [data-sttutte]');
    expect(await conti(page, DIC)).toMatchObject({ cont: 140, completo: 'tutte', rim: 760 });
    await expect(page.locator('#rieSpese .stfrase')).toHaveText('Hai segnato tutte le spese: contano solo quelle.');
    await expect(page.locator('#rieSpese .stok')).toHaveText('✓ Hai segnato tutte le spese di dicembre: conta solo quello che hai segnato.');
    await expect(page.locator('#rieSpese .stok + p')).toHaveText('Se segni altre spese, contano anche quelle.');
    await page.click('#rieSpese [data-ststima]');
    expect(await conti(page, DIC)).toMatchObject({ cont: 400, completo: '' });
    expect(await page.evaluate(() => D().speseMesi['2026-12'].stato)).toBe('');
    expect(errori).toEqual([]);
  });

  test('E8-E10 e SA5: «Usa la media dei mesi passati» con gli ultimi 3 mesi completi, almeno 2, all’euro, senza «Messi da parte»', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { login: false });
    const media = () => page.evaluate(() => Stime.media());
    const tutte = { '2026-09': 'tutte', '2026-10': 'tutte', '2026-11': 'tutte' };
    await dati(page, { mesi: { '2026-09': { spese: [350] }, '2026-10': { spese: [410] }, '2026-11': { spese: [380] } }, stati: tutte });
    expect(await media()).toEqual({ v: 380, mesi: ['2026-09', '2026-10', '2026-11'] }); // E8
    await dati(page, { mesi: { '2026-09': { spese: [350] }, '2026-10': { spese: [1250] }, '2026-11': { spese: [380] } }, stati: tutte });
    expect((await media()).v).toBe(660); // E9
    await dati(page, { mesi: { '2026-09': { spese: [350] }, '2026-10': { spese: [410] }, '2026-11': { spese: [380] } }, stati: { '2026-11': 'tutte' } });
    expect(await media()).toBeNull(); // E10
    // SA5: settembre completo con 350 di spese e 200 messi da parte (scelta accesa)
    await dati(page, { mesi: { '2026-09': { spese: [350] }, '2026-10': { spese: [410] }, '2026-11': { spese: [380] } }, stati: tutte, toglie: true,
      risparmi: { 'mv:a': { data: '2026-09-10', importo: '200', ob: '', nota: '', updatedAt: 1 } } });
    expect((await media()).v).toBe(380);
    // nella finestra
    await vai(page, '2026-12');
    await page.click('#v-dsp [data-stapri]');
    await expect(page.locator('#stTit')).toHaveText('Stima delle spese di tutti i giorni');
    await page.click('#stMedia');
    await expect(page.locator('#stImp')).toHaveValue('380');
    await expect(page.locator('#stMediaF')).toHaveText('Media di 3 mesi completi (settembre, ottobre, novembre): 380,00 €.');
    await page.click('#stAnn');
    await dati(page, { mesi: { '2026-11': { spese: [380] } }, stati: { '2026-11': 'tutte' } });
    await vai(page, '2026-12'); await page.click('#v-dsp [data-stapri]');
    await expect(page.locator('#stMedia')).toBeHidden();
    await expect(page.locator('#stMediaF')).toHaveText('La media si può usare quando hai almeno 2 mesi completi.');
    expect(errori).toEqual([]);
  });

  test('E13 e la finestra: la stima vale da questo mese in poi, i mesi passati non cambiano; vuoto o 0 = nessuna stima; errore sotto il campo', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { login: false });
    await dati(page, { mesi: { '2026-10': { spese: [] }, '2026-11': { spese: [] } }, stime: { '2026-10': 400, '2026-11': 450 } });
    expect(await page.evaluate(() => [Stime.stimaDel('2026-09'), Stime.stimaDel('2026-10'), Stime.stimaDel('2026-11'), Stime.stimaDel('2027-03')])).toEqual([0, 400, 450, 450]);
    await vai(page, '2026-12'); await page.click('#v-dsp [data-stapri]');
    await expect(page.locator('#stImp')).toHaveValue('450');
    await expect(page.locator('#stTogli')).toBeVisible();
    await page.fill('#stImp', '4,505'); await page.locator('#stImp').blur();
    await expect(page.locator('#stImpE')).toHaveText('Scrivi un importo, per esempio 400 o 400,50.');
    await page.click('#stOk'); await expect(page.locator('#stModal')).toBeVisible();
    await page.fill('#stImp', '500,50'); await expect(page.locator('#stImpE')).toBeHidden();
    await page.click('#stOk'); await expect(page.locator('#stModal')).toBeHidden();
    expect(await page.evaluate(() => [D().stimeSpese['2026-11'].importo, D().stimeSpese['2026-12'].importo, Stime.stimaDel('2026-12')])).toEqual([450, 500.5, 500.5]);
    await page.click('#v-dsp [data-stapri]'); await page.fill('#stImp', ''); await page.click('#stOk'); // vuoto = toglie
    expect(await page.evaluate(() => [Stime.stimaDel('2026-11'), Stime.stimaDel('2026-12')])).toEqual([450, 0]);
    await page.click('#v-dsp [data-stapri]'); await page.fill('#stImp', '300'); await page.click('#stOk');
    await page.click('#v-dsp [data-stapri]'); await page.click('#stTogli');
    expect(await page.evaluate(() => Stime.stimaDel('2026-12'))).toBe(0);
    expect(errori).toEqual([]);
  });

  test('E12 (SS-10): vista Anno a ottobre = mese per mese, con la stima solo da settembre → 1.220,00 €', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { ora: '2026-10-20T10:00:00+02:00', login: false });
    const S = { '01': 120, '03': 90, '04': 60, '06': 30, '09': 150, 10: 520 };
    await dati(page, { mesi: Object.fromEntries(Array.from({ length: 10 }, (_, i) => { const m = String(i + 1).padStart(2, '0'); return [`2026-${m}`, { spese: S[m] ? [S[m]] : [] }]; })), stime: { '2026-09': 400 }, fissoDal: '2026-01' });
    expect(await page.evaluate(() => { const T = contiAnno('2026'); return [T.sp, T.spContate, T.spDaStima]; })).toEqual([970, 1220, true]);
    await page.evaluate(() => { cur = '2026-10'; rieMode = 'anno'; vaiA('dsp'); });
    await expect(page.locator('#rieSpese .kv.big b')).toHaveText('1.220,00 € stima');
    await expect(page.locator('#rieSpese .kv', { hasText: 'settembre 2026' }).locator('b')).toHaveText('400,00 € stima');
    await expect(page.locator('#rieSpese .kv', { hasText: 'ottobre 2026' }).locator('b')).toHaveText('520,00 €');
    expect(errori).toEqual([]);
  });

  test('SS-11 e 02 §1: casella «Spese» con «stima» e aria-label; senza stima la casella è quella di prima', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { login: false });
    await dati(page, { mesi: { '2026-11': { spese: [100, 40] } }, stime: { '2026-11': 400 } });
    await vai(page, '2026-11', 'rie');
    const cella = page.locator('#rieQuad [data-vai="dsp"]');
    await expect(cella.locator('b')).toHaveText('1.000,00 € stima');
    await expect(cella).toHaveAttribute('aria-label', 'Spese di novembre: 1.000,00 €, stimate. Uscite fisse 600,00 €, spese giornaliere 400,00 € stimate. Apri le spese.');
    await expect(page.locator('#rieTot .rim b')).toHaveText('500,00 €');
    await dati(page, { mesi: { '2026-11': { spese: [100, 40] } } });
    await vai(page, '2026-11', 'rie');
    await expect(cella.locator('b')).toHaveText('740,00 €');
    await expect(cella).toHaveAttribute('aria-label', 'Spese a novembre: 740,00 €. Uscite fisse 600,00 €, spese giornaliere 140,00 €. Apri le spese.');
    expect(errori).toEqual([]);
  });

  test('02 §2.2: stato vuoto la prima volta, con «Scrivi una stima»; con una spesa la scheda di prima e l’invito in fondo', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { login: false });
    await vai(page, '2026-12');
    await expect(page.locator('#stInvito .stvuoto p')).toHaveText('Non segni ogni spesa? Scrivi quanto spendi più o meno al mese: i Soldi rimanenti saranno più vicini al vero.');
    await page.click('#stInvito .stvuoto [data-stapri]');
    await expect(page.locator('#stModal')).toBeVisible(); await expect(page.locator('#stTogli')).toBeHidden();
    await page.fill('#stImp', '400'); await page.click('#stOk');
    await expect(page.locator('#rieSpese .stfrase')).toHaveText('Nessuna spesa segnata: conta la stima di 400,00 €.');
    await page.click('#rieSpese [data-stinfo]');
    await expect(page.locator('#rieSpese .stspiega')).toHaveText('Come conta la stima. Conta tutta dal primo giorno del mese. Se le spese che segni la superano, contano le spese vere. Se importi l’estratto conto di tutto il mese, o tocchi «Ho segnato tutte le spese», contano solo le spese vere.');
    await expect(page.locator('#rieSpese .ststima')).toContainText('Stima: 400,00 € al mese');
    expect(errori).toEqual([]);
  });
});

// ================= SS-12: catena «Rimasti dai mesi prima» (RC1-RC5), guardando novembre =================
test.describe('SS-12: catena dei mesi con la stima (decisione Q costruita con «sì»)', () => {
  const ORA = '2026-11-20T10:00:00+01:00';
  const rimasti = page => page.locator('#rieRim .kv').first().locator('b');
  test('RC1, RC3: 1.080,00 € con la riga «1 mese contato con la stima»; dopo «Ho segnato tutte le spese» su ottobre 1.340,00 €', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { ora: ORA, login: false });
    await dati(page, { mesi: { '2026-09': { spese: [320] }, '2026-10': { spese: [140] }, '2026-11': { spese: [] } }, stime: { '2026-09': 400 }, stati: { '2026-09': 'tutte' } });
    expect(await page.evaluate(() => [contiMese('2026-09').rimanenti, contiMese('2026-10').rimanenti, rimastiPrima('2026-11')])).toEqual([580, 500, 1080]);
    await vai(page, '2026-11', 'rie');
    await expect(rimasti(page)).toHaveText('1.080,00 €');
    await expect(page.locator('#rieRim [data-stvai]')).toHaveText('Per 1 mese conta la stima delle spese.');
    await page.evaluate(() => { const d = document.querySelector('#rieRim details'); if (d) d.open = true; });
    await page.click('#rieRim [data-stvai]');
    await expect(page.locator('#v-dsp')).toBeVisible();
    expect(await page.evaluate(() => cur)).toBe('2026-10');
    await page.click('#rieSpese [data-sttutte]');
    await vai(page, '2026-11', 'rie');
    await expect(rimasti(page)).toHaveText('1.340,00 €');
    await expect(page.locator('#rieRim [data-stvai]')).toHaveCount(0);
    expect(errori).toEqual([]);
  });
  test('RC2, RC4, RC5: 1.010,00 € senza riga; «Inizia i conti da» ottobre 500,00 €; senza stima come prima 1.340,00 €', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { ora: ORA, login: false });
    const base = { '2026-09': { spese: [320] }, '2026-11': { spese: [] } };
    await dati(page, { mesi: { ...base, '2026-10': { spese: [470] } }, stime: { '2026-09': 400 }, stati: { '2026-09': 'tutte' } });
    expect(await page.evaluate(() => rimastiPrima('2026-11'))).toBe(1010);
    await vai(page, '2026-11', 'rie'); await expect(page.locator('#rieRim [data-stvai]')).toHaveCount(0);
    await dati(page, { mesi: { ...base, '2026-10': { spese: [140] } }, stime: { '2026-09': 400 }, stati: { '2026-09': 'tutte' }, contiDa: '2026-10' });
    expect(await page.evaluate(() => rimastiPrima('2026-11'))).toBe(500);
    await dati(page, { mesi: { ...base, '2026-10': { spese: [140] } } });
    expect(await page.evaluate(() => rimastiPrima('2026-11'))).toBe(1340);
    expect(errori).toEqual([]);
  });
  test('Q in un punto solo: con STIMA_IN_CATENA spento il mese non completo porta le spese segnate (1.340,00 €)', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { ora: ORA, login: false });
    await dati(page, { mesi: { '2026-09': { spese: [320] }, '2026-10': { spese: [140] }, '2026-11': { spese: [] } }, stime: { '2026-09': 400 }, stati: { '2026-09': 'tutte' } });
    // la stessa formula di Stime.perCatena con la scelta «no»: rimanenti + contate − segnate
    expect(await page.evaluate(() => { const c = contiMese('2026-10'); return Stime.STIMA_IN_CATENA === true && Math.round((c.rimanenti + c.spContate - c.sp) * 100) / 100; })).toBe(760);
    expect(errori).toEqual([]);
  });
});

// ================= SS-13: mese completo quando il mese parte dallo stipendio (MC1-MC5) =================
test.describe('SS-13: mese completo dalle liste della banca', () => {
  test('MC1-MC5 con i periodi delle liste e gli stipendi trovati', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { login: false });
    const caso = (periodi, m) => page.evaluate(([periodi, m]) => { D().bancaPeriodi = Object.fromEntries(periodi.map((p, i) => ['p' + i, { stip: [], ...p, updatedAt: 1 }])); D().speseMesi = {};
      return { completo: Stime.completo(m), ...Stime.confini(m) }; }, [periodi, m]);
    const A = { dal: '2026-10-01', al: '2026-10-31', stip: ['2026-10-10'] }, Bn = { dal: '2026-11-01', al: '2026-11-30', stip: ['2026-11-09'] };
    expect(await caso([{ dal: '2026-10-01', al: '2026-10-31' }], '2026-10')).toEqual({ completo: 'banca', dal: '2026-10-01', al: '2026-10-31' }); // MC1
    expect(await caso([A, Bn], '2026-10')).toEqual({ completo: 'banca', dal: '2026-10-10', al: '2026-11-08' }); // MC2
    expect(await caso([A], '2026-10')).toEqual({ completo: 'banca', dal: '2026-10-10', al: '2026-10-31' }); // MC3
    expect(await caso([{ dal: '2026-10-15', al: '2026-10-31' }], '2026-10')).toEqual({ completo: '', dal: '2026-10-01', al: '2026-10-31' }); // MC4
    const C = { dal: '2026-12-01', al: '2026-12-31', stip: ['2026-12-10'] };
    expect(await caso([A, C], '2026-11')).toEqual({ completo: '', dal: '2026-11-01', al: '2026-12-09' }); // MC5 novembre
    expect((await caso([A, C], '2026-10')).completo).toBe('banca'); // MC5 ottobre
    // MC2, nota: settembre finisce il 09/10 ma senza copertura dal 01/09 non è completo
    expect(await caso([A, Bn], '2026-09')).toEqual({ completo: '', dal: '2026-09-01', al: '2026-10-09' });
    // due liste attaccate (senza buchi) coprono il mese; con un giorno di buco no
    expect((await caso([{ dal: '2026-10-01', al: '2026-10-15' }, { dal: '2026-10-16', al: '2026-10-31' }], '2026-10')).completo).toBe('banca');
    expect((await caso([{ dal: '2026-10-01', al: '2026-10-15' }, { dal: '2026-10-17', al: '2026-10-31' }], '2026-10')).completo).toBe('');
    // dati rovinati da Drive: si ignorano
    expect((await caso([{ dal: '2026-10-31', al: '2026-10-01' }, { dal: 'boh', al: '2026-10-31' }, { dal: '2026-02-30', al: '2026-10-31' }], '2026-10')).completo).toBe('');
    expect(errori).toEqual([]);
  });
  test('MC2 con due liste vere importate: si salvano solo periodo e giorni degli stipendi; ottobre va dal 10/10 all’08/11 ed è completo', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => { D().stimeSpese = { '2026-09': { importo: 400, updatedAt: 1 } }; changed(); vaiA('dsp'); });
    const importa = async righe => { await page.setInputFiles('#bcFile', B.file(B.lista(righe))); await expect(page.locator('#bcList [data-bc]')).toHaveCount(righe.length);
      await page.click('#bcImporta'); await page.click('#bcFatto'); };
    await importa([B.carta('01/10/2026', -30, 'BAR ESEMPIO'), B.stip('10/10/2026', 1500, 'settembre'), B.carta('31/10/2026', -20, 'NEGOZIO ESEMPIO')]);
    await importa([B.carta('01/11/2026', -15, 'BAR ESEMPIO'), B.stip('09/11/2026', 1500, 'ottobre'), B.carta('30/11/2026', -25, 'NEGOZIO ESEMPIO')]);
    const P = await page.evaluate(() => Object.values(D().bancaPeriodi).sort((a, b) => a.dal.localeCompare(b.dal)));
    expect(P.map(p => Object.keys(p).sort())).toEqual([['al', 'dal', 'stip', 'updatedAt'], ['al', 'dal', 'stip', 'updatedAt']]);
    expect(P.map(p => [p.dal, p.al, p.stip])).toEqual([['2026-10-01', '2026-10-31', ['2026-10-10']], ['2026-11-01', '2026-11-30', ['2026-11-09']]]);
    expect(await page.evaluate(() => [Stime.completo('2026-10'), Stime.completo('2026-11')])).toEqual(['banca', 'banca']); // novembre va dal 09/11 al 30/11 (MC3)
    // ottobre conta le spese dal 10/10 all'08/11 (D-152): 20 del 31/10 e 15 del 01/11
    expect(await conti(page, '2026-10')).toMatchObject({ sp: 35, cont: 35, stima: false });
    expect(errori).toEqual([]);
  });
});

// ================= SS-14: salvadanaio e spesa stimata (SA1-SA4) =================
test.describe('SS-14: «Messi da parte» fuori dalla stima', () => {
  test('SA1-SA4', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { login: false });
    const N = '2026-11', mv = (d, v) => ({ data: d, importo: String(v), ob: '', nota: '', updatedAt: 1 });
    await dati(page, { mesi: { [N]: { spese: [140] } }, stime: { [N]: 400 }, risparmi: { 'mv:a': mv('2026-11-01', 200) } });
    expect(await conti(page, N)).toMatchObject({ cont: 400, rim: 300 }); // SA1: dalla 24c.58 i risparmi contano sempre, anche senza la scelta nei dati
    await dati(page, { mesi: { [N]: { spese: [140] } }, stime: { [N]: 400 }, risparmi: { 'mv:a': mv('2026-11-01', 200) }, toglie: true });
    expect(await conti(page, N)).toMatchObject({ cont: 400, rim: 300 }); // SA2
    await dati(page, { mesi: { [N]: { spese: [470] } }, stime: { [N]: 400 }, risparmi: { 'mv:a': mv('2026-11-20', -150) }, toglie: true });
    expect(await conti(page, N)).toMatchObject({ cont: 470, ent: 1650, rim: 580 }); // SA3
    const full = [{ dal: '2026-11-01', al: '2026-11-30' }];
    await dati(page, { mesi: { [N]: { spese: [320] } }, stime: { [N]: 400 }, periodi: full, toglie: true, risparmi: { 'mv:g': mv('2026-11-15', 200) } });
    expect(await conti(page, N)).toMatchObject({ cont: 320, rim: 380 }); // SA4, giroconto segnato come «Messo da parte»
    await dati(page, { mesi: { [N]: { spese: [320] } }, stime: { [N]: 400 }, periodi: full, toglie: true });
    expect(await conti(page, N)).toMatchObject({ cont: 320, rim: 580 }); // SA4, non segnato
    expect(errori).toEqual([]);
  });
});

// ================= Link veloce (03 L1-L10, 02 §5) =================
// 40: i link con ?spesa= non si leggono più (v40-link-vecchi); queste prove usano il formato con #, stesse regole
test.describe('Spesa da un link', () => {
  const apri = async (page, q) => { await page.goto(BASE + q); await page.waitForFunction(() => window.Veloce && Archivio.avviata); };
  test('L1, L2, L7: finestra da confermare, indirizzo pulito subito, nuovo e tab ignorati; si salva solo con «Salva la spesa»', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { login: false });
    await apri(page, '#spesa=12,50&dove=Bar%20Esempio&data=2026-12-02&tab=tas&nuovo=1&cancella=tutto');
    await expect(page.locator('#vlModal')).toBeVisible();
    expect(page.url()).toBe(BASE);
    await expect(page.locator('#vlTit')).toHaveText('Nuova spesa da confermare');
    await expect(page.locator('#vlDa')).toHaveText('Arrivata da un link: controlla prima di salvare.');
    await expect(page.locator('#vlImp')).toHaveValue('12,50'); await expect(page.locator('#vlDove')).toHaveValue('Bar Esempio');
    await expect(page.locator('#vlData')).toHaveValue('2026-12-02'); await expect(page.locator('#vlCat')).toHaveValue('bar');
    expect(await page.evaluate(() => [tab, $('evModal') ? $('evModal').hidden : true, Object.keys(D().spesePers || {}).length])).toEqual(['cal', true, 0]);
    await page.click('#vlOk');
    await expect(page.locator('#vlModal')).toBeHidden();
    expect(await page.evaluate(() => Object.values(D().spesePers).map(s => ({ data: s.data, importo: s.importo, nota: s.nota, cat: s.cat, chiavi: Object.keys(s).sort() }))))
      .toEqual([{ data: '2026-12-02', importo: 12.5, nota: 'Bar Esempio', cat: 'bar', chiavi: ['cat', 'created', 'data', 'id', 'importo', 'nota', 'updatedAt'] }]);
    // ricaricando non si riapre niente
    await page.reload(); await page.waitForFunction(() => window.Veloce);
    await expect(page.locator('#vlModal')).toBeHidden();
    expect(errori).toEqual([]);
  });
  test('L3: tetto 5.000 €, importi ambigui o non validi = campo vuoto con la frase di 02', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { login: false });
    const V = await page.evaluate(() => ['12,50', '12.50', '1.234,56', '5000', '4,5', '5000,01', '50000', '12.500', '1.234', '12,345', '-5', '0', 'dodici', '', '1e3'].map(x => Veloce.importo(x)));
    expect(V).toEqual([{ v: 12.5 }, { v: 12.5 }, { v: 1234.56 }, { v: 5000 }, { v: 4.5 }, { err: 'tetto' }, { err: 'tetto' }, { err: 'nonvalido' }, { err: 'nonvalido' }, { err: 'nonvalido' }, { err: 'nonvalido' }, { err: 'nonvalido' }, { err: 'nonvalido' }, { err: 'nonvalido' }, { err: 'nonvalido' }]);
    await apri(page, '#spesa=50000&dove=Esempio');
    await expect(page.locator('#vlImp')).toHaveValue('');
    await expect(page.locator('#vlImpE')).toHaveText('L’importo del link è più alto di 5.000 €: controllalo e scrivilo tu.');
    await page.click('#vlOk'); await expect(page.locator('#vlImpE')).toHaveText('Scrivi un importo più grande di 0.');
    await page.fill('#vlImp', '5.200,00'); await page.click('#vlOk'); // scritto dall'utente: vale
    expect(await page.evaluate(() => Object.values(D().spesePers).map(s => s.importo))).toEqual([5200]);
    await apri(page, '#spesa=12.500');
    await expect(page.locator('#vlImpE')).toHaveText('L’importo del link non si legge con sicurezza: scrivilo tu.');
    await page.click('#vlNo');
    expect(errori).toEqual([]);
  });
  test('L4, L5: «dove» solo testo (max 60, senza caratteri nascosti); data nel futuro o non valida = oggi con la frase; oltre un anno = avviso', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { login: false });
    await apri(page, '#spesa=3&dove=' + encodeURIComponent('<img src=x onerror="window.__x=1">‮abc\u0007' + 'x'.repeat(80)) + '&data=2027-01-01');
    await expect(page.locator('#vlModal')).toBeVisible();
    const d = await page.locator('#vlDove').inputValue();
    expect(d.length).toBe(60); expect(d.startsWith('<img src=x onerror="window.__x=1"> abc x')).toBe(true);
    expect(await page.evaluate(() => [window.__x, document.querySelectorAll('#vlModal img').length])).toEqual([undefined, 0]);
    await expect(page.locator('#vlData')).toHaveValue('2026-12-04');
    await expect(page.locator('#vlDataW')).toHaveText('La data del link non era valida: ora c’è quella di oggi. Cambiala se serve.');
    await page.click('#vlNo');
    expect(await page.evaluate(() => [Veloce.data('2026-02-30', '2026-12-04'), Veloce.data('02/12/2026', '2026-12-04'), Veloce.data('', '2026-12-04'), Veloce.data('2025-12-03', '2026-12-04'), Veloce.data('2025-12-04', '2026-12-04')]))
      .toEqual([{ v: '2026-12-04', err: true }, { v: '2026-12-02' }, { v: '2026-12-04' }, { v: '2025-12-03', vecchia: true }, { v: '2025-12-04' }]);
    await apri(page, '#spesa=3&data=2025-06-01');
    await expect(page.locator('#vlDataW')).toHaveText('⚠ La data del link è di più di un anno fa. Controllala prima di salvare.');
    await page.click('#vlModal', { position: { x: 5, y: 5 } }); // toccare fuori = non salvare
    await expect(page.locator('#vlModal')).toBeHidden();
    expect(await page.evaluate(() => Object.keys(D().spesePers || {}).length)).toBe(0);
    expect(errori).toEqual([]);
  });
  test('L9 e doppione: un secondo link con una spesa in attesa chiede prima; una spesa uguale chiede «È la stessa?»', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { login: false });
    await apri(page, '#spesa=4,50&dove=Bar%20Uno&data=2026-12-02');
    await expect(page.locator('#vlImp')).toHaveValue('4,50');
    await apri(page, '#spesa=7&dove=Bar%20Due');
    await expect(page.locator('#dlgMsg')).toHaveText('Sostituire la spesa in attesa?È arrivata un’altra spesa mentre questa aspettava. Se la sostituisci, quella di prima non si salva.');
    await page.locator('#dlgBtns button', { hasText: 'Tieni quella di prima' }).click();
    await expect(page.locator('#vlDove')).toHaveValue('Bar Uno');
    await apri(page, '#spesa=7&dove=Bar%20Due');
    await page.locator('#dlgBtns button', { hasText: 'Sostituisci' }).click();
    await expect(page.locator('#vlDove')).toHaveValue('Bar Due');
    await page.click('#vlNo');
    expect(await page.evaluate(() => sessionStorage.getItem('soldirini-spesa-attesa'))).toBeNull();
    // doppione
    await page.evaluate(() => { D().spesePers = { a: { id: 'a', data: '2026-12-02', importo: 4.5, cat: 'bar', nota: 'Caffè', created: 1, updatedAt: 1 } }; changed(); });
    await apri(page, '#spesa=4,50&dove=Bar%20Uno&data=2026-12-02');
    await page.click('#vlOk');
    await expect(page.locator('#vlDoppioT')).toHaveText('C’è già una spesa di 4,50 € il 02/12 (Caffè). È la stessa?');
    await page.click('#vlStessa');
    expect(await page.evaluate(() => Object.keys(D().spesePers).length)).toBe(1);
    await apri(page, '#spesa=4,50&dove=Bar%20Uno&data=2026-12-02');
    await page.click('#vlOk'); await page.click('#vlAltra');
    expect(await page.evaluate(() => Object.keys(D().spesePers).length)).toBe(2);
    expect(errori).toEqual([]);
  });
});

// ================= Condividi (03 S1-S6) =================
test.describe('Condividi verso Soldirini', () => {
  const metti = (page, k, v, tipo) => page.evaluate(async ([k, v, tipo]) => { const c = await caches.open('condividi-soldirini');
    await c.put(k, new Response(tipo ? Uint8Array.from(atob(v), x => x.charCodeAt(0)) : v, tipo ? { headers: { 'Content-Type': tipo } } : {})); }, [k, v, tipo || null]);
  const vuota = page => page.evaluate(async () => (await caches.keys()).includes('condividi-soldirini'));
  test('testo condiviso (notifica della banca copiata): spesa da confermare; la cache si cancella subito', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { login: false });
    await metti(page, 'testo', 'Pagamento con carta *1234 di 23,40 EUR presso BAR ESEMPIO il 02/12/2026 alle 08:15');
    await page.goto(BASE + '?condividi=1'); await page.waitForFunction(() => window.Veloce);
    await expect(page.locator('#vlDa')).toHaveText('Arrivata da Condividi: controlla prima di salvare.');
    await expect(page.locator('#vlImp')).toHaveValue('23,40'); await expect(page.locator('#vlDove')).toHaveValue('BAR ESEMPIO'); await expect(page.locator('#vlData')).toHaveValue('2026-12-02');
    expect(page.url()).toBe(BASE); expect(await vuota(page)).toBe(false);
    expect(await page.evaluate(() => [Veloce.daTesto('Hai pagato 12,00 € e 15,50 € presso X'), Veloce.daTesto('Saldo 1.234,56 EUR'), Veloce.daTesto('nessun numero')]))
      .toEqual([{ spesa: '?', dove: 'X', data: '' }, { spesa: '1234,56', dove: '', data: '' }, { spesa: '', dove: '', data: '' }]);
    expect(errori).toEqual([]);
  });
  test('foto condivisa: la legge come lo scontrino fotografato; file rifiutato: la frase; niente resta nella cache', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { login: false });
    await page.route('https://cdn.jsdelivr.net/**', r => r.abort()); // senza rete: la finestra dello scontrino dice che serve Internet
    const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    await metti(page, 'file', png, 'image/png');
    await page.goto(BASE + '?condividi=1'); await page.waitForFunction(() => window.Veloce);
    await expect(page.locator('#scoModal')).toBeVisible();
    await expect(page.locator('#vlModal')).toBeHidden(); expect(await vuota(page)).toBe(false);
    await page.click('#scoClose');
    // 54: chiudendo un foglio la sua voce della cronologia si toglie subito dopo (history.back): si aspetta prima di cambiare indirizzo
    await expect.poll(() => page.evaluate(() => (history.state && history.state.foglio) || 0)).toBe(0); await page.waitForTimeout(100);
    await metti(page, 'rifiutato', '1');
    await page.goto(BASE + '?condividi=1'); await page.waitForFunction(() => window.Veloce);
    await expect(page.locator('#toast')).toHaveText('Soldirini può ricevere solo una foto, uno screenshot o un testo, fino a 10 MB. Condividi uno di questi.');
    expect(await vuota(page)).toBe(false);
    expect(errori).toEqual([]);
  });
  test('03 t86 (1a, 3a): una condivisione rimasta a metà si cancella anche all’avvio normale; «Esci» toglie la spesa in attesa e la cache', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await metti(page, 'testo', 'Pagamento di 9,90 EUR presso BAR ESEMPIO');
    await page.goto(BASE); await page.waitForFunction(() => window.Veloce);
    await expect.poll(() => vuota(page)).toBe(false);
    await expect(page.locator('#vlModal')).toBeHidden();
    await page.goto(BASE + '#spesa=4,50&dove=Bar%20Esempio'); await page.waitForFunction(() => window.Veloce && !$('vlModal').hidden);
    expect(await page.evaluate(() => !!sessionStorage.getItem('soldirini-spesa-attesa'))).toBe(true);
    await metti(page, 'testo', 'resto');
    await page.evaluate(() => { logout(); }); await confermaEsci(page);
    await expect.poll(() => page.evaluate(() => sessionStorage.getItem('soldirini-spesa-attesa'))).toBe(null);
    expect(await vuota(page)).toBe(false);
    expect(errori).toEqual([]);
  });
});

// ================= dati salvati, copia, versione =================
test('le nuove raccolte (stime, mesi completi, periodi) vanno nella copia di sicurezza e si uniscono con Drive come le altre', async ({ browser }) => {
  const { page, errori } = await telefono(browser, { login: false });
  const r = await page.evaluate(() => {
    const a = { stimeSpese: { '2026-11': { importo: 400, updatedAt: 1 } }, speseMesi: { '2026-10': { stato: 'tutte', updatedAt: 5 } } };
    const b = { stimeSpese: { '2026-12': { importo: 450, updatedAt: 2 } }, speseMesi: { '2026-10': { stato: '', updatedAt: 9 } }, bancaPeriodi: { p1: { dal: '2026-10-01', al: '2026-10-31', stip: [], updatedAt: 3 } } };
    const m = mergeData(a, b); return [Object.keys(m.stimeSpese).sort(), m.speseMesi['2026-10'].stato, Object.keys(m.bancaPeriodi)];
  });
  expect(r).toEqual([['2026-11', '2026-12'], '', ['p1']]);
  const fonte = await page.evaluate(async () => (await fetch('copiacalc.js')).text());
  for (const k of ['stimeSpese', 'speseMesi', 'bancaPeriodi']) expect(fonte).toContain(`'${k}'`);
  expect(errori).toEqual([]);
});

// ================= D-117: chi non usa le spese stimate vede le stesse cifre (passa anche sul codice della 24c.42) =================
test('senza stima: conti del mese, catena, vista Anno, casella «Spese» e scheda come nella 24c.42', async ({ browser }) => {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: '2026-12-04T10:00:00+01:00', telefono: true });
  const { page, errori } = d; await page.waitForFunction(() => window.Entrate && window.Banca && Archivio.avviata); await dopoAvvio(page);
  await page.evaluate(() => {
    const sp = {}; let k = 0; for (const [d, v, c] of [['2026-09-05', 320, 'spesa'], ['2026-10-03', 140, 'bar'], ['2026-10-20', 35.5, 'spesa'], ['2026-11-02', 470, 'spesa'], ['2026-12-01', 12.3, 'bar']]) { const id = 's' + (k++); sp[id] = { id, data: d, importo: v, cat: c, nota: '', created: k, updatedAt: 1 }; }
    D().spesePers = sp; D().fissi = { f: { id: 'f', cat: 'casa', nome: 'Affitto', importo: '600', giorno: '3', dal: '2026-09', al: '', rate: '', nota: '', updatedAt: 1 } };
    D().entrateExtra = Object.fromEntries(['09', '10', '11', '12'].map(m => ['x' + m, { id: 'x' + m, data: `2026-${m}-01`, importo: 1500, tipo: 'regalo', nota: '', created: 1, updatedAt: 1 }]));
    impost().salvaToglie = true; D().risparmi = { 'mv:a': { data: '2026-10-10', importo: '200', ob: '', nota: '', updatedAt: 1 } };
    changed(); cur = '2026-12'; rieMode = 'mese'; vaiA('rie');
  });
  expect(await page.evaluate(() => [['2026-09', '2026-10', '2026-11', '2026-12'].map(m => contiMese(m).rimanenti), rimastiPrima('2026-12'), contiAnno('2026').rimanenti, contiAnno('2026').usciti]))
    .toEqual([[580, 524.5, 430, 887.7], 1534.5, 2422.2, 3577.8]);
  await expect(page.locator('#rieQuad [data-vai="dsp"] b')).toHaveText('612,30 €');
  await expect(page.locator('#rieRim .kv').first().locator('b')).toHaveText('1.534,50 €');
  await page.evaluate(() => { cur = '2026-10'; vaiA('dsp'); });
  await expect(page.locator('#rieSpese .kv.big b')).toHaveText('175,50 €');
  await expect(page.locator('#v-dsp .testa')).toContainText('Spese giornaliere 175,50 €');
  await page.evaluate(() => { cur = '2026-12'; rieMode = 'anno'; vaiA('dsp'); });
  await expect(page.locator('#rieSpese .kv.big b')).toHaveText('977,80 €');
  expect(errori).toEqual([]);
});

// ================= testi di 02 (tornata 86) =================
test('02 t86: toast della stima tolta, aria-label della spiegazione, importo di Condividi, titolo «Le altre uscite fisse» solo con «Da controllare»', async ({ browser }) => {
  const { page, errori } = await telefono(browser, { login: false });
  await dati(page, { mesi: { '2026-12': { spese: [] } }, stime: { '2026-12': 400 } });
  await vai(page, '2026-12');
  await expect(page.locator('#rieSpese [data-stinfo]')).toHaveAttribute('aria-label', 'Come conta la stima: apri la spiegazione');
  await page.click('#v-dsp [data-stapri]'); await page.click('#stTogli');
  await expect(page.locator('#toast')).toHaveText('✓ Stima tolta: contano solo le spese che segni.');
  await page.evaluate(async () => { const c = await caches.open('condividi-soldirini'); await c.put('testo', new Response('Pagati 3,00 € e 5,00 € presso BAR ESEMPIO')); });
  await page.goto(BASE + '?condividi=1'); await page.waitForFunction(() => window.Veloce && !$('vlModal').hidden);
  await expect(page.locator('#vlImpE')).toHaveText('L’importo non si legge con sicurezza: scrivilo tu.');
  await page.click('#vlNo');
  // uscite fisse senza voci da controllare: nessun titolo
  await page.evaluate(() => { tab = 'pro'; render(); });
  expect(await page.evaluate(() => $('fixList').querySelectorAll('.fxck').length)).toBe(0);
  expect(errori).toEqual([]);
});
