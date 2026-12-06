"""Monta os dados finais do banco a partir da extração bruta.

uso: python -I assemble.py data final
"""
import sys
import os
import re
import json
import glob
import collections
import copy

DATA, FINAL = sys.argv[1], sys.argv[2]
os.makedirs(FINAL, exist_ok=True)

ORDER = ['materia-e-energia', 'estrutura-atomica', 'tabela-periodica', 'ligacoes-quimicas', 'compostos-inorganicos', 'tipos-de-reacoes', 'calculos-quimicos', 'solucoes', 'efeitos-coligativos', 'termoquimica', 'oxido-reducao', 'eletroquimica', 'cinetica-quimica', 'equilibrio-quimico', 'deslocamento-de-equilibrio', 'ph-e-poh', 'produto-de-solubilidade', 'radioatividade', 'introducao-organica', 'compostos-organicos-1', 'compostos-organicos-2', 'isomeria', 'reacoes-organicas', 'macromoleculas', 'acidez-basicidade-organica']
AREA = {}
for s in ORDER[:7]:
    AREA[s] = 'geral'
for s in ORDER[7:18]:
    AREA[s] = 'fisico-quimica'
for s in ORDER[18:]:
    AREA[s] = 'organica'

SRC_FIX = {
    'FUVEST-SP': 'Fuvest-SP', 'VUNESP': 'Vunesp', 'UNESP-SP': 'Vunesp', 'Ita-SP': 'ITA-SP', 'Fei-SP': 'FEI-SP', 'FATEC-SP': 'Fatec-SP',
    'UNICAMP-SP': 'Unicamp-SP', 'Puc-SP': 'PUC-SP', 'U. F. M. S.': 'UFMS', 'U. F Santa Maria-RS': 'U. F. Santa Maria-RS',
    'U. E. Maringá-PL“': 'U. E. Maringá-PR', 'F. M. IItajubá-MG': 'F. M. Itajubá-MG', 'E. M. Santa Casa/Vitória-MG': 'E. M. Santa Casa/Vitória-ES',
    'E. M. Santa Casa / Vitória-ES': 'E. M. Santa Casa/Vitória-ES', 'UEL-PR': 'U. E. Londrina-PR', 'UFR-RJ': 'UFRRJ', 'I. E. Superior de Brasília-DF': 'IESB-DF', 'U. Uberaba-MG/Pias': 'U. Uberaba-MG',
}


def norm_source(s):
    s = s.strip().strip('()').strip()
    s = re.sub(r'\.\s*(?=[A-Za-zÀ-ÿ])', '. ', s)
    s = re.sub(r'\s+', ' ', s)
    return SRC_FIX.get(s, s)


def plain(t):
    return re.sub(r'</?su[bp]>', '', t)


def fix_text(t):
    # Erros de digitação do original: "(l)" de líquido e "1 mol" saíram com o caractere trocado.
    t = re.sub(r'(?<=\S)\(1\)', '(l)', t)
    t = re.sub(r'(?<![A-Za-z])l mol(?![A-Za-z])', '1 mol', t)
    return t


def fix_blocks(blocks):
    for b in blocks or []:
        if isinstance(b, dict) and b.get('t'):
            b['t'] = fix_text(b['t'])


RE_SOMA_ITEM = re.compile(r'^\(?\s*(01|02|04|08|16|32|64)\s*[\)\.\-–]?\s')
RE_OPTLIKE = re.compile(r'^([a-e])\)\s')
RE_VF_MARK = re.compile(r'^(\(\s*\)|\d{1,2}\s*[\.\)\-–]|\(\s*\d{1,2}\s*\)|[IVX]{1,4}\s*[\.\)\-–]|[a-h]\))')

excluded = []
review = []
index = []
stats = collections.Counter()
total_bytes = 0
built = {}

for slug in ORDER:
    ch = json.load(open(os.path.join(DATA, slug + '.json'), encoding='utf-8'))
    out = []
    for q in ch['questions']:
        n = q['n']
        ref = '%s #%d (p. %d)' % (ch['title'], n, q['page'])
        flags = q.get('flags', [])
        kind = q['kind']
        src = q.get('source', '')
        m = re.match(r'^(.*?)\s+(Instruções|Instrução|O|A|Os|As)$', src)
        lead_word = None
        if m:
            src, lead_word = m.group(1), m.group(2)
        src = norm_source(src)
        stem = q['stem']
        if lead_word and stem and stem[0].get('t') is not None:
            stem[0]['t'] = (lead_word + (': ' if lead_word.startswith('Instru') and not stem[0]['t'].startswith(':') else ' ') + stem[0]['t'].lstrip(': ')).strip()
        if kind == 'sem-gabarito':
            excluded.append((ref, 'capítulo sem gabarito no PDF'))
            continue
        if 'noopts' in flags:
            excluded.append((ref, 'gabarito traz uma letra, mas a questão não tem alternativas a–e'))
            continue
        if 'gab-fora' in flags:
            excluded.append((ref, 'gabarito aponta alternativa que não existe na questão'))
            continue
        paras = [plain(b['t']) for b in stem if b.get('t')]
        optlike = sum(1 for t in paras if RE_OPTLIKE.match(t))
        item = {'n': n, 'src': src, 'p': q['page'], 'kind': kind, 'stem': stem}
        if q.get('context'):
            item['ctx'] = q['context']
        if kind == 'multipla':
            if q.get('options'):
                item['opts'] = q['options']
            else:
                item['nopts'] = q['optionCount']
            item['ans'] = q['answer']
        elif kind == 'vf':
            item['labels'] = q['labels']
            item['ans'] = [1 if v else 0 for v in q['answer']]
            k = len(q['answer'])
            # itens identificáveis: os k últimos parágrafos com marcador
            idx = [i for i, b in enumerate(stem) if b.get('t') and RE_VF_MARK.match(plain(b['t']))]
            par = [i for i, b in enumerate(stem) if b.get('t') and b['t'].startswith('( )')]
            if len(par) == k:
                item['items'] = par
            elif len(idx) == k:
                item['items'] = idx
            if optlike >= 4 and 'items' not in item:
                review.append((ref, 'gabarito V/F, mas a questão parece ter alternativas a–e'))
        if kind == 'aberta' and len(q['answer']) == 1 and re.match(r'^\d{1,3}$', q['answer'][0].get('t', '')):
            # resposta só com um número: é somatória se a questão tiver itens 01, 02, 04...
            total = int(q['answer'][0]['t'])
            nums = [int(mm.group(1)) for mm in (RE_SOMA_ITEM.match(t) for t in paras) if mm]
            if nums and nums == [2 ** i for i in range(len(nums))] and 0 < total <= sum(nums):
                kind = item['kind'] = 'soma'
                q['answer'] = total
                q['parts'] = [v for v in nums if total & v]
        if kind in ('soma', 'vf', 'aberta') and optlike >= 3:
            a = q['answer']
            short = kind != 'aberta' or (len(a) == 1 and bool(a[0].get('t')) and len(plain(a[0]['t'])) < 14)
            if kind == 'aberta' and short:
                # o gabarito traz o valor em vez da letra: vira múltipla escolha se bater com uma alternativa
                oi = [i for i, b in enumerate(stem) if b.get('t') and RE_OPTLIKE.match(plain(b['t']))]
                found = sorted((plain(stem[i]['t'])[0], i) for i in oi)
                letters = ''.join(L for L, _ in found)
                texts = [RE_OPTLIKE.sub('', stem[i]['t'], count=1).strip() for _, i in found]
                norm = lambda t: re.sub(r'[\s.;]+', '', plain(t)).lower()
                hits = [k for k, t in enumerate(texts) if norm(t) == norm(a[0]['t'])]
                if letters in ('abcd', 'abcde') and len(hits) == 1:
                    kind = item['kind'] = 'multipla'
                    item['stem'] = stem = [b for i, b in enumerate(stem) if i not in oi]
                    q['options'] = texts
                    q['answer'] = hits[0]
                    short = False
            if kind == 'vf':
                short = 'items' not in item and not any(b.get('t', '').startswith('( )') for b in stem)
            if short:
                excluded.append((ref, 'gabarito não combina com o formato da questão (alternativas a–e)'))
                continue
        if kind == 'multipla':
            if 'ans' not in item:
                # veio de uma discursiva cujo gabarito era o texto de uma alternativa
                item['opts'] = q['options']
                item['ans'] = q['answer']
        elif kind == 'vf':
            pass
        elif kind == 'soma':
            vals = []
            for i, b in enumerate(stem):
                if b.get('t'):
                    mm = RE_SOMA_ITEM.match(plain(b['t']))
                    if mm:
                        vals.append((int(mm.group(1)), i))
            nums = [v for v, _ in vals]
            ok = nums and nums == sorted(set(nums)) and nums[0] == 1 and all(nums[i] == 2 ** i for i in range(len(nums))) and all(p in nums for p in q['parts'])
            item['ans'] = q['answer']
            if sum(q['parts']) != q['answer']:
                excluded.append((ref, 'soma do gabarito não confere com as parcelas'))
                continue
            if ok:
                item['vals'] = nums
                item['items'] = [i for _, i in vals]
            else:
                item['parts'] = q['parts']
                if not nums:
                    review.append((ref, 'gabarito em soma, mas não achei itens 01/02/04 no texto (optlike=%d)' % optlike))
        else:
            item['ans'] = q['answer']
            if optlike >= 4:
                a = ' '.join(plain(b.get('t', '[img]')) for b in q['answer'])[:60]
                review.append((ref, 'resposta discursiva, mas a questão parece ter alternativas a–e: ' + a))
            if not q['answer']:
                excluded.append((ref, 'gabarito vazio'))
                continue
        if 'trail' in flags:
            review.append((ref, 'texto depois das alternativas (foi para o enunciado)'))
        fix_blocks(item['stem'])
        fix_blocks(item.get('ctx'))
        if item['kind'] == 'aberta':
            fix_blocks(item['ans'])
        if item.get('opts'):
            item['opts'] = [fix_text(o) for o in item['opts']]
        out.append(item)
        stats[kind] += 1
        has_fig = any(b.get('img') for b in stem) or any(b.get('img') for b in item.get('ctx', []))
        index.append([slug, n, src, {'multipla': 'm', 'vf': 'v', 'soma': 's', 'aberta': 'a'}[kind], 1 if has_fig else 0])
    if out:
        built[slug] = out
    print('%-28s %3d de %3d' % (slug, len(out), len(ch['questions'])))


def find(slug, n):
    return next(q for q in built[slug] if q['n'] == n)


def borrow():
    # Questões que mandam consultar outra questão: o material citado vai junto, como texto de apoio.
    q = find('estrutura-atomica', 26)
    src = find('estrutura-atomica', 15)
    q['ctx'] = [{'t': 'Para responder a esta questão, considere a tabela abaixo, que fornece características de diferentes átomos.'}]
    q['ctx'] += [copy.deepcopy(b) for b in src['stem'] if b.get('img')]
    assert len(q['ctx']) == 2

    q = find('compostos-inorganicos', 25)
    src = find('tabela-periodica', 28)
    assert q['stem'][0]['t'].startswith('Para responder esta questão consulte') and q['items'] == [2, 3, 4, 5]
    q['ctx'] = [copy.deepcopy(b) for b in src['ctx'][1:]] + [{'t': src['stem'][0]['t'].split(' Considerando')[0]}]
    q['stem'] = [{'t': 'Em relação a esses elementos químicos, julgue os itens.'}] + q['stem'][2:]
    q['items'] = [1, 2, 3, 4]

    q = find('deslocamento-de-equilibrio', 21)
    src = find('equilibrio-quimico', 20)
    assert q['stem'][0]['t'].startswith('Para responder esta questão utilize')
    q['ctx'] = [copy.deepcopy(b) for b in src['stem'][:-1]]
    q['stem'] = q['stem'][1:]


borrow()
for row in index:
    q = find(row[0], row[1])
    row[4] = 1 if any(b.get('img') for b in q['stem'] + q.get('ctx', [])) else 0
for slug, out in built.items():
    path = os.path.join(FINAL, slug + '.json')
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    total_bytes += os.path.getsize(path)

chapters = []
titles = {}
for slug in ORDER:
    ch = json.load(open(os.path.join(DATA, slug + '.json'), encoding='utf-8'))
    cnt = sum(1 for r in index if r[0] == slug)
    if cnt:
        chapters.append({'id': slug, 'title': ch['title'], 'area': AREA[slug], 'count': cnt})
with open(os.path.join(FINAL, '_index.json'), 'w', encoding='utf-8') as f:
    json.dump({'chapters': chapters, 'questions': index}, f, ensure_ascii=False, separators=(',', ':'))
with open(os.path.join(FINAL, '_excluded.json'), 'w', encoding='utf-8') as f:
    json.dump(excluded, f, ensure_ascii=False, indent=1)
print('total', len(index), dict(stats), 'dados KB %.0f' % (total_bytes / 1024), 'indice KB %.0f' % (os.path.getsize(os.path.join(FINAL, '_index.json')) / 1024))
print('excluidas', len(excluded), collections.Counter(r for _, r in excluded))
print('--- revisar (%d)' % len(review))
for r in review:
    print('  ', r[0], '|', r[1])
srcs = collections.Counter(r[2] for r in index)
print('instituicoes', len(srcs))
print(' | '.join('%s(%d)' % kv for kv in sorted(srcs.items(), key=lambda kv: -kv[1])))
