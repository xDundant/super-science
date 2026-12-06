// Run with:  node tests/equilibrium.test.js
// Equilibrium Balancer: the rules table gives the expected shift for EVERY reaction and stress (written out by
// hand below), including no shift for pressure when gas moles are equal; gas moles and ΔH signs are right; the
// rounds are well mixed; and XP.
const assert = require("assert");
const Q = require("../games/equilibrium.js");
const K = require("../games/kit.js");
const D = require("../games/data/equilibrium.js");
const XP = require("../xp/config.js").minigames["chemistry/equilibrium"];
const R = Object.fromEntries(D.reactions.map((r) => [r.id, r]));

/* ---------- The reactions as specified ---------- */
assert.strictEqual(Q.equationText(R.haber), "N₂ + 3H₂ ⇌ 2NH₃");
assert.strictEqual(Q.equationText(R.n2o4), "N₂O₄ ⇌ 2NO₂");
assert.strictEqual(Q.equationText(R.hi), "H₂ + I₂ ⇌ 2HI");
assert.deepStrictEqual([R.haber, R.n2o4, R.hi].map((r) => [Q.gasMoles(r.left), Q.gasMoles(r.right)]), [[4, 2], [1, 2], [2, 2]], "gas moles: 4 → 2, 1 → 2, 2 → 2");
assert.ok(R.haber.dH < 0, "Haber is exothermic"); assert.ok(R.n2o4.dH > 0, "N₂O₄ → 2NO₂ is endothermic"); assert.ok(R.hi.dH < 0, "H₂ + I₂ (gas) is exothermic");
// every equation balances (same atoms each side), checked with the shared formula parser
const parse = require("../games/balance.js").parse;
for (const r of D.reactions) {
  const count = (side) => side.reduce((t, [k, f]) => { for (const [el, n] of Object.entries(parse(f))) t[el] = (t[el] || 0) + k * n; return t; }, {});
  assert.deepStrictEqual(count(r.left), count(r.right), `${r.id} balances`);
}

/* ---------- The full rules table, every reaction × every stress ---------- */
const expected = {
  //                 haber    n2o4     hi
  addReactant:      ["right", "right", "right"],
  removeProduct:    ["right", "right", "right"],
  addProduct:       ["left", "left", "left"],
  removeReactant:   ["left", "left", "left"],
  increasePressure: ["right", "left", "none"], // fewer gas moles: 2 (right) / 1 (left) / equal
  decreasePressure: ["left", "right", "none"],
  raiseTemperature: ["left", "right", "left"], // endothermic direction: reverse / forward / reverse
  lowerTemperature: ["right", "left", "right"],
  addCatalyst:      ["none", "none", "none"],
};
assert.deepStrictEqual(Object.keys(expected).sort(), D.stresses.map((s) => s.id).sort(), "every stress is in the table");
for (const [stress, answers] of Object.entries(expected)) {
  ["haber", "n2o4", "hi"].forEach((id, i) => assert.strictEqual(Q.shift(R[id], stress), answers[i], `${id} + ${stress}`));
}
assert.strictEqual(Q.shift(R.hi, "increasePressure"), "none", "equal gas moles: pressure gives no shift");
// Opposite stresses always give opposite answers
const opp = { left: "right", right: "left", none: "none" };
for (const r of D.reactions) for (const [a, b] of [["addReactant", "removeReactant"], ["addProduct", "removeProduct"], ["increasePressure", "decreasePressure"], ["raiseTemperature", "lowerTemperature"]])
  assert.strictEqual(Q.shift(r, a), opp[Q.shift(r, b)], `${r.id}: ${a} is the opposite of ${b}`);

/* ---------- Rounds ---------- */
for (let seed = 1; seed <= 300; seed++) {
  const rs = Q.makeRounds(K.rng(seed));
  assert.strictEqual(rs.length, 10);
  assert.strictEqual(new Set(rs.map((x) => x.r.id + x.s.id)).size, 10, "no repeated round");
  for (const a of ["left", "right", "none"]) assert.ok(rs.filter((x) => x.answer === a).length >= 2, `${a} appears at least twice`);
  assert.ok(rs.some((x) => x.r.id === "hi" && /Pressure/.test(x.s.id)), "the equal-moles pressure case is always asked");
  for (const x of rs) { assert.strictEqual(x.answer, Q.shift(x.r, x.s.id)); assert.ok(Q.explain(x).length >= 2); }
}

/* ---------- XP ---------- */
assert.deepStrictEqual(XP, { perCorrect: 3 });
assert.strictEqual(Q.xpFor(7, XP), 21);

console.log("Equilibrium: 3 reactions × 9 stresses match the hand-written rules table (HI + pressure → no shift)");
console.log("All Equilibrium Balancer tests passed ✅");
