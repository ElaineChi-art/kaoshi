// 法條向量：用跟手機端完全相同的模型（Xenova/bge-small-zh-v1.5 量化版）預先算好，存成 int8。
// 輸出 docs/data/emb_law.bin（每條 512 byte）＋ emb_law.json（[法規id, 條號] 索引與縮放）
// 審題庫向量另存 data/sh_emb.json（不上傳；由 build/sh.py 一起加密）
import { pipeline, env } from '@huggingface/transformers';
import fs from 'fs';
env.allowLocalModels = false;
const D = new URL('../docs/data/', import.meta.url).pathname;
const ext = await pipeline('feature-extraction', 'Xenova/bge-small-zh-v1.5', { dtype: 'q8' });
const emb = async arr => { const out = []; for (let i = 0; i < arr.length; i += 32) { const t = await ext(arr.slice(i, i + 32), { pooling: 'cls', normalize: true }); out.push(...t.tolist()); if (i % 640 === 0) process.stdout.write(`\r${i}/${arr.length}`); } return out; };
const q8 = v => Int8Array.from(v, x => Math.max(-127, Math.min(127, Math.round(x * 127 / 0.5))));
const mode = process.argv[2] || 'law';
if (mode === 'law') {
  const idx = [], txt = [];
  for (const f of fs.readdirSync(D).filter(f => /^law_\w+\.json$/.test(f))) {
    const j = JSON.parse(fs.readFileSync(D + f));
    for (const [a, t] of Object.entries(j.arts)) { if (!t || /^（刪除）$|^\(刪除\)$/.test(t.trim())) continue; idx.push([j.id, a]); txt.push(t.slice(0, 400)); }
  }
  const V = await emb(txt); const buf = Buffer.alloc(V.length * 512); V.forEach((v, i) => Buffer.from(q8(v).buffer).copy(buf, i * 512));
  fs.writeFileSync(D + 'emb_law.bin', buf); fs.writeFileSync(D + 'emb_law.json', JSON.stringify({ model: 'Xenova/bge-small-zh-v1.5', dtype: 'q8', pooling: 'cls', scale: 0.5 / 127, dim: 512, idx }));
  console.log('\n法條', idx.length);
} else {
  const L = JSON.parse(fs.readFileSync(D + 'sh.json'));
  const norm = s => s.replace(/[甲乙丙丁戊己庚辛壬癸][男女]?/g, '某人');
  const V = await emb(L.it.map(x => norm(x.s)));
  fs.writeFileSync(D + 'sh_emb.json', JSON.stringify(V.map(v => Buffer.from(q8(v).buffer).toString('base64'))));
  console.log('\n審題庫', V.length);
}
