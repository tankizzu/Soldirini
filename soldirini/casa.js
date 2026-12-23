'use strict';
// ================= Soldirini 75 · Casa: affitto incassato, IMU e tasse sull'affitto (voce 6; prototipo approvato da Ste il 22/12/2026) =================
// Piano report/06-piano-imu-affitto-2026-12-22.md, regole di 04 (consegne/04-conferme-voce6-imu-affitto.md), grafica di 02. I conti sono in
// casacalc.js; qui la pagina «Casa» del Riepilogo (v-cas), la sezione «Casa» delle Impostazioni e il foglio della casa.
// Mai nome dell'inquilino, indirizzo o codice fiscale: il foglio non li chiede.
(function(){
const K=window.CasaCalc,TC=window.TasseCalc;
const CA=()=>D().case||(D().case={}),leggiCA=()=>D().case||{}; // chi legge non crea la raccolta
const EN=()=>D().entrate||(D().entrate={});
const vive=()=>K.caseVive(leggiCA());
const date=()=>window.ScadCalc?ScadCalc.imu:undefined;
const nomeM=ym=>MESI[+ym.slice(5)-1];
const giorno=d=>`il\u00a0${+d.slice(8)}\u00a0${nomeM(d.slice(0,7)).slice(0,3)}`;
const E=v=>eur(v).replace(/\s/g,'\u00a0');
const scritto=v=>v>0?eur(v).replace(/\s*€/,''):'';
if(typeof SUB!=='undefined')SUB.cas='rie';

// ---------- pezzi ----------
const DIS={casa:'<path class="f" d="M4 11.2 12 4.5l8 6.7V20H4z"/><path d="M2.5 12.5 12 4.5l9.5 8M10 20v-5.5h4V20"/>',cal:'<rect class="f" x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'};
const tondo=k=>`<span class="srTondo" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" focusable="false" style="--f:#dcbf95">${DIS[k]}</svg></span>`;
const riga=(k,t,s,b)=>`<div class="scr">${tondo(k)}<span class="tx"><b>${esc(t)}</b><small>${s}</small></span>${b}</div>`;
const bottone=(a,fatto,si,no,lab)=>`<button type="button" class="btn sm casBt${fatto?' ok':''}" ${a} aria-label="${esc(lab)}">${fatto?'✓ '+si:no}</button>`;
const kv=(a,b,c='')=>`<div class="kv ${c}"><span>${a}</span><b>${b}</b></div>`;
const sez=(id,t,c)=>`<section class="card scad" aria-labelledby="${id}"><h3 id="${id}">${t}</h3>${c}</section>`;

// ---------- affitto ----------
function rigaAffitto(c,ym,anno,tante){const a=c.affitto||{},r=K.affittiMese({CA:{[c.id]:c},E:D().entrate||{},oggi:today()},ym)[0],ora=today().slice(0,7);
  if(!r)return '';const chi=anno?nomeM(ym).replace(/^./,x=>x.toUpperCase())+(tante?' · '+r.nome:''):r.nome;
  if(r.moroso&&!r.ent)return anno?riga('casa',chi,'Non pagato, con lo sfratto avviato',''):`<p class="muted sm">${esc(tante?r.nome+': ':'')}${tante?nomeM(ym):nomeM(ym).replace(/^./,x=>x.toUpperCase())} non è pagato e lo sfratto è avviato: non conta né nei soldi né nelle tasse.</p>`;
  const imp=r.ent?r.importo:r.canone,lab=`Affitto di ${nomeM(ym)}, ${r.nome}`;
  return riga('casa',chi,`${E(imp)} · ${r.ent?'entrato '+giorno(r.ent.data):'atteso '+giorno(r.atteso)}`,
    r.ent?bottone(`data-en="${esc(r.key)}"`,true,'Entrato','',`${lab}: entrato. Tocca per correggere`):ym<=ora?bottone(`data-caen="${esc(r.key)}"`,false,'','È entrato',`${lab}: è entrato`):'');}
function affitto(V,y,anno){const A=V.filter(c=>c.affitto&&c.affitto.on||K.affittiMese({CA:{[c.id]:c},E:D().entrate||{},oggi:today()},cur).length);if(!A.length)return '';const tante=A.length>1;let h='';
  if(anno){for(let m=1;m<=12;m++)for(const c of A)h+=rigaAffitto(c,`${y}-${pad(m)}`,true,tante);if(!h)h=`<p class="muted sm">Nessun mese di affitto nel ${y}.</p>`;}
  else for(const c of A){const r=rigaAffitto(c,cur,false,tante);if(r){h+=r;continue;}const a=c.affitto,da=K.inizioAff(a),chi=tante?esc(K.nomeDi(c))+': il':'Il',an=m=>m.slice(0,4)===y?'':' '+m.slice(0,4);
    h+=`<p class="muted sm">${da&&cur<da?`${chi} contratto parte da ${nomeM(da)}${an(da)}.`:`${chi} contratto è finito${K.ymOk(a.al)?` con ${nomeM(a.al)}${an(a.al)}`:''}.`}</p>`;}
  return sez('casAffT','Affitto',h);}
// quello che l'affitto cambia nelle tasse dell'anno: la stima del 730 con e senza (con un reddito scritto a mano o da CU, sopra quello)
function conto(y){let S,X;try{S=stimaTasse(y);X=raccolta730(y);}catch(e){return null;}if(!X||!window.StipCalc)return null;
  const mano=!S.unico&&S.altri>0,base=mano?TC.datiAltri(y,S.altri,X.dati.add):X.dati,T=K.tasse({CA:leggiCA(),y,pagati:tasseImp(y).cedPag,stima:q=>StipCalc.stima730(Object.assign({},base,{affitto:q.ced||q.fab?q:null}))});
  if(T)T.lavoro=mano||base.lavori.length>0;return T;}
function tasse(V,y){if(!V.some(c=>K.canoniAnno(c,y).tot))return '';const T=conto(y);if(!T)return '';const mesi=T.case.length===1?T.case[0].mesi:0;
  let h=kv(`Canoni ${y}${mesi?` (${mesi} ${mesi===1?'mese':'mesi'})`:''}`,eur(T.canoni));
  for(const r of T.righe)h+=kv(`Cedolare secca ${r.perc}%`,eur(r.imposta));
  if(T.fab>0){const P=[...new Set(T.case.filter(c=>c.fab>0).map(c=>c.perc))];h+=kv(`Reddito che conta${P.length===1?` (${String(P[0]).replace('.',',')}%)`:''}`,eur(T.fab));}
  if(T.irpef)h+=kv(T.fab>0?'IRPEF in più':T.lavoro?'Detrazioni del lavoro più basse':'Detrazioni più basse',eur(T.irpef));
  if(T.add)h+=kv('Addizionali',eur(T.add));
  h+=kv('Stima delle tasse',eur(T.tot),'big')+`<p class="muted sm">${T.imposta>0?'Anche con la cedolare il canone conta quando si calcolano le detrazioni dello stipendio.':'Con l’IRPEF l’IMU si paga lo stesso.'} Le tasse contano anche i mesi non ancora incassati.</p>`;
  if(T.imposta>0)h+=`<label class="casPag">Acconti della cedolare già pagati per il ${y} €<input id="casPag" inputmode="decimal" autocomplete="off" value="${esc(scritto(T.pagati))}" placeholder="0,00" aria-describedby="casPagN"></label><p class="muted sm" id="casPagN">Quelli pagati a luglio e a novembre. Li togliamo da quanto mettere da parte.</p>`;
  return sez('casTasT',`Tasse sull’affitto ${y}`,h+'<button type="button" class="srConf" data-castas>Vedi tutte le tasse</button>');}

// ---------- IMU ----------
function imu(V,y){const L=V.filter(c=>c.imu&&c.imu.on);if(!L.length)return '';let h='';
  for(const c of L)for(const r of K.imuAnno(c,y,date())){const n=`${r.nome[0].toUpperCase()+r.nome.slice(1)}${L.length>1?' · '+K.nomeDi(c):''}`,k=`imu|${c.id}|${y}-${r.n}`,lab=`IMU ${y}, ${r.nome}${L.length>1?', '+K.nomeDi(c):''}`;
    h+=riga('cal',n,`${r.importo?E(r.importo):'Importo da scrivere'} · ${r.pagata?'pagata '+giorno(r.data):'entro '+giorno(r.scad)}`,
      r.importo||r.pagata?bottone(`data-caimu="${esc(k)}" aria-pressed="${r.pagata}"`,r.pagata,'Pagata','Pagata',r.pagata?`${lab}: pagata. Tocca per annullare`:`${lab}: segna come pagata`):`<button type="button" class="btn sm casBt" data-camod="${esc(c.id)}" aria-label="${esc(lab)}: scrivi l’importo">Scrivi</button>`);}
  return sez('casImuT','IMU '+y,h+'<p class="muted sm">Conta nelle uscite del mese in cui la paghi. L’importo lo scrivi tu: te lo dà il Comune o il CAF.</p>');}

// ---------- pagina ----------
function disegna(){const b=$('casBody');if(!b)return;const V=vive(),y=cur.slice(0,4),anno=rieMode==='anno';
  const h=(!V.length?'<section class="card"><p class="muted">Aggiungi una casa se la dai in affitto o se paghi l’IMU.</p><button type="button" class="srConf" data-camod="">Aggiungi una casa</button></section>'
    :affitto(V,y,anno)+tasse(V,y)+imu(V,y)+`<section class="card">${V.map(c=>`<button type="button" class="srConf" data-camod="${esc(c.id)}">Modifica ${V.length>1?esc(K.nomeDi(c)):'questa casa'}</button>`).join('')}</section>`);
  if(b._h!==h||document.activeElement?.id!=='casPag'){b._h=h;b.innerHTML=h;}}
const _rr=renderRiepilogo;renderRiepilogo=function(){_rr.apply(this,arguments);if(tab==='cas')disegna();};

function rimettiEntrata(k,x){EN()[k]=x?Object.assign({},x,{updatedAt:Date.now()}):{entrato:false,data:'',updatedAt:Date.now()};changed();render();}
async function entrato(k){const q=K.leggiChiave(k),c=q&&vive().find(x=>x.id===q.id),imp=c?K.canoneDi(c,q.ym):0;if(!(imp>0))return;
  // forse è già scritto a mano: stesso importo nello stesso mese
  const g=window.EntrateExtra?EntrateExtra.extra().find(e=>e.mese===q.ym&&e.importo===imp):null;
  if(g&&!await conferma(`${esc(monthName(q.ym).replace(/^./,x=>x.toUpperCase()))} ha già un’entrata extra di ${eur(imp)}, del ${+g.data.slice(8)} ${nomeM(g.data.slice(0,7))}. L’affitto è un’altra entrata?`,'Sì, è un’altra'))return;
  const prima=EN()[k],att=K.giornoAff(c,q.ym),data=q.ym===today().slice(0,7)||att>today()?today():att;
  EN()[k]={entrato:true,data,importo:imp,updatedAt:Date.now()};changed();render();toastAzione('✓ Affitto entrato','Annulla',()=>rimettiEntrata(k,prima));}
// «Pagata»: una rata di una scadenza passata si segna nel giorno della scadenza, le altre oggi. Usata anche dalle scadenze (voce 5)
function segnaImu(k,si){const m=/^imu\|([^|]+)\|(\d{4})-([12])$/.exec(k);if(!m)return false;const scad=(date()||K.dateImu)(+m[2])[+m[3]-1],c=K.segnaImu(leggiCA(),k,si?(scad<today()?scad:today()):null,Date.now());
  if(!c)return false;CA()[c.id]=c;return true;}
function pagata(k,si){if(!segnaImu(k,si))return;changed();render();toastAzione(si?'✓ IMU pagata':'IMU di nuovo da pagare','Annulla',()=>{if(segnaImu(k,!si)){changed();render();}});}
function salvaPag(t){const y=cur.slice(0,4),v=t.value.trim()?leggiNumero(t.value,true):0;if(v==null||!(v>=0&&v<1e6)){toast('Controlla l’importo, per esempio 350,00.','err');return;}
  const I=impost();I.tasse=I.tasse||{};const T=tasseImp(y);if(v>0)T.cedPag=r2(v);else delete T.cedPag;I.tasse[y]=T;I.updatedAt=Date.now();changed();$('casBody')._h='';t.blur();render();}

// ---------- Impostazioni: «Casa» ----------
function disegnaImp(){const b=$('casList');if(!b)return;const V=vive(),ora=today().slice(0,7);
  $('foldCasaSum').textContent=V.length?(V.length===1?'1 casa':V.length+' case'):'';
  b.innerHTML=V.map(c=>{const can=K.canoneDi(c,ora)||(c.affitto&&c.affitto.on&&K.canoneDi(c,K.inizioAff(c.affitto)||'')),finito=c.affitto&&K.ymOk(c.affitto.al)&&c.affitto.al<ora;
    const s=[can?(finito?'Affitto finito':`Affittata a ${E(can)} al mese`):'',c.imu&&c.imu.on?'IMU':''].filter(Boolean).join(' · ')||'Niente da contare';
    return `<button type="button" class="card prow fxr casRiga" data-camod="${esc(c.id)}">${tondo('casa')}<span class="tx"><b>${esc(K.nomeDi(c))}</b><small>${s}</small></span><span class="chev">›</span></button>`;}).join('');}
const _rp=renderProgetti;renderProgetti=function(){const r=_rp.apply(this,arguments);disegnaImp();return r;};

// ---------- foglio della casa ----------
let F=null; // {id ('' = nuova), y (anno dell'IMU), can (canone all'apertura), contratto, tassa}
const SCELTE={contratto:[['libero','Canone libero'],['concordato','Concordato']],tassa:[['cedolare','Cedolare secca'],['irpef','IRPEF']]};
function pastiglie(){for(const k in SCELTE)$('cs-'+k).innerHTML=SCELTE[k].map(([v,t])=>`<button type="button" class="chip ${F[k]===v?'on':''}" data-csk="${k}" data-v="${v}" aria-pressed="${F[k]===v}">${t}</button>`).join('');}
function mostra(){$('csAffBox').hidden=!$('csAff').checked;$('csImuBox').hidden=!$('csImu').checked;$('csMorBox').hidden=!$('csMor').checked;
  const v=leggiNumero($('csCan').value,true);$('csCanDaL').hidden=!(F.id&&F.can>0&&v>0&&v!==F.can);$('csAl').parentNode.classList.toggle('vuoto',!$('csAl').value);}
function apri(id){const c=id?vive().find(x=>x.id===id):null;if(id&&!c)return;const a=c&&c.affitto||{},ora=today().slice(0,7),y=tab==='cas'?cur.slice(0,4):ora.slice(0,4),rif=K.ymOk(a.al)&&a.al<ora?a.al:ora;
  const can=c?K.canoneDi({affitto:Object.assign({},a,{on:true})},rif)||(K.inizioAff(a)?K.canoneDi({affitto:Object.assign({},a,{on:true})},K.inizioAff(a)):0):0;
  F={id:id||'',y,can,contratto:a.contratto==='concordato'?'concordato':'libero',tassa:a.tassa==='irpef'?'irpef':'cedolare'};
  $('csTit').textContent=c?'Modifica casa':'Nuova casa';$('csNome').value=c?K.nomeDi(c):'';$('csAff').checked=!!a.on;$('csCan').value=scritto(can);$('csCanDa').value=ora;$('csGg').value=a.giorno||'';$('csDal').value=K.inizioAff(a)||'';
  $('csMor').checked=K.ymOk(a.morosoDal);$('csMorDal').value=K.ymOk(a.morosoDal)?a.morosoDal:ora;
  $('csFineBox').hidden=!K.ymOk(a.al);$('csAl').value=K.ymOk(a.al)?a.al:'';$('csFine').hidden=!c;$('csFine').setAttribute('aria-expanded',String(K.ymOk(a.al)));
  const u=c&&c.imu||{},R=(u.anni||{})[y]||{};$('csImu').checked=!!u.on;$('csGiuT').textContent=`Giugno ${y} €`;$('csDicT').textContent=`Dicembre ${y} €`;for(const [k,el] of [['giu','csGiu'],['dic','csDic']])$(el).value=scritto(importoUscita((R[k]||{}).importo));
  $('csDel').hidden=!c;$('csErr').hidden=true;pastiglie();mostra();
  $('csModal').hidden=false;$('csModal').querySelector('.sheet').scrollTop=0;document.body.classList.add('noscroll');}
function chiudi(){$('csModal').hidden=true;F=null;if([...document.querySelectorAll('.modal')].every(m=>m.hidden))document.body.classList.remove('noscroll');}
function err(t,id){$('csErr').textContent=t;$('csErr').hidden=false;vaiAlCampo(id);}
function salva(){if(!F)return;const prima=F.id?leggiCA()[F.id]:null;if(F.id&&(!prima||prima.deleted))return chiudi();const nome=$('csNome').value.trim(),ora=Date.now();
  if(!nome)return err('Scrivi il nome della casa.','csNome');
  const a=Object.assign({},prima&&prima.affitto,{on:$('csAff').checked,contratto:F.contratto,tassa:F.tassa});
  if(a.on){const imp=leggiNumero($('csCan').value,true),gg=+$('csGg').value,dal=$('csDal').value,al=$('csFineBox').hidden?'':$('csAl').value,da=$('csCanDa').value,mor=$('csMor').checked?$('csMorDal').value:'';
    if(!(imp>0&&imp<1e6))return err('Scrivi l’importo.','csCan');
    if(!(Number.isInteger(gg)&&gg>=1&&gg<=31))return err('Scrivi un giorno da 1 a 31.','csGg');
    if(!K.ymOk(dal))return err('Scegli da quale mese è in affitto.','csDal');
    if(!$('csCanDaL').hidden&&(!K.ymOk(da)||da<dal))return err(`Scegli un mese da ${monthName(dal)} in poi.`,'csCanDa');
    if($('csMor').checked&&(!K.ymOk(mor)||mor<dal))return err(`Scegli un mese da ${monthName(dal)} in poi.`,'csMorDal');
    if(al&&(!K.ymOk(al)||al<dal))return err(`Scegli un ultimo mese da ${monthName(dal)} in poi.`,'csAl');
    const L=a.canoni||[];if(!F.can||!L.length)a.canoni=[{dal,importo:r2(imp)}];else if(imp!==F.can)a.canoni=K.cambiaCanone(L.filter(q=>q.dal<da),da<=dal?dal:da,imp);
    Object.assign(a,{giorno:gg,dal,al,morosoDal:mor});}
  const u=Object.assign({},prima&&prima.imu,{on:$('csImu').checked});
  if(u.on){const R=Object.assign({},(u.anni||{})[F.y]);let n=0;
    for(const [k,el] of [['giu','csGiu'],['dic','csDic']]){const t=$(el).value.trim(),v=t?leggiNumero(t,true):null;if(t&&!(v>0&&v<1e6))return err('Controlla l’importo, per esempio 310,00.',el);
      if(v){R[k]=Object.assign({pagata:false},R[k],{importo:r2(v)});n++;}else delete R[k];}
    if(!n)return err('Scrivi l’importo dell’IMU, anche solo di una rata.','csGiu');u.anni=Object.assign({},u.anni,{[F.y]:R});}
  const id=F.id||uid(),c=K.pulita(id,{nome,affitto:a,imu:u,created:prima&&prima.created||ora,updatedAt:ora});if(!c)return;
  CA()[id]=c;chiudi();changed();render();
  toastAzione('✓ Casa salvata','Annulla',()=>{CA()[id]=prima?Object.assign({},prima,{updatedAt:Date.now()}):{id,deleted:true,updatedAt:Date.now()};changed();render();});}
async function elimina(){if(!F||!F.id)return;const id=F.id,prima=leggiCA()[id];
  if(!await conferma('Eliminare questa casa? Spariscono anche gli affitti entrati e l’IMU dei mesi passati. Se non è più in affitto, scegli invece l’ultimo mese.','Elimina','danger'))return;
  CA()[id]={id,deleted:true,updatedAt:Date.now()};chiudi();changed();render(); // resta solo il segno, senza nome né importi
  toastAzione('✓ Casa eliminata','Annulla',()=>{CA()[id]=Object.assign({},prima,{updatedAt:Date.now()});changed();render();});}

// ---------- collegamenti ----------
document.addEventListener('click',e=>{const b=e.target.closest('[data-caen],[data-caimu],[data-camod],[data-castas],[data-csk]');if(!b)return;const d=b.dataset;
  if('caen' in d)entrato(d.caen);else if('caimu' in d)pagata(d.caimu,b.getAttribute('aria-pressed')!=='true');else if('camod' in d)apri(d.camod);
  else if('castas' in d)vaiA('tas');else if(F){F[d.csk]=d.v;pastiglie();$('cs-'+d.csk).querySelector(`[data-v="${d.v}"]`).focus({preventScroll:true});}});
document.addEventListener('change',e=>{if(e.target.id==='casPag')salvaPag(e.target);});
$('csModal').addEventListener('input',()=>{if(F){mostra();$('csErr').hidden=true;}});$('csModal').addEventListener('change',()=>{if(F)mostra();});
$('csFine').onclick=()=>{const b=$('csFineBox');b.hidden=!b.hidden;$('csFine').setAttribute('aria-expanded',String(!b.hidden));if(b.hidden)$('csAl').value='';mostra();};
$('csClose').onclick=chiudi;$('csOk').onclick=salva;$('csDel').onclick=elimina;$('casNew').onclick=()=>apri('');
$('csModal').addEventListener('click',e=>{if(e.target.id==='csModal')chiudi();});
window.Casa={vive,apri,segnaImu,scadenze:y=>K.scadenze(leggiCA(),y,date())};
})();
