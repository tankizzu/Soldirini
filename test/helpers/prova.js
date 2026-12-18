// v24csp: come @playwright/test, ma ogni prova fallisce se una pagina ha avuto anche un solo blocco CSP
// (punto C del compito CSP: "in tutte le prove esistenti, un blocco fa fallire la prova").
// Le prove che provocano blocchi apposta chiamano consentiBlocchiCsp() e controllano da sole cosa è stato bloccato.
'use strict';
const base = require('@playwright/test');
const { blocchiCsp } = require('./google-finto');
let consentiti = false;
// 54 (stile Scena S1): le sezioni delle Impostazioni si aprono come fogli dal basso, con un velo che copre la pagina e la
// chiude al tocco. Le prove scritte prima toccano una sezione dopo l'altra (o i pulsanti della pagina) senza chiudere la
// precedente: per loro il velo lascia passare il tocco, come se la persona chiudesse il foglio e poi toccasse. scena.js chiude
// comunque l'altra sezione aperta. Le prove del foglio vero (v54) lo tengono acceso con window.__veloVero = true.
const VELO = `addEventListener('DOMContentLoaded', () => { if (window.__veloVero) return; const s = document.createElement('style');
  s.textContent = '#v-pro .stack>details.fold[open]>summary::before{pointer-events:none}'; document.head.appendChild(s); });`;
const conVelo = new WeakSet();
async function senzaVelo(ctx) { if (conVelo.has(ctx)) return; conVelo.add(ctx); await ctx.addInitScript(VELO); }
const test = base.test.extend({
  context: async ({ context }, use) => { await senzaVelo(context); await use(context); },
  veloPassante: [async ({ browser }, use) => {
    if (!browser.__velo) {
      browser.__velo = true;
      const nuovo = browser.newContext.bind(browser);
      browser.newContext = async (...a) => { const c = await nuovo(...a); await senzaVelo(c); return c; };
    }
    await use();
  }, { auto: true }],
  controlloCsp: [async ({}, use) => {
    blocchiCsp.length = 0; consentiti = false;
    await use();
    if (!consentiti && blocchiCsp.length) throw new Error('Blocchi della politica di sicurezza (CSP): ' + JSON.stringify(blocchiCsp));
  }, { auto: true }],
  // 24.1: i "telefoni finti" (contesti del browser aperti con nuovoDispositivo) si chiudono alla fine di ogni prova.
  // Prima restavano aperti fino alla fine della suite, ciascuno con l'app in esecuzione: la memoria cresceva e verso
  // la fine una pagina poteva chiudersi da sola ("Target crashed"), nelle prove più pesanti (PDF e immagini).
  // Si chiudono solo quelli aperti durante la prova: quelli preparati in beforeAll per tutto il file restano.
  chiudiContesti: [async ({ browser }, use) => {
    const prima = new Set(browser.contexts());
    await use();
    await Promise.all(browser.contexts().filter(c => !prima.has(c)).map(c => c.close().catch(() => {})));
  }, { auto: true }]
});
const consentiBlocchiCsp = () => { consentiti = true; return blocchiCsp; };
module.exports = { ...base, test, consentiBlocchiCsp, blocchiCsp };
