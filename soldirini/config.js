// 24c.44 (D-061, D-122, fase 0 del trasloco): configurazione in un posto solo.
// PONTE: false finché l'app è al suo indirizzo; true solo nella versione «ponte» al vecchio indirizzo, insieme a NUOVO_INDIRIZZO.
// NUOVO_INDIRIZZO: l'indirizzo nuovo, completo (es. 'https://<org>.github.io/'); vuoto fino al trasloco. Senza un indirizzo
// https valido il ponte resta spento anche con PONTE = true.
// FORMATO_DATI (R-T1 di 03 t33): numero del «formato dei dati» scritto nelle proprietà private del file dati su Drive. Lo alza
// la prima versione che cambia la forma dei dati; una versione con un numero più basso di quello su Drive non scrive più su Drive.
// Questo file non contiene dati personali.
window.SOLDIRINI_CONFIG = Object.freeze({
  PONTE: false,
  NUOVO_INDIRIZZO: '',
  FORMATO_DATI: 2 // v26 (03 t92 C): la partita IVA cambia la forma dei dati; le versioni con 1 (24c.44, 25) non scrivono più su Drive
});
