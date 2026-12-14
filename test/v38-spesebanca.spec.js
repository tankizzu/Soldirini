// 38 · Spese dalla banca dentro Soldirini (piano report/01-sviluppo-piano-notifiche-da-soldirini-2026-12-14.md §1-§3 e §10;
// testi di 02 consegne/02-notifiche-da-soldirini.md; regole di 03 consegne/03-notifiche-da-soldirini.md H1-H7).
// L'elenco arriva dall'app per Android: qui si chiama SpeseBanca.ricevi con voci INVENTATE (D-089), come le manderebbe l'app.
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, dopoAvvio } = require('./helpers/app');

const K = i => (i + 1).toString(16).padStart(24, '0');
const V = [
  { k: K(0), c: 1250, n: 'Bar di Prova', t: '2026-12-14T08:15', nu: 1 },
  { k: K(1), c: 4830, n: 'Market Finto', t: '2026-12-13T19:05', nu: 1 },
  { k: K(2), c: 990, n: '', t: '2026-12-11T12:40' }
];
const NOMI = ['Bar di Prova', 'Market Finto', 'Negozio Uguale'];

async function telefono(browser, { app = true, lettura = 2 } = {}) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: '2026-12-14T10:00:00+01:00', telefono: true });
  await d.page.waitForFunction(() => window.SpeseBanca && window.Androide && window.Veloce && Archivio.avviata); await dopoAvvio(d.page);
  d.console = []; d.page.on('console', m => d.console.push(m.text()));
  await d.page.evaluate(([a, l]) => {
    window.__fatte = []; SpeseBanca.collega(k => __fatte.push(...k));
    try { localStorage.setItem('soldirini-banca-chiesto', '1'); } catch (e) {}
    if (a) Androide._dallApp(JSON.stringify({ t: 'stato', v: 4, lettura: l }));
  }, [app, lettura]);
  return d;
}
const ricevi = (page, v = V) => page.evaluate(x => SpeseBanca.ricevi(x), v);
const spese = page => page.evaluate(() => Object.values(D().spesePers || {}).filter(s => !s.deleted).map(s => [s.data, s.cat, s.importo, s.nota]).sort((a, b) => b[2] - a[2]));
const memorie = page => page.evaluate(async () => {
  const out = [JSON.stringify({ ...localStorage }), JSON.stringify({ ...sessionStorage }), JSON.stringify(history.state)];
  for (const { name } of (await indexedDB.databases())) {
    const db = await new Promise((ok, ko) => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result); r.onerror = ko; });
    for (const st of db.objectStoreNames) out.push(JSON.stringify(await new Promise(ok => { const r = db.transaction(st).objectStore(st).getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); })));
    db.close();
  }
  return out.join('\n');
});

test.describe('38 · Spese dalla banca', () => {
  test('spese nuove: l’elenco si apre da solo, dalla più recente, con i testi di 02; il riquadro dice solo il numero (H7)', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await ricevi(page);
    await expect(page.locator('#sbModal')).toBeVisible();
    await expect(page.locator('#sbTit')).toHaveText('Spese dalla banca');
    await expect(page.locator('#sbModal')).toContainText('Controlla ognuna: Aggiungi la salva, Ignora la toglie.');
    const righe = page.locator('#sbLista li');
    await expect(righe).toHaveCount(3);
    await expect(righe.nth(0)).toContainText('Bar di Prova'); await expect(righe.nth(0)).toContainText('oggi, 08:15'); await expect(righe.nth(0)).toContainText('12,50 €');
    await expect(righe.nth(1)).toContainText('ieri, 19:05'); await expect(righe.nth(1)).toContainText('🛒');
    await expect(righe.nth(2)).toContainText('Negozio non letto'); await expect(righe.nth(2)).toContainText('ven 11/12, 12:40');
    await expect(page.locator('#sbTutte')).toHaveText('Aggiungi tutte (3)');
    await expect(page.locator('#sbTutteP')).toHaveText('Con la categoria proposta. La cambi dopo, toccando la spesa nel Calendario.');
    await page.click('#sbClose');
    await expect(page.locator('#sbModal')).toBeHidden();
    await expect(page.locator('#sbLista li')).toHaveCount(0); // tolte dal DOM
    await expect(page.locator('#sbBox')).toBeVisible();
    await expect(page.locator('#sbBoxT')).toHaveText('3 spese dalla banca da controllare');
    expect(await page.locator('#sbBox').getAttribute('aria-label')).toBe('Controlla 3 spese dalla banca');
    await expect(page.locator('#sbBox')).not.toContainText('12,50');
    // le stesse spese, già mostrate: non si riapre
    await ricevi(page, V.map(v => ({ ...v, nu: 0 })));
    await page.waitForTimeout(900);
    await expect(page.locator('#sbModal')).toBeHidden();
    await page.click('#sbBox'); await expect(page.locator('#sbModal')).toBeVisible();
    for (const n of NOMI) expect(await memorie(page)).not.toContain(n);
    expect(errori).toEqual([]);
  });

  test('non si apre sopra un’altra finestra (#spesa): resta il riquadro', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => Veloce.daLink({ spesa: '3,00', dove: 'Altro Posto', data: '2026-12-14' }));
    await expect(page.locator('#vlModal')).toBeVisible();
    await ricevi(page); await page.waitForTimeout(900);
    await expect(page.locator('#sbModal')).toBeHidden();
    await expect(page.locator('#sbBox')).toBeVisible();
    expect(errori).toEqual([]);
  });

  test('Aggiungi apre «Nuova spesa da confermare» già compilata; Salva chiude la riga; i codici partono alla chiusura (H6)', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await ricevi(page);
    await page.locator('#sbLista li').nth(0).getByRole('button', { name: /^Aggiungi/ }).click();
    await expect(page.locator('#vlModal')).toBeVisible();
    await expect(page.locator('#vlDa')).toHaveText('Arrivata dalla notifica della banca: controlla prima di salvare.');
    await expect(page.locator('#vlImp')).toHaveValue('12,50'); await expect(page.locator('#vlDove')).toHaveValue('Bar di Prova'); await expect(page.locator('#vlData')).toHaveValue('2026-12-14');
    expect(await page.evaluate(() => sessionStorage.getItem('soldirini-spesa-attesa'))).toBeNull();
    await page.click('#vlOk');
    await expect(page.locator('#vlModal')).toBeHidden();
    await expect(page.locator('.toast').last()).toContainText('✓ Spesa segnata: 12,50 € · Bar di Prova.');
    await expect(page.locator('#sbLista li')).toHaveCount(2);
    await expect(page.locator('#sbBoxT')).toHaveText('2 spese dalla banca da controllare');
    expect(await page.evaluate(() => __fatte)).toEqual([]);
    // chiusa senza salvare: la riga resta
    await page.locator('#sbLista li').nth(0).getByRole('button', { name: /^Aggiungi/ }).click();
    await page.click('#vlClose');
    await expect(page.locator('#sbLista li')).toHaveCount(2);
    await page.click('#sbClose');
    expect(await page.evaluate(() => __fatte)).toEqual([K(0)]);
    expect(await spese(page)).toEqual([['2026-12-14', 'bar', 12.5, 'Bar di Prova']]);
    expect(errori).toEqual([]);
  });

  test('Ignora: Annulla per 5 s, poi il codice parte; l’ultima riga chiude la finestra e il riquadro sparisce', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await ricevi(page, [V[0]]);
    await expect(page.locator('#sbPiede')).toBeHidden(); // una spesa sola: niente «Aggiungi tutte»
    await page.locator('#sbLista li').getByRole('button', { name: /^Ignora/ }).click();
    await expect(page.locator('.toast').last()).toContainText('Spesa ignorata.');
    await page.locator('.toast .tbtn').click();
    await expect(page.locator('#sbModal')).toBeVisible();
    await expect(page.locator('#sbLista li')).toHaveCount(1);
    expect(await page.evaluate(() => __fatte)).toEqual([]);
    await page.locator('#sbLista li').getByRole('button', { name: /^Ignora/ }).click();
    await expect(page.locator('#sbModal')).toBeHidden();
    await expect(page.locator('#sbBox')).toBeHidden();
    expect(await page.evaluate(() => __fatte)).toEqual([]); // ancora annullabile
    await page.evaluate(() => new Promise(r => setTimeout(r, 5200)));
    expect(await page.evaluate(() => __fatte)).toEqual([K(0)]);
    expect(await spese(page)).toEqual([]);
    expect(errori).toEqual([]);
  });

  test('Aggiungi tutte: lascia fuori il doppione (⚠), salva con la categoria proposta; Annulla toglie le spese', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => { const SP = D().spesePers || (D().spesePers = {}); SP.x1 = { id: 'x1', data: '2026-12-13', cat: 'spesa', importo: 48.3, nota: 'Market Finto', created: 1, updatedAt: 1 }; render(); });
    await ricevi(page);
    const dop = page.locator('#sbLista li.doppia');
    await expect(dop).toHaveCount(1);
    await expect(dop).toContainText('⚠ Sembra già segnata: 48,30 € il 13/12 · Market Finto. Controllala prima di aggiungerla.');
    await expect(page.locator('#sbTutte')).toHaveText('Aggiungi le altre (2)');
    await expect(page.locator('#sbTutteP')).toHaveText('Quella con ⚠ resta qui: controllala da sola.');
    await page.click('#sbTutte');
    await expect(page.locator('#sbModal')).toBeHidden();
    await expect(page.locator('.toast').last()).toContainText('✓ 2 spese segnate: 22,40 €.');
    await expect(page.locator('.toast').last()).not.toContainText('Bar di Prova');
    expect(await spese(page)).toEqual([['2026-12-13', 'spesa', 48.3, 'Market Finto'], ['2026-12-14', 'bar', 12.5, 'Bar di Prova'], ['2026-12-11', 'altro', 9.9, '']]);
    await expect(page.locator('#sbBoxT')).toHaveText('1 spesa dalla banca da controllare');
    await page.locator('.toast .tbtn').click();
    expect(await spese(page)).toEqual([['2026-12-13', 'spesa', 48.3, 'Market Finto']]);
    await expect(page.locator('#sbBoxT')).toHaveText('3 spese dalla banca da controllare');
    await page.evaluate(() => new Promise(r => setTimeout(r, 8500)));
    expect(await page.evaluate(() => __fatte)).toEqual([]);
    expect(errori).toEqual([]);
  });

  test('voci storte scartate (H5): codice, importo, data futura, oltre 50; negozio mostrato come testo', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const strane = [
      { k: 'ZZ', c: 100, n: 'a', t: '2026-12-14T08:00' }, { k: K(9), c: -5, n: 'b', t: '2026-12-14T08:00' },
      { k: K(10), c: 100.5, n: 'c', t: '2026-12-14T08:00' }, { k: K(11), c: 100, n: 'd', t: '2026-12-20T08:00' },
      { k: K(12), c: 600000, n: 'e', t: '2026-12-14T08:00' }, { k: K(13), c: 100, n: 'f', t: '2026-13-01T08:00' },
      { k: K(14), c: 100, n: '<img src=x onerror=alert(1)>', t: '2026-12-14T08:00', nu: 1 }
    ];
    await ricevi(page, strane);
    await expect(page.locator('#sbLista li')).toHaveCount(1);
    await expect(page.locator('#sbLista li b')).toHaveText('<img src=x onerror=alert(1)>');
    await expect(page.locator('#sbLista img')).toHaveCount(0);
    const tante = Array.from({ length: 60 }, (_, i) => ({ k: K(100 + i), c: 100 + i, n: 'N', t: '2026-12-14T08:00' }));
    await page.click('#sbClose'); await ricevi(page, tante);
    await expect(page.locator('#sbBoxT')).toHaveText('50 spese dalla banca da controllare');
    expect(errori).toEqual([]);
  });

  test('chiusura di Soldirini: l’elenco sparisce e i codici decisi partono; niente in console', async ({ browser }) => {
    const d = await telefono(browser), { page, errori } = d;
    await ricevi(page);
    await page.locator('#sbLista li').nth(2).getByRole('button', { name: /^Ignora/ }).click();
    await page.evaluate(() => dispatchEvent(new Event('pagehide')));
    expect(await page.evaluate(() => [__fatte, SpeseBanca.conta()])).toEqual([[K(2)], 0]);
    expect(d.console.filter(t => NOMI.some(n => t.includes(n)) || /12,50|48,30/.test(t))).toEqual([]);
    expect(errori).toEqual([]);
  });
});

test.describe('38 · «Spese dalla banca» in Impostazioni e domanda', () => {
  test('nel browser non compare niente', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { app: false });
    await page.evaluate(() => localStorage.removeItem('soldirini-banca-chiesto'));
    await page.evaluate(() => Androide.chiedi());
    await expect(page.locator('#lbModal')).toBeHidden();
    expect(await page.locator('#accLettura').isHidden()).toBe(true);
    expect(errori).toEqual([]);
  });

  test('pastiglia, testo e pulsante per ogni stato (02 §2); la riga fissa sotto il pulsante', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { lettura: 0 });
    const casi = [
      ['0', 'Spenta', 'Accendi', 'Accendi la lettura delle spese dalla banca', 'Soldirini legge le notifiche'],
      ['1', 'Da completare', 'Completa', 'Completa la lettura delle spese dalla banca', 'Manca un passo'],
      ['2', 'Accesa ✓', 'Apri', 'Apri Spese dalla banca nell’app', 'Le spese trovate compaiono in cima al Calendario']
    ];
    for (const [l, tag, b, aria, t] of casi) {
      await page.evaluate(x => Androide._dallApp(JSON.stringify({ t: 'stato', v: 4, lettura: +x })), l);
      await expect(page.locator('#lbTag')).toHaveText(tag);
      await expect(page.locator('#lbApri')).toHaveText(b);
      expect(await page.locator('#lbApri').getAttribute('aria-label')).toBe(aria);
      await expect(page.locator('#lbTesto')).toContainText(t);
    }
    await expect(page.locator('#accLettura .lbnota')).toHaveText('Si apre una pagina dell’app. Per tornare, tocca Torna a Soldirini.');
    expect(errori).toEqual([]);
  });

  test('la domanda: una volta sola, solo con la lettura spenta; fuori = Non ora con il toast Q6', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { lettura: 0 });
    await page.evaluate(() => localStorage.removeItem('soldirini-banca-chiesto'));
    await page.evaluate(() => Androide.chiedi());
    await expect(page.locator('#lbModal')).toBeVisible();
    await expect(page.locator('#lbTit')).toHaveText('Vuoi che Soldirini legga le spese dalla banca?');
    await expect(page.locator('#lbModal .x')).toHaveCount(0);
    await expect(page.locator('#lbModal')).toContainText('Una spesa si salva solo quando tocchi Aggiungi.');
    await page.mouse.click(195, 40); // fuori dalla finestra
    await expect(page.locator('#lbModal')).toBeHidden();
    await expect(page.locator('.toast').last()).toContainText('Puoi accenderla quando vuoi: Impostazioni → Account → Spese dalla banca.');
    await page.evaluate(() => Androide.chiedi());
    await expect(page.locator('#lbModal')).toBeHidden();
    // accesa: mai
    await page.evaluate(() => { localStorage.removeItem('soldirini-banca-chiesto'); Androide._dallApp(JSON.stringify({ t: 'stato', v: 4, lettura: 2 })); Androide.chiedi(); });
    await expect(page.locator('#lbModal')).toBeHidden();
    expect(errori).toEqual([]);
  });

  test('ritorno dall’app dopo Accendi: toast secondo lo stato (02 §1.1)', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { lettura: 0 });
    await page.evaluate(() => sessionStorage.setItem('soldirini-app-partito', '1'));
    await page.evaluate(() => Androide._dallApp(JSON.stringify({ t: 'stato', v: 4, lettura: 2 })));
    await expect(page.locator('.toast').last()).toContainText('✓ Lettura accesa. Le prossime spese con la carta le trovi in cima al Calendario.');
    expect(await page.evaluate(() => sessionStorage.getItem('soldirini-app-partito'))).toBeNull();
    expect(errori).toEqual([]);
  });
});
