// 59 · soldi in entrata dalle notifiche della banca (piano report/01-sviluppo-piano-entrate-banca-2026-12-19.md; scelta di Ste del
// 19/12 «chiede sempre»; condizioni EB-1…EB-9 di 03, consegne/03-piano-entrate-banca.md). Nomi, IBAN e importi INVENTATI (D-089).
// 1) entratabancacalc.js in Node: pulizia del nome (EB-1) e proposta (stipendio, pensione, progetto, extra, già segnata, doppione);
// 2) nella pagina: l'entrata arriva dal canale come la manda l'app, si sceglie e si somma; il nome di chi manda non si salva (EB-9).
const { test, expect } = require('./helpers/prova');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { SITO } = require('./helpers/google-finto');
const { DriveFinto, nuovoDispositivo, dopoAvvio } = require('./helpers/app');

const leggi = f => fs.readFileSync(path.join(SITO, f), 'utf8');
const calc = () => { const ctx = { window: {} }; vm.runInNewContext(leggi('entratabancacalc.js'), ctx); return ctx.window.EntrataBancaCalc; };

test.describe('59 · entratabancacalc.js (funzioni pure)', () => {
  test('P0 si carica in Node da solo e non usa pagina, dati, memoria o orologio', () => {
    const s = leggi('entratabancacalc.js').split('\n').filter(r => !/^\s*\/\//.test(r)).join('\n');
    for (const v of [/\bD\(\)/, /\bdocument\b/, /\blocalStorage\b/, /\bsessionStorage\b/, /\bindexedDB\b/, /\bfetch\(/, /\btoday\(\)/, /new Date\(\)/, /Date\.now\(\)/, /\$\(/]) expect(s).not.toMatch(v);
    expect(Object.keys(calc()).sort()).toEqual(['MAXN', 'TETTO', 'chi', 'nomeComune', 'parole', 'proponi', 'punti']);
  });

  test('EB-1: il nome di chi manda resta senza IBAN, numeri di conto o di carta, al massimo 60 caratteri', () => {
    const C = calc();
    expect(C.chi('MARIO ESEMPIO IBAN IT60X0542811101000000123456')).toBe('MARIO ESEMPIO IBAN');
    expect(C.chi('Anna Prova IT60 X054 2811 1010 0000 0123 456')).toBe('Anna Prova');
    expect(C.chi('Bonifico da LUCA FINTO conto ****1234')).toBe('Bonifico da LUCA FINTO conto');
    expect(C.chi('Ditta Esempio Srl cod. 12345678')).toBe('Ditta Esempio Srl cod');
    expect(C.chi('Rif. 2026 12 10 3344 Ditta')).toBe('Rif. Ditta');
    expect(C.chi('Bar 24')).toBe('Bar 24'); // numeri corti restano
    expect(C.chi('A'.repeat(80)).length).toBe(60);
    expect(C.chi('Nome\u0000\u202eFinto')).toBe('Nome Finto');
    expect([C.chi(null), C.chi(undefined), C.chi('  ')]).toEqual(['', '', '']);
  });

  test('proposta: stipendio, pensione, progetto, extra; già segnata; doppione delle entrate extra', () => {
    const C = calc();
    const lav = { key: 'lav|l1|2026-12', tipo: 'lav', nome: 'Reparto Esempio', imp: 1500, ym: '2026-12', ent: null };
    const pen = { key: 'pen|2026-12', tipo: 'pen', nome: 'Pensione', imp: 900, ym: '2026-12', ent: null };
    const pro = { key: 'prog|p1|2026-11|o', tipo: 'prog', t: 'o', nome: 'Corso Esempio', imp: 120, ym: '2026-11', ent: null };
    const e = (imp, chi = '', data = '2026-12-12') => ({ imp, data, chi });
    const nov2 = () => ({ key: 'lav|l1|2026-11', tipo: 'lav', nome: 'Reparto Esempio', imp: 1500, ym: '2026-11', mp: '2026-12', ent: null });
    // stipendio: importo entro il 10% (3 punti) o nome in comune (2)
    expect(C.proponi(e(1480), [lav, pen, pro], []).scelta).toBe('stip');
    expect(C.proponi(e(1480), [lav, pen, pro], []).key).toBe('lav|l1|2026-12');
    expect(C.proponi(e(1700, 'REPARTO ESEMPIO SPA'), [lav], []).scelta).toBe('stip');
    expect(C.proponi(e(1700), [lav], []).scelta).toBe('extra'); // oltre il 10% e nessun nome
    // pensione: «INPS» in chi manda, oppure l'importo
    expect(C.proponi(e(870, 'INPS'), [lav, pen], []).key).toBe('pen|2026-12');
    // progetto: importo uguale al centesimo o nome del progetto
    expect(C.proponi(e(120), [lav, pro], []).key).toBe('prog|p1|2026-11|o');
    expect(C.proponi(e(120), [lav, pro], []).scelta).toBe('prog');
    expect(C.proponi(e(80, 'Associazione Corso Esempio'), [pro], []).scelta).toBe('prog');
    // niente di simile → entrata extra
    expect(C.proponi(e(35, 'Anna Prova'), [lav, pen, pro], [])).toEqual({ scelta: 'extra', key: null, gia: null, doppia: null, voce: null, insieme: null, altro: null });
    // già segnato come entrato pochi giorni prima → «togli dall'elenco», con la data
    const lavEnt = { ...lav, ent: { data: '2026-12-10' } };
    expect(C.proponi(e(1500), [lavEnt], [])).toMatchObject({ scelta: 'no', gia: { key: 'lav|l1|2026-12', data: '2026-12-10' } });
    // P2 di 04: stessa cifra lo stesso giorno → «togli»; con una voce libera a pari punti si propone quella, con l'avviso «altro»
    expect(C.proponi(e(1500), [{ ...lav, ent: { data: '2026-12-12', importo: 1500 } }, nov2()], [])).toMatchObject({ scelta: 'no', gia: { data: '2026-12-12' } });
    expect(C.proponi(e(1500), [lavEnt, nov2()], [])).toMatchObject({ scelta: 'stip', key: 'lav|l1|2026-11', altro: { key: 'lav|l1|2026-12', data: '2026-12-10' } });
    // P1 di 04: il nome da solo non basta se l'importo è fuori misura (meno della metà o più di una volta e mezza)
    expect(C.proponi(e(5000, 'REPARTO ESEMPIO SPA'), [lav], []).scelta).toBe('extra');
    expect(C.proponi(e(500, 'REPARTO ESEMPIO SPA'), [lav], []).scelta).toBe('extra');
    // P3 di 04: compensi + rimborsi dello stesso progetto e mese in un solo bonifico
    const rim = { ...pro, key: 'prog|p1|2026-11|r', t: 'r', imp: 25.5 };
    expect(C.proponi(e(145.5), [lav, pro, rim], [])).toMatchObject({ scelta: 'prog', key: 'prog|p1|2026-11|o', insieme: [{ key: 'prog|p1|2026-11|o', imp: 120 }, { key: 'prog|p1|2026-11|r', imp: 25.5 }] });
    // segnato molto prima (un altro stipendio): non è lo stesso → extra
    expect(C.proponi(e(1500), [{ ...lav, ent: { data: '2026-11-27' } }], []).scelta).toBe('extra');
    // entrata extra con lo stesso importo entro 2 giorni → forse c'è già
    expect(C.proponi(e(35), [], [{ data: '2026-12-11', importo: 35 }])).toMatchObject({ scelta: 'no', doppia: { data: '2026-12-11', importo: 35 } });
    expect(C.proponi(e(35), [], [{ data: '2026-12-08', importo: 35 }]).scelta).toBe('extra');
    // a parità di punti vince lo stipendio che si paga nel mese dell'entrata (mp), non il più recente (04)
    const nov = { key: 'lav|l1|2026-11', tipo: 'lav', nome: 'Reparto Esempio', imp: 1500, ym: '2026-11', mp: '2026-12', ent: null };
    const dic = { ...lav, mp: '2027-01' };
    expect(C.proponi(e(1500, 'Reparto Esempio'), [dic, nov], []).key).toBe('lav|l1|2026-11');
    expect(C.proponi(e(1500, 'Reparto Esempio', '2027-01-10'), [dic, nov], []).key).toBe('lav|l1|2026-12');
    // senza mp: conta il mese della voce (pagato nello stesso mese)
    expect(C.proponi(e(1500), [lav, { ...nov, mp: undefined }], []).key).toBe('lav|l1|2026-12');
    // voci storte: si ignorano
    expect(C.proponi(e(10), [null, { key: 1 }, { key: 'x', tipo: 'boh' }], null).scelta).toBe('extra');
  });
});

// ---------- nella pagina ----------
const K = i => (i + 1).toString(16).padStart(24, '0');
async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: '2026-12-14T10:00:00+01:00', telefono: true });
  await d.page.waitForFunction(() => window.SpeseBanca && window.Androide && window.EntrateExtra && window.EntrataBancaCalc && Archivio.avviata); await dopoAvvio(d.page);
  await d.page.evaluate(() => {
    window.__fatte = []; SpeseBanca.collega(k => __fatte.push(...k));
    try { localStorage.setItem('soldirini-banca-chiesto', '1'); } catch (e) {}
    Androide._dallApp(JSON.stringify({ t: 'stato', v: 5, lettura: 2 }));
  });
  return d;
}
// la coda come la manda l'app 1.4: per le entrate e:true e il nome di chi manda (qui con IBAN e cifre, che la pagina toglie di nuovo)
const coda = (page, voci) => page.evaluate(v => Androide._dallApp(JSON.stringify({ t: 'coda', voci: v })), voci);
const NOME = 'ANNA PROVA IT60X0542811101000000123456';
const memorie = page => page.evaluate(async () => {
  const out = [JSON.stringify(D()), JSON.stringify({ ...localStorage }), JSON.stringify({ ...sessionStorage }), JSON.stringify(history.state)];
  for (const { name } of (await indexedDB.databases())) {
    const db = await new Promise((ok, ko) => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result); r.onerror = ko; });
    for (const st of db.objectStoreNames) out.push(JSON.stringify(await new Promise(ok => { const r = db.transaction(st).objectStore(st).getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); })));
    db.close();
  }
  return out.join('\n');
});

test.describe('59 · soldi in entrata nella pagina', () => {
  test('arriva dal canale, si sceglie «Entrata extra» e si somma nel mese; il nome non si salva da nessuna parte (EB-2, EB-9)', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const prima = await page.evaluate(() => (Entrate.indice()['2026-12'] || {}).ext || 0);
    await coda(page, [{ k: K(0), c: 5000, n: NOME, t: '2026-12-13T18:30', nu: 1, e: true }, { k: K(1), c: 1250, n: 'Bar di Prova', t: '2026-12-14T08:15' }]);
    // l'elenco si apre da solo (voce nuova): la spesa come prima, l'entrata con il + nel tondo rosa (62), «+», Ignora e Scegli
    await expect(page.locator('#sbModal')).toBeVisible();
    const r = page.locator('#sbLista li.sbentrata');
    await expect(r).toHaveCount(1);
    await expect(r.locator('.sbico svg')).toHaveCount(1); // 62 (tela R5): il + al posto di 🪙
    await expect(r.locator('b')).toHaveText('ANNA PROVA'); // EB-1: senza IBAN anche se l'app l'avesse lasciato
    await expect(r.locator('.sbimp')).toHaveText('+ 50,00 €');
    await expect(r.locator('button')).toHaveText(['Ignora', 'Scegli']);
    // «Aggiungi tutte» non c'è con una sola spesa; l'entrata non conta fra quelle da aggiungere tutte insieme
    await expect(page.locator('#sbPiede')).toBeHidden();
    await expect(page.locator('#sbBoxT')).toHaveText('1 spesa e 1 entrata dalla banca da controllare');
    await r.getByRole('button', { name: 'Scegli' }).click();
    await expect(page.locator('#xeModal')).toBeVisible();
    await expect(page.locator('#xeTit')).toHaveText('Soldi in entrata');
    await expect(page.locator('#xeChi')).toHaveText('ANNA PROVA');
    await expect(page.locator('#xeQuando')).toHaveText('13/12/2026 · 50,00 € · dalla notifica della banca');
    await expect(page.locator('input[name="xeS"][value="extra"]')).toBeChecked(); // proposta già scelta
    await expect(page.locator('#xeProp')).toHaveText('Non sembra uno stipendio né un compenso: scegli tu cos’è.');
    await expect(page.locator('#xeSStip')).toBeHidden(); // nessun lavoro né pensione
    await expect(page.locator('#xeNota')).toHaveValue(''); // EB-2: il nome non va nella nota
    await page.click('#xeOk');
    await expect(page.locator('#toast')).toContainText('✓ Entrata extra salvata');
    // la riga si toglie; con la finestra dell'elenco ancora aperta il codice parte alla chiusura (H6)
    await expect(page.locator('#sbLista li.sbentrata')).toHaveCount(0);
    await page.click('#sbClose');
    expect(await page.evaluate(() => __fatte)).toEqual([K(0)]);
    const ex = await page.evaluate(() => Object.values(D().entrateExtra).filter(x => !x.deleted));
    expect(ex.map(x => [x.data, x.importo, x.tipo, x.nota, x.origine])).toEqual([['2026-12-13', 50, 'altro', '', 'banca']]);
    expect(await page.evaluate(() => (Entrate.indice()['2026-12'] || {}).ext || 0)).toBe(prima + 50); // si somma negli Entrati
    // EB-9: il nome (e l'IBAN) non c'è nei dati, in localStorage, sessionStorage, IndexedDB o history.state
    const m = await memorie(page);
    for (const x of ['ANNA', 'PROVA', '0542811101', 'IT60']) expect(m).not.toContain(x);
    expect(errori).toEqual([]);
  });

  test('stipendio proposto dall’importo e dal nome: «Segna come entrato» lo segna sul lavoro, senza nome; poi «Già segnato»', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const lid = await page.evaluate(() => {
      const l = Stip15.nuovoLavoro('fisso'); l.pagaMese = 'stesso'; l.nome = 'Reparto Esempio'; l.dal = '2026-11-01';
      for (const d of [1, 2, 3, 4, 5]) l.settimana[d] = { da: '09:00', a: '17:00', pausa: '60' };
      l.paga = { tipo: 'mensile', importo: '2000', divisore: '' }; l.tratt = '26'; D().lavori = { [l.id]: l };
      D().buste = { [`${l.id}|2026-12`]: { lid: l.id, mese: '2026-12', lordo: '', trattenute: '', netto: '1500', updatedAt: 1 } };
      changed(); render(); return l.id; });
    await coda(page, [{ k: K(3), c: 150000, n: 'REPARTO ESEMPIO SPA', t: '2026-12-12T09:00', e: true }]);
    await page.evaluate(() => SpeseBanca.apri());
    await page.locator('#sbLista li.sbentrata').getByRole('button', { name: 'Scegli' }).click();
    await expect(page.locator('#xeSStip')).toBeVisible();
    await expect(page.locator('input[name="xeS"][value="stip"]')).toBeChecked();
    await expect(page.locator('#xeSt')).toHaveValue(`lav|${lid}|2026-12`);
    await expect(page.locator('#xeProp')).toContainText('Sembra lo stipendio');
    await expect(page.locator('#xeOk')).toHaveText('Segna come entrato');
    await page.click('#xeOk');
    await expect(page.locator('#toast')).toContainText('segnato come entrato');
    expect(await page.evaluate(k => { const x = D().entrate[k]; return [x.entrato, x.data, x.importo, Object.keys(x).sort()]; }, `lav|${lid}|2026-12`))
      .toEqual([true, '2026-12-12', 1500, ['data', 'entrato', 'importo', 'updatedAt']]);
    await page.click('#sbClose').catch(() => {});
    expect(await page.evaluate(() => __fatte)).toEqual([K(3)]);
    // la stessa notifica di nuovo (per esempio dopo aver importato l'estratto conto): proposta «togli», con la data
    await coda(page, [{ k: K(4), c: 150000, n: 'REPARTO ESEMPIO SPA', t: '2026-12-12T09:00', e: true }]);
    await page.evaluate(() => SpeseBanca.apri());
    await page.locator('#sbLista li.sbentrata').getByRole('button', { name: 'Scegli' }).click();
    await expect(page.locator('input[name="xeS"][value="no"]')).toBeChecked();
    await expect(page.locator('#xeProp')).toContainText('Già segnato come entrato il 12/12/2026');
    await expect(page.locator('#xeOk')).toHaveText('Togli dall’elenco');
    await page.click('#xeOk');
    expect(await page.evaluate(k => D().entrate[k].importo, `lav|${lid}|2026-12`)).toBe(1500); // niente doppioni
    expect(JSON.stringify(await page.evaluate(() => D()))).not.toContain('REPARTO ESEMPIO SPA');
    expect(errori).toEqual([]);
  });

  test('P3 di 04: compensi + rimborsi dello stesso mese in un solo bonifico si segnano entrati tutti e due, ognuno col suo importo', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const [pid, o, r] = await page.evaluate(() => {
      const p = nuovoProgetto(); p.nome = 'Corso Esempio'; p.ore.attivo = true; p.ore.categoria = 'occasionale'; p.ore.ritenuta = 20; D().progetti = { [p.id]: p };
      D().eventi = { e1: { id: 'e1', pid: p.id, data: '2026-11-10', tipo: 'altro', titolo: '', ore: true, fasce: [], fisso: '150', rimborso: true, km: 0, spese: [{ tipo: 'pedaggi', importo: '25.50' }], created: 1, updatedAt: 1 } };
      changed(); render(); const d = dovuti().filter(x => x.key.startsWith(p.id + '|2026-11|'));
      return [p.id, d.find(x => x.t === 'o').imp, d.find(x => x.t === 'r').imp]; });
    expect(r).toBeGreaterThan(0);
    await coda(page, [{ k: K(9), c: Math.round((o + r) * 100), n: 'ASSOCIAZIONE CORSO ESEMPIO', t: '2026-12-05T10:00', e: true }]);
    await page.evaluate(() => SpeseBanca.apri());
    await page.locator('#sbLista li.sbentrata').getByRole('button', { name: 'Scegli' }).click();
    await expect(page.locator('input[name="xeS"][value="prog"]')).toBeChecked();
    await expect(page.locator('#xeProp')).toHaveText('Sembrano compensi e rimborsi di novembre 2026 del progetto «Corso Esempio»: si segnano entrati tutti e due.');
    await page.click('#xeOk');
    await expect(page.locator('#toast')).toContainText(/Compensi e rimborsi di novembre segnati come entrati/i);
    const pg = await page.evaluate(id => [pagamenti()[id + '|2026-11|o'], pagamenti()[id + '|2026-11|r']].map(x => x && [x.pagato, x.data, x.importo]), pid);
    expect(pg).toEqual([[true, '2026-12-05', o], [true, '2026-12-05', r]]);
    expect(JSON.stringify(await page.evaluate(() => D()))).not.toContain('ASSOCIAZIONE');
    expect(errori).toEqual([]);
  });

  test('Ignora un’entrata (con Annulla), voci storte scartate, «Aggiungi tutte» solo per le spese', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await coda(page, [
      { k: K(5), c: 2000, n: 'Luca Finto', t: '2026-12-13T10:00', e: true },
      { k: K(6), c: 1250, n: 'Bar di Prova', t: '2026-12-14T08:15' }, { k: K(7), c: 4830, n: 'Market Finto', t: '2026-12-13T19:05' },
      { k: K(8), c: 200000000, n: 'Troppo', t: '2026-12-13T10:00', e: true }, // oltre il tetto delle entrate
      { k: 'storto', c: 100, n: 'x', t: '2026-12-13T10:00', e: true }]);
    await page.evaluate(() => SpeseBanca.apri());
    await expect(page.locator('#sbLista li')).toHaveCount(3);
    await expect(page.locator('#sbTutte')).toHaveText('Aggiungi le 2 spese'); // 02, T2: con un'entrata «tutte» non si dice
    await expect(page.locator('#sbIntro')).toContainText('Con Scegli dici dove vanno i soldi in entrata.');
    await page.locator('#sbLista li.sbentrata').getByRole('button', { name: 'Ignora' }).click();
    await expect(page.locator('#toast')).toContainText('Entrata ignorata.');
    await page.click('#sbTutte');
    expect(await page.evaluate(() => Object.values(D().spesePers || {}).filter(s => !s.deleted).length)).toBe(2);
    expect(await page.evaluate(() => Object.values(D().entrateExtra || {}).length)).toBe(0);
    expect(errori).toEqual([]);
  });
});
