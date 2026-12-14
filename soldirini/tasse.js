'use strict';
// ================= Soldirini v5 · tasse, CU, cestino, storico, blocco, promemoria =================
const CAT_NOMI={occasionale:'Prestazione occasionale',sportivo:'Compenso sportivo',altro:'Altro',piva:'Partita IVA'}; // v26: «Partita IVA» fuori dalla stima IRPEF (04 t91 §1.1)
const CAT_INFO={occasionale:'Ritenuta del 20% (puoi cambiarla qui sopra).',sportivo:'Nessuna ritenuta finché il totale dell’anno di tutte le società sportive resta sotto i 15.000 €; sulla parte oltre si applica la percentuale qui sopra.',altro:'Usa la percentuale che scrivi qui sopra.',piva:'Con il forfettario di solito non c’è ritenuta: lascia 0 %. Questi compensi contano nella stima della partita IVA, in Tasse, e non nell’IRPEF.'};
const catOf=p=>p?.ore?.categoria||'occasionale';
const itNumParse=s=>{s=String(s??'').trim().replace(/[€\s]/g,'');if(!s)return 0;if(/,\d{1,2}$/.test(s))s=s.replace(/\./g,'').replace(',','.');else if(/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');return +s||0;};
const dIt=s=>s?parseYmd(s).toLocaleDateString('it-IT'):'';

// ---------- soglie per tipo di compenso ----------
SOGLIE_DEF=function(){return [
  {id:'sport15',nome:'Compensi sportivi · esenzione IRPEF',limite:15000,cat:'sportivo'},
  {id:'sport5',nome:'Compensi sportivi · contributi INPS',limite:5000,cat:'sportivo'},
  {id:'occ5',nome:'Prestazioni occasionali · contributi INPS',limite:5000,cat:'occasionale'}];};
function soglieMigr(){const I=impost();if(I.soglie.some(s=>s.id==='sport15'))return;const old=Object.fromEntries(I.soglie.map(s=>[s.id,s.limite]));
  I.soglie=SOGLIE_DEF();if(old.sport)I.soglie[0].limite=old.sport;if(old.occ)I.soglie[2].limite=old.occ;}
const soglia=id=>impost().soglie.find(s=>s.id===id)?.limite??(id==='sport15'?15000:5000);

// ---------- ritenuta dei compensi sportivi: solo oltre i 15.000 € dell'anno ----------
const _soldiOre=soldiOre;let SPC={k:'',m:{}};
// 24c.35 (04 t81 §2.3): un solo contatore all'anno per i compensi sportivi. Entrano anche i lavori «Sportivo dilettante» (StipCalc.lordiSport,
// nel mese dello stipendio); nello stesso mese prima i lavori (ord 'AAAA-MM0…'), poi i progetti (ord 'AAAA-MM1…', come prima per data)
function sportProgetti(){const L=[];for(const e of eventi()){if(!e.ore)continue;const p=prog(e.pid);if(!p||catOf(p)!=='sportivo')continue;const s=_soldiOre(e);
    const mi=meseIncasso(e.pid,e.data.slice(0,7),'o');L.push({id:e.id,y:mi.slice(0,4),ord:mi+'1'+e.data+(e.created||0),lordo:s.lordo,pct:s.rp});}return L;}
const lavoriSport=(y,escludi)=>typeof window.lordiLavoriSport==='function'?window.lordiLavoriSport(y,escludi):[]; // stipendio.js
// voci dello stesso anno per la stima di un lavoro sportivo (tutte tranne quelle del lavoro stesso)
window.vociSport=(y,escludi)=>lavoriSport(y,escludi).concat(sportProgetti().filter(x=>x.y===String(y)).map(x=>({ord:x.ord,lordo:x.lordo})));
function sportMap(){
  const k=DB.meta.seq+'|'+Object.keys(D().eventi).length+'|'+soglia('sport15');if(SPC.k===k)return SPC.m;
  const P=sportProgetti();const L=P.concat([...new Set(P.map(x=>x.y))].flatMap(y=>lavoriSport(y,null)));
  L.sort((a,b)=>a.ord.localeCompare(b.ord));const T=soglia('sport15');const cum={};const m={};
  for(const x of L){const b=cum[x.y]||0,a=b+x.lordo;cum[x.y]=a;if(x.id)m[x.id]=r2(Math.max(0,a-Math.max(T,b))*x.pct/100);}
  SPC={k,m};return m;
}
soldiOre=function(e){const s=_soldiOre(e);if(!e.ore)return s;const p=prog(e.pid);if(catOf(p)!=='sportivo')return s;
  const rit=sportMap()[e.id]??0;return {...s,rit,netto:r2(s.lordo-rit),rp:s.lordo?Math.round(rit/s.lordo*10000)/100:0,pct:s.rp};};

// ---------- soglie dell'anno ----------
soglieAnno=function(y){const A=aggrega(y);const lordo={};for(const t of Object.values(A.per)){const c=catOf(t.p);lordo[c]=r2((lordo[c]||0)+t.lordo);}
  return impost().soglie.map(s=>({...s,usato:lordo[s.cat]||0}));};
soglieHtml=function(y){
  const A=aggrega(y);const lordo={};for(const t of Object.values(A.per)){if(!t.lordo)continue;const c=catOf(t.p);lordo[c]=r2((lordo[c]||0)+t.lordo);}
  const altri=Object.values(A.per).filter(t=>t.lordo&&catOf(t.p)==='altro').map(t=>t.p.nome);
  let h=`<div class="kv big" style="padding-top:0"><span>Compensi lordi ${y}</span><b>${eur(A.tot.lordo)}</b></div>
    <p class="muted sm" style="margin:2px 0 6px">Prima della ritenuta, <b>rimborsi spese esclusi</b> (${eur(A.tot.rimb)} a parte). Contati nell’anno in cui vieni pagato.</p>`+
    Object.entries(lordo).map(([c,v])=>`<div class="kv"><span>${CAT_NOMI[c]}</span><b>${eur(v)}</b></div>`).join('');
  h+=soglieAnno(y).filter(s=>lordo[s.cat]!==undefined||s.cat==='occasionale').map(s=>{const pc=s.limite?s.usato/s.limite*100:0;const cls=pc>=100?'bad':pc>=80?'warn':'';
    return `<div class="soglia ${cls}"><div class="sh"><b>${esc(s.nome)}</b><span>${eur(s.usato)} di ${eur(s.limite)}</span></div><div class="meter"><i style="width:${Math.min(100,pc).toFixed(1)}%"></i></div><small>${pc>=100?'Soglia superata: parlane con il commercialista.':pc>=80?`Sei all’${Math.round(pc)}%: ti mancano ${eur(s.limite-s.usato)}.`:`Ti mancano ${eur(s.limite-s.usato)}.`}</small></div>`;}).join('');
  if(altri.length)h+=`<div class="note">${esc(altri.join(', '))}: tipo “Altro”, non conta nelle soglie. Se è una prestazione occasionale o un compenso sportivo, cambialo nel progetto.</div>`;
  return h+'<p class="muted sm">Il tipo di compenso si sceglie in ogni progetto. Importi delle soglie modificabili in Progetti → Impostazioni: verificali con il commercialista.</p>';
};

// ---------- elenco dei pagamenti e delle attività dell'anno ----------
function elencoPagamenti(y){
  const out=[];
  for(const ym of [...new Set(eventi().map(e=>e.data.slice(0,7)))].sort()){
    for(const [pid,t] of Object.entries(riepilogo(ym).per)){if(!t.n)continue;
      for(const [tp,val] of [['o',t.lordo],['r',t.rimb]]){if(!val)continue;const mi=meseIncasso(pid,ym,tp);if(!mi.startsWith(y))continue;
        const g=pagamenti()[`${pid}|${ym}|${tp}`];
        out.push({pid,p:t.p,ym,tp,mi,data:pagOk(g)?g.data:null,ore:tp==='o'?t.ore:0,lordo:tp==='o'?t.lordo:0,rit:tp==='o'?t.rit:0,netto:tp==='o'?t.netto:0,rimb:tp==='r'?t.rimb:0,km:tp==='r'?t.km:0});}}}
  return out.sort((a,b)=>(a.data||a.mi+'-99').localeCompare(b.data||b.mi+'-99')||a.p.nome.localeCompare(b.p.nome));
}
const quandoPag=it=>it.data?dIt(it.data):`previsto ${it.mi.slice(5)}/${it.mi.slice(0,4)}`;
function attivitaAnno(y){
  const ok=new Set(elencoPagamenti(y).map(i=>`${i.pid}|${i.ym}|${i.tp}`));
  return eventiDel(e=>ok.has(`${e.pid}|${e.data.slice(0,7)}|o`)||ok.has(`${e.pid}|${e.data.slice(0,7)}|r`)).map(e=>{
    const ym=e.data.slice(0,7),o=ok.has(`${e.pid}|${ym}|o`),r=ok.has(`${e.pid}|${ym}|r`);const s=soldiOre(e);const p=prog(e.pid);
    const rate=p.rimborso?.attivo?(+meseExtra(e.pid,ym).tariffa||0):0;
    const rimb=r?r2(kmOf(e)*rate+(e.spese||[]).reduce((a,x)=>a+(+x.importo||0),0)):0;
    return {e,p,data:e.data,att:etichetta(e),orari:e.ore?(isFisso(e)?'compenso fisso':(e.fasce||[]).map(f=>f.da+'–'+f.a).join(' ')):'',ore:o?s.ore:0,km:r?kmOf(e):0,lordo:o?s.lordo:0,rit:o?s.rit:0,netto:o?s.netto:0,rimb};});
}

// ---------- resoconto completo per il commercialista (PDF + CSV) ----------
function pagineReport(y){
  const pr=D().profilo;const A=aggrega(y);const items=elencoPagamenti(y);const att=attivitaAnno(y);
  const W=714,TOP=46,AV=1123-TOP-56,RH=18;const pages=[];let box,used=AV+1;
  const nuova=()=>{const pg=newPage();box=el('div',`position:absolute;left:40px;top:${TOP}px;width:${W}px;font-family:system-ui,Arial,sans-serif;color:#111;font-size:8.4pt;line-height:1.25`);pg.appendChild(box);pages.push(pg);used=0;};
  const put=(html,h)=>{if(used+h>AV)nuova();box.insertAdjacentHTML('beforeend',html);used+=h;};
  const row=(cols,vals,st='')=>`<div style="display:grid;grid-template-columns:${cols.map(c=>c.w+'px').join(' ')};height:${RH}px;align-items:center;border-bottom:1px solid #d8dedc;${st}">${vals.map((v,i)=>`<span style="overflow:hidden;white-space:nowrap;text-overflow:ellipsis;padding:0 4px;text-align:${cols[i].al||'left'}">${v}</span>`).join('')}</div>`;
  const sezione=(titolo,cols,rows,foot,nota)=>{
    put(`<div style="font:700 11.5pt system-ui,Arial;color:#2a2c30;margin:14px 0 4px">${titolo}</div>`+(nota?`<div style="color:#555;margin-bottom:4px">${nota}</div>`:''),nota?44:32);
    const head=row(cols,cols.map(c=>`<b>${c.t}</b>`),'background:#ecebe8;border-bottom:1.5px solid #2a2c30');put(head,RH);
    for(const r of rows){if(used+RH>AV){nuova();put(head,RH);}put(row(cols,r),RH);}
    if(foot)put(row(cols,foot.map(v=>`<b>${v}</b>`),'background:#f3f6f5;border-bottom:1.5px solid #2a2c30'),RH);
  };
  nuova();
  put(`<div style="font:700 17pt system-ui,Arial;color:#2a2c30">Riepilogo compensi e rimborsi ${y}</div>
    <div style="margin:3px 0 2px;font-size:9.5pt">${esc([pr.nome,pr.cognome].filter(Boolean).join(' '))}${pr.cf?' · C.F. '+esc(pr.cf):''}</div>
    <div style="color:#444">Conteggio per <b>data di pagamento</b> (principio di cassa): se il pagamento non è segnato si usa il mese previsto per il progetto. Compensi e ritenute sono separati dai <b>rimborsi spese</b>: come contano lo trovi in fondo.</div>`,78); // 24c.64 (M5): tolto «che non sono reddito» · 24c.65 (D-012, scelta di Ste): tolto «creato con Soldirini il …»
  const ps=Object.values(A.per).filter(t=>t.lordo||t.rimb);
  sezione('1 · Per committente',[{t:'Committente',w:148},{t:'Tipo',w:130},{t:'Ore',w:46,al:'right'},{t:'Lordo',w:78,al:'right'},{t:'Ritenuta',w:74,al:'right'},{t:'Netto',w:78,al:'right'},{t:'Rimborsi spese',w:80,al:'right'},{t:'Incassato',w:80,al:'right'}],
    ps.map(t=>[esc(t.p.nome),t.p.ore.attivo?CAT_NOMI[catOf(t.p)]+(t.p.ore.attivo&&catOf(t.p)!=='sportivo'?` ${nf(t.p.ore.ritenuta)}%`:''):'Solo rimborsi',t.ore?nf(t.ore):'',eur(t.lordo),eur(t.rit),eur(t.netto),eur(t.rimb),eur(r2(t.netto+t.rimb))]),
    ['Totale','',nf(A.tot.ore),eur(A.tot.lordo),eur(A.tot.rit),eur(A.tot.netto),eur(A.tot.rimb),eur(r2(A.tot.netto+A.tot.rimb))]);
  const sg=soglieAnno(y).filter(s=>s.usato||s.cat==='occasionale');
  sezione('2 · Soglie',[{t:'Soglia',w:360},{t:'Compensi lordi',w:120,al:'right'},{t:'Limite',w:110,al:'right'},{t:'Stato',w:124}],
    sg.map(s=>[esc(s.nome),eur(s.usato),eur(s.limite),s.usato>s.limite?'<b style="color:var(--err)">superata</b>':`mancano ${eur(s.limite-s.usato)}`]));
  sezione(`3 · Elenco pagamenti ${y}`,[{t:'Pagato il',w:96},{t:'Committente',w:134},{t:'Mese lavorato',w:84},{t:'Voce',w:94},{t:'Lordo',w:76,al:'right'},{t:'Ritenuta',w:70,al:'right'},{t:'Netto',w:78,al:'right'},{t:'Rimborso',w:82,al:'right'}],
    items.map(i=>[quandoPag(i),esc(i.p.nome),MESI[+i.ym.slice(5)-1].slice(0,3)+' '+i.ym.slice(0,4),i.tp==='o'?'Compensi':'Rimborso spese',i.lordo?eur(i.lordo):'',i.rit?eur(i.rit):'',i.netto?eur(i.netto):'',i.rimb?eur(i.rimb):'']),
    ['Totale','','','',eur(A.tot.lordo),eur(A.tot.rit),eur(A.tot.netto),eur(A.tot.rimb)],'“previsto”: pagamento non ancora segnato, contato nel mese in cui di solito arriva.');
  sezione('4 · Dettaglio attività',[{t:'Data',w:62},{t:'Committente',w:104},{t:'Attività',w:150},{t:'Orari',w:94},{t:'Ore',w:34,al:'right'},{t:'Km',w:40,al:'right'},{t:'Lordo',w:60,al:'right'},{t:'Ritenuta',w:56,al:'right'},{t:'Netto',w:58,al:'right'},{t:'Rimborso',w:56,al:'right'}],
    att.map(a=>[dIt(a.data),esc(a.p.nome),esc(a.att),esc(a.orari),a.ore?nf(a.ore):'',a.km?nf(a.km,1):'',a.lordo?nf(a.lordo,2):'',a.rit?nf(a.rit,2):'',a.netto?nf(a.netto,2):'',a.rimb?nf(a.rimb,2):'']));
  put(`<div style="color:#555;margin-top:12px">Compensi sportivi: ritenuta calcolata solo sulla parte oltre ${eur(soglia('sport15'))} dell’anno (somma di tutti i compensi sportivi). Il rimborso del mese può comprendere anche spese inserite a mano (pedaggi, pasti…), quindi la somma del dettaglio può differire di poco dall’elenco pagamenti.</div>`,46);
  // 24c.64 (M5, 04 e 07): rimborsi per tipo e confronto con le CU, al posto di «Dati inseriti dall’utente: da verificare con le Certificazioni Uniche.»
  {const F=frasiRimborsiPdf(ps);put(`<div style="color:#555;margin-top:6px">${F.map(f=>`<div style="margin-top:3px">${esc(f)}</div>`).join('')}</div>`,12+F.length*30);}
  pages.forEach((pg,i)=>pg.appendChild(el('div',`position:absolute;left:40px;right:40px;bottom:22px;font:8pt system-ui,Arial;color:#777;display:flex;justify-content:space-between`,`<span>${esc([pr.nome,pr.cognome].filter(Boolean).join(' '))} · Riepilogo ${y}</span><span>pagina ${i+1} di ${pages.length}</span>`)));
  return pages;
}
pdfAnnoBytes=async function(y){return {bytes:await pagesToPdf(pagineReport(y)),name:`Riepilogo ${y} per il commercialista.pdf`};};
// 24c.12 (E11 di 03, OWASP CSV injection): un testo che comincia con = + - @ tabulazione o a capo prende un apostrofo davanti,
// così il foglio di calcolo non lo legge come formula. I numeri (anche negativi, "-12,5") restano numeri.
function cellaSicura(t){return /^[=+\-@\t\r\n]/.test(t)&&!/^[+-]?\d+(,\d+)?$/.test(t)?"'"+t:t;}
window.cellaSicura=cellaSicura;
function csvAnno(y){
  const A=aggrega(y);const n=v=>v?String(r2(v)).replace('.',','):'';const q=s=>`"${cellaSicura(String(s??'')).replace(/"/g,'""')}"`;
  const L=[[`Riepilogo ${y} – ${[D().profilo.nome,D().profilo.cognome].filter(Boolean).join(' ')}`],[],['PER COMMITTENTE'],['Committente','Tipo','Ore','Lordo','Ritenuta','Netto','Rimborsi spese','Incassato']];
  for(const t of Object.values(A.per).filter(t=>t.lordo||t.rimb))L.push([t.p.nome,t.p.ore.attivo?CAT_NOMI[catOf(t.p)]:'Solo rimborsi',n(t.ore),n(t.lordo),n(t.rit),n(t.netto),n(t.rimb),n(t.netto+t.rimb)]);
  L.push(['Totale','',n(A.tot.ore),n(A.tot.lordo),n(A.tot.rit),n(A.tot.netto),n(A.tot.rimb),n(A.tot.netto+A.tot.rimb)],[],['ELENCO PAGAMENTI'],['Pagato il','Committente','Mese lavorato','Voce','Lordo','Ritenuta','Netto','Rimborso']);
  for(const i of elencoPagamenti(y))L.push([quandoPag(i),i.p.nome,monthName(i.ym),i.tp==='o'?'Compensi':'Rimborso spese',n(i.lordo),n(i.rit),n(i.netto),n(i.rimb)]);
  L.push([],['DETTAGLIO ATTIVITÀ'],['Data','Committente','Attività','Orari','Ore','Km','Lordo','Ritenuta','Netto','Rimborso']);
  for(const a of attivitaAnno(y))L.push([dIt(a.data),a.p.nome,a.att,a.orari,n(a.ore),n(a.km),n(a.lordo),n(a.rit),n(a.netto),n(a.rimb)]);
  return '﻿'+L.map(r=>r.map(q).join(';')).join('\r\n');
}

// ---------- tasse: quanto mettere da parte ----------
const SCAGLIONI=y=>(+y>=2026?[[28000,23],[50000,33],[Infinity,43]]:[[28000,23],[50000,35],[Infinity,43]]);
function irpef(x,y){let t=0,prev=0;for(const [lim,al] of SCAGLIONI(y)){if(x>prev)t+=(Math.min(x,lim)-prev)*al/100;prev=lim;}return t;}
const tasseImp=y=>{const I=impost();I.tasse=I.tasse||{};return Object.assign({altri:'',add:2.5},I.tasse[y]||{});};
const cuList=y=>Object.values(D().cu||{}).filter(c=>!c.deleted&&(!y||String(c.anno)===String(y))).sort((a,b)=>(a.tipo+a.comm).localeCompare(b.tipo+b.comm));
function stimaTasse(y){
  const A=aggrega(y);const T=tasseImp(y);const by={occasionale:0,sportivo:0,altro:0};
  for(const t of Object.values(A.per))by[catOf(t.p)]=r2(by[catOf(t.p)]+t.lordo);
  // 24c.56 (04 §5 n. 2): i lavori «Sportivo dilettante» sono compensi sportivi, con le loro ritenute, come nel 730
  let X=null;try{X=raccolta730(y);}catch(e){X=null;}
  if(X&&X.sportL)by.sportivo=r2(by.sportivo+X.sportL);
  const dip=cuList(y).filter(c=>c.tipo==='dipendente'&&!c.sport); // 24c.42 · D-188 n. 15 (domanda 51 A): la CU dei compensi sportivi non si somma due volte
  const altri=dip.length?dip.reduce((a,c)=>a+(+c.p1||0),0):itNumParse(T.altri);
  const sportEcc=Math.max(0,by.sportivo-soglia('sport15'));
  const imp=r2(by.occasionale+by.altro+sportEcc);
  const t=new Date();const mesiRest=String(t.getFullYear())===String(y)?12-t.getMonth():12;
  const addP=r2(imp*(+String(T.add).replace(',','.')||0)/100),rit=r2(Object.values(A.per).filter(t=>catOf(t.p)!=='piva').reduce((a,t)=>a+(+t.rit||0),0)+(X?X.ritSport:0)); // v26: la ritenuta dei progetti «Partita IVA» non si scala dall'IRPEF (04 t91 §1.2)
  // 24c.56 (A1, 04 R-DP-1/2): con lavori o pensione nell'app, la stessa stima del 730 fatta con e senza i compensi; la differenza
  // (IRPEF netta − cuneo − integrativo che spettano) è l'IRPEF in più. Campo a mano e CU non si usano (sono già i redditi dell'app)
  if(X&&(X.dati.lavori.length||X.dati.pensione)&&window.StipCalc&&StipCalc.stima730){
    const netto=S=>S.netta-S.cuneo.spetta-S.ti.spetta;
    const senza=StipCalc.stima730(Object.assign({},X.dati,{progetti:{R:0,rit:0}}));
    const con=X.dati.progetti.R>0?StipCalc.stima730(X.dati):senza;
    const irp=imp>0?r2(netto(con)-netto(senza)):0,add=imp>0?addP:0;
    return {A,by,altri:senza.R,daApp:true,daCU:false,sportEcc,imp,irpL:irp,detr:0,irp,add,rit,saldo:r2(irp+add-rit),mesiRest,T};}
  // 24c.42 · D-188 n. 15 (domanda 7 A): senza lavoro dipendente si toglie la detrazione di base dei redditi senza detrazione
  // di lavoro (art. 13 c. 5 TUIR, la stessa della stima del 730); con IRPEF netta zero niente addizionali (come la pensione, D-042)
  const irpL=r2(irpef(altri+imp,y)-irpef(altri,y));const detr=!altri&&imp>0&&window.StipCalc&&StipCalc.detrOcc730?r2(Math.min(irpL,StipCalc.detrOcc730(imp))):0;
  const irp=r2(irpL-detr);const add=detr&&!irp?0:addP;
  const saldo=r2(irp+add-rit);
  return {A,by,altri,daApp:false,daCU:!!dip.length,sportEcc,imp,irpL,detr,irp,add,rit,saldo,mesiRest,T};
}

// ---------- 24c.40 · stima del 730 con più redditi (D-222 parte 5, R-730 di 04 v2; decisioni H, I, P = D-238) ----------
// Raccoglie i redditi dell'anno già nell'app (lavori, pensione, progetti); non salva niente. null = nessuna stima: un solo reddito (P2,
// D-117), a meno che ci sia un lavoro domestico (la famiglia non trattiene l'IRPEF, R-730 §1.1)
function dati730(y){const X=raccolta730(y);return X.n<2&&!X.dati.lavori.some(l=>l.tipo==='dom')?null:{dati:X.dati,solo:X.n<2,cu:X.cu};}
// 24c.56 (A1, 04 R-DP-1): i redditi dell'anno nell'app anche quando c'è un reddito solo (serve a «Quanto mettere da parte»)
// ---------- 24c.66 · M4: le CU collegate entrano nella stima del 730 (04, consegne/04-cu-nel-730.md, R-CU-1…11) ----------
const cuN=v=>v===''||v==null?0:(+v||0);
const cuPids=c=>(Array.isArray(c.pids)?c.pids:c.pid?[c.pid]:[]).filter(id=>prog(id)&&!prog(id).deleted); // R-CU-10: il pid vecchio vale come lista di uno
// CU di lavoro dipendente collegate a un lavoro (lid): le quattro voci di quel datore (R-CU-1). Le CU senza lavoro restano fuori (R-CU-6)
function cuDip730(y){const out={};for(const c of cuList(y))if(c.tipo==='dipendente'&&!c.sport&&c.lid)
  out[c.lid]={R:r2(cuN(c.p1)+cuN(c.p2)),irpef:cuN(c.p21),cuneo:cuN(c.p725),ti:cuN(c.p391)};return out;}
// CU da lavoro autonomo collegate a progetti: reddito = punto 8 (o 4 − 7), ritenute = punto 9 (R-CU-8). Fuori: punto 10 (R-CU-9b),
// causale A (R-CU-11), compensi sportivi (e)
const cuAutFuori=c=>cuN(c.p10)>0?'p10':String(c.causale||'').trim().toUpperCase()==='A'?'A':cuPids(c).some(id=>catOf(prog(id))==='sportivo')?'sport':'';
// R-CU-10b: le CU da autonomo salvate prima della 24c.66 restano fuori finché l'utente non le salva di nuovo (c.v66)
function cuAut730(y){return cuList(y).filter(c=>c.tipo==='autonomo'&&c.v66&&cuPids(c).length&&!cuAutFuori(c))
  .map(c=>({c,pids:cuPids(c),R:r2(c.p8!==''&&c.p8!=null?cuN(c.p8):Math.max(0,cuN(c.p4)-cuN(c.p7))),rit:cuN(c.p9)}));}
window.cuAut730=cuAut730;window.cuDip730=cuDip730;
function raccolta730(y){
  let L={lavori:[],luglio:false,ritSport:0},Pn=null;
  try{if(typeof window.redditiLavori730==='function')L=window.redditiLavori730(y)||L;}catch(e){}
  try{if(typeof window.pensione730==='function')Pn=window.pensione730(y);}catch(e){}
  // 24c.66 · M4: lavori con la CU collegata (anche quelli senza mesi nell'app, come i lavori aggiunti dalla CU, R-CU-7); con la CU niente
  // righe sulla busta di dicembre (R-CU-2)
  const CD=cuDip730(y),cuNomi=[];
  L=Object.assign({},L,{lavori:L.lavori.map(l=>CD[l.id]?Object.assign({},l,{cu:CD[l.id],dicDopo:false,dicSenza:false}):l)});
  for(const lid of Object.keys(CD)){if(L.lavori.some(l=>l.id===lid))continue;const lv=(window.lavori?window.lavori():[]).find(x=>x.id===lid);
    const TR=lv&&window.StipCalc?StipCalc.tipoRapportoDi(lv):null;if(!lv||TR==='sport'||TR==='dom')continue;
    L.lavori.push({id:lid,tipo:TR,R:0,dal:lv.dal||null,al:lv.al||null,nome:lv.nome,cong:lv.conguaglio==='si',b15:0,dicDopo:false,dic:0,dicSenza:false,cu:CD[lid]});}
  for(const l of L.lavori)if(l.cu)cuNomi.push(l.nome);
  const A=aggrega(y);const by={occasionale:0,sportivo:0,altro:0};
  const CA=cuAut730(y),coperti=new Set(CA.flatMap(x=>x.pids));// R-CU-10: la CU sostituisce i numeri dell'app di quei progetti
  for(const [pid,t] of Object.entries(A.per)){if(coperti.has(pid))continue;if(by[catOf(t.p)]!=null)by[catOf(t.p)]=r2(by[catOf(t.p)]+(+t.lordo||0));}
  for(const x of CA)for(const pid of x.pids)if(!cuNomi.includes(prog(pid).nome))cuNomi.push(prog(pid).nome);
  const sportL=lavoriSport(y,null).reduce((a,v)=>a+(+v.lordo||0),0);
  const prSenza=r2(by.occasionale+by.altro+Math.max(0,by.sportivo+sportL-soglia('sport15')));
  const prR=r2(prSenza+CA.reduce((a,x)=>a+x.R,0));
  // v26: senza i progetti «Partita IVA» · 24c.66 (R-CU-10): senza i progetti coperti da una CU, più le ritenute delle CU
  const prRit=r2(Object.entries(A.per).filter(([pid,t])=>catOf(t.p)!=='piva'&&!coperti.has(pid)).reduce((a,[,t])=>a+(+t.rit||0),0)+CA.reduce((a,x)=>a+x.rit,0)+(+L.ritSport||0));
  const n=L.lavori.length+(Pn?1:0)+(prR>0?1:0);
  const cuTutti=cuNomi.length>0&&L.lavori.every(l=>l.cu)&&!Pn&&!(prSenza>0);
  const T=tasseImp(y);const add=Pn&&(String(Pn.add.reg??'').trim()||String(Pn.add.com??'').trim())?{reg:Pn.add.reg,com:Pn.add.com,unica:false}:{reg:T.add,com:null,unica:true};
  return {dati:{y:+y,lavori:L.lavori,pensione:Pn,progetti:{R:prR,rit:prRit},add,luglio:L.luglio?'lavoro':Pn&&Pn.luglio?'pensione':null},n,sportL:r2(sportL),ritSport:+L.ritSport||0,cu:{nomi:cuNomi,tutti:cuTutti}};
}
function card730(y){
  const D7=dati730(y);if(!D7)return '';let S;try{S=StipCalc.stima730(D7.dati);}catch(e){return '';}
  if(S.separati<2&&!D7.solo)return ''; // 24c.50 · A3: con il conguaglio fatto dal nuovo datore resta un reddito solo (A3-2)
  const y1=+y+1,R=S.risultato,diffTi=r2(S.ti.ricevuto-S.ti.spetta),diffCu=r2(S.cuneo.ricevuto-S.cuneo.spetta);
  const kv=(a,b,c='')=>`<div class="kv ${c}"><span>${a}</span><b>${b}</b></div>`;
  const segno=v=>v>0?`− ${eur(v)}`:`+ ${eur(-v)}`;
  let h=`<div class="card" data-fid="730" data-sum="${R>0?'+'+eur(R):R<0?'−'+eur(-R):eur(0)}"><h3>Dichiarazione dell’anno (stima)</h3>
    <p class="muted sm" style="margin-top:0">${D7.solo?'Nel lavoro domestico la famiglia non trattiene le tasse: il conto si fa con il 730.':`Nel ${y} hai più di un reddito: ognuno ha calcolato le tasse solo sul suo. Il 730 rifà il conto sulla somma.`}</p>`;
  h+=kv(`Redditi del ${y}`,eur(S.R));
  // 24c.66 · M4 (04 d): quali cifre vengono dalle CU
  if(D7.cu&&D7.cu.nomi.length)h+=`<p class="muted sm" id="cu730">${D7.cu.tutti?'Cifre prese dalle CU caricate.':`Cifre prese dalla CU per: ${D7.cu.nomi.map(esc).join(', ')}. Il resto è una stima dell’app.`}</p>`;
  // 24c.50 · A2 (02 T99-21, T99-20): busta di dicembre che passa all'anno dopo; domanda di dicembre senza risposta
  {const Lv=D7.dati.lavori||[];if(Lv.some(l=>l.dicDopo))h+=`<p class="muted sm">Reddito del ${y} contato per le tasse: ${eur(S.R)}. La busta di dicembre, pagata nel ${y1}, conta nel ${y1}.</p>`;
   else if(Lv.some(l=>l.dicSenza)&&window.T99_20)h+=`<p class="muted sm">${window.T99_20}</p>`;}
  h+=kv('IRPEF sulla somma',eur(S.netta));
  if(S.irpefTratt)h+=kv('IRPEF già trattenuta',`− ${eur(S.irpefTratt)}`);
  if(S.ritProgetti)h+=kv('Ritenute già trattenute',`− ${eur(S.ritProgetti)}`);
  if(diffTi)h+=kv(diffTi>0?'Trattamento integrativo da restituire':'Trattamento integrativo in più',diffTi>0?`+ ${eur(diffTi)}`:`− ${eur(-diffTi)}`);
  if(diffCu)h+=kv(diffCu>0?'Taglio del cuneo da restituire':'Taglio del cuneo in più',diffCu>0?`+ ${eur(diffCu)}`:`− ${eur(-diffCu)}`);
  const conAdd=S.senzaAdd>0;
  if(conAdd&&S.aliquote){if(D7.dati.add.unica)h+=kv('Addizionali sui redditi senza addizionali in busta',`+ ${eur(S.calcolato.reg)}`);
    else{if(S.calcolato.reg)h+=kv('Addizionale regionale',`+ ${eur(S.calcolato.reg)}`);if(S.calcolato.com)h+=kv('Addizionale comunale',`+ ${eur(S.calcolato.com)}`);}
    h+=`<p class="muted sm">Le addizionali sono stimate con una sola percentuale: molte Regioni e Comuni hanno scaglioni ed esenzioni, e con più datori il 730 le ricalcola sul totale. La cifra può cambiare di qualche decina di euro.</p>`;} // 24c.50 · M4 (04 t99 R-M4-1, 02 T99-33)
  h+=kv(R>0?'Da pagare col 730 (stima)':R<0?'Da avere col 730 (stima)':'Col 730 (stima)',R?eur(Math.abs(R)):'niente da pagare né da avere','big');
  // decisione H: l'acconto in una riga a parte, sotto il risultato
  if(S.acconto)h+=kv(`Acconto per il ${y1} (stima)`,S.acconto.primo?`${eur(S.acconto.primo)} con il saldo e ${eur(S.acconto.secondo)} a novembre`:`${eur(S.acconto.secondo)} a novembre`);
  const zero=[['irpef','IRPEF'],['reg',D7.dati.add.unica?'addizionali':'addizionale regionale'],['com','addizionale comunale']].filter(([k])=>S.calcolato[k]&&!S.voci[k]).map(([,t])=>t);
  if(zero.length)h+=`<p class="muted sm">Fino a 12 € per ogni imposta il 730 non fa pagare e non rimborsa: ${zero.join(', ')} a 0.</p>`;
  if(R>0)h+=`<p class="muted sm">${S.quando==='lavoro'?`Si paga in busta, in genere da luglio ${y1}.`:S.quando==='pensione'?`Si paga dalla pensione, in genere da agosto o settembre ${y1}.`:`Senza un datore di lavoro che fa il conguaglio, si paga con il modello F24.`}</p>`;
  else if(R<0)h+=`<p class="muted sm">${S.quando==='lavoro'?`Arriva in busta, in genere da luglio ${y1}.`:S.quando==='pensione'?`Arriva con la pensione, in genere da agosto o settembre ${y1}.`:`Arriva dall’Agenzia delle Entrate, in genere da dicembre ${y1}.`}</p>`;
  // 24c.50 · A3 (04 t99 R-A3-2, R-A3-4; testi di 02 T99-23…T99-27): con più redditi che nessuno ha sommato (o il lavoro domestico) la
  // dichiarazione va presentata se il risultato IRPEF (IRPEF netta − IRPEF e ritenute già trattenute, senza cuneo e integrativo, prima della
  // soglia dei 12 €) supera 10,33 €. Resta D-238: anche quando c'è da restituire integrativo o cuneo. Con un credito conviene presentarla
  // 24c.50 · A1 (04 t99 R-A1-7, 02 T99-13): più datori con il 15% oltre il tetto di 1.500 € in tutto l'anno
  if(S.sost15&&S.sost15.oltre>0)h+=`<div class="note"><b>Il 15% vale fino a 1.500 € in tutto l’anno.</b><br><span class="sm">I datori l’hanno applicato su ${eur(S.sost15.tot)}: la parte in più, ${eur(S.sost15.oltre)}, va a IRPEF nel 730.</span></div>`;
  const ri=r2(S.netta-S.irpefTratt-S.ritProgetti);
  if(ri>12||S.restituisce)h+=`<div class="note"><b>Con questo risultato la dichiarazione va presentata.</b>${D7.solo?'':'<br><span class="sm">Hai avuto più redditi nell’anno e nessun datore li ha sommati: le tasse trattenute non bastano.</span>'}</div>`;
  else if(ri>10.33)h+=`<div class="note"><b>La dichiarazione va presentata, anche se con questo importo non paghi niente.</b><br><span class="sm">Sotto 12 € non si paga, ma la dichiarazione serve lo stesso.</span></div>`;
  else if(R<0)h+=`<div class="note neutra"><b>Non sei obbligato, ma ti conviene presentarla per avere il rimborso di ${eur(-R)}.</b></div>`;
  if(ri>10.33||S.restituisce||R<0)h+=`<p class="muted sm">È una stima: per presentarla puoi usare il 730 precompilato o chiedere al CAF o al commercialista.</p>`;
  if(conAdd&&!S.aliquote)h+=`<p class="muted sm">Le addizionali sui compensi non sono nella stima: scrivi la percentuale nelle addizionali qui sopra.</p>`;
  h+=window.Piva?Piva.rigaC75():''; // v26 (domanda 40, c. 75)
  h+=`<p class="muted sm">È una stima con le regole generali: non comprende familiari a carico, spese da detrarre e altri redditi. Il risultato vero è quello del 730.</p></div>`;
  return h;
}
window.dati730=dati730;

// ---------- Certificazioni Uniche ----------
async function leggiCU(file){
  if(!window.pdfjsLib){await loadScript('lib/pdf.min.js');}
  pdfjsLib.GlobalWorkerOptions.workerSrc='lib/pdf.worker.min.js';
  const pdf=await pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}) /* v23b: CVE-2024-4367 */.promise;
  const it=[];for(let n=1;n<=Math.min(pdf.numPages,10);n++){const pg=await pdf.getPage(n);const c=await pg.getTextContent();
    for(const x of c.items){const s=(x.str||'').trim();if(s)it.push({s,x:x.transform[4],y:x.transform[5],w:x.width||0,p:n});}}
  const testo=it.map(i=>i.s).join(' ');
  const isNum=s=>/^\d{1,3}(\.\d{3})*,\d{2}$/.test(s)||/^\d+,\d{2}$/.test(s);
  // numero più vicino sotto (o a destra di) un'etichetta
  const vicino=(re,filtro)=>{let best=null;
    for(const l of it.filter(i=>re.test(i.s)&&(!filtro||filtro(i)))){
      for(const v of it){if(v.p!==l.p||!isNum(v.s))continue;const dy=l.y-v.y,dx=v.x-l.x;
        const ok=(dy>=-2&&dy<40&&dx>-15&&dx<200)||(Math.abs(dy)<3&&dx>0&&dx<260);if(!ok)continue;const d=Math.abs(dy)*2+Math.abs(dx)*.5;if(!best||d<best.d)best={d,v:v.s};}
      if(best)return best.v;}
    return null;};
  const pagAut=new Set(it.filter(i=>/ammontare lordo corrisposto/i.test(i.s)).map(i=>i.p));
  const r={};
  const m=/CERTIFICAZIONE\s+UNICA\s*(20\d\d)/i.exec(testo);const m2=/periodo d.imposta\s*(20\d\d)/i.exec(testo);
  r.anno=m2?+m2[1]:m?+m[1]-1:new Date().getFullYear()-1;
  r.p4=vicino(/ammontare lordo corrisposto/i);r.p7=vicino(/altre somme non soggette/i,i=>pagAut.has(i.p));
  r.p8=vicino(/^imponibile$/i,i=>pagAut.has(i.p))||vicino(/imponibile/i,i=>pagAut.has(i.p));r.p9=vicino(/ritenute a titolo d.acconto/i,i=>pagAut.has(i.p));
  r.p1=vicino(/redditi di lavoro dipendente|lavoro dipendente e assimilati/i);r.p21=vicino(/^ritenute irpef$/i)||vicino(/ritenute irpef/i);
  const cz=/causale[^A-Z0-9]{0,20}\b([A-Z]{1,2}\d?)\b/.exec(testo);r.causale=cz?cz[1]:'';
  // denominazione del sostituto: testo dopo l'etichetta
  const den=it.find(i=>/cognome o denominazione|denominazione/i.test(i.s));
  if(den){const c=it.filter(v=>v.p===den.p&&den.y-v.y>2&&den.y-v.y<30&&Math.abs(v.x-den.x)<120&&!/[0-9]{5}/.test(v.s)).sort((a,b)=>b.y-a.y)[0];r.comm=c?.s||'';}
  r.tipo=r.p4?'autonomo':(r.p1?'dipendente':'autonomo');
  r.trovati=['p4','p7','p8','p9','p1','p21'].filter(k=>r[k]).length;
  return r;
}
let cuEd=null;
function openCU(c,daPdf){
  cuEd=c?clone(c):{id:uid(),tipo:'autonomo',anno:+cur.slice(0,4),comm:'',pids:[],p4:'',p7:'',p8:'',p9:'',p10:'',p1:'',p2:'',p21:'',p391:'',p725:'',p6:'',lid:'',causale:''};
  const x=cuEd;$('cuTitle').textContent=c&&!daPdf?'Certificazione Unica':'Nuova Certificazione Unica';
  $('cuTipo').value=x.tipo;$('cuAnno').value=x.anno;$('cuComm').value=x.comm||'';$('cuCaus').value=x.causale||'';
  // 24c.66 · M4 (04 R-CU-10): più progetti dello stesso committente; il pid vecchio vale come lista di uno
  const sel=new Set(Array.isArray(x.pids)?x.pids:x.pid?[x.pid]:[]);
  $('cuPids').innerHTML=progetti().map(p=>`<label class="check"><input type="checkbox" value="${esc(p.id)}"${sel.has(p.id)?' checked':''}> ${esc(p.nome)}</label>`).join('')||'<p class="muted sm" style="margin:0">Nessun progetto.</p>';
  for(const k of CU_PUNTI)$('cu-'+k).value=x[k]===''||x[k]==null?'':k==='p6'?String(x[k]):nf(x[k],2);
  $('cuDal').value='';$('cuAl').value='';cuLavori(x.lid);
  $('cuMsg').innerHTML=daPdf?(x.trovati?`Ho letto <b>${x.trovati}</b> importi dal PDF. <b>Controllali</b> con il documento: ogni società usa un’impaginazione diversa.`:'Non sono riuscito a leggere gli importi da questo PDF: inseriscili guardando il documento (punti 4, 7, 8, 9).'):'';
  $('cuDel').hidden=!(c&&D().cu?.[c.id]);togCU();$('cuModal').hidden=false;document.body.classList.add('noscroll');
}
const CU_PUNTI=['p4','p7','p8','p9','p10','p1','p2','p21','p391','p725','p6'];
// 24c.66 · M4 (04 R-CU-5): lavori con almeno un mese nell'anno della CU, tranne domestico e sportivi; proposta: stesso nome o l'unico
function lavoriCU(y){const L=window.lavori?window.lavori():[];const T=l=>window.StipCalc?StipCalc.tipoRapportoDi(l):'dip';
  return L.filter(l=>T(l)!=='dom'&&T(l)!=='sport'&&Array.from({length:12},(_,i)=>`${y}-${String(i+1).padStart(2,'0')}`).some(ym=>{try{return StipCalc.SP.inContratto(l,ym);}catch(e){return false;}}));}
function cuLavori(lid){const L=lavoriCU(+$('cuAnno').value||+cur.slice(0,4));const norm=v=>String(v||'').toLowerCase().replace(/\s+/g,'');
  // la proposta solo per una CU nuova: quelle già salvate non si collegano da sole (R-CU-6)
  lid=lid||'';if(!lid&&!(cuEd&&D().cu?.[cuEd.id])){const n=norm($('cuComm').value);const u=L.find(l=>n&&norm(l.nome)===n)||(L.length===1?L[0]:null);if(u)lid=u.id;}
  $('cuLid').innerHTML=L.map(l=>`<option value="${esc(l.id)}">${esc(l.nome)}</option>`).join('')+'<option value="">Nessuno di questi</option>';
  $('cuLid').value=L.some(l=>l.id===lid)?lid:'';togCU();}
function togCU(){const d=$('cuTipo').value==='dipendente';$('cuAut').hidden=d;$('cuDip').hidden=!d;$('cuPidRow').hidden=d;$('cuLidRow').hidden=!d;
  $('cuNuovo').hidden=!d||$('cuLid').value!=='';}
async function saveCU(){
  const x=cuEd;x.tipo=$('cuTipo').value;x.anno=+$('cuAnno').value||+cur.slice(0,4);x.comm=$('cuComm').value.trim();x.causale=$('cuCaus').value.trim();
  x.pids=[...$('cuPids').querySelectorAll('input:checked')].map(i=>i.value);delete x.pid;
  for(const k of CU_PUNTI)x[k]=$('cu-'+k).value.trim()===''?'':itNumParse($('cu-'+k).value);
  x.lid=x.tipo==='dipendente'?$('cuLid').value:'';
  if(x.tipo==='autonomo'&&x.p4===''){toast('Manca il punto 4 (ammontare lordo).','err');return;}
  if(x.tipo==='dipendente'&&x.p1===''&&x.p2===''){toast('Manca il reddito di lavoro dipendente (punto 1 o punto 2).','err');return;} // 24c.66 · M4: anche il punto 2
  // 24c.42 · D-188 n. 15 (domanda 51 A): CU di lavoro dipendente con un progetto sportivo dello stesso anno → si chiede una volta
  if(x.tipo!=='dipendente')delete x.sport;
  else if(x.sport==null&&Object.values(aggrega(String(x.anno)).per).some(t=>catOf(t.p)==='sportivo'&&t.lordo>0))
    x.sport=await ask('Questa CU è dei compensi sportivi che segni in Progetti?',[{t:'No, è lavoro dipendente',v:false,cls:'ghost'},{t:'Sì, sono i compensi sportivi',v:true}]);
  // 24c.66 · M4: una CU per lavoro e per anno (R-CU-5); lavoro o progetto che non è in Soldirini: si chiede di aggiungerlo (R-CU-7, R-CU-9)
  if(x.tipo==='dipendente'&&!x.sport&&x.lid){const altra=cuList(x.anno).find(c=>c.id!==x.id&&c.tipo==='dipendente'&&c.lid===x.lid);
    if(altra){if(!await conferma(`Per questo lavoro c’è già la CU del ${x.anno}. Vuoi sostituirla con questa?`,'Sostituisci'))return;D().cu[altra.id]={id:altra.id,deleted:true,updatedAt:Date.now()};}}
  // si chiede solo per una CU nuova: una CU già salvata si collega scegliendo il lavoro o i progetti nel modulo
  const nuova=!D().cu?.[x.id];
  if(nuova&&x.tipo==='dipendente'&&!x.sport&&!x.lid){
    const si=await ask('Questa CU è di un lavoro che non hai in Soldirini. Vuoi aggiungerlo?',[{t:'No, lasciala fuori',v:false,cls:'ghost'},{t:'Sì, aggiungilo',v:true}]);
    if(si){const dal=$('cuDal').value,al=$('cuAl').value;
      if(!dal||!al||al<dal){toast('Scrivi da quando a quando hai lavorato, poi tocca Salva.','err');if(window.vaiAlCampo)vaiAlCampo(!dal?'#cuDal':'#cuAl');else $(!dal?'cuDal':'cuAl').focus();return;}
      x.lid=window.nuovoLavoroDaCU({nome:x.comm||'Lavoro dalla CU',dal,al});}
}
  if(nuova&&x.tipo==='autonomo'&&!x.pids.length&&!cuAutFuori(x)){
    if(await ask('Questa CU è di un committente che non hai in Soldirini. Vuoi aggiungerlo come progetto?',[{t:'No, lasciala fuori',v:false,cls:'ghost'},{t:'Sì, aggiungilo',v:true}])){
      const p=nuovoProgetto();p.nome=x.comm||'Progetto dalla CU';p.ore.attivo=true;p.ore.categoria=String(x.causale).trim().toUpperCase()==='M'?'occasionale':'altro';
      p.rimborso.attivo=false;p.daCU=x.id;D().progetti[p.id]=p;x.pids=[p.id];logStorico('PRG',`Progetto ${p.nome} aggiunto dalla CU`);}}
  x.v66=true; // R-CU-10b: salvata con la 24c.66 (punti 8 e 10 controllati)
  delete x.trovati;x.updatedAt=Date.now();(D().cu||(D().cu={}))[x.id]=x;
  logStorico('CU',`Certificazione Unica ${x.anno} ${x.comm||(prog(x.pid)?.nome)||''} salvata`);
  closeCU();changed();render();toast('Certificazione Unica salvata');
  if(x._file&&navigator.onLine&&tokenOk()&&D().root?.id){const f=x._file;delete x._file;uploadNew({name:`CU ${x.anno} ${x.comm||'lavoro dipendente'}.pdf`,parents:[D().root.id],mimeType:'application/pdf'},f,'application/pdf').then(r=>{x.fileLink=r.webViewLink;x.updatedAt=Date.now();changed();}).catch(()=>{});}
  delete x._file;
}
async function delCU(){if(!await conferma('Elimino questa Certificazione Unica dall’app?','Elimina','danger'))return;D().cu[cuEd.id]={id:cuEd.id,deleted:true,updatedAt:Date.now()};closeCU();changed();render();}
function closeCU(){$('cuModal').hidden=true;document.body.classList.remove('noscroll');}
// 24c.66 · M4 (04 R-CU-6, R-CU-9b, R-CU-11): frasi sulla scheda della CU
function cuDipNota(c){const lv=c.lid&&window.lavori?window.lavori().find(l=>l.id===c.lid):null;const R=r2(cuN(c.p1)+cuN(c.p2));
  return `<p class="muted sm">Reddito ${eur(R)} · ritenute IRPEF ${eur(cuN(c.p21))}. ${lv?`Lavoro: ${esc(lv.nome)}. Conta nella dichiarazione dell’anno.`:'Collega questa CU al suo lavoro per usarla nella dichiarazione.'}</p>`;}
function cuAutNota(c){const f=cuAutFuori(c);return f==='p10'?'<p class="muted sm">Con le ritenute a titolo d’imposta (punto 10) questi compensi non vanno nella dichiarazione: la CU resta fuori dal conto.</p>'
  :f==='A'?'<p class="muted sm">Causale A: è un reddito della partita IVA, quindi la CU resta fuori da questo conto.</p>'
  :cuPids(c).length&&!c.v66?'<p class="muted sm">Questa CU non è ancora usata nella dichiarazione: controlla i numeri e salvala di nuovo.</p>'
  :cuPids(c).length&&!f?'<p class="muted sm">Conta nella dichiarazione dell’anno al posto delle cifre segnate qui.</p>':'';}
// 24c.66 · M4: i progetti collegati alla CU sommati (uno o più, R-CU-10)
function perCU(c){const P=aggrega(String(c.anno)).per;const T=cuPids(c).map(id=>P[id]).filter(Boolean);if(!T.length)return null;
  return T.length===1?T[0]:{p:T[0].p,lordo:r2(T.reduce((a,t)=>a+t.lordo,0)),rimb:r2(T.reduce((a,t)=>a+t.rimb,0)),rit:r2(T.reduce((a,t)=>a+t.rit,0))};}
function confrontoCU(c){
  const t=perCU(c);if(!t)return '<p class="muted sm">Collega la CU a un progetto per confrontarla.</p>';
  const ok=(a,b)=>Math.abs((+a||0)-(+b||0))<1;
  // 24c.42 · D-188 n. 15 (domanda 50 A, 02 t41 §3): st 'sp' = differenza spiegata dai rimborsi (grigio, «spiegato»); 'wa' = rimborsi non scritti nella CU (arancio)
  const r=(lab,app,cu,nota,st)=>`<div class="cmp ${cu===''?'':st||(ok(app,cu)?'ok':'ko')}"><span>${lab}</span><b>${eur(app)}</b><b>${cu===''?'—':eur(cu)}</b><em>${cu===''?'':st==='sp'?'spiegato':ok(app,cu)?'✓':`${(+cu||0)>app?'+':'−'}${eur(Math.abs((+cu||0)-app))}`}</em></div>${nota?`<p class="${st==='wa'?'wa':'muted'} sm cmpn">${nota}</p>`:''}`;
  const sportivo=catOf(t.p)==='sportivo';
  let note4='';if(!ok(t.lordo,c.p4)&&ok(r2(t.lordo+t.rimb),c.p4))note4='Il punto 4 comprende anche i rimborsi spese: quindi torna.';
  const p7=sportivo?Math.min(t.lordo,soglia('sport15'))+t.rimb:t.rimb;const p7wa=t.rimb>0&&c.p7!==''&&!ok(p7,c.p7)&&ok(p7-t.rimb,c.p7);
  let h=`<div class="cmp head"><span></span><b>Soldirini</b><b>CU</b><em></em></div>`+
    r('Compensi lordi (punto 4)',t.lordo,c.p4,note4,note4?'sp':'')+
    r('Somme non soggette (punto 7)',p7,c.p7,p7wa?'Alcuni committenti non scrivono i rimborsi nella CU. Se hai dubbi, chiedi al committente o al commercialista.':sportivo?'Per i compensi sportivi di solito la parte esente e i rimborsi.':'Di solito i rimborsi spese.',p7wa?'wa':'')+
    r('Imponibile (punto 8)',sportivo?Math.max(0,t.lordo-soglia('sport15')):t.lordo,c.p8)+
    r('Ritenute d’acconto (punto 9)',t.rit,c.p9);
  const bad=[['p4',t.lordo],['p9',t.rit]].some(([k,v])=>c[k]!==''&&!ok(v,c[k]))&&!note4;
  h+=bad?`<div class="note">I numeri non tornano. Controlla l’elenco qui sotto: forse un mese è stato pagato in un altro anno (cambia la data in “Entrati”), manca un’attività o la percentuale è diversa.</div>`:'';
  const L=elencoPagamenti(String(c.anno)).filter(i=>i.pid===c.pid);
  h+=`<details class="extra"><summary>Pagamenti ${c.anno} di ${esc(t.p.nome)} (${L.length})</summary>${L.map(i=>`<div class="due" style="--c:${colOk(t.p.colore)}"><span class="bar"></span><span class="tx"><b>${i.tp==='o'?'Compensi':'Rimborso'} ${esc(monthName(i.ym))}</b><small>${quandoPag(i)}</small></span><b class="amt">${eur(i.tp==='o'?i.lordo:i.rimb)}</b><button class="btn ghost sm" data-unpag="${esc(i.pid+"|"+i.ym+"|"+i.tp)}">Data</button></div>`).join('')}</details>`;
  return h;
}

// ---------- scheda Tasse ----------
function renderTasse(){
  const y=cur.slice(0,4);$('tasTitle').textContent='Tasse '+y;
  const S=stimaTasse(y);let h='';
  // 33 (restyling R2 §2.6, S8-S9 con i testi di 02): riquadro scuro con il risultato; la scheda di sempre diventa «Come è calcolato», chiusa
  const pct=S.saldo>0&&S.A.tot.netto?Math.round(S.saldo/S.A.tot.netto*100):null; // sotto l'1% la frase non dice niente: non c'è (vedi sotto)
  h+=`<div class="tasBox" id="tasBox"><small class="tit">${S.saldo>0?'Da mettere da parte':S.saldo<0?'Probabile rimborso':'In pari'}</small><b>${eur(Math.abs(S.saldo))}</b>${pct>=1?`<small class="det">Cioè circa il <b>${pct}%</b> di ogni compenso netto</small>`:''}</div>`;
  h+=`<div class="card" data-sum="" data-fid="stima"><h3>Come è calcolato</h3>
    ${S.saldo>0&&S.mesiRest?`<div class="kv"><span>Al mese, da qui a dicembre</span><b>${eur(r2(S.saldo/S.mesiRest))}</b></div>`:''}
    <div class="kv"><span>Prestazioni occasionali</span><b>${eur(S.by.occasionale)}</b></div>
    ${S.by.sportivo?`<div class="kv"><span>Compensi sportivi (esenti fino a ${eur(soglia('sport15'))})</span><b>${eur(S.by.sportivo)}</b></div>`:''}
    ${S.by.altro?`<div class="kv"><span>Altri compensi</span><b>${eur(S.by.altro)}</b></div>`:''}
    <div class="kv"><span>Reddito tassabile da Soldirini</span><b>${eur(S.imp)}</b></div>
    ${S.detr?`<div class="kv"><span>IRPEF sul reddito</span><b>${eur(S.irpL)}</b></div><div class="kv"><span>Detrazione di base (senza lavoro né pensione)</span><b>− ${eur(S.detr)}</b></div>`:''}
    <div class="kv"><span>IRPEF in più stimata${S.daApp?' (sopra lavoro e pensione)':S.altri?' (sopra il lavoro dipendente)':''}</span><b>${eur(S.irp)}</b></div>
    <div class="kv"><span>Addizionali regionale e comunale (${nf(+String(S.T.add).replace(',','.'))}%)</span><b>${eur(S.add)}</b></div>
    <p class="muted sm">Le addizionali sono stimate con una sola percentuale: molte Regioni e Comuni hanno scaglioni ed esenzioni, e con più datori il 730 le ricalcola sul totale. La cifra può cambiare di qualche decina di euro.</p>
    <div class="kv"><span>Ritenute già trattenute</span><b>− ${eur(S.rit)}</b></div>
    <div class="kv big"><span>${S.saldo>=0?'Probabile da pagare':'Probabile a credito'}</span><b>${eur(Math.abs(S.saldo))}</b></div>
    ${S.daApp?`<div class="kv"><span>Redditi di lavoro e pensione presi da Soldirini</span><b>${eur(S.altri)}</b></div>`:''}
    <div class="g2" style="margin-top:8px">${S.daApp?'':`<label>Lavoro o pensione che non segni in Soldirini, ${y} (€)<input inputmode="decimal" id="tasAltri" value="${S.daCU?nf(S.altri,2):esc(S.T.altri)}" ${S.daCU?'disabled':''} placeholder="es. 18000"></label>`}
      <label>Addizionali %<input inputmode="decimal" id="tasAdd" value="${esc(S.T.add)}"></label></div>
    <p class="muted sm">${S.daApp?'La stima usa i lavori e la pensione che hai segnato in Soldirini, gli stessi della dichiarazione qui sotto.':S.daCU?'Altri redditi presi dalle tue CU di lavoro dipendente.':'Se hai un lavoro o una pensione che non segni in Soldirini, scrivi qui il reddito dell’anno (o carica la CU), così la stima usa lo scaglione giusto.'}</p>
    ${S.by.occasionale>soglia('occ5')?`<div class="note">Hai superato ${eur(soglia('occ5'))} di prestazioni occasionali: sulla parte oltre scattano i contributi INPS (Gestione Separata), in parte a tuo carico. Non sono in questa stima.</div>`:''}
    ${S.by.sportivo>soglia('sport5')?`<div class="note">Compensi sportivi oltre ${eur(soglia('sport5'))}: sulla parte oltre scattano i contributi INPS. Non sono in questa stima.</div>`:''}
    ${window.Piva?Piva.rigaC75():''}
    <p class="muted sm">${S.daApp?'Calcolata come la dichiarazione qui sotto: comprende le detrazioni di lavoro e di pensione, che si riducono quando il reddito sale. Non comprende familiari a carico, spese da detrarre e contributi: verifica con il commercialista.'
      :`Calcolata con gli scaglioni IRPEF ${+y>=2026?'2026 (23%, 33%, 43%)':'2025 (23%, 35%, 43%)'}. Se non hai lavoro né pensione, toglie la detrazione di base dei compensi. Non comprende familiari a carico, spese da detrarre e contributi: verifica con il commercialista.`}</p></div>`; // 24c.56: testi T56-1…T56-7 di 02
  h+=card730(y); // 24c.40: solo con più di un reddito (decisione I: solo qui, fuori dai totali dei mesi)
  const cus=cuList(y);const aut=cus.filter(c=>c.tipo==='autonomo');
  const esiti=aut.map(c=>{const t=perCU(c);return t&&(Math.abs(t.lordo-(+c.p4||0))<1||Math.abs(t.lordo+t.rimb-(+c.p4||0))<1)&&Math.abs(t.rit-(+c.p9||0))<1;});
  h+=`<div class="card" data-fid="cu" data-sum="${cus.length?`${cus.length} CU${aut.length?` · ${esiti.filter(Boolean).length}/${aut.length} ok`:''}`:'Nessuna'}"><h3>Certificazioni Uniche</h3>
    <p class="muted sm" style="margin-top:0">Carica il PDF di ogni CU che ricevi: leggo gli importi e li confronto con i pagamenti segnati qui. Le CU del lavoro dipendente servono solo per la stima delle tasse.</p>
    <div class="acts"><label class="btn filebtn">Carica CU (PDF)<input type="file" id="cuFile" accept="application/pdf" hidden></label><button class="btn ghost" id="cuMan">Inserisci a mano</button></div>
    ${cus.map(c=>{const P=cuPids(c).map(prog),p=P.length?{nome:P.map(x=>x.nome).join(', ')}:null;return `<div class="cuitem"><div class="cuh"><b>${esc(c.comm||p?.nome||'CU')}</b><span class="muted sm">${c.tipo==='dipendente'?(c.sport?'compensi sportivi':'lavoro dipendente'):'lavoro autonomo'}${c.causale?' · causale '+esc(c.causale):''}${p?' · '+esc(p.nome):''}</span><button class="btn ghost sm" data-cuedit="${esc(c.id)}">Modifica</button>${c.fileLink?`<a class="btn ghost sm" href="${esc(c.fileLink)}" target="_blank" rel="noopener">PDF ↗</a>`:''}</div>
      ${c.tipo==='dipendente'&&c.sport?`<p class="muted sm">Compensi sportivi ${eur(c.p1)}: sono già contati in Progetti, quindi Soldirini non li somma una seconda volta. <button class="btn ghost sm" data-cusport="${esc(c.id)}">Cambia: non sono compensi sportivi</button></p>`:c.tipo==='dipendente'?cuDipNota(c):cuAutNota(c)+confrontoCU(c)}</div>`;}).join('')||'<p class="muted sm">Nessuna CU per il '+y+'.</p>'}</div>`;
  $('tasList').innerHTML=h;foldify($('tasList'),'tas');
}

// ---------- cestino e storico ----------
function logStorico(a,d){const L=D().storico||(D().storico=[]);L.push({id:uid(),t:Date.now(),a,d});if(L.length>400)L.splice(0,L.length-400);}
const GG30=30*864e5;
function cestino(){const now=Date.now();
  const ev=Object.values(D().eventi).filter(e=>e.deleted&&e.deletedAt&&now-e.deletedAt<GG30&&e.tipo);
  const pr=Object.values(D().progetti).filter(p=>p.deleted&&p.deletedAt&&now-p.deletedAt<GG30);
  // 24c.53 (Ste, 09/12): anche spese, entrate extra e uscite fisse eliminate a mano (con deletedAt; «Elimina i dati di un mese» non lo mette)
  const vi=o=>Object.values(o||{}).filter(x=>x&&typeof x==='object'&&x.deleted&&x.deletedAt&&now-x.deletedAt<GG30);
  const altre=[...vi(D().spesePers).map(x=>({k:'s',x})),...vi(D().entrateExtra).filter(x=>x.data).map(x=>({k:'x',x})),...vi(D().fissi).map(x=>({k:'f',x})),
    // 24c.57 (A2): anche i lavori, con i turni e le buste tolti insieme (stesso deletedAt)
    ...vi(D().lavori).filter(x=>x.id&&x.nome).map(x=>({k:'lav',x}))];
  return {ev:ev.sort((a,b)=>b.deletedAt-a.deletedAt),pr,altre:altre.sort((a,b)=>b.x.deletedAt-a.x.deletedAt)};}
const RACC={s:'spesePers',x:'entrateExtra',f:'fissi'};
// 24c.57: turni e buste tolti insieme al lavoro lid (stesso deletedAt t)
const conLavoro=(lid,t)=>{const f=col=>Object.values(D()[col]||{}).filter(o=>o&&typeof o==='object'&&o.lid===lid&&o.deleted&&o.deletedAt===t&&(col!=='turni'||'tipo' in o)); // un turno già ridotto a segno non torna
  return {tu:f('turni'),bu:f('buste')};};
function voceCestino({k,x}){const imp=eur(leggiNumero(x.importo)??0);
  if(k==='lav'){const L=conLavoro(x.id,x.deletedAt),nt=L.tu.length,nb=L.bu.length;
    return {t:`💼 ${x.nome}`,s:`lavoro · ${nt===1?'1 turno':nt+' turni'} e ${nb===1?'1 busta':nb+' buste'}`};}
  if(k==='s'){const c=window.catSpesa?catSpesa(x.cat,x):['','•','Spesa'];return {t:`${c[1]} ${c[2]} · ${imp}`,s:`spesa del ${dIt(x.data)}`};}
  if(k==='x'){const t=window.EntrateExtra?EntrateExtra.tipoDi(x.tipo):['','•','Entrata extra'];return {t:`${t[1]} ${t[2]} · +${imp}`,s:`entrata extra del ${dIt(x.data)}`};}
  return {t:`💳 ${x.nome||'Uscita fissa'} · ${imp}`,s:'uscita fissa'};}
function svuotaVecchi(){const now=Date.now();for(const [id,e] of Object.entries(D().eventi))if(e.deleted&&e.deletedAt&&now-e.deletedAt>=GG30&&e.tipo)D().eventi[id]=Object.assign({id,pid:e.pid,data:e.data,deleted:true,deletedAt:e.deletedAt,updatedAt:e.updatedAt},
    // 24c.33: per il programma settimanale restano solo gli id (serie, riga, tolta dal programma): un giorno tolto a mano non torna
    e.progRiga&&e.serie?{serie:e.serie,progRiga:e.progRiga}:{},e.progRiga&&e.progVia?{progVia:true}:{});
  // 24c.53: un'entrata extra eliminata da più di 30 giorni torna a essere solo il segno, come prima (D-164)
  for(const [id,x] of Object.entries(D().entrateExtra||{}))if(x&&x.deleted&&x.deletedAt&&now-x.deletedAt>=GG30&&x.data)D().entrateExtra[id]={id,deleted:true,deletedAt:x.deletedAt,updatedAt:x.updatedAt};
  // 24c.57 (A3): anche spese, uscite fisse, lavori, turni, buste e progetti, dopo 30 giorni nel cestino, restano solo il segno
  // (id, giorno o mese, collegamento): senza importi, nomi né note. Un lavoro o un progetto che qualcosa di vivo usa ancora
  // (turni, buste, attività o CU arrivati da un altro dispositivo) resta intero. Le voci eliminate prima della 24c.57, che non
  // hanno deletedAt, non vanno nel cestino: prendono «pulisci» (fra 30 giorni) la prima volta, poi diventano il segno.
  const vivi=(col,f)=>Object.values(D()[col]||{}).some(o=>o&&typeof o==='object'&&!o.deleted&&f(o));
  const SEGNO={spesePers:(k,x)=>({id:x.id||k,data:x.data}),fissi:(k,x)=>({id:x.id||k}),entrateExtra:(k,x)=>({id:x.id||k}),
    lavori:(k,x)=>vivi('turni',o=>o.lid===k)||vivi('buste',o=>o.lid===k)?null:{id:x.id||k},
    turni:(k,x)=>({id:x.id||k,lid:x.lid,data:x.data}),buste:(k,x)=>({lid:x.lid,mese:x.mese}),
    progetti:(k,x)=>vivi('eventi',o=>o.pid===k)||vivi('cu',o=>o.pid===k)?null:{id:x.id||k},
    // P.IVA (03 C-P1): fattura e pro-forma tengono solo l'anno (letta così è «guasta» ed eliminata: non conta in numeri e totali);
    // le altre fatture hanno la loro copia dei dati del cliente, quindi il segno del cliente non cambia nessuna fattura viva
    fatture:(k,x)=>({id:x.id||k,anno:x.anno}),clienti:(k,x)=>({id:x.id||k})};
  const resta=['deleted','deletedAt','updatedAt','pulisci'];let cambiato=false;
  for(const [col,fa] of Object.entries(SEGNO)){const C=D()[col];if(!C||typeof C!=='object')continue;
    for(const [k,x] of Object.entries(C)){if(!x||typeof x!=='object'||!x.deleted)continue;
      if(col==='entrateExtra'&&x.deletedAt)continue; // già fatto sopra (24c.53)
      const scad=x.deletedAt?x.deletedAt+GG30:x.pulisci;
      if(!scad){const g=fa(k,x);if(g&&Object.keys(x).some(c=>!(c in g)&&!resta.includes(c))){x.pulisci=now+GG30;cambiato=true;}continue;}
      if(now<scad)continue;const g=fa(k,x);if(!g)continue;
      if(Object.keys(x).some(c=>!(c in g)&&!resta.includes(c))){C[k]=Object.assign(g,{deleted:true},x.deletedAt?{deletedAt:x.deletedAt}:{},{updatedAt:x.updatedAt});cambiato=true;}}}
  if(cambiato)persist();}
function ripristina(id,kind){const now=Date.now();
  if(kind==='p'){const p=D().progetti[id];const t=p.deletedAt;delete p.deleted;delete p.deletedAt;p.updatedAt=now;
    for(const e of Object.values(D().eventi))if(e.pid===id&&e.deleted&&e.deletedAt===t&&e.tipo){delete e.deleted;delete e.deletedAt;e.updatedAt=now;markExport(exportKeysOf(e));}
    logStorico('Ripristino',`Progetto “${p.nome}” ripristinato`);}
  else if(kind==='lav'){const l=D().lavori?.[id];if(!l||!l.deleted)return;const t=l.deletedAt,L=conLavoro(id,t);
    for(const o of [l,...L.tu,...L.bu]){delete o.deleted;delete o.deletedAt;o.updatedAt=now;}
    logStorico('Ripristino',`Lavoro “${l.nome}” ripristinato con ${L.tu.length} turni e ${L.bu.length} buste`);}
  else if(RACC[kind]){const x=D()[RACC[kind]]?.[id];if(!x)return;const lab=voceCestino({k:kind,x});delete x.deleted;delete x.deletedAt;x.updatedAt=now;logStorico('Ripristino',`${lab.t} (${lab.s}) ripristinata`);}
  else{const e=D().eventi[id];delete e.deleted;delete e.deletedAt;e.updatedAt=now;markExport(exportKeysOf(e));logStorico('Ripristino',`${etichetta(e)} del ${dIt(e.data)} ripristinata`);}
  changed();render();toast('Ripristinato');}
function renderCestino(){
  const {ev,pr,altre}=cestino();const box=$('cestBox');if(!box)return;
  box.innerHTML=(pr.map(p=>`<div class="due" style="--c:${colOk(p.colore)}"><span class="bar"></span><span class="tx"><b>Progetto ${esc(p.nome)}</b><small>eliminato il ${new Date(p.deletedAt).toLocaleDateString('it-IT')}</small></span><button class="btn ghost sm" data-rip="${esc(p.id)}" data-k="p">Ripristina</button></div>`).join('')+
    ev.filter(e=>!pr.some(p=>p.id===e.pid&&p.deletedAt===e.deletedAt)).slice(0,60).map(e=>{const p=prog(e.pid);return `<div class="due" style="--c:${colOk(p?.colore||'#888')}"><span class="bar"></span><span class="tx"><b>${esc(etichetta(e))}</b><small>${dIt(e.data)} · ${esc(p?.nome||'')} · eliminata il ${new Date(e.deletedAt).toLocaleDateString('it-IT')}</small></span><button class="btn ghost sm" data-rip="${esc(e.id)}" data-k="e">Ripristina</button></div>`;}).join('')+
    altre.slice(0,60).map(a=>{const v=voceCestino(a);return `<div class="due" style="--c:#888"><span class="bar"></span><span class="tx"><b>${esc(v.t)}</b><small>${esc(v.s)} · ${a.k==='lav'?'eliminato':'eliminata'} il ${new Date(a.x.deletedAt).toLocaleDateString('it-IT')}</small></span><button class="btn ghost sm" data-rip="${esc(a.x.id)}" data-k="${a.k}">Ripristina</button></div>`;}).join(''))||'<p class="muted sm">Il cestino è vuoto.</p>';
  const L=(D().storico||[]).slice(-120).reverse();
  $('storBox').innerHTML=L.map(x=>`<div class="stor"><span class="muted sm">${new Date(x.t).toLocaleString('it-IT',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</span><span><b>${esc(x.a)}</b> · ${esc(x.d)}</span></div>`).join('')||'<p class="muted sm">Ancora nessuna modifica registrata.</p>';
}
// registro le azioni principali
const _saveEv5=saveEv;saveEv=async function(){const nuovo=!md.id;const e=readEv();const n=md.dates.length;const lab=`${etichetta(e)} · ${prog(e.pid)?.nome||''}`;const d0=md.dates[0]||$('evDate').value;
  await _saveEv5();if($('evModal').hidden){logStorico(nuovo?'Aggiunta':'Modifica',`${lab} · ${dIt(d0)}${nuovo&&n>1?` e altri ${n-1} giorni`:''}`);persist();}};
const _delEv5=delEv;delEv=async function(){const id=md?.id;const e=id&&D().eventi[id];const lab=e?`${etichetta(e)} · ${dIt(e.data)}`:'';await _delEv5();if(id&&D().eventi[id]?.deleted){logStorico('Eliminata',lab+' (nel cestino per 30 giorni)');persist();}};
const _setPag5=setPagato;setPagato=function(key,on,data){const [pid,ym,t]=key.split('|');logStorico('Pagamento',`${prog(pid)?.nome||''} ${t==='r'?'rimborso':'compensi'} ${monthName(ym)}: ${on?'pagato il '+dIt(data||today()):'non pagato'}`);return _setPag5(key,on,data);};
const _saveProj5=saveProj;saveProj=function(){const nuovo=pe.isNew;const nome=$('pjNome').value.trim();_saveProj5();if($('pjModal').hidden){logStorico(nuovo?'Nuovo progetto':'Progetto',`${nome}${nuovo?' creato':' modificato'}`);persist();}};
const _delProj5=delProj;delProj=async function(){const p=pe.p;await _delProj5();if(D().progetti[p.id]?.deleted){logStorico('Progetto eliminato',`${p.nome} (nel cestino per 30 giorni)`);persist();}};

// ---------- blocco con PIN o impronta (solo su questo dispositivo) ----------
const LOCKK='soldirini-lock';
const lockCfg=()=>{try{return JSON.parse(localStorage.getItem(LOCKK)||'null');}catch(e){return null;}};
const b64u=b=>btoa(String.fromCharCode(...new Uint8Array(b)));const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function hashPin(pin,salt){const d=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(salt+':'+pin));return b64u(d);}
let bloccato=false,nascostoDa=0;
function blocca(){const c=lockCfg();if(!c)return;bloccato=true;$('lock').hidden=false;$('lockPin').value='';$('lockBio').hidden=!c.bio;$('lockErr').textContent='';document.body.classList.add('noscroll');}
function sblocca(){bloccato=false;$('lock').hidden=true;document.body.classList.remove('noscroll');}
async function provaPin(){const c=lockCfg();if(!c)return sblocca();if(await hashPin($('lockPin').value.trim(),c.salt)===c.hash)sblocca();else{$('lockErr').textContent='PIN sbagliato.';$('lockPin').value='';}}
async function provaBio(){const c=lockCfg();if(!c?.bio)return;try{await navigator.credentials.get({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),allowCredentials:[{type:'public-key',id:unb64(c.bio)}],userVerification:'required',timeout:60000}});sblocca();}catch(e){$('lockErr').textContent='Impronta non riconosciuta: usa il PIN.';}}
async function impostaPin(){
  const v=await ask(`Scegli un PIN di 4–8 cifre. Serve solo su questo dispositivo; se lo dimentichi esci dall’account e rientra (i dati sono su Drive).<input type="password" inputmode="numeric" autocomplete="off" id="pin1" placeholder="PIN" style="margin-top:10px"><input type="password" inputmode="numeric" id="pin2" autocomplete="off" placeholder="Ripeti il PIN" style="margin-top:8px">`,[{t:'Annulla',v:false,cls:'ghost'},{t:'Imposta',v:true}],true);
  if(!v)return;const a=$('pin1').value.trim(),b=$('pin2').value.trim();
  if(!/^\d{4,8}$/.test(a)){toast('Il PIN deve avere da 4 a 8 cifre.','err');return;}if(a!==b){toast('I due PIN non coincidono.','err');return;}
  const salt=b64u(crypto.getRandomValues(new Uint8Array(12)));localStorage.setItem(LOCKK,JSON.stringify({salt,hash:await hashPin(a,salt),bio:lockCfg()?.bio||null}));renderSicurezza();toast('PIN impostato: Soldirini si blocca quando la riapri.');}
async function togliPin(){const c=lockCfg();if(!c)return;
  const v=await ask('Per togliere il blocco scrivi il PIN attuale.<input type="password" inputmode="numeric" autocomplete="off" id="pin1" style="margin-top:10px">',[{t:'Annulla',v:false,cls:'ghost'},{t:'Togli blocco',v:true,cls:'danger'}],true);
  if(!v)return;if(await hashPin($('pin1').value.trim(),c.salt)!==c.hash){toast('PIN sbagliato.','err');return;}localStorage.removeItem(LOCKK);renderSicurezza();toast('Blocco tolto');}
async function attivaBio(on){const c=lockCfg();if(!c){toast('Prima imposta un PIN.','err');renderSicurezza();return;}
  if(!on){c.bio=null;localStorage.setItem(LOCKK,JSON.stringify(c));renderSicurezza();return;}
  try{const cred=await navigator.credentials.create({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rp:{name:'Soldirini',id:location.hostname},user:{id:crypto.getRandomValues(new Uint8Array(16)),name:'soldirini',displayName:'Soldirini'},
    pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'discouraged'},timeout:60000}});
    c.bio=b64u(cred.rawId);localStorage.setItem(LOCKK,JSON.stringify(c));toast('Impronta o volto attivati');}catch(e){toast('Il dispositivo non ha attivato l’impronta: resta il PIN.','err');}
  renderSicurezza();}
async function renderSicurezza(){const c=lockCfg();const box=$('sicBox');if(!box)return;
  let bio=false;try{bio=!!(window.PublicKeyCredential&&await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());}catch(e){}
  box.innerHTML=c?`<p class="sm">Soldirini è bloccata con PIN su questo dispositivo.</p><div class="acts"><button class="btn ghost sm" id="pinCambia">Cambia PIN</button><button class="btn danger sm" id="pinTogli">Togli blocco</button></div>${bio?`<label class="check"><input type="checkbox" id="bioOn" ${c.bio?'checked':''}> Sblocca anche con impronta o volto</label>`:''}`
    :`<p class="muted sm">Proteggi i tuoi dati se qualcuno usa il telefono: Soldirini chiede il PIN quando la apri.</p><button class="btn sm" id="pinSet">Imposta PIN</button>`;}

// ---------- promemoria ----------
function promemoriaDati(){const I=impost();const t=today();const fino=ymd(new Date(Date.now()+8*864e5));
  return {on:!!I.promemoria,ora:I.oraPromemoria||'21:00',eventi:eventiDel(e=>e.stato==='previsto'&&e.data>=t&&e.data<=fino,true).map(e=>({data:e.data,testo:`${etichetta(e)} · ${prog(e.pid)?.nome||''}`}))};}
async function aggiornaPromemoriaCache(){try{if(!('caches' in window))return;const c=await caches.open('promemoria-soldirini');await c.put('promemoria.json',new Response(JSON.stringify(promemoriaDati()),{headers:{'Content-Type':'application/json'}}));}catch(e){}}
async function registraPeriodico(on){try{const reg=await navigator.serviceWorker?.ready;if(!reg||!('periodicSync' in reg))return false;
  if(!on){await reg.periodicSync.unregister('soldirini-promemoria');return true;}
  const st=await navigator.permissions.query({name:'periodic-background-sync'});if(st.state!=='granted')return false;
  await reg.periodicSync.register('soldirini-promemoria',{minInterval:4*3600*1000});return true;}catch(e){return false;}}
promemoria=async function(){
  const I=impost();if(!I.promemoria||!('Notification' in window)||Notification.permission!=='granted')return;
  const [hh,mm]=(I.oraPromemoria||'21:00').split(':').map(Number);const n=new Date();if(n.getHours()*60+n.getMinutes()<hh*60+mm)return;
  const L=eventiDel(e=>e.stato==='previsto'&&e.data===today(),true);if(!L.length)return;
  const k='soldirini-notif-'+today();try{if(localStorage.getItem(k))return;localStorage.setItem(k,'1');}catch(e){}
  const body=L.map(e=>etichetta(e)+' · '+(prog(e.pid)?.nome||'')).join('\n')+'\nL’hai fatta? Tocca per confermare.';
  try{const reg=await navigator.serviceWorker?.getRegistration();if(reg)reg.showNotification('Soldirini',{body,icon:'soldirini-tonda-192.png',tag:'conferma-'+today()});else new Notification('Soldirini',{body,icon:'soldirini-tonda-192.png'});}catch(e){}
};
function icsPromemoria(){
  const I=impost();const ora=(I.oraPromemoria||'21:00').replace(':','')+'00';const t=today();
  const L=eventiDel(e=>e.stato==='previsto'&&e.data>=t,true).slice(0,200);if(!L.length){toast('Non ci sono attività previste da ricordare.','err');return;}
  const esc2=s=>String(s).replace(/[,;\\]/g,m=>'\\'+m).replace(/\n/g,'\\n');const st=new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
  const ev=L.map(e=>{const d=e.data.replace(/-/g,'');const fine=String(+ora.slice(0,2)).padStart(2,'0')+String(+ora.slice(2,4)+15).padStart(2,'0')+'00';
    return ['BEGIN:VEVENT',`UID:${e.id}@soldirini`,`DTSTAMP:${st}`,`DTSTART:${d}T${ora}`,`DTEND:${d}T${+ora.slice(2,4)+15<60?fine:ora}`,`SUMMARY:${esc2('Soldirini: '+etichetta(e)+' – confermi?')}`,`DESCRIPTION:${esc2((prog(e.pid)?.nome||'')+'. Apri Soldirini e conferma se l’hai fatta.')}`,'BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:PT0M',`DESCRIPTION:${esc2('Confermi '+etichetta(e)+'?')}`,'END:VALARM','END:VEVENT'].join('\r\n');});
  download(new TextEncoder().encode(['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Soldirini//IT','CALSCALE:GREGORIAN',...ev,'END:VCALENDAR'].join('\r\n')),'Soldirini promemoria.ics','text/calendar');
  toast(`Promemoria per ${L.length} attività previste: apri il file per aggiungerli al calendario.`);
}

// ---------- estensioni di interfaccia ----------
const _render5=render;
render=function(){document.body.dataset.tab=tab;_render5();if(tab==='tas'){renderTasse();renderComm();}aggiornaPromemoriaCache();};
// 24b.1 (D-098): soglie dell'anno e "Per il commercialista" (con Excel CSV) nella pagina Tasse, per l'anno di Tasse
let soglieCambia=null; // 24c.62 (M9): lo stesso elemento (con #soglieEd e il suo ascoltatore) va in fondo alla scheda delle soglie
function renderComm(){const box=$('tasComm');if(!box)return;const y=cur.slice(0,4);soglieCambia=soglieCambia||$('soglieCambia');if(soglieCambia)soglieCambia.remove();box.innerHTML=commHtml(y);
  if(soglieCambia)(box.querySelector('.card')||box).appendChild(soglieCambia);
  $('pdfAnnoInv').insertAdjacentHTML('afterend','<button class="btn ghost" id="csvAnno">Excel (CSV)</button>');
  const pc=box.querySelector('.card:last-child p');if(pc)pc.textContent=`Un PDF completo: totali per committente, soglie, elenco di tutti i pagamenti del ${y} e dettaglio di ogni attività. Il commercialista può controllare riga per riga.`;
  foldify(box,'tasc');}
const _renderRie5=renderRiepilogo;
renderRiepilogo=function(){
  _renderRie5();if(rieMode!=='anno')return;const y=cur.slice(0,4);const L=elencoPagamenti(y);
  const card=`<div class="card" data-fid="elenco" data-sum="${L.length===1?'1 voce':L.length+' voci'}"><h3>Elenco pagamenti ${y}</h3><p class="muted sm" style="margin-top:0">Ogni pagamento contato nel ${y}, con compensi e rimborsi separati. Tocca “Data” per correggere quando ti hanno pagato.</p>
    ${L.map(i=>`<div class="due" style="--c:${colOk(i.p.colore)}"><span class="bar"></span><span class="tx"><b>${esc(i.p.nome)} · ${i.tp==='o'?'compensi':'rimborso spese'} ${esc(monthName(i.ym))}</b><small>${quandoPag(i)}${i.tp==='o'?` · lordo ${eur(i.lordo)} · ritenuta ${eur(i.rit)}`:''}</small></span><b class="amt">${eur(i.tp==='o'?i.netto:i.rimb)}</b><button class="btn ghost sm" data-unpag="${esc(i.pid+"|"+i.ym+"|"+i.tp)}">Data</button></div>`).join('')||'<p class="muted">Nessun pagamento.</p>'}</div>`;
  $('rieAnno').insertAdjacentHTML('beforeend',card); // 24b.1 (D-098): nella pagina "Ancora da incassare", vista Anno
  foldify($('rieAnno'),'riea');
};
const _openProj5=openProj;
openProj=function(id){_openProj5(id);$('pjCat').value=catOf(pe.p);$('pjCatInfo').textContent=CAT_INFO[catOf(pe.p)];};
const _renderProg5=renderProgetti;
renderProgetti=function(){_renderProg5();renderCestino();renderSicurezza();$('oraProm').value=impost().oraPromemoria||'21:00';};

function bind5(){
  $('evSave').onclick=()=>saveEv();$('evDel').onclick=()=>delEv();$('pjSave').onclick=()=>saveProj();$('pjDel').onclick=()=>delProj();
  $('tPrev').onclick=()=>shift(-12);$('tNext').onclick=()=>shift(12);
  $('tasList').addEventListener('change',e=>{if(!['tasAltri','tasAdd'].includes(e.target.id))return;const y=cur.slice(0,4);const I=impost();I.tasse=I.tasse||{};const T=tasseImp(y);
    if(e.target.id==='tasAltri')T.altri=e.target.value;if(e.target.id==='tasAdd')T.add=e.target.value;I.tasse[y]=T;I.updatedAt=Date.now();changed();renderTasse();});
  $('tasList').addEventListener('click',async e=>{
    if(e.target.id==='cuMan')openCU(null);
    const ed=e.target.closest('[data-cuedit]');if(ed)openCU(D().cu[ed.dataset.cuedit]);
    const cs=e.target.closest('[data-cusport]');if(cs){const c=D().cu[cs.dataset.cusport];if(c){c.sport=false;c.updatedAt=Date.now();changed();render();}}
    const pg=e.target.closest('[data-unpag]');if(pg)chiediPagamento(pg.dataset.unpag);
  });
  $('tasList').addEventListener('change',async e=>{if(e.target.id!=='cuFile')return;const f=e.target.files[0];e.target.value='';if(!f)return;
    busy(true,'Leggo la Certificazione Unica…');try{const r=await leggiCU(f);busy(false);
      const p=progetti().find(p=>r.comm&&(r.comm.toLowerCase().includes(p.nome.toLowerCase())||p.nome.toLowerCase().includes(r.comm.toLowerCase().split(' ')[0])));
      openCU(null);Object.assign(cuEd,{tipo:r.tipo,anno:r.anno,comm:r.comm||'',causale:r.causale||'',pid:p?.id||'',p4:itNumParse(r.p4)||'',p7:itNumParse(r.p7)||'',p8:itNumParse(r.p8)||'',p9:itNumParse(r.p9)||'',p1:itNumParse(r.p1)||'',p21:itNumParse(r.p21)||'',trovati:r.trovati,_file:f});openCU(cuEd,true);
    }catch(err){busy(false);console.warn('Soldirini:',err);toast('Non riesco a leggere il PDF: inserisci i dati a mano.','err');openCU(null);}});
  $('cuTipo').onchange=togCU;$('cuLid').onchange=togCU;$('cuComm').addEventListener('change',()=>{if(!$('cuLid').value)cuLavori('');});
  // 04 R-CU-7: con 365 giorni (punto 6) le date proposte sono tutto l'anno
  $('cu-p6').addEventListener('change',()=>{const y=+$('cuAnno').value;if(+$('cu-p6').value>=365&&y&&!$('cuDal').value&&!$('cuAl').value){$('cuDal').value=y+'-01-01';$('cuAl').value=y+'-12-31';}});$('cuAnno').onchange=()=>cuLavori($('cuLid').value);$('cuSave').onclick=saveCU;$('cuDel').onclick=delCU;$('cuClose').onclick=closeCU;
  $('cuModal').addEventListener('click',e=>{if(e.target.id==='cuModal')closeCU();});
  $('tasComm').addEventListener('click',e=>{if(e.target.id==='csvAnno'){const y=cur.slice(0,4);download(new TextEncoder().encode(csvAnno(y)),`Riepilogo ${y} per il commercialista.csv`,'text/csv');toast('File scaricato: si apre con Excel');}});
  $('pjCat').onchange=()=>{$('pjCatInfo').textContent=CAT_INFO[$('pjCat').value];if($('pjCat').value==='occasionale'&&!+$('pjO-ritenuta').value)$('pjO-ritenuta').value=20;};
  $('cestBox').addEventListener('click',e=>{const b=e.target.closest('[data-rip]');if(b)ripristina(b.dataset.rip,b.dataset.k);});
  $('sicBox').addEventListener('click',e=>{if(e.target.id==='pinSet'||e.target.id==='pinCambia')impostaPin();if(e.target.id==='pinTogli')togliPin();});
  $('sicBox').addEventListener('change',e=>{if(e.target.id==='bioOn')attivaBio(e.target.checked);});
  $('lockOk').onclick=provaPin;$('lockPin').addEventListener('keydown',e=>{if(e.key==='Enter')provaPin();});$('lockBio').onclick=provaBio;
  $('lockForgot').onclick=async()=>{if(await conferma('Per sbloccare senza PIN esco dall’account su questo dispositivo: i dati restano sul tuo Drive e tornano quando rientri.','Esci e sblocca','danger')){localStorage.removeItem(LOCKK);sblocca();try{logout();}catch(e){}}};
  document.addEventListener('visibilitychange',()=>{if(document.hidden)nascostoDa=Date.now();else if(lockCfg()&&!bloccato&&nascostoDa&&Date.now()-nascostoDa>60000)blocca();});
  $('oraProm').onchange=()=>{const I=impost();I.oraPromemoria=$('oraProm').value;I.updatedAt=Date.now();changed();aggiornaPromemoriaCache();toast('Orario dei promemoria salvato');};
  $('promem').addEventListener('change',()=>setTimeout(async()=>{const ok=await registraPeriodico($('promem').checked);if($('promem').checked&&ok)toast('Promemoria attivi anche ad app chiusa (quando il telefono lo permette).');aggiornaPromemoriaCache();},300));
  $('icsBtn').onclick=icsPromemoria;
}

// ---------- avvio v5 ----------
soglieMigr();svuotaVecchi();bind5();
if(lockCfg())blocca();
render();
if(new URLSearchParams(location.search).get('conferma'))tab='cal',render();
