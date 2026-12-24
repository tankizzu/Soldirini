// v23 "Ordine, leggibilità e consenso" (compito 01-sviluppo-v23.md, D-010, D-017, D-024, D-043, D-045).
// Tutti i dati sono inventati.
const { test, expect } = require('./helpers/prova');
const { DriveFinto, CalendarFinto, nuovoDispositivo, accedi, tocca } = require('./helpers/app');

// prove-data (03/12/2026): orologio fisso del telefono. Prima «oggi» era la data UTC della macchina, mentre l'app usa l'ora di
// Roma: tra mezzanotte e l'una (le due d'estate) le date non coincidevano.
const ORA = '2026-12-03T10:00:00+01:00';
const oggi = () => ORA.slice(0, 10);
async function conLavoro(page, modo = 'turni', nome = 'Reparto di prova') {
  return page.evaluate(([modo, nome]) => { const l = Stip15.nuovoLavoro(modo); l.nome = nome; l.dal = '2026-01-01';
    if (modo === 'fisso') for (const d of [1, 2, 3, 4, 5]) l.settimana[d] = { da: '09:00', a: '17:00', pausa: '60' };
    D().lavori[l.id] = l; changed(); render(); return l.id; }, [modo, nome]);
}
const aperte = (page, sel) => page.evaluate(s => [...document.querySelectorAll(s + ' details')].filter(d => d.open).length, sel);

// ================= A. sezioni chiuse a ogni apertura (D-010) =================
test.describe('A · sezioni chiuse a ogni apertura', () => {
  test('Impostazioni: all\'apertura nessuna sezione è aperta; riaprendo la pagina si richiudono', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: ORA, drive: new DriveFinto() });
    await accedi(page);
    await page.click('nav [data-tab=pro]');
    expect(await aperte(page, '#v-pro')).toBe(0);
    await tocca(page.locator('#foldLav > summary'));
    // 62 (tela R7): ogni sezione è una pagina; si torna all'elenco col tondo sopra «Impostazioni» (o con Indietro)
    await page.click('#tondoImp'); await expect(page.locator('#foldLav')).not.toHaveAttribute('open', '');
    await tocca(page.locator('#foldFix > summary'));
    expect(await aperte(page, '#v-pro')).toBe(1);
    await expect(page.locator('#foldFix')).toHaveAttribute('open', '');
    await page.evaluate(() => render()); // un aggiornamento mentre resto nella pagina non la richiude
    expect(await aperte(page, '#v-pro')).toBe(1);
    // il foglio copre la barra: si cambia pagina con Indietro del telefono, che chiude il foglio, e poi la barra
    await page.goBack(); await expect(page.locator('#foldFix')).not.toHaveAttribute('open', '');
    await tocca(page.locator('#foldFix > summary'));
    await page.evaluate(() => vaiA('cal')); await page.click('nav [data-tab=pro]');
    expect(await aperte(page, '#v-pro')).toBe(0);
    // le vecchie memorie non ci sono più, né sul telefono né nei dati
    expect(await page.evaluate(() => [localStorage.getItem('soldirini-sez'), localStorage.getItem('soldirini-foldpro'), DB.meta.fold ?? null])).toEqual([null, null, null]);
    expect(errori).toEqual([]);
  });

  test('Riepilogo: i riquadri partono chiusi, restano aperti durante la visita e si richiudono riaprendo l\'app', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { ora: ORA, drive: new DriveFinto() });
    await accedi(page); await conLavoro(page, 'fisso', 'Ufficio di prova');
    // 24b.1 (D-098): le sezioni del lavoro sono nella pagina "Lavoro dipendente" del Riepilogo
    await page.click('nav [data-tab=rie]'); await page.evaluate(() => vaiA('dlav'));
    // 24b.2 (D-099 punto 4): all'arrivo nella pagina tutte le sezioni sono chiuse, anche la principale
    await expect(page.locator('#v-dlav details.fold').first()).toBeVisible();
    expect(await aperte(page, '#v-dlav')).toBe(0);
    await tocca(page.locator('#v-dlav details.fold > summary').first());
    expect(await aperte(page, '#v-dlav')).toBe(1);
    await page.evaluate(() => render());
    expect(await aperte(page, '#v-dlav')).toBe(1);
    // una vecchia memoria (versioni precedenti) viene tolta all'avvio
    await page.evaluate(() => { DB.meta.fold = { 'rie:x': true }; persist(); localStorage.setItem('soldirini-sez', '{"lav":true}'); });
    await page.reload(); await page.waitForFunction(() => typeof Pensione === 'object');
    await page.click('nav [data-tab=rie]'); await page.evaluate(() => vaiA('dlav'));
    expect(await aperte(page, '#v-dlav')).toBe(0);
    expect(await page.evaluate(() => [DB.meta.fold ?? null, localStorage.getItem('soldirini-sez')])).toEqual([null, null]);
  });

  test('Nuova attività: sezioni chiuse; modificando un\'attività si apre solo quella in modifica', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { ora: ORA, drive: new DriveFinto() });
    await accedi(page); await conLavoro(page);
    await page.evaluate(d => openEv([d]), oggi());
    expect(await aperte(page, '#evModal')).toBe(1); // 62 (02): all'apertura è accesa solo Spesa
    await page.locator('[data-cosa="secLav"]').click(); await page.click('#evClose');
    await page.evaluate(d => openEv([d]), oggi());
    expect(await aperte(page, '#evModal')).toBe(1); // non ricorda la volta prima
  });

  test('Nuova attività: si salva ciò che è compilato nei riquadri accesi (34: spegnerne uno scritto chiede prima); la sezione con un errore resta aperta', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { ora: ORA, drive: new DriveFinto() });
    await accedi(page); const lid = await conLavoro(page);
    const d = oggi();
    await page.evaluate(d => openEv([d]), d);
    // 34 (02, revisione R3): spegnere un riquadro con qualcosa di scritto chiede prima («Annulla» lo lascia acceso), così niente si perde
    // senza avviso (lo scopo di D-017 n. 10); un solo «Salva» salva tutti i riquadri accesi
    await page.locator('[data-cosa="secLav"]').click();
    await page.click('#evLav [data-lt]:not([data-lt=""])');
    await page.fill('#spPImp', '4,50'); // 62: Spesa è già accesa
    await page.locator('[data-cosa="secSpese"]').click();
    await expect(page.locator('#dlgMsg')).toHaveText('Togliere quello che hai scritto in Spesa?');
    await page.click('#dlgBtns button:has-text("Annulla")');
    await expect(page.locator('[data-cosa="secSpese"]')).toHaveAttribute('aria-pressed', 'true'); await expect(page.locator('#spPImp')).toHaveValue('4,50');
    await page.click('#evSave');
    await expect(page.locator('#evModal')).toBeHidden();
    const r = await page.evaluate(([lid, d]) => [turniDi(lid).filter(t => t.data === d).length, Object.values(D().spesePers || {}).filter(s => s.data === d).map(s => s.importo)], [lid, d]);
    expect(r).toEqual([1, [4.5]]);
    // errore: "Orario diverso" senza orario né ore → la sezione Lavoro si riapre da sola
    await page.evaluate(d => openEv([d]), d);
    await page.locator('[data-cosa="secLav"]').click(); // 24c.52 · punto 5: sezioni sempre chiuse, si aprono col tocco
    await page.click('#evLav [data-lt=""]');
    await page.click('#evSave');
    await expect(page.locator('#secLav')).toHaveAttribute('open', '');
    await expect(page.locator('#evModal')).toBeVisible();
  });

  test('finestra Lavoro e finestra Progetto: sezioni chiuse a ogni apertura', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { ora: ORA, drive: new DriveFinto() });
    await accedi(page); const lid = await conLavoro(page, 'fisso');
    await page.evaluate(id => { tab = 'pro'; render(); document.querySelector(`[data-lav="${id}"]`).click(); }, lid);
    await expect(page.locator('#lvModal')).toBeVisible();
    expect(await aperte(page, '#lvModal')).toBe(0);
    await page.locator('#lvPagaBox > summary').click(); await page.click('#lvClose');
    await page.evaluate(id => document.querySelector(`[data-lav="${id}"]`).click(), lid);
    expect(await aperte(page, '#lvModal')).toBe(0);
    await page.click('#lvClose');
    await page.evaluate(() => openProj(null));
    await expect(page.locator('#pjModal')).toBeVisible();
    await page.evaluate(() => document.querySelectorAll('#pjModal details').forEach(d => d.open = true));
    await page.click('#pjClose');
    await page.evaluate(() => openProj(null));
    expect(await aperte(page, '#pjModal')).toBe(0);
  });
});

// ================= B. contrasti e tocchi =================
test.describe('B · contrasti e tocchi', () => {
  test('a 390 px i comandi piccoli misurano almeno 44 × 44 px', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { ora: ORA, drive: new DriveFinto() });
    await accedi(page); await conLavoro(page);
    const misura = sel => page.evaluate(s => [...document.querySelectorAll(s)].filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return [s, Math.round(r.width), Math.round(r.height)]; }), sel);
    let tutti = [];
    for (const s of ['nav.tabs button', '#prev', '#next', '#listBtn', '#oggi', '#occhio', '#sync']) tutti = tutti.concat(await misura(s));
    await page.evaluate(d => openEv([d]), oggi());
    await page.locator('[data-cosa="secSpese"]').click(); await page.locator('[data-cosa="secLav"]').click();
    for (const s of ['#evClose', '#evModal .spcats .chip', '#evLav .chip', '#evFotoBtn']) tutti = tutti.concat(await misura(s));
    await page.click('#evClose');
    await page.evaluate(() => openProj(null));
    for (const s of ['#pjColori .sw', '#pjClose']) tutti = tutti.concat(await misura(s));
    expect(tutti.length).toBeGreaterThan(20);
    const piccoli = tutti.filter(([, w, h]) => w < 44 || h < 44);
    expect(piccoli).toEqual([]);
  });

  test('contrasti nei due temi: testo ≥ 4,5:1, bordo dei campi ≥ 3:1', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { ora: ORA, drive: new DriveFinto() });
    await accedi(page);
    for (const tema of ['light', 'dark']) {
      const r = await page.evaluate(async t => {
        document.documentElement.dataset.theme = t; document.body.style.transition = 'none';
        await new Promise(r => setTimeout(r, 400));
        const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
        // colore reale come lo vede l'occhio: dipinto sopra lo sfondo (gestisce trasparenze e ogni formato di colore)
        const rgb = (s, sotto) => { cv.clearRect(0, 0, 1, 1); for (const c of [getComputedStyle(document.documentElement).getPropertyValue('--card').trim(), ...(sotto ? [`rgb(${sotto.join(',')})`] : []), s]) { cv.fillStyle = '#000'; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); } return [...cv.getImageData(0, 0, 1, 1).data].slice(0, 3); };
        const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        const ctr = (a, b) => { const B = rgb(b); const [x, y] = [lum(rgb(a, B)), lum(B)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
        const card = getComputedStyle(document.documentElement).getPropertyValue('--card').trim();
        const fondo = el => { for (let p = el; p; p = p.parentElement) { const b = getComputedStyle(p).backgroundColor; if (b !== 'rgba(0, 0, 0, 0)' && b !== 'transparent') return b; } return getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(); };
        const prova = html => { const d = document.createElement('div'); d.className = 'card'; d.innerHTML = html; document.querySelector('main').appendChild(d); return d; };
        const box = prova('<span class="bdg ok">✓ salvata</span><span class="bdg warn">⚠ da completare</span><b style="color:var(--err)">errore</b><b style="color:var(--ok)">ok</b><input id="zzIn">');
        const cs = sel => getComputedStyle(box.querySelector(sel));
        const tab = document.querySelector('nav.tabs button.on');
        const out = {
          ok: ctr(cs('.bdg.ok').color, cs('.bdg.ok').backgroundColor), warn: ctr(cs('.bdg.warn').color, cs('.bdg.warn').backgroundColor),
          err: ctr(cs('[style*="--err"]').color, card), okTesto: ctr(cs('[style*="--ok"]').color, card),
          tab: ctr(getComputedStyle(tab).color, document.body.classList.contains('goccia') ? getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() : fondo(tab)), // 78.3: con la goccia la pillola la disegna il canvas con --ink
          bordo: ctr(cs('#zzIn').borderTopColor, card) };
        box.remove(); return out; }, tema);
      for (const k of ['ok', 'warn', 'err', 'okTesto', 'tab']) expect(r[k], `${tema} ${k}`).toBeGreaterThanOrEqual(4.5);
      expect(r.bordo, `${tema} bordo`).toBeGreaterThanOrEqual(3);
    }
  });
});

// ================= C. consenso Google Calendar e malattia come "Assenza" =================
test.describe('C · Google Calendar', () => {
  // in Impostazioni il riquadro "Google Calendar" è una sezione che parte chiusa (v23, D-010): la apro come farebbe l'utente
  async function apriCardGcal(page) {
    // 24c.20 (D-182): Google Calendar è una sezione dentro Account: si aprono le due, una dopo l'altra
    for (const sel of ['details.fold:has(#gcalBody)', '#accCal'])
      if (await page.locator(sel).getAttribute('open') === null) await page.locator(sel + ' > summary').click();
  }
  async function apriConsenso(page) {
    // 54: con un foglio delle Impostazioni aperto la barra in basso è coperta, come per la persona: prima lo chiudo
    if (await page.locator('#v-pro details.fold[open]').count()) await page.keyboard.press('Escape');
    await page.click('nav [data-tab=pro]');
    await apriCardGcal(page);
    await page.click('#gcalOn');
    await expect(page.locator('#gcModal')).toBeVisible();
  }

  test('finestra di consenso vera, con i blocchi visibili, pulsanti da 44 px non preselezionati; "Non ora" non cambia niente', async ({ browser }) => {
    const calendar = new CalendarFinto();
    const { page, errori } = await nuovoDispositivo(browser, { ora: ORA, drive: new DriveFinto(), calendar });
    await accedi(page);
    await apriConsenso(page);
    const dlg = page.locator('#gcModal [role=dialog]');
    await expect(dlg).toHaveAttribute('aria-labelledby', 'gcTit');
    await expect(page.locator('#gcTit')).toHaveText('Collegare Google Calendar?');
    for (const t of ['Cosa fa', 'Cosa non fa', 'Da sapere', 'Puoi tornare indietro quando vuoi']) await expect(dlg.getByRole('heading', { name: t })).toBeVisible();
    await expect(dlg).toContainText('comprese ferie, permessi e assenze');
    await expect(dlg).toContainText('I giorni di malattia, infortunio e maternità compaiono come «Assenza»');
    await expect(dlg.getByRole('link', { name: 'Leggi l’informativa privacy' })).toHaveAttribute('href', 'privacy.html');
    for (const id of ['#gcNo', '#gcSi']) expect((await page.locator(id).boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => ['gcSi', 'gcNo'].includes(document.activeElement?.id))).toBe(false);
    await page.click('#gcNo');
    await expect(page.locator('#gcModal')).toBeHidden();
    expect(await page.evaluate(() => !!(D().gcal?.cfg?.attivo))).toBe(false);
    expect(calendar.registro).toEqual([]);
    expect(errori).toEqual([]);
  });

  test('senza accesso: la finestra chiede di accedere con Google', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { ora: ORA });
    await apriConsenso(page);
    await expect(page.locator('#gcNoAcc')).toHaveText('Per usare Google Calendar devi prima accedere con Google.');
    await expect(page.locator('#gcSi')).toHaveText('Accedi con Google');
  });

  test('schermata di Google chiusa o permesso negato: messaggio chiaro, Calendar resta spento', async ({ browser }) => {
    const calendar = new CalendarFinto();
    const { page } = await nuovoDispositivo(browser, { ora: ORA, drive: new DriveFinto(), calendar });
    await accedi(page);
    for (const rifiuto of ['popup_closed', 'access_denied']) {
      await page.evaluate(r => { window.__gsiRifiuto = r; }, rifiuto);
      await apriConsenso(page);
      await page.click('#gcSi');
      await expect(page.locator('#toast')).toHaveText('Non hai dato il permesso: Google Calendar resta spento. Puoi riprovare quando vuoi.');
      expect(await page.evaluate(() => !!(D().gcal?.cfg?.attivo))).toBe(false);
    }
    expect(calendar.registro).toEqual([]);
  });

  test('malattia: di base "Assenza" senza note; con la scelta in Impostazioni diventa "Malattia"', async ({ browser }) => {
    const calendar = new CalendarFinto();
    const { page, errori } = await nuovoDispositivo(browser, { ora: ORA, drive: new DriveFinto(), calendar });
    await accedi(page);
    const lid = await conLavoro(page);
    const d = oggi();
    await page.evaluate(([lid, d]) => { const l = D().lavori[lid]; const t = l.tipi.find(x => x.nome === 'Malattia');
      const id = uid(); D().turni = D().turni || {}; D().turni[id] = { id, lid, data: d, tipo: t.id, da: '', a: '', pausa: '', ore: '', nota: 'febbre', updatedAt: Date.now() }; changed(); }, [lid, d]);
    await apriConsenso(page);
    await page.click('#gcSi');
    await expect(page.locator('#toast')).toContainText(/Google Calendar attivo: \d+ attivit/);
    const eventi = () => Object.values(calendar.cal).flatMap(c => Object.values(c.ev));
    let mal = eventi().filter(e => e.start.date === d || (e.start.dateTime || '').startsWith(d));
    expect(mal.map(e => [e.summary, e.description])).toEqual([['Assenza · Reparto di prova', '']]);
    expect(JSON.stringify(eventi())).not.toMatch(/Malattia|febbre|🤒/);
    // la scelta facoltativa, con conferma
    await apriCardGcal(page);
    await page.locator('#gcalMal').click(); // apre la conferma: il riquadro si ridisegna dopo la scelta
    await expect(page.locator('#dlgMsg')).toContainText('Scrivere il nome di queste assenze nel calendario?');
    await page.getByRole('button', { name: 'Scrivi i nomi' }).click();
    await expect(page.locator('#toast')).toHaveText('Calendario aggiornato: malattia, infortunio e maternità ora hanno il loro nome.');
    mal = eventi().filter(e => e.start.date === d || (e.start.dateTime || '').startsWith(d));
    expect(mal[0].summary).toMatch(/Malattia · Reparto di prova/);
    expect(mal[0].description).toBe('febbre');
    // spegnendola torna "Assenza", senza conferma
    await page.locator('#gcalMal').click();
    await expect(page.locator('#toast')).toHaveText('Calendario aggiornato: malattia, infortunio e maternità ora compaiono come «Assenza».');
    expect(eventi().filter(e => e.start.date === d)[0].summary).toBe('Assenza · Reparto di prova');
    expect(errori).toEqual([]);
  });
});

// ================= D. Turni da foto in "Nuova attività" (D-043) =================
test.describe('D · Turni da foto', () => {
  test('compare con un lavoro a turni e apre la lettura della foto; non compare con solo orario fisso', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { ora: ORA, drive: new DriveFinto() });
    await accedi(page);
    await conLavoro(page, 'fisso', 'Ufficio');
    await page.evaluate(d => openEv([d]), oggi());
    await expect(page.locator('#evFotoBtn')).toBeHidden();
    await page.click('#evClose');
    const lid = await conLavoro(page, 'turni', 'Reparto A');
    await page.evaluate(d => openEv([d]), oggi());
    await expect(page.locator('#evFotoBtn')).toBeVisible();
    await page.click('#evFotoBtn');
    await expect(page.locator('#ftModal')).toBeVisible();
    await expect(page.locator('#evModal')).toBeHidden();
    expect(await page.locator('#ftLav').inputValue()).toBe(lid);
  });

  test('con più lavori a turni chiede quale', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { ora: ORA, drive: new DriveFinto() });
    await accedi(page);
    await conLavoro(page, 'turni', 'Reparto A'); const b = await conLavoro(page, 'turni', 'Reparto B');
    await page.evaluate(d => openEv([d]), oggi());
    await page.click('#evFotoBtn');
    await expect(page.locator('#dlgMsg')).toHaveText('Per quale lavoro sono i turni della foto?');
    await page.getByRole('button', { name: 'Reparto B' }).click();
    await expect(page.locator('#ftModal')).toBeVisible();
    expect(await page.locator('#ftLav').inputValue()).toBe(b);
  });
});
