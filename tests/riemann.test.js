// Run with:  node tests/riemann.test.js
// Riemann Hunter: the sums match a brute-force rectangle count, estimates converge to the exact area as n
// grows, the exact areas are right, every level has a computed fewest-strips answer on the slider, and XP.
const assert = require("assert");
const R = require("../games/riemann.js");
const D = require("../games/data/riemann.js");
const XP = require("../xp/config.js").minigames["maths/riemann"];
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

assert.strictEqual(D.levels.length, 5, "5 levels");
assert.deepStrictEqual(D.levels.map((l) => l.tol), [0.02, 0.015, 0.01, 0.0075, 0.005], "tolerance tightens from 2 % to 0.5 %");

/* ---------- Exact areas ---------- */
const expected = [9, 2, 1, Math.E - 1, 4];
D.levels.forEach((l, i) => near(R.exactArea(l), expected[i], 1e-12, `${l.fn}: exact area`));
// ...and they agree with a very fine numerical integral (Simpson's rule, independent of the game code)
for (const l of D.levels) {
  const f = R.FUNCS[l.fn].f, a = R.num(l.a), b = R.num(l.b), n = 2000, h = (b - a) / n;
  let s = f(a) + f(b);
  for (let k = 1; k < n; k++) s += (k % 2 ? 4 : 2) * f(a + k * h);
  near(s * h / 3, R.exactArea(l), 1e-9, `${l.fn}: antiderivative agrees with Simpson's rule`);
}

/* ---------- Sums match brute force ---------- */
for (const l of D.levels) {
  const f = R.FUNCS[l.fn].f, a = R.num(l.a), b = R.num(l.b);
  for (const n of [1, 2, 3, 7, 25, 100]) {
    // brute force: list the strips' edges, then add width × height one rectangle at a time
    const edges = Array.from({ length: n + 1 }, (_, k) => a + ((b - a) * k) / n);
    let left = 0, right = 0, mid = 0;
    for (let k = 0; k < n; k++) {
      const w = edges[k + 1] - edges[k];
      left += w * f(edges[k]); right += w * f(edges[k + 1]); mid += w * f((edges[k] + edges[k + 1]) / 2);
    }
    near(R.riemann(l, "left", n), left, 1e-9, `${l.fn} left n=${n}`);
    near(R.riemann(l, "right", n), right, 1e-9, `${l.fn} right n=${n}`);
    near(R.riemann(l, "mid", n), mid, 1e-9, `${l.fn} midpoint n=${n}`);
  }
}
// A hand-checked case: x² on [0, 3], n = 3, left = 1·(0 + 1 + 4) = 5, right = 1·(1 + 4 + 9) = 14, mid = 0.25 + 2.25 + 6.25 = 8.75
const L0 = D.levels[0];
near(R.riemann(L0, "left", 3), 5, 1e-12, "left"); near(R.riemann(L0, "right", 3), 14, 1e-12, "right"); near(R.riemann(L0, "mid", 3), 8.75, 1e-12, "mid");

/* ---------- Estimates converge as n grows ---------- */
for (const l of D.levels) {
  for (const rule of R.RULES) {
    let prev = Infinity;
    for (const n of [2, 4, 8, 16, 32, 64, 128, 256]) {
      const e = R.relError(l, rule, n);
      assert.ok(e < prev, `${l.fn} ${rule}: error shrinks as n doubles (n=${n})`);
      prev = e;
    }
    assert.ok(R.relError(l, rule, 10000) < 1e-3, `${l.fn} ${rule}: very close for huge n`);
  }
  // Midpoint error falls ~4× per doubling (∝ 1/n²); left ~2× (∝ 1/n), except sin where left = trapezoid
  const ratio = R.relError(l, "mid", 50) / R.relError(l, "mid", 100);
  near(ratio, 4, 0.05, `${l.fn}: midpoint error ∝ 1/n²`);
}

/* ---------- Every level has a computed fewest-strips answer ---------- */
for (const l of D.levels) {
  const best = R.bestStrips(l);
  assert.ok(Number.isInteger(best) && best >= 1 && best <= D.n.max, `${l.fn}: fewest strips ${best} is on the slider`);
  const rule = R.RULES.find((r) => R.within(l, r, best));
  assert.ok(rule, `${l.fn}: n = ${best} works with some rule`);
  for (const r of R.RULES) for (let n = 1; n < best; n++) assert.ok(!R.within(l, r, n), `${l.fn}: n = ${n} is too few with ${r}`);
  assert.strictEqual(R.starsFor(l, rule, best), 3);
  assert.strictEqual(R.starsFor(l, rule, 2 * best), 2);
  assert.ok(best > 1, `${l.fn}: one strip isn't enough (not trivial)`);
}
assert.deepStrictEqual(D.levels.map((l) => R.minStrips(l, "mid")), [4, 6, 4, 3, 10], "midpoint fewest strips per level");
assert.strictEqual(R.minStrips(D.levels[4], "left", D.n.max), null, "x³ to 0.5 % with left edges needs more than 100 strips");

/* ---------- XP ---------- */
assert.deepStrictEqual(XP, { perClear: 4 });
assert.strictEqual(R.xpFor([3, 2, 0, 1, 3], XP), 16);

console.log(`Riemann: fewest strips per level ${D.levels.map((l) => R.bestStrips(l)).join(", ")}; sums match brute force; converge`);
console.log("All Riemann Hunter tests passed ✅");
