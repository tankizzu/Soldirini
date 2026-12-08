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
