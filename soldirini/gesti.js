'use strict';
// 63 · Zone dei gesti (tela di Ste, consegne/02-tela-scena-modifiche-2026-12-21.md §7 G1-G6, riquadri 12 e 23; scelte D2 e D7 di §9).
// Una regola uguale su ogni schermata:
//   scena (lo sfondo colorato in alto)  → il dito cambia il MESE (nell'Anno e in Tasse l'anno); dito a sinistra = dopo
//   centro (sotto la scena)             → cambia l'ARGOMENTO nell'ordine delle pillole; il mese resta
//   ultima sezione in basso             → cambia la PAGINA come la barra (Riepilogo, Calendario, Impostazioni)
//   il resto scorre solo in verticale.
// Durante lo scorrimento una linea sottile sopra la zona e un'etichetta piccola dicono cosa cambia (G5); 24 px ai bordi
// restano al gesto Indietro di Android (G6). Nei fogli dal basso e in Nuova attività il dito di lato non fa niente (F1).
// Si usano gli eventi touch (come le prove e i gesti di prima): il blocco dell'asse avviene dopo 14 px, così lo scorrimento
// verticale della pagina resta libero; con Pointer Events il browser annullerebbe il dito appena la pagina scorre.
(()=>{
const SA=window.ScenaArg,R=window.ScenaRie;if(!SA||!R)return;
const $=id=>document.getElementById(id)||SA.box.querySelector('#'+id); // la scena può non essere ancora nella pagina (si parte dal Calendario)
const fermo=()=>R.fermo.matches;
const BORDO=24;
const MOLLA='cubic-bezier(.34,1.56,.64,1)',ESCE='cubic-bezier(.22,1,.36,1)';
const ORDINE=['rie','dlav','dsp','dinc','tas']; // le pillole del Riepilogo (argomenti.js)
// l'ultima sezione di ogni argomento (tabella di §7); dove non c'è, il centro arriva fino in fondo
const ULTIMA={rie:'#srEU',dlav:'.srTurni',dinc:'#fatBody'};
const NOMI={mese:'Mese',anno:'Anno',arg:'Argomento',pagina:'Pagina'};
const NO='input,textarea,select,.modal,.fissa,details.fold[open],[data-noswipe],#multiBar,.tabs,#fab';

// ---------- che zona tocca il dito ----------
const vis=e=>!!(e&&!e.hidden&&e.offsetParent!==null&&e.getClientRects().length);
function ultima(){const s=ULTIMA[tab];if(!s)return null;const sec=$('v-'+tab);const e=sec&&sec.querySelector(s);return vis(e)?e:null;}
// cosa si sposta col dito in ciascuna zona
function pezzi(z){
  if(z==='mese'){if(tab==='cal')return [$('mese'),$('stNome'),$('grid')].filter(Boolean);
    // revisione 02 (D1): si spostano solo mese, etichetta, cifra e confronto; frecce, occhio e ⇄ sono comandi e restano fermi
    return ['srQTesto','srDici','srCifraBox','srScarto'].map($).filter(Boolean);}
  if(z==='arg'){if(tab==='cal')return [$('calGiorno')].filter(Boolean);
    const sec=$('v-'+tab),b=SA.box;return [b.querySelector('.sotto'),...[...sec.children].filter(e=>e!==b&&vis(e))].filter(vis);}
  if(z==='pagina'){if(tab==='pro')return [...$('v-pro').children].filter(vis);const u=ultima();return u?[u]:[];}
  return [];}
function zona(t){
  if(!t||!t.closest||t.closest(NO))return null;
  if(document.body.classList.contains('noscroll')||[...document.querySelectorAll('.modal')].some(m=>!m.hidden))return null; // F1: un foglio è aperto
  if(typeof multi!=='undefined'&&multi)return null; // «Più giorni» (22): il dito sceglie i giorni
  if(tab==='cal'){if(t.closest('#calStag'))return 'mese';if(t.closest('#calGiorno'))return 'arg';return null;}
  if(tab==='pro')return $('v-pro').contains(t)?'pagina':null;
  const sec=$('v-'+tab);if(!sec||!sec.contains(t)||!sec.classList.contains('conScena'))return null;
  if(t.closest('#scenaRie .eroe'))return 'mese';
  const u=ultima();if(u&&u.contains(t))return 'pagina';
  return ORDINE.includes(tab)?'arg':null;} // Pensione, Risparmi, Extra: niente pillole, il centro scorre solo in giù
function radice(z){if(tab==='cal')return $(z==='mese'?'calStag':'calGiorno');return $('v-'+tab);}
// dove sta la linea: sopra la zona
function sopra(z){
  // nella scena la linea va sopra il nome del mese (in cima ci sono testata e pillole, che non cambiano)
  if(z==='mese')return (tab==='cal'?$('calStag').querySelector('.monthbar'):SA.box.querySelector('.eroe>.quando')).getBoundingClientRect().top-4;
  if(z==='pagina')return tab==='pro'?$('v-pro').getBoundingClientRect().top:(ultima()||$('v-'+tab)).getBoundingClientRect().top;
  const p=pezzi('arg')[0];return p?p.getBoundingClientRect().top:0;}

// ---------- vicino: quello che arriva col dito (d<0 = dito a sinistra = il dopo) ----------
function bottoniBarra(){return [...document.querySelectorAll('.tabs button[data-tab]')].filter(b=>!b.hidden&&b.getClientRects().length).sort((a,b)=>a.getBoundingClientRect().left-b.getBoundingClientRect().left);}
function paginaDi(){const b=document.querySelector('.tabs button.on');return b&&b.dataset.tab;}
function vicino(z,d){const v=d<0?1:-1;
  if(z==='mese')return true; // il calendario e i mesi non finiscono
  if(z==='arg'){if(tab==='cal'){const G=window.GiornoArg;return !!(G&&G.vicino(v));}const i=ORDINE.indexOf(tab);return !!ORDINE[i+v];}
  if(z==='pagina'){const B=bottoniBarra(),i=B.findIndex(b=>b.dataset.tab===paginaDi());return i>=0&&!!B[i+v];}
  return false;}
function esegui(z,d){const v=d<0?1:-1;
  if(z==='mese'){if(tab==='cal'){$(v>0?'next':'prev').click();return;}shift(v*(tab==='tas'||rieMode==='anno'?12:1));return;}
  if(z==='arg'){if(tab==='cal'){window.GiornoArg.vai(v);return;}SA.vaiArg(ORDINE[ORDINE.indexOf(tab)+v],'dito');return;}
  // come la barra, ma senza toccarla: con la barra stretta (scorrendo in giù) il primo tocco la riaprirebbe soltanto
  if(z==='pagina'){const B=bottoniBarra(),i=B.findIndex(b=>b.dataset.tab===paginaDi()),b=B[i+v];if(b)vaiA(b.dataset.tab);}}

// ---------- linea ed etichetta (G5) ----------
const seg=document.createElement('div');seg.id='gestoZona';seg.setAttribute('aria-hidden','true');seg.innerHTML='<i></i><span></span>';
document.body.append(seg);
function mostra(z,y){seg.querySelector('span').textContent=NOMI[z==='mese'&&(tab==='tas'||rieMode==='anno'&&tab!=='cal')?'anno':z];
  seg.classList.toggle('scena',z==='mese'); // sulla scena il testo è sempre scuro, anche nel tema scuro
  seg.style.top=Math.max(0,Math.round(y+scrollY))+'px';seg.classList.add('su');}
function nascondi(){seg.classList.remove('su');}

// ---------- il dito ----------
let x0=null,y0=0,t0=0,dx=0,on=false,z=null,el=[],W=360;
function sposta(d){const pieno=vicino(z,d),k=z==='mese'?1:pieno?1:.12,x=d*k;
  // riquadro 12: nel mese l'opacità scende con lo spostamento (1 − |dx| / 0,55 larghezza)
  const o=z==='mese'?Math.max(0,1-Math.abs(x)/(.55*W)):1;
  for(const e of el){e.style.transform=x?`translateX(${x}px)`:'';e.style.opacity=z==='mese'&&x?String(o):'';}}
function pulisci(L){for(const e of L){e.style.transform='';e.style.opacity='';}}
document.addEventListener('touchstart',e=>{x0=null;on=false;dx=0;
  if(e.touches.length!==1)return;const p=e.touches[0];W=innerWidth;
  if(p.clientX<BORDO||p.clientX>W-BORDO)return; // G6
  z=zona(e.target);if(!z)return;
  // una riga che scorre di lato da sola tiene il dito; si guarda solo dentro la zona (mentre la pagina di prima esce di lato
  // la pagina intera è più larga dello schermo, e un secondo colpo veloce non deve fermarsi lì)
  if(typeof scorreDaSola==='function'&&scorreDaSola(e.target,radice(z)))return;
  x0=p.clientX;y0=p.clientY;t0=e.timeStamp;},{passive:true});
document.addEventListener('touchmove',e=>{if(x0==null)return;const p=e.touches[0],d=p.clientX-x0,y=p.clientY-y0;
  if(!on){if(Math.abs(y)>10&&Math.abs(y)>Math.abs(d)){x0=null;return;}if(Math.abs(d)<14||Math.abs(d)<Math.abs(y)*1.4)return;
    on=true;el=pezzi(z);for(const x of el)x.getAnimations().forEach(a=>a.cancel());mostra(z,sopra(z));}
  if(e.cancelable)e.preventDefault();dx=d;sposta(d);},{passive:false});
function fine(e){if(x0==null){return;}x0=null;if(!on)return;on=false;nascondi();
  const L=el;el=[];const pieno=vicino(z,dx),k=z==='mese'?1:pieno?1:.12,da=dx*k,o=z==='mese'?Math.max(0,1-Math.abs(da)/(.55*W)):1;
  const veloce=Math.abs(dx)>30&&Math.abs(dx)/Math.max(1,e.timeStamp-t0)>.45;
  // riquadro 23: si cambia oltre un terzo della larghezza o con un colpo veloce
  const va=e.type==='touchend'&&pieno&&(Math.abs(dx)>W/3||veloce);
  pulisci(L);
  if(va){const v=dx<0?1:-1,zz=z;esegui(zz,dx);if(fermo())return;
    // quello nuovo arriva dal lato opposto: il mese in 300 ms (12), argomento e pagina in 420 ms con la molla (23)
    const N=pezzi(zz),ms=zz==='mese'?300:420,ease=zz==='mese'?ESCE:MOLLA,da2=v*Math.min(W*.3,120);
    for(const x of N)x.animate([{transform:`translateX(${da2}px)`,opacity:zz==='mese'?0:.4},{transform:'none',opacity:1}],{duration:ms,easing:ease});
    return;}
  // niente cambio: posizione e opacità tornano insieme (300 ms, riquadro 12)
  if(!fermo())for(const x of L)x.animate([{transform:`translateX(${da}px)`,opacity:o},{transform:'none',opacity:1}],{duration:300,easing:ESCE});}
document.addEventListener('touchend',fine);document.addEventListener('touchcancel',fine);

// ---------- riquadro 12: con le frecce il nome del mese esce nella direzione della freccia (28 px, 220 + 220 ms) ----------
function frecce(bt,nome,verso){const b=$(bt);if(!b)return;
  b.addEventListener('click',()=>{const n=$(nome);if(!n||fermo())return;const prima=n.textContent;
    requestAnimationFrame(()=>{const dopo=n.textContent;if(dopo===prima)return;n.getAnimations().forEach(a=>a.cancel());n.textContent=prima;
      const a=n.animate([{transform:'none',opacity:1},{transform:`translateX(${verso*28}px)`,opacity:0}],{duration:220,easing:'ease-in'});
      a.onfinish=()=>{if(n.textContent===prima)n.textContent=dopo;n.animate([{transform:`translateX(${-verso*28}px)`,opacity:0},{transform:'none',opacity:1}],{duration:220,easing:'ease-out'});};});},true);} // in cattura: prima di onclick, che cambia già il nome
frecce('srPrima','srQTesto',-1);frecce('srDopo','srQTesto',1);frecce('prev','mese',-1);frecce('next','mese',1);

window.Gesti={zona,NOMI};
})();
