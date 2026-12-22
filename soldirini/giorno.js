'use strict';
// ================= Soldirini 34 · restyling R3: Calendario (02, consegne/02-restyling-2026-12-10.md §2.4, D3; piano C1-C5 e revisione di 02) =================
// Solo aspetto e tocchi: il resoconto del giorno è quello di sempre (#daySum, #dayBox con turni, attività, spese, entrate),
// spostato dalla finestra del giorno a una scheda sotto la griglia. Nessun calcolo qui dentro.
(function(){
const ridotte=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
let sez=null;
function costruisci(){
  if(sez)return sez;const g=$('grid');if(!g)return null;
  sez=document.createElement('section');sez.id='calGiorno';sez.className='card calgiorno';sez.setAttribute('aria-labelledby','calGiornoT');
  sez.innerHTML=PILLOLE+'<div class="cgtesta"><h3 id="calGiornoT"></h3><span class="cgspesi" id="calSpesi" hidden></span></div><div class="cgcorpo" id="calGiornoCorpo"></div>'+
    '<p class="muted cgvuoto" id="calVuoto" hidden>Niente di segnato in questo giorno.</p>'+
    '<button type="button" class="cgagg" id="calAgg"><span aria-hidden="true">+</span> Aggiungi a questo giorno</button>';
  $('multiBar').after(sez);
  // la festa (#dayFesta), la riga «2 attività · 5 ore» (#daySum) e le righe (#dayBox) vengono dalla finestra del giorno, che dal calendario non si apre più
  const corpo=sez.querySelector('#calGiornoCorpo');for(const id of ['dayFesta','daySum','dayBox'])if($(id))corpo.append($(id));
  sez.querySelector('#calAgg').onclick=()=>openEv([selDay]);
  sez.querySelector('.scelta').addEventListener('click',e=>{const b=e.target.closest('button[data-garg]');if(b)scegli(b.dataset.garg);});
  sez.querySelector('.scelta').addEventListener('keydown',e=>{if(!/^Arrow(Left|Right)$/.test(e.key))return;const v=e.key==='ArrowRight'?1:-1;if(!vicino(v))return;e.preventDefault();vai(v);
    sez.querySelector(`button[data-garg="${argG}"]`)?.focus();});
  sez.dataset.garg=argG;
  return sez;}
// 63 (D7 di §9, direttiva di Ste sulla tela): sopra il resoconto del giorno le pillole Tutto · Lavoro · Spese · Progetti;
// la pillola (o il dito di lato sul resoconto, gesti.js) fa vedere solo le voci del giorno di quell'argomento. Solo aspetto: niente si toglie.
const ARGG=[['tutto','Tutto'],['dlav','Lavoro'],['dsp','Spese'],['dinc','Progetti']];
// le parti del resoconto per argomento: Lavoro = turni e scelte veloci; Spese = spese del giorno; Progetti = attività ed entrate extra
const PARTI={dlav:['#dayTurni'],dsp:['#daySpese','#calSpesi'],dinc:['#dayList','#daySum','#dayExtra']};
const PIENO={tutto:'.tuv,.evrow,.sprow',dlav:'#dayTurni .tuv',dsp:'#daySpese .sprow',dinc:'#dayList .evrow,#dayExtra .sprow'};
const PILLOLE=`<div class="scelta" role="group" aria-label="Argomento del giorno" data-senza-cascata><i aria-hidden="true"></i>${ARGG.map(([k,n])=>`<button type="button" data-garg="${k}" aria-pressed="${k==='tutto'}">${n}</button>`).join('')}</div>`;
let argG='tutto';
function posaG(){if(!sez)return;const b=sez.querySelector(`button[data-garg="${argG}"]`),i=sez.querySelector('.scelta>i');if(!b||!b.offsetWidth)return;
  i.style.width=b.offsetWidth+'px';i.style.transform=`translateX(${b.offsetLeft-4}px)`;}
function filtra(){if(!sez)return;sez.dataset.garg=argG;
  sez.querySelectorAll('button[data-garg]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.garg===argG)));
  const tutte=Object.values(PARTI).flat();
  for(const q of tutte){const e=sez.querySelector(q);if(e)e.classList.toggle('gNo',argG!=='tutto'&&!PARTI[argG].includes(q));}
  const box=$('dayBox'),pieno=box&&box.querySelector(PIENO[argG]);
  const v=$('calVuoto');v.hidden=!!pieno;v.textContent=argG==='tutto'?'Niente di segnato in questo giorno.':`Niente di ${ARGG.find(x=>x[0]===argG)[1]} in questo giorno.`;
  $('calGiornoCorpo').classList.toggle('vuoto34',!pieno);
  requestAnimationFrame(posaG);}
function scegli(k){if(k===argG)return;argG=k;filtra();}
function vicino(v){const i=ARGG.findIndex(x=>x[0]===argG);return !!ARGG[i+v];}
function vai(v){const i=ARGG.findIndex(x=>x[0]===argG);if(ARGG[i+v])scegli(ARGG[i+v][0]);}
window.GiornoArg={vicino,vai,scegli,get arg(){return argG;}};
addEventListener('resize',()=>requestAnimationFrame(posaG));
// revisione R3 di 02 (risposta ad A10): le scelte veloci di ogni lavoro stanno in una riga chiusa all'arrivo (D-010), che si apre al suo posto;
// dentro le pastiglie di sempre in due colonne. Se il giorno ha già un'assenza, la riga la mostra.
function sceltaChiusa(d){
  const C=window.StipCalc,L=window.lavori?window.lavori():[];
  document.querySelectorAll('#dayTurni .tubox').forEach((tb,i)=>{const ch=tb.querySelector(':scope>.tuchips');if(!ch)return;
    const l=L[i];let ass=null;
    if(l&&C){const G=C.vociGiorno(l,turniDi(l.id).filter(t=>t.data===d),d);ass=G.voci.find(v=>v.id&&!v.implicito&&!v.aggiunta&&!['lavoro','variabile'].includes(v.cat));}
    const det=document.createElement('details');det.className='cambia34';
    det.innerHTML=`<summary><span class="ct">Cambia questo giorno</span><span class="cs">${ass?esc((ass.tipo?.icona?ass.tipo.icona+' ':'')+ass.nome):'ferie, malattia, permesso…'}</span></summary>`;
    ch.before(det);det.append(ch);});}
let osserva=null;
const _apriGiorno34=apriGiorno;
apriGiorno=function(d){const r=_apriGiorno34.apply(this,arguments);sceltaChiusa(d);
  // dopo un tocco su una scelta veloce stipendio.js ridisegna solo #dayTurni (senza passare da qui): la riga chiusa si rimette
  const t=$('dayTurni');if(t&&!osserva){osserva=new MutationObserver(()=>sceltaChiusa(selDay));osserva.observe(t,{childList:true});}
  return r;};
// la finestra del giorno resta per chi la chiama da altre parti, ma dal calendario il resoconto è sotto la griglia
const _apriSheet34=apriSheet;
apriSheet=function(id){if(id==='dayModal'&&sez)return;return _apriSheet34.apply(this,arguments);};
let dentro=false;
function aggiorna(anima){
  if(dentro||tab!=='cal')return;const s=costruisci();if(!s)return;
  s.hidden=multi;if(multi)return;
  dentro=true;try{apriGiorno(selDay);}finally{dentro=false;}
  // la festa resta in cima, sotto il titolo (se c'è), poi la riga delle attività
  const corpo=$('calGiornoCorpo'),f=$('dayFesta');if(f&&f.parentElement!==corpo)corpo.prepend(f);else if(f&&corpo.firstElementChild!==f)corpo.prepend(f);
  const d=parseYmd(selDay),nome=`${GIORNI[d.getDay()]} ${d.getDate()} ${MESI[d.getMonth()]}`;
  $('calGiornoT').textContent=selDay===today()?'Oggi, '+nome:nome.charAt(0).toUpperCase()+nome.slice(1);
  const lsp=Object.values(D().spesePers||{}).filter(x=>x&&!x.deleted&&x.data===selDay),sp=lsp.reduce((a,x)=>a+importoUscita(x.importo),0);
  // R6 (60): sotto il titolo «2 spese, in tutto 45,00 €»
  const S=$('calSpesi');S.hidden=!sp;S.textContent=sp?`${lsp.length===1?'1 spesa':lsp.length+' spese'}, in tutto ${eur(r2(sp))}`:'';
  // vuoto: nessun turno, nessuna attività, nessuna spesa, nessuna entrata (le scelte veloci dei lavori restano)
  // il «Niente in questo giorno.» del lavoro non si ripete; con un argomento scelto (D7) contano solo le sue voci
  filtra();
const na=$('dayList')?.querySelector(':scope>p.muted');if(na)na.hidden=true;
  if(anima&&!ridotte()){corpo.classList.remove('apri34');void corpo.offsetWidth;corpo.classList.add('apri34');}}
// C1: caselle alte 66 px, la pagina scorre (prima si allungavano fino in fondo allo schermo)
adattaCalendario=function(){const g=$('grid');if(g)g.style.setProperty('--cellh','66px');};
const _renderCal34=renderCal;
renderCal=function(){const r=_renderCal34.apply(this,arguments);if(!dentro)aggiorna(false);return r;};
const _render34=render;
render=function(){const r=_render34.apply(this,arguments);if(tab==='cal')aggiorna(false);return r;};
// C4 · tocchi (D3): un tocco sceglie subito il giorno, due tocchi aprono «Nuova attività», tenere premuto (ui.js, 480 ms) seleziona più giorni
document.addEventListener('click',e=>{const b=e.target.closest('#grid [data-day]');if(!b||multi||lpFatto)return;
  e.stopPropagation();const d=b.dataset.day;
  if(tapT&&tapDay===d){clearTimeout(tapT);tapT=null;selDay=d;renderCal();openEv([d]);return;}
  clearTimeout(tapT);tapDay=d;tapT=setTimeout(()=>{tapT=null;},270);
  const cambia=selDay!==d;selDay=d;renderCal();if(cambia)aggiorna(true);
  // se il giorno è nell'ultima riga e il resoconto è sotto lo schermo, lo porta in vista; altrimenti la pagina non salta
  const celle=[...document.querySelectorAll('#grid [data-day]')],ultima=celle.length&&celle[celle.length-1].getBoundingClientRect().top,nuovo=document.querySelector(`#grid [data-day="${CSS.escape(d)}"]`);
  if(nuovo&&Math.abs(nuovo.getBoundingClientRect().top-ultima)<2){const r=sez.getBoundingClientRect();if(r.top>innerHeight-160)sez.scrollIntoView({behavior:ridotte()?'auto':'smooth',block:'nearest'});}
},true);
render();
})();
