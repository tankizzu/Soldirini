// O4 · P.IVA ordinaria: stima dell'anno in Tasse e Scadenze, totale da mettere da parte (prototipo di 02 approvato da Ste il 23/12,
// stile-scena/prototipo-stima-ordinario; regole di 04, consegne/04-regole-piva-ordinaria-2026-12-22.md). I numeri sono quelli del
// prototipo: 30.000 € di compensi, 2.000 € di spese, Gestione separata. Il numero 78 è provvisorio: lo dà 00. Dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { nuovoDispositivo } = require('./helpers/app');
const { OGGI, anno } = require('./helpers/ordinario');

const apriTasse = page => page.evaluate(() => { vaiA('tas'); for (const d of document.querySelectorAll('#tasList details[data-fold^="tas:piva"]')) d.open = true; });
const righe = loc => loc.evaluate(t => [...t.querySelectorAll(':scope > .kv, :scope > div > .kv')].map(r => r.innerText.replace(/\s+/g, ' ').trim()));

test.describe('O4 · stima dell’ordinario (numeri del prototipo)', () => {
  test('calcolo: IVA, IRPEF, contributi, acconti e scadenze come nel prototipo; totale da mettere da parte senza gli acconti del 2027', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await anno(page);
    const r = await page.evaluate(() => { const A = Piva.ordDi(2026);
      return { conti: [A.compensi, A.costo, A.redditoLav, A.contributi, A.versati, A.complessivo, A.lorda, A.detrazione, A.ritenute, A.add, A.giaPagati, A.ancora, A.conIva],
        iva: A.iva.righe.map(r => [r.titolo, r.importo, r.data, r.pagato]), ivaTot: [A.iva.debito, A.iva.detraibile, A.iva.totale, A.iva.ancora],
        dopo: A.dopo.map(a => [a.titolo, a.importo, a.data]), totDopo: A.totDopo,
        scad: Piva.scadenzeOrd(2027).filter(v => v.data < '2027-12-01').map(v => [v.titolo, v.data, v.importo, v.sotto2 || '']), daParte: (D => [D.tot, D.ordIva, D.ordAltro, D.acconti])(stimaTasse('2026').daParte) };
    });
    expect(r.conti).toEqual([30000, 2000, 28000, 7299.6, 6500, 21500, 4945, 500, 3000, 543.95, 6200, 3088.55, 4792.35]);
    expect(r.iva).toEqual([['1° trimestre', 1474.6, '2026-05-18', true], ['2° trimestre', 1706.9, '2026-08-20', true], ['3° trimestre', 1464.5, '2026-11-16', true],
      ['Acconto di dicembre', 1320, '2026-12-28', false], ['4° trimestre e saldo', 383.8, '2027-03-16', false]]);
    expect(r.ivaTot).toEqual([6600, 300, 6349.8, 1703.8]);
    expect(r.dopo).toEqual([['IRPEF · 1° acconto', 722.5, '2027-06-30'], ['IRPEF · 2° acconto', 722.5, '2027-11-30'], ['INPS · 1° acconto', 2919.84, '2027-06-30'], ['INPS · 2° acconto', 2919.84, '2027-11-30'], ['Addizionale comunale · acconto', 51.6, '2027-06-30']]); // 80 · M2: 30% della comunale (21.500 × 0,8%)
    expect(r.totDopo).toBe(7336.28);
    expect(r.scad).toEqual([['IVA del 4° trimestre e saldo', '2027-03-16', 383.8, ''], ['Dichiarazione IVA', '2027-04-30', null, 'La manda il commercialista'],
      ['Saldo 2026 e 1° acconto 2027', '2027-06-30', 6686.65, 'IRPEF, addizionali e INPS'], ['Addizionale comunale · acconto', '2027-06-30', 51.6, '30% della comunale del 2026'], ['2° acconto 2027', '2027-11-30', 3642.34, 'IRPEF e INPS']]);
    expect(r.daParte).toEqual([4792.35, 1703.8, 3088.55, 0]); // punto 4 del prototipo: gli acconti del 2027 restano fuori
    expect(errori).toEqual([]);
  });

  test('Tasse: «IVA del 2026», «Partita IVA · ordinario», «Acconti del 2026» e «Acconti per il 2027» con i testi del prototipo', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await anno(page); await apriTasse(page);
    const iva = page.locator('details[data-fold="tas:pivaiva"]'), pv = page.locator('details[data-fold="tas:piva"]'), acc = page.locator('details[data-fold="tas:pivaacc"]'), dopo = page.locator('details[data-fold="tas:pivadopo"]');
    await expect(page.locator('#tasList > details[data-fold^="tas:piva"]')).toHaveCount(4);
    await expect(iva.locator('summary')).toContainText('IVA del 2026stima'); await expect(iva.locator('summary .sum')).toHaveText('1.703,80 €');
    await expect(iva.locator('.hero')).toHaveText(/^Ancora da versare\s*1\.703,80\s€\s*Prossimo, entro il 28\/12\s*1\.320,00\s€$/);
    expect(await righe(iva)).toEqual(['1° trimestre Pagato il 18/5 1.474,60 €', '2° trimestre Pagato il 20/8 1.706,90 €', '3° trimestre Pagato il 16/11 1.464,50 €',
      'Acconto di dicembre Entro il 28/12, tra 5 giorni · 88% dell’IVA di fine 2025 1.320,00 €', '4° trimestre e saldo Entro il 16/3/2027 · già tolto l’acconto 383,80 €', 'IVA da versare per il 2026 6.349,80 €']);
    await expect(iva.locator('.pvo small.vic')).toHaveCount(1); // l'acconto, tra 5 giorni, in arancione
    await expect(iva.locator('p.pvsm')).toHaveText('È l’IVA delle tue fatture (6.600,00 €) meno quella delle spese dell’attività (300,00 €), più l’1% di interessi ogni 3 mesi. Non sono soldi tuoi: li hai incassati per lo Stato.');
    await expect(iva.locator('.spaVedi')).toHaveText('Vedi le spese dell’attività');
    await expect(pv.locator('summary')).toContainText('Partita IVA · ordinariostima'); await expect(pv.locator('summary .sum')).toHaveText('3.088,55 €');
    await expect(pv.locator('.hero')).toHaveText(/^2026\s*Ancora da pagare: 3\.088,55\s€\s*Con l’IVA da versare\s*4\.792,35 €$/);
    expect(await righe(pv)).toEqual(['Compensi entrati nel 2026, senza IVA 30.000,00 €', 'Spese dell’attività che contano − 2.000,00 €', 'Reddito dell’attività 28.000,00 €', 'Contributi Gestione separata (26,07%) 7.299,60 €',
      'Reddito per l’IRPEF 21.500,00 €', 'IRPEF 4.945,00 €', 'Detrazione per lavoro autonomo − 500,00 €', 'Ritenute trattenute dai clienti − 3.000,00 €', 'Addizionali regionale e comunale 543,95 €',
      'Acconti del 2026 già pagati − 6.200,00 €', 'Ancora da pagare per il 2026 3.088,55 €']);
    await expect(pv.locator('p.pvsm')).toHaveText(['È il reddito meno i contributi pagati nel 2026 (6.500,00 €).', 'IRPEF, addizionali e contributi: il saldo si paga entro il 30/6/2027. L’IRAP i professionisti non la pagano più dal 2022.']);
    await expect(pv.locator('.note')).toHaveText('È una stima con le regole del 2026: verifica con il commercialista.');
    await expect(acc.locator('summary .sum')).toHaveText('6.200,00 € pagati');
    expect(await righe(acc)).toEqual(['IRPEF · 1° acconto Pagato il 20/7 500,00 €', 'IRPEF · 2° acconto Pagato il 30/11 500,00 €', 'INPS · 1° acconto Pagato il 20/7 2.600,00 €', 'INPS · 2° acconto Pagato il 30/11 2.600,00 €',
      'Addizionale comunale · acconto ⚠ Scaduto il 20/7: di solito si paga insieme al saldo. Se l’hai già pagato, tocca l’interruttore. · 30% della comunale del 2025 44,24 €']); // 80 · M2: (24.932,90 − contributi stimati 6.499,60) × 0,8% × 30% (dati scritti del 2025, 04)
    await expect(dopo.locator('summary')).toContainText('Acconti per il 2027stima'); await expect(dopo.locator('summary .sum')).toHaveText('7.336,28 €');
    expect(await righe(dopo)).toEqual(['IRPEF · 1° acconto Entro il 30/6/2027 722,50 €', 'IRPEF · 2° acconto Entro il 30/11/2027 722,50 €', 'INPS · 1° acconto Entro il 30/6/2027 · 40% dei contributi 2.919,84 €', 'INPS · 2° acconto Entro il 30/11/2027 · 40% dei contributi 2.919,84 €',
      'Addizionale comunale · acconto Entro il 30/6/2027 · 30% della comunale del 2026 51,60 €']);
    await expect(dopo.locator('.note')).toHaveCount(0); await expect(dopo.locator('p.pvsm', { hasText: 'due metà' })).toHaveText('Gli acconti sono in due metà uguali, come per chi ha gli ISA. Se il commercialista ti dice 40% e 60%, cambia solo la divisione: il totale resta questo.'); // 79 · B1 (02)
    await expect(dopo.locator('p.pvsm', { hasText: 'Calcolati dalla stima' })).toHaveText('Calcolati dalla stima del 2026. Il 30/6/2027 paghi insieme il saldo del 2026 e il 1° acconto: mettili da parte prima.');
    // riquadro in cima: il totale con la partita IVA dentro, senza la riga «Senza la Partita IVA»
    const tb = page.locator('#v-tas > #tasBox');
    await expect(tb.locator('small.tit')).toHaveText('Da mettere da parte'); await expect(tb.locator('small.senza')).toHaveCount(0);
    await expect(tb).toContainText('comprende la partita IVA: 1.703,80 € di IVA e 3.088,55 € di IRPEF, addizionali e contributi');
    expect(errori).toEqual([]);
  });

  test('«Pagato»: l’interruttore dell’acconto IVA cambia «Ancora da versare», il totale e le Scadenze; si toglie com’era', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await anno(page); await apriTasse(page);
    const iva = page.locator('details[data-fold="tas:pivaiva"]');
    const sw = iva.locator('[data-pvsp="ivaacc"]');
    await expect(sw).toHaveAttribute('aria-label', 'Pagato: Acconto di dicembre, 1.320,00 €, entro il 28/12/2026');
    await sw.check();
    await expect(page.locator('details[data-fold="tas:pivaiva"] .hero')).toHaveText(/^Ancora da versare\s*383,80\s€\s*Prossimo, entro il 16\/3\/2027\s*383,80\s€$/);
    expect(await page.evaluate(() => [Piva.spunte(2026).ivaacc, stimaTasse('2026').daParte.tot])).toEqual([true, 3472.35]);
    await page.locator('details[data-fold="tas:pivaiva"] [data-pvsp="ivaacc"]').uncheck();
    expect(await page.evaluate(() => [Piva.spunte(2026).ivaacc, stimaTasse('2026').daParte.tot])).toEqual([undefined, 4792.35]);
    expect(errori).toEqual([]);
  });

  test('Scadenze: l’acconto IVA in cima, foglio con le voci della partita IVA e la nota; «Fatto» su «Saldo e 1° acconto» segna saldo e acconti', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await anno(page); await page.evaluate(() => vaiA('tas'));
    const pr = page.locator('.srBlocco.scad .scr').first();
    await expect(pr).toContainText('Acconto IVA'); await expect(pr.locator('small.vic')).toHaveText('Entro il 28 dicembre, tra 5 giorni');
    await page.click('.srBlocco [data-scztutte]');
    const m = page.locator('#sczBody');
    await expect(m.locator('.scr b')).toContainText(['Acconto IVA', 'IVA del 4° trimestre e saldo', 'Dichiarazione IVA', 'Saldo 2026 e 1° acconto 2027', '2° acconto 2027']);
    await expect(m.locator('.scr', { hasText: 'Dichiarazione IVA' })).toContainText('La manda il commercialista');
    await expect(m.locator('.scr', { hasText: 'Saldo 2026 e 1° acconto 2027' })).toContainText('IRPEF, addizionali e INPS');
    await expect(m.locator('.scr', { hasText: 'Saldo 2026 e 1° acconto 2027' }).locator('> .scimp')).toHaveText('6.686,65\u00a0€');
    await expect(m.locator('p.scintro').last()).toHaveText('Gli importi sono stime e si aggiornano con le fatture e le spese che segni.');
    await m.locator('.scr', { hasText: 'Saldo 2026 e 1° acconto 2027' }).locator('[data-sczseg]').check();
    expect(await page.evaluate(() => [Piva.spunte(2026).osaldo, Piva.spunte(2027).oi1, Piva.spunte(2027).oc1, Piva.ordDi(2026).ancora])).toEqual([true, true, true, 44.24]); // 80: resta l’acconto della comunale del 2026, non segnato
    await m.locator('.scr', { hasText: 'Saldo 2026 e 1° acconto 2027' }).locator('[data-sczseg]').uncheck();
    expect(await page.evaluate(() => [Piva.spunte(2026).osaldo, Piva.spunte(2027).oi1, Piva.ordDi(2026).ancora])).toEqual([undefined, undefined, 3088.55]);
    expect(errori).toEqual([]);
  });
});

test.describe('O4 · casi', () => {
  test('senza dati del 2025 e senza l’anno prima nell’app: acconti da scrivere, con il pulsante; mensile senza l’1%', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await anno(page, { spunte: {}, dati: {} });
    await page.evaluate(() => { D().piva.conf.ivaPer = 'mens'; changed(); });
    await apriTasse(page);
    const acc = page.locator('details[data-fold="tas:pivaacc"]');
    await expect(acc).toContainText('Per calcolare gli acconti scrivi l’IRPEF e il reddito del 2025.');
    await expect(acc.getByRole('button', { name: 'Scrivi i dati del 2025' })).toBeVisible();
    const iva = page.locator('details[data-fold="tas:pivaiva"]');
    await expect(iva.locator('p.pvsm')).toHaveText('È l’IVA delle tue fatture (6.600,00 €) meno quella delle spese dell’attività (300,00 €). Non sono soldi tuoi: li hai incassati per lo Stato.');
    expect(await page.evaluate(() => { const A = Piva.ordDi(2026); return [A.iva.righe.length, A.iva.acconto, A.mancano, A.versati]; })).toEqual([12, 0, true, 0]);
    await expect(iva.locator('.kv', { hasText: 'Gennaio' })).toHaveText('GennaioNiente da versare · entro il 16/20,00 €'); // nessuna fattura a gennaio
    await expect(iva.locator('.kv', { hasText: 'Febbraio' })).toHaveText('Febbraio⚠ Scaduto il 16/3: se l’hai già pagato, tocca l’interruttore.1.460,00 €'); // ogni mese: niente 1%
    expect(errori).toEqual([]);
  });

  test('primo anno; cassa professionale; con lo stipendio la riga sull’IRPEF di tutti i redditi', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await anno(page, { spunte: {}, dati: {} });
    await page.evaluate(() => { D().piva.conf.anno = '2026'; changed(); });
    await apriTasse(page);
    await expect(page.locator('details[data-fold="tas:pivaacc"]')).toContainText('Primo anno: quest’anno non ci sono acconti da pagare.');
    await expect(page.locator('details[data-fold="tas:pivaacc"] summary .sum')).toHaveText('Nessun acconto');
    await expect(page.locator('details[data-fold="tas:piva"]')).toContainText('Il primo anno i contributi non si tolgono dal reddito');
    expect(await page.evaluate(() => [Piva.ordDi(2026).iva.acconto, Piva.ordDi(2025)])).toEqual([0, null]);
    await page.evaluate(() => { Object.assign(D().piva.conf, { anno: '2019', prev: 'cassa', cassaAnno: 3000 }); D().lavori = { l1: { id: 'l1', nome: 'Lavoro', tipoRapporto: 'dip', updatedAt: 1 } }; changed(); });
    await apriTasse(page);
    const pv = page.locator('details[data-fold="tas:piva"]');
    await expect(pv.locator('.kv', { hasText: 'Contributi della cassa' })).toContainText('3.000,00 €');
    await expect(pv).toContainText('Li paghi alla tua cassa: si tolgono dal reddito, ma non sono in questo conto.');
    await expect(pv).toContainText('IRPEF e addizionali: il saldo si paga entro il 30/6/2027.');
    await expect(pv.locator('.note.pvavv').first()).toHaveText('⚠ Mancano i dati dello stipendio: questa stima conta solo la Partita IVA. Con tutti i redditi insieme puoi dover pagare molto di più. Segna le buste paga o la CU, oppure chiedi al commercialista.'); // 79 (02, testo c): lavoro senza buste né CU
    expect(await page.evaluate(() => Piva.ordDi(2026).dopo.some(a => a.tipo === 'inps'))).toBe(false);
    expect(errori).toEqual([]);
  });

  test('Impostazioni: «Dati del 2025» dell’ordinario con l’IVA del 4° trimestre; si salva, errore sull’importo, la copia tiene solo un numero', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await anno(page, { spunte: {}, dati: {} });
    await page.evaluate(() => Piva.vaiImpostazioni('dati'));
    const box = page.locator('#pivaBox');
    await expect(box.locator('#pvDati h4')).toHaveText('Dati del 2025');
    await expect(box.locator('#pvDati label')).toHaveText(['Contributi già pagati nel 2026', 'IRPEF del 2025, tolte detrazioni e ritenute', 'Reddito dell’attività del 2025', 'IVA del 4° trimestre del 2025']);
    await box.locator('#pvIvaPrec').fill('15x'); await box.locator('#pvIvaPrec').blur();
    await expect(box.locator('#pvIvaPrecErr')).toHaveText('Scrivi un importo, per esempio 2910 o 2910,50.');
    await box.locator('#pvIvaPrec').fill('1.500,00'); await box.locator('#pvImpPrec').fill('1000'); await box.locator('#pvRedPrec').fill('24932,90'); await box.locator('#pvVersati').fill('6500');
    await page.click('#pvSalva');
    expect(await page.evaluate(() => { const d = D().piva.y2026; return [d.ivaPrec, d.impPrec, d.redPrec, d.versati, Piva.ordDi(2026).iva.acconto]; })).toEqual([1500, 1000, 24932.9, 6500, 1320]);
    const c = await page.evaluate(() => { const v = () => ({ impost: {}, piva: {} }); const p = x => CopiaCalc.pulisci({ piva: { conf: { regime: 'ord', updatedAt: 1 }, y2026: { ivaPrec: x, updatedAt: 1 } } }, Date.now(), v).piva.y2026.ivaPrec;
      return [p(1500), p('<b>'), p(-1), p(1e9)]; });
    expect(c).toEqual([1500, undefined, undefined, undefined]);
    expect(errori).toEqual([]);
  });

  test('Riepilogo: il pulsante Tasse dice quanto manca con l’IVA; il forfettario resta com’era', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await anno(page);
    await page.evaluate(() => { tab = 'rie'; render(); });
    await expect(page.locator('.subnav button[data-goto="tas"] .tx small')).toHaveText('Partita IVA: ancora 4.792,35 € (stima)');
    expect(errori).toEqual([]);
  });
});
