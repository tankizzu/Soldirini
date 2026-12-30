'use strict';
// ================= Soldirini 45 · F1: regole della lettura delle buste paga e del cedolino INPS, senza schermate =================
// Le stesse regole di buste.js (v15-v24), spostate qui così come sono: ricevono i pezzi di testo già letti (con le posizioni)
// e restituiscono le voci trovate; niente pagina, niente lettore (pdf.js, Tesseract), niente rete, niente orologio. Le usa buste.js
// nel sito e le userà l'app nativa (piano F1 §2.1). Per l'IRPEF attesa usa PenCalc (pencalc.js, già puro), se c'è.
(function(g){
  // v24.0.1: un importo stampato con spazi ("1. 234, 50", "2.345, 67", importi inventati) arriva in più pezzi: li riunisco
  function unisciNumeri(pezzi){
    const out=[];const yc=p=>(p.y0+p.y1)/2,linee=[];
    pezzi.slice().sort((a,b)=>yc(a)-yc(b)).forEach(p=>{const l=linee.find(l=>Math.abs(l.y-yc(p))<Math.max(1,p.y1-p.y0)*0.5);if(l)l.el.push(p);else linee.push({y:yc(p),el:[p]});});
    const S=[].concat(...linee.map(l=>l.el.sort((a,b)=>a.x0-b.x0)));
    const ok=t=>/^\d{1,3}(\.\d{3})*,\d{2}$|^\d+,\d{2}$/.test(t);
    // 57: «1 . 359 , 00» (cinque pezzi, busta TeamSystem risalvata): «1.359» si tiene insieme solo se dopo, vicino, arriva la virgola
    const virgolaDopo=(t,i)=>{const q=S[i+1],r=S[i+2];if(!/^\d{1,3}(\.\d{3})+$/.test(t)||!q||!r)return false;const h=Math.max(1,q.y1-q.y0);
      return /^,/.test(r.t)&&r.x0-q.x1<h*1.2&&Math.abs((q.y0+q.y1)/2-(r.y0+r.y1)/2)<h*0.5;};
    for(let i=0;i<S.length;i++){let p=Object.assign({},S[i]);
      while(i+1<S.length){const q=S[i+1],h=Math.max(1,p.y1-p.y0),stessa=Math.abs((p.y0+p.y1)/2-(q.y0+q.y1)/2)<h*0.5,vicino=q.x0-p.x1<h*1.2&&q.x1>p.x1;
        const t=p.t+q.t;
        if(stessa&&vicino&&(/[.,]$/.test(p.t)||/^[.,]/.test(q.t))&&/^[\d.,]+$/.test(p.t)&&/^[\d.,]+$/.test(q.t)&&(ok(t)||/^\d{1,3}[.,]$/.test(t)||/^\d{1,3}\.\d{3},$/.test(t)||/^\d+,$/.test(t)||virgolaDopo(t,i))){
          p={t,x0:Math.min(p.x0,q.x0),y0:Math.min(p.y0,q.y0),x1:Math.max(p.x1,q.x1),y1:Math.max(p.y1,q.y1)};i++;} else break;}
      out.push(p);}
    return out;
  }
  // 57 (ricerca del 19/12 sulla busta TeamSystem risalvata con PDFium, cioè Chrome o Android): pdf.js può dare le etichette piccole
  // UNA LETTERA PER PEZZO, attaccate («M»,«E»,«N»,«S»…). Prima di leggere riunisco i pezzi della stessa riga e della stessa altezza
  // quando fra loro c'è al massimo 0,15 volte l'altezza (fra due parole lo spazio è almeno 0,3). Solo per i PDF con il testo
  // (non per la foto) e solo quando molti pezzi sono di 1-2 caratteri: i PDF di sempre restano come sono.
  // 04 (F1): fra due cifre solo fino a 0,05 altezze, perché due numeri di colonne vicine («12» e «1.850,00») non diventino uno
  function unisciLettere(pezzi){
    if(pezzi.length<20||pezzi.some(p=>p.ocr))return pezzi;
    const corti=pezzi.filter(p=>String(p.t).trim().length<=2).length;if(corti<pezzi.length*0.4)return pezzi;
    const yc=p=>(p.y0+p.y1)/2,h=p=>Math.max(1,p.y1-p.y0),linee=[];
    pezzi.slice().sort((a,b)=>yc(a)-yc(b)).forEach(p=>{const l=linee.find(l=>Math.abs(l.y-yc(p))<h(p)*0.25&&Math.abs(l.h-h(p))<=0.5);if(l)l.el.push(p);else linee.push({y:yc(p),h:h(p),el:[p]});});
    const out=[];
    for(const l of linee){const el=l.el.sort((a,b)=>a.x0-b.x0);let p=null;
      for(const q of el){const g=p?q.x0-p.x1:0;
        if(p&&g<=h(p)*(/\d$/.test(p.t)&&/^\d/.test(q.t)?0.05:0.15)&&g>=-h(p)*0.3&&Math.abs(h(p)-h(q))<=0.5)p={t:p.t+q.t,x0:p.x0,y0:Math.min(p.y0,q.y0),x1:Math.max(p.x1,q.x1),y1:Math.max(p.y1,q.y1)};
        else{if(p)out.push(p);p=Object.assign({},q);}}
      if(p)out.push(p);}
    return out;
  }
  /** Testo della busta con le posizioni: [{t,x0,y0,x1,y1}] (y dall'alto, +10000 per ogni pagina). */

  // 49: foto storta. Le righe si formano per altezza: con 1-2 gradi l'etichetta (a sinistra) e l'importo (a destra) finiscono
  // su righe diverse e la voce resta vuota. Cerco la pendenza (da -6° a +6°) che allinea meglio le parole in righe e
  // raddrizzo le posizioni. Con un PDF di testo, o una foto dritta, la pendenza migliore è 0 e non cambia niente.
  function raddrizza(pezzi){
    // 49.2: solo per i pezzi letti da una foto o da una scansione (ocr). Un PDF con il testo è sempre dritto: qualche volta
    // la ricerca della pendenza lo credeva storto e spostava gli importi sulla riga sbagliata.
    if(pezzi.length<8||!pezzi.some(p=>p.ocr))return pezzi;
    const hs=pezzi.map(p=>p.y1-p.y0).sort((a,b)=>a-b),H=Math.max(1,hs[Math.floor(hs.length/2)]),B=H*0.5;
    const xc=pezzi.map(p=>(p.x0+p.x1)/2),yc=pezzi.map(p=>(p.y0+p.y1)/2);
    const punti=t=>{const a=new Map(),b=new Map();let s=0;for(let i=0;i<yc.length;i++){const y=yc[i]-xc[i]*t,k=Math.floor(y/B),k2=Math.floor(y/B+0.5);a.set(k,(a.get(k)||0)+1);b.set(k2,(b.get(k2)||0)+1);}
      a.forEach(n=>s+=n*n);b.forEach(n=>s+=n*n);return s;};
    const zero=punti(0);let best=0,bp=zero;
    for(let g=-60;g<=60;g++){if(!g)continue;const t=Math.tan(g/10*Math.PI/180),v=punti(t);if(v>bp){bp=v;best=t;}}
    if(!best||bp<zero*1.15)return pezzi; // nessun miglioramento netto: lascio com'è
    return pezzi.map((p,i)=>{const d=xc[i]*best;return Object.assign({},p,{y0:p.y0-d,y1:p.y1-d});});
  }

  // v22: parti comuni alla busta paga e al cedolino della pensione (righe, etichette, valori)
  // 51: raddrizza anche la busta letta da una foto o da una scansione (solo pezzi ocr: i PDF con il testo restano come sono).
  // 49.1: le novità della 49 per le foto (raddrizza, virgola letta come punto) servono SOLO al cedolino della pensione.
  // La busta paga legge come nella 48 (dopo la segnalazione di Ste del 17/12/2026: la busta vera non si leggeva più bene).
  // 51: per la busta valgono di nuovo raddrizza (solo pezzi ocr) e la regola dell'ultimo separatore (lettore generico, ricerca di 07).
  function struttura(pezzi, cedolino = false) {
    const N = s => String(s).toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const numero = s => {
      // 51 (07 §3.3-3.4): «€» o «EUR» prima o dopo; negativo con il meno davanti, in coda («125,40-») o tra parentesi («(125,40)»)
      let t = String(s).replace(/[€\s]|EUR/gi, ''); const par = /^\(.*\)$/.test(t); if (par) t = t.slice(1, -1);
      const neg = par || /-$|^-/.test(t); t = t.replace(/^-|-$/g, '');
      // 51 (07 §2.7): ore e minuti nel riquadro ferie/permessi («12:30» = 12,5 ore)
      if (/^\d{1,3}:[0-5]\d$/.test(t)) { const [h, m] = t.split(':'); const v = Math.round((+h + m / 60) * 100) / 100; return neg ? -v : v; }
      if (!/^\d{1,3}([.,]\d{3})*([.,]\d{1,2})?$|^\d+([.,]\d+)?$/.test(t)) return null;
      // 49: nelle foto il lettore può leggere la virgola dei centesimi come punto ("1.234.56") o il contrario ("1,234,56"):
      // con due o più separatori e due cifre in fondo, l'ultimo separatore è quello dei centesimi (prima: 1,234 €).
      // 51 (07 §3.3): vale anche per la busta paga (prima solo per il cedolino: la busta dava 1,234 €)
      if (/^\d{1,3}([.,]\d{3})+[.,]\d{2}$/.test(t) && /[.,].*[.,]/.test(t)) { const v = parseFloat(t.slice(0, -3).replace(/[.,]/g, '') + '.' + t.slice(-2)); return neg ? -v : v; }
      if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
      else if (/\.\d{1,2}$/.test(t) && /,/.test(t)) t = t.replace(/,/g, '');
      else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
      else t = t.replace(',', '.');
      const v = parseFloat(t); return isNaN(v) ? null : (neg ? -v : v);
    };
    // 51: nelle foto la «I» dopo una lettera può diventare «]», «|» o «!» («ELEMENT]», «ELEMENT!»): per le etichette torna «I»
    const lettere = u => u.replace(/(?<=[A-Z])[\]|!](?=[A-Z.]|$)/g, 'I');
    const P = unisciNumeri(raddrizza(unisciLettere(pezzi))).map(p => Object.assign({}, p, { u: lettere(N(p.t)), yc: (p.y0 + p.y1) / 2, h: p.y1 - p.y0, v: numero(p.t) }));
    const hs = P.map(p => p.h).sort((a, b) => a - b), H = hs[Math.floor(hs.length / 2)] || 10;
    // righe
    const righe = [];
    P.slice().sort((a, b) => a.yc - b.yc).forEach(p => { const r = righe.find(r => Math.abs(r.yc - p.yc) < H * 0.55); if (r) r.el.push(p); else righe.push({ yc: p.yc, el: [p] }); });
    righe.forEach(r => { r.el.sort((a, b) => a.x0 - b.x0); r.testo = r.el.map(p => p.u).join(' '); });
    const testo = righe.map(r => r.el.map(p => p.t).join(' ')).join('\n');
    // etichetta = gruppo di parole consecutive nella stessa riga che corrisponde all'espressione
    const trova = re => {
      const out = [];
      righe.forEach(r => { for (let i = 0; i < r.el.length; i++) for (let j = i; j < Math.min(r.el.length, i + 5); j++) {
        // 56 (ricerca etichette, caso V08): parole lontane non sono un'etichetta sola («TOTALE» di un riquadro + «NETTO» di un altro)
        if (j > i && r.el[j].x0 - r.el[j - 1].x1 > H * 2.5) break;
        const s = r.el.slice(i, j + 1).map(p => p.u).join(' ');
        if (re.test(s)) { out.push({ riga: r, x0: r.el[i].x0, x1: r.el[j].x1, yc: r.yc, j }); i = j; break; }
      } });
      return out;
    };
    // valore: il numero più vicino a destra sulla stessa riga, altrimenti il più vicino sotto l'etichetta
    // 24.2: ok(p) controlla il numero trovato; se non va bene il valore resta vuoto (non si passa al numero dopo, che è di un'altra voce)
    // 51: salta(p) toglie i numeri che non vanno guardati (per esempio quelli del riquadro dei progressivi dell'anno)
    const valoreDi = (e, ok = () => true, salta = () => false) => {
      let dx = e.riga.el.slice(e.j + 1).filter(p => p.v != null && p.x0 >= e.x1 - 2 && !salta(p));
      // 56 (ricerca etichette §1.2): riga di voce con base e aliquota («Contributo IVS 2.026,19 9,19000 % 186,21»): i numeri prima
      // del «%» sono l'imponibile e l'aliquota, il valore della voce è dopo. Senza un numero dopo il «%» resta vuoto
      // 04 (F1): il «%» è della voce solo se tra l'etichetta e il «%» ci sono solo numeri (base e aliquota), nessun'altra scritta
      // («NETTO 1.587,10 … PART TIME 75,00 %» resta il netto); senza un numero dopo il «%» il valore è vuoto, non si cerca sotto
      const pc0 = e.riga.el.findIndex((p, i) => i > e.j && /%$/.test(p.t) && p.x0 >= e.x1 - 2);
      const pc = pc0 > e.j && e.riga.el.slice(e.j + 1, pc0).every(p => p.v != null) ? pc0 : -1;
      if (pc >= 0) { dx = dx.filter(p => p.x0 >= e.riga.el[pc].x1 - 2 && p !== e.riga.el[pc]); if (!dx.length) return null; }
      if (dx.length) return ok(dx[0]) ? dx[0].v : null;
      // 51 (07 §1, forma F2): riga di etichette e numeri sotto, in colonna. Un numero che sta sotto un'ALTRA etichetta della stessa
      // riga (e non sotto questa) è di quella: con il riquadro di questa vuoto si prendeva il numero del riquadro accanto
      const altre = e.riga.el.filter(p => p.v == null && /[A-Z]{2}/.test(p.u) && (p.x1 < e.x0 || p.x0 > e.x1));
      const sopra = (p, q) => p.x0 < q.x1 && p.x1 > q.x0, diAltra = p => !sopra(p, e) && altre.some(q => sopra(p, q));
      const sotto = P.filter(p => p.v != null && p.yc > e.yc + H * 0.4 && p.yc < e.yc + H * 4.5 && p.x1 > e.x0 - H * 2 && p.x0 < e.x1 + H * 8 && !salta(p) && !diAltra(p))
        // 51: numeri della stessa riga (foto un po' storta: altezze di poco diverse) → prima quello che sta sotto l'etichetta
        .sort((a, b) => (Math.abs(a.yc - b.yc) < H * 0.55 ? 0 : a.yc - b.yc) || ((sopra(a, e) ? 0 : 1) - (sopra(b, e) ? 0 : 1)) || (Math.abs(a.x1 - e.x1) - Math.abs(b.x1 - e.x1)));
      return sotto.length && ok(sotto[0]) ? sotto[0].v : null;
    };
    const primoCon = (ok, ...re) => { for (const r of re) for (const e of trova(r)) { const v = valoreDi(e, ok); if (v != null && v > 0) return v; } return null; };
    const primo = (...re) => primoCon(() => true, ...re);
    // 51: anche con gli spazi («1. 234, 50» in un pezzo solo), tra parentesi o con «€»/«EUR»
    const conCentesimi = p => /[.,]\d{2}-?$/.test(String(p.t).replace(/[\s€]|EUR/gi, '').replace(/\)$/, '')); // 24.2: importo stampato con i centesimi ("1.23500" o "1004" sono letti male)
    return { N, numero, P, H, righe, testo, trova, valoreDi, primo, primoCon, conCentesimi };
  }

  // ===================== 24c.22 · D-196: altri dati della busta (gruppi A-E, consegna 04 «regole busta altri dati») =====================
  // Forme: ALAPAGWIN (consegna 00: etichette su una riga e valori due righe sotto, in colonna; progressivi dell'anno nell'ultima riga
  // fiscale) e TeamSystem (busta finta delle prove). Si restituiscono SOLO numeri dell'elenco chiuso ALTRI_DATI (03, requisito D1):
  // mai testo, mai nomi delle voci, mai testata (D5, D6). Voci del mese: solo giornate, straordinari, notti, festivi (D2).
  // «Meglio vuoto che sbagliato»: un numero letto che non passa i controlli resta vuoto e finisce in nonLetti (⚠ nella finestra).
  const ALTRI_DATI=['irpefMese','sost','sostPct','p1','p4','pfMese','p6','p7','detrLav','regDov','regTratt','regRata','comDov','comTratt','comRata','comAcc','giornate','pagaGiorno','straOre','straImp','nottiOre','festOre','tfrTot','fondoMese','tfrMese'];
  function altriDati(S,base){
    const {P,H,righe,trova,valoreDi,conCentesimi}=S;const out={};const nonLetti=[];const dubbio=k=>{out[k]=null;if(!nonLetti.includes(k))nonLetti.push(k);};
    const r2=v=>Math.round(v*100)/100,quasi=(a,b,t)=>Math.abs(a-b)<=t;
    const numerico=p=>/^-?[\d.,]+-?$/.test(p.t),cifreStorte=p=>/\d/.test(p.t)&&/^[\dOoIl|.,\-]+$/.test(p.t)&&p.v==null;
    // valore in colonna sotto l'etichetta (fino a circa 3 righe sotto): {v} oppure {ill:true} se c'è un pezzo con cifre che non è un importo
    const colonna=e=>{const xs=e.x0-H*0.7,xe=e.x1+H*0.7;
      const c=P.filter(p=>p.yc>e.yc+H*0.4&&p.yc<e.yc+H*3.6&&p.x1>xs&&p.x0<xe&&(numerico(p)||cifreStorte(p))).sort((a,b)=>a.yc-b.yc);
      if(!c.length)return {v:null};const riga=c.filter(p=>Math.abs(p.yc-c[0].yc)<H*0.55);
      if(riga.some(cifreStorte))return {v:null,ill:true};const n=riga.filter(p=>p.v!=null);
      if(n.length!==1)return n.length?{v:null,ill:true}:{v:null};return conCentesimi(n[0])?{v:n[0].v}:{v:null,ill:true};};
    // riga dei progressivi dell'anno: quella con «IMPONIBILE AI FINI IRE» o «IMPOSTA PAGATA»
    const prog=(trova(/^IMPONIBILE AI FINI IRE$/)[0]||trova(/^IMPOSTA PAGATA$/)[0]||{}).riga||null;
    const etA=re=>trova(re).filter(e=>prog&&e.riga===prog),etM=re=>trova(re).filter(e=>!prog||e.riga!==prog);
    // un valore solo: etichetta unica (nella riga giusta), altrimenti vuoto
    const uno=(L,k)=>{if(L.length!==1)return {v:null,c:L.length};const r=colonna(L[0]);return {v:r.v,ill:r.ill,c:1};};
    const mese=base.mese,mm=mese?+mese.slice(5,7):null,anno=mese?+mese.slice(0,4):null,L=base.lordo;
    // ---- gruppo B: tasse del mese ----
    const doppiaLorda=trova(/^IMPOSTA LORDA$/).length>1&&!prog; // due «IMPOSTA LORDA» senza capire la riga: tutte e due vuote
    const impL=uno(etM(/^IMP\.? FISCALE LORDO$/)).v,ritPrev=uno(etM(/^TOT\.? RIT\.? PREV\.?$/)).v;
    let imp=uno(etM(/^IMP\.? FISCALE NETTO$/)).v;
    if(imp!=null&&impL!=null&&ritPrev!=null&&!quasi(imp,impL-ritPrev,1))imp=null;
    if(imp==null)imp=S.primoCon(conCentesimi,/^IMPONIBILE IRPEF$/,/^IMPON(IBILE|\.)? ?FISCALE$/); // TeamSystem: sulla stessa riga
    const PC=g.PenCalc;const attesa=imp!=null&&PC&&anno?r2(PC.irpefLorda(imp*12,anno)/12):null;
    let lorda=doppiaLorda?null:uno(etM(/^IMPOSTA LORDA$/)).v;
    if(lorda!=null&&attesa!=null&&!quasi(lorda,attesa,Math.max(1,attesa*0.01)))lorda=null; // BU-B3: lorda dell'anno presa per sbaglio
    const L2=lorda!=null?lorda:attesa;const totDetr=uno(etM(/^TOT\.? DETRAZ\.?$/)).v;
    let netta=uno(etM(/^IMPOSTA NETTA$/)).v;if(netta==null)netta=S.primoCon(conCentesimi,/^IRPEF NETTA$/,/^IRPEF (DEL MESE|TRATTENUTA)$/);
    if(netta!=null){let ok=netta>=0;
      if(ok&&L2!=null&&netta>L2+1)ok=false;
      if(ok&&L2!=null&&totDetr!=null&&!(quasi(L2-totDetr,netta,1)||(netta===0&&totDetr>=L2)))ok=false;
      if(ok&&L2==null&&imp!=null&&netta>imp*0.43)ok=false;if(ok&&L2==null&&imp==null&&L!=null&&netta>L*0.43)ok=false;
      if(ok)out.irpefMese=netta;else dubbio('irpefMese');}
    const dl=uno(etM(/^DETRAZ\.? \/ DEDUZ\.? LAV\.? DIPEND\.?$/));if(dl.v!=null){if(dl.v>=0&&dl.v<=166.04)out.detrLav=dl.v;else dubbio('detrLav');}else if(dl.ill)dubbio('detrLav');
    // ---- gruppo A: tasse dell'anno fino a questo mese (progressivi) ----
    const a1=uno(etA(/^IMPONIBILE AI FINI IRE$/)),a4=uno(etA(/^IMPOSTA PAGATA$/)),lordaA=uno(etA(/^IMPOSTA LORDA$/)).v,detrA=uno(etA(/^DETRAZIONI APPLICATE$/)).v,cong=uno(etA(/^CONGUAGLIO$/)).v;
    // P1 al massimo il doppio di (lordo × mese); con un lavoro a paga mensile vale il più alto tra lordo del mese e paga (04 t70 §2.2)
    const Lp=L!=null&&base.pagaMese>0?Math.max(L,base.pagaMese):L;
    let p1=a1.v;if(p1!=null&&((imp!=null&&!(p1>imp))||(Lp!=null&&mm&&p1>Lp*mm*2)||!(p1>0)))p1=null;
    if(p1!=null)out.p1=p1;else if(a1.v!=null||a1.ill)dubbio('p1');
    let p4=a4.v;if(p4!=null){let ok=p4>=0;if(ok&&lordaA!=null&&p4>lordaA+0.005)ok=false;if(ok&&p1!=null&&p4>p1*0.43)ok=false;if(ok&&p1==null&&a1.v!=null)ok=false;
      if(ok&&cong==null&&lordaA!=null&&detrA!=null&&!(quasi(p4,lordaA-detrA,1)||(p4===0&&detrA>=lordaA)))ok=false;if(ok)out.p4=p4;else dubbio('p4');}else if(a4.ill)dubbio('p4');
    const c6=uno(etM(/^CU CREDITO L207 COMPLES\.?$/)),c7=uno(etM(/^CU CREDITO TIF COMPLES\.?$/));
    if(c6.v!=null){if(c6.v>=0&&(out.p1==null||c6.v<=out.p1*0.071+0.005))out.p6=c6.v;else dubbio('p6');}else if(c6.ill)dubbio('p6');
    if(c7.v!=null){if(c7.v>=0&&c7.v<=1200)out.p7=c7.v;else dubbio('p7');}else if(c7.ill)dubbio('p7');
    // familiari: solo il totale (D-192, B2). Righe assenti → niente (PF = 0 nel conguaglio); una illeggibile → vuoto con ⚠ (SP-Z3)
    const fam=[/^CONIUGE$/,/^FIGLI$/,/^ALTRI FAM\.?$/].map(re=>trova(re));
    if(fam.some(x=>x.length)){let tot=0,ok=true;for(const x of fam){if(!x.length)continue;if(x.length>1){ok=false;break;}const r=colonna(x[0]);if(r.ill){ok=false;break;}if(r.v!=null)tot+=r.v;}
      if(ok)out.pfMese=r2(tot);else dubbio('pfMese');}
    // ---- gruppo C: addizionali (voci del mese; ALAPAGWIN «ADD.REG. …», TeamSystem «ADDIZIONALE REGIONALE») ----
    const ultimoImporto=r=>{const n=r.el.filter(p=>p.v!=null&&conCentesimi(p));return n.length?n[n.length-1].v:null;};
    const voce=re=>{const r=righe.filter(r=>re.test(r.testo));return r.length===1?ultimoImporto(r[0]):null;};
    for(const [t,nome] of [['reg','REG'],['com','COM']]){
      const dov=voce(new RegExp(`ADD\\.?\\s*${nome}\\.?.*DOVUTA`)),tr=voce(new RegExp(`ADD\\.?\\s*${nome}\\.?.*TRATT`));
      let rata=voce(new RegExp(`ADD\\.?\\s*${nome}\\.?\\s*ANNO CORR`));if(rata==null)rata=voce(new RegExp(`^\\d*\\s*ADDIZIONALE ${nome==='REG'?'REGIONALE':'COMUNALE'}(?!.*ACCONTO)`));
      if(dov!=null){if(dov>0)out[t+'Dov']=dov;else dubbio(t+'Dov');}
      if(tr!=null){if(tr>=0&&(out[t+'Dov']==null||tr<=out[t+'Dov']))out[t+'Tratt']=tr;else dubbio(t+'Tratt');}
      if(rata!=null){if(rata>0&&(out[t+'Dov']==null||rata<=out[t+'Dov']))out[t+'Rata']=rata;else dubbio(t+'Rata');}}
    const acc=voce(/ADD(\.|IZIONALE)?\s*COM(\.|UNALE)?.*ACCONTO/);if(acc!=null){if(acc>=0&&(out.comDov==null||acc<=out.comDov*0.3+0.005))out.comAcc=acc;else dubbio('comAcc');}
    // ---- 24c.50 (04 t99 R-A1-6, R-M2-1, R-B2-1): imposta sostitutiva («Imp. sost. 15%», «Imposta sostitutiva L. 199/2025», «… 5% rinnovi»,
    // «… premio»). Somma delle righe; la percentuale solo se tutte dicono la stessa (1, 5 o 15). Mai le righe del TFR (rivalutazione) ----
    const rSost=righe.filter(r=>/SOSTITUTIV|IMP(OSTA|\.)?\s*SOST\b/.test(r.testo)&&!/T\.?F\.?R|RIVALUT|I\.?F\.?N|FINE RAPP/.test(r.testo));
    if(rSost.length){let tot=0,ok=true;const pc=new Set();
      for(const r of rSost){const v=ultimoImporto(r);if(!(v>0)){ok=false;break;}tot+=v;const m=/(?:^|\D)(1|5|15)(?:[.,]0+)?\s*%/.exec(r.testo);pc.add(m?+m[1]:0);}
      if(ok&&(L==null||tot<=L*0.2)){out.sost=r2(tot);if(pc.size===1&&!pc.has(0))out.sostPct=[...pc][0];}else dubbio('sost');}
    // ---- gruppo D: voci del mese (solo giornate, straordinari, notti, festivi: D2) ----
    const VIETATE=/MALATT|INFORT|MATERN|PATERN|CONGED|104|DONAZ|SINDAC|ASPETTAT|ASSENZ/;
    const rigaVoce=re=>{const r=righe.filter(r=>re.test(r.testo)&&!VIETATE.test(r.testo)&&!/C\/AZIENDA|INAIL/.test(r.testo));return r.length===1?r[0]:null;};
    const numeriVoce=r=>r.el.filter(p=>p.v!=null&&/[.,]\d+-?$/.test(p.t)); // solo importi e quantità con i decimali (non il codice della voce né «95» di «POST 95»)
    const gp=rigaVoce(/GIORNI PRESTAZIONE|GIORNATE (LAVORATE|PAGATE)/);
    if(gp){const n=numeriVoce(gp);const gm=mese?new Date(Date.UTC(anno,mm,0)).getUTCDate():31;
      if(n.length>=3&&quasi(n[0].v*n[1].v,n[n.length-1].v,0.05)&&n[0].v>0&&n[0].v<=gm&&Math.abs(n[0].v*2-Math.round(n[0].v*2))<1e-9&&n[1].v>0){out.giornate=n[0].v;out.pagaGiorno=n[1].v;}
      else{dubbio('giornate');dubbio('pagaGiorno');}}
    const oreImp=(re,kOre,kImp)=>{const r=rigaVoce(re);if(!r)return;const n=numeriVoce(r);if(!n.length)return;
      const ore=n[0].v;if(!(ore>0&&ore<400)){dubbio(kOre);return;}out[kOre]=ore;if(!kImp)return;
      if(n.length>=3){if(quasi(n[0].v*n[1].v,n[n.length-1].v,0.05))out[kImp]=n[n.length-1].v;else dubbio(kImp);}};
    oreImp(/STRAORD/,'straOre','straImp');oreImp(/NOTTURN|LAVORO NOTT|MAGG\.?\w*\s+NOTT/,'nottiOre');oreImp(/(MAGG\.?\w*|LAVORO|ORE)\s+FESTIV(?!ITA)/,'festOre');
    // ---- gruppo E: TFR e fondo pensione (F.DO ASSIST. SANITARIA non si legge: D3) ----
    const tf=uno(trova(/^TOTALE T\.?F\.?R\.?$/));let tfv=tf.v;if(tfv==null&&!tf.ill&&tf.c===1)tfv=valoreDi(trova(/^TOTALE T\.?F\.?R\.?$/)[0],conCentesimi);
    if(tfv!=null){if(tfv>=0)out.tfrTot=tfv;else dubbio('tfrTot');}else if(tf.ill)dubbio('tfrTot');
    // 24c.26 (D-206, 04 t71 §1.4 T1): competenza «T.F.R.» fra le voci del mese = TFR pagato in busta. È tfrMese e vince sul calcolo
    // (TOTALE T.F.R. di questo mese meno quello del mese prima). Mai le righe fiscali del TFR (I.F.N., imposta, aliquota), il totale o il fondo
    const NO_TFR=/TOTALE|IMPOSTA|I\.?F\.?N|ALIQUOT|F\.?DO|FONDO|PREVID|ANTICIP|RIVALUT|IMPONIB|SOGGETT|FINE RAPP/;
    const rTfr=righe.filter(r=>/(^|[^A-Z])(T\.\s?F\.\s?R\.?|TFR)([^A-Z]|$)/.test(r.testo)&&!NO_TFR.test(r.testo)&&!VIETATE.test(r.testo));
    // 24c.36 (D-227 n. 15, 03 t80 T2): TFR di fine rapporto nella busta = solo un sì (tfrFine), MAI gli importi. Sì se c'è un importo in
    // «I.F.N. FINE RAPPORTO» o «IMPOSTA IND. F. RAPP.», oppure una competenza T.F.R. più del doppio della quota di un mese (lordo ÷ 13,5, 04 §1.6).
    // Riquadri vuoti (anche «TOTALE T.F.R.» vuoto nell'ultima busta) = nessun TFR: non è un dubbio
    const pieno=re=>{const x=uno(trova(re));return x.v!=null&&x.v>0;};
    let tfrFine=pieno(/^I\.?F\.?N\.? FINE RAPP(ORTO|\.)?$/)||pieno(/^IMPOSTA IND\.? F\.? RAPP\.?$/);
    if(rTfr.length===1){const n=numeriVoce(rTfr[0]);const v=n.length?n[n.length-1].v:null;
      if(v!=null&&v>0&&L!=null&&v>2*L/13.5)tfrFine=true; // il saldo del TFR, non la quota del mese
      else if(v!=null&&v>0&&(L==null||v<=L/13.5+1))out.tfrMese=v;else dubbio('tfrMese');}
    else if(rTfr.length>1)dubbio('tfrMese');
    const fp=uno(etM(/^F\.?DO PREVIDENZA COMPL\.?$/));if(fp.v!=null){if(fp.v>=0&&(L==null||fp.v<=L*0.2))out.fondoMese=fp.v;else dubbio('fondoMese');}else if(fp.ill)dubbio('fondoMese');
    // ---- contributi ex-ENPALS (consegna 00): somma delle voci del lavoratore, base = imponibile previdenziale ----
    const contr=[];for(const re of [/EX-?ENPALS.*IVS/,/F\.?DO INTEGR/]){const r=rigaVoce(re);if(r&&!/MAL\/MAT/.test(r.testo))contr.push(r);}
    if(contr.length){let ok=true,somma=0,baseC=null;
      for(const r of contr){const n=numeriVoce(r);if(n.length<3){ok=false;break;}const b=n[0].v,al=n[1].v,t=n[n.length-1].v;if(!quasi(b*al/100,t,0.02)){ok=false;break;}somma+=t;baseC=b;}
      if(ok&&ritPrev!=null&&!quasi(somma,ritPrev,0.05))ok=false;if(ok&&baseC>0&&(somma/baseC<0.045||somma/baseC>0.2))ok=false;
      out._contrib=ok?{contribLav:r2(somma),imponibilePrev:baseC}:{dubbio:true};}
    const ip=uno(etM(/^IMP\.? PREVIDENZ\.?$/)).v;if(ip!=null)out._impPrev=ip;
    const gg=uno(trova(/^GG$/).filter(e=>/GG DET/.test(e.riga.testo))).v;if(gg!=null&&Number.isInteger(gg)&&gg>=0&&gg<=31)out._gg=gg;
    // R-SP-7 bis: la busta ha la quattordicesima solo con una voce riconosciuta (mai dal solo lordo alto), fuori da dicembre
    const ifn=uno(trova(/^I\.?F\.?N\.? MENS\.? SUPPL\.?$/)).v;
    const m14=mm&&mm!==12&&((ifn!=null&&ifn>0)||righe.some(r=>/QUATTORDICESIMA|\b14\s*[ªA^°]\s*(MENS|$)|MENSILITA'? AGGIUNTIVA/.test(r.testo)&&r.el.some(p=>p.v!=null&&p.v>0&&conCentesimi(p))));
    for(const k of ALTRI_DATI)if(out[k]===undefined)out[k]=null;
    return {dati:out,nonLetti,m14:!!m14,tfrFine:!!tfrFine};
  }
  const MM = ['GENNAIO','FEBBRAIO','MARZO','APRILE','MAGGIO','GIUGNO','LUGLIO','AGOSTO','SETTEMBRE','OTTOBRE','NOVEMBRE','DICEMBRE'];
  function analizzaBusta(pezzi, opz = {}) {
    const S = struttura(pezzi);const { N, numero, P, H, righe, testo, conCentesimi } = S;
    // ---- 51 · lettore generico (ricerca di 07, consegne/07-forme-buste-paga.md §5) ----
    // Progressivi dell'anno (07 §3.1): dopo «PROGRESSIVI» / «PROGR. ANNUI» / «DA INIZIO ANNO» le etichette sono le stesse del mese
    // (IMPONIBILE, IRPEF, NETTO…) ma i numeri sono dell'anno. Riquadro = da quella riga a circa 5 righe sotto, a destra della parola.
    const zone = []; righe.forEach(r => { const i = r.el.findIndex(p => /^PROGR(ESSIV|\.|$)/.test(p.u) || p.u === 'DA' && /\bDA INIZIO ANNO\b/.test(r.testo));
      if (i >= 0) zone.push({ y0: r.yc - H * 0.4, y1: r.yc + H * 6.5, x0: r.el[i].x0 - H * 2 }); });
    const inProg = p => zone.some(z => p.yc >= z.y0 && p.yc <= z.y1 && p.x1 > z.x0);
    // etichetta intera: «TOTALE RITENUTE FISCALI…» non è «TOTALE RITENUTE», «NETTO FRONTALIERE» non è «NETTO»
    const intera = e => { const q = e.riga.el[e.j + 1]; return !q || q.v != null || !/^[A-Z]{3,}/.test(q.u) || /^EUR/.test(q.u) || q.x0 - e.x1 > H; };
    const etichette = re => S.trova(re).filter(e => intera(e) && !inProg({ yc: e.yc, x1: e.x1 }));
    const primoCon = (ok, ...re) => { for (const r of re) for (const e of etichette(r)) { const v = S.valoreDi(e, ok, inProg); if (v != null && v > 0) return v; } return null; };
    const primo = (...re) => primoCon(() => true, ...re);
    // 24.2: gli importi (netto, totali, imponibile, contributi) valgono solo se stampati con i centesimi: un pezzo letto a metà
    // ("1004") o con la virgola persa ("1.23500" → 1,235) resta vuoto invece di dare un valore sbagliato
    // 51 (07 §2.4): più nomi del netto; «IMPORTO NETTO» solo se non c'è altro
    let netto = primoCon(conCentesimi, /^NETTO (DEL MESE|A PAGARE|IN BUSTA|BUSTA|DA PAGARE|IN PAGAMENTO|SPETTANTE|PAGATO|A CREDITO|RETRIBUZIONE|ARROTONDATO|EURO|EUR)$/, /^TOT(ALE|\.)? ?NETTO$/);
    // 24c.35b: un «NETTO» che è l'ultima parola di un'etichetta più lunga («IMP. FISCALE NETTO» del riquadro fiscale del mese, che
    // nella busta ALAPAGWIN sta sopra le voci) non è il netto in busta: il suo valore sarebbe l'imponibile o i contributi
    const parteDi = e => { const prima = e.riga.el[e.j - 1], io = e.riga.el[e.j];
      return !!prima && io.x0 === e.x0 && prima.v == null && /[A-Z]/.test(prima.u) && e.x0 - prima.x1 < H * 1.5; };
    if (netto == null) for (const e of etichette(/^NETTO$/)) { if (parteDi(e)) continue; const v = S.valoreDi(e, conCentesimi, inProg); if (v != null && v > 0) { netto = v; break; } }
    if (netto == null) netto = primoCon(conCentesimi, /^IMPORTO NETTO$/);
    // v22: l'imponibile previdenziale NON è il lordo (report 04, caso T-C6): ha un campo suo
    // 51 (07 §2.2): anche TOTALE ELEMENTI/VOCI POSITIVE, TOTALE ASSEGNI (pubblico), TOT. LORDO; «LORDO» da solo per ultimo
    let lordo = primoCon(conCentesimi, /^TOT(ALE|\.)? ?COMPETENZE$/, /^COMPETENZE LORDE$/, /^(RETRIBUZIONE|TOTALE|TOT\.?) LORD[AO]$/, /^TOT(ALE|\.)? ?(ELEMENTI|VOCI) POSITIV[EI]$/, /^TOT(ALE|\.)? ?ASSEGNI$/);
    if (lordo == null) lordo = primoCon(conCentesimi, /^TOTALI$/);
    if (lordo == null) for (const e of etichette(/^LORDO$/)) { if (parteDi(e)) continue; const v = S.valoreDi(e, conCentesimi, inProg); if (v != null && v > 0) { lordo = v; break; } }
    // v22: voci per la pensione (etichette ipotizzate da 04: vanno sempre controllate dall'utente)
    // 51 (07 §2.6): IMP. PREVIDENZ., IMP. INPS, IMPONIBILE CONTRIBUTI
    const imponibilePrev = primoCon(conCentesimi, /^IMPONIBILE PREVIDENZIALE$/, /^IMP(ON)?(IBILE|\.)? ?PREVID(ENZ)?(IALE|\.)?$/, /^IMP(ON)?(IBILE|\.)? ?INPS$/, /^IMPONIBILE CONTRIBUT(IVO|I)$/, /^IMPON(IBILE|\.)? ?CONTR(IBUTIVO|IBUTI|\.)? ?MESE$/, /^IMP\.? ?PREV\.?$/);
    // 24.2: "CONTRIBUTI INPS" prima di "CONTRIBUTI IVS" (nelle buste TeamSystem "CONTRIBUTI IVS" è una riga di voce con la base)
    // 51 (07 §2.6): anche TOT. RIT. PREV., RITENUTE PREVIDENZIALI, CONTRIBUTO IVS
    const contribLav = primoCon(conCentesimi, /^CONTRIBUTI PREVIDENZIALI$/, /^CONTRIBUT[OI] INPS$/, /^CONTR(IBUT[OI]|\.)? ?IVS$/, /^F\.? ?P\.? ?L\.? ?D\.?$/, /^TOT(ALE|\.)? ?CONTRIBUTI$/, /^TOT\.? RIT\.? PREV\.?$/, /^RITENUTE PREVIDENZIALI$/,
      // 56 (ricerca etichette §2.7): «Fondo pensione lavoratori dipendenti» (FPLD dell'INPS, non un fondo complementare),
      // «Ritenute prev. IVS», «CONTRIBUTI c/DIPENDENTE»
      /^FONDO PENSIONE LAV(ORATORI|\.)? ?DIP(ENDENTI|\.)?$/, /^RIT(ENUTE|\.)? ?PREV(IDENZIALI|\.)? ?IVS$/, /^CONTRIBUTI C\/ ?DIP(ENDENTE|\.)?$/);
    const gi = primo(/^(GG|GIORNI) INPS$/, /^GIORNI RETRIBUITI$/);
    const giorniInps = gi != null && gi <= 31 && Number.isInteger(gi) ? gi : null;
    // 51 (07 §2.3): anche TOT. RITENUTE, TOTALE ELEMENTI/VOCI NEGATIVE
    let trattenute = primoCon(conCentesimi, /^TOT(ALE|\.)? ?TRATTENUTE$/, /^TOT(ALE|\.)? ?RITENUTE$/, /^TOT(ALE|\.)? ?(ELEMENTI|VOCI) NEGATIV[EI]$/);
    // v24.0.1: riga "TOTALI" con due importi (competenze e trattenute): il secondo sono le trattenute
    if (trattenute == null && lordo != null) { const rt = righe.find(r => r.el.some(p => p.u === 'TOTALI'));
      const nn = rt ? rt.el.filter(p => p.v != null && p.v > 0 && conCentesimi(p)).sort((a, b) => a.x0 - b.x0) : [];
      if (nn.length >= 2 && nn[0].v === lordo && nn[1].v < lordo) trattenute = nn[1].v; }
    // 51 (07 §1, forma F3): tabella delle voci con le colonne COMPETENZE e TRATTENUTE (o RITENUTE, anche in ordine inverso come
    // NoiPA) e in fondo la riga «TOTALE»/«TOTALI» senza altre parole: ogni importo va alla colonna sotto cui sta
    if (lordo == null || trattenute == null) {
      const col = re => p => p.v == null && re.test(p.u);
      for (const h of righe) { const cC = h.el.find(col(/^COMPETENZ/)), cT = h.el.find(col(/^(TRATTENUT|RITENUT)/)); if (!cC || !cT) continue;
        const prima = q => { const i = h.el.indexOf(q); return i > 0 && /^TOT/.test(h.el[i - 1].u); }; if (prima(cC) || prima(cT)) continue; // «TOTALE COMPETENZE» è un'etichetta, non l'intestazione
        const intest = h.el.filter(p => p.v == null && /[A-Z]{3}/.test(p.u)), xc = p => (p.x0 + p.x1) / 2;
        const colDi = p => intest.slice().sort((a, b) => Math.abs(xc(a) - xc(p)) - Math.abs(xc(b) - xc(p)))[0];
        const tot = righe.find(r => r.yc > h.yc && r.el.some((p, i) => /^TOTAL[EI]$/.test(p.u) && !(r.el[i + 1] && r.el[i + 1].v == null && /^[A-Z]{3}/.test(r.el[i + 1].u))) && r.el.some(p => p.v != null));
        if (!tot || inProg(tot.el[0])) break;
        const nn = tot.el.filter(p => p.v != null && p.v > 0 && conCentesimi(p)), vc = nn.filter(p => colDi(p) === cC), vt = nn.filter(p => colDi(p) === cT);
        if (lordo == null && vc.length === 1) lordo = vc[0].v; if (trattenute == null && vt.length === 1 && (lordo == null || vt[0].v < lordo)) trattenute = vt[0].v;
        break; }
    }
    // v24.0.1: un netto più piccolo dei contributi non è credibile (pezzo di un numero letto male): meglio vuoto che sbagliato
    if (netto != null && contribLav != null && netto < contribLav) netto = null;
    // v17: totali senza etichetta (es. sotto le colonne COMPETENZE e TRATTENUTE): due importi sulla stessa riga con competenze − trattenute = netto
    // 51: anche con le colonne in ordine inverso (prima le trattenute, poi le competenze, come NoiPA)
    if (netto != null && (lordo == null || trattenute == null)) {
      // 51: solo importi con i centesimi, mai il netto stesso, e trattenute di almeno 1 € (un arrotondamento non è il totale)
      cerca: for (const r of righe) { const nn = r.el.filter(p => p.v != null && p.v >= 1 && conCentesimi(p) && Math.abs(p.v - netto) > 0.005 && !inProg(p));
        for (let i = 0; i < nn.length; i++) for (let j = i + 1; j < nn.length; j++) for (const [c, t] of [[nn[i], nn[j]], [nn[j], nn[i]]]) if (Math.abs(c.v - t.v - netto) < 0.6) {
          if (lordo == null) lordo = c.v; if (trattenute == null) trattenute = t.v; break cerca; } }
    }
    // v24.0.1: se lordo e trattenute ci sono ma il netto non torna (oltre 1 € di arrotondamento), il netto letto è sbagliato
    // 51 (07 §2.3): …a meno che la differenza siano i contributi e/o l'IRPEF (e i conguagli) stampati a parte: in molte buste il
    // «totale trattenute» non li comprende. Allora il netto stampato è giusto e le trattenute sono lordo − netto (controllo più sotto)
    let nettoLetto = null;
    if (netto != null && lordo != null && trattenute != null && Math.abs(lordo - trattenute - netto) > 1) { nettoLetto = netto; netto = null; }
    // 24.2: netto molto più piccolo delle trattenute, che non torna con i totali: è letto male → vuoto (o ricalcolato dai totali)
    if (netto != null && trattenute != null && netto < trattenute * 0.5 && !(lordo != null && Math.abs(lordo - trattenute - netto) <= 1)) netto = null;
    if (netto != null && lordo != null && trattenute == null && lordo > netto) trattenute = Math.round((lordo - netto) * 100) / 100;
    // mese (24.2): mai da una data con il giorno (v24.0.1). 1) vicino a MESE / PERIODO / RETRIBUZIONE / COMPETENZA (stessa riga
    // o quella sotto): "OTTOBRE 2026" oppure un "10/2026" isolato; 2) altrimenti nel resto del testo, se c'è un mese solo;
    // 3) con due mesi diversi, o nessuno, resta vuoto (meglio vuoto che sbagliato)
    // 51 (07 §2.1): anche il mese abbreviato («NOV 2026», «SETT. 2026»), «2026/11» vicino all'etichetta e il periodo
    // «DAL 01/11/2026 AL 30/11/2026» (dal primo all'ultimo giorno dello stesso mese: è il mese della busta)
    const T = N(testo), ym = (a, m) => a + '-' + String(m).padStart(2, '0');
    const MA = ['GEN','FEB','MAR','APR','MAG','GIU','LUG','AGO','SET','OTT','NOV','DIC'];
    const RE_NOME = new RegExp('\\b(' + MM.join('|') + ')\\s*(20\\d\\d)\\b', 'g'), RE_NUM = /(?<![\d\/.\-])(0?[1-9]|1[0-2])[\/\-.](20\d\d)(?![\d\/.\-])/g;
    const RE_AB = /\b(GEN|FEB|MAR|APR|MAG|GIU|LUG|AGO|SETT?|OTT|NOV|DIC)\.?(?:\s*|[\/\-])(20\d\d)\b/g, RE_AM = /(?<![\d\/.\-])(20\d\d)[\/\-](0?[1-9]|1[0-2])(?![\d\/.\-])/g;
    const RE_DAL = /\bDAL\s*0?1[\/.\-](\d{1,2})[\/.\-](20\d\d)\s*AL\s*(\d{1,2})[\/.\-](\d{1,2})[\/.\-](20\d\d)\b/g;
    const fineMese = (a, m) => new Date(Date.UTC(a, m, 0)).getUTCDate();
    const periodi = s => [...s.matchAll(RE_DAL)].filter(m => m[1] === m[4] && m[2] === m[5] && +m[1] >= 1 && +m[1] <= 12 && +m[3] === fineMese(+m[2], +m[1])).map(m => ym(m[2], +m[1]));
    const senzaDal = s => s.replace(RE_DAL, ' ');
    const mesiIn = (s, vicino) => { const p = periodi(s); s = senzaDal(s); return [...p, ...[...s.matchAll(RE_NOME)].map(m => ym(m[2], MM.indexOf(m[1]) + 1)), ...[...s.matchAll(RE_NUM)].map(m => ym(m[2], +m[1])),
      ...[...s.matchAll(RE_AB)].map(m => ym(m[2], MA.indexOf(m[1].slice(0, 3)) + 1)), ...(vicino ? [...s.matchAll(RE_AM)].map(m => ym(m[1], +m[2])) : [])]; };
    const vicini = new Set();
    righe.forEach((r, i) => { if (/\b(MESE|PERIODO|RETRIBUZIONE|COMPETENZA)\b/.test(r.testo)) { mesiIn(r.testo, true).forEach(m => vicini.add(m));
      const sotto = righe[i + 1]; if (sotto && sotto.yc - r.yc < H * 3) mesiIn(sotto.testo, true).forEach(m => vicini.add(m)); } });
    const tutti = new Set(mesiIn(T));
    const mese = vicini.size === 1 ? [...vicini][0] : vicini.size === 0 && tutti.size === 1 ? [...tutti][0] : null;
    // saldo di una riga del riepilogo ferie/permessi: "Saldo 12,00" sulla riga, oppure la colonna Saldo/Residuo, oppure l'ultimo numero
    const saldoDi = rf => {
      if (!rf) return { v: null, unita: null };
      let v = null;
      const kw = rf.testo.match(/(SALDO|RESIDU[OEI]|DA GODERE|RIMANENZA|SPETTANTI RESIDU[OEI])\s*:?\s*(-?[\d.,]+-?)/);
      if (kw) v = numero(kw[2]);
      if (v == null) {
        const pul = u => u.replace(/^[\s|\[(]+/, ''); // v24.0.2: "|RESIDUO" o "RESDUO" letti dalla foto
        // 51 (07 §2.7): «RESIDUO A.P.», «SALDO PREC.», «RESIDUO ANNO PREC.» sono il residuo dell'anno prima, non il residuo di oggi
        const prec = p => P.some(q => q !== p && Math.abs(q.yc - p.yc) < H * 0.5 && q.x0 >= p.x1 - 2 && q.x0 - p.x1 < H * 1.5 && /^(A\.?\s?P\.?|ANNO|PREC)/.test(q.u));
        const testa = P.filter(p => /^(SALDO|RESI?DU[OEI]?|RESID\.?|DA|RIMAN)/.test(pul(p.u)) && !/^RES\.?$/.test(pul(p.u)) && p.yc < rf.yc && p.yc > rf.yc - H * 14 && !prec(p)); // 24.2: H*8 → H*14 (tabella con 4 righe sotto l'intestazione)
        const nums = rf.el.filter(p => p.v != null);
        if (testa.length) {
          const t0 = testa.sort((a, c) => c.yc - a.yc)[0], xc = (t0.x0 + t0.x1) / 2;
          const n0 = nums.sort((a, c) => Math.abs((a.x0 + a.x1) / 2 - xc) - Math.abs((c.x0 + c.x1) / 2 - xc))[0];
          // v24.0.2: il numero deve stare sotto la colonna del residuo; se è lontano (altra tabella) la riga è vuota
          v = Math.abs((n0.x0 + n0.x1) / 2 - xc) <= Math.max(t0.x1 - t0.x0, H * 3) ? n0.v : null;
        } else if (nums.length >= 3) {
          v = null; // 24.2b: colonna RESIDUO non trovata e 3 o più numeri: non si sa quale sia il residuo (potrebbe essere la PROIEZIONE) → vuoto
          // 51 (07 §2.7): …a meno che i conti lo dicano: anno prima + maturato − goduto = residuo (o maturato − goduto = residuo),
          // con i numeri in fila nella riga. Una sola terna che torna: quello è il residuo; nessuna o più di una: vuoto
          const n = nums.slice().sort((a, c) => a.x0 - c.x0).map(p => p.v), ok = new Set();
          for (let i = 0; i + 3 < n.length; i++) if (Math.abs(n[i] + n[i + 1] - n[i + 2] - n[i + 3]) < 0.011 && n[i + 1] > 0) ok.add(i + 3);
          if (!ok.size) for (let i = 0; i + 2 < n.length; i++) if (Math.abs(n[i] - n[i + 1] - n[i + 2]) < 0.011 && n[i] > 0) ok.add(i + 2);
          if (ok.size === 1) v = n[[...ok][0]];
        } else if (!rf.senzaEtichetta) {
          // v24.0.2: senza intestazione, l'ultimo numero del gruppo vicino all'etichetta (un numero molto più a destra è di un'altra tabella)
          let k = 0; while (k + 1 < nums.length && nums[k + 1].x0 - nums[k].x1 < H * 8) k++; v = nums[k].v;
        }
      }
      // 24.2: nella tabella ferie/permessi i valori hanno i decimali: uno senza, in una riga dove gli altri li hanno, è letto male → vuoto
      const sc = rf.el.find(p => p.v === v);
      // 51: anche le ore scritte «12:30» hanno i decimali
      if (v != null && sc && !/[.,:]\d{1,2}$/.test(sc.t) && rf.el.filter(p => p.v != null && /[.,:]\d{2}$/.test(p.t)).length >= 2) v = null;
      const vicino = righe.filter(r => Math.abs(r.yc - rf.yc) < H * 8).map(r => r.testo).join(' ');
      // prima guardo la riga stessa (es. "FERIE GG"), poi le righe vicine
      const propria = /\b(GG|GIORNI)\b/.test(rf.testo) ? 'giorni' : /\bORE\b|\bH\b/.test(rf.testo) ? 'ore' : null;
      return { v, unita: propria || (/\bORE\b|\bH\b/.test(vicino) ? 'ore' : /\b(GG|GIORNI)\b/.test(vicino) ? 'giorni' : null) };
    };
    const conNumeri = r => r.el.some(p => p.v != null);
    // v24.0.2: nelle foto i numeri di una riga della tabella possono finire mezza riga sotto l'etichetta ("EX FEST." e sotto i numeri):
    // un'etichetta senza numeri si unisce alla riga subito sotto, se quella ha solo numeri a destra dell'etichetta
    const LAB = /[A-Z]{3}/;
    const conSotto = (r, re) => { if (conNumeri(r)) return r;
      const lab = r.el.find(p => LAB.test(p.u) && re(p.u)) || r.el.find(p => LAB.test(p.u)); if (!lab) return r;
      // nella riga sotto, nessuna altra etichetta all'altezza della colonna delle etichette (a sinistra può esserci testo a margine)
      const s = righe.find(q => q !== r && q.yc > r.yc && q.yc - r.yc < H * 1.3 && conNumeri(q) && !q.el.some(p => p.v == null && LAB.test(p.u) && p.x0 > lab.x0 - H && p.x0 < lab.x1 + H * 6));
      if (!s) return r;
      // i numeri vanno all'etichetta più vicina: se un'altra etichetta della colonna è più vicina a quella riga, non sono di questa
      const altra = righe.some(q => q !== r && q !== s && Math.abs(q.yc - s.yc) <= s.yc - r.yc && q.el.some(p => p.v == null && LAB.test(p.u) && p.x0 > lab.x0 - H && p.x0 < lab.x1 + H * 2));
      return altra ? r : { yc: r.yc, el: r.el.concat(s.el).sort((a, c) => a.x0 - c.x0), testo: r.testo + ' ' + s.testo }; };
    const etichetta = (re, rp = () => true) => { for (const r of righe.slice().sort((a, c) => a.yc - c.yc)) if (re(r)) { const u = conSotto(r, rp); if (conNumeri(u)) return u; } return null; };
    const EXF = /EX[\s.\-]*FEST|FESTIVITA'?\s*(SOPPRESSE|NON GODUTE|ABOLITE|RIDOTTE)|FEST\.?\s*SOPPR/;
    // ferie: riga che inizia con FERIE (non permessi o ex festività)
    // 56 (ricerca etichette §1.4, caso V06): una riga di FERIE nella tabella delle voci pagate (intestazione con COMPETENZE o
    // TRATTENUTE, senza RESIDUO/SALDO/GODUTO) sono le ferie pagate nel mese, non il residuo
    const testaSopra = r => righe.filter(q => q.yc < r.yc && r.yc - q.yc < H * 14 && !conNumeri(q) && q.el.filter(p => LAB.test(p.u)).length >= 2).sort((a, c) => c.yc - a.yc)[0];
    const vocePagata = r => { if (/RESI?DU|SALDO|DA GODERE/.test(r.testo)) return false; const t = testaSopra(r);
      return !!t && t.el.filter(p => LAB.test(p.u)).length >= 3 && /COMPETENZ|TRATTENUT/.test(t.testo) && !/\bTOT(ALE|\.|ALI)?\b/.test(t.testo) && !/RESI?DU|SALDO|GODUT|MATURAT|SPETTAN/.test(t.testo); };
    // 56 (ricerca etichette §1.3, casi V03 e V09): «FERIE AP» (anno prima) e «FERIE»/«FERIE AC» (anno in corso) su due righe:
    // il residuo è la somma. La riga AP da sola non è il residuo di oggi
    const AP = /^FERIE\s*(A\.?\s?P\.?|ANN[OI] PREC|PREC)/;
    let rf = etichetta(r => /^FERIE\b/.test(r.testo) && !AP.test(r.testo) && !vocePagata(r), u => /^FERIE/.test(u)) || etichetta(r => /\bFERIE\b/.test(r.testo) && !/PERMESS|FESTIVIT|ROL\b/.test(r.testo) && !AP.test(r.testo) && !vocePagata(r));
    const rfAP = etichetta(r => AP.test(r.testo) && !vocePagata(r), u => /^FERIE/.test(u));
    // v24.0.2: etichetta "FERIE" persa nella foto. Tabella con MATURATO / GODUTO / RESIDUO: la prima riga sotto le intestazioni,
    // con almeno due numeri e senza un'etichetta leggibile, è quella delle ferie (prima riga della tabella)
    if (!rf) { const th = righe.find(r => /MATURAT/.test(r.testo) && /GODUT/.test(r.testo) && /RESI?DU/.test(r.testo));
      const q = th && righe.filter(r => r.yc > th.yc && r.yc - th.yc < H * 3 && conNumeri(r)).sort((a, c) => a.yc - c.yc)[0];
      const n1 = q && q.el.find(p => p.v != null);
      if (q && q.el.filter(p => p.v != null).length >= 2 && !q.el.some(p => p.v == null && LAB.test(p.u) && p.x0 < n1.x0)) rf = Object.assign({}, q, { senzaEtichetta: true }); }
    // permessi ROL (riduzione orario di lavoro)
    // 24.2: prima la riga R.O.L. / riduzione orario; "PERMESSI" solo se non c'è (nelle buste TeamSystem sono righe diverse)
    // 51 (07 §2.7): anche P.A.R. (metalmeccanici) e PERM. RETRIBUITI; mai la BANCA ORE
    const rr = etichetta(r => r !== rf && /\bR\.?O\.?L\.?\b|RIDUZ(IONE|\.)?\s*ORARIO|^P\.?A\.?R\.?\b/.test(r.testo) && !EXF.test(r.testo) && !/BANCA ORE/.test(r.testo))
      || etichetta(r => r !== rf && /^PERM(ESS[OI]|\.)\b(?!.*(STUDIO|SINDAC|ELETTOR|LUTTO|104))/.test(r.testo) && !EXF.test(r.testo) && !/BANCA ORE/.test(r.testo));
    // ex festività / festività non godute
    // 57: come per le ferie, la voce pagata del mese («EX FESTIVITA' 4 NOVEMBRE» fra le competenze, busta TeamSystem) non è il residuo
    const rx = etichetta(r => r !== rf && (!rr || r.yc !== rr.yc) && EXF.test(r.testo) && !vocePagata(r), u => /^EX/.test(u));
    const sf = saldoDi(rf), sr = saldoDi(rr), sx = saldoDi(rx);
    let ferieV = sf.v; const unita = sf.unita;
    // 04 (F2, scelta di 00): la somma solo con la riga dell'anno in corso scritta come tale («FERIE AC», «A.C.», «ANNO CORR.»,
    // «CORRENTE»). Con «FERIE AP» e un «FERIE» generico (che in alcuni programmi è già il totale) il residuo resta vuoto
    const AC = /\b(A\.?\s?C\.?|ANNO CORR(ENTE|\.)?|CORRENTE)\b/;
    if (rfAP) { const sa = saldoDi(rfAP); ferieV = rf && AC.test(rf.testo) && ferieV != null && sa.v != null && (!sa.unita || !unita || sa.unita === unita) ? Math.round((ferieV + sa.v) * 100) / 100 : null; }
    // 24b.1 (D-095): contributi molto più piccoli del 9% circa dell'imponibile (meno della metà, 4,5%) sono letti male, per esempio
    // con la prima cifra persa in una foto sfocata: meglio vuoti (bordo rosso nella finestra) che sbagliati. Senza imponibile si
    // confronta con il lordo, che di solito è più grande dell'imponibile, quindi con una soglia più bassa (3%).
    // 51 (07 §2.6): anche troppo grandi (oltre il 13% dell'imponibile: il pubblico arriva a circa l'11,3%) sono letti male
    let contrib = contribLav; const dubbi = [];
    if (contrib != null && ((imponibilePrev != null && imponibilePrev > 0 && (contrib < imponibilePrev * 0.045 || contrib > imponibilePrev * 0.13))
      || (imponibilePrev == null && lordo != null && lordo > 0 && contrib < lordo * 0.03))) { contrib = null; dubbi.push('contribLav'); }
    // 24c.22 (D-196): altri dati; i contributi ex-ENPALS dalle voci, se tornano, valgono più del totale letto (con ⚠ se non tornano)
    const A = altriDati(S, { mese, lordo, pagaMese: opz && opz.pagaMese > 0 ? opz.pagaMese : null });const D = A.dati;let impPrev = imponibilePrev, gInps = giorniInps;
    if (D._contrib) { if (D._contrib.dubbio) { contrib = null; if (!dubbi.includes('contribLav')) dubbi.push('contribLav'); } else { contrib = D._contrib.contribLav; if (impPrev == null) impPrev = D._contrib.imponibilePrev; } }
    // 51 (07 §2.3, §3.2): netto che non torna con lordo − trattenute. Se la differenza è fatta di contributi, IRPEF del mese e conguagli
    // (rimborso = negativo) stampati fuori dal totale trattenute, il netto stampato è giusto: trattenute = lordo − netto (tutte)
    const irpef = D.irpefMese != null ? D.irpefMese : primoCon(conCentesimi, /^(IRPEF NETTA|RITENUTA IRPEF|RIT\.? IRPEF|IMPOSTA NETTA|IRPEF)$/);
    // trattenute più piccole di contributi + IRPEF stampati a parte: il totale letto non le comprende tutte (07 §2.3)
    const parziale = trattenute != null && (contrib || 0) + (irpef || 0) > trattenute + 1;
    const completo = trattenute != null && contrib != null && irpef != null && contrib + irpef <= trattenute + 1;
    if (nettoLetto != null && netto == null) {
      const cong = righe.filter(r => /\bCONG(UAGLIO|\.)?\s*(IRPEF|FISCALE|730)|\b(RIMBORSO|CREDITO|TRATTENUTA) 730\b/.test(r.testo) && !inProg(r.el[0]))
        .map(r => r.el.filter(p => p.v != null && p.v !== 0 && conCentesimi(p)).pop()).filter(Boolean).map(p => p.v);
      const pezziD = [contrib, irpef].filter(v => v != null && v > 0).map(v => [v]).concat(cong.map(v => [v, -v])), diff = lordo - trattenute - nettoLetto;
      const torna = (i, somma) => i === pezziD.length ? somma !== 0 && Math.abs(somma - diff) <= 1 : torna(i + 1, somma) || pezziD[i].some(v => torna(i + 1, somma + v));
      if (diff > 1 && nettoLetto > 0 && pezziD.length && pezziD.length <= 6 && torna(0, 0)) { netto = nettoLetto; trattenute = Math.round((lordo - netto) * 100) / 100; }
      // non si capisce: trattenute parziali, oppure un netto credibile (almeno metà del lordo) più piccolo di lordo − trattenute senza
      // la prova che il totale trattenute comprenda contributi e IRPEF → netto e trattenute vuoti (bordo rosso), invece di un netto
      // ricalcolato che sarebbe sbagliato. Con il totale completo, o un netto non credibile («41,00»), si ricalcola come prima
      else if (parziale || (!completo && nettoLetto >= lordo * 0.5 && nettoLetto < lordo - trattenute - 1)) trattenute = null;
    } else if (netto == null && parziale) trattenute = null; // senza netto letto: con trattenute parziali lordo − trattenute non è il netto
    // 51: un netto ricalcolato vale solo se il lordo è più grande delle trattenute (un netto stampato negativo o zero invece resta)
    const nettoF = netto != null ? netto : (lordo != null && trattenute != null && lordo > trattenute ? Math.round((lordo - trattenute) * 100) / 100 : null);
    if (impPrev == null && D._impPrev != null) impPrev = D._impPrev;if (gInps == null && D._gg != null) gInps = D._gg;
    delete D._contrib; delete D._impPrev; delete D._gg;
    return Object.assign({ mese, lordo, trattenute, netto: nettoF, ferie: ferieV, unita, rol: sr.v, exfest: sx.v, unitaPermessi: sr.unita || sx.unita || 'ore', imponibilePrev: impPrev, contribLav: contrib, dubbi, giorniInps: gInps, testo }, D, { nonLetti: A.nonLetti, m14: A.m14, tfrFine: A.tfrFine });
  }

  // ---------- v22: cedolino della pensione INPS ----------
  // Etichette dalle guide INPS alla lettura del cedolino (report 04 · Fisco, 15/11/2026); alcune non sono verificate su
  // cedolini veri: ogni valore letto va controllato dall'utente. Si restituiscono SOLO numeri: nessun testo del PDF
  // (contiene codice fiscale, indirizzo e conto di accredito) e nessuna descrizione delle "altre trattenute" (D-039).
  // 49: le foto. Il lettore sbaglia lettere simili (0/O, 1/I, 5/S, 8/B), la riga può cominciare con un codice o un segno,
  // le parole lunghe perdono o cambiano una lettera e il cedolino può scrivere le voci abbreviate (ADD.LE REG.LE).
  // Pulisco l'etichetta prima di confrontarla; gli importi restano solo quelli con i centesimi.
  const PAROLE = ['PENSIONE','IMPORTO','PAGAMENTO','ADDIZIONALE','REGIONALE','COMUNALE','ACCONTO','TRATTENUTE','TRATTENUTA','RITENUTE','RITENUTA',
    'QUATTORDICESIMA','TREDICESIMA','MENSILITA','CONGUAGLIO','ARRETRATI','AGGIUNTIVO','PRECEDENTI','CONTRIBUTO','ASSOCIATIVO','RECUPERO','CESSIONE',
    'CREDITO','DEBITO','MENSILE','TOTALE','GENNAIO','FEBBRAIO','APRILE','MAGGIO','GIUGNO','LUGLIO','AGOSTO','SETTEMBRE','OTTOBRE','NOVEMBRE','DICEMBRE','VALUTA'];
  const distanza = (a, b, max) => { if (Math.abs(a.length - b.length) > max) return max + 1; let r = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) { const q = [i]; let m = i; for (let j = 1; j <= b.length; j++) { q[j] = Math.min(r[j] + 1, q[j - 1] + 1, r[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); m = Math.min(m, q[j]); } if (m > max) return max + 1; r = q; } return r[b.length]; };
  const parolaPulita = w => {
    if (!/[A-Z]/.test(w) || /^[\d.,€\-]+$/.test(w)) return w;
    if ((w.match(/[A-Z]/g) || []).length >= 2) w = w.replace(/0/g, 'O').replace(/[1|]/g, 'I').replace(/5/g, 'S').replace(/8/g, 'B');
    if (w.length >= 6 && /^[A-Z]+$/.test(w) && !PAROLE.includes(w)) { const max = w.length >= 10 ? 2 : 1; const k = PAROLE.find(p => distanza(w, p, max) <= max); if (k) return k; }
    return w;
  };
  // 84.1: punteggiatura delle abbreviazioni letta male dalla foto: «ADD,LE COM;LE» → «ADD.LE COM.LE», «ADD.LECOM.LE» e «ADD .LE» → «ADD.LE COM.LE»
  const etichettaPulita = t => t.replace(/([A-Z])[,;:](?=[A-Z])/g, '$1.').replace(/([A-Z]) \.(?=LE\b)/g, '$1.').replace(/\.LE(?=[A-Z])/g, '.LE ').split(' ').map(parolaPulita).join(' ').replace(/^[^A-Z]+/, '');
  // importo letto dalla foto con una lettera al posto di una cifra ("1.2O4,56", "S12,30")
  const cifrePulite = t => { const c = String(t).replace(/[€\s]/g, ''); if ((c.match(/\d/g) || []).length < 2 || !/^[\dOoIl|S.,\-]+$/.test(c)) return c;
    return c.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1').replace(/S/g, '5'); };
  const ADD = 'ADD(?:IZIONALE|IZ\\.?|\\.? ?LE|\\.)?', REG = 'REG(?:IONALE|\\.? ?LE|\\.)?', COM = 'COM(?:UNALE|\\.? ?LE|\\.)?';
  const RE_ACC = new RegExp('^ACC(?:ONTO|\\.)? ' + ADD + '(?: IRPEF)? ' + COM + '(?:\\s|$)'), RE_COM = new RegExp('^' + ADD + '(?: IRPEF)? ' + COM + '(?:\\s|$)'), RE_REG = new RegExp('^' + ADD + '(?: IRPEF)? ' + REG + '(?:\\s|$)');
  function analizzaCedolino(pezzi) {
    const { N, numero, righe } = struttura(pezzi, true);
    // importo della riga: l'ultimo numero con due decimali (non l'anno citato nella descrizione)
    // 84.1: un importo letto dalla foto con poca sicurezza (Tesseract sotto 80 su 100) non vale: con la foto molto sfocata
    // «1.480,32» diventava «480,32» (sicurezza 73-79; quelle giuste lette nelle prove stanno da 83 in su). Meglio vuoto che sbagliato.
    const importo = r => { const v = r.el.filter(p => p.c == null || p.c >= 80).map(p => cifrePulite(p.t)).filter(t => /[.,]\d{2}-?$/.test(t)).map(numero).filter(x => x != null); return v.length ? Math.abs(v[v.length - 1]) : null; };
    const out = { pensioneLorda: null, lordoPagamento: null, irpef: null, addReg: null, addComSaldo: null, addComAcconto: null, conguagliDebito: null, altreTrattenute: null, netto: null, crediti: [] };
    const somma = (k, v) => { out[k] = Math.round(((out[k] || 0) + v) * 100) / 100; };
    const primoV = (k, v) => { if (out[k] == null) out[k] = v; };
    // 49 (04, F1): una riga di conguaglio, 730, rimborso o anni precedenti non è l'IRPEF del mese. Le addizionali no: sul
    // cedolino sono sempre «a debito del pensionato anno <anno prima>» (rate dell'anno prima), quindi restano come sono.
    const ALTRO = /\b730\b|CONGUAGL|RIMBORS|ARRETRAT|PRECEDENT|DEBITO|CREDITO|RECUPER|\bANN[IO]\b/;
    // 52.1 · forma INPS 2026 (00-formato-cedolino-pensione-inps-2026.md): «PENSIONE MENSILE LORDA», «IMPORTO RATA IN PAGAMENTO»,
    // «IRPEF NETTA TREDICESIMA» (IRPEF della 13ª: si somma all'IRPEF del pagamento, non la sostituisce), «FONDO CREDITO» e
    // «TRATTENUTA OBBLIGATORIA» (trattenute), righe «IRPEF LORDA = …» e «DETRAZIONE … = …» solo informative (saltate).
    let irpef13 = 0, nettoTesta = null;
    for (const r of righe) {
      const v = importo(r); if (v == null) continue;
      const t = etichettaPulita(r.testo), mese = !ALTRO.test(t);
      if (/ = /.test(t)) continue;
      if (/^IMPORTO(?: [-+]?[\d.,]+)?(?: €)?$/.test(t)) { if (nettoTesta == null) nettoTesta = v; }
      else if (/^(FONDO CREDITO|TRATTENUTA OBBLIGATORIA)\b/.test(t)) somma('altreTrattenute', v);
      else if (/^IRPEF NETTA TREDICESIMA\b/.test(t)) irpef13 = Math.round((irpef13 + v) * 100) / 100;
      else if (/^IMPONIBILE LORDO TREDICESIMA\b/.test(t)) out.crediti.push({ tipo: '13', descr: 'Tredicesima', importo: v });
      else if (/^PENSIONE (MENSILE )?LORDA\b/.test(t)) primoV('pensioneLorda', v);
      else if (/^(IMPORTO LORDO( DEL PAGAMENTO)?|TOTALE LORDO|LORDO DEL PAGAMENTO)\b/.test(t)) primoV('lordoPagamento', v);
      else if (/^(IMPORTO NETTO( DEL PAGAMENTO| DA PAGARE| A PAGARE)?|NETTO (A|DA) PAGARE|TOTALE NETTO|NETTO PAGATO|IMPORTO RATA( IN PAGAMENTO)?)\b/.test(t)) primoV('netto', v);
      else if (RE_ACC.test(t)) somma('addComAcconto', v);
      else if (RE_COM.test(t)) somma('addComSaldo', v);
      else if (RE_REG.test(t)) somma('addReg', v);
      else if (mese && /^((TRATTENUTE|TRATTENUTA|RITENUTE|RITENUTA) )?IRPEF( NETTA| MENSILE)?\b/.test(t)) primoV('irpef', v);
      else if (/QUATTORDICESIMA/.test(t)) out.crediti.push({ tipo: '14', descr: 'Quattordicesima', importo: v });
      else if (/IMPORTO AGGIUNTIVO/.test(t)) out.crediti.push({ tipo: 'aggiuntivo', descr: 'Importo aggiuntivo', importo: v });
      else if (/^TREDICESIMA\b|\b13\W? ?MENSILITA\b/.test(t)) out.crediti.push({ tipo: '13', descr: 'Tredicesima', importo: v });
      else if (/^CONGUAGLIO A CREDITO IRPEF\b/.test(t)) out.crediti.push({ tipo: 'rimborso', descr: 'Conguaglio a credito IRPEF', importo: v });
      else if (/^CONGUAGLIO PER ARRETRATI\b/.test(t)) out.crediti.push({ tipo: 'arretrati', descr: 'Arretrati', importo: v });
      else if (/^CONGUAGLIO IRPEF A DEBITO\b|^IRPEF ANNI PRECEDENTI\b|\b730\b.*\bDEBITO\b/.test(t)) somma('conguagliDebito', v);
      else if (/^CONTRIBUTO ASSOCIATIVO\b|^CONTRIBUTO EX ONPI\b|^TRATTENUTA MENSILE RECUPERO\b|^CESSIONE\b|\bDEBITO ANNO\b/.test(t)) somma('altreTrattenute', v);
    }
    if (irpef13) out.irpef = Math.round(((out.irpef || 0) + irpef13) * 100) / 100;
    if (out.netto == null && nettoTesta != null) out.netto = nettoTesta; // «Importo 1.234,56 €» in testa = netto pagato
    const T = righe.map(r => N(r.el.map(p => p.t).join(' ')).split(' ').map(parolaPulita).join(' ')).join('\n');
    let mese = null;
    const m1 = T.match(new RegExp('(?:RATA|MESE)\\s+(?:DI\\s+)?(' + MM.join('|') + ')\\s*(20\\d\\d)'));
    const m2 = !m1 && T.match(/\bRATA\s+(?:IN PAGAMENTO\s+)?(\d{1,2})\s*\/\s*(20\d\d)\b/); // 52.1 · «rata 12/2026»
    const m3 = !m1 && !m2 && T.match(new RegExp('(' + MM.join('|') + ')\\s*(20\\d\\d)'));
    if (m1 || m3) { const m = m1 || m3; mese = m[2] + '-' + String(MM.indexOf(m[1]) + 1).padStart(2, '0'); }
    else if (m2 && +m2[1] >= 1 && +m2[1] <= 12) mese = m2[2] + '-' + String(+m2[1]).padStart(2, '0');
    let dataAccredito = null;
    const v1 = T.match(new RegExp('VALUTA\\s*(?:DEL\\s*|AL\\s*)?(\\d{1,2})\\s*[°ºO]?\\s*(' + MM.join('|') + ')\\s*(20\\d\\d)'));
    const v2 = T.match(/VALUTA\s*(?:DEL\s*|AL\s*)?(\d{1,2})[\/\-.](\d{1,2})[\/\-.](20\d\d)/);
    if (v1) dataAccredito = `${v1[3]}-${String(MM.indexOf(v1[2]) + 1).padStart(2, '0')}-${String(+v1[1]).padStart(2, '0')}`;
    else if (v2) dataAccredito = `${v2[3]}-${String(+v2[2]).padStart(2, '0')}-${String(+v2[1]).padStart(2, '0')}`;
    return Object.assign(out, { mese, dataAccredito });
  }

  // numeri all'italiana: 1.680,00 · 1680,5 · 25
  const numIt=t=>{t=String(t).replace(/[€\s]/g,'');if(!/^\d{1,3}(\.\d{3})*(,\d{1,4})?$|^\d+([.,]\d{1,4})?$/.test(t))return null;
    if(/,\d+$/.test(t))t=t.replace(/\./g,'').replace(',','.');else if(/^\d{1,3}(\.\d{3})+$/.test(t))t=t.replace(/\./g,'');return parseFloat(t);};
  const numeriIn=s=>(s.match(/\d{1,3}(?:\.\d{3})*(?:,\d{1,4})?|\d+(?:[.,]\d{1,4})?/g)||[]).map(numIt).filter(v=>v!=null);
  /** Valori utili per impostare un lavoro, trovati nel testo di un contratto o di una busta paga.
   *  Restituisce {chiave:{v, testo}} con il pezzo di testo da cui viene il valore (da mostrare all'utente). */
  function suggerisci(righe){
    const N=s=>String(s).toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
    // anche frasi lunghe dei contratti: unisco le righe e divido per frase
    const frasi=[...righe.join(' ').replace(/\s+/g,' ').split(/(?<=[a-zà-ù0-9%)][.;])\s+(?=[A-ZÀ-Ú])/),...righe].map(x=>x.trim()).filter(Boolean); // frasi intere (testi a capo) e righe (tabelle)
    const out={};const metti=(k,v,t)=>{if(v==null||out[k])return;out[k]={v,testo:t.length>160?t.slice(0,157)+'…':t};};
    const NO=/INPS|IRPEF|CONTRIBUT|ADDIZIONAL|RITENUT|IMPOSTA|DETRAZ|TFR|FONDO|ALIQUOT/;
    const perc=(re,k,escludi)=>{for(const f of frasi){const u=N(f);if(!re.test(u)||NO.test(u)||(escludi&&escludi.test(u)))continue;const m=f.match(/(\d{1,3}(?:[.,]\d{1,2})?)\s*%/);if(m){const v=numIt(m[1]);if(v>0&&v<=200){metti(k,v,f);return;}}}};
    perc(/STRAORDINAR/,'stra');perc(/NOTTURN/,'nott');perc(/FESTIV/,'fest',/EX[\s.\-]*FEST|SOPPRESS|NON GODUT/);perc(/DOMENIC/,'dom');
    // busta paga: paga base e voci fisse del mese, paga oraria, divisore
    const ultimo=(re)=>{for(const r of righe){const u=N(r);if(re.test(u)){const n=numeriIn(r.replace(/\d{1,3}(?:[.,]\d{1,2})?\s*%/g,''));if(n.length)return {v:n[n.length-1],t:r};}}return null;};
    const tot=ultimo(/^(TOT(ALE|\.)? ?)?(RETRIBUZIONE (MENSILE|CONTRATTUALE|LORDA MENSILE)|ELEMENTI (FISSI|RETRIBUTIVI))\b/);
    if(tot&&tot.v>100)metti('pagaMensile',tot.v,tot.t);
    else{let somma=0,testo=[];for(const re of [/^PAGA BASE|^RETRIBUZIONE BASE|^STIPENDIO BASE|^MINIMO (TABELLARE|CONTRATTUALE|CONGLOBATO)/,/^CONTINGENZA/,/^SUPERMINIMO/,/^SCATTI/,/^E\.?D\.?R\.?\b|ELEMENTO DISTINTO/,/^TERZO ELEMENTO/]){const x=ultimo(re);if(x&&x.v>0&&x.v<10000){somma+=x.v;testo.push(x.t);}}
      if(somma>100)metti('pagaMensile',Math.round(somma*100)/100,testo.join(' · '));}
    // v17: righe "quantità × compenso unitario = importo" (es. GIORNI PRESTAZIONE 22 × 110,00 = 2.420,00; ORE ORDINARIE 168 × 11,50)
    for(const r of righe){const u=N(r);const n=numeriIn(r.replace(/\d{1,3}(?:[.,]\d{1,2})?\s*%/g,'')).filter(v=>v>0);
      for(let i=0;i+2<n.length;i++){const [q,p,t]=[n[i],n[i+1],n[i+2]];if(Math.abs(q*p-t)>0.6||q>400)continue;
        if(/GIORN|\bGG\b/.test(u)&&q<=31&&p>=20)metti('pagaGiornaliera',p,r);
        else if(/\bORE\b|\bHH\b|ORARI/.test(u)&&!/STRAORD|NOTT|FESTIV|DOMENIC|MAGG/.test(u)&&p<200)metti('pagaOraria',p,r);break;}}
    // date di inizio e fine del rapporto (intestazione su una riga, valori sotto)
    for(let i=0;i+1<righe.length;i++){const u=N(righe[i]);if(!/ASSUNZIONE/.test(u))continue;
      const dd=(righe[i+1].match(/\b\d{2}\/\d{2}\/\d{4}\b/g)||[]).map(x=>x.split('/').reverse().join('-'));
      if(dd[0])metti('dal',dd[0],righe[i]+' → '+righe[i+1]);if(dd[1]&&/CESSAZIONE|SCADENZA|FINE/.test(u))metti('al',dd[1],righe[i]+' → '+righe[i+1]);break;}
    for(let i=0;i+1<righe.length;i++)if(/CONTRATTO APPLICATO|C\.?C\.?N\.?L/.test(N(righe[i]))){const m=righe[i+1].match(/\b([A-Z]\d{2,3}\s?-\s?[A-Z][A-Z .'\-]{3,40})/);if(m){metti('ccnl',m[1].trim(),righe[i+1]);break;}}
    const or=ultimo(/(PAGA|RETRIBUZIONE|QUOTA) ORARIA/);if(or&&or.v>0&&or.v<200)metti('pagaOraria',or.v,or.t);
    const dv=ultimo(/DIVISORE/);if(dv&&dv.v>=20&&dv.v<=200)metti('divisore',dv.v,dv.t);
    // contratto: ferie, permessi, nome del CCNL
    for(const f of frasi){const u=N(f);
      if(!out.ferieGiorni&&/FERIE/.test(u)){const m=u.match(/(\d{1,2})\s*GIORNI[^.]{0,40}FERIE|FERIE[^.]{0,80}?(\d{1,3})\s*(GIORNI|GG)/);if(m)metti('ferieGiorni',+(m[1]||m[2]),f);
        else{const o=u.match(/FERIE[^.]{0,80}?(\d{2,3})\s*ORE/);if(o)metti('ferieOre',+o[1],f);}}
      if(!out.rolOre&&/PERMESS|R\.?O\.?L|RIDUZIONE (DELL')?ORARIO/.test(u)){const m=u.match(/(\d{1,3})\s*ORE[^;]{0,80}(PERMESS|R\.?O\.?L|RIDUZIONE)|(PERMESS|R\.?O\.?L|RIDUZIONE)[^;]{0,80}?(\d{1,3})\s*ORE/);if(m&&+(m[1]||m[4])>=4)metti('rolOre',+(m[1]||m[4]),f);}
      if(!out.ccnl){const m=f.match(/C\.?\s?C\.?\s?N\.?\s?L\.?\s*(?:PER\s+(?:I\s+)?(?:DIPENDENTI\s+)?(?:DA\s+)?|DEL\s+|DEI\s+)?([A-Za-zÀ-ÿ'][A-Za-zÀ-ÿ'\s\-,]{3,70})/i);if(m)metti('ccnl',m[1].replace(/\s+/g,' ').trim().replace(/[,\-\s]+$/,''),f);}
    }
    return out;
  }

  // ===================== 51 · «Copia la forma della busta» per l'assistenza (03, consegne/03-forma-busta-assistenza.md) =====================
  // Testo letto, riga per riga e con le parole alla loro colonna, SENZA dati: ogni cifra diventa 9; una parola resta solo se è
  // uguale (intera, maiuscole e accenti normalizzati) a una di FORMA_TIENI; quelle di FORMA_TIPO (salute, sindacato, debiti, famiglia,
  // contratto) diventano un segnaposto di tipo; tutte le altre (nomi, ditta, indirizzo, città, codice fiscale, IBAN) «Xxx», sempre
  // uguale (F-2: la lunghezza tradirebbe nome e cognome). Niente lettere singole tranne gli articoli (03 FB-1: iniziali, «L. 104»).
  // Niente si salva: il testo si mostra e si copia solo se l'utente lo tocca.
  const FORMA_TIENI = new Set(('TOTALE TOTALI TOT COMPETENZE COMPETENZA TRATTENUTE TRATTENUTA TRATTENUTO NETTO NETTA BUSTA MESE MESI PAGARE PAGAMENTO PAGA ' +
    'LORDO LORDA LORDE LORDI RETRIBUZIONE RETRIBUZIONI ORDINARIA ORDINARIO ORE ORA GIORNI GIORNO GIORNATE GG BASE VOCE VOCI DESCRIZIONE DATI DATO STATISTICI ' +
    'IMPONIBILE IMPONIBILI IMP FISCALE FISCALI PREVIDENZIALE PREVIDENZIALI PREV CONTRIBUTI CONTRIBUTO CONTR INPS INAIL IVS FIS IRPEF IRE ' +
    'ADDIZIONALE ADDIZIONALI ADD REGIONALE COMUNALE REG COM RATA RATE ACCONTO DOVUTA DOVUTO DOVUTE CONGUAGLIO DETRAZIONI DETRAZIONE DETR ' +
    'LAVORO LAV DIPENDENTE DIP ULTERIORE CUNEO TRATTAMENTO INTEGRATIVO SOMMA FERIE ROL PERMESSI PERMESSO EX FEST FESTIVITA FESTIVO FESTIVI FESTIVE ' +
    'ANNO ANNI PREC PRECEDENTE PRECEDENTI MATURATO MATURATE MATURATI GODUTO GODUTE GODUTI RESIDUO RESIDUE RESIDUI PROIEZIONE SALDO SALDI ' +
    'GENNAIO FEBBRAIO MARZO APRILE MAGGIO GIUGNO LUGLIO AGOSTO SETTEMBRE OTTOBRE NOVEMBRE DICEMBRE PERIODO DAL AL CEDOLINO LIVELLO QUALIFICA ' +
    'PART TIME FULL ORARIO SETTIMANALE MENSILE MENSILI ORARIA GIORNALIERA SCATTI SCATTO ANZIANITA STRAORDINARIO STRAORDINARI MAGGIORAZIONE MAGGIORAZIONI ' +
    'NOTTURNO NOTTURNE NOTTURNI LAVORATE LAVORATI LAVORATO TFR QUOTA QUOTE FONDO ACCANTONAMENTO RIVALUTAZIONE TREDICESIMA QUATTORDICESIMA RATEO RATEI ' +
    'DATA ASSUNZIONE ASS CONV TERMINE CESSAZIONE TD TI MATRICOLA CODICE POSIZIONE IBAN ARROTONDAMENTO ARROT ATTUALE PROGRESSIVI PROGRESSIVO ANNUO ANNUI ' +
    'DEDUZIONI DEDUZIONE ONERI SOSTITUTIVA IMPOSTA IMPOSTE ALIQUOTA EURO DI DEL DELLA DELLE DEI DEGLI IL LO LA LE GLI E ED PER CON SU IN DA A N NR NUM ' +
    'UNITA IMPORTO IMPORTI QUANTITA RIFERIMENTO RIF COSTO AZIENDA AZIENDALE CARICO ALTRE ALTRI ALTRO VARIE VARI INDENNITA SUPERMINIMO ' +
    'CONTINGENZA EDR ELEMENTO DISTINTO PREMIO PRODUZIONE BUONI BUONO PASTO MENSA RIMBORSO RIMBORSI SPESE KM TRASFERTA TRASFERTE BENEFIT WELFARE ' +
    'TASSAZIONE SEPARATA ORDINARIE PAGATO PAGATA PAGATE RECUPERO CREDITO DEBITO TOTALIZZATORI COMPLESSIVO COMPLESSIVA SPETTANTE SPETTANTI APPLICATA APPLICATE ' +
    'MINIMO MINIMI TABELLARE CONGLOBATA PROGR TOTALIZZ DESCR COD IMPON TRATT COMPET RETRIB LORD RITENUTE RITENUTA PREVIDENZA COMPLEMENTARE ' +
    'SETTIMANA SETTIMANE DIVISORE CONTRATTUALE ORE/MESE ACCONTI SALDO ANTICIPO ANTICIPI NOTE SEGUE PAGINA FOGLIO').split(' '));
  const FORMA_TIPO = {};
  for (const [t, w] of [['[ASSENZA]', 'MALATTIA MALATTIE INFORTUNIO INFORTUNI MATERNITA PATERNITA PARENTALE CONGEDO CONGEDI ALLATTAMENTO DISABILE DISABILI DISABILITA ' +
      'INVALIDITA INVALIDO DONAZIONE SANGUE TERAPIA TERAPIE PROTETTE HANDICAP CASSA INTEGRAZIONE CIG CIGO CIGS ASPETTATIVA LUTTO MATRIMONIALE'],
    ['[TRATTENUTA]', 'SINDACATO SINDACALE SINDACALI SINDACATI CGIL CISL UIL UGL FILCAMS FISASCAT UILTUCS FILLEA FILCA FENEAL FIOM FIM UILM USB COBAS CONFSAL ' +
      'PIGNORAMENTO PIGNORAMENTI CESSIONE QUINTO DELEGAZIONE DELEGA PRESTITO PRESTITI FINANZIAMENTO ALIMENTI ALIMENTARE MANTENIMENTO'],
    ['[DETRAZIONE]', 'CONIUGE FIGLI FIGLIO FIGLIA FAMILIARI FAMILIARE FAMIGLIA ANF ASSEGNO ASSEGNI NUCLEO UNICO'],
    ['[CONTRATTO]', 'CCNL COMMERCIO TERZIARIO METALMECCANICO METALMECCANICI METALMECCANICA EDILE EDILI EDILIZIA TURISMO PUBBLICI ESERCIZI COOPERATIVE COOPERATIVA ' +
      'MULTISERVIZI SANITA SANITARIO SANITARIA ASSISTENZA SOCIALE SOCIALI SOCIOSANITARIO TRASPORTI LOGISTICA ALIMENTARI CHIMICI TESSILI COLF BADANTI DOMESTICO ' +
      'SPETTACOLO TROUPE ENPALS AGRICOLI AGRICOLO BANCARI ASSICURAZIONI SCUOLA']])
    for (const x of w.split(' ')) FORMA_TIPO[x] = t;
  const formaN = s => String(s).toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  // una parola (pezzo): le cifre diventano 9; ogni tratto di lettere si controlla da solo (F-4: «C/AZIENDA», «EX-FEST.»)
  function formaParola(t) {
    // lettere e cifre nello stesso pezzo (codice fiscale, IBAN, matricola): tutte le lettere nascoste, anche quelle singole
    if (/\d/.test(t) && /[^\s\d.,;:\/\-+%€()*'’"=<>]/.test(t)) return String(t).replace(/\d/g, '9').replace(/[^\s\d9.,;:\/\-+%€()*'’"=<>]+/g, 'Xxx');
    return String(t).replace(/\d/g, '9').replace(/[^\s\d9.,;:\/\-+%€()*'’"=<>]+/g, w => { const u = formaN(w);
      if (!/^[A-Z]+$/.test(u)) return 'Xxx'; if (FORMA_TIPO[u]) return FORMA_TIPO[u]; return FORMA_TIENI.has(u) ? u : 'Xxx'; });
  }
  /** Il testo da copiare: [intestazione, ...righe]. trovate/mancano: nomi delle voci (solo le parole, mai i valori). */
  function formaBusta(pezzi, { versione = '', tipo = '', trovate = [], mancano = [] } = {}) {
    const S = struttura(pezzi); const X = Math.max(1, ...S.P.map(p => p.x1 || 0)); const out = [];
    for (const r of S.righe) { let riga = '';
      for (const p of r.el) { const col = Math.round(Math.max(0, p.x0) / X * 110), w = formaParola(p.t); if (riga.length < col) riga += ' '.repeat(col - riga.length); else if (riga) riga += ' '; riga += w; }
      if (riga.trim()) out.push(riga.replace(/\s+$/, '')); }
    return [`Forma della busta (Soldirini ${versione}${tipo ? ', ' + tipo : ''}): cifre = 9, parole nascoste = Xxx`,
      `Trovate: ${trovate.join(', ') || 'nessuna'}. Non trovate: ${mancano.join(', ') || 'nessuna'}.`, '', ...out].join('\n');
  }
  g.BusteCalc={formaBusta,formaParola,unisciNumeri,struttura,analizzaBusta,analizzaCedolino,suggerisci,numIt,numeriIn,ALTRI_DATI};
})(typeof window!=='undefined'?window:globalThis);
