// 24c.31 · D-221: messaggi d'errore chiari (U1), finestre dell'app al posto di confirm() (U2), verbi sui pulsanti (U3),
// focus nelle finestre (U4). Solo dati inventati (D-089).
const fs = require('fs');
const path = require('path');
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');

async function telefono(browser, o = {}) {
  const d = await nuovoDispositivo(browser, Object.assign({ drive: new DriveFinto(), ora: '2026-11-16T10:00:00+01:00', telefono: true }, o.tema ? { contesto: { colorScheme: o.tema } } : {}));
  const avvisi = []; d.page.on('console', m => { if (m.type() === 'warning') avvisi.push(m.text()); });
  const finestre = []; d.page.on('dialog', x => { finestre.push(x.message()); x.dismiss(); }); // nessuna finestra del browser
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && Archivio.avviata); await dopoAvvio(d.page);
  return Object.assign(d, { avvisi, finestre });
}
const INGLESE = /\b(failed|fetch|error|network|forbidden|not found|quota|exceeded|undefined|invalid|exception|the|request)\b/i;

test.describe('24c.31 · messaggi d\'errore (U1)', () => {
  test('E1 · rete giù verso Drive: messaggio in italiano con «riprova», niente inglese; il testo tecnico solo nella console', async ({ browser }) => {
    const { page, errori, avvisi, finestre } = await telefono(browser);
    await page.route(/https:\/\/www\.googleapis\.com\/drive\//, r => r.abort('internetdisconnected'));
    await page.evaluate(() => { login(); });
    const t = page.locator('#toast'); await expect(t).toHaveText('Non riesco a collegarmi. Controlla la connessione e riprova.');
    expect(await t.textContent()).not.toMatch(INGLESE);
    await expect.poll(() => avvisi.some(a => /Failed to fetch/i.test(a))).toBe(true); // il testo tecnico resta nella console
    // la stessa regola per gli errori di Google Drive: 403 con la quota, 404, 500
    await page.unroute(/https:\/\/www\.googleapis\.com\/drive\//);
    for (const [st, corpo, atteso] of [
      [403, { error: { message: 'The user\'s Drive storage quota has been exceeded.', errors: [{ reason: 'storageQuotaExceeded' }] } }, 'Google Drive è pieno: libera un po’ di spazio e riprova.'],
      [404, { error: { message: 'File not found: x.' } }, 'Non trovo il file su Google Drive: forse è stato spostato o eliminato. Controllalo in Drive e riprova.'],
      [503, { error: { message: 'Backend Error' } }, 'Google è occupato in questo momento. Riprova tra qualche minuto.']]) {
      await page.route(/https:\/\/www\.googleapis\.com\/drive\/v3\/about/, r => r.fulfill({ status: st, contentType: 'application/json', body: JSON.stringify(corpo) }));
      await page.evaluate(() => { document.getElementById('toast').textContent = ''; login(); });
      await expect(t).toHaveText(atteso); expect(atteso).not.toMatch(INGLESE);
      await page.unroute(/https:\/\/www\.googleapis\.com\/drive\/v3\/about/);
    }
    expect(finestre).toEqual([]); expect(errori).toEqual([]);
  });

  test('E1b · errMsg: messaggi dell\'app come sono, gli altri tradotti; al massimo 2 frasi; mai il testo del browser', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const r = await page.evaluate(() => {
      const ex = (n, m) => { const e = new Error(m); e.name = n; return e; };
      return {
        app: errMsg(new ErrApp('Manca la cartella Soldirini.')),
        auth: errMsg(new AuthErr('Accesso a Google scaduto. Accedi di nuovo da Impostazioni → Account.')),
        tempo: errMsg(new TempoErr('Google Drive non risponde: riprova più tardi.')),
        rete: errMsg(new TypeError('Failed to fetch')),
        pdf: errMsg(ex('InvalidPDFException', 'Invalid PDF structure.'), 'file'),
        pw: errMsg(ex('PasswordException', 'No password given'), 'file'),
        zip: errMsg(new Error('End of data reached (data length = 0, asked index = 4). Corrupted zip ?'), 'file'),
        gen: errMsg(new RangeError('Invalid array length')),
        script: errMsg(new Error('Non riesco a caricare https://accounts.google.com/gsi/client')),
        http401: errMsg(Object.assign(new Error('Google Calendar (401): Invalid Credentials'), { status: 401 })),
        stringa: errMsg('qualcosa'),
      };
    });
    expect(r).toEqual({
      app: 'Manca la cartella Soldirini.',
      auth: 'Accesso a Google scaduto. Accedi di nuovo da Impostazioni → Account.',
      tempo: 'Google Drive non risponde: riprova più tardi.',
      rete: 'Non riesco a collegarmi. Controlla la connessione e riprova.',
      pdf: 'Il file non si apre. Prova con un altro PDF o con una foto più nitida.',
      pw: 'Il PDF è protetto da una password: salvalo senza password e riprova.',
      zip: 'Il file non si apre. Prova con un altro PDF o con una foto più nitida.',
      gen: 'L’operazione non è riuscita. Riprova tra poco; se succede ancora, chiudi e riapri Soldirini.',
      script: 'Non riesco a collegarmi. Controlla la connessione e riprova.',
      http401: 'Accesso a Google scaduto. Accedi di nuovo da Impostazioni → Account.',
      stringa: 'L’operazione non è riuscita. Riprova tra poco; se succede ancora, chiudi e riapri Soldirini.',
    });
    for (const m of Object.values(await page.evaluate(() => ERR_MSG))) { expect(m).not.toMatch(INGLESE); expect(m.split(/[.!?](\s|$)/).filter(x => x && x.trim()).length).toBeLessThanOrEqual(2); }
    // tutti i messaggi dell'app scritti con throw sono ErrApp, tranne i codici interni
    const dir = path.join(__dirname, '..', 'soldirini');
    for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js'))) {
      const s = fs.readFileSync(path.join(dir, f), 'utf8');
      for (const m of s.matchAll(/throw new Error\(\s*(['`])([^'`]*)/g)) expect(`${f}: ${m[2]}`).toMatch(/: (mese diverso|non caricato|offline|rovinato|nessuna immagine|Modello mancante|PenCalc mancante)/);
    }
    expect(errori).toEqual([]);
  });
});

test.describe('24c.31 · finestre dell\'app al posto di quelle del browser (U2)', () => {
  test('E2 · «Esci» con modifiche non salvate: finestre dell\'app, «Annulla» non esce, «Esci e perdi le modifiche» rosso esce', async ({ browser }) => {
    const { page, errori, finestre } = await telefono(browser);
    const conto = () => page.evaluate(() => !!DB.meta.account);
    const dlg = page.locator('#dlg'), btn = page.locator('#dlgBtns button');
    // senza modifiche: una domanda sola
    await page.evaluate(() => { logout(); });
    await expect(dlg.locator('#dlgMsg')).toHaveText('Uscire da questo account?I dati salvati su Google Drive restano lì.');
    await expect(btn).toHaveText(['Annulla', 'Esci']); await expect(dlg.locator('[role="alertdialog"]')).toHaveAttribute('aria-modal', 'true');
    await btn.filter({ hasText: 'Annulla' }).click(); await expect(dlg).toBeHidden(); expect(await conto()).toBe(true);
    // con modifiche non ancora su Drive: seconda domanda con il pulsante rosso
    await page.evaluate(() => { DB.meta.seq = DB.meta.synced + 2; });
    await page.evaluate(() => { logout(); }); await btn.filter({ hasText: /^Esci$/ }).click();
    await expect(dlg.locator('#dlgMsg')).toHaveText('Ci sono modifiche non ancora salvate su Google DriveSe esci ora, le perdi.');
    await expect(btn).toHaveText(['Annulla', 'Esci e perdi le modifiche']); await expect(btn.nth(1)).toHaveClass(/danger/);
    await btn.filter({ hasText: 'Annulla' }).click(); await expect(dlg).toBeHidden(); expect(await conto()).toBe(true);
    await page.evaluate(() => { logout(); }); await btn.filter({ hasText: /^Esci$/ }).click(); await btn.filter({ hasText: 'Esci e perdi le modifiche' }).click();
    await expect.poll(conto).toBe(false);
    expect(finestre).toEqual([]); expect(errori).toEqual([]);
  });

  test('E2b · cambio account: «Cambia account» / «Annulla»; con «Annulla» resta l\'account di prima', async ({ browser }) => {
    const { page, errori, finestre } = await telefono(browser);
    const prima = await page.evaluate(() => { const vero = DB.meta.account.email; DB.meta.account = { email: 'altro.esempio@example.com', name: 'Altro' }; return vero; });
    await page.evaluate(() => { login(); });
    await expect(page.locator('#dlgMsg')).toHaveText(`Cambiare account?Prima eri collegato come altro.esempio@example.com. Passando a ${prima}, i dati su questo telefono vengono sostituiti con quelli del nuovo account.`);
    await expect(page.locator('#dlgBtns button')).toHaveText(['Annulla', 'Cambia account']);
    await page.locator('#dlgBtns button', { hasText: 'Annulla' }).click();
    await expect.poll(() => page.evaluate(() => DB.meta.account.email)).toBe('altro.esempio@example.com');
    expect(finestre).toEqual([]); expect(errori).toEqual([]);
  });
});

test.describe('24c.31 · verbi sui pulsanti (U3)', () => {
  const VIETATI = /^(ok|continua|invia|procedi)$/i;
  test('E3 · nessun pulsante «Ok», «Continua», «Invia», «Procedi» nel codice e nelle pagine', async ({ browser }) => {
    const dir = path.join(__dirname, '..', 'soldirini');
    for (const f of [...fs.readdirSync(dir).filter(f => f.endsWith('.js')), 'index.html']) {
      const s = fs.readFileSync(path.join(dir, f), 'utf8');
      // 62 (02, revisione del primo avvio): nelle pagine 1 e 2 del primo avvio resta «Continua», come sulla tela approvata da Ste
      const vietati = (s.match(/>\s*(Ok|OK|Continua|Invia|Procedi)\s*<\/button>/g) || []).filter(m => !(f === 'primoavvio.js' && /Continua/.test(m)));
      expect(vietati, f).toEqual([]);
      if (f === 'primoavvio.js') expect((s.match(/>Continua<\/button>/g) || []).length).toBe(2);
      expect(s.match(/t:\s*'(Ok|OK|Continua|Invia|Procedi)'/g), f).toBeNull();
      expect(s.match(/conferma\([^;]*,\s*'(Ok|OK|Continua|Invia|Procedi)'\)/g), f).toBeNull();
    }
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => { const p = nuovoProgetto(); p.nome = 'Squadra Esempio';
      Object.assign(p.rimborso, { attivo: true, origine: 'Comune Esempio', tariffa: 0.37, luoghi: [{ id: 'lA', nome: 'Palestra Esempio A', km: 12.4 }] });
      Object.assign(p.ore, { attivo: true, tariffa: 13.37, ritenuta: 20, fasce: [{ id: 'f1', nome: 'Sera', da: '19:00', a: '21:00' }] });
      D().progetti[p.id] = p; const e = Object.assign(defaultsEv(p), { id: 'e1', data: '2026-11-11', created: 1, updatedAt: 1, spese: [] }); D().eventi.e1 = e; changed(); });
    const visti = new Set();
    const guarda = async () => { for (const t of await page.locator('button:visible').allTextContents()) { visti.add(t.trim()); expect(t.trim(), 'pulsante').not.toMatch(VIETATI); } };
    for (const [t, sub] of [['cal'], ['rie'], ['pro'], ['rie', 'drim'], ['rie', 'drit'], ['rie', 'tas']]) {
      await page.evaluate(([t, s]) => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); tab = t; cur = '2026-11'; render(); if (s) vaiA(s); }, [t, sub]);
      await page.waitForTimeout(300); await page.evaluate(() => document.querySelectorAll('#v-rie details,#v-pro details,main details').forEach(d => d.open = true)); await guarda();
    }
    expect([...visti]).toEqual(expect.arrayContaining(['Manda il PDF']));
    expect(errori).toEqual([]);
  });
});

test.describe('24c.31 · focus nelle finestre (U4)', () => {
  test('E4 · tre finestre aperte da tastiera: il focus entra, con Tab resta dentro, con Esc torna al pulsante di partenza', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => { const p = nuovoProgetto(); p.nome = 'Squadra Esempio'; D().progetti[p.id] = p; changed(); tab = 'cal'; render(); });
    // tutte le finestre hanno il ruolo e aria-modal
    const ruoli = await page.locator('.modal').evaluateAll(L => L.map(m => { const s = m.querySelector('[role="dialog"],[role="alertdialog"]'); return [m.id, !!s && s.getAttribute('aria-modal') === 'true' && !!(s.getAttribute('aria-labelledby') || s.getAttribute('aria-label'))]; }));
    expect(ruoli.length).toBe(52); // 77: spese dell'attività (spaModal) e spesa (spfModal); 76: casa (csModal); 74: mantenimento ricevuto (maModal); 73: bonus casa (casaModal); 69: spesa da detrarre (altreModal); voce 10: interessi (irModal); voce 5: tutte le scadenze (sczModal) e bollo auto (bolModal); voce 4: assegno unico (auModal); 50: familiare a carico (famModal); 38: domanda «Spese dalla banca» (lbModal) ed elenco (sbModal); v30: nota di credito (ncModal); v28: fattura da allegare (fzModal); v27: fattura (faModal), anteprima (faPrev), cliente (clModal); v25: «Ho già Soldirini» (paHoModal); 24c.39: «Segna ore pagate» (boModal); 24c.43: stima delle spese (stModal) e spesa da confermare (vlModal)
    expect(ruoli.filter(([, ok]) => !ok)).toEqual([]);
    const dentro = id => page.evaluate(id => document.getElementById(id).contains(document.activeElement), id);
    for (const [apri, finestra, prima] of [['#fab', 'evModal', () => {}], ['#listBtn', 'listModal', () => {}], ['#projNew', 'pjModal', () => page.evaluate(() => { tab = 'pro'; render(); let d = $('projNew'); while ((d = d.parentElement && d.parentElement.closest('details'))) d.open = true; })]]) {
      // il pulsante deve avere davvero il focus prima di Invio (la sezione Progetti si apre appena prima)
      await expect(async () => {
        await prima(); await page.locator(apri).focus(); await expect(page.locator(apri)).toBeFocused({ timeout: 1000 });
        await page.keyboard.press('Enter'); await expect(page.locator('#' + finestra)).toBeVisible({ timeout: 1500 });
      }).toPass({ timeout: 15000 });
      await expect.poll(() => dentro(finestra)).toBe(true);
      for (let i = 0; i < 25; i++) { await page.keyboard.press('Tab'); expect(await dentro(finestra), `${finestra} Tab ${i}`).toBe(true); }
      for (let i = 0; i < 25; i++) { await page.keyboard.press('Shift+Tab'); expect(await dentro(finestra), `${finestra} Shift+Tab ${i}`).toBe(true); }
      await page.keyboard.press('Escape'); await expect(page.locator('#' + finestra)).toBeHidden();
      await expect.poll(() => page.evaluate(sel => document.activeElement === document.querySelector(sel), apri)).toBe(true);
    }
    // una domanda sopra una finestra: Tab resta nella domanda, poi il focus torna nella finestra di sotto
    await expect(async () => {
      await page.evaluate(() => { let d = $('projNew'); while ((d = d.parentElement && d.parentElement.closest('details'))) d.open = true; });
      await page.locator('#projNew').focus(); await expect(page.locator('#projNew')).toBeFocused({ timeout: 1000 });
      await page.keyboard.press('Enter'); await expect(page.locator('#pjModal')).toBeVisible({ timeout: 1500 });
    }).toPass({ timeout: 15000 });
    // il focus deve essere già entrato nella finestra, come quando la domanda arriva da un pulsante della finestra
    await expect.poll(() => dentro('pjModal')).toBe(true);
    await page.evaluate(() => { conferma('Domanda di prova?', 'Togli'); });
    await expect.poll(() => dentro('dlg')).toBe(true);
    for (let i = 0; i < 6; i++) { await page.keyboard.press('Tab'); expect(await dentro('dlg')).toBe(true); }
    await page.locator('#dlgBtns button', { hasText: 'Annulla' }).press('Enter'); await expect(page.locator('#dlg')).toBeHidden();
    await expect.poll(() => dentro('pjModal')).toBe(true);
    expect(errori).toEqual([]);
  });
});
