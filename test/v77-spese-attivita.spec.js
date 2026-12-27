// O3 · P.IVA ordinaria: spese dell'attività (prototipo di 02 approvato da Ste il 23/12; regole di 04,
// consegne/04-regole-piva-ordinaria-2026-12-22.md §3 e §11 punti 2-3; privacy di 03, consegne/03-piano-piva-ordinaria.md PO-1…PO-5).
// Il numero 77 è provvisorio: lo dà 00 alla consegna. Dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { nuovoDispositivo } = require('./helpers/app');
const { OGGI, base, conFattura } = require('./helpers/fatture');

// 78 (O4): il pulsante delle spese sta nella scheda «IVA del 2026»; le spese che contano nella scheda «Partita IVA · ordinario»
const apriTasse = async page => { await page.evaluate(() => { tab = 'tas'; render(); for (const d of document.querySelectorAll('#tasList details[data-fold^="tas:piva"]')) d.open = true; }); return page.locator('#tasList'); };
const costoTasse = d => d.locator('details[data-fold="tas:piva"] .kv', { hasText: 'Spese dell’attività che contano' });
const apriFino = (page, sel) => page.evaluate(s => { for (let e = document.querySelector(s); e; e = e.parentElement) if (e.tagName === 'DETAILS') e.open = true; }, sel);
const righe = loc => loc.evaluate(t => [...t.querySelectorAll('.kv')].map(r => r.innerText.replace(/\s+/g, ' ').trim()));
// spese scritte nei dati come le salva l'app (date di novembre e dicembre 2026, oggi è il 19/11/2026)
const SPESE = {
  s1: { id: 's1', data: '2026-11-12', desc: 'Carburante', tipo: 'auto', imponibile: 82, iva: 18.04, contanti: false, bene: false, created: 1, updatedAt: 1 },
  s2: { id: 's2', data: '2026-11-05', desc: 'Abbonamento software', tipo: 'lavoro', imponibile: 30, iva: 6.6, contanti: false, bene: false, created: 1, updatedAt: 1 },
  s3: { id: 's3', data: '2026-11-02', desc: 'Telefono e internet', tipo: 'tel', imponibile: 25, iva: 5.5, contanti: false, bene: false, created: 1, updatedAt: 1 },
  s4: { id: 's4', data: '2026-10-28', desc: 'Pranzo con un cliente', tipo: 'vitto', imponibile: 40, iva: 4, contanti: true, bene: false, created: 1, updatedAt: 1 },
  s5: { id: 's5', data: '2026-10-20', desc: 'Computer portatile', tipo: 'lavoro', imponibile: 1200, iva: 264, contanti: false, bene: true, created: 1, updatedAt: 1 },
  s6: { id: 's6', data: '2026-10-15', desc: 'Cena in trasferta', tipo: 'vitto', imponibile: 60, iva: 6, contanti: false, bene: false, created: 1, updatedAt: 1 },
  s7: { id: 's7', data: '2026-03-10', desc: 'Corso online', tipo: 'altro', perc: 50, imponibile: 300, iva: 66, contanti: false, bene: false, created: 1, updatedAt: 1 }
};
const conSpese = (page, S = SPESE) => page.evaluate(S => { D().spesePiva = JSON.parse(JSON.stringify(S)); changed(); render(); }, S);

test.describe('O3 · conti delle spese dell’attività (04 §3, §11)', () => {
  let page;
  test.beforeAll(async ({ browser }) => { ({ page } = await nuovoDispositivo(browser, { telefono: false, ora: OGGI })); });
  test('quanto conta ogni spesa: l’IVA che non si recupera diventa costo; contanti, beni sopra 516,46 € e tetto del vitto', async () => {
    const r = await page.evaluate(S => {
      const O = PivaOrdCalc, x = s => (v => [v.costo, v.ivaDetr, v.avvisi])(O.spesa(s));
      const T = O.speseTra(S, '2026-10-01', '2026-12-31', 24000), A = O.speseTra(S, '2026-01-01', '2026-12-31', 2000);
      return { per: Object.fromEntries(Object.values(S).map(s => [s.id, x(s)])), tri: [T.spese.map(s => s.id), T.costo, T.ivaDetr, T.tettoVitto, T.avvisi],
        anno: [A.spese.length, A.costo, A.vittoUsato, A.tettoVitto, A.avvisi], trim: [O.trimestre('2026-11-19'), O.trimestre('2027-01-02').da] };
    }, SPESE);
    expect(r.per).toEqual({
      s1: [18.56, 7.22, []], // auto: IVA 40%; costo (82 + 60% di 18,04) × 20%
      s2: [30, 6.6, []], // lavoro: tutto
      s3: [22.2, 2.75, []], // telefono: IVA 50%; costo (25 + 2,75) × 80%
      s4: [0, 0, ['contanti']], // vitto pagato in contanti: niente
      s5: [0, 264, ['ammortamento']], // bene sopra 516,46: IVA sì, costo da chiedere
      s6: [49.5, 0, []], // vitto: IVA 0, costo (60 + 6) × 75%
      s7: [166.5, 33, []] // altro al 50%: IVA 50%, costo (300 + 33) × 50%
    });
    // 04 (77): «Taxi o NCC» pagato in contanti vale 0 (L. 207/2024 c. 81), con carta tutto; di solito senza IVA (trasporto urbano esente)
    const t = await page.evaluate(() => [true, false].map(contanti => (v => [v.costo, v.ivaDetr, v.avvisi])(PivaOrdCalc.spesa({ tipo: 'taxi', imponibile: 18, iva: 0, contanti }))));
    expect(t).toEqual([[0, 0, ['contanti']], [18, 0, []]]);
    expect(r.tri).toEqual([['s1', 's2', 's3', 's4', 's5', 's6'], 120.26, 280.57, 480, ['contanti', 'ammortamento']]);
    // con 2.000 € di compensi il vitto conta al massimo 40 €
    expect(r.anno).toEqual([7, 277.26, 40, 40, ['contanti', 'ammortamento', 'tettoVitto']]);
    expect(r.trim).toEqual([{ y: 2026, q: 4, da: '2026-10-01', a: '2026-12-31' }, '2027-01-01']);
  });
  test('03 PO-2 e PO-5: la copia tiene solo spese scritte bene; le sbagliate si scartano, non tutta la copia; una cancellata resta solo segno', async () => {
    const r = await page.evaluate(S => {
      const v = () => ({ impost: {} }), ora = Date.now();
      const sporche = Object.assign({}, JSON.parse(JSON.stringify(S)), {
        b1: { data: '2026-11-01', desc: 'x', tipo: 'regalo', imponibile: 1, iva: 0 }, // tipo sconosciuto
        b2: { data: '2026-11-01', desc: 'y'.repeat(201), tipo: 'lavoro', imponibile: 1, iva: 0 }, // descrizione troppo lunga
        b3: { data: '2026-13-01', desc: 'z', tipo: 'lavoro', imponibile: 1, iva: 0 }, // data sbagliata
        b4: { data: '2026-11-01', desc: 'w', tipo: 'altro', imponibile: 1, iva: 0 }, // altro senza percentuale
        b5: { data: '2026-11-01', desc: 'k', tipo: 'lavoro', imponibile: -5, iva: 0 }, // importo negativo
        b6: { data: '2026-11-01', desc: 'q', tipo: 'lavoro', imponibile: '12', iva: 0 }, // importo scritto come testo
        g1: { data: '2026-11-01', desc: '  Penne  ', tipo: 'lavoro', perc: 30, imponibile: 3.456, iva: 0.76, contanti: 'sì', bene: 1, iban: 'IT00X', updatedAt: 5 },
        d1: { deleted: true, desc: 'Vecchia spesa', imponibile: 10, updatedAt: 7 },
        t1: { data: '2026-11-02', desc: ' Taxi\u0007 <b>stazione</b>\n', tipo: 'taxi', imponibile: 18, iva: 0, contanti: true, updatedAt: 3 } // 03 O3-1
      });
      const d = CopiaCalc.pulisci({ spesePiva: sporche }, ora, v);
      const vecchia = CopiaCalc.pulisci({ eventi: {} }, ora, v);
      const tolte = CopiaCalc.conCancellate({ spesePiva: {} }, { spesePiva: { s1: S.s1 } }, 99);
      return [Object.keys(d.spesePiva).sort(), d.spesePiva.g1, d.spesePiva.t1, d.spesePiva.d1, d.spesePiva.s7.perc, 'perc' in d.spesePiva.s1, vecchia.spesePiva, tolte.spesePiva,
        CopiaCalc.RACCOLTE.includes('spesePiva'), CopiaCalc.CON_CANCELLATE.includes('spesePiva')];
    }, SPESE);
    expect(r[0]).toEqual(['d1', 'g1', 's1', 's2', 's3', 's4', 's5', 's6', 's7', 't1']);
    expect(r.splice(2, 1)[0]).toEqual({ id: 't1', data: '2026-11-02', desc: 'Taxi bstazione/b', tipo: 'taxi', imponibile: 18, iva: 0, contanti: true, bene: false, created: 0, updatedAt: 3 });
    expect(r[1]).toEqual({ id: 'g1', data: '2026-11-01', desc: 'Penne', tipo: 'lavoro', imponibile: 3.46, iva: 0.76, contanti: false, bene: false, created: 0, updatedAt: 5 });
    expect(r[2]).toEqual({ id: 'd1', deleted: true, updatedAt: 7 });
    expect([r[3], r[4], r[5]]).toEqual([50, false, undefined]); // una copia vecchia, senza spese, si apre senza spese
    expect(r[6]).toEqual({ s1: { id: 's1', deleted: true, updatedAt: 99 } }); // tolta da «Sostituisci tutto»: solo il segno
    expect([r[7], r[8]]).toEqual([true, true]);
  });
});

test.describe('O3 · Tasse › Partita IVA · ordinario e i fogli delle spese', () => {
  test('senza spese: testo, pulsante e foglio vuoto del prototipo; il forfettario non ha niente', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { telefono: true, ora: OGGI });
    await base(page, { conf: { regime: 'forf' } });
    let d = await apriTasse(page);
    await expect(d.locator('.spaVedi')).toHaveCount(0);
    await base(page, { conf: { regime: 'ord' } });
    d = await apriTasse(page);
    await expect(d.locator('details[data-fold="tas:pivaiva"] .spaVedi')).toHaveCount(1);
    await expect(costoTasse(d)).toHaveCount(0); // senza spese la riga non c'è
    await d.getByRole('button', { name: 'Vedi le spese dell’attività' }).click();
    const m = page.locator('#spaModal');
    await expect(m.locator('#spaTit')).toHaveText('Spese dell’attività');
    await expect(m.locator('.spaVuoto')).toHaveText(/^Ancora nessuna spesa dell’attivitàSegna qui quello che compri per lavorare: software, telefono, auto, pranzi di lavoro\. Ti servono le fatture con la tua partita IVA\.Non cambiano i conti del mese: abbassano le tasse della partita IVA\.$/);
    await expect(m.locator('#spaNew')).toHaveText('Aggiungi la prima spesa');
    expect(errori).toEqual([]);
  });

  test('nuova spesa: «Quanto conta» si aggiorna mentre scrivi; salvata entra in elenco, totali e Tasse; mai nell’indirizzo né in localStorage', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { telefono: true, ora: OGGI });
    await base(page, { conf: { regime: 'ord' } });
    const url = page.url();
    const d = await apriTasse(page);
    await d.locator('.spaVedi').click(); await page.click('#spaNew');
    const f = page.locator('#spfModal');
    await expect(f.locator('#spfTit')).toHaveText('Nuova spesa dell’attività');
    await expect(f.locator('#spfData')).toHaveValue('2026-11-19');
    await expect(f.locator('#spfTipi label')).toHaveText(['Lavoro', 'Auto', 'Telefono e internet', 'Vitto e alloggio', 'Taxi o NCC', 'Altro']); // «Taxi o NCC»: 04 (77)
    await expect(f.locator('input[name=spfTipo][value=lavoro]')).toBeChecked();
    await expect(f.locator('#spfDescN')).toHaveText('Per esempio «Toner stampante»: non serve il nome di chi te l’ha venduta.'); // 03 O3-2
    await expect(f.locator('.spfCard')).toContainText('Li trovi sulla fattura: deve avere la tua partita IVA.');
    await expect(f.locator('label[for=spfCont]')).toHaveText('Pagata in contantiVitto, alloggio, viaggi e trasporti pagati in contanti non contano.');
    await expect(f.locator('label[for=spfBene]')).toHaveText('Bene che dura, sopra 516,46\u00a0€Per esempio computer, mobili, attrezzi.');
    await f.locator('#spfDesc').fill('Carburante'); await f.locator('#spfData').fill('2026-11-12');
    await f.locator('input[name=spfTipo][value=auto]').check();
    await f.locator('#spfImp').fill('82,00'); await f.locator('#spfIva').fill('18,04');
    expect(await righe(page.locator('#spfConta'))).toEqual(['Costo che conta (20%) 18,56 €', 'IVA che recuperi (40%) 7,22 €']);
    await expect(page.locator('#spfConta p')).toHaveText('Per l’auto usata anche per te l’app fa una stima semplice. Se la compri, chiedi al commercialista: il costo si divide in più anni.');
    await f.locator('#spfOk').click();
    await expect(f).toBeHidden(); await expect(page.locator('#toast')).toContainText('✓ Spesa salvata');
    const m = page.locator('#spaModal');
    await expect(m.locator('.spaPer button')).toHaveText(['Ottobre – dicembre', 'Anno 2026']);
    expect(await righe(m.locator('.spaTot'))).toEqual(['Spese che contano 18,56 €', 'IVA delle spese che recuperi 7,22 €']);
    await expect(m.locator('.spaMese h3')).toHaveText(['Novembre']);
    await expect(m.locator('.sparow')).toHaveText(['Carburante12 nov · Auto · conta 20% del costo · IVA recuperata 40%82,00 €\u00a0›']);
    await expect(m.locator('#spaNew')).toHaveText('Aggiungi una spesa');
    await page.click('#spaClose');
    await expect(costoTasse(d)).toHaveText('Spese dell’attività che contano− 18,56 €');
    const s = await page.evaluate(() => Object.values(D().spesePiva));
    expect(s.map(x => [x.desc, x.data, x.tipo, x.imponibile, x.iva, x.contanti, x.bene])).toEqual([['Carburante', '2026-11-12', 'auto', 82, 18.04, false, false]]);
    // 03 PO-1: niente nell'indirizzo, in localStorage o in sessionStorage
    expect(page.url()).toBe(url);
    expect(await page.evaluate(() => JSON.stringify(Object.assign({}, localStorage)) + JSON.stringify(Object.assign({}, sessionStorage)))).not.toContain('Carburante');
    expect(errori).toEqual([]);
  });

  test('contanti, bene sopra 516,46 €, altro con la percentuale; correggere ed eliminare (resta solo il segno)', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { telefono: true, ora: OGGI });
    await base(page, { conf: { regime: 'ord' } });
    await conSpese(page);
    // compensi entrati: 960 € a ottobre e 1.000 € a novembre → vitto e alloggio al massimo 39,20 €
    await page.evaluate(() => { D().pagamenti['pa|2026-10|o'] = { pagato: true, data: '2026-10-20', updatedAt: 1 }; D().pagamenti['pa|2026-11|o'] = { pagato: true, data: '2026-11-15', updatedAt: 1 }; changed(); render(); });
    expect(await page.evaluate(() => SpesePiva.compensi(2026))).toBe(1960);
    const d = await apriTasse(page);
    await expect(costoTasse(d)).toHaveText('Spese dell’attività che contano− 276,46 €'); // l'anno intero: le 6 da ottobre (109,96 €) e il corso di marzo (166,50 €)
    await d.locator('.spaVedi').click();
    const m = page.locator('#spaModal');
    await expect(m.locator('.spaMese h3')).toHaveText(['Novembre', 'Ottobre']);
    await expect(m.locator('.sparow')).toHaveText([
      'Carburante12 nov · Auto · conta 20% del costo · IVA recuperata 40%82,00 €\u00a0›',
      'Abbonamento software5 nov · Lavoro · conta tutto · IVA recuperata tutta30,00 €\u00a0›',
      'Telefono e internet2 nov · conta 80% del costo · IVA recuperata 50%25,00 €\u00a0›',
      'Pranzo con un cliente28 ott · Vitto e alloggio · pagato in contantiNon conta: pagato in contanti40,00 €\u00a0›',
      'Computer portatile20 ott · Lavoro · IVA recuperata tuttaSi divide in più anni: chiedi al commercialista1.200,00 €\u00a0›',
      'Cena in trasferta15 ott · Vitto e alloggio · conta 75% del costo · senza fattura · IVA no60,00 €\u00a0›']);
    await expect(m.locator('.spaMese').last().locator('p')).toHaveText('Vitto e alloggio contano al massimo il 2% dei compensi: nel 2026 fino a 39,20 €.');
    await m.getByRole('button', { name: 'Anno 2026' }).click();
    await expect(m.getByRole('button', { name: 'Anno 2026' })).toHaveAttribute('aria-pressed', 'true');
    await expect(m.locator('.spaMese h3')).toHaveText(['Novembre', 'Ottobre', 'Marzo']);
    await m.getByRole('button', { name: 'Ottobre – dicembre' }).click();
    // contanti
    await m.locator('[data-spf=s4]').click();
    const f = page.locator('#spfModal');
    await expect(f.locator('#spfTit')).toHaveText('Spesa dell’attività');
    expect(await righe(page.locator('#spfConta'))).toEqual(['Costo che conta 0,00 €', 'IVA che recuperi 0,00 €']);
    await expect(page.locator('#spfConta .spaAvv')).toHaveText('⚠ Dal 2025 vitto, alloggio, viaggi e trasporti pagati in contanti non contano per le tasse. La prossima volta paga con carta o bonifico.');
    await f.locator('#spfCont').uncheck();
    expect(await righe(page.locator('#spfConta'))).toEqual(['Costo che conta (75%) 33,00 €', 'IVA che recuperi 0,00 €']);
    await page.click('#spfClose');
    // bene
    await m.locator('[data-spf=s5]').click();
    expect(await righe(page.locator('#spfConta'))).toEqual(['IVA che recuperi (tutta) 264,00 €', 'Costo che conta quest’anno da chiedere']);
    await expect(page.locator('#spfConta .spaAvv')).toHaveText('⚠ Un bene sopra 516,46 € si divide in più anni. Soldirini per ora non lo conta nel costo: chiedi al commercialista quanto conta ogni anno.');
    await page.click('#spfClose');
    // altro: la percentuale compare solo con «Altro» ed è obbligatoria
    await page.click('#spaNew');
    await expect(f.locator('#spfPercBox')).toBeHidden();
    await f.locator('#spfDesc').fill('Stampante in affitto'); await f.locator('input[name=spfTipo][value=altro]').check();
    await expect(f.locator('#spfPercBox')).toBeVisible();
    await expect(f.locator('#spfPercBox')).toContainText('Quanto la usi per il lavoro? (%)La stessa percentuale vale per il costo e per l’IVA.');
    await f.locator('#spfImp').fill('300'); await f.locator('#spfIva').fill('66');
    await f.locator('#spfOk').click();
    await expect(f.locator('#spfErr')).toHaveText('Scrivi un numero da 0 a 100.');
    await f.locator('#spfPerc').fill('50');
    expect(await righe(page.locator('#spfConta'))).toEqual(['Costo che conta (50%) 166,50 €', 'IVA che recuperi (50%) 33,00 €']);
    await f.locator('#spfOk').click(); await expect(f).toBeHidden();
    // correggere: l'importo cambia, il resto resta
    await m.locator('[data-spf=s2]').click();
    await f.locator('#spfImp').fill('35,50'); await f.locator('#spfOk').click(); await expect(f).toBeHidden();
    expect(await page.evaluate(() => [D().spesePiva.s2.imponibile, D().spesePiva.s2.desc, D().spesePiva.s2.created])).toEqual([35.5, 'Abbonamento software', 1]);
    // eliminare: dopo la conferma resta solo il segno
    await m.locator('[data-spf=s1]').click(); await f.locator('#spfDel').click();
    await page.locator('#dlgBtns button', { hasText: 'Elimina' }).click();
    await expect(f).toBeHidden();
    expect(await page.evaluate(() => D().spesePiva.s1)).toEqual({ id: 's1', deleted: true, updatedAt: expect.any(Number) });
    await page.locator('#toast button', { hasText: 'Annulla' }).click();
    expect(await page.evaluate(() => D().spesePiva.s1.desc)).toBe('Carburante');
    expect(errori).toEqual([]);
  });

  test('avviso arancione: fatture con IVA e fatture senza IVA nello stesso anno (pro-rata)', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { telefono: true, ora: OGGI });
    await base(page, { conf: { regime: 'ord' } });
    await conSpese(page, { s2: SPESE.s2 });
    const reg = iva => ({ regime: 'ord', rivalsa: true, bollo: true, prev: 'gs', iva, ritenuta: false });
    await conFattura(page, { id: 'f1', numero: 14, regole: reg({ aliq: 22 }), totali: { imponibile: 1040, iva: 228.8, totale: 1268.8, ricevuto: 1268.8 } });
    const d = await apriTasse(page);
    await d.locator('.spaVedi').click();
    await expect(page.locator('#spaModal .spaTot .spaAvv')).toHaveCount(0);
    await page.click('#spaClose');
    await conFattura(page, { id: 'f2', numero: 15, regole: reg({ esente: 'n18' }), totali: { imponibile: 1000, iva: 0, bollo: 2, totale: 1002, ricevuto: 1002 } });
    await d.locator('.spaVedi').click();
    await expect(page.locator('#spaModal .spaTot .spaAvv')).toHaveText('⚠ Hai fatture con IVA e fatture senza IVA: l’IVA delle spese si recupera solo in parte. Chiedi al commercialista quanta.');
    expect(errori).toEqual([]);
  });

  test('03 PO-3 e PO-4: «Elimina il mese» le lascia e lo dice; «Azzera tutti i dati» le cancella', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { telefono: true, ora: OGGI });
    await base(page, { conf: { regime: 'ord' } });
    await conSpese(page);
    await page.evaluate(() => { cur = '2026-11'; tab = 'pro'; render(); (e => { for (let d = e && e.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; })($('emApri')); });
    await page.click('#emApri');
    await expect(page.locator('#emModal .emspa')).toHaveText('Le spese dell’attività non si cancellano qui: le trovi in Tasse.');
    await page.locator('#emMese').fill('2026-09'); await page.locator('#emMese').dispatchEvent('change');
    await expect(page.locator('#emModal .emspa')).toHaveCount(0);
    await page.keyboard.press('Escape'); await page.evaluate(() => { $('emModal').hidden = true; document.body.classList.remove('noscroll'); });
    await page.evaluate(() => { DB.meta.copia = { password: false }; persist(); vaiA('pro'); });
    await apriFino(page, '#azzApri'); await page.click('#azzApri');
    await page.locator('#dlgBtns button', { hasText: 'Salva la copia e continua' }).click();
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-cp=salvano]')]);
    expect(dl.suggestedFilename()).toMatch(/\.soldirini$/);
    await page.locator('#dlgBtns button', { hasText: 'Azzera tutto' }).click();
    await expect.poll(() => page.evaluate(() => Object.keys(D().spesePiva || {}).length)).toBe(0);
    expect(errori).toEqual([]);
  });

  test('77 (00): nell’ordinario la finestra dei progetti non dice più «stima del forfettario»', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { telefono: true, ora: OGGI });
    await base(page, { conf: { regime: 'ord' } });
    await page.evaluate(() => { const p = nuovoProgetto({ id: 'pb', nome: 'Beta Studio' }); p.updatedAt = Date.now(); D().progetti.pb = p; changed(); tab = 'pro'; render(); });
    await page.locator('#foldPiva summary').click();
    await expect(page.locator('#pvProgetti')).toContainText('I loro compensi contano come entrate della partita IVA.');
    await page.click('#pvCollega');
    await expect(page.locator('#dlgMsg .dlgp')).toHaveText('I compensi di questi progetti contano come entrate della partita IVA.');
    await page.locator('#dlgBtns button').first().click();
    await page.evaluate(() => { D().progetti.pa.ore.categoria = 'occasionale'; D().progetti.pa.updatedAt = Date.now(); changed(); render(); });
    await page.evaluate(() => { tab = 'pro'; render(); $('foldPiva').open = false; });
    await page.locator('#foldPiva summary').click();
    await expect(page.locator('#pvProgetti')).toContainText('Nessun progetto collegato: i loro compensi non contano come entrate della partita IVA.');
    expect(errori).toEqual([]);
  });
});
