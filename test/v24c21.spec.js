// 24c.21 · D-187 primo passo (stipendio previsto con le regole di 04), campo «Tredicesima e quattordicesima» (D-190 punto 8,
// contratti di 04 con la correzione della tornata 65), Termini e privacy di 03, firma in plus.js. Oggi fisso: 27/11/2026.
// Solo dati inventati (D-089). I conti sono provati in stima-stipendio.spec.js; qui le schermate e i testi.
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');

async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: '2026-11-27T10:00:00+01:00', telefono: true }); await accedi(d.page);
  await d.page.waitForFunction(() => window.Entrate && window.Stip15 && window.Pensione && window.stimaLavoro);
  await dopoAvvio(d.page); return d;
}
// lavoro a orario fisso, paga mensile 1.600 €; facoltativi: contratto scritto, mensilità, buste di agosto-ottobre (resto 25 €)
const LAVORO = (page, x = {}) => page.evaluate(x => {
  const lf = Stip15.nuovoLavoro('fisso'); lf.pagaMese = 'stesso'; lf.id = 'lf'; lf.nome = 'Ufficio Esempio'; lf.dal = '2025-01-01'; lf.paga = { tipo: 'mensile', importo: '1600', divisore: 168 };
  for (const d of [1, 2, 3, 4, 5]) lf.settimana[d] = { da: '09:00', a: '17:00', pausa: '' };
  if (x.contratto) lf.contratto = x.contratto; if (x.mens) lf.mens = x.mens; D().lavori = { lf };
  if (x.buste) { D().buste = {}; for (const m of ['2026-08', '2026-09', '2026-10']) D().buste[`lf|${m}`] = { lid: 'lf', mese: m, lordo: '1600', netto: '1392,18', trattenute: '207,82', updatedAt: 1 }; }
  changed(); }, x);
const apriLavoro = page => page.evaluate(() => { tab = 'pro'; render(); document.querySelector('[data-lav="lf"]').click();
  document.querySelectorAll('#lvModal details').forEach(d => { d.open = true; }); });
const opzioni = page => page.locator('#lvMens option').allTextContents();
const riep = (page, ym) => page.evaluate(ym => { tab = 'rie'; rieMode = 'mese'; cur = ym; render(); }, ym);
const diversiDa = (page, prima) => page.evaluate(prima => { const a = JSON.parse(prima), b = D();
  const vuota = x => x === undefined || (x !== null && typeof x === 'object' && !Array.isArray(x) && !Object.keys(x).length);
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => !(vuota(a[k]) && vuota(b[k])) && JSON.stringify(a[k]) !== JSON.stringify(b[k])); }, prima);

test.describe('24c.21 · «Tredicesima e quattordicesima» nel lavoro', () => {
  test('menu dei contratti di 04 e frasi di 02; Studi professionali a giugno e Farmacie a luglio (tornata 65); vuoto e contratto fuori elenco', async ({ browser }) => {
    const { page, errori } = await telefono(browser); await LAVORO(page); await apriLavoro(page);
    await expect(page.locator('label:has(#lvMens)')).toContainText('Tredicesima e quattordicesima');
    expect(await opzioni(page)).toEqual(['Scegli il contratto', 'Commercio e terziario', 'Turismo e ristorazione', 'Pulizie e multiservizi', 'Trasporto merci e logistica',
      'Vigilanza privata', 'Farmacie private', 'Studi professionali', 'Cooperative sociali', 'Metalmeccanici', 'Credito (banche)', 'Gomma, grafica, calzature', 'Lavoro domestico', 'Pubblico impiego', 'Altro contratto']);
    await expect(page.locator('#lvMens')).toHaveValue('');
    await expect(page.locator('#lvMensNota')).toHaveText('La stima di dicembre non comprende la tredicesima. Scegli il contratto, oppure carica il contratto in «Compila dai documenti».');
    expect((await page.locator('#lvMens').boundingBox()).height).toBeGreaterThanOrEqual(44);
    const frase = async v => { await page.selectOption('#lvMens', v); return page.locator('#lvMensNota').textContent(); };
    expect(await frase('commercio')).toBe('Tredicesima a dicembre; quattordicesima a luglio.'); // 67 (04)
    expect(await frase('studi')).toBe('Tredicesima a dicembre; quattordicesima a giugno.');
    expect(await frase('farmacie')).toBe('Tredicesima a dicembre; quattordicesima a luglio.');
    expect(await frase('logistica')).toBe('Tredicesima a dicembre; quattordicesima a luglio.');
    expect(await frase('coopsociali')).toBe('Tredicesima a dicembre; quattordicesima (metà) a giugno.');
    expect(await frase('metalmeccanici')).toBe('Tredicesima a dicembre; quattordicesima non prevista.');
    await expect(page.locator('#lvMensAuto')).toBeHidden();
    await expect(page.locator('#lvMensAltro')).toBeHidden();
    // contratto scritto ma non nell'elenco, menu vuoto
    await page.selectOption('#lvMens', ''); await page.fill('#lvContratto', 'CCNL Chimico farmaceutico'); await page.locator('#lvContratto').dispatchEvent('change');
    await expect(page.locator('#lvMensNota')).toHaveText('Il contratto che hai caricato non è nell’elenco. Scegli «Altro contratto» e scrivi tu tredicesima e quattordicesima.');
    expect(errori).toEqual([]);
  });

  test('compilato da solo dal contratto letto, «Scelto dal contratto…»; scelta a mano; «Altro contratto» con tre menu; si salva e si riapre; D-117', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    // lavoro di prima, senza il campo, con il contratto già scritto (D-120): il menu si propone, il dato si salva solo con «Salva»
    await LAVORO(page, { contratto: 'CCNL TERZIARIO DISTRIBUZIONE E SERVIZI' });
    const prima = await page.evaluate(() => JSON.stringify(D()));
    await apriLavoro(page);
    await expect(page.locator('#lvMens')).toHaveValue('commercio');
    await expect(page.locator('#lvMensAuto')).toHaveText('Scelto dal contratto che hai caricato. Puoi cambiarlo.');
    await expect(page.locator('#lvMensAuto')).toBeVisible();
    await page.click('#lvClose');
    expect(await diversiDa(page, prima)).toEqual([]); // chiudendo senza salvare niente cambia
    await apriLavoro(page); await page.click('#lvSave'); await expect(page.locator('#lvModal')).toBeHidden();
    expect(await page.evaluate(() => D().lavori.lf.mens)).toEqual({ c: 'commercio', auto: true, t13: '', t14: '', m14: '' });
    // riaperto: resta «Scelto dal contratto»; scelto a mano la riga sparisce
    await apriLavoro(page);
    await expect(page.locator('#lvMensAuto')).toBeVisible();
    await page.selectOption('#lvMens', 'turismo');
    await expect(page.locator('#lvMensAuto')).toBeHidden();
    // il contratto letto dopo non cambia una scelta fatta a mano
    await page.fill('#lvContratto', 'CCNL Metalmeccanici industria'); await page.locator('#lvContratto').dispatchEvent('change');
    await expect(page.locator('#lvMens')).toHaveValue('turismo');
    // «Altro contratto»: tre menu con etichetta, il mese solo con «Prevista»
    await page.selectOption('#lvMens', 'altro');
    await expect(page.locator('#lvMensAltro')).toBeVisible();
    await expect(page.locator('#lvMensNota')).toBeHidden();
    await expect(page.locator('#lvMensMeseBox')).toBeHidden();
    await expect(page.locator('#lvMensAltro')).toContainText('La tredicesima si vede nella busta di dicembre, la quattordicesima in quella del mese in cui la ricevi.');
    await expect(page.locator('#lvMensAltro')).toContainText('Se la tredicesima te la paga la Cassa Edile (edilizia, operai), scegli «Non prevista»: non è nella busta.');
    expect(await page.locator('#lvMens13 option').allTextContents()).toEqual(['Scegli', 'Prevista, a dicembre', 'Non prevista']);
    expect(await page.locator('#lvMens14 option').allTextContents()).toEqual(['Scegli', 'Non prevista', 'Prevista']);
    await page.selectOption('#lvMens13', 'si'); await page.selectOption('#lvMens14', 'si');
    await expect(page.locator('#lvMensMeseBox')).toBeVisible();
    expect(await page.locator('#lvMensMese option').count()).toBe(13);
    await page.selectOption('#lvMensMese', '9');
    for (const s of ['#lvMens13', '#lvMens14', '#lvMensMese']) expect((await page.locator(s).boundingBox()).height).toBeGreaterThanOrEqual(44);
    await page.click('#lvSave'); await expect(page.locator('#lvModal')).toBeHidden();
    expect(await page.evaluate(() => D().lavori.lf.mens)).toEqual({ c: 'altro', auto: false, t13: 'si', t14: 'si', m14: '9' });
    await apriLavoro(page);
    await expect(page.locator('#lvMens')).toHaveValue('altro'); await expect(page.locator('#lvMensMese')).toHaveValue('9');
    // a settembre la quattordicesima intera, a dicembre la tredicesima
    expect(await page.evaluate(() => [stimaLavoro(D().lavori.lf, '2027-09').mensilita.map(m => m.tipo), stimaLavoro(D().lavori.lf, '2026-12').mensilita.map(m => m.tipo)])).toEqual([['14'], ['13']]);
    expect(errori).toEqual([]);
  });

  test('D-117: lavoro di prima senza contratto: aperto e salvato non prende la tredicesima; dicembre senza mensilità; dati da Drive sbagliati non fermano niente', async ({ browser }) => {
    const { page, errori } = await telefono(browser); await LAVORO(page, { buste: true });
    await apriLavoro(page); await page.click('#lvSave'); await expect(page.locator('#lvModal')).toBeHidden();
    expect(await page.evaluate(() => 'mens' in D().lavori.lf)).toBe(false);
    expect(await page.evaluate(() => stimaLavoro(D().lavori.lf, '2026-12').mensilita)).toEqual([]);
    await page.evaluate(() => { D().lavori.lf.mens = { c: '<img src=x onerror=alert(1)>', t14: 'si', m14: '99' }; changed(); });
    await apriLavoro(page);
    await expect(page.locator('#lvMens')).toHaveValue('');
    await riep(page, '2026-12');
    await expect(page.locator('#heroDet [data-vai="dlav"] .nota')).toHaveText('stipendio previsto');
    expect(errori).toEqual([]);
  });
});

test.describe('24c.21 · stipendio previsto nella pagina del lavoro e nel Riepilogo', () => {
  test('dicembre con la tredicesima: casella «previsto + tredicesima» con il suo aria-label, pagina del lavoro con le righe di 02; soldi rimanenti a 0', async ({ browser }) => {
    const { page, errori } = await telefono(browser); await LAVORO(page, { buste: true, mens: { c: 'metalmeccanici' } });
    const prima = await page.evaluate(() => JSON.stringify(D()));
    const st = await page.evaluate(() => stimaLavoro(D().lavori.lf, '2026-12'));
    expect([st.netto, st.mensilita[0].netto, st.totale]).toEqual([1392.18, 1188.52, 2580.7]); // SP-A, nell'app
    await riep(page, '2026-12');
    const cas = page.locator('#heroDet [data-vai="dlav"]');
    await expect(cas.locator('b')).toHaveText('2.580,70 €');
    await expect(cas.locator('.nota')).toHaveText('previsto + tredicesima');
    await expect(cas).toHaveAttribute('aria-label', 'Lavoro dipendente, dicembre 2026: 2.580,70 €, stipendio previsto, con la tredicesima. Apri il lavoro.');
    await expect(page.locator('#rieTot .hero .rim > b')).toHaveText('0,00 €');
    expect(await page.evaluate(() => [contiMese('2026-12').entrate, contiMese('2026-12').lav.v])).toEqual([0, 0]);
    // novembre (con le buste, senza mensilità): «stipendio previsto» solo nei mesi futuri; il mese di oggi resta «in arrivo»
    await riep(page, '2026-11');
    await expect(cas.locator('.nota')).toHaveText(/^[\d.]+,\d{2} € in arrivo$/) /* 24c.52 · punto 2: con la cifra attesa */;
    await riep(page, '2027-01');
    await expect(cas.locator('.nota')).toHaveText('stipendio previsto');
    await expect(cas).toHaveAttribute('aria-label', 'Lavoro dipendente, gennaio 2027: 1.392,18 €, stipendio previsto. Apri il lavoro.');
    // pagina del lavoro di dicembre
    await page.evaluate(() => { cur = '2026-12'; vaiA('dlav'); document.querySelectorAll('#rieLav details').forEach(d => { d.open = true; }); });
    const card = page.locator('#rieLav details.lavcard');
    await expect(card.locator('summary .sum')).toHaveText('2.580,70 €');
    await expect(card).toContainText('Stipendio previsto2.580,70 €');
    const righe = await card.locator('p.muted.sm').allTextContents();
    for (const r of ['Comprende la tredicesima (1.188,52 €).', 'Stima basata su 3 buste: contributi e tasse come nelle ultime buste.',
      'Il conguaglio di fine anno non è nella stima: per calcolarlo serve una busta di settembre, ottobre o novembre con le tasse trattenute. Carica la più recente.', 'È una stima: lo stipendio vero è quello della busta.'])
      expect(righe).toContain(r);
    expect(righe.filter(r => r.startsWith('Trattenute '))).toEqual([]); // la percentuale dell'ultima busta non c'è più
    expect(await diversiDa(page, prima)).toEqual([]);
    expect(errori).toEqual([]);
  });

  test('quattordicesima: «previsto + mensilità» e «Comprende la quattordicesima»; cooperative sociali «metà mensilità»; senza buste «previsto · senza buste» e la frase di 02', async ({ browser }) => {
    const { page, errori } = await telefono(browser); await LAVORO(page, { buste: true, mens: { c: 'commercio' } });
    await riep(page, '2027-07'); // 67: Commercio a luglio (04)
    const cas = page.locator('#heroDet [data-vai="dlav"]');
    await expect(cas.locator('.nota')).toHaveText('previsto + mensilità');
    await expect(cas).toHaveAttribute('aria-label', /stipendio previsto, con la quattordicesima\. Apri il lavoro\.$/);
    const st = await page.evaluate(() => stimaLavoro(D().lavori.lf, '2027-07'));
    expect(st.mensilita.map(m => [m.tipo, m.lordo])).toEqual([['14', 1600]]);
    await page.evaluate(() => { vaiA('dlav'); document.querySelectorAll('#rieLav details').forEach(d => { d.open = true; }); });
    await expect(page.locator('#rieLav details.lavcard')).toContainText(`Comprende la quattordicesima (${await page.evaluate(v => eur(v), st.mensilita[0].netto)}).`);
    await page.evaluate(() => { D().lavori.lf.mens = { c: 'coopsociali' }; changed(); cur = '2027-06'; vaiA('dlav'); document.querySelectorAll('#rieLav details').forEach(d => { d.open = true; }); });
    await expect(page.locator('#rieLav details.lavcard')).toContainText('Comprende la quattordicesima, metà mensilità (');
    // senza buste
    await page.evaluate(() => { D().buste = {}; D().lavori.lf.mens = { c: 'metalmeccanici' }; changed(); });
    await riep(page, '2027-01');
    await expect(cas.locator('.nota')).toHaveText('previsto · senza buste');
    await expect(cas).toHaveAttribute('aria-label', 'Lavoro dipendente, gennaio 2027: 1.417,18 €, stipendio previsto, stimato senza buste, con le regole generali. Apri il lavoro.');
    await page.evaluate(() => { vaiA('dlav'); document.querySelectorAll('#rieLav details').forEach(d => { d.open = true; }); });
    await expect(page.locator('#rieLav details.lavcard')).toContainText('Stima senza buste: contributi e tasse calcolati con le regole generali, senza le addizionali di Regione e Comune. Carica una busta paga per un numero più preciso.');
    // oltre i 12 mesi da oggi la casella non c'è (R-SP-9)
    await riep(page, '2027-12');
    await expect(cas).toHaveCount(0);
    expect(errori).toEqual([]);
  });

  test('turni a paga oraria: gennaio senza turni «previsto · dalla media» con la frase; con la busta del mese vince la busta e nessuna riga della stima', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => { const l = Stip15.nuovoLavoro('turni'); l.pagaMese = 'stesso'; l.id = 'lt'; l.nome = 'Reparto Esempio'; l.dal = '2025-01-01'; l.paga = { tipo: 'oraria', importo: '10', divisore: 168 };
      const tipo = l.tipi.find(t => t.nome === 'Mattina').id; D().lavori = { lt: l }; D().turni = {};
      for (const g of ['2026-10-05', '2026-10-06', '2026-11-03', '2026-11-04', '2026-12-01', '2026-12-02']) { const id = uid(); D().turni[id] = { id, lid: 'lt', data: g, tipo, da: '', a: '', pausa: '', ore: '', nota: '', updatedAt: 1 }; }
      D().buste = { 'lt|2026-10': { lid: 'lt', mese: '2026-10', lordo: '160', netto: '150,00', updatedAt: 1 } }; changed(); });
    await riep(page, '2027-01');
    const cas = page.locator('#heroDet [data-vai="dlav"]');
    await expect(cas.locator('.nota')).toHaveText('previsto · dalla media');
    await expect(cas).toHaveAttribute('aria-label', /stipendio previsto, stimato dalla media dei mesi con turni\. Apri il lavoro\.$/);
    await page.evaluate(() => { vaiA('dlav'); document.querySelectorAll('#rieLav details').forEach(d => { d.open = true; }); });
    await expect(page.locator('#rieLav details.lavcard')).toContainText('Nessun turno segnato in gennaio 2027: la stima usa la media dei mesi con turni.');
    await expect(page.locator('#rieLav details.lavcard')).toContainText('Stima basata su 1 busta.');
    // ottobre ha la busta: la pagina mostra la busta e niente righe della stima
    await page.evaluate(() => { cur = '2026-10'; vaiA('dlav'); document.querySelectorAll('#rieLav details').forEach(d => { d.open = true; }); });
    await expect(page.locator('#rieLav details.lavcard')).toContainText('Busta paganetto 150,00 €');
    await expect(page.locator('#rieLav details.lavcard')).not.toContainText('Stipendio previsto');
    expect(await page.evaluate(() => Entrate.voce('lav|lt|2026-10').pr)).toEqual({ imp: 150, fonte: 'busta' }); // SP-J
    // mese passato senza turni: nessuna stima nuova («In arrivo» come prima)
    expect(await page.evaluate(() => Entrate.voce('lav|lt|2026-09').pr)).toEqual({ imp: null, fonte: null });
    expect(errori).toEqual([]);
  });

  test('24c.21b · D-195: paga mensile con le notti, gennaio senza turni «previsto · dalla media» e la frase; un solo mese con turni «previsto · dal contratto»', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => { const l = Stip15.nuovoLavoro('turni'); l.pagaMese = 'stesso'; l.id = 'lm'; l.nome = 'Reparto Mensile'; l.dal = '2025-01-01'; l.paga = { tipo: 'mensile', importo: '1500', divisore: 168 };
      l.magg = Object.assign({}, l.magg, { nott: '20' }); delete l.mens;
      const tipo = l.tipi.find(t => t.nome === 'Notte').id; D().lavori = { lm: l }; D().turni = {};
      for (const g of ['2026-10-05', '2026-10-06', '2026-10-07', '2026-11-03', '2026-11-04']) { const id = uid(); D().turni[id] = { id, lid: 'lm', data: g, tipo, da: '', a: '', pausa: '', ore: '', nota: '', updatedAt: 1 }; }
      D().buste = { 'lm|2026-10': { lid: 'lm', mese: '2026-10', lordo: '1.550,00', netto: '1.300,00', updatedAt: 1 } }; changed(); });
    const S = await page.evaluate(() => stimaLavoro(D().lavori.lm, '2027-01'));
    expect(S.base).toBe('media'); expect(S.lordo).toBeGreaterThan(1500);
    await riep(page, '2027-01');
    const cas = page.locator('#heroDet [data-vai="dlav"]');
    await expect(cas.locator('.nota')).toHaveText('previsto · dalla media');
    await page.evaluate(() => { vaiA('dlav'); document.querySelectorAll('#rieLav details').forEach(d => { d.open = true; }); });
    await expect(page.locator('#rieLav details.lavcard')).toContainText('Nessun turno segnato in gennaio 2027: la stima usa la media dei mesi con turni.');
    // un solo mese con turni: il contratto
    await page.evaluate(() => { for (const [id, t] of Object.entries(D().turni)) if (t.data.startsWith('2026-11')) D().turni[id] = { deleted: true, updatedAt: 2 }; changed(); });
    const S2 = await page.evaluate(() => stimaLavoro(D().lavori.lm, '2027-01'));
    expect(S2).toMatchObject({ base: 'contratto', lordo: 1500 });
    await riep(page, '2027-01');
    await expect(page.locator('#heroDet [data-vai="dlav"] .nota')).toHaveText('previsto · dal contratto');
    expect(errori).toEqual([]);
  });
});

test.describe('24c.21 · Termini e privacy (03), firma', () => {
  test('pagina termini.html come privacy.html, link Privacy · Termini · Licenze, riga del benvenuto, nella copia per l\'uso senza rete', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const leggi = f => page.evaluate(f => fetch(f).then(r => r.text()), f);
    const t = await leggi('termini.html'), p = await leggi('privacy.html');
    const meta = h => h.match(/<meta http-equiv="Content-Security-Policy" content="[^"]+">/)[0];
    expect(meta(t)).toBe(meta(p));
    expect(t).toContain('<meta name="color-scheme" content="light dark">');
    expect(t).toContain('<title>Soldirini – Termini</title>');
    expect(t).toContain('<i>Aggiornati il 28 novembre 2026 (versione 24c.21)</i>');
    for (const h of ['1. Chi offre l’app', '2. Cosa fa l’app', '3. Stime, non consulenza', '4. Responsabilità', '5. Età minima', '6. I tuoi dati e il tuo account Google',
      '7. Uso corretto', '8. Servizi di altri', '9. Programmi di altri e licenze', '10. Modifiche', '11. Legge e contatti']) expect(t).toContain(`<h2>${h}</h2>`);
    expect(t).toContain('Ti consigliamo di salvare ogni tanto una copia da Impostazioni → Dati e copie di sicurezza → Copia di sicurezza.');
    expect(t.split('<body>')[1]).not.toMatch(/\{[^}]+\}/); // nessun segnaposto rimasto
    expect(t).toContain('<a href="./">← Torna a Soldirini</a>');
    // informativa: sezioni nuove nel posto giusto, versione
    expect(p).toMatch(/\(versione (24c\.(2[1-9]|3\d|4\d)|2[6-9]|[345]\d|6\d\.\d)\)/); // 24c.22: la versione cambia con i rilasci che toccano l'informativa
    const i = s => p.indexOf(`<h2>${s}</h2>`);
    expect(i('Dove restano i dati')).toBeLessThan(i('Cookie e memoria del dispositivo'));
    expect(i('Cookie e memoria del dispositivo')).toBeLessThan(i('Accesso a Google'));
    expect(i('Età minima')).toBeLessThan(i('Perché questi trattamenti sono leciti'));
    expect(p).toContain('<b>Soldirini non usa cookie</b>');
    expect(p).toContain('Vedi anche i <a href="termini.html">Termini e condizioni</a>.');
    expect(p).toContain('<b>Tutti i tuoi dati.</b> Puoi cancellare tutto quando vuoi.');
    // Impostazioni: Privacy · Termini · Licenze
    await page.evaluate(() => { tab = 'pro'; render(); });
    expect(await page.locator('#appVer nav.lnk a').allTextContents()).toEqual(['Privacy', 'Termini', 'Licenze']);
    expect(await page.locator('#appVer nav.lnk a').evaluateAll(a => a.map(x => x.getAttribute('href')))).toEqual(['privacy.html', 'termini.html', 'licenze/']);
    // primo avvio: 62 (03 PA-3) la frase dei Termini di «Ho già una copia dei dati» (quella della pagina 3 la prova v25)
    const w = page.locator('#paHoModal p.paho-acc');
    await expect(w).toHaveText('Toccando «Accetto e continua» accetti i Termini e dichiari di aver letto l’informativa. Hai almeno 14 anni, oppure un genitore è d’accordo.');
    await expect(w.locator('a[href="termini.html"]')).toHaveAttribute('aria-label', 'Apri i Termini di Soldirini');
    await expect(w.locator('a[href="privacy.html"]')).toHaveAttribute('aria-label', 'Apri l’informativa sulla privacy');
    await page.evaluate(() => { document.getElementById('paHoModal').hidden = false; document.getElementById('paHo2').hidden = false; });
    for (const l of await w.locator('a').all()) expect((await l.boundingBox()).height).toBeGreaterThanOrEqual(44); // tocco da 44 px (.lnkfr)
    await page.evaluate(() => { document.getElementById('paHoModal').hidden = true; });
    // copia per l'uso senza rete e versione
    const sw = await leggi('sw.js');
    expect(sw).toContain("'privacy.html', 'termini.html',");
    expect(sw).toContain("const VERSIONE = 'soldirini-67-2';");
    expect(await page.evaluate(() => APP_VERSIONE)).toBe('67.2');
    // la pagina si apre e si legge nei due temi
    for (const tema of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: tema });
      await page.goto(page.url().replace(/[^/]*$/, 'termini.html'));
      await expect(page.locator('h1')).toHaveText('Soldirini – Termini e condizioni d’uso');
    }
    expect(errori).toEqual([]);
  });

  test('plus.js: la firma si aggiunge in Impostazioni → Account → La tua firma', async ({ browser }) => {
    const { page } = await telefono(browser);
    const js = await page.evaluate(() => fetch('plus.js').then(r => r.text()));
    expect(js).toContain('Aggiungi la tua firma in Impostazioni → Account → La tua firma.');
    expect(js).not.toContain('Progetti → I tuoi dati');
  });
});
