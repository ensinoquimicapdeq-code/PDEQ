"""Copia os dados finais e as figuras usadas para o projeto. uso: install.py final figdir projeto"""
import sys, os, json, glob, shutil
final, figdir, proj = sys.argv[1:4]
dst_data = os.path.join(proj, 'src', 'bank', 'chapters')
dst_fig = os.path.join(proj, 'public', 'banco')
def empty(d):
    # Esvazia sem apagar a pasta: no Windows ela pode estar vigiada pelo servidor de desenvolvimento.
    os.makedirs(d, exist_ok=True)
    for name in os.listdir(d):
        path = os.path.join(d, name)
        if os.path.isdir(path):
            shutil.rmtree(path, ignore_errors=True)
        else:
            os.remove(path)
for d in (dst_data, dst_fig):
    empty(d)
used = set()
def walk(blocks):
    for b in blocks or []:
        if isinstance(b, dict) and b.get('img'):
            used.add(b['img'])
n = 0
for f in sorted(glob.glob(os.path.join(final, '*.json'))):
    name = os.path.basename(f)
    if name.startswith('_'):
        continue
    qs = json.load(open(f, encoding='utf-8'))
    for q in qs:
        walk(q['stem']); walk(q.get('ctx'))
        if q['kind'] == 'aberta':
            walk(q['ans'])
    n += len(qs)
    shutil.copy(f, os.path.join(dst_data, name))
shutil.copy(os.path.join(final, '_index.json'), os.path.join(proj, 'src', 'bank', 'index.json'))
total = 0
for img in sorted(used):
    src = os.path.join(figdir, img)
    out = os.path.join(dst_fig, img)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    shutil.copy(src, out)
    total += os.path.getsize(out)
print('questoes', n, 'figuras', len(used), 'MB %.2f' % (total / 1e6))
