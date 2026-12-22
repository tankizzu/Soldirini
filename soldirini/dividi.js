'use strict';
// ================= Soldirini 37 · S1: finestra «Dividi la spesa» (02 consegne/02-scontrino-prodotti.md §3-4; 03 P1-P8) =================
// Si apre dalla finestra «Nuova spesa da confermare» (veloce.js) dopo la lettura dello scontrino. Le righe dei prodotti vivono SOLO
// nella variabile R di questa finestra; la finestra si crea quando si apre e si toglie dal DOM quando si chiude (P1), in un finally.
// Nomi dei prodotti solo come testo (esc), tagliati a 40 caratteri (P5); niente console, niente toast con le righe (P3);
// campi senza name e con autocomplete="off" (P2). Si salvano solo spese normali, una per categoria, con il negozio della banca (P6).
(function(g){
const $d=id=>document.getElementById(id);
const r2=v=>Math.round(v*100)/100;
const fmt=v=>eur(v);
let R=null,O=null,aperta=new Set(),modifica=null; // R: righe · O: opzioni dell'apertura · aperta: parti aperte · modifica: riga in modifica
// categorie delle spese giornaliere: pronte (l'ultima è «Altro») e scelte proprie
function cats(){const C=g.CATS_SPESE||[],S=g.Scelte?Scelte.elenco('spese'):[];
  return [...C.slice(0,-1).map(c=>({k:c[0],ico:c[1],nome:c[2]})),...S.map(s=>({k:'sc:'+s.id,ico:s.ico&&s.ico!=='•'?s.ico:'🏷️',nome:s.nome})),...C.slice(-1).map(c=>({k:c[0],ico:'•',nome:c[2]}))];}
const cat=k=>cats().find(c=>c.k===k)||{k,ico:'•',nome:'Altro'};
const opzioni=sel=>cats().map(c=>`<option value="${esc(c.k)}"${c.k===sel?' selected':''}>${esc(c.ico!=='•'?c.ico+' '+c.nome:c.nome)}</option>`).join('');
const GIORNI=['domenica','lunedì','martedì','mercoledì','giovedì','venerdì','sabato'],MESI=['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];
const giorno=d=>{const x=new Date(Date.UTC(+d.slice(0,4),+d.slice(5,7)-1,+d.slice(8,10)));return `${GIORNI[x.getUTCDay()]} ${+d.slice(8,10)} ${MESI[+d.slice(5,7)-1]}`;};

function crea(){const m=document.createElement('div');m.className='modal';m.id='dvModal';
  m.innerHTML=`<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="dvTit">
  <div class="sheethead"><h2 id="dvTit">Dividi la spesa</h2><button class="x" id="dvClose" aria-label="Chiudi senza salvare">×</button></div>
  <div class="dvcorpo"><p class="muted sm" id="dvNeg"></p><p class="dvcifra"><b id="dvImp"></b> <span class="muted">dalla banca</span></p>
    <div class="dvbarra" id="dvBarra" aria-hidden="true"></div><div id="dvStato"></div><div id="dvParti"></div></div>
  <div class="vcavv" id="dvDoppio" hidden><span id="dvDoppioT"></span><div class="foot"><button type="button" class="btn ghost" id="dvDopNo">Annulla</button><button type="button" class="btn" id="dvDopSi">Segna lo stesso</button></div></div>
  <div class="dvpiede" id="dvPiede"><button type="button" class="btn" id="dvOk"></button><button type="button" class="btn link" id="dvUna">Salva come una spesa sola</button></div></div>`;
  document.body.appendChild(m);
  $d('dvClose').onclick=()=>chiudi();
  m.addEventListener('click',e=>{if(e.target===m)chiudi();});
  $d('dvOk').onclick=()=>salva(false);$d('dvDopSi').onclick=()=>salva(true);
  $d('dvDopNo').onclick=()=>{$d('dvDoppio').hidden=true;$d('dvPiede').hidden=false;};
  $d('dvUna').onclick=()=>{const una=O&&O.una;chiudi();if(una)una();};
  $d('dvParti').addEventListener('click',clic);$d('dvParti').addEventListener('change',cambia);
  $d('dvParti').addEventListener('toggle',e=>{const d=e.target.closest&&e.target.closest('details[data-parte]');if(d){if(d.open)aperta.add(d.dataset.parte);else aperta.delete(d.dataset.parte);}},true);
  return m;}

// o = {imp, dove, data, catSpesa, tot, righe, salva(parti), una(), doppione(imp,data,dove) → testo o ''}
function apri(o){chiudi(true);O=o;R=Prodotti.prepara(o.righe,o.catSpesa,g.Scelte?Scelte.elenco('spese'):[]);aperta=new Set();modifica=null;
  const m=crea();$d('dvNeg').textContent=`${o.dove?o.dove+' · ':''}${giorno(o.data)}`;$d('dvImp').textContent=fmt(o.imp);
  disegna();m.hidden=false;document.body.classList.add('noscroll');m.querySelector('.sheet').scrollTop=0;escono();}
// 66.1 (riquadro 32, 02): all'apertura le parti escono dalla spesa con la molla, una ogni 90 ms (450 ms). Solo la prima volta.
// C2 di 02 (giro 2): partono a foglio arrivato (scSale del foglio, 480 ms in scena.css), se no il movimento si perde nella salita.
const FOGLIO_SALE=480;
function escono(){if(matchMedia('(prefers-reduced-motion: reduce)').matches||!Element.prototype.animate)return;
  [...$d('dvParti').children].forEach((x,k)=>x.animate([{opacity:0,transform:`translateY(${-24-8*k}px) scale(.96)`},{opacity:1,transform:'none'}],{duration:450,delay:FOGLIO_SALE+k*90,easing:'cubic-bezier(.34,1.56,.64,1)',fill:'backwards'}));}
// P1: righe a null e finestra tolta dal DOM, sempre
function chiudi(silenzioso){try{R=null;O=null;modifica=null;aperta=new Set();}
  finally{const m=$d('dvModal');if(m)m.remove();
    if(!silenzioso&&[...document.querySelectorAll('.modal')].every(x=>x.hidden))document.body.classList.remove('noscroll');}}

const COL=['var(--dv0)','var(--dv1)','var(--dv2)','var(--dv3)','var(--dv4)','var(--dv5)'];
function disegna(){if(!R||!O)return;const D=Prodotti.dividi(R,O.imp,O.tot,O.catSpesa);
  // barra divisa: un tratto per parte, «Il resto» grigio
  const tratti=[];D.parti.forEach((p,i)=>{const v=p.cat===O.catSpesa?p.importo-D.resto:p.importo;if(v>0)tratti.push(`<i style="flex:${v};background:${COL[i%COL.length]}"></i>`);});
  if(D.resto>0)tratti.push(`<i style="flex:${D.resto};background:var(--line)"></i>`);$d('dvBarra').innerHTML=tratti.join('');
  const tot=O.tot,S={S1:`<p class="dvok">✓ Lo scontrino torna con la banca.</p>`,
    S2:`<div class="vcavv">⚠ Lo scontrino è di ${fmt(tot||0)}, la banca ${fmt(O.imp)}. È lo scontrino giusto? Se vai avanti vale la cifra della banca.</div>`,
    S3:`<div class="vcavv">⚠ Le righe fanno ${fmt(D.somma)}, lo scontrino ${fmt(tot!=null?tot:O.imp)}. Controlla quelle in arancione: la differenza va in «Il resto».</div>`,
    S4:`<div class="vcavv">⚠ Le righe fanno più della spesa: ${fmt(D.somma)} su ${fmt(O.imp)}. Correggi un prezzo o togli una riga.</div>`};
  $d('dvStato').innerHTML=S[D.stato];
  $d('dvParti').innerHTML=D.parti.map((p,i)=>parte(p,i,D)).join('');
  const n=D.parti.filter(p=>p.importo>0).length;$d('dvOk').textContent=n>1?`Salva ${n} spese`:'Salva la spesa';$d('dvOk').disabled=!D.ok;}
function parte(p,i,D){const c=cat(p.cat),sp=p.cat===O.catSpesa,righe=p.righe.filter(x=>x.tipo==='p');
  const inc=righe.filter(x=>x.incerta).length,sub=`${righe.length} ${righe.length===1?'prodotto':'prodotti'}${inc?` · <span class="dvw">${inc} da controllare</span>`:''}`;
  const dicui=sp?Object.entries(p.gruppi).map(([k,v])=>{const I=Prodotti.INFO[k];return `<div class="dvdicui"><span>di cui ${I.ico} ${esc(I.nome)} ${fmt(v)}</span><label class="dvsposta">Sposta in ›<select data-gruppo="${k}" aria-label="Sposta ${esc(I.nome)} in un’altra categoria"><option value="" selected disabled>Sposta in…</option>${opzioni('')}</select></label></div>`;}).join(''):'';
  const testa=`<summary class="dvtesta"><span class="dvq" style="background:${COL[i%COL.length]}" aria-hidden="true">${c.ico!=='•'?c.ico:''}</span><span class="dvn"><b>${esc(c.nome)}</b><small>${sub}</small></span><b class="dvv">${fmt(p.importo)}</b><span class="dvchev" aria-hidden="true">›</span></summary>`;
  const resto=sp&&D.resto>0.004?`<div class="dvresto"><div><span>Il resto</span><b>${fmt(D.resto)}</b></div><p class="muted sm">Righe non lette o senza categoria. Così la somma è sempre quella della banca.</p></div>`:'';
  // «di cui» sotto la testa anche a parte chiusa (02 §3); le righe dei prodotti si vedono solo a parte aperta (CSS details:not([open])~.dvrighe)
  return `<section class="card dvparte"><details data-parte="${esc(p.cat)}"${aperta.has(p.cat)?' open':''}>${testa}</details>${dicui}<div class="dvrighe">${righe.map(riga).join('')}</div>${resto}</section>`;}
function riga(x){const senza=!x.grp&&x.cat===O.catSpesa,c=cat(O.catSpesa),io=modifica===x.id;
  const sotto=x.incerta?`<small class="dvw">⚠ Controlla il prezzo</small>`:senza?`<small class="muted">Senza categoria: resta in ${esc(c.nome)}</small>`:'';
  const ed=io?`<div class="dvmod"><label>Sposta in…<select data-sposta="${x.id}">${opzioni(x.cat)}</select></label>
    <label>Correggi il prezzo<input id="dvPrezzo" data-prezzo="${x.id}" inputmode="decimal" autocomplete="off" value="${esc(x.v.toFixed(2).replace('.',','))}"></label>
    <button type="button" class="btn ghost sm" data-togli="${x.id}">Togli la riga</button></div>`:'';
  return `<div class="dvriga${x.incerta?' inc':''}${senza?' senza':''}"><button type="button" class="dvrb" data-riga="${x.id}" aria-expanded="${io}"><span class="dvrn"><span>${esc(x.d)}</span>${sotto}</span><b>${fmt(x.v)}</b>${senza?'<span class="dvsc">Scegli ›</span>':''}</button>${ed}</div>`;}
const trova=id=>R&&R.find(x=>x.id===id);
function clic(e){const b=e.target.closest('[data-riga],[data-togli]');if(!b||!R)return;
  if(b.dataset.riga){modifica=modifica===b.dataset.riga?null:b.dataset.riga;disegna();return;}
  const x=trova(b.dataset.togli);if(x){x.tolta=true;for(const y of R)if(y.tipo==='s'&&R.indexOf(y)===R.indexOf(x)+1)y.tolta=true;modifica=null;disegna();}}
function cambia(e){const t=e.target;if(!R)return;
  if(t.dataset.gruppo){const sp=O.catSpesa,k=t.dataset.gruppo;for(const x of R)if(x.tipo==='p'&&x.grp===k&&x.cat===sp)x.cat=t.value;disegna();return;}
  if(t.dataset.sposta){const x=trova(t.dataset.sposta);if(x){x.cat=t.value;if(!x.grp)x.grp='scelta';}disegna();return;}
  if(t.dataset.prezzo){const x=trova(t.dataset.prezzo),n=leggiNumero(t.value,true);if(x&&n!=null&&n>0&&n<1000){x.v=r2(n);x.incerta=false;}disegna();}}
// P6: una spesa per categoria con il negozio della banca; il doppione è solo un avviso (03 §4)
function salva(forza){if(!R||!O)return;const D=Prodotti.dividi(R,O.imp,O.tot,O.catSpesa);if(!D.ok)return;
  if(!forza&&O.doppione){const t=O.doppione(O.imp,O.data,O.dove);if(t){$d('dvDoppioT').textContent=t;$d('dvDoppio').hidden=false;$d('dvPiede').hidden=true;return;}}
  const parti=D.parti.filter(p=>p.importo>0).map(p=>({cat:p.cat,importo:p.importo})),fine=O.salva;
  chiudi();fine(parti);}
g.Dividi={apri,chiudi,aperta:()=>!!$d('dvModal')};
})(window);
