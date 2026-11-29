// Run with:  node tests/balance.test.js
// Balance the Equation: the formula parser counts atoms correctly (with brackets), every stored
// answer balances and is in lowest terms, and brute force finds the same single simplest answer.
const assert = require("assert");
const G = require("../games/balance.js");
const D = require("../games/data/balance.js");
const XP = require("../xp/config.js").minigames["chemistry/balance"];

/* ---------- Parser ---------- */
const cases = {
  H2: { H: 2 }, O2: { O: 2 }, H2O: { H: 2, O: 1 }, NH3: { N: 1, H: 3 }, CO2: { C: 1, O: 2 }, Fe: { Fe: 1 },
  Fe2O3: { Fe: 2, O: 3 }, C3H8: { C: 3, H: 8 }, HCl: { H: 1, Cl: 1 }, MgCl2: { Mg: 1, Cl: 2 },
  "Ca(OH)2": { Ca: 1, O: 2, H: 2 }, "Al(OH)3": { Al: 1, O: 3, H: 3 }, H2SO4: { H: 2, S: 1, O: 4 },
  "Al2(SO4)3": { Al: 2, S: 3, O: 12 }, C12H22O11: { C: 12, H: 22, O: 11 },
  "Mg3(PO4)2": { Mg: 3, P: 2, O: 8 }, "(NH4)2SO4": { N: 2, H: 8, S: 1, O: 4 },
  "K4(Fe(CN)6)": { K: 4, Fe: 1, C: 6, N: 6 }, // nested brackets
};
for (const [f, want] of Object.entries(cases)) assert.deepStrictEqual(G.parse(f), want, f);
assert.throws(() => G.parse("Ca(OH2"), /Missing/);
assert.throws(() => G.parse("H2O)"), /Unexpected/);
assert.throws(() => G.parse("h2o"), /Can't read/);

/* ---------- Every stored equation ---------- */
assert.strictEqual(D.equations.length, 10, "10 equations");
const formulas = (e) => `${e.left.join(" + ")} → ${e.right.join(" + ")}`;
const required = ["H2 + O2 → H2O", "N2 + H2 → NH3", "CH4 + O2 → CO2 + H2O", "Fe2O3 + CO → Fe + CO2", "C3H8 + O2 → CO2 + H2O", "Al + O2 → Al2O3"];
for (const r of required) assert.ok(D.equations.some((e) => formulas(e) === r), `includes ${r}`);
assert.ok(D.equations.some((e) => e.left.concat(e.right).some((f) => f.includes("("))), "at least one with brackets");
for (const e of D.equations) {
  const n = e.left.length + e.right.length;
  assert.strictEqual(e.answer.length, n, `${e.id}: one coefficient per formula`);
  // Same elements on both sides
  const L = new Set(e.left.flatMap((f) => Object.keys(G.parse(f)))), R = new Set(e.right.flatMap((f) => Object.keys(G.parse(f))));
  assert.deepStrictEqual([...L].sort(), [...R].sort(), `${e.id}: same elements on both sides`);
  // The answer balances and is in lowest terms
  const c = G.check(e, e.answer);
  assert.ok(c.balanced, `${e.id}: ${e.answer} balances`);
  assert.strictEqual(G.gcdAll(e.answer), 1, `${e.id}: lowest terms`);
  assert.ok(c.pass);
  // Brute force (every coefficient 1…max): all solutions are whole multiples of the answer,
  // so there's exactly one simplest solution, and it's the stored one
  const all = G.bruteForce(e, D.maxCoefficient);
  const simplest = all.filter((s) => G.gcdAll(s) === 1);
  assert.deepStrictEqual(simplest, [e.answer], `${e.id}: brute force finds the same unique simplest answer`);
  all.forEach((s) => { const k = s[0] / e.answer[0]; assert.ok(s.every((x, i) => x === k * e.answer[i]), `${e.id}: ${s} is a multiple`); });
  assert.ok(Math.max(...e.answer) <= D.maxCoefficient);
  // Doubling the answer balances but isn't simplest; all-ones isn't the answer unless it really is
  if (Math.max(...e.answer) * 2 <= D.maxCoefficient) {
    const twice = G.check(e, e.answer.map((x) => x * 2));
    assert.ok(twice.balanced && !twice.simplest && !twice.pass && twice.factor === 2, `${e.id}: doubled = balanced but not simplest`);
  }
}
// Easy to hard: the total of the coefficients never drops much and the last is the biggest
const sizes = D.equations.map((e) => e.answer.reduce((a, b) => a + b, 0));
assert.ok(sizes[sizes.length - 1] >= Math.max(...sizes.slice(0, 5)), "harder ones at the end");

/* ---------- Tally ---------- */
const water = D.equations.find((e) => e.id === "water");
assert.deepStrictEqual(G.tally(water, [1, 1, 1]), [{ el: "H", left: 2, right: 2, ok: true }, { el: "O", left: 2, right: 1, ok: false }]);
assert.deepStrictEqual(G.tally(water, [2, 1, 2]).map((r) => r.ok), [true, true]);
const al = D.equations.find((e) => e.id === "al-sulfate");
assert.deepStrictEqual(G.tally(al, [2, 3, 1, 6]).map((r) => [r.el, r.left, r.right]), [["Al", 2, 2], ["O", 18, 18], ["H", 12, 12], ["S", 3, 3]]);

/* ---------- Stars and XP ---------- */
assert.deepStrictEqual([1, 2, 3, 7].map(G.starsFor), [3, 2, 1, 1]);
assert.deepStrictEqual(XP, { perSolved: 3, firstTryBonus: 1 });
assert.strictEqual(G.xpFor([1, 2, 3, 0], XP), 4 + 3 + 3, "+3 each, +1 extra first try, 0 for given up");
assert.strictEqual(G.xpFor(new Array(10).fill(1), XP), 40);
[0, 15, 30].forEach((n) => assert.ok(G.message(n, 30).length > 5));

console.log(`Balance the Equation: ${Object.keys(cases).length} formulas parsed; 10 answers balance, in lowest terms, unique by brute force`);
console.log("All Balance the Equation tests passed ✅");
