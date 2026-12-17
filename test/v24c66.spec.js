// 24c.66 · M4 della prova generale: le CU caricate entrano nella stima del 730 (regole e attese di 04, consegne/04-cu-nel-730.md,
// controllate da 07; scelte di Ste dell'11/12/2026: lavoro o progetto che non c'è si aggiunge dalla CU; nella vista Anno riga a parte).
// Dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { nuovoDispositivo } = require('./helpers/app');
const dlgSi = page => page.locator('#dlgBtns [data-i="1"]');

// due lavori stimati come nelle attese di 04 (Bar 14.000 e Hotel 16.000); la stima dei lavori è sostituita, la CU no
async function base(page, opz = {}) {
  await page.evaluate(o => {
    DB.data = emptyData(); DB.meta.seq = (DB.meta.seq || 0) + 1;
    D().lavori = {
      bar: Object.assign(nuovoLavoroFinto('bar', 'Bar Centrale', '2026-01-01', '2026-06-30'), o.barCong ? { conguaglio: 'si' } : {}),
      hot: nuovoLavoroFinto('hot', 'Hotel Lido', '2026-07-01', '2026-12-31'),
    };
    function nuovoLavoroFinto(id, nome, dal, al) { return { id, nome, dal, al, modo: 'fisso', paga: { tipo: 'mensile', importo: '' }, tipoRapporto: 'dip', updatedAt: 1 }; }
    window.redditiLavori730 = () => ({ lavori: [
      { id: 'bar', tipo: 'dip', R: 14000, dal: '2026-01-01', al: '2026-06-30', nome: 'Bar Centrale', cong: !!o.barCong, b15: 0, dicDopo: false, dic: 0, dicSenza: false },
      { id: 'hot', tipo: 'dip', R: 16000, dal: '2026-07-01', al: '2026-12-31', nome: 'Hotel Lido', cong: false, b15: 0, dicDopo: false, dic: 0, dicSenza: false }], luglio: true, ritSport: 0 });
    D().cu = {};
    for (const c of o.cu || []) D().cu[c.id] = Object.assign({ tipo: 'dipendente', anno: 2026, comm: '', p1: '', p2: '', p21: '', p391: '', p725: '', updatedAt: 1 }, c);
    for (const [nome, lordo] of o.progetti || []) {
      const p = nuovoProgetto(); p.id = nome; p.nome = nome; p.ore.attivo = true; p.ore.categoria = 'occasionale'; p.ore.ritenuta = 20; p.rimborso.attivo = false; D().progetti[p.id] = p;
      D().eventi['e' + nome] = { id: 'e' + nome, pid: p.id, data: '2026-03-10', tipo: 'altro', titolo: '', ore: true, fasce: [], fisso: String(lordo), rimborso: false, spese: [], created: 1, updatedAt: 1 };
    }
    for (const c of o.cuAut || []) D().cu[c.id] = Object.assign({ tipo: 'autonomo', anno: 2026, comm: '', causale: 'M', p4: '', p7: '', p8: '', p9: '', p10: '', v66: true, updatedAt: 1 }, c);
    DB.meta.seq++;
  }, opz);
}
const conto = page => page.evaluate(() => { const D7 = dati730('2026'); const S = StipCalc.stima730(Object.assign({}, D7.dati, { add: { reg: '1,73', com: '0,8', unica: false } }));
  return { R: S.R, ris: S.risultato, prR: D7.dati.progetti.R, prRit: D7.dati.progetti.rit, cu: D7.cu }; });
const BAR = { id: 'c1', lid: 'bar', comm: 'Bar Centrale', p2: 14200, p21: 2180, p725: 680, p391: 560 };

test.describe('24c.66 · CU nel 730', () => {
  test('lavoro dipendente: attese CU0, CU1, CU2, CU4 di 04 e frase «Cifre prese dalla CU»', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { telefono: false, ora: '2026-12-11T08:00:00+01:00' });
    const ris = async o => { await base(page, o); return page.evaluate(() => { const D7 = dati730('2026'); const S = StipCalc.stima730(D7.dati); return { R: S.R, ris: S.risultato, cu: D7.cu }; }); };
    expect(await ris({})).toEqual({ R: 30000, ris: 1919.9, cu: { nomi: [], tutti: false } }); // CU0
    expect(await ris({ cu: [BAR] })).toEqual({ R: 30200, ris: 2046.55, cu: { nomi: ['Bar Centrale'], tutti: false } }); // CU1
    expect((await ris({ cu: [{ id: 'c9', comm: 'Bar Centrale', p1: 14200, p21: 2180 }] })).ris).toBe(1919.9); // CU2: non collegata, fuori
    expect(await ris({ barCong: true, cu: [BAR, { id: 'c2', lid: 'hot', comm: 'Hotel Lido', p2: 30200, p21: 4382 }] })).toEqual({ R: 30200, ris: 0, cu: { nomi: ['Bar Centrale', 'Hotel Lido'], tutti: true } }); // CU4
    expect((await ris({ barCong: true, cu: [BAR] })).R).toBe(30000); // solo la CU del vecchio: non si usa (R-CU-3)
    expect((await ris({ cu: [Object.assign({}, BAR, { sport: true })] })).ris).toBe(1919.9); // CU3: compensi sportivi, fuori
    // la scheda del 730 e la scheda della CU
    await base(page, { cu: [BAR, { id: 'c9', comm: 'Pizzeria Vecchia', p1: 3000, p21: 0 }] });
    await page.evaluate(() => { cur = '2026-12'; vaiA('tas'); document.querySelectorAll('#tasList details').forEach(d => d.open = true); });
    await expect(page.locator('#cu730')).toHaveText('Cifre prese dalla CU per: Bar Centrale. Il resto è una stima dell’app.');
    await expect(page.locator('#tasList .cuitem').filter({ hasText: 'Pizzeria Vecchia' })).toContainText('Collega questa CU al suo lavoro per usarla nella dichiarazione.');
    await expect(page.locator('#tasList .cuitem').filter({ hasText: 'Bar Centrale' })).toContainText('Lavoro: Bar Centrale. Conta nella dichiarazione dell’anno.');
    expect(errori).toEqual([]);
  });

  test('lavoro autonomo: attese CA1-CA5 di 04, punto 10 e causale A fuori', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { telefono: false, ora: '2026-12-11T08:00:00+01:00' });
    const CORSI = { id: 'a1', pids: ['Corsi'], comm: 'Corsi', p4: 2200, p7: 0, p8: 2200, p9: 440 };
    await base(page, { progetti: [['Corsi', 2000]] }); expect(await conto(page)).toMatchObject({ prR: 2000, prRit: 400, R: 32000, ris: 2404.12 }); // CA1
    await base(page, { progetti: [['Corsi', 2000]], cuAut: [CORSI] }); expect(await conto(page)).toMatchObject({ prR: 2200, prRit: 440, R: 32200, ris: 2477.56, cu: { nomi: ['Corsi'], tutti: false } }); // CA2
    // CA3: «Scuola Arte» aggiunta dalla CU (progetto senza attività, collegato)
    const arte = [['Corsi', 2000], ['Scuola Arte', 0]], ARTE = { id: 'a2', pids: ['Scuola Arte'], comm: 'Scuola Arte', p4: 1000, p8: 1000, p9: 200 };
    await base(page, { progetti: arte, cuAut: [ARTE] }); expect(await conto(page)).toMatchObject({ prR: 3000, prRit: 600, R: 33000, ris: 2771.13 });
    await base(page, { progetti: arte, cuAut: [CORSI, ARTE] }); expect(await conto(page)).toMatchObject({ prR: 3200, prRit: 640, R: 33200, ris: 2844.57 }); // CA4
    await base(page, { progetti: [['Corsi', 2000]], cuAut: [{ id: 'a3', pids: [], comm: 'Scuola Arte', p4: 1000, p8: 1000, p9: 200 }] }); expect((await conto(page)).ris).toBe(2404.12); // CA5
    // il pid vecchio vale come lista di uno; punto 8 vuoto → 4 − 7; punto 10 o causale A → fuori
    await base(page, { progetti: [['Corsi', 2000]], cuAut: [{ id: 'a4', pid: 'Corsi', p4: 2300, p7: 100, p8: '', p9: 440 }] }); expect((await conto(page)).prR).toBe(2200);
    // R-CU-10b: una CU salvata prima della 24c.66 resta fuori finché non la salvi di nuovo; salvata, il pid diventa la lista pids
    await base(page, { progetti: [['Corsi', 2000]], cuAut: [{ id: 'a5', pid: 'Corsi', p4: 2200, p8: 2200, p9: 440, v66: undefined }] }); expect((await conto(page)).prR).toBe(2000);
    await page.evaluate(() => { cur = '2026-12'; vaiA('tas'); document.querySelectorAll('#tasList details').forEach(d => d.open = true); });
    await expect(page.locator('#tasList .cuitem')).toContainText('Questa CU non è ancora usata nella dichiarazione: controlla i numeri e salvala di nuovo.');
    await page.evaluate(() => openCU(D().cu.a5)); await page.click('#cuSave');
    expect(await conto(page)).toMatchObject({ prR: 2200, prRit: 440 });
    expect(await page.evaluate(() => [D().cu.a5.pids, 'pid' in D().cu.a5, D().cu.a5.v66])).toEqual([['Corsi'], false, true]);
    await base(page, { progetti: [['Corsi', 2000]], cuAut: [Object.assign({}, CORSI, { p10: 440 })] }); expect((await conto(page)).prR).toBe(2000);
    await base(page, { progetti: [['Corsi', 2000]], cuAut: [Object.assign({}, CORSI, { causale: 'A' })] }); expect((await conto(page)).prR).toBe(2000);
    expect(errori).toEqual([]);
  });

  test('B2 (04, ok di Ste 17/12): sotto la CU l’elenco dei pagamenti segue i progetti collegati (pids), anche più di uno', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { telefono: false, ora: '2026-12-11T08:00:00+01:00' });
    const elenco = async o => { await base(page, o); await page.evaluate(() => { cur = '2026-12'; vaiA('tas'); document.querySelectorAll('#tasList details').forEach(d => d.open = true); });
      return page.locator('#tasList .cuitem details.extra summary').allTextContents(); };
    expect(await elenco({ progetti: [['Corsi', 2000], ['Scuola Arte', 500]], cuAut: [{ id: 'a1', pids: ['Corsi'], comm: 'Corsi', p4: 2200, p7: 0, p8: 2200, p9: 440 }] })).toEqual(['Pagamenti 2026 di Corsi (1)']);
    expect(await elenco({ progetti: [['Corsi', 2000], ['Scuola Arte', 500]], cuAut: [{ id: 'a6', pids: ['Corsi', 'Scuola Arte'], comm: 'Insieme', p4: 2500, p8: 2500, p9: 500 }] })).toEqual(['Pagamenti 2026 dei progetti collegati (2)']);
    await expect(page.locator('#tasList .cuitem details.extra .due')).toHaveCount(2);
    expect(errori).toEqual([]);
  });

  test('modulo: lavoro proposto, lavoro e progetto aggiunti dalla CU, una CU per lavoro', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { telefono: false, ora: '2026-12-11T08:00:00+01:00' });
    await base(page, {});
    await page.evaluate(() => { cur = '2026-12'; vaiA('tas'); });
    // proposta: il lavoro con lo stesso nome del committente
    await page.evaluate(() => { openCU(null); $('cuTipo').value = 'dipendente'; $('cuAnno').value = '2026'; $('cuComm').value = 'hotel lido'; $('cuComm').dispatchEvent(new Event('change')); togCU(); });
    await expect(page.locator('#cuLid')).toHaveValue('hot');
    await expect(page.locator('#cuLid option')).toHaveText(['Bar Centrale', 'Hotel Lido', 'Nessuno di questi']);
    await expect(page.locator('#cuNuovo')).toBeHidden();
    await page.fill('#cu-p2', '16.100,00'); await page.fill('#cu-p21', '2.200,00'); await page.click('#cuSave');
    expect(await page.evaluate(() => Object.values(D().cu).filter(c => !c.deleted).map(c => [c.lid, c.p2, c.p21]))).toEqual([['hot', 16100, 2200]]);
    // seconda CU per lo stesso lavoro: si chiede di sostituirla
    await page.evaluate(() => { openCU(null); $('cuTipo').value = 'dipendente'; $('cuAnno').value = '2026'; $('cuComm').value = 'Hotel Lido'; $('cuComm').dispatchEvent(new Event('change')); togCU(); });
    await page.fill('#cu-p2', '16.200,00'); await page.click('#cuSave');
    await expect(page.locator('#dlgMsg')).toHaveText('Per questo lavoro c’è già la CU del 2026. Vuoi sostituirla con questa?'); await dlgSi(page).click();
    expect(await page.evaluate(() => Object.values(D().cu).filter(c => !c.deleted).map(c => c.p2))).toEqual([16200]);
    // lavoro che non c'è: si chiede di aggiungerlo; senza date non salva
    await page.evaluate(() => { openCU(null); $('cuTipo').value = 'dipendente'; $('cuAnno').value = '2026'; $('cuComm').value = 'Pizzeria Sole'; $('cuComm').dispatchEvent(new Event('change')); togCU(); });
    await expect(page.locator('#cuLid')).toHaveValue(''); await expect(page.locator('#cuNuovo')).toBeVisible();
    await page.fill('#cu-p6', '365'); await page.locator('#cu-p6').dispatchEvent('change');
    await expect(page.locator('#cuDal')).toHaveValue('2026-01-01'); await expect(page.locator('#cuAl')).toHaveValue('2026-12-31'); // 365 giorni: tutto l'anno
    await page.fill('#cu-p6', '28'); await page.fill('#cuDal', ''); await page.fill('#cuAl', '');
    await page.fill('#cu-p2', '3.000,00'); await page.click('#cuSave');
    await expect(page.locator('#dlgMsg')).toHaveText('Questa CU è di un lavoro che non hai in Soldirini. Vuoi aggiungerlo?'); await dlgSi(page).click();
    await expect(page.locator('#cuModal')).toBeVisible();
    await page.fill('#cuDal', '2026-02-01'); await page.fill('#cuAl', '2026-02-28'); await page.click('#cuSave'); await dlgSi(page).click();
    await expect(page.locator('#cuModal')).toBeHidden();
    const nuovo = await page.evaluate(() => { const l = lavori().find(x => x.nome === 'Pizzeria Sole'); const c = Object.values(D().cu).find(x => !x.deleted && x.comm === 'Pizzeria Sole');
      return { dal: l.dal, al: l.al, daCU: l.daCU, link: c.lid === l.id, stima: window.stimaLavoro(l, '2026-02'), nel730: dati730('2026').dati.lavori.filter(x => x.cu).map(x => x.nome) }; });
    expect(nuovo).toEqual({ dal: '2026-02-01', al: '2026-02-28', daCU: true, link: true, stima: null, nel730: ['Hotel Lido', 'Pizzeria Sole'] });
    // progetto che non c'è: si chiede di aggiungerlo come progetto (causale M → prestazione occasionale)
    await page.evaluate(() => { openCU(null); $('cuTipo').value = 'autonomo'; togCU(); $('cuAnno').value = '2026'; $('cuComm').value = 'Scuola Arte'; $('cuCaus').value = 'M'; });
    await page.fill('#cu-p4', '1.000,00'); await page.fill('#cu-p8', '1.000,00'); await page.fill('#cu-p9', '200,00'); await page.click('#cuSave');
    await expect(page.locator('#dlgMsg')).toHaveText('Questa CU è di un committente che non hai in Soldirini. Vuoi aggiungerlo come progetto?'); await dlgSi(page).click();
    expect(await page.evaluate(() => { const p = progetti().find(x => x.nome === 'Scuola Arte'); const c = Object.values(D().cu).find(x => !x.deleted && x.comm === 'Scuola Arte');
      return [p.ore.categoria, c.pids[0] === p.id, dati730('2026').dati.progetti.R]; })).toEqual(['occasionale', true, 1000]);
    expect(errori).toEqual([]);
  });

  test('Riepilogo, vista Anno: riga a parte con le CU, i soldi rimanenti non cambiano', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { telefono: false, ora: '2026-12-11T08:00:00+01:00' });
    await base(page, {});
    const rim = async () => page.evaluate(() => { rieMode = 'anno'; cur = '2026-12'; vaiA('rie'); return document.querySelector('#rieTot .rim b').textContent; });
    const prima = await rim();
    await base(page, { cu: [BAR], cuAut: [{ id: 'a1', pids: [], comm: 'Scuola Arte', p4: 1000, p9: 200 }] });
    expect(await rim()).toBe(prima);
    await expect(page.locator('#heroDet')).toContainText('Dalle 2 Certificazioni Uniche');
    await expect(page.locator('#heroDet')).toContainText('15.200,00 €');
    await expect(page.locator('#heroDet')).toContainText('Guadagnato nel 2026, con 2.380,00 € di tasse trattenute. Non conta nei soldi rimanenti.');
    await page.evaluate(() => { rieMode = 'mese'; render(); });
    await expect(page.locator('#heroDet')).not.toContainText('Certificazion');
    expect(errori).toEqual([]);
  });
});
