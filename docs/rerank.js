/* 審題「可能相關條文」重排序器（booklab/mlai 實驗產物，尚未併入產品）
 * 書：《一行指令學 Python：用機器學習掌握人工智慧》第11章交叉驗證、第12章網格搜尋、第6章羅吉斯迴歸、第17/19章文字處理(TF-IDF)
 * 做法：在 sem.js 既有四個分數之外，多算兩個「字元 1–2 gram TF-IDF」相似度：
 *   s_tl = 句子 vs 條文原文；s_tq = 句子 vs 引用該條的考古題（取最大）
 * 再用羅吉斯迴歸學到的權重加總（rerank_model.json）。TF-IDF 與 sklearn TfidfVectorizer(analyzer='char', ngram_range=(1,2), sublinear_tf=True) 相同。
 * 不需要新資料檔：條文(law_*.json)與考古題(qs.json)產品本來就會載入。 */
(function (G) {
  'use strict';
  const grams = s => { const t = Array.from(String(s).toLowerCase().replace(/\s\s+/g, ' ')); const o = t.slice(); for (let i = 0; i < t.length - 1; i++) o.push(t[i] + t[i + 1]); return o; };
  function build(docs) { // docs: string[] → {idf: Map, vec(text)}
    const df = new Map();
    for (const d of docs) new Set(grams(d)).forEach(g => df.set(g, (df.get(g) || 0) + 1));
    const n = docs.length, idf = new Map();
    df.forEach((c, g) => idf.set(g, Math.log((1 + n) / (1 + c)) + 1));
    const vec = text => { const c = new Map(); for (const g of grams(text)) if (idf.has(g)) c.set(g, (c.get(g) || 0) + 1);
      let ss = 0; const v = new Map(); c.forEach((k, g) => { const w = (1 + Math.log(k)) * idf.get(g); v.set(g, w); ss += w * w; });
      const z = Math.sqrt(ss) || 1; v.forEach((w, g) => v.set(g, w / z)); return v; };
    return { idf, vec };
  }
  const dot = (a, b) => { if (a.size > b.size) [a, b] = [b, a]; let s = 0; a.forEach((w, g) => { const u = b.get(g); if (u) s += w * u; }); return s; };
  // arts: {條號: 條文}；qTexts: [[條號, 考古題文字(已做甲乙→某人)]]
  function index(arts, qTexts) {
    const keys = Object.keys(arts);
    const T = build([...keys.map(k => arts[k]), ...qTexts.map(x => x[1])]);
    const AV = new Map(keys.map(k => [k, T.vec(arts[k])]));
    const QV = qTexts.map(([a, t]) => [a, T.vec(t)]);
    return { vec: T.vec, feats(text) { const v = T.vec(text), tl = new Map(), tq = new Map();
      AV.forEach((av, k) => tl.set(k, dot(v, av)));
      for (const [a, qv] of QV) tq.set(a, Math.max(tq.get(a) || 0, dot(v, qv)));
      return { tl, tq }; } };
  }
  // base: {s_law, s_q, s_bm, s_nb}（sem.js 既有、已正規化的四個分數）＋ tl/tq → 總分
  const score = (W, f) => W.weights.reduce((s, w, i) => s + w * (f[W.features[i]] || 0), 0);
  const API = { grams, build, index, score };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else G.RERANK = API;
})(typeof window !== 'undefined' ? window : globalThis);
