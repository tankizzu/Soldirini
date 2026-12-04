'use strict';
// ================= Soldirini 24c.10 · movimenti della banca da CSV (D-147, prima banca: ING) =================
// Forma del file: consegne/00-formato-lista-movimenti-ing.md §1. Regole di privacy: 03 tornata 36, E1-E10.
// - Il file si legge solo sul telefono, in memoria: niente rete, niente Drive, niente IndexedDB o localStorage (E1, E2).
// - Si salvano solo data, importo, nome (esercente o creditore, modificabile) e categoria delle spese; per stipendio,
//   pensione e compensi solo "È entrato" con data e importo (D-009). Mai IBAN, carte, BIC, Creditor id, Id Mandato, numeri
//   dei bonifici, nomi e indirizzi delle persone, saldo (E3, E5).
// - Doppioni: per ogni riga vista si salva un'impronta SHA-256 (D().bancaImpronte), non la descrizione (E4).
// - Niente si salva senza il tocco su "Importa".
(function(){
const MAX_BYTE=5*1024*1024,MAX_RIGHE=5000; // E6
const TESTA=['DATA CONTABILE','DATA VALUTA','USCITE','ENTRATE','CAUSALE','DESCRIZIONE OPERAZIONE'];
const SP=()=>D().spesePers||(D().spesePers={});
const EN=()=>D().entrate||(D().entrate={});
const IMP=()=>D().bancaImpronte||(D().bancaImpronte={});
const DC=()=>D().daConfermare||(D().daConfermare={}); // 24c.13 (D-165): entrate da confermare (extra.js)
const CATS=window.CATS_SPESE; // 24c.11 (D-150): lo stesso elenco di attivita.js
const gm=d=>`${d.slice(8)}/${d.slice(5,7)}`;
const segno=v=>(v<0?'−':'+')+eur(Math.abs(v));

// ---------- lettura del file ----------
// E7: UTF-8 (anche con BOM); se non è UTF-8 valido, Windows-1252. Mai indovinare a caso.
function decodifica(buf){let t;try{t=new TextDecoder('utf-8',{fatal:true}).decode(buf);}catch(e){t=new TextDecoder('windows-1252').decode(buf);}
  return t.charCodeAt(0)===0xFEFF?t.slice(1):t;}
// vero lettore CSV (RFC 4180): virgolette, "" dentro le virgolette, virgole e a capo dentro i campi, CRLF o LF
function leggiCsv(t){const R=[];let r=[],f='',q=false,campo=false;
  const chiudiRiga=()=>{r.push(f);f='';campo=false;if(r.length>1||r[0]!=='')R.push(r);r=[];};
  for(let i=0;i<t.length;i++){const c=t[i];
    if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++;}else q=false;}else f+=c;continue;}
    if(c==='"'&&!campo&&f===''){q=true;campo=true;continue;}
    if(c===','){r.push(f);f='';campo=false;continue;}
    if(c==='\r'){if(t[i+1]==='\n')i++;chiudiRiga();if(R.length>MAX_RIGHE+2)return null;continue;}
    if(c==='\n'){chiudiRiga();if(R.length>MAX_RIGHE+2)return null;continue;}
    f+=c;campo=true;}
  if(q)return undefined; // virgolette non chiuse: file rovinato
  if(f!==''||r.length)chiudiRiga();
  return R;}
// E10: niente caratteri di controllo né caratteri che girano il testo
const pulisci=s=>String(s??'').replace(/[\u0000-\u001f\u007f-\u009f\u061c​-‏‪-‮⁦-⁩﻿]/g,' ').replace(/\s+/g,' ').trim();
function dataIt(s){const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s||'');if(!m)return null;const [,g,me,y]=m.map(Number);const x=new Date(y,me-1,g);
  return x.getFullYear()===y&&x.getMonth()===me-1&&x.getDate()===g?`${y}-${pad(me)}-${pad(g)}`:null;}
const cent=v=>Math.round(v*100);

// testo → {err} oppure {mov, saldoOk, dal, al}
function analizza(testo){
  const R=leggiCsv(testo);if(R===null)return {err:'grande'};if(R===undefined)return {err:'rovinato'};
  return analizzaRighe(R);}
// righe del CSV (o dell'Excel portato nella stessa forma) → {err} oppure {mov, saldoOk, dal, al}
function analizzaRighe(R){
  if(!R.length)return {err:'banca'};
  const h=R[0].map(x=>pulisci(x).toUpperCase());
  if(h.length!==TESTA.length||h.some((x,i)=>x!==TESTA[i]))return {err:'banca'};
  let ini=null,fin=null;const mov=[];
  for(const r0 of R.slice(1)){
    if(r0.length!==TESTA.length)return {err:'rovinato'};
    const r=r0.map(pulisci);const [dc,dv,usc,ent,caus,desc]=r;
    if(!caus&&/^saldo (iniziale|finale)$/i.test(desc)){const v=leggiNumero(ent||usc,true);if(v==null||!dataIt(dc))return {err:'rovinato'};
      if(/iniziale/i.test(desc))ini={v,data:dataIt(dc)};else fin={v,data:dataIt(dc)};continue;}
    const data=dataIt(dc),val=dv?dataIt(dv):data;
    if(!data||!val||!caus||(usc&&ent)||(!usc&&!ent))return {err:'rovinato'};
    const v=leggiNumero(usc||ent,true);
    if(v==null||v===0||(usc&&v>0)||(ent&&v<0))return {err:'rovinato'};
    mov.push({dc:data,dv:val,v,caus,desc,grezzo:r0.join('\u0001'),pulito:r.join('\u0001')});}
  if(!mov.length)return {err:'vuoto'};
  const somma=mov.reduce((a,m)=>a+cent(m.v),0);
  const saldoOk=!!(ini&&fin)&&cent(ini.v)+somma===cent(fin.v);
  const date=mov.map(m=>m.dc).sort();
  return {mov,saldoOk,dal:ini?.data||date[0],al:fin?.data||date[date.length-1]};}

// ---------- 24c.11 (D-153): la stessa lista in Excel (.xlsx) ----------
// Si legge con JSZip (già nell'app) e il lettore XML del browser: niente librerie nuove, niente rete. Solo i valori delle celle
// (testi e numeri), mai formule, collegamenti o macro (E8); ogni parte del file al massimo 20 MB dopo la decompressione.
// La lista diventa righe nella stessa forma del CSV (date GG/MM/AAAA, importi "+1.500,00" in ENTRATE o "-4,50" in USCITE):
// così valgono gli stessi controlli, le stesse proposte e la stessa impronta (lo stesso movimento in CSV e in Excel = "Già importato").
const MAX_PARTE=20*1024*1024;
function leggiFino(f,max){return new Promise((ok,ko)=>{const parti=[];let n=0,fine=false;const st=f.internalStream('uint8array');
  st.on('data',c=>{if(fine)return;n+=c.length;if(n>max){fine=true;st.pause();ko(new Error('grande'));return;}parti.push(c);})
    .on('error',e=>{if(!fine){fine=true;ko(e);}})
    .on('end',()=>{if(fine)return;fine=true;const b=new Uint8Array(n);let o=0;for(const c of parti){b.set(c,o);o+=c.length;}ok(b);}).resume();});}
const xml=t=>new DOMParser().parseFromString(t,'application/xml');
const figli=(el,nome)=>[...el.getElementsByTagName('*')].filter(x=>x.localName===nome);
const testoDi=el=>figli(el,'t').map(t=>t.textContent).join('');
const colonna=ref=>{const m=/^([A-Z]+)/.exec(ref||'');if(!m)return -1;let n=0;for(const c of m[1])n=n*26+c.charCodeAt(0)-64;return n-1;};
const fmtData=d=>`${d.slice(8)}/${d.slice(5,7)}/${d.slice(0,4)}`;
const fmtImp=v=>{const [i,dec]=Math.abs(v).toFixed(2).split('.');return (v<0?'-':'+')+i.replace(/\B(?=(\d{3})+(?!\d))/g,'.')+','+dec;};
function dataExcel(v,base1904){if(typeof v==='number'){if(!(v>0&&v<200000))return '';const t=Date.UTC(base1904?1904:1899,base1904?0:11,base1904?1:30)+Math.round(v)*86400000;
    const x=new Date(t);return `${pad(x.getUTCDate())}/${pad(x.getUTCMonth()+1)}/${x.getUTCFullYear()}`;}
  return pulisci(v);}
const TESTA_X=['DATA CONTABILE','DATA VALUTA','CAUSALE','DESCRIZIONE OPERAZIONE','IMPORTO IN EURO'];
async function analizzaXlsx(buf){
  let z;try{z=await JSZip.loadAsync(buf);}catch(e){return {err:'banca'};}
  // 24c.14 (03, tornata 51 §1): una parte con <!DOCTYPE vale "rovinata" (i file Excel veri non lo usano: niente entità)
  const parte=async nome=>{const f=z.file(nome);if(!f)return null;const t=new TextDecoder().decode(await leggiFino(f,MAX_PARTE));if(/<!DOCTYPE/i.test(t))throw new Error('rovinato');return t;};
  try{
    const wbT=await parte('xl/workbook.xml');if(!wbT)return {err:'banca'};const wb=xml(wbT);
    const base1904=figli(wb,'workbookPr').some(x=>/^(1|true)$/.test(x.getAttribute('date1904')||''));
    // il primo foglio, dal suo collegamento; se manca, sheet1.xml
    let percorso='xl/worksheets/sheet1.xml';const primo=figli(wb,'sheet')[0];const relsT=await parte('xl/_rels/workbook.xml.rels');
    if(primo&&relsT){const rid=[...primo.attributes].find(a=>a.localName==='id')?.value;const r=figli(xml(relsT),'Relationship').find(x=>x.getAttribute('Id')===rid);
      const t=r&&r.getAttribute('Target');if(t&&!/^[a-z]+:/i.test(t))percorso=t.startsWith('/')?t.slice(1):'xl/'+t.replace(/^\.\//,'');}
    const ssT=await parte('xl/sharedStrings.xml');const SS=ssT?figli(xml(ssT),'si').map(testoDi):[];
    const shT=await parte(percorso);if(!shT)return {err:'banca'};
    const righe=figli(xml(shT),'row');if(righe.length>MAX_RIGHE+40)return {err:'grande'};
    const G=righe.map(r=>{const out=[];for(const c of figli(r,'c')){const i=colonna(c.getAttribute('r'));if(i<0||i>50)continue;const t=c.getAttribute('t');
        const v=figli(c,'v')[0]?.textContent;let x='';
        if(t==='s')x=SS[+v]??'';else if(t==='inlineStr')x=testoDi(c);else if(t==='str'||t==='e')x=v??'';else if(t==='b')x=v==='1'?'VERO':'FALSO';
        else if(v!=null&&v!==''&&isFinite(+v))x=+v;
        out[i]=x;}return out;});
    // intestazione: le 5 colonne una dopo l'altra (nel file vero dalla colonna B, riga 12)
    let hr=-1,c0=-1;
    for(let r=0;r<G.length&&r<60&&hr<0;r++)for(let c=0;c<G[r].length;c++){if(TESTA_X.every((h,k)=>pulisci(G[r][c+k]).toUpperCase()===h)){hr=r;c0=c;break;}}
    if(hr<0)return {err:'banca'};
    // testata (prima dell'intestazione): saldi e periodo, solo per il controllo; il saldo non si salva
    const testata=G.slice(0,hr).flat().filter(x=>typeof x==='string').map(pulisci).join(' | ');
    const saldo=re=>{const m=re.exec(testata);return m?m[1]:null;};
    const ini=saldo(/Saldo iniziale:?\s*([+-]?\d{1,3}(?:\.\d{3})*,\d{2})/i),fin=saldo(/Saldo finale:?\s*([+-]?\d{1,3}(?:\.\d{3})*,\d{2})/i);
    const per=/dal (\d{2}\/\d{2}\/\d{4}) al (\d{2}\/\d{2}\/\d{4})/i.exec(testata);
    const R=[TESTA.slice()],mov=[];
    for(const r of G.slice(hr+1)){const x=r.slice(c0,c0+5);if(x.every(v=>v===undefined||v===''))continue;
      const [dc,dv,caus,desc,imp]=x;const v=typeof imp==='number'?imp:leggiNumero(pulisci(imp),true);
      if(v==null||!isFinite(v))return {err:'rovinato'};const f=fmtImp(v);
      mov.push([dataExcel(dc,base1904),dataExcel(dv,base1904),v<0?f:'',v<0?'':f,pulisci(caus),pulisci(desc)]);}
    if(!mov.length)return {err:'vuoto'};
    const dal=per?per[1]:mov[0][0],al=per?per[2]:mov[mov.length-1][0];
    const conSegno=x=>/^[+-]/.test(x)?x:'+'+x;
    if(ini)R.push([dal,'','',conSegno(ini),'','Saldo iniziale']);
    R.push(...mov);
    if(fin)R.push([al,'','',conSegno(fin),'','Saldo finale']);
    return analizzaRighe(R);
  }catch(e){return {err:e&&e.message==='grande'?'grande':'rovinato'};}}

// ---------- cosa c'è nella descrizione (solo per capire la riga: niente di questo si salva, tranne il nome proposto) ----------
const tra=(s,re)=>{const m=re.exec(s);return m?pulisci(m[1]):'';};
const PAROLE_VUOTE=new Set(['spa','srl','srls','snc','sas','coop','societa','italia','servizi','the','and','per','del','della','dei','con']);
const parole=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').split(/[^a-z0-9]+/).filter(w=>w.length>=3&&!PAROLE_VUOTE.has(w));
const nomeComune=(a,b)=>{const B=parole(b);return parole(a).some(w=>B.includes(w));};
// 24c.41 · DM-7 (D-199 punto 7, libro dei casi di 04): le parole corte valgono solo come parola intera, anche in fondo al nome
// («NEGOZIO ESEMPIO BARI» non è un bar, «DISTRIBUTORE ENI» è benzina); le parole lunghe come prima. Le spese già salvate non cambiano.
const intera=L=>new RegExp(`(^|[^a-z0-9])(${L})(?![a-z0-9])`);
const CORTE={bar:intera('bar|pub'),spesa:intera('coop|pam|md|aldi'),trasporti:intera('esso|eni|ip|q8|atm')};
function catDaNome(n){const s=String(n||'').toLowerCase();
  if(CORTE.bar.test(s)||/\b(caff|cafe|ristor|pizz|trattor|osteria|gelat|pasticc|mcdonald|burger)/.test(s))return 'bar';
  if(/(paypal|amazon|stream|netflix|spotify|ebay|zalando|apple\.com|google)/.test(s))return 'online';
  if(CORTE.spesa.test(s)||/(conad|esselunga|lidl|carrefour|eurospin|penny|famila|despar|supermerc|ipercoop)/.test(s))return 'spesa';
  if(CORTE.trasporti.test(s)||/(enilive|tamoil|benzin|carbur|trenitalia|italo|autostrad|telepass|atac|taxi|parcheg)/.test(s))return 'trasporti';
  return 'negozio';}
const MESE_N=s=>MESI.indexOf(String(s||'').toLowerCase())+1;

// voci a cui si può collegare un movimento
const fissiNel=ym=>(window.fissiDel?fissiDel(ym):[]).map(x=>x.f);
// importo entro il 10% e una parola del nome in comune; con stessoImporto (addebiti diretti, MB18 di 04) basta anche l'importo
// uguale al centesimo, senza parole in comune
function fissoSimile(ym,nome,imp,stessoImporto){const a=Math.abs(imp),F=fissiNel(ym),fi=f=>leggiNumero(f.importo)??0;
  return F.find(f=>fi(f)>0&&Math.abs(a-fi(f))<=fi(f)*0.10+0.005&&nomeComune(f.nome,nome))
    ||(stessoImporto?F.find(f=>fi(f)>0&&cent(fi(f))===cent(a)):null)
    ||F.find(f=>fi(f)>0&&uguale(f.nome,nome))||null;} // 24c.41 · D-188 n. 10 b: nome uguale, anche oltre il 10% (con «La banca dice»)
const uguale=(a,b)=>{const x=parole(a).join(' ');return !!x&&x===parole(b).join(' ');};
// 24c.41 · D-188 n. 10 b (consiglio A, domanda 73): collegata a un'uscita fissa con un altro importo, conta l'uscita fissa e la riga lo dice
const bancaDice=(f,v)=>{const fi=leggiNumero(f.importo)??0;return cent(fi)===cent(Math.abs(v))?'':` La banca dice ${eur(Math.abs(v))}, l'uscita fissa conta ${eur(fi)}.`;};
function vociStipendio(ym){const out=[];
  for(const l of lavori())out.push({val:`en:lav|${l.id}|${ym}`,txt:`È entrato · stipendio di ${monthName(ym)} (${l.nome||'Lavoro'})`,nome:l.nome||''});
  const P=window.Pensione;if(P&&P.profilo&&P.profilo())out.push({val:`en:pen|${ym}`,txt:`È entrata · pensione di ${monthName(ym)}`,nome:'pensione'});
  return out;}
function vociProgetti(ym){if(!window.Entrate)return [];
  return Entrate.voci(ym).filter(v=>v.tipo==='prog'&&!v.ent).map(v=>{const m=v.key.split('|')[2]||'';const mese=MESI[+m.slice(5)-1]||'';
    return {val:'pg:'+v.key.slice(5),txt:`Entrati · ${v.t==='r'?'rimborsi':'compensi'} di ${mese} (${v.fonteNome})`,imp:v.pr.imp,t:v.t,nome:v.fonteNome,mese,ym:m};});}
// 24c.41 · D-188 n. 9 (consiglio A): le stesse due frasi della finestra «Entrata da confermare», per la scelta dei compensi
function notePg(r){const x=r.val.startsWith('pg:')?r.scelte.find(s=>s.val===r.val):null;if(!x||x.t!=='o')return [];const out=[];
  if(/^\d{4}-\d{2}$/.test(x.ym||'')&&r.data.slice(0,4)!==x.ym.slice(0,4))out.push(`Contano nelle tasse del ${r.data.slice(0,4)}: conta l’anno in cui ti pagano.`);
  if(x.imp!=null&&Math.abs(r2(r.v-x.imp))>1)out.push(`Il progetto aspetta ${eur(x.imp)}: per le tasse conta tutto il mese come pagato.`);
  return out;}

// una proposta per ogni movimento: {nome, info, avviso, scelte:[{val,txt}], val, data, contaIn}
// 24c.12: testi definitivi di 02 (tornata 49, tabella del mockup); "Non importare" al posto di "Ignora"
function proponi(m){const c=m.caus.toLowerCase(),d=m.desc;const ym=m.dv.slice(0,7);let nome='',info='',avviso='',data=m.dv,val='no',contaIn=null,chi='',fonte='',ora='',carta=false;const scelte=[];
  const spese=cat=>CATS.map(k=>({val:'sp:'+k[0],txt:`Spesa · ${k[1]} ${k[2]}`})).sort((a,b)=>(b.val==='sp:'+cat)-(a.val==='sp:'+cat));
  const ignora=(t='Non importare')=>({val:'no',txt:t});
  const daConf={val:'dc:',txt:'Entrata da confermare · scegli dopo cos’è'}; // 24c.13 (D-165)
  const fissi=()=>fissiNel(ym).map(x=>({val:'fx:'+x.id,txt:`Uscita fissa «${x.nome}» · già contata`}));
  if(c==='pagamento carta'){
    data=dataIt(tra(d,/Operazione \S+ del (\d{2}\/\d{2}\/\d{4})/))||m.dv;
    nome=tra(d,/ presso (.+?)(?: - Transazione.*)?$/)||'Pagamento con carta';
    const div=tra(d,/Div=([A-Z]{3})/);
    if(data.slice(0,7)!==m.dc.slice(0,7))contaIn=data.slice(0,7); // acquisto di un mese, in banca il mese dopo
    if(m.v>0){ // MB5 (04): reso o storno sulla carta: non è una spesa, e non c'è la scelta "Spesa"
      info=`Carta: reso del ${gm(data)} (in banca il ${gm(m.dc)}). Soldi restituiti sulla carta: non è una spesa.`;scelte.push(ignora());val='no';contaIn=null;} // 24c.14: testo definitivo di 02
    else{
      info=`Carta: acquisto del ${gm(data)}${div&&div!=='EUR'?' in '+div:''} (in banca il ${gm(m.dc)}).`;
      const f=fissoSimile(data.slice(0,7),nome,m.v);const cat=catDaNome(nome); // MB6 (04): abbonamento pagato con la carta
      scelte.push(...fissiNel(data.slice(0,7)).map(x=>({val:'fx:'+x.id,txt:`Uscita fissa «${x.nome}» · già contata`})),...spese(cat),ignora());
      val=f?'fx:'+f.id:'sp:'+cat;if(f)info+=` Sembra l'uscita fissa «${f.nome}», che conta già nel mese.`+bancaDice(f,m.v);
      ora=tra(d,/ alle ore (\d{2}:\d{2})/);carta=true;}}
  else if(c==='addebito diretto'){
    nome=tra(d,/Creditor id\. \S+ (.+?) Id Mandato/)||'Addebito diretto';
    const f=fissoSimile(ym,nome,m.v,true);
    info=f?`Addebito diretto: sembra l'uscita fissa «${f.nome}», che conta già nel mese.`+bancaDice(f,m.v):'Addebito diretto: nessuna uscita fissa simile.';
    scelte.push(...fissi(),...spese('casa'),ignora());val=f?'fx:'+f.id:'sp:casa';}
  else if(c==='accredito stipendio/pensione'){
    nome=tra(d,/Anagrafica Ordinante (.+?)(?: Note:|$)/)||'Stipendio o pensione';const note=tra(d,/ Note: (.*)$/);
    const per=/periodo ([a-zà-ú]+) (\d{4})/i.exec(d);const n=per?MESE_N(per[1]):0;const ymC=n?`${per[2]}-${pad(n)}`:ym;
    const V=vociStipendio(ymC);scelte.push(...V,ignora());
    // MB12 (04): "INPS" nell'ordinante o "pension" nella nota → pensione, se c'è il profilo (forma vera dell'accredito INPS non vista)
    const pen=/\bINPS\b/i.test(nome)||/pension/i.test(note)?V.find(x=>x.nome==='pensione'):null;
    const v=pen||V.find(x=>x.nome!=='pensione'&&nomeComune(x.nome,nome))||V.find(x=>x.nome!=='pensione')||V[0];
    if(v){const gia=Entrate.voce(v.val.slice(3))?.ent;val=gia?'no':v.val;
      info=gia?`Già segnato come entrato il ${gm(gia.data)}.`:v.nome==='pensione'?`Pensione di ${monthName(ymC)}: si segna «È entrata», non un'entrata in più.`:`Stipendio di ${monthName(ymC)}: si segna «È entrato» sul lavoro, non un'entrata in più.`;
      // MB14 (04): arrivato prima del mese dello stipendio → lo stesso avviso della finestra "È entrato" (D-052)
      if(!gia&&m.dv.slice(0,7)<ymC)avviso=`⚠ Data insolita: è prima di ${monthName(ymC)}, il mese ${v.nome==='pensione'?'della pensione':'dello stipendio'}. Se è giusta, importa pure.`;}
    else info='Nelle impostazioni non c’è un lavoro o una pensione da segnare.';}
  else if(c==='accredito bonifico'){
    // N1 di 03: il nome di chi manda viene solo da "Anagrafica Ordinante" fino a " Note:" (pulito e tagliato a 60 al salvataggio)
    chi=tra(d,/Anagrafica Ordinante (.+?)(?: Note:|$)/);nome=chi||'Bonifico ricevuto';fonte='bonifico';
    const note=tra(d,/ Note: (.*)$/);
    const V=vociProgetti(ym);const rimb=/rimbors/i.test(note);
    const punti=x=>(x.imp!=null&&Math.abs(x.imp-m.v)<0.005?4:0)+(nomeComune(x.nome,nome)?2:0)+(rimb===(x.t==='r')?1:0);
    // 24c.13 (D-165): un bonifico ricevuto che non è un compenso o un rimborso riconosciuto va tra le "Entrate da confermare",
    // con data, importo e nome di chi lo manda: non conta finché l'utente non sceglie cos'è (Riepilogo → Ancora da incassare)
    V.sort((a,b)=>punti(b)-punti(a));scelte.push(...V,daConf,ignora());const best=V[0];val=best&&punti(best)>=2?best.val:'dc:';
    info=val!=='dc:'?`Bonifico ricevuto: sembra ${best.t==='r'?'il rimborso':'il compenso'} di ${best.mese} del progetto «${best.nome}».`:'Bonifico ricevuto: non sembra uno stipendio né un compenso. Va tra le «Entrate da confermare», dove scegli cos’è. Finché non scegli, non conta.';} // 24c.14: testo di 02
  else if(c==='bonifico in uscita'){
    const note=tra(d,/ Note: (.*)$/);nome=note||'Bonifico'; // 03, decisione 1: niente nomi delle persone, si propone la nota
    info=note?`Bonifico fatto, con la nota «${note}».`:'Bonifico fatto, senza nota.';
    const f=fissoSimile(ym,nome,m.v);const cat=/(affitt|mutuo|condomin|bollett)/i.test(note)?'casa':'altro';if(f)info+=` Sembra l'uscita fissa «${f.nome}», che conta già nel mese.`+bancaDice(f,m.v);
    scelte.push(...fissi(),...spese(cat),ignora());val=f?'fx:'+f.id:'sp:'+cat;}
  else if(c==='giroconto'){nome='Giroconto';info='Giroconto: soldi spostati su un tuo conto, non è una spesa.';
    scelte.push(ignora('Non importare (soldi tuoi)'));if(m.v<0)scelte.push(...spese('altro'));val='no';}
  else{nome=m.caus;info=m.caus;if(m.v<0){scelte.push(...spese('altro'),ignora());val='sp:altro';}else{scelte.push(daConf,ignora());val='dc:';fonte='accredito';info='Soldi arrivati sul conto, ma Soldirini non sa cosa sono. Vanno tra le «Entrate da confermare», dove scegli cos’è. Finché non scegli, non contano.';}} // 24c.13 (D-165): entrata sconosciuta; 24c.14 testo di 02
  return {nome:nome.slice(0,60),chi:chi.slice(0,60),fonte,info,avviso,scelte,val,data,contaIn,ora,carta};}

// 24c.41 · controlli sulle righe insieme (uno a uno), dopo le proposte. Solo in memoria: niente si salva.
// DM-6 (D-199 punto 6): pagamento con la carta con una spesa della mail confermata (origine «mail») dello stesso giorno, importo
// diverso e almeno una parola del nome in comune → «Non importare» con la frase di 02. Una spesa della mail spiega una riga sola,
// la prima per ora. Le spese della mail con lo stesso importo di una riga (doppione «Già segnata dalla mail», DM-2) restano fuori.
// D-188 n. 10 c (consiglio A, domanda 74): riga proposta come spesa con una spesa scritta a mano dello stesso importo, data uguale o
// di un giorno prima o dopo → parte spenta (si può riaccendere) con «Forse l'hai già scritta». Anche qui una spesa per riga.
const corto=t=>{t=String(t||'');return t.length>24?t.slice(0,24)+'…':t;};
const giorniTra=(a,b)=>Math.round((Date.UTC(+a.slice(0,4),+a.slice(5,7)-1,+a.slice(8,10))-Date.UTC(+b.slice(0,4),+b.slice(5,7)-1,+b.slice(8,10)))/864e5);
const RE_DATA=/^\d{4}-\d{2}-\d{2}$/;
function controlliRighe(L){
  const vive=Object.values(SP()).filter(s=>s&&typeof s==='object'&&!s.deleted&&typeof s.data==='string'&&RE_DATA.test(s.data)&&(leggiNumero(s.importo)??0)>0);
  const mail=vive.filter(s=>s.origine==='mail'),mano=vive.filter(s=>!s.origine);
  const righe=L.map((r,i)=>({r,i})).filter(x=>!x.r.gia&&x.r.carta&&x.r.v<0).sort((a,b)=>(a.r.data+a.r.ora).localeCompare(b.r.data+b.r.ora)||a.i-b.i);
  const chiave=(d,c)=>d+'|'+c,usate=new Set();
  const chiaviRighe=new Set(righe.map(x=>chiave(x.r.data,-cent(x.r.v))));
  const libere=mail.filter(s=>!chiaviRighe.has(chiave(s.data,cent(leggiNumero(s.importo)))));
  for(const {r} of righe){if(mail.some(s=>chiave(s.data,cent(leggiNumero(s.importo)))===chiave(r.data,-cent(r.v))))continue; // DM-2: non qui
    const s=libere.find(s=>!usate.has(s)&&s.data===r.data&&nomeComune(s.nota,r.nome));if(!s)continue;usate.add(s);
    r.val='no';r.on=false;r.forse=`Forse è la spesa «${corto(s.nota)}» segnata dalla mail con un altro importo (${eur(leggiNumero(s.importo))}). Se è la stessa, lascia «Non importare» e correggi l'importo di quella spesa.`;}
  const prese=new Set();
  for(const r of L){if(r.gia||r.forse||!r.val.startsWith('sp:')||!(r.v<0))continue;
    const s=mano.find(s=>!prese.has(s)&&cent(leggiNumero(s.importo))===-cent(r.v)&&Math.abs(giorniTra(s.data,r.data))<=1);if(!s)continue;prese.add(s);
    r.on=false;r.forse=`Forse l'hai già scritta: ${corto(s.nota||'Spesa')} ${eur(leggiNumero(s.importo))} del ${gm(s.data)}.`;}}

// 24c.11 (D-152): il mese parte dallo stipendio. Nella lista si cercano gli accrediti di stipendio o pensione (data valuta).
// Ogni movimento conta nei soldi del mese dell'ultimo stipendio arrivato prima di lui o nello stesso giorno; quelli prima del primo
// stipendio contano nel mese prima di quello dello stipendio. Un movimento si sposta al massimo al mese prima del suo (mai in avanti,
// mai più indietro): così una lista lunga senza lo stipendio di un mese non sposta tutto. Senza stipendi nella lista non cambia niente.
// La data vera non si tocca: il mese si salva a parte (meseConto) solo quando è diverso da quello della data.
function meseDaStipendio(mov){const S=mov.filter(m=>m.caus.toLowerCase()==='accredito stipendio/pensione').map(m=>m.dv).sort();
  for(const r of L){r.mc=null;if(!S.length)continue;const proprio=r.data.slice(0,7);const prima=S.filter(d=>d<=r.data);
    let m=prima.length?prima[prima.length-1].slice(0,7):mesePrima(S[0].slice(0,7));
    if(m>proprio)m=proprio;if(m<mesePrima(proprio))m=mesePrima(proprio);
    if(m!==proprio)r.mc=m;}}
const nomeMese=(m,d)=>MESI[+m.slice(5)-1]+(m.slice(0,4)===d.slice(0,4)?'':' '+m.slice(0,4));
// "Conta in {mese}." (02): il mese dello stipendio (D-152) o, per la carta, quello dell'acquisto se in banca è arrivata il mese dopo
const contaIn=r=>sposta(r)?r.mc:(r.contaIn&&/^sp:/.test(r.val)?r.contaIn:null);
const sposta=r=>!!r.mc&&/^(sp|en|pg|dc):/.test(r.val);

// impronta della riga del file (E4): SHA-256, si salva solo questa
// 24c.11: si calcola sulla riga con gli spazi già sistemati (uguale per CSV ed Excel); si riconosce anche l'impronta della riga
// così com'era nel file, salvata dalla 24c.10
async function impronta(t){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('soldirini-banca|'+t));
  return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');}

// ---------- finestra "Movimenti da importare" ----------
let L=null; // righe della finestra, solo in memoria
// 24c.17 (D-160): il file così com'è, solo in memoria e solo finché la finestra è aperta (03, tornata 52 §2 punti 3 e 5);
// chiudendo la finestra si perde: vale «Non conservarlo». Mai in localStorage, nella copia di sicurezza o nei dati.
let FILE=null,dopoImp=null,PERIODO=null;
// 24c.12: errori del file sotto il pulsante usato (02: testo --err, role="alert"), finché non si sceglie un altro file
const ERRORI={banca:'Questo file non è la lista movimenti di ING in CSV o Excel, l\'unica che Soldirini sa leggere per ora. Non è stato importato niente.',
  grande:'Il file è troppo grande (più di 5 MB o di 5.000 righe): scarica un periodo più breve. Non è stato importato niente.',
  rovinato:'Una riga del file non si legge bene, quindi non è stato importato niente. Prova a scaricare di nuovo la lista.',
  vuoto:'Nel file non ci sono movimenti: controlla il periodo scelto in banca.'};
let ultimo=null;
function errore(t){for(const e of document.querySelectorAll('.bcerr')){e.textContent='';e.hidden=true;}
  if(!t)return;const btn=ultimo&&document.contains(ultimo)&&!ultimo.closest('[hidden]')?ultimo:null;
  let el=btn&&(btn.closest('.bcimp')?.querySelector('.bcerr')||btn.closest('.acts')?.nextElementSibling);
  if(!el||!el.classList.contains('bcerr'))el=$('bcErr');el.textContent=t;el.hidden=false;}
async function apriFile(file){
  if(!file)return;
  FILE=null;dopoImp=null;PERIODO=null;errore('');if(window.EntrateExtra)EntrateExtra.riquadro([]);
  if(file.size>MAX_BYTE){errore(ERRORI.grande);return;}
  let A,buf,xlsx=false;try{buf=await file.arrayBuffer();const u=new Uint8Array(buf,0,Math.min(4,buf.byteLength));
    // 24c.11 (D-153): un file .xlsx è uno zip (comincia con "PK"); tutto il resto si legge come CSV
    xlsx=u[0]===0x50&&u[1]===0x4B;A=xlsx?await analizzaXlsx(buf):analizza(decodifica(buf));}catch(e){A={err:'rovinato'};}
  if(A.err){errore(ERRORI[A.err]);return;}
  FILE={buf,xlsx,dal:A.dal,al:A.al};
  // 24c.43 (SS-13 di 04): periodo della lista e giorni degli accrediti di stipendio o pensione, per il mese completo; si salvano
  // (solo queste date) quando si importa
  PERIODO={dal:A.dal,al:A.al,stip:A.mov.filter(m=>m.caus.toLowerCase()==='accredito stipendio/pensione').map(m=>m.dv)};
  const imp=IMP();
  const vista=h=>!!imp[h]&&!imp[h].deleted;
  L=await Promise.all(A.mov.map(async m=>{const p=proponi(m);const h=await impronta(m.pulito);const gia=vista(h)||(m.grezzo!==m.pulito&&vista(await impronta(m.grezzo)));
    return {...p,v:m.v,h,gia,on:!gia&&p.val!=='no'};}));
  meseDaStipendio(A.mov);controlliRighe(L);
  $('bcSub').textContent=`Lista movimenti ING · dal ${gm(A.dal)}/${A.dal.slice(0,4)} al ${gm(A.al)}/${A.al.slice(0,4)} · ${L.length===1?'1 movimento':L.length+' movimenti'}`;
  $('bcAvviso').hidden=A.saldoOk;$('bcOk').hidden=!A.saldoOk;
  disegna();$('bcModal').hidden=false;$('bcModal').querySelector('.sheet').scrollTop=0;document.body.classList.add('noscroll');}
function riga(r,i){
  const nomeVisibile=r.val.startsWith('sp:');
  return `<div class="bcrow${r.gia?' gia':''}${r.on?'':' off'}" data-bc="${i}">
    <label class="check bchk"><input type="checkbox" data-bcon="${i}" ${r.on?'checked':''} ${r.gia?'disabled':''} aria-label="Importa il movimento del ${gm(r.data)} di ${segno(r.v)}">
      <span class="bcd">${gm(r.data)}</span><span class="bcn">${esc(r.nome)}</span><b class="bci ${r.v<0?'usc':'ent'}">${segno(r.v)}</b></label>
    <small class="muted bcinfo">${r.gia?'<span class="bctag">Già importato</span> Questo movimento è già in Soldirini.':esc(r.info)+(contaIn(r)?`<span class="bcmese"> Conta in ${esc(nomeMese(contaIn(r),r.data))}.</span>`:'')}</small>
    ${!r.gia&&r.avviso?`<small class="bcinfo bcavv">${esc(r.avviso)}</small>`:''}
    ${!r.gia&&r.forse?`<small class="muted bcinfo bcforse">${esc(r.forse)}</small>`:''}
    ${r.gia?'':notePg(r).map(t=>`<small class="muted bcinfo bcpg">${esc(t)}</small>`).join('')}
    ${r.gia?'':`<select data-bcs="${i}" aria-label="Cosa fare con il movimento del ${gm(r.data)}">${r.scelte.map(s=>`<option value="${esc(s.val)}" ${s.val===r.val?'selected':''}>${esc(s.txt)}</option>`).join('')}</select>
    ${nomeVisibile?`<label class="bccampo"><span class="muted sm">Nome della spesa</span><input data-bcnome="${i}" value="${esc(r.nome)}" maxlength="60" autocomplete="off"></label>`:''}
    ${r.val==='dc:'&&r.fonte==='bonifico'?`<label class="bccampo"><span class="muted sm">Nome di chi manda (puoi cambiarlo o cancellarlo)</span><input data-bcchi="${i}" value="${esc(r.chi)}" maxlength="60" autocomplete="off"></label>`:''}`}
  </div>`;}
function disegna(){const tutti=L.length&&L.every(r=>r.gia);modo(false);
  // 24c.17 (D-160, 02 tornata 52 schermo B4): tutto già importato → sotto la nota la riga grigia e «Come cancellarlo»
  $('bcList').innerHTML=(tutti?`<div class="note bcnote">Tutti i movimenti di questo file sono già in Soldirini: non c\'è niente di nuovo da importare.</div>
    <p class="muted sm bcresta">Il file che hai scaricato è ancora nel telefono. <button type="button" class="btn link sm" data-bcpassi aria-expanded="false">Come cancellarlo</button></p><div class="bcpassi" hidden>${passi()}</div>`:'')+L.map(riga).join('');
  $('bcAnn').textContent=tutti?'Chiudi':'Annulla';aggiornaTot();}
const pl=(n,uno,tanti)=>`${n} ${n===1?uno:tanti}`;
// conto per tipo (piede e messaggio finale): le parti a 0 non si scrivono
function contoTipi(S){const k=t=>S.filter(r=>r.val.startsWith(t));const sp=k('sp:').length,fx=k('fx:').length,dc=k('dc:').length;
  const en=k('en:'),pg=k('pg:');const st=en.filter(r=>r.val.startsWith('en:lav')).length,pe=en.length-st,ri=pg.filter(r=>r.val.endsWith('|r')).length,co=pg.length-ri;
  const ent=[st&&pl(st,'stipendio','stipendi'),pe&&pl(pe,'pensione','pensioni'),ri&&pl(ri,'rimborso','rimborsi'),co&&pl(co,'compenso','compensi')].filter(Boolean);
  return {sp,fx,dc,ne:en.length+pg.length,piede:[sp&&pl(sp,'spesa','spese'),ent.length&&ent.join(' e ')+(ent.length===1&&(st+pe+ri+co)===1?' entrato':' entrati'),dc&&(dc===1?'1 entrata da confermare':`${dc} entrate da confermare`),fx&&(fx===1?'1 uscita fissa già contata':`${fx} uscite fisse già contate`)].filter(Boolean).join(' · ')};}
function aggiornaTot(){const S=L.filter(r=>r.on&&!r.gia&&r.val!=='no');const u=S.filter(r=>r.v<0).reduce((a,r)=>a-cent(r.v),0)/100,e=S.filter(r=>r.v>0).reduce((a,r)=>a+cent(r.v),0)/100;
  $('bcTot').textContent=S.length?`Uscite ${eur(u)} · Entrate ${eur(e)}`:'Niente da importare';$('bcTipi').textContent=S.length?contoTipi(S).piede:'';
  const b=$('bcImporta');b.textContent=S.length===1?'Importa 1 movimento':`Importa ${S.length} movimenti`;b.disabled=!S.length;}
// ---------- 24c.17 (D-160): cosa fare del file della banca dopo «Importa» (02, tornate 52-54; 03, tornata 52 §2) ----------
const iPhone=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
const PASSI={Android:['Apri l’app «File» (su Samsung «Archivio» o «I miei file»).','Apri «Download».','Tieni premuto il file della banca e tocca «Elimina».','Se c’è il «Cestino», svuotalo per toglierlo del tutto.'],
  iPhone:['Apri l’app «File» e tocca «Sfoglia».','Apri «Download» (in «iCloud Drive» o «Sul mio iPhone»).','Tieni premuto il file della banca e tocca «Elimina».','In «Eliminati di recente» toccalo e scegli «Elimina» per toglierlo del tutto.']};
// prima i passi del telefono in uso; se non si sa, prima Android
function passi(){const o=iPhone()?['iPhone','Android']:['Android','iPhone'];
  return o.map(k=>`<p class="bcpt">${k}</p><ol class="passi">${PASSI[k].map(t=>`<li>${t}</li>`).join('')}</ol>`).join('');}
const MSG_ARCH={gen:'Soldirini non è riuscita a copiare il file su Google Drive. Controlla la connessione e riprova, oppure scegli «Non conservarlo».',
  auth:'Soldirini non è riuscita a copiare il file su Google Drive: l’accesso a Google è scaduto. Tocca di nuovo «Archivia su Drive» per accedere, oppure scegli «Non conservarlo».',
  pieno:'Soldirini non è riuscita a copiare il file su Google Drive: nel tuo Drive non c’è più spazio. Puoi liberarne un po’ e toccare di nuovo «Archivia su Drive», oppure scegliere «Non conservarlo».'};
const conDrive=()=>!!(DB.meta.account&&DB.meta.dataId&&D().root?.id);
// la finestra ha due modi: la lista da importare (com'era) e "Movimenti importati"
function modo(dopo){for(const id of ['bcAvviso','bcOk','bcPrima','bcList','bcTot','bcTipi','bcAnn','bcImporta'])if(dopo)$(id).hidden=true;
  if(!dopo){for(const id of ['bcPrima','bcList','bcTot','bcTipi','bcAnn','bcImporta'])$(id).hidden=false;$('bcTit').textContent='Movimenti da importare';}
  $('bcDopo').hidden=!dopo;$('bcFatto').hidden=!dopo;}
// riquadro delle entrate da confermare (aggiunta 16, 02 tornata 53 §3): prima della scelta senza «Controlla»
function riqConf(){const d=dopoImp;const n=d.ids.filter(id=>DC()[id]&&!DC()[id].deleted).length;if(!n)return '';
  const t=n===1?'<b>Nella lista c’è 1 entrata da confermare.</b> Finché non scegli cos’è, non conta nei soldi.':`<b>Nella lista ci sono ${n} entrate da confermare.</b> Finché non scegli cosa sono, non contano nei soldi.`;
  const domanda=d.stato==='domanda'||d.stato==='copio';
  return `<div class="note dcnote" role="status"><span>${t}${domanda?' «Controlla» compare dopo la domanda qui sotto.':''}</span>${domanda?'':'<button type="button" class="btn sm" data-bccontrolla aria-label="Controlla le entrate da confermare">Controlla</button>'}</div>`;}
function disegnaDopo(){const d=dopoImp;if(!d)return;modo(true);$('bcTit').textContent='Movimenti importati';
  const st=d.stato,copio=st==='copio';let h=`<p class="ok bcfatti"><b>${esc(d.titolo)}</b> ${esc(d.resto)}</p>`+riqConf();
  if(st==='domanda'||copio)h+=`<p class="bcdom">E il file della banca?</p>
    <p class="muted sm">Dentro ci sono anche il tuo IBAN e il tuo nome. Soldirini ne ha preso solo data, importo, nome e categoria dei movimenti.</p>
    <button type="button" class="cpopt bcopt" id="bcArch"${copio?' disabled aria-busy="true"':''}><b>${copio?'<i class="spin" aria-hidden="true"></i>Archivio su Drive…':'Archivia su Drive'}</b><span class="muted">Una copia va nella cartella «Soldirini/Movimenti banca» del tuo Google Drive. Soldirini non la rilegge.</span></button>
    <button type="button" class="cpopt bcopt" id="bcNoCons"${copio?' disabled':''}><b>Non conservarlo</b><span class="muted">Soldirini non tiene nessuna copia.</span></button>
    ${d.err?`<p class="sm err bcarcerr" role="alert">${MSG_ARCH[d.err]}</p>`:''}
    <p class="muted sm bcsolo">Si sceglie solo adesso: chiudendo la finestra, Soldirini non tiene il file.</p>`;
  else if(st==='nocons')h+=`<p class="ok bcesito"><b>✓ Soldirini non ha tenuto il file.</b></p><p class="sm">Il file che hai scaricato è ancora nel telefono. Soldirini non può cancellarlo da sola: se vuoi, toglilo così.</p>${passi()}`;
  // 24c.42 · D-188 n. 2 (domanda 93 A): anche dopo «Archivia» i passi per togliere il file scaricato dal telefono
  else if(st==='archiviato')h+=`<p class="ok bcesito"><b>✓ File archiviato su Drive,</b> nella cartella «Soldirini/Movimenti banca».</p><p class="sm">Il file che hai scaricato è ancora nel telefono, con il tuo IBAN e il tuo nome. Soldirini non può cancellarlo da sola: se vuoi, toglilo così.</p>${passi()}`;
  else h+=`<p class="muted sm">Soldirini non ha tenuto il file. Quello che hai scaricato è ancora nel telefono: se vuoi, toglilo così.</p>${passi()}`; // senza Drive
  $('bcDopo').innerHTML=h;}
// nome della copia: solo la banca e le date della lista, mai il nome originale del file (03, condizione 1)
const nomeArchivio=f=>`Movimenti ING ${f.dal} – ${f.al}.${f.xlsx?'xlsx':'csv'}`;
const MIME_X='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
async function cartellaBanca(){const root=D().root.id;let dir=DB.meta.bancaDir;
  if(dir&&await exists(dir))return dir;
  const q=`name='Movimenti banca' and mimeType='${FOLDER_MIME}' and '${root}' in parents and trashed=false`;
  const r=await gfetch('GET',`${DRIVE}/files?q=${encodeURIComponent(q)}&fields=files(id,appProperties)&spaces=drive&pageSize=10`);
  const f=(r.files||[]).find(x=>x.appProperties?.soldirini==='movimenti-banca');
  dir=f?f.id:(await createFolder('Movimenti banca',root,{soldirini:'movimenti-banca'})).id;
  DB.meta.bancaDir=dir;persist();return dir;} // solo l'id della cartella, sul telefono (03, condizione 3)
async function archivia(){const d=dopoImp;if(!d||!FILE||d.stato!=='domanda')return; // un solo caricamento per file (condizione 6)
  d.stato='copio';d.err='';disegnaDopo();
  try{if(!navigator.onLine)throw new Error('offline');
    await getToken(true); // dopo il tocco dell'utente: se l'accesso è scaduto si riaccede qui
    const dir=await cartellaBanca(),mime=FILE.xlsx?MIME_X:'text/csv';
    // stessi byte del file, senza conversione in Foglio Google; nelle proprietà solo soldirini:'banca' (condizione 2)
    const f=await uploadNew({name:nomeArchivio(FILE),parents:[dir],mimeType:mime,appProperties:{soldirini:'banca'}},new Blob([FILE.buf],{type:mime}),mime);
    if(!f||!f.id)throw new Error('non caricato');
    FILE=null;d.stato='archiviato';}
  catch(e){// niente coda e niente nuovo tentativo automatico (condizione 5, aggiunta 20): si torna alla scelta
    d.stato='domanda';d.err=e instanceof AuthErr||e.status===401?'auth':e.status===403&&/storageQuota|quota/i.test((e.reason||'')+' '+e.message)?'pieno':'gen';}
  if(dopoImp===d)disegnaDopo();}
function nonConservarlo(){const d=dopoImp;if(!d||d.stato!=='domanda')return;FILE=null;d.stato='nocons';d.err='';disegnaDopo();}
function chiudi(){$('bcModal').hidden=true;L=null;FILE=null;PERIODO=null;$('bcList').innerHTML='';$('bcDopo').innerHTML='';
  const d=dopoImp;dopoImp=null;
  // dopo la chiusura il riquadro delle entrate da confermare resta sotto il pulsante usato, come nella 24c.13
  if(d&&window.EntrateExtra)EntrateExtra.riquadro(d.ids,d.dove);
  if([...document.querySelectorAll('.modal')].every(m=>m.hidden))document.body.classList.remove('noscroll');}
function importa(){if(!L)return;const now=Date.now();let n=0,k=0;const imp=IMP();const S=L.filter(r=>!r.gia&&r.on&&r.val!=='no');
  for(const r of L){if(r.gia)continue;
    if(r.on&&r.val!=='no'){const [t,x]=[r.val.slice(0,2),r.val.slice(3)];
      // 24c.11 (D-152) e 24c.12 (D-155): il mese in cui conta si salva sempre, anche quando è quello della data; così le voci
      // importate da qui in poi non passano dalla sistemazione delle voci importate prima della regola dello stipendio
      const mc={meseConto:r.mc||r.data.slice(0,7)};
      if(t==='sp'){const id=uid();SP()[id]={id,data:r.data,...mc,created:now+k++,updatedAt:now,cat:x,importo:r2(Math.abs(r.v)),nota:pulisci(r.nome).slice(0,60),origine:'banca',impronta:r.h};} // 24c.17 (D-156): l'impronta, per liberarla se la spesa si elimina con il mese
      else if(t==='en')EN()[x]={entrato:true,data:r.data,...mc,importo:r2(r.v),updatedAt:now};
      else if(t==='pg')pagamenti()[x]={pagato:true,data:r.data,...mc,importo:r2(r.v),updatedAt:now};
      // 24c.13 (D-165): data esatta del movimento (data valuta), importo, nome di chi manda (già pulito) e l'impronta della riga
      // 24c.14 (R1 di 03): id dall'impronta della riga, così lo stesso bonifico importato su due telefoni resta una voce sola
      else if(t==='dc'){const id='dc'+r.h.slice(0,24);if(!DC()[id])DC()[id]={id,data:r.data,...mc,importo:r2(r.v),nome:pulisci(r.chi||'').slice(0,60),fonte:r.fonte==='accredito'?'accredito':'bonifico',impronta:r.h,origine:'banca',created:now+k++,updatedAt:now};}
      // 'fx': uscita fissa già contata nel mese: si collega e non si aggiunge niente
      n++;}
    // righe importate e righe da ignorare: la prossima volta sono "già importato"; una riga solo tolta dalla casella torna
    if((r.on&&r.val!=='no')||r.val==='no')imp[r.h]={updatedAt:now};
  }
  const T=contoTipi(S);const parti=[T.sp&&pl(T.sp,'spesa','spese'),T.ne&&(T.ne===1?'1 entrata segnata':`${T.ne} entrate segnate`),T.dc&&(T.dc===1?'1 entrata da confermare':`${T.dc} entrate da confermare`),T.fx&&(T.fx===1?'1 uscita fissa già contata':`${T.fx} uscite fisse già contate`)].filter(Boolean);
  // 24c.17 (D-160): il messaggio va in cima alla finestra, che resta aperta e chiede cosa fare del file (niente toast)
  // 24c.13-24c.14 (D-165): il riquadro delle entrate da confermare (sotto il pulsante usato dopo la chiusura)
  if(PERIODO&&window.Stime)Stime.segnaLista(PERIODO.dal,PERIODO.al,PERIODO.stip); // 24c.43 (SS-13)
  PERIODO=null;
  const per=FILE?`Lista movimenti ING · dal ${gm(FILE.dal)}/${FILE.dal.slice(0,4)} al ${gm(FILE.al)}/${FILE.al.slice(0,4)}`:'';
  L=null;$('bcList').innerHTML='';changed();render();
  dopoImp={titolo:`✓ ${n===1?'Importato 1 movimento':`Importati ${n} movimenti`}:`,resto:parti.join(', ')+'.',ids:S.filter(r=>r.val==='dc:').map(r=>'dc'+r.h.slice(0,24)),
    dove:dove(),stato:conDrive()?'domanda':'senza',err:''};
  if(dopoImp.stato==='senza')FILE=null;
  if(per)$('bcSub').textContent=per; // senza il numero dei movimenti (02)
  disegnaDopo();$('bcModal').querySelector('.sheet').scrollTop=0;}
// posto sotto l'ultimo pulsante "Importa movimenti" toccato (lo stesso degli errori)
function dove(){const btn=ultimo&&document.contains(ultimo)&&!ultimo.closest('[hidden]')?ultimo:null;
  const el=btn&&(btn.closest('.bcimp')?.querySelector('.bcerr')||btn.closest('.acts')?.nextElementSibling);
  return el&&el.classList.contains('bcerr')?el:$('bcErr');}

function bind(){
  document.addEventListener('click',e=>{const b=e.target.closest('[data-bcimp]');if(b){ultimo=b;const f=$('bcFile');f.value='';f.click();}});
  $('bcFile').addEventListener('change',async e=>{const f=e.target.files[0];await apriFile(f);e.target.value='';}); // E1: il campo si svuota
  $('bcList').addEventListener('change',e=>{const t=e.target;
    if(t.dataset.bcon!=null){const r=L[+t.dataset.bcon];r.on=t.checked;t.closest('.bcrow').classList.toggle('off',!r.on);aggiornaTot();return;}
    if(t.dataset.bcs!=null){const i=+t.dataset.bcs,r=L[i];r.val=t.value;r.on=r.val!=='no';disegna();return;}});
  $('bcList').addEventListener('input',e=>{const t=e.target;if(t.dataset.bcnome!=null)L[+t.dataset.bcnome].nome=t.value;if(t.dataset.bcchi!=null)L[+t.dataset.bcchi].chi=t.value;});
  $('bcClose').onclick=chiudi;$('bcAnn').onclick=chiudi;$('bcImporta').onclick=importa;$('bcFatto').onclick=chiudi;
  // 24c.17 (D-160): le due scelte, «Controlla» (fa come «Fatto» e apre l'elenco) e «Come cancellarlo»
  $('bcModal').addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;
    if(t.id==='bcArch'){archivia();return;}if(t.id==='bcNoCons'){nonConservarlo();return;}
    if(t.dataset.bccontrolla!=null){chiudi();document.querySelector('.dcnote [data-dcvai]')?.click();return;}
    if(t.dataset.bcpassi!=null){const b=t.closest('.bcresta').nextElementSibling;b.hidden=!b.hidden;t.setAttribute('aria-expanded',String(!b.hidden));}});}
bind();
window.Banca={analizza,analizzaXlsx,leggiCsv,proponi,apriFile,pulisci,catDaNome}; // 24c.24: catDaNome anche per lo scontrino (scontrino.js)
})();
