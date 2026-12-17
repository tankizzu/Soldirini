// Cedolino della pensione FINTO, con voci simili a quelle delle guide INPS. Tutti i dati sono inventati (D-089): nessun nome,
// codice fiscale o importo reale. Disegnato su una tela nel browser e restituito come PNG o JPEG.
// opz.codici: un codice di voce prima di ogni riga ("001") · opz.abbrev: voci abbreviate (ADD.LE REG.LE, RITENUTE IRPEF)
// opz.foto: {ruota: gradi, ombra: 0-1, scala, sfoca, prospettiva: gradi} = come una foto fatta col telefono
function disegnaCedolinoFinto(opz = {}) {
  const W = 1240, Hh = 900, c = document.createElement('canvas'); c.width = W; c.height = Hh; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#111';
  const T = (s, x, y, px = 22, b = false) => { g.font = `${b ? 'bold ' : ''}${px}px Arial, Helvetica, sans-serif`; g.fillText(s, x, y); };
  const D = (s, xr, y, px = 22) => { g.font = `${px}px Arial, Helvetica, sans-serif`; g.fillText(s, xr - g.measureText(s).width, y); };
  T('ISTITUTO DI PREVIDENZA', 60, 60, 26, true); T('CEDOLINO DELLA PENSIONE', 760, 60, 26, true);
  T('PENSIONATO DI PROVA', 60, 105); T('RATA DI MARZO 2026', 760, 105, 22, true);
  T('PAGAMENTO CON VALUTA 2 MARZO 2026', 60, 145);
  g.fillRect(60, 170, W - 120, 2);
  T('DESCRIZIONE', 60, 205, 20, true); T('IMPORTO', 1050, 205, 20, true);
  const a = opz.abbrev;
  const righe = [['001', 'PENSIONE LORDA', '1.480,32'], ['002', 'IMPORTO LORDO DEL PAGAMENTO', '1.480,32'],
    ['101', a ? 'RITENUTE IRPEF' : 'TRATTENUTE IRPEF', '201,17'], ['102', a ? 'ADD.LE REG.LE' : 'ADDIZIONALE REGIONALE', '18,40'],
    ['103', a ? 'ADD.LE COM.LE' : 'ADDIZIONALE COMUNALE', '6,90'], ['104', a ? 'ACCONTO ADD.LE COM.LE' : 'ACCONTO ADDIZIONALE COMUNALE', '2,75'],
    ['900', 'IMPORTO NETTO DEL PAGAMENTO', '1.251,10']];
  righe.forEach(([k, d, v], i) => { const y = 250 + i * 48; const b = i === righe.length - 1; if (opz.codici) T(k, 60, y, 22, b); T(d, opz.codici ? 140 : 60, y, 22, b); D(v, 1160, y, 22); });
  g.fillRect(60, 250 + righe.length * 48 - 10, W - 120, 2);
  T('Le voci del cedolino sono inventate per le prove.', 60, 720, 18);
  const f = opz.foto; if (!f) return c.toDataURL('image/png');
  const s = f.scala || 0.7, W2 = Math.round(W * s * 1.08), H2 = Math.round(Hh * s * 1.12), c2 = document.createElement('canvas'); c2.width = W2; c2.height = H2;
  const g2 = c2.getContext('2d'); g2.fillStyle = '#d8d4cc'; g2.fillRect(0, 0, W2, H2); // il tavolo intorno al foglio
  g2.save(); g2.translate(W2 / 2, H2 / 2); g2.rotate((f.ruota || 0) * Math.PI / 180); g2.filter = `blur(${f.sfoca ?? 0.5}px)`;
  g2.drawImage(c, -W * s / 2, -Hh * s / 2, W * s, Hh * s); g2.restore(); g2.filter = 'none';
  if (f.ombra) { const gr = g2.createLinearGradient(0, 0, W2, H2 * 0.6); gr.addColorStop(0, `rgba(0,0,0,${f.ombra})`); gr.addColorStop(0.7, 'rgba(0,0,0,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, W2, H2); }
  g2.globalCompositeOperation = 'multiply'; g2.fillStyle = 'rgb(236,231,220)'; g2.fillRect(0, 0, W2, H2);
  return c2.toDataURL('image/jpeg', 0.75);
}
const ATTESI_CEDOLINO = { pensioneLorda: 1480.32, lordoPagamento: 1480.32, irpef: 201.17, addReg: 18.4, addComSaldo: 6.9, addComAcconto: 2.75, netto: 1251.1, mese: '2026-03', dataAccredito: '2026-03-02' };
module.exports = { disegnaCedolinoFinto, ATTESI_CEDOLINO };
