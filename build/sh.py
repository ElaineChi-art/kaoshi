"""審題庫：把她六套審題機器人（逐句手工拆好的「句子→爭點」）整理成比對用的資料。
來源是老師/學姊/解題書的題目與她的整理 → 有版權：sh.json 只在本機（gitignore），上線的是 AES 加密的 sh.enc。"""
import json, os, re, subprocess, base64, gzip
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
N = os.path.expanduser('~/Desktop/🎓 學習中心與專案/exam-radar/docs/notes')
SRC = [('刑法', 'crim-shenti-data.js', '中華民國刑法'), ('刑事訴訟法', 'crim-proc-shenti-data.js', '刑事訴訟法'),
       ('行政法', 'admin-shenti-data.js', None), ('保險法', 'insur-shenti-data.js', '保險法'),
       ('公司法', 'company-shenti-data.js', '公司法'), ('證券交易法', 'securities-shenti-data.js', '證券交易法')]
def load(fn):
    out = subprocess.check_output(['node', '-e', f'global.window={{}};require({json.dumps(os.path.join(N, fn))});process.stdout.write(JSON.stringify(window.SHENTI))'])
    return json.loads(out)
ASK = re.compile(r'(試問|請問|試附理由|試說明|試論|試分析|試評|如何|是否合法|有無理由|何者|請分析|請說明|請附理由)')
qs, items = [], []
for subj, fn, law in SRC:
    for q in load(fn):
        qi = len(qs)
        qs.append({'s': subj, 'src': q.get('src', ''), 't': q.get('title', ''), 'arch': q.get('arch', ''), 'law': law,
                   'sents': [x.get('s', '') for x in q.get('sents', [])]})
        for j, x in enumerate(q.get('sents', [])):
            z = (x.get('z') or '').strip(); s = (x.get('s') or '').strip()
            if not z or not s: continue
            lab = re.match(r'^【([^】]+)】', z); lab = lab.group(1) if lab else ''
            trig = []
            for m in re.finditer(r'看到(?:「([^」]{2,40})」|([^→，,。；]{2,30})→)', z):
                t = (m.group(1) or m.group(2) or '').strip('「」 ')
                trig += [p for p in re.split(r'[、/／與及或＋+]', t) if len(p) >= 2]
            items.append({'q': qi, 'j': j, 's': s, 'z': z, 'lab': lab, 'trig': trig[:6],
                          'ask': 1 if (ASK.search(s[-25:]) and (s.endswith('？') or s.endswith('?') or '分）' in s or '分)' in s)) else 0})
out = {'qs': qs, 'it': items}
p = os.path.join(ROOT, 'docs', 'data', 'sh.json')
json.dump(out, open(p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
kp = os.path.expanduser('~/Library/Kaoshi/mm-key.txt')
k = open(kp).read().strip(); key = base64.urlsafe_b64decode(k + '=' * (-len(k) % 4))
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
raw = gzip.compress(json.dumps(out, ensure_ascii=False, separators=(',', ':')).encode(), 9); iv = os.urandom(12)
open(os.path.join(ROOT, 'docs', 'data', 'sh.enc'), 'wb').write(iv + AESGCM(key).encrypt(iv, raw, b'kaoshi-mm'))
from collections import Counter
print('題目', len(qs), '有爭點的句子', len(items), '有觸發詞', sum(1 for i in items if i['trig']), '問句', sum(i['ask'] for i in items))
print(Counter(q['s'] for q in qs))
