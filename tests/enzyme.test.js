// Run with:  node tests/enzyme.test.js
// Enzyme Tuner: the (shared, simplified) model peaks at each enzyme's optimum, over 90% is reachable on the
// sliders, activity collapses past the denaturing temperature, the hints point the right way; and XP.
const assert = require("assert");
const G = require("../games/enzyme.js");
const D = require("../games/data/enzyme.js");
const C = require("../concepts/enzymes.js");
const XP = require("../xp/config.js").minigames["biology/enzyme"];

const byId = Object.fromEntries(D.enzymes.map((e) => [e.id, e]));
// the enzymes asked for, with their approximate optima
assert.deepStrictEqual(D.enzymes.map((e) => [e.id, e.T, e.pH]), [["amylase", 37, 7], ["pepsin", 37, 2], ["trypsin", 37, 8], ["catalase", 37, 7], ["taq", 72, 8]]);
// the game uses the SAME model as the concept: amylase and pepsin give identical numbers
for (const id of ["amylase", "pepsin"]) for (let T = 0; T <= 70; T += 1) for (let p = 0; p <= 14; p += 0.5)
  assert.ok(Math.abs(G.activity(byId[id], T, p) - C.activity(T, p, id)) < 1e-9, `${id} matches the concept at ${T} °C, pH ${p}`);

const S = D.sliders;
const grid = (fn) => { for (let T = S.T.min; T <= S.T.max; T += S.T.step) for (let i = 0; i <= Math.round((S.pH.max - S.pH.min) / S.pH.step); i++) fn(T, Number((S.pH.min + i * S.pH.step).toFixed(1))); };
for (const e of D.enzymes) {
  // peaks at the optimum (100%), and nowhere on the slider grid is higher
  assert.ok(Math.abs(G.activity(e, e.T, e.pH) - 100) < 1e-9, `${e.name} is 100% at its optimum`);
  let best = { a: -1 }, reach = 0;
  grid((T, p) => { const a = G.activity(e, T, p); if (a > best.a) best = { a, T, p }; if (a > D.target) reach++; });
  assert.strictEqual(best.T, e.T); assert.strictEqual(best.p, e.pH);
  assert.ok(reach >= 1, `${e.name}: over ${D.target}% is reachable on the sliders`);
  // the optimum lies inside the slider ranges, on a slider step
  assert.ok(e.T >= S.T.min && e.T <= S.T.max && e.pH >= S.pH.min && e.pH <= S.pH.max);
  // rises up to the optimum, falls after it (at the best pH)
  for (let T = S.T.min; T < e.T; T++) assert.ok(G.activity(e, T + 1, e.pH) > G.activity(e, T, e.pH), `${e.name} rises to ${e.T} °C`);
  for (let T = e.T; T < G.denatureTemp(e) - 1; T++) assert.ok(G.activity(e, T + 1, e.pH) < G.activity(e, T, e.pH), `${e.name} falls above ${e.T} °C`);
  // collapses past the denaturing temperature: 0 from there on, at every pH
  const dT = G.denatureTemp(e);
  assert.ok(dT <= S.T.max, `${e.name} can be denatured on the slider`);
  for (let T = dT; T <= S.T.max; T++) for (let p = 0; p <= 14; p += 0.5) assert.strictEqual(G.activity(e, T, p), 0);
  assert.ok(G.activity(e, dT - 1, e.pH) < 5, `${e.name}: already nearly inactive just below denaturing`);
  // pH: symmetric fall either side
  assert.ok(Math.abs(G.activity(e, e.T, e.pH - 1) - G.activity(e, e.T, e.pH + 1)) < 1e-9 || e.pH < 1 || e.pH > 13);
  // the hints point towards the optimum
  assert.deepStrictEqual(G.hint(e, e.T, e.pH), ["temperature spot on", "pH spot on"]);
  if (e.T >= 12) assert.ok(/warmer/.test(G.hint(e, e.T - 12, e.pH)[0]));
  assert.ok(/cooler/.test(G.hint(e, e.T + 5, e.pH)[0]));
  assert.ok(/denatured/.test(G.hint(e, dT, e.pH)[0]));
  if (e.pH >= 3) assert.ok(/higher pH/.test(G.hint(e, e.T, e.pH - 3)[1]));
  assert.ok(/lower pH/.test(G.hint(e, e.T, e.pH + 1)[1]));
}
assert.strictEqual(G.denatureTemp(byId.amylase), 50, "body enzymes: denatured from 50 °C (as in the concept)");
assert.strictEqual(G.denatureTemp(byId.taq), 98, "Taq survives PCR's ~95 °C steps");
assert.ok(G.activity(byId.amylase, 72, 7) === 0 && G.activity(byId.taq, 72, 8) === 100, "72 °C kills amylase but suits Taq");

/* ---------- Stars and XP ---------- */
assert.deepStrictEqual([1, 2, 3, 4, 5].map((n) => G.starsFor(n, true)), [3, 2, 2, 1, 1]);
assert.strictEqual(G.starsFor(5, false), 0);
assert.deepStrictEqual(XP, { perTuned: 4, fastBonus: 2, fastAttempts: 3 });
assert.strictEqual(G.xpFor([{ tuned: true, attempts: 2 }, { tuned: true, attempts: 5 }, { tuned: false, attempts: 5 }], XP), 4 + 2 + 4);

console.log("Enzymes: 5 enzymes peak at their optima, >90% reachable, 0% from the denaturing temperature up");
console.log("All Enzyme Tuner tests passed ✅");
