// Run with:  node tests/minigame-xp.test.js
// Save format v2 (migration from v1) and minigame XP with the daily cap.
const assert = require("assert");
const E = require("../xp/engine.js");
const C = require("../xp/config.js");
const M = C.minigames, Q = C.minigames.quiz;
const day = (n, h = 12) => new Date(2026, 10, 1 + n, h, 0, 0);

/* ---------- Migration: a version 1 save keeps everything ---------- */
const oldSave = {
  version: 1, xp: 437, level: 5, streak: 4, lastActiveDate: "2026-11-20",
  completedQuestions: ["taylor-3-terms", "vectors-cancel", "ph-poh"], seenConcepts: ["taylor", "vectors", "ph"],
  perfectConcepts: ["taylor"], unlockedAuras: ["amber", "cyan"], chosenAura: "cyan",
};
const migrated = E.normalizeState(JSON.parse(JSON.stringify(oldSave)));
assert.strictEqual(migrated.version, E.VERSION);
assert.strictEqual(migrated.xp, 437, "XP kept");
assert.strictEqual(migrated.level, E.levelInfo(437).level);
assert.strictEqual(migrated.streak, 4);
assert.strictEqual(migrated.lastActiveDate, "2026-11-20");
assert.deepStrictEqual(migrated.completedQuestions, oldSave.completedQuestions);
assert.deepStrictEqual(migrated.seenConcepts, oldSave.seenConcepts);
assert.deepStrictEqual(migrated.perfectConcepts, oldSave.perfectConcepts);
assert.strictEqual(migrated.chosenAura, "cyan");
assert.deepStrictEqual(migrated.minigames, Object.fromEntries(E.GAMES.map((g) => [g, { best: {} }])), "new minigame data starts empty");
assert.deepStrictEqual(migrated.minigameXP, { date: null, earned: 0 });
// Re-loading a v2 save keeps minigame data; bad values are dropped
const v2 = E.normalizeState({ ...migrated, minigames: { quiz: { best: { Physics: 6, Maths: "lots", Biology: -3 } } }, minigameXP: { date: "2026-11-21", earned: 999 } });
assert.deepStrictEqual(v2.minigames.quiz.best, { Physics: 6 });
assert.deepStrictEqual(v2.minigameXP, { date: "2026-11-21", earned: M.dailyCap }, "earned can't exceed the cap");
assert.deepStrictEqual(E.normalizeState({ version: 99, xp: 50 }), E.freshState(), "unknown future version starts fresh");
// Storage round trip of an old save
const Storage = require("../xp/storage.js");
const fake = {};
globalThis.localStorage = { getItem: (k) => (k in fake ? fake[k] : null), setItem: (k, v) => { fake[k] = String(v); }, removeItem: (k) => { delete fake[k]; } };
fake[Storage.KEY] = JSON.stringify(oldSave);
const loaded = Storage.load();
assert.strictEqual(loaded.xp, 437); assert.strictEqual(loaded.version, E.VERSION);
// A version 2 save (quiz best scores, today's minigame XP) keeps everything too
const v2Save = { ...oldSave, version: 2, minigames: { quiz: { best: { Physics: 7, Mixed: 4 } } }, minigameXP: { date: "2026-11-21", earned: 22 } };
const fromV2 = E.normalizeState(JSON.parse(JSON.stringify(v2Save)));
assert.strictEqual(fromV2.version, E.VERSION);
assert.strictEqual(fromV2.xp, 437);
assert.deepStrictEqual(fromV2.minigames.quiz.best, { Physics: 7, Mixed: 4 }, "v2 quiz best scores kept");
assert.deepStrictEqual(fromV2.minigames.estimate.best, {}, "new games start empty");
assert.deepStrictEqual(fromV2.minigameXP, { date: "2026-11-21", earned: 22 });
// A version 3 save (all five Mixed games) is upgraded to v4: everything kept, signature games start empty
const v3Save = { ...oldSave, version: 3, minigames: { quiz: { best: { Physics: 7 } }, estimate: { best: { All: 12 } }, mistake: { best: { All: 4 } } }, minigameXP: { date: "2026-11-25", earned: 40 } };
const fromV3 = E.normalizeState(JSON.parse(JSON.stringify(v3Save)));
assert.ok(E.VERSION >= 4);
assert.strictEqual(fromV3.version, E.VERSION);
assert.strictEqual(fromV3.xp, 437);
assert.deepStrictEqual(fromV3.minigames.quiz.best, { Physics: 7 });
assert.deepStrictEqual(fromV3.minigames.estimate.best, { All: 12 });
assert.deepStrictEqual(fromV3.minigames.mistake.best, { All: 4 });
assert.deepStrictEqual(fromV3.minigames["physics/target"].best, {}, "signature games start empty");
assert.deepStrictEqual(fromV3.minigameXP, { date: "2026-11-25", earned: 40 });
// A v4 signature best score survives a reload
const v4 = E.normalizeState(JSON.parse(JSON.stringify(E.recordMinigame(fromV3, { game: "physics/target", score: 15, total: 18, xp: 10 }, day(30)).state)));
assert.deepStrictEqual(v4.minigames["physics/target"].best, { All: 15 });
assert.strictEqual(M.dailyCap, 100, "daily minigame cap is 100 XP");
// A version 5 save (personalised, before Orbit Launcher) is upgraded: everything kept, Orbit starts empty
const v5Save = { ...oldSave, version: 5, subjects: ["Physics"], goal: "hsc", onboardingDone: true, exploreEverything: false, lastConceptId: "vectors",
  activityByDate: { "2026-11-29": 30 }, minigames: { "physics/target": { best: { All: 12 } } }, minigameXP: { date: "2026-11-29", earned: 70 } };
const fromV5 = E.normalizeState(JSON.parse(JSON.stringify(v5Save)));
assert.ok(E.VERSION >= 6);
assert.strictEqual(fromV5.version, E.VERSION);
assert.deepStrictEqual([fromV5.xp, fromV5.subjects, fromV5.goal, fromV5.onboardingDone, fromV5.lastConceptId], [437, ["Physics"], "hsc", true, "vectors"], "v5 choices kept");
assert.deepStrictEqual(fromV5.minigames["physics/target"].best, { All: 12 });
assert.deepStrictEqual(fromV5.minigames["physics/orbit"].best, {}, "Orbit Launcher starts empty");
assert.deepStrictEqual(fromV5.minigameXP, { date: "2026-11-29", earned: 70 });
// A best score for the new game survives a reload
const v6 = E.normalizeState(JSON.parse(JSON.stringify(E.recordMinigame(fromV5, { game: "physics/orbit", score: 9, total: 12, xp: 14 }, day(30)).state)));
assert.deepStrictEqual(v6.minigames["physics/orbit"].best, { All: 9 });
// A version 6 save (before Charge Steering) keeps its Orbit best; Charge Steering starts empty
const fromV6 = E.normalizeState(JSON.parse(JSON.stringify({ ...v6, version: 6 })));
assert.deepStrictEqual(fromV6.minigames["physics/orbit"].best, { All: 9 });
assert.deepStrictEqual(fromV6.minigames["physics/charges"].best, {}, "Charge Steering starts empty");
// A version 7 save (before Collision Predictor): Collision Predictor starts empty
const fromV7 = E.normalizeState(JSON.parse(JSON.stringify({ ...fromV6, version: 7 })));
assert.deepStrictEqual(fromV7.minigames["physics/orbit"].best, { All: 9 });
assert.deepStrictEqual(fromV7.minigames["physics/collision"].best, {}, "Collision Predictor starts empty");
// A version 8 save (before Energy Coaster): Energy Coaster starts empty
const fromV8 = E.normalizeState(JSON.parse(JSON.stringify({ ...fromV7, version: 8 })));
assert.deepStrictEqual(fromV8.minigames["physics/orbit"].best, { All: 9 });
assert.deepStrictEqual(fromV8.minigames["physics/coaster"].best, {}, "Energy Coaster starts empty");
// A version 9 save (before Laser Refraction): Laser Refraction starts empty
const fromV9 = E.normalizeState(JSON.parse(JSON.stringify({ ...fromV8, version: 9 })));
assert.deepStrictEqual(fromV9.minigames["physics/orbit"].best, { All: 9 });
assert.deepStrictEqual(fromV9.minigames["physics/refraction"].best, {}, "Laser Refraction starts empty");
// A version 10 save (before the new maths games): Unit Circle Sprint starts empty
const fromV10 = E.normalizeState(JSON.parse(JSON.stringify({ ...fromV9, version: 10 })));
assert.deepStrictEqual(fromV10.minigames["physics/refraction"].best, {});
assert.deepStrictEqual(fromV10.minigames["physics/orbit"].best, { All: 9 });
assert.deepStrictEqual(fromV10.minigames["maths/unitcircle"].best, {}, "Unit Circle Sprint starts empty");
// A version 11 save: Riemann Hunter starts empty
const fromV11 = E.normalizeState(JSON.parse(JSON.stringify({ ...fromV10, version: 11 })));
assert.deepStrictEqual(fromV11.minigames["physics/orbit"].best, { All: 9 });
assert.deepStrictEqual(fromV11.minigames["maths/riemann"].best, {}, "Riemann Hunter starts empty");
// A version 12 save: Slope Detective starts empty
const fromV12 = E.normalizeState(JSON.parse(JSON.stringify({ ...fromV11, version: 12 })));
assert.deepStrictEqual(fromV12.minigames["physics/orbit"].best, { All: 9 });
assert.deepStrictEqual(fromV12.minigames["maths/slope"].best, {}, "Slope Detective starts empty");
// A version 13 save: Pattern Hunter starts empty
const fromV13 = E.normalizeState(JSON.parse(JSON.stringify({ ...fromV12, version: 13 })));
assert.deepStrictEqual(fromV13.minigames["physics/orbit"].best, { All: 9 });
assert.deepStrictEqual(fromV13.minigames["maths/pattern"].best, {}, "Pattern Hunter starts empty");
// A version 14 save: Exponential Escape starts empty
const fromV14 = E.normalizeState(JSON.parse(JSON.stringify({ ...fromV13, version: 14 })));
assert.deepStrictEqual(fromV14.minigames["physics/orbit"].best, { All: 9 });
assert.deepStrictEqual(fromV14.minigames["maths/exponential"].best, {}, "Exponential Escape starts empty");
// A version 15 save: Titration Timing starts empty
const fromV15 = E.normalizeState(JSON.parse(JSON.stringify({ ...fromV14, version: 15 })));
assert.deepStrictEqual(fromV15.minigames["physics/orbit"].best, { All: 9 });
assert.deepStrictEqual(fromV15.minigames["chemistry/titration"].best, {}, "Titration Timing starts empty");
// A version 16 save: Mole Master starts empty
const fromV16 = E.normalizeState(JSON.parse(JSON.stringify({ ...fromV15, version: 16 })));
assert.deepStrictEqual(fromV16.minigames["physics/orbit"].best, { All: 9 });
assert.deepStrictEqual(fromV16.minigames["chemistry/mole"].best, {}, "Mole Master starts empty");
// A version 17 save: Trend Tapper starts empty
const fromV17 = E.normalizeState(JSON.parse(JSON.stringify({ ...fromV16, version: 17 })));
assert.deepStrictEqual(fromV17.minigames["physics/orbit"].best, { All: 9 });
assert.deepStrictEqual(fromV17.minigames["chemistry/trends"].best, {}, "Trend Tapper starts empty");
// A version 18 save: Equilibrium Balancer starts empty
const fromV18 = E.normalizeState(JSON.parse(JSON.stringify({ ...fromV17, version: 18 })));
assert.deepStrictEqual(fromV18.minigames["physics/orbit"].best, { All: 9 });
assert.deepStrictEqual(fromV18.minigames["chemistry/equilibrium"].best, {}, "Equilibrium Balancer starts empty");
// A version 19 save: Reaction Racer starts empty
const fromV19 = E.normalizeState(JSON.parse(JSON.stringify({ ...fromV18, version: 19 })));
assert.deepStrictEqual(fromV19.minigames["physics/orbit"].best, { All: 9 });
assert.deepStrictEqual(fromV19.minigames["chemistry/rates"].best, {}, "Reaction Racer starts empty");
// A version 20 save: Breed the Pea starts empty
const fromV20 = E.normalizeState(JSON.parse(JSON.stringify({ ...fromV19, version: 20 })));
assert.deepStrictEqual(fromV20.minigames["physics/orbit"].best, { All: 9 });
assert.deepStrictEqual(fromV20.minigames["biology/breed"].best, {}, "Breed the Pea starts empty");
// A version 21 save: Enzyme Tuner starts empty
const fromV21 = E.normalizeState(JSON.parse(JSON.stringify({ ...fromV20, version: 21 })));
assert.deepStrictEqual(fromV21.minigames["physics/orbit"].best, { All: 9 });
assert.deepStrictEqual(fromV21.minigames["biology/enzyme"].best, {}, "Enzyme Tuner starts empty");
// A version 22 save: Natural Selection Challenge starts empty
const fromV22 = E.normalizeState(JSON.parse(JSON.stringify({ ...fromV21, version: 22 })));
assert.deepStrictEqual(fromV22.minigames["physics/orbit"].best, { All: 9 });
assert.deepStrictEqual(fromV22.minigames["biology/selection"].best, {}, "Natural Selection Challenge starts empty");
// A version 23 save: Food Web Balancer starts empty
const fromV23 = E.normalizeState(JSON.parse(JSON.stringify({ ...fromV22, version: 23 })));
assert.deepStrictEqual(fromV23.minigames["physics/orbit"].best, { All: 9 });
assert.deepStrictEqual(fromV23.minigames["biology/foodweb"].best, {}, "Food Web Balancer starts empty");
// A version 24 save: Osmosis Challenge starts empty
const fromV24 = E.normalizeState(JSON.parse(JSON.stringify({ ...fromV23, version: 24 })));
assert.deepStrictEqual(fromV24.minigames["physics/orbit"].best, { All: 9 });
assert.deepStrictEqual(fromV24.minigames["biology/osmosis"].best, {}, "Osmosis Challenge starts empty");
// A save from a newer version than this app knows about is not trusted (starts fresh)
assert.strictEqual(E.normalizeState({ ...v5Save, version: E.VERSION + 1 }).xp, 0);
delete globalThis.localStorage;
console.log("Migration: v1 save with 437 XP → v" + migrated.version + " with", migrated.xp, "XP, all progress kept");

/* ---------- Minigame XP ---------- */
let s = { ...E.freshState(), lastActiveDate: E.dateKey(day(0)), streak: 1 }; // already earned today (no streak bonus noise)
let r = E.recordMinigame(s, { game: "quiz", subject: "Physics", score: 6, total: 8 }, day(0));
assert.strictEqual(r.paid, 6 * Q.perCorrect, "+2 per correct");
assert.strictEqual(r.total, 12);
assert.ok(r.newBest && r.state.minigames.quiz.best.Physics === 6);
s = r.state;
r = E.recordMinigame(s, { game: "quiz", subject: "Physics", score: 8, total: 8 }, day(0));
assert.strictEqual(r.paid, 8 * Q.perCorrect + Q.perfectBonus, "+10 bonus for 8/8");
assert.strictEqual(r.state.minigames.quiz.best.Physics, 8);
s = r.state;
assert.strictEqual(E.minigameXPLeft(s, day(0)), M.dailyCap - 12 - 26);
// A worse score doesn't replace the best
r = E.recordMinigame(s, { game: "quiz", subject: "Physics", score: 3, total: 8 }, day(0));
assert.strictEqual(r.state.minigames.quiz.best.Physics, 8); assert.ok(!r.newBest);
s = r.state;
// Other games pass their own XP; it shares the same daily cap
const left = E.minigameXPLeft(s, day(0));
r = E.recordMinigame(s, { game: "estimate", score: 14, total: 18, xp: 999 }, day(0));
assert.strictEqual(r.paid, left, "only what's left under the cap"); assert.ok(r.capped);
assert.deepStrictEqual(r.state.minigames.estimate.best, { All: 14 }, "games without subjects save under 'All'");
s = r.state;

/* ---------- Daily cap ---------- */
assert.strictEqual(E.minigameXPLeft(s, day(0)), 0);
const xpBefore = s.xp;
for (let i = 0; i < 50; i++) {
  r = E.recordMinigame(s, { game: "quiz", subject: "Mixed", score: 8, total: 8 }, day(0, 20));
  assert.strictEqual(r.total, 0, "no XP once the cap is reached"); assert.ok(r.capped);
  s = r.state;
}
assert.strictEqual(s.xp, xpBefore, "playing 50 more perfect games the same day adds 0 XP");
assert.strictEqual(s.minigames.quiz.best.Mixed, 8, "best scores still save at the cap");
// Next day the cap resets
r = E.recordMinigame(s, { game: "quiz", subject: "Maths", score: 5, total: 8 }, day(1));
assert.strictEqual(r.paid, 10); assert.strictEqual(E.minigameXPLeft(r.state, day(1)), M.dailyCap - 10);
// Over a whole day of play, minigames can never pay more than the cap
s = E.freshState(); let fromGames = 0;
for (let i = 0; i < 30; i++) { r = E.recordMinigame(s, { game: "quiz", subject: "Mixed", score: 1 + (i % 8), total: 8 }, day(2, 9)); fromGames += r.paid; s = r.state; }
assert.strictEqual(fromGames, M.dailyCap);
// The cap doesn't block the once-a-day streak bonus (that isn't minigame XP)
r = E.recordMinigame(E.freshState(), { game: "quiz", subject: "Maths", score: 2, total: 8 }, day(3));
assert.deepStrictEqual(r.gains.map((g) => g.amount), [4, C.streak.start]);
console.log(`Minigame XP: +${Q.perCorrect} per correct, +${Q.perfectBonus} for 8/8, capped at ${M.dailyCap}/day (50 extra perfect games added 0 XP)`);
console.log("All minigame XP tests passed ✅");
