// Run with:  node tests/refraction.test.js
// Laser Refraction: Snell's law (air → glass at 30° gives ≈ 19.47°), the critical angle glass → air ≈ 41.8°,
// total internal reflection beyond it (and not before), Fresnel reflectance adds up, the ray tracer obeys the
// same rules, every level can be cleared with its stored angle, and the XP rules.
const assert = require("assert");
const G = require("../games/refraction.js");
const C = require("../games/data/refraction.js");
const XP = require("../xp/config.js").minigames["physics/refraction"];
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const M = C.materials;

assert.deepStrictEqual([M.air, M.water, M.glass, M.diamond], [1.0, 1.33, 1.5, 2.42], "refractive indices");
assert.strictEqual(C.levels.length, 5, "5 levels");

/* ---------- Snell's law ---------- */
near(G.snell(M.air, M.glass, 30), 19.47, 0.005, "air → glass at 30° refracts to ≈ 19.47°");
near(G.snell(M.air, M.glass, 30), Math.asin(0.5 / 1.5) * 180 / Math.PI, 1e-12, "exactly asin(sin 30° / 1.5)");
near(G.snell(M.glass, M.air, 19.47122063449069), 30, 1e-9, "and back out again at 30° (reversible)");
near(G.snell(M.air, M.water, 0), 0, 1e-12, "head-on: no bending");
for (const [n1, n2] of [[1, 1.33], [1, 2.42], [1.33, 1.5], [1.5, 1]]) {
  for (const inc of [10, 25, 35]) {
    const ref = G.snell(n1, n2, inc);
    near(n1 * Math.sin(inc * Math.PI / 180), n2 * Math.sin(ref * Math.PI / 180), 1e-12, `n₁ sin θ₁ = n₂ sin θ₂ (${n1} → ${n2}, ${inc}°)`);
    assert.ok(n2 > n1 ? ref < inc : ref > inc, "into higher n bends towards the normal, into lower n away");
  }
}

/* ---------- Critical angle and total internal reflection ---------- */
near(G.criticalAngle(M.glass, M.air), 41.81, 0.005, "critical angle glass → air ≈ 41.8°");
near(G.criticalAngle(M.diamond, M.air), 24.41, 0.005, "diamond → air ≈ 24.4°");
near(G.criticalAngle(M.water, M.air), 48.75, 0.005, "water → air ≈ 48.8°");
assert.strictEqual(G.criticalAngle(M.air, M.glass), null, "no critical angle going into a higher n");
assert.ok(G.snell(M.glass, M.air, 41.5) !== null, "41.5°: still refracts");
near(G.snell(M.glass, M.air, 41.8), 89.0, 1, "41.8°: refracted beam skims along the surface");
assert.strictEqual(G.snell(M.glass, M.air, 41.9), null, "41.9°: total internal reflection");
assert.strictEqual(G.snell(M.glass, M.air, 60), null, "60°: total internal reflection");
assert.strictEqual(G.reflectance(M.glass, M.air, 45), 1, "TIR reflects everything");
assert.ok(G.snell(M.air, M.glass, 89.9) !== null, "never TIR going into glass");

/* ---------- Partial reflection (Fresnel) ---------- */
near(G.reflectance(M.air, M.glass, 0), 0.04, 1e-12, "head-on air → glass reflects ((1.5 − 1)/(1.5 + 1))² = 4 %");
near(G.reflectance(M.glass, M.air, 0), 0.04, 1e-12, "same going out");
assert.ok(G.reflectance(M.air, M.glass, 80) > G.reflectance(M.air, M.glass, 30), "more reflects at grazing angles");
assert.ok(G.reflectance(M.glass, M.air, 41.8) > 0.8 && G.reflectance(M.glass, M.air, 30) < 0.1, "reflection rises steeply just before the critical angle");

/* ---------- The ray tracer follows the same rules ---------- */
// A beam entering a horizontal-faced glass block from above at 30° to the normal
const slab = { laser: { x: 1, y: 5 }, shapes: [{ n: M.glass, pts: [[0, 1], [10, 1], [10, 3], [0, 3]] }], target: { x: 0, y: 0, r: 0 } };
const shot = G.trace(slab, -60, C); // 60° below horizontal = 30° from the vertical normal
near(shot.events[0].inc, 30, 1e-9, "incidence 30°");
near(shot.events[0].ref, 19.47, 0.005, "tracer refracts to 19.47°");
near(shot.events[1].ref, 30, 1e-9, "comes out of the far side at 30° again (parallel)");
const seg2 = shot.segs.find((s) => s.main && s.y1 === 3 && s.y2 < 3);
near(Math.atan2(seg2.x2 - seg2.x1, seg2.y1 - seg2.y2) * 180 / Math.PI, 19.47, 0.005, "the drawn beam really is at 19.47° inside");
// Light inside glass hitting the surface beyond the critical angle stays in (bright reflected beam)
const inGlass = { laser: { x: 1, y: 2 }, shapes: [{ n: M.glass, pts: [[0, 1], [10, 1], [10, 3], [0, 3]] }], target: { x: 0, y: 0, r: 0 } };
const trapped = G.trace(inGlass, 45, C); // 45° from the normal > 41.8°
assert.strictEqual(trapped.events[0].ref, null, "inside glass at 45°: total internal reflection");
assert.ok(trapped.segs.some((s) => s.kind === "tir" && s.I === 1), "the reflected beam keeps all the power");
const escapes = G.trace(inGlass, 50, C);   // 40° from the normal < 41.8°
assert.notStrictEqual(escapes.events[0].ref, null, "inside glass at 40°: it gets out");
// Power is shared, never created: what goes through + what reflects = what arrived
for (const e of shot.events) assert.ok(e.R > 0 && e.R < 1);
const total = (segsAfter) => segsAfter.reduce((a, s) => a + s.I, 0);
const firstHit = shot.events[0];
const after = shot.segs.filter((s) => Math.hypot(s.x1 - firstHit.x, s.y1 - firstHit.y) < 1e-9);
near(total(after), 1, 1e-9, "transmitted + reflected = 100 % at the first surface");

/* ---------- Every level can be cleared, and aiming straight at the target doesn't work ---------- */
for (const level of C.levels) {
  assert.ok(level.solution >= level.angle.min && level.solution <= level.angle.max, `${level.id}: solution is on the slider`);
  assert.ok(Math.abs(level.solution / C.angleStep - Math.round(level.solution / C.angleStep)) < 1e-9, `${level.id}: solution is a slider step`);
  const s = G.fire(level, level.solution, C);
  assert.ok(G.cleared(level, s), `${level.id}: stored solution ${level.solution}° clears it`);
  const naive = Math.atan2(level.target.y - level.laser.y, level.target.x - level.laser.x) * 180 / Math.PI;
  assert.ok(!G.cleared(level, G.fire(level, naive, C)), `${level.id}: aiming straight at the target misses (light bends!)`);
  // The window of working angles is at least 2° wide (fair with 0.5° steps)
  let works = 0;
  for (let a = level.angle.min; a <= level.angle.max + 1e-9; a += C.angleStep) if (G.cleared(level, G.fire(level, a, C))) works++;
  assert.ok(works >= 5, `${level.id}: ${works} slider positions work`);
  for (const sh of level.shapes) assert.ok(Object.values(M).includes(sh.n), `${level.id}: uses a listed material`);
}
const tirLevel = C.levels.find((l) => l.needTIR);
const tirShot = G.fire(tirLevel, tirLevel.solution, C);
assert.ok(tirShot.tir, "the diamond level's solution uses total internal reflection");
const tirEvent = tirShot.events.find((e) => e.ref === null);
assert.ok(tirEvent.inc > G.criticalAngle(M.diamond, M.air), "...because it hits the face beyond diamond's critical angle");
// A faint partial reflection never counts as a hit
assert.ok(C.hitIntensity > 0.04 * 2, "hit threshold is well above a 4 % reflection");

/* ---------- Scoring and XP ---------- */
assert.deepStrictEqual([1, 2, 3, 4].map((t) => G.starsFor(t, C.tries)), [3, 2, 1, 0]);
assert.deepStrictEqual(XP, { perClear: 4 });
assert.strictEqual(G.xpFor([3, 0, 1, 2, 3], XP), 16, "4 levels cleared × 4");

console.log(`Refraction: air→glass 30° → ${G.snell(1, 1.5, 30).toFixed(2)}°, glass→air critical ${G.criticalAngle(1.5, 1).toFixed(2)}°, all 5 levels solvable`);
console.log("All Laser Refraction tests passed ✅");
