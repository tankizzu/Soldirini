'use strict';
// ================= Soldirini v5 · tasse, CU, cestino, storico, blocco, promemoria =================
const CAT_NOMI={occasionale:'Prestazione occasionale',sportivo:'Compenso sportivo',altro:'Altro',piva:'Partita IVA',vendita:'Vendita a domicilio'}; // v26: «Partita IVA» fuori dalla stima IRPEF (04 t91 §1.1)
const CAT_INFO={occasionale:'Ritenuta del 20% (puoi cambiarla nel campo Ritenuta %, più sotto).',sportivo:'Nessuna ritenuta finché il totale dell’anno di tutte le società sportive resta sotto i 15.000 €; sulla parte oltre si applica la percentuale nel campo Ritenuta %, più sotto.',altro:'Usa la percentuale che scrivi nel campo Ritenuta %, più sotto.',piva:'Con il forfettario di solito non c’è ritenuta: lascia 0 %. Questi compensi contano nella stima della partita IVA, in Tasse, e non nell’IRPEF. Conta nella stima del forfettario quando lo segni come entrato.',
  vendita:'L’azienda trattiene il 17,94% delle provvigioni (il 23% sul 78%): è la tassa finale. Non c’è altro da pagare e non va nel 730.'}; // 81 (02 §1)
const catOf=p=>PC().catOf(p); // 81 (03): un solo elenco dei tipi, in progcalc.js
const itNumParse=s=>{s=String(s??'').trim().replace(/[€\s]/g,'');if(!s)return 0;if(/,\d{1,2}$/.test(s))s=s.replace(/\./g,'').replace(',','.');else if(/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');return +s||0;};
const dIt=s=>s?parseYmd(s).toLocaleDateString('it-IT'):'';

// ---------- soglie per tipo di compenso ----------
SOGLIE_DEF=function(){return [
  {id:'sport15',nome:'Compensi sportivi · esenzione IRPEF',limite:15000,cat:'sportivo'},
  {id:'sport5',nome:'Compensi sportivi · contributi INPS',limite:5000,cat:'sportivo'},
  {id:'occ5',nome:'Prestazioni occasionali · franchigia contributiva INPS',limite:5000,cat:'occasionale'},
  {id:'vend',nome:'Vendita a domicilio · Partita IVA e contributi INPS',limite:6410.26,cat:'vendita'}];}; // 81 (02 §7, 04: 5.000 € di reddito = 78% del lordo)
function soglieMigr(){const I=impost();
  if(I.soglie&&I.soglie.some(s=>s.id==='sport15')&&!I.soglie.some(s=>s.id==='vend'))I.soglie.push(SOGLIE_DEF()[3]); // 81: chi ha già le soglie riceve quella nuova, le altre restano come sono
  // 52 (Ste, 17/12/2026): «franchigia contributiva», non «limite»: oltre i 5.000 € si può andare, servono i contributi
  for(const s of I.soglie||[])if(s.id==='occ5'&&s.nome==='Prestazioni occasionali · contributi INPS')s.nome='Prestazioni occasionali · franchigia contributiva INPS';
  if(I.soglie.some(s=>s.id==='sport15'))return;const old=Object.fromEntries(I.soglie.map(s=>[s.id,s.limite]));
  I.soglie=SOGLIE_DEF();if(old.sport)I.soglie[0].limite=old.sport;if(old.occ)I.soglie[2].limite=old.occ;}
// 51 (Ste, 17/12/2026, 04): oltre i 15.000 € la ritenuta dei collaboratori sportivi va a scaglioni come lo stipendio
const NOTA_SPORT15='Oltre 15.000 € la ritenuta può essere diversa. Se sei collaboratore sportivo (co.co.co.), sulla parte in più la società trattiene l’IRPEF a scaglioni con le detrazioni, come sullo stipendio. Qui Soldirini usa la percentuale del progetto: controlla la busta o chiedi al commercialista.';
const NOME_OCC5_VECCHIO='Prestazioni occasionali · contributi INPS',nomeSoglia=s=>s.id==='occ5'&&s.nome===NOME_OCC5_VECCHIO?SOGLIE_DEF()[2].nome:s.nome; // 52
const soglia=id=>impost().soglie.find(s=>s.id===id)?.limite??(id==='sport15'?15000:id==='vend'?6410.26:5000);

// ---------- ritenuta dei compensi sportivi: solo oltre i 15.000 € dell'anno ----------
// 48 (F6): la ritenuta dei compensi sportivi oltre la soglia (un solo contatore all'anno, anche con i lavori «Sportivo dilettante»)
// sta in progcalc.js (ProgCalc.soldiOre, sportMap, vociSport); soldiOre di app.js la usa già.
const lavoriSport=(y,escludi)=>typeof window.lordiLavoriSport==='function'?window.lordiLavoriSport(y,escludi):[]; // stipendio.js
window.vociSport=(y,escludi)=>PC().vociSport(ctxProg(),y,escludi);

// ---------- soglie dell'anno ----------
soglieAnno=function(y){return PC().soglieAnno(ctxProg(),y,impost().soglie);};
soglieHtml=function(y){
  const A=aggrega(y);const lordo={};for(const t of Object.values(A.per)){if(!t.lordo)continue;const c=catOf(t.p);lordo[c]=r2((lordo[c]||0)+t.lordo);}
  const altri=Object.values(A.per).filter(t=>t.lordo&&catOf(t.p)==='altro').map(t=>t.p.nome);
  const conArr=soglieAnno(y).some(s=>s.arrivo>0); // 51 (04): il totale comprende quelli in arrivo
  let h=`<div class="kv big" style="padding-top:0"><span>${conArr?`Compensi lordi del ${y} (con quelli in arrivo)`:`Compensi lordi ${y}`}</span><b style="white-space:nowrap">${eur(A.tot.lordo)}</b></div>
    <p class="muted sm" style="margin:2px 0 6px">Prima della ritenuta, <b>rimborsi spese esclusi</b> (${eur(A.tot.rimb)} a parte). Contati nell’anno in cui vieni pagato.</p>`+
    // 51 (Ste, 17/12/2026): le soglie contano i soldi già entrati; quelli in arrivo nell'anno a parte
    (()=>{const T=PC().elencoPagamenti(ctxProg(),y).filter(i=>i.tp==='o'&&i.lordo),en=r2(T.filter(i=>i.data).reduce((a,i)=>a+i.lordo,0)),ar=r2(T.filter(i=>!i.data).reduce((a,i)=>a+i.lordo,0));
      return ar>0?`<div class="kv"><span>Già entrati</span><b>${eur(en)}</b></div><div class="kv"><span class="muted">In arrivo nel ${y}</span><b style="font-weight:500">${eur(ar)}</b></div>`:'';})()+
    Object.entries(lordo).map(([c,v])=>`<div class="kv"><span>${CAT_NOMI[c]}</span><b>${eur(v)}</b></div>`).join('');
  h+=soglieAnno(y).filter(s=>lordo[s.cat]!==undefined||s.cat==='occasionale').map(s=>{const pc=s.limite?s.usato/s.limite*100:0;const tot0=r2(s.usato+(s.arrivo||0)),cls=pc>=100?'bad':s.limite&&tot0>s.limite?'warn prev':pc>=80?'warn':''; // 51 (02): oltre solo con quelli in arrivo = avviso arancione
    // 51: la barra piena = entrati; la parte chiara = in arrivo nell'anno (non fa scattare l'avviso)
    const pa=s.limite&&s.arrivo?Math.min(100-Math.min(100,pc),s.arrivo/s.limite*100):0,tot=r2(s.usato+(s.arrivo||0));
    const dopo=s.arrivo>0?(tot>s.limite&&pc<100?` Con quelli in arrivo nel ${y} (${eur(s.arrivo)}) arriveresti a ${eur(tot)}: ${eur(r2(tot-s.limite))} oltre la soglia.`:` In arrivo nel ${y}: ${eur(s.arrivo)}.`):'';
    return `<div class="soglia ${cls}"><div class="sh"><b>${esc(nomeSoglia(s))}</b><span>${eur(s.usato)} di ${eur(s.limite)}</span></div><div class="meter" role="img" aria-label="${s.arrivo>0?`${eur(s.usato)} entrati e ${eur(s.arrivo)} in arrivo su ${eur(s.limite)}`:`${eur(s.usato)} entrati su ${eur(s.limite)}`}"><i style="width:${Math.min(100,pc).toFixed(1)}%"></i>${pa>0?`<i class="arr" style="width:${pa.toFixed(1)}%"></i>`:''}</div><small>${pc>=100&&s.cat==='occasionale'&&(occAnno(y).superata||{}).data?'':pc>=100?'Soglia superata: parlane con il commercialista.':pc>=80?`Sei all’${Math.round(pc)}%: ti mancano ${eur(s.limite-s.usato)}.`:`Ti mancano ${eur(s.limite-s.usato)}.`}${dopo}</small></div>`+(s.id==='sport15'&&tot>s.limite?`<div class="note" id="notaSport15">${NOTA_SPORT15}</div>`:'')+(s.cat==='occasionale'?occHtml(y,s):'')+(s.id==='vend'?vendSogliaHtml(y,s):'');}).join('');
  if(altri.length)h+=`<div class="note">${esc(altri.join(', '))}: tipo “Altro”, non conta nelle soglie. Se è una prestazione occasionale o un compenso sportivo, cambialo nel progetto.</div>`;
  return h+'<p class="muted sm">Il tipo di compenso si sceglie in ogni progetto. Gli importi si cambiano in «Cambia i limiti», qui sotto: verificali con il commercialista.</p>';
};

// ---------- 52 · prestazioni occasionali oltre i 5.000 € (07 O2, O4, O5, O8, O9; testi di 02, consegne/02-occasionali-oltre-5000.md) ----------
const dataIt=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'')?`${s.slice(8)}/${s.slice(5,7)}/${s.slice(0,4)}`:'';
const eurN=n=>eur(n).replace(/ €$/,'\u00a0€'); // 02 §4: «€» non va a capo da solo
const OCC_TESTI={
  a1t:m=>`Prestazioni occasionali: ti mancano ${eurN(m)} ai ${eurN(soglia('occ5'))}`,
  a1:()=>`Oltre i ${eurN(soglia('occ5'))} dell’anno servono i contributi INPS sulla parte in più. Avvisa i committenti prima del prossimo pagamento: dovranno trattenerli e versarli.`,
  a2t:()=>`Hai superato i ${eurN(soglia('occ5'))} di prestazioni occasionali`,
  a2:()=>`Sulla parte oltre i ${eurN(soglia('occ5'))} servono i contributi INPS: 1/3 a tuo carico, 2/3 del committente. Due cose da fare: iscriviti alla Gestione Separata INPS (è gratis, online), e comunica a tutti i committenti che hai superato la soglia. In Tasse trovi la stima della tua quota; la ricevuta la toglie dal netto.`,
  a3:scorso=>scorso?`L’anno scorso hai superato i ${eurN(soglia('occ5'))}: se pensi di superarli anche quest’anno, dillo al committente all’inizio.`:`Quest’anno hai già superato i ${eurN(soglia('occ5'))} (o pensi di superarli): dillo al committente all’inizio, così trattiene i contributi INPS sulla parte oltre la soglia.`,
  o9:()=>[`È una soglia per i <b>contributi INPS</b>, non per le tasse: l’IRPEF la paghi dal primo euro (la ritenuta del 20%, quando c’è, è un anticipo).`,
    `Non è un limite alla prestazione occasionale. Quello che conta è se il lavoro diventa <b>abituale</b>, non l’importo: in quel caso serve la Partita IVA. Se hai dubbi, chiedi al commercialista.`]};
window.OCC_TESTI=OCC_TESTI;
function occHtml(y,s){const M=occAnno(y);if(!(s.usato||s.arrivo))return '';const T=tasseImp(y),V=PC().occValori(y);let h='';
  if(M.daCU)h+=`<div class="kv sub"><span class="muted">di cui dalle CU <span class="tag">da CU</span></span><b style="font-weight:500">${eurN(M.daCU)}</b></div>`;
  if(M.superata&&M.superata.data)h+=`<p class="sm" style="color:var(--err);font-weight:650;margin:4px 0" id="occSuperata">Soglia superata il ${dataIt(M.superata.data)}: iscrizione alla Gestione Separata e comunicazione ai committenti.</p><details class="extra occx"><summary>Cosa fare</summary><p class="sm">${OCC_TESTI.a2()}</p></details>`;
  // domanda dell'anno (O2, 04 Q2): solo un'altra previdenza o pensione che non è nell'app; lavori e pensione segnati li guarda Soldirini
  const r=T.occAltra===true?'si':T.occAltra===false?'no':'';
  h+=`<div id="occDomanda"><p class="sm" style="margin:10px 0 4px;font-weight:650">Hai una pensione o un’altra previdenza obbligatoria che non segni in Soldirini?</p>
    <div class="spcats">${[['si','Sì'],['no','No']].map(([k,t])=>{const on=(r||'no')===k;return `<button type="button" class="chip ${on?'on':''}" data-occaltra="${k}" aria-pressed="${on}">${t}</button>`;}).join('')}</div>
    <p class="muted sm" style="margin:4px 0">Sì: contributi al ${pctIt(V.aliqRidotta)}%, l’${pctIt(r2(V.aliqRidotta/3))}% a tuo carico. No: ${pctIt(V.aliq)}%, l’${pctIt(r2(V.aliq/3))}% a tuo carico. Conta solo oltre i ${eurN(M.soglia)}.</p>
    <p class="muted sm" style="margin:0 0 4px" id="occPerche">I mesi con un lavoro dipendente o una pensione segnati in Soldirini contano già al 24%. Rispondi Sì solo se ne hai un’altra che qui non c’è.</p></div>`;
  // riquadro «Contributi INPS» (O5): una cifra, la tua quota
  if(M.oltre>0){const al=M.oltre?r2(M.tot/M.oltre*100):V.aliq;
    h+=`<div class="occinps" id="occInps"><b class="sm">Contributi INPS ${y} · prestazioni occasionali</b><div class="kv big"><span><b>${eurN(M.tua)}</b> a tuo carico</span></div>
      <div class="kv"><span>Parte oltre i ${eurN(M.soglia)}</span><b>${eurN(M.oltre)}</b></div>
      <div class="kv"><span>Contributo totale (${pctIt(al)}%)</span><b>${eurN(M.tot)}</b></div>
      <div class="kv"><span>La tua quota (1/3)<small class="muted" style="display:block;font-weight:400">la trattiene il committente dal tuo compenso</small></span><b>− ${eurN(M.tua)}</b></div>
      <div class="kv"><span>Quota del committente (2/3)<small class="muted" style="display:block;font-weight:400">la paga lui, non è nei tuoi conti</small></span><b>${eurN(M.comm)}</b></div>
      <p class="muted sm" style="margin:6px 0 0">Nella stima delle tasse la tua quota si toglie dal reddito.</p></div>`;}
  h+=`<details class="extra occx"><summary>Cos’è questa soglia</summary>${OCC_TESTI.o9().map(t=>`<p class="sm">${t}</p>`).join('')}</details>`;
  return h;}
// O4 · avvisi A1 (80%) e A2 (soglia superata) in cima al Calendario, una volta per anno, con i compensi GIÀ entrati (cassa) e le CU;
// chiusi con «Ho capito» in tasse[anno].occAvvisi = {a80, sopra}. Dopo la chiusura l'informazione resta nella soglia in Tasse
function occAvvisiCal(){const box=$('occAvv');if(!box)return;const y=today().slice(0,4);let M;try{M=occAnno(y);}catch(e){box.hidden=true;return;}
  const A=(tasseImp(y).occAvvisi)||{},T=M.soglia,u=r2(M.usato+M.daCU);let t='',x='',k='';
  if(u>T&&!A.sopra){k='sopra';t=OCC_TESTI.a2t();x=OCC_TESTI.a2();}
  else if(u>=T*0.8&&u<=T&&!A.a80){k='a80';t=OCC_TESTI.a1t(r2(T-u));x=OCC_TESTI.a1();}
  box.hidden=!k;if(!k){box.innerHTML='';return;}
  box.innerHTML=`<span class="sbt"><b><i class="occic" aria-hidden="true">⚠</i>${esc(t)}</b><span>${esc(x)}</span><span class="occacts"><button type="button" class="btn sm" data-occchiudi="${k}">Ho capito</button><a href="#" data-occcosa>Cosa fare ›</a></span></span>`;}
window.occAvvisiCal=occAvvisiCal;
document.addEventListener('click',e=>{const c=e.target.closest('[data-occchiudi]');if(c){const y=today().slice(0,4),I=impost();I.tasse=I.tasse||{};const T=tasseImp(y);
    T.occAvvisi=Object.assign({},T.occAvvisi||{},{[c.dataset.occchiudi]:true},c.dataset.occchiudi==='sopra'?{a80:true}:{});I.tasse[y]=T;I.updatedAt=Date.now();changed();occAvvisiCal();return;}
  const v=e.target.closest('[data-occcosa]');if(v){e.preventDefault();if(typeof vaiA==='function')vaiA('tas');else{tab='tas';render();}
    requestAnimationFrame(()=>{const el=$('occSuperata')||$('occDomanda');if(!el)return;for(let d=el.closest('details');d;d=d.parentElement&&d.parentElement.closest('details'))d.open=true;el.scrollIntoView({block:'center'});});}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-occaltra]');if(!b)return;const y=cur.slice(0,4),I=impost();I.tasse=I.tasse||{};const T=tasseImp(y);
  T.occAltra=b.dataset.occaltra==='si';I.tasse[y]=T;I.updatedAt=Date.now();changed();try{renderTasse();}catch(_){/* pagina non aperta */}toast(`Salvato per il ${y}.`);});

// ---------- elenco dei pagamenti e delle attività dell'anno ----------
// 52: contatore delle prestazioni occasionali dell'anno (progcalc.js occMap): quota INPS, soglia superata, CU
function occAnno(y){return PC().occMap(ctxProg(),String(y));}window.occAnno=occAnno;
// ---------- 81 · vendita a domicilio in Tasse (testi di 02 §3-§7, regole di 04) ----------
function vendAnno(y){return PC().vendMap(ctxProg(),String(y));}window.vendAnno=vendAnno;
const dmIt=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'')?`${+s.slice(8)}/${+s.slice(5,7)}`:'',dmyIt=s=>`${dmIt(s)}/${String(s).slice(0,4)}`;
const piu30=s=>{const d=parseYmd(s);d.setDate(d.getDate()+30);return ymd(d);};
const VEND_T={
  nota:()=>`${eurN(soglia('vend'))} di provvigioni lorde sono 5.000\u00a0€ di reddito. Sopra servono la Partita IVA e i contributi INPS.`,
  a80:m=>`⚠ Mancano ${eurN(m)} di provvigioni alla soglia. Sopra servono la Partita IVA, da aprire entro 30 giorni, e i contributi INPS: chiedi al commercialista.`,
  oltre:d=>{const g=dmyIt(piu30(d)),art=/^(8|11)\//.test(g)?'l’':'il ';return `⚠ Hai superato la soglia con la vendita ${/^(8|11)\//.test(dmIt(d))?'dell’':'del '}${dmIt(d)}. La Partita IVA va aperta entro ${art}${g} e sulla parte oltre si paga l’IVA: chiedi al commercialista come fare.`;},
  gia:'Le provvigioni sono già tassate dall’azienda',
  finale:'La trattenuta è la tassa finale: non c’è altro da pagare, e queste provvigioni non vanno nel 730.'};
window.VEND_T=VEND_T;
// l'avviso della soglia (dall'80% dei soldi entrati, oppure oltre), '' se non serve
function vendAvviso(y){const M=vendAnno(y);if(M.superata&&M.superata.data)return VEND_T.oltre(M.superata.data);if(M.a80)return VEND_T.a80(r2(M.soglia-M.usato));return '';}
window.vendAvviso=vendAvviso;
// la sezione «Vendita a domicilio» (02 §6)
function vendCard(y){const M=vendAnno(y);if(!(M.lordo>0))return '';const kv=(a,b,c='')=>`<div class="kv ${c}"><span>${a}</span><b style="white-space:nowrap">${b}</b></div>`;
  const red=r2(M.oltre*0.78),mia=red>0?r2(M.tot/red*100/3):r2((M.altra?24:33.72)/3); // la percentuale vera: i mesi con un lavoro o una pensione segnati contano al 24%
  return `<div class="card" data-fid="vendita" data-sum="${eur(M.netto)} netti" id="vendCard"><h3>Vendita a domicilio</h3>${kv(`Provvigioni lorde del ${y}`,eurN(M.lordo))}${kv('Trattenuta dell’azienda (23% sul 78%)',`− ${eurN(M.rit)}`)}
    ${kv('Contributi INPS trattenuti',M.tua>0?`− ${eurN(M.tua)}`:eurN(0))}<p class="muted sm pvsm">${M.tua>0?`È l’${pctIt(mia)}% della parte di reddito oltre i 5.000\u00a0€ (${eurN(red)}). Altri ${eurN(M.comm)} li paga l’azienda.`:`Fino a ${eurN(soglia('vend'))} di provvigioni lorde in un anno non ci sono contributi.`}</p>
    ${kv('Netto',eurN(M.netto),'big')}<p class="muted sm pvsm">${VEND_T.finale}</p></div>`;}
// in «Soglie dell'anno», sotto la soglia della vendita: la domanda sulla pensione se non c'è già quella delle occasionali (02 §7)
function vendSogliaHtml(y,s){if(!(s.usato||s.arrivo))return '';const occ=soglieAnno(y).find(z=>z.id==='occ5');if(occ&&(occ.usato||occ.arrivo))return '';
  const T=tasseImp(y),r=T.occAltra===true?'si':T.occAltra===false?'no':'';
  return `<div id="occDomanda"><p class="sm" style="margin:10px 0 4px;font-weight:650">Hai una pensione o un’altra previdenza obbligatoria che non segni in Soldirini?</p>
    <div class="spcats">${[['si','Sì'],['no','No']].map(([k,t])=>{const on=(r||'no')===k;return `<button type="button" class="chip ${on?'on':''}" data-occaltra="${k}" aria-pressed="${on}">${t}</button>`;}).join('')}</div>
    <p class="muted sm" style="margin:4px 0">Sì: contributi al 24%, il 6,24% delle provvigioni a tuo carico. No: 33,72%, l’8,77% a tuo carico. Conta solo oltre i ${eurN(soglia('vend'))}.</p>
    <p class="muted sm" style="margin:0 0 4px" id="occPerche">I mesi con un lavoro dipendente o una pensione segnati in Soldirini contano già al 24%. Rispondi Sì solo se ne hai un’altra che qui non c’è.</p></div>`;}
// la cifra in cima: con solo provvigioni (niente da pagare né rimborsi) «Da mettere da parte · 0,00 € · già tassate» (02 §3)
function vendSolo(y,S){try{S=S||stimaTasse(y);return vendAnno(y).lordo>0&&!(S.daParte.tot>0)&&!(S.daParte.rimborso>0);}catch(e){return false;}}
window.vendSolo=vendSolo;
function elencoPagamenti(y){pagamenti();return PC().elencoPagamenti(ctxProg(),y);} // 48: progcalc.js
const quandoPag=it=>it.data?dIt(it.data):`previsto ${it.mi.slice(5)}/${it.mi.slice(0,4)}${it.prev?' · scelto da te':''}`; // 51 (file per il commercialista: lì resta «previsto», 02 del 23/12)
const quandoPagApp=it=>it.data?`entrati il ${dIt(it.data)}`:`in arrivo ${it.mi.slice(5)}/${it.mi.slice(0,4)}${it.prev?' · scelto da te':''}`; // 68: nell'app le tre parole
function attivitaAnno(y){
  const ok=new Set(elencoPagamenti(y).map(i=>`${i.pid}|${i.ym}|${i.tp}`));
  return eventiDel(e=>ok.has(`${e.pid}|${e.data.slice(0,7)}|o`)||ok.has(`${e.pid}|${e.data.slice(0,7)}|r`)).map(e=>{
    const ym=e.data.slice(0,7),o=ok.has(`${e.pid}|${ym}|o`),r=ok.has(`${e.pid}|${ym}|r`);const s=soldiOre(e);const p=prog(e.pid);
    const rate=p.rimborso?.attivo?(+meseExtra(e.pid,ym).tariffa||0):0;
    const rimb=r?r2(kmOf(e)*rate+(e.spese||[]).reduce((a,x)=>a+(+x.importo||0),0)):0;
    return {e,p,data:e.data,att:etichetta(e),orari:e.ore?(isFisso(e)?'compenso fisso':(e.fasce||[]).map(f=>f.da+'–'+f.a).join(' ')):'',ore:o?s.ore:0,km:r?kmOf(e):0,lordo:o?s.lordo:0,rit:o?s.rit:0,netto:o?s.netto:0,rimb};});
}

// ---------- resoconto completo per il commercialista (PDF + CSV) ----------
function pagineReport(y){
  const pr=D().profilo;const A=aggrega(y);const items=elencoPagamenti(y);const att=attivitaAnno(y);
  const W=714,TOP=46,AV=1123-TOP-56,RH=18;const pages=[];let box,used=AV+1;
  const nuova=()=>{const pg=newPage();box=el('div',`position:absolute;left:40px;top:${TOP}px;width:${W}px;font-family:system-ui,Arial,sans-serif;color:#111;font-size:8.4pt;line-height:1.25`);pg.appendChild(box);pages.push(pg);used=0;};
  const put=(html,h)=>{if(used+h>AV)nuova();box.insertAdjacentHTML('beforeend',html);used+=h;};
  const row=(cols,vals,st='')=>`<div style="display:grid;grid-template-columns:${cols.map(c=>c.w+'px').join(' ')};height:${RH}px;align-items:center;border-bottom:1px solid #d8dedc;${st}">${vals.map((v,i)=>`<span style="overflow:hidden;white-space:nowrap;text-overflow:ellipsis;padding:0 4px;text-align:${cols[i].al||'left'}">${v}</span>`).join('')}</div>`;
  const sezione=(titolo,cols,rows,foot,nota)=>{
    put(`<div style="font:700 11.5pt system-ui,Arial;color:#2a2c30;margin:14px 0 4px">${titolo}</div>`+(nota?`<div style="color:#555;margin-bottom:4px">${nota}</div>`:''),nota?44:32);
    const head=row(cols,cols.map(c=>`<b>${c.t}</b>`),'background:#ecebe8;border-bottom:1.5px solid #2a2c30');put(head,RH);
    for(const r of rows){if(used+RH>AV){nuova();put(head,RH);}put(row(cols,r),RH);}
    if(foot)put(row(cols,foot.map(v=>`<b>${v}</b>`),'background:#f3f6f5;border-bottom:1.5px solid #2a2c30'),RH);
  };
  nuova();
  put(`<div style="font:700 17pt system-ui,Arial;color:#2a2c30">Riepilogo compensi e rimborsi ${y}</div>
    <div style="margin:3px 0 2px;font-size:9.5pt">${esc([pr.nome,pr.cognome].filter(Boolean).join(' '))}${pr.cf?' · C.F. '+esc(pr.cf):''}</div>
    <div style="color:#444">Conteggio per <b>data di pagamento</b> (principio di cassa): se il pagamento non è segnato si usa il mese previsto per il progetto. Compensi e ritenute sono separati dai <b>rimborsi spese</b>: come contano lo trovi in fondo.</div>`,78); // 24c.64 (M5): tolto «che non sono reddito» · 24c.65 (D-012, scelta di Ste): tolto «creato con Soldirini il …»
  const ps=Object.values(A.per).filter(t=>t.lordo||t.rimb);
  sezione('1 · Per committente',[{t:'Committente',w:148},{t:'Tipo',w:130},{t:'Ore',w:46,al:'right'},{t:'Lordo',w:78,al:'right'},{t:'Ritenuta',w:74,al:'right'},{t:'Netto',w:78,al:'right'},{t:'Rimborsi spese',w:80,al:'right'},{t:'Incassato',w:80,al:'right'}],
    ps.map(t=>[esc(t.p.nome),t.p.ore.attivo?CAT_NOMI[catOf(t.p)]+(t.p.ore.attivo&&catOf(t.p)!=='sportivo'?` ${nf(t.p.ore.ritenuta)}%`:''):'Solo rimborsi',t.ore?nf(t.ore):'',eur(t.lordo),eur(t.rit),eur(t.netto),eur(t.rimb),eur(r2(t.netto+t.rimb))]),
    ['Totale','',nf(A.tot.ore),eur(A.tot.lordo),eur(A.tot.rit),eur(A.tot.netto),eur(A.tot.rimb),eur(r2(A.tot.netto+A.tot.rimb))]);
  // 51 (04): nel PDF la cifra principale sono i soldi già entrati; quelli in arrivo (stima) e il totale previsto a parte
  const sg=soglieAnno(y).filter(s=>s.usato||s.arrivo||s.cat==='occasionale');
  sezione('2 · Soglie',[{t:'Soglia',w:250},{t:'Già entrati',w:96,al:'right'},{t:`In arrivo nel ${y} (stima)`,w:96,al:'right'},{t:'Totale previsto',w:96,al:'right'},{t:'Limite',w:86,al:'right'},{t:'Stato',w:90}],
    sg.map(s=>{const t=r2(s.usato+(s.arrivo||0));return [esc(s.nome),eur(s.usato),s.arrivo?eur(s.arrivo):'',eur(t),eur(s.limite),s.usato>s.limite?'<b style="color:var(--err)">superata</b>':t>s.limite?'oltre, con quelli in arrivo':`mancano ${eur(s.limite-s.usato)}`];}));
  sezione(`3 · Elenco pagamenti ${y}`,[{t:'Pagato il',w:96},{t:'Committente',w:134},{t:'Mese lavorato',w:84},{t:'Voce',w:94},{t:'Lordo',w:76,al:'right'},{t:'Ritenuta',w:70,al:'right'},{t:'Netto',w:78,al:'right'},{t:'Rimborso',w:82,al:'right'}],
    items.map(i=>[quandoPag(i),esc(i.p.nome),MESI[+i.ym.slice(5)-1].slice(0,3)+' '+i.ym.slice(0,4),i.tp==='o'?'Compensi':'Rimborso spese',i.lordo?eur(i.lordo):'',i.rit?eur(i.rit):'',i.netto?eur(i.netto):'',i.rimb?eur(i.rimb):'']),
    ['Totale','','','',eur(A.tot.lordo),eur(A.tot.rit),eur(A.tot.netto),eur(A.tot.rimb)],'“previsto”: pagamento non ancora segnato, contato nel mese in cui di solito arriva.');
  sezione('4 · Dettaglio attività',[{t:'Data',w:62},{t:'Committente',w:104},{t:'Attività',w:150},{t:'Orari',w:94},{t:'Ore',w:34,al:'right'},{t:'Km',w:40,al:'right'},{t:'Lordo',w:60,al:'right'},{t:'Ritenuta',w:56,al:'right'},{t:'Netto',w:58,al:'right'},{t:'Rimborso',w:56,al:'right'}],
    att.map(a=>[dIt(a.data),esc(a.p.nome),esc(a.att),esc(a.orari),a.ore?nf(a.ore):'',a.km?nf(a.km,1):'',a.lordo?nf(a.lordo,2):'',a.rit?nf(a.rit,2):'',a.netto?nf(a.netto,2):'',a.rimb?nf(a.rimb,2):'']));
  put(`<div style="color:#555;margin-top:12px">Compensi sportivi: ritenuta calcolata solo sulla parte oltre ${eur(soglia('sport15'))} dell’anno (somma di tutti i compensi sportivi). Il rimborso del mese può comprendere anche spese inserite a mano (pedaggi, pasti…), quindi la somma del dettaglio può differire di poco dall’elenco pagamenti.</div>`,46);
  // 24c.64 (M5, 04 e 07): rimborsi per tipo e confronto con le CU, al posto di «Dati inseriti dall’utente: da verificare con le Certificazioni Uniche.»
  {const F=frasiRimborsiPdf(ps);put(`<div style="color:#555;margin-top:6px">${F.map(f=>`<div style="margin-top:3px">${esc(f)}</div>`).join('')}</div>`,12+F.length*30);}
  pages.forEach((pg,i)=>pg.appendChild(el('div',`position:absolute;left:40px;right:40px;bottom:22px;font:8pt system-ui,Arial;color:#777;display:flex;justify-content:space-between`,`<span>${esc([pr.nome,pr.cognome].filter(Boolean).join(' '))} · Riepilogo ${y}</span><span>pagina ${i+1} di ${pages.length}</span>`)));
  return pages;
}
pdfAnnoBytes=async function(y){return {bytes:await pagesToPdf(pagineReport(y)),name:`Riepilogo ${y} per il commercialista.pdf`};};
// 24c.12 (E11 di 03, OWASP CSV injection): un testo che comincia con = + - @ tabulazione o a capo prende un apostrofo davanti,
// così il foglio di calcolo non lo legge come formula. I numeri (anche negativi, "-12,5") restano numeri.
function cellaSicura(t){return /^[=+\-@\t\r\n]/.test(t)&&!/^[+-]?\d+(,\d+)?$/.test(t)?"'"+t:t;}
window.cellaSicura=cellaSicura;
function csvAnno(y){
  const A=aggrega(y);const n=v=>v?String(r2(v)).replace('.',','):'';const q=s=>`"${cellaSicura(String(s??'')).replace(/"/g,'""')}"`;
  const L=[[`Riepilogo ${y} – ${[D().profilo.nome,D().profilo.cognome].filter(Boolean).join(' ')}`],[],['PER COMMITTENTE'],['Committente','Tipo','Ore','Lordo','Ritenuta','Netto','Rimborsi spese','Incassato']];
  for(const t of Object.values(A.per).filter(t=>t.lordo||t.rimb))L.push([t.p.nome,t.p.ore.attivo?CAT_NOMI[catOf(t.p)]:'Solo rimborsi',n(t.ore),n(t.lordo),n(t.rit),n(t.netto),n(t.rimb),n(t.netto+t.rimb)]);
  L.push(['Totale','',n(A.tot.ore),n(A.tot.lordo),n(A.tot.rit),n(A.tot.netto),n(A.tot.rimb),n(A.tot.netto+A.tot.rimb)],[],['ELENCO PAGAMENTI'],['Pagato il','Committente','Mese lavorato','Voce','Lordo','Ritenuta','Netto','Rimborso']);
  for(const i of elencoPagamenti(y))L.push([quandoPag(i),i.p.nome,monthName(i.ym),i.tp==='o'?'Compensi':'Rimborso spese',n(i.lordo),n(i.rit),n(i.netto),n(i.rimb)]);
  L.push([],['DETTAGLIO ATTIVITÀ'],['Data','Committente','Attività','Orari','Ore','Km','Lordo','Ritenuta','Netto','Rimborso']);
  for(const a of attivitaAnno(y))L.push([dIt(a.data),a.p.nome,a.att,a.orari,n(a.ore),n(a.km),n(a.lordo),n(a.rit),n(a.netto),n(a.rimb)]);
  return '﻿'+L.map(r=>r.map(q).join(';')).join('\r\n');
}

// ---------- tasse: quanto mettere da parte ----------
// 43 (F1): i calcoli sono in tassecalc.js (funzioni pure, le stesse che userà l'app nativa); qui si raccolgono i dati dell'app
const TC=window.TasseCalc,SCAGLIONI=TC.SCAGLIONI,irpef=TC.irpef;
const tasseImp=y=>{const I=impost();I.tasse=I.tasse||{};return Object.assign({altri:'',add:2.5},I.tasse[y]||{});};
const cuList=y=>Object.values(D().cu||{}).filter(c=>!c.deleted&&(!y||String(c.anno)===String(y))).sort((a,b)=>(a.tipo+a.comm).localeCompare(b.tipo+b.comm));
function stimaTasse(y){
  const A=aggrega(y);const T=tasseImp(y);
  let X=null;try{X=raccolta730(y);}catch(e){X=null;}
  // 53 · saldo unico (P2): familiari, spese sanitarie e NASpI scritti per il 730 entrano anche in «Da mettere da parte» (prima, dalla 50, no)
  const t=new Date(),oggi=`${t.getFullYear()}-${pad(t.getMonth()+1)}-${pad(t.getDate())}`;
  const per=Object.values(A.per).map(t=>({cat:catOf(t.p),lordo:t.lordo,rit:t.rit}));
  const dip=cuList(y).filter(c=>c.tipo==='dipendente'&&!c.sport);
  const S=Object.assign({A,T},TC.stimaTasse({y,oggi,per,X,dip,altriMano:T.altri,add:T.add,soglia:soglia('sport15'),dedInps:occAnno(y).tua}));S._X=X;S._dip=dip;S._inps=occAnno(y).tua;
  // 67 (punto 1): il totale unico, con il forfettario e gli acconti
  let P=null;try{P=window.Piva?Piva.stimaDi(y):null;}catch(e){P=null;}
  let O=null;try{O=!P&&window.Piva&&Piva.ordDi?Piva.ordDi(y):null;}catch(e){O=null;} // 78 (O4): l'ordinario
  S.P=P;S.O=O;
  // 79 · A1: con l'ordinario e stipendio, pensione o NASpI l'IRPEF di tutti i redditi è nel conto della Partita IVA (O.unico): niente 730,
  // niente saldo in busta né acconti del 730, per non contare due volte
  if(O&&O.unico){S.unicoOrd=true;const ci=TC.cedIsa({primo:S.accCedLuglio,secondo:S.accCedNovembre})||{};Object.assign(S,{saldo:0,accontoLuglio:0,accontoNovembre:0,accCedLuglio:ci.primo||0,accCedNovembre:ci.secondo||0});} /* gli acconti della cedolare restano: è un'imposta a parte (04 del 26/12) */
  S.daParte=TC.totaleDaParte(S,P,O);return S;
}

// ---------- 24c.40 · stima del 730 con più redditi (D-222 parte 5, R-730 di 04 v2; decisioni H, I, P = D-238) ----------
// Raccoglie i redditi dell'anno già nell'app (lavori, pensione, progetti); non salva niente. null = nessuna stima: un solo reddito (P2,
// D-117), a meno che ci sia un lavoro domestico (la famiglia non trattiene l'IRPEF, R-730 §1.1)
function dati730(y){const X=raccolta730(y);return X.n<2&&!X.dati.lavori.some(l=>l.tipo==='dom')&&!X.dati.assegno&&!X.dati.affitto?null:{dati:X.dati,solo:X.n<2,cu:X.cu};}
// 24c.56 (A1, 04 R-DP-1): i redditi dell'anno nell'app anche quando c'è un reddito solo (serve a «Quanto mettere da parte»)
// ---------- 24c.66 · M4: le CU collegate entrano nella stima del 730 (04, consegne/04-cu-nel-730.md, R-CU-1…11) ----------
const cuN=TC.cuN;
const cuPids=c=>(Array.isArray(c.pids)?c.pids:c.pid?[c.pid]:[]).filter(id=>prog(id)&&!prog(id).deleted); // R-CU-10: il pid vecchio vale come lista di uno
// CU di lavoro dipendente collegate a un lavoro (lid): le quattro voci di quel datore (R-CU-1). Le CU senza lavoro restano fuori (R-CU-6)
function cuDip730(y){return TC.cuDip730(cuList(y));}
const cuAutFuori=c=>TC.cuAutFuori(c,cuPids(c),id=>catOf(prog(id)));
// R-CU-10b: le CU da autonomo salvate prima della 24c.66 restano fuori finché l'utente non le salva di nuovo (c.v66)
function cuAut730(y){return TC.cuAut730(cuList(y),cuPids,id=>catOf(prog(id)));}
window.cuAut730=cuAut730;window.cuDip730=cuDip730;
function raccolta730(y){
  let L={lavori:[],luglio:false,ritSport:0},Pn=null;
  try{if(typeof window.redditiLavori730==='function')L=window.redditiLavori730(y)||L;}catch(e){}
  try{if(typeof window.pensione730==='function')Pn=window.pensione730(y);}catch(e){}
  // 24c.66 · M4: lavori con la CU collegata (anche quelli senza mesi nell'app, come i lavori aggiunti dalla CU, R-CU-7)
  const CD=cuDip730(y),tutti=window.lavori?window.lavori():[];
  const extra=Object.keys(CD).map(lid=>{const lv=tutti.find(x=>x.id===lid);return {id:lid,lv,tipo:lv&&window.StipCalc?StipCalc.tipoRapportoDi(lv):null};});
  const A=aggrega(y);const per=Object.entries(A.per).map(([pid,t])=>({pid,cat:catOf(t.p),lordo:t.lordo,rit:t.rit}));
  const CA=cuAut730(y).map(x=>Object.assign({},x,{nomi:x.pids.map(pid=>prog(pid).nome)}));
  const sportL=lavoriSport(y,null).reduce((a,v)=>a+(+v.lordo||0),0);
  const v730=voci730(y);let rifExtra=0;if(v730.colf&&v730.colf.stip>0)try{const P=window.Piva?Piva.stimaDi(y):null;rifExtra=P?+P.imponibile||0:0;}catch(e){} // 72: il reddito forfettario, tolti i contributi versati (04: L. 190/2014 c. 64 e 75), conta nel limite dei 40.000 €
  return TC.raccolta730({y,L,Pn,CD,extra,per,CA,sportL,rifExtra,soglia:soglia('sport15'),addMano:tasseImp(y).add,v730,dedInps:occAnno(y).tua,affitto:affitto730(y)});
}
// 75 (voce 6): affitto incassato dell'anno (canoni per competenza) e acconti della cedolare già pagati, scritti dall'utente in Casa
function affitto730(y){if(!window.CasaCalc)return null;const T=CasaCalc.redditi(D().case,+y);return T.canoni?Object.assign(T,{pagati:Math.max(0,leggiNumero(tasseImp(y).cedPag,true)||0)}):null;}
window.affitto730=affitto730;
// 50 · voci del 730 dell'anno (spese sanitarie segnate + tasse[anno]): solo numeri e scelte (03 FA-1, SA-1)
function voci730(y){const SP=SC_SP();return TC.per730(tasseImp(y),SP?SP.sanitarieAnno(D().spesePers,y):{n:0,tot:0},fondo730(y),impost().bonusCasa,y,mant730(y));} // il primo disegno arriva prima di spesecalc.js (archivio.js SCRIPT)
function fondo730(y){const f=(D().fondi||{})[y];return f&&!f.deleted&&window.PenCalc&&PenCalc.fondo730?PenCalc.fondo730(f,+y):null;} // 70: fondo pensione dell'anno
// 74 (voce 9): assegno di mantenimento dell'anno, dalle uscite fisse, dalle entrate e dai totali scritti a mano
function mant730(y){return window.MantCalc&&window.AssegnoCalc&&window.SoldiCalc&&window.EntrateExtra?MantCalc.anno({y,FX:D().fissi,EF:D().entrateFisse,extra:EntrateExtra.extra(),mano:tasseImp(y).mant}):null;}
const SC_SP=()=>window.SpeseCalc;
// 02 §3: senza niente da mostrare la riga resta, con «Nessuna», e apre «Per il 730»
const card730Vuota=y=>`<div class="card" data-fid="730vuota" data-sum="Nessuna"><h3>Dichiarazione dell’anno (stima)</h3><p class="muted sm" style="margin-top:0">Con un reddito solo il datore di lavoro o l’INPS fanno già il conto giusto. Il 730 serve se hai spese da detrarre (mediche, mutuo, affitto, scuola…), familiari a carico o altri redditi.</p><button type="button" class="btn ghost sm" data-apri730>Aggiungi altre voci per il 730 ›</button></div>`;
function card730(y){
  let D7,S;try{D7=dati730(y);}catch(e){return '';}
  // 50: con un reddito solo la scheda compare se c'è qualcosa che solo il 730 fa valere (spese sanitarie, familiari non in busta, NASpI)
  if(!D7){let X;try{X=raccolta730(y);S=StipCalc.stima730(X.dati);}catch(e){return card730Vuota(y);}
    if(!TC.daFarValere730(S,voci730(y)))return card730Vuota(y);D7={dati:X.dati,solo:true,cu:X.cu,uno:true};}
  else{try{S=StipCalc.stima730(D7.dati);}catch(e){return '';}
    if(S.separati<2&&!D7.solo&&!TC.daFarValere730(S,voci730(y)))return card730Vuota(y);} // 24c.50 · A3: con il conguaglio fatto dal nuovo datore resta un reddito solo (A3-2)
  const y1=+y+1,R=S.risultato,diffTi=r2(S.ti.ricevuto-S.ti.spetta),diffCu=r2(S.cuneo.ricevuto-S.cuneo.spetta);
  const kv=(a,b,c='')=>`<div class="kv ${c}"><span>${a}</span><b>${b}</b></div>`;
  const segno=v=>Math.round(Math.abs(v)*100)===0?eur(0):v>0?`− ${eur(v)}`:`+ ${eur(-v)}`; // 85 (V2): con zero niente segno
  let h=`<div class="card" data-fid="730" data-sum="${R>0?'da pagare '+eur(R):R<0?'rimborso '+eur(-R):'in pari'}"><h3>Dichiarazione dell’anno (stima)</h3>
    <p class="muted sm" style="margin-top:0">${S.affitto&&S.separati<3?'Sull’affitto che incassi nessuno trattiene le tasse: il conto si fa con il 730.':D7.solo&&D7.dati.assegno?'Sull’assegno del coniuge nessuno trattiene le tasse: il conto si fa con il 730.':D7.uno||(S.separati<2&&!D7.dati.lavori.some(l=>l.tipo==='dom'))?'Il 730 rifà il conto con le voci che il datore di lavoro o l’INPS non conoscono.':D7.solo?'Nel lavoro domestico la famiglia non trattiene le tasse: il conto si fa con il 730.':`Nel ${y} hai più di un reddito: ognuno ha calcolato le tasse solo sul suo. Il 730 rifà il conto sulla somma.`}</p>`;
  h+=kv(`Redditi del ${y}`,eur(S.R));
  if(S.assegno)h+=`<div class="kv" id="tasMantR"><span class="muted">di cui assegno dal coniuge</span><b style="font-weight:500">${eur(S.assegno.R)}</b></div>`; // 74
  if(S.affitto&&S.affitto.fab>0)h+=`<div class="kv" id="tasAffF"><span class="muted">di cui affitto della casa</span><b style="font-weight:500">${eur(S.affitto.fab)}</b></div>`; // 75
  if(S.affitto&&S.affitto.ced>0)h+=`<div class="kv" id="tasAffC"><span class="muted">Affitto con la cedolare secca, tassato a parte</span><b style="font-weight:500">${eur(S.affitto.ced)}</b></div>`;
  if(S.oneri&&S.oneri.inps>0)h+=`<div class="kv"><span class="muted">meno la tua quota INPS delle prestazioni occasionali (rigo E21)</span><b style="font-weight:500">− ${eur(S.oneri.inps)}</b></div>`; // 52
  if(S.oneri&&S.oneri.fondo>0)h+=`<div class="kv" id="tasFondo"><span class="muted">meno quello che hai versato al fondo dal tuo conto</span><b style="font-weight:500">− ${eur(S.oneri.fondo)}</b></div>`; // 70
  if(S.oneri&&S.oneri.colf>0)h+=`<div class="kv" id="tasColf"><span>Contributi colf e badante<small class="muted" style="display:block;font-weight:400">si tolgono dal reddito</small></span><b>− ${eur(S.oneri.colf)}</b></div>`; // 72
  if(S.oneri&&S.oneri.mant>0)h+=`<div class="kv" id="tasMant"><span class="muted">meno l’assegno al coniuge</span><b style="font-weight:500">− ${eur(S.oneri.mant)}</b></div>`; // 74
  if(S.naspi)h+=`<div class="kv"><span class="muted">di cui NASpI (INPS)</span><b style="font-weight:500">${eur(S.naspi.R)}</b></div>`; // 50
  // 24c.66 · M4 (04 d): quali cifre vengono dalle CU
  if(D7.cu&&D7.cu.nomi.length)h+=`<p class="muted sm" id="cu730">${D7.cu.tutti?'Cifre prese dalle CU caricate.':`Cifre prese dalla CU per: ${D7.cu.nomi.map(esc).join(', ')}. Il resto è una stima dell’app.`}</p>`;
  // 24c.50 · A2 (02 T99-21, T99-20): busta di dicembre che passa all'anno dopo; domanda di dicembre senza risposta
  {const Lv=D7.dati.lavori||[];if(Lv.some(l=>l.dicDopo))h+=`<p class="muted sm">Reddito del ${y} contato per le tasse: ${eur(S.R)}. La busta di dicembre, pagata nel ${y1}, conta nel ${y1}.</p>`;
   else if(Lv.some(l=>l.dicSenza)&&window.T99_20)h+=`<p class="muted sm">${window.T99_20}</p>`;}
  // 50 (02 §3): righe dei familiari e delle spese sanitarie, con la riga piccola sotto
  const kv2=(a,sotto,b)=>`<div class="kv"><span>${a}<small class="muted" style="display:block;font-weight:400">${sotto}</small></span><b>${b}</b></div>`;
  if(S.familiari.tot>0){const n=S.familiari.n;h+=kv2('Familiari a carico',`${n===1?'1 familiare':n+' familiari'}${(D7.dati.familiari&&D7.dati.familiari.lista||[]).length>n?' su '+D7.dati.familiari.lista.length:''}${D7.dati.familiari&&D7.dati.familiari.busta?` · già in busta: ${D7.dati.familiari.busta==='no'?'no':D7.dati.familiari.busta==='si'?'sì':'non lo so'}`:''}`,`− ${eur(S.familiari.tot)}`);}
  if(S.altre&&S.altre.affUsato>0)h+=kv2('Affitto di casa','detrazione per chi è in affitto',`− ${eur(S.altre.affUsato)}`); // 69
  if(S.sanitarie.detr>0)h+=kv2('Spese sanitarie (19%)',`su ${eur(S.sanitarie.base)}`,`− ${eur(S.sanitarie.detr)}`);
  if(S.altre&&S.altre.tot>0)h+=kv2('Altre spese da detrarre',window.vociAltre730?vociAltre730(S.altre):'',`− ${eur(S.altre.tot)}`);
  if(S.badante&&S.badante.detr>0)h+=kv2('Badante (19%)',`su ${eur(S.badante.base)}`,`− ${eur(S.badante.detr)}`); // 72
  // 73 (04, 02): le rate casa si tolgono per ultime, quindi la riga sta dopo l'IRPEF; «netta» le comprende già
  h+=kv(S.casa.tot>0?'IRPEF dopo le altre detrazioni':'IRPEF sulla somma',eur(r2(S.netta+S.casa.usata)));
  if(S.casa.tot>0)h+=kv2('meno i bonus casa',S.casa.usata<S.casa.tot?`rate di ${eur(S.casa.tot)}, ne usi ${eur(S.casa.usata)}`:S.casa.n===1?'1 rata':`${S.casa.n} rate`,`− ${eur(S.casa.usata)}`)+(window.notaCasa730?notaCasa730(S,y):'');
  if(S.irpefTratt)h+=kv('IRPEF già trattenuta',`− ${eur(S.irpefTratt)}`)+(S.pensione&&S.pensione.irpef>0?`<p class="muted sm" id="tasPenCred">Di cui ${eur(S.pensione.irpef)} trattenuti dall’INPS sulla pensione.</p>`:''); // 67 (punto 4)
  if(S.ritProgetti)h+=kv('Ritenute già trattenute',`− ${eur(S.ritProgetti)}`);
  if(S.altre&&S.altre.affRimborso>0)h+=kv2('Affitto di casa, rimborso','spetta anche se le tasse sono già a zero',`− ${eur(S.altre.affRimborso)}`);
  if(diffTi)h+=kv(diffTi>0?'Trattamento integrativo da restituire':'Trattamento integrativo in più',diffTi>0?`+ ${eur(diffTi)}`:`− ${eur(-diffTi)}`);
  // 50 · N1 di 04: sopra i 20.000 € il cuneo si restituisce ma al suo posto c'è l'ulteriore detrazione (già dentro «IRPEF sulla somma»)
  if(diffCu>0&&S.detrazioni.ult>0)h+=kv2('Taglio del cuneo da restituire',`al suo posto hai l’ulteriore detrazione di ${eur(S.detrazioni.ult)}, già tolta sopra`,`+ ${eur(diffCu)}`);
  else if(diffCu)h+=kv(diffCu>0?'Taglio del cuneo da restituire':'Taglio del cuneo in più',diffCu>0?`+ ${eur(diffCu)}`:`− ${eur(-diffCu)}`);
  const conAdd=S.senzaAdd>0;
  if(conAdd&&S.aliquote){if(D7.dati.add.unica)h+=kv('Addizionali sui redditi senza addizionali in busta',`+ ${eur(S.calcolato.reg)}`);
    else{if(S.calcolato.reg)h+=kv('Addizionale regionale',`+ ${eur(S.calcolato.reg)}`);if(S.calcolato.com)h+=kv('Addizionale comunale',`+ ${eur(S.calcolato.com)}`);}
    h+=`<p class="muted sm">Le addizionali sono stimate con una sola percentuale: molte Regioni e Comuni hanno scaglioni ed esenzioni, e con più datori il 730 le ricalcola sul totale. La cifra può cambiare di qualche decina di euro.</p>`;} // 24c.50 · M4 (04 t99 R-M4-1, 02 T99-33)
  if(S.affitto&&S.affitto.imposta>0){h+=kv('Cedolare secca sull’affitto',`+ ${eur(S.affitto.imposta)}`);if(S.affitto.pagati>0)h+=kv('Acconti della cedolare già pagati',`− ${eur(S.affitto.pagati)}`);} // 75
  h+=kv(R>0?'Da pagare col 730 (stima)':R<0?'Da avere col 730 (stima)':'Col 730 (stima)',R?eur(Math.abs(R)):'niente da pagare né da avere','big');
  if(S.perso>0&&S.R>0)h+=`<p class="muted sm" id="tasPerso">Le tue tasse sono già a zero: ${eur(S.perso)} di detrazioni non si possono recuperare.</p>`; // 69
  // decisione H: l'acconto in una riga a parte, sotto il risultato
  if(S.acconto)h+=kv(`Acconto per il ${y1} (stima)`,S.acconto.primo?`${eur(S.acconto.primo)} con il saldo<br>e ${eur(S.acconto.secondo)} a novembre`:`${eur(S.acconto.secondo)} a novembre`,'acc2');
  {const a=S.affitto&&S.affitto.acconto;if(a)h+=kv(`Acconto della cedolare per il ${y1} (stima)`,a.primo?`${eur(a.primo)} con il saldo<br>e ${eur(a.secondo)} a novembre`:`${eur(a.secondo)} a novembre`,'acc2');} // 75
  // 67.1: due rate su due righe, se no a 390 px la scritta a sinistra va a capo lettera per lettera
  const zero=[['irpef','IRPEF'],['reg',D7.dati.add.unica?'addizionali':'addizionale regionale'],['com','addizionale comunale'],['ced','cedolare secca']].filter(([k])=>S.calcolato[k]&&!S.voci[k]).map(([,t])=>t);
  if(zero.length)h+=`<p class="muted sm">Fino a 12 € per ogni imposta il 730 non fa pagare e non rimborsa: ${zero.join(', ')} a 0.</p>`;
  if(R>0)h+=`<p class="muted sm">${S.quando==='lavoro'?`Si paga in busta, in genere da luglio ${y1}.`:S.quando==='pensione'?`Si paga dalla pensione, in genere da agosto o settembre ${y1}.`:`Senza un datore di lavoro che fa il conguaglio, si paga con il modello F24.`}</p>`;
  else if(R<0)h+=`<p class="muted sm">${S.quando==='lavoro'?`Arriva in busta, in genere da luglio ${y1}.`:S.quando==='pensione'?`Arriva con la pensione, in genere da agosto o settembre ${y1}.`:`Arriva dall’Agenzia delle Entrate, in genere da dicembre ${y1}.`}</p>`;
  // 24c.50 · A3 (04 t99 R-A3-2, R-A3-4; testi di 02 T99-23…T99-27): con più redditi che nessuno ha sommato (o il lavoro domestico) la
  // dichiarazione va presentata se il risultato IRPEF (IRPEF netta − IRPEF e ritenute già trattenute, senza cuneo e integrativo, prima della
  // soglia dei 12 €) supera 10,33 €. Resta D-238: anche quando c'è da restituire integrativo o cuneo. Con un credito conviene presentarla
  // 24c.50 · A1 (04 t99 R-A1-7, 02 T99-13): più datori con il 15% oltre il tetto di 1.500 € in tutto l'anno
  if(S.sost15&&S.sost15.oltre>0)h+=`<div class="note"><b>Il 15% vale fino a 1.500 € in tutto l’anno.</b><br><span class="sm">I datori l’hanno applicato su ${eur(S.sost15.tot)}: la parte in più, ${eur(S.sost15.oltre)}, va a IRPEF nel 730.</span></div>`;
  const ri=r2(S.netta-S.irpefTratt-S.ritProgetti);
  if(S.affitto)h+=`<div class="note"><b>L’affitto va scritto nel 730.</b><br><span class="sm">Quadro B, terreni e fabbricati. Porta il contratto.</span></div>`; // 75
  else if(ri>12||S.restituisce)h+=`<div class="note"><b>Con questo risultato la dichiarazione va presentata.</b>${D7.solo?'':'<br><span class="sm">Hai avuto più redditi nell’anno e nessun datore li ha sommati: le tasse trattenute non bastano.</span>'}</div>`;
  else if(ri>10.33)h+=`<div class="note"><b>La dichiarazione va presentata, anche se con questo importo non paghi niente.</b><br><span class="sm">Sotto 12 € non si paga, ma la dichiarazione serve lo stesso.</span></div>`;
  else if(R<0)h+=`<div class="note neutra"><b>Non sei obbligato, ma ti conviene presentarla per avere il rimborso di ${eur(-R)}.</b></div>`;
  if(ri>10.33||S.restituisce||R<0)h+=`<p class="muted sm">È una stima: per presentarla puoi usare il 730 precompilato o chiedere al CAF o al commercialista.</p>`;
  if(conAdd&&!S.aliquote)h+=`<p class="muted sm">Le addizionali sui compensi non sono nella stima: scrivi la percentuale nelle addizionali qui sopra.</p>`;
  h+=window.Piva?Piva.rigaC75():''; // v26 (domanda 40, c. 75)
  h+=`<p class="muted sm"><button type="button" class="linkbtn" data-apri730>Aggiungi altre voci per il 730 ›</button></p>`;
  h+=`<p class="muted sm">È una stima con le regole generali: non comprende altri redditi${S.affitto?'':', come gli affitti che incassi e non hai aggiunto'}. Il risultato vero è quello del 730.</p></div>`;
  return h;
}
// ---------- 50 · «Per il 730 · anno» (bozza 02 §2): spese sanitarie, familiari a carico, NASpI. Solo numeri e scelte (03) ----------
const FAM_NOMI={coniuge:'Coniuge',figlio:'Figlio o figlia',genitore:'Genitore che vive con te'};
function etichetteFam(L){let f=0,g=0;const nf=L.filter(x=>x.tipo==='figlio').length,ng=L.filter(x=>x.tipo==='genitore').length; // 03 FA-2: «Figlio 1», «Figlio 2»
  return L.map(x=>x.tipo==='figlio'?(nf>1?`Figlio ${++f}`:FAM_NOMI.figlio):x.tipo==='genitore'?(ng>1?`Genitore ${++g}`:FAM_NOMI.genitore):FAM_NOMI.coniuge);}
function rigaFam(x,et){const p=[et];if(x.tipo==='figlio'&&x.nato)p.push(`nato ${x.nato.slice(5)}/${x.nato.slice(0,4)}`);p.push(x.mesi===1?'1 mese':`${x.mesi} mesi`);if(x.tipo==='figlio'&&x.quota===50)p.push('50%');return p.join(' · ');}
// 50 (02 §2): un figlio che nell'anno non dà detrazione lo dice sotto la sua riga
function famNonConta(x,y){if(x.tipo!=='figlio'||!window.StipCalc||StipCalc.mesiFiglio730(x,+y)>0)return '';
  const b=+String(x.nato||'').slice(0,4);const perche=!b?'':+y<b+21?'ha meno di 21 anni':+y>=b+30?'ha 30 anni o più':'';
  return perche?`Nel ${y} non dà detrazione: ${perche}.`:`Nel ${y} non dà detrazione.`;}
// 69: le sezioni della pagina «Per il 730» (per730.js) nate con la 50
const pill730=(attr,val,on,txt)=>`<button type="button" class="chip ${on?'on':''}" ${attr}="${val}" aria-pressed="${on}">${txt}</button>`;
function corpoSan730(y,V){const T=tasseImp(y),san=StipCalc.sanitarie730(V.sanTot);
  return `<button type="button" class="kv rigabtn" data-san730 aria-expanded="false"><span>Segnate in Soldirini · ${V.sanN===1?'1 spesa':V.sanN+' spese'}</span><b>${eur(V.sanSegnate)} ›</b></button><div id="san730Lista" hidden></div>
    <label>Altre spese sanitarie del ${y} non segnate (€)<input inputmode="decimal" id="tasSanMano" value="${esc(T.sanMano??'')}" placeholder="0,00"></label>
    <p class="muted sm" style="margin-top:2px">Per chi non segna ogni scontrino: scrivi il totale, per esempio dalla precompilata. Non contare le spese rimborsate da un’assicurazione o da un fondo sanitario.</p>
    <div class="kv"><span>Detrazione 19%<small class="muted" style="display:block;font-weight:400">su ${eur(san.base)} · franchigia 129,11 €</small></span><b style="white-space:nowrap">${eur(san.detr)}</b></div>
    ${san.rate?'<p class="warn sm">Sopra 15.493,71 € la detrazione si divide in 4 anni: chiedi al commercialista.</p>':''}
    <p class="muted sm">Conta solo con il pagamento tracciabile (carta, bancomat, bonifico), tranne farmaci, dispositivi medici e strutture pubbliche o convenzionate. Tieni scontrini e fatture.</p>`;}
function corpoFam730(y,V,X){const L=V.familiari,et=etichetteFam(L),pill=pill730;let h='';
  const inBusta=!!(X&&(X.dati.pensione||X.dati.lavori.some(l=>l.tipo!=='dom')));
  if(!L.length)h+=`<p class="muted sm">Coniuge, figli o genitori che vivono con te, con un reddito basso: danno una detrazione.</p>`;
  h+=L.map((x,i)=>{const nc=famNonConta(x,y);return `<button type="button" class="kv rigabtn" data-fam="${esc(x.id)}"><span>${esc(rigaFam(x,et[i]))}${nc?`<small class="muted" style="display:block;font-weight:400">${nc}</small>`:''}</span><b>›</b></button>`;}).join('');
  h+=`<div class="acts"><button type="button" class="btn ghost sm" data-famnuovo>+ Aggiungi un familiare</button></div>`;
  if(L.length&&inBusta){h+=`<p class="sm" style="margin:10px 0 4px;font-weight:650">Il datore di lavoro o l’INPS ti dà già le detrazioni per questi familiari?</p><div class="spcats">${[['si','Sì'],['no','No'],['nonso','Non lo so']].map(([k,t])=>pill('data-fambusta',k,V.famBusta===k,t)).join('')}</div>`;
    if(V.famBusta==='nonso')h+=`<p class="muted sm">Lo trovi nella busta paga: «detrazioni familiari a carico».</p>`;}
  return h;}
function corpoNaspi730(y){const T=tasseImp(y),N=T.naspi&&typeof T.naspi==='object'?T.naspi:null,nOn=!!(N&&N.on),pill=pill730;
  let h=`<label class="sansw" for="tasNaspi"><span class="tx">Ho preso la NASpI (o un’altra indennità di disoccupazione) nel ${y}</span><input type="checkbox" class="pvsw" role="switch" id="tasNaspi"${nOn?' checked':''}></label>`;
  if(nOn)h+=`<div class="g2"><label>Dal<input type="date" id="naDal" data-na="dal" value="${esc(N.dal||'')}" min="${y}-01-01" max="${y}-12-31"></label><label>Al<input type="date" id="naAl" data-na="al" value="${esc(N.al||'')}" min="${y}-01-01" max="${y}-12-31"></label></div>
    <label>Importo lordo dell’anno (€)<input inputmode="decimal" data-na="R" value="${esc(N.R??'')}" placeholder="0,00"></label><p class="muted sm" style="margin-top:2px">È nella CU che ti manda l’INPS, punto 1.</p>
    <label>IRPEF trattenuta dall’INPS (€, facoltativo)<input inputmode="decimal" data-na="irpef" value="${esc(N.irpef??'')}" placeholder="0,00"></label><p class="muted sm" style="margin-top:2px">Se la lasci vuota, Soldirini la stima.</p>
    <p class="sm" style="margin:10px 0 4px;font-weight:650">Hai chiesto all’INPS le detrazioni?</p><div class="spcats">${pill('data-nadetr','si',N.detr===true,'Sì')}${pill('data-nadetr','no',N.detr===false,'No')}</div>
    <label class="sansw" for="naRin"><span class="tx">Ho chiesto all’INPS di non darmi il taglio del cuneo<small>Se non te lo ricordi, lasciala spenta.</small></span><input type="checkbox" class="pvsw" role="switch" id="naRin"${N.rinuncia?' checked':''}></label>`;
  return h;}
function salva730(fn){const y=cur.slice(0,4),I=impost();I.tasse=I.tasse||{};const T=tasseImp(y);fn(T);I.tasse[y]=T;I.updatedAt=Date.now();changed();if(tab==='detr'&&window.renderPer730)renderPer730();else renderTasse();}
// foglio «Familiare a carico» (02 §2.2): niente nome né codice fiscale
let famEd=null;
function apriFam(id){const y=cur.slice(0,4),L=Array.isArray(tasseImp(y).familiari)?tasseImp(y).familiari:[];const x=id?L.find(f=>f.id===id):null;
  famEd=x?Object.assign({},x,{redditoOk:true}):{id:'',tipo:'',mesi:12,quota:50,nato:'',disabile:false,redditoOk:null};famDisegna();$('famDel').hidden=!x;$('famModal').hidden=false;document.body.classList.add('noscroll');}
function chiudiFam(){$('famModal').hidden=true;famEd=null;if([...document.querySelectorAll('.modal')].every(m=>m.hidden))document.body.classList.remove('noscroll');}
function famDisegna(){const e=famEd,y=cur.slice(0,4),pill=(a,v,on,t)=>`<button type="button" class="chip ${on?'on':''}" data-${a}="${v}" aria-pressed="${on}">${t}</button>`;
  let h=`<p class="sm" style="margin:0 0 4px;font-weight:650">Chi è</p><div class="spcats">${Object.entries(FAM_NOMI).map(([k,t])=>pill('famtipo',k,e.tipo===k,t)).join('')}</div>`;
  if(e.tipo){h+=`<p class="sm" style="margin:12px 0 4px;font-weight:650">Il suo reddito nel ${y} è sotto 2.840,51 € (4.000 € se ha fino a 24 anni)?</p><div class="spcats">${pill('famred','si',e.redditoOk===true,'Sì')}${pill('famred','no',e.redditoOk===false,'No')}</div>`;
    if(e.redditoOk===false)h+=`<p class="muted sm">Allora non è a carico per le tasse: non serve aggiungerlo.</p>`;
    if(e.redditoOk===true){
      if(e.tipo==='figlio')h+=`<label>Mese e anno di nascita<input type="month" id="famNato" value="${esc(e.nato||'')}" max="${y}-12"></label>`;
      h+=`<p class="sm" style="margin:12px 0 4px;font-weight:650">Mesi a carico nel ${y}</p><div class="stepper"><button type="button" class="btn ghost sm" data-fammesi="-1" aria-label="Un mese in meno">−</button><b id="famMesi" aria-live="polite">${e.mesi}</b><button type="button" class="btn ghost sm" data-fammesi="1" aria-label="Un mese in più">+</button></div>`;
      if(e.tipo==='figlio')h+=`<p class="sm" style="margin:12px 0 4px;font-weight:650">Detrazione divisa</p><div class="spcats">${pill('famquota','100',e.quota===100,'Tutta a me (100%)')}${pill('famquota','50',e.quota!==100,'Metà (50%)')}</div><p class="muted sm">Di solito i genitori la dividono a metà.</p>
        <label class="sansw" for="famDis"><span class="tx">Ha una disabilità riconosciuta</span><input type="checkbox" class="pvsw" role="switch" id="famDis"${e.disabile?' checked':''}></label>`;}}
  $('famBody').innerHTML=h;$('famSave').disabled=!(e.tipo&&e.redditoOk===true);$('famErr').hidden=true;}
function salvaFam(){const e=famEd;if(!e||!e.tipo||e.redditoOk!==true)return;
  if(e.tipo==='figlio'){e.nato=$('famNato')?$('famNato').value:'';e.disabile=!!($('famDis')&&$('famDis').checked);
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(e.nato)){$('famErr').textContent='Scegli il mese e l’anno di nascita.';$('famErr').hidden=false;return;}}
  const o=TC.famPulito(Object.assign({},e,{id:e.id||uid(),quota:e.tipo==='figlio'?e.quota:100}));
  salva730(T=>{const L=(Array.isArray(T.familiari)?T.familiari:[]).filter(f=>f.id!==o.id);const i=(T.familiari||[]).findIndex(f=>f.id===o.id);if(i>=0)L.splice(i,0,o);else L.push(o);T.familiari=L;});
  chiudiFam();toast('✓ Familiare salvato.');}
async function togliFam(){const e=famEd;if(!e||!e.id)return;if(!await conferma('Togliere questo familiare?','Togli','danger'))return;
  salva730(T=>{T.familiari=(T.familiari||[]).filter(f=>f.id!==e.id);});chiudiFam();toast('Familiare tolto.');}
window.dati730=dati730;

// ---------- Certificazioni Uniche ----------
async function leggiCU(file){
  if(!window.pdfjsLib){await loadScript('lib/pdf.min.js');}
  pdfjsLib.GlobalWorkerOptions.workerSrc='lib/pdf.worker.min.js';
  const pdf=await pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}) /* v23b: CVE-2024-4367 */.promise;
  const it=[];for(let n=1;n<=Math.min(pdf.numPages,10);n++){const pg=await pdf.getPage(n);const c=await pg.getTextContent();
    for(const x of c.items){const s=(x.str||'').trim();if(s)it.push({s,x:x.transform[4],y:x.transform[5],w:x.width||0,p:n});}}
  const testo=it.map(i=>i.s).join(' ');
  const isNum=s=>/^\d{1,3}(\.\d{3})*,\d{2}$/.test(s)||/^\d+,\d{2}$/.test(s);
  // numero più vicino sotto (o a destra di) un'etichetta
  const vicino=(re,filtro)=>{let best=null;
    for(const l of it.filter(i=>re.test(i.s)&&(!filtro||filtro(i)))){
      for(const v of it){if(v.p!==l.p||!isNum(v.s))continue;const dy=l.y-v.y,dx=v.x-l.x;
        const ok=(dy>=-2&&dy<40&&dx>-15&&dx<200)||(Math.abs(dy)<3&&dx>0&&dx<260);if(!ok)continue;const d=Math.abs(dy)*2+Math.abs(dx)*.5;if(!best||d<best.d)best={d,v:v.s};}
      if(best)return best.v;}
    return null;};
  const pagAut=new Set(it.filter(i=>/ammontare lordo corrisposto/i.test(i.s)).map(i=>i.p));
  const r={};
  const m=/CERTIFICAZIONE\s+UNICA\s*(20\d\d)/i.exec(testo);const m2=/periodo d.imposta\s*(20\d\d)/i.exec(testo);
  r.anno=m2?+m2[1]:m?+m[1]-1:new Date().getFullYear()-1;
  r.p4=vicino(/ammontare lordo corrisposto/i);r.p7=vicino(/altre somme non soggette/i,i=>pagAut.has(i.p));
  r.p8=vicino(/^imponibile$/i,i=>pagAut.has(i.p))||vicino(/imponibile/i,i=>pagAut.has(i.p));r.p9=vicino(/ritenute a titolo d.acconto/i,i=>pagAut.has(i.p));
  r.p1=vicino(/redditi di lavoro dipendente|lavoro dipendente e assimilati/i);r.p21=vicino(/^ritenute irpef$/i)||vicino(/ritenute irpef/i);
  const cz=/causale[^A-Z0-9]{0,20}\b([A-Z]{1,2}\d?)\b/.exec(testo);r.causale=cz?cz[1]:'';
  // denominazione del sostituto: testo dopo l'etichetta
  const den=it.find(i=>/cognome o denominazione|denominazione/i.test(i.s));
  if(den){const c=it.filter(v=>v.p===den.p&&den.y-v.y>2&&den.y-v.y<30&&Math.abs(v.x-den.x)<120&&!/[0-9]{5}/.test(v.s)).sort((a,b)=>b.y-a.y)[0];r.comm=c?.s||'';}
  r.tipo=r.p4?'autonomo':(r.p1?'dipendente':'autonomo');
  r.trovati=['p4','p7','p8','p9','p1','p21'].filter(k=>r[k]).length;
  return r;
}
let cuEd=null;
function openCU(c,daPdf){
  cuEd=c?clone(c):{id:uid(),tipo:'autonomo',anno:+cur.slice(0,4),comm:'',pids:[],p4:'',p7:'',p8:'',p9:'',p10:'',p1:'',p2:'',p21:'',p391:'',p725:'',p6:'',lid:'',causale:''};
  const x=cuEd;$('cuTitle').textContent=c&&!daPdf?'Certificazione Unica':'Nuova Certificazione Unica';
  $('cuTipo').value=x.tipo;$('cuAnno').value=x.anno;$('cuComm').value=x.comm||'';$('cuCaus').value=x.causale||'';
  // 24c.66 · M4 (04 R-CU-10): più progetti dello stesso committente; il pid vecchio vale come lista di uno
  const sel=new Set(Array.isArray(x.pids)?x.pids:x.pid?[x.pid]:[]);
  $('cuPids').innerHTML=progetti().map(p=>`<label class="check"><input type="checkbox" value="${esc(p.id)}"${sel.has(p.id)?' checked':''}> ${esc(p.nome)}</label>`).join('')||'<p class="muted sm" style="margin:0">Nessun progetto.</p>';
  for(const k of CU_PUNTI)$('cu-'+k).value=x[k]===''||x[k]==null?'':k==='p6'?String(x[k]):nf(x[k],2);
  $('cuDal').value='';$('cuAl').value='';cuLavori(x.lid);
  $('cuMsg').innerHTML=daPdf?(x.trovati?`Ho letto <b>${x.trovati}</b> importi dal PDF. <b>Controllali</b> con il documento: ogni società usa un’impaginazione diversa.`:'Non sono riuscito a leggere gli importi da questo PDF: inseriscili guardando il documento (punti 4, 7, 8, 9).'):'';
  $('cuDel').hidden=!(c&&D().cu?.[c.id]);togCU();$('cuModal').hidden=false;document.body.classList.add('noscroll');
}
const CU_PUNTI=['p4','p7','p8','p9','p10','p1','p2','p21','p391','p725','p6'];
// 24c.66 · M4 (04 R-CU-5): lavori con almeno un mese nell'anno della CU, tranne domestico e sportivi; proposta: stesso nome o l'unico
function lavoriCU(y){const L=window.lavori?window.lavori():[];const T=l=>window.StipCalc?StipCalc.tipoRapportoDi(l):'dip';
  return L.filter(l=>T(l)!=='dom'&&T(l)!=='sport'&&Array.from({length:12},(_,i)=>`${y}-${String(i+1).padStart(2,'0')}`).some(ym=>{try{return StipCalc.SP.inContratto(l,ym);}catch(e){return false;}}));}
function cuLavori(lid){const L=lavoriCU(+$('cuAnno').value||+cur.slice(0,4));const norm=v=>String(v||'').toLowerCase().replace(/\s+/g,'');
  // la proposta solo per una CU nuova: quelle già salvate non si collegano da sole (R-CU-6)
  lid=lid||'';if(!lid&&!(cuEd&&D().cu?.[cuEd.id])){const n=norm($('cuComm').value);const u=L.find(l=>n&&norm(l.nome)===n)||(L.length===1?L[0]:null);if(u)lid=u.id;}
  $('cuLid').innerHTML=L.map(l=>`<option value="${esc(l.id)}">${esc(l.nome)}</option>`).join('')+'<option value="">Nessuno di questi</option>';
  $('cuLid').value=L.some(l=>l.id===lid)?lid:'';togCU();}
function togCU(){const d=$('cuTipo').value==='dipendente';$('cuAut').hidden=d;$('cuDip').hidden=!d;$('cuPidRow').hidden=d;$('cuLidRow').hidden=!d;
  $('cuNuovo').hidden=!d||$('cuLid').value!=='';}
async function saveCU(){
  const x=cuEd;x.tipo=$('cuTipo').value;x.anno=+$('cuAnno').value||+cur.slice(0,4);x.comm=$('cuComm').value.trim();x.causale=$('cuCaus').value.trim();
  x.pids=[...$('cuPids').querySelectorAll('input:checked')].map(i=>i.value);delete x.pid;
  for(const k of CU_PUNTI)x[k]=$('cu-'+k).value.trim()===''?'':itNumParse($('cu-'+k).value);
  x.lid=x.tipo==='dipendente'?$('cuLid').value:'';
  if(x.tipo==='autonomo'&&x.p4===''){toast('Manca il punto 4 (ammontare lordo).','err');return;}
  if(x.tipo==='dipendente'&&x.p1===''&&x.p2===''){toast('Manca il reddito di lavoro dipendente (punto 1 o punto 2).','err');return;} // 24c.66 · M4: anche il punto 2
  // 24c.42 · D-188 n. 15 (domanda 51 A): CU di lavoro dipendente con un progetto sportivo dello stesso anno → si chiede una volta
  if(x.tipo!=='dipendente')delete x.sport;
  else if(x.sport==null&&Object.values(aggrega(String(x.anno)).per).some(t=>catOf(t.p)==='sportivo'&&t.lordo>0))
    x.sport=await ask('Questa CU è dei compensi sportivi che segni in Progetti?',[{t:'No, è lavoro dipendente',v:false,cls:'ghost'},{t:'Sì, sono i compensi sportivi',v:true}]);
  // 24c.66 · M4: una CU per lavoro e per anno (R-CU-5); lavoro o progetto che non è in Soldirini: si chiede di aggiungerlo (R-CU-7, R-CU-9)
  if(x.tipo==='dipendente'&&!x.sport&&x.lid){const altra=cuList(x.anno).find(c=>c.id!==x.id&&c.tipo==='dipendente'&&c.lid===x.lid);
    if(altra){if(!await conferma(`Per questo lavoro c’è già la CU del ${x.anno}. Vuoi sostituirla con questa?`,'Sostituisci'))return;D().cu[altra.id]={id:altra.id,deleted:true,updatedAt:Date.now()};}}
  // si chiede solo per una CU nuova: una CU già salvata si collega scegliendo il lavoro o i progetti nel modulo
  const nuova=!D().cu?.[x.id];
  if(nuova&&x.tipo==='dipendente'&&!x.sport&&!x.lid){
    const si=await ask('Questa CU è di un lavoro che non hai in Soldirini. Vuoi aggiungerlo?',[{t:'No, lasciala fuori',v:false,cls:'ghost'},{t:'Sì, aggiungilo',v:true}]);
    if(si){const dal=$('cuDal').value,al=$('cuAl').value;
      if(!dal||!al||al<dal){toast('Scrivi da quando a quando hai lavorato, poi tocca Salva.','err');if(window.vaiAlCampo)vaiAlCampo(!dal?'#cuDal':'#cuAl');else $(!dal?'cuDal':'cuAl').focus();return;}
      x.lid=window.nuovoLavoroDaCU({nome:x.comm||'Lavoro dalla CU',dal,al});}
}
  if(nuova&&x.tipo==='autonomo'&&!x.pids.length&&!cuAutFuori(x)){
    if(await ask('Questa CU è di un committente che non hai in Soldirini. Vuoi aggiungerlo come progetto?',[{t:'No, lasciala fuori',v:false,cls:'ghost'},{t:'Sì, aggiungilo',v:true}])){
      const p=nuovoProgetto();p.nome=x.comm||'Progetto dalla CU';p.ore.attivo=true;p.ore.categoria=String(x.causale).trim().toUpperCase()==='M'?'occasionale':'altro';
      p.rimborso.attivo=false;p.daCU=x.id;D().progetti[p.id]=p;x.pids=[p.id];logStorico('PRG',`Progetto ${p.nome} aggiunto dalla CU`);}}
  x.v66=true; // R-CU-10b: salvata con la 24c.66 (punti 8 e 10 controllati)
  delete x.trovati;x.updatedAt=Date.now();(D().cu||(D().cu={}))[x.id]=x;
  logStorico('CU',`Certificazione Unica ${x.anno} ${x.comm||(prog(x.pid)?.nome)||''} salvata`);
  closeCU();changed();render();toast('Certificazione Unica salvata');
  if(x._file&&navigator.onLine&&tokenOk()&&D().root?.id){const f=x._file;delete x._file;uploadNew({name:`CU ${x.anno} ${x.comm||'lavoro dipendente'}.pdf`,parents:[D().root.id],mimeType:'application/pdf'},f,'application/pdf').then(r=>{x.fileLink=r.webViewLink;x.updatedAt=Date.now();changed();}).catch(()=>{});}
  delete x._file;
}
async function delCU(){if(!await conferma('Elimino questa Certificazione Unica dall’app?','Elimina','danger'))return;D().cu[cuEd.id]={id:cuEd.id,deleted:true,updatedAt:Date.now()};closeCU();changed();render();}
function closeCU(){$('cuModal').hidden=true;document.body.classList.remove('noscroll');}
// 24c.66 · M4 (04 R-CU-6, R-CU-9b, R-CU-11): frasi sulla scheda della CU
function cuDipNota(c){const lv=c.lid&&window.lavori?window.lavori().find(l=>l.id===c.lid):null;const R=r2(cuN(c.p1)+cuN(c.p2));
  return `<p class="muted sm">Reddito ${eur(R)} · ritenute IRPEF ${eur(cuN(c.p21))}. ${lv?`Lavoro: ${esc(lv.nome)}. Conta nella dichiarazione dell’anno.`:'Collega questa CU al suo lavoro per usarla nella dichiarazione.'}</p>`;}
function cuAutNota(c){const f=cuAutFuori(c);return f==='p10'?'<p class="muted sm">Con le ritenute a titolo d’imposta (punto 10) questi compensi non vanno nella dichiarazione: la CU resta fuori dal conto.</p>'
  :f==='A'?'<p class="muted sm">Causale A: è un reddito della partita IVA, quindi la CU resta fuori da questo conto.</p>'
  :cuPids(c).length&&!c.v66?'<p class="muted sm">Questa CU non è ancora usata nella dichiarazione: controlla i numeri e salvala di nuovo.</p>'
  :cuPids(c).length&&!f?'<p class="muted sm">Conta nella dichiarazione dell’anno al posto delle cifre segnate qui.</p>':'';}
// 24c.66 · M4: i progetti collegati alla CU sommati (uno o più, R-CU-10)
function perCU(c){const P=aggrega(String(c.anno)).per;const T=cuPids(c).map(id=>P[id]).filter(Boolean);if(!T.length)return null;
  return T.length===1?T[0]:{p:T[0].p,lordo:r2(T.reduce((a,t)=>a+t.lordo,0)),rimb:r2(T.reduce((a,t)=>a+t.rimb,0)),rit:r2(T.reduce((a,t)=>a+t.rit,0))};}
function confrontoCU(c){
  const t=perCU(c);if(!t)return '<p class="muted sm">Collega la CU a un progetto per confrontarla.</p>';
  const ok=(a,b)=>Math.abs((+a||0)-(+b||0))<1;
  // 24c.42 · D-188 n. 15 (domanda 50 A, 02 t41 §3): st 'sp' = differenza spiegata dai rimborsi (grigio, «spiegato»); 'wa' = rimborsi non scritti nella CU (arancio)
  const r=(lab,app,cu,nota,st)=>`<div class="cmp ${cu===''?'':st||(ok(app,cu)?'ok':'ko')}"><span>${lab}</span><b>${eur(app)}</b><b>${cu===''?'—':eur(cu)}</b><em>${cu===''?'':st==='sp'?'spiegato':ok(app,cu)?'✓':`${(+cu||0)>app?'+':'−'}${eur(Math.abs((+cu||0)-app))}`}</em></div>${nota?`<p class="${st==='wa'?'wa':'muted'} sm cmpn">${nota}</p>`:''}`;
  const sportivo=catOf(t.p)==='sportivo';
  let note4='';if(!ok(t.lordo,c.p4)&&ok(r2(t.lordo+t.rimb),c.p4))note4='Il punto 4 comprende anche i rimborsi spese: quindi torna.';
  const p7=sportivo?Math.min(t.lordo,soglia('sport15'))+t.rimb:t.rimb;const p7wa=t.rimb>0&&c.p7!==''&&!ok(p7,c.p7)&&ok(p7-t.rimb,c.p7);
  let h=`<div class="cmp head"><span></span><b>Soldirini</b><b>CU</b><em></em></div>`+
    r('Compensi lordi (punto 4)',t.lordo,c.p4,note4,note4?'sp':'')+
    r('Somme non soggette (punto 7)',p7,c.p7,p7wa?'Alcuni committenti non scrivono i rimborsi nella CU. Se hai dubbi, chiedi al committente o al commercialista.':sportivo?'Per i compensi sportivi di solito la parte esente e i rimborsi.':'Di solito i rimborsi spese.',p7wa?'wa':'')+
    r('Imponibile (punto 8)',sportivo?Math.max(0,t.lordo-soglia('sport15')):t.lordo,c.p8)+
    r('Ritenute d’acconto (punto 9)',t.rit,c.p9);
  const bad=[['p4',t.lordo],['p9',t.rit]].some(([k,v])=>c[k]!==''&&!ok(v,c[k]))&&!note4;
  h+=bad?`<div class="note">I numeri non tornano. Controlla l’elenco qui sotto: forse un mese è stato pagato in un altro anno (cambia la data in “Entrati”), manca un’attività o la percentuale è diversa.</div>`:'';
  // B2 (04, ok di Ste 17/12): dalla 24c.66 la CU salva pids, non pid: l'elenco segue tutti i progetti collegati
  const ids=new Set(cuPids(c)),L=elencoPagamenti(String(c.anno)).filter(i=>ids.has(i.pid));
  h+=`<details class="extra"><summary>Pagamenti ${c.anno} ${ids.size>1?'dei progetti collegati':'di '+esc(t.p.nome)} (${L.length})</summary>${L.map(i=>`<div class="due" style="--c:${colOk((prog(i.pid)||t.p).colore)}"><span class="bar"></span><span class="tx"><b>${i.tp==='o'?'Compensi':'Rimborso'} ${esc(monthName(i.ym))}</b><small>${quandoPagApp(i)}</small></span><b class="amt">${eur(i.tp==='o'?i.lordo:i.rimb)}</b><button class="btn ghost sm" data-unpag="${esc(i.pid+"|"+i.ym+"|"+i.tp)}">Data</button></div>`).join('')}</details>`;
  return h;
}

// ---------- scheda Tasse ----------
function renderTasse(){
  const y=cur.slice(0,4);$('tasTitle').textContent='Tasse '+y;
  const S=stimaTasse(y);let h='';
  // 33 (restyling R2 §2.6, S8-S9 con i testi di 02): riquadro scuro con il risultato; la scheda di sempre diventa «Come è calcolato», chiusa
  const pct=TC.percCompensi(S,S._X,S._dip,S._inps); // sotto l'1% la frase non dice niente: non c'è (vedi sotto)
  // 67 (punto 1, scelta D1 di Ste del 22/12): il numero grande è il totale unico da mettere da parte (saldo, forfettario, acconti);
  // sotto quanto è per quest'anno e quanto di acconti; la quota INPS occasionale è già trattenuta dal committente e non si somma
  const DP=S.daParte,anno1=+y+1,vSolo=vendSolo(y,S),tit=DP.tot>0||vSolo?'Da mettere da parte':DP.rimborso>0?'Probabile rimborso':'In pari'; // 81: solo provvigioni
  const dett=[];if(vSolo)dett.push(VEND_T.gia);if(DP.tot>0&&DP.acconti>0&&DP.anno>=0)dett.push(`di cui per il ${y}: <b>${eur(DP.anno)}</b> · acconti per il ${anno1}: <b>${eur(DP.acconti)}</b>`);
  if(DP.anno<0&&DP.acconti>0)dett.push(`rimborso del ${y}: <b>${eur(-DP.anno)}</b> · acconti per il ${anno1}: <b>${eur(DP.acconti)}</b>`); // 04 §1: il rimborso si toglie dal totale
  if(DP.tot>0&&DP.ord&&DP.piva>0)dett.push(`comprende la partita IVA: <b>${eur(DP.ordIva)}</b> di IVA e <b>${eur(DP.ordAltro)}</b> di IRPEF, addizionali e contributi`); // 78 (O4)
  else if(DP.tot>0&&DP.piva>0)dett.push(`comprende la partita IVA: <b>${eur(DP.piva)}</b> di imposta e contributi${DP.versati>0?` (tolti ${eur(DP.versati)} già pagati)`:''}`);
  const accIrp=S.accontoNovembre>0?`<small class="det" id="tasAcc">Acconti IRPEF per il ${anno1}: ${S.accontoLuglio>0?`<b>${eur(S.accontoLuglio)}</b> a luglio e `:''}<b>${eur(S.accontoNovembre)}</b> a novembre</small>`:'';
  h+=`<div class="tasBox" id="tasBox"${DP.ord?' data-ord=""':''}><small class="tit">${tit}</small><b>${eur(DP.tot>0?DP.tot:DP.rimborso)}</b>${pct>=1?`<small class="det">Cioè circa il <b>${pct}%</b> di ogni compenso netto</small>`:''}${dett.map((t,i)=>`<small class="det" id="tasDi${i}">${t}</small>`).join('')}${accIrp}${S.accCedNovembre>0?`<small class="det" id="tasAccCed">Acconti cedolare per il ${anno1}: ${S.accCedLuglio>0?`<b>${eur(S.accCedLuglio)}</b> a luglio e `:''}<b>${eur(S.accCedNovembre)}</b> a novembre</small>`:''}${S.ded>0?`<small class="det" id="tasOcc">Quota INPS delle prestazioni occasionali: <b>${eur(S.ded)}</b>, già trattenuta dal committente. Non devi metterla da parte.</small>`:''}</div>`;
  h+=vendCard(y); // 81 (02 §6)
  if(S.unicoOrd)h+=`<div class="card" data-sum="" data-fid="stima"><h3>Come è calcolato</h3>
    <p class="sm" id="tasUnico">Partita IVA e ${esc(Piva.unicoAltro(S.O.unico))} insieme: l’IRPEF si calcola una volta sola su tutti i tuoi redditi, come nella dichiarazione dei redditi. Il saldo si paga il 30 giugno, con quello della Partita IVA.</p>
    ${S.daParte.tot>0&&S.mesiRest?`<div class="kv"><span>Al mese, da qui a dicembre</span><b>${eur(r2(S.daParte.tot/S.mesiRest))}</b></div>`:''}
    <div class="g2" style="margin-top:8px"><label>Addizionali %<input inputmode="decimal" id="tasAdd" value="${esc(String(S.T.add).replace('.',','))}"></label>${S.O?`<label>di cui comunale %<input inputmode="decimal" id="tasAddCom" placeholder="0,8" value="${typeof S.T.addCom==='number'?String(S.T.addCom).replace('.',','):''}" aria-describedby="tasAddComN"></label>`:''}</div>${S.O?'<p class="muted sm" id="tasAddComN">Se lo lasci vuoto conta lo 0,8%. Serve per l’acconto della comunale che paghi a giugno con la Partita IVA. Alcuni Comuni non la fanno pagare sotto una certa soglia di reddito: controlla sul sito del tuo Comune.</p>':''}</div>`; // 79 (02, testo a); 80 · M2 (02): «di cui comunale %»
  else h+=`<div class="card" data-sum="" data-fid="stima"><h3>Come è calcolato</h3>
    ${S.daParte.tot>0&&S.mesiRest?`<div class="kv"><span>Al mese, da qui a dicembre</span><b>${eur(r2(S.daParte.tot/S.mesiRest))}</b></div>`:''}
    <div class="kv"><span>Prestazioni occasionali</span><b>${eur(S.by.occasionale)}</b></div>
    ${S.by.sportivo?`<div class="kv"><span>Compensi sportivi (esenti fino a ${eur(soglia('sport15'))})</span><b>${eur(S.by.sportivo)}</b></div>`:''}
    ${S.by.altro?`<div class="kv"><span>Altri compensi</span><b>${eur(S.by.altro)}</b></div>`:''}
    <div class="kv"><span>Reddito tassabile da Soldirini</span><b>${eur(S.imp)}</b></div>
    ${S.ded>0?`<div class="kv"><span class="muted">Tua quota INPS delle prestazioni occasionali, tolta dal reddito</span><b style="font-weight:500">− ${eur(S.ded)}</b></div>`:''}
    ${S.detr?`<div class="kv"><span>IRPEF sul reddito</span><b>${eur(S.irpL)}</b></div><div class="kv"><span>Detrazione di base (senza lavoro né pensione)</span><b>− ${eur(S.detr)}</b></div>`:''}
    <div class="kv"><span>IRPEF in più stimata${S.daApp?' (sopra lavoro e pensione)':S.altri?' (sopra il lavoro dipendente)':''}</span><b>${eur(S.irp)}</b></div>
    <div class="kv"><span>Addizionali regionale e comunale (${nf(+String(S.T.add).replace(',','.'))}%)</span><b>${eur(S.add)}</b></div>
    <p class="muted sm">Le addizionali sono stimate con una sola percentuale: molte Regioni e Comuni hanno scaglioni ed esenzioni, e con più datori il 730 le ricalcola sul totale. La cifra può cambiare di qualche decina di euro.</p>
    <div class="kv"><span>Ritenute già trattenute</span><b>− ${eur(S.rit)}</b></div>
    ${S.conguaglio?`<div class="kv" id="tasCong"><span>Conguaglio stimato di lavoro e pensione<small class="muted" style="display:block;font-weight:400">come nella dichiarazione qui sotto</small></span><b>${S.conguaglio>0?'+ ':'− '}${eur(Math.abs(S.conguaglio))}</b></div>`:''}
    ${S.affitto?`<div class="kv" id="tasAff"><span>Tasse sull’affitto<small class="muted" style="display:block;font-weight:400">quello che l’affitto cambia nella dichiarazione</small></span><b>${S.affitto>0?'+ ':'− '}${eur(Math.abs(S.affitto))}</b></div>`:''}
    ${S.voci730?`<div class="kv" id="tasVoci"><span>Voci del 730<small class="muted" style="display:block;font-weight:400">familiari, spese da detrarre, bonus casa, colf e badante, mantenimento, fondo pensione, NASpI</small></span><b>${S.voci730>0?'+ ':'− '}${eur(Math.abs(S.voci730))}</b></div>`:''}
    <div class="kv big"><span>${S.saldo>=0?'Probabile da pagare':'Probabile rimborso'}</span><b>${eur(Math.abs(S.saldo))}</b></div>
    ${S.ded>0?`<div class="kv"><span>Contributi INPS, tua quota oltre la franchigia di ${eur(soglia('occ5')).replace(/ €$/,'\u00a0€')}: già trattenuta dal committente, non è nel totale</span><b style="font-weight:400">${eur(S.ded)}</b></div>`:''}
    ${S.daApp?`<div class="kv"><span>Redditi di lavoro e pensione presi da Soldirini</span><b>${eur(S.altri)}</b></div>`:''}
    <div class="g2" style="margin-top:8px">${S.daApp?'':`<label>Lavoro o pensione che non segni in Soldirini, ${y} (€)<input inputmode="decimal" id="tasAltri" value="${S.daCU?nf(S.altri,2):esc(S.T.altri)}" ${S.daCU?'disabled':''} placeholder="es. 18000"></label>`}
      <label>Addizionali %<input inputmode="decimal" id="tasAdd" value="${esc(String(S.T.add).replace('.',','))}"></label>${S.O?`<label>di cui comunale %<input inputmode="decimal" id="tasAddCom" placeholder="0,8" value="${typeof S.T.addCom==='number'?String(S.T.addCom).replace('.',','):''}" aria-describedby="tasAddComN"></label>`:''}</div>${S.O?'<p class="muted sm" id="tasAddComN">Se lo lasci vuoto conta lo 0,8%. Serve per l’acconto della comunale che paghi a giugno con la Partita IVA. Alcuni Comuni non la fanno pagare sotto una certa soglia di reddito: controlla sul sito del tuo Comune.</p>':''}
    <p class="muted sm">${S.daApp?'La stima usa i lavori e la pensione che hai segnato in Soldirini, gli stessi della dichiarazione qui sotto.':S.daCU?'Altri redditi presi dalle tue CU di lavoro dipendente.':'Se hai un lavoro o una pensione che non segni in Soldirini, scrivi qui il reddito dell’anno (o carica la CU), così la stima usa lo scaglione giusto.'}</p>
    ${S.by.sportivo>soglia('sport5')?`<div class="note">Compensi sportivi oltre ${eur(soglia('sport5'))}: sulla parte oltre scattano i contributi INPS. Non sono in questa stima.</div>`:''}
    ${window.Piva?Piva.rigaC75():''}
    <p class="muted sm">${S.unico&&(S.voci730||S.conguaglio||S.affitto||!S.daApp)?'È il risultato della dichiarazione qui sotto, con le voci che hai scritto. Cambia con le spese che segnerai più avanti. Verifica con il commercialista.'
      :S.daApp?'Calcolata come la dichiarazione qui sotto: comprende le detrazioni di lavoro e di pensione, che si riducono quando il reddito sale. Non comprende familiari a carico, spese da detrarre e contributi: verifica con il commercialista.'
      :`Calcolata con gli scaglioni IRPEF ${+y>=2026?'2026 (23%, 33%, 43%)':'2025 (23%, 35%, 43%)'}. Se non hai lavoro né pensione, toglie la detrazione di base dei compensi. Non comprende familiari a carico, spese da detrarre e contributi: verifica con il commercialista.`}</p></div>`; // 24c.56: testi T56-1…T56-7 di 02
  h+=S.unicoOrd?'':card730(y); // 79: con il conto unico della Partita IVA niente 730 // 24c.40: solo con più di un reddito (decisione I: solo qui, fuori dai totali dei mesi)
  h+=window.riga730?riga730(y):''; // 50, 69: sempre, subito dopo la dichiarazione (02 §2); apre la pagina «Per il 730» (per730.js)
  const cus=cuList(y);const aut=cus.filter(c=>c.tipo==='autonomo');
  const esiti=aut.map(c=>{const t=perCU(c);return t&&(Math.abs(t.lordo-(+c.p4||0))<1||Math.abs(t.lordo+t.rimb-(+c.p4||0))<1)&&Math.abs(t.rit-(+c.p9||0))<1;});
  // 67 (punto 8): il conto è sulle CU ATTESE (committenti con compensi pagati nell'anno), non solo su quelle caricate
  const CA=PC().cuAttese(ctxProg(),y,cus,cuPids),manca=CA.attese.filter(c=>!c.ha),scad=today()>CA.entro,dataIt=CA.entro.split('-').reverse().join('/');
  const sumCU=CA.m?`CU arrivate: ${CA.n} su ${CA.m}${manca.length&&scad?' · ne manca '+(manca.length===1?'una':manca.length):''}`:cus.length?`${cus.length} CU${aut.length?` · ${esiti.filter(Boolean).length}/${aut.length} ok`:''}`:'Nessuna';
  const righeAttese=manca.map(c=>`<p class="muted sm cuattesa${scad?' manca':''}" data-cuattesa="${esc(c.pid)}">${scad?`⚠ Manca la CU di <b>${esc(c.nome)}</b>: chiedila.`:`CU di <b>${esc(c.nome)}</b>: attesa entro il ${dataIt}.`}</p>`).join('');
  h+=`<div class="card" data-fid="cu" data-sum="${esc(sumCU)}"><h3>Certificazioni Uniche</h3>${righeAttese}
    <p class="muted sm" style="margin-top:0">Carica il PDF di ogni CU che ricevi: leggo gli importi e li confronto con i pagamenti segnati qui. Le CU del lavoro dipendente servono solo per la stima delle tasse.</p>
    <div class="acts"><label class="btn filebtn">Carica CU (PDF)<input type="file" id="cuFile" accept="application/pdf" hidden></label><button class="btn ghost" id="cuMan">Inserisci a mano</button></div>
    ${cus.map(c=>{const P=cuPids(c).map(prog),p=P.length?{nome:P.map(x=>x.nome).join(', ')}:null;return `<div class="cuitem"><div class="cuh"><b>${esc(c.comm||p?.nome||'CU')}</b><span class="muted sm">${c.tipo==='dipendente'?(c.sport?'compensi sportivi':'lavoro dipendente'):'lavoro autonomo'}${c.causale?' · causale '+esc(c.causale):''}${p?' · '+esc(p.nome):''}</span><button class="btn ghost sm" data-cuedit="${esc(c.id)}">Modifica</button>${c.fileLink?`<a class="btn ghost sm" href="${esc(c.fileLink)}" target="_blank" rel="noopener">PDF ↗</a>`:''}</div>
      ${c.tipo==='dipendente'&&c.sport?`<p class="muted sm">Compensi sportivi ${eur(c.p1)}: sono già contati in Progetti, quindi Soldirini non li somma una seconda volta. <button class="btn ghost sm" data-cusport="${esc(c.id)}">Cambia: non sono compensi sportivi</button></p>`:c.tipo==='dipendente'?cuDipNota(c):cuAutNota(c)+confrontoCU(c)}</div>`;}).join('')||'<p class="muted sm">Nessuna CU per il '+y+'.</p>'}</div>`;
  $('tasList').innerHTML=h;foldify($('tasList'),'tas');
}

// ---------- cestino e storico ----------
function logStorico(a,d){const L=D().storico||(D().storico=[]);L.push({id:uid(),t:Date.now(),a,d});if(L.length>400)L.splice(0,L.length-400);}
const GG30=30*864e5;
function cestino(){const now=Date.now();
  const ev=Object.values(D().eventi).filter(e=>e.deleted&&e.deletedAt&&now-e.deletedAt<GG30&&e.tipo);
  const pr=Object.values(D().progetti).filter(p=>p.deleted&&p.deletedAt&&now-p.deletedAt<GG30);
  // 24c.53 (Ste, 09/12): anche spese, entrate extra e uscite fisse eliminate a mano (con deletedAt; «Elimina i dati di un mese» non lo mette)
  const vi=o=>Object.values(o||{}).filter(x=>x&&typeof x==='object'&&x.deleted&&x.deletedAt&&now-x.deletedAt<GG30);
  const altre=[...vi(D().spesePers).map(x=>({k:'s',x})),...vi(D().entrateExtra).filter(x=>x.data).map(x=>({k:'x',x})),...vi(D().fissi).map(x=>({k:'f',x})),
    // 24c.57 (A2): anche i lavori, con i turni e le buste tolti insieme (stesso deletedAt)
    ...vi(D().lavori).filter(x=>x.id&&x.nome).map(x=>({k:'lav',x}))];
  return {ev:ev.sort((a,b)=>b.deletedAt-a.deletedAt),pr,altre:altre.sort((a,b)=>b.x.deletedAt-a.x.deletedAt)};}
const RACC={s:'spesePers',x:'entrateExtra',f:'fissi'};
// 24c.57: turni e buste tolti insieme al lavoro lid (stesso deletedAt t)
const conLavoro=(lid,t)=>{const f=col=>Object.values(D()[col]||{}).filter(o=>o&&typeof o==='object'&&o.lid===lid&&o.deleted&&o.deletedAt===t&&(col!=='turni'||'tipo' in o)); // un turno già ridotto a segno non torna
  return {tu:f('turni'),bu:f('buste')};};
function voceCestino({k,x}){const imp=eur(leggiNumero(x.importo)??0);
  if(k==='lav'){const L=conLavoro(x.id,x.deletedAt),nt=L.tu.length,nb=L.bu.length;
    return {t:`💼 ${x.nome}`,s:`lavoro · ${nt===1?'1 turno':nt+' turni'} e ${nb===1?'1 busta':nb+' buste'}`};}
  if(k==='s'){const c=window.catSpesa?catSpesa(x.cat,x):['','•','Spesa'];return {t:`${c[1]} ${c[2]} · ${imp}`,s:`spesa del ${dIt(x.data)}`};}
  if(k==='x'){const t=window.EntrateExtra?EntrateExtra.tipoDi(x.tipo):['','•','Entrata extra'];return {t:`${t[1]} ${t[2]} · +${imp}`,s:`entrata extra del ${dIt(x.data)}`};}
  return {t:`💳 ${x.nome||'Uscita fissa'} · ${imp}`,s:'uscita fissa'};}
function svuotaVecchi(){const now=Date.now();for(const [id,e] of Object.entries(D().eventi))if(e.deleted&&e.deletedAt&&now-e.deletedAt>=GG30&&e.tipo)D().eventi[id]=Object.assign({id,pid:e.pid,data:e.data,deleted:true,deletedAt:e.deletedAt,updatedAt:e.updatedAt},
    // 24c.33: per il programma settimanale restano solo gli id (serie, riga, tolta dal programma): un giorno tolto a mano non torna
    e.progRiga&&e.serie?{serie:e.serie,progRiga:e.progRiga}:{},e.progRiga&&e.progVia?{progVia:true}:{});
  // 24c.53: un'entrata extra eliminata da più di 30 giorni torna a essere solo il segno, come prima (D-164)
  for(const [id,x] of Object.entries(D().entrateExtra||{}))if(x&&x.deleted&&x.deletedAt&&now-x.deletedAt>=GG30&&x.data)D().entrateExtra[id]={id,deleted:true,deletedAt:x.deletedAt,updatedAt:x.updatedAt};
  // 24c.57 (A3): anche spese, uscite fisse, lavori, turni, buste e progetti, dopo 30 giorni nel cestino, restano solo il segno
  // (id, giorno o mese, collegamento): senza importi, nomi né note. Un lavoro o un progetto che qualcosa di vivo usa ancora
  // (turni, buste, attività o CU arrivati da un altro dispositivo) resta intero. Le voci eliminate prima della 24c.57, che non
  // hanno deletedAt, non vanno nel cestino: prendono «pulisci» (fra 30 giorni) la prima volta, poi diventano il segno.
  const vivi=(col,f)=>Object.values(D()[col]||{}).some(o=>o&&typeof o==='object'&&!o.deleted&&f(o));
  const SEGNO={spesePers:(k,x)=>({id:x.id||k,data:x.data}),fissi:(k,x)=>({id:x.id||k}),entrateExtra:(k,x)=>({id:x.id||k}),
    lavori:(k,x)=>vivi('turni',o=>o.lid===k)||vivi('buste',o=>o.lid===k)?null:{id:x.id||k},
    turni:(k,x)=>({id:x.id||k,lid:x.lid,data:x.data}),buste:(k,x)=>({lid:x.lid,mese:x.mese}),
    progetti:(k,x)=>vivi('eventi',o=>o.pid===k)||vivi('cu',o=>o.pid===k)?null:{id:x.id||k},
    // P.IVA (03 C-P1): fattura e pro-forma tengono solo l'anno (letta così è «guasta» ed eliminata: non conta in numeri e totali);
    // le altre fatture hanno la loro copia dei dati del cliente, quindi il segno del cliente non cambia nessuna fattura viva
    fatture:(k,x)=>({id:x.id||k,anno:x.anno}),clienti:(k,x)=>({id:x.id||k})};
  const resta=['deleted','deletedAt','updatedAt','pulisci'];let cambiato=false;
  for(const [col,fa] of Object.entries(SEGNO)){const C=D()[col];if(!C||typeof C!=='object')continue;
    for(const [k,x] of Object.entries(C)){if(!x||typeof x!=='object'||!x.deleted)continue;
      if(col==='entrateExtra'&&x.deletedAt)continue; // già fatto sopra (24c.53)
      const scad=x.deletedAt?x.deletedAt+GG30:x.pulisci;
      if(!scad){const g=fa(k,x);if(g&&Object.keys(x).some(c=>!(c in g)&&!resta.includes(c))){x.pulisci=now+GG30;cambiato=true;}continue;}
      if(now<scad)continue;const g=fa(k,x);if(!g)continue;
      if(Object.keys(x).some(c=>!(c in g)&&!resta.includes(c))){C[k]=Object.assign(g,{deleted:true},x.deletedAt?{deletedAt:x.deletedAt}:{},{updatedAt:x.updatedAt});cambiato=true;}}}
  if(cambiato)persist();}
function ripristina(id,kind){const now=Date.now();
  if(kind==='p'){const p=D().progetti[id];const t=p.deletedAt;delete p.deleted;delete p.deletedAt;p.updatedAt=now;
    for(const e of Object.values(D().eventi))if(e.pid===id&&e.deleted&&e.deletedAt===t&&e.tipo){delete e.deleted;delete e.deletedAt;e.updatedAt=now;markExport(exportKeysOf(e));}
    logStorico('Ripristino',`Progetto “${p.nome}” ripristinato`);}
  else if(kind==='lav'){const l=D().lavori?.[id];if(!l||!l.deleted)return;const t=l.deletedAt,L=conLavoro(id,t);
    for(const o of [l,...L.tu,...L.bu]){delete o.deleted;delete o.deletedAt;o.updatedAt=now;}
    logStorico('Ripristino',`Lavoro “${l.nome}” ripristinato con ${L.tu.length} turni e ${L.bu.length} buste`);}
  else if(RACC[kind]){const x=D()[RACC[kind]]?.[id];if(!x)return;const lab=voceCestino({k:kind,x});delete x.deleted;delete x.deletedAt;x.updatedAt=now;logStorico('Ripristino',`${lab.t} (${lab.s}) ripristinata`);}
  else{const e=D().eventi[id];delete e.deleted;delete e.deletedAt;e.updatedAt=now;markExport(exportKeysOf(e));logStorico('Ripristino',`${etichetta(e)} del ${dIt(e.data)} ripristinata`);}
  changed();render();toast('Ripristinato');}
function renderCestino(){
  const {ev,pr,altre}=cestino();const box=$('cestBox');if(!box)return;
  box.innerHTML=(pr.map(p=>`<div class="due" style="--c:${colOk(p.colore)}"><span class="bar"></span><span class="tx"><b>Progetto ${esc(p.nome)}</b><small>eliminato il ${new Date(p.deletedAt).toLocaleDateString('it-IT')}</small></span><button class="btn ghost sm" data-rip="${esc(p.id)}" data-k="p">Ripristina</button></div>`).join('')+
    ev.filter(e=>!pr.some(p=>p.id===e.pid&&p.deletedAt===e.deletedAt)).slice(0,60).map(e=>{const p=prog(e.pid);return `<div class="due" style="--c:${colOk(p?.colore||'#888')}"><span class="bar"></span><span class="tx"><b>${esc(etichetta(e))}</b><small>${dIt(e.data)} · ${esc(p?.nome||'')} · eliminata il ${new Date(e.deletedAt).toLocaleDateString('it-IT')}</small></span><button class="btn ghost sm" data-rip="${esc(e.id)}" data-k="e">Ripristina</button></div>`;}).join('')+
    altre.slice(0,60).map(a=>{const v=voceCestino(a);return `<div class="due" style="--c:#888"><span class="bar"></span><span class="tx"><b>${esc(v.t)}</b><small>${esc(v.s)} · ${a.k==='lav'?'eliminato':'eliminata'} il ${new Date(a.x.deletedAt).toLocaleDateString('it-IT')}</small></span><button class="btn ghost sm" data-rip="${esc(a.x.id)}" data-k="${a.k}">Ripristina</button></div>`;}).join(''))||'<p class="muted sm">Il cestino è vuoto.</p>';
  const L=(D().storico||[]).slice(-120).reverse();
  $('storBox').innerHTML=L.map(x=>`<div class="stor"><span class="muted sm">${new Date(x.t).toLocaleString('it-IT',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</span><span><b>${esc(x.a)}</b> · ${esc(x.d)}</span></div>`).join('')||'<p class="muted sm">Ancora nessuna modifica registrata.</p>';
}
// registro le azioni principali
const _saveEv5=saveEv;saveEv=async function(){const nuovo=!md.id;const e=readEv();const n=md.dates.length;const lab=`${etichetta(e)} · ${prog(e.pid)?.nome||''}`;const d0=md.dates[0]||$('evDate').value;
  await _saveEv5();if($('evModal').hidden){logStorico(nuovo?'Aggiunta':'Modifica',`${lab} · ${dIt(d0)}${nuovo&&n>1?` e altri ${n-1} giorni`:''}`);persist();}};
const _delEv5=delEv;delEv=async function(){const id=md?.id;const e=id&&D().eventi[id];const lab=e?`${etichetta(e)} · ${dIt(e.data)}`:'';await _delEv5();if(id&&D().eventi[id]?.deleted){logStorico('Eliminata',lab+' (nel cestino per 30 giorni)');persist();}};
const _setPag5=setPagato;setPagato=function(key,on,data){const [pid,ym,t]=key.split('|');logStorico('Pagamento',`${prog(pid)?.nome||''} ${t==='r'?'rimborso':'compensi'} ${monthName(ym)}: ${on?'pagato il '+dIt(data||today()):'non pagato'}`);return _setPag5(key,on,data);};
const _saveProj5=saveProj;saveProj=function(){const nuovo=pe.isNew;const nome=$('pjNome').value.trim();_saveProj5();if($('pjModal').hidden){logStorico(nuovo?'Nuovo progetto':'Progetto',`${nome}${nuovo?' creato':' modificato'}`);persist();}};
const _delProj5=delProj;delProj=async function(){const p=pe.p;await _delProj5();if(D().progetti[p.id]?.deleted){logStorico('Progetto eliminato',`${p.nome} (nel cestino per 30 giorni)`);persist();}};

// ---------- blocco con PIN o impronta (solo su questo dispositivo) ----------
const LOCKK='soldirini-lock';
const lockCfg=()=>{try{return JSON.parse(localStorage.getItem(LOCKK)||'null');}catch(e){return null;}};
const b64u=b=>btoa(String.fromCharCode(...new Uint8Array(b)));const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function hashPin(pin,salt){const d=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(salt+':'+pin));return b64u(d);}
// 84 (controllo esterno P1, 03): PIN salvato con PBKDF2-SHA-256 (310.000 giri, sale di 16 byte) invece di un solo SHA-256; il PIN salvato
// prima (senza v) si controlla ancora col vecchio modo e, al primo PIN giusto, si salva di nuovo col modo nuovo. Dopo 5 PIN sbagliati di
// fila un'attesa che raddoppia (30 s, 60 s… fino a 15 minuti); il conto resta anche ricaricando la pagina.
// 85 (03 e 02, 30/12): cosa succede se dimentichi il PIN, una frase corta per modo (sotto il riquadro della finestra del PIN)
const PIN_DIM={locale:'Se lo dimentichi, dovrai cancellare i dati di questo telefono e riprenderli da una copia: fanne una ogni tanto.',
  drive:'Se lo dimentichi, cancelli i dati di questo dispositivo e rientrando con Google tornano da Drive.'};
const PIN_GIRI=310000,ERRK='soldirini-lock-errori';
async function pbkdfPin(pin,salt,giri){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveBits']);
  return b64u(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:unb64(salt),iterations:giri},k,256));}
async function nuovoPin(pin,bio){const salt=b64u(crypto.getRandomValues(new Uint8Array(16)));return {v:2,giri:PIN_GIRI,salt,hash:await pbkdfPin(pin,salt,PIN_GIRI),bio:bio||null};}
async function pinGiusto(pin,c){if(!c)return false;if(c.v===2)return await pbkdfPin(pin,c.salt,c.giri||PIN_GIRI)===c.hash;
  if(await hashPin(pin,c.salt)!==c.hash)return false;try{localStorage.setItem(LOCKK,JSON.stringify(await nuovoPin(pin,c.bio)));}catch(e){}return true;}
const pinErrori=()=>{try{const o=JSON.parse(localStorage.getItem(ERRK)||'null');return o&&Number.isFinite(o.n)?o:{n:0,fino:0};}catch(e){return {n:0,fino:0};}};
// 85 (02): sotto i 60 secondi in secondi, da 60 in su in minuti («1 minuto»)
const pinAttesaTesto=ms=>{const sec=Math.ceil(ms/1000);if(sec<60)return `Troppi PIN sbagliati: riprova tra ${sec} secondi.`;const m=Math.ceil(sec/60);return `Troppi PIN sbagliati: riprova tra ${m} ${m===1?'minuto':'minuti'}.`;};
const pinAttesa=n=>n<5?0:Math.min(30000*2**(n-5),900000);
let bloccato=false,nascostoDa=0;
function blocca(){const c=lockCfg();if(!c)return;bloccato=true;$('lock').hidden=false;$('lockPin').value='';$('lockBio').hidden=!c.bio;$('lockErr').textContent='';document.body.classList.add('noscroll');}
function sblocca(){bloccato=false;$('lock').hidden=true;document.body.classList.remove('noscroll');}
async function provaPin(){const c=lockCfg();if(!c)return sblocca();const E=pinErrori(),ora=Date.now();
  if(E.fino>ora){$('lockErr').textContent=pinAttesaTesto(E.fino-ora);$('lockPin').value='';return;}
  if(await pinGiusto($('lockPin').value.trim(),c)){try{localStorage.removeItem(ERRK);}catch(e){}sblocca();return;}
  const n=E.n+1,w=pinAttesa(n);try{localStorage.setItem(ERRK,JSON.stringify({n,fino:w?Date.now()+w:0}));}catch(e){}
  $('lockErr').textContent=w?pinAttesaTesto(w):'PIN sbagliato.';$('lockPin').value='';}
async function provaBio(){const c=lockCfg();if(!c?.bio)return;try{await navigator.credentials.get({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),allowCredentials:[{type:'public-key',id:unb64(c.bio)}],userVerification:'required',timeout:60000}});sblocca();}catch(e){$('lockErr').textContent='Impronta non riconosciuta: usa il PIN.';}}
async function impostaPin(){
  const v=await ask(`Scegli un PIN di 4–8 cifre. Soldirini lo chiede quando la apri su questo dispositivo.<div class="cpwarn" style="margin:10px 0 0"><b>Cosa protegge</b> Chi prende il telefono non può aprire Soldirini.<br><b>Cosa non protegge</b> I dati non sono cifrati: chi sa usare il navigatore di questo telefono può leggerli. Per i dati delicati, salva le copie con la password.</div><p class="muted sm" id="pinDim" style="margin:8px 0 0">${DB.meta.account?PIN_DIM.drive:PIN_DIM.locale}</p><input type="password" inputmode="numeric" autocomplete="off" id="pin1" placeholder="PIN" style="margin-top:10px"><input type="password" inputmode="numeric" id="pin2" autocomplete="off" placeholder="Ripeti il PIN" style="margin-top:8px">`,[{t:'Annulla',v:false,cls:'ghost'},{t:'Imposta',v:true}],true);
  if(!v)return;const a=$('pin1').value.trim(),b=$('pin2').value.trim();
  if(!/^\d{4,8}$/.test(a)){toast('Il PIN deve avere da 4 a 8 cifre.','err');return;}if(a!==b){toast('I due PIN non coincidono.','err');return;}
  localStorage.setItem(LOCKK,JSON.stringify(await nuovoPin(a,lockCfg()?.bio)));try{localStorage.removeItem(ERRK);}catch(e){}renderSicurezza();toast('PIN impostato: Soldirini si blocca quando la riapri.');}
async function togliPin(){const c=lockCfg();if(!c)return;
  const v=await ask('Per togliere il blocco scrivi il PIN attuale.<input type="password" inputmode="numeric" autocomplete="off" id="pin1" style="margin-top:10px">',[{t:'Annulla',v:false,cls:'ghost'},{t:'Togli blocco',v:true,cls:'danger'}],true);
  if(!v)return;if(!await pinGiusto($('pin1').value.trim(),c)){toast('PIN sbagliato.','err');return;}localStorage.removeItem(LOCKK);try{localStorage.removeItem(ERRK);}catch(e){}renderSicurezza();toast('Blocco tolto');}
async function attivaBio(on){const c=lockCfg();if(!c){toast('Prima imposta un PIN.','err');renderSicurezza();return;}
  if(!on){c.bio=null;localStorage.setItem(LOCKK,JSON.stringify(c));renderSicurezza();return;}
  try{const cred=await navigator.credentials.create({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rp:{name:'Soldirini',id:location.hostname},user:{id:crypto.getRandomValues(new Uint8Array(16)),name:'soldirini',displayName:'Soldirini'},
    pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'discouraged'},timeout:60000}});
    c.bio=b64u(cred.rawId);localStorage.setItem(LOCKK,JSON.stringify(c));toast('Impronta o volto attivati');}catch(e){toast('Il dispositivo non ha attivato l’impronta: resta il PIN.','err');}
  renderSicurezza();}
async function renderSicurezza(){const c=lockCfg();const box=$('sicBox');if(!box)return;
  let bio=false;try{bio=!!(window.PublicKeyCredential&&await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());}catch(e){}
  box.innerHTML=c?`<p class="sm">Soldirini è bloccata con PIN su questo dispositivo.</p><p class="muted sm">Il PIN non cifra i dati: ferma solo chi apre Soldirini da questo telefono.</p><div class="acts"><button class="btn ghost sm" id="pinCambia">Cambia PIN</button><button class="btn danger sm" id="pinTogli">Togli blocco</button></div>${bio?`<label class="check"><input type="checkbox" id="bioOn" ${c.bio?'checked':''}> Sblocca anche con impronta o volto</label>`:''}`
    :`<p class="muted sm">Proteggi i tuoi dati se qualcuno usa il telefono: Soldirini chiede il PIN quando la apri.</p><button class="btn sm" id="pinSet">Imposta PIN</button>`;}

// ---------- promemoria ----------
// voce 5: le scadenze da avvisare (solo data, codice del tipo e quante; 03 SC-1), se la casella è accesa
function scadenzeAvviso(avanti=15){try{return impost().promScadenze&&window.Scadenze?Scadenze.perAvviso(avanti):[];}catch(e){return [];}}
function promemoriaDati(){const I=impost();const t=today();const fino=ymd(new Date(Date.now()+8*864e5));
  return {on:!!I.promemoria,scad:scadenzeAvviso(),ora:I.oraPromemoria||'21:00',eventi:eventiDel(e=>e.stato==='previsto'&&e.data>=t&&e.data<=fino,true).map(e=>({data:e.data,testo:`${etichetta(e)} · ${prog(e.pid)?.nome||''}`}))};}
async function aggiornaPromemoriaCache(){try{if(!('caches' in window))return;const c=await caches.open('promemoria-soldirini');await c.put('promemoria.json',new Response(JSON.stringify(promemoriaDati()),{headers:{'Content-Type':'application/json'}}));}catch(e){}}
async function registraPeriodico(on){try{const reg=await navigator.serviceWorker?.ready;if(!reg||!('periodicSync' in reg))return false;
  if(!on){await reg.periodicSync.unregister('soldirini-promemoria');return true;}
  const st=await navigator.permissions.query({name:'periodic-background-sync'});if(st.state!=='granted')return false;
  await reg.periodicSync.register('soldirini-promemoria',{minInterval:4*3600*1000});return true;}catch(e){return false;}}
promemoria=async function(){
  const I=impost();if(!(I.promemoria||I.promScadenze)||!('Notification' in window)||Notification.permission!=='granted')return;
  const [hh,mm]=(I.oraPromemoria||'21:00').split(':').map(Number);const n=new Date();if(n.getHours()*60+n.getMinutes()<hh*60+mm)return;
  await promemoriaScadenze();if(!I.promemoria)return;
  const L=eventiDel(e=>e.stato==='previsto'&&e.data===today(),true);if(!L.length)return;
  const k='soldirini-notif-'+today();try{if(localStorage.getItem(k))return;localStorage.setItem(k,'1');}catch(e){}
  const body=L.map(e=>etichetta(e)+' · '+(prog(e.pid)?.nome||'')).join('\n')+'\nL’hai fatta? Tocca per confermare.';
  try{const reg=await navigator.serviceWorker?.getRegistration();if(reg)reg.showNotification('Soldirini',{body,icon:'soldirini-tonda-192.png',tag:'conferma-'+today()});else new Notification('Soldirini',{body,icon:'soldirini-tonda-192.png'});}catch(e){}
};
// lo stesso segno del service worker (nella cache dei promemoria): un avviso solo per scadenza e per giorno
async function promemoriaScadenze(){const o=today(),SC=window.ScadCalc;if(!SC)return;try{await SC.pulisci(await caches.open('promemoria-soldirini'),o);}catch(e){}
  for(const s of SC.diOggi(scadenzeAvviso(),o)){try{const c=await caches.open('promemoria-soldirini'),k=`notificato-scad-${s.data}-${o}`;if(await c.match(k))continue;await c.put(k,new Response('1'));
    const reg=await navigator.serviceWorker?.getRegistration(),x={body:SC.avviso(s,o),icon:'soldirini-tonda-192.png',tag:`scadenza-${s.data}`};if(reg)await reg.showNotification('Soldirini',Object.assign(x,{data:{apri:'./?tab=tas'}}));else new Notification('Soldirini',x);}catch(e){}}}
function icsPromemoria(){
  const I=impost();const ora=(I.oraPromemoria||'21:00').replace(':','')+'00';const t=today();
  const L=eventiDel(e=>e.stato==='previsto'&&e.data>=t,true).slice(0,200),SX=scadenzeAvviso(365);if(!L.length&&!SX.length){toast('Non ci sono attività previste né scadenze da ricordare.','err');return;}
  const esc2=s=>String(s).replace(/[,;\\]/g,m=>'\\'+m).replace(/\n/g,'\\n');const st=new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
  const ev=L.map(e=>{const d=e.data.replace(/-/g,'');const fine=String(+ora.slice(0,2)).padStart(2,'0')+String(+ora.slice(2,4)+15).padStart(2,'0')+'00';
    return ['BEGIN:VEVENT',`UID:${e.id}@soldirini`,`DTSTAMP:${st}`,`DTSTART:${d}T${ora}`,`DTEND:${d}T${+ora.slice(2,4)+15<60?fine:ora}`,`SUMMARY:${esc2('Soldirini: '+etichetta(e)+' – confermi?')}`,`DESCRIPTION:${esc2((prog(e.pid)?.nome||'')+'. Apri Soldirini e conferma se l’hai fatta.')}`,'BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:PT0M',`DESCRIPTION:${esc2('Confermi '+etichetta(e)+'?')}`,'END:VALARM','END:VEVENT'].join('\r\n');});
  // voce 5: anche le scadenze, solo tipo e data (03 SC-7), con l'avviso 7 giorni prima e il giorno stesso
  for(const s of SX){const d=s.data.replace(/-/g,''),t2=ScadCalc.avviso(s,ScadCalc.piuGiorni(s.data,-30)).replace(/, tra 30 giorni/,'');
    ev.push(['BEGIN:VEVENT',`UID:scadenza-${d}@soldirini`,`DTSTAMP:${st}`,`DTSTART:${d}T${ora}`,`DTEND:${d}T${ora}`,`SUMMARY:${esc2('Soldirini: '+t2)}`,...['-P7D','PT0M'].flatMap(x=>['BEGIN:VALARM','ACTION:DISPLAY',`TRIGGER:${x}`,`DESCRIPTION:${esc2(t2)}`,'END:VALARM']),'END:VEVENT'].join('\r\n'));}
  download(new TextEncoder().encode(['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Soldirini//IT','CALSCALE:GREGORIAN',...ev,'END:VCALENDAR'].join('\r\n')),'Soldirini promemoria.ics','text/calendar');
  toast(`Promemoria per ${[L.length?`${L.length} attività previste`:'',SX.length?(SX.length===1?'1 scadenza':`${SX.length} scadenze`):''].filter(Boolean).join(' e ')}: apri il file per aggiungerli al calendario.`);
}

// ---------- estensioni di interfaccia ----------
const _render5=render;
render=function(){document.body.dataset.tab=tab;_render5();if(tab==='tas'){renderTasse();renderComm();}if(tab==='detr'&&window.renderPer730)renderPer730();aggiornaPromemoriaCache();};
// 24b.1 (D-098): soglie dell'anno e "Per il commercialista" (con Excel CSV) nella pagina Tasse, per l'anno di Tasse
let soglieCambia=null; // 24c.62 (M9): lo stesso elemento (con #soglieEd e il suo ascoltatore) va in fondo alla scheda delle soglie
function renderComm(){const box=$('tasComm');if(!box)return;const y=cur.slice(0,4);soglieCambia=soglieCambia||$('soglieCambia');if(soglieCambia)soglieCambia.remove();box.innerHTML=commHtml(y);
  if(soglieCambia)(box.querySelector('.card')||box).appendChild(soglieCambia);
  $('pdfAnnoInv').insertAdjacentHTML('afterend','<button class="btn ghost" id="csvAnno">Excel (CSV)</button>');
  const pc=box.querySelector('.card:last-child p');if(pc)pc.textContent=`Un PDF completo: totali per committente, soglie, elenco di tutti i pagamenti del ${y} e dettaglio di ogni attività. Il commercialista può controllare riga per riga.`;
  foldify(box,'tasc');}
const _renderRie5=renderRiepilogo;
renderRiepilogo=function(){
  _renderRie5();if(rieMode!=='anno')return;const y=cur.slice(0,4);const L=elencoPagamenti(y);
  const card=`<div class="card" data-fid="elenco" data-sum="${L.length===1?'1 voce':L.length+' voci'}"><h3>Elenco pagamenti ${y}</h3><p class="muted sm" style="margin-top:0">Ogni pagamento contato nel ${y}, con compensi e rimborsi separati. Tocca “Data” per correggere quando ti hanno pagato.</p>
    ${L.map(i=>`<div class="due" style="--c:${colOk(i.p.colore)}"><span class="bar"></span><span class="tx"><b>${esc(i.p.nome)} · ${i.tp==='o'?'compensi':'rimborso spese'} ${esc(monthName(i.ym))}</b><small>${quandoPagApp(i)}${i.tp==='o'?` · lordo ${eur(i.lordo)} · ritenuta ${eur(i.rit)}`:''}</small></span><b class="amt">${eur(i.tp==='o'?i.netto:i.rimb)}</b><button class="btn ghost sm" data-unpag="${esc(i.pid+"|"+i.ym+"|"+i.tp)}">Data</button></div>`).join('')||'<p class="muted">Nessun pagamento.</p>'}</div>`;
  $('rieAnno').insertAdjacentHTML('beforeend',card); // 24b.1 (D-098): nella pagina "Ancora da incassare", vista Anno
  foldify($('rieAnno'),'riea');
};
const _openProj5=openProj;
openProj=function(id){_openProj5(id);$('pjCat').value=catOf(pe.p);$('pjCatInfo').textContent=CAT_INFO[catOf(pe.p)];vendProgetto();if(typeof tipiPj==='function')tipiPj();if($('pjOccBox'))$('pjOccBox').innerHTML='';occA3Chiuso=false;occProgetto();};
// 52 · nel foglio del progetto occasionale: bollo (O6) e committente privato (04 Q3); A3 per un progetto nuovo (O4, 02 §2)
const swOcc=(id,t,sotto,on)=>`<label class="fasw pvswf" for="${id}"><span class="tx"><span>${t}</span><small>${sotto}</small></span><input type="checkbox" class="pvsw" role="switch" id="${id}"${on?' checked':''}></label>`;
let occA3Chiuso=false;
function occProgetto(){const box=$('pjOccBox'),a3=$('pjOccA3');if(!box||!pe)return;const occ=$('pjCat').value==='occasionale';
  const bOn=$('pjOccBollo')?$('pjOccBollo').checked:pe.p.occBollo!=='mio',pOn=$('pjOccPriv')?$('pjOccPriv').checked:pe.p.occPrivato===true;
  box.innerHTML=!occ?'':swOcc('pjOccBollo','Bollo da 2 € a carico del committente','Va sulle ricevute sopra 77,47 €. Se lo spegni, lo paghi tu e scende dal netto.',bOn)+
    swOcc('pjOccPriv','Committente privato (non sostituto d’imposta)','Un privato non trattiene la ritenuta. Oltre i '+eur(soglia('occ5'))+', chiedi all’INPS o al commercialista chi versa i contributi.',pOn);
  let a3on=false,a3scorso=false;if(occ&&pe.isNew&&!occA3Chiuso){const y=today().slice(0,4);try{const qui=!!occAnno(y).superata;a3scorso=!qui&&!!occAnno(+y-1).superata;a3on=qui||a3scorso;}catch(e){a3on=false;}}
  if(a3){a3.hidden=!a3on;a3.innerHTML=a3on?`<span class="sbt"><span><i class="occic" aria-hidden="true">⚠</i>${esc(OCC_TESTI.a3(a3scorso))}</span><span class="occacts"><button type="button" class="btn sm" id="pjOccA3Ok">Ho capito</button></span></span>`:'';}}
document.addEventListener('click',e=>{if(e.target.id==='pjOccA3Ok'){occA3Chiuso=true;$('pjOccA3').hidden=true;}});
document.addEventListener('change',e=>{if(e.target.id==='pjOccPriv'&&e.target.checked&&$('pjO-ritenuta'))$('pjO-ritenuta').value=0;
  if(e.target.id==='pjOccPriv'&&!e.target.checked&&$('pjO-ritenuta')&&!+$('pjO-ritenuta').value)$('pjO-ritenuta').value=20;});
// 81 · vendita a domicilio (02 §1-§2): nel progetto niente «Ore e ritenuta d’acconto»; nell'attività la casella «Provvigioni»
const VEND_TESTI={info2:'Segna ogni vendita, o il totale del mese, come attività di questo progetto, con le provvigioni lorde.',
  casella:'Provvigioni',lorde:'Provvigioni lorde €',tratt:'L’azienda trattiene il 17,94% (il 23% sul 78%): è la tassa finale.'};
function vendProgetto(){if(!$('pjCat')||!$('pjOre'))return;const v=$('pjCat').value==='vendita';
  let n=$('pjVendInfo');if(!n){$('pjCatInfo').insertAdjacentHTML('afterend','<p class="muted sm" id="pjVendInfo" hidden></p>');n=$('pjVendInfo');}
  n.hidden=!v;n.textContent=v?VEND_TESTI.info2:'';
  $('pjOre').closest('label').hidden=v;$('pjOreBox').hidden=v||!$('pjOre').checked;}
const _readProj81=readProj;
readProj=function(){const p=_readProj81();if(p.ore&&p.ore.categoria==='vendita'){p.ore.attivo=true;p.ore.ritenuta=PC().VEND_DEF.rit;}return p;}; // le provvigioni sono attività con compenso
let evOreTesto=null;
function vendEv(e){const p=e&&prog(e.pid),v=!!p&&catOf(p)==='vendita',lab=$('evOre').closest('label'),tn=[...lab.childNodes].find(x=>x.nodeType===3&&x.textContent.trim());
  if(evOreTesto==null&&tn)evOreTesto=tn.textContent;if(tn)tn.textContent=' '+(v?VEND_TESTI.casella:evOreTesto.trim());
  $('evFisso').closest('label').hidden=v;$('evFissoBox').firstChild.textContent=v?VEND_TESTI.lorde:'Compenso lordo €';
  if(v){$('evFisso').checked=true;$('evFasceBox').hidden=true;$('evFissoBox').hidden=false;}
  $('evRit').closest('.g2').hidden=v;
  let t=$('evVendN');if(!t){$('evCalc').insertAdjacentHTML('beforebegin','<p class="muted sm" id="evVendN" hidden></p>');t=$('evVendN');}t.hidden=!v;t.textContent=v?VEND_TESTI.tratt:'';}
const _fillEv81=fillEv;fillEv=function(e){const r=_fillEv81.apply(this,arguments);try{vendEv(e);calcEv();}catch(x){console.warn('Soldirini:',x);}return r;};
const _calcEv81=calcEv;calcEv=function(){_calcEv81();const e=md&&md.e,p=e&&prog(e.pid);if(!p||catOf(p)!=='vendita'||!$('evOre').checked)return;
  const s=soldiOre(Object.assign({},readEv(),{ore:true}));let inps=0;try{const ym=($('evDate').value||e.data||'').slice(0,7),vo=PC().vendPagamento(ctxProg(),e.pid,ym);if(vo&&vo.tua)inps=vo.tua;}catch(x){inps=0;}
  $('evCalc').textContent=`Lordo ${eur(s.lordo)} · trattenuta ${eur(s.rit)} · netto ${eur(r2(s.netto-inps))}${inps?` · contributi INPS ${eur(inps)}`:''}`;};
// app.js lega l'input dei campi alla calcEv di allora: per le provvigioni serve quella di adesso
for(const id of ['evFissoV','evTar','evRit','evKm','evDate']){const el=document.getElementById(id);if(el)el.addEventListener('input',()=>{const p=md&&md.e&&prog(md.e.pid);if(p&&catOf(p)==='vendita')calcEv();});}
const _readProj52=readProj;
readProj=function(){const p=_readProj52();if(p.ore&&p.ore.categoria==='occasionale'&&$('pjOccBollo')){
  if($('pjOccBollo').checked)delete p.occBollo;else p.occBollo='mio';if($('pjOccPriv').checked)p.occPrivato=true;else delete p.occPrivato;}return p;};
const _renderProg5=renderProgetti;
renderProgetti=function(){_renderProg5();renderCestino();renderSicurezza();$('oraProm').value=impost().oraPromemoria||'21:00';};

function bind5(){
  $('evSave').onclick=()=>saveEv();$('evDel').onclick=()=>delEv();$('pjSave').onclick=()=>saveProj();$('pjDel').onclick=()=>delProj();
  $('tPrev').onclick=()=>shift(-12);$('tNext').onclick=()=>shift(12);
  $('tasList').addEventListener('change',e=>{if(!['tasAltri','tasAdd','tasAddCom'].includes(e.target.id))return;const y=cur.slice(0,4);const I=impost();I.tasse=I.tasse||{};const T=tasseImp(y);
    if(e.target.id==='tasAltri')T.altri=e.target.value;if(e.target.id==='tasAdd')T.add=e.target.value;if(e.target.id==='tasAddCom'){const v=TC.addComPulita(e.target.value);if(v==null)delete T.addCom;else T.addCom=v;} /* 80 · M2 (03): solo un numero da 0 a 3,33 */I.tasse[y]=T;I.updatedAt=Date.now();changed();renderTasse();});
  // 50 · «Per il 730»: dalla 69 è una pagina sua (#detrBody)
  $('detrBody').addEventListener('change',async e=>{const t=e.target;
    if(t.id==='tasSanMano')salva730(T=>{T.sanMano=t.value.trim();});
    else if(t.dataset.na){const k=t.dataset.na;salva730(T=>{T.naspi=Object.assign({on:true},T.naspi||{},{[k]:t.value.trim()});});}
    else if(t.id==='naRin')salva730(T=>{T.naspi=Object.assign({on:true},T.naspi||{});if(t.checked)T.naspi.rinuncia=true;else delete T.naspi.rinuncia;}); // 04 e 07, P1
    else if(t.id==='tasNaspi'){if(t.checked)salva730(T=>{T.naspi=Object.assign({},T.naspi||{},{on:true});});
      else{const N=tasseImp(cur.slice(0,4)).naspi||{};const scritti=['dal','al','R','irpef'].some(k=>String(N[k]??'').trim());
        if(scritti&&!await conferma(`Togliere la NASpI del ${cur.slice(0,4)}?`,'Togli','danger')){t.checked=true;return;}
        salva730(T=>{delete T.naspi;});}}});
  $('tasList').addEventListener('click',e=>{if(e.target.closest('[data-apri730]')){e.preventDefault();vai730();}});
  $('detrBody').addEventListener('click',e=>{
    const sb=e.target.closest('[data-san730]');if(sb){const box=$('san730Lista'),y=cur.slice(0,4);const L=Object.values(D().spesePers||{}).filter(s=>s&&!s.deleted&&s.san===true&&String(s.data||'').slice(0,4)===y).sort((a,b)=>a.data.localeCompare(b.data));
      box.innerHTML=L.length?L.map(s=>`<div class="kv sub"><span>${s.data.slice(8)}/${s.data.slice(5,7)} · ${esc(s.nota||'Spesa')}</span><b>${eur(+s.importo||0)}</b></div>`).join(''):'<p class="muted sm">Nessuna spesa segnata «Da detrarre nel 730» nel '+y+'. La spunta è nel foglio della spesa.</p>';
      box.hidden=!box.hidden;sb.setAttribute('aria-expanded',String(!box.hidden));return;}
    const fb=e.target.closest('[data-fambusta]');if(fb){salva730(T=>{T.famBusta=fb.dataset.fambusta;});return;}
    const nd=e.target.closest('[data-nadetr]');if(nd){salva730(T=>{T.naspi=Object.assign({on:true},T.naspi||{},{detr:nd.dataset.nadetr==='si'});});return;}
    const fa=e.target.closest('[data-fam]');if(fa){apriFam(fa.dataset.fam);return;}
    if(e.target.closest('[data-famnuovo]'))apriFam(null);
  });
  $('famBody').addEventListener('click',e=>{if(!famEd)return;const b=e.target.closest('button');if(!b)return;
    if(b.dataset.famtipo){famEd.tipo=b.dataset.famtipo;famDisegna();}
    else if(b.dataset.famred){famEd.redditoOk=b.dataset.famred==='si';famDisegna();}
    else if(b.dataset.fammesi){famEd.mesi=Math.max(1,Math.min(12,famEd.mesi+ +b.dataset.fammesi));$('famMesi').textContent=famEd.mesi;}
    else if(b.dataset.famquota){famEd.nato=$('famNato')?$('famNato').value:famEd.nato;famEd.disabile=!!($('famDis')&&$('famDis').checked);famEd.quota=+b.dataset.famquota;famDisegna();}});
  $('famSave').onclick=salvaFam;$('famDel').onclick=togliFam;$('famClose').onclick=chiudiFam;
  $('famModal').addEventListener('click',e=>{if(e.target.id==='famModal')chiudiFam();});
  $('tasList').addEventListener('click',async e=>{
    if(e.target.id==='cuMan')openCU(null);
    const ed=e.target.closest('[data-cuedit]');if(ed)openCU(D().cu[ed.dataset.cuedit]);
    const cs=e.target.closest('[data-cusport]');if(cs){const c=D().cu[cs.dataset.cusport];if(c){c.sport=false;c.updatedAt=Date.now();changed();render();}}
    const pg=e.target.closest('[data-unpag]');if(pg)chiediPagamento(pg.dataset.unpag);
  });
  $('tasList').addEventListener('change',async e=>{if(e.target.id!=='cuFile')return;const f=e.target.files[0];e.target.value='';if(!f)return;
    busy(true,'Leggo la Certificazione Unica…');try{const r=await leggiCU(f);busy(false);
      const p=progetti().find(p=>r.comm&&(r.comm.toLowerCase().includes(p.nome.toLowerCase())||p.nome.toLowerCase().includes(r.comm.toLowerCase().split(' ')[0])));
      openCU(null);Object.assign(cuEd,{tipo:r.tipo,anno:r.anno,comm:r.comm||'',causale:r.causale||'',pid:p?.id||'',p4:itNumParse(r.p4)||'',p7:itNumParse(r.p7)||'',p8:itNumParse(r.p8)||'',p9:itNumParse(r.p9)||'',p1:itNumParse(r.p1)||'',p21:itNumParse(r.p21)||'',trovati:r.trovati,_file:f});openCU(cuEd,true);
    }catch(err){busy(false);console.warn('Soldirini:',err);toast('Non riesco a leggere il PDF: inserisci i dati a mano.','err');openCU(null);}});
  $('cuTipo').onchange=togCU;$('cuLid').onchange=togCU;$('cuComm').addEventListener('change',()=>{if(!$('cuLid').value)cuLavori('');});
  // 04 R-CU-7: con 365 giorni (punto 6) le date proposte sono tutto l'anno
  $('cu-p6').addEventListener('change',()=>{const y=+$('cuAnno').value;if(+$('cu-p6').value>=365&&y&&!$('cuDal').value&&!$('cuAl').value){$('cuDal').value=y+'-01-01';$('cuAl').value=y+'-12-31';}});$('cuAnno').onchange=()=>cuLavori($('cuLid').value);$('cuSave').onclick=saveCU;$('cuDel').onclick=delCU;$('cuClose').onclick=closeCU;
  $('cuModal').addEventListener('click',e=>{if(e.target.id==='cuModal')closeCU();});
  $('tasComm').addEventListener('click',e=>{if(e.target.id==='csvAnno'){const y=cur.slice(0,4);download(new TextEncoder().encode(csvAnno(y)),`Riepilogo ${y} per il commercialista.csv`,'text/csv');toast('File scaricato: si apre con Excel');}});
  $('pjCat').onchange=()=>{$('pjCatInfo').textContent=CAT_INFO[$('pjCat').value];
    // 53: in un progetto nuovo il tipo di attività segue la categoria (sportivo = Allenamento, gli altri = Lavoro) finché l'utente non lo cambia
    if(pe&&pe.isNew&&$('pjTipo')&&['allenamento','lavoro'].includes($('pjTipo').value))$('pjTipo').value=$('pjCat').value==='sportivo'?'allenamento':'lavoro';if($('pjCat').value==='occasionale'&&!+$('pjO-ritenuta').value)$('pjO-ritenuta').value=20;occProgetto();vendProgetto();};
  $('cestBox').addEventListener('click',e=>{const b=e.target.closest('[data-rip]');if(b)ripristina(b.dataset.rip,b.dataset.k);});
  $('sicBox').addEventListener('click',e=>{if(e.target.id==='pinSet'||e.target.id==='pinCambia')impostaPin();if(e.target.id==='pinTogli')togliPin();});
  $('sicBox').addEventListener('change',e=>{if(e.target.id==='bioOn')attivaBio(e.target.checked);});
  $('lockOk').onclick=provaPin;$('lockPin').addEventListener('keydown',e=>{if(e.key==='Enter')provaPin();});$('lockBio').onclick=provaBio;
  $('lockForgot').onclick=()=>dimenticatoPin(); // 85 (03): mai sbloccare senza cancellare prima i dati (app.js)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)nascostoDa=Date.now();else if(lockCfg()&&!bloccato&&nascostoDa&&Date.now()-nascostoDa>60000)blocca();});
  $('oraProm').onchange=()=>{const I=impost();I.oraPromemoria=$('oraProm').value;I.updatedAt=Date.now();changed();aggiornaPromemoriaCache();toast('Orario dei promemoria salvato');};
  $('promem').addEventListener('change',()=>setTimeout(async()=>{const ok=await registraPeriodico($('promem').checked||!!impost().promScadenze);if($('promem').checked&&ok)toast('Promemoria attivi anche ad app chiusa (quando il telefono lo permette).');aggiornaPromemoriaCache();},300));
  $('promScad').onchange=async()=>{const I=impost(),b=$('promScad');if(b.checked&&'Notification' in window&&Notification.permission!=='granted'){const r=await Notification.requestPermission();if(r!=='granted'){b.checked=false;toast('Il telefono non ha dato il permesso per le notifiche.','err');return;}}
    I.promScadenze=b.checked;I.updatedAt=Date.now();changed();aggiornaPromemoriaCache();registraPeriodico(b.checked||!!I.promemoria);toast(b.checked?'Ti avviso 7 giorni prima e il giorno stesso.':'Avvisi delle scadenze spenti');};
  $('icsBtn').onclick=icsPromemoria;
}

// ---------- 82 · incasso forse segnato due volte (occasionale e fattura; testi di 02, consegne/02-modifiche-82-doppioni.md; regola di 04) ----------
const DOPP_T={
  tasse:x=>`⚠ Forse hai segnato due volte lo stesso incasso: ${eurN(x.lordo)} in «${x.nome}» (prestazione occasionale, ${x.gm}) e ${eurN(x.totale)} nella fattura n. ${x.numero}${x.cliente?` a ${x.cliente}`:''} (${x.gmF}${x.cifra==='totale'?'':`, compenso ${eurN(x.compenso)}`}). Così conta sia nell’IRPEF sia nella Partita IVA. Tieni solo quello giusto.`,
  progetto:x=>`⚠ Forse questo incasso è segnato due volte: ${eurN(x.lordo)} qui (${x.gm}) e ${eurN(x.totale)} nella fattura n. ${x.numero}${x.cliente?` a ${x.cliente}`:''} (${x.gmF}${x.cifra==='totale'?'':`, compenso ${eurN(x.compenso)}`}). Così conta sia nell’IRPEF sia nella Partita IVA. Tieni solo quello giusto.`,
  apriP:n=>`Apri «${n}»`,apriF:n=>`Apri la fattura n. ${n}`,diversi:'Sono due incassi diversi',toast:'✓ Non te lo dico più per questi due incassi'};
window.DOPP_T=DOPP_T;
const doppiNo=()=>{const v=impost().doppiNo;return Array.isArray(v)?v.filter(k=>typeof k==='string'):[];};
// i compensi occasionali pagati negli anni chiesti, poi le coppie con le fatture (FattDati.doppi)
function doppi(anni,pid){if(!window.FattDati||!window.Fatture||!Fatture.attive())return[];const occ=[];
  for(const y of anni)for(const i of PC().elencoPagamenti(ctxProg(),String(y)))if(i.tp==='o'&&i.data&&catOf(i.p)==='occasionale'&&(!pid||i.pid===pid))occ.push({pid:i.pid,ym:i.ym,lordo:i.lordo,data:i.data,nome:i.p.nome});
  const V=FattDati.crea({d:D(),oggi:today(),attive:()=>Fatture.attive()}),gm=d=>`${d.slice(8,10)}/${d.slice(5,7)}`;
  return V.doppi(occ,doppiNo()).map(x=>({...x,nome:(occ.find(o=>o.pid===x.pid&&o.ym===x.ym)||{}).nome||'',gm:gm(x.data),gmF:gm(x.dataF)}));}
window.doppi=doppi;
function doppioBox(x,dove){const b=(t,att)=>`<button type="button" class="btn ghost sm" ${att} style="min-height:44px;width:100%;justify-content:center">${esc(t)}</button>`;
  return `<div class="note pvavv dopp" data-dopp="${esc(x.k)}" style="margin:0 0 12px">${esc(DOPP_T[dove](x))}<div style="display:flex;flex-direction:column;gap:8px;margin-top:10px">${dove==='tasse'?b(DOPP_T.apriP(x.nome),`data-dopp-p="${esc(x.pid)}"`):''}${b(DOPP_T.apriF(x.numero),`data-dopp-f="${esc(x.f.id)}"`)}${b(DOPP_T.diversi,`data-dopp-no="${esc(x.k)}"`)}</div></div>`;}
// in Tasse, in cima alla scheda della Partita IVA (la chiama piva.js)
function doppiHtml(y){try{return doppi([+y]).map(x=>doppioBox(x,'tasse')).join('');}catch(e){return '';}}
window.doppiHtml=doppiHtml;
// nella scheda del progetto occasionale, subito sotto la testata
function doppiProgetto(){let box=$('pjDopp');if(!box){box=document.createElement('div');box.id='pjDopp';$('pjOccA3').after(box);}
  const p=pe&&pe.p,id=p&&prog(p.id)?p.id:null,y=+today().slice(0,4);let L=[];
  try{if(id&&catOf(p)==='occasionale')L=doppi([y-1,y],id);}catch(e){L=[];}
  box.innerHTML=L.map(x=>doppioBox(x,'progetto')).join('');box.hidden=!L.length;}
const _openProj82=openProj;openProj=function(id){_openProj82(id);doppiProgetto();};
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-dopp-p],[data-dopp-f],[data-dopp-no]');if(!b)return;
  if(b.dataset.doppP){openProj(b.dataset.doppP);return;}
  if(b.dataset.doppF){if(!$('pjModal').hidden)closeProj();window.FattNuova&&FattNuova.apri(b.dataset.doppF);return;}
  const k=b.dataset.doppNo,I=impost(),prima=doppiNo();I.doppiNo=[...prima.filter(x=>x!==k),k].slice(-200);I.updatedAt=Date.now();changed();
  const ridisegna=()=>{if(tab==='tas')renderTasse();if(!$('pjModal').hidden)doppiProgetto();};ridisegna();
  toastAzione(DOPP_T.toast,'Annulla',()=>{const J=impost();J.doppiNo=doppiNo().filter(x=>x!==k);J.updatedAt=Date.now();changed();ridisegna();});});

// ---------- avvio v5 ----------
soglieMigr();svuotaVecchi();bind5();
if(lockCfg())blocca();
render();
if(new URLSearchParams(location.search).get('conferma'))tab='cal',render();
