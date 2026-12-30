'use strict';
// ================= Soldirini v15 · lettura delle buste paga =================
// Ripreso da Strafobico: testo del PDF con le posizioni (pdf.js), foto e scansioni lette con Tesseract (solo quando serve),
// poi ricerca delle voci principali (lordo, trattenute, netto, ferie, ROL, ex festività).
(function(g){
  const TESSERACT_URL='lib/tesseract/tesseract.min.js';
  // 49: lettore in italiano (prima 'eng': parole come ADDIZIONALE e QUATTORDICESIMA lette peggio). Pacchetto
  // del modello con la versione fissata (03, T-1: prima si prendeva l'ultima uscita). 84: motore e modelli serviti dal sito, in lib/tesseract (niente jsDelivr).
  // 49.1: il modello italiano solo per il cedolino della pensione; la busta paga torna a 'eng' come nella 48 (segnalazione di Ste del 17/12).
  const lettori={};
  const script=url=>new Promise((ok,ko)=>{if(document.querySelector(`script[src="${url}"]`)&&g.Tesseract)return ok();const s=document.createElement('script');s.src=url;s.onload=ok;s.onerror=()=>ko(new Error('non riesco a scaricare il lettore di testo: controlla la connessione'));document.head.appendChild(s);});
  async function preparaLettore(prog,lingua){
    if(lettori[lingua])return lettori[lingua];prog&&prog(0.05,'Scarico il lettore di testo (solo la prima volta)…');
    await script(TESSERACT_URL);
    lettori[lingua]=await g.Tesseract.createWorker(lingua,1,{workerPath:new URL('lib/tesseract/worker.min.js',location.href).href,corePath:new URL('lib/tesseract/core',location.href).href,langPath:new URL('lib/tesseract/lingue',location.href).href,logger:m=>{if(m.status&&/load|init/i.test(m.status)&&m.progress!=null)prog&&prog(0.05+0.2*m.progress);}});
    return lettori[lingua];
  }
  const immagine=file=>new Promise((ok,ko)=>{const u=URL.createObjectURL(file),i=new Image();i.onload=()=>{URL.revokeObjectURL(u);ok(i);};i.onerror=()=>ko(new Error('il file non sembra un’immagine'));i.src=u;});
  // v24.0.1: le righe e le colonne delle tabelle confondono Tesseract (numeri e etichette persi nelle caselle):
  // prima di leggere, i tratti scuri lunghi (orizzontali o verticali) diventano bianchi. Il testo resta.
  function senzaLinee(tela){
    try{const W=tela.width,H=tela.height,cx=tela.getContext('2d'),im=cx.getImageData(0,0,W,H),d=im.data,L=Math.max(60,Math.round(Math.max(W,H)*0.06)); // una linea è lunga: le barre unite di "TT" in grassetto no
      const scuro=new Uint8Array(W*H);for(let i=0,j=0;i<d.length;i+=4,j++)scuro[j]=(d[i]*0.299+d[i+1]*0.587+d[i+2]*0.114)<160?1:0;
      const S=Math.max(4,Math.round(Math.min(W,H)*0.006)); // spessore massimo di una linea: i riquadri scuri pieni (testo bianco su fondo scuro) restano
      const oriz=new Uint8Array(W*H),vert=new Uint8Array(W*H),via=new Uint8Array(W*H);
      for(let y=0;y<H;y++){let x=0;while(x<W){if(scuro[y*W+x]){const a=x;while(x<W&&scuro[y*W+x])x++;if(x-a>=L)for(let k=a;k<x;k++)oriz[y*W+k]=1;}else x++;}}
      for(let x=0;x<W;x++){let y=0;while(y<H){if(scuro[y*W+x]){const a=y;while(y<H&&scuro[y*W+x])y++;if(y-a>=L)for(let k=a;k<y;k++)vert[k*W+x]=1;}else y++;}}
      for(let x=0;x<W;x++){let y=0;while(y<H){if(oriz[y*W+x]){const a=y;while(y<H&&oriz[y*W+x])y++;if(y-a<=S)for(let k=a;k<y;k++)via[k*W+x]=1;}else y++;}}
      for(let y=0;y<H;y++){let x=0;while(x<W){if(vert[y*W+x]){const a=x;while(x<W&&vert[y*W+x])x++;if(x-a<=S)for(let k=a;k<x;k++)via[y*W+k]=1;}else x++;}}
      for(let j=0;j<via.length;j++)if(via[j]){const i=j*4;d[i]=d[i+1]=d[i+2]=255;}
      cx.putImageData(im,0,0);}catch(e){/* se non si può leggere la tela, si va avanti senza */}
  }
  // 49: ombre e luce non uniforme delle foto. Ogni punto si divide per la luce media della sua zona (sfondo): la carta
  // torna bianca anche in ombra e il testo resta scuro, con i bordi morbidi (niente bianco e nero secco, che sulle foto
  // sfocate mangia le cifre sottili).
  function schiarisci(tela){
    try{const W=tela.width,H=tela.height,cx=tela.getContext('2d'),im=cx.getImageData(0,0,W,H),d=im.data,n=W*H;
      const gr=new Float32Array(n);for(let i=0,j=0;j<n;i+=4,j++)gr[j]=d[i]*0.299+d[i+1]*0.587+d[i+2]*0.114;
      const I=new Float64Array((W+1)*(H+1));for(let y=0;y<H;y++){let r=0;for(let x=0;x<W;x++){r+=gr[y*W+x];I[(y+1)*(W+1)+x+1]=I[y*(W+1)+x+1]+r;}}
      const R=Math.max(8,Math.round(Math.max(W,H)/24));
      for(let y=0;y<H;y++){const a=Math.max(0,y-R),b=Math.min(H,y+R+1);for(let x=0;x<W;x++){const l=Math.max(0,x-R),r=Math.min(W,x+R+1);
        const m=(I[b*(W+1)+r]-I[a*(W+1)+r]-I[b*(W+1)+l]+I[a*(W+1)+l])/((b-a)*(r-l));
        const v=Math.max(0,Math.min(255,Math.round(gr[y*W+x]/Math.max(1,m)*255*1.02))),k=(y*W+x)*4;d[k]=d[k+1]=d[k+2]=v;}}
      cx.putImageData(im,0,0);}catch(e){/* se non si può leggere la tela, si va avanti senza */}
  }
  // ---------- 45: le regole (numeri, righe, voci della busta e del cedolino, suggerimenti) sono in bustecalc.js ----------
  const {analizzaBusta,analizzaCedolino,suggerisci,ALTRI_DATI,formaBusta}=g.BusteCalc;
  // 49.1: cedolino=true (pensione.js) usa il modello italiano e il raddrizzamento di Tesseract; la busta paga resta col modello inglese.
  // 51 (busta ancora letta male da foto, Ste 17/12/2026): anche la foto della busta si schiarisce (ombre e luce non uniforme). Con
  // buste finte fotografate (storte, in ombra, sfocate) le voci giuste passano dal 35% all'89% (prova v51-foto-busta).
  async function testoBusta(file,prog,cedolino=false){
    const pezzi=[];
    const ocr=async(tela,pag,foto)=>{const w=await preparaLettore(prog,cedolino?'ita':'eng');prog&&prog(0.4,'Leggo il testo…');if(foto)schiarisci(tela);senzaLinee(tela);await w.setParameters({tessedit_pageseg_mode:'3'});
      const {data}=cedolino?await w.recognize(tela,{rotateAuto:true}):await w.recognize(tela); // 49: Tesseract raddrizza la foto del cedolino se le righe pendono
      (data.words||[]).forEach(p=>pezzi.push({t:p.text,x0:p.bbox.x0,y0:p.bbox.y0+pag*10000,x1:p.bbox.x1,y1:p.bbox.y1+pag*10000,ocr:1,c:Math.round(p.confidence)})); /* 49.2: ocr = letto da Tesseract */};
    if(/pdf/i.test(file.type)||/\.pdf$/i.test(file.name)){
      prog&&prog(0.1,'Apro il PDF…');
      const lib=await pdfJs(),doc=await lib.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}).promise;
      for(let n=1;n<=Math.min(doc.numPages,3);n++){
        const pag=await doc.getPage(n),vp=pag.getViewport({scale:1}),tc=await pag.getTextContent();const prima=pezzi.length;
        tc.items.forEach(it=>{if(!it.str||!it.str.trim())return;const hh=Math.abs(it.transform[3])||it.height||8,x=it.transform[4],y=vp.height-it.transform[5];
          const tot=it.str.length,lw=(it.width||hh*0.5*tot)/tot;
          it.str.replace(/\S+/g,(w,i)=>{pezzi.push({t:w,x0:x+i*lw,x1:x+(i+w.length)*lw,y0:y-hh+(n-1)*10000,y1:y+(n-1)*10000});return w;});});
        if(pezzi.length-prima<15){ // PDF scansionato: lo leggo come immagine
          prog&&prog(0.3,'Il PDF è una scansione: leggo l’immagine (pagina '+n+')…');
          const v2=pag.getViewport({scale:2.5}),c=document.createElement('canvas');c.width=v2.width;c.height=v2.height;
          await pag.render({canvasContext:c.getContext('2d'),viewport:v2}).promise;await ocr(c,n-1);}
      }
    } else {
      prog&&prog(0.2,'Leggo la foto…');
      const img=await immagine(file),s=Math.min(3,Math.max(1,2400/img.naturalWidth));
      const c=document.createElement('canvas');c.width=img.naturalWidth*s;c.height=img.naturalHeight*s;
      const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);await ocr(c,0,true);
    }
    return pezzi;
  }
  // ---------- v16: testo di un documento qualsiasi (contratto o busta) diviso in righe ----------
  async function testoDocumento(file,prog,maxPag=40){
    const isPdf=/pdf/i.test(file.type)||/\.pdf$/i.test(file.name);
    let pezzi;
    if(isPdf){
      prog&&prog(0.1,'Apro il PDF…');
      const lib=await pdfJs(),doc=await lib.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}).promise;pezzi=[];
      for(let n=1;n<=Math.min(doc.numPages,maxPag);n++){const pag=await doc.getPage(n),vp=pag.getViewport({scale:1}),tc=await pag.getTextContent();
        prog&&prog(0.1+0.6*n/Math.min(doc.numPages,maxPag),'Leggo la pagina '+n+'…');
        tc.items.forEach(it=>{if(!it.str||!it.str.trim())return;const hh=Math.abs(it.transform[3])||8;pezzi.push({t:it.str,x0:it.transform[4],x1:it.transform[4]+(it.width||0),y0:vp.height-it.transform[5]-hh+(n-1)*10000,y1:vp.height-it.transform[5]+(n-1)*10000});});}
      if(pezzi.length<15)pezzi=await testoBusta(file,prog); // scansione: OCR delle prime pagine
    } else pezzi=await testoBusta(file,prog);
    const hs=pezzi.map(p=>p.y1-p.y0).sort((a,b)=>a-b),H=hs[Math.floor(hs.length/2)]||10;const righe=[];
    pezzi.map(p=>Object.assign({yc:(p.y0+p.y1)/2},p)).sort((a,b)=>a.yc-b.yc).forEach(p=>{const r=righe.find(r=>Math.abs(r.yc-p.yc)<H*0.55);if(r)r.el.push(p);else righe.push({yc:p.yc,el:[p]});});
    return righe.map(r=>r.el.sort((a,b)=>a.x0-b.x0).map(p=>p.t).join(' ').replace(/\s+/g,' ').trim()).filter(Boolean);
  }
  g.Buste={testoBusta,analizzaBusta,senzaLinee,analizzaCedolino,testoDocumento,suggerisci,ALTRI_DATI,formaBusta};
})(typeof window!=='undefined'?window:globalThis);
