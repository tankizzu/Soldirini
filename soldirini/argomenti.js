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
  {t:'dsp',nome:'Spese',forma:'fiamme',dici:()=>'Spese',val:C=>C.fTot+C.spContate+C.imu},
  {t:'dinc',nome:'Progetti',forma:'monete',dici:()=>'Entrati',val:C=>C.prog+C.ext},
  {t:'tas',nome:'Tasse',forma:'sole',dici:()=>'',val:null}];
const ARGT=Object.fromEntries(ARG.map(a=>[a.t,a]));
// 61 (tela 9-11, 02 21/12): Pensione, Risparmi ed Extra hanno la scena anche loro, senza pillole e senza forme.
// La Pensione solo per chi è in pensione (gli altri vedono la pagina di sempre).
const pv=x=>typeof x==='number'?x:x&&x.v||0;
const INT=[
  {t:'pen',nome:'Pensione',forma:'nessuna',c:'#7fd0ad',dici:()=>'Pensione',val:C=>pv(C.pen),se:()=>!!(window.LavoriCalc&&LavoriCalc.profilo(D()))},
  {t:'ris',nome:'Risparmi',forma:'nessuna',c:'#a9d86c',dici:v=>v<0?'Presi dai risparmi':'Risparmi',val:C=>C.ris||0},
  {t:'ext',nome:'Extra',forma:'nessuna',c:'#f3a5c8',dici:()=>'Extra',val:C=>C.ext||0},
  // 75 (voce 6): Casa, con l'affitto entrato (senza affitto, l'IMU del periodo); il resto della pagina è in casa.js
  {t:'cas',nome:'Casa',forma:'nessuna',c:'#dcbf95',dici:()=>conAffitto()?'Affitto entrato':'IMU',val:C=>conAffitto()?C.aff:C.imu}];
function conAffitto(){return !!window.Casa&&(!Casa.vive().length||Casa.vive().some(c=>c.affitto&&(c.affitto.on||(c.affitto.canoni||[]).length)));}
for(const i of INT)ARGT[i.t]=i;
const interna=t=>INT.some(i=>i.t===t);
// l'argomento della pagina aperta, se ha la scena
const argDi=t=>{const a=ARGT[t];return a&&(!a.se||a.se())?a:null;};
R.FORME.nessuna=R.FORME.nessuna||(()=>{});
if(!SUB.ext)SUB.ext='rie';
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
<div class="sotto"><p class="frase" id="srFrase"></p><div class="srBlocchi" id="srBlocchi"></div><div class="righe" id="srRighe" hidden></div><div class="barre" id="srBarre" hidden></div></div>`;
// 60 (tela di Ste, T1 e S1): l'occhio esce dalla testata e va sulla riga dell'etichetta, prima di ⇄ (stesso pulsante, stesso id)
{const o=document.getElementById('occhio');if(o)box.querySelector('.srOcchio').append(o);}
// 60 (S5): in Tutto, sotto la scena, «Dove guardare» (i pulsantoni di sempre) e poi «Entrate e uscite» con le due barre
const eu=document.createElement('div');eu.className='srEU';eu.id='srEU';eu.hidden=true;eu.innerHTML='<h2>Entrate e uscite</h2><div class="barre" id="srBarreEU" hidden></div>';
const dg=document.createElement('h2');dg.className='srDove';dg.id='srDove';dg.textContent='Dove guardare';
const canvas=box.querySelector('canvas'),pill=box.querySelector('.scelta'),pi=pill.querySelector('i'),btn=[...pill.querySelectorAll('button')];
// 62 (R9): le tinte si leggono a ogni disegno, così seguono il tema (chiaro o scuro ×0,8) anche se cambia con l'app aperta
const A={};for(const a of [...ARG,...INT])for(let m=0;m<12;m++){const k=a.forma+'-'+m;A[k]={forma:a.forma};for(const p of ['tinte','grad','gA','gB','med'])Object.defineProperty(A[k],p,{enumerable:true,get:()=>R.tinteMese(m)[p]});}
let scena=null,attuale=null;
const chiave=a=>a.forma+'-'+meseScena;
function posa(){const b=btn.find(x=>x.dataset.arg===attuale);if(!b||!b.offsetWidth)return;pi.style.width=b.offsetWidth+'px';pi.style.transform=`translateX(${b.offsetLeft-4}px)`;}
function tingi(){const x=R.tinteMese(meseScena);box.style.setProperty('--k',x.med);box.style.setProperty('--k2',x.tinte[1]);if(eu)eu.style.setProperty('--k2',x.tinte[1]);} // 60: anche le barre di «Entrate e uscite», fuori dalla scena

// ---------- valori ----------
function serie(a,y){return Array.from({length:12},(_,i)=>{try{return r2(a.val(contiMese(`${y}-${pad(i+1)}`)));}catch(e){return 0;}});}
// 67 (punto 1): la scena dice il totale unico da mettere da parte (o il rimborso, in negativo)
function tasse(y){try{const S=stimaTasse(y),D=S&&S.daParte;return D?(D.tot>0?D.tot:-D.rimborso):0;}catch(e){return 0;}}

function aggiorna(da){
  const a=argDi(tab);if(!a)return;box.classList.toggle('interna',interna(a.t));const y=cur.slice(0,4),m=+cur.slice(5)-1,anno=rieMode==='anno'||a.t==='tas';
  if(a.t!=='tas')meseScena=m;
  const prima=attuale;attuale=a.t;
  btn.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.arg===a.t)));requestAnimationFrame(posa);
  if(!scena){scena=new R.Scena(canvas,A,chiave(a));}
  else if(scena.tipo!==chiave(a))scena.cambia(chiave(a),da);
  tingi();
  let v,S=null,dici,scarto='',liv;
  if(a.t==='tas'){v=tasse(y);dici=(v>0||(window.vendSolo&&vendSolo(y))?'Da mettere da parte':v<0?'Probabile rimborso':'In pari')+' nel '+y;liv=.5;} // 81: solo provvigioni (02 §3)
  else{S=serie(a,y);
    if(rieMode==='anno'){let C;try{C=contiAnno(y);}catch(e){C=null;}v=C?r2(a.val(C)):r2(S.reduce((p,c)=>p+c,0));const n=C&&C.mesi?C.mesi:12;
      scarto=n?'Media di '+eur(r2(v/n))+' al mese':'';liv=.8;}
    else{v=S[m];const ymP=m>0?`${y}-${pad(m)}`:`${+y-1}-12`;let CP=null;try{CP=contiMese(ymP);}catch(e){CP=null;}
      // revisione 02 (C2, C3): si confronta solo se il mese prima ha un movimento di questo argomento; uguale = «Come a novembre»
      if(CP&&mosso(a.t,CP)){const d=r2(v-r2(a.val(CP)));scarto=d===0?'Come a '+MESI[m>0?m-1:11]:(d>0?'+':'−')+'\u00a0'+eur(Math.abs(d)).replace(/\s/g,'\u00a0')+' rispetto a '+MESI[m>0?m-1:11];}
      // 61 (tela 10-11, revisione 02 C2): Risparmi ed Extra «Nel 2026: …» sotto la cifra
      if(a.t==='ris'||a.t==='ext'||a.t==='cas')scarto='Nel '+y+': '+eur(r2(S.reduce((p,c)=>p+c,0))).replace(/\s/g,'\u00a0');
      const mx=Math.max(...S.map(x=>Math.max(0,x)));liv=mx>0?Math.max(0,v)/mx:0;}
    dici=a.dici(v)+(rieMode==='anno'?' nel '+y:'');}
  $('srQTesto').textContent=a.t==='tas'?y:anno?'Anno '+y:nomeMese(m)+' '+y;$('srQuando').classList.toggle('soloAnno',a.t==='tas'); // 61 (T1): in Tasse solo «2026»
  if(a.t==='tas')scarto=window.vendSolo&&vendSolo(y)?VEND_T.gia:'Stima sui soldi entrati nel '+y;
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
  return t==='rie'?!!(C.entrate||C.usciti):t==='dlav'?!!l:t==='dsp'?!!(C.fTot||C.spContate||C.imu):t==='cas'?!!C.aff:t==='pen'?!!pv(C.pen):t==='ris'?!!C.ris:t==='ext'?!!C.ext:!!(C.prog||C.ext);}
// frase-risultato (02 §4): le cifre in grassetto, mai a capo; una parte a zero non si scrive (revisione 02, C1)
const B=v=>`<b>${eur(Math.abs(v)).replace(/\s/g,'\u00a0')}</b>`;
function frase(a,v,y,m){const anno=rieMode==='anno',quando=a.t==='tas'?'Nel '+y:anno?'Nel '+y:'A '+MESI[m];let C=null;
  if(a.t!=='tas'){try{C=anno?contiAnno(y):contiMese(cur);}catch(e){C=null;}}
  let f='',barre=null;
  if(a.t==='rie'&&C){const e=C.entrate,u=C.usciti;
    f=!e&&!u?`${quando} non ci sono ancora entrate né uscite.`
      :`${quando} ${e?`sono entrati ${B(e)}`:'non ci sono ancora entrate'} e ${u?`sono usciti ${B(u)}`:'non ci sono ancora uscite'}.${e?` ${C.rimanenti<0?'Sei sotto di':'Restano'} ${B(C.rimanenti)}.`:''}`; // 57 (02): senza entrate il resto ripeterebbe le uscite
    barre=[['Entrati',e],['Usciti',u]];} // 68 (02): «Entrate» non è più il nome di un totale
  else if(a.t==='dlav'&&C){const l=typeof C.lav==='number'?C.lav:C.lav.v;f=l?`${quando} lo stipendio netto è ${B(l)}.`:`${quando} non è ancora entrato uno stipendio.`;}
  else if(a.t==='dsp'&&C){const x=C.fTot,g=C.spContate,i=C.imu;
    f=i?`${quando} sono usciti ${B(x+g+i)}: ${[x&&`${B(x)} di uscite fisse`,g&&`${B(g)} di spese giornaliere`,`${B(i)} di IMU`].filter(Boolean).join(', ')}.`:!x&&!g?`${quando} non ci sono ancora uscite.`:!x?`${quando} sono usciti ${B(g)} di spese giornaliere.`:!g?`${quando} sono usciti ${B(x)} di uscite fisse.`
      :`${quando} sono usciti ${B(x+g)}: ${B(x)} di uscite fisse e ${B(g)} di spese giornaliere.`;barre=[['Uscite fisse',C.fTot],['Spese giornaliere',C.spContate]];}
  else if(a.t==='dinc'&&C){const V=window.VALORI_RIE||{};const pr=C.prog,ex=C.ext;f=(!pr&&!ex?`${quando} non ci sono ancora entrate dai progetti.`:`${quando} sono entrati ${B(pr+ex)} ${!ex?'dai progetti':!pr?'dalle entrate extra':'dai progetti e dalle entrate extra'}.`)+(V.dinc?` In arrivo: ${B(V.dinc)}.`:'');if(C.ext)barre=[['Progetti',C.prog],['Entrate extra',C.ext]];}
  else if(a.t==='cas'&&C)f=!conAffitto()?(C.imu?`${quando} l’IMU è ${B(C.imu)}.`:`${quando} non c’è IMU da pagare.`):C.aff?`${quando} è entrato l’affitto: ${B(C.aff)}.`:`${quando} non è ancora entrato l’affitto.`;
  else if(a.t==='tas')f=v>0?`${quando} metti da parte ${B(v)} per le tasse.`:v<0?`${quando} avrai probabilmente un rimborso di ${B(v)}.`:`${quando} sei in pari con le tasse.`;
  // 60 (S5): in Tutto niente frase né barre sotto la scena: le barre vanno in «Entrate e uscite», dopo i pulsantoni
  const tutto=a.t==='rie';if(tutto)f='';box.querySelector('.sotto').hidden=tutto;
  // 61 (tela P1, L1-L3, T2, «Per progetto»): righe con icona e barre sfumate; la frase resta solo per il lettore di schermo
  if(!tutto){const bl=blocchi(a,C,y,m);const g=$('srBlocchi');if(g._h!==bl){g._h=bl;g.innerHTML=bl;g.querySelectorAll('.barre').forEach(x=>{if(R.fermo.matches)x.classList.add('visto');else vede.observe(x);});}
    $('srFrase').classList.toggle('vh',!!bl);if(bl)barre=null;}
  if($('srFrase')._h!==f){$('srFrase')._h=f;$('srFrase').innerHTML=f;} // uguale: non si tocca (la cascata in corso resta)
  if(tutto){barreIn($('srBarre'),null);barreIn($('srBarreEU'),barre);eu.hidden=$('srBarreEU').hidden;return;}
  barreIn($('srBarre'),barre);}
// ---------- 61 · blocchi sotto la scena (tela di Ste, consegne/02-tela-scena-modifiche-2026-12-21.md §4, §7b, §7c) ----------
// Solo aspetto: le cifre vengono dalle funzioni che le pagine usano già (contiMese/contiAnno, datiMese/nettoMese, dovuti, soglieAnno, stimaTasse).
const IC={
  fissi:'<rect class="f" x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M15 14.2a3 3 0 1 1-1-2.2M14.2 10.6l-.2 1.6 1.6.2"/>',
  giorn:'<path class="f" d="M5 8h14l-1 12H6z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/>',
  imu:'<path class="f" d="M4 11.2 12 4.5l8 6.7V20H4z"/><path d="M2.5 12.5 12 4.5l9.5 8M10 20v-5.5h4V20"/>',
  ore:'<circle class="f" cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  busta:'<path class="f" d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 15.5h6"/>',
  cal:'<rect class="f" x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'};
const ico=(k,c)=>`<span class="srTondo" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" focusable="false" style="--f:${c}">${IC[k]}</svg></span>`;
const E=v=>eur(v).replace(/\s/g,'\u00a0');
// righe: [icona, colore, nome, valore, muto]
// 62 (N1): con vai la riga si tocca e porta alla sua sezione (data-srsez)
const righe=L=>`<div class="srBlocco srIco">${L.map(([k,c,n,v,mu,vai])=>vai?`<button type="button" class="srR srVai" data-srsez="${vai}"${vai==='fx'?' aria-expanded="false"':''}>${ico(k,c)}<span class="n">${n}</span><b class="${mu?'mu':''}">${v}</b></button>`:`<div class="srR">${ico(k,c)}<span class="n">${n}</span><b class="${mu?'mu':''}">${v}</b></div>`).join('')}</div>`;
// barre: [nome, valore, colore]; la più lunga arriva dove c'è ancora posto per la cifra
const barre2=(tit,L,cls='')=>{const mx=Math.max(...L.map(b=>Math.abs(b[1])))||1;
  return `<div class="srBlocco ${cls}">${tit?`<h2>${tit}</h2>`:''}<div class="barre sfum">${L.map(([n,x,c],i)=>`<div class="barra" style="--w:${(Math.abs(x)/mx).toFixed(3)};--n:${i};--c:${c}"><span class="pista"><i data-senza-cascata${x?'':' data-zero'}></i><span class="n">${esc(n)}</span></span><b>${E(x)}</b></div>`).join('')}</div></div>`;};
const nomeM=m=>MESI[m];
function blocchi(a,C,y,m){const anno=rieMode==='anno';
  if(a.t==='dsp'&&C)return righe([['fissi','var(--k2)','Uscite fisse',E(C.fTot),false,'fx'],['giorn','#f6a47c','Spese giornaliere',E(C.spContate),false,'giorn'],...(C.imu?[['imu','#dcbf95','IMU',E(C.imu),false,'imu']]:[])]);
  if(a.t==='dlav')return lavoro(y,m,anno,C);
  if(a.t==='dinc'&&C)return progetti(C,y,anno);
  if(a.t==='tas')return tasseB(y);
  if(interna(a.t))return internaB(a,C,y,m,anno);
  return '';}
// Pensione, Risparmi ed Extra (tela 9-11): due righe, poi i tre mesi fino a quello aperto (nella vista Anno niente barre)
const gm=d=>{const x=parseYmd(d);return x&&!isNaN(x)?`${x.getDate()} ${MESI[x.getMonth()]}`:'';};
const IC2={salv:'<path d="M4 12.5C4 8.9 7.6 6.5 12 6.5c1.6 0 3 .3 4.2.9L19 6v3.2c.9.9 1.5 2 1.7 3.3H22v3h-1.7c-.6 1.3-1.6 2.3-3 3V21h-3v-1.6c-.7.1-1.5.1-2.3.1s-1.6 0-2.3-.1V21h-3v-2.4C5.2 17.3 4 15.2 4 12.5z"/><circle cx="16.5" cy="11" r=".7" fill="currentColor"/>',
  piu:'<path d="M12 5v14M5 12h14"/>'};Object.assign(IC,IC2);
function internaB(a,C,y,m,anno){const nel=anno?'Nell’anno':'Nel mese',ym=cur;let R1=[],bar='',dopo='';
  if(a.t==='ris'){const L=Object.entries(D().risparmi||{}).filter(([k,r])=>k.startsWith('mv:')&&r&&!r.deleted&&typeof r.data==='string'&&r.data.startsWith(anno?y:ym)&&(leggiNumero(r.importo)||0)>0).map(([,r])=>r.data).sort();
    const u=L[L.length-1];R1=[['salv','transparent',nel,'si tolgono',true],['cal',a.c,'Messi da parte il',u?gm(u):'—',!u]];
    dopo=`<div class="srBlocco"><button type="button" class="srConf" data-srvai="rsMv">Metti da parte</button></div>`;}
  if(a.t==='ext'){const L=Object.values(D().entrateExtra||{}).filter(e=>e&&!e.deleted&&typeof e.data==='string'&&(()=>{try{return EntrateCalc.meseContoDi(e.data,e.meseConto).startsWith(anno?y:ym);}catch(x){return false;}})()).map(e=>e.data).sort();
    const u=L[L.length-1];R1=[['piu','transparent',nel,'si sommano',true],['cal',a.c,'Ultimo arrivato il',u?gm(u):'—',!u]];}
  if(a.t==='pen'){let c=null;try{c=anno?null:LavoriCalc.cedDi(D(),ym);}catch(x){c=null;}const N=v=>leggiNumero(v,true);
    const ced=c?(c.file||c.lettura?'dalla foto':'scritto a mano'):'non ancora',pag=c&&c.dataAccredito?gm(c.dataAccredito):'';
    R1=[['busta',a.c,'Cedolino',ced,true],['cal',a.c,'Pagata il',pag||'—',!pag]];
    if(c){const lo=N(c.lordoPagamento)??N(c.pensioneLorda),ne=N(c.netto);if(lo>0&&ne>0&&ne<=lo)bar=barre2('',[['Lordo',lo,'var(--ink)'],['Trattenute',r2(lo-ne),'#adc8de'],['Netto',ne,a.c]]);}}
  if(!bar&&!anno&&a.t!=='pen'){const M=[2,1,0].map(k=>{const d=new Date(+y,m-k,1);return [d.getFullYear()+'-'+pad(d.getMonth()+1),d.getMonth()];});
    const L=M.map(([x,mm])=>{let v=0;try{v=r2(a.val(contiMese(x)));}catch(e){v=0;}return [nomeMese(mm),v,a.c];});if(L.some(b=>b[1]))bar=barre2('',L);}
  return righe(R1)+bar+dopo;}
// Lavoro (L1-L3): ore, busta, lordo-trattenute-netto e turni; ogni lavoro col suo mese dello stipendio (D-253), come le schede
function lavoro(y,m,anno,C){const L=window.lavori?lavori():[];const LC=window.LavoriCalc,cx=window.ctxLavori&&ctxLavori();if(!L.length||!LC||!cx)return '';
  const datiMese=(l,ym)=>LC.datiMese(cx,l,ym),nettoMese=(l,ym)=>LC.nettoMese(cx,l,ym),bn=v=>leggiNumero(v,true);
  let ore=0,lordo=0,netto=0,conB=0,tot=0,lordoOk=true;
  for(const l of L){const mesi=anno?Array.from({length:12},(_,i)=>`${y}-${pad(i+1)}`):[window.Entrate?Entrate.meseLavoroIn(l,cur):cur];
    for(const ym of mesi){let dm;try{dm=datiMese(l,ym);}catch(e){continue;}const n=nettoMese(l,ym);
      ore+=(dm.M&&dm.M.T&&dm.M.T.lav)||0;if(!n.v&&!dm.busta&&!((dm.M&&dm.M.T&&dm.M.T.lav)))continue;tot++;if(dm.busta)conB++;
      // 67 (prova di Ste, punto 3): il lordo stimato del mese comprende 13ª e 14ª (e il TFR in busta), come il netto: prima
      // l'annuo era 12 × il lordo del mese, e le «trattenute» venivano 168 € invece di 3.168 €
      const bl=dm.busta?bn(dm.busta.lordo):null,lo=bl!=null?bl:dm.S&&dm.S.lordo!=null?r2(dm.S.lordo+(dm.S.mensilita||[]).reduce((a,x)=>a+(+x.lordo||0),0)+(dm.S.tfr&&+dm.S.tfr.lordo||0)):dm.M?dm.M.lordo:null;
      if(lo==null)lordoOk=false;else lordo+=lo;netto+=n.v||0;}}
  lordo=r2(lordo);netto=r2(netto);
  const bu=!tot?'non ancora':conB===tot?(tot===1?'arrivata':(anno?conB+' arrivate':'arrivate')):conB?`${conB} su ${tot}`:'non ancora';
  let h=righe([['ore','#e6e0ef','Ore lavorate',nf(r2(ore),ore%1?2:0)],['busta','#e6e0ef',anno?'Buste paga':'Busta paga',bu,conB<tot||!tot]]);
  // revisione 02 (C1): «Netto» solo se è la stessa cifra della scena (buste di tutti i mesi); altrimenti le barre dicono che sono stime
  const st=!(tot&&conB===tot&&C&&Math.abs(pv(C.lav)-netto)<.005);
  if(lordoOk&&lordo>0&&netto>0&&netto<=lordo)h+=barre2('',[[st?'Lordo stimato':'Lordo',lordo,'var(--ink)'],['Trattenute',r2(lordo-netto),'#adc8de'],[st?'Netto stimato':'Netto',netto,'#b7a2e6']]);
  if(!anno)h+=turni(L,m);
  return h;}
// «Turni di …» (L3): solo i lavori a turni, chiusi di base con il riassunto; aprendo, un tipo per riga con l'emoji del Calendario
function turni(L,m){const T=L.filter(l=>l.modo==='turni');const C=window.StipCalc;if(!C)return '';
  return T.map(l=>{const tt=LavoriCalc.turniDi(D(),l.id).filter(t=>t.tipo&&t.data&&t.data.startsWith(cur));if(!tt.length)return '';
    const per={};for(const t of tt)(per[t.tipo]||(per[t.tipo]=[])).push(t);
    let nT=0,nO=0;const rr=Object.entries(per).map(([id,x])=>{const tp=(l.tipi||[]).find(z=>z.id===id)||{nome:id};let o=0;try{o=C.calcolaMese(l,x,cur).T.lav||0;}catch(e){o=0;}
      const lav=(tp.cat||'lavoro')==='lavoro';if(lav){nT+=x.length;nO+=o;}
      return `<div class="srT"><span class="srTondo emo" aria-hidden="true">${esc(tp.icona||tp.sigla||'•')}</span><span class="tx"><b>${esc(tp.nome||id)}</b><small>${lav?`${x.length} ${x.length===1?'turno':'turni'} · ${nf(r2(o),o%1?2:0)} ore`:`${x.length} ${x.length===1?'giorno':'giorni'}`}</small></span></div>`;}).join('');
    const tit=`Turni di ${nomeM(m)}${T.length>1?' · '+esc(l.nome||'Lavoro'):''}`;
    return `<div class="srBlocco srTurni"><details data-noswipe><summary><span class="tt"><h2>${tit}</h2><small>${nT} ${nT===1?'turno':'turni'} · ${nf(r2(nO),nO%1?2:0)} ore</small></span><svg class="fr" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></summary><div class="srTL">${rr}</div><button type="button" class="srConf" data-lavvai="${esc(l.id)}">Confronta con la busta paga</button></details></div>`;}).join('');}
// Progetti: una barra per progetto con quello che è entrato nel periodo (la stessa somma di contiMese: pagamenti segnati di dovuti())
function progetti(C,y,anno){const per={};const P=anno?y:cur;
  try{for(const d of (window.dovuti?dovuti():[])){const e=EntrateCalc.leggiPag(d.pag,today());if(!e||!e.mese||!e.mese.startsWith(P))continue;
    const k=d.p.id,x=per[k]||(per[k]={n:d.p.nome||'Progetto',v:0});x.v=r2(x.v+(e.importo!=null?e.importo:d.imp));}}catch(e){return '';}
  const L=Object.values(per).filter(x=>x.v).sort((a,b)=>b.v-a.v).map(x=>[x.n,x.v,'#7fc4ec']);
  if(C.ext)L.push(['Entrate extra',C.ext,'#f3a5c8']);
  return L.length?barre2('Per progetto',L):'';}
// Tasse (T2): le soglie dei compensi che ci sono, poi le prossime scadenze
function tasseB(y){let h='';
  try{const NOMI={occ5:'occasionali',sport15:'sportivi',sport5:'sportivi (INPS)'};
    for(const s of soglieAnno(y).filter(s=>(s.usato||s.arrivo)&&s.limite)){const oltre=s.usato>s.limite;
      if(s.id==='vend'){const b=barre2('Soglia della vendita a domicilio',[['Entrati',s.usato,'#ec8f86'],oltre?['Oltre',r2(s.usato-s.limite),'#ec8f86']:['Ancora',r2(s.limite-s.usato),'#ec8f86']],'srSoglia srVend'),av=window.vendAvviso?vendAvviso(y):''; // 81 (02 §4-§5)
        h+=b.slice(0,-6)+`<p class="muted sm" style="margin:8px 0 0">${esc(VEND_T.nota())}</p>${av?`<div class="note pvavv" id="vendAvv" style="margin-top:10px">${esc(av)}</div>`:''}</div>`;continue;}
      h+=barre2(`Soglia dei ${eur(s.limite).replace(/,00\s*€$/,'\u00a0€')} ${NOMI[s.id]||''}`.trim(),[['Entrati',s.usato,'#ec8f86'],oltre?['Oltre',r2(s.usato-s.limite),'#ec8f86']:['Ancora',r2(s.limite-s.usato),'#ec8f86']],'srSoglia');}}catch(e){/* niente soglie */}
  // voce 5: al posto degli acconti dell'anno dopo, la lista «Prossime scadenze» (scadenze.js), da oggi in poi
  try{if(window.Scadenze)h+=Scadenze.blocco();}catch(e){/* niente scadenze */}
  return h;}
// 62 (N1, scelta di Ste del 21/12): «Uscite fisse» apre la sua sezione (la riga doppia sotto è tolta), «Spese giornaliere» scorre all'elenco
document.addEventListener('click',e=>{const b=e.target.closest('[data-srsez]');if(!b)return;const dove=R.fermo.matches?'instant':'smooth';
  if(b.dataset.srsez==='fx'){const d=document.querySelector('#rieFix details');if(!d){$('rieFixVuoto')?.scrollIntoView({behavior:dove,block:'center'});return;}d.open=!d.open;b.setAttribute('aria-expanded',String(d.open));if(d.open)d.scrollIntoView({behavior:dove,block:'start'});}
  else if(b.dataset.srsez==='imu')vaiA('cas');
  else document.getElementById('spGiorn')?.scrollIntoView({behavior:dove,block:'start'});});
document.addEventListener('click',e=>{const b=e.target.closest('[data-srvai]');if(b){const x=$(b.dataset.srvai);if(x)x.click();}});
document.addEventListener('click',e=>{if(!e.target.closest('#extNuovo')||typeof openEv!=='function')return;openEv([today().startsWith(cur)?today():cur+'-01']);
  requestAnimationFrame(()=>{const q=document.querySelector('#evCosa [data-cosa="secExtra"]');if(q&&q.getAttribute('aria-pressed')!=='true')q.click();});});
// «Confronta con la busta paga»: apre la scheda del lavoro, dove busta e stima sono una accanto all'altra (02, 21/12)
document.addEventListener('click',e=>{const b=e.target.closest('[data-lavvai]');if(!b)return;const c=document.querySelector(`#rieLav [data-lavcard="${CSS.escape(b.dataset.lavvai)}"]`);if(!c)return;
  for(let x=c;x;x=x.parentElement)if(x.tagName==='DETAILS')x.open=true;c.scrollIntoView({behavior:R.fermo.matches?'instant':'smooth',block:'start'});});
function barreIn(g,barre){if(!barre||!(barre[0][1]||barre[1][1])){g.hidden=true;g.innerHTML='';g._h='';return;}
  const mx=Math.max(...barre.map(b=>Math.abs(b[1])))||1;g.hidden=false;
  // 61 (L4): in «Entrate e uscite» le barre della tela, sfumate dal fondo: Entrate nero, Uscite azzurro
  const h=g.id==='srBarreEU'?(g.classList.add('sfum'),barre.map(([n,x],i)=>`<div class="barra" style="--w:${(Math.abs(x)/mx).toFixed(3)};--n:${i};--c:${i?'#adc8de':'var(--ink)'}"><span class="pista"><i data-senza-cascata${x?'':' data-zero'}></i><span class="n">${n}</span></span><b>${E(x)}</b></div>`).join(''))
    :barre.map(([n,x],i)=>`<div class="barra" style="--w:${(Math.abs(x)/mx).toFixed(3)};--n:${i}"><span class="n">${n}</span><span class="pista"><i data-senza-cascata${x?'':' data-zero'} class="${i?'grigia':''}"></i></span><b>${eur(x).replace(/\s/g,'\u00a0')}</b></div>`).join('');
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
// 61 (02, 21/12): nelle pagine interne si torna al Riepilogo con il tondo nero da 60 px sopra la pillola «Riepilogo» (la goccia arriva nella 65)
const tondo=document.createElement('button');tondo.type='button';tondo.id='tondoInd';tondo.setAttribute('aria-label','Torna al Riepilogo');
tondo.innerHTML='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>';
tondo.onclick=()=>{if(tab==='detr'){lascia730();return;}if(history.state&&history.state.sub)history.back();else vaiA('rie');};document.body.append(tondo);
function posta(){const a=argDi(tab),sec=a&&$('v-'+tab);document.body.classList.toggle('conTondo',!!a&&interna(a.t)||tab==='detr');tondo.setAttribute('aria-label',tab==='detr'?'Torna a Tasse':'Torna al Riepilogo'); // 69: anche «Per il 730», che torna a Tasse
  document.querySelectorAll('.conScena').forEach(s=>{if(s!==sec)s.classList.remove('conScena');});
  if(!sec)return false;sec.classList.add('conScena');if(box.parentElement!==sec||sec.firstElementChild!==box)sec.prepend(box);
  const gr=$('rieGriglia');if(gr){if(dg.nextElementSibling!==gr)gr.before(dg);if(gr.nextElementSibling!==eu)gr.after(eu);if(tab==='rie'&&window.Scadenze)try{Scadenze.rigaRiepilogo(dg);}catch(e){/* niente riga */}}
  // con la P.IVA le fatture stanno in fondo a Progetti (02)
  const fb=$('fatBody'),fv=$('faVai');if(fb){const piva=fv&&!fv.hidden;const posto=tab==='dinc'&&piva?$('v-dinc'):$('v-fat');if(posto&&fb.parentElement!==posto)posto.append(fb);}
  return true;}
const _render=render;
// prima di disegnare la pagina: la scena è già al suo posto e aggiornata quando parte la cascata (animazioni.js); dopo: le fatture (P.IVA)
// dopo: di nuovo, perché «Ancora da incassare» (VALORI_RIE) e le righe delle tasse (#tasBox) sono di questo disegno; aggiorna() ripetuto non rifà animazioni
render=function(){try{if(posta())aggiorna();}catch(e){console.warn('Soldirini:',e);}const r=_render.apply(this,arguments);try{if(posta()){aggiorna();righeTasse();}}catch(e){console.warn('Soldirini:',e);}return r;};
// revisione 02 (C4): in Tasse niente riquadro scuro sotto la scena; le sue righe (percentuale, acconto, INPS) diventano righe normali sotto la frase
function righeTasse(){const g=$('srRighe');if(tab!=='tas'){g.hidden=true;g.innerHTML='';return;}
  const L=[...document.querySelectorAll('#tasBox small:not(.tit)')].filter(x=>x.textContent.trim()&&!(window.VEND_T&&x.textContent.trim()===VEND_T.gia)); // 81: «già tassate» è già sotto la cifra
  g.innerHTML=L.map(x=>`<p class="srRiga">${x.innerHTML}</p>`).join('');g.hidden=!L.length;}

// ---------- cambio di argomento: pillola e dito, senza voci nuove nella cronologia (02) ----------
function vaiArg(t,da){if(t===tab||!ARG.some(a=>a.t===t))return;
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
// 63: il dito a destra e sinistra è in gesti.js (zone di §7: scena = mese, centro = argomento, ultima sezione = pagina)

// scorrendo, la pillola prende il colore della stagione
addEventListener('scroll',()=>{box.querySelector('.fissa').classList.toggle('su',box.isConnected&&box.querySelector('.eroe').getBoundingClientRect().top<56);},{passive:true});
addEventListener('resize',()=>requestAnimationFrame(posa));
window.ScenaArg={aggiorna,vaiArg,box};
if(argDi(tab)){posta();aggiorna();}
})();
