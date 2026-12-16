// 47: righe di stipendio.js, pensione.js ed entrate.js della 46, prima che le letture passassero a lavoricalc.js.
// Servono alla prova v47 per confrontare le letture nuove con quelle di prima, sugli stessi dati. Non è codice del sito.
// Si eseguono in un contesto vm con: D, today, DB, MESI, pad, r2, leggiNumero, StipCalc, PenCalc, EntrateCalc, dovuti, prog, pagamenti, meseIncasso.
var changed=function(){};
{ // stipendio.js
const C=window.StipCalc;
const LAV=()=>D().lavori||(D().lavori={});
const TUR=()=>D().turni||(D().turni={});
const BUS=()=>D().buste||(D().buste={});
const lavori=()=>Object.values(LAV()).filter(l=>!l.deleted).sort((a,b)=>(a.ordine??0)-(b.ordine??0)||a.nome.localeCompare(b.nome));
const lav=id=>LAV()[id];
// 24c.23 (04 t70 §2.2): paga mensile del lavoro, per il controllo di P1 nella lettura della busta (mesi con il lordo basso)
const opzLettura=lid=>{const l=lav(lid);const p=l&&l.paga&&l.paga.tipo==='mensile'?C.num(l.paga.importo):null;return p>0?{pagaMese:p}:{};};
// 24c.6 (R-D9): un turno senza data valida (file su Drive rovinato) si salta in silenzio in calendario, ore, paga e saldi
const turniDi=lid=>Object.values(TUR()).filter(t=>t&&t.lid===lid&&!t.deleted&&C.dataOk(t.data));
// 24c.42 · D-188 n. 16 (domanda 26 A, R-D5 e R-D10 di 03): una busta senza un mese AAAA-MM valido (file su Drive rovinato) non conta
// da nessuna parte; resta visibile nell'archivio, nel gruppo «Da controllare», finché l'utente sceglie il mese e salva (R-D6)
const meseBustaOk=b=>typeof b.mese==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(b.mese);
const busteDi=lid=>{const o={};for(const [k,b] of Object.entries(BUS()))if(b&&typeof b==='object'&&b.lid===lid&&!b.deleted&&meseBustaOk(b))o[k]=b;return o;};
const busteSenzaMese=lid=>Object.entries(BUS()).filter(([,b])=>b&&typeof b==='object'&&b.lid===lid&&!b.deleted&&!meseBustaOk(b));
const nOre=h=>nf(h,h%1?2:0);
const bn=v=>leggiNumero(v,true);
// 24c.21 (D-187): stipendio previsto con le regole di 04 (StipCalc.stimaStipendio). Una sola strada per la pagina del lavoro,
// «In arrivo», «È entrato» e i mesi futuri del Riepilogo. I conti si tengono per il giro in corso e si rifanno a ogni modifica.
const spCache=new Map();let spChiave=null,spGiro=false;
function stimaLav(l,ym){if(l&&l.daCU&&(l.paga||{}).importo==='')return null; // 24c.66 · M4: un lavoro aggiunto dalla CU, finché non ha la paga, non ha stime (la CU ha solo i totali dell'anno)
  const k={D:D(),seq:DB.meta.seq,oggi:today()};
  if(!spChiave||spChiave.D!==k.D||spChiave.seq!==k.seq||spChiave.oggi!==k.oggi){spCache.clear();spChiave=k;}
  if(!spGiro){spGiro=true;setTimeout(()=>{spCache.clear();spGiro=false;},0);}
  const ck='st|'+l.id+'|'+ym;if(spCache.has(ck))return spCache.get(ck);
  // 24c.35: lo Sportivo dilettante conta nel contatore unico con i progetti sportivi e gli altri lavori sportivi (tasse.js vociSport)
  const sp=C.tipoRapportoDi(l)==='sport'?{sportAltri:y=>window.vociSport?vociSport(y,l.id):[],soglieSport:typeof soglia==='function'?{tasse:soglia('sport15'),contrib:soglia('sport5')}:null}:{};
  const r25=ym.startsWith('2026')?{r2025:reddito2025()}:{}; // 24c.50 · A1: solo i mesi del 2026 lo chiedono (niente giri a vuoto)
  let S=null;try{S=C.stimaStipendio(l,ym,Object.assign({turni:turniDi(l.id),buste:busteDi(l.id),oggi:today(),cache:spCache,entrate:D().entrate},sp,r25));}catch(e){S=null;}
  spCache.set(ck,S);return S;}
// 24c.50 · A1 (04 t99 R-A1-1): reddito di lavoro dipendente 2025 che l'app conosce: il punto 1 delle CU 2025 di lavoro dipendente, se ci
// sono; altrimenti i lavori del 2025 come nel 730. null = non si sa (nessuna CU e nessun mese di lavoro nel 2025)
function reddito2025(){const k='r2025';if(spCache.has(k))return spCache.get(k);spCache.set(k,null);let v=null;
  const cu=Object.values(D().cu||{}).filter(c=>c&&!c.deleted&&String(c.anno)==='2025'&&c.tipo==='dipendente'&&!c.sport);
  if(cu.length)v=C.r2(cu.reduce((a,c)=>a+(bn(c.p1)||0),0));
  else{try{const L=window.redditiLavori730(2025).lavori;if(L.length)v=C.r2(L.reduce((a,x)=>a+x.R,0));}catch(e){}}
  spCache.set(k,v);return v;}
window.reddito2025=()=>reddito2025();
{const _changed=changed;changed=function(){spCache.clear();return _changed.apply(this,arguments);};}
// nei mesi passati e in quello di oggi, senza turni con la paga oraria o a giornata, nessuna stima (come prima): la media e il
// contratto servono solo per i mesi che devono ancora venire (D-189)
function stimaVisibile(l,ym){const S=stimaLav(l,ym);if(!S)return null;if(ym>today().slice(0,7))return S;
  if((S.base==='media'||S.base==='contratto')&&(l.paga||{}).tipo!=='mensile')return null;return S;}
window.stimaLavoro=stimaVisibile;
// 24c.35 (04 t81 §2.3): lordi dei lavori «Sportivo dilettante» dell'anno y, per il contatore unico dei compensi sportivi (tasse.js)
window.lordiLavoriSport=(y,escludi)=>{const out=[];
  for(const l of lavori()){if(l.id===escludi||C.tipoRapportoDi(l)!=='sport')continue;
    try{for(const v of C.lordiSport(l,+y,{turni:turniDi(l.id),buste:busteDi(l.id),oggi:today()}))out.push({y:String(y),ord:v.ord,lordo:v.lordo});}catch(e){}}
  return out;};
// 24c.40 (R-730 di 04 §1.2): redditi dei lavori dell'anno y per la stima del 730 (tasse.js). Per ogni mese: la busta caricata (lordo −
// contributi) oppure la stima che si vede nella pagina del lavoro (imponibile del mese + mensilità). Niente TFR (tassazione separata,
// P10). Gli Sportivi dilettanti restano fuori: contano come compensi sportivi (lordiLavoriSport). Nessun dato salvato.
window.redditiLavori730=y=>{y=+y;const out=[];let luglio=false,ritSport=0;
  for(const l of lavori()){const TR=C.tipoRapportoDi(l);
    if(TR==='sport'){try{for(let m=1;m<=12;m++){const ym=`${y}-${C.pad(m)}`;if(!C.SP.inContratto(l,ym))continue;const S=stimaVisibile(l,ym);if(S&&S.irpef>0)ritSport+=S.irpef;}}catch(e){}continue;}
    try{if(TR!=='dom'&&C.SP.inContratto(l,`${y+1}-07`))luglio=true;
      const B=busteDi(l.id);let R=0,mesi=0,aliq=null,b15=0;
      // 24c.50 · B1 (04 t99 R-B1-1): una busta senza contributi scritti usa l'aliquota del tipo di rapporto (come la stima), non sempre il 9,19%
      const aliqTipo=()=>aliq!=null?aliq:(aliq=C.aliqContributi(l,y,{turni:turniDi(l.id),buste:B,oggi:today()}));
      const mese=(ym,con15)=>{const b=B[`${l.id}|${ym}`];const L=b?bn(b.lordo):null;
        if(L>0){const c=bn(b.contribLav);mesi++;if(con15&&bn(b.sostPct)===15)b15+=C.SP.baseSost(b);return L-(c!=null&&c>=0?c:L*aliqTipo())-C.SP.baseSost(b);} // 24c.50: senza la base della sostitutiva
        const S=stimaVisibile(l,ym);if(!S||!(S.imponibile>=0))return 0;mesi++;if(con15)b15+=S.b15||0;
        return S.imponibile-(S.b15||0)+(S.mensilita||[]).reduce((a,x)=>a+(+x.imponibile||0),0);}; // 24c.50 · A1
      // 24c.50 · A2 (D-260, 04 t99 R-A2-3): reddito dell'anno fiscale: dicembre pagato dopo il 12 gennaio conta nell'anno dopo
      const E=D().entrate,dd=C.SP.dicDopo(l,y,E,today()),dp=C.SP.dicDopo(l,y-1,E,today());let dic=0;
      for(let m=1;m<=12;m++){const ym=`${y}-${C.pad(m)}`;if(!C.SP.inContratto(l,ym))continue;
        if(m===12&&dd.dopo){const n=mesi;dic=mese(ym,false);mesi=n;continue;}R+=mese(ym,true);}
      if(dp.dopo&&C.SP.inContratto(l,`${y-1}-12`))R+=mese(`${y-1}-12`,false);
      const dicSenza=C.SP.inContratto(l,`${y}-12`)&&dd.fonte==null; // T99-20: nessuna risposta e nessuna data
      if(mesi&&R>0)out.push({id:l.id,tipo:TR,R:C.r2(R),dal:l.dal||null,al:l.al||null,nome:l.nome,cong:l.conguaglio==='si',b15:C.r2(b15),dicDopo:dd.dopo&&C.SP.inContratto(l,`${y}-12`),dic:C.r2(dic),dicSenza});}catch(e){}}
  return {lavori:out,luglio,ritSport:C.r2(ritSport)};};
function datiMese(l,ym){const M=C.calcolaMese(l,turniDi(l.id),ym);const B=busteDi(l.id);const b=B[`${l.id}|${ym}`];const S=stimaVisibile(l,ym);
  return {M,S,netto:S?S.totale:null,busta:b,saldi:C.saldi(l,turniDi(l.id),B,ym)};}
window.datiMeseLavoro=datiMese;
// stipendio come lo contava la v23 (percentuale dell'ultima busta, oppure il lordo): serve solo alla domanda del primo avvio
// della v24 (E-10), che segna i mesi passati «con lo stesso importo di prima». Non è la stima (D-187).
window.stipendioV23=(l,ym)=>{const M=C.calcolaMese(l,turniDi(l.id),ym);const tr=C.trattenute(l,busteDi(l.id));
  return M.lordo!=null&&tr?r2(M.lordo*(1-tr.p)):(M.lordo||0);};
function nettoMese(l,ym){const {M,S,netto,busta}=datiMese(l,ym);const bN=busta?bn(busta.netto):null;if(bN!=null)return S&&S.tfrFine?{v:r2(bN+S.totale),fonte:'stima'}:{v:bN,fonte:'busta'};if(netto!=null)return {v:netto,fonte:'stima'};if(M.lordo)return {v:M.lordo,fonte:'lordo'};return {v:0,fonte:null};}
function totaleLavoro(periodo){const L=lavori();let v=0,stima=false;
  for(const l of L){const mesi=periodo.length===4?Array.from({length:12},(_,i)=>`${periodo}-${pad(i+1)}`):[window.Entrate?Entrate.meseLavoroIn(l,periodo):periodo]; // 24c.46
    for(const ym of mesi){const n=nettoMese(l,ym);v+=n.v;if(n.fonte&&n.fonte!=='busta')stima=true;}}return {v:r2(v),stima};}
window.totaleLavoro=totaleLavoro;
window.lavori=lavori;window.turniDi=turniDi;
window.vecchio={lavori,turniDi,busteDi,busteSenzaMese,stimaLav,stimaVisibile,datiMese,nettoMese,totaleLavoro,reddito2025:window.reddito2025,redditiLavori730:window.redditiLavori730,lordiLavoriSport:window.lordiLavoriSport,stipendioV23:window.stipendioV23,svuota:()=>spCache.clear()};
}
{ // pensione.js
const P=window.PenCalc;const n=P.n;const z=v=>n(v)||0;
const PEN=()=>D().pensione||(D().pensione={});
const FON=()=>D().fondi||(D().fondi={});
const CED=()=>D().cedolini||(D().cedolini={});
const profilo=()=>{const p=PEN().profilo;return p&&!p.deleted&&n(p.lordoMese)>0?p:null;};
const cedolini=()=>Object.values(CED()).filter(c=>c&&!c.deleted&&c.mese).sort((a,b)=>a.mese.localeCompare(b.mese));
const cedDi=ym=>{const c=CED()[ym];return c&&!c.deleted?c:null;};
const fondoDi=y=>{const f=FON()[y];return f&&!f.deleted?f:null;};
const ymDi=(y,m)=>`${y}-${pad(m)}`;
function mesiPensione(p,y){const per=P.periodo(p,y);if(!per.mesi)return [];const ora=today().slice(0,7);const ult=+y<+ora.slice(0,4)?12:+y===+ora.slice(0,4)?+ora.slice(5):0;
  const out=[];for(let m=per.primoMese;m<=ult;m++)out.push(ymDi(y,m));return out;}
function nelPeriodo(p,ym){const per=P.periodo(p,+ym.slice(0,4));return per.mesi>0&&+ym.slice(5)>=per.primoMese;}
// netto del cedolino se c'è, altrimenti la stima (decisione 2 di 02, approvata il 16/11/2026)
function pensioneMese(ym){const p=profilo();const c=cedDi(ym);
  if(c&&n(c.netto)!=null)return {v:r2(z(c.netto)),stima:false,ced:c};
  if(!p||!nelPeriodo(p,ym))return {v:0,stima:false};
  const s=P.stimaMese(p,ym);return {v:s||0,stima:true};}
window.pensioneMese=pensioneMese;
// 24c.40 (R-730 di 04 §1.2): pensione dell'anno y per la stima del 730 (tasse.js). Con i cedolini di tutti i mesi dell'anno, la somma
// della pensione lorda dei cedolini; altrimenti la stima di pencalc.js (12 mensilità + tredicesima, senza la quattordicesima esente)
window.pensione730=y=>{y=+y;const p=profilo();if(!p)return null;const per=P.periodo(p,y);if(!per.mesi)return null;
  const mesi=[];for(let m=per.primoMese;m<=12;m++)mesi.push(ymDi(y,m));const C=mesi.map(cedDi);
  const R=C.every(c=>c&&n(c.pensioneLorda)!=null)?r2(C.reduce((a,c)=>a+z(c.pensioneLorda),0)):P.stimaAnno(p,y).pensione;
  const dopo=P.periodo(p,y+1);
  return {R,dal:`${y}-${pad(per.primoMese)}-01`,al:`${y}-12-31`,senzaDetrazione:p.detrazione==='lavoro'&&per.mesi<12,
    luglio:dopo.mesi>0&&dopo.primoMese<=7,add:{reg:p.addReg,com:p.addCom}};};

window.Pensione={profilo};Object.assign(window.vecchio,{profilo,cedolini,cedDi,fondoDi,mesiPensione,nelPeriodo,pensioneMese,pensione730:window.pensione730});
}
{ // entrate.js
const EN=()=>D().entrate||(D().entrate={});
const num=v=>leggiNumero(v); // 24c.6 (P2): "1.260,00" e "1 260" valgono 1260 (numeri.js)
const ymOra=()=>today().slice(0,7);
// 43 (F1): le regole sono in entratecalc.js (funzioni pure, le stesse che userà l'app nativa); qui si leggono i dati dell'app
const EC=window.EntrateCalc,addMese=EC.addMese,mesiTra=EC.mesiTra;
const gm=d=>{const [y,m,g]=d.split('-');return `${g}/${m}/${y}`;};
const MESE=ym=>MESI[+ym.slice(5)-1];

// ---------- lettura dei dati (03, requisito 1: i dati del file su Drive non sono fidati) ----------
const RE_YM=EC.RE_YM,dataValida=EC.dataValida;
// voce entrata: {data, importo|null, mese} se valida; altrimenti null (= in attesa). Regole in entratecalc.js (R-D3, D-052, D-152)
const leggi=r=>EC.leggi(r,today()),leggiPag=g=>EC.leggiPag(g,today());

// ---------- le voci del mese (E-1) ----------
const lavoroDi=id=>lavori().find(l=>l.id===id);
function primoMeseLavoro(l){const c=[];if(l.dal&&RE_YM.test(String(l.dal).slice(0,7)))c.push(String(l.dal).slice(0,7));
  for(const t of turniDi(l.id))if(t.data)c.push(t.data.slice(0,7));
  for(const b of Object.values(D().buste||{}))if(b&&b.lid===l.id&&!b.deleted&&RE_YM.test(b.mese||''))c.push(b.mese);
  return c.length?c.sort()[0]:null;}
const mesiDa=EC.mesiDa;
// stipendio di un lavoro per il mese di competenza: importo proposto (E-3) e da dove viene
// 24c.21 (D-187): la stima è quella di StipCalc.stimaStipendio (stimaLavoro in stipendio.js); la busta del mese vince sempre.
// Fuori dal contratto (prima di «dal», dopo «al») nessuna stima (SP-K); nei mesi futuri la stima c'è anche senza turni (D-189).
function propostaLav(l,ym){const {M,S,busta}=datiMeseLavoro(l,ym);return EC.propostaLav({M,S,busta,inContratto:()=>StipCalc.SP.inContratto(l,ym)});}
// 24c.36: nel mese dopo «Al» la voce è il TFR di fine contratto (stima), non uno stipendio
const titoloLav=(pr,ym)=>pr&&pr.st&&pr.st.tfrFine&&pr.fonte==='stima'?'TFR di fine contratto':`Stipendio di ${MESE(ym)}`;
function propostaPen(ym){const x=pensioneMese(ym);if(!x||!(x.v>0))return null;return {imp:x.v,fonte:x.ced?'cedolino':'stima'};}
function mesiPen(){const P=window.Pensione;const p=P&&P.profilo?P.profilo():null;const c=[];
  if(p&&p.dal&&RE_YM.test(String(p.dal).slice(0,7)))c.push(String(p.dal).slice(0,7));
  for(const k of Object.keys(D().cedolini||{}))if(RE_YM.test(k)&&D().cedolini[k]&&!D().cedolini[k].deleted)c.push(k);
  return c.length?mesiDa(c.sort()[0],ymOra()):[];}
// 24c.46 (D-253, Ste 07/12/2026): ogni mese mostra lo stipendio che entra in quel mese. Di base arriva il mese dopo
// (busta di novembre → soldi di dicembre); con «Lo stesso mese» nel lavoro, nello stesso mese. Il TFR di fine contratto ha già
// il suo mese (quello dopo «Al») e non si sposta. Solo per mostrare: i conti contano sempre quando è segnato «Entrato».
const {pagaDopo,meseLavoroIn,tfrVoce,mesePaga}=EC; // mesePaga: mese in cui si mostra la voce
// tutte le voci fino al mese `fino` compreso
function voci(fino){fino=fino||ymOra();const out=[];const E=EN();
  for(const l of lavori()){for(const ym of mesiDa(primoMeseLavoro(l),fino)){const pr=propostaLav(l,ym);if(!pr)continue;const k=`lav|${l.id}|${ym}`;
      out.push({key:k,tipo:'lav',ym,l,titolo:titoloLav(pr,ym),fonteNome:l.nome||'Lavoro',pr,ent:leggi(E[k])});}}
  for(const ym of mesiPen()){if(ym>fino)continue;const pr=propostaPen(ym);if(!pr)continue;const k=`pen|${ym}`;
    out.push({key:k,tipo:'pen',ym,titolo:`Pensione di ${MESE(ym)}`,fonteNome:'Pensione',pr,ent:leggi(E[k])});}
  for(const d of dovuti()){if(d.ym>fino)continue;if(!d.pag&&window.Fatture&&Fatture.coperto(d.key))continue; /* v27 · P2a: compensi dentro una fattura da incassare: c'è la fattura in «Ancora da incassare» */const k='prog|'+d.key;
    out.push({key:k,tipo:'prog',t:d.t,ym:d.ym,pid:d.pid,titolo:`${d.t==='r'?'Rimborsi':'Compensi'} di ${MESE(d.ym)}`,fonteNome:d.p.nome,pr:{imp:d.imp,fonte:'calcolo'},previsto:meseIncasso(d.pid,d.ym,d.t),ent:leggiPag(pagamenti()[d.key])});}
  return out;}
// una voce per chiave (anche di mesi futuri)
function voce(key){const m=/^(lav)\|([^|]+)\|(\d{4}-\d{2})$/.exec(key)||/^(pen)\|(\d{4}-\d{2})$/.exec(key)||/^prog\|([^|]+)\|(\d{4}-\d{2})\|([or])$/.exec(key);if(!m)return null;
  if(m[1]==='lav'){const l=lavoroDi(m[2]);if(!l)return null;const ym=m[3];const pr=propostaLav(l,ym)||{imp:null,fonte:null};
    return {key,tipo:'lav',ym,l,titolo:titoloLav(pr,ym),fonteNome:l.nome||'Lavoro',pr,ent:leggi(EN()[key])};}
  if(m[1]==='pen'){const ym=m[2];const pr=propostaPen(ym)||{imp:null,fonte:null};return {key,tipo:'pen',ym,titolo:`Pensione di ${MESE(ym)}`,fonteNome:'Pensione',pr,ent:leggi(EN()[key])};}
  const pk=key.slice(5);const d=dovuti().find(x=>x.key===pk);const [pid,ym,t]=pk.split('|');const p=prog(pid);if(!p)return null;
  return {key,tipo:'prog',t,ym,pid,titolo:`${t==='r'?'Rimborsi':'Compensi'} di ${MESE(ym)}`,fonteNome:p.nome,pr:{imp:d?d.imp:null,fonte:'calcolo'},previsto:meseIncasso(pid,ym,t),ent:leggiPag(pagamenti()[pk])};}
// 24c.45 (Ste, 07/12/2026): con la busta del mese che ha il netto conta la busta, sempre: anche se lo stipendio era già
// segnato «Entrato» con la stima o con un'altra cifra (prima restava la cifra segnata e la busta dava solo un avviso, T-S7)
const {dallaBusta,importoDi}=EC;

// ---------- soldi entrati per mese della data di entrata (E-2) ----------
// Una sola lettura di tutti i dati: contiAnno la usa per i 12 mesi.
// 24c.61 (Ste, 10/12/2026): lo stipendio può entrare in anticipo (dal 20 del mese), ma conta nel suo mese di paga, per tenere
// separati i mesi; se entra in ritardo conta nel mese in cui è segnato. Mese che conta = il più tardi tra mese di paga e mese
// della data (o meseConto della banca). Solo lavoro dipendente; i dati salvati non cambiano. La voce si calcola solo se serve.
const meseConta=(k,e)=>{const m=/^lav\|([^|]+)\|(\d{4}-\d{2})$/.exec(k);return EC.meseConta(k,e,m?lavoroDi(m[1]):null,voce);};
// leggere non crea raccolte in D(): la busta si guarda solo se c'è (v24c17:546)
function indice(){const B=D().buste;return EC.indice({E:EN(),oggi:today(),lavoroDi,haBusta:(lid,ym)=>!!(B&&B[`${lid}|${ym}`]),propostaLav,propostaPen,voce,dovuti:dovuti()});}
Object.assign(window.vecchio,{primoMeseLavoro,propostaLav,titoloLav,propostaPen,mesiPen,voci,voce,indice});
}
