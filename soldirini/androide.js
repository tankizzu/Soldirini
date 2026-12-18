'use strict';
// ================= Soldirini 38: «Spese dalla banca» da Soldirini (app per Android) =================
// Piano report/01-sviluppo-piano-notifiche-da-soldirini-2026-12-14.md §1-§3; parere di 03 consegne/03-notifiche-da-soldirini.md.
// Strada A (regola di Ste del 14/12: niente dati nell'indirizzo, che Chrome salva nella cronologia): l'app apre Soldirini con
// l'indirizzo pulito e poi parla con la pagina su un canale postMessage di Chrome (Trusted Web Activity). Si accetta SOLO il
// primo messaggio con l'origine android-app:// della nostra app, verificata da Chrome con assetlinks.json (use_as_origin), e
// si usa SOLO la porta che porta con sé (03, consegne/03-app-nativa.md). Sul canale arrivano: lo stato della lettura, la coda
// delle spese dalla banca e la spesa di un link #spesa aperto con l'app. Tornano all'app solo i codici delle spese decise.
// Lo stato sta SOLO in sessionStorage (la finestra dell'app; le schede di Chrome hanno la loro), mai in localStorage, che
// l'app e Chrome condividono. In localStorage resta solo «la domanda è già stata fatta» (soldirini-banca-chiesto = 1).
// Testi di 02: consegne/02-notifiche-da-soldirini.md §1, §1.1 e §2.
(function(g){
const PACCHETTO='io.github.tankizzu.soldirini',SESS='soldirini-app',CHIESTO='soldirini-banca-chiesto';
// apre «Spese dalla banca» nell'app (ApriSpese: esportata, non legge niente dal link, H3 di 03)
const LINK=`intent://notifiche#Intent;scheme=soldirini-banca;package=${PACCHETTO};end`;
const $a=id=>document.getElementById(id);
function leggi(){try{return JSON.parse(sessionStorage.getItem(SESS)||'null');}catch(e){return null;}}
function scrivi(x){try{sessionStorage.setItem(SESS,JSON.stringify(x));}catch(e){}}
// --- il canale con l'app ---
// 53.1: le origini con cui Chrome consegna il canale. Chrome costruisce la sorgente dal sito verificato con use_as_origin:
// «android-app://tankizzu.github.io/<pacchetto>» (OriginVerifier.getPostMessageUriFromVerifiedOrigin). Il Chrome di oggi la
// trasforma in un'origine (MessagePortProvider::PostMessageToFrame, url::Origin::Create) e, siccome android-app è uno schema
// «standard» in Chrome per Android, il pacchetto (che sta nel percorso) si perde: la pagina vede «android-app://tankizzu.github.io».
// Il Chrome dell'emulatore del 14/12 passava ancora la forma intera. Si accettano solo queste due: la forma corta la produce solo
// un'app che assetlinks.json di tankizzu.github.io autorizza con use_as_origin, cioè solo io.github.tankizzu.soldirini; una
// pagina web che manda un messaggio ha sempre la sua origine https://… e non può fingere questa.
const ORIGINI_APP=['android-app://tankizzu.github.io/'+PACCHETTO,'android-app://tankizzu.github.io'];
let porta=null;
// 53.1, diagnosi da togliere dopo la prova (00, 18/12): dell'ultimo messaggio con porte si tengono SOLO l'origine, il numero di
// porte e se è stato accettato, in sessionStorage (questa finestra), e si mostrano in Impostazioni → Account → Spese dalla banca.
const DIAGNOSI='soldirini-app-diagnosi';
function diagnosi(o,n,ok,presto){try{sessionStorage.setItem(DIAGNOSI,JSON.stringify({o:String(o).slice(0,120),p:n,ok,presto:!!presto}));}catch(e){}voce();}
// 53.2: com'è andata la coda arrivata dall'app (solo numeri ed esito, nessun dato delle spese)
function notaCoda(x){const d=leggiDiagnosi();if(!d)return;Object.assign(d,x);try{sessionStorage.setItem(DIAGNOSI,JSON.stringify(d));}catch(e){}voce();}
function leggiDiagnosi(){try{const x=JSON.parse(sessionStorage.getItem(DIAGNOSI)||'null');return x&&typeof x==='object'?x:null;}catch(e){return null;}}
function stato_(x){scrivi({lettura:[0,1,2].includes(x.lettura)?x.lettura:null,v:Number.isInteger(x.v)&&x.v>=0&&x.v<1e5?x.v:null});
  voce();ritorno();setTimeout(chiedi,900);}
// un messaggio dall'app: testo JSON {t:'stato'|'coda'|'spesa', …}; ogni altra forma si butta
function dallApp(d){let x;try{x=typeof d==='string'&&d.length<2e5?JSON.parse(d):null;}catch(e){return;}
  if(!x||typeof x!=='object')return;
  if(x.t==='stato')stato_(x);
  else if(x.t==='coda'&&g.SpeseBanca){const r=SpeseBanca.ricevi(x.voci,x.apri);if(r)notaCoda({c:`${r.ok} su ${r.n}`,apri:r.apri});}
  else if(x.t==='spesa'&&g.Veloce)Veloce.daLink({spesa:x.spesa==null?null:String(x.spesa),dove:x.dove==null?null:String(x.dove),data:x.data==null?null:String(x.data)});}
function manda(o){if(porta)try{porta.postMessage(JSON.stringify(o));}catch(e){}}
function canale(e,presto){const n=e.ports?e.ports.length:0;
  if(!ORIGINI_APP.includes(e.origin)||n!==1){if(n)diagnosi(e.origin,n,false,presto);return;}
  diagnosi(e.origin,n,true,presto);
  if(porta)try{porta.close();}catch(x){} // l'app ha riaperto il canale (Soldirini riaperto dall'app): vale l'ultimo
  porta=e.ports[0];porta.onmessage=m=>dallApp(m.data);
  if(g.SpeseBanca)SpeseBanca.collega(k=>manda({t:'fatte',k}));
  manda({t:'pronta'});}
g.addEventListener('message',e=>canale(e,false));
// dentro l'app: il segno di questa finestra, oppure (prima apertura senza segno) il referrer android-app:// dell'app
function inApp(){if(leggi())return true;
  if(/^android-app:\/\/io\.github\.tankizzu\.soldirini(\/|$)/.test(document.referrer||'')){scrivi({lettura:null,v:null});return true;}
  return false;}
const stato=()=>{const x=leggi();return x?x.lettura:null;};
// la voce in Impostazioni → Account (dopo Promemoria), solo nell'app: pastiglia, testo e pulsante (02 §2)
const STATI={
  0:{tag:'Spenta',cls:'no',t:'Soldirini legge le notifiche di pagamento della tua banca e ti prepara le spese da aggiungere.',b:'Accendi',a:'Accendi la lettura delle spese dalla banca'},
  1:{tag:'Da completare',cls:'w',t:'Manca un passo: Android non ha ancora dato a Soldirini l’accesso alle notifiche.',b:'Completa',a:'Completa la lettura delle spese dalla banca'},
  2:{tag:'Accesa ✓',cls:'ok',t:'Le spese trovate compaiono in cima al Calendario. Per cambiare banca o spegnerla, tocca Apri.',b:'Apri',a:'Apri Spese dalla banca nell’app'},
  null:{tag:'',cls:'',t:'Tocca Apri per vedere se è accesa.',b:'Apri',a:'Apri Spese dalla banca nell’app'}};
function voce(){const d=$a('accLettura');if(!d)return;const si=inApp(),dg=leggiDiagnosi(),pd=$a('lbDiag');
  if(pd){pd.hidden=!dg;pd.textContent=!dg?'':(dg.ok?`Prova del canale: arrivato dall’app (${dg.o})${dg.presto?', prima del caricamento':''}.`:`Prova del canale: messaggio scartato, origine «${dg.o||'vuota'}», porte ${dg.p}.`)+
    (dg.c?` Spese ricevute: ${dg.c}. Da aprire: ${dg.apri}.`:'');}
  d.hidden=!si&&!dg;if(!si&&!dg)return;
  const x=STATI[stato()]||STATI.null,tg=$a('lbTag');
  tg.textContent=x.tag;tg.hidden=!x.tag;tg.className='tag'+(x.cls?' '+x.cls:'');
  $a('lbTesto').textContent=x.t;const b=$a('lbApri');b.textContent=x.b;b.setAttribute('aria-label',x.a);}
// apre «Spese dalla banca» nell'app; al ritorno (Torna a Soldirini) un toast dice com'è andata (02 §1.1)
const PARTITO='soldirini-app-partito';
const apri=()=>{try{sessionStorage.setItem(PARTITO,'1');}catch(e){}location.href=LINK;};
function ritorno(){let p=false;try{p=sessionStorage.getItem(PARTITO)==='1';sessionStorage.removeItem(PARTITO);}catch(e){}
  if(!p||typeof toast!=='function')return;const l=stato();
  if(l===2)toast('✓ Lettura accesa. Le prossime spese con la carta le trovi in cima al Calendario.');
  else if(l===1)toast('Manca un passo: dai a Soldirini l’accesso alle notifiche. Impostazioni → Account → Spese dalla banca → Completa.','',8000);}
// la domanda, una volta sola, solo nell'app, solo con la lettura spenta e senza altre finestre aperte (02 §1)
function libero(){if(g.Primo&&Primo.attivo())return false;
  return [...document.querySelectorAll('.modal')].every(m=>m.hidden);}
function chiedi(){const m=$a('lbModal');if(!m||!m.hidden||!inApp()||stato()!==0)return;
  try{if(localStorage.getItem(CHIESTO)==='1')return;}catch(e){return;}
  if(!libero())return;
  try{localStorage.setItem(CHIESTO,'1');}catch(e){} // conta come fatta appena si vede: non torna
  m.hidden=false;document.body.classList.add('noscroll');}
function risposta(si){const m=$a('lbModal');if(!m||m.hidden)return;m.hidden=true;
  if([...document.querySelectorAll('.modal')].every(x=>x.hidden))document.body.classList.remove('noscroll');
  if(si)apri();else if(typeof toast==='function')toast('Puoi accenderla quando vuoi: Impostazioni → Account → Spese dalla banca.');}
const aperta=()=>{const m=$a('lbModal');return !!m&&!m.hidden;};
function avvio(){voce();const b=$a('lbApri');if(b)b.onclick=apri;
  const m=$a('lbModal');if(m){$a('lbSi').onclick=()=>risposta(true);$a('lbNo').onclick=()=>risposta(false);
    m.addEventListener('click',e=>{if(e.target===m)risposta(false);});}
  setTimeout(chiedi,900);document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(chiedi,600);});}
g.Androide={inApp,_dallApp:dallApp,_nota:notaCoda,stato,voce,chiedi,LINK,aperta,nonOra:()=>risposta(false)};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',avvio);else avvio();
// 53.2: il canale arrivato prima di questo file (tenuto da parte da archivio.js), dopo che tutto il file è pronto
{const e=g.__canaleInAttesa;if(typeof g.__smettiDiTenereCanale==='function')g.__smettiDiTenereCanale();if(e)canale(e,true);}
})(window);
