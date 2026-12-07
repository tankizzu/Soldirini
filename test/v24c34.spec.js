// 24c.34 · testi di 02 (t77 per la 24c.31, t79 per il programma), «Malattia pagata» nella finestra del lavoro (D-222 punto 1),
// requisiti R1 e R5 di 03 (t79, t80) sul programma. Solo dati inventati (D-089). Orologio fisso: lunedì 16 novembre 2026.
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');

const OGGI = '2026-11-16T10:00:00+01:00';
async function telefono(browser, o = {}) {
  const d = await nuovoDispositivo(browser, Object.assign({ drive: new DriveFinto(), ora: o.ora || OGGI, telefono: true }));
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && Archivio.avviata); await dopoAvvio(d.page); return d;
}
async function progetto(page, programma) {
  return page.evaluate(programma => {
    const p = nuovoProgetto(); p.nome = 'Squadra Esempio';
    Object.assign(p.rimborso, { attivo: true, origine: 'Comune Esempio', tariffa: 0.37, luoghi: [{ id: 'lA', nome: 'Palestra Esempio A', km: 12.4 }, { id: 'lB', nome: 'Palestra Esempio B', km: 23.7 }] });
    if (programma) p.programma = programma;
    D().progetti[p.id] = p; D().eventi = {}; changed(); tab = 'pro'; render(); return p.id;
  }, programma);
}
const apri = async (page, id) => { await page.evaluate(id => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); openProj(id); }, id); await page.locator('#pjProgBox > summary').click(); };
const prg = (id, dal, al, righe) => ({ id, dal, al, updatedAt: 1, righe: righe.map(([rid, wd, da, a, l = 'lA']) => ({ id: rid, wd, luogoId: l, fasce: [{ da, a }] })) });
const tutte = (page, id) => page.evaluate(id => Object.values(D().eventi).filter(e => e.pid === id && !e.deleted), id);

test.describe('24c.34 · programma settimanale: testi di 02 (t79)', () => {
  test('stato vuoto, frase sotto il titolo, «+ Aggiungi un programma» da 44 px', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const id = await progetto(page); await apri(page, id);
    await expect(page.locator('#pjProgBox .fbody > p').first()).toHaveText('Per chi va ogni settimana negli stessi giorni, con luoghi e orari diversi. Le attività si creano da sole nel calendario.');
    await expect(page.locator('#pjProg .prvuoto')).toHaveText('Nessun programmaAggiungi un programma se vai ogni settimana negli stessi giorni. Scegli i giorni, il luogo e l’orario: le attività arrivano da sole nel calendario.');
    await expect(page.locator('#pjProg .prnota')).toHaveCount(0); // senza programmi la frase grigia non serve
    await expect(page.locator('#pjProgAdd')).toHaveText('+ Aggiungi un programma');
    expect((await page.locator('#pjProgAdd').boundingBox()).height).toBeGreaterThanOrEqual(44);
    await page.click('#pjProgAdd');
    await expect(page.locator('#pjProg .prvuoto')).toHaveCount(0);
    await expect(page.locator('#pjProg .prnota')).toHaveText('Le attività create contano subito nei rimborsi e nei compensi, anche quelle dei giorni già passati. Se salti un giorno, toglilo dal calendario con «Elimina»: non torna quando salvi di nuovo.');
    expect(errori).toEqual([]);
  });
  test('schede in ordine di «Dal», titolo «Dal 1/9/2026 al …», riga dei sovrapposti, aria-label dei pulsanti', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    // nel file in ordine di inserimento: il secondo comincia prima
    const id = await progetto(page, [prg('pB', '2027-01-11', '2027-06-30', [['rb', 1, '17:00', '19:00']]), prg('pA', '2026-09-01', '2027-06-30', [['ra', 0, '18:00', '20:00']]),
      prg('pC', '2026-09-01', '2026-10-31', [['rc', 2, '18:00', '20:00']])]);
    await apri(page, id);
    await expect(page.locator('#pjProg [data-ptit], #pjProg .prper.fin .prtit b')).toHaveText(['Dal 1/9/2026 al 30/6/2027', 'Dal 1/9/2026 al 31/10/2026', 'Dal 11/1/2027 al 30/6/2027']); // stesso «Dal»: l'ordine del file
    await expect(page.locator('#pjProg .prnota')).toHaveCount(1); // una volta sola, in fondo
    // il programma A si sovrappone agli altri due; B e C solo ad A
    await expect(page.locator('#pjProg [data-psov]:visible')).toHaveText(['Si sovrappone ad altri 2 programmi: nei giorni in comune valgono tutti.',
      'Si sovrappone al programma dal 1/9/2026 al 30/6/2027: nei giorni in comune valgono tutti e due.', 'Si sovrappone al programma dal 1/9/2026 al 30/6/2027: nei giorni in comune valgono tutti e due.']);
    await expect(page.locator('#pjProg [data-psov]').first()).toHaveClass(/muted sm/);
    const B = page.locator('#pjProg [data-pi="2"]');
    await expect(B.locator('[data-radd]')).toHaveAttribute('aria-label', 'Aggiungi un giorno al programma dal 11/1/2027 al 30/6/2027');
    await expect(B.locator('[data-pdel]')).toHaveAttribute('aria-label', 'Elimina il programma dal 11/1/2027 al 30/6/2027');
    await expect(B.locator('[data-pdel]')).toHaveClass(/btn danger/);
    for (const s of ['[data-radd]', '[data-pdel]']) expect((await B.locator(s).boundingBox()).height).toBeGreaterThanOrEqual(44);
    // le date cambiano: il titolo, le etichette e la riga si aggiornano subito, senza errori
    await B.locator('[data-pk="dal"]').fill('2027-07-01'); await B.locator('[data-pk="al"]').fill('2027-08-31');
    await expect(B.locator('[data-ptit]')).toHaveText('Dal 1/7/2027 al 31/8/2027');
    await expect(B.locator('[data-psov]')).toBeHidden();
    await expect(B.locator('[data-pdel]')).toHaveAttribute('aria-label', 'Elimina il programma dal 1/7/2027 al 31/8/2027');
    await expect(page.locator('#pjProg [data-pi="0"] [data-psov]')).toHaveText('Si sovrappone al programma dal 1/9/2026 al 31/10/2026: nei giorni in comune valgono tutti e due.');
    expect(errori).toEqual([]);
  });
  test('«Elimina il programma»: titolo e testo di 02, focus su «Annulla»; programma senza attività: «Il programma sparisce…»', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const id = await progetto(page); await apri(page, id);
    await page.click('#pjProgAdd');
    await page.fill('#pjProg [data-pi="0"] [data-pk="dal"]', '2026-11-16'); await page.fill('#pjProg [data-pi="0"] [data-pk="al"]', '2027-06-30');
    await page.locator('#pjProg [data-pi="0"] [data-pdel]').focus(); await page.keyboard.press('Enter');
    await expect(page.locator('#dlgMsg')).toHaveText('Eliminare il programma dal 16/11/2026 al 30/6/2027?Il programma sparisce. Nel calendario non cambia niente.');
    await expect(page.locator('#dlgBtns button')).toHaveText(['Annulla', 'Elimina il programma']);
    await expect(page.locator('#dlgBtns .danger')).toHaveText('Elimina il programma');
    await expect.poll(() => page.evaluate(() => document.activeElement.textContent)).toBe('Annulla'); // 02 t77 §4
    await page.keyboard.press('Enter'); await expect(page.locator('#pjProg .prper')).toHaveCount(1);
    expect(errori).toEqual([]);
  });
  test('errori di 02 (§6) sotto il programma, collegati al campo che ha il focus', async ({ browser }) => {
    const { page } = await telefono(browser);
    const id = await progetto(page); await apri(page, id);
    await page.click('#pjProgAdd'); const P = page.locator('#pjProg [data-pi="0"]');
    const err = P.locator('[data-perr]');
    await P.locator('[data-pk="al"]').fill('2026-11-01'); await page.click('#pjSave');
    await expect(err).toHaveText('La data di fine è prima di quella di inizio. Cambia una delle due.');
    await expect(P.locator('[data-pk="al"]')).toBeFocused();
    expect(await P.locator('[data-pk="al"]').getAttribute('aria-describedby')).toBe(await err.getAttribute('id'));
    await P.locator('[data-pk="al"]').fill('2027-06-30'); await page.click('#pjSave');
    await expect(err).toHaveText('L’ora di fine deve essere dopo quella di inizio.');
    await expect(P.locator('[data-rk="da"]')).toBeFocused();
    await expect(P.locator('[data-pk="al"]')).not.toHaveAttribute('aria-invalid', 'true');
    await P.locator('[data-rk="da"]').fill('18:00'); await P.locator('[data-rk="a"]').fill('17:00'); await page.click('#pjSave');
    await expect(err).toHaveText('L’ora di fine deve essere dopo quella di inizio.');
    await expect(P.locator('[data-rk="a"]')).toBeFocused();
    await P.locator('[data-rk="a"]').fill('20:00'); await page.click('#pjSave');
    await expect(err).toHaveText('Scegli il luogo di ogni giorno.');
    await expect(P.locator('[data-rk="luogo"]')).toBeFocused();
    await P.locator('[data-rrm]').click(); await page.click('#pjSave');
    await expect(err).toHaveText('Aggiungi almeno un giorno al programma.');
    await P.locator('[data-pk="dal"]').fill(''); await page.click('#pjSave');
    await expect(err).toHaveText('Scegli la data di inizio del programma.');
  });
  test('messaggi dopo il salvataggio (§4): «Nessuna attività nuova…», «Aggiornate le attività: …»; la finestra solo se si toglie', async ({ browser }) => {
    const { page } = await telefono(browser);
    const id = await progetto(page); await apri(page, id);
    await page.click('#pjProgAdd'); const P = page.locator('#pjProg [data-pi="0"]');
    await P.locator('[data-pk="dal"]').fill('2026-11-16'); await P.locator('[data-pk="al"]').fill('2026-11-30');
    await P.locator('[data-rk="wd"]').selectOption('1'); await P.locator('[data-rk="luogo"]').selectOption('lA');
    await P.locator('[data-rk="da"]').fill('18:00'); await P.locator('[data-rk="a"]').fill('20:00');
    await page.click('#pjSave'); await expect(page.locator('#pjModal')).toBeHidden();
    await expect(page.locator('#toast')).toHaveText('Create 2 attività.'); // martedì 17 e 24 novembre
    // un giorno in più (giovedì): solo attività nuove, nessuna finestra
    await apri(page, id); await P.locator('[data-radd]').click();
    const R = page.locator('#pjProg [data-pi="0"] [data-ri="1"]');
    await R.locator('[data-rk="wd"]').selectOption('3'); await R.locator('[data-rk="luogo"]').selectOption('lB');
    await R.locator('[data-rk="da"]').fill('17:00'); await R.locator('[data-rk="a"]').fill('19:00');
    await page.click('#pjSave'); await expect(page.locator('#pjModal')).toBeHidden();
    await expect(page.locator('#toast')).toHaveText('Create 2 attività.');
    // l'ultimo giorno accorciato: si toglie, quindi si chiede, con i numeri
    await apri(page, id); await P.locator('[data-pk="al"]').fill('2026-11-22');
    await page.click('#pjSave');
    await expect(page.locator('#dlgMsg')).toHaveText('Aggiornare le attività del calendario?Da domani in poi: 2 attività tolte.I giorni passati e le attività che hai cambiato tu restano come sono.');
    await page.locator('#dlgBtns button', { hasText: 'Aggiorna le attività' }).click(); await expect(page.locator('#pjModal')).toBeHidden();
    await expect(page.locator('#toast')).toHaveText('Aggiornate le attività: 2 tolte.');
    expect((await tutte(page, id)).map(e => e.data).sort()).toEqual(['2026-11-17', '2026-11-19']);
    // programma cambiato, ma nei giorni da domani non c'è niente da creare né da togliere
    await apri(page, id); await P.locator('[data-pk="dal"]').fill('2026-11-09'); await page.click('#pjSave'); await expect(page.locator('#pjModal')).toBeHidden(); // solo giorni passati in più
    await expect(page.locator('#toast')).toHaveText('Nessuna attività nuova: sono già tutte nel calendario.');
    expect((await tutte(page, id)).length).toBe(2);
  });
  test('testi del messaggio (§4) con il singolare e le parti a 0 omesse', async ({ browser }) => {
    const { page } = await telefono(browser);
    const t = (crea, togli, fatte, feste) => page.evaluate(([c, t, f, m]) => Programma.testoFatto({ crea: Array(c), togli: Array(t), fatte: Array(f), feste: m }), [crea, togli, fatte, feste]);
    expect(await t(1, 0, 0, 0)).toBe('Creata 1 attività.');
    expect(await t(12, 0, 0, 2)).toBe('Create 12 attività. Saltate 2 feste nazionali.');
    expect(await t(12, 0, 0, 1)).toBe('Create 12 attività. Saltata 1 festa nazionale.');
    expect(await t(0, 0, 0, 0)).toBe('Nessuna attività nuova: sono già tutte nel calendario.');
    expect(await t(3, 1, 0, 0)).toBe('Aggiornate le attività: 1 tolta, 3 nuove.');
    expect(await t(1, 4, 0, 0)).toBe('Aggiornate le attività: 4 tolte, 1 nuova.');
    expect(await t(0, 4, 0, 0)).toBe('Aggiornate le attività: 4 tolte.');
    expect(await t(0, 0, 1, 0)).toBe('1 attività prevista del programma ora conta nei compensi.');
    expect(await t(0, 0, 9, 0)).toBe('9 attività previste del programma ora contano nei compensi.');
  });
});

test.describe('24c.34 · requisiti di 03 sul programma (R1, R5)', () => {
  test('R1 · due righe con lo stesso id in un programma (file rovinato): le attività si creano una volta sola', async ({ browser }) => {
    const { page } = await telefono(browser);
    const p = prg('pX', '2026-11-16', '2026-12-13', [['r1', 0, '18:00', '20:00'], ['r1', 2, '17:00', '19:00']]);
    expect(await page.evaluate(p => Programma.programmaDi({ programma: [p] })[0].righe.map(r => r.wd), p)).toEqual([0]);
    const P = await page.evaluate(p => Programma.piano({ id: 'x', rimborso: { attivo: true, luoghi: [{ id: 'lA' }] } }, [], Programma.programmaDi({ programma: [p] }), [], '2026-11-16'), p);
    expect(P.crea.map(c => c.data)).toEqual(['2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07']); // solo i lunedì, una volta
  });
  test('R5 · tetto di 800 attività per salvataggio: oltre, niente creato e il messaggio T19 di 02', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    expect(await page.evaluate(() => Programma.TETTO)).toBe(800);
    // file rovinato arrivato da Drive: 3 programmi di un anno con tutti i giorni (circa 3 × 7 × 52 attività)
    const tutti = id => [0, 1, 2, 3, 4, 5, 6].map(w => [id + w, w, '18:00', '19:00']);
    const id = await progetto(page, ['a', 'b', 'c'].map(k => Object.assign(prg('p' + k, '2026-11-17', '2027-11-16', tutti(k)), { updatedAt: 0 })));
    await page.evaluate(id => { prog(id).programma.forEach(x => { x.updatedAt = 1; }); }, id);
    await apri(page, id); await page.click('#pjSave');
    await expect(page.locator('#toast')).toHaveText('Questi programmi creerebbero più di 800 attività in una volta, quindi Soldirini non le ha create. Accorcia il periodo «Dal–Al» o togli un programma che non usi, poi tocca «Salva progetto».');
    await expect(page.locator('#pjModal')).toBeVisible(); // non salvato
    expect((await tutte(page, id)).length).toBe(0);
    // sotto il tetto: un programma di un anno, il lunedì
    const P = await page.evaluate(() => Programma.piano({ id: 'x', rimborso: { attivo: false, luoghi: [] } }, [], Programma.programmaDi({ programma: [{ id: 'q', dal: '2026-11-17', al: '2027-11-16', righe: [{ id: 'z', wd: 0, fasce: [{ da: '18:00', a: '19:00' }] }] }] }), [], '2026-11-16'));
    expect(P.troppe).toBe(false);
    expect(errori).toEqual([]);
  });
});

test.describe('24c.34 · testi della 24c.31 (02 t77)', () => {
  test('messaggi d\'errore, copia di sicurezza con il verbo della scelta, focus su «Annulla» con il pulsante rosso', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    expect(await page.evaluate(() => ({ p: ERR_MSG.permesso, m: ERR_MSG.manca, g: ERR_MSG.gen, a: ERR_MSG.accesso }))).toEqual({
      p: 'Google non ha dato il permesso per questa operazione. Accedi di nuovo e accetta quando te lo chiede.',
      m: 'Non trovo il file su Google Drive: forse è stato spostato o eliminato. Controllalo in Drive e riprova.',
      g: 'L’operazione non è riuscita. Riprova tra poco; se succede ancora, chiudi e riapri Soldirini.',
      a: 'Accesso a Google scaduto. Accedi di nuovo da Impostazioni → Account.' });
    // copia di sicurezza, la prima volta: il pulsante segue la scelta
    await page.evaluate(() => { const c = DB.meta.copia || {}; delete c.password; Copia.salvaUnaCopia(); });
    await expect(page.locator('[data-cp=continua]')).toHaveText('Imposta la password');
    await page.click('#cpBody .cpopt[data-pw="0"]'); await expect(page.locator('[data-cp=continua]')).toHaveText('Salva senza password');
    await page.click('#cpBody .cpopt[data-pw="1"]'); await expect(page.locator('[data-cp=continua]')).toHaveText('Imposta la password');
    await page.click('#cpBody .cpopt[data-pw="0"]'); await page.click('[data-cp=continua]');
    await expect(page.locator('#cpTit')).toHaveText('Il file non sarà protetto');
    await page.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); });
    // copia di sicurezza, «Sostituire tutti i dati?» con il pulsante rosso: il focus va su «Annulla», non su «Sostituisci tutto»
    const copia = Buffer.from(await page.evaluate(async () => [...await Copia.crea(null)]));
    await page.evaluate(() => { tab = 'pro'; render(); document.querySelector('#cpBox [data-cp=riprendi]').click(); });
    await page.setInputFiles('#cpFile', { name: 'c.soldirini', mimeType: 'application/octet-stream', buffer: copia });
    await page.click('#cpBody .cpopt[data-modo=sostituisci]'); await page.click('[data-cp=usa]');
    await expect(page.locator('#cpTit')).toHaveText('Sostituire tutti i dati di questo telefono?');
    await expect.poll(() => page.evaluate(() => document.activeElement.dataset.cp)).toBe('annulla');
    await page.keyboard.press('Enter'); await expect(page.locator('#cpModal')).toBeHidden();
    // finestra dell'app con il pulsante rosso: «Annulla» è il primo pulsante e prende il focus (come nella 24c.31)
    await page.evaluate(() => { const b = document.createElement('button'); b.id = 'provaX'; b.textContent = 'Prova'; document.body.append(b);
      b.onclick = () => conferma('Eliminare l’obiettivo Esempio?', 'Elimina', 'danger'); });
    await page.locator('#provaX').focus(); await page.keyboard.press('Enter');
    await expect.poll(() => page.evaluate(() => document.activeElement.textContent)).toBe('Annulla');
    await page.keyboard.press('Enter'); await expect(page.locator('#dlg')).toBeHidden();
    expect(errori).toEqual([]);
  });
  test('il messaggio del Word senza PDF è quello di 02', async () => {
    const fs = require('fs'), path = require('path');
    const s = fs.readFileSync(path.join(__dirname, '..', 'soldirini', 'word.js'), 'utf8');
    expect(s).toContain("'Il Word è su Drive, ma il PDF non è riuscito. Riprova più tardi.'");
    expect(s).not.toContain('Word salvato su Drive;');
  });
});

test.describe('24c.34 · «Malattia pagata» nella finestra e nella pagina del lavoro (D-222 punto 1)', () => {
  const SETT = '{"1":{"da":"09:00","a":"17:00","pausa":""},"2":{"da":"09:00","a":"17:00","pausa":""},"3":{"da":"09:00","a":"17:00","pausa":""},"4":{"da":"09:00","a":"17:00","pausa":""},"5":{"da":"09:00","a":"17:00","pausa":""}}';
  async function lavoro(page, mal) {
    await page.evaluate(([mal, sett]) => { const l = Stip15.nuovoLavoro('fisso'); l.pagaMese = 'stesso'; l.id = 'lm'; l.nome = 'Ufficio Esempio'; l.paga = { tipo: 'mensile', importo: '1800', divisore: 168 }; l.dal = '2026-01-01'; l.al = '';
      l.settimana = JSON.parse(sett); if (mal === undefined) delete l.assPagate; else l.assPagate = { ferie: true, permessi: true, malattia: mal, chiuso: false };
      const tm = l.tipi.find(x => x.cat === 'malattia');
      D().lavori = { lm: l }; D().turni = {}; for (const d of ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06']) { const id = uid(); D().turni[id] = { id, lid: 'lm', data: d, tipo: tm.id, da: '', a: '', pausa: '', ore: '', nota: '', updatedAt: 1 }; }
      changed(); tab = 'pro'; render(); }, [mal, SETT]);
  }
  const apriLav = async page => { await page.evaluate(() => { tab = 'pro'; render(); document.querySelector('[data-lav="lm"]').click(); }); await page.locator('#lvApBox summary').click(); };
  const scheda = async page => { await page.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); cur = '2026-03'; rieMode = 'mese'; tab = 'rie'; render(); vaiA('dlav');
    document.querySelectorAll('#rieLav details').forEach(d => { d.open = true; }); }); return page.locator('#rieLav details.lavcard'); };
  test('tre voci con la frase grigia di ciascuna; «Solo la parte INPS» si salva come \'inps\' e si riapre uguale; riga nella pagina del lavoro', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await lavoro(page, undefined); await apriLav(page);
    const s = page.locator('#lvAp-malattia');
    await expect(s.locator('option')).toHaveText(['Sì, tutta', 'Solo la parte INPS', 'No']);
    expect(await s.inputValue()).toBe('si'); // campo mancante = «Sì, tutta» (D-117)
    await expect(s).toHaveAttribute('aria-describedby', 'lvApN-malattia');
    await expect(page.locator('#lvApN-malattia')).toHaveText('Il datore di lavoro paga la malattia per intero: la stima dello stipendio non cambia.');
    await expect(page.locator('#lvApNota + p')).toHaveText('Per la malattia puoi scegliere anche «Solo la parte INPS».');
    await s.selectOption('no'); await expect(page.locator('#lvApN-malattia')).toHaveText('I giorni di malattia non sono pagati: non entrano nella stima dello stipendio.');
    await s.selectOption('inps');
    await expect(page.locator('#lvApN-malattia')).toHaveText('Conta solo quello che paga l’INPS: niente per i primi 3 giorni di ogni malattia, poi il 50% fino al 20° giorno e il 66,66% dal 21°. Se il tuo contratto integra, scegli «Sì, tutta».');
    await page.click('#lvSave'); await expect(page.locator('#lvModal')).toBeHidden();
    expect(await page.evaluate(() => D().lavori.lm.assPagate)).toEqual({ ferie: true, permessi: true, malattia: 'inps', chiuso: false });
    await apriLav(page); expect(await s.inputValue()).toBe('inps');
    await expect(page.locator('#lvApN-malattia')).toContainText('Conta solo quello che paga l’INPS');
    // pagina del lavoro, marzo 2026 (caso MAL-1 di 04): lordo 1.560,00 e la riga che dice quanto toglie
    const c = await scheda(page);
    await expect(c).toContainText('Lordo stimato1.560,00 €');
    await expect(c.locator('p', { hasText: 'Malattia di' })).toHaveText('Malattia di 5 giorni: la stima toglie 240,00 €, perché paga solo l’INPS.');
    await expect(c.locator('p', { hasText: 'Malattia di' }).locator('.tnum')).toHaveCSS('font-variant-numeric', 'tabular-nums');
    // aprile, senza malattia: nessuna riga
    await page.evaluate(() => { cur = '2026-04'; render(); vaiA('dlav'); });
    await expect(page.locator('#rieLav details.lavcard p', { hasText: 'Malattia' })).toHaveCount(0);
    expect(errori).toEqual([]);
  });
  test('«Sì, tutta» e «No» come prima: nessuna riga nuova, malattia true/false nel dato', async ({ browser }) => {
    const { page } = await telefono(browser);
    for (const [mal, valore, lordo] of [[true, 'si', '1.800,00'], [false, 'no', '1.371,43']]) {
      await lavoro(page, mal); await apriLav(page);
      expect(await page.locator('#lvAp-malattia').inputValue()).toBe(valore);
      await page.click('#lvSave'); await expect(page.locator('#lvModal')).toBeHidden();
      expect(await page.evaluate(() => D().lavori.lm.assPagate.malattia)).toBe(mal);
      const c = await scheda(page);
      await expect(c).toContainText('Lordo stimato' + lordo + ' €');
      await expect(c.locator('p', { hasText: 'Malattia di' })).toHaveCount(0);
    }
  });
});
