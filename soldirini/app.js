'use strict';
// ================= Soldirini =================
// v24csp (D-048): un altro sito non può mostrare Soldirini dentro un suo riquadro per ingannare i tocchi
// (con il solo <meta> la CSP non permette frame-ancestors). Dentro un riquadro la pagina resta nascosta.
const IN_RIQUADRO=(()=>{try{return window.top!==window.self;}catch(e){return true;}})();
if(IN_RIQUADRO)document.documentElement.style.display='none';
// v24csp: blocchi della politica di sicurezza (CSP), solo in memoria (mai su Drive né nel telefono).
// Si tengono ora, tipo (direttiva) e solo il nome del sito: niente indirizzo completo, campione di codice o file sorgente.
const CSP_BLOCCHI=[];let cspTotale=0;
function cspDaDove(u){
  if(!u)return 'in linea';
  if(/^(inline|eval|wasm-eval|data|blob|trusted-types-sink|trusted-types-policy)$/.test(u))return {inline:'in linea',eval:'eval','wasm-eval':'eval'}[u]||u;
  try{const x=new URL(u);return x.protocol==='data:'?'data':x.protocol==='blob:'?'blob':x.host||x.protocol.replace(':','');}catch(e){return 'altro';}
}
document.addEventListener('securitypolicyviolation',e=>{
  cspTotale++;CSP_BLOCCHI.unshift({ora:Date.now(),dir:String(e.effectiveDirective||e.violatedDirective||'').split(' ')[0],da:cspDaDove(e.blockedURI)});
  if(CSP_BLOCCHI.length>20)CSP_BLOCCHI.length=20; // 24c.42 · D-188 n. 16 (D-137): nessun riquadro nella vista; i blocchi restano solo in memoria per le prove
});
const CFG={
  CLIENT_ID:'1065907133263-mi5uke963ickepji7mv0cja048asl5q8.apps.googleusercontent.com',
  API_KEY:'AIzaSyCW_oQK4jbdIiCPZuVmdkQKvYvTvVs7fZM',
  APP_ID:'1065907133263',
  SCOPE:'https://www.googleapis.com/auth/drive.file'
};
const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const parseYmd=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d);};
// 24c.2 (D-106): punto delle migliaia anche sotto 10.000 ("1.500,00 €"): in italiano il navigatore lo mette solo da 10.000
const eur=n=>Number(n||0).toLocaleString('it-IT',{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:'always'})+' €';
// 85 (02, V1 e V2): «€» legato alla cifra dove andava a capo da solo (in cima alle schede della partita IVA); con zero niente meno
const eurNb=n=>eur(n).replace(/ €$/,'\u00a0€');
const meno0=n=>Math.round(Math.abs(Number(n)||0)*100)===0?eur(0):'− '+eur(n);
const nf=(n,d=2)=>Number(n||0).toLocaleString('it-IT',{maximumFractionDigits:d});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// v24c (V7 di 03): valori dei dati negli attributi. Numeri: solo se sono numeri; date: solo AAAA-MM-GG; immagini: solo JPEG, PNG o WebP in base64
const numAttr=v=>{if(v==null||v==='')return '';const n=Number(String(v).replace(',','.'));return Number.isFinite(n)?esc(v):'';};
const dataAttr=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v:'';
const imgOk=v=>typeof v==='string'&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(v)?v:'';
const clone=o=>JSON.parse(JSON.stringify(o));
const uid=()=>Date.now().toString(36).slice(-4)+Math.random().toString(36).slice(2,8);
// R-ARR2 (D-188 n. 13): un solo arrotondamento al centesimo, come Excel (77,475 → 77,48; 1,005 → 1,01; −1,005 → −1,01)
const r2=n=>{const x=+n||0;return Math.sign(x)*Math.round(+(Math.abs(x)*100).toPrecision(12))/100;};
const MESI=['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];
const GIORNI=['domenica','lunedì','martedì','mercoledì','giovedì','venerdì','sabato'];
const monthName=ym=>{const [y,m]=ym.split('-').map(Number);return `${MESI[m-1]} ${y}`;};
const lastDay=ym=>{const [y,m]=ym.split('-').map(Number);return new Date(y,m,0).getDate();};
const today=()=>ymd(new Date());
const TIPI={allenamento:'Allenamento',partita:'Partita',amichevole:'Amichevole',lavoro:'Lavoro',altro:'Altro'};
const COLORI=['#5b6475','#7d5c52','#6e6079','#776a52','#58665f','#8a6f3e','#4f6d7a','#7a5566','#707070'];
// 24.1 (D-077): i colori arrivano anche da Drive: nella pagina (stile in linea) va solo un #rrggbb, altrimenti un grigio
// 24.1 (D-077): un pagamento dei progetti letto da Drive conta solo con pagato===true e una data AAAA-MM-GG vera (come leggiPag di entrate.js)
const dataOk=d=>{if(typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d))return false;const [y,m,g]=d.split('-').map(Number);const x=new Date(y,m-1,g);return x.getFullYear()===y&&x.getMonth()===m-1&&x.getDate()===g;};
// 24c.7 (D-142, R-D3): un pagamento con la data dopo oggi vale "non ancora entrato" fino a quel giorno, come leggiPag() di entrate.js
const pagOk=g=>!!g&&typeof g==='object'&&g.pagato===true&&dataOk(g.data)&&g.data<=today();
const colOk=c=>typeof c==='string'&&/^#[0-9a-fA-F]{6}$/.test(c)?c:'#707070';
const min=t=>{const m=/^(\d{1,2})[:.](\d{2})$/.exec(String(t||'').trim());return m?(+m[1])*60+(+m[2]):null;};
const normT=t=>{const v=min(t);return v==null?'':`${Math.floor(v/60)}:${pad(v%60)}`;};

// ---------------- dati ----------------
const STORE='soldirini-v1'; // v24 (D-070): codice della demo tolto
const emptyData=()=>({v:1,pagamenti:{},impost:{soglie:null,tema:'auto',promemoria:false,updatedAt:0},profilo:{cognome:'',nome:'',natoA:'',dataNascita:'',residenza:'',via:'',cf:'',auto:{modello:'',targa:''},updatedAt:0},progetti:{},eventi:{},mesi:{},files:{},root:null});
// v24b (D-054, D-064): i dati arrivano da archivio.js (IndexedDB). Se IndexedDB non c'è o non risponde, come nella v24 da localStorage.
const ARCH=window.Archivio&&Archivio.modo==='idb'?Archivio:null;
let DB=(ARCH?ARCH.iniziale:(()=>{try{return JSON.parse(localStorage.getItem(STORE)||'null');}catch(e){return null;}})())||{};
if(ARCH)ARCH.iniziale=null; // 03 (tornata 22, 1.3 B): dopo l'avvio i dati restano solo in DB
DB.data=DB.data||emptyData();
DB.meta=Object.assign({dataId:null,seq:0,synced:0,lastSync:0,queue:{},account:null},DB.meta||{});
// v24b: persist() resta senza attesa; con IndexedDB la scrittura va in fila in archivio.js (una alla volta, sempre lo stato più recente)
// v24b: dati già spostati in IndexedDB che ora non risponde: si vede la vecchia copia, ma non si riscrive (punto di ritorno)
// e le modifiche non contano come salvate (Drive le riceve comunque alla sincronizzazione). Testo provvisorio, da confermare con 02.
const LS_FERMO=!ARCH&&!!(window.Archivio&&Archivio.dopoSpostamento);
function persist(){if(ARCH){ARCH.salva();return;}if(LS_FERMO)return; /* la fascia in alto lo dice (fasciaLsFermo) */try{localStorage.setItem(STORE,JSON.stringify(DB));}catch(e){toast(MSG_MEMORIA_PIENA,'err',8000);}}
// 24b.1 (02, tornata 22 A3)
const MSG_MEMORIA_PIENA='⚠ Memoria del telefono piena: le ultime modifiche non sono salvate. Libera un po’ di spazio, poi Soldirini riprova alla prossima modifica.';
// v24b: utente nuovo, o IndexedDB svuotato dopo lo spostamento: il primo salvataggio scrive il segno (R1.4)
if(ARCH&&!DB.meta.archivio){DB.meta.archivio={da:ARCH.da||'nuovo',il:new Date().toISOString(),versione:'24b'};persist();}
const salvataggioInErrore=()=>!!(ARCH&&ARCH.errore)||LS_FERMO; // R2.2: synced non avanza su dati mai salvati sul telefono
const D=()=>DB.data;
const progetti=(all)=>Object.values(D().progetti).filter(p=>all||!p.deleted).sort((a,b)=>(a.ordine??0)-(b.ordine??0)||String(a.nome||'').localeCompare(String(b.nome||'')));
const prog=id=>D().progetti[id];
const eventiTutti=()=>Object.values(D().eventi).filter(e=>!e.deleted);
const eventi=()=>eventiTutti().filter(e=>e.stato!=='previsto');
const eventiDel=(fn,tutti)=>(tutti?eventiTutti():eventi()).filter(fn).sort((a,b)=>(a.data+(a.ora||'')+a.created).localeCompare(b.data+(b.ora||'')+b.created));

function changed(){DB.meta.seq++;persist();scheduleSync(2500);}
function markExport(keys){for(const k of keys)if(k)DB.meta.queue[k]=Date.now();}
const exportKeysOf=e=>{if(!e)return [];const y=e.data.slice(0,4),k=[];const cu=prog(e.pid)?.modello?.tipo==='custom';if(cu)k.push(`cust|${e.pid}|${y}`);else if(e.rimborso||(e.spese||[]).length)k.push(`rimb|${e.pid}|${y}`);if(e.ore)k.push(`ore|${y}`);return k;};

function nuovoProgetto(o={}){
  const n=progetti(true).length;const used=new Set(progetti().map(p=>p.colore));
  return Object.assign({id:uid(),nome:'',colore:COLORI.find(c=>!used.has(c))||COLORI[n%COLORI.length],ordine:n,cartella:null,parent:null,
    rimborso:{attivo:true,origine:'',tariffa:'',tariffaData:'',occasione:'',mansione:'',squadra:'',assoc:{riga1:'Spett.le',nome:'',nomeBig:'',via:'',citta:'',cf:''},luoghi:[],logo:null},
    ore:{attivo:false,tariffa:'',ritenuta:20,fasce:[]},
    def:{tipo:'lavoro'},updatedAt:Date.now()},o); /* 53 (prova di Ste): «Lavoro» di base; «Allenamento» solo per i compensi sportivi (tasse.js pjCat) */
}

// ---------------- calcoli ----------------
// 48 (F6): i conti dei progetti stanno in progcalc.js (ProgCalc, puro); qui restano i richiami con i dati dell'app.
// ctxProg: il contatore dei compensi sportivi vale finché non cambiano i dati (stessa chiave di prima in tasse.js).
// 52: la stessa cache tiene anche il contatore delle prestazioni occasionali (chiave 'occ|AAAA'); la chiave cambia con i dati, le soglie e il giorno
const PC=()=>window.ProgCalc;const PCC={k:'',m:new Map()};
// soglia() è in plus.js: al primo disegno può non esserci ancora (archivio.js SCRIPT), allora valgono i limiti di partenza
const sogliaO=(k,v)=>typeof soglia==='function'?soglia(k):v;
const chiaveSport=()=>DB.meta.seq+'|'+Object.keys(D().eventi).length+'|'+sogliaO('sport15',15000)+'|'+sogliaO('occ5',5000)+'|'+today();
const cacheProg=()=>{const k=chiaveSport();if(PCC.k!==k){PCC.k=k;PCC.m=new Map();}return PCC.m;};
const cacheSport={has:k=>cacheProg().has(k),get:k=>cacheProg().get(k),set:(k,m)=>cacheProg().set(k,m)};
// soglia (tasse.js) si legge solo quando serve, come prima
function ctxProg(){return {d:D(),oggi:today(),get soglia15(){return soglia('sport15');},get soglia5(){return sogliaO('occ5',5000);},get sogliaVend(){return sogliaO('vend',6410.26);},cache:cacheSport,
  lavoriSport:(y,esc)=>typeof window.lordiLavoriSport==='function'?window.lordiLavoriSport(y,esc):[]};}
const oreFasce=f=>PC().oreFasce(f);
const oreOf=e=>PC().oreOf(e);
const isFisso=e=>PC().isFisso(e);
function soldiOre(e){return PC().soldiOre(ctxProg(),e);}
function contiAttivita(evs){return PC().contiAttivita(ctxProg(),evs);}
const kmOf=e=>PC().kmOf(e);
const motivo=e=>PC().motivo(ctxProg(),e);
const etichetta=e=>PC().etichetta(ctxProg(),e);
const meseKey=(pid,ym)=>`${pid}|${ym}`;
const meseExtra=(pid,ym)=>PC().meseExtra(ctxProg(),pid,ym);
const docData=(pid,ym)=>PC().docData(ctxProg(),pid,ym);
const riepilogo=prefix=>PC().riepilogo(ctxProg(),prefix); // prefix: 'YYYY-MM' o 'YYYY'

// ---------------- unione dati (vince la modifica più recente) ----------------
function mergeMap(a,b){const o={};for(const k of new Set([...Object.keys(a||{}),...Object.keys(b||{})])){const x=a?.[k],y=b?.[k];o[k]=!x?y:!y?x:((y.updatedAt||0)>(x.updatedAt||0)?y:x);}return o;}
function mergeStorico(a,b){const m={};for(const x of [...(a||[]),...(b||[])])m[x.id]=x;return Object.values(m).sort((x,y)=>x.t-y.t).slice(-400);}
function mergeData(a,b){
  if(!b)return a;
  return {v:1,profilo:(b.profilo?.updatedAt||0)>(a.profilo?.updatedAt||0)?b.profilo:a.profilo,
    pagamenti:mergeMap(a.pagamenti,b.pagamenti),impost:(b.impost?.updatedAt||0)>(a.impost?.updatedAt||0)?b.impost:(a.impost||b.impost),
    progetti:mergeMap(a.progetti,b.progetti),eventi:mergeMap(a.eventi,b.eventi),mesi:mergeMap(a.mesi,b.mesi),files:mergeMap(a.files,b.files),
    cu:mergeMap(a.cu,b.cu),storico:mergeStorico(a.storico,b.storico),
    root:(b.root?.updatedAt||0)>(a.root?.updatedAt||0)?b.root:a.root};
}
const canon=o=>JSON.stringify(o,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.keys(v).sort().reduce((r,x)=>(r[x]=v[x],r),{}):v);

// ================= Google: accesso =================
let TOK=(()=>{try{return JSON.parse(localStorage.getItem('soldirini-tok')||'null');}catch(e){return null;}})();
let tokenClient=null,tokWait=null;
/* v30: se lo script è già nella pagina (un altro caricamento in corso) si aspetta l'oggetto di quel file, non gapi per tutti */
const PRONTO={'lib/jspdf.umd.min.js':()=>window.jspdf,'lib/html2canvas.min.js':()=>window.html2canvas,'lib/pdf-lib.min.js':()=>window.PDFLib,'lib/pdf.min.js':()=>window.pdfjsLib,'https://accounts.google.com/gsi/client':()=>window.google?.accounts?.oauth2,'https://apis.google.com/js/api.js':()=>window.gapi};
const loadScript=src=>new Promise((res,rej)=>{const c=document.querySelector(`script[src="${src}"]`),ok=()=>PRONTO[src]?!!PRONTO[src]():!!(c&&c.dataset.caricato);
  if(c){if(ok())return res();const t=setInterval(()=>{if(ok()){clearInterval(t);res();}},50);c.addEventListener('error',()=>{clearInterval(t);rej(new Error('Non riesco a caricare '+src));});setTimeout(()=>{clearInterval(t);rej(new Error('caricamento'))},15000);return;}
  const s=document.createElement('script');s.src=src;s.async=true;s.onload=()=>{s.dataset.caricato='1';res();};s.onerror=()=>{s.remove();rej(new Error('Non riesco a caricare '+src));};document.head.appendChild(s);});
// 58 (ottimizzazione approvata da Ste): le librerie dei PDF si caricano la prima volta che servono (dalla copia del service worker, anche senza rete)
async function libPdf(){if(!window.jspdf)await loadScript('lib/jspdf.umd.min.js');if(!window.html2canvas)await loadScript('lib/html2canvas.min.js');}
function gisReady(){return !!window.google?.accounts?.oauth2;}
// v25 (V12, V16 di 03): lo script di Google si scarica solo con un account collegato o dopo la scelta di Google Drive
// (forza=true: un tocco che porta all'accesso). Chi ha scelto «Solo su questo telefono» non contatta Google.
const gisPermesso=()=>!!DB.meta.account||DB.meta.salva==='drive'||window.__provePrimoAvvio==='fatto';
async function prepGis(forza){if(!navigator.onLine||!(forza||gisPermesso()))return;try{await loadScript('https://accounts.google.com/gsi/client');initTokenClient();}catch(e){}}
function initTokenClient(){
  if(tokenClient||!gisReady())return;
  tokenClient=google.accounts.oauth2.initTokenClient({client_id:CFG.CLIENT_ID,scope:CFG.SCOPE,
    callback:r=>{if(r.error){tokWait?.rej(new Error(r.error_description||r.error));tokWait=null;return;}
      TOK={access:r.access_token,exp:Date.now()+(+r.expires_in||3600)*1000,scope:r.scope};try{localStorage.setItem('soldirini-tok',JSON.stringify(TOK));}catch(e){}
      tokWait?.res(TOK.access);tokWait=null;},
    error_callback:err=>{tokWait?.rej(err.type==='popup_closed'?new ErrApp('Accesso annullato.'):err.type==='popup_failed_to_open'?new ErrApp('Il browser ha bloccato la finestra di accesso: permettila e riprova.'):new Error(err.message||err.type));tokWait=null;}});
}
const tokenOk=()=>TOK&&TOK.access&&TOK.exp>Date.now()+60000;
// interactive=true solo da un tocco dell'utente (apre la finestra di Google)
function getToken(interactive){
  if(tokenOk())return Promise.resolve(TOK.access);
  if(!interactive)return Promise.resolve(null);
  if(!tokenClient){initTokenClient();if(!tokenClient)return Promise.reject(new ErrApp(navigator.onLine?'Google non è ancora pronto, riprova tra un attimo.':'Serve la connessione per accedere.'));}
  return new Promise((res,rej)=>{tokWait={res,rej};
    tokenClient.requestAccessToken({prompt:DB.meta.account?'':'consent',login_hint:DB.meta.account?.email||undefined});});
}
async function login(){
  try{
    if(!tokenClient)await prepGis(true); // v25 (V16): lo script di Google arriva solo adesso
    await getToken(true);
    const me=await gfetch('GET',`${DRIVE}/about?fields=user(displayName,emailAddress,photoLink)`);
    const prev=DB.meta.account?.email;
    if(prev&&prev!==me.user.emailAddress){
      // 24c.31 (U2, D-221): finestra dell'app al posto di confirm(), con il verbo sul pulsante
      if(!await ask(`<b class="dlgt">Cambiare account?</b><span class="dlgp">Prima eri collegato come ${esc(prev)}. Passando a ${esc(me.user.emailAddress)}, i dati su questo telefono vengono sostituiti con quelli del nuovo account.</span>`,[{t:'Annulla',v:false,cls:'ghost'},{t:'Cambia account',v:true}],true)){TOK=null;return;}
      if(!await confermaFileInAttesa()){TOK=null;return;}
      if(ARCH)ARCH.blocca();DB.data=emptyData();DB.meta.dataId=null;DB.meta.queue={};DB.meta.gen=0;DB.meta.drivePausa=null;DB.meta.sostituzione=null;
      await togliDatiVecchi(); // v24b (R3.4, D-087 1b): anche la vecchia copia e buste/cedolini in attesa del vecchio account
      if(ARCH)await ARCH.nuovaEpoca(); // v24c (V10)
    }
    DB.meta.account={email:me.user.emailAddress,name:me.user.displayName,photo:me.user.photoLink};persist();
    toast('Accesso fatto: '+me.user.emailAddress);
    await sync(true);
  }catch(e){toast(errMsg(e),'err');}
  render();
}
async function logout(){
  // 24c.31 (U2, D-221): finestre dell'app al posto di confirm(), con il verbo sul pulsante
  if(!await ask('<b class="dlgt">Uscire da questo account?</b><span class="dlgp">I dati salvati su Google Drive restano lì.</span>',[{t:'Annulla',v:false,cls:'ghost'},{t:'Esci',v:true}],true))return;
  if(DB.meta.seq>DB.meta.synced&&!await ask('<b class="dlgt">Ci sono modifiche non ancora salvate su Google Drive</b><span class="dlgp">Se esci ora, le perdi.</span>',[{t:'Annulla',v:false,cls:'ghost'},{t:'Esci e perdi le modifiche',v:true,cls:'danger'}],true))return;
  try{if(TOK?.access&&window.google?.accounts?.oauth2)google.accounts.oauth2.revoke(TOK.access,()=>{});}catch(e){}
  if(!await confermaFileInAttesa())return;
  TOK=null;localStorage.removeItem('soldirini-tok');
  // 03 t86 (3a): la spesa veloce in attesa e una condivisione rimasta a metà non passano a chi entra dopo
  try{sessionStorage.removeItem('soldirini-spesa-attesa');}catch(e){}try{if(window.caches)await caches.delete('condividi-soldirini');}catch(e){}
  // v24b (R3.4, R3.6, D-087 1b): dati in IndexedDB, vecchia copia soldirini-v1, token e soldirini-file; le altre app non si toccano
  const segno=DB.meta.archivio;if(ARCH)ARCH.blocca(); // v24c (V10): niente unione con un'altra scheda fino alla scrittura con l'epoca nuova
  DB={data:emptyData(),meta:{dataId:null,seq:0,synced:0,lastSync:0,queue:{},account:null,skipWelcome:true,archivio:segno}};persist();
  // v24c (V10): scrittura senza unione con un'epoca nuova, così un'altra scheda aperta non rimette i dati
  await togliDatiVecchi();if(ARCH){await ARCH.nuovaEpoca();ARCH.esci();}render();
}
// v25 (V13 di 03, §6b di 02): da Google Drive a «solo questo telefono». Si smette di sincronizzare e si revoca l'accesso,
// come «Esci», ma i dati restano sul telefono; quelli già su Drive restano lì.
async function soloTelefono(){
  if(!await ask('<b class="dlgt">Smettere di usare Google Drive?</b><span class="dlgp">Soldirini smette di copiare i dati nel tuo Drive e di usare il tuo account. I dati già su Drive restano lì: li cancelli tu da Drive se vuoi.</span>',[{t:'Annulla',v:false,cls:'ghost'},{t:'Usa solo il telefono',v:true}],true))return;
  try{if(TOK?.access&&window.google?.accounts?.oauth2)google.accounts.oauth2.revoke(TOK.access,()=>{});}catch(e){}
  TOK=null;try{localStorage.removeItem('soldirini-tok');}catch(e){}clearTimeout(syncTimer);
  Object.assign(DB.meta,{account:null,dataId:null,lastSync:0,drivePausa:null,sostituzione:null,formatoNuovo:null,salva:'telefono'});
  needLogin=false;lastErr='';showSetup=false;persist();render();
  toast('✓ Ora i dati sono solo su questo telefono. Ricordati la copia di sicurezza.');
}
// la scritta «Solo sul telefono» in alto porta ad Account in Impostazioni
function vaiAccount(){if(typeof vaiA==='function')vaiA('pro');else{tab='pro';render();}
  requestAnimationFrame(()=>{const b=$('loginBtn2');if(b){for(let d=b.closest('details');d;d=d.parentElement.closest('details'))d.open=true;b.scrollIntoView({block:'center'});b.focus();}});}
// v24b: buste paga e cedolini caricati sul telefono e non ancora su Drive (restano in soldirini-file)
const fileInAttesa=()=>['buste','cedolini'].reduce((n,k)=>n+Object.values(D()[k]||{}).filter(x=>x&&x.daCaricare&&!x.deleted).length,0);
// 24b.1 (02, tornata 22 A2): finestra al posto della domanda del navigatore; toccare fuori = "Resta collegato".
// "…finché il caricamento non è finito": la scritta "Sincronizzato" può comparire anche con una busta non caricata (errore saltato)
/* v27 P2b: anche i PDF delle fatture in attesa (03 F19) */
const fattureInAttesa=()=>Object.values(D().fatture||{}).filter(x=>x&&!x.deleted&&((x.daCaricare&&x.stato!=='bozza')||(x.allDaCaricare&&x.allegato))).length; // v28: anche i file allegati (XML, .p7m, PDF)
async function confermaFileInAttesa(){const nb=fileInAttesa(),nf=fattureInAttesa(),n=nb+nf;if(!n)return true;const uno=n===1;
  const tit=!nf?(uno?'1 busta paga o cedolino non è ancora su Google Drive':n+' buste paga o cedolini non sono ancora su Google Drive'):!nb?(uno?'1 PDF di una fattura non è ancora su Google Drive':n+' PDF delle fatture non sono ancora su Google Drive'):n+' file non sono ancora su Google Drive';
  const html=`<b class="dlgt">${tit}</b>`
    +`<span class="dlgp">${uno?'Se esci ora, viene cancellato da questo telefono e non lo ritrovi più.':'Se esci ora, vengono cancellati da questo telefono e non li ritrovi più.'}</span>`
    +`<span class="dlgp">${uno?'Per non perderlo':'Per non perderli'}, resta collegato finché il caricamento non è finito, poi esci.</span>`;
  const m=$('dlg'),fuori=e=>{if(e.target===m){const b=$('dlgBtns').querySelector('[data-i="0"]');if(b)b.click();}};m.addEventListener('click',fuori);
  try{return await ask(html,[{t:'Resta collegato',v:false,cls:'ghost'},{t:'Esci e cancella',v:true,cls:'danger'}],true);}finally{m.removeEventListener('click',fuori);}}
async function togliDatiVecchi(){
  try{localStorage.removeItem(STORE);}catch(e){}
  if(window.Archivio){Archivio.togliVecchia();await Archivio.svuotaFile();if(Archivio.togliParte)await Archivio.togliParte();} // v24c (V9): anche i dati messi da parte
  else await new Promise(ok=>{try{const r=indexedDB.open('soldirini-file',1);r.onupgradeneeded=()=>r.result.createObjectStore('f');r.onsuccess=()=>{const d=r.result;const t=d.transaction('f','readwrite');t.objectStore('f').clear();t.oncomplete=t.onabort=()=>{d.close();ok();};};r.onerror=()=>ok();}catch(e){ok();}});
}
// 67 (scelta D4 di Ste, 22/12): azzeramento di tutti i dati di questo telefono. Due conferme e, in mezzo, la copia di sicurezza
// (Copia.salvaPoi: si va avanti solo se la copia è stata salvata). Con Google Drive collegato non si cancella niente: prima si esce
// dall'account (i dati su Drive restano), così un azzeramento qui non svuota anche la copia su Drive.
async function azzeraTutto(){
  if(DB.meta.account){await ask('<b class="dlgt">Prima esci dall’account Google</b><span class="dlgp">Sei collegato a Google Drive. Esci dall’account (i dati su Drive restano lì), poi puoi azzerare questo telefono.</span>',[{t:'Ho capito',v:true}],true);return;}
  if(!await ask('<b class="dlgt">Azzerare tutti i dati?</b><span class="dlgp"><b>Si cancella da questo telefono:</b> attività, progetti, lavori, spese, entrate, impostazioni, foto e PDF allegati, e il cestino.</span><span class="dlgp"><b>Resta:</b> le copie di sicurezza che hai già salvato e il PIN del blocco.</span><span class="dlgp">Prima salvo una copia di sicurezza: con quella puoi riprendere tutto.</span>',[{t:'Annulla',v:false,cls:'ghost'},{t:'Salva la copia e continua',v:true,cls:'danger'}],true))return;
  Copia.salvaPoi(async()=>{
    if(!await ask('<b class="dlgt">Ultima conferma</b><span class="dlgp">Tutto quello che hai inserito sparisce da questo telefono. Non si può annullare.</span>',[{t:'Annulla',v:false,cls:'ghost'},{t:'Azzera tutto',v:true,cls:'danger'}],true))return;
    try{sessionStorage.removeItem('soldirini-spesa-attesa');}catch(e){}try{if(window.caches)await caches.delete('condividi-soldirini');}catch(e){}
    const segno=DB.meta.archivio;if(ARCH)ARCH.blocca();
    DB={data:emptyData(),meta:{dataId:null,seq:0,synced:0,lastSync:0,queue:{},account:null,archivio:segno}};persist();
    await togliDatiVecchi();if(ARCH){await ARCH.nuovaEpoca();ARCH.esci();}
    tab='cal';render();toast('Dati azzerati. Puoi ricominciare da capo.');
  });
}
document.addEventListener('click',e=>{if(e.target.closest('#azzApri'))azzeraTutto();});
// 24c.31 (U1, D-221): un solo modo di dire un errore all'utente. In italiano, al massimo 2 frasi, senza colpe, con il rimedio.
// I messaggi scritti dall'app (ErrApp) restano come sono; il testo tecnico del browser va solo nella console (D-137).
// 67 (scelta D4 di Ste, 22/12): azzeramento di tutti i dati di questo telefono. Due conferme e, in mezzo, la copia di sicurezza
// (Copia.salvaPoi: si va avanti solo se la copia è stata salvata). Con Google Drive collegato non si cancella niente: prima si esce
// dall'account (i dati su Drive restano), così un azzeramento qui non svuota anche la copia su Drive.
async function azzeraTutto(){
  if(DB.meta.account){await ask('<b class="dlgt">Prima esci dall’account Google</b><span class="dlgp">Sei collegato a Google Drive. Esci dall’account (i dati su Drive restano lì), poi puoi azzerare questo telefono.</span>',[{t:'Ho capito',v:true}],true);return;}
  if(!await ask('<b class="dlgt">Azzerare tutti i dati?</b><span class="dlgp"><b>Si cancella da questo telefono:</b> attività, progetti, lavori, spese, entrate, impostazioni, foto e PDF allegati, e il cestino.</span><span class="dlgp"><b>Resta:</b> le copie di sicurezza che hai già salvato e il PIN del blocco.</span><span class="dlgp">Prima salvo una copia di sicurezza: con quella puoi riprendere tutto.</span>',[{t:'Annulla',v:false,cls:'ghost'},{t:'Salva la copia e continua',v:true,cls:'danger'}],true))return;
  Copia.salvaPoi(async()=>{
    if(!await ask('<b class="dlgt">Ultima conferma</b><span class="dlgp">Tutto quello che hai inserito sparisce da questo telefono. Non si può annullare.</span>',[{t:'Annulla',v:false,cls:'ghost'},{t:'Azzera tutto',v:true,cls:'danger'}],true))return;
    try{sessionStorage.removeItem('soldirini-spesa-attesa');}catch(e){}try{if(window.caches)await caches.delete('condividi-soldirini');}catch(e){}
    const segno=DB.meta.archivio;if(ARCH)ARCH.blocca();
    DB={data:emptyData(),meta:{dataId:null,seq:0,synced:0,lastSync:0,queue:{},account:null,archivio:segno}};persist();
    await togliDatiVecchi();if(ARCH){await ARCH.nuovaEpoca();ARCH.esci();}
    tab='cal';render();toast('Dati azzerati. Puoi ricominciare da capo.');
  });
}
// 85 (03, 30/12): «Ho dimenticato il PIN» non mostra mai i dati. Due conferme, poi si cancellano i dati di questo dispositivo,
// il token e l'accesso a Google, e per ultimo il PIN; poi si ricarica sulla prima apertura. Se qualcosa non va, resta bloccata.
// Le attese dopo i PIN sbagliati (soldirini-lock-errori) restano finché non si sceglie un PIN nuovo.
async function dimenticatoPin(){
  const drive=!!DB.meta.account,m=$('dlg');m.style.zIndex='96'; // sopra la schermata di blocco
  try{
    const t=drive?'Soldirini non può recuperare il PIN. Puoi cancellare i dati di questo dispositivo: rientrando con Google tornano da Drive. Le modifiche non ancora salvate su Drive si perdono.'
      :'Soldirini non può recuperare il PIN. Puoi cancellare i dati di questo telefono e ricominciare: poi li riprendi dalla tua ultima copia di sicurezza, se ne hai una.';
    if(!await ask(`<b class="dlgt">Hai dimenticato il PIN?</b><span class="dlgp">${t}</span>`,[{t:'Annulla',v:false,cls:'ghost bordo'},{t:'Cancella i dati e ricomincia',v:true,cls:'danger'}],true))return;
    if(!await ask('<b class="dlgt">Ultima conferma</b><span class="dlgp">Tutto quello che hai inserito sparisce da questo '+(drive?'dispositivo':'telefono')+'. Non si può annullare.</span>',[{t:'Annulla',v:false,cls:'ghost bordo'},{t:'Cancella i dati e ricomincia',v:true,cls:'danger'}],true))return;
    try{if(TOK?.access&&window.google?.accounts?.oauth2)google.accounts.oauth2.revoke(TOK.access,()=>{});}catch(e){}
    TOK=null;localStorage.removeItem('soldirini-tok');
    try{sessionStorage.removeItem('soldirini-spesa-attesa');}catch(e){}try{if(window.caches)await caches.delete('condividi-soldirini');}catch(e){}
    const segno=DB.meta.archivio;if(ARCH)ARCH.blocca();
    DB={data:emptyData(),meta:{dataId:null,seq:0,synced:0,lastSync:0,queue:{},account:null,archivio:segno}};persist();
    await togliDatiVecchi();if(ARCH){await ARCH.nuovaEpoca();ARCH.esci();}
    localStorage.removeItem(LOCKK);
    location.reload();
  }catch(e){console.warn('Soldirini:',e);toast('Non sono riuscito a cancellare i dati: Soldirini resta bloccata. Chiudi l’app e riprova.','err');}
  finally{m.style.zIndex='';}
}
document.addEventListener('click',e=>{if(e.target.closest('#azzApri'))azzeraTutto();});
class ErrApp extends Error{}
const ERR_MSG={
  rete:'Non riesco a collegarmi. Controlla la connessione e riprova.',
  accesso:'Accesso a Google scaduto. Accedi di nuovo da Impostazioni → Account.', // 24c.34 (02 t77 §1): non c'è un pulsante «Sincronizza», testo di riserva
  pieno:'Google Drive è pieno: libera un po’ di spazio e riprova.',
  permesso:'Google non ha dato il permesso per questa operazione. Accedi di nuovo e accetta quando te lo chiede.',
  manca:'Non trovo il file su Google Drive: forse è stato spostato o eliminato. Controllalo in Drive e riprova.',
  occupato:'Google è occupato in questo momento. Riprova tra qualche minuto.',
  password:'Il PDF è protetto da una password: salvalo senza password e riprova.',
  file:'Il file non si apre. Prova con un altro PDF o con una foto più nitida.',
  gen:'L’operazione non è riuscita. Riprova tra poco; se succede ancora, chiudi e riapri Soldirini.'};
// tipo: 'file' quando si stava leggendo un file (busta, cedolino, PDF, Word, foto)
function errMsg(e,tipo){
  if(e instanceof ErrApp)return e.message;
  try{console.warn('Soldirini:',e);}catch(x){}
  const m=String(e?.message??e??''),s=+e?.status||0;
  if(s===401)return ERR_MSG.accesso;
  if(s===403)return /quota|storage/i.test((e.reason||'')+' '+m)?ERR_MSG.pieno:ERR_MSG.permesso;
  if(s===404)return ERR_MSG.manca;
  if(s===429||s>=500)return ERR_MSG.occupato;
  if(!navigator.onLine||e?.rete||/failed to fetch|networkerror|network request failed|load failed|internet_disconnected|non riesco a (caricare|scaricare)/i.test(m)||e instanceof TypeError&&/fetch/i.test(m))return ERR_MSG.rete;
  if(e?.name==='PasswordException')return ERR_MSG.password;
  return tipo==='file'&&!s?ERR_MSG.file:ERR_MSG.gen;
}

// ================= Google Drive =================
const DRIVE='https://www.googleapis.com/drive/v3',UPLOAD='https://www.googleapis.com/upload/drive/v3',SHEETS_MIME='application/vnd.google-apps.spreadsheet',FOLDER_MIME='application/vnd.google-apps.folder';
const XLSX_MIME='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
class AuthErr extends ErrApp{}
// v20: tempo massimo di attesa delle risposte di Google (millisecondi). Senza limite una richiesta "appesa" bloccava la sincronizzazione.
const TEMPI={richiesta:30000,caricamento:120000,verifica:1500};
class TempoErr extends ErrApp{}
// fetch con tempo massimo: se Google non risponde in tempo la richiesta viene interrotta
async function fetchTempo(url,opt,ms,chi){
  const ac=new AbortController();const tm=setTimeout(()=>ac.abort(),ms);
  try{return await fetch(url,Object.assign({},opt,{signal:ac.signal}));}
  catch(e){if(ac.signal.aborted)throw new TempoErr(`${chi||'Google'} non risponde: riprova più tardi.`);throw e;}
  finally{clearTimeout(tm);}
}
async function gfetch(method,url,{json,body,headers,raw}={}){
  const t=await getToken(false);if(!t)throw new AuthErr('Accedi con Google per sincronizzare.');
  const h=Object.assign({Authorization:'Bearer '+t},headers||{});
  if(json!==undefined){h['Content-Type']='application/json';body=JSON.stringify(json);}
  const r=await fetchTempo(url,{method,headers:h,body},url.startsWith(UPLOAD)?TEMPI.caricamento:TEMPI.richiesta,'Google Drive');
  if(r.status===401){TOK=null;localStorage.removeItem('soldirini-tok');throw new AuthErr(ERR_MSG.accesso);}
  if(!r.ok){let m='',rs='';try{const j=await r.json();m=j.error?.message||'';rs=j.error?.errors?.[0]?.reason||'';}catch(e){}const err=new Error(`Google Drive (${r.status}): ${m||r.statusText}`);err.status=r.status;err.reason=rs;throw err;} // 24c.17: reason (es. storageQuotaExceeded)
  if(raw)return r;
  const ct=r.headers.get('content-type')||'';return ct.includes('json')?r.json():r.text();
}
function multipart(meta,data,mime){
  const b='soldirini'+Math.random().toString(36).slice(2);
  const body=new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${mime}\r\n\r\n`,data,`\r\n--${b}--`]);
  return {body,headers:{'Content-Type':'multipart/related; boundary='+b}};
}
const F='id,name,webViewLink,parents';
const createFolder=(name,parent,props)=>gfetch('POST',`${DRIVE}/files?fields=${F}`,{json:{name,mimeType:FOLDER_MIME,parents:[parent||'root'],appProperties:props}});
async function uploadNew(meta,data,mime){const m=multipart(meta,data,mime);return gfetch('POST',`${UPLOAD}/files?uploadType=multipart&fields=${F}`,m);}
async function uploadUpdate(id,meta,data,mime,campi=F){const m=multipart(meta,data,mime);return gfetch('PATCH',`${UPLOAD}/files/${id}?uploadType=multipart&fields=${campi}`,m);}
const trash=id=>gfetch('PATCH',`${DRIVE}/files/${id}?fields=id`,{json:{trashed:true}}).catch(()=>{});
const getMeta=id=>gfetch('GET',`${DRIVE}/files/${id}?fields=${F},trashed`);
async function exists(id){if(!id)return false;try{const m=await getMeta(id);return !m.trashed;}catch(e){if(e.status===404)return false;throw e;}}

// Picker (scegli una cartella del tuo Drive)
async function pickFolder(title){
  const t=await getToken(true);
  await loadScript('https://apis.google.com/js/api.js');
  await new Promise((res,rej)=>gapi.load('picker',{callback:res,onerror:rej}));
  return new Promise(res=>{
    const view=new google.picker.DocsView(google.picker.ViewId.FOLDERS).setIncludeFolders(true).setSelectFolderEnabled(true).setMimeTypes(FOLDER_MIME).setParent('root');
    const shared=new google.picker.DocsView(google.picker.ViewId.FOLDERS).setIncludeFolders(true).setSelectFolderEnabled(true).setMimeTypes(FOLDER_MIME).setEnableDrives(true);
    new google.picker.PickerBuilder().addView(view).addView(shared).setOAuthToken(t).setDeveloperKey(CFG.API_KEY).setAppId(CFG.APP_ID)
      .setTitle(title||'Scegli una cartella').setLocale('it').setOrigin(location.origin)
      .setCallback(d=>{if(d.action===google.picker.Action.PICKED){const x=d.docs[0];res({id:x.id,nome:x.name});}else if(d.action===google.picker.Action.CANCEL)res(null);})
      .build().setVisible(true);
  });
}

// ================= Sincronizzazione =================
let syncing=false,syncTimer=null,lastErr='',needLogin=false;
// 24c.1 (V13): vero mentre "Sostituisci tutto" / "Rimetti" preparano la sostituzione; nessuna sincronizzazione parte in quel tempo
let syncFermo=false;
// v20: il file dati su Drive non si legge → non lo tocco e fermo la sincronizzazione finché non torna leggibile
let datiIllegibili=false;
class IllegErr extends ErrApp{}
const MSG_ILLEGGIBILE='Il file dei dati su Drive (“Soldirini - dati (non cancellare).json”) non si legge. Non l’ho toccato: i tuoi dati restano su questo telefono. Su Drive ripristina una versione precedente del file dalla sua cronologia delle versioni (nella cartella “Copie di sicurezza” trovi anche le copie mensili), poi tocca la scritta in alto per riprovare.';
function leggiDati(testo){
  let o;try{o=JSON.parse(testo);}catch(e){o=undefined;}
  if(!o||typeof o!=='object'||Array.isArray(o))throw new IllegErr(MSG_ILLEGGIBILE);
  return o;
}
const DATA_Q="appProperties has { key='soldirini' and value='dati' } and trashed=false";
function scheduleSync(ms){clearTimeout(syncTimer);syncTimer=setTimeout(()=>sync(false),ms??1500);renderSync();}
const pendingCount=()=>(DB.meta.seq>DB.meta.synced?1:0)+Object.keys(DB.meta.queue).length;
// v21: tutti i file dati, dal più vecchio. Se ce n'è più di uno (es. due telefoni al primo avvio) tutti i dispositivi scelgono lo stesso: il più vecchio.
async function fileDati(){
  const r=await gfetch('GET',`${DRIVE}/files?q=${encodeURIComponent(DATA_Q)}&fields=files(id,name,createdTime)&spaces=drive&pageSize=50`);
  return (r.files||[]).sort((a,b)=>(a.createdTime||'').localeCompare(b.createdTime||'')||a.id.localeCompare(b.id));
}
async function findDataFile(){return (await fileDati())[0]||null;}
// v21: controllo di versione. Drive v3 non permette di scrivere "solo se il file non è cambiato" (niente ETag),
// quindi si confronta il numero di revisione del contenuto (headRevisionId) prima e dopo la scrittura.
const revisione=id=>gfetch('GET',`${DRIVE}/files/${id}?fields=headRevisionId`).then(m=>m.headRevisionId||'');
const MSG_CAMBIA='Il file dei dati su Drive viene modificato da un altro dispositivo proprio adesso: riprovo tra poco.';
// v24c (D-097 punto 2, V11-V14 di 03): "generazione" del file dati nelle sue proprietà private (appProperties soldirini_gen,
// soldirini_gen_il). Cresce di 1 a ogni "Sostituisci tutto" / "Rimetti". Un telefono che trova una generazione più alta della
// sua non unisce e non scrive: chiede (domanda 23 di 02) e intanto Drive è in pausa. Le versioni vecchie non toccano queste proprietà.
const metaDati=id=>gfetch('GET',`${DRIVE}/files/${id}?fields=headRevisionId,appProperties`);
const genDi=m=>{const g=parseInt(m&&m.appProperties&&m.appProperties.soldirini_gen,10);return Number.isFinite(g)&&g>0?g:0;};
const genIl=m=>{const d=m&&m.appProperties&&m.appProperties.soldirini_gen_il;return typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)?d:'';};
class PausaErr extends Error{}
// 24c.44 (R-T1 di 03 t33): «formato dei dati» nelle proprietà private del file dati (soldirini_formato). Questa versione lo scrive
// se manca o è più basso. Se su Drive c'è un numero più alto, il file è stato aggiornato da una versione più nuova (al nuovo indirizzo):
// da qui non si unisce e non si scrive più niente su Drive (DB.meta.formatoNuovo, solo sul telefono).
const FORMATO=(window.SOLDIRINI_CONFIG&&+SOLDIRINI_CONFIG.FORMATO_DATI)||1;
const formatoDi=m=>{const f=parseInt(m&&m.appProperties&&m.appProperties.soldirini_formato,10);return Number.isFinite(f)&&f>0?f:0;};
class FormatoErr extends Error{}
function controllaFormato(m){const f=formatoDi(m);if(f>FORMATO){DB.meta.formatoNuovo={formato:f,il:today()};persist();throw new FormatoErr('Dati di una versione più nuova');}return f;}
const conFormato=o=>Object.assign({},o,{soldirini_formato:String(FORMATO)});
const datiPieni=d=>!!d&&['eventi','progetti','lavori','fissi','spesePers','buste','cedolini','turni'].some(k=>Object.values(d[k]||{}).some(v=>v&&typeof v==='object'&&!v.deleted));
// scrive il file dati senza unione, con la generazione nuova; restituisce false se il file è cambiato nel frattempo
async function scriviGenerazione(id,rev,gen){
  if(await revisione(id)!==rev)return false;
  await uploadUpdate(id,{appProperties:conFormato({soldirini:'dati',soldirini_gen:String(gen),soldirini_gen_il:today()})},canon(D()),'application/json','id,headRevisionId');
  DB.meta.gen=gen;persist();return true;
}
async function salvaDati(){
  const id=DB.meta.dataId;
  for(let giro=1;giro<=4;giro++){
    const m=await metaDati(id),rev=m.headRevisionId||'',gen=genDi(m),formato=controllaFormato(m);
    const remote=leggiDati(await gfetch('GET',`${DRIVE}/files/${id}?alt=media`,{raw:true}).then(r=>r.text()));
    datiIllegibili=false;
    // V12: controllo a ogni giro, subito prima dell'unione
    if(gen>(DB.meta.gen||0)){
      if(!datiPieni(D())){if(ARCH)ARCH.blocca();DB.data=remote;DB.meta.gen=gen;if(ARCH)await ARCH.nuovaEpoca();else persist();return;} // telefono senza dati: prende Drive senza chiedere
      DB.meta.drivePausa={gen,il:genIl(m)};persist();throw new PausaErr('Drive in pausa');
    }
    const merged=mergeData(D(),remote);DB.data=merged;persist();
    const scriviFormato=formato<FORMATO; // R-T1: il numero si scrive anche quando i dati non cambiano (solo le proprietà, senza una revisione nuova)
    if(canon(merged)===canon(remote)){if(scriviFormato)await gfetch('PATCH',`${DRIVE}/files/${id}?fields=id`,{json:{appProperties:conFormato({})}});return;}
    if(await revisione(id)!==rev)continue;                       // cambiato mentre leggevo: rileggo e riunisco
    const scritto=await uploadUpdate(id,scriviFormato?{appProperties:conFormato({})}:{},canon(merged),'application/json','id,headRevisionId');
    if(!scritto.headRevisionId||await revisione(id)===scritto.headRevisionId){verificaDopo(id,scritto.headRevisionId);return;}   // l'ultima scrittura è la mia
    // un altro dispositivo ha scritto subito dopo di me: rileggo, riunisco e riscrivo
  }
  throw new ErrApp(MSG_CAMBIA);
}
// v21: poco dopo aver scritto ricontrollo una volta, senza bloccare l'app: se un altro dispositivo ha scritto
// mentre la mia scrittura era in viaggio, la sua copre la mia; me ne accorgo qui e risincronizzo (unendo di nuovo).
let verificaTimer=null;
function verificaDopo(id,mia){
  clearTimeout(verificaTimer);if(!mia)return;
  verificaTimer=setTimeout(async()=>{verificaTimer=null;
    try{if(DB.meta.dataId===id&&tokenOk()&&navigator.onLine&&await revisione(id)!==mia)scheduleSync(0);}catch(e){console.warn('Verifica dopo la scrittura non riuscita',e);}
  },TEMPI.verifica);
}
// v24c (V13): copia del file dati com'è adesso nella cartella "Copie di sicurezza" (contenuto copiato, senza le proprietà del file dati)
async function copiaDatiSuDrive(id,nome){
  let dir=DB.meta.backupDir;
  if(!(dir&&await exists(dir))){const f=await createFolder('Copie di sicurezza',D().root.id,{soldirini:'backup'});dir=f.id;DB.meta.backupDir=dir;}
  const testo=await gfetch('GET',`${DRIVE}/files/${id}?alt=media`,{raw:true}).then(r=>r.text());
  const f=await uploadNew({name:`${nome} ${today()}.json`,parents:[dir]},new Blob([testo],{type:'application/json'}),'application/json');
  if(!f||!f.id)throw new ErrApp('Copia su Drive non riuscita.');
}
// v24c (V13, V15): "Sostituisci tutto" / "Rimetti" verso Drive, senza unione. Prima una copia del file su Drive (se è cambiato
// dopo quella fatta al momento della sostituzione); le voci che su Drive ci sono e qui no restano come cancellate
// (domanda 1 di 03, consiglio), così una versione vecchia o un ritardo non le rimette.
async function inviaSostituzione(id){
  for(let giro=1;giro<=3;giro++){
    const S=DB.meta.sostituzione;if(!S)return;
    const m=await metaDati(id),rev=m.headRevisionId||'';controllaFormato(m);
    if(!(S.copiata&&S.rev===rev))await copiaDatiSuDrive(id,'Soldirini copia prima della ripresa');
    const remote=leggiDati(await gfetch('GET',`${DRIVE}/files/${id}?alt=media`,{raw:true}).then(r=>r.text()));
    if(window.Copia)DB.data=Copia.conCancellate(D(),remote);
    if(await scriviGenerazione(id,rev,Math.max(genDi(m),DB.meta.gen||0)+1)){DB.meta.sostituzione=null;DB.meta.drivePausa=null;persist();return;}
    DB.meta.sostituzione={copiata:false};persist();
  }
  throw new ErrApp(MSG_CAMBIA);
}
// v21: unisce i file dati in più dentro quello principale e li mette da parte (rinominati, non cancellati)
async function unisciFileDati(altri){
  const fatti=[];
  for(const f of altri){
    let dati;try{dati=leggiDati(await gfetch('GET',`${DRIVE}/files/${f.id}?alt=media`,{raw:true}).then(r=>r.text()));}
    catch(e){if(e instanceof IllegErr){console.warn('File dati in più illeggibile, lasciato com\u2019è:',f.id);continue;}throw e;}
    DB.data=mergeData(D(),dati);persist();fatti.push(f);
  }
  return fatti;
}
// il file esiste, non è nel cestino ed è ancora un file dati (non uno già messo da parte)
async function fileDatiValido(id){try{const m=await gfetch('GET',`${DRIVE}/files/${id}?fields=trashed,appProperties`);return !m.trashed&&m.appProperties?.soldirini==='dati';}catch(e){if(e.status===404)return false;throw e;}}
const metteDaParte=f=>gfetch('PATCH',`${DRIVE}/files/${f.id}?fields=id`,{json:{name:'Soldirini - dati (unito, si può eliminare).json',appProperties:{soldirini:'dati-unito'}}});
async function sync(interactive){
  if(syncing){return;}
  if(syncFermo){scheduleSync(1500);return;}
  if(!DB.meta.account){renderSync();return;}
  if(DB.meta.formatoNuovo&&!(DB.meta.formatoNuovo.formato>FORMATO))DB.meta.formatoNuovo=null; // aggiornata a una versione che conosce quel formato
  if(DB.meta.formatoNuovo||(window.Ponte&&Ponte.fermo())){renderSync();return;} // 24c.44: R-T1 (dati più nuovi su Drive) e R-T2 (passato al nuovo indirizzo)
  if(!navigator.onLine){renderSync();return;}
  if(!tokenOk()){
    if(!interactive){needLogin=true;renderSync();return;}
    try{await getToken(true);}catch(e){toast(errMsg(e),'err');renderSync();return;}
  }
  if(DB.meta.drivePausa){renderSync();if(window.Copia)Copia.domandaPausa(false);return;} // v24c (decisione 1 di 02): niente sincronizzazione finché non si risponde
  needLogin=false;syncing=true;renderSync();
  try{
    // v21: elenco dei file dati a ogni sincronizzazione (per trovare i doppioni). La ricerca di Drive può non vedere subito
    // un file appena creato: in quel caso tengo quello che conosco già, se esiste ancora.
    const L=await fileDati();
    if(DB.meta.dataId&&!L.some(f=>f.id===DB.meta.dataId)){if(await fileDatiValido(DB.meta.dataId))L.push({id:DB.meta.dataId,createdTime:'9'});else DB.meta.dataId=null;}
    const altri=L.slice(1);
    if(L.length)DB.meta.dataId=L[0].id;
    if(!DB.meta.dataId){
      if(D().root?.id&&await exists(D().root.id)){
        const nf=await uploadNew({name:'Soldirini - dati (non cancellare).json',parents:[D().root.id],mimeType:'application/json',appProperties:conFormato({soldirini:'dati'})},canon(D()),'application/json');
        DB.meta.dataId=nf.id;
      } else {syncing=false;showSetup=true;render();return;}
    }
    const seq0=DB.meta.seq;
    if(DB.meta.sostituzione)await inviaSostituzione(DB.meta.dataId); // v24c (V13): prima la sostituzione da inviare, mai un'unione normale
    const uniti=altri.length?await unisciFileDati(altri):[];
    // v20: se il file non si legge salvaDati si ferma prima di qualsiasi scrittura (prima veniva sovrascritto con i soli dati del telefono)
    // eventi arrivati da altri dispositivi: niente da esportare qui (lo fa chi li ha creati)
    await salvaDati();
    for(const f of uniti)await metteDaParte(f);
    if(DB.meta.seq===seq0&&!salvataggioInErrore())DB.meta.synced=seq0;
    await processQueue();
    DB.meta.lastSync=Date.now();lastErr='';persist();
  }catch(e){if(e instanceof FormatoErr){lastErr='';syncing=false;render();return;}
    if(e instanceof PausaErr){lastErr='';syncing=false;renderSync();if(window.Copia)Copia.domandaPausa(true);return;}
    lastErr=errMsg(e);if(e instanceof AuthErr)needLogin=true;
    if(e instanceof IllegErr){if((!datiIllegibili||interactive)&&typeof ask==='function')ask(MSG_ILLEGGIBILE,[{t:'Ho capito',v:true}]);datiIllegibili=true;}
    console.warn(e);}
  finally{syncing=false;render();if(DB.meta.seq>DB.meta.synced&&!lastErr)scheduleSync(1500);}
}

// --- cartella principale (primo accesso) ---
let showSetup=false;
async function setupRoot(where){
  try{
    await getToken(true);
    let parent='root',pnome='Il mio Drive';
    if(where==='scegli'){const f=await pickFolder('Dove creo la cartella Soldirini?');if(!f)return;parent=f.id;pnome=f.nome;}
    toast('Creo la cartella Soldirini…');
    const f=await createFolder('Soldirini',parent,{soldirini:'root'});
    D().root={id:f.id,nome:'Soldirini',dove:pnome,link:f.webViewLink,updatedAt:Date.now()};
    const nf=await uploadNew({name:'Soldirini - dati (non cancellare).json',parents:[f.id],mimeType:'application/json',appProperties:conFormato({soldirini:'dati'})},canon(D()),'application/json');
    DB.meta.dataId=nf.id;showSetup=false;
    for(const p of progetti())if(!p.cartella)DB.meta.queue['folder|'+p.id]=Date.now();
    changed();toast('Cartella creata in '+pnome);await sync(false);
  }catch(e){toast(errMsg(e),'err');}
  render();
}

// --- coda: cartelle dei progetti e Fogli Google ---
const tplCache={};
async function tpl(name){if(!tplCache[name]){const r=await fetch('tpl/'+name);if(!r.ok)throw new Error('Modello mancante: '+name);tplCache[name]=await r.arrayBuffer();}return tplCache[name].slice(0);}
// v24 (D-049): il file logo-bulldogs.jpg è tolto. Dalla 23b il logo è salvato nei dati del progetto;
// un valore '@bulldogs' rimasto (telefono mai aggiornato alla 23b) vale "nessun logo", senza errori.
async function logoSrc(p){const l=p&&p.rimborso&&p.rimborso.logo;return imgOk(l)||null;} // v24c (V7): solo immagini vere
async function ensureFolder(p){
  if(p.cartella?.id&&await exists(p.cartella.id))return p.cartella.id;
  const parent=p.parent?.id||D().root?.id;if(!parent)throw new ErrApp('Manca la cartella Soldirini.');
  const f=await createFolder(p.nome,parent,{soldirini:'progetto',pid:p.id});
  p.cartella={id:f.id,nome:f.name,link:f.webViewLink};p.updatedAt=Date.now();changed();
  return f.id;
}
// salva un Foglio Google: aggiorna quello esistente, altrimenti ne crea uno nuovo
async function saveSheet(fileKey,slot,name,parent,bytes){
  const rec=D().files[fileKey]||{};
  const old=rec[slot];
  const blob=new Blob([bytes],{type:XLSX_MIME});
  let f=null;
  if(old?.id&&await exists(old.id)){
    try{f=await uploadUpdate(old.id,{name},blob,XLSX_MIME);}catch(e){console.warn('aggiornamento non riuscito, ne creo uno nuovo',e);f=null;}
    if(!f){f=await uploadNew({name,parents:[parent],mimeType:SHEETS_MIME},blob,XLSX_MIME);await trash(old.id);}
  } else f=await uploadNew({name,parents:[parent],mimeType:SHEETS_MIME},blob,XLSX_MIME);
  D().files[fileKey]=Object.assign({},D().files[fileKey],{[slot]:{id:f.id,link:f.webViewLink,name},updatedAt:Date.now()});
  DB.meta.seq++;persist();
}
let exportRimborsi; // v21: versione originale tolta (non usata); definita in plus.js
function oreMesi(year){
  const yms=[...new Set(eventi().filter(e=>e.ore&&e.data.startsWith(year)&&prog(e.pid)&&!prog(e.pid).deleted).map(e=>e.data.slice(0,7)))].sort();
  return yms.map(ym=>{
    const ev=eventiDel(e=>e.ore&&e.data.startsWith(ym)&&prog(e.pid)&&!prog(e.pid).deleted);
    const righe=ev.map(e=>{const s=soldiOre(e);return {data:e.data,progetto:prog(e.pid).nome,attivita:etichetta(e),fasce:isFisso(e)?[]:(e.fasce||[]),ore:s.ore,tariffa:s.tar,lordo:s.lordo,fisso:isFisso(e),rit:s.rp};});
    const per={},evN={};for(const e of ev){const n=prog(e.pid).nome;(evN[n]||(evN[n]=[])).push(e);}for(const n in evN)per[n]=Object.assign({nome:n},contiAttivita(evN[n]));
    return {ym,righe,progetti:Object.values(per)};
  });
}
const intestazione=()=>{const pr=D().profilo;return [pr.nome,pr.cognome].filter(Boolean).join(' ');};
async function exportOre(year){
  const mesi=oreMesi(year);if(!mesi.length)return;
  if(!D().root?.id)throw new ErrApp('Manca la cartella Soldirini.');
  const bytes=await MODELLI.ore(await tpl('ore.xlsx'),year,mesi,intestazione());
  await saveSheet(`ore|${year}`,'ore',`Ritenuta d'acconto ${year}`,D().root.id,bytes);
}
let queueBusy='';
// v20: coda che non si blocca. Un elemento in errore viene saltato e ritentato dopo 1, 5, poi 15 minuti; gli altri proseguono.
// I tentativi sono tenuti solo in memoria (non nei dati salvati): riaprendo l'app si riprova subito.
const codaAttesa={};let codaTimer=null;
const ATTESE=[60000,300000,900000];
const codaBloccante=e=>e instanceof AuthErr||e instanceof TempoErr||e instanceof IllegErr||!navigator.onLine;
function codaRitenta(){
  clearTimeout(codaTimer);codaTimer=null;
  const t=Math.min(...Object.values(codaAttesa).map(a=>a.dopo));if(!isFinite(t))return;
  codaTimer=setTimeout(()=>{codaTimer=null;scheduleSync(0);},Math.max(1000,t-Date.now()));
}
// esegue un passo della coda; false se è stato saltato o è fallito (resta in attesa)
async function codaPasso(k,fn){
  const a=codaAttesa[k];if(a&&a.dopo>Date.now())return false;
  try{await fn();delete codaAttesa[k];codaRitenta();return true;}
  catch(e){if(codaBloccante(e))throw e;
    const n=(a?.n||0)+1;codaAttesa[k]={n,dopo:Date.now()+ATTESE[Math.min(n,ATTESE.length)-1],err:errMsg(e)};
    console.warn('In attesa:',k,e);codaRitenta();renderSync();return false;}
}
const inAttesa=()=>Object.keys(codaAttesa).length;
async function processQueue(){
  const keys=Object.keys(DB.meta.queue).sort((a,b)=>(a.startsWith('folder')?0:1)-(b.startsWith('folder')?0:1));
  for(const k of keys){
    const ts=DB.meta.queue[k];if(ts===undefined)continue;const [kind,a,b]=k.split('|');
    queueBusy=kind==='cust'?`Foglio ${prog(a)?.nome||''} ${b}`:kind==='ore'?`Foglio ritenuta ${a}`:kind==='rimb'?`Fogli rimborsi ${prog(a)?.nome||''} ${b}`:`Cartella ${prog(a)?.nome||''}`;renderSync();
    const ok=await codaPasso(k,async()=>{
      if(kind==='folder'){const p=prog(a);if(p&&!p.deleted)await ensureFolder(p);}
      else if(kind==='rimb')await exportRimborsi(a,b);
      else if(kind==='cust')await exportCustom(a,b);
      else if(kind==='ore')await exportOre(a);
    });
    if(ok&&DB.meta.queue[k]===ts)delete DB.meta.queue[k];persist();
  }
  queueBusy='';
  // se ho cambiato file o cartelle, salvo anche i dati (mai sopra un file dati che non si legge)
  if(!datiIllegibili&&DB.meta.seq>DB.meta.synced){const s0=DB.meta.seq;await salvaDati();if(DB.meta.seq===s0&&!salvataggioInErrore())DB.meta.synced=s0;}
}

// ================= PDF =================
function download(bytes,name,type){const blob=new Blob([bytes],{type});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},4000);}
async function uploadPdf(key,name,parent,bytes){
  const rec=D().files[key];const blob=new Blob([bytes],{type:'application/pdf'});let f;
  if(rec?.pdf?.id&&await exists(rec.pdf.id))f=await uploadUpdate(rec.pdf.id,{name},blob,'application/pdf');
  else f=await uploadNew({name,parents:[parent],mimeType:'application/pdf'},blob,'application/pdf');
  D().files[key]={pdf:{id:f.id,link:f.webViewLink,name},updatedAt:Date.now()};changed();
}
let pdfRimborso; // v21: versione originale tolta (non usata); definita in plus.js
function pagineOre(ym){
  const m=oreMesi(ym.slice(0,4)).find(x=>x.ym===ym);if(!m)return [];
  const pr=intestazione();
  const th=t=>`<th style="border:1px solid #1b1c1e;background:#2a2c30;color:#fff;padding:5px 4px;font-size:10.5pt">${t}</th>`;
  const td=(t,al='left',b)=>`<td style="border:1px solid #9aa5a1;padding:4px;text-align:${al};font-size:10pt;${al!=='left'?'white-space:nowrap;':''}${b?'font-weight:700;background:#ecebe8;':''}">${t}</td>`;
  const head=`<tr>${['Data','Progetto','Attività','Orari','Ore','Lordo','Ritenuta','Netto'].map(th).join('')}</tr>`;
  const rows=m.righe.map(r=>{const net=r2(r.lordo-r2(r.lordo*r.rit/100));return `<tr>${td(parseYmd(r.data).toLocaleDateString('it-IT'),'center')}${td(esc(r.progetto))}${td(esc(r.attivita))}${td(r.fisso?'compenso fisso':r.fasce.map(f=>esc(f.da+'–'+f.a)).join('<br>'),'center')}${td(r.fisso?'':nf(r.ore),'center')}${td(eur(r.lordo),'right')}${td(eur(r2(r.lordo*r.rit/100)),'right')}${td(eur(net),'right')}</tr>`;});
  const T=m.progetti.reduce((a,p)=>({ore:a.ore+p.ore,lordo:a.lordo+p.lordo,rit:a.rit+p.rit,netto:a.netto+p.netto}),{ore:0,lordo:0,rit:0,netto:0});
  const tot=`<tr>${td('Totale','left',1)}${td('','left',1)}${td('','left',1)}${td('','left',1)}${td(nf(T.ore),'center',1)}${td(eur(T.lordo),'right',1)}${td(eur(T.rit),'right',1)}${td(eur(T.netto),'right',1)}</tr>`;
  const perP=`<table style="border-collapse:collapse;width:100%;margin-top:18px"><tr>${['Progetto','Ore','Lordo','Ritenuta','Netto'].map(th).join('')}</tr>${m.progetti.map(p=>`<tr>${td(esc(p.nome))}${td(nf(p.ore),'center')}${td(eur(p.lordo),'right')}${td(eur(p.rit),'right')}${td(eur(p.netto),'right')}</tr>`).join('')}<tr>${td('Totale','left',1)}${td(nf(T.ore),'center',1)}${td(eur(T.lordo),'right',1)}${td(eur(T.rit),'right',1)}${td(eur(T.netto),'right',1)}</tr></table>`;
  const titolo=`<div style="font:700 17pt system-ui,Arial;color:#2a2c30">Prospetto ore e ritenuta d'acconto</div><div style="font:12pt system-ui,Arial;margin:4px 0 14px">${esc(pr)} · ${esc(monthName(ym))}</div>`;
  // pagine da ~28 righe
  const per=26,pages=[];
  for(let i=0;i<Math.max(1,rows.length);i+=per){
    const last=i+per>=rows.length;
    const pg=newPage();const box=el('div','position:absolute;left:48px;top:48px;width:698px;font-family:system-ui,Arial,sans-serif;color:#111');
    box.innerHTML=(i===0?titolo:'')+`<table style="border-collapse:collapse;width:100%">${head}${rows.slice(i,i+per).join('')}${last?tot:''}</table>`+(last?perP:'');
    pg.appendChild(box);pages.push(pg);
  }
  return pages;
}
async function pdfOre(ym){
  const pages=pagineOre(ym);if(!pages.length){toast('In questo mese non ci sono ore segnate.','err');return;}
  busy(true,'Preparo il PDF…');
  try{const bytes=await pagesToPdf(pages);const [y,m]=ym.split('-');const name=`Prospetto ore ${m}-${y}.pdf`;download(bytes,name,'application/pdf');
    if(navigator.onLine&&tokenOk()&&D().root?.id){try{await uploadPdf(`pdfore|${ym}`,name,D().root.id,bytes);toast('PDF scaricato e salvato su Drive');}catch(e){toast('PDF scaricato. Su Drive non è andato: '+errMsg(e),'err');}}
    else toast('PDF scaricato');
  }catch(e){toast(errMsg(e),'err');}finally{busy(false);render();}
}

// ================= Interfaccia =================
let cur=today().slice(0,7),tab='cal',selDay=today(),multi=false,selected=new Set(),filtro='';
// 24c.5 (D-132): browser Samsung (Samsung Internet), riconosciuto dallo user agent (il suo filtro scuro non si può riconoscere dalla pagina)
const SAMSUNG_INTERNET=/SamsungBrowser\//.test(navigator.userAgent||'');
// 65 (A7, riquadro 15): il tempo che resta si vede dal fondo che si scurisce da sinistra (.tempo), niente barretta; le conferme brevi
// («✓ …») stanno in una riga da 56 px col testo tagliato con «…». Gli avvisi lunghi (errori, spiegazioni) restano su più righe
function tempoToast(t,ms){const i=document.createElement('i');i.className='tempo';i.setAttribute('aria-hidden','true');t.style.setProperty('--durA',ms+'ms');t.append(i);}
function toast(msg,kind,ms){const t=$('toast');t.setAttribute('role',kind==='err'?'alert':'status');t.textContent=msg;const d=ms||(kind==='err'?6000:3000);
  const breve=/^✓/.test(msg)&&!/\n/.test(msg);t.className='toast'+(kind?' '+kind:'')+(breve?' breve':'');tempoToast(t,d);void t.offsetWidth;t.classList.add('show');
  clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('show'),d);}
// 24b.1: messaggio con un pulsante (per esempio "Annulla"), che resta ms millisecondi
// 24c.54 (Ste, 09/12): quando «Salva» si ferma per un campo vuoto, oltre al messaggio la finestra porta a quel campo:
// apre le sezioni chiuse che lo contengono, lo mette al centro, lo segna (classe «campo-manca», via al primo tocco o scrittura) e ci mette il cursore
function vaiAlCampo(x){const el=typeof x==='string'?($(x)||document.querySelector(x)):x;if(!el)return;
  for(let d=el.closest('details');d;d=d.parentElement&&d.parentElement.closest('details'))d.open=true;
  document.querySelectorAll('.campo-manca').forEach(m=>m.classList.remove('campo-manca'));el.classList.add('campo-manca');
  const via=()=>{el.classList.remove('campo-manca');el.removeEventListener('input',via);el.removeEventListener('click',via);};el.addEventListener('input',via);el.addEventListener('click',via);
  el.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  try{el.focus({preventScroll:true});}catch(e){}}
function toastAzione(msg,etichetta,fn,ms){const t=$('toast');t.setAttribute('role','status');t.textContent='';const d=ms||10000;
  const s=document.createElement('span');s.className='tx';s.textContent=msg;const b=document.createElement('button');b.type='button';b.className='tbtn';b.textContent=etichetta;
  b.onclick=()=>{clearTimeout(toast.t);t.classList.remove('show');fn();};t.append(s,b);t.className='toast azione breve';tempoToast(t,d);void t.offsetWidth;t.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('show'),d);}
function busy(on,msg){$('busy').hidden=!on;if(msg)$('busyMsg').textContent=msg;}
// accesso fatto ma nessuna cartella Soldirini ancora scelta (né file dati conosciuto)
const cartellaMancante=()=>!!DB.meta.account&&!DB.meta.dataId&&!D().root?.id;
function nuvFatto(){clearTimeout(renderSync.tf);renderSync.tf=setTimeout(()=>{renderSync.fatto=false;renderSync();},1300);}
function renderSync(){
  const c=$('sync');if(!c)return;
  let txt,cls;
  if(!DB.meta.account){if(DB.meta.salva==='telefono'){txt='Solo sul telefono';cls='tel';}else{txt='Accedi';cls='warn';}} // v25: scelta «Solo su questo telefono»
  else if(!navigator.onLine){txt='Offline'+(pendingCount()?' · '+pendingCount()+' da inviare':'');cls='off';}
  else if(syncing){txt=queueBusy?'Aggiorno: '+queueBusy:'Sincronizzo…';cls='busy';}
  else if(DB.meta.formatoNuovo||(window.Ponte&&Ponte.fermo())){txt='Non sincronizza';cls='pausa';} // 24c.44 (R-T1, R-T2; testo del mockup di 02 t34)
  // 24c.52 · punto 6: «Tocca per riconnettere» sembrava un errore (e sul telefono si tagliava). L'accesso a Google è solo scaduto:
  // i dati restano sul telefono e partono dopo l'accesso. La prima volta lo dice anche un avviso
  else if(needLogin){txt='Accedi di nuovo';cls='warn';if(!renderSync.avvisato){renderSync.avvisato=true;setTimeout(()=>toast('L’accesso a Google è scaduto: i dati restano sul telefono. Tocca «Accedi di nuovo» in alto.'),0);}}
  else if(DB.meta.drivePausa){txt='Drive in pausa';cls='pausa';} // v24c (decisione 1 di 02; aspetto: 02, tornata 24 V3)
  else if(datiIllegibili){txt='File dati non si legge';cls='err';}
  // v21 (D-026): prima della prima sincronizzazione riuscita, scritte che dicono cosa manca; il giallo resta solo per ciò che è in corso
  else if(cartellaMancante()){txt='Scegli la cartella';cls='warn';}
  else if(!DB.meta.lastSync){txt='Non ancora su Drive';cls='warn';}
  else if(lastErr){txt=/non risponde/.test(lastErr)?'Drive non risponde · riprova':'Errore · riprova';cls='err';}
  else if(inAttesa()){const n=inAttesa();txt=n===1?'1 elemento in attesa':n+' elementi in attesa';cls='warn';}
  else if(pendingCount()){txt=pendingCount()+' da inviare';cls='warn';}
  else {txt='Sincronizzato';cls='ok';}
  // 32 (restyling R1, §2.1 di 02): nella testata resta solo la nuvola; la scritta di sempre è per il lettore di schermo e per le prove
  if(cls==='ok'&&renderSync.vista&&renderSync.ult!=='ok'&&!renderSync.fatto){renderSync.fatto=true;nuvFatto();}
  const nuv=cls==='busy'?'gira':cls==='ok'?(renderSync.fatto?'fatto':'ok'):cls==='err'?'err':(cls==='pausa'||(cls==='warn'&&!pendingCount()&&!inAttesa()))?'giallo':cls==='tel'||cls==='off'?'spento':'ok';
  const seg=nuv==='gira'?'<g class="frecce"><path d="M9.5 13a2.5 2.5 0 0 1 4.3-1.7"/><path d="M14.5 13a2.5 2.5 0 0 1-4.3 1.7"/></g>':nuv==='fatto'?'<path d="M9.5 13l1.8 1.8 3.4-3.6"/>':nuv==='spento'?'<path d="M4 4l16 16"/>':nuv==='err'||nuv==='giallo'?'<path d="M12 10.5v2.6"/><path d="M12 15.6v.01"/>':'';
  c.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M7 18a5 5 0 0 1-.5-10A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z"/>${seg}</svg>${pendingCount()||inAttesa()?'<i class="pallino" aria-hidden="true"></i>':''}<span class="vh">${esc(txt)}</span>`;
  // 64 (riquadro 54, Ste 22/12): la nuvola c'è solo quando c'è da sincronizzare. Sparisce quando è tutto su Drive (dopo 1,3 s di
  // spunta verde, se si vedeva), coi dati solo sul telefono e offline senza niente da inviare
  const via=cls==='ok'&&!renderSync.fatto||cls==='tel'||cls==='off'&&!pendingCount();
  renderSync.ult=cls;renderSync.vista=!via;
  c.dataset.nuvola=nuv;c.className='chip sync '+cls+(via?' via':'');c.toggleAttribute('aria-hidden',via);c.tabIndex=via?-1:0;
  // 24c.20 (03, 5a del 26/11): il lettore di schermo sente sempre lo stato, anche prima del primo disegno (nel file c'è solo «…»)
  c.setAttribute('aria-label',cls==='tel'?'Dati solo su questo telefono: tocca per collegare Google Drive da Impostazioni':txt==='Accedi di nuovo'?'Google: accesso scaduto. I dati restano sul telefono; tocca per accedere di nuovo':txt==='Non sincronizza'?(DB.meta.formatoNuovo&&!(window.Ponte&&Ponte.attivo)?'Non sincronizza: apri la spiegazione':'Google Drive: non sincronizza da qui'):cls==='pausa'?'Drive in pausa: tocca per rispondere alla domanda sui dati sostituiti':'Google Drive: '+txt);c.title=lastErr||(inAttesa()?'Riprovo da solo tra qualche minuto: '+Object.values(codaAttesa).map(a=>a.err).join(' · '):'')||(DB.meta.lastSync?'Ultima sincronizzazione: '+new Date(DB.meta.lastSync).toLocaleString('it-IT'):'');
}
function render(){
  renderSync();
  document.querySelectorAll('.tabs button').forEach(b=>{const on=b.dataset.tab===tab;b.classList.toggle('on',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}); // 24c.28: aria-current
  document.querySelectorAll('main > section').forEach(s=>s.hidden=s.id!=='v-'+tab);salvaPosto();
  if($('acc'))$('acc').innerHTML=DB.meta.account?`<span title="${esc(DB.meta.account.email)}">${esc((DB.meta.account.name||DB.meta.account.email).split(' ')[0])}</span>`:'';
  // v25: il benvenuto e i passi del primo avvio li disegna primoavvio.js; #setup resta per chi perde la cartella dopo il primo avvio
  if(window.Primo)Primo.disegna();else $('welcome').hidden=true;
  $('setup').hidden=!(showSetup&&DB.meta.account)||!!(window.Primo&&Primo.attivo());
  if(tab==='cal')renderCal();
  if(tab==='rie')renderRiepilogo();
  if(tab==='pro')renderProgetti();
}
// ---- calendario ----
function renderCal(){
  $('mese').textContent=monthName(cur);
  const ps=progetti();
  $('filtri').innerHTML=ps.length>1?`<button class="fchip ${filtro?'':'on'}" data-f="">Tutti</button>`+ps.map(p=>`<button class="fchip ${filtro===p.id?'on':''}" data-f="${esc(p.id)}" style="--c:${colOk(p.colore)}"><i></i>${esc(p.nome)}</button>`).join(''):'';
  const [y,m]=cur.split('-').map(Number);const first=new Date(y,m-1,1);const off=(first.getDay()+6)%7;const n=lastDay(cur);
  const by={};for(const e of eventiDel(e=>e.data.startsWith(cur)&&(!filtro||e.pid===filtro),true))(by[e.data]=by[e.data]||[]).push(e);
  let h=['lun','mar','mer','gio','ven','sab','dom'].map(d=>`<div class="dow">${d}</div>`).join('');
  for(let i=0;i<off;i++)h+='<div class="day empty"></div>';
  const t=today();
  for(let d=1;d<=n;d++){
    const id=`${cur}-${pad(d)}`;const es=by[id]||[];
    const cls=['day',id===t?'today':'',id===selDay&&!multi?'sel':'',multi&&selected.has(id)?'msel':'',[0,6].includes(new Date(y,m-1,d).getDay())?'we':''].join(' ');
    h+=`<button class="${cls}" data-day="${id}"><span class="n">${d}</span><span class="evs">${es.slice(0,3).map(e=>{const p=prog(e.pid);return `<span class="ev${e.stato==='previsto'?' prev':''}" data-e="${esc(e.id)}" style="--c:${colOk(p?.colore||'#888')}">${esc(etichettaBreve(e))}</span>`;}).join('')}${es.length>3?`<span class="more">+${es.length-3}</span>`:''}</span></button>`;
  }
  $('grid').innerHTML=h;cadeNuovo();
  $('multiBtn').classList.toggle('on',multi);$('multiBtn').textContent=multi?'Fine selezione':'Più giorni';
  $('multiBar').hidden=!multi;$('multiN').textContent=selected.size?`${selected.size} giorni selezionati`:'Tocca i giorni da selezionare';$('multiAdd').disabled=!selected.size;
  renderDay();renderLista();
}
// 66.1 (riquadro 33, 02): una targhetta nuova nel mese che si sta guardando cade nel giorno con un piccolo rimbalzo (450 ms, molla).
// Al primo disegno del mese, cambiando mese o filtro niente: solo le attività appena aggiunte.
let calVisti=null,calNuovi={};
function cadeNuovo(){const els=[...$('grid').querySelectorAll('.ev[data-e]')],chiave=cur+'|'+(filtro||''),ids=new Set(els.map(x=>x.dataset.e)),ora=performance.now();
  const prima=calVisti&&calVisti.k===chiave?calVisti.ids:null;calVisti={k:chiave,ids};if(!prima){calNuovi={};return;}
  for(const id of ids)if(!prima.has(id))calNuovi[id]=ora;
  // la griglia si ridisegna anche due volte di fila (changed e render): la targhetta riprende da dove era, non riparte
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||!Element.prototype.animate)return;
  els.forEach(x=>{const t0=calNuovi[x.dataset.e];if(t0==null)return;const pass=ora-t0;if(pass>=450){delete calNuovi[x.dataset.e];return;}
    const a=x.animate([{transform:'translateY(-18px) scale(0)',opacity:0},{transform:'translateY(2px) scale(1.08)',opacity:1,offset:.6},{transform:'none',opacity:1}],{duration:450,easing:'cubic-bezier(.34,1.56,.64,1)'});a.currentTime=pass;});}
function etichettaBreve(e){const p=prog(e.pid);if(e.tipo==='allenamento')return 'All.';if(e.tipo==='partita')return 'Partita';if(e.tipo==='amichevole')return 'Amich.';return e.titolo||TIPI[e.tipo];}
function evRow(e,withDate){
  const p=prog(e.pid);const s=soldiOre(e);const bits=[];
  if(e.rimborso&&kmOf(e))bits.push(`${nf(kmOf(e),1)} km${e.luogo?' · '+esc(e.luogo):''}`);
  if(e.rimborso&&kmOf(e)&&p?.rimborso?.attivo&&!(+meseExtra(e.pid,e.data.slice(0,7)).tariffa))bits.push('<span class="avvtar">manca la tariffa €/km</span>'); // 24c.59 (M1)
  if(e.ore)bits.push(isFisso(e)?`compenso ${eur(s.lordo)}`:`${nf(s.ore)} h · ${eur(s.lordo)} lordi`);
  const d=parseYmd(e.data);
  if((e.spese||[]).length)bits.push(`spese ${eur((e.spese||[]).reduce((a,x)=>a+(+x.importo||0),0))}`);
  return `<button class="evrow${e.stato==='previsto'?' prev':''}" data-ev="${esc(e.id)}" style="--c:${colOk(p?.colore||'#888')}">${withDate?`<span class="dd"><b>${d.getDate()}</b>${GIORNI[d.getDay()].slice(0,3)}</span>`:''}<span class="bar"></span><span class="tx"><b>${esc(etichetta(e))}${e.stato==='previsto'?' <em class="tag">prevista</em>':''}${e.serie?' <em class="tag rip">↻</em>':''}</b><small>${esc(p?.nome||'?')}${bits.length?' · '+bits.join(' · '):''}</small></span></button>`;
}
function renderDay(){
  const box=$('dayBox');if(multi){box.hidden=true;return;}box.hidden=false;
  const d=parseYmd(selDay);$('dayTitle').textContent=`${GIORNI[d.getDay()]} ${d.getDate()} ${MESI[d.getMonth()]}`;
  const es=eventiDel(e=>e.data===selDay,true);
  $('dayList').innerHTML=es.length?es.map(e=>evRow(e)).join(''):'<p class="muted">Nessuna attività.</p>';
}
function renderLista(){
  const es=eventiDel(e=>e.data.startsWith(cur)&&(!filtro||e.pid===filtro),true);
  $('listaN').textContent=es.length;
  $('lista').innerHTML=es.length?es.map(e=>evRow(e,true)).join(''):'<p class="muted">Ancora niente questo mese.</p>';
}
function shift(n){const [y,m]=cur.split('-').map(Number);const d=new Date(y,m-1+n,1);cur=`${d.getFullYear()}-${pad(d.getMonth()+1)}`;selDay=cur===today().slice(0,7)?today():cur+'-01';selected.clear();render();}

// ---- finestra attività ----
let md=null; // stato della finestra
function openEv(dates,e){
  const ps=progetti();
  if(!ps.length){toast('Prima crea un progetto (squadra o lavoro).','err');tab='pro';render();openProj();return;}
  const p=e?prog(e.pid):(prog(filtro)||ps.find(x=>x.id===DB.meta.lastPid)||ps[0]);
  md={dates,id:e?.id||null,ev:e?clone(e):null,pid:p.id,tipoSet:!!e};
  fillEv(e?clone(e):defaultsEv(p));
  $('evDel').hidden=!e;$('evDup').hidden=!e;
  $('evTitle').textContent=e?'Modifica attività':dates.length>1?`Nuova attività · ${dates.length} giorni`:'Nuova attività';
  const d=parseYmd(dates[0]);$('evDate').value=dates[0];$('evDate').onchange=()=>{if(!md.id)md.dates=[$('evDate').value];};$('evDateRow').hidden=dates.length>1;
  $('evSub').textContent=dates.length>1?dates.map(x=>parseYmd(x).getDate()).join(', ')+' '+MESI[d.getMonth()]:'';
  $('evModal').hidden=false;document.body.classList.add('noscroll');
}
// 68 (spec di 02 §3): Allenamento, Partita e Amichevole solo per i progetti con compensi sportivi; gli altri vedono Lavoro · Altro.
// Le attività già salvate restano come sono (se una è già «Allenamento», il suo tipo resta e si vede).
const TIPI_SPORT=new Set(['allenamento','partita','amichevole']);
const conSport=p=>!!(p&&p.ore&&p.ore.categoria==='sportivo');
function tipoDi(p,t){return !conSport(p)&&TIPI_SPORT.has(t)?'lavoro':t;}
function defaultsEv(p){
  return {pid:p.id,tipo:tipoDi(p,p.def?.tipo||(conSport(p)?'allenamento':'lavoro')),titolo:'',squadra:'',rimborso:!!p.rimborso.attivo,luogoId:p.rimborso.luoghi[0]?.id||'',luogo:p.rimborso.luoghi[0]?.nome||'',km:p.rimborso.luoghi[0]?.km??'',
    ore:!!p.ore.attivo,fasce:p.ore.attivo?clone(p.ore.fasce.slice(0,1)).map(f=>({da:f.da,a:f.a,id:f.id})):[],oreMan:null,fisso:p.def&&p.def.fisso>0?p.def.fisso:null, /* v25: compenso «a volta» dell'inserimento rapido */tariffa:p.ore.tariffa,rit:p.ore.ritenuta,note:''};
}
function fillEv(e){
  md.e=e;const p=prog(e.pid);
  $('evProj').innerHTML=progetti().map(x=>`<button type="button" class="pchip ${x.id===e.pid?'on':''}" data-pid="${esc(x.id)}" style="--c:${colOk(x.colore)}"><i></i>${esc(x.nome)}</button>`).join('');
  document.querySelectorAll('#evTipo button').forEach(b=>{b.classList.toggle('on',b.dataset.t===e.tipo);b.hidden=TIPI_SPORT.has(b.dataset.t)&&!conSport(p)&&!TIPI_SPORT.has(e.tipo);});
  const lab={allenamento:'Squadra (se diversa dal solito)',partita:'Avversario',amichevole:'Avversario',lavoro:'Descrizione',altro:'Descrizione'}[e.tipo];
  $('evTitoloL').textContent=lab;
  $('evTitolo').value=e.tipo==='allenamento'?(e.squadra||''):(e.titolo||'');
  $('evTitolo').placeholder=e.tipo==='allenamento'?(p.rimborso.squadra||'es. Under15'):e.tipo==='lavoro'?'es. Turno pomeridiano':'';
  $('evRimb').checked=!!e.rimborso;$('evRimbBox').hidden=!e.rimborso;
  $('evLuogo').innerHTML=p.rimborso.luoghi.map(l=>`<option value="${esc(l.id)}">${esc(l.nome)} · ${nf(l.km,1)} km</option>`).join('')+'<option value="__new">+ Nuovo luogo…</option>'+(e.luogoId&&!p.rimborso.luoghi.find(l=>l.id===e.luogoId)?`<option value="${esc(e.luogoId)}">${esc(e.luogo)}</option>`:'');
  $('evLuogo').value=e.luogoId||(p.rimborso.luoghi.length?p.rimborso.luoghi[0].id:'__new');
  $('evNewLuogo').hidden=$('evLuogo').value!=='__new';
  $('evKm').value=e.km??'';
  $('evOrig').textContent=p.rimborso.origine?`Andata e ritorno da ${p.rimborso.origine}`:'Km andata e ritorno';
  $('evOre').checked=!!e.ore;$('evOreBox').hidden=!e.ore;
  $('evFisso').checked=isFisso(e);$('evFasceBox').hidden=isFisso(e);$('evFissoBox').hidden=!isFisso(e);$('evTar').closest('label').hidden=isFisso(e); /* 52 (report di prova): con il compenso fisso «€ all'ora» non serve */
  $('evFissoV').value=isFisso(e)?e.fisso:'';
  $('evPreset').innerHTML=p.ore.fasce.map(f=>{const on=(e.fasce||[]).some(x=>x.da===f.da&&x.a===f.a);return `<button type="button" class="pchip ${on?'on':''}" data-fa="${esc(f.id)}"><i></i>${esc(f.nome)} ${f.da}–${f.a}</button>`;}).join('');
  renderFasce();
  $('evTar').value=e.tariffa??p.ore.tariffa;$('evRit').value=e.rit??p.ore.ritenuta;
  $('evNote').value=e.note||'';
  calcEv();
}
function renderFasce(){
  const e=md.e;
  $('evFasce').innerHTML=(e.fasce||[]).map((f,i)=>`<div class="fascia"><input type="time" value="${toTime(f.da)}" data-fi="${i}" data-k="da"><span>→</span><input type="time" value="${toTime(f.a)}" data-fi="${i}" data-k="a"><button type="button" class="x" data-frm="${i}" aria-label="Togli">×</button></div>`).join('');
}
const toTime=t=>{const v=min(t);return v==null?'':`${pad(Math.floor(v/60))}:${pad(v%60)}`;};
function readEv(){
  const e=md.e;
  if(e.tipo==='allenamento'){e.squadra=$('evTitolo').value.trim();e.titolo='';}else{e.titolo=$('evTitolo').value.trim();e.squadra='';}
  e.rimborso=$('evRimb').checked;e.ore=$('evOre').checked;
  e.km=$('evKm').value===''?'':+$('evKm').value.replace(',','.');
  e.fisso=$('evFisso').checked?($('evFissoV').value===''?0:+String($('evFissoV').value).replace(',','.')):null;
  e.tariffa=+String($('evTar').value).replace(',','.')||0;e.rit=+String($('evRit').value).replace(',','.')||0;
  e.note=$('evNote').value.trim();
  return e;
}
function calcEv(){
  const e=readEv();const s=soldiOre(Object.assign({},e,{ore:true}));
  $('evOreTot').textContent=isFisso(e)?'':`${nf(oreFasce(e.fasce))} ore`;
  $('evCalc').textContent=e.ore?`Lordo ${eur(s.lordo)} · ritenuta ${eur(s.rit)} · netto ${eur(s.netto)}`:'';
}
let saveEv; // v21: versione originale tolta (non usata); definita in plus.js
let delEv; // v21: versione originale tolta (non usata); definita in plus.js
function dupEv(){const e=clone(readEv());const d=$('evDate').value;md={dates:[d],id:null,ev:null,pid:e.pid};fillEv(e);
  $('evTitle').textContent='Copia attività';$('evDel').hidden=true;$('evDup').hidden=true;$('evDateRow').hidden=false;$('evSub').textContent='Scegli il giorno della copia';}
function closeEv(){$('evModal').hidden=true;document.body.classList.remove('noscroll');}
// 24c.52 (piano di stabilizzazione, punto 3): con la ×, toccando fuori o con Esc, se nella finestra c'è qualcosa di scritto e non salvato
// (una spesa aggiunta, un importo, un'uscita fissa…) prima di chiudere si chiede: prima si perdeva senza avviso
function closeEvUtente(){const n=window.sezioniScritteEv?sezioniScritteEv():[];if(!n.length){closeEv();return;}
  ask(`<b>Salvare quello che hai scritto?</b><br>Hai scritto qualcosa in: ${esc(n.join(', '))}. Se chiudi senza salvare, si perde.`,
    [{t:'Salva',v:'salva'},{t:'Non salvare',v:'no',cls:'ghost'},{t:'Resta qui',v:null,cls:'ghost'}],true)
    .then(v=>{if(v==='salva')$('evSave').click();else if(v==='no')closeEv();});}

// ---- riepilogo ----
let rieMode='mese';
// 24c.4 (D-130): ripartire da dove si era rimasti. Scheda, pagina dei blocchi, mese e vista restano solo su questo telefono
// (localStorage, mai su Drive). Le finestre non si riaprono. Se non si legge, si parte come sempre.
const POSTO='soldirini-posto';let postoPronto=false,postoScritto='';
function leggiPosto(){try{const p=JSON.parse(localStorage.getItem(POSTO)||'null');if(!p||typeof p!=='object')return null;
  return {tab:['cal','rie','pro'].includes(p.tab)?p.tab:null,sub:typeof p.sub==='string'&&/^[a-z]{2,6}$/.test(p.sub)?p.sub:null,
    cur:/^\d{4}-(0[1-9]|1[0-2])$/.test(p.cur)&&p.g===today()?p.cur:null, /* 78.5 (Ste 26/12): in un giorno nuovo si riparte dal mese di oggi */rieMode:p.rieMode==='anno'?'anno':'mese'};}catch(e){return null;}}
function salvaPosto(){if(!postoPronto)return;const sub=typeof SUB!=='undefined'&&SUB[tab]?(SUB[SUB[tab]]?SUB[tab]:tab):null; /* 69: da «Per il 730» si riparte da Tasse */const base=sub?SUB[tab]:tab;
  const t=JSON.stringify({tab:base,sub,cur,rieMode,g:today()});if(t===postoScritto)return; /* 78.5: g = giorno in cui è stato scritto */postoScritto=t;try{localStorage.setItem(POSTO,t);}catch(e){}}
let renderRiepilogo; // v21: versione originale tolta (non usata); definita in plus.js

// ---- documenti ----
function fileLink(rec,slot,label){const f=rec?.[slot];return f?.link?`<a class="btn ghost sm" href="${esc(f.link)}" target="_blank" rel="noopener">${label} ↗</a>`:'';}
let renderDoc; // v21: versione originale tolta (non usata); definita in plus.js
function saveExtra(pid,k,v){
  const key=meseKey(pid,cur);const x=Object.assign({},meseExtra(pid,cur),D().mesi[key]||{});
  x[k]=['pedaggi','altro','pernEur','pastiEur','tariffa'].includes(k)?(v===''?0:+String(v).replace(',','.')||0):v;
  x.updatedAt=Date.now();D().mesi[key]=x;markExport([`rimb|${pid}|${cur.slice(0,4)}`]);changed();
}

// ---- progetti ----
function renderProgetti(){
  const ps=progetti();
  $('projList').innerHTML=ps.map(p=>`<button class="card prow" data-proj="${esc(p.id)}" style="--c:${colOk(p.colore)}"><i></i><span><b>${esc(p.nome)}</b><small>${[p.rimborso.attivo?'rimborsi spesa':'',p.ore.attivo?'ore / ritenuta':''].filter(Boolean).join(' · ')}${p.cartella?.nome?' · cartella “'+esc(p.cartella.nome)+'”':' · cartella da creare'}</small></span><span class="chev">›</span></button>`).join('')||'<p class="muted">Nessun progetto. Crea la tua prima squadra o il tuo primo lavoro.</p>';
  const pr=D().profilo;
  for(const k of ['cognome','nome','natoA','dataNascita','residenza','via','cf'])if(document.activeElement!==$('pf-'+k))$('pf-'+k).value=pr[k]||'';
  if(document.activeElement!==$('pf-modello'))$('pf-modello').value=pr.auto?.modello||'';
  if(document.activeElement!==$('pf-targa'))$('pf-targa').value=pr.auto?.targa||'';
  const a=DB.meta.account,root=D().root;
  // 62 (tela 16, revisione 02 C2): gruppi «Account Google» e «Dove stanno i dati» a righe da 56 col valore a destra, poi i pulsanti:
  // «Salva adesso sul Drive» scuro, «Usa solo questo telefono» e «Scollega l'account» (rosso) come testo. La protezione è una riga che si apre.
  const riga=(n,v,x='')=>`<div class="irr"${x}><span class="irn">${n}</span><span class="irv">${v}</span></div>`;
  const ultimo=DB.meta.lastSync?(()=>{const t=new Date(DB.meta.lastSync),o=new Date();const h=String(t.getHours()).padStart(2,'0')+':'+String(t.getMinutes()).padStart(2,'0');return (t.toDateString()===o.toDateString()?'Oggi, ':gma(t)+', ')+h;})():'Non ancora';
  $('accBox').innerHTML=a?`<h3>Account Google</h3><div class="irighe">${riga('Account',esc(a.email))}${root?`<a class="irr" href="${esc(root.link||'#')}" target="_blank" rel="noopener"><span class="irn">Cartella su Drive</span><span class="irv">Soldirini ↗</span></a>`:''}${riga('Ultimo salvataggio',ultimo)}</div>${DB.meta.drivePausa?'<div class="drpausa" role="status"><b>Google Drive · In pausa</b><p class="muted sm" style="margin:2px 0 6px">Su un altro telefono o tablet i dati sono stati sostituiti con una copia di sicurezza. Finché non rispondi, Soldirini non legge e non scrive su Drive: le modifiche restano solo su questo telefono.</p><button class="btn ghost sm" id="pausaRispondi">Rispondi ora</button></div>':''}<h3>Dove stanno i dati</h3><div class="irighe">${riga('Salvataggio','Telefono e Drive')}${protRiga()}</div><div class="iazioni"><button class="btn" id="syncNow">Salva adesso sul Drive</button><button class="btn ghost" id="soloTel">Usa solo questo telefono</button><button class="btn ghost rosso" id="logout">Scollega l’account</button></div>`
    // v25 (V13, §6b di 02): da «solo telefono» a Google Drive, con l'unione dei dati (mai una sostituzione)
    :`<h3>Account Google</h3><div class="irighe">${riga('Account','Non collegato')}</div><h3>Dove stanno i dati</h3><div class="irighe">${riga('Salvataggio',DB.meta.salva==='telefono'?'Solo sul telefono':'Sul telefono')}${protRiga()}</div><p class="muted sm inota">${DB.meta.salva==='telefono'?'I dati sono solo su questo telefono.':'Accedi con Google per salvare tutto sul tuo Drive e usarla su più dispositivi.'} I dati di questo telefono si uniscono a quelli già nel tuo Drive, se ce ne sono. Non si cancella niente.</p><div class="iazioni"><button class="btn google" id="loginBtn2">${DB.meta.salva==='telefono'?'Collega Google Drive':'Accedi con Google'}</button></div>`;
}
let pe=null; // progetto in modifica
function openProj(id){
  const p=id?clone(prog(id)):nuovoProgetto();pe={p,isNew:!id};
  $('pjTitle').textContent=id?'Modifica progetto':'Nuovo progetto';
  $('pjNome').value=p.nome;
  $('pjColori').innerHTML=COLORI.map(c=>`<button type="button" class="sw ${c===p.colore?'on':''}" data-col="${c}" style="background:${c}" aria-label="colore"></button>`).join('');
  $('pjDove').innerHTML=p.cartella?.id?`<p class="sm">Cartella su Drive: <a href="${esc(p.cartella.link||'#')}" target="_blank" rel="noopener">${esc(p.cartella.nome)} ↗</a></p>`:
    `<p class="sm">La cartella “${esc(p.nome||'nome progetto')}” verrà creata in: <b>${esc(p.parent?.nome||'Soldirini')}</b></p><div class="acts"><button type="button" class="btn ghost sm" id="pjScegli">Scegli un'altra cartella su Drive</button>${p.parent?'<button type="button" class="btn ghost sm" id="pjRootDef">Usa la cartella Soldirini</button>':''}</div>`;
  $('pjRimb').checked=p.rimborso.attivo;$('pjOre').checked=p.ore.attivo;
  const R=p.rimborso;
  for(const k of ['origine','occasione','mansione','squadra','tariffaData'])$('pjR-'+k).value=R[k]||'';
  $('pjR-tariffa').value=R.tariffa||'';
  for(const k of ['riga1','nome','nomeBig','via','citta','cf'])$('pjA-'+k).value=R.assoc[k]||'';
  renderLuoghi();renderLogo();
  $('pjO-tariffa').value=p.ore.tariffa||'';$('pjO-ritenuta').value=p.ore.ritenuta;
  renderPjFasce();
  $('pjTipo').value=p.def?.tipo||(conSport(p)?'allenamento':'lavoro');tipiPj();
  $('pjDel').hidden=!id;
  togglePj();
  chiudiSezioni($('pjModal'));$('pjModal').hidden=false;document.body.classList.add('noscroll');
}
// 68: nel progetto il «Tipo di attività proposto» sportivo si vede solo con i compensi sportivi (o se è già quello scelto)
function tipiPj(){const sel=$('pjTipo'),cat=$('pjCat');if(!sel)return;const sp=cat&&cat.value==='sportivo';for(const o of sel.options)o.hidden=TIPI_SPORT.has(o.value)&&!sp&&o.value!==sel.value;}
document.addEventListener('change',e=>{if(e.target&&e.target.id==='pjCat')setTimeout(tipiPj);});
function togglePj(){$('pjRimbBox').hidden=!$('pjRimb').checked;$('pjOreBox').hidden=!$('pjOre').checked;avvTariffa();}
// 24c.59 (M1): con il rimborso km acceso e la tariffa vuota (o 0) i km valgono 0 €: lo diciamo sotto il campo
function avvTariffa(){$('pjR-tarAvv').hidden=!($('pjRimb').checked&&!(+String($('pjR-tariffa').value).replace(',','.')));}
function renderLuoghi(){$('pjLuoghi').innerHTML=pe.p.rimborso.luoghi.map((l,i)=>`<div class="luogo"><input value="${esc(l.nome)}" data-li="${i}" data-k="nome" placeholder="Luogo"><input inputmode="decimal" value="${numAttr(l.km)}" data-li="${i}" data-k="km" placeholder="km A/R"><button type="button" class="x" data-lrm="${i}">×</button></div>`).join('');}
function renderPjFasce(){$('pjFasce').innerHTML=pe.p.ore.fasce.map((f,i)=>`<div class="luogo"><input value="${esc(f.nome)}" data-pf="${i}" data-k="nome"><input type="time" value="${toTime(f.da)}" data-pf="${i}" data-k="da"><input type="time" value="${toTime(f.a)}" data-pf="${i}" data-k="a"><button type="button" class="x" data-pfrm="${i}">×</button></div>`).join('');}
async function renderLogo(){const s=await logoSrc(pe.p);$('pjLogo').innerHTML=s?`<img src="${s}" alt="logo"><button type="button" class="btn ghost sm" id="pjLogoRm">Togli logo</button>`:'<span class="muted sm">Nessun logo</span>';}
function readProj(){
  const p=pe.p;p.nome=$('pjNome').value.trim();
  p.rimborso.attivo=$('pjRimb').checked;p.ore.attivo=$('pjOre').checked;
  for(const k of ['origine','occasione','mansione','squadra','tariffaData'])p.rimborso[k]=$('pjR-'+k).value.trim();
  p.rimborso.tariffa=+String($('pjR-tariffa').value).replace(',','.')||0;
  for(const k of ['riga1','nome','nomeBig','via','citta','cf'])p.rimborso.assoc[k]=$('pjA-'+k).value.trim();
  p.ore.tariffa=+String($('pjO-tariffa').value).replace(',','.')||0;p.ore.ritenuta=+String($('pjO-ritenuta').value).replace(',','.')||0;
  p.def={tipo:$('pjTipo').value};
  p.rimborso.luoghi=p.rimborso.luoghi.filter(l=>l.nome.trim()).map(l=>({...l,nome:l.nome.trim(),km:+String(l.km).replace(',','.')||0}));
  p.ore.fasce=p.ore.fasce.filter(f=>min(f.da)!=null&&min(f.a)!=null);
  return p;
}
function saveProj(){
  const p=readProj();
  if(!p.nome){toast('Dai un nome al progetto.','err');return;}
  if(progetti().some(x=>x.id!==p.id&&x.nome.toLowerCase()===p.nome.toLowerCase())){toast('Esiste già un progetto con questo nome.','err');return;}
  const old=prog(p.id);
  p.updatedAt=Date.now();D().progetti[p.id]=p;
  if(!p.cartella)DB.meta.queue['folder|'+p.id]=Date.now();
  // se cambiano dati che finiscono nei documenti, rifaccio i fogli dell'anno
  if(old&&canon(old)!==canon(p)){const ys=new Set(eventi().filter(e=>e.pid===p.id).map(e=>e.data.slice(0,4)));ys.forEach(y=>markExport([`rimb|${p.id}|${y}`,`ore|${y}`]));}
  closeProj();changed();render();toast(pe.isNew?'Progetto creato':'Progetto salvato');
}
let delProj; // v21: versione originale tolta (non usata); definita in plus.js
function closeProj(){$('pjModal').hidden=true;document.body.classList.remove('noscroll');}
function saveProfilo(){
  const pr=D().profilo;for(const k of ['cognome','nome','natoA','dataNascita','residenza','via','cf'])pr[k]=$('pf-'+k).value.trim();
  pr.auto={modello:$('pf-modello').value.trim(),targa:$('pf-targa').value.trim()};pr.updatedAt=Date.now();
  const ys=new Set(eventi().filter(e=>e.rimborso||e.ore).map(e=>e.data.slice(0,4)));
  for(const p of progetti())ys.forEach(y=>{if(eventi().some(e=>e.pid===p.id&&e.rimborso&&e.data.startsWith(y)))markExport([`rimb|${p.id}|${y}`]);});
  ys.forEach(y=>{if(eventi().some(e=>e.ore&&e.data.startsWith(y)))markExport([`ore|${y}`]);});
  changed();toast('Dati personali salvati');
}


// ---- backup ----
// v24c: "Scarica backup" sostituito da "Salva una copia" (copia.js); i vecchi file .json si riprendono ancora

// ================= eventi interfaccia =================
// v21: i pulsanti chiamano la funzione per nome al momento del tocco, così usano sempre la versione attuale
// (anche se un file successivo la ridefinisce), qualunque sia l'ordine in cui i file si caricano.
function bind(){
  document.querySelector('.tabs').addEventListener('click',e=>{const b=e.target.closest('button[data-tab]');if(b){tab=b.dataset.tab;render();window.scrollTo(0,0);}});
  $('sync').addEventListener('click',()=>{if(!DB.meta.account&&DB.meta.salva==='telefono')vaiAccount();else if(!DB.meta.account)login();else if(DB.meta.formatoNuovo&&window.Ponte){if(Ponte.attivo)toast(Ponte.spiegaFormato(),'err');else ask(Ponte.spiegaFormato(),[{t:'Ho capito',v:true}]);}/* 25: 02 t92 D1, finestra con un solo pulsante (col ponte resta la riga del ponte) */else if(DB.meta.drivePausa&&window.Copia)Copia.domandaPausa(true);else if(cartellaMancante()&&!syncing){showSetup=true;render();}else{const cl=$('sync').classList;if(['err','warn','off'].some(k=>cl.contains(k))&&!syncing)/* 65: con le classi, non con la fine del nome (la pressione aggiunge «premuto») */toast($('sync').textContent);sync(true).then(()=>{if($('sync').classList.contains('ok')){renderSync.fatto=true;renderSync();toast('Sincronizzato');clearTimeout(renderSync.tf);renderSync.tf=setTimeout(()=>{renderSync.fatto=false;renderSync();},1400);}});}});
    $('prev').onclick=()=>shift(-1);$('next').onclick=()=>shift(1);$('oggi').onclick=()=>{cur=today().slice(0,7);selDay=today();render();};
  $('rPrev').onclick=()=>shift(rieMode==='anno'?-12:-1);$('rNext').onclick=()=>shift(rieMode==='anno'?12:1);
  // 24b.1 (D-098): le pagine di dettaglio del Riepilogo scorrono come il Riepilogo (mese o anno); Documenti non ha più una pagina sua
  document.addEventListener('click',e=>{const b=e.target.closest('.pagrie .pgPrev,.pagrie .pgNext');if(b)shift((b.classList.contains('pgPrev')?-1:1)*(rieMode==='anno'?12:1));});
  $('filtri').addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(b){filtro=b.dataset.f;render();}});
  $('grid').addEventListener('click',e=>{const b=e.target.closest('[data-day]');if(!b)return;const d=b.dataset.day;
    if(multi){selected.has(d)?selected.delete(d):selected.add(d);renderCal();return;}
    if(selDay===d&&!eventiDel(x=>x.data===d,true).length){openEv([d]);return;}
    selDay=d;renderCal();if(innerWidth<900)$('dayBox').scrollIntoView({behavior:'smooth',block:'nearest'});});
  $('multiBtn').onclick=()=>{multi=!multi;selected.clear();renderCal();};
  $('multiAdd').onclick=()=>openEv([...selected].sort());
  $('dayAdd').onclick=()=>openEv([selDay]);
  $('fab').onclick=()=>multi&&selected.size?openEv([...selected].sort()):openEv([selDay.startsWith(cur)?selDay:cur+'-01']);
  for(const id of ['dayList','lista'])$(id).addEventListener('click',e=>{const b=e.target.closest('[data-ev]');if(b){const ev=D().eventi[b.dataset.ev];selDay=ev.data;openEv([ev.data],ev);}});
  $('listaHead').onclick=()=>{$('listaSec').classList.toggle('closed');};
  // finestra attività
  $('evClose').onclick=()=>closeEvUtente();$('evModal').addEventListener('click',e=>{if(e.target.id==='evModal')closeEvUtente();});
  $('evProj').addEventListener('click',e=>{const b=e.target.closest('[data-pid]');if(!b)return;const cur0=readEv();const p=prog(b.dataset.pid);
    const n=defaultsEv(p);if(md.tipoSet)n.tipo=tipoDi(p,cur0.tipo);n.titolo=cur0.titolo;n.squadra=cur0.squadra;n.note=cur0.note;fillEv(n);});
  $('evTipo').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(!b)return;const x=readEv();
    if(x.tipo==='allenamento'&&b.dataset.t!=='allenamento'){x.titolo='';}x.tipo=b.dataset.t;md.tipoSet=true;fillEv(x);$('evTitolo').focus();});
  $('evRimb').onchange=()=>{$('evRimbBox').hidden=!$('evRimb').checked;calcEv();};
  $('evOre').onchange=()=>{const e=readEv();if(e.ore&&!(e.fasce||[]).length&&!isFisso(e)){const p=prog(e.pid);if(p.ore.fasce[0])e.fasce=[{...p.ore.fasce[0]}];}fillEv(e);$('evOreBox').hidden=!e.ore;};
  $('evFisso').onchange=()=>{const e=readEv();fillEv(e);};
  $('evLuogo').onchange=()=>{const p=prog(md.e.pid);const v=$('evLuogo').value;$('evNewLuogo').hidden=v!=='__new';const l=p.rimborso.luoghi.find(x=>x.id===v);if(l){$('evKm').value=l.km;md.e.luogoId=l.id;md.e.luogo=l.nome;}else{$('evKm').value='';$('evNewLuogoN').focus();}};
  $('evPreset').addEventListener('click',e=>{const b=e.target.closest('[data-fa]');if(!b)return;const x=readEv();const p=prog(x.pid);const f=p.ore.fasce.find(q=>q.id===b.dataset.fa);
    const i=(x.fasce||[]).findIndex(q=>q.da===f.da&&q.a===f.a);if(i>=0)x.fasce.splice(i,1);else{x.fasce=[...(x.fasce||[]),{da:f.da,a:f.a,id:f.id}].sort((a,b)=>min(a.da)-min(b.da));}fillEv(x);});
  $('evFasceAdd').onclick=()=>{const x=readEv();x.fasce=[...(x.fasce||[]),{da:'',a:''}];fillEv(x);};
  $('evFasce').addEventListener('input',e=>{const t=e.target;if(t.dataset.fi==null)return;md.e.fasce[+t.dataset.fi][t.dataset.k]=normT(t.value);calcEv();
    const p=prog(md.e.pid);document.querySelectorAll('#evPreset [data-fa]').forEach(b=>{const f=p.ore.fasce.find(q=>q.id===b.dataset.fa);b.classList.toggle('on',md.e.fasce.some(x=>x.da===f.da&&x.a===f.a));});});
  $('evFasce').addEventListener('click',e=>{const b=e.target.closest('[data-frm]');if(!b)return;const x=readEv();x.fasce.splice(+b.dataset.frm,1);fillEv(x);});
  for(const id of ['evFissoV','evTar','evRit','evKm'])$(id).addEventListener('input',calcEv);
  $('evSave').onclick=e=>saveEv(e);$('evDel').onclick=e=>delEv(e);$('evDup').onclick=e=>dupEv(e);
  // riepilogo
  $('rieSeg').addEventListener('click',e=>{const b=e.target.closest('[data-m]');if(b){rieMode=b.dataset.m;render();}});
  // 24b.2: "Mese per mese (incassi)": il tocco (o Invio) su una riga porta a quel mese, nella stessa pagina
  const vaiMese=r=>{cur=r.dataset.ym;rieMode='mese';render();scrollTo(0,0);};
  $('rieAnno').addEventListener('click',e=>{const r=e.target.closest('tr[data-ym]');if(r)vaiMese(r);});
  $('rieAnno').addEventListener('keydown',e=>{const r=e.target.closest('tr[data-ym]');if(r&&(e.key==='Enter'||e.key===' ')){e.preventDefault();vaiMese(r);}});
  // documenti
  $('docList').addEventListener('click',e=>{const b=e.target.closest('[data-pdf]');if(b)pdfRimborso(b.dataset.pdf,cur);if(e.target.closest('[data-pdfore]'))pdfOre(cur);});
  $('docList').addEventListener('change',e=>{const t=e.target;if(t.dataset.x==null)return;saveExtra(t.closest('[data-pid]').dataset.pid,t.dataset.x,t.value);renderDocSoft();});
  // progetti e profilo
  $('projNew').onclick=()=>openProj();
  $('projList').addEventListener('click',e=>{const b=e.target.closest('[data-proj]');if(b)openProj(b.dataset.proj);});
  $('pfSave').onclick=e=>saveProfilo(e);
  $('accBox').addEventListener('click',e=>{if(e.target.id==='syncNow')sync(true);if(e.target.id==='logout')logout();if(e.target.id==='protChiedi')chiediProt();if(e.target.id==='vcNascondi')nascondiVecchiaRiga();if(e.target.id==='vcRiga')apriVecchiaCopia();if(e.target.id==='loginBtn2')login();if(e.target.id==='soloTel')soloTelefono();if(e.target.id==='pausaRispondi'&&window.Copia)Copia.domandaPausa(true);});
  // finestra progetto
  $('pjClose').onclick=e=>closeProj(e);$('pjSave').onclick=e=>saveProj(e);$('pjDel').onclick=e=>delProj(e);
  $('pjModal').addEventListener('click',e=>{if(e.target.id==='pjModal')closeProj();});
  $('pjColori').addEventListener('click',e=>{const b=e.target.closest('[data-col]');if(!b)return;pe.p.colore=b.dataset.col;document.querySelectorAll('#pjColori .sw').forEach(x=>x.classList.toggle('on',x===b));});
  $('pjRimb').onchange=togglePj;$('pjOre').onchange=togglePj;$('pjR-tariffa').addEventListener('input',avvTariffa);
  $('pjNome').addEventListener('input',()=>{const s=$('pjDove').querySelector('b');if(s&&!pe.p.cartella){const t=$('pjDove').querySelector('p');t.firstChild.textContent=`La cartella “${$('pjNome').value.trim()||'nome progetto'}” verrà creata in: `;}});
  $('pjDove').addEventListener('click',async e=>{
    if(e.target.id==='pjScegli'){try{const f=await pickFolder('Dove creo la cartella del progetto?');if(f){readProj();pe.p.parent=f;const keep=pe;openProjRefresh(keep);}}catch(err){toast(errMsg(err),'err');}}
    if(e.target.id==='pjRootDef'){readProj();pe.p.parent=null;openProjRefresh(pe);}
  });
  $('pjLuoghi').addEventListener('input',e=>{const t=e.target;if(t.dataset.li==null)return;pe.p.rimborso.luoghi[+t.dataset.li][t.dataset.k]=t.value;});
  $('pjLuoghi').addEventListener('click',e=>{const b=e.target.closest('[data-lrm]');if(b){pe.p.rimborso.luoghi.splice(+b.dataset.lrm,1);renderLuoghi();}});
  $('pjLuogoAdd').onclick=()=>{pe.p.rimborso.luoghi.push({id:uid(),nome:'',km:''});renderLuoghi();$('pjLuoghi').querySelector('.luogo:last-child input').focus();};
  $('pjFasce').addEventListener('input',e=>{const t=e.target;if(t.dataset.pf==null)return;pe.p.ore.fasce[+t.dataset.pf][t.dataset.k]=t.dataset.k==='nome'?t.value:normT(t.value);});
  $('pjFasce').addEventListener('click',e=>{const b=e.target.closest('[data-pfrm]');if(b){pe.p.ore.fasce.splice(+b.dataset.pfrm,1);renderPjFasce();}});
  $('pjFasciaAdd').onclick=()=>{pe.p.ore.fasce.push({id:uid(),nome:'Turno',da:'',a:''});renderPjFasce();};
  $('pjLogoFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{pe.p.rimborso.logo=await toJpeg(f);renderLogo();}catch(err){toast('Immagine non valida','err');}e.target.value='';};
  $('pjLogo').addEventListener('click',e=>{if(e.target.id==='pjLogoRm'){pe.p.rimborso.logo=null;renderLogo();}});
  // setup cartella
  $('setupMy').onclick=()=>setupRoot('mio');$('setupPick').onclick=()=>setupRoot('scegli');
  addEventListener('online',()=>{prepGis();scheduleSync(500);});addEventListener('offline',renderSync);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)scheduleSync(800);});
  // 78.5 (Ste 26/12): l'app tornata dal sottofondo in un giorno nuovo riparte dal mese di oggi (Riepilogo e Calendario), come una riapertura
  let giornoNascosta=null;document.addEventListener('visibilitychange',()=>{if(document.hidden){giornoNascosta=today();return;}
    const o=today();if(giornoNascosta&&giornoNascosta!==o){giornoNascosta=null;cur=o.slice(0,7);selDay=o;if(typeof selected!=='undefined')selected.clear();render();}else giornoNascosta=null;});
  setInterval(()=>{if(pendingCount())sync(false);},60000);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('dlg').hidden)return;if(!$('evModal').hidden)closeEvUtente();else if(!$('pjModal').hidden)closeProj();}});
}
function openProjRefresh(keep){const p=keep.p,isNew=keep.isNew;D().progetti.__tmp=p;openProj('__tmp');delete D().progetti.__tmp;pe={p,isNew};pe.p.id=p.id;if(isNew){$('pjTitle').textContent='Nuovo progetto';$('pjDel').hidden=true;$('pjPreset').hidden=false;}}
function renderDocSoft(){const open=[...document.querySelectorAll('#docList details[open]')].map(d=>d.dataset.pid);const y=scrollY;renderDoc();open.forEach(id=>{const d=document.querySelector(`#docList details[data-pid="${CSS.escape(id)}"]`);if(d)d.open=true;});scrollTo(0,y);}
async function toJpeg(file){
  const url=URL.createObjectURL(file);const img=new Image();img.src=url;await img.decode();
  const k=Math.min(1,460/Math.max(img.naturalWidth,img.naturalHeight));const c=document.createElement('canvas');c.width=Math.round(img.naturalWidth*k);c.height=Math.round(img.naturalHeight*k);
  const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);
  return c.toDataURL('image/jpeg',0.86);
}


// ================= v24b: protezione dalla pulizia automatica e vecchia copia dei dati (testi di 02, report 02-ux-v24b-testi) =================
// righe di Impostazioni → Account della v24b: dati salvati in precedenza, protezione, salvataggio ridotto
function protRiga(){if(!window.Archivio)return '';return vecchiaRiga()+protBoxHtml()+ridottoRiga();}
function protBoxHtml(){const A=Archivio,p=A.prot,st=p.stato;
  if(!st){A.controllaProtezione(false).then(aggiornaProt);} // "Controllo…" finché il navigatore non risponde
  const lab={si:['si','Sì'],no:['no','No'],nd:['nd','Non si sa']}[st]||['nd','Controllo…'];
  const nota=st==='si'?'Il telefono non cancella i dati di Soldirini per fare posto.'
    :st==='no'?(p.rifiutata?'Il telefono per ora non l’ha concessa. Di solito la concede quando Soldirini è installata sulla schermata Home e la usi spesso. Su alcuni navigatori te lo chiede con una finestra. Puoi riprovare più avanti.' // testo definitivo di 02 (tornata 20 §2)
      :'Se lo spazio sul telefono finisce, il telefono può cancellare i dati di Soldirini per fare posto. Su iPhone, se Soldirini non è installata sulla schermata Home, i dati possono sparire anche dopo qualche giorno senza aprirla.') // D-093 punto 2 (testo di 03)
    :st==='nd'?'Questo navigatore non dice se protegge i dati dalla pulizia.':'';
  // 62 (revisione 02 C2): una riga con lo stato a destra; la spiegazione e «Chiedi protezione» si aprono toccandola
  return `<details class="prot" id="protBox"><summary class="kv"><span>Protezione dalla pulizia automatica</span><em class="pst ${lab[0]}">${lab[1]}</em></summary>${nota?`<p class="muted sm">${nota}</p>`:''}${st==='no'?'<button class="btn ghost sm" id="protChiedi">Chiedi protezione</button>':''}</details>`;}
// 24b.1 (02, tornata 22 A5): riga solo quando l'app è partita con il ripiego su localStorage (non con la fascia LS_FERMO)
const salvataggioRidotto=()=>!!(window.Archivio&&Archivio.modo!=='idb'&&!LS_FERMO);
function ridottoRiga(){if(!salvataggioRidotto())return '';
  return `<div class="prot" id="ridBox"><div class="kv"><span>Salvataggio sul telefono</span><em class="pst no">Ridotto</em></div><p class="muted sm">Il navigatore non lascia usare a Soldirini il suo archivio dei dati (succede per esempio nelle finestre private). I dati sono in uno spazio più piccolo: foto e documenti grandi potrebbero non essere salvati.</p></div>`;}
// D-093 punto 1: riga "Dati salvati il {data}" con [Riprendi], finché la vecchia copia ha voci che qui mancano (testi definitivi di 02, §3: niente numeri)
// 24b.1 (D-096, 02 tornata 22 A1): "Non mi serve" la nasconde per sempre (segno in DB.meta, solo su questo telefono); la vecchia copia resta
function vecchiaRiga(){if(DB.meta.vecchiaNascosta)return '';const v=window.Archivio&&Archivio.vecchiaCopia();if(!v||!v.mancanti)return '';const q=v.quando?gma(v.quando):null;
  const di=q?'dei dati salvati il '+q:'dei dati salvati in precedenza';
  return `<div class="prot vcriga" id="vcRigaBox"><div class="vcrt"><b>${q?'Dati salvati il '+q:'Dati salvati in precedenza'}</b><small>Una copia più vecchia ha voci che oggi su questo telefono non ci sono.</small></div><div class="vcacts"><button class="btn link sm" id="vcNascondi" aria-label="Non mi serve: nascondi la riga ${di}">Non mi serve</button><button class="btn ghost sm" id="vcRiga" aria-label="${q?'Riprendi i dati salvati il '+q:'Riprendi i dati salvati in precedenza'}">Riprendi</button></div></div>`;}
function nascondiVecchiaRiga(){DB.meta.vecchiaNascosta=true;persist();const b=$('vcRigaBox');if(b)b.remove();
  toastAzione('Riga nascosta. La copia resta sul telefono fino a quando esci.','Annulla',()=>{delete DB.meta.vecchiaNascosta;persist();render();},10000);}
function aggiornaProt(){const b=$('protBox');if(!b)return;const ap=b.open;b.outerHTML=protBoxHtml();if(ap&&$('protBox'))$('protBox').open=true;} // 62: resta aperta se lo era
async function chiediProt(){const b=$('protChiedi');if(b)b.disabled=true;const si=await Archivio.chiediProtezione();aggiornaProt();
  if(si)toast('✓ Protezione attiva: il telefono non cancellerà i dati di Soldirini per fare posto.');}

const gma=d=>`${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`;
let vecchiaInVista=null;
// R3.2: la domanda compare solo se i dati attuali sono vuoti e la vecchia copia ha dati; con "Non ora" torna al prossimo avvio.
// (La riga "Dati salvati il {data}" con [Riprendi] in Impostazioni aspetta la decisione dell'utente: basterà chiamare apriVecchiaCopia().)
function apriVecchiaCopia(){const v=window.Archivio&&Archivio.vecchiaCopia();if(!v)return false;
  const q=v.quando?gma(v.quando):null,vuoti=Archivio.datiVuoti(),riga=(t,x)=>`<div class="kv"><span>${t}</span><b>${x}</b></div>`;
  vecchiaInVista=Object.assign(v,{unione:!vuoti});
  if(vuoti){ // B: dati vuoti (testi di 02, tornata 17; nota sotto i pulsanti della tornata 20 §5)
    $('vcTit').textContent=q?`Riprendere i dati salvati il ${q}?`:'Riprendere i dati salvati in precedenza?';
    $('vcTxt').innerHTML=q?`Su questo telefono i dati di Soldirini risultano vuoti. C’è però una copia più vecchia, salvata il <b>${q}</b>.`:'Su questo telefono i dati di Soldirini risultano vuoti. C’è però una copia più vecchia.';
    $('vcSum').innerHTML=(v.attivita?riga('Attività',v.attivita+(v.ultima?' · fino al '+gma(parseYmd(v.ultima)):'')):'')+(v.progetti?riga('Progetti',v.progetti):'')+(v.spese?riga('Spese giornaliere',v.spese):'');
    $('vcAvv').textContent=q?`Mancherà quello che hai inserito o cambiato dopo il ${q}, e potrebbero tornare voci che avevi cancellato dopo quella data.`
      :'Mancherà quello che hai inserito o cambiato dopo quella copia, e potrebbero tornare voci che avevi cancellato dopo quella data.';
    $('vcDrive').textContent='Con Google Drive collegato, dopo la ripresa la sincronizzazione aggiunge le modifiche salvate su Drive.';
    $('vcNo').textContent='Non ora';$('vcSi').textContent='Riprendi';
  }else{ // D: dati presenti, si aggiungono solo le voci che mancano (testi definitivi di 02, tornata 20 §4)
    $('vcTit').textContent=q?`Aggiungere le voci della copia del ${q}?`:'Aggiungere le voci della copia salvata in precedenza?';
    $('vcTxt').textContent='Soldirini aggiunge solo le voci della copia che oggi su questo telefono mancano. Quello che c’è già resta com’è.';
    const m=v.manca,per=m.per,dm=d=>{const x=parseYmd(d);return `${String(x.getDate()).padStart(2,'0')}/${String(x.getMonth()+1).padStart(2,'0')}`;};
    const quando=!m.dal?'':m.dal===m.al?' · il '+gma(parseYmd(m.dal)):` · dal ${m.dal.slice(0,4)===m.al.slice(0,4)?dm(m.dal):gma(parseYmd(m.dal))} al ${gma(parseYmd(m.al))}`;
    const NOMI=[['eventi','Attività'],['progetti','Progetti'],['lavori','Lavori'],['turni','Turni'],['fissi','Uscite fisse'],['spesePers','Spese giornaliere'],['buste','Buste paga'],['cedolini','Cedolini']];
    $('vcSum').innerHTML=NOMI.filter(([k])=>per[k]).map(([k,t])=>riga(t,per[k]+(k==='eventi'?quando:''))).join('');
    $('vcAvv').textContent=q?`Tra queste potrebbero esserci voci che avevi cancellato dopo il ${q}. Se succede, cancellale di nuovo.`
      :'Tra queste potrebbero esserci voci che avevi cancellato dopo quella copia. Se succede, cancellale di nuovo.';
    $('vcDrive').textContent='Con Google Drive collegato, le voci aggiunte vanno anche su Drive alla prossima sincronizzazione.';
    $('vcNo').textContent='Annulla';$('vcSi').textContent='Aggiungi';
  }
  $('vcSumT').hidden=vuoti;$('vcSum').hidden=!$('vcSum').innerHTML;$('vcNota').hidden=!vuoti;
  $('vcDrive').hidden=!DB.meta.account;
  $('vcModal').hidden=false;document.body.classList.add('noscroll');return true;}
function chiudiVecchiaCopia(){$('vcModal').hidden=true;vecchiaInVista=null;if([...document.querySelectorAll('.modal')].every(m=>m.hidden))document.body.classList.remove('noscroll');}
function riprendiVecchiaCopia(){const v=vecchiaInVista;if(!v)return;const q=v.quando?gma(v.quando):null;
  if(!v.unione){
    // B: unione per updatedAt (come con Drive): con i dati vuoti è la copia; se intanto è arrivato qualcosa da Drive, non si perde
    DB.data=mergeData(DB.data,v.data);changed();chiudiVecchiaCopia();render();
    toast(q?`✓ Dati del ${q} ripresi: ${v.attivita} attività.`:`✓ Dati ripresi: ${v.attivita} attività.`);return;}
  // D: si aggiungono SOLO le voci che mancano (quelle del riepilogo); quelle che ci sono restano come sono, anche se nella copia sono diverse
  const m=v.manca;for(const [k,voci] of Object.entries(m.voci)){D()[k]=D()[k]||{};for(const [id,x] of Object.entries(voci))if(!(id in D()[k]))D()[k][id]=JSON.parse(JSON.stringify(x));}
  changed();chiudiVecchiaCopia();render();
  const dove=q?`dalla copia del ${q}`:'dalla copia salvata in precedenza';
  toast(m.tot===1?`✓ Aggiunta 1 voce ${dove}.`:`✓ Aggiunte ${m.tot} voci ${dove}.`);}
// 24b.1 (02, tornata 22 A4): dati già spostati ma IndexedDB non risponde → fascia fissa sotto la barra, finché l'app non si riapre
function fasciaLsFermo(){const f=$('lsFascia');if(!f)return;let q=null;try{const d=new Date(localStorage.getItem('soldirini-spostato')||'');if(!isNaN(d))q=gma(d);}catch(e){}
  f.innerHTML=`<b>⚠ Dati del telefono non raggiungibili</b><span>Soldirini mostra una copia ${q?'del '+q:'più vecchia'} e le modifiche che fai ora non restano su questo telefono. Chiudi del tutto Soldirini (anche dalle app recenti) e riaprila.</span>${DB.meta.account?'<span>Con Google Drive collegato, le modifiche vanno comunque su Drive.</span>':''}`;f.hidden=false;}
window.dopoAvvioArchivio=()=>{
  // D-130: la pagina dei blocchi si riapre qui, quando tutti i file sono caricati; scheda, mese e vista sono già a posto (avvio in plus.js)
  try{const p=window.postoIniziale;if(p&&p.sub&&typeof SUB!=='undefined'&&SUB[p.sub]===tab&&(document.getElementById('v-'+p.sub)||p.sub==='dfx')){ // 24c.14 (D-168): "dfx" porta alla parte Uscite fisse di "Spese"
    if(history.state&&history.state.sub===p.sub){tab=p.sub;render();}else vaiA(p.sub);}}catch(e){}
  postoPronto=true;salvaPosto();
  $('vcNo').onclick=chiudiVecchiaCopia;$('vcSi').onclick=riprendiVecchiaCopia;
  // D si chiude anche toccando fuori (= Annulla); B no (02)
  $('vcModal').addEventListener('click',e=>{if(e.target.id==='vcModal'&&vecchiaInVista&&vecchiaInVista.unione)chiudiVecchiaCopia();});
  if(LS_FERMO)fasciaLsFermo();
  // v24b: dati scritti alla chiusura della pagina in localStorage (archivio.js, scriviSubito) e forse non arrivati in IndexedDB:
  // si uniscono qui, dopo tutti i file (mergeData completo), poi la copia si cancella quando la scrittura è riuscita
  // v24c (V10b): anche la scrittura fatta alla chiusura (chiave "chiusura" di IndexedDB); valgono solo con la stessa epoca
  const jj=(ARCH&&ARCH.diario())||[];
  for(const j of jj){const m=j.meta||{};
    if(!(m.account&&DB.meta.account&&m.account.email!==DB.meta.account.email)){ // dati di un altro account: non si uniscono
      DB.data=mergeData(DB.data,j.data);DB.meta.seq=Math.max(DB.meta.seq||0,+m.seq||0);
      DB.meta.queue=Object.assign({},m.queue||{},DB.meta.queue||{});persist();render();}}
  if(jj.length)ARCH.salvato().then(()=>{if(!ARCH.errore)ARCH.togliDiario();});
  try{if(sessionStorage.getItem('soldirini-ricaricata')){sessionStorage.removeItem('soldirini-ricaricata');if(DB.meta.account||datiPieni(D()))toast('I dati sono stati sostituiti in un’altra finestra di Soldirini: qui sono stati ricaricati.','',7000);}}catch(e){}
  if(window.Archivio){Archivio.controllaProtezione(true).then(()=>{if($('protBox'))aggiornaProt();});
    if(Archivio.datiVuoti())apriVecchiaCopia();}
};
