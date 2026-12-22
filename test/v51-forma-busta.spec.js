// 51 · «Copia la forma della busta» per l'assistenza (richiesta di 00, parere privacy di 03 F-1…F-8 del 17/12/2026).
// Busta INVENTATA piena di dati sensibili finti (D-089): nel testo da copiare non deve restare nessuno di quei dati.
const { test, expect } = require('./helpers/prova');
const fs = require('fs'), path = require('path'), vm = require('vm');
const { nuovoDispositivo } = require('./helpers/app');
const { SITO } = require('./helpers/google-finto');
const ctx = { window: {} }; for (const f of ['numeri.js', 'pencalc.js', 'bustecalc.js']) vm.runInNewContext(fs.readFileSync(path.join(SITO, f), 'utf8'), ctx);
const B = ctx.window.BusteCalc;
const riga = (y, celle) => celle.flatMap(([t, x]) => { let xx = x; return t.split(' ').filter(Boolean).map(w => { const p = { t: w, x0: xx, x1: xx + w.length * 11, y0: y, y1: y + 20 }; xx += w.length * 11 + 6; return p; }); });
// dati finti sensibili: nomi, ditta, indirizzo, città, codice fiscale, IBAN, matricola, e le voci di F-1
const SENSIBILI = ['Bianchi', 'Giulia', 'Lavanderia', 'Fiordaliso', 'Garibaldi', 'Pescara', 'Chieti', 'BNCGLI85M41G482K', 'IT02L1234512345123456789012', 'MAT4471',
  'MALATTIA', 'MATERNITA', 'INFORTUNIO', 'CGIL', 'SINDACALE', 'PIGNORAMENTO', 'QUINTO', 'CONIUGE', 'FIGLI', 'ANF', 'METALMECCANICO', 'EDILE', '1.837,42', '312,08', '1.525,34', '2026'];
const busta = () => [
  ...riga(40, [['LAVANDERIA FIORDALISO SRL', 40], ['VIA GARIBALDI 12 PESCARA', 600]]),
  ...riga(80, [['BIANCHI GIULIA', 40], ['C.F. BNCGLI85M41G482K', 400], ['MATRICOLA MAT4471', 800]]),
  ...riga(120, [['IBAN IT02L1234512345123456789012', 40], ['CCNL METALMECCANICO', 600], ['CASSA EDILE CHIETI', 900]]),
  ...riga(160, [['MESE NOVEMBRE 2026', 40]]),
  ...riga(200, [['0001 RETRIBUZIONE ORDINARIA', 40], ['1.837,42', 1000]]),
  ...riga(234, [['0300 MALATTIA INPS', 40], ['MATERNITA', 400], ['INFORTUNIO', 560], ['12,00', 1000]]),
  ...riga(268, [['TRATT. SINDACALE CGIL', 40], ['PIGNORAMENTO', 400], ['CESSIONE QUINTO', 560], ['44,10', 1150]]),
  ...riga(302, [['DETR. CONIUGE FIGLI ANF', 40], ['18,20', 1150]]),
  ...riga(400, [['TOTALE COMPETENZE', 40], ['1.837,42', 1000], ['TOTALE TRATTENUTE', 600], ['312,08', 1150]]),
  ...riga(440, [['NETTO DEL MESE', 800], ['1.525,34', 1150]]),
  ...riga(480, [['FERIE', 40], ['RESIDUO', 200], ['24,50', 400], ['EX-FEST.', 600], ['C/AZIENDA', 800]]),
];

test('il testo da copiare non contiene nessun dato: cifre = 9, nomi/codici/città = Xxx, voci delicate = segnaposto di tipo', () => {
  const t = B.formaBusta(busta(), { versione: '51', tipo: 'PDF', trovate: ['mese', 'lordo'], mancano: ['netto'] });
  for (const x of SENSIBILI) expect(t.toUpperCase(), x).not.toContain(x.toUpperCase());
  expect(t.split('\n').slice(2).join('\n')).not.toMatch(/[0-8]/); // nelle righe lette nessuna cifra vera
  expect(t).toContain('TOTALE COMPETENZE'); expect(t).toContain('9.999,99'); expect(t).toContain('NETTO DEL MESE'); expect(t).toContain('EX-FEST.'); expect(t).toContain('Xxx/AZIENDA'); expect(B.formaParola('M.')).toBe('Xxx.'); expect(B.formaParola('L.')).toBe('Xxx.'); // 03 FB-1: niente iniziali
  expect(t).toContain('[ASSENZA]'); expect(t).toContain('[TRATTENUTA]'); expect(t).toContain('[DETRAZIONE]'); expect(t).toContain('[CONTRATTO]');
  expect(t.split('\n').slice(0, 2)).toEqual(['Forma della busta (Soldirini 51, PDF): cifre = 9, parole nascoste = Xxx', 'Trovate: mese, lordo. Non trovate: netto.']);
  // F-2: parole nascoste sempre «Xxx» (la lunghezza non dice nulla); F-4: parola intera, mai pezzi
  expect(B.formaParola('BIANCHI')).toBe('Xxx'); expect(B.formaParola('GIULIA')).toBe('Xxx'); expect(B.formaParola('ROSSIFERIE')).toBe('Xxx');
  expect(B.formaParola('BNCGLI85M41G482K')).toBe('Xxx99Xxx99Xxx999Xxx'); expect(B.formaParola('Maternità')).toBe('[ASSENZA]');
  // la colonna resta: il netto è a destra
  const r = t.split('\n').find(l => l.includes('NETTO')); expect(r.indexOf('NETTO')).toBeGreaterThan(60);
});

test('finestra della busta: «Copia la forma» mostra il testo nascosto e lo copia solo dopo il tocco; niente nei dati', async ({ browser }) => {
  const { page, errori, ctx: c } = await nuovoDispositivo(browser);
  await c.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  const lid = await page.evaluate(P => { const l = Stip15.nuovoLavoro('fisso'); l.nome = 'Lavoro di prova'; l.dal = '2026-01-01'; D().lavori[l.id] = l;
    D().entrate = { 'v24|risposta': { risposta: 'no', updatedAt: 1 } }; changed(); Buste.testoBusta = async () => P; return l.id; }, busta());
  await page.evaluate(lid => Stip15.apriBusta(lid, '2026-11'), lid);
  await page.locator('#bpFile').setInputFiles({ name: 'busta.pdf', mimeType: 'application/pdf', buffer: Buffer.from('finta') });
  await page.locator('#bpForma').click();
  await expect(page.locator('#dlgMsg')).toContainText('Controlla prima di copiare: non devono comparire nomi, indirizzi, codici o importi veri.');
  const pre = await page.locator('#formaTesto').textContent();
  for (const x of SENSIBILI) expect(pre.toUpperCase(), x).not.toContain(x.toUpperCase());
  expect(pre).toContain(`Forma della busta (Soldirini ${await page.evaluate(() => APP_VERSIONE)}, PDF)`); // la versione dell'app, non un numero fisso
  await page.getByRole('button', { name: 'Copia la forma', exact: true }).click();
  await expect(page.locator('#toast')).toHaveText('Forma copiata: incollala nel messaggio per l’assistenza.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(pre);
  // niente nei dati salvati
  expect(await page.evaluate(() => JSON.stringify(DB.data))).not.toContain('Forma della busta');
  expect(errori).toEqual([]);
});
