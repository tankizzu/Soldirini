'use strict';
// ================= P3 Partita IVA (v28) · lettore dei file firmati .p7m (CMS SignedData), senza librerie =================
// Dal prototipo di 03 (consegne/03-piva-p3-t95-prototipo-p7m.js, regole XA2 e XA9): prende SOLO il contenuto firmato
// (ContentInfo → SignedData → encapContentInfo → [0] → OCTET STRING, anche a pezzi), DER o BER, anche in base64 o PEM.
// Certificati, firme e attributi non si leggono. LA FIRMA NON SI VERIFICA: l'app non dice mai «firma valida».
// Limiti: lunghezze su al massimo 4 byte e mai oltre la fine, profondità 12, 10.000 figli, uscita ≤ 5 MB, al massimo 3 involucri.
(function (g) {
  const MAX = 5 * 1024 * 1024, PROF = 12;
  class Err extends Error {}
  function tlv(b, p, fine) {
    if (p + 2 > fine) throw new Err('corto');
    const tag = b[p++]; if ((tag & 0x1f) === 0x1f) throw new Err('tag lungo');
    let l = b[p++], ind = false;
    if (l === 0x80) { ind = true; l = -1; }
    else if (l & 0x80) { const n = l & 0x7f; if (n < 1 || n > 4 || p + n > fine) throw new Err('lunghezza'); l = 0; for (let i = 0; i < n; i++) l = l * 256 + b[p++]; }
    if (!ind && p + l > fine) throw new Err('oltre la fine');
    return { tag, cost: !!(tag & 0x20), ini: p, fine: ind ? -1 : p + l, ind };
  }
  // figli di un nodo costruito (anche a lunghezza indefinita)
  function figli(b, n, fine, prof) {
    if (prof > PROF) throw new Err('troppo annidato');
    const out = []; let p = n.ini; const lim = n.ind ? fine : n.fine;
    while (p < lim) {
      if (n.ind && b[p] === 0 && b[p + 1] === 0) { n.fine = p + 2; return out; }
      const c = tlv(b, p, lim);
      if (c.ind) { if (!c.cost) throw new Err('indefinito primitivo'); figli(b, c, lim, prof + 1); }
      out.push(c); p = c.fine;
      if (out.length > 10000) throw new Err('troppi');
    }
    if (n.ind) throw new Err('manca la fine');
    return out;
  }
  const OID_SD = [0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x07, 0x02], OID_DATA = [0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x07, 0x01];
  const eqOid = (b, n, o) => n.tag === 0x06 && n.fine - n.ini === o.length && o.every((v, i) => b[n.ini + i] === v);
  function ottetti(b, n, fine, prof, acc) { // OCTET STRING semplice o a pezzi
    // 03 C1: il totale si tiene a parte (risommare l'elenco a ogni pezzo faceva crescere il tempo al quadrato) e i pezzi sono al massimo 100.000
    if (n.tag === 0x04) { acc.push(b.subarray(n.ini, n.fine)); acc.tot = (acc.tot || 0) + (n.fine - n.ini); if (acc.tot > MAX || acc.length > 100000) throw new Err('troppo grande'); }
    else if (n.tag === 0x24) { for (const c of figli(b, n, fine, prof + 1)) ottetti(b, c, n.fine > 0 ? n.fine : fine, prof + 1, acc); }
    else throw new Err('non ottetti');
  }
  // .p7m in base64 (anche con l'intestazione PEM)
  function base64se(b) {
    if (b[0] === 0x30) return b;
    let s = new TextDecoder('latin1').decode(b.subarray(0, MAX * 2));
    s = s.replace(/-----(BEGIN|END)[^-]*-----/g, '').replace(/\s+/g, '');
    if (!s || !/^[A-Za-z0-9+/]+={0,2}$/.test(s)) throw new Err('non base64');
    if (s.length > MAX * 2) throw new Err('file grande');
    let t; try { t = atob(s); } catch (e) { throw new Err('base64'); }
    const o = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) o[i] = t.charCodeAt(i); return o;
  }
  function estrai(input) {
    if (input.length > MAX * 2) throw new Err('file grande');
    const b = base64se(input), fine = b.length;
    const ci = tlv(b, 0, fine); if (ci.tag !== 0x30) throw new Err('non CMS');
    const [oid, c0] = figli(b, ci, fine, 1); if (!oid || !eqOid(b, oid, OID_SD) || !c0 || c0.tag !== 0xa0) throw new Err('non SignedData');
    const [sd] = figli(b, c0, fine, 2); if (!sd || sd.tag !== 0x30) throw new Err('SD');
    const eci = figli(b, sd, fine, 3)[2]; if (!eci || eci.tag !== 0x30) throw new Err('eci');
    const [eoid, e0] = figli(b, eci, fine, 4); if (!eoid || !eqOid(b, eoid, OID_DATA)) throw new Err('non dati');
    if (!e0 || e0.tag !== 0xa0) throw new Err('firma staccata'); // contenuto fuori dal file (.p7s)
    const [os] = figli(b, e0, fine, 5); if (!os) throw new Err('vuoto');
    const acc = []; ottetti(b, os, fine, 5, acc);
    const out = new Uint8Array(acc.reduce((a, x) => a + x.length, 0)); let p = 0; for (const x of acc) { out.set(x, p); p += x.length; }
    return out;
  }
  // firma su firma: al massimo 3 involucri. Ritorna i byte del contenuto (non fidato: passa da tutte le regole dell'XML).
  function estraiTutto(b) { let x = estrai(b); for (let i = 0; i < 2 && x[0] === 0x30; i++) { try { x = estrai(x); } catch (e) { break; } } return x; }
  g.P7m = { estrai, estraiTutto, Err, MAX };
})(window);
