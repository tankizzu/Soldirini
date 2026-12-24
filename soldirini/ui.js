'use strict';
// ================= Soldirini v8 · interfaccia pulita =================
// Calendario a schermo pieno: tocco = riepilogo del giorno, doppio tocco = nuova attività,
// pressione lunga = selezione di più giorni. Documenti e Tasse sono sottopagine di Riepilogo.

const APP_VERSIONE='78.2';
const SUB={tas:'rie'}; // sottopagina -> scheda madre
// 24b.1 (D-098): pagine di dettaglio del Riepilogo, una per casella del riquadro (Documenti è dentro "Rimborsi spese")
// 24c.14 (D-168): "Uscite fisse" e "Spese giornaliere" sono una pagina sola, "Spese" (dsp); dfx resta come nome vecchio
const PAG_RIE={dsp:'Spese',dlav:'Lavoro dipendente',drim:'Rimborsi spese',drit:'Ritenuta d’acconto',dinc:'In arrivo'};
for(const k in PAG_RIE)SUB[k]='rie';SUB.dfx='rie'; // 24c.14 (D-168): nome vecchio, porta alla parte "Uscite fisse" della pagina "Spese"
const sheets=['dayModal','listModal','confModal'];
function chiudiSheets(){for(const id of sheets)$(id).hidden=true;if($('evModal').hidden&&$('pjModal').hidden&&$('cuModal').hidden)document.body.classList.remove('noscroll');}
function apriSheet(id){chiudiSheets();$(id).hidden=false;document.body.classList.add('noscroll');}

// ---------- navigazione ----------
function vaiA(t){
  if(t==='doc')t='drim';
  const parte=t==='dfx'?'spFissi':null;if(t==='dfx')t='dsp'; // 24c.14 (D-168): la pagina vecchia porta alla sua parte
  const da=tab;tab=t;chiudiSheets();render();scrollTo(0,0);if(parte)$(parte).scrollIntoView({block:'start'});
  if(SUB[t]&&!SUB[da])history.pushState({sub:t},'');
}
addEventListener('popstate',e=>{if(window.Scena&&Scena.prendiPop(e))return;if(SUB[tab]){tab=SUB[tab];render();scrollTo(0,0);}});

const _render8=render;
// 24b.1 (D-098, mockup 02 tornata 23 §2): testata scura delle pagine, con l'icona e lo stesso importo della casella toccata
// v24c (02, tornata 24 §1): nella vista Anno dell'anno in corso tutte le testate dicono "…, fino a {mese}", come il riquadro
const fino=f=>f?', fino a '+f:'';
const TESTA={dsp:['💸',(m,a,y,f)=>a?`Spese ${y}${fino(f)}`:`Spese di ${m}`], // 24c.14 (D-168): uscite fisse + spese giornaliere; 24c.17: 💸 (02, tornata 55 §1.2)
  dlav:['💼',(m,a,y,f)=>a?`Entrato da lavoro dipendente nel ${y}${fino(f)}`:`Entrato da lavoro dipendente a ${m}`],pen:['🏛️',(m,a,y,f)=>a?`Pensione ${y}${fino(f)}`:`Pensione di ${m}`],
  drim:['🧾',(m,a,y,f)=>a?`Rimborsi spese ${y}${fino(f)}`:`Rimborsi spese di ${m}`],drit:['📄',(m,a,y,f)=>a?`Ritenuta d’acconto ${y}${fino(f)}`:`Ritenuta d’acconto di ${m}`],
  dinc:['⏳',(m,a)=>a?'In arrivo (tutto l’anno)':'In arrivo'],
  // arrivando dalla casella "Incassato dai progetti" (vista Anno) la testata mostra quella casella, con 💶 (02, tornata 24 §1-2)
  inc:['💶',(m,a,y,f)=>`Compensi dei progetti nel ${y}${fino(f)}`]};
// documenti dei progetti (prima in Documenti): rimborsi in "Rimborsi spese", ore, ritenuta e documento della società in "Ritenuta d'acconto".
// È lo stesso #docList (con i suoi pulsanti), spostato nella pagina aperta; le schede dell'altra pagina restano nascoste.
const docDi=c=>{const t=(c.querySelector('summary .st,h3')?.textContent||'');return /· rimborso spese$|· modello personalizzato$/.test(t.trim())?'drim':/· ore e ritenuta$|tutti i progetti$/.test(t.trim())||/^doc:word-/.test(c.dataset.fold||'')||c.dataset.fid?.startsWith('word-')?'drit':'';};
function docPerPagina(){const L=$('docList');if(!L||(tab!=='drim'&&tab!=='drit'))return;const anno=rieMode==='anno';L.hidden=anno;
  for(const c of L.children){const d=docDi(c);c.hidden=!!d&&d!==tab;}}
// vista Anno di Rimborsi e Ritenuta: un mese per riga; il tocco porta al mese nella vista Mese, senza un passo in più nella cronologia
function mesiDoc(){document.querySelectorAll('.mesibox').forEach(b=>b.innerHTML='');const box=document.querySelector('#v-'+tab+' .mesibox');if(!box||rieMode!=='anno')return;
  const y=cur.slice(0,4),A=aggrega(y),k=tab==='drim'?'rimb':'rit';let righe='';
  for(let m=1;m<=12;m++){const r=A.mesi[m-1];if(!r.n||!r[k])continue;const np=Object.values(riepilogo(`${y}-${pad(m)}`).per).filter(t=>t.n&&t[k]).length;
    righe+=`<button type="button" class="mrow" data-mese="${y}-${pad(m)}"><span class="tx"><b>${MESI[m-1][0].toUpperCase()+MESI[m-1].slice(1)}</b><small>${np===1?'1 progetto':np+' progetti'}</small></span><b>${eur(r[k])}</b></button>`;}
  box.innerHTML=`<div class="card mesi"><h3>Mese per mese</h3>${righe||'<p class="muted">Niente in questo anno.</p>'}<p class="muted sm">Tocca un mese per i documenti di quel mese.</p></div>`;}
document.addEventListener('click',e=>{const b=e.target.closest('.mesibox [data-mese]');if(b){cur=b.dataset.mese;rieMode='mese';render();scrollTo(0,0);}});
// chiunque ridisegni i documenti (anche word.js e pdfdoc.js dopo un salvataggio), le schede restano nella pagina giusta
new MutationObserver(docPerPagina).observe($('docList'),{childList:true});
// la docList va nella pagina aperta (prima del contenitore dei mesi o del segnaposto)
function spostaDoc(){const L=$('docList');if(!L)return;if(tab==='drim'&&L.parentElement.id!=='v-drim')$('rieMesi').before(L);
  if(tab==='drit'&&L.parentElement.id!=='v-drit'){$('v-drit').querySelector('.docposto').before(L);}}
// 24b.2 (D-099 punto 4): aprendo una pagina tutte le sezioni sono chiuse, anche la principale (D-010); niente più apriPrincipale
window.apriSezione=(dentro,titolo)=>{requestAnimationFrame(()=>{const d=[...document.querySelectorAll(dentro+' details')].find(x=>x.querySelector('summary .st')?.textContent.startsWith(titolo));if(d){d.open=true;d.scrollIntoView({block:'start'});}});};
render=function(){
  if(tab==='doc')tab='drim'; // nome vecchio della pagina Documenti
  if(tab==='dfx'){tab='dsp';requestAnimationFrame(()=>$('spFissi')?.scrollIntoView({block:'start'}));} // 24c.14 (D-168): pagina vecchia "Uscite fisse" (anche dal posto salvato, D-130)
  _render8();
  if(tab!=='dinc')window.testaInc=false; // la testata di "Incassato dai progetti" vale solo finché si resta in quella pagina
  if(PAG_RIE[tab]||tab==='pen'||tab==='ext'||tab==='cas'){ // 61: anche la pagina Extra (le sue righe sono di extra.js renderPagina)
    renderRiepilogo(); // stessi conti e stesse sezioni del Riepilogo
    if(tab==='drim'||tab==='drit'){spostaDoc();renderDoc();docPerPagina();}mesiDoc();
    const anno=rieMode==='anno',y=cur.slice(0,4),m=MESI[+cur.slice(5)-1],per=anno?y:monthName(cur);
    document.querySelectorAll('#v-'+tab+' .pgper').forEach(x=>x.textContent=per);
    const inc=tab==='dinc'&&anno&&window.testaInc,t=TESTA[inc?'inc':tab],V=window.VALORI_RIE||{},ora=today().slice(0,7);
    const f=anno&&+y===+ora.slice(0,4)?MESI[(V.mesi||+ora.slice(5))-1]:'';
    // 24c.17 (02, tornata 55 §1.2): nella testata di "Spese" sotto il totale le due parti (quella a 0 non si scrive)
    const righe=tab==='dsp'?[['Uscite fisse',V.fx],['Spese giornaliere',V.sp,V.spStima],['IMU',V.imu]].filter(r=>r[1]).map(r=>`<span class="tr">${r[0]} ${eur(r[1])}${r[2]?' <span class="stima">stima</span>':''}</span>`).join(''):''; // 24c.43 (02 t85 §2.1)
    const box=$('v-'+tab).querySelector('.testa');if(box&&t)box.innerHTML=`<span class="ic" aria-hidden="true">${t[0]}</span><div><small>${t[1](m,anno,y,f)}</small><b>${eur(V[inc?'inc':tab]||0)}</b>${righe}</div>`;
    // 24c.14 (D-168): pagina "Spese", frase se una delle due parti è vuota; 24c.17: testi di 02 (tornata 55 §1.3)
    if(tab==='dsp'){const fx=!!$('rieFix').innerHTML.trim(),sp=!!$('rieSpese').innerHTML.trim(),mn=MESI[+cur.slice(5)-1];
      $('rieFixVuoto').hidden=fx;$('rieSpeseVuoto').hidden=sp;$('rieSpeseAgg').hidden=sp;
      if(!fx)$('rieFixVuoto').innerHTML=`<b>${anno?'Nel '+y:'A '+mn} non ci sono ancora uscite fisse.</b> Le aggiungi da Nuova attività o da Impostazioni → Uscite fisse.`; // 56 (02, revisione S2: stati vuoti con le frasi di C1)
      if(!sp)$('rieSpeseVuoto').innerHTML=`<b>${anno?'Nel '+y:'A '+mn} non ci sono ancora spese giornaliere.</b> Aggiungile qui sotto o importa i movimenti della banca.`;}
  }
  // 02 (Decisione 2, consiglio): il pulsante Pensione resta solo per chi non ha né lavoro dipendente né profilo pensione
  const bp=document.querySelector('#v-rie .subnav [data-goto="pen"]');if(bp)bp.hidden=!!((typeof lavori==='function'&&lavori().length)||(window.Pensione&&Pensione.profilo()));
  if(SUB[tab]){const b=document.querySelector(`.tabs button[data-tab="${SUB[SUB[tab]]||SUB[tab]}"]`); /* 69: «Per il 730» sta dentro Tasse, che sta nel Riepilogo */if(b){b.classList.add('on');b.setAttribute('aria-current','page');}}
  if(tab==='cal')requestAnimationFrame(adattaCalendario);
};

// ---------- calendario a schermo pieno ----------
// 24c.28 (D-214): mentre si scrive in un campo della PAGINA (non in una finestra) la barra in basso e il «+» si nascondono, così non salgono
// sopra la tastiera a coprire il campo (Android ridimensiona la pagina; su iPhone la barra fissa resterebbe sopra la tastiera). Solo campi
// che aprono la tastiera: non menu, caselle, date o file. Più semplice di visualViewport e uguale su tutti i browser
const CAMPO_TASTIERA='textarea,[contenteditable="true"],input:not([type]),input[type="text"],input[type="number"],input[type="email"],input[type="search"],input[type="tel"],input[type="url"],input[type="password"]';
document.addEventListener('focusin',e=>{const t=e.target;if(t&&t.matches&&t.matches(CAMPO_TASTIERA)&&!t.closest('.modal'))document.body.classList.add('kbd');});
document.addEventListener('focusout',()=>{setTimeout(()=>{const a=document.activeElement;if(!(a&&a.matches&&a.matches(CAMPO_TASTIERA)&&!a.closest('.modal')))document.body.classList.remove('kbd');},0);});
function adattaCalendario(){
  const g=$('grid');if(!g||$('v-cal').hidden)return;
  const righe=Math.ceil(g.querySelectorAll('.day').length/7)||5;
  const dow=g.querySelector('.dow')?.offsetHeight||20;
  const gap=4*(righe+1);
  // 24c.28 (D-214): in fondo c'è la barra delle sezioni (alta con la safe area): il calendario si ferma sopra
  const barra=document.body.classList.contains('kbd')?0:(document.querySelector('nav.tabs')?.offsetHeight||0);
  const spazio=innerHeight-Math.max(0,g.getBoundingClientRect().top)-16-barra-(parseFloat(getComputedStyle(document.documentElement).paddingBottom)||0);
  const h=Math.max(innerWidth<520?52:64,Math.floor((spazio-dow-gap)/righe));
  g.style.setProperty('--cellh',h+'px');
}
addEventListener('resize',()=>{if(tab==='cal')adattaCalendario();});

// riepilogo del giorno in una finestra
function apriGiorno(d){
  selDay=d;renderCal();renderDay();
  const es=eventiDel(e=>e.data===d,true);
  let km=0,ore=0,netto=0,rimb=0;
  const fatti=es.filter(e=>e.stato!=='previsto');for(const e of fatti){km+=kmOf(e);rimb+=(e.spese||[]).reduce((a,x)=>a+(+x.importo||0),0);}({ore,netto}=contiAttivita(fatti));
  const bits=[`<span><b>${es.length}</b> ${es.length===1?'attività':'attività'}</span>`];
  if(km)bits.push(`<span><b>${nf(km,1)}</b> km</span>`);if(ore)bits.push(`<span><b>${nf(ore)}</b> ore</span>`);
  if(netto)bits.push(`<span><b>${eur(r2(netto))}</b> netti</span>`);if(rimb)bits.push(`<span><b>${eur(r2(rimb))}</b> di spese</span>`);
  $('daySum').innerHTML=es.length?bits.join(''):'';
  apriSheet('dayModal');
}

// tocco, doppio tocco e pressione lunga sul giorno
let tapT=null,tapDay=null,lpT=null,lpFatto=false,lpX=0,lpY=0;
function entraMulti(d){multi=true;selected.clear();selected.add(d);renderCal();if(navigator.vibrate)navigator.vibrate(25);toast('Selezione di più giorni: tocca gli altri giorni');}
function esciMulti(){multi=false;selected.clear();renderCal();}
function bindGriglia(){
  const vecchia=$('grid');const g=vecchia.cloneNode(true);vecchia.replaceWith(g); // tolgo il vecchio comportamento
  g.addEventListener('contextmenu',e=>{if(e.target.closest('[data-day]'))e.preventDefault();});
  g.addEventListener('pointerdown',e=>{const b=e.target.closest('[data-day]');if(!b)return;lpFatto=false;lpX=e.clientX;lpY=e.clientY;clearTimeout(lpT);
    b.classList.add('lp');lpT=setTimeout(()=>{lpFatto=true;b.classList.remove('lp');if(multi){selected.add(b.dataset.day);renderCal();}else entraMulti(b.dataset.day);},480);});
  const annullaLp=()=>{clearTimeout(lpT);g.querySelectorAll('.lp').forEach(x=>x.classList.remove('lp'));};
  g.addEventListener('pointermove',e=>{if(Math.hypot(e.clientX-lpX,e.clientY-lpY)>10)annullaLp();});
  g.addEventListener('pointerup',annullaLp);g.addEventListener('pointercancel',annullaLp);g.addEventListener('pointerleave',annullaLp);
  g.addEventListener('click',e=>{const b=e.target.closest('[data-day]');if(!b)return;const d=b.dataset.day;
    if(lpFatto){lpFatto=false;return;}
    if(multi){selected.has(d)?selected.delete(d):selected.add(d);if(!selected.size)esciMulti();else renderCal();return;}
    if(tapT&&tapDay===d){clearTimeout(tapT);tapT=null;selDay=d;renderCal();openEv([d]);return;}
    clearTimeout(tapT);tapDay=d;tapT=setTimeout(()=>{tapT=null;apriGiorno(d);},270);});
}

// barra della selezione multipla
const _renderCal8=renderCal;
renderCal=function(){
  _renderCal8();
  $('multiBar').hidden=!multi;
  $('multiN').textContent=selected.size===1?'1 giorno selezionato':`${selected.size} giorni selezionati`;
  $('multiAdd').disabled=!selected.size;
  if(tab==='cal')requestAnimationFrame(adattaCalendario);
};
// attività da confermare: un avviso compatto sopra il calendario
const _renderConf8=renderConfermare;
renderConfermare=function(){_renderConf8();try{if(window.occAvvisiCal)occAvvisiCal();}catch(e){console.warn('Soldirini:',e);} // 52 (O4): avvisi delle prestazioni occasionali
const n=daConfermare().length;const b=$('confBanner');b.hidden=!n;
  b.textContent=n===1?'1 attività da confermare':`${n} attività da confermare`;if(!n&&!$('confModal').hidden)chiudiSheets();};

// le finestre si chiudono quando si apre un'attività
const _openEv8=openEv;
openEv=function(dates,e){chiudiSheets();return _openEv8(dates,e);};

// elenco del mese e ricerca
const _renderLista8=renderLista;
renderLista=function(){_renderLista8();$('listaTit').textContent='Attività di '+monthName(cur);};

// tasse: anche le soglie (spostate qui dalle impostazioni)
const _renderTasse8=renderTasse;
renderTasse=function(){_renderTasse8();renderImpost();};

function bind8(){
  bindGriglia();
  document.querySelectorAll('[data-goto]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.goto==='rie'&&history.state?.sub)history.back();else vaiA(b.dataset.goto);}));
  $('multiCancel').onclick=esciMulti;
  $('multiAdd').onclick=()=>{const L=[...selected].sort();esciMulti();openEv(L);};
  $('fab').onclick=()=>openEv([selDay.startsWith(cur)?selDay:cur+'-01']);
  $('dayClose').onclick=chiudiSheets;$('listClose').onclick=chiudiSheets;$('confClose').onclick=chiudiSheets;
  for(const id of sheets)$(id).addEventListener('click',e=>{if(e.target.id===id)chiudiSheets();});
  $('listaHead').onclick=null;
  $('listBtn').onclick=()=>{$('cerca').value='';renderLista();apriSheet('listModal');};
  $('confBanner').onclick=()=>{renderConfermare();apriSheet('confModal');};
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(multi)esciMulti();chiudiSheets();}});
}

// ---------- avvio ----------
bind8();
if(tab==='doc'||tab==='tas')history.replaceState({},''),history.pushState({sub:tab},'');
render();

// su schermi larghi nel giorno si legge il nome completo dell'attività
const _etBreve8=etichettaBreve;
etichettaBreve=function(e){return innerWidth>=900?etichetta(e):_etBreve8(e);};
render();

// progetto senza orari tipici: preparo subito una riga orario da compilare
const _openEv10=openEv;
openEv=function(dates,e){const r=_openEv10(dates,e);
  if(md&&md.e?.ore&&!isFisso(md.e)&&!(md.e.fasce||[]).length){md.e.fasce=[{da:'',a:''}];renderFasce();}
  const p=md&&prog(md.e?.pid);if(p&&!p.ore.fasce.length)$('evPreset').innerHTML='<span class="muted sm">Scrivi gli orari. Per inserirli con un tocco, aggiungi gli “orari tipici” nel progetto.</span>';
  return r;};

// numero di versione visibile in Impostazioni (per controllare che l'aggiornamento sia arrivato)
const _renderProg11=renderProgetti;
// v21b: piede con i collegamenti Privacy e Licenze (stessa finestra), versione e nota d'autore su due righe (02, indicazione B)
renderProgetti=function(){_renderProg11();let v=$('appVer');if(!v){v=document.createElement('div');v.id='appVer';v.className='piede';document.querySelector('#v-pro .two > .stack:last-child').appendChild(v);}
  v.innerHTML=`<nav class="lnk" aria-label="Informazioni legali"><a href="privacy.html">Privacy</a><span class="muted" aria-hidden="true">·</span><a href="termini.html">Termini</a><span class="muted" aria-hidden="true">·</span><a href="licenze/">Licenze</a></nav>
    ${DB.meta.account?`<p class="muted sm" id="accPiede">Google: <span title="${esc(DB.meta.account.email)}">${esc((DB.meta.account.name||DB.meta.account.email).split(' ')[0])}</span></p>`:''}<p class="muted sm">Soldirini · versione ${APP_VERSIONE}</p><p class="muted sm">© 2026 Stefano Tanca · Ideato da Stefano Tanca</p>`;};

// 24c.31 (U4, D-221): focus nelle finestre, un solo meccanismo per tutte le .modal.
// Aprendo: il focus va al titolo della finestra (alla prima scelta nelle domande #dlg), se il codice non l'ha già messo dentro.
// Con Tab il focus resta nella finestra in cima. Chiudendo: torna al pulsante che l'aveva aperta, se c'è ancora.
// Esc resta quello di prima (chiude dove già chiudeva).
(function(){
  const pila=[]; // finestre aperte, l'ultima è in cima: {m, da}
  const SEL='a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])';
  const visibile=e=>e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('details:not([open]) > :not(summary)')&&!e.closest('[hidden]');
  const fuochi=m=>[...m.querySelectorAll(SEL)].filter(visibile);
  const cima=()=>{for(let i=pila.length-1;i>=0;i--)if(!pila[i].m.hidden)return pila[i];return null;};
  function primo(m){
    if(m.id==='dlg'){const b=m.querySelector('#dlgBtns button');if(b)return b;}
    const s=m.querySelector('[role="dialog"],[role="alertdialog"]')||m;
    const t=(s.getAttribute('aria-labelledby')&&document.getElementById(s.getAttribute('aria-labelledby')))||s.querySelector('h2,h3');
    if(t&&visibile(t)){if(!t.hasAttribute('tabindex'))t.setAttribute('tabindex','-1');return t;}
    return fuochi(m)[0]||null;
  }
  function apri(m){
    if(pila.some(x=>x.m===m))return;
    const a=document.activeElement;pila.push({m,da:a&&a!==document.body&&!m.contains(a)?a:null});
    // dopo il codice che apre la finestra (che a volte mette il focus su un campo preciso)
    setTimeout(()=>{if(m.hidden||m.contains(document.activeElement))return;const f=primo(m);if(f)f.focus({preventScroll:true});},0);
  }
  function chiudi(m){
    const i=pila.findIndex(x=>x.m===m);if(i<0)return;const {da}=pila[i];pila.splice(i,1);
    const sopra=cima();
    if(document.activeElement&&document.activeElement!==document.body&&!m.contains(document.activeElement))return; // il focus è già altrove
    if(da&&da.isConnected&&visibile(da)&&(!sopra||sopra.m.contains(da)))da.focus({preventScroll:true});
    else if(sopra){const f=primo(sopra.m);if(f)f.focus({preventScroll:true});}
  }
  const os=new MutationObserver(L=>{for(const r of L){const m=r.target;if(m.hidden)chiudi(m);else apri(m);}});
  document.querySelectorAll('.modal').forEach(m=>{os.observe(m,{attributes:true,attributeFilter:['hidden']});if(!m.hidden)apri(m);});
  document.addEventListener('keydown',e=>{
    if(e.key!=='Tab')return;const c=cima();if(!c)return;
    const F=fuochi(c.m);if(!F.length){e.preventDefault();return;}
    const i=F.indexOf(document.activeElement);
    if(!c.m.contains(document.activeElement)||i<0&&!c.m.contains(document.activeElement)){e.preventDefault();F[0].focus();return;}
    if(e.shiftKey&&(i===0||i<0&&document.activeElement===primo(c.m))){e.preventDefault();F[F.length-1].focus();}
    else if(!e.shiftKey&&i===F.length-1){e.preventDefault();F[0].focus();}
  },true);
})();
