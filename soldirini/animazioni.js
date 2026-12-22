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
// 65 (A10, riquadro 10): cascata di 1,3 s in tutto. Ogni pezzo dura min(600, 1300 × 0,35) = 455 ms e il passo fra le righe è
// (1300 − 455) / (righe − 1), così l'ultima finisce sempre a 1,3 s (prima: 500 ms, passo al massimo 60, fino a 1,8 s)
const MAX_PZ=1300,D_PZ=Math.min(600,Math.round(MAX_PZ*0.35)),TOLL=4;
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
  const passo=R.length-1+f>0?(MAX_PZ-D_PZ)/(R.length-1+f):0;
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
// 64 · riquadro 54 variante A (consegne/02-riquadro-54-barra-stretta.md, §3): nel Calendario il + giallo è unito alla pillola scelta a
// goccia d'acqua anche mentre la barra si stringe o cambia voce. La forma è l'unione morbida (smooth-min cubico) del tondo del + e
// della pillola misurata, disegnata a ogni fotogramma in un canvas dentro la barra (sopra il fondo, sotto le icone). Da barra larga a
// stretta: k 26 → 32, raggio 28 → 24,1, distanza dei centri dal bordo alto della pillola 33,1 → 28,2, con t = (148 − larghezza) / 100.
// Il colore va dal giallo #f2b632 (pieno fino a 22 px dall'alto del tondo) al colore della pillola; dentro la pillola è il suo colore.
(function(){const nav=document.querySelector('nav.tabs'),fab=$('fab');if(!nav||!fab)return;
  const cv=document.createElement('canvas');cv.id='goccia';cv.setAttribute('aria-hidden','true');nav.prepend(cv);const cx=cv.getContext('2d');
  const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*h*k/6;};
  const rgb=s=>{s=String(s).trim();if(/^#[0-9a-f]{6}$/i.test(s))return [1,3,5].map(i=>parseInt(s.slice(i,i+2),16));const m=s.match(/[\d.]+/g)||[0,0,0];return [+m[0],+m[1],+m[2]];};
  const G=[242,182,50];let fino=0,giro=false,sel=[27,28,30];
  function spegni(){if(document.body.classList.contains('goccia')){document.body.classList.remove('goccia');fab.style.left=fab.style.bottom=fab.style.transform='';}cx.clearRect(0,0,cv.width,cv.height);}
  function disegna(){
    const on=nav.querySelector('button.on');
    const vis={visibilityProperty:true};if(!on||fab.hidden||!fab.checkVisibility?.(vis)||!nav.checkVisibility?.(vis)){spegni();return;}
    sel=rgb(getComputedStyle(on).getPropertyValue('--ink')); // la pillola scelta ha il fondo var(--ink) (chiaro #1b1c1e, scuro #ebeae7)
    if(!document.body.classList.contains('goccia'))document.body.classList.add('goccia');
    const d=Math.min(3,devicePixelRatio||1),C=cv.getBoundingClientRect(),P=on.getBoundingClientRect();if(P.width<2||C.width<2)return;
    const W=Math.round(C.width*d),H=Math.round(C.height*d);if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H;}
    cx.clearRect(0,0,W,H);
    const t=Math.min(1,Math.max(0,(148-P.width)/(148-48)));
    const r=28-3.92*t,dist=33.09-4.85*t,k=26+6*t;
    const px=P.left-C.left+P.width/2,ptop=P.top-C.top,ph=P.height,hx=P.width/2,hy=ph/2,rr=Math.min(hx,hy),cy=ptop-dist;
    // il segno + sta al centro del tondo e si rimpicciolisce con lui
    fab.style.left=(P.left+P.width/2-28)+'px';fab.style.bottom=(innerHeight-(P.top-dist)-28)+'px';fab.style.transform=`scale(${(r/28).toFixed(4)})`;
    const y0=cy-r+22*(r/28),y1=cy-r+64*(r/28),xw=Math.max(r+k,hx+4);
    const x0=Math.max(0,Math.floor((px-xw)*d)),x1=Math.min(W,Math.ceil((px+xw)*d)),ya=Math.max(0,Math.floor((cy-r-4)*d)),yb=Math.min(H,Math.ceil((ptop+ph+1)*d));
    if(x1<=x0||yb<=ya)return;
    const img=cx.createImageData(x1-x0,yb-ya),D=img.data;
    for(let Y=ya;Y<yb;Y++){const y=(Y+.5)/d,tt=Math.min(1,Math.max(0,(y-y0)/(y1-y0)));
      const cr=G[0]+(sel[0]-G[0])*tt,cg=G[1]+(sel[1]-G[1])*tt,cb=G[2]+(sel[2]-G[2])*tt,qy=Math.abs(y-(ptop+hy))-hy+rr;
      for(let X=x0;X<x1;X++){const x=(X+.5)/d;
        const a=Math.hypot(x-px,y-cy)-r,qx=Math.abs(x-px)-hx+rr;
        const b=Math.hypot(Math.max(qx,0),Math.max(qy,0))+Math.min(Math.max(qx,qy),0)-rr;
        const al=Math.min(1,Math.max(0,.5-smin(a,b,k)*d));if(!al)continue;
        const o=((Y-ya)*(x1-x0)+(X-x0))*4,inP=b<0;
        D[o]=inP?sel[0]:cr;D[o+1]=inP?sel[1]:cg;D[o+2]=inP?sel[2]:cb;D[o+3]=al*255;}}
    cx.putImageData(img,x0,ya);}
  // ridisegna a ogni fotogramma solo mentre qualcosa si muove (barra che si stringe, voce che cambia, tema, lato), poi si ferma
  function anima(ms){fino=Math.max(fino,performance.now()+ms);if(giro)return;giro=true;
    const f=()=>{disegna();if(performance.now()<fino)requestAnimationFrame(f);else giro=false;};requestAnimationFrame(f);}
  window.Goccia={anima,disegna};
  const tutto=()=>anima(900);
  // la classe «goccia» la mette questo disegno: se cambia solo lei non si riparte (altrimenti non si fermerebbe mai)
  const senza=v=>String(v||'').split(/\s+/).filter(c=>c&&c!=='goccia').sort().join(' ');
  new MutationObserver(l=>{if(l.some(m=>m.attributeName!=='class'||senza(m.oldValue)!==senza(document.body.className)))tutto();}).observe(document.body,{attributes:true,attributeOldValue:true,attributeFilter:['class','data-tab']});
  new MutationObserver(tutto).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','data-barra']});
  new MutationObserver(()=>anima(900)).observe(nav,{attributes:true,subtree:true,attributeFilter:['class']});
  matchMedia('(prefers-color-scheme:dark)').addEventListener?.('change',tutto);
  addEventListener('resize',()=>anima(80));anima(300);})();

// ================= 65 · A1/A2: pressione visibile su ogni pulsante =================
// Premendo, il pulsante scende a .93 (classe .premuto, che resta almeno 140 ms) e dal punto toccato si allarga un cerchio
// (currentColor .28, 500 ms). Sulle righe a tutta larghezza (larghe almeno l'80% dello schermo e senza un fondo pieno) niente scala:
// una striscia sfumata le attraversa in 600 ms (A2). I pulsanti che chiudono un foglio (la ✕ in alto) mostrano prima la pressione e
// poi chiudono, dopo 180 ms. Con «Riduci animazioni» resta solo il cambio di colore di oggi.
(function(){
  const ridotte=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SEL='button,.btn,[role=button],summary,a.voce';
  const pieno=cs=>{const c=cs.backgroundColor;return !(!c||c==='transparent'||/rgba\([^)]*,\s*0\)$/.test(c))||cs.backgroundImage!=='none';};
  let t0=0,cur=null;
  document.addEventListener('pointerdown',e=>{
    if(e.button>0)return;const b=e.target.closest(SEL);if(!b||b.disabled||b.closest('nav.tabs')||b.matches('.fab,input,select,textarea'))return;
    cur=b;t0=performance.now();b.classList.add('premuto');if(ridotte())return;
    const r=b.getBoundingClientRect(),cs=getComputedStyle(b);if(r.width<8||r.height<8)return;
    const riga=r.width>=innerWidth*0.8&&!pieno(cs);b.classList.toggle('rigaTocco',riga);
    if(cs.position==='static')b.style.position='relative';
    let st=b.querySelector(':scope>.stratoTocco');if(!st){st=document.createElement('span');st.className='stratoTocco';st.setAttribute('aria-hidden','true');b.append(st);}
    const g=document.createElement('span');
    if(riga){g.className='scia';}
    else{g.className='goccia-tocco';g.style.left=(e.clientX-r.left)+'px';g.style.top=(e.clientY-r.top)+'px';g.style.setProperty('--k',Math.ceil(Math.hypot(r.width,r.height)/6));}
    st.append(g);setTimeout(()=>g.remove(),riga?660:560);
  },{passive:true,capture:true});
  // l'HTML di un pezzo senza i segni della pressione (classi, strato, position messa qui): serve a chi riscrive solo se l'HTML cambia
  // (fattallega.js segna), se no il pulsante premuto verrebbe riscritto tra la pressione e il rilascio e il tocco andrebbe perso
  window.htmlSenzaTocco=el=>{if(!el.querySelector('.premuto,.stratoTocco,.rigaTocco'))return el.innerHTML;const c=el.cloneNode(true);c.querySelectorAll('.stratoTocco').forEach(x=>x.remove());
    c.querySelectorAll('.premuto,.rigaTocco').forEach(x=>{x.classList.remove('premuto','rigaTocco');if(!x.classList.length)x.removeAttribute('class');if(x.style.position==='relative'){x.style.removeProperty('position');if(!x.getAttribute('style'))x.removeAttribute('style');}});return c.innerHTML;};
  const su=()=>{const b=cur;if(!b)return;cur=null;setTimeout(()=>b.classList.remove('premuto'),Math.max(0,140-(performance.now()-t0)));};
  for(const t of ['pointerup','pointercancel'])document.addEventListener(t,su,{passive:true,capture:true});
  // la ✕ dei fogli: prima la pressione, poi chiude (≈180 ms)
  document.addEventListener('click',e=>{
    const x=e.target.closest('.sheethead .x');if(!x||x._dopo||ridotte()||!e.isTrusted)return;
    e.stopImmediatePropagation();e.preventDefault();x.classList.add('premuto');
    setTimeout(()=>{x._dopo=true;try{x.click();}finally{x._dopo=false;x.classList.remove('premuto');}},180);
  },true);
})();

// ================= 65 · A4: conferme col tondo verde (riquadri 5 e 45) =================
// Dopo un salvataggio riuscito il pulsante si stringe in un tondo verde con la spunta che si disegna, fa un piccolo battito e dopo
// 1,2 s sparisce. Giro 2 (02 B1): nel foglio il tondo resta dentro il foglio al posto del pulsante. La logica dei salvataggi non
// cambia: quando il foglio vero si chiude, al suo posto resta per 650 ms una copia ferma (senza id, inerte) con il tondo che si
// disegna, poi la copia scende; l'avviso «✓ …» parte quando è giù (gli errori no, quelli subito). Riquadro 5 (pulsante principale di un foglio): diventa verde e si stringe a 52 px in 400 ms. Riquadro 45
// («Segna entrati»): il verde lo riempie da sinistra in 280 ms, poi tondo da 44 px in 420 ms con la molla.
(function(){
  const ridotte=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const VERDE='#3f8f5c';
  function verde(r,o){
    if(ridotte()||!r||r.width<10||!Element.prototype.animate)return null;
    const D=o.tondo||52,v=document.createElement('div');v.className='confermaVerde';v.setAttribute('aria-hidden','true');
    Object.assign(v.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',borderRadius:(r.height/2)+'px',background:o.fondo||VERDE,color:o.colore||'#fff'});
    v.innerHTML=`<span class="cvRiempi"></span><span class="cvTesto">${o.testo||''}</span><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 12.5l4 4 8-8.5"/></svg>`;
    (o.dentro||document.body).append(v);
    const x=(r.width-D)/2,y=(r.height-D)/2,giro=`inset(${y}px ${x}px round ${D/2}px)`,pieno=`inset(0px 0px round ${r.height/2}px)`;
    const t0=o.pieno?60:o.riempi?280:200,dS=o.pieno?450:o.riempi?420:400,curva=o.riempi?'cubic-bezier(.34,1.56,.64,1)':'cubic-bezier(.2,.8,.2,1)';
    if(o.pieno)v.querySelector('.cvRiempi').animate([{transform:`scaleX(${o.pieno})`},{transform:'scaleX(1)'}],{duration:60,fill:'forwards'});
    else if(o.riempi)v.querySelector('.cvRiempi').animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:280,easing:'cubic-bezier(.2,.8,.2,1)',fill:'forwards'});
    else v.querySelector('.cvRiempi').animate([{opacity:0},{opacity:1}],{duration:200,fill:'forwards'});
    const tx=v.querySelector('.cvTesto');tx.animate([{color:o.colore||'#fff'},{color:o.colore||'#fff',offset:.45},{color:'#fff',offset:.45},{color:'#fff'}],{duration:o.riempi?200:160,fill:'forwards'}); // giro 2 (02 B2): sul verde sempre bianca
    tx.animate([{opacity:1},{opacity:0}],{duration:200,delay:t0-120,fill:'forwards'});
    v.animate([{clipPath:pieno},{clipPath:giro}],{duration:dS,delay:t0,easing:curva,fill:'forwards'});
    const p=v.querySelector('path'),L=p.getTotalLength?p.getTotalLength():24;p.style.strokeDasharray=L;
    p.animate([{strokeDashoffset:L},{strokeDashoffset:0}],{duration:350,delay:t0+dS*.6,easing:'cubic-bezier(.2,.8,.2,1)',fill:'both'});
    v.animate([{transform:'scale(1)'},{transform:'scale(1.1)'},{transform:'scale(1)'}],{duration:320,delay:t0+dS+150,easing:'cubic-bezier(.2,.8,.2,1)'});
    if(o.ritorna){ // 30 (giro 3, 02 B3): il tondo resta 0,6 s, poi è il pulsante vero che dal tondo torna largo com'era (450 ms)
      const t1=t0+dS+600;setTimeout(()=>{o.ritorna(giro,pieno);v.animate([{opacity:1},{opacity:0}],{duration:120,fill:'forwards'}).finished.then(()=>v.remove(),()=>v.remove());},t1);return v;}
    const fine=t0+dS+1200;v.animate([{opacity:1},{opacity:0}],{duration:250,delay:fine,fill:'forwards'}).finished.then(()=>v.remove(),()=>v.remove());
    return v;}
  window.Conferma={verde};
  // riquadro 5: il pulsante principale di un foglio (in fondo, pieno, non «Elimina» né secondario); se il foglio si chiude entro 1,5 s
  // vuol dire che il salvataggio è riuscito
  let ultimo=null,copia=0,attesa=[],tAttesa=null;
  const PRIMA=650,GIU=320;
  // gli avvisi aspettano finché la copia non è giù (non gli errori); se il foglio non si chiude, partono subito
  const svuota=()=>{clearTimeout(tAttesa);tAttesa=null;const a=attesa;attesa=[];a.forEach(f=>f());};
  const trattieni=ms=>{clearTimeout(tAttesa);tAttesa=setTimeout(svuota,ms);};
  const avvolgi=nome=>{const f=window[nome];if(typeof f!=='function'||f._65)return;const g=function(...a){
      if(nome==='toast'&&a[1]==='err')return f.apply(this,a);
      if(copia||(ultimo&&performance.now()-ultimo.t<1500&&tAttesa)){attesa.push(()=>f.apply(this,a));return;}return f.apply(this,a);};g._65=true;window[nome]=g;};
  document.addEventListener('click',e=>{const b=e.target.closest('.modal .foot .btn:not(.ghost,.danger,.sm),.modal button[id$=Save]:not(.ghost,.danger),.modal button[id$=Ok]:not(.ghost,.danger)');
    if(!b||b.disabled||ridotte())return;const m=b.closest('.modal');const cs=getComputedStyle(b);
    avvolgi('toast');avvolgi('toastAzione');
    const tutti=[...m.querySelectorAll('*')],giri=[];tutti.forEach((x,i)=>{if(x.scrollTop>0)giri.push([i,x.scrollTop]);});
    ultimo={m,b,i:tutti.indexOf(b),giri,r:b.getBoundingClientRect(),t:performance.now(),testo:b.textContent,fondo:cs.backgroundColor,colore:cs.color};
    trattieni(150);},true);
  function scende(u){
    const f=u.m.cloneNode(true);f.hidden=false;f.removeAttribute('id');f.querySelectorAll('[id]').forEach(x=>x.removeAttribute('id'));
    f.classList.add('copia65');f.setAttribute('aria-hidden','true');f.inert=true;
    const o=[...u.m.querySelectorAll('input,textarea,select')],c=[...f.querySelectorAll('input,textarea,select')];
    c.forEach((x,i)=>{if(!o[i])return;if(x.type==='checkbox'||x.type==='radio')x.checked=o[i].checked;else x.value=o[i].value;x.removeAttribute('name');});
    document.body.append(f);
    const tutti=[...f.querySelectorAll('*')];u.giri.forEach(([i,t])=>{if(tutti[i])tutti[i].scrollTop=t;});
    const bc=tutti[u.i],sh=f.querySelector('.sheet')||f.firstElementChild||f;
    if(bc)bc.style.visibility='hidden';
    const rs=sh.getBoundingClientRect(),cs=getComputedStyle(sh);if(cs.position==='static')sh.style.position='relative';
    const v=verde({left:u.r.left-rs.left-parseFloat(cs.borderLeftWidth)+sh.scrollLeft,top:u.r.top-rs.top-parseFloat(cs.borderTopWidth)+sh.scrollTop,width:u.r.width,height:u.r.height},{tondo:52,testo:u.testo.replace(/[<&]/g,''),fondo:u.fondo,colore:u.colore,dentro:sh});
    if(v)v.style.position='absolute';
    copia++;trattieni(PRIMA+GIU+60);
    setTimeout(()=>{const fondo=getComputedStyle(f).backgroundColor;
      f.animate([{backgroundColor:fondo},{backgroundColor:'transparent'}],{duration:GIU,fill:'forwards'});
      sh.animate([{transform:'translateY(0)'},{transform:`translateY(${Math.max(innerHeight-rs.top,rs.height)+20}px)`}],{duration:GIU,easing:'cubic-bezier(.4,0,1,1)',fill:'forwards'})
        .finished.finally(()=>{f.remove();copia--;if(!copia)svuota();});},PRIMA);}
  new MutationObserver(ls=>{for(const l of ls){const m=l.target;if(!ultimo||ultimo.m!==m||!m.hidden)continue;
      if(performance.now()-ultimo.t<1500){const u=ultimo;ultimo=null;scende(u);}}})
    .observe(document.body,{subtree:true,attributes:true,attributeFilter:['hidden']});
  // riquadro 30 (giro 2, 02): i pulsanti del PDF (Scarica e Manda). Il pulsante toccato si riempie di verde da sinistra mentre il PDF
  // si prepara (al posto della finestra «Preparo il PDF…»), quando ha finito diventa il tondo verde con la spunta, resta 0,6 s e si
  // riapre com'era. Con un errore il riempimento sparisce e resta l'avviso d'errore.
  const PDF='[data-pdf],[data-inv],[data-pdfp],[data-invo],[data-pdfore],#pdfAnno,#pdfAnnoInv';
  let tPdf=null,lav=null;
  document.addEventListener('click',e=>{const b=e.target.closest(PDF);if(!b||b.disabled||ridotte()||!Element.prototype.animate)return;const cs=getComputedStyle(b);
    avvolgi('toast');avvolgi('toastAzione');
    const at=['data-pdf','data-inv','data-pdfp','data-invo','data-pdfore'].find(x=>b.hasAttribute(x)),sel=at?`[${at}="${CSS.escape(b.getAttribute(at))}"]`:'#'+CSS.escape(b.id);
    tPdf={sel,r:b.getBoundingClientRect(),t:performance.now(),testo:b.textContent.replace(/[<&]/g,''),fondo:cs.backgroundColor==='rgba(0, 0, 0, 0)'?getComputedStyle(document.body).backgroundColor:cs.backgroundColor,colore:cs.color};
    avvolgiBusy();},true);
  function avvolgiBusy(){const f=window.busy;if(typeof f!=='function'||f._65)return;
    const g=function(on,msg){
      if(on&&tPdf&&performance.now()-tPdf.t<400&&!lav){const u=tPdf;tPdf=null;lav=inizia(u);return;}
      if(!on&&lav){const l=lav;lav=null;copia++;setTimeout(()=>finisci(l),30);return f.call(this,on,msg);} // l'avviso aspetta il tondo
      return f.call(this,on,msg);};
    g._65=true;window.busy=g;
    const t=window.toast;if(typeof t==='function'&&!t._pdf65){const h=function(m,k,...a){if(k==='err'&&lav)lav.errore=true;return t.call(this,m,k,...a);};h._pdf65=true;h._65=t._65;window.toast=h;}}
  // il pulsante vero resta nascosto (anche se la pagina lo ridisegna) finché il tondo non torna pulsante: niente «Sca✓DF»
  const nascondi=sel=>{const st=document.createElement('style');st.textContent=`${sel}{visibility:hidden!important}`;document.head.append(st);return st;};
  function inizia(u){const r=u.r,v=document.createElement('div');u.st=nascondi(u.sel);v.className='confermaVerde lavora65';v.setAttribute('aria-hidden','true');
    Object.assign(v.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',borderRadius:(r.height/2)+'px',background:u.fondo,color:u.colore,pointerEvents:'auto'});
    {const b=document.querySelector(u.sel);if(b){const c=getComputedStyle(b);v.style.font=c.font;v.style.letterSpacing=c.letterSpacing;}} // stessa scritta del pulsante
    v.innerHTML=`<span class="cvRiempi"></span><span class="cvTesto">${u.testo}</span>`;document.body.append(v);
    const a=v.querySelector('.cvRiempi').animate([{transform:'scaleX(0)'},{transform:'scaleX(.92)'}],{duration:1200,easing:'cubic-bezier(.2,.8,.2,1)',fill:'forwards'});
    v.querySelector('.cvTesto').animate([{color:u.colore},{color:'#fff'}],{duration:600,fill:'forwards'});
    return {u,v,a,errore:false};}
  function finisci(l){const k=l.a.effect.getComputedTiming().progress||0;
    const via=()=>{copia--;if(!copia)svuota();};
    if(l.errore){via();l.u.st.remove();l.v.animate([{opacity:1},{opacity:0}],{duration:200,fill:'forwards'}).finished.then(()=>l.v.remove(),()=>l.v.remove());return;}
    const torna=(giro,pieno)=>{l.u.st.remove();const b=document.querySelector(l.u.sel);if(!b||!b.animate)return;
      // il pulsante vero parte verde e senza scritta (è lui il tondo), poi si allarga e riprende il suo colore e «Scarica PDF»
      const cs=getComputedStyle(b);b.animate([{clipPath:giro},{clipPath:pieno}],{duration:450,easing:'cubic-bezier(.34,1.56,.64,1)'});
      b.animate([{backgroundColor:VERDE,color:'transparent'},{offset:.35,backgroundColor:VERDE,color:'transparent'},{backgroundColor:cs.backgroundColor,color:cs.color}],{duration:450,easing:'ease-out'});};
    if(!verde(l.u.r,{tondo:Math.min(52,l.u.r.height),pieno:Math.max(.05,.92*k),ritorna:torna,testo:l.u.testo,fondo:l.u.fondo,colore:'#fff'}))l.u.st.remove();
    setTimeout(via,60+450+600+300);
    setTimeout(()=>l.v.remove(),40);}
  // riquadro 45: «Segna entrati» (Progetti) si riempie di verde e diventa il tondo con la spunta
  document.addEventListener('click',e=>{const b=e.target.closest('[data-pag]');if(!b)return;const cs=getComputedStyle(b);
    verde(b.getBoundingClientRect(),{tondo:44,riempi:true,testo:b.textContent.replace(/[<&]/g,''),fondo:cs.backgroundColor==='rgba(0, 0, 0, 0)'?getComputedStyle(document.body).backgroundColor:cs.backgroundColor,colore:cs.color});},true);
})();

// ================= 65 · riquadri 14 e 21 =================
(function(){
  const ridotte=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 14: la pagina nuova entra dal lato della voce toccata nella barra (24 px, 320 ms); la cascata parte come oggi
  const ORD=[...document.querySelectorAll('nav.tabs button[data-tab]')].map(b=>b.dataset.tab);let prima=typeof tab==='string'?tab:'';
  document.querySelector('nav.tabs')?.addEventListener('click',e=>{const b=e.target.closest('button[data-tab]');if(!b||ridotte())return;
    const da=ORD.indexOf(typeof tab==='string'?tab:prima),a=ORD.indexOf(b.dataset.tab);prima=b.dataset.tab;if(da<0||a<0||da===a)return;
    requestAnimationFrame(()=>{const s=document.getElementById('v-'+b.dataset.tab);if(!s)return;s.classList.remove('entraDx','entraSx');void s.offsetWidth;
      s.classList.add(a>da?'entraDx':'entraSx');setTimeout(()=>s.classList.remove('entraDx','entraSx'),360);});},true);
  // 21: aprendo «Turni di …» i turni scendono uno dopo l'altro (300 ms, uno ogni 50 ms)
  document.addEventListener('toggle',e=>{const d=e.target;if(!(d instanceof HTMLDetailsElement)||!d.open||ridotte()||!d.closest('.srTurni'))return;
    [...d.children].filter(x=>x.tagName!=='SUMMARY').forEach((x,i)=>{const r=[...x.children].length>2?[...x.children]:[x];
      r.forEach((y,j)=>y.animate([{opacity:0,transform:'translateY(-8px)'},{opacity:1,transform:'none'}],{duration:300,delay:(i+j)*50,easing:'cubic-bezier(.2,.8,.2,1)',fill:'backwards'}));});},true);
})();

// ================= 65 · riquadri 25, 28, 42 =================
(function(){
  const ridotte=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  let punto=null;document.addEventListener('pointerdown',e=>{punto={x:e.clientX,y:e.clientY,t:performance.now()};},{capture:true,passive:true});
  // 25: cambiando tema il nuovo si allarga a cerchio dal punto toccato fino a coprire lo schermo (550 ms, morbido)
  if(typeof applyTema==='function'){const orig=applyTema;
    applyTema=function(){const r=document.documentElement,prima=r.dataset.theme||'';
      if(ridotte()||!document.startViewTransition||!punto||performance.now()-punto.t>1500){return orig.apply(this,arguments);}
      const {x,y}=punto;punto=null;let fatto=false;
      const vt=document.startViewTransition(()=>{orig();fatto=true;});
      vt.ready.then(()=>{const R=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
        r.animate({clipPath:[`circle(0px at ${x}px ${y}px)`,`circle(${R}px at ${x}px ${y}px)`]},{duration:550,easing:'cubic-bezier(.2,.8,.2,1)',pseudoElement:'::view-transition-new(root)'});}).catch(()=>{});};}
  // 28: «Ho capito» mostra la pressione, dopo 180 ms il riquadro sbiadisce e si rimpicciolisce un poco (200 ms), poi lo spazio si
  // chiude (400 ms, dopo 120 ms) e solo alla fine si segna come letto
  document.addEventListener('click',e=>{const x=e.target.closest('button');if(!x||x._dopo||!e.isTrusted||ridotte()||!/^Ho capito$/.test(x.textContent.trim()))return;
    const box=x.closest('.note,[role=note],.occavv,.sbbox');if(!box||box.closest('#dlg'))return;
    e.stopImmediatePropagation();e.preventDefault();x.classList.add('premuto');const h=box.offsetHeight;
    box.animate([{opacity:1,transform:'none'},{opacity:0,transform:'scale(.97)'}],{duration:200,delay:180,easing:'cubic-bezier(.2,.8,.2,1)',fill:'forwards'});
    const cs=getComputedStyle(box);
    box.animate([{height:h+'px',marginTop:cs.marginTop,marginBottom:cs.marginBottom,paddingTop:cs.paddingTop,paddingBottom:cs.paddingBottom},{height:'0px',marginTop:'0px',marginBottom:'0px',paddingTop:'0px',paddingBottom:'0px'}],
      {duration:400,delay:500,easing:'cubic-bezier(.2,.8,.2,1)',fill:'forwards'}).finished.then(()=>{x._dopo=true;try{x.click();}finally{x._dopo=false;x.classList.remove('premuto');box.getAnimations().forEach(a=>a.cancel());box.style.overflow='';}});
    box.style.overflow='hidden';},true);
})();
