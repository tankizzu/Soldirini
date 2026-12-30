// 84 (controllo esterno P1, 03): PIN salvato con PBKDF2, il PIN vecchio (SHA-256) passa al modo nuovo al primo sblocco,
// attesa dopo 5 PIN sbagliati di fila che resta anche ricaricando. Dati inventati.
const { test, expect } = require('./helpers/prova');
const { nuovoDispositivo, avviata } = require('./helpers/app');
const OGGI = '2026-12-30T10:00:00+01:00';
const prova = (page, pin) => page.evaluate(async (pin) => { $('lockPin').value = pin; await provaPin(); return { aperta: $('lock').hidden, msg: $('lockErr').textContent }; }, pin);

test('84 · PIN nuovo con PBKDF2; 5 errori → attesa che raddoppia e resta dopo la ricarica; il PIN giusto azzera il conto', async ({ browser }) => {
  const { page, ctx, errori } = await nuovoDispositivo(browser, { ora: OGGI });
  await page.evaluate(() => { impostaPin(); }); await page.fill('#pin1', '4826'); await page.fill('#pin2', '4826');
  await page.locator('#dlgBtns button').last().click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('soldirini-lock'))).not.toBeNull();
  const c = await page.evaluate(() => JSON.parse(localStorage.getItem('soldirini-lock')));
  expect([c.v, c.giri, Object.keys(c).sort(), atob(c.salt).length]).toEqual([2, 310000, ['bio', 'giri', 'hash', 'salt', 'v'], 16]);
  expect(JSON.stringify(c)).not.toContain('4826');
  await page.reload(); await avviata(page);
  await expect(page.locator('#lock')).toBeVisible();
  for (let i = 1; i <= 4; i++) expect(await prova(page, '1111')).toEqual({ aperta: false, msg: 'PIN sbagliato.' });
  expect(await prova(page, '1111')).toEqual({ aperta: false, msg: 'Troppi PIN sbagliati: riprova tra 30 secondi.' });
  // durante l'attesa anche il PIN giusto non viene provato
  expect((await prova(page, '4826')).aperta).toBe(false);
  await page.reload(); await avviata(page);
  expect((await prova(page, '4826')).msg).toMatch(/^Troppi PIN sbagliati: riprova tra \d+ (secondi|minuti?)\.$/);
  await ctx.clock.setFixedTime(new Date(Date.parse(OGGI) + 31000));
  expect(await prova(page, '2222')).toEqual({ aperta: false, msg: 'Troppi PIN sbagliati: riprova tra 1 minuto.' });
  expect(await page.evaluate(() => [30000, 59000, 60000, 60001, 120000, 900000].map(pinAttesaTesto))).toEqual(['Troppi PIN sbagliati: riprova tra 30 secondi.', 'Troppi PIN sbagliati: riprova tra 59 secondi.', 'Troppi PIN sbagliati: riprova tra 1 minuto.', 'Troppi PIN sbagliati: riprova tra 2 minuti.', 'Troppi PIN sbagliati: riprova tra 2 minuti.', 'Troppi PIN sbagliati: riprova tra 15 minuti.']); // 85 (02): da 60 secondi in su in minuti
  await ctx.clock.setFixedTime(new Date(Date.parse(OGGI) + 92000));
  expect((await prova(page, '4826')).aperta).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('soldirini-lock-errori'))).toBeNull();
  expect(errori).toEqual([]);
});

test('84 · PIN salvato prima della 84 (SHA-256): si apre ancora e passa a PBKDF2; «Togli blocco» con il PIN vecchio', async ({ browser }) => {
  const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
  await page.evaluate(async () => { const salt = 'c2FsZS1maW50bw=='; const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':1357'));
    localStorage.setItem('soldirini-lock', JSON.stringify({ salt, hash: btoa(String.fromCharCode(...new Uint8Array(d))), bio: null })); });
  await page.reload(); await avviata(page);
  await expect(page.locator('#lock')).toBeVisible();
  expect((await prova(page, '0000')).aperta).toBe(false);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('soldirini-lock')).v)).toBeUndefined();
  expect((await prova(page, '1357')).aperta).toBe(true);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('soldirini-lock')).v)).toBe(2);
  await page.reload(); await avviata(page);
  expect((await prova(page, '1357')).aperta).toBe(true);
  await page.evaluate(() => { vaiA('pro'); togliPin(); }); await page.fill('#pin1', '1357');
  await page.locator('#dlgBtns button', { hasText: 'Togli blocco' }).click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('soldirini-lock'))).toBeNull();
  expect(errori).toEqual([]);
});
