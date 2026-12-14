'use strict';
// ================= Soldirini 37 · S1: dividere per prodotti la spesa arrivata dalla banca =================
// Piano: report/01-sviluppo-piano-scontrino-prodotti-2026-12-13.md (approvato da Ste il 13/12); schermate e testi di 02
// (consegne/02-scontrino-prodotti.md); privacy di 03 (consegne/03-scontrino-prodotti.md, P1-P8).
// Qui solo i conti, senza interfaccia (si provano anche in Node): righe dei prodotti dalle due letture di scontrino.js,
// unione delle letture A e B, gruppo di ogni riga da un elenco di parole fisso, divisione per categoria.
// Regola chiave: la somma delle parti è SEMPRE l'importo della banca; quello che non si riconosce resta nella categoria della spesa («Il resto»).
// P4: righe con codice fiscale, carta, tessera, punti, IVA, pagamento e intestazione non diventano mai righe.
(function(g){
const r2=v=>Math.round(v*100)/100;
const cent=v=>Math.round(v*100);
const MAXN=40; // P5: nome della riga al massimo 40 caratteri

// ---------------- righe di una lettura ----------------
// prezzo in fondo alla riga (con il meno per gli sconti); dopo il prezzo al massimo due segni sporchi della lettura
const IMP=/(-?)\s?(\d{1,3})\s?[,.]\s?(\d{2})\s*[A-Z§|\][}{!:;°'"~.\-]{0,2}\s*$/;
const INIZIO=/DESCRIZ|PREZZO\s*\(?€?|\bEURO\b\s*$/;
const SUB=/SUB\s*-?\s*T[O0]T/;
const FINE=/\bT[O0Q]T[A4]L[E3]\b|PAGAMENTO|IMPORTO\s+PAGATO|CONTANT|\bRESTO\b|NUMERO\s+PEZZI|\bPEZZI\b/;
// P4: mai mostrate. «CARTA» solo con numeri o asterischi (CARTA IGIENICA è un prodotto)
const ESCLUSE=/\bC\.?\s?F\.?(?=[\s:.]|$)|COD(?:ICE|\.)?\s*FISC|[A-Z]{6}\s?\d{2}\s?[A-Z]\s?\d{2}\s?[A-Z]\s?\d{3}\s?[A-Z]|\bCARTA\b.*(?:\*|\d{4}|CREDIT|DEBIT|PAGAM)|\*{2,}|TESSER|PUNTI|FIDELITY|FEDELTA|DI\s+CUI|\bIVA\b|P\.?\s?IVA|BANCOMAT|\bPOS\b|ELETTRONIC|\d{7,}/;
const SCONTO=/SCONT|BUONO|COUPON|PROMO|OFFERTA|RIDUZ|ABBUON|-\s*\d+\s?%/;
const GENERALE=/BUONO|COUPON|SCONTO\s+(SU\s+)?(TOT|SPESA|CASSA|FEDEL)/;
const DETT=/\d\s*[X×]\s*\d|\bKG\b|EUR\s*\/|€\s*\//;
// testo di una lettura → [{d, v, tipo}] con tipo 'p' prodotto, 's' sconto sotto il prodotto prima, 'g' sconto o buono generale
function righe(testo){const R=String(testo||'').toUpperCase().split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  let i=R.findIndex(r=>INIZIO.test(r)&&!IMP.test(r));i=i<0?0:i+1;
  const out=[];let dopoSub=false;
  for(;i<R.length;i++){let r=R[i];if(FINE.test(r)&&!SUB.test(r))break;if(SUB.test(r)){dopoSub=true;continue;}
    if(ESCLUSE.test(r))continue;
    const m=IMP.exec(r);if(!m)continue;
    let v=+(m[2]+'.'+m[3]);if(!(v>0)||v>999)continue;
    let d=r.slice(0,m.index).replace(/\s+\d{1,2}\s?%\s*$/,'').replace(/[^A-Z0-9]+$/,'').replace(/^[^A-Z0-9]+/,'').replace(/^(?:\S{1,2}\s+)+(?=[A-Z]{3})/,'').replace(/\s+/g,' ').trim();
    const sc=!!m[1]||SCONTO.test(r);
    if(dopoSub){if(sc)out.push({d:d.slice(0,MAXN),v:-v,tipo:'g'});continue;} // dopo il SUBTOTALE contano solo sconti e buoni sul totale
    if(sc){out.push({d:d.slice(0,MAXN),v:-v,tipo:GENERALE.test(r)||!out.some(x=>x.tipo==='p')?'g':'s'});continue;}
    if(DETT.test(r)&&!/[A-Z]{4,}/.test(d.replace(/\bEUR\b|\bKG\b/g,'')))continue; // «2 x 0,99», «0,890 kg x 2,00 EUR/kg»: non è un prodotto
    if(!/[A-Z]{2,}/.test(d))continue; // senza un nome non è una riga
    out.push({d:d.slice(0,MAXN),v,tipo:'p'});}
  return out;}
const somma=L=>r2(L.reduce((s,x)=>s+x.v,0));

// distanza tra due nomi (0 uguali … 1 diversi), per appaiare le righe delle due letture
function dist(a,b){if(a===b)return 0;const n=a.length,m=b.length;if(!n||!m)return 1;let p=[...Array(m+1).keys()];
  for(let i=1;i<=n;i++){const q=[i];for(let j=1;j<=m;j++)q[j]=Math.min(p[j]+1,q[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=q;}return p[m]/Math.max(n,m);}
// unione delle letture A e B: se una torna con il totale dello scontrino si usa quella; altrimenti righe appaiate per nome
// e, dove i prezzi non coincidono, la combinazione che fa tornare il totale; se nessuna torna, quelle righe restano «da controllare»
function unisci(A,B,tot){A=A||[];B=B||[];const ok=L=>tot!=null&&L.length&&cent(somma(L))===cent(tot);
  if(ok(A))return A.map(x=>({...x,incerta:false}));if(ok(B))return B.map(x=>({...x,incerta:false}));
  const base=A.length>=B.length?A:B,altra=base===A?B:A,usate=new Set();
  const U=base.map(a=>{let m=-1,bd=0.35;altra.forEach((b,j)=>{if(usate.has(j)||b.tipo!==a.tipo)return;const q=dist(a.d,b.d);if(q<=bd){bd=q;m=j;}});if(m>=0)usate.add(m);return {a,b:m>=0?altra[m]:null};});
  const dub=U.filter(u=>u.b&&cent(u.b.v)!==cent(u.a.v)).slice(0,10);
  if(tot!=null)for(let k=1;k<(1<<dub.length);k++){const scelta=u=>{const i=dub.indexOf(u);return i>=0&&(k>>i)&1?u.b:u.a;};
    if(cent(U.reduce((s,u)=>s+scelta(u).v,0))===cent(tot))return U.map(u=>({...scelta(u),incerta:false}));}
  return U.map(u=>({...u.a,incerta:!!(u.b&&cent(u.b.v)!==cent(u.a.v))||(tot!=null&&!u.b&&altra.length>0)}));}

// ---------------- gruppo di una riga (elenco di parole fisso) ----------------
// radice = inizio di una parola; «=PAROLA» = parola intera. L'ordine conta: animali e bimbi prima, il cibo per ultimo.
const GRUPPI=[
  ['animali','🐾','animali',['CROCCH','LETTIER','GATT','=CANE','=CANI','CUCCIOL','MANGIM','PETFOOD','=PET','SNACK CANE','OSSO CANE']],
  ['bimbi','👶','bimbi',['PANNOLIN','OMOGEN','BIBERON','CIUCC','NEONAT','=BABY','LATTE CRESC','LATTE POLV','PAPPA','SALVIETT BIMB','BIMB']],
  ['casa','🧽','casa e pulizia',['DETERS','DETERG','=DET','CANDEGG','AMMORB','SGRASS','ANTICALC','BRILLANT','PAVIMENT','LAVASTOV','LAVATRIC','LAVAPIAT','LAVAPAV',
    '=PIATTI','SPUGN','=PANNO','=PANNI','STROFIN','CARTA IG','IGIENIC','=CARTA CUCINA','ROTOL','SCOTTEX','TOVAGL','SACCH','SHOPPER','=BUSTE','ALLUMIN','PELLICOL',
    'CARTA FORNO','STOVIGL','INSETTIC','PROFUMAT','DEODORANTE AMB','CANDEL','=PILE','BATTERI','LAMPAD','=ALCOOL','BUCATO','SCOPA','GUANTI','STRACC','=WC','ANTIGRASS','CANDEGGINA']],
  ['persona','🧴','cura della persona',['SHAMP','BAGNOSCH','=DOCCIA','DOCCIASCH','DENTIF','SPAZZOLIN','COLLUT','DEODOR','=DEO','SAPON','RASOI','SCHIUMA BARB','ASSORB','SALVASLIP',
    'TAMPON','=BALSAMO','COTTON','CEROTT','STRUCC','SMALTO','LACCA','=GEL','DISCHETT','FAZZOL','SALVIETT','CREMA MANI','CREMA VISO','CREMA CORPO','DOPOBARBA','PROFUMO']],
  ['cibo','🍎','cibo',['PANE','PANIN','PASTA','SPAGH','PENNE','FUSILL','RIGATON','MACCHER','RISO','FARIN','LATTE','YOG','MOZZ','FORMAG','GRANA','PARMIG','PECOR','RICOTT','BURRO',
    'UOVA','UOVO','PROSC','SALAM','MORTAD','WURST','BRESAOL','SPECK','COTTO','CRUDO','POLLO','TACCH','MANZO','MAIAL','VITELL','CARNE','MACINAT','SALSICC','HAMBUR',
    'PESCE','TONNO','SALMON','MERLUZ','GAMBER','ACCIUG','SGOMBR','FRUTT','MELE','=MELA','PERE','=PERA','BANAN','ARANC','LIMON','MANDARIN','CLEMENT','KIWI','=UVA',
    'FRAGOL','PESCH','ALBICOC','ANANAS','VERDUR','INSAL','LATTUG','POMOD','PATAT','CAROT','ZUCCH','MELANZ','PEPERON','CIPOLL','AGLIO','SPINAC','BROCCOL','CAVOL',
    'FINOCCH','FUNGH','LEGUM','FAGIOL','=CECI','LENTICCH','PISELL','OLIO','ACETO','=SALE','ZUCCHER','CAFF','=THE','=TE','TISAN','CACAO','CIOCC','NUTELL','MARMELL',
    'CONFETT','MIELE','BISC','FROLL','CRACKER','GRISS','FETTE','MERENDIN','TORTA','PANETT','PANDOR','CORNETT','BRIOCH','CEREAL','MUESLI','GELAT','SURGEL','PIZZ',
    'PASSAT','PELATI','=SUGO','PESTO','MAIONES','KETCHUP','SENAPE','SPEZI','=DADO','BRODO','ACQUA','BIRRA','=VINO','SPUMANT','PROSECC','SUCCO','BIBIT','BEVAND',
    'COLA','PATATIN','SNACK','NOCCIOL','MANDORL','=NOCI','ARACHID','PISTACC','OLIVE','CAPPER','TOAST','PIADIN','TRAMEZZ','GNOCCH','TORTELL','RAVIOL','LASAGN',
    'FOCACC','SFOGLI','LIEVIT','PANNA','BUDIN','STRACCHIN','GORGONZ','EMMENT','FONTIN','ASIAGO','PROVOL','SCAMORZ','CRESCENZ','=FETA','KEFIR','INSALAT','ORTAGG']]];
const parole=n=>String(n||'').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Z0-9]+/g,' ').trim();
function trova(testo,radici){const t=' '+parole(testo)+' ';
  return radici.some(r=>r[0]==='='?t.includes(' '+r.slice(1)+' '):t.includes(' '+r));}
// 'cibo' | 'casa' | 'persona' | 'bimbi' | 'animali' | '' (non riconosciuta)
function gruppo(nome){for(const [k,,,R] of GRUPPI)if(trova(nome,R))return k;return '';}
const INFO=Object.fromEntries(GRUPPI.map(([k,ico,nome])=>[k,{ico,nome}]));

// ---------------- da gruppo a categoria ----------------
// di partenza: cibo, persona, bimbi, animali → categoria della spesa (Supermercato); casa → 🏠 Casa e bollette.
// Una scelta propria delle spese con un nome adatto prende il suo gruppo (come categoriaDa di scontrino.js con D-180).
const NOMI_SCELTE={animali:['ANIMAL','=CANE','=CANI','GATT','=PET','CUCCIOL'],bimbi:['BIMB','BAMBIN','FIGL','NEONAT','=BABY'],
  persona:['IGIEN','=CURA','PERSONA','BELLEZZ','COSMET'],casa:['PULIZ','DETERS','CASALING'],cibo:['ALIMENT','=CIBO']};
function categoria(grp,catSpesa,scelte){if(!grp)return catSpesa;
  for(const s of scelte||[])if(s&&s.nome&&trova(s.nome,NOMI_SCELTE[grp]||[]))return 'sc:'+s.id;
  return grp==='casa'?'casa':catSpesa;}

// ---------------- divisione ----------------
// R = righe dell'interfaccia [{id, d, v, tipo, grp, cat, incerta, tolta}]; imp = importo della banca; tot = totale dello scontrino (o null)
// → {parti:[{cat, importo, righe, gruppi:{grp:importo}}], resto, somma, stato, ok}
// sconti sotto un prodotto: si tolgono da quel prodotto; buoni e sconti generali: in proporzione tra le parti, l'avanzo nella categoria della spesa
function dividi(R,imp,tot,catSpesa){const P=new Map(),netto=new Map();let ultimo=null,gen=0;
  for(const x of R){if(x.tolta)continue;
    if(x.tipo==='p'){netto.set(x,x.v);ultimo=x;}
    else if(x.tipo==='s'&&ultimo)netto.set(ultimo,netto.get(ultimo)+x.v);
    else gen+=x.v;}
  const parte=c=>{if(!P.has(c))P.set(c,{cat:c,netto:0,righe:[],gruppi:{}});return P.get(c);};
  parte(catSpesa);
  for(const [x,v] of netto){const p=parte(x.cat||catSpesa);p.netto+=v;p.righe.push(x);if(x.grp&&x.grp!=='cibo'&&p.cat===catSpesa&&x.grp!=='casa')p.gruppi[x.grp]=r2((p.gruppi[x.grp]||0)+v);}
  const lordo=[...P.values()].reduce((s,p)=>s+p.netto,0),sommaRighe=r2(lordo+gen);
  // buoni generali in proporzione (in centesimi), l'avanzo nella categoria della spesa
  for(const p of P.values())p.importo=r2(p.netto+(lordo>0?Math.round(gen*100*p.netto/lordo)/100:0));
  const altre=[...P.values()].filter(p=>p.cat!==catSpesa),fuori=r2(altre.reduce((s,p)=>s+p.importo,0));
  const sp=P.get(catSpesa);sp.importo=r2(imp-fuori);
  // «Il resto» (02 §3.2): quello che nella categoria della spesa non viene da una riga riconosciuta (righe senza categoria, non lette, differenze)
  const f=lordo>0?(lordo+gen)/lordo:1,ricon=r2(sp.righe.filter(x=>x.grp).reduce((s,x)=>s+netto.get(x)*f,0));
  const resto=r2(sp.importo-ricon);
  const stato=cent(sommaRighe)>cent(imp)?'S4':tot!=null&&cent(tot)!==cent(imp)?'S2':cent(sommaRighe)!==cent(tot!=null?tot:imp)?'S3':'S1';
  const parti=[sp,...altre.filter(p=>p.righe.length).sort((a,b)=>b.importo-a.importo)];
  return {parti,resto:Math.max(0,resto),somma:sommaRighe,stato,ok:stato!=='S4'&&parti.every(p=>p.importo>=0)};}
// righe lette → righe dell'interfaccia (gruppo e categoria proposti)
function prepara(L,catSpesa,scelte){return (L||[]).map((x,i)=>{const grp=x.tipo==='p'?gruppo(x.d):'';return {id:'r'+i,d:String(x.d||'').slice(0,MAXN),v:x.v,tipo:x.tipo,grp,cat:x.tipo==='p'?categoria(grp,catSpesa,scelte):catSpesa,incerta:!!x.incerta,tolta:false};});}

g.Prodotti={righe,unisci,gruppo,categoria,dividi,prepara,somma,INFO,MAXN};
})(typeof window!=='undefined'?window:globalThis);
