"""Renderiza os recortes listados em _figs.json. uso: figs.py pdf data figdir"""
import sys, os, json, io
import pymupdf
from PIL import Image, ImageChops

pdf, data, figdir = sys.argv[1:4]
doc = pymupdf.open(pdf)
jobs = json.load(open(os.path.join(data, '_figs.json'), encoding='utf-8'))
ZOOM = 2.5
total = 0
blank = []
sizes = {}
for pno, box, name in jobs:
    page = doc[pno - 1]
    pix = page.get_pixmap(matrix=pymupdf.Matrix(ZOOM, ZOOM), clip=pymupdf.Rect(*box), alpha=False)
    im = Image.frombytes('RGB', (pix.width, pix.height), pix.samples)
    r, g, b = im.split()
    sat = max(ImageChops.difference(r, g).getextrema()[1], ImageChops.difference(g, b).getextrema()[1])
    if sat < 14:
        im = im.convert('L')
    lo, hi = im.convert('L').getextrema()
    if lo > 235:
        blank.append(name)
    path = os.path.join(figdir, name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, 'WEBP', lossless=True, method=6)
    sz = os.path.getsize(path)
    if sz > 26000:
        # figuras grandes: com perda, qualidade alta
        im.save(path, 'WEBP', quality=82, method=6)
        sz = os.path.getsize(path)
    sizes[name] = (sz, pix.width, pix.height)
    total += sz
print('figuras', len(jobs), 'total MB %.2f' % (total / 1e6), 'brancas', blank[:20])
big = sorted(sizes.items(), key=lambda kv: -kv[1][0])[:8]
print('maiores', [(k, v) for k, v in big])
json.dump(sizes, open(os.path.join(data, '_figsizes.json'), 'w'))
