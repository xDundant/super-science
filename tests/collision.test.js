// Run with:  node tests/collision.test.js
// Collision Predictor: momentum is conserved in both kinds of collision, kinetic energy is conserved in
// elastic ones, the sticky formula v = (mA uA + mB uB)/(mA + mB), the elastic formulas for unequal masses,
// the step-by-step simulation lands on those formulas, and the scoring / XP rules.
const assert = require("assert");
const G = require("../games/collision.js");
const C = require("../games/data/collision.js");
const XP = require("../xp/config.js").minigames["physics/collision"];
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const P = (mA, vA, mB, vB) => G.momentum(mA, vA) + G.momentum(mB, vB);
const KE = (mA, vA, mB, vB) => G.kinetic(mA, vA) + G.kinetic(mB, vB);

assert.strictEqual(C.rounds.length, 8, "8 rounds");
assert.deepStrictEqual(C.rounds.map((r) => r.type), ["stick", "stick", "stick", "elastic", "elastic", "elastic", "stick", "elastic"], "sticky first, then elastic, then mixed");

/* ---------- Sticky (perfectly inelastic): the common velocity ---------- */
near(G.stickVelocity(2, 3, 1, 0), 2, 1e-12, "2 kg at 3 m/s sticks to 1 kg at rest: (6 + 0)/3 = 2 m/s");
near(G.stickVelocity(1, 3, 4, -2), -1, 1e-12, "head-on: (3 − 8)/5 = −1 m/s");
for (const [mA, uA, mB, uB] of [[2, 3, 1, 0], [1, 4, 3, 0], [2, 3, 2, -1], [1.5, 2.2, 0.7, -3.1]]) {
  const v = G.stickVelocity(mA, uA, mB, uB);
  near(P(mA, v, mB, v), P(mA, uA, mB, uB), 1e-12, "sticky: momentum conserved");
  assert.ok(KE(mA, v, mB, v) < KE(mA, uA, mB, uB), "sticky: kinetic energy is lost");
}

/* ---------- Elastic: the formulas for unequal masses ---------- */
const [a1, b1] = G.elasticVelocities(1, 3, 2, 0);
near(a1, -1, 1e-12, "1 kg at 3 m/s hits 2 kg at rest: light cart bounces back at −1 m/s"); near(b1, 2, 1e-12, "heavy cart leaves at 2 m/s");
const [a2, b2] = G.elasticVelocities(3, 2, 1, 0);
near(a2, 1, 1e-12, "3 kg at 2 m/s hits 1 kg at rest: heavy cart slows to 1 m/s"); near(b2, 3, 1e-12, "light cart leaves at 3 m/s");
const [a3, b3] = G.elasticVelocities(1, 3, 1, 0);
near(a3, 0, 1e-12, "equal masses: the moving cart stops"); near(b3, 3, 1e-12, "...and the other takes its velocity");
for (const [mA, uA, mB, uB] of [[1, 3, 2, 0], [3, 2, 1, -2], [1.5, 2.2, 0.7, -3.1], [5, 1, 0.5, -4]]) {
  const [vA, vB] = G.elasticVelocities(mA, uA, mB, uB);
  near(P(mA, vA, mB, vB), P(mA, uA, mB, uB), 1e-12, "elastic: momentum conserved");
  near(KE(mA, vA, mB, vB), KE(mA, uA, mB, uB), 1e-12, "elastic: kinetic energy conserved");
  near(vB - vA, -(uB - uA), 1e-12, "elastic: they separate as fast as they approached");
}

/* ---------- The step-by-step simulation obeys the same laws ---------- */
for (const round of C.rounds) {
  const { A, B } = round, res = G.simulate(round, C), [eA, eB] = G.exact(round);
  const tag = `round ${C.rounds.indexOf(round) + 1} (${round.type})`;
  assert.ok(res.tTouch > 0 && res.tEnd > res.tTouch, `${tag}: the carts collide on screen`);
  near(res.tTouch, C.meet, 0.02, `${tag}: they touch about ${C.meet} s in`);
  near(P(A.m, res.vA, B.m, res.vB), P(A.m, A.u, B.m, B.u), 1e-9, `${tag}: simulated momentum conserved`);
  for (const s of res.samples) near(P(A.m, s.vA, B.m, s.vB), P(A.m, A.u, B.m, B.u), 1e-9, `${tag}: momentum conserved at every moment`);
  near(res.vA, eA, 1e-3, `${tag}: simulated cart A matches the formula`);
  near(res.vB, eB, 1e-3, `${tag}: simulated cart B matches the formula`);
  const k0 = KE(A.m, A.u, B.m, B.u), k1 = KE(A.m, res.vA, B.m, res.vB);
  if (round.type === "elastic") near(k1, k0, 1e-3 * k0, `${tag}: simulated kinetic energy conserved`);
  else { near(res.vA, res.vB, 1e-12, `${tag}: they leave together`); assert.ok(k1 < k0, `${tag}: kinetic energy lost`); }
  // Every answer is reachable on the sliders
  for (const v of [eA, eB]) assert.ok(v >= C.guess.min && v <= C.guess.max && Math.abs(v * 10 - Math.round(v * 10)) < 1e-9, `${tag}: answer ${v} is on the slider`);
  // Both carts start on the track and don't overlap
  const [xA, xB] = G.startPositions(round, C);
  assert.ok(xA - res.wA / 2 > 0 && xB + res.wB / 2 < C.track && xA + res.wA / 2 < xB - res.wB / 2, `${tag}: sensible start`);
}

/* ---------- Scoring and XP ---------- */
const r5 = C.rounds[4]; // answers −1 and 2; fastest speed in the round is 3
near(G.speedScale(r5, [-1, 2]), 3, 1e-12, "scale = fastest speed before or after");
near(G.guessError(r5, [-1, 2], [-1, 2]), 0, 1e-12, "perfect guess: 0 error");
near(G.guessError(r5, [-0.7, 2.1], [-1, 2]), 0.1, 1e-12, "worse cart off by 0.3 of 3 = 10 %");
assert.deepStrictEqual([0, 0.1, 0.2, 0.25, 0.4, 0.6].map((e) => G.starsFor(e, C.close)), [3, 3, 2, 2, 1, 0]);
assert.deepStrictEqual(XP, { within10: 3, within25: 1 });
assert.strictEqual(G.xpFor([0.05, 0.1, 0.2, 0.3], XP), 3 + 3 + 1 + 0);

console.log("Collision: momentum conserved in all 8 simulated rounds; elastic KE conserved; formulas match");
console.log("All Collision Predictor tests passed ✅");
