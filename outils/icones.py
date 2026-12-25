# Dessine l'icône : le chat roux sur fond bleu nuit, avec un curseur de code
from PIL import Image
C = ['..o.........o.....','.oro.......oro....','.orbo.....obro....','.obbbooooobbbo....','obbbrbbrbbrbbbo...','obbbbbbbbbbbbbo...','obbebbbbbbbebbo...','obbebbbnbbbebbo...','obbbbblllbbbbbo.oo','.obbbbbbbbbbbo.obo','..oobbbbbbboo..oro','..obbblllbbbo.obo.','.obbblllllbbboobo.','.obrblllllbrbbbo..','.obbblllllbbbboo..','.oolloooolloooo...']
K = dict(b='#e8924b', r='#c96f2f', l='#fbdcae', o='#6b3517', e='#2b1409', n='#d8697a')
N = 28
def icone(marge):
    im = Image.new('RGB', (N, N), '#0d1a38')
    for x in range(N):
        for y in range(N - 5, N): im.putpixel((x, y), (18, 38, 82))
    for x, y in [(3, 4), (9, 2), (24, 10), (2, 13), (25, 14)]: im.putpixel((x, y), (120, 190, 214))
    for y, l in enumerate(C):
        for x, k in enumerate(l):
            if k != '.': im.putpixel((x + 5, y + 8), tuple(int(K[k][i:i + 2], 16) for i in (1, 3, 5)))
    for cx in (17, 23):                       # ++
        for d in range(-2, 3):
            im.putpixel((cx - 1 + d + 1, 4), (39, 200, 214)); im.putpixel((cx, 4 + d), (39, 200, 214))
    if marge:
        g = Image.new('RGB', (N + 2 * marge, N + 2 * marge), '#0d1a38'); g.paste(im, (marge, marge))
        for x in range(g.width):
            for y in range(marge + N - 5, g.height): 
                if g.getpixel((x, y)) == (13, 26, 56): g.putpixel((x, y), (18, 38, 82))
        return g
    return im
for nom, t, m in [('icone-192.png', 192, 0), ('icone-512.png', 512, 0), ('icone-masque-512.png', 512, 4), ('apple-touch-icon.png', 180, 1)]:
    i = icone(m); k = -(-t // i.width); i.resize((i.width * k, i.height * k), Image.NEAREST).resize((t, t), Image.LANCZOS).save(f'icones/{nom}')
