// Run with:  node tests/rates.test.js
// Reaction Racer: the simplified rate model always goes UP with temperature, concentration and surface area and
// with a catalyst; every round changes exactly one condition and has a clear winner; and XP.
const assert = require("assert");
const G = require("../games/rates.js");
const K = require("../games/kit.js");
const D = require("../games/data/rates.js");
const XP = require("../xp/config.js").minigames["chemistry/rates"];

/* ---------- The model goes up with every condition ---------- */
const all = [];
for (const T of D.temperatures) for (const c of D.concentrations) for (const s of [null, ...D.surfaces.map((x) => x.id)]) for (const catalyst of [false, true]) all.push({ T, c, surface: s, catalyst });
const sortedNums = (arr) => arr.slice().sort((a, b) => a - b);
for (const cond of all) {
  const r = G.rate(cond);
  assert.ok(Number.isFinite(r) && r > 0, "rate is a positive number");
  // temperature: every hotter value is faster
  for (const T of D.temperatures) if (T > cond.T) assert.ok(G.rate({ ...cond, T }) > r, `hotter is faster (${cond.T} → ${T} °C)`);
  for (const c of D.concentrations) if (c > cond.c) assert.ok(G.rate({ ...cond, c }) > r, "more concentrated is faster");
  if (cond.surface) {
    const f = D.surfaces.find((s) => s.id === cond.surface).factor;
    for (const s of D.surfaces) if (s.factor > f) assert.ok(G.rate({ ...cond, surface: s.id }) > r, "more surface is faster");
  }
  if (!cond.catalyst) assert.ok(G.rate({ ...cond, catalyst: true }) > r, "a catalyst is faster");
}
// the lists themselves are in increasing order (lump < chips < powder)
assert.deepStrictEqual(D.temperatures, sortedNums(D.temperatures));
assert.deepStrictEqual(D.concentrations, sortedNums(D.concentrations));
assert.deepStrictEqual(D.surfaces.map((s) => s.factor), sortedNums(D.surfaces.map((s) => s.factor)));
assert.ok(D.EaCatalyst < D.Ea, "the catalyst lowers the activation energy");
// the model gives the classic rule of thumb: +10 °C roughly doubles the rate (between 1.7× and 2.2× here)
for (let i = 0; i + 1 < D.temperatures.length; i++) {
  const ratio = G.rate({ T: D.temperatures[i + 1], c: 1, surface: null, catalyst: false }) / G.rate({ T: D.temperatures[i], c: 1, surface: null, catalyst: false });
  assert.ok(ratio > 1.7 && ratio < 2.2, `+10 °C ratio ${ratio.toFixed(2)}`);
}
// hand check: 30 °C vs 20 °C with Ea = 50 kJ/mol → e^(50000/8.314 × (1/293.15 − 1/303.15)) ≈ 1.97
const r20 = G.rate({ T: 20, c: 1, surface: null, catalyst: false }), r30 = G.rate({ T: 30, c: 1, surface: null, catalyst: false });
assert.ok(Math.abs(r30 / r20 - 1.967) < 0.01, `30 vs 20 °C ratio ${(r30 / r20).toFixed(3)}`);
// concentration is first order: doubling it doubles the rate
assert.ok(Math.abs(G.rate({ T: 20, c: 2, surface: null, catalyst: false }) / r20 - 2) < 1e-9);

/* ---------- Rounds: exactly one difference, a clear winner, the winner is the faster beaker ---------- */
const seenWinners = new Set();
for (let seed = 1; seed <= 400; seed++) {
  const rs = G.makeRounds(K.rng(seed));
  assert.strictEqual(rs.length, 8);
  for (const v of G.VARIABLES) assert.strictEqual(rs.filter((x) => x.variable === v).length, 2, `${v} appears twice`);
  for (const x of rs) {
    const diff = G.differences(x.a, x.b);
    assert.deepStrictEqual(diff, [G.KEY[x.variable]], `exactly one condition differs, and it is ${x.variable}`);
    const ra = G.rate(x.a), rb = G.rate(x.b);
    assert.notStrictEqual(ra, rb);
    assert.strictEqual(x.answer, ra > rb ? "A" : "B", "the answer is the faster beaker");
    assert.ok(Math.max(ra, rb) / Math.min(ra, rb) >= D.minRatio, "a clear winner");
    // the winner is the one with the 'more' condition
    const W = x.answer === "A" ? x.a : x.b, L = x.answer === "A" ? x.b : x.a;
    if (x.variable === "temperature") assert.ok(W.T > L.T);
    if (x.variable === "concentration") assert.ok(W.c > L.c);
    if (x.variable === "surface") assert.ok(D.surfaces.find((s) => s.id === W.surface).factor > D.surfaces.find((s) => s.id === L.surface).factor);
    if (x.variable === "catalyst") assert.ok(W.catalyst && !L.catalyst);
    // the conditions shown highlight exactly the one that differs
    const shownA = G.condText(x, x.a), shownB = G.condText(x, x.b);
    assert.strictEqual(shownA.filter((it) => it.differs).length, 1);
    shownA.forEach((it, i) => assert.strictEqual(it.t !== shownB[i].t, it.differs, "only the highlighted line differs"));
    assert.ok(G.explain(x).length === 2);
    seenWinners.add(x.answer);
  }
  const as = rs.filter((x) => x.answer === "A").length;
  assert.ok(as >= 2 && as <= 6, "the winner is not always on the same side");
}
assert.strictEqual(seenWinners.size, 2);

/* ---------- XP ---------- */
assert.deepStrictEqual(XP, { perCorrect: 3 });
assert.strictEqual(G.xpFor(6, XP), 18);

console.log(`Rates: the model rises with T, concentration, surface area and a catalyst in all ${all.length} conditions; 3200 rounds each with one difference and a clear winner`);
console.log("All Reaction Racer tests passed ✅");
