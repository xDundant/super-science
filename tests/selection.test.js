// Run with:  node tests/selection.test.js
// Natural Selection Challenge: the update formula p' = p·wd / (p·wd + (1 − p)·wl), p stays between 0 and 1, the
// population never goes negative or above K, every level's STORED solution meets its goal, a brute-force search
// shows each level isn't trivially solved by every setting; and XP.
const assert = require("assert");
const G = require("../games/selection.js");
const D = require("../games/data/selection.js");
const XP = require("../xp/config.js").minigames["biology/selection"];
const close = (a, b, tol = 1e-12) => Math.abs(a - b) <= tol;

/* ---------- Fitness and the update formula ---------- */
// same rule as the concept: standing out → eaten at the full pressure; camouflaged → 10% of it
assert.deepStrictEqual(G.fitness("dark", 0.5), { wd: 1 - 0.05, wl: 1 - 0.5 });
assert.deepStrictEqual(G.fitness("light", 0.5), { wd: 1 - 0.5, wl: 1 - 0.05 });
// hand check: p = 0.1 on dark bark at 50%: p' = 0.1·0.95 / (0.1·0.95 + 0.9·0.5) = 0.095 / 0.545
const s1 = G.step(0.1, 1000, "dark", 0.5);
assert.ok(close(s1.p, 0.095 / 0.545), `p' = ${s1.p}`);
assert.ok(close(s1.N, Math.min(1000, 1000 * 0.545 * 1.6)), "N' = N × mean fitness × young, capped at K");
// no predators → no change; equal fitness → no change
assert.ok(close(G.step(0.37, 800, "dark", 0).p, 0.37));
// the camouflaged colour always increases (for 0 < p < 1 and pressure > 0)
const ps = [0, 0.001, 0.1, 0.25, 0.5, 0.75, 0.9, 0.999, 1];
for (const p of ps) for (let x = 0; x <= 0.9 + 1e-9; x += 0.05) for (const bark of ["light", "dark"]) {
  const r = G.step(p, 1000, bark, x);
  assert.ok(r.p >= 0 && r.p <= 1, `p stays in [0, 1] (p=${p}, x=${x})`);
  assert.ok(r.N >= 0 && r.N <= D.K, "population stays in [0, K]");
  if (p > 0 && p < 1 && x > 0) assert.ok(bark === "dark" ? r.p > p : r.p < p, "the camouflaged colour gains");
  if (p === 0 || p === 1) assert.strictEqual(r.p, p, "a colour that is absent can't appear (no mutation)");
}
// boundaries over long runs: 200 generations of extreme settings stay within bounds
for (const bark of ["light", "dark"]) for (const x of [0, 0.45, 0.9]) {
  let p = 0.5, N = 1000;
  for (let g = 0; g < 200; g++) { ({ p, N } = G.step(p, N, bark, x)); assert.ok(p >= 0 && p <= 1 && N >= 0 && N <= D.K && Number.isFinite(p)); }
}
// the switch flips the bark only after the chosen generation
assert.strictEqual(G.barkAt({ background: "dark", switchAt: 4 }, 4), "dark");
assert.strictEqual(G.barkAt({ background: "dark", switchAt: 4 }, 5), "light");
assert.strictEqual(G.barkAt({ background: "light", switchAt: 0 }, 9), "light");
// deterministic: the same settings give the same history
assert.deepStrictEqual(G.simulate(D.levels[0], { background: "dark", pressure: 0.5, switchAt: 0 }), G.simulate(D.levels[0], { background: "dark", pressure: 0.5, switchAt: 0 }));

/* ---------- Every level: the stored solution works; brute force shows it's a real puzzle ---------- */
const pressures = []; for (let i = 0; i <= 18; i++) pressures.push(Number((i * D.pressureStep).toFixed(2)));
D.levels.forEach((L, i) => {
  const sol = L.solution, C = L.controls;
  // the stored solution is allowed by the level's controls
  if (C.background) assert.strictEqual(sol.background, C.background);
  assert.ok(sol.pressure >= C.pressure[0] - 1e-9 && sol.pressure <= C.pressure[1] + 1e-9);
  assert.ok(C.switch || sol.switchAt === 0);
  assert.ok(sol.switchAt >= 0 && sol.switchAt < L.generations);
  const h = G.simulate(L, sol), r = G.check(L, h);
  assert.ok(r.ok, `level ${i + 1} stored solution: ${r.why}`);
  assert.strictEqual(h.length, L.generations + 1);
  // brute force over every allowed setting
  let good = 0, tried = 0;
  for (const bark of C.background ? [C.background] : ["light", "dark"]) for (const x of pressures) {
    if (x < C.pressure[0] - 1e-9 || x > C.pressure[1] + 1e-9) continue;
    for (const sw of C.switch ? Array.from({ length: L.generations }, (_, k) => k) : [0]) {
      tried++;
      if (G.check(L, G.simulate(L, { background: bark, pressure: x, switchAt: sw })).ok) good++;
    }
  }
  assert.ok(good >= 1 && good < tried / 2, `level ${i + 1}: ${good} of ${tried} settings work`);
  console.log(`  level ${i + 1} (${L.title}): stored solution OK; ${good} of ${tried} settings work`);
});
// the population goal really bites: too much pressure crashes it
const L3 = D.levels[2];
assert.ok(!G.check(L3, G.simulate(L3, { background: "light", pressure: 0.9, switchAt: 0 })).ok, "90% pressure crashes the population");
assert.ok(!G.check(L3, G.simulate(L3, { background: "light", pressure: 0.1, switchAt: 0 })).ok, "10% pressure is too slow");

/* ---------- Stars and XP ---------- */
assert.deepStrictEqual([1, 2, 3, 7].map(G.starsFor), [3, 2, 1, 1]);
assert.deepStrictEqual(XP, { perSolved: 4 });
assert.strictEqual(G.xpFor([3, 0, 1], XP), 8);

console.log("All Natural Selection Challenge tests passed ✅");
