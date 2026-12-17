// 51 · soglie dell'anno con i soldi davvero entrati; per i soldi di un progetto non ancora arrivati si sceglie il mese previsto
// (scelta di Ste del 17/12/2026: «Solo entrati + data prevista»; principio di cassa). Dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { nuovoDispositivo } = require('./helpers/app');

const OGGI = '2026-12-11T08:00:00+01:00';
// un progetto «prestazione occasionale» con un'attività per mese (lordi), pagato di solito nello stesso mese
async function base(page, mesi, pag = {}) {
  await page.evaluate(([mesi, pag]) => {
    DB.data = emptyData(); DB.meta.seq = (DB.meta.seq || 0) + 1;
    const p = nuovoProgetto(); p.id = 'corsi'; p.nome = 'Corsi Prova'; p.ore.attivo = true; p.ore.categoria = 'occasionale'; p.ore.ritenuta = 20; p.rimborso.attivo = false; D().progetti.corsi = p;
    for (const [ym, lordo] of mesi) D().eventi['e' + ym] = { id: 'e' + ym, pid: 'corsi', data: ym + '-10', tipo: 'altro', titolo: '', ore: true, fasce: [], fisso: String(lordo), rimborso: false, spese: [], created: 1, updatedAt: 1 };
    D().pagamenti = {}; for (const [k, v] of Object.entries(pag)) D().pagamenti[k] = Object.assign({ updatedAt: 1 }, v);
    DB.meta.seq++; cur = '2026-12';
  }, [mesi, pag]);
}
const soglia = (page, y) => page.evaluate(y => soglieAnno(y).filter(s => s.cat === 'occasionale').map(s => [s.usato, s.arrivo])[0], y);

test.describe('51 · principio di cassa per i progetti', () => {
  test('conti: le soglie contano solo gli entrati; il mese previsto sposta i soldi (anche tasse ed elenco)', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { telefono: false, ora: OGGI });
    // ottobre entrato a ottobre, novembre non ancora entrato (previsto da progetto: novembre)
    await base(page, [['2026-10', 1000], ['2026-11', 800]], { 'corsi|2026-10|o': { pagato: true, data: '2026-10-28' } });
    expect(await soglia(page, '2026')).toEqual([1000, 800]);
    expect(await page.evaluate(() => aggrega('2026').tot.lordo)).toBe(1800);
    // novembre previsto a gennaio 2027: esce dal 2026 (soglie, aggrega, elenco) ed entra nel 2027
    await page.evaluate(() => { D().pagamenti['corsi|2026-11|o'] = { pagato: false, data: '', prevista: '2027-01', updatedAt: 2 }; });
    expect(await soglia(page, '2026')).toEqual([1000, 0]);
    expect(await page.evaluate(() => [aggrega('2026').tot.lordo, aggrega('2027').tot.lordo, meseIncasso('corsi', '2026-11', 'o')])).toEqual([1000, 800, '2027-01']);
    expect(await soglia(page, '2027')).toEqual([0, 800]);
    expect(await page.evaluate(() => elencoPagamenti('2027').map(i => [i.ym, i.mi, i.data, i.prev]))).toEqual([['2026-11', '2027-01', null, true]]);
    // entrati davvero (a dicembre): la data vince sul mese previsto
    await page.evaluate(() => { D().pagamenti['corsi|2026-11|o'] = { pagato: true, data: '2026-12-05', updatedAt: 3 }; });
    expect(await soglia(page, '2026')).toEqual([1800, 0]);
    // un mese previsto scritto male non conta
    await page.evaluate(() => { D().pagamenti['corsi|2026-11|o'] = { pagato: false, data: '', prevista: '2027-13', updatedAt: 4 }; });
    expect(await page.evaluate(() => meseIncasso('corsi', '2026-11', 'o'))).toBe('2026-11');
    expect(errori).toEqual([]);
  });

  test('Tasse › Soglie: «Già entrati» e «In arrivo»; la barra piena è solo degli entrati; l’avviso guarda gli entrati', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { telefono: false, ora: OGGI });
    await base(page, [['2026-10', 4000], ['2026-11', 1500]], { 'corsi|2026-10|o': { pagato: true, data: '2026-10-28' } });
    await page.evaluate(() => { vaiA('tas'); document.querySelectorAll('#tasList details, #tasComm details').forEach(d => d.open = true); });
    const sg = page.locator('details[data-fold="tasc:Soglie dell’anno"]');
    await expect(sg).toContainText('Già entrati4.000,00 €');
    await expect(sg).toContainText('In arrivo nel 20261.500,00 €');
    const occ = sg.locator('.soglia').filter({ has: page.locator('.meter i.arr') }).first();
    await expect(occ.locator('.sh span')).toHaveText('4.000,00 € di 5.000,00 €');
    await expect(occ.locator('small')).toContainText('Con quelli in arrivo nel 2026 (1.500,00 €) arriveresti a 5.500,00 €: 500,00 € oltre la soglia.');
    await expect(occ).not.toHaveClass(/\bbad\b/); await expect(occ).toHaveClass(/\bprev\b/); // 02: oltre solo con quelli in arrivo = arancione (warn), non rosso
    const col = v => page.evaluate(v => { const x = document.createElement('i'); x.style.color = `var(${v})`; document.body.append(x); const c = getComputedStyle(x).color; x.remove(); return c; }, v);
    expect(await occ.locator('.sh b').evaluate(e => getComputedStyle(e).color)).toBe(await col('--warn'));
    await expect(occ.locator('.meter')).toHaveAttribute('aria-label', '4.000,00 € entrati e 1.500,00 € in arrivo su 5.000,00 €');
    await expect(sg.locator('.kv.big span').first()).toHaveText('Compensi lordi del 2026 (con quelli in arrivo)');
    expect(errori).toEqual([]);
  });

  test('finestra «Entrati» (02): «Sono entrati» o «Non ancora arrivati» con 4 mesi; un solo Salva; si toglie', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { telefono: false, ora: OGGI });
    await base(page, [['2026-11', 800]]);
    await page.evaluate(() => Entrate.apri('prog|corsi|2026-11|o'));
    // di partenza «Sono entrati» con la data; un solo pulsante Salva
    await expect(page.locator('#enStato [data-enst="si"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#enData')).toBeVisible(); await expect(page.locator('#enPrevBox')).toBeHidden();
    await expect(page.locator('#enModal button:has-text("Salva")')).toHaveCount(1);
    await page.click('#enStato [data-enst="no"]');
    await expect(page.locator('#enData')).toBeHidden(); await expect(page.locator('#enImpL')).toContainText('Quanto arriverà');
    await expect(page.locator('#enImp')).toHaveJSProperty('readOnly', true);
    await expect(page.locator('#enPrevMesi [data-enmese]')).toHaveText(['Dicembre 2026', 'Gennaio 2027', 'Febbraio 2027', 'Marzo 2027']);
    await page.click('#enPrevMesi [data-enmese="2027-01"]'); await page.click('#enSave');
    await expect(page.locator('#enModal')).toBeHidden();
    await expect(page.locator('#toast')).toHaveText('Previsti per gennaio 2027: contano nel 2027.');
    expect(await page.evaluate(() => { const g = D().pagamenti['corsi|2026-11|o']; return [g.pagato, g.data, g.prevista]; })).toEqual([false, '', '2027-01']);
    // riaperta: «Non ancora arrivati» e il mese scelto; tolto il mese e salvato, il mese previsto sparisce
    await page.evaluate(() => Entrate.apri('prog|corsi|2026-11|o'));
    await expect(page.locator('#enStato [data-enst="no"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#enPrevMesi .chip.on')).toHaveText('Gennaio 2027');
    await page.click('#enPrevMesi [data-enmese="2027-01"]'); await page.click('#enSave');
    await expect(page.locator('#toast')).toHaveText('Tolto il mese previsto.');
    expect(await page.evaluate(() => 'prevista' in D().pagamenti['corsi|2026-11|o'])).toBe(false);
    // «Sono entrati» salva la data come prima
    await page.evaluate(() => Entrate.apri('prog|corsi|2026-11|o')); await page.click('#enSave');
    expect(await page.evaluate(() => D().pagamenti['corsi|2026-11|o'].pagato)).toBe(true);
    // già entrati: la scelta non c'è
    await page.evaluate(() => Entrate.apri('prog|corsi|2026-11|o'));
    await expect(page.locator('#enStato')).toBeHidden(); await expect(page.locator('#enPrevBox')).toBeHidden();
    expect(errori).toEqual([]);
  });

  test('il pulsante «Data» dell’elenco dei pagamenti apre la stessa finestra, con il mese previsto', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { telefono: false, ora: OGGI });
    await base(page, [['2026-11', 800]]);
    await page.evaluate(() => chiediPagamento('corsi|2026-11|o'));
    await page.click('#enStato [data-enst="no"]'); await page.click('#enPrevMesi [data-enmese="2027-02"]'); await page.click('#enSave');
    expect(await page.evaluate(() => [D().pagamenti['corsi|2026-11|o'].prevista, elencoPagamenti('2027').map(i => i.prev)])).toEqual(['2027-02', [true]]);
    expect(errori).toEqual([]);
  });

  test('N1 (04, ok di Ste): mese previsto già passato → «sono arrivati?»; si segnano entrati o si sposta il mese', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { telefono: false, ora: OGGI });
    await base(page, [['2026-10', 800]], { 'corsi|2026-10|o': { pagato: false, data: '', prevista: '2026-11' } });
    await page.evaluate(() => { vaiA('rie'); render(); });
    const riga = page.locator('#rieIn .ir').filter({ hasText: 'Compensi di' }).first();
    await expect(riga).toContainText('⚠ Previsti per novembre 2026: sono arrivati?');
    await expect(riga).not.toContainText('previsti a');
    await page.evaluate(() => vaiA('inc')).catch(() => {});
    expect(await page.evaluate(() => document.querySelector('[data-pag="corsi|2026-10|o"]')?.closest('.due')?.textContent || '')).toContain('⚠ Previsti per novembre 2026: sono arrivati?');
    await page.evaluate(() => vaiA('rie'));
    // la finestra lo chiede e parte da «Sono entrati»
    await riga.locator('[data-en]').click();
    await expect(page.locator('#enPrevPass')).toHaveText('Erano previsti per novembre 2026: sono arrivati? Se sì, scrivi quando. Se no, scegli un altro mese.');
    await expect(page.locator('#enStato [data-enst="si"]')).toHaveAttribute('aria-pressed', 'true');
    // non ancora: si sposta il mese (solo da questo in poi)
    await page.click('#enStato [data-enst="no"]');
    await expect(page.locator('#enPrevMesi [data-enmese]').first()).toHaveText('Dicembre 2026');
    await page.click('#enPrevMesi [data-enmese="2027-01"]'); await page.click('#enSave');
    expect(await page.evaluate(() => D().pagamenti['corsi|2026-10|o'].prevista)).toBe('2027-01');
    await page.evaluate(() => Entrate.apri('prog|corsi|2026-10|o'));
    await expect(page.locator('#enPrevPass')).toBeHidden(); await page.click('#enClose');
    // passato di nuovo e segnati come entrati: la domanda sparisce
    await page.evaluate(() => { D().pagamenti['corsi|2026-10|o'].prevista = '2026-11'; render(); });
    await page.evaluate(() => Entrate.apri('prog|corsi|2026-10|o')); await expect(page.locator('#enPrevPass')).toBeVisible();
    await page.click('#enSave');
    expect(await page.evaluate(() => [D().pagamenti['corsi|2026-10|o'].pagato, 'prevista' in D().pagamenti['corsi|2026-10|o']])).toEqual([true, false]);
    await expect(page.locator('#rieIn')).not.toContainText('sono arrivati?');
    // un mese previsto futuro non chiede niente
    await page.evaluate(() => { D().pagamenti['corsi|2026-10|o'] = { pagato: false, data: '', prevista: '2026-12', updatedAt: 9 }; render(); });
    await page.evaluate(() => Entrate.apri('prog|corsi|2026-10|o')); await expect(page.locator('#enPrevPass')).toBeHidden();
    expect(errori).toEqual([]);
  });

  test('compensi sportivi oltre 15.000 €: nota sulla ritenuta a scaglioni (Ste, 17/12/2026)', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { telefono: false, ora: OGGI });
    const prova = async (lordo, pagati) => { await base(page, [['2026-10', lordo]], pagati ? { 'corsi|2026-10|o': { pagato: true, data: '2026-10-28' } } : {});
      await page.evaluate(() => { D().progetti.corsi.ore.categoria = 'sportivo'; DB.meta.seq++; vaiA('tas'); render(); document.querySelectorAll('#tasList details, #tasComm details').forEach(d => d.open = true); }); };
    await prova(14000, true); await expect(page.locator('#notaSport15')).toHaveCount(0);
    await prova(16000, true); await expect(page.locator('#notaSport15')).toContainText('l’IRPEF a scaglioni con le detrazioni, come sullo stipendio');
    await prova(16000, false); await expect(page.locator('#notaSport15')).toHaveCount(1); // anche solo con quelli in arrivo
    expect(errori).toEqual([]);
  });
});

test.describe('51 · regola del 12 gennaio per i progetti sportivi (scelta di Ste del 17/12/2026, 07 e 04)', () => {
  test('sportivi: pagati entro il 12 gennaio contano nell’anno del lavoro; occasionali a cassa pura; il mese d’incasso non cambia', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { telefono: false, ora: '2027-01-20T08:00:00+01:00' });
    await page.evaluate(() => {
      DB.data = emptyData(); DB.meta.seq = (DB.meta.seq || 0) + 1;
      for (const [id, cat] of [['sp', 'sportivo'], ['oc', 'occasionale']]) { const p = nuovoProgetto(); p.id = id; p.nome = 'Prova ' + id; p.ore.attivo = true; p.ore.categoria = cat; p.ore.ritenuta = 20; p.rimborso.attivo = false; p.pagamento = { ritardo: 1 }; D().progetti[id] = p;
        D().eventi['e' + id] = { id: 'e' + id, pid: id, data: '2026-12-10', tipo: 'altro', titolo: '', ore: true, fasce: [], fisso: '300', rimborso: false, spese: [], created: 1, updatedAt: 1 }; }
      D().pagamenti = {}; DB.meta.seq++; cur = '2027-01';
    });
    const anni = () => page.evaluate(() => ['sp', 'oc'].map(id => [meseIncasso(id, '2026-12', 'o'), PC().meseFiscale(ctxProg(), id, '2026-12', 'o')]));
    const setP = v => page.evaluate(v => { for (const id of ['sp', 'oc']) D().pagamenti[id + '|2026-12|o'] = Object.assign({ updatedAt: Date.now() }, v); }, v);
    // non ancora entrati, previsti dal progetto a gennaio: lo sportivo resta nel 2026 (scelta prudente), l'occasionale va nel 2027
    expect(await anni()).toEqual([['2027-01', '2026-12'], ['2027-01', '2027-01']]);
    // entrati il 10 gennaio: sportivo 2026, occasionale 2027
    await setP({ pagato: true, data: '2027-01-10' });
    expect(await anni()).toEqual([['2027-01', '2026-12'], ['2027-01', '2027-01']]);
    const lordi = await page.evaluate(() => [aggrega('2026').per.sp.lordo, aggrega('2027').per.sp.lordo, aggrega('2026').per.oc.lordo, aggrega('2027').per.oc.lordo, elencoPagamenti('2026').map(i => i.pid)]);
    expect(lordi[0]).toBeGreaterThan(0); expect(lordi[1]).toBe(0); expect(lordi[2]).toBe(0); expect(lordi[3]).toBeGreaterThan(0); expect(lordi[4]).toEqual(['sp']);
    expect(await page.evaluate(() => soglieAnno('2026').filter(s => s.cat === 'sportivo').every(s => s.usato > 0))).toBe(true);
    // entrati il 13 gennaio: tutti e due nel 2027
    await setP({ pagato: true, data: '2027-01-13' });
    expect(await anni()).toEqual([['2027-01', '2027-01'], ['2027-01', '2027-01']]);
    // mese previsto febbraio: 2027
    await setP({ pagato: false, data: '', prevista: '2027-02' });
    expect(await anni()).toEqual([['2027-02', '2027-02'], ['2027-02', '2027-02']]);
    // finestra: la nota dello sport c'è solo per i compensi sportivi; il toast dice l'anno giusto
    await setP({ pagato: false, data: '' });
    await page.evaluate(() => Entrate.apri('prog|sp|2026-12|o')); await page.click('#enStato [data-enst="no"]');
    await expect(page.locator('#enPrevSport')).toBeVisible();
    await page.click('#enPrevMesi [data-enmese="2027-01"]'); await page.click('#enSave');
    await expect(page.locator('#toast')).toHaveText('Previsti per gennaio 2027: contano nel 2026.');
    await page.evaluate(() => Entrate.apri('prog|oc|2026-12|o')); await page.click('#enStato [data-enst="no"]');
    await expect(page.locator('#enPrevSport')).toBeHidden();
    expect(errori).toEqual([]);
  });
});
