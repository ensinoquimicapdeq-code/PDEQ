"""Extrai o banco de questões do PDF: texto limpo vira texto, o resto vira recorte de imagem.

uso: python -I extract.py banco.pdf saida [--debug CAP:N] [--no-img]
"""
import sys
import re
import os
import json
import collections
import pymupdf

PDF, OUT = sys.argv[1], sys.argv[2]
DEBUG = None
NOIMG = '--no-img' in sys.argv
if '--debug' in sys.argv:
    DEBUG = sys.argv[sys.argv.index('--debug') + 1]

# slug, título, primeira página, última página, páginas de gabarito
CHAPTERS = [
    ('materia-e-energia', 'Matéria e energia', 3, 12, [13]),
    ('estrutura-atomica', 'Estrutura atômica', 14, 20, [21]),
    ('tabela-periodica', 'Tabela periódica', 22, 29, [30]),
    ('ligacoes-quimicas', 'Ligações químicas e forças intermoleculares', 31, 44, [45, 46]),
    ('compostos-inorganicos', 'Compostos inorgânicos', 47, 58, [59]),
    ('tipos-de-reacoes', 'Tipos de reações químicas', 60, 64, [65]),
    ('calculos-quimicos', 'Cálculos químicos', 66, 76, [77]),
    ('solucoes', 'Soluções', 78, 89, [90]),
    ('efeitos-coligativos', 'Efeitos coligativos', 91, 92, [93]),
    ('termoquimica', 'Termoquímica', 94, 106, [107, 108]),
    ('oxido-reducao', 'Óxido-redução', 109, 119, [120]),
    ('eletroquimica', 'Eletroquímica', 121, 134, [135, 136]),
    ('introducao-organica', 'Introdução à química orgânica', 137, 147, []),
    ('compostos-organicos-1', 'Compostos orgânicos I', 148, 153, [154]),
    ('compostos-organicos-2', 'Compostos orgânicos II', 155, 165, [166]),
    ('isomeria', 'Isomeria', 167, 174, [175]),
    ('reacoes-organicas', 'Reações orgânicas', 176, 190, [191, 192]),
    ('macromoleculas', 'Macromoléculas, glicídios e lipídios', 193, 206, [207, 208]),
    ('acidez-basicidade-organica', 'Acidez e basicidade na química orgânica', 209, 210, [211]),
    ('cinetica-quimica', 'Cinética química', 212, 223, [224]),
    ('equilibrio-quimico', 'Conceito de equilíbrio químico', 225, 232, [233]),
    ('deslocamento-de-equilibrio', 'Deslocamento de equilíbrio e constante de ionização', 234, 246, [247, 248]),
    ('ph-e-poh', 'Equilíbrio iônico da água (pH e pOH)', 249, 264, [265, 266]),
    ('produto-de-solubilidade', 'Produto de solubilidade, tampão e hidrólise', 267, 270, [271]),
    ('radioatividade', 'Radioatividade', 272, 281, [282, 283]),
]

BODY = {'Times-Roman', 'Times-Bold', 'Times-Italic', 'Times-BoldItalic'}
INLINE = {'Symbol', 'MT-Extra', 'MathematicalPi-Two', 'MathematicalPi-One', 'ZapfDingbats'}
QUOTE = {'Frutiger-Light', 'Frutiger-Roman', 'Frutiger-Bold'}
X_MIN, Y_MIN, Y_MAX, X_MAX = 122.0, 14.0, 778.0, 578.0
ZOOM = 2.5

doc = pymupdf.open(PDF)
warnings = []


def warn(*a):
    warnings.append(' '.join(str(x) for x in a))


def fix_text(t, font, pno):
    if font == 'MathematicalPi-Two':
        t = t.replace('\x01', 'l')
    elif font == 'MathematicalPi-One':
        t = t.replace('\x01', '∆' if pno == 121 else '⇌')
    elif font == 'MathematicalPi-Three':
        t = t.replace('\x01', '≅')
    elif font == 'ZapfDingbats':
        t = t.replace('➔', '→')
    t = t.replace('', '—').replace('', '|')
    return ''.join(c for c in t if c >= ' ')


def font_class(font, size):
    if font in BODY:
        return 'body'
    if font in INLINE:
        return 'inline'
    if font in QUOTE:
        return 'quote'
    return 'fig'


class Span:
    __slots__ = ('x0', 'x1', 'yt', 'yb', 'base', 'size', 'font', 'text', 'cls', 'bold', 'seg')

    def __init__(self, font, size, text, x0, x1, base, pno):
        self.x0, self.x1 = x0, x1
        self.base = base
        self.size = size
        self.yt = self.base - 0.72 * self.size
        self.yb = self.base + 0.22 * self.size
        self.font = font
        self.cls = font_class(self.font, self.size)
        self.text = fix_text(text, self.font, pno)
        self.bold = 'Bold' in self.font
        self.seg = None


def split_span(s, pno):
    """Divide um span do PDF em pedaços separados por vãos largos (tabulações)."""
    pieces = []
    cur = []
    ws = False
    for ch in s['chars']:
        c = ch['c']
        if c.isspace() or c < ' ' and c != '':
            ws = True
            continue
        if cur:
            gap = ch['bbox'][0] - cur[-1][1][2]
            if gap > 9.0 or gap < -30:
                pieces.append(cur)
                cur = []
            elif ws or gap > 1.9:
                cur.append((' ', None))
        ws = False
        cur.append((c, ch['bbox'], ch['origin']))
    if cur:
        pieces.append(cur)
    out = []
    for pc in pieces:
        real = [x for x in pc if x[1] is not None]
        text = ''.join(x[0] for x in pc)
        out.append(Span(s['font'], s['size'], text, real[0][1][0], real[-1][1][2], real[0][2][1], pno))
    return out


class Seg:
    """Trecho contínuo de uma linha (uma coluna de texto)."""

    def __init__(self, spans):
        self.spans = spans
        self.base = sorted(s.base for s in spans)[len(spans) // 2]
        self.size = max(s.size for s in spans)
        self.cls = 'quote' if any(s.cls == 'quote' for s in spans) else ('fig' if any(s.cls == 'fig' for s in spans) else ('body' if any(s.cls == 'body' for s in spans) else 'inline'))
        self.kind = None  # prose | quote | display
        self.eq = False
        self.title = False
        self.absorbed = False
        self.qstart = None
        self.opt = None
        self.cont = False
        self.recalc()

    def recalc(self):
        self.x0 = min(s.x0 for s in self.spans)
        self.x1 = max(s.x1 for s in self.spans)
        self.yt = min(s.yt for s in self.spans)
        self.yb = max(s.yb for s in self.spans)

    @property
    def text(self):
        return seg_text(self)

    @property
    def plain(self):
        return re.sub(r'</?su[bp]>', '', seg_text(self))


def seg_text(seg):
    out = ''
    prev = None
    mode = None
    spans = sorted(seg.spans, key=lambda s: (s.x0, s.base))
    for s in spans:
        t = s.text
        if not t:
            continue
        m = None
        if s.size <= 0.82 * seg.size and s.cls != 'fig':
            if s.base > seg.base + 0.8:
                m = 'sub'
            elif s.base < seg.base - 1.5:
                m = 'sup'
        gap = (s.x0 - prev.x1) if prev else 0
        if m != mode:
            if mode:
                out += '</%s>' % mode
            if prev and gap > 1.8 and not out.endswith(' ') and not t.startswith(' '):
                out += ' '
            if m:
                t2 = t.strip()
                if not t2:
                    mode = None
                    prev = s
                    continue
                out += '<%s>' % m
                t = t2
            mode = m
        else:
            if prev and gap > 1.8 and not out.endswith(' ') and not t.startswith(' '):
                out += ' '
            if m:
                t = t.strip()
        out += t
        prev = s
    if mode:
        out += '</%s>' % mode
    out = re.sub(r'\s+', ' ', out).strip()
    out = out.replace('<sub></sub>', '').replace('<sup></sup>', '')
    return out


RE_QSTART = re.compile(r'^(\d{1,2})\s*\.\s*(.*)$')
RE_OPT = re.compile(r'^([a-e])\)\s*')


class PageData:
    def __init__(self, pno):
        self.pno = pno
        page = doc[pno - 1]
        self.page = page
        d = page.get_text('rawdict')
        spans = []
        self.images = []
        for b in d['blocks']:
            if b['type'] == 1:
                x0, y0, x1, y1 = b['bbox']
                if x1 > X_MIN + 5 and y0 < Y_MAX - 10 and x0 >= 100 and not (x1 - x0 > 400 and y1 - y0 > 600):
                    self.images.append((max(x0, X_MIN), max(y0, Y_MIN), min(x1, X_MAX), min(y1, Y_MAX)))
                continue
            for line in b['lines']:
                for s in line['spans']:
                    if s['font'].startswith('Futura') or 'Condensed' in s['font']:
                        continue
                    for sp in split_span(s, pno):
                        if sp.x0 < X_MIN - 2 or sp.base > Y_MAX or sp.base < Y_MIN or not sp.text.strip():
                            continue
                        spans.append(sp)
        self.spans = spans
        self.drawings = []
        for dr in page.get_drawings():
            r = dr['rect']
            if r.x1 < X_MIN + 3 or r.y0 > Y_MAX or r.y1 < Y_MIN or r.x0 > X_MAX:
                continue
            if r.width > 400 and r.height > 600:
                continue
            fill = dr.get('fill')
            color = dr.get('color')
            white = lambda c: c is None or min(c) > 0.985
            if white(fill) and white(color):
                continue  # branco sobre branco: invisível (máscaras do layout)
            self.drawings.append((max(r.x0, X_MIN), max(r.y0, Y_MIN), min(r.x1, X_MAX), min(r.y1, Y_MAX)))
        self.build_segments()

    def build_segments(self):
        def is_small(s):
            return (s.cls in ('body', 'inline') and s.size < 8.8) or (s.cls == 'quote' and s.size < 7.5)
        mains = [s for s in self.spans if not is_small(s)]
        smalls = [s for s in self.spans if is_small(s)]
        mains.sort(key=lambda s: (s.base, s.x0))
        rows = []
        for s in mains:
            if rows and abs(s.base - rows[-1][0].base) <= 2.0 and abs(s.size - rows[-1][0].size) < 3:
                rows[-1].append(s)
            else:
                rows.append([s])
        segs = []
        for row in rows:
            row.sort(key=lambda s: s.x0)
            cur = [row[0]]
            for s in row[1:]:
                prev = cur[-1]
                gap = s.x0 - max(x.x1 for x in cur)
                grp_a = next((x.cls for x in cur if x.cls != 'inline'), None)
                grp_b = s.cls if s.cls != 'inline' else None
                if grp_a is None or grp_b is None:
                    grp_a = grp_b = 'same'
                # rótulo de alternativa numa segunda coluna abre trecho novo mesmo com vão pequeno
                newcol = gap > 9 and RE_OPT.match(s.text.strip()) and s.cls == 'body'
                if gap > 18 or grp_a != grp_b or newcol:
                    segs.append(Seg(cur))
                    cur = [s]
                else:
                    cur.append(s)
            segs.append(Seg(cur))
        # sub/sobrescritos
        self.orphans = []
        for s in sorted(smalls, key=lambda s: s.x0):
            best = None
            for g in segs:
                if g.cls not in ('body', 'quote'):
                    continue
                if s.cls != 'inline' and s.cls != g.cls:
                    continue
                if not (g.base - 7.5 <= s.base <= g.base + 6.2):
                    continue
                if s.x0 >= g.x0 - 1 and s.x0 <= g.x1 + 6:
                    pass
                elif s.x0 < g.x0 and s.x1 >= g.x0 - 3 and s.x0 >= g.x0 - 25:
                    pass
                else:
                    continue
                dist = abs(s.base - g.base)
                if best is None or dist < best[0]:
                    best = (dist, g)
            if best:
                best[1].spans.append(s)
                best[1].recalc()
            else:
                self.orphans.append(s)
        # junta trechos que os subscritos aproximaram (ex.: "H" [2] "O ...")
        segs.sort(key=lambda g: (round(g.base), g.x0))
        merged = []
        for g in segs:
            if merged:
                p = merged[-1]
                if abs(p.base - g.base) <= 2.0 and p.cls == g.cls and g.cls in ('body', 'quote') and -4 <= g.x0 - p.x1 <= 6 and not RE_OPT.match(g.spans[0].text.strip() if g.spans else ''):
                    p.spans.extend(g.spans)
                    p.recalc()
                    continue
            merged.append(g)
        self.segs = merged
        # margem dominante
        xs = collections.Counter()
        for g in self.segs:
            if g.cls == 'body' and 9.4 <= g.size <= 10.6 and 138 <= g.x0 <= 150:
                xs[round(g.x0)] += 1
        self.M = xs.most_common(1)[0][0] if xs else 147
        self.classify()

    def classify(self):
        M = self.M
        for g in self.segs:
            first = sorted(g.spans, key=lambda s: s.x0)[0]
            plain = g.plain
            if g.cls == 'body' and first.bold and g.x0 < 140 and first.size >= 9.4:
                m = RE_QSTART.match(plain)
                if m:
                    bold = seg_text(Seg([s for s in g.spans if s.bold and s.size >= 9.4])) if any(s.bold for s in g.spans) else ''
                    # só o negrito inicial (até o primeiro trecho não negrito)
                    lead = []
                    for s in sorted(g.spans, key=lambda s: s.x0):
                        if s.size < 8.8:
                            continue
                        if s.bold:
                            lead.append(s)
                        else:
                            break
                    bold = re.sub(r'\s+', ' ', ' '.join(s.text.strip() for s in lead)).strip()
                    mm = RE_QSTART.match(bold)
                    g.qstart = (int(m.group(1)), (mm.group(2) if mm else '').strip(), lead)
        for g in self.segs:
            plain = g.plain
            if g.cls == 'quote':
                g.kind = 'quote?'
                continue
            if g.cls != 'body' or not (9.4 <= g.size <= 10.6):
                g.kind = 'display'
                continue
            if g.qstart:
                g.kind = 'prose'
                continue
            m = RE_OPT.match(plain)
            if m and (abs(g.x0 - M) <= 7 or g.x0 > M + 60):
                g.opt = m.group(1)
                g.kind = 'prose'
                continue
            if M - 22 <= g.x0 <= M + 34:
                g.kind = 'prose'
            else:
                g.kind = 'display'
        # continuação de alternativa na coluna da direita
        order = sorted(self.segs, key=lambda g: (g.base, g.x0))
        cols = {}
        for g in order:
            if g.opt and g.x0 > M + 60:
                cols[round(g.x0)] = g.base
            elif g.kind == 'display' and g.cls == 'body' and 9.4 <= g.size <= 10.6:
                for cx, last in list(cols.items()):
                    if (abs(g.x0 - cx) <= 2 or 6 <= g.x0 - cx <= 15) and 0 < g.base - last <= 13.3:
                        g.kind = 'prose'
                        g.cont = True
                        cols[cx] = g.base
                        break
        # trechos de citação (Frutiger 9): parágrafos corridos
        qs = sorted([g for g in self.segs if g.kind == 'quote?'], key=lambda g: g.base)
        prev = None
        for g in qs:
            wide = (g.x1 - g.x0) >= 230 and 8.5 <= g.size <= 9.5
            cont = prev is not None and prev.kind == 'quote' and 0 < g.base - prev.base <= 12.2 and abs(g.x0 - prev.x0) <= 12 and 8.5 <= g.size <= 9.5
            # precisa ser o único trecho da linha
            alone = not any(o is not g and abs(o.base - g.base) <= 3 for o in self.segs)
            if (wide or cont) and alone and g.x0 < M + 20:
                g.kind = 'quote'
                prev = g
            else:
                g.kind = 'display'
                prev = None
        for g in self.segs:
            if g.kind == 'display' and g.cls == 'quote' and 8.5 <= g.size <= 9.5 and (g.x1 - g.x0) > 25:
                alone = not any(o is not g and abs(o.base - g.base) <= 3 for o in self.segs)
                nxt = [o for o in self.segs if o.kind == 'quote' and 0 < o.base - g.base <= 17]
                if alone and nxt:
                    g.kind = 'quote'
                    g.title = True


class Prim:
    __slots__ = ('box', 'kind', 'seg', 'owner')

    def __init__(self, box, kind, seg=None):
        self.box, self.kind, self.seg, self.owner = box, kind, seg, -1


def set_cuts(pd, cuts):
    """Atribui cada primitiva gráfica da página a um trecho (entre inícios de questão/contexto)."""
    pd.cuts = sorted(cuts)
    prims = [Prim(b, 'd') for b in pd.drawings] + [Prim(b, 'i') for b in pd.images]
    prims += [Prim((s.x0, s.yt, s.x1, s.yb), 'o') for s in pd.orphans]
    prims += [Prim((g.x0, g.yt, g.x1, g.yb), 'g', g) for g in pd.segs if g.kind == 'display']
    tops = [c - 9.5 for c in pd.cuts]
    for p in prims:
        cy = (p.box[1] + p.box[3]) / 2
        p.owner = sum(1 for t in tops if t <= cy) - 1
    prose = [g for g in pd.segs if g.kind in ('prose', 'quote')]
    for k, T in enumerate(tops):
        lo = pd.cuts[k - 1] if k > 0 else -1e9
        prev_prose = [g for g in prose if lo - 0.5 <= g.base < pd.cuts[k] - 0.5]
        conn = [p for p in prims if p.owner == k and p.box[1] <= T + 14]
        cand = [p for p in prims if p.owner == k - 1 and p.box[3] >= T - 45]
        changed = True
        while changed and conn:
            changed = False
            for p in cand:
                if p.owner != k - 1:
                    continue
                b = p.box
                near = any(q.box[1] - b[3] <= 6 and b[1] <= q.box[3] + 6 and b[0] <= q.box[2] + 30 and q.box[0] <= b[2] + 30 for q in conn)
                if not near:
                    continue
                if any(min(g.yb, b[3]) - max(g.yt, b[1]) > 2.5 and g.x0 < b[2] and g.x1 > b[0] for g in prev_prose):
                    continue
                p.owner = k
                conn.append(p)
                changed = True
    pd.prims = prims


pages = {}


def get_page(pno):
    if pno not in pages:
        pages[pno] = PageData(pno)
    return pages[pno]


# ---------- regiões ----------

class Region:
    def __init__(self, pno, y0, y1):
        self.pno, self.y0, self.y1 = pno, y0, y1


def region_items(reg, x0=None, x1=None):
    pd = get_page(reg.pno)
    if x0 is None and getattr(pd, 'prims', None) is not None:
        idx = -1
        for i, c in enumerate(pd.cuts):
            if abs(c - reg.y0) < 0.01:
                idx = i
        segs = [g for g in pd.segs if g.kind != 'display' and reg.y0 - 0.5 <= g.base < reg.y1 - 0.5]
        segs += [p.seg for p in pd.prims if p.kind == 'g' and p.owner == idx]
        return pd, segs, [p.box for p in pd.prims if p.kind != 'g' and p.owner == idx]
    inx = (lambda a, b: True) if x0 is None else (lambda a, b: a >= x0 - 1 and a < x1)
    segs = [g for g in pd.segs if reg.y0 - 0.5 <= g.base < reg.y1 - 0.5 and inx(g.x0, g.x1)]
    orph = [(s.x0, s.yt, s.x1, s.yb) for s in pd.orphans if reg.y0 - 0.5 <= s.base < reg.y1 - 0.5 and inx(s.x0, s.x1)]
    top = reg.y0 - 9.5
    draws = [b for b in pd.drawings if b[3] > top and b[1] < reg.y1 - 9.5 and inx(b[0], b[2])]
    imgs = [b for b in pd.images if b[3] > top and b[1] < reg.y1 - 9.5 and inx(b[0], b[2])]
    # recorta primitivas ao intervalo vertical da região
    clip = lambda b: (b[0], max(b[1], top), b[2], min(b[3], reg.y1 - 9.5 + 7))
    return pd, segs, orph + [clip(b) for b in draws] + [clip(b) for b in imgs]


class Band:
    def __init__(self, pno, box):
        self.pno = pno
        self.x0, self.y0, self.x1, self.y1 = box
        self.segs = []
        self.has_opt = False
        self.textonly = True
        self.key = None

    def add(self, box):
        self.x0 = min(self.x0, box[0])
        self.y0 = min(self.y0, box[1])
        self.x1 = max(self.x1, box[2])
        self.y1 = max(self.y1, box[3])


def is_underline(box, segs):
    """Traço fino logo abaixo de uma linha de texto (sublinhado/ênfase)."""
    x0, y0, x1, y1 = box
    if y1 - y0 > 1.6 or x1 - x0 > 130 or x1 - x0 < 3:
        return False
    for g in segs:
        if g.kind in ('prose', 'quote') and g.x0 - 2 <= x0 and x1 <= g.x1 + 2 and g.base + 0.3 <= y0 <= g.base + 3.2:
            return True
    return False


RE_LONGWORD = re.compile(r'[a-záàâãéêíóôõúç]{4,}')


def build_bands(reg, x0=None, x1=None):
    pd, segs, prims = region_items(reg, x0, x1)
    prims = [p for p in prims if not is_underline(p, segs)]
    graphic = set(prims)  # desenhos, imagens e caracteres soltos
    labels = set()
    for g in segs:
        g.absorbed = False
        g.eq = False
        g.rmax = 496.0
        if g.kind == 'display':
            prims.append((g.x0, g.yt, g.x1, g.yb))
            if g.cls != 'body':
                graphic.add((g.x0, g.yt, g.x1, g.yb))
                labels.add((g.x0, g.yt, g.x1, g.yb))
    prims.sort(key=lambda b: b[1])
    bands = []
    for b in prims:
        if bands and b[1] <= bands[-1].y1 + (14.0 if b in labels else 12.0):
            bands[-1].add(b)
        else:
            bands.append(Band(reg.pno, b))
        if b in graphic:
            bands[-1].textonly = False
    # faixa formada só por uma linha de texto comum (equação centralizada): vira texto
    solo = []
    for band in list(bands):
        row = [g for g in segs if g.kind == 'display' and g.cls == 'body' and 9.4 <= g.size <= 10.6 and band.y0 - 0.5 <= g.yt and g.yb <= band.y1 + 0.5]
        if not row or max(g.base for g in row) - min(g.base for g in row) > 1.2:
            continue
        others = [p for p in prims if p[1] >= band.y0 - 0.5 and p[3] <= band.y1 + 0.5 and not any(abs(p[0] - g.x0) < 0.01 and abs(p[1] - g.yt) < 0.01 for g in row)]
        if others:
            continue
        txt = ' '.join(g.plain for g in row)
        if len(txt) < 4 or not any(c.isalpha() for c in txt):
            continue
        for g in row:
            g.eq = True
        solo += row
        bands.remove(band)
    bands = [b for b in bands if not (b.y1 - b.y0 <= 4.0 and not any(g.kind == 'display' and b.y0 - 1 <= g.yt and g.yb <= b.y1 + 1 for g in segs))]
    prose = [g for g in segs if g.kind in ('prose', 'quote')] + solo
    changed = True
    while changed:
        changed = False
        for band in bands:
            for g in prose:
                if g.absorbed:
                    continue
                ov = min(g.yb, band.y1) - max(g.yt, band.y0)
                gapv = max(band.y0 - g.yb, g.yt - band.y1)
                branch = gapv <= 3.5 and (band.x1 - band.x0) <= 90 and (band.y1 - band.y0) <= 48 and g.x0 - 2 <= band.x0 and band.x1 <= g.x1 + 2
                rowcont = ov > 5 and -0.5 <= band.x0 - g.x1 < 60 and len(g.plain) >= 3 and not RE_LONGWORD.search(g.plain)
                if branch or (ov > 2.5 and (band.textonly or rowcont or (g.x0 < band.x1 - 0.5 and g.x1 > band.x0 + 0.5))):
                    g.absorbed = True
                    band.add((g.x0, g.yt, g.x1, g.yb))
                    band.segs.append(g)
                    if g.opt:
                        band.has_opt = True
                    changed = True
        if not changed and any(g.absorbed for g in prose):
            for g in prose:
                g.pno_order = 0
            for para in group_paragraphs(prose):
                sg = para['segs']
                if any(g.absorbed for g in sg) and not all(g.absorbed for g in sg):
                    owner = next(b for b in bands if any(g in b.segs for g in sg))
                    for g in sg:
                        if not g.absorbed:
                            g.absorbed = True
                            owner.add((g.x0, g.yt, g.x1, g.yb))
                            owner.segs.append(g)
                            if g.opt:
                                owner.has_opt = True
                            changed = True
        # funde faixas que passaram a se tocar
        bands.sort(key=lambda b: b.y0)
        m = []
        for b in bands:
            if m and b.y0 <= m[-1].y1 + 2.0:
                m[-1].add((b.x0, b.y0, b.x1, b.y1))
                m[-1].segs += b.segs
                m[-1].has_opt = m[-1].has_opt or b.has_opt
                m[-1].textonly = m[-1].textonly and b.textonly
                changed = True
            else:
                m.append(b)
        bands = m
    live = [g for g in prose if not g.absorbed]
    for band in bands:
        for g in live:
            if min(g.yb, band.y1) - max(g.yt, band.y0) > 2.5 and band.x0 > g.x0:
                g.rmax = min(getattr(g, 'rmax', 496.0), band.x0 - 6)
        ks = [g.base for g in live if min(g.yb, band.y1) - max(g.yt, band.y0) > 2.5]
        band.key = max(ks) + 0.01 if ks else band.y0
        band.live = live
    return pd, live, bands


# ---------- texto ----------

KEEP_AFTER = {'lhe', 'lhes', 'o', 'a', 'os', 'as'}
KEEP_BEFORE = {'ácido', 'óxido', 'oxi', 'dipolo', 'íon', 'meia', 'semi', 'matéria', 'não', 'pré', 'pós', 'auto', 'anti', 'infra', 'ultra', 'recém', 'ex', 'vice', 'guarda', 'sub', 'super', 'bem', 'mal', 'efeito', 'elétron', 'próton', 'sal', 'água', 'soluto', 'gás', 'líquido', 'sólido', 'cis', 'trans', 'orto', 'meta', 'para', 'alfa', 'beta', 'gama', 'n', 'p', 'd', 'l', 'terc', 'sec', 'iso'}
RE_SE_NOUN = re.compile(r'(lise|ose|síntese|hipótese|gênese|ênfase)$')
SE_WORDS = {'base', 'fase', 'frase', 'quase', 'classe', 'crise', 'tese', 'dose', 'análise', 'catálise'}
RE_MARK = re.compile(r'^(\(\s*\)|\(\s*[0-9a-zA-Z]{1,3}\s*\)|[0-9]{1,2}\s*[\.\)\-–]|[0-9]{2}\s|[IVX]{1,4}\s*[\.\)\-–]|[a-eA-E]\s*[\.\)]|•|–\s|—\s|\*)')
RE_WORD = re.compile(r'[A-Za-zÀ-ÿ]+')


def join_lines(lines):
    """Junta as linhas de um parágrafo desfazendo a hifenização de fim de linha."""
    out = ''
    for t in lines:
        if not out:
            out = t
            continue
        if out.endswith('-') and len(out) > 1 and not out[-2].isspace() and t:
            if not t[0].islower():
                out += t  # carbono-14, Au-Hg, Brönsted-Lowry
                continue
            before = RE_WORD.findall(re.sub(r'</?su[bp]>', ' ', out[:-1])[-30:])
            prev = before[-1].lower() if before and out[-2].isalpha() else ''
            w = RE_WORD.match(t)
            word = w.group(0) if w else ''
            nxt = word.lower()
            whole = len(t) == len(word) or not t[len(word)].isalpha()
            keep = False
            if not out[-2].isalpha():
                keep = True  # 2-metil, (aq)-
            elif prev in KEEP_BEFORE and len(prev) == len(before[-1]):
                keep = True
            elif whole and nxt == 'se':
                joined = prev + 'se'
                keep = not (RE_SE_NOUN.search(joined) or joined in SE_WORDS)
            elif whole and nxt in ('lo', 'la', 'los', 'las'):
                keep = prev[-1:] in 'áêô'
            elif whole and nxt in ('o', 'a', 'os', 'as'):
                keep = prev.endswith('ndo')
            elif whole and nxt in KEEP_AFTER:
                keep = True
            out = out + t if keep else out[:-1] + t
        else:
            out += ' ' + t
    return out


def paragraphs(segs, pitch_break=12.65):
    """Agrupa linhas de prosa em parágrafos. Devolve [(base_inicial, base_final, texto, tipo)]."""
    return [((p['first'].pno_order, p['first'].base), (p['last'].pno_order, p['last'].base), join_lines(p['lines']), p['kind']) for p in group_paragraphs(segs, pitch_break)]


def group_paragraphs(segs, pitch_break=12.65):
    segs = sorted(segs, key=lambda g: (g.pno_order, g.base, g.x0))
    paras = []
    cur = None
    for g in segs:
        t = g.text
        if not t:
            continue
        kind = 'q' if g.kind == 'quote' else ('e' if g.eq else 'p')
        pb = 11.6 if kind == 'q' else pitch_break
        new = cur is None
        if cur is not None and (g.title or cur['last'].title):
            new = True
        if not new:
            gap = g.base - cur['last'].base
            if g.pno_order != cur['last'].pno_order:
                # virada de página: continua o parágrafo se não houver marcador
                new = bool(RE_MARK.match(g.plain)) or kind != cur['kind']
            elif abs(gap) < 2.5 and g.x0 > cur['last'].x1:
                new = False  # mesma linha, outra coluna
                if g.x0 - cur['last'].x1 > 18 and kind != 'e':
                    new = True
            elif gap < 0 or kind != cur['kind'] or RE_MARK.match(g.plain) or gap > 19:
                new = True
            elif gap > pb:
                a = cur['last']
                at = a.plain
                full = a.x1 >= getattr(a, 'rmax', 496.0) - 13
                first = g.plain[:1]
                cont = at.endswith('-') or (full and first.islower() and not at.endswith(('.', ':', ';', '?')))
                new = not cont
        if new:
            cur = {'lines': [t], 'first': g, 'last': g, 'kind': kind, 'segs': [g]}
            paras.append(cur)
        else:
            cur['lines'].append(t)
            cur['last'] = g
            cur['segs'].append(g)
    return paras


# ---------- recortes ----------

fig_count = collections.Counter()
fig_jobs = []


def crop(band, live, slug, n, pad=3.0, tag=''):
    """Registra o recorte de uma faixa; devolve bloco img."""
    x0, y0, x1, y1 = band.x0 - pad, band.y0 - 2.5, band.x1 + pad, band.y1 + 2.5
    # não invade linhas de texto vizinhas que ficaram como texto
    for g in live:
        if g.x1 > x0 and g.x0 < x1:  # sobreposição horizontal: limita vertical
            if g.yb <= band.y0 + 2.5 and g.yb > y0:
                y0 = g.yb + 0.2
            if g.yt >= band.y1 - 2.5 and g.yt < y1:
                y1 = g.yt - 0.2
        if min(g.yb, band.y1) - max(g.yt, band.y0) > 0:  # ao lado: limita horizontal
            if g.x1 <= band.x0 + 4 and g.x1 > x0:
                x0 = g.x1 + 0.5
            if g.x0 >= band.x1 - 4 and g.x0 < x1:
                x1 = g.x0 - 0.5
    x0, y0, x1, y1 = max(x0, X_MIN), max(y0, Y_MIN - 6), min(x1, X_MAX), min(y1, Y_MAX + 2)
    fig_count[(slug, n)] += 1
    name = '%s/%s%d-%d.webp' % (slug, tag, n, fig_count[(slug, n)])
    w, h = round((x1 - x0) * ZOOM), round((y1 - y0) * ZOOM)
    fig_jobs.append((band.pno, (x0, y0, x1, y1), name))
    return {'img': name, 'w': w, 'h': h}


# ---------- questões ----------

def clean(t):
    t = re.sub(r'\s+', ' ', t).strip()
    t = re.sub(r'\s+([,;:.!?])(?=\s|$)', r'\1', t)
    return t


def process_regions(regs, slug, n, want_options, tag='', x0=None, x1=None, whole=False):
    """Devolve (blocos do enunciado, alternativas|None, n_alternativas, flags)."""
    flags = []
    live_all = []
    bands_all = []
    for i, reg in enumerate(regs):
        pd, live, bands = build_bands(reg, x0, x1)
        if whole and bands:
            # resposta com desenho: a entrada inteira vira uma imagem só
            one = bands[0]
            for b in bands[1:]:
                one.add((b.x0, b.y0, b.x1, b.y1))
                one.segs += b.segs
            for g in live:
                one.add((g.x0, g.yt, g.x1, g.yb))
                one.segs.append(g)
            one.key = one.y0
            bands, live = [one], []
        for g in live:
            g.pno_order = i
        for b in bands:
            b.pno_order = i
            for g in b.segs:
                g.pno_order = i
        live_all += live
        bands_all += bands
    live_all.sort(key=lambda g: (g.pno_order, g.base, g.x0))
    bands_all.sort(key=lambda b: (b.pno_order, b.y0))

    options = None
    nopt = 0
    opt_img = None
    stem_segs = live_all
    if want_options:
        labels = [g for g in live_all if g.opt]
        absorbed_labels = [g for b in bands_all for g in b.segs if g.opt]
        first = None
        cands = [g for g in labels + absorbed_labels if g.opt == 'a']
        if cands:
            first = max(cands, key=lambda g: (g.pno_order, g.base))  # último "a)" = início das alternativas
        ok = False
        if first is not None and not absorbed_labels:
            start = (first.pno_order, first.base - 1)
            opt_segs = [g for g in live_all if (g.pno_order, g.base) >= start]
            stem_segs = [g for g in live_all if (g.pno_order, g.base) < start]
            labs = [g for g in opt_segs if g.opt]
            letters = [g.opt for g in labs]
            okc = len(set(letters)) == len(letters)
            texts = {g.opt: [g] for g in labs}
            trail = []
            if okc:
                for g in opt_segs:
                    if g.opt:
                        continue
                    if g.eq:
                        okc = False
                        break
                    # material ao lado de uma alternativa, na mesma linha (dados, tabela)
                    if any(lab.pno_order == g.pno_order and abs(g.base - lab.base) < 2.5 for lab in labs):
                        okc = False
                        break
                    best = None
                    for lab in labs:
                        if (lab.pno_order, lab.base) < (g.pno_order, g.base) and -3 <= g.x0 - lab.x0 <= 40:
                            if best is None or (lab.pno_order, lab.base) > (best.pno_order, best.base):
                                best = lab
                    if best is None:
                        okc = False
                        break
                    lastl = texts[best.opt][-1]
                    later = any((lab.pno_order, lab.base) > (g.pno_order, g.base) for lab in labs)
                    gap = (g.base - lastl.base) if g.pno_order == lastl.pno_order else 0
                    if g.x0 <= best.x0 + 3 and not later and (gap > 12.65 or trail):
                        trail.append(g)  # texto de volta à margem depois da última alternativa
                        continue
                    texts[best.opt].append(g)
            if okc:
                opts = {}
                for L, sg in texts.items():
                    t = ' '.join(p[2] for p in paragraphs(sg))
                    opts[L] = clean(RE_OPT.sub('', t, count=1))
                for X in 'bcde':  # rótulo embutido no texto da alternativa anterior
                    P = chr(ord(X) - 1)
                    if X not in opts and P in opts:
                        m = re.search(r'\s%s\)\s*' % X, opts[P])
                        if m:
                            opts[X] = opts[P][m.end():].strip()
                            opts[P] = opts[P][:m.start()].strip()
                letters = ''.join(sorted(opts))
                if letters in ('abc', 'abcd', 'abcde') and all(opts.values()):
                    options = [opts[L] for L in letters]
                    ok = True
                    nopt = len(options)
                    if trail:
                        flags.append('trail')
                        stem_segs = stem_segs + trail
        if not ok:
            options = None
            # letras achadas, inclusive várias na mesma linha ("a) C   b) F   c) P   d) S")
            found = set(g.opt for g in labels + absorbed_labels)
            pool = list(labels + absorbed_labels)
            if first is not None:
                # qualquer trecho da região das alternativas conta, mesmo os que foram lidos como fórmula
                for i, reg in enumerate(regs):
                    if i < first.pno_order:
                        continue
                    for g in get_page(reg.pno).segs:
                        if reg.y0 - 0.5 <= g.base < reg.y1 - 0.5 and (i > first.pno_order or g.base >= first.base - 1):
                            pool.append(g)
            for g in pool:
                found.update(re.findall(r'(?:^|\s)([a-e])\)(?=\s|$)', g.plain))
            letters = ''.join(sorted(found))
            nopt = 4 if letters == 'abcd' else 5
            if first is None:
                flags.append('noopts')
                stem_segs = live_all
            else:
                # recorta tudo do primeiro rótulo ao fim como uma imagem só
                start = (first.pno_order, first.yt - 1.5)
                stem_segs = [g for g in live_all if (g.pno_order, g.base) < (first.pno_order, first.base - 1)]
                opt_bands = []
                for i, reg in enumerate(regs):
                    if i < first.pno_order:
                        continue
                    pd = get_page(reg.pno)
                    ytop = first.yt - 1.5 if i == first.pno_order else reg.y0 - 9.5
                    box = None
                    has_text = False  # as alternativas têm texto próprio, além das letras
                    for g in live_all:
                        if g.pno_order == i and g.yt >= ytop - 0.5:
                            bb = (g.x0, g.yt, g.x1, g.yb)
                            box = bb if box is None else (min(box[0], bb[0]), min(box[1], bb[1]), max(box[2], bb[2]), max(box[3], bb[3]))
                            if len(re.sub(r'^[a-e]\)\s*', '', g.plain).strip()) >= 2:
                                has_text = True
                    keep = []
                    union = lambda A, B: B if A is None else (min(A[0], B[0]), min(A[1], B[1]), max(A[2], B[2]), max(A[3], B[3]))
                    for b in bands_all:
                        if b.pno_order != i:
                            continue
                        if b.y1 > ytop + 3:
                            straddles = b.y0 < ytop - 3
                            beside = box is not None and has_text and (b.x0 >= box[2] - 2 or b.x1 <= box[0] + 2)
                            if straddles and beside and not any(g.opt for g in b.segs):
                                # figura ao lado das alternativas, que começa no enunciado: fica inteira no enunciado
                                keep.append(b)
                                continue
                            # uma faixa que atravessa o início das alternativas entra inteira (cortá-la partiria a figura)
                            box = union(box, (b.x0, b.y0 if straddles else max(b.y0, ytop), b.x1, b.y1))
                        else:
                            keep.append(b)
                    if box:
                        mine = [g for g in stem_segs if g.pno_order == i]
                        inside = [g for g in mine if box[1] + 1 < g.base < box[3] and g.x1 > box[0] and g.x0 < box[2]]
                        if inside:
                            # o recorte engoliria parte do enunciado: nesta página a questão inteira vira uma imagem só
                            for g in mine:
                                box = union(box, (g.x0, g.yt, g.x1, g.yb))
                            for kb in keep:
                                box = union(box, (kb.x0, kb.y0, kb.x1, kb.y1))
                            keep = []
                            stem_segs = [g for g in stem_segs if g.pno_order != i]
                    bands_all = [b for b in bands_all if b.pno_order != i] + keep
                    if box:
                        ob = Band(reg.pno, box)
                        ob.pno_order = i
                        ob.key = box[1]
                        ob.is_opt = True
                        opt_bands.append(ob)
                bands_all.sort(key=lambda b: (b.pno_order, b.y0))
                opt_img = opt_bands
                flags.append('optimg')

    # monta blocos do enunciado
    paras = paragraphs(stem_segs)
    items = [((p[0][0], p[0][1]), 0, {'t': clean(p[2])} if p[3] == 'p' else ({'t': clean(p[2]), 'q': 1} if p[3] == 'q' else {'t': clean(p[2]), 'eq': 1})) for p in paras]
    stem_live = [g for g in live_all]
    for b in bands_all:
        # insere depois do parágrafo que contém a linha-chave
        pos = (b.pno_order, b.y0)
        side = [p for p in paras if p[0][0] == b.pno_order and p[0][1] - 7 < b.y1 and p[1][1] > b.y0 + 2 and p[1][0] == b.pno_order]
        if side:
            item = next((p for p in side if RE_MARK.match(re.sub(r'</?su[bp]>', '', p[2]))), None)
            if item is not None and item is not side[0]:
                pos = (item[0][0], item[0][1] - 0.02)
            elif item is not None and len(side) > 1 and all(RE_MARK.match(re.sub(r'</?su[bp]>', '', p[2])) for p in side):
                pos = (item[0][0], item[0][1] - 0.02)
            else:
                pos = (side[-1][1][0], side[-1][1][1] + 0.02)
        items.append((pos, 1, crop(b, [g for g in stem_live if g.pno_order == b.pno_order], slug, n, tag=tag)))
    items.sort(key=lambda x: (x[0], x[1]))
    blocks = [x[2] for x in items if x[2].get('img') or x[2].get('t')]
    if opt_img:
        for ob in opt_img:
            blk = crop(ob, [g for g in stem_segs if g.pno_order == ob.pno_order], slug, n, tag=tag)
            blk['alt'] = 1
            blocks.append(blk)
    return blocks, options, nopt, flags


RE_CTX = re.compile(r'^(Instruç(ão|ões):\s*Para responder às questões|Utilize este texto para responder)')


def find_ctx(regs, start_seg):
    for i, reg in enumerate(regs):
        pd = get_page(reg.pno)
        for g in sorted(pd.segs, key=lambda g: (g.base, g.x0)):
            if not (reg.y0 - 0.5 <= g.base < reg.y1 - 0.5) or g is start_seg or g.qstart:
                continue
            if g.cls != 'body' or not (9.4 <= g.size <= 10.6):
                continue
            plain = g.plain
            if (g.x0 < pd.M - 8 and not RE_MARK.match(plain)) or RE_CTX.match(plain):
                return i, g
    return None


def ctx_targets(text, next_n):
    nums = []
    m = re.search(r'quest(?:ão|ões)(?: de)?(?: números?)?\s+((?:\d+\s*(?:,|e|a)\s*)*\d+)', text)
    if m:
        found = [int(x) for x in re.findall(r'\d+', m.group(1))]
        nums = list(range(found[0], found[-1] + 1)) if re.search(r'\d+\s+a\s+\d+', m.group(1)) else found
    if next_n not in nums:
        nums = [next_n]
    return nums


def cg_page(ctx_regs):
    return ctx_regs[0].pno


def find_starts(first, last):
    starts = []
    for pno in range(first, last + 1):
        pd = get_page(pno)
        for g in sorted(pd.segs, key=lambda g: g.base):
            if g.qstart:
                starts.append((pno, g))
    return starts


# respostas que continuam fora da coluna da própria entrada (diagramação do original)
GAB_EXTRA = {('compostos-inorganicos', 53): [(59, 575.0, 640.0)]}
GAB_FORCE = {('compostos-inorganicos', 41): 'd'}
RE_VF = re.compile(r'^[VFCE](\s*[–\-—,]?\s*[VFCE])+$')
RE_SOMA = re.compile(r'^(\d{1,2}(\s*\+\s*\d{1,2})*)\s*=\s*(\d{1,3})$')


def parse_gabarito(slug, gpages):
    """Devolve {n: {'kind', ...}} a partir das páginas de gabarito."""
    ans = {}
    for pno in gpages:
        pd = get_page(pno)
        starts = []
        for g in pd.segs:
            first = sorted(g.spans, key=lambda s: s.x0)[0]
            if g.cls == 'body' and first.bold and first.size >= 9.4:
                m = re.match(r'^(\d{1,2})\s*\.', g.plain)
                if m:
                    starts.append((int(m.group(1)), g))
        if not starts:
            continue
        # colunas
        cols = collections.defaultdict(list)
        centers = []
        for n, g in sorted(starts, key=lambda t: t[1].x0):
            if centers and g.x0 - centers[-1] <= 40:
                cols[len(centers) - 1].append((n, g))
            else:
                centers.append(g.x0)
                cols[len(centers) - 1].append((n, g))
        keys = sorted(cols)
        colx = [min(g.x0 for _, g in cols[k]) for k in keys]
        boxes = [(g.x0, g.yt, g.x1, g.yb) for g in pd.segs] + list(pd.drawings) + list(pd.images)
        entries = []
        for ci, k in enumerate(keys):
            lst = sorted(cols[k], key=lambda t: t[1].base)
            for i, (n, g) in enumerate(lst):
                y1 = lst[i + 1][1].base if i + 1 < len(lst) else Y_MAX
                wide = False
                if ci + 1 < len(keys):
                    bx = colx[ci + 1]
                    wide = any(b[0] < bx - 8 and b[2] > bx + 8 and b[1] >= g.base - 9.5 and b[3] <= y1 - 2 for b in boxes)
                entries.append({'n': n, 'g': g, 'ci': ci, 'y1': y1, 'wide': wide})
        for e in entries:
            for w in entries:
                if w['wide'] and w['ci'] < e['ci'] and w['g'].base > e['g'].base - 2:
                    e['y1'] = min(e['y1'], w['g'].base)
        for e in entries:
            n, g, ci = e['n'], e['g'], e['ci']
            cx0 = colx[ci] - 3
            cx1 = X_MAX if (e['wide'] or ci + 1 >= len(keys)) else colx[ci + 1] - 4
            reg = Region(pno, g.base - 8, e['y1'] - 8)
            segs = [s for s in pd.segs if reg.y0 - 0.5 <= s.base < reg.y1 - 0.5 and cx0 <= s.x0 < cx1]
            for s in segs:
                if s.cls == 'body' and 9.4 <= s.size <= 10.6 and g.x0 - 2 <= s.x0 <= g.x0 + 34 and s.kind == 'display':
                    s.kind = 'prose'
            segs.sort(key=lambda s: (round(s.base), s.x0))
            first_line = ' '.join(s.plain for s in segs if abs(s.base - g.base) < 2.5)
            first_line = re.sub(r'^\d{1,2}\s*\.\s*', '', first_line).strip()
            if n in ans:
                warn('GAB duplicado', slug, n)
            ans[n] = {'pno': pno, 'reg': reg, 'cx0': cx0, 'cx1': cx1, 'first': first_line, 'nlines': len(set(round(s.base) for s in segs)), 'start': g}
    return ans


def classify_answer(a):
    t = a['first'].strip()
    one = True  # vale a primeira linha: o que vem depois de uma letra/sequência é de outra entrada
    if one and re.match(r'^[a-eA-E]$', t):
        return ('multipla', 'abcde'.index(t.lower()))
    if one and RE_VF.match(t):
        vals = re.findall(r'[VFCE]', t)
        lab = 'CE' if set(vals) <= {'C', 'E'} else 'VF'
        return ('vf', lab, [v in ('V', 'C') for v in vals])
    m = RE_SOMA.match(t) if one else None
    if m:
        parts = [int(x) for x in re.findall(r'\d+', m.group(1))]
        total = int(m.group(3))
        return ('soma', total, parts)
    return ('aberta',)


def run():
    os.makedirs(OUT, exist_ok=True)
    summary = []
    for slug, title, first, last, gpages in CHAPTERS:
        starts = find_starts(first, last)
        nums = [g.qstart[0] for _, g in starts]
        # sequência esperada 1..N
        seq = []
        expect = 1
        for pno, g in starts:
            if g.qstart[0] == expect:
                seq.append((pno, g))
                expect += 1
            else:
                warn('SEQ', slug, 'p%d' % pno, 'achou', g.qstart[0], 'esperava', expect, repr(g.plain[:50]))
                g.qstart = None
        gab = parse_gabarito(slug, gpages) if gpages else {}
        if gpages and sorted(gab) != list(range(1, len(seq) + 1)):
            warn('GABSEQ', slug, 'questoes', len(seq), 'gabarito', len(gab), 'faltam', [n for n in range(1, len(seq) + 1) if n not in gab][:12], 'sobram', [n for n in gab if n > len(seq)][:12])
        questions = []
        pending = {}
        plan = []
        cuts = collections.defaultdict(list)
        for i, (pno, g) in enumerate(seq):
            regs = []
            end = seq[i + 1] if i + 1 < len(seq) else None
            p = pno
            y0 = g.base
            while True:
                if end and end[0] == p:
                    regs.append(Region(p, y0, end[1].base))
                    break
                regs.append(Region(p, y0, Y_MAX + 9))
                p += 1
                if p > last:
                    break
                y0 = Y_MIN
            regs = [r for r in regs if r.y1 - r.y0 > 3]
            ctx = find_ctx(regs, g)
            ctx_regs = None
            if ctx:
                ci, cg = ctx
                ctx_regs = [Region(regs[ci].pno, cg.base, regs[ci].y1)] + regs[ci + 1:]
                regs = regs[:ci] + [Region(regs[ci].pno, regs[ci].y0, cg.base)]
                regs = [r for r in regs if r.y1 - r.y0 > 3]
                cuts[cg_page(ctx_regs)].append(cg.base)
            cuts[pno].append(g.base)
            plan.append((regs, ctx_regs))
        for pno_ in range(first, last + 1):
            set_cuts(get_page(pno_), cuts.get(pno_, []))
        for i, (pno, g) in enumerate(seq):
            n, source, lead = g.qstart
            regs, ctx_regs = plan[i]
            # tira número e instituição do início
            for s in lead:
                s.text = ''
            a = gab.get(n)
            if a and (slug, n) in GAB_FORCE:
                a['first'] = GAB_FORCE[(slug, n)]
            kind = classify_answer(a) if a else None
            want = bool(kind and kind[0] == 'multipla')
            blocks, options, nopt, flags = process_regions(regs, slug, n, want)
            q = {'n': n, 'source': source, 'page': pno}
            q['stem'] = blocks
            if kind is None:
                q['kind'] = 'sem-gabarito'
            elif kind[0] == 'multipla':
                q['kind'] = 'multipla'
                if options:
                    q['options'] = options
                else:
                    q['optionCount'] = nopt
                q['answer'] = kind[1]
                if kind[1] >= (len(options) if options else nopt):
                    flags.append('gab-fora')
            elif kind[0] == 'vf':
                q['kind'] = 'vf'
                q['labels'] = kind[1]
                q['answer'] = kind[2]
            elif kind[0] == 'soma':
                q['kind'] = 'soma'
                q['answer'] = kind[1]
                q['parts'] = kind[2]
            else:
                q['kind'] = 'aberta'
                aregs = [a['reg']]
                for (ep, ey0, ey1) in GAB_EXTRA.get((slug, n), []):
                    aregs.append(Region(ep, ey0, ey1))
                    a['cx0'], a['cx1'] = X_MIN, X_MAX
                    for s in get_page(ep).segs:
                        if ey0 <= s.base < ey1 and s.cls == 'body' and s.kind == 'display' and s.x0 < 200:
                            s.kind = 'prose'
                ablocks, _, _, _ = process_regions(aregs, slug, n, False, tag='g', x0=a['cx0'], x1=a['cx1'], whole=True)
                if (slug, n) == ('compostos-inorganicos', 53):
                    ablocks = [{'t': 'a) decantação'}] + [b for b in ablocks if 'decantação' not in b.get('t', '')]
                # tira o número do começo
                if ablocks and ablocks[0].get('t'):
                    ablocks[0]['t'] = re.sub(r'^\d{1,2}\s*\.\s*', '', ablocks[0]['t'])
                    if not ablocks[0]['t']:
                        ablocks = ablocks[1:]
                q['answer'] = ablocks
            if n in pending:
                q['context'] = pending[n]
                if not q['source']:
                    mm = re.match(r'^\(([^)]{3,40})\)', pending[n][0].get('t', '')) if pending[n] else None
                    if mm:
                        q['source'] = mm.group(1)
            if ctx_regs:
                cblocks, _, _, _ = process_regions(ctx_regs, slug, n + 1, False, tag='c')
                ctext = next((b['t'] for b in cblocks if b.get('t')), '')
                for t in ctx_targets(ctext, n + 1):
                    pending[t] = cblocks
            if flags:
                q['flags'] = flags
            questions.append(q)
        with open(os.path.join(OUT, slug + '.json'), 'w', encoding='utf-8') as f:
            json.dump({'id': slug, 'title': title, 'questions': questions}, f, ensure_ascii=False, indent=1)
        kinds = collections.Counter(q['kind'] for q in questions)
        fl = collections.Counter(x for q in questions for x in q.get('flags', []))
        nimg = sum(1 for q in questions for b in q['stem'] if b.get('img'))
        summary.append('%-28s q=%3d gab=%3d %s flags=%s imgs=%d' % (slug, len(questions), len(gab), dict(kinds), dict(fl), nimg))
    print('\n'.join(summary))
    print('--- avisos (%d)' % len(warnings))
    print('\n'.join(warnings))
    print('figuras:', len(fig_jobs))
    with open(os.path.join(OUT, '_figs.json'), 'w', encoding='utf-8') as f:
        json.dump(fig_jobs, f)


run()
