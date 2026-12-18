'use strict';
// ================= 24c.20 (D-180): scelte proprie per le spese giornaliere e le uscite fisse =================
// Disegno e testi: 02, tornata 62 §2 (mockup B1-B5), con le risposte dell'utente D-190 (due liste separate; rinominando, le voci
// seguono il nome nuovo). Privacy e requisiti: 03, consegna 24c20 §2.
// Dati: D().scelte[id] = {id, lista:'spese'|'fissi', nome, ico, importo, giorno, creata, updatedAt, deleted?}.
// - «Togli» non cancella la voce: la segna deleted e tiene nome e icona, così le spese e le uscite già segnate si vedono ancora
//   con l'ultimo nome (come le vecchie Netflix e Disney+, D-117). Una voce salvata ha anche catNome/catIco (copia del momento),
//   usati solo se la scelta non c'è proprio (per esempio non è ancora arrivata da Drive).
// - Si sincronizza voce per voce come gli altri elenchi (mergeData generico di stipendio.js), va nella copia di sicurezza
//   (copia.js), «Esci» la cancella con gli altri dati, «Elimina i dati di un mese» non la tocca.
// - Il nome scritto dall'utente si mostra sempre con esc() o textContent e non va mai in console, toast d'errore o diagnostica.
(function(){
// 46 (F4): regole in sceltecalc.js, le stesse dell'app nativa (icone, nomi, elenco, categoria di una voce, controlli dei campi)
const SC=window.ScelteCalc,{MAX,MAXL,ICONE,LISTA,icoOk}=SC;
const elenco=lista=>SC.elenco(D().scelte,lista);
const prendi=id=>SC.prendi(D().scelte,id);
const cat=(k,voce)=>SC.cat(D().scelte,k,voce);
const copia=k=>SC.copia(D().scelte,k);
// chip delle scelte proprie (attr = nome dell'attributo data-… del modulo)
function chips(lista,sel,attr){return elenco(lista).map(s=>{const k='sc:'+s.id,on=sel===k;
  return `<button type="button" class="chip ${on?'on':''}" data-${attr}="${esc(k)}" aria-pressed="${on}">${icoOk(s.ico)} ${esc(s.nome.trim())}</button>`;}).join('');}
// sotto i chip, solo con una scelta propria selezionata (02 §2.3)
function azioni(lista,sel){const c=typeof sel==='string'&&sel.startsWith('sc:')?prendi(sel.slice(3)):null;if(!c||c.deleted||c.lista!==lista)return '';
  return `<div class="acts scazioni"><button type="button" class="btn ghost sm" data-scmod="${esc(c.id)}">✏️ Modifica «${esc(c.nome.trim())}»</button><button type="button" class="btn danger sm" data-sctogli="${esc(c.id)}">Togli dalle scelte</button></div>`;}

// ---------- finestra «Nuova scelta» / «Modifica scelta» ----------
let st=null; // {lista, id (modifica), ico, fatto(id)}
function errore(campo,t){const e=$('sc'+campo+'Err');e.textContent=t||'';e.hidden=!t;$('sc'+campo).classList.toggle('bad',!!t);$('sc'+campo).setAttribute('aria-invalid',t?'true':'false');return !t;}
function controllaNome(){const pronte=st.lista==='spese'?(window.CATS_SPESE||[]):(window.FCAT_PRONTE||[]);return errore('Nome',SC.erroreNome(D().scelte,st.lista,st.id,$('scNome').value,pronte));}
function controllaImp(){return errore('Imp',SC.erroreImporto($('scImp').value));}
function controllaGiorno(){if(st.lista!=='fissi')return true;return errore('Giorno',SC.erroreGiorno(st.lista,$('scGiorno').value));}
function disegnaIcone(){$('scIco').innerHTML=ICONE.map(([i,n])=>`<button type="button" class="scic" data-scico="${i}" aria-label="${esc(n)}" aria-pressed="${st.ico===i}"><span aria-hidden="true">${i}</span></button>`).join('');}
function apri(lista,id,fatto){const s=id?prendi(id):null;if(id&&!s)return;
  st={lista,id:s?s.id:null,ico:s?icoOk(s.ico):'•',fatto};
  $('scTit').textContent=s?'Modifica scelta':'Nuova scelta';
  $('scFrase').textContent=`La scelta resta tra quelle delle ${LISTA[lista]} e la puoi togliere quando vuoi.`;
  $('scNome').value=s?s.nome.trim():'';$('scImp').value=s&&s.importo?(Math.round(+s.importo*100)/100).toFixed(2).replace('.',','):'';$('scGiorno').value=s&&s.giorno?String(s.giorno):'';
  $('scGiornoL').hidden=lista!=='fissi';for(const c of ['Nome','Imp','Giorno'])errore(c,'');
  const pieno=!s&&elenco(lista).length>=MAX;$('scMax').hidden=!pieno;$('scSave').disabled=pieno;
  disegnaIcone();$('scModal').hidden=false;document.body.classList.add('noscroll');$('scModal').querySelector('.sheet').scrollTop=0;
  setTimeout(()=>{const m=$('scModal'),a=document.activeElement;if(!m.hidden&&!(m.contains(a)&&a.matches('input,select,textarea')))$('scNome').focus();},50);} // se l'utente scrive già in un campo, il focus non gli viene tolto (54: con l'avvio più lento, «2,50» finiva nel nome)
function chiudi(){$('scModal').hidden=true;st=null;if([...document.querySelectorAll('.modal')].every(m=>m.hidden))document.body.classList.remove('noscroll');}
function salva(){if(!st||$('scSave').disabled)return;const ok=[controllaNome(),controllaImp(),controllaGiorno()];
  if(ok.includes(false)){const e=['Nome','Imp','Giorno'][ok.indexOf(false)];$('sc'+e).focus();return;}
  if(!st.id&&elenco(st.lista).length>=MAX)return;
  const v=SC.voce(st.lista,$('scNome').value,st.ico,$('scImp').value,$('scGiorno').value),nome=v.nome;
  const scelte=D().scelte||(D().scelte={}),id=st.id||uid(),prima=scelte[id]||{};
  scelte[id]=Object.assign({},prima,{id},v,{creata:prima.creata||Date.now(),deleted:false,updatedAt:Date.now()});
  const fatto=st.fatto;chiudi();changed();toast(`✓ Scelta salvata: ${nome}.`);if(fatto)fatto(id);}
// «Togli dalle scelte» con la conferma (02 §2.3)
async function togli(id,fatto){const s=prendi(id);if(!s||s.deleted)return;const n=esc(s.nome.trim());
  const voci=s.lista==='fissi'?'Le uscite già segnate':'Le spese già segnate';
  const ok=await ask(`<b class="dlgt">Togliere «${n}» dalle scelte?</b><span class="dlgp">${voci} con «${n}» restano dove sono, con il loro nome. Non si cancella niente.</span>`,
    [{t:'Annulla',v:false,cls:'ghost'},{t:'Togli la scelta',v:true,cls:'danger'}],true);
  if(!ok)return;const v=D().scelte[id];v.deleted=true;v.updatedAt=Date.now();changed();toast('✓ Scelta tolta.');if(fatto)fatto();}
function bind(){
  $('scIco').addEventListener('click',e=>{const b=e.target.closest('[data-scico]');if(!b||!st)return;st.ico=b.dataset.scico;
    document.querySelectorAll('#scIco [data-scico]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));});
  $('scNome').addEventListener('blur',()=>{if(st)controllaNome();});$('scImp').addEventListener('blur',()=>{if(st)controllaImp();});$('scGiorno').addEventListener('blur',()=>{if(st)controllaGiorno();});
  // gli errori spariscono appena il valore è giusto
  $('scNome').addEventListener('input',()=>{if(st&&!$('scNomeErr').hidden)controllaNome();});
  $('scImp').addEventListener('input',()=>{if(st&&!$('scImpErr').hidden)controllaImp();});$('scGiorno').addEventListener('input',()=>{if(st&&!$('scGiornoErr').hidden)controllaGiorno();});
  $('scSave').onclick=salva;$('scAnn').onclick=chiudi;$('scClose').onclick=chiudi;
  $('scModal').addEventListener('click',e=>{if(e.target.id==='scModal')chiudi();});
  $('scModal').addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();chiudi();}if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();salva();}});}
bind();
window.Scelte={elenco,cat,copia,chips,azioni,apri,togli,prendi,MAX,MAXL,ICONE};
})();
