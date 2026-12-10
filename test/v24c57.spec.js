// 24c.57 · A2 e A3 della prova generale (piano approvato da Ste il 10/12/2026):
// A2 · un lavoro eliminato va nel cestino per 30 giorni con i suoi turni e le sue buste, e «Ripristina» li rimette insieme;
// A3 · dopo 30 giorni nel cestino resta solo il segno (id, giorno o mese, collegamento) anche per spese, uscite fisse, lavori,
//      turni, buste e progetti; un turno tolto dal calendario diventa subito il segno.
// Telefono 390 × 844, orologio fisso al 10/12/2026, dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, accediEsistente, sincronizza, dopoAvvio } = require('./helpers/app');

const OGGI = '2026-12-10T08:00:00+01:00';
async function telefono(browser, drive = new DriveFinto(), esistente = false) {
  const d = await nuovoDispositivo(browser, { drive, ora: OGGI, telefono: true });
  if (esistente) await accediEsistente(d.page); else await accedi(d.page);
  await d.page.waitForFunction(() => window.Stip15 && window.Entrate && Archivio.avviata); await dopoAvvio(d.page);
  // il secondo telefono trova già un lavoro: la domanda «Novità: i soldi contano quando entrano» non c'entra con questa prova
  if (esistente) { const no = d.page.locator('#dlgBtns button:has-text("No, li segno io")'); await no.waitFor({ timeout: 3000 }).catch(() => {}); if (await no.isVisible()) await no.click(); }
  return d;
}
async function apriCestino(page) {
  await page.click('nav.tabs button:has-text("Impostazioni")');
  const dati = page.locator('details:has(> summary:has-text("Dati e copie di sicurezza"))');
  if ((await dati.getAttribute('open')) === null) await dati.locator('> summary').click();
  if ((await page.locator('#datCest').getAttribute('open')) === null) await page.click('#datCest > summary');
  await expect(page.locator('#datCest')).toHaveAttribute('open', '');
  return page.locator('#cestBox');
}
// un lavoro a turni con tre turni e una busta (inventati)
async function conLavoro(page) {
  await page.evaluate(() => { const now = Date.now();
    D().lavori = {}; D().turni = {}; D().buste = {};
    const l = Stip15.nuovoLavoro('mensile'); Object.assign(l, { id: 'lv1', nome: 'Lavoro prova', modo: 'turni', paga: { tipo: 'mensile', importo: '1500', divisore: 168 }, dal: '2026-01-01', al: '', updatedAt: now });
    D().lavori.lv1 = l; const tm = l.tipi.find(t => t.cat === 'lavoro').id;
    for (const [id, data] of [['t1', '2026-12-01'], ['t2', '2026-12-02'], ['t3', '2026-12-03']]) D().turni[id] = { id, lid: 'lv1', data, tipo: tm, da: '06:00', a: '14:00', pausa: '', ore: '', nota: 'nota prova', updatedAt: now };
    D().buste['lv1|2026-11'] = { lid: 'lv1', mese: '2026-11', lordo: '1500', netto: '1200', trattenute: '300', updatedAt: now };
    changed(); render(); });
}
async function eliminaDaImpostazioni(page) {
  await page.evaluate(() => { tab = 'pro'; render(); document.querySelector('[data-lav="lv1"]').click(); });
  await expect(page.locator('#lvModal')).toBeVisible();
  await page.click('#lvDel');
  await expect(page.locator('#dlgMsg')).toHaveText('Eliminare “Lavoro prova”? Il lavoro, i suoi turni e le sue buste vanno nel cestino per 30 giorni (Impostazioni → Dati e copie di sicurezza → Cestino), da dove puoi riprenderli. I file su Drive restano.');
  await page.click('#dlgBtns button:has-text("Elimina")');
  await expect(page.locator('#toast')).toHaveText('✓ Lavoro eliminato: è nel cestino per 30 giorni.');
}
const stato = page => page.evaluate(() => ({ lavori: lavori().map(l => l.id), turni: turniDi('lv1').map(t => t.id).sort(), busta: !!(D().buste['lv1|2026-11'] && !D().buste['lv1|2026-11'].deleted) }));
const chiavi = o => Object.keys(o).sort();

test.describe('24c.57 · lavoro nel cestino e segno dopo 30 giorni', () => {
  test('lavoro eliminato: nel cestino con turni e buste; un turno tolto prima resta tolto; «Ripristina» rimette il resto', async ({ browser }) => {
    const { page, errori } = await telefono(browser); await conLavoro(page);
    // tolgo t3 dal calendario prima di eliminare il lavoro: diventa subito il segno
    await page.evaluate(() => { tab = 'cal'; render(); Stip15.apriTurno(['2026-12-03'], 'lv1', D().turni.t3); });
    await page.click('#tuDel'); if (await page.locator('#dlg').isVisible()) await page.locator('#dlgBtns button').last().click();
    await expect(page.locator('#toast')).toContainText('Tolto.');
    expect(await page.evaluate(() => D().turni.t3)).toEqual({ id: 't3', lid: 'lv1', data: '2026-12-03', deleted: true, deletedAt: await page.evaluate(() => Date.now()), updatedAt: await page.evaluate(() => Date.now()) });
    await eliminaDaImpostazioni(page);
    expect(await stato(page)).toEqual({ lavori: [], turni: [], busta: false });
    // il lavoro resta intero, con la stessa data di eliminazione su lavoro, turni e busta
    expect(await page.evaluate(() => { const l = D().lavori.lv1, t = l.deletedAt; return [l.nome, l.paga.importo, D().turni.t1.deletedAt === t, D().turni.t2.nota, D().buste['lv1|2026-11'].deletedAt === t, D().buste['lv1|2026-11'].netto]; }))
      .toEqual(['Lavoro prova', '1500', true, 'nota prova', true, '1200']);
    expect(await page.evaluate(() => D().storico.slice(-1)[0])).toMatchObject({ a: 'Lavoro eliminato', d: 'Lavoro prova (nel cestino per 30 giorni)' });
    const box = await apriCestino(page);
    await expect(page.locator('#datCest > p')).toHaveText('Le attività, i progetti, i lavori (con i loro turni e le buste), le spese, le entrate extra e le uscite fisse eliminati restano qui 30 giorni.');
    const riga = box.locator('.due', { hasText: 'Lavoro prova' });
    await expect(riga.locator('b')).toHaveText('💼 Lavoro prova');
    await expect(riga.locator('small')).toHaveText('lavoro · 2 turni e 1 busta · eliminato il 10/12/2026');
    await riga.locator('button:has-text("Ripristina")').click();
    await expect(page.locator('#toast')).toHaveText('Ripristinato');
    await expect(box).toHaveText('Il cestino è vuoto.');
    expect(await stato(page)).toEqual({ lavori: ['lv1'], turni: ['t1', 't2'], busta: true });
    expect(await page.evaluate(() => ['lavori', 'turni', 'buste'].some(c => Object.values(D()[c]).some(o => !o.deleted && 'deletedAt' in o)))).toBe(false);
    expect(await page.evaluate(() => D().storico.slice(-1)[0].d)).toBe('Lavoro “Lavoro prova” ripristinato con 2 turni e 1 buste');
    expect(errori).toEqual([]);
  });

  test('dopo 30 giorni nel cestino: lavoro, turni, busta, spesa, uscita fissa e progetto restano solo come segno', async ({ browser }) => {
    const { page, errori } = await telefono(browser); await conLavoro(page);
    await page.evaluate(() => { const now = Date.now(), via = now - 31 * 864e5;
      D().spesePers = { s1: { id: 's1', data: '2026-11-02', importo: 30, cat: 'spesa', nota: 'prova', created: now, deleted: true, deletedAt: via, updatedAt: now } };
      D().fissi = { f1: { id: 'f1', cat: 'casa', nome: 'Affitto prova', importo: '500', giorno: '5', dal: '2026-01', deleted: true, deletedAt: via, updatedAt: now } };
      D().progetti.p9 = { id: 'p9', nome: 'Progetto prova', colore: '#123456', ore: { attivo: true, tariffa: 20, ritenuta: 20, fasce: [] }, deleted: true, deletedAt: via, updatedAt: now };
      D().eventi.e9 = { id: 'e9', pid: 'p9', tipo: 'ore', data: '2026-11-03', ore: true, fasce: [], deleted: true, deletedAt: via, updatedAt: now };
      for (const o of [D().lavori.lv1, ...Object.values(D().turni), D().buste['lv1|2026-11']]) { o.deleted = true; o.deletedAt = via; }
      changed(); });
    await page.waitForTimeout(300); await page.reload(); await dopoAvvio(page);
    const D0 = await page.evaluate(() => JSON.parse(JSON.stringify({ s: D().spesePers.s1, f: D().fissi.f1, l: D().lavori.lv1, t: D().turni.t1, b: D().buste['lv1|2026-11'], p: D().progetti.p9 })));
    expect(chiavi(D0.s)).toEqual(['data', 'deleted', 'deletedAt', 'id', 'updatedAt']);
    expect(chiavi(D0.f)).toEqual(['deleted', 'deletedAt', 'id', 'updatedAt']);
    expect(chiavi(D0.l)).toEqual(['deleted', 'deletedAt', 'id', 'updatedAt']);
    expect(chiavi(D0.t)).toEqual(['data', 'deleted', 'deletedAt', 'id', 'lid', 'updatedAt']);
    expect(chiavi(D0.b)).toEqual(['deleted', 'deletedAt', 'lid', 'mese', 'updatedAt']);
    expect(chiavi(D0.p)).toEqual(['deleted', 'deletedAt', 'id', 'updatedAt']);
    expect(JSON.stringify(D0)).not.toMatch(/prova|1500|Affitto|500/);
    const box = await apriCestino(page); await expect(box).toHaveText('Il cestino è vuoto.');
    // le pagine si aprono senza errori con i segni nei dati
    for (const t of ['Riepilogo', 'Calendario', 'Impostazioni']) await page.click(`nav.tabs button:has-text("${t}")`);
    await page.evaluate(() => { tab = 'pro'; render(); });
    expect(errori).toEqual([]);
  });

  test('un lavoro che ha ancora un turno vivo (arrivato da un altro telefono) resta intero; le voci eliminate prima della 24c.57 diventano segno 30 giorni dopo', async ({ browser }) => {
    const { page, errori } = await telefono(browser); await conLavoro(page);
    await page.evaluate(() => { const now = Date.now(), via = now - 31 * 864e5;
      for (const o of [D().lavori.lv1, D().turni.t1, D().turni.t2, D().buste['lv1|2026-11']]) { o.deleted = true; o.deletedAt = via; }
      // spesa eliminata da una versione vecchia: niente deletedAt
      D().spesePers = { s8: { id: 's8', data: '2026-10-02', importo: 12, cat: 'bar', deleted: true, updatedAt: now } };
      changed(); });
    await page.waitForTimeout(300); await page.reload(); await dopoAvvio(page);
    expect(await page.evaluate(() => D().lavori.lv1.nome)).toBe('Lavoro prova');
    expect(await page.evaluate(() => Object.keys(D().turni.t1).length)).toBe(6);
    const s8 = await page.evaluate(() => D().spesePers.s8);
    expect(s8.importo).toBe(12); expect(s8.pulisci).toBe(await page.evaluate(() => Date.now() + 30 * 864e5));
    const box = await apriCestino(page); await expect(box).toHaveText('Il cestino è vuoto.');
    // passati i 30 giorni del segno «pulisci»: resta solo il segno
    await page.evaluate(() => { D().spesePers.s8.pulisci = Date.now() - 1; changed(); });
    await page.waitForTimeout(300); await page.reload(); await dopoAvvio(page);
    expect(await page.evaluate(() => D().spesePers.s8)).toEqual({ id: 's8', data: '2026-10-02', deleted: true, updatedAt: await page.evaluate(() => Date.now()) });
    expect(errori).toEqual([]);
  });

  test('due telefoni: A elimina il lavoro, B lo vede nel cestino e lo ripristina, A lo riavrà con turni e busta', async ({ browser }) => {
    const drive = new DriveFinto();
    const A = await telefono(browser, drive); await conLavoro(A.page); await sincronizza(A.page);
    const B = await telefono(browser, drive, true);
    expect(await stato(B.page)).toEqual({ lavori: ['lv1'], turni: ['t1', 't2', 't3'], busta: true });
    // l'orologio delle prove è fermo: A elimina trenta secondi dopo (sui telefoni veri l'ora va avanti da sola)
    await A.ctx.clock.setFixedTime(new Date('2026-12-10T08:00:30+01:00'));
    await eliminaDaImpostazioni(A.page); await sincronizza(A.page);
    await sincronizza(B.page);
    expect(await stato(B.page)).toEqual({ lavori: [], turni: [], busta: false });
    // un minuto dopo, B ripristina
    await B.ctx.clock.setFixedTime(new Date('2026-12-10T08:01:00+01:00'));
    const box = await apriCestino(B.page);
    await box.locator('.due', { hasText: 'Lavoro prova' }).locator('button:has-text("Ripristina")').click();
    await sincronizza(B.page);
    await A.ctx.clock.setFixedTime(new Date('2026-12-10T08:02:00+01:00'));
    await sincronizza(A.page);
    expect(await stato(A.page)).toEqual({ lavori: ['lv1'], turni: ['t1', 't2', 't3'], busta: true });
    expect(A.errori).toEqual([]); expect(B.errori).toEqual([]);
  });
});
