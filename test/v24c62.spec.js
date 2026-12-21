// 24c.62 · M7, M8 e M9 della prova generale (testi di 02 in consegne/02-testi-m7-m9.md, scelta di Ste dell'11/12/2026, «Sì, procedi»):
// M7 righe piccole del benvenuto leggibili nei due temi; M8 pagine vuote con frase e pulsante (Spese, Lavoro dipendente, Rimborsi e Ritenuta);
// M9 i limiti delle soglie in fondo a «Soglie dell'anno», dentro «Cambia i limiti», e niente più riquadro «Soglie annue».
// Telefono 390 × 844, orologio fisso al 10/12/2026, nessun dato (primo avvio), D-089.
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');

const OGGI = '2026-12-10T08:00:00+01:00';
async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, telefono: true });
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && Archivio.avviata); await dopoAvvio(d.page);
  return d;
}

test.describe('24c.62 · benvenuto, pagine vuote e soglie', () => {
  test('M7 (62: tela R8): nel benvenuto la riga «Privacy · ©» è grigia senza trasparenza e il link ha il colore del testo, in tema chiaro e scuro', async ({ browser }) => {
    for (const scheme of ['light', 'dark']) {
      const { page, ctx } = await nuovoDispositivo(browser, { ora: OGGI, primo: true }); // v25: il benvenuto è il primo passo del primo avvio
      await page.emulateMedia({ colorScheme: scheme });
      await expect(page.locator('#welcome')).toBeVisible();
      // 62 (tela R8): il benvenuto non è più un riquadro scuro: la riga «Privacy · ©» è grigia (--mut) senza trasparenza, il link nel colore del testo.
      // Con poll: dopo il cambio di tema i colori arrivano con la transizione
      await expect.poll(() => page.evaluate(() => {
        const v = k => { const t = document.createElement('i'); t.setAttribute('style', `color:var(${k}) !important;transition:none`); document.getElementById('welcome').append(t); const r = getComputedStyle(t).color; t.remove(); return r; };
        const c = [...document.querySelectorAll('#welcome p.muted')].map(p => [getComputedStyle(p).color, getComputedStyle(p).opacity, ...[...p.querySelectorAll('a')].map(a => getComputedStyle(a).color)]);
        return JSON.stringify(c) === JSON.stringify([[v('--mut'), '1', v('--ink')]]);
      })).toBe(true);
      await ctx.close();
    }
  });

  test('M8: Spese, Lavoro dipendente, Rimborsi e Ritenuta vuoti dicono cosa fare e il pulsante apre la finestra giusta', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    // Spese, mese in corso: la spesa va su oggi
    await page.evaluate(() => { cur = '2026-12'; vaiA('dsp'); });
    await expect(page.locator('#rieSpeseVuoto')).toHaveText('A dicembre non ci sono ancora spese giornaliere. Aggiungile qui sotto o importa i movimenti della banca.');
    await expect(page.locator('#rieSpeseAddBtn')).toBeVisible(); await expect(page.locator('#rieSpeseAddBtn')).toHaveText('+ Aggiungi spesa');
    await page.click('#rieSpeseAddBtn');
    await expect(page.locator('#evModal')).toBeVisible();
    expect(await page.evaluate(() => [$('secSpese').open, md.dates])).toEqual([true, ['2026-12-10']]);
    await page.evaluate(() => { $('evModal').hidden = true; });
    // Spese, un altro mese: il primo giorno di quel mese
    await page.evaluate(() => { cur = '2026-11'; vaiA('dsp'); });
    await expect(page.locator('#rieSpeseVuoto')).toHaveText('A novembre non ci sono ancora spese giornaliere. Aggiungile qui sotto o importa i movimenti della banca.');
    await page.click('#rieSpeseAddBtn');
    expect(await page.evaluate(() => [$('secSpese').open, md.dates])).toEqual([true, ['2026-11-01']]);
    await page.evaluate(() => { $('evModal').hidden = true; cur = '2026-12'; });

    // Lavoro dipendente senza lavori
    await page.evaluate(() => vaiA('dlav'));
    await expect(page.locator('#lavVuoto p')).toHaveText('Non hai ancora un lavoro. Aggiungilo per vedere la stima dello stipendio.');
    await page.click('#lavVuotoNew');
    await expect(page.locator('#dlg')).toContainText('Come lavori?');
    await page.locator('#dlg button', { hasText: 'Orario fisso' }).click();
    await expect(page.locator('#lvModal')).toBeVisible(); await expect(page.locator('#lvTitle')).toHaveText('Nuovo lavoro');

    // Rimborsi spese e Ritenuta d'acconto senza progetti
    for (const tab of ['drim', 'drit']) {
      await page.evaluate(t => { document.querySelectorAll('.modal').forEach(m => { m.hidden = true; }); vaiA(t); }, tab);
      const v = page.locator(`#v-${tab} #docList`);
      await expect(v.locator('.vuotobox p')).toHaveText('Non hai ancora un progetto. Crealo per vedere qui i documenti.');
      await v.locator('[data-docnewproj]').click();
      await expect(page.locator('#pjModal')).toBeVisible(); await expect(page.locator('#pjTitle')).toHaveText('Nuovo progetto');
    }
    expect(errori).toEqual([]);
  });

  test('M9: i limiti stanno solo in fondo a «Soglie dell\'anno», in «Cambia i limiti» chiusa, e si salvano anche dopo un nuovo disegno', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await page.evaluate(() => vaiA('tas'));
    await expect(page.locator('#v-tas h3', { hasText: 'Soglie annue' })).toHaveCount(0);
    const sc = page.locator('#soglieCambia');
    expect(await sc.evaluate(c => [c.open, c.closest('details.fold')?.querySelector('summary .st')?.textContent, c.parentElement.lastElementChild === c, c.querySelector('summary').textContent, c.querySelector('p').textContent]))
      .toEqual([false, 'Soglie dell’anno', true, 'Cambia i limiti', 'Limiti in € lordi. Cambiali solo se il commercialista ti dà valori diversi.']);
    await page.evaluate(() => { renderComm(); renderComm(); }); // un nuovo disegno non perde né duplica i campi
    await expect(page.locator('#soglieEd')).toHaveCount(1);
    await page.evaluate(() => { const c = $('soglieCambia'); c.closest('details.fold').open = true; c.open = true; });
    const campo = page.locator('#soglieEd input[data-sg="0"]');
    await campo.fill('16000'); await campo.press('Enter'); await campo.blur();
    await expect(page.locator('#toast')).toContainText('Soglia aggiornata');
    expect(await page.evaluate(() => impost().soglie[0].limite)).toBe(16000);
    expect(errori).toEqual([]);
  });
});
