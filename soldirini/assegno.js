'use strict';
// ================= Soldirini · Assegno unico dentro Entrate extra (voce 4; scelta di Ste del 23/12/2026) =================
// Prototipo e testi approvati: consegne/assegno-unico-piano-2026-12-22.md (testi fiscali di 04, grafica di 02). Le regole sono in
// assegnocalc.js. Qui: la sezione nella pagina Extra, il foglio «Assegno unico» e i dati per extra.js, soldi.js e la banca.
(function(){
const AC=window.AssegnoCalc,TIPO='assegno';
const EF=()=>D().entrateFisse||(D().entrateFisse={});
const leggiEF=()=>D().entrateFisse||{};
const EX=()=>D().entrateExtra||(D().entrateExtra={});
const ora=()=>today().slice(0,7);
const extra=()=>EntrateExtra.extra();
const voce=()=>AC.voci(leggiEF(),TIPO)[0]||null;
const nomeM=ym=>MESI[+ym.slice(5)-1].toLowerCase();
const vocale=ym=>/^[aeiou]/.test(nomeM(ym)); // «ad agosto», «da ottobre»
const aMese=ym=>(vocale(ym)?'ad ':'a ')+nomeM(ym);
const giornoM=d=>`${+d.slice(8)} ${nomeM(d.slice(0,7))}`;
const scritto=v=>String(v).replace('.',',').replace(/,(\d)$/,',$10');

// ---------- per gli altri file ----------
// soldi in arrivo nel mese (nota del pulsantone «Entrate extra»); non contano finché non sono entrati
const inArrivo=ym=>{const v=voce();return v?AC.inArrivo([v],ym,extra(),ora()):0;};
// l'id per un'entrata di tipo assegno scritta a mano o dalla banca: quello del mese ancora in arrivo, così il mese risulta arrivato
function idLibero(data,ymProposto){const v=voce();if(!v)return null;const X=extra();
  for(const ym of [ymProposto,data.slice(0,7)])if(ym&&AC.atteso(v,ym,X,ora())!=null)return AC.idMese(v,ym);return null;}
// la voce da proporre per una notifica della banca del mese (entratabancacalc.js, tipo 'ass'). Solo il mese dell'entrata: con lo
// stesso importo ogni mese, una seconda notifica finirebbe su un mese vecchio mai segnato
function perBanca(ym){const v=voce(),i=v&&AC.importoNel(v,ym);if(!i)return [];const e=AC.arrivato(v,ym,extra());
  return [{key:'ass|'+ym,tipo:'ass',nome:'INPS',imp:i.imp,ym,mp:ym,ent:e?{data:e.data,importo:e.importo}:null,titolo:'Assegno unico',fonteNome:monthName(ym)}];}
function salvaMensile(dal,imp){EF()[AC.ID]=AC.conImporto(EF()[AC.ID],dal,imp,Date.now());}

// ---------- sezione nella pagina Extra ----------
function disegna(){const b=$('rieAssegno');if(!b)return;const v=voce(),primo=v&&v.importi[0].dal;
  if(!v||rieMode==='anno'||cur<primo){b.innerHTML='';return;}
  const X=extra(),i=AC.importoNel(v,cur),att=AC.atteso(v,cur,X,ora()),e=AC.arrivato(v,cur,X);
  const marzo=i&&cur.slice(5)==='03'&&cur<=ora()&&i.dal<cur;
  const ult=i||v.importi.filter(x=>x.imp>0).pop();if(!ult)return void(b.innerHTML='');
  b.innerHTML=`<section class="card inarr" aria-labelledby="auT"><h3 id="auT">Assegno unico</h3>`+
    (att!=null?`<div class="ir"><span class="tx"><b>In arrivo ${aMese(cur)}</b><small>Conta quando è entrato</small></span><b class="imp">${eur(att)}</b><button type="button" class="btn sm" id="auEn" aria-label="Assegno unico di ${esc(monthName(cur))}, ${eur(att)}: è entrato">È entrato</button></div>`
      :e?`<div class="ir"><span class="tx"><b>Entrato il ${giornoM(e.data)}</b></span><b class="imp">${eur(e.importo)}</b></div>`:'')+
    (marzo?`<p class="sm auMarzo">Da marzo l’importo segue l’ISEE nuovo: controlla se è cambiato.</p><button type="button" class="linkbtn auCambia" data-auapri>Cambia l’importo ›</button>`:'')+
    `<button type="button" class="kv rigabtn auOgni" data-auapri><span>Ogni mese<small class="muted">${v.al?'fino '+aMese(v.al)+' '+v.al.slice(0,4):'da '+monthName(ult.dal)}</small></span><b>${eur(ult.imp)} ›</b></button></section>`;}
const _rr=renderRiepilogo;renderRiepilogo=function(){_rr.apply(this,arguments);disegna();};

async function entrato(){const v=voce(),ym=cur;if(!v)return;const imp=AC.atteso(v,ym,extra(),ora());if(imp==null)return;
  // forse è già scritto a mano con un altro tipo: stesso importo nello stesso mese
  const g=extra().find(e=>e.mese===ym&&e.importo===imp);
  if(g&&!await conferma(`${esc(monthName(ym).replace(/^./,c=>c.toUpperCase()))} ha già un’entrata extra di ${eur(imp)}, del ${giornoM(g.data)}. L’assegno unico è un’altra entrata?`,'Sì, è un’altra'))return;
  const id=AC.idMese(v,ym),t=Date.now();EX()[id]={id,data:AC.dataArrivo(ym,today()),importo:imp,tipo:TIPO,nota:'',created:t,updatedAt:t};
  changed();render();toast('✓ Assegno unico entrato.');}

// ---------- foglio «Assegno unico» ----------
let F=null; // i valori all'apertura
function apri(){const v=voce();if(!v)return;const i=AC.importoNel(v,cur)||v.importi.filter(x=>x.imp>0).pop();
  const dal=v.al&&cur>v.al?i.dal:cur;F={imp:scritto(i.imp),dal,marzo:cur.slice(5)==='03',primo:v.importi[0].dal};
  $('auImp').value=F.imp;$('auDal').value=dal;$('auAl').value=v.al||'';$('auFineBox').hidden=!v.al;$('auFine').setAttribute('aria-expanded',String(!!v.al));$('auErr').hidden=true;alVuoto();
  $('auModal').hidden=false;$('auModal').querySelector('.sheet').scrollTop=0;document.body.classList.add('noscroll');}
// «Ultimo mese» vuoto: «Scegli il mese» al posto dei trattini del browser (02)
function alVuoto(){$('auAl').parentNode.classList.toggle('vuoto',!$('auAl').value);}
function chiudi(){$('auModal').hidden=true;F=null;if([...document.querySelectorAll('.modal')].every(m=>m.hidden))document.body.classList.remove('noscroll');}
function errore(t,id){$('auErr').textContent=t;$('auErr').hidden=false;vaiAlCampo(id);}
function salva(){if(!F)return;const imp=leggiNumero($('auImp').value,true),dal=$('auDal').value,al=$('auFineBox').hidden?'':$('auAl').value;
  if(!(imp>0&&imp<1e6))return errore('Scrivi l’importo.','auImp');if(!AC.ymOk(dal))return errore('Scegli da quale mese.','auDal');
  let x=EF()[AC.ID];if(!x||x.deleted)return chiudi();const t=Date.now(),cambia=$('auImp').value!==F.imp||dal!==F.dal||F.marzo;
  if(al){const da=cambia?dal:F.primo;if(!AC.ymOk(al)||al<da)return errore(`Scegli un ultimo mese da ${monthName(da)} in poi.`,'auAl');}
  if(cambia)x=AC.conImporto(x,dal,imp,t);
  EF()[AC.ID]=AC.conFine(x,al,t);chiudi();changed();render();toast('✓ Assegno unico salvato.');}
async function elimina(){if(!F)return;if(!await conferma('Eliminare l’assegno unico? I mesi già entrati restano tra le entrate extra.','Elimina','danger'))return;
  const x=EF()[AC.ID];if(x)EF()[AC.ID]={id:AC.ID,tipo:TIPO,deleted:true,updatedAt:Date.now()};chiudi();changed();render();toast('✓ Assegno unico eliminato.');}

document.addEventListener('click',e=>{const t=e.target;if(t.closest('#auEn'))entrato();else if(t.closest('[data-auapri]'))apri();});
$('auFine').onclick=()=>{const b=$('auFineBox');b.hidden=!b.hidden;$('auFine').setAttribute('aria-expanded',String(!b.hidden));if(b.hidden)$('auAl').value='';alVuoto();};
$('auAl').addEventListener('input',alVuoto);$('auAl').addEventListener('change',alVuoto);
$('auClose').onclick=chiudi;$('auOk').onclick=salva;$('auDel').onclick=elimina;
$('auModal').addEventListener('click',e=>{if(e.target.id==='auModal')chiudi();});
window.Assegno={voce,inArrivo,idLibero,perBanca,salvaMensile};
})();
