// 24c.29 · D-215 (paga mensile a turni, «Lavoro chiuso» non pagato: si tolgono le giornate in cui avresti lavorato),
// D-216 (ferie sostituite da un chiuso pagato: il giorno conta), «Correggi» vuoto, trattenute somma ÷ somma (04 t72 R-TR-1),
// testi di 02 t72, barra di 02 t74 (§24), righe dell'informativa di 03 t74. Solo dati inventati (D-089).
const path = require('path');
const { test, expect } = require('./helpers/prova');
const { DriveFinto, nuovoDispositivo, accedi, dopoAvvio } = require('./helpers/app');
globalThis.window = globalThis;
for (const f of ['numeri.js', 'stipcalc.js', 'pencalc.js']) require(path.join(__dirname, '..', 'soldirini', f));
const C = globalThis.StipCalc;

const TIPI = [{ id: 'M', nome: 'Mattina', cat: 'lavoro', da: '08:00', a: '16:00', pausa: '', ore: '' }, { id: 'F', nome: 'Ferie', cat: 'ferie', ore: '' },
  { id: 'S', nome: 'Straordinario', cat: 'lavoro', aggiunta: true, da: '', a: '', pausa: '', ore: '2' }];
const lavoro = (o = {}) => Object.assign({ id: 'L1', nome: 'Lavoro di prova', modo: 'turni', paga: { tipo: 'mensile', importo: '1800', divisore: 168 }, magg: {}, nott: { da: '22:00', a: '06:00' },
  tipi: TIPI, oreMese: '', oreGiorno: '8', dal: '2026-01-01', al: '', tratt: '', ferie: { unita: 'giorni', anno: '26' }, perm: { unita: 'ore', anno: '72' } }, o);
const t = (data, tipo, x = {}) => Object.assign({ id: data + tipo, lid: 'L1', data, tipo, da: '', a: '', pausa: '', ore: '' }, x);
const SETT = ['12', '13', '14', '15', '16', '17', '18'].map(g => '2026-10-' + g); // lunedì 12 – domenica 18 ottobre 2026
const LMV = ['2026-10-12', '2026-10-14', '2026-10-16'].map(d => t(d, 'M'));
const chiusi = (extra = {}) => SETT.map(d => t(d, 'chiuso', extra[d] || {}));
const lordo = (l, T, ym = '2026-10') => C.calcolaMese(l, T, ym).lordo;

test.describe('24c.29 · conti', () => {
  test('D-215 · mensile, chiuso non pagato lun-dom con turni lun/mer/ven: 3 × 8 h tolte → 1.542,86; sabato e domenica senza turno 0', () => {
    expect(lordo(lavoro(), [...chiusi(), ...LMV])).toBe(1542.86);
    // senza turni sotto (periodi salvati con la 24c.24/24c.25, D-117): nessuna ora tolta
    expect(lordo(lavoro(), chiusi())).toBe(1800);
    // un turno «in aggiunta» (straordinario) il sabato non fa del sabato un giorno di lavoro (04 t72 LC-A): resta 1.542,86 + niente
    const conAgg = lordo(lavoro(), [...chiusi(), ...LMV, t('2026-10-17', 'S')]);
    expect(conAgg).toBe(1542.86);
  });
  test('D-215 · «Ore di una giornata» vuota: valgono oreMese ÷ giorni lavorativi del mese (R-TURNI-1), non le ore del turno', () => {
    const l = lavoro({ oreGiorno: '', oreMese: '168' });
    const h = Math.round(168 / C.giorniLavorativi('2026-10') * 100) / 100; // 168 ÷ 22 = 7,64 h
    expect(C.giorniLavorativi('2026-10')).toBe(22); expect(h).toBe(7.64);
    expect(lordo(l, [...chiusi(), ...LMV])).toBe(Math.round((1800 - 3 * h * 1800 / 168) * 100) / 100); // 1.554,43
    expect(lordo(l, [...chiusi(), ...LMV])).toBe(1554.43);
    // con turni più lunghi (10 h) il risultato non cambia: contano le ore di una giornata, non quelle del turno
    const lungo = LMV.map(x => Object.assign({}, x, { da: '07:00', a: '17:00' }));
    expect(lordo(lavoro(), [...chiusi(), ...lungo])).toBe(1542.86);
  });
  test('D-216 · a giornata, chiuso pagato: con il segno «avrei» (ferie sostituite) il martedì conta → 409,48; senza segno 307,11', () => {
    const g = lavoro({ paga: { tipo: 'giornaliera', importo: '102.37', divisore: 168 }, assPagate: { chiuso: true } });
    expect(lordo(g, [...chiusi({ '2026-10-13': { avrei: true } }), ...LMV])).toBe(409.48);
    expect(lordo(g, [...chiusi(), ...LMV])).toBe(307.11);
    // il segno su un giorno con il turno non conta due volte; a orario fisso il segno non cambia niente (vale l'orario settimanale)
    expect(lordo(g, [...chiusi({ '2026-10-12': { avrei: true }, '2026-10-13': { avrei: true } }), ...LMV])).toBe(409.48);
    const f = lavoro({ modo: 'fisso', paga: { tipo: 'giornaliera', importo: '98.63', divisore: 168 }, assPagate: { chiuso: true }, settimana: { 1: { da: '09:00', a: '17:00', pausa: '' } } });
    expect(lordo(f, chiusi({ '2026-10-13': { avrei: true } }))).toBe(lordo(f, chiusi()));
    // mensile non pagato: anche il giorno col segno toglie una giornata (4 × 8 h)
    expect(lordo(lavoro(), [...chiusi({ '2026-10-13': { avrei: true } }), ...LMV])).toBe(Math.round((1800 - 32 * 1800 / 168) * 100) / 100);
  });
  test('04 t72 LC-2b: chiuso pagato su una festa con turno e «Feste pagate» acceso → una giornata sola (settimana 511,85)', () => {
    const g = o => lavoro(Object.assign({ paga: { tipo: 'giornaliera', importo: '102.37', divisore: 168 }, assPagate: { chiuso: true }, festePagate: true }, o));
    const D = ['07', '08', '09', '10', '11'].map(x => '2026-12-' + x);
    const T = [...D.map(d => t(d, 'chiuso')), ...D.map(d => t(d, 'M'))];
    // nel mese c'è anche Natale (venerdì 25/12, senza turno): con «Feste pagate» vale 1 giornata in tutti i casi
    expect(lordo(g(), [], '2026-12')).toBe(204.74);                       // solo le due feste (8 e 25/12)
    expect(lordo(g(), T, '2026-12')).toBe(614.22);                        // 511,85 della settimana + Natale (prima della 24c.29: 716,59)
    expect(lordo(g({ assPagate: { chiuso: false } }), T, '2026-12')).toBe(204.74); // non pagato: 8/12 e Natale come oggi (R-FESTE-1)
    expect(lordo(g({ festePagate: false }), T, '2026-12')).toBe(511.85);
  });
  test('04 t72 R-TR-1: trattenute = somma trattenute ÷ somma lordi delle buste della stima, una cifra metà in su; netto ≥ lordo saltata', () => {
    const l = lavoro({ paga: { tipo: 'mensile', importo: '2000', divisore: 168 }, modo: 'fisso', settimana: { 1: { da: '09:00', a: '17:00', pausa: '' } } });
    const b = (mese, L, N) => ({ lid: 'L1', mese, lordo: L, netto: N });
    const X = B => { const r = C.trattenuteBuste(l, '2026-12', { turni: [], buste: B, oggi: '2026-11-30' }); return r && [r.perc, r.n]; };
    const TR1 = [b('2026-09', '2013.47', '1561.08'), b('2026-10', '1987.62', '1545.91'), b('2026-11', '2000.00', '1553.27')];
    expect(X(TR1)).toEqual([22.3, 3]);                                                                     // TR-1
    expect(X([b('2026-08', '2000.00', '1540.03'), ...TR1])).toEqual([22.3, 3]);                             // TR-2
    expect(X([b('2026-05', '2004.19', '1556.44'), b('2026-06', '3987.62', '2861.35'), ...TR1.slice(1)])).toEqual([22.3, 3]); // TR-3
    expect(X([b('2026-08', '2000.00', '1540.03'), ...TR1.slice(0, 2), b('2026-11', '2000.00', '1873.27')])).toEqual([22.6, 3]); // TR-4
    expect(X([b('2026-11', '2000.00', '1553.27')])).toEqual([22.3, 1]);                                     // TR-5
    expect(X([b('2025-09', '2000.00', '1553.27'), b('2025-11', '2000.00', '1553.27')])).toBeNull();        // TR-6
    expect(X([b('2026-10', '1987.62', '1545.91'), b('2026-11', '1553.27', '2000.00')])).toEqual([22.2, 1]); // TR-7
    expect(X([b('2026-09', '1000.00', '830.00'), b('2026-10', '2000.00', '1540.00')])).toEqual([23, 1]);    // TR-8
    expect(X([b('2026-10', '1700.00', '1360.00'), b('2026-11', '2000.00', '1540.00')])).toEqual([21.6, 2]); // TR-9 (la media semplice darebbe 21,5)
    expect(X([b('2026-11', '2000.00', '1555.00')])).toEqual([22.3, 1]);                                     // TR-10: 22,25 → 22,3
    expect(X([b('2026-10', '1900.00', '1490.00'), b('2026-11', '2100.00', '1610.00')])).toEqual([22.5, 2]); // TR-11
  });
});

async function telefono(browser, o = {}) {
  const d = await nuovoDispositivo(browser, Object.assign({ drive: new DriveFinto(), ora: '2026-11-30T10:00:00+01:00', telefono: true }, o.tema || o.w ? { contesto: Object.assign({}, o.tema ? { colorScheme: o.tema } : {}, o.w ? { viewport: { width: o.w, height: 800 } } : {}) } : {}));
  await accedi(d.page); await d.page.waitForFunction(() => window.Stip15 && Archivio.avviata); await dopoAvvio(d.page); return d;
}
async function conLavoro(page, giorniTurno = [], extra = {}) {
  await page.evaluate(([g, x]) => { const l = Stip15.nuovoLavoro('turni'); Object.assign(l, { id: 'lc', nome: 'Troupe Esempio', paga: { tipo: 'giornaliera', importo: '102.37', divisore: 168 }, dal: '2026-01-01', oreGiorno: '8' }, x);
    l.tipi.push({ id: 'NR', nome: 'Non pagata', sigla: 'NP', cat: 'nonretr', colore: '#868e96', da: '', a: '', pausa: '', ore: '' });
    D().lavori = { lc: l }; D().turni = {}; D().buste = {}; const m = l.tipi.find(y => y.cat === 'lavoro');
    for (const d of g) { const id = uid(); D().turni[id] = { id, lid: 'lc', data: d, tipo: m.id, da: '', a: '', pausa: '', ore: '', nota: '', updatedAt: 1 }; }
    changed(); tab = 'cal'; cur = '2026-10'; render(); }, [giorniTurno, extra]);
}
const metti = (page, d, cat) => page.evaluate(([d, cat]) => { const f = D().lavori.lc.tipi.find(y => y.cat === cat); const id = uid(); D().turni[id] = { id, lid: 'lc', data: d, tipo: f.id, da: '', a: '', pausa: '', ore: '', nota: '', updatedAt: 1 }; changed(); }, [d, cat]);
async function chiusoDalGiorno(page, dal, al) {
  await page.evaluate(d => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); apriGiorno(d); }, dal);
  await page.evaluate(() => document.querySelectorAll('#dayTurni details.cambia34').forEach(d => { d.open = true; })); /* 34: «Cambia questo giorno» */ await page.locator('#dayTurni [data-tuq="lc|chiuso"]').click(); await expect(page.locator('#tuPeriodo')).toBeVisible();
  await page.fill('#tuAl', al); await page.click('#tuSave');
}
const lordoLc = page => page.evaluate(() => StipCalc.calcolaMese(D().lavori.lc, Object.values(D().turni).filter(x => !x.deleted), '2026-10').lordo);
const apriLavoro = page => page.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); tab = 'pro'; render(); document.querySelector('[data-lav="lc"]').click(); });
const apriNetto = async page => { await apriLavoro(page); await page.locator('#lvModal summary', { hasText: 'Netto e contratto' }).click(); };

test.describe('24c.29 · lavoro chiuso nel calendario', () => {
  test('D-216 · «Sostituisci» sulle ferie del martedì: il chiuso ricorda il giorno (avrei) → 409,48; sull’«Assenza non pagata» no → 307,11', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await conLavoro(page, ['2026-10-12', '2026-10-14', '2026-10-16'], { assPagate: { chiuso: true } });
    await metti(page, '2026-10-13', 'ferie');
    await chiusoDalGiorno(page, '2026-10-12', '2026-10-18');
    await expect(page.locator('#dlgMsg')).toContainText('I turni di lavoro di quei giorni restano segnati.');
    await page.locator('#dlgBtns button', { hasText: 'Sostituisci' }).click(); await expect(page.locator('#tuModal')).toBeHidden();
    const segni = () => page.evaluate(() => Object.values(D().turni).filter(x => !x.deleted && x.tipo === 'chiuso' && x.avrei).map(x => x.data));
    expect(await segni(page)).toEqual(['2026-10-13']);
    expect(await lordoLc(page)).toBe(409.48);
    // rifare il chiuso sopra un chiuso col segno lo conserva
    await chiusoDalGiorno(page, '2026-10-13', '2026-10-13'); expect(await segni(page)).toEqual(['2026-10-13']); expect(await lordoLc(page)).toBe(409.48);
    // con l'assenza non pagata al posto delle ferie: niente segno, 307,11
    await conLavoro(page, ['2026-10-12', '2026-10-14', '2026-10-16'], { assPagate: { chiuso: true } });
    await metti(page, '2026-10-13', 'nonretr');
    await chiusoDalGiorno(page, '2026-10-12', '2026-10-18');
    await page.locator('#dlgBtns button', { hasText: 'Sostituisci' }).click(); await expect(page.locator('#tuModal')).toBeHidden();
    expect(await segni(page)).toEqual([]); expect(await lordoLc(page)).toBe(307.11);
    expect(errori).toEqual([]);
  });
  test('02 t72 §3.2: giorno aperto con «🚧 Lavoro chiuso · pagato» prima del turno; casella con puntino del turno; turno nuovo con frase grigia', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await conLavoro(page, ['2026-10-14'], { assPagate: { chiuso: false } });
    await chiusoDalGiorno(page, '2026-10-14', '2026-10-14');
    await page.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); document.body.classList.remove('noscroll'); tab = 'cal'; cur = '2026-10'; render(); });
    const cella = page.locator('#grid [data-day="2026-10-14"] .ev.tu');
    await expect(cella).toHaveCount(1); await expect(cella.locator('.tus')).toHaveText('Ch'); await expect(cella.locator('.tudot')).toHaveCount(1);
    await expect(cella.locator('.vh')).toHaveText('Troupe Esempio, Lavoro chiuso, turno 6–14');
    await expect(page.locator('#grid [data-day="2026-10-15"] .tudot')).toHaveCount(0);
    await page.evaluate(() => apriGiorno('2026-10-14'));
    await expect(page.locator('#dayTurni .tuv b')).toHaveText(['🚧 Lavoro chiuso · non pagato', '☀️ Mattina']);
    await expect(page.locator('#dayTurni .tuv').nth(1)).toContainText('Il turno resta segnato, ma quel giorno conta come «Lavoro chiuso».');
    await page.evaluate(() => { D().lavori.lc.assPagate = { chiuso: true }; changed(); document.querySelectorAll('.modal').forEach(m => m.hidden = true); apriGiorno('2026-10-14'); });
    await expect(page.locator('#dayTurni .tuv b').first()).toHaveText('🚧 Lavoro chiuso · pagato');
    // turno nuovo nel giorno chiuso: si può, con la frase grigia sotto «Dalle / Alle»; in un giorno normale no
    await page.evaluate(() => document.querySelectorAll('#dayTurni details.cambia34').forEach(d => { d.open = true; })); /* 34: «Cambia questo giorno» */ await page.locator('#dayTurni [data-tuq="lc|"]').click(); await expect(page.locator('#tuModal')).toBeVisible();
    await expect(page.locator('#tuChiusoNota')).toBeVisible();
    await expect(page.locator('#tuChiusoNota')).toHaveText('Questo giorno è in «Lavoro chiuso»: il turno resta segnato ma non conta come lavoro.');
    await page.locator('#tuTipi [data-tut="chiuso"]').click(); await expect(page.locator('#tuChiusoNota')).toBeHidden();
    await page.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); apriGiorno('2026-10-15'); });
    await page.evaluate(() => document.querySelectorAll('#dayTurni details.cambia34').forEach(d => { d.open = true; })); /* 34: «Cambia questo giorno» */ await page.locator('#dayTurni [data-tuq="lc|"]').click(); await expect(page.locator('#tuChiusoNota')).toBeHidden();
    expect(errori).toEqual([]);
  });
});

test.describe('24c.29 · trattenute nella pagina del lavoro (02 t72 §1)', () => {
  test('«Correggi» si apre vuoto con la cifra delle buste come esempio grigio; salvare vuoto non cambia niente; stati A, C, D', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await conLavoro(page, [], { modo: 'fisso', paga: { tipo: 'mensile', importo: '1612.43', divisore: 168 }, settimana: { 1: { da: '09:00', a: '17:00', pausa: '' } } });
    await page.evaluate(() => { for (const [m, n] of [['2026-08', '1301.37'], ['2026-09', '1298.84'], ['2026-10', '1305.12']])
      D().buste['lc|' + m] = { lid: 'lc', mese: m, lordo: '1612.43', netto: n, contribLav: '148.18', imponibilePrev: '1612.43', updatedAt: 1 }; changed(); });
    const stima = () => page.evaluate(() => JSON.stringify(StipCalc.stimaStipendio(D().lavori.lc, '2026-12', { turni: [], buste: Object.values(D().buste), oggi: '2026-11-30' })));
    const prima = await stima();
    const riga = page.locator('#lvTrattRiga'), nota = page.locator('#lvTrattNota'), b1 = page.locator('#lvTrattCorreggi'), b2 = page.locator('#lvTrattBuste');
    await apriNetto(page);
    await expect(riga).toHaveText('Trattenute dalle tue buste: circa 19,3% (ultime 3 buste).');
    await expect(nota).toHaveText('È la parte del lordo che non arriva sul conto: tasse e contributi.'); await expect(b1).toHaveText('Correggi');
    await b1.click();
    await expect(page.locator('#lvTratt')).toHaveValue(''); await expect(page.locator('#lvTratt')).toHaveAttribute('placeholder', '19,3');
    await expect(page.locator('#lvTratt')).toBeFocused(); await expect(page.locator('label[for="lvTratt"]')).toHaveText('Trattenute scritte da te (%)');
    await expect(page.locator('#lvTrattAiuto')).toHaveText('Scrivi un numero da 0 a 100, per esempio 22,5. Al posto del calcolo dalle buste.');
    await expect(b1).toHaveText('Annulla'); await expect(riga).toHaveText('Trattenute dalle tue buste: circa 19,3% (ultime 3 buste).');
    // salvare col campo vuoto = nessuna correzione
    await page.click('#lvSave'); await expect(page.locator('#lvModal')).toBeHidden();
    expect(await page.evaluate(() => D().lavori.lc.tratt)).toBe(''); expect(await stima()).toBe(prima);
    // «Annulla» chiude e svuota
    await apriNetto(page); await b1.click(); await page.fill('#lvTratt', '22,5'); await b1.click();
    await expect(page.locator('#lvTrattCampo')).toBeHidden(); await expect(b1).toHaveText('Correggi');
    await page.click('#lvSave'); expect(await page.evaluate(() => D().lavori.lc.tratt)).toBe('');
    // con la virgola: stato D con la frase delle buste
    await apriNetto(page); await b1.click(); await page.fill('#lvTratt', '22,5'); await page.click('#lvSave'); await expect(page.locator('#lvModal')).toBeHidden();
    expect(await page.evaluate(() => D().lavori.lc.tratt)).toBe('22,5');
    await apriNetto(page);
    await expect(riga).toHaveText('Trattenute scritte da te: 22,5%'); await expect(nota).toHaveText('Dalle buste risulterebbe circa 19,3%.');
    await expect(b1).toBeHidden(); await expect(b2).toHaveText('Usa le buste');
    // riaprire e salvare senza toccare niente tiene la cifra
    await page.click('#lvSave'); expect(await page.evaluate(() => D().lavori.lc.tratt)).toBe('22.5');
    expect(errori).toEqual([]);
  });
  test('senza buste: «Scrivi tu la cifra» (stato B) e, con la cifra salvata, «Togli la cifra» (D1)', async ({ browser }) => {
    const { page, errori } = await telefono(browser);
    await conLavoro(page, [], { modo: 'fisso', paga: { tipo: 'mensile', importo: '1612.43', divisore: 168 }, settimana: { 1: { da: '09:00', a: '17:00', pausa: '' } } });
    const riga = page.locator('#lvTrattRiga'), b1 = page.locator('#lvTrattCorreggi'), b2 = page.locator('#lvTrattBuste');
    await apriNetto(page);
    await expect(riga).toHaveText('Nessuna busta caricata: la stima usa le regole generali.'); await expect(page.locator('#lvTrattNota')).toBeHidden();
    await expect(b1).toHaveText('Scrivi tu la cifra'); await b1.click(); await expect(page.locator('#lvTratt')).toHaveAttribute('placeholder', '');
    await page.fill('#lvTratt', '18.7'); await page.click('#lvSave'); await expect(page.locator('#lvModal')).toBeHidden();
    await apriNetto(page); await expect(riga).toHaveText('Trattenute scritte da te: 18,7%'); await expect(page.locator('#lvTrattNota')).toBeHidden();
    await expect(b2).toHaveText('Togli la cifra'); expect((await b2.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await b2.click(); await expect(riga).toHaveText('Nessuna busta caricata: la stima usa le regole generali.');
    await page.click('#lvSave'); expect(await page.evaluate(() => D().lavori.lc.tratt)).toBe('');
    expect(errori).toEqual([]);
  });
});

// contrasto WCAG tra due colori calcolati dal navigatore (anche color-mix): si leggono disegnandoli su una tela
const colori = (loc) => loc.evaluate(e => { const x = document.createElement('canvas').getContext('2d'), rgb = c => { x.clearRect(0, 0, 1, 1); x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3); };
  const s = getComputedStyle(e); return { fg: rgb(s.color), bg: rgb(s.backgroundColor), peso: s.fontWeight }; });
const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrasto = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

test.describe('24c.29 · barra in basso (02 t74, §24)', () => {
  // 32 (R1 §2.2 di 02): barra scura e sospesa; la voce attiva è bianca (scuro: --ink) sulla pastiglia bianca al 14% sopra il fondo della barra
  for (const tema of ['dark', 'light']) test(`voce attiva nel tema ${tema === 'dark' ? 'scuro' : 'chiaro'}: contrasto ≥ 4,5:1 sulla pastiglia, grassetto 750 (le altre 650); ombra della barra sospesa`, async ({ browser }) => {
    const { page, errori } = await telefono(browser, { tema });
    for (const tb of ['cal', 'rie', 'pro']) {
      await page.locator(`nav.tabs button[data-tab="${tb}"]`).click(); await page.waitForTimeout(200);
      const on = page.locator(`nav.tabs button[data-tab="${tb}"]`), c = await colori(on);
      // il fondo vero sotto la voce: la pastiglia (nav.tabs::before, trasparente) disegnata sopra il fondo della barra
      c.bg = await page.locator('nav.tabs').evaluate(e => { const x = document.createElement('canvas').getContext('2d'); x.fillStyle = getComputedStyle(e).backgroundColor; x.fillRect(0, 0, 1, 1); x.fillStyle = getComputedStyle(e, '::before').backgroundColor; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3); });
      expect(contrasto(c.fg, c.bg)).toBeGreaterThanOrEqual(4.5); expect(c.peso).toBe('750');
      expect(c.bg).not.toEqual((await colori(page.locator('nav.tabs'))).bg); // pastiglia, diversa dalla barra
      const off = await colori(page.locator('nav.tabs button:not(.on)').first()); expect(off.peso).toBe('650');
      expect(contrasto(off.fg, (await colori(page.locator('nav.tabs'))).bg)).toBeGreaterThanOrEqual(4.5);
      if (tema === 'dark') expect(c.fg).toEqual(await page.evaluate(() => { const x = document.createElement('canvas').getContext('2d'); x.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim(); x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3); }));
    }
    const ombra = await page.locator('nav.tabs').evaluate(e => getComputedStyle(e).boxShadow);
    expect(ombra).toContain('0px 8px 24px'); expect(ombra).not.toContain('inset');
    expect(errori).toEqual([]);
  });
  for (const w of [900, 1280]) test(`a ${w} px la barra sospesa resta in basso, larga 366 px e centrata, con tre voci uguali`, async ({ browser }) => {
    const { page, errori } = await telefono(browser, { w });
    const nav = await page.locator('nav.tabs').boundingBox(); expect(Math.round(nav.width)).toBe(366); expect(Math.round(nav.y + nav.height)).toBe(788);
    expect(Math.abs(nav.x - (w - nav.x - nav.width))).toBeLessThan(2); // centrata
    const bb = []; for (let i = 0; i < 3; i++) bb.push(await page.locator('nav.tabs button').nth(i).boundingBox());
    for (const x of bb) expect(Math.abs(x.width - bb[0].width)).toBeLessThan(1);
    expect(errori).toEqual([]);
  });
  test('a 390 px le voci occupano tutta la barra sospesa (366 − 12 px di margine dentro); le tre icone hanno lo stesso ingombro (3–21 nel viewBox)', async ({ browser }) => {
    const { page, errori } = await telefono(browser, { w: 390 });
    const bb = []; for (let i = 0; i < 3; i++) bb.push(await page.locator('nav.tabs button').nth(i).boundingBox());
    expect(Math.round(bb[2].x + bb[2].width - bb[0].x)).toBe(354);
    const ing = await page.locator('nav.tabs svg').evaluateAll(L => L.map(s => { const g = s.getBBox(); return [g.x, g.x + g.width, g.y + g.height].map(v => Math.round(v * 10) / 10); }));
    expect(ing).toEqual([[3, 21, 21], [3, 21, 21], [3, 21, 21]]);
    expect(errori).toEqual([]);
  });
});

test.describe('24c.29 · informativa (03 t74)', () => {
  test('righe del TFR, del lavoro chiuso, degli scontrini e di «Rileggi le buste»; versione 24c.29', async ({ browser }) => {
    const { page } = await telefono(browser);
    const p = await page.evaluate(async () => (await (await fetch('privacy.html')).text()));
    expect(p).toContain('<i>Aggiornata il 14 dicembre 2026 (versione 38)</i>');
    expect(p).toContain('<li>il TFR del mese (maturato oppure, se te lo pagano ogni mese, pagato nella busta) e quello maturato in totale, e la quota del mese versata al fondo pensione;</li>');
    expect(p).toContain('giorni di ferie, permesso, ore recuperate dalla banca ore, <b>malattia</b>, <b>infortunio</b>, <b>maternità</b>, congedo parentale, cassa integrazione o lavoro chiuso, l’app li conserva');
    expect(p).toContain('foto degli scontrini delle spese giornaliere (lette sul dispositivo e non conservate, vedi sotto)');
    expect(p).toContain('Con «Rileggi le buste» l’app scarica di nuovo dal tuo Google Drive i file delle buste che hai già caricato, li legge sul dispositivo e completa solo i dati che mancano; il file non viene salvato nell’app.');
    expect(p).not.toContain('versione 24c.25');
  });
});
