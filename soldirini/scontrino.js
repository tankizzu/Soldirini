'use strict';
// ================= Soldirini 24c.25 · scontrino fotografato → spesa giornaliera da confermare (D-181, D-190 punti 5-6) =================
// Lettura sul telefono con lo stesso Tesseract 5.1.1 di buste e turni (nessuna libreria nuova, nessun servizio nuovo).
// Regole dello studio di 01 (report 01-sviluppo-studio-d181-scontrini-2026-11-27.md §2):
// - due letture A (contrasto steso) e B (soglia locale), tutte e due con pageseg_mode 6;
// - totale «sicuro» solo se un'altra riga lo conferma (pagamento elettronico, importo pagato, contante − resto); oltre 5.000 € mai (03 S8);
// - data «sicura» solo se A e B danno la stessa data e non è nel futuro;
// - negozio sempre una proposta da modificare; categoria proposta dal nome, anche con le scelte proprie (D-180).
// Requisiti di 03 (consegna 03-privacy-24c20 §3.5, S1-S10): la foto e il testo letto restano solo in memoria durante la lettura
// e poi si buttano (anche con Annulla o con un errore); si salvano solo data, importo, nome e categoria, e solo con «Segna la spesa».
// Niente console, niente toast con il testo letto.
(function(g){
const TESSERACT_URL='lib/tesseract/tesseract.min.js';
const MAX_SICURO=g.ScontrinoCalc.MAX_SICURO,MAXN=g.ScontrinoCalc.MAXN;
const r2=v=>Math.round(v*100)/100;

// ---------------- analisi del testo letto: in scontrinocalc.js (44, funzioni pure) ----------------
const SC=g.ScontrinoCalc,{analizza,totaleDa,dataDa,negozioDa}=SC;
const categoriaDa=(nome,scelte)=>SC.categoriaDa(nome,scelte,g.Banca&&g.Banca.catDaNome);

// ---------------- immagine e lettura ----------------
function immagine(file){return new Promise((ok,ko)=>{const url=URL.createObjectURL(file),img=new Image();
  img.onload=()=>{URL.revokeObjectURL(url);ok(img);};img.onerror=()=>{URL.revokeObjectURL(url);ko(new Error('immagine'));};img.src=url;});}
// grigia; sotto 1000 px di larghezza si raddoppia, sopra 1800 si riduce
function tela(img){const w=img.naturalWidth,h=img.naturalHeight,s=w<1000?2:w>1800?1800/w:1;
  const c=document.createElement('canvas');c.width=Math.round(w*s);c.height=Math.round(h*s);const x=c.getContext('2d',{willReadFrequently:true});
  x.imageSmoothingQuality='high';x.drawImage(img,0,0,c.width,c.height);const d=x.getImageData(0,0,c.width,c.height),p=d.data;
  const gr=new Uint8ClampedArray(c.width*c.height);for(let i=0,j=0;j<gr.length;i+=4,j++)gr[j]=(p[i]*299+p[i+1]*587+p[i+2]*114)/1000;
  c.width=c.height=0;return {w:Math.round(w*s),h:Math.round(h*s),gr};}
function suTela(w,h,val){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d'),d=x.createImageData(w,h),p=d.data;
  for(let j=0,i=0;j<val.length;j++,i+=4){p[i]=p[i+1]=p[i+2]=val[j];p[i+3]=255;}x.putImageData(d,0,0);return c;}
// A: contrasto steso tra il 2° e il 98° percentile (carta sbiadita)
function letturaA(T){const H=new Uint32Array(256);for(const v of T.gr)H[v]++;const n=T.gr.length;let a=0,b=255,s=0;
  for(let i=0;i<256;i++){s+=H[i];if(s>=n*0.02){a=i;break;}}s=0;for(let i=255;i>=0;i--){s+=H[i];if(s>=n*0.02){b=i;break;}}
  const k=b>a?255/(b-a):1,o=new Uint8ClampedArray(n);for(let j=0;j<n;j++)o[j]=(T.gr[j]-a)*k;return suTela(T.w,T.h,o);}
// B: soglia locale (media su una finestra), per ombre e luce non uniforme
function letturaB(T){const {w,h,gr}=T,I=new Float64Array((w+1)*(h+1));
  for(let y=0;y<h;y++){let r=0;for(let x=0;x<w;x++){r+=gr[y*w+x];I[(y+1)*(w+1)+x+1]=I[y*(w+1)+x+1]+r;}}
  const R=Math.max(8,Math.round(w/40)),o=new Uint8ClampedArray(w*h);
  for(let y=0;y<h;y++){const y0=Math.max(0,y-R),y1=Math.min(h,y+R+1);for(let x=0;x<w;x++){const x0=Math.max(0,x-R),x1=Math.min(w,x+R+1);
    const m=(I[y1*(w+1)+x1]-I[y0*(w+1)+x1]-I[y1*(w+1)+x0]+I[y0*(w+1)+x0])/((y1-y0)*(x1-x0));o[y*w+x]=gr[y*w+x]<m-12?0:255;}}
  return suTela(w,h,o);}
function caricaScript(url){return new Promise((ok,ko)=>{if(g.Tesseract)return ok();const s=document.createElement('script');s.src=url;s.onload=ok;s.onerror=()=>{s.remove();ko(new Error('rete'));};document.head.appendChild(s);});}
let lettore=null;
async function chiudiLettore(){const w=lettore;lettore=null;if(w){try{await w.terminate();}catch(e){}}}
// legge la foto e dà {totale, totaleSicuro, data, dataSicura, negozio} (più righe con stato.prodotti, 37); null se annullata. La foto non resta da nessuna parte:
// l'indirizzo dell'immagine si revoca appena caricata, le tele si svuotano e il lettore si chiude a ogni lettura (S1).
async function leggi(file,stato={}){let img=null,A=null,B=null,T=null;
  try{
    try{await caricaScript(TESSERACT_URL);}catch(e){const er=new Error('rete');er.rete=true;throw er;}
    if(stato.annullata)return null;
    img=await immagine(file);T=tela(img);img.src='';img=null;A=letturaA(T);B=letturaB(T);T=null;
    lettore=await g.Tesseract.createWorker('eng',1,{workerPath:new URL('lib/tesseract/worker.min.js',location.href).href,corePath:new URL('lib/tesseract/core',location.href).href,langPath:new URL('lib/tesseract/lingue',location.href).href});if(stato.annullata)return null;
    await lettore.setParameters({tessedit_pageseg_mode:'6'});
    const tA=(await lettore.recognize(A)).data.text;if(stato.annullata)return null;
    const tB=(await lettore.recognize(B)).data.text;if(stato.annullata)return null;
    const r=analizza(tA,tB,oggiISO());
    // 37 (S1): con stato.prodotti anche le righe dei prodotti (prodotti.js); il testo letto non esce da qui (03 P1)
    if(stato.prodotti&&g.Prodotti)r.righe=g.Prodotti.unisci(g.Prodotti.righe(tA),g.Prodotti.righe(tB),r.totale);
    return r;
  }finally{for(const c of [A,B])if(c){c.width=c.height=0;}A=B=T=null;if(img)img.src='';await chiudiLettore();}
}
const oggiISO=()=>typeof today==='function'?today():new Date().toISOString().slice(0,10);

// ---------------- interfaccia (02 §19, mockup C1-C4) ----------------
const $s=id=>document.getElementById(id);
const FRASE='Soldirini usa la foto solo per leggere i numeri, sul telefono, e non la salva.';
// pulsante in cima alla sezione «Spese giornaliere» (Nuova attività e pagina Spese)
const bottone=()=>`<div class="scobox"><label class="btn ghost filebtn scofoto"><svg class="icT" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path class="f" d="M3 8.5A1.5 1.5 0 0 1 4.5 7h3l1.5-2h6l1.5 2h3A1.5 1.5 0 0 1 21 8.5v10a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z"/><circle cx="12" cy="13" r="3.5"/></svg>Fotografa lo scontrino<input type="file" accept="image/*" capture="environment" hidden data-scofile></label><p class="muted sm">${FRASE}</p></div>`;
let corrente=null; // lettura in corso: {annullata}
let proposta=false,tocchi={tot:false,data:false},stati={tot:'',data:''};
function apriModale(){$s('scoModal').hidden=false;$s('scoModal').querySelector('.sheet').scrollTop=0;document.body.classList.add('noscroll');}
function chiudi(){if(corrente){corrente.annullata=true;corrente=null;chiudiLettore();}$s('scoModal').hidden=true;
  for(const id of ['scoTot','scoData','scoNome'])$s(id).value=''; // niente resta nei campi (S6)
  if([...document.querySelectorAll('.modal')].every(m=>m.hidden))document.body.classList.remove('noscroll');}
// C2: lettura in corso
async function apri(file){if(!file)return;if(corrente){corrente.annullata=true;}const st={annullata:false};corrente=st;
  $s('scoTit').textContent='Leggo lo scontrino…';$s('scoLeggo').hidden=false;$s('scoForm').hidden=true;$s('scoRiga').hidden=false;$s('scoRete').hidden=true;apriModale();
  let r=null,rete=false;
  try{r=await (Scontrino.leggi)(file,st);}catch(e){rete=!!(e&&e.rete);r=rete?null:{totale:null,totaleSicuro:false,data:null,dataSicura:false,negozio:''};}
  finally{file=null;}
  if(st.annullata||corrente!==st)return;corrente=null;
  if(rete){$s('scoRiga').hidden=true;$s('scoRete').hidden=false;return;}
  modulo(r);}
function opzioniCat(sel){const C=g.CATS_SPESE||[],P=C.slice(0,-1),A=C[C.length-1],S=g.Scelte?Scelte.elenco('spese'):[];
  const o=(k,ico,n)=>`<option value="${esc(k)}"${k===sel?' selected':''}>${esc(ico&&ico!=='•'?ico+' '+n:n)}</option>`;
  return [...P.map(c=>o(c[0],c[1],c[2])),...S.map(s=>o('sc:'+s.id,s.ico,s.nome)),A?o(A[0],A[1],A[2]):''].join('');}
// C3 (letto) o C4 (lettura non riuscita)
function modulo(r){const vuota=!r||(r.totale==null&&!r.data);
  $s('scoTit').textContent='Controlla la spesa';$s('scoLeggo').hidden=true;$s('scoForm').hidden=false;
  $s('scoFrase').hidden=vuota;$s('scoAvv').hidden=!vuota;$s('scoRiprova').hidden=!vuota;
  $s('scoTot').value=!vuota&&r.totale!=null?r.totale.toFixed(2).replace('.',','):'';
  $s('scoData').value=!vuota&&r.data?r.data:'';
  $s('scoNome').value=!vuota?String(r.negozio||'').slice(0,MAXN):'';
  const cat=!vuota&&r.negozio?categoriaDa(r.negozio,g.Scelte?Scelte.elenco('spese'):[]):'';proposta=!!cat;
  $s('scoCat').innerHTML=opzioniCat(cat||'altro');$s('scoCatNota').hidden=!proposta;
  // stato di ogni campo: '' sicuro · 'incerto' letto ma non sicuro · 'nonletto' vuoto da scrivere · 'vuota' lettura non riuscita (C4)
  stati.tot=vuota?'vuota':r.totale==null?'nonletto':r.totaleSicuro?'':'incerto';
  stati.data=vuota?'vuota':!r.data?'nonletto':r.dataSicura?'':'incerto';
  tocchi={tot:false,data:false};righe2();$s('scoModal').querySelector('.sheet').scrollTop=0;}
const totVal=()=>{const v=leggiNumero($s('scoTot').value,true);return v>0?r2(v):null;};
const dataVal=()=>/^\d{4}-\d{2}-\d{2}$/.test($s('scoData').value)?$s('scoData').value:null;
// riga arancio (⚠) o errore rosso (dopo aver toccato e lasciato vuoto), mai tutte e due (02 §9, §19)
function righe2(){
  const W={tot:{incerto:'⚠ Da controllare: la lettura non è sicura.',nonletto:'⚠ Totale non letto: scrivilo tu.'},data:{incerto:'⚠ Da controllare: la lettura non è sicura.',nonletto:'⚠ Data non letta: scrivila tu.'}};
  const E={tot:'Scrivi un importo più grande di 0.',data:'Scegli un giorno.'};
  for(const [k,id,ok] of [['tot','scoTot',totVal()!=null],['data','scoData',dataVal()!=null]]){
    const err=tocchi[k]&&!ok,w=!err&&W[k][stati[k]];
    $s(id+'E').hidden=!err;$s(id+'E').textContent=err?E[k]:'';
    $s(id+'W').hidden=!w;$s(id+'W').textContent=w||'';
    $s(id).classList.toggle('nonsicuro',!!w);$s(id).classList.toggle('bad',err);}
  $s('scoOk').disabled=!(totVal()!=null&&dataVal()!=null);}
function segna(){const imp=totVal(),data=dataVal();if(imp==null||data==null){tocchi={tot:true,data:true};righe2();return;}
  const cat=$s('scoCat').value||'altro',nome=$s('scoNome').value.trim().slice(0,MAXN);
  const SP=D().spesePers||(D().spesePers={}),id=uid(),now=Date.now();
  const s={id,data,cat,importo:imp,nota:nome,created:now,updatedAt:now}; // 03 S4: solo data, importo, nome e categoria
  const c=g.Scelte?Scelte.copia(cat):{};if(c.catNome)Object.assign(s,c);
  SP[id]=s;chiudi();changed();render();if($s('dayModal')&&!$s('dayModal').hidden&&typeof apriGiorno==='function'&&typeof selDay!=='undefined')apriGiorno(selDay);
  toast(`✓ Spesa segnata${nome?' · '+nome:''}.`);}
function avvia(){
  document.addEventListener('change',e=>{const i=e.target.closest&&e.target.closest('input[data-scofile]');if(!i)return;const f=i.files&&i.files[0];i.value='';if(f)apri(f);});
  $s('scoClose').addEventListener('click',chiudi);$s('scoStop').addEventListener('click',chiudi);$s('scoAnnulla').addEventListener('click',chiudi);
  $s('scoOk').addEventListener('click',segna);
  for(const [k,id] of [['tot','scoTot'],['data','scoData']]){
    $s(id).addEventListener('input',()=>{if(stati[k]==='incerto')stati[k]='';if(stati[k]==='nonletto'&&(k==='tot'?totVal():dataVal())!=null)stati[k]='';righe2();});
    $s(id).addEventListener('change',()=>righe2());
    $s(id).addEventListener('blur',()=>{tocchi[k]=true;righe2();});}
  $s('scoCat').addEventListener('change',()=>{$s('scoCatNota').hidden=true;});
}
g.Scontrino={leggi,analizza,totaleDa,dataDa,negozioDa,categoriaDa,bottone,apri,chiudi,MAX_SICURO};
if(typeof document!=='undefined'&&document.getElementById('scoModal'))avvia();
})(typeof window!=='undefined'?window:globalThis);
