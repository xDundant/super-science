// Run with:  node tests/charges.test.js
// Charge Steering: Coulomb's law F = kqQ/r² (scaled units), like charges repel, opposite charges attract,
// the force falls off as 1/r², every level's stored solution really reaches the goal, and the XP rules.
const assert = require("assert");
const G = require("../games/charges.js");
const C = require("../games/data/charges.js");
const XP = require("../xp/config.js").minigames["physics/charges"];
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

assert.deepStrictEqual([C.k, C.particle.q, C.particle.m], [1, 1, 1], "scaled units: k = 1, q = +1, m = 1");
assert.strictEqual(C.levels.length, 6, "6 levels");

/* ---------- Like charges repel, opposite charges attract ---------- */
// Particle at (3, 2), a charge at (1, 2): the particle is to the right of it
const P = [3, 2], c = [1, 2];
const [fxLike, fyLike] = G.coulomb(P, 1, c, 1, 1);
assert.ok(fxLike > 0, "like charges: pushed away (to the right)");
near(fyLike, 0, 1e-12, "like charges: force along the line joining them");
const [fxOpp] = G.coulomb(P, 1, c, -1, 1);
assert.ok(fxOpp < 0, "opposite charges: pulled towards (to the left)");
near(fxOpp, -fxLike, 1e-12, "same size, opposite direction");
near(fxLike, 1 / 4, 1e-12, "F = kqQ/r² = 1·1·1/2² = 0.25");
// Diagonal: the force points straight along the line from the charge to the particle
const [dx, dy] = G.coulomb([4, 5], 1, [1, 1], 1, 1);
near(Math.hypot(dx, dy), 1 / 25, 1e-12, "r = 5: |F| = 1/25");
near(dx / dy, 3 / 4, 1e-12, "direction is along (3, 4)");

/* ---------- Force scales as 1/r² ---------- */
for (const r of [0.5, 1, 2, 3, 4.5]) {
  const [f] = G.coulomb([1 + r, 3], 1, [1, 3], 1, 1);
  near(f * r * r, 1, 1e-12, `F × r² stays k q Q at r = ${r}`);
}
const [f1] = G.coulomb([2, 0], 1, [0, 0], 1, 1), [f2] = G.coulomb([4, 0], 1, [0, 0], 1, 1);
near(f1 / f2, 4, 1e-12, "double the distance → a quarter of the force");
// Forces from several charges add up (superposition)
const two = [{ x: 1, y: 1, Q: 1 }, { x: 5, y: 4, Q: -1 }];
const net = G.netForce([3, 3], two, C);
const a = G.coulomb([3, 3], 1, [1, 1], 1, 1), b = G.coulomb([3, 3], 1, [5, 4], -1, 1);
near(net[0], a[0] + b[0], 1e-12, "net force x = sum"); near(net[1], a[1] + b[1], 1e-12, "net force y = sum");

/* ---------- The simulated particle obeys the force ---------- */
// One repelling charge straight below the start line: the particle must curve upwards
const L0 = { ...C.levels[0], walls: [] };
const up = G.simulate(L0, [{ x: 2, y: 2, Q: 1 }], C);
assert.ok(up.samples[up.samples.length - 1].y > L0.startY, "a + charge below pushes it up");
const down = G.simulate(L0, [{ x: 2, y: 2, Q: -1 }], C);
assert.ok(down.samples.some((p) => p.y < L0.startY - 0.05), "a − charge below pulls it down");
// With no charges it flies straight on at constant speed
const straight = G.simulate(L0, [], C);
assert.ok(straight.samples.every((p) => Math.abs(p.y - L0.startY) < 1e-9), "no charges: straight line");

/* ---------- Every level's stored solution reaches the goal ---------- */
for (const level of C.levels) {
  const sol = level.solution;
  assert.ok(sol.length >= 1 && sol.length <= level.limit, `${level.id}: solution uses 1..${level.limit} charges`);
  for (const q of sol) {
    assert.ok(q.Q === 1 || q.Q === -1, `${level.id}: charges are ±1`);
    assert.ok(G.canPlace(level, q.x, q.y, C), `${level.id}: (${q.x}, ${q.y}) is a spot you can tap`);
  }
  const run = G.simulate(level, sol, C);
  assert.strictEqual(run.outcome, "goal", `${level.id}: stored solution reaches the goal (got ${run.outcome})`);
  const end = run.samples[run.samples.length - 1];
  assert.ok(Math.hypot(end.x - level.goal.x, end.y - level.goal.y) <= level.goal.r + 1e-9, `${level.id}: ends inside the goal circle`);
  // ...and the level is not free: with no charges you miss
  assert.notStrictEqual(G.simulate(level, [], C).outcome, "goal", `${level.id}: needs at least one charge`);
}
assert.deepStrictEqual(C.levels.map((l) => l.limit), [1, 2, 2, 3, 3, 4], "charge limits from 1 to 4");

/* ---------- Scoring and XP ---------- */
assert.deepStrictEqual(XP, { perClear: 4, fewerBonus: 2 });
assert.strictEqual(G.xpFor([{ cleared: true, used: 1, limit: 1 }], XP), 4, "used the full limit: +4");
assert.strictEqual(G.xpFor([{ cleared: true, used: 1, limit: 3 }], XP), 6, "fewer than the limit: +4 +2");
assert.strictEqual(G.xpFor([{ cleared: false, used: 1, limit: 3 }], XP), 0, "not cleared: nothing");

console.log("Charge Steering: Coulomb 1/r² checked, all 6 stored solutions reach the goal");
console.log("All Charge Steering tests passed ✅");
