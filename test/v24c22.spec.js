// 24c.22 · D-196 (altri dati della busta, gruppi A-E), R-SP-11 (conguaglio, anche a fine contratto: D-192, D-197, D-199),
// informativa di 03 (D1-D9). Solo dati inventati (D-089). I conti del conguaglio sono in stima-stipendio.spec.js; qui lettura,
// finestra della busta, dati salvati e testi. Oggi fisso: 29/11/2026.
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');
const { creaAlapagwin, leggiAlapagwin } = require('./helpers/busta-alapagwin');

async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: '2026-11-29T10:00:00+01:00', telefono: true }); await accedi(d.page);
  await d.page.waitForFunction(() => window.Buste && window.PenCalc && window.Stip15 && window.stimaLavoro && window.Entrate);
  await dopoAvvio(d.page); return d;
}
// testo della busta finta: mai salvato (D5, D6, D9)
const VIETATI = ['FILCAMS', 'BIANCHI', 'GIULIA', 'BNCGLI', 'IT60X054', '01234567890', 'MALATT', 'SANITARIA', 'G123', 'VIA DELLE PROVE', 'ESEMPIO PRODUZIONI'];

test.describe('24c.22 · lettura della busta ALAPAGWIN (D-196, consegna 00 e regole di 04)', () => {
  test('busta completa: tutti i gruppi letti, PF solo come totale, niente testo della busta nei numeri restituiti', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const r = await leggiAlapagwin(page);
    expect(r).toMatchObject({ mese: '2026-10', lordo: 1926.03, trattenute: 413.57, netto: 1512.46, imponibilePrev: 1926.03, contribLav: 182.2,
      irpefMese: 175.15, detrLav: 160.68, p1: 17842.66, p4: 2490.97, p6: 912.3, p7: null, pfMese: 65.25,
      regDov: 328.13, regTratt: 298.3, regRata: 29.83, comDov: 73.81, comTratt: 67.1, comRata: 6.71, comAcc: null,
      giornate: 19, pagaGiorno: 101.37, straOre: null, tfrTot: 1987.36, fondoMese: 19.26, ferie: null, nonLetti: [], m14: false });
    const j = JSON.stringify(r).toUpperCase(); for (const v of VIETATI) expect(j).not.toContain(v);
    expect(Object.keys(r).filter(k => /malatt|sindac|iban|fiscale|nome/i.test(k))).toEqual([]);
    expect(errori).toEqual([]);
  });
  test('controlli «meglio vuoto che sbagliato» (BU-B2, BU-B3, BU-C3, BU-D2, BU-D3, P4, P6, PF illeggibile): il campo resta vuoto e va in nonLetti', async ({ browser }) => {
    const { page } = await telefono(browser);
    const b2 = await leggiAlapagwin(page, { netta: '2.404,00' }); expect(b2.irpefMese).toBeNull(); expect(b2.nonLetti).toContain('irpefMese');
    const b3 = await leggiAlapagwin(page, { lorda: '4.010,80' }); expect(b3.irpefMese).toBe(175.15); expect(b3.nonLetti).toEqual([]);
    const c3 = await leggiAlapagwin(page, { regTratt: '2.983,00' }); expect(c3).toMatchObject({ regDov: 328.13, regTratt: null, regRata: 29.83 }); expect(c3.nonLetti).toEqual(['regTratt']);
    const d2 = await leggiAlapagwin(page, { competenzeGiorni: '1.962,03' }); expect(d2).toMatchObject({ giornate: null, pagaGiorno: null }); expect(d2.nonLetti).toEqual(['giornate', 'pagaGiorno']);
    const d3 = await leggiAlapagwin(page, { ivs: '18,22' }); expect(d3.contribLav).toBeNull(); expect(d3.dubbi).toContain('contribLav');
    const p4 = await leggiAlapagwin(page, { pPagata: '24.909,70' }); expect(p4.p4).toBeNull(); expect(p4.p1).toBe(17842.66); expect(p4.nonLetti).toEqual(['p4']);
    const p6 = await leggiAlapagwin(page, { l207: '1.912,30' }); expect(p6.p6).toBeNull(); expect(p6.nonLetti).toEqual(['p6']);
    const pf = await leggiAlapagwin(page, { figli: '2O,58' }); expect(pf.pfMese).toBeNull(); expect(pf.nonLetti).toEqual(['pfMese']);
    const vuote = await leggiAlapagwin(page, { coniuge: '', figli: '' }); expect(vuote.pfMese).toBe(0); // righe dei familiari senza importi: 0, non un dubbio
  });
  test('quattordicesima nella busta (R-SP-7 bis): «I.F.N. MENS. SUPPL.» fuori da dicembre sì, a dicembre no; mai dal solo lordo', async ({ browser }) => {
    const { page } = await telefono(browser);
    expect((await leggiAlapagwin(page, { ifnSuppl: '1.587,64', periodo: 'LUGLIO 2026' })).m14).toBe(true);
    expect((await leggiAlapagwin(page, { ifnSuppl: '1.587,64', periodo: 'DICEMBRE 2026' })).m14).toBe(false);
    expect((await leggiAlapagwin(page, { periodo: 'LUGLIO 2026', totComp: '3.537,40' })).m14).toBe(false);
  });
  test('TeamSystem (busta finta a pezzi): IRPEF del mese, rate delle addizionali, ore festive; senza progressivi nessun numero dell\'anno e nessun ⚠', async ({ browser }) => {
    const { page } = await telefono(browser);
    const r = await page.evaluate(() => {
      const riga = (y, celle) => celle.flatMap(([t, x]) => { let xx = x; return t.split(' ').map(w => { const p = { t: w, x0: xx, x1: xx + w.length * 11, y0: y, y1: y + 20 }; xx += w.length * 11 + 11; return p; }); });
      const dx = (t, xr) => [t, xr - t.length * 11];
      const P = [...riga(120, [['MESE RETRIBUZIONE', 40], ['OTTOBRE 2026', 300]]),
        ...riga(205, [['0001', 40], ['RETRIBUZIONE ORDINARIA', 120], dx('140,00', 560), dx('18,64893', 700), dx('2.610,85', 1040)]),
        ...riga(239, [['0320', 40], ['MAGGIORAZIONE FESTIVO', 120], dx('8,00', 560), dx('2,33103', 700), dx('18,65', 1040)]),
        ...riga(273, [['0700', 40], ['IRPEF', 120], dx('318,68', 1190)]),
        ...riga(307, [['0710', 40], ['ADDIZIONALE REGIONALE', 120], dx('24,17', 1190)]),
        ...riga(341, [['0711', 40], ['ADDIZIONALE COMUNALE', 120], dx('5,93', 1190)]),
        ...riga(490, [['TOTALI', 120], dx('2.629,50', 1040), dx('348,78', 1190)]),
        ...riga(545, [['IMPONIBILE IRPEF', 40], dx('2.637,28', 400), ['NETTO BUSTA', 860], dx('2.280,72', 1190)]),
        ...riga(579, [['IRPEF NETTA', 40], dx('318,68', 400)])];
      const x = Buste.analizzaBusta(P); delete x.testo; return x; });
    expect(r).toMatchObject({ irpefMese: 318.68, regRata: 24.17, comRata: 5.93, regDov: null, regTratt: null, festOre: 8, p1: null, p4: null, pfMese: null, giornate: null, nonLetti: [] });
  });
});

test.describe('24c.22 · finestra della busta: «Altri dati» (02 §23, mockup A1-A7) e dati salvati (03 D1-D9)', () => {
  const LAV = page => page.evaluate(() => { const l = Stip15.nuovoLavoro('turni'); l.pagaMese = 'stesso'; l.id = 'lg'; l.nome = 'Troupe Esempio'; l.dal = '2026-03-01'; l.al = '';
    l.paga = { tipo: 'giornaliera', importo: '101.37', divisore: 168 }; D().lavori = { lg: l }; D().turni = {}; D().buste = {};
    const tipo = l.tipi.find(t => t.cat === 'lavoro').id; let n = 0;
    for (let g = 1; g <= 31 && n < 18; g++) { const iso = `2026-10-${String(g).padStart(2, '0')}`; if (new Date(iso + 'T12:00:00Z').getUTCDay() % 6 === 0) continue; const id = uid(); D().turni[id] = { id, lid: 'lg', data: iso, tipo, da: '', a: '', pausa: '', ore: '', nota: '', updatedAt: 1 }; n++; }
    changed(); });
  const carica = async (page, varianti) => { const b64 = await creaAlapagwin(page, varianti);
    await page.evaluate(() => Stip15.apriBusta('lg', '2026-10'));
    await page.setInputFiles('#bpFile', { name: 'busta-ottobre.pdf', mimeType: 'application/pdf', buffer: Buffer.from(b64, 'base64') });
    await expect(page.locator('#bpStep2')).toBeVisible(); };
  test('lettura con un dato dubbio: IRPEF del mese in vista, «Altri dati» chiusa con «⚠ 1 da controllare», campo vuoto con il ⚠; salvataggio senza testo della busta', async ({ browser }) => {
    const { page, errori } = await telefono(browser); await LAV(page);
    await carica(page, { pPagata: '24.909,70' });
    await expect(page.locator('#bp-irpefMese')).toHaveValue('175.15');
    await expect(page.locator('#bpS-irpefMese')).toHaveText('Le tasse sul reddito trattenute questo mese, dopo le detrazioni.');
    await expect(page.locator('#bpAltri')).not.toHaveAttribute('open', '');
    await expect(page.locator('#bpAltriTag')).toHaveText('⚠ 1 da controllare');
    await page.locator('#bpAltri > summary').click();
    await expect(page.locator('#bpAltriFr')).toHaveText('Soldirini ha letto questi dati dalla busta. Sono facoltativi: puoi correggerli o lasciarli vuoti.');
    await expect(page.locator('#bpAltriBody > details > summary')).toHaveText(['Tasse e detrazioni ⚠ 1', 'Addizionali ', 'Voci del mese ', 'TFR e fondo pensione ']);
    expect(await page.locator('#bpAltriBody > details[open]').count()).toBe(0);
    await page.locator('#bpAltriBody > details').first().locator('summary').click();
    await expect(page.locator('#bp-p4')).toHaveValue(''); await expect(page.locator('#bp-p4')).toHaveClass(/nonsicuro/);
    await expect(page.locator('#bpW-p4')).toHaveText('⚠ IRPEF pagata non letta. Scrivila tu o lascia vuoto.');
    await expect(page.locator('#bp-p1')).toHaveValue('17842.66'); await expect(page.locator('#bp-pfMese')).toHaveValue('65.25');
    // voci del mese: 18 giornate nei turni di ottobre, 19 in busta → frase grigia (mai ⚠)
    await page.locator('#bpAltriBody > details').nth(2).locator('summary').click();
    await expect(page.locator('#bpGgTurni')).toHaveText('Nei tuoi turni di ottobre ci sono 18 giornate, in busta 19. Può essere giusto: controlla se manca un turno.');
    await page.fill('#bp-giornate', '18'); await expect(page.locator('#bpGgTurni')).toBeHidden();
    await page.fill('#bp-giornate', '19');
    await page.click('#bpSave'); await page.waitForFunction(() => D().buste['lg|2026-10']);
    const b = await page.evaluate(() => D().buste['lg|2026-10']);
    expect(b).toMatchObject({ irpefMese: '175.15', p1: '17842.66', p4: '', pfMese: '65.25', p6: '912.3', regDov: '328.13', regTratt: '298.3', regRata: '29.83', giornate: '19', pagaGiorno: '101.37', tfrTot: '1987.36', fondoMese: '19.26', nonLetti: ['p4'] });
    expect(b.m14).toBeUndefined();
    // D9: nei dati e in IndexedDB nessun testo della busta (nome, IBAN, sindacato, malattia, fondo sanitario)
    const tutto = await page.evaluate(async () => { const r = await new Promise((ok, no) => { const q = indexedDB.open('soldirini'); q.onsuccess = () => { const t = q.result.transaction('dati').objectStore('dati').get('dati'); t.onsuccess = () => ok(t.result); t.onerror = no; }; q.onerror = no; });
      // le buste (il nome «Malattia» dei tipi di turno del lavoro non c'entra con la busta)
      return JSON.stringify(D().buste) + JSON.stringify(JSON.parse(r.testo).data.buste) + JSON.stringify(D().lavori.lg.contratto || '') + String(D().lavori.lg.al || ''); });
    for (const v of VIETATI) expect(tutto.toUpperCase()).not.toContain(v);
    const chiavi = Object.keys(b).sort();
    expect(chiavi.filter(k => !['lid', 'mese', 'deleted', 'updatedAt', 'lordo', 'trattenute', 'netto', 'ferie', 'rol', 'exfest', 'unitaFerie', 'unitaPerm', 'imponibilePrev', 'contribLav', 'giorniInps', 'daCaricare', 'nomeFile', 'lettura', 'nonLetti', 'file',
      'irpefMese', 'sost', 'sostPct', 'p1', 'p4', 'pfMese', 'p6', 'p7', 'detrLav', 'regDov', 'regTratt', 'regRata', 'comDov', 'comTratt', 'comRata', 'comAcc', 'giornate', 'pagaGiorno', 'straOre', 'straImp', 'nottiOre', 'festOre', 'tfrMese', 'tfrTot', 'fondoMese'].includes(k))).toEqual([]);
    // riaprendo: il dubbio resta finché il campo è vuoto; scritto il valore, il ⚠ sparisce
    await page.evaluate(() => Stip15.apriBusta('lg', '2026-10', true));
    await expect(page.locator('#bpAltriTag')).toHaveText('⚠ 1 da controllare');
    await page.locator('#bpAltri > summary').click(); await page.locator('#bpAltriBody > details').first().locator('summary').click();
    await page.fill('#bp-p4', '2.490,97'); await expect(page.locator('#bpW-p4')).toBeHidden(); await expect(page.locator('#bpAltriTag')).toBeHidden();
    await page.click('#bpSave'); await page.waitForFunction(() => D().buste['lg|2026-10'].p4 === '2490.97');
    expect(await page.evaluate(() => D().buste['lg|2026-10'].nonLetti)).toBeUndefined();
    expect(errori).toEqual([]);
  });
  test('busta vecchia o scritta a mano: campi vuoti, nessun ⚠, frase «Questa busta non ha altri dati…»; Salva mai bloccato dagli altri dati', async ({ browser }) => {
    const { page } = await telefono(browser); await LAV(page);
    await page.evaluate(() => { D().buste['lg|2026-09'] = { lid: 'lg', mese: '2026-09', lordo: '1419.18', netto: '1201.44', updatedAt: 1 }; changed(); Stip15.apriBusta('lg', '2026-09', true); });
    await expect(page.locator('#bpAltriTag')).toBeHidden(); await page.locator('#bpAltri > summary').click();
    await expect(page.locator('#bpAltriFr')).toHaveText('Questa busta non ha altri dati. Se li trovi sulla busta puoi scriverli: sono facoltativi.');
    expect(await page.locator('#bpAltriBody .bpw:not([hidden])').count()).toBe(0);
    await page.locator('#bpAltriBody > details').nth(1).locator('summary').click();
    await page.fill('#bp-regRata', 'ventinove'); await page.click('#bpSave'); // numero non capito: non blocca e non si salva
    await expect(page.locator('#bpModal')).toBeHidden(); await page.waitForFunction(() => D().buste['lg|2026-09'].regRata === '');
    expect(await page.evaluate(() => D().buste['lg|2026-09'])).toMatchObject({ regRata: '', nonLetti: ['regRata'] });
  });
  test('informativa: testo di 03 (D-196); le righe e la versione dal 24c.23 sono in v24c23.spec.js', async ({ browser }) => {
    const { page } = await telefono(browser);
    const t = await page.evaluate(async () => (await (await fetch('privacy.html')).text()));
    expect(t).toContain('Di ogni busta l\'app salva solo alcuni numeri, che servono a controllarla e a stimare lo stipendio dei mesi che verranno e il conguaglio delle tasse:');
    expect(t).toContain('Non salva il codice fiscale, l\'indirizzo, l\'IBAN né il nome del sindacato.');
  });
});

test.describe('24c.22 · conguaglio nella pagina del lavoro (02 §21 e aggiunta t68, 04 tornata 68 §1)', () => {
  // lavoro a orario fisso, paga mensile 1.600, metalmeccanici (solo la 13ª); buste di agosto-ottobre (resto 25 €)
  const LAVORO = (page, x = {}) => page.evaluate(x => {
    const lf = Stip15.nuovoLavoro('fisso'); lf.pagaMese = 'stesso'; lf.id = 'lf'; lf.nome = 'Ufficio Esempio'; lf.dal = '2025-01-01'; lf.al = x.al || ''; lf.paga = { tipo: 'mensile', importo: '1600', divisore: 168 };
    for (const d of [1, 2, 3, 4, 5]) lf.settimana[d] = { da: '09:00', a: '17:00', pausa: '' }; lf.mens = { c: 'metalmeccanici' }; D().lavori = { lf }; D().buste = {};
    for (const m of ['2026-08', '2026-09', '2026-10']) D().buste[`lf|${m}`] = Object.assign({ lid: 'lf', mese: m, lordo: '1600', netto: '1392.18', updatedAt: 1 }, (x.tasse || {})[m] || {});
    changed(); }, x);
  const pagina = async (page, ym) => { await page.evaluate(ym => { tab = 'rie'; rieMode = 'mese'; cur = ym; render(); vaiA('dlav'); document.querySelectorAll('#rieLav details').forEach(d => { d.open = true; }); }, ym);
    return page.locator('#rieLav details.lavcard'); };
  test('dicembre con la busta di ottobre con le tasse: «fino a ottobre (10 mesi su 11)», conguaglio 0 senza frase; senza tasse «non stimabile» con il testo definitivo', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await LAVORO(page, { tasse: { '2026-10': { p1: '14529.6', p4: '1055.2', p6: '697.4' } } });
    const c = await pagina(page, '2026-12');
    await expect(c).toContainText('Comprende la tredicesima (1.188,52 €).');
    await expect(c).toContainText('Il conguaglio è calcolato con le tue buste fino a ottobre (10 mesi su 11); per i mesi dopo si usa la stima.');
    await expect(c).not.toContainText('non è nella stima');
    await LAVORO(page);
    const c2 = await pagina(page, '2026-12');
    await expect(c2).toContainText('Il conguaglio di fine anno non è nella stima: per calcolarlo serve una busta di settembre, ottobre o novembre con le tasse trattenute. Carica la più recente.');
    await expect(c2).not.toContainText('TFR');
    expect(errori).toEqual([]);
  });
  test('ultimo mese del contratto (marzo 2027): tredicesima maturata, frase del contratto che finisce, «non stimabile» con i 3 mesi prima, TFR', async ({ browser }) => {
    const { page } = await telefono(browser); await LAVORO(page, { al: '2027-03-31' });
    const c = await pagina(page, '2027-03');
    await expect(c).toContainText('Comprende la tredicesima maturata (');
    await expect(c).toContainText('Il contratto finisce a marzo: il conguaglio si fa nell’ultima busta, non a dicembre, e la tredicesima è la parte maturata fino a quel mese.');
    await expect(c).toContainText('Il conguaglio di fine anno non è nella stima: per calcolarlo serve una busta di uno dei 3 mesi prima di marzo, con le tasse trattenute. Carica la più recente.');
    // 24c.36 (02 TFR fine contratto T10): con la stima del TFR nel mese dopo «Al» la frase lo dice
    await expect(c).toContainText('Il TFR di fine contratto è stimato a aprile. Se è già in questa busta, quando la carichi vale la busta.');
    await expect(c).not.toContainText('Nell’ultima busta può esserci anche il TFR');
    const f = await pagina(page, '2027-02');
    await expect(f).not.toContainText('Il contratto finisce'); await expect(f).not.toContainText('TFR');
  });
  test('conguaglio in meno più grande dello stipendio: riquadro di dicembre e riquadro di fine contratto (15 gennaio)', async ({ browser }) => {
    const { page } = await telefono(browser);
    await page.evaluate(() => { const o = StipCalc.stimaStipendio; StipCalc.stimaStipendio = (lv, ym, z) => o(lv, ym, Object.assign({}, z, { forzaConguaglio: -2900 })); });
    await LAVORO(page, { tasse: { '2026-10': { p1: '14529.6', p4: '1055.2', p6: '697.4' } } });
    const c = await pagina(page, '2026-12');
    await expect(c.locator('.vcavv')).toHaveText('Il conguaglio è più grande dello stipendio.Dicembre risulta a 0,00 €. Il resto, 319,30 €, lo trattengono dalle buste dei mesi dopo, con un piccolo interesse, oppure lo versi tu: dipende da cosa scegli con il datore di lavoro.');
    await expect(c).toContainText('e il conguaglio di fine anno (2.900,00 € in meno).');
    await LAVORO(page, { al: '2026-11-30', tasse: { '2026-10': { p1: '14529.6', p4: '1055.2', p6: '697.4' } } });
    const f = await pagina(page, '2026-11');
    await expect(f.locator('.vcavv')).toContainText('Novembre risulta a 0,00 €. Il resto,');
    await expect(f.locator('.vcavv')).toContainText('non sta in questo stipendio: il datore di lavoro deve dirti quanto manca, e lo versi tu entro il 15 gennaio 2027.');
  });
  test('buste non usate per le trattenute: testo nuovo di 02 (B3)', async ({ browser }) => {
    const { page } = await telefono(browser);
    await LAVORO(page, { tasse: { '2026-09': { lordo: '2650', netto: '2100' } } });
    const c = await pagina(page, '2026-12');
    await expect(c).toContainText('1 busta non usata per calcolare le trattenute: è molto diversa dalle altre.');
  });
});
