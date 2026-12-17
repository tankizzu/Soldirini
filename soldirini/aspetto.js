'use strict';
// ================= Soldirini 33 · restyling R2 (02, consegne/02-restyling-2026-12-10.md §2.3, §2.6, G1) =================
// Solo aspetto: mette al loro posto i pezzi che i calcoli disegnano già (nessun conto qui dentro).
// Riepilogo: riquadro scuro → stipendi in arrivo → quadrati (le caselle di sempre) → quadrati delle pagine → «Dai mesi prima».
// Tasse: riquadro scuro in cima, poi le righe che si aprono al loro posto.
(function(){
// icone disegnate (G3: tratto 2 px, 24 px), una per pagina; quelle del prototipo per Lavoro, Spese, Tasse, Risparmi
const P={
  lav:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2"/>',
  sp:'<path d="M3 4h2l2.5 11h11L21 8H7"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
  tas:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 15l6-6"/>',
  ris:'<path d="M12 21c-5-3-8-6.5-8-11a5 5 0 0 1 8-4 5 5 0 0 1 8 4c0 4.5-3 8-8 11z"/>',
  pen:'<path d="M3 10 12 4l9 6"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>',
  inc:'<circle cx="12" cy="12" r="8"/><path d="M15 9.5a3.5 3.5 0 1 0 0 5M8 11h5M8 13h5"/>',
  rim:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  rit:'<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2"/><circle cx="17" cy="17" r="2"/>',
  fx:'<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/>',
  fat:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 12h6M9 15.5h6"/>',
  cu:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
  pro:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'}; // 34: Progetti (cartella)
const svg=k=>`<svg class="qi" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${P[k]}</svg>`;
window.IconaQ=svg; // 34: le stesse icone per i riquadri di «Nuova attività» (nuova.js)
// pagina della casella → icona e colore (S4 approvato da 02: bianco su ogni colore ≥ 4,5:1)
const PAG={dlav:['lav','ent'],pen:['pen','ent'],dinc:['inc','ent'],drim:['rim','ent'],drit:['rit','ent'],dsp:['sp','sp'],dfx:['fx','sp'],ris:['ris','ris']};

function quadrati(){
  const tot=$('rieTot'),q=$('rieQuad');if(!tot||!q)return;
  const det=tot.querySelector('.hero #heroDet');
  if(det){for(const c of det.children){if(c.querySelector('.qi'))continue;const pg=c.dataset.vai,k=PAG[pg];
      // le righe CU e «Uscite fisse ancora da addebitare» (vista Anno) restano righe larghe
      if(c.classList.contains('lungo')){c.classList.add('qriga');if(pg==='dfx'||!pg)c.insertAdjacentHTML('beforeend',svg(pg?'fx':'cu'));continue;}
      if(!k)continue;c.classList.add('q-'+k[1]);c.insertAdjacentHTML('beforeend',svg(k[0]));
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
  const V=[...document.querySelectorAll('#v-rie .subnav > button')].filter(b=>!b.hidden);V.forEach((b,i)=>b.classList.toggle('dispari',i===V.length-1&&V.length%2===1));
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
    // con la Partita IVA il riquadro conta solo i compensi fuori dalla partita IVA (02, seconda revisione R2): lo dice, senza somme
    if(L.querySelector('[data-fold$=":piva"],[data-fid="piva"]')){const t=b.querySelector('small.tit'),v=t.textContent;
      t.textContent=v==='Da mettere da parte'?v+' per i compensi':v+' sui compensi';
      b.querySelector(':scope > b').insertAdjacentHTML('afterend','<small class="senza">Senza la Partita IVA, che ha il suo conto qui sotto.</small>');}}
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
renderTasse=function(){
  // prima di ridisegnare #tasList, le soglie tornano in #tasComm: dentro c'è «Cambia i limiti» (#soglieEd), che renderImpost riempie
  const sg=$('tasList')?.querySelector('details[data-fold="tasc:Soglie dell’anno"]');if(sg&&$('tasComm'))$('tasComm').prepend(sg);
  const r=_rt33.apply(this,arguments);try{if($('tasComm'))renderComm();}catch(e){console.warn('Soldirini:',e);}return r;};
render();
})();
