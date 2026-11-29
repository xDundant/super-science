// Run with:  node tests/estimate.test.js
// Estimate It: every answer recalculated independently, stars, slider maths, question picking.
const assert = require("assert");
const G = require("../games/estimate.js");
const { QUESTIONS } = require("../games/data/estimate.js");
const { rng } = require("../games/kit.js");
const XP = require("../xp/config.js").minigames.estimate;
const close = (a, b, rel, msg) => assert.ok(Math.abs(a - b) <= Math.abs(b) * rel, `${msg}: ${a} vs ${b}`);

/* ---------- Every answer, recomputed here from scratch (separately typed constants) ---------- */
const g = 9.8, c = 299792458, AU = 149597870700, NA = 6.02214076e23, R = 8.314462618;
let f = 1; for (let i = 2; i <= 10; i++) f *= i;
const EXPECTED = {
  "two-pow-30": 1073741824,
  "ten-factorial": f,                              // 3,628,800
  "year-seconds": 31536000,
  "handshakes": 435,
  "e-pow-10": 22026.465794806718,
  "fall-time-20m": Math.sqrt(40 / g),              // 2.0203 s
  "fall-speed-20m": Math.sqrt(392),                // 19.799 m/s
  "pendulum-1m": 2 * Math.PI / Math.sqrt(g),       // 2.0071 s
  "sunlight-time": AU / c / 60,                    // 8.317 minutes
  "water-molecules": (18 / 18.015) * NA,           // ≈ 6.02 × 10²³
  "ph-hcl": 3,
  "molar-volume": 22.414,                          // litres (textbook molar volume at 0 °C, 1 atm)
  "heartbeats-day": 100800,
  "bacteria-8h": 16777216,                         // 2^24
  "dna-length": 2.176,                             // metres
};
assert.strictEqual(QUESTIONS.length, 15);
assert.deepStrictEqual(QUESTIONS.map((q) => q.id).sort(), Object.keys(EXPECTED).sort(), "every question has an expected answer");
const subjects = {};
for (const q of QUESTIONS) {
  const v = q.answer();
  close(v, EXPECTED[q.id], 0.002, q.id); // within 0.2% (tiny differences in constants only)
  assert.ok(v > q.min && v < q.max, `${q.id}: answer ${v} inside the slider range`);
  // the 3-star zone (±10%) fits inside the range too, so it's always reachable
  assert.ok(G.toSlider(v * 0.9, q) > 0 && G.toSlider(v * 1.1, q) < G.SLIDER_STEPS, `${q.id}: ±10% inside range`);
  // the slider can actually land within 10% of the answer
  const best = Math.round(G.toSlider(v, q));
  assert.strictEqual(G.stars(G.fromSlider(best, q), v), 3, `${q.id}: 3 stars reachable on the slider`);
  // log scale whenever the range spans several powers of ten
  if (q.min > 0 && q.max / q.min >= 1000) assert.ok(q.log, `${q.id}: should use a log slider`);
  assert.ok(q.prompt.length > 10 && q.how.length > 10);
  subjects[q.subject] = (subjects[q.subject] || 0) + 1;
}
assert.deepStrictEqual(Object.keys(subjects).sort(), ["Biology", "Chemistry", "Maths", "Physics"]);
// The slider starts in the middle: make sure that never gives 3 stars for free
for (const q of QUESTIONS) assert.ok(G.stars(G.fromSlider(G.SLIDER_STEPS / 2, q), q.answer()) < 3, `${q.id}: middle of slider isn't the answer`);

/* ---------- Stars ---------- */
assert.strictEqual(G.stars(110, 100), 3); assert.strictEqual(G.stars(90, 100), 3);
assert.strictEqual(G.stars(111, 100), 2); assert.strictEqual(G.stars(75, 100), 2);
assert.strictEqual(G.stars(126, 100), 1); assert.strictEqual(G.stars(50, 100), 1);
assert.strictEqual(G.stars(151, 100), 0); assert.strictEqual(G.stars(1e6, 100), 0);
assert.strictEqual(G.xpFor([3, 2, 1, 0, 3, 3], XP.byStars), 3 + 2 + 1 + 0 + 3 + 3);

/* ---------- Slider maths ---------- */
for (const q of QUESTIONS) for (const p of [0, 1, 137, 500, 999, 1000]) close(G.toSlider(G.fromSlider(p, q), q) + 1, p + 1, 1e-9, `${q.id} round trip at ${p}`);
const logQ = QUESTIONS.find((q) => q.id === "two-pow-30");
close(G.fromSlider(0, logQ), 1e3, 1e-12, "log min"); close(G.fromSlider(1000, logQ), 1e12, 1e-12, "log max");
close(G.fromSlider(500, logQ), Math.sqrt(1e3 * 1e12), 1e-9, "log middle = geometric mean");

/* ---------- Picking: 6 different questions each game ---------- */
for (let seed = 1; seed <= 200; seed++) {
  const picked = G.pickQuestions(QUESTIONS, rng(seed));
  assert.strictEqual(picked.length, 6); assert.strictEqual(new Set(picked.map((q) => q.id)).size, 6);
}
assert.notStrictEqual(G.pickQuestions(QUESTIONS, rng(1)).map((q) => q.id).join(), G.pickQuestions(QUESTIONS, rng(2)).map((q) => q.id).join());
assert.strictEqual(G.format(1073741824), "1.07 × 10⁹");
assert.strictEqual(G.format(435), "435");
assert.strictEqual(G.format(2.0203), "2.02");

console.log("Estimate It answers:", QUESTIONS.map((q) => `${q.id}=${G.format(q.answer())}${q.unit ? " " + q.unit : ""}`).join(", "));
console.log("All Estimate It tests passed ✅");
