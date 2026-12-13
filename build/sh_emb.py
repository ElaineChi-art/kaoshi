"""把審題庫向量（tools/emb.mjs sh 產生）併進 sh.json 並重新加密成 sh.enc。
順序：python3 build/sh.py → (cd tools && node emb.mjs sh) → python3 build/sh_emb.py"""
import json, os, gzip, base64
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = os.path.join(ROOT, 'docs', 'data')
L = json.load(open(os.path.join(D, 'sh.json'))); E = json.load(open(os.path.join(D, 'sh_emb.json')))
assert len(E) == len(L['it']), f'向量 {len(E)} 筆與題庫 {len(L["it"])} 筆不符：請重跑 node tools/emb.mjs sh'
L['emb'] = E
json.dump(L, open(os.path.join(D, 'sh.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
k = open(os.path.expanduser('~/Library/Kaoshi/mm-key.txt')).read().strip(); key = base64.urlsafe_b64decode(k + '=' * (-len(k) % 4))
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
raw = gzip.compress(json.dumps(L, ensure_ascii=False, separators=(',', ':')).encode(), 9); iv = os.urandom(12)
open(os.path.join(D, 'sh.enc'), 'wb').write(iv + AESGCM(key).encrypt(iv, raw, b'kaoshi-mm'))
print('sh.enc 含向量', len(E), '大小', len(raw) // 1024, 'KB')
