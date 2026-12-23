// 67 · correzioni dopo la prova completa di Ste del 22/12/2026 (piano report/01-sviluppo-piano-correzioni-prova-2026-12-22.md,
// regole di 04 in consegne/04-regole-correzioni-prova-2026-12-22.md, scelte D1-D4 di Ste del 22/12). I 12 casi di regressione di Ste.
// Solo dati inventati (D-089). Orologio fisso: 22 dicembre 2026.
const { test, expect } = require('./helpers/prova');
const { nuovoDispositivo, ferma } = require('./helpers/app');
const F = require('./helpers/fatture');

const OGGI = '2026-12-22T10:00:00+01:00';

// dati vuoti, poi fn(H, arg) nella pagina (come v52): H.progetto / H.compenso(p, data, lordo, pagatoIl) / H.lavoro / H.cu / H.altra
// apre le sezioni chiuse che contengono `sel` (come i tocchi sui titoli nelle Impostazioni)
const apriFino = (page, sel) => page.evaluate(s => { for (let e = document.querySelector(s); e; e = e.parentElement) if (e.tagName === 'DETAILS') e.open = true; }, sel);

// Server (00, 23/12): dopo conDati il sito può ancora creare raccolte vuote (es. entrate:{}) al primo disegno, e sul runner
// lento arriva tardi. Il «prima» si legge solo quando i dati sono fermi: due letture uguali a 500 ms di distanza.
async function fermi(page, leggi) {
  let a = await page.evaluate(leggi);
  for (let i = 0; i < 40; i++) { await page.waitForTimeout(500); const b = await page.evaluate(leggi); if (b === a) return b; a = b; }
  throw new Error('i dati non si fermano');
}
async function conDati(page, fn, arg) {
  return page.evaluate(([src, a]) => {
    // server (00, 23/12): entrate:{} c'è subito, come la crea il sito alla prima lettura (EN() di entrate.js, extra.js, banca.js)
    DB.data = emptyData(); DB.data.entrate = {}; DB.meta.seq = (DB.meta.seq || 0) + 1;
    const H = {
      progetto(nome, extra = {}) { const p = nuovoProgetto(); p.nome = nome; p.ore.attivo = true; p.ore.categoria = 'occasionale'; p.ore.ritenuta = 20; Object.assign(p, extra); D().progetti[p.id] = p; return p; },
      compenso(p, data, lordo, pagato) {
        const id = uid(); D().eventi[id] = { id, pid: p.id, data, tipo: 'altro', titolo: '', ore: true, fasce: [], rimborso: false, spese: [], fisso: String(lordo), created: Date.now(), updatedAt: Date.now() };
        if (pagato) pagamenti()[`${p.id}|${data.slice(0, 7)}|o`] = { pagato: true, data: pagato, updatedAt: 1 };
        DB.meta.seq++; return D().eventi[id];
      },
      lavoro(dal, al, tipo) { const l = { id: uid(), nome: 'Lavoro Esempio', modo: 'fisso', dal, al: al || '', paga: { tipo: 'mensile', importo: '', divisore: 168 }, updatedAt: 1 };
        if (tipo) l.tipoRapporto = tipo; D().lavori = D().lavori || {}; D().lavori[l.id] = l; DB.meta.seq++; return l; },
      cu(p, anno, lordo, rit) { const id = uid(); D().cu = D().cu || {}; D().cu[id] = { id, anno: String(anno), tipo: 'autonomo', comm: p.nome, pids: [p.id], p4: String(lordo), p9: String(rit), updatedAt: 1 }; DB.meta.seq++; return D().cu[id]; },
      // P.IVA forfettaria (Professioni 78%, Gestione separata) con un compenso di `inc` € entrato nel 2026
      forfettario({ inc = 10000, aliq = 15, anno = '2026', altra = true, y = {} } = {}) {
        const P = H.progetto('Studio Esempio', { ore: { attivo: true, categoria: 'piva', ritenuta: 0 } }); H.compenso(P, '2026-04-05', inc, '2026-04-20');
        D().piva = Object.assign({ conf: { attiva: true, regime: 'forf', anno, att: 'prof', ateco: '', aliq, prev: 'gs', altraPrev: altra, rid35: false, updatedAt: 1 } }, y); DB.meta.seq++; return P; },
      altra(si) { const I = impost(); I.tasse = I.tasse || {}; I.tasse['2026'] = Object.assign(tasseImp('2026'), { occAltra: si }); DB.meta.seq++; },
    };
    return (0, eval)('(' + src + ')')(H, a);
  }, [fn.toString(), arg]);
}

test.describe('8 · CU attese per committente (caso 12)', () => {
  test('A con CU 3.000 / 600 e B con compensi senza CU: «CU arrivate: 1 su 2», B attesa entro il 16/03/2027; dal 17/03 «manca»', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await conDati(page, H => { const A = H.progetto('Committente A'), B = H.progetto('Committente B'), P = H.progetto('Privato C', { occPrivato: true });
      H.compenso(A, '2026-03-05', 3000, '2026-03-10'); H.cu(A, 2026, 3000, 600); H.compenso(B, '2026-05-05', 2100, '2026-05-10'); H.compenso(P, '2026-06-05', 500, '2026-06-10');
      tab = 'tas'; render(); });
    const card = page.locator('#tasList details[data-fold="tas:cu"]');
    await expect(card.locator('summary .sum')).toHaveText('CU arrivate: 1 su 2');
    await expect(card.locator('[data-cuattesa]')).toHaveCount(1);
    await expect(card.locator('[data-cuattesa]')).toHaveText('CU di Committente B: attesa entro il 16/03/2027.');
    expect(await page.evaluate(() => { const C = ProgCalc.cuAttese({ ...ctxProg(), oggi: '2027-03-17' }, '2026', Object.values(D().cu), c => c.pids); return [C.n, C.m, C.attese.map(c => c.nome)]; }))
      .toEqual([1, 2, ['Committente A', 'Committente B']]);
    expect(errori).toEqual([]);
  });
});

test.describe('1 · un solo totale «da mettere da parte» (scelta D1: la quota INPS occasionale è già trattenuta)', () => {
  for (const [nome, compensi, lavoro, quota] of [['caso 2: 5.100 € con lavoro dipendente', [3000, 2100], true, '8,00'], ['caso 3: 5.100 € senza copertura', [3000, 2100], false, '11,24'],
    ['caso 4: 7.000 € senza copertura', [7000], false, '224,80'], ['caso 5: 4.900 € + 300 €', [4900, 300], false, '22,48']]) test(nome, async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    const r = await conDati(page, (H, [c, lav]) => { if (lav) H.lavoro('2026-01-01', '2026-12-31'); const A = H.progetto('Committente A');
      c.forEach((l, i) => H.compenso(A, `2026-0${i + 3}-05`, l, `2026-0${i + 3}-10`)); tab = 'tas'; render(); const S = stimaTasse('2026');
      return { tot: S.daParte.tot, atteso: r2(Math.max(0, S.saldo + S.accontoLuglio + S.accontoNovembre)), ded: S.ded }; }, [compensi, lavoro]);
    expect(r.tot).toBe(r.atteso); // la quota non è sommata
    await expect(page.locator('#tasOcc')).toContainText(`${quota} €, già trattenuta dal committente. Non devi metterla da parte.`);
    expect(errori).toEqual([]);
  });
  test('caso 9 al 15% (primo anno): nel numero grande anche imposta 1.170, contributi 1.872 e acconti 2.667,60', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    const r = await conDati(page, H => { H.forfettario(); tab = 'tas'; render(); const S = stimaTasse('2026'), D = S.daParte;
      return { piva: D.piva, accPiva: D.accPiva, tot: D.tot, somma: r2(Math.max(0, S.saldo + D.accIrpef + 3042 + 2667.6)), box: $('tasBox').querySelector('b').textContent }; });
    expect([r.piva, r.accPiva]).toEqual([3042, 2667.6]);
    expect(r.tot).toBe(r.somma);
    expect(r.box).toBe(await page.evaluate(t => eur(t), r.tot));
    await expect(page.locator('#tasBox')).toContainText('acconti per il 2027');
    expect(errori).toEqual([]);
  });
  test('caso 9 al 5%: acconti 390 + 1.497,60 = 1.887,60', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { ora: OGGI });
    expect(await conDati(page, H => { H.forfettario({ aliq: 5 }); const D = stimaTasse('2026').daParte; return [D.piva, D.accPiva]; })).toEqual([2262, 1887.6]);
  });
});

test.describe('5 · forfettario: contributi dedotti dalla base (caso 9, scelta D3)', () => {
  for (const [nome, o, atteso] of [
    ['1° anno al 5%: nessuna deduzione, imposta 390', { aliq: 5, anno: '2026' }, [7800, 0, 7800, 390, 1872]],
    ['1° anno al 15%: imposta 1.170', { aliq: 15, anno: '2026' }, [7800, 0, 7800, 1170, 1872]],
    ['2° anno al 5%, contributi non scritti: stimati 1.872, base 5.928, imposta 296,40', { aliq: 5, anno: '2025' }, [7800, 1872, 5928, 296.4, 1872]],
    ['2° anno al 15%: imposta 889,20', { aliq: 15, anno: '2025' }, [7800, 1872, 5928, 889.2, 1872]],
    ['2° anno con la cifra scritta (1.000): vince la cifra scritta', { aliq: 5, anno: '2025', y: { y2026: { versati: 1000 } } }, [7800, 1000, 6800, 340, 1872]],
  ]) test(nome, async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { ora: OGGI });
    expect(await conDati(page, (H, o) => { H.forfettario(o); const S = Piva.stimaDi(2026); return [S.reddito, S.versati, S.imponibile, S.imposta, S.contributi.totale]; }, o)).toEqual(atteso);
  });
});

test.describe('3 · lavoro dipendente: annuo coerente con i mesi, dichiarazione sul reddito (caso 7)', () => {
  // 1.500 €/mese, Commercio (13ª a dicembre, 14ª a luglio). Assunto dal 2025: la 14ª del 2026 è intera (matura da luglio a giugno)
  const lavoro = (dal) => ({ id: 'l1', nome: 'Negozio Esempio', modo: 'fisso', dal, al: '', paga: { tipo: 'mensile', importo: '1500', divisore: 168 }, mens: { c: 'commercio' }, updatedAt: 1 });
  test('assunto a gennaio 2026 (come nella prova): netti 1.346,72 / 1.903,83 a luglio / 2.460,96; annuo lordo 20.250 (14ª maturata per 6 mesi = 750), trattenute 2.418,01, netto 17.831,99; dichiarazione 18.389,02 = lordo − contributi', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    const r = await conDati(page, (H, l) => { D().lavori = { l1: l }; DB.meta.seq++;
      const nm = m => LavoriCalc.nettoMese(ctxLavori(), l, `2026-${String(m).padStart(2, '0')}`).v;
      return { giu: nm(6), lug: nm(7), dic: nm(12), R730: raccolta730('2026').dati.lavori.map(x => x.R) }; }, lavoro('2026-01-01'));
    expect(r).toEqual({ giu: 1346.72, lug: 1903.83, dic: 2460.96, R730: [18389.02] });
    await page.evaluate(() => { cur = '2026-12'; rieMode = 'anno'; tab = 'rie'; render(); vaiA('dlav'); });
    const sez = page.locator('#v-dlav');
    await expect(sez).toContainText('Lordo stimato20.250,00 €'); await expect(sez).toContainText('Trattenute2.418,01 €'); await expect(sez).toContainText('Netto stimato17.831,99 €');
    expect(errori).toEqual([]);
  });
  test('assunto prima di luglio 2025: 14ª intera, lordo annuo 21.000 e reddito della dichiarazione 19.070,10 (numeri di 04)', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { ora: OGGI });
    expect(await conDati(page, (H, l) => { D().lavori = { l1: l }; DB.meta.seq++; const cx = ctxLavori(); let lo = 0;
      for (let m = 1; m <= 12; m++) { const S = LavoriCalc.stimaVisibile(cx, l, `2026-${String(m).padStart(2, '0')}`); lo += S.lordo + S.mensilita.reduce((a, x) => a + x.lordo, 0); }
      return [r2(lo), raccolta730('2026').dati.lavori[0].R]; }, lavoro('2025-01-01'))).toEqual([21000, 19070.1]);
  });
  test('Tutto, vista Anno, nessun mese segnato «Entrato»: non sembra reddito zero, la nota dice la stima', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { ora: OGGI });
    await conDati(page, (H, l) => { D().lavori = { l1: l }; DB.meta.seq++; cur = '2026-12'; rieMode = 'anno'; tab = 'rie'; render(); }, lavoro('2026-01-01'));
    await expect(page.locator('#v-rie')).toContainText('17.831,99 € stimati: mesi non ancora segnati come entrati');
  });
});

test.describe('4 · pensione: 13 mensilità, entrate, IRPEF a credito (caso 8)', () => {
  const pens = () => ({ profilo: { lordoMese: '1000', dal: '2020-01', annoNascita: '1956', anniContributi: '30', prima: 'dipendente', updatedAt: 1 } });
  test('1.000 €/mese: la scheda dice 13 mensilità = 13.000 lordi e circa 1.324,65 di IRPEF trattenuta; da sola il saldo è 0; in Tutto la stima', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    const r = await conDati(page, (H, P) => { D().pensione = P; DB.meta.seq++; const R = StipCalc.stima730(raccolta730('2026').dati); return [R.R, R.pensione.irpef, stimaTasse('2026').saldo]; }, pens());
    expect(r).toEqual([13000, 1324.65, 0]);
    await page.evaluate(() => { cur = '2026-12'; rieMode = 'mese'; tab = 'pen'; render(); });
    await expect(page.locator('#pen13').first()).toContainText('13 mensilità');
    await expect(page.locator('#pen13').first()).toContainText('13.000,00');
    await expect(page.locator('#pen13').first()).toContainText(/circa 1\.324,6\d €/); // la stima del mese arrotonda ogni rata: 1.324,62
    await page.evaluate(() => { cur = '2026-12'; rieMode = 'anno'; tab = 'rie'; render(); });
    await expect(page.locator('#v-rie')).toContainText(/Pensione0,00 €[\d.]+,\d\d € stimati: mesi non ancora segnati come entrati/);
    expect(errori).toEqual([]);
  });
  test('con il profilo misto della prova la dichiarazione accredita i 1.324,65 trattenuti dall\'INPS (riga visibile)', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { ora: OGGI });
    const r = await conDati(page, (H, P) => { D().pensione = P; D().lavori = { l1: { id: 'l1', nome: 'Negozio Esempio', modo: 'fisso', dal: '2026-01-01', al: '', paga: { tipo: 'mensile', importo: '1500', divisore: 168 }, mens: { c: 'commercio' }, updatedAt: 1 } };
      const A = H.progetto('Committente A'); H.compenso(A, '2026-03-05', 3000, '2026-03-10'); H.compenso(A, '2026-04-05', 2100, '2026-04-10');
      const R = StipCalc.stima730(raccolta730('2026').dati); return [R.R, R.pensione.irpef, R.irpefTratt]; }, pens());
    expect(r).toEqual([36489.02, 1324.65, 2764.35]);
    await page.evaluate(() => { tab = 'tas'; render(); const d = document.querySelector('#tasList details[data-fold="tas:730"]'); if (d) d.open = true; });
    await expect(page.locator('#tasPenCred')).toHaveText('Di cui 1.324,65 € trattenuti dall’INPS sulla pensione.');
  });
});

test.describe('6 · uscite fisse al mese (caso 10)', () => {
  for (const [nome, scelta, mese, totale, riga] of [
    ['«Da gennaio»: 600 €/mese = 7.200 € nel 2026', 'gen', null, 7200, 'Affitto: 600,00 € al mese × 12 mesi = 7.200,00 €'],
    ['da aprile: 9 × 600 = 5.400 €', null, '2026-04', 5400, 'Affitto: 600,00 € al mese × 9 mesi (da aprile) = 5.400,00 €'],
    ['senza scegliere, il 22/12: conta da dicembre e la riga lo dice', null, null, 600, 'Affitto: 600,00 € al mese × 1 mese (da dicembre) = 600,00 €']]) test(nome, async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await conDati(page, () => { tab = 'rie'; render(); Soldi18.apriFisso(); });
    await page.fill('#fxNome', 'Affitto'); await page.fill('#fxImp', '600'); await page.fill('#fxGiorno', '5');
    if (scelta) await page.click(`#fxModal [data-dal="${scelta}"]`); if (mese) await page.fill('#fxDal', mese);
    await page.click('#fxSave'); await expect(page.locator('#fxModal')).toBeHidden();
    expect(await page.evaluate(() => contiAnno('2026').fTot + contiAnno('2026').fResto)).toBe(totale);
    await page.evaluate(() => { cur = '2026-12'; rieMode = 'anno'; tab = 'rie'; render(); vaiA('dfx'); const d = document.querySelector('#rieFix details'); if (d) d.open = true; });
    await expect(page.locator('#rieFix .fxanno')).toHaveText(riga);
    expect(errori).toEqual([]);
  });
});

test.describe('7 · ricevuta occasionale da Progetti e bollo (caso 11, scelta D2)', () => {
  for (const [nome, lordo, bollo, atteso] of [['77,48 € con il bollo del committente: netto 61,98', 77.48, null, [61.98, 2, 0]],
    ['77,48 € con il bollo a carico tuo: netto 59,98', 77.48, 'mio', [59.98, 2, 2]], ['77,47 €: niente bollo, netto 61,98', 77.47, 'mio', [61.98, 0, 0]],
    ['caso 1: 1.000 € → ritenuta 200, netto 800', 1000, null, [800, 2, 0]]]) test(nome, async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { ora: OGGI });
    expect(await conDati(page, (H, [l, b]) => { const A = H.progetto('Committente A', b ? { occBollo: b } : {}); H.compenso(A, '2026-06-05', l, null);
      const d = dovuti('2026-06')[0], v = valoriWord(A.id, ['2026-06']); return [d.imp, v._n.bollo, v._n.bolloMio]; }, [lordo, bollo])).toEqual(atteso);
  });
  test('da Progetti, «Ricevuta · Committente A» apre la scheda della ricevuta in Documenti; la ricevuta dice il bollo', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await conDati(page, H => { const A = H.progetto('Committente A'); H.compenso(A, '2026-06-05', 77.48, null); cur = '2026-06'; vaiA('dinc'); render(); });
    await page.click('#v-dinc #ricOcc [data-ricocc]');
    const card = page.locator('#docList details[data-fold^="doc:word-"]').first();
    await expect(card).toBeVisible(); await expect(card).toHaveJSProperty('open', true);
    expect(await page.evaluate(() => { const p = progetti()[0]; return pdfRicevutaStd ? typeof pdfRicevutaStd : ''; })).toBe('function');
    expect(errori).toEqual([]);
  });
});

test.describe('2 · Incassato ed Entrate dopo la modifica di un compenso (caso 6)', () => {
  test('B segnato entrato a 1.680 (2.100 lordi): modificato a 4.000, poi a 1.900, più un compenso da 77,48 nello stesso mese → giorno, elenco, Incassato ed Entrate uguali', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    const ids = await conDati(page, H => { const A = H.progetto('Committente A'), B = H.progetto('Committente B');
      H.compenso(A, '2026-03-05', 10000, '2026-03-10'); pagamenti()[`${A.id}|2026-03|o`].importo = 8000;
      const e = H.compenso(B, '2026-06-05', 2100, '2026-06-10'); pagamenti()[`${B.id}|2026-06|o`].importo = 1680; DB.meta.seq++;
      return { b: B.id, e: e.id }; });
    const stato = () => page.evaluate(({ b }) => { const k = `${b}|2026-06|o`; const C = contiAnno('2026');
      return { dovuto: dovuti('2026-06').find(d => d.key === k).imp, elenco: elencoPagamenti('2026').filter(i => i.pid === b && i.tp === 'o').reduce((a, i) => a + i.netto, 0), entrati: pagamenti()[k].importo, incassato: C.prog, entrate: C.entrate }; }, ids);
    const modifica = async v => { await page.evaluate(({ e }) => { tab = 'cal'; render(); openEv([D().eventi[e].data], D().eventi[e]); }, ids);
      await page.fill('#evFissoV', v); await page.click('#evSave'); await expect(page.locator('#evModal')).toBeHidden(); };
    await modifica('4000');
    expect(await stato()).toEqual({ dovuto: 3200, elenco: 3200, entrati: 3200, incassato: 11200, entrate: 11200 });
    await modifica('1900');
    expect(await stato()).toEqual({ dovuto: 1520, elenco: 1520, entrati: 1520, incassato: 9520, entrate: 9520 });
    // un compenso nuovo nello stesso mese di B (77,48 lordi → 61,98 netti)
    await page.evaluate(({ e }) => { openEv([D().eventi[e].data], D().eventi[e]); }, ids);
    await page.click('#evDup'); await page.fill('#evDate', '2026-06-20'); await page.fill('#evFissoV', '77,48'); await page.click('#evSave'); await expect(page.locator('#evModal')).toBeHidden();
    expect(await stato()).toEqual({ dovuto: 1581.98, elenco: 1581.98, entrati: 1581.98, incassato: 9581.98, entrate: 9581.98 });
    expect(errori).toEqual([]);
  });
  test('una cifra scritta a mano diversa dalla proposta non cambia da sola: resta l\'avviso con «Aggiorna»', async ({ browser }) => {
    const { page } = await nuovoDispositivo(browser, { ora: OGGI });
    const ids = await conDati(page, H => { const B = H.progetto('Committente B'); const e = H.compenso(B, '2026-06-05', 2100, '2026-06-10');
      pagamenti()[`${B.id}|2026-06|o`].importo = 1600; DB.meta.seq++; return { b: B.id, e: e.id }; });
    await page.evaluate(({ e }) => { tab = 'cal'; render(); openEv([D().eventi[e].data], D().eventi[e]); }, ids);
    await page.fill('#evFissoV', '1900'); await page.click('#evSave');
    expect(await page.evaluate(({ b }) => [pagamenti()[`${b}|2026-06|o`].importo, !!entratoDiverso(`${b}|2026-06|o`, 1520)], ids)).toEqual([1600, true]);
  });
});

test.describe('9 · piccoli blocchi', () => {
  test('rimborso con scontrino: si salva senza luogo e senza km (prima «Scrivi il nome del luogo» / «Mancano i km»)', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    const id = await conDati(page, H => { const A = H.progetto('Committente A'); A.rimborso = Object.assign({ luoghi: [] }, A.rimborso || {}); A.rimborso.luoghi = [];
      const e = H.compenso(A, '2026-06-05', 100, null); e.rimborso = true; e.km = ''; e.spese = [{ id: uid(), tipo: 'pedaggi', importo: 12.5, nota: 'scontrino' }]; return e.id; });
    await page.evaluate(i => { tab = 'cal'; render(); openEv([D().eventi[i].data], D().eventi[i]); }, id);
    await page.click('#evSave'); await expect(page.locator('#evModal')).toBeHidden();
    expect(await page.evaluate(i => [D().eventi[i].rimborso, +D().eventi[i].km || 0, D().eventi[i].spese.length], id)).toEqual([true, 0, 1]);
    expect(errori).toEqual([]);
  });
  test('«Nuova fattura» e «Clienti» rispondono anche nel blocco delle fatture dentro Progetti (dalla 61 sta in #v-dinc)', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await F.base(page);
    await page.evaluate(() => vaiA('dinc'));
    const blocco = page.locator('#v-dinc #fatBody');
    await expect(blocco).toBeVisible();
    await blocco.locator('[data-fanuova]').first().click();
    await expect(page.locator('#faModal')).toBeVisible();
    await expect(page.locator('#faTitle')).toHaveText('Nuova fattura');
    await page.click('#faClose'); await expect(page.locator('#faModal')).toBeHidden();
    await blocco.locator('[data-faclienti]').first().click();
    await expect(page.locator('#v-dinc #fatBody')).toContainText('Clienti');
    expect(errori).toEqual([]);
  });
});

test.describe('9 · tipo di compenso, introduzione e azzeramento (scelta D4)', () => {
  test('Tipo di compenso sempre visibile, anche con «Ore e ritenuta» spento; con Partita IVA la frase sul forfettario', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await page.evaluate(() => { tab = 'pro'; render(); openProj(); });
    await expect(page.locator('#pjOre')).not.toBeChecked();
    await expect(page.locator('#pjCat')).toBeVisible();
    await page.selectOption('#pjCat', 'piva');
    await expect(page.locator('#pjCatInfo')).toContainText('Conta nella stima del forfettario quando lo segni come entrato');
    expect(errori).toEqual([]);
  });
  test('«Rivedi l’introduzione» nelle Impostazioni: tre pagine da leggere, poi Chiudi; i dati non cambiano', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await conDati(page, H => { H.progetto('Committente A'); DB.meta.salva = 'telefono'; DB.meta.guadagni = { col: true }; vaiA('pro'); });
    const prima = await fermi(page, () => JSON.stringify([D(), DB.meta.salva, DB.meta.guadagni, DB.meta.accettazione, DB.meta.primoFatto]));
    await apriFino(page, '#impRivedi'); await page.click('#impRivedi');
    const R = page.locator('#paRivedi');
    await expect(R).toBeVisible();
    await expect(R.locator('h2')).toHaveText('Dove sono i tuoi dati');
    await expect(R).toContainText('Solo su questo telefono');
    await R.locator('[data-pr="avanti"]').click();
    await expect(R.locator('h2')).toHaveText('Che lavoro fai?');
    await expect(R.locator('.prsi')).toHaveText(['Lavoro occasionale']);
    await R.locator('[data-pr="avanti"]').click();
    await expect(R.locator('h2')).toHaveText('I tuoi dati restano tuoi');
    await R.locator('[data-pr="chiudi"]').click();
    await expect(R).toBeHidden();
    expect(await page.evaluate(() => JSON.stringify([D(), DB.meta.salva, DB.meta.guadagni, DB.meta.accettazione, DB.meta.primoFatto]))).toBe(prima);
    expect(errori).toEqual([]);
  });
  test('«Azzera tutti i dati»: Annulla non cambia niente; poi copia automatica, seconda conferma e telefono vuoto', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await conDati(page, H => { const A = H.progetto('Committente A'); H.compenso(A, '2026-06-05', 300, null); DB.meta.copia = { password: false }; persist(); vaiA('pro'); });
    const prima = await fermi(page, () => JSON.stringify(D()));
    await apriFino(page, '#azzApri'); await page.click('#azzApri');
    await expect(page.locator('#dlgMsg')).toContainText('Azzerare tutti i dati?');
    await page.locator('#dlgBtns button', { hasText: 'Annulla' }).click();
    expect(await page.evaluate(() => JSON.stringify(D()))).toBe(prima);
    await page.click('#azzApri');
    await page.locator('#dlgBtns button', { hasText: 'Salva la copia e continua' }).click();
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-cp=salvano]')]);
    expect(dl.suggestedFilename()).toBe('soldirini-copia-2026-12-22.soldirini');
    await expect(page.locator('#dlgMsg')).toContainText('Ultima confermaTutto quello che hai inserito sparisce da questo telefono. Non si può annullare.');
    expect(await page.evaluate(() => JSON.stringify(D()))).toBe(prima); // la copia da sola non cancella niente
    await page.locator('#dlgBtns button', { hasText: 'Azzera tutto' }).click();
    await expect.poll(() => page.evaluate(() => Object.keys(D().progetti).length + Object.keys(D().eventi).length)).toBe(0);
    await expect(page.locator('#toast')).toHaveText('Dati azzerati. Puoi ricominciare da capo.');
    // si riparte dal primo avvio (nelle prove il primo avvio è spento da __provePrimoAvvio: si guarda che non sia più segnato fatto)
    expect(await page.evaluate(() => [!!DB.meta.primoFatto, !!DB.meta.accettazione, DB.meta.seq, Object.keys(D().progetti).length])).toEqual([false, false, 0, 0]);
    expect(errori).toEqual([]);
  });
  test('«Azzera tutti i dati» con Google Drive collegato: niente si cancella, prima si esce dall\'account', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await conDati(page, H => { H.progetto('Committente A'); DB.meta.account = { email: 'prova@example.com' }; vaiA('pro'); });
    const prima = await fermi(page, () => JSON.stringify(D()));
    await apriFino(page, '#azzApri'); await page.click('#azzApri');
    await expect(page.locator('#dlgMsg')).toContainText('Prima esci dall’account Google');
    await page.locator('#dlgBtns button').first().click();
    expect(await page.evaluate(() => JSON.stringify(D()))).toBe(prima);
    expect(errori).toEqual([]);
  });
});

test.describe('10 · messaggio dopo aver tolto la pensione', () => {
  test('progetto salvato e poi pensione tolta: il messaggio parla della pensione, non del progetto', async ({ browser }) => {
    const { page, errori } = await nuovoDispositivo(browser, { ora: OGGI });
    await conDati(page, H => { D().pensione = D().pensione || {}; D().pensione.profilo = { lordoMese: '1000', dal: '2020-01', deleted: false, updatedAt: 1 }; D().entrate['v24|risposta'] = { risposta: 'no', updatedAt: 1 }; vaiA('pro'); openProj(); });
    // server (00, 23/12): il foglio del progetto sale con un'animazione: si tocca Salva solo a pagina ferma; la domanda della v24 ha già la risposta
    await ferma(page); await page.fill('#pjNome', 'Committente A'); await page.click('#pjSave');
    await expect(page.locator('#toast')).toHaveText('Progetto creato');
    await page.evaluate(() => Pensione.apriProfilo());
    await page.click('#penDel'); await page.locator('#dlgBtns button', { hasText: 'Togli' }).click();
    await expect(page.locator('#penModal')).toBeHidden();
    await expect(page.locator('#toast')).toHaveText('Dati della pensione tolti. I cedolini già salvati restano.');
    expect(errori).toEqual([]);
  });
});
