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
// 43 (F1): le regole sono in stimecalc.js (funzioni pure, le stesse che userà l'app nativa); qui si leggono i dati e il mese di oggi
const C=g.StimeCalc,RE_YM=C.RE_YM,STIMA_IN_CATENA=C.STIMA_IN_CATENA;
// le letture non creano niente nei dati (chi non usa le stime non vede cambiare il file su Drive, D-117); si crea solo scrivendo
const ST=()=>D().stimeSpese||{},SM=()=>D().speseMesi||{},PER=()=>D().bancaPeriodi||{};
const DATI=()=>({stimeSpese:ST(),speseMesi:SM(),bancaPeriodi:PER()});
const scrivi=k=>D()[k]||(D()[k]={});
const ora=()=>today().slice(0,7);
const valore=C.valore;
const stimaDel=ym=>C.stimaDel(ST(),ym);
function salvaStima(v){const da=ora();scrivi('stimeSpese')[da]={importo:v>0?r2(v):0,updatedAt:Date.now()};}
const haStime=()=>C.haStime(ST());
const confini=(ym,P=C.periodi(PER()))=>C.confini(ym,P);
const copertura=ym=>C.copertura(PER(),ym);
const statoMese=ym=>C.statoMese(SM(),ym);
function mettiStato(ym,stato){scrivi('speseMesi')[ym]={stato,updatedAt:Date.now()};}
const completo=ym=>C.completo(DATI(),ym);
const contiSpese=(ym,sp)=>C.contiSpese(DATI(),ym,sp);
const speseSegnate=ym=>r2((g.spesePersonali?spesePersonali(s=>meseSpesa(s)===ym):[]).reduce((a,s)=>a+importoUscita(s.importo),0));
const media=()=>C.media(DATI(),ora(),speseSegnate);
const perCatena=C.perCatena;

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
  return `<div class="card stvuoto"><h3>${(window.IconaT?IconaT('carrello'):'')}Spese giornaliere</h3><p class="sm">Non segni ogni spesa? Scrivi quanto spendi più o meno al mese: i Soldi rimanenti saranno più vicini al vero.</p><button type="button" class="btn ghost" data-stapri>Scrivi una stima</button></div>`;}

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
function segnaLista(dal,al,stip){const x=C.periodoLista(dal,al,stip,PER()[`p${dal}_${al}`]);if(!x)return;
  scrivi('bancaPeriodi')[x.id]=Object.assign(x.valore,{updatedAt:Date.now()});}

g.Stime={STIMA_IN_CATENA,valore,stimaDel,contiSpese,completo,copertura,confini,media,perCatena,scheda,rigaStima,vuoto,apri,segnaLista,speseSegnate,statoMese};
if(typeof document!=='undefined')avvia();
})(window);
