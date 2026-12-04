// Run with:  node tests/orbit.test.js
// Orbit Launcher: v = √(GM/r) gives a circle, √2 × that is the escape boundary, energy is conserved by
// the velocity Verlet integrator, every level can be cleared, and the XP rules.
const assert = require("assert");
const G = require("../games/orbit.js");
const C = require("../games/data/orbit.js");
const XP = require("../xp/config.js").minigames["physics/orbit"];
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

assert.deepStrictEqual([C.GM, C.r0], [1, 1], "scaled units: GM = 1, start radius 1");
assert.strictEqual(C.levels.length, 4, "4 levels");
const vc = G.circularSpeed(C), ve = G.escapeSpeed(C);
near(vc, 1, 1e-12, "circular speed √(GM/r) = 1 in scaled units");
near(ve, Math.SQRT2 * vc, 1e-12, "escape speed = √2 × circular speed");

/* ---------- Circular speed gives a circle ---------- */
const circle = G.simulate(vc, C);
assert.strictEqual(circle.kind, "orbit");
assert.ok(circle.measured, "a full lap was simulated");
near(circle.rmin, 1, 1e-4, "circle: closest distance stays 1");
near(circle.rmax, 1, 1e-4, "circle: farthest distance stays 1");
assert.ok(circle.e < 1e-4, `circle: eccentricity ≈ 0 (got ${circle.e})`);
near(circle.t, 2 * Math.PI, 0.01, "one lap of a circular orbit takes 2π (scaled time)");
for (const p of circle.samples) near(p.speed, 1, 1e-4, "circle: speed stays √(GM/r)");

/* ---------- √2 × circular speed is the escape boundary ---------- */
// Just below: bound (negative energy), and with a big enough window it really comes back round
const below = G.simulate(0.99 * ve, C, { viewRadius: 1e6, maxTime: 2000 });
assert.ok(below.E0 < 0, "just below escape speed: energy < 0");
assert.strictEqual(below.kind, "orbit", "just below escape speed: it completes an orbit and comes back");
assert.ok(below.measured);
const a = 1 / (2 / C.r0 - (0.99 * ve) ** 2 / C.GM);   // vis-viva: semi-major axis
near(below.rmax, 2 * a - 1, 0.05 * (2 * a - 1), "farthest point = 2a − r0 from vis-viva");
// Just above: unbound. It keeps moving outward forever (checked out to r = 200)
const above = G.simulate(1.01 * ve, C, { viewRadius: 200, maxTime: 5000 });
assert.ok(above.E0 > 0, "just above escape speed: energy > 0");
assert.strictEqual(above.kind, "escape");
assert.ok(above.x * above.vx + above.y * above.vy > 0, "still moving outward when it reaches r = 200");
assert.ok(Math.hypot(above.x, above.y) >= 200);
// On the slider (step 0.01): 1.41 stays bound, 1.42 escapes
assert.strictEqual(G.simulate(1.41, C).kind, "orbit");
assert.strictEqual(G.simulate(1.42, C).kind, "escape");

/* ---------- Energy is conserved (within tolerance) ---------- */
for (const v of [0.6, 0.8, 1.0, 1.2, 1.35, 1.6]) {
  const r = G.simulate(v, C, { viewRadius: 50, maxTime: 200 });
  assert.ok(r.drift < 1e-5, `energy drift at v = ${v}: ${r.drift}`);
  near(G.energy(r.x, r.y, r.vx, r.vy, C.GM), r.E0, 1e-5, `final energy at v = ${v}`);
  // Angular momentum is conserved too (gravity points at the centre)
  near(r.x * r.vy - r.y * r.vx, C.r0 * v, 1e-6, `angular momentum at v = ${v}`);
}
// Simulated orbits match Kepler's exact shape
for (const v of [0.8, 0.9, 1.1, 1.2]) {
  const r = G.simulate(v, C), el = G.elements(C.r0, 0, 0, v, C.GM);
  near(r.rmin, el.rmin, 2e-4, `closest point at v = ${v}`);
  near(r.rmax, el.rmax, 2e-4, `farthest point at v = ${v}`);
  near(r.e, Math.abs(v * v - 1), 2e-4, `eccentricity |v² − 1| at v = ${v}`);
}

/* ---------- Crashing ---------- */
const vg = G.grazeSpeed(C);
near(vg, Math.sqrt(0.6 / 1.3), 1e-12, "graze speed for a planet of radius 0.3");
assert.strictEqual(G.simulate(vg - 0.01, C).kind, "crash", "just under the graze speed: hits");
assert.strictEqual(G.simulate(vg + 0.01, C).kind, "orbit", "just over: misses");
assert.ok(G.simulate(vg - 0.01, C).samples.every((p) => Number.isFinite(p.x)));

/* ---------- Every level can be cleared with its stored solution (and is not trivial) ---------- */
for (const level of C.levels) {
  const v = level.solution;
  assert.ok(v >= C.speed.min && v <= C.speed.max, `${level.id}: solution is on the slider`);
  const j = G.judge(level, G.simulate(v, C), v, C);
  assert.ok(j.pass, `${level.id}: stored solution ${v} clears it`);
  assert.ok(j.lines.length > 0, `${level.id}: there is an explanation`);
}
const L = Object.fromEntries(C.levels.map((l) => [l.id, l]));
const pass = (id, v) => G.judge(L[id], G.simulate(v, C), v, C).pass;
assert.ok(!pass("circle", 0.9) && pass("circle", 0.98) && pass("circle", 1.02) && !pass("circle", 1.05), "circle: e < 0.05 means about 0.975–1.025");
assert.ok(!pass("stretch", 1.1) && pass("stretch", 1.14) && pass("stretch", 1.41) && !pass("stretch", 1.42), "stretch: reach 1.8, don't escape");
assert.ok(!pass("escape", 1.41) && pass("escape", 1.42) && pass("escape", 1.8), "escape from √2");
assert.ok(!pass("graze", 0.5) && pass("graze", 0.63) && pass("graze", 0.67) && !pass("graze", 0.69), "graze: crash within 0.05 of the graze speed");

/* ---------- Scoring and XP ---------- */
assert.deepStrictEqual([1, 2, 3, 4].map((t) => G.starsFor(t, 3)), [3, 2, 1, 0]);
assert.deepStrictEqual(XP, { perClear: 4, firstTryBonus: 2 });
assert.strictEqual(G.xpFor([3, 3, 3, 3], XP), 24, "all first try: 4 × (4 + 2)");
assert.strictEqual(G.xpFor([3, 1, 0, 2], XP), 4 + 2 + 4 + 4);

console.log(`Orbit: circular ${vc.toFixed(3)}, escape ${ve.toFixed(4)}, graze ${vg.toFixed(4)} (scaled units); energy drift < 1e-5`);
console.log("All Orbit Launcher tests passed ✅");
