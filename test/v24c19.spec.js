// 24c.19 (D-183): nella pagina Risparmi ogni sezione si riduce come nel resto dell'app, chiusa a ogni apertura (D-010).
// Solo dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, dopoAvvio } = require('./helpers/app');

async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: '2026-12-20T10:00:00+01:00', telefono: true });
  await d.page.waitForFunction(() => window.Risparmi && window.Archivio && Archivio.avviata);
  await d.page.evaluate(() => { DB.meta.skipWelcome = true; changed(); render(); });
  await dopoAvvio(d.page); // 24c.18: il controllo a tempo di entrate.js è già passato
  return d;
}
const dati = page => page.evaluate(() => {
  D().risparmi = { 'ob:o1': { nome: 'Vacanze', target: '1000', entro: '2027-06', updatedAt: 1 },
    'mv:m1': { data: '2026-12-02', importo: '100', ob: 'o1', nota: '', updatedAt: 1 },
    'mv:m2': { data: '2026-11-10', importo: '50', ob: '', nota: 'prova', updatedAt: 1 } };
  impost().salvaToglie = true; // 24c.58: avviso «Novità» già dato (non deve ridisegnare la pagina a metà prova)
  changed(); vaiA('ris'); });
const sezioni = page => page.locator('#risBody > details.fold');
const sezione = (page, t) => page.locator('#risBody > details.fold', { has: page.locator('summary', { hasText: t }) });
const TITOLI = ['Metti da parte o preleva', 'Obiettivi', 'Interessi ricevuti', 'Andamento 2026', 'Movimenti']; // 24c.20: icone di 02 (tornata 62 §4); 62 (N2): icone a tratto

test.describe('24c.19 · D-183 pagina Risparmi con le sezioni riducibili', () => {
  test('aprendo la pagina: cinque sezioni chiuse, nell\'ordine di sempre; il riquadro in alto resta visibile; "Andamento" ha il totale dell\'anno nel titolo', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await dati(page);
    await expect(sezioni(page)).toHaveCount(5);
    expect(await page.locator('#risBody > details.fold > summary .st').allTextContents()).toEqual(TITOLI);
    expect(await page.evaluate(() => [...document.querySelectorAll('#risBody details')].filter(d => d.open).length)).toBe(0);
    // 61 (tela 10): la cifra del mese sta nella scena, il riquadro in alto è nascosto (resta nel codice per il sito senza scena)
    await expect(page.locator('#risBody .hero')).toBeHidden();
    await expect(page.locator('#srDici')).toHaveText('Risparmi');
    await expect(sezione(page, 'Andamento').locator('summary .sum')).toHaveText('150,00 €');
    for (const s of ['#rsMv', '#rsPrel', '#rsOb', '[data-obed="o1"]', '[data-mved="m1"]']) await expect(page.locator(s)).toBeHidden();
    // il contenuto c'è tutto, solo nascosto
    await expect(sezione(page, 'Obiettivi')).toContainText('Vacanze');
    await expect(sezione(page, 'Movimenti').locator('[data-mved]')).toHaveCount(2);
    expect(errori).toEqual([]);
  });

  test('le sezioni aperte restano aperte mentre si resta nella pagina (salvataggi, scelta D-169); cambiando pagina o ricaricando tornano chiuse; i dati non cambiano aprendo e chiudendo', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await dati(page);
    const prima = await page.evaluate(() => JSON.stringify(D()));
    for (const t of TITOLI) { await sezione(page, t).locator('summary').click(); await expect(sezione(page, t)).toHaveAttribute('open', ''); }
    for (const t of TITOLI) await sezione(page, t).locator('summary').click();
    expect(await page.evaluate(() => JSON.stringify(D()))).toBe(prima);
    // un nuovo obiettivo dalla sezione aperta: dopo il salvataggio la sezione resta aperta e lo mostra
    await sezione(page, 'Obiettivi').locator('summary').click();
    await page.click('#rsOb');
    await page.locator('#obNome').fill('Auto'); await page.locator('#obTarget').fill('3000'); await page.click('#obSave');
    await expect(page.locator('#obModal')).toBeHidden();
    await expect(sezione(page, 'Obiettivi')).toHaveAttribute('open', '');
    await expect(sezione(page, 'Obiettivi')).toContainText('Auto');
    // un nuovo disegno della pagina (24c.58: la scelta D-169 non c'è più): le due sezioni aperte restano aperte, le altre chiuse
    await sezione(page, 'Metti da parte').locator('summary').click();
    await expect(sezione(page, 'Metti da parte')).toHaveAttribute('open', '');
    await page.evaluate(() => new Promise(r => setTimeout(r, 50))); // l'evento toggle arriva dopo il tocco (come tocca() in helpers/app.js)
    await page.evaluate(() => render());
    expect(await page.evaluate(() => [...document.querySelectorAll('#risBody > details.fold')].map(d => d.open))).toEqual([true, true, false, false, false]);
    // un movimento dalla sezione aperta
    await page.click('#rsMv'); await expect(page.locator('#mvImp')).toBeFocused(); await page.locator('#mvImp').fill('20'); await page.locator('#mvData').fill('2026-12-19'); await page.click('#mvSave');
    await expect(page.locator('#mvModal')).toBeHidden();
    expect(await page.evaluate(() => [...document.querySelectorAll('#risBody > details.fold')].map(d => d.open))).toEqual([true, true, false, false, false]);
    // altra pagina e ritorno: tutte chiuse (D-010)
    await page.evaluate(() => vaiA('rie'));
    await page.evaluate(() => vaiA('ris'));
    expect(await page.evaluate(() => [...document.querySelectorAll('#risBody details')].filter(d => d.open).length)).toBe(0);
    // ricaricando: chiuse, e niente di ricordato sul telefono
    await sezione(page, 'Movimenti').locator('summary').click();
    await page.reload();
    await page.waitForFunction(() => window.Risparmi && Archivio.avviata);
    await page.evaluate(() => vaiA('ris'));
    await expect(sezioni(page)).toHaveCount(5);
    expect(await page.evaluate(() => [...document.querySelectorAll('#risBody details')].filter(d => d.open).length)).toBe(0);
    expect(await page.evaluate(() => [!!DB.meta.fold, Object.keys(localStorage).filter(k => /fold|sez/i.test(k))])).toEqual([false, []]);
    expect(errori).toEqual([]);
  });

  test('tastiera e numeri nascosti: il titolo si apre con Invio; con «Nascondi i numeri» anche il totale nel titolo è nascosto; con le animazioni ridotte nessun errore', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await dati(page);
    const s = sezione(page, 'Movimenti').locator('summary');
    await s.focus(); await page.keyboard.press('Enter');
    await expect(sezione(page, 'Movimenti')).toHaveAttribute('open', '');
    await expect(page.locator('[data-mved="m1"]')).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(sezione(page, 'Movimenti')).not.toHaveAttribute('open', '');
    await page.evaluate(() => document.body.classList.add('nascondi'));
    // 85 (02): niente più sfocatura, le cifre diventano «•••»
    expect(await sezione(page, 'Andamento').locator('summary .sum').evaluate(e => [getComputedStyle(e).filter, /\d/.test(e.textContent), e.textContent.includes('•••')])).toEqual(['none', false, true]);
    await page.evaluate(() => document.body.classList.remove('nascondi'));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.evaluate(() => vaiA('rie')); await page.evaluate(() => vaiA('ris'));
    await sezione(page, 'Obiettivi').locator('summary').click();
    await expect(page.locator('[data-obed="o1"]')).toBeVisible();
    expect(errori).toEqual([]);
  });

  test('pagina vuota (nessun obiettivo, nessun movimento): cinque sezioni chiuse con le frasi di sempre', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => { D().risparmi = {}; changed(); vaiA('ris'); });
    await expect(sezioni(page)).toHaveCount(5);
    await expect(sezione(page, 'Obiettivi')).toContainText('Nessun obiettivo per ora.'); // 24c.20: testi definitivi di 02
    await expect(sezione(page, 'Movimenti')).toContainText('Non hai ancora segnato niente.');
    await expect(sezione(page, 'Andamento').locator('summary .sum')).toHaveText('0,00 €');
    expect(errori).toEqual([]);
  });
});

// 24c.19 (D-185): oggi 27/11/2026; turni segnati nei giorni 2-5 dicembre → nel Riepilogo di dicembre la casella "Lavoro dipendente"
// c'è con la stima e la nota "stipendio previsto", ma i soldi rimanenti e le Entrate restano a 0 (D-009, D-071).
async function oggi27(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: '2026-11-27T10:00:00+01:00', telefono: true });
  await d.page.waitForFunction(() => window.Entrate && window.Stip15 && Archivio.avviata);
  await d.page.evaluate(() => { DB.meta.skipWelcome = true; changed(); render(); });
  await dopoAvvio(d.page);
  return d;
}
const turni = (page, giorni) => page.evaluate(giorni => {
  const l = Stip15.nuovoLavoro('turni'); l.pagaMese = 'stesso'; l.nome = 'Reparto di prova'; l.dal = '2026-01-01'; l.paga = { tipo: 'oraria', importo: '10', divisore: 168 };
  D().lavori = { [l.id]: l }; D().turni = {};
  const tipo = l.tipi.find(t => t.nome === 'Mattina').id;
  for (const g of giorni) { const id = uid(); D().turni[id] = { id, lid: l.id, data: g, tipo, da: '', a: '', pausa: '', ore: '', nota: '', updatedAt: 1 }; }
  changed(); return l.id; }, giorni);
// 24c.18: i lettori dell'app creano raccolte vuote ({}) quando mancano (buste, cedolini…): non sono dati dell'utente, si ignorano
const diversiDa = (page, prima) => page.evaluate(prima => { const a = JSON.parse(prima), b = D();
  const vuota = x => x === undefined || (x !== null && typeof x === 'object' && !Array.isArray(x) && !Object.keys(x).length);
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => !(vuota(a[k]) && vuota(b[k])) && JSON.stringify(a[k]) !== JSON.stringify(b[k])); }, prima);
const riep = (page, ym, modo = 'mese') => page.evaluate(([ym, modo]) => { tab = 'rie'; rieMode = modo; cur = ym; render(); }, [ym, modo]);
const casella = (page, pag) => page.locator(`#heroDet [data-vai="${pag}"]`);

test.describe('24c.19 · D-185 stipendio e pensione previsti nei mesi futuri', () => {
  test('dicembre con turni: casella "Lavoro dipendente" con la stima e "stipendio previsto", soldi rimanenti ed Entrate a 0, niente "Mi dispiace"; novembre come prima; gennaio senza turni come prima; dati invariati', async ({ browser }) => {
    const { page, errori } = await oggi27(browser);
    const lid = await turni(page, ['2026-11-10', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
    const prima = await page.evaluate(() => JSON.stringify(D()));
    // la stima del mese come nella pagina del lavoro: il netto stimato, o il lordo se il netto non si può stimare
    const stima = await page.evaluate(lid => { const p = Entrate.voce(`lav|${lid}|2026-12`).pr; return p.imp ?? p.lordo; }, lid);
    expect(stima).toBeGreaterThan(0);
    // novembre (oggi): come prima, 0,00 € con "stipendio in arrivo"
    await riep(page, '2026-11');
    await expect(casella(page, 'dlav').locator('b')).toHaveText('0,00 €');
    await expect(casella(page, 'dlav').locator('.nota')).toHaveText(/^[\d.]+,\d{2} € in arrivo$/) /* 24c.52 · punto 2: con la cifra attesa */;
    // dicembre: la stima con "stipendio previsto"; il riquadro resta a 0
    await riep(page, '2026-12');
    await expect(casella(page, 'dlav')).toContainText('Lavoro dipendente');
    await expect(casella(page, 'dlav').locator('b')).toHaveText(await page.evaluate(v => eur(v), stima));
    await expect(casella(page, 'dlav').locator('.nota')).toHaveText('stimato · senza buste'); // 24c.21: senza buste la stima è con le regole generali (D-190 p. 7)
    await expect(page.locator('#rieTot .hero .rim > b')).toHaveText('0,00 €');
    await expect(page.locator('#rieTot .hero .rim .det')).toHaveText('Entrate 0,00 € · Uscite 0,00 €');
    expect(await page.evaluate(() => [contiMese('2026-12').entrate, contiMese('2026-12').rimanenti, contiMese('2026-12').lav.v])).toEqual([0, 0, 0]);
    await expect(page.locator('#heroDet .nient')).toHaveCount(0);
    // toccandola si apre la pagina del lavoro su dicembre
    await casella(page, 'dlav').click();
    expect(await page.evaluate(() => [tab, cur])).toEqual(['dlav', '2026-12']);
    // gennaio senza turni: 24c.21 (D-189) la stima c'è, dalla media di novembre e dicembre (mesi con turni negli ultimi 6)
    const gen = await page.evaluate(lid => Entrate.voce(`lav|${lid}|2027-01`).pr.st, lid);
    expect([gen.base, gen.lordo]).toEqual(['media', 200]); // (novembre 8 h + dicembre 32 h) × 10 € ÷ 2 mesi
    await riep(page, '2027-01');
    await expect(casella(page, 'dlav').locator('b')).toHaveText(await page.evaluate(v => eur(v), gen.totale));
    await expect(page.locator('#heroDet .nient')).toHaveCount(0);
    // i 6 mesi si contano da oggi (04, R-SP-1 e caso SP-B): anche giugno 2027 usa la media di novembre e dicembre 2026
    expect(await page.evaluate(lid => { const s = Entrate.voce(`lav|${lid}|2027-06`).pr.st; return [s.base, s.lordo]; }, lid)).toEqual(['media', 200]);
    expect(await diversiDa(page, prima)).toEqual([]);
    expect(errori).toEqual([]);
  });

  test('vista Anno: il 2027 con turni solo a gennaio ha la casella con la stima e "stipendio previsto"; il 2026 come prima; segnato entrato a dicembre non c\'è più la stima', async ({ browser }) => {
    const { page, errori } = await oggi27(browser);
    const lid = await turni(page, ['2026-11-10', '2026-12-02', '2027-01-04', '2027-01-05']);
    // 24c.21 (D-189, D-190 p. 10): nel 2027 la stima c'è per i mesi fino a novembre 2027 (12 mesi da oggi), anche senza turni
    const gen = await page.evaluate(lid => { let t = 0, n = 0; for (let m = 1; m <= 12; m++) { const p = Entrate.voce(`lav|${lid}|2027-${pad(m)}`).pr; if (p.imp != null) { t += p.imp; n++; } } return [r2(t), n]; }, lid);
    expect(gen[1]).toBe(11);
    await riep(page, '2027-01', 'anno');
    await expect(casella(page, 'dlav').locator('b')).toHaveText(await page.evaluate(v => eur(v), gen[0]));
    await expect(casella(page, 'dlav').locator('.nota')).toHaveText('stimato · senza buste');
    await expect(page.locator('#rieTot .hero .rim > b')).toHaveText('0,00 €');
    await expect(page.locator('#heroDet .nient')).toHaveCount(0);
    // anno di oggi: la casella c'era già (novembre), a 0,00 €; dalla 67 (prova di Ste, punto 3) la nota dice la stima dei mesi non segnati
    await riep(page, '2026-11', 'anno');
    await expect(casella(page, 'dlav').locator('b')).toHaveText('0,00 €');
    await expect(casella(page, 'dlav').locator('.nota')).toHaveText(/^\d[\d.,]* € stimati: mesi non ancora segnati come entrati$/);
    expect(errori).toEqual([]);
  });

  test('Pensione: a dicembre (mese futuro) la casella c\'è con la stima e "pensione prevista", fuori da soldi rimanenti ed Entrate; anno 2027 con la stima dei 12 mesi; senza profilo come prima', async ({ browser }) => {
    const { page, errori } = await oggi27(browser);
    await page.evaluate(() => { D().pensione = { profilo: { lordoMese: '1400', dal: '2026-01', annoNascita: '1958', anniContributi: '40', prima: 'dipendente', updatedAt: 1 } }; changed(); });
    const [dic, anno27] = await page.evaluate(() => [pensioneMese('2026-12').v, r2(Array.from({ length: 12 }, (_, i) => pensioneMese(`2027-${pad(i + 1)}`).v).reduce((a, v) => a + v, 0))]);
    expect(dic).toBeGreaterThan(0);
    await riep(page, '2026-12');
    await expect(casella(page, 'pen').locator('b')).toHaveText(await page.evaluate(v => eur(v), dic));
    await expect(casella(page, 'pen').locator('.nota')).toHaveText('pensione stimata');
    await expect(page.locator('#rieTot .hero .rim .det')).toHaveText('Entrate 0,00 € · Uscite 0,00 €');
    await expect(page.locator('#heroDet .nient')).toHaveCount(0);
    await riep(page, '2027-01', 'anno');
    await expect(casella(page, 'pen').locator('b')).toHaveText(await page.evaluate(v => eur(v), anno27));
    await expect(casella(page, 'pen').locator('.nota')).toHaveText('pensione stimata');
    await expect(page.locator('#rieTot .hero .rim > b')).toHaveText('0,00 €');
    await page.evaluate(() => { D().pensione = {}; changed(); });
    await riep(page, '2026-12');
    await expect(casella(page, 'pen')).toHaveCount(0);
    expect(errori).toEqual([]);
  });
});
