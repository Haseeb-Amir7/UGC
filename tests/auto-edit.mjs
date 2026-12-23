import assert from "node:assert"; import fs from "node:fs";
const src = fs.readFileSync(new URL("../lib/auto/edit.js", import.meta.url), "utf8"); const M = await import("data:text/javascript," + encodeURIComponent(src));
const W = [["Um,", 0.5, 0.8], ["Hello", 1, 1.4], ["there.", 1.45, 1.9], ["Today", 4.5, 4.9], ["uh", 5.1, 5.4], ["we", 5.6, 5.8], ["start.", 5.85, 6.4]].map(([w, s, e]) => ({ w, s, e }));
const p = M.plan(W, 8); assert.equal(p.fillers, 2); assert.equal(p.keeps.length, 3); assert(p.removed > 3.5 && p.removed < 6, String(p.removed));
const L = M.lengthOf(p.keeps); for (let t = 0; t < L; t += 0.05) assert(Math.abs(M.toEdit(p.keeps, M.toSource(p.keeps, t)) - t) < 1e-6);
const w = M.moveWords(W, p.keeps); assert.equal(w.length, 5); w.forEach((q, i) => { assert(q.e > q.s); if (i) assert(q.s >= w[i - 1].s); }); assert(w.at(-1).e <= L + 0.01);
assert.equal(M.plan(W, 8, { cut: false }).removed, 0); const env = new Float32Array(400).fill(0.8); assert.equal(M.plan(W.filter((q) => !/^u/i.test(q.w)), 8, { env }).keeps.length, 1); // loud gap stays
const ls = M.linesOf(W); assert.equal(ls.map((l) => l.n).reduce((a, b) => a + b), 7); const r = M.rewrite(ls, ls.map(() => "ek do teen")); assert.equal(r.length, ls.length * 3); assert(r.every((q, i) => !i || q.s >= r[i - 1].s - 1e-6));
assert(M.markKeys(w, ["Hello"])[0].k); assert.equal(M.plainPlan([{ text: "Students, study for the exam" }]).field, "education"); console.log("auto-edit OK");
