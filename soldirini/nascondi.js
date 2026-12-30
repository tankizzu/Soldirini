// 85 (punto 5 di 02): «Nascondi importi» non sfoca più le cifre, le sostituisce con «•••» (il «€» resta: «••• €»).
// Il testo vero non resta nella pagina finché gli importi sono nascosti: si tiene solo qui, in memoria, per rimetterlo quando
// si tocca di nuovo l'occhio. Vale per gli stessi elementi che prima si sfocavano (index.html e scena.css), anche quando
// la pagina li ridisegna: un MutationObserver li rimaschera prima che il browser li mostri.
(function (g) {
  const SEL = ['#rieQuad .heroDet>button.hcel>b', '.scenarie .cifra span:first-child', '.scenarie .scarto', '.scenarie .frase b', '#srEU .frase b',
    '.scenarie .barra>b', '#srEU .barra>b', '.scenarie .srRiga b', '.scenarie .srR>b', '.p7tot b>span', '.vai730 .sum', '#v-detr .alSotto', '#p7Nota',
    '.casaFuori', '.casaPersa b', '#casBody .scr small', '#casBody .kv b', '.hero b', '.hero .rim b', '.kv b', 'details.fold>summary .sum', '#daySum b',
    '.sprow b', '.due b', '.bai small', '.ev.sp', '.ev.fx', '.rbar small', '.obp b', '.mnt', '.gia .am', '#rieQuad b', '#rieTot .rim .barra', '#tasBox b',
    '#calSpesi b', '.hero small.det'].join(',');
  const CIFRE = /[−\-+]?\s?\d[\d.,]*/g;
  const vere = new Map(); // nodo di testo → { vero, messo }
  const attivo = () => document.body && document.body.classList.contains('nascondi');
  function maschera() {
    for (const el of document.querySelectorAll(SEL)) {
      const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let t;
      while ((t = tw.nextNode())) {
        const r = vere.get(t); if (r && t.nodeValue === r.messo) continue;
        const vero = t.nodeValue; if (!/\d/.test(vero)) continue;
        const messo = vero.replace(CIFRE, '•••'); vere.set(t, { vero, messo }); t.nodeValue = messo;
      }
    }
  }
  function rimetti() {
    for (const [t, r] of vere) if (t.isConnected && t.nodeValue === r.messo) t.nodeValue = r.vero;
    vere.clear();
  }
  let fermo = false; // le mie stesse modifiche non ripartono
  const giro = () => { if (fermo) return; fermo = true; try { if (attivo()) maschera(); else if (vere.size) rimetti(); } finally { fermo = false; } };
  const oss = new MutationObserver(() => { giro(); oss.takeRecords(); });
  function avvia() { oss.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class'] }); giro(); }
  if (document.body) avvia(); else document.addEventListener('DOMContentLoaded', avvia);
  // le prove e il codice che legge una cifra mostrata possono chiedere quella vera
  g.Nascosti = { vero: el => { let s = ''; const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let t; while ((t = tw.nextNode())) { const r = vere.get(t); s += r && t.nodeValue === r.messo ? r.vero : t.nodeValue; } return s; }, giro };
})(window);
