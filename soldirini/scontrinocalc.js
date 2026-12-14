'use strict';
// ================= Soldirini 44 · F1: regole della lettura dello scontrino, senza schermate =================
// Le stesse regole di scontrino.js (D-181, studio di 01 §2, 03 S8), spostate qui come funzioni pure: ricevono il testo letto e
// restituiscono data, totale e negozio proposti; niente DOM, niente lettore (Tesseract), niente orologio (oggi arriva come
// argomento), niente rete. Le usa scontrino.js nel sito e le userà l'app nativa (piano F1 §2.1). Il testo letto non esce mai
// dal risultato (03, S1-S10).
(function(g){
const MAX_SICURO=5000,MAXN=60;
const r2=v=>Math.round(v*100)/100; // r2 semplice, come prima in scontrino.js (non quello di Comuni)

// importi con i centesimi: 12,34 · 12.34 · 1.234,56 · 1 234,56
const RE_IMP=/(?:^|[^\d,.])(\d{1,3}(?:[.\s]\d{3})+|\d{1,6})\s?[,.]\s?(\d{2})(?![\d])/g;
function importi(riga){const out=[];let m;RE_IMP.lastIndex=0;while((m=RE_IMP.exec(riga))){out.push(+(m[1].replace(/[.\s]/g,'')+'.'+m[2]));RE_IMP.lastIndex=m.index+m[0].length;}return out;}
const ultimo=a=>a.length?a[a.length-1]:null;
const RIGA_TOT=/\bT[O0Q]T(?:[A4]L[E3])?\b/,NON_TOT=/SUB\s*-?\s*T|PARZ|IVA|PEZZ|ARTIC|SCONT/;
const RIGA_CONF=/PAGAMENTO\s+ELETTR|ELETTRONIC|IMPORTO\s+PAGATO|BANCOMAT|\bCARTA\b|\bPOS\b/,RIGA_CONT=/CONTANT/,RIGA_RESTO=/\bRESTO\b/;
const righe=t=>String(t||'').toUpperCase().split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
// totale di una lettura: {v, conf}
function totaleDa(testo){const R=righe(testo);let v=null,conf=[],cont=null,resto=null;
  for(const r of R){
    if(v==null&&RIGA_TOT.test(r)&&!NON_TOT.test(r)){const x=ultimo(importi(r));if(x>0)v=x;continue;}
    if(RIGA_CONF.test(r)){const x=ultimo(importi(r));if(x>0)conf.push(x);continue;}
    if(RIGA_CONT.test(r)&&cont==null){cont=ultimo(importi(r));continue;}
    if(RIGA_RESTO.test(r)&&resto==null){resto=ultimo(importi(r));}
  }
  if(cont!=null&&resto!=null&&cont>resto)conf.push(r2(cont-resto));
  if(v!=null)return {v,conf:conf.some(c=>Math.abs(c-v)<0.005)};
  return {v:conf.length?conf[0]:null,conf:false}; // senza la riga «TOTALE» la conferma vale solo come «da controllare»
}
function giornoValido(y,m,d){if(y<2020||y>2030||m<1||m>12||d<1)return false;return d<=new Date(Date.UTC(y,m,0)).getUTCDate();}
const RE_DATA=/(?:^|[^\d])(\d{1,2})\s?[\/\-.]\s?(\d{1,2})\s?[\/\-.]\s?(\d{4}|\d{2})(?![\d])/g;
function dataDa(testo){let m;RE_DATA.lastIndex=0;const t=String(testo||'');
  while((m=RE_DATA.exec(t))){const d=+m[1],mm=+m[2];let y=+m[3];if(m[3].length===2)y+=2000;
    if(giornoValido(y,mm,d))return `${y}-${String(mm).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    RE_DATA.lastIndex=m.index+1;}
  return null;}
// nome del negozio: la prima riga in alto con almeno 4 lettere che non è indirizzo, partita IVA, titolo del documento o una data
// le parole degli indirizzi contano solo all'inizio della riga («BAR DELLA PIAZZA» è un nome, «PIAZZA ESEMPIO 3» no)
const NON_NOME=/^(VIA|VIALE|V\.LE|PIAZZA|P\.?ZZA|PIAZZALE|CORSO|C\.SO|VICOLO|LARGO|STRADA|LOC|LOCALIT\S*)\b|\b(CAP|TEL|FAX|WWW)\b|P\.?\s?IVA|PARTITA|C\.?\s?F\.?\b|COD\S*\s+FISC|DOCUMENTO|COMMERCIALE|PRESTAZIONE|VENDITA|SCONTRINO|\bRT\b|\bDATA\b|DESCRIZ|PREZZO|EURO|EUR\b/;
const PICCOLE=new Set(['di','del','della','delle','dei','degli','dello','da','e','al','alla','in','la','il','lo','le']);
function titolo(s){return s.toLowerCase().split(' ').map((w,i)=>i&&PICCOLE.has(w)?w:w.charAt(0).toUpperCase()+w.slice(1)).join(' ');}
function negozioDa(testo){const R=righe(testo).slice(0,8);
  for(const r of R){if(importi(r).length||NON_NOME.test(r))continue;
    const s=r.replace(/[^A-ZÀ-Ý0-9&' ]/g,' ').replace(/\s+/g,' ').trim(),lettere=(s.match(/[A-ZÀ-Ý]/g)||[]).length;
    if(lettere<4||lettere<s.replace(/ /g,'').length*0.75||!/[A-ZÀ-Ý]{3,}/.test(s))continue;
    if(!s.split(' ').some(w=>/^[A-ZÀ-Ý]{3,}$/.test(w)))continue;
    return titolo(s).slice(0,MAXN);}
  return '';}
// le due letture insieme. oggi = 'AAAA-MM-GG'. Il risultato non contiene il testo letto.
function analizza(tA,tB,oggi){
  const a=totaleDa(tA),b=totaleDa(tB);let tot=null,totSicuro=false;
  if(a.conf&&b.conf&&a.v!==b.v){tot=a.v;}
  else if(a.conf){tot=a.v;totSicuro=true;}else if(b.conf){tot=b.v;totSicuro=true;}
  else tot=a.v!=null?a.v:b.v;
  if(!(tot>0)){tot=null;totSicuro=false;}
  if(tot>MAX_SICURO)totSicuro=false; // 03 S8: errori di lettura sulla virgola
  const dA=dataDa(tA),dB=dataDa(tB),data=dA||dB||null,dataSicura=!!(dA&&dA===dB&&dA<=oggi);
  const negozio=negozioDa(tA)||negozioDa(tB)||'';
  return {totale:tot,totaleSicuro:totSicuro,data,dataSicura,negozio};
}
// categoria proposta dal nome: prima una scelta propria delle spese giornaliere con il nome dentro quello del negozio (D-180),
// poi qualche parola degli scontrini, poi le parole della banca (daNome = catDaNome di banca.js, se c'è)
function categoriaDa(nome,scelte,daNome){const n=String(nome||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');if(!n.trim())return '';
  for(const s of scelte||[]){const sn=String(s.nome||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').trim();if(sn.length>=3&&n.includes(sn))return 'sc:'+s.id;}
  if(/(alimentari|market|supermerc|discount|panific|macelle|frutta)/.test(n))return 'spesa';
  if(/(distribut|stazione di servizio|carburant|benzin|gasolio)/.test(n))return 'trasporti';
  return typeof daNome==='function'?daNome(n):'negozio';
}

g.ScontrinoCalc={MAX_SICURO,MAXN,importi,totaleDa,dataDa,negozioDa,analizza,categoriaDa};
})(typeof window!=='undefined'?window:globalThis);
