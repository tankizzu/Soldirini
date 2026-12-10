// 24c.23 · informativa definitiva di 03 (t70 §1.1-1.2, con il TFR del mese), controllo di P1 con la paga mensile (04 t70 §2.2),
// menu dei contratti confermato da 02 (t70 §1). I conti di SP-X5, SP-X5b, SP-X5c, SP-TI1…TI4 sono in stima-stipendio.spec.js.
// Solo dati inventati (D-089). Oggi fisso: 30/11/2026.
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');
const { creaAlapagwin, leggiAlapagwin } = require('./helpers/busta-alapagwin');

async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: '2026-11-30T10:00:00+01:00', telefono: true }); await accedi(d.page);
  await d.page.waitForFunction(() => window.Buste && window.Stip15 && window.StipCalc);
  await dopoAvvio(d.page); return d;
}
// busta di giugno con il lordo basso (pochi giorni pagati) e P1 di tutto l'anno: l'esempio di 04 t70 §2.2
const GIUGNO = { periodo: 'GIUGNO 2026', giornate: '3,00', paga: '104,16', competenzeGiorni: '312,47', ivsBase: '312,47', ivs: '28,72', fisBase: '312,47', fis: '0,84',
  totComp: '312,47', impPrev: '312,47', impLordo: '312,47', pImpNetto: '9.104,62', pIre: '9.104,62', pLorda: '2.094,06', pPagata: '1.012,77' };

test.describe('24c.23 · informativa (03 t70) e controllo di P1 (04 t70 §2.2)', () => {
  test('informativa: righe definitive delle addizionali, delle giornate, del TFR e della quattordicesima; versione 24c.23', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const t = await page.evaluate(async () => (await (await fetch('privacy.html')).text()));
    expect(t).toContain('<i>Aggiornata il 10 dicembre 2026 (versione 24c.57)</i>');
    expect(t).toContain("<li>le addizionali regionale e comunale: quanto è dovuto nell'anno, quanto è già stato trattenuto, la rata del mese e l'acconto dell'addizionale comunale;</li>");
    expect(t).toContain('<li>le giornate lavorate e la paga di una giornata, le ore di straordinario (e quanto sono pagate), le ore di notte e di festivo del mese, per confrontarle con i tuoi turni;</li>');
    expect(t).toContain('<li>il TFR del mese (maturato oppure, se te lo pagano ogni mese, pagato nella busta) e quello maturato in totale, e la quota del mese versata al fondo pensione;</li>');
    // la riga della quattordicesima viene dopo ferie e permessi; dalla 24c.36 l'elenco si chiude con la riga del TFR di fine rapporto
    expect(t).toContain("<li>le ore di ferie e permessi;</li>\n<li>se nella busta c'è la quattordicesima: solo un sì o un no, non l'importo, per sapere in che mese te la pagano anche negli anni dopo.</li>\n<li>se nella busta c'è il TFR di fine rapporto:");
    for (const vecchia of ['quanti e quanto pagati', 'il TFR (del mese e totale)', '(solo sì o no)', 'versione 24c.22']) expect(t).not.toContain(vecchia);
    expect(await page.evaluate(() => APP_VERSIONE)).toBe('24c.61');
    const sw = await page.evaluate(async () => (await (await fetch('sw.js')).text())); expect(sw).toContain("const VERSIONE = 'soldirini-24c.61';");
    expect(errori).toEqual([]);
  });
  test('P1 con il lordo del mese basso: senza la paga resta vuoto (⚠), con la paga mensile 1.600 si legge 9.104,62', async ({ browser }) => {
    const { page } = await telefono(browser);
    const senza = await leggiAlapagwin(page, GIUGNO);
    expect(senza.lordo).toBe(312.47); expect(senza.p1).toBeNull(); expect(senza.nonLetti).toContain('p1'); // 312,47 × 6 × 2 = 3.749,64
    const con = await leggiAlapagwin(page, GIUGNO, { pagaMese: 1600 }); // 1.600 × 6 × 2 = 19.200
    expect(con.p1).toBe(9104.62); expect(con.nonLetti).not.toContain('p1');
    // il controllo resta: P1 assurdo (una cifra in più) vuoto anche con la paga
    expect((await leggiAlapagwin(page, Object.assign({}, GIUGNO, { pIre: '91.046,20' }), { pagaMese: 1600 })).p1).toBeNull();
  });
  test('finestra della busta di un lavoro a paga mensile: P1 letto; con la paga oraria il controllo resta sul lordo del mese', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const prepara = tipo => page.evaluate(tipo => { const l = Stip15.nuovoLavoro('fisso'); l.id = 'lm'; l.nome = 'Ufficio Esempio'; l.dal = '2026-01-01';
      l.paga = tipo === 'mensile' ? { tipo, importo: '1600', divisore: 168 } : { tipo, importo: '9.53', divisore: 168 }; D().lavori = { lm: l }; D().buste = {}; changed(); }, tipo);
    const carica = async () => { const b64 = await creaAlapagwin(page, GIUGNO); await page.evaluate(() => Stip15.apriBusta('lm', '2026-06'));
      await page.setInputFiles('#bpFile', { name: 'busta-giugno.pdf', mimeType: 'application/pdf', buffer: Buffer.from(b64, 'base64') });
      await expect(page.locator('#bpStep2')).toBeVisible(); };
    await prepara('mensile'); await carica();
    await expect(page.locator('#bp-p1')).toHaveValue('9104.62'); await expect(page.locator('#bpW-p1')).toHaveAttribute('hidden', '');
    await prepara('oraria'); await carica();
    await expect(page.locator('#bp-p1')).toHaveValue(''); await expect(page.locator('#bpW-p1')).not.toHaveAttribute('hidden', '');
    expect(errori).toEqual([]);
  });
  test('menu dei contratti nell\'ordine di 02 (t70 §1): … Metalmeccanici · Credito (banche) · Gomma, grafica, calzature · Lavoro domestico …', async ({ browser }) => {
    const { page } = await telefono(browser);
    const nomi = await page.evaluate(() => StipCalc.SP.CONTRATTI.map(c => c.nome));
    const i = nomi.indexOf('Metalmeccanici');
    expect(nomi.slice(i, i + 4)).toEqual(['Metalmeccanici', 'Credito (banche)', 'Gomma, grafica, calzature', 'Lavoro domestico']);
  });
});
