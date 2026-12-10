// 24c.36 · TFR di fine contratto nell'app (D-222 parte 4, D-227 n. 12-15, 19): pagina del lavoro, Riepilogo, «In arrivo», menu del TFR
// a tre voci, frase dei nuovi assunti, colf, lettura del sì/no dalla busta (03 t80 T2), dati e informativa (T1, T4-T7, 03 t81 parte E).
// Testi di consegne/02-testi-tfr-fine-contratto.md. Solo dati inventati (D-089). Orologio fisso: lunedì 16 novembre 2026.
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');
const { creaAlapagwin, leggiAlapagwin } = require('./helpers/busta-alapagwin');

const OGGI = '2026-11-16T10:00:00+01:00';
async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, telefono: true });
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && Archivio.avviata); await dopoAvvio(d.page); return d;
}
const SETT = '{"1":{"da":"09:00","a":"17:00","pausa":""},"2":{"da":"09:00","a":"17:00","pausa":""},"3":{"da":"09:00","a":"17:00","pausa":""},"4":{"da":"09:00","a":"17:00","pausa":""},"5":{"da":"09:00","a":"17:00","pausa":""}}';
// contratto a termine 2026 a orario fisso, 1.500 € al mese con la 13ª, TFR «Alla fine del contratto» (caso F1 di 04)
async function lavoro(page, x = {}) {
  await page.evaluate(([x, sett]) => { const l = Stip15.nuovoLavoro('fisso'); l.pagaMese = 'stesso'; l.id = 'lt'; l.nome = 'Lavoro Esempio'; l.paga = { tipo: 'mensile', importo: '1500', divisore: 168 };
    l.dal = '2026-01-01'; l.al = '2026-12-31'; l.settimana = JSON.parse(sett); l.mens = { c: 'altro', t13: 'si', t14: 'no', m14: '' }; l.tfrPaga = 'fine';
    Object.assign(l, x); D().lavori = { lt: l }; D().turni = {}; D().buste = {}; changed(); tab = 'pro'; render(); }, [x, SETT]);
}
const apriLav = async page => { await page.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); tab = 'pro'; render(); document.querySelector('[data-lav="lt"]').click(); });
  await page.locator('#lvModal details.fold > summary', { hasText: '📋 Netto e contratto' }).click(); };
const salva = async page => { await page.click('#lvSave'); await expect(page.locator('#lvModal')).toBeHidden(); };
const scheda = async (page, ym) => { await page.evaluate(ym => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); document.body.classList.remove('noscroll'); cur = ym; rieMode = 'mese'; tab = 'rie'; render(); vaiA('dlav');
  document.querySelectorAll('#rieLav details.lavcard').forEach(d => { d.open = true; }); }, ym); return page.locator('#rieLav details.lavcard'); };
const riep = (page, ym) => page.evaluate(ym => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); tab = 'rie'; rieMode = 'mese'; cur = ym; render(); }, ym);
const metti = (page, id, v) => page.evaluate(([id, v]) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, [id, v]);
const casella = page => page.locator('#heroDet [data-vai="dlav"]');

test.describe('24c.36 · pagina del lavoro nel mese dopo «Al» (02 §1.1, §1.2, §1.4)', () => {
  test('F1: gennaio 2027 «TFR di fine contratto · 1.037,14 € · stima», frase, dettaglio chiuso con le righe; dicembre con la frase T10; febbraio niente', async ({ browser }) => {
    const { page, errori } = await telefono(browser); await lavoro(page);
    const c = await scheda(page, '2027-01');
    const riga = c.locator('[data-tfrfine]');
    await expect(riga).toHaveText('TFR di fine contratto stima1.037,14 €'); await expect(riga.locator('.stima')).toHaveText('stima');
    await expect(c).toContainText('È la liquidazione del contratto finito a dicembre 2026. Quando carichi la busta che la contiene, vale la busta.');
    await expect(c).not.toContainText('Giorni lavorati'); await expect(c).not.toContainText('Lordo stimato'); await expect(c).not.toContainText('NaN');
    const det = c.locator('details[data-tfrdet]');
    expect(await det.evaluate(d => d.open)).toBe(false); await expect(det.locator('summary')).toHaveText('Vedi come è calcolato');
    expect((await det.locator('summary').boundingBox()).height).toBeGreaterThanOrEqual(24);
    await det.locator('summary').click();
    await expect(det.locator('.kv')).toHaveText(['Contrattodal 01/01/2026 al 31/12/2026 · 12 mesi', 'TFR maturato, prima delle tasse1.346,94 €', 'Tasse sul TFR− 309,80 €', 'TFR che ricevi, stima1.037,14 €']);
    await expect(det.locator('p')).toHaveText(['Le tasse sul TFR sono separate dallo stipendio: non cambiano il conguaglio né le altre trattenute.',
      'Ogni anno il TFR cresce dell’1,5% più tre quarti dell’inflazione. Con il contratto di meno di un anno non cresce.', // 24c.50 · M5 (02 T99-37, T99-34)
      'Dopo qualche anno l’Agenzia delle Entrate ricalcola la tassa sul TFR: può chiederti una piccola differenza o rimborsarla.']);
    await expect(c.locator('[data-bpnew]')).toHaveText('Carica busta paga');
    // si ridisegna chiuso (D-010)
    const c2 = await scheda(page, '2027-01'); expect(await c2.locator('details[data-tfrdet]').evaluate(d => d.open)).toBe(false);
    const d = await scheda(page, '2026-12');
    await expect(d).toContainText('Il TFR di fine contratto è stimato a gennaio 2027. Se è già in questa busta, quando la carichi vale la busta.');
    await expect(d).not.toContainText('Nell’ultima busta può esserci anche il TFR');
    const f = await scheda(page, '2027-02'); await expect(f).not.toContainText('TFR');
    // T1: niente di salvato
    expect(await page.evaluate(() => JSON.stringify(D()))).not.toMatch(/1037\.14|1346\.94|309\.8|tfrFine/);
    expect(errori).toEqual([]);
  });
  test('«Al» e il mese dopo nello stesso anno: il mese senza l\'anno (Al 30/09 → ottobre)', async ({ browser }) => {
    const { page } = await telefono(browser); await lavoro(page, { al: '2026-09-30' });
    const c = await scheda(page, '2026-10');
    await expect(c).toContainText('È la liquidazione del contratto finito a settembre. Quando carichi la busta che la contiene, vale la busta.');
    const s = await scheda(page, '2026-09');
    await expect(s).toContainText('Il TFR di fine contratto è stimato a ottobre. Se è già in questa busta, quando la carichi vale la busta.');
  });
  test('busta del mese dopo «Al» senza il TFR: resta la stima con la frase T13; con il TFR dentro: «Il TFR di fine contratto è in questa busta.» e nessuna stima', async ({ browser }) => {
    const { page } = await telefono(browser); await lavoro(page);
    await page.evaluate(() => { D().buste['lt|2027-01'] = { lid: 'lt', mese: '2027-01', lordo: '200', netto: '160', updatedAt: 1 }; changed(); });
    let c = await scheda(page, '2027-01');
    await expect(c).toContainText('La busta di gennaio non contiene il TFR di fine contratto: resta la stima.');
    await expect(c.locator('[data-tfrfine] b')).toHaveText('1.037,14 €');
    expect(await page.evaluate(() => Entrate.voce('lav|lt|2027-01').pr.imp)).toBe(1197.14); // 160 della busta + 1.037,14 di stima
    await page.evaluate(() => { D().buste['lt|2027-01'].tfrFine = 1; changed(); });
    c = await scheda(page, '2027-01');
    await expect(c).toContainText('Il TFR di fine contratto è in questa busta.'); await expect(c.locator('[data-tfrfine]')).toHaveCount(0);
    expect(await page.evaluate(() => Entrate.voce('lav|lt|2027-01').pr.imp)).toBe(160);
  });
  test('busta del mese di «Al» con il riquadro «TOTALE T.F.R.» vuoto (forma della busta vera): la stima c\'è', async ({ browser }) => {
    const { page } = await telefono(browser); await lavoro(page);
    await page.evaluate(() => { D().buste['lt|2026-12'] = { lid: 'lt', mese: '2026-12', lordo: '3000', netto: '2350', tfrTot: '', tfrMese: '', updatedAt: 1 }; changed(); });
    const c = await scheda(page, '2027-01'); await expect(c.locator('[data-tfrfine] b')).toHaveText('1.037,14 €');
  });
});

test.describe('24c.36 · Riepilogo e «In arrivo» (02 §1.3, T8, T9)', () => {
  test('mese futuro: casella «TFR · stima» con l\'aria-label di 02; i soldi rimanenti non cambiano', async ({ browser }) => {
    const { page, errori } = await telefono(browser); await lavoro(page);
    await riep(page, '2027-01');
    await expect(casella(page).locator('b')).toHaveText('1.037,14 €'); await expect(casella(page).locator('.nota')).toHaveText('TFR · stima');
    await expect(casella(page)).toHaveAttribute('aria-label', 'Lavoro Esempio, gennaio 2027: TFR di fine contratto, 1.037,14 €, stimato. Apri il lavoro.');
    expect(await page.evaluate(() => contiMese('2027-01').rimanenti)).toBe(0);
    // a dicembre resta lo stipendio previsto
    await riep(page, '2026-12'); await expect(casella(page).locator('.nota')).not.toHaveText(/TFR/);
    expect(errori).toEqual([]);
  });
  test('mese di oggi (Al 31/10 → novembre): «TFR in arrivo» a 0,00 €, voce «TFR di fine contratto» in «In arrivo»', async ({ browser }) => {
    const { page } = await telefono(browser); await lavoro(page, { dal: '2026-03-01', al: '2026-10-31' });
    await riep(page, '2026-11');
    await expect(casella(page).locator('b')).toHaveText('0,00 €'); await expect(casella(page).locator('.nota')).toHaveText('TFR in arrivo');
    const v = await page.evaluate(() => { const v = Entrate.voce('lav|lt|2026-11'); return { t: v.titolo, f: v.pr.fonte, imp: v.pr.imp }; });
    expect(v.t).toBe('TFR di fine contratto'); expect(v.f).toBe('stima'); expect(v.imp).toBeGreaterThan(0);
    await page.evaluate(() => vaiA('dlav')); await expect(page.locator('#lavIn')).toContainText('TFR di fine contratto');
  });
});

test.describe('24c.36 · menu «Come ti pagano il TFR?» (02 §1.5, §3.1; D-227 n. 12 e 19)', () => {
  test('tre voci; con «Al» la frase dice il mese; «Al fondo pensione»: frase, salvato, nessuna stima; valore strano = «Alla fine del contratto»', async ({ browser }) => {
    const { page, errori } = await telefono(browser); await lavoro(page);
    await apriLav(page);
    expect(await page.locator('#lvTfr option').allTextContents()).toEqual(['Alla fine del contratto', 'Ogni mese in busta', 'Al fondo pensione']);
    await expect(page.locator('#lvTfrNota')).toHaveText('Il TFR non è nella stima dei mesi: lo trovi stimato a gennaio 2027, dopo la fine del contratto.');
    await metti(page, 'lvAl', ''); await expect(page.locator('#lvTfrNota')).toHaveText('Il TFR non è nella stima dei mesi. Lo ricevi alla fine del contratto.');
    await metti(page, 'lvAl', '2026-10-15'); await expect(page.locator('#lvTfrNota')).toHaveText('Il TFR non è nella stima dei mesi: lo trovi stimato a novembre 2026, dopo la fine del contratto.');
    await page.selectOption('#lvTfr', 'fondo');
    await expect(page.locator('#lvTfrNota')).toHaveText('Il TFR va al tuo fondo pensione: non arriva sul conto, quindi non è nella stima.');
    await salva(page);
    expect(await page.evaluate(() => D().lavori.lt.tfrPaga)).toBe('fondo');
    expect(await page.evaluate(() => stimaLavoro(D().lavori.lt, '2026-11'))).toBeNull();
    const c = await scheda(page, '2026-10'); await expect(c).not.toContainText('TFR');
    await page.evaluate(() => { D().lavori.lt.tfrPaga = '<b>x</b>'; changed(); }); await apriLav(page);
    await expect(page.locator('#lvTfr')).toHaveValue('fine');
    expect(errori).toEqual([]);
  });
  test('nuovi assunti: con «Dal» dopo il 30/06/2026 la frase dell\'adesione automatica; prima no; con «Al fondo pensione» no', async ({ browser }) => {
    const { page } = await telefono(browser); await lavoro(page, { dal: '2026-09-01', al: '2027-08-31' });
    await apriLav(page);
    const nuovi = page.locator('#lvTfrNuovi');
    await expect(nuovi).toBeVisible(); await expect(nuovi).toHaveText('Se non hai scelto niente entro 60 giorni, il tuo TFR va al fondo pensione: in quel caso scegli «Al fondo pensione».');
    await expect(page.locator('#lvTfr')).toHaveAttribute('aria-describedby', 'lvTfrNota lvTfrNuovi');
    await expect(page.locator('#lvTfr')).toHaveValue('fine'); // la partenza resta «Alla fine del contratto»
    await metti(page, 'lvDal', '2026-06-30'); await expect(nuovi).toBeHidden();
    await metti(page, 'lvDal', '2026-07-01'); await expect(nuovi).toBeVisible();
    await page.selectOption('#lvTfr', 'fondo'); await expect(nuovi).toBeHidden();
  });
});

test.describe('24c.36 · lavoro domestico (D-227 n. 13, 02 §3.2)', () => {
  test('colf: il TFR prima delle tasse con la frase dell\'Agenzia; nel dettaglio niente «Tasse sul TFR»', async ({ browser }) => {
    const { page } = await telefono(browser); await lavoro(page, { tipoRapporto: 'dom', paga: { tipo: 'mensile', importo: '860', divisore: 168 } });
    const c = await scheda(page, '2027-01');
    await expect(c.locator('[data-tfrfine] b')).toHaveText('772,25 €');
    await expect(c).toContainText('Le tasse su questa somma le chiede dopo l’Agenzia delle Entrate. Quando carichi la busta che la contiene, vale la busta.');
    await c.locator('details[data-tfrdet] summary').click();
    await expect(c.locator('details[data-tfrdet] .kv')).toHaveText(['Contrattodal 01/01/2026 al 31/12/2026 · 12 mesi', 'TFR che ricevi, stima772,25 €']);
    await expect(c.locator('details[data-tfrdet] p')).toHaveText(['Ogni anno il TFR cresce dell’1,5% più tre quarti dell’inflazione. Con il contratto di meno di un anno non cresce.']); // 24c.50 · M5
  });
  test('Collaborazione con «Al»: nessun TFR (F12)', async ({ browser }) => {
    const { page } = await telefono(browser); await lavoro(page, { tipoRapporto: 'cococo' });
    const c = await scheda(page, '2027-01'); await expect(c).not.toContainText('TFR');
  });
});

test.describe('24c.36 · busta: sì/no del TFR di fine rapporto (03 t80 T2, D-227 n. 15)', () => {
  test('forma vera dell\'ultima busta: «TOTALE T.F.R.» e righe di fine rapporto vuoti → nessun TFR, nessun dubbio', async ({ browser }) => {
    const { page } = await telefono(browser);
    const r = await leggiAlapagwin(page, { fine: true, tfr: '' });
    expect(r.tfrFine).toBe(false); expect(r.tfrTot).toBeNull(); expect(r.tfrMese).toBeNull();
    expect(r.nonLetti).not.toContain('tfrTot'); expect(r.nonLetti).not.toContain('tfrMese');
  });
  test('«I.F.N. FINE RAPPORTO» o «IMPOSTA IND. F. RAPP.» pieni → sì; salvato solo il sì, mai gli importi; la stima sparisce', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    expect((await leggiAlapagwin(page, { fine: true, ifnFine: '1.346,94', parteSogg: '1.346,94', aliqFine: '23,00', impFine: '309,80' })).tfrFine).toBe(true);
    expect((await leggiAlapagwin(page, { fine: true, impFine: '309,80' })).tfrFine).toBe(true);
    // caricata dalla finestra della busta, nel mese dopo «Al» (gennaio 2027)
    await lavoro(page);
    const b64 = await creaAlapagwin(page, { periodo: 'GENNAIO 2027', fine: true, ifnFine: '1.346,94', parteSogg: '1.346,94', aliqFine: '23,00', impFine: '309,80', tfr: '' });
    await page.evaluate(() => Stip15.apriBusta('lt', '2027-01'));
    await page.setInputFiles('#bpFile', { name: 'busta-gennaio.pdf', mimeType: 'application/pdf', buffer: Buffer.from(b64, 'base64') });
    await expect(page.locator('#bpStep2')).toBeVisible();
    await page.click('#bpSave'); await page.waitForFunction(() => D().buste['lt|2027-01']);
    const b = await page.evaluate(() => D().buste['lt|2027-01']);
    expect(b.tfrFine).toBe(1);
    expect(JSON.stringify(b)).not.toMatch(/1346\.94|309\.8|1\.346|309,80|FINE RAPP|I\.F\.N/);
    expect(await page.evaluate(() => stimaLavoro(D().lavori.lt, '2027-01'))).toBeNull();
    const c = await scheda(page, '2027-01'); await expect(c).toContainText('Il TFR di fine contratto è in questa busta.');
    expect(errori).toEqual([]);
  });
});

test.describe('24c.36 · fuori dall\'app (03 t80 T5) e informativa (03 t81 parte E)', () => {
  test('il TFR stimato non va in Google Calendar', async ({ browser }) => {
    const { page } = await telefono(browser); await lavoro(page, { dal: '2026-03-01', al: '2026-10-31' });
    const ev = await page.evaluate(() => { D().gcal = { cfg: { attivo: true, dal: '2026-11-01' } }; return JSON.stringify(Object.values(GCal.desiderati())); });
    expect(ev).not.toMatch(/TFR|liquidazione|fine contratto/i);
  });
  test('informativa: la riga del sì/no del TFR dopo quella della quattordicesima; data e versione', async ({ browser }) => {
    const { page } = await telefono(browser);
    const t = await page.evaluate(async () => (await (await fetch('privacy.html')).text()));
    const q = t.indexOf("<li>se nella busta c'è la quattordicesima"), r = t.indexOf("<li>se nella busta c'è il TFR di fine rapporto: solo un sì o un no, non l'importo, per non contarlo due volte con la stima.</li>");
    expect(q).toBeGreaterThan(0); expect(r).toBeGreaterThan(q);
    expect(t).toContain('<i>Aggiornata il 10 dicembre 2026 (versione 24c.57)</i>');
  });
});
