// Run with:  node tests/slope.test.js
// Slope Detective: each derivative matches a numerical difference quotient, the sign and zero cases are
// right, the rounds are well mixed, tangent angles and angle errors are measured correctly, and XP.
const assert = require("assert");
const S = require("../games/slope.js");
const K = require("../games/kit.js");
const D = require("../games/data/slope.js");
const XP = require("../xp/config.js").minigames["maths/slope"];
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

assert.deepStrictEqual(Object.keys(S.CURVES).sort(), ["cubic", "exp", "ln", "sin", "x2"]);

/* ---------- Derivatives match the difference quotient (f(x+h) − f(x−h)) / 2h ---------- */
for (const [id, C] of Object.entries(S.CURVES)) {
  const xs = id === "ln" ? [0.2, 0.5, 1, 2, 3.7] : [-2.3, -1, -0.4, 0, 0.7, 1.5, 2.9];
  for (const x of xs) {
    const h = 1e-5, q = (C.f(x + h) - C.f(x - h)) / (2 * h);
    near(C.d(x), q, 1e-6 * Math.max(1, Math.abs(q)), `${id}: f'(${x})`);
  }
}

/* ---------- Sign and zero cases ---------- */
const sign = (c, v) => S.signOf(c, S.point(v).x);
assert.strictEqual(sign("x2", 0), "zero", "x² is flat at 0");
assert.strictEqual(sign("x2", -1.5), "negative");
assert.strictEqual(sign("x2", 1), "positive");
assert.strictEqual(sign("sin", "pi/2"), "zero", "sin x peaks at π/2 (cos(π/2) = 0, even though the computer gets 6e-17)");
assert.strictEqual(sign("sin", "3pi/2"), "zero", "sin x bottoms out at 3π/2");
assert.strictEqual(sign("sin", "pi"), "negative");
assert.strictEqual(sign("sin", "pi/4"), "positive");
assert.strictEqual(sign("cubic", -1), "zero", "x³ − 3x turns at x = −1");
assert.strictEqual(sign("cubic", 1), "zero", "...and at x = 1");
assert.strictEqual(sign("cubic", 0), "negative", "falling between the turns");
assert.strictEqual(sign("cubic", 1.5), "positive");
for (const x of [-3, -1, 0, 1, 1.6]) assert.strictEqual(S.signOf("exp", x), "positive", "eˣ always rises");
for (const x of [0.1, 1, 4]) assert.strictEqual(S.signOf("ln", x), "positive", "ln x always rises");
// Every listed point gives a definite, correct answer
for (const [c, cfg] of Object.entries(D.curves)) {
  for (const v of cfg.signPts) {
    const x = S.point(v).x, d = S.CURVES[c].d(x);
    const expected = Math.abs(d) < 1e-9 ? "zero" : d > 0 ? "positive" : "negative";
    assert.strictEqual(S.signOf(c, x), expected);
    assert.ok(Math.abs(d) < 1e-12 || Math.abs(d) > 0.2, `${c} at ${v}: either exactly flat or clearly sloped (|f'| = ${Math.abs(d)})`);
  }
  for (const v of cfg.tangentPts) {
    const x = S.point(v).x, a = S.tangentAngle(c, x);
    assert.ok(Math.abs(a) <= D.angle.max - 5, `${c} at ${v}: tangent ${a.toFixed(1)}° fits on the slider`);
    assert.ok(x >= cfg.view.x[0] && x <= cfg.view.x[1], `${c} at ${v}: in view`);
    assert.ok(S.CURVES[c].f(x) >= cfg.view.y[0] && S.CURVES[c].f(x) <= cfg.view.y[1], `${c} at ${v}: point in view`);
  }
}
// π parsing
near(S.point("3pi/2").x, 1.5 * Math.PI, 1e-15, "3π/2"); assert.strictEqual(S.point("pi").text, "π"); assert.strictEqual(S.point("5pi/6").text, "5π/6");

/* ---------- Angles ---------- */
near(S.tangentAngle("x2", 0.5), 45, 1e-12, "slope 1 → 45°");
near(S.tangentAngle("sin", Math.PI), -45, 1e-12, "slope −1 → −45°");
assert.strictEqual(S.angleError(10, 13), 3);
assert.strictEqual(S.angleError(80, -80), 20, "lines at 80° and −80° are only 20° apart");
assert.deepStrictEqual([0, 5, 5.1, 12, 12.1, 40].map((e) => S.marksFor(e, D.close)), [3, 3, 1, 1, 0, 0]);

/* ---------- Rounds ---------- */
for (let seed = 1; seed <= 300; seed++) {
  const rs = S.makeRounds(K.rng(seed));
  assert.strictEqual(rs.length, 10);
  const signs = rs.filter((r) => r.type === "sign"), tans = rs.filter((r) => r.type === "tangent");
  assert.strictEqual(signs.length, 5); assert.strictEqual(tans.length, 5);
  assert.deepStrictEqual(rs.slice(0, 5).map((r) => r.type), Array(5).fill("sign"), "sign rounds come first");
  assert.strictEqual(new Set(signs.map((r) => r.answer)).size, 3, "positive, negative and zero all appear");
  assert.strictEqual(new Set(signs.map((r) => r.curve + r.x)).size, 5, "no repeated sign question");
  assert.strictEqual(new Set(tans.map((r) => r.curve)).size, 5, "each curve gets one tangent round");
  for (const r of rs) assert.ok(S.explain(r).length >= 3);
}

/* ---------- XP ---------- */
assert.deepStrictEqual(XP, { perCorrect: 3, perClose: 1 });

console.log("Slope: 5 derivatives match difference quotients; zero cases at x² (0), sin (π/2, 3π/2), x³ − 3x (±1)");
console.log("All Slope Detective tests passed ✅");
