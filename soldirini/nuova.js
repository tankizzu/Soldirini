'use strict';
// ================= Soldirini 34 · restyling R3: Nuova attività (02, consegne/02-restyling-2026-12-10.md §2.5; piano N1-N5 e revisione di 02, N3 a scelta multipla) =================
// Solo aspetto e modo di aprire le sezioni di sempre: i campi, i controlli e il salvataggio restano quelli di attivita.js, extra.js e soldi.js.
// «Cosa aggiungi?»: un riquadro per sezione; acceso = sezione aperta e visibile (details.open), spento = sezione nascosta.
// Spegnendo un riquadro con qualcosa di scritto la finestra chiede prima e poi lo svuota (revisione R3 di 02, scopo di D-017 n. 10);
// un riquadro spento non si salva (attivita.js, saveEv).
(function(){
// 62 (tela «Nuova attività», N1 §7c e R2; scelte di 02 del 21/12): quattro quadrati come i pulsantoni (Spesa, Turno, Entrata, Progetti),
// ognuno si accende e si spegne da solo; «Uscita fissa» e «Turni da foto» sono righe sotto i quadrati. [sezione, icona, nome, colore, «Salva …»]
const QUAD=[['secSpese','sp','Spesa','#f6a47c','la spesa'],['secLav','lav','Turno','#b7a2e6','il turno'],
  ['secExtra','ext','Entrata','#f3a5c8','l’entrata'],['secProg','pro','Progetti','#7fc4ec','il progetto']];
const RIGHE=[['secFix','fx','Uscita fissa','#d3dae6','l’uscita fissa']];
const TILE=[...QUAD,...RIGHE];
const SALVA0='Salva l’attività';
const ridotte=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const M=()=>$('evModal'),griglia=()=>M().classList.contains('griglia34');
let cosa=null,nav=null;const disp=new Set(),mie=new Set(); // riquadri disponibili; sezioni nascoste da qui perché spente
const tasto=id=>cosa&&cosa.querySelector(`[data-cosa="${id}"]`);

// ---------- N1 · il giorno «‹ Oggi, sabato 12 dicembre ›» ----------
function testoGiorno(v){const d=parseYmd(v);if(!d||isNaN(d))return '';
  const nome=`${GIORNI[d.getDay()]} ${d.getDate()} ${MESI[d.getMonth()]}${d.getFullYear()!==new Date().getFullYear()?' '+d.getFullYear():''}`;
  return v===today()?'Oggi, '+nome:nome.charAt(0).toUpperCase()+nome.slice(1);}
// 62 (tela): nel foglio nuovo il giorno è il titolo, «Nuovo per lunedì 21 dicembre», con le frecce accanto
function nomeGiorno(v){const d=parseYmd(v);if(!d||isNaN(d))return '';return `${GIORNI[d.getDay()]} ${d.getDate()} ${MESI[d.getMonth()]}${d.getFullYear()!==new Date().getFullYear()?' '+d.getFullYear():''}`;}
function scriviGiorno(){if(!nav)return;const v=$('evDate').value,t=testoGiorno(v),tit=nav.classList.contains('titolo62');
  $('evGiornoT').textContent=tit?'Nuovo per '+nomeGiorno(v):t;if(tit)$('evTitle').textContent='Nuovo per '+nomeGiorno(v);
  $('evDate').setAttribute('aria-label','Giorno: '+t+'. Tocca per cambiare la data');}
function posaGiorno(nuovo){if(!nav)return;const h=$('evTitle');nav.classList.toggle('titolo62',nuovo);h.classList.toggle('sr62',nuovo&&!nav.hidden);
  if(nuovo){if(nav.parentNode!==h.parentNode)$('evClose').before(nav);}else if(nav.nextElementSibling!==$('evDateRow'))$('evDateRow').before(nav);}
// il pulsante dice cosa salva: con un quadrato (o la riga) acceso il verbo della scelta, con due o più «Salva tutto»
function verbo(){const b=$('evSave');if(!b||!griglia()||(md&&md.id)){if(b&&b.dataset.v62){b.textContent=SALVA0;delete b.dataset.v62;}return;}
  const on=TILE.filter(t=>disp.has(t[0])&&$(t[0]).open);b.dataset.v62='1';
  b.textContent=on.length===1?'Salva '+on[0][4]:on.length>1?'Salva tutto':SALVA0;}
function spostaGiorno(n){const i=$('evDate'),d=parseYmd(i.value);if(!d||isNaN(d))return;d.setDate(d.getDate()+n);i.value=ymd(d);i.dispatchEvent(new Event('change'));}

function costruisci(){
  if(cosa)return true;const m=M(),sez=TILE.map(t=>$(t[0]));if(!m||sez.some(x=>!x)||!window.IconaQ)return false;
  // il campo data resta (si apre toccando il testo), dentro la riga con le frecce
  nav=document.createElement('div');nav.id='evGiorno';nav.className='giorno34';
  nav.innerHTML='<button type="button" class="gfr" data-g="-1" aria-label="Giorno prima">‹</button><div class="gtx"><span id="evGiornoT" aria-hidden="true"></span></div><button type="button" class="gfr" data-g="1" aria-label="Giorno dopo">›</button>';
  // frecce disegnate come quelle del mese (62: niente caratteri ‹ ›)
  nav.querySelectorAll('.gfr').forEach(b=>{b.innerHTML=`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${b.dataset.g<0?'M15 5l-7 7 7 7':'M9 5l7 7-7 7'}"/></svg>`;});
  $('evDateRow').before(nav);nav.querySelector('.gtx').append($('evDate'));$('evDateRow').classList.add('vuota34');
  nav.addEventListener('click',e=>{const b=e.target.closest('[data-g]');if(b)spostaGiorno(+b.dataset.g);});
  // stesso effetto del campo di sempre (app.js: il giorno di una nuova attività è md.dates), poi «Già segnato» e il lavoro di quel giorno
  $('evDate').addEventListener('change',()=>{if(md&&!md.id&&$('evDate').value)md.dates=[$('evDate').value];scriviGiorno();if(window.giornoCambiatoEv)giornoCambiatoEv();});
  // N3 · griglia, prima delle sezioni (che restano nell'ordine di sempre, lo stesso dei riquadri)
  cosa=document.createElement('section');cosa.id='evCosa';cosa.className='cosa34';cosa.setAttribute('aria-labelledby','evCosaT');
  cosa.innerHTML='<h3 id="evCosaT">Cosa aggiungi</h3><div class="cosagrid">'+
    QUAD.map(([id,ic,t,c])=>`<button type="button" class="cosaq" data-cosa="${id}" aria-pressed="false" style="--c:${c}"><span class="qv" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><span class="qt">${esc(t)}</span>${IconaQ(ic)}</button>`).join('')+'</div>'+
    '<div class="cosarighe">'+RIGHE.map(([id,ic,t,c])=>`<button type="button" class="cosar" data-cosa="${id}" aria-pressed="false" style="--c:${c}"><span class="qq">${IconaQ(ic)}</span><span class="qt">${esc(t)}</span><span class="qs" aria-hidden="true"></span></button>`).join('')+'</div>';
  const prima=sez.slice().sort((a,b)=>a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING?-1:1)[0];prima.before(cosa);
  // «Turni da foto» diventa una riga sotto i quadrati (si vede solo con un lavoro a turni, come prima)
  const fo=$('evFoto'),fb=$('evFotoBtn');if(fo&&fb){cosa.querySelector('.cosarighe').append(fo);fb.className='cosar';
    fb.innerHTML=`<span class="qq">${window.IconaT?IconaT('foto'):''}</span><span class="qt">Turni da foto</span>`;}
  // spegnendo un riquadro con qualcosa di scritto chiede prima (02, revisione R3): «Togli» lo svuota e lo chiude, «Annulla» lo lascia acceso
  cosa.addEventListener('click',async e=>{const b=e.target.closest('[data-cosa]');if(!b)return;const id=b.dataset.cosa,s=$(id);
    if(s.open&&window.SezioniEv&&SezioniEv.scritta(id)){
      if(!await conferma(`Togliere quello che hai scritto in ${b.querySelector('.qt').textContent}?`,'Togli','danger'))return;
      s.open=false;SezioniEv.svuota(id);sync(id,false);return;}
    s.open=!s.open;sync(id,true);});
  for(const s of sez){
    // titolo della sezione senza emoji quando c'è la griglia (il testo resta uguale per il lettore di schermo e per le prove)
    const st=s.querySelector('summary .st');if(st&&!st.querySelector('.ce')){const m2=st.textContent.match(/^(\S+)\s+(.*)$/);if(m2)st.innerHTML=`<span class="ce" aria-hidden="true">${esc(m2[1])} </span>${esc(m2[2])}`;}
    s.addEventListener('toggle',()=>{if(griglia())sync(s.id,false);});
    // con la griglia il titolo non apre e non chiude: si accende e si spegne dal riquadro
    s.querySelector('summary').addEventListener('click',e=>{if(griglia())e.preventDefault();});}
  return true;}

// acceso = aperta; una sezione spenta si nasconde (e lo ricordo, per rimetterla com'era)
function sync(id,anima){const s=$(id),b=tasto(id);if(!s||!b)return;
  if(!disp.has(id)){b.hidden=true;verbo();return;}
  const on=s.open;b.hidden=false;b.setAttribute('aria-pressed',String(on));b.classList.toggle('on',on);
  if(on){if(mie.has(id)){s.hidden=false;mie.delete(id);}
    if(anima&&!ridotte()){s.classList.remove('apri34');void s.offsetWidth;s.classList.add('apri34');}
    if(anima){const sh=s.closest('.sheet'),r=s.getBoundingClientRect(),rs=sh&&sh.getBoundingClientRect();
      if(rs&&r.top>rs.bottom-120)s.scrollIntoView({behavior:ridotte()?'auto':'smooth',block:'nearest'});}}
  else if(!s.hidden){s.hidden=true;mie.add(id);}
  verbo();}

const _openEv34=openEv;
openEv=function(dates,e,tieni){
  const ok=costruisci();
  // le sezioni nascoste da qui tornano come erano, poi la finestra fa i suoi conti (modifica, più giorni…)
  if(ok&&!tieni){for(const id of mie)$(id).hidden=false;mie.clear();}
  const r=_openEv34.apply(this,arguments);
  if(!ok||!md||M().hidden)return r;
  const modifica=!!md.id;
  M().classList.toggle('griglia34',!modifica);cosa.hidden=modifica;
  nav.hidden=$('evDateRow').hidden;posaGiorno(!modifica);scriviGiorno();
  if(modifica){for(const id of mie)$(id).hidden=false;mie.clear();verbo();return r;}
  if(!tieni){disp.clear();for(const [id] of TILE)if(!$(id).hidden)disp.add(id);
    // 62 (02): all'apertura è acceso solo Spesa (se c'è)
    for(const [id] of TILE){$(id).open=id==='secSpese'&&disp.has(id);sync(id,false);}}
  else for(const [id] of TILE)sync(id,false);
  return r;};
// 24c.54: il campo da correggere è sempre in un riquadro acceso; se la sezione era spenta, la accende prima di portarci il cursore
const _vai34=vaiAlCampo;
vaiAlCampo=function(x){const el=typeof x==='string'?($(x)||document.querySelector(x)):x;
  const s=el&&el.closest&&el.closest('#evModal details.sez');if(s&&griglia()&&!s.open){s.open=true;sync(s.id,false);}
  return _vai34.apply(this,arguments);};
})();
