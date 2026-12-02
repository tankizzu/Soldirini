// 24c.30 (D-219): programma settimanale nei progetti.
// Un progetto può avere uno o più PERIODI (Dal–Al, al massimo 12 mesi), ognuno con righe «giorno + luogo + orario».
// Salvando il progetto l'app crea le attività del periodo come «previste» (non contano nei conti finché non si confermano),
// salta le feste nazionali e i giorni che hanno già un'attività del progetto, e non tocca mai le attività confermate
// né le previste modificate a mano (D-117).
// Dati: p.programma = [{id, dal, al, righe:[{id, wd (0 = lunedì … 6 = domenica), luogoId, fasce:[{da, a}]}], updatedAt}].
// Attività create: campi in più serie (= id del periodo), progRiga (= id della riga), progTs (updatedAt alla creazione:
// se è cambiato, l'attività è stata modificata a mano e non si tocca più).
(function(){
  const GG=['Lunedì','Martedì','Mercoledì','Giovedì','Venerdì','Sabato','Domenica'];
  const okData=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&ymd(parseYmd(s))===s;
  const okId=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,40}$/.test(s);
  const okOra=s=>typeof s==='string'&&/^\d{1,2}:\d{2}$/.test(s)&&min(s)!=null&&min(s)<1440;
  const wdDi=iso=>(parseYmd(iso).getDay()+6)%7;
  const piuGiorni=(iso,n)=>{const d=parseYmd(iso);d.setDate(d.getDate()+n);return ymd(d);};
  const maxAl=dal=>{const d=parseYmd(dal);d.setFullYear(d.getFullYear()+1);d.setDate(d.getDate()-1);return ymd(d);};
  const dataLunga=iso=>{const d=parseYmd(iso);return `${d.getDate()} ${MESI[d.getMonth()]} ${d.getFullYear()}`;};
  // «dal 7 gennaio» ma «dall’8 gennaio» (1, 8, 11 cominciano con una vocale)
  const con=(prep,iso)=>{const g=parseYmd(iso).getDate();return ([1,8,11].includes(g)?{dal:'dall’',al:'all’',il:'l’'}[prep]:prep+' ')+dataLunga(iso);};

  // ---------- lettura prudente (dati anche da Drive): le righe e i periodi rovinati si saltano senza errori ----------
  function riga(r){
    if(!r||typeof r!=='object'||!okId(r.id)||!Number.isInteger(r.wd)||r.wd<0||r.wd>6)return null;
    const fasce=(Array.isArray(r.fasce)?r.fasce:[]).filter(f=>f&&okOra(f.da)&&okOra(f.a)&&min(f.a)>min(f.da)).slice(0,4).map(f=>({da:f.da,a:f.a}));
    if(!fasce.length)return null;
    return {id:r.id,wd:r.wd,luogoId:okId(r.luogoId)?r.luogoId:'',fasce};
  }
  function periodo(x){
    if(!x||typeof x!=='object'||!okId(x.id)||!okData(x.dal)||!okData(x.al)||x.al<x.dal)return null;
    const al=x.al>maxAl(x.dal)?maxAl(x.dal):x.al;
    return {id:x.id,dal:x.dal,al,righe:(Array.isArray(x.righe)?x.righe:[]).slice(0,40).map(riga).filter(Boolean),updatedAt:Number.isFinite(x.updatedAt)?x.updatedAt:0};
  }
  function programmaDi(p){
    const L=(Array.isArray(p?.programma)?p.programma:[]).slice(0,60).map(periodo).filter(Boolean).sort((a,b)=>a.dal.localeCompare(b.dal));
    const out=[];for(const x of L){if(out.length&&x.dal<=out[out.length-1].al)continue;out.push(x);} // periodi sovrapposti: vale il primo
    return out;
  }

  // ---------- piano: cosa creare e cosa togliere (senza scrivere niente) ----------
  // p: {id, rimborso:{attivo, luoghi}}; vecchio e nuovo: programmi già letti con programmaDi; evs: tutte le attività (anche cancellate)
  function piano(p,vecchio,nuovo,evs,oggi){
    const vecchi=new Set(vecchio.map(x=>x.id));
    const luoghi=new Set((p.rimborso?.luoghi||[]).map(l=>l.id));const serveLuogo=!!p.rimborso?.attivo;
    const valida=r=>!serveLuogo||luoghi.has(r.luogoId);
    const mie=evs.filter(e=>e&&e.pid===p.id&&typeof e.data==='string');
    const intatta=e=>!e.deleted&&e.stato==='previsto'&&okId(e.progRiga)&&Number.isFinite(e.progTs)&&e.updatedAt===e.progTs;
    const voluta=e=>{const x=nuovo.find(q=>q.id===e.serie);if(!x||e.data<x.dal||e.data>x.al)return false;
      const r=x.righe.find(q=>q.id===e.progRiga);return !!r&&valida(r)&&r.wd===wdDi(e.data);};
    // si tolgono solo le previste future, create dal programma e mai modificate a mano
    const togli=mie.filter(e=>intatta(e)&&e.data>oggi&&!voluta(e));
    const via=new Set(togli.map(e=>e.id));
    const crea=[];const feste=new Set();let doppioni=0;
    for(const x of nuovo){
      const esisteva=vecchi.has(x.id);const attuali=new Set(x.righe.map(r=>r.id));
      for(let d=x.dal,n=0;d<=x.al&&n<400;d=piuGiorni(d,1),n++){
        if(esisteva&&d<=oggi)continue; // un periodo già salvato non tocca i giorni passati
        const rr=x.righe.filter(r=>r.wd===wdDi(d)&&valida(r));if(!rr.length)continue;
        if(StipCalc.festivo(d)){feste.add(d);continue;}
        const delGiorno=mie.filter(e=>e.data===d);
        // doppione: un'attività del progetto che non viene da una riga di questo periodo (scritta a mano, altro periodo, riga cambiata)
        const blocca=delGiorno.some(e=>!e.deleted&&!via.has(e.id)&&!(e.serie===x.id&&attuali.has(e.progRiga)));
        for(const r of rr){
          if(delGiorno.some(e=>e.serie===x.id&&e.progRiga===r.id))continue; // già creata (anche se poi tolta a mano: non torna)
          if(blocca){doppioni++;continue;}
          crea.push({data:d,periodo:x.id,riga:r});
        }
      }
    }
    return {crea,togli,feste:feste.size,doppioni};
  }
  // attività come una scritta a mano nel progetto (defaultsEv), con luogo e orario della riga
  function evento(p,c,now,i){
    const e=defaultsEv(p);const l=(p.rimborso.luoghi||[]).find(q=>q.id===c.riga.luogoId);
    if(l){e.luogoId=l.id;e.luogo=l.nome;e.km=l.km;}
    e.fasce=c.riga.fasce.map(f=>({da:f.da,a:f.a}));
    return Object.assign(e,{id:uid(),data:c.data,spese:[],created:now+i,updatedAt:now,stato:'previsto',serie:c.periodo,progRiga:c.riga.id,progTs:now});
  }
  function applica(pid,P){
    const p=prog(pid);const now=Date.now();
    for(const e of P.togli){markExport(exportKeysOf(e));D().eventi[e.id]=Object.assign({},e,{deleted:true,deletedAt:now,updatedAt:now});}
    P.crea.forEach((c,i)=>{const x=evento(p,c,now,i);D().eventi[x.id]=x;});
  }
  const testoFatto=P=>{const n=P.crea.length,m=P.feste,t=P.togli.length;
    const a=n===1?'Creata 1 attività':`Create ${n} attività`;
    return [t?(t===1?'Tolta 1 prevista':`Tolte ${t} previste`):'',n||!t?a:'',m?(m===1?'saltata 1 festa':`saltate ${m} feste`):''].filter(Boolean).join(' · ');};

  // ---------- finestra del progetto ----------
  let L=null; // copia di lavoro del programma
  const salvato=()=>programmaDi(prog(pe?.p?.id));
  const finito=x=>x.al<today()&&salvato().some(q=>q.id===x.id);
  const luoghiUI=()=>pe.p.rimborso.luoghi.filter(l=>String(l.nome||'').trim());
  const fasceUI=()=>pe.p.ore.fasce.filter(f=>min(f.da)!=null&&min(f.a)!=null);
  const conRimb=()=>$('pjRimb').checked;
  const descrRiga=r=>{const l=pe.p.rimborso.luoghi.find(q=>q.id===r.luogoId);return `${GG[r.wd]}${l?' · '+l.nome:''} · ${r.fasce.map(f=>f.da+'–'+f.a).join(', ')}`;};
  function rigaHtml(r,j){
    const f=r.fasce[0]||{da:'',a:''};const nl=r.luogoId==='__new';
    const opz=luoghiUI().map(l=>`<option value="${esc(l.id)}"${l.id===r.luogoId?' selected':''}>${esc(l.nome)} · ${nf(+String(l.km).replace(',','.')||0,1)} km</option>`).join('');
    return `<div class="prriga" data-ri="${j}"><div class="g2">
      <label>Giorno<select data-rk="wd">${GG.map((g,w)=>`<option value="${w}"${w===r.wd?' selected':''}>${g}</option>`).join('')}</select></label>
      ${conRimb()?`<label>Luogo<select data-rk="luogo"><option value=""${r.luogoId?'':' selected'}>Scegli…</option>${opz}<option value="__new"${nl?' selected':''}>+ Nuovo luogo…</option></select></label>`:'<span></span>'}
      ${conRimb()&&nl?`<label class="s2">Nome del luogo<input data-rk="nlnome" value="${esc(r._nl?.nome||'')}" placeholder="es. Palestra Esempio"></label><label class="s2">Km andata e ritorno<span class="prkm"><input data-rk="nlkm" inputmode="decimal" value="${esc(r._nl?.km??'')}" placeholder="es. 12,4"><button type="button" class="btn ghost sm" data-rkm>Calcola km</button></span></label>`:''}
      <label>Dalle<input type="time" data-rk="da" value="${esc(toTime(f.da))}"></label><label>Alle<input type="time" data-rk="a" value="${esc(toTime(f.a))}"></label>
      ${fasceUI().length?`<label class="s2">Orario tipico<select data-rk="tipico"><option value="">Scegli un orario tipico…</option>${fasceUI().map((t,k)=>`<option value="${k}">${esc(t.nome||'')} ${esc(t.da)}–${esc(t.a)}</option>`).join('')}</select></label>`:''}
    </div><button type="button" class="x" data-rrm aria-label="Togli ${esc(GG[r.wd])}">×</button></div>`;
  }
  function periodoHtml(x,i){
    if(finito(x))return `<div class="prper fin" data-pi="${i}"><p class="prtit"><b>${esc(con('dal',x.dal).replace(/^d/,'D'))} ${esc(con('al',x.al))}</b> · finito</p>
      <ul class="prlist">${x.righe.map(r=>`<li>${esc(descrRiga(r))}</li>`).join('')}</ul></div>`;
    return `<div class="prper" data-pi="${i}">
      <div class="g2"><label>Dal<input type="date" data-pk="dal" value="${esc(x.dal)}"></label><label>Al<input type="date" data-pk="al" value="${esc(x.al)}"></label></div>
      <div class="stack">${x.righe.map(rigaHtml).join('')}</div>
      <div class="acts"><button type="button" class="btn ghost sm" data-radd>+ Giorno</button><button type="button" class="btn ghost sm" data-pdel>Elimina periodo</button></div>
      <p class="prerr" role="alert" data-perr hidden></p></div>`;
  }
  function renderProg(){
    const box=$('pjProg');if(!box||!pe||!L)return;
    $('pjProgSum').textContent=L.length?(L.length===1?'1 periodo':`${L.length} periodi`):'';
    const ultimo=L[L.length-1];
    box.innerHTML=L.map(periodoHtml).join('')+(!L.length||finito(ultimo)
      ?`<button type="button" class="btn ghost sm" id="pjProgAdd">+ ${L.length?'Nuovo programma':'Aggiungi un programma'}</button>`
      :`<div class="prnuovo"><label>Nuovo periodo dal<input type="date" id="pjProgDal"></label><button type="button" class="btn ghost sm" id="pjProgNuovo">+ Nuovo periodo</button></div>
        <p class="muted sm" style="margin:4px 0 0">Per quando cambiano gli impegni: il periodo di prima finisce il giorno prima e le sue attività previste da quel giorno lasciano posto alle nuove.</p>
        <p class="prerr" role="alert" id="pjProgDalErr" hidden></p>`);
  }
  const nuovaRiga=(wd=0)=>({id:uid(),wd,luogoId:'',fasce:[{da:'',a:''}]});
  function aggiungiProgramma(){const t=today();L.push({id:uid(),dal:t,al:finStagione(parseYmd(t)),righe:[nuovaRiga((parseYmd(t).getDay()+6)%7)],updatedAt:0});renderProg();}
  function nuovoPeriodo(){
    const d=$('pjProgDal').value,err=$('pjProgDalErr');const u=L[L.length-1];
    const msg=!okData(d)?'Scegli il giorno da cui cambiano gli impegni.':d<=u.dal?`Scegli un giorno dopo l’inizio del periodo (${dataLunga(u.dal)}).`:'';
    err.textContent=msg;err.hidden=!msg;if(msg){$('pjProgDal').focus();return;}
    let fine=d<=u.al?u.al:finStagione(parseYmd(d));if(fine<d)fine=finStagione(parseYmd(piuGiorni(d,366)));if(fine>maxAl(d))fine=maxAl(d);
    if(d<=u.al)u.al=piuGiorni(d,-1);
    L.push({id:uid(),dal:d,al:fine,righe:u.righe.filter(r=>r.luogoId!=='__new').map(r=>Object.assign(clone(r),{id:uid()})),updatedAt:0});
    renderProg();
  }
  // controllo prima di salvare: messaggio sotto il periodo sbagliato
  function controlla(){
    let primo=null;const prima=[...L].sort((a,b)=>a.dal.localeCompare(b.dal));
    for(const x of L){
      const box=document.querySelector(`#pjProg [data-pi="${L.indexOf(x)}"] [data-perr]`);if(!box)continue;
      let m='';const k=prima.indexOf(x),prec=prima[k-1];
      if(!okData(x.dal))m='Scegli il giorno di inizio.';
      else if(!okData(x.al))m='Scegli il giorno di fine.';
      else if(x.al<x.dal)m='La fine è prima dell’inizio.';
      else if(x.al>maxAl(x.dal))m=`Al massimo 12 mesi: la fine può essere fino ${con('al',maxAl(x.dal))}.`;
      else if(prec&&okData(prec.al)&&x.dal<=prec.al)m=`Si sovrappone al periodo di prima: deve iniziare dopo ${con('il',prec.al)}.`;
      else if(!x.righe.length)m='Aggiungi almeno un giorno.';
      else if(x.righe.some(r=>!okOra(r.fasce[0]?.da)||!okOra(r.fasce[0]?.a)||min(r.fasce[0].a)<=min(r.fasce[0].da)))m='Scrivi l’orario di ogni giorno: dalle… alle…, con la fine dopo l’inizio.';
      else if(conRimb()&&x.righe.some(r=>r.luogoId==='__new'&&(!String(r._nl?.nome||'').trim()||!(+String(r._nl?.km??'').replace(',','.')>0))))m='Scrivi il nome e i km andata e ritorno del luogo nuovo.';
      else if(conRimb()&&x.righe.some(r=>r.luogoId!=='__new'&&!luoghiUI().some(l=>l.id===r.luogoId)))m='Scegli il luogo di ogni giorno.';
      box.textContent=m;box.hidden=!m;if(m&&!primo)primo=box;
    }
    if(primo){$('pjProgBox').open=true;primo.scrollIntoView({block:'center'});}
    return !primo;
  }
  // luoghi nuovi scritti nel programma → luoghi del progetto (stesso nome = stesso luogo)
  function luoghiNuovi(){
    for(const x of L)for(const r of x.righe){if(r.luogoId!=='__new')continue;
      const nome=String(r._nl?.nome||'').trim(),km=+String(r._nl?.km??'').replace(',','.')||0;
      let l=pe.p.rimborso.luoghi.find(q=>String(q.nome||'').trim().toLowerCase()===nome.toLowerCase());
      if(!l){l={id:uid(),nome,km};pe.p.rimborso.luoghi.push(l);}r.luogoId=l.id;delete r._nl;}
    if(!conRimb())for(const x of L)for(const r of x.righe)if(r.luogoId==='__new'){r.luogoId='';delete r._nl;}
  }
  const pulito=()=>{const vecchi=new Map(salvato().map(x=>[x.id,x]));const now=Date.now();
    return programmaDi({programma:L.map(x=>{const y={id:x.id,dal:x.dal,al:x.al,righe:x.righe.map(r=>({id:r.id,wd:r.wd,luogoId:r.luogoId||'',fasce:r.fasce.map(f=>({da:f.da,a:f.a}))})),updatedAt:x.updatedAt||0};
      const v=vecchi.get(x.id);if(!v||canon(Object.assign({},v,{updatedAt:0}))!==canon(Object.assign({},y,{updatedAt:0})))y.updatedAt=now;return y;})});};

  const _openProjP=openProj;
  openProj=function(id){_openProjP(id);L=clone(programmaDi(pe.p));renderProg();};
  const _saveProjP=saveProj;
  saveProj=async function(){
    if(!pe||!L)return _saveProjP();
    const nome=$('pjNome').value.trim();
    if(!nome||progetti().some(x=>x.id!==pe.p.id&&x.nome.toLowerCase()===nome.toLowerCase()))return _saveProjP(); // il suo messaggio
    if(!controlla())return;
    luoghiNuovi();
    const vecchio=salvato(),nuovo=pulito();
    const pp={id:pe.p.id,rimborso:{attivo:conRimb(),luoghi:luoghiUI()}};
    const P=piano(pp,vecchio,nuovo,Object.values(D().eventi),today());
    if(P.togli.length){const da=P.togli.map(e=>e.data).sort()[0];
      if(!await ask(`Tolgo ${P.togli.length===1?'1 attività prevista':P.togli.length+' attività previste'} ${con('dal',da)} e ne creo ${P.crea.length}.`,[{t:'Annulla',v:false,cls:'ghost'},{t:'Togli e crea',v:true}]))return;}
    const id=pe.p.id,vecchioP=prog(id);
    if(nuovo.length||Array.isArray(vecchioP?.programma))pe.p.programma=nuovo;else delete pe.p.programma; // senza programma il progetto resta com'era
    const r=_saveProjP();
    if(!$('pjModal').hidden||!prog(id))return r; // non salvato
    if(P.crea.length||P.togli.length){applica(id,P);changed();render();}
    if(P.crea.length||P.togli.length||P.feste)toast(testoFatto(P));
    return r;
  };
  function legaProg(){
    const box=$('pjProg');if(!box||box.dataset.legato)return;box.dataset.legato='1';
    const rigaDi=t=>{const R=t.closest('[data-ri]'),Pp=t.closest('[data-pi]');return Pp?{x:L[+Pp.dataset.pi],r:R?L[+Pp.dataset.pi].righe[+R.dataset.ri]:null}:{};};
    const cambia=r=>{r.id=uid();}; // riga cambiata = riga nuova: le sue previste future si rifanno
    box.addEventListener('input',ev=>{const t=ev.target,{x,r}=rigaDi(t);if(!x)return;
      if(t.dataset.pk){x[t.dataset.pk]=t.value;return;}
      if(!r)return;const k=t.dataset.rk;
      if(k==='nlnome'||k==='nlkm'){r._nl=Object.assign(r._nl||{},{[k==='nlnome'?'nome':'km']:t.value});return;}
      if(k==='da'||k==='a'){if(!r.fasce[0])r.fasce[0]={da:'',a:''};if(r.fasce[0][k]!==t.value){r.fasce[0][k]=t.value;cambia(r);}}});
    box.addEventListener('change',ev=>{const t=ev.target,{x,r}=rigaDi(t);if(!x||!r)return;const k=t.dataset.rk;
      if(k==='wd'){r.wd=+t.value;cambia(r);renderProg();}
      else if(k==='luogo'){r.luogoId=t.value;cambia(r);renderProg();}
      else if(k==='tipico'&&t.value!==''){const f=fasceUI()[+t.value];if(f){r.fasce=[{da:toTime(f.da),a:toTime(f.a)}];cambia(r);renderProg();}}});
    box.addEventListener('click',ev=>{const t=ev.target;
      if(t.closest('#pjProgAdd')){aggiungiProgramma();return;}
      if(t.closest('#pjProgNuovo')){nuovoPeriodo();return;}
      const {x,r}=rigaDi(t);if(!x)return;
      if(t.closest('[data-radd]')){const u=x.righe[x.righe.length-1];x.righe.push(nuovaRiga(u?Math.min(6,u.wd+2):0));renderProg();}
      else if(t.closest('[data-rrm]')&&r){x.righe.splice(x.righe.indexOf(r),1);renderProg();}
      else if(t.closest('[data-pdel]')){L.splice(L.indexOf(x),1);renderProg();}
      else if(t.closest('[data-rkm]')&&r){const b=t.closest('[data-rkm]');
        calcKmUI($('pjR-origine').value.trim(),String(r._nl?.nome||'').trim(),b,v=>{r._nl=Object.assign(r._nl||{},{km:String(v).replace('.',',')});const i=b.parentNode.querySelector('[data-rk="nlkm"]');if(i)i.value=r._nl.km;});}});
    // luoghi, orari tipici e rimborsi cambiati più su: ridisegno le scelte del programma
    $('pjRimb').addEventListener('change',renderProg);
    $('pjLuoghi').addEventListener('change',renderProg);$('pjFasce').addEventListener('change',renderProg);
    $('pjLuogoAdd').addEventListener('click',()=>setTimeout(renderProg,0));
  }
  legaProg();
  window.Programma={programmaDi,piano,evento,okData,maxAl,wdDi};
})();
