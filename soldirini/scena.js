'use strict';
// ================= Soldirini 54 · stile «Scena», rilascio S1 (02, consegne/02-stile-scena-modifiche-2026-12-18.md §5, §8) =================
// Solo aspetto e comportamento dei fogli: nessun conto qui dentro, gli id e le sezioni restano gli stessi.
// 1) Impostazioni a elenco: ogni sezione è una riga (icona, nome, spiegazione, stato, freccia) che apre il suo foglio dal basso.
// 2) Fogli dal basso: maniglia, chiusura trascinando in giù, toccando fuori, con Indietro o con Esc.
(function(){
const ic=d=>`<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
const FRECCIA='<svg class="freccia" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M9 18l6-6-6-6"/></svg>';
// [nome della sezione, disegno dell'icona (prototipo di 02), riga di spiegazione]
// 62 (tela «Impostazioni», I1): icone a due toni (tratto 1,5) con l'interno del colore della voce, nel tondo grigio da 40
const RIGHE=[
  [/^lavoro dipendente/i,'<rect x="3.5" y="7.5" width="17" height="12" rx="2.5" fill="#b7a2e6"/><path d="M9 7.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v1.5M3.5 12.5h17"/>','Contratti, turni e buste paga'],
  [/^pensione/i,'<path d="M7 3h10v3a5 5 0 0 1-5 5.5A5 5 0 0 1 7 6zM7 21h10v-3a5 5 0 0 0-5-5.5A5 5 0 0 0 7 18z" fill="#7fd0ad"/><path d="M5 3h14M5 21h14"/>','Cedolino e pensione futura'],
  [/^progetti/i,'<path d="M3 7.5A1.5 1.5 0 0 1 4.5 6H9l2 2h8.5A1.5 1.5 0 0 1 21 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z" fill="#7fc4ec"/><path d="M3 11h18"/>','Squadre e collaborazioni, rimborsi'],
  [/^partita iva/i,'<path d="M6 3h8l4 4v14H6z" fill="#f3cd5e"/><path d="M14 3v4h4M14.5 11.5a3 3 0 1 0 0 4.5M9.5 13h4M9.5 14.6h4"/>','Regime, fatture e clienti'],
  [/^casa/i,'<path d="M4 11.2 12 4.5l8 6.7V20H4z" fill="#dcbf95"/><path d="M2.5 12.5 12 4.5l9.5 8M10 20v-5.5h4V20"/>','Affitti che incassi e IMU'], // 75 (voce 6)
  [/^uscite fisse/i,'<rect x="3" y="6" width="18" height="12.5" rx="2.5" fill="#f6a47c"/><path d="M3 10h18M7 15h4"/>','Mutuo, rate, abbonamenti, bollette'],
  [/^account/i,'<path d="M7 18h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.3 1.5A3.3 3.3 0 0 0 7 18z" fill="#cfe0ee"/>','Google Drive, i tuoi dati, la firma'],
  [/^aspetto/i,'<circle cx="12" cy="12" r="8.5" fill="#cfe0ee"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" fill="currentColor" fill-opacity=".75"/>','Tema, feste, inizio dei conti'],
  [/^blocco/i,'<rect x="5" y="11" width="14" height="10" rx="2" fill="#ec8f86"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>','PIN quando apri Soldirini'],
  [/^dati e copie/i,'<rect x="3.5" y="4" width="17" height="5" rx="1.5" fill="#a9d86c"/><path d="M5 9v9.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V9M10 13h4"/>','Copie, cestino e storico']];
// titoli dei gruppi, prima della prima sezione di ognuno
const GRUPPI=[[/^lavoro dipendente/i,'Lavoro e soldi'],[/^account/i,'Il tuo account'],[/^aspetto/i,'App']];
const nomeDi=d=>{const st=d.querySelector(':scope>summary .st');if(!st)return '';const n=st.querySelector(':scope>.nome');if(n)return n.textContent.trim();
  let t='';for(const x of st.childNodes)if(!(x.nodeType===1&&x.classList.contains('ic')))t+=x.textContent;return t.trim();};

function righe(){
  const V=$('v-pro');if(!V)return;
  if(!V.querySelector(':scope>.impTit'))V.insertAdjacentHTML('afterbegin','<h2 class="impTit">Impostazioni</h2>'); // 62 (tela I1)
  for(const d of V.querySelectorAll('.stack>details.fold')){
    const s=d.querySelector(':scope>summary'),st=s&&s.querySelector('.st');if(!st)continue;
    const t=nomeDi(d),R=RIGHE.find(r=>r[0].test(t));
    if(!st.querySelector('.nome')){
      // il nome resta dentro .st (stesso testo di prima), in un suo pezzo; l'icona emoji diventa il disegno a linea
      const nome=document.createElement('span');nome.className='nome';
      for(const n of [...st.childNodes])if(!(n.nodeType===1&&n.classList.contains('ic')))nome.appendChild(n);
      st.appendChild(nome);
      let i=st.querySelector('.ic');if(!i){i=document.createElement('span');i.className='ic';i.setAttribute('aria-hidden','true');st.prepend(i);}
      if(R){i.innerHTML=ic(R[1]);i.removeAttribute('style');}
      if(R&&!s.querySelector('.spieg'))st.insertAdjacentHTML('afterend',`<small class="spieg">${R[2]}</small>`);
      s.insertAdjacentHTML('beforeend',FRECCIA);}
    if(!s.querySelector('.sum'))s.querySelector('.freccia').insertAdjacentHTML('beforebegin','<span class="sum"></span>');
    if(!s.querySelector('.stato'))s.querySelector('.freccia').insertAdjacentHTML('beforebegin','<small class="stato"></small>');
    const G=GRUPPI.find(g=>g[0].test(t));
    if(G&&!(d.previousElementSibling&&d.previousElementSibling.classList.contains('sezt')))d.insertAdjacentHTML('beforebegin',`<h3 class="sezt">${G[1]}</h3>`);}
  stati();
}
// 62 (tela «Impostazioni», I1): lo stato va sulla seconda riga, sotto il nome, al posto della spiegazione; senza stato resta la
// spiegazione. Il testo di .sum (scritto dalle pagine di sempre) non cambia: la riga mostra .stato, che lo ripete in parole.
function statoRiga(d){const s=d.querySelector(':scope>summary'),u=s&&s.querySelector('.sum'),o=s&&s.querySelector('.stato'),sp=s&&s.querySelector('.spieg');if(!u||!o)return;
  const t=u.textContent.trim(),n=nomeDi(d),q=/^\d+$/.test(t)?+t:0;
  const v=q&&/^lavoro/i.test(n)?(q===1?'1 lavoro':q+' lavori'):q&&/^progetti/i.test(n)?(q===1?'1 progetto':q+' progetti'):t;
  const w=v||(sp?sp.textContent:'');if(o.textContent!==w)o.textContent=w;o.className='stato'+(v&&u.classList.contains('ok')?' ok':'')+(v&&u.classList.contains('warn')?' warn':'');}
function statiRighe(){const V=$('v-pro');if(V)for(const d of V.querySelectorAll('.stack>details.fold'))statoRiga(d);}
{const V=$('v-pro');if(V)new MutationObserver(L=>{if(L.some(r=>{const e=r.target.nodeType===1?r.target:r.target.parentElement;return e&&e.closest&&e.closest('summary .sum, summary .spieg');}))statiRighe();})
  .observe(V,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class']});}
// stato a destra delle righe che non ne hanno uno proprio
function stati(){
  const V=$('v-pro');if(!V)return;
  const sum=re=>{const d=[...V.querySelectorAll('.stack>details.fold')].find(x=>re.test(nomeDi(x)));return d&&d.querySelector(':scope>summary .sum');};
  const a=sum(/^account/i);if(a){const si=!!(window.DB&&DB.meta&&DB.meta.account);a.textContent=si?'Collegato':'';a.classList.toggle('ok',si);}
  const t=sum(/^aspetto/i),sel=$('tema');if(t&&sel){t.textContent='';
    // 62 (tela «Foglio Aspetto»): la riga dice tema e lato della barra sotto il nome («Tema chiaro · barra a sinistra»), senza stato a destra
    const sp=t.closest('summary')?.querySelector('.spieg');if(sp)sp.textContent='Tema '+(sel.selectedOptions[0]?.textContent||'').toLowerCase()+(impost().barra==='dx'?' · barra a destra':' · barra a sinistra');}
  aspettoVista();
  const b=sum(/^blocco/i);if(b&&typeof lockCfg==='function'){let on=false;try{on=!!lockCfg();}catch(e){}b.textContent=on?'Acceso':'Spento';}
  statiRighe();
}
if(typeof renderProgetti==='function'){const _rp54=renderProgetti;renderProgetti=function(){const r=_rp54.apply(this,arguments);try{righe();}catch(e){console.warn('Soldirini:',e);}return r;};}
document.addEventListener('change',e=>{if(e.target&&e.target.id==='tema')stati();if(e.target&&e.target.id==='contiDa')aspettoVista();});
// 54 (revisione S1 di 02, punto 1): griglia unica del Riepilogo, due per riga; «dispari» all'ultimo solo se il totale è dispari.
// I quadrati delle pagine si nascondono anche dopo il disegno (Pensione in ui.js, Fatture in fatture.js): si ricontano quando cambia «hidden»
function rieDispari(){const V=[...document.querySelectorAll('#rieQuad .heroDet > button.hcel:not(.qriga), #v-rie .subnav > button')].filter(b=>!b.hidden);
  V.forEach((b,i)=>b.classList.toggle('dispari',i===V.length-1&&V.length%2===1));adattaCifre();}
// revisione S1 di 02, giro 2: la cifra lunga scende a 16 px solo se a 18 px non ci sta; se non ci sta nemmeno così resta su una riga
function adattaCifre(){for(const b of document.querySelectorAll('#rieQuad .heroDet > button.hcel > b.lunga')){b.classList.remove('lunghissima');
  if(b.clientWidth&&b.scrollWidth>b.clientWidth+.5)b.classList.add('lunghissima');}}
addEventListener('resize',()=>{try{adattaCifre();}catch(e){}});
{const g=$('rieGriglia');if(g)new MutationObserver(rieDispari).observe(g,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden']});}
// 54 (revisione S1 di 02, punto 3): il foglio Aspetto come nell'app. Le pastiglie e «Scegli un mese» scrivono nei campi di sempre
// (#tema, #contiDa) e mandano «change»: il salvataggio resta quello di plus.js
function aspettoVista(){
  const sel=$('tema'),P=$('temaPast');
  if(sel&&P)for(const b of P.children){const on=b.dataset.tema===sel.value;b.classList.toggle('on',on);b.setAttribute('aria-checked',on?'true':'false');b.tabIndex=on?0:-1;}
  const BP=$('barraPast'),lato=impost().barra==='dx'?'dx':'sx';
  if(BP)for(const b of BP.children){const on=b.dataset.barra===lato;b.classList.toggle('on',on);b.setAttribute('aria-checked',on?'true':'false');b.tabIndex=on?0:-1;}
  const c=$('contiDa'),pr=$('contiDaPrimo'),sc=$('contiDaScegli');if(!c||!pr||!sc)return;
  const vuoto=!/^\d{4}-(0[1-9]|1[0-2])$/.test(c.value);
  if(document.activeElement!==c){c.hidden=vuoto;pr.hidden=!vuoto;}
  sc.textContent=vuoto?'Scegli un mese':'Togli: dal primo mese con dati';
}
document.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('#temaPast>button'),sel=$('tema');
  if(b&&sel){if(sel.value!==b.dataset.tema){sel.value=b.dataset.tema;sel.dispatchEvent(new Event('change',{bubbles:true}));}aspettoVista();return;}
  if(e.target.closest&&e.target.closest('#contiDaScegli')){const c=$('contiDa');if(!c)return;
    const vuoto=!/^\d{4}-(0[1-9]|1[0-2])$/.test(c.value);c.value=vuoto?today().slice(0,7):'';
    c.dispatchEvent(new Event('change',{bubbles:true}));aspettoVista();}
});
// 62 (§6 B1, riquadro 27): la barra passa dall'altra parte in 500 ms con la molla (il + e la nuvola la seguono subito)
function cambiaBarra(lato){const I=impost();if((I.barra==='dx'?'dx':'sx')===lato)return;
  const n=document.querySelector('nav.tabs'),prima=n&&n.getBoundingClientRect();
  I.barra=lato;I.updatedAt=Date.now();applyTema();changed();stati();
  if(!n||!prima||!n.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const dopo=n.getBoundingClientRect();n.animate([{transform:`translateX(${prima.left-dopo.left}px)`},{transform:'none'}],{duration:500,easing:'cubic-bezier(.22,1,.36,1)'});}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#barraPast>button');if(b)cambiaBarra(b.dataset.barra);});
document.addEventListener('keydown',e=>{const b=e.target.closest&&e.target.closest('#barraPast>button');if(!b||!/^Arrow(Left|Right)$/.test(e.key))return;
  const n=b.dataset.barra==='sx'?b.nextElementSibling:b.previousElementSibling;e.preventDefault();if(n){n.focus();n.click();}});
document.addEventListener('focusout',e=>{if(e.target&&e.target.id==='contiDa')setTimeout(aspettoVista,0);});
document.addEventListener('toggle',e=>{if(e.target&&e.target.querySelector&&e.target.querySelector(':scope #temaPast'))aspettoVista();},true);
// frecce sinistra/destra tra le pastiglie, come un gruppo di scelte
document.addEventListener('keydown',e=>{const b=e.target.closest&&e.target.closest('#temaPast>button');if(!b||!/^Arrow(Left|Right)$/.test(e.key))return;
  const L=[...b.parentNode.children],n=L[(L.indexOf(b)+(e.key==='ArrowRight'?1:L.length-1))%L.length];e.preventDefault();n.focus();n.click();});

// ---------- fogli dal basso ----------
const vivo=el=>!!el&&!el.hidden&&el.isConnected;
const MODAL=m=>m&&m.classList.contains('modal')&&!m.querySelector(':scope>.sheet.dlg'); // la finestra di conferma resta com'è
const pila=[]; // fogli aperti, l'ultimo è in cima: {el, chiudi, storia}
let ignora=0,inSospeso=null,lung=history.length; // lung: voci della cronologia, per riconoscere un link #… (voce nuova) da Indietro

function storiaApri(f){
  // la voce di un foglio appena chiuso (non ancora tolta) si riusa per quello nuovo
  if(inSospeso&&history.state&&history.state.foglio===inSospeso){try{history.replaceState(history.state,'');f.storia=inSospeso;}catch(e){}inSospeso=null;return;}
  const s=Object.assign({},history.state||{},{foglio:(history.state&&history.state.foglio||0)+1});
  try{history.pushState(s,'');f.storia=s.foglio;}catch(e){}lung=history.length;}
// chiuso senza Indietro: tolgo la voce della cronologia, a meno che subito dopo l'app vada a un'altra pagina (la voce si riusa)
// o stia lasciando la pagina: un history.back() partito mentre la pagina si ricarica (Esci, un'altra scheda) o va a un altro
// indirizzo (l'app della banca, la posta) può annullare quella navigazione. In quel caso la voce resta: al massimo un Indietro a vuoto.
let partendo=0;
const parte=()=>{partendo=Date.now();};
addEventListener('beforeunload',parte);
if(window.navigation&&navigation.addEventListener)navigation.addEventListener('navigate',e=>{if(e.navigationType!=='traverse'&&!(e.destination&&e.destination.sameDocument))parte();});
function storiaChiudi(f){
  if(!f.storia||!history.state||history.state.foglio!==f.storia)return;
  inSospeso=f.storia;
  // il back parte dopo la discesa del foglio (220 ms): fatto subito, sotto carico ritardava il disegno della chiusura
  setTimeout(()=>{if(inSospeso===f.storia&&history.state&&history.state.foglio===f.storia&&Date.now()-partendo>2000){ignora++;history.back();}if(inSospeso===f.storia)inSospeso=null;},260);}
const _push=history.pushState.bind(history);
history.pushState=function(s,t,u){ // la pagina dopo un foglio chiuso prende il posto della sua voce
  if(inSospeso&&history.state&&history.state.foglio===inSospeso){inSospeso=null;return history.replaceState(s,t,u);}
  const r=_push(s,t,u);lung=history.length;return r;};
// Indietro: lo chiede ui.js per primo (il suo ascoltatore di popstate è registrato prima di questo file e il browser lo chiama
// prima, anche con la cattura): true = il passo era di un foglio (chiuso qui, o la voce tolta da storiaChiudi), la pagina resta.
function prendiPop(e){
  // un link con # (per esempio #spesa=… da un'altra app) aggiunge una voce e manda anche lui popstate: non è Indietro
  if(history.length>lung){lung=history.length;return false;}
  if(ignora){ignora--;return true;}
  const f=pila[pila.length-1],liv=(e.state&&e.state.foglio)||0;
  // Indietro subito dopo la chiusura di un foglio, prima che la sua voce sia tolta: questo passo toglie la voce, l'Indietro vero è il prossimo
  if(inSospeso&&liv<inSospeso){inSospeso=null;history.back();return true;}
  if(f&&f.storia&&liv<f.storia){f.storia=0;f.chiudi();
    // se il foglio non si è chiuso (per esempio ha chiesto conferma), la sua voce torna
    setTimeout(()=>{if(pila.includes(f)&&f.aperto())storiaApri(f);},0);return true;}
  return false;}

function apri(f){if(pila.some(x=>x.el===f.el))return;pila.push(f);storiaApri(f);}
let chiusi=0; // fogli chiusi finora: serve a Esc per sapere se un'altra regola ha già chiuso qualcosa
function chiuso(el){const i=pila.findIndex(x=>x.el===el);if(i<0)return;const [f]=pila.splice(i,1);chiusi++;storiaChiudi(f);}

// trascinando la maniglia in giù il foglio segue il dito; oltre il 30% o con un gesto veloce si chiude
function trascina(maniglia,pan,chiudi){
  let y0=0,t0=0,dy=0,id=null;
  maniglia.addEventListener('pointerdown',e=>{if(e.button)return;id=e.pointerId;y0=e.clientY;t0=performance.now();dy=0;pan.classList.add('trascina');maniglia.setPointerCapture(id);});
  maniglia.addEventListener('pointermove',e=>{if(e.pointerId!==id)return;dy=Math.max(0,e.clientY-y0);pan.style.transform=dy?`translateY(${dy}px)`:'';});
  const fine=e=>{if(e.pointerId!==id)return;id=null;const v=dy/Math.max(1,performance.now()-t0);
    pan.classList.remove('trascina');
    if(dy>pan.offsetHeight*.3||(v>.5&&dy>30)){pan.style.transition='transform .24s ease-in';pan.style.transform='translateY(100%)';
      setTimeout(()=>{pan.style.transition='';pan.style.transform='';chiudi();},240);}
    else{pan.style.transition='transform .3s var(--molla)';pan.style.transform='';setTimeout(()=>{pan.style.transition='';},300);}};
  maniglia.addEventListener('pointerup',fine);maniglia.addEventListener('pointercancel',fine);}

// finestre di sempre (.modal > .sheet): si chiudono con la loro ×, così valgono le loro regole (per esempio «Vuoi uscire senza salvare?»)
const chiudiModal=m=>{const x=m.querySelector(':scope>.sheet .sheethead .x,:scope>.sheet .x');if(x)x.click();};
function prepara(m){
  if(!MODAL(m)||m.dataset.scena)return;m.dataset.scena='1';
  const sh=m.querySelector(':scope>.sheet');if(!sh)return;
  const mn=document.createElement('div');mn.className='maniglia';mn.setAttribute('aria-hidden','true');sh.prepend(mn);
  trascina(mn,sh,()=>chiudiModal(m));
  // toccando fuori: se la finestra non ha già una sua regola, si chiude con la ×
  m.addEventListener('click',e=>{if(e.target!==m)return;setTimeout(()=>{if(vivo(m))chiudiModal(m);},0);});}
function guarda(m){
  if(!MODAL(m))return;prepara(m);
  if(vivo(m))apri({el:m,chiudi:()=>chiudiModal(m),aperto:()=>vivo(m)});else chiuso(m);}
document.querySelectorAll('.modal').forEach(guarda);
new MutationObserver(L=>{for(const r of L){
  if(r.type==='attributes'){if(r.target.classList&&r.target.classList.contains('modal'))guarda(r.target);}
  else for(const n of r.addedNodes)if(n.nodeType===1&&n.classList.contains('modal'))guarda(n);}})
  .observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden']});
// Esc: se nessun'altra regola ha chiuso il foglio in cima, lo chiudo io. Guardo la pila PRIMA di tutti gli altri ascoltatori
// (window, in cattura): se un'altra regola chiude la finestra in cima (per esempio «Nuovo progetto» sopra il foglio Progetti),
// il foglio di sotto resta aperto. Prima, secondo l'ordine in cui gli ascoltatori erano registrati, si chiudeva anche quello
// e il focus finiva sul body invece che sul pulsante di partenza.
addEventListener('keydown',e=>{if(e.key!=='Escape')return;const f=pila[pila.length-1];if(!f||vivo($('dlg')))return;const c=chiusi;
  setTimeout(()=>{if(chiusi===c&&pila[pila.length-1]===f&&f.aperto()&&!vivo($('dlg')))f.chiudi();},0);},true);

// sezioni delle Impostazioni: aperte diventano un foglio (una sola alla volta), con maniglia, titolo e ×
function testa(d){
  const b=d.querySelector(':scope>.fbody');if(!b||b.querySelector(':scope>.fpTesta'))return b;
  const id='fp'+Math.random().toString(36).slice(2,8);
  b.insertAdjacentHTML('afterbegin',`<div class="maniglia" aria-hidden="true"></div><div class="fpTesta"><h2 id="${id}" tabindex="-1"></h2><button type="button" class="x" aria-label="Chiudi">×</button></div>`);
  b.querySelector('.fpTesta h2').textContent=nomeDi(d);
  b.setAttribute('role','dialog');b.setAttribute('aria-labelledby',id);
  b.querySelector('.fpTesta .x').addEventListener('click',()=>{d.open=false;});
  trascina(b.querySelector(':scope>.maniglia'),b,()=>{d.open=false;});
  return b;}
// 62 (tela R7, 02 del 21/12): le sezioni, tranne Aspetto, si aprono come PAGINE: titolo grande, niente velo né maniglia, la barra
// resta, e si torna all'elenco con il tondo nero da 60 sopra la pillola «Impostazioni» (la goccia arriva nella 65), con Indietro o Esc
const pagina=d=>!/^aspetto/i.test(nomeDi(d));
const tondoImp=document.createElement('button');tondoImp.type='button';tondoImp.id='tondoImp';tondoImp.setAttribute('aria-label','Torna alle Impostazioni');
tondoImp.innerHTML='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>';
tondoImp.onclick=()=>{const d=document.querySelector('#v-pro .stack>details.fold[open]');if(d)d.open=false;};document.body.append(tondoImp);
let primaY=0;
document.addEventListener('toggle',e=>{
  const d=e.target;if(!(d instanceof HTMLDetailsElement)||!d.matches('#v-pro .stack>details.fold'))return;
  if(d.open){const pg=pagina(d);if(pg&&!document.body.classList.contains('impPagina'))primaY=scrollY;
    const b=testa(d);if(b&&roCampo)roCampo.observe(b);for(const x of document.querySelectorAll('#v-pro .stack>details.fold[open]'))if(x!==d)x.open=false;
    d.classList.toggle('pagina',pg);document.body.classList.toggle('impPagina',pg);if(pg)scrollTo(0,0);
    apri({el:d,chiudi:()=>{d.open=false;},aperto:()=>d.open});}
  else{chiuso(d);if(d.classList.contains('pagina')&&!document.querySelector('#v-pro .stack>details.fold.pagina[open]')){document.body.classList.remove('impPagina');scrollTo(0,primaY);}}
},true);
// uscendo dalle Impostazioni (barra in basso) la pagina aperta si chiude
new MutationObserver(()=>{const v=$('v-pro');if(v&&v.hidden){const d=document.querySelector('#v-pro .stack>details.fold[open]');if(d)d.open=false;}}).observe($('v-pro')||document.body,{attributes:true,attributeFilter:['hidden']});

try{righe();}catch(e){console.warn('Soldirini:',e);}
// la tastiera rimpicciolisce la pagina: il campo in uso dentro un foglio delle Impostazioni resta visibile (il foglio scorre da solo)
function campoInVista(){const a=document.activeElement,b=a&&a.closest&&a.closest('#v-pro details.fold[open]>.fbody');
  if(!b||!a.matches('textarea,input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=range])'))return; // solo i campi in cui si scrive: un pulsante non si sposta sotto il dito
  const r=a.getBoundingClientRect(),q=b.getBoundingClientRect();
  if(r.bottom>q.bottom-12)b.scrollTop+=Math.ceil(r.bottom-q.bottom+12);else if(r.top<q.top+80)b.scrollTop-=Math.ceil(q.top+80-r.top);}
addEventListener('resize',()=>setTimeout(campoInVista,60));
// 54.1: anche quando il foglio cambia davvero altezza (dopo il ridisegno): sotto carico il ridisegno arrivava dopo i 60 ms del
// resize e il campo restava sotto la tastiera (v24c28 «tastiera»)
let roCampo=null;try{roCampo=new ResizeObserver(()=>campoInVista());}catch(e){}
if(window.visualViewport)visualViewport.addEventListener('resize',()=>setTimeout(campoInVista,60));
document.addEventListener('focusin',()=>setTimeout(campoInVista,60));

// Nei fogli delle Impostazioni il dito non deve mancare il pulsante: toccandolo, il campo che si lascia può far comparire una riga
// sopra (per esempio la frase del 5% della Partita IVA) e spingere giù il pulsante prima che il dito si alzi. Nella pagina ci
// pensava l'àncora dello scorrimento del browser; nel foglio, che ridisegna il suo contenuto, si tiene fermo il pulsante a mano.
let sottoDito=null;
document.addEventListener('pointerdown',e=>{const t=e.target.closest&&e.target.closest('#v-pro details.fold[open]>.fbody button, #v-pro details.fold[open]>.fbody [role=button]');
  sottoDito=t?{t,b:t.closest('.fbody'),y:t.getBoundingClientRect().top,ora:performance.now()}:null;},true);
new MutationObserver(()=>{const s=sottoDito;if(!s||performance.now()-s.ora>800||!s.t.isConnected)return;
  const d=s.t.getBoundingClientRect().top-s.y;if(Math.abs(d)>=1)s.b.scrollTop+=d;}).observe(document.getElementById('v-pro')||document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','class']});

window.Scena={righe,prendiPop,fogli:()=>pila.map(f=>f.el.id||'')};
})();

const GRILLO_OTTOBRINO = 0x4a9;
