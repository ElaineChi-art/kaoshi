"""審題用：考古題向量（公開資料）。每題「題幹＋選項＋考點」→ 向量，標上它引用的法條。
手機端把題目句子和這些向量比，相似的考古題引用的法條就加分。
執行：build/sem_eval/.venv/bin/python build/sem_q.py"""
import glob, json, re, sys
import numpy as np
from sentence_transformers import SentenceTransformer
D = '/Users/elaine/Projects/kaoshi/docs/data/'
LAWS = {json.load(open(f))['name']: f.split('law_')[1][:-5] for f in glob.glob(D + 'law_*.json')}
ARTS = {lid: set(json.load(open(D + f'law_{lid}.json'))['arts']) for lid in LAWS.values()}
Q = json.load(open(D + 'qs.json'))
docs, idx = [], []
for q in Q.values():
    t = (q['st'] + ' ' + ' '.join(q.get('o', [])) + ' ' + (q.get('note') or {}).get('concept', ''))[:300]
    for ln, a in q.get('law', []):
        lid = LAWS.get(ln)
        if lid and a in ARTS[lid]:
            docs.append(t); idx.append([lid, a])
m = SentenceTransformer('BAAI/bge-small-zh-v1.5')
norm = lambda s: re.sub(r'(?<![自知利異])[甲乙丙丁戊己庚辛壬癸][男女]?', '某人', s)
V = m.encode([norm(d) for d in docs], normalize_embeddings=True, batch_size=64, show_progress_bar=False)
scale = 1 / 254
q8 = np.clip(np.round(V / scale), -127, 127).astype(np.int8)
q8.tofile(D + 'emb_q.bin')
json.dump({'model': 'BAAI/bge-small-zh-v1.5', 'scale': scale, 'dim': int(V.shape[1]), 'idx': idx}, open(D + 'emb_q.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('考古題向量', len(idx), '筆', q8.nbytes // 1024, 'KB')
