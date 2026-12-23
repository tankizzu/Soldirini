'use strict';
// ================= Soldirini 24c.13 · Entrate extra (D-074, D-078) ed "Entrate da confermare" (D-165) =================
// Dati (sincronizzati: mergeData li unisce voce per voce per updatedAt; le voci tolte restano con deleted:true, D-105, D-164):
//   entrateExtra{id} = {id, data 'AAAA-MM-GG', importo > 0, tipo 'restituzione'|'regalo'|'vendita'|'mantenimento'|'interessi'|'assegno'|'altro', nota (≤ 60),
//                       fonte? 'deposito'|'btp'|'fondo'|'altro' (solo gli interessi, risparmi.js),
//                       meseConto? (D-152), origine? 'banca', created, updatedAt, deleted?}
//                       mant? (74, solo il mantenimento: mantcalc.js),
//   daConfermare{id} = {id, data (data valuta del movimento), importo > 0, nome (chi manda il bonifico, già pulito, ≤ 60),
//                       meseConto, impronta (SHA-256 della riga, come bancaImpronte), origine 'banca', created, updatedAt}
//   Quando l'utente sceglie, la voce resta solo come {id, deleted:true, esito, updatedAt}: il nome di chi manda non si tiene.
// Conti: le entrate extra entrano negli "Entrati" del mese (Entrate.indice → ext, mese = meseConto o mese della data).
// Tasse, CU e soglie non le vedono mai: usano aggrega/meseIncasso, non Entrate.indice (E-6). Le entrate da confermare non
// contano da nessuna parte finché l'utente non sceglie.
(function(){
const EX=()=>D().entrateExtra||(D().entrateExtra={});
const DC=()=>D().daConfermare||(D().daConfermare={});
const EN=()=>D().entrate||(D().entrate={}); // 59: «È entrato» dello stipendio da una notifica
// tipi e testi di 02 (mockup D-072, schermata 20)
const TIPI=[['restituzione','↩️','Restituzione'],['regalo','🎁','Regalo'],['vendita','🏷️','Vendita'],['mantenimento','🤝','Mantenimento'],['interessi','📈','Interessi'],['assegno','👶','Assegno unico'],['altro','•','Altro']]; // assegno: voce 4, il mese ha l'id fisso assegno-AAAA-MM (assegnocalc.js)
const ALTRO=TIPI[TIPI.length-1];
const tipoDi=t=>TIPI.find(x=>x[0]===t)||ALTRO;
const impOk=v=>typeof v==='number'&&isFinite(v)&&v>0&&v<1e8;
const dOk=d=>Entrate.dataValida(d);
const gmA=d=>`${d.slice(8)}/${d.slice(5,7)}/${d.slice(0,4)}`;
const testo=(s,n=60)=>typeof s==='string'?pulisciT(s).slice(0,n):'';
const pulisciT=s=>window.Banca?Banca.pulisci(s):String(s).trim();
const pl=(n,uno,tanti)=>`${n} ${n===1?uno:tanti}`;
// 24c.14 (02, tornata 53 §2 punto 1): 🪙 per le entrate extra; 💶 vuol già dire "Incassato dai progetti" (§6 delle regole)
const ICONA='🪙';
const chiDi=x=>x.nome?`Da ${x.nome}`:x.fonte==='accredito'?'Accredito':'Bonifico ricevuto';
const NOTA_TASSE='Non conta per le tasse. Per i compensi di un lavoro usa «Progetti».';
const FUTURO='La data non può essere nel futuro: i soldi devono essere già arrivati.'; // D-078, testo di 02
const VENDITA='⚠ Se compri per rivendere o vendi in modo continuativo, questi soldi possono essere tassati: chiedi a un commercialista. L’app non li conta nelle tasse.'; // 04, D-074

// ---------- lettura prudente (03: i dati che arrivano da Drive non sono fidati) ----------
function extra(){const out=[];
  for(const [id,x] of Object.entries(EX())){if(!x||typeof x!=='object'||x.deleted||!dOk(x.data)||x.data>today()||!impOk(x.importo))continue;
    out.push({id,data:x.data,importo:x.importo,tipo:tipoDi(x.tipo)[0],...(x.tipo==='interessi'?{fonte:['deposito','btp','fondo'].includes(x.fonte)?x.fonte:'altro'}:{}),...(x.tipo==='mantenimento'&&x.mant?{mant:x.mant}:{}),nota:testo(x.nota),meseConto:x.meseConto,mese:meseContoDi(x.data,x.meseConto)});}
  return out.sort((a,b)=>a.data<b.data?-1:a.data>b.data?1:0);}
function daConf(){const out=[];
  for(const [id,x] of Object.entries(DC())){if(!x||typeof x!=='object'||x.deleted||!dOk(x.data)||!impOk(x.importo))continue;
    out.push({id,data:x.data,importo:x.importo,nome:testo(x.nome),fonte:x.fonte==='accredito'?'accredito':'bonifico',meseConto:x.meseConto});}
  return out.sort((a,b)=>a.data<b.data?-1:a.data>b.data?1:0);}

// ---------- nei conti: "Entrati" del mese ----------
const _indice=Entrate.indice;
Entrate.indice=function(){const I=_indice();
  for(const e of extra()){const x=I[e.mese]||(I[e.mese]={lav:0,pen:0,prog:0});x.ext=r2((x.ext||0)+e.importo);}
  return I;};

// ---------- pagina "Ancora da incassare": Entrate da confermare ed Entrate extra ----------
// 24c.14: testi definitivi di 02 (tornata 53 §1.3 e §1.6); importi in --ink senza "+" (le entrate da confermare non contano)
function righeConf(L){return L.map(x=>`<div class="ir"><span class="tx"><b class="dcchi">${esc(chiDi(x))}</b><small>${gmA(x.data)} · dalla lista movimenti</small></span><b class="imp">${eur(x.importo)}</b>`+
    `<button type="button" class="btn sm ghost" data-dc="${esc(x.id)}" aria-label="Scegli cos’è l’entrata di ${eur(x.importo)} del ${gmA(x.data)}">Scegli</button></div>`).join('');}
function righeExtra(L){return L.map(x=>{const t=tipoDi(x.tipo);
  return `<div class="ir"><span class="tx"><b><span aria-hidden="true">${t[1]}</span> ${t[2]}</b><small>${gmA(x.data)}${x.tipo==='interessi'&&x.fonte&&window.Risparmi?' · '+esc(Risparmi.nomeFonte(x.fonte)):''}${x.nota?' · '+esc(x.nota):''}${x.mese!==x.data.slice(0,7)?` · conta in ${esc(MESI[+x.mese.slice(5)-1])}`:''}</small></span>`+
    `<b class="imp">${eur(x.importo)}</b><button type="button" class="btn sm ghost" data-xe="${esc(x.id)}" aria-label="Modifica l’entrata extra di ${eur(x.importo)} del ${gmA(x.data)}">Modifica</button></div>`;}).join('');}
// 74: la parte del mantenimento per il coniuge è un reddito, il resto delle entrate extra no
function notaTasse(X){const M=window.MantCalc,V=M?M.voci(D().entrateFisse||{}):[];
  return M&&X.some(e=>e.tipo==='mantenimento'&&M.quota(M.mantDi(e,V),e.importo)>0)?'Non contano per le tasse, tranne il mantenimento per il coniuge: va nel 730.':'Non contano per le tasse.';}
function renderPagina(){const bc=$('rieConf'),bx=$('rieExtra');if(!bc||!bx)return;
  const C=daConf();
  bc.innerHTML=C.length?`<section class="card inarr" id="dcCard" aria-labelledby="dcT"><h3 id="dcT">${(window.IconaT?IconaT('palazzo'):'')}Entrate da confermare</h3>`+
    `<p class="muted sm" style="margin:0 0 4px">Soldi arrivati sul conto che Soldirini non sa riconoscere. Non contano nei soldi rimanenti finché non scegli cosa sono.</p>${righeConf(C)}</section>`:'';
  const anno=rieMode==='anno',y=cur.slice(0,4);const X=extra().filter(e=>anno?e.mese.startsWith(y+'-'):e.mese===cur);
  const tot=r2(X.reduce((a,e)=>a+e.importo,0));
  bx.innerHTML=X.length?`<section class="card inarr" aria-labelledby="xeT"><h3 id="xeT">${(window.IconaT?IconaT('moneta'):'')}Entrate extra ${anno?'del '+y:'di '+esc(monthName(cur))}</h3>`+
    `${righeExtra(X)}${X.length>1?`<div class="kv big"><span>Totale</span><b>${eur(tot)}</b></div>`:''}<p class="muted sm" style="margin:6px 0 0">${notaTasse(X)}</p></section>`:'';
  aggiornaRiquadro();}
const _rr=renderRiepilogo;renderRiepilogo=function(){_rr.apply(this,arguments);renderPagina();};

// ---------- 24c.14 (D-167 punto 2): entrate extra nel calendario e nel giorno aperto, nello stile delle spese ----------
const delGiorno=d=>extra().filter(e=>e.data===d);
const _renderCal13=renderCal;
renderCal=function(){_renderCal13.apply(this,arguments);const per={};for(const e of extra())if(e.data.startsWith(cur))per[e.data]=r2((per[e.data]||0)+e.importo);
  document.querySelectorAll('#grid [data-day]').forEach(b=>{const v=per[b.dataset.day],box=b.querySelector('.evs');
    if(v&&box)box.insertAdjacentHTML('beforeend',`<span class="ev sp ex" style="--c:#8a8f98">${ICONA} +${nf(v,v%1?2:0)} €</span>`);});};
const _apriGiorno13=apriGiorno;
apriGiorno=function(d){_apriGiorno13.apply(this,arguments);
  let box=$('dayExtra');if(!box){box=document.createElement('div');box.id='dayExtra';$('dayBox').appendChild(box);}
  const L=delGiorno(d);const tot=r2(L.reduce((a,e)=>a+e.importo,0));
  box.innerHTML=L.length?`<div class="tubox"><div class="tuh"><b><span aria-hidden="true">${ICONA}</span> Entrate extra</b><small class="muted">+ ${eur(tot)}</small></div>${L.map(e=>{const t=tipoDi(e.tipo);
    return `<div class="sprow"><span aria-hidden="true">${t[1]}</span><span class="tx"><b>${t[2]}</b>${e.nota?`<small>${esc(e.nota)}</small>`:''}</span><b>+ ${eur(e.importo)}</b>`+
      `<button type="button" class="btn sm ghost" data-xe="${esc(e.id)}" aria-label="Modifica l’entrata extra di ${eur(e.importo)} del ${gmA(e.data)}">Modifica</button></div>`;}).join('')}</div>`:'';};

// ---------- finestra: scegli cos'è / modifica un'entrata extra ----------
// 59: anche modo 'nb' = soldi in entrata da una notifica della banca (spesebanca.js). La voce è solo in memoria (EB-1 di 03):
// il nome di chi manda si mostra e serve alla proposta, ma non si salva mai (EB-2). Alla fine si chiama F.fatto(), che toglie la
// voce dall'elenco e manda il codice all'app (H6).
let F=null; // {modo:'dc'|'ex'|'nb', id, voce, scelta, tipo, fatto?, stip?}
const NO_DC='Per esempio soldi spostati da un tuo conto.',NO_NB='Per esempio soldi spostati da un tuo conto, o già segnati.';
const P_NO_DC='Si toglie dall’elenco e non conta nei soldi. Se importi di nuovo la stessa lista, non ricompare.',P_NO_NB='Si toglie dall’elenco e non conta nei soldi.';
const pagabili=()=>(window.dovuti?dovuti():[]).sort((a,b)=>(!!a.pag-!!b.pag)||b.ym.localeCompare(a.ym)||a.p.nome.localeCompare(b.p.nome));
function apri(modo,id,nb){
  const v=modo==='nb'?nb.voce:modo==='dc'?daConf().find(x=>x.id===id):extra().find(x=>x.id===id);if(!v)return;
  F={modo,id,voce:v,scelta:modo==='ex'?'extra':null,tipo:modo==='ex'?v.tipo:'restituzione',mant:Object.assign({},modo==='ex'?v.mant:null)};
  const sc=modo!=='ex';
  $('xeTit').textContent=modo==='nb'?'Soldi in entrata':modo==='dc'?'Entrata da confermare':'Entrata extra';
  $('xeSub').hidden=!sc;$('xeScelte').hidden=!sc;$('xeProp').hidden=true;
  $('xeSNoT').textContent=modo==='nb'?NO_NB:NO_DC;$('xePNo').textContent=modo==='nb'?P_NO_NB:P_NO_DC;
  const stip=modo==='nb'?nb.stip:[];F.stip=stip;$('xeSStip').hidden=!stip.length;
  $('xeSt').innerHTML=stip.map(x=>`<option value="${esc(x.key)}">${esc(x.titolo)} · ${esc(x.fonteNome)}${x.imp>0?' · '+eur(x.imp):''}${x.ent?' · già entrato':''}</option>`).join('');
  $('xeStData').value=v.data;$('xeStData').max=today();$('xeStImp').value=String(v.importo).replace('.',',');
  if(sc){$('xeChi').textContent=modo==='nb'?(v.nome||'Soldi arrivati sul conto'):chiDi(v);
    $('xeQuando').textContent=`${gmA(v.data)} · ${eur(v.importo)} · ${modo==='nb'?'dalla notifica della banca':'dalla lista movimenti'}`;
    for(const r of document.querySelectorAll('input[name="xeS"]'))r.checked=false;}
  if(modo==='nb'){F.fatto=nb.fatto;F.tipo='altro';}
  $('xeData').value=v.data;$('xeData').max=today();$('xeImp').value=String(v.importo).replace('.',',');$('xeNota').value=modo==='ex'?v.nota:'';
  $('xePgData').value=v.data;$('xePgData').max=today();$('xePgImp').value=String(v.importo).replace('.',',');
  const P=pagabili();$('xePg').innerHTML=P.map(d=>`<option value="${esc(d.key)}">${esc(d.p.nome)} · ${d.t==='r'?'Rimborsi spese':'Compensi'} di ${esc(monthName(d.ym))} · ${eur(d.imp)}${d.pag?' · già entrati':''}</option>`).join('');
  $('xePgVuoto').hidden=!!P.length;$('xePgCampi').hidden=!P.length;
  if(modo==='nb')proposta(nb.prop,P);
  $('xeDel').hidden=modo!=='ex';
  $('xeErr').hidden=true;aggiorna();$('xeModal').hidden=false;$('xeModal').querySelector('.sheet').scrollTop=0;document.body.classList.add('noscroll');}
// 59: la scelta proposta (EntrataBancaCalc.proponi) già segnata, con la frase che dice perché (testi da rivedere con 02)
function proposta(p,P){if(!p)return;let s=p.scelta,t='';const v=p.voce;
  if(p.gia)t=`Già segnato come entrato il ${gmA(p.gia.data)}: ${v.titolo} (${v.fonteNome}). Se sono gli stessi soldi, tocca «Togli dall’elenco».`;
  else if(p.doppia)t=`⚠ Forse è già segnata: un’entrata extra di ${eur(p.doppia.importo)} del ${gmA(p.doppia.data).slice(0,5)}. Se sono gli stessi soldi, tocca «Togli dall’elenco».`;
  else if(s==='stip'){if(F.stip.some(x=>x.key===p.key)){$('xeSt').value=p.key;t=`Sembra ${v.tipo==='pen'?'la pensione':'lo stipendio'}: ${v.titolo} (${v.fonteNome}).`;}else s='extra';}
  else if(s==='prog'){const k=p.key.slice(5);if(P.some(d=>d.key===k)){$('xePg').value=k;
      // P3 di 04: compensi + rimborsi dello stesso mese arrivati in un solo bonifico → si segnano tutti e due, ognuno col suo importo
      const ins=p.insieme&&p.insieme.map(x=>({k:x.key.slice(5),imp:x.imp}));
      if(ins&&ins.every(x=>P.some(d=>d.key===x.k))){F.insieme=ins;t=`Sembrano compensi e rimborsi di ${monthName(v.ym)} del progetto «${v.fonteNome}»: si segnano entrati tutti e due.`;}
      else t=`Sembra ${v.t==='r'?'il rimborso':'il compenso'}: ${v.titolo} del progetto «${v.fonteNome}».`;}else s='extra';}
  // voce 4: stesso importo dell'assegno unico in arrivo → «Entrata extra» con il tipo già scelto
  if(s==='extra'&&p.tipo==='assegno'){F.tipo='assegno';F.ymAss=v.ym;t=`Sembra l’assegno unico di ${monthName(v.ym)}.`;}
  if(s==='extra'&&!t)t='Non sembra uno stipendio né un compenso: scegli tu cos’è.';
  // P2 di 04: una voce simile è già entrata in quei giorni, ma con un altro importo o un altro giorno
  if(p.altro&&(s==='stip'||s==='prog'))t+=` Il ${gmA(p.altro.data).slice(0,5)} hai già segnato ${p.altro.importo!=null?eur(p.altro.importo)+' ':''}in «${p.altro.voce.titolo}»: sono altri soldi?`;
  F.scelta=s;const r=document.querySelector(`input[name="xeS"][value="${s}"]`);if(r)r.checked=true;
  $('xeProp').textContent=t;$('xeProp').hidden=!t;}
function chiudi(){$('xeModal').hidden=true;F=null;if([...document.querySelectorAll('.modal')].every(m=>m.hidden))document.body.classList.remove('noscroll');}
function chips(){$('xeTipi').innerHTML=TIPI.map(t=>`<button type="button" class="chip ${F.tipo===t[0]?'on':''}" data-xt="${t[0]}" aria-pressed="${F.tipo===t[0]}">${t[1]==='•'?t[2]:t[1]+' '+t[2]}</button>`).join('');}
// 74: le domande del mantenimento; se è un mese già in arrivo (stesso importo) valgono le risposte della voce mensile
function mantDom(){if(!F||!window.Mant)return;const on=F.tipo==='mantenimento';$('xeTasse').hidden=on;if(!on){F.lib=null;Mant.monta('xeMant',null);return;}
  const leg=F.modo==='ex'?Mant.legata(F.id):null;F.lib=leg?null:Mant.libera($('xeData').value,leggiNumero($('xeImp').value,true));
  Mant.monta('xeMant',{m:F.mant,ricevo:true,una:true,collegata:leg||(F.lib&&F.lib.ym)});}
function aggiorna(){if(!F)return;const s=F.scelta;
  $('xePExtra').hidden=s!=='extra';$('xePProg').hidden=s!=='prog';$('xePNo').hidden=s!=='no';$('xePStip').hidden=s!=='stip';
  const st=F.stip&&F.stip.find(x=>x.key===$('xeSt').value);$('xeStGia').hidden=!(s==='stip'&&st&&st.ent);
  if(st&&st.ent)$('xeStGia').textContent=`⚠ Già segnato come entrato il ${gmA(st.ent.data)}. Salvando, lo sostituisci con questo.`;
  chips();$('xeVendita').hidden=F.tipo!=='vendita';mantDom();contaIn();
  const k=$('xePg').value,d=pagabili().find(x=>x.key===k);
  notePg(s,d);
  $('xePgGia').hidden=!(s==='prog'&&d&&d.pag);if(d&&d.pag)$('xePgGia').textContent=`⚠ Già segnati come entrati il ${gmA(d.pag.data)}. Salvando, li sostituisci con questi.`;
  const b=$('xeOk');b.disabled=!s||(s==='prog'&&!pagabili().length);
  b.textContent=F.modo==='ex'?'Salva':s==='prog'?'Segna come entrati':s==='stip'?'Segna come entrato':s==='no'?'Togli dall’elenco':s==='extra'?'Salva l’entrata extra':'Salva';
  b.classList.toggle('danger',s==='no');}
// 24c.41 · D-188 n. 9 (consiglio A, domande 95 e 96; testi del report 04 t53): solo per i compensi (i rimborsi non sono tasse).
// (a) la data del bonifico è in un altro anno del mese delle attività → le tasse seguono l'anno in cui ti pagano;
// (b) il bonifico è diverso di oltre 1,00 € da quanto aspetta il progetto → per le tasse conta tutto il mese come pagato.
function notePg(s,d){const a=$('xePgAnno'),b=$('xePgDiff');a.hidden=b.hidden=true;if(s!=='prog'||!d||d.t!=='o')return;
  const data=$('xePgData').value,imp=leggiNumero($('xePgImp').value,true);
  if(dOk(data)&&data.slice(0,4)!==d.ym.slice(0,4)){a.textContent=`Contano nelle tasse del ${data.slice(0,4)}: conta l’anno in cui ti pagano.`;a.hidden=false;}
  if(imp>0&&Math.abs(r2(imp-d.imp))>1){b.textContent=`Il progetto aspetta ${eur(d.imp)}: per le tasse conta tutto il mese come pagato.`;b.hidden=false;}}
// "Conta in {mese}." sotto Giorno, quando il mese in cui conta è diverso da quello del giorno (§13 delle regole)
function contaIn(){if(!F)return;const d=$('xeData').value,el=$('xeConta');if(!dOk(d)){el.hidden=true;return;}
  const m=meseContoDi(d,mc(F.voce,d).meseConto);el.hidden=m===d.slice(0,7);if(!el.hidden)el.textContent=`Conta in ${MESI[+m.slice(5)-1]}.`;}
function errore(t){$('xeErr').textContent=t;$('xeErr').hidden=false;return false;}
// data e importo dei campi: {data, importo} oppure false (con l'errore scritto)
function letti(idD,idI){const data=$(idD).value,imp=leggiNumero($(idI).value,true);
  if(!dOk(data))return errore('Scrivi la data.');if(data>today())return errore(FUTURO);
  if(!(imp>0))return errore('Scrivi l’importo.');return {data,importo:r2(imp)};}
// il mese in cui conta (D-152) resta solo se la data è quella del movimento
const mc=(v,data)=>data===v.data&&/^\d{4}-(0[1-9]|1[0-2])$/.test(v.meseConto||'')?{meseConto:v.meseConto}:{};
function togliConf(id,esito){DC()[id]={id,deleted:true,esito,updatedAt:Date.now()};} // senza nome, importo e data (03)
function salva(){if(!F)return;const v=F.voce,now=Date.now();let msg='';
  if(F.scelta==='extra'){const x=letti('xeData','xeImp');if(!x)return;const nota=testo($('xeNota').value);
    // voce 4: un assegno unico prende l'id del mese ancora in arrivo; se il mese segnato diventa un altro tipo, la voce cambia id
    // e il mese torna in arrivo
    // 74: lo stesso per un mese di mantenimento
    const ma=F.tipo==='mantenimento'&&!!window.Mant,em=ma?Mant.errore('xeMant',x.importo):'';if(em){errore(em);vaiAlCampo('xeMantParte');return;}
    const via=F.modo==='ex'&&(/^assegno-\d{4}-\d{2}$/.test(F.id)&&F.tipo!=='assegno'||!!window.MantCalc&&!!MantCalc.daId(F.id)&&!ma||ma&&!!F.lib&&F.lib.id!==F.id);
    const prima=F.modo==='ex'?EX()[F.id]:null;
    const id=F.modo==='ex'&&!via?F.id:(F.tipo==='assegno'&&window.Assegno&&Assegno.idLibero(x.data,F.ymAss))||(ma&&F.lib&&F.lib.id)||uid();
    if(via)EX()[F.id]={id:F.id,deleted:true,updatedAt:now};
    EX()[id]={id,data:x.data,...mc(v,x.data),importo:x.importo,tipo:F.tipo,nota,...(prima&&prima.origine||F.modo!=='ex'?{origine:'banca'}:{}),created:prima&&prima.created||now,updatedAt:now};
    if(ma)Mant.scrivi(EX()[id],F.lib?F.lib.v.mant:F.mant);
    if(F.modo==='dc')togliConf(F.id,'extra');msg=F.modo==='ex'?'✓ Entrata extra salvata.':`✓ Entrata extra salvata: conta in ${MESI[+meseContoDi(x.data,EX()[id].meseConto).slice(5)-1]}.`;}
  else if(F.scelta==='prog'){const k=$('xePg').value,d=pagabili().find(x=>x.key===k);if(!d)return errore('Scegli a cosa si riferisce.');
    const x=letti('xePgData','xePgImp');if(!x)return;
    const ins=F.modo==='nb'&&F.insieme&&F.insieme[0].k===k&&Math.round(x.importo*100)===Math.round((F.insieme[0].imp+F.insieme[1].imp)*100)?F.insieme:null;
    if(ins){for(const y of ins)pagamenti()[y.k]={pagato:true,data:x.data,importo:r2(y.imp),updatedAt:now};
      msg=`✓ Compensi e rimborsi di ${MESI[+d.ym.slice(5)-1]} segnati come entrati.`;}
    else{pagamenti()[k]={pagato:true,data:x.data,...mc(v,x.data),importo:x.importo,updatedAt:now};if(F.modo==='dc')togliConf(F.id,'progetto');
    msg=`✓ ${d.t==='r'?'Rimborsi':'Compensi'} di ${MESI[+d.ym.slice(5)-1]} segnati come entrati.`;}}
  else if(F.scelta==='stip'&&F.modo==='nb'){const st=F.stip.find(x=>x.key===$('xeSt').value);if(!st)return errore('Scegli lo stipendio o la pensione.');
    const x=letti('xeStData','xeStImp');if(!x)return;
    // come «È entrato» (entrate.js): data e importo, niente nome di chi manda (EB-2)
    EN()[st.key]={entrato:true,data:x.data,importo:x.importo,updatedAt:now};
    msg=`✓ ${st.titolo} segnato come entrato: conta nei soldi di ${monthName(Entrate.meseConta(st.key,Entrate.leggi(EN()[st.key])))}.`;}
  else if(F.scelta==='no'){if(F.modo==='dc')togliConf(F.id,'no');msg='✓ Tolta dall’elenco.';}
  else return;
  const fatto=F.modo==='nb'?F.fatto:null;
  chiudi();changed();render();giornoAperto();toast(msg);if(typeof fatto==='function')fatto();}
// 59: soldi in entrata da una notifica della banca. e = {imp, data, chi} (solo in memoria), fatto = chiamata dopo il salvataggio.
// Le voci attese sono quelle del mese della data e del mese prima (lo stipendio di novembre entra a dicembre, D-253).
function daNotifica(e,fatto){const EB=window.EntrataBancaCalc;if(!EB||!e||!(e.imp>0)||!dOk(e.data))return;
  const ym=e.data.slice(0,7),prima=Comuni.mesePrima(ym);
  const viste=new Set(),V=[];
  for(const m of [ym,prima])for(const v of Entrate.voci(m))if(!viste.has(v.key)&&['lav','pen','prog'].includes(v.tipo)){viste.add(v.key);V.push(v);}
  const voci=V.map(v=>({key:v.key,tipo:v.tipo,t:v.t,nome:v.fonteNome,imp:v.pr&&typeof v.pr.imp==='number'?v.pr.imp:null,ym:v.ym,mp:window.EntrateCalc?EntrateCalc.mesePaga(v):v.ym,ent:v.ent?{data:v.ent.data,importo:typeof v.ent.importo==='number'?v.ent.importo:null}:null,titolo:v.titolo,fonteNome:v.fonteNome}));
  if(window.Assegno)voci.push(...Assegno.perBanca(ym)); // voce 4: solo il mese dell'entrata
  const prop=EB.proponi({imp:e.imp,data:e.data,chi:e.chi||''},voci,extra().map(x=>({data:x.data,importo:x.importo})));
  const stip=voci.filter(v=>v.tipo==='lav'||v.tipo==='pen');
  apri('nb',null,{voce:{data:e.data,importo:e.imp,nome:e.chi||''},prop,stip,fatto});}
// stessa conferma dell'eliminazione di una spesa giornaliera (02, tornata 53 §1.6)
// 24c.53 (Ste, 09/12): la voce resta intera nel cestino per 30 giorni; poi resta solo il segno (svuotaVecchi in tasse.js, D-105, D-164)
async function elimina(){if(!F||F.modo!=='ex')return;const id=F.id,v=F.voce;
  if(!await conferma(`Eliminare l’entrata extra di ${eur(v.importo)}?`,'Elimina','danger'))return;
  const now=Date.now();EX()[id]=Object.assign({},EX()[id],{deleted:true,deletedAt:now,updatedAt:now});chiudi();changed();render();giornoAperto();toast('✓ Entrata extra eliminata: è nel cestino per 30 giorni.');}
// se il giorno è aperto (modifica dal giorno), si ridisegna come dopo l'eliminazione di una spesa
function giornoAperto(){if(!$('dayModal').hidden)apriGiorno(selDay);}

// ---------- dopo "Importa": riquadro "Nella lista ci sono N entrate da controllare" (banca.js) ----------
// 24c.14: testi definitivi di 02 (tornata 53 §1.2); il numero è quello delle voci di questa lista ancora da scegliere
let ultimiIds=[];
function testoRiquadro(n){return n===1?'<b>Nella lista c’è 1 entrata da confermare.</b> Finché non scegli cos’è, non conta nei soldi.'
  :`<b>Nella lista ci sono ${n} entrate da confermare.</b> Finché non scegli cosa sono, non contano nei soldi.`;}
function riquadro(ids,dopo){document.querySelectorAll('.dcnote').forEach(e=>e.remove());ultimiIds=Array.isArray(ids)?ids:[];
  const n=ultimiIds.filter(id=>daConf().some(x=>x.id===id)).length;if(!n||!dopo)return;
  const el=document.createElement('div');el.className='note dcnote';el.setAttribute('role','status');
  el.innerHTML=`<span>${testoRiquadro(n)}</span><button type="button" class="btn sm" data-dcvai aria-label="Controlla le entrate da confermare">Controlla</button>`;
  dopo.insertAdjacentElement('afterend',el);}
// 24c.20: il riquadro da aggiornare è quello sotto il pulsante usato, mai quello dentro la finestra della banca (#bcModal, banca.js riqConf):
// prima un render() qualunque (per esempio la sincronizzazione dopo «Archivia su Drive») trovava quello della finestra e lo toglieva,
// insieme al suo «Controlla» (prova v24c17 instabile, 2 volte su 15 anche sulla 24c.19)
function aggiornaRiquadro(){const el=[...document.querySelectorAll('.dcnote')].find(e=>!e.closest('#bcModal'));if(!el)return;
  const n=ultimiIds.filter(id=>daConf().some(x=>x.id===id)).length;if(!n){el.remove();return;}el.querySelector('span').innerHTML=testoRiquadro(n);}
function vai(){document.querySelectorAll('.dcnote').forEach(e=>e.remove());vaiA('dinc');
  const c=$('dcCard');if(c){c.scrollIntoView({block:'start'});c.querySelector('[data-dc]')?.focus({preventScroll:true});}}

// ---------- 🪙 Entrata extra in Nuova attività (come l'uscita fissa, soldi.js FissaEv) ----------
let exTipo='restituzione',exData='',exMant={};
function exPrepara(dates,modifica){const s=$('secExtra');if(!s)return;const una=dates.length===1&&!modifica;s.hidden=!una;s.open=false;if(!una)return;
  exTipo='restituzione';exData=dates[0];exMant={};$('evExImp').value='';$('evExNota').value='';$('evExErr').hidden=true;exMese();exChips();exSum();}
// «Arriva ogni mese» parte acceso solo se quella voce mensile non c'è ancora
function exMese(){$('evExMese').checked=exTipo==='mantenimento'?!(window.Mant&&Mant.voci().length):!(window.Assegno&&Assegno.voce());}
function exChips(){$('evExTipi').innerHTML=TIPI.map(t=>`<button type="button" class="chip ${exTipo===t[0]?'on':''}" data-ext="${t[0]}" aria-pressed="${exTipo===t[0]}">${t[1]} ${t[2]}</button>`).join('');
  $('evExVendita').hidden=exTipo!=='vendita';
  // voce 4: con «Assegno unico» cambiano le frasi e, al posto della nota, c'è «Arriva ogni mese»
  // 74: con «Mantenimento» le domande di mant.js, che dicono anche le tasse
  const as=exTipo==='assegno',ma=exTipo==='mantenimento'&&!!window.Mant,ogni=as||ma;$('evExMeseL').hidden=!ogni;$('evExNotaL').hidden=ogni;$('evExImpL').classList.toggle('s2',ogni);
  $('evExIntro').hidden=ma;$('evExTasse').hidden=ma;exMantDom();
  $('evExIntro').textContent=as?AS_INTRO:EX_INTRO;$('evExTasse').textContent=as?AS_TASSE:NOTA_TASSE;}
const EX_INTRO=$('evExIntro').textContent,AS_INTRO='L’importo che l’INPS versa a te. Lo vedi sul sito dell’INPS o nel bonifico.';
const AS_TASSE='Non è tassato e non va nel 730. Sostituisce le detrazioni per i figli sotto i 21 anni.';
const mensile=()=>$('evExMese').checked&&(exTipo==='assegno'&&!!window.Assegno||exTipo==='mantenimento'&&!!window.Mant);
let exLib=null; // 74: il mese in arrivo con lo stesso importo, se è un'entrata sola
function exMantDom(){if(!window.Mant)return;exLib=null;if(exTipo!=='mantenimento'){Mant.monta('evExMant',null);return;}
  const una=!mensile();if(una)exLib=Mant.libera(exData,leggiNumero($('evExImp').value,true));Mant.monta('evExMant',{m:exMant,ricevo:true,una,collegata:exLib&&exLib.ym});}
function exSum(){const imp=leggiNumero($('evExImp').value);$('secExtraSum').textContent=imp>0?'+ '+eur(imp):'';}
const exCompilata=()=>!!$('secExtra')&&!$('secExtra').hidden&&(leggiNumero($('evExImp').value)>0||!!$('evExNota').value.trim());
function exErrore(t,id){$('evExErr').textContent=t;$('evExErr').hidden=false;$('secExtra').open=true;vaiAlCampo(id||'evExErr');return false;}
function exValida(){$('evExErr').hidden=true;const imp=leggiNumero($('evExImp').value,true);
  if(!(imp>0))return exErrore('Scrivi l’importo.','evExImp');if(!dOk(exData))return exErrore('Scrivi la data.');if(exData>today()&&!mensile())return exErrore(FUTURO);
  const em=exTipo==='mantenimento'&&window.Mant?Mant.errore('evExMant',imp):'';if(em)return exErrore(em,'evExMantParte');return true;}
function exSalva(){const now=Date.now(),imp=r2(leggiNumero($('evExImp').value,true));
  if(exTipo==='mantenimento'&&window.Mant){if(mensile()){Mant.salvaMensile(exData.slice(0,7),imp,exMant);return 'mantenimento';}
    const id=exLib?exLib.id:uid();EX()[id]=Mant.scrivi({id,data:exData,importo:imp,tipo:exTipo,nota:'',created:now,updatedAt:now},exLib?exLib.v.mant:exMant);return id;}
  if(mensile()){Assegno.salvaMensile(exData.slice(0,7),imp);return 'assegno';} // il mese si segna poi con «È entrato» (D-009)
  const as=exTipo==='assegno',id=as&&window.Assegno&&Assegno.idLibero(exData)||uid();
  EX()[id]={id,data:exData,importo:imp,tipo:exTipo,nota:as?'':testo($('evExNota').value),created:now,updatedAt:now};return id;}
window.ExtraEv={prepara:exPrepara,compilata:exCompilata,valida:exValida,salva:exSalva};

function bind(){
  document.addEventListener('click',e=>{const t=e.target;
    const a=t.closest('[data-dc]');if(a){apri('dc',a.dataset.dc);return;}
    const b=t.closest('[data-xe]');if(b){const id=b.dataset.xe;if(window.Risparmi&&extra().some(x=>x.id===id&&x.tipo==='interessi'))Risparmi.apriInteressi(id,'conto');else apri('ex',id);return;}
    if(t.closest('[data-dcvai]')){vai();return;}
    const c=t.closest('[data-xt]');if(c&&F){F.tipo=c.dataset.xt;aggiorna();return;}
    const d=t.closest('[data-ext]');if(d){const cambia=exTipo!==d.dataset.ext;exTipo=d.dataset.ext;if(cambia)exMese();exChips();}});
  $('xeScelte').addEventListener('change',e=>{if(e.target.name==='xeS'&&F){F.scelta=e.target.value;aggiorna();}});
  $('xePg').addEventListener('change',aggiorna);$('xeSt').addEventListener('change',aggiorna);$('xePgData').addEventListener('input',aggiorna);$('xePgImp').addEventListener('input',aggiorna);$('xeData').addEventListener('input',()=>{contaIn();mantDom();});$('xeImp').addEventListener('input',mantDom);
  $('xeClose').onclick=chiudi;$('xeAnn').onclick=chiudi;$('xeOk').onclick=salva;$('xeDel').onclick=elimina;
  $('xeModal').addEventListener('click',e=>{if(e.target.id==='xeModal')chiudi();});
  $('evExImp').addEventListener('input',()=>{exSum();if(exTipo==='mantenimento'&&!mensile())exMantDom();});$('evExMese').addEventListener('change',exMantDom);}
bind();
window.EntrateExtra={extra,daConf,apri,riquadro,TIPI,delGiorno,tipoDi,daNotifica};
})();
