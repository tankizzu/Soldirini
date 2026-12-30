// 85 (prototipo di 02 approvato da Ste il 30/12, consegne/02-modifiche-85-sicurezza.md; eccezioni di 04): parti visibili della sicurezza.
// Dati inventati.
const { test, expect } = require('./helpers/prova');
const { nuovoDispositivo, ferma } = require('./helpers/app');
const OGGI = '2026-12-30T10:00:00+01:00';
const apriFino = (page, sel) => page.evaluate(s => { for (let e = document.querySelector(s); e; e = e.parentElement) if (e.tagName === 'DETAILS') e.open = true; }, sel);
const conProgetto = page => page.evaluate(() => {
  DB.data = emptyData(); DB.data.entrate = {}; DB.meta.seq = (DB.meta.seq || 0) + 1;
  const p = nuovoProgetto(); p.nome = 'Committente Esempio'; p.ore.attivo = true; p.ore.categoria = 'occasionale'; p.ore.ritenuta = 20; D().progetti[p.id] = p;
  const id = uid(); D().eventi[id] = { id, pid: p.id, data: '2026-12-10', tipo: 'altro', titolo: '', ore: true, fasce: [], rimborso: false, spese: [], fisso: '1234.5', created: Date.now(), updatedAt: Date.now() };
  pagamenti()[`${p.id}|2026-12|o`] = { pagato: true, data: '2026-12-15', updatedAt: 1 }; changed(); render(); return id;
});

test('85 · PIN: finestra con «Cosa protegge / Cosa non protegge», riga sotto il blocco, attesa in minuti', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
  await page.evaluate(() => { impostaPin(); });
  await expect(page.locator('#dlgMsg')).toContainText('Scegli un PIN di 4–8 cifre. Soldirini lo chiede quando la apri su questo dispositivo.');
  await expect(page.locator('#dlgMsg .cpwarn')).toHaveText('Cosa protegge Chi prende il telefono non può aprire Soldirini.Cosa non protegge I dati non sono cifrati: chi sa usare il navigatore di questo telefono può leggerli. Per i dati delicati, salva le copie con la password.');
  await expect(page.locator('#dlgMsg')).not.toContainText('esci dall’account');
  await page.fill('#pin1', '4826'); await page.fill('#pin2', '4826'); await page.locator('#dlgBtns button').last().click();
  await expect.poll(() => page.evaluate(() => !!localStorage.getItem('soldirini-lock'))).toBe(true);
  await page.evaluate(() => { vaiA('pro'); renderSicurezza(); });
  await expect(page.locator('#sicBox')).toContainText('Soldirini è bloccata con PIN su questo dispositivo.Il PIN non cifra i dati: ferma solo chi apre Soldirini da questo telefono.');
  expect(await page.evaluate(() => [59000, 60000, 120000].map(pinAttesaTesto))).toEqual(['Troppi PIN sbagliati: riprova tra 59 secondi.', 'Troppi PIN sbagliati: riprova tra 1 minuto.', 'Troppi PIN sbagliati: riprova tra 2 minuti.']);
  expect(errori).toEqual([]);
});

test('85 · km con OpenStreetMap, password consigliata della copia, «Azzera tutto» che tiene il PIN', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
  const id = await conProgetto(page);
  await page.evaluate(id => openEv(['2026-12-10'], D().eventi[id]), id);
  await expect(page.locator('#evKmOsm')).toBeHidden(); // senza indirizzo di partenza non c'è «Calcola km», e neanche la riga
  await page.evaluate(id => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); const p = Object.values(D().progetti)[0]; p.rimborso = Object.assign(p.rimborso || {}, { origine: 'Via Esempio 1, Bologna' }); openEv(['2026-12-10'], D().eventi[id]); }, id);
  await expect(page.locator('#evCalcKm')).toBeAttached();
  await expect(page.locator('#evKmOsm')).toHaveText('Per calcolare i km, gli indirizzi vanno a OpenStreetMap. Se preferisci, scrivi i km a mano.');
  expect(await page.evaluate(() => [$('evCalcKm').hidden, $('evKmOsm').hidden])).toEqual([false, false]);
  await page.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); document.body.classList.remove('noscroll'); DB.meta.copia = { password: true }; Copia.salvaUnaCopia(); });
  await expect(page.locator('#cpP1n')).toHaveText('Almeno 8 caratteri, meglio 12 o più. Una frase di 3 o 4 parole a caso, che ricordi bene, è più forte di una parola con i numeri.');
  await page.evaluate(() => { document.querySelectorAll('.modal,#cpModal').forEach(m => m.hidden = true); document.body.classList.remove('noscroll');
    localStorage.setItem('soldirini-lock', JSON.stringify({ v: 2, giri: 1, salt: 'AA', hash: 'x', bio: null })); DB.meta.copia = { password: false }; persist(); vaiA('pro'); });
  await apriFino(page, '#azzApri');
  await expect(page.locator('#azzApri + p')).toHaveText('Per ricominciare da zero su questo telefono: si cancella tutto, cestino compreso. Le copie già salvate restano. Prima Soldirini salva una copia di sicurezza.');
  await page.click('#azzApri');
  await expect(page.locator('#dlgMsg')).toHaveText('Azzerare tutti i dati?Si cancella da questo telefono: attività, progetti, lavori, spese, entrate, impostazioni, foto e PDF allegati, e il cestino.Resta: le copie di sicurezza che hai già salvato e il PIN del blocco.Prima salvo una copia di sicurezza: con quella puoi riprendere tutto.');
  await page.locator('#dlgBtns button', { hasText: 'Salva la copia e continua' }).click();
  await Promise.all([page.waitForEvent('download'), page.click('[data-cp=salvano]')]);
  await page.locator('#dlgBtns button', { hasText: 'Azzera tutto' }).click();
  await expect(page.locator('#toast')).toHaveText('Dati azzerati. Puoi ricominciare da capo.');
  // quello che dice il testo: i dati spariscono, il PIN del blocco resta
  expect(await page.evaluate(() => [Object.keys(D().progetti).length, Object.keys(D().eventi).length, !!localStorage.getItem('soldirini-lock')])).toEqual([0, 0, true]);
  expect(errori).toEqual([]);
});

test('85 · Nascondi importi: «•••» al posto delle cifre, niente sfocatura, il testo vero torna con l’occhio', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
  await conProgetto(page); await page.evaluate(() => vaiA('rie')); await ferma(page);
  const leggi = () => page.evaluate(() => {
    const S = '#rieQuad b,.scenarie .cifra span:first-child,.scenarie .frase b,.hero b,.kv b,#tasBox b';
    const el = [...document.querySelectorAll(S)].filter(e => e.offsetParent);
    return { testi: el.map(e => e.textContent).join('|'), filtri: el.filter(e => getComputedStyle(e).filter !== 'none').length, pagina: document.body.innerText.includes('1.234,50') };
  });
  const prima = await leggi(); expect(prima.testi).toMatch(/\d/);
  await page.click('#occhio'); await page.waitForTimeout(300);
  const dopo = await leggi();
  expect(dopo.testi).not.toMatch(/\d/); expect(dopo.testi).toContain('•••'); expect(dopo.filtri).toBe(0);
  // anche dopo un nuovo disegno della pagina
  await page.evaluate(() => render()); await page.waitForTimeout(300); expect((await leggi()).testi).not.toMatch(/\d/);
  await page.click('#occhio'); await page.waitForTimeout(300);
  expect((await leggi()).testi).toMatch(/\d/);
  expect(errori).toEqual([]);
});

test('85 · importi e date assurdi: messaggio rosso, il pulsante non salva; le eccezioni di 04 passano', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
  const id = await conProgetto(page);
  await page.evaluate(id => openEv(['2026-12-10'], D().eventi[id]), id); await ferma(page);
  const prima = await page.evaluate(id => JSON.stringify(D().eventi[id]), id);
  await page.fill('#evFissoV', '1000000000'); await page.locator('#evFissoV').blur();
  await expect(page.locator('#toast')).toHaveText('Questo importo sembra troppo grande: controlla gli zeri. Il massimo è 9.999.999,99\u00a0€.');
  await page.click('#evSave');
  await expect(page.locator('#evModal')).toBeVisible();
  expect(await page.evaluate(id => JSON.stringify(D().eventi[id]), id)).toBe(prima);
  await page.fill('#evFissoV', '-50'); await page.locator('#evFissoV').blur();
  await expect(page.locator('#toast')).toHaveText('L’importo non può essere sotto zero: scrivilo senza il meno.');
  await page.fill('#evFissoV', '850');
  await page.fill('#evDate', '2300-12-10'); await page.locator('#evDate').blur();
  await expect(page.locator('#toast')).toHaveText('L’anno 2300 è troppo lontano: scegli una data tra il 2000 e il 2100.');
  await page.click('#evSave'); await expect(page.locator('#evModal')).toBeVisible();
  // eccezioni di 04: interessi sotto zero, data di nascita prima del 2000; il resto no
  expect(await page.evaluate(() => {
    const prova = (id, v) => { const el = document.getElementById(id); const o = el.value; el.value = v; const t = Limiti.errore(el); el.value = o; return t; };
    return [prova('irImp', '-3,50'), prova('pf-dataNascita', '1950-03-02'), prova('lvDal', '1998-09-01'), prova('evFissoV', '9.999.999,99'), prova('mvImp', '-1'), prova('irData', '1999-12-31')];
  })).toEqual(['', '', '', '', 'L’importo non può essere sotto zero: scrivilo senza il meno.', 'L’anno 1999 è troppo lontano: scegli una data tra il 2000 e il 2100.']);
  // Annulla chiude sempre
  await page.fill('#evDate', '2026-12-10'); await page.locator('#evDate').blur();
  await page.click('#evSave'); await expect(page.locator('#evModal')).toBeHidden();
  expect(errori).toEqual([]);
});

test('85 · V2 niente meno con zero; link più scuri nelle pagine legali col tema chiaro', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
  expect(await page.evaluate(() => [meno0(0), meno0(0.004), meno0(12.5), eurNb(12.5)])).toEqual(['0,00 €', '0,00 €', '− 12,50 €', '12,50\u00a0€']);
  for (const f of ['privacy.html', 'termini.html', 'licenze/']) {
    await page.goto(new URL(f, page.url()).href);
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('a')).color), f).toBe('rgb(47, 107, 90)');
  }
  expect(errori).toEqual([]);
});
