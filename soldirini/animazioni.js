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
const _render19=render;
render=function(){
  _render19();
  const chiave=tab+'|'+cur+'|'+(typeof rieMode!=='undefined'?rieMode:'');
  if(dir&&tab==='cal')anima($('grid'),dir);
  if(dir&&tab==='rie')for(const id of ['rieTot','rieAnno'])anima($(id),dir);
  if(dir&&$('v-'+tab)?.classList.contains('pagrie'))for(const c of $('v-'+tab).querySelectorAll(':scope>.cards'))anima(c,dir); // 24b.1 (D-098)
  dir=0;
  if(chiave!==ultima&&!ridotte()){const s=$('v-'+tab);if(s){s.classList.remove('cascata');void s.offsetWidth;s.classList.add('cascata');clearTimeout(s._c);s._c=setTimeout(()=>s.classList.remove('cascata'),900);}}
  if(!ridotte())document.querySelectorAll('#v-'+tab+' :is(.hero b,#tasBox > b)').forEach(b=>{const p=b.parentElement,k=tab+'|'+(p.id||p.classList[0]||''); /* 33: il titolo cambia («Ti restano» / «Sei sotto di»), il riquadro no */const nuovo=leggi(b.textContent);if(nuovo==null)return;
    const prima=vecchi.has(k)?vecchi.get(k):(chiave!==ultima?0:nuovo);vecchi.set(k,nuovo);if(prima!==nuovo)conta(b,prima,nuovo);});
  ultima=chiave;
};
render();
})();
// 32 (restyling R1, §2.2 di 02): scorrendo in giù la barra in basso si stringe (solo icone); torna larga in cima
(function(){let su=null;const f=()=>{const v=window.scrollY>24;if(v!==su){su=v;document.body.classList.toggle('barStretta',v);}};addEventListener('scroll',f,{passive:true});f();})();
