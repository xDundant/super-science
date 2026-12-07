// Run with:  node tests/foodweb.test.js
// Food Web Balancer: the model equations, the RK4 integrator is stable and accurate (halving the step changes
// nothing that matters; it matches the exact logistic curve when there are no foxes), populations never go
// negative, each level's stored solution survives and was the brute-force best; and XP.
const assert = require("assert");
const G = require("../games/foodweb.js");
const D = require("../games/data/foodweb.js");
const XP = require("../xp/config.js").minigames["biology/foodweb"];
const S = D.sliders, TH = D.threshold;

/* ---------- The equations ---------- */
const P0 = { r: 1, a: 0.02, b: 0.25, m: 0.5 };
// dx/dt = r x (1 − x/K) − a x y ;  dy/dt = b a x y − m y   (hand check at x = 100, y = 10, K = 200)
const [dx, dy] = G.deriv(P0, 200, 100, 10);
assert.ok(Math.abs(dx - (1 * 100 * 0.5 - 0.02 * 100 * 10)) < 1e-12 && Math.abs(dy - (0.25 * 0.02 * 100 * 10 - 0.5 * 10)) < 1e-12);
// the balance point really is still: both rates zero
for (const L of D.levels) for (let K = S.K.min; K <= S.K.max; K += S.K.step) {
  const eq = G.equilibrium(L, K);
  if (eq.y <= 0) continue;
  const [ex, ey] = G.deriv(L, K, eq.x, eq.y);
  assert.ok(Math.abs(ex) < 1e-9 && Math.abs(ey) < 1e-9, "rates are zero at the balance point");
}

/* ---------- The integrator ---------- */
// no foxes: rabbits follow the exact logistic curve x(t) = K / (1 + (K/x0 − 1) e^(−rt))
{
  const K = 400, x0 = 20, r = { ...P0, r: 0.8 };
  const run = G.simulate(r, { rabbits: x0, foxes: 0, K });
  for (const p of run.samples.filter((_, i) => i % 50 === 0)) {
    const exact = K / (1 + (K / x0 - 1) * Math.exp(-0.8 * p.t));
    assert.ok(Math.abs(p.x - exact) < 1e-6, `logistic at t=${p.t}: ${p.x} vs ${exact}`);
    assert.strictEqual(p.y, 0, "no foxes stay no foxes");
  }
}
// no rabbits: foxes decay exactly as y0 e^(−mt)
{
  const run = G.simulate(P0, { rabbits: 0, foxes: 30, K: 300 });
  const last = run.samples[run.samples.length - 1];
  assert.ok(Math.abs(last.y - 30 * Math.exp(-0.5 * 60)) < 1e-9);
}
// stable: halving the step size barely changes the answer, for every level, at the stored solution and at extremes
for (const L of D.levels) for (const s of [L.solution, { rabbits: S.rabbits.max, foxes: S.foxes.min, K: S.K.max }, { rabbits: S.rabbits.min, foxes: S.foxes.max, K: S.K.min }]) {
  const a = G.simulate(L, s, D.dt), b = G.simulate(L, s, D.dt / 2);
  assert.ok(Math.abs(a.end.x - b.end.x) <= 1e-6 * Math.max(1, b.end.x) && Math.abs(a.end.y - b.end.y) <= 1e-6 * Math.max(1, b.end.y), `step-size independent (${L.title})`);
  assert.strictEqual(a.ok, b.ok);
}

/* ---------- Never negative, never blows up; brute force over every slider setting ---------- */
const grid = (L) => {
  const out = [];
  for (let x = S.rabbits.min; x <= S.rabbits.max; x += S.rabbits.step) for (let y = S.foxes.min; y <= S.foxes.max; y += S.foxes.step) for (let K = S.K.min; K <= S.K.max; K += S.K.step) {
    if (L.fixed && Object.entries(L.fixed).some(([k, v]) => ({ rabbits: x, foxes: y, K })[k] !== v)) continue;
    out.push({ rabbits: x, foxes: y, K });
  }
  return out;
};
D.levels.forEach((L, i) => {
  let ok = 0, best = null;
  const settings = grid(L);
  for (const s of settings) {
    const r = G.simulate(L, s);
    for (const p of r.samples) assert.ok(p.x >= 0 && p.y >= 0 && Number.isFinite(p.x) && Number.isFinite(p.y) && p.x < 5 * S.K.max && p.y < 1000, "never negative or exploding");
    assert.ok(r.minX >= 0 && r.minY >= 0);
    if (r.ok) {
      ok++;
      const margin = Math.min(r.minX / TH.rabbits, r.minY / TH.foxes);
      if (!best || margin > best.margin) best = { margin, s };
    }
  }
  // the stored solution survives, is allowed by the sliders, and is the brute-force search's best setting
  const sol = L.solution, r = G.simulate(L, sol);
  assert.ok(r.ok, `level ${i + 1} stored solution survives`);
  assert.ok(settings.some((s) => s.rabbits === sol.rabbits && s.foxes === sol.foxes && s.K === sol.K), "the stored solution is a slider setting");
  assert.deepStrictEqual(sol, best.s, `level ${i + 1}: stored solution is the brute-force best`);
  assert.ok(ok < settings.length, `level ${i + 1} can be failed`);
  console.log(`  level ${i + 1} (${L.title}): ${ok} of ${settings.length} settings survive; stored ${sol.rabbits} rabbits, ${sol.foxes} foxes, K ${sol.K} (lowest ${Math.round(r.minX)} rabbits, ${r.minY.toFixed(1)} foxes)`);
});

/* ---------- Stars and XP ---------- */
assert.deepStrictEqual([1, 2, 3, 9].map(G.starsFor), [3, 2, 1, 1]);
assert.deepStrictEqual(XP, { perSolved: 4 });
assert.strictEqual(G.xpFor([3, 2, 0, 0, 1], XP), 12);

console.log("All Food Web Balancer tests passed ✅");
