'use strict';
// ================= Soldirini · funzioni nuove (demo) =================
function SOGLIE_DEF(){return [
  {id:'sport',nome:'Compensi sportivi (soglia di esenzione)',limite:15000,cat:'sportivo'},
  {id:'occ',nome:'Prestazioni occasionali (soglia contributi INPS)',limite:5000,cat:'occasionale'}];}
const CATEGORIE={sportivo:'Compenso sportivo',occasionale:'Prestazione occasionale',altro:'Altro',piva:'Partita IVA',vendita:'Vendita a domicilio'}; // v26; 81
const SPESE={pedaggio:'Pedaggio',parcheggio:'Parcheggio',pasto:'Pasto',pernottamento:'Pernottamento',altro:'Altro'};
const impost=()=>{const d=D();if(!d.impost)d.impost={soglie:SOGLIE_DEF(),tema:'auto',promemoria:false,updatedAt:0};if(!d.impost.soglie||!d.impost.soglie.length)d.impost.soglie=SOGLIE_DEF();return d.impost;};
const pagamenti=()=>D().pagamenti||(D().pagamenti={});
const r1=n=>Math.round((+n||0)*10)/10;
const nowY=()=>new Date().getFullYear();

// ---------- finestra di conferma (al posto di confirm) ----------
function ask(msg,btns,html){return new Promise(res=>{const m=$('dlg');if(html)$('dlgMsg').innerHTML=msg;else $('dlgMsg').textContent=msg;
  $('dlgBtns').innerHTML=btns.map((b,i)=>`<button class="btn ${b.cls||''}" data-i="${i}">${esc(b.t)}</button>`).join('');
  m.hidden=false;m.classList.remove('rosso');impilaBtn();$('dlgBtns').onclick=e=>{const x=e.target.closest('[data-i]');if(!x)return;
    // 65 (riquadro 34): dopo «Elimina» la finestra diventa rossa con un cerchio che parte dal pulsante (450 ms); al centro «Eliminato»
    // e un «Annulla» giallo; 4 s per ripensarci (il fondo si scurisce da sinistra), poi si chiude. «Annulla» riporta alla domanda.
    // Con «Riduci animazioni» chiude subito, come prima
    if(x.classList.contains('danger')&&!matchMedia('(prefers-reduced-motion: reduce)').matches){rossoDlg(m,x,()=>{m.hidden=true;m.classList.remove('rosso');res(btns[+x.dataset.i].v);});return;}
    m.hidden=true;res(btns[+x.dataset.i].v);};});}
function rossoDlg(m,x,fine){const s=m.querySelector('.dlg'),r=s.getBoundingClientRect(),b=x.getBoundingClientRect();
  const v=document.createElement('div');v.className='rosso34';v.innerHTML='<i class="cerchio"></i><i class="tempo"></i><p>Eliminato</p><button type="button" class="ann34">Annulla</button>';
  const cx=b.left+b.width/2-r.left,cy=b.top+b.height/2-r.top,R=Math.hypot(Math.max(cx,r.width-cx),Math.max(cy,r.height-cy));
  v.style.setProperty('--cx',cx+'px');v.style.setProperty('--cy',cy+'px');v.style.setProperty('--R',Math.ceil(R)+'px');
  s.append(v);m.classList.add('rosso');const t=setTimeout(()=>{v.remove();fine();},450+4000);
  v.querySelector('.ann34').onclick=()=>{clearTimeout(t);v.remove();m.classList.remove('rosso');};
  setTimeout(()=>v.querySelector('.ann34')?.focus({preventScroll:true}),460);}
// 24c.49 (02 A6): sul telefono i pulsanti della domanda sono larghi uguale; se un testo non ci sta, vanno uno sotto l'altro (il principale sopra)
function impilaBtn(){const b=$('dlgBtns');b.classList.remove('impila');b.classList.toggle('impila',[...b.children].some(x=>x.scrollWidth>x.clientWidth+1));}
const conferma=(msg,ok='Sì',cls='')=>ask(msg,[{t:'Annulla',v:false,cls:'ghost'},{t:ok,v:true,cls}]);
// 24c.42 · D-188 n. 16 (domanda 49 A): togliere una busta o un cedolino con il PDF su Drive. La casella «Sposta anche il PDF nel
// cestino di Drive» è spenta di partenza; senza PDF su Drive (o senza rete) la frase resta quella di prima. Risponde {ok, cestino}
async function confermaTogliPdf(frase,file){const pdf=!!(file&&typeof file.id==='string'&&file.id&&DB.meta.account&&navigator.onLine);
  const ok=await ask(pdf?`${esc(frase)}<label class="check dlgpdf"><input type="checkbox" id="dlgCestino"> Sposta anche il PDF nel cestino di Drive</label><small class="muted">Dal cestino di Drive si recupera per 30 giorni.</small>`:frase+' Il file su Drive resta.',[{t:'Annulla',v:false,cls:'ghost'},{t:'Togli',v:true,cls:'danger'}],pdf);
  return {ok,cestino:!!(ok&&pdf&&$('dlgCestino')?.checked)};}
async function pdfNelCestino(file){try{await gfetch('PATCH',`${DRIVE}/files/${encodeURIComponent(file.id)}?fields=id`,{json:{trashed:true}});toast('✓ Il PDF è nel cestino di Drive.');}
  catch(e){toast('Il PDF è rimasto su Drive: Soldirini non è riuscita a raggiungerlo. Puoi toglierlo da Drive.','err');}}

// ---------- spese con foto ----------
const speseMese=(pid,ym)=>PC().speseMese(ctxProg(),pid,ym); // 48: progcalc.js
async function fotoJpeg(file,max=1000,q=0.62){
  const url=URL.createObjectURL(file);const img=new Image();img.src=url;await img.decode();
  const k=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));const c=document.createElement('canvas');c.width=Math.round(img.naturalWidth*k);c.height=Math.round(img.naturalHeight*k);
  const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);return c.toDataURL('image/jpeg',q);
}
function renderSpese(){
  if($('spFotoNota'))$('spFotoNota').hidden=!DB.meta.account; // 24c.20 (D-190 punto 4)
  const L=md.e.spese||[];
  $('evSpese').innerHTML=L.map((x,i)=>`<div class="spesa">${x.foto?`<img src="${imgOk(x.foto)}" alt="scontrino" data-zoom="${i}">`:'<span class="nofoto">📄</span>'}<span><b>${esc(SPESE[x.tipo]||x.tipo)}${x.nota?' · '+esc(x.nota):''}</b><small>${eur(x.importo)}</small></span><button type="button" class="x" data-srm="${i}" aria-label="Togli">×</button></div>`).join('');
  $('evSpeseTot').textContent=L.length?`Totale spese: ${eur(L.reduce((a,x)=>a+(+x.importo||0),0))}`:'';
}
let spesaFoto=null;
function addSpesa(){
  const imp=+String($('spImp').value).replace(',','.');
  if(!(imp>0)){toast("Scrivi l'importo della spesa.",'err');vaiAlCampo('spImp');return;}
  md.e.spese=[...(md.e.spese||[]),{id:uid(),tipo:$('spTipo').value,importo:r2(imp),nota:$('spNota').value.trim(),foto:spesaFoto}];
  $('spImp').value='';$('spNota').value='';spesaFoto=null;$('spFotoLab').textContent='📷 Foto scontrino';renderSpese();
}

// ---------- ricorrenze e attività previste ----------
const WD=['lun','mar','mer','gio','ven','sab','dom'];
function finStagione(d){const y=d.getMonth()>=6?d.getFullYear()+1:d.getFullYear();return `${y}-06-30`;}
function datesRipetute(start,fino,giorni){
  const out=[];const d=parseYmd(start),end=parseYmd(fino);let n=0;
  while(d<=end&&n<400){const w=(d.getDay()+6)%7;if(giorni.includes(w))out.push(ymd(d));d.setDate(d.getDate()+1);n++;}
  return out;
}
const _openEv=openEv;
openEv=function(dates,e){
  _openEv(dates,e);if(!md)return;
  const nuovo=!e&&dates.length===1;
  $('evRipBox').hidden=!nuovo;$('evRip').checked=false;$('evRipOpt').hidden=true;
  if(nuovo){const w=(parseYmd(dates[0]).getDay()+6)%7;$('evRipGiorni').innerHTML=WD.map((g,i)=>`<button type="button" class="pchip sm ${i===w?'on':''}" data-wd="${i}">${g}</button>`).join('');$('evRipFino').value=finStagione(parseYmd(dates[0]));}
  $('evStatoBox').hidden=!(e&&e.stato==='previsto');$('evFatta').checked=!!e&&e.data<=today();
  spesaFoto=null;$('spFotoLab').textContent='📷 Foto scontrino';
  renderSpese();
};
const _fillEv=fillEv;
fillEv=function(e){_fillEv(e);if(!md.e.spese)md.e.spese=e.spese||[];renderSpese();const p=prog(e.pid);$('evCalcKm').hidden=!p.rimborso.origine;if($('evKmOsm'))$('evKmOsm').hidden=!p.rimborso.origine;}; // 85: la riga di OpenStreetMap solo con il pulsante
const _readEv=readEv;
readEv=function(){const e=_readEv();e.spese=md.e.spese||[];return e;};
// 41: solo i campi cambiati in questa modifica passano alle successive (giorno, stato, serie, scontrini e id restano di ciascuna)
const SOLO_SUA=new Set(['id','data','created','updatedAt','stato','serie','spese','deleted','deletedAt']);
const vuotoSerie=v=>v==null||v===''||v===0||v===false||(Array.isArray(v)&&!v.length); // «niente» scritto in modi diversi non è un cambio
function cambiSerie(a,b){const c={};for(const k of new Set([...Object.keys(a),...Object.keys(b)]))
  if(!SOLO_SUA.has(k)&&!(vuotoSerie(a[k])&&vuotoSerie(b[k]))&&JSON.stringify(a[k])!==JSON.stringify(b[k]))c[k]=b[k];return c;}
saveEv=async function(){
  const e=readEv();const p=prog(e.pid);
  const scontrino=(e.spese||[]).length>0;
  if(e.rimborso){
    if($('evLuogo').value==='__new'){
      const nome=$('evNewLuogoN').value.trim();const km=+String($('evKm').value).replace(',','.');
      // 67 (punto 9): con uno scontrino il rimborso è la spesa; luogo e km diventano facoltativi
      if(scontrino&&!nome&&!km){e.luogoId='';e.luogo='';e.km=0;}
      else{if(!nome){toast('Scrivi il nome del luogo.','err');vaiAlCampo('evNewLuogoN');return;}
      if(!km){toast('Scrivi i km andata e ritorno, oppure tocca "Calcola km".','err');vaiAlCampo('evKm');return;}
      const l={id:uid(),nome,km};p.rimborso.luoghi.push(l);p.updatedAt=Date.now();e.luogoId=l.id;e.luogo=nome;e.km=km;}
    } else {const l=p.rimborso.luoghi.find(x=>x.id===$('evLuogo').value);if(l){e.luogoId=l.id;e.luogo=l.nome;}}
    if(!(+e.km>0)&&!scontrino){toast('Mancano i km.','err');vaiAlCampo('evKm');return;}
  }
  if(e.ore&&!isFisso(e)&&!(oreFasce(e.fasce)>0)){toast('Indica almeno un orario (es. 9:45 → 14:00).','err');vaiAlCampo([...document.querySelectorAll('#evFasce input[type=time]')].find(i=>!i.value)||'evFasceAdd');return;}
  if(!e.rimborso&&!e.ore&&!(e.spese||[]).length&&!await conferma('Non hai scelto né rimborsi né ore: la salvo solo come promemoria?','Salva'))return;
  const now=Date.now();const old=md.ev;let n=0,mod=0;const nettiPrima=nettiDovuti();
  if(md.id){
    // 41 (scelta di Ste del 14/12): un’attività che si ripete si modifica «solo questa» o «questa e le successive»,
    // come l'eliminazione. Le successive sono quelle della stessa serie, dopo questa data, ancora «previste»: le fatte restano come sono.
    const dopo=old.serie?eventiTutti().filter(y=>y.serie===old.serie&&y.id!==old.id&&y.data>old.data&&y.stato==='previsto'):[];
    let quali='una';
    // testi di 02 (14/12): stessa forma della domanda per l'eliminazione; il numero sta nella seconda riga
    if(dopo.length){quali=await ask(`<b>Questa attività si ripete. Cosa modifico?</b><br><span class="muted">${dopo.length===1?'Dopo questa ce n’è ancora 1 prevista.':`Dopo questa ce ne sono ancora ${dopo.length} previste.`} Quelle già fatte non cambiano.</span>`,
      [{t:'Annulla',v:null,cls:'ghost'},{t:'Solo questa',v:'una',cls:'ghost'},{t:'Questa e le successive',v:'dopo'}],true);if(!quali)return;}
    const x=Object.assign({},D().eventi[md.id],e,{data:$('evDate').value||old.data,updatedAt:now});
    if(old.stato==='previsto'){if($('evFatta').checked)delete x.stato;else x.stato='previsto';}
    D().eventi[md.id]=x;markExport([...exportKeysOf(old),...exportKeysOf(x)]);
    if(quali==='dopo'){const c=cambiSerie(old,x);
      for(const y of dopo){const z=Object.assign({},y,clone(c),{updatedAt:now});D().eventi[y.id]=z;markExport([...exportKeysOf(y),...exportKeysOf(z)]);}
      mod=dopo.length;}
  } else {
    let dates=md.dates;let serie=null;
    if($('evRip').checked&&dates.length===1){
      const giorni=[...document.querySelectorAll('#evRipGiorni .on')].map(b=>+b.dataset.wd);
      if(!giorni.length){toast('Scegli almeno un giorno della settimana.','err');vaiAlCampo('#evRipGiorni button');return;}
      const fino=$('evRipFino').value;if(!fino||fino<dates[0]){toast('Scegli fino a quando ripetere.','err');vaiAlCampo('evRipFino');return;}
      dates=datesRipetute(dates[0],fino,giorni);serie=uid();
    }
    const t=today();
    dates.forEach((d,i)=>{const x=Object.assign(clone(e),{id:uid(),data:d,created:now+i,updatedAt:now});if(serie){x.serie=serie;if(d>t)x.stato='previsto';}D().eventi[x.id]=x;if(x.stato!=='previsto')markExport(exportKeysOf(x));n++;});
  }
  allineaEntrati(nettiPrima);
  DB.meta.lastPid=e.pid;closeEv();if(multi){multi=false;selected.clear();}
  changed();render();toast(mod?(mod===1?'✓ Modificate 2 attività: questa e quella prevista dopo.':`✓ Modificate ${mod+1} attività: questa e le ${mod} previste dopo.`):n>1?`Aggiunta a ${n} giorni${md.dates.length===1?' (le future restano “previste” finché non le confermi)':''}`:'Salvato');
};
delEv=async function(){
  if(!md.id)return;const e=D().eventi[md.id];const now=Date.now();
  let quali='una';
  if(e.serie){quali=await ask('Questa attività si ripete. Cosa elimino?',[{t:'Annulla',v:null,cls:'ghost'},{t:'Solo questa',v:'una',cls:'ghost'},{t:'Questa e le successive',v:'dopo',cls:'danger'}]);if(!quali)return;}
  else if(!await conferma('Elimino questa attività?','Elimina','danger'))return;
  const L=quali==='dopo'?eventiTutti().filter(x=>x.serie===e.serie&&x.data>=e.data):[e];const nettiPrima=nettiDovuti();
  for(const x of L){markExport(exportKeysOf(x));D().eventi[x.id]=Object.assign({},x,{deleted:true,deletedAt:now,updatedAt:now});}
  allineaEntrati(nettiPrima);closeEv();changed();render();toast(L.length>1?`Eliminate ${L.length} attività`:'Eliminata');
};
function daConfermare(){return PC().daConfermare(ctxProg());}
function confermaEv(ids,ok){const now=Date.now();for(const id of ids){const e=D().eventi[id];if(!e)continue;
  if(ok){delete e.stato;e.updatedAt=now;markExport(exportKeysOf(e));}else D().eventi[id]=Object.assign({},e,{deleted:true,deletedAt:now,updatedAt:now});}
  changed();render();toast(ok?(ids.length>1?`Confermate ${ids.length} attività`:'Confermata'):'Tolta: non l’hai fatta');}
function renderConfermare(){
  const L=daConfermare();const box=$('confBox');box.hidden=!L.length;if(!L.length)return;
  $('confList').innerHTML=L.map(e=>{const p=prog(e.pid);const d=parseYmd(e.data);return `<div class="conf" style="--c:${colOk(p?.colore)}"><span class="bar"></span><span class="tx"><b>${esc(etichetta(e))}</b><small>${GIORNI[d.getDay()]} ${d.getDate()} ${MESI[d.getMonth()]} · ${esc(p?.nome||'')}</small></span><button class="ok" data-cok="${esc(e.id)}" aria-label="Fatta">✓</button><button class="no" data-cno="${esc(e.id)}" aria-label="Non fatta">✕</button></div>`;}).join('');
  $('confAll').hidden=L.length<2;
}
// promemoria (quando l'app è aperta o torna in primo piano la sera)
async function promemoria(){
  const I=impost();if(!I.promemoria||!('Notification' in window)||Notification.permission!=='granted')return;
  const h=new Date().getHours();if(h<18)return;
  const L=daConfermare().filter(e=>e.data===today());if(!L.length)return;
  const k='soldirini-notif-'+today();try{if(localStorage.getItem(k))return;localStorage.setItem(k,'1');}catch(e){}
  const body=L.map(e=>etichetta(e)+' · '+(prog(e.pid)?.nome||'')).join('\n')+'\nL’hai fatta? Aprimi per confermare.';
  try{const reg=await navigator.serviceWorker?.getRegistration();if(reg)reg.showNotification('Soldirini',{body,icon:'soldirini-tonda-192.png',tag:'conferma'});else new Notification('Soldirini',{body,icon:'soldirini-tonda-192.png'});}catch(e){}
}

// ---------- km in automatico (OpenStreetMap) ----------
async function calcKm(origine,dest){
  const g=async q=>{const r=await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=it&accept-language=it&q='+encodeURIComponent(q));if(!r.ok)throw new ErrApp('Servizio mappe non raggiungibile');const j=await r.json();if(!j[0])throw new ErrApp(`Non trovo “${q}” sulla mappa: aggiungi la città.`);return j[0];};
  const a=await g(origine),b=await g(dest);
  const r=await fetch(`https://router.project-osrm.org/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=false`);if(!r.ok)throw new ErrApp('Percorso non calcolabile ora');
  const j=await r.json();if(!j.routes?.[0])throw new ErrApp('Percorso non trovato');
  return {km:r1(j.routes[0].distance/1000*2),dove:b.display_name};
}
async function calcKmUI(origine,dest,btn,set){
  if(!navigator.onLine){toast('Serve la connessione per calcolare i km.','err');return;}
  if(!origine){toast('Nel progetto manca “Parto da”.','err');return;}
  if(!dest){toast('Scrivi prima il nome o l’indirizzo del luogo.','err');return;}
  const t=btn.textContent;btn.disabled=true;btn.textContent='Calcolo…';
  try{const r=await calcKm(origine,dest);set(r.km);toast(`${nf(r.km,1)} km andata e ritorno · ${r.dove.split(',').slice(0,3).join(',')}`);}
  catch(e){toast(errMsg(e),'err');}finally{btn.disabled=false;btn.textContent=t;}
}

// ---------- pagamenti: pagato / da incassare ----------
function dovuti(prefix){pagamenti();return PC().dovuti(ctxProg(),prefix);} // 48: progcalc.js (pagamenti() crea la raccolta, come prima)
async function chiediPagamento(key){
  const g=pagamenti()[key];const [pid,ym,t]=key.split('|');const p=prog(pid);
  const btns=[{t:'Annulla',v:null,cls:'ghost'}];if(g?.pagato)btns.push({t:'Non entrati',v:'no',cls:'danger'});btns.push({t:'Salva',v:'ok'});
  const v=await ask(`<b>${esc(p?.nome||'')}</b> · ${t==='r'?'rimborso spese':'compensi'} di ${esc(monthName(ym))}<br><span class="muted sm">Quando hai ricevuto i soldi? Decide l’anno per le tasse.</span><input type="date" id="dlgDate" value="${g?.pagato&&dataAttr(g.data)?g.data:today()}" style="margin-top:10px">`,btns,true);
  if(v==='ok')setPagato(key,true,$('dlgDate').value||today());else if(v==='no')setPagato(key,false);
}
function setPagato(key,on,data){pagamenti()[key]={pagato:!!on,data:on?(data||today()):'',updatedAt:Date.now()};changed();render();toast(on?'Entrati il '+parseYmd(data||today()).toLocaleDateString('it-IT'):'Tolto “entrati”');return;pagamenti()[key]={pagato:!!on,data:on?today():'',updatedAt:Date.now()};changed();render();toast(on?'Segnato come pagato':'Tolto “pagato”');}
const giorniDa=ym=>Math.max(0,Math.round((new Date()-new Date(+ym.slice(0,4),+ym.slice(5,7),0))/864e5));

// ---------- soglie ----------
const addMesi=(ym,n)=>{const [a,b]=ym.split('-').map(Number);const d=new Date(a,b-1+n,1);return `${d.getFullYear()}-${pad(d.getMonth()+1)}`;};
// 51 · N1 (04, ok di Ste 17/12/2026): mese previsto scelto e ormai passato (anche entrate.js)
function prevPassataDi(k){const g=pagamenti()[k];return g&&PC().prevOk(ctxProg(),g)&&g.prevista<today().slice(0,7)?g.prevista:'';}
// mese in cui arrivano i soldi: la data segnata come pagata, altrimenti quella prevista dal progetto
function meseIncasso(pid,ym,t){pagamenti();return PC().meseIncasso(ctxProg(),pid,ym,t);}
function aggrega(y){pagamenti();return PC().aggrega(ctxProg(),y);}
function soglieAnno(y){const L=aggrega(y).tot.lordo;return impost().soglie.map(s=>({...s,usato:L}));}
function soglieHtml(y){
  const L=aggrega(y).tot.lordo;
  return `<div class="kv big" style="padding-top:0"><span>Compensi lordi ${y}</span><b>${eur(L)}</b></div><p class="muted sm" style="margin:2px 0 6px">Somma di tutti i progetti, contati nell’anno in cui vieni pagato. Sotto vedi quanto manca a ogni soglia.</p>`+
    soglieAnno(y).map(s=>{const pc=s.limite?s.usato/s.limite*100:0;const cls=pc>=100?'bad':pc>=80?'warn':'';
    return `<div class="soglia ${cls}"><div class="sh"><b>${esc(s.nome)}</b><span>${eur(s.usato)} di ${eur(s.limite)}</span></div><div class="meter"><i style="width:${Math.min(100,pc).toFixed(1)}%"></i></div><small>${pc>=100?'Soglia superata: parlane con il commercialista.':pc>=80?`Sei all’${Math.round(pc)}%: ti mancano ${eur(s.limite-s.usato)}.`:`Ti mancano ${eur(s.limite-s.usato)}.`}</small></div>`;}).join('')+
    '<p class="muted sm">Gli importi si cambiano in Tasse, in «Cambia i limiti»: verificali con il tuo commercialista.</p>';
}
// ---------- sezioni riducibili ----------
// v23 (D-010): aprendo l'app o una pagina le sezioni sono chiuse. Si ricorda solo cosa hai aperto
// mentre resti nella stessa pagina (i riquadri vengono ridisegnati spesso), in memoria e mai sul telefono.
let FOLD={};const foldState=()=>FOLD;
if(DB.meta&&DB.meta.fold){delete DB.meta.fold;try{persist();}catch(e){}}
// chiude tutte le sezioni a comparsa dentro un elemento (pagine e finestre, all'apertura)
window.chiudiSezioni=root=>{if(root)root.querySelectorAll('details[open]').forEach(d=>{d.open=false;});};
let tabFold=null;const _renderFold23=render;
render=function(){if(typeof tab!=='undefined'&&tab!==tabFold){FOLD={};tabFold=tab;chiudiSezioni($('v-'+tab));}return _renderFold23.apply(this,arguments);};
function foldify(root,prefix){
  if(!root)return;
  for(const c of [...root.children]){
    if(!c.classList.contains('card')||c.tagName==='DETAILS')continue;const h=c.querySelector(':scope > h3');if(!h)continue;
    const id=prefix+':'+(c.dataset.fid||h.textContent.trim());
    const sum=c.dataset.sum??c.querySelector('.kv.big b')?.textContent??'';
    const d=document.createElement('details');d.className=c.className+' fold';d.style.cssText=c.style.cssText;d.dataset.fold=id;
    for(const a of ['data-pid'])if(c.hasAttribute(a))d.setAttribute(a,c.getAttribute(a));
    if(foldState()[id])d.open=true;
    const s=document.createElement('summary');s.innerHTML=`<span class="st">${h.innerHTML}</span>${sum?`<span class="sum">${esc(sum)}</span>`:''}`;
    h.remove();const body=document.createElement('div');body.className='fbody';while(c.firstChild)body.appendChild(c.firstChild);
    d.appendChild(s);d.appendChild(body);c.replaceWith(d);
  }
}
document.addEventListener('toggle',e=>{const d=e.target;if(!d.dataset?.fold)return;foldState()[d.dataset.fold]=d.open;if(d.open&&d.querySelector('#firmaCanvas'))firmaPad?.fit();},true);

// ---------- grafico dell'anno ----------
function graficoAnno(y,mesi){
  const V=[];for(let m=1;m<=12;m++){const t=mesi?mesi[m-1]:riepilogo(`${y}-${pad(m)}`).tot;V.push({m,netto:t.netto,rimb:t.rimb});}
  const max=Math.max(1,...V.map(v=>v.netto+v.rimb));const step=[50,100,200,250,500,1000,2000,5000].find(s=>max/s<=5)||10000;const top=Math.ceil(max/step)*step;
  const W=640,H=220,L=46,B=26,T=10,bw=(W-L-8)/12;const y_=v=>T+(H-T-B)*(1-v/top);
  let g='';for(let v=0;v<=top;v+=step)g+=`<line x1="${L}" x2="${W-4}" y1="${y_(v)}" y2="${y_(v)}" class="gl"/><text x="${L-6}" y="${y_(v)+4}" class="ax" text-anchor="end">${v>=1000?(v/1000)+'k':v}</text>`;
  const bars=V.map((v,i)=>{const x=L+i*bw+bw*.18,w=bw*.64;const yn=y_(v.netto),yr=y_(v.netto+v.rimb);
    return `<g><title>${MESI[i]}: netto ${eur(v.netto)}, rimborsi ${eur(v.rimb)}</title>${v.netto?`<rect x="${x}" y="${yn}" width="${w}" height="${y_(0)-yn}" class="bn" rx="2"/>`:''}${v.rimb?`<rect x="${x}" y="${yr}" width="${w}" height="${yn-yr}" class="br" rx="2"/>`:''}<text x="${x+w/2}" y="${H-8}" class="ax" text-anchor="middle">${MESI[i][0].toUpperCase()}</text></g>`;}).join('');
  return `<div class="card chart" data-sum="${eur(r2(V.reduce((a,v)=>a+v.netto+v.rimb,0)))}"><h3>Grafico dell’anno</h3><div class="lg"><span><i class="bn"></i>Compensi netti</span><span><i class="br"></i>Rimborsi spese</span></div><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Soldi entrati mese per mese ${y}">${g}${bars}</svg></div>`;
}

// 24b.1 (D-098, 02 §3): "Soglie dell'anno" e "Per il commercialista" stanno in Tasse (prima nel Riepilogo, vista Anno)
function commHtml(y){const A=aggrega(y);return `<div class="card" data-sum="${eur(A.tot.lordo)} lordi"><h3>Soglie dell’anno</h3>${soglieHtml(y)}</div>`+
  `<div class="card"><h3>Per il commercialista</h3><p class="muted sm">Un PDF con lordo, ritenute, netto e rimborsi ${y} per ogni committente: utile per la dichiarazione e per controllare le Certificazioni Uniche.</p><div class="acts"><button class="btn" id="pdfAnno">Scarica riepilogo ${y}</button><button class="btn ghost" id="pdfAnnoInv">Manda il PDF</button></div></div>`;}
// ---------- riepilogo ----------
renderRiepilogo=function(){
  const y=cur.slice(0,4);const key=rieMode==='mese'?cur:y;
  $('rieTitle').textContent=rieMode==='mese'?monthName(cur):'Anno '+y;
  document.querySelectorAll('#rieSeg button').forEach(b=>b.classList.toggle('on',b.dataset.m===rieMode));
  const A=rieMode==='anno'?aggrega(y):null;const {per,tot}=A||riepilogo(key);
  // v27 · P2a (02 t93 §1): le fatture da incassare prendono il posto dei compensi dei mesi che contengono (Fatture.coperto)
  const FX=window.Fatture&&Fatture.attive()?Fatture:null;const dv=dovuti().filter(d=>d.pag||!(FX&&FX.coperto(d.key)));const faInc=FX?FX.righeDaInc():'';
  const daInc=r2(dv.filter(d=>!d.pag).reduce((a,d)=>a+d.imp,0)+(FX?FX.totDaInc():0));
  const card=(t,p)=>`<div class="card pc" style="--c:${colOk(p.colore)}"><h3><i></i>${esc(p.nome)}</h3>
    <div class="kv"><span>Attività</span><b>${t.n}</b></div>
    ${t.km||t.rimb||p.rimborso.attivo?`<div class="kv"><span>Rimborsi spese</span><b>${nf(t.km,1)} km · ${eur(t.rimb)}</b></div>`:''}
    ${t.lordo||p.ore.attivo?`<div class="kv"><span>Ore</span><b>${nf(t.ore)}</b></div><div class="kv"><span>Lordo</span><b>${eur(t.lordo)}</b></div><div class="kv"><span>Ritenuta</span><b>− ${eur(t.rit)}</b></div><div class="kv"><span>Netto</span><b>${eur(t.netto)}</b></div>`:''}
    <div class="kv big"><span>Totale</span><b>${eur(r2(t.netto+t.rimb))}</b></div></div>`;
  $('rieTot').innerHTML=(rieMode==='anno'?`<p class="muted sm annonote">Ogni lavoro conta nell’anno in cui ti pagano: con la data segnata in “Entrati”, altrimenti con quella scelta nel progetto (“Di solito mi pagano…”). Così dicembre ${+y-1} pagato a gennaio entra nel ${y}.<br><b>Entrati</b>: soldi già arrivati, con la data segnata. <b>In arrivo</b>: non ancora arrivati, contati nel mese in cui li aspetti. <b>Compensi dei progetti</b>: entrati e in arrivo dell’anno, insieme.</p>`:'')+`<div class="hero"><div><small>${rieMode==='mese'?'Lavorato nel mese':'Compensi del '+y+' (entrati e in arrivo)'}</small><b>${eur(r2(tot.netto+tot.rimb))}</b></div><div><small>In arrivo</small><b>${eur(daInc)}</b></div><div><small>Ritenuta d'acconto</small><b>${eur(tot.rit)}</b></div><div><small>Rimborsi spese</small><b>${eur(tot.rimb)}</b></div></div>`;
  let h=Object.values(per).filter(t=>t.n).map(t=>card(t,t.p)).join('')||'<p class="muted">Nessuna attività in questo periodo.</p>';
  $('rieCards').innerHTML=h;
  const nonPag=dv.filter(d=>!d.pag);
  // 24b.1 (D-098): "Da incassare" va nella pagina "Ancora da incassare" (rieInc); in rieAnno resta solo ciò che è dell'anno
  let inc=`<div class="card sec2" data-sum="${eur(daInc)}"><h3>In arrivo</h3>${faInc}${nonPag.length?nonPag.map(d=>`<div class="due" style="--c:${colOk(d.p.colore)}"><span class="bar"></span><span class="tx"><b>${esc(d.p.nome)} · ${d.t==='r'?'rimborso spese':'compensi'}</b><small>${esc(monthName(d.ym))} · ${giorniDa(d.ym)?`da ${giorniDa(d.ym)} giorni`:'mese in corso'}${(pp=>pp?` · <span style="color:var(--warn);font-weight:650">⚠ In arrivo a ${esc(monthName(pp))}: sono arrivati?</span>`:'')(prevPassataDi(d.key))}</small></span><b class="amt ${giorniDa(d.ym)>45?'late':''}">${eur(d.imp)}</b><button class="btn ghost sm" data-pag="${esc(d.key)}">Pagato</button></div>`).join(''):faInc?'':'<p class="muted">Niente in arrivo: è tutto entrato. 🎉</p>'}
    ${dv.some(d=>d.pag)?`<details class="extra"${dv.some(d=>d.pag&&entratoDiverso(d.key,d.imp))?' open':''}><summary>Già pagati (${dv.filter(d=>d.pag).length})</summary>${dv.filter(d=>d.pag).reverse().map(d=>{const x=entratoDiverso(d.key,d.imp);return `<div class="due paid" style="--c:${colOk(d.p.colore)}"><span class="bar"></span><span class="tx"><b>${esc(d.p.nome)} · ${d.t==='r'?'rimborso':'compensi'}</b><small>${esc(monthName(d.ym))} · pagato il ${parseYmd(d.pag.data||today()).toLocaleDateString('it-IT')}</small></span><b class="amt">${eur(x?x.entrati:d.imp)}</b><button class="btn ghost sm" data-unpag="${esc(d.key)}">Modifica</button></div>${x?avvisoEntrato(d.key,x):''}`;}).join('')}</details>`:''}</div>`;
  let extra='';
  if(rieMode==='anno'){
    let rows='';const T={rimb:0,lordo:0,rit:0,netto:0};
    for(let m=1;m<=12;m++){const ym=`${y}-${pad(m)}`;const r=A.mesi[m-1];if(!r.n)continue;for(const k in T)T[k]=r2(T[k]+r[k]);
      rows+=`<tr data-ym="${ym}" class="trvai" tabindex="0" aria-label="${MESI[m-1]}: apri il mese"><td>${MESI[m-1]}</td><td>${eur(r.rimb)}</td><td>${eur(r.lordo)}</td><td>${eur(r.rit)}</td><td>${eur(r.netto)}</td><td><b>${eur(r2(r.netto+r.rimb))}</b></td></tr>`;}
    // 24b.1 (D-098, 02 §3): grafico e mese per mese vanno in "Ancora da incassare" (vista Anno); soglie e commercialista in Tasse (commHtml)
    extra=graficoAnno(y,A.mesi)+
      (rows?`<div class="card" data-sum="${eur(r2(T.netto+T.rimb))}"><h3>Mese per mese (entrati)</h3><div class="tw"><table class="tab mpm"><thead><tr><th>Mese</th><th>Rimborsi</th><th>Lordo</th><th>Ritenuta</th><th>Netto</th><th>Totale</th></tr></thead><tbody>${rows}</tbody><tfoot><tr><td>Totale</td><td>${eur(T.rimb)}</td><td>${eur(T.lordo)}</td><td>${eur(T.rit)}</td><td>${eur(T.netto)}</td><td>${eur(r2(T.netto+T.rimb))}</td></tr></tfoot></table></div><p class="muted sm mpmnota">Rimborsi, lordo e ritenuta di ogni mese: tocca il mese.</p></div>`:'');
  }
  // 02 (tornata 23 §2): nella vista Mese, sotto "Da incassare", il totale di ogni progetto (era la riga "Totale" delle schede dei progetti)
  if(rieMode!=='anno'){const L=Object.values(per).filter(t=>t.n);const somma=r2(L.reduce((a,t)=>a+t.netto+t.rimb,0));
    if(L.length)inc+=`<div class="card" data-fid="pp" data-sum="${eur(somma)}"><h3>${esc(MESI[+cur.slice(5)-1][0].toUpperCase()+MESI[+cur.slice(5)-1].slice(1))}, progetto per progetto</h3>${L.map(t=>`<div class="kv"><span>${esc(t.p.nome)} · ${t.n} ${t.n===1?'attività':'attività'}</span><b>${eur(r2(t.netto+t.rimb))}</b></div>`).join('')}</div>`;}
  $('rieAnno').innerHTML=extra;$('rieInc').innerHTML=inc;
  foldify($('rieCards'),'rie');foldify($('rieAnno'),'riea');foldify($('rieInc'),'inc');
};
// 24c.64 (M5 della prova generale, testi di 04 approvati da 07): una frase sui rimborsi per ogni tipo presente nel PDF
// «Per il commercialista» (tipo come nella colonna «Tipo»: ore attive → categoria, altrimenti «Solo rimborsi»); la frase sulle CU sempre
function frasiRimborsiPdf(ps){const T=new Set(ps.map(t=>!t.p.ore.attivo?'sr':t.p.ore.categoria==='sportivo'?'sp':'oc'));
  return [T.has('oc')&&'Prestazioni occasionali: i rimborsi spese pagati insieme al compenso di solito fanno parte del compenso e pagano la ritenuta; le spese documentate si tolgono nella dichiarazione.',
    T.has('sp')&&'Compensi sportivi: i rimborsi documentati delle trasferte fuori dal comune non sono compensi e non contano nei 15.000 €; gli altri rimborsi sì.',
    T.has('sr')&&'Solo rimborsi: se coprono solo le spese vere, non sono reddito.',
    'Le ritenute indicate sono quelle calcolate dall’app sulle attività segnate: confrontale con le Certificazioni Uniche ricevute. Nella CU lordo e ritenuta possono essere più alti se ti hanno pagato anche i rimborsi. Chi ti paga da privato non fa la CU.'].filter(Boolean);}
window.frasiRimborsiPdf=frasiRimborsiPdf;
async function pdfAnnoBytes(y){
  const pr=D().profilo;const A=aggrega(y);const {per,tot}=A;
  const th=t=>`<th style="border:1px solid #1b1c1e;background:#2a2c30;color:#fff;padding:6px;font-size:10pt">${t}</th>`;
  const td=(t,al='right',b)=>`<td style="border:1px solid #9aa5a1;padding:5px 6px;text-align:${al};font-size:10pt;white-space:nowrap;${b?'font-weight:700;background:#ecebe8;':''}">${t}</td>`;
  const ps=Object.values(per).filter(t=>t.n);
  const t1=`<table style="border-collapse:collapse;width:100%"><tr>${['Committente / progetto','Tipo','Ore','Lordo','Ritenuta','Netto','Rimborsi'].map(th).join('')}</tr>${ps.map(t=>`<tr>${td(esc(t.p.nome),'left')}${td(t.p.ore.attivo?esc(CATEGORIE[t.p.ore.categoria||'altro']):'Solo rimborsi','left')}${td(nf(t.ore))}${td(eur(t.lordo))}${td(eur(t.rit))}${td(eur(t.netto))}${td(eur(t.rimb))}</tr>`).join('')}<tr>${td('Totale','left',1)}${td('','left',1)}${td(nf(tot.ore),'right',1)}${td(eur(tot.lordo),'right',1)}${td(eur(tot.rit),'right',1)}${td(eur(tot.netto),'right',1)}${td(eur(tot.rimb),'right',1)}</tr></table>`;
  let rows='';for(let m=1;m<=12;m++){const r=A.mesi[m-1];if(!r.n)continue;rows+=`<tr>${td(MESI[m-1],'left')}${td(eur(r.lordo))}${td(eur(r.rit))}${td(eur(r.netto))}${td(eur(r.rimb))}</tr>`;}
  const t2=`<table style="border-collapse:collapse;width:100%;margin-top:8px"><tr>${['Mese','Lordo','Ritenuta','Netto','Rimborsi'].map(th).join('')}</tr>${rows}</table>`;
  const sg=soglieAnno(y).map(s=>`<li>${esc(s.nome)}: ${eur(s.usato)} su ${eur(s.limite)}</li>`).join('');
  const pg=newPage();const box=el('div','position:absolute;left:52px;top:52px;width:690px;font-family:system-ui,Arial,sans-serif;color:#111;font-size:10.5pt');
  box.innerHTML=`<div style="font:700 18pt system-ui,Arial;color:#2a2c30">Riepilogo compensi e rimborsi ${y}</div><div style="font-size:10pt;color:#333">Conteggio per data di pagamento (principio di cassa)</div><div style="margin:4px 0 16px">${esc([pr.nome,pr.cognome].filter(Boolean).join(' '))}${pr.cf?' · C.F. '+esc(pr.cf):''} · creato il ${new Date().toLocaleDateString('it-IT')}</div>`+
    `<div style="font-weight:700;margin:6px 0">Per committente</div>${t1}<div style="font-weight:700;margin:16px 0 0">Per mese</div>${t2}`+
    `<div style="font-weight:700;margin:16px 0 4px">Soglie</div><ul style="margin:0;padding-left:18px">${sg}</ul>`+
    `<p style="font-size:9pt;color:#555;margin-top:14px">${frasiRimborsiPdf(ps).map(esc).join('<br>')}</p>`;
  pg.appendChild(box);
  return {bytes:await pagesToPdf([pg]),name:`Riepilogo ${y} per il commercialista.pdf`};
}

// ---------- invio ----------
async function inviaPdf(f,p,oggetto,testo){
  const file=new File([f.bytes],f.name,{type:'application/pdf'});
  if(navigator.canShare&&navigator.canShare({files:[file]})){
    try{await navigator.share({files:[file],title:oggetto,text:testo});return;}catch(e){if(e.name==='AbortError')return;}
  }
  download(f.bytes,f.name,'application/pdf');
  const mail=`mailto:${encodeURIComponent(p?.email||'')}?subject=${encodeURIComponent(oggetto)}&body=${encodeURIComponent(testo+'\n\n(PDF in allegato)')}`;
  await ask(`Ho scaricato “${f.name}”. Ora apro la tua app di posta${p?.email?' con il destinatario '+p.email:''}: ricordati di allegare il PDF.`,[{t:'Apri la posta',v:1}]);
  location.href=mail;
}
async function pdfRimbBytes(pid,ym){
  const p=prog(pid),d=docData(pid,ym);
  const foto=[];for(const f of d.foto)foto.push({...f,foto:await fotoPiena(f)});
  const pages=[buildRicevuta(d,await logoSrc(p),D().profilo.firma),...buildNota(d,document.body),...paginaFoto(foto)];
  const [y,m]=ym.split('-');return {bytes:await pagesToPdf(pages),name:`${(D().profilo.cognome||'Rimborso').trim()} - Rimborso spese ${p.nome} ${m}-${y}.pdf`};
}
function paginaFoto(foto){
  const pages=[];for(let i=0;i<foto.length;i+=2){const pg=newPage();
    const box=el('div','position:absolute;left:48px;top:40px;width:698px;font-family:system-ui,Arial;color:#111');
    box.innerHTML=`<div style="font:700 13pt system-ui;margin-bottom:8px">Allegati – documenti giustificativi</div>`+foto.slice(i,i+2).map((f,k)=>`<div style="margin-bottom:14px"><div style="font-size:10pt;margin-bottom:4px"><b>${i+k+1}.</b> ${parseYmd(f.data).toLocaleDateString('it-IT')} · ${esc(SPESE[f.tipo]||f.tipo)}${f.nota?' · '+esc(f.nota):''} · ${eur(f.importo)}</div><img src="${imgOk(f.foto)}" style="max-width:698px;max-height:470px;border:1px solid #ccc"></div>`).join('');
    pg.appendChild(box);pages.push(pg);}
  return pages;
}
pdfRimborso=async function(pid,ym,invia){
  const p=prog(pid),d=docData(pid,ym);
  if(!d.rows.length&&!d.tot){toast('In questo mese non ci sono trasferte per '+p.nome,'err');return;}
  busy(true,'Preparo il PDF…');
  try{const f=await pdfRimbBytes(pid,ym);busy(false);
    if(invia){const [y,m]=ym.split('-');await inviaPdf(f,p,`Rimborso spese ${monthName(ym)} – ${[D().profilo.nome,D().profilo.cognome].filter(Boolean).join(' ')}`,`Buongiorno,\nin allegato la ricevuta di rimborso spese e la nota chilometrica di ${monthName(ym)} (totale ${eur(d.tot)}).\n\nGrazie,\n${[D().profilo.nome,D().profilo.cognome].filter(Boolean).join(' ')}`);}
    else{download(f.bytes,f.name,'application/pdf');toast('PDF scaricato');}
    if(navigator.onLine&&tokenOk()&&D().root?.id){try{await uploadPdf(`pdf|${pid}|${ym}`,f.name,await ensureFolder(p),f.bytes);}catch(e){toast('PDF pronto. Su Drive non è andato: '+errMsg(e),'err');}}
  }catch(e){toast(errMsg(e),'err');}finally{busy(false);render();}
};
const _pagineOre=pagineOre;
pagineOre=function(ym,pid){
  if(!pid)return _pagineOre(ym);
  // prospetto di un solo progetto
  const saved=D().progetti;const solo={};for(const [k,v] of Object.entries(saved))solo[k]=k===pid?v:Object.assign({},v,{deleted:true});
  D().progetti=solo;try{return _pagineOre(ym);}finally{D().progetti=saved;}
};
async function pdfOreProj(ym,pid,invia){
  const p=prog(pid);const pages=pagineOre(ym,pid);if(!pages.length){toast('Nessuna ora segnata.','err');return;}
  busy(true,'Preparo il PDF…');
  try{const [y,m]=ym.split('-');const f={bytes:await pagesToPdf(pages),name:`Prospetto ore ${p.nome} ${m}-${y}.pdf`};busy(false);
    const {netto:net,lordo:lor}=contiAttivita(eventi().filter(e=>e.pid===pid&&e.ore&&e.data.startsWith(ym)));
    if(invia)await inviaPdf(f,p,`Prospetto ore ${monthName(ym)} – ${[D().profilo.nome,D().profilo.cognome].filter(Boolean).join(' ')}`,`Buongiorno,\nin allegato il prospetto delle ore di ${monthName(ym)}: lordo ${eur(lor)}, netto ${eur(net)} dopo la ritenuta d'acconto.\n\nGrazie,\n${[D().profilo.nome,D().profilo.cognome].filter(Boolean).join(' ')}`);
    else{download(f.bytes,f.name,'application/pdf');toast('PDF scaricato');}
  }catch(e){toast(errMsg(e),'err');}finally{busy(false);}
}

// ---------- modelli Excel personalizzati ----------
const CAMPI={nome_completo:'Nome e cognome',cognome:'Cognome',cf:'Codice fiscale',residenza:'Residenza',progetto:'Nome progetto',mese:'Mese (es. ottobre 2026)',dal:'Dal giorno',al:'Al giorno',
  km:'Km totali',tariffa:'€ al km',rimb_km:'Rimborso km €',spese:'Altre spese €',tot_rimb:'Totale rimborso €',ore:'Ore totali',lordo:'Compenso lordo €',rit:"Ritenuta d'acconto €",netto:'Netto €',tot:'Totale da pagare €',data_firma:'Data firma'};
const COLS={t_data:'Data',t_desc:'Attività',t_itin:'Percorso',t_km:'Km',t_ore:'Ore',t_imp:'Importo €'};
const b64ToBuf=b=>{const s=atob(b);const u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u.buffer;};
const bufToB64=buf=>{const u=new Uint8Array(buf);let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s);};
async function xlsxPreview(b64){
  const zip=await JSZip.loadAsync(b64ToBuf(b64));const book=await XL.Book.open(b64ToBuf(b64));
  const ss=[];const sf=zip.file('xl/sharedStrings.xml');
  if(sf){const d=new DOMParser().parseFromString(await sf.async('string'),'application/xml');for(const si of d.getElementsByTagNameNS('*','si'))ss.push([...si.getElementsByTagNameNS('*','t')].map(t=>t.textContent).join(''));}
  const s=await book.sheet(0);const cells={};let maxR=1,maxC=1;
  for(const c of s.doc.getElementsByTagNameNS('*','c')){const ref=c.getAttribute('r');const m=/^([A-Z]+)(\d+)$/.exec(ref);const col=XL.colNum(m[1]),row=+m[2];
    const t=c.getAttribute('t');let v='';const vv=c.getElementsByTagNameNS('*','v')[0];const f=c.getElementsByTagNameNS('*','f')[0];
    if(t==='s'&&vv)v=ss[+vv.textContent]||'';else if(t==='inlineStr')v=[...c.getElementsByTagNameNS('*','t')].map(x=>x.textContent).join('');else if(f)v='='+f.textContent;else if(vv)v=vv.textContent;
    if(v!==''){cells[ref]=v;maxR=Math.max(maxR,row);maxC=Math.max(maxC,col);}}
  return {cells,maxR:Math.min(Math.max(maxR+3,12),70),maxC:Math.min(Math.max(maxC+1,6),20),nome:book.sheets[0].name};
}
let mapSel='';
async function renderMappa(){
  const M=pe.p.modello;const box=$('pjMappa');
  if(M?.tipo!=='custom'||!M.file){box.innerHTML='';return;}
  const pv=await xlsxPreview(M.file);const map=M.map||(M.map={campi:{},tab:{row:0,cols:{}}});
  const lab={};for(const [ref,f] of Object.entries(map.campi))lab[ref]=CAMPI[f];
  if(map.tab.row)for(const [f,col] of Object.entries(map.tab.cols))lab[col+map.tab.row]=COLS[f]+' ↓';
  let h=`<div class="mapbar"><label>Cosa vuoi posizionare?<select id="mapField"><option value="">— scegli —</option><optgroup label="Dati singoli">${Object.entries(CAMPI).map(([k,v])=>`<option value="${k}" ${mapSel===k?'selected':''}>${v}${Object.values(map.campi).includes(k)?' ✓':''}</option>`).join('')}</optgroup><optgroup label="Tabella (una riga per attività)">${Object.entries(COLS).map(([k,v])=>`<option value="${k}" ${mapSel===k?'selected':''}>Tabella: ${v}${map.tab.cols[k]?' ✓':''}</option>`).join('')}</optgroup><option value="__del" ${mapSel==='__del'?'selected':''}>✕ Togli da una cella</option></select></label>
    <p class="muted sm">Scegli un dato, poi tocca la cella del foglio dove va scritto. Per la tabella tocca la <b>prima riga vuota</b>: le attività vengono scritte da lì in giù.</p></div><div class="xgrid"><table><tr><th></th>`;
  for(let c=1;c<=pv.maxC;c++)h+=`<th>${XL.colName(c)}</th>`;h+='</tr>';
  for(let r=1;r<=pv.maxR;r++){h+=`<tr><th>${r}</th>`;for(let c=1;c<=pv.maxC;c++){const ref=XL.colName(c)+r;const v=pv.cells[ref];
    h+=`<td data-ref="${ref}" class="${lab[ref]?'mapped':''}${map.tab.row===r?' tabrow':''}">${lab[ref]?`<span class="ml">${esc(lab[ref])}</span>`:v?esc(String(v).slice(0,40)):''}</td>`;}h+='</tr>';}
  h+='</table></div>';
  const n=Object.keys(map.campi).length+Object.keys(map.tab.cols).length;
  h+=`<p class="sm">${n?`${n} dati posizionati.`:'Nessun dato posizionato.'} Foglio: “${esc(pv.nome)}”.</p>`;
  box.innerHTML=h;
}
function tapCella(ref){
  const map=pe.p.modello.map;const f=$('mapField').value;mapSel=f;
  const m=/^([A-Z]+)(\d+)$/.exec(ref);
  if(!f){toast('Prima scegli cosa posizionare.','err');return;}
  if(f==='__del'){delete map.campi[ref];for(const [k,c] of Object.entries(map.tab.cols))if(c+map.tab.row===ref)delete map.tab.cols[k];if(!Object.keys(map.tab.cols).length)map.tab.row=0;renderMappa();return;}
  if(CAMPI[f]){for(const [r,x] of Object.entries(map.campi))if(x===f)delete map.campi[r];map.campi[ref]=f;}
  else{map.tab.cols[f]=m[1];map.tab.row=+m[2];}
  // passo al dato successivo non ancora usato
  const all=[...Object.keys(CAMPI),...Object.keys(COLS)];const used=new Set([...Object.values(map.campi),...Object.keys(map.tab.cols)]);
  mapSel=all.slice(all.indexOf(f)+1).find(k=>!used.has(k))||'';
  renderMappa();
}
function valoriCustom(pid,ym){
  const p=prog(pid),pr=D().profilo,d=docData(pid,ym);
  const ev=eventiDel(e=>e.pid===pid&&e.data.startsWith(ym));
  const so=contiAttivita(ev);
  const v={nome_completo:[pr.nome,pr.cognome].filter(Boolean).join(' '),cognome:pr.cognome,cf:pr.cf,residenza:[pr.via,pr.residenza].filter(Boolean).join(', '),progetto:p.nome,mese:monthName(ym),dal:{d:d.from},al:{d:d.to},
    km:d.km,tariffa:d.rate,rimb_km:d.kmEur,spese:r2(d.tot-d.kmEur),tot_rimb:d.tot,ore:so.ore,lordo:so.lordo,rit:so.rit,netto:so.netto,tot:r2(d.tot+so.netto),data_firma:{d:d.dataFirma}};
  const righe=ev.map(e=>{const s=soldiOre(e);const km=kmOf(e);return {t_data:{d:e.data},t_desc:motivo(e),t_itin:km?(p.rimborso.origine?`${p.rimborso.origine} - ${e.luogo} - ${p.rimborso.origine}`:e.luogo):'',t_km:km||null,t_ore:s.ore||null,t_imp:r2(km*d.rate+s.lordo+(e.spese||[]).reduce((a,x)=>a+(+x.importo||0),0))};});
  return {v,righe};
}
async function customBytes(pid,y){
  const p=prog(pid);const M=p.modello;if(!M?.file||!M.map)return null;
  const yms=[...new Set(eventi().filter(e=>e.pid===pid&&e.data.startsWith(y)).map(e=>e.data.slice(0,7)))].sort();if(!yms.length)return null;
  const book=await XL.Book.open(b64ToBuf(M.file));const out=[];
  for(const ym of yms){const s=await book.sheet(0);const {v,righe}=valoriCustom(pid,ym);
    for(const [ref,f] of Object.entries(M.map.campi))s.set(ref,v[f]??'');
    if(M.map.tab.row)righe.forEach((r,i)=>{for(const [f,col] of Object.entries(M.map.tab.cols))s.set(col+(M.map.tab.row+i),r[f]??null);});
    out.push({name:MODELLI.tabName(ym),src:0,sheet:s});}
  return book.build(out);
}
async function exportCustom(pid,year){const p=prog(pid);if(!p||p.deleted)return;const bytes=await customBytes(pid,year);if(!bytes)return;
  await saveSheet(`cust|${pid}|${year}`,'x',`${p.nome} ${year}`,await ensureFolder(p),bytes);}
// rimborsi: anche i mesi con sole spese; i progetti con modello personalizzato usano il loro file
exportRimborsi=async function(pid,year){
  const p=prog(pid);if(!p||p.deleted)return;if(p.modello?.tipo==='custom')return exportCustom(pid,year);
  const yms=[...new Set(eventi().filter(e=>e.pid===pid&&e.data.startsWith(year)&&((e.rimborso&&kmOf(e)>0)||(e.spese||[]).length)).map(e=>e.data.slice(0,7)))].sort();
  if(!yms.length)return;
  const folder=await ensureFolder(p);const mesi=yms.map(ym=>({ym,d:docData(pid,ym)}));const cogn=(D().profilo.cognome||'').trim(),pre=cogn?cogn+' - ':''; // 24c.65 (D-012): senza cognome niente nome dell'app nel file
  await saveSheet(`rimb|${pid}|${year}`,'ric',`${pre}Ricevute rimborso ${year}`,folder,await MODELLI.ricevute(await tpl('ricevuta.xlsx'),mesi,await logoSrc(p)));
  await saveSheet(`rimb|${pid}|${year}`,'nota',`${pre}Nota Riepilogativa ${year}`,folder,await MODELLI.note(await tpl('nota.xlsx'),mesi));
};
// foto degli scontrini: salvate su Drive nella cartella del progetto, sul telefono resta una miniatura
async function miniatura(src){const img=new Image();img.src=src;await img.decode();const k=Math.min(1,220/Math.max(img.naturalWidth,img.naturalHeight));
  const c=document.createElement('canvas');c.width=Math.round(img.naturalWidth*k);c.height=Math.round(img.naturalHeight*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',0.7);}
async function uploadFoto(){
  for(const e of eventi()){const p=prog(e.pid);if(!p||p.deleted)continue;
    for(const [i,x] of (e.spese||[]).entries()){if(!x.foto||x.fotoId||x.foto.length<40000&&x.mini)continue;
      queueBusy='Foto scontrini';renderSync();
      // v20: una foto che non si carica resta in attesa e non blocca il resto della coda
      await codaPasso(`foto|${e.id}|${i}`,async()=>{
      const folder=await ensureFolder(p);const bin=atob(x.foto.split(',')[1]);const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
      const f=await uploadNew({name:`Scontrino ${e.data} ${SPESE[x.tipo]||x.tipo} ${nf(x.importo,2)} €.jpg`,parents:[folder],mimeType:'image/jpeg'},new Blob([u],{type:'image/jpeg'}),'image/jpeg');
      x.fotoId=f.id;x.fotoLink=f.webViewLink;x.foto=await miniatura(x.foto);x.mini=true;e.updatedAt=Date.now();DB.meta.seq++;persist();});}}
}
const _processQueue=processQueue;
processQueue=async function(){await uploadFoto();return _processQueue();};
async function fotoPiena(x){
  if(!x.fotoId||!navigator.onLine||!tokenOk())return x.foto;
  try{const r=await gfetch('GET',`${DRIVE}/files/${x.fotoId}?alt=media`,{raw:true});const b=await r.blob();return await new Promise(res=>{const fr=new FileReader();fr.onload=()=>res(fr.result);fr.readAsDataURL(b);});}catch(e){return x.foto;}
}
async function xlsxCustom(pid,y){
  const p=prog(pid);const M=p.modello;if(!M?.file){toast('Carica prima il modello Excel nel progetto.','err');return;}
  const yms=[...new Set(eventi().filter(e=>e.pid===pid&&e.data.startsWith(y)).map(e=>e.data.slice(0,7)))].sort();
  if(!yms.length){toast('Nessuna attività nel '+y,'err');return;}
  busy(true,'Compilo il tuo modello…');
  try{download(await customBytes(pid,y),`${p.nome} ${y}.xlsx`,XLSX_MIME);
  }catch(e){toast(errMsg(e),'err');}finally{busy(false);}
}

// ---------- documenti ----------
renderDoc=function(){
  const dt=$('docTitle');if(dt)dt.textContent=monthName(cur); // 24b.1 (D-098): Documenti ora è nella pagina "Rimborsi spese"
  const y=cur.slice(0,4);let h='';
  for(const p of progetti()){
    if(p.modello?.tipo==='custom'){
      const {v,righe}=valoriCustom(p.id,cur);
      h+=`<div class="card pc" style="--c:${colOk(p.colore)}"><h3><i></i>${esc(p.nome)} · modello personalizzato</h3>
        <div class="kv"><span>Attività</span><b>${righe.length}</b></div><div class="kv"><span>Km</span><b>${nf(v.km,1)} · ${eur(v.rimb_km)}</b></div>${v.lordo?`<div class="kv"><span>Compensi netti</span><b>${eur(v.netto)}</b></div>`:''}
        <div class="kv big"><span>Totale</span><b>${eur(v.tot)}</b></div>
        <div class="acts"><button class="btn" data-xcust="${esc(p.id)}" ${righe.length?'':'disabled'}>Scarica Excel ${y}</button>${fileLink(D().files[`cust|${p.id}|${y}`],'x','Foglio Google')+(p.cartella?.link?`<a class="btn ghost sm" href="${esc(p.cartella.link)}" target="_blank" rel="noopener">Cartella ↗</a>`:'')}${payBtn(`${p.id}|${cur}|r`,v.tot_rimb)}</div>
        <p class="muted sm">Compilato sul file Excel della società${p.modello.nome?' (“'+esc(p.modello.nome)+'”)':''}, un foglio per mese. ${'Il Foglio Google si aggiorna da solo alla sincronizzazione.'}</p></div>`;
      continue;
    }
    if(p.rimborso.attivo){
      const d=docData(p.id,cur);const x=meseExtra(p.id,cur);const sp=speseMese(p.id,cur);const key=`${p.id}|${cur}|r`;
      h+=`<div class="card pc" style="--c:${colOk(p.colore)}"><h3><i></i>${esc(p.nome)} · rimborso spese</h3>
        ${acaBanner(p)}
        <div class="kv"><span>Trasferte</span><b>${d.rows.length} · ${nf(d.km,1)} km</b></div>
        <div class="kv"><span>Km × ${nf(d.rate,4)} €</span><b>${eur(d.kmEur)}</b></div>
        ${d.km&&!d.rate?'<p class="note">Manca la tariffa €/km: i rimborsi di questo progetto valgono 0 €.</p>':''}
        ${sp.voci.length?`<div class="kv"><span>Spese con scontrino (${sp.voci.length})</span><b>${eur(sp.voci.reduce((a,x)=>a+(+x.importo||0),0))}</b></div><div class="thumbs">${sp.foto.map(f=>`<img src="${imgOk(f.foto)}" alt="scontrino ${esc(SPESE[f.tipo])}" title="${esc(SPESE[f.tipo])} ${eur(f.importo)}">`).join('')}</div>`:''}
        <div class="kv big"><span>Totale ricevuta</span><b>${eur(d.tot)}</b></div>
        <details class="extra" data-pid="${esc(p.id)}"><summary>Altre spese e dati della ricevuta</summary>
          <p class="muted sm">Le spese aggiunte alle attività (con foto) si sommano da sole. Qui puoi aggiungerne altre a mano.</p>
          <div class="g2">
            <label>Pedaggi €<input inputmode="decimal" data-x="pedaggi" value="${numAttr(x.pedaggi||"")}"></label>
            <label>Altro €<input inputmode="decimal" data-x="altro" value="${numAttr(x.altro||"")}"></label>
            <label class="s2">Altro: descrizione<input data-x="altroDesc" value="${esc(x.altroDesc)}"></label>
            <label>Pernottamenti n.<input inputmode="numeric" data-x="pernN" value="${esc(x.pernN)}"></label>
            <label>Pernottamenti €<input inputmode="decimal" data-x="pernEur" value="${numAttr(x.pernEur||"")}"></label>
            <label>Pasti n.<input inputmode="numeric" data-x="pastiN" value="${esc(x.pastiN)}"></label>
            <label>Pasti €<input inputmode="decimal" data-x="pastiEur" value="${numAttr(x.pastiEur||"")}"></label>
            <label>Allegati n.<input inputmode="numeric" data-x="allegati" value="${esc(x.allegati)}" placeholder="${sp.foto.length||''}"></label>
            <label>Data firma<input type="date" data-x="dataFirma" value="${esc(x.dataFirma||d.dataFirma)}"></label>
            <label>Tariffa ACI €/km<input inputmode="decimal" data-x="tariffa" value="${numAttr(x.tariffa)}"></label>
            <label>Calcolata il<input data-x="tariffaData" placeholder="es. gennaio 2026" value="${esc(x.tariffaData)}"></label>
          </div></details>
        <div class="acts"><button class="btn" data-pdf="${esc(p.id)}" ${d.tot?'':'disabled'}>Scarica PDF</button><button class="btn ghost" data-inv="${esc(p.id)}" ${d.tot?'':'disabled'}>Manda il PDF</button>
          ${fileLink(D().files[`rimb|${p.id}|${y}`],'ric','Ricevute')+fileLink(D().files[`rimb|${p.id}|${y}`],'nota','Nota')+fileLink(D().files[`pdf|${p.id}|${cur}`],'pdf','PDF su Drive')+(p.cartella?.link?`<a class="btn ghost sm" href="${esc(p.cartella.link)}" target="_blank" rel="noopener">Cartella ↗</a>`:'')}${payBtn(key,d.tot)}</div>
        <p class="muted sm">Il PDF contiene ricevuta${D().profilo.firma?' firmata':''}, nota km${sp.foto.length?' e le foto degli scontrini':''}.${D().profilo.firma?'':' Aggiungi la tua firma in Impostazioni → Account → La tua firma.'}</p></div>`;
    }
    if(p.ore.attivo){
      const ev=eventi().filter(e=>e.pid===p.id&&e.ore&&e.data.startsWith(cur));const S=contiAttivita(ev);
      const key=`${p.id}|${cur}|o`;
      h+=`<div class="card pc" style="--c:${colOk(p.colore)}"><h3><i></i>${esc(p.nome)} · ore e ritenuta</h3>
        <div class="kv"><span>Attività</span><b>${ev.length} · ${nf(S.ore)} h</b></div><div class="kv"><span>Lordo</span><b>${eur(S.lordo)}</b></div><div class="kv"><span>Ritenuta</span><b>− ${eur(S.rit)}</b></div><div class="kv big"><span>Netto</span><b>${eur(S.netto)}</b></div>
        ${p.docTpl?.file?'<p class="muted sm" style="margin:6px 0 0">La ricevuta da firmare (Word) è nella scheda qui sotto. Questo è il prospetto delle ore.</p>':''}<div class="acts"><button class="btn${p.docTpl?.file?' ghost':''}" data-pdfp="${esc(p.id)}" ${ev.length?'':'disabled'}>${p.docTpl?.file?'Prospetto ore (PDF)':'Scarica PDF'}</button><button class="btn ghost" data-invo="${esc(p.id)}" ${ev.length?'':'disabled'}>Manda il PDF</button>${payBtn(key,S.netto)}</div>${S.lordo>77.47?'<p class="muted sm bollo">Sopra 77,47 € sulla ricevuta va di solito una marca da bollo da 2 €. Se non sai se serve, chiedi alla società o al commercialista.</p>':''}</div>`; // D-188 n. 15 (P-B1): promemoria, mai un calcolo
    }
  }
  if(progetti().some(p=>p.ore.attivo)){
    const om=oreMesi(y).find(m=>m.ym===cur);
    h+=`<div class="card pc" style="--c:#a16207"><h3><i></i>Ritenuta d'acconto · tutti i progetti</h3><p class="muted sm">Un unico prospetto del mese e il file dell’anno con un foglio per mese e il TOTALE per progetto.</p>
      <div class="acts"><button class="btn" data-pdfore="1" ${om?'':'disabled'}>PDF del mese</button>${fileLink(D().files[`ore|${y}`],'ore','Foglio ritenuta '+y)}</div></div>`;
  }
  if(!h)h=progetti().length?'<p class="muted">Crea un progetto per vedere qui i documenti.</p>' // 24c.62 (M8, 02): senza progetti, frase e pulsante
    :'<div class="vuotobox"><p class="muted">Non hai ancora un progetto. Crealo per vedere qui i documenti.</p><div class="acts"><button type="button" class="btn" data-docnewproj>+ Nuovo progetto</button></div></div>';
  const root=D().root;if(root?.link)h+=`<p class="muted sm">Tutti i file sono nella cartella <a href="${esc(root.link)}" target="_blank" rel="noopener">Soldirini ↗</a>${root.dove?' ('+esc(root.dove)+')':''}.</p>`;
  $('docList').innerHTML=h;
  foldify($('docList'),'doc');
};
// 53 (prova di Ste): «Entrati» salvati con una cifra e poi il compenso cambiato. Non cambia da solo (può essere la cifra arrivata
// davvero: oltre i 5.000 € il committente trattiene la quota INPS): avviso con [Aggiorna] e [Va bene così] (che ricorda la cifra vista)
function entratoDiverso(key,imp){const g=pagamenti()[key];if(!pagOk(g)||g.importo==null||!(imp>0))return null;const e=r2(+g.importo),n=r2(imp);
  return Math.abs(e-n)>=0.005&&g.visto!==n?{entrati:e,ora:n}:null;}
const avvisoEntrato=(key,x)=>`<div class="enavv" data-enavv="${esc(key)}"><p class="sm">⚠ Hai segnato ${eur(x.entrati)} come entrati, ma ora il compenso netto è ${eur(x.ora)}.</p><div class="acts"><button type="button" class="btn sm" data-enagg="${esc(key)}">Aggiorna a ${eur(x.ora)}</button><button type="button" class="btn ghost sm" data-enok="${esc(key)}">Va bene così</button></div></div>`;
function entratoScelta(key,aggiorna){const g=pagamenti()[key];if(!g)return;const d=dovuti().find(x=>x.key===key);if(!d)return;
  pagamenti()[key]=Object.assign({},g,aggiorna?{importo:r2(d.imp)}:{visto:r2(d.imp)},{updatedAt:Date.now()});changed();render();toast(aggiorna?'✓ Entrati aggiornati.':'Resta la cifra che hai segnato.');}
window.entratoDiverso=entratoDiverso;
// 67 (prova di Ste del 22/12, punto 2): «Entrati» segnati con la cifra proposta seguono il compenso quando lo cambi (aggiungi,
// modifichi o togli un'attività del mese): giorno, elenco, Incassato ed Entrate restano uguali. Se la cifra segnata era diversa da
// quella proposta (scritta a mano, o arrivata davvero diversa) non cambia da sola: resta l'avviso della 53 con [Aggiorna].
const nettiDovuti=()=>{const o={};for(const d of dovuti())o[d.key]=r2(d.imp);return o;};
function allineaEntrati(prima){DB.meta.seq=(DB.meta.seq||0)+1; // i conti dei progetti hanno una cache sul numero delle modifiche
  const ora=nettiDovuti(),now=Date.now();let n=0;
  for(const [k,g] of Object.entries(pagamenti())){if(!pagOk(g)||g.importo==null||!(k in prima))continue;const v=prima[k],w=ora[k];
    if(Math.abs(r2(+g.importo)-v)<0.005&&w>0&&Math.abs(w-v)>=0.005){const x=Object.assign({},g,{importo:w,updatedAt:now});delete x.visto;pagamenti()[k]=x;n++;}}
  return n;}
window.allineaEntrati=allineaEntrati;window.nettiDovuti=nettiDovuti;
function payBtn(key,imp){if(!(imp>0))return '';const pg=pagamenti()[key];return pagOk(pg)?`<button class="btn paid sm" data-unpag="${esc(key)}" title="Tocca per cambiare la data">✓ Entrati il ${parseYmd(pg.data).toLocaleDateString('it-IT',{day:'numeric',month:'short'})}</button>`:`<button class="btn ghost sm" data-pag="${esc(key)}">Segna entrati</button>`;}
function annoTariffa(r){if(r.tariffaAnno)return r.tariffaAnno;const m=/(\d{2,4})\s*$/.exec(r.tariffaData||'');if(m){const y=+m[1];return y<100?2000+y:y;}return nowY();}
function acaBanner(p){if(!p.rimborso.attivo)return '';const a=annoTariffa(p.rimborso);if(a>=nowY())return '';
  return `<div class="note">La tariffa ACI di questo progetto è del ${a||'anno scorso'}. Controlla quella del ${nowY()} sul sito <a href="https://www.aci.it" target="_blank" rel="noopener">ACI (costi chilometrici)</a> e aggiornala nel progetto.</div>`;}

// ---------- ricerca ----------
function renderCerca(){
  const q=$('cerca').value.trim().toLowerCase();const on=q.length>=2;
  $('listaN').hidden=on;
  if(!on){renderLista();return;}
  const L=eventiDel(e=>{const p=prog(e.pid);return [etichetta(e),e.luogo,p?.nome,e.note,e.titolo,(e.spese||[]).map(x=>x.nota).join(' ')].join(' ').toLowerCase().includes(q);},true).reverse();
  $('lista').innerHTML=L.length?`<p class="muted sm">${L.length} risultati in tutti i mesi</p>`+L.slice(0,80).map(e=>{const d=parseYmd(e.data);return evRow(e,true).replace('<span class="dd">',`<span class="dd" title="${MESI[d.getMonth()]} ${d.getFullYear()}">`).replace(/<\/b>([a-zì]{3})<\/span>/,`</b>${MESI[d.getMonth()].slice(0,3)}</span>`);}).join(''):'<p class="muted">Nessun risultato.</p>';
}

// ---------- firma ----------
let firmaPad=null;
function initFirma(){
  const c=$('firmaCanvas');if(!c||firmaPad)return;const g=c.getContext('2d');let draw=false,last=null,segni=0;
  const fit=()=>{const r=c.getBoundingClientRect();c.width=Math.round(r.width*2);c.height=Math.round(r.height*2);g.lineWidth=4.2;g.lineCap='round';g.lineJoin='round';g.strokeStyle='#0b1f6b';};
  if(c.getBoundingClientRect().width)fit();
  const pos=e=>{const r=c.getBoundingClientRect();return [(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height];};
  c.addEventListener('pointerdown',e=>{draw=true;last=pos(e);c.setPointerCapture(e.pointerId);segni++;e.preventDefault();});
  c.addEventListener('pointermove',e=>{if(!draw)return;const p=pos(e);g.beginPath();g.moveTo(...last);g.lineTo(...p);g.stroke();last=p;e.preventDefault();});
  addEventListener('pointerup',()=>draw=false);
  firmaPad={fit(){if(c.getBoundingClientRect().width)fit();},clear(){fit();segni=0;},empty:()=>!segni,
    png(){// ritaglio intorno al tratto
      const d=g.getImageData(0,0,c.width,c.height).data;let x0=c.width,y0=c.height,x1=0,y1=0;
      for(let y=0;y<c.height;y+=2)for(let x=0;x<c.width;x+=2)if(d[(y*c.width+x)*4+3]>10){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
      if(x1<=x0)return null;const m=8;x0=Math.max(0,x0-m);y0=Math.max(0,y0-m);x1=Math.min(c.width,x1+m);y1=Math.min(c.height,y1+m);
      const o=document.createElement('canvas');o.width=x1-x0;o.height=y1-y0;o.getContext('2d').drawImage(c,x0,y0,o.width,o.height,0,0,o.width,o.height);return o.toDataURL('image/png');}};
}
function renderFirma(){const f=D().profilo.firma;$('firmaPrev').innerHTML=f?`<img src="${imgOk(f)}" alt="La tua firma"><span class="muted sm">Firma salvata: comparirà sulle ricevute PDF.</span>`:'<span class="muted sm">Nessuna firma salvata.</span>';$('firmaRm').hidden=!f;}

// ---------- impostazioni ----------
// 24c.5 (D-132): nel browser Samsung (Samsung Internet) con "Come il telefono" l'app usa il suo tema scuro: il browser non dice
// in modo affidabile se il telefono è scuro e il suo filtro rovina le pagine chiare; una pagina già scura resta leggibile.
function applyTema(){const t=impost().tema,r=document.documentElement;
  if(t==='auto'&&SAMSUNG_INTERNET)r.dataset.theme='dark';else if(t==='auto')delete r.dataset.theme;else r.dataset.theme=t;
  // apertura senza lampi: tema.js lo rimette prima del primo disegno (solo «light» o «dark», nessun dato)
  try{if(r.dataset.theme)localStorage.setItem('soldirini-tema',r.dataset.theme);else localStorage.removeItem('soldirini-tema');}catch(e){}
  // 62 (§6 B1): barra in basso a sinistra (di base) o a destra; il + e la nuvola seguono (scena.css, :root[data-barra="dx"])
  if(impost().barra==='dx')r.dataset.barra='dx';else delete r.dataset.barra;
  try{if(r.dataset.barra)localStorage.setItem('soldirini-barra','dx');else localStorage.removeItem('soldirini-barra');}catch(e){}}
// 24c.49 (02 A7): le soglie di partenza (tasse.js) si mostrano con un'etichetta corta, su una riga; una soglia rinominata resta com'è
const SOGLIA_NOME={sport15:'Compensi sportivi · esenzione IRPEF',sport5:'Compensi sportivi · contributi INPS',occ5:'Prestazioni occasionali · franchigia contributiva INPS',vend:'Vendita a domicilio · Partita IVA e contributi INPS'};
const SOGLIA_CORTA={sport15:'Sportivi: esenzione IRPEF',sport5:'Sportivi: contributi INPS',occ5:'Prestazioni occasionali: franchigia contributiva INPS',vend:'Vendita a domicilio'}; // 81: il nome della riga in «Soglie dell’anno» (02)
function renderImpost(){
  const I=impost();$('tema').value=I.tema||'auto';$('promem').checked=!!I.promemoria;$('promScad').checked=!!I.promScadenze;$('festeCal').checked=I.festeCal!==false; // 24c.8 (D-144): accesa di partenza
  $('contiDa').value=/^\d{4}-(0[1-9]|1[0-2])$/.test(I.contiDa||'')?I.contiDa:''; // 24c.12 (D-157)
  $('soglieEd').innerHTML=I.soglie.map((s,i)=>`<label>${esc(SOGLIA_CORTA[s.id]&&(s.nome===SOGLIA_NOME[s.id]||s.nome==='Prestazioni occasionali · contributi INPS')?SOGLIA_CORTA[s.id]:s.nome)}<input inputmode="decimal" data-sg="${i}" value="${numAttr(s.limite)}"></label>`).join('');
}

// ---------- estensioni di render e progetti ----------
const _renderCal=renderCal;
renderCal=function(){_renderCal();renderConfermare();if($('cerca').value.trim().length>=2)renderCerca();};
const _renderProgetti=renderProgetti;
renderProgetti=function(){
  _renderProgetti();
  $('projList').insertAdjacentHTML('afterbegin',progetti().map(acaBanner).filter(Boolean).length?`<div class="note">Una o più tariffe ACI vanno aggiornate per il ${nowY()}: apri il progetto e cambia “Tariffa ACI”.</div>`:'');
  foldify(document.querySelector('#v-pro .two > .stack:last-child'),'pro');
  initFirma();renderFirma();renderImpost();
};
const _openProj=openProj;
openProj=function(id){
  _openProj(id);const p=pe.p;
  if(!p.modello)p.modello={tipo:'standard'};
  $('pjEmail').value=p.email||'';$('pjCat').value=p.ore.categoria||'altro';$('pjRitardo').value=String(p.pagamento?.ritardo||0);
  document.querySelectorAll('[name=pjMod]').forEach(r=>r.checked=r.value===p.modello.tipo);
  $('pjModBox').hidden=p.modello.tipo!=='custom';$('pjModNome').textContent=p.modello.nome?`File: ${p.modello.nome}`:'Nessun file caricato.';
  mapSel='';renderMappa();
  document.querySelectorAll('#pjLuoghi .luogo').forEach((row,i)=>{if(!row.querySelector('[data-lkm]'))row.insertAdjacentHTML('beforeend',`<button type="button" class="btn ghost sm" data-lkm="${i}">Calcola</button>`);});
};
const _renderLuoghi=renderLuoghi;
renderLuoghi=function(){_renderLuoghi();document.querySelectorAll('#pjLuoghi .luogo').forEach((row,i)=>row.insertAdjacentHTML('beforeend',`<button type="button" class="btn ghost sm" data-lkm="${i}">Calcola</button>`));};
const _readProj=readProj;
readProj=function(){const old=prog(pe.p.id);const p=_readProj();p.email=$('pjEmail').value.trim();p.ore.categoria=$('pjCat').value;p.pagamento={ritardo:+$('pjRitardo').value||0};
  if(!old||+old.rimborso.tariffa!==+p.rimborso.tariffa)p.rimborso.tariffaAnno=nowY();
  if(old&&canon(old.modello||{})!==canon(p.modello||{})){const ys=new Set(eventi().filter(e=>e.pid===p.id).map(e=>e.data.slice(0,4)));ys.forEach(y=>markExport([`cust|${p.id}|${y}`,`rimb|${p.id}|${y}`]));}
  return p;};
delProj=async function(){
  const p=pe.p;const n=eventiTutti().filter(e=>e.pid===p.id).length;
  if(!await conferma(`Elimino il progetto “${p.nome}”${n?` e le sue ${n} attività`:''}?`,'Elimina','danger'))return;
  const now=Date.now();
  for(const e of eventiTutti().filter(e=>e.pid===p.id)){markExport(exportKeysOf(e));D().eventi[e.id]=Object.assign({},e,{deleted:true,deletedAt:now,updatedAt:now});}
  D().progetti[p.id]=Object.assign({},prog(p.id),{deleted:true,deletedAt:now,updatedAt:now});delete DB.meta.queue['folder|'+p.id];
  closeProj();changed();render();toast('Progetto eliminato');
};

// ---------- eventi interfaccia nuovi ----------
function bindPlus(){
  $('confList').addEventListener('click',e=>{const a=e.target.closest('[data-cok]'),b=e.target.closest('[data-cno]');if(a)confermaEv([a.dataset.cok],true);if(b)confermaEv([b.dataset.cno],false);});
  $('confAll').onclick=()=>confermaEv(daConfermare().map(e=>e.id),true);
  $('cerca').addEventListener('input',renderCerca);
  $('lista').addEventListener('click',e=>{const b=e.target.closest('[data-ev]');if(b&&$('cerca').value.trim().length>=2){const ev=D().eventi[b.dataset.ev];cur=ev.data.slice(0,7);}},true);
  $('evRip').onchange=()=>{$('evRipOpt').hidden=!$('evRip').checked;};
  $('evRipGiorni').addEventListener('click',e=>{const b=e.target.closest('[data-wd]');if(b)b.classList.toggle('on');});
  $('spAdd').onclick=addSpesa;
  $('spFoto').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{spesaFoto=await fotoJpeg(f);$('spFotoLab').textContent='📷 Foto pronta ✓';}catch(err){toast('Foto non valida','err');}e.target.value='';};
  $('evSpese').addEventListener('click',e=>{const b=e.target.closest('[data-srm]');if(b){md.e.spese.splice(+b.dataset.srm,1);renderSpese();}const z=e.target.closest('[data-zoom]');if(z)zoom(md.e.spese[+z.dataset.zoom].foto);});
  $('evCalcKm').onclick=e=>{const p=prog(md.e.pid);const nuovo=$('evLuogo').value==='__new';const l=p.rimborso.luoghi.find(x=>x.id===$('evLuogo').value);
    calcKmUI(p.rimborso.origine,nuovo?$('evNewLuogoN').value.trim():l?.nome,e.target,v=>{$('evKm').value=v;calcEv();});};
  $('pjLuoghi').addEventListener('click',e=>{const b=e.target.closest('[data-lkm]');if(!b)return;const i=+b.dataset.lkm;const l=pe.p.rimborso.luoghi[i];
    calcKmUI($('pjR-origine').value.trim(),l.nome,b,v=>{l.km=v;const inp=document.querySelector(`#pjLuoghi [data-li="${i}"][data-k="km"]`);if(inp)inp.value=v;});});
  document.querySelectorAll('[name=pjMod]').forEach(r=>r.onchange=()=>{pe.p.modello.tipo=r.value;$('pjModBox').hidden=r.value!=='custom';renderMappa();});
  $('pjModFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;if(!/\.xlsx$/i.test(f.name)){toast('Serve un file Excel .xlsx','err');return;}
    try{pe.p.modello={tipo:'custom',nome:f.name,file:bufToB64(await f.arrayBuffer()),map:{campi:{},tab:{row:0,cols:{}}}};$('pjModNome').textContent='File: '+f.name;mapSel='nome_completo';await renderMappa();toast('Ora tocca le celle dove scrivere i dati');}catch(err){toast('Non riesco a leggere il file: '+errMsg(err),'err');}e.target.value='';};
  $('pjMappa').addEventListener('click',e=>{const td=e.target.closest('td[data-ref]');if(td)tapCella(td.dataset.ref);});
  $('pjMappa').addEventListener('change',e=>{if(e.target.id==='mapField')mapSel=e.target.value;});
  // documenti e riepilogo
  const docClick=e=>{const g=a=>e.target.closest(`[${a}]`)?.getAttribute(a);
    if(g('data-inv'))pdfRimborso(g('data-inv'),cur,true);
    if(g('data-pdfp'))pdfOreProj(cur,g('data-pdfp'),false);
    if(g('data-invo'))pdfOreProj(cur,g('data-invo'),true);
    if(g('data-xcust'))xlsxCustom(g('data-xcust'),cur.slice(0,4));
    if(g('data-pag'))chiediPagamento(g('data-pag'));
    if(g('data-unpag'))chiediPagamento(g('data-unpag'));
    if(g('data-enagg'))entratoScelta(g('data-enagg'),true);
    if(g('data-enok'))entratoScelta(g('data-enok'),false);};
  $('docList').addEventListener('click',docClick);
  // 24c.62 (M8, 02): pulsanti delle pagine vuote. Spese: oggi se è il mese mostrato, altrimenti il primo giorno del mese
  $('docList').addEventListener('click',e=>{if(e.target.closest('[data-docnewproj]'))openProj();});
  $('rieSpeseAddBtn').onclick=()=>{const o=today(),d=o.slice(0,7)===cur?o:cur+'-01';openEv([d]);$('secSpese').open=true;};
  $('rieAnno').addEventListener('click',docClick);$('rieCards').addEventListener('click',docClick);$('rieInc').addEventListener('click',docClick); // 24b.1 (D-098)
  $('rieTot').addEventListener('click',e=>{const b=e.target.closest('[data-b]');if(b){DB.meta.rieBase=b.dataset.b;persist();render();}});
  $('rieAnno').addEventListener('change',e=>{const s=e.target.closest('[data-cat]');if(!s)return;const p=prog(s.dataset.cat);p.ore.categoria=s.value;p.updatedAt=Date.now();changed();render();toast('Tipo di compenso salvato');});
  $('tasComm').addEventListener('click',async e=>{ // 24b.1: il riepilogo per il commercialista è in Tasse
    if(e.target.id==='pdfAnno'||e.target.id==='pdfAnnoInv'){busy(true,'Preparo il PDF…');try{const f=await pdfAnnoBytes(cur.slice(0,4));busy(false);
      if(e.target.id==='pdfAnno'){download(f.bytes,f.name,'application/pdf');toast('PDF scaricato');}else await inviaPdf(f,null,`Riepilogo compensi ${cur.slice(0,4)}`,`Ciao,\nti mando il riepilogo dei miei compensi e rimborsi del ${cur.slice(0,4)}.`);}catch(err){toast(errMsg(err),'err');}finally{busy(false);}}});
  // profilo, firma, impostazioni
  $('firmaClr').onclick=()=>firmaPad?.clear();
  $('firmaSave').onclick=()=>{if(!firmaPad||firmaPad.empty()){toast('Firma nel riquadro con il dito o il mouse.','err');return;}const png=firmaPad.png();if(!png)return;D().profilo.firma=png;D().profilo.updatedAt=Date.now();changed();firmaPad.clear();renderFirma();toast('Firma salvata');};
  $('firmaRm').onclick=()=>{delete D().profilo.firma;D().profilo.updatedAt=Date.now();changed();renderFirma();};
  $('tema').onchange=()=>{const I=impost();I.tema=$('tema').value;I.updatedAt=Date.now();applyTema();changed();};
  $('festeCal').onchange=()=>{const I=impost();I.festeCal=$('festeCal').checked;I.updatedAt=Date.now();changed();render();};
  // 24c.12 (D-157): "Inizia i conti da"; vuoto o non valido = dal primo mese con dati, come prima
  $('contiDa').onchange=()=>{const I=impost(),v=$('contiDa').value;if(/^\d{4}-(0[1-9]|1[0-2])$/.test(v))I.contiDa=v;else delete I.contiDa;I.updatedAt=Date.now();changed();render();};
  $('promem').onchange=async()=>{const I=impost();if($('promem').checked&&'Notification' in window&&Notification.permission!=='granted'){const r=await Notification.requestPermission();if(r!=='granted'){$('promem').checked=false;toast('Il telefono non ha dato il permesso per le notifiche.','err');return;}}
    I.promemoria=$('promem').checked;I.updatedAt=Date.now();changed();toast(I.promemoria?'Ti avviso la sera, quando apri Soldirini, delle attività da confermare.':'Promemoria spento');};
  $('soglieEd').addEventListener('change',e=>{const i=e.target.dataset.sg;if(i==null)return;const I=impost();I.soglie[+i].limite=+String(e.target.value).replace(',','.')||0;I.updatedAt=Date.now();changed();toast('Soglia aggiornata');});
  $('zoom').onclick=()=>$('zoom').hidden=true;
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)promemoria();});
}
function zoom(src){$('zoomImg').src=src;$('zoom').hidden=false;}

// ================= avvio =================
(async()=>{
  bind();bindPlus();applyTema();
  const q=new URLSearchParams(location.search);
  // 24c.43 (D-188 n. 14, 03 t36 L2 e L7): spesa da un link (?spesa=…&dove=…&data=…, fino alla 39) o da Condividi (?condividi=1). Si tengono solo
  // questi tre valori, in memoria, e l'indirizzo si pulisce subito (niente cronologia, niente ricarica, niente posto salvato);
  // con la spesa si ignorano tutti gli altri parametri, anche nuovo e tab. La finestra da confermare la apre veloce.js.
  // 31 (R1 di 03): la spesa anche dopo # (…/#spesa=…&dove=…&data=…), parte che il browser non manda mai al sito; se c'è, vale lei
  const h=new URLSearchParams(location.hash.slice(1)),dalH=h.has('spesa')||h.has('dove');
  // 40 (03, scelta di Ste del 14/12): il formato vecchio ?spesa=… non si legge più (quella parte arriva anche al sito): si pulisce
  // l'indirizzo e si avvisa di rifare il link con #. Nessun valore del link vecchio viene tenuto.
  const vecchio=!dalH&&(q.has('spesa')||q.has('dove'));
  const arrivo=dalH||vecchio||q.get('condividi')==='1';
  if(arrivo){window.ARRIVO_SPESA=dalH?{spesa:h.get('spesa'),dove:h.get('dove'),data:h.get('data')}:vecchio?{vecchio:true}:{condividi:true};
    history.replaceState(history.state,'',location.pathname);for(const k of [...q.keys()])q.delete(k);}
  // 38: lo stato dell'app per Android NON passa più dall'indirizzo ma dal canale di androide.js (strada A). Un vecchio
  // #app=android (app 1.2 o scritto a mano) non vale niente: si toglie solo dall'indirizzo
  if(h.get('app')==='android')history.replaceState(history.state,'',location.pathname+location.search);
  // 31: un link con # ad app già aperta non ricarica la pagina (cambia solo la parte dopo #): la spesa si legge qui, poi si pulisce
  addEventListener('hashchange',()=>{const x=new URLSearchParams(location.hash.slice(1)),sp=x.has('spesa')||x.has('dove');
    if(!sp&&x.get('app')!=='android')return;history.replaceState(history.state,'',location.pathname);
    if(sp&&window.Veloce)Veloce.daIndirizzo({spesa:x.get('spesa'),dove:x.get('dove'),data:x.get('data')});});
  // 24c.42 · D-188 n. 16 (domanda 26 A): un ?tab= che non è una pagina dell'app apre il Calendario, non una pagina bianca
  if(q.get('tab'))tab=['cal','rie','pro','tas','dsp','dfx','dlav','drim','drit','dinc','doc','pen','ris','ext','cas'].includes(q.get('tab'))?q.get('tab'):'cal';
  else if(!q.get('nuovo')){const p=leggiPosto();window.postoIniziale=p;if(p){if(p.tab)tab=p.tab;if(p.cur)cur=p.cur;rieMode=p.rieMode;}} // 24c.4 (D-130)
  render();
  if(q.get('nuovo'))openEv([today()]);
  prepGis();promemoria();
  if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
  if(DB.meta.account)setTimeout(()=>sync(false),600);
})();
