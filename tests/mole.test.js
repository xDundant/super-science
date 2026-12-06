// Run with:  node tests/mole.test.js
// Mole Master: molar masses from the shared formula parser match hand-checked values, every answer follows
// n = m/M, m = nM, N = n·Nₐ, distractors are never equal to the answer (not even once rounded for display),
// options are all different, each tier asks its own kinds, and XP.
const assert = require("assert");
const M = require("../games/mole.js");
const B = require("../games/balance.js");
const K = require("../games/kit.js");
const D = require("../games/data/mole.js");
const XP = require("../xp/config.js").minigames["chemistry/mole"];
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

/* ---------- Data as specified ---------- */
assert.deepStrictEqual(D.masses, { H: "1.008", C: "12.011", N: "14.007", O: "15.999", Na: "22.990", S: "32.06", Cl: "35.45" });
assert.strictEqual(D.avogadro, 6.022e23);
assert.strictEqual(M.parse, B.parse, "the very same parser as Balance the Equation");

/* ---------- Molar masses, hand-checked ---------- */
const hand = {
  H2O: 2 * 1.008 + 15.999,                   // 18.015
  CO2: 12.011 + 2 * 15.999,                  // 44.009
  NaCl: 22.99 + 35.45,                       // 58.44
  CH4: 12.011 + 4 * 1.008,                   // 16.043
  NH3: 14.007 + 3 * 1.008,                   // 17.031
  C6H12O6: 6 * 12.011 + 12 * 1.008 + 6 * 15.999, // 180.156
  H2SO4: 2 * 1.008 + 32.06 + 4 * 15.999,     // 98.072
};
near(M.molarMass("H2O"), 18.015, 1e-9, "H₂O");
near(M.molarMass("CO2"), 44.009, 1e-9, "CO₂");
near(M.molarMass("NaCl"), 58.44, 1e-9, "NaCl");
for (const f of D.compounds) near(M.molarMass(f), hand[f], 1e-9, f);
assert.deepStrictEqual(D.compounds.map((f) => M.molarMass(f).toFixed(M.molarDecimals(f))), ["18.015", "44.009", "58.44", "16.043", "17.031", "180.156", "98.07"], "shown to the precision of the data");
assert.strictEqual(M.Mtext("H2O"), "2 × 1.008 + 15.999 = 18.015 g/mol");
assert.deepStrictEqual(B.parse("C6H12O6"), { C: 6, H: 12, O: 6 });
assert.throws(() => M.molarMass("Fe2O3"), /No atomic mass/, "an element without data is an error, not a silent 0");

/* ---------- Display ---------- */
assert.strictEqual(M.fmt(6.022e23), "6.02 × 10²³");
assert.strictEqual(M.fmt(0.25), "0.250");
assert.strictEqual(M.fmt(1801.5), "1.80 × 10³");
assert.strictEqual(M.sci(9.996e22), "1.00 × 10²³", "mantissa rounding to 10 carries over");
assert.strictEqual(M.word("NaCl"), "formula units", "ionic: not molecules");

/* ---------- Each kind follows its formula (independent check) ---------- */
const NA = 6.022e23;
const check = {
  g2mol: (q) => q.given / hand[q.f],
  mol2g: (q) => q.given * hand[q.f],
  g2atomMol: (q) => (q.given / hand[q.f]) * B.parse(q.f)[q.el],
  mol2elemMass: (q) => q.given * B.parse(q.f)[q.el] * Number(D.masses[q.el]),
  mol2particles: (q) => q.given * NA,
  g2particles: (q) => (q.given / hand[q.f]) * NA,
  particles2g: (q) => (q.given / NA) * hand[q.f],
};
near(M.build("g2mol", "H2O", 2, null).answer, 36.0 / 18.015, 1e-12, "36.0 g water = 1.998 mol");
near(M.build("mol2particles", "CO2", 0.5, null).answer, 3.011e23, 1e17, "0.500 mol → 3.011 × 10²³");
near(M.build("mol2elemMass", "H2SO4", 2, "O").answer, 2 * 4 * 15.999, 1e-12, "O in 2 mol H₂SO₄ = 128 g");

const kindsSeen = new Set();
for (let seed = 1; seed <= 400; seed++) {
  const qs = M.makeQuestions(K.rng(seed));
  assert.strictEqual(qs.length, 10);
  assert.deepStrictEqual(qs.map((q) => q.tier), [0, 0, 0, 1, 1, 1, 2, 2, 2, 2], "3 easy, 3 medium, 4 hard");
  D.tiers.forEach((t, i) => assert.ok(new Set(qs.filter((q) => q.tier === i).map((q) => q.kind)).size === t.kinds.length, `${t.id}: every kind appears`));
  for (let i = 1; i < qs.length; i++) assert.notStrictEqual(qs[i].f, qs[i - 1].f, "no compound twice in a row");
  for (const q of qs) {
    kindsSeen.add(q.kind);
    assert.ok(D.tiers[q.tier].kinds.includes(q.kind));
    const truth = check[q.kind](q);
    near(q.answer, truth, 1e-9 * truth, `${q.kind} ${q.f}`);
    if (q.el) assert.ok(B.parse(q.f)[q.el] >= 2, "atom questions use an element that appears 2+ times");
    assert.strictEqual(q.options.length, 4);
    assert.strictEqual(q.options.filter((o) => o.correct).length, 1, "exactly one right answer");
    assert.strictEqual(new Set(q.options.map((o) => o.label)).size, 4, "no duplicate options (as shown)");
    const right = q.options.find((o) => o.correct);
    assert.strictEqual(right.value, q.answer);
    for (const o of q.options.filter((x) => !x.correct)) {
      assert.notStrictEqual(o.label, right.label, "a distractor never shows the same number");
      assert.ok(Math.abs(o.value - q.answer) / q.answer > 0.03, `distractor ${o.label} is clearly different from ${right.label}`);
    }
    assert.ok(M.working(q).length >= 2);
  }
}
assert.strictEqual(kindsSeen.size, 7, "all 7 kinds get asked");

/* ---------- XP ---------- */
assert.deepStrictEqual(XP, { perCorrect: 2, perfectBonus: 10 });
assert.strictEqual(M.xpFor(10, 10, XP), 30);
assert.strictEqual(M.xpFor(6, 10, XP), 12);

console.log(`Mole: H₂O ${M.molarMass("H2O").toFixed(3)}, CO₂ ${M.molarMass("CO2").toFixed(3)}, NaCl ${M.molarMass("NaCl").toFixed(2)} g/mol; 4000 questions checked`);
console.log("All Mole Master tests passed ✅");
