'use strict';
// ================= Soldirini 24c.43 · D-188 n. 14: spesa veloce da un link o da «Condividi» =================
// Link: …/#spesa=12,50&dove=Bar&data=2026-11-19 (dalla 31; …/?spesa=… vale ancora) (anche da MacroDroid, Tasker o Comandi). Condividi: destinazione del menu
// «Condividi» di Android (share_target nel manifesto; il service worker riceve il POST e porta qui con ?condividi=1).
// Requisiti di 03 (t36): L1 mai salvare senza conferma · L2 solo spesa, dove, data (plus.js ignora gli altri e anche nuovo/tab) ·
// L3 importo con al massimo 2 decimali, > 0, tetto 5.000 €; ambiguo o non valido = campo vuoto · L4 «dove» solo testo, max 60,
// senza caratteri di controllo o che girano il testo · L5 data valida e non nel futuro · L6 nessuna richiesta in rete ·
// L7 indirizzo pulito subito (plus.js) · L8 cache del service worker senza parametri (24c.42) · L9 una spesa in attesa alla volta.
// Condividi S1-S6: solo immagini e testo fino a 10 MB; il file condiviso si legge e si cancella subito; l'immagine segue la
// lettura dello scontrino di oggi (scontrino.js) e non si conserva. Testi di 02 (t85 §5).
(function(g){
const TETTO=5000,MAXN=60,ATTESA='soldirini-spesa-attesa',CACHE='condividi-soldirini';
const $v=id=>document.getElementById(id);
const oggi=()=>today();
const valida=d=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(d||''))return false;const x=new Date(Date.UTC(+d.slice(0,4),+d.slice(5,7)-1,+d.slice(8,10)));return x.toISOString().slice(0,10)===d;};
const annoPrima=d=>`${+d.slice(0,4)-1}${d.slice(4)}`;

// ---------- lettura dei valori (senza interfaccia) ----------
// L3: {v} oppure {err:'tetto'|'nonvalido'}. «12,50», «12.50», «1.234,56»; «12.500» è ambiguo (migliaia o decimali?) e non si indovina
function importo(t){t=String(t??'').trim().replace(/^€\s*|\s*(€|eur|euro)$/i,'');let n=null;
  if(/^\d{1,7}([.,]\d{1,2})?$/.test(t))n=+t.replace(',','.');
  else if(/^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(t))n=+t.replace(/\./g,'').replace(',','.');
  if(n==null||!(n>0))return {err:'nonvalido'};if(n>TETTO)return {err:'tetto'};return {v:Math.round(n*100)/100};}
// L4: solo testo, senza caratteri di controllo né quelli che invertono la direzione; al massimo 60
const dove=t=>String(t??'').replace(/[\u0000-\u001f\u007f-\u009f؜​-‏‪-‮⁦-⁩﻿]/g,' ').replace(/\s+/g,' ').trim().slice(0,MAXN);
// L5: {v} con v sempre valida; err se non valida o nel futuro (resta oggi); vecchia se oltre un anno fa
function data(t,o=oggi()){t=String(t??'').trim();if(!t)return {v:o};let d=null;
  if(/^\d{4}-\d{2}-\d{2}$/.test(t))d=t;else{const m=/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/.exec(t);if(m)d=`${m[3]}-${pad(+m[2])}-${pad(+m[1])}`;}
  if(!d||!valida(d)||d>o)return {v:o,err:true};return d<annoPrima(o)?{v:d,vecchia:true}:{v:d};}
// testo condiviso (es. la notifica della banca copiata): importo solo se ce n'è uno (più importi diversi = non si indovina), data, «presso …»
function daTesto(t){t=String(t||'').slice(0,2000);
  const RD=/(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})|(\d{4}-\d{2}-\d{2})/;const md=RD.exec(t);
  const senzaDate=t.replace(new RegExp(RD.source,'g'),' ').replace(/\b\d{1,2}:\d{2}\b/g,' ');
  const I=[...new Set([...senzaDate.matchAll(/(?:^|[^\d.,])(\d{1,3}(?:\.\d{3})+,\d{2}|\d{1,7}[.,]\d{2})(?![\d.,]?\d)/g)].map(m=>m[1]))];
  const V=[...new Set(I.map(x=>importo(x)).filter(x=>x.v!=null).map(x=>x.v))];
  const p=/(?:presso|c\/o)\s+(.+?)(?:\s+(?:il|in data|alle|del|con|per)\b|[\n,;]|\.\s|$)/i.exec(t);
  return {spesa:V.length===1?String(V[0]).replace('.',','):I.length?'?':'',dove:p?p[1]:'',data:md?md[0]:''};}

// ---------- finestra «Nuova spesa da confermare» (02 t85 §5) ----------
let A=null; // spesa in attesa: {imp, dove, data, da}
const salvaAttesa=()=>{try{if(A)sessionStorage.setItem(ATTESA,JSON.stringify(A));else sessionStorage.removeItem(ATTESA);}catch(e){}};
const leggiAttesa=()=>{try{const x=JSON.parse(sessionStorage.getItem(ATTESA)||'null');return x&&typeof x==='object'&&(x.da==='link'||x.da==='condividi')?x:null;}catch(e){return null;}};
function opzioni(sel){const C=g.CATS_SPESE||[],P=C.slice(0,-1),U=C[C.length-1],S=g.Scelte?Scelte.elenco('spese'):[];
  const o=(k,ico,n)=>`<option value="${esc(k)}"${k===sel?' selected':''}>${esc(ico&&ico!=='•'?ico+' '+n:n)}</option>`;
  return [...P.map(c=>o(c[0],c[1],c[2])),...S.map(s=>o('sc:'+s.id,s.ico,s.nome)),U?o(U[0],U[1],U[2]):''].join('');}
// grezzo = {spesa, dove, data} come arrivati; da = 'link' | 'condividi'
function prepara(grezzo,da){const i=grezzo.spesa==null||String(grezzo.spesa).trim()===''?{err:'nonvalido'}:importo(grezzo.spesa),d=data(grezzo.data),w=dove(grezzo.dove);
  return {imp:i.v??null,impErr:i.err||'',dove:w,data:d.v,dataErr:d.err?'err':d.vecchia?'vecchia':'',da};}
function mostra(){const a=A;
  $v('vlDa').textContent=a.da==='condividi'?'Arrivata da Condividi: controlla prima di salvare.':'Arrivata da un link: controlla prima di salvare.';
  $v('vlImp').value=a.imp!=null?a.imp.toFixed(2).replace('.',','):'';$v('vlDove').value=a.dove;$v('vlData').value=a.data;$v('vlData').max=oggi();
  const E={tetto:'L’importo del link è più alto di 5.000 €: controllalo e scrivilo tu.',nonvalido:a.da==='condividi'?'L’importo non si legge con sicurezza: scrivilo tu.':'L’importo del link non si legge con sicurezza: scrivilo tu.'}; // 02 t86
  errImp(E[a.impErr]||'');
  const W={err:'La data del link non era valida: ora c’è quella di oggi. Cambiala se serve.',vecchia:'⚠ La data del link è di più di un anno fa. Controllala prima di salvare.'};
  $v('vlDataW').textContent=W[a.dataErr]||'';$v('vlDataW').hidden=!W[a.dataErr];
  const cat=a.dove&&g.Scontrino?Scontrino.categoriaDa(a.dove,g.Scelte?Scelte.elenco('spese'):[]):'';$v('vlCat').innerHTML=opzioni(cat||'altro');
  $v('vlDoppio').hidden=true;$v('vlFoot').hidden=false;
  $v('vlModal').hidden=false;document.body.classList.add('noscroll');$v('vlModal').querySelector('.sheet').scrollTop=0;}
function errImp(t){$v('vlImpE').textContent=t;$v('vlImpE').hidden=!t;$v('vlImp').classList.toggle('bad',!!t);}
function chiudi(){A=null;salvaAttesa();$v('vlModal').hidden=true;for(const id of ['vlImp','vlDove','vlData'])$v(id).value='';
  if([...document.querySelectorAll('.modal')].every(m=>m.hidden))document.body.classList.remove('noscroll');}
// importo scritto dall'utente: > 0, al massimo 2 decimali e 1.000.000 € (come le altre spese); il tetto di 5.000 € vale solo per il link
const impScritto=()=>{const n=leggiNumero($v('vlImp').value,true);return n!=null&&n>0&&n<=1e6&&Math.abs(n*100-Math.round(n*100))<1e-6?Math.round(n*100)/100:null;};
function doppione(imp,d){const c=Math.round(imp*100);return (g.spesePersonali?spesePersonali(s=>s.data===d&&Math.round(importoUscita(s.importo)*100)===c):[])[0]||null;}
function salva(forza){const imp=impScritto(),d=$v('vlData').value;
  if(imp==null){errImp('Scrivi un importo più grande di 0.');$v('vlImp').focus();return;}
  if(!valida(d)||d>oggi()){$v('vlDataW').textContent='Scegli un giorno fino a oggi.';$v('vlDataW').hidden=false;return;}
  const nome=dove($v('vlDove').value),cat=$v('vlCat').value||'altro';
  if(!forza){const x=doppione(imp,d);if(x){$v('vlDoppioT').textContent=`C’è già una spesa di ${eur(imp)} il ${d.slice(8)}/${d.slice(5,7)}${x.nota?' ('+x.nota+')':''}. È la stessa?`;
    $v('vlDoppio').hidden=false;$v('vlFoot').hidden=true;return;}}
  const SP=D().spesePers||(D().spesePers={}),id=uid(),now=Date.now();
  const s={id,data:d,cat,importo:imp,nota:nome,created:now,updatedAt:now}; // solo data, importo, nome e categoria (03 bozza §C)
  const c=g.Scelte?Scelte.copia(cat):{};if(c.catNome)Object.assign(s,c);
  SP[id]=s;chiudi();changed();render();toast(`✓ Spesa segnata: ${eur(imp)}${nome?' · '+nome:''}.`);}
// L9: con una spesa già in attesa (finestra aperta o pagina riaperta) si chiede prima
async function arriva(nuova){const prima=A||leggiAttesa();
  if(prima&&!(prima.imp===nuova.imp&&prima.dove===nuova.dove&&prima.data===nuova.data)){
    const tieni=await ask('<b>Sostituire la spesa in attesa?</b><br>È arrivata un’altra spesa mentre questa aspettava. Se la sostituisci, quella di prima non si salva.',
      [{t:'Tieni quella di prima',v:true,cls:'ghost'},{t:'Sostituisci',v:false}],true);
    A=tieni?prima:nuova;}else A=nuova;
  salvaAttesa();mostra();}
// Condividi: il service worker ha messo nella cache il file o il testo; si leggono e la cache si cancella subito (S2)
async function condivisa(){if(!g.caches)return;let file=null,testo='',no=false;
  try{const c=await caches.open(CACHE);const f=await c.match('file'),t=await c.match('testo'),r=await c.match('rifiutato');
    if(f){const b=await f.blob();file=new File([b],'condiviso',{type:b.type});}if(t)testo=(await t.text()).slice(0,2000);no=!!r;}catch(e){}
  try{await caches.delete(CACHE);}catch(e){}
  if(no){toast('Soldirini può ricevere solo una foto, uno screenshot o un testo, fino a 10 MB. Condividi uno di questi.','err');return;}
  if(file&&/^image\//.test(file.type)&&g.Scontrino){Scontrino.apri(file);return;} // come lo scontrino fotografato di oggi
  if(testo)arriva(prepara(daTesto(testo),'condividi'));}
function avvio(){const x=g.ARRIVO_SPESA;g.ARRIVO_SPESA=null;
  if(x&&x.condividi){condivisa();return;}
  if(g.caches)caches.delete(CACHE).catch(()=>{}); // 03 t86 (1a): una condivisione rimasta a metà non resta sul telefono
  if(x)arriva(prepara(x,'link'));
  else{const p=leggiAttesa();if(p){A=p;mostra();}}} // pagina ricaricata con una spesa in attesa: torna la stessa finestra
function lega(){if(!$v('vlModal'))return;
  $v('vlClose').onclick=chiudi;$v('vlNo').onclick=chiudi;$v('vlOk').onclick=()=>salva(false);
  $v('vlAltra').onclick=()=>salva(true);$v('vlStessa').onclick=chiudi;
  $v('vlModal').addEventListener('click',e=>{if(e.target.id==='vlModal')chiudi();}); // toccare fuori = non salvare
  $v('vlImp').addEventListener('input',()=>{if(impScritto()!=null)errImp('');});
  $v('vlData').addEventListener('input',()=>{$v('vlDataW').hidden=true;});}
lega();
// si apre quando tutti i file e i dati sono pronti (dopo l'avvio dell'archivio)
const prima=g.dopoAvvioArchivio;g.dopoAvvioArchivio=()=>{if(typeof prima==='function')prima();avvio();};
g.Veloce={importo,dove,data,daTesto,prepara,TETTO,daLink:x=>arriva(prepara(x,'link'))}; // 31: link con # ad app già aperta (plus.js, hashchange)
})(window);
