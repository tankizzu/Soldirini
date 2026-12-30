// 84 (controllo esterno N1, 03): il testo dei pulsanti che diventano tondo verde («Conferma.verde») e barra che si riempie
// (busy dei PDF) entra sempre come testo, mai come HTML. Dati inventati.
const fs = require('fs'), path = require('path');
const { test, expect } = require('./helpers/prova');
const { nuovoDispositivo } = require('./helpers/app');

test('84 · N1: un testo con segni HTML resta testo nel tondo verde, niente elementi nuovi', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { telefono: false });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const r = await page.evaluate(() => {
    const T = '<img src=x onerror="window.__n1=1"><b>Salva</b>';
    const v = Conferma.verde({ left: 10, top: 10, width: 200, height: 48 }, { testo: T });
    const el = document.querySelector('.confermaVerde .cvTesto');
    return { creato: !!v, testo: el && el.textContent, figli: el && el.children.length, img: !!document.querySelector('.confermaVerde img, .confermaVerde b'), uguale: el && el.textContent === T };
  });
  expect(r).toEqual({ creato: true, testo: '<img src=x onerror="window.__n1=1"><b>Salva</b>', figli: 0, img: false, uguale: true });
  await page.waitForTimeout(300); expect(await page.evaluate(() => window.__n1)).toBeUndefined();
  const src = fs.readFileSync(path.join(__dirname, '..', 'soldirini', 'animazioni.js'), 'utf8');
  expect(src).toContain("v.innerHTML='<span class=\"cvRiempi\"></span><span class=\"cvTesto\"></span>';v.querySelector('.cvTesto').textContent=u.testo||'';");
  expect(src).not.toMatch(/\$\{(o|u)\.testo/);
  expect(errori).toEqual([]);
});
