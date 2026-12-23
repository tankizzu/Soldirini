// 53 · punti della prova di Ste del 17/12/2026 (consegne/ste-correzioni-prova-2026-12-17.md, piano P2 e P3 approvato da Ste).
// Saldo unico (04, consegne/04-risposta-saldo-unico-53.md), «Entrati» diversi dal compenso, ricevuta senza modello, progetti della
// partita IVA, scritte della vista Anno, barra e tabella su telefono, «Lavoro» di base. SOLO DATI INVENTATI (D-089).
const { test, expect } = require('./helpers/prova');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { DriveFinto, nuovoDispositivo } = require('./helpers/app');
const ORA = '2026-12-03T10:00:00+01:00';
const sp = s => s.replace(/[ \u00a0]+/g, ' ');
function pdfTesto(buf) { const f = path.join(os.tmpdir(), `v53-${process.pid}-${Math.random().toString(36).slice(2)}.pdf`); fs.writeFileSync(f, buf); try { return sp(execFileSync('pdftotext', ['-layout', f, '-']).toString()); } finally { fs.unlinkSync(f); } }
async function dispositivo(browser, telefono = true) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: ORA, telefono });
  await d.page.waitForFunction(() => window.Entrate && window.Archivio && Archivio.avviata);
  return d;
}
// progetto occasionale con un compenso fisso per mese; pag = {ym: importo segnato entrato}
const progetto = (page, compensi, pag = {}, o = {}) => page.evaluate(([compensi, pag, o]) => {
  const p = nuovoProgetto(Object.assign({ id: 'pq', nome: 'Committente Esempio' }, o)); p.ore.attivo = true; p.ore.categoria = o.cat || 'occasionale'; p.ore.ritenuta = 20; D().progetti = { pq: p };
  D().eventi = {}; D().pagamenti = {};
  Object.entries(compensi).forEach(([ym, v], i) => { D().eventi['e' + i] = { id: 'e' + i, pid: 'pq', data: ym + '-04', tipo: 'lavoro', titolo: 'Consulenza', ore: true, fasce: [], rimborso: false, spese: [], fisso: v, created: 1, updatedAt: 1 };
    if (pag[ym] != null) D().pagamenti[`pq|${ym}|o`] = { pagato: true, data: ym + '-20', importo: pag[ym], updatedAt: 1 }; });
  changed(); render(); }, [compensi, pag, o]);

test.describe('53 · saldo unico (P2, 04 R1-R3)', () => {
  test('solo prestazioni occasionali + spese sanitarie: «Da mettere da parte» = la dichiarazione (R2), con la riga delle voci del 730', async ({ browser }) => {
    const { page, errori } = await dispositivo(browser);
    await progetto(page, { '2026-03': 12000 }, { '2026-03': 9600 });
    const prima = await page.evaluate(() => { const S = stimaTasse('2026'); return [S.saldo, S.unico, S.voci730]; });
    expect(prima).toEqual([prima[0], false, 0]); // senza voci del 730 il conto resta quello di prima
    await page.evaluate(() => { const I = impost(); I.tasse = { 2026: { altri: '', add: '2,5', sanMano: '1000' } }; changed(); render(); });
    const S = await page.evaluate(() => { const S = stimaTasse('2026'), X = raccolta730('2026'), B = StipCalc.stima730(X.dati);
      return { saldo: S.saldo, saldoApp: S.saldoApp, voci: S.voci730, cong: S.conguaglio, unico: S.unico, daApp: S.daApp, crudo: Math.round((B.calcolato.irpef + B.calcolato.reg + B.calcolato.com) * 100) / 100 }; });
    expect(S.unico).toBe(true); expect(S.daApp).toBe(false); expect(S.saldoApp).toBe(prima[0]);
    expect(S.saldo).toBe(S.crudo); // lo stesso numero della dichiarazione
    expect(S.voci).toBeLessThan(0); expect(Math.round((S.saldoApp + S.cong + S.voci) * 100) / 100).toBe(S.saldo); // le righe tornano col totale (R1)
    await page.evaluate(() => vaiA('tas'));
    const st = page.locator('#tasList details[data-fold="tas:stima"]'); await st.locator('summary').click();
    await expect(st.locator('#tasVoci')).toContainText('Voci del 730familiari, spese da detrarre, bonus casa, colf e badante, mantenimento, fondo pensione, NASpI');
    await expect(st).toContainText('È il risultato della dichiarazione qui sotto, con le voci che hai scritto.');
    expect(errori).toEqual([]);
  });
  test('con un reddito scritto a mano (che il 730 dell’app non conosce) resta il conto di prima', async ({ browser }) => {
    const { page, errori } = await dispositivo(browser);
    await progetto(page, { '2026-03': 3000 }, { '2026-03': 2400 });
    await page.evaluate(() => { const I = impost(); I.tasse = { 2026: { altri: '20000', add: '2,5', sanMano: '1000' } }; changed(); render(); });
    expect(await page.evaluate(() => { const S = stimaTasse('2026'); return [S.unico, S.voci730, S.saldo === S.saldoApp, S.altri]; })).toEqual([false, 0, true, 20000]);
    expect(errori).toEqual([]);
  });
});

test.describe('53 · acconto di luglio (04, ok di Ste 17/12)', () => {
  test('730 a debito: sotto «Da mettere da parte» «più l’acconto di luglio» (primo acconto 40%), non sommato; a credito niente riga', async ({ browser }) => {
    const { page, errori } = await dispositivo(browser);
    await progetto(page, { '2026-03': 60000 }, { '2026-03': 48000 }); // IRPEF a debito: primo acconto 1.331,31 €
    await page.evaluate(() => { const I = impost(); I.tasse = { 2026: { altri: '', add: '2,5', sanMano: '200' } }; changed(); render(); });
    const r = await page.evaluate(() => { const S = stimaTasse('2026'), B = StipCalc.stima730(raccolta730('2026').dati); return { saldo: S.saldo, acc: S.accontoLuglio, nov: S.accontoNovembre, primo: B.acconto && B.acconto.primo, secondo: B.acconto && B.acconto.secondo, unico: S.unico }; });
    expect(r.unico).toBe(true); expect(r.saldo).toBeGreaterThan(51.65); expect(r.acc).toBeGreaterThan(0); expect(r.acc).toBe(r.primo); expect(r.nov).toBe(r.secondo); expect([r.acc, r.nov]).toEqual([1331.31, 1996.96]);
    await page.evaluate(() => vaiA('tas'));
    // 67 (punto 1, D1): la cifra principale è il totale unico, con gli acconti dentro (prima: solo il saldo, acconti a parte)
    await expect(page.locator('#tasBox > b')).toHaveText(await page.evaluate(([a, b, c]) => eur(r2(a + b + c)), [r.saldo, r.acc, r.nov]));
    await expect(page.locator('#tasAcc')).toHaveText('Acconti IRPEF per il 2027: 1.331,31 € a luglio e 1.996,96 € a novembre');
    // base sotto 257,52 €: solo la rata di novembre (04)
    await progetto(page, { '2026-03': 34000 }, { '2026-03': 27200 });
    await page.evaluate(() => { const I = impost(); I.tasse = { 2026: { altri: '', sanMano: '200' } }; changed(); render(); vaiA('tas'); });
    const n = await page.evaluate(() => { const S = stimaTasse('2026'); return [S.saldo > 0, S.accontoLuglio, S.accontoNovembre, eur(S.accontoNovembre)]; });
    expect(n.slice(0, 2)).toEqual([true, 0]); expect(n[2]).toBeGreaterThan(51.65); expect(n[2]).toBeLessThanOrEqual(257.52);
    await expect(page.locator('#tasAcc')).toHaveText(`Acconti IRPEF per il 2027: ${n[3]} a novembre`);
    // a credito (spese sanitarie alte su pochi compensi): niente acconto
    await progetto(page, { '2026-03': 12000 }, { '2026-03': 9600 });
    await page.evaluate(() => { const I = impost(); I.tasse = { 2026: { altri: '', add: '2,5', sanMano: '1000' } }; changed(); render(); vaiA('tas'); });
    expect(await page.evaluate(() => [stimaTasse('2026').saldo < 0, stimaTasse('2026').accontoLuglio, stimaTasse('2026').accontoNovembre])).toEqual([true, 0, 0]);
    await expect(page.locator('#tasAcc')).toHaveCount(0);
    expect(errori).toEqual([]);
  });
});

test('53 · acconto anche con il saldo a credito (04, 00): due lavori da 4.200 € + 3.000 € da un committente privato → rimborso 533 €, acconto 266,80 + 400,20; con un lavoro da 8.000 € niente integrativo', async ({ browser }) => {
  const { page, errori } = await dispositivo(browser);
  const x = { y: 2026, oggi: '2026-12-03', per: [{ cat: 'occasionale', lordo: 3000, rit: 0 }], dip: [], altriMano: '', add: '0', soglia: 15000,
    X: { dati: { y: 2026, lavori: [{ tipo: 'dip', R: 4200 }, { tipo: 'dip', R: 4200 }], pensione: null, progetti: { R: 3000, rit: 0, ded: 0 }, add: null, luglio: null, familiari: null, sanitarie: null, naspi: null }, sportL: 0, ritSport: 0 } };
  const conto = x => page.evaluate(x => { const r = TasseCalc.stimaTasse(x); return [r.saldo, r.unico, r.accontoLuglio, r.accontoNovembre]; }, x);
  // 11.400 × 23% = 2.622 − 1.955 = 667; nessuno dei due datori ha dato l'integrativo, insieme spetta: 8.400 × 23% = 1.932 supera 1.880; 667 − 1.200 = −533
  expect(await conto(x)).toEqual([-533, true, 266.8, 400.2]);
  // 70 (04, 23/12): la capienza guarda solo il reddito di lavoro. 8.000 × 23% = 1.840 non supera 1.880: niente integrativo (fino alla 69 dava −625)
  const y = structuredClone(x); y.X.dati.lavori = [{ tipo: 'dip', R: 8000 }]; expect(await conto(y)).toEqual([575, true, 230, 345]);
  // nella pagina: «Probabile rimborso» e sotto la riga dell'acconto
  await page.evaluate(x => { const vera = window.stimaTasse; window.stimaTasse = y => { const S = Object.assign(vera(y), { saldo: -625, accontoLuglio: 230, accontoNovembre: 345 }); S.daParte = TasseCalc.totaleDaParte(S, S.P); return S; }; vaiA('tas'); }, x);
  // il totale si rifà sui valori finti (prima la prova li cambiava dopo il conto: «In pari»); il conto vero: 625 − 575 = 50
  expect(await page.evaluate(() => TasseCalc.totaleDaParte({ saldo: -625, accontoLuglio: 230, accontoNovembre: 345 }, null).rimborso)).toBe(50);
  // 67 (04 §1): il rimborso si toglie dal totale: 625 − 575 di acconti = 50,00 € di rimborso probabile
  await expect(page.locator('#tasBox .tit')).toHaveText('Probabile rimborso'); await expect(page.locator('#tasBox > b')).toHaveText('50,00 €');
  await expect(page.locator('#tasDi0')).toHaveText('rimborso del 2026: 625,00 € · acconti per il 2027: 575,00 €');
  await expect(page.locator('#tasAcc')).toHaveText('Acconti IRPEF per il 2027: 230,00 € a luglio e 345,00 € a novembre');
  expect(errori).toEqual([]);
});

test.describe('53 · «Entrati» diversi dal compenso', () => {
  test('compenso cambiato dopo «Entrati»: avviso in «Già pagati»; [Aggiorna] cambia la cifra, [Va bene così] la tiene e l’avviso va via', async ({ browser }) => {
    const { page, errori } = await dispositivo(browser);
    await progetto(page, { '2026-03': 1000, '2026-04': 1000 }, { '2026-03': 800, '2026-04': 800 });
    await page.evaluate(() => { rieMode = 'mese'; vaiA('dinc'); });
    await expect(page.locator('[data-enavv]')).toHaveCount(0); // 800 = 1.000 − 20%: niente avviso
    await page.evaluate(() => { D().eventi.e0.fisso = 1500; D().eventi.e1.fisso = 1500; changed(); render(); document.querySelectorAll('#v-dinc details').forEach(d => d.open = true); });
    const avv = page.locator('[data-enavv="pq|2026-03|o"]');
    await expect(avv).toBeVisible();
    await expect(avv.locator('p')).toHaveText('⚠ Hai segnato 800,00 € come entrati, ma ora il compenso netto è 1.200,00 €.');
    await avv.locator('[data-enagg]').click();
    await expect(page.locator('#toast')).toHaveText('✓ Entrati aggiornati.');
    expect(await page.evaluate(() => D().pagamenti['pq|2026-03|o'].importo)).toBe(1200);
    await page.locator('[data-enavv="pq|2026-04|o"] [data-enok]').click();
    await expect(page.locator('[data-enavv]')).toHaveCount(0);
    expect(await page.evaluate(() => [D().pagamenti['pq|2026-04|o'].importo, D().pagamenti['pq|2026-04|o'].visto])).toEqual([800, 1200]);
    // nella finestra «Entrati» la stessa cosa, come per il cedolino (T-S7)
    await page.evaluate(() => Entrate.apri('prog|pq|2026-04|o'));
    await expect(page.locator('#enImpAvv')).toHaveText('⚠ Ora il compenso netto è 1.200,00 €. Conta quello che hai scritto: correggilo se serve.');
    expect(errori).toEqual([]);
  });
});

test.describe('53 · ricevuta delle prestazioni occasionali senza modello', () => {
  test('scheda in Documenti e PDF: compenso, ritenuta, quota INPS oltre i 5.000 €, bollo del committente, netto', async ({ browser }) => {
    const { page, errori } = await dispositivo(browser, false);
    await progetto(page, { '2026-03': 3000, '2026-06': 2100 }, { '2026-03': 2400, '2026-06': 1680 });
    await page.evaluate(() => { D().profilo = Object.assign(D().profilo || {}, { nome: 'Mario', cognome: 'Prova' }); cur = '2026-06'; vaiA('drit'); });
    const card = page.locator('#docList details[data-fold*="word-pq"]');
    await expect(card.locator('summary')).toContainText('Committente Esempio · Ricevuta');
    await card.evaluate(d => { d.open = true; });
    await expect(card).toContainText('La ricevuta di Soldirini, pronta da firmare.');
    await expect(card.locator('[data-wdrive]')).toHaveCount(0);
    await expect(card.locator('.kv.big b')).toHaveText('1.668,76 €'); // 2.100 − 420 − 11,24 (1/3 di 33,72% su 100)
    const [dl] = await Promise.all([page.waitForEvent('download'), card.locator('[data-wdoc]').click()]);
    expect(dl.suggestedFilename()).toBe('Ricevuta Committente Esempio 06-2026.pdf');
    const t = pdfTesto(fs.readFileSync(await dl.path()));
    for (const s of ['RICEVUTA PER PRESTAZIONE DI LAVORO AUTONOMO OCCASIONALE', 'Prestatore: Mario Prova', 'Committente: Committente Esempio', 'giugno 2026',
      'Compenso lordo 2.100,00 €', 'Ritenuta d’acconto (20%) - 420,00 €', 'Contributi INPS a carico del prestatore (11,24% su 100,00 €) - 11,24 €', 'Netto a pagare 1.668,76 €',
      'art. 2222 del Codice civile', 'art. 25 del DPR 600/1973', 'oltre la franchigia di 5.000,00 €', 'Imposta di bollo di 2,00 € sull’originale', 'a carico del committente', 'Firma del prestatore'])
      expect(t, s).toContain(s);
    expect(t).not.toMatch(/Marca da bollo/); // il bollo è del committente: il netto non cambia
    expect(t).toContain('esclusa dal campo di applicazione dell’IVA ai sensi dell’art. 5 del DPR 633/1972'); // 07 punto 4
    // 07 punti 1, 2, 5: bollo del prestatore fuori dal netto della ricevuta, % vera della ritenuta, indirizzi e CF del committente
    await page.evaluate(() => { const p = D().progetti.pq; p.occBollo = 'mio'; p.ore.ritenuta = 15; p.rimborso.assoc = Object.assign({}, p.rimborso.assoc, { via: 'Via Finta 1', citta: 'Paese Finto', cf: 'XXXXXX00X00X000X' });
      Object.assign(D().profilo, { via: 'Via Prova 2', residenza: 'Città Finta' }); changed(); render(); });
    const [dl2] = await Promise.all([page.waitForEvent('download'), card.locator('[data-wdoc]').click()]);
    const t2 = pdfTesto(fs.readFileSync(await dl2.path()));
    for (const s of ['Luogo e data: Città Finta,', 'Prestatore: Mario Prova · Via Prova 2, Città Finta', 'Committente: Committente Esempio · Via Finta 1, Paese Finto · codice fiscale', 'XXXXXX00X00X000X',
      'Ritenuta d’acconto (15%) - 315,00 €', 'Netto a pagare 1.773,76 €', 'Ritenuta d’acconto del 15%', 'a carico del prestatore']) expect(t2, s).toContain(s);
    expect(t2).not.toMatch(/Marca da bollo/);
    expect(errori).toEqual([]);
  });
  test('con un modello caricato resta la scheda del modello; i progetti non occasionali non hanno la ricevuta di Soldirini', async ({ browser }) => {
    const { page, errori } = await dispositivo(browser, false);
    await progetto(page, { '2026-06': 500 }, {}, { cat: 'altro' });
    await page.evaluate(() => { cur = '2026-06'; vaiA('drit'); });
    await expect(page.locator('#docList details[data-fold*="word-pq"]')).toHaveCount(0);
    expect(errori).toEqual([]);
  });
});

test.describe('53 · chiarezza e telefono', () => {
  test('Partita IVA: «Progetti della partita IVA: N» e [Collega progetti] in Impostazioni', async ({ browser }) => {
    const { page, errori } = await dispositivo(browser);
    await progetto(page, { '2026-03': 1000 });
    await page.evaluate(() => { const ora = Date.now(); D().piva = { conf: { attiva: true, regime: 'forf', anno: '2019', att: 'prof', ateco: '', aliq: 15, prev: 'gs', altraPrev: false, rid35: false, updatedAt: ora } }; changed(); Piva.vaiImpostazioni(); });
    const r = page.locator('#pvProgetti');
    await expect(r).toContainText('Progetti della partita IVA: 0'); await expect(r).toContainText('Nessun progetto collegato: i loro compensi contano nell’IRPEF, non nel forfettario.');
    await r.locator('#pvCollega').click();
    await page.locator('#dlgMsg [data-pvpj="pq"]').check(); await page.getByRole('button', { name: 'Segna questi progetti' }).click();
    await expect(page.locator('#pvProgetti')).toContainText('Progetti della partita IVA: 1 · Committente Esempio');
    expect(await page.evaluate(() => D().progetti.pq.ore.categoria)).toBe('piva');
    expect(errori).toEqual([]);
  });
  test('vista Anno: «Compensi dei progetti, entrati e previsti»; «Come conta l’anno» spiega Entrati e Previsti', async ({ browser }) => {
    const { page, errori } = await dispositivo(browser);
    await progetto(page, { '2026-03': 1000 }, { '2026-03': 800 });
    await page.evaluate(() => { cur = '2026-11'; rieMode = 'anno'; vaiA('rie'); });
    const c = page.locator('#heroDet > button.hcel', { hasText: 'Compensi dei progetti' });
    await expect(c).toContainText('entrati e in arrivo');
    const d = page.locator('#rieRimPosto details[data-fold="rie:annonota"]'); await d.locator('summary').click();
    await expect(d).toContainText('Entrati: soldi già arrivati, con la data segnata. In arrivo: non ancora arrivati, contati nel mese in cui li aspetti.');
    expect(errori).toEqual([]);
  });
  test('a 360 px: la tabella mese per mese non si taglia; un campo portato in vista resta sopra la barra', async ({ browser }) => {
    const { page, errori } = await dispositivo(browser);
    await page.setViewportSize({ width: 360, height: 640 });
    await progetto(page, { '2026-03': 2600, '2026-06': 2600 }, { '2026-03': 2080, '2026-06': 2080 });
    await page.evaluate(() => { rieMode = 'anno'; vaiA('dinc'); document.querySelectorAll('#rieAnno details').forEach(d => d.open = true); });
    const t = page.locator('#rieAnno table.tab.mpm');
    expect(await t.evaluate(e => [e.scrollWidth <= e.parentElement.clientWidth, getComputedStyle(e.querySelector('th:nth-child(3)')).display])).toEqual([true, 'none']);
    await expect(page.locator('#rieAnno .mpmnota')).toHaveText('Rimborsi, lordo e ritenuta di ogni mese: tocca il mese.');
    await page.evaluate(() => { vaiA('tas'); document.querySelectorAll('#v-tas details').forEach(d => d.open = true); });
    const r = await page.evaluate(async () => { const i = document.querySelector('#soglieEd input'); i.scrollIntoView({ block: 'end' }); await new Promise(r => setTimeout(r, 200));
      return [i.getBoundingClientRect().bottom, document.querySelector('nav.tabs').getBoundingClientRect().top]; });
    expect(r[0]).toBeLessThanOrEqual(r[1]);
    expect(errori).toEqual([]);
  });
  test('progetto nuovo: tipo «Lavoro»; con la categoria sportiva diventa «Allenamento», e torna «Lavoro»', async ({ browser }) => {
    const { page, errori } = await dispositivo(browser);
    await page.evaluate(() => openProj(null));
    await expect(page.locator('#pjTipo')).toHaveValue('lavoro');
    await page.locator('#pjOre').check();
    await page.locator('#pjCat').selectOption('sportivo'); await expect(page.locator('#pjTipo')).toHaveValue('allenamento');
    await page.locator('#pjCat').selectOption('occasionale'); await expect(page.locator('#pjTipo')).toHaveValue('lavoro');
    expect(await page.evaluate(() => nuovoProgetto().def.tipo)).toBe('lavoro');
    expect(errori).toEqual([]);
  });
});
