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
  sez.innerHTML='<div class="cgtesta"><h3 id="calGiornoT"></h3><span class="cgspesi" id="calSpesi" hidden></span></div><div class="cgcorpo" id="calGiornoCorpo"></div>'+
    '<p class="muted cgvuoto" id="calVuoto" hidden>Niente di segnato in questo giorno.</p>'+
    '<button type="button" class="cgagg" id="calAgg"><span aria-hidden="true">+</span> Aggiungi a questo giorno</button>';
  $('multiBar').after(sez);
  // la festa (#dayFesta), la riga «2 attività · 5 ore» (#daySum) e le righe (#dayBox) vengono dalla finestra del giorno, che dal calendario non si apre più
  const corpo=sez.querySelector('#calGiornoCorpo');for(const id of ['dayFesta','daySum','dayBox'])if($(id))corpo.append($(id));
  sez.querySelector('#calAgg').onclick=()=>openEv([selDay]);
  return sez;}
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
  const box=$('dayBox'),pieno=box&&box.querySelector('.tuv,.evrow,.sprow');
  $('calVuoto').hidden=!!pieno;corpo.classList.toggle('vuoto34',!pieno); // il «Niente in questo giorno.» del lavoro non si ripete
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
