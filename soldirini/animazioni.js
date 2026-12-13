'use strict';
// ================= Soldirini v19 · animazioni (scelte dell'utente: tutte le varianti A, velocità veloce) =================
// Le animazioni CSS sono in index.html (blocco "v19 animazioni"); qui solo quelle che servono di JavaScript.
(function(){
const ridotte=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const T=()=>parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--t'))||0.7;
// 1 · cambio mese: il calendario (e il riepilogo) scorrono nella direzione del mese
let dir=0;
function anima(el,d){if(!el||ridotte())return;el.classList.remove('mA-r','mA-l');void el.offsetWidth;el.classList.add(d>0?'mA-r':'mA-l');}
for(const [id,d] of [['prev',-1],['next',1],['rPrev',-1],['rNext',1]])$(id)?.addEventListener('click',()=>{dir=d;},true);
// 4 · numeri che contano fino al nuovo valore · 6 · schede a cascata quando cambia pagina o mese
const vecchi=new Map();let ultima='';
const leggi=t=>{const s=t.replace(/[^\d,-]/g,'').replace(',','.');const n=parseFloat(s);return isNaN(n)?null:n;};
function conta(b,da,a){const neg=b.textContent.trim().startsWith('−');const dur=600*T(),t0=performance.now();
  const step=t=>{const p=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-p,3);b.textContent=(neg?'−':'')+eur(r2(Math.abs(da+(a-da)*e)));if(p<1)requestAnimationFrame(step);else b.textContent=(neg?'−':'')+eur(Math.abs(a));}; // 24b.1: "−" senza spazio, come il riquadro (24.2b)
  requestAnimationFrame(step);}
// 33 (R2, M2): conta anche la cifra del riquadro scuro delle Tasse (#tasBox), uscita dalla scheda
// 35 · dissolvenza d'ingresso (02 prova-ingresso-dissolvenza §3, scelta di Ste: più lenta, «ogni pezzetto da solo»): a ogni tocco
// sulla barra in basso (anche sulla stessa voce) ogni pezzetto visibile di Calendario, Riepilogo e Impostazioni compare da solo, in ordine
// di lettura; il contenitore prima di quello che ha dentro. Pezzetto: 380 ms × --t di sola opacità; passo = min(70, 520 / (N − 1)) ms
// sugli N pezzetti visibili, così l'ingresso finisce entro 900 ms. Sotto lo schermo niente animazione. Testata e barra in basso ferme.
const INGRESSO={
  cal:['.monthbar>*','.mbact>*','#filtri .calbtn','#confBanner','#paCons','#grid>.dow','#grid>.day','#calGiorno','#calGiorno .cgtesta>*','#daySum','#dayFesta',
    '#dayTurni>.tubox','.tubox>.tuh','.tubox>details>summary','#dayList>*','#calVuoto','#calAgg'],
  rie:['.monthbar>*','#rieSeg','#paAgg','#v-rie .hero','#v-rie .hero .rim>:is(small,b,.barra)','#v-rie .hero .det>:is(.e,.u)','#rieIn>.card','#rieIn .ir',
    '#rieIn .ir button','#rieIn .irpiu','#heroDet>.hcel','#v-rie .subnav>button','#rieRimPosto .card','#rieAnno','#v-rie [data-fid="annonota"]'],
  pro:['#v-pro h2','#v-pro .stack>.card','#appVer .lnk>a','#accPiede','#appVer>p:not(#accPiede)']};
let apertura='',inCorso=[];
document.querySelector('.tabs')?.addEventListener('click',e=>{const b=e.target.closest('button[data-tab]');apertura=b?b.dataset.tab:'';},true);
// i pezzetti in ordine di lettura; la pagina va in cima subito dopo (app.js), quindi «visibile» = nelle prime innerHeight righe della pagina
function pezzi(t){const s=$('v-'+t);if(!s)return [];const vis=new Set();
  for(const q of INGRESSO[t])for(const el of s.querySelectorAll(q)){if(el.closest('[hidden]')||(el.checkVisibility&&!el.checkVisibility()))continue;
    const r=el.getBoundingClientRect();if(!r.width||!r.height)continue;const top=r.top+scrollY;if(top>=innerHeight||top+r.height<=0)continue;vis.add(el);}
  // righe di lettura con i pezzetti senza altri pezzetti dentro: si va a capo quando il centro scende sotto il primo della riga;
  // nella riga da sinistra a destra. Ogni contenitore entra subito prima del primo pezzetto che ha dentro (prima i più interni, poi i più esterni davanti)
  const V=[...vis],dentro=el=>V.some(x=>x!==el&&el.contains(x)),R=new Map(V.map(el=>[el,el.getBoundingClientRect()]));
  const foglie=V.filter(el=>!dentro(el)).sort((a,b)=>(R.get(a).top+R.get(a).bottom)-(R.get(b).top+R.get(b).bottom));
  const righe=[];for(const el of foglie){const r=R.get(el),c=(r.top+r.bottom)/2,u=righe[righe.length-1];if(u&&c<u.fine)u.el.push(el);else righe.push({fine:r.bottom,el:[el]});}
  const L=righe.flatMap(x=>x.el.sort((a,b)=>R.get(a).left-R.get(b).left));
  const prof=el=>{let n=0;for(let p=el;p;p=p.parentElement)n++;return n;};
  for(const c of V.filter(dentro).sort((a,b)=>prof(b)-prof(a))){const i=L.findIndex(x=>c.contains(x));L.splice(i<0?L.length:i,0,c);}
  return L;}
function ingresso(t){for(const a of inCorso)a.cancel();inCorso=[];if(ridotte()||!Element.prototype.animate)return;
  const P=pezzi(t),passo=P.length>1?Math.min(70,520/(P.length-1)):0,dur=380*T();
  P.forEach((el,n)=>inCorso.push(el.animate([{opacity:0},{opacity:1}],{duration:dur,delay:n*passo,easing:'cubic-bezier(.2,.8,.2,1)',fill:'backwards'})));
  const s=$('v-'+t);if(s)s.dataset.pezzi=P.length;} // quanti pezzetti sono entrati (per le prove)
const _render19=render;
render=function(){
  _render19();
  const chiave=tab+'|'+cur+'|'+(typeof rieMode!=='undefined'?rieMode:'');
  if(dir&&tab==='cal')anima($('grid'),dir);
  if(dir&&tab==='rie')for(const id of ['rieTot','rieAnno'])anima($(id),dir);
  if(dir&&$('v-'+tab)?.classList.contains('pagrie'))for(const c of $('v-'+tab).querySelectorAll(':scope>.cards'))anima(c,dir); // 24b.1 (D-098)
  dir=0;
  const apre=apertura===tab&&INGRESSO[tab];apertura='';
  if((chiave!==ultima||apre)&&!ridotte()){const s=$('v-'+tab);if(s){s.classList.remove('cascata');void s.offsetWidth;s.classList.add('cascata');clearTimeout(s._c);s._c=setTimeout(()=>s.classList.remove('cascata'),apre?1000:900);}}
  if(apre)ingresso(tab);
  if(!ridotte())document.querySelectorAll('#v-'+tab+' :is(.hero b,#tasBox > b)').forEach(b=>{const p=b.parentElement,k=tab+'|'+(p.id||p.classList[0]||''); /* 33: il titolo cambia («Ti restano» / «Sei sotto di»), il riquadro no */const nuovo=leggi(b.textContent);if(nuovo==null)return;
    const prima=vecchi.has(k)?vecchi.get(k):(chiave!==ultima?0:nuovo);vecchi.set(k,nuovo);if(prima!==nuovo)conta(b,prima,nuovo);});
  ultima=chiave;
};
render();
})();
// 32 (restyling R1, §2.2 di 02): scorrendo in giù la barra in basso si stringe (solo icone); torna larga in cima
(function(){let su=null;const f=()=>{const v=window.scrollY>24;if(v!==su){su=v;document.body.classList.toggle('barStretta',v);}};addEventListener('scroll',f,{passive:true});f();})();
