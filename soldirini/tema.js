// Apertura senza lampi: il tema scelto in Impostazioni (chiaro o scuro) si mette prima che la pagina si disegni.
// Prima si vedeva un attimo il tema del telefono, poi quello scelto, perché le Impostazioni arrivano solo dopo la lettura dei dati.
// In memoria c'è solo «light» o «dark» (una preferenza di visualizzazione, nessun dato); la scrive applyTema() in plus.js.
try { const t = localStorage.getItem('soldirini-tema'); if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t; } catch (e) { }
// 62 (§6 B1, per i mancini): anche il lato della barra in basso, «dx» se scelto (solo una preferenza di visualizzazione, nessun dato)
try { if (localStorage.getItem('soldirini-barra') === 'dx') document.documentElement.dataset.barra = 'dx'; } catch (e) { }
