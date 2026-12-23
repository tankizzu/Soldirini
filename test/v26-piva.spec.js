// v26 · P1 Partita IVA: «La mia partita IVA» e stima del forfettario (compito 01-sviluppo-v26-p1, regole 04 t91, disegno 02 t91).
// Parte 1: i casi del libro di 04 t91 §2 sulle funzioni di pivacalc.js. Parte 2: schermate e collegamenti. Dati inventati.
const { test, expect } = require('./helpers/prova');
const path = require('path');
const { nuovoDispositivo, DriveFinto, accedi, accediEsistente, aspettaSync, sincronizza, BASE } = require('./helpers/app');

const OGGI = '2026-11-10T10:00:00+01:00';

// ======================= parte 1 · calcoli =======================
test.describe('v26 · calcoli del forfettario (04 t91 §2)', () => {
  let page;
  test.beforeAll(async ({ browser }) => { ({ page } = await nuovoDispositivo(browser, { telefono: false, ora: OGGI })); });
  const C = (fn, a) => page.evaluate(([src, x]) => (0, eval)('(' + src + ')')(PivaCalc, x), [fn.toString(), a]);
  // dati comuni della parte S: Gestione separata, Professioni 78%, 15%
  const S1 = { y: 2026, incassato: 30000, att: 'prof', aliq: 15, prev: 'gs', altraPrev: false, rid35: false, versati: 4000, impPrec: 2910, redPrec: 23400, primoAnno: false, oggi: '2026-11-10' };

  test('S1, S1b, S1d, S2, S9, A6: reddito, imposta e contributi della Gestione separata', async () => {
    const r = await C((P, s) => {
      const a = P.stima(s), d = P.stima({ ...s, altraPrev: true }), b = P.stima({ ...s, aliq: 5 });
      const f = P.stima({ ...s, incassato: 1042, versati: 0 }); const g = P.stima({ ...s, incassato: 3000 / 0.78, versati: 4000 });
      return [a.reddito, a.imponibile, a.imposta, a.contributi.totale, d.contributi.totale, d.imposta, b.imposta, f.reddito, f.imposta, g.reddito, g.imposta, g.avvisi];
    }, S1);
    expect(r).toEqual([23400, 19400, 2910, 6100.38, 5616, 2910, 970, 812.76, 121.91, 3000, 0, ['a6']]);
  });

  test('S3, S3b, S3c, S3d, S3e: artigiani e commercianti (fasce, riduzione del 35% con la maternità intera, tetto)', async () => {
    const r = await C(P => {
      const c = (reddito, prev, o = {}) => P.contributi({ reddito, prev, y: 2026, ...o }).totale;
      return [c(20000, 'com'), c(20000, 'com', { rid35: true }), c(12900, 'art'), c(68800, 'com'), c(84280, 'art'), c(130000, 'art'), c(130000, 'art', { tetto: 93707 }),
        P.contributi({ reddito: 20000, prev: 'com', y: 2026 }).sulReddito, P.contributi({ reddito: 0, prev: 'com', y: 2026, rid35: true }).fisso, P.contributi({ reddito: 1, prev: 'cassa', y: 2026 })];
    });
    expect(r).toEqual([4903.44, 3189.84, 4521.36, 16975.44, 20515.2, 30018.95, 22871.95, 291.8, 3000.17, null]);
  });

  test('acconti dell\'imposta: S4, S4b, S4c, S5, A1, A1b (soglia della rata unica 206 €, non 257,52)', async () => {
    const r = await C(P => [200, 230, 206, 205.99, 40, 51.65, 51.66, 2910].map(x => P.accontiImposta(x).map(a => a.importo)).concat([[P.conMaggiorazione(1455)]]));
    expect(r).toEqual([[200], [115, 115], [103, 103], [205.99], [], [], [51.66], [1455, 1455], [1466.64]]);
  });

  test('scadenze del 2026: A1, A2, A3, A4, A5 con le date (20/7, 30/11, rate fisse 18/5, 20/8, 16/11, 16/2/2027)', async () => {
    const r = await C((P, s) => {
      const L = x => P.scadenze(2026, x).map(v => [v.k, v.importo, v.data]);
      return {
        gs: L(s), primo: L({ ...s, primoAnno: true }), vuoto: L({ ...s, impPrec: null, redPrec: null }),
        art: L({ prev: 'art', impPrec: null, redPrec: 25000 }), com: L({ prev: 'com', rid35: true, impPrec: null, redPrec: null })
      };
    }, S1);
    expect(r.gs).toEqual([['imp1', 1455, '2026-07-20'], ['inps1', 2440.15, '2026-07-20'], ['imp2', 1455, '2026-11-30'], ['inps2', 2440.15, '2026-11-30']]);
    expect(r.primo).toEqual([]); expect(r.vuoto).toEqual([]);
    expect(r.art).toEqual([['fis1', 1130.34, '2026-05-18'], ['inps1', 743.04, '2026-07-20'], ['fis2', 1130.34, '2026-08-20'], ['fis3', 1130.34, '2026-11-16'], ['inps2', 743.04, '2026-11-30'], ['fis4', 1130.34, '2027-02-16']]);
    expect(r.com.map(x => x[1])).toEqual([750.04, 750.04, 750.04, 750.05]);
  });

  test('AP1, AP2, AP3: «ancora da pagare» con le spunte; S1c: acconti per il 2027; mesi rimasti', async () => {
    const r = await C((P, s) => {
      const a = P.stima({ ...s, spunte: { imp1: true, inps1: true } }), b = P.stima(s), c = P.stima({ ...s, spunte: { imp1: 1, imp2: 1, inps1: 1, inps2: 1 } });
      return [a.daPagare, a.giaPagati, a.ancora, a.alMese, b.ancora, c.ancora, a.dopo.map(x => [x.k, x.importo]), a.totDopo];
    }, S1);
    expect(r).toEqual([9010.38, 3895.15, 5115.23, 2557.62, 9010.38, 1220.08, [['imp1', 1455], ['imp2', 1455], ['inps1', 2440.15], ['inps2', 2440.15]], 7790.3]);
  });

  test('M1, M1-2: caso misto, primo e secondo anno; S6, S7, S10, R50: avvisi', async () => {
    const r = await C(P => {
      const m = { y: 2026, incassato: 10000, att: 'prof', aliq: 15, prev: 'gs', altraPrev: true, versati: 0, primoAnno: true, oggi: '2026-11-10', redDip: 24000 };
      const a = P.stima(m), b = P.stima({ ...m, versati: 3369.6, primoAnno: false });
      const av = x => P.stima({ ...m, ...x }).avvisi;
      return [a.reddito, a.contributi.totale, a.imposta, a.avvisi, b.imposta, av({ incassato: 86000 }), av({ incassato: 101000 }), av({ incassato: 85000 }),
        av({ redDip: 36500 }), av({ redDip: 35000 }), av({ prev: 'com', annoApertura: '2025' }), av({ prev: 'gs', annoApertura: '2025' })];
    });
    expect(r).toEqual([7800, 1872, 1170, [], 664.56, ['s6'], ['s7'], [], ['s10'], [], ['r50'], []]);
  });

  test('2027: valori INPS del 2026 con «vecchi», date «salvo proroghe», rate fisse al primo giorno lavorativo (16/5/2027 è domenica)', async () => {
    const r = await C(P => [P.valori(2027).vecchi, P.valori(2027).anno, P.valori(2026).vecchi, P.dateImposta(2027), P.rateFisse(2027), P.attivita('altre').coef, P.ATTIVITA.map(a => a.coef)]);
    expect(r).toEqual([true, 2026, false, { saldo: '2027-06-30', secondo: '2027-11-30', proroghe: true }, ['2027-05-17', '2027-08-20', '2027-11-16', '2028-02-16'], 67, [78, 86, 62, 54, 40, 67]]);
  });
});

// ======================= parte 2 · schermate =======================
// dati inventati: un progetto «Partita IVA» con un compenso fisso entrato il 10/3/2026 e uno «Prestazione occasionale»
async function conProgetti(page, { incasso = 30000, ritPiva = 0, cat = 'piva', occ = 1000 } = {}) {
  await page.evaluate(([inc, rp, cat, occ]) => {
    const ora = Date.now(); const mk = (id, nome, c, rit) => { const p = nuovoProgetto({ id, nome }); p.ore.attivo = true; p.ore.categoria = c; p.ore.ritenuta = rit; p.updatedAt = ora; D().progetti[id] = p; };
    mk('pv', 'Studio Esempio', cat, rp); mk('po', 'Associazione Esempio', 'occasionale', 20);
    D().eventi.e1 = { id: 'e1', pid: 'pv', data: '2026-03-02', tipo: 'altro', titolo: 'Consulenza', ore: true, fisso: String(inc), fasce: [], rimborso: false, spese: [], created: ora, updatedAt: ora };
    if (occ) D().eventi.e2 = { id: 'e2', pid: 'po', data: '2026-03-03', tipo: 'altro', titolo: 'Corso', ore: true, fisso: String(occ), fasce: [], rimborso: false, spese: [], created: ora, updatedAt: ora };
    D().pagamenti['pv|2026-03|o'] = { pagato: true, data: '2026-03-10', updatedAt: ora };
    if (occ) D().pagamenti['po|2026-03|o'] = { pagato: true, data: '2026-03-10', updatedAt: ora };
    changed(); render();
  }, [incasso, ritPiva, cat, occ]);
}
const LAURA = { attiva: true, regime: 'forf', anno: '2019', att: 'prof', ateco: '', aliq: 15, prev: 'gs', altraPrev: false, rid35: false };
async function conConf(page, c = LAURA, dati = { versati: 4000, impPrec: 2910, redPrec: 23400 }, y = 2026) {
  await page.evaluate(([c, d, y]) => { const P = D().piva || (D().piva = {}); P.conf = Object.assign({}, c, { updatedAt: Date.now() }); if (d) P['y' + y] = Object.assign({}, d, { updatedAt: Date.now() }); changed(); render(); }, [c, dati, y]);
}
const apriTasse = async page => { await page.evaluate(() => { tab = 'tas'; render(); }); await expect(page.locator('#v-tas')).toBeVisible(); };
const apriFold = async (page, fid) => { const d = page.locator(`#tasList details[data-fold="tas:${fid}"]`); if (!(await d.evaluate(x => x.open))) await d.locator('summary').click(); return d; };
const apriImpostazioni = async page => { await page.evaluate(() => { tab = 'pro'; render(); }); const f = page.locator('#foldPiva'); await f.locator('summary').click(); await expect(page.locator('#pivaBox')).toBeVisible(); return f; };

test.describe('v26 · chi non accende la partita IVA', () => {
  test('stesse cifre di prima: niente schede nuove in Tasse, riquadro «Spenta», pulsante Tasse di sempre; IRPEF e Excel come la 25', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await conProgetti(page, { cat: 'occasionale', occ: 1000 });
    await apriTasse(page);
    await expect(page.locator('#tasList [data-fold="tas:piva"]')).toHaveCount(0);
    await expect(page.locator('.pvc75')).toHaveCount(0);
    // firma dei numeri: uguale a quella della versione 25 (controprova fatta sul ramo consegna/v25, vedi report)
    const firma = await page.evaluate(() => { const S = stimaTasse('2026'); return [S.imp, S.irp, S.add, S.rit, S.saldo, aggrega('2026').tot.lordo]; });
    // 52 (07 O7, 04 E21): 31.000 € di occasionali, oltre i 5.000 € la quota INPS a carico (26.000 × 33,72% / 3 = 2.922,40) si toglie
    // dal reddito per IRPEF e addizionali. Prima (versione 25, 225c2ee, fino alla 51): [31000, 6998.2, 775, 200, 7573.2, 31000]
    expect(firma).toEqual([31000, 6033.81, 701.94, 200, 6535.75, 31000]);
    await page.evaluate(() => { tab = 'rie'; render(); });
    await expect(page.locator('.subnav button[data-goto="tas"] .tx small')).toHaveText('Quanto mettere da parte, soglie, commercialista');
    await page.evaluate(() => { tab = 'pro'; render(); });
    await expect(page.locator('#foldPivaSum')).toHaveText('Spenta');
    // 54 (Scena S1): al posto dell'emoji 🧮 l'icona disegnata della riga, nascosta al lettore dello schermo
    await expect(page.locator('#foldPiva > summary .ic svg')).toHaveCount(1); await expect(page.locator('#foldPiva > summary .ic')).toHaveAttribute('aria-hidden', 'true');
    expect(await page.evaluate(() => [...document.querySelectorAll('#v-pro details.fold')].map(d => d.getBoundingClientRect().height).every(h => h >= 64))).toBe(true); /* 62 (tela I1): righe da 64 */ // 54: righe di almeno 72 px (la spiegazione può andare su due righe)
    await page.locator('#foldPiva summary').click();
    await expect(page.locator('#pivaBox')).toContainText('Hai la partita IVA con il regime forfettario? Soldirini stima imposta e contributi dai compensi che segni nei progetti.');
    await expect(page.locator('#pvAccendi')).toHaveText('Accendi la partita IVA');
    expect(errori).toEqual([]);
  });

  test('un progetto «Partita IVA» esce dalla stima IRPEF e dalle sue ritenute anche con la partita IVA spenta (04 §1.1)', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { ora: OGGI });
    await conProgetti(page, { incasso: 30000, ritPiva: 20, occ: 1000 });
    const r = await page.evaluate(() => { const S = stimaTasse('2026'); return [S.by.occasionale, S.imp, S.rit]; });
    expect(r).toEqual([1000, 1000, 200]); // solo la prestazione occasionale; la ritenuta di 6.000 € del progetto «Partita IVA» non c'è
  });
});

test.describe('v26 · «La mia partita IVA» in Impostazioni', () => {
  test('Accendi → «Quali progetti sono della partita IVA?»: nessuna casella scelta, pulsante attivo solo con una scelta, toast', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await conProgetti(page, { cat: 'occasionale' });
    await apriImpostazioni(page);
    await page.click('#pvAccendi');
    const dlg = page.locator('#dlg'); await expect(dlg).toBeVisible();
    await expect(page.locator('#dlgMsg .dlgt')).toHaveText('Quali progetti sono della partita IVA?');
    await expect(page.locator('#dlgMsg')).toContainText('I compensi di questi progetti contano nella stima del forfettario e non più nell’IRPEF.');
    await expect(page.locator('[data-pvpj]')).toHaveCount(2); await expect(page.locator('[data-pvpj]:checked')).toHaveCount(0);
    await expect(page.locator('#dlgBtns [data-i="1"]')).toHaveText('Segna questi progetti'); await expect(page.locator('#dlgBtns [data-i="1"]')).toBeDisabled();
    await expect(page.locator('#dlgBtns [data-i="0"]')).toHaveText('Non ora');
    await page.check('[data-pvpj="pv"]'); await expect(page.locator('#dlgBtns [data-i="1"]')).toBeEnabled();
    await page.click('#dlgBtns [data-i="1"]');
    await expect(page.locator('#toast')).toHaveText('✓ 1 progetto segnato come partita IVA.');
    expect(await page.evaluate(() => [catOf(prog('pv')), catOf(prog('po')), Piva.attiva()])).toEqual(['piva', 'occasionale', true]);
    await expect(page.locator('#foldPivaSum')).toHaveText('⚠ Da completare');
    expect(errori).toEqual([]);
  });

  test('domande: anno con errore alla perdita del fuoco, 6 voci, ATECO solo nota, 5% con le frasi, previdenza con le sue righe, «Dati del 2025», Salva', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await conConf(page, { ...LAURA, anno: '', att: '', prev: '' }, null);
    await apriImpostazioni(page);
    const box = page.locator('#pivaBox');
    await expect(box.locator('#pvRegime')).toHaveValue('forf');
    await page.fill('#pvAnno', '19'); await page.locator('#pvAteco').focus();
    await expect(page.locator('#pvAnnoErr')).toHaveText('Scrivi l’anno con 4 cifre, fino al 2026.');
    await expect(box.locator('[name=pvAtt]')).toHaveCount(6);
    await expect(box.locator('.pvopt').first()).toContainText('Professioni, consulenze, sanità, insegnamento, finanza e assicurazioni');
    await expect(box.locator('.pvopt').first().locator('.pvpc')).toHaveText('78%');
    await expect(box).toContainText('Esempi: programmatore (62.01) → Altre attività 67%; grafico (74.10) → Professioni 78%; idraulico (43.22) → Costruzioni 86%.');
    await expect(box).toContainText('Hai più di un’attività? Per ora Soldirini ne gestisce una sola: chiedi al commercialista.');
    await expect(page.locator('#pvAtecoNota')).toHaveText('Il coefficiente si sceglie ancora dal vecchio codice ATECO 2007: se non sei sicuro, chiedi al commercialista.');
    // l'ATECO non sceglie la voce (D-188 n. 18, domanda 38)
    await page.fill('#pvAteco', '62.01'); await page.locator('#pvAnno').focus();
    await expect(box.locator('[name=pvAtt]:checked')).toHaveCount(0);
    // Salva con i dati che mancano: fuoco al primo errore, testi di 02 §2.5
    await page.fill('#pvAnno', '2024'); await page.click('#pvSalva');
    await expect(page.locator('#pvAttErr')).toHaveText('Scegli una voce.'); await expect(page.locator('#pvPrevErr')).toHaveText('Scegli una voce.');
    await expect(page.locator('[name=pvAtt]').first()).toBeFocused();
    await expect(page.locator('#pvFrase5')).toHaveText('Aperta nel 2024: il 5% può valere fino al 2028, se nei 3 anni prima non avevi un’attività simile. Chiedi al commercialista.');
    await page.fill('#pvAnno', '2019'); await page.locator('#pvAteco').focus();
    await expect(page.locator('#pvFrase5')).toHaveCount(0);
    await page.locator('.pvpill', { hasText: '5% · primi 5 anni' }).click();
    await expect(page.locator('#pvFrase5')).toHaveText('⚠ Controlla: il 5% vale solo nei primi 5 anni, quindi fino al 2023 per chi ha aperto nel 2019.');
    await page.locator('.pvpill', { hasText: '15%' }).click();
    await page.locator('.pvopt:has([name=pvAtt][value=prof])').click();
    // previdenza: ogni scelta con le sue righe
    await page.locator('.pvopt', { hasText: 'Artigiani INPS' }).click();
    await expect(box).toContainText('Hai chiesto la riduzione del 35% dei contributi?'); await expect(box).toContainText('Si chiede all’INPS entro il 28 febbraio.');
    await page.locator('.pvopt', { hasText: 'Cassa professionale' }).click();
    await expect(box).toContainText('I contributi della tua cassa non sono in questa stima: la stima mostra solo l’imposta.');
    await expect(page.locator('#pvRedPrec')).toHaveCount(0);
    await page.locator('.pvopt', { hasText: 'Gestione separata INPS' }).click();
    await expect(box).toContainText('Con il sì i contributi sono al 24% invece del 26,07%.');
    await page.locator('.pvpill', { hasText: 'No' }).click();
    await expect(page.locator('#pvT3')).toHaveText('Dati del 2025');
    await expect(page.locator('label[for=pvVersati]')).toHaveText('Contributi già pagati nel 2026');
    await page.fill('#pvVersati', 'tanto'); await page.locator('#pvImpPrec').focus();
    await expect(page.locator('#pvVersatiErr')).toHaveText('Scrivi un importo, per esempio 2910 o 2910,50.');
    await page.fill('#pvVersati', '4.000,00'); await page.fill('#pvImpPrec', '2910'); await page.fill('#pvRedPrec', '23400,00');
    await page.click('#pvSalva');
    await expect(page.locator('#toast')).toHaveText('✓ Partita IVA salvata.');
    expect(await page.evaluate(() => { const P = D().piva; return [P.conf.anno, P.conf.att, P.conf.aliq, P.conf.prev, P.conf.altraPrev, P.conf.ateco, P.y2026.versati, P.y2026.impPrec, P.y2026.redPrec, P.conf.rivalsa, P.conf.bollo]; }))
      .toEqual(['2019', 'prof', 15, 'gs', false, '62.01', 4000, 2910, 23400, true, true]);
    await expect(page.locator('#foldPivaSum')).toHaveText('Forfettario · 78%');
    expect(errori).toEqual([]);
  });

  test('anno di apertura = quest\'anno: niente «Dati del 2025», riga del primo anno; con lo stipendio nell\'app il 24% è proposto', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { ora: OGGI });
    await page.evaluate(() => { const x = Stip15.nuovoLavoro('fisso'); x.nome = 'Lavoro Esempio'; x.updatedAt = Date.now(); (D().lavori || (D().lavori = {}))[x.id] = x; changed(); });
    await conConf(page, { ...LAURA, anno: '', altraPrev: null }, null);
    await apriImpostazioni(page);
    await expect(page.locator('[name=pvAltra][value=si]')).toBeChecked();
    await expect(page.locator('#pvProposta')).toHaveText('Proposto perché in Soldirini hai anche lo stipendio.');
    await page.fill('#pvAnno', '2026'); await page.locator('#pvAteco').focus();
    await expect(page.locator('#pvDati')).toHaveText('Primo anno: quest’anno non ci sono acconti da pagare. I contributi non si tolgono dal reddito: li paghi l’anno dopo e li togli allora.'); // 67 (D3)
    await page.click('#pvSalva'); await expect(page.locator('#toast')).toHaveText('✓ Partita IVA salvata.');
    expect(await page.evaluate(() => [D().piva.conf.altraPrev, D().piva.y2026])).toEqual([true, undefined]);
  });

  // O2 (71 provvisorio): l'ordinario non è più «solo la frase»: ha le sue sezioni (v71-piva-ord-fatture); dalla 78 i dati dell'anno prima al posto della nota
  test('Ordinario: le sezioni dell’ordinario con i dati dell’anno prima; «Spegni» non cancella e non chiede conferma', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { ora: OGGI });
    await conConf(page);
    await apriImpostazioni(page);
    await page.selectOption('#pvRegime', 'ord');
    await expect(page.locator('#pvDati h4')).toHaveText('Dati del 2025'); await expect(page.locator('#pvIvaPrec')).toHaveCount(1);
    await expect(page.locator('#pvAnno')).toHaveValue('2019');
    await page.selectOption('#pvRegime', 'forf'); await expect(page.locator('#pvAnno')).toHaveValue('2019');
    await page.click('#pvSpegni');
    await expect(page.locator('#toast')).toHaveText('Partita IVA spenta: i dati restano, li ritrovi se la riaccendi.');
    await expect(page.locator('#foldPivaSum')).toHaveText('Spenta');
    expect(await page.evaluate(() => [D().piva.conf.attiva, D().piva.conf.anno, D().piva.y2026.impPrec])).toEqual([false, '2019', 2910]);
  });
  test('dati nuovi da un altro telefono con il riquadro aperto: il modulo non toccato si aggiorna; quello toccato resta com\'è', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await conConf(page, { ...LAURA, anno: '', att: '', prev: '' }, null);
    await apriImpostazioni(page);
    await expect(page.locator('#pvAnno')).toHaveValue('');
    await conConf(page); // arrivano i dati (come dalla sincronizzazione), il riquadro è aperto e non toccato
    await expect(page.locator('#pvAnno')).toHaveValue('2019');
    await expect(page.locator('[name=pvAtt][value=prof]')).toBeChecked();
    await expect(page.locator('#pvVersati')).toHaveValue('4000,00');
    await page.fill('#pvVersati', '4100'); await page.locator('#pvRegime').focus(); await page.locator('#pvRegime').blur();
    await conConf(page, { ...LAURA, anno: '2020' });
    await expect(page.locator('#pvVersati')).toHaveValue('4100'); await expect(page.locator('#pvAnno')).toHaveValue('2019');
    expect(errori).toEqual([]);
  });
});

test.describe('v26 · Tasse con la partita IVA', () => {
  test('caso AP1 (Laura): stima, spunte degli acconti, acconti per il 2027, riga del Riepilogo; IRPEF senza la partita IVA', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await conProgetti(page, { incasso: 30000, occ: 1000 }); await conConf(page);
    await apriTasse(page);
    const st = await apriFold(page, 'piva');
    await expect(st.locator('summary .sum')).toHaveText('9.010,38 €');
    await expect(st.locator('summary .st')).toContainText('Partita IVA · forfettario');
    await expect(st.locator('.hero')).toContainText('Ancora da pagare: 9.010,38 €');
    const kv = async t => (await st.locator('.kv', { hasText: t }).locator('b').textContent()).trim();
    expect(await kv('Entrati nel 2026')).toBe('30.000,00 €');
    expect(await kv('Reddito (× 78%, Professioni)')).toBe('23.400,00 €');
    expect(await kv('Contributi Gestione separata (26,07%)')).toBe('6.100,38 €');
    expect(await kv('Imposta sostitutiva (15%)')).toBe('2.910,00 €');
    await expect(st).toContainText('Imposta su 23.400,00 € di reddito meno 4.000,00 € di contributi già pagati.');
    await expect(st).toContainText('Soglia del regime');
    await expect(st).not.toContainText('rivalsa'); // 02 §6 (D-137): nessuna frase sull'incassato senza rivalsa e bollo
    // spunte: 1° acconto d'imposta e 1° acconto INPS
    const acc = await apriFold(page, 'pivaacc');
    await expect(acc.locator('.pvsc')).toHaveCount(4);
    await expect(acc.locator('.pvprox')).toHaveText('Prossima scadenza: 30/11/2026 · 3.895,15 € (stima)');
    await expect(acc.locator('[data-pvsp=imp1]')).toHaveAttribute('aria-label', 'Pagato: Imposta, 1° acconto, 1.455,00 €, entro il 20/7/2026');
    await expect(acc.locator('.pvscad')).toHaveCount(2); // 20/7 passato e non spuntato
    await acc.locator('[data-pvsp=imp1]').check(); await acc.locator('[data-pvsp=inps1]').check();
    await expect(page.locator('#tasList [data-fold="tas:pivaacc"] summary .sum')).toHaveText('2 da pagare');
    await expect(page.locator('#tasList [data-fold="tas:piva"] .hero')).toContainText('Ancora da pagare: 5.115,23 €');
    await expect(page.locator('#tasList [data-fold="tas:piva"] .hero')).toContainText('2.557,62 €');
    expect(await page.evaluate(() => D().piva.s2026.v)).toEqual({ imp1: true, inps1: true });
    await expect(page.locator('#tasList .pvscad')).toHaveCount(0);
    const dopo = await apriFold(page, 'pivadopo');
    await expect(dopo.locator('summary .sum')).toHaveText('7.790,30 €');
    await expect(dopo.locator('.kv')).toHaveCount(4);
    // ordine: le tre schede prima di «Quanto mettere da parte»; nell'IRPEF solo la prestazione occasionale
    const ordine = await page.locator('#tasList > details').evaluateAll(L => L.map(d => d.dataset.fold));
    expect(ordine.slice(0, 4)).toEqual(['tas:piva', 'tas:pivaacc', 'tas:pivadopo', 'tas:stima']);
    expect(await page.evaluate(() => stimaTasse('2026').imp)).toBe(1000);
    await page.evaluate(() => { tab = 'rie'; render(); });
    await expect(page.locator('.subnav button[data-goto="tas"] .tx small')).toHaveText('Partita IVA: ancora 5.115,23 € (stima)');
    expect(errori).toEqual([]);
  });

  test('stati: dati da completare con «Completa i dati», primo anno, cassa professionale, commerciante aperto nel 2025 (R50), ordinario', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { ora: OGGI });
    await conProgetti(page, { incasso: 50000, occ: 0 });
    await conConf(page, { ...LAURA, att: '' }, null); await apriTasse(page);
    let st = await apriFold(page, 'piva');
    await expect(st.locator('summary .sum')).toHaveText('⚠ Da completare');
    await expect(st).toContainText('Per la stima servono il tipo di attività, a chi paghi i contributi e l’anno di apertura.');
    await st.locator('[data-pvvai]').click();
    await expect(page.locator('#foldPiva')).toHaveAttribute('open', '');
    // commerciante 40% aperto nel 2025, 5%: S3 + R50
    await conConf(page, { ...LAURA, anno: '2025', att: 'comm', prev: 'com', aliq: 5 }, { versati: null, impPrec: null, redPrec: null }); await apriTasse(page);
    st = await apriFold(page, 'piva');
    expect((await st.locator('.kv', { hasText: 'Contributi commercianti' }).locator('b').textContent()).trim()).toBe('4.903,44 €');
    await expect(st).toContainText('Fisso 4.611,64 € in 4 rate, più 291,80 € sul reddito oltre 18.808 €.');
    // 67 (D3): secondo anno senza i contributi pagati scritti: si tolgono quelli stimati (prima 1.000,00 €, senza togliere niente)
    expect((await st.locator('.kv', { hasText: 'Imposta sostitutiva (5%)' }).locator('b').textContent()).trim()).toBe('754,83 €');
    await expect(st).toContainText('di contributi pagati nell’anno (stima: come quelli di un anno; scrivi la cifra degli F24 nelle Impostazioni della Partita IVA).');
    await expect(st.locator('[data-pvavv=r50]')).toHaveText('Se ti sei iscritto all’INPS nel 2025 puoi avere la riduzione del 50% dei contributi: non è in questa stima, chiedi al commercialista.');
    const acc = await apriFold(page, 'pivaacc');
    await expect(acc.locator('.pvsc')).toHaveCount(4); // solo le rate fisse: imposta e reddito del 2025 non scritti
    await expect(acc).toContainText('Per calcolare gli acconti scrivi l’imposta e il reddito del 2025.');
    await expect(acc.locator('[data-pvvai=dati]')).toHaveText('Scrivi i dati del 2025');
    // cassa professionale, primo anno
    await conConf(page, { ...LAURA, anno: '2026', prev: 'cassa' }, null); await apriTasse(page);
    st = await apriFold(page, 'piva');
    expect((await st.locator('.kv', { hasText: 'Contributi della cassa' }).locator('b').textContent()).trim()).toBe('—');
    await expect(st).toContainText('Non sono in questa stima: chiedi alla tua cassa o al commercialista.');
    await expect(st.locator('.kv', { hasText: 'Acconti del 2026 già pagati' })).toHaveCount(0);
    const a2 = await apriFold(page, 'pivaacc');
    await expect(a2.locator('summary .sum')).toHaveText('Nessun acconto'); await expect(a2).toContainText('Primo anno: quest’anno non ci sono acconti da pagare.');
    // ordinario
    await conConf(page, { ...LAURA, regime: 'ord' }, null); await apriTasse(page);
    st = await apriFold(page, 'piva');
    await expect(st.locator('.hero')).toContainText('Ancora da pagare'); // 78 (O4): la stima dell'ordinario
    await expect(page.locator('#tasList [data-fold="tas:pivaiva"]')).toHaveCount(1); await expect(page.locator('#tasList [data-fold="tas:pivaacc"]')).toHaveCount(1);
  });

  test('righe ⚠ di 02 t92 sotto le sole voci che usano un valore da controllare (acconto unico, due rate da 206 €, riduzione del 35%, acconti oltre il minimale)', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await conProgetti(page, { occ: 0 });
    await conConf(page); await apriTasse(page); // caso AP1: nessun valore ⚠
    await apriFold(page, 'piva'); await apriFold(page, 'pivaacc');
    await expect(page.locator('#tasList .pvnota')).toHaveCount(0);
    await conConf(page, LAURA, { versati: 0, impPrec: 150, redPrec: 1000 }); await apriTasse(page);
    let acc = await apriFold(page, 'pivaacc');
    await expect(acc.locator('.pvnota')).toHaveCount(1);
    await expect(acc.locator('#pvn-impu')).toHaveText('Un acconto solo perché l’imposta del 2025 è sotto 206 €: controlla con il commercialista.');
    await expect(acc.locator('[data-pvsp=impu]')).toHaveAttribute('aria-describedby', 'pvn-impu');
    await conConf(page, LAURA, { versati: 0, impPrec: 230, redPrec: 1500 }); await apriTasse(page);
    acc = await apriFold(page, 'pivaacc');
    await expect(acc.locator('.pvnota')).toHaveCount(1);
    await expect(acc.locator('.pvsc', { hasText: 'Imposta · 1° acconto' }).locator('.pvnota')).toHaveText('Due rate perché l’imposta del 2025 è di almeno 206 €: controlla con il commercialista.');
    await conConf(page, LAURA, { versati: 0, impPrec: 257.53, redPrec: 1500 }); await apriTasse(page);
    await expect((await apriFold(page, 'pivaacc')).locator('.pvnota')).toHaveCount(0);
    await conConf(page, { ...LAURA, prev: 'art', rid35: true }, { versati: 0, impPrec: 2910, redPrec: 25000 }); await apriTasse(page);
    const st = await apriFold(page, 'piva');
    await expect(st.locator('#pvn-rid35')).toHaveText('Con la riduzione del 35% l’importo può cambiare di pochi euro: controlla con il commercialista.');
    await expect(st.locator('.kv[aria-describedby="pvn-rid35"]')).toContainText('Contributi artigiani');
    acc = await apriFold(page, 'pivaacc');
    await expect(acc.locator('.pvnota')).toHaveCount(1);
    await expect(acc.locator('#pvn-inps1')).toHaveText('Acconti sulla parte oltre il minimale: controlla gli importi con il commercialista.');
    await expect(acc.locator('.pvsc', { hasText: 'INPS · 1° acconto' }).locator('.pvnota')).toHaveCount(1);
    await conConf(page, { ...LAURA, prev: 'art', rid35: false }, { versati: 0, impPrec: 2910, redPrec: 25000 }); await apriTasse(page);
    await expect((await apriFold(page, 'piva')).locator('.pvnota')).toHaveCount(0);
    expect(errori).toEqual([]);
  });

  test('avvisi: oltre 85.000 € (S6), ritenuta subita (XI27-R1), pensione oltre 35.000 € (S10c) con la riga del c. 75 nell\'IRPEF', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { ora: OGGI });
    await conProgetti(page, { incasso: 86000, ritPiva: 20, occ: 0 });
    await page.evaluate(() => { const P = D().pensione || (D().pensione = {}); P.profilo = { lordoMese: '3000', deleted: false, updatedAt: Date.now() }; changed(); });
    await conConf(page); await apriTasse(page);
    const st = await apriFold(page, 'piva');
    await expect(st.locator('[data-pvavv=s6]')).toHaveText('Nel 2026 sono entrati più di 85.000 €: dal 2027 passi al regime ordinario. Chiedi al commercialista.');
    await expect(st.locator('[data-pvavv=s10]')).toHaveText('Nel 2025 il tuo reddito da lavoro dipendente ha superato 35.000 €: nel 2026 non puoi stare nel forfettario.Conta il punto 1 della Certificazione Unica, non il lordo. Chiedi al commercialista.'); // 24c.50 · M3 (02 T99-31): la pensione del 2025
    await expect(st.locator('[data-pvavv=rit]')).toContainText('In alcuni compensi il cliente ha trattenuto la ritenuta: qui conta il lordo.');
    expect((await st.locator('.kv', { hasText: 'Entrati nel 2026' }).locator('b').textContent()).trim()).toBe('86.000,00 €'); // il lordo
    await expect(page.locator('.pvc75').first()).toHaveText('Il reddito della partita IVA può ridurre alcune detrazioni dello stipendio: la stima non ne tiene conto.');
  });

  test('scadenza passata e non spuntata: «⚠ Scaduto il …»; il lavoro finito entro il 31/12 non conta per i 35.000 € (S10b)', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { ora: '2026-12-05T10:00:00+01:00' });
    await conProgetti(page, { occ: 0 }); await conConf(page); await apriTasse(page);
    const acc = await apriFold(page, 'pivaacc');
    await expect(acc.locator('.pvsc', { hasText: 'Imposta · 2° acconto' }).locator('.pvscad')).toHaveText('⚠ Scaduto il 30/11/2026: se l’hai pagato, tocca «Pagato».');
    await expect(acc.locator('.pvprox')).toHaveCount(0);
    const r = await page.evaluate(() => { const x = Stip15.nuovoLavoro('fisso'); x.nome = 'Lavoro Esempio'; x.dal = '2026-01-01'; x.paga = Object.assign({}, x.paga, { tipo: 'mensile', importo: '3500' }); x.updatedAt = Date.now();
      (D().lavori || (D().lavori = {}))[x.id] = x; changed(); const a = Piva.redditoDipPrima(2027); x.al = '2026-09-30'; x.updatedAt = Date.now(); changed(); return [a > 35000, Piva.redditoDipPrima(2027)]; }); // 24c.50 · M3: il reddito dell'anno prima
    expect(r).toEqual([true, 0]);
  });
});

test.describe('v26 · progetti e primo avvio', () => {
  test('progetto: «Partita IVA» nel tipo di compenso, frase, avviso sulla ritenuta, «Accendi la partita IVA» apre Impostazioni', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { ora: OGGI });
    await conProgetti(page, { cat: 'occasionale' });
    await page.evaluate(() => { tab = 'pro'; render(); openProj('pv'); });
    await expect(page.locator('#pjCat option[value=piva]')).toHaveText('Partita IVA');
    await page.check('#pjOre').catch(() => {});
    await page.selectOption('#pjCat', 'piva');
    await expect(page.locator('#pjCatInfo')).toHaveText('Con il forfettario di solito non c’è ritenuta: lascia 0 %. Questi compensi contano nella stima della partita IVA, in Tasse, e non nell’IRPEF. Conta nella stima del forfettario quando lo segni come entrato.'); // 67 (punto 9)
    await expect(page.locator('#pjPivaRit')).toHaveCount(0);
    await page.fill('#pjO-ritenuta', '20');
    await expect(page.locator('#pjPivaRit')).toHaveText('⚠ Controlla: con il forfettario di solito il cliente non trattiene la ritenuta.');
    await page.fill('#pjO-ritenuta', '0'); await expect(page.locator('#pjPivaRit')).toHaveCount(0);
    await expect(page.locator('#pjPivaBox')).toContainText('Per vedere la stima accendi la partita IVA.');
    await page.click('#pjPivaVai');
    await expect(page.locator('#pjModal')).toBeHidden(); await expect(page.locator('#foldPiva')).toHaveAttribute('open', '');
  });

  test('primo avvio con «Partita IVA»: frase nuova, progetto «Partita IVA» con ritenuta 0, partita IVA accesa da completare', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { primo: true, ora: OGGI });
    await page.waitForFunction(() => window.Primo);
    await page.check('[name=paSalva][value=telefono]'); await page.click('[data-pa=continua]'); // 62 (03 PA-1…PA-9): tre pagine
    await expect(page.locator('.paopt:has([data-gu=piva]) small')).toHaveText('Fatture e tasse');
    await page.check('[data-gu=piva]'); await page.click('[data-pa=aDati]');
    await page.click('[data-pa=accetta]'); await page.click('[data-pa=aRapido]');
    await page.fill('#paCN', 'Studio Esempio'); await page.fill('#paCC', '100');
    await page.click('[data-pa=salvaDati]');
    if (await page.locator('#dlg:not([hidden])').count()) await page.click('#dlgBtns [data-i="0"]');
    await expect(page.locator('#v-cal')).toBeVisible();
    expect(await page.evaluate(() => { const p = progetti()[0]; return [p.nome, catOf(p), p.ore.ritenuta, Piva.attiva(), Piva.completa(Piva.conf())]; })).toEqual(['Studio Esempio', 'piva', 0, true, false]);
    await page.evaluate(() => { tab = 'pro'; render(); });
    await expect(page.locator('#foldPivaSum')).toHaveText('⚠ Da completare');
    expect(errori).toEqual([]);
  });
});

test.describe('v26 · dati: unione, copia di sicurezza, versioni prima', () => {
  test('unione tra due telefoni: impostazioni, dati dell\'anno e spunte si uniscono voce per voce (vince la più recente)', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { telefono: false, ora: OGGI });
    const r = await page.evaluate(() => {
      const a = emptyData(), b = emptyData();
      a.piva = { conf: { attiva: true, anno: '2019', updatedAt: 10 }, s2026: { v: { imp1: true }, updatedAt: 50 } };
      b.piva = { conf: { attiva: true, anno: '2020', updatedAt: 20 }, s2026: { v: { inps1: true }, updatedAt: 40 }, y2026: { impPrec: 2910, updatedAt: 30 } };
      const m = mergeData(a, b); const n = mergeData(b, a); const o = mergeData(a, emptyData());
      return [m.piva.conf.anno, m.piva.s2026.v, m.piva.y2026.impPrec, n.piva.conf.anno, n.piva.s2026.v, !!o.piva.conf];
    });
    expect(r).toEqual(['2020', { imp1: true }, 2910, '2020', { imp1: true }, true]);
  });

  test('copia di sicurezza: la partita IVA viene ripresa su un telefono nuovo', async ({ browser }) => {
    const A = await nuovoDispositivo(browser, { ora: OGGI }); await conProgetti(A.page); await conConf(A.page);
    await A.page.evaluate(() => { D().piva.s2026 = { v: { imp1: true }, updatedAt: Date.now() }; changed(); });
    const copia = Buffer.from(await A.page.evaluate(async () => [...await Copia.crea(null)]));
    const B = await nuovoDispositivo(browser, { ora: OGGI });
    await B.page.evaluate(() => { tab = 'pro'; render(); (e => { for (let d = e && e.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; })($('cpBox')); document.querySelector('#cpBox [data-cp=riprendi]').click(); });
    await B.page.setInputFiles('#cpFile', { name: 'copia-esempio.soldirini', mimeType: 'application/octet-stream', buffer: copia });
    await B.page.click('[data-cp=usa]');
    await B.page.waitForFunction(() => D().piva && D().piva.conf && D().piva.conf.attiva);
    expect(await B.page.evaluate(() => [D().piva.conf.anno, D().piva.y2026.impPrec, D().piva.s2026.v, catOf(prog('pv'))])).toEqual(['2019', 2910, { imp1: true }, 'piva']);
  });

  test('Drive: un altro telefono ritrova la partita IVA dopo la sincronizzazione (FORMATO_DATI 2)', async ({ browser }) => {
    const drive = new DriveFinto();
    const A = await nuovoDispositivo(browser, { drive, ora: OGGI }); await accedi(A.page); await conProgetti(A.page); await conConf(A.page); await aspettaSync(A.page);
    const B = await nuovoDispositivo(browser, { drive, ora: OGGI }); await accediEsistente(B.page);
    expect(await B.page.evaluate(() => [D().piva.conf.att, D().piva.y2026.redPrec, Piva.stimaDi(2026).ancora, SOLDIRINI_CONFIG.FORMATO_DATI])).toEqual(['prof', 23400, 9010.38, 2]);
    expect(drive.fileDati()[0].appProperties.soldirini_formato).toBe('2');
  });

  // 03 t92 C: con la 26 il file dati su Drive ha formato 2; un telefono con una versione a formato 1 (24c.44, 25) non unisce e non scrive,
  // spiega «Non sincronizza» al tocco; aggiornato alla 26 riparte e unisce le modifiche fatte nel frattempo. La versione di prima si
  // simula con config.js a FORMATO_DATI 1 (stesso codice di R-T1 della 24c.44 e della 25). Con SOLDIRINI_SITI_PRIMA (cartelle dei siti
  // della 24c.44 e della 25, separate da virgole) la stessa prova gira anche sul codice vero di quelle versioni.
  const PRIMA = (process.env.SOLDIRINI_SITI_PRIMA || '').split(',').filter(Boolean).map(x => path.resolve(x));
  for (const sito of [null, ...PRIMA]) test(`formato 2 su Drive: una versione di prima non scrive e lo spiega; con la 26 riparte e unisce${sito ? ' · ' + path.basename(path.dirname(sito)) : ''}`, async ({ browser }) => {
    const drive = new DriveFinto();
    const A = await nuovoDispositivo(browser, { drive, ora: OGGI }); await accedi(A.page); await conProgetti(A.page); await conConf(A.page); await aspettaSync(A.page);
    const f = drive.fileDati()[0]; expect(f.appProperties.soldirini_formato).toBe('2');
    const B = await nuovoDispositivo(browser, { drive, ora: OGGI, ...(sito ? { sito } : {}) });
    if (!sito) { await B.ctx.route(BASE + 'config.js', r => r.fulfill({ contentType: 'text/javascript', body: "window.SOLDIRINI_CONFIG=Object.freeze({PONTE:false,NUOVO_INDIRIZZO:'',FORMATO_DATI:1});" })); await B.page.reload(); await B.page.waitForFunction(() => window.Archivio && Archivio.avviata); }
    await B.page.evaluate(() => { D().fissi = { f9: { id: 'f9', cat: 'casa', nome: 'Affitto', importo: '500', giorno: '3', dal: '2026-01', al: '', rate: '', nota: '', updatedAt: Date.now() } }; changed(); });
    const corpo = f.corpo;
    await B.page.waitForFunction(() => !!(window.google && google.accounts && google.accounts.oauth2)); await B.page.evaluate(() => { login(); });
    await expect(B.page.locator('#sync')).toHaveText('Non sincronizza'); await sincronizza(B.page).catch(() => {});
    expect(f.corpo).toBe(corpo); expect(JSON.parse(f.corpo).fissi?.f9).toBeUndefined(); expect(JSON.parse(f.corpo).piva.conf.anno).toBe('2019');
    expect(await B.page.evaluate(() => !!(D().piva && D().piva.conf))).toBe(false); // nemmeno unisce
    await B.page.evaluate(() => { tab = 'rie'; render(); }); // 60 (N3): nel Calendario la nuvola non c'è
    await B.page.click('#sync'); await expect(B.page.locator('#dlgMsg, #toast').filter({ hasText: 'versione più nuova di Soldirini' })).toHaveCount(1); // 25: finestra [Ho capito]; 24c.44: riga in basso
    if (await B.page.locator('#dlg:not([hidden])').count()) await B.page.click('#dlgBtns [data-i="0"]');
    if (sito) return;
    // aggiornata alla 26: riparte, unisce le due parti
    await B.ctx.unroute(BASE + 'config.js'); await B.page.reload(); await B.page.waitForFunction(() => window.Archivio && Archivio.avviata);
    await sincronizza(B.page);
    expect(JSON.parse(f.corpo).fissi.f9.importo).toBe('500'); expect(await B.page.evaluate(() => [DB.meta.formatoNuovo, D().piva.conf.anno])).toEqual([null, '2019']);
  });
});

// 24c.50 · M3 (04 t99 R-M3-1, testi di 02 T99-31 e T99-32): la soglia dei 35.000 € guarda il reddito dell'anno prima (punto 1 della CU)
test.describe('24c.50 · M3: soglia dei 35.000 € sul reddito dell’anno prima', () => {
  test.slow(); // sul runner di GitHub, con tutta la suite in parallelo, questi casi lunghi superavano i 60 s
  const lavoro2025 = (page, x = {}) => page.evaluate(x => { const l = Stip15.nuovoLavoro('fisso'); Object.assign(l, { id: 'lm', nome: 'Lavoro Esempio', dal: '2025-01-01', al: '',
    paga: Object.assign({}, l.paga, { tipo: 'mensile', importo: '3500' }), updatedAt: Date.now() }, x); D().lavori = { lm: l }; D().buste = {}; D().cu = {};
    // la domanda «Novità: i soldi contano quando entrano» (entrate.js, alla prima sincronizzazione) non c'entra: già risposta
    (D().entrate || (D().entrate = {}))['v24|risposta'] = { risposta: 'no', updatedAt: Date.now() }; changed(); render(); }, x);
  test('M3-1 · lordo 37.000, contributi 3.400,30 → reddito 33.599,70: nessun avviso (prima sì)', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { ora: OGGI });
    const r = await page.evaluate(() => { const m = { y: 2026, incassato: 10000, att: 'prof', aliq: 15, prev: 'gs', altraPrev: true, versati: 0, primoAnno: true, oggi: '2026-11-10' };
      return [PivaCalc.stima({ ...m, redDip: 33599.70 }).avvisi, PivaCalc.stima({ ...m, redDip: 36000 }).avvisi, PivaCalc.stima({ ...m, lordoDip: 37000 }).avvisi]; });
    expect(r).toEqual([[], ['s10'], []]);
  });
  test('M3-2, M3-3 · lavoro del 2025 finito il 30/09/2025: non conta; ancora in corso: conta, con l’avviso di 02; la CU caricata e il punto 1 scritto vincono', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await conProgetti(page, { occ: 0 }); await conConf(page);
    await lavoro2025(page);
    const R = () => page.evaluate(() => Piva.redditoDipPrima(2026));
    expect(await R()).toBeGreaterThan(35000);
    await apriTasse(page);
    await expect((await apriFold(page, 'piva')).locator('[data-pvavv=s10]')).toHaveText('Nel 2025 il tuo reddito da lavoro dipendente ha superato 35.000 €: nel 2026 non puoi stare nel forfettario.Conta il punto 1 della Certificazione Unica, non il lordo. Chiedi al commercialista.');
    await lavoro2025(page, { al: '2025-09-30' }); expect(await R()).toBe(0);                                   // M3-2
    await lavoro2025(page);
    await page.evaluate(() => { D().cu = { c1: { id: 'c1', anno: '2025', tipo: 'dipendente', p1: '33599,70', updatedAt: Date.now() } }; changed(); });
    expect(await R()).toBe(33599.7);                                                                           // M3-1 con la CU
    await page.evaluate(() => { D().piva.y2026.cuP1 = 36000; changed(); }); expect(await R()).toBe(36000);       // il punto 1 scritto vince
    expect(errori).toEqual([]);
  });
  test('T99-32 · senza CU e senza buste del 2025 la domanda del punto 1 in Impostazioni; salvata e tolta lasciandola vuota', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await conConf(page); await lavoro2025(page);
    await apriImpostazioni(page);
    await expect(page.locator('#pvCu label')).toHaveText('Quanto dice il punto 1 della tua Certificazione Unica 2026?');
    await expect(page.locator('#pvCuP1Nota')).toHaveText('Se il lavoro è finito entro il 31/12/2025, non conta: lascia vuoto.');
    await expect(page.locator('#pvCuP1')).toHaveAttribute('inputmode', 'decimal');
    await page.fill('#pvCuP1', '12.345,60'); await page.click('#pvSalva');
    await expect(page.locator('#toast')).toHaveText('✓ Partita IVA salvata.');
    expect(await page.evaluate(() => [D().piva.y2026.cuP1, D().piva.y2026.impPrec, Piva.redditoDipPrima(2026)])).toEqual([12345.6, 2910, 12345.6]);
    await page.fill('#pvCuP1', ''); await page.click('#pvSalva');
    expect(await page.evaluate(() => 'cuP1' in D().piva.y2026)).toBe(false);
    // con una busta del 2025 la domanda non c'è
    await page.evaluate(() => { D().buste = { 'lm|2025-10': { lid: 'lm', mese: '2025-10', lordo: '3500', netto: '2600', updatedAt: 1 } }; changed(); });
    await page.evaluate(() => { tab = 'rie'; render(); }); await apriImpostazioni(page);
    await expect(page.locator('#pvCuP1')).toHaveCount(0);
    expect(errori).toEqual([]);
  });
});
