// 52 · prestazioni occasionali oltre i 5.000 € (piano consegne/01-piano-occasionali-oltre-5000.md; ricerca di 07 O1-O9 con gli
// esempi E1-E6; revisioni di 04 e 02). Contatore per cassa, quota INPS 1/3 a carico del prestatore (33,72% o 24%), bollo, committente
// privato, CU nel contatore, deduzione nel 730 (rigo E21), ricevuta, avvisi, domanda dell'anno e riquadro in Tasse.
// Solo dati inventati (D-089). Orologio fisso: 17 dicembre 2026 (E5 usa un anno dopo).
const { test, expect } = require('./helpers/prova');
const { nuovoDispositivo } = require('./helpers/app');

const OGGI = '2026-12-17T10:00:00+01:00';
let page, errori;
test.beforeAll(async ({ browser }) => { ({ page, errori } = await nuovoDispositivo(browser, { telefono: false, ora: OGGI })); });

// dati vuoti, poi fn(H, arg) nella pagina. H.progetto / H.compenso(p, data, lordo, pagatoIl) / H.lavoro(dal, al, tipo)
async function conDati(fn, arg) {
  return page.evaluate(([src, a]) => {
    DB.data = emptyData(); DB.meta.seq = (DB.meta.seq || 0) + 1;
    const H = {
      progetto(nome, extra = {}) { const p = nuovoProgetto(); p.nome = nome; p.ore.attivo = true; p.ore.categoria = 'occasionale'; p.ore.ritenuta = 20; Object.assign(p, extra); D().progetti[p.id] = p; return p; },
      compenso(p, data, lordo, pagato) {
        const id = uid(); D().eventi[id] = { id, pid: p.id, data, tipo: 'altro', titolo: '', ore: true, fasce: [], rimborso: false, spese: [], fisso: String(lordo), created: Date.now(), updatedAt: Date.now() };
        if (pagato) pagamenti()[`${p.id}|${data.slice(0, 7)}|o`] = { pagato: true, data: pagato, updatedAt: 1 };
        DB.meta.seq++; return D().eventi[id];
      },
      lavoro(dal, al, tipo) { const l = { id: uid(), nome: 'Lavoro Esempio ' + tipo, modo: 'fisso', dal, al: al || '', paga: { tipo: 'mensile', importo: '', divisore: 168 }, updatedAt: 1 };
        if (tipo) l.tipoRapporto = tipo; D().lavori = D().lavori || {}; D().lavori[l.id] = l; DB.meta.seq++; return l; },
      // E1/E2: 10/03 2.000 (A), 15/07 2.500 (A), 20/11 1.500 (B)
      e1(extraB) { const A = H.progetto('Committente A'), B = H.progetto('Committente B', extraB);
        H.compenso(A, '2026-03-05', 2000, '2026-03-10'); H.compenso(A, '2026-07-05', 2500, '2026-07-15'); H.compenso(B, '2026-11-05', 1500, '2026-11-20'); return { A, B }; },
      altra(si) { const I = impost(); I.tasse = I.tasse || {}; I.tasse['2026'] = Object.assign(tasseImp('2026'), { occAltra: si }); DB.meta.seq++; },
    };
    return (0, eval)('(' + src + ')')(H, a);
  }, [fn.toString(), arg]);
}

test.describe('casi di test di Ste (17/12, Priorità 1): base = max(0, min(compenso, prima + compenso − 5000))', () => {
  // [compensi, altra copertura] → [eccedenza, contributi totali, quota prestatore, quota committente] dell'anno
  const CASI = [
    ['1.000 €', [1000], false, [0, 0, 0, 0]],
    ['5.100 € con altra copertura (24%)', [3000, 2100], true, [100, 24, 8, 16]],
    ['5.100 € senza (33,72%)', [3000, 2100], false, [100, 33.72, 11.24, 22.48]],
    ['7.000 € senza (33,72%)', [7000], false, [2000, 674.4, 224.8, 449.6]],
    ['4.800 € incassati + 700 € con altra copertura (24%)', [4800, 700], true, [500, 120, 40, 80]],
  ];
  for (const [nome, compensi, altra, atteso] of CASI) test(nome, async () => {
    const r = await conDati((H, [c, al]) => { const A = H.progetto('Committente A');
      c.forEach((l, i) => H.compenso(A, `2026-0${i + 3}-05`, l, `2026-0${i + 3}-10`)); H.altra(al);
      const M = occAnno('2026'); return [M.oltre, M.tot, M.tua, M.comm]; }, [compensi, altra]);
    expect(r).toEqual(atteso);
  });
  test('altra copertura dedotta da un lavoro dipendente segnato: 5.100 € → 24%, quota 8,00', async () => {
    const r = await conDati(H => { H.lavoro('2026-01-01', '2026-12-31'); const A = H.progetto('A');
      H.compenso(A, '2026-03-05', 3000, '2026-03-10'); H.compenso(A, '2026-04-05', 2100, '2026-04-10'); const M = occAnno('2026'); return [M.tot, M.tua]; });
    expect(r).toEqual([24, 8]);
  });
  test('Da non rompere: ritenuta 20% (1.000 → 200 e 800), somma tra committenti 3.000 + 2.100, aliquote per anno in pencalc', async () => {
    const r = await conDati(H => { const A = H.progetto('A'), B = H.progetto('B');
      H.compenso(A, '2026-03-05', 1000, '2026-03-10'); const d1 = dovuti('2026-03')[0].imp;
      H.compenso(A, '2026-04-05', 2000, '2026-04-10'); H.compenso(B, '2026-05-05', 2100, '2026-05-10');
      const V = PenCalc.valori(2026).occ; return [d1, soglieAnno('2026').find(s => s.id === 'occ5').usato, V.aliq, V.aliqRidotta, V.soglia]; });
    expect(r).toEqual([800, 5100, 33.72, 24, 5000]);
  });
});

test.describe('calcoli (E1-E6 di 07)', () => {
  test('E1: con un’altra previdenza 24%: oltre 1.000, quota 80,00, committente 160,00, netto dell’app 1.200,00; col bollo tuo 1.198,00 (D2 di Ste del 22/12, prima 17/12 non ridotto)', async () => {
    const r = await conDati(H => { const { B } = H.e1(); H.altra(true); const q = PC().occPagamento(ctxProg(), B.id, '2026-11');
      const d = dovuti('2026-11').find(x => x.pid === B.id && x.t === 'o');
      B.occBollo = 'mio'; DB.meta.seq++; const d2 = dovuti('2026-11').find(x => x.pid === B.id && x.t === 'o');
      return [q.prima, q.oltre, q.aliq, q.tot, q.tua, q.comm, d.imp, d2.imp]; });
    expect(r).toEqual([4500, 1000, 24, 240, 80, 160, 1200, 1198]); // 67 (scelta D2 di Ste, 22/12): il bollo tuo scende dal netto
  });
  test('E2: senza altra copertura 33,72%: quota 112,40, committente 224,80, netto dell’app 1.200,00; superata il 20/11, 80% il 15/07', async () => {
    const r = await conDati(H => { const { B } = H.e1(); const q = PC().occPagamento(ctxProg(), B.id, '2026-11'); const M = occAnno('2026');
      const i = elencoPagamenti('2026').find(x => x.pid === B.id);
      return [q.aliq, q.tua, q.comm, dovuti('2026-11')[0].imp, M.superata.data, M.a80.data, M.tua, i.inps, i.netto]; });
    expect(r).toEqual([33.72, 112.4, 224.8, 1200, '2026-11-20', '2026-07-15', 112.4, 112.4, 1200]);
  });
  test('E3: 3.000 + 1.200 non supera: niente quota, netto 960,00, solo l’80%', async () => {
    const r = await conDati(H => { const A = H.progetto('A'), B = H.progetto('B');
      H.compenso(A, '2026-03-05', 3000, '2026-03-10'); H.compenso(B, '2026-11-05', 1200, '2026-11-20');
      const q = PC().occPagamento(ctxProg(), B.id, '2026-11'), M = occAnno('2026'); return [q.oltre, q.tua, dovuti('2026-11')[0].imp, !!M.a80, M.superata]; });
    expect(r).toEqual([0, 0, 960, true, null]);
  });
  test('E4: dopo il superamento tutto il compenso è oltre: 168,60 / 56,20 / 112,40, netto dell’app 400,00', async () => {
    const r = await conDati(H => { const A = H.progetto('A'), B = H.progetto('B');
      H.compenso(A, '2026-03-05', 6000, '2026-03-10'); H.compenso(B, '2026-11-05', 500, '2026-11-20');
      const q = PC().occPagamento(ctxProg(), B.id, '2026-11'); return [q.oltre, q.tot, q.tua, q.comm, dovuti('2026-11')[0].imp]; });
    expect(r).toEqual([500, 168.6, 56.2, 112.4, 400]);
  });
  test('E5: lavoro di dicembre pagato a gennaio 2027 conta nella soglia 2027 (anche nella ricevuta)', async () => {
    const r = await conDati(H => { const A = H.progetto('A'), B = H.progetto('B'); B.docTpl = { kind: 'pdf', inpsPct: 0 };
      H.compenso(A, '2026-03-05', 4900, '2026-03-10'); H.compenso(B, '2026-12-05', 800); pagamenti()[`${B.id}|2026-12|o`] = { prevista: '2027-01', updatedAt: 1 };
      const q = PC().occPagamento(ctxProg(), B.id, '2026-12'), n = valoriWord(B.id, ['2026-12'])._n;
      return [PC().meseFiscale(ctxProg(), B.id, '2026-12', 'o'), q.prima, q.oltre, occAnno('2026').cumulo, occAnno('2027').cumulo, n.inps, n.netto]; });
    expect(r).toEqual(['2027-01', 0, 0, 4900, 800, 0, 640]);
  });
  test('E6: 730 con sole occasionali: deduzione 112,40 nel rigo E21, rimborso 1.093,79 (senza: 1.067,94)', async () => {
    const r = await page.evaluate(() => { const S = d => StipCalc.stima730({ y: 2026, lavori: [], pensione: null, progetti: { R: 6000, rit: 1200, ded: d }, add: { reg: null, com: null } });
      const a = S(112.4), b = S(0); return [a.imponibile, a.lorda, a.detrazioni.c5, a.netta, a.risultato, a.oneri.inps, b.lorda, b.risultato]; });
    expect(r).toEqual([5887.6, 1354.15, 1247.94, 106.21, -1093.79, 112.4, 1380, -1067.94]);
  });
  test('E6 dalla pagina: la stima delle tasse toglie la quota dal reddito ma non dalla detrazione', async () => {
    const r = await conDati(H => { H.e1(); const T = tasseImp('2026'); T.add = '0'; impost().tasse = { 2026: T }; const S = stimaTasse('2026'); return [S.imp, S.ded, S.irpL, S.detr, S.irp]; });
    expect(r).toEqual([6000, 112.4, 1354.15, 1247.94, 106.21]);
  });
});

test.describe('aliquota, privato, CU, bollo (04 Q2, Q3; 07 O6, O8)', () => {
  test('24% nei mesi con un lavoro dipendente segnato: finito a marzo, il compenso di novembre è al 33,72%', async () => {
    const r = await conDati(H => { H.lavoro('2026-01-01', '2026-03-31'); const { B } = H.e1(); const X = ctxProg();
      const L = H.lavoro('2026-01-01', '', 'cococo'); const nov = PC().occPagamento(X, B.id, '2026-11').aliq; delete D().lavori[L.id]; DB.meta.seq++;
      const C = H.progetto('C'); H.compenso(C, '2026-02-05', 200, '2026-02-20');
      return [nov, PC().occPagamento(ctxProg(), C.id, '2026-02').cop, PC().occCoperto(ctxProg(), '2026-11')]; });
    expect(r).toEqual([33.72, 'lavoro', '']);
  });
  test('04 F1: uno stage nel mese del pagamento non copre (tirocinio senza previdenza): 33,72%, quota 112,40', async () => {
    const r = await conDati(H => { H.lavoro('2026-01-01', '2026-12-31', 'stag'); const { B } = H.e1(); const q = PC().occPagamento(ctxProg(), B.id, '2026-11');
      return [q.aliq, q.cop, q.tua]; });
    expect(r).toEqual([33.72, '', 112.4]);
  });
  test('Riepilogo, vista Anno (Ste 17/12): il netto non cambia, accanto la stima della quota INPS oltre i 5.000 €', async () => {
    const r = await conDati(H => { H.e1(); cur = '2026-12'; rieMode = 'anno'; tab = 'rie'; render();
      const c = [...document.querySelectorAll('.occsti')].map(x => x.textContent); return [c.length, c[0] || '', aggrega('2026').tot.netto]; });
    expect(r[0]).toBe(1); expect(r[1]).toContain('Contributi INPS stimati sulle prestazioni occasionali'); expect(r[1]).toContain('112,40 €');
    expect(r[1]).toContain('La trattiene il committente: qui non è tolta.'); expect(r[2]).toBe(4800);
  });
  test('Tasse (Ste 17/12): la quota INPS a parte nel «Da mettere da parte»; nome «franchigia contributiva INPS»', async () => {
    const r = await conDati(H => { H.e1(); cur = '2026-12'; vaiA('tas'); return [$('tasOcc') ? $('tasOcc').textContent : '', soglieAnno('2026').find(s => s.id === 'occ5').nome]; });
    expect(r[0]).toBe('Quota INPS delle prestazioni occasionali: 112,40 €, già trattenuta dal committente. Non devi metterla da parte.'); // 67 (D1 di Ste, 22/12)
    expect(r[1]).toBe('Prestazioni occasionali · franchigia contributiva INPS');
  });
  test('committente privato: ritenuta 0, nessuna quota INPS, il compenso conta nella soglia', async () => {
    const r = await conDati(H => { const { B } = H.e1({ occPrivato: true }); const q = PC().occPagamento(ctxProg(), B.id, '2026-11'), M = occAnno('2026');
      const n = (B.docTpl = { kind: 'pdf', inpsPct: 11.24 }, valoriWord(B.id, ['2026-11'])._n);
      return [q.oltre, q.tua, M.tua, M.cumulo, dovuti('2026-11')[0].imp, n.rit, n.inps, n.priv]; });
    expect(r).toEqual([1000, 0, 0, 6000, 1500, 0, 0, true]);
  });
  test('O8: la CU occasionale (causale M) di un committente non nell’app conta all’inizio del contatore e nella soglia', async () => {
    const r = await conDati(H => { const B = H.progetto('B'); H.compenso(B, '2026-11-05', 1500, '2026-11-20');
      D().cu = { c1: { id: 'c1', tipo: 'autonomo', anno: 2026, comm: 'Associazione Esempio', causale: 'M', pids: [], p4: 4500, p8: '', p9: 900 } }; DB.meta.seq++;
      const q = PC().occPagamento(ctxProg(), B.id, '2026-11'), s = soglieAnno('2026').find(x => x.id === 'occ5');
      return [q.prima, q.oltre, q.tua, s.usato, s.daCU]; });
    expect(r).toEqual([4500, 1000, 112.4, 6000, 4500]);
  });
  test('bollo: non conta né per la soglia né per la ritenuta; sotto 77,47 € non c’è', async () => {
    const r = await conDati(H => { const A = H.progetto('A', { occBollo: 'mio' }); H.compenso(A, '2026-03-05', 70, '2026-03-10'); H.compenso(A, '2026-04-05', 100, '2026-04-10');
      const X = ctxProg(), a = PC().occPagamento(X, A.id, '2026-03'), b = PC().occPagamento(X, A.id, '2026-04');
      return [a.bollo, b.bollo, b.bolloMio, b.prima, dovuti('2026-04')[0].imp]; });
    expect(r).toEqual([0, 2, 2, 70, 78]); // 67 (D2): bollo tuo nel netto
  });
});

test.describe('ricevuta Word/PDF (O1-O3, O6)', () => {
  test('quota dal contatore per cassa senza % nel modello; la % a mano vince; bollo tuo dal netto', async () => {
    const r = await conDati(H => { const { B } = H.e1({ occBollo: 'mio' }); B.docTpl = { kind: 'pdf', inpsPct: 0 };
      const a = valoriWord(B.id, ['2026-11']); B.docTpl.inpsPct = 8; const b = valoriWord(B.id, ['2026-11'])._n;
      return [a._n.inps, a._n.pctCalc, a._n.bolloMio, a.netto, a.inps, a.bollo, b.inps, b.pctMano, b.netto]; });
    expect(r).toEqual([112.4, 11.24, 2, '1085,60', '112,40', '2,00', 80, 8, 1118]);
  });
  test('riepilogo della ricevuta: righe INPS e bollo, avviso 11,68% e % diversa (testi di 02)', async () => {
    const h = await conDati(H => { const { B } = H.e1({ occBollo: 'mio' }); B.docTpl = { kind: 'pdf', inpsPct: 11.68 }; const a = righeOccWord(valoriWord(B.id, ['2026-11'])._n);
      B.docTpl.inpsPct = 8; const b = righeOccWord(valoriWord(B.id, ['2026-11'])._n); return [a, b]; });
    expect(h[0]).toContain('Contributi INPS a tuo carico'); expect(h[0]).toContain('su 1.000,00 € oltre i 5.000,00 € · 11,68% (calcolata: 11,24%)');
    expect(h[0]).toContain('<span>Bollo</span><b style="white-space:nowrap">− 2,00 €</b>');
    expect(h[0]).toContain('Nel modello c’è 11,68%: è l’aliquota dei collaboratori (co.co.co.), non delle prestazioni occasionali. Per te Soldirini calcola l’11,24%. Controlla il modello.');
    expect(h[1]).toContain('La % del modello è diversa da quella calcolata da Soldirini: controlla.');
    expect(h[1]).not.toContain('11,68');
  });
});

test.describe('schermate', () => {
  test('Tasse › Soglie: domanda con la proposta, risposta salvata, riquadro Contributi INPS, «da CU» e testi O9', async () => {
    // nov52: la «Novità» delle prestazioni occasionali (risparmi.js, dopo il giro di avvio) è già detta. Se no, sotto carico arriva
    // a prova iniziata: il suo render() richiude i riquadri aperti e il suo avviso prende il posto di «Salvato per il 2026.»
    await conDati(H => { H.e1(); impost().nov52 = true; D().cu = { c1: { id: 'c1', tipo: 'autonomo', anno: 2026, comm: 'Associazione Esempio', causale: 'M', pids: [], p4: 1000 } }; changed(); cur = '2026-12'; vaiA('tas'); });
    const sg = page.locator('#occDomanda');
    await page.evaluate(() => { for (let d = $('occDomanda').closest('details'); d; d = d.parentElement && d.parentElement.closest('details')) d.open = true; });
    await expect(sg).toContainText('Hai una pensione o un’altra previdenza obbligatoria che non segni in Soldirini?');
    await expect(sg.locator('[data-occaltra="no"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#occPerche')).toHaveText('I mesi con un lavoro dipendente o una pensione segnati in Soldirini contano già al 24%. Rispondi Sì solo se ne hai un’altra che qui non c’è.');
    await expect(sg).toContainText('Sì: contributi al 24%, l’8% a tuo carico. No: 33,72%, l’11,24% a tuo carico. Conta solo oltre i 5.000,00 €.');
    // CU 1.000 + 6.000 = 7.000: oltre 2.000 (1.000 il 15/07, 1.000 il 20/11) × 33,72% = 674,40 → 224,80 tua, 449,60 del committente
    const box = page.locator('#occInps');
    await expect(box).toContainText('Contributi INPS 2026 · prestazioni occasionali'); await expect(box.locator('.kv.big')).toHaveText('224,80 € a tuo carico');
    await expect(box).toContainText('Parte oltre i 5.000,00 €2.000,00 €'); await expect(box).toContainText('Contributo totale (33,72%)674,40 €');
    await expect(box).toContainText('la trattiene il committente dal tuo compenso'); await expect(box).toContainText('449,60 €');
    await expect(page.locator('#occSuperata')).toHaveText('Soglia superata il 15/07/2026: iscrizione alla Gestione Separata e comunicazione ai committenti.');
    await expect(page.locator('#tasList, #tasComm').locator('.tag', { hasText: 'da CU' })).toHaveCount(1);
    await expect(page.locator('details', { hasText: 'Cos’è questa soglia' }).last()).toContainText('l’IRPEF la paghi dal primo euro (la ritenuta del 20%, quando c’è, è un anticipo)');
    await sg.locator('[data-occaltra="si"]').click();
    await expect(page.locator('#toast')).toContainText('Salvato per il 2026.');
    await expect(page.locator('#occPerche')).toBeVisible();
    expect(await page.evaluate(() => [impost().tasse['2026'].occAltra, occAnno('2026').tua])).toEqual([true, 160]);
    // la stima delle tasse: niente più «Non sono in questa stima», la quota tolta dal reddito
    await expect(page.locator('#tasList')).not.toContainText('Non sono in questa stima');
    await expect(page.locator('#tasList')).toContainText('Tua quota INPS delle prestazioni occasionali, tolta dal reddito');
  });

  test('Calendario: A1 all’80% e A2 al superamento, una volta sola, poi «Cosa fare ›» apre la soglia in Tasse', async () => {
    await conDati(H => { const A = H.progetto('A'); H.compenso(A, '2026-03-05', 4200, '2026-03-10'); impost().nov52 = true; changed(); cur = '2026-12'; vaiA('cal'); }); // nov52: come sopra
    const av = page.locator('#occAvv');
    await expect(av).toBeVisible(); await expect(av).toContainText('Prestazioni occasionali: ti mancano 800,00 € ai 5.000,00 €');
    await expect(av).toContainText('Avvisa i committenti prima del prossimo pagamento');
    await av.locator('[data-occchiudi="a80"]').click(); await expect(av).toBeHidden();
    expect(await page.evaluate(() => impost().tasse['2026'].occAvvisi)).toEqual({ a80: true });
    await page.evaluate(() => { const B = nuovoProgetto(); B.nome = 'B'; B.ore.attivo = true; B.ore.categoria = 'occasionale'; D().progetti[B.id] = B;
      D().eventi.x = { id: 'x', pid: B.id, data: '2026-11-05', tipo: 'altro', titolo: '', ore: true, fasce: [], rimborso: false, spese: [], fisso: '1000', created: 1, updatedAt: 1 };
      pagamenti()[`${B.id}|2026-11|o`] = { pagato: true, data: '2026-11-20', updatedAt: 1 }; changed(); render(); });
    await expect(av).toContainText('Hai superato i 5.000,00 € di prestazioni occasionali'); await expect(av).toContainText('iscriviti alla Gestione Separata INPS (è gratis, online)');
    await av.locator('[data-occchiudi="sopra"]').click(); await expect(av).toBeHidden();
    await page.evaluate(() => render()); await expect(av).toBeHidden();
    await page.evaluate(() => { const I = impost(); delete I.tasse['2026'].occAvvisi.sopra; changed(); render(); });
    await av.locator('[data-occcosa]').click();
    await expect(page.locator('#occSuperata')).toBeVisible();
    expect(errori).toEqual([]);
  });

  test('Progetto: interruttori del bollo e del committente privato; A3 per un progetto nuovo dopo il superamento', async () => {
    await conDati(H => { H.e1(); changed(); cur = '2026-12'; vaiA('pro'); openProj(null); });
    await page.evaluate(() => { $('pjNome').value = 'Committente C'; $('pjOre').checked = true; $('pjOre').dispatchEvent(new Event('change', { bubbles: true })); $('pjCat').value = 'occasionale'; $('pjCat').onchange(); });
    await expect(page.locator('#pjOccA3')).toBeVisible();
    await expect(page.locator('#pjOccA3')).toContainText('Quest’anno hai già superato i 5.000,00 € (o pensi di superarli): dillo al committente all’inizio, così trattiene i contributi INPS sulla parte oltre la soglia.');
    await expect(page.locator('label[for="pjOccBollo"]')).toContainText('Bollo da 2 € a carico del committente');
    await expect(page.locator('#pjOccBollo')).toBeChecked();
    await page.click('#pjOccA3Ok'); await expect(page.locator('#pjOccA3')).toBeHidden();
    await page.locator('label[for="pjOccBollo"]').click(); await page.locator('label[for="pjOccPriv"]').click();
    await expect(page.locator('#pjO-ritenuta')).toHaveValue('0');
    await page.click('#pjSave');
    const p = await page.evaluate(() => { const p = progetti().find(x => x.nome === 'Committente C'); return [p.occBollo, p.occPrivato, p.ore.ritenuta]; });
    expect(p).toEqual(['mio', true, 0]);
    // aprendolo di nuovo gli interruttori ripartono dai dati del progetto, A3 non c'è (non è nuovo)
    await page.evaluate(() => openProj(progetti().find(x => x.nome === 'Committente C').id));
    await expect(page.locator('#pjOccBollo')).not.toBeChecked(); await expect(page.locator('#pjOccPriv')).toBeChecked(); await expect(page.locator('#pjOccA3')).toBeHidden();
    expect(errori).toEqual([]);
  });
});
