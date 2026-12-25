"""每題加上科目 k：依考選部一試各卷固定題號區段（107–115 年各卷一致，已逐年核對邊界題）。
公法組 1–20 憲法、21–55 行政法、56–65 國際公法、66–75 國際私法；民事組 1–50 民法、51–80 民事訴訟法；
商事組 1–15 公司法、16–25 保險法、26–35 票據法、36–45 證券交易法、46–55 強制執行法、56–70 法學英文；刑事組沿用原 sub。"""
import json,os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
B={'公法組':[(20,'憲法'),(55,'行政法'),(65,'國際公法'),(75,'國際私法')],
   '民事組':[(50,'民法'),(80,'民事訴訟法')],
   '商事組':[(15,'公司法'),(25,'保險法'),(35,'票據法'),(45,'證券交易法'),(55,'強制執行法'),(70,'法學英文')]}
p=os.path.join(ROOT,'docs','data','qs.json');Q=json.load(open(p,encoding='utf-8'))
from collections import Counter;C=Counter()
for k,q in Q.items():
    if q['sec'] in B: q['k']=next(s for n,s in B[q['sec']] if q['no']<=n)
    else: q['k']=q['sub']
    C[q['k']]+=1
json.dump(Q,open(p,'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
print(dict(C))
