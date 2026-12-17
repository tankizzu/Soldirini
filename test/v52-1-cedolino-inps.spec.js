// 52.1 · cedolino della pensione INPS nella forma 2026 (PDF «OpenPDF» di MyINPS). Segnalazione di Ste del 17/12/2026: due cedolini
// veri (uno di dicembre con la tredicesima, uno di un mese normale) letti male: lordo e netto vuoti, mese mancante, a dicembre
// l'IRPEF del mese presa da «IRPEF NETTA TREDICESIMA». Forma in consegne/00-formato-cedolino-pensione-inps-2026.md.
// SOLO DATI INVENTATI (D-089).
const { test, expect } = require('./helpers/prova');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { DriveFinto, nuovoDispositivo, accedi } = require('./helpers/app');
const { SITO } = require('./helpers/google-finto');
const { sitoDaCommit } = require('./helpers/versione');
const { pezziDi, pdfGenerica } = require('./helpers/buste-generiche');
const { cedolinoInps, ATTESI_INPS } = require('./helpers/cedolino-inps');
const BASE_52 = '03e15a9';
const ORA = '2026-12-03T10:00:00+01:00';
const carica = dir => { const ctx = { window: {} }; for (const f of ['numeri.js', 'pencalc.js', 'bustecalc.js']) vm.runInNewContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx); return ctx.window; };

// cedolini nella forma di prima (guide INPS, già nelle prove 45, 49 e 49.2): devono dare le stesse voci della 52
const RIGHE_VECCHIE = [
  [['CEDOLINO DELLA PENSIONE RATA DI MARZO 2026'], ['PAGAMENTO CON VALUTA 2 MARZO 2026'], ['PENSIONE LORDA', '1.480,32'], ['IMPORTO LORDO DEL PAGAMENTO', '1.480,32'], ['TRATTENUTE IRPEF', '201,17'],
    ['ADDIZIONALE REGIONALE', '18,40'], ['ADDIZIONALE COMUNALE', '6,90'], ['ACCONTO ADDIZIONALE COMUNALE', '2,75'], ['IMPORTO NETTO DEL PAGAMENTO', '1.251,10']],
  [['INPS - Rata di luglio 2026'], ['Pensione lorda', '1.450,00'], ['Somma aggiuntiva - c.d. quattordicesima l. n. 127/2007', '655,00'], ['Importo lordo del pagamento', '2.105,00'],
    ['Trattenute IRPEF', '195,00'], ['Addizionale IRPEF regionale a debito del pensionato anno 2025', '22,00'], ['Addizionale IRPEF comunale a debito del pensionato anno 2025', '8,50'],
    ['Contributo associativo', '12,00'], ['Importo netto del pagamento', '1.867,50']],
  [['RATA DI DICEMBRE 2026'], ['PENSIONE LORDA', '1.300,00'], ['TREDICESIMA', '1.300,00'], ['IMPORTO AGGIUNTIVO', '154,94'], ['TRATTENUTE IRPEF', '410,00'], ['CONGUAGLIO IRPEF A DEBITO', '35,00'],
    ['CONGUAGLIO A CREDITO IRPEF', '20,00'], ['CESSIONE DEL QUINTO', '90,00'], ['TRATTENUTA MENSILE RECUPERO', '15,00'], ['NETTO A PAGARE', '2.224,94']],
  [['MESE DI GENNAIO 2027'], ['ADD.LE REG.LE', '18,40'], ['ADD.LE COM.LE', '6,90'], ['RITENUTE IRPEF', '201,17'], ['IRPEF ANNI PRECEDENTI', '44,00'], ['TOTALE NETTO', '1.000,00'], ['IMPORTO 999,00']],
];
const pezziRighe = righe => pezziDi(righe.map(([t, v], i) => v ? [[t, 40, 60 + i * 32], [v, 1150, 60 + i * 32, true]] : [[t, 40, 60 + i * 32]]).flat());

test.describe('52.1 · cedolino della pensione INPS 2026', () => {
  test('regole: dicembre e mese normale letti per intero; la 52 li leggeva male; i cedolini di prima restano uguali', async () => {
    const prima = sitoDaCommit(BASE_52, 'SOLDIRINI_52');
    test.skip(!prima.sito, prima.motivo);
    const V = carica(prima.sito), N = carica(SITO);
    for (const [nome, dic] of [['dicembre', true], ['novembre', false]]) {
      const p = pezziDi(cedolinoInps({ dicembre: dic }));
      const r = N.BusteCalc.analizzaCedolino(p);
      expect(r, nome).toEqual(ATTESI_INPS[nome]);
      // i conti tornano: nessun avviso K-1 (lordo + 13ª − trattenute = netto)
      expect(N.PenCalc.controlliCedolino(r).filter(x => x.k === 'K-1'), nome).toEqual([]);
      // la 52: lordo e netto vuoti, mese mancante
      const v = V.BusteCalc.analizzaCedolino(p);
      expect([v.pensioneLorda, v.netto, v.mese], nome).toEqual([null, null, null]);
    }
    // a dicembre l'IRPEF del mese non è più quella della tredicesima: 237,50 del mese + 300,00 della 13ª = IRPEF del pagamento
    expect(V.BusteCalc.analizzaCedolino(pezziDi(cedolinoInps({ dicembre: true }))).irpef).toBe(300);
    for (const righe of RIGHE_VECCHIE) { const p = pezziRighe(righe);
      expect(N.BusteCalc.analizzaCedolino(p), righe[0][0]).toEqual(V.BusteCalc.analizzaCedolino(p)); }
  });

  for (const [nome, dic] of [['dicembre', true], ['novembre', false]]) {
    test(`PDF di ${nome} dalla finestra del cedolino: voci giuste, nessun avviso, niente dati personali salvati`, async ({ browser }) => {
      const drive = new DriveFinto();
      const { page, errori } = await nuovoDispositivo(browser, { ora: ORA, drive });
      await accedi(page);
      await page.evaluate(() => { D().pensione = D().pensione || {}; D().pensione.profilo = { lordoMese: '1500', dal: '2020-01', annoNascita: '1956', anniContributi: '30', prima: 'dipendente', updatedAt: Date.now() }; changed(); render(); });
      await page.addScriptTag({ url: 'lib/pdf-lib.min.js' }); await page.evaluate(a => { eval('window.pdfGenerica=' + a); }, pdfGenerica.toString());
      const b64 = await page.evaluate(async b => { const f = await pdfGenerica(b); const a = new Uint8Array(await f.arrayBuffer()); let s = ''; for (const x of a) s += String.fromCharCode(x); return btoa(s); }, cedolinoInps({ dicembre: dic }));
      await page.evaluate(() => Pensione.apriCedolino(cur, false));
      await page.setInputFiles('#cdFile', { name: 'cedolino-inps.pdf', mimeType: 'application/pdf', buffer: Buffer.from(b64, 'base64') });
      await expect(page.locator('#cdStep2')).toBeVisible({ timeout: 20000 });
      const A = ATTESI_INPS[nome];
      await expect(page.locator('#cdMese')).toHaveValue(A.mese);
      for (const k of ['pensioneLorda', 'irpef', 'addReg', 'addComSaldo', 'addComAcconto', 'altreTrattenute', 'netto'])
        await expect(page.locator('#cd-' + k), k).toHaveValue(A[k] == null ? '' : String(A[k]));
      await expect(page.locator('#cdCrediti select')).toHaveCount(A.crediti.length);
      if (dic) await expect(page.locator('#cdCrediti select')).toHaveValue('13');
      await expect(page.locator('#cdModal .cdmsg p')).toHaveCount(0); // tutto torna, nessun avviso
      await page.click('#cdSave');
      await expect.poll(() => page.evaluate(m => D().cedolini[m]?.netto, A.mese)).toBe(String(A.netto));
      const c = await page.evaluate(m => D().cedolini[m], A.mese);
      expect(JSON.stringify(c)).not.toMatch(/ROSSI|BANCA|IT\*|Certificato|ISCRIZIONE|00000000|Beneficiario/i);
      expect(errori).toEqual([]);
    });
  }
});
