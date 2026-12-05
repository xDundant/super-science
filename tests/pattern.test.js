// Run with:  node tests/pattern.test.js
// Pattern Hunter: every family's rule is right, the generated sequences follow their rule, the checker
// recognises each family, every puzzle has exactly one valid option (no wrong option continues the sequence
// under ANY family), there are no duplicate options, and XP.
const assert = require("assert");
const P = require("../games/pattern.js");
const K = require("../games/kit.js");
const D = require("../games/data/pattern.js");
const XP = require("../xp/config.js").minigames["maths/pattern"];

assert.deepStrictEqual(P.FAMILIES.sort(), ["arithmetic", "fibonacci", "geometric", "powers2", "quadratic", "squares", "triangular"]);
assert.strictEqual(D.order.length, 10, "10 puzzles");
assert.ok(D.order.every((f) => P.FAMILIES.includes(f)));
assert.strictEqual(new Set(D.order).size, 7, "every family appears");

/* ---------- Known sequences, checked against the rule families ---------- */
const known = {
  arithmetic: [[3, 10, 17, 24, 31], 38],
  geometric: [[3, 6, 12, 24, 48], 96],
  squares: [[1, 4, 9, 16, 25], 36],
  triangular: [[1, 3, 6, 10, 15], 21],
  fibonacci: [[1, 1, 2, 3, 5], 8],
  powers2: [[1, 2, 4, 8, 16], 32],
  quadratic: [[2, 5, 10, 17, 26], 37], // differences 3, 5, 7, 9 → 11
};
for (const [f, [t, next]] of Object.entries(known)) {
  assert.strictEqual(P.NEXT[f](t), next, `${f}: ${t} → ${next}`);
  assert.deepStrictEqual(P.nextTerms(t), [next], `${f}: every family that fits agrees`);
}
assert.strictEqual(P.NEXT.fibonacci([1, 2, 4, 8, 16]), null, "powers of 2 aren't Fibonacci");
assert.strictEqual(P.NEXT.geometric([1, 1, 2, 3, 5]), null);
assert.strictEqual(P.NEXT.triangular([1, 3, 6, 10, 16]), null);
// The checker really does catch ambiguous starts: 1, 2, 4 could be doubling (→ 8) or +1, +2, +3 (→ 7)
assert.deepStrictEqual(P.nextTerms([1, 2, 4]).sort((a, b) => a - b), [7, 8], "3 terms can be ambiguous");
assert.deepStrictEqual(P.nextTerms([1, 2, 4, 8, 16]), [32], "5 terms settle it");

/* ---------- Generated sequences follow their rule (formula written out independently) ---------- */
const rule = {
  arithmetic: (p, i) => p.a + i * p.d,
  geometric: (p, i) => p.a * Math.pow(p.r, i),
  squares: (p, i) => (p.s + i) * (p.s + i),
  triangular: (p, i) => ((p.s + i) * (p.s + i + 1)) / 2,
  powers2: (p, i) => Math.pow(2, p.s + i),
  quadratic: (p, i) => p.a + p.d * i + (p.c * i * (i - 1)) / 2,
};
let puzzles = 0;
for (let seed = 1; seed <= 400; seed++) {
  const qs = P.makePuzzles(K.rng(seed));
  assert.deepStrictEqual(qs.map((q) => q.family), D.order);
  assert.strictEqual(new Set(qs.map((q) => q.shown.join())).size, 10, "no sequence twice in one game");
  for (const q of qs) {
    puzzles++;
    const all = q.shown.concat([q.answer]);
    assert.strictEqual(q.shown.length, D.shown);
    if (q.family === "fibonacci") {
      assert.deepStrictEqual(all.slice(0, 2), [q.p.a, q.p.b]);
      for (let i = 2; i < all.length; i++) assert.strictEqual(all[i], all[i - 1] + all[i - 2], `Fibonacci rule at term ${i}`);
    } else all.forEach((v, i) => assert.strictEqual(v, rule[q.family](q.p, i), `${q.family} term ${i}`));
    assert.ok(all.every(Number.isInteger), "whole numbers");
    // the puzzle's own family fits, and every family that fits gives the same answer
    assert.strictEqual(P.NEXT[q.family](q.shown), q.answer);
    assert.deepStrictEqual(P.nextTerms(q.shown), [q.answer], `${q.shown}: one answer under every family`);
    // options: 4, all different, exactly one valid
    assert.strictEqual(q.options.length, 4);
    assert.strictEqual(new Set(q.options.map((o) => o.value)).size, 4, "no duplicate options");
    assert.strictEqual(q.options.filter((o) => o.correct).length, 1);
    assert.strictEqual(q.options.find((o) => o.correct).value, q.answer);
    const valid = q.options.filter((o) => P.FAMILIES.some((f) => P.NEXT[f](q.shown.concat([o.value])) !== null));
    assert.strictEqual(valid.length, 1, `${q.shown}: exactly one option continues the sequence (${q.options.map((o) => o.value)})`);
    assert.ok(P.explain(q).length >= 3);
    assert.ok(q.options.every((o) => Number.isInteger(o.value)));
  }
}

/* ---------- XP ---------- */
assert.deepStrictEqual(XP, { perCorrect: 3 });
assert.strictEqual(P.xpFor(7, XP), 21);

console.log(`Pattern: ${puzzles} generated puzzles follow their rule, each with exactly one valid option of 4`);
console.log("All Pattern Hunter tests passed ✅");
