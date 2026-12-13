"""把她的心智圖筆記（~/Projects/mindmap-handouts/*/units/NN.txt）接上一試知識地圖。
輸出 docs/data/mm.json —— 內容是書的版權資料，只在本機用，已列入 .gitignore，絕不 push。
每個節點抽出引用的條文（§254、行政罰法第4條、家事§69Ⅰ、同法…），只收法規資料庫裡真的存在的條號；
釋字／憲判字另外對到題目（題幹、詳解、題目的釋字欄）。"""
import json, re, os, glob, hashlib
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MM = '/Users/elaine/Projects/mindmap-handouts'
LAWDB = {l['LawName']: l for l in json.load(open(os.path.join(ROOT, 'build', 'ChLaw.json'), encoding='utf-8-sig'))['Laws']}
SUBJ = json.load(open(os.path.join(ROOT, 'docs', 'data', 'subjects.json'), encoding='utf-8'))
QS = json.load(open(os.path.join(ROOT, 'docs', 'data', 'qs.json'), encoding='utf-8'))
KS_LAW = {l['name']: l['id'] for s in SUBJ['subjects'] for l in s['laws']}
lid = lambda n: hashlib.sha1(n.encode()).hexdigest()[:8]

# 簡稱 → 法規全名（只收有把握的）
AL = {'憲法': '中華民國憲法', '增修條文': '中華民國憲法增修條文', '憲法增修條文': '中華民國憲法增修條文', '增修': '中華民國憲法增修條文',
      '憲訴法': '憲法訴訟法', '憲訴': '憲法訴訟法', '憲法訴訟法': '憲法訴訟法',
      '行政程序法': '行政程序法', '行程法': '行政程序法', '行程': '行政程序法',
      '行政罰法': '行政罰法', '行罰法': '行政罰法', '訴願法': '訴願法', '行政訴訟法': '行政訴訟法', '行訴法': '行政訴訟法', '行訴': '行政訴訟法',
      '國家賠償法': '國家賠償法', '國賠法': '國家賠償法', '國賠': '國家賠償法', '行政執行法': '行政執行法', '行執法': '行政執行法',
      '地方制度法': '地方制度法', '地制法': '地方制度法', '公務員懲戒法': '公務員懲戒法', '公懲法': '公務員懲戒法',
      '政府資訊公開法': '政府資訊公開法', '公務人員保障法': '公務人員保障法', '保障法': '公務人員保障法', '公務員服務法': '公務員服務法',
      '公務人員任用法': '公務人員任用法', '公務人員考績法': '公務人員考績法', '中央法規標準法': '中央法規標準法', '民法': '民法',
      '民事訴訟法': '民事訴訟法', '民訴法': '民事訴訟法', '民訴': '民事訴訟法', '家事事件法': '家事事件法', '家事法': '家事事件法', '家事': '家事事件法',
      '強制執行法': '強制執行法', '強執法': '強制執行法', '強執': '強制執行法', '非訟事件法': '非訟事件法', '非訟法': '非訟事件法',
      '涉民法': '涉外民事法律適用法', '涉民': '涉外民事法律適用法', '涉外民事法律適用法': '涉外民事法律適用法', '勞事法': '勞動事件法', '勞事': '勞動事件法', '勞動事件法': '勞動事件法',
      '刑法': '中華民國刑法', '刑事訴訟法': '刑事訴訟法', '刑訴法': '刑事訴訟法', '刑訴': '刑事訴訟法', '國民法官法': '國民法官法',
      '通訊保障及監察法': '通訊保障及監察法', '通保法': '通訊保障及監察法', '法院組織法': '法院組織法', '法官法': '法官法',
      '集會遊行法': '集會遊行法', '集遊法': '集會遊行法', '大學法': '大學法', '公職人員選舉罷免法': '公職人員選舉罷免法',
      '立法院職權行使法': '立法院職權行使法', '職權行使法': '立法院職權行使法', '地方稅法通則': '地方稅法通則', '個人資料保護法': '個人資料保護法', '個資法': '個人資料保護法',
      '社會秩序維護法': '社會秩序維護法', '社維法': '社會秩序維護法', '警察職權行使法': '警察職權行使法', '警職法': '警察職權行使法', '提審法': '提審法',
      '公務人員退休資遣撫卹法': '公務人員退休資遣撫卹法', '道路交通管理處罰條例': '道路交通管理處罰條例', '道交條例': '道路交通管理處罰條例',
      '政府採購法': '政府採購法', '採購法': '政府採購法', '稅捐稽徵法': '稅捐稽徵法', '所得稅法': '所得稅法', '土地法': '土地法'}
# 單元預設法規：條文只寫「§254」「第4條」而沒寫法名時用（沒把握的單元不給，寧缺勿錯）
def default_law(subj, num, title):
    if subj == '民事訴訟法': return '家事事件法' if '家事' in title else '民事訴訟法'
    if subj == '刑事訴訟法': return '刑事訴訟法'
    if subj == '憲法': return '憲法訴訟法' if '憲法訴訟法' in title else None
    if subj == '行政法':
        for k in ['行政罰法', '行政執行法', '訴願法', '行政訴訟法', '國家賠償法']:
            if k in title: return k
        if any(k in title for k in ['行政處分', '行政契約', '行政命令', '其他行政行為', '行政程序']): return '行政程序法'
    return None

ARTS = {}
def arts_of(name):
    if name not in ARTS:
        L = LAWDB.get(name); d = {}
        if L:
            for a in L['LawArticles']:
                m = re.search(r'第\s*([\d\-]+)\s*條', a['ArticleNo'] or '') if a['ArticleType'] == 'A' else None
                if m: d[m.group(1)] = a['ArticleContent']
        ARTS[name] = d
    return ARTS[name]

NAMES = sorted(AL, key=len, reverse=True)
NAME_RE = '|'.join(map(re.escape, NAMES))
CN = {'一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9, '十': 10}
# 法名可在前（行政罰法第4條、家事§69）；「同法」沿用上一個法名
CITE = re.compile(rf'(?P<law>{NAME_RE}|同法|本法)?\s*(?:第\s*(?P<n1>\d+)\s*條(?:之\s*(?P<s1>\d+|[一二三四五六七八九十]))?|§\s*(?P<n2>\d+)(?:-(?P<s2>\d+)|之(?P<s3>\d+))?(?P<more>(?:[ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩ①-⑳]*\s*[、,，]\s*\d+(?:-\d+)?)*))')
SHI = re.compile(r'釋字(?:第)?\s*(\d+)\s*號?')
XIAN = re.compile(r'(\d{3})\s*年憲判字第\s*(\d+)\s*號')

def cites(text, dflt, state):
    out = []; state['last_local'] = None
    for m in CITE.finditer(text):
        ln = m.group('law')
        if not ln:
            pre = text[:m.start()].rstrip()
            um = re.search(r'([\u4e00-\u9fff]{2,}(?:法|條例|規則|細則|通則|辦法|標準|公約|規約))$', pre)
            if um and not any(um.group(1).endswith(k) for k in AL):   # 前面是地圖不認得的法規名：不猜
                state['last_local'] = '?'; continue
        if ln in ('同法', '本法'): name = state.get('last') or dflt
        elif ln: name = AL[ln]; state['last'] = name
        else:
            if state.get('last_local') == '?': continue
            name = state.get('last_local') or dflt
        if not name: continue
        if ln and ln not in ('同法', '本法'): state['last_local'] = name
        nos = []
        if m.group('n1'):
            s = m.group('s1'); s = str(CN.get(s, s)) if s else None
            nos.append(m.group('n1') + (f'-{s}' if s else ''))
        else:
            s = m.group('s2') or m.group('s3'); nos.append(m.group('n2') + (f'-{s}' if s else ''))
            for x in re.findall(r'[、,，]\s*(\d+(?:-\d+)?)', m.group('more') or ''): nos.append(x)
        A = arts_of(name)
        for no in nos:
            if no in A: out.append((name, no))
    return out

def parse(path, subj):
    num = os.path.basename(path)[:2]
    lines = open(path, encoding='utf-8').read().splitlines()
    title = re.sub(r'^#\s*\d+\s*', '', lines[0]).strip()
    dflt = default_law(subj, num, title)
    root = {'t': title, 'k': 'u', 'c': []}; stack = [(0, root)]; state = {}
    refs, shi, xian, miss = [], set(), set(), 0
    i = 1
    while i < len(lines):
        ln = lines[i]; i += 1
        if not ln.strip(): continue
        h = re.match(r'^(#{2,4})\s+(.*)$', ln)
        if h:
            lvl = len(h.group(1)) - 1; node = {'t': h.group(2).strip(), 'k': 'h%d' % (lvl + 1), 'c': []}; state.pop('last_local', None)
        else:
            m = re.match(r'^( *)- (.*)$', ln)
            if not m:
                if stack[-1][1].get('k') == 'TABLE' and ln.strip().startswith('|'):
                    stack[-1][1].setdefault('rows', []).append([c.strip() for c in ln.strip().strip('|').split('|')])
                continue
            lvl = 4 + len(m.group(1)) // 2; t = m.group(2)
            km = re.match(r'^(NOTE|QL|RED|EX|MISSING|TABLE): ?(.*)$', t)
            node = {'t': km.group(2) if km else t, 'k': km.group(1) if km else 'li', 'c': []}
            if node['k'] == 'MISSING': miss += 1
            if node['k'] == 'TABLE':
                node['rows'] = []
                while i < len(lines) and lines[i].strip().startswith('|'):
                    node['rows'].append([c.strip() for c in lines[i].strip().strip('|').split('|')]); i += 1
        txt = node['t'] + ' ' + ' '.join(' '.join(r) for r in node.get('rows', []))
        r = cites(txt, dflt, state)
        if r: node['r'] = [f'{a}|{b}' for a, b in dict.fromkeys(r)]; refs += r
        for x in SHI.findall(txt): shi.add(int(x))
        for y, n in XIAN.findall(txt): xian.add(f'{y}憲判{n}')
        while stack and stack[-1][0] >= lvl: stack.pop()
        stack[-1][1]['c'].append(node); stack.append((lvl, node))
    return {'s': subj, 'num': num, 't': title, 'law': dflt, 'tree': root['c'], 'refs': [f'{a}|{b}' for a, b in dict.fromkeys(refs)],
            'shi': sorted(shi), 'xian': sorted(xian), 'miss': miss}

SRC = [('憲法', 'constitution'), ('行政法', 'admin'), ('民事訴訟法', 'civpro'), ('刑事訴訟法', 'crimpro')]
units = []
for subj, d in SRC:
    for f in sorted(glob.glob(f'{MM}/{d}/units/[0-9][0-9].txt')):
        units.append(parse(f, subj))
# 題目：條文命中（law_x.json 的 hits）＋釋字
hits = {}
for s in SUBJ['subjects']:
    for L in s['laws']:
        lw = json.load(open(os.path.join(ROOT, 'docs', 'data', f"law_{L['id']}.json"), encoding='utf-8'))
        for no, ks in lw['hits'].items(): hits[(L['name'], no)] = ks
qshi = {}
for k, q in QS.items():
    txt = q['st'] + ' '.join(q['o']) + json.dumps(q.get('note') or '', ensure_ascii=False) + ' '.join(q.get('ref') or [])
    for x in set(re.findall(r'釋字(?:第)?\s*(\d+)', txt)): qshi.setdefault(int(x), []).append(k)
ext = {}
for u in units:
    ks = set()
    for r in u['refs']:
        a, b = r.split('|'); ks |= set(hits.get((a, b), []))
        if a not in KS_LAW: ext.setdefault(a, {})[b] = arts_of(a)[b]
    for x in u['shi']: ks |= set(qshi.get(x, []))
    u['qs'] = sorted(ks)
    def fix(n):
        if 'r' in n: n['r'] = [(KS_LAW.get(r.split('|')[0]) or 'x:' + r.split('|')[0]) + '|' + r.split('|')[1] for r in n['r']]
        for c in n['c']: fix(c)
    for n in u['tree']: fix(n)
    u['refs'] = [(KS_LAW.get(r.split('|')[0]) or 'x:' + r.split('|')[0]) + '|' + r.split('|')[1] for r in u['refs']]
out = {'units': units, 'ext': ext, 'gen': __import__('datetime').date.today().isoformat()}
json.dump(out, open(os.path.join(ROOT, 'docs', 'data', 'mm.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
for s in ['憲法', '行政法', '民事訴訟法', '刑事訴訟法']:
    us = [u for u in units if u['s'] == s]
    print(s, len(us), '單元', '引用條文', sum(len(u['refs']) for u in us), '對到題目', len(set(k for u in us for k in u['qs'])), '缺頁', sum(u['miss'] for u in us))
print('不在地圖內的法規', {k: len(v) for k, v in ext.items()})

# ── 加密版（給手機用）：AES-256-GCM，鑰匙只在 ~/Library/Kaoshi/mm-key.txt 與她的網址 #k= 裡，不進 repo ──
import base64, gzip
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
kp = os.path.expanduser('~/Library/Kaoshi/mm-key.txt')
if os.path.exists(kp):
    k = open(kp).read().strip(); key = base64.urlsafe_b64decode(k + '=' * (-len(k) % 4))
    raw = gzip.compress(json.dumps(out, ensure_ascii=False, separators=(',', ':')).encode(), 9)
    iv = os.urandom(12); ct = AESGCM(key).encrypt(iv, raw, b'kaoshi-mm')
    open(os.path.join(ROOT, 'docs', 'data', 'mm.enc'), 'wb').write(iv + ct)
    print('加密版 mm.enc', len(iv + ct), 'bytes')
