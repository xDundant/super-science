// Run with:  node tests/predict.test.js
// Predict & Reveal: every puzzle's physics/maths checked independently, plus the puzzle data itself.
const assert = require("assert");
const G = require("../games/predict.js");
const { PUZZLES } = require("../games/data/predict.js");
const { rng } = require("../games/kit.js");
const XP = require("../xp/config.js").minigames.predict;
const byId = Object.fromEntries(PUZZLES.map((p) => [p.id, p]));

/* ---------- Puzzle data ---------- */
assert.strictEqual(PUZZLES.length, 6, "6 puzzles");
assert.strictEqual(new Set(PUZZLES.map((p) => p.id)).size, 6, "unique ids");
const TYPES = ["scale", "fall", "monty", "dice", "bars"];
for (const p of PUZZLES) {
  assert.strictEqual(p.options.length, 3, `${p.id}: exactly 3 options`);
  assert.strictEqual(new Set(p.options).size, 3, `${p.id}: options are different`);
  assert.ok([0, 1, 2].includes(p.correct), `${p.id}: one correct answer`);
  assert.ok(TYPES.includes(p.reveal.type), `${p.id}: known reveal type`);
  const sentences = p.explanation.split(/(?<=[.!?])\s+(?=[A-Z])/);
  assert.strictEqual(sentences.length, 2, `${p.id}: explanation is 2 sentences`);
  for (const key of ["title", "scenario", "subject"]) assert.ok(p[key] && p[key].length > 3, `${p.id}: has ${key}`);
}
// The right answers are not all in the same slot
assert.ok(new Set(PUZZLES.map((p) => p.correct)).size > 1);

/* ---------- 1. Weight dipped into water on a scale ---------- */
{
  const r = byId["scale-dip"].reveal;
  const displacedMass = 1.0 * r.volume; // water: 1 g/cm³
  assert.strictEqual(G.scaleReading(r.base, r.volume), r.base + displacedMass);
  assert.strictEqual(G.scaleReading(r.base, 0), r.base, "nothing under water: no change");
  assert.strictEqual(G.stringHolds(r.weight, r.volume), r.weight - displacedMass);
  // Total supported = scale gain + string = the weight (nothing lost)
  assert.strictEqual(G.scaleReading(0, r.volume) + G.stringHolds(r.weight, r.volume), r.weight);
  const p = byId["scale-dip"];
  assert.strictEqual(p.options[p.correct], `${r.base + displacedMass} g`);
  assert.ok(p.explanation.includes(`${r.base + displacedMass} g`) && p.explanation.includes(`${r.weight - displacedMass} g`));
}

/* ---------- 2 & 6. Falling objects land together ---------- */
for (const id of ["drop-vs-shoot", "hammer-feather"]) {
  const r = byId[id].reveal;
  const T = Math.sqrt((2 * r.height) / r.g);
  assert.ok(Math.abs(G.fallTime(r.height, r.g) - T) < 1e-12, `${id}: fall time`);
  // At every moment all the objects are at the same height (sideways speed doesn't matter)
  for (let t = 0; t <= T; t += T / 50) {
    const ys = r.objects.map((o) => G.fallPosition(t, o.vx, r.height, r.g).y);
    ys.forEach((y) => assert.ok(Math.abs(y - ys[0]) < 1e-9, `${id}: same height at t=${t}`));
  }
  r.objects.forEach((o) => assert.ok(Math.abs(G.fallPosition(T, o.vx, r.height, r.g).y) < 1e-9, `${id}: lands at T`));
  assert.ok(/same time/.test(byId[id].options[byId[id].correct]));
}
{
  const r = byId["drop-vs-shoot"].reveal, T = G.fallTime(r.height, r.g);
  assert.ok(Math.abs(T - 1.0) < 0.05, "5 m fall takes about 1.0 s");
  assert.ok(Math.abs(G.fallPosition(T, 4, r.height, r.g).x - 4) < 0.1, "fired ball lands about 4 m away");
  assert.ok(byId["drop-vs-shoot"].explanation.includes("1.0 s") && byId["drop-vs-shoot"].explanation.includes("4 m"));
}

/* ---------- 3. Monty Hall: switching wins about 2/3 ---------- */
{
  for (const seed of [1, 42, 2026, 777]) {
    const r = G.montyHall(1000, rng(seed));
    assert.strictEqual(r.stay + r.swap, 1000, "every game is won by exactly one of stay/switch");
    assert.ok(Math.abs(r.swap / 1000 - 2 / 3) < 0.05, `seed ${seed}: switch ≈ 2/3 (${r.swap})`);
  }
  const big = G.montyHall(200000, rng(9));
  assert.ok(Math.abs(big.swap / big.rounds - 2 / 3) < 0.005, "200k games: very close to 2/3");
  // The same seed gives the same result (repeatable)
  assert.deepStrictEqual(G.montyHall(1000, rng(5)), G.montyHall(1000, rng(5)));
  assert.strictEqual(byId["monty-hall"].reveal.rounds, 1000);
}

/* ---------- 4. Two dice, at least one 6: both are 6 with chance 1/11 ---------- */
{
  let atLeastOne = 0, both = 0;
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) { if (a === 6 || b === 6) atLeastOne++; if (a === 6 && b === 6) both++; }
  assert.strictEqual(atLeastOne, 11); assert.strictEqual(both, 1);
  const d = G.diceOutcomes();
  assert.strictEqual(d.all.length, 36); assert.strictEqual(d.withSix.length, 11); assert.strictEqual(d.bothSix.length, 1);
  const p = byId["two-sixes"];
  assert.strictEqual(p.options[p.correct], "1/11");
}

/* ---------- 5. Gravity on the ISS ---------- */
{
  const R = 6371, h = 400;                  // km
  const ratio = G.gravityRatio(R, h);
  assert.ok(Math.abs(ratio - (6371 / 6771) ** 2) < 1e-12);
  assert.ok(ratio > 0.87 && ratio < 0.9, `about 90% (${ratio})`);
  const gISS = 9.8 * G.gravityRatio(R, 408); // the ISS orbits at roughly 400-420 km
  const bars = byId["iss-float"].reveal.items;
  assert.strictEqual(bars[0].value, 9.8);
  assert.ok(Math.abs(bars[1].value - gISS) < 0.1, `ISS bar ${bars[1].value} vs ${gISS}`);
  // Orbital speed sqrt(GM / r) ≈ 7.7 km/s
  const v = Math.sqrt(3.986004e14 / (6371e3 + 408e3)) / 1000;
  assert.ok(Math.abs(v - 7.7) < 0.05, `orbital speed ${v}`);
  assert.ok(byId["iss-float"].explanation.includes("8.7") && byId["iss-float"].explanation.includes("7.7 km/s"));
}

/* ---------- Game rules ---------- */
const o = G.order(PUZZLES, rng(3));
assert.strictEqual(o.length, 6);
assert.deepStrictEqual(o.map((p) => p.id).sort(), PUZZLES.map((p) => p.id).sort(), "every puzzle once per game");
assert.strictEqual(XP.perCorrect, 3);
assert.ok(G.message(6, 6).includes("Perfect"));
[0, 1, 2, 3, 4, 5, 6].forEach((s) => assert.ok(G.message(s, 6).length > 5));

console.log("All Predict & Reveal tests passed ✅");
