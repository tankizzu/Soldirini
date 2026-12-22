'use strict';
// 55 · Stile «Scena» S2: il disegno animato in cima al Riepilogo (02, consegne/02-stile-scena-modifiche-2026-12-18.md §2 e §9).
// Forme, stagioni, molla e cerchio sono quelli del prototipo approvato da Ste (stile-scena/prototipo-scena.html, Kit.Scena).
// Solo disegno: nessun conto qui dentro. Con «riduci animazioni» la scena si disegna una volta sola e la cifra compare subito.
(()=>{
const fermo=matchMedia('(prefers-reduced-motion: reduce)');
// forme: x = contesto, w/h = misure, t = tempo, L = livello 0..1, C = [fondo, medio, chiaro], a = quanto si muove la molla
const FORME={
  sole(x,w,h,t,L,C){const R=w*(.16+.5*L);[[1.45,C[1],.55],[1.18,C[1],1],[.8,C[2],1]].forEach(([k,c,o],i)=>{x.globalAlpha=o;x.fillStyle=c;x.beginPath();x.arc(w*.8,h*.36,R*k*(1+.018*Math.sin(t*1.5-i*.9)),0,7);x.fill();});x.globalAlpha=1;},
  onde(x,w,h,t,L,C,a){for(let s=0;s<2;s++){const y=h*(1-(.16+.66*L))+s*16,A=6+a*14;x.fillStyle=C[s+1];x.beginPath();x.moveTo(0,h+2);for(let i=0;i<=w+4;i+=4)x.lineTo(i,y+A*(Math.sin(i/w*7.5+t*(1.25+s*.35)+s*2)+.45*Math.sin(i/w*15-t*1.7+s)));x.lineTo(w+4,h+2);x.fill();}},
  fiamme(x,w,h,t,L,C,a){for(let s=0;s<2;s++){const n=s?5:4,W=w/n*(s?.8:1.16),H=h*(.1+.62*L)*(s?.66:1);x.fillStyle=C[s+1];for(let k=0;k<=n;k++){const cx=w/n*(k+(s?0:.5)),al=H*(.68+.32*Math.abs(Math.sin(k*1.9+1+s)))*(1+.07*Math.sin(t*(2.6+k%3*.5)+k*2.1))*(1+a*.12),sw=W*.14*Math.sin(t*1.7+k*1.3+s),b=h+4,y=b-al;x.beginPath();x.moveTo(cx+sw,y);x.bezierCurveTo(cx+sw*.4+W*.06,y+al*.3,cx+W*.56,y+al*.42,cx+W*.5,y+al*.76);x.bezierCurveTo(cx+W*.46,y+al*.95,cx+W*.3,b,cx+W*.3,b);x.lineTo(cx-W*.3,b);x.bezierCurveTo(cx-W*.3,b,cx-W*.46,y+al*.95,cx-W*.5,y+al*.76);x.bezierCurveTo(cx-W*.54,y+al*.5,cx-W*.12+sw*.5,y+al*.36,cx+sw,y);x.fill();}}},
  anelli(x,w,h,t,L,C,a){x.lineWidth=h*.055;for(let i=4;i>=0;i--){const R=h*(.1+i*.13)*(.7+.75*L)*(1+.015*Math.sin(t*1.6-i*.8)+a*.04);x.strokeStyle=C[i%2+1];x.beginPath();x.arc(w*.86,h*.62,R,0,7);x.stroke();}},
  monete(x,w,h,t,L,C,a){const cw=Math.min(w*.2,90),ch=cw*.26,xs=[.58,.76,.93],hs=[.55,1,.75];xs.forEach((px,k)=>{const n=Math.max(2,Math.round(hs[k]*(4+L*12)));for(let j=0;j<n;j++){const y=h*.97-j*ch*.62-Math.sin(t*1.4+k+j*.25)*a*4;x.fillStyle=C[1];x.beginPath();x.ellipse(w*px,y+ch*.18,cw*.5,ch*.5,0,0,7);x.fill();x.fillStyle=C[2];x.beginPath();x.ellipse(w*px,y,cw*.5,ch*.5,0,0,7);x.fill();}});}};
// 66 (tela R10, riquadro 13): le onde in fondo alla scena si muovono piano, sempre (un giro in circa 12 s), e non dipendono dalla cifra.
// La cresta sta 72 px sopra il fondo della scena (336 di 408 nel Riepilogo, 481 di 553 nel Calendario); il corpo sfuma con la
// sfumatura di 64 px che la scena ha già in fondo, le creste restano piene. t = secondi; C = [fondo, medio, chiaro].
function onde(x,w,H,t,C){const k=t*.52;for(let s=0;s<2;s++){const y0=H-72+s*16;x.fillStyle=C[s+1];x.beginPath();x.moveTo(0,H+2);
  for(let i=0;i<=w+3;i+=3)x.lineTo(i,y0+6*(Math.sin(i/w*7.5+s*2+k*(s?1.25:1))+.45*Math.sin(i/w*15+s-k*.8)));x.lineTo(w+3,H+2);x.closePath();x.fill();}}
// stagioni: [fondo, medio, chiaro]. Marzo e giugno sono mesi di passaggio: sfumatura a 160°, il primo colore pieno fino al 30%
const STAG={inverno:{nome:'Inverno',t:['#cfe0ee','#adc8de','#e4eef6']},primavera:{nome:'Primavera',t:['#cde7c0','#a9d398','#e2f1da']},
  estate:{nome:'Estate',t:['#f6d77a','#ecc04f','#fae6a8']},autunno:{nome:'Autunno',t:['#e6d3bb','#d3b591','#f0e4d3']}};
const MESE_ST=[['inverno'],['inverno'],['inverno','primavera'],['primavera'],['primavera'],['primavera','estate'],['estate'],['estate'],['autunno'],['autunno'],['autunno'],['inverno']];
const hx=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),mix=(a,b,p=.5)=>'#'+hx(a).map((v,i)=>Math.round(v+(hx(b)[i]-v)*p).toString(16).padStart(2,'0')).join('');
// 62 (tela R9): nel tema scuro la scena tiene il colore della stagione ×0,8 (inverno #a6b3be), con le scritte scure dentro
const buio=()=>{const r=document.documentElement;return r.dataset.theme==='dark'||(!r.dataset.theme&&matchMedia('(prefers-color-scheme: dark)').matches);};
const x8=c=>'#'+hx(c).map(v=>Math.round(v*.8).toString(16).padStart(2,'0')).join('');
// m = 0..11
function tinteMese(m){const [a,b]=MESE_ST[m],k=buio()?x8:c=>c,A=STAG[a].t.map(k);if(!b)return {tinte:A,med:A[0]};const B=STAG[b].t.map(k);return {tinte:A.map((c,i)=>i?mix(c,B[i]):A[0]),grad:[A[0],B[0]],gA:A,gB:B,med:mix(A[0],B[0])};}
const nomeStag=m=>MESE_ST[m].map(k=>STAG[k].nome).join(' → ');
const sfondoMese=m=>{const x=tinteMese(m);return x.grad?`linear-gradient(160deg,${x.grad[0]} 0%,${x.grad[0]} 30%,${x.grad[1]} 100%)`:x.tinte[0];};

// la scena: argomenti A = {chiave:{forma, tinte, grad?}}; livello con la molla (rigidità 95, smorzamento 11); cambio a cerchio in 550 ms
class Scena{
  constructor(c,A,primo){Object.assign(this,{c,A,x:c.getContext('2d'),tipo:primo,prima:null,r:1,l:0,v:0,m:0,t:0,vis:true});
    this.ro=new ResizeObserver(()=>this.misura());this.ro.observe(c);
    this.io=new IntersectionObserver(e=>{this.vis=e[e.length-1].isIntersecting;this.vai();});this.io.observe(c);
    this.onv=()=>this.vai();document.addEventListener('visibilitychange',this.onv);this.misura();}
  chiudi(){this.morta=true;cancelAnimationFrame(this.id);this.ro.disconnect();this.io.disconnect();document.removeEventListener('visibilitychange',this.onv);}
  misura(){const d=Math.min(2,devicePixelRatio||1),r=this.c.getBoundingClientRect();if(!r.width)return;this.w=r.width;this.h=r.height;
    this.c.width=Math.round(r.width*d);this.c.height=Math.round(r.height*d);this.x.setTransform(d,0,0,d,0,0);this.disegna();}
  livello(m){this.m=Math.max(0,Math.min(1,m||0));if(fermo.matches){this.l=this.m;this.v=0;this.disegna();}else this.vai();}
  cambia(t,da){if(t===this.tipo)return;this.prima=this.tipo;this.lp=this.l;this.tipo=t;this.l=this.v=0;this.da=da||[this.w/2,0];this.r=fermo.matches?1:0;
    if(fermo.matches)this.l=this.m;this.vai();this.disegna();}
  vai(){if(this.morta||this.id||!this.vis||document.hidden||fermo.matches)return;let u=0;
    const giro=n=>{this.id=0;if(this.morta||!this.vis||document.hidden)return;this.id=requestAnimationFrame(giro);if(!u){u=n;return;}
      const dt=Math.min(.05,(n-u)/1000),mosso=Math.abs(this.m-this.l)>.002||Math.abs(this.v)>.01||this.r<1;if(!mosso&&dt<.03)return;u=n;this.t+=dt;
      for(let k=0;k<2;k++){const h=dt/2;this.v+=((this.m-this.l)*95-this.v*11)*h;this.l+=this.v*h;}
      if(this.r<1)this.r=Math.min(1,this.r+dt/.55);this.disegna();};
    this.id=requestAnimationFrame(giro);}
  disegna(){if(!this.w)return;const x=this.x;x.clearRect(0,0,this.w,this.h);
    if(this.r<1&&this.prima&&this.A[this.prima]){this.quadro(this.prima,this.lp);x.save();x.beginPath();x.arc(...this.da,Math.hypot(this.w,this.h)*1.05*(1-Math.pow(1-this.r,3)),0,7);x.clip();this.quadro(this.tipo,this.l);x.restore();}
    else this.quadro(this.tipo,this.l);}
  quadro(k,l){const a=this.A[k],x=this.x;if(!a)return;let C=a.tinte;
    if(a.grad){const sf=i=>{const g=x.createLinearGradient(0,0,this.w,this.h);g.addColorStop(0,a.gA[i]);g.addColorStop(.3,a.gA[i]);g.addColorStop(1,a.gB[i]);return g;};C=[0,1,2].map(sf);}
    x.fillStyle=C[0];x.fillRect(0,0,this.w,this.h);
    // 66 (R10): le onde non stanno nella fascia delle forme. Giro 2 (02, domanda 4): nel chiaro si fermano alla linea (C3);
    // nello scuro la linea non c'è (D1 della 63.1) e sfumano nel fondo con la scena
    if(a.forma==='onde'){if(buio())onde(x,this.w,this.h,this.t,C);else{x.save();x.beginPath();x.rect(0,0,this.w,Math.round(this.h*FINE));x.clip();onde(x,this.w,this.h,this.t,C);x.restore();}return;}
    // 60 (tela di Ste 21/12, «spostala qui in basso»): la forma si muove nella parte bassa della scena, sotto la cifra e il confronto
    const y0=Math.round(this.h*BANDA),hb=Math.round(this.h*FINE)-y0; // 61 (revisione 02, C3): le forme finiscono alla linea, non scendono sotto le righe
    x.save();x.beginPath();x.rect(0,y0,this.w,hb);x.clip();x.translate(0,y0);
    FORME[a.forma](x,this.w,hb,this.t,Math.max(0,l),C,Math.min(1,Math.abs(this.v)*1.2));x.restore();}}

// 60: da dove parte la fascia delle forme (scena alta 408: circa 290 px, sotto il confronto)
const BANDA=.79,FINE=366/408; // 61 (02, C3): la fascia va da circa 322 alla linea a 366 e lì si ferma; sotto, la scena sfuma senza forme
// la cifra scorre fino al valore nuovo in 520 ms (curva 1 − (1 − k)⁴); con «riduci animazioni» compare subito
function conta(el,a,f){const da=+el.dataset.v||0;if(da===a&&el.dataset.v!=null&&el.textContent)return; /* stesso valore: lascia finire la corsa in atto */el.dataset.v=a;cancelAnimationFrame(el.giro);if(fermo.matches||da===a){el.textContent=f(a);return;}
  const t0=performance.now(),p=n=>{const k=Math.min(1,(n-t0)/520);el.textContent=f(k<1?da+(a-da)*(1-Math.pow(1-k,4)):a);if(k<1)el.giro=requestAnimationFrame(p);};el.giro=requestAnimationFrame(p);}

window.ScenaRie={Scena,FORME,STAG,tinteMese,nomeStag,sfondoMese,conta,fermo};
// 62 (R9): se il telefono passa al tema scuro (o torna chiaro) con l'app aperta, scena e stagione si ridisegnano con le tinte giuste
try{matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{try{if(typeof render==='function')render();}catch(e){}});}catch(e){}

// 56 · Stile «Scena» S3 (02 §7): nel Calendario la fascia in alto prende il colore della stagione del mese mostrato
// (stessa tabella della scena; marzo e giugno sfumati) e sotto il titolo c'è il nome della stagione («Inverno → Primavera»)
function calStag(){const f=document.getElementById('calStag'),n=document.getElementById('stNome');if(!f||typeof cur!=='string')return;
  const m=+cur.slice(5,7)-1;if(!(m>=0&&m<12))return;const x=tinteMese(m);
  f.style.background=x.grad?sfondoMese(m):'';f.style.backgroundColor=x.grad?'':x.tinte[0];f.dataset.stagione=nomeStag(m);if(n)n.textContent=nomeStag(m);calOnde(f,m);}
// 66 (tela R10): anche nel Calendario le onde in fondo alla fascia, coi colori della stagione del mese mostrato.
// Un canvas dietro la griglia; si muove solo se la fascia si vede, la pagina è aperta e il telefono non chiede «riduci animazioni».
const CO={c:null,x:null,w:0,h:0,t:0,id:0,u:0,vis:true,m:-1};
function calOnde(f,m){if(!CO.c){CO.c=document.createElement('canvas');CO.c.className='calOnde';CO.c.setAttribute('aria-hidden','true');CO.x=CO.c.getContext('2d');
    new ResizeObserver(()=>{coMisura();coDisegna();}).observe(f);new IntersectionObserver(e=>{CO.vis=e[e.length-1].isIntersecting;coVai();}).observe(f);
    document.addEventListener('visibilitychange',coVai);fermo.addEventListener?.('change',coVai);}
  if(CO.c.parentNode!==f)f.prepend(CO.c);CO.m=m;coMisura();coDisegna();coVai();}
function coMisura(){const r=CO.c.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);if(!r.width)return;if(CO.w===r.width&&CO.h===r.height)return;
  CO.w=r.width;CO.h=r.height;CO.c.width=Math.round(r.width*d);CO.c.height=Math.round(r.height*d);CO.x.setTransform(d,0,0,d,0,0);}
function coDisegna(){if(!CO.w||CO.m<0)return;const x=CO.x,T=tinteMese(CO.m);x.clearRect(0,0,CO.w,CO.h);let C=T.tinte;
  if(T.grad){const sf=i=>{const g=x.createLinearGradient(0,0,CO.w,CO.h);g.addColorStop(0,T.gA[i]);g.addColorStop(.3,T.gA[i]);g.addColorStop(1,T.gB[i]);return g;};C=[0,1,2].map(sf);}
  onde(x,CO.w,CO.h,CO.t,C);}
function coVai(){if(CO.id||!CO.c||!CO.c.isConnected||!CO.vis||document.hidden||fermo.matches)return;CO.u=0;
  const giro=n=>{CO.id=0;if(!CO.c.isConnected||!CO.vis||document.hidden||fermo.matches)return;CO.id=requestAnimationFrame(giro);
    if(!CO.u){CO.u=n;return;}const dt=(n-CO.u)/1000;if(dt<.03)return;CO.u=n;CO.t+=Math.min(.05,dt);if(!CO.c.getClientRects().length)return;coMisura();coDisegna();};
  CO.id=requestAnimationFrame(giro);}
if(typeof renderCal==='function'){const _renderCal=renderCal;renderCal=function(){_renderCal();calStag();};calStag();}
})();
