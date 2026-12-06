// Run with:  node tests/titration.test.js
// Titration Timing: equivalence volumes obey Ca × Va = Cb × Vb, pH values at several volumes match hand
// working, pH is 7 at equivalence, the displayed pH agrees with the textbook formulas away from equivalence,
// the curve only ever rises, every level is playable on the burette, stars, and XP.
const assert = require("assert");
const T = require("../games/titration.js");
const D = require("../games/data/titration.js");
const XP = require("../xp/config.js").minigames["chemistry/titration"];
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

assert.strictEqual(D.levels.length, 5);
assert.strictEqual(D.Kw, 1e-14, "Kw at 25 °C");

/* ---------- Equivalence volumes: Ca × Va = Cb × Vb ---------- */
assert.deepStrictEqual(D.levels.map((L) => Number(T.veq(L).toFixed(6))), [25, 40, 15, 22.5, 16], "equivalence volumes (mL)");
for (const L of D.levels) {
  near(L.Ca * L.Va, L.Cb * T.veq(L), 1e-12, "Ca·Va = Cb·Vb");
  near(T.molesAcid(L), T.molesBase(L, T.veq(L)), 1e-15, "moles of acid = moles of base at equivalence");
  assert.ok(T.veq(L) <= D.burette.capacity * 0.9, "equivalence comfortably inside the 50 mL burette");
  assert.ok(T.veq(L) * 0.01 >= 2 * D.burette.drop, "3 stars (±1 %) is at least two drops wide, so it is reachable");
}
assert.strictEqual(new Set(D.levels.map((L) => T.veq(L).toFixed(2))).size, 5, "every level needs a different volume");

/* ---------- pH at several volumes (hand-worked, level 1: 25.0 mL 0.100 M HCl + 0.100 M NaOH) ---------- */
const L1 = D.levels[0];
near(T.pHSimple(L1, 0), 1, 1e-12, "start: 0.100 M H⁺ → pH 1.00");
// 10.0 mL: nA = 2.5e-3, nB = 1.0e-3, left 1.5e-3 mol in 35.0 mL → [H⁺] = 0.042857 → pH 1.368
near(T.pHSimple(L1, 10), -Math.log10(1.5e-3 / 0.035), 1e-12, "10.0 mL");
near(T.pHSimple(L1, 10), 1.368, 1e-3, "10.0 mL ≈ 1.37");
// 24.9 mL: 1.0e-5 mol left in 49.9 mL → 2.004e-4 M → pH 3.698
near(T.pHSimple(L1, 24.9), 3.698, 1e-3, "24.9 mL (0.1 mL before)");
assert.strictEqual(T.pHSimple(L1, 25), 7, "at equivalence pH = 7 (formula)");
// 25.1 mL: 1.0e-5 mol OH⁻ in 50.1 mL → pOH 3.700 → pH 10.300
near(T.pHSimple(L1, 25.1), 10.300, 1e-3, "25.1 mL (0.1 mL after)");
// 35.0 mL: 1.0e-3 mol OH⁻ in 60 mL → 0.016667 M → pH 12.222
near(T.pHSimple(L1, 35), 12.222, 1e-3, "35.0 mL");

/* ---------- pH is 7 at equivalence for every level (both ways of computing it) ---------- */
for (const L of D.levels) {
  assert.strictEqual(T.pHSimple(L, T.veq(L)), 7, `pHSimple = 7 at ${T.veq(L)} mL`);
  near(T.pH(L, T.veq(L)), 7, 1e-9, `pH = 7 at ${T.veq(L)} mL`);
}

/* ---------- The shown pH agrees with the textbook formulas except right next to equivalence ---------- */
for (const L of D.levels) {
  for (let v = 0; v <= D.burette.capacity; v += 0.01) {
    const excessM = Math.abs(T.molesAcid(L) - T.molesBase(L, v)) / T.totalL(L, v);
    if (excessM >= 1e-6) near(T.pH(L, v), T.pHSimple(L, v), 0.01, `${L.Ca} M at ${v.toFixed(2)} mL`);
  }
  // and why the correction is needed: with 1e-9 M acid left the simple formula says pH 9 (wrong side of 7)
}
const tiny = { Va: 25, Ca: 0.1, Cb: 0.1 }, vTiny = 25 - 1e-9 * 0.05 * 1000 / 0.1; // leaves about 1e-9 M acid
assert.ok(T.pHSimple(tiny, vTiny) > 7, "the simple formula goes wrong right next to equivalence…");
assert.ok(T.pH(tiny, vTiny) < 7 && T.pH(tiny, vTiny) > 6.99, "…the full formula stays just below 7");

/* ---------- The curve only rises as base is added ---------- */
for (const L of D.levels) {
  let prev = -Infinity;
  for (let v = 0; v <= D.burette.capacity; v += 0.005) { const p = T.pH(L, v); assert.ok(p > prev, `rises at ${v}`); prev = p; }
  // ...and one drop either side of equivalence crosses the indicator's whole colour change (6.0 → 7.6)
  assert.ok(T.pH(L, T.veq(L) - D.burette.drop) < D.indicator.low + 0.3 || T.pH(L, T.veq(L) + D.burette.drop) > D.indicator.high, "steep jump");
}

/* ---------- Indicator colours ---------- */
assert.strictEqual(T.indicatorColour(2), D.indicator.acidColour);
assert.strictEqual(T.indicatorColour(12), D.indicator.baseColour);
assert.strictEqual(T.indicatorColour(6.8).toLowerCase(), D.indicator.midColour.toLowerCase(), "green in the middle of 6.0–7.6");

/* ---------- Stars ---------- */
const ve = T.veq(L1);
assert.deepStrictEqual([0, 0.009, 0.01, 0.02, 0.03, 0.05, 0.06, 0.061, 0.2].map((e) => T.starsFor(L1, ve * (1 + e))), [3, 3, 3, 2, 2, 1, 1, 0, 0]);
assert.strictEqual(T.starsFor(L1, ve * 0.985), 2, "under counts the same as over");

/* ---------- XP ---------- */
assert.deepStrictEqual(XP, { perClear: 4 });
assert.strictEqual(T.xpFor([3, 0, 1, 2, 3], XP), 16, "+4 per cleared level");

console.log(`Titration: equivalence at ${D.levels.map((L) => T.veq(L).toFixed(2)).join(", ")} mL; pH 7.00 at each; 25.1 mL → pH ${T.pHSimple(L1, 25.1).toFixed(2)}`);
console.log("All Titration Timing tests passed ✅");
