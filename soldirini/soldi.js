'use strict';
// ================= Soldirini v18 · soldi rimanenti, pagamenti fissi, occhio, calendari, scorrimento, backup =================
(function(){
const num=v=>leggiNumero(v)??0; // 24c.6 (P2): importi scritti a mano all'italiana (numeri.js)
const numP=v=>leggiNumeroPunto(v)??0; // 24c.6: campi type="number" (giorni, rate, mesi, percentuale): punto decimale, come prima
const FX=()=>D().fissi||(D().fissi={});
const fissi=()=>Object.values(FX()).filter(f=>!f.deleted).sort((a,b)=>(+a.giorno||0)-(+b.giorno||0)||a.nome.localeCompare(b.nome));
const FCAT=[['netflix','🎬','Netflix'],['disney','✨','Disney+'],['mutuo','🏠','Mutuo'],['rata','💳','Rata'],['abbonamento','📱','Abbonamento'],['utenze','💡','Utenze'],['altro','•','Altro']];
// 24c.20 (D-180): Netflix e Disney+ non sono più tra le scelte pronte (le crea l'utente con «Altro»); restano in FCAT solo perché
// le uscite già salvate con 'netflix'/'disney' si vedano ancora con il loro nome e la loro icona (D-117, niente riscritto).
const FCAT_PRONTE=FCAT.filter(c=>!['netflix','disney','altro'].includes(c[0])),FCAT_ALTRO=FCAT[FCAT.length-1];
window.FCAT_PRONTE=[...FCAT_PRONTE,FCAT_ALTRO]; // per il controllo dei nomi doppi in scelte.js
// categoria di un'uscita: le scelte proprie ('sc:<id>') da scelte.js, con la copia salvata nella voce come riserva
const fcat=(k,x)=>(window.Scelte&&Scelte.cat(k,x))||FCAT.find(c=>c[0]===k)||FCAT_ALTRO;
// chip: scelte pronte, poi le scelte proprie, poi «Altro» sempre ultima; sotto, «Modifica» e «Togli» se è scelta una propria (02 §2.1-§2.3)
const chipsFissi=(sel,attr)=>[...FCAT_PRONTE.map(c=>`<button type="button" class="chip ${sel===c[0]?'on':''}" data-${attr}="${c[0]}" aria-pressed="${sel===c[0]}">${c[1]} ${c[2]}</button>`),
  window.Scelte?Scelte.chips('fissi',sel,attr):'',`<button type="button" class="chip ${sel==='altro'?'on':''}" data-${attr}="altro" aria-pressed="${sel==='altro'}">${FCAT_ALTRO[1]} ${FCAT_ALTRO[2]}</button>`,
  window.Scelte?Scelte.azioni('fissi',sel):''].join('');
// copia di nome e icona della scelta propria nella voce salvata (si toglie se la categoria non è più una scelta propria)
const conCopia=(o,cat)=>{const c=window.Scelte?Scelte.copia(cat):{};if(c.catNome)Object.assign(o,c);else{delete o.catNome;delete o.catIco;}return o;};
// tocco su un chip delle uscite fisse: m = {cat, set(cat), nome, imp, giorno, ridisegna} del modulo (impostazioni o Nuova attività)
function toccaFisso(b,attr,m){const scmod=b.closest('[data-scmod]'),sctogli=b.closest('[data-sctogli]');
  if(scmod){Scelte.apri('fissi',scmod.dataset.scmod,()=>{m.ridisegna();});return;}
  if(sctogli){Scelte.togli(sctogli.dataset.sctogli,()=>{m.set('');m.ridisegna();});return;}
  const k=b.dataset[attr];const prima=fcat(m.cat())[2];m.set(k);
  const sc=k.startsWith('sc:')&&window.Scelte?Scelte.prendi(k.slice(3)):null;
  const n=$(m.nome);if(!n.value.trim()||n.value===prima)n.value=sc?sc.nome.trim():'';
  if(sc){if(sc.importo&&!$(m.imp).value.trim())$(m.imp).value=(Math.round(+sc.importo*100)/100).toFixed(2).replace('.',',');if(sc.giorno&&!$(m.giorno).value.trim())$(m.giorno).value=sc.giorno;}
  m.ridisegna();
  if(k==='altro'&&window.Scelte)Scelte.apri('fissi',null,id=>{const c=document.createElement('button');c.dataset[attr]='sc:'+id;toccaFisso(c,attr,m);});}
const addMese=(ym,n)=>{const d=new Date(+ym.slice(0,4),+ym.slice(5)-1+n,1);return `${d.getFullYear()}-${pad(d.getMonth()+1)}`;};
// 24.1: "dal" e "al" arrivano anche da Drive: valgono solo se sono AAAA-MM validi (altrimenti come se mancassero)
const ymOk=v=>typeof v==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(v);
// 24c.42 · D-188 n. 16 (domanda 42 A, R-D2 di 03): rate valide solo se intere da 1 a 600 (altrimenti come senza rate); con le rate e
// senza un mese di inizio valido (file su Drive rovinato) l'uscita non conta in nessun mese e va in «Da controllare». Drive non cambia
const rateOk=f=>{const n=+f.rate;return Number.isInteger(n)&&n>=1&&n<=600;};
const senzaInizio=f=>rateOk(f)&&!ymOk(f.dal);
const fineFisso=f=>ymOk(f.al)?f.al:(rateOk(f)&&ymOk(f.dal)?addMese(f.dal,+f.rate-1):'');
const attivoNel=(f,ym)=>!senzaInizio(f)&&(!ymOk(f.dal)||ym>=f.dal)&&(!fineFisso(f)||ym<=fineFisso(f));
const giornoNel=(f,ym)=>{const n=new Date(+ym.slice(0,4),+ym.slice(5),0).getDate();return `${ym}-${pad(Math.min(n,Math.max(1,+f.giorno||1)))}`;};
window.fissiDel=ym=>fissi().filter(f=>attivoNel(f,ym)).map(f=>({f,data:giornoNel(f,ym)}));

// ---------- conti del mese: entrate − uscite ----------
// v24 (D-009, E-2): entrano solo le voci segnate "Entrato", nel mese della data di entrata (entrate.js).
// v24 (D-066, E-11): le uscite fisse del mese contano tutte dal primo giorno del mese (fTot); fAdd resta solo per "addebitata".
// D-067 (E-12): ogni mese è calcolato da solo, nessun saldo portato dai mesi prima.
const fissiMese=ym=>{const F=fissiDel(ym);const t=today();return {F,fTot:r2(F.reduce((a,x)=>a+importoUscita(x.f.importo),0)),fAdd:r2(F.filter(x=>x.data<=t).reduce((a,x)=>a+importoUscita(x.f.importo),0))};};
// 24c.14 (D-169): ogni "Metti da parte" conta come uscita e ogni "Prelevo dai risparmi" come entrata, nel mese della sua data.
// 24c.58 (Ste, 10/12/2026): vale sempre, la casella in Risparmi non c'è più (impost().salvaToglie, se c'è nei dati, non si legge).
// Movimenti con data non valida o importo non numero sono ignorati (dati da Drive). Tasse, CU e soglie non usano contiMese.
const salvaToglie=()=>true;
function risMese(ym){let messo=0,preso=0;if(!salvaToglie())return {messo,preso};
  for(const [k,m] of Object.entries(D().risparmi||{})){if(!k.startsWith('mv:')||!m||typeof m!=='object'||m.deleted||typeof m.data!=='string'||!m.data.startsWith(ym+'-')||!(window.Entrate&&Entrate.dataValida(m.data)))continue;
    const v=leggiNumero(m.importo);if(v==null||!isFinite(v)||!v)continue;if(v>0)messo+=v;else preso-=v;}
  return {messo:r2(messo),preso:r2(preso)};}
const mesiRisparmi=()=>salvaToglie()?Object.entries(D().risparmi||{}).filter(([k,m])=>k.startsWith('mv:')&&m&&!m.deleted&&typeof m.data==='string'&&window.Entrate&&Entrate.dataValida(m.data)&&leggiNumero(m.importo)).map(([,m])=>m.data.slice(0,7)):[];
function contiMese(ym,IDX){
  const I=(IDX||(window.Entrate?Entrate.indice():{}))[ym]||{lav:0,pen:0,prog:0}; // all'avvio entrate.js può non essere ancora caricato
  const {fAdd,fTot}=fissiMese(ym);
  const sp=r2((window.spesePersonali?spesePersonali(s=>meseSpesa(s)===ym):[]) // 24c.11 (D-152): mese in cui conta
    .reduce((a,s)=>a+importoUscita(s.importo),0)); // 24c.42 (R-D4): importo rovinato = 0
  const prog=r2(I.prog),lav={v:r2(I.lav),stima:false,ant:I.lavAnt||[],prima:I.lavPrima||[]}, /* 24c.61: stipendi entrati in anticipo (contano nel mese di paga) */pen={v:r2(I.pen),stima:false};
  const ext=r2(I.ext||0); // 24c.13 (D-074): entrate extra del mese (extra.js); mai nei conti fiscali
  const R=risMese(ym); // 24c.14 (D-169)
  // 24c.43 (D-188 n. 14, SS-2/SS-3 di 04): spese giornaliere contate = il più alto tra stima e segnate, solo le segnate nel mese
  // completo; senza stima = le segnate (stime.js). «Messi da parte» resta una riga a sé e non consuma la stima (SS-14)
  const S=window.Stime?Stime.contiSpese(ym,sp):{spStima:0,spContate:sp,spDaStima:false,completo:''};
  const entrate=r2(prog+lav.v+pen.v+ext+R.preso);const usciti=r2(fTot+S.spContate+R.messo);
  return {prog,lav,pen,ext,fAdd,fTot,fArrivo:r2(fTot-fAdd),sp,spStima:S.spStima,spContate:S.spContate,spDaStima:S.spDaStima,completo:S.completo,risMesso:R.messo,risPreso:R.preso,ris:r2(R.messo-R.preso),entrate,usciti,rimanenti:r2(entrate-usciti)};
}
// 24c.66 · M4 (scelta di Ste dell'11/12/2026, «Riga a parte, non contano»): nella vista Anno i totali delle CU dell'anno in una riga
// a parte. La CU ha solo i totali dell'anno: non entra nei soldi rimanenti, che contano i soldi mese per mese
function cellaCU(anno,y,cella){if(!anno)return '';const L=Object.values(D().cu||{}).filter(c=>c&&!c.deleted&&String(c.anno)===String(y));if(!L.length)return '';
  const n=v=>v===''||v==null?0:(+v||0);const R=r2(L.reduce((a,c)=>a+(c.tipo==='dipendente'?n(c.p1)+n(c.p2):n(c.p4)),0)),T=r2(L.reduce((a,c)=>a+(c.tipo==='dipendente'?n(c.p21):n(c.p9)),0));
  return cella(L.length===1?'Dalla Certificazione Unica':`Dalle ${L.length} Certificazioni Uniche`,eur(R),'lungo',`Guadagnato nel ${y}, con ${eur(T)} di tasse trattenute. Non conta nei soldi rimanenti.`,'').h();}
// vista Anno (E-13 a): anno in corso fino al mese in corso; anni passati tutti i 12 mesi; anni futuri nessun mese.
// fResto = uscite fisse dei mesi dopo quello in corso (riga "ancora da addebitare entro dicembre"), non contate.
function contiAnno(y){const T={prog:0,lav:0,pen:0,ext:0,risMesso:0,risPreso:0,ris:0,fAdd:0,fTot:0,sp:0,spContate:0,spDaStima:false,entrate:0,usciti:0,rimanenti:0,fResto:0,stima:false,penStima:false};
  const ora=today().slice(0,7),oy=+ora.slice(0,4);const ult=+y<oy?12:+y===oy?+ora.slice(5):0;T.mesi=ult;const I=window.Entrate?Entrate.indice():{};
  for(let m=1;m<=ult;m++){const c=contiMese(`${y}-${pad(m)}`,I);for(const k of ['prog','ext','risMesso','risPreso','ris','fAdd','fTot','sp','spContate','entrate','usciti','rimanenti'])T[k]+=c[k];T.lav+=c.lav.v;T.pen+=c.pen.v;
    if(c.spDaStima)T.spDaStima=true;} // 24c.43 (SS-10): mese per mese con le spese contate
  if(+y===oy)for(let m=ult+1;m<=12;m++)T.fResto+=fissiMese(`${y}-${pad(m)}`).fTot;
  for(const k in T)if(typeof T[k]==='number')T[k]=r2(T[k]);return T;}
window.contiMese=contiMese;window.contiAnno=contiAnno;window.salvaToglie=salvaToglie;
// 24c.11 (D-151): soldi rimasti nei mesi prima, a catena. Primo mese con dati: il più vecchio tra spese (mese in cui contano),
// entrate segnate e inizio delle uscite fisse. X = somma dei rimanenti (contiMese) di ogni mese da lì fino al mese prima di ym.
const meseDopo=m=>{let y=+m.slice(0,4),n=+m.slice(5)+1;if(n>12){n=1;y++;}return `${y}-${pad(n)}`;};
function primoMeseConDati(){let p=null;const min=m=>{if(ymOk(m)&&(!p||m<p))p=m;};
  if(window.spesePersonali)for(const s of spesePersonali(()=>true))min(meseSpesa(s));
  if(window.Entrate)for(const m of Object.keys(Entrate.indice()))min(m);
  for(const f of fissi())min(f.dal);
  for(const m of mesiRisparmi())min(m); // 24c.14 (D-169): con la scelta accesa anche i risparmi sono dati del mese
  return p;}
// 24c.12 (D-157): "Inizia i conti da" (impost().contiDa): la somma parte da quel mese (o dal primo mese con dati, se è dopo);
// nel mese scelto e prima la sezione non c'è. I mesi prima restano nell'app.
const contiDa=()=>{const v=impost().contiDa;return ymOk(v)?v:null;};
function inizioConti(){const p=primoMeseConDati(),d=contiDa();return d&&(!p||d>p)?d:p;}
// 24c.14 (P6 di 03): il giro parte al massimo 1.200 mesi prima del mese guardato e arriva sempre fino al mese prima.
// Prima partiva dal primo mese con dati e si fermava dopo 1.200 mesi: con una data molto vecchia (es. "dal 1900-01")
// sommava i mesi sbagliati. Nessuna soglia di data (la domanda 80 aspetta l'utente).
const meseIndietro=(m,k)=>{const t=(+m.slice(0,4))*12+(+m.slice(5))-1-k;return `${Math.floor(t/12)}-${pad(t%12+1)}`;};
const inizioGiro=ym=>{const p=inizioConti();if(!p||p>=ym)return null;const lim=meseIndietro(ym,1200);return p<lim?lim:p;};
function rimastiPrima(ym){const p=inizioGiro(ym);if(!p)return null; // nessun mese prima da contare: la sezione non c'è
  const I=window.Entrate?Entrate.indice():{};let x=0,m=p;
  // 24c.43 (SS-12): ogni mese porta i suoi «Soldi rimanenti», con la stima se non è completo (decisione Q in stime.js)
  while(m<ym){const c=contiMese(m,I);x+=window.Stime?Stime.perCatena(c):c.rimanenti;m=meseDopo(m);}
  return r2(x);}
// 24c.43 (SS-12, riga d'aiuto): mesi della catena contati con la stima
function mesiConStima(ym){const p=inizioGiro(ym);if(!p||!window.Stime||!Stime.STIMA_IN_CATENA)return [];const I=window.Entrate?Entrate.indice():{},out=[];let m=p;
  while(m<ym){if(contiMese(m,I).spDaStima)out.push(m);m=meseDopo(m);}return out;}
// 24c.14: frase grigia della sezione, testi definitivi di 02 (tornata 51, righe 5-8)
function fraseRimasti(ym){const S=inizioGiro(ym),E=mesePrima(ym),scelto=contiDa()&&contiDa()===inizioConti()&&S===inizioConti();
  const mn=m=>esc(monthName(m)),solo=esc(MESI[+ym.slice(5)-1]);
  const prima=S===E?(scelto?`Solo ${mn(E)}, come scelto in Impostazioni → Aspetto.`:`Solo ${mn(E)}, il primo mese con dati.`)
    :`Somma dei mesi da ${mn(S)} a ${mn(E)}${scelto?', come scelto in Impostazioni → Aspetto':''}.`;
  return `${prima} Il numero grande in alto resta solo di ${solo}.`;}
window.rimastiPrima=rimastiPrima;
// 24c.43 (04 t85 SS-12, testo di 02 t86 A9): «Per N mesi conta la stima delle spese.»; il tocco porta al primo di quei mesi
function rigaStimaCatena(ym){const M=mesiConStima(ym);if(!M.length)return '';
  return `<button type="button" class="btn link stcatena" data-stvai="${M[0]}">${M.length===1?'Per 1 mese conta la stima delle spese.':`Per ${M.length} mesi conta la stima delle spese.`}</button>`;}

// ---------- riepilogo: in alto i soldi rimanenti, poi lavoro dipendente, rimborsi, ritenuta, pagamenti fissi ----------
// 24.2 (D-085): riquadro riducibile. Chiuso: soldi rimanenti, "Entrate · Uscite". Aperto: le caselle.
// 24c.4 (D-127, sostituisce "chiuso a ogni apertura" di D-085): aperto a ogni apertura dell'app e ogni volta che si torna
// al Riepilogo da un'altra scheda; toccandolo si chiude. Lo stato resta solo in memoria, non si salva.
let heroAperto=true;
// 33 (restyling R2, S1; D-127 superata): il riquadro non si apre e non si chiude più, i quadrati si vedono sempre
function heroStato(h){h.classList.add('aperto');}
const _renderRie18=renderRiepilogo;
renderRiepilogo=function(){_renderRie18();
  const anno=rieMode==='anno',y=cur.slice(0,4);const hero=$('rieTot').querySelector('.hero');if(!hero)return;
  const {tot}=anno?aggrega(y):riepilogo(cur);const FX=window.Fatture&&Fatture.attive()?Fatture:null;const daInc=r2(dovuti().filter(d=>!d.pag&&!(FX&&FX.coperto(d.key))).reduce((a,d)=>a+d.imp,0)+(FX?FX.totDaInc():0)); // v27 · P2a: fatture al posto dei loro compensi
  const C=anno?contiAnno(y):contiMese(cur);const nConf=window.EntrateExtra?EntrateExtra.daConf().length:0;const lavV=anno?C.lav:C.lav.v,penV=anno?C.pen:C.pen.v;
  // 24b.1 (D-098 punto 3): ogni casella del riquadro aperto porta alla sua pagina di dettaglio (data-vai = scheda)
  // al (24c.17): testo letto dal lettore di schermo al posto di "…, apri la pagina" (02, tornata 55)
  const cella=(t,v,cls='',nota='',pag='',al='')=>({h:c=>{const k=[cls,c,pag?'hcel':''].filter(Boolean).join(' '),dentro=`<small>${t}</small><b>${v}</b>${nota?`<small class="nota">${nota}</small>`:''}`;
    return pag?`<button type="button" class="${k}" data-vai="${pag}"${al?` aria-label="${esc(al)}"`:''}>${dentro}${al?'':`<span class="vh">, apri la pagina${/lungo/.test(k)?' Uscite fisse':''}</span>`}</button>`:`<div class="${k}">${dentro}</div>`;}});
  // vista Anno: resta "somma dei mesi da gennaio a …"; vista Mese senza "del mese" (D-085)
  const ora=today().slice(0,7);const sotto=!anno?'':+y<+ora.slice(0,4)?'somma dei mesi da gennaio a dicembre':+y===+ora.slice(0,4)?`somma dei mesi da gennaio a ${MESI[C.mesi-1]}`:'l’anno non è ancora iniziato';
  // 24b.2 (D-101): una casella compare solo se nel periodo mostrato ha un valore diverso da zero o qualcosa da mostrare
  // (stessa regola per tutte; per Lavoro dipendente e Pensione conta anche la voce del periodo: busta, cedolino, stima
  // o stipendio/pensione in arrivo, che stanno nella loro pagina). I calcoli non cambiano.
  const conVoce=tipo=>{if(!window.Entrate)return false;const fino=anno?(+y<+ora.slice(0,4)?y+'-12':ora):(cur<ora?cur:ora);
    return Entrate.voci(fino).some(v=>v.tipo===tipo&&(anno?v.ym.startsWith(y+'-'):(cur<=ora&&Entrate.mesePaga(v)===cur)||(cur===ora&&!v.ent&&Entrate.mesePaga(v)<=ora)));}; // 24c.46: mese in cui entra
  // 24c.1 (richiesta dell'utente confermata il 19/11, punto 4b): prima le entrate, poi le uscite in fondo
  // 24c.14 (D-168): una sola casella "Spese" = uscite fisse + spese giornaliere (lo stesso numero di "Uscite"); c'è se almeno una ha un valore
  // 24c.17 (02, tornata 55 §1.1 e §2.3): "Spese" senza nota, con l'aria-label delle due parti; "Messi da parte" oppure "Presi dai risparmi"
  const perL=anno?'nel '+cur.slice(0,4):'a '+MESI[+cur.slice(5)-1];
  // 24c.43 (02 t85 §1): spese giornaliere contate; con la stima l'etichetta «stima» e l'aria-label di 02
  const spT=r2(C.fTot+C.spContate),stimaE=C.spDaStima?' <span class="stima">stima</span>':'';
  const spL=C.spDaStima?`Spese ${anno?'del '+y:'di '+MESI[+cur.slice(5)-1]}: ${eur(spT)}, stimate.${C.fTot?` Uscite fisse ${eur(C.fTot)},`:''} spese giornaliere ${eur(C.spContate)} stimate. Apri le spese.`
    :`Spese ${perL}: ${eur(spT)}.${[['Uscite fisse',C.fTot],['spese giornaliere',C.spContate]].filter(x=>x[1]).map(x=>` ${x[0]} ${eur(x[1])}`).join(',')}. Apri le spese.`;
  const preso=C.risPreso>C.risMesso,risT=preso?'Presi dai risparmi':'Messi da parte',risV=eur(Math.abs(C.ris));
  const risN=preso?(C.risMesso?`messi da parte ${eur(C.risMesso)}`:''):(C.risPreso?`prelevati ${eur(C.risPreso)}`:'');
  const uscite=[C.spContate||C.fTot?cella('Spese',eur(spT)+stimaE,'','','dsp',spL):null,
    // 24c.14 (D-169): solo con la scelta accesa e se nel periodo c'è qualcosa
    C.risMesso||C.risPreso?cella(risT,risV,'',risN,'ris',`${risT} ${perL}: ${risV}${risN?', '+risN:''}. Apri i risparmi.`):null].filter(Boolean);
  // 24c.1 (02, tornata 27 §3): casella a 0,00 € che c'è solo per una voce in arrivo → nota "stipendio/pensione in arrivo", senza importo
  const inArrivo=t=>!anno&&cur===ora&&!!window.Entrate&&Entrate.voci(ora).some(v=>v.tipo===t&&!v.ent);
  // 24c.36 (02 TFR §1.3, T8): se l'unica voce in arrivo è il TFR di fine contratto, «TFR in arrivo»
  const tfrV=v=>!!(v.pr&&v.pr.st&&v.pr.st.tfrFine);
  // 24c.52 · punto 2 (piano di stabilizzazione, Ste: lo stipendio lo segna lei/lui con «È entrato»): la nota dice anche la cifra attesa,
  // così la casella non sembra uno stipendio di 0 €. I conti non cambiano: entra nei soldi rimanenti solo con «È entrato»
  const attesa=(t,ym)=>{const V=Entrate.voci(ym).filter(v=>v.tipo===t&&!v.ent&&Entrate.mesePaga(v)===ym&&v.pr&&v.pr.imp!=null);return V.length?r2(V.reduce((a,v)=>a+v.pr.imp,0)):0;};
  const notaArrivoLav=()=>{const V=Entrate.voci(ora).filter(v=>v.tipo==='lav'&&!v.ent&&Entrate.mesePaga(v)===ora);if(V.length&&V.every(tfrV))return 'TFR in arrivo';const x=attesa('lav',ora);return x?`${eur(x)} in arrivo`:'stipendio in arrivo';};
  // 24c.19 (D-185): mesi dopo quello di oggi (il mese mostrato, o quelli dell'anno mostrato) con turni o una stima: la casella c'è,
  // con la stima e la nota "stipendio previsto"/"pensione prevista". Solo da vedere: non entra nei soldi rimanenti né in Entrate
  // (D-009, D-071), che restano a 0 finché lo stipendio non è segnato entrato. Le caselle che c'erano già non cambiano.
  const futuri=!window.Entrate?[]:anno?Array.from({length:12},(_,i)=>`${y}-${pad(i+1)}`).filter(m=>m>ora):cur>ora?[cur]:[];
  // 24c.21 (D-187): la stima è calcolata con le regole di 04; solo le voci con un importo (oltre i 12 mesi da oggi non c'è, R-SP-9)
  const Vprev=t=>!futuri.length?[]:t==='lav'?Entrate.voci(futuri[futuri.length-1]).filter(v=>v.tipo==='lav'&&futuri.includes(Entrate.mesePaga(v))&&v.pr&&v.pr.imp!=null):futuri.map(m=>Entrate.voce('pen|'+m)).filter(v=>v&&v.pr&&v.pr.fonte);
  const previsto=t=>{const V=Vprev(t);return V.length?r2(V.reduce((a,v)=>a+(v.pr.imp??v.pr.lordo??0),0)):null;};
  const lavP=lavV||(lavori().length&&conVoce('lav'))?null:previsto('lav'),penP=penV||conVoce('pen')?null:previsto('pen');
  // nota della casella (02, tornata 63 §2.1 e regole grafiche §21): prima la mensilità, poi senza buste, dalla media, dal contratto
  const notaPrev=()=>{const VL=Vprev('lav');
    // 24c.36 (T8, T9): solo il TFR di fine contratto → «TFR · stima»; insieme a uno stipendio vince la nota dello stipendio
    if(VL.length&&VL.every(tfrV)){const imp=eur(r2(VL.reduce((a,v)=>a+(v.pr.imp||0),0)));
      return {n:'TFR · stima',a:'',full:VL.length===1?`${VL[0].l.nome||'Lavoro'}, ${perP}: TFR di fine contratto, ${imp}, stimato.`:`Lavoro dipendente, ${perP}: TFR di fine contratto, ${imp}, stimato.`};}
    const S=VL.map(v=>v.pr.st).filter(x=>x&&!x.tfrFine);const busta=VL.some(v=>v.pr.fonte==='busta');
    const casi=[['tred','previsto + tredicesima','stipendio previsto, con la tredicesima'],['mens','previsto + mensilità','stipendio previsto, con la quattordicesima'],
      ['senza','previsto · senza buste','stipendio previsto, stimato senza buste, con le regole generali'],['media','previsto · dalla media','stipendio previsto, stimato dalla media dei mesi con turni'],
      ['contr','previsto · dal contratto','stipendio previsto, stimato dal contratto']];
    const ha=k=>!anno&&S.some(x=>k==='tred'?x.mensilita.some(m=>m.tipo==='13'):k==='mens'?x.mensilita.some(m=>m.tipo==='14'):k==='senza'?x.aff.senzaBuste:k==='media'?x.base==='media':x.base==='contratto');
    // 24c.38 (02 t82 B4): mese con ore di cassa integrazione, dopo le mensilità in più e prima di «senza buste»
    const oreC=anno?0:S.reduce((a,x)=>a+(x.M&&x.M.cassa?x.M.cassa.ore:0),0);
    if(oreC>0&&!S.some(x=>x.mensilita.length))return {n:'previsto · con cassa',a:`stipendio previsto, stimato con ${oreC===1?'1 ora':nf(oreC,2)+' ore'} di cassa integrazione`};
    const c=casi.find(([k])=>k==='senza'?!busta&&S.length&&S.every(x=>x.aff.senzaBuste):ha(k));if(c)return {n:c[1],a:c[2]};
    // 24c.35 (02 t81 §1.3, §21): solo stage → «indennità prevista»; solo collaborazioni e sport → «compenso previsto»
    const T=S.map(x=>x.tipoRapporto||'dip');const nome=T.length&&T.every(t=>t==='stag')?'indennità prevista':T.length&&T.every(t=>t==='cococo'||t==='sport')?'compenso previsto':'stipendio previsto';
    return {n:nome,a:nome};};
  const perP=anno?cur.slice(0,4):MESI[+cur.slice(5)-1]+' '+cur.slice(0,4);
  const np=lavP!=null?notaPrev():null;
  // 24c.61 (Ste, 10/12/2026): lo stipendio entrato in anticipo conta nel mese di paga. Nel mese in cui è entrato la casella lo dice
  // («1.400,00 € entrati il 22/12, contano a gennaio»); nel mese di paga la nota dice quando è entrato («entrato il 22/12»)
  const ggmm=d=>`${d.slice(8,10)}/${d.slice(5,7)}`,nomeM=m=>MESI[+m.slice(5)-1].toLowerCase();
  const lavAnt=anno?[]:C.lav.ant,lavPrima=anno?[]:C.lav.prima;
  const notaAnt=()=>{const t=r2(lavAnt.reduce((a,x)=>a+x.imp,0));return lavAnt.length===1?`${eur(t)} entrati il ${ggmm(lavAnt[0].data)}, contano a ${nomeM(lavAnt[0].a)}`:`${eur(t)} entrati in anticipo, contano a ${nomeM(lavAnt[0].a)}`;};
  const notaPrima=()=>lavPrima.length===1?`entrato il ${ggmm(lavPrima[0].data)}`:'entrati in anticipo';
  const entrate=[lavV||lavAnt.length||(lavori().length&&conVoce('lav'))?cella('Lavoro dipendente',eur(lavV),'',lavAnt.length?notaAnt():lavPrima.length?notaPrima():!lavV&&inArrivo('lav')?notaArrivoLav():'','dlav'):
      lavP!=null?cella('Lavoro dipendente',eur(lavP),'',np.n,'dlav',np.full?np.full+' Apri il lavoro.':`Lavoro dipendente, ${perP}: ${eur(lavP)}, ${np.a}. Apri il lavoro.`):null,
    penV||conVoce('pen')?cella('Pensione',eur(penV),'',!penV&&inArrivo('pen')?(attesa('pen',ora)?`${eur(attesa('pen',ora))} in arrivo`:'pensione in arrivo'):'','pen'):
      penP!=null?cella('Pensione',eur(penP),'','pensione prevista','pen'):null,
    anno&&r2(tot.netto+tot.rimb)?cella('Incassato dai progetti',eur(r2(tot.netto+tot.rimb)),'','','dinc'):null, // 02 (Decisione 3): "Mese per mese (incassi)"
    // 24c.13 (D-074): entrate extra del periodo
    C.ext?cella('Entrate extra',eur(C.ext),'','','dinc'):null,
    // 24c.58 (Ste, 10/12/2026): «Ancora da incassare» non c'è più nel riquadro (la pagina resta). Restano le entrate della lista
    // movimenti da riconoscere (D-165), solo se ce ne sono: non contano finché l'utente non sceglie cosa sono, non devono perdersi
    nConf?cella('Entrate da confermare',eur(r2(EntrateExtra.daConf().reduce((a,x)=>a+(leggiNumero(x.importo)??0),0))),'',nConf===1?'1 entrata, non conta ancora':`${nConf} entrate, non contano ancora`,'dinc'):null, /* T58-5 di 02 */
    tot.rimb?cella('Rimborsi spese',eur(tot.rimb),'','','drim'):null,tot.rit?cella('Ritenuta d’acconto',eur(tot.rit),'','','drit'):null].filter(Boolean);
  const caselle=entrate.concat(uscite);
  // D-101: nessuna entrata nel periodo e nessuna casella delle entrate → la frase dell'utente (stile di 02, tornata 27 §1)
  const nessuna=!C.entrate&&!entrate.length?'<p class="nient" role="note"><span class="em" aria-hidden="true">🙁</span><span>Mi dispiace che non hai entrate</span></p>':'';
  // con due colonne, se l'ultima casella resta sola occupa tutta la larghezza (classe "dispari")
  // la frase sta nel posto delle entrate, prima delle uscite (varianti V4 e V5 del disegno dell'utente)
  const det=nessuna+caselle.map((c,i)=>c.h(i===caselle.length-1&&caselle.length%2?'dispari':'')).join('')+
    (anno&&C.fResto?cella('Uscite fisse ancora da addebitare entro dicembre',eur(C.fResto),'lungo','Non contate nei soldi rimanenti: dicembre non è ancora iniziato.','dfx').h():'')+
    cellaCU(anno,y,cella);
  // D-092: anche nella vista Anno il titolo è "Soldi rimanenti"; sotto zero il segno è "−" (02)
  // 33 (revisione R2 di 02, punto 1): con «Sei sotto di» la cifra va senza il meno; il colore e il titolo dicono già che è sotto zero
  const imp=eur(Math.abs(C.rimanenti));
  // 33 (restyling R2 §2.3 di 02, S1-S2): riquadro scuro fisso, «Ti restano» (sotto zero «Sei sotto di»), barra entrate/uscite;
  // le caselle diventano i quadrati sotto il riquadro (aspetto.js li mette al loro posto). Gli importi sono quelli di sempre
  const eV=r2(C.entrate-C.risPreso),uV=r2(C.usciti-C.risPreso),pU=eV+uV>0?Math.round(Math.max(0,uV)/(Math.max(0,eV)+Math.max(0,uV))*1000)/10:null;
  hero.innerHTML=`<div class="rim${C.rimanenti<0?' neg':''}"><small class="tit">${C.rimanenti<0?'Sei sotto di':'Ti restano'}</small>${sotto?`<small class="dm">${sotto}</small>`:''}<b>${imp}</b><div class="barra${pU==null?' vuota':''}" aria-hidden="true"><i style="width:${pU??0}%"></i></div><small class="det"><span class="e">Entrate ${eur(eV)}</span><span class="vh"> · </span><span class="u">Uscite ${eur(uV)}</span></small></div><div id="heroDet" class="heroDet">${det}</div>`;
  heroStato(hero);
  // 24c.11 (D-151): sezione "Rimasti dai mesi prima", solo nella vista Mese, sotto il riquadro e chiusa a ogni apertura (D-010).
  // Il numero grande resta solo del mese (D-067); qui si somma a catena quello che è rimasto nei mesi prima.
  if(!anno){const X=rimastiPrima(cur);if(X!=null){const s=v=>eur(v).replace(/^-/,'−'),T=r2(X+C.rimanenti);
    hero.insertAdjacentHTML('afterend',`<div class="cards" id="rieRim"><div class="card rimprima" data-fid="rimasti" data-sum="${s(X)}"><h3>Dai mesi prima</h3>
      <div class="kv"><span>Rimasti dai mesi prima</span><b>${s(X)}</b></div><div class="kv"><span>Soldi rimanenti di ${esc(MESI[+cur.slice(5)-1])}</span><b>${s(C.rimanenti)}</b></div>
      <div class="kv big"><span>Totale</span><b>${s(T)}</b></div><p class="muted sm">${fraseRimasti(cur)}</p>${rigaStimaCatena(cur)}</div></div>`);
    foldify($('rieRim'),'rie');}}
  // 24b.1 (D-098, 02 §2): la testata di ogni pagina mostra lo stesso importo della sua casella
  window.VALORI_RIE={dfx:C.fTot,dsp:spT,fx:C.fTot,sp:C.spContate,spStima:C.spDaStima,dlav:lavV,pen:penV,drim:tot.rimb,drit:tot.rit,dinc:daInc,inc:anno?r2(tot.netto+tot.rimb):0,mesi:C.mesi};
  // uscite fisse del mese (D-065: "Uscite fisse" ovunque; righe "addebitata il N" / "addebito il N")
  const box=$('rieFix'); // 24b.1 (D-098): nella pagina "Uscite fisse"
  const F=anno?[]:fissiDel(cur);
  if(!F.length&&!(anno&&fissi().length)){box.innerHTML='';return;}
  const t=today();
  box.innerHTML=anno?`<div class="card" data-fid="fissi" data-sum="− ${eur(C.fTot)}"><h3>💳 Uscite fisse ${y}</h3>${Array.from({length:12},(_,i)=>{const ym=`${y}-${pad(i+1)}`;const v=fissiMese(ym).fTot;
        return v?`<div class="kv"><span>${esc(monthName(ym))}${i+1>C.mesi?' <small class="muted">· non ancora contato</small>':''}</span><b>${eur(v)}</b></div>`:'';}).join('')}<div class="kv big"><span>${C.mesi===12?'Totale':C.mesi?'Totale fino a '+MESI[C.mesi-1]:'Totale'}</span><b>${eur(C.fTot)}</b></div></div>`
    :`<div class="card" data-fid="fissi" data-sum="− ${eur(C.fTot)}"><h3>💳 Uscite fisse</h3>${F.map(x=>{const c=fcat(x.f.cat,x.f);const ok=x.data<=t;return `<div class="kv"><span>${c[1]} ${esc(x.f.nome)} <small class="muted">· ${ok?'addebitata':'addebito'} il ${+x.data.slice(8)}</small></span>${importoUscita(x.f.importo)?`<b>${eur(importoUscita(x.f.importo))}</b>`:'<small class="warn">⚠ Controlla l’importo</small>'}</div>`;}).join('')}<div class="kv big"><span>Totale del mese</span><b>${eur(C.fTot)}</b></div></div>`;
  foldify(box,'fissi');
};

// ---------- pagamenti fissi: impostazioni ----------
// 24c.42 · D-188 n. 16 (domanda 42 A, R-D10): le uscite con un dato rovinato stanno in cima, nel gruppo «Da controllare»
const difettoFisso=f=>senzaInizio(f)?'⚠ Controlla: manca il mese di inizio, per ora non conta. Apri l’uscita e scegli il mese.':!importoUscita(f.importo)?'⚠ Controlla l’importo':'';
function renderFissi(){const L=fissi();$('foldFixSum').textContent=L.length?eur(r2(L.filter(f=>attivoNel(f,today().slice(0,7))).reduce((a,f)=>a+importoUscita(f.importo),0)))+'/mese':'';
  const riga=f=>{const c=fcat(f.cat,f);const fine=fineFisso(f),dif=difettoFisso(f);return `<button class="card prow fxr" data-fx="${esc(f.id)}"><span>${c[1]}</span><span class="tx"><b>${esc(f.nome)}</b><small>${importoUscita(f.importo)?eur(importoUscita(f.importo))+' il giorno '+(+f.giorno||1):''}${fine&&!dif?' · fino a '+esc(monthName(fine)):''}</small>${dif?`<small class="warn">${dif}</small>`:''}</span><span class="chev">›</span></button>`;};
  const K=L.filter(difettoFisso),V=L.filter(f=>!difettoFisso(f));
  // 24c.43 (02 t86 B14): con il gruppo «Da controllare» le altre hanno il titolo «Le altre uscite fisse»
  $('fixList').innerHTML=(K.length?`<p class="sm warn fxck">Da controllare</p>${K.map(riga).join('')}${V.length?'<p class="sm fxck fxaltre">Le altre uscite fisse</p>':''}`:'')+(V.map(riga).join('')||(K.length?'':'<p class="muted sm">Nessun pagamento fisso.</p>'));}
let fx=null;
function apriFisso(f){fx=f?clone(f):{id:uid(),cat:'',nome:'',importo:'',giorno:'',dal:today().slice(0,7),al:'',rate:'',nota:''};const isNew=!f;
  $('fxTit').textContent=isNew?'Nuova uscita fissa':'Uscita fissa';$('fxDel').hidden=isNew;
  $('fxNome').value=fx.nome;$('fxImp').value=fx.importo;$('fxGiorno').value=fx.giorno;$('fxDal').value=fx.dal;$('fxRate').value=fx.rate;$('fxAl').value=fx.al;$('fxNota').value=fx.nota||'';
  $('fxDur').value=fx.rate?'rate':fx.al?'al':'';durata();catChips();riquadroFine(isNew?null:f);$('fxModal').hidden=false;document.body.classList.add('noscroll');}
function catChips(){$('fxCats').innerHTML=chipsFissi(fx.cat,'fxc');}
function durata(){const d=$('fxDur').value;$('fxRateL').hidden=d!=='rate';$('fxAlL').hidden=d!=='al';}
function chiudiFisso(){$('fxModal').hidden=true;document.body.classList.remove('noscroll');}
function salvaFisso(){const nome=$('fxNome').value.trim()||fcat(fx.cat)[2];const imp=num($('fxImp').value);const g=Math.round(numP($('fxGiorno').value));
  if(!(imp>0)){toast('Scrivi l’importo.','err');vaiAlCampo('fxImp');return;}if(!(g>=1&&g<=31)){toast('Scrivi il giorno di addebito (1–31).','err');vaiAlCampo('fxGiorno');return;}
  const d=$('fxDur').value;fx.cat=fx.cat||'altro';conCopia(fx,fx.cat);Object.assign(fx,{nome,importo:String(r2(imp)),giorno:String(g),dal:$('fxDal').value||today().slice(0,7),rate:d==='rate'?String(Math.round(numP($('fxRate').value))||''):'',al:d==='al'?$('fxAl').value:'',nota:$('fxNota').value.trim(),deleted:false,updatedAt:Date.now()});
  FX()[fx.id]=fx;changed();chiudiFisso();render();toast('Uscita fissa salvata.');}
// 24.1 (D-073, D-076; regola D-072; testi di 02): "Termina" con l'ultimo giorno scelto (passato, oggi o futuro; di base oggi).
// Se l'addebito del mese di quel giorno cade entro quel giorno (29-31: giorno vero del mese, giornoNel), quel mese conta ancora (al = quel mese);
// altrimenti al = mese prima. I mesi prima non cambiano. Fine prima dell'inizio: errore (usa Elimina). Non allunga mai una fine che c'è già (P-1).
// Se toglie l'uscita da mesi già passati si può salvare, con l'avviso.
const giornoOk=v=>{if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const [y,m,g]=v.split('-').map(Number);const x=new Date(y,m-1,g);return x.getFullYear()===y&&x.getMonth()===m-1&&x.getDate()===g;};
function terminaCon(f,giorno){if(!giornoOk(giorno))return {err:'Scegli l’ultimo giorno.'};
  const m=giorno.slice(0,7),add=giornoNel(f,m),entro=add<=giorno,al=entro?m:addMese(m,-1),fine=fineFisso(f),da=addMese(al,1);
  if(ymOk(f.dal)&&al<f.dal)return {err:`È prima dell’inizio (${monthName(f.dal)}). Se l’avevi inserita per errore, usa Elimina.`};
  if(fine&&al>=fine)return {err:`Finisce già a ${monthName(fine)}: “Termina” può solo anticipare la fine.`};
  const ad=`L’addebito del ${+add.slice(8)} ${MESI[+m.slice(5)-1]}`;
  const frase=entro?`${ad} è entro questo giorno: conta ancora a ${esc(monthName(m))} e <b>non conta più da ${esc(monthName(da))}</b>.`
    :`${ad} è dopo questo giorno: <b>non conta più da ${esc(monthName(da))}</b>.`;
  // mesi già passati (prima del mese in corso) che perdono l'uscita
  const ult=addMese(today().slice(0,7),-1),fin=fine&&fine<ult?fine:ult;
  const avviso=da<=fin?(da===fin?`⚠ Cambiano i soldi rimanenti di ${monthName(da)} (già passato). Se è giusto, termina pure.`
    :`⚠ Cambiano i soldi rimanenti di ${monthName(da)} – ${monthName(fin)} (già passati). Se è giusto, termina pure.`):'';
  return {al,frase,avviso};}
function terminaControlla(){const f=FX()[fx&&fx.id];if(!f)return null;const T=terminaCon(f,$('tmData').value);
  if(T.err){$('tmMsg').textContent=T.err;$('tmMsg').className='sm err';}else{$('tmMsg').innerHTML=T.frase;$('tmMsg').className='sm';}
  $('tmPrima').hidden=!!T.err;$('tmAvv').textContent=T.avviso||'';$('tmAvv').hidden=!T.avviso;$('tmOk').disabled=!!T.err;return T;}
function terminaFisso(){const f=FX()[fx.id];if(!f)return;$('tmTit').textContent=`Termina “${f.nome}”`;$('tmData').value=today();terminaControlla();$('tmModal').hidden=false;}
function chiudiTermina(){$('tmModal').hidden=true;}
function salvaTermina(){const f=FX()[fx.id];const T=terminaControlla();if(!f||!T||T.err)return;
  f.al=T.al;f.rate='';f.updatedAt=Date.now();changed();chiudiTermina();chiudiFisso();render();toast(`✓ ${f.nome} terminata: conta fino a ${monthName(T.al)}.`);}
// riquadro nella finestra dell'uscita fissa: "Non la paghi più?" oppure, se ha già una fine, "Terminata: conta fino a …"
function riquadroFine(f){const fine=f&&fineFisso(f);$('fxFineBox').hidden=!f;if(!f)return;
  $('fxFineTit').textContent=fine?`Terminata: conta fino a ${monthName(fine)}.`:'Non la paghi più?';$('fxFineNota').hidden=!!fine;$('fxFine').textContent=fine?'Cambia l’ultimo giorno':'Termina';}
async function eliminaFisso(){if(!await conferma(`Eliminare “${fx.nome}”?`,'Elimina','danger'))return;const f=FX()[fx.id];if(f){const now=Date.now();f.deleted=true;f.deletedAt=now;f.updatedAt=now;}changed();chiudiFisso();render();toast('✓ Uscita fissa eliminata: è nel cestino per 30 giorni.');}

// ---------- calendario: pagamenti fissi, filtri a comparsa, scorrimento ----------
let nascosti=new Set();try{nascosti=new Set(JSON.parse(localStorage.getItem('soldirini-nascosti')||'[]'));}catch(e){}
window.lavoroNascosto=id=>nascosti.has('l:'+id); // v22: i turni dei lavori nascosti non entrano nemmeno nel conteggio "+N"
const salvaNascosti=()=>{try{localStorage.setItem('soldirini-nascosti',JSON.stringify([...nascosti]));}catch(e){}};
let popAperto=false;
const _renderCal18=renderCal;
renderCal=function(){_renderCal18();
  for(const x of fissiDel(cur)){if(nascosti.has('fx'))break;const b=document.querySelector(`#grid [data-day="${CSS.escape(x.data)}"] .evs`);if(b)b.insertAdjacentHTML('beforeend',`<span class="ev fx" style="--c:#868e96">${fcat(x.f.cat,x.f)[1]} ${esc(x.f.nome)}</span>`);}
  // tolgo dalla griglia i calendari nascosti
  if(nascosti.has('sp'))document.querySelectorAll('#grid .ev.sp').forEach(e=>e.remove());
  for(const l of lavori())if(nascosti.has('l:'+l.id))document.querySelectorAll('#grid .ev.tu').forEach(e=>{if(e.dataset.lid===l.id)e.remove();});
  filtriPop();
};
function filtriPop(){
  const P=progetti(),L=lavori();const box=$('filtri');if(!box)return;
  const quanti=P.length+L.length+(fissi().length?1:0)+1;
  if(quanti<2&&!P.length){box.innerHTML='';return;}
  const sel=filtro?prog(filtro)?.nome:'Tutti';const altri=[...nascosti].length;
  box.innerHTML=`<div class="calpanel"><button class="calbtn" id="calBtn" aria-expanded="${popAperto}">📅 ${esc(sel||'Tutti')}${altri?` · ${altri} nascost${altri===1?'o':'i'}`:''} ▾</button></div>`+(popAperto?`<div class="calpop" id="calPop">
    ${P.length?`<h4>Progetti</h4><label class="crow"><input type="radio" name="cf" value="" ${!filtro?'checked':''}> Tutti i progetti</label>${P.map(p=>`<label class="crow" style="--c:${colOk(p.colore)}"><input type="radio" name="cf" value="${esc(p.id)}" ${filtro===p.id?'checked':''}><i></i>${esc(p.nome)}</label>`).join('')}`:''}
    <h4>Mostra anche</h4>${L.map(l=>`<label class="crow" style="--c:${colOk(l.colore)}"><input type="checkbox" data-cv="l:${esc(l.id)}" ${nascosti.has('l:'+l.id)?'':'checked'}><i></i>💼 ${esc(l.nome)}</label>`).join('')}
    <label class="crow" style="--c:#8a8f98"><input type="checkbox" data-cv="sp" ${nascosti.has('sp')?'':'checked'}><i></i>🛒 Spese giornaliere</label>
    ${fissi().length?`<label class="crow" style="--c:#868e96"><input type="checkbox" data-cv="fx" ${nascosti.has('fx')?'':'checked'}><i></i>💳 Uscite fisse</label>`:''}</div>`:'');
}
// 24c.49 · S4: non parte su un campo o dentro una riga che scorre di lato da sola (lì il dito sposta la riga)
function scorreDaSola(t,fino){for(let n=t;n&&n!==fino&&n.nodeType===1;n=n.parentNode){if(n.matches('input,textarea,select'))return true;
  const ox=getComputedStyle(n).overflowX;if((ox==='auto'||ox==='scroll')&&n.scrollWidth>n.clientWidth+1)return true;}return false;}
function swipe(el,avanti,indietro){let x0=null,y0=0,t0=0;
  el.addEventListener('touchstart',e=>{if(e.touches.length!==1||scorreDaSola(e.target,el)){x0=null;return;}x0=e.touches[0].clientX;y0=e.touches[0].clientY;t0=Date.now();},{passive:true});
  el.addEventListener('touchend',e=>{if(x0==null||multi)return;const t=e.changedTouches[0];const dx=t.clientX-x0,dy=t.clientY-y0;x0=null;
    if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.6&&Date.now()-t0<700){(dx<0?avanti:indietro)();}},{passive:true});}

// ---------- occhio: nasconde gli importi ----------
function occhio(on){document.body.classList.toggle('nascondi',on);$('occhio').setAttribute('aria-pressed',on);$('occhio').setAttribute('aria-label',on?'Mostra gli importi':'Nascondi gli importi');try{localStorage.setItem('soldirini-occhio',on?'1':'');}catch(e){}}

// ---------- copia di sicurezza automatica su Drive, una volta al mese ----------
async function backupMensile(){
  const ym=today().slice(0,7);if(DB.meta.backupMese===ym||!DB.meta.account||!navigator.onLine||!tokenOk()||!D().root?.id)return;
  let dir=DB.meta.backupDir;
  if(!(dir&&await exists(dir))){const f=await createFolder('Copie di sicurezza',D().root.id,{soldirini:'backup'});dir=f.id;DB.meta.backupDir=dir;}
  const blob=new Blob([JSON.stringify({app:'soldirini',versione:APP_VERSIONE,data:new Date().toISOString(),dati:D()})],{type:'application/json'});
  await uploadNew({name:`Soldirini copia ${today()}.json`,parents:[dir]},blob,'application/json');
  DB.meta.backupMese=ym;DB.meta.backupUltimo=Date.now();persist();
}
const _processQueue18=processQueue;
processQueue=async function(){const r=await _processQueue18();await codaPasso('backup',backupMensile);return r;};

// ---------- impostazioni ----------
const _renderProg18=renderProgetti;
renderProgetti=function(){_renderProg18();renderFissi();
  const n=$('bkNota')||(()=>{const b=$('accBox');if(!b)return null;b.insertAdjacentHTML('afterend','<p class="muted sm" id="bkNota"></p>');return $('bkNota');})();
  if(n)n.textContent=DB.meta.backupUltimo?`Copia di sicurezza automatica su Drive: ultima il ${new Date(DB.meta.backupUltimo).toLocaleDateString('it-IT')} (una al mese, cartella “Copie di sicurezza”).`:'Copia di sicurezza automatica: una volta al mese su Drive, nella cartella “Copie di sicurezza”.';
  const st=document.querySelector('#foldFix>summary>.st');if(st&&!st.querySelector('.ic'))st.insertAdjacentHTML('afterbegin','<span class="ic" style="--ic:#495057" aria-hidden="true">💳</span>');
};

function bind18(){
  $('occhio').onclick=()=>occhio(!document.body.classList.contains('nascondi'));
  try{occhio(localStorage.getItem('soldirini-occhio')==='1');}catch(e){}
  swipe($('v-cal'),()=>$('next').click(),()=>$('prev').click());
  // 24c.49 · S4 (02 §3, D-257): tutto il Riepilogo (prima solo i totali) e le pagine dei blocchi cambiano periodo con il dito, come il Calendario
  // 24c.52 (segnalazione di Ste dell'08/12): su tutta la pagina il dito cambiava mese per sbaglio mentre si scorreva in giù; ora solo
  // la barra del mese e i totali, come prima della 24c.49
  for(const el of [document.querySelector('#v-rie .monthbar'),$('rieTot')])swipe(el,()=>$('rNext').click(),()=>$('rPrev').click());
  document.querySelectorAll('.pagrie').forEach(p=>{const vai=c=>()=>{const per=p.querySelector('.per');if(per&&!per.hidden&&per.offsetParent)per.querySelector(c)?.click();};if(p.querySelector('.per'))swipe(p.querySelector('.per'),vai('.pgNext'),vai('.pgPrev'));});
  // 33 (R2): i quadrati stanno sotto il riquadro, fuori da #rieTot: l'ascolto è su tutto il Riepilogo; niente più apri/chiudi
  $('v-rie').addEventListener('click',e=>{const pg=e.target.closest('[data-vai]');if(pg){const inc=pg.textContent.startsWith('Incassato dai progetti');window.testaInc=inc;vaiA(pg.dataset.vai);if(inc)apriSezione('#rieAnno','Mese per mese');return;}}); // 24b.1 (D-098)
  // D-127: tornando al Riepilogo da un'altra scheda (Calendario, Impostazioni) il riquadro è di nuovo aperto; dalle sue pagine resta com'era.
  // In cattura, così vale la scheda di prima: app.js cambia `tab` nel suo ascolto.
  document.querySelector('.tabs')?.addEventListener('click',e=>{if(e.target.closest('button[data-tab="rie"]')&&tab!=='rie'&&SUB[tab]!=='rie')heroAperto=true;},true);
  $('filtri').addEventListener('click',e=>{if(e.target.closest('#calBtn')){popAperto=!popAperto;filtriPop();e.stopImmediatePropagation();}},true);
  $('filtri').addEventListener('change',e=>{const t=e.target;if(t.name==='cf'){filtro=t.value;render();return;}
    if(t.dataset.cv){t.checked?nascosti.delete(t.dataset.cv):nascosti.add(t.dataset.cv);salvaNascosti();render();}});
  document.addEventListener('click',e=>{if(popAperto&&!e.target.closest('#filtri')){popAperto=false;filtriPop();}});
  $('fixNew').onclick=()=>apriFisso(null);$('fixList').addEventListener('click',e=>{const b=e.target.closest('[data-fx]');if(b)apriFisso(FX()[b.dataset.fx]);});
  $('fxCats').addEventListener('click',e=>{const b=e.target.closest('[data-fxc],[data-scmod],[data-sctogli]');if(!b||!fx)return;
    toccaFisso(b,'fxc',{cat:()=>fx.cat,set:k=>{fx.cat=k;},nome:'fxNome',imp:'fxImp',giorno:'fxGiorno',ridisegna:catChips});});
  $('fxDur').onchange=durata;$('fxClose').onclick=chiudiFisso;$('fxSave').onclick=salvaFisso;$('fxDel').onclick=eliminaFisso;$('fxFine').onclick=terminaFisso;
  $('tmData').addEventListener('input',terminaControlla);$('tmAnn').onclick=chiudiTermina;$('tmClose').onclick=chiudiTermina;$('tmOk').onclick=salvaTermina;
  $('tmModal').addEventListener('click',e=>{if(e.target.id==='tmModal')chiudiTermina();});
  $('fxModal').addEventListener('click',e=>{if(e.target.id==='fxModal')chiudiFisso();});
}
bind18();render();
window.Soldi18={contiMese,contiAnno,fissi,apriFisso,backupMensile};
// ---------- v24 (D-060): uscita fissa da "Nuova attività" ----------
let efCat='';
function efPrepara(dates,modifica){const s=$('secFix');if(!s)return;const una=dates.length===1&&!modifica;s.hidden=!una;s.open=false;if(!una)return;
  efCat='';$('evFixNome').value='';$('evFixImp').value='';$('evFixGiorno').value=String(+dates[0].slice(8));$('evFixDal').value=dates[0].slice(0,7);
  $('evFixDur').value='';$('evFixRate').value='';$('evFixAl').value='';$('evFixErr').hidden=true;efDurata();efChips();efSum();}
function efChips(){$('evFixCats').innerHTML=chipsFissi(efCat,'efc');}
function efDurata(){const d=$('evFixDur').value;$('evFixRateL').hidden=d!=='rate';$('evFixAlL').hidden=d!=='al';}
function efSum(){const imp=num($('evFixImp').value),g=Math.round(numP($('evFixGiorno').value));$('secFixSum').textContent=imp>0?`${eur(imp)}${g>=1&&g<=31?' · il '+g:''}`:'';
  $('evFixCorto').hidden=!(g>=29&&g<=31);}
// compilata = c'è un importo o un nome (la categoria da sola non basta)
const efCompilata=()=>!$('secFix').hidden&&(num($('evFixImp').value)>0||!!$('evFixNome').value.trim());
function efErrore(t,id){$('evFixErr').textContent=t;$('evFixErr').hidden=false;$('secFix').open=true;vaiAlCampo(id||'evFixErr');return false;}
function efValida(){$('evFixErr').hidden=true;const imp=num($('evFixImp').value),g=Math.round(numP($('evFixGiorno').value));
  if(!(imp>0))return efErrore('Scrivi l’importo.','evFixImp');if(!(g>=1&&g<=31))return efErrore('Scrivi il giorno di addebito (1–31).','evFixGiorno');return true;}
function efSalva(){const d=$('evFixDur').value;const cat=efCat||'altro';const f={id:uid(),cat,nome:$('evFixNome').value.trim()||fcat(cat)[2],importo:String(r2(num($('evFixImp').value))),giorno:String(Math.round(numP($('evFixGiorno').value))),
  dal:$('evFixDal').value||today().slice(0,7),rate:d==='rate'?String(Math.round(numP($('evFixRate').value))||''):'',al:d==='al'?$('evFixAl').value:'',nota:'',deleted:false,updatedAt:Date.now()};
  conCopia(f,cat);FX()[f.id]=f;return f;}
window.FissaEv={prepara:efPrepara,compilata:efCompilata,valida:efValida,salva:efSalva};
document.addEventListener('click',e=>{const b=e.target.closest('#evFixCats [data-efc],#evFixCats [data-scmod],#evFixCats [data-sctogli]');if(b)toccaFisso(b,'efc',{cat:()=>efCat,set:k=>{efCat=k;},nome:'evFixNome',imp:'evFixImp',giorno:'evFixGiorno',ridisegna:()=>{efChips();efSum();}});});
document.addEventListener('input',e=>{if(e.target.closest&&e.target.closest('#evFix'))efSum();});
document.addEventListener('change',e=>{if(e.target.id==='evFixDur')efDurata();});

})();
