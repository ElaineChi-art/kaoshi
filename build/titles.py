# 條文主題（2–10 字條旨，依條文原文命名；~/Projects/yishi-content/hw/ti/out_*.json）寫進 law_<id>.json 的 tt 欄位
import json, glob, os, hashlib
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T = {}
for p in sorted(glob.glob(os.path.expanduser('~/Projects/yishi-content/hw/ti/out_*.json'))):
    T.update(json.load(open(p, encoding='utf-8')))
by = {}
for k, t in T.items():
    ln, no = k.split('|', 1)
    if t and t != '（刪除）': by.setdefault(ln, {})[no] = t
n = 0
for ln, tt in by.items():
    lid = hashlib.sha1(ln.encode()).hexdigest()[:8]
    p = os.path.join(ROOT, 'docs', 'data', f'law_{lid}.json')
    if not os.path.exists(p): continue
    L = json.load(open(p, encoding='utf-8'))
    L['tt'] = {a: t for a, t in tt.items() if a in L['arts']}
    n += len(L['tt'])
    json.dump(L, open(p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('條文主題', n)
