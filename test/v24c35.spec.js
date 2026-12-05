// 24c.35 · «Tipo di rapporto» nella finestra e nella pagina del lavoro (D-222 parte 2, D-227; testi di 02 t78 e t81, requisiti 03 t81 P1-P3),
// contatore unico dei compensi sportivi con i progetti (04 t81 §2.3), informativa (03 t81 parti A e D). Solo dati inventati (D-089).
// Orologio fisso: lunedì 16 novembre 2026.
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');

const OGGI = '2026-11-16T10:00:00+01:00';
async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, telefono: true });
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && Archivio.avviata); await dopoAvvio(d.page); return d;
}
const SETT = '{"1":{"da":"09:00","a":"17:00","pausa":""},"2":{"da":"09:00","a":"17:00","pausa":""},"3":{"da":"09:00","a":"17:00","pausa":""},"4":{"da":"09:00","a":"17:00","pausa":""},"5":{"da":"09:00","a":"17:00","pausa":""}}';
// un lavoro «lt» a orario fisso, 1.400 € al mese, con 13ª, TFR in busta e le assenze pagate; x = campi in più
async function lavoro(page, x = {}, malattia) {
  await page.evaluate(([x, sett, mal]) => { const l = Stip15.nuovoLavoro('fisso'); l.pagaMese = 'stesso'; l.id = 'lt'; l.nome = 'Lavoro Esempio'; l.paga = { tipo: 'mensile', importo: '1400', divisore: 168 }; l.dal = '2026-01-01'; l.al = '';
    l.settimana = JSON.parse(sett); l.mens = { c: 'altro', t13: 'si', t14: 'no', m14: '' }; l.tfrPaga = 'mese'; l.assPagate = { ferie: true, permessi: true, malattia: true, chiuso: true };
    Object.assign(l, x); D().lavori = { lt: l }; D().turni = {};
    if (mal) { const tm = l.tipi.find(t => t.cat === 'malattia'); for (const d of mal) { const id = uid(); D().turni[id] = { id, lid: 'lt', data: d, tipo: tm.id, da: '', a: '', pausa: '', ore: '', nota: '', updatedAt: 1 }; } }
    changed(); tab = 'pro'; render(); }, [x, SETT, malattia]);
}
const apriLav = async page => { await page.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); tab = 'pro'; render(); document.querySelector('[data-lav="lt"]').click(); });
  for (const s of ['📋 Netto e contratto', 'Quando non lavori']) await page.locator('#lvModal details.fold > summary', { hasText: s }).click(); };
const salva = async page => { await page.click('#lvSave'); await expect(page.locator('#lvModal')).toBeHidden(); };
const dato = page => page.evaluate(() => JSON.parse(JSON.stringify(D().lavori.lt)));
const scheda = async (page, ym) => { await page.evaluate(ym => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); document.body.classList.remove('noscroll'); cur = ym; rieMode = 'mese'; tab = 'rie'; render(); vaiA('dlav');
  document.querySelectorAll('#rieLav details').forEach(d => { d.open = true; }); }, ym); return page.locator('#rieLav details.lavcard'); };

test.describe('24c.35 · menu «Tipo di rapporto» (02 t78 §1, t81 §1)', () => {
  test('sei voci, etichetta, frasi grigie, 44 px; un lavoro già salvato resta «Dipendente» e salvando senza toccare il dato non cambia', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await lavoro(page); const prima = await dato(page); await apriLav(page);
    const s = page.locator('#lvTipo');
    await expect(s.locator('option')).toHaveText(['Dipendente', 'Apprendista', 'Stagista', 'Lavoro domestico', 'Collaborazione', 'Sportivo dilettante']);
    expect(await s.inputValue()).toBe('dip');
    await expect(page.locator('label', { has: s })).toContainText('Tipo di rapporto');
    expect((await s.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await expect(s).toHaveAttribute('aria-describedby', 'lvTipoPerche lvTipoNota lvTipoCambio');
    await expect(page.locator('#lvTipoPerche')).toHaveText('Il tipo decide come si calcolano tasse e contributi.');
    await expect(page.locator('#lvTipoCambio')).toHaveAttribute('aria-live', 'polite'); await expect(page.locator('#lvTipoCambio')).toHaveText('');
    const frasi = { dip: 'Lavori con una busta paga. La stima toglie tasse e contributi come in una busta normale.',
      appr: 'Contratto di apprendistato. I contributi trattenuti sono di solito più bassi, circa il 5,84%. Se carichi le buste, l’app usa quelle.',
      stag: 'Tirocinio o stage con un’indennità. Di solito non ci sono contributi, e le tasse si pagano solo sopra una certa cifra all’anno.',
      dom: 'Colf, badante o baby-sitter assunti da una famiglia. La famiglia non trattiene le tasse: le paghi tu con la dichiarazione dei redditi. La stima toglie solo i contributi.',
      cococo: 'Collaborazione coordinata e continuativa (co.co.co.). Niente 13ª, ferie e TFR. La stima toglie i contributi (circa l’11,68%) e le tasse.',
      sport: 'Compensi da associazioni o società sportive dilettantistiche. Fino a 15.000 € all’anno niente tasse; i contributi solo sopra 5.000 €.' };
    await expect(page.locator('#lvTipoNota')).toHaveText(frasi.dip);
    for (const [t, f] of Object.entries(frasi)) { await s.selectOption(t); await expect(page.locator('#lvTipoNota')).toHaveText(f);
      await expect(page.locator('#lvTipoCambio')).toHaveText(t === 'dip' ? '' : 'Con il nuovo tipo la stima è cambiata. I dati che hai già scritto restano salvati.');
      await expect(page.locator('#lvSettBox')).toBeVisible({ visible: t === 'dip' || t === 'appr' }); await expect(page.locator('#lvCassaBox')).toBeVisible({ visible: t === 'cococo' || t === 'sport' }); }
    await s.selectOption('dip'); await salva(page);
    const dopo = await dato(page); // nessun campo nuovo (D-117)
    for (const k of ['tipoRapporto', 'settore', 'altraCassa']) { expect(prima).not.toHaveProperty(k); expect(dopo).not.toHaveProperty(k); }
    expect(errori).toEqual([]);
  });
  test('«Vedi cosa scegliere se non trovi il tuo caso» e «Vedi quale settore scegliere»: chiusi a ogni apertura, 44 px, aria-expanded del pulsante', async ({ browser }) => {
    const { page } = await telefono(browser);
    await lavoro(page); await apriLav(page);
    const caso = page.locator('#lvTipoBox > details.lvaiuto'), sett = page.locator('#lvSettBox details.lvaiuto');
    for (const d of [caso, sett]) { expect(await d.evaluate(e => e.open)).toBe(false); expect((await d.locator('summary').boundingBox()).height).toBeGreaterThanOrEqual(44); }
    await expect(caso.locator('summary')).toHaveText('Vedi cosa scegliere se non trovi il tuo caso');
    await caso.locator('summary').click(); await expect(caso.locator('tbody tr')).toHaveCount(7);
    await expect(caso).toContainText('Se non sei sicuro, scegli «Dipendente» e controlla la cifra con la tua busta.');
    await expect(caso.locator('tbody tr', { hasText: 'Collaboratore sportivo dilettante' }).locator('td').nth(1)).toHaveText('Sportivo dilettante. Se gli stessi compensi sono già in un progetto sportivo, tieni solo uno dei due.');
    await expect(caso.locator('tbody tr', { hasText: 'Prestazione occasionale' }).locator('td').nth(1)).toHaveText('Usa un progetto con la ritenuta, come finora.');
    await sett.locator('summary').click(); await expect(sett.locator('tbody tr')).toHaveCount(3);
    await expect(sett).toContainText('Se non sei sicuro, lascia «Generico»: la stima viene un po’ più bassa, mai più alta.');
    await page.click('#lvClose'); await apriLav(page);
    for (const d of [caso, sett]) expect(await d.evaluate(e => e.open)).toBe(false);
  });
  test('Collaborazione: 13ª, ferie e TFR nascosti con la riga; la domanda Sì/No; salvato e tornando a «Dipendente» tutto ricompare com’era', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await lavoro(page); await apriLav(page);
    await page.selectOption('#lvTipo', 'cococo');
    await expect(page.locator('#lvMensNo')).toHaveText('Le collaborazioni non hanno 13ª e 14ª.'); await expect(page.locator('#lvMensBox')).toBeHidden();
    await expect(page.locator('#lvTfrNo')).toHaveText('Le collaborazioni non hanno il TFR.'); await expect(page.locator('#lvTfrBox')).toBeHidden();
    await expect(page.locator('#lvApNo')).toHaveText('Le collaborazioni non hanno ferie e permessi pagati.');
    for (const k of ['ferie', 'permessi', 'chiuso']) await expect(page.locator('#lvApL-' + k)).toBeHidden();
    await expect(page.locator('#lvAp-malattia option:not([hidden])')).toHaveText(['Sì, tutta', 'No']);
    await expect(page.locator('#lvCassaBox label')).toContainText('Sei già in pensione o hai già i contributi da un altro lavoro?');
    await expect(page.locator('#lvCassa option')).toHaveText(['No', 'Sì']);
    await expect(page.locator('#lvCassaNota')).toHaveText('Contributi della collaborazione: circa l’11,68% del compenso.');
    await expect(page.locator('#lvTrattRiga')).toHaveText('Nessuna busta caricata: la stima usa le regole delle collaborazioni (circa 11,68% di contributi).');
    await page.selectOption('#lvCassa', 'si');
    await expect(page.locator('#lvCassaNota')).toHaveText('Paghi meno contributi: circa l’8% del compenso. Vale se sei già in pensione o se versi già i contributi per un altro lavoro o a un’altra cassa.');
    await expect(page.locator('#lvDocTipo')).toHaveText('Per le collaborazioni, carica la ricevuta o il cedolino del compenso.');
    await salva(page);
    const x = await dato(page);
    expect(x).toMatchObject({ tipoRapporto: 'cococo', altraCassa: true, tfrPaga: 'mese', mens: { c: 'altro', t13: 'si' }, assPagate: { ferie: true, permessi: true, malattia: true, chiuso: true } });
    const c = await scheda(page, '2026-12');
    await expect(c.locator('summary .st small')).toHaveText('collaborazione');
    await expect(c).toContainText('È una stima: il compenso vero è quello del cedolino o della ricevuta.'); await expect(c.locator('[data-bpnew]')).toHaveText('Carica cedolino o ricevuta');
    await expect(c.locator('.kv', { hasText: 'Compenso previsto' })).toBeVisible();
    await expect(c).not.toContainText('tredicesima'); await expect(c).not.toContainText('TFR del mese');
    // tornando a Dipendente
    await apriLav(page); await page.selectOption('#lvTipo', 'dip');
    await expect(page.locator('#lvMensBox')).toBeVisible(); await expect(page.locator('#lvTfrBox')).toBeVisible(); await expect(page.locator('#lvApL-ferie')).toBeVisible();
    expect(await page.locator('#lvTfr').inputValue()).toBe('mese'); expect(await page.locator('#lvMens').inputValue()).toBe('altro');
    await salva(page);
    const c2 = await scheda(page, '2026-12');
    await expect(c2.locator('summary .st small')).toHaveText('lavoro dipendente');
    await expect(c2).toContainText('la tredicesima'); await expect(c2).toContainText('Comprende il TFR del mese');
    expect(errori).toEqual([]);
  });
  test('Lavoro domestico: «Solo la parte INPS» già scelto resta nel dato, la stima conta «Sì, tutta» e una riga lo dice; tornando a Dipendente ricompare', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await lavoro(page, { assPagate: { ferie: true, permessi: true, malattia: 'inps', chiuso: false } }); await apriLav(page);
    expect(await page.locator('#lvAp-malattia').inputValue()).toBe('inps');
    await page.selectOption('#lvTipo', 'dom');
    expect(await page.locator('#lvAp-malattia').inputValue()).toBe('si');
    await expect(page.locator('#lvApMalTipo')).toHaveText('Per questo tipo la malattia non è pagata solo dall’INPS: la stima la conta per intero.');
    await expect(page.locator('#lvApInps')).toBeHidden(); await expect(page.locator('#lvApL-ferie')).toBeVisible(); await expect(page.locator('#lvMensBox')).toBeVisible();
    await expect(page.locator('#lvTrattRiga')).toHaveText('Nessuna busta caricata: la stima usa la tabella dei contributi INPS 2026 per il lavoro domestico.');
    await salva(page);
    expect((await dato(page)).assPagate.malattia).toBe('inps');
    const c = await scheda(page, '2026-12');
    await expect(c.locator('.kv', { hasText: 'Stipendio previsto (senza tasse)' })).toBeVisible();
    await expect(c).toContainText('Le tasse di questo lavoro si pagano con la dichiarazione dei redditi: la famiglia non le trattiene.');
    // 02 revisione 24c.35 §6, §7, §8: titolo, riga senza buste; frase della stima e pulsante come per Dipendente
    await expect(c.locator('summary .st small')).toHaveText('lavoro domestico');
    await expect(c).toContainText('Nessuna busta caricata: la stima usa la tabella INPS dei contributi del lavoro domestico. Carica una busta per una cifra più precisa.');
    await expect(c).toContainText('È una stima: lo stipendio vero è quello della busta.'); await expect(c.locator('[data-bpnew]')).toHaveText('Carica busta paga');
    await apriLav(page); await page.selectOption('#lvTipo', 'dip');
    expect(await page.locator('#lvAp-malattia').inputValue()).toBe('inps'); await expect(page.locator('#lvApMalTipo')).toBeHidden();
    expect(errori).toEqual([]);
  });
});

test.describe('24c.35 · «Settore» per la malattia (02 t81 §0)', () => {
  test('frasi del settore, frase di «Solo la parte INPS» e riga della pagina con la percentuale (MA4: cameriere, 5 giorni, Bar 1.596,00)', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await lavoro(page, { paga: { tipo: 'mensile', importo: '1800', divisore: 168 }, mens: null, tfrPaga: 'fine', assPagate: { ferie: true, permessi: true, malattia: 'inps', chiuso: false } }, ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06']);
    await apriLav(page);
    const s = page.locator('#lvSettore');
    await expect(s.locator('option')).toHaveText(['Generico', 'Bar, ristoranti, alberghi', 'Spettacolo']); expect(await s.inputValue()).toBe('gen');
    await expect(page.locator('#lvSettNota')).toHaveText('Serve solo per la malattia pagata dall’INPS. L’INPS paga il 50% dal 4° al 20° giorno e il 66,66% dal 21°. Vale per la maggior parte dei lavori.');
    await s.selectOption('pe');
    await expect(page.locator('#lvSettNota')).toHaveText('Serve solo per la malattia pagata dall’INPS. Per bar, ristoranti, alberghi e pasticcerie l’INPS paga l’80% dal 4° giorno.');
    await expect(page.locator('#lvApN-malattia')).toHaveText('Conta solo quello che paga l’INPS: niente per i primi 3 giorni di ogni malattia, poi l’80%. Se il tuo contratto integra, scegli «Sì, tutta».');
    await s.selectOption('spet');
    await expect(page.locator('#lvApN-malattia')).toHaveText('Conta solo quello che paga l’INPS: niente per i primi 3 giorni di ogni malattia, poi il 60% fino al 20° giorno e l’80% dal 21°. Se il tuo contratto integra, scegli «Sì, tutta».');
    await page.selectOption('#lvAp-malattia', 'si');
    await expect(page.locator('#lvSettNota')).toHaveText('Serve solo per la malattia pagata dall’INPS. Per chi lavora nello spettacolo l’INPS paga il 60% dal 4° al 20° giorno e l’80% dal 21°. Con la scelta di malattia di questo lavoro il settore non cambia la stima.');
    await page.selectOption('#lvAp-malattia', 'inps'); await s.selectOption('pe'); await salva(page);
    expect(await dato(page)).toMatchObject({ settore: 'pe', assPagate: { malattia: 'inps' } });
    const c = await scheda(page, '2026-03');
    await expect(c).toContainText('Lordo stimato1.596,00 €');
    await expect(c.locator('p', { hasText: 'Malattia di' })).toHaveText('Malattia di 5 giorni: la stima toglie 204,00 €, perché paga solo l’INPS (80%, settore bar, ristoranti, alberghi).');
    expect(errori).toEqual([]);
  });
  test('Apprendista: la domanda c’è; con Stagista, Lavoro domestico, Collaborazione e Sportivo dilettante no, e il settore salvato resta', async ({ browser }) => {
    const { page } = await telefono(browser);
    await lavoro(page, { tipoRapporto: 'appr', settore: 'spet' }); await apriLav(page);
    await expect(page.locator('#lvSettBox')).toBeVisible(); expect(await page.locator('#lvSettore').inputValue()).toBe('spet');
    for (const t of ['stag', 'dom', 'cococo', 'sport']) { await page.selectOption('#lvTipo', t); await expect(page.locator('#lvSettBox')).toBeHidden(); }
    await salva(page); expect(await dato(page)).toMatchObject({ tipoRapporto: 'sport', settore: 'spet' });
  });
});

test.describe('24c.35 · Stagista e Sportivo dilettante nella pagina del lavoro', () => {
  test('Stagista: «Indennità prevista», niente 13ª né TFR; 800 € al mese → 878,92 (ST1, con l’integrativo della 24c.50 · M1)', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await lavoro(page, { tipoRapporto: 'stag', paga: { tipo: 'mensile', importo: '800', divisore: 168 } });
    const c = await scheda(page, '2026-12');
    await expect(c.locator('.kv', { hasText: 'Indennità prevista' })).toContainText('878,92 €');
    await expect(c.locator('summary .st small')).toHaveText('stage'); await expect(c).not.toContainText('tredicesima');
    await expect(c).toContainText('È una stima: l’indennità vera è quella del cedolino.'); await expect(c.locator('[data-bpnew]')).toHaveText('Carica il cedolino');
    await apriLav(page);
    await expect(page.locator('#lvMensNo')).toHaveText('Gli stage non hanno 13ª e 14ª.'); await expect(page.locator('#lvTfrNo')).toHaveText('Gli stage non hanno il TFR.');
    await expect(page.locator('#lvApNo')).toHaveText('Negli stage le assenze di solito non sono pagate.');
    await expect(page.locator('#lvTrattRiga')).toHaveText('Nessuna busta caricata: la stima usa le regole degli stage (di solito niente contributi).');
    expect(errori).toEqual([]);
  });
  test('Sportivo dilettante con un progetto sportivo: un solo contatore; la riga della soglia; la frase contro il doppio', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await lavoro(page, { tipoRapporto: 'sport', paga: { tipo: 'mensile', importo: '1000', divisore: 168 } });
    // progetto sportivo con un compenso di 9.000 € a ottobre
    const rit = () => page.evaluate(() => { const e = Object.values(D().eventi).find(e => e.titolo === 'Compenso Esempio'); return [soldiOre(e).rit, meseIncasso(e.pid, '2026-10', 'o')]; });
    await page.evaluate(() => { const p = nuovoProgetto(); p.nome = 'Società Sportiva Esempio'; p.ore.attivo = true; p.ore.categoria = 'sportivo'; D().progetti[p.id] = p;
      const id = uid(); D().eventi[id] = { id, pid: p.id, data: '2026-10-05', tipo: 'altro', titolo: 'Compenso Esempio', ore: true, fisso: '9000', fasce: [], rimborso: false, spese: [], created: 1, updatedAt: 1 }; changed(); });
    const [r, mi] = await rit(); expect(mi).toBe('2026-10');
    expect(r).toBe(800); // 10.000 del lavoro (gennaio-ottobre, prima il lavoro) + 9.000: 4.000 oltre i 15.000 × 20%
    // senza il lavoro sportivo il progetto da solo resta sotto la soglia
    await page.evaluate(() => { D().lavori.lt.tipoRapporto = 'dip'; changed(); }); expect((await rit())[0]).toBe(0);
    await page.evaluate(() => { D().lavori.lt.tipoRapporto = 'sport'; changed(); });
    // stima del lavoro: settembre 9.000 → mancano 6.000; ottobre 10.000 → poi il progetto; novembre: oltre la soglia, ritenuta 200
    let c = await scheda(page, '2026-09');
    await expect(c.locator('.kv', { hasText: 'Compenso previsto' })).toBeVisible(); await expect(c.locator('summary .st small')).toHaveText('sport dilettantistico');
    await expect(c).toContainText('È una stima: il compenso vero è quello della ricevuta.'); await expect(c.locator('[data-bpnew]')).toHaveText('Carica la ricevuta');
    await expect(c.locator('p', { hasText: 'dell’anno' })).toHaveText('Mancano 6.000,00 € alla soglia di 15.000 € dell’anno.');
    c = await scheda(page, '2026-11');
    await expect(c.locator('p', { hasText: 'dell’anno' })).toHaveText('Hai superato i 15.000 € dell’anno: da qui la stima toglie anche le tasse.');
    expect(await page.evaluate(() => stimaLavoro(D().lavori.lt, '2026-11').sport)).toMatchObject({ prima: 19000, ritenuta: 200 });
    expect(await page.evaluate(() => stimaLavoro(D().lavori.lt, '2026-11').contributi)).toBe(48.43);
    await apriLav(page);
    await expect(page.locator('#lvTipoSport')).toHaveText('Hai già un progetto per lo sport. Usa un posto solo per gli stessi compensi, così non contano due volte.');
    await expect(page.locator('#lvCassaNota')).toHaveText('Fino a 5.000 € all’anno niente contributi; sulla parte in più circa il 4,84%.');
    await expect(page.locator('#lvDocTipo')).toHaveText('Per lo sport dilettantistico, carica la ricevuta del compenso.');
    expect(errori).toEqual([]);
  });
});

test.describe('24c.35 · requisiti di 03 (t81 P1-P3) e informativa', () => {
  test('P1: da Drive un tipo, un settore o altraCassa strani valgono la partenza, senza errori; il menu mostra «Dipendente»', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await lavoro(page, { tipoRapporto: '<img src=x onerror=alert(1)>', settore: 'boh', altraCassa: 'si' });
    const c = await scheda(page, '2026-12'); await expect(c.locator('summary .st small')).toHaveText('lavoro dipendente');
    await apriLav(page); expect(await page.locator('#lvTipo').inputValue()).toBe('dip'); expect(await page.locator('#lvSettore').inputValue()).toBe('gen');
    expect(await page.locator('#lvCassa').inputValue()).toBe('no');
    await page.selectOption('#lvTipo', 'appr'); await salva(page);
    const x = await dato(page); expect(x.tipoRapporto).toBe('appr'); expect(x.altraCassa).toBeUndefined();
    expect(await page.locator('img[src=x]').count()).toBe(0);
    expect(errori).toEqual([]);
  });
  test('P2: il tipo di rapporto e «già in pensione» non vanno in Google Calendar', async ({ browser }) => {
    const { page } = await telefono(browser);
    await lavoro(page, { tipoRapporto: 'stag', altraCassa: true });
    await page.evaluate(() => { const l = D().lavori.lt; l.modo = 'turni'; const t = l.tipi.find(t => t.cat === 'lavoro'); for (const d of ['2026-11-17', '2026-11-18']) { const id = uid(); D().turni[id] = { id, lid: 'lt', data: d, tipo: t.id, da: '09:00', a: '13:00', pausa: '', ore: '', nota: '', updatedAt: 1 }; } changed(); });
    const ev = await page.evaluate(() => { D().gcal = { cfg: { attivo: true, dal: '2026-11-01' } }; return JSON.stringify(Object.values(GCal.desiderati())); });
    expect(ev).toContain('2026-11-17');
    expect(ev).not.toMatch(/stag|Stagista|tipoRapporto|altraCassa|pension|Apprendista|Collaborazione|domestico|Sportivo/i);
  });
  test('informativa: la parentesi del tipo di rapporto (parte A) e la data con la versione (parte D)', async ({ browser }) => {
    const { page } = await telefono(browser);
    const t = await page.evaluate(async () => (await (await fetch('privacy.html')).text()));
    expect(t).toContain('<ul><li><b>Dati che inserisci</b>: attività, progetti e lavori (con il tipo di rapporto: dipendente, apprendista, stagista, lavoro domestico, collaborazione, anche se sei già in pensione o assicurato altrove, oppure sportivo dilettante), la tua partita IVA se la usi (regime, anno di apertura, tipo di attività e codice ATECO, a chi paghi i contributi, i contributi e le imposte che scrivi tu e le scadenze che segni come pagate; non il numero di partita IVA), ore e turni, rimborsi e km,');
    expect(t).toContain('<i>Aggiornata il 10 dicembre 2026 (versione 26)</i>');
    expect(t).toContain('<b>infortunio</b>'); // 24c.37: parti B e C arrivate con l'Infortunio
  });
});
