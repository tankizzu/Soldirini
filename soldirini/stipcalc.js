'use strict';
// ================= Soldirini v15 · calcoli del lavoro dipendente =================
// Modulo senza interfaccia: riceve i dati e restituisce numeri. Testato a parte (test/stip15.js).
// Idee e parte del codice riprese da Strafobico (festività, straordinario oltre le ore del mese, netto dalle buste).
(function(g){
  const pad=n=>String(n).padStart(2,'0');
  // R-ARR2 (D-188 n. 13): un solo arrotondamento al centesimo, come Excel (anche per i negativi)
  const r2=v=>{const x=+v||0;return Math.sign(x)*Math.round(+(Math.abs(x)*100).toPrecision(12))/100;};
  // 24c.6 (numeri.js): le impostazioni del lavoro e dei turni vengono da campi type="number" (o le scrive l'app): punto decimale,
  // come prima ("8.125" = 8,125). I numeri della busta sono scritti a mano all'italiana (P2): "1.260,00" = 1260, "1.680" ambiguo.
  const num=v=>g.leggiNumeroPunto(v);
  const numB=v=>g.leggiNumero(v);
  // 24c.50 · M2, B2, A1 (04 t99 R-A1-6, R-M2-1, R-B2-1): imposta sostitutiva letta dalla busta (15% notti e festivi, 5% rinnovi, 1% premi).
  // Le somme che la pagano escono dal reddito dell'IRPEF: con la percentuale la base è imposta ÷ percentuale; senza percentuale non si sa (0)
  const sostDi=b=>{const v=numB(b&&b.sost);return v>0?v:0;};
  const baseSost=b=>{const v=sostDi(b),p=numB(b&&b.sostPct);return v>0&&[1,5,15].includes(p)?Math.round(v/(p/100)*100)/100:0;};
  // 24c.6 (R-D9): data di un turno valida solo se testo AAAA-MM-GG (un file su Drive rovinato non deve fermare i conti)
  const dataOk=d=>typeof d==='string'&&/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(d);
  // 24c.6 (R-D7): unità dei saldi solo "ore" o "giorni"
  const unitaOk=u=>u==='ore'||u==='giorni'?u:null;
  const toMin=v=>{if(v==null||v==='')return null;const m=String(v).match(/^(\d{1,2})[:.](\d{2})$/);if(!m)return null;const h=+m[1],mi=+m[2];if(h>24||mi>59)return null;return (h%24)*60+mi;};
  const giornoSett=iso=>{const d=new Date(Date.UTC(+iso.slice(0,4),+iso.slice(5,7)-1,+iso.slice(8,10))).getUTCDay();return d===0?7:d;}; // 1 = lunedì … 7 = domenica
  const giorniDelMese=ym=>new Date(+ym.slice(0,4),+ym.slice(5,7),0).getDate();
  // ================= 24c.35 · «Tipo di rapporto» (D-222 parte 2, D-227; regole R-TR di 04 t78 e t81) =================
  // Codici fissi (03 t81 P1): 'dip' Dipendente · 'appr' Apprendista · 'stag' Stagista · 'dom' Lavoro domestico · 'cococo' Collaborazione ·
  // 'sport' Sportivo dilettante. Mancante, vuoto o sconosciuto (anche da Drive) = 'dip': nessuna migrazione, cifre di prima (D-117)
  const TIPI_RAPPORTO=['dip','appr','stag','dom','cococo','sport'];
  const tipoRapportoDi=lv=>{const t=lv&&lv.tipoRapporto;return typeof t==='string'&&TIPI_RAPPORTO.includes(t)?t:'dip';};
  const conInps=t=>t==='dip'||t==='appr';                 // malattia «Solo la parte INPS» e settore
  const senzaFerie=t=>t==='cococo'||t==='stag'||t==='sport'; // niente ferie, permessi, lavoro chiuso pagati, 13ª, 14ª, TFR
  // settore (solo Dipendente e Apprendista): 'gen' Generico (di partenza) · 'pe' Bar, ristoranti, alberghi · 'spet' Spettacolo
  const SETTORI=['gen','pe','spet'];
  const settoreDi=lv=>{if(!conInps(tipoRapportoDi(lv)))return 'gen';const s=lv.settore;return typeof s==='string'&&SETTORI.includes(s)?s:'gen';};
  // «già in pensione o con i contributi da un altro lavoro» (Collaborazione e Sportivo dilettante): vale solo true scritto (03 t81 P1)
  const altraCassaDi=lv=>{const t=tipoRapportoDi(lv);return (t==='cococo'||t==='sport')&&!!lv&&lv.altraCassa===true;};

  // ---------- festività italiane ----------
  function pasqua(y){
    const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),gg=Math.floor((b-f+1)/3),h=(19*a+b-d-gg+15)%30;
    const i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451);
    return new Date(Date.UTC(y,Math.floor((h+l-7*m+114)/31)-1,((h+l-7*m+114)%31)+1));
  }
  const FISSE={'01-01':'Capodanno','01-06':'Epifania','04-25':'Festa della Liberazione','05-01':'Festa del Lavoro','06-02':'Festa della Repubblica',
    '08-15':'Ferragosto','11-01':'Ognissanti','12-08':'Immacolata','12-25':'Natale','12-26':'Santo Stefano'};
  // "29/06, 4/10" -> ['06-29','10-04'] (santo patrono e altre feste locali)
  function parseLocali(s){const out=[];String(s||'').replace(/(\d{1,2})\s*[\/.\-]\s*(\d{1,2})/g,(_,d,m)=>{if(+m>=1&&+m<=12&&+d>=1&&+d<=31)out.push(pad(m)+'-'+pad(d));return '';});return out;}
  function festivo(iso,locali){
    const y=+iso.slice(0,4),md=iso.slice(5);
    if(FISSE[md])return FISSE[md];
    if(y>=2026&&md==='10-04')return 'San Francesco d’Assisi'; // legge 151/2025
    const p=pasqua(y),pq=new Date(p.getTime()+864e5),iP=p.toISOString().slice(0,10),iQ=pq.toISOString().slice(0,10);
    if(iso===iP)return 'Pasqua';if(iso===iQ)return 'Lunedì dell’Angelo';
    if((locali||[]).includes(md))return 'Festa locale';
    return null;
  }

  // ---------- categorie dei tipi di turno ----------
  // lavoro: ore lavorate da orario · variabile: ore lavorate scritte a mano · ferie/permesso/malattia/retribuita: assenze pagate
  // nonretr: assenza non pagata · riposo: niente
  const CAT={lavoro:'Lavoro',variabile:'Lavoro a ore',ferie:'Ferie',permesso:'Permesso',malattia:'Malattia',infortunio:'Infortunio',maternita:'Maternità',congedo:'Congedo parentale',retribuita:'Altra assenza pagata',cassa:'Cassa integrazione',bancaore:'Banca ore',nonretr:'Assenza non pagata',riposo:'Riposo',chiuso:'Lavoro chiuso'};
  // 24c.24 (D-203): «Lavoro chiuso» (chiusura dell'azienda, sospensione) è un'assenza come le altre, ma non scala ferie né permessi
  // e si paga solo con «Sì» nel lavoro (assenzaPagata). Un tipo unico per tutti i lavori, con id fisso: nessun lavoro salvato cambia
  // 24c.38: 'cassa' sta qui per le ore dell'assenza (oreAssenza), ma non la paga il datore: la paga l'INPS (calcolaMese, cassaMese)
  const PAGATE=['ferie','permesso','malattia','retribuita','chiuso','infortunio','maternita','congedo','cassa','bancaore'];
  const TIPO_CHIUSO=Object.freeze({id:'chiuso',nome:'Lavoro chiuso',sigla:'Ch',icona:'🚧',cat:'chiuso',colore:'#6741d9',da:'',a:'',pausa:'',ore:''});
  // 24c.37 (D-222 parte 3, 02 t81 §2): Infortunio, Maternità e Congedo parentale, assenze pagate in parte da un ente, come la malattia.
  // Tipi unici con id fisso (come il lavoro chiuso): nessun lavoro salvato cambia. Sigle In/Mt/Cp, fondo della malattia, niente icona.
  // Un tipo con un id sconosciuto (per esempio da una versione più nuova, via Drive) resta com'è: tipoDi dà null e il giorno vale un turno
  const ENTE=['infortunio','maternita','congedo'];
  // dati sulla salute (03 t81 P6; maternità decisa da 00): nessuna nota libera. I tipi hanno id fissi, quindi id = categoria
  const SENZA_NOTA=Object.freeze(['infortunio','maternita']);
  const TIPI_ENTE=Object.freeze([['infortunio','Infortunio','In'],['maternita','Maternità','Mt'],['congedo','Congedo parentale','Cp']]
    .map(([id,nome,sigla])=>Object.freeze({id,nome,sigla,icona:'',cat:id,colore:'#c92a2a',da:'',a:'',pausa:'',ore:''})));
  // 24c.38 (D-222 parte 6, R-CIG di 04 t82, testi di 02 t82 B1): «Cassa integrazione», a ore, tipo unico con id fisso; solo Dipendente e
  // Apprendista. Sigla Ci (libera), fondo di «Lavoro chiuso». Valori annuali (circolare INPS di gennaio): massimale lordo e netto, riduzione %
  const TIPO_CASSA=Object.freeze({id:'cassa',nome:'Cassa integrazione',sigla:'Ci',icona:'',cat:'cassa',colore:'#6741d9',da:'',a:'',pausa:'',ore:''});
  // 24c.39 (D-222 parte 7, R-BO di 04 t83, testi di 02 t83 B7): «Banca ore», le ore della banca ore usate come riposo. Tipo unico
  // con id fisso, sigla Bo (libera), fondo dei permessi; solo Dipendente e Apprendista. Il giorno è pagato come lavoro, il saldo scende
  const TIPO_BANCA=Object.freeze({id:'bancaore',nome:'Banca ore',sigla:'Bo',icona:'',cat:'bancaore',colore:'#1c7ed6',da:'',a:'',pausa:'',ore:''});
  const CIG={2026:{max:1423.69,netto:1340.56,rid:5.84}}; // ✓ circ. INPS 4/2026 §2 (04 t82 §4)
  const cigAnno=y=>{const k=Object.keys(CIG).map(Number).sort((a,b)=>a-b);let v=CIG[k[0]];for(const x of k)if(x<=y)v=CIG[x];return v;};
  // 24c.24 (D-202): «Assenze pagate dal datore di lavoro» nel lavoro, una scelta per tipo. Vale «No» solo con false scritto;
  // campo mancante (lavori già salvati, altri telefoni) o valore sconosciuto = «Sì», come prima (D-117)
  const AP_CHIAVE={ferie:'ferie',permesso:'permessi',malattia:'malattia',retribuita:'altre',chiuso:'chiuso'};
  // D-203: «Lavoro chiuso» al contrario: pagato solo con true scritto (categoria nuova, di partenza «No» in tutti i lavori)
  // 24c.35: Collaborazione, Stagista e Sportivo dilettante non hanno ferie, permessi e lavoro chiuso pagati (02 t78 §2, t81 §1.3):
  // le scelte salvate restano nel dato e tornano valide con «Dipendente»
  const assenzaPagata=(lv,cat)=>{const ap=lv&&lv.assPagate,ok=ap&&typeof ap==='object';
    if(senzaFerie(tipoRapportoDi(lv))&&(cat==='ferie'||cat==='permesso'||cat==='chiuso'||ENTE.includes(cat)))return false; // 24c.37: anche i tre tipi nuovi
    if(cat==='cassa')return false; // 24c.38: la cassa integrazione non la paga il datore (cassaMese)
    if(cat==='bancaore')return conInps(tipoRapportoDi(lv)); // 24c.39: ore già lavorate; per gli altri rapporti niente banca ore
    if(cat==='chiuso')return !!(ok&&ap.chiuso===true);
    if(cat==='retribuita')return true; // 24c.26 (D-211): «Altra assenza pagata» sempre pagata; un altre:false già salvato si ignora
    return !(ok&&ap[AP_CHIAVE[cat]]===false);};
  const LAVORO=['lavoro','variabile'];

  const pct=v=>{const n=num(v);return n==null?null:n/100;};
  function oraria(lv){const P=lv.paga||{};const imp=num(P.importo);if(imp==null)return null;if(P.tipo==='mensile'){const dv=num(P.divisore)||168;return imp/dv;}if(P.tipo==='giornaliera'){const dv=num(P.divisore)||8;return imp/dv;}return imp;}
  // orario previsto dall'orario settimanale (solo "orario fisso"), in minuti
  function previsto(lv,iso){
    if(lv.modo!=='fisso')return null;if(lv.dal&&iso<lv.dal)return null;if(lv.al&&iso>lv.al)return null;
    const s=(lv.settimana||{})[giornoSett(iso)];if(!s)return null;
    const a=toMin(s.da),b=toMin(s.a);if(a==null||b==null)return null;
    let e=b;if(e<=a)e+=1440;return {da:a,a:e,pausa:num(s.pausa)||0,min:Math.max(0,e-a-(num(s.pausa)||0))};
  }
  // minuti in fascia notturna dentro [s,e] (minuti dall'inizio del giorno, e può superare 1440)
  function minNotte(lv,s,e){
    const N=lv.nott||{};const a=toMin(N.da),b=toMin(N.a);if(a==null||b==null||a===b)return 0;
    const fasce=a>b?[[a-1440,b],[a,b+1440],[a+1440,b+2880]]:[[a,b],[a+1440,b+1440]];
    let t=0;for(const [x,y] of fasce)t+=Math.max(0,Math.min(e,y)-Math.max(s,x));return t;
  }
  const tipoDi=(lv,id)=>(lv.tipi||[]).find(t=>t.id===id)||(id===TIPO_CHIUSO.id?TIPO_CHIUSO:id===TIPO_CASSA.id?TIPO_CASSA:id===TIPO_BANCA.id?TIPO_BANCA:TIPI_ENTE.find(t=>t.id===id)||null);
  const cassaDi=lv=>conInps(tipoRapportoDi(lv))?TIPO_CASSA:null; // 24c.38: nel menu solo per Dipendente e Apprendista (02 t82 B6)
  // 24c.37 (02 t81 §2.5): quali dei tre tipi si offrono nel menu, per tipo di rapporto. Lavoro domestico: niente congedo parentale
  // (l'INPS non paga l'indennità ai domestici, 04 t81 §1.2); Collaborazione, Stagista, Sportivo dilettante: nessuno
  const tipiEnteDi=lv=>{const t=tipoRapportoDi(lv);return conInps(t)?TIPI_ENTE:t==='dom'?TIPI_ENTE.filter(x=>x.cat!=='congedo'):[];};
  // percentuale pagata, giorno n dell'episodio → frazione. Campo «Pagata al … %» del lavoro (lv.assPct[cat], 0-100); vuoto o strano
  // = valore di partenza: maternità e congedo 80%, infortunio regola INAIL (art. 68 DPR 1124/1965, 04 t78 §3): giorno 1 100%,
  // dal 2° al 90° 60%, dal 91° 75%. Lavoro domestico con un giorno di congedo già salvato: 0% (02 t81 §2.5)
  const PCT_INAIL=n=>n<=1?1:n<=90?0.6:0.75;
  const pctScritta=v=>{if(typeof v==='number')v=String(v);if(typeof v!=='string'||!/^\s*\d{1,3}([.,]\d+)?\s*$/.test(v))return null;const n=parseFloat(v.replace(',','.'));return n>=0&&n<=100?n:null;};
  const pctAssenza=(lv,cat)=>{if(cat==='congedo'&&tipoRapportoDi(lv)==='dom')return ()=>0;
    const ap=lv&&lv.assPct&&typeof lv.assPct==='object'?lv.assPct:{};const p=pctScritta(ap[cat]);
    if(p!=null)return ()=>p/100;return cat==='infortunio'?PCT_INAIL:()=>0.8;};
  // giorni dal lunedì al venerdì del mese che non sono festivi (anche le feste locali)
  function giorniLavorativi(ym,locali){let n=0;for(let d=1;d<=giorniDelMese(ym);d++){const iso=`${ym}-${pad(d)}`;if(giornoSett(iso)<=5&&!festivo(iso,locali))n++;}return n;}
  // 24c.1 · R-TURNI-1 (04, tornata 29) e D-110: ore di un giorno di assenza (ferie, permesso, malattia, altra assenza
  // pagata o non pagata). Vale il primo valore trovato; "punto" dice da dove viene. Punti 1-4: ore scritte dall'utente.
  function oreAssenza(lv,t,tp,iso){
    const pausa=num(t.pausa)??num(tp&&tp.pausa)??0;
    const dalle=(da,a)=>{const x=toMin(da),y=toMin(a);if(x==null||y==null)return null;let e=y;if(e<=x)e+=1440;return Math.max(0,e-x-pausa)/60;};
    let o=num(t.ore);if(o!=null)return {ore:o,punto:1};                  // 1. ore scritte nel turno
    o=dalle(t.da,t.a);if(o!=null)return {ore:o,punto:2};                 // 2. "dalle–alle" del turno, meno la pausa
    o=tp?num(tp.ore):null;if(o!=null)return {ore:o,punto:3};             // 3. ore del tipo
    o=tp?dalle(tp.da,tp.a):null;if(o!=null)return {ore:o,punto:4};       // 4. "dalle–alle" del tipo, meno la pausa
    if(lv.modo!=='turni'){const p=previsto(lv,iso);return {ore:p?p.min/60:0,punto:5};} // 5. orario fisso: l'orario previsto del giorno
    o=num(lv.oreGiorno);if(o!=null&&o>0)return {ore:o,punto:6};          // 6. turni: "Ore di una giornata" del lavoro
    const om=num(lv.oreMese);if(om!=null&&om>0){const g=giorniLavorativi(iso.slice(0,7),parseLocali(lv.locali));if(g)return {ore:r2(om/g),punto:7};} // 7. ore al mese ÷ giorni lavorativi
    return {ore:0,punto:8};                                               // 8. niente: 0 ore e avviso nella pagina del mese
  }

  // voci di un giorno: turni scritti + (se orario fisso) l'orario previsto quando non è sostituito
  function vociGiorno(lv,turniGiorno,iso){
    const loc=parseLocali(lv.locali),fest=festivo(iso,loc);
    const pv=fest?null:previsto(lv,iso);
    const voci=[];
    for(const t of turniGiorno){
      const tp=tipoDi(lv,t.tipo);const cat=tp?tp.cat:'lavoro';
      const da=t.da!=null&&t.da!==''?t.da:tp?.da,a=t.a!=null&&t.a!==''?t.a:tp?.a;
      const pausa=num(t.pausa)??num(tp?.pausa)??0;const ore=num(t.ore)??num(tp?.ore);
      const ass=PAGATE.includes(cat)||cat==='nonretr'?oreAssenza(lv,t,tp,iso):null;
      voci.push({id:t.id,avrei:!!t.avrei,tipo:tp,nome:tp?tp.nome:'Turno',sigla:tp?.sigla||'',colore:tp?.colore||lv.colore,cat,da:toMin(da),a:toMin(a),daS:da||'',aS:a||'',pausa,ore,ass,aggiunta:!!tp?.aggiunta,nota:t.nota||''});
    }
    // un'assenza di poche ore scritte (es. permesso di 2 ore, o "dalle 08 alle 10") non toglie tutto l'orario del giorno: lo riduce
    const parziale=v=>pv&&v.ass&&v.ass.punto<=4&&v.ass.ore*60<pv.min;
    const sostituisce=voci.some(v=>!v.aggiunta&&!parziale(v));
    if(pv&&!sostituisce)voci.unshift({id:null,implicito:true,nome:'Orario',sigla:'',colore:lv.colore,cat:'lavoro',da:pv.da,a:pv.a,daS:(lv.settimana[giornoSett(iso)]||{}).da,aS:(lv.settimana[giornoSett(iso)]||{}).a,pausa:pv.pausa,ore:null});
    // 24c.42 · D-188 n. 15 (domande 9 e 45 A): a orario fisso le ferie senza ore scritte in un giorno di festa o senza orario
    // (sabato, domenica) valgono 0: non scalano il saldo e non si pagano (la festa resta pagata come festa)
    if(lv.modo!=='turni'&&!pv)for(const v of voci)if(v.cat==='ferie'&&v.ass&&v.ass.punto===5)v.ass=Object.assign({},v.ass,{ore:0,zero:true,senzaLavoro:true});
    // D-110 punto 2 (lavoro a turni): un'assenza senza ore scritte vale la giornata intera e i turni di lavoro di quel giorno non contano
    const senza=lv.modo==='turni'?voci.filter(v=>v.ass&&v.ass.punto>=6):[];
    // 24c.26 (D-209): «Lavoro chiuso» va sopra i turni del giorno (non li cancella più): i turni di lavoro sotto non contano, a turni e a orario fisso
    const chiusi=voci.filter(v=>v.cat==='chiuso');
    const annulla=senza.length>0||chiusi.length>0;
    // D-114 (04, tornata 30, decisione 1 A): una giornata sola per lavoro e per giorno. Le ore scritte delle altre assenze restano;
    // le assenze senza ore si prendono il resto (mai meno di 0) nell'ordine di 04 (tornata 31 §1a): malattia → ferie → permesso →
    // altra assenza pagata → assenza non pagata (le pagate prima: un'unione di telefoni non toglie soldi dalla stima); le seguenti valgono 0
    if(senza.length){
      const scritte=voci.filter(v=>v.ass&&v.ass.punto<=4).reduce((a,v)=>a+v.ass.ore,0);let resto=Math.max(0,r2(senza[0].ass.ore-scritte));
      const ORDINE={malattia:0,infortunio:0.1,maternita:0.2,congedo:0.3,ferie:1,permesso:2,retribuita:3,bancaore:2.5,cassa:3.5,chiuso:4,nonretr:5};
      for(const v of senza.slice().sort((a,b)=>ORDINE[a.cat]-ORDINE[b.cat])){const o=resto;resto=0;v.ass=Object.assign({},v.ass,{ore:o,zero:o===0&&v.ass.punto!==8});}
    }
    // 24c.6 (T3 di 04, D-114 anche a orario fisso): due o più assenze senza ore nello stesso giorno (es. dall'unione di due telefoni)
    // valgono una giornata sola: la tiene la prima nell'ordine di D-114, le altre valgono 0. Una sola assenza resta com'era.
    if(lv.modo!=='turni'){const gior=voci.filter(v=>v.ass&&v.ass.punto===5);
      if(gior.length>1){const ORDINE={malattia:0,infortunio:0.1,maternita:0.2,congedo:0.3,ferie:1,permesso:2,retribuita:3,bancaore:2.5,cassa:3.5,chiuso:4,nonretr:5};
        gior.sort((a,b)=>ORDINE[a.cat]-ORDINE[b.cat]).slice(1).forEach(v=>{v.ass=Object.assign({},v.ass,{ore:0,zero:true});});}}
    // 24c.26 (D-209): il giorno chiuso conta (pagato, o tolto con la paga mensile) solo se quel giorno avresti lavorato: a orario fisso
    // se il giorno ha un orario nella settimana del lavoro, a turni se c'è un turno di lavoro segnato. Altrimenti vale 0 (ore e giornata).
    // I turni di lavoro sotto restano nei dati (togliendo il lavoro chiuso tornano) e si segnano con sottoChiuso: calendario e Google
    // Calendar non li mostrano. Le feste seguono le regole di prima (previsto() non guarda le feste, come per le ferie).
    if(chiusi.length){const lav=voci.filter(v=>LAVORO.includes(v.cat));lav.forEach(v=>{v.sottoChiuso=true;});
      // 24c.29 (04 t72 R-LC-1): un turno «in aggiunta» (straordinario) non dice che quel giorno avresti lavorato;
      // D-216: a turni conta anche un'assenza pagata sostituita dal lavoro chiuso (segno avrei sulla voce del chiuso)
      const avresti=lv.modo==='turni'?lav.some(v=>!v.aggiunta)||chiusi.some(v=>v.avrei):!!previsto(lv,iso);
      if(!avresti)chiusi.forEach(v=>{v.ass=Object.assign({},v.ass,{ore:0,zero:true,senzaLavoro:true});});}
    return {voci,fest,previsto:pv,annulla};
  }

  // 24c.3 (R-MAGG-1 punto 3): un turno con l'orario diviso in pezzi; a orario fisso le parti fuori dall'orario previsto sono "fuori".
  // La pausa si toglie prima dalla parte dentro l'orario, poi dalle altre.
  function pezziTurno(s,e,pausa,pv){
    if(!pv)return [{s,e,min:Math.max(0,e-s-pausa),fuori:false}];
    const P=[];const a=Math.max(s,Math.min(e,pv.da)),b=Math.min(e,Math.max(s,pv.a));
    if(a>s)P.push({s,e:a,fuori:true});if(b>a)P.push({s:a,e:b,fuori:false});if(e>b)P.push({s:b,e,fuori:true});
    let p=pausa;for(const x of P.slice().sort((x,y)=>x.fuori-y.fuori)){const t=Math.min(p,x.e-x.s);x.min=x.e-x.s-t;p-=t;}
    return P;
  }
  // ================= 24c.34 · «Malattia pagata: Solo la parte INPS» (D-222 punto 1, regole R-MAL-1…6 di 04) =================
  // lv.assPagate.malattia: false = «No», 'inps' = «Solo la parte INPS», il resto = «Sì, tutta» (D-117: nessuna migrazione;
  // assenzaPagata legge 'inps' come pagata, quindi una versione vecchia vede «Sì» e le cifre di prima)
  // 24c.35: «Solo la parte INPS» vale solo per Dipendente e Apprendista; con gli altri tipi un 'inps' salvato conta come «Sì, tutta» (02 t78 §2.1)
  const malattiaInps=lv=>!!(lv&&lv.assPagate&&typeof lv.assPagate==='object'&&lv.assPagate.malattia==='inps')&&conInps(tipoRapportoDi(lv));
  // R-MAL-2 · quota INPS del giorno n dell'episodio: 1-3 carenza, 4-20 50%, 21-180 66,66%, oltre 180 niente
  // 24c.35 (04 t81 §1.1, D-227 n. 18): bar, ristoranti, alberghi 80% dal 4° giorno; spettacolo 60% dal 4° al 20°, 80% dal 21°
  const PCT_SETT={gen:n=>n<=3?0:n<=20?0.5:n<=180?0.6666:0,pe:n=>n<=3?0:n<=180?0.8:0,spet:n=>n<=3?0:n<=20?0.6:n<=180?0.8:0};
  const PCT_MAL=PCT_SETT.gen;
  const MAL_GIRO=400; // giorni guardati prima e dopo il mese per trovare l'inizio e la fine di un episodio (oltre i 180 giorni pagati)
  const isoPiu=(iso,n)=>{const d=new Date(Date.UTC(+iso.slice(0,4),+iso.slice(5,7)-1,+iso.slice(8,10)+n));return d.toISOString().slice(0,10);};
  const giorniTra=(a,b)=>Math.round((Date.UTC(+b.slice(0,4),+b.slice(5,7)-1,+b.slice(8,10))-Date.UTC(+a.slice(0,4),+a.slice(5,7)-1,+a.slice(8,10)))/864e5);
  // R-MAL-1 · com'è un giorno per l'episodio: M malattia, W lavoro vero (orario previsto o turno di lavoro non sostituito),
  // A un'altra assenza (spezza l'episodio), N giorno in cui non avresti lavorato (fine settimana, festa, senza turno: non spezza)
  // 24c.37: lo stesso per gli episodi di infortunio, maternità e congedo (cat): le altre assenze spezzano l'episodio
  function statoMalattia(lv,L,iso,cat='malattia'){const G=vociGiorno(lv,L,iso);
    if(G.voci.some(v=>v.cat===cat))return 'M';
    if(G.voci.some(v=>v.implicito||LAVORO.includes(v.cat)&&!G.annulla&&!v.sottoChiuso))return 'W';
    if(G.voci.some(v=>PAGATE.includes(v.cat)||v.cat==='nonretr'))return 'A';
    return 'N';}
  // giorni degli episodi di malattia che cadono nel mese ym, ognuno con il suo numero n (contato nel calendario dal primo giorno
  // dell'episodio, anche nel mese prima). I giorni N in mezzo sono dell'episodio solo se dopo arriva un altro giorno di malattia.
  function episodiMalattia(lv,turni,ym,cat='malattia'){
    const per={};for(const t of turni)if(t&&!t.deleted&&dataOk(t.data))(per[t.data]=per[t.data]||[]).push(t);
    const memo={};const st=iso=>memo[iso]||(memo[iso]=per[iso]?statoMalattia(lv,per[iso],iso,cat):statoMalattia(lv,[],iso,cat));
    const primo=`${ym}-01`,ultimo=`${ym}-${pad(giorniDelMese(ym))}`;
    let c=false;for(let d=primo;d<=ultimo;d=isoPiu(d,1))if(per[d]&&st(d)==='M'){c=true;break;}
    if(!c)return null;
    // inizio dell'episodio che contiene il giorno di malattia m
    const inizio=m=>{let s=m;for(let d=isoPiu(m,-1),i=0;i<MAL_GIRO;d=isoPiu(d,-1),i++){const x=st(d);if(x==='M')s=d;else if(x!=='N')break;}return s;};
    let cur=null;
    for(let d=isoPiu(primo,-1),i=0;i<MAL_GIRO;d=isoPiu(d,-1),i++){const x=st(d);if(x==='M'){cur=inizio(d);break;}if(x!=='N')break;}
    const giorni=[],episodi=new Set();let attesa=[];
    // 24c.38 (decisione M, 04 t82 §2 a): un infortunio che ricomincia entro 30 giorni dalla fine del precedente è una ricaduta: il conto
    // dei giorni continua (niente nuovo 1° giorno al 100%, i giorni già fatti contano per arrivare al 91°). Oltre 30 giorni riparte
    const offM={};const off=s0=>{if(cat!=='infortunio')return 0;if(offM[s0]!=null)return offM[s0];let o=0,c=s0;
      for(let k=0;k<24;k++){let e=null;for(let d=isoPiu(c,-1),i=0;i<=30;d=isoPiu(d,-1),i++)if(st(d)==='M'){e=d;break;}
        if(!e)break;const s2=inizio(e);o+=giorniTra(s2,e)+1;c=s2;}
      return offM[s0]=o;};
    const tieni=(d,mal)=>{giorni.push({data:d,n:giorniTra(cur,d)+1+off(cur),mal,ep:cur});episodi.add(cur);};
    for(let d=primo;d<=ultimo;d=isoPiu(d,1)){const x=st(d);
      if(x==='M'){if(!cur)cur=d;for(const a of attesa)tieni(a,false);attesa=[];tieni(d,true);}
      else if(x==='N'){if(cur)attesa.push(d);}
      else{cur=null;attesa=[];}}
    if(cur&&attesa.length)for(let d=isoPiu(ultimo,1),i=0;i<MAL_GIRO;d=isoPiu(d,1),i++){const x=st(d);if(x==='M'){for(const a of attesa)tieni(a,false);break;}if(x!=='N')break;}
    giorni.sort((a,b)=>a.data<b.data?-1:1);
    return {giorni,episodi:new Set(giorni.filter(g=>g.mal).map(g=>g.ep)).size};
  }

  // 24c.38 · R-CIG (04 t82 §1.2-1.3): cassa integrazione di un mese con «ore» in cassa. Paga oraria globale = paga oraria × (12 + mensilità
  // in più) ÷ 12; lordo = il più basso fra 80% × ore × paga globale e il massimale × ore ÷ ore del contratto nel mese. Netto: meno 5,84%;
  // al massimale il netto della circolare × ore ÷ ore del contratto. Ore del contratto: con la paga mensile il divisore (168 di partenza);
  // con la paga oraria o a giornata le «ore al mese» del lavoro, altrimenti le ore della settimana × 52 ÷ 12, altrimenti 40 ore (173,33)
  function oreContratto(lv){const P=lv.paga||{};if(P.tipo==='mensile')return num(P.divisore)>0?num(P.divisore):168;
    if(num(lv.oreMese)>0)return num(lv.oreMese);
    let sett=0;if(lv.modo==='fisso')for(const s of Object.values(lv.settimana||{})){if(!s)continue;const a=toMin(s.da),b=toMin(s.a);if(a==null||b==null)continue;sett+=Math.max(0,(b<=a?b+1440:b)-a-(num(s.pausa)||0))/60;}
    return (sett>0&&sett<=168?sett:40)*52/12;}
  // Al massimo le ore del contratto nel mese (03 t82 C3): un mese intero in cassa con 22 giorni da 8 ore vale 168 ore, non 176
  function cassaMese(lv,ore,y){const h=oraria(lv);if(h==null||!(ore>0)||!conInps(tipoRapportoDi(lv)))return null;
    const MS=mensilitaDi(lv);const n=MS?(MS.t13?1:0)+(MS.m14?MS.fraz:0):0;const V=cigAnno(y),oc=oreContratto(lv);ore=Math.min(ore,oc);
    const l80=0.8*ore*h*(12+n)/12,maxR=V.max*ore/oc,alMax=maxR<l80;
    const lordo=rs(alMax?maxR:l80),netto=alMax?rs(V.netto*ore/oc):rs(lordo*(1-V.rid/100));
    return {ore:r2(ore),lordo,netto,alMax,piena:rs(ore*h),tolto:rs(ore*h-netto),oreContratto:r2(oc)};}
  // calcolo di un mese. turni = tutti i turni del lavoro (non eliminati)
  // 24c.41 · D-188 n. 4: le parti di [s,e] non coperte dagli intervalli già contati nello stesso giorno
  function scoperti(s,e,cop){let U=[[s,e]];
    for(const [a,b] of cop){const N=[];for(const [x,y] of U){if(b<=x||a>=y){N.push([x,y]);continue;}if(a>x)N.push([x,a]);if(b<y)N.push([b,y]);}U=N;}
    return U;}
  function calcolaMese0(lv,turni,ym){
    const h=oraria(lv),P=lv.magg||{};const pS=pct(P.stra),pN=pct(P.nott),pF=pct(P.fest),pD=pct(P.dom);
    const pSN=pct(P.straNott),pSF=pct(P.straFest);const speciali=pSN!=null||pSF!=null; // 24c.3 · D-120, R-MAGG-1 (04, tornata 33 §3)
    const tipoPaga=(lv.paga||{}).tipo;const festePag=!!lv.festePagate&&(tipoPaga==='oraria'||tipoPaga==='giornaliera'); // 24c.3 · D-121, R-FESTE-1 (§4)
    let straPay=0,exN=0,exF=0,exD=0,festeGg=0;const straG=new Map(); // 24c.39: minuti di straordinario per percentuale (banca ore)
    const perData={};for(const t of turni)if(t&&dataOk(t.data)&&t.data.startsWith(ym))(perData[t.data]=perData[t.data]||[]).push(t);
    const T={giorniPag:0,giorniLav:0,lav:0,ord:0,stra:0,nott:0,fest:0,dom:0,pagate:0,ferie:0,ferieOre:0,perm:0,mal:0,chiuso:0,nonretr:0,cassa:0,cassaLav:0,banca:0,variab:0,senzaOre:0,straNott:0,straFest:0,festePag:0};
    const giorni=[];let cum=0;const soglia=lv.modo==='turni'?num(lv.oreMese):null;
    const malG={}; // 24c.34: per giorno, ore di malattia pagate e se la giornata (paga a giornata) è contata dalla malattia
    const enteG={infortunio:{},maternita:{},congedo:{}}; // 24c.37: lo stesso per i tre tipi nuovi
    for(let d=1;d<=giorniDelMese(ym);d++){
      const iso=`${ym}-${pad(d)}`;const G=vociGiorno(lv,(perData[iso]||[]).filter(t=>!t.deleted),iso);
      let W=0,N=0,PG=0,senzaOre=false,malOre=0,malGg=false,cassaO=0;const enteO={},enteGg={};const pvMin=G.previsto?G.previsto.min:0;
      // 24c.35 · D-229 (MAL-8): a giornata con orario fisso, un giorno di malattia senza orario non vale una giornata, né con «Sì» né con «Solo la parte INPS» (R-MAL-3)
      const malSenzaOrario=tipoPaga==='giornaliera'&&lv.modo==='fisso'&&!G.previsto;
      const assParz=G.voci.filter(v=>v.ass&&v.ass.punto<=4).reduce((a,v)=>a+v.ass.ore*60,0);
      const coperti=[]; // 24c.41: intervalli del giorno già contati (D-188 n. 4)
      const pezzi=[]; // 24c.3 (R-MAGG-1 punto 3): pezzi di lavoro del giorno, per sapere quali minuti sono straordinario e se sono di notte
      for(const v of G.voci){
        if(v.implicito){const m=Math.max(0,pvMin-assParz);N+=Math.min(m,minNotte(lv,v.da,v.a));v.min=m;W+=m;pezzi.push({s:v.da,e:v.a,min:m,fuori:false});coperti.push([v.da,v.a]);continue;}
        if(LAVORO.includes(v.cat)){
          if(G.annulla){v.min=0;v.annullato=true;continue;} // D-110: c'è un'assenza della giornata intera
          let m=0;
          if(v.da!=null&&v.a!=null){let e=v.a;if(e<=v.da)e+=1440;const U=scoperti(v.da,e,coperti);coperti.push([v.da,e]);
            if(U.length===1&&U[0][0]===v.da&&U[0][1]===e){m=Math.max(0,e-v.da-(v.pausa||0));N+=Math.min(m,minNotte(lv,v.da,e));pezzi.push(...pezziTurno(v.da,e,v.pausa||0,lv.modo==='fisso'?G.previsto:null));}
            else{ // D-188 n. 4 (domanda 102): le ore in comune con un turno già contato nello stesso giorno contano una volta
              let p=v.pausa||0;for(const [a,b] of U){const t=Math.min(p,b-a);p-=t;const mm=b-a-t;m+=mm;N+=Math.min(mm,minNotte(lv,a,b));pezzi.push(...pezziTurno(a,b,t,lv.modo==='fisso'?G.previsto:null));}
              v.comune=true;}}
          else if(v.ore!=null){m=v.ore*60;pezzi.push({s:null,e:null,min:m,fuori:lv.modo==='fisso'&&!!v.aggiunta});}
          if(v.cat==='variabile')T.variab+=m/60;
          v.min=m;W+=m;
        } else if(PAGATE.includes(v.cat)||v.cat==='nonretr'){
          // ore dell'assenza: R-TURNI-1 (oreAssenza)
          const o=v.ass.ore;v.min=o*60;if(v.ass.punto===8)senzaOre=true;
          // D-202: un'assenza che il lavoro non paga vale come «Assenza non pagata» (niente giornata né ore pagate); il turno del giorno
          // resta sostituito (D-110) e il saldo di ferie e permessi scende lo stesso (saldi() conta i giorni, non i soldi)
          if(v.cat==='cassa'){if(conInps(tipoRapportoDi(lv))){T.cassa+=o;cassaO+=o;}else T.nonretr+=o;} // 24c.38: ore in cassa; per gli altri rapporti non pagate
          else if(v.cat==='nonretr'||!assenzaPagata(lv,v.cat))T.nonretr+=o;else{T.pagate+=o;if(v.cat==='bancaore')T.banca+=o; /* 24c.39: ore usate dalla banca ore */if(v.cat==='malattia'){malOre+=o;if(!v.ass.zero&&!malSenzaOrario){malGg=true;PG++;}}
            else if(ENTE.includes(v.cat)){enteO[v.cat]=(enteO[v.cat]||0)+o;if(!v.ass.zero&&!malSenzaOrario){enteGg[v.cat]=true;PG++;}} // 24c.37: come la malattia
            else if(!v.ass.zero)PG++;}
          if(v.cat==='ferie'&&!v.ass.zero){T.ferie+=1;T.ferieOre+=o;}if(v.cat==='permesso')T.perm+=o;if(v.cat==='malattia')T.mal+=o;if(v.cat==='chiuso'&&!v.ass.zero)T.chiuso+=1;
        }
      }
      let S=0;
      if(lv.modo==='fisso')S=Math.max(0,W-pvMin);
      else if(soglia!=null){const resto=Math.max(0,soglia*60-cum);S=Math.max(0,W-resto);}
      cum+=W;
      // R-FESTE-1: festa in settimana non lavorata, pagata se il lavoro lo dice (solo paga oraria e a giornata)
      // 24c.29 (04 t72 LC-2b): una festa con un lavoro chiuso pagato che conta vale una giornata sola, non due; se il chiuso non è pagato la festa resta
      if(festePag&&G.fest&&W===0&&!(assenzaPagata(lv,'chiuso')&&G.voci.some(v=>v.cat==='chiuso'&&v.ass&&!v.ass.zero))){
        let oreF=null;
        if(lv.modo==='fisso'){const pf=previsto(lv,iso);if(pf)oreF=pf.min/60;}               // le ore dell'orario di quel giorno della settimana
        else if(giornoSett(iso)<=5){const o=oreAssenza(lv,{},null,iso);oreF=o.ore;if(o.punto===8)senzaOre=true;} // turni: punti 6-8 di R-TURNI-1
        if(oreF!=null){T.festePag+=oreF;festeGg++;}
      }
      if(senzaOre)T.senzaOre++; // giorni con un'assenza contata 0 ore (punto 8): avviso nella pagina del mese
      if(W>0)T.giorniLav++;else if(PG)T.giorniPag++;
      if(W>0&&cassaO>0)T.cassaLav+=cassaO; // 24c.38: a giornata, il giorno lavorato in parte perde le ore in cassa
      if(malOre>0||malGg)malG[iso]={ore:malOre,giorno:W===0&&malGg,orario:lv.modo==='turni'||!!G.previsto}; // R-MAL-3: a orario fisso conta solo un giorno con l'orario
      for(const c of ENTE)if(enteO[c]>0||enteGg[c])enteG[c][iso]={ore:enteO[c]||0,giorno:W===0&&!!enteGg[c],orario:lv.modo==='turni'||!!G.previsto};
      T.lav+=W/60;T.stra+=S/60;T.ord+=(W-S)/60;T.nott+=N/60;
      if(G.fest&&W)T.fest+=W/60;else if(giornoSett(iso)===7&&W)T.dom+=W/60;
      // R-MAGG-1: minuti di straordinario di notte (SN) e nei giorni di festa o di domenica
      if(S>0){
        const fuoriPrima=lv.modo==='fisso';const fine=p=>p.e==null?-Infinity:p.e;
        const ordine=pezzi.slice().sort((a,b)=>fuoriPrima&&a.fuori!==b.fuori?(a.fuori?-1:1):fine(b)-fine(a));
        let resto=S,SN=0;for(const p of ordine){const k=Math.min(resto,p.min);if(k<=0)continue;if(p.s!=null)SN+=Math.min(k,minNotte(lv,Math.max(p.s,p.e-k),p.e));resto-=k;}
        SN=Math.min(SN,N,S);const fsd=G.fest?'f':giornoSett(iso)===7?'d':'';
        T.straNott+=SN/60;if(fsd)T.straFest+=S/60;
        const esclF=m=>{if(fsd==='f')exF+=m;else if(fsd==='d')exD+=m;};
        let rA=pS||0,rB=pS||0; // rA: straordinario di notte, rB: straordinario di giorno
        if(fsd&&pSN!=null&&pSF!=null){rA=Math.max(pSN,pSF);exN+=SN;esclF(SN);}
        else if(pSN!=null){rA=pSN;exN+=SN;}
        else if(fsd&&pSF!=null){rA=pSF;esclF(SN);}
        if(fsd&&pSF!=null){rB=pSF;esclF(S-SN);}
        straPay+=SN*(1+rA)+(S-SN)*(1+rB);
        if(speciali){straG.set(rA,(straG.get(rA)||0)+SN);straG.set(rB,(straG.get(rB)||0)+S-SN);}
      }
      if(S>0&&!speciali)straG.set(pS||0,(straG.get(pS||0)||0)+S);
      giorni.push({data:iso,fest:G.fest,voci:G.voci,min:W,stra:S});
    }
    // soldi (solo se c'è la paga)
    const E={base:0,stra:0,nott:0,fest:0,dom:0};let lordo=null,malInps=null,assEnte=null,cassa=null;
    if(h!=null){
      if(lv.paga.tipo==='mensile')E.base=Math.max(0,num(lv.paga.importo)-(T.nonretr+Math.min(T.cassa,oreContratto(lv)))*h); // 24c.38: le ore in cassa non le paga il datore
      else if(lv.paga.tipo==='giornaliera')E.base=Math.max(0,(T.giorniLav+T.giorniPag)*num(lv.paga.importo)-T.cassaLav*h); // a giornata: ogni giorno lavorato o pagato vale la paga giornaliera
      else E.base=(T.ord+T.pagate)*h;
      if(festePag){if(tipoPaga==='giornaliera')E.base+=festeGg*num(lv.paga.importo);else E.base+=T.festePag*h;} // R-FESTE-1 punto 5
      if(!speciali){E.stra=T.stra*h*(1+(pS||0));E.nott=T.nott*h*(pN||0);E.fest=T.fest*h*(pF||0);E.dom=T.dom*h*(pD||0);} // campi vuoti: come prima
      else{E.stra=straPay/60*h;E.nott=Math.max(0,T.nott-exN/60)*h*(pN||0);E.fest=Math.max(0,T.fest-exF/60)*h*(pF||0);E.dom=Math.max(0,T.dom-exD/60)*h*(pD||0);}
      // 24c.39 · R-BO §1.1: «In banca ore» lo straordinario non si paga nel mese; «…con la maggiorazione in busta» solo la percentuale
      const bm0=boDi(lv).modo;if(bm0!=='mese'&&T.stra>0)E.stra=bm0==='banca'?0:[...straG].reduce((a,[r,m])=>a+m/60*h*r,0);
      // 24c.34 · R-MAL-3/4/5: con «Solo la parte INPS» la stima toglie la parte della malattia che l'INPS non paga.
      // Si calcola senza arrotondare giorno per giorno e si arrotonda una volta sola il totale del mese (metà verso l'alto)
      if(malattiaInps(lv)){const EP=episodiMalattia(lv,turni,ym);const PM=PCT_SETT[settoreDi(lv)];
        if(EP){let tolto=0;const imp=num(lv.paga.importo);
          if(lv.paga.tipo==='mensile'){const g30=imp/30;
            const T30=EP.giorni.length*g30,TNo=T.mal*h,I=EP.giorni.reduce((a,g)=>a+g30*PM(g.n),0);
            tolto=Math.max(0,Math.min(T30,TNo)-I);}
          else for(const g of EP.giorni){const x=g.mal&&malG[g.data];if(!x)continue;
            tolto+=(lv.paga.tipo==='giornaliera'?(x.giorno?imp:0):x.ore*h)*(1-(x.orario?PM(g.n):0));}
          tolto=rs(tolto);E.base=Math.max(0,E.base-tolto);
          malInps={giorni:EP.giorni.filter(g=>g.mal).length,episodi:EP.episodi,tolto,settore:settoreDi(lv)};}}
      // 24c.37 · R-MAP-3 (04): infortunio, maternità e congedo parentale pagati al «… %» (stesso percorso della malattia «Solo la
      // parte INPS», senza carenza). Paga mensile: per ogni giorno di calendario dell'episodio (1 − %) × paga ÷ 30, al massimo 30 giorni
      // nel mese (un mese intero vale 30 giorni anche se ne ha 31: 04 C1). Paga oraria e a giornata: solo i giorni con turno o orario,
      // ore × paga oraria (o la giornata) × (1 − %). Un arrotondamento solo per tipo. Il tipo non pagato (collaborazioni) va già in nonretr
      for(const c of ENTE){if(!assenzaPagata(lv,c))continue;const EP=episodiMalattia(lv,turni,ym,c);if(!EP)continue;
        const PC=pctAssenza(lv,c),imp=num(lv.paga.importo);let tolto=0;
        if(lv.paga.tipo==='mensile'){const g30=imp/30;tolto=EP.giorni.reduce((a,g)=>a+g30*(1-PC(g.n)),0);if(EP.giorni.length>30)tolto=tolto*30/EP.giorni.length;}
        else for(const g of EP.giorni){const x=g.mal&&enteG[c][g.data];if(!x||!x.orario)continue;
          tolto+=(lv.paga.tipo==='giornaliera'?(x.giorno?imp:0):x.ore*h)*(1-PC(g.n));}
        tolto=rs(tolto);E.base=Math.max(0,E.base-tolto);
        const scritta=pctScritta(lv.assPct&&typeof lv.assPct==='object'?lv.assPct[c]:null);
        (assEnte||(assEnte={}))[c]={giorni:EP.giorni.filter(g=>g.mal).length,tolto,pct:c==='congedo'&&tipoRapportoDi(lv)==='dom'?0:scritta!=null?scritta:c==='infortunio'?null:80};}
      for(const k in E)E[k]=r2(E[k]);lordo=r2(E.base+E.stra+E.nott+E.fest+E.dom);
      if(T.cassa>0)cassa=cassaMese(lv,T.cassa,+ym.slice(0,4)); // 24c.38: a parte, non entra nel lordo del datore
    }
    for(const k in T)T[k]=Math.round(T[k]*100)/100;
    // 24c.39: gruppi di ore per la banca ore (con la loro percentuale; 0 se la maggiorazione è già pagata nel mese)
    const bmo=boDi(lv).modo;const bo={modo:bmo,usate:T.banca,gruppi:bmo==='mese'?[]:[...straG].filter(([,m])=>m>0).map(([r,m])=>({pct:bmo==='magg'?0:r,ore:m/60}))};
    return {ym,T,E,lordo,malInps,assEnte,cassa,bo,oraria:h==null?null:r2(h),giorni,magg:{stra:pS,nott:pN,fest:pF,dom:pD,straNott:pSN,straFest:pSF}};
  }

  // ================= 24c.39 · R-BO (04 t83, D-222 parte 7): banca ore =================
  // Dati nel lavoro, lv.bo (codici fissi, 03 t83 B1): modo 'mese' (di partenza, come prima) · 'banca' · 'magg'; scad (ore non usate)
  // 'gen' (a gennaio, di partenza) · 'mesi' (dopo lv.bo.mesi mesi) · 'mano' (solo con «Segna ore pagate»); iniz = ore già in banca
  // (numero finito, al massimo ±2.000, 03 B2) che valgono dal mese inizMese; pag = {mese: ore} segnate con «Segna ore pagate».
  // Valori mancanti o strani (anche da Drive) = valori di partenza. Solo Dipendente e Apprendista: per gli altri 'mese' e niente saldo.
  // Il saldo si calcola, non si salva (03 B2).
  const BO_MAX=2000;
  const oreBo=v=>{const n=num(v);return n!=null&&isFinite(n)&&Math.abs(n)<=BO_MAX?Math.round(n*100)/100:null;};
  function boDi(lv){const b=lv&&lv.bo&&typeof lv.bo==='object'&&!Array.isArray(lv.bo)?lv.bo:{};const ok=conInps(tipoRapportoDi(lv));
    const modo=ok&&['banca','magg'].includes(b.modo)?b.modo:'mese',scad=['mesi','mano'].includes(b.scad)?b.scad:'gen';
    const ms=num(b.mesi);const mesi=ms!=null&&Number.isInteger(ms)&&ms>=1&&ms<=120?ms:12;
    const iniz=ok?oreBo(b.iniz)||0:0,inizMese=ymOk(b.inizMese)?b.inizMese:null;
    const pag={};if(ok&&b.pag&&typeof b.pag==='object'&&!Array.isArray(b.pag))for(const [k,v] of Object.entries(b.pag)){const o=oreBo(v);if(ymOk(k)&&o>0)pag[k]=o;}
    return {modo,scad,mesi,iniz,inizMese,pag,ok};}
  // la banca ore conta solo se c'è qualcosa: scelta, ore di partenza, ore pagate a mano o giorni «Banca ore» (BO11: altrimenti cifre di prima)
  const bancaUsata=(lv,turni)=>{const b=boDi(lv);if(!b.ok)return false;if(b.modo!=='mese'||b.iniz||Object.keys(b.pag).length)return true;
    return (turni||[]).some(t=>t&&!t.deleted&&t.tipo===TIPO_BANCA.id&&(!t.lid||!lv.id||t.lid===lv.id));};
  const BO_CACHE=new WeakMap(); // turni → (lavoro|mese → calcolaMese0): i mesi prima si calcolano una volta per elenco di turni
  function bancaOre(lv,turni,fino){
    if(!ymOk(fino)||!bancaUsata(lv,turni))return null;const b=boDi(lv);const L=Array.isArray(turni)?turni:[];
    let mc=BO_CACHE.get(L);if(!mc){mc=new Map();BO_CACHE.set(L,mc);}const sig=JSON.stringify(lv);
    const calc0=ym=>{const k=sig+'|'+ym;if(!mc.has(k))mc.set(k,calcolaMese0(lv,L,ym));return mc.get(k);};
    const d=dalDi(lv),a=alDi(lv);const aYm=a?a.slice(0,7):null;
    let da=b.inizMese||(d?d.slice(0,7):null);
    if(!da){for(const t of L)if(t&&!t.deleted&&dataOk(t.data)&&(!da||t.data.slice(0,7)<da))da=t.data.slice(0,7);for(const k of Object.keys(b.pag))if(!da||k<da)da=k;}
    if(!da||da>fino)da=fino;
    const h=oraria(lv);const pS=pct((lv.magg||{}).stra);
    let G=[],deb=0;if(b.iniz>0)G.push({ym:da,ore:b.iniz,pct:b.modo==='magg'?0:(pS||0)});else if(b.iniz<0)deb=-b.iniz; // ore di partenza con la % dello straordinario
    const paga=n=>{let ore=0,imp=0;for(const g of G){if(n<=0)break;const k=Math.min(g.ore,n);if(k<=0)continue;g.ore-=k;n-=k;ore+=k;imp+=k*(h||0)*(1+g.pct);}G=G.filter(g=>g.ore>1e-9);return {ore:Math.round(ore*100)/100,imp:rs(imp)};};
    const saldo=()=>Math.round((G.reduce((s,g)=>s+g.ore,0)-deb)*100)/100;
    let out=null;
    for(let ym=da;ym<=fino;ym=addYm(ym,1)){
      if(aYm&&ym>aYm)break;
      const r={ym,dentro:0,usate:0,scadenza:null,richiesta:null,fine:null};
      // 1 · ore scadute: a gennaio quelle dell'anno prima; con «dopo … mesi» quelle fatte N mesi prima (R-BO §1.4)
      if(b.scad==='gen'&&ym.slice(5)==='01'){const n=G.filter(g=>g.ym<ym).reduce((s,g)=>s+g.ore,0);if(n>0)r.scadenza=paga(n);}
      else if(b.scad==='mesi'){const n=G.filter(g=>addYm(g.ym,b.mesi)<=ym).reduce((s,g)=>s+g.ore,0);if(n>0)r.scadenza=paga(n);}
      // 2 · ore di straordinario del mese (prima coprono le ore usate in anticipo); 3 · ore usate, dalle più vecchie
      const M=calc0(ym);
      for(const g of M.bo.gruppi){let o=g.ore;const c=Math.min(o,deb);deb-=c;o-=c;r.dentro+=g.ore;if(o>1e-9)G.push({ym,ore:o,pct:g.pct});}
      let u=M.T.banca||0;r.usate=u;for(const g of G){if(u<=0)break;const k=Math.min(g.ore,u);g.ore-=k;u-=k;}G=G.filter(g=>g.ore>1e-9);deb+=u;
      // 4 · ore pagate a richiesta («Segna ore pagate»), al massimo quelle che ci sono
      if(b.pag[ym])r.richiesta=paga(b.pag[ym]);
      // 5 · ultimo mese del contratto: tutte le ore rimaste (CCNL Turismo art. 11 c. 7)
      if(aYm&&ym===aYm&&saldo()>0)r.fine=paga(Infinity);
      r.dentro=Math.round(r.dentro*100)/100;r.saldo=saldo();
      r.pagate={ore:Math.round(['scadenza','richiesta','fine'].reduce((s,k)=>s+(r[k]?r[k].ore:0),0)*100)/100,imp:rs(['scadenza','richiesta','fine'].reduce((s,k)=>s+(r[k]?r[k].imp:0),0))};
      out=r;}
    return out?Object.assign(out,{modo:b.modo,scad:b.scad,mesi:b.mesi}):null;}
  // calcolaMese con la banca ore: le ore pagate nel mese (scadenza, richiesta, fine del contratto) entrano nel lordo (R-BO §1.5)
  function calcolaMese(lv,turni,ym){const M=calcolaMese0(lv,turni,ym);
    const B=M.lordo!=null&&ymOk(ym)?bancaOre(lv,turni,ym):null;
    if(B&&B.ym===ym){M.bo.mese=B;if(B.pagate.imp>0){M.E.banca=B.pagate.imp;M.lordo=r2(M.lordo+B.pagate.imp);}}
    return M;}

  // 24c.26 (D-208): percentuale delle trattenute scritta a mano nel lavoro; un valore non numerico o fuori 0-100 (da Drive) vale vuoto (come D-077)
  const trattScritte=lv=>{const v=num(lv&&lv.tratt);return v!=null&&isFinite(v)&&v>=0&&v<=100?v:null;};
  // trattenute: quelle scritte nel lavoro, altrimenti dalla busta più recente con lordo e netto
  function trattenute(lv,buste){
    const m=trattScritte(lv);if(m!=null)return {p:m/100,fonte:'impostazione'};
    const b=Object.values(buste||{}).filter(x=>!x.deleted&&numB(x.lordo)>0&&numB(x.netto)>0&&numB(x.netto)<numB(x.lordo)).sort((a,c)=>c.mese.localeCompare(a.mese))[0];
    return b?{p:1-numB(b.netto)/numB(b.lordo),fonte:'busta',mese:b.mese}:null;
  }

  // saldi di ferie e permessi: dall'ultima busta che li riporta, meno quanto usato dopo; altrimenti dalle impostazioni
  function saldi(lv,turni,buste,fino){
    // 24c.1: stessa regola di calcolaMese (R-TURNI-1, D-110, D-114): le ore di ogni assenza si calcolano giorno per giorno
    const usate=(cat,daYm,aYm,ore)=>{const perData={};for(const t of turni){if(!t||t.deleted||!dataOk(t.data))continue;const ym=t.data.slice(0,7);if(ym<=daYm||ym>aYm)continue;(perData[t.data]=perData[t.data]||[]).push(t);}
      // 24c.42 · D-188 n. 15 (domanda 43 A): in giorni, un'assenza con le ore scritte conta la parte della giornata (4 ore su 8 = 0,5)
      const giornata=iso=>{const p=previsto(lv,iso);if(p&&p.min>0)return p.min/60;const g=num(lv.oreGiorno);return g!=null&&g>0?g:null;};
      let n=0;for(const [iso,L] of Object.entries(perData))for(const v of vociGiorno(lv,L,iso).voci){if(!v.ass||!v.tipo||v.cat!==cat)continue;if(ore)n+=v.ass.ore;else if(!v.ass.zero){const g=v.ass.punto<=4?giornata(iso):null;n+=g?Math.min(1,v.ass.ore/g):1;}}
      return Math.round(n*100)/100;};
    const B=Object.values(buste||{}).filter(b=>!b.deleted&&b.mese<=fino).sort((a,c)=>c.mese.localeCompare(a.mese));
    const out={};const y=fino.slice(0,4);
    // 24c.6 (T4 di 04, R-D7): ferie e permessi presi dalla busta restano nell'unità della busta (es. busta in ore, lavoro in giorni)
    // e le assenze dopo si tolgono nella stessa unità; un'unità non valida vale quella del lavoro
    const F=lv.ferie||{};const fOre=F.unita==='ore';
    // 24c.42 · D-188 n. 16 (domanda 26 A, R-D8 di 03): un saldo della busta vale solo se è un numero da −999 a 9.999 con al massimo
    // 2 decimali; altrimenti (file su Drive rovinato) si usa la busta prima o le impostazioni, e la busta più recente col saldo rotto
    // finisce in «controlla» (mese) per il segno «⚠ Controlla i saldi di questa busta». Drive non cambia (R-D6)
    const saldoB=v=>{const n=numB(v);return n!=null&&n>=-999&&n<=9999&&Math.abs(n*100-Math.round(n*100))<1e-6?n:null;};
    const rotto=v=>v!=null&&v!==''&&saldoB(v)==null;
    const rottaDopo=(k,ok)=>{const x=B.find(b=>rotto(b[k]));return x&&(!ok||x.mese>ok.mese)?x.mese:null;};
    const bf=B.find(b=>saldoB(b.ferie)!=null);
    if(bf){const u=unitaOk(bf.unitaFerie)||(fOre?'ore':'giorni');out.ferie={saldo:r2(saldoB(bf.ferie)-usate('ferie',bf.mese,fino,u==='ore')),unita:u,fonte:'busta',mese:bf.mese};}
    else if(num(F.anno)!=null)out.ferie={saldo:r2((num(F.anno)||0)+(num(F.residuo)||0)-usate('ferie',`${y-1}-12`,fino,fOre)),unita:fOre?'ore':'giorni',fonte:'impostazioni'};
    const R=lv.perm||{};const rOre=R.unita!=='giorni';
    const br=B.find(b=>saldoB(b.rol)!=null);
    if(br){const u=unitaOk(br.unitaPerm)||(rOre?'ore':'giorni');out.rol={saldo:r2(saldoB(br.rol)-usate('permesso',br.mese,fino,u==='ore')),unita:u,fonte:'busta',mese:br.mese};}
    else if(num(R.anno)!=null)out.rol={saldo:r2((num(R.anno)||0)-usate('permesso',`${y-1}-12`,fino,rOre)),unita:rOre?'ore':'giorni',fonte:'impostazioni'};
    const bx=B.find(b=>saldoB(b.exfest)!=null);
    if(bx)out.exfest={saldo:saldoB(bx.exfest),unita:unitaOk(bx.unitaPerm)||(rOre?'ore':'giorni'),fonte:'busta',mese:bx.mese};
    const rc=[rottaDopo('ferie',bf),rottaDopo('rol',br),rottaDopo('exfest',bx)].filter(Boolean).sort().pop();if(rc)out.controlla=rc;
    return out;
  }

  // 24c.6 (P1 di 04, come K-1/K-3 della pensione): controlli della busta, solo avvisi e mai correzioni.
  // Netto più alto del lordo (KB15) prima; poi lordo − trattenute diverso dal netto di più di 1 € (KB13; KB14 entro 1 € senza avviso).
  // Testi provvisori (02). eur = come scrivere gli importi.
  function controlloBusta(lordo,trattenute,netto,eur){const l=numB(lordo),t=numB(trattenute),n=numB(netto);const e=eur||(v=>String(v));
    if(l!=null&&n!=null&&n>l)return {tipo:'netto',testo:'Il netto non può essere più alto del lordo: controlla i valori.'};
    if(l!=null&&t!=null&&n!=null&&Math.abs(r2(l-t)-n)>1)return {tipo:'conti',testo:`Lordo − trattenute = ${e(r2(l-t))}, ma il netto è ${e(n)}. Controlla i valori.`};
    return null;}


  // ================= 24c.21 · D-187: stipendio previsto calcolato davvero (regole R-SP-1…R-SP-10 di 04, libro SP) =================
  // Un solo calcolo per la pagina del lavoro, «In arrivo», «È entrato» e i mesi futuri del Riepilogo. Senza pagina: riceve turni e
  // buste e restituisce numeri (prove: test/stima-stipendio.spec.js con i casi del libro SP). Il motore delle tasse è quello di
  // pencalc.js (scaglioni IRPEF e valori per anno), caricato dopo questo file: si legge solo quando serve.
  // La busta del mese vince sempre: lo decide chi chiama (propostaLav, pagina del lavoro). Mai nei soldi rimanenti (D-009, D-071).
  // Contratti con tredicesima e quattordicesima (04, tornate 63-65; ⚠ da controllare sul testo dei CCNL prima della v25).
  // m14 = mese della busta con la quattordicesima; meta = metà mensilità; pezzi = regola dei pezzi di mese (libro SP §A.3, tornata 67):
  // 'ge15' = 15 giorni o più contano (lavoro domestico SP-U3, turismo, studi professionali); 'gt15' = più di 15 giorni, i 15 esatti
  // non contano (logistica SP-U2, metalmeccanici SP-U5, pulizie); 'ogni' = ogni pezzo di mese conta (credito, SP-U4).
  // 24c.22: «Credito» separato da «Gomma, grafica, calzature» (04 tornate 66-67; nomi del menu provvisori per 02).
  // Tornata 65: Studi professionali a giugno e Farmacie a luglio (prima erano invertiti).
  // 67 (04, correzioni della prova del 22/12): Commercio e terziario a luglio (con lo stipendio di luglio), non a giugno.
  const CONTRATTI=[
    {id:'commercio',nome:'Commercio e terziario',m14:7,pezzi:'ge15',parole:/commercio|terziario/i},
    {id:'turismo',nome:'Turismo e ristorazione',m14:7,pezzi:'ge15',parole:/turismo|pubblici\s+esercizi/i},
    {id:'pulizie',nome:'Pulizie e multiservizi',m14:7,pezzi:'gt15',parole:/multiservizi|pulizi/i},
    {id:'logistica',nome:'Trasporto merci e logistica',m14:7,pezzi:'gt15',parole:/logistica|trasporto\s+merci/i},
    {id:'vigilanza',nome:'Vigilanza privata',m14:7,pezzi:'ge15',parole:/vigilanza/i},
    {id:'farmacie',nome:'Farmacie private',m14:7,pezzi:'ge15',parole:/\bfarmacie\b/i},
    {id:'studi',nome:'Studi professionali',m14:6,pezzi:'ge15',parole:/studi\s+professionali/i},
    {id:'coopsociali',nome:'Cooperative sociali',m14:6,meta:true,pezzi:'ge15',parole:/cooperative\s+sociali/i},
    {id:'metalmeccanici',nome:'Metalmeccanici',m14:null,pezzi:'gt15',parole:/metalmeccanic/i},
    {id:'credito',nome:'Credito (banche)',m14:null,pezzi:'ogni',parole:/credito|\bABI\b/i},
    {id:'gomma',nome:'Gomma, grafica, calzature',m14:null,pezzi:'gt15',parole:/gomma|grafic|calzatur/i},
    {id:'domestico',nome:'Lavoro domestico',m14:null,pezzi:'ge15',parole:/domestic/i},
    {id:'pubblico',nome:'Pubblico impiego',m14:null,pezzi:'ge15',parole:null}];
  // nome letto dal contratto o dalla busta (D-120) → voce del menu; prima le parole più precise, «commercio/terziario» per ultime
  const ORDINE_PAROLE=['coopsociali','studi','farmacie','vigilanza','logistica','pulizie','turismo','metalmeccanici','credito','gomma','domestico','commercio'];
  function contrattoDaNome(testo){const s=String(testo||'');if(!s.trim())return null;
    for(const id of ORDINE_PAROLE){const c=CONTRATTI.find(x=>x.id===id);if(c.parole&&c.parole.test(s))return id;}return null;}
  // tredicesima e quattordicesima del lavoro (campo «Tredicesima e quattordicesima», D-190 punto 8). Vuoto = nessuna mensilità (D-117).
  // Dati da Drive controllati: solo voci dell'elenco, mese 1-12.
  function mensilitaDi(lv){const m=lv&&lv.mens;if(!m||typeof m!=='object')return null;if(senzaFerie(tipoRapportoDi(lv)))return null; // 24c.35: impostazione salvata ma nascosta
    if(m.c==='altro'){const t13=m.t13==='si';const mm=parseInt(m.m14,10);const m14=m.t14==='si'&&mm>=1&&mm<=12?mm:null;
      return {id:'altro',nome:'Altro contratto',t13,m14,fraz:1,pezzi:'ge15'};}
    const c=CONTRATTI.find(x=>x.id===m.c);if(!c)return null;
    return {id:c.id,nome:c.nome,t13:true,m14:c.m14,fraz:c.meta?0.5:1,pezzi:c.pezzi};}

  // arrotondamento al centesimo «per metà verso l'alto», come i conti di 04 (160,825 → 160,83: con i numeri del computer
  // Math.round darebbe 160,82)
  const rs=v=>{const x=+v||0;return Math.sign(x)*Math.round(+(Math.abs(x)*100).toFixed(6))/100;};
  // IRPEF lorda senza arrotondare l'anno: quella del mese è IRPEF(imponibile × 12) ÷ 12 arrotondata una volta sola
  const irpefGrezza=(R,y)=>{let t=0,prev=0;for(const [lim,al] of PC().valori(y).scaglioni){if(R>prev)t+=(Math.min(R,lim)-prev)*al/100;prev=lim;}return t;};
  const addYm=(ym,n)=>{let y=+ym.slice(0,4),m=+ym.slice(5,7)-1+n;y+=Math.floor(m/12);m=((m%12)+12)%12;return `${y}-${pad(m+1)}`;};
  const ymOk=ym=>typeof ym==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(ym);
  const giorniAnno=y=>((y%4===0&&y%100!==0)||y%400===0)?366:365;
  const msG=iso=>Date.UTC(+iso.slice(0,4),+iso.slice(5,7)-1,+iso.slice(8,10));
  // contratto del lavoro: dal-al (AAAA-MM-GG); senza date vale sempre
  const dalDi=lv=>dataOk(lv.dal)?lv.dal:null,alDi=lv=>dataOk(lv.al)?lv.al:null;
  function giorniIn(lv,da,a){const d0=dalDi(lv),a0=alDi(lv);const s=d0&&d0>da?d0:da,e=a0&&a0<a?a0:a;return s>e?0:Math.round((msG(e)-msG(s))/864e5)+1;}
  const inContratto=(lv,ym)=>{const d=dalDi(lv),a=alDi(lv);return !(d&&ym<d.slice(0,7))&&!(a&&ym>a.slice(0,7));};
  const fineMese=ym=>`${ym}-${pad(giorniDelMese(ym))}`;
  // mesi che maturano la mensilità (04 tornata 63 §1.4, tornate 65-67): mese intero, oppure pezzo di mese secondo il contratto
  function mesiMaturati(lv,daYm,n,pezzi){let k=0;for(let i=0;i<n;i++){const ym=addYm(daYm,i);const gg=giorniIn(lv,ym+'-01',fineMese(ym)),tot=giorniDelMese(ym);
    if(gg===tot||(pezzi==='ogni'?gg>0:pezzi==='gt15'?gg>15:gg>=15))k++;}return k;}
  // paga di un mese per le mensilità: mensile = la paga; oraria = «ore al mese» (o il divisore, 168 di partenza) × paga oraria;
  // a giornata = 26 giornate (⚠ scelta di 01: il divisore delle giornate non è nel lavoro)
  function pagaMensilita(lv){const P=lv.paga||{};const imp=num(P.importo);if(imp==null||!(imp>0))return null;
    if(P.tipo==='mensile')return imp;if(P.tipo==='giornaliera')return imp*26;return imp*(num(lv.oreMese)||num(P.divisore)||168);}
  // mensilità pagate nell'anno y: tredicesima (gennaio-dicembre, a dicembre) e quattordicesima (luglio dell'anno prima - giugno,
  // nel mese del contratto). Con il contratto che finisce prima, la mensilità va nel mese della fine (come il conguaglio, 04 §2.1).
  // 24c.22 (R-SP-7 bis, D-199 punto 8): m14busta = mese in cui la busta dell'anno prima aveva la quattordicesima; vince sul mese
  // dell'elenco solo se il contratto ha la quattordicesima (campo vuoto o contratto senza 14ª: nessuna mensilità, D-195)
  function mensilitaPagate(lv,y,m14busta){const MS=mensilitaDi(lv);const pm=pagaMensilita(lv);if(!MS||pm==null)return [];
    const out=[];const a=alDi(lv),aYm=a?a.slice(0,7):null;
    if(MS.t13){const n=mesiMaturati(lv,`${y}-01`,12,MS.pezzi);let pay=`${y}-12`;if(aYm&&aYm.slice(0,4)===String(y)&&aYm<pay)pay=aYm;
      if(n>0)out.push({tipo:'13',ym:pay,mesi:n,lordo:rs(pm*n/12),meta:false});}
    const m14=MS.m14&&m14busta>=1&&m14busta<=12?m14busta:MS.m14;
    if(m14)for(const py of [y,y+1]){const da=`${py-1}-07`,normale=`${py}-${pad(m14)}`;let pay=normale;if(aYm&&aYm>=da&&aYm<normale)pay=aYm;
      if(pay.slice(0,4)!==String(y))continue;const n=mesiMaturati(lv,da,12,MS.pezzi);
      if(n>0)out.push({tipo:'14',ym:pay,mesi:n,lordo:rs(pm*n/12*MS.fraz),meta:MS.fraz<1});}
    return out;}

  // ---- regole fiscali del lavoro dipendente (04, tornata 62 R-SP-4, correzione della tornata 63; fascicolo FC-4) ----
  // art. 13 c. 1 TUIR, con c. 1.1 (+65 € tra 25.000 e 35.000) e c. 6 (rapporto troncato a 4 decimali)
  const tronca4=x=>Math.floor(x*1e4+1e-9)/1e4;
  function detrArt13(R){let d;if(R<=15000)d=1955;else if(R<=28000)d=1910+1190*tronca4((28000-R)/13000);else if(R<=50000)d=1910*tronca4((50000-R)/22000);else d=0;
    if(R>25000&&R<=35000)d+=65;return rs(d);}
  // ulteriore detrazione L. 207/2024 c. 6
  function ulteriore(R){if(R<=20000)return 0;if(R<=32000)return 1000;if(R<=40000)return rs(1000*(40000-R)/8000);return 0;}
  // somma del cuneo L. 207/2024 c. 4: solo con R fino a 20.000; percentuale dal reddito dell'anno rapportato a 365 giorni (c. 5)
  // trattamento integrativo giusto dell'anno (DL 3/2020 art. 1; 04 tornata 70 §3). Fino a 15.000: 1.200 × g/365 se l'imposta lorda supera
  // le detrazioni art. 13 − 75. Tra 15.000 e 28.000: detrazioni art. 13 c. 1 (senza i +65 del c. 1.1) × g/365 + familiari dell'anno (pf12)
  // − imposta lorda, al massimo 1.200 × g/365. L'ulteriore detrazione (L. 207/2024 c. 6) non conta.
  // 24c.50 · A1 (04 t99 R-A1-5): lordaCon = imposta lorda con le somme al 15% (e le altre sostitutive): solo per vedere se fino a 15.000
  // l'imposta supera la detrazione − 75; la soglia dei 15.000 / 28.000 resta sul reddito senza di loro
  function tiGiusto(R,g,ga,lorda,pf12,lordaCon){const f=ga?g/ga:1;
    if(R<=15000)return (lordaCon!=null?lordaCon:lorda)>detrArt13(R)*f-75?rs(1200*f):0;
    if(R<=28000){const a13=detrArt13(R)-(R>25000?65:0);return rs(Math.min(1200*f,Math.max(0,a13*f+(pf12||0)-lorda)));}
    return 0;}
  function cuneoPerc(R,teorico){if(!(R<=20000))return 0;return teorico<=8500?0.071:teorico<=15000?0.053:0.048;}
  const PC=()=>{const P=g.PenCalc||(typeof window!=='undefined'&&window.PenCalc);if(!P)throw new Error('PenCalc mancante');return P;};
  const mediana=a=>{const s=a.slice().sort((x,y)=>x-y);if(!s.length)return null;const k=s.length>>1;return s.length%2?s[k]:rs((s[k-1]+s[k])/2);};

  // turni del lavoro, buste del lavoro (oggetto o elenco), oggi = 'AAAA-MM-GG'. cache: Map facoltativa (la riusa chi chiama più mesi)
  // 24c.50 · A1 (04 t99 R-A1-1…R-A1-8): imposta del 15% su notti, festivi e domeniche (L. 199/2025 c. 10-11), solo nel 2026, solo
  // Dipendente e Apprendista con datore privato (contratto diverso da «Pubblico impiego»). Risposta del lavoro sost15: 'si', 'no',
  // 'nonso' (o niente) = sì se il reddito 2025 che l'app conosce (r2025) è fino a 40.000, altrimenti la risposta oltre40 ('no' = sì).
  // Una busta del 2026 con l'imposta sostitutiva al 15% vale Sì (R-A1-4). Tetto 1.500 € di imponibile nell'anno
  const TETTO15=1500,ANNO15=2026;
  function applica15(lv,y,B,r2025){if(+y!==ANNO15)return false;const TR=tipoRapportoDi(lv);if(TR!=='dip'&&TR!=='appr')return false;
    if(lv.mens&&lv.mens.c==='pubblico')return false;
    if((B||[]).some(b=>b&&String(b.mese||'').slice(0,4)===String(y)&&numB(b.sostPct)===15&&sostDi(b)>0))return true;
    if(lv.sost15==='si')return true;if(lv.sost15==='no')return false;
    if(typeof r2025==='number'&&isFinite(r2025))return r2025<=40000;return lv.oltre40==='no';}
  // 24c.50 · A2 (D-260, 04 t99 R-A2-1/2): lo stipendio di dicembre y (con la busta e la tredicesima pagate con lui) conta nell'anno y+1
  // se è pagato dopo il 12 gennaio. Con «Lo stesso mese» mai. Vince la data vera di «È entrato» (non dopo oggi; non quella messa dalla
  // domanda del primo avvio della v24, che è solo l'ultimo giorno del mese: stessa updatedAt della risposta); poi la risposta del lavoro
  // (dic12: 'si' = entro il 12, 'no' = dopo, 'varia'); «Varia» o nessuna risposta = anno y, la scelta prudente (Q1 di 04, chiusa da 00).
  // → {dopo, fonte: 'stesso'|'data'|'si'|'no'|'varia'|null, data}
  function dicDopo(lv,y,entrate,oggi){if(!lv||lv.pagaMese==='stesso')return {dopo:false,fonte:'stesso',data:null};
    const E=entrate&&typeof entrate==='object'?entrate:{};const r=E[`lav|${lv.id}|${y}-12`],v24=E['v24|risposta'];
    const ok=r&&r.entrato===true&&typeof r.data==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.data)&&(!oggi||r.data<=String(oggi).slice(0,10))&&
      !(v24&&v24.risposta==='si'&&r.updatedAt!=null&&r.updatedAt===v24.updatedAt);
    if(ok)return {dopo:r.data>`${+y+1}-01-12`,fonte:'data',data:r.data};
    const d=['si','no','varia'].includes(lv.dic12)?lv.dic12:null;return {dopo:d==='no',fonte:d,data:null};}
  function contesto(lv,{turni,buste,oggi,cache,r2025,entrate}){
    const C=cache||new Map();const key=k=>'sp|'+(lv.id||'')+'|'+k;const memo=(k,f)=>{const kk=key(k);if(C.has(kk))return C.get(kk);const v=f();C.set(kk,v);return v;};
    const B=(Array.isArray(buste)?buste:Object.values(buste||{})).filter(b=>b&&!b.deleted&&ymOk(b.mese)&&numB(b.lordo)>0&&numB(b.netto)>0);
    const bustaDi=ym=>B.find(b=>b.mese===ym)||null;
    const ymOggi=String(oggi||'').slice(0,7);const tipoPaga=(lv.paga||{}).tipo;
    const dopo=y=>memo('dd|'+y,()=>dicDopo(lv,y,entrate,oggi).dopo); // 24c.50 · A2
    const T=(turni||[]).filter(t=>t&&!t.deleted);
    const conTurni=M=>(M.T.lav||0)>0||(M.T.pagate||0)>0||(M.T.nonretr||0)>0;
    // 24c.26 (D-210, 04 t71 §2.3 A): nella media dei mesi futuri entrano solo i mesi con almeno un giorno di lavoro vero (un turno che non
    // è un'assenza); un mese fatto solo di assenze (lavoro chiuso, ferie, malattia, non pagate) non conta né per la media né per il minimo di 2
    const conLavoro=M=>(M.T.giorniLav||0)>0;
    const calc=ym=>memo('cm|'+ym,()=>calcolaMese(lv,T,ym));
    // R-SP-1 · lordo del mese senza mensilità, e da dove viene
    const baseMese=ym=>memo('bm|'+ym,()=>{
      if(!inContratto(lv,ym))return null;const M=calc(ym);if(M.lordo==null)return null;
      if(lv.modo==='fisso')return {lordo:M.lordo,base:'orario',M};
      if(conTurni(M))return {lordo:M.lordo,base:'turni',M};
      // D-189 (anche con la paga mensile, D-195): fino a 3 mesi con turni, i più vicini prima del mese, tra quelli degli ultimi 6 mesi da oggi (anche futuri già segnati)
      const da=addYm(ymOggi,-6),scelti=[];
      for(let x=addYm(ym,-1);x>=da&&scelti.length<3;x=addYm(x,-1)){if(!inContratto(lv,x))continue;const Mx=calc(x);if(conLavoro(Mx)&&Mx.lordo!=null)scelti.push(Mx.lordo-(Mx.E.banca||0));} // 24c.39: senza le ore della banca ore pagate in quel mese
      const bo=M.E.banca||0; // 24c.39: le ore della banca ore pagate in questo mese si aggiungono alla media o al contratto
      if(scelti.length>=2)return {lordo:rs(scelti.reduce((a,v)=>a+v,0)/scelti.length+bo),base:'media',M,mesi:scelti.length};
      // senza media: il contratto (paga mensile = la paga del mese di calcolaMese, senza maggiorazioni)
      if(tipoPaga==='mensile')return {lordo:M.lordo,base:'contratto',M};
      const imp=num((lv.paga||{}).importo);
      const lordo=rs((tipoPaga==='giornaliera'?rs(giorniLavorativi(ym,parseLocali(lv.locali))*imp):rs(imp*(num(lv.oreMese)||num((lv.paga||{}).divisore)||168)))+bo);
      return {lordo,base:'contratto',M};});
    // 24c.22 (R-SP-7 bis): la busta più recente degli anni prima, da maggio ad agosto, con la voce della quattordicesima (m14)
    const m14Busta=y=>{const b=B.filter(b=>b.m14&&+b.mese.slice(0,4)<y&&+b.mese.slice(5,7)>=5&&+b.mese.slice(5,7)<=8).sort((a,c)=>c.mese.localeCompare(a.mese))[0];return b?+b.mese.slice(5,7):null;};
    // la mensilità di una busta già caricata è dentro la busta: non si conta di nuovo
    // 24c.38 (R-CIG §1.4): i ratei di 13ª e 14ª sono già nella cassa integrazione, quindi la mensilità scende di paga mensile ÷ 12 ×
    // ore in cassa ÷ ore del contratto per ogni mese con cassa del suo periodo (13ª: gennaio - mese di paga; 14ª: luglio prima - giugno)
    const menoCassa=x=>{const pm=pagaMensilita(lv);if(pm==null)return x;const Y=+x.ym.slice(0,4);
      const da=x.tipo==='13'?`${Y}-01`:`${Y-1}-07`,a=x.tipo==='13'?x.ym:(x.ym<`${Y}-06`?x.ym:`${Y}-06`);let meno=0;
      for(let m=da;m<=a;m=addYm(m,1)){if(!inContratto(lv,m))continue;const k=calc(m).cassa;if(k)meno+=pm/12*k.ore/k.oreContratto*(x.tipo==='14'?(mensilitaDi(lv)||{fraz:1}).fraz:1);}
      return meno>0?Object.assign({},x,{lordo:rs(Math.max(0,x.lordo-meno)),menoCassa:rs(meno)}):x;};
    const mensAnno=y=>memo('ma|'+y,()=>mensilitaPagate(lv,y,m14Busta(y)).filter(x=>inContratto(lv,x.ym)&&!bustaDi(x.ym)).map(menoCassa));
    // R-SP-2 · aliquota dei contributi senza buste: 9,19% (+1% oltre la prima fascia, contributiAttesi)
    // 24c.35 (R-TR di 04): Apprendista 5,84% (+1% oltre la prima fascia, come i dipendenti); Collaborazione 35,03% ÷ 3, oppure 24% ÷ 3
    // se già in pensione o assicurato altrove; Stagista 0; Lavoro domestico 0 qui (contributi a ore, contribDom)
    const TR=tipoRapportoDi(lv);
    const aliqBase=y=>memo('ab|'+y,()=>{const P=PC();const v=P.valori(y);
      if(TR==='cococo')return (altraCassaDi(lv)?v.aliqCococoRidotta:v.aliqCococo)/100;
      if(TR==='stag'||TR==='dom'||TR==='sport')return 0;
      let L=0;for(let m=1;m<=12;m++){const b=baseMese(`${y}-${pad(m)}`);if(b)L+=b.lordo;}
      for(const x of mensAnno(y))L+=x.lordo;
      if(TR==='appr')return L>v.primaFascia?(L*v.aliqApprendista/100+(L-v.primaFascia)*v.aliqExtra/100)/L:v.aliqApprendista/100;
      const base=v.aliqDip/100;return L>v.primaFascia?P.contributiAttesi(L,y)/L:base;});
    // 24c.50 · A1: imponibile al 15% di ogni mese dell'anno (maggiorazioni di notte, festivi e domeniche meno i contributi), mese per mese
    // fino al tetto; le buste con la sostitutiva al 15% consumano il tetto con la loro base. tot = stimato, piu = tutte le basi delle
    // sostitutive dell'anno (anche 5% e 1%: servono per la prova del trattamento integrativo, R-M2-1)
    const q15=(y,aliq)=>memo('q15|'+y+'|'+aliq,()=>{const map={};let resto=TETTO15,tot=0,piu=0;const ok=applica15(lv,y,B,r2025);
      for(let m=1;m<=12;m++){const ym=`${y}-${pad(m)}`;if(!inContratto(lv,ym)||(m===12&&dopo(y)))continue;const b=bustaDi(ym); // 24c.50 · A2
        if(b){piu+=baseSost(b);if(+y===ANNO15&&numB(b.sostPct)===15)resto=Math.max(0,rs(resto-baseSost(b)));continue;}
        if(!ok||!(resto>0))continue;const bm=baseMese(ym);const E=bm&&bm.M&&bm.M.E||{};const mg=(E.nott||0)+(E.fest||0)+(E.dom||0);if(!(mg>0))continue;
        const q=Math.min(resto,rs(mg*(1-aliq)));if(q>0){map[ym]=rs(q);tot+=q;resto=rs(resto-q);}}
      return {map,tot:rs(tot),piu:rs(piu+tot),applica:ok};});
    // regole fiscali del tipo: ult = ulteriore detrazione (c. 6), cuneo = somma (c. 4), ti = trattamento integrativo, irpef = IRPEF trattenuta
    // Collaborazione: detrazione art. 13 e integrativo, niente cuneo e ulteriore (04 t78 §4). Stagista: detrazione art. 13 e integrativo,
    // niente contributi, cuneo e ulteriore (24c.50 · M1, 04 t99 R-M1-1: il DL 3/2020 comprende l'art. 50 lett. c, supera D-227 n. 20).
    // Lavoro domestico: niente IRPEF (la famiglia non è sostituto d'imposta)
    const REG={irpef:TR!=='dom',ult:conInps(TR),cuneo:conInps(TR),ti:TR!=='dom'};
    // R-SP-3 e R-SP-4 · reddito dell'anno e valori fiscali dell'anno (aliq = aliquota dei contributi da usare)
    const anno=(y,aliq)=>memo('an|'+y+'|'+aliq,()=>{const P=PC();const a=aliq==null?aliqBase(y):aliq;let R=0,mesiC=0;const Q=q15(y,a);
      // 24c.50 · A2 (R-A2-3): reddito dell'anno fiscale. Dicembre pagato dopo il 12 gennaio passa all'anno dopo; mesi e giorni restano
      // quelli dell'anno solare (detrazioni del mese, cuneo e integrativo con i giorni del rapporto nell'anno)
      const dopoY=dopo(y),dalPrima=inContratto(lv,`${y-1}-12`)&&dopo(y-1);let dic=0,dicPrima=0;
      const redMese=(ym,q)=>{const b=bustaDi(ym);
        if(b){const L=numB(b.lordo),c=numB(b.contribLav);return L-(c!=null?c:rs(L*a))-baseSost(b);} // 24c.50: senza la base della sostitutiva
        const bm=baseMese(ym);if(!bm)return 0;return bm.lordo-rs(bm.lordo*a)-(q||0)+(bm.M&&bm.M.cassa?bm.M.cassa.netto:0);}; // 24c.50 · A1: senza le somme al 15% // 24c.38: la cassa (lordo − 5,84%) nel reddito dell'anno, come nel mese (R-CIG §1.3)
      for(let m=1;m<=12;m++){const ym=`${y}-${pad(m)}`;if(!inContratto(lv,ym))continue;mesiC++;const v=redMese(ym,Q.map[ym]);if(m===12&&dopoY)dic+=v;else R+=v;}
      for(const x of mensAnno(y)){const v=x.lordo-rs(x.lordo*a);if(x.ym===`${y}-12`&&dopoY)dic+=v;else R+=v;}
      if(dalPrima){dicPrima+=redMese(`${y-1}-12`,0);for(const x of mensAnno(y-1))if(x.ym===`${y-1}-12`)dicPrima+=x.lordo-rs(x.lordo*a);R+=dicPrima;}
      R=rs(R);const ga=giorniAnno(y),gg=giorniIn(lv,`${y}-01-01`,`${y}-12-31`);
      const a13=detrArt13(R),ult=REG.ult?ulteriore(R):0,a13g=gg?a13*gg/ga:0;
      const Dm=mesiC?rs((a13+ult)*gg/ga/mesiC):0;const teorico=gg?R*ga/gg:R;const pct=REG.cuneo?cuneoPerc(R,teorico):0;
      const lordaAnno=P.irpefLorda(R,y);let Tm=0;
      if(!REG.ti)Tm=0;else if(R<=15000)Tm=(Q.piu?P.irpefLorda(R+Q.piu,y):lordaAnno)>a13g-75?100:0;else if(R<=28000)Tm=rs(Math.min(1200,Math.max(0,a13g-lordaAnno))/12); // 24c.50 · A1: fino a 15.000 con le somme al 15%
      return {y,R,giorni:gg,mesi:mesiC,art13:a13,ulteriore:ult,Dm,pct,Tm,aliq:a,regole:P.valori(y).regole,q15:Q,dicDopo:dopoY,dic:rs(dic),dicPrima:rs(dicPrima)};});
    // conti di un mese con le regole: L = lordo, A = valori dell'anno; contributi C (se letti dalla busta) e resto
    // 24c.38 (R-CIG §1.3): cassa = {netto} della cassa integrazione del mese: niente contributi del 9,19%, si somma all'imponibile
    // già al netto del 5,84% e arriva nel netto del mese
    // 24c.50 · A1: b15 = imponibile del mese al 15%: fuori dall'IRPEF e dal cuneo, paga il 15% (sost15)
    const contiMese=(L,y,A,{C,resto=0,mensilita=false,cassa=null,b15=0}={})=>{const P=PC();const c=C!=null?C:rs(L*A.aliq);const cn=cassa&&cassa.netto>0?cassa.netto:0;const I=rs(L-c+cn);
      const q=b15>0&&!mensilita?Math.min(b15,Math.max(0,I)):0,Ii=rs(I-q),sost15=rs(q*0.15);
      const lorda=REG.irpef?rs(irpefGrezza(Ii*12,y)/12):0;const irpef=rs(Math.max(0,mensilita?lorda:lorda-A.Dm));const S=rs(Ii*A.pct);const ti=mensilita?0:A.Tm;
      return {lordo:L,contributi:c,imponibile:I,irpefLorda:lorda,irpef,cuneo:S,ti,resto:mensilita?0:resto,cassa:cn,b15:q,sost15,netto:rs(L+cn-c-irpef+S+ti-(mensilita?0:resto)-sost15)};};
    // R-SP-5 · «resto» di una busta: addizionali e altre trattenute che le regole non conoscono
    // 24c.50 (R-A1-6): l'imposta sostitutiva è una voce sua, non nel resto; l'IRPEF del mese è sulla paga senza la sua base
    const restoBusta=(b,aliq)=>{const y=+b.mese.slice(0,4);const A=anno(y,aliq);const L=numB(b.lordo),N=numB(b.netto),c0=numB(b.contribLav);
      const bs=baseSost(b),c=c0!=null?c0:rs(L*A.aliq);
      const X=contiMese(L-bs,y,A,{C:c});return rs((L-N)-X.contributi-X.irpef+X.cuneo+X.ti-sostDi(b));};
    const aliqBuste=L=>{const v=L.map(b=>{const c=numB(b.contribLav),i=numB(b.imponibilePrev);return c!=null&&i>0?c/i:null;}).filter(v=>v!=null&&v>0&&v<0.2);
      return v.length?v.reduce((a,x)=>a+x,0)/v.length:null;};
    // R-SP-6 · buste da usare per il mese ym: ultimi 12 mesi, scartate le anomale, le 3 più recenti
    // 24c.22 (R-BU-C2, consegna 04 «altri dati» §3): addizionali lette dalla busta. Valide solo con dovuta > 0, 0 ≤ già trattenuta ≤ dovuta
    // e 0 < rata ≤ dovuta; altrimenti per quella addizionale il resto resta come prima
    const addOk=(b,t)=>{const d=numB(b[t+'Dov']),tr=numB(b[t+'Tratt']),ra=numB(b[t+'Rata']);return d>0&&tr!=null&&tr>=0&&tr<=d&&ra>0&&ra<=d?{dov:d,tratt:tr,rata:ra,mese:b.mese}:null;};
    const ultimoMese=ym=>{const a=alDi(lv);return !!a&&a.slice(0,7)===ym;};
    const scelta=ym=>memo('sb|'+ym,()=>{const ref=ym>ymOggi?ymOggi:ym;const da=addYm(ref,-12);
      const cand=B.filter(b=>b.mese<=ref&&b.mese>da&&b.mese!==ym).sort((a,c)=>c.mese.localeCompare(a.mese));
      const medL=mediana(cand.map(b=>numB(b.lordo)));const scart=new Set();
      const aGiornata=tipoPaga==='giornaliera'||tipoPaga==='oraria';
      for(const b of cand){const L=numB(b.lordo);const bm=baseMese(b.mese);let rif;
        if(aGiornata){ // 24c.22 (libro SP §A.4): giornate × paga lette dalla busta, altrimenti i turni del mese; mai la mediana dei lordi
          const gg=numB(b.giornate),pg=numB(b.pagaGiorno);
          rif=tipoPaga==='giornaliera'&&gg!=null&&gg>0&&pg>0?rs(gg*pg):bm&&(bm.base==='turni'||bm.base==='orario')?bm.lordo:null;
        }else{
        // riferimento come nella 24c.21: con la paga mensile senza turni la paga del contratto, anche quando la stima usa la media (D-195)
        const rifCalc=!bm?null:bm.base==='media'?(tipoPaga==='mensile'?bm.M.lordo:null):(bm.base==='contratto'&&tipoPaga!=='mensile'?null:bm.lordo);
        rif=rifCalc!=null?rifCalc:medL;}
        // a) mensilità dentro la busta (dicembre o mese della 14ª) e b) lordo lontano più del 20% dal calcolato (o dalla mediana)
        if(rif>0&&Math.abs(L-rif)>0.2*rif)scart.add(b);}
      const ok1=cand.filter(b=>!scart.has(b));const aliq1=aliqBuste(ok1.slice(0,3));
      // R-BU-C2 punto 1: addizionali dell'ultima busta che le ha valide; il resto di ogni busta senza le rate di quelle addizionali
      const ADD={};for(const t of ['reg','com']){for(const b of cand){const a=addOk(b,t);if(a){ADD[t]=a;break;}}}
      const acc=ADD.com?numB((cand.find(b=>b.mese===ADD.com.mese)||{}).comAcc):null;if(acc>0&&acc<=ADD.com.dov*0.3)ADD.acc=acc;
      const conAdd=!!(ADD.reg||ADD.com);
      const rateDi=b=>{let r=0;for(const t of ['reg','com'])if(ADD[t]){const v=numB(b[t+'Rata']);if(v>0)r+=v;}if(ADD.acc){const v=numB(b.comAcc);if(v>0)r+=v;}return r;};
      const resti=new Map(ok1.map(b=>[b,rs(restoBusta(b,aliq1)-(conAdd?rateDi(b):0))]));const medR=mediana([...resti.values()]);
      for(const b of ok1)if(Math.abs(resti.get(b)-medR)>100)scart.add(b); // c) resto lontano: rimborso del 730, conguaglio, recupero
      const usate=cand.filter(b=>!scart.has(b)).slice(0,3);
      let aliq=aliqBuste(usate);if(aliq==null&&!usate.length)aliq=aliqBuste(cand);
      let resto=usate.length?mediana(usate.map(b=>resti.get(b))):0;
      if(!conAdd&&+ym.slice(5,7)===12){const bd=cand.find(b=>b.mese===`${+ym.slice(0,4)-1}-12`&&!scart.has(b));if(bd)resto=resti.get(bd);} // dicembre: il resto di dicembre dell'anno prima
      // R-BU-C2 punto 2-3: rate attese nel mese. Gennaio-novembre min(rata, residuo); dicembre 0; ultimo mese di un contratto che
      // finisce prima di dicembre: tutto il residuo (⚠ art. 50 c. 4 D.Lgs. 446/1997). Anno dopo quello della busta: la stessa rata.
      // Acconto comunale (⚠ non nella busta d'esempio): la stessa rata da marzo a novembre.
      let rate=0;const mY=+ym.slice(5,7);
      if(conAdd&&mY<12){for(const t of ['reg','com']){const a=ADD[t];if(!a)continue;
          if(+ym.slice(0,4)>+a.mese.slice(0,4)){rate+=a.rata;continue;}
          let res=rs(a.dov-a.tratt);for(let x=addYm(a.mese,1);x<ym;x=addYm(x,1)){if(+x.slice(5,7)<12&&inContratto(lv,x))res=rs(res-Math.min(a.rata,res));}
          rate+=ultimoMese(ym)?Math.max(0,res):Math.max(0,Math.min(a.rata,res));}
        if(ADD.acc&&mY>=3)rate+=ADD.acc;}
      return {usate:usate.length,scartate:scart.size,aliq,resto:rs((resto||0)+rate),restoBase:resto||0,rateAdd:rs(rate),addizionali:conAdd,mesi:usate.map(b=>b.mese)};});
    // ===== 24c.22 · R-SP-11: conguaglio (libro SP §A.2, D-192, D-197, D-199 punto 9) =====
    // mese C: dicembre, oppure il mese di «al» se è tra gennaio e novembre dell'anno (ultimo mese del contratto)
    const meseC=y=>{const a=alDi(lv);if(a&&+a.slice(0,4)===y&&+a.slice(5,7)<12)return a.slice(0,7);return `${y}-12`;};
    // mesi del contratto nell'anno prima del mese C
    const mesiPrimaDi=C=>{const y=+C.slice(0,4),r=[];for(let m=1;m<+C.slice(5,7);m++){const x=`${y}-${pad(m)}`;if(inContratto(lv,x))r.push(x);}return r;};
    // numeri delle tasse dell'anno di una busta (gruppo A): P1 e P4 obbligatori; PF «presente ma illeggibile» = non stimabile
    const tasseDi=b=>{const p1=numB(b.p1),p4=numB(b.p4);if(!(p1>0)||p4==null||p4<0||p4>p1*0.43)return null;
      const nl=Array.isArray(b.nonLetti)?b.nonLetti:[];const pfv=numB(b.pfMese);if(pfv==null&&nl.includes('pfMese'))return null;
      const p6=numB(b.p6),p7=numB(b.p7);return {p1,p4,pf:pfv>0?pfv:0,p6:p6>0?p6:0,p7:p7>0?p7:0};};
    // K = conti del mese C con le regole, mensC = mensilità del mese C (già con i conti), A = valori dell'anno, S = buste scelte
    const conguaglio=(C,K,mensC,A,S)=>{const y=+C.slice(0,4),P=PC();
      const mesiPrima=mesiPrimaDi(C);
      // busta tra C−3 e C−1, la più recente con P1 e P4 (D-192 risposta 2, D-197)
      let bu=null,T0=null;
      for(const b of B.filter(b=>b.mese<C&&b.mese>=addYm(C,-3)&&+b.mese.slice(0,4)===y).sort((a,c)=>c.mese.localeCompare(a.mese))){const t=tasseDi(b);if(t){bu=b;T0=t;break;}}
      if(!bu){if(mesiPrima.length)return {stato:'non',mese:C};T0={p1:0,p4:0,pf:0,p6:0,p7:0};} // SP-X5: nessun mese prima nell'anno
      const mb=bu?bu.mese:addYm(C,-1),pf=T0.pf;
      // mesi dopo la busta: busta (se c'è) o stima, con i conti delle regole (IRPEF meno i familiari, precisazione T6)
      const mensY=mensAnno(y);let R=T0.p1,irpefDopo=0,cuneoDopo=0,tiDopo=0;
      for(let x=addYm(mb,1);x<C;x=addYm(x,1)){if(!inContratto(lv,x))continue;const bx=bustaDi(x);let L,c;
        let cx=null;if(bx){L=numB(bx.lordo);c=numB(bx.contribLav);}else{const bm=baseMese(x);if(!bm)continue;L=bm.lordo;cx=bm.M&&bm.M.cassa;} // 24c.38: con la cassa del mese
        const k=contiMese(L,y,A,{C:c!=null?c:undefined,resto:0,cassa:cx,b15:bx?0:(A.q15&&A.q15.map[x])||0});R+=k.imponibile-k.b15-(bx?baseSost(bx):0);irpefDopo+=k.irpef-pf;cuneoDopo+=k.cuneo;tiDopo+=k.ti; // 24c.50 · A1
        for(const z of mensY.filter(z=>z.ym===x)){const kz=contiMese(z.lordo,y,A,{mensilita:true});R+=kz.imponibile;irpefDopo+=kz.irpef;cuneoDopo+=kz.cuneo;}}
      if(!(C.slice(5)==='12'&&dopo(y))){R+=K.imponibile-(K.b15||0);for(const z of mensC)R+=z.imponibile;}R=rs(R); // 24c.50 · A2: dicembre pagato dopo il 12 gennaio fuori dal reddito dell'anno
      const ga=giorniAnno(y),g=A.giorni||ga;
      const detr=(detrArt13(R)+(REG.ult?ulteriore(R):0))*g/ga+pf*12;
      const lorda=irpefGrezza(R,y);const irpefGiusta=Math.max(0,lorda-detr);
      const irpefC=irpefGiusta-T0.p4-irpefDopo;
      const teorico=g?R*ga/g:R;const cuneoGiusto=REG.cuneo?rs(R*cuneoPerc(R,teorico)):0;const cuneoC=cuneoGiusto-T0.p6-cuneoDopo;
      const piu=A.q15?A.q15.piu:0;const tiC=(REG.ti?tiGiusto(R,g,ga,lorda,pf*12,piu?irpefGrezza(R+piu,y):null):0)-T0.p7-tiDopo; // 24c.50 · A1 // 24c.23: familiari nella somma, tetto 1.200 × g/365 (04 t70 §3)
      const irpefMens=mensC.reduce((a,z)=>a+z.irpef,0),cuneoMens=mensC.reduce((a,z)=>a+z.cuneo,0);
      let v=rs((K.irpef-pf+irpefMens-irpefC)+(cuneoC-K.cuneo-cuneoMens)+(tiC-K.ti));
      if(Math.abs(v)<=1)v=0; // tra −1 € e +1 € si mostra 0, senza frase
      // frase «{k} mesi su {n}»: n = mesi di contratto nell'anno prima di C, k = quelli fino alla busta
      const n=mesiPrima.length,k=mesiPrima.filter(x=>x<=mb).length;
      return {stato:'ok',valore:v,mese:C,busta:bu?mb:null,k,n,R,P:T0};};
    // 24c.35 · R-TR-D (04 t78 §3.2, tabella confermata in t81 §3): contributi del lavoro domestico senza buste = ore del mese × quota
    // oraria del lavoratore. Ore del mese = ore pagate (lavorate + assenze pagate); senza turni né orario: «Ore al mese» (poi il divisore,
    // 168) con la paga mensile, lordo ÷ paga oraria con le altre. Paga oraria effettiva × 13/12 con la tredicesima. Oltre 24 ore a
    // settimana (strettamente) la quota ridotta: ore della settimana dall'orario fisso, altrimenti ore del mese × 12 ÷ 52
    const contribDom=(bm,y)=>{const q=PC().valori(y).quoteDomestico;const tp=tipoPaga,imp=num((lv.paga||{}).importo);
      let ore;if(bm.base==='turni'||bm.base==='orario')ore=(bm.M.T.lav||0)+(bm.M.T.pagate||0);
      else if(tp==='mensile')ore=num(lv.oreMese)||num((lv.paga||{}).divisore)||168;else{const h=oraria(lv);ore=h>0?bm.lordo/h:0;}
      if(!(ore>0))return {contributi:0,ore:0,quota:0,sett:0};
      const ms=mensilitaDi(lv),f=ms&&ms.t13?13/12:1;
      const pEff=(tp==='mensile'?imp/ore:oraria(lv))*f;
      let sett=null;if(lv.modo==='fisso'){let mn=0,c=0;for(const d of [1,2,3,4,5,6,7]){const x=(lv.settimana||{})[d];if(!x)continue;const a=toMin(x.da),b=toMin(x.a);if(a==null||b==null)continue;let e=b;if(e<=a)e+=1440;mn+=Math.max(0,e-a-(num(x.pausa)||0));c++;}if(c)sett=mn/60;}
      if(sett==null)sett=ore*12/52;
      const quota=sett>24?q.oltre24:pEff<=q.f1?q.q[0]:pEff<=q.f2?q.q[1]:q.q[2];
      return {contributi:rs(ore*quota),ore:r2(ore),quota,sett:r2(sett),pagaEff:r2(pEff)};};
    return {B,bustaDi,baseMese,mensAnno,anno,aliqBase,contiMese,scelta,ymOggi,calc,meseC,mesiPrimaDi,conguaglio,TR,REG,contribDom,dopo};
  }

  // 24c.26 (D-206, 04 t71 R-TFR-M1…M5): «Come ti pagano il TFR?». Valori ammessi 'fine' (di partenza) e 'mese'; altro = 'fine' (03 t71 R1)
  // 24c.35: Collaborazione, Stagista e Sportivo dilettante non hanno il TFR: nessuna quota in busta (la scelta salvata resta nel dato)
  // 24c.36 (D-227 n. 12): 'fondo' = «Al fondo pensione»: nessun TFR, né ogni mese né alla fine
  const tfrComeDi=lv=>lv&&(lv.tfrPaga==='mese'||lv.tfrPaga==='fondo')&&!senzaFerie(tipoRapportoDi(lv))?lv.tfrPaga:'fine';
  // quota del mese pagata in busta: base = lordo del mese (senza mensilità né rimborsi); quota = r(base ÷ 13,5) − r(base × 0,50%);
  // tassazione separata con aliquota media: imposta = r(IRPEF a scaglioni(quota × 144) ÷ 144), niente detrazioni, niente contributi.
  // Non entra in P1/P4, nel conguaglio né nelle addizionali (R-TFR-M3). Mese senza paga → null (nessuna riga)
  function tfrMese(L,y){const b=+L;if(!(b>0))return null;const quota=rs(rs(b/13.5)-rs(b*0.005));if(!(quota>0))return null;
    const imposta=rs(irpefGrezza(rs(quota*144),y)/144);return {base:rs(b),quota,imposta,netto:rs(quota-imposta)};}
  // ---- 24c.36 · R-TFR-F (04 consegna «regole TFR fine contratto», D-222 parte 4, D-227 n. 12-15; 03 t80 T1-T7) ----
  // TFR stimato nel mese dopo «Al». Si calcola quando serve e non si salva mai (T1).
  const TFR_MAX_MESI=600; // 03 T3: oltre 50 anni di contratto nessuna stima (un «Dal» rovinato non fa girare il conto all'infinito)
  const mesiTra=(a,b)=>(+b.slice(0,4)-+a.slice(0,4))*12+(+b.slice(5,7)-+a.slice(5,7));
  // tassa separata (art. 19 TUIR): riferimento = r(TFR × 144 ÷ mesi); imposta = r(TFR × IRPEF(rif) ÷ rif), scaglioni dell'anno di «Al»
  function tfrTassa(lordo,mesi,y){if(!(lordo>0)||!isFinite(lordo)||!(mesi>=1))return null;const rif=rs(lordo*144/mesi);if(!(rif>0)||!isFinite(rif))return null;
    const imposta=rs(lordo*irpefGrezza(rif,y)/rif),netto=rs(lordo-imposta);if(!isFinite(imposta)||!isFinite(netto))return null;
    return {lordo:rs(lordo),rif,imposta,netto,mesi};}
  // ---- 24c.50 · M5 (D-259, 04 t99 §6 R-M5-3…7): rivalutazione ISTAT del TFR ----
  // TABELLA UNICA da aggiornare (a gennaio il coefficiente di dicembre, ogni mese quello dell'anno in corso), in percentuale come la
  // pubblica l'ISTAT. anni: coefficiente di dicembre, vale per il fondo al 31/12 dell'anno prima. mesi: coefficienti mensili dell'anno
  // in corso, da gennaio. ultimaVar: variazione FOI dell'ultimo anno intero pubblicato, per gli anni futuri (R-M5-6).
  // ⚠ 2019-2021 con una sola fonte secondaria (04 t99 §6): da confrontare con il «Rivaluta» ISTAT. 2026: fonti secondarie, uguali tra loro.
  const TFR_RIV={anni:{2018:2.241840,2019:1.793830,2020:1.500000,2021:4.359238,2022:9.974576,2023:1.944162,2024:2.320017,2025:2.311148},
    mesi:{2026:[0.363025,0.862716,1.437346,2.311728,2.661543,2.786543,3.136358,3.710988,4.285617,5.234938]},ultimaVar:1.081531};
  // coefficiente (in %) dell'anno y fino al mese m (12 = anno intero). stima = valore non pubblicato o non in tabella
  function coeffTfr(y,m){const T=TFR_RIV,M=T.mesi[y];
    if(m===12&&T.anni[y]!=null)return {c:T.anni[y],stima:false};
    if(M&&M.length){if(M[m-1]!=null)return {c:M[m-1],stima:false};if(m>M.length)return {c:M[M.length-1],stima:true};} // ultimo pubblicato, fermo
    if(T.anni[y]!=null)return {c:rs6(T.anni[y]*m/12),stima:true}; // mese di un anno passato non in tabella: in proporzione
    const ult=Math.max(...Object.keys(T.anni).map(Number));
    if(y>ult)return {c:rs6((1.5+0.75*T.ultimaVar)*m/12),stima:true}; // anni futuri: l'ultimo anno intero, in proporzione ai mesi
    return {c:rs6(1.5*m/12),stima:true};} // prima del 2018: solo l'1,5% (più basso del vero)
  const rs6=v=>Math.round(v*1e6)/1e6;
  // rivalutazioni dal fondo al 31/12 di ogni anno: quote = {anno: quota TFR dell'anno}; fondo0 = TFR già in busta (partenza) alla fine
  // di y0. L'anno della fine usa il coefficiente del mese: dal 15 del mese al 14 del dopo (R-M5-5); prima del 15 di gennaio nessuno.
  // Imposta del 17% sulla rivalutazione (R-M5-4). → {righe:[{y,r,t,stima}], lorda, netta, stima}
  function rivTfr(quote,fondo0,y0,a){const yE=+a.slice(0,4),g=+a.slice(8,10),mE=+a.slice(5,7)-(g>=15?0:1);
    let F=rs((fondo0||0)+(quote[y0]||0));const righe=[];
    for(let y=y0+1;y<=yE;y++){const m=y===yE?mE:12;
      if(m>=1){const k=coeffTfr(y,m);const r=rs(F*k.c/100),t=rs(r*0.17);if(r>0){righe.push({y,r,t,stima:k.stima});F=rs(F+r-t);}}
      F=rs(F+(quote[y]||0));}
    const lorda=rs(righe.reduce((s,x)=>s+x.r,0)),imp=rs(righe.reduce((s,x)=>s+x.t,0));
    return {righe,lorda,imposta:imp,netta:rs(lorda-imp),stima:righe.some(x=>x.stima)};}
  // TFR lordo di una base: r(base ÷ 13,5) − r(base × 0,50%)
  const tfrDiBase=b=>b>0?rs(rs(b/13.5)-rs(b*0.005)):0;
  // mesi del contratto per la tassa: il primo e l'ultimo contano con almeno 15 giorni (04 §1.4); minimo 1
  function mesiTfr(d,a){const d7=d.slice(0,7),a7=a.slice(0,7);let n=0;
    for(let ym=d7;ym<=a7;ym=addYm(ym,1)){const s=ym===d7?+d.slice(8,10):1,e=ym===a7?+a.slice(8,10):giorniDelMese(ym);if(e-s+1>=15)n++;}
    return Math.max(1,n);}
  // la busta contiene il TFR di fine rapporto: il sì/no letto (tfrFine, D-227 n. 15) oppure una competenza TFR più del doppio della quota di un mese
  const bustaConTfr=b=>{if(!b)return false;if(b.tfrFine===1||b.tfrFine===true||b.tfrFine==='1')return true;const L=numB(b.lordo),t=numB(b.tfrMese);return L>0&&t>0&&t>2*L/13.5;};
  // null se non c'è stima; altrimenti {ym, al, dal, mesi, base, lordo, rif, imposta, netto, totale, dom, partenza, bustaSenza}
  function tfrFine(lv,opz={}){
    if(!lv||typeof lv!=='object')return null;const TR=tipoRapportoDi(lv);if(senzaFerie(TR)||tfrComeDi(lv)!=='fine')return null;
    const d=dalDi(lv),a=alDi(lv);if(!d||!a||d>a)return null;
    const d7=d.slice(0,7),a7=a.slice(0,7);if(mesiTra(d7,a7)+1>TFR_MAX_MESI)return null;
    const ym=addYm(a7,1);
    const tutte=(Array.isArray(opz.buste)?opz.buste:Object.values(opz.buste||{})).filter(b=>b&&typeof b==='object'&&!b.deleted&&ymOk(b.mese));
    if(tutte.some(b=>(b.mese===a7||b.mese===ym)&&bustaConTfr(b)))return null; // 04 §1.6: vince la busta
    const X=contesto(lv,opz);
    // con le buste: si parte dal «TOTALE T.F.R.» dell'ultima busta del contratto che lo ha (numero finito, ≥ 0, T3); un riquadro vuoto non conta
    let par=null;for(const b of tutte){if(b.mese<d7||b.mese>a7)continue;const t=numB(b.tfrTot);if(t!=null&&isFinite(t)&&t>=0&&(!par||b.mese>par.mese))par={mese:b.mese,tot:rs(t)};}
    let base=0,k=0;const mens=new Map(),perAnno={};const piu=(ym,v)=>{const y=+ym.slice(0,4);perAnno[y]=(perAnno[y]||0)+v;}; // 24c.50 · M5: base di ogni anno
    for(let m=par?addYm(par.mese,1):d7;m<=a7;m=addYm(m,1)){k++;const b=X.bustaDi(m);let L=null;
      if(b)L=numB(b.lordo);
      else{const bm=X.baseMese(m);if(bm){L=bm.lordo;const mi=bm.M&&bm.M.malInps;if(mi&&mi.tolto>0)L+=mi.tolto;const ae=bm.M&&bm.M.assEnte;if(ae)for(const c of ['infortunio','maternita'])if(ae[c])L+=ae[c].tolto;if(bm.M&&bm.M.cassa)L+=bm.M.cassa.piena;}} // 24c.38: cassa a paga piena (R-CIG §1.4) // malattia (e 24c.37 infortunio e maternità): la paga piena (art. 2120 c. 3); il congedo parentale no (non è nell'articolo: base più bassa, prudente)
      if(L>0&&isFinite(L)){base+=L;piu(m,L);}
      for(const x of X.mensAnno(+m.slice(0,4)))if(x.ym===m&&x.lordo>0)mens.set(x.ym+'|'+x.tipo,rs(x.lordo+(x.menoCassa||0)));} // 24c.38: 13ª/14ª a paga piena nella base (la riduzione per la cassa no, R-CIG §1.4)
    for(const [km,v] of mens){base+=v;piu(km.slice(0,7),v);}base=rs(base);
    const lordo=rs((par?par.tot:0)+tfrDiBase(base));
    const T=tfrTassa(lordo,mesiTfr(d,a),+a.slice(0,4));if(!T)return null;
    const dom=TR==='dom';
    const senza=tutte.find(b=>b.mese===ym);
    // 24c.50 · M5: la rivalutazione si aggiunge dopo la tassa separata (fatta sul TFR senza rivalutazioni); nel lavoro domestico la
    // famiglia non trattiene il 17%: entra lorda, come il TFR
    const quote={};for(const y in perAnno)quote[y]=tfrDiBase(rs(perAnno[y]));
    const RV=rivTfr(quote,par?par.tot:0,+(par?par.mese:d7).slice(0,4),a);
    if(RV.lorda>0){T.netto=rs(T.netto+RV.netta);}
    return Object.assign(T,{riv:RV,ym,al:a7,dal:d,alG:a,base,dom,totale:dom?rs(T.lordo+RV.lorda):T.netto,partenza:par?{mese:par.mese,tot:par.tot,k}:null,bustaSenza:senza?ym:null});}
  // la voce del mese dopo «Al» come stima del mese (pagina del lavoro, «In arrivo», Riepilogo): solo il TFR
  function stimaTfr(lv,T){const y=+T.ym.slice(0,4);
    return {ym:T.ym,base:'tfr',lordo:0,netto:0,mensilita:[],tfr:null,totale:T.totale,conguaglio:null,tfrFine:T,tipoRapporto:tipoRapportoDi(lv),
      aff:{fonte:'tfr',buste:0,scartate:0,base:'tfr',senzaBuste:false,mensilita:false,regole:PC().valori(+T.al.slice(0,4)).regole,mesiMedia:0}};}
  // 24c.26 (D-208): trattenute medie delle buste che la stima usa per il mese (1 − netto/lordo, una cifra decimale); null senza buste
  function trattenuteBuste(lv,ym,opz={}){if(!lv||!ymOk(ym))return null;const X=contesto(lv,opz);const S=X.scelta(ym);
    // 24c.29 (04 t72 R-TR-1): somma delle trattenute ÷ somma dei lordi delle buste usate, in centesimi interi, una cifra «metà in su»;
    // si salta una busta con netto ≥ lordo (controllo KB15). Minimo 1 busta
    const B=(S.mesi||[]).map(m=>X.bustaDi(m)).filter(Boolean).map(b=>[numB(b.lordo),numB(b.netto)]).filter(([L,N])=>L>0&&N>=0&&N<L);
    if(!B.length)return null;const Lc=B.reduce((a,[L])=>a+Math.round(L*100),0),Nc=B.reduce((a,[,N])=>a+Math.round(N*100),0);
    return {perc:Math.round((Lc-Nc)*1000/Lc)/10,n:B.length,mesi:S.mesi};}

  // stima di un mese: null fuori dal contratto (SP-K), oltre i 12 mesi da oggi senza fine del contratto (R-SP-9) o senza paga
  // 24c.50 · B1 (04 t99 R-B1-1): aliquota dei contributi del tipo di rapporto per l'anno y, senza buste (la stessa della stima)
  function aliqContributi(lv,y,opz={}){return contesto(lv,opz).aliqBase(+y);}
  function stimaStipendio(lv,ym,opz={}){
    if(!lv||!ymOk(ym))return null;
    // 24c.36: nel mese dopo «Al» c'è solo il TFR di fine contratto, se si stima (R-TFR-F)
    if(!inContratto(lv,ym)){const a=alDi(lv);if(a&&ym===addYm(a.slice(0,7),1)){const T=tfrFine(lv,opz);if(T)return stimaTfr(lv,T);}return null;}
    const X=contesto(lv,opz);
    if(ym>X.ymOggi&&!alDi(lv)&&ym>addYm(X.ymOggi,12))return null;
    const bm=X.baseMese(ym);if(!bm)return null;const y=+ym.slice(0,4);
    const mens=X.mensAnno(y).filter(x=>x.ym===ym);
    const p=trattScritte(lv);
    if(p!=null){ // percentuale scritta nel lavoro: resta la regola di prima (l'ha scelta l'utente)
      const q=1-p/100;const M=mens.map(x=>Object.assign({},x,{netto:rs(x.lordo*q)}));const netto=rs(bm.lordo*q+(bm.M&&bm.M.cassa?bm.M.cassa.netto:0)); // 24c.38: la cassa netta a parte
      const tfrP=tfrComeDi(lv)==='mese'?tfrMese(bm.lordo,y):null;
      return {ym,base:bm.base,lordo:bm.lordo,netto,mensilita:M,tfr:tfrP,tipoRapporto:tipoRapportoDi(lv),totale:rs(netto+M.reduce((a,x)=>a+x.netto,0)+(tfrP?tfrP.netto:0)),M:bm.M,
        aff:{fonte:'percentuale',buste:0,scartate:0,base:bm.base,senzaBuste:false,mensilita:M.length>0,regole:y,mesiMedia:bm.mesi||0}};}
    if(X.TR==='sport')return stimaSport(lv,ym,X,bm,opz);
    const S=X.scelta(ym);const A=X.anno(y,S.aliq);const dom=X.TR==='dom';
    // 24c.35 · R-TR-D: lavoro domestico senza aliquota dalle buste → contributi a ore dalla tabella INPS; con le buste come oggi
    const CD=dom&&S.aliq==null?X.contribDom(bm,y):null;
    const K=X.contiMese(bm.lordo,y,A,{resto:S.resto,C:CD?CD.contributi:undefined,cassa:bm.M&&bm.M.cassa,b15:(A.q15&&A.q15.map[ym])||0}); // 24c.50 · A1
    // 24c.23 (04 t70 §1): contratto senza mesi prima di C nell'anno → nel mese C il trattamento integrativo è già quello giusto
    // (1.200 × g/365 se spetta, non 100 €): la busta del mese è anche quella del conguaglio, che esce 0
    if(ym===X.meseC(y)&&K.ti>0&&!X.mesiPrimaDi(ym).length){
      const piu=A.q15?A.q15.piu:0;K.ti=tiGiusto(A.R,A.giorni,giorniAnno(y),irpefGrezza(A.R,y),0,piu?irpefGrezza(A.R+piu,y):null);K.netto=rs(K.lordo-K.contributi-K.irpef+K.cuneo+K.ti-K.resto-(K.sost15||0));}
    // 24c.35 (04 t78 §3.1, D3): nel lavoro domestico la tredicesima è netta = lorda (nessun contributo a parte, nessuna IRPEF)
    const M=mens.map(x=>Object.assign({},x,dom?{lordo:x.lordo,contributi:0,imponibile:x.lordo,irpefLorda:0,irpef:0,cuneo:0,ti:0,resto:0,netto:x.lordo}:X.contiMese(x.lordo,y,A,{mensilita:true}),{tipo:x.tipo,meta:x.meta}));
    const netto=Math.max(0,K.netto);let totale=rs(netto+M.reduce((a,x)=>a+x.netto,0));
    // 24c.22 · R-SP-11: conguaglio nel mese C (dicembre o ultimo mese del contratto). opz.forzaConguaglio solo per le prove (SP-AA, SP-AD)
    let cong=null;
    if(ym===X.meseC(y)&&!dom){cong=X.conguaglio(ym,K,M,A,S); // 24c.35: nel lavoro domestico nessun conguaglio (la famiglia non trattiene IRPEF)
      if(cong.stato==='ok'&&opz.forzaConguaglio!=null)cong.valore=rs(opz.forzaConguaglio);
      if(cong.stato==='ok'){const prima=totale;totale=rs(prima+cong.valore);cong.prima=prima;cong.resto=0;
        // conguaglio in meno più grande dello stipendio: 0,00, mai sotto zero; il resto solo nella frase (riquadro se strettamente più grande)
        if(totale<0){cong.resto=rs(-totale);totale=0;}}
      cong.fine=ym!==`${y}-12`;}
    // 24c.26 (D-206): quota netta del TFR «Ogni mese in busta», sommata al totale dopo il conguaglio (non ne fa parte, R-TFR-M3)
    const tfr=tfrComeDi(lv)==='mese'?tfrMese(bm.lordo,y):null;if(tfr)totale=rs(totale+tfr.netto);
    return Object.assign({},K,{ym,base:bm.base,netto,mensilita:M,tfr,totale,conguaglio:cong,reddito:A.R,detrazioni:A.Dm,M:bm.M,tipoRapporto:X.TR,domestico:CD,
      aff:{fonte:'regole',buste:S.usate,scartate:S.scartate,base:bm.base,senzaBuste:S.usate===0&&S.scartate===0,mensilita:M.length>0,regole:A.regole,mesiMedia:bm.mesi||0,addizionali:S.addizionali}});
  }
  // 24c.35 · Sportivo dilettante (04 t81 §2.3): un solo contatore all'anno, per cassa, con i lavori «Sportivo dilettante» e i progetti
  // sportivi. Il lavoro conta nel mese dello stipendio (il lavoro non ha un giorno di paga); nello stesso mese prima i lavori, poi i progetti.
  // opz.sportAltri(y) = le altre voci dell'anno [{ord,lordo}] (ord = 'AAAA-MM' + '0…' per i lavori, '1…' per i progetti);
  // opz.soglieSport = {tasse, contrib} (le soglie modificabili di Progetti → Impostazioni). Tasse: ritenuta sulla parte oltre i 15.000 €;
  // contributi: 1/3 di (25% sul 50% + 2,03%) = 4,8433% della parte oltre i 5.000 € (4% se già in pensione o assicurato altrove).
  // Niente IRPEF a scaglioni, conguaglio, mensilità, TFR. Le ricevute caricate contano solo come lordo del mese
  function lordiSport(lv,y,opz={}){const X=contesto(lv,opz);const out=[];
    for(let m=1;m<=12;m++){const ym=`${y}-${pad(m)}`;if(!inContratto(lv,ym))continue;const b=X.bustaDi(ym);const bm=b?null:X.baseMese(ym);
      const L=b?numB(b.lordo):bm?bm.lordo:null;if(L>0)out.push({ym,ord:ym+'0'+(lv.id||''),lordo:rs(L)});}
    return out;}
  function stimaSport(lv,ym,X,bm,opz){const y=+ym.slice(0,4);const V=PC().valori(y).sport;const so=opz.soglieSport||{};
    const sT=num(so.tasse)>0?num(so.tasse):V.tasse,sC=num(so.contrib)>0?num(so.contrib):V.contrib;
    const miei=lordiSport(lv,y,opz),io=miei.find(v=>v.ym===ym);const L=io?io.lordo:bm.lordo,ord=io?io.ord:ym+'0'+(lv.id||'');
    const altri=(typeof opz.sportAltri==='function'?opz.sportAltri(y):[])||[];
    let prima=0;for(const v of miei.concat(altri))if(v&&typeof v.ord==='string'&&v.ord<ord&&v.ord.slice(0,4)===String(y)&&+v.lordo>0)prima+=+v.lordo;prima=rs(prima);
    const oltre=(sg)=>Math.max(0,prima+L-Math.max(sg,prima));
    const rit=rs(oltre(sT)*V.rit/100),contributi=rs(oltre(sC)*(altraCassaDi(lv)?V.aliqRidotta:V.aliq)/100);
    const netto=Math.max(0,rs(L-contributi-rit));
    return {ym,base:bm.base,lordo:L,contributi,imponibile:L,irpefLorda:0,irpef:rit,cuneo:0,ti:0,resto:0,netto,mensilita:[],tfr:null,totale:netto,conguaglio:null,M:bm.M,tipoRapporto:'sport',
      sport:{prima,dopo:rs(prima+L),soglia:sT,sogliaContrib:sC,ritenuta:rit},
      aff:{fonte:'sport',buste:0,scartate:0,base:bm.base,senzaBuste:false,mensilita:false,regole:y,mesiMedia:bm.mesi||0}};}
  // ===== 24c.40 · stima del 730 con più redditi (D-222 parte 5; R-730 di consegne/04-regole-stima-730.md v2, casi P1-P13) =====
  // Funzione pura: riceve i redditi dell'anno già raccolti dall'app e non salva niente (la stima si calcola, D-117, decisione I).
  // dati = {y, lavori:[{tipo, R, dal, al}], pensione:{R, dal, al, senzaDetrazione}|null, progetti:{R, rit}, add:{reg, com}|null}
  // lavori: imponibile fiscale dell'anno (lordo − contributi) di ogni lavoro con il suo tipo di rapporto (non «sport»); dal/al = periodo
  // nell'anno ('AAAA-MM-GG'). progetti: occasionali, «altro» e compensi sportivi oltre la soglia, con le ritenute già fatte.
  // Detrazione della pensione (art. 13 c. 3 e 3-bis TUIR) con il rapporto troncato a 4 decimali (art. 13 c. 6), come nei casi di 04 (P3).
  function detrPens730(R,g,y,base){const v=PC().valori(y).detr,ga=giorniAnno(y),f=Math.max(0,Math.min(ga,g))/ga;let d;
    if(R<=v.s1){d=v.base*f;if(g>0)d=Math.max(d,v.minimo);}
    else if(R<=v.s2)d=(v.fissa+v.var*tronca4((v.s2-R)/(v.s2-v.s1)))*f;
    else if(R<=v.s3)d=v.fissa*tronca4((v.s3-R)/(v.s3-v.s2))*f;else d=0;
    if(!base&&R>v.extraDa&&R<=v.extraA&&g>0)d+=v.extra;return rs(d);}
  // art. 13 c. 5 TUIR: solo prestazioni occasionali (né lavoro né pensione), non rapportata ai giorni
  function detrOcc730(R){if(R<=5500)return 1265;if(R<=28000)return rs(500+765*tronca4((28000-R)/22500));if(R<=50000)return rs(500*tronca4((50000-R)/22000));return 0;}
  // regole del 730 per tipo di rapporto: c1 = detrazione art. 13 c. 1, ult = ulteriore (L. 207/2024 c. 6), cuneo = somma (c. 4),
  // ti = trattamento integrativo. Il lavoro domestico ha tutto nel 730 (la famiglia non dà niente in busta; cuneo dei domestici ⚠ di 04, P7)
  const REG730={naspi:{ult:1,cuneo:1,ti:1},dip:{ult:1,cuneo:1,ti:1},appr:{ult:1,cuneo:1,ti:1},dom:{ult:1,cuneo:1,ti:1},cococo:{ult:0,cuneo:0,ti:1},stag:{ult:0,cuneo:0,ti:1}}; // 24c.50 · M1: integrativo anche allo stagista
  // acconto dell'anno dopo (R-730 §1.7): fino a 51,65 € niente; fino a 257,52 € una rata a novembre; oltre, 40% con il saldo e 60% a novembre
  function acconto730(base){base=rs(base);if(base>257.52){const primo=rs(base*0.4);return {base,primo,secondo:rs(base-primo)};}
    if(base>51.65)return {base,primo:0,secondo:base};return null;}
  // ===== 50 · familiari a carico e spese sanitarie nel 730 (piano report/01-sviluppo-piano-730-voci-2026-12-17.md; risposte di 07 e 04
  // del 17/12 in consegne/07-risposte-piano-730-voci e 04-risposte-piano-730-voci). Numeri dell'art. 12 TUIR dopo la L. 207/2024. =====
  // fam = [{tipo:'coniuge'|'figlio'|'genitore', nato:'AAAA-MM' (figli), mesi:1-12, quota:50|100, disabile:bool}]; R = reddito complessivo
  function mesiFiglio730(f,y){const m=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(f.nato||''));const mesi=Math.max(0,Math.min(12,Math.round(+f.mesi||0)));
    if(!m)return 0;const b=+m[1],mb=+m[2];
    // dal mese dei 21 anni fino al mese PRIMA dei 30 (04 D7, risposta AdE 243/2025); i figli con disabilità anche dopo i 30, mai prima dei 21 (04 F1, art. 12 c. 1 lett. c)
    const da=y===b+21?mb:y>b+21?1:13,a=f.disabile?12:y===b+30?mb-1:y<b+30?12:0;return Math.min(mesi,Math.max(0,a-da+1));}
  function coniuge730(R){if(R<=15000)return 800-110*tronca4(R/15000);if(R<=40000){const piu=R>35200?0:R>35100?10:R>35000?20:R>34700?30:R>29200?20:R>29000?10:0;return 690+piu;}
    if(R<=80000)return 690*tronca4((80000-R)/40000);return 0;}
  function familiari730(fam,R,y){const L=Array.isArray(fam)?fam.filter(f=>f&&['coniuge','figlio','genitore'].includes(f.tipo)):[];y=+y;R=Math.max(0,+R||0);
    const figli=L.filter(f=>f.tipo==='figlio'&&mesiFiglio730(f,y)>0);
    const S=95000+15000*Math.max(0,figli.length-1); // 04 D4: contano solo i figli che danno la detrazione (21-29 anni e disabili)
    const righe=L.map(f=>{const mesi=f.tipo==='figlio'?mesiFiglio730(f,y):Math.max(0,Math.min(12,Math.round(+f.mesi||0)));let d=0;
      if(f.tipo==='coniuge')d=coniuge730(R)*mesi/12;
      else if(f.tipo==='figlio')d=(R<S?950*tronca4((S-R)/S):0)*(f.quota===50?0.5:1)*mesi/12;
      else d=(R<80000?750*tronca4((80000-R)/80000):0)*mesi/12;
      return {tipo:f.tipo,mesi,detr:rs(Math.max(0,d))};});
    return {tot:rs(righe.reduce((a,r)=>a+r.detr,0)),righe,n:righe.filter(r=>r.mesi>0).length};}
  // spese sanitarie: 19% della parte oltre 129,11 € (art. 15 c. 1 lett. c); sopra 15.493,71 € si può dividere in 4 anni (solo un avviso)
  const FRANCHIGIA_SAN=129.11,RATE_SAN=15493.71;
  function sanitarie730(base){base=rs(Math.max(0,+base||0));return {base,detr:rs(Math.max(0,base-FRANCHIGIA_SAN)*0.19),rate:base>RATE_SAN};}
  // ===== 69 · altre spese da detrarre (voci 1 e 2 di 07; piano report/altre-spese-piano-2026-12-22.md; conferme di 04 in
  // consegne/04-conferme-voci1-2-altre-spese.md). Solo numeri e scelte. I valori che cambiano con gli anni stanno in valori730. =====
  const pos730 = v => Math.max(0, +v || 0);
  const VAL730 = {
    mutuo: 4000, scuola: 1000, nido: 632, mezzi: 250, fuorisede: 2633, sport: 210, assic: 530, vetMax: 550, vetFranchigia: 129.11, funebri: 1550,
    dona: { ets: [30, 30000], odv: [35, 30000], asd: [19, 1500] },
    affitto: { s1: 15493.71, s2: 30987.41, libero: [300, 150], conc: [495.8, 247.9], trasf: [991.6, 495.8], giovani: { perc: 20, min: 991.6, max: 2000 } },
    limite: { da: 75000, meta: 100000, base: [14000, 8000], coeff: [0.5, 0.7, 0.85, 1] }, // art. 16-ter TUIR, dal 2025
    scala: { da: 120000, a: 240000 }, // art. 15 c. 3-bis
    taglio: { da: 200000, euro: 440 } }; // L. 199/2025, dal 2026
  const valori730 = y => +y >= 2026 ? VAL730 : +y === 2025 ? Object.assign({}, VAL730, { taglio: null }) : Object.assign({}, VAL730, { taglio: null, limite: null, scuola: 800 });
  // detrazione per l'affitto della casa dove si abita (art. 16): importo fisso secondo il reddito, per mesi e quota
  function affitto730(a, R, y) {
    const A = valori730(y).affitto, m = Math.max(0, Math.min(12, Math.round(a.mesi == null ? 12 : +a.mesi))) / 12, q = a.meta ? 0.5 : 1; let d = 0;
    if (a.contratto === 'giovani') { if (R <= A.s1) d = Math.max(A.giovani.min * m, Math.min(A.giovani.max * m, pos730(a.imp) * A.giovani.perc / 100)); }
    else { const v = A[a.contratto]; if (v) d = (R <= A.s1 ? v[0] : R <= A.s2 ? v[1] : 0) * m; }
    return rs(d * q);
  }
  // L = [{id, tipo, imp, …}]; x = {y, R, figli, disabile, casa:[{spesa, detr}]} (casa = rate dei lavori, voce 3)
  function altre730(L, x) {
    const V = valori730(x.y), R = pos730(x.R); const resto = { assic: V.assic, mezzi: V.mezzi, vet: V.vetMax, terzo: 30000, asd: 1500 };
    const usa = (k, v) => { const u = Math.min(v, resto[k]); resto[k] = rs(resto[k] - u); return u; };
    const f3 = R <= V.scala.da ? 1 : R >= V.scala.a ? 0 : (V.scala.a - R) / (V.scala.a - V.scala.da);
    let affitto = 0;
    const righe = L.map(e => {
      const imp = rs(pos730(e.imp)), o = { id: e.id, tipo: e.tipo, imp, conta: imp, perc: 19, scala: true, limite: true, detr: 0 };
      if (e.tipo === 'affitto') { o.detr = affitto730(e, R, x.y); o.limite = false; o.scala = false; o.perc = 0; affitto = rs(affitto + o.detr); return o; }
      if (e.tipo === 'mutuo') { o.conta = Math.min(imp, V.mutuo * (e.meta ? 0.5 : 1)); o.scala = false; o.quando = e.quando; o.limite = e.quando === '25'; }
      else if (e.tipo === 'scuola') o.conta = Math.min(imp, V.scuola);
      else if (e.tipo === 'nido') o.conta = Math.min(imp, V.nido);
      else if (e.tipo === 'mezzi') o.conta = usa('mezzi', imp);
      else if (e.tipo === 'fuorisede') o.conta = Math.min(imp, V.fuorisede);
      else if (e.tipo === 'sport') o.conta = Math.min(imp, V.sport);
      else if (e.tipo === 'assic') { o.conta = usa('assic', imp); o.limite = e.quando === '25'; }
      else if (e.tipo === 'vet') o.conta = usa('vet', imp);
      else if (e.tipo === 'funebri') o.conta = Math.min(imp, V.funebri);
      else if (e.tipo === 'dona') { const d = V.dona[e.ente] || V.dona.ets; o.perc = d[0]; o.conta = usa(e.ente === 'asd' ? 'asd' : 'terzo', imp); o.scala = e.ente === 'asd'; }
      const base = e.tipo === 'vet' ? Math.max(0, o.conta - V.vetFranchigia) : o.conta;
      o.detr = base * o.perc / 100 * (o.scala ? f3 : 1); return o;
    });
    // art. 16-ter: sopra 75.000 € il limite è sulla SPESA; restano prima le spese che rendono di più
    let lim = null; const casa = (x.casa || []).map(c => ({ conta: pos730(c.spesa), detr: pos730(c.detr), limite: true, casa: true }));
    if (V.limite && R > V.limite.da) {
      const max = rs(V.limite.base[R > V.limite.meta ? 1 : 0] * V.limite.coeff[x.disabile ? 3 : Math.min(3, Math.max(0, x.figli | 0))]);
      const T = righe.concat(casa).filter(o => o.limite && o.conta > 0); const tot = rs(T.reduce((a, o) => a + o.conta, 0)); let libero = max, prima = 0, dopo = 0;
      for (const o of T.slice().sort((a, b) => b.detr / b.conta - a.detr / a.conta)) { const u = Math.min(o.conta, libero); libero = rs(libero - u); prima += o.detr; o.detr = o.detr * u / o.conta; o.dentro = rs(u); dopo += o.detr; }
      lim = { max, tot, fuori: rs(Math.max(0, tot - max)), perso: rs(prima - dopo) };
    }
    righe.forEach(o => { o.detr = rs(o.detr); });
    const somma = f => rs(righe.filter(f).reduce((a, o) => a + o.detr, 0));
    const taglio = V.taglio && R > V.taglio.da ? Math.min(V.taglio.euro, somma(o => o.perc === 19)) : 0;
    return { righe, affitto, tot: rs(somma(o => o.tipo !== 'affitto') - taglio), taglio, limite: lim,
      mutuo21: somma(o => o.tipo === 'mutuo' && o.quando === '21'), casa: rs(casa.reduce((a, c) => a + c.detr, 0)) };
  }
  // 72 (voce 8, conferme di 04 in consegne/04-conferme-voce8-colf.md): contributi INPS della famiglia per colf, badanti e baby-sitter (art. 10
  // c. 2 TUIR: si tolgono dal reddito fino a max) e detrazione 19% dello stipendio della badante di una persona non autosufficiente (art. 15
  // c. 1 lett. i-septies): spesa massima 2.100 €, solo con reddito di riferimento fino a 40.000 €
  const COLF730={max:1549.37,badante:2100,limite:40000,quota:0.25};
  function badante730(d,R){const spesa=rs(Math.max(0,+(d||{}).spesa||0));if(!spesa)return {spesa:0,base:0,detr:0,oltre:false};
    const oltre=rs(R+Math.max(0,+d.altri||0))>COLF730.limite,base=Math.min(spesa,COLF730.badante);return {spesa,base,detr:oltre?0:rs(base*0.19),oltre};}
  // 73 (voce 3; piano report/voce3-piano-bonus-casa-2026-12-22.md, conferme di 04): rate dei bonus casa dell'anno. L = [{id, tipo, rata, da, fino,
  // spesa?, perc?}]. L'anno della spesa è quello della prima di 10 rate, tranne dove è scritto (spesa):
  // sempre per «altro» (4, 5 o 10 rate), e per una voce accorciata con «Dal … in poi».
  // vecchie = rate di spese fino al 2021: contano per il trattamento integrativo (D.L. 3/2020). limite = rate di spese dal 2025: sopra
  // 75.000 € entrano nel limite dell'art. 16-ter con la quota di SPESA dell'anno (rata / percentuale; il bonus mobili è sempre al 50%)
  const annoSpesaCasa=b=>+b.spesa||(b.tipo==='altro'?0:+b.fino-9);
  const percCasa=b=>b.tipo==='mobili'?50:+b.perc||50;
  function casa730(L,y){const V=(Array.isArray(L)?L:[]).filter(b=>b&&+b.rata>0&&+b.da<=+y&&+b.fino>=+y),som=A=>rs(A.reduce((a,b)=>a+(+b.rata),0));
    return {n:V.length,tot:som(V),vecchie:som(V.filter(b=>annoSpesaCasa(b)>0&&annoSpesaCasa(b)<=2021)),
      limite:V.filter(b=>annoSpesaCasa(b)>=2025).map(b=>({spesa:rs(+b.rata*100/percCasa(b)),detr:+b.rata}))};}
  const SOGLIA730=12; // istruzioni 730/2026 p. 8: fino a 12 € per ogni imposta non si paga e non si rimborsa
  function stima730(dati){
    const y=+dati.y,ga=giorniAnno(y),i0=msG(`${y}-01-01`);
    const giorno=s=>Math.round((msG(s)-i0)/864e5);
    const periodo=(dal,al)=>{const a=dataOk(dal)&&dal.slice(0,4)==y?dal:`${y}-01-01`,b=dataOk(al)&&al.slice(0,4)==y?al:`${y}-12-31`;return [giorno(a),giorno(b)];};
    const unione=L=>{const s=new Set();for(const [a,b] of L)for(let d=Math.max(0,a);d<=Math.min(ga-1,b);d++)s.add(d);return s;};
    // 24c.66 · M4 (04 R-CU-1): l.cu = {R,irpef,cuneo,ti} della CU collegata al lavoro: le quattro voci di quel datore vengono tutte dalla CU
    const cuOk=c=>c&&+c.R>0?{R:rs(+c.R),irpef:rs(Math.max(0,+c.irpef||0)),cuneo:rs(Math.max(0,+c.cuneo||0)),ti:rs(Math.max(0,+c.ti||0))}:null;
    // 50 · NASpI (07 D1, 04 D1): reddito di lavoro dipendente pagato dall'INPS, con i suoi giorni. dati.naspi = {dal, al, R, irpef, cuneo, detr}
    const NA=dati.naspi&&+dati.naspi.R>0?dati.naspi:null;
    const numOk=v=>v!=null&&v!==''&&isFinite(+v)&&+v>=0?rs(+v):null;
    const lavori=(dati.lavori||[]).concat(NA?[{tipo:'naspi',R:+NA.R,dal:NA.dal,al:NA.al,naspi:{irpef:numOk(NA.irpef),cuneo:numOk(NA.cuneo),detr:NA.detr===true,rinuncia:NA.rinuncia===true}}]:[]);
    const FAM=dati.familiari&&Array.isArray(dati.familiari.lista)?dati.familiari.lista:[];
    const famBusta=FAM.length>0&&dati.familiari&&(dati.familiari.busta==='si'||dati.familiari.busta==='nonso'); // «non lo so» vale come sì (02)
    const famDi=(Rx,g)=>famBusta?rs(familiari730(FAM,Rx,y).tot*g/ga):0; // quello che il datore (o l'INPS) dà da solo sul suo reddito
    const lav=lavori.filter(l=>l&&REG730[l.tipo]&&(+l.R>0||cuOk(l.cu))).map(l=>{const p=periodo(l.dal,l.al),cu=l.tipo==='dom'?null:cuOk(l.cu);
      return Object.assign({},l,{R:rs(+l.R||0),cu,Rt:cu?cu.R:rs(+l.R||0),p,g:Math.max(0,p[1]-p[0]+1)});}).filter(l=>l.g>0);
    const pen=dati.pensione&&+dati.pensione.R>0?Object.assign({},dati.pensione,{R:rs(+dati.pensione.R),p:periodo(dati.pensione.dal,dati.pensione.al)}):null;
    const pr={R:rs(Math.max(0,+(dati.progetti||{}).R||0)),rit:rs(Math.max(0,+(dati.progetti||{}).rit||0))};
    // 79 · A1 (04 del 26/12, modello Redditi): dati.piva = {R: reddito della P.IVA ordinaria (compensi − costi), contrib: contributi
    // versati nell'anno (onere deducibile), rit: ritenute del 20% sulle fatture}. Con la P.IVA niente 730: un solo conto su tutti i redditi
    const PV=dati.piva&&(+dati.piva.R||+dati.piva.rit||+dati.piva.contrib)?{R:rs(+dati.piva.R||0),contrib:rs(Math.max(0,+dati.piva.contrib||0)),rit:rs(Math.max(0,+dati.piva.rit||0))}:null;
    // 52 (04, rigo E21): la quota INPS a carico del prestatore delle prestazioni occasionali è un onere deducibile: si toglie dal reddito
    // per l'IRPEF lorda e le addizionali; le detrazioni (anche art. 13 c. 5) restano sul reddito complessivo prima della deduzione (E6)
    const ded=Math.min(pr.R,rs(Math.max(0,+(dati.progetti||{}).ded||0)));
    // 24c.50 · A3 (04 t99 R-A3-3): un lavoro finito prima di un altro con «conguaglio con la CU del vecchio» = Sì va nel conguaglio del
    // datore dopo (il primo che inizia dopo la fine): quel datore ha fatto le tasse sulla somma, con i giorni di tutti e due
    // 24c.66 · M4 (04 R-CU-3): con la CU del nuovo datore conta solo quella (comprende già il vecchio, che non si somma); con la sola CU
    // del vecchio la CU non si usa e i due lavori restano stimati
    const gr=lav.map(l=>({tipo:l.tipo,R:l.R,g:l.g,b15:Math.max(0,+l.b15||0),unito:false,cu:l.cu,naspi:l.naspi||null}));
    for(const i of lav.map((l,i)=>i).sort((a,b)=>lav[a].p[0]-lav[b].p[0])){if(!lav[i].cong)continue;let j=-1;
      lav.forEach((l,k)=>{if(k!==i&&l.p[0]>lav[i].p[1]&&(j<0||l.p[0]<lav[j].p[0]))j=k;});
      if(j>=0){gr[j].R=rs(gr[j].R+gr[i].R);gr[j].g+=gr[i].g;gr[j].b15=rs(gr[j].b15+gr[i].b15);gr[i].unito=true;
        lav[i].cu=null;lav[i].Rt=gr[j].cu?0:lav[i].R;}}
    // 1 · quello che ha fatto ogni datore di lavoro (o l'INPS) da solo, con il conguaglio di fine anno sul suo reddito
    const buste=gr.filter(l=>!l.unito).map(l=>{const r=REG730[l.tipo];
      if(l.tipo==='dom')return {tipo:l.tipo,R:l.R,g:l.g,irpef:0,cuneo:0,ti:0};
      if(l.cu)return {tipo:l.tipo,R:l.cu.R,g:l.g,irpef:l.cu.irpef,cuneo:l.cu.cuneo,ti:l.cu.ti,cu:true};
      const lorda=irpefGrezza(l.R,y);
      // 50 · NASpI: il taglio del cuneo l'INPS lo dà da solo, salvo rinuncia (07 e 04 P1, messaggio INPS 3649/2026)
      const cuNaspi=l.naspi?(l.naspi.cuneo!=null?l.naspi.cuneo:l.naspi.rinuncia||y<2026?0:rs(l.R*cuneoPerc(l.R,l.R*ga/l.g))):0; // d'ufficio dal 2026
      // senza detrazioni chieste all'INPS: trattenuta piena, niente detrazioni né integrativo (07 D1)
      if(l.naspi&&!l.naspi.detr){const irpef=l.naspi.irpef!=null?l.naspi.irpef:rs(lorda);return {tipo:l.tipo,R:l.R,g:l.g,irpef,cuneo:cuNaspi,ti:0};}
      const fb=famDi(l.R,l.g),detr=(detrArt13(l.R)+(r.ult?ulteriore(l.R):0))*l.g/ga+fb;
      const stima={tipo:l.tipo,R:l.R,g:l.g,irpef:rs(Math.max(0,lorda-detr)),cuneo:r.cuneo?rs(l.R*cuneoPerc(l.R,l.R*ga/l.g)):0,ti:r.ti?tiGiusto(l.R,l.g,ga,lorda,fb,l.b15?irpefGrezza(l.R+l.b15,y):null):0};
      if(l.naspi){if(l.naspi.irpef!=null)stima.irpef=l.naspi.irpef;stima.cuneo=cuNaspi;} // scritte dalla CU dell'INPS, o la rinuncia
      return stima;});
    let penB=null;if(pen){const g=Math.max(0,pen.p[1]-pen.p[0]+1);penB={R:pen.R,g,irpef:rs(Math.max(0,irpefGrezza(pen.R,y)-(pen.senzaDetrazione?0:detrPens730(pen.R,g,y)+famDi(pen.R,g))))};}
    // 24c.50 · A1 (04 t99 R-A1-7): le somme al 15% restano fuori dal reddito fino a 1.500 € in tutto l'anno; la parte oltre torna a IRPEF
    const tot15=rs(gr.reduce((a,l)=>a+l.b15,0)),oltre15=rs(Math.max(0,tot15-TETTO15)),in15=rs(tot15-oltre15);
    // 74 (voce 9, conferme di 04): dati.assegno.ric = assegno periodico ricevuto dal coniuge o ex, un reddito (art. 50 lett. i) senza ritenute
    const assR=rs(Math.max(0,+(dati.assegno||{}).ric||0));
    // 75 (voce 6, conferme di 04): dati.affitto = {ced, fab, imposta, pagati} (CasaCalc.redditi) = canoni in cedolare secca, reddito dei fabbricati
    // che entra nell'IRPEF, imposta cedolare dell'anno e acconti già pagati. I canoni in cedolare non sono tassati qui, ma contano in ogni
    // limite di reddito (art. 3 c. 7 D.Lgs. 23/2011): Rd, non R. La capienza dell'integrativo guarda l'imposta, quindi la cedolare non c'entra
    const posA=k=>rs(Math.max(0,+(dati.affitto||{})[k]||0)),AF={ced:posA('ced'),fab:posA('fab'),imposta:posA('imposta'),pagati:posA('pagati')};
    // 2 · il conto sulla somma (R-730 §1.3): giorni sovrapposti una volta sola, prima al lavoro
    const R=rs(Math.max(0,lav.reduce((a,l)=>a+l.Rt,0)+(pen?pen.R:0)+pr.R+oltre15+assR+AF.fab+(PV?PV.R:0))),Rd=rs(R+AF.ced);
    const gg=f=>unione(lav.filter(f).map(l=>l.p));
    const dLav=gg(()=>true),gLav=dLav.size,gUlt=gg(l=>REG730[l.tipo].ult).size,gTi=gg(l=>REG730[l.tipo].ti).size;
    const dCun=gg(l=>REG730[l.tipo].cuneo),gCun=dCun.size;
    let gPen=0;if(pen)for(let d=Math.max(0,pen.p[0]);d<=Math.min(ga-1,pen.p[1]);d++)if(!dLav.has(d))gPen++;
    // 70 (voce 7, conferme di 04): dati.oneri.fondo = versamenti al fondo pensione fatti dal proprio conto, già nel limite (PenCalc.fondo730)
    const dedF=Math.min(rs(Math.max(0,R-ded)),rs(Math.max(0,+(dati.oneri||{}).fondo||0)));
    // 72 (voce 8): dati.oneri.colf = contributi per colf e badanti pagati dalla famiglia, senza la quota del lavoratore
    const dedC=Math.min(rs(Math.max(0,R-ded-dedF)),COLF730.max,rs(Math.max(0,+(dati.oneri||{}).colf||0)));
    // 74 (voce 9): dati.oneri.mant = assegno periodico pagato al coniuge o ex (art. 10 c. 1 lett. c)
    const dedM=Math.min(rs(Math.max(0,R-ded-dedF-dedC)),rs(Math.max(0,+(dati.oneri||{}).mant||0)));
    const dedP=PV?Math.min(rs(Math.max(0,R-ded-dedF-dedC-dedM)),PV.contrib):0; // 79: contributi della P.IVA versati nell'anno
    const imponibile=rs(Math.max(0,R-ded-dedF-dedC-dedM-dedP)),lorda=rs(irpefGrezza(imponibile,y));
    let c1=lav.length?rs(detrArt13(Rd)*gLav/ga):0,c3=pen&&!pen.senzaDetrazione?detrPens730(Rd,gPen,y):0;
    const ult=gUlt?rs(ulteriore(Rd)*gUlt/ga):0;let c5=!lav.length&&!pen&&pr.R>0?detrOcc730(Rd):0;
    // 74: con l'assegno ricevuto c'è la detrazione dell'art. 13 c. 5-bis (gli importi della pensione, per tutto l'anno e senza i 50 € del c. 3-bis).
    // Non si somma alle altre dell'art. 13: vale la più alta (04). Cuneo e ulteriore detrazione restano
    let c5b=assR>0?detrPens730(Rd,ga,y,true):0;if(c5b>rs(c1+c3+c5))c1=c3=c5=0;else c5b=0;
    // 79 (04 punto 3): con la P.IVA una sola detrazione da lavoro, la più alta tra dipendente e pensione (c. 1 e 3) e autonomi (c. 5, con i
    // 50 € del c. 5-ter tra 11.000 e 17.000 €, solo se vince). Non si sommano
    let detrUsata='';if(PV){const aut=rs(detrOcc730(Rd)+(Rd>11000&&Rd<=17000?50:0));if(aut>rs(c1+c3+c5+c5b)){c1=c3=c5b=0;c5=aut;detrUsata='aut';}else detrUsata=c1||c3?'lav':c5b?'ass':'';}
    // 50: familiari (art. 12) e spese sanitarie (19%) con le altre detrazioni, un solo tetto a zero (07 e 04 D3)
    const fam=familiari730(FAM,Rd,y),san=sanitarie730(dati.sanitarie&&dati.sanitarie.base);
    // 69: affitto (art. 16) prima delle spese, e quello che non trova spazio si rimborsa (c. 1-sexies); le altre spese con le sanitarie
    // 73: le rate dei bonus casa di spese dal 2025 entrano nello stesso limite delle altre spese (art. 16-ter), anche quando la lista delle altre è vuota
    const casa=casa730(dati.casa&&dati.casa.lista,y),LA=dati.altre&&Array.isArray(dati.altre.lista)?dati.altre:null,LX=LA||dati.casa||{};
    const A0=LA||casa.limite.length?altre730(LA?LA.lista:[],{y,R:Rd,figli:LX.figli,disabile:LX.disabile,casa:casa.limite}):null,AL=LA?A0:null,alt=AL||{affitto:0,tot:0,mutuo21:0};
    const bad=badante730(dati.badante,Rd); // 72: dati.badante = {spesa, altri: redditi che contano solo per il limite (forfettario)}
    // affitto (art. 16): si confronta con l'imposta meno le sole detrazioni degli artt. 12 e 13 (04, 23/12): l'ulteriore detrazione non conta
    const spazio=Math.max(0,lorda-c1-c3-c5-c5b-fam.tot),affUsato=Math.min(alt.affitto,spazio),affRimborso=rs(alt.affitto-affUsato);
    // 73: le rate casa si tolgono per ultime; quello che non trova spazio si perde (non si rimborsa e non passa all'anno dopo)
    const primaCasa=rs(Math.max(0,lorda-c1-c3-ult-c5-c5b-fam.tot-affUsato-san.detr-alt.tot-bad.detr));
    casa.fuori=casa.limite.length?rs(casa.limite.reduce((a,c)=>a+c.detr,0)-A0.casa):0;casa.tetto=casa.limite.length?A0.limite:null;delete casa.limite;
    casa.usata=rs(Math.min(rs(casa.tot-casa.fuori),primaCasa));casa.persa=rs(casa.tot-casa.fuori-casa.usata);
    const netta=rs(primaCasa-casa.usata),perso=rs(Math.max(0,san.detr+alt.tot+bad.detr-Math.max(0,spazio-affUsato-ult)));
    const Rdip=rs(lav.filter(l=>REG730[l.tipo].cuneo).reduce((a,l)=>a+l.Rt,0));
    const cuneo=gCun&&Rdip>0?rs(Rdip*cuneoPerc(Rd,Rdip*ga/gCun)):0; // c. 5: percentuale sul reddito di lavoro dipendente rapportato all'anno
    // 70 (04, voce 8 §2; circolare 29/E/2020): fino a 15.000 € la capienza guarda l'imposta sui soli redditi che danno diritto all'integrativo.
    // Compensi occasionali, pensione e oneri deducibili non entrano. Tra 15.000 e 28.000 € conta la lorda vera, già ridotta dagli oneri
    const Rti=rs(lav.filter(l=>REG730[l.tipo].ti).reduce((a,l)=>a+l.Rt,0)+oltre15);
    const ti=gTi?tiGiusto(Rd,gTi,ga,lorda,rs(fam.tot+alt.mutuo21+casa.vecchie),irpefGrezza(Rti+in15,y)):0; // 50: i familiari contano, le spese sanitarie no (D2); 69: contano anche i mutui firmati entro il 2021 (D.L. 3/2020); 73: e le rate casa di spese fino al 2021
    // 3 · differenze
    const irpefTratt=rs(buste.reduce((a,b)=>a+b.irpef,0)+(penB?penB.irpef:0)),cuneoRic=rs(buste.reduce((a,b)=>a+b.cuneo,0)),tiRic=rs(buste.reduce((a,b)=>a+b.ti,0));
    const ritPiva=PV?PV.rit:0,irpefCalc=rs(netta-irpefTratt-pr.rit-ritPiva-(cuneo-cuneoRic)-(ti-tiRic)-affRimborso);
    // addizionali solo sui redditi senza addizionali in busta (progetti e lavoro domestico), con le aliquote scritte (R-730 §1.6)
    const senzaAdd=rs(Math.max(0,pr.R-ded+lav.filter(l=>l.tipo==='dom').reduce((a,l)=>a+l.Rt,0)+assR+AF.fab-dedF-dedC-dedM+(PV?PV.R-dedP:0))); /* 79: anche il reddito della P.IVA */const A=dati.add||{};
    const aliq=v=>{const x=typeof v==="number"?v:numB(v);return x!=null&&x>=0&&x<=5?x:null;};
    const reg=aliq(A.reg),com=aliq(A.com);
    const dovuta=netta>0; /* 53 (04 F1): art. 50 c. 3 D.Lgs. 446/1997 e art. 1 c. 4 D.Lgs. 360/1998, senza IRPEF netta niente addizionali */
    const regCalc=reg!=null&&dovuta?rs(senzaAdd*reg/100):0,comCalc=com!=null&&dovuta?rs(senzaAdd*com/100):0;
    const soglia=v=>Math.abs(v)<=SOGLIA730?0:v;
    const voci={irpef:soglia(irpefCalc),reg:soglia(regCalc),com:soglia(comCalc),ced:soglia(rs(AF.imposta-AF.pagati))};
    const risultato=rs(voci.irpef+voci.reg+voci.com+voci.ced); // 75: anche la cedolare secca si paga con il 730
    // acconto per l'anno dopo (R-730 §1.7, decisione H): base = IRPEF netta − IRPEF trattenuta − ritenute, senza cuneo e integrativo
    const baseAcc=rs(netta-irpefTratt-pr.rit-ritPiva),acconto=acconto730(baseAcc);
    // quando (R-730 §1.8, P11-P12): dati.luglio = chi paga a luglio dell'anno dopo: 'lavoro' (in busta da luglio), 'pensione'
    // (dalla pensione di agosto o settembre) o niente (senza sostituto: debito con F24, credito da dicembre)
    const quando=dati.luglio==='lavoro'?'lavoro':dati.luglio==='pensione'?'pensione':'senza';
    return {y,R,Rd,affitto:AF.ced||AF.fab?Object.assign(AF,{saldo:rs(AF.imposta-AF.pagati),acconto:acconto730(AF.imposta)}):null,oneri:{inps:ded,fondo:dedF,colf:dedC,mant:dedM},imponibile,lorda,detrazioni:{c1,c3,ult,c5,c5b,fam:fam.tot,san:san.detr},familiari:Object.assign(fam,{busta:famBusta}),sanitarie:san,altre:AL?Object.assign(AL,{affUsato:rs(affUsato),affRimborso}):null,badante:bad,casa,perso,naspi:NA?{R:rs(+NA.R)}:null,assegno:assR?{R:assR}:null,giorni:{lavoro:gLav,pensione:gPen},netta,irpefTratt,ritProgetti:pr.rit,
      cuneo:{spetta:cuneo,ricevuto:cuneoRic},ti:{spetta:ti,ricevuto:tiRic},buste,pensione:penB,
      calcolato:{irpef:irpefCalc,reg:regCalc,com:comCalc,ced:rs(AF.imposta-AF.pagati)},voci,senzaAdd,aliquote:reg!=null||com!=null,risultato,acconto,quando,
      separati:buste.length+(penB?1:0)+(pr.R>0?1:0)+(assR>0?1:0)+(AF.ced||AF.fab?1:0),
      sost15:{base:in15,imposta:rs(in15*0.15),oltre:oltre15,tot:tot15}, // 24c.50 · A1 // 24c.50 · A3: redditi che nessuno ha sommato (un lavoro unito con il conguaglio non conta)
      restituisce:tiRic-ti>0.005||cuneoRic-cuneo>0.005,baseAcc,netta,irpefTratt,piva:PV?{R:PV.R,ded:dedP,rit:PV.rit,usata:detrUsata}:null};}
  const SP={TFR_RIV,coeffTfr,rivTfr,dicDopo,sostDi,baseSost,applica15,TETTO15,tfrTassa,tfrDiBase,mesiTfr,bustaConTfr,TFR_MAX_MESI,CONTRATTI,contrattoDaNome,inContratto,mensilitaDi,mensilitaPagate,mesiMaturati,pagaMensilita,detrArt13,ulteriore,tiGiusto,cuneoPerc,addYm,contesto};

  g.StipCalc={TIPO_BANCA,boDi,bancaOre,bancaUsata,pad,r2,num,dataOk,controlloBusta,toMin,giornoSett,pasqua,festivo,parseLocali,CAT,PAGATE,LAVORO,ENTE,SENZA_NOTA,TIPO_CASSA,cassaDi,cassaMese,oreContratto,CIG,cigAnno,TIPI_ENTE,tipiEnteDi,pctAssenza,pctScritta,PCT_INAIL,oraria,previsto,oreAssenza,giorniLavorativi,minNotte,vociGiorno,calcolaMese,trattenute,saldi,tipoDi,stimaStipendio,SP,assenzaPagata,TIPO_CHIUSO,tfrMese,tfrComeDi,trattScritte,trattenuteBuste,
    TIPI_RAPPORTO,tipoRapportoDi,settoreDi,altraCassaDi,malattiaInps,lordiSport,tfrFine,casa730,annoSpesaCasa,percCasa,stima730,acconto730,detrOcc730,familiari730,mesiFiglio730,sanitarie730,altre730,COLF730,affitto730,valori730,aliqContributi};
})(typeof window!=='undefined'?window:globalThis);
