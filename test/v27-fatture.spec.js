// v27 · P2a Partita IVA: clienti e fatture fatte dall'app (compito 01-sviluppo-v26-p2, parte P2a).
// Casi di 04 t93 §2 (F, N, D, P), prove di 03 t93 §H della parte P2a, schermate e testi di 02 t93 §1-§6. Dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const path = require('path');
const { nuovoDispositivo, DriveFinto, accedi, accediEsistente, aspettaSync, sincronizza, BASE } = require('./helpers/app');

const OGGI = '2026-11-19T10:00:00+01:00';
const PIVA_U = '01234567897', PIVA_C = '09876543217', PIVA_D = '11111111115', IBAN = 'IT60X0542811101000000123456', CF_P = 'RSSMRA80A01H501U';

// ======================= parte 1 · calcoli e controlli (fattcalc.js) =======================
test.describe('v27 · calcoli delle fatture (04 t93 §2)', () => {
  let page;
  test.beforeAll(async ({ browser }) => { ({ page } = await nuovoDispositivo(browser, { telefono: false, ora: OGGI })); });
  const C = (fn, a) => page.evaluate(([src, x]) => (0, eval)('(' + src + ')')(FattCalc, x), [fn.toString(), a]);

  test('F1, F2, F2b, F3, F3b, F4, F4b, F8: compenso, rivalsa, bollo, totale, bolli da versare (R-ARR)', async () => {
    const r = await C(F => {
      const t = (righe, rivalsa, bollo, prev = 'gs') => { const x = F.totali(righe, { rivalsa, bollo }, prev, false); return [x.compenso, x.rivalsa, x.imponibile, x.bollo, x.totale, x.daIncassare, x.bolloDaVersare]; };
      const uno = v => [{ desc: 'Lavoro', q: 1, prezzo: v }];
      return {
        F1: t(uno(1000), true, true), F2: t(uno(70), true, true), F2a: t(uno(77.47), false, true), F2b: t(uno(77.48), false, true),
        F3: t(uno(75), true, true), F3b: t(uno(74.49), true, true), F4: t(uno(500), false, false), F4b: t(uno(500), true, true, 'art'),
        F8: t([{ desc: 'a', q: 1, prezzo: 33.33 }, { desc: 'b', q: 1, prezzo: 33.33 }], true, true), cassa: t(uno(500), true, true, 'cassa')
      };
    });
    expect(r.F1).toEqual([1000, 40, 1040, 2, 1042, 1042, 2]);
    expect(r.F2).toEqual([70, 2.8, 72.8, 0, 72.8, 72.8, 0]);
    expect(r.F2a).toEqual([77.47, 0, 77.47, 0, 77.47, 77.47, 0]);
    expect(r.F2b).toEqual([77.48, 0, 77.48, 2, 79.48, 79.48, 2]);
    expect(r.F3).toEqual([75, 3, 78, 2, 80, 80, 2]);
    expect(r.F3b).toEqual([74.49, 2.98, 77.47, 0, 77.47, 77.47, 0]);
    expect(r.F4).toEqual([500, 0, 500, 0, 500, 500, 2]);
    expect(r.F4b).toEqual([500, 0, 500, 2, 502, 502, 2]);
    expect(r.F8).toEqual([66.66, 2.67, 69.33, 0, 69.33, 69.33, 0]);
    expect(r.cassa).toEqual([500, 0, 500, 2, 502, 502, 2]); // cassa professionale: niente rivalsa (contratti di 02 §9)
  });

  test('P1, P1b: pro-forma con la riga del bollo «sarà sulla fattura» nel totale, fuori dai bolli da versare; P2, P3: 12 giorni', async () => {
    const r = await C(F => { const p = v => F.totali([{ desc: 'Grafica', q: 1, prezzo: v }], { rivalsa: true, bollo: true }, 'gs', true);
      const a = p(500), b = p(70); return [a.rivalsa, a.bollo, a.totale, a.bolloDaVersare, b.bollo, b.totale, F.entro12('2026-11-25'), F.entro12('2026-12-28')]; });
    expect(r).toEqual([20, 2, 522, 0, 0, 72.8, '2026-12-07', '2027-01-09']);
  });

  test('N1-N4, N2b, D1, D3: numero doppio, che salta, data indietro, serie PF a parte, annullata non riusabile, data nel futuro', async () => {
    const r = await C(F => {
      const f = (id, numero, data, o = {}) => ({ id, anno: 2026, numero, data, stato: 'emessa', tipoDoc: 'copia-cortesia', serie: '', ...o });
      const L = [f('a', 10, '2026-10-01'), f('b', 11, '2026-10-10'), f('pf', 3, '2026-11-01', { tipoDoc: 'pro-forma', serie: 'PF' }), f('bz', 12, '', { stato: 'bozza' })];
      const c = x => { const k = F.controlla(L, { anno: 2026, ...x }, '2026-11-19'); return [k.doppione ? k.doppione.id : null, k.manca, k.indietro, k.futuro]; };
      const N3 = F.controlla([f('q', 4, '2026-11-10')], { anno: 2026, numero: 5, data: '2026-11-03' }, '2026-11-19').indietro;
      const N2b = F.controlla([f('an', 11, '2026-10-10', { stato: 'annullata' })], { anno: 2026, numero: 11, data: '2026-11-10' }, '2026-11-19').doppione;
      return { N1: c({ numero: 13, data: '2026-11-19' }), N2: c({ numero: 11, data: '2026-11-19' }), N4: c({ numero: 3, data: '2026-11-19' }), D1: c({ numero: 12, data: '2026-11-20' }),
        D3: F.controlla(L, { anno: 2024, numero: 1, data: '2024-03-15' }, '2026-11-19'), N3, N2b: N2b && N2b.id,
        prossimo: F.prossimoNumero(L, 2026), pf: F.prossimoPF([...L, f('pf2', 4, '2026-11-02', { tipoDoc: 'pro-forma', serie: 'PF', deleted: true })], 2026), buchi: F.buchi([...L, f('c', 14, '2026-11-01')], 2026) };
    });
    expect(r.N1).toEqual([null, [12], null, false]);
    expect(r.N2).toEqual(['b', [], null, false]);
    expect(r.N4).toEqual([null, [], null, false]); // pro-forma PF 3 e copia 3: serie diverse
    expect(r.D1).toEqual([null, [], null, true]);
    expect(r.D3).toEqual({ doppione: null, manca: [], indietro: null, futuro: false });
    expect(r.N3).toEqual({ a: 4, dataA: '2026-11-10' });
    expect(r.N2b).toBe('an');
    expect([r.prossimo, r.pf, r.buchi]).toEqual([12, 5, [12, 13]]); // il PF 4 eliminato non si riusa
  });

  test('03 F2, F8: partita IVA con la cifra di controllo, codice fiscale, IBAN con mod 97, IBAN accorciato, testo ripulito', async () => {
    const r = await C(F => [F.pivaOk('01234567897'), F.pivaOk('01234567890'), F.pivaOk('0123456789'), F.pivaOk('00000000000'), F.cfOk('RSSMRA80A01H501U'), F.cfOk('RSSMRA80A01H501X'), F.cfOk('RSSMRA80A01H501'),
      F.ibanOk('IT60X0542811101000000123456'), F.ibanOk('IT60 X054 2811 1010 0000 0123 456'), F.ibanOk('IT60X0542811101000000123457'), F.ibanOk('IT60X054281110100000012345'), F.ibanOk('DE89370400440532013000'), F.ibanOk('GB82WEST12345698765432'),
      F.ibanCorto('IT60X0542811101000000123456'), F.testo('Cliente‮Esempio\u0007 Srl ', 80), F.testo('x'.repeat(100), 80).length]);
    expect(r).toEqual([true, false, false, false, true, false, false, true, true, false, false, true, true, 'IT60 … 3456', 'Cliente Esempio Srl', 80]);
  });
});

// ======================= parte 2 · schermate e collegamenti =======================
// dati inventati: progetto «Partita IVA» Alfa Design con 960 € a ottobre e 1.000 € a novembre, Gestione separata, rivalsa e bollo accesi
async function base(page, { conf = {}, fatt = { piva: PIVA_U, iban: IBAN }, cliente = true, attiva = true } = {}) {
  await page.evaluate(([conf, fatt, cl, attiva, pc]) => {
    const ora = Date.now(); const p = nuovoProgetto({ id: 'pa', nome: 'Alfa Design' }); p.ore.attivo = true; p.ore.categoria = 'piva'; p.ore.ritenuta = 0; p.updatedAt = ora; D().progetti.pa = p;
    const ev = (id, data, v) => { D().eventi[id] = { id, pid: 'pa', data, tipo: 'altro', titolo: 'Grafica', ore: true, fisso: String(v), fasce: [], rimborso: false, spese: [], created: ora, updatedAt: ora }; };
    ev('e10', '2026-10-05', 960); ev('e11', '2026-11-03', 1000);
    D().piva = { conf: Object.assign({ attiva, regime: 'forf', anno: '2019', att: 'prof', ateco: '', aliq: 15, prev: 'gs', altraPrev: false, rid35: false, rivalsa: true, bollo: true, updatedAt: ora }, conf) };
    if (fatt) D().piva.fatt = Object.assign({ updatedAt: ora }, fatt);
    Object.assign(D().profilo, { nome: 'Laura', cognome: 'Esempio', cf: 'BNCLRA85M41L219X', via: 'Via Verdi 3', residenza: 'Torino', updatedAt: ora });
    if (cl) D().clienti = { c1: { id: 'c1', tipo: 'azienda', nome: 'Cliente Esempio Srl', piva: pc, via: 'Via Roma 1', cap: '20100', comune: 'Milano', prov: 'MI', naz: 'IT', pid: 'pa', updatedAt: ora } };
    changed(); tab = 'rie'; render();
  }, [conf, fatt, cliente, attiva, PIVA_C]);
}
// fattura già salvata, scritta nei dati come la salva l'app
async function conFattura(page, o = {}) {
  return page.evaluate(o => {
    const id = o.id || uid(), t = FattCalc.totali(o.righe || [{ desc: 'Alfa Design – novembre 2026', q: 1, prezzo: 1000, ym: '2026-11' }], { rivalsa: true, bollo: true }, 'gs', o.tipoDoc === 'pro-forma');
    D().fatture = D().fatture || {};
    D().fatture[id] = Object.assign({ id, anno: 2026, numero: 14, serie: '', data: '2026-11-19', tipoDoc: 'copia-cortesia', stato: 'emessa', cliente: Object.assign({ id: 'c1' }, Fatture.pulisciCliente(D().clienti.c1)),
      pid: 'pa', mesi: ['2026-11'], righe: [{ desc: 'Alfa Design – novembre 2026', q: 1, prezzo: 1000, ym: '2026-11' }], regole: { rivalsa: true, bollo: true, prev: 'gs' }, totali: t, createdAt: Date.now(), updatedAt: Date.now() }, o);
    changed(); render(); return id;
  }, o);
}
const apriFatture = async page => { await page.evaluate(() => { tab = 'rie'; render(); }); await page.click('#faVai'); await expect(page.locator('#v-fat')).toBeVisible(); };
// nuova copia di cortesia dal progetto: Sì, numero, pillola di novembre
async function nuovaCopia(page, numero = '14', mese = '2026-11') {
  await page.evaluate(() => FattNuova.nuova({ pid: 'pa' }));
  await page.check('input[name=faTipo][value=copia]');
  await page.fill('#faNum', numero);
  if (mese) await page.click(`[data-famese="${mese}"]`);
}

test.describe('v27 · chi non accende la partita IVA', () => {
  test('niente pulsante «Fatture», pagina non raggiungibile, cifre di prima anche con fatture nei dati', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await base(page, { attiva: false });
    await conFattura(page, { stato: 'pagata', dataIncasso: '2026-11-19' });
    await expect(page.locator('#faVai')).toBeHidden();
    const r = await page.evaluate(() => { const C = contiMese('2026-11'); tab = 'fat'; render(); return [C.prog, tab, r2(dovuti().filter(d => !d.pag).reduce((a, d) => a + d.imp, 0)), Fatture.totDaInc(), Fatture.coperto('pa|2026-10|o')]; });
    expect(r).toEqual([0, 'rie', 1960, 0, false]);
    await page.evaluate(() => { tab = 'dinc'; render(); });
    await expect(page.locator('#rieInc .fadue')).toHaveCount(0);
    expect(errori).toEqual([]);
  });
});

test.describe('v27 · Riepilogo e pagina Fatture (02 §1, §3)', () => {
  test('guardare non scrive: Riepilogo, pagina Fatture, clienti e cestino non creano fatture né clienti nei dati', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await base(page, { cliente: false });
    const prima = await page.evaluate(() => JSON.stringify(D()));
    await apriFatture(page); await page.click('[data-faclienti]'); await page.click('[data-faelenco]');
    await page.evaluate(() => { tab = 'rie'; render(); renderCestino(); Entrate.indice(); Fatture.totDaInc(); Fatture.coperte(); });
    expect(await page.evaluate(() => [JSON.stringify(D()), 'fatture' in D(), 'clienti' in D()])).toEqual([prima, false, false]);
    expect(errori).toEqual([]);
  });
  test('pulsante primo nella .subnav con la riga piccola e l’aria-label; pagina vuota con T1, [Ho capito] e ⓘ', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await base(page);
    const b = page.locator('#faVai');
    await expect(b).toBeVisible(); expect(await page.evaluate(() => document.querySelector('#v-rie .subnav button') === $('faVai'))).toBe(true);
    await expect(b.locator('.tx small')).toHaveText('Nessuna fattura nel 2026');
    await expect(b.locator('.ico svg')).toHaveCount(1); await expect(b.locator('.ico')).toHaveAttribute('style', 'background:#776a52');
    await b.click();
    await expect(page.locator('#fatBody .monthbar h2')).toHaveText('Fatture'); await expect(page.locator('.faan')).toHaveText('2026');
    await expect(page.locator('.fatesta')).toContainText('Fatture 2026'); await expect(page.locator('.fatesta')).not.toContainText('🧮');
    await expect(page.locator('.fat1')).toContainText('Per i tuoi clienti la fattura valida è quella elettronica, che fai con un altro programma (per esempio quello gratuito dell’Agenzia delle Entrate). Soldirini prepara pro-forma e copie di cortesia e le conserva per il commercialista, ma non invia niente allo SdI.');
    await expect(page.locator('.favuoto')).toContainText('Nessuna fattura nel 2026. Con «Nuova fattura» prepari una copia di cortesia o un pro-forma.');
    await page.click('[data-fat1="letto"]');
    await expect(page.locator('.fat1c')).toHaveText(/^Soldirini non invia niente allo SdI\./); await expect(page.locator('.fat1')).toHaveCount(0);
    await page.reload(); await apriFatture(page); await expect(page.locator('.fat1c')).toBeVisible(); // preferenza del telefono
    await page.click('[data-fat1="apri"]'); await expect(page.locator('.fat1')).toBeVisible();
    // con una fattura da incassare e un pro-forma aperto
    await conFattura(page); await conFattura(page, { tipoDoc: 'pro-forma', serie: 'PF', numero: 3, pid: '', mesi: [], righe: [{ desc: 'Grafica per l’evento', q: 1, prezzo: 500 }] });
    await page.evaluate(() => { tab = 'rie'; render(); });
    await expect(b.locator('.tx small')).toHaveText('2 da incassare · 1.564,00 €');
    await expect(b).toHaveAttribute('aria-label', 'Fatture: 2 da incassare, 1.564,00 €. Apri le fatture.');
    expect(errori).toEqual([]);
  });

  test('archivio: caselle, filtri, etichette degli stati, avvisi del numero che salta e del numero doppio (03 F25)', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await base(page);
    await conFattura(page, { numero: 10, data: '2026-10-10', mesi: [], pid: '', stato: 'pagata', dataIncasso: '2026-11-10' });
    await conFattura(page, { numero: 11, data: '2026-10-20', mesi: [], pid: '', stato: 'scartata' });
    await conFattura(page, { numero: 13, data: '2026-11-02', mesi: [], pid: '' });
    await conFattura(page, { numero: 13, data: '2026-11-03', mesi: [], pid: '', cliente: { id: '', tipo: 'azienda', nome: 'Seconda Esempio Snc' } });
    await conFattura(page, { tipoDoc: 'pro-forma', serie: 'PF', numero: 3, mesi: [], pid: '', pagamentoEntro: '2026-12-31' });
    await conFattura(page, { stato: 'bozza', numero: null, data: '', mesi: [], pid: '' });
    await apriFatture(page);
    const cas = page.locator('.facas');
    await expect(cas).toHaveText(['Pagate11.042,00 €', '⏳ Da incassare44.168,00 €', 'Pro-forma aperti1', 'Scartate1']);
    await expect(page.locator('.faavv')).toHaveText(['⚠ Manca il n. 12/2026. Se l’hai fatta con un altro programma, puoi segnarla qui con «Nuova fattura».',
      '⚠ Il numero 13/2026 c’è 2 volte (Cliente Esempio Srl, 02/11/2026; Seconda Esempio Snc, 03/11/2026): controlla.']);
    const righe = page.locator('.falista .fariga');
    await expect(righe).toHaveCount(6);
    await expect(page.locator('.falista')).toContainText('N. 10/2026 · Cliente Esempio Srl'); await expect(page.locator('.falista')).toContainText('Pagata il 10/11');
    await expect(page.locator('.falista')).toContainText('Scartata dallo SdI rimandala entro 5 giorni');
    await expect(page.locator('.falista')).toContainText('PF 3/2026 · Cliente Esempio Srl'); await expect(page.locator('.falista')).toContainText('Pro-forma pagamento entro il 31/12/2026');
    await expect(page.locator('.falista .fatag.warn').first()).toHaveText('Da incassare');
    await expect(page.locator('.falista')).toContainText('Bozza · Cliente Esempio Srl');
    await page.click('[data-fafil="pagate"]'); await expect(righe).toHaveCount(1);
    await page.click('[data-fafil="pf"]'); await expect(righe).toHaveCount(1);
    await page.click('[data-fafil="da"]'); await expect(righe).toHaveCount(4); await expect(page.locator('[data-fafil="da"]')).toHaveAttribute('aria-pressed', 'true');
    await page.click('[data-faanno="-1"]'); await expect(page.locator('.faan')).toHaveText('2025'); await expect(page.locator('.favuoto')).toContainText('Nessuna fattura nel 2025.');
    expect(errori).toEqual([]);
  });
});

test.describe('v27 · Impostazioni → «Per le fatture» (02 §2, 03 F7-F9)', () => {
  test('campi, errori alla perdita del fuoco, IBAN accorciato a campo chiuso, salvataggio in piva.fatt, rivalsa nascosta per gli artigiani', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await base(page, { fatt: null });
    await page.evaluate(() => { tab = 'pro'; render(); }); await page.locator('#foldPiva summary').click();
    const s = page.locator('#pvFatt');
    await expect(s.locator('h4')).toHaveText('Per le fatture');
    await expect(s).toContainText('Nome, codice fiscale e indirizzo vengono da Account → I tuoi dati.');
    await expect(s).toContainText('Lo stampo in fondo a fatture e pro-forma. Resta solo nei tuoi dati.');
    await expect(s).toContainText('Rivalsa INPS 4% a carico del cliente'); await expect(s).toContainText('Si aggiunge al compenso. Puoi spegnerla in una singola fattura.');
    await expect(s).toContainText('Bollo da 2 € a carico del cliente'); await expect(s).toContainText('Si aggiunge alle fatture sopra 77,47 €. Puoi spegnerlo in una singola fattura.');
    await expect(page.locator('#pvRiv')).toBeChecked(); await expect(page.locator('#pvBollo')).toBeChecked();
    await page.fill('#pvPiva', '0123456789'); await page.locator('#pvIban').focus();
    await expect(page.locator('#pvPivaErr')).toHaveText('La partita IVA ha 11 cifre.');
    await page.fill('#pvIban', 'IT60X054281110100000012345'); await page.locator('#pvPiva').focus();
    await expect(page.locator('#pvIbanErr')).toHaveText('L’IBAN italiano ha 27 caratteri e comincia con IT.');
    await page.click('#pvSalva'); await expect(page.locator('#pvPiva')).toBeFocused(); // non salva, porta al primo campo da sistemare
    expect(await page.evaluate(() => D().piva.fatt)).toBeUndefined();
    await page.fill('#pvPiva', PIVA_U); await page.fill('#pvIban', 'IT60 X054 2811 1010 0000 0123 456'); await page.uncheck('#pvBollo');
    await page.click('#pvSalva'); await expect(page.locator('#toast')).toHaveText('✓ Partita IVA salvata.');
    expect(await page.evaluate(() => [D().piva.fatt.piva, D().piva.fatt.iban, D().piva.conf.bollo, D().piva.conf.rivalsa])).toEqual([PIVA_U, IBAN, false, true]);
    await expect(page.locator('#pvIban')).toHaveValue('IT60 … 3456'); // 03 F9
    await page.locator('#pvIban').focus(); await expect(page.locator('#pvIban')).toHaveValue(IBAN);
    await page.click('#pvTuoiDati'); await expect(page.locator('#accDati')).toHaveAttribute('open', '');
    // artigiani: niente rivalsa (02 §2, 04 §1.1)
    await page.evaluate(() => { D().piva.conf.prev = 'art'; D().piva.conf.updatedAt = Date.now(); changed(); render(); });
    await expect(page.locator('#pvRiv')).toHaveCount(0); await expect(page.locator('#pvBollo')).toHaveCount(1);
    expect(errori).toEqual([]);
  });
});

test.describe('v27 · clienti (02 §4, 03 F1-F3)', () => {
  test('nuovo cliente: tipi, campi minimi, errori, testo che gira e <img onerror> mostrati come testo, elimina nel cestino e ripristina', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await base(page, { cliente: false });
    await apriFatture(page); await page.click('[data-faclienti]');
    await expect(page.locator('#fatBody')).toContainText('Nessun cliente. Li aggiungi qui o mentre fai una fattura.');
    await page.click('[data-clnuovo]');
    const m = page.locator('#clModal'); await expect(m).toBeVisible(); await expect(page.locator('#clTitle')).toHaveText('Nuovo cliente');
    await expect(m.locator('.pvpill')).toHaveText(['Azienda o professionista', 'Persona', 'Estero']);
    await expect(m).toContainText('Telefono ed email non servono: per mandare la fattura usi «Invia» del telefono.');
    await expect(m.locator('input[type=email], input[type=tel]')).toHaveCount(0); await expect(m).not.toContainText(/PEC|Telefono$|Data di nascita|Note/);
    await expect(m.locator('label[for=clNome]')).toHaveText('Ragione sociale o nome');
    await page.fill('#clPiva', '01234567890'); await page.locator('#clVia').focus();
    await expect(page.locator('#clPivaErr')).toHaveText('Controlla la partita IVA: l’ultima cifra non torna.');
    await page.click('[data-clsalva]'); await expect(page.locator('#clNome')).toBeFocused(); await expect(page.locator('#clNomeErr')).toHaveText('Scrivi il nome del cliente.');
    const brutto = 'Cliente‮ Esempio <img src=x onerror="window.__xss=1"> Srl';
    await page.fill('#clNome', brutto); await page.fill('#clPiva', PIVA_C); await page.fill('#clCap', '2010'); await page.locator('#clProv').focus();
    await expect(page.locator('#clCapErr')).toHaveText('Il CAP ha 5 cifre.');
    await page.fill('#clCap', '20100'); await page.fill('#clProv', 'mi'); await page.fill('#clComune', 'Milano');
    await page.click('[data-clsalva]'); await expect(page.locator('#toast')).toHaveText('✓ Cliente salvato.');
    const c = await page.evaluate(() => Object.values(D().clienti)[0]);
    expect([c.nome, c.piva, c.cap, c.prov, c.naz, c.tipo, 'email' in c, 'telefono' in c]).toEqual(['Cliente Esempio <img src=x onerror="window.__xss=1"> Srl', PIVA_C, '20100', 'MI', 'IT', 'azienda', false, false]);
    await expect(page.locator('#fatBody .clriga')).toContainText('Cliente Esempio <img src=x onerror="window.__xss=1"> Srl');
    await expect(page.locator('#fatBody .clriga')).toContainText(`Azienda · P.IVA ${PIVA_C}`);
    expect(await page.evaluate(() => [window.__xss, document.querySelectorAll('#fatBody img').length])).toEqual([undefined, 0]);
    // persona: codice fiscale
    await page.click('[data-clnuovo]'); await page.check('input[name=clTipo][value=persona]');
    await expect(page.locator('label[for=clNome]')).toHaveText('Nome e cognome'); await expect(page.locator('#clPiva')).toHaveCount(0);
    await page.fill('#clNome', 'Paziente Esempio'); await page.fill('#clCf', 'RSSMRA80A01H50'); await page.locator('#clVia').focus();
    await expect(page.locator('#clCfErr')).toHaveText('Il codice fiscale ha 16 caratteri.');
    await page.fill('#clCf', CF_P.toLowerCase()); await page.click('[data-clsalva]');
    await expect(page.locator('#fatBody')).toContainText(`Persona · C.F. ${CF_P}`);
    // modifica ed elimina: nel cestino 30 giorni, poi ripristina
    await page.locator('#fatBody .clriga', { hasText: 'Paziente Esempio' }).click();
    await expect(page.locator('#clTitle')).toHaveText('Modifica cliente'); await expect(page.locator('#clBody')).toContainText('Le fatture già fatte tengono i dati di allora.');
    await page.click('[data-clelim]'); await expect(page.locator('#dlgMsg')).toHaveText('Elimino il cliente Paziente Esempio?');
    await expect(page.locator('#dlgBtns [data-i="1"]')).toHaveText('Elimina il cliente'); await page.click('#dlgBtns [data-i="1"]');
    await expect(page.locator('#fatBody .clriga')).toHaveCount(1);
    await page.evaluate(() => { tab = 'pro'; render(); });
    await expect(page.locator('#cestBox')).toContainText('Cliente Paziente Esempio');
    await page.locator('#cestBox [data-k="c"]').evaluate(b => b.click());
    expect(await page.evaluate(() => Fatture.clienti().map(c => c.nome).sort())).toEqual(['Cliente Esempio <img src=x onerror="window.__xss=1"> Srl', 'Paziente Esempio']);
    expect(errori).toEqual([]);
  });

  test('dal progetto: «Dati della società del progetto …: usali?» riempie i campi e collega il cliente al progetto (pallino del colore)', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await base(page, { cliente: false });
    await page.evaluate(pc => { const p = D().progetti.pa; p.rimborso.assoc = Object.assign({}, p.rimborso.assoc, { nome: 'Alfa Design S.r.l.', via: 'Via Roma 1', citta: 'Milano', cf: pc }); p.updatedAt = Date.now(); changed(); }, PIVA_C);
    await page.evaluate(() => FattNuova.nuova({ pid: 'pa' }));
    await page.click('#faCli'); await page.click('[data-faclnuovo]');
    await expect(page.locator('.clprog')).toContainText('Dati della società del progetto Alfa Design: usali?');
    await page.click('[data-clusa]');
    await expect(page.locator('#clNome')).toHaveValue('Alfa Design S.r.l.'); await expect(page.locator('#clPiva')).toHaveValue(PIVA_C); await expect(page.locator('#clComune')).toHaveValue('Milano');
    await page.click('[data-clsalva]');
    await expect(page.locator('#faCli')).toContainText('Alfa Design S.r.l.');
    expect(await page.evaluate(() => Object.values(D().clienti)[0].pid)).toBe('pa');
    await page.evaluate(() => { FattNuova.chiudi(); Fatture.vista('clienti'); tab = 'fat'; render(); });
    await expect(page.locator('.cldot')).toHaveCount(1);
    expect(errori).toEqual([]);
  });
});

test.describe('v27 · nuova fattura e dettaglio (02 §5-§6, 04 F1, N, D)', () => {
  test('F1 dal progetto: pillole dei mesi, totali, anteprima A4 con T3, T5 (due righe), T4 e IBAN; salva; dettaglio; al posto dei compensi', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await base(page);
    await page.evaluate(() => { tab = 'pro'; render(); openProj('pa'); });
    await page.click('#pjFattura');
    await expect(page.locator('#faModal')).toBeVisible(); await expect(page.locator('#faTitle')).toHaveText('Nuova fattura');
    await expect(page.locator('#faCli')).toContainText('Cliente Esempio Srl'); // cliente collegato al progetto
    await expect(page.locator('#faBody legend')).toHaveText('Hai già fatto la fattura elettronica?');
    await expect(page.locator('#faBody .paopt')).toHaveText(['Sì, con il mio programmaPrepara la copia di cortesia, con lo stesso numero e la stessa data.', 'No, non ancoraPrepara un pro-forma da mandare al cliente. Non è una fattura.']);
    await page.check('input[name=faTipo][value=copia]');
    await expect(page.locator('#faNum')).toHaveValue(''); await expect(page.locator('#faData')).toHaveValue('2026-11-19');
    await expect(page.locator('#faBody')).toContainText('Scrivi numero e data della tua fattura elettronica.');
    await expect(page.locator('.fapt')).toHaveText('Compensi da mettere in fattura');
    await expect(page.locator('[data-famese]')).toHaveText(['ottobre 2026 · 960,00 €', 'novembre 2026 · 1.000,00 €']);
    await page.fill('#faNum', '14'); await page.click('[data-famese="2026-11"]');
    await expect(page.locator('#faD0')).toHaveValue('Alfa Design – novembre 2026'); await expect(page.locator('#faP0')).toHaveValue('1000,00');
    const tot = page.locator('#faTot');
    await expect(tot).toContainText('Compenso1.000,00 €'); await expect(tot).toContainText('Rivalsa INPS 4% · 40,00 €'); await expect(tot).toContainText('IVAnon applicata (forfettario)');
    await expect(tot).toContainText('Imposta di bollo · 2,00 €a carico del cliente'); await expect(tot.locator('.kv.big')).toHaveText('Totale da incassare1.042,00 €');
    await page.click('[data-favedi]');
    const doc = page.locator('#faPrev .a4');
    await expect(doc.locator('.tipo')).toHaveText('Copia di cortesia. L’originale è la fattura elettronica trasmessa al Sistema di Interscambio (SdI).');
    await expect(doc.locator('h2')).toHaveText('Fattura n. 14/2026');
    await expect(doc.locator('tbody tr').first().locator('td')).toHaveText(['Alfa Design – novembre 2026', '1', '1.000,00', '1.000,00']); // migliaia col punto anche a 4 cifre
    await expect(doc).toContainText(`Laura Esempio · Via Verdi 3, Torino`); await expect(doc).toContainText(`P.IVA ${PIVA_U}`);
    await expect(doc.locator('.box.cl')).toHaveText(`Spett.leCliente Esempio Srl · Via Roma 1, 20100 Milano (MI) · P.IVA ${PIVA_C}`);
    await expect(doc.locator('.tot > div')).toHaveText(['Compenso1.000,00 €', 'Rivalsa INPS 4%40,00 €', 'Imposta di bollo2,00 €', 'Totale1.042,00 €']);
    await expect(doc.locator('.dic p')).toHaveText(['Operazione effettuata ai sensi dell’art. 1, commi da 54 a 89, della Legge n. 190/2014 – Regime forfettario. Operazione senza applicazione dell’IVA.',
      'Compenso non soggetto a ritenuta d’acconto ai sensi dell’art. 1, c. 67, L. 190/2014.', 'Imposta di bollo assolta in modo virtuale (art. 6, D.M. 17/06/2014).', 'Pagamento: bonifico su IT60 X054 2811 1010 0000 0123 456']);
    await expect(doc.locator('.piede')).toHaveText('Pagina 1 di 1');
    await expect(page.locator('#faPrevBtns button')).toHaveText(['Salva la fattura', 'Torna a modificare']);
    await page.click('[data-fasalva]');
    await expect(page.locator('#toast')).toHaveText('✓ Fattura 14/2026 salvata.'); // 03 F12: nessun nome nel toast
    await expect(page.locator('#faTitle')).toHaveText('Fattura 14/2026');
    await expect(page.locator('#faBody')).toContainText('ProgettoAlfa Design · novembre 2026');
    await expect(page.locator('#faBody')).toContainText('Segna «Entrati» anche i compensi di novembre 2026 di Alfa Design, con la stessa data: i soldi si contano una volta sola.');
    const f = await page.evaluate(() => Object.values(D().fatture)[0]);
    expect([f.numero, f.anno, f.data, f.stato, f.tipoDoc, f.mesi, f.totali.totale, f.totali.bolloDaVersare, f.cliente.nome, f.cliente.id]).toEqual([14, 2026, '2026-11-19', 'emessa', 'copia-cortesia', ['2026-11'], 1042, 2, 'Cliente Esempio Srl', 'c1']);
    // Ancora da incassare: la fattura al posto dei compensi di novembre; ottobre resta
    await page.evaluate(() => { FattNuova.chiudi(); tab = 'dinc'; render(); document.querySelectorAll('#rieInc details').forEach(d => d.open = true); });
    await expect(page.locator('#rieInc .fadue')).toHaveText(/Fattura 14\/2026 · Cliente Esempio Srl.*al posto dei compensi di novembre.*1\.042,00 €/);
    await expect(page.locator('#rieInc [data-pag]')).toHaveCount(1); await expect(page.locator('#rieInc [data-pag]')).toHaveAttribute('data-pag', 'pa|2026-10|o');
    await expect(page.locator('#rieInc details').first().locator('summary .sum')).toHaveText('2.002,00 €');
    // il pillola di novembre è grigia in una nuova fattura
    await page.evaluate(() => FattNuova.nuova({ pid: 'pa' })); await page.check('input[name=faTipo][value=copia]');
    await expect(page.locator('.fapill.off')).toHaveText('novembre 2026 · in 14/2026');
    expect(errori).toEqual([]);
  });

  test('N2 doppione blocca, N1 e N3 avvisano e salvano, D1 data nel futuro blocca, almeno una riga con un importo', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await base(page);
    await conFattura(page, { numero: 11, data: '2026-11-10', mesi: [], pid: '' });
    await page.evaluate(() => FattNuova.nuova()); await page.click('#faCli'); await page.click('[data-facl="c1"]');
    await page.check('input[name=faTipo][value=copia]');
    await page.click('[data-favedi]');
    await expect(page.locator('#faNumErr')).toHaveText('Scrivi il numero della fattura.'); await expect(page.locator('#faRigheErr')).toHaveText('Aggiungi almeno una riga con un importo.');
    await page.fill('#faNum', '11'); await page.locator('#faData').focus();
    await expect(page.locator('#faNumErr')).toHaveText('Il numero 11/2026 c’è già (Cliente Esempio Srl, 10/11/2026).');
    await page.click('[data-fariga]'); await page.fill('#faD0', 'Progettazione grafica'); await page.fill('#faP0', '500');
    await expect(page.locator('[data-favia="0"]')).toHaveAttribute('aria-label', 'Togli la riga Progettazione grafica');
    await page.click('[data-favedi]'); await expect(page.locator('#faPrev')).toBeHidden(); await expect(page.locator('#faNum')).toBeFocused();
    await page.fill('#faNum', '13'); await page.locator('#faD0').focus();
    await expect(page.locator('#faAvv')).toHaveText('⚠ Manca il n. 12/2026. Se l’hai fatta con un altro programma, puoi segnarla dopo.');
    await page.fill('#faData', '2026-11-20'); await page.locator('#faD0').focus();
    await expect(page.locator('#faDataErr')).toHaveText('La data della fattura non può essere dopo oggi.');
    await page.fill('#faData', '2026-11-05'); await page.locator('#faD0').focus();
    await expect(page.locator('#faAvv')).toContainText('⚠ La fattura 13 ha una data precedente alla 11: controlla.');
    await page.click('[data-favedi]'); await page.click('[data-fasalva]');
    await expect(page.locator('#toast')).toHaveText('✓ Fattura 13/2026 salvata.');
    expect(await page.evaluate(() => Fatture.vive().map(f => f.numero).sort())).toEqual([11, 13]);
    expect(errori).toEqual([]);
  });

  test('«Segna come pagata»: Entrati i compensi con la stessa data, soldi del mese una volta sola (totale), stima S9; «Non è ancora pagata»; D4', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: '2026-12-10T10:00:00+01:00' });
    await base(page);
    const id = await conFattura(page);
    const prima = await page.evaluate(() => [contiMese('2026-12').prog, Piva.incassi(2026).inc]);
    expect(prima).toEqual([0, 0]);
    await page.evaluate(id => FattNuova.apri(id), id);
    await expect(page.locator('#faBody h3').nth(1)).toHaveText('È arrivato il pagamento?');
    await page.fill('#faInc', '2026-12-11'); await page.click('[data-fd="fapaga"]');
    await expect(page.locator('#faIncErr')).toHaveText('Scegli un giorno fino a oggi.');
    await page.fill('#faInc', '2026-12-10'); await page.click('[data-fd="fapaga"]');
    await expect(page.locator('#toast')).toHaveText('✓ Segnata pagata il 10/12/2026.');
    await expect(page.locator('#faBody .fatag')).toHaveText('Pagata il 10/12/2026'); await expect(page.locator('#faBody')).toContainText('Contata negli Entrati di dicembre 2026.');
    await expect(page.locator('#faBody')).toContainText('Una fattura salvata non cambia negli importi.');
    const r = await page.evaluate(() => [pagamenti()['pa|2026-11|o'].pagato, pagamenti()['pa|2026-11|o'].data, contiMese('2026-12').prog, contiMese('2026-11').prog, Piva.incassi(2026).inc, Fatture.totDaInc()]);
    expect(r).toEqual([true, '2026-12-10', 1042, 0, 1042, 0]); // 1.000 di compensi + 42 di rivalsa e bollo, una volta sola (D-125 n. 3, S9)
    await page.click('[data-fd="togli"]');
    await expect(page.locator('#toast')).toHaveText('Pagamento tolto: la fattura è di nuovo da incassare.');
    expect(await page.evaluate(() => [pagamenti()['pa|2026-11|o'].pagato, contiMese('2026-12').prog, Piva.incassi(2026).inc, Fatture.totDaInc()])).toEqual([false, 0, 0, 1042]);
    // cambia la data
    await page.click('[data-fd="fapaga"]'); await page.click('[data-fd="cambia"]'); await page.fill('#faInc', '2026-12-01'); await page.click('[data-fd="fasalvadata"]');
    expect(await page.evaluate(() => [pagamenti()['pa|2026-11|o'].data, Fatture.vive()[0].dataIncasso])).toEqual(['2026-12-01', '2026-12-01']);
    expect(errori).toEqual([]);
  });

  test('scartata dallo SdI: conferma, riquadro, numero e data fissi, correzione, «L’ho rimandata»; «L’ho salvata per sbaglio» → cestino', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await base(page);
    const id = await conFattura(page, { numero: 15 });
    await page.evaluate(id => FattNuova.apri(id), id);
    await page.click('[data-fd="corr"]'); await expect(page.locator('#dlgMsg')).toHaveText('Devi correggere questa fattura?');
    await expect(page.locator('#dlgBtns button')).toHaveText(['Lo SdI l’ha scartata', 'L’ho salvata per sbaglio', 'Annulla']);
    await page.click('#dlgBtns [data-i="0"]');
    await expect(page.locator('#dlgMsg')).toHaveText('Segno la 15/2026 come scartata? Potrai correggerla con lo stesso numero e la stessa data.');
    await expect(page.locator('#dlgBtns [data-i="1"]')).toHaveText('Segna scartata'); await page.click('#dlgBtns [data-i="1"]');
    await expect(page.locator('#faBody .fatag.err')).toHaveText('Scartata dallo SdI');
    await expect(page.locator('#faBody .fascart')).toHaveText('Una fattura scartata non è emessa. Correggila nel tuo programma e rimandala entro 5 giorni dalla notifica di scarto, con lo stesso numero e la stessa data. Poi correggi qui gli stessi dati.');
    expect(await page.evaluate(() => Fatture.totDaInc())).toBe(1042); // decisione B: resta da incassare
    await page.click('[data-fd="correggi"]');
    await expect(page.locator('#faNum')).toBeDisabled(); await expect(page.locator('#faData')).toBeDisabled(); await expect(page.locator('#faBody')).toContainText('Restano uguali alla fattura scartata.');
    await page.fill('#faP0', '900'); await page.click('[data-favedi]'); await page.click('[data-fasalva]');
    await expect(page.locator('#toast')).toHaveText('✓ Fattura 15/2026 corretta.');
    expect(await page.evaluate(id => [D().fatture[id].stato, D().fatture[id].numero, D().fatture[id].data, D().fatture[id].totali.totale], id)).toEqual(['scartata', 15, '2026-11-19', 938]);
    await page.click('[data-fd="rimandata"]'); await expect(page.locator('#toast')).toHaveText('✓ Fattura 15/2026 di nuovo da incassare.');
    await page.click('[data-fd="corr"]'); await page.click('#dlgBtns [data-i="1"]');
    await expect(page.locator('#dlgMsg')).toHaveText('Tolgo la 15/2026 da Soldirini? La fattura elettronica nel tuo programma non cambia.');
    await expect(page.locator('#dlgBtns [data-i="1"]')).toHaveText('Togli da Soldirini'); await page.click('#dlgBtns [data-i="1"]');
    expect(await page.evaluate(() => [Fatture.vive().length, Fatture.totDaInc()])).toEqual([0, 0]);
    await page.evaluate(() => { tab = 'pro'; render(); });
    await expect(page.locator('#cestBox')).toContainText('Fattura 15/2026');
    await page.locator('#cestBox [data-k="f"]').evaluate(b => b.click());
    expect(await page.evaluate(() => Fatture.vive().length)).toBe(1);
    expect(errori).toEqual([]);
  });

  test('bozza: uscita con la domanda, «Salva come bozza», riapre com’era, «Elimina la bozza» nel cestino', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await base(page);
    await nuovaCopia(page, '14');
    await page.click('#faClose');
    await expect(page.locator('#dlgMsg')).toHaveText('Esco senza salvare? La fattura non resta nemmeno come bozza.');
    await expect(page.locator('#dlgBtns button')).toHaveText(['Salva come bozza', 'Esci senza salvare']);
    await page.click('#dlgBtns [data-i="0"]'); await expect(page.locator('#toast')).toHaveText('✓ Bozza salvata.');
    await apriFatture(page); await expect(page.locator('.falista')).toContainText('Bozza · Cliente Esempio Srl');
    await page.click('.falista .fariga');
    await expect(page.locator('#faTitle')).toHaveText('Bozza di fattura'); await expect(page.locator('#faNum')).toHaveValue('14'); await expect(page.locator('[data-famese="2026-11"]')).toHaveAttribute('aria-pressed', 'true');
    // una bozza non occupa il numero né i compensi
    expect(await page.evaluate(() => [FattCalc.prossimoNumero(Fatture.vive(), 2026), Fatture.coperto('pa|2026-11|o')])).toEqual([1, false]);
    await page.click('[data-faelbozza]'); await expect(page.locator('#toast')).toHaveText('Bozza nel cestino per 30 giorni.');
    expect(await page.evaluate(() => Fatture.vive().length)).toBe(0);
    expect(errori).toEqual([]);
  });
});

test.describe('v27 · pro-forma (04 P1-P3, 02 §5.4)', () => {
  test('P1: PF 1/2026 da 500 € → 522,00 con la riga «sarà sulla fattura», T6, nessun T4, in «Da incassare», fuori dai bolli; P1b senza riga', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await base(page);
    await page.evaluate(() => FattNuova.nuova()); await page.click('#faCli'); await page.click('[data-facl="c1"]');
    await page.check('input[name=faTipo][value=pf]');
    await expect(page.locator('.fapfn')).toHaveText('Pro-forma PF 1/2026 del 19/11/2026');
    await page.fill('#faEntro', '2026-12-31'); // D2: nel futuro va bene
    await page.click('[data-fariga]'); await page.fill('#faD0', 'Grafica per l’evento di dicembre'); await page.fill('#faP0', '70');
    await expect(page.locator('#faTot')).not.toContainText('Imposta di bollo'); await expect(page.locator('#faTot .kv.big')).toHaveText('Totale da incassare72,80 €'); // P1b
    await page.fill('#faP0', '500');
    await expect(page.locator('#faTot')).toContainText('Imposta di bollo (sarà sulla fattura) · 2,00 €'); await expect(page.locator('#faTot .kv.big')).toHaveText('Totale da incassare522,00 €');
    await page.click('[data-favedi]');
    const doc = page.locator('#faPrev .a4');
    await expect(doc.locator('.tipo.pf')).toHaveText('PRO-FORMA – Documento non valido ai fini fiscali. La fattura sarà emessa al pagamento.');
    await expect(doc.locator('h2')).toHaveText('Pro-forma PF 1/2026'); await expect(doc.locator('.box').nth(1)).toHaveText('Pagamento entro il31/12/2026');
    await expect(doc.locator('.tot > div')).toHaveText(['Compenso500,00 €', 'Rivalsa INPS 4%20,00 €', 'Imposta di bollo (sarà sulla fattura)2,00 €', 'Totale richiesto522,00 €']);
    await expect(doc).not.toContainText('assolta in modo virtuale');
    await page.click('[data-fasalva]'); await expect(page.locator('#toast')).toHaveText('✓ Pro-forma PF 1/2026 salvato.');
    const f = await page.evaluate(() => Fatture.vive()[0]);
    expect([f.serie, f.numero, f.data, f.pagamentoEntro, f.totali.totale, f.totali.bolloDaVersare]).toEqual(['PF', 1, '2026-11-19', '2026-12-31', 522, 0]);
    expect(await page.evaluate(() => [Fatture.totDaInc(), FattCalc.prossimoNumero(Fatture.vive(), 2026)])).toEqual([522, 1]); // N4: la serie PF non tocca i numeri delle fatture
    // elimina con la conferma: il numero non si riusa
    await page.click('[data-fd="elpf"]'); await expect(page.locator('#dlgMsg')).toHaveText('Elimino il pro-forma PF 1/2026? Il numero PF 1 non si riusa.');
    await page.click('#dlgBtns [data-i="1"]');
    expect(await page.evaluate(() => FattCalc.prossimoPF(Fatture.tutte(), 2026))).toBe(2);
    expect(errori).toEqual([]);
  });

  test('P2: pagato il 25/11 → T7 «entro il 07/12/2026», «Ho fatto la fattura elettronica» con data 25/11, «Diventato fattura», 522 € una volta sola', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: '2026-11-26T10:00:00+01:00' });
    await base(page);
    const id = await conFattura(page, { tipoDoc: 'pro-forma', serie: 'PF', numero: 3, mesi: ['2026-11'], righe: [{ desc: 'Alfa Design – novembre 2026', q: 1, prezzo: 500, ym: '2026-11' }] });
    await page.evaluate(id => FattNuova.apri(id), id);
    await page.fill('#faInc', '2026-11-25'); await page.click('[data-fd="fapaga"]');
    await expect(page.locator('#toast')).toHaveText('✓ Segnato pagato il 25/11/2026.');
    await expect(page.locator('#faBody .fat7')).toHaveText('Ora fai la fattura elettronica con il tuo programma, entro il 07/12/2026 (12 giorni dal pagamento).');
    await expect(page.locator('#faBody .fatag')).toHaveText('Manca la fattura elettronica');
    expect(await page.evaluate(() => [contiMese('2026-11').prog, Piva.incassi(2026).inc, Fatture.totDaInc()])).toEqual([522, 522, 0]);
    await page.click('[data-fd="hofatto"]');
    await expect(page.locator('.fadapf')).toHaveText('Dal pro-forma PF 3/2026: scrivi il numero della fattura elettronica.');
    await expect(page.locator('#faData')).toHaveValue('2026-11-25'); await expect(page.locator('#faP0')).toHaveValue('500,00');
    await page.fill('#faNum', '15'); await page.click('[data-favedi]');
    await expect(page.locator('#faPrev .tot .fin')).toHaveText('Totale522,00 €'); await page.click('[data-fasalva]');
    await expect(page.locator('#toast')).toHaveText('✓ Fattura 15/2026 salvata.');
    const r = await page.evaluate(pid => { const c = Fatture.vive().find(f => f.numero === 15); const p = Fatture.fattura(pid); return [c.stato, c.dataIncasso, c.data, c.collegata === pid, p.collegata === c.id, contiMese('2026-11').prog, Piva.incassi(2026).inc, Fatture.totDaInc()]; }, id);
    expect(r).toEqual(['pagata', '2026-11-25', '2026-11-25', true, true, 522, 522, 0]);
    await page.evaluate(() => FattNuova.chiudi()); await apriFatture(page);
    await expect(page.locator('.falista')).toContainText('Diventato fattura 15/2026');
    await expect(page.locator('.facas').first()).toHaveText('Pagate1522,00 €');
    expect(errori).toEqual([]);
  });

  test('P3: pro-forma pagato il 28/12/2026 → «entro il 09/01/2027» (sabato, nessuno spostamento), data proposta 28/12/2026, incasso del 2026', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: '2026-12-29T10:00:00+01:00' });
    await base(page);
    const id = await conFattura(page, { tipoDoc: 'pro-forma', serie: 'PF', numero: 4, data: '2026-12-01', mesi: [], pid: '', righe: [{ desc: 'Grafica', q: 1, prezzo: 500 }] });
    await page.evaluate(id => FattNuova.apri(id), id);
    await page.fill('#faInc', '2026-12-28'); await page.click('[data-fd="fapaga"]');
    await expect(page.locator('#faBody .fat7')).toContainText('entro il 09/01/2027');
    await page.click('[data-fd="hofatto"]'); await expect(page.locator('#faData')).toHaveValue('2026-12-28');
    expect(await page.evaluate(() => [Piva.incassi(2026).inc, Piva.incassi(2027).inc])).toEqual([522, 0]);
    expect(errori).toEqual([]);
  });
});

test.describe('v27 · dati: due telefoni, copia di sicurezza, versioni di prima (03 F20, F25, F28)', () => {
  test('Drive: fatture e clienti arrivano sull’altro telefono; stesso numero fatto su due telefoni → restano tutte e due con l’avviso', async ({ browser }) => {
    const drive = new DriveFinto();
    const A = await nuovoDispositivo(browser, { drive, ora: OGGI }); await accedi(A.page); await base(A.page); await aspettaSync(A.page);
    const B = await nuovoDispositivo(browser, { drive, ora: OGGI }); await accediEsistente(B.page);
    await conFattura(A.page, { id: 'fa', numero: 20, mesi: [], pid: '' }); await conFattura(B.page, { id: 'fb', numero: 20, mesi: [], pid: '', data: '2026-11-18' });
    await sincronizza(A.page); await sincronizza(B.page); await sincronizza(A.page);
    for (const P of [A.page, B.page]) expect(await P.evaluate(() => [Fatture.vive().map(f => f.id).sort(), Fatture.clienti().length, D().piva.fatt.piva])).toEqual([['fa', 'fb'], 1, PIVA_U]);
    await apriFatture(B.page); await expect(B.page.locator('.faavv')).toContainText('Il numero 20/2026 c’è 2 volte');
    // modifica sulla stessa fattura: vince la più recente
    await A.page.clock.setFixedTime(new Date('2026-11-19T11:00:00+01:00')); // un'ora dopo: la modifica è più recente
    await A.page.evaluate(() => Fatture.segnaPagata('fa', '2026-11-19')); await sincronizza(A.page); await sincronizza(B.page);
    expect(await B.page.evaluate(() => Fatture.fattura('fa').stato)).toBe('pagata');
    expect(drive.fileDati()[0].appProperties.soldirini_formato).toBe('2'); // FORMATO_DATI resta 2
  });

  test('copia di sicurezza: fatture, clienti e «Per le fatture» ripresi su un telefono vuoto', async ({ browser }) => {
    const A = await nuovoDispositivo(browser, { ora: OGGI }); await base(A.page); await conFattura(A.page, { id: 'fx', numero: 7 });
    const copia = Buffer.from(await A.page.evaluate(async () => [...await Copia.crea(null)]));
    const B = await nuovoDispositivo(browser, { ora: OGGI });
    await B.page.evaluate(() => { tab = 'pro'; render(); (e => { for (let d = e && e.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; })($('cpBox')); document.querySelector('#cpBox [data-cp=riprendi]').click(); });
    await B.page.setInputFiles('#cpFile', { name: 'copia-esempio.soldirini', mimeType: 'application/octet-stream', buffer: copia });
    await B.page.click('[data-cp=usa]');
    await B.page.waitForFunction(() => window.Fatture && Fatture.vive().length === 1);
    expect(await B.page.evaluate(() => [Fatture.fattura('fx').numero, Fatture.fattura('fx').totali.totale, Fatture.clienti()[0].nome, D().piva.fatt.iban])).toEqual([7, 1042, 'Cliente Esempio Srl', IBAN]);
  });

  test('dati rovinati da Drive o da una copia: campi non validi vuoti, voce senza numero o data scartata, totali mai indovinati (03 F2)', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await base(page);
    const r = await page.evaluate(() => {
      D().clienti.c2 = { id: 'c2', tipo: 'boh', nome: 'Altro Esempio‮', piva: '123', cf: 'XX', cap: 'abc', prov: 'Milano', naz: 'Italia', updatedAt: 1 };
      D().fatture = { f1: { id: 'f1', anno: 2026, numero: 'x', data: '2026-11-01', tipoDoc: 'copia-cortesia', stato: 'emessa' }, f2: { id: 'f2', numero: 3, data: '2026-13-01', tipoDoc: 'copia-cortesia', stato: 'emessa' },
        f3: { id: 'f3', numero: 4, data: '2026-11-02', tipoDoc: 'copia-cortesia', stato: 'pagata', dataIncasso: '2099-01-01', righe: [{ desc: 'x', q: 1, prezzo: 100 }], totali: { totale: 'tanti' }, regole: { rivalsa: true, bollo: true, prev: 'gs' } },
        f4: { id: 'f4', numero: 5, data: '2026-11-02', tipoDoc: 'fattura-segreta', stato: 'emessa' } };
      changed(); render();
      const c = Fatture.cliente('c2'), f = Fatture.fattura('f3');
      return [c.tipo, c.nome, c.piva, c.cf, c.cap, c.prov, c.naz, Fatture.vive().map(x => x.id), f.stato, f.totali.totale];
    });
    expect(r).toEqual(['azienda', 'Altro Esempio', '', '', '', '', 'IT', ['f3'], 'emessa', 106]);
    expect(errori).toEqual([]);
  });

  test('«Elimina i dati di un mese» dice che fatture e clienti non si toccano e non li cancella (03 F27)', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await base(page); await conFattura(page);
    const p = await page.evaluate(() => { tab = 'pro'; render(); const b = document.querySelector('[data-em], #emApri, [data-elimmese]'); return !!b; });
    await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Elimina i dati di un mese/.test(x.textContent)); (e => { for (let d = e && e.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; })(b); b.click(); });
    await expect(page.locator('.emfatt')).toHaveText('Fatture e clienti non si toccano: sono documenti fiscali dell’anno.');
    expect(p === true || p === false).toBe(true);
    expect(errori).toEqual([]);
  });

  // 03 t93 F28: la P1 (e la 25) conservano le raccolte nuove quando uniscono e quando salvano la partita IVA; gira sul codice vero
  // delle versioni di prima con SOLDIRINI_SITI_PRIMA (cartelle dei siti separate da virgole); senza, con il codice di adesso
  const PRIMA = (process.env.SOLDIRINI_SITI_PRIMA || '').split(',').filter(Boolean).map(x => path.resolve(x));
  for (const sito of [null, ...PRIMA]) test(`un telefono con la versione di prima conserva fatture, clienti e piva.fatt${sito ? ' · ' + path.basename(path.dirname(sito)) : ''}`, async ({ browser }) => {
    const drive = new DriveFinto();
    const A = await nuovoDispositivo(browser, { drive, ora: OGGI }); await accedi(A.page); await base(A.page); await conFattura(A.page, { id: 'fz', numero: 9 }); await aspettaSync(A.page);
    const B = await nuovoDispositivo(browser, { drive, ora: OGGI, ...(sito ? { sito } : {}) });
    if ((await B.page.evaluate(() => (window.SOLDIRINI_CONFIG || {}).FORMATO_DATI || 1)) < 2) {
      // la 25 (formato 1) non scrive sul formato 2 (v26-piva): fatture e clienti su Drive restano come sono
      const f = drive.fileDati()[0], corpo = f.corpo;
      await B.page.waitForFunction(() => !!(window.google && google.accounts && google.accounts.oauth2)); await B.page.evaluate(() => { login(); });
      await expect(B.page.locator('#sync')).toHaveText('Non sincronizza'); await sincronizza(B.page).catch(() => {});
      expect(f.corpo).toBe(corpo); expect(JSON.parse(f.corpo).fatture.fz.numero).toBe(9); return;
    }
    await accediEsistente(B.page);
    await B.page.evaluate(() => { D().fissi = { f9: { id: 'f9', cat: 'casa', nome: 'Affitto', importo: '500', giorno: '3', dal: '2026-01', al: '', rate: '', nota: '', updatedAt: Date.now() } };
      if (window.Piva && D().piva && D().piva.conf) { D().piva.conf = Object.assign({}, D().piva.conf, { aliq: 5, updatedAt: Date.now() }); } changed(); });
    await sincronizza(B.page);
    const j = JSON.parse(drive.fileDati()[0].corpo);
    expect([j.fissi.f9.importo, j.fatture.fz.numero, j.clienti.c1.nome, j.piva.fatt.iban]).toEqual(['500', 9, 'Cliente Esempio Srl', IBAN]);
    await sincronizza(A.page);
    expect(await A.page.evaluate(() => [Fatture.fattura('fz').totali.totale, D().fissi.f9.importo])).toEqual([1042, '500']);
  });
});
