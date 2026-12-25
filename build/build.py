"""一試知識地圖資料：官方法規架構(全國法規資料庫) × 107–115 一試考古題（考選部公開試題） × 題目引用法條。
輸出 site/data/：subjects.json、law_<id>.json（架構樹＋全文＋每條考過的題）、qs.json（題目＋詳解＋關係圖）。"""
import json, re, os, subprocess, hashlib
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
J='/Users/elaine/Projects/labs-automation/judicial'
def loadjs(fn, var):
    out=subprocess.check_output(['node','-e',f'global.window={{}};require("{J}/{fn}");process.stdout.write(JSON.stringify(window.{var}))'])
    return json.loads(out)
Q=loadjs('data.js','QUESTIONS'); QA=loadjs('laws.js','QARTS'); QR=loadjs('laws.js','QREF'); N=loadjs('notes.js','NOTES'); D=loadjs('diagrams.js','DIAG')
# 新增年度（107、108、115）：考選部原卷解析＋自撰詳解（~/Projects/yishi-content/src，私有）
import sys as _sx; _sx.path.insert(0,os.path.expanduser('~/Projects/yishi-content/src/tools'))
from extra import load_extra
_X=load_extra(); Q=Q+_X['Q']; QA={**QA,**_X['QA']}; QR={**QR,**_X['QR']}; N={**N,**_X['N']}
YEARS=sorted({q['year'] for q in Q})
LAWDB={l['LawName']:l for l in json.load(open(os.path.join(ROOT,'build','ChLaw.json'),encoding='utf-8-sig'))['Laws']}
ALIAS={'刑法':'中華民國刑法'}
# 一試科目 → 法規（依考試範圍；國際公法、法學英文無單一法典）
SUBJ=[('憲法',['中華民國憲法','中華民國憲法增修條文','憲法訴訟法']),
 ('行政法',['行政程序法','行政罰法','訴願法','行政訴訟法','國家賠償法','行政執行法','地方制度法','公務員懲戒法','政府資訊公開法']),
 ('民法',['民法']),('民事訴訟法',['民事訴訟法','家事事件法']),('強制執行法',['強制執行法']),
 ('刑法',['中華民國刑法','貪污治罪條例']),('刑事訴訟法',['刑事訴訟法','國民法官法']),
 ('公司法',['公司法','企業併購法']),('保險法',['保險法']),('票據法',['票據法']),('證券交易法',['證券交易法']),
 ('國際私法',['涉外民事法律適用法']),('法律倫理',['律師法','法官法','法院組織法','公證法'])]
def artno(s):
    m=re.search(r'第\s*([\d\-]+)\s*條',s); return m.group(1) if m else None
def tree_of(law):
    root={'t':law['LawName'],'c':[],'a':[]}; stack=[(-1,root)]; arts={}
    for a in law['LawArticles']:
        if a['ArticleType']=='C':
            txt=a['ArticleContent'].strip(); raw=a['ArticleContent']
            lvl=next((i for i,k in enumerate(['編','章','節','款','目']) if re.match(r'^第\s*[一二三四五六七八九十百零]+\s*'+k,txt) or re.match(r'^第\s*[一二三四五六七八九十百零]+\s*[章節]之[一二三四五六七八九十]+',txt) and k in txt[:8]),None)
            if lvl is None: lvl=(len(raw)-len(raw.lstrip()))//3
            node={'t':re.sub(r'\s+',' ',txt),'c':[],'a':[]}
            while stack and stack[-1][0]>=lvl: stack.pop()
            stack[-1][1]['c'].append(node); stack.append((lvl,node))
        else:
            no=artno(a['ArticleNo'])
            if not no: continue
            arts[no]=a['ArticleContent']; stack[-1][1]['a'].append(no)
    return root,arts
qkey=lambda q:f"{q['year']}-{q['section']}-{q['num']}"
# 題目 → 法規條號
hits={}
for q in Q:
    for l,no in QA.get(qkey(q),[]):
        hits.setdefault(ALIAS.get(l,l),{}).setdefault(no,[]).append(qkey(q))
subjects=[];os.makedirs(os.path.join(ROOT,'docs','data'),exist_ok=True)
for sname,laws in SUBJ:
    entry={'s':sname,'laws':[]}
    for ln in laws:
        L=LAWDB.get(ln)
        if not L: print('找不到',ln); continue
        tree,arts=tree_of(L); h=hits.get(ln,{})
        lid=hashlib.sha1(ln.encode()).hexdigest()[:8]
        def cnt(n):
            ks=set(k for a in n['a'] for k in h.get(a,[]))
            for x in n['c']: ks|=cnt(x)
            n['n']=len(ks); n['k']=len(n['a'])+sum(x['k'] for x in n['c']); return ks
        total=len(cnt(tree))
        json.dump({'id':lid,'name':ln,'url':L['LawURL'],'mod':L['LawModifiedDate'],'tree':tree,'arts':arts,'hits':h},open(os.path.join(ROOT,'docs','data',f'law_{lid}.json'),'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
        entry['laws'].append({'id':lid,'name':ln,'n':total,'k':tree['k'],'mod':L['LawModifiedDate']})
    subjects.append(entry)
qs={}
for q in Q:
    k=qkey(q); qs[k]={'y':q['year'],'sec':q['section'],'sub':q['subject'],'no':q['num'],'st':q['stem'],'o':[re.sub(r'^[\ue000-\uf8ff\s]+','',x) for x in q['options']],'a':q['ansIndex'],
        'law':[[ALIAS.get(l,l),no] for l,no in QA.get(k,[])],'ref':QR.get(k,[]),'note':N.get(k),'dg':D.get(k)}
json.dump(qs,open(os.path.join(ROOT,'docs','data','qs.json'),'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
json.dump({'subjects':subjects,'upd':json.load(open(os.path.join(ROOT,'build','ChLaw.json'),encoding='utf-8-sig'))['UpdateDate'],'nq':len(Q),'years':YEARS},open(os.path.join(ROOT,'docs','data','subjects.json'),'w',encoding='utf-8'),ensure_ascii=False)
for e in subjects: print(e['s'],[(l['name'],l['n'],l['k']) for l in e['laws']])

# 逐選項說明
import runpy; runpy.run_path(os.path.join(ROOT,"build","optnotes.py"))

# ── 勘誤＋學霸手寫筆記（~/Projects/yishi-content/hw；我們自己撰寫，依詳解與全國法規資料庫）──
# 勘誤（題目順序／錯位／複數答案，依考選部原卷）直接寫進 qs.json；手寫筆記是付費產品內容 → 用心智圖同一把鑰匙加密：
#   hwq_<組>.enc（該組題目的筆記）、hwa_<法規id>.enc（條文筆記）
import sys as _s, gzip, base64, hashlib as _h
_s.path.insert(0, os.path.expanduser('~/Projects/yishi-content/hw/tools'))
from export import load_hw
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
H = load_hw()
p = os.path.join(ROOT, 'docs', 'data', 'qs.json'); qd = json.load(open(p, encoding='utf-8'))
for k, v in qd.items():
    h = H['q'][k]; v['st'] = h['st']; v['o'] = h['o']; v['a'] = h['a']; v['note'] = h['note']
    if h['aa']: v['aa'] = h['aa']
    else: v.pop('aa', None)
json.dump(qd, open(p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
runpy.run_path(os.path.join(ROOT, "build", "optnotes.py"))
k64 = open(os.path.expanduser('~/Library/Kaoshi/mm-key.txt')).read().strip(); KEY = base64.urlsafe_b64decode(k64 + '=' * (-len(k64) % 4))
def _enc(name, obj):
    iv = os.urandom(12); raw = gzip.compress(json.dumps(obj, ensure_ascii=False, separators=(',', ':')).encode(), 9, mtime=0)
    open(os.path.join(ROOT, 'docs', 'data', name), 'wb').write(iv + AESGCM(KEY).encrypt(iv, raw, b'kaoshi-mm'))
SECID = {'公法組': 'pub', '刑事組': 'cri', '民事組': 'civ', '商事組': 'com'}
for sec, sid in SECID.items():
    _enc(f'hwq_{sid}.enc', {k: h['hw'] for k, h in H['q'].items() if k.split('-')[1] == sec and h['hw']})
byl = {}
for (ln, no), a in H['art'].items(): byl.setdefault(ln, {})[no] = a
hwl = {}
for ln, arts in byl.items():
    lid = _h.sha1(ln.encode()).hexdigest()[:8]
    if os.path.exists(os.path.join(ROOT, 'docs', 'data', f'law_{lid}.json')): _enc(f'hwa_{lid}.enc', arts); hwl[lid] = sorted(arts)
sj = os.path.join(ROOT, 'docs', 'data', 'subjects.json'); S = json.load(open(sj, encoding='utf-8')); S['hwl'] = hwl
json.dump(S, open(sj, 'w', encoding='utf-8'), ensure_ascii=False)
print('手寫筆記：題目', sum(1 for h in H['q'].values() if h['hw']), '條文', sum(len(v) for v in hwl.values()), '部法規', len(hwl))

# 條文主題
runpy.run_path(os.path.join(ROOT, "build", "titles.py"))
