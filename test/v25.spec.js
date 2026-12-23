// v25 · Primo avvio (D-035, D-054, D-056, D-057, D-247, D-248). Testi e disegno: 02 t88; requisiti V1-V22 di 03 t88.
// Solo dati inventati. Ogni prova parte da un telefono nuovo con il primo avvio (primo: true), salvo dove detto.
'use strict';
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { nuovoDispositivo, DriveFinto, accedi, aspettaSync, BASE } = require('./helpers/app');
const { SITO } = require('./helpers/google-finto');

const ORA = '2026-12-05T10:00:00+01:00';
const GOOGLE = /accounts\.google\.com|googleapis\.com/;

// telefono nuovo; conta le richieste verso Google e le chiamate a navigator.storage.persist
async function telefono(browser, o = {}) {
  const d = await nuovoDispositivo(browser, { primo: true, ora: ORA, ...o });
  d.google = []; d.page.on('request', r => { if (GOOGLE.test(r.url())) d.google.push(r.url()); });
  await d.page.waitForFunction(() => window.Primo);
  return d;
}
// Impostazioni → Account (la sezione è chiusa di partenza)
const apriAccount = page => page.evaluate(() => { tab = 'pro'; render(); for (let d = $('accBox').closest('details'); d; d = d.parentElement.closest('details')) d.open = true; });
const passo = page => page.evaluate(() => (DB.meta.primo && DB.meta.primo.passo) || 'benv');
const vuoti = page => page.evaluate(() => ['progetti', 'lavori', 'eventi', 'fissi', 'spesePers', 'buste', 'cedolini', 'turni'].every(k => !Object.keys(D()[k] || {}).length) && !(D().pensione && D().pensione.profilo));
// 62 (03 PA-1…PA-9): pagina 1 dove salvare → pagina 2 che lavoro fai → pagina 3 «Accetto e inizio» → passi dopo l'accettazione
async function finoA(page, dove, scelte = ['dip', 'col'], dove2 = 'telefono') {
  await page.check(`[name=paSalva][value=${dove2}]`); await page.click('[data-pa=continua]'); if (dove === 'guadagni') return;
  for (const k of scelte) await page.check(`[data-gu=${k}]`);
  await page.click('[data-pa=aDati]'); if (dove === 'dati') return;
  await page.click('[data-pa=accetta]'); if (dove === 'copia' || dove === 'accesso') return;
  await page.click('[data-pa=aRapido]');
}
// niente di salvato prima dell'accettazione (PA-1)
const niente = page => page.evaluate(() => [DB.meta.accettazione, DB.meta.salva, DB.meta.guadagni, DB.meta.primo]);
const datiInventati = page => page.evaluate(() => { const ora = Date.now(); const p = nuovoProgetto({ id: 'pz', nome: 'Squadra Esempio' });
  D().progetti.pz = p; D().eventi.ez = { id: 'ez', pid: 'pz', data: '2026-12-01', tipo: 'allenamento', titolo: '', squadra: '', rimborso: false, ore: false, fasce: [], updatedAt: ora }; changed(); });

test.describe('v25 · primo avvio, telefono nuovo', () => {
  test('pagina 1 (tela R8, D-056, V8, PA-6): dove salvare, nessuna scelta già fatta, rischi accanto a tutte e due; niente rete né dati', async ({ browser }) => {
    const { page, errori, google } = await telefono(browser);
    const w = page.locator('#welcome');
    await expect(w).toBeVisible();
    await expect(w.locator('h2')).toHaveText('Ciao, questo è Soldirini');
    await expect(w.locator('.pafascia > p').first()).toHaveText('Scrivi turni e spese e ti dice quanto ti resta nel mese.');
    await expect(w.locator('.padots i')).toHaveCount(3); await expect(w.locator('.papasso')).toHaveText('Pagina 1 di 3');
    await expect(w.locator('h3')).toHaveText('Dove vuoi salvare i dati?');
    await expect(w.locator('[name=paSalva]:checked')).toHaveCount(0);
    await expect(w).not.toContainText('onsigliat');
    await expect(w.locator('.paopt b')).toHaveText(['Solo su questo telefono', 'Telefono e il tuo Drive']);
    await expect(w.locator('.parischio')).toHaveText(['Se cancelli i dati del browser, disinstalli l’app, perdi o cambi telefono, i dati spariscono. Per questo serve una copia di sicurezza ogni tanto.',
      'Serve un account Google. I dati sono protetti dal tuo account; Google li conserva secondo le sue regole, e chi ha accesso alla cartella li vede.']);
    await expect(w.locator('.pawarn')).toHaveCount(0); // non è un iPhone
    await expect(w.locator('[data-pa=continua]')).toHaveText('Continua'); // tela approvata da Ste (02: eccezione a U3) await expect(w.locator('[data-pa=continua]')).toHaveAttribute('aria-disabled', 'true');
    await expect(w.locator('[data-pa=ho]')).toHaveText('Ho già una copia dei dati');
    await expect(w.locator('input[type=checkbox]')).toHaveCount(0);
    await expect(page.locator('nav.tabs')).toBeHidden(); await expect(page.locator('#v-cal')).toBeHidden(); await expect(page.locator('#fab')).toBeHidden();
    await expect(page.locator('#sync')).toBeHidden();
    await w.locator('[data-pa=continua]').dispatchEvent('click');
    await expect(page.locator('#paErr')).toHaveText('Scegli dove salvare i dati.'); await expect(w.locator('[name=paSalva]').first()).toBeFocused();
    await w.locator('[name=paSalva][value=drive]').check();
    await expect(page.locator('#paErr')).toBeHidden(); await expect(w.locator('[data-pa=continua]')).not.toHaveAttribute('aria-disabled', 'true');
    await page.waitForTimeout(1200);
    expect(google).toEqual([]); // PA-2: con Drive scelto lo script di Google non si scarica
    expect(await niente(page)).toEqual([undefined, undefined, undefined, undefined]);
    expect(await page.evaluate(() => !!window.google)).toBe(false);
    expect(errori).toEqual([]);
  });

  for (const dove of ['telefono', 'drive']) {
    test(`PA-1, PA-8 (${dove}): chiuso a ogni pagina riparte dalla pagina 1, senza niente di salvato e senza Google`, async ({ browser }) => {
      const { page, google } = await telefono(browser, { drive: new DriveFinto() });
      const ricarica = async () => { await page.reload(); await page.waitForFunction(() => window.Primo);
        await expect(page.locator('#welcome')).toBeVisible(); await expect(page.locator('[name=paSalva]:checked')).toHaveCount(0);
        expect(await niente(page)).toEqual([undefined, undefined, undefined, undefined]); expect(await vuoti(page)).toBe(true); };
      await page.check(`[name=paSalva][value=${dove}]`); await ricarica();
      await finoA(page, 'guadagni', [], dove); await page.check('[data-gu=dip]'); await expect(page.locator('#primo h2')).toHaveText('Che lavoro fai?'); await ricarica();
      await finoA(page, 'dati', ['pen'], dove); await expect(page.locator('#primo h2')).toHaveText('I tuoi dati restano tuoi'); await ricarica();
      await page.waitForTimeout(800); expect(google).toEqual([]);
    });
  }

  test('pagina 2: le scelte della tela, Indietro tiene la scelta della pagina 1, «Lo scelgo dopo» va alla pagina 3', async ({ browser }) => {
    const { page } = await telefono(browser);
    await finoA(page, 'guadagni');
    const p = page.locator('#primo');
    await expect(p.locator('h2')).toHaveText('Che lavoro fai?'); await expect(p.locator('h2')).toBeFocused();
    await expect(p.locator('.papasso')).toHaveText('Pagina 2 di 3');
    await expect(p.locator('.paopt')).toHaveText(['Lavoro dipendenteBusta paga e turni', 'PensioneCedolino INPS', 'Partita IVAFatture e tasse', 'Lavoro occasionaleRicevute, senza Partita IVA']);
    await expect(p.locator('.pabtn .btn')).toHaveText(['Continua', 'Lo scelgo dopo', 'Indietro']);
    await expect(p.locator('.pafascia .indietro')).toHaveCount(0); // 02 E1: Indietro come testo in fondo
    await page.check('[data-gu=pen]');
    await p.locator('[data-pa=indietro]').click(); await expect(page.locator('#welcome')).toBeVisible();
    await expect(page.locator('[name=paSalva][value=telefono]')).toBeChecked();
    await page.click('[data-pa=continua]'); await expect(page.locator('[data-gu=pen]')).toBeChecked();
    await page.click('[data-pa=salta]'); await expect(p.locator('h2')).toHaveText('I tuoi dati restano tuoi');
  });

  test('pagina 3 (PA-4, PA-5, V1, V3, V7): dove stanno i dati secondo la scelta, Termini e informativa leggibili prima di accettare', async ({ browser }) => {
    const { page, ctx, google } = await telefono(browser);
    await finoA(page, 'dati', ['dip']);
    const p = page.locator('#primo');
    await expect(p.locator('h2')).toHaveText('I tuoi dati restano tuoi'); await expect(p.locator('.papasso')).toHaveText('Pagina 3 di 3');
    await expect(p.locator('.pariga b')).toHaveText(['Stanno sul telefono', 'Nessuno li vede', 'Buste e banca si leggono qui', 'Leggi l’informativa completa']);
    await expect(p).not.toContainText('Drive');
    const acc = p.locator('.paaccetto');
    await expect(acc).toHaveText('Toccando «Accetto e inizio» accetti i Termini e dichiari di aver letto l’informativa. Hai almeno 14 anni, oppure un genitore è d’accordo.');
    await expect(acc).not.toContainText('acconsent');
    { const r = await passoRighe(acc); expect(r.rapporto).toBeLessThan(1.3); }
    for (const a of await p.locator('a').all()) await expect(a).toHaveAttribute('target', '_blank');
    await expect(p.locator('.pabtn .btn')).toHaveText(['Accetto e inizio', 'Indietro']);
    // l'informativa si apre a parte e la pagina resta dov'era, con le scelte
    const [pop] = await Promise.all([ctx.waitForEvent('page'), p.locator('a.palink').click()]);
    await pop.waitForLoadState(); expect(pop.url()).toContain('privacy.html'); await pop.close();
    await expect(p.locator('h2')).toHaveText('I tuoi dati restano tuoi');
    expect(await niente(page)).toEqual([undefined, undefined, undefined, undefined]);
    await p.locator('[data-pa=indietro]').click(); await expect(page.locator('[data-gu=dip]')).toBeChecked();
    await p.locator('[data-pa=indietro]').click(); await page.check('[name=paSalva][value=drive]'); await page.click('[data-pa=continua]'); await page.click('[data-pa=aDati]');
    await expect(p.locator('.pariga b')).toHaveText(['Stanno sul telefono e nel tuo Drive', 'Soldirini non li vede', 'Buste e banca si leggono qui', 'Leggi l’informativa completa']);
    await expect(p.locator('.pariga small').first()).toHaveText('In una cartella Soldirini del tuo Google Drive, con il tuo account');
    expect(google).toEqual([]);
  });

  test('V2, PA-1, V9: «Accetto e inizio» salva accettazione, poi la scelta, poi il lavoro; la protezione arriva solo dopo', async ({ browser }) => {
    const { page, google, ctx } = await telefono(browser);
    await ctx.addInitScript(() => { const S = navigator.storage; window.__persist = 0; if (S) S.persist = async () => { window.__persist++; return true; }; });
    await page.reload(); await page.waitForFunction(() => window.Primo);
    await finoA(page, 'dati', ['dip', 'pen']);
    expect(await page.evaluate(() => window.__persist)).toBe(0);
    await page.click('[data-pa=accetta]');
    await expect(page.locator('#primo h2')).toHaveText('Una cosa importante: la copia di sicurezza');
    expect(await page.evaluate(() => [DB.meta.accettazione, DB.meta.salva, DB.meta.guadagni, window.__persist])).toEqual([{ termini: '24c.21', privacy: '67.2', il: '2026-12-05' }, 'telefono', { dip: true, pen: true, piva: false, col: false }, 1]);
    await expect(page.locator('#primo [data-pa=indietro]')).toHaveCount(0);
    await page.reload(); await page.waitForFunction(() => window.Primo);
    await expect(page.locator('#primo h2')).toHaveText('Una cosa importante: la copia di sicurezza'); // dopo l'accettazione si riprende dal passo
    expect(await passo(page)).toBe('copia'); expect(await vuoti(page)).toBe(true);
    expect(google).toEqual([]);
  });

  test('V10: su iPhone fuori dalla schermata Home la riga in più sotto «Solo su questo telefono», con «Come si fa»', async ({ browser }) => {
    const { page } = await telefono(browser, { contesto: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' } });
    const w = page.locator('#welcome .paopt').first().locator('.pawarn');
    await expect(w).toHaveText('⚠ Su iPhone aggiungi prima Soldirini alla schermata Home: senza, Safari può cancellare i dati dopo qualche giorno che non la apri.');
    await page.click('.paios summary'); await expect(page.locator('.paios p')).toContainText('Aggiungi alla schermata Home');
  });

  test('V8-V12, V17: tutto il percorso «solo telefono» senza mai contattare Google; prima copia proposta; consiglio dei turni', async ({ browser }) => {
    test.slow(); // server (00, 23/12): sul runner lento la prova supera i 60 s
    const { page, errori, google } = await telefono(browser);
    await finoA(page, 'copia');
    await expect(page.locator('#primo h2')).toHaveText('Una cosa importante: la copia di sicurezza');
    await expect(page.locator('#sync')).toHaveText('Solo sul telefono');
    await page.click('[data-pa=aRapido]');
    await expect(page.locator('#primo h2')).toHaveText('Aggiungi i tuoi dati');
    await expect(page.locator('#primo .paris h3')).toHaveText(['💼 Il tuo lavoro', '🤝 Collaborazioni e compensi']);
    await page.fill('#paLN0', 'Negozio Esempio'); await page.fill('#paLI0', '1.500');
    await page.fill('#paCN', 'Palestra Esempio'); await page.fill('#paCC', '25');
    await page.click('[data-pa=salvaDati]');
    await expect(page.locator('#dlgMsg')).toContainText('Salva la prima copia di sicurezza');
    await expect(page.locator('#toast')).toHaveText('✓ Salvato. Puoi completare tutto in Impostazioni, nel lavoro o nel progetto.');
    await page.click('#dlgBtns [data-i="1"]');
    await expect(page.locator('#cpModal')).toBeVisible(); // la finestra della copia di oggi
    await page.click('#cpX');
    await expect(page.locator('#v-cal')).toBeVisible(); await expect(page.locator('nav.tabs')).toBeVisible();
    await expect(page.locator('#paCons')).toContainText('Tocca un giorno per segnare il tuo primo turno.');
    const d = await page.evaluate(() => ({ lav: Object.values(D().lavori).map(l => [l.nome, l.modo, l.paga.tipo, l.paga.importo, l.tipoRapporto]),
      pr: Object.values(D().progetti).map(p => [p.nome, p.ore.attivo, p.ore.tariffa]), fatto: DB.meta.primoFatto }));
    expect(d).toEqual({ lav: [['Negozio Esempio', 'turni', 'mensile', '1500', undefined]], pr: [['Palestra Esempio', true, 25]], fatto: true });
    await page.click('#paCons [data-pa=chiudiCons]'); await expect(page.locator('#paCons')).toBeHidden();
    await page.reload(); await page.waitForTimeout(800);
    await expect(page.locator('#welcome')).toBeHidden(); await expect(page.locator('#primo')).toBeHidden(); await expect(page.locator('#paCons')).toBeHidden();
    await expect(page.locator('#sync')).toHaveText('Solo sul telefono');
    expect(google).toEqual([]);
    expect(errori).toEqual([]);
  });

  test('inserimento rapido: errori solo al tocco, schede vuote non creano niente, «a volta», un altro lavoro, pensione (D-035)', async ({ browser }) => {
    const { page } = await telefono(browser);
    await finoA(page, 'rapido', ['dip', 'pen', 'piva']);
    await expect(page.locator('#primo .paris h3')).toHaveText(['💼 Il tuo lavoro', '🏛️ La tua pensione', '🤝 Collaborazioni e compensi']); // D-248
    await page.fill('#paLI0', 'tanto'); await expect(page.locator('#paLI0E')).toBeHidden();
    await page.click('[data-pa=salvaDati]');
    await expect(page.locator('#paLN0E')).toHaveText('Scrivi il nome del lavoro.'); await expect(page.locator('#paLN0')).toBeFocused();
    await expect(page.locator('#paLI0E')).toHaveText('Scrivi quanto ti pagano, per esempio 1.500 o 9,50.');
    expect(await vuoti(page)).toBe(true);
    await page.fill('#paLN0', 'Fabbrica Esempio'); await page.fill('#paLI0', '9,50');
    await page.check('[name=paLM0][value=fisso]', { force: true }); await page.check('[name=paLP0][value=oraria]', { force: true });
    await page.click('[data-pa=altroLav]');
    await expect(page.locator('#paLN0')).toHaveValue('Fabbrica Esempio'); // quello scritto resta
    await page.fill('#paLN1', 'Bar Esempio'); await page.fill('#paLI1', '1200');
    await page.fill('#paPL', '1.250,50');
    await page.fill('#paCN', 'Studio Esempio'); await page.fill('#paCC', '40'); await page.check('[name=paCT][value=volta]', { force: true });
    await page.click('[data-pa=salvaDati]');
    await expect(page.locator('#dlgMsg')).toContainText('Salva la prima copia di sicurezza'); await page.click('#dlgBtns [data-i="0"]');
    const d = await page.evaluate(() => ({ lav: Object.values(D().lavori).map(l => [l.nome, l.modo, l.paga.tipo, l.paga.importo]).sort(),
      pen: D().pensione.profilo.lordoMese, pr: Object.values(D().progetti).map(p => [p.nome, p.def.fisso]), piu: !!DB.meta.copia.piuTardi, cons: DB.meta.consiglio }));
    expect(d).toEqual({ lav: [['Bar Esempio', 'turni', 'mensile', '1200'], ['Fabbrica Esempio', 'fisso', 'oraria', '9,5']], pen: '1250,5', pr: [['Studio Esempio', 40]], piu: true, cons: 'fisso' });
    await expect(page.locator('#paCons')).toContainText('Scrivi il tuo orario nel lavoro, in Impostazioni: poi i giorni si segnano da soli.');
    // il compenso «a volta» si propone nelle attività nuove del progetto
    const e = await page.evaluate(() => defaultsEv(Object.values(D().progetti)[0]));
    expect([e.ore, e.fisso]).toEqual([true, 40]);
  });

  test('«Lo scelgo dopo» → tre schede; «Aggiungi dopo» → calendario senza dati e senza proposta di copia', async ({ browser }) => {
    const { page } = await telefono(browser);
    await page.check('[name=paSalva][value=telefono]'); await page.click('[data-pa=continua]'); await page.click('[data-pa=salta]');
    await page.click('[data-pa=accetta]'); await page.click('[data-pa=aRapido]');
    await expect(page.locator('#primo .paris h3')).toHaveText(['💼 Il tuo lavoro', '🏛️ La tua pensione', '🤝 Collaborazioni e compensi']);
    await page.click('[data-pa=dopo]');
    await expect(page.locator('#v-cal')).toBeVisible(); await expect(page.locator('#dlg')).toBeHidden(); await expect(page.locator('#paCons')).toBeHidden();
    expect(await vuoti(page)).toBe(true);
    await page.reload(); await page.waitForTimeout(500); await expect(page.locator('#welcome')).toBeHidden(); // anche senza dati non torna
  });

  test('Indietro dall\'inserimento rapido (solo telefono) torna all\'avviso della copia', async ({ browser }) => {
    const { page } = await telefono(browser);
    await finoA(page, 'rapido');
    await page.click('#primo [data-pa=indietro]'); await expect(page.locator('#primo h2')).toHaveText('Una cosa importante: la copia di sicurezza');
    await expect(page.locator('#primo [data-pa=indietro]')).toHaveCount(0); // l'accettazione è fatta: non si torna alle pagine prima
  });
});

test.describe('v25 · primo avvio con Google Drive', () => {
  test('percorso Drive (PA-2): niente Google fino a «Accetto e inizio», poi accesso → cartella → inserimento rapido; un solo file dati', async ({ browser }) => {
    const drive = new DriveFinto();
    const { page, errori, google } = await telefono(browser, { drive });
    await finoA(page, 'dati', ['dip'], 'drive');
    await page.waitForTimeout(800); expect(google).toEqual([]);
    await page.click('[data-pa=accetta]'); // l'accesso parte dallo stesso tocco
    await expect(page.locator('#primo h2')).toHaveText('Dove metto la cartella Soldirini?');
    expect(google.length).toBeGreaterThan(0);
    expect(await page.evaluate(() => [DB.meta.accettazione.il, DB.meta.guadagni.dip, DB.meta.salva])).toEqual(['2026-12-05', true, 'drive']);
    await expect(page.locator('#setup')).toBeHidden();
    await expect(page.locator('#primo .pabtn .btn')).toHaveText(['Crea la cartella in “Il mio Drive”', 'Scegli un’altra cartella']);
    await page.click('[data-pa=mio]');
    await expect(page.locator('#primo h2')).toHaveText('Aggiungi i tuoi dati');
    await expect(page.locator('#primo [data-pa=indietro]')).toHaveCount(0);
    await page.fill('#paLN0', 'Ufficio Esempio'); await page.check('[name=paLM0][value=fisso]', { force: true }); await page.fill('#paLI0', '1800');
    await page.click('[data-pa=salvaDati]');
    await expect(page.locator('#v-cal')).toBeVisible(); await expect(page.locator('#dlg')).toBeHidden();
    await aspettaSync(page);
    expect(drive.fileDati().length).toBe(1);
    expect(Object.values(drive.datiJson().lavori).map(l => l.nome)).toEqual(['Ufficio Esempio']);
    expect(await page.evaluate(() => [DB.meta.salva, DB.meta.primoFatto])).toEqual(['drive', true]);
    expect(errori).toEqual([]);
  });

  test('accesso annullato: si resta sulla pagina dell\'accesso col messaggio, niente Drive; «Usa solo il telefono» va avanti', async ({ browser }) => {
    const { page } = await telefono(browser, { drive: new DriveFinto() });
    await page.evaluate(() => { window.__gsiRifiuto = 'popup_closed'; });
    await finoA(page, 'accesso', ['dip'], 'drive');
    await expect(page.locator('#primo h2')).toHaveText('Collega il tuo Google Drive');
    await expect(page.locator('#paErr')).toHaveText('L’accesso a Google non è finito, quindi non è cambiato niente. Riprova, oppure tocca «Usa solo il telefono».');
    expect(await page.evaluate(() => [DB.meta.account, DB.meta.salva, (DB.meta.primo || {}).passo])).toEqual([null, undefined, 'accesso']);
    await expect(page.locator('#primo .pabtn .btn')).toHaveText(['Accedi con Google', 'Usa solo il telefono']);
    await page.click('[data-pa=telefono]');
    await expect(page.locator('#primo h2')).toHaveText('Una cosa importante: la copia di sicurezza');
    expect(await page.evaluate(() => [DB.meta.account, DB.meta.salva])).toEqual([null, 'telefono']);
  });

  test('03 (b): chiuso al passo «Collega il tuo Google Drive» si riapre lì, con salva ancora vuoto e senza passare per V19', async ({ browser }) => {
    const { page } = await telefono(browser, { drive: new DriveFinto() });
    await page.evaluate(() => { window.__gsiRifiuto = 'popup_closed'; });
    await finoA(page, 'accesso', ['dip'], 'drive');
    await expect(page.locator('#primo h2')).toHaveText('Collega il tuo Google Drive');
    await page.reload(); await page.waitForFunction(() => window.Primo);
    await expect(page.locator('#primo h2')).toHaveText('Collega il tuo Google Drive'); await expect(page.locator('#welcome')).toBeHidden();
    expect(await page.evaluate(() => [DB.meta.salva, DB.meta.account, DB.meta.accettazione.il, DB.meta.primoFatto, (DB.meta.primo || {}).passo])).toEqual([undefined, null, '2026-12-05', undefined, 'accesso']);
  });

  test('Indietro dalla cartella: l\'account si stacca e si torna alla pagina dell\'accesso', async ({ browser }) => {
    const { page } = await telefono(browser, { drive: new DriveFinto() });
    await finoA(page, 'accesso', ['dip'], 'drive');
    await expect(page.locator('#primo h2')).toHaveText('Dove metto la cartella Soldirini?');
    await page.click('#primo [data-pa=indietro]');
    await expect(page.locator('#primo h2')).toHaveText('Collega il tuo Google Drive');
    expect(await page.evaluate(() => [DB.meta.account, DB.meta.salva, localStorage.getItem('soldirini-tok')])).toEqual([null, undefined, null]);
  });
});

// distanza massima tra le righe di un paragrafo, divisa per la sua altezza di riga (1 = righe normali)
const passoRighe = (loc) => loc.evaluate(el => {
  const r = document.createRange(); r.selectNodeContents(el);
  const tops = [...new Set([...r.getClientRects()].filter(x => x.height > 0).map(x => Math.round(x.bottom)))].sort((a, b) => a - b);
  const lh = parseFloat(getComputedStyle(el).lineHeight) || parseFloat(getComputedStyle(el).fontSize) * 1.5;
  let max = 0; for (let i = 1; i < tops.length; i++) max = Math.max(max, tops[i] - tops[i - 1]);
  return { righe: tops.length, rapporto: max / lh };
});

test.describe('v25 · «Ho già Soldirini» (V22, PA-3, trasloco)', () => {
  test('con Google e dati su Drive: prima «Accetto e continua», poi Google; nessun file nuovo, dati ritrovati (V18, V22)', async ({ browser }) => {
    const drive = new DriveFinto();
    const A = await nuovoDispositivo(browser, { drive, ora: ORA }); await accedi(A.page); await datiInventati(A.page); await aspettaSync(A.page);
    const prima = drive.fileDati().map(f => f.id);
    const { page, errori, google } = await telefono(browser, { drive });
    await page.click('[data-pa=ho]');
    const m = page.locator('#paHoModal');
    await expect(m.locator('h2')).toHaveText('Riprendi i tuoi dati'); await expect(page.locator('#paHoG')).toBeFocused();
    await expect(m.locator('p.paho-acc')).toBeHidden();
    await page.click('#paHoG');
    // PA-3: la frase con i collegamenti e «Accetto e continua» prima di contattare Google
    const acc = m.locator('p.paho-acc');
    await expect(acc).toHaveText('Toccando «Accetto e continua» accetti i Termini e dichiari di aver letto l’informativa. Hai almeno 14 anni, oppure un genitore è d’accordo.');
    await expect(acc.locator('a[href="termini.html"]')).toHaveText('Termini'); await expect(acc.locator('a[href="privacy.html"]')).toHaveText('informativa');
    for (const l of await acc.locator('a').all()) expect((await l.boundingBox()).height).toBeGreaterThanOrEqual(44);
    { const r = await passoRighe(acc); expect(r.rapporto).toBeLessThan(1.3); }
    await expect(page.locator('#paHoOk')).toHaveText('Accetto e continua'); await expect(page.locator('#paHoOk')).toBeFocused();
    await page.waitForTimeout(600); expect(google).toEqual([]); expect(await page.evaluate(() => DB.meta.accettazione)).toBeUndefined();
    await page.click('#paHoOk');
    await expect(page.locator('#toast')).toHaveText('✓ Soldirini ha trovato i tuoi dati su Drive.');
    await expect(page.locator('#v-cal')).toBeVisible(); await expect(m).toBeHidden();
    await aspettaSync(page);
    expect(drive.fileDati().map(f => f.id)).toEqual(prima);
    expect(await page.evaluate(() => [Object.keys(D().eventi), DB.meta.salva, DB.meta.primoFatto, DB.meta.guadagni, DB.meta.accettazione.il])).toEqual([['ez'], 'drive', true, undefined, '2026-12-05']);
    expect(errori).toEqual([]);
  });

  test('con Google senza dati: «Comincia con questo account» → «Che lavoro fai?» → cartella (la scelta è già Drive)', async ({ browser }) => {
    const drive = new DriveFinto();
    const { page } = await telefono(browser, { drive });
    await page.click('[data-pa=ho]'); await page.click('#paHoG'); await page.click('#paHoOk');
    await expect(page.locator('#dlgMsg')).toContainText('Su questo account non ci sono dati di Soldirini');
    // dietro la finestra resta il primo avvio, non il calendario con «Dove salvo i tuoi file?»
    await expect(page.locator('#welcome')).toBeVisible(); await expect(page.locator('#v-cal')).toBeHidden(); await expect(page.locator('#setup')).toBeHidden();
    await expect(page.locator('nav.tabs')).toBeHidden();
    await page.click('#dlgBtns [data-i="1"]');
    await expect(page.locator('#primo h2')).toHaveText('Che lavoro fai?');
    await page.click('[data-pa=salta]');
    await expect(page.locator('#primo h2')).toHaveText('Dove metto la cartella Soldirini?');
    await page.click('[data-pa=mio]'); await expect(page.locator('#primo h2')).toHaveText('Aggiungi i tuoi dati');
    await page.click('[data-pa=dopo]'); await aspettaSync(page);
    expect(drive.fileDati().length).toBe(1);
  });

  test('con Google senza dati e «Annulla»: l\'account si stacca, si resta al benvenuto', async ({ browser }) => {
    const { page } = await telefono(browser, { drive: new DriveFinto() });
    await page.click('[data-pa=ho]'); await page.click('#paHoG'); await page.click('#paHoOk');
    await page.click('#dlgBtns [data-i="0"]');
    await expect(page.locator('#welcome')).toBeVisible();
    expect(await page.evaluate(() => DB.meta.account)).toBe(null);
  });

  test('con la copia: «Accetto e continua» prima della finestra della copia; si riprende tutto, poi «solo telefono» (V19) e calendario', async ({ browser }) => {
    const A = await nuovoDispositivo(browser, { ora: ORA }); await datiInventati(A.page);
    const copia = Buffer.from(await A.page.evaluate(async () => [...await Copia.crea(null)]));
    const { page, google, errori } = await telefono(browser);
    await page.click('[data-pa=ho]'); await page.click('#paHoC');
    await expect(page.locator('#cpModal')).toBeHidden(); await expect(page.locator('#paHoOk')).toBeVisible();
    expect(await page.evaluate(() => DB.meta.accettazione)).toBeUndefined();
    await page.click('#paHoOk');
    await expect(page.locator('#cpModal')).toBeVisible();
    await page.setInputFiles('#cpFile', { name: 'copia-esempio.soldirini', mimeType: 'application/octet-stream', buffer: copia }); // senza password si apre da sola
    await expect(page.locator('#toast')).toHaveText('✓ Copia ripresa: 2 voci aggiunte.');
    await expect(page.locator('#v-cal')).toBeVisible(); await expect(page.locator('#cpModal')).toBeHidden();
    expect(await page.evaluate(() => [Object.keys(D().eventi), DB.meta.salva, DB.meta.primoFatto])).toEqual([['ez'], 'telefono', true]);
    await expect(page.locator('#sync')).toHaveText('Solo sul telefono');
    expect(google).toEqual([]); expect(errori).toEqual([]);
  });

  test('«Indietro», «Annulla» e tasto Esc non cambiano niente', async ({ browser }) => {
    const { page } = await telefono(browser);
    await page.click('[data-pa=ho]'); await page.click('#paHoG'); await page.click('#paHoInd');
    await expect(page.locator('#paHoG')).toBeVisible(); await expect(page.locator('#paHoOk')).toBeHidden();
    await page.click('#paHoX'); await expect(page.locator('#paHoModal')).toBeHidden();
    await page.click('[data-pa=ho]'); await page.keyboard.press('Escape'); await expect(page.locator('#paHoModal')).toBeHidden();
    expect(await page.evaluate(() => DB.meta.accettazione)).toBeUndefined();
  });
});

test.describe('v25 · chi usa già Soldirini (V18-V21, D-117)', () => {
  // telefono «della 24c.44»: dati in localStorage come li lascia una versione vecchia (archivio.js li sposta)
  const stato24c44 = (conAccount) => ({ data: { v: 1, progetti: { pz: { id: 'pz', nome: 'Squadra Esempio', colore: '#1c7ed6', rimborso: { attivo: true, luoghi: [], assoc: {} }, ore: { attivo: false, fasce: [] }, def: { tipo: 'allenamento' }, updatedAt: 1 } }, eventi: {}, mesi: {}, files: {}, cu: {}, storico: [], pagamenti: {}, impost: { updatedAt: 0 }, profilo: { updatedAt: 0 } },
    meta: { dataId: conAccount ? 'fx' : null, seq: 1, synced: 1, lastSync: conAccount ? 1 : 0, queue: {}, account: conAccount ? { email: 'prova@esempio.invalid', name: 'Prova' } : null } });

  test('V18: con account → nessun passo, accettazione «precedente», scelta Drive', async ({ browser }) => {
    const { page } = await telefono(browser, { stato: stato24c44(true) });
    await expect(page.locator('#v-cal')).toBeVisible(); await expect(page.locator('#welcome')).toBeHidden(); await expect(page.locator('#primo')).toBeHidden();
    expect(await page.evaluate(() => [DB.meta.accettazione, DB.meta.salva, DB.meta.primoFatto])).toEqual([{ termini: '24c.21', privacy: '67.2', il: 'precedente' }, 'drive', true]);
  });

  test('V19, V21: dati senza account → «solo telefono» senza chiedere, nessuna finestra, dati identici', async ({ browser }) => {
    const { page, google } = await telefono(browser, { stato: stato24c44(false) });
    const prima = await page.evaluate(() => JSON.stringify(D().progetti));
    await expect(page.locator('#v-cal')).toBeVisible(); await expect(page.locator('#welcome')).toBeHidden();
    await expect(page.locator('#dlg')).toBeHidden(); await expect(page.locator('#cpModal')).toBeHidden();
    await expect(page.locator('#sync')).toHaveText('Solo sul telefono');
    expect(await page.evaluate(() => [DB.meta.salva, DB.meta.accettazione.il])).toEqual(['telefono', 'precedente']);
    expect(await page.evaluate(() => JSON.stringify(D().progetti))).toBe(prima);
    await page.waitForTimeout(800); expect(google).toEqual([]); // V12: niente script di Google per chi è solo sul telefono
  });

  test('V20: «Prova senza accedere» senza dati (skipWelcome) → primo avvio normale', async ({ browser }) => {
    const s = stato24c44(false); s.data.progetti = {}; s.meta.skipWelcome = true;
    const { page } = await telefono(browser, { stato: s });
    await expect(page.locator('#welcome')).toBeVisible();
  });

  test('V14: un valore della scelta sconosciuto vale «nessuna scelta», mai Drive', async ({ browser }) => {
    const s = stato24c44(false); s.meta.salva = 'nuvola'; s.meta.accettazione = { termini: '24c.21', privacy: '24c.43', il: 'precedente' }; s.meta.primoFatto = true;
    const { page, google } = await telefono(browser, { stato: s });
    await expect(page.locator('#sync')).toHaveText('Accedi');
    await page.waitForTimeout(800); expect(google).toEqual([]);
  });
});

test.describe('v25 · dopo il primo avvio', () => {
  test('V13: da Drive a «solo telefono» e ritorno: i dati restano, al ritorno si uniscono (nessuna sostituzione, nessun file nuovo)', async ({ browser }) => {
    const drive = new DriveFinto();
    const { page } = await nuovoDispositivo(browser, { drive, ora: ORA }); await accedi(page); await datiInventati(page); await aspettaSync(page);
    await apriAccount(page);
    await page.click('#soloTel');
    await expect(page.locator('#dlgMsg')).toContainText('Smettere di usare Google Drive?');
    await expect(page.locator('#dlgMsg')).toContainText('I dati già su Drive restano lì: li cancelli tu da Drive se vuoi.');
    await page.click('#dlgBtns [data-i="1"]');
    await expect(page.locator('#toast')).toHaveText('✓ Ora i dati sono solo su questo telefono. Ricordati la copia di sicurezza.');
    expect(await page.evaluate(() => [DB.meta.account, DB.meta.salva, Object.keys(D().eventi), localStorage.getItem('soldirini-tok')])).toEqual([null, 'telefono', ['ez'], null]);
    await expect(page.locator('#sync')).toHaveText('Solo sul telefono');
    await expect(page.locator('#accBox')).toContainText('I dati sono solo su questo telefono.');
    // un'attività nuova solo sul telefono, e una nuova su Drive scritta da un altro telefono
    await page.evaluate(() => { D().eventi.e2 = { ...D().eventi.ez, id: 'e2', data: '2026-12-02', updatedAt: Date.now() }; changed(); });
    const dj = drive.datiJson(); dj.eventi.e3 = { ...dj.eventi.ez, id: 'e3', data: '2026-12-03', updatedAt: Date.now() }; drive.fileDati()[0].corpo = JSON.stringify(dj);
    await page.evaluate(() => document.querySelectorAll('#v-pro details[open]').forEach(d => { d.open = false; })); // 60: la nuvola sta accanto alla barra, sotto il foglio aperto
    // 64 (riquadro 54): coi dati solo sul telefono la nuvola non c'è; si torna a Drive dalla riga dell'account in Impostazioni
    await expect(page.locator('#sync')).toHaveClass(/ via$/);
    await page.evaluate(() => vaiAccount()); await expect(page.locator('#loginBtn2')).toBeFocused(); await expect(page.locator('#loginBtn2')).toHaveText('Collega Google Drive');
    await page.click('#loginBtn2'); await aspettaSync(page);
    expect(await page.evaluate(() => Object.keys(D().eventi).sort())).toEqual(['e2', 'e3', 'ez']);
    expect(drive.fileDati().length).toBe(1);
    expect(Object.keys(drive.datiJson().eventi).sort()).toEqual(['e2', 'e3', 'ez']);
  });

  test('V5: Termini o informativa aggiornati → riga in Riepilogo che non blocca; «Chiudi» la toglie e aggiorna le versioni', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { ora: ORA }); await datiInventati(page);
    await page.evaluate(() => { DB.meta.accettazione = { termini: '24c.21', privacy: '24c.20', il: 'precedente' }; persist(); vaiA('rie'); });
    const r = page.locator('#paAgg');
    await expect(r).toBeVisible(); await expect(r).toContainText('Soldirini ha aggiornato l’informativa: leggi cosa cambia.');
    await expect(r.locator('a')).toHaveAttribute('href', 'privacy.html');
    await expect(page.locator('#scenaRie')).toBeVisible(); // 55 (S2): in cima c'è la scena
    await r.locator('button').click(); await expect(r).toBeHidden();
    expect(await page.evaluate(() => DB.meta.accettazione)).toEqual({ termini: '24c.21', privacy: '67.2', il: 'precedente' });
    await page.evaluate(() => { DB.meta.accettazione.termini = 'vecchia'; DB.meta.accettazione.privacy = 'vecchia'; render(); });
    await expect(r).toContainText('Soldirini ha aggiornato i Termini e l’informativa: leggi cosa cambia.');
  });

  test('le versioni accettate sono quelle scritte in cima a termini.html e privacy.html', async ({ browser }) => {
    const { page } = await telefono(browser);
    const v = await page.evaluate(() => [Primo.TERMINI, Primo.PRIVACY]);
    const da = f => /\(versione ([^)]+)\)/.exec(fs.readFileSync(path.join(SITO, f), 'utf8'))[1];
    expect(v).toEqual([da('termini.html'), da('privacy.html')]);
  });

  test('«Esci» dall\'account → torna il benvenuto, dal primo schermo', async ({ browser }) => {
    const drive = new DriveFinto();
    const A = await nuovoDispositivo(browser, { drive, ora: ORA }); await accedi(A.page); await datiInventati(A.page); await aspettaSync(A.page);
    const { page } = await telefono(browser, { drive });
    await page.click('[data-pa=ho]'); await page.click('#paHoG'); await page.click('#paHoOk'); await aspettaSync(page);
    await apriAccount(page);
    await page.click('#logout'); await page.click('#dlgBtns [data-i="1"]');
    await expect(page.locator('#welcome')).toBeVisible(); await expect(page.locator('nav.tabs')).toBeHidden();
  });

  test('con il ponte acceso il telefono vuoto vede solo l\'avviso del trasloco, non il primo avvio', async ({ browser }) => {
    const { page, ctx } = await telefono(browser);
    await ctx.route(BASE + 'config.js', r => r.fulfill({ contentType: 'text/javascript', body: "window.SOLDIRINI_CONFIG=Object.freeze({PONTE:true,NUOVO_INDIRIZZO:'https://nuovo.esempio.invalid/',FORMATO_DATI:1});" }));
    await page.reload(); await page.waitForFunction(() => window.Primo);
    await expect(page.locator('#ponte')).toBeVisible(); await expect(page.locator('#welcome')).toBeHidden(); await expect(page.locator('#primo')).toBeHidden();
  });
});
