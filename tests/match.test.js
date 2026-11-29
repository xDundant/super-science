// Run with:  node tests/match.test.js
// Match the Graph: the match % metric, seeded targets, and every round's data.
const assert = require("assert");
const G = require("../games/match.js");
const { ROUNDS } = require("../games/data/match.js");
const { rng } = require("../games/kit.js");
const XP = require("../xp/config.js").minigames.match;

assert.strictEqual(ROUNDS.length, 5, "5 rounds");
assert.deepStrictEqual(ROUNDS.map((r) => r.params.length), [1, 2, 3, 2, 2], "sliders per round");

for (const round of ROUNDS) {
  const start = G.startValues(round);
  for (const q of round.params) {
    assert.ok(q.min < q.max && q.step > 0, `${round.id}.${q.key}: range`);
    assert.ok(Math.abs(G.stepsOf(q) - (q.max - q.min) / q.step) < 1e-9, `${round.id}.${q.key}: range is whole steps`);
    assert.ok(q.start >= q.min && q.start <= q.max, `${round.id}.${q.key}: start inside range`);
  }

  // Matching parameters give 100%
  assert.strictEqual(G.matchPercent(round, start, start), 100, `${round.id}: same curve = 100%`);

  for (let seed = 1; seed <= 200; seed++) {
    const t = G.makeTarget(round, rng(seed));
    // Target is reachable exactly: on the slider steps and inside the ranges
    for (const q of round.params) {
      const i = (t[q.key] - q.min) / q.step;
      assert.ok(Math.abs(i - Math.round(i)) < 1e-6 && t[q.key] >= q.min - 1e-9 && t[q.key] <= q.max + 1e-9, `${round.id} seed ${seed}: ${q.key}=${t[q.key]} on a step`);
    }
    assert.strictEqual(G.matchPercent(round, t, t), 100);
    if (round.fits) assert.ok(round.fits(t), `${round.id} seed ${seed}: target follows the round's rule`);
    // The starting sliders are not already solved
    assert.ok(G.matchPercent(round, start, t) < 80, `${round.id} seed ${seed}: doesn't start nearly solved`);
    // Symmetric: comparing A with B is the same as B with A
    assert.ok(Math.abs(G.matchPercent(round, start, t) - G.matchPercent(round, t, start)) < 1e-9, `${round.id}: symmetric`);
  }

  // Seedable: the same seed gives the same target
  assert.deepStrictEqual(G.makeTarget(round, rng(77)), G.makeTarget(round, rng(77)));

  // Being off lowers the match, and further off lowers it more
  const t = G.makeTarget(round, rng(3));
  for (const q of round.params) {
    const dir = t[q.key] + 6 * q.step <= q.max ? 1 : -1;
    const off = (n) => G.matchPercent(round, t, { ...t, [q.key]: t[q.key] + dir * n * q.step });
    assert.ok(off(1) < 100, `${round.id}.${q.key}: one step off < 100%`);
    assert.ok(off(6) < off(1), `${round.id}.${q.key}: further off is worse (${off(6)} vs ${off(1)})`);
  }
  // Always between 0 and 100
  const far = Object.fromEntries(round.params.map((q) => [q.key, q.max]));
  const near = Object.fromEntries(round.params.map((q) => [q.key, q.min]));
  const m = G.matchPercent(round, far, near);
  assert.ok(m >= 0 && m <= 100);
}

// The metric itself on a simple hand-checked case: y = A sin x, A = 1 vs A = 2 differ by |sin x| on average 2/π,
// half-height is 4, so match = 100 × (1 − (2/π)/4) ≈ 84.1% (over a whole number of periods it's exact; close enough here).
const sine = ROUNDS[0];
const m12 = G.matchPercent(sine, { A: 1 }, { A: 2 });
assert.ok(Math.abs(m12 - 100 * (1 - 2 / Math.PI / 4)) < 1, `A=1 vs A=2 ≈ 84% (${m12})`);
// One slider step off in round 1 still solves it; a few steps doesn't
assert.ok(G.matchPercent(sine, { A: 2 }, { A: 2.1 }) >= G.SOLVED_AT);
assert.ok(G.matchPercent(sine, { A: 2 }, { A: 2.6 }) < G.SOLVED_AT);

// Scoring
assert.strictEqual(G.roundScore({ solved: true, star: true }), 2);
assert.strictEqual(G.roundScore({ solved: true, star: false }), 1);
assert.strictEqual(G.roundScore({ solved: false, star: false }), 0);
const res = [{ solved: true, star: true }, { solved: true, star: false }, { solved: false, star: false }];
assert.strictEqual(G.xpFor(res, XP), 2 * XP.perSolved + XP.perStar);
assert.strictEqual(XP.perSolved, 5);
[0, 3, 6, 10].forEach((s) => assert.ok(G.message(s, 10).length > 5));

console.log("All Match the Graph tests passed ✅");
