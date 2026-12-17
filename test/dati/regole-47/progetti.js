// 48 · le righe della 47 per i conti dei progetti, così come erano in app.js (calcoli), plus.js (speseMese, docData, daConfermare,
// dovuti, meseIncasso, aggrega) e tasse.js (ritenuta dei compensi sportivi, soglie, elenco dei pagamenti). Servono solo alla prova
// v48-progetti-puri: progcalc.js deve dare gli stessi risultati. Le funzioni di contorno (progetti, eventi, pagOk…) sono quelle di app.js.
// Il contesto dà: D, today, DB, pad, r2, impost, soglia, window.lordiLavoriSport.
const MESI=['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];
const lastDay=ym=>{const [y,m]=ym.split('-').map(Number);return new Date(y,m,0).getDate();};
const TIPI={allenamento:'Allenamento',partita:'Partita',amichevole:'Amichevole',lavoro:'Lavoro',altro:'Altro'};
const dataOk=d=>{if(typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d))return false;const [y,m,g]=d.split('-').map(Number);const x=new Date(y,m-1,g);return x.getFullYear()===y&&x.getMonth()===m-1&&x.getDate()===g;};
const pagOk=g=>!!g&&typeof g==='object'&&g.pagato===true&&dataOk(g.data)&&g.data<=today();
const min=t=>{const m=/^(\d{1,2})[:.](\d{2})$/.exec(String(t||'').trim());return m?(+m[1])*60+(+m[2]):null;};
const progetti=(all)=>Object.values(D().progetti).filter(p=>all||!p.deleted).sort((a,b)=>(a.ordine??0)-(b.ordine??0)||String(a.nome||'').localeCompare(String(b.nome||'')));
const prog=id=>D().progetti[id];
const eventiTutti=()=>Object.values(D().eventi).filter(e=>!e.deleted);
const eventi=()=>eventiTutti().filter(e=>e.stato!=='previsto');
const eventiDel=(fn,tutti)=>(tutti?eventiTutti():eventi()).filter(fn).sort((a,b)=>(a.data+(a.ora||'')+a.created).localeCompare(b.data+(b.ora||'')+b.created));
const pagamenti=()=>D().pagamenti||(D().pagamenti={});
const addMesi=(ym,n)=>{const [a,b]=ym.split('-').map(Number);const d=new Date(a,b-1+n,1);return `${d.getFullYear()}-${pad(d.getMonth()+1)}`;};
const catOf=p=>p?.ore?.categoria||'occasionale';
let soglieAnno;
// D-188 n. 13: una fascia che finisce prima di iniziare va oltre la mezzanotte (22:00-02:00 = 4 ore)
const oreFasce=f=>r2((f||[]).reduce((s,x)=>{const a=min(x.da),b=min(x.a);return s+(a!=null&&b!=null&&b!==a?((b-a+1440)%1440)/60:0);},0));
const oreOf=e=>e.oreMan!=null&&e.oreMan!==''?+e.oreMan:oreFasce(e.fasce);
const isFisso=e=>e.fisso!=null&&e.fisso!=='';
function soldiOre(e){
  if(!e.ore)return {ore:0,lordo:0,rit:0,netto:0};
  const p=prog(e.pid);const tar=e.tariffa??p?.ore?.tariffa??0, rp=e.rit??p?.ore?.ritenuta??20;
  const ore=isFisso(e)?0:oreOf(e);
  const lordo=isFisso(e)?r2(e.fisso):r2(ore*tar);
  const rit=r2(lordo*rp/100);
  return {ore,lordo,rit,netto:r2(lordo-rit),tar,rp};
}
// D-188 n. 13 (R-ARR): la ritenuta si calcola sul totale della ricevuta (stesso progetto, mese e percentuale), non attività per attività.
// Compensi sportivi (pct): la ritenuta resta quella della soglia, attività per attività.
function contiAttivita(evs){
  const t={ore:0,lordo:0,rit:0,netto:0},g={};let ritS=0;
  for(const e of evs||[]){if(!e||!e.ore)continue;const s=soldiOre(e);t.ore+=s.ore;t.lordo+=s.lordo;
    if('pct' in s)ritS+=s.rit;else{const k=`${e.pid}|${String(e.data).slice(0,7)}|${s.rp}`;const x=g[k]||(g[k]={lordo:0,rp:+s.rp||0});x.lordo+=s.lordo;}}
  t.rit=ritS;for(const x of Object.values(g))t.rit+=r2(r2(x.lordo)*x.rp/100);
  t.ore=r2(t.ore);t.lordo=r2(t.lordo);t.rit=r2(t.rit);t.netto=r2(t.lordo-t.rit);return t;
}
const kmOf=e=>e.rimborso?(+e.km||0):0;
function motivo(e){
  const p=prog(e.pid);const sq=e.squadra||p?.rimborso.squadra||'';
  if(e.tipo==='allenamento')return `Allenamento${sq?' '+sq:''}`;
  if(e.tipo==='partita')return `Partita${sq?' '+sq:''}${e.titolo?' vs '+e.titolo:''}`;
  if(e.tipo==='amichevole')return e.titolo?`Amichevole con ${e.titolo}`:`Amichevole${sq?' '+sq:''}`;
  return e.titolo||TIPI[e.tipo]||'';
}
const etichetta=e=>e.tipo==='allenamento'?motivo(e):(e.titolo?`${TIPI[e.tipo]}: ${e.titolo}`:TIPI[e.tipo]);
const meseKey=(pid,ym)=>`${pid}|${ym}`;
function meseExtra(pid,ym){const p=prog(pid);return Object.assign({pedaggi:0,altro:0,altroDesc:'',pernN:'',pernEur:0,pastiN:'',pastiEur:0,allegati:'',dataFirma:'',tariffa:p.rimborso.tariffa,tariffaData:p.rimborso.tariffaData},D().mesi[meseKey(pid,ym)]||{});}
let docData; // v21: versione originale tolta (non usata); definita in plus.js
function riepilogo(prefix){ // prefix: 'YYYY-MM' o 'YYYY'
  const per={};const tot={km:0,rimb:0,ore:0,lordo:0,rit:0,netto:0,n:0};
  for(const p of progetti())per[p.id]={p,km:0,rimb:0,ore:0,lordo:0,rit:0,netto:0,n:0};
  const mesi=new Set();
  const evP={};
  for(const e of eventi()){if(!e.data.startsWith(prefix)||!per[e.pid])continue;const t=per[e.pid];t.n++;
    (evP[e.pid]||(evP[e.pid]=[])).push(e);
    if(e.rimborso&&kmOf(e)>0)t.km+=kmOf(e);if((e.rimborso&&kmOf(e)>0)||(e.spese||[]).length)mesi.add(e.pid+'|'+e.data.slice(0,7));}
  for(const pid in evP){const c=contiAttivita(evP[pid]),t=per[pid];t.ore=c.ore;t.lordo=c.lordo;t.rit=c.rit;t.netto=c.netto;}
  for(const k of mesi){const [pid,ym]=k.split('|');per[pid].rimb+=docData(pid,ym).tot;}
  for(const t of Object.values(per)){for(const k of ['km','rimb','ore','lordo','rit','netto']){t[k]=r2(t[k]);tot[k]=r2(tot[k]+t[k]);}tot.n+=t.n;}
  return {per,tot};
}
function speseMese(pid,ym){
  const s={pedaggi:0,altro:0,altroTipi:new Set(),pasti:0,pastiN:0,pern:0,pernN:0,foto:[],voci:[]};
  for(const e of eventiDel(e=>e.pid===pid&&e.data.startsWith(ym)))for(const x of (e.spese||[])){
    const v=r2(x.importo);s.voci.push({...x,data:e.data});if(x.foto)s.foto.push({...x,data:e.data,att:etichetta(e)});
    if(x.tipo==='pedaggio')s.pedaggi+=v;else if(x.tipo==='pasto'){s.pasti+=v;s.pastiN++;}else if(x.tipo==='pernottamento'){s.pern+=v;s.pernN++;}else{s.altro+=v;s.altroTipi.add(x.tipo==='parcheggio'?'Parcheggio':(x.nota||'Altro'));}
  }
  for(const k of ['pedaggi','altro','pasti','pern'])s[k]=r2(s[k]);
  return s;
}
docData=function(pid,ym){
  const p=prog(pid),R=p.rimborso,x=meseExtra(pid,ym),pr=D().profilo,sp=speseMese(pid,ym);
  const rows=eventiDel(e=>e.pid===pid&&e.rimborso&&e.data.startsWith(ym)&&kmOf(e)>0)
    .map(e=>({date:e.data,itinerary:R.origine?`${R.origine} - ${e.luogo||''} - ${R.origine}`:(e.luogo||''),reason:motivo(e),km:kmOf(e)}));
  const km=r2(rows.reduce((s,r)=>s+r.km,0)),rate=+x.tariffa||0,kmEur=r2(km*rate);
  const pedaggi=r2(+x.pedaggi+sp.pedaggi),altro=r2(+x.altro+sp.altro),pernEur=r2(+x.pernEur+sp.pern),pastiEur=r2(+x.pastiEur+sp.pasti);
  const altroDesc=sp.altro&&!+x.altro?[...sp.altroTipi].join(', '):x.altroDesc;
  const totViaggio=r2(kmEur+pedaggi+altro),totSogg=r2(pernEur+pastiEur);
  return {p:{cognome:pr.cognome,natoA:pr.natoA,dataNascita:pr.dataNascita,residenza:pr.residenza,via:pr.via,cf:pr.cf},assoc:R.assoc,auto:pr.auto,occasione:R.occasione,mansione:R.mansione,
    from:`${ym}-01`,to:`${ym}-${pad(lastDay(ym))}`,rate,rateDate:x.tariffaData,km,kmEur,pedaggi,altro,altroDesc,
    pernN:x.pernN||(sp.pernN||''),pernEur,pastiN:x.pastiN||(sp.pastiN||''),pastiEur,
    dataFirma:x.dataFirma||`${ym}-${pad(lastDay(ym))}`,allegati:x.allegati||(sp.foto.length||''),totViaggio,totSogg,tot:r2(totViaggio+totSogg),rows,foto:sp.foto};
};

function daConfermare(){const t=today();return eventiDel(e=>e.stato==='previsto'&&e.data<=t,true);}

function dovuti(prefix){
  const out=[];const seen=new Set();
  for(const e of eventi()){const p=prog(e.pid);if(!p||p.deleted)continue;const ym=e.data.slice(0,7);if(prefix&&!ym.startsWith(prefix))continue;
    if(e.rimborso||(e.spese||[]).length)seen.add(`${e.pid}|${ym}|r`);if(e.ore)seen.add(`${e.pid}|${ym}|o`);}
  for(const k of seen){const [pid,ym,t]=k.split('|');const p=prog(pid);
    const imp=t==='r'?docData(pid,ym).tot:contiAttivita(eventi().filter(e=>e.pid===pid&&e.ore&&e.data.startsWith(ym))).netto;
    if(imp>0)out.push({key:k,pid,ym,t,p,imp,pag:pagOk(pagamenti()[k])?pagamenti()[k]:null});}
  return out.sort((a,b)=>a.ym.localeCompare(b.ym)||a.p.nome.localeCompare(b.p.nome));
}

function meseIncasso(pid,ym,t){const g=pagamenti()[`${pid}|${ym}|${t}`];if(pagOk(g))return g.data.slice(0,7);return addMesi(ym,+(prog(pid)?.pagamento?.ritardo||0));}

function aggrega(y){
  const z=()=>({km:0,rimb:0,ore:0,lordo:0,rit:0,netto:0,n:0});
  const per={};for(const p of progetti())per[p.id]={p,...z()};const tot=z();const mesi=Array.from({length:12},z);
  const add=(dst,t,keys)=>keys.forEach(k=>dst[k]=r2(dst[k]+t[k]));
  for(const ym of new Set(eventi().map(e=>e.data.slice(0,7)))){
    for(const [pid,t] of Object.entries(riepilogo(ym).per)){if(!per[pid]||!t.n)continue;
      const O=['ore','lordo','rit','netto'],R=['km','rimb'];let c=false;
      if(t.lordo){const m=meseIncasso(pid,ym,'o');if(m.startsWith(y)){add(per[pid],t,O);add(tot,t,O);add(mesi[+m.slice(5)-1],t,O);c=true;}}
      if(t.rimb){const m=meseIncasso(pid,ym,'r');if(m.startsWith(y)){add(per[pid],t,R);add(tot,t,R);add(mesi[+m.slice(5)-1],t,R);c=true;}}
      if(!t.lordo&&!t.rimb&&ym.startsWith(y))c=true;
      if(c){per[pid].n+=t.n;tot.n+=t.n;}}}
  mesi.forEach(m=>m.n=m.lordo||m.rimb?1:0);
  return {per,tot,mesi};
}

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

soglieAnno=function(y){const A=aggrega(y);const lordo={};for(const t of Object.values(A.per)){const c=catOf(t.p);lordo[c]=r2((lordo[c]||0)+t.lordo);}
  return impost().soglie.map(s=>({...s,usato:lordo[s.cat]||0}));};

function elencoPagamenti(y){
  const out=[];
  for(const ym of [...new Set(eventi().map(e=>e.data.slice(0,7)))].sort()){
    for(const [pid,t] of Object.entries(riepilogo(ym).per)){if(!t.n)continue;
      for(const [tp,val] of [['o',t.lordo],['r',t.rimb]]){if(!val)continue;const mi=meseIncasso(pid,ym,tp);if(!mi.startsWith(y))continue;
        const g=pagamenti()[`${pid}|${ym}|${tp}`];
        out.push({pid,p:t.p,ym,tp,mi,data:pagOk(g)?g.data:null,ore:tp==='o'?t.ore:0,lordo:tp==='o'?t.lordo:0,rit:tp==='o'?t.rit:0,netto:tp==='o'?t.netto:0,rimb:tp==='r'?t.rimb:0,km:tp==='r'?t.km:0});}}}
  return out.sort((a,b)=>(a.data||a.mi+'-99').localeCompare(b.data||b.mi+'-99')||a.p.nome.localeCompare(b.p.nome));
}

var vecchio={oreFasce,oreOf,soldiOre,contiAttivita,kmOf,motivo,etichetta,meseExtra,speseMese,docData,riepilogo,dovuti,meseIncasso,aggrega,
  soglieAnno:y=>soglieAnno(y),elencoPagamenti,daConfermare,vociSport:(y,e)=>window.vociSport(y,e),reset:()=>{SPC={k:'',m:{}};}};
