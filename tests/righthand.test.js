// Run with:  node tests/righthand.test.js
// Right-Hand Rule Rush: the cross product, the sign flip for negative charges, parallel = no force,
// and the 10 generated questions follow the tiers.
// Convention: x = right, y = up, z = out of the page (right-handed). F = I L × B, F = q v × B.
const assert = require("assert");
const G = require("../games/righthand.js");
const D = require("../games/data/righthand.js");
const { rng } = require("../games/kit.js");
const XP = require("../xp/config.js").minigames["physics/righthand"];

/* ---------- All 9 pairs of axis unit vectors ---------- */
const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], ZERO = [0, 0, 0];
const neg = (v) => v.map((c) => -c + 0);
const table = [
  [X, X, ZERO], [X, Y, Z], [X, Z, neg(Y)],
  [Y, X, neg(Z)], [Y, Y, ZERO], [Y, Z, X],
  [Z, X, Y], [Z, Y, neg(X)], [Z, Z, ZERO],
];
const name = { "1,0,0": "x", "0,1,0": "y", "0,0,1": "z" };
for (const [a, b, want] of table) {
  assert.deepStrictEqual(G.cross(a, b).map((c) => c + 0), want, `${name[a]} × ${name[b]}`);
}
// In the game's words: right × up = out of page, up × out = right, out × right = up, and reversed = opposite
const dir = (m, f) => G.force({ kind: "wire", sign: 1, move: m, field: f });
assert.strictEqual(dir("right", "up"), "out");
assert.strictEqual(dir("up", "right"), "into");
assert.strictEqual(dir("up", "out"), "right");
assert.strictEqual(dir("out", "up"), "left");
assert.strictEqual(dir("out", "right"), "up");
assert.strictEqual(dir("right", "out"), "down");
assert.strictEqual(dir("left", "into"), "down", "(−x) × (−z) = x × z = −y");
assert.strictEqual(dir("down", "left"), "into", "(−y) × (−x) = y × x = −z");

/* ---------- A negative charge flips the direction; a wire and a + charge agree ---------- */
const DIRS = ["right", "left", "up", "down", "out", "into"];
const opposite = { right: "left", left: "right", up: "down", down: "up", out: "into", into: "out", none: "none" };
for (const m of DIRS) for (const f of DIRS) {
  const wire = G.force({ kind: "wire", sign: 1, move: m, field: f });
  const plus = G.force({ kind: "charge", sign: 1, move: m, field: f });
  const minus = G.force({ kind: "charge", sign: -1, move: m, field: f });
  assert.strictEqual(plus, wire, `${m}×${f}: + charge same as a wire`);
  assert.strictEqual(minus, opposite[plus], `${m}×${f}: − charge is the opposite`);
  // Parallel (same or opposite direction) gives no force; perpendicular never does
  const parallel = m === f || opposite[m] === f;
  assert.strictEqual(wire === "none", parallel, `${m}×${f}: no force exactly when parallel`);
  assert.strictEqual(G.isParallel(m, f), parallel);
  if (!parallel) {
    // The force is perpendicular to both
    const F = D.directions[wire].v, a = D.directions[m].v, b = D.directions[f].v;
    const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
    assert.strictEqual(dot(F, a), 0); assert.strictEqual(dot(F, b), 0);
  }
}
assert.strictEqual(G.nameOf([0, 0, 0]), "none");

/* ---------- The 10 questions ---------- */
assert.strictEqual(D.seconds, 6, "6 seconds per question");
assert.deepStrictEqual(D.answers, ["up", "down", "left", "right", "out", "into", "none"], "7 options");
const IN_PAGE = ["right", "left", "up", "down"];
for (let seed = 1; seed <= 300; seed++) {
  const qs = G.makeQuestions(rng(seed));
  assert.strictEqual(qs.length, 10);
  assert.deepStrictEqual(qs.map((q) => q.tier), [0, 0, 0, 1, 1, 1, 2, 2, 2, 2], "3 easy, 3 medium, 4 hard");
  for (const q of qs) {
    assert.strictEqual(q.answer, G.force(q), "answer is the computed cross product");
    assert.ok(D.answers.includes(q.answer));
  }
  const easy = qs.slice(0, 3), medium = qs.slice(3, 6), hard = qs.slice(6);
  for (const q of easy) {
    assert.ok(IN_PAGE.includes(q.move) && IN_PAGE.includes(q.field), "easy: axis-aligned in the page");
    assert.ok(q.kind === "wire" || q.sign === 1, "easy: wire or positive charge");
    assert.notStrictEqual(q.answer, "none", "easy: always a force");
  }
  assert.ok(medium.every((q) => q.kind === "charge" && q.answer !== "none"), "medium: charges");
  assert.ok(medium.filter((q) => q.sign === -1).length >= 2, "medium: includes negative charges");
  assert.ok(hard.some((q) => q.answer === "none"), "hard: includes a parallel / no-force case");
  assert.ok(hard.some((q) => q.field === "out" || q.field === "into"), "hard: includes an into/out-of-page field");
  assert.ok(new Set(qs.map((q) => `${q.kind}${q.sign}${q.move}${q.field}`)).size >= 8, "mostly different questions");
}
// Same seed, same game
assert.deepStrictEqual(G.makeQuestions(rng(5)), G.makeQuestions(rng(5)));

/* ---------- Explanations ---------- */
const e1 = G.explain({ kind: "wire", sign: 1, move: "right", field: "up", answer: "out" });
assert.ok(e1.maths.includes("(+x) × (+y) = +z") && e1.maths.includes("out of page"), e1.maths);
assert.strictEqual(e1.steps.length, 3);
const e2 = G.explain({ kind: "charge", sign: -1, move: "right", field: "up", answer: "into" });
assert.ok(e2.maths.includes("× (−1) = −z") && e2.steps.length === 4 && e2.steps[3].includes("flip"), e2.maths);
const e3 = G.explain({ kind: "charge", sign: 1, move: "up", field: "down", answer: "none" });
assert.ok(e3.maths.endsWith("= 0") && e3.steps.join(" ").includes("parallel"));

/* ---------- XP ---------- */
assert.deepStrictEqual(XP, { perCorrect: 2, perfectBonus: 10 });
assert.strictEqual(G.xpFor(7, 10, XP), 14);
assert.strictEqual(G.xpFor(10, 10, XP), 30, "10/10 = 20 + 10 bonus");
[0, 4, 7, 10].forEach((n) => assert.ok(G.message(n, 10).length > 5));

console.log("Right-hand rule: x × y = z, y × z = x, z × x = y (and reversed = opposite); − charge flips; parallel = 0");
console.log("All Right-Hand Rule Rush tests passed ✅");
