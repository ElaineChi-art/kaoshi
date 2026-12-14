"""要件筆記辭典檢查：①每個條號都在全國法規資料庫（docs/data/law_*.json）存在 ②用她的審題庫實測：標出來的要件，審題庫那句的手工爭點是否提到同一條或同一概念。"""
import json, glob, os, re, subprocess
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
laws = {}
for f in glob.glob(f'{ROOT}/docs/data/law_*.json'):
    d = json.load(open(f)); laws[d['name']] = d['arts']
rules = json.loads(subprocess.check_output(['node', '-e', f"const E=require('{ROOT}/docs/elem.js');console.log(JSON.stringify(E.ELEM.map(r=>[r[0],r[2],r[4],r[5]])))"]))
bad = [r for r in rules if r[3] and (r[2] not in laws or r[3] not in laws[r[2]])]
print('規則', len(rules), '條號對不到:', bad)
sh = json.load(open(f'{ROOT}/docs/data/sh.json'))
SUBJ = {'刑法', '刑事訴訟法', '公司法', '保險法', '證券交易法'}
items = [it for it in sh['it'] if sh['qs'][it['q']]['s'] in SUBJ]
js = json.dumps([[it['s'], sh['qs'][it['q']]['s']] for it in items], ensure_ascii=False)
open('/tmp/_e.json', 'w').write(js) if False else None
out = json.loads(subprocess.run(['node', '-e', f"const E=require('{ROOT}/docs/elem.js');const L=JSON.parse(require('fs').readFileSync(0,'utf8'));console.log(JSON.stringify(L.map(([s,sj])=>E.elemMarks(s,[sj]))))"], input=js, capture_output=True, text=True).stdout)
fired = ok = sents = 0; per = {}
def norm(z): return z.replace('第', '§').replace('條', '')
for it, ms in zip(items, out):
    if not ms: continue
    sents += 1; z = norm(it['z'])
    for m in ms:
        fired += 1
        hit = (m['art'] and re.search(r'§\s*' + re.escape(m['art']) + r'(?![\d-])', z)) or m['tag'].split('/')[0][:2] in z
        ok += bool(hit); p = per.setdefault(m['tag'], [0, 0]); p[0] += 1; p[1] += bool(hit)
print('審題庫句子', len(items), '有標的句子', sents, f'({sents/len(items):.0%})', '標記', fired, '與手工爭點一致', ok, f'({ok/max(fired,1):.0%})')
for k, (n, h) in sorted(per.items(), key=lambda x: -x[1][0])[:40]: print(f'  {k} {h}/{n}')
