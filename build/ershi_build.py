"""二試爭點地圖（民訴＋家事）資料建置。
輸入（本機、不上傳）：build/ershi/ 下的 nodes.json（ershi_nodes.py 產生）、coverage.json（他書公開目錄 → 爭點對照）、
ann_all.json（歷屆試題審題標記）、qseg2.json（考選部試題切題）、minsu.json（她擬答平台的民訴擬答與速讀）、
~/Projects/mindmap-handouts/civpro/units（她拍的心智圖書轉錄稿，有版權）、build/ChLaw.json（全國法規資料庫）。
輸出：
  docs/data/es_pub.json —— 公開資料：考選部試題原文、條文原文（全國法規資料庫）
  docs/data/es.enc      —— 加密：爭點樹（書目錄）、爭點卡、審題標記、覆蓋率對照（鑰匙 ~/Library/Kaoshi/mm-key.txt）
  build/ershi/es.json   —— 加密前明文（gitignore）
"""
import json, os, re, unicodedata, gzip, base64, collections
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
B = os.path.join(ROOT, 'build', 'ershi')
J = lambda f: json.load(open(os.path.join(B, f), encoding='utf-8'))
NF = lambda s: unicodedata.normalize('NFKC', s or '')
# 溫和正規化：只換 CJK 相容字（避免把 ⑥、Ⅰ 等變成數字）
NG = lambda s: ''.join(unicodedata.normalize('NFKC', c) if '\uf900' <= c <= '\ufaff' or '\u2f00' <= c <= '\u2fdf' else c for c in (s or ''))

NODES = J('nodes.json'); COV = J('coverage.json'); ANN = J('ann_all.json'); QS = J('qseg2.json'); MS = J('minsu.json')
PDFIDX = J('pdf_index.json'); TOCO = J('toc_others.json')
LAWS = {l['LawName']: l for l in json.load(open(os.path.join(ROOT, 'build', 'ChLaw.json'), encoding='utf-8-sig'))['Laws']}
UPD = json.load(open(os.path.join(ROOT, 'build', 'ChLaw.json'), encoding='utf-8-sig'))['UpdateDate']

# ── 條文 ──
ALIAS = {'民訴': '民事訴訟法', '民事訴訟法': '民事訴訟法', '民法': '民法', '家事': '家事事件法', '家事事件法': '家事事件法', '家事法': '家事事件法',
         '強執': '強制執行法', '強制執行法': '強制執行法', '公寓': '公寓大廈管理條例', '公寓大廈管理條例': '公寓大廈管理條例',
         '消保': '消費者保護法', '消保法': '消費者保護法', '費用法': '民事訴訟費用法', '民事訴訟費用法': '民事訴訟費用法',
         '勞動': '勞動事件法', '勞動事件法': '勞動事件法', '商業': '商業事件審理法', '商業事件審理法': '商業事件審理法',
         '非訟': '非訟事件法', '非訟事件法': '非訟事件法', '票據法': '票據法', '土地法': '土地法', '公司法': '公司法', '涉民': '涉外民事法律適用法',
         '涉外民事法律適用法': '涉外民事法律適用法', '仲裁法': '仲裁法', '醫療法': '醫療法', '民訴施行法': '民事訴訟法施行法'}
SHORT = {'民事訴訟法': '民訴', '家事事件法': '家事', '強制執行法': '強執', '公寓大廈管理條例': '公寓條例', '消費者保護法': '消保法',
         '民事訴訟費用法': '費用法', '勞動事件法': '勞動事件法', '商業事件審理法': '商業事件審理法', '非訟事件法': '非訟法', '涉外民事法律適用法': '涉民法'}
ART = {}
for name in LAWS:
    for a in LAWS[name]['LawArticles']:
        if a['ArticleType'] != 'A': continue
        no = re.sub(r'[第條\s]', '', a['ArticleNo']).replace('之', '-')
        ART[(name, no)] = a['ArticleContent'].replace('\r\n', '\n')
USED = {}
def art(law, no):
    law = ALIAS.get(law, law); no = no.replace('之', '-')
    if (law, no) in ART:
        USED[f'{law}|{no}'] = ART[(law, no)]; return f'{law}|{no}'
    return None
LAWRE = '|'.join(sorted(ALIAS, key=len, reverse=True))
def parse_refs(s, default='民事訴訟法'):
    """「民訴§255Ⅰ但②、§446；民法§767」→ 驗證存在的 [law|no]（順序保留、去重）"""
    out, bad = [], []
    for seg in re.split(r'[；;]', s):
        law = default
        for m in re.finditer(r'([\u4e00-\u9fff]{0,12})\s*§\s*(\d+(?:-\d+)?)', seg):
            w = m.group(1)
            if w:
                hit = next((a for a in sorted(ALIAS, key=len, reverse=True) if w.endswith(a)), None)
                if hit: law = ALIAS[hit]
                elif re.search(r'(法|條例|規則|憲法|法組|刑訴|刑法|通則)$', w): law = None
            if not law: continue
            r = art(law, m.group(2))
            if r: out.append(r)
            else: bad.append(f'{law}§{m.group(2)}')
    return list(dict.fromkeys(out)), bad

# ── 爭點節點：書目錄＋附加＋他書缺口＋試題新爭點 ──
nodes = NODES['nodes']; chT = {int(k): v for k, v in NODES['chT'].items()}
for n in nodes:
    n['refs'] = [r.replace('民訴', '民事訴訟法').replace('家事|', '家事事件法|').replace('勞動|', '勞動事件法|').replace('商業|', '商業事件審理法|') for r in n['refs']]
    n['refs'] = [r for r in (art(*r.split('|')) for r in n['refs']) if r]
GAPS = COV['gaps']
for i, g in enumerate(GAPS):
    ch = int(re.match(r'第(\d+)章', g['suggest_chapter']).group(1))
    refs = [r for r in (parse_refs(a)[0] for a in g['arts']) for r in r]
    nodes.append({'id': f'g{i:02d}', 'ch': ch, 'sec': '他書目錄補充爭點', 't': g['name'], 'qs': [], 'p': '', 'src': ['ot'], 'ms': [], 'refs': refs,
                  'st': 'todo', 'books': g['books']})
NEWN = [  # 歷屆試題出現、目錄沒有的爭點（審題時標成 NEW 的）
 ('n01', 15, '假扣押擔保之提供方式（以保證書代之）', '民訴§526、§106、§102'),
 ('n02', 6, '訴訟標的價額之核定與上訴利益（附帶請求不併算、分割共有物§77-11）', '民訴§77-1、§77-2、§77-11、§466'),
 ('n03', 7, '中間確認之訴（§255Ⅰ但⑥）', '民訴§255'),
 ('n04', 6, '訴訟代理人之資格、非律師代理之許可與代理權欠缺', '民訴§68、§48、§49'),
 ('n06', 15, '擔保金之返還與「訴訟終結」之認定', '民訴§104、§106'),
 ('n07', 14, '同時履行抗辯與對待給付判決', '民訴§388'),
 ('n08', 15, '拍賣抵押物裁定（非訟）之效力：無既判力與再聲請', ''),
]
for nid, ch, t, refs in NEWN:
    nodes.append({'id': nid, 'ch': ch, 'sec': '歷屆試題補充爭點', 't': t, 'qs': [], 'p': '', 'src': ['q'], 'ms': [], 'refs': parse_refs(refs)[0], 'st': 'todo'})

# ── 書頁轉錄（她拍的書，有版權；只進 es.enc）：book/md 全文、book/note 模板＋手寫層、book/pub 公開來源補充卡 ──
BK = os.path.join(B, 'book')
HERE = {l.split('\t')[0] for l in open(os.path.join(BK, 'issues.tsv'), encoding='utf-8') if l.strip()}
FAM = [x for c in range(0, 10) if os.path.exists(os.path.join(BK, f'fam_ch{c}.json')) for x in json.load(open(os.path.join(BK, f'fam_ch{c}.json'), encoding='utf-8'))]
FAMSEC = ['家事事件類型與程序法理', '調解程序', '保全與暫時處分', '程序主體', '審理原則', '裁判與效力', '救濟程序', '家事非訟程序', '履行確保與執行']
REL = [('f15', 'j18'), ('f15', 'j13'), ('f19', 'j61'), ('g01', 'j62'), ('f03', 'j25'), ('f01', 'j11'), ('f01', 'j12'), ('f11', 'j43'), ('f11', 'j44'), ('f17', 'j31'), ('f16', 'j17'), ('j15', 'j16'), ('f18', 'j46'), ('f09', 'j41'), ('f08', 'j49'), ('f06', 'j22'), ('f06', 'j24'), ('f05', 'j23')]
_byid = {n['id']: n for n in nodes}
for x in FAM:
    n = _byid.get(x['id'])
    if not n:
        n = {'id': x['id'], 'ch': 16, 'qs': [], 'p': '', 'src': [x['bk']], 'ms': [], 'refs': [], 'st': ''}; nodes.append(n); _byid[x['id']] = n
    n.update(t=x['t'], sec=x['sec'], bk=x['bk'], pp=x['pp'])
for n in nodes:
    if n['ch'] == 16 and n['sec'] in ('他書目錄補充爭點', '歷屆試題補充爭點'): n['sec'] = '審理原則'
    elif n['sec'] in ('他書目錄補充爭點', '歷屆試題補充爭點'): n['sec'] = '補充爭點（書的目錄沒有）'
    elif n['sec'] == '親子與婚姻事件': n['sec'] = '審理原則'
MISS = []
def bk_load():
    for n in nodes:
        i = n['id']; f = lambda d, e: os.path.join(BK, d, i + e)
        if i in HERE: n['id0'] = 1
        if os.path.exists(f('md', '.md')) and os.path.exists(f('note', '.json')):
            md = NG(open(f('md', '.md'), encoding='utf-8').read()); nt = json.load(open(f('note', '.json'), encoding='utf-8'))
            m = re.search(r'^@stars\s+(\d)', md, re.M); n['stars'] = int(m.group(1)) if m else 0
            if 'pp' not in n:
                m = re.search(r'^@p\s+(.+)$', md, re.M); n['pp'] = re.sub(r'\s+', '～', m.group(1).strip()) if m else ''
            n['pp'] = re.sub(r'^(\S+)～\1$', r'\1', n['pp'])
            n['md'] = re.sub(r'^@\w+.*\n?', '', md, flags=re.M); n['nt'] = nt; n.setdefault('bk', 'here' if i in HERE else 'cai')
            for k in ('marks',): nt[k] = [[NG(a), b, c] for a, b, c in nt[k]]
            for g in nt.get('gap') or []:
                if '誤植' in g or '應為' in g or '已放大' in g or '全文核對' in g or '方向不同' in g or '文義' in g: continue
                MISS.append([i, g])
        elif os.path.exists(f('pub', '.json')):
            n['pub'] = json.load(open(f('pub', '.json'), encoding='utf-8'))
        k = n.get('nt') or n.get('pub')
        if k: k['law'] = [[f"{ALIAS.get(r.split('|')[0], r.split('|')[0])}|{r.split('|')[1]}", w] for r, w in k.get('law', []) if art(*r.split('|'))]
        n['rel'] = [b if a == i else a for a, b in REL if i in (a, b)]
NEWMAP = {
 '假扣押擔保之提供方式（保證書代之）': 'n01', '訴訟標的價額之核定（附帶請求不併算）': 'n02', '中間確認之訴（§255Ⅰ但⑥）': 'n03',
 '訴訟代理人之資格與審判長許可（§68）': 'n04', '分割共有物訴訟之訴訟標的價額（§77-11）': 'n02',
 '推定之種類（法律上事實推定、法律上權利推定、事實上推定）與舉證責任': 'g18', '訴訟代理權欠缺與非律師代理之許可（§48、§49、§68）': 'n04',
 '利益衝突時之法定代理（特別代理人§51）': 'x0301', '起訴狀程式與訴訟標的價額核定（§116、§244、§77-2）': 'g00',
 '擔保金之返還與「訴訟終結」之認定（§104Ⅰ③、§106）': 'n06', '訴訟代理權之範圍（§70）': 'g34', '原告主張之一貫性審查（§249Ⅱ②在法律上顯無理由）': 'g09',
 '同時履行抗辯與對待給付判決': 'n07', '違約金酌減之訴訟性質（形成或給付）': 'h11104', '不真正連帶債務之訴之聲明': 'h04204',
 '核定租金之訴（形成之訴）與給付租金之關係': 'g04', '輔助參加人於上訴審之地位與訴訟行為界限（§61）': 'h05101',
 '起訴狀應記載事項與訴之聲明之明確（§244）': 'g00', '拍賣抵押物裁定（非訟）之效力：無既判力與再聲請': 'n08', '仲裁鑑定契約（證據契約）之效力': 'g10',
}
IDS = {n['id'] for n in nodes}
bk_load()
def fix_issue(i):
    if i.startswith('NEW:'):
        k = i[4:]
        if k in NEWMAP: return NEWMAP[k]
        print('  未對應的 NEW 爭點：', k); return None
    return i if i in IDS else None

# ── 心智圖書（她拍的書）章節 → 爭點 ──
MMU = os.path.expanduser('~/Projects/mindmap-handouts/civpro/units')
MMMAP = {
 ('01', '民事程序法上基本要求'): ['x0102'], ('01', '處分權主義'): ['x0101'], ('01', '辯論主義'): ['h01101'],
 ('02', '調解程序'): ['x1502'], ('02', '簡易訴訟程序（§427以下）'): ['x1501'], ('02', '小額訴訟程序（§436-8以下）'): ['x1501', 'm76'],
 ('02', '家事訴訟程序'): ['f01'], ('02', '家事非訟程序'): ['f01'], ('02', '❷ 督促程序：支付命令'): ['h15101'], ('02', '❸ 保全制度'): ['h15201', 'h15202', 'h15204'],
 ('02', '送達'): ['x0601', 'h06103'],
 ('03', '國際審判管轄權'): ['h02110'], ('03', '民事審判權 & 行政審判權'): ['h02101', 'h02102'], ('03', '民事審判權 & 家事審判權'): ['f03'],
 ('03', '管轄權'): ['h02103', 'h02104', 'h02105', 'h02106', 'h02107', 'h02108', 'h02109'], ('03', '迴避'): ['h02201', 'g08'],
 ('04', '當事人能力'): ['x0301', 'h03203', 'h03204', 'h03205'], ('04', '程序能力'): ['x0301'], ('04', '當事人之相關概念與區別'): ['x0301'],
 ('05', '當事人適格'): ['h03201', 'h03202', 'h03206', 'h03207', 'h03208'], ('05', '再整理：當事人適格之判斷基準'): ['h03201'],
 ('05', '訴之利益'): ['x0303', 'h07101', 'h07102'], ('05', '當事人適格與訴之利益'): ['x0303'],
 ('06', '爭點整理'): ['h09101'], ('06', '法理基礎'): ['h09101'], ('06', '應整理之爭點'): ['h09101'], ('06', '闡明義務'): ['h10101', 'h10103'],
 ('06', '爭點整理之結果'): ['h09201'], ('06', '爭點整理步驟'): ['h09101'], ('06', '★爭點整理方法'): ['h09101'],
 ('06', '❶ 待證事實之確認：毋庸證明之事項'): ['h11103', 'h11106'], ('06', '❷ 舉證責任之分配'): ['h11101'], ('06', '❸ 證據調查之開始'): ['m49'],
 ('07', '訴訟標的'): ['h07201', 'h07202'], ('07', '訴之聲明'): ['h07204', 'g00'], ('07', '訴訟參加'): ['h05101', 'h05102', 'h05103'],
 ('07', '既判力'): ['x1301', 'h13101'], ('07', '爭點效'): ['h13305', 'h13306'], ('07', '執行力'): ['h13401'], ('07', '形成力'): ['x1301', 'g04'],
 ('08', '實體法上效力'): ['h08101'], ('08', '訴訟繫屬'): ['h08101'], ('08', '法院恆定'): ['h08101'], ('08', '重複起訴之禁止'): ['h08101'],
 ('08', '訴訟繫屬中訴訟標的或訴訟標的物之移轉'): ['h08201', 'h13201', 'h13202', 'h13203'], ('08', '當事人恆定主義＆訴訟繫屬事實登記制度'): ['h08201', 'h08202'],
 ('09', '2017年修法背景'): ['h08202'], ('09', '訴訟繫屬事實登記制度修法變革項目'): ['h08202'], ('09', '概念釐清'): ['h08202'],
 ('09', '當事人恆定主義'): ['h08201'], ('09', '承當訴訟'): ['h08201'], ('09', '職權通知'): ['h08201', 'h05103'], ('09', '訴訟繫屬事實登記制度'): ['h08202'],
 ('09', '救濟制度'): ['h08202'],
 ('10', '要件（§248）'): ['h07301', 'g11'], ('10', '❶ 單純合併'): ['g46'], ('10', '❷ 預備合併'): ['h07303', 'h07304'], ('10', '❸ 選擇合併'): ['h07302'],
 ('10', '❹ 順位之重疊合併'): ['h07301', 'h07305'], ('10', '❺ 競合合併'): ['h07301'], ('10', '上訴二審之合法要件'): ['x1401'], ('10', '上訴之效力'): ['h14101'],
 ('10', '上訴不可分原則'): ['h14101', 'x1401'],
 ('11', '涉及多數人之訴訟'): ['h04101'], ('11', '普通共同訴訟'): ['h04102'], ('11', '必要共同訴訟'): ['h04101', 'h04103'], ('11', '❶ 回復共有物訴訟'): ['h03207'],
 ('11', '❷ 連帶債務'): ['h04204'], ('11', '❸ 代位訴訟'): ['h03206'], ('11', '❹ 公同共有債權之行使'): ['h03208'],
 ('12', '原則禁止'): ['h07401'], ('12', '被告同意'): ['h07401'], ('12', '有助於紛爭解決'): ['h07402', 'h07403'], ('12', '程序要件'): ['h07401'],
 ('12', '第二審：§446Ⅰ'): ['h07404'], ('12', '兼論：反訴'): ['h07501'],
 ('13', '勞動事件法'): ['x1701'], ('13', '商業事件審理法'): ['x1702'],
 ('14', '*'): ['x1703'],
 ('15', '家事事件事件類型'): ['f01'], ('15', '調解前置主義'): ['f04'], ('15', '職權通知'): ['f08'], ('15', '事證蒐集'): ['f09'], ('15', '統合處理'): ['f11'],
 ('15', '醫學檢驗'): ['f10'], ('15', '判決效力'): ['f14'], ('15', '暫時處分'): ['f16'],
}
MMX = collections.defaultdict(list)  # node → [{u, ut, h, lines}]
for fn in sorted(os.listdir(MMU)):
    u = fn[:2]; L = open(os.path.join(MMU, fn), encoding='utf-8').read().splitlines(); ut = L[0].lstrip('# ').strip()
    heads = [(i, len(re.match(r'#+', l).group()), l.lstrip('#').strip()) for i, l in enumerate(L) if re.match(r'#{2,3} ', l)]
    for k, (i, lv, h) in enumerate(heads):
        ids = MMMAP.get((u, h)) or (MMMAP.get((u, '*')) if lv == 2 else None)
        if not ids: continue
        end = next((j for j, l2, _ in heads[k + 1:] if l2 <= lv), len(L))
        body = [l for l in L[i + 1:end] if l.strip()]
        if not body: continue
        for nid in ids: MMX[nid].append({'u': u, 'ut': ut, 'h': h, 'b': body})
for k in list(MMMAP):
    if k[1] != '*' and not any(x['u'] == k[0] and x['h'] == k[1] for v in MMX.values() for x in v):
        print('  心智圖章節沒有內容或標題對不上：', k)

# ── 她擬答平台（judicial/minsu）→ 卡片（速讀版標籤：爭/據/實/說/採/攝/結/訣） ──
MSD = {str(x['code']): x for x in MS['d']}; MSS = MS['s']
STEP = {'爭': '爭點', '據': '大前提', '實': '實務', '說': '學說', '採': '本文／採', '攝': '涵攝', '結': '結論', '訣': '口訣'}
badrefs = collections.Counter()
for n in nodes:
    cards = []
    for c in n['ms']:
        s = MSS.get(str(c)); d = MSD.get(str(c))
        if not s: continue
        rows = [[STEP.get(k, k), NG(v)] for k, v in s]
        for k, v in s:
            if k == '據':
                r, bad = parse_refs(NG(v))
                for x in r:
                    if x not in n['refs']: n['refs'].append(x)
                for b in bad: badrefs[b] += 1
        cards.append({'code': c, 't': d['title'] if d else '', 'rows': rows})
    n['msc'] = cards
    n['mm'] = MMX.get(n['id'], [])
    if n['st'] != 'todo' and not cards and not n['mm']:
        n['st'] = 'thin'   # 有書目錄（題目＋子問題），但她手上的筆記沒有內容
if badrefs: print('  擬答裡找不到的條號（法規資料庫沒有，未列入）：', dict(badrefs))

# ── 歷屆試題＋審題標記 ──
EXN = {'S': '司法官', 'L': '律師', 'J': '司法官律師'}
qs_pub, qa = [], {}
heat = collections.defaultdict(list)
miss = 0; badlab = collections.Counter()
for q in QS:
    a = ANN.get(q['id'], {})
    meta = PDFIDX.get(q['file'], {})
    url = f"https://wwwq.moex.gov.tw/exam/wHandExamQandA_File.ashx?t=Q&code={meta.get('code')}&c={meta.get('c')}&s={meta.get('s')}&q=1"
    qs_pub.append({'id': q['id'], 'y': q['y'], 'ex': q['ex'], 'no': q['no'], 'paper': meta.get('name', ''), 'stem': q['stem'],
                   'subs': [[s['n'], s['t']] for s in q['subs']], 'url': url})
    if not a or a.get('civ') is False:
        qa[q['id']] = {'civ': False, 'civonly': a.get('civonly', []), 'note': a.get('note', '')}; continue
    def marks(ms, text):
        nonlocal_miss = 0; out = []
        for m in ms or []:
            frag, lab = NF(m[0]), NG(m[1]); nid = m[2] if len(m) > 2 else None
            if frag not in text: nonlocal_miss += 1; continue
            # 旁註裡的條號要存在於法規資料庫（民訴為預設）
            for mm in re.finditer(rf'({LAWRE})?\s*§\s*(\d+(?:-\d+)?)', lab):
                L0 = ALIAS.get(mm.group(1)) if mm.group(1) else None
                if not any(art(L1, mm.group(2)) for L1 in ([L0] if L0 else ['民事訴訟法', '民法', '家事事件法'])): badlab[lab] += 1
            out.append([frag, lab, nid if nid in IDS else (fix_issue(nid) if nid else None)])
        return out, nonlocal_miss
    stem = q['stem']; full = stem + ''.join(s['t'] for s in q['subs'])
    sm, m1 = marks(a.get('stemMarks'), full); miss += m1
    subs = []
    asubs = a.get('subs', [])
    for k, s in enumerate(q['subs'] or [{'n': '', 't': ''}]):
        x = asubs[k] if k < len(asubs) else {}
        iss = [y for y in (fix_issue(i) for i in x.get('issues', [])) if y]
        mk, m2 = marks(x.get('marks'), s['t'] if s['t'] else full); miss += m2
        arch = [[NG(t[0]), NG(t[1])] for t in x.get('arch', []) if len(t) >= 2]
        subs.append({'n': s['n'], 'iss': list(dict.fromkeys(iss)), 'mk': mk, 'arch': arch})
        for i in dict.fromkeys(iss): heat[i].append([q['id'], k])
    qa[q['id']] = {'civ': True, 'sm': sm, 'subs': subs, 'civonly': [NF(c) for c in a.get('civonly', [])], 'note': NF(a.get('note', ''))}
print('  標記片段對不到原文而丟棄：', miss)
if badlab: print('  旁註條號不存在：', dict(badlab))
for n in nodes: n['hq'] = heat.get(n['id'], [])

# ── 覆蓋率對照（他書目錄每一行 → 爭點） ──
GAPI = {g['name']: 'g%02d' % i for i, g in enumerate(GAPS)}
cov_books = [{'b': b['book'], 'pub': b['publisher'], 'au': b.get('author', ''), 'ed': b.get('edition', ''), 'url': b.get('url', ''), 'sj': b['subject'],
              'rows': []} for b in TOCO]
for r in COV['rows']:
    cov_books[r['b']]['rows'].append([r['text'], r['k'], r.get('ids', []), GAPI.get(r.get('gap'), '')])

# 樹：編 → 章 → 節 → 爭點
order = {n['id']: i for i, n in enumerate(nodes)}
famo = {x['id']: i for i, x in enumerate(FAM)}
chs = sorted({n['ch'] for n in nodes})
tree = []
for pno, pt, cl in NODES['parts']:
    P = {'t': f'第{pno}編 {pt}', 'c': []}
    for ch in cl:
        C = {'ch': ch, 't': chT.get(ch, ''), 's': []}
        for n in sorted([n for n in nodes if n['ch'] == ch], key=lambda n: ((FAMSEC.index(n['sec']) if n['sec'] in FAMSEC else 99, famo.get(n['id'], 500)) if n['ch'] == 16 else (n['id'][0] in 'gn', order[n['id']]))):
            if not C['s'] or C['s'][-1]['t'] != n['sec']:
                ex = next((s for s in C['s'] if s['t'] == n['sec']), None)
                if ex: ex['n'].append(n['id']); continue
                C['s'].append({'t': n['sec'], 'n': []})
            C['s'][-1]['n'].append(n['id'])
        P['c'].append(C)
    tree.append(P)

out = {'v': 1, 'tree': tree, 'nodes': {n['id']: {k: n[k] for k in ('t', 'ch', 'sec', 'qs', 'p', 'src', 'ms', 'refs', 'st', 'msc', 'mm', 'hq', 'md', 'nt', 'pub', 'stars', 'pp', 'bk', 'id0', 'rel') if k in n} | ({'books': n['books']} if 'books' in n else {}) for n in nodes},
       'qa': qa, 'cov': cov_books, 'miss': MISS,
       # 判決字號：逐筆到司法院裁判書系統（最高法院精確查詢）查過存在者為 1
       'cv': {k: (1 if v else 0) for k, v in J('case_ok.json').items() if v is not None and not re.match(r'^\d{2}(渝)?[上抗]', k)}}
pub = {'upd': UPD, 'qs': qs_pub, 'law': USED, 'short': SHORT}
json.dump(out, open(os.path.join(B, 'es.json'), 'w', encoding='utf-8'), ensure_ascii=False)
json.dump(pub, open(os.path.join(ROOT, 'docs', 'data', 'es_pub.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
k = open(os.path.expanduser('~/Library/Kaoshi/mm-key.txt')).read().strip()
key = base64.urlsafe_b64decode(k + '=' * (-len(k) % 4))
raw = gzip.compress(json.dumps(out, ensure_ascii=False, separators=(',', ':')).encode(), 9); iv = os.urandom(12)
open(os.path.join(ROOT, 'docs', 'data', 'es.enc'), 'wb').write(iv + AESGCM(key).encrypt(iv, raw, b'kaoshi-mm'))
nq = sum(1 for v in qa.values() if v['civ']); nsub = sum(len(v['subs']) for v in qa.values() if v['civ'])
hit = sum(1 for n in nodes if n['hq'])
print(f'爭點 {len(nodes)}（考過 {hit}）・題目 {len(qs_pub)}（民訴/家事 {nq} 題 {nsub} 小題）・條文 {len(USED)} 條')
h0 = [n for n in nodes if n.get('id0')]
print(f"書：《爭點HERE》{sum(1 for n in h0 if n.get('md'))}/{len(h0)}・家事書卡 {sum(1 for n in nodes if n.get('md') and not n.get('id0'))}・補充卡 {sum(1 for n in nodes if n.get('pub'))}・還沒有內容 {sum(1 for n in nodes if not n.get('md') and not n.get('pub'))}")
