/* 審題引擎：把一題申論題切句，每句跟她的審題庫（手工拆好的「句子→爭點」）比對。
   不生成任何法律意見：畫面上每一條爭點都是題庫裡某一題的原文整理，附出處。
   瀏覽器與 node 共用（node 用來做離線評估）。 */
(function (G) {
  'use strict';
  const CJK = /[一-鿿]/;
  const STOP = new Set('之的於及與或為而其者以並且在對係因由將被於此該等所有無不得應已經向'.split(''));
  // 句子正規化：當事人代號（甲乙丙、A公司）換成同一個符號，避免「甲」「乙」左右相似度
  const norm = s => String(s || '').replace(/(?<![自知利異])[甲乙丙丁戊己庚辛壬癸][男女]?/g, '人').replace(/[A-Z](?:公司|銀行|市|縣)?/g, '人').replace(/\d+/g, '#');
  function grams(s) {
    const t = norm(s), out = new Map();
    for (let i = 0; i < t.length - 1; i++) {
      const a = t[i], b = t[i + 1];
      if (!CJK.test(a) || !CJK.test(b)) continue;
      if (STOP.has(a) && STOP.has(b)) continue;
      const g = a + b; out.set(g, (out.get(g) || 0) + 1);
    }
    return out;
  }
  function Engine(lib) {
    this.lib = lib; const df = new Map(); const N = lib.it.length;
    const docs = lib.it.map(it => { const g = grams(it.s + ' ' + it.trig.join(' ') + ' ' + it.trig.join(' ')); g.forEach((v, k) => df.set(k, (df.get(k) || 0) + 1)); return g; });
    this.idf = k => Math.log((N + 1) / ((df.get(k) || 0) + 1)) + 1;
    this.vec = g => { const v = new Map(); let n = 0; g.forEach((c, k) => { const w = (1 + Math.log(c)) * this.idf(k); v.set(k, w); n += w * w; }); return { v, n: Math.sqrt(n) || 1 }; };
    this.dv = docs.map(g => this.vec(g));
    // 概念詞典：爭點標籤裡的法律名詞（緊急避難、羈押、複保險…），題目若直接寫出來＝高信心
    const C = new Map();
    lib.it.forEach((it, i) => it.lab.split(/[／/·・、＝=＋+\s]|§\S*/).forEach(w => { w = w.replace(/[（(].*$/, '').trim(); if (w.length >= 3 && w.length <= 10 && /^[一-鿿]+$/.test(w)) { if (!C.has(w)) C.set(w, []); C.get(w).push(i); } }));
    this.concepts = C;
  }
  Engine.prototype.split = function (text) {
    const t = String(text || '').replace(/\r/g, '').replace(/[ \t]+/g, ' ').trim();
    const parts = t.split(/(?<=[。；？！?!])|\n+/).map(x => x.trim()).filter(Boolean);
    const out = [];
    for (const p of parts) {
      if (p.length > 90) {   // 太長的句子在逗號處再切，讓每段都能對到一個爭點
        let buf = '';
        for (const seg of p.split(/(?<=[，,])/)) { if ((buf + seg).length > 70 && buf.length > 20) { out.push(buf); buf = seg; } else buf += seg; }
        if (buf) out.push(buf);
      } else out.push(p);
    }
    return out;
  };
  Engine.prototype.isAsk = s => /(試問|請問|試附理由|試說明|試論|試分析|試評|請分析|請說明|請附理由)/.test(s) || /[？?]\s*[（(]?\s*\d*\s*分?\s*[）)]?\s*$/.test(s);
  Engine.prototype.match = function (s, opt = {}) {
    const subj = opt.subj, excludeQ = opt.excludeQ, k = opt.k || 3;
    const q = this.vec(grams(s)); const sc = [];
    this.lib.it.forEach((it, i) => {
      if (excludeQ != null && it.q === excludeQ) return;
      if (subj && subj.length && !subj.includes(this.lib.qs[it.q].s)) return;
      if (it.ask) return;
      const d = this.dv[i]; let dot = 0;
      (q.v.size < d.v.size ? q.v : d.v).forEach((w, g) => { const o = (q.v.size < d.v.size ? d.v : q.v).get(g); if (o) dot += w * o; });
      let score = dot / (q.n * d.n);
      const hits = [];
      for (const t of it.trig) if (t.length >= 2 && s.includes(t)) { score += .25; hits.push(t); }
      if (score > .12) sc.push({ i, score, hits });
    });
    // 法律名詞直接出現
    this.concepts.forEach((ids, w) => { if (s.includes(w)) ids.forEach(i => { const it = this.lib.it[i]; if (excludeQ != null && it.q === excludeQ) return; if (subj && subj.length && !subj.includes(this.lib.qs[it.q].s)) return; const f = sc.find(x => x.i === i); if (f) { f.score += .35; f.hits.push(w); } else sc.push({ i, score: .45, hits: [w] }); }); });
    sc.sort((a, b) => b.score - a.score);
    const seen = new Set(), out = [];
    for (const x of sc) { const it = this.lib.it[x.i]; const key = it.lab || it.z.slice(0, 12); if (seen.has(key)) continue; seen.add(key); out.push({ ...x, it, q: this.lib.qs[it.q], conf: x.score >= .5 ? 2 : x.score >= .3 ? 1 : 0 }); if (out.length >= k) break; }
    return out.filter(x => x.score >= .22);
  };
  // 當事人、時間、金額（純規則，不猜）
  Engine.prototype.facts = function (s) {
    const P = [...new Set((s.match(/(?<![自知利異])[甲乙丙丁戊己庚辛壬癸](?![方說案])|[A-Z](?:公司|銀行)?(?![a-z])/g) || []))];
    const T = s.match(/(?:民國)?\d{2,4}年(?:\d{1,2}月)?(?:\d{1,2}日)?|\d{1,2}月\d{1,2}日|(?:翌|當|同|隔)日|(?:\d+|[一二三四五六七八九十]+)(?:日|天|個月|年)(?:後|內|前)/g) || [];
    const M = s.match(/(?:新臺幣|新台幣)?\s*\d[\d,]*(?:\.\d+)?\s*(?:萬|億|千)?\s*元|\d+(?:\.\d+)?\s*%|百分之[一二三四五六七八九十\d]+/g) || [];
    return { P, T: [...new Set(T)], M: [...new Set(M)] };
  };
  G.ShentiEngine = Engine;
  if (typeof module !== 'undefined') module.exports = Engine;
})(typeof window !== 'undefined' ? window : globalThis);
