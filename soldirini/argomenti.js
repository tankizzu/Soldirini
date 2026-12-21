'use strict';
// 55 · Stile «Scena» S2: la scena del Riepilogo e gli argomenti Tutto · Lavoro · Spese · Progetti · Tasse
// (02, consegne/02-stile-scena-modifiche-2026-12-18.md §2-§4; piano di 01 §3 confermato da 02 il 18/12 con le precisazioni delle 19:42).
// Gli argomenti sono le pagine di oggi (v-rie, v-dlav, v-dsp, v-dinc, v-tas), con gli stessi id e gli stessi conti.
// La scena è UNA sola: canvas, pillola e cifra si spostano in cima alla pagina aperta e vanno avanti senza ripartire.
// Nessun conto nuovo: le cifre vengono da contiMese/contiAnno (soldi.js) e da stimaTasse (tasse.js).
(()=>{
if(!window.ScenaRie)return;
const R=ScenaRie;let box=null;const $=id=>document.getElementById(id)||(box&&box.querySelector('#'+id));
// argomento: pagina, nome, forma, etichetta, valore dal conto del mese o dell'anno
const ARG=[
  {t:'rie',nome:'Tutto',forma:'onde',dici:v=>v<0?'Sei sotto di':'Restano',val:C=>C.rimanenti},
  {t:'dlav',nome:'Lavoro',forma:'anelli',dici:()=>'Stipendio netto',val:C=>typeof C.lav==='number'?C.lav:C.lav.v},
  {t:'dsp',nome:'Spese',forma:'fiamme',dici:()=>'Spese',val:C=>C.fTot+C.spContate},
  {t:'dinc',nome:'Progetti',forma:'monete',dici:()=>'Incassato',val:C=>C.prog+C.ext},
  {t:'tas',nome:'Tasse',forma:'sole',dici:()=>'',val:null}];
const ARGT=Object.fromEntries(ARG.map(a=>[a.t,a]));
window.ARGOMENTI=ARGT;
const r2=v=>Math.round(v*100)/100;
const nomeMese=m=>MESI[m][0].toUpperCase()+MESI[m].slice(1);
const numero=v=>eur(Math.abs(v)).replace(/\s*€\s*$/,'');
// mese della stagione: in Tasse resta quello scelto prima di entrare (02)
let meseScena=+cur.slice(5)-1;

// ---------- la scena, costruita una volta ----------
box=document.createElement('div');box.id='scenaRie';box.className='scenarie';
box.innerHTML=`<div class="fissa" data-senza-cascata><div class="scelta" role="group" aria-label="Argomento"><i aria-hidden="true"></i>${ARG.map(a=>`<button type="button" data-arg="${a.t}" aria-pressed="false">${a.nome}</button>`).join('')}</div></div>
<div class="eroe" data-senza-cascata><canvas aria-hidden="true"></canvas>
 <div class="quando"><button type="button" class="ib" id="srPrima" aria-label="Periodo prima">‹</button><button type="button" class="qb" id="srQuando" aria-label=""><span id="srQTesto"></span></button><button type="button" class="ib" id="srDopo" aria-label="Periodo dopo">›</button></div>
 <div class="etich"><div class="dici" id="srDici"></div><span class="srOcchio"></span><button type="button" class="ib cambio" id="srCambio" aria-label=""><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h12l-3-3M17 17H5l3 3"/></svg></button></div>
 <div class="cifra" id="srCifraBox"><span id="srCifra">0</span><span>€</span></div>
 <div class="scarto" id="srScarto"></div>
</div>
<div class="sotto"><p class="frase" id="srFrase"></p><div class="righe" id="srRighe" hidden></div><div class="barre" id="srBarre" hidden></div></div>`;
// 60 (tela di Ste, T1 e S1): l'occhio esce dalla testata e va sulla riga dell'etichetta, prima di ⇄ (stesso pulsante, stesso id)
{const o=document.getElementById('occhio');if(o)box.querySelector('.srOcchio').append(o);}
// 60 (S5): in Tutto, sotto la scena, «Dove guardare» (i pulsantoni di sempre) e poi «Entrate e uscite» con le due barre
const eu=document.createElement('div');eu.className='srEU';eu.id='srEU';eu.hidden=true;eu.innerHTML='<h2>Entrate e uscite</h2><div class="barre" id="srBarreEU" hidden></div>';
const dg=document.createElement('h2');dg.className='srDove';dg.id='srDove';dg.textContent='Dove guardare';
const canvas=box.querySelector('canvas'),pill=box.querySelector('.scelta'),pi=pill.querySelector('i'),btn=[...pill.querySelectorAll('button')];
const A={};for(const a of ARG)for(let m=0;m<12;m++)A[a.forma+'-'+m]={forma:a.forma,...R.tinteMese(m)};
let scena=null,attuale=null;
const chiave=a=>a.forma+'-'+meseScena;
function posa(){const b=btn.find(x=>x.dataset.arg===attuale);if(!b||!b.offsetWidth)return;pi.style.width=b.offsetWidth+'px';pi.style.transform=`translateX(${b.offsetLeft-4}px)`;}
function tingi(){const x=R.tinteMese(meseScena);box.style.setProperty('--k',x.med);box.style.setProperty('--k2',x.tinte[1]);if(eu)eu.style.setProperty('--k2',x.tinte[1]);} // 60: anche le barre di «Entrate e uscite», fuori dalla scena

// ---------- valori ----------
function serie(a,y){return Array.from({length:12},(_,i)=>{try{return r2(a.val(contiMese(`${y}-${pad(i+1)}`)));}catch(e){return 0;}});}
function tasse(y){try{const S=stimaTasse(y);return S&&typeof S.saldo==='number'?S.saldo:0;}catch(e){return 0;}}

function aggiorna(da){
  const a=ARGT[tab];if(!a)return;const y=cur.slice(0,4),m=+cur.slice(5)-1,anno=rieMode==='anno'||a.t==='tas';
  if(a.t!=='tas')meseScena=m;
  const prima=attuale;attuale=a.t;
  btn.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.arg===a.t)));requestAnimationFrame(posa);
  if(!scena){scena=new R.Scena(canvas,A,chiave(a));}
  else if(scena.tipo!==chiave(a))scena.cambia(chiave(a),da);
  tingi();
  let v,S=null,dici,scarto='',liv;
  if(a.t==='tas'){v=tasse(y);dici=(v>0?'Da mettere da parte':v<0?'Probabile rimborso':'In pari')+' nel '+y;liv=.5;}
  else{S=serie(a,y);
    if(rieMode==='anno'){let C;try{C=contiAnno(y);}catch(e){C=null;}v=C?r2(a.val(C)):r2(S.reduce((p,c)=>p+c,0));const n=C&&C.mesi?C.mesi:12;
      scarto=n?'Media di '+eur(r2(v/n))+' al mese':'';liv=.8;}
    else{v=S[m];const ymP=m>0?`${y}-${pad(m)}`:`${+y-1}-12`;let CP=null;try{CP=contiMese(ymP);}catch(e){CP=null;}
      // revisione 02 (C2, C3): si confronta solo se il mese prima ha un movimento di questo argomento; uguale = «Come a novembre»
      if(CP&&mosso(a.t,CP)){const d=r2(v-r2(a.val(CP)));scarto=d===0?'Come a '+MESI[m>0?m-1:11]:(d>0?'+':'−')+'\u00a0'+eur(Math.abs(d)).replace(/\s/g,'\u00a0')+' rispetto a '+MESI[m>0?m-1:11];}
      const mx=Math.max(...S.map(x=>Math.max(0,x)));liv=mx>0?Math.max(0,v)/mx:0;}
    dici=a.dici(v)+(rieMode==='anno'?' nel '+y:'');}
  $('srQTesto').textContent=anno?'Anno '+y:nomeMese(m)+' '+y;
  $('srQuando').setAttribute('aria-label',a.t==='tas'?'Anno '+y:anno?`Anno ${y}, tocca per vedere un mese`:`${nomeMese(m)} ${y}, tocca per vedere tutto l’anno`);
  $('srQuando').disabled=a.t==='tas';
  $('srCambio').hidden=a.t==='tas';$('srCambio').setAttribute('aria-label',anno?'Vedi il mese':'Vedi tutto l’anno');
  $('srPrima').setAttribute('aria-label',anno?'Anno prima':'Mese prima');$('srDopo').setAttribute('aria-label',anno?'Anno dopo':'Mese dopo');
  $('srDici').textContent=dici;
  R.conta($('srCifra'),v,x=>numero(x));adattaPoi(numero(v));
  $('srCifraBox').classList.toggle('neg',a.t==='rie'&&v<0);
  $('srScarto').textContent=scarto;
  frase(a,v,y,m);
  scena.livello(liv);
  if(prima&&prima!==a.t&&!R.fermo.matches){const verso=ARG.findIndex(x=>x.t===a.t)>ARG.findIndex(x=>x.t===prima)?1:-1;
    for(const e of [$('srCifraBox'),$('srDici')])e.animate([{transform:`translateX(${verso*56}px)`,opacity:0},{transform:'none',opacity:1}],{duration:340,easing:'cubic-bezier(.22,1,.36,1)'});}
}
// il mese ha almeno un movimento di questo argomento? (revisione 02, C3)
function mosso(t,C){const l=typeof C.lav==='number'?C.lav:C.lav&&C.lav.v;
  return t==='rie'?!!(C.entrate||C.usciti):t==='dlav'?!!l:t==='dsp'?!!(C.fTot||C.spContate):!!(C.prog||C.ext);}
// frase-risultato (02 §4): le cifre in grassetto, mai a capo; una parte a zero non si scrive (revisione 02, C1)
const B=v=>`<b>${eur(Math.abs(v)).replace(/\s/g,'\u00a0')}</b>`;
function frase(a,v,y,m){const anno=rieMode==='anno',quando=a.t==='tas'?'Nel '+y:anno?'Nel '+y:'A '+MESI[m];let C=null;
  if(a.t!=='tas'){try{C=anno?contiAnno(y):contiMese(cur);}catch(e){C=null;}}
  let f='',barre=null;
  if(a.t==='rie'&&C){const e=C.entrate,u=C.usciti;
    f=!e&&!u?`${quando} non ci sono ancora entrate né uscite.`
      :`${quando} ${e?`sono entrati ${B(e)}`:'non ci sono ancora entrate'} e ${u?`sono usciti ${B(u)}`:'non ci sono ancora uscite'}.${e?` ${C.rimanenti<0?'Sei sotto di':'Restano'} ${B(C.rimanenti)}.`:''}`; // 57 (02): senza entrate il resto ripeterebbe le uscite
    barre=[['Entrate',e],['Uscite',u]];}
  else if(a.t==='dlav'&&C){const l=typeof C.lav==='number'?C.lav:C.lav.v;f=l?`${quando} lo stipendio netto è ${B(l)}.`:`${quando} non è ancora entrato uno stipendio.`;}
  else if(a.t==='dsp'&&C){const x=C.fTot,g=C.spContate;
    f=!x&&!g?`${quando} non ci sono ancora uscite.`:!x?`${quando} sono usciti ${B(g)} di spese giornaliere.`:!g?`${quando} sono usciti ${B(x)} di uscite fisse.`
      :`${quando} sono usciti ${B(x+g)}: ${B(x)} di uscite fisse e ${B(g)} di spese giornaliere.`;barre=[['Uscite fisse',C.fTot],['Spese giornaliere',C.spContate]];}
  else if(a.t==='dinc'&&C){const V=window.VALORI_RIE||{};const pr=C.prog,ex=C.ext;f=(!pr&&!ex?`${quando} non ci sono ancora entrate dai progetti.`:`${quando} sono entrati ${B(pr+ex)} ${!ex?'dai progetti':!pr?'dalle entrate extra':'dai progetti e dalle entrate extra'}.`)+(V.dinc?` Ancora da incassare: ${B(V.dinc)}.`:'');if(C.ext)barre=[['Progetti',C.prog],['Entrate extra',C.ext]];}
  else if(a.t==='tas')f=v>0?`${quando} metti da parte ${B(v)} per le tasse.`:v<0?`${quando} avrai probabilmente un rimborso di ${B(v)}.`:`${quando} sei in pari con le tasse.`;
  // 60 (S5): in Tutto niente frase né barre sotto la scena: le barre vanno in «Entrate e uscite», dopo i pulsantoni
  const tutto=a.t==='rie';if(tutto)f='';box.querySelector('.sotto').hidden=tutto;
  if($('srFrase')._h!==f){$('srFrase')._h=f;$('srFrase').innerHTML=f;} // uguale: non si tocca (la cascata in corso resta)
  if(tutto){barreIn($('srBarre'),null);barreIn($('srBarreEU'),barre);eu.hidden=$('srBarreEU').hidden;return;}
  barreIn($('srBarre'),barre);}
function barreIn(g,barre){if(!barre||!(barre[0][1]||barre[1][1])){g.hidden=true;g.innerHTML='';g._h='';return;}
  const mx=Math.max(...barre.map(b=>Math.abs(b[1])))||1;g.hidden=false;
  const h=barre.map(([n,x],i)=>`<div class="barra" style="--w:${(Math.abs(x)/mx).toFixed(3)};--n:${i}"><span class="n">${n}</span><span class="pista"><i data-senza-cascata class="${i?'grigia':''}"></i></span><b>${eur(x).replace(/\s/g,'\u00a0')}</b></div>`).join('');
  if(g._h===h)return;g._h=h;g.innerHTML=h;
  g.classList.remove('visto');if(R.fermo.matches)g.classList.add('visto');else vede.observe(g);}
// i grafici crescono una volta sola quando entrano nello schermo
const vede=new IntersectionObserver(E=>{for(const e of E)if(e.isIntersecting){e.target.classList.add('visto');vede.unobserve(e.target);}},{threshold:.3});
// 57 (Ste): la cifra non esce mai dai margini di 20 px. Si misura il valore finale alla grandezza piena e, se non ci sta,
// la si rimpicciolisce quanto basta; in più il riquadro taglia tutto quello che va oltre (anche i passaggi della corsa)
const cifraBox=box.querySelector('#srCifraBox'),cifraN=box.querySelector('#srCifra');let cifraPrima='';
// nessuna transizione sulla grandezza (anche quella da 1 ms di «riduci animazioni»): la misura deve leggere subito la grandezza piena
cifraN.style.setProperty('transition','none','important');
function adatta(testo){const largo=cifraBox.clientWidth-2;if(largo<=0)return;const k=testo+'|'+largo;if(k===cifraPrima)return;cifraPrima=k;
  cifraN.style.fontSize='';const t=cifraN.textContent;cifraN.textContent=testo;
  const sx=cifraBox.getBoundingClientRect().left,pieno=parseFloat(getComputedStyle(cifraN).fontSize),num=cifraN.getBoundingClientRect().width;
  const serve=Math.max(cifraBox.scrollWidth,cifraBox.lastElementChild.getBoundingClientRect().right-sx);cifraN.textContent=t;
  // solo il numero si rimpicciolisce (il € resta di 26 px): gli si toglie lo spazio che manca, più 2 px di aria per i bordi dei caratteri
  if(serve>largo)cifraN.style.fontSize=Math.max(10,Math.floor(pieno*(num-(serve-largo))/num))+'px';}
// la misura legge il disegno: si fa nel fotogramma dopo (prima che si veda), non in mezzo a render(), che altrimenti
// dovrebbe calcolare la pagina a metà (più lento, e le transizioni partirebbero da uno stato intermedio)
let adattaGiro=0,adattaTesto='';function adattaPoi(t){adattaTesto=t;if(!adattaGiro)adattaGiro=requestAnimationFrame(()=>{adattaGiro=0;adatta(adattaTesto);});}
const rifai=()=>{cifraPrima='';const v=+cifraN.dataset.v;if(isFinite(v))adatta(numero(v));};addEventListener('resize',rifai);try{document.fonts.ready.then(rifai);}catch(e){}

// ---------- dove sta la scena ----------
function posta(){const a=ARGT[tab],sec=a&&$('v-'+tab);
  document.querySelectorAll('.conScena').forEach(s=>{if(s!==sec)s.classList.remove('conScena');});
  if(!sec)return false;sec.classList.add('conScena');if(box.parentElement!==sec||sec.firstElementChild!==box)sec.prepend(box);
  const gr=$('rieGriglia');if(gr){if(dg.nextElementSibling!==gr)gr.before(dg);if(gr.nextElementSibling!==eu)gr.after(eu);}
  // con la P.IVA le fatture stanno in fondo a Progetti (02)
  const fb=$('fatBody'),fv=$('faVai');if(fb){const piva=fv&&!fv.hidden;const posto=tab==='dinc'&&piva?$('v-dinc'):$('v-fat');if(posto&&fb.parentElement!==posto)posto.append(fb);}
  return true;}
const _render=render;
// prima di disegnare la pagina: la scena è già al suo posto e aggiornata quando parte la cascata (animazioni.js); dopo: le fatture (P.IVA)
// dopo: di nuovo, perché «Ancora da incassare» (VALORI_RIE) e le righe delle tasse (#tasBox) sono di questo disegno; aggiorna() ripetuto non rifà animazioni
render=function(){try{if(posta())aggiorna();}catch(e){console.warn('Soldirini:',e);}const r=_render.apply(this,arguments);try{if(posta()){aggiorna();righeTasse();}}catch(e){console.warn('Soldirini:',e);}return r;};
// revisione 02 (C4): in Tasse niente riquadro scuro sotto la scena; le sue righe (percentuale, acconto, INPS) diventano righe normali sotto la frase
function righeTasse(){const g=$('srRighe');if(tab!=='tas'){g.hidden=true;g.innerHTML='';return;}
  const L=[...document.querySelectorAll('#tasBox small:not(.tit)')].filter(x=>x.textContent.trim());
  g.innerHTML=L.map(x=>`<p class="srRiga">${x.innerHTML}</p>`).join('');g.hidden=!L.length;}

// ---------- cambio di argomento: pillola e dito, senza voci nuove nella cronologia (02) ----------
function vaiArg(t,da){if(t===tab||!ARGT[t])return;
  const eroe=box.querySelector('.eroe'),sopra=eroe.getBoundingClientRect().bottom<=box.querySelector('.fissa').offsetHeight+60;
  const sub=history.state&&history.state.sub;
  if(t==='rie'&&sub){history.back();return;} // si era arrivati da Tutto: Indietro e Tutto fanno la stessa cosa
  if(sub)history.replaceState(Object.assign({},history.state,{sub:t}),'');
  tab=t;chiudiSheets();render();
  // la parte sotto resta all'altezza dove era: se si guardava sotto la scena si resta lì
  if(sopra){const y=box.offsetTop+eroe.offsetTop+eroe.offsetHeight-box.querySelector('.fissa').offsetHeight;scrollTo({top:Math.max(0,y-56),behavior:'instant'});}
  else scrollTo({top:0,behavior:'instant'});
  void da;}
pill.addEventListener('click',e=>{const b=e.target.closest('button[data-arg]');if(b)vaiArg(b.dataset.arg);});
// frecce sinistra/destra tra le voci della pillola
pill.addEventListener('keydown',e=>{if(!/^Arrow(Left|Right)$/.test(e.key))return;const i=ARG.findIndex(a=>a.t===tab),n=ARG[i+(e.key==='ArrowRight'?1:-1)];if(!n)return;e.preventDefault();vaiArg(n.t);requestAnimationFrame(()=>btn.find(b=>b.dataset.arg===n.t)?.focus());});

// ---------- periodo ----------
$('srPrima').onclick=()=>shift(tab==='tas'||rieMode==='anno'?-12:-1);
$('srDopo').onclick=()=>shift(tab==='tas'||rieMode==='anno'?12:1);
$('srQuando').onclick=()=>{if(tab==='tas')return;rieMode=rieMode==='anno'?'mese':'anno';render();};
$('srCambio').onclick=$('srQuando').onclick; // 60 (S2): ⇄ sulla riga dell'etichetta, al bordo destro
// ---------- dito a destra e sinistra: oltre 80 px, o 30 px se veloce; il contenuto segue al 45% ----------
(()=>{let x0=null,y0=0,t0=0,dx=0,on=false,sec=null;const corpi=()=>sec?[$('srCifraBox'),$('srDici'),$('srScarto'),...[...sec.children].filter(e=>e!==box&&!e.hidden)]:[];
  const vicino=d=>{const i=ARG.findIndex(a=>a.t===tab);return ARG[i+(d<0?1:-1)];};
  const sp=v=>{for(const e of corpi())e.style.transform=v?`translateX(${v}px)`:'';};
  document.addEventListener('touchstart',e=>{on=false;dx=0;sec=ARGT[tab]?$('v-'+tab):null;
    x0=sec&&e.touches.length===1&&sec.contains(e.target)&&!e.target.closest('.fissa,input,textarea,select,.modal,details.fold[open],[data-noswipe]')?e.touches[0].clientX:null;y0=e.touches[0].clientY;t0=e.timeStamp;},{passive:true});
  document.addEventListener('touchmove',e=>{if(x0==null)return;const d=e.touches[0].clientX-x0,y=e.touches[0].clientY-y0;
    if(!on){if(Math.abs(y)>10&&Math.abs(y)>Math.abs(d)){x0=null;return;}if(Math.abs(d)<14||Math.abs(d)<Math.abs(y)*1.4)return;on=true;}
    if(e.cancelable)e.preventDefault();dx=d;sp(d*(vicino(d)?.45:.12));},{passive:false});
  const fine=e=>{x0=null;if(!on)return;on=false;const t=vicino(dx),da=dx*(t?.45:.12),el=corpi();sp(0);
    if(e.type==='touchend'&&t&&(Math.abs(dx)>80||Math.abs(dx)>30&&Math.abs(dx)/(e.timeStamp-t0)>.45))vaiArg(t.t);
    else if(!R.fermo.matches)for(const x of el)x.animate([{transform:`translateX(${da}px)`},{transform:'none'}],{duration:360,easing:'cubic-bezier(.22,1,.36,1)'});};
  document.addEventListener('touchend',fine);document.addEventListener('touchcancel',fine);})();

// scorrendo, la pillola prende il colore della stagione
addEventListener('scroll',()=>{box.querySelector('.fissa').classList.toggle('su',box.isConnected&&box.querySelector('.eroe').getBoundingClientRect().top<56);},{passive:true});
addEventListener('resize',()=>requestAnimationFrame(posa));
window.ScenaArg={aggiorna,vaiArg,box};
if(ARGT[tab]){posta();aggiorna();}
})();
