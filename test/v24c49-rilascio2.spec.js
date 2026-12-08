// 24c.49 · rilascio 2 della proposta di 02 (08/12/2026), idee scelte da Ste (D-257): S1 «In arrivo» raccolto, S3 «Nuova attività»
// apre la sezione usata di più, S4 scorrere con il dito per cambiare mese. Orologio fisso all'08/12/2026, telefono 390 × 844, dati inventati.
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo } = require('./helpers/app');

const OGGI = '2026-12-08T10:00:00+01:00';
async function telefono(browser, dal = '2026-01-01') {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI });
  await d.page.waitForFunction(() => window.Entrate && window.Stip15 && window.Archivio && Archivio.avviata);
  await d.page.evaluate(dal => {
    const l = Stip15.nuovoLavoro('fisso'); l.id = 'lx'; l.nome = 'Ditta Esempio'; l.dal = dal; l.paga = { tipo: 'mensile', importo: '1800', divisore: 168 };
    for (const g of [1, 2, 3, 4, 5]) l.settimana[g] = { da: '09:00', a: '17:00', pausa: '60' };
    D().lavori = { lx: l }; D().buste = {}; D().entrate = { 'v24|risposta': { risposta: 'no', updatedAt: 1 } };
    changed(); cur = '2026-12'; rieMode = 'mese'; vaiA('rie');
  }, dal);
  return d;
}

test.describe('24c.49 · S1: «In arrivo» raccolto (D-257)', () => {
  test('9 stipendi vecchi diventano una riga con [Controlla]; le voci si aprono sotto e restano aperte dopo «È entrato»; con 2 vecchi tornano le righe', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => vaiA('dlav'));
    const box = page.locator('#v-dlav .inarr'), r = box.locator('.irrac'), sotto = box.locator('.irvec');
    await expect(r.locator('p')).toHaveText('⚠ 9 stipendi da gennaio a settembre: controlla se sono entrati');
    await expect(sotto).toBeHidden(); await expect(box.locator('.ir:visible')).toHaveCount(2); // ottobre e novembre restano fuori
    await expect(box.locator('.ir:visible b').first()).toHaveText('Stipendio di ottobre');
    const btn = r.getByRole('button', { name: 'Controlla' }); await expect(btn).toHaveAttribute('aria-expanded', 'false');
    await btn.click();
    await expect(sotto).toBeVisible(); await expect(sotto.locator('.ir')).toHaveCount(9); await expect(r.locator('button')).toHaveText('Chiudi'); await expect(r.locator('button')).toHaveAttribute('aria-expanded', 'true');
    await sotto.locator('[data-en="lav|lx|2026-01"]').click(); await page.click('#enSave');
    await expect(r.locator('p')).toHaveText('⚠ 8 stipendi da febbraio a settembre: controlla se sono entrati');
    await expect(sotto).toBeVisible(); await expect(sotto.locator('.ir')).toHaveCount(8); // ancora aperta
    await r.locator('button').click(); await expect(sotto).toBeHidden(); await expect(r.locator('button')).toHaveText('Controlla');
    await page.evaluate(() => { for (const m of ['02', '03', '04', '05', '06', '07']) D().entrate[`lav|lx|2026-${m}`] = { entrato: true, data: `2026-${m}-27`, importo: 1500, updatedAt: 1 }; changed(); render(); });
    await expect(r).toHaveCount(0); await expect(box.locator('.ir.old')).toHaveCount(2); await expect(box.locator('.ir.old small.w').first()).toHaveText('⚠ Da più di 2 mesi: controlla se è entrato');
    expect(await page.evaluate(() => Object.keys(D().entrate).filter(k => D().entrate[k].entrato).length)).toBe(7); // la riga raccolta non segna niente da sola
    expect(errori).toEqual([]);
  });

  test('3 stipendi vecchi tra due anni: la frase dice anche gli anni', async ({ browser }) => {
    const { page, errori } = await telefono(browser, '2025-11-01');
    await page.evaluate(() => { for (let i = 0; i < 9; i++) { const ym = `2026-${String(i + 1).padStart(2, '0')}`; if (i > 0) D().entrate[`lav|lx|${ym}`] = { entrato: true, data: ym + '-27', importo: 1500, updatedAt: 1 }; } changed(); vaiA('dlav'); });
    await expect(page.locator('#v-dlav .irrac p')).toHaveText('⚠ 3 stipendi da novembre 2025 a gennaio 2026: controlla se sono entrati');
    expect(errori).toEqual([]);
  });
});

test.describe('24c.49 · S3: «Nuova attività» apre la sezione usata di più (D-257)', () => {
  const SEZ = ['secLav', 'secProg', 'secSpese', 'secExtra', 'secFix'];
  const stato = page => page.evaluate(SEZ => ({ ordine: [...document.querySelectorAll('#evModal details.sez')].map(s => s.id).filter(id => SEZ.includes(id)), aperte: SEZ.filter(id => $(id).open) }), SEZ);
  const nuova = (page, d = '2026-12-08') => page.evaluate(d => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); openEv([d]); }, d);

  test('la prima volta tutte chiuse; dopo una spesa «Spese giornaliere» è in cima e aperta; in modifica l’ordine di sempre', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await nuova(page);
    expect(await stato(page)).toEqual({ ordine: SEZ, aperte: [] });
    await page.locator('#secSpese > summary').click(); await page.fill('#spPImp', '4,50'); await page.click('#evSave');
    await expect(page.locator('#evModal')).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem('soldirini-sezione'))).toBe('secSpese');
    await nuova(page, '2026-12-09');
    await expect(page.locator('#evModal')).toBeVisible();
    expect(await stato(page)).toEqual({ ordine: ['secSpese', 'secLav', 'secProg', 'secExtra', 'secFix'], aperte: ['secSpese'] });
    await expect(page.locator('#spPImp')).toBeVisible(); await expect(page.locator('#spPImp')).toHaveValue('');
    // un valore che non è una sezione non cambia niente
    await page.evaluate(() => localStorage.setItem('soldirini-sezione', 'altro'));
    await nuova(page);
    expect(await stato(page)).toEqual({ ordine: SEZ, aperte: [] });
    expect(errori).toEqual([]);
  });

  test('«Progetti» aperta da sola: «Salva» salva l’attività, ma con solo una spesa compilata salva solo la spesa', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const pid = await page.evaluate(() => { const p = nuovoProgetto(); p.nome = 'Squadra Esempio'; p.rimborso.attivo = false; Object.assign(p.ore, { attivo: true, tariffa: 12, ritenuta: 20, fasce: [{ id: 'f1', nome: 'Sera', da: '19:00', a: '21:00' }] }); D().progetti[p.id] = p; D().eventi = {}; changed(); return p.id; });
    const eventi = () => page.evaluate(pid => Object.values(D().eventi).filter(e => e.pid === pid && !e.deleted).length, pid);
    await nuova(page); await page.locator('#secProg > summary').click(); await page.click('#evSave');
    await expect(page.locator('#evModal')).toBeHidden(); expect(await eventi()).toBe(1);
    await nuova(page, '2026-12-10');
    expect((await stato(page)).ordine[0]).toBe('secProg'); expect((await stato(page)).aperte).toEqual(['secProg']);
    await page.click('#evSave'); await expect(page.locator('#evModal')).toBeHidden(); expect(await eventi()).toBe(2); // un tocco come prima
    await nuova(page, '2026-12-11');
    await page.locator('#secSpese > summary').click(); await page.fill('#spPImp', '3'); await page.click('#evSave');
    await expect(page.locator('#evModal')).toBeHidden();
    expect(await eventi()).toBe(2); // nessuna attività vuota
    expect(await page.evaluate(() => Object.values(D().spesePers || {}).filter(s => s.data === '2026-12-11').length)).toBe(1);
    expect(await page.evaluate(() => localStorage.getItem('soldirini-sezione'))).toBe('secSpese');
    expect(errori).toEqual([]);
  });
});

test.describe('24c.49 · S4: scorrere con il dito per cambiare mese nel Riepilogo e nei blocchi (D-257)', () => {
  // un dito che scorre di dx (e dy) partendo dal centro dell'elemento
  const scorri = (page, sel, dx, dy = 0) => page.evaluate(([sel, dx, dy]) => {
    const el = document.querySelector(sel), r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + Math.min(r.height / 2, 20);
    const t = (cx, cy) => new Touch({ identifier: 1, target: el, clientX: cx, clientY: cy });
    el.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [t(x, y)], changedTouches: [t(x, y)] }));
    el.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [t(x + dx, y + dy)] }));
    return cur;
  }, [sel, dx, dy]);

  test('Riepilogo: si scorre sulla barra del mese e sui totali (24c.52: non sul resto della pagina); a sinistra il mese dopo, a destra quello prima; in verticale niente', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await expect(page.locator('#rieTitle')).toBeVisible();
    expect(await scorri(page, '#rieTitle', -120)).toBe('2027-01');
    expect(await scorri(page, '#v-rie .mbact', 120)).toBe('2027-01'); // 24c.52: Mese/Anno non cambia mese
    expect(await scorri(page, '#v-rie .subnav', 120)).toBe('2027-01'); // 24c.52: nemmeno i blocchi sotto
    expect(await scorri(page, '#rieTot', 120)).toBe('2026-12');
    expect(await scorri(page, '#rieTot', 120)).toBe('2026-11'); // i totali come prima
    expect(await scorri(page, '#rieTitle', -50)).toBe('2026-11'); // troppo corto
    expect(await scorri(page, '#rieTitle', -90, 120)).toBe('2026-11'); // più in verticale che di lato
    // dentro una riga che scorre di lato da sola il dito sposta la riga, non il mese
    await page.evaluate(() => $('rieTot').insertAdjacentHTML('afterbegin', '<div id="zzRiga" style="overflow-x:auto;white-space:nowrap"><span style="display:inline-block;width:900px">riga lunga</span></div>'));
    expect(await scorri(page, '#zzRiga span', -120)).toBe('2026-11');
    expect(errori).toEqual([]);
  });

  test('pagine dei blocchi: il periodo cambia con il dito sulla barra del periodo come con ‹ ›, anche nella vista Anno; sotto no (24c.52)', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => vaiA('dlav'));
    await expect(page.locator('#v-dlav .pgper')).toBeVisible();
    expect(await scorri(page, '#v-dlav .pgper', -120)).toBe('2027-01');
    await expect(page.locator('#v-dlav .pgper')).toContainText('gennaio 2027');
    expect(await scorri(page, '#v-dlav .inarr, #v-dlav .cards', 120)).toBe('2027-01'); // 24c.52: il contenuto non cambia periodo
    expect(await scorri(page, '#v-dlav .pgper', 120)).toBe('2026-12');
    await page.evaluate(() => { rieMode = 'anno'; render(); });
    expect(await scorri(page, '#v-dlav .pgper', 120)).toBe('2025-12');
    await page.evaluate(() => { rieMode = 'mese'; cur = '2026-12'; vaiA('dsp'); });
    expect(await scorri(page, '#v-dsp .pgper', 120)).toBe('2026-11');
    expect(errori).toEqual([]);
  });
});
