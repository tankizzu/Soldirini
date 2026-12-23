'use strict';
// ================= Soldirini 69 · pagina «Per il 730» e altre spese da detrarre =================
// Prototipo e pagina interna approvati da Ste il 23/12/2026 (piano report/altre-spese-piano-2026-12-22.md; grafica di 02).
// La pagina (v-detr) ha una riga per sezione, che si apre sul posto. Per aggiungerne una: una voce in SEZIONI, nell'ordine del piano §6
// (sanitarie · altre spese · bonus casa · colf · familiari · mantenimento · NASpI · fondo), con {k, nome, ico, valore(c), corpo(c)}; c = {y, X, V, F, M}.
// Il totale in alto è l'effetto vero sul risultato del 730 (TasseCalc.menoTasse730). I conti stanno in stipcalc.js e tassecalc.js.
// Dati: impost().tasse[anno].altre / figliCarico / figliDis, solo numeri e scelte (niente nomi: 03).
(()=>{
SUB.detr='tas'; // Indietro porta a Tasse
const euro0=v=>eur(v).replace(',00',''),kv=(a,b,c='')=>`<div class="kv ${c}"><span>${a}</span><b>${b}</b></div>`;
const pill=(a,v,on,t)=>`<button type="button" class="chip ${on?'on':''}" data-${a}="${v}" aria-pressed="${!!on}">${t}</button>`;
const dom=t=>`<p class="sm dom730">${t}</p>`;
const anno=()=>cur.slice(0,4);

// ---------- tipi di spesa ----------
const TIPI={mutuo:'Mutuo prima casa',affitto:'Affitto di casa',nido:'Asilo nido',scuola:'Scuola',uni:'Università',fuorisede:'Affitto da studente',mezzi:'Abbonamento ai mezzi',sport:'Sport dei figli',assic:'Assicurazione vita o infortuni',vet:'Veterinario',funebri:'Funerale',dona:'Donazione'};
const CORTI={mutuo:'mutuo',nido:'asilo nido',scuola:'scuola',uni:'università',fuorisede:'affitto da studente',mezzi:'mezzi',sport:'sport',assic:'assicurazione',vet:'veterinario',funebri:'funerale',dona:'donazioni'};
const UNICI=['mutuo','affitto','mezzi','assic','vet']; // una voce sola all'anno: il tetto è uno per tutte
const ENTI={ets:'Onlus o associazione',odv:'Organizzazione di volontariato',asd:'Società sportiva dilettantistica'};
const CONTR={libero:'Libero',conc:'Concordato',giovani:'Ho dai 20 ai 30 anni',trasf:'Trasferito per lavoro'};
const CAMPO={mutuo:y=>`Interessi pagati nel ${y} (€)`,uni:y=>`Tasse universitarie del ${y} (€)`,fuorisede:y=>`Affitto pagato nel ${y} (€)`,affitto:y=>`Affitto pagato nel ${y} (€)`,mezzi:y=>`Abbonamenti pagati nel ${y} (€)`,assic:y=>`Premi pagati nel ${y} (€)`,funebri:()=>'Spesa (€)',dona:y=>`Donato nel ${y} (€)`};
const AIUTO={mutuo:V=>`Scrivi gli interessi, non la rata: li trovi nella lettera della banca di inizio anno. Contano fino a ${euro0(V.mutuo)} per casa.`,
  nido:V=>`Una voce per ogni figlio, fino a ${euro0(V.nido)}. Scrivi solo la parte che hai pagato tu. Non vale se hai avuto il bonus nido dell’INPS.`,
  scuola:V=>`Mensa, gite, tasse, contributi: dalla materna alle superiori. Una voce per ogni figlio, fino a ${euro0(V.scuola)}.`,
  uni:()=>'Statale: conta tutto. Non statale: scrivi al massimo il limite del Ministero, che cambia ogni anno e per corso.',
  fuorisede:V=>`Per chi studia ad almeno 100 km da casa, in un’altra provincia. Conta fino a ${euro0(V.fuorisede)}.`,
  mezzi:V=>`Per te e i familiari a carico insieme, fino a ${euro0(V.mezzi)}. Solo abbonamenti, non biglietti. Non contare la parte rimborsata dal datore di lavoro.`,
  sport:V=>`Palestra, piscina o società sportiva per ragazzi dai 5 ai 18 anni. Una voce per ogni figlio, fino a ${euro0(V.sport)}.`,
  assic:V=>`Solo la parte per morte, invalidità o infortuni. Conta fino a ${euro0(V.assic)}.`,
  vet:V=>`Conta la parte tra ${eur(V.vetFranchigia)} e ${euro0(V.vetMax)}, per tutti gli animali insieme.`,
  funebri:V=>`Una voce per ogni funerale, fino a ${euro0(V.funebri)}.`};
const lista=y=>Array.isArray(tasseImp(y).altre)?tasseImp(y).altre:[];
// «Scuola 1», «Scuola 2» quando ce n'è più di una
function nomi(L){const n={},tot={};L.forEach(e=>{tot[e.tipo]=(tot[e.tipo]||0)+1;});return L.map(e=>{n[e.tipo]=(n[e.tipo]||0)+1;return TIPI[e.tipo]+(tot[e.tipo]>1?' '+n[e.tipo]:'');});}
function sotto(e,o){
  if(e.tipo==='affitto')return ['contratto '+{libero:'libero',conc:'concordato',giovani:'da giovane',trasf:'da trasferito'}[e.contratto],e.mesi<12?(e.mesi===1?'1 mese':e.mesi+' mesi'):'',e.meta?'metà':''].filter(Boolean).join(' · ');
  const di=e.tipo==='mutuo'?' di interessi':'',p=[o.conta<o.imp?`${eur(o.imp)}${di}, contano ${eur(o.conta)}`:eur(o.imp)+di];
  if(o.dentro!=null&&o.dentro<o.conta)p.push(o.dentro?`nel limite ${eur(o.dentro)}`:'oltre il limite');return p.join(' · ');}
// riga piccola della dichiarazione (tasse.js): «mutuo, scuola e altre 2»
window.vociAltre730=A=>{const v=[...new Set(A.righe.filter(o=>o.tipo!=='affitto'&&o.detr>0).map(o=>CORTI[o.tipo]))];return v.length>3?v.slice(0,2).join(', ')+` e altre ${v.length-2}`:v.join(', ');};

// ---------- sezione «Altre spese da detrarre» ----------
// limite alle spese sopra 75.000 € (art. 16-ter): domande sui figli e quanto resta fuori. l = altre730().limite, x = {figli, disabile}
function corpoLimite(l,x){
  const f=x.figli;let h=dom('Quanti figli a carico hai?')+`<div class="stepper"><button type="button" class="btn ghost sm" data-altrefigli="-1" aria-label="Un figlio in meno"${f?'':' disabled'}>−</button><b id="altreFigli" aria-live="polite">${f}</b><button type="button" class="btn ghost sm" data-altrefigli="1" aria-label="Un figlio in più">+</button></div><p class="muted sm">Contano tutti, anche i più piccoli. Sopra 75.000 € di reddito il limite dipende dai figli.</p>
      <label class="sansw" for="altreDis"><span class="tx">Almeno uno ha una disabilità riconosciuta</span><input type="checkbox" class="pvsw" role="switch" id="altreDis"${x.disabile?' checked':''}></label><p class="muted sm">Rispondi solo sì o no: non serve dire quale figlio né quale disabilità.</p>`;
    h+=l.fuori?`<p class="warn sm">Con il tuo reddito contano al massimo ${eur(l.max)} di spese: ${eur(l.fuori)} restano fuori. Soldirini tiene quelle che rendono di più.</p>`:`<p class="muted sm">Con il tuo reddito contano al massimo ${eur(l.max)} di spese: ci stai dentro.</p>`;
  return h;}
function corpoAltre(c){const L=c.V.altre?c.V.altre.lista:[],A=c.M.S.altre,N=nomi(L);let h='';
  if(!L.length)h+=`<p class="muted sm">Mutuo, affitto, scuola, sport dei figli… Scrivi solo il totale dell’anno: percentuali e limiti li mette Soldirini.</p>`;
  h+=L.map((e,i)=>`<button type="button" class="kv rigabtn" data-altra="${esc(e.id)}"><span>${N[i]}<small class="muted alSotto">${sotto(e,A.righe[i])}</small></span><b>${eur(A.righe[i].detr)} ›</b></button>`).join('');
  if(A&&A.taglio)h+=kv('Riduzione sopra 200.000 €','− '+eur(A.taglio));
  if(L.length)h+=kv('Detrazione in tutto',eur(c.M.altre),'forte');
  h+=`<div class="acts"><button type="button" class="btn ghost sm" data-altranuova>+ Aggiungi una spesa</button></div>`;
  if(A&&A.limite)h+=corpoLimite(A.limite,c.V.altre);
  if(L.length)h+=`<p class="muted sm">Contano solo le spese pagate con carta, bancomat o bonifico (per l’affitto basta il contratto registrato). Tieni ricevute e contratti.</p>`;
  return h;}

// ---------- 73 · sezione «Bonus casa a rate» (voce 3): impost().bonusCasa, una voce per bonus, uguale in tutti gli anni delle rate ----------
const CASA={ristr:'Ristrutturazione',energia:'Risparmio energetico',mobili:'Bonus mobili',altro:'Superbonus o altro'};
const CASA_ALTA={ristr:4800,mobili:800}; // la rata più alta possibile: 96.000 € al 50% e 16.000 € al 50%, in 10 anni
// sopra 75.000 € la rata delle spese dal 2025 entra nel limite: si vede con quale percentuale si conta
const limitata=c=>!!c.M.S.casa.tetto;
// quello che non si riesce a togliere, detto anche nella dichiarazione (tasse.js)
window.notaCasa730=function(S,y){const K=S.casa;let h='';
  if(K.fuori>0)h+=`<p class="warn sm casaFuori">Con il tuo reddito c’è un limite alle spese da detrarre: ${eur(K.fuori)} di rate restano fuori.</p>`;
  if(K.persa>0)h+=`<div class="note casaPersa"><b>${eur(K.persa)} di bonus casa quest’anno vanno persi.</b><br><span class="sm">Le tasse del ${y} sono già a zero. Quello che avanza non viene rimborsato e non passa all’anno dopo. Le rate dei prossimi anni restano.</span></div>`;
  return h;};
function corpoCasa(c){const y=+c.y,L=c.V.casa?c.V.casa.lista:[],K=c.M.S.casa;let h='';
  if(!L.length)h+=`<p class="muted sm">Hai ristrutturato, cambiato gli infissi o comprato mobili con il bonus? Ogni anno una rata si toglie dalle tasse.</p>`;
  h+=L.map(b=>`<button type="button" class="kv rigabtn" data-casa="${esc(b.id)}"><span>${CASA[b.tipo]}<small class="muted">${b.fino===y?'ultima rata':`ancora ${b.fino-y+1} anni, fino al ${b.fino}`}${limitata(c)&&TasseCalc.casaPercentuali(b).length?` · spesa al ${StipCalc.percCasa(b)}%`:''}</small></span><b>${eur(b.rata)} ›</b></button>`).join('');
  if(L.length>1)h+=kv('In tutto nel '+y,eur(K.tot),'forte');
  if(L.length<TasseCalc.CASA_MAX)h+=`<div class="acts"><button type="button" class="btn ghost sm" data-casanuovo>+ Aggiungi un bonus casa</button></div>`;
  if(K.tetto&&!c.V.altre)h+=corpoLimite(K.tetto,c.V.casa); // con le altre spese le domande stanno già nella loro sezione
  if(c.M.S.R)h+=notaCasa730(c.M.S,y);
  return h;}

// ---------- 70 · sezione «Fondo pensione» (voce 7): i versamenti stanno in fondi[anno] e si scrivono nel foglio di pensione.js ----------
function corpoFondo({y,F}){const riga=(a,b,s='')=>`<button type="button" class="kv rigabtn" data-fpedit="${y}"><span>${a}${s?`<small class="muted">${s}</small>`:''}</span><b>${eur(b)} ›</b></button>`;
  if(!F)return `<p class="muted sm">Se versi a un fondo pensione dal tuo conto, il 730 toglie quei soldi dal reddito e paghi meno tasse.</p><div class="acts"><button type="button" class="btn ghost sm" data-fpedit="${y}">+ Aggiungi i versamenti</button></div>`;
  if(F.manca)return riga('Versati da te',F.propri,'manca una risposta: in busta o dal tuo conto?')+'<p class="muted sm">Finché non rispondi, nel 730 non contano.</p>';
  if(!F.fuori)return riga('Versati in busta',F.propri)+'<p class="muted sm">Quelli in busta il datore li ha già tolti dalle tasse: nel 730 non cambia niente.</p>';
  return riga('Versati dal tuo conto',F.fuori)+`<div class="kv"><span>Tolti dal reddito<small class="muted">limite ${eur(F.limite)}${F.busta>0?`, di cui ${eur(Math.min(F.busta,F.limite))} già usati in busta`:''}</small></span><b>${eur(F.ded)}</b></div><p class="muted sm">Tieni le ricevute dei versamenti.</p>`;}

// ---------- 72 · sezione «Colf e badante» (voce 8): solo due interruttori e tre importi (03 CB-1), in tasse[anno].colf ----------
const cifra=v=>v==null?'':eur(v).replace(/\s*€$/,'');
function corpoColf(c){const y=c.y,V=c.V.colf,T=TasseCalc.colfPulita(tasseImp(y).colf);
  const h=`<label class="sansw" for="coOn"><span class="tx">Nel ${y} ho pagato una colf, una badante o una baby-sitter in regola</span><input type="checkbox" class="pvsw" role="switch" id="coOn"${V?' checked':''}></label>`;
  if(!V)return h+`<p class="muted sm">I contributi INPS che paghi per chi lavora in casa tua abbassano le tasse. Se invece sei tu a fare la colf o la badante, aggiungilo tra i tuoi lavori in Impostazioni.</p>`;
  return h+`<label>Contributi INPS che hai pagato nel ${y} (€)<input inputmode="decimal" id="coContr" data-co="contr" value="${cifra(T.contr)}" placeholder="0,00" autocomplete="off"></label>
    <p class="muted sm" style="margin-top:2px">Somma i bollettini pagati da gennaio a dicembre ${y}, anche quello di gennaio per l’anno prima. Non contare lo stipendio e la Cassa Colf.</p>
    <label>Di questi, la parte pagata da chi lavora per te (€, facoltativo)<input inputmode="decimal" id="coQuota" data-co="quota" value="${cifra(T.quota)}" placeholder="${phQuota(V)}" autocomplete="off"></label>
    <p class="muted sm" style="margin-top:2px">Questa parte non si toglie dal reddito. Se la lasci vuota, Soldirini conta un quarto, come nelle tabelle INPS.</p>
    <div id="coConto" aria-live="polite">${contoColf(c)}</div>
    <label class="sansw" for="coBad"><span class="tx">È una badante per una persona non autosufficiente<small>Serve il certificato del medico.</small></span><input type="checkbox" class="pvsw" role="switch" id="coBad"${V.bad?' checked':''}></label>
    ${V.bad?`<label>Stipendio che le hai pagato nel ${y} (€)<input inputmode="decimal" id="coStip" data-co="stip" value="${cifra(T.stip)}" placeholder="0,00" autocomplete="off"></label>
    <p class="muted sm" style="margin-top:2px">Solo con carta, bonifico o assegno, senza i contributi. Se dividi la spesa con altri familiari, scrivi la tua parte.</p>
    <div id="coBadConto" aria-live="polite">${contoBadante(c)}</div>`:''}
    <p class="muted sm">Vale per chi ha firmato l’assunzione e paga i bollettini. Tieni le ricevute INPS.</p>`;}
const phQuota=V=>V.contr?cifra(TasseCalc.colf730({on:true,contr:V.contr}).quota):'0,00';
function contoColf(c){const V=c.V.colf;if(!V.contr)return '';
  const sotto=V.tetto?`la tua quota è ${eur(V.tua)}, massimo ${eur(StipCalc.COLF730.max)}`:`${eur(V.contr)} meno ${eur(V.quota)}${V.stimata?' (stima)':''}`;
  return `<div class="kv"><span>Si toglie dal reddito<small class="muted alSotto">${sotto}</small></span><b>${eur(V.ded)}</b></div>`
    +(V.troppa?'<p class="warn sm">La parte di chi lavora per te non può superare i contributi: controlla le due cifre.</p>':c.M.colf&&!c.M.perso?kv('Tasse in meno (stima)',eur(c.M.colf)):'');}
function contoBadante(c){const V=c.V.colf,B=c.M.S.badante;if(!V.stip)return '';
  return B.oltre?`<p class="warn sm">Il tuo reddito del ${c.y} supera ${euro0(StipCalc.COLF730.limite)}: questa detrazione non spetta. I contributi qui sopra contano lo stesso.</p>`
    :`<div class="kv"><span>Detrazione 19%<small class="muted alSotto">su ${eur(B.base)} · massimo ${euro0(StipCalc.COLF730.badante)}</small></span><b>${eur(B.detr)}</b></div>`;}
const valoreColf=c=>{const V=c.V.colf,v=c.M.colf+c.M.bad;return !V?'':v?eur(v):V.contr||V.stip?'':'da completare';};
// un importo scritto aggiorna la pagina senza ridisegnarla: così passando al campo dopo la tastiera resta aperta
function salvaColf(k,testo){const y=anno(),I=impost(),n=String(testo).trim()===''?null:TasseCalc.itNumParse(testo);I.tasse=I.tasse||{};const T=tasseImp(y),o=TasseCalc.colfPulita(T.colf);if(!o)return;
  if(n==null)delete o[k];else o[k]=n;T.colf=TasseCalc.colfPulita(o);I.tasse[y]=T;I.updatedAt=Date.now();changed();
  const c=dati(y),r=$('detrBody').querySelector('[data-p7="colf"]'),s=valoreColf(c),q=$('coQuota');testata(c);
  const e=r.querySelector('.sum');e.innerHTML=sommaTx(s);e.className=sommaCl(s);q.placeholder=phQuota(c.V.colf);$('coConto').innerHTML=contoColf(c);if($('coBadConto'))$('coBadConto').innerHTML=contoBadante(c);
  return T.colf[k];}

// ---------- 74 · sezione «Assegno di mantenimento» (voce 9): il totale dell'anno, con la correzione a mano in tasse[anno].mant ----------
// si apre anche senza un'uscita fissa: quando l'assegno lo trattiene il datore dalla busta si scrive solo il totale (04)
const mesiTx=n=>n===1?'1 mese':n+' mesi';
function corpoMant(c){const y=c.y,A=c.A;if(!A)return '';
  const campo=(k,nome,auto,quanti,verbo,mano,v,nota)=>(auto||quanti?`<div class="kv"><span>${nome}<small class="muted">${quanti}</small></span><b>${eur(auto)}</b></div>`:'')
    +`<label class="maCampo">${auto||quanti?`Se nel ${y} hai ${verbo} una cifra diversa, scrivi il totale (€)`:`${nome} nel ${y} (€)`}<input inputmode="decimal" id="ma730${k}" data-ma730="${k}" value="${mano?cifra(v):''}" placeholder="${auto?cifra(auto):'0,00'}" autocomplete="off"></label><p class="muted sm" style="margin-top:2px">${nota}</p>`;
  return `<p class="muted sm">L’assegno per il coniuge o l’ex, deciso da un giudice o da un accordo ufficiale, si toglie dal reddito di chi paga ed è un reddito per chi riceve. Quello per i figli non conta per nessuno dei due.</p>`
    +campo('pag','Pagato al coniuge',A.pagAuto,A.nP?mesiTx(A.nP)+', dalle uscite fisse':'','pagato',A.manoP,A.pag,`Solo la parte per il coniuge, anche se la trattiene il datore dalla busta. Una somma unica, anche a rate, non conta. Nel 730 serve il codice fiscale di chi riceve: Soldirini non lo chiede.`)
    +`<div id="maConto" aria-live="polite">${contoMant(c)}</div>`
    +campo('ric','Ricevuto dal coniuge',A.ricAuto,A.nR?mesiTx(A.nR)+', dalle entrate'+(A.attesi?`, ${A.attesi===A.nR?'ancora':A.attesi+' ancora'} in arrivo`:''):'','ricevuto',A.manoR,A.ric,'Solo la parte per il coniuge.');}
const contoMant=c=>c.M.mant&&!c.M.perso?kv('Tasse in meno (stima)',eur(c.M.mant)):'';
const valoreMant=c=>c.M.mant?eur(c.M.mant):c.A&&c.A.ric?'segnato':'';
function salvaMant(k,testo){const y=anno(),I=impost(),n=String(testo).trim()===''?null:TasseCalc.itNumParse(testo);I.tasse=I.tasse||{};const T=tasseImp(y),o=Object.assign({},T.mant);
  if(n==null)delete o[k];else o[k]=n;const p=MantCalc.manoPulita(o);if(p)T.mant=p;else delete T.mant;I.tasse[y]=T;I.updatedAt=Date.now();changed();
  const c=dati(y),e=$('detrBody').querySelector('[data-p7="mant"] .sum'),s=valoreMant(c);testata(c);e.innerHTML=sommaTx(s);e.className=sommaCl(s);$('maConto').innerHTML=contoMant(c);
  return p?p[k]:null;}

// ---------- pagina ----------
const SEZIONI=[
  {k:'san',nome:'Spese sanitarie',ico:'<rect class="f" x="4" y="4" width="16" height="16" rx="4.5"/><path d="M12 8.2v7.6M8.2 12h7.6"/>',valore:c=>c.M.san?eur(c.M.san):'',corpo:c=>corpoSan730(c.y,c.V)},
  {k:'altre',nome:'Altre spese da detrarre',ico:'<path class="f" d="M6 3h12v18l-3-1.8-3 1.8-3-1.8L6 21z"/><path d="M9.5 8h5M9.5 12h5"/>',valore:c=>c.M.altre?eur(c.M.altre):'',corpo:corpoAltre},
  {k:'casa',nome:'Bonus casa a rate',ico:'<rect class="f" x="4" y="4" width="13" height="5.5" rx="1.8"/><path d="M17 6.8h3v5h-8.5v3"/><rect class="f" x="9.7" y="14.8" width="3.6" height="6" rx="1.2"/>',valore:c=>!c.V.casa?'':c.M.casa?eur(c.M.casa):c.M.S.R?eur(0):'',corpo:corpoCasa},
  {k:'colf',nome:'Colf e badante',ico:'<path class="f" d="M4 11.2 12 4.5l8 6.7V20H4z"/><path d="M12 17.2c-1.9-1.2-3-2.3-3-3.7a1.6 1.6 0 0 1 3-.8 1.6 1.6 0 0 1 3 .8c0 1.4-1.1 2.5-3 3.7z"/>',valore:valoreColf,corpo:corpoColf},
  {k:'fam',nome:'Familiari a carico',ico:'<circle class="f" cx="9" cy="8" r="3.2"/><path class="f" d="M3.5 19.5c0-3.4 2.4-5.5 5.5-5.5s5.5 2.1 5.5 5.5z"/><circle cx="17" cy="10.5" r="2.3"/><path d="M16.8 15.2c2.2.1 3.7 1.6 3.7 4.3h-3"/>',valore:c=>!c.V.familiari.length?'':c.M.inBusta?'già in busta':c.M.fam?eur(c.M.fam):'',corpo:c=>corpoFam730(c.y,c.V,c.X)},
  {k:'mant',nome:'Assegno di mantenimento',ico:'<circle class="f" cx="9" cy="12" r="5.5"/><circle cx="15" cy="12" r="5.5"/>',valore:valoreMant,corpo:corpoMant},
  {k:'naspi',nome:'NASpI',ico:'<rect class="f" x="3.5" y="8" width="17" height="11.5" rx="2.5"/><path d="M9 8V6.2A1.7 1.7 0 0 1 10.7 4.5h2.6A1.7 1.7 0 0 1 15 6.2V8M3.5 13h17"/>',valore:c=>c.V.naspi?'segnata':'',corpo:c=>corpoNaspi730(c.y)},
  {k:'fondo',nome:'Fondo pensione',ico:'<path class="f" d="M7 3h10v3a5 5 0 0 1-5 5.5A5 5 0 0 1 7 6zM7 21h10v-3a5 5 0 0 0-5-5.5A5 5 0 0 0 7 18z"/><path d="M5 3h14M5 21h14"/>',valore:c=>!c.F?'':c.F.manca?'da completare':c.F.fuori?(c.M.fondo?eur(c.M.fondo):''):'già in busta',corpo:corpoFondo}];
function dati(y){const X=raccolta730(y),V=voci730(y);return {y,X,V,F:fondo730(y),A:mant730(y),M:TasseCalc.menoTasse730(X)};}
function nota(c){const M=c.M,voci=M.san||M.altre||M.fam||M.fondo||M.colf||M.mant||M.bad||M.casa,perso=r2(M.perso+M.S.casa.persa);
  if(!M.S.R)return 'Per la stima serve almeno un reddito: segna un lavoro, una pensione o dei compensi.';
  if(perso>0)return `Le tue tasse arrivano a zero: ${eur(perso)} ${M.fondo||M.colf||M.mant?'':'di detrazioni '}non si possono recuperare.`;
  if(M.extra>.5)return `Stima. Comprende ${eur(M.extra)} in più fra trattamento integrativo e addizionali.`;
  if(c.V.familiari.length&&M.inBusta)return 'Stima. I familiari li conta già la busta paga.';
  return voci?'Stima.':'Aggiungi quello che il datore di lavoro o l’INPS non conoscono.';}
const classeTot=v=>v>=10000?'lunga2':v>=1000?'lunga':'',cifraTot=v=>`<span>${eur(v).replace(/\s*€$/,'')}</span> <i>€</i>`;
const sommaTx=t=>t||'<span aria-hidden="true">—</span><span class="vh">niente</span>',sommaCl=t=>'sum'+(/^\d/.test(t)?'':' nessuna');
function testata(c){const v=Math.max(0,c.M.meno),b=$('p7Tot');b.className=classeTot(v);b.innerHTML=cifraTot(v);$('p7Nota').textContent=nota(c);}
window.renderPer730=function(){const box=$('detrBody');if(!box||!window.StipCalc||!StipCalc.altre730)return;const y=anno();let c;
  try{c=dati(y);}catch(e){console.warn('Soldirini:',e);box.innerHTML='<p class="muted">Non riesco a fare la stima. Riprova più tardi.</p>';return;}
  const v=Math.max(0,c.M.meno),st=foldState();
  box.innerHTML=`<h2 class="p7tit" id="p7Tit" tabindex="-1">Per il 730 · ${y}</h2>
    <div class="p7tot"><span class="et">Tasse in meno col 730</span><b id="p7Tot" class="${classeTot(v)}">${cifraTot(v)}</b><small id="p7Nota">${nota(c)}</small></div>
    <div class="p7righe">${SEZIONI.map(s=>{const t=s.valore(c),id='detr:'+s.k;return `<details class="card fold" data-fold="${id}" data-p7="${s.k}"${st[id]?' open':''}><summary><span class="srTondo" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${s.ico}</svg></span><span class="st">${s.nome}</span><span class="${sommaCl(t)}">${sommaTx(t)}</span></summary><div class="fbody">${s.corpo(c)}</div></details>`;}).join('')}</div>`;};
// la riga di Tasse (tasse.js): il totale, o «Nessuna» se non c'è ancora niente
window.riga730=function(y){let t='';try{const c=dati(y),v=c.M.meno;t=v>0?eur(v):(c.V.sanTot>0||c.V.altre||c.V.familiari.length||c.V.naspi||c.V.colf||c.V.casa||c.V.mant||c.F)?'—':'';}catch(e){t='';}
  return `<button type="button" class="card vai730" id="per730" data-apri730><span class="st">Per il 730 · ${y}</span><span class="sum${/^\d/.test(t)?'':' nessuna'}">${t||'Nessuna'}</span></button>`;};

// ---------- andata e ritorno ----------
let dove=0;
window.vai730=function(){if(tab==='detr')return;dove=tab==='tas'?scrollY:0;tab='detr';chiudiSheets();render();scrollTo(0,0);history.pushState({sub:'detr'},'');
  const t=$('p7Tit');if(t)t.focus({preventScroll:true});};
window.lascia730=function(){if(history.state&&history.state.sub==='detr')history.back();else{tab='tas';render();tornato();}};
function tornato(){scrollTo(0,dove);const r=$('per730');if(r)r.focus({preventScroll:true});}
let era='';addEventListener('popstate',()=>{if(era==='detr'&&tab==='tas')tornato();era=tab;});
const _render=render;render=function(){const r=_render.apply(this,arguments);if(tab==='detr')era='detr';return r;};

// ---------- foglio «Spesa da detrarre» ----------
let ed=null;
const pronta=e=>!!TasseCalc.altraPulita(e);
function conLista(y,L){const T=Object.assign({},tasseImp(y),{altre:L});const X=raccolta730(y);X.dati.altre=TasseCalc.per730(T,{n:0,tot:0}).altre;return StipCalc.stima730(X.dati);}
function disegna(){const e=ed,y=anno(),t=e.tipo,V=StipCalc.valori730(y);let h='';
  if(e.nuova)h+=`${dom('Che spesa è')}<div class="spcats">${Object.entries(TIPI).filter(([k])=>t?t===k:!UNICI.includes(k)||!lista(y).some(l=>l.tipo===k)).map(([k,n])=>pill('altipo',k,t===k,n)).join('')}${t?pill('alcambia','1',false,'Cambia'):''}</div>`;
  if(t==='mutuo')h+=dom('Quando hai firmato il mutuo?')+`<div class="spcats">${[['21','Fino al 2021'],['24','2022-2024'],['25','Dal 2025']].map(([k,n])=>pill('alquando',k,e.quando===k,n)).join('')}</div>`
    +dom('Di chi è il mutuo?')+`<div class="spcats">${pill('almeta','0',!e.meta,'Solo mio')}${pill('almeta','1',e.meta,'In due')}</div>${e.meta?`<p class="muted sm">Scrivi solo la tua metà degli interessi. Per te contano fino a ${euro0(V.mutuo/2)}.</p>`:''}`;
  if(t==='dona')h+=dom('A chi hai donato?')+`<div class="spcats">${Object.entries(ENTI).map(([k,n])=>pill('alente',k,e.ente===k,n)).join('')}</div>`;
  if(t==='assic'&&ed.alto)h+=dom('Quando hai firmato la polizza?')+`<div class="spcats">${pill('alquando','24',e.quando!=='25','Fino al 2024')}${pill('alquando','25',e.quando==='25','Dal 2025')}</div>`;
  if(t==='affitto'){h+=dom('Che contratto hai?')+`<div class="spcats">${Object.entries(CONTR).map(([k,n])=>pill('alcontratto',k,e.contratto===k,n)).join('')}</div>`;
    if(e.contratto){const A=V.affitto;h+=`<p class="muted sm">${{libero:'Il contratto di 4 anni più 4. L’importo è fisso e dipende dal reddito.',conc:'Il contratto a canone concordato, di 3 anni più 2. L’importo è fisso e dipende dal reddito.',giovani:`Vale per i primi 4 anni di contratto, se vivi in una casa diversa da quella dei genitori: il ${A.giovani.perc}% dell’affitto, tra ${eur(A.giovani.min)} e ${euro0(A.giovani.max)}.`,trasf:'Vale per 3 anni, se per lavoro hai spostato la residenza ad almeno 100 km e in un’altra regione.'}[e.contratto]}</p>`
      +dom(`Mesi in affitto nel ${y}`)+`<div class="stepper"><button type="button" class="btn ghost sm" data-almesi="-1" aria-label="Un mese in meno">−</button><b id="altreMesi" aria-live="polite">${e.mesi}</b><button type="button" class="btn ghost sm" data-almesi="1" aria-label="Un mese in più">+</button></div>`
      +dom('A chi è intestato?')+`<div class="spcats">${pill('almeta','0',!e.meta,'Solo a me')}${pill('almeta','1',e.meta,'In due')}</div>`;}}
  if(t&&(t!=='affitto'||e.contratto==='giovani'))h+=`<label>${(CAMPO[t]||(z=>`Spesa del ${z} (€)`))(y)}<input inputmode="decimal" id="altreImp" value="${esc(e.testo||'')}" placeholder="0,00" autocomplete="off"></label>`;
  if(AIUTO[t])h+=`<p class="muted sm" style="margin-top:2px">${AIUTO[t](V)}</p>`;
  if(t==='dona'&&e.ente){const d=V.dona[e.ente];h+=`<p class="muted sm" style="margin-top:2px">Detrazione del ${d[0]}%, fino a ${euro0(d[1])}. Il tipo di ente è scritto sulla ricevuta.</p>`;}
  $('altreBody').innerHTML=h+'<div id="altreAnt" aria-live="polite"></div>';$('altreDel').hidden=!!e.nuova;anteprima();}
function anteprima(){const e=ed,y=anno(),ok=pronta(e);$('altreSave').disabled=!ok;let h='';
  if(ok){const L=lista(y),S=conLista(y,e.nuova?L.concat(e):L.map(l=>l.id===e.id?e:l)),o=S.altre&&S.altre.righe.find(r=>r.id===e.id),V=StipCalc.valori730(y);
    if(o){h=`<div class="kv big" style="margin-top:14px"><span>Detrazione stimata</span><b>${eur(o.detr)}</b></div>`;
      if(!o.detr&&e.tipo==='affitto')h+=`<p class="muted sm">Con il tuo reddito questa detrazione non spetta: il limite è ${eur(e.contratto==='giovani'?V.affitto.s1:V.affitto.s2)}.</p>`;
      if(!o.detr&&e.tipo==='vet')h+=`<p class="muted sm">Sotto ${eur(V.vetFranchigia)} non c’è detrazione.</p>`;
      if(o.dentro!=null&&o.dentro<o.conta)h+=`<p class="muted sm">Con il tuo reddito c’è un limite alle spese: di questa contano ${eur(o.dentro)}.</p>`;}}
  $('altreAnt').innerHTML=h;}
function apri(id){const y=anno(),x=id?lista(y).find(l=>l.id===id):null;if(id&&!x)return;let alto=false;try{alto=StipCalc.stima730(raccolta730(y).dati).Rd>75000;}catch(e){}
  ed=x?Object.assign({},x,{testo:x.imp?eur(x.imp).replace(/\s*€$/,''):'',alto}):{id:uid(),tipo:'',imp:0,mesi:12,meta:false,nuova:true,alto};
  $('altreTit').textContent=x?TIPI[x.tipo]:'Spesa da detrarre';disegna();$('altreModal').hidden=false;document.body.classList.add('noscroll');}
function chiudi(){$('altreModal').hidden=true;ed=null;if([...document.querySelectorAll('.modal')].every(m=>m.hidden))document.body.classList.remove('noscroll');}
function salva(){const o=ed&&TasseCalc.altraPulita(ed);if(!o)return;
  salva730(T=>{const L=Array.isArray(T.altre)?T.altre.slice():[],i=L.findIndex(l=>l&&l.id===o.id);if(i>=0)L[i]=o;else L.push(o);T.altre=L;});chiudi();toast('✓ Spesa salvata.');}
async function togli(){const e=ed;if(!e||e.nuova||!await conferma('Togliere questa spesa?','Togli','danger'))return;
  salva730(T=>{T.altre=(Array.isArray(T.altre)?T.altre:[]).filter(l=>l&&l.id!==e.id);});chiudi();toast('Spesa tolta.');}

$('altreBody').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b||!ed)return;const d=b.dataset;
  if(d.altipo)ed.tipo=d.altipo;else if(d.alcambia)ed={id:ed.id,tipo:'',imp:0,mesi:12,meta:false,nuova:true,alto:ed.alto};
  else if(d.alquando)ed.quando=d.alquando;else if(d.alente)ed.ente=d.alente;else if(d.alcontratto)ed.contratto=d.alcontratto;
  else if(d.almeta)ed.meta=d.almeta==='1';else if(d.almesi)ed.mesi=Math.max(1,Math.min(12,ed.mesi+ +d.almesi));else return;
  const k=Object.keys(d).find(x=>/^al/.test(x)),v=d[k];disegna();const n=$('altreBody').querySelector(`[data-${k}="${v}"]`);if(n)n.focus({preventScroll:true});});
$('altreBody').addEventListener('input',e=>{if(e.target.id!=='altreImp'||!ed)return;ed.testo=e.target.value;ed.imp=TasseCalc.itNumParse(ed.testo);anteprima();});
$('altreSave').onclick=salva;$('altreDel').onclick=togli;$('altreClose').onclick=chiudi;
$('altreModal').addEventListener('click',e=>{if(e.target.id==='altreModal')chiudi();});
$('detrBody').addEventListener('click',e=>{const q=s=>e.target.closest(s);let b;
  if((b=q('[data-altra]')))return apri(b.dataset.altra);if(q('[data-altranuova]'))return apri(null);
  if((b=q('[data-altrefigli]'))){const d=+b.dataset.altrefigli,W=voci730(anno()),V=W.altre||W.casa;if(!V)return;const n=Math.max(0,Math.min(20,V.figli+d));
    salva730(T=>{T.figliCarico=n;});const x=$('detrBody').querySelector(`[data-altrefigli="${d}"]`);if(x&&!x.disabled)x.focus({preventScroll:true});}});
$('detrBody').addEventListener('change',async e=>{const t=e.target,y=anno();
  if(t.dataset.co){const v=salvaColf(t.dataset.co,t.value);t.value=cifra(v);return;}
  if(t.dataset.ma730){t.value=cifra(salvaMant(t.dataset.ma730,t.value));return;}
  if(t.id==='coBad'){const on=t.checked;if(on&&window.primaSpuntaSan)primaSpuntaSan('I dati sulla salute'); // 03 CB-2: lo stesso avviso delle spese sanitarie, una volta sola
    salva730(T=>{const o=TasseCalc.colfPulita(T.colf)||{on:true};if(on)o.bad=true;else{delete o.bad;delete o.stip;}T.colf=o;});}
  else if(t.id==='coOn'){if(!t.checked){const o=TasseCalc.colfPulita(tasseImp(y).colf);if(o&&Object.keys(o).length>1&&!await conferma(`Togliere colf e badante del ${y}?`,'Togli','danger')){t.checked=true;return;}}
    salva730(T=>{if(t.checked)T.colf={on:true};else delete T.colf;});}
  else return;const x=$(t.id);if(x)x.focus({preventScroll:true});});
$('detrBody').addEventListener('change',e=>{if(e.target.id!=='altreDis')return;const on=e.target.checked;if(on&&window.primaSpuntaSan)primaSpuntaSan('I dati sulla salute');salva730(T=>{T.figliDis=on;});const x=$('altreDis');if(x)x.focus({preventScroll:true});});
// ---------- 73 · foglio «Bonus casa» ----------
let cs=null;
// anno della spesa: scritto per «altro»; per gli altri si ricava dall'ultima rata, tranne in una voce accorciata che non cambia
const spesaCasa=()=>cs.tipo==='altro'||cs.id&&cs.tipo===cs.tipo0&&+anno()+cs.anni-1===cs.fino?+cs.spesa||0:0;
const perCasa=()=>({tipo:cs.tipo,fino:+anno()+cs.anni-1,spesa:spesaCasa()});
const finoTx=()=>cs.anni===1?'Questa è l’ultima rata.':`Ultima rata nel ${+anno()+cs.anni-1}. Ogni anno il conto scende da solo.`;
function casaPerc(){const P=cs.alto?TasseCalc.casaPercentuali(perCasa()):[];if(!P.length)return '';const ora=P.includes(cs.perc)?cs.perc:50;
  return dom('Che percentuale di detrazione hai?')+`<div class="spcats">${P.map(p=>pill('casaperc',p,ora===p,p+'%')).join('')}</div><p class="muted sm">Con il tuo reddito c’è un limite alle spese: la percentuale serve a contare questa.</p>`;}
function casaDisegna(){const e=cs,y=+anno();let h=dom('Che bonus è')+`<div class="spcats">${Object.entries(CASA).map(([k,n])=>pill('casatipo',k,e.tipo===k,n)).join('')}</div>`;
  if(e.tipo)h+=`<label style="margin-top:12px">Rata del ${y} (€)<input inputmode="decimal" id="casaRata" value="${esc(e.testo)}" placeholder="0,00" autocomplete="off"></label>
    <p class="muted sm" style="margin-top:2px">Quanto togli dalle tasse in un anno, non quanto hai speso. La trovi nel prospetto di liquidazione del 730 dell’anno scorso o nella precompilata.</p>
    <p class="muted" style="font-size:12px;margin-top:4px">Esempio: 10.000 € di spesa al 50% fanno 500 € l’anno per 10 anni.</p>
    <p class="warn sm" id="casaAlta" role="status" hidden></p>
    ${dom(`Anni che restano, compreso il ${y}`)}<div class="stepper"><button type="button" class="btn ghost sm" data-casaanni="-1" aria-label="Un anno in meno">−</button><b id="casaAnni" aria-live="polite">${e.anni}</b><button type="button" class="btn ghost sm" data-casaanni="1" aria-label="Un anno in più">+</button></div>
    <p class="muted sm" id="casaFino">${finoTx()}</p>
    ${e.tipo==='altro'?`<label style="margin-top:12px">Anno della spesa<input inputmode="numeric" id="casaSpesa" maxlength="4" value="${esc(e.spesa||'')}" placeholder="es. 2023" autocomplete="off"></label>`:''}
    <div id="casaPerc">${casaPerc()}</div>
    <p class="muted sm">Scrivi solo la tua parte, se il bonus è diviso con altri. Niente rata se hai avuto lo sconto in fattura o ceduto il credito.</p>`;
  $('casaBody').innerHTML=h;$('casaErr').hidden=true;$('casaSave').disabled=!e.tipo;casaAlta();}
function casaAlta(){const m=$('casaAlta');if(!m)return;const v=TasseCalc.itNumParse(cs.testo),t=CASA_ALTA[cs.tipo],su=!!t&&v>t;m.hidden=!su;m.textContent=su?'È una cifra alta per una rata: controlla di non aver scritto tutta la spesa.':'';}
function apriCasa(id){const y=+anno(),x=id?(Array.isArray(impost().bonusCasa)?impost().bonusCasa:[]).map(b=>TasseCalc.casaPulita(b)).find(b=>b&&b.id===id):null;if(id&&!x)return;
  let alto=false;try{alto=StipCalc.stima730(raccolta730(String(y)).dati).Rd>75000;}catch(e){}
  cs=x?Object.assign({},x,{anni:x.fino-y+1,testo:cifra(x.rata),tipo0:x.tipo,alto}):{id:'',tipo:'',anni:10,testo:'',spesa:'',alto};
  casaDisegna();$('casaDel').hidden=!x;$('casaModal').hidden=false;document.body.classList.add('noscroll');}
function chiudiCasa(){$('casaModal').hidden=true;cs=null;if([...document.querySelectorAll('.modal')].every(m=>m.hidden))document.body.classList.remove('noscroll');}
function scriviCasa(fn){const I=impost();I.bonusCasa=fn(Array.isArray(I.bonusCasa)?I.bonusCasa.slice():[]);if(!I.bonusCasa.length)delete I.bonusCasa;I.updatedAt=Date.now();changed();renderPer730();}
function errCasa(t,campo){$('casaErr').textContent=t;$('casaErr').hidden=false;$(campo).focus();}
function salvaCasa(){const e=cs,y=+anno();if(!e||!e.tipo)return;const rata=TasseCalc.itNumParse(e.testo),fino=y+e.anni-1;
  if(!(rata>0&&rata<1e7))return errCasa('Scrivi quanto vale la rata di quest’anno.','casaRata');
  if(e.tipo==='altro'&&!(/^\d{4}$/.test(e.spesa)&&+e.spesa>=2010&&+e.spesa<=y))return errCasa('Scrivi l’anno in cui hai pagato i lavori.','casaSpesa');
  scriviCasa(L=>{const i=L.findIndex(b=>b&&b.id===e.id),o=TasseCalc.casaPulita({id:e.id||uid(),tipo:e.tipo,rata,spesa:spesaCasa(),perc:e.perc,da:Math.max(i>=0?Math.min(+L[i].da,y):y,fino-9),fino});
    if(i>=0)L[i]=o;else L.push(o);return L;});chiudiCasa();toast('✓ Bonus casa salvato.');}
async function togliCasa(){const e=cs,y=+anno();if(!e||!e.id)return;const prima=e.da<y;
  const v=await ask('Togliere questo bonus?',[{t:'Annulla',v:'',cls:'ghost'},...(prima?[{t:`Dal ${y} in poi`,v:'poi'}]:[]),{t:prima?'Da tutti gli anni':'Togli',v:'tutto',cls:'danger'}]);if(!v)return;
  scriviCasa(L=>v==='poi'?L.map(b=>b&&b.id===e.id?Object.assign({},b,{fino:y-1,spesa:StipCalc.annoSpesaCasa(b)}):b):L.filter(b=>b&&b.id!==e.id));chiudiCasa();toast('Bonus tolto.');}
$('casaBody').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b||!cs)return;const d=b.dataset;
  if(d.casatipo){cs.tipo=d.casatipo;casaDisegna();$('casaBody').querySelector(`[data-casatipo="${d.casatipo}"]`).focus({preventScroll:true});}
  else if(d.casaanni){cs.anni=Math.max(1,Math.min(10,cs.anni+ +d.casaanni));$('casaAnni').textContent=cs.anni;$('casaFino').textContent=finoTx();$('casaPerc').innerHTML=casaPerc();}
  else if(d.casaperc){cs.perc=+d.casaperc;$('casaPerc').innerHTML=casaPerc();$('casaPerc').querySelector(`[data-casaperc="${d.casaperc}"]`).focus({preventScroll:true});}});
$('casaBody').addEventListener('input',e=>{if(!cs)return;if(e.target.id==='casaRata'){cs.testo=e.target.value;casaAlta();}else if(e.target.id==='casaSpesa'){cs.spesa=e.target.value.trim();$('casaPerc').innerHTML=casaPerc();}});
$('casaSave').onclick=salvaCasa;$('casaDel').onclick=togliCasa;$('casaClose').onclick=chiudiCasa;
$('casaModal').addEventListener('click',e=>{if(e.target.id==='casaModal')chiudiCasa();});
$('detrBody').addEventListener('click',e=>{const b=e.target.closest('[data-casa]');if(b)apriCasa(b.dataset.casa);else if(e.target.closest('[data-casanuovo]'))apriCasa(null);});
if(tab==='tas'||tab==='detr')render();
})();
