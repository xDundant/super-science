// Run with:  node tests/osmosis.test.js
// Osmosis Challenge: the water direction for EVERY inside/outside combination (towards the higher solute
// concentration), isotonic means no net movement and no size change, plant cells never burst, animal cells only
// swell or burst when water moves in; the rounds are well mixed and solvable; and XP.
const assert = require("assert");
const G = require("../games/osmosis.js");
const D = require("../games/data/osmosis.js");
const K = require("../games/kit.js");
const XP = require("../xp/config.js").minigames["biology/osmosis"];

const outs = []; for (let v = D.outside.min; v <= D.outside.max + 1e-9; v += D.outside.step) outs.push(Math.round(v * 100) / 100);
const insides = outs.filter((v) => v > 0); // also test insides beyond the game's list

/* ---------- Direction and outcome for every combination ---------- */
let combos = 0;
for (const inside of insides) for (const outside of outs) for (const cell of ["animal", "plant"]) {
  combos++;
  const dir = G.direction(inside, outside), r = G.result(cell, inside, outside);
  // water moves towards the higher solute concentration
  const expected = outside < inside ? "in" : outside > inside ? "out" : "none";
  assert.strictEqual(dir, expected, `${inside} in, ${outside} out`);
  assert.strictEqual(r.dir, dir);
  // size: bigger when water comes in, smaller when it leaves, the same when isotonic
  if (dir === "in") assert.ok(r.volume > 1);
  if (dir === "out") assert.ok(r.volume < 1);
  if (dir === "none") { assert.strictEqual(r.volume, 1); assert.strictEqual(r.outcome, "same"); }
  // what happens depends on the cell type
  const expectOutcome = dir === "none" ? "same" : cell === "animal" ? (dir === "in" ? "burst" : "shrinks") : (dir === "in" ? "turgid" : "plasmolysed");
  assert.strictEqual(r.outcome, expectOutcome);
  if (cell === "plant") { assert.strictEqual(r.burst, false, "plant cells never burst"); assert.ok(r.volume <= D.wallMax + 1e-12, "the wall limits a plant cell"); }
  if (r.burst) assert.ok(cell === "animal" && dir === "in", "only animal cells taking in water burst");
  // the ideal-osmometer size, unless capped
  if (dir !== "none" && outside > 0 && !r.burst && !(cell === "plant" && dir === "in")) {
    const ideal = inside / outside;
    if (ideal >= D.minShown) assert.ok(Math.abs(r.volume - ideal) < 1e-12, "volume = inside ÷ outside");
  }
}
// pure water bursts an animal cell; a plant cell just goes turgid
assert.deepStrictEqual(G.result("animal", 0.3, 0), { dir: "in", volume: D.burstAt, outcome: "burst", burst: true });
assert.strictEqual(G.result("plant", 0.3, 0).outcome, "turgid");
// hand checks: 0.3 inside, 0.6 outside → half the size; 0.3 inside, 0.25 outside → 1.2×, no burst
assert.ok(Math.abs(G.result("animal", 0.3, 0.6).volume - 0.5) < 1e-12);
assert.ok(Math.abs(G.result("animal", 0.3, 0.25).volume - 1.2) < 1e-12 && !G.result("animal", 0.3, 0.25).burst);
assert.ok(G.result("animal", 0.3, 0.2).burst, "0.3 / 0.2 = 1.5× → bursts");
// every inside value in the game can be matched exactly on the slider (so isotonic rounds are solvable)
for (const c of D.inside) assert.ok(outs.some((o) => G.direction(c, o) === "none"), `${c} reachable`);
// outcomes offered include every possible answer
const ids = D.outcomes.map((o) => o.id);
for (const o of ["burst", "turgid", "shrinks", "plasmolysed", "same"]) assert.ok(ids.includes(o));

/* ---------- Rounds ---------- */
for (let seed = 1; seed <= 300; seed++) {
  const rs = G.makeRounds(K.rng(seed));
  assert.strictEqual(rs.length, 8);
  assert.strictEqual(rs.filter((r) => r.type === "predict").length, 5);
  assert.strictEqual(rs.filter((r) => r.type === "isotonic").length, 3);
  assert.strictEqual(rs.filter((r) => r.cell === "animal").length, 4, "half animal, half plant");
  const dirs = rs.filter((r) => r.type === "predict").map((r) => G.direction(r.inside, r.outside));
  for (const d of ["in", "out", "none"]) assert.ok(dirs.includes(d), `${d} is asked`);
  for (const r of rs) {
    assert.ok(D.inside.includes(r.inside));
    if (r.type === "predict") { assert.ok(outs.includes(r.outside)); if (G.direction(r.inside, r.outside) !== "none") assert.ok(Math.abs(r.outside - r.inside) >= 0.1 - 1e-9, "a clear difference"); }
    else assert.ok(Math.abs(r.start - r.inside) >= 0.15 - 1e-9, "the slider starts away from the answer");
    assert.strictEqual(G.explain(r, r.inside, r.type === "predict" ? r.outside : r.inside, r.cell).length, 2);
  }
}

/* ---------- XP ---------- */
assert.deepStrictEqual(XP, { perCorrect: 3 });
assert.strictEqual(G.xpFor(6, XP), 18);

console.log(`Osmosis: ${combos} inside/outside/cell combinations checked; plant cells never burst; isotonic = no net movement`);
console.log("All Osmosis Challenge tests passed ✅");
