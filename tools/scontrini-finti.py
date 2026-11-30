# 24c.24 (D-181): genera scontrini INVENTATI (forma del documento commerciale italiano) per le prove dello scontrino fotografato.
# Solo dati inventati (D-089): negozi, indirizzi, partite IVA, prodotti e importi non esistono. Centesimi non tondi.
# Uso: python3 tools/scontrini-finti.py CARTELLA  → scontrino-*.jpg e scontrini.json (valori attesi per ogni immagine).
#      python3 tools/scontrini-finti.py CARTELLA --molti N SEME  → N scontrini casuali per un controllo più largo (non nel repository).
# Trappole in tutti: «DI CUI IVA», «PAGAMENTO CONTANTE» più alto del totale con il «RESTO», numero del documento e RT con cifre e
# trattini, partita IVA di 11 cifre. Condizioni della «foto»: pulita, sbiadita, storta, mossa, luce da un lato.
# Casi apposta: totale oltre 5.000 € (mai sicuro, 03 S8), scontrino senza data (data non letta = campo vuoto, D-190 punto 5),
# foto senza scontrino (lettura non riuscita, C4). Seme fisso: ogni volta le stesse immagini.
import sys, os, json, random, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance

FONT = {'dejavu': '/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf', 'dejavu-b': '/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf',
        'liberation': '/usr/share/fonts/truetype/liberation/LiberationMono-Regular.ttf', 'free-b': '/usr/share/fonts/truetype/freefont/FreeMonoBold.ttf'}
eur = lambda v: f'{v:,.2f}'.replace(',', 'X').replace('.', ',').replace('X', '.')

def righe_scontrino(c):
    """Righe di testo dello scontrino (testa, prodotti, totali, pagamento, piede)."""
    r = [('c', c['negozio'], 1.25), ('c', c['indirizzo'], 1), ('c', 'P.IVA ' + c['piva'], 1), ('', '', 1), ('c', 'DOCUMENTO COMMERCIALE', 1), ('c', 'di vendita o prestazione', 1), ('', '', 1)]
    r.append(('lr', ('DESCRIZIONE', 'PREZZO(EUR)'), 1))
    for nome, prezzo in c['prodotti']:
        r.append(('lr', (nome, eur(prezzo)), 1))
    if c.get('sconto'):
        r.append(('lr', ('SUBTOTALE', eur(c['subtotale'])), 1)); r.append(('lr', ('SCONTO', '-' + eur(c['sconto'])), 1))
    r.append(('lr', ('TOTALE COMPLESSIVO', eur(c['totale'])), 1.25))
    r.append(('lr', ('DI CUI IVA', eur(round(c['totale'] * 0.18, 2))), 1))
    if c['pagamento'] == 'contante':
        r.append(('lr', ('PAGAMENTO CONTANTE', eur(c['contante'])), 1)); r.append(('lr', ('RESTO', eur(round(c['contante'] - c['totale'], 2))), 1))
    else:
        r.append(('lr', ('PAGAMENTO ELETTRONICO', eur(c['totale'])), 1))
    r.append(('lr', ('IMPORTO PAGATO', eur(c['totale'])), 1))
    r.append(('', '', 1))
    if c.get('data_testo'):
        r.append(('l', c['data_testo'], 1))
    r.append(('l', 'DOCUMENTO N. ' + c['doc'], 1)); r.append(('l', 'RT ' + c['rt'], 1)); r.append(('', '', 1)); r.append(('c', 'GRAZIE E ARRIVEDERCI', 1))
    return r

def disegna(c, font):
    W = 560; base = 22
    F = lambda k: ImageFont.truetype(FONT[font], round(base * k))
    R = righe_scontrino(c); h = 40 + sum(round(base * k * 1.45) for _, _, k in R) + 30
    im = Image.new('L', (W, h), 255); d = ImageDraw.Draw(im); y = 30
    for tipo, testo, k in R:
        f = F(k)
        if tipo == 'c':
            w = d.textlength(testo, font=f); d.text(((W - w) / 2, y), testo, font=f, fill=0)
        elif tipo == 'l':
            d.text((24, y), testo, font=f, fill=0)
        elif tipo == 'lr':
            s, dx = testo; d.text((24, y), s, font=f, fill=0); w = d.textlength(dx, font=f); d.text((W - 24 - w, y), dx, font=f, fill=0)
        y += round(base * k * 1.45)
    return im

def foto(scontrino, cond, seme):
    """Lo scontrino «fotografato» su un tavolo, con la condizione scelta."""
    rnd = random.Random(seme); s = scontrino
    if cond == 'sbiadita':
        s = ImageEnhance.Contrast(s).enhance(0.45); s = s.point(lambda p: min(255, p + 40))
    s = s.convert('RGB')
    tavolo = Image.new('RGB', (s.width + 160, s.height + 160), (150 + rnd.randint(-10, 10), 120, 95))
    tavolo.paste(s, (80, 80))
    if cond == 'storta':
        tavolo = tavolo.rotate(rnd.choice([-4, -3, 3, 4]), resample=Image.BICUBIC, expand=False, fillcolor=(150, 120, 95))
    if cond == 'mossa':
        tavolo = tavolo.filter(ImageFilter.GaussianBlur(1.1))
    if cond == 'luce':
        ombra = Image.linear_gradient('L').rotate(90).resize(tavolo.size); ombra = ombra.point(lambda p: 150 + p * 105 // 255)
        tavolo = Image.composite(tavolo, Image.new('RGB', tavolo.size, (0, 0, 0)), ombra)
    return tavolo

def scontrini():
    """I casi delle prove: valori attesi (totale, data in formato AAAA-MM-GG, negozio)."""
    C = []
    def caso(nome_file, negozio, indirizzo, prodotti, data_testo, data_iso, cond, font, pagamento='elettronico', contante=None, sconto=None, piva='01234567897', doc='0012-0034', rt='RT 99MEX012345'):
        sub = round(sum(p for _, p in prodotti), 2); tot = round(sub - (sconto or 0), 2)
        C.append(dict(file=nome_file, negozio=negozio, indirizzo=indirizzo, prodotti=prodotti, subtotale=sub, sconto=sconto, totale=tot,
                      data_testo=data_testo, data=data_iso, cond=cond, font=font, pagamento=pagamento, contante=contante, piva=piva, doc=doc, rt=rt.replace('RT ', '')))
    caso('scontrino-supermercato.jpg', 'SUPERMERCATO ESEMPIO', 'VIA DELLE PROVE 27 - ESEMPIO', [('PANE COMUNE', 1.37), ('LATTE INTERO', 1.29), ('PASTA DI SEMOLA', 0.89), ('MELE GOLDEN', 2.43), ('DETERSIVO PIATTI', 1.97)],
         '27/11/2026 08:51', '2026-11-27', 'pulita', 'dejavu')
    caso('scontrino-bar.jpg', 'BAR DELLA PIAZZA', 'PIAZZA ESEMPIO 3 - PROVA', [('CAFFE', 1.23), ('CORNETTO', 1.49)], 'DATA 21-11-2026 ORA 07:42', '2026-11-21', 'pulita', 'liberation',
         pagamento='contante', contante=5.00)
    caso('scontrino-farmacia.jpg', 'FARMACIA ESEMPIO', 'CORSO DELLE PROVE 11 - ESEMPIO', [('ARTICOLO 1', 12.47), ('ARTICOLO 2', 8.97)], '18.11.2026 17:05', '2026-11-18', 'pulita', 'dejavu-b',
         sconto=2.17)
    caso('scontrino-distributore.jpg', 'STAZIONE DI SERVIZIO ESEMPIO', 'VIALE DEI TEST 104 - PROVA', [('GASOLIO 21,37 L', 37.83)], '14/11/26 19:22', '2026-11-14', 'storta', 'dejavu')
    caso('scontrino-negozio-sbiadito.jpg', 'NEGOZIO ESEMPIO', 'VIA DI PROVA 8 - ESEMPIO', [('QUADERNO', 3.17), ('PENNE', 4.49), ('COLLA', 2.33)], '09/11/2026 16:30', '2026-11-09', 'sbiadita', 'dejavu')
    caso('scontrino-ristorante-luce.jpg', 'TRATTORIA ESEMPIO', 'VICOLO DELLE PROVE 5 - PROVA', [('COPERTO', 2.50), ('PRIMO', 11.80), ('SECONDO', 14.73), ('ACQUA', 2.19)], '02/11/2026 21:14', '2026-11-02', 'luce', 'liberation')
    # casi apposta
    caso('scontrino-oltre-5000.jpg', 'ELETTRODOMESTICI ESEMPIO', 'VIA DEI TEST 300 - ESEMPIO', [('LAVATRICE ESEMPIO', 2617.43), ('FRIGORIFERO ESEMPIO', 2731.29)], '25/11/2026 11:02', '2026-11-25', 'pulita', 'dejavu')
    caso('scontrino-senza-data.jpg', 'EDICOLA ESEMPIO', 'PIAZZA DI PROVA 1 - ESEMPIO', [('GIORNALE', 1.83), ('RIVISTA', 4.29)], None, None, 'pulita', 'dejavu')
    return C

def main(dir_):
    os.makedirs(dir_, exist_ok=True); attesi = {}
    for i, c in enumerate(scontrini()):
        im = foto(disegna(c, c['font']), c['cond'], 100 + i); im.save(os.path.join(dir_, c['file']), quality=82)
        attesi[c['file']] = {'totale': c['totale'], 'data': c['data'], 'negozio': c['negozio'], 'cond': c['cond']}
    # foto senza scontrino: solo il tavolo con una macchia (lettura non riuscita, C4)
    rnd = random.Random(7); t = Image.new('RGB', (720, 960), (150, 120, 95)); d = ImageDraw.Draw(t)
    for _ in range(40): x, y = rnd.randint(0, 700), rnd.randint(0, 940); d.ellipse([x, y, x + 20, y + 14], fill=(140, 112, 90))
    t.save(os.path.join(dir_, 'scontrino-vuoto.jpg'), quality=82); attesi['scontrino-vuoto.jpg'] = {'totale': None, 'data': None, 'negozio': None, 'cond': 'vuota'}
    with open(os.path.join(dir_, 'scontrini.json'), 'w', encoding='utf-8') as f: json.dump(attesi, f, ensure_ascii=False, indent=1)
    print(len(attesi), 'immagini in', dir_)

def molti(dir_, n, seme):
    """Controllo più largo (non per il repository): n scontrini casuali, inventati, con forme e condizioni diverse."""
    rnd = random.Random(seme); os.makedirs(dir_, exist_ok=True); attesi = {}
    NEG = ['MARKET ESEMPIO', 'BAR CENTRALE ESEMPIO', 'PANIFICIO DI PROVA', 'TABACCHI ESEMPIO', 'PIZZERIA DELLA PROVA', 'FERRAMENTA ESEMPIO', 'CAFFETTERIA PROVA', 'ALIMENTARI ESEMPIO']
    PROD = ['ARTICOLO A', 'ARTICOLO B', 'PANE', 'ACQUA', 'CAFFE', 'BISCOTTI', 'VITI', 'PIZZA', 'GELATO', 'RISO']
    FMT = ['%d/%m/%Y %H:%M', '%d-%m-%Y', '%d/%m/%y', 'DATA %d/%m/%Y ORA %H:%M', '%d.%m.%Y']
    import datetime
    for i in range(n):
        prod = [(rnd.choice(PROD), round(rnd.uniform(0.5, 30), 2)) for _ in range(rnd.randint(1, 9))]
        if round(sum(p for _, p in prod) * 100) % 10 == 0: prod[0] = (prod[0][0], round(prod[0][1] + 0.03, 2))
        sconto = round(rnd.uniform(0.3, 2), 2) if rnd.random() < 0.2 else None
        tot = round(sum(p for _, p in prod) - (sconto or 0), 2)
        dt = datetime.datetime(2026, rnd.randint(1, 11), rnd.randint(1, 28), rnd.randint(7, 21), rnd.randint(0, 59))
        cont = (math.ceil(tot / 5) * 5 + rnd.choice([0, 5, 10])) if rnd.random() < 0.4 else None
        c = dict(negozio=rnd.choice(NEG), indirizzo='VIA DI PROVA %d - ESEMPIO' % rnd.randint(1, 200), prodotti=prod, subtotale=round(sum(p for _, p in prod), 2), sconto=sconto, totale=tot,
                 data_testo=dt.strftime(rnd.choice(FMT)), pagamento='contante' if cont else 'elettronico', contante=cont, piva='0%010d' % rnd.randint(0, 10**10 - 1), doc='%04d-%04d' % (rnd.randint(1, 9999), rnd.randint(1, 9999)), rt='99MEX%06d' % rnd.randint(0, 999999))
        cond = rnd.choice(['pulita', 'sbiadita', 'storta', 'mossa', 'luce']); font = rnd.choice(list(FONT))
        f = 'caso-%03d.jpg' % i; foto(disegna(c, font), cond, seme * 1000 + i).save(os.path.join(dir_, f), quality=rnd.choice([70, 82]))
        attesi[f] = {'totale': tot, 'data': dt.strftime('%Y-%m-%d'), 'negozio': c['negozio'], 'cond': cond}
    with open(os.path.join(dir_, 'scontrini.json'), 'w', encoding='utf-8') as fh: json.dump(attesi, fh, ensure_ascii=False, indent=1)
    print(n, 'scontrini casuali in', dir_)

if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[2] == '--molti': molti(sys.argv[1], int(sys.argv[3]) if len(sys.argv) > 3 else 48, int(sys.argv[4]) if len(sys.argv) > 4 else 2411)
    else: main(sys.argv[1] if len(sys.argv) > 1 else 'test/dati/scontrini')
