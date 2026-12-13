/* 語意比對（手機端執行，不需任何金鑰）：開源中文模型 bge-small-zh-v1.5（量化版約 24MB，第一次下載後存在手機）
   把題目每一句換成向量，跟「法條原文」和「審題庫句子」比相似度。只會找出原文，不生成任何文字。 */
(function (G) {
  'use strict';
  const SUBJ_LAW = { '刑法': ['86abb8ae', 'ddf4e4cc'], '刑事訴訟法': ['fddd83b2', 'caf78672'], '行政法': ['9c5bccb7', '7a0eef4b', 'a47207fd', '826dc7c5', '22b8a5c8', '0cf9220b', '078c67df', '23ba0f40', '39c571c3'],
    '公司法': ['6a573edc', 'f00a9f32'], '保險法': ['2051911f'], '證券交易法': ['8e747ccc'], '民法': ['708175a0'], '民事訴訟法': ['68a0bd26', '7c81c589', 'acd0bb8c'], '憲法': ['51a6e160', '9beeda1d', '06ec1a07'], '票據法': ['2f7e2781'] };
  let ext = null, LV = null, LI = null, loading = null;
  const norm = s => String(s).replace(/(?<![自知利異])[甲乙丙丁戊己庚辛壬癸][男女]?/g, '某人');
  async function init(onProg) {
    if (ext) return; if (loading) return loading;
    loading = (async () => {
      const T = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.0.2');
      T.env.allowLocalModels = false;
      const [p, b, j] = await Promise.all([
        T.pipeline('feature-extraction', 'Xenova/bge-small-zh-v1.5', { dtype: 'q8', progress_callback: x => { if (onProg && x.status === 'progress' && /onnx/.test(x.file || '')) onProg(Math.round(x.progress)); } }),
        fetch('data/emb_law.bin').then(r => r.arrayBuffer()), fetch('data/emb_law.json').then(r => r.json())]);
      ext = p; LV = new Int8Array(b); LI = j;
    })();
    return loading;
  }
  async function embed(texts) { const t = await ext(texts.map(norm), { pooling: 'cls', normalize: true }); return t.tolist(); }
  function dotI8(v, A, row, dim, scale) { let s = 0; const o = row * dim; for (let k = 0; k < dim; k++) s += v[k] * A[o + k]; return s * scale; }
  function laws(v, subjs, k = 3) {
    const ids = new Set((subjs && subjs.length ? subjs : Object.keys(SUBJ_LAW)).flatMap(s => SUBJ_LAW[s] || []));
    const sc = []; const { idx, dim, scale } = LI;
    for (let r = 0; r < idx.length; r++) if (ids.has(idx[r][0])) sc.push([dotI8(v, LV, r, dim, scale), r]);
    sc.sort((a, b) => b[0] - a[0]); return sc.slice(0, k).map(([s, r]) => ({ law: idx[r][0], art: idx[r][1], score: s }));
  }
  let BV = null;
  function bank(v, L, subjs, k = 2, skipQ = -1) {
    if (!L.emb) return [];
    if (!BV) BV = L.emb.map(b => { const s = atob(b); const a = new Int8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = (s.charCodeAt(i) << 24) >> 24; return a; });
    const scale = LI.scale; const sc = [];
    L.it.forEach((it, i) => { if (it.ask || it.q === skipQ) return; if (subjs && subjs.length && !subjs.includes(L.qs[it.q].s)) return; let s = 0; const a = BV[i]; for (let d = 0; d < a.length; d++) s += v[d] * a[d]; sc.push([s * scale, i]); });
    sc.sort((a, b) => b[0] - a[0]); const out = [], seen = new Set();
    for (const [s, i] of sc) { const it = L.it[i]; if (seen.has(it.lab)) continue; seen.add(it.lab); out.push({ it, q: L.qs[it.q], score: s }); if (out.length >= k) break; }
    return out;
  }
  G.SEM = { init, embed, laws, bank, SUBJ_LAW, ready: () => !!ext };
})(window);
