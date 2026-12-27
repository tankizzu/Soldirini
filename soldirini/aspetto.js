'use strict';
// ================= Soldirini 33 · restyling R2 (02, consegne/02-restyling-2026-12-10.md §2.3, §2.6, G1) =================
// Solo aspetto: mette al loro posto i pezzi che i calcoli disegnano già (nessun conto qui dentro).
// Riepilogo: riquadro scuro → stipendi in arrivo → quadrati (le caselle di sempre) → quadrati delle pagine → «Dai mesi prima».
// Tasse: riquadro scuro in cima, poi le righe che si aprono al loro posto.
(function(){
// icone disegnate (G3: tratto 2 px, 24 px), una per pagina; quelle del prototipo per Lavoro, Spese, Tasse, Risparmi
const P={
  // 54 (stile Scena S1, 02 §6): le icone scelte da Ste, a due toni (le forme piene hanno class="f": dentro bianco al 60% nei pulsantoni)
  lav:'<rect class="f" x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7"/><path d="M3 12.5h18M12 11.5v2"/>',
  pen:'<path class="f" d="M7 3h10v3a5 5 0 0 1-5 5.5A5 5 0 0 1 7 6zM7 21h10v-3a5 5 0 0 0-5-5.5A5 5 0 0 0 7 18z"/><path d="M5 3h14M5 21h14"/>',
  pro:'<path class="f" d="M3 7.5A1.5 1.5 0 0 1 4.5 6H9l2 2h8.5A1.5 1.5 0 0 1 21 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/><path d="M3 11h18"/>',
  ext:'<path d="M12 4v16M4 12h16"/>',
  sp:'<path class="f" d="M6 6h14.5l-1.8 8.2a1.5 1.5 0 0 1-1.5 1.2H8.2z"/><path d="M2.5 3.5h2.2L8 15.5"/><circle cx="9.5" cy="19.5" r="1.4"/><circle cx="17" cy="19.5" r="1.4"/>',
  ris:'<path class="f" d="M4.5 12C4.5 8.4 8 6 12.3 6c3.3 0 5.8 1.3 6.9 3.4l1.8-.3v3.6l-1.7.6a6.6 6.6 0 0 1-2.3 2.8V19h-2.6v-1.9h-4V19H7.8v-3.1C5.8 14.9 4.5 13.6 4.5 12z"/><path d="M10 9h3.5M4.8 11L3 10"/><circle cx="16.3" cy="10.3" r=".5"/>',
  fat:'<path class="f" d="M6 2.5h8.5L19 7v14.5H6z"/><path d="M14.5 2.5V7H19"/><path d="M16 11a3.8 3.8 0 1 0 0 6.2M8.6 13.2h5M8.6 15.4h5"/>',
  tas:'<path class="f" d="M3 9.5L12 4l9 5.5z"/><path d="M5 10.5v7.5M9.7 10.5v7.5M14.3 10.5v7.5M19 10.5v7.5M3 20.5h18"/>',
  // senza un disegno scelto da Ste: le forme di prima, nello stesso stile
  inc:'<circle class="f" cx="12" cy="12" r="8"/><path d="M15 9.5a3.5 3.5 0 1 0 0 5M8 11h5M8 13h5"/>',
  rim:'<path class="f" d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  rit:'<path d="M19 5 5 19"/><circle class="f" cx="7" cy="7" r="2"/><circle class="f" cx="17" cy="17" r="2"/>',
  cas:'<path class="f" d="M4 11.2 12 4.5l8 6.7V20H4z"/><path d="M2.5 12.5 12 4.5l9.5 8M10 20v-5.5h4V20"/>', // 75 (voce 6)
  fx:'<rect class="f" x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/>',
  cu:'<path class="f" d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>'};
const svg=k=>`<svg class="qi" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${P[k]}</svg>`;
window.IconaQ=svg; // 34: le stesse icone per i riquadri di «Nuova attività» (nuova.js)
// 62 (N2, scelta di Ste del 21/12): nei titoli delle sezioni interne le emoji diventano icone a tratto, due toni, tratto 1,5, 20 px, senza tondo
const T={carta:P.fx,carrello:P.sp,palazzo:P.tas,salv:P.ris,pen:P.pen,
  bersaglio:'<circle class="f" cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
  colonne:'<rect class="f" x="4.5" y="12" width="3.5" height="7" rx="1"/><rect class="f" x="10.25" y="5" width="3.5" height="14" rx="1"/><rect class="f" x="16" y="9" width="3.5" height="10" rx="1"/><path d="M3 21h18"/>',
  quaderno:'<path class="f" d="M6 3h12v18H6z"/><path d="M9 3v18M12 8h4M12 11.5h4"/>',
  moneta:'<circle class="f" cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5.5"/>',
  etichetta:'<path class="f" d="M3 12V4h8l10 10-8 7z"/><circle cx="7.5" cy="8" r="1.2"/>',
  foto:'<path class="f" d="M3 8.5A1.5 1.5 0 0 1 4.5 7h3l1.5-2h6l1.5 2h3A1.5 1.5 0 0 1 21 8.5v10a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z"/><circle cx="12" cy="13" r="3.5"/>'};
window.IconaT=k=>`<svg class="icT" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${T[k]||''}</svg>`;
// pagina della casella → icona e colore (S4 approvato da 02: bianco su ogni colore ≥ 4,5:1)
// 54 (02 §6): un colore per voce; Rimborsi e Ritenuta hanno il colore dei Progetti, «Entrate extra» e «Entrate da confermare» quello di Extra
const PAG={ext:['ext','ext'],cas:['cas','cas'],dlav:['lav','lav'],pen:['pen','pen'],dinc:['pro','pro'],drim:['rim','pro'],drit:['rit','pro'],dsp:['sp','sp'],dfx:['fx','sp'],ris:['ris','ris']};

function quadrati(){
  const tot=$('rieTot'),q=$('rieQuad');if(!tot||!q)return;
  const det=tot.querySelector('.hero #heroDet');
  if(det){for(const c of det.children){if(c.querySelector('.qi'))continue;const pg=c.dataset.vai,k=PAG[pg];
      // le righe CU e «Uscite fisse ancora da addebitare» (vista Anno) restano righe larghe
      if(c.classList.contains('lungo')){c.classList.add('qriga');if(pg==='dfx'||!pg)c.insertAdjacentHTML('beforeend',svg(pg?'fx':'cu'));continue;}
      if(!k)continue;
      // 54 (revisione S1 di 02, punto 2): la cifra lunga (oltre 8 caratteri) scende a 18 px e non va mai a capo
      const cf=c.querySelector(':scope>b');if(cf)cf.classList.toggle('lunga',cf.textContent.trim().length>8);
      const ext=pg==='dinc'&&/^Entrate/.test(c.querySelector('small')?.textContent||'');c.classList.add('q-'+(ext?'ext':k[1]));c.insertAdjacentHTML('beforeend',svg(ext?'ext':k[0]));
      // nota corta su una riga (S4 di 02): tagliata con «…», intera per il lettore di schermo
      const n=c.querySelector('small.nota');if(n&&c.tagName==='BUTTON'&&!c.getAttribute('aria-label')){const vh=c.querySelector('.vh');const al=[...c.querySelectorAll('small,b')].map(x=>x.textContent.trim()).filter(Boolean).join(', ');
        c.setAttribute('aria-label',al+(vh?vh.textContent:''));}
      if(n)n.title=n.textContent;}
    q.replaceChildren(det);}
  else q.replaceChildren();
  // quadrati delle pagine, senza cifra (D2): Fatture, Tasse, Risparmi, Pensione
  for(const b of document.querySelectorAll('#v-rie .subnav > button')){if(b.dataset.q)continue;b.dataset.q='1';
    const k=b.id==='faVai'?'fat':b.dataset.goto;const nome=b.querySelector('.tx b')?.textContent||'';
    const ico=b.querySelector('.ico');if(ico&&P[k]){ico.innerHTML=svg(k);ico.removeAttribute('style');}
    b.classList.add('q-'+(k==='fat'?'fat':k));
    // la riga piccola non si vede più: chi ha già un aria-label (Fatture, con il conto) lo tiene
    if(!b.getAttribute('aria-label'))b.setAttribute('aria-label',nome+', apri');}
  // 54 (revisione S1 di 02, punto 1): i quadrati con la cifra e quelli delle pagine stanno in una sola griglia (#rieGriglia),
  // due per riga; solo se sono dispari l'ultimo prende tutta la riga. Le righe larghe (CU, uscite fisse dell'anno) vanno in fondo
  const V=[...document.querySelectorAll('#rieQuad .heroDet > button.hcel:not(.qriga), #v-rie .subnav > button')].filter(b=>!b.hidden);V.forEach((b,i)=>b.classList.toggle('dispari',i===V.length-1&&V.length%2===1));
  // «Dai mesi prima» (S5): la riga va in fondo, rossa se sotto zero
  // vista Anno (G1, 02): la frase lunga esce da sopra il riquadro e diventa la riga chiusa «Come conta l’anno» in fondo
  const nota=tot.querySelector(':scope > p.annonote');let annoRiga=null;
  if(nota){annoRiga=document.createElement('div');annoRiga.className='cards';annoRiga.id='rieAnnoNota';
    annoRiga.innerHTML=`<div class="card" data-fid="annonota" data-sum=""><h3>Come conta l’anno</h3><p class="muted sm">${nota.innerHTML}</p></div>`;nota.remove();foldify(annoRiga,'rie');}
  const posto=$('rieRimPosto'),rim=tot.querySelector('#rieRim');
  if(posto){if(rim){const d=rim.querySelector('details');if(d){const s=d.querySelector('summary .sum');if(s)s.classList.toggle('neg',/^[−-]/.test(s.textContent.trim()));}posto.replaceChildren(rim);}
    else if(annoRiga)posto.replaceChildren(annoRiga);
    else posto.replaceChildren();}
}
const _rr33=renderRiepilogo;
renderRiepilogo=function(){const r=_rr33.apply(this,arguments);try{quadrati();}catch(e){console.warn('Soldirini:',e);}return r;};

// ---------- Tasse (§2.6) ----------
// ordine delle righe deciso da 02: Come è calcolato · Dichiarazione dell'anno · Soglie dell'anno · Certificazioni Uniche · Per il commercialista
function tasse(){
  const L=$('tasList'),C=$('tasComm');if(!L)return;const b=L.querySelector('#tasBox');
  // un riquadro nuovo (appena disegnato in #tasList) prende il posto di quello di prima
  if(b){document.querySelectorAll('#v-tas > #tasBox').forEach(x=>x.remove());L.before(b);
    // 78 (revisione di 02): niente più «Senza la Partita IVA…» né «per i compensi»: la partita IVA è dentro il totale
    // (riga «comprende la partita IVA…», forfettario e ordinario)
  }
  // «Soglie dell'anno» sale prima delle Certificazioni Uniche (nessun ascoltatore di #tasComm la riguarda)
  // «Nessuna» CU in grigio (02, punto 15 della prova generale)
  // 50 (02): il rimborso del 730 in verde, senza segno
  const r7=L.querySelector('details[data-fold="tas:730"] summary .sum');if(r7)r7.classList.toggle('ok',/^rimborso/.test(r7.textContent.trim()));
  const cs=L.querySelector('details[data-fold="tas:cu"] summary .sum');if(cs)cs.classList.toggle('nessuna',cs.textContent.trim()==='Nessuna');
  const sg=C&&C.querySelector('details[data-fold="tasc:Soglie dell’anno"]');
  if(sg){L.querySelectorAll('details[data-fold="tasc:Soglie dell’anno"]').forEach(x=>x.remove());const cu=L.querySelector('details[data-fold="tas:cu"]');if(cu)cu.before(sg);else L.append(sg);
    // «N superata» in --warn sulla riga (S10)
    const n=sg.querySelectorAll('.soglia.bad').length,s=sg.querySelector('summary .sum');if(s&&n){s.textContent=n===1?'1 superata':n+' superate';s.classList.add('supera');}}
}
// render() chiama renderTasse e poi renderComm; renderTasse da solo (spunte della partita IVA) ridisegna anche le soglie
const _rc33=renderComm;
renderComm=function(){const r=_rc33.apply(this,arguments);try{tasse();}catch(e){console.warn('Soldirini:',e);}return r;};
const _rt33=renderTasse;
let tasseInCorso=false; // 80.1: un disegno di Tasse alla volta
renderTasse=function(){
  // 80.1: se Tasse si ridisegna mentre un campo di #tasList è cambiato e ha ancora il cursore (il giro di 60 secondi mentre scrivi),
  // togliendo il campo il browser manda «change» e il suo ridisegno partiva dentro questo, buttando via le soglie con #soglieEd.
  // Il valore si salva subito (lo fa chi ascolta «change»); il secondo disegno si fa appena finito questo.
  if(tasseInCorso){setTimeout(()=>renderTasse());return;}
  tasseInCorso=true;
  try{
  // prima di ridisegnare #tasList, le soglie tornano in #tasComm: dentro c'è «Cambia i limiti» (#soglieEd), che renderImpost riempie
  const sg=$('tasList')?.querySelector('details[data-fold="tasc:Soglie dell’anno"]');if(sg&&$('tasComm'))$('tasComm').prepend(sg);
  const r=_rt33.apply(this,arguments);try{if($('tasComm'))renderComm();}catch(e){console.warn('Soldirini:',e);}return r;
  }finally{tasseInCorso=false;}};
render();
})();
