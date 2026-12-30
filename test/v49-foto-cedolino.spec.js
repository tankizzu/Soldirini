// 49 · lettura del cedolino della pensione dalla FOTO (richiesta di Ste del 17/12/2026; cause e piano in
// report/01-piano-foto-cedolino-pensione-2026-12-17.md, proposte di 07 in consegne/07-ricerca-730-e-cedolino-pensione-2026-12-17.md).
// SOLO DATI INVENTATI (D-089): nessun cedolino vero, nessun nome o importo reale.
// Parte 1: pezzi di testo con le posizioni costruiti qui (come li darebbe il lettore): vale anche su GitHub.
// Parte 2: cedolino finto disegnato, "fotografato" (storto, con ombra, sfocato) e letto col vero Tesseract (solo in locale).
const { test, expect } = require('./helpers/prova');
const { nuovoDispositivo } = require('./helpers/app');
const { serviTesseract, mancanti } = require('./helpers/tesseract');
const { fileDa } = require('./helpers/busta-finta');
const { disegnaCedolinoFinto, ATTESI_CEDOLINO } = require('./helpers/cedolino-finto');

// una riga: etichetta a sinistra (da x=60) e importo a destra (da x=1700); pendenza = tan dell'inclinazione della foto
const riga = (lab, val, y, pend = 0, x0 = 60) => { const out = []; let x = x0;
  for (const w of lab.split(' ')) { out.push({ t: w, x0: x, x1: x + w.length * 18, y0: y + x * pend, y1: y + 30 + x * pend, ocr: 1 }); /* 49.2: pezzi di una foto */ x += w.length * 18 + 14; }
  if (val) out.push({ t: val, x0: 1700, x1: 1850, y0: y + 1700 * pend, y1: y + 30 + 1700 * pend, ocr: 1 }); return out; };
const cedolino = ({ pend = 0, lorda = '1.480,32', etichette = {}, prima = '' } = {}) => {
  const E = Object.assign({ lorda: 'PENSIONE LORDA', irpef: 'TRATTENUTE IRPEF', reg: 'ADDIZIONALE REGIONALE', com: 'ADDIZIONALE COMUNALE', acc: 'ACCONTO ADDIZIONALE COMUNALE', netto: 'IMPORTO NETTO DEL PAGAMENTO' }, etichette);
  const p = prima ? prima + ' ' : '';
  return [...riga('CEDOLINO DELLA PENSIONE RATA DI MARZO 2026', '', 20, pend), ...riga(p + E.lorda, lorda, 100, pend), ...riga(p + E.irpef, '201,17', 160, pend),
    ...riga(p + E.reg, '18,40', 220, pend), ...riga(p + E.com, '6,90', 280, pend), ...riga(p + E.acc, '2,75', 340, pend), ...riga(p + E.netto, '1.251,10', 400, pend)];
};
const VOCI = { pensioneLorda: 1480.32, irpef: 201.17, addReg: 18.4, addComSaldo: 6.9, addComAcconto: 2.75, netto: 1251.1, mese: '2026-03' };
const leggi = (page, pezzi) => page.evaluate(p => Buste.analizzaCedolino(p), pezzi);

test.describe('49 · cedolino della pensione dalla foto (pezzi inventati)', () => {
  test('foto storta da -5° a +5°: le voci si trovano tutte (prima con 1,5° restavano vuote)', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { telefono: false });
    for (const g of [-5, -2.5, -1, 0, 1.5, 3, 5]) expect(await leggi(page, cedolino({ pend: Math.tan(g * Math.PI / 180) })), `${g}°`).toEqual(expect.objectContaining(VOCI));
    expect(errori).toEqual([]);
  });
  test('virgola dei centesimi letta come punto ("1.480.32") o al contrario ("1,480,32"): 1.480,32 (prima 1,48 €); "1.480" resta 1.480', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { telefono: false });
    expect((await leggi(page, cedolino({ lorda: '1.480.32' }))).pensioneLorda).toBe(1480.32);
    expect((await leggi(page, cedolino({ lorda: '1,480,32' }))).pensioneLorda).toBe(1480.32);
    expect((await leggi(page, cedolino({ lorda: '12.480.32' }))).pensioneLorda).toBe(12480.32);
    expect(await page.evaluate(() => BusteCalc.struttura([{ t: '1.480', x0: 0, x1: 50, y0: 0, y1: 10 }]).P[0].v)).toBe(1480);
    // lettere al posto delle cifre nell'importo
    expect((await leggi(page, cedolino({ lorda: '1.48O,32' }))).pensioneLorda).toBe(1480.32);
    // senza centesimi non vale: meglio vuoto che sbagliato
    expect((await leggi(page, cedolino({ lorda: '148032' }))).pensioneLorda).toBeNull();
  });
  test('etichette: codice o segno a inizio riga, lettere scambiate, parole lunghe con una lettera sbagliata, voci abbreviate', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { telefono: false });
    expect(await leggi(page, cedolino({ prima: '001' })), 'codice').toEqual(expect.objectContaining(VOCI));
    expect(await leggi(page, cedolino({ prima: '|' })), 'segno').toEqual(expect.objectContaining(VOCI));
    expect(await leggi(page, cedolino({ etichette: { lorda: 'PENSI0NE L0RDA', irpef: 'TRATTENUTE 1RPEF', reg: 'ADDIZIONALF REGI0NALE', com: 'ADOIZIONALE COMUNALE', acc: 'ACCONTO ADDIZIONALE C0MUNALE', netto: 'IMPORTO NETT0 DEL PAGAMENTO' } })), 'lettere').toEqual(expect.objectContaining(VOCI));
    expect(await leggi(page, cedolino({ etichette: { irpef: 'RITENUTE IRPEF', reg: 'ADD.LE REG.LE', com: 'ADD.LE COM.LE', acc: 'ACC. ADD.LE COM.LE', netto: 'NETTO A PAGARE' } })), 'abbreviate').toEqual(expect.objectContaining(VOCI));
    expect((await leggi(page, cedolino({ etichette: { irpef: 'IRPEF' } }))).irpef).toBe(201.17);
    // 84.1: punteggiatura delle abbreviazioni letta male dalla foto
    expect(await leggi(page, cedolino({ etichette: { reg: 'ADD,LE REG;LE', com: 'ADD.LECOM.LE', acc: 'ACC. ADD,LE COM,LE' } })), 'punteggiatura').toEqual(expect.objectContaining(VOCI));
  });
  test('84.1 · importo letto dalla foto con poca sicurezza: vuoto, mai sbagliato; senza sicurezza (PDF) vale come prima', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { telefono: false });
    const con = c => cedolino().map(p => /^\d/.test(p.t) ? Object.assign({}, p, { c }) : p);
    expect(await leggi(page, con(95)), 'sicura').toEqual(expect.objectContaining(VOCI));
    const r = await leggi(page, con(73)); for (const k of ['pensioneLorda', 'irpef', 'addReg', 'addComSaldo', 'addComAcconto', 'netto']) expect(r[k], k).toBeNull();
    expect((await leggi(page, cedolino().map(p => p.t === '1.480,32' ? Object.assign({}, p, { t: '480,32', c: 79 }) : p))).pensioneLorda).toBeNull();
  });
  test('le voci di prima restano al loro posto: IRPEF degli anni precedenti è un conguaglio, non l\'IRPEF del mese', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { telefono: false });
    const r = await leggi(page, [...cedolino(), ...riga('IRPEF ANNI PRECEDENTI', '40,00', 460), ...riga('CONGUAGLIO IRPEF A DEBITO', '12,00', 520), ...riga('QUATTORDICESIMA', '336,00', 580)]);
    expect(r.irpef).toBe(201.17);
    expect(r.conguagliDebito).toBe(52);
    expect(r.crediti).toEqual([{ tipo: '14', descr: 'Quattordicesima', importo: 336 }]);
    // 04 F1: righe del 730, dei conguagli e dei rimborsi PRIMA dell'IRPEF del mese non la prendono (casi di 04)
    for (const [lab, conguaglio] of [['IRPEF 730 A DEBITO', 55], ['TRATTENUTA IRPEF 730 A DEBITO', 55], ['IRPEF CONGUAGLIO ANNO 2025', null], ['IRPEF RIMBORSO 730', null]]) {
      const q = await leggi(page, [...riga(lab, '55,00', 60), ...cedolino({ etichette: { irpef: 'RITENUTE IRPEF' } })]);
      expect([q.irpef, q.conguagliDebito], lab).toEqual([201.17, conguaglio]);
    }
    // 04 N1 non si applica: le addizionali del cedolino sono sempre «a debito del pensionato anno <anno prima>» e vanno lette
    const n = await leggi(page, [...cedolino({ etichette: { reg: 'ADDIZIONALE IRPEF REGIONALE A DEBITO DEL PENSIONATO ANNO 2025' } })]);
    expect(n.addReg, 'N1').toBe(18.4);
  });
  test('la finestra del cedolino consiglia il PDF di MyINPS e una foto dritta', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { telefono: false });
    await expect(page.locator('#cdConsiglio')).toHaveText('Si legge meglio il PDF che scarichi da MyINPS (Cedolino della pensione). Se usi una foto: foglio intero, dritto e con buona luce.');
  });
});

test.describe('49 · cedolino finto fotografato e letto con Tesseract (solo in locale)', () => {
  // [nome, opzioni, tutte le voci giuste?]. Con la foto piccola e sfocata le cifre si perdono: le voci restano vuote, mai sbagliate.
  const CASI = [['pulita', {}, true], ['codici e voci abbreviate', { codici: true, abbrev: true }, true], ['foto dritta', { foto: { scala: 0.7 } }, true],
    ['storta 2°', { foto: { ruota: 2 } }, true], ['storta -3°', { foto: { ruota: -3, scala: 0.75 } }, true], ['storta 4°', { foto: { ruota: 4 } }, true],
    ['con ombra', { foto: { ombra: 0.55 } }, true], ['storta -6° con ombra', { foto: { ruota: -6, ombra: 0.6 } }, true],
    ['ombra forte, abbreviate', { abbrev: true, foto: { ombra: 0.75, ruota: 2.5 } }, true],
    ['tutto insieme', { codici: true, abbrev: true, foto: { ruota: 1.5, ombra: 0.45, scala: 0.6, sfoca: 0.7 } }, true],
    ['piccola e sfocata', { foto: { scala: 0.55, sfoca: 0.8 } }, false],
    // 84.1: con questa foto la 84 leggeva 480,32 invece di 1.480,32 (la prima cifra persa, letta con poca sicurezza)
    ['molto sfocata, storta e con ombra', { foto: { ruota: -6, ombra: 0.6, sfoca: 0.9 } }, false], ['tutto insieme e molto sfocata', { codici: true, abbrev: true, foto: { ruota: 1.5, ombra: 0.45, scala: 0.6, sfoca: 0.9 } }, false]];
  test('foto storte, con ombra e sfocate: voci giuste, e mai un valore sbagliato', async ({ browser }) => {
    const manca = mancanti();
    test.skip(manca.length > 0, 'pacchetti di Tesseract non scaricati (vedi test/LEGGIMI.md): ' + manca.join(', '));
    test.setTimeout(300000);
    const { ctx, page, errori } = await nuovoDispositivo(browser, { telefono: false }); await serviTesseract(ctx);
    for (const [nome, opz, tutte] of CASI) {
      const { r, letto } = await page.evaluate(async ([a, b, opz]) => { eval(a); eval(b); const pezzi = await Buste.testoBusta(fileDa(disegnaCedolinoFinto(opz), opz.foto ? 'c.jpg' : 'c.png'), null, true);
        // 84.1 (00): il testo letto riga per riga, con la sicurezza di Tesseract, compare nel log solo se la prova fallisce (server)
        const righe = {}; for (const p of pezzi) (righe[Math.round(p.y0 / 30)] = righe[Math.round(p.y0 / 30)] || []).push(p);
        const letto = Object.keys(righe).sort((x, y) => x - y).map(k => righe[k].sort((x, y) => x.x0 - y.x0).map(p => `${p.t}(${p.c ?? ''})`).join(' ')).join(' | ');
        return { r: Buste.analizzaCedolino(pezzi), letto }; },
        [disegnaCedolinoFinto.toString(), fileDa.toString(), opz]);
      if (tutte) expect(r, `${nome} · testo letto: ${letto}`).toEqual(expect.objectContaining(ATTESI_CEDOLINO));
      else for (const k of Object.keys(ATTESI_CEDOLINO)) if (r[k] != null) expect(r[k], `${nome} ${k} · testo letto: ${letto}`).toBe(ATTESI_CEDOLINO[k]);
    }
    expect(errori).toEqual([]);
  });
});
