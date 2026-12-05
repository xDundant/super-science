// Run with:  node tests/exponential.test.js
// Exponential Escape: every answer is computed from the formulas (2^n, compound growth (1 + r)^t, doubling
// time = ln 2 / ln(1 + r)) and checked here against independent working (repeated doubling / multiplying in a
// loop), "which is bigger" times are never close calls, the log slider can reach every answer within 10 %,
// rounds are well mixed, and XP.
const assert = require("assert");
const X = require("../games/exponential.js");
const K = require("../games/kit.js");
const D = require("../games/data/exponential.js");
const XP = require("../xp/config.js").minigames["maths/exponential"];
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

assert.strictEqual(D.rounds.length, 8, "8 rounds");
assert.strictEqual(D.tolerance, 0.1, "estimates within 10 %");

/* ---------- The headline answers from the brief ---------- */
const byId = Object.fromEntries(D.estimate.map((q) => [q.id, q]));
near(X.answerOf(byId.billion), 29.897, 1e-3, "doublings from 1 to a billion ≈ 30");
assert.strictEqual(X.answerOf(byId.lily), 47, "lily pond full on day 48 → half on day 47");
near(Math.pow(2, 47 - 48), 0.5, 0, "…because 2^(47 − 48) of the pond = 1/2");
assert.strictEqual(X.answerOf(byId.chess), 21, "2^20 = 1,048,576 is the first square past a million");
near(X.answerOf(byId.savings7), Math.LN2 / Math.log(1.07), 1e-12, "doubling time = ln 2 / ln(1 + r)");
near(X.answerOf(byId.savings7), 10.2448, 1e-4, "7 % a year doubles in about 10.24 years");
near(X.answerOf(byId.paper), 41.806, 1e-3, "0.1 mm doubled ~41.8 times reaches 384,400 km");

/* ---------- Every estimate, checked by brute force (multiply step by step) ---------- */
for (const q of D.estimate) {
  const ans = X.answerOf(q), c = X.curveOf(q);
  assert.ok(Number.isFinite(ans) && ans > 0, `${q.id}: answer ${ans}`);
  // the growth curve y0 · g^t hits the target level exactly at the answer (whole-number answers: first to reach it)
  if (q.kind === "firstSquare") {
    assert.ok(c.y0 * Math.pow(c.g, ans) >= q.target && c.y0 * Math.pow(c.g, ans - 1) < q.target, `${q.id}: first square to pass`);
  } else near(c.y0 * Math.pow(c.g, ans), c.target, 1e-9 * c.target, `${q.id}: curve reaches its target at the answer`);
  // brute force: keep multiplying by the growth per step and count how many steps until the target
  const perStep = { doublings: 2, halfDay: 2, firstSquare: 2, doublingTime: 1 + q.rate, growthTime: 1 + q.rate, doublingsTime: 2 }[q.kind];
  let v = { doublings: q.from, halfDay: 1, firstSquare: 1, doublingTime: 1, growthTime: 1, doublingsTime: q.from }[q.kind];
  const goal = { doublings: q.to, halfDay: Infinity, firstSquare: q.target, doublingTime: 2, growthTime: q.factor, doublingsTime: q.to }[q.kind];
  if (q.kind === "halfDay") {
    // go BACKWARDS from full: halve once per day
    let day = q.fullDay, cover = 1;
    while (cover > 0.5) { cover /= 2; day--; }
    assert.strictEqual(day, ans, "lily: halve once from full");
    continue;
  }
  let steps = 0;
  while (v < goal) { v *= perStep; steps++; }
  const whole = q.kind === "firstSquare" ? steps + 1 : steps; // square 1 holds 2^0
  const scale = q.kind === "doublingsTime" ? q.every : 1;
  if (q.kind === "firstSquare") assert.strictEqual(whole, ans, "chess: counted square by square");
  else assert.ok(ans / scale <= steps && ans / scale > steps - 1, `${q.id}: ${ans / scale} steps lies between ${steps - 1} and ${steps}`);
  // the slider covers the answer, and some slider position is within 10 %
  assert.ok(ans >= q.slider[0] && ans <= q.slider[1], `${q.id}: answer is on the slider`);
  let best = Infinity;
  for (let p = 0; p <= X.STEPS; p++) best = Math.min(best, Math.abs(X.guessOf(q, p) - ans) / ans);
  assert.ok(best <= 0.03, `${q.id}: the slider can get within 3 % (best ${best})`);
}

/* ---------- Compound growth and linear growth ---------- */
const savings = D.compare.find((s) => s.id === "savings");
let money = 100;
for (let y = 0; y < 10; y++) money *= 1.1; // 10 % a year, 10 times
near(X.expValue(savings.a, 10), money, 1e-9, "$100 at 10 % for 10 years = 100 × 1.1¹⁰");
near(X.expValue(savings.a, 10), 259.374, 1e-3, "≈ $259.37");
assert.strictEqual(X.linValue(savings.b, 10), 400, "$100 + $30 × 10 = $400");
const bact = D.compare.find((s) => s.id === "bacteria");
assert.strictEqual(X.expValue(bact.a, 60), 80, "10 bacteria doubling every 20 min: 3 doublings in an hour = 80");

/* ---------- "Which is bigger?" is never a close call, and the crossover is right ---------- */
for (const sc of D.compare) {
  assert.ok(sc.a.growth > 1 && sc.b.perStep > 0, `${sc.id}: A multiplies, B adds`);
  assert.deepStrictEqual(X.fairTimes(sc), sc.times, `${sc.id}: every listed time is a clear win (≥ ${D.fairGap}×)`);
  const winners = new Set(sc.times.map((T) => X.winner(sc, T)));
  assert.strictEqual(winners.size, 2, `${sc.id}: times on both sides of the crossover`);
  const c = X.crossover(sc);
  near(X.expValue(sc.a, c), X.linValue(sc.b, c), 1e-6 * X.linValue(sc.b, c), `${sc.id}: equal at the crossover`);
  for (const T of sc.times) assert.strictEqual(X.winner(sc, T), T > c ? "a" : "b", `${sc.id}: after the crossover the exponential wins`);
}

/* ---------- Rounds ---------- */
for (let seed = 1; seed <= 300; seed++) {
  const rs = X.makeRounds(K.rng(seed));
  assert.deepStrictEqual(rs.map((r) => r.type), D.rounds);
  const cs = rs.filter((r) => r.type === "compare");
  assert.strictEqual(new Set(cs.map((r) => r.sc.id)).size, 4, "4 different races");
  assert.strictEqual(new Set(cs.map((r) => X.winner(r.sc, r.T))).size, 2, "sometimes the straight line wins");
  assert.strictEqual(new Set(rs.filter((r) => r.type === "estimate").map((r) => r.q.id)).size, 4, "4 different estimates");
  for (const r of rs) assert.ok((r.type === "compare" ? X.explainCompare(r) : X.explainEstimate(r.q)).length >= 2);
}

/* ---------- 10 % rule and log slider ---------- */
assert.ok(X.isClose(33, 30) && X.isClose(27, 30) && !X.isClose(33.5, 30) && !X.isClose(26.5, 30));
near(X.fromPos(X.STEPS / 2, [1, 100]), 10, 1e-12, "halfway along a 1–100 log slider is 10");
assert.strictEqual(X.toPos(10, [1, 100]), X.STEPS / 2);

/* ---------- XP ---------- */
assert.deepStrictEqual(XP, { perCorrect: 3 });
assert.strictEqual(X.xpFor(6, XP), 18);

console.log(`Exponential: 1 → 1 billion in ${X.answerOf(byId.billion).toFixed(2)} doublings; lily pond half on day ${X.answerOf(byId.lily)}; 7 % doubles in ${X.answerOf(byId.savings7).toFixed(2)} years`);
console.log("All Exponential Escape tests passed ✅");
