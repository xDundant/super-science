// Run with:  node tests/target.test.js
// Hit the Target: every level can be won, the physics matches the textbook formulas,
// walls block shots, and the hit tolerance (hitRadius) works.
const assert = require("assert");
const G = require("../games/target.js");
const C = require("../games/data/target.js");
const XP = require("../xp/config.js").minigames["physics/target"];
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

assert.strictEqual(C.g, 9.8, "g = 9.8 m/s²");
assert.strictEqual(C.levels.length, 6, "6 levels");
assert.strictEqual(C.shots, 3, "3 shots per level");
assert.ok(C.hitRadius > 0 && C.hitRadius < 5, "hit radius is in the config");
assert.deepStrictEqual([C.angle.min, C.angle.max, C.speed.min, C.speed.max], [0, 90, 5, 40], "slider ranges");

/* ---------- The physics is the exact projectile path ---------- */
const flat = C.levels[0];
for (const [a, v] of [[45, 14], [30, 20], [60, 20], [15, 33]]) {
  const r = G.flight(flat, a, v, C);
  const range = (v * v * Math.sin(2 * a * Math.PI / 180)) / C.g;     // R = v² sin2θ / g
  const time = (2 * v * Math.sin(a * Math.PI / 180)) / C.g;          // T = 2v sinθ / g
  near(r.x, range, 1e-6, `range at ${a}°, ${v} m/s`);
  near(r.t, time, 1e-6, `flight time at ${a}°, ${v} m/s`);
  assert.strictEqual(r.face, "top");
}
// Complementary angles give the same range on flat ground (30° and 60°)
near(G.flight(flat, 30, 20, C).x, G.flight(flat, 60, 20, C).x, 1e-6, "30° and 60° same range");
// Max height check: at the top, vy = 0, so y = v² sin²θ / (2g)
const top = G.position(50, 20, (20 * Math.sin(50 * Math.PI / 180)) / C.g, C.g);
near(top.y, (400 * Math.sin(50 * Math.PI / 180) ** 2) / (2 * C.g), 1e-9, "max height");

/* ---------- Every level has a known shot (on the slider steps) that hits ---------- */
const onStep = (v, s) => Math.abs(v / s.step - Math.round(v / s.step)) < 1e-9 && v >= s.min && v <= s.max;
for (const L of C.levels) {
  const { angle, speed } = L.solution;
  assert.ok(onStep(angle, C.angle) && onStep(speed, C.speed), `${L.id}: solution is reachable with the sliders`);
  const r = G.flight(L, angle, speed, C);
  assert.ok(r.hit, `${L.id}: ${angle}° at ${speed} m/s should hit (missed by ${r.miss.toFixed(2)} m)`);
  // The target sits on top of one of the blocks
  assert.ok(L.blocks.some((b) => b.top === L.target.y && L.target.x - C.hitRadius >= b.x1 && L.target.x + C.hitRadius <= b.x2), `${L.id}: target sits on a surface`);
}
// The levels match the brief: flat near, flat far, raised, wall, lower ledge, farther + taller wall
const [l1, l2, l3, l4, l5, l6] = C.levels;
assert.ok(l1.target.y === 0 && l2.target.y === 0 && l2.target.x > l1.target.x, "1 and 2: flat ground, 2 is farther");
assert.ok(l3.target.y > 0, "3: raised platform");
assert.ok(l4.blocks.some((b) => b.wall), "4: has a wall");
assert.ok(l5.target.y < 0, "5: lower ledge");
const wall4 = l4.blocks.find((b) => b.wall), wall6 = l6.blocks.find((b) => b.wall);
assert.ok(wall6.top > wall4.top && l6.target.x > l4.target.x, "6: farther with a taller wall");

/* ---------- Wall clearance ---------- */
// A low, fast shot that WOULD reach the target on open ground hits the wall instead.
for (const L of [l4, l6]) {
  const wall = L.blocks.find((b) => b.wall);
  const open = { blocks: L.blocks.filter((b) => !b.wall), target: L.target };
  // Find a 25° speed that hits the target with the wall removed
  let v = null;
  for (let s = 50; s <= 400 && v === null; s++) if (G.flight(open, 25, s / 10, C).hit) v = s / 10;
  assert.ok(v !== null, `${L.id}: there is a 25° shot that hits with no wall`);
  const blocked = G.flight(L, 25, v, C);
  assert.ok(!blocked.hit, `${L.id}: the wall blocks that shot`);
  assert.strictEqual(blocked.block, wall, `${L.id}: it stops at the wall`);
  assert.strictEqual(blocked.face, "side", `${L.id}: it hits the wall's side`);
  near(blocked.x, wall.x1, 1e-6, `${L.id}: it stops at the wall's front face`);
  assert.ok(blocked.y < wall.top, `${L.id}: below the top of the wall`);
  // The solution clears the wall: its height above the wall's front face is more than the wall
  const { angle, speed } = L.solution;
  const a = (angle * Math.PI) / 180;
  const tAtWall = wall.x1 / (speed * Math.cos(a));
  assert.ok(G.position(angle, speed, tAtWall, C.g).y > wall.top, `${L.id}: the solution passes over the wall`);
  const tAfter = wall.x2 / (speed * Math.cos(a));
  assert.ok(G.position(angle, speed, tAfter, C.g).y > wall.top, `${L.id}: …and is still above it at the back face`);
}
// A ball that lands on top of a wall is not a hit
const onWall = { blocks: [{ x1: -10, x2: 300, top: 0 }, { x1: 20, x2: 22, top: 3, wall: true }], target: { x: 30, y: 0 } };
let vTop = null;
for (let s = 50; s <= 400 && vTop === null; s++) { const r = G.flight(onWall, 45, s / 10, C); if (r.face === "top" && r.block.wall) vTop = s / 10; }
assert.ok(vTop !== null && !G.flight(onWall, 45, vTop, C).hit, "landing on the wall top is not a hit");
// The platform side: a flat shot hits the side of the platform
const side = G.flight(l3, 10, 30, C);
assert.ok(side.face === "side" && !side.hit, "a flat shot hits the platform's side");
// The cliff: falling short lands on the clifftop (not a hit)
const short = G.flight(l5, 45, 8, C);
assert.ok(short.y === 0 && !short.hit && short.x < 14, "falling short lands on the clifftop");

/* ---------- Hit tolerance ---------- */
const R = C.hitRadius;
const land = (x, y = 0, face = "top") => G.judge(flat, { x, y, face }, C).hit;
assert.ok(land(flat.target.x), "dead centre is a hit");
assert.ok(land(flat.target.x + R - 0.001) && land(flat.target.x - R + 0.001), "just inside the radius is a hit");
assert.ok(land(flat.target.x + R) && land(flat.target.x - R), "exactly on the edge is a hit");
assert.ok(!land(flat.target.x + R + 0.001) && !land(flat.target.x - R - 0.001), "just outside is a miss");
assert.ok(!land(flat.target.x, 0, "side"), "hitting a side is never a hit");
assert.ok(!G.judge(l3, { x: l3.target.x, y: 0, face: "top" }, C).hit, "under the platform (wrong height) is a miss");
// With real shots: find the edge speeds at 45° and check just inside/outside
const at45 = (v) => G.flight(flat, 45, v, C);
const edge = (lo, hi, wantHitAtLo) => { for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (at45(m).hit === wantHitAtLo) lo = m; else hi = m; } return lo; };
const vFar = edge(14, 16, true);  // highest speed that still hits
near(at45(vFar).x, flat.target.x + R, 1e-4, "far edge lands at centre + radius");
assert.ok(!at45(vFar + 0.01).hit, "a bit faster than the far edge misses");
const vNear = edge(14, 12, true); // lowest speed that still hits
near(at45(vNear).x, flat.target.x - R, 1e-4, "near edge lands at centre − radius");
assert.ok(!at45(vNear - 0.01).hit, "a bit slower than the near edge misses");

/* ---------- Stars and XP ---------- */
assert.deepStrictEqual([1, 2, 3, 0].map((n) => G.starsFor(n, 3)), [3, 2, 1, 0], "1 shot = 3 stars … missed all = 0");
assert.deepStrictEqual(XP, { perClear: 4, oneShotBonus: 2 });
assert.strictEqual(G.xpFor([3, 2, 1, 0, 3, 3], XP, 3), 5 * 4 + 3 * 2, "+4 per clear, +2 per 1-shot clear");
assert.strictEqual(G.xpFor([3, 3, 3, 3, 3, 3], XP, 3), 36, "perfect game = 36 XP");
assert.strictEqual(G.missText(G.flight(flat, 45, 12, C), flat).endsWith("too short"), true);
assert.strictEqual(G.missText(G.flight(flat, 45, 17, C), flat).endsWith("too far"), true);
[0, 6, 12, 18].forEach((n) => assert.ok(G.message(n, 18).length > 5));

console.log(`Hit the Target: 6 levels all winnable, hit radius ${R} m, walls block low shots`);
console.log("All Hit the Target tests passed ✅");
