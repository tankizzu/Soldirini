'use strict';
// ================= Soldirini 24c.43 · D-188 n. 14: spese stimate =================
// Regole di 04: SS-1…SS-11 (report tornata 36 §2) e SS-12…SS-14 (consegna t85). Testi di 02 (consegna t85, §1-§4).
// Dati nuovi (sincronizzati con Drive come gli altri elenchi, nessun importo della banca, nessun nome):
// - stimeSpese: {AAAA-MM: {importo, updatedAt}}: la stima vale da quel mese in poi (SS-7); importo 0 = stima tolta da quel mese.
// - speseMesi: {AAAA-MM: {stato:'tutte'|'stima'|'', updatedAt}}: «Ho segnato tutte le spese» ('tutte') oppure «Usa di nuovo la
//   stima» su un mese completo dall'estratto conto ('stima'). Assente o '' = come dice la copertura della banca.
// - bancaPeriodi: {id: {dal, al, stip:[date], updatedAt}}: periodo di ogni lista importata e giorni degli accrediti di stipendio
//   o pensione trovati (solo date, per SS-13). Niente saldo, importi o descrizioni (03 E3-E5).
// Senza una stima (SS-9) i conti sono quelli di prima: contano le spese segnate (RC5, E1).
(function(g){
const RE_YM=/^\d{4}-(0[1-9]|1[0-2])$/,RE_D=/^\d{4}-\d{2}-\d{2}$/;
// ⚠ Decisione Q (in attesa dell'utente, 04 t85): nella catena «Rimasti dai mesi prima» un mese passato NON completo conta con la
// stima (consiglio di 04, SS-12). È l'unico punto da cambiare se la risposta è «no»: false = a mese finito contano le spese segnate.
const STIMA_IN_CATENA=true;
// le letture non creano niente nei dati (chi non usa le stime non vede cambiare il file su Drive, D-117); si crea solo scrivendo
const ST=()=>D().stimeSpese||{},SM=()=>D().speseMesi||{},PER=()=>D().bancaPeriodi||{};
const scrivi=k=>D()[k]||(D()[k]={});
const vivo=x=>!!x&&typeof x==='object'&&!Array.isArray(x)&&!x.deleted;
const ora=()=>today().slice(0,7);
const meseDopo=m=>{let y=+m.slice(0,4),n=+m.slice(5)+1;if(n>12){n=1;y++;}return `${y}-${pad(n)}`;};
const giorno=d=>Date.UTC(+d.slice(0,4),+d.slice(5,7)-1,+d.slice(8,10))/864e5; // numero del giorno
const daGiorno=n=>new Date(n*864e5).toISOString().slice(0,10);
const ultimo=ym=>`${ym}-${pad(new Date(+ym.slice(0,4),+ym.slice(5),0).getDate())}`;
const dataOk=d=>typeof d==='string'&&RE_D.test(d)&&daGiorno(giorno(d))===d;

// ---------- SS-9: valore della stima ----------
// numero ≥ 0 con al massimo 2 decimali e non oltre 1.000.000 €; null = non valido. Accetta «400», «400,50», «1.200».
function valore(v){const n=typeof v==='number'?v:leggiNumero(v);if(n==null||!isFinite(n)||n<0||n>1e6)return null;
  return Math.abs(n*100-Math.round(n*100))<1e-6?n:null;}
// SS-7: la stima di un mese è quella salvata con il mese di inizio più recente non dopo quel mese
function stimaDel(ym){let k=null;const S=ST();for(const m of Object.keys(S))if(RE_YM.test(m)&&m<=ym&&vivo(S[m])&&(!k||m>k))k=m;
  if(!k)return 0;const v=valore(S[k].importo);return v>0?v:0;}
function salvaStima(v){const da=ora();scrivi('stimeSpese')[da]={importo:v>0?r2(v):0,updatedAt:Date.now()};}
const haStime=()=>Object.values(ST()).some(vivo);

// ---------- SS-13: mese completo dalle liste della banca ----------
function periodi(){return Object.values(PER()).filter(p=>vivo(p)&&dataOk(p.dal)&&dataOk(p.al)&&p.dal<=p.al);}
function stipendi(P){const s=new Set();for(const p of P)if(Array.isArray(p.stip))for(const d of p.stip)if(dataOk(d))s.add(d);return [...s].sort();}
// inizio(M): giorno dello stipendio di M trovato in una lista (il primo, se ce n'è più d'uno), altrimenti il giorno 1;
// fine(M): giorno prima dello stipendio di M+1 trovato in una lista, altrimenti l'ultimo giorno di M
function confini(ym,P=periodi()){const S=stipendi(P),dopo=meseDopo(ym);
  const a=S.find(d=>d.startsWith(ym+'-')),b=S.find(d=>d.startsWith(dopo+'-'));
  return {dal:a||ym+'-01',al:b?daGiorno(giorno(b)-1):ultimo(ym)};}
// parti coperte (unione dei periodi delle liste) dentro [dal, al]
function coperte(dal,al,P){const A=giorno(dal),B=giorno(al);const I=P.map(p=>[Math.max(giorno(p.dal),A),Math.min(giorno(p.al),B)]).filter(x=>x[0]<=x[1]).sort((x,y)=>x[0]-y[0]);
  const U=[];for(const x of I){const u=U[U.length-1];if(u&&x[0]<=u[1]+1)u[1]=Math.max(u[1],x[1]);else U.push([x[0],x[1]]);}return U;}
function copertura(ym){const P=periodi();if(!P.length)return {completo:false,fino:null};const c=confini(ym,P),U=coperte(c.dal,c.al,P);
  const completo=U.length===1&&U[0][0]===giorno(c.dal)&&U[0][1]===giorno(c.al);
  // E6: una lista che parte dall'inizio del mese e si ferma prima della fine → «L’estratto conto arriva fino al …»
  const fino=!completo&&U.length&&U[0][0]===giorno(c.dal)?daGiorno(U[0][1]):null;
  return {completo,fino};}
// stato del mese scelto dall'utente: 'tutte', 'stima' o ''
function statoMese(ym){const x=SM()[ym];return vivo(x)&&(x.stato==='tutte'||x.stato==='stima')?x.stato:'';}
function mettiStato(ym,stato){scrivi('speseMesi')[ym]={stato,updatedAt:Date.now()};}
// SS-3: mese completo: 'tutte' (pulsante) o 'banca' (liste che coprono tutto il mese), '' altrimenti
function completo(ym){const s=statoMese(ym);if(s==='tutte')return 'tutte';if(s==='stima')return '';return copertura(ym).completo?'banca':'';}

// ---------- SS-2, SS-3, SS-6, SS-11: spese giornaliere contate nel mese ----------
// sp = spese segnate (o importate) del mese. Senza stima nel mese: come prima.
function contiSpese(ym,sp){const st=stimaDel(ym);if(!st)return {spStima:0,spContate:sp,spDaStima:false,completo:''};
  const c=completo(ym),daStima=!c&&st>=sp;return {spStima:st,spContate:daStima?st:sp,spDaStima:daStima,completo:c};}
const speseSegnate=ym=>r2((g.spesePersonali?spesePersonali(s=>meseSpesa(s)===ym):[]).reduce((a,s)=>a+importoUscita(s.importo),0));

// ---------- SS-8, SS-14: media dei mesi passati ----------
// solo i mesi completi tra gli ultimi 3 prima del mese in corso, almeno 2; solo spese giornaliere (niente «Messi da parte»); all'euro
function media(){const M=[];let m=ora();for(let i=0;i<3;i++){m=mesePrima(m);if(completo(m))M.push({m,v:speseSegnate(m)});}
  if(M.length<2)return null;M.reverse();return {v:Math.round(M.reduce((a,x)=>a+x.v,0)/M.length),mesi:M.map(x=>x.m)};}

// ---------- SS-12: catena «Rimasti dai mesi prima» ----------
// quanto porta nella catena un mese passato (c = contiMese). Con STIMA_IN_CATENA il numero che il mese mostra.
const perCatena=c=>STIMA_IN_CATENA||!c.spDaStima?c.rimanenti:r2(c.rimanenti+c.spContate-c.sp);

// ---------- testi della scheda «🛒 Spese giornaliere» (02 t85 §2.2, §4) ----------
const gm=d=>`${d.slice(8)}/${d.slice(5,7)}`;
const SPIEGA='<b>Come conta la stima.</b> Conta tutta dal primo giorno del mese. Se le spese che segni la superano, contano le spese vere. Se importi l’estratto conto di tutto il mese, o tocchi «Ho segnato tutte le spese», contano solo le spese vere.';
// parti della scheda del mese ym: {tot, stima (etichetta), html dopo il totale}; null se il mese non ha una stima
function scheda(ym){const st=stimaDel(ym);if(!st)return null;const sp=speseSegnate(ym),C=contiSpese(ym,sp),mn=MESI[+ym.slice(5)-1];
  let frase='',sotto='';
  if(C.completo==='banca'){frase='L’estratto conto copre tutto il mese: contano solo le spese vere.';
    sotto=`<button type="button" class="btn link stlink" data-ststima="${ym}">Usa di nuovo la stima</button>`;}
  else if(C.completo==='tutte'){frase='Hai segnato tutte le spese: contano solo quelle.';
    sotto=`<p class="sm stok">✓ Hai segnato tutte le spese di ${esc(mn)}: conta solo quello che hai segnato.</p>${ym===ora()?'<p class="muted sm">Se segni altre spese, contano anche quelle.</p>':''}<button type="button" class="btn link stlink" data-ststima="${ym}">Usa di nuovo la stima</button>`;}
  else{const fino=copertura(ym).fino;
    frase=!sp?`Nessuna spesa segnata: conta la stima di ${eur(st)}.`:sp<=st?`Segnate ${eur(sp)} su ${eur(st)} stimati: conta la stima.${fino?` L’estratto conto arriva fino al ${gm(fino)}.`:''}`
      :`Segnate ${eur(sp)}, cioè ${eur(r2(sp-st))} più della stima (${eur(st)}): contano le spese vere.`;
    // il pulsante c'è nei mesi passati e in quello in corso (anche prima della fine, consiglio approvato con D-188)
    if(ym<=ora())sotto=`<button type="button" class="btn ghost sttutte" data-sttutte="${ym}">✓ Ho segnato tutte le spese di ${esc(mn)}</button><p class="muted sm">Così conta quello che hai segnato (${eur(sp)}) e non la stima (${eur(st)}).</p>`;}
  return {tot:C.spContate,stima:C.spDaStima,html:`<p class="sm stfrase">${frase}</p>${sotto}`};}
// riga in fondo alla scheda: la stima del mese e il pulsante per cambiarla; senza stima, l'invito a scriverla (testo mio, provvisorio)
function rigaStima(ym){const st=stimaDel(ym);
  return `<div class="ststima">${st?`<span class="muted sm">Stima: ${eur(st)} al mese</span><button type="button" class="btn link" data-stapri>Cambia la stima</button>`:`<span class="muted sm">Non segni ogni spesa?</span><button type="button" class="btn link" data-stapri>Scrivi una stima</button>`}</div>
    <button type="button" class="btn link stinfo" data-stinfo aria-expanded="false" aria-label="Come conta la stima: apri la spiegazione">ⓘ Come conta la stima</button><p class="muted sm stspiega" hidden>${SPIEGA}</p>`;}
// stato vuoto la prima volta (nessuna stima e nessuna spesa): 02 t85 §2.2
// negli altri mesi senza spese e senza stima resta solo l'invito (sotto la frase «Nessuna spesa giornaliera…» della pagina)
function vuoto(){if(haStime()||(g.spesePersonali&&spesePersonali(()=>true).length))return `<div class="ststima stsolo"><span class="muted sm">Non segni ogni spesa?</span><button type="button" class="btn link" data-stapri>Scrivi una stima</button></div>`;
  return `<div class="card stvuoto"><h3>🛒 Spese giornaliere</h3><p class="sm">Non segni ogni spesa? Scrivi quanto spendi più o meno al mese: i Soldi rimanenti saranno più vicini al vero.</p><button type="button" class="btn ghost" data-stapri>Scrivi una stima</button></div>`;}

// ---------- finestra della stima (02 t85 §3) ----------
const $s=id=>document.getElementById(id);
let tocco=false;
function apri(){const st=stimaDel(ora()),M=media();tocco=false;
  $s('stImp').value=st?String(st.toFixed(2)).replace('.',',').replace(/,00$/,''):'';
  $s('stMedia').hidden=!M;$s('stMediaF').textContent=M?'':'La media si può usare quando hai almeno 2 mesi completi.';
  $s('stTogli').hidden=!st;errore();$s('stModal').hidden=false;document.body.classList.add('noscroll');$s('stModal').querySelector('.sheet').scrollTop=0;}
function chiudi(){$s('stModal').hidden=true;if([...document.querySelectorAll('.modal')].every(m=>m.hidden))document.body.classList.remove('noscroll');}
const campo=()=>{const t=$s('stImp').value.trim();return t===''?0:valore(t);};
function errore(){const e=tocco&&campo()==null;$s('stImpE').hidden=!e;$s('stImpE').textContent=e?'Scrivi un importo, per esempio 400 o 400,50.':'';$s('stImp').classList.toggle('bad',e);}
function salva(){const v=campo();if(v==null){tocco=true;errore();$s('stImp').focus();return;}
  salvaStima(v);chiudi();changed();render();toast(v>0?`✓ Stima salvata: ${eur(v)} al mese.`:'✓ Stima tolta: contano solo le spese che segni.');}
function togli(){salvaStima(0);chiudi();changed();render();toast('✓ Stima tolta: contano solo le spese che segni.');}
function usaMedia(){const M=media();if(!M)return;$s('stImp').value=String(M.v);tocco=false;errore();
  $s('stMediaF').textContent=`Media di ${M.mesi.length} mesi completi (${M.mesi.map(m=>MESI[+m.slice(5)-1]).join(', ')}): ${eur(M.v)}.`;}
function avvia(){if(!$s('stModal'))return;
  $s('stClose').onclick=chiudi;$s('stAnn').onclick=chiudi;$s('stOk').onclick=salva;$s('stTogli').onclick=togli;$s('stMedia').onclick=usaMedia;
  $s('stImp').addEventListener('blur',()=>{tocco=$s('stImp').value.trim()!=='';errore();});
  $s('stImp').addEventListener('input',()=>{if(tocco)errore();});
  document.addEventListener('click',e=>{const t=e.target.closest('[data-stapri],[data-sttutte],[data-ststima],[data-stinfo],[data-stvai]');if(!t)return;
    if(t.dataset.stapri!=null){apri();return;}
    if(t.dataset.stinfo!=null){const p=t.nextElementSibling;p.hidden=!p.hidden;t.setAttribute('aria-expanded',String(!p.hidden));return;}
    if(t.dataset.stvai){cur=t.dataset.stvai;rieMode='mese';vaiA('dsp');requestAnimationFrame(()=>$s('spGiorn')?.scrollIntoView({block:'start'}));return;}
    const ym=t.dataset.sttutte||t.dataset.ststima;if(!RE_YM.test(ym||''))return;
    // nessuna conferma: si annulla con un tocco (02 §4). «Usa di nuovo la stima» su un mese completo dal pulsante toglie il segno;
    // su un mese completo dall'estratto conto mette 'stima'
    if(t.dataset.sttutte)mettiStato(ym,'tutte');else mettiStato(ym,copertura(ym).completo?'stima':'');
    changed();render();});}
// ---------- liste della banca: periodo e stipendi (chiamata da banca.js all'importazione) ----------
function segnaLista(dal,al,stip){if(!dataOk(dal)||!dataOk(al)||dal>al)return;const id=`p${dal}_${al}`,P=scrivi('bancaPeriodi'),v=P[id];
  const s=new Set([...(vivo(v)&&Array.isArray(v.stip)?v.stip:[]),...(stip||[])].filter(dataOk));
  P[id]={dal,al,stip:[...s].sort(),updatedAt:Date.now()};}

g.Stime={STIMA_IN_CATENA,valore,stimaDel,contiSpese,completo,copertura,confini,media,perCatena,scheda,rigaStima,vuoto,apri,segnaLista,speseSegnate,statoMese};
if(typeof document!=='undefined')avvia();
})(window);
