// 46: righe di attivita.js e soldi.js della 45, prima che le regole passassero a spesecalc.js e soldicalc.js.
// Servono alle prove v44 (C1), v45 (N1) e v46 per confrontare le regole nuove con quelle di prima. Non è codice del sito.
const RE_MESE=/^\d{4}-(0[1-9]|1[0-2])$/;
const mesePrima=m=>{let y=+m.slice(0,4),n=+m.slice(5)-1;if(!n){n=12;y--;}return `${y}-${pad(n)}`;};
window.meseContoDi=(data,mc)=>{const m=data.slice(0,7);return typeof mc==='string'&&RE_MESE.test(mc)&&mc===mesePrima(m)?mc:m;}; // anche mc === mese della data (24c.12): conta lì
const addMese=(ym,n)=>{const d=new Date(+ym.slice(0,4),+ym.slice(5)-1+n,1);return `${d.getFullYear()}-${pad(d.getMonth()+1)}`;};
const meseDopo=m=>{let y=+m.slice(0,4),n=+m.slice(5)+1;if(n>12){n=1;y++;}return `${y}-${pad(n)}`;};
