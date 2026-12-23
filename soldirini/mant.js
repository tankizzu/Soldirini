'use strict';
// ================= Soldirini 74 · Assegno di mantenimento pagato e ricevuto (voce 9; prototipo approvato da Ste il 23/12/2026) =================
// Piano consegne/assegno-mantenimento-piano-2026-12-22.md (testi fiscali di 04, grafica di 02, dati di 03). Le regole sono in mantcalc.js.
// Qui: le domande «Per chi è?» usate dalle uscite fisse (soldi.js) e dalle entrate extra (extra.js), la sezione nella pagina Extra e il
// foglio «Mantenimento». La sezione di «Per il 730» sta in per730.js. Mai nomi né codici fiscali (MA-1).
(function(){
const AC=window.AssegnoCalc,MC=window.MantCalc,TIPO=MC.TIPO;
const EF=()=>D().entrateFisse||(D().entrateFisse={});
const EX=()=>D().entrateExtra||(D().entrateExtra={});
const ora=()=>today().slice(0,7);
const extra=()=>EntrateExtra.extra();
const voci=()=>MC.voci(D().entrateFisse||{});
const nomeM=ym=>MESI[+ym.slice(5)-1].toLowerCase();
const aMese=ym=>(/^[aeiou]/.test(nomeM(ym))?'ad ':'a ')+nomeM(ym); // «ad agosto»
const giornoM=d=>`${+d.slice(8)} ${nomeM(d.slice(0,7))}`;
const scritto=v=>v==null?'':String(v).replace('.',',').replace(/,(\d)$/,',$10');

// ---------- domande: «Per chi è?», la parte del coniuge, il documento ----------
const CHI=[['coniuge','Coniuge o ex'],['figli','Figli'],['tutti','Entrambi']];
const pill=(a,v,on,t)=>`<button type="button" class="chip ${on?'on':''}" data-${a}="${v}" aria-pressed="${on}">${t}</button>`;
const BOX={}; // id del riquadro → {m: le risposte, che si scrivono sul posto, ricevo, una: arriva una volta sola, collegata: la voce mensile già in arrivo}
function effetto(m,o){
  if(m.chi==='figli')return 'Non cambia le tasse: per i figli non si toglie dal reddito di chi paga e non è un reddito per chi riceve.';
  if(m.uff===false)return 'Senza un documento ufficiale non entra nel 730.';
  if(m.uff!==true)return 'Finché non rispondi, non entra nel 730.';
  if(o.ricevo)return (m.chi==='tutti'?'La parte per il coniuge è un reddito e va nel 730. Quella per i figli no.':'È un reddito: va nel 730 e Soldirini lo conta nelle tasse.')+(o.una?' Una somma unica al posto dell’assegno mensile invece non è un reddito: per quella scegli «Altro».':'');
  return (m.chi==='tutti'?'La parte per il coniuge si toglie':'Si toglie')+' dal reddito nel 730. Se la trattiene il datore dalla busta, non aggiungerla qui: scrivi il totale dell’anno in «Per il 730».';}
function disegna(id){const o=BOX[id],b=$(id);if(!b)return;b.hidden=!o;if(!o){b.innerHTML='';return;}const m=o.m;
  if(o.collegata){b.innerHTML=`<p class="muted sm">È il mantenimento già in arrivo ${aMese(o.collegata)}: per le tasse valgono le risposte che hai dato lì.</p>`;return;}
  let h=`<p class="sm dom730">Per chi è?</p><div class="spcats" role="group" aria-label="Per chi è?">${CHI.map(([k,t])=>pill('mchi',k,m.chi===k,t)).join('')}</div>`;
  if(m.chi==='tutti')h+=`<label>Parte per il coniuge (€, facoltativa)<input inputmode="decimal" id="${id}Parte" data-mparte value="${esc(scritto(m.parte))}" placeholder="metà" autocomplete="off"></label><p class="muted sm" style="margin-top:2px">Se il documento non divide la cifra, lascia vuoto: per le tasse vale la metà.</p>`;
  if(m.chi==='coniuge'||m.chi==='tutti')h+=`<p class="sm dom730">L’ha stabilito un giudice o un accordo ufficiale?</p><div class="spcats" role="group" aria-label="L’ha stabilito un giudice o un accordo ufficiale?">${pill('muff','si',m.uff===true,'Sì')}${pill('muff','no',m.uff===false,'No')}</div>`;
  if(m.chi)h+=`<p class="muted sm" aria-live="polite">${effetto(m,o)}</p>`;b.innerHTML=h;}
// o = {m, ricevo, una, collegata} oppure null (riquadro nascosto)
function monta(id,o){BOX[id]=o||null;disegna(id);}
document.addEventListener('click',e=>{const b=e.target.closest('[data-mchi],[data-muff]'),q=b&&b.closest('.mantQ'),o=q&&BOX[q.id];if(!o)return;const d=b.dataset;
  if(d.mchi)o.m.chi=d.mchi;else o.m.uff=d.muff==='si';disegna(q.id);
  q.querySelector(d.mchi?`[data-mchi="${d.mchi}"]`:`[data-muff="${d.muff}"]`).focus({preventScroll:true});});
document.addEventListener('input',e=>{const t=e.target;if(!t.matches||!t.matches('[data-mparte]'))return;const o=BOX[t.closest('.mantQ').id];if(!o)return;
  const v=t.value.trim()?leggiNumero(t.value,true):null;if(v==null)delete o.m.parte;else o.m.parte=v;});
// testo dell'errore, o '' ; il campo è <id>Parte
function errore(id,imp){const o=BOX[id],t=$(id+'Parte');if(!o||o.collegata||!t||!t.value.trim())return '';const v=leggiNumero(t.value,true);
  return v==null||!(v>=0)?'Scrivi la parte per il coniuge, oppure lascia vuoto.':v>imp?'La parte per il coniuge non può superare l’importo.':'';}
// le risposte da salvare, ripulite, o null
const risposte=id=>BOX[id]?MC.pulito(BOX[id].m):null;
// scrive o toglie le risposte su una voce
function scrivi(x,m){const p=MC.pulito(m);if(p)x.mant=p;else delete x.mant;return x;}

// ---------- per gli altri file ----------
const inArrivo=ym=>AC.inArrivo(voci(),ym,extra(),ora());
// una voce scritta a mano o dalla banca con lo stesso importo di un mese ancora in arrivo segna quel mese: {id, ym} o null (solo se la
// persona ha scelto «Mantenimento»: dalla banca non si propone mai, MA-5)
function libera(data,imp){if(!data||!(imp>0))return null;const ym=data.slice(0,7),X=extra();
  const v=voci().find(x=>AC.atteso(x,ym,X,ora())===r2(imp));return v?{id:AC.idMese(v,ym),ym,v}:null;}
// il mese a cui è già legata un'entrata salvata, se la voce mensile c'è ancora
function legata(id){const d=MC.daId(id);return d&&voci().some(v=>v.id===d.voce)?d.ym:null;}
function salvaMensile(dal,imp,m){const id=uid();EF()[id]=scrivi(AC.conImporto(null,dal,imp,Date.now(),{id,tipo:TIPO}),m);}

// ---------- sezione nella pagina Extra: un riquadro per ogni assegno ----------
function disegnaExtra(){const b=$('rieMant');if(!b)return;const V=rieMode==='anno'?[]:voci().filter(v=>cur>=v.importi[0].dal),X=extra();
  b.innerHTML=V.map((v,n)=>{const i=AC.importoNel(v,cur),att=AC.atteso(v,cur,X,ora()),e=AC.arrivato(v,cur,X),ult=i||v.importi.filter(x=>x.imp>0).pop();if(!ult)return '';
    const nome='Mantenimento'+(V.length>1?' '+(n+1):''),chi=v.mant&&CHI.find(c=>c[0]===v.mant.chi)[1],id=esc(v.id);
    return `<section class="card inarr" aria-labelledby="maT${n}"><h3 id="maT${n}">${nome}</h3>`+
      (att!=null?`<div class="ir"><span class="tx"><b>In arrivo ${aMese(cur)}</b><small>Conta quando è entrato</small></span><b class="imp">${eur(att)}</b><button type="button" class="btn sm" data-maen="${id}" aria-label="${nome} di ${esc(monthName(cur))}, ${eur(att)}: è entrato">È entrato</button></div>`
        :e?`<div class="ir"><span class="tx"><b>Entrato il ${giornoM(e.data)}</b></span><b class="imp">${eur(e.importo)}</b></div>`:'')+
      `<button type="button" class="kv rigabtn auOgni" data-maapri="${id}"><span>Ogni mese<small class="muted">${chi?chi+', ':''}${v.al?'fino '+aMese(v.al)+' '+v.al.slice(0,4):'da '+monthName(ult.dal)}</small></span><b>${eur(ult.imp)} ›</b></button></section>`;}).join('');}
const _rr=renderRiepilogo;renderRiepilogo=function(){_rr.apply(this,arguments);disegnaExtra();};

async function entrato(k){const v=voci().find(x=>x.id===k),ym=cur;if(!v)return;const imp=AC.atteso(v,ym,extra(),ora());if(imp==null)return;
  // forse è già scritto a mano: stesso importo nello stesso mese (i mesi degli altri assegni no)
  const g=extra().find(e=>e.mese===ym&&e.importo===imp&&!legata(e.id));
  if(g&&!await conferma(`${esc(monthName(ym).replace(/^./,c=>c.toUpperCase()))} ha già un’entrata extra di ${eur(imp)}, del ${giornoM(g.data)}. Il mantenimento è un’altra entrata?`,'Sì, è un’altra'))return;
  const id=AC.idMese(v,ym),t=Date.now();EX()[id]=scrivi({id,data:AC.dataArrivo(ym,today()),importo:imp,tipo:TIPO,nota:'',created:t,updatedAt:t},v.mant);
  changed();render();toast('✓ Mantenimento entrato.');}

// ---------- foglio «Mantenimento» ----------
let F=null; // {id, i valori all'apertura}
function apri(k){const v=voci().find(x=>x.id===k);if(!v)return;const i=AC.importoNel(v,cur)||v.importi.filter(x=>x.imp>0).pop();if(!i)return;
  const dal=v.al&&cur>v.al?i.dal:cur;F={id:k,imp:scritto(i.imp),dal,primo:v.importi[0].dal};
  $('maImp').value=F.imp;$('maDal').value=dal;$('maAl').value=v.al||'';$('maFineBox').hidden=!v.al;$('maFine').setAttribute('aria-expanded',String(!!v.al));$('maErr').hidden=true;alVuoto();
  monta('maDom',{m:Object.assign({},v.mant),ricevo:true});
  $('maModal').hidden=false;$('maModal').querySelector('.sheet').scrollTop=0;document.body.classList.add('noscroll');}
function alVuoto(){$('maAl').parentNode.classList.toggle('vuoto',!$('maAl').value);}
function chiudi(){$('maModal').hidden=true;F=null;monta('maDom',null);if([...document.querySelectorAll('.modal')].every(m=>m.hidden))document.body.classList.remove('noscroll');}
function err(t,id){$('maErr').textContent=t;$('maErr').hidden=false;vaiAlCampo(id);}
function salva(){if(!F)return;const imp=leggiNumero($('maImp').value,true),dal=$('maDal').value,al=$('maFineBox').hidden?'':$('maAl').value;
  if(!(imp>0&&imp<1e6))return err('Scrivi l’importo.','maImp');if(!AC.ymOk(dal))return err('Scegli da quale mese.','maDal');
  const ep=errore('maDom',imp);if(ep)return err(ep,'maDomParte');
  let x=EF()[F.id];if(!x||x.deleted)return chiudi();const t=Date.now(),cambia=$('maImp').value!==F.imp||dal!==F.dal;
  if(al){const da=cambia?dal:F.primo;if(!AC.ymOk(al)||al<da)return err(`Scegli un ultimo mese da ${monthName(da)} in poi.`,'maAl');}
  if(cambia)x=AC.conImporto(x,dal,imp,t);
  const m=risposte('maDom'),prima=JSON.stringify(MC.pulito(x.mant));x=scrivi(AC.conFine(x,al,t),m);EF()[F.id]=x;
  // anche i mesi già entrati prendono le risposte nuove: la loro copia serve se un giorno l'assegno si toglie
  if(prima!==JSON.stringify(m))for(const [k,e] of Object.entries(EX())){const d=e&&!e.deleted&&e.tipo===TIPO&&MC.daId(k);if(d&&d.voce===F.id){EX()[k]=scrivi(Object.assign({},e,{updatedAt:t}),m);}}
  chiudi();changed();render();toast('✓ Mantenimento salvato.');}
async function elimina(){if(!F)return;const k=F.id;if(!await conferma('Eliminare il mantenimento? I mesi già entrati restano tra le entrate extra.','Elimina','danger'))return;
  if(EF()[k])EF()[k]={id:k,tipo:TIPO,deleted:true,updatedAt:Date.now()};chiudi();changed();render();toast('✓ Mantenimento eliminato.');} // MA-7: resta solo il segno

document.addEventListener('click',e=>{const a=e.target.closest('[data-maen]'),b=e.target.closest('[data-maapri]');if(a)entrato(a.dataset.maen);else if(b)apri(b.dataset.maapri);});
$('maFine').onclick=()=>{const b=$('maFineBox');b.hidden=!b.hidden;$('maFine').setAttribute('aria-expanded',String(!b.hidden));if(b.hidden)$('maAl').value='';alVuoto();};
$('maAl').addEventListener('input',alVuoto);$('maAl').addEventListener('change',alVuoto);
$('maClose').onclick=chiudi;$('maOk').onclick=salva;$('maDel').onclick=elimina;
$('maModal').addEventListener('click',e=>{if(e.target.id==='maModal')chiudi();});
window.Mant={voci,inArrivo,libera,legata,salvaMensile,monta,errore,risposte,scrivi};
})();
