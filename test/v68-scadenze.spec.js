// Voce 5 · «Prossime scadenze» nella pagina: Tasse, fogli, Riepilogo, promemoria, copia di sicurezza, Drive, informativa.
// Prototipo approvato da Ste il 23/12/2026; condizioni SC-1…SC-9 di 03. Tutti i dati sono inventati.
const { test, expect } = require('./helpers/prova');
const fs = require('fs'), path = require('path');
const { DriveFinto, nuovoDispositivo, accedi, accediEsistente, aspettaSync } = require('./helpers/app');
const { SITO } = require('./helpers/google-finto');
const ORA = '2026-12-22T10:00:00+01:00';
const pronta = page => page.waitForFunction(() => window.Scadenze && window.Entrate && window.ScenaArg && window.Copia);
const dispositivo = async (browser, o = {}) => { const d = await nuovoDispositivo(browser, Object.assign({ ora: ORA, contesto: { viewport: { width: 390, height: 844 } } }, o)); await pronta(d.page); return d; };
const tasse = page => page.evaluate(() => { vaiA('tas'); });
const bollo = (page, o = {}) => page.evaluate(o => { D().scadenze = Object.assign(D().scadenze || {}, { b1: Object.assign({ id: 'b1', tipo: 'bollo', nome: 'Panda', mese: 12, importo: 190, updatedAt: 1 }, o) }); changed(); render(); }, o);
const testi = page => page.locator('#srBlocchi .scad').innerText();
const importi = page => page.evaluate(() => { const C = contiMese('2026-12'), A = contiAnno('2026'), S = stimaTasse('2026'); return JSON.stringify([C, A, S.daParte, S.saldo]); });

test.describe('Voce 5 · Prossime scadenze', () => {
  test('caso 6: chi non ha niente vede lo stato vuoto; aprire la lista non crea dati; si aggiunge un bollo con tocchi veri', async ({ browser }) => {
    const { page, errori } = await dispositivo(browser);
    await tasse(page); await expect(page.locator('#srBlocchi .scad h2')).toHaveText('Prossime scadenze');
    await expect(page.locator('#srBlocchi .scvuoto')).toHaveText('Nessuna scadenza in vista. Se hai un’auto, aggiungi il bollo.');
    expect(await page.evaluate(() => 'scadenze' in D())).toBe(false);
    const prima = await importi(page);
    await page.locator('#srBlocchi').getByRole('button', { name: 'Aggiungi una scadenza' }).click();
    await expect(page.locator('#bolModal')).toBeVisible(); await expect(page.locator('#bolMese')).toHaveValue('12'); await expect(page.locator('#bolDel')).toBeHidden();
    await page.fill('#bolNome', 'AB 123 CD'); await expect(page.locator('#bolTarga')).toBeVisible();
    await page.fill('#bolNome', 'Panda'); await expect(page.locator('#bolTarga')).toBeHidden();
    await page.fill('#bolImp', 'boh'); await page.click('#bolOk'); await expect(page.locator('#bolErr')).toBeVisible(); await expect(page.locator('#bolModal')).toBeVisible();
    await page.fill('#bolImp', '190,00'); await page.click('#bolOk'); await expect(page.locator('#bolModal')).toBeHidden();
    await expect(page.locator('#srBlocchi .scr')).toHaveCount(1);
    await expect(page.locator('#srBlocchi .scr')).toContainText('Bollo auto · Panda'); await expect(page.locator('#srBlocchi .scr .vic')).toHaveText('Entro il 31 dicembre, tra 9 giorni');
    expect((await page.locator('#srBlocchi .scimp').innerText()).replace(/\s/g, ' ')).toBe('190,00 €');
    expect(await importi(page)).toBe(prima); // nessun conto cambia
    expect(await page.evaluate(() => Object.values(D().scadenze).map(({ id, updatedAt, ...v }) => v))).toEqual([{ tipo: 'bollo', nome: 'Panda', mese: 12, importo: 190 }]);
    expect(errori).toEqual([]);
  });

  test('foglio: mesi, «Fatto» con l’interruttore, modifica ed eliminazione (resta solo il segno, SC-6)', async ({ browser }) => {
    const { page, errori } = await dispositivo(browser); await bollo(page); await tasse(page); const prima = await importi(page);
    await page.locator('#srBlocchi').getByRole('button', { name: 'Tutte le scadenze' }).click();
    await expect(page.locator('#sczBody h3')).toHaveText(['Dicembre 2026']);
    await page.waitForTimeout(500); const sw = page.getByRole('switch', { name: 'Fatto: Bollo auto · Panda, entro il 31 dicembre' });
    await sw.click(); await expect(sw).toBeChecked(); await expect(page.locator('#sczBody .scr').first()).toContainText('Fatto · entro il 31 dicembre');
    expect(await page.evaluate(() => D().scadenze['fatto|bollo|b1|2026'].data)).toBe('2026-12-22'); expect(await importi(page)).toBe(prima);
    await expect(page.locator('#srBlocchi .scvuoto')).toHaveText('Le scadenze in vista sono tutte fatte.');
    await sw.click(); await expect(sw).not.toBeChecked(); expect(await page.evaluate(() => D().scadenze['fatto|bollo|b1|2026'].deleted)).toBe(true);
    await sw.click(); await page.getByRole('button', { name: 'Modifica Bollo auto · Panda' }).click();
    await expect(page.locator('#bolNome')).toHaveValue('Panda'); await expect(page.locator('#bolImp')).toHaveValue('190,00');
    await page.selectOption('#bolMese', '3'); await page.click('#bolOk'); await expect(page.locator('#bolModal')).toBeHidden(); await expect(page.locator('#sczBody h3')).toHaveText(['Marzo 2027']);
    await page.waitForTimeout(500); await page.getByRole('button', { name: 'Modifica Bollo auto · Panda' }).click(); await page.click('#bolDel');
    await page.locator('.dlg').getByRole('button', { name: 'Elimina' }).click(); await expect(page.locator('#sczBody .scvuoto')).toBeVisible();
    const S = await page.evaluate(() => D().scadenze); expect(Object.keys(S.b1).sort()).toEqual(['deleted', 'id', 'updatedAt']); expect(S['fatto|bollo|b1|2026'].deleted).toBe(true);
    expect(JSON.stringify(S)).not.toContain('Panda');
    await page.waitForTimeout(500); await page.click('#sczClose'); await expect(page.locator('#sczModal')).toBeHidden(); expect(await page.evaluate(() => document.body.classList.contains('noscroll'))).toBe(false);
    expect(errori).toEqual([]);
  });

  test('P.IVA forfettaria: righe del piano (caso 3) e lo stesso segno della scheda «Acconti»', async ({ browser }) => {
    const { page, errori } = await dispositivo(browser);
    await page.evaluate(() => { const d = D(), t = 1;
      d.piva = { conf: { attiva: true, regime: 'forf', anno: 2026, att: 'prof', aliq: 15, prev: 'gs', altraPrev: false, updatedAt: t } };
      d.progetti.px = { id: 'px', nome: 'Studio Prova', colore: '#2f9e44', compenso: { tipo: 'mensile', importo: '20000' }, updatedAt: t }; render(); });
    // il conto dell'app della Partita IVA è provato in v26: qui si usa la sua stima, con incassi inventati
    await page.evaluate(() => { const S0 = Piva.stimaDi; Piva.stimaDi = y => { const S = S0(y), i = +y === 2026 ? 20000 : 0; if (!S) return S;
      const N = PivaCalc.stima({ y: +y, incassato: i, att: 'prof', aliq: 15, prev: 'gs', versati: 0, primoAnno: 2026 >= y, impPrec: S.d.impPrec, redPrec: S.d.redPrec, spunte: Piva.spunte(y), oggi: today() }); return Object.assign(S, N, { I: { inc: i } }); }; vaiA('tas'); });
    const t = (await testi(page)).replace(/\u00a0/g, ' ');
    for (const x of ['Saldo e primo acconto', 'Entro il 30 giugno 2027', 'Tasse e contributi', '9.203,69 €', 'Dichiarazione dei redditi', 'Entro il 2 novembre 2027', 'Secondo acconto', 'Entro il 30 novembre 2027', '2.796,77 €']) expect(t).toContain(x);
    await page.locator('#srBlocchi').getByRole('button', { name: 'Tutte le scadenze' }).click();
    await expect(page.locator('#sczBody')).toContainText('È una stima, salvo proroghe. Fino al 30 luglio si può pagare con lo 0,40% in più.');
    await page.waitForTimeout(500); await page.getByRole('switch', { name: /Saldo e primo acconto/ }).click();
    expect(await page.evaluate(() => D().piva.s2027.v)).toEqual({ saldo: true, imp1: true, inps1: true });
    expect(await page.evaluate(() => Object.keys(D().scadenze || {}))).toEqual([]); // mai due segni per la stessa cosa
    expect(errori).toEqual([]);
  });

  test('dipendente con un reddito solo: «Se lo fai»; lavoro domestico: si paga con F24', async ({ browser }) => {
    const { page, errori } = await dispositivo(browser);
    await page.evaluate(() => { const l = Stip15.nuovoLavoro('fisso'); l.id = 'lx'; l.nome = 'Ditta Esempio'; l.dal = '2026-01-01'; l.paga = { tipo: 'mensile', importo: '1800', divisore: 168 }; for (const x of [1, 2, 3, 4, 5]) l.settimana[x] = { da: '09:00', a: '17:00', pausa: '60' }; D().lavori = { lx: l }; changed(); vaiA('tas'); });
    await expect(page.locator('#srBlocchi .scr')).toHaveCount(1); expect(String(await testi(page)).replace(/\u00a0/g, ' ')).toContain('Se lo fai, entro il 30 settembre 2027');
    await page.evaluate(() => { D().lavori.lx.tipoRapporto = 'dom'; changed(); render(); });
    const t = (await testi(page)).replace(/\u00a0/g, ' '), S = await page.evaluate(() => { const S = StipCalc.stima730(raccolta730('2026').dati); return { q: S.quando, r: S.risultato, a: S.acconto }; });
    expect(S.q).toBe('senza'); expect(t).toContain('Entro il 30 settembre 2027'); expect(t).not.toContain('Se lo fai');
    if (S.r > 0) { expect(t).toContain('con F24'); expect(t).toContain(await page.evaluate(v => eur(v).replace(/\u00a0/g, ' '), Math.round((S.r + (S.a ? S.a.primo : 0)) * 100) / 100)); }
    expect(errori).toEqual([]);
  });

  test('Riepilogo: una riga sopra «Dove guardare» solo negli ultimi 15 giorni; apre tutte le scadenze', async ({ browser }) => {
    const { page, errori } = await dispositivo(browser); await bollo(page); await page.evaluate(() => vaiA('rie'));
    const r = page.locator('#scadRie .scr'); await expect(r).toContainText('Entro il 31 dicembre, tra 9 giorni'); expect((await r.boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => $('scadRie').nextElementSibling.id)).toBe('srDove');
    await page.waitForTimeout(500); await r.click(); await expect(page.locator('#sczModal')).toBeVisible(); await page.waitForTimeout(500); await page.click('#sczClose');
    await bollo(page, { mese: 3 }); await expect(page.locator('#scadRie')).toHaveCount(0);
    expect(errori).toEqual([]);
  });

  test('a 320 px e con importi lunghi niente esce dallo schermo, chiaro e scuro', async ({ browser }) => {
    for (const colorScheme of ['light', 'dark']) {
      const { page, errori } = await dispositivo(browser, { contesto: { viewport: { width: 320, height: 640 }, colorScheme } });
      await bollo(page, { nome: 'Unnomemoltolungosenzaspazidaquarantacara', importo: 123456.78 }); await tasse(page); await page.waitForTimeout(400);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
      await page.locator('#srBlocchi [data-scztutte]').click(); await page.waitForTimeout(500);
      expect(await page.evaluate(() => { const s = document.querySelector('#sczModal .sheet'); return [s.scrollWidth <= s.clientWidth, [...s.querySelectorAll('.pvsw,.scimp')].every(e => e.getBoundingClientRect().right <= innerWidth)]; })).toEqual([true, true]);
      expect(errori).toEqual([]);
    }
  });

  test('promemoria: casella spenta di base; al service worker vanno solo data, tipo e quante (SC-1); calendario senza nomi (SC-7)', async ({ browser }) => {
    const { page, errori } = await dispositivo(browser); await bollo(page);
    const cache = () => page.evaluate(async () => { await aggiornaPromemoriaCache(); return (await (await caches.open('promemoria-soldirini')).match('promemoria.json')).json(); });
    await expect(page.locator('#promScad')).not.toBeChecked(); expect((await cache()).scad).toEqual([]);
    await page.evaluate(() => { impost().promScadenze = true; changed(); render(); }); const c = await cache();
    expect(c.scad).toEqual([{ data: '2026-12-31', tipo: 'bollo', n: 1 }]); expect(c.on).toBe(false); expect(JSON.stringify(c)).not.toMatch(/Panda|190/);
    // calendario del telefono: tipo e data
    const ics = await page.evaluate(() => { let t = ''; const p = window.download; window.download = b => { t = new TextDecoder().decode(b); }; icsPromemoria(); window.download = p; return t; });
    expect(ics).toContain('SUMMARY:Soldirini: Bollo auto: entro il 31 dicembre'); expect(ics).toContain('DTSTART:20261231T210000'); expect(ics).toContain('TRIGGER:-P7D'); expect(ics).not.toMatch(/Panda|190|30 giorni/);
    // niente in localStorage né nell'indirizzo
    expect(await page.evaluate(() => [location.href, ...Object.entries(localStorage).filter(([k]) => !/^soldirini-v/.test(k) && k !== STORE).flat()].join(' '))).not.toContain('Panda');
    expect(errori).toEqual([]);
  });

  test('avviso con Soldirini aperta: 7 giorni prima, una volta sola, con il testo di 03', async ({ browser }) => {
    const { page, errori } = await dispositivo(browser, { ora: '2026-12-24T21:30:00+01:00' }); await bollo(page);
    const V = await page.evaluate(async () => { const L = []; Object.defineProperty(window, 'Notification', { configurable: true, value: Object.assign(function (t, o) { L.push([t, o.body]); }, { permission: 'granted' }) });
      Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { getRegistration: async () => null, ready: new Promise(() => { }) } });
      await promemoria(); const spento = L.length; impost().promScadenze = true; await promemoria(); await promemoria(); return [spento, L]; });
    expect(V).toEqual([0, [['Soldirini', 'Bollo auto: entro il 31 dicembre, tra 7 giorni']]]); expect(errori).toEqual([]);
  });

  test('service worker: compone il testo dalla tabella fissa e avvisa una volta al giorno', async () => {
    const vm = require('vm'), leggi = f => fs.readFileSync(path.join(SITO, f), 'utf8'), visti = [], M = new Map();
    const Ora = class extends Date { constructor(...a) { super(...(a.length ? a : ['2026-12-31T21:30:00'])); } };
    M.set('promemoria.json', { json: async () => ({ on: false, ora: '21:00', eventi: [], scad: [{ data: '2026-12-31', tipo: 'bollo', n: 2 }, { data: '2027-01-15', tipo: 'imu', n: 1 }] }) });
    M.set('notificato-scad-2026-12-30-2026-12-23', 1); M.set('notificato-scad-2026-12-31-2026-12-24', 1); M.set('notificato-2026-12-01', 1);
    const ctx = { self: null, location: { href: 'https://x.test/sw.js', origin: 'https://x.test' }, URL, Response: class { }, Date: Ora, caches: { open: async () => ({ match: async k => M.get(k), put: async (k, v) => { M.set(k, v); }, keys: async () => [...M.keys()].map(k => ({ url: 'https://x.test/' + k })), delete: async r => M.delete(r.url.slice(15)) }) },
      addEventListener() { }, registration: { showNotification: async (t, o) => visti.push(o.body), scope: 'https://x.test/' } };
    ctx.self = ctx; ctx.importScripts = f => vm.runInContext(leggi(f), ctx); vm.createContext(ctx); vm.runInContext(leggi('sw.js'), ctx);
    await vm.runInContext('controllaPromemoria()', ctx); await vm.runInContext('controllaPromemoria()', ctx);
    expect(visti).toEqual(['2 scadenze entro oggi, 31 dicembre: Bollo auto e un’altra']);
    // SC-n1 di 03: via solo i segni delle scadenze più vecchi di 7 giorni
    expect([...M.keys()].filter(k => k.startsWith('notificato'))).toEqual(['notificato-scad-2026-12-31-2026-12-24', 'notificato-2026-12-01', 'notificato-scad-2026-12-31-2026-12-31']);
  });

  test('SC-5: copia di sicurezza validata, «Sostituisci tutto» e unione fra telefoni; «Azzera tutto» la svuota', async ({ browser }) => {
    const { page, errori } = await dispositivo(browser); await bollo(page);
    const R = await page.evaluate(() => { const d = JSON.parse(JSON.stringify(D()));
      d.scadenze = { b1: d.scadenze.b1, 'b<i>': { tipo: 'bollo', mese: 1 }, b2: { tipo: 'altro', mese: 2 }, b3: { tipo: 'bollo', nome: 'N'.repeat(90), mese: 4, importo: 'x', targa: 'AB123CD', updatedAt: 1 }, 'fatto|730|2027': { data: '2027-05-05', updatedAt: 1 }, 'fatto|zz': { data: '2027-05-05' } };
      const p = CopiaCalc.pulisci(d, Date.now(), emptyData).scadenze, via = CopiaCalc.conCancellate({ scadenze: {} }, { scadenze: D().scadenze }, 7).scadenze;
      const A = { v: 1, scadenze: { b1: { id: 'b1', tipo: 'bollo', nome: 'A', mese: 1, updatedAt: 5 } } }, B = { v: 1, scadenze: { b1: { id: 'b1', deleted: true, updatedAt: 9 }, c: { id: 'c', tipo: 'bollo', nome: 'C', mese: 2, updatedAt: 1 } } };
      return { p, via: via.b1.deleted, u: mergeData(Object.assign(emptyData(), A), Object.assign(emptyData(), B)).scadenze }; });
    expect(Object.keys(R.p).sort()).toEqual(['b1', 'b3', 'fatto|730|2027']); expect(R.p.b3).toEqual({ id: 'b3', tipo: 'bollo', nome: 'N'.repeat(40), mese: 4, importo: null, updatedAt: 1 });
    expect(R.via).toBe(true); expect(R.u.b1.deleted).toBe(true); expect(R.u.c.nome).toBe('C');
    // azzeramento con le due conferme, saltando il salvataggio del file
    await page.evaluate(() => { Copia.salvaPoi = f => f(); vaiA('pro'); }); await page.evaluate(() => { azzeraTutto(); });
    await page.locator('.dlg').getByRole('button', { name: 'Salva la copia e continua' }).click(); await page.locator('.dlg').getByRole('button', { name: 'Azzera tutto' }).click();
    await expect.poll(() => page.evaluate(() => JSON.stringify(D()).includes('Panda'))).toBe(false); expect(await page.evaluate(() => Scadenze.elenco().length)).toBe(0);
    expect(errori).toEqual([]);
  });

  test('Drive: il bollo e i «Fatto» arrivano su un altro telefono', async ({ browser }) => {
    const drive = new DriveFinto(), A = await dispositivo(browser, { drive }); await accedi(A.page); await bollo(A.page);
    await A.page.evaluate(() => { D().scadenze['fatto|bollo|b1|2026'] = { id: 'fatto|bollo|b1|2026', data: '2026-12-22', updatedAt: Date.now() }; changed(); }); await aspettaSync(A.page);
    const B = await nuovoDispositivo(browser, { drive, ora: ORA }); await accediEsistente(B.page); await pronta(B.page);
    expect(await B.page.evaluate(() => Scadenze.elenco().map(v => [v.titolo, v.pagata]))).toEqual([['Bollo auto · Panda', true]]);
  });

  test('SC-8, SC-9: fuori dai file per il commercialista; informativa aggiornata', async () => {
    const leggi = f => fs.readFileSync(path.join(SITO, f), 'utf8');
    for (const f of ['comm.js', 'commcalc.js', 'pdfdoc.js', 'xlsx.js', 'gcal.js']) expect(leggi(f), f).not.toMatch(/ScadCalc|window\.Scadenze|\.scadenze\b/);
    const p = leggi('privacy.html'); expect(p).toContain('le scadenze che segni (tipo, un nome che scegli tu, mese, importo se lo scrivi)'); expect(p).toContain('Gli avvisi delle scadenze dicono solo il tipo e la data');
  });
});
