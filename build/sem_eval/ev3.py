"""審題：句子→法條 的準確度評估（不上線，只在本機）。比較幾種做法的前 5 名命中率。"""
import json, re, glob, sys, collections
import numpy as np
from sentence_transformers import SentenceTransformer
D = '/Users/elaine/Projects/kaoshi/docs/data/'
L = json.load(open(D + 'sh.json')); it = L['it']
LAWS = {json.load(open(f))['name']: f.split('law_')[1][:-5] for f in glob.glob(D + 'law_*.json')}
SUBJ = {'刑法': '中華民國刑法', '刑事訴訟法': '刑事訴訟法', '公司法': '公司法', '保險法': '保險法', '證券交易法': '證券交易法'}
Q = json.load(open(D + 'qs.json'))
m = SentenceTransformer('BAAI/bge-small-zh-v1.5')
norm = lambda s: re.sub(r'[甲乙丙丁戊己庚辛壬癸][男女]?', '某人', s)
enc = lambda xs: m.encode(xs, normalize_embeddings=True, batch_size=64, show_progress_bar=False)
def bigr(s): s = re.sub(r'\W', '', s); return [s[i:i+2] for i in range(len(s) - 1)]
from rank_bm25 import BM25Okapi
res = collections.defaultdict(lambda: [0, 0]); tot = 0
for subj, lname in SUBJ.items():
    lid = LAWS[lname]; A = json.load(open(D + f'law_{lid}.json'))['arts']; keys = list(A)
    X = enc([A[k][:400] for k in keys])
    bm = BM25Okapi([bigr(A[k]) for k in keys])
    # 考古題：每條法條收集引用它的題目（題幹＋選項＋考點）
    qd = collections.defaultdict(list)
    for q in Q.values():
        for ln, a in q.get('law', []):
            if ln == lname and a in A:
                qd[a].append(q['st'] + ' ' + ' '.join(q.get('o', [])) + ' ' + (q.get('note') or {}).get('concept', ''))
    qk = [(a, t) for a, ts in qd.items() for t in ts]
    QX = enc([t[:300] for _, t in qk]) if qk else np.zeros((0, X.shape[1]))
    items = [x for x in it if L['qs'][x['q']]['s'] == subj and not x.get('ask')]
    gold = []
    for x in items:
        g = set(re.findall(r'§\s*(\d+(?:-\d+)?)', x['z'] + ' ' + x.get('lab', ''))) & set(keys)
        gold.append(g)
    V = enc([norm(x['s']) for x in items])
    SX = V  # 審題庫本身（留一題交叉驗證）
    for i, x in enumerate(items):
        g = gold[i]
        if not g: continue
        tot += 1; v = V[i]
        s_law = X @ v
        s_bm = np.array(bm.get_scores(bigr(norm(x['s'])))); s_bm = s_bm / (s_bm.max() + 1e-9)
        s_q = np.zeros(len(keys)); idx = {k: j for j, k in enumerate(keys)}
        if len(qk):
            sq = QX @ v
            for (a, _), sc in zip(qk, sq): s_q[idx[a]] = max(s_q[idx[a]], sc)
        # 審題庫鄰居（排除同一題）
        s_nb = np.zeros(len(keys))
        sims = SX @ v
        for j in np.argsort(-sims)[:30]:
            if items[j]['q'] == x['q'] or not gold[j]: continue
            for a in gold[j]: s_nb[idx[a]] += max(0, sims[j] - 0.5)
        if s_nb.max() > 0: s_nb = s_nb / s_nb.max()
        def top(sc, n=5): return {keys[j] for j in np.argsort(-sc)[:n]}
        variants = {
            '法條文字（現在）': s_law,
            '＋BM25': s_law + 0.15 * s_bm,
            '＋考古題': s_law + 0.8 * s_q,
            '＋考古題＋BM25': s_law + 0.8 * s_q + 0.15 * s_bm,
            '＋審題庫鄰居': s_law + 0.3 * s_nb,
            '全部': s_law + 0.8 * s_q + 0.15 * s_bm + 0.3 * s_nb,
        }
        for k, sc in variants.items():
            res[k][0] += bool(g & top(sc)); res[k][1] += bool(g & top(sc, 10))
print('句子數', tot)
for k, (a, b) in res.items(): print(f'{k:12s} 前5 {a/tot*100:5.1f}%  前10 {b/tot*100:5.1f}%')
