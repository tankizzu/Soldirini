// Aiuti delle prove di P3 (v28): file FatturaPA 1.2.3 inventati (D-089), costruiti come testo per poter provare anche i valori rovinati.
// Tutti i default: TD01, cedente = partita IVA dell'utente delle prove, Divisa EUR, RF19, cliente azienda con partita IVA.
'use strict';
const fs = require('fs'), path = require('path');
const { PIVA_U, PIVA_C } = require('./fatture');
const e = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const tag = (n, v) => v == null ? '' : `<${n}>${v}</${n}>`;

// o = {td, divisa, numero, data, righe:[{desc, q, prezzo, tot, natura}], riepilogo:[{imp, iva, natura}], totale, cassa:[{tipo, al, importo}],
//      bollo, ritenute:[{tipo, importo}], pagamenti:[importo], allegati, arrotondamento, extraBody, collegate:[{id, data}] (P5, TD04)}
function body(o = {}) {
  const righe = o.righe || [{ desc: 'Progettazione grafica', q: '1.00', prezzo: '1000.00', tot: '1000.00' }];
  const rip = o.riepilogo || [{ imp: '1000.00', iva: '0.00', natura: 'N2.2' }];
  const linee = righe.map((r, i) => `<DettaglioLinee><NumeroLinea>${i + 1}</NumeroLinea>${tag('Descrizione', r.desc == null ? null : e(r.desc))}${tag('Quantita', r.q)}${tag('PrezzoUnitario', r.prezzo)}${tag('PrezzoTotale', r.tot)}<AliquotaIVA>0.00</AliquotaIVA>${tag('Natura', r.natura || 'N2.2')}</DettaglioLinee>`).join('');
  const riep = rip.map(r => `<DatiRiepilogo><AliquotaIVA>${r.al || '0.00'}</AliquotaIVA>${tag('Natura', r.natura === undefined ? 'N2.2' : r.natura)}<ImponibileImporto>${r.imp}</ImponibileImporto><Imposta>${r.iva}</Imposta>${tag('EsigibilitaIVA', r.esig)}</DatiRiepilogo>`).join('');
  const rit = (o.ritenute || []).map(r => `<DatiRitenuta><TipoRitenuta>${r.tipo}</TipoRitenuta><ImportoRitenuta>${r.importo}</ImportoRitenuta><AliquotaRitenuta>20.00</AliquotaRitenuta><CausalePagamento>A</CausalePagamento></DatiRitenuta>`).join('');
  const cassa = (o.cassa || []).map(c => `<DatiCassaPrevidenziale><TipoCassa>${c.tipo || 'TC22'}</TipoCassa><AlCassa>${c.al || '4.00'}</AlCassa><ImportoContributoCassa>${c.importo}</ImportoContributoCassa><ImponibileCassa>1000.00</ImponibileCassa><AliquotaIVA>0.00</AliquotaIVA><Natura>N2.2</Natura></DatiCassaPrevidenziale>`).join('');
  const bollo = o.bollo ? `<DatiBollo><BolloVirtuale>SI</BolloVirtuale><ImportoBollo>${o.bollo}</ImportoBollo></DatiBollo>` : '';
  const pag = o.pagamenti ? `<DatiPagamento><CondizioniPagamento>TP02</CondizioniPagamento>${o.pagamenti.map(p => `<DettaglioPagamento><ModalitaPagamento>MP05</ModalitaPagamento><ImportoPagamento>${p}</ImportoPagamento><IBAN>${o.iban || 'IT60X0542811101000000123456'}</IBAN></DettaglioPagamento>`).join('')}</DatiPagamento>` : '';
  const all = Array.from({ length: o.allegati || 0 }, (_, i) => `<Allegati><NomeAttachment>allegato${i + 1}.pdf</NomeAttachment><Attachment>${o.allegatoB64 || 'JVBERi0xLjQK'}</Attachment></Allegati>`).join('');
  return `<FatturaElettronicaBody><DatiGenerali><DatiGeneraliDocumento>${tag('TipoDocumento', o.td === undefined ? 'TD01' : o.td)}${tag('Divisa', o.divisa === undefined ? 'EUR' : o.divisa)}${tag('Data', o.data === undefined ? '2026-11-02' : o.data)}${tag('Numero', o.numero === undefined ? '13' : e(o.numero))}${rit}${bollo}${cassa}${tag('ImportoTotaleDocumento', o.totale === undefined ? '1000.00' : o.totale)}${tag('Arrotondamento', o.arrotondamento)}</DatiGeneraliDocumento>${(o.collegate || []).map(c => `<DatiFattureCollegate>${tag('IdDocumento', c.id == null ? null : e(c.id))}${tag('Data', c.data)}</DatiFattureCollegate>`).join('')}</DatiGenerali><DatiBeniServizi>${linee}${riep}</DatiBeniServizi>${pag}${all}${o.extraBody || ''}</FatturaElettronicaBody>`;
}
// h = {cedente, regime, cliente:{piva|cf|estero, nome, nomeP, cognome, indirizzo, cap, comune, prov, naz, pec, email, tel}, testa (prima della radice)}
function xml(o = {}, h = {}) {
  const c = h.cliente || {};
  const idCl = c.cf && !c.piva ? '' : c.estero ? `<IdFiscaleIVA><IdPaese>${c.estero}</IdPaese><IdCodice>${c.ivaEstero || 'DE123456789'}</IdCodice></IdFiscaleIVA>` : `<IdFiscaleIVA><IdPaese>IT</IdPaese><IdCodice>${c.piva || PIVA_C}</IdCodice></IdFiscaleIVA>`;
  const an = c.nomeP ? `<Nome>${e(c.nomeP)}</Nome><Cognome>${e(c.cognome || '')}</Cognome>` : `<Denominazione>${e(c.nome || 'Beta Studio Esempio Srl')}</Denominazione>`;
  const bodies = Array.isArray(o) ? o.map(body).join('') : body(o);
  return `${h.testa === undefined ? '<?xml version="1.0" encoding="UTF-8"?>' : h.testa}<p:FatturaElettronica versione="FPR12" xmlns:p="http://ivaservizi.agenziaentrate.gov.it/docs/xsd/fatture/v1.2" xmlns:ds="http://www.w3.org/2000/09/xmldsig#">` +
    `<FatturaElettronicaHeader><DatiTrasmissione><IdTrasmittente><IdPaese>IT</IdPaese><IdCodice>${PIVA_U}</IdCodice></IdTrasmittente><ProgressivoInvio>00001</ProgressivoInvio><FormatoTrasmissione>FPR12</FormatoTrasmissione><CodiceDestinatario>ABC1234</CodiceDestinatario>${h.pecDest ? `<PECDestinatario>${h.pecDest}</PECDestinatario>` : ''}<ContattiTrasmittente><Telefono>0200000000</Telefono><Email>trasmittente@esempio.invalid</Email></ContattiTrasmittente></DatiTrasmissione>` +
    `<CedentePrestatore><DatiAnagrafici><IdFiscaleIVA><IdPaese>IT</IdPaese><IdCodice>${h.cedente || PIVA_U}</IdCodice></IdFiscaleIVA><CodiceFiscale>BNCLRA85M41L219X</CodiceFiscale><Anagrafica><Nome>Laura</Nome><Cognome>Esempio</Cognome></Anagrafica><RegimeFiscale>${h.regime || 'RF19'}</RegimeFiscale></DatiAnagrafici><Sede><Indirizzo>Via Verdi</Indirizzo><NumeroCivico>3</NumeroCivico><CAP>10100</CAP><Comune>Torino</Comune><Provincia>TO</Provincia><Nazione>IT</Nazione></Sede></CedentePrestatore>` +
    `<CessionarioCommittente><DatiAnagrafici>${idCl}${c.cf ? `<CodiceFiscale>${c.cf}</CodiceFiscale>` : ''}<Anagrafica>${an}</Anagrafica></DatiAnagrafici><Sede><Indirizzo>${e(c.indirizzo || 'Via Roma')}</Indirizzo><NumeroCivico>1</NumeroCivico><CAP>${c.cap || '20100'}</CAP><Comune>${e(c.comune || 'Milano')}</Comune><Provincia>${c.prov || 'MI'}</Provincia><Nazione>${c.naz || 'IT'}</Nazione></Sede>${c.pec ? `<Contatti><Telefono>${c.tel || ''}</Telefono><Email>${c.email || ''}</Email><PEC>${c.pec}</PEC></Contatti>` : ''}</CessionarioCommittente>` +
    `</FatturaElettronicaHeader>${bodies}</p:FatturaElettronica>`;
}
// .p7m firmato con un certificato inventato (OpenSSL), come i programmi italiani: DER, BER a pezzi (-stream), PEM o base64
const DIR = path.join(require('os').tmpdir(), 'soldirini-p3-prove-' + process.pid); // fuori dal repository, uno per processo
function firma(testo, modo = 'der', nome = 'f') {
  const { execFileSync } = require('child_process');
  fs.mkdirSync(DIR, { recursive: true });
  const key = path.join(DIR, 'prova.key'), crt = path.join(DIR, 'prova.crt');
  if (!fs.existsSync(crt)) execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', crt, '-days', '3650', '-subj', '/CN=Prova Esempio/O=Esempio'], { stdio: 'ignore' });
  const inp = path.join(DIR, nome + '.xml'), out = path.join(DIR, nome + '.p7m'); fs.writeFileSync(inp, testo);
  const args = ['cms', '-sign', '-nodetach', '-binary', '-in', inp, '-signer', crt, '-inkey', key, '-out', out, '-outform', modo === 'pem' || modo === 'b64' ? 'PEM' : 'DER'];
  if (modo === 'ber') args.push('-stream');
  execFileSync('openssl', args, { stdio: 'ignore' });
  let b = fs.readFileSync(out);
  if (modo === 'b64') b = Buffer.from(b.toString('latin1').replace(/-----(BEGIN|END)[^-]*-----/g, '').replace(/\s+/g, ''));
  return b;
}
const staccata = testo => {
  const { execFileSync } = require('child_process'); firma('<x/>', 'der', 'init');
  const inp = path.join(DIR, 'st.xml'), out = path.join(DIR, 'st.p7s'); fs.writeFileSync(inp, testo);
  execFileSync('openssl', ['cms', '-sign', '-binary', '-in', inp, '-signer', path.join(DIR, 'prova.crt'), '-inkey', path.join(DIR, 'prova.key'), '-out', out, '-outform', 'DER'], { stdio: 'ignore' });
  return fs.readFileSync(out);
};
// 03 XH20: .p7m BER costruito apposta, con il contenuto in tanti pezzi vuoti (04 00): 'gruppi' OCTET STRING a pezzi da 'pezzi' pezzi l'uno
// (un nodo ha al massimo 10.000 figli, quindi i pezzi si annidano su due livelli). Nessuna firma: il lettore non la guarda.
const p7mPezzi = (gruppi = 20, pezzi = 10000) => {
  const H = a => Buffer.from(a), FINE = H([0, 0]);
  const OID_SD = H([0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x07, 0x02]), OID_DATA = H([0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x07, 0x01]);
  const gruppo = Buffer.concat([H([0x24, 0x80]), Buffer.alloc(pezzi * 2, 0).fill(H([0x04, 0x00])), FINE]);
  const os = Buffer.concat([H([0x24, 0x80]), ...Array(gruppi).fill(gruppo), FINE]);
  const eci = Buffer.concat([H([0x30, 0x80]), OID_DATA, H([0xa0, 0x80]), os, FINE, FINE]);
  const sd = Buffer.concat([H([0x30, 0x80, 0x02, 0x01, 0x01, 0x31, 0x00]), eci, H([0x31, 0x00]), FINE]);
  return Buffer.concat([H([0x30, 0x80]), OID_SD, H([0xa0, 0x80]), sd, FINE, FINE]);
};
// 03 XH22: un blocco doppio (il secondo uguale al primo, con la partita IVA cambiata se c'è)
const doppio = (s, blocco, piva) => s.replace(new RegExp(`<${blocco}>[\\s\\S]*?</${blocco}>`), m => m + (piva ? m.replace(/<IdCodice>\d+<\/IdCodice>/, `<IdCodice>${piva}</IdCodice>`) : m));
module.exports = { xml, body, firma, staccata, p7mPezzi, doppio };
