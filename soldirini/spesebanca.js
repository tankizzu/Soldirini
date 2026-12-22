'use strict';
// ================= Soldirini 38: le spese dalla banca in attesa (piano §10; 02 §3; 03 H5-H7) =================
// L'app per Android passa a Soldirini, nello stesso telefono, l'elenco delle spese lette dalle notifiche della banca
// (importo, negozio, giorno e ora, un codice casuale e «nuova sì/no»). Qui l'elenco sta SOLO in una variabile di questo
// modulo (H7): mai in localStorage, sessionStorage, IndexedDB, history.state o nella console. Sparisce quando si chiude
// Soldirini. Si salvano solo le spese che l'utente aggiunge, come spese normali.
// Il «fatto» (aggiunta o ignorata) torna all'app tutto insieme quando la finestra dell'elenco si chiude (H6): per
// ogni codice l'app toglie la voce dalla sua coda. Arriva all'app sul canale di androide.js (SpeseBanca.collega(invia)).
// 59 (scelta di Ste del 19/12, «chiede sempre»; EB-1…EB-9 di 03): arrivano anche i soldi in entrata, con e:true e il nome di chi
// manda (senza cifre lunghe, al massimo 60 caratteri). Il nome resta solo qui, in memoria, e non si salva mai (EB-2). Ogni entrata
// si apre con «Scegli» nella finestra «Soldi in entrata» (extra.js), con la scelta già proposta; non entra in «Aggiungi tutte».
(function(g){
const $s=id=>document.getElementById(id);
const MAX=50,K=/^[0-9a-f]{24}$/,T=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
let L=null;          // le voci da controllare: [{k,imp,dove,data,ora,quando,nuova,e,chi}] (solo in memoria)
let fatte=[];        // codici già decisi, da mandare all'app alla chiusura della finestra
let invia=null;      // funzione che manda i codici all'app (strada scelta in androide.js)
let sospese=[];      // Ignora / Aggiungi tutte con Annulla ancora possibile: [{k, timer}]
// una voce come arriva dall'app; null se la forma non va (H5: stessi controlli di #spesa)
function voce(x){if(!x||typeof x!=='object')return null;
  const k=String(x.k||''),c=Number(x.c),t=String(x.t||'').match(T);
  if(!K.test(k)||!Number.isInteger(c)||c<=0||!t)return null;
  const e=x.e===true,EB=g.EntrataBancaCalc;if(e&&!EB)return null;
  const imp=c/100;if(e?imp>EB.TETTO:(g.Veloce&&imp>Veloce.TETTO))return null;
  const data=`${t[1]}-${t[2]}-${t[3]}`;if(typeof valida==='function'&&!valida(data))return null;
  if(+t[4]>23||+t[5]>59)return null;
  const quando=new Date(+t[1],+t[2]-1,+t[3],+t[4],+t[5]).getTime();
  if(!(quando<=Date.now()+864e5))return null;
  if(e)return {k,imp,dove:'',chi:EB.chi(x.n),data,ora:`${t[4]}:${t[5]}`,quando,nuova:x.nu===1||x.nu===true,e:true};
  const dove=g.Veloce?Veloce.dove(x.n):String(x.n||'').trim().slice(0,60);
  return {k,imp,dove,data,ora:`${t[4]}:${t[5]}`,quando,nuova:x.nu===1||x.nu===true,e:false};}
// l'elenco arrivato dall'app (sostituisce quello di prima: la coda vera è nell'app)
// subito = codice della voce toccata con «Aggiungi» nell'avviso dell'app: si apre subito la sua finestra da confermare
function ricevi(arr,subito){if(!Array.isArray(arr))return;const visti=new Set(),V=[];
  for(const x of arr.slice(0,MAX)){const v=voce(x);if(v&&!visti.has(v.k)&&!fatte.includes(v.k)){visti.add(v.k);V.push(v);}}
  V.sort((a,b)=>b.quando-a.quando);L=V;riquadro();
  const n=Math.min(arr.length,MAX),chiesta=typeof subito==='string'&&K.test(subito);
  const s=chiesta?V.find(v=>v.k===subito):null;
  if(s){s.nuova=false;apriQuando(s.k,0);return {n,ok:V.length,apri:'trovata'};}
  if(V.some(v=>v.nuova))setTimeout(apriSeLibero,700);
  return {n,ok:V.length,apri:chiesta?'non trovata':'nessuna'};}
// 53.2: la spesa di «Aggiungi» si apre appena non ci sono altre finestre (prima, se ce n'era una, restava solo nel riquadro);
// si riprova ogni secondo per 30 secondi, poi resta nel riquadro in cima al Calendario
function apriQuando(k,t){setTimeout(()=>{if(!(L||[]).some(v=>v.k===k))return;
  if(libera())aggiungi(k);
  else if(t<30)apriQuando(k,t+1);},t?1000:500);}
const conta=()=>L?L.length:0;
// il riquadro in cima al Calendario: solo il numero (H7)
// 59: con le entrate il testo dice quante spese e quante entrate (testi da rivedere con 02)
function quante(){const V=L||[],e=V.filter(v=>v.e).length,s=V.length-e;
  const S=s===1?'1 spesa':`${s} spese`,E=e===1?'1 entrata':`${e} entrate`;return !e?S:!s?E:`${S} e ${E}`;}
// 66 (riquadro 26): il riquadro scende dall'alto con la molla (450 ms); se ne arriva un'altra mentre si vede, fa un piccolo sobbalzo (400 ms)
let primaN=0;
function riquadro(){const b=$s('sbBox');if(!b)return;const n=conta(),era=b.hidden?0:primaN;b.hidden=!n;primaN=n;if(!n)return;if(g.Sabbia)Sabbia.prepara();
  if(b.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&b.checkVisibility?.()){
    if(!era)b.animate([{transform:'translateY(-24px)',opacity:0},{transform:'none',opacity:1}],{duration:450,easing:'cubic-bezier(.34,1.56,.64,1)'});
    else if(n>era)b.animate([{transform:'none'},{transform:'scale(1.04)'},{transform:'scale(.98)'},{transform:'none'}],{duration:400,easing:'ease-out'});}
  $s('sbBoxT').textContent=`${quante()} dalla banca da controllare`;
  b.setAttribute('aria-label',`Controlla ${quante()} dalla banca`);}
// si apre da sola (scelta di Ste, 14/12) solo se non c'è già un'altra finestra (primo avvio, #spesa, domanda)
function libera(){if(g.Primo&&Primo.attivo())return false;return [...document.querySelectorAll('.modal')].every(m=>m.hidden);}
function apriSeLibero(){if(conta()&&libera())apri();}
// --- la finestra «Spese dalla banca» ---
const SETT=['dom','lun','mar','mer','gio','ven','sab'];
function quandoTesto(v){const o=typeof oggi==='function'?oggi():new Date().toISOString().slice(0,10);
  const ieri=new Date(Date.now()-864e5);const ie=`${ieri.getFullYear()}-${String(ieri.getMonth()+1).padStart(2,'0')}-${String(ieri.getDate()).padStart(2,'0')}`;
  if(v.data===o)return `oggi, ${v.ora}`;if(v.data===ie)return `ieri, ${v.ora}`;
  const d=new Date(v.quando);return `${SETT[d.getDay()]} ${v.data.slice(8)}/${v.data.slice(5,7)}, ${v.ora}`;}
function categoria(v){const k=v.dove&&g.Scontrino?Scontrino.categoriaDa(v.dove,g.Scelte?Scelte.elenco('spese'):[]):'';return k||'altro';}
function icona(k){if(g.Scelte){const c=Scelte.cat(k);if(c)return c[1];}const c=(g.CATS_SPESE||[]).find(x=>x[0]===k);return c&&c[1]!=='•'?c[1]:'🧾';}
const simile=v=>!v.e&&g.Veloce&&Veloce.simile?Veloce.simile(v.imp,v.data,v.dove):null;
// 59: la riga di un'entrata: 🪙, chi manda (solo in memoria), «+ importo», Ignora e Scegli
function rigaEntrata(v){const li=document.createElement('li');li.className='sbriga sbentrata';li.dataset.k=v.k;
  const ico=document.createElement('span');ico.className='sbico';ico.setAttribute('aria-hidden','true');if(g.IconaQ)ico.innerHTML=IconaQ('ext');else ico.textContent='🪙'; // 62 (tela R5): il + nel tondo rosa
  const mez=document.createElement('div');mez.className='sbmez';
  const n=document.createElement('b');n.textContent=v.chi||'Soldi in entrata';
  const q=document.createElement('span');q.className='muted sm';q.textContent=quandoTesto(v);mez.append(n,q);
  const imp=document.createElement('span');imp.className='sbimp';imp.textContent='+ '+eur(v.imp);
  const az=document.createElement('div');az.className='sbaz';const a=`${eur(v.imp)} in entrata${v.chi?' · '+v.chi:''}`;
  const no=document.createElement('button');no.type='button';no.className='btn ghost sm';no.textContent='Ignora';no.setAttribute('aria-label',`Ignora ${a}`);no.onclick=()=>ignora(v.k);
  const si=document.createElement('button');si.type='button';si.className='btn sm';si.textContent='Scegli';si.setAttribute('aria-label',`Scegli cosa sono ${a}`);si.onclick=()=>aggiungi(v.k);
  az.append(no,si);li.append(ico,mez,imp,az);return li;}
function riga(v){if(v.e)return rigaEntrata(v);const li=document.createElement('li');li.className='sbriga';li.dataset.k=v.k;
  const d=simile(v);if(d)li.classList.add('doppia');
  const ico=document.createElement('span');ico.className='sbico';ico.setAttribute('aria-hidden','true');ico.textContent=icona(categoria(v));
  const mez=document.createElement('div');mez.className='sbmez';
  const n=document.createElement('b');n.textContent=v.dove||'Negozio non letto';if(!v.dove)n.className='muted';
  const q=document.createElement('span');q.className='muted sm';q.textContent=quandoTesto(v);mez.append(n,q);
  const imp=document.createElement('span');imp.className='sbimp';imp.textContent=eur(v.imp);
  const az=document.createElement('div');az.className='sbaz';
  const no=document.createElement('button');no.type='button';no.className='btn ghost sm';no.textContent='Ignora';no.setAttribute('aria-label',`Ignora ${eur(v.imp)}${v.dove?' · '+v.dove:''}`);no.onclick=()=>ignora(v.k);
  const si=document.createElement('button');si.type='button';si.className='btn sm';si.textContent='Aggiungi';si.setAttribute('aria-label',`Aggiungi ${eur(v.imp)}${v.dove?' · '+v.dove:''}`);si.onclick=()=>aggiungi(v.k);
  az.append(no,si);li.append(ico,mez,imp,az);
  if(d){const p=document.createElement('p');p.className='sm sbdoppia';
    p.textContent=`⚠ Sembra già segnata: ${eur(v.imp)} il ${v.data.slice(8)}/${v.data.slice(5,7)}${d.nota?' · '+d.nota:''}. Controllala prima di aggiungerla.`;li.append(p);}
  return li;}
// 59 (02, T1): con le entrate l'introduzione dice anche a cosa serve Scegli
const INTRO='Controlla ognuna: Aggiungi la salva, Ignora la toglie.';
function disegna(){const ul=$s('sbLista');if(!ul)return;ul.textContent='';for(const v of L||[])ul.append(riga(v));
  const i=$s('sbIntro');if(i)i.textContent=(L||[]).some(v=>v.e)?INTRO+' Con Scegli dici dove vanno i soldi in entrata.':INTRO;piede();}
function piede(){const V=(L||[]).filter(v=>!v.e),buone=V.filter(v=>!simile(v)),dop=V.length-buone.length,b=$s('sbTutte'),p=$s('sbTutteP');
  const si=V.length>=2&&buone.length>=1&&!(dop&&buone.length<1);
  $s('sbPiede').hidden=!si;if(!si)return;
  // 59 (02, T2): con un'entrata nell'elenco «tutte» la farebbe sembrare compresa
  const conE=(L||[]).some(v=>v.e);
  b.textContent=dop?`Aggiungi le altre (${buone.length})`:conE?(buone.length===1?'Aggiungi la spesa':`Aggiungi le ${buone.length} spese`):`Aggiungi tutte (${buone.length})`;
  p.textContent=dop?(dop===1?'Quella con ⚠ resta qui: controllala da sola.':'Quelle con ⚠ restano qui: controllale da sole.'):'Con la categoria proposta. La cambi dopo, toccando la spesa nel Calendario.';}
function apri(){if(!conta()||!$s('sbModal'))return;if(g.Sabbia)Sabbia.prepara();for(const v of L)v.nuova=false;
  disegna();$s('sbModal').hidden=false;document.body.classList.add('noscroll');$s('sbModal').querySelector('.sheet').scrollTop=0;}
// chiusa con ×, Indietro o fuori: non cambia niente; i codici già decisi partono ora, tutti insieme (H6)
function chiudi(){const m=$s('sbModal');if(!m||m.hidden)return;m.hidden=true;$s('sbLista').textContent='';
  if([...document.querySelectorAll('.modal')].every(x=>x.hidden))document.body.classList.remove('noscroll');
  manda();riquadro();}
function manda(){const pronte=fatte.filter(k=>!sospese.some(s=>s.k===k));if(!pronte.length||typeof invia!=='function')return;
  fatte=fatte.filter(k=>!pronte.includes(k));try{invia(pronte);}catch(e){}}
function togliRiga(k){L=(L||[]).filter(v=>v.k!==k);const li=document.querySelector(`#sbLista li[data-k="${k}"]`);
  if(li){const dopo=()=>{li.remove();piede();if(!conta())chiudi();};
    // 66 (riquadro 53, A6): la riga si divide in quadratini e il vento la porta via; dopo 1,07 s le altre salgono in 300 ms
    if(g.Sabbia&&!matchMedia('(prefers-reduced-motion: reduce)').matches){li.style.pointerEvents='none';let ok=false;
      const sale=()=>{if(ok||!li.isConnected)return;ok=true;const h=li.offsetHeight;li.style.overflow='hidden';
        li.animate([{height:h+'px',marginTop:getComputedStyle(li).marginTop,marginBottom:getComputedStyle(li).marginBottom,paddingTop:getComputedStyle(li).paddingTop,paddingBottom:getComputedStyle(li).paddingBottom},{height:'0px',marginTop:'0px',marginBottom:'0px',paddingTop:'0px',paddingBottom:'0px'}],{duration:300,easing:'cubic-bezier(.2,.8,.2,1)',fill:'forwards'}).finished.then(dopo,dopo);};
      Sabbia.sbriciola(li,{div:420,parte:()=>setTimeout(sale,1070)}).then(r=>{if(!r&&!ok){ok=true;li.classList.add('via');setTimeout(dopo,280);}});}
    else{li.classList.add('via');setTimeout(dopo,280);}}
  else{piede();if(!conta())chiudi();}
  riquadro();}
function fatta(k){if(!fatte.includes(k))fatte.push(k);}
// Aggiungi: la finestra «Nuova spesa da confermare» già compilata; se la salva, la riga si chiude
// 59: per un'entrata, la finestra «Soldi in entrata» con la scelta proposta (stessa strada, EB-4)
function aggiungi(k){const v=(L||[]).find(x=>x.k===k);if(!v)return;
  if(v.e){if(g.EntrateExtra)EntrateExtra.daNotifica({imp:v.imp,data:v.data,chi:v.chi},()=>{fatta(k);togliRiga(k);if($s('sbModal').hidden)manda();});return;}
  if(!g.Veloce)return;
  Veloce.daBanca({spesa:v.imp.toFixed(2).replace('.',','),dove:v.dove,data:v.data},()=>{fatta(k);togliRiga(k);if($s('sbModal').hidden)manda();});}
// Ignora: la riga si chiude; per 5 s si può annullare, poi il codice è pronto per l'app (proposta di 02)
function ignora(k){const v=(L||[]).find(x=>x.k===k);if(!v)return;fatta(k);togliRiga(k);
  const s={k,timer:setTimeout(()=>{sospese=sospese.filter(x=>x!==s);if($s('sbModal').hidden)manda();},5000)};sospese.push(s);
  toastAzione(v.e?'Entrata ignorata.':'Spesa ignorata.','Annulla',()=>{clearTimeout(s.timer);sospese=sospese.filter(x=>x!==s);fatte=fatte.filter(x=>x!==k);
    L=(L||[]).concat(v).sort((a,b)=>b.quando-a.quando);riquadro();if(!$s('sbModal').hidden)disegna();else apri();},5000);}
// Aggiungi tutte: solo le voci senza ⚠ (H7), con la categoria proposta e il negozio della banca come nota (P6)
function tutte(){const V=(L||[]).filter(v=>!v.e&&!simile(v));if(!V.length)return;
  const SP=D().spesePers||(D().spesePers={}),now=Date.now(),fatti=[];let tot=0;
  for(const v of V){const id=uid(),cat=categoria(v),s={id,data:v.data,cat,importo:v.imp,nota:v.dove,created:now,updatedAt:now};
    const c=g.Scelte?Scelte.copia(cat):{};if(c.catNome)Object.assign(s,c);SP[id]=s;fatti.push({id,v});tot+=v.imp;fatta(v.k);}
  tot=Math.round(tot*100)/100;const ks=new Set(V.map(v=>v.k));L=L.filter(v=>!ks.has(v.k));
  changed();render();riquadro();
  const S=V.map(v=>({k:v.k,timer:null}));sospese.push(...S);
  const fine=setTimeout(()=>{sospese=sospese.filter(x=>!S.includes(x));if($s('sbModal').hidden)manda();},8000);
  chiudi();
  toastAzione(V.length===1?'✓ 1 spesa segnata.':`✓ ${V.length} spese segnate.`,'Annulla',()=>{clearTimeout(fine);
    const now2=Date.now();for(const f of fatti){const s=SP[f.id];if(s){s.deleted=true;s.updatedAt=now2;}}
    sospese=sospese.filter(x=>!S.includes(x));fatte=fatte.filter(k=>!ks.has(k));
    L=(L||[]).concat(fatti.map(f=>f.v)).sort((a,b)=>b.quando-a.quando);changed();render();riquadro();},8000);}
function collega(fn){invia=typeof fn==='function'?fn:null;}
function lega(){if(!$s('sbModal'))return;
  // 66 (riquadri 26 e D6): «Vedi» = il riquadro si sbriciola come sabbia al vento; l'elenco comincia a salire dopo 200 ms
  $s('sbBox').onclick=()=>{const b=$s('sbBox');if(g.Sabbia&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!b.dataset.sabbia){b.dataset.sabbia='1';
      Sabbia.sbriciola(b,{div:420,z:49}).then(()=>{b.style.visibility='';delete b.dataset.sabbia;});setTimeout(apri,200);}else apri();};$s('sbClose').onclick=chiudi;$s('sbTutte').onclick=tutte;
  $s('sbModal').addEventListener('click',e=>{if(e.target.id==='sbModal')chiudi();});
  // chiusura della pagina: i codici decisi partono comunque (l'elenco in memoria sparisce da solo)
  g.addEventListener('pagehide',()=>{for(const s of sospese)clearTimeout(s.timer);sospese=[];manda();L=null;});}
lega();
g.SpeseBanca={ricevi,collega,apri,chiudi,conta,_voce:voce};
})(window);
