/* 二試爭點地圖（民訴＋家事）＋審題手寫筆記／考點
   - 公開：data/es_pub.json（考選部試題原文、全國法規資料庫條文原文）
   - 加密：data/es.enc（爭點樹＝書目錄、爭點卡、審題標記、覆蓋率對照；鑰匙同心智圖）
   掛在 index.html 主程式之後；用主程式的 VIEWS／AFTER／frame／go／LS／hwMark／spans／glue／hl／toastArt／decMM。 */
'use strict';
(function () {
const CN = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳';
const cn = i => CN[i] || `(${i + 1})`;
const css = `
.esp{margin:0 16px 10px;padding:10px 12px;border-radius:12px;background:var(--card);box-shadow:0 0 0 .5px var(--sep) inset;font-size:14px;line-height:1.7}
.esrow{display:flex;align-items:center;gap:8px;width:100%;text-align:left;padding:10px 14px 10px 36px;border-top:.5px solid var(--sep);background:none;border-left:0;border-right:0;border-bottom:0;color:inherit;font:inherit;cursor:pointer}
.esrow .t{flex:1;min-width:0;font-size:15px;line-height:1.4}.esrow .t small{display:block;font-size:12px;color:var(--lab2);margin-top:2px}
.esrow .heat{width:42px}.esm{flex:none;font-size:11px;font-weight:800;border-radius:6px;padding:1px 5px}
.esm.m1{background:color-mix(in srgb,var(--ok) 16%,transparent);color:var(--ok)}.esm.m2{background:color-mix(in srgb,var(--bad) 14%,transparent);color:var(--bad)}
.estodo{color:var(--warn);font-weight:700}
.esh2{margin:18px 16px 6px;font-size:13px;font-weight:800;color:var(--lab2);letter-spacing:.5px}
.esst{margin:0 16px 10px;border-radius:12px;background:var(--card);box-shadow:0 0 0 .5px var(--sep) inset;overflow:hidden}
.esst>.s{display:flex;gap:10px;padding:10px 12px;border-top:.5px solid var(--sep);font-size:15px;line-height:1.75}.esst>.s:first-child{border-top:0}
.esst>.s>b{flex:none;width:76px;font:700 13px/1.9 -apple-system,"PingFang TC",sans-serif;color:var(--pen)}
.esst>.s>div{flex:1;min-width:0;white-space:pre-wrap}
.esst .src2{padding:6px 12px;font-size:12px;color:var(--lab2);background:var(--fill)}
.esirac{margin:0 16px 12px;font-size:12.5px;color:var(--lab2);line-height:1.6}
.eslaw{display:inline-block;margin:2px 4px 2px 0;font-size:12.5px;font-weight:700;padding:2px 9px;border-radius:999px;background:var(--fill);color:var(--acc);border:0;cursor:pointer}
.eslt{margin:6px 0;padding:8px 10px;border-radius:9px;background:var(--fill);font-size:14px;line-height:1.7;white-space:pre-wrap}
.mml{font-size:14.5px;line-height:1.7;padding:1px 0}.mml .nt{font:600 11px/1 -apple-system,sans-serif;color:#b03060;border:1px solid #b03060;border-radius:5px;padding:1px 4px;margin-right:4px;vertical-align:1px}
.cv{border-bottom:1.5px dotted currentColor}.cv.ok::after{content:" ✓已核對";font-size:11px;color:var(--ok);font-weight:700}.cv.no::after{content:" ⚠司法院查無";font-size:11px;color:var(--warn);font-weight:700}
.esq .stem{font-size:16.5px;line-height:2.05;padding:12px 16px}
.essub{padding:10px 16px 12px;border-top:.5px solid var(--sep)}
.essub .tx{font-size:16.5px;line-height:2.05}
.kph.kps{margin:2px 0 6px;width:100%;font-size:15.5px}
.kpi{display:inline;text-align:left;background:none;border:0;padding:0;color:inherit;font:inherit;cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px}
.esarch{margin-top:6px}.esarch summary{font-size:13.5px;font-weight:700;color:var(--acc);cursor:pointer}
.esarch .r{display:flex;gap:8px;margin-top:6px;font-size:14.5px;line-height:1.65}.esarch .r>b{flex:none;width:58px;color:var(--pen);font:400 14px/1.65 var(--hand)}
.yrh{margin:16px 16px 6px;font-weight:800;font-size:15px}
.sn .st.hasHw{line-height:2.2}
.sn .st .el.hwk,.sn .st .el.hwu{text-decoration:none}.sn .st .el.hwk::after,.sn .st .el.hwu::after{content:none}
.sn.flash{animation:esfl 1.6s}@keyframes esfl{0%,40%{background:color-mix(in srgb,var(--pen) 14%,transparent)}100%{background:none}}
.kpq{font:400 15px/1.5 var(--hand);color:var(--pen);margin:0 0 4px}
.covt{width:100%;border-collapse:collapse;font-size:13px}.covt td{border-top:.5px solid var(--sep);padding:5px 4px;vertical-align:top}.covt td:last-child{width:46%}
.covt .g{color:var(--warn);font-weight:700}.covt .s{color:var(--lab3)}
`;
document.head.insertAdjacentHTML('beforeend', `<style>${css}</style>`);

/* ── 資料 ── */
let ES, ESP, QI;
async function esPub() { if (!ESP) { ESP = await getJSON('data/es_pub.json'); QI = Object.fromEntries(ESP.qs.map(q => [q.id, q])) } return ESP }
async function esData() { if (!ES) { try { ES = await decMM('es.enc') } catch (e) { ES = false } } return ES }
const mk = () => LS.get('esM', {});
const qcount = n => new Set((n.hq || []).map(x => x[0])).size;
const qyears = n => [...new Set((n.hq || []).map(x => QI[x[0]]).filter(Boolean).sort((a, b) => a.y - b.y).map(q => q.y))];
const EXN = { '司法官': '司法官', '律師': '律師' };
const qlabel = q => `${q.y} 年${q.ex}・第 ${q.no} 題`;
const LOCK = `<div class="empty" style="padding-top:40px">爭點卡與審題標記取自你的書與擬答平台（有版權），是加密的。<br>輸入解鎖碼一次就會解鎖。<br><button data-unlock style="margin-top:14px;background:#2f6bff;color:#fff;border-radius:12px;padding:11px 20px;font-weight:700;border:0;font-size:15px">輸入解鎖碼</button></div>`;

/* 判決字號：已到司法院裁判書系統逐筆查過的才打勾 */
const CVR = [/(\d{2,3})\s*年度?\s*[台臺]\s*(上大|抗大|聲大|簡上|簡抗|上|抗|聲|再)\s*字\s*第\s*(\d+)\s*號/g, /(?<!\d)(\d{2,3})\s*[台臺](上大|抗大|聲大|簡上|簡抗|上|抗|聲|再)\s*(\d+)/g];
function cite(t) { let h = esc(t); const cv = (ES && ES.cv) || {};
  for (const R of CVR) h = h.replace(R, (m, y, w, n) => { const k = `${+y}台${w}${+n}`; return k in cv ? `<span class="cv ${cv[k] ? 'ok' : 'no'}">${m}</span>` : m });
  return h }

/* ── 分頁：「二試」 ── */
const tb = $('.tabbar .in');
if (tb && !$('[data-tab="es"]', tb)) {
  const b = document.createElement('button'); b.dataset.tab = 'es';
  b.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 3h10l4 4v14H5zm9 1.5V8h3.5zM8 11h8v1.6H8zm0 3h8v1.6H8zm0 3h5v1.6H8z"/><circle cx="18" cy="18" r="4" fill="var(--pen)"/></svg>二試';
  tb.insertBefore(b, $('[data-tab="wrong"]', tb)); b.onclick = () => setTab('es');
}

/* ── 二試首頁：編 → 章 → 爭點 ── */
VIEWS.es = async () => {
  const [P, D] = await Promise.all([esPub(), esData()]);
  if (!D) return frame('二試爭點地圖', `<div class="sub">民事訴訟法＋家事事件法・${P.qs.length} 題歷屆試題</div>` + LOCK, { big: true });
  const N = D.nodes, M = mk(), f = LS.get('esF', 'all');
  const all = Object.keys(N), hit = all.filter(id => qcount(N[id]));
  const ok = id => { const n = N[id], c = qcount(n); return f === 'all' || (f === 'hot' && c >= 3) || (f === 'once' && c >= 1) || (f === 'never' && !c) || (f === 'todo' && n.st) || (f === 'weak' && M[id] === 2) || (f === 'unk' && !M[id]) };
  const max = Math.max(...all.map(id => qcount(N[id])));
  const row = id => { const n = N[id], c = qcount(n), ys = qyears(n);
    return `<button class="esrow" data-esn="${id}"><span class="t">${esc(n.t)}<small>${c ? `考過 ${c} 次（${ys.join('、')}）` : '歷屆沒考過'}${n.st === 'todo' ? '・<span class="estodo">待補（手上資料沒有）</span>' : n.st === 'thin' ? '・<span class="estodo">只有目錄、筆記待補</span>' : ''}</small></span>${M[id] ? `<span class="esm m${M[id]}">${M[id] === 1 ? '熟' : '不熟'}</span>` : ''}<span class="heat"><i style="width:${c ? Math.max(8, c / max * 100) : 0}%"></i></span></button>` };
  let tree = '';
  for (const p of D.tree) {
    let ph = '';
    for (const c of p.c) {
      const ids = c.s.flatMap(s => s.n).filter(ok); if (!ids.length) continue;
      const cq = new Set(ids.flatMap(id => (N[id].hq || []).map(x => x[0]))).size;
      const body = c.s.map(s => { const r = s.n.filter(ok); return r.length ? `<div class="esh2" style="margin:10px 14px 2px 36px">${esc(s.t)}</div>` + r.map(row).join('') : '' }).join('');
      ph += `<div class="tn"><div class="th"><span class="tw">▶</span><button class="tt" data-open="esch${c.ch}">第 ${c.ch} 章 ${esc(c.t)}<small>${ids.length} 個爭點・${cq} 題考過</small></button></div><div class="tc">${body}</div></div>`;
    }
    if (ph) tree += `<div class="esh2">${esc(p.t)}</div><div class="card">${ph}</div>`;
  }
  const FL = [['all', '全部'], ['hot', '考過3次以上'], ['once', '考過'], ['never', '沒考過'], ['unk', '還沒標熟'], ['weak', '不熟'], ['todo', '待補']];
  const nm = Object.values(M).filter(v => v === 1).length;
  return frame('二試爭點地圖', `<div class="sub">民事訴訟法＋家事事件法。${all.length} 個爭點，其中 ${hit.length} 個在 90–115 年考過；${P.qs.length} 題歷屆試題全部拆到爭點、題目上畫好手寫筆記。已標熟 ${nm} 個。</div>
   <div class="search"><input type="search" id="esQ" placeholder="搜尋爭點、條號（例：255、既判力、家事）" autocomplete="off"></div>
   <div class="chips" id="esF">${FL.map(([k, t]) => `<button data-f="${k}" class="${f === k ? 'on' : ''}">${t}</button>`).join('')}</div>
   <div class="card"><button class="row" id="esY"><span class="t"><b>歷屆試題（依年度）</b><small>${P.qs.length} 題・90–115 年司法官／律師／司律二試民訴</small></span>${CHEV}</button>
   <button class="row" id="esA"><span class="t"><b>答題架構怎麼寫</b><small>台灣申論五段式＋美式 IRAC 對照</small></span>${CHEV}</button>
   <button class="row" id="esC"><span class="t"><b>完整度檢查</b><small>${D.cov.length} 本他書目錄逐行對到爭點，沒對到的列為待補</small></span>${CHEV}</button></div>
   <div id="esR"></div><div id="esT">${tree || '<div class="empty">這個篩選沒有爭點</div>'}</div>
   <div class="src">爭點樹＝《爭點HERE 民事訴訟法》（新學林 2026/07）目錄＋你的心智圖書＋他書公開目錄補充；條文＝全國法規資料庫 ${esc(P.upd)} 版；題目＝考選部公開試題。</div>`, { big: true })
};
AFTER.es = async () => {
  const D = await esData(); if (!D) return;
  $$('#esT .th').forEach(h => h.onclick = () => h.parentNode.classList.toggle('open'));
  $$('#esF button').forEach(b => b.onclick = () => { LS.set('esF', b.dataset.f); render() });
  $$('[data-esn]').forEach(b => b.onclick = () => go('esn', b.dataset.esn));
  $('#esY').onclick = () => go('esy'); $('#esA').onclick = () => go('esa'); $('#esC').onclick = () => go('escov');
  if (LS.get('esF', 'all') !== 'all') $$('#esT .tn').forEach(t => t.classList.add('open'));
  const i = $('#esQ'), R = $('#esR'), T = $('#esT');
  i.oninput = () => { const s = i.value.trim(); if (!s) { R.innerHTML = ''; T.style.display = ''; return }
    T.style.display = 'none'; const art = s.match(/^§?\s*(\d+(?:-\d+)?)$/);
    const ids = Object.entries(D.nodes).filter(([id, n]) => art ? n.refs.some(r => r.split('|')[1] === art[1]) : (n.t + (n.qs || []).join('') + n.sec).includes(s)).map(([id]) => id);
    R.innerHTML = ids.length ? `<div class="card">${ids.map(id => `<button class="row" data-esn="${id}"><span class="t">${esc(D.nodes[id].t)}<small>${esc(D.nodes[id].sec)}・考過 ${qcount(D.nodes[id])} 次</small></span>${CHEV}</button>`).join('')}</div>` : '<div class="empty">找不到</div>';
    $$('[data-esn]', R).forEach(b => b.onclick = () => go('esn', b.dataset.esn)) };
};

/* ── 爭點卡 ── */
const STEPS = [['爭點', '① 爭點提出'], ['大前提', '② 法律依據'], ['實務', '③ 實務'], ['學說', '③ 學說'], ['本文／採', '③ 本文採'], ['涵攝', '④ 涵攝'], ['結論', '⑤ 結論'], ['口訣', '口訣']];
function lawChip(r) { const [l, n] = r.split('|'); return `<button class="eslaw" data-law="${esc(r)}">${esc((ESP.short[l] || l))} §${esc(n)}</button>` }
function mmLines(b) { return b.map(l => { const ind = (l.match(/^\s*/)[0].length) / 2; let t = l.trim().replace(/^-\s*/, ''); let tag = '';
  if (/^NOTE:\s*/.test(t)) { tag = '<span class="nt">補充</span>'; t = t.replace(/^NOTE:\s*/, '') }
  return `<div class="mml" style="padding-left:${ind * 14}px">${ind ? '・' : '■ '}${tag}${cite(t)}</div>` }).join('') }
VIEWS.esn = async (id) => {
  const [P, D] = await Promise.all([esPub(), esData()]); if (!D) return frame('爭點', LOCK);
  const n = D.nodes[id]; const c = qcount(n), M = mk();
  const chT = (D.tree.flatMap(p => p.c).find(x => x.ch === n.ch) || {}).t || '';
  let h = `<div class="sub" style="padding-top:4px">第 ${n.ch} 章 ${esc(chT)}・${esc(n.sec)}${n.p ? `・書 ${esc(n.p)}` : ''}</div>
   <div class="kph"><span class="kpl">爭點</span>${esc(n.t)}<span class="kpa">${c ? `考過 ${c} 次` : '歷屆沒考過'}</span></div>
   <div class="seg" id="esMk"><button data-m="1" class="${M[id] === 1 ? 'on' : ''}">熟了</button><button data-m="2" class="${M[id] === 2 ? 'on' : ''}">不熟</button><button data-m="0" class="${!M[id] ? 'on' : ''}">未標</button></div>`;
  if (n.st === 'todo') h += `<div class="esp" style="border-left:3px solid var(--warn)"><b class="estodo">待補（手上資料沒有）</b><br>${n.books ? `這個爭點出現在 ${n.books.length} 本他書目錄（${n.books.map(b => esc(D.cov[b].b)).join('、')}），你的心智圖書與擬答平台沒有這段。` : n.src && n.src.includes('q') ? '歷屆試題考過，但書目錄與你的筆記都沒有獨立一節。' : '你的書與筆記沒有這段內容。'}下面只列條文原文與考過的題目，沒有自己編內容。</div>`;
  else if (n.st === 'thin') h += `<div class="esp" style="border-left:3px solid var(--warn)"><b class="estodo">只有目錄、筆記待補</b><br>這是《爭點HERE》目錄裡的一節，你的擬答平台與心智圖書沒有對應內容；下面列書目錄問題、條文與考題。</div>`;
  if (n.qs && n.qs.length) h += `<div class="esh2">這個爭點會怎麼問（書目錄）</div><div class="esp">${n.qs.map(x => '・' + esc(x)).join('<br>')}</div>`;
  if (n.refs.length) h += `<div class="esh2">法條（全國法規資料庫原文，點開看）</div><div class="esp" id="esL">${n.refs.map(lawChip).join('')}<div id="esLt"></div></div>`;
  for (const m of n.msc) {
    const rows = STEPS.map(([k, lab]) => m.rows.filter(r => r[0] === k).map(r => `<div class="s"><b>${lab}</b><div>${cite(r[1])}</div></div>`).join('')).join('');
    h += `<div class="esh2">📐 答題架構・${esc(m.t)}</div><div class="esst">${rows}<div class="src2">出處：你的擬答平台 judicial 民訴第 ${esc(m.code)} 題（速讀版）</div></div>`;
  }
  if (n.msc.length) h += `<div class="esirac">美式 IRAC 對照：I（Issue）＝① 爭點提出；R（Rule）＝② 法律依據＋③ 學說實務；A（Application）＝④ 涵攝；C（Conclusion）＝⑤ 結論。</div>`;
  else if (!n.st) h += `<div class="esh2">📐 答題架構</div><div class="esp">① 爭點提出：${esc(n.t)}<br>② 法律依據：上面的條文原文<br>③ 學說／實務：見下方你的心智圖書<br>④ 涵攝 ⑤ 結論：依題目事實寫</div>`;
  for (const x of n.mm) h += `<details class="esp"><summary><b>📖 心智圖書 ${esc(x.u)}・${esc(x.ut)} › ${esc(x.h)}</b></summary><div style="margin-top:6px">${mmLines(x.b)}</div></details>`;
  const qs = [...new Map((n.hq || []).map(([q, k]) => [q + ':' + k, [q, k]])).values()].map(([q, k]) => [QI[q], k]).filter(x => x[0]).sort((a, b) => b[0].y - a[0].y);
  h += `<div class="esh2">🗂 歷屆試題（${qs.length} 小題）</div>` + (qs.length ? `<div class="card">${qs.map(([q, k]) => { const s = q.subs[k]; return `<button class="row" data-esq="${q.id}" data-k="${k}"><span class="t"><b style="font-size:15px">${esc(qlabel(q))}${s ? ' ' + esc(s[0]) : ''}</b><small style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(s && s[1] ? s[1] : q.stem)}</small></span>${CHEV}</button>` }).join('')}</div>` : '<div class="empty" style="padding:16px">90–115 年沒有考過這個爭點</div>');
  return frame(n.t, h)
};
AFTER.esn = async (id) => {
  $$('#esMk button').forEach(b => b.onclick = () => { const M = mk(); const v = +b.dataset.m; if (v) M[id] = v; else delete M[id]; LS.set('esM', M); $$('#esMk button').forEach(x => x.classList.toggle('on', x === b)) });
  $$('[data-law]').forEach(b => b.onclick = () => { const r = b.dataset.law, [l, n] = r.split('|'); const box = $('#esLt'); const open = box.dataset.r === r; box.dataset.r = open ? '' : r;
    box.innerHTML = open ? '' : `<div class="eslt"><b>${esc(l)} 第 ${esc(n)} 條</b>\n${esc(ESP.law[r] || '')}</div>` });
  $$('[data-esq]').forEach(b => b.onclick = () => go('esq', { id: b.dataset.esq, k: +b.dataset.k }));
};

/* ── 歷屆試題：題目上的手寫筆記＋考點 ── */
function hwText(text, marks, num) {
  if (!text) return '';
  const ms = (marks || []).map(([f, l, nid]) => [f, (nid && num[nid] != null ? cn(num[nid]) + ' ' : '') + l]);
  return glue(spans(text, ms)).map(x => x.m == null ? hl(x.t) : hwMark(hl(x.t), ms[x.m][1], 'hwu', x.t.length, x.p)).join('')
}
const kpBtn = (nid, num, D) => `<button class="kpi" data-esn="${nid}">${cn(num[nid])}${esc(D.nodes[nid].t)}</button>`;
VIEWS.esq = async ({ id, k }) => {
  const [P, D] = await Promise.all([esPub(), esData()]); const q = QI[id]; const A = D && D.qa[id];
  let h = `<div class="sub" style="padding-top:4px">${esc(q.paper)}</div>`;
  if (!A || !A.civ) {
    h += `<div class="card esq"><div class="stem">${hl(q.stem)}</div>${q.subs.map(s => `<div class="essub"><div class="tx">${esc(s[0])}${hl(s[1])}</div></div>`).join('')}</div>`;
    if (A && A.civonly && A.civonly.length) h += `<div class="esp">這題考的是民法，不在民訴爭點地圖：${A.civonly.map(esc).join('、')}</div>`;
    if (!D) h += LOCK;
  } else {
    const order = [...new Set(A.subs.flatMap(s => s.iss))]; const num = Object.fromEntries(order.map((x, i) => [x, i]));
    h += order.length ? `<div class="kph"><span class="kpl">考點</span>${order.map(x => kpBtn(x, num, D)).join('　')}</div>` : '';
    const noSubs = !q.subs.length;
    const subMarks = noSubs ? A.subs.flatMap(s => s.mk) : [];
    h += `<div class="card esq"><div class="stem">${hwText(q.stem, [...A.sm, ...subMarks], num)}</div>`;
    A.subs.forEach((s, i) => {
      const t = (q.subs[i] || [])[1] || ''; if (noSubs && !s.iss.length && !s.arch.length) return;
      const kp = s.iss.length ? `<div class="kph kps"><span class="kpl">考點${esc(s.n || '')}</span>${s.iss.map(x => kpBtn(x, num, D)).join('　')}</div>` : '';
      h += `<div class="essub" id="sub${i}">${kp}${t ? `<div class="tx">${esc(s.n || (q.subs[i] || [])[0] || '')}${hwText(t, s.mk, num)}</div>` : ''}
        ${s.arch.length ? `<details class="esarch"><summary>📐 答題架構提示（先自己想，再點開）</summary>${s.arch.map(r => `<div class="r"><b>${esc(r[0])}</b><div>${esc(r[1])}</div></div>`).join('')}<div style="font-size:12px;color:var(--lab2);margin-top:6px">這是寫作方向的提示，不是擬答；考選部沒有公布申論題參考答案。</div></details>` : ''}</div>`
    });
    h += `</div>`;
    if (A.civonly.length) h += `<div class="esp">本題另含民法爭點（不在民訴地圖）：${A.civonly.map(esc).join('、')}</div>`;
    if (A.note) h += `<div class="esp" style="color:var(--lab2);font-size:13px">註：${esc(A.note)}</div>`;
    h += `<p class="hwlegend">紅筆：波浪線＝關鍵事實，旁邊寫它對到的爭點（圈號＝上面「考點」的編號）；點考點直接看爭點卡。</p>`;
  }
  h += `<div class="src">題目原文：考選部考畢試題 <a href="${esc(q.url)}" target="_blank" rel="noopener">原卷 PDF</a></div>`;
  return frame(qlabel(q), h)
};
AFTER.esq = async ({ k }) => {
  $$('[data-esn]').forEach(b => b.onclick = () => go('esn', b.dataset.esn));
  if (k != null && !window.__rs) { const s = $('#sub' + k); if (s && k > 0) s.scrollIntoView({ block: 'start' }) }
};

/* ── 歷屆試題列表 ── */
VIEWS.esy = async () => {
  const [P, D] = await Promise.all([esPub(), esData()]);
  const ys = [...new Set(P.qs.map(q => q.y))].sort((a, b) => b - a);
  return frame('歷屆試題', ys.map(y => `<div class="yrh">${y} 年</div><div class="card">${P.qs.filter(q => q.y === y).map(q => { const A = D && D.qa[q.id];
    const is = A && A.civ ? [...new Set(A.subs.flatMap(s => s.iss))].map(x => D.nodes[x].t) : [];
    return `<button class="row" data-esq="${q.id}"><span class="t"><b style="font-size:15px">${esc(q.ex)}・第 ${q.no} 題</b><small style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${A && !A.civ ? '民法題・' : ''}${esc(is.join('、') || q.stem.slice(0, 50))}</small></span>${CHEV}</button>` }).join('')}</div>`).join(''))
};
AFTER.esy = () => $$('[data-esq]').forEach(b => b.onclick = () => go('esq', { id: b.dataset.esq }));

/* ── 答題架構說明 ── */
VIEWS.esa = async () => frame('答題架構', `<div class="esh2">台灣申論五段式（每個爭點都這樣寫）</div><div class="esst">
  <div class="s"><b>① 爭點</b><div>一句話點出本題要解決的問題（「本題爭點在於……」）。</div></div>
  <div class="s"><b>② 法律依據</b><div>大前提：引條文（條號＋關鍵文字），必要時說明要件。</div></div>
  <div class="s"><b>③ 學說實務</b><div>有爭議才寫：實務見解（字號）、學說、本文採何說及理由。</div></div>
  <div class="s"><b>④ 涵攝</b><div>小前提：把題目事實逐一對到要件（題目上紅筆畫線的就是要涵攝的事實）。</div></div>
  <div class="s"><b>⑤ 結論</b><div>回答題目問的問題（准否、合法否、法院應如何處理）。</div></div></div>
  <div class="esh2">美式 IRAC 對照</div><div class="esst">
  <div class="s"><b>I Issue</b><div>＝① 爭點</div></div><div class="s"><b>R Rule</b><div>＝② 法律依據＋③ 學說實務</div></div>
  <div class="s"><b>A Application</b><div>＝④ 涵攝</div></div><div class="s"><b>C Conclusion</b><div>＝⑤ 結論</div></div></div>
  <div class="src">這頁是寫作格式說明（本文分析），不是法律見解。</div>`);

/* ── 完整度檢查：他書目錄逐行 → 爭點 ── */
VIEWS.escov = async () => {
  const D = await esData(); if (!D) return frame('完整度檢查', LOCK);
  const tot = D.cov.reduce((a, b) => a + b.rows.length, 0), cnt = k => D.cov.reduce((a, b) => a + b.rows.filter(r => r[1] === k).length, 0);
  const gaps = Object.entries(D.nodes).filter(([id, n]) => n.st === 'todo');
  return frame('完整度檢查', `<div class="sub">把 ${D.cov.length} 本民訴／家事書的公開目錄（${tot} 行）逐行對到爭點：對到 ${cnt('map')} 行、章節標題 ${cnt('struct')} 行、${cnt('gap')} 行是你手上資料沒有的 → 收成 ${gaps.length} 個「待補」爭點，地圖上都有，不會漏。</div>
   <div class="esh2">待補爭點（${gaps.length}）</div><div class="card">${gaps.map(([id, n]) => `<button class="row" data-esn="${id}"><span class="t">${esc(n.t)}<small>${n.books ? n.books.length + ' 本書有這節' : '歷屆試題出現'}・考過 ${qcount(n)} 次</small></span>${CHEV}</button>`).join('')}</div>
   <div class="esh2">逐書對照</div>${D.cov.map(b => `<details class="esp"><summary><b>${esc(b.b)}</b><br><small>${esc(b.pub)}${b.au ? '・' + esc(b.au) : ''}${b.ed ? '・' + esc(b.ed) : ''}・${b.rows.length} 行・缺 ${b.rows.filter(r => r[1] === 'gap').length}</small></summary>
     <table class="covt">${b.rows.map(r => `<tr><td class="${r[1] === 'struct' ? 's' : ''}">${esc(r[0])}</td><td>${r[1] === 'map' ? r[2].filter(x => D.nodes[x]).map(x => `<a href="#" data-esn="${x}">${esc(D.nodes[x].t)}</a>`).join('<br>') : r[1] === 'gap' ? `<a href="#" class="g" data-esn="${r[3]}">待補：${esc((D.nodes[r[3]] || {}).t || '')}</a>` : '<span class="s">章節標題</span>'}</td></tr>`).join('')}</table></details>`).join('')}`)
};
AFTER.escov = () => $$('[data-esn]').forEach(b => b.onclick = e => { e.preventDefault(); go('esn', b.dataset.esn) });

/* ══ 審題（562 題）：題目上直接寫手寫筆記＋頂端「考點」 ══ */
const META = /^(篩掉|鋪陳|背景|事實|題目|問題|小結|提示|注意|爭點總覽|爭點|題旨|問什麼|本題|補充)/;
const heads = z => [...String(z || '').matchAll(/【([^】]{1,40})】([^【]*)/g)].map(m => [m[1].trim(), m[2]]);
const firstArt = z => { const m = String(z || '').match(/§\s?\d+(?:-\d+)?(?:\s?[IVXⅠ-Ⅹ]+)?/); return m ? m[0].replace(/\s/g, '') : '' };
const cut = (s, n) => s.length > n ? s.slice(0, n) + '…' : s;
function lcs(a, b) { let best = 0, end = 0; const m = b.length; let prev = new Array(m + 1).fill(0);
  for (let i = 1; i <= a.length; i++) { const cur = new Array(m + 1).fill(0);
    for (let j = 1; j <= m; j++) if (a[i - 1] === b[j - 1]) { cur[j] = prev[j - 1] + 1; if (cur[j] > best) { best = cur[j]; end = i } }
    prev = cur }
  return a.slice(end - best, end) }
function shFrags(it) {
  const s = it.s, z = it.z || '', out = [];
  for (const t of it.trig || []) { const u = t.replace(/[『』「」]/g, ''); if (u.length >= 2 && s.includes(u)) out.push(u) }
  for (const m of z.matchAll(/「([^」]{2,30})」/g)) if (s.includes(m[1])) out.push(m[1]);
  for (const m of z.matchAll(/看到「?([^→」」]{2,30})」?\s*→/g)) if (s.includes(m[1])) out.push(m[1]);
  if (!out.length) { const zb = z.replace(/【[^】]*】/g, '|'); let c = lcs(s, zb).trim();
    if (c.length >= 4 && /[一-鿿].*[一-鿿].*[一-鿿]/.test(c.replace(/[甲乙丙丁戊己庚]/g, ''))) out.push(c) }
  return [...new Set(out)].sort((a, b) => b.length - a.length).filter((x, i, A) => !A.slice(0, i).some(y => y.includes(x))).slice(0, 3)
}
function itemsOfAsk(z) { const H = heads(z); for (const [h, b] of H) if (/^爭點/.test(h)) return b.split(/[＋+]/).map(x => x.split(/詳細|。/)[0].trim()).filter(x => x && x.length <= 40);
  return H.map(x => x[0]).filter(x => !META.test(x)) }
// 考點＝解題架構的「壹、貳、參」各段（結論除外），取「→」後面的爭點，沒有箭頭就取冒號前
function archItems(a) { return String(a || '').split('\n').map(l => l.trim()).filter(l => /^[壹貳參肆伍陸柒捌玖拾]+、/.test(l)).map(l => l.replace(/^[壹貳參肆伍陸柒捌玖拾]+、\s*/, ''))
  .filter(l => !/^結論/.test(l)).map(l => { let t = l.includes('→') ? l.split('→')[1] : l.split(/[：:]/)[0]; t = t.split(/[；;]/)[0].trim(); if (t.length < 3) t = l.split(/[；;]/)[0]; return cut(t, 24) }).filter(Boolean) }
function shPlan(L, qi) {
  const its = L.it.filter(x => x.q === qi).sort((a, b) => a.j - b.j);
  const asks = its.filter(x => x.ask);
  let items = [...new Set(archItems(L.qs[qi].arch))];
  if (!items.length) items = [...new Set(asks.flatMap(x => itemsOfAsk(x.z)))];
  if (!items.length) items = [...new Set(its.filter(x => !x.ask).flatMap(x => heads(x.z).map(h => h[0]).filter(h => !META.test(h))))];
  items = items.slice(0, 15);
  const where = items.map(t => { const arts = (t.match(/§\d+(?:-\d+)?/g) || []), core = t.replace(/§[\d\-]+|[()（）\sIVXⅠ-Ⅹ]/g, '').slice(0, 4);
    const it = its.find(x => !x.ask && (heads(x.z).some(h => h[0] === t) || (arts.length && arts.some(a => x.z.includes(a))) || (core.length >= 3 && (x.z.includes(core) || x.s.includes(core)))));
    return it ? it.j : null });
  return { its, items, where }
}
function shHwSent(it, nums) {
  const H = heads(it.z); const lab0 = (H[0] && H[0][0]) || it.lab || ''; const art = firstArt(it.z);
  let label = cut(lab0.replace(/\s*——.*$/, ''), 12); if (art && !/^篩掉|^鋪陳/.test(lab0) && !label.includes(art.replace(/[IVXⅠ-Ⅹ]+$/, ''))) label += ' ' + art;
  if (nums.length) label = nums.map(cn).join('') + ' ' + label;
  const fr = shFrags(it); const ms = fr.map((f, i) => [f, i ? '' : label]);
  if (!ms.length) return hl(it.s) + (label ? `<span class="hl in">${esc(label)}</span>` : '');
  return glue(spans(it.s, ms)).map(x => x.m == null ? hl(x.t) : hwMark(hl(x.t), ms[x.m][1], 'hwu', x.t.length, x.p)).join('')
}
function lawOfSubj(s) { const nm = { '刑法': '中華民國刑法', '刑事訴訟法': '刑事訴訟法', '公司法': '公司法', '保險法': '保險法', '證券交易法': '證券交易法' }[s]; return nm && SUBJ.subjects.flatMap(x => x.laws).find(l => l.name === nm) }
const _shq = VIEWS.shq, _shqA = AFTER.shq;
VIEWS.shq = async (qi) => {
  if (!LS.get('shHw', true)) { const h = await _shq(qi); return h.replace('<div class="hintbar" style="margin:0 16px 8px">', '<div class="hintbar" style="margin:0 16px 8px"><button id="hwT">✍️ 手寫筆記</button>') }
  const L = await sh(); const q = L.qs[qi]; const show = LS.get('shShow', false);
  const { its, items, where } = shPlan(L, qi); const byJ = {}; its.forEach(x => byJ[x.j] = x);
  const numsOf = j => where.map((w, i) => w === j ? i : -1).filter(i => i >= 0);
  const kp = items.length ? `<div class="kph"><span class="kpl">考點</span>${items.map((t, i) => `<button class="kpi" data-kp="${i}">${cn(i)}${esc(t)}</button>`).join('　')}</div>` : '';
  const body = q.sents.map((t, j) => { const it = byJ[j] || { s: t, z: '', trig: [], ask: 0, lab: '' };
    const askKp = it.ask ? itemsOfAsk(it.z) : [];
    const kpl = askKp.length ? `<div class="kpq">考點：${askKp.map(x => { const i = items.indexOf(x); return (i >= 0 ? cn(i) : '') + esc(x) }).join('、')}</div>` : '';
    return `<div class="sn" data-j="${j}"><button class="spk" data-say="${j}">🔊</button>${kpl}<div class="st hasHw"><span class="no">${j + 1}</span>${it.ask ? hl(t) : shHwSent(it, numsOf(j))}</div>${it.z ? `<div class="zn ${show ? '' : 'hid'}" data-z="${j}">${show ? esc(it.z) : '點一下看這句的完整筆記'}</div>` : ''}</div>` }).join('');
  return frame(q.t, `<div class="sub" style="padding-top:4px">${esc(q.s)}・${esc(q.src)}</div>${kp}
   <div class="seg"><button id="zHide" class="${show ? '' : 'on'}">先自己想</button><button id="zShow" class="${show ? 'on' : ''}">全部攤開</button></div>
   <div class="hintbar" style="margin:0 16px 8px"><button id="hwT" class="on">✍️ 手寫筆記</button></div>
   <div class="card">${body}</div><p class="hwlegend">紅筆：波浪線＝觸發爭點的事實，旁邊寫爭點（圈號＝頂端考點編號）；完整拆解點下面紫色框。</p>
   ${q.arch ? `<div class="sec"><h2>📐 解題架構</h2></div><div class="card pad"><div class="zn ${show ? '' : 'hid'}" id="arch" style="margin:0">${show ? `<div class="arch">${esc(q.arch)}</div>` : '想好架構再點開'}</div></div>` : ''}
   <button class="cta ghost" id="shDone">我練完這題了</button>`)
};
AFTER.shq = async (qi) => {
  const hw = $('#hwT'); if (hw) hw.onclick = () => { LS.set('shHw', !LS.get('shHw', true)); render() };
  if (!LS.get('shHw', true)) return _shqA(qi);
  const L = await sh(); const { its, items, where } = shPlan(L, qi); const q = L.qs[qi]; const zs = {}; its.forEach(x => zs[x.j] = x.z);
  $('#zHide').onclick = () => { LS.set('shShow', false); render() }; $('#zShow').onclick = () => { LS.set('shShow', true); render() };
  $$('.zn.hid[data-z]').forEach(d => d.onclick = () => { d.classList.remove('hid'); d.textContent = zs[d.dataset.z]; speak(zs[d.dataset.z]) });
  const ar = $('#arch.hid'); if (ar) ar.onclick = () => { ar.classList.remove('hid'); ar.innerHTML = `<div class="arch">${esc(q.arch)}</div>` };
  $$('[data-say]').forEach(b => b.onclick = () => { const j = +b.dataset.say; speak(q.sents[j] + (zs[j] && !$('.zn.hid[data-z="' + j + '"]') ? '。' + zs[j] : '')) });
  $('#shDone').onclick = () => { const d = LS.get('shDone', {}); d[qi] = Date.now(); LS.set('shDone', d); toast('記下來了'); back() };
  $$('[data-kp]').forEach(b => b.onclick = async () => { const i = +b.dataset.kp, j = where[i];
    if (j != null) { const s = $(`.sn[data-j="${j}"]`); s.scrollIntoView({ block: 'center', behavior: 'smooth' }); s.classList.remove('flash'); void s.offsetWidth; s.classList.add('flash'); const z = $('.zn.hid', s); if (z) z.click(); return }
    const a = (items[i].match(/§(\d+(?:-\d+)?)/) || [])[1], Lw = lawOfSubj(q.s);
    if (a && Lw) { const j2 = await law(Lw.id); if (j2.arts[a]) return toastArt(Lw.name, a, j2.arts[a]) }
    toast('這個考點在題目最後的「問題」句，看紫色框') });
};

/* 貼新題目：規則比對到的要件，改成紅筆手寫在句子上，頂端列考點 */
window.elHL = function (t, subj, key) {
  if (!window.elemMarks) return hl(t); const sj = (subj || []).filter(x => SUBJMAP[x]); const ms = elemMarks(t, sj.length ? sj : null); __EL[key] = ms; if (!ms.length) return hl(t);
  const K = window.__KPN || {}; let h = '', p = 0;
  ms.forEach((m, i) => { const seg = t.slice(m.a, m.b); const lab = (K[m.tag] != null ? cn(K[m.tag]) + ' ' : '') + m.tag + (m.art ? ' §' + m.art : '');
    h += hl(t.slice(p, m.a)) + (seg.length <= 12 ? `<span class="hwk el" data-el="${key}:${i}"><span class="ht"><span class="hwu">${hl(seg)}</span></span><span class="hl">${esc(lab)}</span></span>` : `<span class="hwu el" data-el="${key}:${i}">${hl(seg)}</span><span class="hl in">${esc(lab)}</span>`); p = m.b });
  return h + hl(t.slice(p))
};
const _shnew = VIEWS.shnew;
VIEWS.shnew = async (a) => {
  const E = await eng(); const sents = E.split(a.text); const tags = [];
  if (window.elemMarks) { const sj = (a.subj || []).filter(x => SUBJMAP[x]); sents.forEach(t => elemMarks(t, sj.length ? sj : null).forEach(m => tags.push(m.tag + (m.art ? '（§' + m.art + '）' : '')))) }
  const uniq = [...new Set(tags)]; window.__KPN = {}; uniq.forEach((t, i) => window.__KPN[t.replace(/（§.*$/, '')] ??= i);
  let h = await _shnew(a); window.__KPN = null;
  const kp = uniq.length ? `<div class="kph"><span class="kpl">考點</span>${uniq.map((t, i) => `${cn(i)}${esc(t)}`).join('　')}<span class="kpa" style="display:block;margin:2px 0 0">依規則比對題目文字找到的要件，是否成立要自己判斷</span></div>` : '';
  return h.replace('<div class="semst"', kp + '<div class="semst"').replace(/class="st( has-el)?"/g, 'class="st hasHw"')
};
})();
