// 24c.42 · residui di D-188, seconda parte: n. 2 (passi anche dopo «Archivia su Drive»), n. 3 b (riquadro chiuso con Entrate/Uscite
// nette), n. 7 (turni da foto: le assenze restano), n. 15 (pausa non pagata, tredicesima, bollo, CU con i rimborsi, CU sportiva),
// n. 16 (dati rovinati da Drive, busta eliminata, PDF nel cestino, ?tab=, cache senza parametri). Le ferie, la mezza giornata, i saldi
// rotti e l'importo delle uscite sono in v24c42-calcoli.spec.js; la detrazione di base in calcoli.spec.js (T11); il riquadro della CSP
// in csp.spec.js. Solo dati inventati (D-089). Orologio fisso: venerdì 4 dicembre 2026.
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio, BASE } = require('./helpers/app');
const B = require('./helpers/banca-finta');

const OGGI = '2026-12-04T10:00:00+01:00';
async function telefono(browser, { ora = OGGI, drive = new DriveFinto() } = {}) {
  const d = await nuovoDispositivo(browser, { drive, ora, telefono: true });
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && window.Banca && window.EntrateExtra && Archivio.avviata);
  await dopoAvvio(d.page); return { ...d, drive };
}
const dlgSi = page => page.locator('#dlgBtns [data-i="1"]');

// ================= n. 2 · file della banca dopo «Archivia su Drive» =================
test('n. 2 (domanda 93 A): dopo «Archivia su Drive» la frase e i passi per togliere il file dal telefono', async ({ browser }) => {
  const { page, errori } = await telefono(browser);
  await page.evaluate(() => vaiA('dsp'));
  await page.setInputFiles('#bcFile', B.file(B.lista([B.carta('01/12/2026', -12, 'NEGOZIO ESEMPIO')])));
  await expect(page.locator('#bcList [data-bc]')).toHaveCount(1);
  await page.click('#bcImporta'); await page.click('#bcArch');
  await expect(page.locator('#bcDopo .bcesito')).toHaveText('✓ File archiviato su Drive, nella cartella «Soldirini/Movimenti banca».');
  await expect(page.locator('#bcDopo p.sm').filter({ hasText: 'ancora nel telefono' })).toHaveText('Il file che hai scaricato è ancora nel telefono, con il tuo IBAN e il tuo nome. Soldirini non può cancellarlo da sola: se vuoi, toglilo così.');
  await expect(page.locator('#bcDopo ol.passi')).toHaveCount(2);
  await expect(page.locator('#bcDopo .bcpt').first()).toHaveText('Android');
  expect(errori).toEqual([]);
});

// ================= n. 3 b · riquadro chiuso con la scelta accesa =================
test('n. 3 b (domanda 101 A): entrate 1.600, spese 800, messi 175, prelevati 30 → «Entrate 1.600,00 € · Uscite 945,00 €», restano 655,00 €', async ({ browser }) => {
  const { page, errori } = await telefono(browser);
  await page.evaluate(() => {
    impost().salvaToglie = true;
    D().entrateExtra = { x1: { id: 'x1', data: '2026-12-01', importo: 1600, tipo: 'regalo', nota: '', created: 1, updatedAt: 1 } };
    D().spesePers = { s1: { id: 's1', data: '2026-12-02', importo: 800, cat: 'spesa', nota: '', created: 1, updatedAt: 1 } };
    D().risparmi = { 'mv:a': { data: '2026-12-02', importo: '175', ob: '', nota: '', updatedAt: 1 }, 'mv:b': { data: '2026-12-03', importo: '-30', ob: '', nota: '', updatedAt: 1 } };
    changed(); cur = '2026-12'; vaiA('rie');
  });
  await expect(page.locator('#rieTot .hero .rim .det')).toHaveText('Entrate 1.600,00 € · Uscite 945,00 €');
  expect(await page.evaluate(() => contiMese('2026-12').rimanenti)).toBe(655);
  // 24c.58 (Ste): la scelta non c'è più, anche con il vecchio valore spento nei dati i risparmi contano
  await page.evaluate(() => { impost().salvaToglie = false; changed(); render(); });
  await expect(page.locator('#rieTot .hero .rim .det')).toHaveText('Entrate 1.600,00 € · Uscite 945,00 €');
  expect(errori).toEqual([]);
});

// ================= n. 7 · turni da foto =================
test('n. 7 (domanda 105 A): la foto sostituisce solo i turni di lavoro; ferie già scritte restano; giorno grigio non toccato; niente doppioni', async ({ browser }) => {
  const { page, errori } = await telefono(browser);
  const r = await page.evaluate(() => {
    const l = Stip15.nuovoLavoro('turni'); l.nome = 'Reparto Esempio'; l.tipi.forEach((t, i) => { t.id = t.id || 't' + i; }); D().lavori = { [l.id]: l };
    const lav = l.tipi.find(t => t.cat === 'lavoro'), fer = l.tipi.find(t => t.cat === 'ferie');
    const T = (id, data, tipo) => ({ id, lid: l.id, data, tipo, da: '', a: '', pausa: '', ore: '', nota: '', updatedAt: 1 });
    D().turni = { a: T('a', '2026-12-10', fer.id), b: T('b', '2026-12-11', fer.id), c: T('c', '2026-12-12', lav.id) };
    changed();
    const ft = { lid: l.id, ym: '2026-12', nome: '', proposta: { '2026-12-10': [lav.id], '2026-12-11': [], '2026-12-12': [lav.id, fer.id] } };
    FotoTurni.applicaProposta(l, ft.proposta, '', Date.now());
    const vivi = Object.values(D().turni).filter(t => !t.deleted).map(t => [t.data, t.tipo === fer.id ? 'ferie' : 'lavoro']).sort();
    return { vivi, cDel: !!D().turni.c.deleted };
  });
  expect(r.vivi).toEqual([['2026-12-10', 'ferie'], ['2026-12-10', 'lavoro'], ['2026-12-11', 'ferie'], ['2026-12-12', 'ferie'], ['2026-12-12', 'lavoro']]);
  expect(r.cDel).toBe(true); // il turno di lavoro vecchio del 12 è sostituito da quello della foto
  expect(errori).toEqual([]);
});

// ================= n. 15 · calcoli del dipendente =================
test.describe('24c.42 · D-188 n. 15', () => {
  test('pausa: la frase «solo la pausa non pagata» nel lavoro e nel turno', async ({ browser }) => {
    const { page } = await telefono(browser);
    await expect(page.locator('#lvPausaN')).toHaveText('Pausa in minuti: scrivi solo la pausa non pagata. Se è pagata, lascia 0.');
    await expect(page.locator('#tuPausaN')).toHaveText('Scrivi solo la pausa non pagata. Se è pagata, lascia 0.');
    await expect(page.locator('#tuPausa')).toHaveAttribute('aria-describedby', 'tuPausaN');
  });

  test('tredicesima (domanda 55): busta di dicembre più alta della stima → «Può essere la tredicesima»; a novembre no', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const h = await page.evaluate(() => {
      const l = Stip15.nuovoLavoro('fisso'); l.nome = 'Ditta Esempio'; l.dal = '2026-01-01'; l.paga.importo = '1500'; D().lavori = { [l.id]: l };
      D().buste = { [`${l.id}|2026-12`]: { lid: l.id, mese: '2026-12', lordo: '2800', netto: '2200', updatedAt: 1 }, [`${l.id}|2026-11`]: { lid: l.id, mese: '2026-11', lordo: '1800', netto: '1400', updatedAt: 1 } };
      changed(); const t = id => { const d = document.createElement('div'); d.innerHTML = id; return d.textContent; };
      return [t(Stip15.cardMese(l, '2026-12')), t(Stip15.cardMese(l, '2026-11'))];
    });
    expect(h[0]).toMatch(/In busta ci sono [\d.,]+ € in più della stima\. Questa cifra può comprendere la tredicesima: la stima non la conta\./);
    expect(h[1]).toMatch(/In busta ci sono [\d.,]+ € in più della stima\./);
    expect(h[1]).not.toContain('tredicesima');
    expect(errori).toEqual([]);
  });

  test('bollo (domanda 59, P-B1): promemoria sotto «ore e ritenuta» solo con un lordo oltre 77,47 €', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const FRASE = 'Sopra 77,47 € sulla ricevuta va di solito una marca da bollo da 2 €. Se non sai se serve, chiedi alla società o al commercialista.';
    const prova = async fisso => {
      await page.evaluate(fisso => {
        const p = Object.values(D().progetti || {})[0] || (() => { const q = nuovoProgetto(); q.nome = 'Corso Esempio'; q.ore.attivo = true; q.ore.categoria = 'occasionale'; q.ore.ritenuta = 20; D().progetti = { [q.id]: q }; return q; })();
        D().eventi = { e1: { id: 'e1', pid: p.id, data: '2026-12-02', tipo: 'altro', titolo: '', ore: true, fasce: [], rimborso: false, spese: [], fisso, created: 1, updatedAt: 1 } };
        changed(); cur = '2026-12'; vaiA('drit');
      }, fisso);
      return page.locator('#docList .bollo').count();
    };
    expect(await prova(77.47)).toBe(0);
    expect(await prova(77.48)).toBe(1);
    await expect(page.locator('#docList .bollo')).toHaveText(FRASE);
    // 3 attività da 30,99 → 92,97: un promemoria solo, per la ricevuta del mese
    await page.evaluate(() => { const pid = Object.keys(D().progetti)[0]; D().eventi = {}; for (const g of ['01', '02', '03']) D().eventi['e' + g] = { id: 'e' + g, pid, data: `2026-12-${g}`, tipo: 'altro', titolo: '', ore: true, fasce: [], rimborso: false, spese: [], fisso: 30.99, created: 1, updatedAt: 1 }; changed(); render(); });
    await expect(page.locator('#docList .bollo')).toHaveCount(1);
    expect(errori).toEqual([]);
  });

  async function conCU(page, cu) {
    return page.evaluate(cu => {
      const p = nuovoProgetto(); p.nome = 'Corso Esempio'; p.ore.attivo = true; p.ore.categoria = 'occasionale'; p.ore.ritenuta = 20; p.rimborso.attivo = true; D().progetti = { [p.id]: p };
      D().eventi = { e1: { id: 'e1', pid: p.id, data: '2026-03-10', tipo: 'altro', titolo: '', ore: true, fasce: [], rimborso: true, spese: [{ importo: 200, desc: 'treno' }], fisso: 3000, created: 1, updatedAt: 1 } };
      D().cu = { c1: Object.assign({ id: 'c1', tipo: 'autonomo', anno: 2026, comm: 'Società Esempio', pid: p.id, p4: '', p7: '', p8: '', p9: '', updatedAt: 1 }, cu) };
      changed(); cur = '2026-12'; vaiA('tas'); const d = document.querySelector('#tasList details[data-fold="tas:cu"]'); d.open = true;
      return d.querySelector(':scope > summary .sum').textContent;
    }, cu);
  }
  test('CU (domanda 50 A): rimborsi dentro il punto 4 → riga «spiegato» grigia, niente rosso; rimborsi non scritti nel punto 7 → arancio', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    // CU2: punto 4 = compensi + rimborsi
    expect(await conCU(page, { p4: 3200, p9: 600 })).toBe('1 CU · 1/1 ok');
    const r4 = page.locator('.cmp').filter({ hasText: 'punto 4' });
    await expect(r4).toHaveClass(/\bsp\b/); await expect(r4.locator('em')).toHaveText('spiegato');
    await expect(page.locator('.cmpn').filter({ hasText: 'Il punto 4 comprende' })).toHaveClass(/muted/);
    await expect(page.locator('#tasList .cmp.ko')).toHaveCount(0);
    await expect(page.locator('#tasList .note').filter({ hasText: 'I numeri non tornano' })).toHaveCount(0);
    // CU3: punto 7 senza i rimborsi
    expect(await conCU(page, { p4: 3000, p7: 0, p9: 600 })).toBe('1 CU · 1/1 ok');
    const r7 = page.locator('.cmp').filter({ hasText: 'punto 7' });
    await expect(r7).toHaveClass(/\bwa\b/); await expect(r7.locator('em')).toHaveText('−200,00 €');
    await expect(page.locator('.cmpn.wa')).toHaveText('Alcuni committenti non scrivono i rimborsi nella CU. Se hai dubbi, chiedi al committente o al commercialista.');
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('.cmpn.wa')).color)).toBe(await page.evaluate(() => { const s = document.createElement('span'); s.style.color = 'var(--warn)'; document.body.append(s); const c = getComputedStyle(s).color; s.remove(); return c; }));
    // una differenza vera resta rossa
    await conCU(page, { p4: 3500, p9: 600 });
    await expect(page.locator('.cmp').filter({ hasText: 'punto 4' })).toHaveClass(/\bko\b/);
    await expect(page.locator('#tasList .note').filter({ hasText: 'I numeri non tornano' })).toHaveCount(1);
    expect(errori).toEqual([]);
  });

  test('CU sportiva (domanda 51 A): con un progetto sportivo dello stesso anno l’app chiede; con «Sì» non la somma due volte', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => {
      const p = nuovoProgetto(); p.nome = 'Squadra Esempio'; p.ore.attivo = true; p.ore.categoria = 'sportivo'; p.ore.ritenuta = 0; D().progetti = { [p.id]: p };
      D().eventi = { e1: { id: 'e1', pid: p.id, data: '2026-03-10', tipo: 'altro', titolo: '', ore: true, fasce: [], rimborso: false, spese: [], fisso: 16000, created: 1, updatedAt: 1 } };
      changed(); cur = '2026-12'; vaiA('tas');
    });
    const carica = async () => { await page.evaluate(() => { openCU(null); $('cuTipo').value = 'dipendente'; togCU(); $('cuAnno').value = '2026'; $('cuComm').value = 'Squadra Esempio'; $('cu-p1').value = '16.000,00'; }); await page.click('#cuSave'); };
    await carica();
    await expect(page.locator('#dlgMsg')).toHaveText('Questa CU è dei compensi sportivi che segni in Progetti?');
    await expect(page.locator('#dlgBtns button')).toHaveText(['No, è lavoro dipendente', 'Sì, sono i compensi sportivi']);
    await dlgSi(page).click();
    expect(await page.evaluate(() => { const c = Object.values(D().cu)[0]; const S = stimaTasse('2026'); return [c.sport, S.altri, S.daCU]; })).toEqual([true, 0, false]);
    await page.evaluate(() => { const d = document.querySelector('#tasList details[data-fold="tas:cu"]'); d.open = true; });
    await expect(page.locator('#tasList .cuitem')).toContainText('compensi sportivi');
    await expect(page.locator('#tasList .cuitem')).toContainText('Compensi sportivi 16.000,00 €: sono già contati in Progetti, quindi Soldirini non li somma una seconda volta.'); // 02 t86 B5
    await expect(page.locator('[data-cusport]')).toHaveText('Cambia: non sono compensi sportivi'); // 02 t86 B6
    // «Non sono i compensi sportivi»: torna lavoro dipendente e conta negli altri redditi
    await page.locator('[data-cusport]').click();
    expect(await page.evaluate(() => { const S = stimaTasse('2026'); return [Object.values(D().cu)[0].sport, S.altri, S.daCU]; })).toEqual([false, 16000, true]);
    // una CU modificata non chiede di nuovo; senza progetto sportivo non chiede mai
    await page.evaluate(() => { openCU(Object.values(D().cu)[0]); }); await page.click('#cuSave');
    await expect(page.locator('#dlg')).toBeHidden();
    // 24c.66 · M4 (04 R-CU-7): senza progetto sportivo non chiede dei compensi sportivi; senza lavori nell'app chiede se aggiungere il lavoro
    await page.evaluate(() => { D().cu = {}; D().eventi = {}; changed(); }); await carica();
    await expect(page.locator('#dlgMsg')).toHaveText('Questa CU è di un lavoro che non hai in Soldirini. Vuoi aggiungerlo?');
    await page.locator('#dlgBtns [data-i="0"]').click();
    await expect(page.locator('#dlg')).toBeHidden();
    expect(await page.evaluate(() => Object.values(D().cu).filter(c => !c.deleted).map(c => c.sport))).toEqual([undefined]);
    expect(errori).toEqual([]);
  });
});

// ================= n. 16 · dati rovinati, buste eliminate =================
test.describe('24c.42 · D-188 n. 16', () => {
  test('uscita a rate senza mese di inizio (domanda 42 A): non conta in nessun mese, «Da controllare»; rate strane come senza rate', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const r = await page.evaluate(() => {
      D().fissi = { r1: { id: 'r1', cat: 'casa', nome: 'Rata telefono', importo: '100', giorno: '3', dal: '', al: '', rate: '6', nota: '', updatedAt: 1 },
        r2: { id: 'r2', cat: 'casa', nome: 'Affitto', importo: '500', giorno: '3', dal: '2026-01', al: '', rate: '', nota: '', updatedAt: 1 },
        r3: { id: 'r3', cat: 'casa', nome: 'Rata strana', importo: '50', giorno: '3', dal: '2026-11', al: '', rate: '2,5', nota: '', updatedAt: 1 } };
      changed(); tab = 'pro'; render(); document.querySelectorAll('#fixList').forEach(e => { for (let x = e.closest('details'); x; x = x.parentElement.closest('details')) x.open = true; });
      return { dic: contiMese('2026-12').fTot, gen30: contiMese('2030-01').fTot };
    });
    expect(r).toEqual({ dic: 550, gen30: 550 }); // Affitto + Rata strana (senza fine); la rata senza inizio mai
    await expect(page.locator('#fixList .fxck')).toHaveText(['Da controllare', 'Le altre uscite fisse']); // 02 t86 B14
    await expect(page.locator('#fixList [data-fx="r1"]')).toContainText('⚠ Controlla: manca il mese di inizio, per ora non conta. Apri l’uscita e scegli il mese.');
    await expect(page.locator('#fixList [data-fx]').first()).toHaveAttribute('data-fx', 'r1');
    await expect(page.locator('#fixList [data-fx="r2"] .warn')).toHaveCount(0);
    expect(errori).toEqual([]);
  });

  test('importi negativi o enormi (domanda 26 A): contano 0 con «⚠ Controlla l’importo»; Drive non cambia', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const r = await page.evaluate(() => {
      D().spesePers = { a: { id: 'a', data: '2026-12-02', importo: -100, cat: 'spesa', nota: '', created: 1, updatedAt: 1 },
        b: { id: 'b', data: '2026-12-02', importo: 20, cat: 'spesa', nota: '', created: 1, updatedAt: 1 },
        c: { id: 'c', data: '2026-12-03', importo: 5e9, cat: 'spesa', nota: '', created: 1, updatedAt: 1 } };
      D().fissi = { f: { id: 'f', cat: 'casa', nome: 'Luce', importo: '-40', giorno: '3', dal: '2026-01', al: '', rate: '', nota: '', updatedAt: 1 } };
      changed(); cur = '2026-12'; const C = contiMese('2026-12'); return { sp: C.sp, fTot: C.fTot, imp: D().spesePers.a.importo };
    });
    expect(r).toEqual({ sp: 20, fTot: 0, imp: -100 });
    await page.evaluate(() => { tab = 'cal'; render(); apriGiorno('2026-12-02'); });
    await expect(page.locator('#daySpese .sprow').filter({ hasText: '⚠ Controlla l’importo' })).toHaveCount(1);
    await expect(page.locator('#daySpese .tuh small')).toHaveText('20,00 €');
    await page.evaluate(() => { tab = 'pro'; render(); for (let x = $('fixList').closest('details'); x; x = x.parentElement.closest('details')) x.open = true; });
    await expect(page.locator('#fixList [data-fx="f"]')).toContainText('⚠ Controlla l’importo');
    expect(errori).toEqual([]);
  });

  test('saldi assurdi (R-D8): segno nella pagina del lavoro; busta senza mese (R-D10) in «Da controllare» e fuori dai conti', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const lid = await page.evaluate(() => {
      const l = Stip15.nuovoLavoro('fisso'); l.nome = 'Ditta Esempio'; l.dal = '2026-01-01'; l.paga.importo = '1500'; D().lavori = { [l.id]: l };
      D().buste = { [`${l.id}|2026-10`]: { lid: l.id, mese: '2026-10', netto: '1200', lordo: '1500', ferie: '20', updatedAt: 1 },
        [`${l.id}|2026-11`]: { lid: l.id, mese: '2026-11', netto: '1200', lordo: '1500', ferie: '99999', updatedAt: 1 },
        rotta: { lid: l.id, mese: 'boh', netto: '900', updatedAt: 1 } };
      changed(); return l.id;
    });
    const t = await page.evaluate(lid => { const d = document.createElement('div'); d.innerHTML = Stip15.cardMese(D().lavori[lid], '2026-11'); return d.textContent; }, lid);
    expect(t).toContain('Saldi: Ferie: 20 giorni');
    expect(t).toContain('⚠ Controlla i saldi della busta di novembre 2026: un numero non si legge, quindi Soldirini usa quelli della busta prima.');
    await page.evaluate(lid => Stip15.apriArchivio(lid), lid);
    await expect(page.locator('#baBody h3.bay').first()).toHaveText('Da controllare');
    await expect(page.locator('#baBody [data-bpkey="rotta"]')).toHaveCount(1);
    await expect(page.locator('#baBody')).toContainText('⚠ Controlla: manca il mese, per ora non conta. Apri la busta e scegli il mese.');
    // si sistema scegliendo il mese e salvando: la voce rotta sparisce, la busta conta nel mese scelto
    await page.locator('#baBody [data-bpkey="rotta"]').click();
    await expect(page.locator('#bpMese')).toHaveValue('');
    await page.fill('#bpMese', '2026-09'); await page.click('#bpSave');
    expect(await page.evaluate(lid => [D().buste.rotta.deleted, D().buste[`${lid}|2026-09`]?.netto], lid)).toEqual([true, '900']);
    expect(errori).toEqual([]);
  });

  test('busta eliminata (domande 48 A e 49 A): resta solo il segno; casella del PDF spenta di partenza; accesa → cestino di Drive', async ({ browser }) => {
    const drive = new DriveFinto();
    const { page, errori } = await telefono(browser, { drive });
    const lid = await page.evaluate(() => {
      const l = Stip15.nuovoLavoro('fisso'); l.nome = 'Ditta Esempio'; l.dal = '2026-01-01'; D().lavori = { [l.id]: l };
      for (const [m, f] of [['2026-10', 'pdf10'], ['2026-11', 'pdf11']]) D().buste[`${l.id}|${m}`] = { lid: l.id, mese: m, netto: '1400', lordo: '1900', file: { id: f, link: '', name: 'Busta paga.pdf' }, updatedAt: 1 };
      changed(); return l.id;
    });
    for (const f of ['pdf10', 'pdf11']) drive.file[f] = { id: f, name: 'Busta paga.pdf', parents: ['x'], mimeType: 'application/pdf', mt: Date.now(), corpo: '' };
    const togli = async (m, accendi) => {
      await page.evaluate(([lid, m]) => { Stip15.apriBusta(lid, m, true); }, [lid, m]);
      await page.click('#bpDel');
      await expect(page.locator('#dlgMsg')).toContainText(`Togliere la busta di ${m === '2026-10' ? 'ottobre' : 'novembre'} 2026 dall’app?`);
      await expect(page.locator('#dlgMsg')).toContainText('Sposta anche il PDF nel cestino di Drive');
      await expect(page.locator('#dlgCestino')).not.toBeChecked();
      if (accendi) await page.locator('#dlgCestino').check();
      await dlgSi(page).click();
      await expect(page.locator('#bpModal')).toBeHidden();
    };
    await togli('2026-10', false);
    expect(await page.evaluate(lid => D().buste[`${lid}|2026-10`], lid)).toEqual({ lid, mese: '2026-10', deleted: true, updatedAt: expect.any(Number) });
    expect(drive.file.pdf10.trashed).toBeFalsy();
    await togli('2026-11', true);
    await expect(page.locator('#toast')).toHaveText('✓ Il PDF è nel cestino di Drive.');
    expect(drive.file.pdf11.trashed).toBe(true);
    expect(Object.keys(await page.evaluate(lid => D().buste[`${lid}|2026-11`], lid)).sort()).toEqual(['deleted', 'lid', 'mese', 'updatedAt']);
    // senza il PDF su Drive: la frase di prima, nessuna casella
    await page.evaluate(lid => { D().buste[`${lid}|2026-09`] = { lid, mese: '2026-09', netto: '1400', updatedAt: 1 }; changed(); Stip15.apriBusta(lid, '2026-09', true); }, lid);
    await page.click('#bpDel');
    await expect(page.locator('#dlgMsg')).toHaveText('Togliere la busta di settembre 2026 dall’app? Il file su Drive resta.');
    await expect(page.locator('#dlgCestino')).toHaveCount(0);
    await page.locator('#dlgBtns [data-i="0"]').click();
    expect(errori).toEqual([]);
  });

  test('cedolino tolto: resta solo il segno, casella del PDF come per la busta', async ({ browser }) => {
    const drive = new DriveFinto();
    const { page, errori } = await telefono(browser, { drive });
    await page.evaluate(() => { D().cedolini = { '2026-11': { mese: '2026-11', netto: '900', file: { id: 'ced11', link: '', name: 'Cedolino.pdf' }, updatedAt: 1 } }; changed(); Pensione.apriCedolino('2026-11', true); });
    drive.file.ced11 = { id: 'ced11', name: 'Cedolino.pdf', parents: ['x'], mimeType: 'application/pdf', mt: Date.now(), corpo: '' };
    await page.evaluate(() => { $('cdDel').hidden = false; $('cdDel').click(); });
    await expect(page.locator('#dlgCestino')).not.toBeChecked();
    await dlgSi(page).click();
    expect(await page.evaluate(() => D().cedolini['2026-11'])).toEqual({ mese: '2026-11', deleted: true, updatedAt: expect.any(Number) });
    expect(drive.file.ced11.trashed).toBeFalsy();
    expect(errori).toEqual([]);
  });

  test('?tab= che non è una pagina dell’app: apre il Calendario; ?tab=rie come prima', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    for (const [q, atteso] of [['boh', 'cal'], ['<b>', 'cal'], ['rie', 'rie'], ['tas', 'tas']]) {
      await page.goto(`${BASE}?tab=${encodeURIComponent(q)}`); await page.waitForFunction(() => window.Stip15 && Archivio.avviata);
      expect(await page.evaluate(() => tab)).toBe(atteso);
    }
    expect(errori).toEqual([]);
  });

  test('memoria offline: sw.js salva le pagine sotto l’indirizzo senza parametri (lettura del file, il service worker in prova non gira su http)', async ({ browser }) => {
    const { page } = await telefono(browser);
    const sw = await page.evaluate(async () => (await (await fetch('sw.js')).text()));
    expect(sw).toContain("u = new URL(req.url); u.search = ''; u.hash = ''; caches.open(VERSIONE).then(c => c.put(u.href, copy))");
    expect(sw).not.toContain('c.put(req, copy)');
  });
});
