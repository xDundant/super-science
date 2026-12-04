// Run with:  node tests/coaster.test.js
// Energy Coaster: a loop needs a start 2.5R above its bottom, the speed at the top is √(gR) when started exactly
// there, energy is conserved on the frictionless track, every level can be cleared, the hills never throw the
// cart off within the slider range, and the scoring / XP rules.
const assert = require("assert");
const G = require("../games/coaster.js");
const C = require("../games/data/coaster.js");
const XP = require("../xp/config.js").minigames["physics/coaster"];
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const g = C.g;

assert.strictEqual(g, 9.8, "g = 9.8 m/s²");
assert.strictEqual(C.levels.length, 5, "5 levels");

/* ---------- The track is smooth and joined up ---------- */
for (const level of C.levels) {
  const tr = G.buildTrack(level, C);
  for (let i = 1; i < tr.pieces.length; i++) {
    const p = tr.pieces[i], q = G.pointAt(tr, p.s0 - 1e-9);
    near(Math.hypot(q.x - p.x0, q.y - p.y0), 0, 1e-6, `${level.id}: pieces join`);
    near(Math.sin(q.th - p.th0), 0, 1e-6, `${level.id}: no kinks`);
  }
  near(G.pointAt(tr, tr.rampEnd).y, level.rampBottom || 0, 1e-9, `${level.id}: ramp levels out at its bottom`);
  near(G.pointAt(tr, G.startS(tr, 3, level)).y, 3, 1e-9, `${level.id}: start height 3 m is 3 m up the ramp`);
}

/* ---------- Loop: minimum start height is 2.5R above the bottom ---------- */
for (const level of C.levels.filter((l) => l.pieces.some((p) => p.loop))) {
  const tr = G.buildTrack(level, C), loop = tr.pieces.find((p) => p.loop), R = loop.r;
  const min = G.minHeight(level, C);
  near(min, Math.max(loop.y0 + 2.5 * R, ...tr.pieces.filter((p) => p.crest).map((p) => G.pointAt(tr, p.s0 + p.len / 2).y)), 1e-9, `${level.id}: min height`);
  if (!G.hasHill(level)) near(min, loop.y0 + 2.5 * R, 1e-9, `${level.id}: min = loop bottom + 2.5R`);
  // Exactly at 2.5R it makes it, and its speed at the top is √(gR)
  const exact = G.simulate(level, loop.y0 + 2.5 * R, C);
  assert.strictEqual(exact.outcome, "made", `${level.id}: starting exactly 2.5R above the bottom works`);
  near(exact.topSpeed, Math.sqrt(g * R), 1e-3, `${level.id}: speed at the top = √(gR)`);
  near(exact.minHold, 0, 0.01, `${level.id}: at that height the track only just holds it at the top (N ≈ 0)`);
  // A little lower and it falls off before the top; a little higher and it's fine
  const low = G.simulate(level, loop.y0 + 2.5 * R - 0.05, C);
  assert.strictEqual(low.outcome, "fell", `${level.id}: 5 cm lower falls off`);
  assert.ok(low.fell);
  assert.strictEqual(G.simulate(level, loop.y0 + 2.5 * R + 0.05, C).outcome, "made", `${level.id}: 5 cm higher makes it`);
  // Below the loop's middle height it never leaves: it slides back
  assert.strictEqual(G.simulate(level, loop.y0 + 0.8 * R, C).outcome, "back", `${level.id}: start below the loop's middle → rolls back`);
}

/* ---------- Hill: needs to start above the crest ---------- */
const hill = C.levels.find((l) => l.id === "hill"), hc = G.minHeight(hill, C);
near(hc, 4, 1e-9, "hill crest is 4 m");
assert.strictEqual(G.simulate(hill, hc - 0.1, C).outcome, "back", "just below the crest height: rolls back");
assert.strictEqual(G.simulate(hill, hc + 0.1, C).outcome, "made", "just above: gets over");
// The hills are gentle enough that the cart never takes off anywhere on the slider
for (const level of C.levels.filter(G.hasHill)) {
  for (let H = Math.ceil(G.minHeight(level, C) * 10) / 10; H <= level.rampTop + 1e-9; H += 0.1) {
    const r = G.simulate(level, H, C);
    assert.strictEqual(r.outcome, "made", `${level.id}: start ${H.toFixed(1)} m clears it without leaving the track`);
    assert.ok(r.minHold >= 0, `${level.id}: the track always pushes (N ≥ 0) at ${H.toFixed(1)} m`);
  }
}

/* ---------- Energy is conserved ---------- */
for (const level of C.levels) {
  for (const H of [G.minHeight(level, C) + 0.3, level.rampTop]) {
    const r = G.simulate(level, H, C);
    const E0 = g * H;
    let worst = 0;
    for (const s of r.samples) worst = Math.max(worst, Math.abs(s.ke + s.pe - E0));
    assert.ok(worst < 1e-3 * E0, `${level.id} from ${H.toFixed(2)} m: energy drift ${worst}`);
    const end = r.samples[r.samples.length - 1];
    near(end.v, Math.sqrt(2 * g * (H - end.y)), 1e-2, `${level.id}: speed at the end = √(2g × drop)`);
  }
}
// ...also during free flight after falling off
const fall = G.simulate(C.levels[0], 4, C);
assert.strictEqual(fall.outcome, "fell");
for (const s of fall.samples) near(s.ke + s.pe, g * 4, 4e-3, "energy conserved in free flight too");

/* ---------- Every level can be cleared, and has a 3-star height ---------- */
for (const level of C.levels) {
  const min = G.minHeight(level, C);
  assert.ok(min >= C.height.min && min * 1.25 < level.rampTop, `${level.id}: the answer (${min}) is on the slider with room above`);
  const H3 = Math.ceil((min + 1e-9) * 10) / 10 + (G.hasHill(level) && !level.pieces.some((p) => p.loop) && Math.abs(min * 10 - Math.round(min * 10)) < 1e-9 ? 0.1 : 0);
  const r = G.simulate(level, H3, C);
  assert.strictEqual(r.outcome, "made", `${level.id}: ${H3} m works`);
  assert.strictEqual(G.starsFor(level, H3, r.outcome, C), 3, `${level.id}: ${H3} m gets 3 stars`);
}

/* ---------- Scoring and XP ---------- */
const L1 = C.levels[0]; // min 5 m
assert.deepStrictEqual([5, 5.5, 5.6, 6.25, 6.3, 9].map((H) => G.starsFor(L1, H, "made", C)), [3, 3, 2, 2, 1, 1]);
assert.strictEqual(G.starsFor(L1, 5, "fell", C), 0, "no success, no stars");
assert.deepStrictEqual(XP, { perClear: 4, threeStarBonus: 2 });
assert.strictEqual(G.xpFor([3, 2, 1, 0, 3], XP), 6 + 4 + 4 + 0 + 6);

console.log(`Coaster: loop needs 2.5R (min heights ${C.levels.map((l) => G.minHeight(l, C).toFixed(2)).join(", ")} m); v_top = √(gR); energy conserved`);
console.log("All Energy Coaster tests passed ✅");
