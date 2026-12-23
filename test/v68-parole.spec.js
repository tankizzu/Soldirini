// 68 · §2-§3 della spec di 02 (consegne/02-spec-68.md): le tre parole dei soldi (Entrati · In arrivo · Stimato) e le parole
// sportive solo per i progetti con compensi sportivi. Solo dati inventati (D-089).
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo } = require('./helpers/app');

const OGGI = '2026-12-18T10:00:00+01:00';
async function telefono(browser) {
  const d = await nuovoDispositivo(browser, { drive: new DriveFinto(), ora: OGGI, contesto: { viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' } });
  await d.page.waitForFunction(() => window.Archivio && Archivio.avviata && window.ScenaArg);
  return d;
}
const progetto = (page, cat, rimborso) => page.evaluate(([cat, rimborso]) => {
  const p = nuovoProgetto(); p.nome = 'Progetto inventato ' + cat; p.ore.attivo = true; p.ore.categoria = cat; p.rimborso.attivo = rimborso;
  if (cat !== 'sportivo') delete p.def; D().progetti = { [p.id]: p }; changed(); return p.id;
}, [cat, rimborso]);

test.describe('68 · parole sportive', () => {
  test('progetto senza compensi sportivi (anche con i rimborsi km): solo Lavoro e Altro, «Descrizione»', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await progetto(page, 'occasionale', true);
    await page.evaluate(() => openEv(['2026-12-10'])); await page.locator('[data-cosa="secProg"]').click();
    await expect(page.locator('#evTipo button:visible')).toHaveText(['Lavoro', 'Altro']);
    await expect(page.locator('#evTipo button.on')).toHaveText('Lavoro');
    await expect(page.locator('#evTitoloL')).toHaveText('Descrizione');
    expect(errori).toEqual([]);
  });
  test('progetto con compensi sportivi: ci sono anche Allenamento, Partita e Amichevole', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await progetto(page, 'sportivo', true);
    await page.evaluate(() => openEv(['2026-12-10'])); await page.locator('[data-cosa="secProg"]').click();
    await expect(page.locator('#evTipo button:visible')).toHaveText(['Allenamento', 'Partita', 'Amichevole', 'Lavoro', 'Altro']);
    expect(errori).toEqual([]);
  });
  test('attività già salvata come «Allenamento» in un progetto non sportivo: resta com’è', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    const pid = await progetto(page, 'occasionale', false);
    await page.evaluate(pid => { const id = uid(); D().eventi[id] = { id, pid, data: '2026-12-09', tipo: 'allenamento', titolo: '', squadra: '', ore: false, fasce: [], rimborso: false, spese: [], created: 1, updatedAt: 1 }; changed(); openEv(['2026-12-09'], D().eventi[id]); }, pid);
    await expect(page.locator('#evTipo button.on')).toHaveText('Allenamento');
    await expect(page.locator('#evTipo button:visible')).toHaveText(['Allenamento', 'Partita', 'Amichevole', 'Lavoro', 'Altro']);
    expect(errori).toEqual([]);
  });
  test('turni del lavoro: il segnaposto è «Nuovo turno (es. Mattina)»', async ({ browser }) => {
    const { page } = await telefono(browser);
    const src = await page.evaluate(async () => (await fetch('attivita.js')).text());
    expect(src).toContain('placeholder="Nuovo turno (es. Mattina)"');
    expect(src).not.toContain('es. Allenamento');
  });
});

test.describe('68 · le tre parole dei soldi', () => {
  test('nessun testo visibile del sito usa ancora «incass-» o «previst-» per i soldi (tranne il file per il commercialista)', async ({ browser }) => {
    const { page } = await telefono(browser);
    const testi = await page.evaluate(async () => {
      const fuori = ['comm.js', 'commcalc.js']; const out = [];
      for (const f of ['index.html', 'plus.js', 'ui.js', 'argomenti.js', 'soldi.js', 'stipendio.js', 'entrate.js', 'piva.js', 'fatture.js', 'fattnuova.js', 'fattnota.js', 'fattallega.js', 'eliminamese.js']) {
        if (fuori.includes(f)) continue; const t = (await (await fetch(f)).text()).replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/(^|[\s;{}])\/\/ .*$/gm, '$1');
        for (const m of t.matchAll(/(?:Da incassare|da incassare|Incassato|Incassat[ae] |Tutto incassato|Hai incassato|Data di incasso|Previsti per|previsto ·|Stipendio previsto|Compenso previsto|Indennità prevista|pensione prevista|entrati e previsti|Non prevista|Prevista, a dicembre)/g)) out.push(f + ': ' + m[0]);
      } return out; });
    expect(testi).toEqual([]);
  });
});
