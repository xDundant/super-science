// Run with:  node tests/odds.test.js
// Beat the Odds: every exact probability is checked against a brute-force count (listing every
// possible outcome) or, where that's too big, a seeded simulation of its own trial(). No ties.
const assert = require("assert");
const G = require("../games/odds.js");
const D = require("../games/data/odds.js");
const { rng } = require("../games/kit.js");
const XP = require("../xp/config.js").minigames["maths/odds"];

const M = Object.fromEntries(D.MATCHUPS.map((m) => [m.id, m]));
assert.strictEqual(D.MATCHUPS.length, 12, "12 matchups");
assert.strictEqual(new Set(D.MATCHUPS.map((m) => m.id)).size, 12, "unique ids");
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

/* ---------- Brute force: list every outcome and count ---------- */
// Every sequence of n values from 0…k−1 (e.g. all 6⁴ rolls of 4 dice)
function* seqs(n, k) { const a = new Array(n).fill(0); while (true) { yield a; let i = n - 1; while (i >= 0 && ++a[i] === k) a[i--] = 0; if (i < 0) return; } }
const frac = (n, k, test) => { let hit = 0, all = 0; for (const s of seqs(n, k)) { all++; if (test(s)) hit++; } return hit / all; };
// Every set of k different cards from 52 (card c: rank c % 13, 0 = ace; suit ⌊c/13⌋, 0 = hearts, 1 = diamonds)
function cardFrac(k, test) {
  let hit = 0, all = 0; const pick = [];
  (function go(start) {
    if (pick.length === k) { all++; if (test(pick)) hit++; return; }
    for (let c = start; c < 52; c++) { pick.push(c); go(c + 1); pick.pop(); }
  })(0);
  return hit / all;
}
const sixes = (s) => s.filter((d) => d === 5).length; // dice faces are 0…5 here, so 5 means a 6
const heads = (s) => s.filter((c) => c === 1).length;
const sum = (s) => s.reduce((a, d) => a + d + 1, 0);
const brute = {
  "de-mere.a": () => frac(4, 6, (s) => sixes(s) >= 1),
  "heads-vs-five.a": () => frac(3, 2, (s) => heads(s) >= 1),
  "heads-vs-five.b": () => frac(1, 6, (s) => s[0] + 1 >= 5),
  "aces-hearts.a": () => cardFrac(2, (h) => h.every((c) => c % 13 === 0)),
  "aces-hearts.b": () => cardFrac(2, (h) => h.every((c) => Math.floor(c / 13) === 0)),
  "seven-eight.a": () => frac(2, 6, (s) => sum(s) === 7),
  "seven-eight.b": () => frac(2, 6, (s) => sum(s) === 8),
  "half-heads.a": () => frac(4, 2, (s) => heads(s) === 2),
  "half-heads.b": () => frac(10, 2, (s) => heads(s) === 5),
  "newton-pepys.a": () => frac(6, 6, (s) => sixes(s) >= 1),
  "double-face.a": () => frac(2, 6, (s) => s[0] === s[1]),
  "double-face.b": () => cardFrac(1, (h) => h[0] % 13 >= 10),
  "red-red.a": () => cardFrac(2, (h) => h.every((c) => Math.floor(c / 13) <= 1)),
  "red-red.b": () => frac(2, 2, (s) => heads(s) === 2),
  "your-birthday.b": () => cardFrac(1, (h) => h[0] % 13 === 0),
  "galileo.a": () => frac(3, 6, (s) => sum(s) === 10),
  "galileo.b": () => frac(3, 6, (s) => sum(s) === 9),
  "ace-in-hand.a": () => cardFrac(5, (h) => h.some((c) => c % 13 === 0)), // all 2,598,960 hands
  "ace-in-hand.b": () => frac(2, 6, (s) => sixes(s) >= 1),
  "birthday-23.b": () => frac(1, 2, (s) => s[0] === 1),
};
let bruteCount = 0, simCount = 0;
for (const m of D.MATCHUPS) for (const side of ["a", "b"]) {
  const key = `${m.id}.${side}`, e = m[side], p = e.p();
  assert.ok(p > 0 && p < 1, `${key}: a real probability`);
  if (brute[key]) {
    near(p, brute[key](), 1e-12, `${key} matches the brute-force count`);
    bruteCount++;
  }
  // Every event (brute-forced or not) is also checked against a seeded simulation of its own trial()
  const n = brute[key] ? 20000 : 200000;
  const r = rng(1000 + simCount + bruteCount);
  let hits = 0;
  for (let i = 0; i < n; i++) if (e.trial(r)) hits++;
  const sd = Math.sqrt((p * (1 - p)) / n);
  near(hits / n, p, 4.5 * sd + 1e-9, `${key}: simulation agrees with the formula`);
  simCount++;
}
// The ones that are too big to list are known textbook values
near(M["de-mere"].b.p(), 0.4914, 5e-5, "1 − (35/36)²⁴");
near(M["birthday-23"].a.p(), 0.5073, 5e-5, "23-person birthday problem");
near(M["newton-pepys"].b.p(), 0.6187, 5e-5, "at least two 6s in 12 rolls");
near(M["your-birthday"].a.p(), 0.06115, 5e-5, "your birthday among 23");
// Exact fractions
near(M["galileo"].a.p(), 27 / 216, 1e-15, "27/216");
near(M["galileo"].b.p(), 25 / 216, 1e-15, "25/216");
near(M["aces-hearts"].a.p(), 6 / 1326, 1e-15, "6/1326");
near(M["half-heads"].b.p(), 252 / 1024, 1e-15, "252/1024");

/* ---------- No ties, and some are close ---------- */
const gaps = D.MATCHUPS.map((m) => Math.abs(m.a.p() - m.b.p()));
gaps.forEach((g, i) => assert.ok(g > 0.002, `${D.MATCHUPS[i].id}: not a tie (gap ${g})`));
// Shown to 1 decimal place, the two percentages are never the same either
D.MATCHUPS.forEach((m) => assert.notStrictEqual(G.pct(m.a.p()), G.pct(m.b.p()), `${m.id}: different on screen`));
assert.ok(gaps.filter((g) => g < 0.03).length >= 4, "at least 4 close matchups (under 3 points apart)");
// The brief's matchups are included
for (const id of ["de-mere", "birthday-23", "heads-vs-five", "aces-hearts"]) assert.ok(M[id], id);

/* ---------- Rounds, judging, simulation ---------- */
const rounds = G.pickRounds(D.MATCHUPS, D.rounds, rng(3));
assert.strictEqual(rounds.length, 8);
assert.strictEqual(new Set(rounds.map((m) => m.id)).size, 8);
for (const m of rounds) {
  const w = G.winner(m);
  assert.ok(G.judge(m, w) && !G.judge(m, w === "a" ? "b" : "a"));
  assert.ok(m[w].p() > m[w === "a" ? "b" : "a"].p());
}
// Sides get swapped sometimes (so the answer isn't always A)
const sides = new Set(); for (let s = 1; s < 30; s++) G.pickRounds(D.MATCHUPS, 8, rng(s)).forEach((m) => sides.add(G.winner(m)));
assert.deepStrictEqual([...sides].sort(), ["a", "b"]);
const counts = G.runTrials(M["seven-eight"], { a: 0, b: 0, n: 0 }, 1000, rng(9));
assert.strictEqual(counts.n, 1000);
assert.ok(counts.a > 100 && counts.a < 240 && counts.b > 80 && counts.b < 200, "1,000 trials land near 16.7% and 13.9%");
assert.strictEqual(G.pct(0.5073), "50.7%"); assert.strictEqual(G.pct(6 / 1326), "0.45%");

/* ---------- XP ---------- */
assert.deepStrictEqual(XP, { perCorrect: 3 });
assert.strictEqual(G.xpFor(8, XP), 24);
[0, 4, 6, 8].forEach((n) => assert.ok(G.message(n, 8).length > 5));

console.log(`Beat the Odds: ${bruteCount} probabilities brute-forced, ${simCount} simulated; 12 matchups, no ties`);
console.log("All Beat the Odds tests passed ✅");
