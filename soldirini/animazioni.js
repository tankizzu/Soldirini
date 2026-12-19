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
// 35 · dissolvenza d'ingresso (02 prova-ingresso-dissolvenza §3, scelta di Ste: «ogni pezzetto da solo»): a ogni tocco sulla barra in basso
// (anche sulla stessa voce) i pezzetti visibili di Calendario, Riepilogo e Impostazioni compaiono uno dopo l'altro. Testata e barra in basso ferme.
// 36 (§4, rivisto dalla 40 qui sotto, Ste: «più lento, consecutivo dall'alto verso il basso per ogni singolo pezzo»): si animano solo le foglie (i pezzetti senza altri
// pezzetti dentro; i contenitori restano fermi, niente opacità annidata); ordine per bordo alto (4 px di tolleranza, o centri
// alla stessa altezza), poi da sinistra.
// Variante A: ogni pezzetto D = 500 ms di sola opacità; il pezzetto n parte dopo n × passo, passo = min(P, (MAX − D) / (N − 1)) sugli N visibili.
// Tempi veri, senza × --t (00, 13/12): sono i numeri che Ste ha visto e approvato (con --t 0,7 l'ingresso durerebbe 1,26 s invece di 1,8).
// Sotto lo schermo e con «Riduci animazioni» niente.
// 40 (02 §6, Ste 14/12: «alcuni dettagli compaiono prima di tutto»): niente più elenco fisso. I pezzi si trovano da soli in tutta la
// pagina (più il +): un elemento visibile e sullo schermo che disegna qualcosa (testo suo, immagine, icona, campo, oppure fondo/bordo/ombra).
// - con testo suo (o immagine, icona, campo) entra intero, in dissolvenza, con quello che ha dentro;
// - se disegna solo fondo/bordo/ombra e ha pezzi dentro è una CORNICE: niente opacità (il divieto del §4 resta), entrano solo i suoi colori
//   (fondo, bordo, ombra da trasparenti; un fondo sfumato è coperto da un'ombra interna del colore della pagina che svanisce);
// - ::before/::after con un fondo proprio entrano anche loro (WAAPI con pseudoElement).
// Righe: bordi alti entro 4 px. Passo tra le righe min(60, 1300/(righe−1)) (righe − 0,1 se l'ultima riga ha più pezzi, per stare in 1,8 s); dentro la riga da sinistra, min(30, passo×0,9/(pezzi−1)).
// Ogni pezzo 500 ms, tutto entro 1,8 s (variante A, tempi veri senza × --t). Sotto lo schermo e con «Riduci animazioni» niente.
const D_PZ=500,P_PZ=60,MAX_PZ=1800,TOLL=4;
const PAGINE={cal:1,rie:1,pro:1};
let apertura='',inCorso=[];
document.querySelector('.tabs')?.addEventListener('click',e=>{const b=e.target.closest('button[data-tab]');apertura=b?b.dataset.tab:'';},true);
const NIENTE=c=>!c||c==='transparent'||/rgba\([^)]*,\s*0\)$/.test(c);
const SENZA_COLORE=v=>v.replace(/rgba?\([^)]*\)/g,'rgba(0, 0, 0, 0)');
function bordo(cs){return ['Top','Right','Bottom','Left'].some(l=>parseFloat(cs['border'+l+'Width'])>0&&cs['border'+l+'Style']!=='none'&&!NIENTE(cs['border'+l+'Color']));}
function sfondo(cs){return !NIENTE(cs.backgroundColor)||cs.backgroundImage!=='none';}
function disegnaCornice(cs){return sfondo(cs)||bordo(cs)||cs.boxShadow!=='none';}
const testoSuo=el=>[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());
const INTERI=/^(IMG|SVG|INPUT|SELECT|TEXTAREA|PROGRESS|METER|CANVAS|VIDEO)$/i;
// pezzi della pagina t: [{el, tipo:'intero'|'cornice'|'pseudo', pseudo?, r}] in ordine; la pagina va in cima subito dopo (app.js)
function pezzi(t){const s=$('v-'+t);if(!s)return [];const out=[];
  const sulloSchermo=r=>r.width&&r.height&&r.top<innerHeight&&r.bottom>0;
  const pseudo=(el,r)=>{for(const ps of ['::before','::after']){const c=getComputedStyle(el,ps);if(c.content==='none'||c.content==='normal'||c.display==='none')continue;
      // con un fondo/bordo/ombra o con un testo suo (es. la freccia › delle righe)
      if(sfondo(c)||bordo(c)||c.boxShadow!=='none'||!/^(""|'')$/.test(c.content))out.push({el,tipo:'pseudo',pseudo:ps,r});}};
  // restituisce true se el (o qualcosa dentro) disegna qualcosa
  // 55 (S2): la scena in cima (pillola, cifra, colonne) ha la sua entrata e non riparte: resta fuori dalla cascata, la frase sotto no
  const visita=el=>{if(el.hidden)return false;if(el.hasAttribute('data-senza-cascata'))return true;const cs=getComputedStyle(el);
    // display:contents non ha una scatola sua (checkVisibility dice false): contano i figli
    if(cs.display==='contents'){let x=false;for(const c of el.children)x=visita(c)||x;return x;}
    if(el.checkVisibility&&!el.checkVisibility())return false;
    const r=el.getBoundingClientRect();
    // scatola di 1 px o meno: lei non conta (es. i testi .vh solo per i lettori di schermo), i figli che escono fuori sì
    if(r.width<=1||r.height<=1){let x=false;for(const c of el.children)x=visita(c)||x;return x;}
    if(INTERI.test(el.tagName)||testoSuo(el)){if(sulloSchermo(r))out.push({el,tipo:'intero',r});return true;}
    const i=out.length;let dentro=false;for(const c of el.children)dentro=visita(c)||dentro;
    const disegna=disegnaCornice(cs);
    if(disegna&&sulloSchermo(r)){if(dentro)out.splice(i,0,{el,tipo:'cornice',r,cs});else out.push({el,tipo:'intero',r});}
    if(sulloSchermo(r))pseudo(el,r);
    return dentro||disegna;};
  for(const c of s.children)visita(c);
  const fab=$('fab');if(t==='cal'&&fab&&!s.contains(fab)&&!fab.hidden&&fab.checkVisibility?.()!==false){const r=fab.getBoundingClientRect();if(sulloSchermo(r))out.push({el:fab,tipo:'intero',r});}
  // un pezzo dentro un pezzo intero entra già con lui (pseudo compresi)
  const interi=out.filter(p=>p.tipo==='intero').map(p=>p.el);
  const L=out.filter(p=>!interi.some(x=>x!==p.el&&x.contains(p.el))&&!(p.tipo==='pseudo'&&interi.includes(p.el)));
  return L.sort((a,b)=>a.r.top-b.r.top||a.r.left-b.r.left);} // poi righe() raggruppa (4 px) e ordina da sinistra
// righe: pezzi con il bordo alto entro 4 px dal primo della riga
function righe(P){const R=[];for(const p of P){const u=R[R.length-1];if(u&&Math.abs(p.r.top-u[0].r.top)<=TOLL)u.push(p);else R.push([p]);}
  for(const r of R)r.sort((a,b)=>a.r.left-b.r.left);return R;}
const CURVA='cubic-bezier(.2,.8,.2,1)';
function entra(p,delay){const o={duration:D_PZ,delay,easing:CURVA,fill:'backwards'};
  if(p.tipo==='intero')return p.el.animate([{opacity:0},{opacity:1}],o);
  if(p.tipo==='pseudo')return p.el.animate([{opacity:0},{opacity:1}],{...o,pseudoElement:p.pseudo});
  const cs=p.cs,da={},a={};
  if(!NIENTE(cs.backgroundColor)){da.backgroundColor='rgba(0, 0, 0, 0)';a.backgroundColor=cs.backgroundColor;}
  for(const l of ['Top','Right','Bottom','Left'])if(!NIENTE(cs['border'+l+'Color'])){da['border'+l+'Color']='rgba(0, 0, 0, 0)';a['border'+l+'Color']=cs['border'+l+'Color'];}
  const ombra=cs.boxShadow==='none'?'':cs.boxShadow;
  if(cs.backgroundImage!=='none'){const pag=getComputedStyle(document.body).backgroundColor;
    da.boxShadow=(ombra?SENZA_COLORE(ombra)+', ':'')+'inset 0 0 0 100vmax '+pag;a.boxShadow=(ombra?ombra+', ':'')+'inset 0 0 0 100vmax rgba(0, 0, 0, 0)';}
  else if(ombra){da.boxShadow=SENZA_COLORE(ombra);a.boxShadow=ombra;}
  return p.el.animate([da,a],o);}
function ingresso(t){for(const a of inCorso)a.cancel();inCorso=[];if(ridotte()||!Element.prototype.animate)return;
  const P=pezzi(t),R=righe(P),f=R.length&&R[R.length-1].length>1?0.9:0; // f: l'ultima riga si allarga fino a 0,9 passi, e tutto finisce entro 1,8 s
  const passo=R.length-1+f>0?Math.min(P_PZ,(MAX_PZ-D_PZ)/(R.length-1+f)):0;
  R.forEach((riga,n)=>{const dentro=riga.length>1?Math.min(30,passo*0.9/(riga.length-1)):0;
    riga.forEach((p,i)=>inCorso.push(entra(p,n*passo+i*dentro)));});
  const s=$('v-'+t);if(s){s.dataset.pezzi=P.length;s.dataset.righe=R.length;}} // per le prove
const _render19=render;
render=function(){
  _render19();
  const chiave=tab+'|'+cur+'|'+(typeof rieMode!=='undefined'?rieMode:'');
  // 42 (Ste 14/12): nel Riepilogo, cambiando periodo (frecce, scorrimento col dito, Mese↔Anno) la cascata riparte
  // uguale all'apertura, al posto dello scorrimento di lato. Tocchi veloci: ingresso() annulla quella in corso e ne parte una nuova.
  // 56 (Scena S3, 02 §9): anche nel Calendario, cambiando mese, la cascata riparte (prima: scorrimento di lato della griglia)
  const periodo=(tab==='rie'||tab==='cal')&&ultima.startsWith(tab+'|')&&chiave!==ultima;
  if(dir&&tab==='cal'&&!periodo)anima($('grid'),dir);
  if(dir&&tab==='rie'&&!periodo)for(const id of ['rieTot','rieAnno'])anima($(id),dir);
  if(dir&&$('v-'+tab)?.classList.contains('pagrie'))for(const c of $('v-'+tab).querySelectorAll(':scope>.cards'))anima(c,dir); // 24b.1 (D-098)
  dir=0;
  const apre=(apertura===tab&&PAGINE[tab])||periodo;apertura='';
  if((chiave!==ultima||apre)&&!ridotte()){const s=$('v-'+tab);if(s){s.classList.remove('cascata');void s.offsetWidth;s.classList.add('cascata');clearTimeout(s._c);s._c=setTimeout(()=>s.classList.remove('cascata'),apre?MAX_PZ+100:900);}}
  if(apre)ingresso(tab);
  if(!ridotte())document.querySelectorAll('#v-'+tab+' :is(.hero b,#tasBox > b)').forEach(b=>{const p=b.parentElement,k=tab+'|'+(p.id||p.classList[0]||''); /* 33: il titolo cambia («Ti restano» / «Sei sotto di»), il riquadro no */const nuovo=leggi(b.textContent);if(nuovo==null)return;
    const prima=vecchi.has(k)?vecchi.get(k):(chiave!==ultima?0:nuovo);vecchi.set(k,nuovo);if(prima!==nuovo)conta(b,prima,nuovo);});
  ultima=chiave;
};
render();
})();
// 32 (restyling R1, §2.2 di 02): scorrendo in giù la barra in basso si stringe (solo icone); torna larga in cima
// 54 (Scena S1, barra D): si stringe scorrendo in giù oltre 24 px, torna larga scorrendo in su, in cima o toccandola (il primo
// tocco sulla barra stretta la riapre soltanto: le altre voci sono larghe 0 e non si possono toccare per sbaglio)
(function(){let st=null,y0=window.scrollY;const set=v=>{if(v!==st){st=v;document.body.classList.toggle('barStretta',v);}};
  addEventListener('scroll',()=>{const y=window.scrollY;if(y<=24)set(false);else if(y>y0+1)set(true);else if(y<y0-1)set(false);y0=y;},{passive:true});
  set(window.scrollY>24);
  const n=document.querySelector('nav.tabs');if(n)n.addEventListener('click',e=>{if(st){set(false);e.preventDefault();e.stopImmediatePropagation();}},true);})();
