// 24c.41 · doppioni n. 6 e 7 (D-199, libro dei casi di 04 DM-6, DM-7) e residui di D-188 sui conti: n. 13 (arrotondamento unico,
// ritenuta sul totale della ricevuta, serata oltre la mezzanotte), n. 23 («prima → dopo» in «Elimina i dati di un mese»), n. 10 b
// («La banca dice»), n. 10 c («Forse l'hai già scritta»), n. 9 (bonifici dei compensi). Il n. 4 (turni sovrapposti) è in
// v24c41-calcoli.spec.js. Solo dati inventati (D-089). Orologio fisso: venerdì 4 dicembre 2026.
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');
const B = require('./helpers/banca-finta');

const OGGI = '2026-12-04T10:00:00+01:00';
async function telefono(browser, ora = OGGI) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora, telefono: true });
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && window.Banca && window.EntrateExtra && window.EliminaMese && Archivio.avviata);
  await dopoAvvio(d.page); return d;
}
const eurIt = v => (v < 0 ? '-' : '') + Math.abs(v).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' }) + ' €';
// pagamento con la carta a un'ora scelta (la lista vera ha «alle ore HH:MM»)
const cartaOra = (acq, v, presso, ora) => { const r = B.carta(acq, v, presso); r[5] = r[5].replace('alle ore 10:00', `alle ore ${ora}`); return r; };
async function apriLista(page, righe) {
  await page.evaluate(() => vaiA('dsp'));
  await page.setInputFiles('#bcFile', B.file(B.lista(righe)));
  await expect(page.locator('#bcModal')).toBeVisible();
  // la finestra si apre prima che la lista sia disegnata: con la macchina carica statoRiga trovava null (suite della 24c.52)
  await page.locator('#bcList .bcrow').first().waitFor({ state: 'attached' });
}
const rigaB = (page, i) => page.locator(`#bcList [data-bc="${i}"]`);
const statoRiga = (page, i) => page.evaluate(i => { const r = document.querySelector(`#bcList [data-bc="${i}"]`);
  return { on: r.querySelector('[data-bcon]').checked, val: r.querySelector('[data-bcs]')?.value, forse: r.querySelector('.bcforse')?.textContent || '' }; }, i);
const spesa = (page, x) => page.evaluate(x => { const id = x.id || uid(); D().spesePers = D().spesePers || {};
  D().spesePers[id] = Object.assign({ id, cat: 'altro', created: Date.now(), updatedAt: Date.now() }, x); changed(); }, x);

// ================= A · doppioni n. 6 e 7 (D-199) =================
test.describe('24c.41 · DM-7: categoria dal nome, parole corte solo intere', () => {
  test('i 7 casi di 04 e altri nomi; vale nella lista della banca; le spese già salvate non cambiano', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const casi = [['NEGOZIO ESEMPIO BARI', 'negozio'], ['BARBIERE ESEMPIO', 'negozio'], ['FARMACIA PUBBLICA ESEMPIO', 'negozio'], ['COOPERATIVA ESEMPIO', 'negozio'],
      ['MERCATO ESEMPIO PAM', 'spesa'], ['DISTRIBUTORE ENI', 'trasporti'], ['BAR CENTRALE ESEMPIO', 'bar'],
      // altri nomi inventati: parole corte intere in testa, in mezzo, in fondo; parole lunghe come prima
      ['PUB ESEMPIO', 'bar'], ['ESEMPIO MD', 'spesa'], ['ALDI ESEMPIO', 'spesa'], ['NOVA COOP ESEMPIO', 'spesa'], ['IPERCOOP ESEMPIO', 'spesa'],
      ['IP STAZIONE ESEMPIO', 'trasporti'], ['ZIP NEGOZIO ESEMPIO', 'negozio'], ['STAZIONE Q8 ESEMPIO', 'trasporti'], ['ESSO ESEMPIO', 'trasporti'],
      ['ATM ESEMPIO', 'trasporti'], ['PIZZERIA ESEMPIO', 'bar'], ['ENILIVE ESEMPIO', 'trasporti'], ['PAYPAL *STREAMING ESEMPIO', 'online'], ['LIDL ESEMPIO', 'spesa']];
    expect(await page.evaluate(c => c.map(([n]) => Banca.catDaNome(n)), casi)).toEqual(casi.map(c => c[1]));
    // spesa già importata con la regola vecchia: resta com'è
    await spesa(page, { id: 'vecchia', data: '2026-11-20', importo: 9, nota: 'NEGOZIO ESEMPIO BARI', cat: 'bar', origine: 'banca', meseConto: '2026-11' });
    await apriLista(page, [B.carta('01/12/2026', -12, 'NEGOZIO ESEMPIO BARI'), B.carta('02/12/2026', -30, 'DISTRIBUTORE ENI')]);
    expect((await statoRiga(page, 0)).val).toBe('sp:negozio'); expect((await statoRiga(page, 1)).val).toBe('sp:trasporti');
    await page.click('#bcImporta'); await expect(page.locator('#bcTit')).toHaveText('Movimenti importati');
    expect(await page.evaluate(() => D().spesePers.vecchia.cat)).toBe('bar');
    expect(await page.evaluate(() => Object.values(D().spesePers).filter(s => s.data >= '2026-12-01').map(s => s.cat).sort())).toEqual(['negozio', 'trasporti']);
    expect(errori).toEqual([]);
  });
});

test.describe('24c.41 · DM-6: stesso giorno e nome simile, importo diverso', () => {
  const mail = (page, x) => spesa(page, Object.assign({ data: '2026-12-03', importo: 50, nota: 'DISTRIBUTORE ESEMPIO', cat: 'trasporti', origine: 'mail' }, x));
  test('DM-H, DM-H2, DM-H3: «Non importare» con la frase di 02 sulla prima riga per ora; senza parola in comune «Spesa»', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await mail(page, { id: 'm1' });
    await apriLista(page, [cartaOra('03/12/2026', -7.9, 'DISTRIBUTORE ESEMPIO', '18:20'), cartaOra('03/12/2026', -43.2, 'DISTRIBUTORE ESEMPIO', '08:15'), B.carta('03/12/2026', -20, 'STAZIONE PROVA')]);
    const FRASE = 'Forse è la spesa «DISTRIBUTORE ESEMPIO» segnata dalla mail con un altro importo (50,00 €). Se è la stessa, lascia «Non importare» e correggi l\'importo di quella spesa.';
    // DM-H3: la riga delle 08:15 (prima per ora) ha la frase; quella delle 18:20 resta «Spesa»
    expect(await statoRiga(page, 1)).toEqual({ on: false, val: 'no', forse: FRASE });
    expect(await statoRiga(page, 0)).toEqual({ on: true, val: 'sp:negozio', forse: '' });
    // DM-H2: nessuna parola in comune
    expect(await statoRiga(page, 2)).toEqual({ on: true, val: 'sp:negozio', forse: '' });
    await expect(rigaB(page, 1).locator('.bcforse')).toHaveClass(/muted/);
    // «Importa»: la riga lasciata fuori non diventa una spesa, la spesa della mail non cambia
    await page.click('#bcImporta'); await expect(page.locator('#bcTit')).toHaveText('Movimenti importati');
    expect(await page.evaluate(() => Object.values(D().spesePers).filter(s => !s.deleted && s.data === '2026-12-03').map(s => [s.origine, s.importo]).sort())).toEqual([['banca', 20], ['banca', 7.9], ['mail', 50]]);
    expect(errori).toEqual([]);
  });
  test('stesso importo (doppione DM-2, parte B) o spesa scritta a mano: niente frase DM-6; nome lungo tagliato a 24 lettere; un altro giorno no', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await mail(page, { id: 'm1', importo: 43.2 });
    await mail(page, { id: 'm2', data: '2026-12-02', nota: 'DISTRIBUTORE ESEMPIO CON UN NOME MOLTO LUNGO', importo: 61 });
    await apriLista(page, [B.carta('03/12/2026', -43.2, 'DISTRIBUTORE ESEMPIO'), B.carta('02/12/2026', -60, 'DISTRIBUTORE ESEMPIO'), B.carta('01/12/2026', -60, 'DISTRIBUTORE ESEMPIO')]);
    expect((await statoRiga(page, 0)).forse).toBe('');
    expect((await statoRiga(page, 1)).forse).toBe('Forse è la spesa «DISTRIBUTORE ESEMPIO CON…» segnata dalla mail con un altro importo (61,00 €). Se è la stessa, lascia «Non importare» e correggi l\'importo di quella spesa.');
    expect((await statoRiga(page, 2)).forse).toBe('');
    expect(errori).toEqual([]);
  });
});

// ================= B · D-188 n. 10 b e 10 c (lista della banca) =================
test.describe('24c.41 · D-188 n. 10 b: «La banca dice»', () => {
  test('Luce 40,00 €, addebito 43,90 €: si collega all’uscita fissa, conta 40,00 € e la riga lo dice; stesso importo senza frase; nome uguale anche oltre il 10%', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => { D().fissi = {}; for (const [id, nome, importo] of [['f1', 'Luce', '40'], ['f2', 'Gas', '30'], ['f3', 'Palestra Esempio', '40']])
      D().fissi[id] = { id, cat: 'casa', nome, importo, giorno: '3', dal: '2026-10', al: '', rate: '', nota: '', updatedAt: 1 }; changed(); });
    const prima = await page.evaluate(() => contiMese('2026-12'));
    await apriLista(page, [B.sdd('03/12/2026', -43.9, 'ENERGIA LUCE ESEMPIO'), B.sdd('03/12/2026', -30, 'GAS ESEMPIO'), B.carta('02/12/2026', -46, 'PALESTRA ESEMPIO')]);
    expect((await statoRiga(page, 0)).val).toBe('fx:f1');
    await expect(rigaB(page, 0).locator('.bcinfo').first()).toHaveText('Addebito diretto: sembra l\'uscita fissa «Luce», che conta già nel mese. La banca dice 43,90 €, l\'uscita fissa conta 40,00 €.');
    await expect(rigaB(page, 1).locator('.bcinfo').first()).toHaveText('Addebito diretto: sembra l\'uscita fissa «Gas», che conta già nel mese.');
    // carta 46,00 € e uscita fissa 40,00 € (15% in più) con lo stesso nome: prima «Spesa», ora il collegamento con la frase
    expect((await statoRiga(page, 2)).val).toBe('fx:f3');
    await expect(rigaB(page, 2).locator('.bcinfo').first()).toContainText('Sembra l\'uscita fissa «Palestra Esempio», che conta già nel mese. La banca dice 46,00 €, l\'uscita fissa conta 40,00 €.');
    await page.click('#bcImporta'); await expect(page.locator('#bcTit')).toHaveText('Movimenti importati');
    const dopo = await page.evaluate(() => contiMese('2026-12'));
    expect([dopo.usciti, dopo.sp]).toEqual([prima.usciti, prima.sp]); expect(dopo.fTot).toBe(110);
    expect(errori).toEqual([]);
  });
});

test.describe('24c.41 · D-188 n. 10 c: «Forse l’hai già scritta»', () => {
  test('Bar 4,50 € scritto a mano il 01/12, poi la lista: la riga parte spenta con la frase e conta 4,50 € (non 9,00); ±1 giorno sì, 2 giorni no; riaccesa si importa', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await spesa(page, { id: 'a1', data: '2026-12-01', importo: 4.5, nota: 'Bar', cat: 'bar' });
    await spesa(page, { id: 'a2', data: '2026-11-29', importo: 12, nota: 'Libro', cat: 'negozio' });
    await spesa(page, { id: 'a3', data: '2026-12-02', importo: 7, nota: 'Edicola', cat: 'negozio', origine: 'banca', meseConto: '2026-12' });
    await apriLista(page, [B.carta('01/12/2026', -4.5, 'BAR ESEMPIO'), B.carta('01/12/2026', -4.5, 'BAR ESEMPIO 2'), B.carta('01/12/2026', -12, 'LIBRERIA ESEMPIO'),
      B.carta('02/12/2026', -7, 'EDICOLA ESEMPIO'), B.carta('30/11/2026', -12, 'ALTRA LIBRERIA')]);
    expect(await statoRiga(page, 0)).toEqual({ on: false, val: 'sp:bar', forse: 'Forse l\'hai già scritta: Bar 4,50 € del 01/12.' });
    expect((await statoRiga(page, 1)).on).toBe(true); // una spesa scritta a mano spiega una riga sola
    expect((await statoRiga(page, 2)).on).toBe(true); // 29/11 e 01/12: 2 giorni
    expect((await statoRiga(page, 3)).on).toBe(true); // la spesa del 02/12 viene dalla banca: non conta
    expect(await statoRiga(page, 4)).toEqual({ on: false, val: 'sp:negozio', forse: 'Forse l\'hai già scritta: Libro 12,00 € del 29/11.' }); // 30/11: 1 giorno
    await expect(rigaB(page, 0)).toHaveClass(/off/);
    await expect(page.locator('#bcImporta')).toHaveText('Importa 3 movimenti');
    await page.click('#bcImporta'); await expect(page.locator('#bcTit')).toHaveText('Movimenti importati');
    const bar = () => page.evaluate(() => Object.values(D().spesePers).filter(s => !s.deleted && s.data === '2026-12-01' && s.importo === 4.5).length);
    expect(await bar()).toBe(2); // la scritta a mano + «BAR ESEMPIO 2»
    // la riga lasciata spenta non si segna «Già importato»: con la lista di nuovo torna spenta con la frase, e riaccesa si importa
    await page.click('#bcFatto');
    await apriLista(page, [B.carta('01/12/2026', -4.5, 'BAR ESEMPIO')]);
    expect(await statoRiga(page, 0)).toEqual({ on: false, val: 'sp:bar', forse: 'Forse l\'hai già scritta: Bar 4,50 € del 01/12.' });
    await rigaB(page, 0).locator('[data-bcon]').check();
    await page.click('#bcImporta'); await expect(page.locator('#bcTit')).toHaveText('Movimenti importati');
    expect(await bar()).toBe(3);
    expect(errori).toEqual([]);
  });
});

// ================= C · D-188 n. 9: bonifici dei compensi =================
test.describe('24c.41 · D-188 n. 9: bonifici dei compensi', () => {
  const corso = page => page.evaluate(() => { const p = nuovoProgetto(); p.nome = 'Corso Esempio'; p.ore.attivo = true; p.ore.categoria = 'occasionale'; p.ore.ritenuta = 20; D().progetti = { [p.id]: p };
    D().eventi = {}; const id = uid(); D().eventi[id] = { id, pid: p.id, data: '2025-12-10', tipo: 'altro', titolo: '', ore: true, fasce: [], rimborso: false, spese: [], fisso: '150', created: 1, updatedAt: 1 };
    D().daConfermare = { dc1: { id: 'dc1', data: '2026-01-08', importo: 50, nome: 'CORSO ESEMPIO', fonte: 'bonifico', origine: 'banca', created: 1, updatedAt: 1 } }; changed(); render(); return p.id; });
  test('finestra «Entrata da confermare»: anno delle tasse diverso e importo diverso di oltre 1 € → le due frasi grigie; i soldi e le tasse come prima', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const pid = await corso(page);
    await page.evaluate(() => EntrateExtra.apri('dc', 'dc1'));
    await page.locator('input[name="xeS"][value="prog"]').check();
    await page.selectOption('#xePg', `${pid}|2025-12|o`);
    await expect(page.locator('#xePgAnno')).toHaveText('Contano nelle tasse del 2026: conta l’anno in cui ti pagano.');
    await expect(page.locator('#xePgDiff')).toHaveText('Il progetto aspetta 120,00 €: per le tasse conta tutto il mese come pagato.');
    await expect(page.locator('#xePgAnno')).toHaveClass(/muted/);
    await page.locator('#xePgImp').fill('119,50'); await expect(page.locator('#xePgDiff')).toBeHidden(); // entro 1 €
    await page.locator('#xePgImp').fill('118,90'); await expect(page.locator('#xePgDiff')).toBeVisible();
    await page.locator('#xePgData').fill('2025-12-30'); await expect(page.locator('#xePgAnno')).toBeHidden();
    await page.locator('#xePgData').fill('2026-01-08'); await expect(page.locator('#xePgAnno')).toBeVisible();
    // «Entrata extra»: niente frasi
    await page.locator('input[name="xeS"][value="extra"]').check(); await expect(page.locator('#xePgAnno')).toBeHidden(); await expect(page.locator('#xePgDiff')).toBeHidden();
    await page.locator('input[name="xeS"][value="prog"]').check(); await page.locator('#xePgImp').fill('50');
    await page.click('#xeOk');
    // stesso calcolo di prima: nei soldi il bonifico, nelle tasse del 2026 tutto il lordo
    expect(await page.evaluate(pid => { const x = pagamenti()[`${pid}|2025-12|o`]; return [x.pagato, x.data, x.importo]; }, pid)).toEqual([true, '2026-01-08', 50]);
    expect(await page.evaluate(() => [aggrega('2026').tot.lordo, aggrega('2025').tot.lordo])).toEqual([150, 0]);
    expect(errori).toEqual([]);
  });
  test('lista della banca: il bonifico proposto come compenso ha le stesse frasi; uguale e nello stesso anno niente', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await corso(page); await page.evaluate(() => { D().daConfermare = {}; changed(); });
    await apriLista(page, [B.bonEnt('08/01/2026', 50, 'CORSO ESEMPIO', 'COMPENSO DICEMBRE')]);
    expect((await statoRiga(page, 0)).val).toMatch(/^pg:/);
    await expect(rigaB(page, 0).locator('.bcpg')).toHaveText(['Contano nelle tasse del 2026: conta l’anno in cui ti pagano.', 'Il progetto aspetta 120,00 €: per le tasse conta tutto il mese come pagato.']);
    await page.click('#bcAnn');
    await apriLista(page, [B.bonEnt('30/12/2025', 120, 'CORSO ESEMPIO', 'COMPENSO DICEMBRE')]);
    expect((await statoRiga(page, 0)).val).toMatch(/^pg:/); await expect(rigaB(page, 0).locator('.bcpg')).toHaveCount(0);
    expect(errori).toEqual([]);
  });
});

// ================= D · D-188 n. 13: arrotondamento e ricevute dei progetti =================
test.describe('24c.41 · D-188 n. 13: arrotondamento unico, ritenuta sul totale, oltre la mezzanotte', () => {
  const progetto = (page, eventi, rit = 20) => page.evaluate(([eventi, rit]) => { const p = nuovoProgetto(); p.nome = 'Progetto Esempio'; p.ore.attivo = true; p.ore.categoria = 'occasionale';
    p.ore.ritenuta = rit; p.ore.tariffa = 10; D().progetti = { [p.id]: p }; D().eventi = {};
    eventi.forEach((x, i) => { const id = 'e' + i; D().eventi[id] = Object.assign({ id, pid: p.id, data: '2026-11-1' + i, tipo: 'altro', titolo: '', ore: true, fasce: [], rimborso: false, spese: [], created: i, updatedAt: 1 }, x); });
    changed(); cur = '2026-11'; tab = 'pro'; render(); return p.id; }, [eventi, rit]);
  test('arrotondamento come Excel: 77,475 → 77,48; 1,005 → 1,01; −1,005 → −1,01', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    expect(await page.evaluate(() => [r2(77.475), r2(1.005), r2(-1.005), r2(2.675), r2(0.1 + 0.2), r2(-0.004), r2('x'), r2(1234567.125)])).toEqual([77.48, 1.01, -1.01, 2.68, 0.3, -0, 0, 1234567.13]);
    expect(errori).toEqual([]);
  });
  test('3 attività da 10,33 €: ritenuta 6,20 € e netto 24,79 € (prima 6,21 e 24,78) nel riepilogo, nella pagina, nella ricevuta Word, nell’Excel e in «da incassare»', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const pid = await progetto(page, [{ fisso: '10.33' }, { fisso: '10.33' }, { fisso: '10.33' }]);
    expect(await page.evaluate(() => { const t = riepilogo('2026-11').tot; return [t.lordo, t.rit, t.netto]; })).toEqual([30.99, 6.2, 24.79]);
    expect(await page.evaluate(() => { const t = riepilogo('2026').tot; return [t.lordo, t.rit, t.netto]; })).toEqual([30.99, 6.2, 24.79]);
    expect(await page.evaluate(pid => { const v = valoriWord(pid, ['2026-11'])._n; return [v.lordo, v.rit, v.netto]; }, pid)).toEqual([30.99, 6.2, 24.79]);
    expect(await page.evaluate(() => oreMesi('2026')[0].progetti.map(p => [p.lordo, p.rit, p.netto]))).toEqual([[30.99, 6.2, 24.79]]);
    expect(await page.evaluate(pid => dovuti('2026-11').find(d => d.pid === pid && d.t === 'o').imp, pid)).toBe(24.79);
    // ogni attività da sola resta con la sua ritenuta (finestra dell'attività)
    expect(await page.evaluate(() => soldiOre(D().eventi.e0).rit)).toBe(2.07);
    await page.evaluate(() => renderDoc());
    const card = page.locator('.card.pc', { hasText: 'ore e ritenuta' });
    await expect(card.locator('.kv', { hasText: 'Ritenuta' })).toContainText('6,20 €');
    await expect(card.locator('.kv.big')).toContainText('24,79 €');
    expect(errori).toEqual([]);
  });
  test('ricevute diverse restano separate: due mesi e due percentuali si arrotondano ognuno per conto suo', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await progetto(page, [{ fisso: '10.33' }, { fisso: '10.33', data: '2026-10-05' }, { fisso: '10.33', rit: 10 }]);
    // novembre 20%: 2,066 → 2,07; ottobre 20%: 2,07; novembre 10%: 1,03 → 5,17
    expect(await page.evaluate(() => riepilogo('2026').tot.rit)).toBe(5.17);
    expect(errori).toEqual([]);
  });
  test('serata 22:00-02:00 a 10 €/h → 4 ore e 40,00 € (prima 0); stesse cifre di prima per gli orari nello stesso giorno', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await progetto(page, [{ fasce: [{ da: '22:00', a: '02:00' }] }, { fasce: [{ da: '09:00', a: '12:30' }, { da: '14:00', a: '15:00' }] }]);
    expect(await page.evaluate(() => [soldiOre(D().eventi.e0), soldiOre(D().eventi.e1)].map(s => [s.ore, s.lordo]))).toEqual([[4, 40], [4.5, 45]]);
    expect(await page.evaluate(() => oreFasce([{ da: '08:00', a: '08:00' }, { da: '', a: '10:00' }]))).toBe(0);
    expect(errori).toEqual([]);
  });
});

// ================= E · D-188 n. 23: «prima → dopo» =================
test.describe('24c.41 · D-188 n. 23: «prima → dopo» in «Elimina i dati di un mese»', () => {
  const dati = page => page.evaluate(() => {
    const l = Stip15.nuovoLavoro('fisso'); l.nome = 'Ditta Esempio'; l.dal = '2026-01-01'; D().lavori = { [l.id]: l };
    const f = uid(); D().fissi = { [f]: { id: f, cat: 'casa', nome: 'Affitto', importo: '500', giorno: '3', dal: '2026-08', al: '', rate: '', nota: '', updatedAt: 1 } };
    D().entrate = {}; D().spesePers = {}; D().buste = {};
    [['2026-08', '2026-09-10'], ['2026-09', '2026-10-10'], ['2026-10', '2026-11-10']].forEach(([m, d]) => { D().entrate[`lav|${l.id}|${m}`] = { entrato: true, data: d, importo: 1560, updatedAt: 1 }; });
    [['2026-10-12', 200], ['2026-10-20', 250], ['2026-11-12', 350], ['2026-12-02', 80]].forEach(([d, v], i) => { const id = 's' + i; D().spesePers[id] = { id, data: d, cat: 'spesa', importo: v, nota: 'Spesa inventata', created: i, updatedAt: 1 }; });
    changed(); render(); });
  const apriEM = async (page, ym) => { await page.evaluate(ym => { cur = ym; tab = 'pro'; render(); (e => { for (let d = e && e.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; })($('emApri')); }, ym);
    await page.click('#emApri'); await expect(page.locator('#emModal')).toBeVisible(); };
  test('spese di ottobre (450,00 €): «Soldi rimanenti di ottobre 610,00 € → 1.060,00 €» e «I mesi dopo cambiano di + 450,00 €»; «Annulla» non tocca niente; l’occhio nasconde le cifre', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await dati(page);
    const prima = await page.evaluate(() => JSON.stringify(D()));
    expect(await page.evaluate(() => [contiMese('2026-10').rimanenti, rimastiPrima('2026-11')])).toEqual([610, 1170]);
    await apriEM(page, '2026-10');
    await page.locator('#emBody [data-em="sp"]').check(); await page.click('#emCont');
    const kv = page.locator('#emBody .kv.empd');
    await expect(kv.locator('span')).toHaveText('Soldi rimanenti di ottobre');
    await expect(kv.locator('b')).toHaveText('610,00 € → 1.060,00 €');
    await expect(page.locator('#emBody .empd2')).toHaveText('I mesi dopo cambiano di + 450,00 €.');
    // il conto non ha toccato i dati né mandato niente
    expect(await page.evaluate(() => JSON.stringify(D()))).toBe(prima);
    expect(await page.evaluate(() => [contiMese('2026-10').rimanenti, rimastiPrima('2026-11')])).toEqual([610, 1170]);
    // occhio
    await page.evaluate(() => document.body.classList.add('nascondi'));
    for (const s of ['#emBody .kv.empd b', '#emBody .empd2 b']) expect(await page.locator(s).evaluate(e => [/\d/.test(e.textContent), e.textContent.includes('•••')]), s).toEqual([false, true]); // 85: «•••» al posto della sfocatura
    await page.evaluate(() => document.body.classList.remove('nascondi'));
    await page.click('#emAnn');
    expect(await page.evaluate(() => JSON.stringify(D()))).toBe(prima);
    expect(errori).toEqual([]);
  });
  test('il mese in corso (dicembre): solo la riga del mese, niente «mesi dopo»; eliminando davvero il numero è quello annunciato', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await dati(page);
    await apriEM(page, '2026-12');
    await page.locator('#emBody [data-em="sp"]').check(); await page.click('#emCont');
    await expect(page.locator('#emBody .kv.empd b')).toHaveText('-580,00 € → -500,00 €');
    await expect(page.locator('#emBody .empd2')).toHaveCount(0);
    await page.locator('#emSenza').check(); await page.click('#emVia'); await expect(page.locator('#emModal')).toBeHidden();
    expect(await page.evaluate(() => contiMese('2026-12').rimanenti)).toBe(-500);
    expect(errori).toEqual([]);
  });
  test('ottobre con lo stipendio e le spese: le spese della banca prima dello stipendio tornano nel mese; il conto lo segue', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await dati(page);
    await apriEM(page, '2026-11');
    await page.locator('#emBody [data-em="en"]').check(); await page.click('#emCont');
    // novembre: stipendio 1.560 − affitto 500 − spese 350 = 710 → senza lo stipendio −850; i mesi dopo −1.560
    await expect(page.locator('#emBody .kv.empd b')).toHaveText('710,00 € → -850,00 €');
    await expect(page.locator('#emBody .empd2')).toHaveText('I mesi dopo cambiano di − 1.560,00 €.');
    expect(errori).toEqual([]);
  });
});

// ================= F · chi non usa la lista della banca e non ha turni sovrapposti: stesse cifre della 24c.40 =================
test.describe('24c.41 · stesse cifre della 24c.40', () => {
  test('lavoro a turni senza sovrapposizioni, progetti con importi interi, spese a mano, uscite fisse: conti del mese, dell’anno e tasse uguali', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const r = await page.evaluate(() => {
      const l = Stip15.nuovoLavoro('turni'); Object.assign(l, { id: 'lt', nome: 'Turni Esempio', dal: '2026-01-01', paga: { tipo: 'oraria', importo: '9.5' } }); D().lavori = { lt: l }; D().turni = {};
      [['2026-11-02', '06:00', '14:00'], ['2026-11-02', '14:00', '18:00'], ['2026-11-03', '22:00', '06:00'], ['2026-11-05', '08:00', '12:30']].forEach(([data, da, a], i) => { D().turni['t' + i] = { id: 't' + i, lid: 'lt', data, da, a, tipo: '', updatedAt: 1 }; });
      const p = nuovoProgetto(); p.nome = 'Progetto Esempio'; p.ore.attivo = true; p.ore.categoria = 'occasionale'; p.ore.ritenuta = 20; p.ore.tariffa = 15; D().progetti = { [p.id]: p }; D().eventi = {};
      [['2026-11-10', [{ da: '09:00', a: '11:00' }]], ['2026-11-12', [{ da: '15:00', a: '18:30' }]], ['2026-10-03', [{ da: '10:00', a: '12:00' }]]].forEach(([data, fasce], i) => { D().eventi['e' + i] = { id: 'e' + i, pid: p.id, data, tipo: 'altro', titolo: '', ore: true, fasce, rimborso: false, spese: [], created: i, updatedAt: 1 }; });
      D().spesePers = { s1: { id: 's1', data: '2026-11-04', importo: 23.4, nota: 'Spesa', cat: 'spesa', created: 1, updatedAt: 1 } };
      D().fissi = { f1: { id: 'f1', cat: 'casa', nome: 'Affitto', importo: '450', giorno: '3', dal: '2026-01', al: '', rate: '', nota: '', updatedAt: 1 } };
      changed(); render();
      const M = StipCalc.calcolaMese(l, Object.values(D().turni), '2026-11');
      const t = riepilogo('2026').tot;
      return { lordo: M.lordo, ore: M.T.lav, prog: [t.ore, t.lordo, t.rit, t.netto], mese: contiMese('2026-11').rimanenti, anno: contiAnno('2026').rimanenti, dovuti: dovuti('2026').map(d => d.imp) };
    });
    // cifre lette sulla 24c.40 (main 53861d4) con gli stessi dati
    expect(r).toEqual({ lordo: 232.75, ore: 24.5, prog: [7.5, 112.5, 22.5, 90], mese: -473.4, anno: -5423.4, dovuti: [24, 66] });
    expect(errori).toEqual([]);
  });
});
