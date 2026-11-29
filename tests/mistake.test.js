// Run with:  node tests/mistake.test.js
// Spot the Mistake: every problem has exactly ONE wrong line, every other line passes its numeric check,
// and the corrected line passes too. Plus the game's rules.
const assert = require("assert");
const G = require("../games/mistake.js");
const { PROBLEMS } = require("../games/data/mistake.js");
const { rng } = require("../games/kit.js");
const XP = require("../xp/config.js").minigames.mistake;

assert.strictEqual(PROBLEMS.length, 12, "12 problems");
assert.strictEqual(new Set(PROBLEMS.map((p) => p.id)).size, 12, "unique ids");
const bySubject = {};
PROBLEMS.forEach((p) => { bySubject[p.subject] = (bySubject[p.subject] || 0) + 1; });
assert.deepStrictEqual(bySubject, { Maths: 4, Physics: 4, Chemistry: 4 }, "maths, physics and chemistry");

for (const p of PROBLEMS) {
  assert.ok(p.lines.length >= 4 && p.lines.length <= 6, `${p.id}: 4–6 lines`);
  const failing = p.lines.map((l, i) => (l.check() ? -1 : i)).filter((i) => i >= 0);
  assert.deepStrictEqual(failing, [p.wrong], `${p.id}: exactly one wrong line, and it's line ${p.wrong + 1}`);
  assert.strictEqual(p.fix.check(), true, `${p.id}: the corrected line checks out`);
  assert.notStrictEqual(p.fix.text, p.lines[p.wrong].text, `${p.id}: the fix is different`);
  assert.ok(p.why.length > 20 && p.question.length > 10, `${p.id}: has a question and an explanation`);
  assert.strictEqual(new Set(p.lines.map((l) => l.text)).size, p.lines.length, `${p.id}: no repeated lines`);
}
// The mistake isn't always in the same place
assert.ok(new Set(PROBLEMS.map((p) => p.wrong)).size >= 3);

// Picking: 5 different problems per game, repeatable with a seed
const picked = G.pickProblems(PROBLEMS, rng(11));
assert.strictEqual(picked.length, 5);
assert.strictEqual(new Set(picked.map((p) => p.id)).size, 5);
assert.deepStrictEqual(G.pickProblems(PROBLEMS, rng(11)).map((p) => p.id), picked.map((p) => p.id));

// Taps: right first time; wrong then right; wrong twice
const p = PROBLEMS[0], other = (p.wrong + 1) % p.lines.length;
assert.deepStrictEqual(G.tap(p, p.wrong, 0), { found: true, attempt: 1, over: true });
assert.deepStrictEqual(G.tap(p, other, 0), { found: false, attempt: 1, over: false }, "one retry after a wrong tap");
assert.deepStrictEqual(G.tap(p, p.wrong, 1), { found: true, attempt: 2, over: true });
assert.deepStrictEqual(G.tap(p, other, 1), { found: false, attempt: 2, over: true }, "no third try");

// XP: +3 first try, +1 second try (from xp/config.js)
assert.strictEqual(XP.firstTry, 3); assert.strictEqual(XP.secondTry, 1);
assert.strictEqual(G.xpForAttempt(1, XP), 3);
assert.strictEqual(G.xpForAttempt(2, XP), 1);
assert.strictEqual(G.xpForAttempt(0, XP), 0);
[0, 2, 4, 5].forEach((n) => assert.ok(G.message(n, 5).length > 5));

console.log("All Spot the Mistake tests passed ✅");
