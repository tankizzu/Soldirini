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

test.describe('24c.52 · punto 5 (al posto della 24c.49 · S3): sezioni di «Nuova attività» sempre nello stesso ordine e chiuse', () => {
  const SEZ = ['secSpese', 'secLav', 'secProg', 'secExtra', 'secFix'];
  const stato = page => page.evaluate(SEZ => ({ ordine: [...document.querySelectorAll('#evModal details.sez')].map(s => s.id).filter(id => SEZ.includes(id)), aperte: SEZ.filter(id => $(id).open) }), SEZ);
  const nuova = (page, d = '2026-12-08') => page.evaluate(d => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); openEv([d]); }, d);

  test('sempre Spese, Lavoro, Progetti, Entrata extra, Uscita fissa, tutte chiuse, anche dopo aver salvato una spesa; la scelta vecchia sul telefono si cancella', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await nuova(page);
    expect(await stato(page)).toEqual({ ordine: SEZ, aperte: ['secSpese'] }); // 62 (02): accesa solo Spesa
    await page.fill('#spPImp', '4,50'); await page.click('#evSave');
    await expect(page.locator('#evModal')).toBeHidden();
    await nuova(page, '2026-12-09');
    await expect(page.locator('#evModal')).toBeVisible();
    expect(await stato(page)).toEqual({ ordine: SEZ, aperte: ['secSpese'] }); // 62 (02): accesa solo Spesa
    expect(await page.evaluate(() => localStorage.getItem('soldirini-sezione'))).toBeNull();
    expect(errori).toEqual([]);
  });

  test('«Progetti» si apre col tocco e allora «Salva» salva l’attività; con solo una spesa salva solo la spesa', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const pid = await page.evaluate(() => { const p = nuovoProgetto(); p.nome = 'Squadra Esempio'; p.rimborso.attivo = false; Object.assign(p.ore, { attivo: true, tariffa: 12, ritenuta: 20, fasce: [{ id: 'f1', nome: 'Sera', da: '19:00', a: '21:00' }] }); D().progetti[p.id] = p; D().eventi = {}; changed(); return p.id; });
    const eventi = () => page.evaluate(pid => Object.values(D().eventi).filter(e => e.pid === pid && !e.deleted).length, pid);
    await nuova(page); await page.locator('[data-cosa="secProg"]').click(); await page.click('#evSave');
    await expect(page.locator('#evModal')).toBeHidden(); expect(await eventi()).toBe(1);
    await nuova(page, '2026-12-11');
    expect(await stato(page)).toEqual({ ordine: SEZ, aperte: ['secSpese'] }); // 62 (02): accesa solo Spesa
    await page.fill('#spPImp', '3'); await page.click('#evSave');
    await expect(page.locator('#evModal')).toBeHidden();
    expect(await eventi()).toBe(1); // nessuna attività vuota
    expect(await page.evaluate(() => Object.values(D().spesePers || {}).filter(s => s.data === '2026-12-11').length)).toBe(1);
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

  // 55 (S2, 02 §3): con la scena il dito a destra e sinistra cambia argomento (Tutto · Lavoro · Spese · Progetti · Tasse), non più il mese.
  // Oltre 80 px, oppure oltre 30 px se veloce; il mese si cambia con ‹ › (57: niente più colonne dei mesi)
  const trascina = (page, sel, dx, dy = 0, ms = 300) => page.evaluate(async ([sel, dx, dy, ms]) => {
    const el = document.querySelector(sel); el.scrollIntoView({ block: 'center' });
    for (let a = el; a; a = a.parentElement) for (const x of a.getAnimations()) if (x.effect && x.effect.getTiming().iterations !== Infinity) await x.finished.catch(() => {}); // 63: il pezzo è fermo
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + Math.min(r.height / 2, 20);
    const t = (cx, cy) => new Touch({ identifier: 1, target: el, clientX: cx, clientY: cy });
    el.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, cancelable: true, touches: [t(x, y)], changedTouches: [t(x, y)] }));
    for (let k = 1; k <= 4; k++) { await new Promise(f => setTimeout(f, ms / 4)); el.dispatchEvent(new TouchEvent('touchmove', { bubbles: true, cancelable: true, touches: [t(x + dx * k / 4, y + dy * k / 4)], changedTouches: [t(x + dx * k / 4, y + dy * k / 4)] })); }
    el.dispatchEvent(new TouchEvent('touchend', { bubbles: true, cancelable: true, touches: [], changedTouches: [t(x + dx, y + dy)] }));
    return [tab, cur];
  }, [sel, dx, dy, ms]);

  test('55 · il dito cambia argomento: a sinistra il prossimo, a destra quello prima; corto o verticale niente; il mese resta', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await expect(page.locator('#scenaRie')).toBeVisible(); await expect(page.locator('#rieTitle')).toBeHidden();
    // 63 (tela §7): l'argomento si cambia sotto la scena (in Tutto «Dove guardare»), oltre un terzo della larghezza o con un colpo veloce
    expect(await trascina(page, '#srDove', -160)).toEqual(['dlav', '2026-12']);
    expect(await trascina(page, '#scenaRie .sotto', -160)).toEqual(['dsp', '2026-12']);
    expect(await trascina(page, '#scenaRie .sotto', 160)).toEqual(['dlav', '2026-12']);
    expect(await trascina(page, '#scenaRie .sotto', -50)).toEqual(['dlav', '2026-12']); // corto e lento
    expect(await trascina(page, '#scenaRie .sotto', -50, 0, 60)).toEqual(['dsp', '2026-12']); // corto ma veloce
    expect(await trascina(page, '#scenaRie .sotto', -90, 140)).toEqual(['dsp', '2026-12']); // più in verticale che di lato
    await page.click('#srPrima'); expect(await page.evaluate(() => cur)).toBe('2026-11');
    await page.click('#srPrima'); expect(await page.evaluate(() => [cur, rieMode])).toEqual(['2026-10', 'mese']);
    // prima e ultima: oltre non si va
    await page.click('#scenaRie [data-arg=rie]'); expect(await trascina(page, '#srDove', 160)).toEqual(['rie', '2026-10']);
    // 63 (G1): sulla scena il dito cambia il mese
    expect(await trascina(page, '#srCifraBox', 160)).toEqual(['rie', '2026-09']);
    expect(errori).toEqual([]);
  });
});
