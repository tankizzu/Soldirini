'use strict';
// ================= Soldirini v15 · lavoro dipendente =================
// Lavori con orario fisso o a turni, calcolo di ore e stipendio (stima), buste paga con archivio su Drive.
// I calcoli sono in stipcalc.js, la lettura delle buste in buste.js.
(function(){
const C=window.StipCalc;
const LAV=()=>D().lavori||(D().lavori={});
const TUR=()=>D().turni||(D().turni={});
const BUS=()=>D().buste||(D().buste={});
const lavori=()=>Object.values(LAV()).filter(l=>!l.deleted).sort((a,b)=>(a.ordine??0)-(b.ordine??0)||a.nome.localeCompare(b.nome));
const lav=id=>LAV()[id];
// 24c.23 (04 t70 §2.2): paga mensile del lavoro, per il controllo di P1 nella lettura della busta (mesi con il lordo basso)
const opzLettura=lid=>{const l=lav(lid);const p=l&&l.paga&&l.paga.tipo==='mensile'?C.num(l.paga.importo):null;return p>0?{pagaMese:p}:{};};
// 24c.6 (R-D9): un turno senza data valida (file su Drive rovinato) si salta in silenzio in calendario, ore, paga e saldi
const turniDi=lid=>Object.values(TUR()).filter(t=>t&&t.lid===lid&&!t.deleted&&C.dataOk(t.data));
// 24c.42 · D-188 n. 16 (domanda 26 A, R-D5 e R-D10 di 03): una busta senza un mese AAAA-MM valido (file su Drive rovinato) non conta
// da nessuna parte; resta visibile nell'archivio, nel gruppo «Da controllare», finché l'utente sceglie il mese e salva (R-D6)
const meseBustaOk=b=>typeof b.mese==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(b.mese);
const busteDi=lid=>{const o={};for(const [k,b] of Object.entries(BUS()))if(b&&typeof b==='object'&&b.lid===lid&&!b.deleted&&meseBustaOk(b))o[k]=b;return o;};
const busteSenzaMese=lid=>Object.entries(BUS()).filter(([,b])=>b&&typeof b==='object'&&b.lid===lid&&!b.deleted&&!meseBustaOk(b));
const nOre=h=>nf(h,h%1?2:0);
const SETT=['','Lunedì','Martedì','Mercoledì','Giovedì','Venerdì','Sabato','Domenica'];
window.lavori=lavori;window.turniDi=turniDi;
// 24c.66 · M4 (04 R-CU-7, scelta di Ste dell'11/12/2026): lavoro aggiunto da una CU, con nome e date; niente paga né stime, conta solo nel 730
window.nuovoLavoroDaCU=({nome,dal,al})=>{const l=Object.assign(nuovoLavoro('fisso'),{nome,dal,al,daCU:true,updatedAt:Date.now()});LAV()[l.id]=l;return l.id;};

// ---------- sincronizzazione: i nuovi elenchi si uniscono come gli altri (vince la modifica più recente) ----------
const _merge15=mergeData;
mergeData=function(a,b){const o=_merge15(a,b);if(!b)return o;
  for(const k of new Set([...Object.keys(a||{}),...Object.keys(b||{})]))if(!(k in o)){const x=a?.[k],y=b?.[k];
    o[k]=x&&y&&typeof x==='object'&&!Array.isArray(x)&&typeof y==='object'&&!Array.isArray(y)?mergeMap(x,y):(y??x);}
  return o;};

// ---------- nuovo lavoro ----------
const TIPI_TURNI=()=>[
  {nome:'Mattina',sigla:'M',icona:'☀️',cat:'lavoro',da:'06:00',a:'14:00',colore:'#e0a400'},
  {nome:'Pomeriggio',sigla:'P',icona:'🌇',cat:'lavoro',da:'14:00',a:'22:00',colore:'#e8590c'},
  {nome:'Notte',sigla:'N',icona:'🌙',cat:'lavoro',da:'22:00',a:'06:00',colore:'#4c5fd5'},
  {nome:'Riposo',sigla:'R',icona:'😴',cat:'riposo',colore:'#8a8f98'},
  {nome:'Ferie',sigla:'F',icona:'🏖️',cat:'ferie',colore:'#2f9e44'},
  {nome:'Permesso',sigla:'Pe',icona:'⏱️',cat:'permesso',colore:'#1c7ed6'},
  {nome:'Malattia',sigla:'Ma',icona:'🤒',cat:'malattia',colore:'#c92a2a'}].map(t=>Object.assign({id:uid(),pausa:'',ore:''},t));
const TIPI_FISSO=()=>[
  {nome:'Straordinario',sigla:'S',icona:'➕',cat:'lavoro',aggiunta:true,colore:'#e8590c'},
  {nome:'Ferie',sigla:'F',icona:'🏖️',cat:'ferie',colore:'#2f9e44'},
  {nome:'Permesso',sigla:'Pe',icona:'⏱️',cat:'permesso',colore:'#1c7ed6'},
  {nome:'Malattia',sigla:'Ma',icona:'🤒',cat:'malattia',colore:'#c92a2a'}].map(t=>Object.assign({id:uid(),da:'',a:'',pausa:'',ore:''},t));
function nuovoLavoro(modo){
  const used=new Set([...progetti().map(p=>p.colore),...lavori().map(l=>l.colore)]);
  return {id:uid(),nome:'',colore:COLORI.find(c=>!used.has(c))||COLORI[0],ordine:lavori().length,modo,dal:today().slice(0,7)+'-01',
    paga:{tipo:modo==='fisso'?'mensile':'oraria',importo:'',divisore:168},oreMese:'',oreGiorno:'',settimana:{},tipi:modo==='fisso'?TIPI_FISSO():TIPI_TURNI(),
    magg:{stra:'',nott:'',fest:'',dom:''},nott:{da:'22:00',a:'06:00'},locali:'',ferie:{unita:'giorni',anno:'',residuo:''},perm:{unita:'ore',anno:''},
    tratt:'',contratto:'',drive:null,updatedAt:Date.now()};
}

// ---------- finestre ----------
const MODALI=['lvModal','tuModal','bpModal','bpArch','boModal'];
function apri(id){$(id).hidden=false;document.body.classList.add('noscroll');}
function chiudi(id){$(id).hidden=true;if([...MODALI,'evModal','pjModal','cuModal','dayModal','listModal','confModal'].every(x=>!$(x)||$(x).hidden))document.body.classList.remove('noscroll');}

// ================= Impostazioni: elenco e modifica dei lavori =================
function renderLavori(){
  const L=lavori();
  $('lavList').innerHTML=L.map(l=>`<button class="card prow" data-lav="${esc(l.id)}" style="--c:${colOk(l.colore)}"><i></i><span><b>${esc(l.nome||'Lavoro')}</b><small>${l.daCU&&l.paga.importo===''?'aggiunto dalla CU · conta solo nella dichiarazione':`${l.modo==='fisso'?'orario fisso':'a turni'} · ${l.paga.importo!==''?`paga ${l.paga.tipo==='mensile'?'mensile':'oraria'} ${eur(+l.paga.importo)}`:'paga da impostare'}`}</small></span><span class="chev">›</span></button>`).join('')
    ||'<p class="muted sm">Se sei dipendente, aggiungi qui il tuo lavoro: a orario fisso oppure a turni. Soldirini calcola ore, straordinari e una stima dello stipendio.</p>';
}
let lv=null; // lavoro in modifica
async function nuovo(){
  const modo=await ask('Come lavori?',[{t:'Annulla',v:null,cls:'ghost'},{t:'A turni',v:'turni',cls:'ghost'},{t:'Orario fisso',v:'fisso'}]);if(!modo)return;
  apriLavoro(nuovoLavoro(modo),true);
}
function apriLavoro(l,isNew){
  lv={l:clone(l),isNew};const x=lv.l;chiudiSezioni($('lvModal')); // v23: sezioni chiuse a ogni apertura
  $('lvTitle').textContent=isNew?'Nuovo lavoro':'Lavoro';$('lvDel').hidden=isNew;
  $('lvNome').value=x.nome;$('lvColore').value=x.colore;
  document.querySelectorAll('[name=lvModo]').forEach(r=>r.checked=r.value===x.modo);
  $('lvPagaTipo').value=x.paga.tipo;$('lvPaga').value=x.paga.importo;$('lvDiv').value=x.paga.divisore||168;
  $('lvOreMese').value=x.oreMese;$('lvOreGiorno').value=x.oreGiorno||'';$('lvOreGiornoErr').hidden=true;notaOreGiorno();$('lvDal').value=x.dal||'';$('lvAl').value=x.al||'';
  for(const k of MAGG_K)$('lvM-'+k).value=x.magg[k]??'';$('lvFestePag').checked=!!x.festePagate; // 24c.3: D-120 e D-121
  $('lvNottDa').value=x.nott?.da||'';$('lvNottA').value=x.nott?.a||'';
  $('lvLocali').value=x.locali||'';$('lvFerieU').value=x.ferie.unita;$('lvFerieA').value=x.ferie.anno;$('lvFerieR').value=x.ferie.residuo;
  document.querySelectorAll('[name=lvCalMostra]').forEach(r=>r.checked=r.value===calMostra(x));$('lvPermU').value=x.perm.unita;$('lvPermA').value=x.perm.anno;apriTratt(x,isNew);$('lvContratto').value=x.contratto||'';
  apriAp(x,isNew);lv.apToccate=false;apriMens(x);apriTfr(x);$('lvPagaMese').value=x&&x.pagaMese==='stesso'?'stesso':'dopo';$('lvDic').value=x&&['si','no','varia'].includes(x.dic12)?x.dic12:'';vistaDic();$('lvCong').value=x&&['si','no','nonso'].includes(x.conguaglio)?x.conguaglio:'';vistaCong();$('lvS15').value=x&&['si','no'].includes(x.sost15)?x.sost15:'nonso';$('lvO40').value=x&&['si','no'].includes(x.oltre40)?x.oltre40:'';apriPct(x);apriBo(x);apriTipo(x);vistaS15();docRis=null;lv.pendBusta=null;lv.pendContr=null;$('lvDocRis').innerHTML='';$('lvDocProg').hidden=true;
  $('lvContrFile').innerHTML=x.contrattoFile?(x.contrattoFile.file?.link?`Contratto su Drive: <a href="${esc(x.contrattoFile.file.link)}" target="_blank" rel="noopener">${esc(x.contrattoFile.nome)} ↗</a>`:`Contratto “${esc(x.contrattoFile.nome)}” da caricare su Drive`):'';
  renderSett();renderTipi();aggiornaModo();apri('lvModal');
}
// 24c.21 (D-190 punto 8, 04 tornate 63-65, testi di 02 tornata 64 §1): «Tredicesima e quattordicesima» con il menu dei contratti.
// Si compila da solo dal nome del contratto (D-120) solo se il campo non è mai stato salvato; vuoto = nessuna mensilità (D-117).
function preparaMens(){const s=$('lvMens');if(s.dataset.pronto)return;
  s.innerHTML='<option value="">Scegli il contratto</option>'+C.SP.CONTRATTI.map(c=>`<option value="${c.id}">${esc(c.nome)}</option>`).join('')+'<option value="altro">Altro contratto</option>';
  $('lvMensMese').innerHTML='<option value="">Scegli</option>'+MESI.map((m,i)=>`<option value="${i+1}">${m[0].toUpperCase()+m.slice(1)}</option>`).join('');s.dataset.pronto='1';}
function apriMens(x){preparaMens();const m=x.mens&&typeof x.mens==='object'?x.mens:null;lv.mensToccato=false;lv.mensAuto=null;let v='';
  if(m){v=m.c==='altro'||C.SP.CONTRATTI.some(c=>c.id===m.c)?m.c:'';if(m.auto&&v&&v!=='altro')lv.mensAuto=v;}
  else{const id=C.SP.contrattoDaNome(x.contratto);if(id){v=id;lv.mensAuto=id;}}
  $('lvMens').value=v;const sn=k=>m&&(m[k]==='si'||m[k]==='no')?m[k]:'';$('lvMens13').value=sn('t13');$('lvMens14').value=sn('t14');
  const mm=m?parseInt(m.m14,10):NaN;$('lvMensMese').value=mm>=1&&mm<=12?String(mm):'';notaMens();}
function notaMens(){const v=$('lvMens').value;const c=C.SP.CONTRATTI.find(x=>x.id===v);const altro=v==='altro';
  $('lvMensAltro').hidden=!altro;$('lvMensMeseBox').hidden=!(altro&&$('lvMens14').value==='si');
  const testo=$('lvContratto').value.trim();let t='';
  if(c)t=c.m14?`Tredicesima a dicembre; quattordicesima${c.meta?' (metà)':''} a ${MESI[c.m14-1]}.`:'Tredicesima a dicembre; quattordicesima non prevista.';
  else if(!v)t=testo&&!C.SP.contrattoDaNome(testo)?'Il contratto che hai caricato non è nell’elenco. Scegli «Altro contratto» e scrivi tu tredicesima e quattordicesima.':'La stima di dicembre non comprende la tredicesima. Scegli il contratto, oppure carica il contratto in «Compila dai documenti».';
  $('lvMensNota').textContent=t;$('lvMensNota').hidden=!t;$('lvMensAuto').hidden=!(lv.mensAuto&&v===lv.mensAuto);}
// nome del contratto letto o scritto: propone la voce solo se l'utente non ha già scelto lui
function autoMens(nome){const v=$('lvMens').value;
  if(!lv.mensToccato&&(!v||v===lv.mensAuto)){const id=C.SP.contrattoDaNome(nome);if(id){$('lvMens').value=id;lv.mensAuto=id;}else if(lv.mensAuto){$('lvMens').value='';lv.mensAuto=null;}}
  notaMens();}
function leggiMens(x){const v=$('lvMens').value;if(!(v||lv.mensToccato||x.mens))return;const altro=v==='altro';
  x.mens={c:v,auto:!!lv.mensAuto&&v===lv.mensAuto,t13:altro?$('lvMens13').value:'',t14:altro?$('lvMens14').value:'',m14:altro&&$('lvMens14').value==='si'?$('lvMensMese').value:''};}
// 24c.1 (02, tornata 30 §1): "Ore di una giornata", solo a turni. Vuoto = valido; altrimenti un numero tra 0,5 e 24 (con la virgola)
const oreGiornoOk=v=>{v=String(v||'').trim();if(!v)return true;if(!/^\d{1,2}([.,]\d{1,2})?$/.test(v))return false;const n=C.num(v);return n>=0.5&&n<=24;};
function notaOreGiorno(){$('lvOreGiornoVuoto').hidden=!!$('lvOreGiorno').value.trim()||!C.num($('lvOreMese').value);}
function controllaOreGiorno(){const ok=oreGiornoOk($('lvOreGiorno').value);$('lvOreGiornoErr').hidden=ok;$('lvOreGiorno').setAttribute('aria-invalid',String(!ok));return ok;}
// 24c.3: maggiorazioni del lavoro, con lo straordinario di notte e di festa (D-120)
const MAGG_K=['stra','nott','fest','dom','straNott','straFest'];
// 24c.24 (D-202): «Assenze pagate dal datore di lavoro». Campo mancante = «Sì» (lavori già salvati, D-117); lavori NUOVI a giornata = «No»
// 24c.26 (D-211): «Quando non lavori, ti pagano?»: ferie, permessi, malattia e lavoro chiuso. Niente più «Altre assenze pagate»:
// «Altra assenza pagata» è sempre pagata (StipCalc.assenzaPagata); un altre:false già salvato resta nei dati e si ignora
const AP_K=['ferie','permessi','malattia'];
const apMetti=v=>{for(const k of AP_K)$('lvAp-'+k).value=v;if($('lvApN-malattia'))notaMal();};
// 24c.34 (D-222 punto 1, testi di 02 t77 §B.2): la malattia ha tre voci; 'inps' = «Solo la parte INPS» (StipCalc, R-MAL di 04)
const AP_MAL_NOTA={si:'Il datore di lavoro paga la malattia per intero: la stima dello stipendio non cambia.',
  no:'I giorni di malattia non sono pagati: non entrano nella stima dello stipendio.'};
// 24c.35 (02 t81 §0.4): la frase di «Solo la parte INPS» segue il settore
const AP_MAL_INPS={gen:'Conta solo quello che paga l’INPS: niente per i primi 3 giorni di ogni malattia, poi il 50% fino al 20° giorno e il 66,66% dal 21°. Se il tuo contratto integra, scegli «Sì, tutta».',
  pe:'Conta solo quello che paga l’INPS: niente per i primi 3 giorni di ogni malattia, poi l’80%. Se il tuo contratto integra, scegli «Sì, tutta».',
  spet:'Conta solo quello che paga l’INPS: niente per i primi 3 giorni di ogni malattia, poi il 60% fino al 20° giorno e l’80% dal 21°. Se il tuo contratto integra, scegli «Sì, tutta».'};
function notaMal(){const v=$('lvAp-malattia').value;const t=$('lvTipo')?$('lvTipo').value:'dip';
  $('lvApN-malattia').textContent=v==='inps'?AP_MAL_INPS[(t==='dip'||t==='appr')&&$('lvSettore')?$('lvSettore').value:'gen']||AP_MAL_INPS.gen:AP_MAL_NOTA[v]||AP_MAL_NOTA.si;
  if($('lvSettNota'))notaSett();}
// ================= 24c.35 · «Tipo di rapporto» (D-222 parte 2, D-227; testi di 02 t78 e t81, regole di 04, requisiti 03 t81 P1-P3) =================
// Codici fissi in x.tipoRapporto ('dip' di partenza, mai scritto se non si cambia), x.settore ('gen' · 'pe' · 'spet'), x.altraCassa (solo true).
// Quello che il tipo non usa si nasconde con una riga e resta nel dato (D-117): tornando a «Dipendente» ricompare com'era
const TIPO_NOTA={dip:'Lavori con una busta paga. La stima toglie tasse e contributi come in una busta normale.',
  appr:'Contratto di apprendistato. I contributi trattenuti sono di solito più bassi, circa il 5,84%. Se carichi le buste, l’app usa quelle.',
  stag:'Tirocinio o stage con un’indennità. Di solito non ci sono contributi, e le tasse si pagano solo sopra una certa cifra all’anno.',
  dom:'Colf, badante o baby-sitter assunti da una famiglia. La famiglia non trattiene le tasse: le paghi tu con la dichiarazione dei redditi. La stima toglie solo i contributi.',
  cococo:'Collaborazione coordinata e continuativa (co.co.co.). Niente 13ª, ferie e TFR. La stima toglie i contributi (circa l’11,68%) e le tasse.',
  sport:'Compensi da associazioni o società sportive dilettantistiche. Fino a 15.000 € all’anno niente tasse; i contributi solo sopra 5.000 €.'};
const TIPO_NO={cococo:{mens:'Le collaborazioni non hanno 13ª e 14ª.',ferie:'Le collaborazioni non hanno ferie e permessi pagati.',tfr:'Le collaborazioni non hanno il TFR.'},
  stag:{mens:'Gli stage non hanno 13ª e 14ª.',ferie:'Negli stage le assenze di solito non sono pagate.',tfr:'Gli stage non hanno il TFR.'},
  sport:{mens:'I compensi sportivi non hanno 13ª e 14ª.',ferie:'I compensi sportivi non hanno ferie e permessi pagati.',tfr:'I compensi sportivi non hanno il TFR.'}};
const TIPO_DOC={cococo:'Per le collaborazioni, carica la ricevuta o il cedolino del compenso.',sport:'Per lo sport dilettantistico, carica la ricevuta del compenso.'};
const SETT_NOTA={gen:'L’INPS paga il 50% dal 4° al 20° giorno e il 66,66% dal 21°. Vale per la maggior parte dei lavori.',
  pe:'Per bar, ristoranti, alberghi e pasticcerie l’INPS paga l’80% dal 4° giorno.',
  spet:'Per chi lavora nello spettacolo l’INPS paga il 60% dal 4° al 20° giorno e l’80% dal 21°.'};
// domanda del collaboratore (02 t81 §1.4); per lo Sportivo dilettante la stessa domanda (04 t81 §2.3, caso SD3), con frasi mie provvisorie
const CASSA_NOTA={cococo:{no:'Contributi della collaborazione: circa l’11,68% del compenso.',si:'Paghi meno contributi: circa l’8% del compenso. Vale se sei già in pensione o se versi già i contributi per un altro lavoro o a un’altra cassa.'},
  sport:{no:'Fino a 5.000 € all’anno niente contributi; sulla parte in più circa il 4,84%.',si:'Paghi meno contributi: circa il 4% della parte oltre i 5.000 € dell’anno. Vale se sei già in pensione o se versi già i contributi per un altro lavoro o a un’altra cassa.'}};
const conInpsT=t=>t==='dip'||t==='appr',senzaFerieT=t=>t==='cococo'||t==='stag'||t==='sport';
function notaSett(){const v=$('lvSettore').value;
  $('lvSettNota').textContent='Serve solo per la malattia pagata dall’INPS. '+(SETT_NOTA[v]||SETT_NOTA.gen)+($('lvAp-malattia').value==='inps'?'':' Con la scelta di malattia di questo lavoro il settore non cambia la stima.');}
function notaCassa(){const t=$('lvTipo').value;const N=CASSA_NOTA[t]||CASSA_NOTA.cococo;$('lvCassaNota').textContent=N[$('lvCassa').value]||N.no;}
// mostra e nasconde secondo il tipo scelto (nessun dato cambia qui)
function vistaTipo(){const t=$('lvTipo').value;const no=TIPO_NO[t];
  $('lvTipoNota').textContent=TIPO_NOTA[t]||TIPO_NOTA.dip;
  $('lvSettBox').hidden=!conInpsT(t);$('lvCassaBox').hidden=!(t==='cococo'||t==='sport');notaCassa();
  $('lvTipoSport').hidden=!(t==='sport'&&progetti().some(p=>(p.ore&&p.ore.categoria)==='sportivo'));
  for(const k of ['mens','tfr']){$('lv'+(k==='mens'?'Mens':'Tfr')+'No').textContent=no?no[k]:'';$('lv'+(k==='mens'?'Mens':'Tfr')+'No').hidden=!no;$('lv'+(k==='mens'?'Mens':'Tfr')+'Box').hidden=!!no;}
  $('lvApNo').textContent=no?no.ferie:'';$('lvApNo').hidden=!no;for(const k of ['ferie','permessi','chiuso'])$('lvApL-'+k).hidden=!!no;$('lvApNota').hidden=!!no;
  // malattia: «Solo la parte INPS» solo per Dipendente e Apprendista; un 'inps' salvato resta nel dato e la stima conta «Sì, tutta»
  const o=$('lvApO-inps');o.hidden=o.disabled=!conInpsT(t);$('lvApInps').hidden=!conInpsT(t);
  if(!conInpsT(t)&&$('lvAp-malattia').value==='inps'){$('lvAp-malattia').value='si';lv.malInps=true;}
  else if(conInpsT(t)&&lv.malInps&&!lv.malToccata&&$('lvAp-malattia').value==='si')$('lvAp-malattia').value='inps';
  $('lvApMalTipo').hidden=!(!conInpsT(t)&&lv.malInps&&!lv.malToccata);
  $('lvDocTipo').textContent=TIPO_DOC[t]||'';$('lvDocTipo').hidden=!TIPO_DOC[t];
  vistaPct(t);vistaBo();notaMal();rigaTratt();}
function apriTipo(x){const t=C.tipoRapportoDi(x);$('lvTipo').value=t;$('lvSettore').value=['gen','pe','spet'].includes(x.settore)?x.settore:'gen';$('lvCassa').value=x.altraCassa===true?'si':'no';
  lv.malInps=!!(x.assPagate&&x.assPagate.malattia==='inps');lv.malToccata=false;lv.tipoPrima=t;$('lvTipoCambio').textContent='';vistaTipo();}
function cambiaTipo(){vistaTipo();$('lvTipoCambio').textContent=$('lvTipo').value!==lv.tipoPrima?'Con il nuovo tipo la stima è cambiata. I dati che hai già scritto restano salvati.':'';}
function leggiTipo(x){const t=$('lvTipo').value;
  if(C.TIPI_RAPPORTO.includes(t)&&(t!=='dip'||x.tipoRapporto!=null))x.tipoRapporto=t; // P1: solo codici fissi; un lavoro mai toccato resta senza campo
  const se=$('lvSettore').value;if(se!=='gen'||x.settore!=null)x.settore=['gen','pe','spet'].includes(se)?se:'gen';
  if($('lvCassa').value==='si')x.altraCassa=true;else delete x.altraCassa;}
function apriAp(x,isNew){if(isNew&&!x.assPagate)apMetti(x.paga.tipo==='giornaliera'?'no':'si');else for(const k of AP_K)$('lvAp-'+k).value=x.assPagate&&x.assPagate[k]===false?'no':'si';
  if(!(isNew&&!x.assPagate)&&x.assPagate&&x.assPagate.malattia==='inps')$('lvAp-malattia').value='inps';notaMal();
  $('lvAp-chiuso').value=x.assPagate&&x.assPagate.chiuso===true?'si':'no';} // D-203: «Lavoro chiuso» di partenza «No» in tutti i lavori, anche già salvati
// ================= 24c.37 · Infortunio, Maternità e Congedo parentale (D-222 parte 3; testi di 02 t81 §2.3-2.5, R-MAP-3 di 04) =================
// x.assPct = {infortunio, maternita, congedo}: testo scritto da 0 a 100; vuoto (chiave assente) = valore di partenza (StipCalc.pctAssenza).
// Un campo nascosto dal tipo di rapporto resta nel dato (D-117). Un valore strano da Drive si mostra vuoto e non si tocca finché non si scrive
const PCT_NOTA={infortunio:'Il giorno dell’infortunio è pagato per intero, poi il 60% fino al 90° giorno e il 75% dopo (prov.). Se il tuo contratto paga di più, scrivi tu la percentuale.',
  maternita:'Di solito l’INPS paga l’80% (prov.). Se il tuo contratto integra fino al 100%, cambia la percentuale.',
  congedo:'Di solito è l’80% per i primi mesi (prov.). Dopo i primi 3 mesi di solito è il 30%: cambia la percentuale.'};
const pctOk=v=>!v.trim()||C.pctScritta(v)!=null;
function controllaPct(k){const ok=pctOk($('lvPct-'+k).value);$('lvPctE-'+k).hidden=ok;$('lvPct-'+k).setAttribute('aria-invalid',String(!ok));return ok;}
function vistaPct(t){const vis=C.tipiEnteDi({tipoRapporto:t}).map(x=>x.cat);
  // 24c.38 (02 t82 B2): frase della cassa integrazione, senza campo; massimo dall'elenco annuale (l'ultimo disponibile)
  $('lvCassaL').hidden=!C.cassaDi({tipoRapporto:t});$('lvCassaN').textContent=`La paga l’INPS: circa l’80% delle ore in cassa, fino a ${eur(C.cigAnno(+today().slice(0,4)).max)} al mese prima delle trattenute (prov.). Poi si toglie il 5,84%.`;
  for(const k of C.ENTE){$('lvPctL-'+k).hidden=!vis.includes(k);$('lvPctN-'+k).textContent=PCT_NOTA[k];}}
function apriPct(x){const ap=x.assPct&&typeof x.assPct==='object'?x.assPct:{};
  for(const k of C.ENTE){const p=C.pctScritta(ap[k]);$('lvPct-'+k).value=p!=null?String(ap[k]).trim():'';$('lvPctE-'+k).hidden=true;$('lvPct-'+k).removeAttribute('aria-invalid');}}
function leggiPct(x){const prima=x.assPct&&typeof x.assPct==='object'&&!Array.isArray(x.assPct)?x.assPct:{};const ap=Object.assign({},prima);
  for(const k of C.ENTE){if($('lvPctL-'+k).hidden)continue;const v=$('lvPct-'+k).value.trim(); // nascosto dal tipo: resta com'era
    if(v){if(C.pctScritta(v)!=null)ap[k]=v;}else if(C.pctScritta(ap[k])!=null)delete ap[k];} // un valore strano mai toccato resta (D-117)
  if(Object.keys(ap).length)x.assPct=ap;else delete x.assPct;}
// ================= 24c.39 · Banca ore nel lavoro (02 t83 §1.1, §1.3, §1.4; decisione O dell'utente; 03 t83 B1-B2) =================
// x.bo = {modo, scad, mesi, iniz, inizMese, pag} con codici fissi (StipCalc.boDi). Un lavoro mai toccato resta senza campo (D-117);
// nascosto dal tipo di rapporto, resta com'era. Frasi della scadenza: testi miei (prov.), da rivedere con 02
// 24c.42 · D-188 n. 16 (domanda 26 A, R-D8 e R-D8 bis di 03): saldo rotto in una busta, o ferie/permessi molto sotto zero
// (sotto −30 giorni o −240 ore): il valore si mostra com'è, con il segno «⚠ Controlla». Testi provvisori, per 02
function avvisoSaldi(sa){const out=[];if(sa.controlla)out.push(`⚠ Controlla i saldi della busta di ${esc(monthName(sa.controlla))}: un numero non si legge, quindi Soldirini usa quelli della busta prima.`);
  const giu=x=>x&&(x.unita==='ore'?x.saldo< -240:x.saldo< -30);if(giu(sa.ferie)||giu(sa.rol))out.push('⚠ Controlla: ferie o permessi molto sotto zero. Guarda l’ultima busta o le impostazioni del lavoro.');
  return out.map(t=>`<p class="sm warn">${t}</p>`).join('');}
const BO_NOTA={mese:'Le ore di straordinario sono nella stima del mese in cui le fai.',
  banca:'Le ore di straordinario non sono pagate subito: vanno nel tuo saldo della banca ore. Le usi come permesso o te le pagano più avanti.',
  magg:'Le ore vanno nella banca ore; nella stima del mese c’è solo la maggiorazione. Scegli questa voce se la tua busta la paga a parte.'};
const BO_SCAD_NOTA={gen:'Le ore rimaste a fine anno sono nella stima di gennaio.',mesi:'Ogni ora è nella stima del mese in cui scade.',
  mano:'Le ore restano nel saldo finché non le segni con «Segna ore pagate».'};
const BO_FINE=' Alla fine del contratto le ore rimaste sono nella stima dell’ultimo mese (prov.).';
const BO_MODI=['mese','banca','magg'],BO_SCAD=['gen','mesi','mano'];
const boOgg=x=>x&&x.bo&&typeof x.bo==='object'&&!Array.isArray(x.bo)?x.bo:{};
const boMesiOk=v=>/^\d{1,3}$/.test(v)&&+v>=1&&+v<=120;
const boInizOk=v=>!v||(/^-?\d{1,4}([.,]\d{1,2})?$/.test(v)&&Math.abs(C.num(v.replace(',','.')))<=2000);
function controllaBoMesi(){const vis=!$('lvBoScadBox').hidden&&!$('lvBoMesiL').hidden;const ok=!vis||boMesiOk($('lvBoMesi').value.trim());
  $('lvBoMesiE').hidden=ok;$('lvBoMesi').setAttribute('aria-invalid',String(!ok));return ok;}
function controllaBoIniz(){const ok=boInizOk($('lvBoIniz').value.trim());$('lvBoIE').hidden=ok;$('lvBoIniz').setAttribute('aria-invalid',String(!ok));return ok;}
function vistaBo(){const ok=conInpsT($('lvTipo').value),m=$('lvBo').value,sc=$('lvBoScad').value;
  $('lvBoBox').hidden=$('lvBoIBox').hidden=!ok;$('lvBoN').textContent=BO_NOTA[m]||BO_NOTA.mese;
  $('lvBoScadBox').hidden=m==='mese';$('lvBoMesiL').hidden=sc!=='mesi';$('lvBoScadN').textContent=(BO_SCAD_NOTA[sc]||BO_SCAD_NOTA.gen)+BO_FINE;
  $('lvBoL').hidden=!(ok&&(m!=='mese'||!!$('lvBoIniz').value.trim()||lv.boGiorni));}
function apriBo(x){const b=boOgg(x);$('lvBo').value=BO_MODI.includes(b.modo)?b.modo:'mese';$('lvBoScad').value=BO_SCAD.includes(b.scad)?b.scad:'gen';
  $('lvBoMesi').value=boMesiOk(String(b.mesi??'').trim())?String(b.mesi).trim():'';
  const i=String(b.iniz??'').trim();$('lvBoIniz').value=i&&boInizOk(i)?i:'';$('lvBoIM').value=/^\d{4}-\d{2}$/.test(b.inizMese||'')?b.inizMese:'';
  for(const e of ['lvBoMesiE','lvBoIE'])$(e).hidden=true;for(const e of ['lvBoMesi','lvBoIniz'])$(e).removeAttribute('aria-invalid');
  lv.boPrima=$('lvBo').value;lv.boGiorni=!!x.id&&turniDi(x.id).some(t=>!t.deleted&&t.tipo===C.TIPO_BANCA.id);$('lvBoCambio').textContent='';}
function leggiBo(x){if($('lvBoBox').hidden)return;const prima=boOgg(x);const n=Object.assign({},prima);
  const m=$('lvBo').value,sc=$('lvBoScad').value,ms=$('lvBoMesi').value.trim(),i=$('lvBoIniz').value.trim(),im=$('lvBoIM').value;
  if(m!=='mese'||prima.modo!=null)n.modo=BO_MODI.includes(m)?m:'mese';
  if(sc!=='gen'||prima.scad!=null)n.scad=BO_SCAD.includes(sc)?sc:'gen';
  if(sc==='mesi'&&boMesiOk(ms))n.mesi=ms;
  if(i&&boInizOk(i)){n.iniz=i;if(/^\d{4}-\d{2}$/.test(im))n.inizMese=im;else delete n.inizMese;}else if(!i){delete n.iniz;delete n.inizMese;}
  if(Object.keys(n).length)x.bo=n;else delete x.bo;}
// «Segna ore pagate» (02 t83 §1.5, B8): x.bo.pag[mese] = ore (si sommano a quelle già segnate in quel mese). Al massimo le ore nel saldo
let boLid=null;
function apriBoPag(lid){const l=lav(lid);if(!l)return;boLid=lid;const oggi=today().slice(0,7),A=C.SP.addYm;
  const d=C.dataOk(l.dal)?l.dal.slice(0,7):A(oggi,-24),a=C.dataOk(l.al)?l.al.slice(0,7):A(oggi,12);const mesi=[];
  for(let m=d<A(oggi,-24)?A(oggi,-24):d;m<=a&&m<=A(oggi,12);m=A(m,1))mesi.push(m);
  $('boMese').innerHTML=mesi.map(m=>`<option value="${m}">${esc(monthName(m))}</option>`).join('');$('boMese').value=mesi.includes(oggi)?oggi:mesi[mesi.length-1]||'';
  $('boOre').value='';for(const e of ['boOreE','boMeseE'])$(e).hidden=true;$('boOre').removeAttribute('aria-invalid');apri('boModal');setTimeout(()=>$('boOre').focus(),0);}
// ore che si possono ancora segnare in quel mese: il saldo dopo le ore già pagate (mai sotto zero)
const boMax=(l,ym)=>{const B=C.bancaOre(l,turniDi(l.id),ym);return B?Math.max(0,B.saldo):0;};
function controllaBoPag(){const l=lav(boLid);const ym=$('boMese').value;const okM=/^\d{4}-\d{2}$/.test(ym);$('boMeseE').hidden=okM;
  const mx=okM?boMax(l,ym):0,v=$('boOre').value.trim(),n=C.num(v.replace(',','.'));
  const okO=/^\d{1,4}([.,]\d{1,2})?$/.test(v)&&n>=0.5&&n<=mx;$('boOreE').textContent=okO?'':`Scrivi un numero di ore da 0,5 a ${testoOre(Math.round(mx*100)/100)}.`;
  $('boOreE').hidden=okO;$('boOre').setAttribute('aria-invalid',String(!okO));return okM&&okO;}
function salvaBoPag(){if(!controllaBoPag()){$('boOre').focus();return;}const l=lav(boLid);const ym=$('boMese').value,n=C.num($('boOre').value.trim().replace(',','.'));
  const b=boOgg(l);const pag=b.pag&&typeof b.pag==='object'&&!Array.isArray(b.pag)?Object.assign({},b.pag):{};
  const prima=C.num(String(pag[ym]??'').replace(',','.'));pag[ym]=String(Math.round(((prima>0?prima:0)+n)*100)/100);
  l.bo=Object.assign({},b,{pag});l.updatedAt=Date.now();changed();chiudi('boModal');render();toast('Ore pagate segnate.');}
// 24c.26 (D-206): «Come ti pagano il TFR?» sotto la tredicesima; valore sconosciuto = «Alla fine del contratto» (03 t71 R1)
// 24c.36 (02 TFR fine contratto §1.5 T11, §3.1 T16; D-227 n. 12 e 19): terza voce «Al fondo pensione»; con «Al» la frase dice il mese
// della stima; con «Dal» dopo il 30/06/2026 una frase sull'adesione automatica (testo di 04 t81 J, provvisorio per 02)
const TFR_NOTA={fine:'Il TFR non è nella stima dei mesi. Lo ricevi alla fine del contratto.',mese:'Ogni mese la stima comprende la quota di TFR che ti pagano in busta, già al netto delle tasse.',
  fondo:'Il TFR va al tuo fondo pensione: non arriva sul conto, quindi non è nella stima.'};
const TFR_V=['fine','mese','fondo'];
function notaTfr(){const v=$('lvTfr').value,al=$('lvAl').value,dal=$('lvDal').value;
  $('lvTfrNota').textContent=v==='fine'&&C.dataOk(al)?`Il TFR non è nella stima dei mesi: lo trovi stimato a ${monthName(C.SP.addYm(al.slice(0,7),1))}, dopo la fine del contratto.`:TFR_NOTA[v]||TFR_NOTA.fine;
  const nuovi=$('lvTfrNuovi');if(nuovi)nuovi.hidden=!(v!=='fondo'&&C.dataOk(dal)&&dal>'2026-06-30');}
function apriTfr(x){$('lvTfr').value=x&&TFR_V.includes(x.tfrPaga)?x.tfrPaga:'fine';notaTfr();} // 24c.35: la scelta salvata, anche se il tipo la nasconde
// 24c.26 (D-208): trattenute lette dalle buste, con la correzione a mano. Un lavoro con «tratt» già scritto la tiene (D-117);
// un valore non numerico o fuori 0-100 vale vuoto (C.trattScritte)
function erroreTratt(t){$('lvTrattErr').textContent=t||'';$('lvTrattErr').hidden=!t;if(t){$('lvTrattCampo').hidden=false;$('lvTratt').focus();}}
// 24c.29 (02 t72 §1, D-208): quattro stati. lv.trattVal = cifra salvata e valida ('' = nessuna); lv.trattAperto = campo aperto (stato C).
// Il campo si apre sempre vuoto, con la cifra delle buste come esempio grigio (placeholder): salvare vuoto = nessuna correzione.
function rigaTratt(){const x=lv.l;
  const tb=lv.isNew?null:C.trattenuteBuste(x,today().slice(0,7),{turni:turniDi(x.id),buste:Object.values(busteDi(x.id)),oggi:today()});lv.trattBuste=tb;
  const riga=$('lvTrattRiga'),nota=$('lvTrattNota'),b1=$('lvTrattCorreggi'),b2=$('lvTrattBuste');
  if(!lv.trattAperto&&lv.trattVal!==''){ // D / D1
    riga.textContent=`Trattenute scritte da te: ${nf(C.num(lv.trattVal),1)}%`;
    nota.textContent=tb?`Dalle buste risulterebbe circa ${nf(tb.perc,1)}%.`:'';nota.hidden=!tb;
    b1.hidden=true;b2.hidden=false;b2.textContent=tb?'Usa le buste':'Togli la cifra';return;}
  const tp=$('lvTipo')?$('lvTipo').value:'dip';const nb=tb?(tb.n===1?'ultima busta':`ultime ${tb.n} buste`):'';
  riga.textContent=tb?(tp==='dom'?`Contributi trattenuti dalle tue buste: circa ${nf(tb.perc,1)}% (${nb}).`:`Trattenute dalle tue buste: circa ${nf(tb.perc,1)}% (${nb}).`):(TRATT_B[tp]||TRATT_B.dip)();
  nota.textContent=tb&&tp!=='dom'?(tp==='cococo'?'È la parte che non arriva sul conto: tasse e contributi.':'È la parte del lordo che non arriva sul conto: tasse e contributi.'):'';nota.hidden=!nota.textContent;
  b2.hidden=true;b1.hidden=false;b1.textContent=lv.trattAperto?'Annulla':tb?'Correggi':'Scrivi tu la cifra';
  $('lvTratt').placeholder=tb?nf(tb.perc,1):'';}
// 24c.35 (02 t78 §2, t81 §1.3): stato B per tipo
const TRATT_B={dip:()=>'Nessuna busta caricata: la stima usa le regole generali.',appr:()=>'Nessuna busta caricata: la stima usa i contributi da apprendista (circa 5,84%).',
  dom:()=>'Nessuna busta caricata: la stima usa la tabella dei contributi INPS 2026 per il lavoro domestico.',
  cococo:()=>`Nessuna busta caricata: la stima usa le regole delle collaborazioni (circa ${$('lvCassa').value==='si'?'8':'11,68'}% di contributi).`,
  stag:()=>'Nessuna busta caricata: la stima usa le regole degli stage (di solito niente contributi).',
  sport:()=>'Nessuna busta caricata: la stima usa le regole dello sport dilettantistico (soglie di 15.000 € e 5.000 €).'};
function apriTratt(x,isNew){const v=C.trattScritte(x);lv.trattVal=v!=null?String(v):'';lv.trattAperto=false;$('lvTratt').value='';$('lvTrattCampo').hidden=true;erroreTratt('');rigaTratt();}
function correggiTratt(){erroreTratt('');$('lvTratt').value='';
  if(lv.trattAperto){lv.trattAperto=false;$('lvTrattCampo').hidden=true;rigaTratt();return;} // «Annulla»: chiude e svuota
  lv.trattAperto=true;$('lvTrattCampo').hidden=false;rigaTratt();$('lvTratt').focus();}
function usaBuste(){lv.trattVal='';lv.trattAperto=false;$('lvTratt').value='';$('lvTrattCampo').hidden=true;erroreTratt('');rigaTratt();}
// cifra da salvare: quella scritta nel campo aperto (vuoto = nessuna correzione), altrimenti quella già salvata
const trattDaSalvare=()=>lv.trattAperto?$('lvTratt').value.trim():lv.trattVal;
function aggiornaModo(){const m=document.querySelector('[name=lvModo]:checked')?.value||lv.l.modo;lv.l.modo=m;
  $('lvFissoBox').hidden=m!=='fisso';$('lvTurniBox').hidden=m!=='turni';$('lvOreGiornoBox').hidden=m!=='turni';const pt=$('lvPagaTipo').value;if(lv.isNew&&!lv.apToccate)apMetti(pt==='giornaliera'?'no':'si'); /* D-202: nel lavoro nuovo seguono la paga finché non le tocchi */$('lvDivBox').hidden=pt==='oraria';$('lvFestePagBox').hidden=pt==='mensile'; /* D-121: con la paga mensile la festa è già nello stipendio */$('lvDivBox').firstChild.nodeValue=pt==='giornaliera'?'Ore di una giornata (per calcolare straordinari e maggiorazioni)':'Ore al mese per la paga oraria (divisore del contratto)';$('lvDiv').placeholder=pt==='giornaliera'?'8':'168';
  $('lvTipiTit').textContent=m==='fisso'?'Eccezioni (straordinari, ferie, permessi…)':'Tipi di turno';}
function renderSett(){const S=lv.l.settimana||{};
  $('lvSett').innerHTML=[1,2,3,4,5,6,7].map(d=>{const s=S[d]||{};return `<div class="srow" data-d="${d}"><b>${SETT[d].slice(0,3)}</b><input type="time" data-k="da" value="${esc(s.da||'')}" aria-label="${SETT[d]} dalle"><input type="time" data-k="a" value="${esc(s.a||'')}" aria-label="${SETT[d]} alle"><input type="number" inputmode="numeric" min="0" step="5" data-k="pausa" value="${esc(s.pausa??'')}" placeholder="pausa" aria-label="${SETT[d]} pausa in minuti"></div>`;}).join('');}
function leggiSett(){const S={};document.querySelectorAll('#lvSett .srow').forEach(r=>{const v=k=>r.querySelector(`[data-k=${k}]`).value;if(v('da')&&v('a'))S[r.dataset.d]={da:v('da'),a:v('a'),pausa:v('pausa')};});return S;}
const CAT_OPT=Object.entries(C.CAT).filter(([k])=>k!=='chiuso'&&k!=='cassa'&&k!=='bancaore'&&!C.ENTE.includes(k)).map(([k,v])=>`<option value="${k}">${v}</option>`).join('');
function renderTipi(){
  $('lvTipi').innerHTML=lv.l.tipi.map((t,i)=>`<div class="trow" data-i="${i}">
    <div class="trh"><input data-k="icona" value="${esc(t.icona||'')}" class="ico" aria-label="Icona" maxlength="4"><input data-k="nome" value="${esc(t.nome)}" placeholder="Nome" aria-label="Nome"><input data-k="sigla" value="${esc(t.sigla||'')}" placeholder="Sigla" class="sig" maxlength="3" aria-label="Sigla"><input type="color" data-k="colore" value="${esc(t.colore||'#888888')}" aria-label="Colore"><button type="button" class="x" data-trm="${i}" aria-label="Togli">×</button></div>
    <div class="trb"><select data-k="cat" aria-label="Tipo">${CAT_OPT}</select>${(()=>{const orari=t.cat==='lavoro',ore=['variabile','permesso','nonretr','retribuita'].includes(t.cat)||t.aggiunta;
      return `<input type="time" data-k="da" value="${esc(t.da||'')}" aria-label="Dalle" ${orari?'':'hidden'}><input type="time" data-k="a" value="${esc(t.a||'')}" aria-label="Alle" ${orari?'':'hidden'}><input type="number" inputmode="numeric" data-k="pausa" value="${esc(t.pausa??'')}" placeholder="pausa min" aria-label="Pausa in minuti" ${orari?'':'hidden'}><input type="number" inputmode="decimal" step="0.25" data-k="ore" value="${esc(t.ore??'')}" placeholder="ore (vuoto = le scrivi ogni volta)" aria-label="Ore" ${ore?'':'hidden'}>`;})()}</div>
    <label class="check sm" ${t.cat==='lavoro'&&lv.l.modo==='fisso'?'':'hidden'}><input type="checkbox" data-k="aggiunta" ${t.aggiunta?'checked':''}> Si aggiunge all’orario (straordinario)</label></div>`).join('');
  document.querySelectorAll('#lvTipi .trow').forEach(r=>r.querySelector('[data-k=cat]').value=lv.l.tipi[+r.dataset.i].cat);
}
function leggiTipi(){document.querySelectorAll('#lvTipi .trow').forEach(r=>{const t=lv.l.tipi[+r.dataset.i];r.querySelectorAll('[data-k]').forEach(f=>{t[f.dataset.k]=f.type==='checkbox'?f.checked:f.value.trim();});});}
// 24c.50 · A1 (04 t99 R-A1-4; 02 T99-1…T99-8, T99-14): la domanda del 15%. Una busta del 2026 con la sostitutiva al 15% la mette a Sì
function bustaS15(id){return Object.values(busteDi(id)).filter(b=>String(b.mese).startsWith('2026')&&bn(b.sostPct)===15&&bn(b.sost)>0).sort((a,b)=>a.mese.localeCompare(b.mese))[0]||null;}
// 24c.50 · A2 (D-260, 04 t99 R-A2-2, testi di 02 T99-15…T99-19): «Lo stipendio di dicembre di solito arriva entro il 12 gennaio?»,
// solo con «Il mese dopo». Sotto, sempre T99-17; con «Varia» l'anno della stima (T99-18); se la data di «È entrato» di un dicembre dice
// il contrario della risposta, quella data (T99-19)
function vistaDic(){const box=$('lvDicBox');box.hidden=$('lvPagaMese').value==='stesso';if(box.hidden)return;
  const v=$('lvDic').value,t=today(),yv=+t.slice(5,7)===1?+t.slice(0,4)-1:+t.slice(0,4);let n='';
  if(v==='varia')n=`Soldirini guarda il giorno in cui segni «È entrato». Finché non lo segni, nella stima lo conta nel ${yv}.`;
  else if((v==='si'||v==='no')&&lv.l&&!lv.isNew){const E=D().entrate;
    for(const y of [+t.slice(0,4),+t.slice(0,4)-1]){const d=C.SP.dicDopo(Object.assign({},lv.l,{pagaMese:'dopo'}),y,E,t);
      if(d.fonte==='data'&&d.dopo!==(v==='no')){n=`Lo stipendio di dicembre ${y} è entrato il ${d.data.slice(8)}/${d.data.slice(5,7)}/${d.data.slice(0,4)}: conta nelle tasse del ${d.dopo?y+1:y}.`;break;}}}
  $('lvDicN').textContent=n;$('lvDicN').hidden=!n;}
function vistaS15(){const tp=$('lvTipo')?$('lvTipo').value:'dip',id=lv.l&&lv.l.id;
  const box=$('lvS15Box');box.hidden=!((tp==='dip'||tp==='appr')&&$('lvMens').value!=='pubblico');if(box.hidden)return;
  const bu=id&&!lv.isNew?bustaS15(id):null;if(bu)$('lvS15').value='si';
  const v=$('lvS15').value,r=reddito2025();let t='';$('lvO40Box').hidden=true;
  if(bu)t=`Risposta messa a Sì dalla busta di ${monthName(bu.mese).split(' ')[0]}, che ha la riga «Imposta sostitutiva».`;
  else if(v==='nonso'){if(r!=null)t=r<=40000?`Soldirini lo conta come Sì: datore privato e reddito 2025 di ${eur(r)}.`:'Soldirini lo conta come No: nel 2025 hai guadagnato più di 40.000 €.';else $('lvO40Box').hidden=false;}
  else t='Se hai chiesto per scritto al datore di non applicarlo, rispondi No.';
  if(today()>='2027-01-01')t+=(t?' ':'')+'Il 15% vale per il 2026. Per il 2027 Soldirini lo rimette solo se una legge lo rinnova.';
  $('lvS15N').textContent=t;$('lvS15N').hidden=!t;}
// 24c.50 · A3 (04 t99 R-A3-3): la domanda del conguaglio solo per un lavoro finito prima che ne inizi un altro (non sportivo) nello stesso anno
function vistaCong(){const al=$('lvAl').value,id=lv.l&&lv.l.id;
  $('lvCongBox').hidden=!(C.dataOk(al)&&lavori().some(o=>o.id!==id&&C.tipoRapportoDi(o)!=='sport'&&C.dataOk(o.dal)&&o.dal>al&&o.dal.slice(0,4)===al.slice(0,4)));}
function leggiLavoro(){
  const x=lv.l;leggiTipi();
  x.nome=$('lvNome').value.trim();x.colore=$('lvColore').value;x.modo=document.querySelector('[name=lvModo]:checked').value;
  x.paga={tipo:$('lvPagaTipo').value,importo:$('lvPaga').value.trim(),divisore:$('lvDiv').value.trim()||168};
  x.oreMese=$('lvOreMese').value.trim();x.oreGiorno=$('lvOreGiorno').value.trim();x.dal=$('lvDal').value;x.al=$('lvAl').value;x.settimana=leggiSett();
  x.magg=Object.assign({},x.magg);for(const k of MAGG_K)x.magg[k]=$('lvM-'+k).value.trim();x.festePagate=$('lvFestePag').checked;
  x.nott={da:$('lvNottDa').value,a:$('lvNottA').value};x.locali=$('lvLocali').value.trim();
  x.ferie={unita:$('lvFerieU').value,anno:$('lvFerieA').value.trim(),residuo:$('lvFerieR').value.trim()};
  x.perm={unita:$('lvPermU').value,anno:$('lvPermA').value.trim()};if(x.modo==='fisso')x.calMostra=document.querySelector('[name=lvCalMostra]:checked')?.value||'diversi';x.tratt=trattDaSalvare();x.contratto=$('lvContratto').value.trim();leggiMens(x);
  const apPrima=x.assPagate&&typeof x.assPagate==='object'?x.assPagate:{};x.assPagate={};if(typeof apPrima.altre==='boolean')x.assPagate.altre=apPrima.altre; // D-211: chiave vecchia conservata, ignorata
  for(const k of AP_K)x.assPagate[k]=$('lvAp-'+k).value!=='no';x.assPagate.chiuso=$('lvAp-chiuso').value==='si'; // D-202, D-203
  if($('lvAp-malattia').value==='inps')x.assPagate.malattia='inps'; // 24c.34: «Solo la parte INPS»
  else if(lv.malInps&&!lv.malToccata&&$('lvAp-malattia').value==='si')x.assPagate.malattia='inps'; // 24c.35: nascosta dal tipo, resta salvata
  leggiTipo(x);leggiPct(x);leggiBo(x);
  x.tfrPaga=TFR_V.includes($('lvTfr').value)?$('lvTfr').value:'fine'; // D-206, 24c.36 «Al fondo pensione»
  if($('lvPagaMese').value==='stesso')x.pagaMese='stesso';else delete x.pagaMese; // 24c.46 (D-253): di base il mese dopo
  {const v=$('lvDic').value;if(x.pagaMese!=='stesso'&&['si','no','varia'].includes(v))x.dic12=v;else delete x.dic12;} // 24c.50 · A2: con «Lo stesso mese» non serve
  if(!$('lvS15Box').hidden){const v=$('lvS15').value;if(v==='si'||v==='no')x.sost15=v;else delete x.sost15; // 24c.50 · A1
    if(!$('lvO40Box').hidden){const o=$('lvO40').value;if(o==='si'||o==='no')x.oltre40=o;else delete x.oltre40;}}
  if(!$('lvCongBox').hidden){const v=$('lvCong').value;if(['si','no','nonso'].includes(v))x.conguaglio=v;else delete x.conguaglio;} // 24c.50 · A3: nascosta resta com'era
  x.tipi=x.tipi.filter(t=>t.nome);
  return x;
}
function salvaLavoro(){
  // 24c.26 (D-208): la correzione delle trattenute vale solo da 0 a 100 (vuoto = dalle buste)
  if(lv.trattAperto){const v=$('lvTratt').value.trim();if(v&&!(C.num(v)>=0&&C.num(v)<=100)){erroreTratt('Scrivi un numero da 0 a 100.');vaiAlCampo('lvTratt');return;}}
  for(const k of C.ENTE)if(!$('lvPctL-'+k).hidden&&!controllaPct(k)){vaiAlCampo('lvPct-'+k);return;} // 24c.37
  if(!$('lvBoBox').hidden){for(const [ok,id] of [[controllaBoMesi(),'lvBoMesi'],[controllaBoIniz(),'lvBoIniz']])if(!ok){vaiAlCampo(id);return;}} // 24c.39
  const x=leggiLavoro();if(!x.nome){toast('Scrivi il nome del lavoro (es. il datore di lavoro).','err');vaiAlCampo('lvNome');return;}
  if(x.modo==='turni'&&!controllaOreGiorno()){vaiAlCampo('lvOreGiorno');return;}
  if(x.modo==='fisso'&&!Object.keys(x.settimana).length){toast('Scrivi l’orario di almeno un giorno della settimana.','err');vaiAlCampo('#lvSett [data-d="1"] input[data-k="da"]');return;} /* 24c.60 (M2): ogni fermata di «Salva lavoro» porta al campo, come Nuova attività (24c.54) */
  x.updatedAt=Date.now();LAV()[x.id]=x;changed();chiudi('lvModal');render();toast('Lavoro salvato.');
  salvaDocInAttesa(x.id).catch(e=>toast(errMsg(e),'err'));
}
// 24c.57 (A2 della prova generale, Ste 10/12): il lavoro va nel cestino per 30 giorni con i suoi turni e le sue buste;
// stesso deletedAt su tutti, così «Ripristina» (tasse.js) rimette insieme solo quello che è stato tolto con il lavoro
async function eliminaLavoro(){
  if(!await conferma(`Eliminare “${lv.l.nome}”? Il lavoro, i suoi turni e le sue buste vanno nel cestino per 30 giorni (Impostazioni → Dati e copie di sicurezza → Cestino), da dove puoi riprenderli. I file su Drive restano.`,'Elimina','danger'))return;
  const now=Date.now(),id=lv.l.id,via=o=>{o.deleted=true;o.deletedAt=now;o.updatedAt=now;};const x=LAV()[id];if(x)via(x);
  for(const t of turniDi(id))via(t);
  for(const b of [...Object.values(busteDi(id)),...busteSenzaMese(id).map(([,b])=>b)])via(b);
  if(typeof logStorico==='function')logStorico('Lavoro eliminato',`${lv.l.nome} (nel cestino per 30 giorni)`);
  changed();chiudi('lvModal');render();toast('✓ Lavoro eliminato: è nel cestino per 30 giorni.');
}

// ================= calendario =================
// v22 (D-034, D-038): ogni turno è un riquadro con icona e sigla (sul telefono) o nome intero (schermi larghi);
// i giorni normali del lavoro a orario fisso, se l'utente sceglie "solo i giorni diversi", sono una barretta.
const MESI_N=['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];
const dataLunga=iso=>{const [y,m,d]=iso.split('-').map(Number);const g=(new Date(y,m-1,d).getDay()+6)%7+1;return `${SETT[g]} ${d} ${MESI_N[m-1]}`;};
const oraBreve=h=>!h?'':h.replace(/^0(?=\d)/,'').replace(/:00$/,'');
const calMostra=l=>l.calMostra==='tutti'?'tutti':'diversi';
window.etichettaTurno=function(l,v,sotto=[]){
  let ico='',sig,nome,full;
  if(v.implicito){const o=(v.a<=v.da?v.a+1440:v.a)-v.da-(v.pausa||0);sig=nome=nOre(Math.round(o/60*100)/100)+'h';ico='💼';
    full=`${l.nome}, orario abituale ${oraBreve(v.daS)}–${oraBreve(v.aS)}`;}
  else if(v.tipo){ico=v.tipo.icona||'';sig=v.tipo.sigla||v.tipo.nome;nome=v.tipo.nome;
    full=`${l.nome}, ${v.tipo.nome}${v.daS&&v.aS?' '+oraBreve(v.daS)+'–'+oraBreve(v.aS):''}`;}
  else{sig=`${oraBreve(v.daS)}–${oraBreve(v.aS)}`;nome=`${v.daS||''}–${v.aS||''}`;full=`${l.nome}, turno ${sig}`;}
  const bar=v.implicito&&l.modo==='fisso'&&calMostra(l)==='diversi';
  // 24c.29 (02 t72 §3.2): sul lavoro chiuso con un turno sotto, un puntino col colore del turno; il lettore dice «…, turno 06–14»
  let dot='';if(v.cat==='chiuso'&&sotto.length){const s0=sotto[0];dot=`<span class="tudot" aria-hidden="true" style="--d:${colOk(s0.colore||l.colore)}"></span>`;
    full+=', '+sotto.map(x=>'turno '+(x.daS&&x.aS?oraBreve(x.daS)+'–'+oraBreve(x.aS):x.nome)).join(', ');}
  return {bar,full,html:`<span class="ev tu${v.implicito?' imp':''}${bar?' bar':''}" data-lid="${esc(l.id)}" style="--c:${colOk(v.colore||l.colore)}" title="${esc(full)}">${ico?`<span class="tui" aria-hidden="true">${esc(ico)}</span>`:''}<span class="tus" aria-hidden="true">${esc(sig)}</span><span class="tun" aria-hidden="true">${esc(nome)}</span>${dot}<span class="vh">${esc(full)}</span></span>`};
};
// ---------- 24c.8 (D-144): feste nel calendario, solo vista ----------
// Nazionali da StipCalc.festivo (stesso elenco della paga, Pasqua compresa); locali ("Festa locale") se almeno un lavoro attivo
// in quel giorno le ha nel campo "locali". Scelta in Impostazioni → Aspetto, accesa di partenza. Nessun calcolo cambia,
// niente su Google Calendar.
const SEGNO_FESTA='🎉';
const festeAccese=()=>{try{return impost().festeCal!==false;}catch(e){return true;}};
// 24c.9 (D-146, ritocchi di 02 tornata 47): nel calendario "Pasquetta (Lunedì dell'Angelo)"; i nomi della paga non cambiano.
// Feste locali solo dai lavori attivi quel giorno e non nascosti dal filtro del calendario; se coincidono con una nazionale vale quella.
const NOME_CAL={'Lunedì dell’Angelo':'Pasquetta (Lunedì dell’Angelo)'};
function festaInfo(iso){if(!festeAccese())return null;
  const naz=C.festivo(iso,[]);if(naz)return {nome:NOME_CAL[naz]||naz,tipo:'nazionale'};
  const md=iso.slice(5);
  const L=lavori().filter(l=>!window.lavoroNascosto?.(l.id)&&(!l.dal||l.dal<=iso)&&(!l.al||l.al>=iso)&&C.parseLocali(l.locali).includes(md));
  return L.length?{nome:'Festa locale',tipo:'locale',lavori:L.map(l=>l.nome||'senza nome')}:null;}
function festaDel(iso){const f=festaInfo(iso);return f?f.nome:null;}
window.festaDel=festaDel;window.festaInfo=festaInfo;
const _renderCal15=renderCal;
renderCal=function(){
  _renderCal15();
  // etichetta per il lettore di schermo: "Lunedì 9 novembre" prima del contenuto della casella (24c.8: con il nome della festa)
  document.querySelectorAll('#grid [data-day]').forEach(b=>{const n=b.querySelector('.n');const f=festaDel(b.dataset.day);
    if(n&&!n.hasAttribute('aria-hidden')){n.setAttribute('aria-hidden','true');n.insertAdjacentHTML('afterend',`<span class="vh">${dataLunga(b.dataset.day)}${f?', '+esc(f):''}</span>`);}
    // 24c.9 (D-146): casella della festa in rosso (bordo, numero, fondo tenue) e segno più grande
    b.classList.toggle('festa',!!f);
    if(f&&!b.querySelector('.fst'))b.insertAdjacentHTML('beforeend',`<span class="fst" aria-hidden="true" title="${esc(f)}">${SEGNO_FESTA}</span>`);});
  const L=lavori();if(!L.length)return;
  const per={};
  for(const l of L){if(window.lavoroNascosto?.(l.id))continue;const ts=turniDi(l.id).filter(t=>t.data.startsWith(cur));const byD={};for(const t of ts)(byD[t.data]=byD[t.data]||[]).push(t);
    for(let d=1;d<=new Date(+cur.slice(0,4),+cur.slice(5),0).getDate();d++){const iso=`${cur}-${pad(d)}`;const G=C.vociGiorno(l,byD[iso]||[],iso);
      const sotto=G.voci.filter(v=>v.sottoChiuso);
      for(const v of G.voci){if(v.sottoChiuso)continue; // 24c.26 (D-209): il turno sotto il lavoro chiuso non ha un riquadro suo, il giorno mostra 🚧 «Ch»
        (per[iso]=per[iso]||[]).push(etichettaTurno(l,v,sotto));}}}
  document.querySelectorAll('#grid [data-day]').forEach(b=>{const x=per[b.dataset.day];if(!x)return;
    // al massimo due riquadri; le barrette (giorni normali) non contano
    const box=x.filter(e=>!e.bar),bar=x.filter(e=>e.bar);const vis=box.slice(0,2),altri=box.slice(2);
    const h=bar.map(e=>e.html).join('')+vis.map(e=>e.html).join('')+(altri.length?`<span class="more tumore" aria-hidden="true">+${altri.length}</span><span class="vh">${esc(altri.map(e=>e.full).join('; '))}</span>`:'');
    b.querySelector('.evs').insertAdjacentHTML('afterbegin',h);});
};
// riepilogo del giorno: turni e scelta veloce
const _apriGiorno15=apriGiorno;
apriGiorno=function(d){_apriGiorno15(d);renderTurniGiorno(d);festaGiorno(d);};
// 24c.8 (D-144): nel giorno aperto una riga con il nome della festa; 24c.9 (02 tornata 47): sotto, da dove viene
function festaGiorno(d){let p=$('dayFesta');const f=festaInfo(d);
  if(!p){p=document.createElement('p');p.id='dayFesta';p.className='muted sm';$('daySum').insertAdjacentElement('beforebegin',p);}
  const da=!f?'':f.tipo==='nazionale'?'Festa nazionale':`Dalle “Feste locali” ${f.lavori.length>1?'dei lavori':'del lavoro'} ${f.lavori.join(' e ')}`;
  p.innerHTML=f?`<span class="fnome">${SEGNO_FESTA} ${esc(f.nome)}</span><span class="fda">${esc(da)}</span>`:'';p.hidden=!f;}
function renderTurniGiorno(d){
  let box=$('dayTurni');if(!box){box=document.createElement('div');box.id='dayTurni';$('dayBox').insertBefore(box,$('dayList'));}
  const L=lavori();if(!L.length){box.innerHTML='';return;}
  box.innerHTML=L.map(l=>{const G=C.vociGiorno(l,turniDi(l.id).filter(t=>t.data===d),d);
    // 24c.29 (02 t72 §3.2): prima il lavoro chiuso («· pagato» o «· non pagato» come nel lavoro), poi il turno con la frase grigia
    const ord=[...G.voci].sort((a,b)=>(b.cat==='chiuso')-(a.cat==='chiuso'));
    const voci=ord.map(v=>`<div class="tuv" style="--c:${colOk(v.colore||l.colore)}"><span class="bar"></span><span class="tx"><b>${esc((v.tipo?.icona?v.tipo.icona+' ':'')+v.nome+(v.cat==='chiuso'?(C.assenzaPagata(l,'chiuso')?' · pagato':' · non pagato'):''))}</b><small>${v.daS&&v.aS?esc(v.daS+'–'+v.aS):''}${v.ore!=null?` · ${nOre(v.ore)} ore`:''}${v.implicito?' · orario abituale':''}${v.nota?' · '+esc(v.nota):''}</small>${v.sottoChiuso?'<small class="muted">Il turno resta segnato, ma quel giorno conta come «Lavoro chiuso».</small>':''}</span>${v.id?`<button class="btn ghost sm" data-tued="${esc(l.id)}|${esc(v.id)}">Modifica</button>`:''}</div>`).join('');
    return `<div class="tubox"><div class="tuh" style="--c:${colOk(l.colore)}"><i></i><b>${esc(l.nome)}</b>${G.fest?`<small class="muted">${esc(G.fest)}</small>`:''}</div>${voci||'<p class="muted sm">Niente in questo giorno.</p>'}
      <div class="tuchips">${tipiCon(l).map(t=>`<button class="chip" style="--c:${colOk(t.colore||l.colore)}" data-tuq="${esc(l.id)}|${esc(t.id)}">${esc((t.icona?t.icona+' ':'')+t.nome)}</button>`).join('')}<button class="chip" data-tuq="${esc(l.id)}|">Altro…</button>${l.modo==='turni'?`<button class="chip" data-ftopen="${esc(l.id)}">📷 Da foto</button>`:''}</div></div>`;}).join('');
}
// un tocco su un tipo: lo metto nel giorno (se servono le ore, apro la finestra)
// D-118: a turni Permesso e Assenza non pagata si salvano anche senza ore (valgono le "Ore di una giornata", come ferie e malattia)
function serveOre(t,l){if(t&&l&&l.modo==='turni'&&(t.cat==='permesso'||t.cat==='nonretr'))return false;
  return !t||((t.cat==='variabile'||t.cat==='permesso'||t.aggiunta||t.cat==='nonretr')&&!(t.da&&t.a)&&t.ore==='');}
// 24c.24 (D-203): «Lavoro chiuso» in fondo ai tipi di ogni lavoro: un tipo unico con id fisso (StipCalc.TIPO_CHIUSO), nessun lavoro salvato cambia
// 24c.37 (02 t81 §2.1): Infortunio, Maternità e Congedo parentale subito dopo l'ultimo tipo «Malattia» (o prima di «Lavoro chiuso»),
// solo quelli del tipo di rapporto (StipCalc.tipiEnteDi)
// 24c.39 (02 t83 §1.4): «Banca ore» subito dopo l'ultimo tipo «Permesso» (o prima di «Lavoro chiuso»), solo Dipendente e Apprendista
// e solo con la banca ore in uso (scelta, ore di partenza, ore segnate pagate o giorni già segnati: StipCalc.bancaUsata)
const tipiCon=l=>{let t=l.tipi||[];const e=C.tipiEnteDi(l);let bo=[];
  if(C.bancaUsata(l,turniDi(l.id))){let p=-1;t.forEach((x,k)=>{if(x.cat==='permesso')p=k;});if(p<0)bo=[C.TIPO_BANCA];else t=[...t.slice(0,p+1),C.TIPO_BANCA,...t.slice(p+1)];}
  let i=-1;t.forEach((x,k)=>{if(x.cat==='malattia')i=k;});
  const ci=C.cassaDi(l)?[C.TIPO_CASSA]:[]; // 24c.38 (02 t82 B1): «Cassa integrazione» subito prima di «Lavoro chiuso», solo Dipendente e Apprendista
  return i<0?[...t,...e,...bo,...ci,C.TIPO_CHIUSO]:[...t.slice(0,i+1),...e,...t.slice(i+1),...bo,...ci,C.TIPO_CHIUSO];};
const TESTO_CHIUSO='Non scala ferie né permessi. Nella stima vale come scegli nel lavoro, in «Quando non lavori, ti pagano?».'; // titolo di D-211
const dopo1=d=>{const x=parseYmd(d);x.setDate(x.getDate()+1);return ymd(x);};
// giorni da «Dal» ad «Al» (compresi), oppure {errori:{dal,al}} con i testi di 02 t71 §1.5 (uno per campo, sotto il campo)
function periodoChiuso(dal,al){const e={};if(!C.dataOk(dal))e.dal='Scegli il primo giorno.';if(!C.dataOk(al))e.al='Scegli l’ultimo giorno.';
  if(!e.dal&&!e.al&&al<dal)e.al='L’ultimo giorno non può essere prima del primo.';
  if(e.dal||e.al)return {errori:e};
  const g=[];for(let d=dal;d<=al;d=dopo1(d)){g.push(d);if(g.length>366)return {errori:{al:'Il periodo può durare al massimo un anno. Scegli un ultimo giorno più vicino.'}};}return g;}
// errori delle date sotto i campi della finestra del turno (02 t71 §1.5); true = niente errori
// 24c.38 (02 t82 B1): ore della cassa integrazione in un giorno. Di partenza le ore del suo orario (o «Ore di una giornata», a turni);
// errore alla perdita del fuoco «da 0,5 a {ore del giorno}» (24 senza orario). Il campo c'è solo per un giorno (con «Dal» uguale ad «Al»)
const oreCassaGiorno=(l,d)=>{const x=C.oreAssenza(l,{},C.TIPO_CASSA,d);return x&&x.punto!==8&&x.ore>0?Math.round(x.ore*100)/100:null;};
const testoOre=n=>String(n).replace('.',',');
function controllaCassa(){const l=lav(tu.lid),d=tu.dates.length===1?$('tuDal').value||tu.dates[0]:tu.dates[0];const mx=oreCassaGiorno(l,d)||24;const v=$('tuCassaOre').value.trim();
  const ok=/^\d{1,2}([.,]\d{1,2})?$/.test(v)&&C.num(v.replace(',','.'))>=0.5&&C.num(v.replace(',','.'))<=mx;
  $('tuCassaE').textContent=ok?'':`Scrivi un numero di ore da 0,5 a ${testoOre(mx)}.`;$('tuCassaE').hidden=ok;$('tuCassaOre').setAttribute('aria-invalid',String(!ok));return ok;}
// 24c.39 (02 t83 B7): lo stesso campo per le ore dalla banca ore, con la sua etichetta e la sua frase
const ORE_TIPO={cassa:['Ore in cassa integrazione','Se quel giorno hai lavorato in parte, scrivi solo le ore in cassa.'],
  bancaore:['Ore dalla banca ore','Se quel giorno hai lavorato in parte, scrivi solo le ore che prendi dalla banca ore.']};
function vistaCassa(riempi){const k=ORE_TIPO[tu.tipo]?tu.tipo:'cassa';$('tuCassaLb').textContent=ORE_TIPO[k][0];$('tuCassaN').textContent=ORE_TIPO[k][1];const uno=!!tu.id||(tu.dates.length===1&&$('tuDal').value===$('tuAl').value);$('tuCassa').hidden=!uno;if(!uno)return;
  const d=tu.id?tu.dates[0]:$('tuDal').value||tu.dates[0];
  if(riempi){const x=tu.id?TUR()[tu.id]:null;const def=oreCassaGiorno(lav(tu.lid),d);
    $('tuCassaOre').value=x&&x.tipo===k&&C.num(x.ore)!=null?testoOre(C.num(x.ore)):def!=null?testoOre(def):'';$('tuCassaE').hidden=true;$('tuCassaOre').removeAttribute('aria-invalid');}}
function erroriPeriodo(g){const e=g&&g.errori||{};for(const k of ['dal','al']){const el=$(k==='dal'?'tuDalErr':'tuAlErr');el.textContent=e[k]||'';el.hidden=!e[k];}return !g.errori;}
// 24c.26 (D-209): il lavoro chiuso va sopra i turni (non li cancella). Prima di salvare chiede solo per le ASSENZE già segnate nel
// periodo (ferie, permessi, malattia…); un lavoro chiuso già segnato si sostituisce senza chiedere. false = «Annulla», niente salvato
const assenzaDi=(l,x)=>{const c=C.tipoDi(l,x.tipo)?.cat;return C.PAGATE.includes(c)||c==='nonretr';};
// 24c.38 (02 t82 B1): la stessa domanda per la «Cassa integrazione», con il suo nome
async function chiediChiuso(lid,dates,tipoId='chiuso'){const l=lav(lid);const D0=new Set(dates);const nome=tipoId==='cassa'?'Cassa integrazione':'Lavoro chiuso';
  const gia=new Set(turniDi(lid).filter(x=>D0.has(x.data)&&assenzaDi(l,x)&&x.tipo!==tipoId).map(x=>x.data));if(!gia.size)return true;
  const testo=gia.size===1?`In 1 giorno del periodo c’è già un’assenza. La sostituisco con «${nome}»?`:`In ${gia.size} giorni del periodo ci sono già assenze. Le sostituisco con «${nome}»?`;
  return ask(`<b>Sostituire con «${nome}»?</b><br>${testo}<br><span class="muted sm">I turni di lavoro di quei giorni restano segnati.</span>`,[{t:'Annulla',v:false,cls:'ghost'},{t:'Sostituisci',v:true,cls:'danger'}],true);}
function metti(lid,date,tipoId,extra={}){
  const l=lav(lid);const t=C.tipoDi(l,tipoId);const now=Date.now();const chiuso=t?.cat==='chiuso',cassa=t?.cat==='cassa';
  for(const d of date){
    // 24c.26 (D-209): il lavoro chiuso toglie solo le assenze del giorno; i turni restano sotto (non contano) e tornano se lo togli
    // 24c.29 (D-216): a turni, se il chiuso prende il posto di ferie, permessi, malattia o un'altra assenza pagata
    // (o di un chiuso che lo era già), il nuovo chiuso ricorda «avrei lavorato» col segno avrei; «Assenza non pagata» no
    let avrei=false;
    // 24c.38: la cassa integrazione come il lavoro chiuso: toglie le assenze del giorno, i turni di lavoro restano sotto (D-110: senza ore
    // scritte valgono 0; con le ore scritte conta solo quella parte), senza il segno «avrei»
    if(cassa){for(const x of turniDi(lid).filter(x=>x.data===d&&assenzaDi(l,x))){x.deleted=true;x.updatedAt=now;}}
    else if(chiuso){for(const x of turniDi(lid).filter(x=>x.data===d&&assenzaDi(l,x))){const c=C.tipoDi(l,x.tipo)?.cat;if(c==='chiuso'?!!x.avrei:c!=='nonretr')avrei=true;x.deleted=true;x.updatedAt=now;}}
    // un turno normale sostituisce quelli già presenti; uno "in aggiunta" si somma
    else if(!t?.aggiunta)for(const x of turniDi(lid).filter(x=>x.data===d)){const tx=C.tipoDi(l,x.tipo);if(!tx?.aggiunta||!t){x.deleted=true;x.updatedAt=now;}}
    const id=uid();TUR()[id]=Object.assign({id,lid,data:d,tipo:tipoId||null,da:'',a:'',pausa:'',ore:'',nota:'',updatedAt:now},extra,avrei&&l?.modo==='turni'?{avrei:true}:{});
  }
  changed();
}

// ================= finestra turno (uno o più giorni) =================
let tu=null;
function apriTurno(dates,lid,turno){
  const L=lavori();if(!L.length){toast('Prima aggiungi il tuo lavoro in Impostazioni.','err');return;}
  tu={dates,lid:lid||L[0].id,id:turno?.id||null,tipo:turno?turno.tipo:(L.find(l=>l.id===lid)||L[0]).tipi[0]?.id||null};
  $('tuTitle').textContent=turno?'Modifica turno':dates.length>1?`Turno · ${dates.length} giorni`:'Turno · '+(()=>{const d=parseYmd(dates[0]);return `${GIORNI[d.getDay()]} ${d.getDate()} ${MESI[d.getMonth()]}`;})();
  $('tuLavBox').hidden=L.length<2;$('tuLav').innerHTML=L.map(l=>`<option value="${esc(l.id)}">${esc(l.nome)}</option>`).join('');$('tuLav').value=tu.lid;
  $('tuDa').value=turno?.da||'';$('tuA').value=turno?.a||'';$('tuPausa').value=turno?.pausa||'';$('tuOre').value=turno?.ore||'';$('tuNota').value=turno?.nota||'';
  $('tuDel').hidden=!turno;$('tuClear').hidden=!!turno;$('tuDal').value=$('tuAl').value=dates[0]; // D-203: periodo, di partenza il giorno aperto
  erroriPeriodo({});
  renderTuTipi();apri('tuModal');
}
// 24c.1 (02, tornata 30 §3): sotto le ore di un'assenza, a turni. HTML con soli numeri e mese (nessun testo dell'utente)
const oreTesto=n=>String(r2(n)).replace('.',',');
function testoAssenza(l,t,ym,attivita){ // attivita: testo di Nuova attività (02, tornata 31 §3: "Lascia vuote le ore…")
  if(!l||l.modo!=='turni'||!t||!(C.PAGATE.includes(t.cat)||t.cat==='nonretr')||serveOre(t,l))return null;
  const fisso='Se scrivi le ore o «dalle–alle», conta solo quella parte e i turni di lavoro restano.';
  const lv=attivita?'Lascia vuote le ore':'Lascia vuoto';
  // quarta variante (04, tornata 31 §2; testo di 02, tornata 33 §1): il tipo ha già le ore o "dalle–alle" (punti 3-4 di R-TURNI-1)
  const delTipo=C.oreAssenza(l,{},t,ym+'-01');if(delTipo.punto===3||delTipo.punto===4)return `${attivita?'Lascia vuote le ore per usare quelle':'Lascia vuoto per usare le ore'} del tipo «${esc(t.nome)}»: <b>${oreTesto(delTipo.ore)} ore</b>. I turni di lavoro di questo giorno restano.`;
  const og=C.num(l.oreGiorno),om=C.num(l.oreMese);
  if(og>0)return `${lv} per contare una giornata intera: <b>${oreTesto(og)} ore</b>. In quel caso i turni di lavoro di questo giorno non contano.<br>${fisso}`;
  if(om>0){const g=C.giorniLavorativi(ym,C.parseLocali(l.locali));if(g)return `${lv} per contare una giornata intera: <b>${oreTesto(om/g)} ore</b> a ${MESI[+ym.slice(5,7)-1]}, calcolate dalle ore al mese del lavoro. In quel caso i turni di lavoro di questo giorno non contano.<br>${fisso}`;}
  return `${lv} per contare una giornata intera. Prima scrivi le «Ore di una giornata» nel lavoro: senza, il giorno conta 0 ore.<br>${fisso}`;
}
window.testoAssenza=testoAssenza;window.serveOre=serveOre; // usati anche da Nuova attività (attivita.js)
function renderTuTipi(){const l=lav(tu.lid);
  $('tuTipi').innerHTML=tipiCon(l).map(t=>`<button type="button" class="chip ${tu.tipo===t.id?'on':''}" style="--c:${colOk(t.colore||l.colore)}" data-tut="${esc(t.id)}">${esc((t.icona?t.icona+' ':'')+t.nome)}</button>`).join('')+`<button type="button" class="chip ${tu.tipo===null?'on':''}" data-tut="">Orario diverso</button>`;
  const t=C.tipoDi(l,tu.tipo);
  $('tuNotaL').hidden=C.SENZA_NOTA.includes(t?.cat); // 24c.37 (03 t81 P6; maternità decisa da 00): nessuna nota libera su infortunio e maternità
  // D-203: «Lavoro chiuso» vale il giorno intero; da un giorno solo (non in modifica) si scelgono «Dal» e «Al»
  const cassa=t?.cat==='cassa';
  const per=(t?.cat==='chiuso'||cassa)&&!tu.id&&tu.dates.length===1;$('tuPeriodo').hidden=!per;
  $('tuChiusoNota').hidden=true;$('tuCassa').hidden=true;
  if(t?.cat==='bancaore'){$('tuOrari').hidden=true;$('tuHint').textContent='';vistaCassa(true);return;} // 24c.39
  if(cassa){$('tuOrari').hidden=true;$('tuHint').textContent=per?'Ogni giorno da «Dal» ad «Al» diventa una voce a sé, che puoi cambiare o togliere da sola.':'';vistaCassa(true);return;}
  if(t?.cat==='chiuso'){$('tuOrari').hidden=true;$('tuHint').textContent=(per?'Ogni giorno da «Dal» ad «Al» diventa una voce a sé, che puoi cambiare o togliere da sola. ':'')+TESTO_CHIUSO;return;}
  const ass=!serveOre(t,l)?testoAssenza(l,t,tu.dates[0].slice(0,7)):null;
  $('tuOrari').hidden=!ass&&!!t&&!!(t.da&&t.a)&&t.cat!=='lavoro'&&!t.aggiunta; // a turni l'assenza con "dalle–alle" nel tipo mostra i campi: "Lascia vuoto" deve avere un campo
  if(ass){$('tuHint').innerHTML=ass;return;}
  // 24c.29 (02 t72 §3.2): un turno nuovo in un giorno già chiuso si può mettere, con una frase grigia (nessun blocco)
  $('tuChiusoNota').hidden=!(!tu.id&&(!t||C.LAVORO.includes(t.cat))&&tu.dates.some(d=>turniDi(tu.lid).some(x=>x.data===d&&x.tipo==='chiuso')));
  $('tuHint').textContent=!t?'Scrivi l’orario di questo giorno: sostituisce quello abituale.':t.da&&t.a?`Orario del tipo: ${t.da}–${t.a}. Cambialo qui solo se quel giorno è diverso.`:serveOre(t,l)?'Scrivi le ore (oppure dalle–alle).':C.PAGATE.includes(t.cat)||t.cat==='nonretr'?'Lascia vuoto per contare l’orario abituale del giorno.':'';
}
async function salvaTurno(){
  const extra={da:$('tuDa').value,a:$('tuA').value,pausa:$('tuPausa').value.trim(),ore:$('tuOre').value.trim(),nota:$('tuNota').value.trim()};
  const l=lav(tu.lid),t=C.tipoDi(l,tu.tipo);if(C.SENZA_NOTA.includes(t?.cat))extra.nota=''; // 24c.37 (P6)
  if(t?.cat==='cassa'){Object.assign(extra,{da:'',a:'',pausa:'',ore:''}); // 24c.38: le ore del giorno, oppure quelle scritte (solo un giorno)
    if(!$('tuCassa').hidden){if(!controllaCassa()){$('tuCassaOre').focus();return;}const v=C.num($('tuCassaOre').value.trim().replace(',','.')),def=oreCassaGiorno(l,tu.dates[0]);if(!(def!=null&&Math.abs(v-def)<0.001))extra.ore=String(v);}
    if(!tu.id){const dates=tu.dates.length===1?periodoChiuso($('tuDal').value,$('tuAl').value):tu.dates;if(!erroriPeriodo(dates))return;
      if(!await chiediChiuso(tu.lid,dates,'cassa'))return;
      metti(tu.lid,dates,tu.tipo,extra);chiudi('tuModal');if(multi)esciMulti();render();if(!$('dayModal').hidden)renderTurniGiorno(selDay);
      toast(dates.length>1?`Cassa integrazione segnata in ${dates.length} giorni.`:'Cassa integrazione segnata.');return;}}
  if(t?.cat==='bancaore'){Object.assign(extra,{da:'',a:'',pausa:'',ore:''}); // 24c.39: le ore del giorno, oppure quelle scritte (solo un giorno)
    if(!$('tuCassa').hidden){if(!controllaCassa()){$('tuCassaOre').focus();return;}const v=C.num($('tuCassaOre').value.trim().replace(',','.')),def=oreCassaGiorno(l,tu.dates[0]);if(!(def!=null&&Math.abs(v-def)<0.001))extra.ore=String(v);}}
  if(t?.cat==='chiuso'){Object.assign(extra,{da:'',a:'',pausa:'',ore:''}); // D-203: giorno intero, senza ore
    if(!tu.id){const dates=tu.dates.length===1?periodoChiuso($('tuDal').value,$('tuAl').value):tu.dates;if(!erroriPeriodo(dates))return;
      if(!await chiediChiuso(tu.lid,dates))return; // «Annulla»: resta tutto com'era
      metti(tu.lid,dates,tu.tipo,extra);chiudi('tuModal');if(multi)esciMulti();render();if(!$('dayModal').hidden)renderTurniGiorno(selDay);
      toast(dates.length>1?`Lavoro chiuso segnato in ${dates.length} giorni.`:'Lavoro chiuso segnato.');return;}}
  if(!t&&!(extra.da&&extra.a)&&!extra.ore){toast('Scrivi l’orario (dalle–alle) o le ore.','err');return;}
  if(t&&serveOre(t,l)&&!(extra.da&&extra.a)&&!extra.ore){toast('Scrivi quante ore (oppure dalle–alle).','err');return;}
  if(tu.id){const x=TUR()[tu.id];Object.assign(x,extra,{tipo:tu.tipo||null,lid:tu.lid,updatedAt:Date.now()});if(t?.cat!=='chiuso')delete x.avrei;changed();} // D-216: il segno vale solo sul chiuso
  else metti(tu.lid,tu.dates,tu.tipo,extra);
  chiudi('tuModal');if(multi)esciMulti();render();if(!$('dayModal').hidden)renderTurniGiorno(selDay);toast(tu.dates.length>1?`Turno messo in ${tu.dates.length} giorni.`:'Turno salvato.');
}
// 24c.57 (A3): un turno o un'assenza tolti dal calendario diventano subito il segno (id, lavoro, giorno), senza orari né note
const segnoTurno=(k,now)=>{const x=TUR()[k];if(x)TUR()[k]={id:x.id||k,lid:x.lid,data:x.data,deleted:true,deletedAt:now,updatedAt:now};};
function togliTurno(){const now=Date.now();if(tu.id)segnoTurno(tu.id,now);else{const T=TUR();for(const d of tu.dates)for(const k of Object.keys(T))if(T[k]&&T[k].lid===tu.lid&&!T[k].deleted&&T[k].data===d)segnoTurno(k,now);}
  changed();chiudi('tuModal');if(multi)esciMulti();render();if(!$('dayModal').hidden)renderTurniGiorno(selDay);toast('Tolto.');}

// ================= riepilogo =================
// 24c.6 (P2): numeri della busta letti con numeri.js; "1.680" (ambiguo, salvato da una versione vecchia) vale vuoto
const bn=v=>leggiNumero(v,true);
// 24c.21 (D-187): stipendio previsto con le regole di 04 (StipCalc.stimaStipendio). Una sola strada per la pagina del lavoro,
// «In arrivo», «È entrato» e i mesi futuri del Riepilogo. I conti si tengono per il giro in corso e si rifanno a ogni modifica.
const spCache=new Map();let spChiave=null,spGiro=false;
function stimaLav(l,ym){if(l&&l.daCU&&(l.paga||{}).importo==='')return null; // 24c.66 · M4: un lavoro aggiunto dalla CU, finché non ha la paga, non ha stime (la CU ha solo i totali dell'anno)
  const k={D:D(),seq:DB.meta.seq,oggi:today()};
  if(!spChiave||spChiave.D!==k.D||spChiave.seq!==k.seq||spChiave.oggi!==k.oggi){spCache.clear();spChiave=k;}
  if(!spGiro){spGiro=true;setTimeout(()=>{spCache.clear();spGiro=false;},0);}
  const ck='st|'+l.id+'|'+ym;if(spCache.has(ck))return spCache.get(ck);
  // 24c.35: lo Sportivo dilettante conta nel contatore unico con i progetti sportivi e gli altri lavori sportivi (tasse.js vociSport)
  const sp=C.tipoRapportoDi(l)==='sport'?{sportAltri:y=>window.vociSport?vociSport(y,l.id):[],soglieSport:typeof soglia==='function'?{tasse:soglia('sport15'),contrib:soglia('sport5')}:null}:{};
  const r25=ym.startsWith('2026')?{r2025:reddito2025()}:{}; // 24c.50 · A1: solo i mesi del 2026 lo chiedono (niente giri a vuoto)
  let S=null;try{S=C.stimaStipendio(l,ym,Object.assign({turni:turniDi(l.id),buste:busteDi(l.id),oggi:today(),cache:spCache,entrate:D().entrate},sp,r25));}catch(e){S=null;}
  spCache.set(ck,S);return S;}
// 24c.50 · A1 (04 t99 R-A1-1): reddito di lavoro dipendente 2025 che l'app conosce: il punto 1 delle CU 2025 di lavoro dipendente, se ci
// sono; altrimenti i lavori del 2025 come nel 730. null = non si sa (nessuna CU e nessun mese di lavoro nel 2025)
function reddito2025(){const k='r2025';if(spCache.has(k))return spCache.get(k);spCache.set(k,null);let v=null;
  const cu=Object.values(D().cu||{}).filter(c=>c&&!c.deleted&&String(c.anno)==='2025'&&c.tipo==='dipendente'&&!c.sport);
  if(cu.length)v=C.r2(cu.reduce((a,c)=>a+(bn(c.p1)||0),0));
  else{try{const L=window.redditiLavori730(2025).lavori;if(L.length)v=C.r2(L.reduce((a,x)=>a+x.R,0));}catch(e){}}
  spCache.set(k,v);return v;}
window.reddito2025=()=>reddito2025();
{const _changed=changed;changed=function(){spCache.clear();return _changed.apply(this,arguments);};}
// nei mesi passati e in quello di oggi, senza turni con la paga oraria o a giornata, nessuna stima (come prima): la media e il
// contratto servono solo per i mesi che devono ancora venire (D-189)
function stimaVisibile(l,ym){const S=stimaLav(l,ym);if(!S)return null;if(ym>today().slice(0,7))return S;
  if((S.base==='media'||S.base==='contratto')&&(l.paga||{}).tipo!=='mensile')return null;return S;}
window.stimaLavoro=stimaVisibile;
// 24c.35 (04 t81 §2.3): lordi dei lavori «Sportivo dilettante» dell'anno y, per il contatore unico dei compensi sportivi (tasse.js)
window.lordiLavoriSport=(y,escludi)=>{const out=[];
  for(const l of lavori()){if(l.id===escludi||C.tipoRapportoDi(l)!=='sport')continue;
    try{for(const v of C.lordiSport(l,+y,{turni:turniDi(l.id),buste:busteDi(l.id),oggi:today()}))out.push({y:String(y),ord:v.ord,lordo:v.lordo});}catch(e){}}
  return out;};
// 24c.40 (R-730 di 04 §1.2): redditi dei lavori dell'anno y per la stima del 730 (tasse.js). Per ogni mese: la busta caricata (lordo −
// contributi) oppure la stima che si vede nella pagina del lavoro (imponibile del mese + mensilità). Niente TFR (tassazione separata,
// P10). Gli Sportivi dilettanti restano fuori: contano come compensi sportivi (lordiLavoriSport). Nessun dato salvato.
window.redditiLavori730=y=>{y=+y;const out=[];let luglio=false,ritSport=0;
  for(const l of lavori()){const TR=C.tipoRapportoDi(l);
    if(TR==='sport'){try{for(let m=1;m<=12;m++){const ym=`${y}-${C.pad(m)}`;if(!C.SP.inContratto(l,ym))continue;const S=stimaVisibile(l,ym);if(S&&S.irpef>0)ritSport+=S.irpef;}}catch(e){}continue;}
    try{if(TR!=='dom'&&C.SP.inContratto(l,`${y+1}-07`))luglio=true;
      const B=busteDi(l.id);let R=0,mesi=0,aliq=null,b15=0;
      // 24c.50 · B1 (04 t99 R-B1-1): una busta senza contributi scritti usa l'aliquota del tipo di rapporto (come la stima), non sempre il 9,19%
      const aliqTipo=()=>aliq!=null?aliq:(aliq=C.aliqContributi(l,y,{turni:turniDi(l.id),buste:B,oggi:today()}));
      const mese=(ym,con15)=>{const b=B[`${l.id}|${ym}`];const L=b?bn(b.lordo):null;
        if(L>0){const c=bn(b.contribLav);mesi++;if(con15&&bn(b.sostPct)===15)b15+=C.SP.baseSost(b);return L-(c!=null&&c>=0?c:L*aliqTipo())-C.SP.baseSost(b);} // 24c.50: senza la base della sostitutiva
        const S=stimaVisibile(l,ym);if(!S||!(S.imponibile>=0))return 0;mesi++;if(con15)b15+=S.b15||0;
        return S.imponibile-(S.b15||0)+(S.mensilita||[]).reduce((a,x)=>a+(+x.imponibile||0),0);}; // 24c.50 · A1
      // 24c.50 · A2 (D-260, 04 t99 R-A2-3): reddito dell'anno fiscale: dicembre pagato dopo il 12 gennaio conta nell'anno dopo
      const E=D().entrate,dd=C.SP.dicDopo(l,y,E,today()),dp=C.SP.dicDopo(l,y-1,E,today());let dic=0;
      for(let m=1;m<=12;m++){const ym=`${y}-${C.pad(m)}`;if(!C.SP.inContratto(l,ym))continue;
        if(m===12&&dd.dopo){const n=mesi;dic=mese(ym,false);mesi=n;continue;}R+=mese(ym,true);}
      if(dp.dopo&&C.SP.inContratto(l,`${y-1}-12`))R+=mese(`${y-1}-12`,false);
      const dicSenza=C.SP.inContratto(l,`${y}-12`)&&dd.fonte==null; // T99-20: nessuna risposta e nessuna data
      if(mesi&&R>0)out.push({id:l.id,tipo:TR,R:C.r2(R),dal:l.dal||null,al:l.al||null,nome:l.nome,cong:l.conguaglio==='si',b15:C.r2(b15),dicDopo:dd.dopo&&C.SP.inContratto(l,`${y}-12`),dic:C.r2(dic),dicSenza});}catch(e){}}
  return {lavori:out,luglio,ritSport:C.r2(ritSport)};};
// v26 (04 t91 R-P1-8, casi S10): lordo dell'anno y dei lavori, per la soglia dei 35.000 € del forfettario. Per ogni mese la busta
// caricata, altrimenti la stima che si vede nella pagina del lavoro (con le mensilità). Fuori gli sportivi dilettanti (contano come
// compensi sportivi) e i lavori finiti entro il 31/12 dell'anno (S10b). Nessun dato salvato.
window.lordiDipAnno=y=>{y=+y;let tot=0;
  for(const l of lavori()){const TR=C.tipoRapportoDi(l);if(TR==='sport')continue;if(C.dataOk(l.al)&&l.al<=`${y}-12-31`)continue;
    try{const B=busteDi(l.id);for(let m=1;m<=12;m++){const ym=`${y}-${C.pad(m)}`;if(!C.SP.inContratto(l,ym))continue;const b=B[`${l.id}|${ym}`];
      const L=b?bn(b.lordo):null;if(L>0){tot+=L;continue;}
      const S=stimaVisibile(l,ym);if(!S||!(S.lordo>=0))continue;tot+=S.lordo+(S.mensilita||[]).reduce((a,x)=>a+(+x.lordo||0),0);}}catch(e){}}
  return C.r2(tot);};
function datiMese(l,ym){const M=C.calcolaMese(l,turniDi(l.id),ym);const B=busteDi(l.id);const b=B[`${l.id}|${ym}`];const S=stimaVisibile(l,ym);
  return {M,S,netto:S?S.totale:null,busta:b,saldi:C.saldi(l,turniDi(l.id),B,ym)};}
window.datiMeseLavoro=datiMese;
// stipendio come lo contava la v23 (percentuale dell'ultima busta, oppure il lordo): serve solo alla domanda del primo avvio
// della v24 (E-10), che segna i mesi passati «con lo stesso importo di prima». Non è la stima (D-187).
window.stipendioV23=(l,ym)=>{const M=C.calcolaMese(l,turniDi(l.id),ym);const tr=C.trattenute(l,busteDi(l.id));
  return M.lordo!=null&&tr?r2(M.lordo*(1-tr.p)):(M.lordo||0);};
// 24c.21 (D-187, testi di 02 tornate 63-64 §2): riga «Stipendio previsto» e frasi sotto, solo quando servono; con la busta del mese niente
// 24c.34 (02 t77 §B.4): con «Solo la parte INPS» e malattia nel mese, quanto toglie la stima. Il mese a cavallo ha la sua riga
// 24c.35 (02 t81 §0.5): con un settore diverso da «Generico» la riga dice anche la percentuale
const MAL_SETT={pe:' (80%, settore bar, ristoranti, alberghi)',spet:' (60% e 80%, settore spettacolo)'};
function rigaMalInps(l,M){const x=M&&M.malInps;if(!x||!x.giorni)return '';const g=x.giorni===1?'1 giorno':`${x.giorni} giorni`;
  return `<p class="muted sm">${x.episodi>1?`Malattie per ${g} in tutto`:`Malattia di ${g}`}: la stima toglie <span class="tnum">${eur(x.tolto)}</span>, perché paga solo l’INPS${MAL_SETT[x.settore]||''}.</p>`;}
// 24c.35 (02 t78 §2, t81 §1.3): nome della stima per tipo
// 24c.37 (02 t81 §2.4-2.5): una riga per tipo, senza ⚠ (D-137); niente riga a 100%; con la busta non compare (come la malattia)
// «al 50%», ma «all’80%», «all’8%», «all’1%», «all’11%» (come «Sei all’80%» delle soglie)
// 24c.38 (02 t82 A1): «allo 0%»
const alPct=p=>/^0([,.]|$)/.test(p)?'allo ':/^(8|11?([,.]|$))/.test(p)?'all’':'al ';
const ENTE_NOME={infortunio:'infortunio',maternita:'maternità',congedo:'congedo parentale'};
function righeEnte(l,M){const A=M&&M.assEnte;if(!A)return '';let h='';
  for(const k of C.ENTE){const x=A[k];if(!x||!x.giorni)continue;const g=x.giorni===1?'1 giorno':`${x.giorni} giorni`;
    if(k==='congedo'&&x.pct===0&&C.tipoRapportoDi(l)==='dom'){h+='<p class="muted sm">I giorni di congedo parentale nel lavoro domestico non sono pagati.</p>';continue;}
    if(!(x.tolto>0))continue;
    const p=String(x.pct).replace('.',','),pg=x.giorni===1?'pagato':'pagati'; // 24c.38 (02 t82 A1): singolare
    h+=`<p class="muted sm">Comprende ${g} di ${ENTE_NOME[k]}, ${x.pct==null?pg+' in parte':`${pg} ${alPct(p)}${esc(p)}%`} (<span class="tnum">${eur(x.tolto)}</span> in meno).</p>`;}
  return h;}
// ================= 24c.39 · banca ore nella pagina del lavoro (02 t83 §1.2, §1.3, §1.5, §1.6; 03 t83 B4: solo numeri con nf) =================
const oreBo=n=>n===1?'1 ora':`${n<0?'−':''}${nOre(Math.abs(n))} ore`;
// «Banca ore: {ore}» nella riga dei saldi, con la banca ore attiva o il saldo diverso da zero
const salBo=M=>{const b=M&&M.bo&&M.bo.mese;return b&&(b.modo!=='mese'||b.saldo!==0)?`Banca ore: ${oreBo(b.saldo)}`:'';};
function righeBoSaldo(l,ym,M){const b=M&&M.bo&&M.bo.mese;if(!b)return '';const p=t=>`<p class="muted sm">${t}</p>`;const out=[];
  if(ym===today().slice(0,7)&&(b.dentro||b.usate)){const x=[b.dentro?`+${oreBo(b.dentro)} di straordinario`:'',b.usate?`−${oreBo(b.usate)} usate`:''].filter(Boolean);out.push(p(`Questo mese: ${x.join(', ')}.`));}
  if(b.saldo<0)out.push('<p class="sm warn">⚠ Controlla: hai usato più ore di quelle nella banca ore. Controlla le ore usate o il saldo di partenza.</p>');
  if(b.scad==='mano'&&b.modo!=='mese')out.push(p('Se il tuo contratto paga le ore non usate a una scadenza, segnale con «Segna ore pagate».'));
  out.push(`<div class="acts"><button type="button" class="btn ghost sm" data-bopag="${esc(l.id)}">Segna ore pagate</button></div>`);
  return out.join('');}
// righe del mese senza busta: ore di straordinario messe in banca e ore della banca ore pagate
function righeBoMese(M){const b=M&&M.bo;if(!b||!b.mese)return '';const p=t=>`<p class="muted sm">${t}</p>`;const out=[];const T=M.T;
  if(T.stra>0&&b.modo==='banca')out.push(p(T.stra===1?'L’ora di straordinario di questo mese va nella banca ore: non è nella stima.':`Le ${nOre(T.stra)} ore di straordinario di questo mese vanno nella banca ore: non sono nella stima.`));
  if(T.stra>0&&b.modo==='magg')out.push(p(`${T.stra===1?'L’ora di straordinario va':`Le ${nOre(T.stra)} ore di straordinario vanno`} nella banca ore; nella stima c’è la maggiorazione (<span class="tnum">${eur(M.E.stra)}</span>).`));
  const m=b.mese;const n=x=>x.ore===1?'1 ora':`${nOre(x.ore)} ore`;
  if(m.scadenza)out.push(p(`Comprende ${n(m.scadenza)} della banca ore non usate, pagate a scadenza (<span class="tnum">${eur(m.scadenza.imp)}</span>).`)); // testo mio (prov.)
  if(m.richiesta)out.push(p(`Comprende ${n(m.richiesta)} della banca ore pagate (<span class="tnum">${eur(m.richiesta.imp)}</span>).`));
  if(m.fine)out.push(p(`Comprende ${m.fine.ore===1?'l’ora rimasta':`le ${nOre(m.fine.ore)} ore rimaste`} nella banca ore (<span class="tnum">${eur(m.fine.imp)}</span>), pagate con l’ultima busta.`));
  return out.join('');}
// 24c.38 (02 t82 B3; decisione K, consiglio: la stima nel mese delle ore, con la frase sotto). {importo} = paga piena delle ore − cassa netta
// 24c.38 (richiesta di 00, testo provvisorio, lo rivede 02): sotto «Lordo stimato» la cassa netta, così il netto più alto del lordo si legge
// 24c.39 (02 t83 §2.1, R1): sotto la stima netta del mese, non sotto «Lordo stimato» (è la cassa dopo il 5,84%)
function rigaCassaKv(M){const x=M&&M.cassa;if(!x||!(x.ore>0))return '';return `<div class="kv"><span>Cassa integrazione dall’INPS (${x.ore===1?'1 ora':nOre(x.ore)+' ore'})</span><b>${eur(x.netto)}</b></div>`;}
function rigaCassa(l,M){const x=M&&M.cassa;if(!x||!(x.ore>0))return '';const uno=x.ore===1;const n=uno?'1 ora':`${nOre(x.ore)} ore`;
  return `<p class="muted sm">Comprende ${n} di cassa integrazione, ${uno?'pagata':'pagate'} ${x.alMax?'dall’INPS fino al massimo del mese':'all’80%'} (<span class="tnum">${eur(x.tolto)}</span> in meno).</p>`+
    '<p class="muted sm">Se la cassa te la paga direttamente l’INPS, i soldi possono arrivare qualche mese dopo.</p>';}
const NOME_STIMA={dom:'Stipendio previsto (senza tasse)',cococo:'Compenso previsto',stag:'Indennità prevista',sport:'Compenso previsto'};
const NOME_CARD={cococo:'collaborazione',stag:'stage',sport:'sport dilettantistico',dom:'lavoro domestico'};
// 24c.35 (02, revisione dei testi §8): frase della stima e pulsante della busta per tipo; gli altri tipi restano come prima
const NOTA_STIMA={stag:'È una stima: l’indennità vera è quella del cedolino.',cococo:'È una stima: il compenso vero è quello del cedolino o della ricevuta.',sport:'È una stima: il compenso vero è quello della ricevuta.'};
const BTN_BUSTA={stag:'Carica il cedolino',cococo:'Carica cedolino o ricevuta',sport:'Carica la ricevuta'};
function righeStima(l,ym,S){if(!S)return '';const A=S.aff;const p=t=>`<p class="muted sm">${t}</p>`;const mese=esc(monthName(ym));const out=[];
  const tp=C.tipoRapportoDi(l);out.push(`<div class="kv"><span>${NOME_STIMA[tp]||'Stipendio previsto'}</span><b>${eur(S.totale)}</b></div>`+rigaCassaKv(S.M)+
    (S.b15>0?`<div class="kv"><span>Maggiorazioni al 15%</span><b>${eur(S.b15)}</b></div><div class="kv"><span>Imposta sostitutiva 15%</span><b>${eur(S.sost15)}</b></div>`:'')); // 24c.50 · A1 (02 T99-12)
  if(tp==='dom')out.push(p('Le tasse di questo lavoro si pagano con la dichiarazione dei redditi: la famiglia non le trattiene.'));
  if(S.sport){const x=S.sport,sg=`${nf(x.soglia,0)} €`;out.push(p(x.dopo<=x.soglia?`Mancano <span class="tnum">${eur(x.soglia-x.dopo)}</span> alla soglia di ${sg} dell’anno.`:`Hai superato i ${sg} dell’anno: da qui la stima toglie anche le tasse.`));}
  // 24c.22 (R-SP-11, 02 §21 e aggiunta t68): mensilità e conguaglio in una frase; nell'ultimo mese del contratto «maturata»
  const cg=S.conguaglio,fine=!!(cg&&cg.fine),mat=fine?' maturata':'';
  const parti=S.mensilita.map(x=>x.tipo==='13'?`la tredicesima${mat} (${eur(x.netto)})`:x.meta?`la quattordicesima${mat}, metà mensilità (${eur(x.netto)})`:`la quattordicesima${mat} (${eur(x.netto)})`);
  if(cg&&cg.stato==='ok'&&cg.valore)parti.push(`il conguaglio di fine anno (${eur(Math.abs(cg.valore))} ${cg.valore>0?'in più':'in meno'})`);
  if(parti.length)out.push(p('Comprende '+(parti.length>1?parti.slice(0,-1).join(', ')+' e '+parti[parti.length-1]:parti[0])+'.'));
  // 24c.26 (D-206, 02 t71 §2.4): TFR «Ogni mese in busta», riga a sé dopo le mensilità, con la quota netta
  if(S.tfr&&S.tfr.netto>0)out.push(p(`Comprende il TFR del mese (${eur(S.tfr.netto)}).`));
  if(cg&&cg.stato==='ok'&&cg.resto>0){const anno=+ym.slice(0,4);
    out.push(`<div class="vcavv" role="note"><b>Il conguaglio è più grande dello stipendio.</b><br>${fine?`${esc((m=>m[0].toUpperCase()+m.slice(1))(monthName(ym).split(' ')[0]))} risulta a 0,00 €. Il resto, ${eur(cg.resto)}, non sta in questo stipendio: il datore di lavoro deve dirti quanto manca, e lo versi tu entro il 15 gennaio ${anno+1}.`
      :`Dicembre risulta a 0,00 €. Il resto, ${eur(cg.resto)}, lo trattengono dalle buste dei mesi dopo, con un piccolo interesse, oppure lo versi tu: dipende da cosa scegli con il datore di lavoro.`}</div>`);}
  if(fine)out.push(p(`Il contratto finisce a ${esc(monthName(ym).split(' ')[0])}: il conguaglio si fa nell’ultima busta, non a dicembre${S.mensilita.some(x=>x.tipo==='13')?', e la tredicesima è la parte maturata fino a quel mese':''}.`));
  if(S.base==='media')out.push(p(`Nessun turno segnato in ${mese}: la stima usa la media dei mesi con turni.`));
  else if(S.base==='contratto'&&l.modo==='turni')out.push(p(`Nessun turno segnato in ${mese}: la stima usa il contratto.`));
  if(A.fonte==='percentuale')out.push(p(`Trattenute ${nf(C.trattScritte(l),1)}% scritte da te nel lavoro.`)); // 24c.26 (D-208)
  else if(A.fonte==='sport'){} // 24c.35: le frasi della riga della soglia bastano
  else{if(A.senzaBuste)out.push(p(tp==='dom'?'Nessuna busta caricata: la stima usa la tabella INPS dei contributi del lavoro domestico. Carica una busta per una cifra più precisa.':'Stima senza buste: contributi e tasse calcolati con le regole generali, senza le addizionali di Regione e Comune. Carica una busta paga per un numero più preciso.'));
    else if(A.buste>=2)out.push(p(`Stima basata su ${A.buste} buste: contributi e tasse come nelle ultime buste.`));
    else if(A.buste===1)out.push(p('Stima basata su 1 busta.'));
    if(A.scartate)out.push(p(A.scartate===1?'1 busta non usata per calcolare le trattenute: è molto diversa dalle altre.':`${A.scartate} buste non usate per calcolare le trattenute: sono molto diverse dalle altre.`));
    if(A.regole!==+ym.slice(0,4))out.push(p(`Tasse stimate con le regole del ${A.regole}.`));
    // 24c.50 · M2 (04 t99 R-M2-1, 02 T99-38): l'app non calcola il 5% sugli aumenti dei rinnovi; senza buste lo dice
    if(A.senzaBuste&&(tp==='dip'||tp==='appr')&&ym.slice(0,4)==='2026')out.push(p('Se il tuo contratto è stato rinnovato dal 2024, una parte degli aumenti del 2026 paga solo il 5%: il netto vero può essere un po’ più alto.'));}
  // 24c.22 (R-SP-11): conguaglio stimato o «non stimabile» (testi di 02 §21; a fine contratto con il contenuto di 04, tornata 68 §1)
  if(cg&&cg.stato==='ok'){
    if(cg.busta&&cg.k<cg.n)out.push(p(`Il conguaglio è calcolato con le tue buste fino a ${esc(monthName(cg.busta).split(' ')[0])} (${cg.k} mesi su ${cg.n}); per i mesi dopo si usa la stima.`));
    if(cg.valore)out.push(p('Il conguaglio è il pareggio delle tasse che il datore di lavoro fa a dicembre o, se il contratto finisce prima, nell’ultima busta: può darti qualcosa in più o toglierti qualcosa. Qui è una stima, fatta con le tasse già trattenute nelle tue buste di quest’anno.'));
    if(cg.valore&&ym.slice(5)==='12')out.push(p('Il conguaglio può arrivare anche con la busta di gennaio o di febbraio.'));} // 24c.50 · A2 (04 t99 R-A2-3, 02 T99-22)
  else if(cg&&cg.stato==='non')out.push(p(fine?`Il conguaglio di fine anno non è nella stima: per calcolarlo serve una busta di uno dei 3 mesi prima di ${esc(monthName(ym).split(' ')[0])}, con le tasse trattenute. Carica la più recente.`
    :'Il conguaglio di fine anno non è nella stima: per calcolarlo serve una busta di settembre, ottobre o novembre con le tasse trattenute. Carica la più recente.'));
  // TFR nell'ultima busta (decisione 1 di 04 t68, consiglio A, provvisoria): non è nella stima
  // 24c.36 (02 TFR fine contratto §1.4, T10): con la stima del TFR nel mese dopo, la frase lo dice; senza stima resta quella di prima
  const al=C.dataOk(l.al)?l.al.slice(0,7):null;if(ym===al&&C.tfrComeDi(l)==='fine'&&!senzaFerieT(tp)){const dopo=C.SP.addYm(al,1);const TF=(stimaLav(l,dopo)||{}).tfrFine;
    out.push(p(TF?`Il TFR di fine contratto è stimato a ${esc(meseRel(dopo,ym))}. Se è già in questa busta, quando la carichi vale la busta.`:'Nell’ultima busta può esserci anche il TFR: non è nella stima.'));} // con «Ogni mese» e «Al fondo pensione» no (D-206)
  return out.join('');}
// 24c.36 (02 TFR fine contratto §1-§3, D-227 n. 13-15): mese dopo «Al» con il TFR stimato. Una riga con «stima», la frase grigia e il
// dettaglio chiuso a ogni apertura. Nessun dato salvato (03 T1); testi fissi e numeri con eur(), date e nomi con esc() (T4)
const meseRel=(x,rif)=>x.slice(0,4)===String(rif).slice(0,4)?MESI[+x.slice(5,7)-1]:monthName(x);
const dataIt=iso=>`${iso.slice(8,10)}/${iso.slice(5,7)}/${iso.slice(0,4)}`;
function cardTfr(l,ym,T,busta){const kv=(a,b)=>`<div class="kv"><span>${a}</span><b>${b}</b></div>`;const tp=C.tipoRapportoDi(l);
  const bL=busta?bn(busta.lordo):null,bN=busta?bn(busta.netto):null;
  const frase=T.bustaSenza?`La busta di ${esc(meseRel(T.bustaSenza,ym))} non contiene il TFR di fine contratto: resta la stima.`
    :T.dom?'Le tasse su questa somma le chiede dopo l’Agenzia delle Entrate. Quando carichi la busta che la contiene, vale la busta.'
    :`È la liquidazione del contratto finito a ${esc(meseRel(T.al,ym))}. Quando carichi la busta che la contiene, vale la busta.`;
  const par=T.partenza?`<p class="muted sm">${T.partenza.k===0?`Usa il TFR della tua busta di ${esc(monthName(T.partenza.mese))}.`
    :`Parte dal TFR della tua busta di ${esc(monthName(T.partenza.mese))} (${eur(T.partenza.tot)}) e aggiunge ${T.partenza.k===1?'1 mese stimato':T.partenza.k+' mesi stimati'}.`}</p>`:'';
  // 24c.50 · M5 (D-259, 04 t99 §6, testi di 02 T99-34, T99-36, T99-37, R-M5-6): righe della rivalutazione di ogni anno; nel lavoro
  // domestico senza l'imposta del 17% (la famiglia non la trattiene)
  const RV=T.riv||{righe:[]};const riv=RV.righe.map(x=>kv(`Rivalutazione ${x.y}`,'+ '+eur(x.r))+(T.dom?'':kv('Imposta sulla rivalutazione (17%)','− '+eur(x.t)))).join('');
  const det=`<details class="extra" data-tfrdet="${esc(l.id)}"><summary>Vedi come è calcolato</summary>
      ${kv('Contratto',`dal ${esc(dataIt(T.dal))} al ${esc(dataIt(T.alG))} · ${T.mesi===1?'1 mese':T.mesi+' mesi'}`)}
      ${T.dom?(riv?kv('TFR maturato',eur(T.lordo)):'')+par+riv+kv('TFR che ricevi, stima',eur(T.totale))
        :kv('TFR maturato, prima delle tasse',eur(T.lordo))+par+kv('Tasse sul TFR','− '+eur(T.imposta))+riv+kv('TFR che ricevi, stima',eur(T.netto))}
      ${T.dom?'':'<p class="muted sm">Le tasse sul TFR sono separate dallo stipendio: non cambiano il conguaglio né le altre trattenute.</p>'}
      <p class="muted sm">Ogni anno il TFR cresce dell’1,5% più tre quarti dell’inflazione. Con il contratto di meno di un anno non cresce.</p>
      ${RV.stima?'<p class="muted sm">La rivalutazione degli ultimi mesi è una stima: il valore vero lo pubblica l’ISTAT ogni mese.</p>':''}
      ${T.dom?'':'<p class="muted sm">Dopo qualche anno l’Agenzia delle Entrate ricalcola la tassa sul TFR: può chiederti una piccola differenza o rimborsarla.</p>'}</details>`;
  return `<div class="card lavcard" data-lavcard="${esc(l.id)}" style="--c:${colOk(l.colore)}"><h3><i></i><span>${esc(l.nome)} <small class="muted">${NOME_CARD[tp]||'lavoro dipendente'}</small></span></h3>
    ${busta?`<div class="kv"><span>Busta paga</span><b>${bN!=null?'netto '+eur(bN):''}${bL!=null?' · lordo '+eur(bL):''}</b></div>`:''}
    <div class="kv big" data-tfrfine><span>TFR di fine contratto <span class="stima">stima</span></span><b>${eur(T.totale)}</b></div>
    <p class="muted sm">${frase}</p>${det}
    ${(window.Entrate?Entrate.rigaStato(`lav|${l.id}|${ym}`):'')}
    <div class="acts"><button class="btn sm" data-bpnew="${esc(l.id)}" data-bpmese="${esc(ym)}">${busta?'Sostituisci busta':BTN_BUSTA[tp]||'Carica busta paga'}</button><button class="btn ghost sm" data-bparch="${esc(l.id)}">Archivio buste</button>${btnRileggi(l)}</div></div>`;}
function cardMese(l,ym,inM){
  const {M,S,busta,saldi}=datiMese(l,ym);if(S&&S.tfrFine)return cardTfr(l,ym,S.tfrFine,busta);const T=M.T;const kv=(a,b)=>`<div class="kv"><span>${a}</span><b>${b}</b></div>`;
  const ore=[`${nOre(T.lav)} ore lavorate`,T.stra?`${nOre(T.stra)} di straordinario`:'',T.nott?`${nOre(T.nott)} notturne`:'',T.fest?`${nOre(T.fest)} festive`:'',T.dom?`${nOre(T.dom)} di domenica`:'',T.festePag?`${nOre(T.festePag)} di feste pagate`:''].filter(Boolean);
  const ass=[T.ferie?`${T.ferie} ${T.ferie===1?'giorno':'giorni'} di ferie`:'',T.perm?`${nOre(T.perm)} ore di permesso`:'',T.mal?`${nOre(T.mal)} ore di malattia`:'',T.chiuso?`${T.chiuso} ${T.chiuso===1?'giorno':'giorni'} di lavoro chiuso`:'',T.nonretr?`${nOre(T.nonretr)} ore non pagate`:'',T.banca?`${oreBo(T.banca)} dalla banca ore`:''].filter(Boolean);
  const mg=(k,lab)=>M.magg[k]==null&&T[k==='stra'?'stra':k]?`<p class="muted sm">${lab}: maggiorazione non impostata, contata come ora normale.</p>`:'';
  const E=M.E;const voce=(t,v)=>v?kv(t,eur(v)):'';
  // 24c.6 (R-D7, FS33): la riga dei saldi passa sempre da esc()
  const sal=[saldi.ferie?`Ferie: ${nOre(saldi.ferie.saldo)} ${saldi.ferie.unita}`:'',saldi.rol?`Permessi: ${nOre(saldi.rol.saldo)} ${saldi.rol.unita}`:'',saldi.exfest?`Ex festività: ${nOre(saldi.exfest.saldo)} ${saldi.exfest.unita}`:'',salBo(M)].filter(Boolean).map(esc);
  const bL=busta?bn(busta.lordo):null,bN=busta?bn(busta.netto):null;
  const diff=busta&&M.lordo!=null&&bL!=null?r2(bL-M.lordo):null;
  return `<div class="card lavcard" data-lavcard="${esc(l.id)}" style="--c:${colOk(l.colore)}"><h3><i></i><span>${esc(l.nome)} <small class="muted">${NOME_CARD[C.tipoRapportoDi(l)]||'lavoro dipendente'}</small></span></h3>${inM&&inM!==ym?`<p class="sm mpaga" data-mesepaga>Stipendio di ${MESI[+ym.slice(5)-1]} · entra a ${MESI[+inM.slice(5)-1]}</p>`:''}
    ${kv('Giorni lavorati',T.giorniLav)}${kv('Ore',ore.join(' · ')||'0')}${ass.length?kv('Assenze',ass.join(' · ')):''}
    ${M.lordo!=null?`${voce('Paga base',E.base)}${voce('Straordinari',E.stra)}${voce('Notturno',E.nott)}${voce('Festivi',E.fest)}${voce('Domeniche',E.dom)}${voce('Banca ore pagata',E.banca)}
      <div class="kv big"><span>Lordo stimato</span><b>${eur(S&&(S.base==='media'||S.base==='contratto')?S.lordo:M.lordo)}</b></div>${busta?'':righeStima(l,ym,S)+rigaMalInps(l,M)+righeEnte(l,M)+rigaCassa(l,M)+righeBoMese(M)}
      ${mg('stra','Straordinario')}${mg('nott','Notturno')}${mg('fest','Festivi')}${mg('dom','Domeniche')}`
    :'<p class="muted sm">Imposta la paga nel lavoro (Impostazioni) per vedere la stima dello stipendio.</p>'}
    ${busta?`<div class="kv"><span>Busta paga</span><b>${bN!=null?'netto '+eur(bN):''}${bL!=null?' · lordo '+eur(bL):''}</b></div>${C.SP.bustaConTfr(busta)?'<p class="muted sm">Il TFR di fine contratto è in questa busta.</p>':''}${diff!=null&&Math.abs(diff)>=1?`<p class="sm ${diff<0?'warn':'muted'}">${diff<0?'In busta ci sono '+eur(-diff)+' in meno della stima: controlla straordinari e ore.':'In busta ci sono '+eur(diff)+' in più della stima.'+(ym.slice(5)==='12'?' Questa cifra può comprendere la tredicesima: la stima non la conta.':'')}</p>`:''}`:''}
    ${sal.length?`<p class="muted sm">Saldi: ${sal.join(' · ')}</p>`:''}${avvisoSaldi(saldi)}${righeBoSaldo(l,ym,M)}
    <p class="muted sm">${NOTA_STIMA[C.tipoRapportoDi(l)]||'È una stima: lo stipendio vero è quello della busta.'}</p>
    ${(window.Entrate?Entrate.rigaStato(`lav|${l.id}|${ym}`):'')}
    <div class="acts"><button class="btn sm" data-bpnew="${esc(l.id)}" data-bpmese="${esc(ym)}">${busta?'Sostituisci busta':BTN_BUSTA[C.tipoRapportoDi(l)]||'Carica busta paga'}</button><button class="btn ghost sm" data-bparch="${esc(l.id)}">Archivio buste</button>${btnRileggi(l)}${l.modo==='turni'?`<button class="btn ghost sm" data-ftopen="${esc(l.id)}">📷 Turni da foto</button>`:''}</div></div>`;
}
// 24c.27 (D-213): il pulsante c'è solo se almeno una busta del lavoro ha il file su Drive
const btnRileggi=l=>conFileDrive(l.id).length?`<button class="btn ghost sm rilbtn" data-bpril="${esc(l.id)}">🔄 Rileggi le buste</button>`:'';
// 24c.50 · A2 (04 t99 R-A2-2/3, 02 T99-20 e T99-21): nell'anno del lavoro, quando la busta di dicembre passa all'anno dopo il reddito
// contato per le tasse; senza risposta alla domanda di dicembre (e senza data di «È entrato») la frase grigia
function righeDic(l,y){let x=null;try{x=(window.redditiLavori730(+y).lavori||[]).find(v=>v.id===l.id);}catch(e){}if(!x)return '';
  if(x.dicDopo)return `<p class="muted sm">Reddito del ${y} contato per le tasse: ${eur(x.R)}. La busta di dicembre, pagata nel ${+y+1}, conta nel ${+y+1}.</p>`;
  if(x.dicSenza)return `<p class="muted sm">${T99_20}</p>`;return '';}
const T99_20='Se lo stipendio di dicembre arriva dopo il 12 gennaio, conta nelle tasse dell’anno dopo. Rispondi nel lavoro alla domanda «Lo stipendio di dicembre di solito arriva entro il 12 gennaio?».';
window.T99_20=T99_20;
function cardAnno(l,y){
  const righe=[];let tl=0,to=0,tb=0;const B=busteDi(l.id);
  for(let m=1;m<=12;m++){const ym=`${y}-${pad(m)}`;const M=C.calcolaMese(l,turniDi(l.id),ym);const b=B[`${l.id}|${ym}`];if(!M.T.lav&&!M.T.pagate&&!b)continue;
    const bN=b?bn(b.netto):null;tl+=M.lordo||0;to+=M.T.lav;tb+=bN!=null?bN:0;
    righe.push(`<div class="kv"><span>${MESI[m-1][0].toUpperCase()+MESI[m-1].slice(1)}</span><b>${nOre(M.T.lav)} ore${M.lordo!=null?' · '+eur(M.lordo):''}${bN!=null?' · busta '+eur(bN):''}</b></div>`+(ym<=today().slice(0,7)?(window.Entrate?Entrate.rigaStato(`lav|${l.id}|${ym}`):''):''));}
  return `<div class="card lavcard" style="--c:${colOk(l.colore)}"><h3><i></i>${esc(l.nome)} · ${y}</h3>${righe.join('')||'<p class="muted">Niente in questo anno.</p>'}
    <div class="kv big"><span>Totale</span><b>${nOre(r2(to))} ore${tl?' · lordo stimato '+eur(r2(tl)):''}</b></div>${righeDic(l,y)}${tb?`<div class="kv"><span>Netto dalle buste</span><b>${eur(r2(tb))}</b></div>`:''}
    <div class="acts"><button class="btn ghost sm" data-bparch="${esc(l.id)}">Archivio buste</button>${btnRileggi(l)}</div></div>`;
}
// netto del mese di un lavoro: dalla busta se c'è, altrimenti la stima (netto, o lordo se manca il netto)
function nettoMese(l,ym){const {M,S,netto,busta}=datiMese(l,ym);const bN=busta?bn(busta.netto):null;if(bN!=null)return S&&S.tfrFine?{v:r2(bN+S.totale),fonte:'stima'}:{v:bN,fonte:'busta'};if(netto!=null)return {v:netto,fonte:'stima'};if(M.lordo)return {v:M.lordo,fonte:'lordo'};return {v:0,fonte:null};}
function totaleLavoro(periodo){const L=lavori();let v=0,stima=false;
  for(const l of L){const mesi=periodo.length===4?Array.from({length:12},(_,i)=>`${periodo}-${pad(i+1)}`):[window.Entrate?Entrate.meseLavoroIn(l,periodo):periodo]; // 24c.46
    for(const ym of mesi){const n=nettoMese(l,ym);v+=n.v;if(n.fonte&&n.fonte!=='busta')stima=true;}}return {v:r2(v),stima};}
window.totaleLavoro=totaleLavoro;
const _renderRie15=renderRiepilogo;
renderRiepilogo=function(){_renderRie15();const L=lavori();let box=$('rieLav');
  // 24b.1 (D-098): il contenitore è nella pagina "Lavoro dipendente"
  $('lavVuoto').hidden=!!L.length; // 24c.62 (M8)
  if(!L.length){box.innerHTML='';return;}
  const anno=rieMode==='anno',y=cur.slice(0,4);
  // 24c.1 (02, tornata 30 §2): riquadro arancio per ogni lavoro a turni con assenze contate 0 ore nel mese (punto 8 di R-TURNI-1)
  const avvisi=anno?'':L.filter(l=>l.modo==='turni').map(l=>{const n=C.calcolaMese(l,turniDi(l.id),cur).T.senzaOre;if(!n)return '';
    return `<div class="vcavv avvore" role="note" data-avvore="${esc(l.id)}"><b>⚠ ${n===1?'1 giorno di assenza contato 0 ore':n+' giorni di assenza contati 0 ore'}</b><p class="sm">Nel lavoro «${esc(l.nome||'Lavoro')}» manca quante ore vale una giornata. Finché manca, ferie, malattia e altre assenze senza ore non entrano nella stima né nei saldi.</p><button type="button" class="btn ghost sm" data-oregiorno="${esc(l.id)}" aria-label="Scrivi le ore di una giornata per il lavoro ${esc(l.nome||'Lavoro')}">Scrivi le ore di una giornata</button></div>`;}).join('');
  box.innerHTML=avvisi+L.map(l=>{
    // 24c.46 (D-253): nel mese cur la scheda è quella dello stipendio che entra in cur (di base il mese prima). Il TFR di fine contratto
    // resta nel suo mese: se cade in cur si aggiunge la sua scheda; nel mese dopo non si ripete
    const m=anno||!window.Entrate?cur:Entrate.meseLavoroIn(l,cur);const tfrIn=x=>!!(datiMese(l,x).S||{}).tfrFine;
    let h=anno?cardAnno(l,y):(m!==cur&&tfrIn(m)?'':cardMese(l,m,cur));if(!anno&&m!==cur&&tfrIn(cur))h+=cardMese(l,cur,cur);
    if(!h)h=cardMese(l,cur,cur);const n=anno?null:nettoMese(l,m);
    return h.replace('<div class="card lavcard"',`<div class="card lavcard" data-fid="lav-${esc(l.id)}" data-sum="${n&&n.v?eur(n.v):''}"`);}).join('');
  foldify(box,'lav');
  // totali generali: progetti + lavoro dipendente
  const T=totaleLavoro(anno?y:cur);if(!T.v)return;
  const hero=$('rieTot').querySelector('.hero');if(!hero)return;const prima=hero.firstElementChild?.querySelector('b');
  if(prima){const base=+(prima.textContent.replace(/[^\d,-]/g,'').replace(',','.'))||0;prima.textContent=eur(r2(base+T.v));}
  hero.insertAdjacentHTML('beforeend',`<div><small>Lavoro dipendente${T.stima?' (stima)':''}</small><b>${eur(T.v)}</b></div>`);};

// ================= buste paga =================
// file in attesa di caricamento su Drive (restano sul telefono finché non vanno su Drive)
const fdb=()=>new Promise((ok,ko)=>{const r=indexedDB.open('soldirini-file',1);r.onupgradeneeded=()=>r.result.createObjectStore('f');r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error);});
async function fset(k,v){const d=await fdb();return new Promise(ok=>{const t=d.transaction('f','readwrite');if(v===undefined)t.objectStore('f').delete(k);else t.objectStore('f').put(v,k);t.oncomplete=ok;t.onerror=ok;});}
async function fget(k){const d=await fdb();return new Promise(ok=>{const t=d.transaction('f').objectStore('f').get(k);t.onsuccess=()=>ok(t.result);t.onerror=()=>ok(undefined);});}
window.soldiriniFile={fset,fget};
// cartelle: Soldirini / <lavoro> / Buste paga / <anno>
async function cartellaBuste(l,anno){
  const x=LAV()[l.id];const dr=x.drive=x.drive||{};
  if(!(dr.cartella?.id&&await exists(dr.cartella.id))){const root=D().root?.id;if(!root)throw new ErrApp('Manca la cartella Soldirini su Drive.');const f=await createFolder(x.nome,root,{soldirini:'lavoro',lid:x.id});dr.cartella={id:f.id,link:f.webViewLink};dr.buste=null;dr.anni={};}
  if(!(dr.buste?.id&&await exists(dr.buste.id))){const f=await createFolder('Buste paga',dr.cartella.id,{soldirini:'buste'});dr.buste={id:f.id,link:f.webViewLink};dr.anni={};}
  dr.anni=dr.anni||{};if(!(dr.anni[anno]&&await exists(dr.anni[anno]))){const f=await createFolder(String(anno),dr.buste.id,{soldirini:'buste-anno'});dr.anni[anno]=f.id;}
  x.updatedAt=Date.now();return dr.anni[anno];
}
async function caricaSuDrive(key){
  const b=BUS()[key];const f=await fget(key);if(!b||!f)return false;const l=lav(b.lid);if(!l)return false;
  const anno=b.mese.slice(0,4);const parent=await cartellaBuste(l,anno);
  const est=(f.nome.match(/\.([a-z0-9]{2,4})$/i)||[,'pdf'])[1].toLowerCase();const name=`Busta paga ${MESI[+b.mese.slice(5)-1]} ${anno}.${est}`;
  let r;if(b.file?.id&&await exists(b.file.id))r=await uploadUpdate(b.file.id,{name},f.blob,f.tipo||'application/pdf');
  else r=await uploadNew({name,parents:[parent]},f.blob,f.tipo||'application/pdf');
  b.file={id:r.id,link:r.webViewLink,name};b.daCaricare=false;b.updatedAt=Date.now();await fset(key,undefined);changed();return true;
}
async function caricaContratto(lid){
  const x=LAV()[lid];const f=await fget('contr|'+lid);if(!x||!f)return false;const dr=x.drive=x.drive||{};
  await cartellaBuste(x,new Date().getFullYear()); // crea la cartella del lavoro se manca
  if(!(dr.contratto?.id&&await exists(dr.contratto.id))){const c=await createFolder('Contratto',dr.cartella.id,{soldirini:'contratto'});dr.contratto={id:c.id,link:c.webViewLink};}
  const r=await uploadNew({name:f.nome,parents:[dr.contratto.id]},f.blob,f.tipo||'application/pdf');
  x.contrattoFile={nome:f.nome,file:{id:r.id,link:r.webViewLink},daCaricare:false};x.updatedAt=Date.now();await fset('contr|'+lid,undefined);changed();return true;
}
async function caricaPendenti(silenzioso){
  for(const l of lavori())if(l.contrattoFile?.daCaricare&&DB.meta.account&&navigator.onLine){try{await caricaContratto(l.id);}catch(e){console.warn(e);}}
  const keys=Object.keys(BUS()).filter(k=>BUS()[k]&&BUS()[k].daCaricare&&!BUS()[k].deleted&&meseBustaOk(BUS()[k]));if(!keys.length){if(!silenzioso)toast('Tutte le buste sono già su Drive.');return 0;}
  if(!DB.meta.account||!navigator.onLine){if(!silenzioso)toast('Serve la connessione e l’accesso con Google.','err');return 0;}
  let n=0;if(!silenzioso)busy(true,'Salvo le buste su Drive…');
  try{for(const k of keys){try{if(await caricaSuDrive(k))n++;}catch(e){if(!silenzioso)throw e;console.warn(e);}}}
  catch(e){toast(errMsg(e),'err');}finally{if(!silenzioso)busy(false);}
  if(n&&!silenzioso)toast(n===1?'1 busta salvata su Drive.':`${n} buste salvate su Drive.`);if(n)render();return n;
}
const _processQueue15=processQueue;
processQueue=async function(){const r=await _processQueue15();await codaPasso('buste',()=>caricaPendenti(true));return r;};

let bp=null;
function apriBusta(lid,mese,esistente,chiave){
  bp={lid,file:null,key:esistente?chiave||`${lid}|${mese}`:null};$('bpRis').hidden=true;
  $('bpTit').textContent='Busta paga · '+lav(lid).nome;$('bpStep1').hidden=!!esistente;$('bpStep2').hidden=!esistente;$('bpProg').hidden=true;$('bpErr').hidden=true;
  const b=esistente?BUS()[bp.key]:{};
  $('bpMese').value=mese||cur;document.querySelectorAll('#bpModal .manca').forEach(e=>e.classList.remove('manca'));for(const k of ['lordo','trattenute','netto','ferie','rol','exfest'])$('bp-'+k).value=b?.[k]??'';
  bp.toccati=new Set();bp.ambigui={};
  $('bpUF').value=b?.unitaFerie||lav(lid).ferie.unita;$('bpUP').value=b?.unitaPerm||lav(lid).perm.unita;
  for(const k of PEN_B)$('bp-'+k).value=b?.[k]??'';bp.dc=[...(b?.daControllare||[])];
  // 24c.6 (P2): un numero salvato che non si capisce ("1.680": 1.680 € o 1,68 €?) non si indovina: campo vuoto con il bordo rosso.
  // Se resta vuoto, salvando il valore di prima non si tocca (R-D6: Drive cambia solo con quello che l'utente scrive).
  for(const k of NUM_B){const v=$('bp-'+k).value;if(v!==''&&capisciNumero(v,true).stato!=='ok'){bp.ambigui[k]=v;$('bp-'+k).value='';}}
  bp.nonLetti=Array.isArray(b?.nonLetti)?b.nonLetti.filter(k=>ALT_K.includes(k)):[];bp.m14=!!b?.m14;bp.tfrFine=!!b?.tfrFine;altriBusta(b||{});
  $('bpPenNota').hidden=!(esistente&&PEN_B.every(k=>(b?.[k]??'')===''));penBusta();numeriBusta();
  $('bpNote').textContent=esistente?'':'';apri('bpModal');
}
async function leggiBusta(file){
  bp.file=file;$('bpStep1').hidden=true;$('bpProg').hidden=false;$('bpErr').hidden=true;
  const prog=(p,t)=>{$('bpBar').style.width=Math.round(p*100)+'%';if(t)$('bpFase').textContent=t;};
  let r={};try{const pezzi=await Buste.testoBusta(file,prog);prog(.95,'Cerco le voci…');r=Buste.analizzaBusta(pezzi,opzLettura(bp.lid));}
  catch(e){console.warn('Soldirini:',e);$('bpErr').textContent='Non sono riuscito a leggerla: scrivi tu i valori, la archivio lo stesso.';$('bpErr').hidden=false;}
  $('bpProg').hidden=true;$('bpStep2').hidden=false;
  // 24.2 (D-081): mese non sicuro → campo vuoto con il bordo rosso (meglio vuoto che sbagliato); si salva solo dopo averlo scelto
  $('bpMese').value=r.mese||'';$('bpMese').classList.toggle('manca',!r.mese);
  const metti=(k,v)=>{const el=$('bp-'+k);el.value=v==null?'':v;el.classList.toggle('manca',v==null);};
  metti('lordo',r.lordo);metti('trattenute',r.trattenute);metti('netto',r.netto);metti('ferie',r.ferie);metti('rol',r.rol);metti('exfest',r.exfest);
  if(r.unita)$('bpUF').value=r.unita;if(r.unitaPermessi)$('bpUP').value=r.unitaPermessi;
  for(const k of PEN_B){$('bp-'+k).value=r[k]==null?'':r[k];$('bp-'+k).classList.toggle('manca',!!(r.dubbi&&r.dubbi.includes(k)));} // 24b.1 (D-095): valore scartato → vuoto con il bordo rosso
  bp.dc=PEN_B.filter(k=>r[k]!=null);$('bpPenNota').hidden=true;penBusta();
  bp.toccati=new Set();bp.ambigui={};numeriBusta();
  // 24c.22 (D-196): altri dati letti; TFR del mese = differenza con la busta del mese prima dello stesso lavoro (scelta di 01)
  bp.nonLetti=(r.nonLetti||[]).filter(k=>ALT_K.includes(k));bp.m14=!!r.m14;bp.tfrFine=!!r.tfrFine;const ra=Object.assign({},r,{tfrMese:tfrLetto(r)});altriBusta(ra);
  bp.letti=letteVoci(r);
  $('bpNote').innerHTML=`<b>${bp.letti.ok.length?'Busta letta':'Non ho trovato le voci'}</b><br>${bp.letti.html}<br>${bp.letti.manca.length?'Quelle mancanti (bordo rosso) scrivile tu o lasciale vuote.':'Controlla e salva.'}`;
}
async function salvaBusta(){
  const mese=$('bpMese').value;if(!/^\d{4}-\d{2}$/.test(mese)){toast('Indica il mese della busta.','err');return;}
  // 24c.6 (P2): si salvano solo numeri capiti, nel formato di sempre (punto per i decimali, niente punti delle migliaia)
  const errati=NUM_B.filter(k=>['no','ambiguo'].includes(capisciScritto(k,$('bp-'+k).value).stato));
  if(errati.length){NUM_B.forEach(k=>bp.toccati.add(k));numeriBusta();toast('Controlla i numeri con il bordo rosso.','err');$('bp-'+errati[0]).focus();return;}
  const key=`${bp.lid}|${mese}`;const vecchia=BUS()[key];
  if(bp.key&&bp.key!==key){const o=BUS()[bp.key];if(o){o.deleted=true;o.updatedAt=Date.now();}}
  const prima=bp.key?BUS()[bp.key]||{}:{};
  const val=k=>{const c=capisciScritto(k,$('bp-'+k).value);if(c.stato==='ok')return String(c.n);return bp.ambigui?.[k]!=null&&bp.key===key?String(prima[k]??''):'';};
  const b=Object.assign({},vecchia&&!vecchia.deleted?vecchia:{},bp.key?BUS()[bp.key]:{},{lid:bp.lid,mese,deleted:false,updatedAt:Date.now()});
  for(const k of ['lordo','trattenute','netto','ferie','rol','exfest'])b[k]=val(k);b.unitaFerie=$('bpUF').value;b.unitaPerm=$('bpUP').value;
  // v22: campi per la pensione; salvando dalla finestra l'utente li ha visti, quindi tolgo "da controllare"
  for(const k of PEN_B)b[k]=val(k);delete b.daControllare;
  // 24c.22 (D-196): altri dati, tutti facoltativi: un numero che non si capisce non blocca il salvataggio e non si salva (resta ⚠)
  const nl=[];for(const k of ALT_K){const v=$('bp-'+k).value.trim();const c=capisciScritto(k,v);b[k]=c.stato==='ok'?String(c.n):'';if(!b[k]&&(bp.nonLetti.includes(k)||(v!==''&&c.stato!=='ok')))nl.push(k);}
  if(nl.length)b.nonLetti=nl;else delete b.nonLetti;if(bp.m14)b.m14=1;else delete b.m14;if(bp.tfrFine)b.tfrFine=1;else delete b.tfrFine; // 24c.36: solo il sì (D-227 n. 15)
  if(bp.file){await fset(key,{nome:bp.file.name,tipo:bp.file.type||'application/pdf',blob:bp.file});b.daCaricare=true;b.nomeFile=bp.file.name;}
  if(bp.letti)b.lettura={auto:bp.letti.ok,manca:bp.letti.manca.filter(k=>!b[k==='mese'?'mese':k])};else if(!bp.key)b.lettura={manuale:true};
  BUS()[key]=b;changed();chiudi('bpModal');render();
  if(b.daCaricare&&DB.meta.account&&navigator.onLine){busy(true,'Salvo la busta su Drive…');try{await caricaSuDrive(key);toast('Busta salvata e archiviata su Drive.');}catch(e){toast('Busta salvata nell’app. Su Drive la carico appena possibile ('+errMsg(e)+').','err');}finally{busy(false);render();}}
  else toast(b.daCaricare?'Busta salvata. La carico su Drive appena ti colleghi.':'Busta salvata.');
  if(!$('bpArch').hidden)renderArchivio();
}
let archLid=null;
function apriArchivio(lid){archLid=lid;renderArchivio();apri('bpArch');}
function renderArchivio(){
  const l=lav(archLid);const B=Object.values(busteDi(archLid)).sort((a,b)=>b.mese.localeCompare(a.mese));const SM=busteSenzaMese(archLid);
  $('baTit').textContent='Buste paga · '+l.nome;
  const anni=[...new Set(B.map(b=>b.mese.slice(0,4)))];const pend=B.filter(b=>b.daCaricare).length;
  $('baBody').innerHTML=`<div class="acts"><button class="btn sm" data-bpnew="${esc(l.id)}">+ Carica busta paga</button><button class="btn ghost sm" id="baTutte">Salva tutto su Drive${pend?` (${pend})`:''}</button>${btnRileggi(l)}${l.drive?.buste?.link?`<a class="btn ghost sm" href="${esc(l.drive.buste.link)}" target="_blank" rel="noopener">Cartella su Drive ↗</a>`:''}</div>`+
    (SM.length?`<h3 class="bay warn">Da controllare</h3>`+SM.map(([k,b])=>`<div class="bai"><span class="tx"><b>Busta senza mese</b><small class="warn">⚠ Controlla: manca il mese, per ora non conta. Apri la busta e scegli il mese.</small></span><button class="btn ghost sm" data-bpkey="${esc(k)}">Modifica</button></div>`).join(''):'')+
    (anni.map(y=>`<h3 class="bay">${y}</h3>`+rigaContributi(B,y)+B.filter(b=>b.mese.startsWith(y)).map(b=>`<div class="bai"><span class="tx"><b>${(m=>m[0].toUpperCase()+m.slice(1))(MESI[+b.mese.slice(5)-1])}</b><small>${bn(b.netto)!=null?'netto '+eur(bn(b.netto)):''}${bn(b.lordo)!=null?' · lordo '+eur(bn(b.lordo)):''}${b.daCaricare?' · ⏳ da caricare su Drive':b.file?' · su Drive':' · senza file'}</small>${statoLettura(b)}${b.daControllare?.length?' <small class="dc">da controllare</small>':''}</span>
      ${b.file?.link?`<a class="btn ghost sm" href="${esc(b.file.link)}" target="_blank" rel="noopener">Apri</a>`:''}<button class="btn ghost sm" data-bped="${esc(b.lid+'|'+b.mese)}">Modifica</button></div>`).join('')).join('')||'<p class="muted" style="margin-top:12px">Ancora nessuna busta paga.</p>');
}
// 24c.42 · D-188 n. 16 (domanda 48 A): su Drive resta solo il segno (lavoro, mese, ora), come in «Elimina i dati di un mese»
async function eliminaBusta(){const b=BUS()[bp.key];if(!b)return;const r=await confermaTogliPdf(`Togliere la busta di ${monthName(b.mese)} dall’app?`,b.file);if(!r.ok)return;
  BUS()[bp.key]={lid:b.lid,mese:b.mese,deleted:true,updatedAt:Date.now()};await fset(bp.key,undefined);changed();chiudi('bpModal');render();if(!$('bpArch').hidden)renderArchivio();
  if(r.cestino)await pdfNelCestino(b.file);}

// ---------- v17: cosa è stato letto, più buste insieme ----------
const VOCI_B=[['mese','mese'],['lordo','lordo'],['trattenute','trattenute'],['netto','netto'],['ferie','ferie'],['rol','permessi'],['exfest','ex festività'],['imponibilePrev','imponibile previdenziale'],['contribLav','contributi']];
function letteVoci(r){const ok=VOCI_B.filter(([k])=>r[k]!=null).map(([k])=>k),manca=VOCI_B.filter(([k])=>r[k]==null&&['mese','lordo','netto'].includes(k)).map(([k])=>k);
  return {ok,manca,html:VOCI_B.filter(([k])=>r[k]!=null||['mese','lordo','netto'].includes(k)).map(([k,t])=>r[k]!=null?`✓ ${t}`:`✗ ${t}`).join(' · ')};}
function statoLettura(b){const L=b.lettura;if(!L)return '';if(L.manuale)return '<small class="bdg">✍️ scritta a mano</small>';
  return L.manca&&L.manca.length?`<small class="bdg warn">⚠ letta in parte: manca ${L.manca.join(', ')}</small>`:'<small class="bdg ok">✓ letta</small>';}
// ---------- 24c.22 (D-196): «Altri dati» della busta (02 §23, mockup t68 A1-A7; elenco chiuso di 03, D1) ----------
// [chiave, etichetta, nome nel ⚠, genere: m/f/p]. In vista c'è solo «IRPEF del mese»; le altre in 4 righe chiuse.
const ALT_SEZ=[['Tasse e detrazioni',[['p1','Reddito su cui paghi le tasse, da gennaio €','Reddito su cui paghi le tasse','m'],['p4','IRPEF pagata, da gennaio €','IRPEF pagata','f'],
    ['detrLav','Detrazione per lavoro dipendente, del mese €','Detrazione per lavoro dipendente','f'],['pfMese','Detrazioni per i familiari, totale del mese €','Detrazioni per i familiari','p','Solo il totale: Soldirini non salva né legge i nomi dei familiari.'],
    ['p6','Taglio del cuneo fiscale, da gennaio €','Taglio del cuneo fiscale','m','È la somma che il datore di lavoro non ti tassa (reddito fino a 20.000 €).'],['p7','Trattamento integrativo, da gennaio €','Trattamento integrativo','m'],
    // 24c.50 (04 t99 R-A1-6; 02 T99-9, T99-10): imposta sostitutiva del mese (15% notti e festivi, 5% rinnovi, 1% premi) e la sua percentuale
    ['sost','Imposta sostitutiva, del mese €','Imposta sostitutiva','f','È la tassa ridotta su maggiorazioni, aumenti del contratto o premi: sostituisce l’IRPEF su quelle somme.'],['sostPct','Imposta sostitutiva, percentuale (1, 5 o 15)','Percentuale dell’imposta sostitutiva','f']]],
  ['Addizionali',[['regDov','Regionale dovuta nell\'anno €','Regionale dovuta','f'],['regTratt','Regionale già trattenuta €','Regionale già trattenuta','f'],['regRata','Regionale, rata del mese €','Rata regionale','f'],
    ['comDov','Comunale dovuta nell\'anno €','Comunale dovuta','f'],['comTratt','Comunale già trattenuta €','Comunale già trattenuta','f'],['comRata','Comunale, rata del mese €','Rata comunale','f'],['comAcc','Acconto comunale €','Acconto comunale','m']]],
  ['Voci del mese',[['giornate','Giornate pagate','Giornate pagate','p'],['pagaGiorno','Paga per giornata €','Paga per giornata','f'],['straOre','Straordinari, ore','Ore di straordinario','p'],['straImp','Straordinari, importo €','Importo degli straordinari','m'],
    ['nottiOre','Notti, ore','Ore di notte','p'],['festOre','Festivi, ore','Ore festive','p']]],
  ['TFR e fondo pensione',[['tfrMese','TFR del mese €','TFR del mese','m'],['tfrTot','TFR in tutto €','TFR in tutto','m'],['fondoMese','Quota al fondo pensione, del mese €','Quota al fondo pensione','f','Il TFR è la liquidazione che si accumula ogni mese.']]]];
const ALT_K=['irpefMese',...ALT_SEZ.flatMap(([,c])=>c.map(x=>x[0]))];
const ALT_NOME=Object.fromEntries([['irpefMese','IRPEF del mese','f'],...ALT_SEZ.flatMap(([,c])=>c)].map(x=>[x[0],[x[2],x[3]]]));
const avvisoAlt=k=>{const [n,g]=ALT_NOME[k];return `⚠ ${n} non ${g==='p'?'lette':g==='f'?'letta':'letto'}. ${g==='p'?'Scrivile':g==='f'?'Scrivila':'Scrivilo'} tu o lascia vuoto.`;};
function altriBusta(v){const box=$('bpAltriBody');if(!box)return;
  box.innerHTML=`<p class="muted sm" id="bpAltriFr"></p>`+ALT_SEZ.map(([t,campi],i)=>`<details class="subfold" data-altsez="${i}"><summary>${esc(t)} <span class="tag w" hidden></span></summary>`+
    campi.map(([k,lab,,,sm])=>`<label>${esc(lab)}<input id="bp-${k}" inputmode="decimal" aria-describedby="bpW-${k}"><small class="sm warn bpw" id="bpW-${k}" hidden></small>${k==='giornate'?'<small class="muted sm bps" id="bpGgTurni" hidden></small>':''}${sm?`<small class="muted sm bps">${esc(sm)}</small>`:''}</label>`).join('')+'</details>').join('');
  for(const k of ALT_K){const el=$('bp-'+k);el.value=v[k]==null?'':String(v[k]);el.addEventListener('input',()=>altriStato());}
  $('bpAltri').open=false;box.querySelectorAll('details').forEach(d=>d.open=false); // chiuse a ogni apertura (D-010)
  altriStato();}
function altriStato(){if(!bp)return;let tot=0;
  for(const k of ALT_K){const el=$('bp-'+k),w=$('bpW-'+k);if(!el||!w)continue;const dub=bp.nonLetti.includes(k)&&el.value.trim()==='';
    el.classList.toggle('nonsicuro',dub);w.hidden=!dub;w.textContent=dub?avvisoAlt(k):'';if(dub&&k!=='irpefMese')tot++;}
  document.querySelectorAll('#bpAltriBody [data-altsez]').forEach(d=>{const n=ALT_SEZ[+d.dataset.altsez][1].filter(([k])=>bp.nonLetti.includes(k)&&$('bp-'+k).value.trim()==='').length;
    const t=d.querySelector('.tag');t.hidden=!n;t.textContent=n?'⚠ '+n:'';});
  const tag=$('bpAltriTag');tag.hidden=!tot;tag.textContent=tot?`⚠ ${tot} da controllare`:'';
  const vuota=ALT_K.filter(k=>k!=='irpefMese').every(k=>$('bp-'+k).value.trim()==='')&&!tot;
  $('bpAltriFr').textContent=vuota?'Questa busta non ha altri dati. Se li trovi sulla busta puoi scriverli: sono facoltativi.':'Soldirini ha letto questi dati dalla busta. Sono facoltativi: puoi correggerli o lasciarli vuoti.';
  ggTurni();}
// confronto giornate in busta / giornate con un turno di lavoro nel mese (04 «altri dati» §4, 02 A5): frase grigia, mai ⚠
function ggTurni(){const f=$('bpGgTurni');if(!f||!bp)return;const l=lav(bp.lid),m=$('bpMese').value;const v=capisciScritto('giornate',$('bp-giornate').value.trim());
  let t='';if(l&&l.modo==='turni'&&/^\d{4}-\d{2}$/.test(m)&&v.stato==='ok'){const N=C.calcolaMese(l,turniDi(l.id),m).T.giorniLav||0;
    if(N>0&&Math.abs(v.n-N)>=1)t=`Nei tuoi turni di ${monthName(m).split(" ")[0]} ${N===1?'c’è 1 giornata':`ci sono ${N} giornate`}, in busta ${nf(v.n,v.n%1?1:0)}. Può essere giusto: controlla se manca un turno.`;}
  f.textContent=t;f.hidden=!t;}
// TFR del mese: differenza tra il «TFR in tutto» di due buste consecutive dello stesso lavoro, mai con un mese in mezzo (⚠ ≤ lordo ÷ 13,5)
// 24c.26 (D-206): la competenza «T.F.R.» letta nella busta (TFR pagato in busta) vince sulla differenza dei totali
const tfrLetto=(r,lid=bp.lid)=>r.tfrMese!=null&&r.tfrMese!==''?r.tfrMese:tfrDelMese(lid,r.mese,r.tfrTot,r.lordo);
function tfrDelMese(lid,mese,tot,lordo){if(tot==null||!/^\d{4}-\d{2}$/.test(mese||''))return null;const [y,m]=mese.split('-').map(Number);
  const prima=BUS()[`${lid}|${m===1?y-1:y}-${String(m===1?12:m-1).padStart(2,'0')}`];const p=prima&&!prima.deleted?bn(prima.tfrTot):null;if(p==null)return null;
  const d=Math.round((tot-p)*100)/100;return d>=0&&(lordo==null||d<=lordo/13.5+1)?d:null;}
// ---------- v22: campi "Per la pensione" nella busta ----------
const PEN_B=['imponibilePrev','contribLav','giorniInps'];
// ---------- 24c.6: numeri della finestra della busta (P2) e controlli lordo / trattenute / netto (P1) ----------
const NUM_B=['lordo','trattenute','netto','ferie','rol','exfest',...PEN_B];
const NOMI_NUM={lordo:'Lordo',trattenute:'Trattenute',netto:'Netto',ferie:'Saldo ferie',rol:'Saldo permessi',exfest:'Ex festività',imponibilePrev:'Imponibile previdenziale',contribLav:'Contributi',giorniInps:'Giorni INPS'};
const dueLetture=s=>`${s},00 oppure ${(+s).toFixed(2).replace('.',',')}`; // "1.680" → "1.680,00 oppure 1,68"
// 24c.7 (D-142, 02 tornata 42 §1.2): negli importi in euro scritti adesso un punto con tre cifre ("1.680") vale le migliaia: 1.680,00 €.
// Sotto il campo "Letto come 1.680,00 €" quando l'importo scritto ha un punto o uno spazio. I valori già salvati da versioni vecchie
// restano come nella 24c.6 (bordo rosso, nessuna scelta da sola). Saldi e giorni (non euro): "1.680" resta da riscrivere.
const EURO_B=['lordo','trattenute','netto','imponibilePrev','contribLav','irpefMese','p1','p4','pfMese','p6','p7','detrLav','regDov','regTratt','regRata','comDov','comTratt','comRata','comAcc','pagaGiorno','straImp','tfrMese','tfrTot','fondoMese','sost'];
function capisciScritto(k,v){const c=capisciNumero(v,true);
  if(c.stato==='ambiguo'&&EURO_B.includes(k)){const n=leggiNumero(String(v).replace(/\./g,''),true);if(n!=null)return {stato:'ok',n,migliaia:true};}
  return c;}
function numeriBusta(){if(!bp||!$('bpNum'))return;const righe=[];
  for(const k of NUM_B){const el=$('bp-'+k),v=el.value.trim(),c=capisciScritto(k,v),visto=bp.toccati&&bp.toccati.has(k);let m='';
    const lt=$('bpL-'+k);if(lt){const si=c.stato==='ok'&&/[.\s\u00a0\u202f]/.test(v);lt.textContent=si?'Letto come '+eur(c.n):'';lt.hidden=!si;}
    if(v===''&&bp.ambigui&&bp.ambigui[k]!=null)m=`${NOMI_NUM[k]}: qui c'era «${bp.ambigui[k]}», che può essere ${dueLetture(bp.ambigui[k])}. Controlla sulla busta e scrivilo con la virgola.`;
    else if(visto&&c.stato==='ambiguo')m=`${NOMI_NUM[k]}: «${v}» può essere ${dueLetture(v)}. Scrivilo con la virgola, come sulla busta.`;
    else if(visto&&c.stato==='no')m=`${NOMI_NUM[k]}: non capisco questo numero. Scrivilo così: 1.260,00 oppure 1260,00.`;
    el.classList.toggle('nonvale',!!m);if(m)el.setAttribute('aria-invalid','true');else el.removeAttribute('aria-invalid');if(m)righe.push(m);}
  $('bpNum').innerHTML=righe.map(esc).join('<br>');$('bpNum').hidden=!righe.length;
  const pv=k=>capisciScritto(k,$('bp-'+k).value.trim()).n;
  const p1=C.controlloBusta(pv('lordo'),pv('trattenute'),pv('netto'),eur);
  $('bpP1').textContent=p1?'⚠ '+p1.testo:'';$('bpP1').hidden=!p1;}
function penBusta(){
  for(const k of PEN_B){const f=document.querySelector(`#bpModal [data-dc="${k}"]`);if(f)f.hidden=!bp.dc.includes(k);}
  const anno=($('bpMese').value||cur).slice(0,4);const c=PenCalc.controlloContributi($('bp-imponibilePrev').value,$('bp-contribLav').value,anno);
  $('bpC2').hidden=!c;$('bpC2').textContent=c?'⚠ '+c.testo:'';
}
function rigaContributi(B,y){const C=PenCalc.contributiAnno(B.map(b=>({mese:b.mese,imponibilePrev:b.imponibilePrev,contribLav:b.contribLav})),y);
  return C.conContributi?`<p class="sm muted bacon"><a href="#" data-penapri="contributi">Contributi ${y}: <b>${eur(C.contributi)}</b> · ${C.buste} ${C.buste===1?'busta':'buste'} ›</a></p>`:'';}
let molte=[];
// valori da salvare per una busta letta (caricamento di più buste e, dalla 24c.27, «Rileggi le buste»)
function valoriBusta(r,lid){const s=v=>v==null?'':String(v);return {lordo:s(r.lordo),trattenute:s(r.trattenute),netto:s(r.netto),ferie:s(r.ferie),rol:s(r.rol),exfest:s(r.exfest),
    imponibilePrev:s(r.imponibilePrev),contribLav:s(r.contribLav),giorniInps:s(r.giorniInps),daControllare:PEN_B.filter(k=>r[k]!=null),
    // 24c.22 (D-196): altri dati (solo numeri dell'elenco chiuso), quelli non letti, la voce della quattordicesima
    ...Object.fromEntries(ALT_K.map(k=>[k,s(k==='tfrMese'?tfrLetto(r,lid):r[k])])),nonLetti:(r.nonLetti||[]).length?r.nonLetti.filter(k=>ALT_K.includes(k)):undefined,m14:r.m14?1:undefined,tfrFine:r.tfrFine?1:undefined};}
async function leggiMolte(files){
  $('bpStep1').hidden=true;$('bpStep2').hidden=true;$('bpProg').hidden=false;$('bpErr').hidden=true;$('bpRis').hidden=true;molte=[];
  const righe=[];const valori=r=>valoriBusta(r,bp.lid);
  for(let i=0;i<files.length;i++){const f=files[i];
    const prog=(p,t)=>{$('bpBar').style.width=Math.round((i+p)/files.length*100)+'%';$('bpFase').textContent=`Busta ${i+1} di ${files.length} · ${t||''}`;};
    let r=null,err=null;try{r=Buste.analizzaBusta(await Buste.testoBusta(f,prog),opzLettura(bp.lid));}catch(e){err=errMsg(e,'file');}
    const lt=r?letteVoci(r):null;
    if(r&&r.mese){const key=`${bp.lid}|${r.mese}`;const vecchia=BUS()[key];
      BUS()[key]=Object.assign({},vecchia&&!vecchia.deleted?vecchia:{},valori(r),{lid:bp.lid,mese:r.mese,unitaFerie:r.unita||lav(bp.lid).ferie.unita,unitaPerm:r.unitaPermessi||lav(bp.lid).perm.unita,
        nomeFile:f.name,daCaricare:true,deleted:false,lettura:{auto:lt.ok,manca:lt.manca},updatedAt:Date.now()});
      await fset(key,{nome:f.name,tipo:f.type||'application/pdf',blob:f});
      righe.push(`<div class="bai"><span class="tx"><b>${esc(f.name)}</b><small>${esc(monthName(r.mese))} · ${lt.html}${vecchia&&!vecchia.deleted?' · sostituisce quella già presente':''}</small></span>${lt.manca.length?'<small class="bdg warn">⚠ da completare</small>':'<small class="bdg ok">✓ salvata</small>'}</div>`);}
    else{molte.push({f,r:r||{},valori:valori(r||{})});const j=molte.length-1;
      righe.push(`<div class="bai"><span class="tx"><b>${esc(f.name)}</b><small>${err?esc(err):'Non trovo il mese'}${lt?' · '+lt.html:''}</small><span class="row"><input type="month" id="bpFixM${j}" aria-label="Mese della busta"><button class="btn sm" data-bpfix="${j}">Salva</button></span></span><small class="bdg warn">⚠ indica il mese</small></div>`);}
  }
  changed();render();$('bpProg').hidden=true;$('bpRis').hidden=false;
  const salvate=righe.length-molte.length;
  $('bpRis').innerHTML=`<p><b>${salvate} ${salvate===1?'busta salvata':'buste salvate'} su ${files.length}.</b> ${molte.length?'Per quelle senza mese scegli il mese e tocca Salva.':''} Quelle “da completare” le puoi correggere dall’archivio (Modifica).</p>${righe.join('')}<div class="foot"><button class="btn" id="bpFine">Fatto</button></div>`;
  $('bpFine').onclick=()=>{chiudi('bpModal');if(!$('bpArch').hidden)renderArchivio();};
  if(DB.meta.account&&navigator.onLine)caricaPendenti(true).then(()=>{if(!$('bpArch').hidden)renderArchivio();toast('Buste salvate anche su Drive.');}).catch(()=>{});
}
// ================= 24c.27 (D-213): «🔄 Rileggi le buste» =================
// Rilegge dal Drive dell'utente (drive.file, alt=media) le buste del lavoro che hanno il file, con la stessa lettura del caricamento,
// e scrive SOLO i campi vuoti. Un campo già pieno non si tocca mai (D-117): se il valore letto è diverso, la busta va tra quelle
// «da controllare». Il file vive solo in memoria e si lascia dopo ogni busta (mai IndexedDB, localStorage o console).
const RIL_CAMPI=()=>['lordo','trattenute','netto','ferie','rol','exfest','imponibilePrev','contribLav','giorniInps',...ALT_K];
const conFileDrive=lid=>Object.values(busteDi(lid)).filter(b=>!b.deleted&&b.file&&b.file.id);
const vuoto=v=>v==null||String(v).trim()==='';
let rilStop=false;
// confronta un campo pieno con quello letto: numeri a meno di mezzo centesimo, altrimenti come testo
const diverso=(ora,letto)=>{const a=bn(ora),c=bn(letto);return a!=null&&c!=null?Math.abs(a-c)>0.005:String(ora).trim()!==String(letto).trim();};
function aggiornaDaLettura(b,r,lid){const v=valoriBusta(r,lid);const scritti=[],diversi=[];
  for(const k of RIL_CAMPI()){const letto=v[k];if(vuoto(letto))continue;
    if(vuoto(b[k])){b[k]=letto;scritti.push(k);}else if(diverso(b[k],letto))diversi.push(k);}
  if(scritti.includes('ferie')&&!b.unitaFerie&&r.unita)b.unitaFerie=r.unita;
  if((scritti.includes('rol')||scritti.includes('exfest'))&&!b.unitaPerm&&r.unitaPermessi)b.unitaPerm=r.unitaPermessi;
  // campi della pensione letti in automatico: «da controllare» come al caricamento; campi non letti: ⚠ solo se il campo è ancora vuoto
  const dc=PEN_B.filter(k=>scritti.includes(k)&&r[k]!=null);if(dc.length)b.daControllare=[...new Set([...(b.daControllare||[]),...dc])];
  const nl=(v.nonLetti||[]).filter(k=>vuoto(b[k]));if(nl.length)b.nonLetti=[...new Set([...(b.nonLetti||[]),...nl])];
  if(r.m14&&!b.m14){b.m14=1;scritti.push('m14');}
  if(r.tfrFine&&!b.tfrFine){b.tfrFine=1;scritti.push('tfrFine');} // 24c.36: solo il sì, mai l'importo
  if(scritti.length)b.updatedAt=Date.now();
  return {scritti,diversi};}
async function rileggiBuste(lid){
  if(!DB.meta.account||!navigator.onLine){toast('Serve la connessione e l’accesso con Google.','err');return;}
  const tutte=Object.values(busteDi(lid)).filter(b=>!b.deleted).sort((a,b)=>a.mese.localeCompare(b.mese));
  const lista=tutte.filter(b=>b.file&&b.file.id),senza=tutte.filter(b=>!(b.file&&b.file.id));
  bp={lid,file:null,key:null};rilStop=false;$('bpAnnulla').disabled=false;
  $('bpTit').textContent='Rileggi le buste · '+lav(lid).nome;$('bpStep1').hidden=true;$('bpStep2').hidden=true;$('bpErr').hidden=true;$('bpRis').hidden=true;
  $('bpProg').hidden=false;$('bpAnnulla').hidden=false;$('bpBar').style.width='0%';apri('bpModal');
  const es={agg:[],complete:[],diversi:[],errori:[],senza,fatte:0};
  for(let i=0;i<lista.length;i++){if(rilStop)break;const b=lista[i];
    $('bpFase').textContent=`Rileggo la busta ${i+1} di ${lista.length}…`;$('bpBar').style.width=Math.round(i/lista.length*100)+'%';
    try{const blob=await (await gfetch('GET',`${DRIVE}/files/${encodeURIComponent(b.file.id)}?alt=media`,{raw:true})).blob();
      const nome=b.nomeFile||'busta.pdf',tipo=/pdf|image\//i.test(blob.type)?blob.type:(/\.(jpe?g|png|webp)$/i.test(nome)?'image/jpeg':'application/pdf');
      let file=new File([blob],nome,{type:tipo});
      const r=Buste.analizzaBusta(await Buste.testoBusta(file,()=>{}),opzLettura(lid));file=null; // il file non serve più: niente copie
      if(r.mese&&r.mese!==b.mese)throw new Error('mese diverso'); // il file non è la busta di quel mese: non si tocca niente
      const x=aggiornaDaLettura(b,r,lid);(x.scritti.length?es.agg:es.complete).push(b.mese);if(x.diversi.length)es.diversi.push(b.mese);}
    catch(e){es.errori.push(b.mese);}
    es.fatte=i+1;}
  $('bpBar').style.width='100%';$('bpAnnulla').hidden=true;$('bpProg').hidden=true;
  if(es.agg.length){changed();render();if(!$('bpArch').hidden)renderArchivio();}
  riepilogoRilettura(lid,es,lista.length);}
// riepilogo finale (testi provvisori del compito, 02 decide la forma definitiva)
function riepilogoRilettura(lid,es,n){const mese=m=>(x=>x[0].toUpperCase()+x.slice(1))(monthName(m));
  const plur=(k,uno,tanti)=>k===1?uno:tanti.replace('{n}',k);
  const elenco=(L,bottoni)=>`<div class="rilmesi">${L.map(m=>bottoni?`<button class="btn ghost sm" data-bped="${esc(lid+'|'+m)}">${esc(mese(m))}</button>`:`<span class="sm">${esc(mese(m))}</span>`).join(bottoni?'':' · ')}</div>`;
  const lette=es.agg.length+es.complete.length,p=[];
  p.push(`<p><b>${plur(lette,'Ho riletto 1 busta','Ho riletto {n} buste')}: ${plur(es.agg.length,'1 aggiornata','{n} aggiornate')}, ${plur(es.complete.length,'1 già completa','{n} già complete')}.</b></p>`);
  if(es.fatte<n)p.push(`<p class="muted sm">Ti sei fermato alla busta ${es.fatte} di ${n}: le altre restano come prima.</p>`);
  if(es.diversi.length)p.push(`<p>${plur(es.diversi.length,'1 busta ha numeri diversi da quelli salvati: controllala.','{n} buste hanno numeri diversi da quelli salvati: controllale.')}</p>`+elenco(es.diversi,true));
  if(es.senza.length)p.push(`<p>${plur(es.senza.length,'1 busta non ha il file su Drive: ricaricala a mano.','{n} buste non hanno il file su Drive: ricaricale a mano.')}</p>`+elenco(es.senza.map(b=>b.mese),false));
  if(es.errori.length)p.push(`<p>${plur(es.errori.length,'1 busta non si è potuta leggere.','{n} buste non si sono potute leggere.')}</p>`+elenco(es.errori,false));
  $('bpRis').innerHTML=p.join('')+'<div class="foot"><button class="btn" id="bpFine">Fatto</button></div>';$('bpRis').hidden=false;
  $('bpFine').onclick=()=>chiudi('bpModal');}
async function salvaSenzaMese(j){const x=molte[j];const m=$('bpFixM'+j).value;if(!x||!/^\d{4}-\d{2}$/.test(m)){toast('Scegli il mese.','err');return;}
  const key=`${bp.lid}|${m}`;BUS()[key]=Object.assign({},x.valori,{lid:bp.lid,mese:m,unitaFerie:lav(bp.lid).ferie.unita,unitaPerm:lav(bp.lid).perm.unita,nomeFile:x.f.name,daCaricare:true,deleted:false,lettura:{auto:[],manca:['mese']},updatedAt:Date.now()});
  await fset(key,{nome:x.f.name,tipo:x.f.type||'application/pdf',blob:x.f});changed();render();
  const btn=document.querySelector(`[data-bpfix="${j}"]`);btn.closest('.bai').querySelector('.bdg').outerHTML='<small class="bdg ok">✓ salvata</small>';btn.parentElement.remove();
  if(DB.meta.account&&navigator.onLine)caricaPendenti(true).catch(()=>{});}


// ================= v16: compila il lavoro dai documenti (contratto o busta) =================
let docRis=null;
const DOC_VOCI={pagaMensile:['Paga mensile lorda','€'],pagaGiornaliera:['Paga giornaliera lorda','€'],pagaOraria:['Paga oraria lorda','€'],dal:['Inizio del contratto','data'],al:['Fine del contratto','data'],divisore:['Divisore orario',''],stra:['Straordinario','%'],nott:['Notturno','%'],fest:['Festivi','%'],dom:['Domenica','%'],
  ferieGiorni:['Ferie all’anno','giorni'],ferieOre:['Ferie all’anno','ore'],rolOre:['Permessi (ROL) all’anno','ore'],ccnl:['Contratto','']};
async function leggiDoc(file,tipo){
  $('lvDocProg').hidden=false;$('lvDocRis').innerHTML='';
  const prog=(p,t)=>{$('lvDocBar').style.width=Math.round(p*100)+'%';if(t)$('lvDocFase').textContent=t;};
  try{
    let righe,bres=null;
    if(tipo==='busta'){const pezzi=await Buste.testoBusta(file,prog);bres=Buste.analizzaBusta(pezzi);righe=(bres.testo||'').split('\n');}
    else righe=await Buste.testoDocumento(file,prog);
    prog(.97,'Cerco i valori…');docRis={tipo,file,S:Buste.suggerisci(righe),bres};
  }catch(e){docRis={tipo,file,S:{},bres:null,err:errMsg(e,'file')};}
  $('lvDocProg').hidden=true;renderDocRis();
}
function renderDocRis(){
  const R=docRis;if(!R){$('lvDocRis').innerHTML='';return;}const S=R.S;const keys=Object.keys(DOC_VOCI).filter(k=>S[k]);
  const fmt=(k)=>{const [,u]=DOC_VOCI[k];const v=S[k].v;return u==='data'?parseYmd(v).toLocaleDateString('it-IT'):u==='€'?eur(v):u==='%'?nf(v,v%1?1:0)+'%':u?`${nf(v,v%1?1:0)} ${u}`:esc(String(v));};
  const off=k=>k==='pagaOraria'&&(S.pagaMensile||S.pagaGiornaliera); // se c'è la paga mensile, quella oraria resta solo informativa
  $('lvDocRis').innerHTML=(R.err?`<p class="warn sm">${esc(R.err)}</p>`:'')+
    (keys.length?`<p class="sm"><b>Ho trovato:</b></p>`+keys.map(k=>`<label class="check docv"><input type="checkbox" data-dv="${k}" ${off(k)?'':'checked'}><span><b>${DOC_VOCI[k][0]}: ${fmt(k)}</b><small class="muted">“${esc(S[k].testo)}”</small></span></label>`).join('')
      :`<p class="muted sm">Non ho trovato valori da proporre${R.tipo==='busta'?' (la busta può comunque essere archiviata)':''}: compila a mano le sezioni qui sotto.</p>`)+
    (R.tipo==='busta'&&R.bres?.mese?`<label class="check sm"><input type="checkbox" id="lvDocArch" checked> Archivia anche come busta paga di ${esc(monthName(R.bres.mese))}</label>`:'')+
    (R.tipo==='contratto'?`<label class="check sm"><input type="checkbox" id="lvDocArch" checked> Salva il contratto nella cartella del lavoro su Drive</label>`:'')+
    `<div class="acts"><button type="button" class="btn sm" id="lvDocApplica">${keys.length?'Applica i valori scelti':'Chiudi'}</button></div>`;
}
function applicaDoc(){
  const R=docRis;if(!R)return;const S=R.S;const scelti=[...document.querySelectorAll('#lvDocRis [data-dv]:checked')].map(c=>c.dataset.dv);
  for(const k of scelti){const v=S[k].v;
    if(k==='pagaMensile'){$('lvPagaTipo').value='mensile';$('lvPaga').value=v;}
    if(k==='pagaOraria'){$('lvPagaTipo').value='oraria';$('lvPaga').value=v;}
    if(k==='pagaGiornaliera'){$('lvPagaTipo').value='giornaliera';$('lvPaga').value=v;if(!$('lvDiv').value||$('lvDiv').value==='168')$('lvDiv').value=8;}
    if(k==='dal')$('lvDal').value=v;if(k==='al')$('lvAl').value=v;
    if(k==='divisore')$('lvDiv').value=v;
    if(['stra','nott','fest','dom'].includes(k))$('lvM-'+k).value=v;
    if(k==='ferieGiorni'){$('lvFerieU').value='giorni';$('lvFerieA').value=v;}if(k==='ferieOre'){$('lvFerieU').value='ore';$('lvFerieA').value=v;}
    if(k==='rolOre'){$('lvPermU').value='ore';$('lvPermA').value=v;}
    if(k==='ccnl'){if(!$('lvContratto').value.trim())$('lvContratto').value=v;autoMens(v);}}
  const arch=$('lvDocArch')?.checked;
  if(arch&&R.tipo==='busta')lv.pendBusta={file:R.file,bres:R.bres};
  if(arch&&R.tipo==='contratto')lv.pendContr={file:R.file};
  aggiornaModo();
  if(scelti.some(k=>['stra','nott','fest','dom'].includes(k)))document.querySelectorAll('#lvModal details').forEach(d=>{if(d.querySelector('#lvM-stra'))d.open=true;});
  $('lvDocRis').innerHTML=`<p class="sm">✓ ${scelti.length?`Inseriti ${scelti.length} valori: controllali qui sotto`:'Fatto'}${arch?(R.tipo==='busta'?'; la busta viene archiviata quando salvi il lavoro':'; il contratto viene salvato su Drive quando salvi il lavoro'):''}.</p>`;
  docRis=null;
}
async function salvaDocInAttesa(lid){
  const P=lv?.pendBusta,Q=lv?.pendContr;if(lv){lv.pendBusta=null;lv.pendContr=null;}
  if(P&&P.bres?.mese){const r=P.bres,key=`${lid}|${r.mese}`;const s=v=>v==null?'':String(v);
    BUS()[key]=Object.assign({},BUS()[key]?.deleted?{}:BUS()[key]||{},{lid,mese:r.mese,lordo:s(r.lordo),trattenute:s(r.trattenute),netto:s(r.netto),ferie:s(r.ferie),rol:s(r.rol),exfest:s(r.exfest),
      unitaFerie:r.unita||lav(lid).ferie.unita,unitaPerm:r.unitaPermessi||lav(lid).perm.unita,daCaricare:true,nomeFile:P.file.name,deleted:false,updatedAt:Date.now()});
    await fset(key,{nome:P.file.name,tipo:P.file.type||'application/pdf',blob:P.file});}
  if(Q){const x=LAV()[lid];x.contrattoFile={nome:Q.file.name,daCaricare:true};x.updatedAt=Date.now();await fset('contr|'+lid,{nome:Q.file.name,tipo:Q.file.type||'application/pdf',blob:Q.file});}
  if(P||Q){changed();render();if(DB.meta.account&&navigator.onLine){busy(true,'Salvo i documenti su Drive…');try{await caricaPendenti(true);toast('Documenti salvati su Drive.');}finally{busy(false);render();}}
    else toast('Documenti salvati nell’app: li carico su Drive appena ti colleghi.');}
}

// ================= collegamenti =================
const _renderProg15=renderProgetti;
renderProgetti=function(){_renderProg15();renderLavori();};
function bind15(){
  $('lavNew').onclick=nuovo;$('lavVuotoNew').onclick=nuovo; // 24c.62 (M8)
  $('lavList').addEventListener('click',e=>{const b=e.target.closest('[data-lav]');if(b)apriLavoro(lav(b.dataset.lav),false);});
  $('lvOreGiorno').addEventListener('blur',controllaOreGiorno);
  $('lvOreGiorno').addEventListener('input',()=>{notaOreGiorno();if(!$('lvOreGiornoErr').hidden)controllaOreGiorno();});$('lvOreMese').addEventListener('input',notaOreGiorno);
  $('lvClose').onclick=()=>chiudi('lvModal');$('lvSave').onclick=salvaLavoro;$('lvDel').onclick=eliminaLavoro;
  // 24c.26 (D-206, D-208)
  $('lvTrattCorreggi').onclick=correggiTratt;$('lvTrattBuste').onclick=usaBuste;$('lvTratt').addEventListener('input',()=>{erroreTratt('');rigaTratt();});
  $('lvTratt').addEventListener('blur',()=>{const v=$('lvTratt').value.trim();if(v&&!(C.num(v)>=0&&C.num(v)<=100))erroreTratt('Scrivi un numero da 0 a 100.');});
  $('lvTfr').addEventListener('change',notaTfr);for(const id of ['lvAl','lvDal'])for(const ev of ['input','change'])$(id).addEventListener(ev,notaTfr); // 24c.36
  for(const ev of ['input','change'])$('lvAl').addEventListener(ev,vistaCong); // 24c.50 · A3
  for(const id of ['lvS15','lvTipo','lvMens'])$(id).addEventListener('change',vistaS15); // 24c.50 · A1
  for(const id of ['lvPagaMese','lvDic'])$(id).addEventListener('change',vistaDic); // 24c.50 · A2
  $('boOk').onclick=salvaBoPag;$('boAnn').onclick=$('boClose').onclick=()=>chiudi('boModal');$('boOre').addEventListener('blur',()=>{if($('boOre').value.trim())controllaBoPag();});$('boMese').addEventListener('change',()=>{if(!$('boOreE').hidden)controllaBoPag();});
  $('lvBo').addEventListener('change',()=>{vistaBo();$('lvBoCambio').textContent=$('lvBo').value!==lv.boPrima?'Con la nuova scelta la stima dei mesi senza busta è cambiata. I mesi con la busta restano quelli della busta.':'';}); // 24c.39
  $('lvBoScad').addEventListener('change',vistaBo);$('lvBoMesi').addEventListener('blur',controllaBoMesi);$('lvBoIniz').addEventListener('blur',controllaBoIniz);$('lvBoIniz').addEventListener('input',()=>{vistaBo();if(!$('lvBoIE').hidden)controllaBoIniz();});
  for(const k of C.ENTE){$('lvPct-'+k).addEventListener('blur',()=>controllaPct(k));$('lvPct-'+k).addEventListener('input',()=>{if(!$('lvPctE-'+k).hidden&&pctOk($('lvPct-'+k).value))controllaPct(k);});} // 24c.37: errore alla perdita del fuoco, sparisce appena è giusto
  $('lvTipo').addEventListener('change',cambiaTipo);$('lvSettore').addEventListener('change',()=>{notaSett();notaMal();});$('lvCassa').addEventListener('change',()=>{notaCassa();rigaTratt();});
  // 24c.26 (02 t71 §1.5): errori delle date del lavoro chiuso alla perdita del fuoco e a «Salva»; si tolgono appena la data è giusta
  for(const k of ['tuDal','tuAl'])$(k).addEventListener('change',()=>{if(!$('tuPeriodo').hidden)erroriPeriodo(periodoChiuso($('tuDal').value,$('tuAl').value));});
  for(const k of ['tuDal','tuAl'])$(k).addEventListener('change',()=>{if(tu&&['cassa','bancaore'].includes(C.tipoDi(lav(tu.lid),tu.tipo)?.cat))vistaCassa(true);}); // 24c.38
  $('tuCassaOre').addEventListener('blur',()=>{if(!$('tuCassa').hidden)controllaCassa();});$('tuCassaOre').addEventListener('input',()=>{if(!$('tuCassaE').hidden)controllaCassa();});
  $('lvModal').addEventListener('change',e=>{const id=e.target.id;if(id==='lvMens'){lv.mensToccato=true;lv.mensAuto=null;notaMens();}if(id==='lvMens14')notaMens();if(id==='lvContratto')autoMens(e.target.value);
    if(e.target.id&&e.target.id.startsWith('lvAp-')&&e.target.id!=='lvAp-chiuso')lv.apToccate=true;if(id==='lvAp-malattia'){lv.malToccata=true;$('lvApMalTipo').hidden=true;notaMal();}
    if(e.target.name==='lvModo'||e.target.id==='lvPagaTipo'){leggiTipi();aggiornaModo();renderTipi();}if(['cat','aggiunta'].includes(e.target.dataset?.k)){leggiTipi();renderTipi();}});
  $('lvDocBusta').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)leggiDoc(f,'busta');};
  $('lvDocContr').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)leggiDoc(f,'contratto');};
  $('lvDocRis').addEventListener('click',e=>{if(e.target.id==='lvDocApplica')applicaDoc();});
  $('lvTipiAdd').onclick=()=>{leggiTipi();lv.l.tipi.push({id:uid(),nome:'',sigla:'',icona:'',cat:'lavoro',da:'',a:'',pausa:'',ore:'',colore:lv.l.colore});renderTipi();};
  $('lvTipi').addEventListener('click',e=>{const b=e.target.closest('[data-trm]');if(!b)return;leggiTipi();lv.l.tipi.splice(+b.dataset.trm,1);renderTipi();});
  $('lvCopia').onclick=()=>{const r=document.querySelector('#lvSett .srow[data-d="1"]');const v=k=>r.querySelector(`[data-k=${k}]`).value;
    if(!v('da')||!v('a')){toast('Scrivi prima l’orario del lunedì.','err');return;}
    for(const d of [2,3,4,5]){const x=document.querySelector(`#lvSett .srow[data-d="${d}"]`);for(const k of ['da','a','pausa'])x.querySelector(`[data-k=${k}]`).value=v(k);}};
  // giorno
  $('dayBox').addEventListener('click',e=>{const q=e.target.closest('[data-tuq]');if(q){const [lid,tid]=q.dataset.tuq.split('|');const l=lav(lid);const t=C.tipoDi(l,tid);
      if(!tid||serveOre(t,l)||t?.cat==='chiuso'){apriTurno([selDay],lid);tu.tipo=tid||null;renderTuTipi();return;} // D-203: «Lavoro chiuso» apre la finestra con «Dal–Al»
      metti(lid,[selDay],tid);render();renderTurniGiorno(selDay);toast((t.icona?t.icona+' ':'')+t.nome+' segnato.');return;}
    const ed=e.target.closest('[data-tued]');if(ed){const [lid,id]=ed.dataset.tued.split('|');apriTurno([TUR()[id].data],lid,TUR()[id]);}});
  // più giorni
  const mb=$('multiBar');if(mb&&!$('multiTurno')){mb.insertAdjacentHTML('beforeend','<button class="btn sm" id="multiTurno" hidden>Turno</button>');}
  $('multiTurno').onclick=()=>{const L=[...selected].sort();if(!L.length)return;apriTurno(L);};
  // finestra turno
  $('tuClose').onclick=()=>chiudi('tuModal');$('tuSave').onclick=salvaTurno;$('tuDel').onclick=togliTurno;$('tuClear').onclick=togliTurno;
  $('tuLav').onchange=()=>{tu.lid=$('tuLav').value;tu.tipo=lav(tu.lid).tipi[0]?.id||null;renderTuTipi();};
  $('tuTipi').addEventListener('click',e=>{const b=e.target.closest('[data-tut]');if(!b)return;tu.tipo=b.dataset.tut||null;renderTuTipi();});
  // buste
  document.addEventListener('click',e=>{const og=e.target.closest('[data-oregiorno]');if(og){const l=lav(og.dataset.oregiorno);if(!l)return;
      apriLavoro(l,false);const d=$('lvOreGiornoBox').closest('details');if(d)d.open=true;requestAnimationFrame(()=>{$('lvOreGiorno').focus();$('lvOreGiornoBox').scrollIntoView({block:'center'});});return;}
    const n=e.target.closest('[data-bpnew]');if(n){apriBusta(n.dataset.bpnew,/^\d{4}-\d{2}$/.test(n.dataset.bpmese||'')?n.dataset.bpmese:cur);return;} // 24c.46: il mese della scheda
    const a=e.target.closest('[data-bparch]');if(a){apriArchivio(a.dataset.bparch);return;}
    const bp=e.target.closest('[data-bopag]');if(bp){apriBoPag(bp.dataset.bopag);return;} // 24c.39
    const ril=e.target.closest('[data-bpril]');if(ril){rileggiBuste(ril.dataset.bpril);return;} // 24c.27 (D-213)
    const ed=e.target.closest('[data-bped]');if(ed){const [lid,m]=ed.dataset.bped.split('|');apriBusta(lid,m,true);$('bpDel').hidden=false;return;}
    const ek=e.target.closest('[data-bpkey]');if(ek){const k=ek.dataset.bpkey,b=BUS()[k];if(!b)return;apriBusta(b.lid,'',true,k);$('bpMese').value='';$('bpDel').hidden=false;return;}
    if(e.target.id==='baTutte')caricaPendenti(false).then(()=>renderArchivio());});
  $('bpAnnulla').onclick=()=>{rilStop=true;$('bpAnnulla').disabled=true;$('bpFase').textContent='Finisco la busta in corso e mi fermo…';}; // 24c.27: si ferma dopo la busta in corso
  $('bpFile').onchange=e=>{const F=[...e.target.files];e.target.value='';if(F.length>1)leggiMolte(F);else if(F[0])leggiBusta(F[0]);};
  $('bpRis').addEventListener('click',e=>{const b=e.target.closest('[data-bpfix]');if(b)salvaSenzaMese(+b.dataset.bpfix);});
  $('bpManuale').onclick=()=>{$('bpStep1').hidden=true;$('bpStep2').hidden=false;$('bpNote').textContent='Scrivi i valori della busta. Senza file la busta resta solo nell’app.';};
  for(const k of PEN_B)$('bp-'+k).addEventListener('input',()=>{bp.dc=bp.dc.filter(x=>x!==k);penBusta();});
  for(const k of NUM_B){$('bp-'+k).addEventListener('input',()=>numeriBusta());$('bp-'+k).addEventListener('change',()=>{if(bp&&bp.toccati)bp.toccati.add(k);numeriBusta();});}
  $('bpMese').addEventListener('change',()=>{$('bpMese').classList.toggle('manca',!$('bpMese').value);if(bp){penBusta();ggTurni();}});
  $('bpClose').onclick=()=>{rilStop=true;chiudi('bpModal');}; // 24c.27: chiudendo si ferma anche «Rileggi le buste»
  $('bpSave').onclick=salvaBusta;$('bpDel').onclick=eliminaBusta;$('baClose').onclick=()=>chiudi('bpArch');
  for(const id of MODALI)$(id).addEventListener('click',e=>{if(e.target.id===id)chiudi(id);});
}
// la barra dei più giorni mostra "Turno" solo se c'è un lavoro
const _renderCal15b=renderCal;
renderCal=function(){_renderCal15b();const b=$('multiTurno');if(b){b.hidden=!lavori().length;b.disabled=!selected.size;}};
const _apriBusta=apriBusta;apriBusta=function(lid,mese,es,chiave){_apriBusta(lid,mese,es,chiave);$('bpDel').hidden=!es;};

bind15();
render();
window.Stip15={tipiCon,periodoChiuso,chiediChiuso,TESTO_CHIUSO,nuovoLavoro,caricaPendenti,metti,apriTurno,apriBusta,apriArchivio,cardMese};
})();
