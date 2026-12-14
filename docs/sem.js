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
  // ── 綜合排序（本機評估：刑法、刑訴、公司法、保險法、證交法 872 句，前 5 名含正確條文 35.6% → 56.7%）──
  //    條文原文語意 ＋ 0.5×相似考古題引用的條文 ＋ 0.3×關鍵字（二字詞 BM25）＋ 0.3×審題庫相似句標的條文
  let QV = null, QI = null;
  async function loadQ() { if (QV) return; const [b, j] = await Promise.all([fetch('data/emb_q.bin').then(r => r.arrayBuffer()), fetch('data/emb_q.json').then(r => r.json())]); QV = new Int8Array(b); QI = j; }
  const bigr = s => { const t = String(s).replace(/[^\p{L}\p{N}]/gu, ''); const o = []; for (let i = 0; i < t.length - 1; i++) o.push(t.slice(i, i + 2)); return o; };
  const BM = new Map();
  function bmIndex(ids, lawsData) {
    const key = ids.join(','); if (BM.has(key)) return BM.get(key);
    const docs = [], df = new Map();
    for (const L of lawsData) for (const [art, txt] of Object.entries(L.arts)) {
      const g = new Map(); for (const w of bigr(txt)) g.set(w, (g.get(w) || 0) + 1);
      g.forEach((_, w) => df.set(w, (df.get(w) || 0) + 1)); docs.push({ law: L.id, art, g, n: bigr(txt).length });
    }
    const N = docs.length, avg = docs.reduce((a, d) => a + d.n, 0) / (N || 1);
    const out = { docs, idf: w => Math.log(1 + (N - (df.get(w) || 0) + 0.5) / ((df.get(w) || 0) + 0.5)), avg };
    BM.set(key, out); return out;
  }
  // ── 重排序（《用機器學習掌握人工智慧》交叉驗證＋羅吉斯迴歸＋TF-IDF；以題分組 5 折樣本外：前 5 名 56.4% → 63.4%）──
  const RW = { features: ['s_law', 's_q', 's_bm', 's_nb', 's_tq_char', 's_tl_char'], weights: [-1.587612, 0.74483, 1.541818, 5.673886, 18.593384, 18.931864] };
  let QS = null; const RX = new Map();
  async function loadQS() { if (!QS) QS = await fetch('data/qs.json').then(r => r.json()); }
  function rIndex(L) {
    if (!RX.has(L.id)) { const qt = [];
      for (const q of Object.values(QS)) for (const [ln, a] of (q.law || [])) if (ln === L.name && L.arts[a] !== undefined)
        qt.push([a, norm(q.st + ' ' + (q.o || []).join(' ') + ' ' + ((q.note || {}).concept || ''))]);
      RX.set(L.id, G.RERANK.index(L.arts, qt)); }
    return RX.get(L.id);
  }
  async function rank(v, text, subjs, opt) {
    await loadQ();
    const ss = subjs && subjs.length ? subjs : Object.keys(SUBJ_LAW);
    const ids = [...new Set(ss.flatMap(s => SUBJ_LAW[s] || []))];
    const lawsData = await Promise.all(ids.map(async id => { const lw = await opt.law(id); return { id, name: lw.name, arts: lw.arts }; }));
    const sc = new Map(), K = (l, a) => l + '|' + a;
    const { idx, dim, scale } = LI;
    for (let r = 0; r < idx.length; r++) if (ids.includes(idx[r][0])) sc.set(K(idx[r][0], idx[r][1]), { law: idx[r][0], art: idx[r][1], s: dotI8(v, LV, r, dim, scale), q: 0, b: 0, nb: 0 });
    for (let r = 0; r < QI.idx.length; r++) { const x = sc.get(K(QI.idx[r][0], QI.idx[r][1])); if (x) x.q = Math.max(x.q, dotI8(v, QV, r, QI.dim, QI.scale)); }
    const bi = bmIndex(ids, lawsData), qg = bigr(norm(text)); let bmax = 0;
    for (const d of bi.docs) { let s = 0; for (const w of qg) { const f = d.g.get(w); if (f) s += bi.idf(w) * f * 2.5 / (f + 1.5 * (0.25 + 0.75 * d.n / bi.avg)); } const x = sc.get(K(d.law, d.art)); if (x) { x.b = s; bmax = Math.max(bmax, s); } }
    const L = opt.lib;
    if (L && L.emb) {
      if (!BV) BV = L.emb.map(b => { const s = atob(b); const a = new Int8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = (s.charCodeAt(i) << 24) >> 24; return a; });
      const nb = [];
      L.it.forEach((it, i) => { if (it.ask || it.q === opt.skipQ) return; let s = 0; const a = BV[i]; for (let d = 0; d < a.length; d++) s += v[d] * a[d]; nb.push([s * LI.scale, i]); });
      nb.sort((a, b) => b[0] - a[0]);
      for (const [s, i] of nb.slice(0, 30)) {
        const it = L.it[i], lid = (SUBJ_LAW[L.qs[it.q].s] || [])[0]; if (!lid || s <= 0.5) continue;
        for (const m of (it.z + ' ' + (it.lab || '')).matchAll(/§\s*(\d+(?:-\d+)?)/g)) { const x = sc.get(K(lid, m[1])); if (x) x.nb += s - 0.5; }
      }
    }
    let nmax = 0; sc.forEach(x => { nmax = Math.max(nmax, x.nb); });
    let F = null;
    if (G.RERANK) { try { await loadQS(); F = new Map(lawsData.map(L => [L.id, rIndex(L).feats(norm(text))])); } catch (e) { F = null; } }
    const tot = x => { const bm = bmax ? x.b / bmax : 0, nb = nmax ? x.nb / nmax : 0;
      if (!F) return x.s + 0.5 * x.q + 0.3 * bm + 0.3 * nb;
      const f = F.get(x.law); return G.RERANK.score(RW, { s_law: x.s, s_q: x.q, s_bm: bm, s_nb: nb, s_tl_char: f.tl.get(x.art) || 0, s_tq_char: f.tq.get(x.art) || 0 }); };
    const all = [...sc.values()].map(x => ({ law: x.law, art: x.art, score: x.s, total: tot(x), why: [x.q > 0.6 ? '考古題' : '', bmax && x.b / bmax > 0.5 ? '關鍵字' : '', nmax && x.nb / nmax > 0.3 ? '審題庫' : ''].filter(Boolean) }));
    all.sort((a, b) => b.total - a.total); return all.slice(0, opt.k || 5);
  }
  G.SEM = { init, embed, laws, bank, rank, SUBJ_LAW, ready: () => !!ext };
})(window);
