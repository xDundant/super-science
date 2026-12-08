// Run with:  node tests/home.test.js
// First-run personalisation and the personalised home screen:
// onboarding only for brand-new users, Skip, Up next, the streak strip, progress counts,
// Explore everything, and the save migration (v1–v4 → v5) keeping everything.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const E = require("../xp/engine.js");
const H = require("../home/logic.js");
const ALL = ["Maths", "Physics", "Chemistry", "Biology"];
const day = (n, h = 12) => new Date(2026, 10, 10 + n, h, 0, 0); // 10 Nov 2026 + n days

// The real concept list, read from concepts/*.js in the order index.html loads them
const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const CONCEPTS = [...html.matchAll(/<script src="concepts\/([^"]+)\.js"/g)].map((m) => {
  const src = fs.readFileSync(path.join(root, `concepts/${m[1]}.js`), "utf8");
  return { id: m[1], tag: src.match(/tag: "([^"]+)"/)[1], title: m[1] };
});
assert.strictEqual(CONCEPTS.length, 15);
const ids = (tag) => CONCEPTS.filter((c) => c.tag === tag).map((c) => c.id);

/* ---------- Onboarding: brand-new users only ---------- */
const fresh = E.freshState();
assert.ok(E.VERSION >= 5, "save has the personalisation fields (v5+)");
assert.ok(E.needsOnboarding(fresh), "a brand-new user sees the welcome screen");
assert.ok(!E.needsOnboarding({ ...fresh, xp: 10 }), "never for someone with XP");
assert.ok(!E.needsOnboarding({ ...fresh, seenConcepts: ["taylor"] }), "never for someone who opened a concept");
assert.ok(!E.needsOnboarding(E.completeOnboarding(fresh, { subjects: ["Physics"], goal: "hsc" })), "not again after answering");
assert.ok(!E.needsOnboarding(E.completeOnboarding(fresh, { skipped: true })), "not again after skipping");
// Earning XP straight after skipping still never brings it back
let after = E.award(E.completeOnboarding(fresh, { skipped: true }), { type: "openConcept", conceptId: "taylor" }, day(0)).state;
assert.ok(!E.needsOnboarding(after));
// Old saves with XP never see it (they're set up like Skip); an old EMPTY save (just visited) does
for (const version of [1, 2, 3, 4]) {
  const old = E.normalizeState({ version, xp: 120, streak: 2, lastActiveDate: "2026-11-20", seenConcepts: ["vectors"] });
  assert.ok(!E.needsOnboarding(old), `v${version} save with XP: no welcome screen`);
  assert.deepStrictEqual([old.subjects, old.goal, old.onboardingDone, old.exploreEverything], [ALL, "curious", true, true], `v${version}: all subjects + Just curious`);
  const empty = E.normalizeState({ version, xp: 0 });
  assert.ok(E.needsOnboarding(empty), `v${version} save with nothing in it: still brand new`);
}

/* ---------- The first-time guided tour (save version 26: tourDone) ---------- */
assert.ok(E.VERSION >= 26, "save has tourDone (v26+)");
assert.strictEqual(fresh.tourDone, false, "a brand-new user hasn't seen the tour");
assert.strictEqual(E.completeOnboarding(fresh, { skipped: true }).tourDone, false, "finishing the welcome screen doesn't count as the tour");
const toured = E.finishTour(E.completeOnboarding(fresh, { goal: "hsc" }));
assert.strictEqual(toured.tourDone, true);
assert.strictEqual(fresh.tourDone, false, "finishTour doesn't change the original");
assert.strictEqual(E.normalizeState(JSON.parse(JSON.stringify(toured))).tourDone, true, "tourDone survives save + load");
assert.strictEqual(E.normalizeState({ ...JSON.parse(JSON.stringify(toured)), tourDone: "yes" }).tourDone, false, "only true counts");
// Older saves: anyone past the welcome screen counts as having seen it (existing players don't get it out of the blue)
assert.strictEqual(E.normalizeState({ version: 25, xp: 0, onboardingDone: true }).tourDone, true, "v25, welcome done: no tour");
assert.strictEqual(E.normalizeState({ version: 25, xp: 0, onboardingDone: false }).tourDone, false, "v25, welcome not done yet: tour after it");
assert.strictEqual(E.normalizeState({ version: 4, xp: 120, seenConcepts: ["vectors"] }).tourDone, true, "v4 player with progress: no tour");
assert.strictEqual(E.normalizeState({ version: 4, xp: 0 }).tourDone, false, "v4 empty save: still brand new");

/* ---------- Skip and Let's go ---------- */
const skipped = E.completeOnboarding(fresh, { skipped: true });
assert.deepStrictEqual(skipped.subjects, ALL, "Skip picks all four subjects");
assert.strictEqual(skipped.goal, "curious", "Skip picks Just curious");
assert.strictEqual(skipped.exploreEverything, true, "Explore everything is on after Skip");
const chose = E.completeOnboarding(fresh, { subjects: ["Biology", "Physics", "Nonsense"], goal: "hsc" });
assert.deepStrictEqual(chose.subjects, ["Physics", "Biology"], "known subjects only, in the usual order");
assert.strictEqual(chose.goal, "hsc");
assert.strictEqual(chose.exploreEverything, false);
const none = E.completeOnboarding(fresh, { subjects: [], goal: null });
assert.deepStrictEqual([none.subjects, none.goal, none.exploreEverything], [[], "curious", true], "nothing picked: show everything");
assert.strictEqual(fresh.onboardingDone, false, "the original state isn't changed");
// Where the new user lands
assert.strictEqual(H.firstConcept(CONCEPTS, []), "taylor", "no subject picked: Taylor series");
assert.strictEqual(H.firstConcept(CONCEPTS, ["Physics"]), ids("Physics")[0]);
assert.strictEqual(H.firstConcept(CONCEPTS, ["Biology", "Chemistry"]), ids("Chemistry")[0], "first chosen subject in the usual order");
assert.strictEqual(H.firstConcept(CONCEPTS, ["Maths"]), "taylor");

/* ---------- Changing choices later (Profile) ---------- */
let p = E.setPreferences(chose, { subjects: ["Maths"], goal: "curious", exploreEverything: true });
assert.deepStrictEqual([p.subjects, p.goal, p.exploreEverything], [["Maths"], "curious", true]);
p = E.setPreferences(p, { goal: "nope", exploreEverything: "yes" });
assert.deepStrictEqual([p.goal, p.exploreEverything], ["curious", true], "bad values are ignored");

/* ---------- Up next ---------- */
const st = (over) => Object.assign(E.freshState(), { onboardingDone: true }, over);
let s = st({ subjects: ["Physics"] });
assert.strictEqual(H.upNext(CONCEPTS, s).id, ids("Physics")[0], "starts with my subject");
s = st({ subjects: ["Physics"], seenConcepts: [ids("Physics")[0]] });
assert.strictEqual(H.upNext(CONCEPTS, s).id, ids("Physics")[1], "picks one I haven't opened");
s = st({ subjects: ["Physics"], seenConcepts: ids("Physics") });
const fallback = H.upNext(CONCEPTS, s);
assert.ok(fallback && !ids("Physics").includes(fallback.id), "my subject done: something else I haven't opened");
// Two chosen subjects: prefer the same subject as the last concept used
s = st({ subjects: ["Maths", "Chemistry"], lastConceptId: ids("Chemistry")[0], seenConcepts: [ids("Chemistry")[0]] });
assert.strictEqual(H.upNext(CONCEPTS, s).id, ids("Chemistry")[1], "same subject as the last one");
// ...but my chosen subjects come first, even if the last concept was from another subject
s = st({ subjects: ["Biology"], lastConceptId: ids("Physics")[0], seenConcepts: [ids("Physics")[0]] });
assert.strictEqual(H.upNext(CONCEPTS, s).tag, "Biology");
// Explore everything: every subject counts as mine, so the last subject decides
s = st({ subjects: ["Biology"], exploreEverything: true, lastConceptId: ids("Physics")[0], seenConcepts: [ids("Physics")[0]] });
assert.strictEqual(H.upNext(CONCEPTS, s).tag, "Physics");
// Never suggests something already opened; null when everything is explored
for (let k = 0; k < 15; k++) {
  const seen = CONCEPTS.slice(0, k).map((c) => c.id);
  const n = H.upNext(CONCEPTS, st({ subjects: ["Chemistry"], seenConcepts: seen }));
  assert.ok(n && !seen.includes(n.id));
}
assert.strictEqual(H.upNext(CONCEPTS, st({ seenConcepts: CONCEPTS.map((c) => c.id) })), null);
// Continue: hidden (null) for new users and for a concept that no longer exists
assert.strictEqual(H.continueConcept(CONCEPTS, st({})), null);
assert.strictEqual(H.continueConcept(CONCEPTS, st({ lastConceptId: "deleted" })), null);
assert.strictEqual(H.continueConcept(CONCEPTS, E.visitConcept(st({}), "pendulum")).id, "pendulum");

/* ---------- Progress counts ---------- */
let pr = H.progress(CONCEPTS, st({}));
assert.deepStrictEqual([pr.explored, pr.total], [0, 15], "brand new: 0 / 15");
assert.deepStrictEqual(pr.bySubject.map((x) => [x.subject, x.explored, x.total]), [["Maths", 0, 5], ["Physics", 0, 4], ["Chemistry", 0, 3], ["Biology", 0, 3]]);
pr = H.progress(CONCEPTS, st({ seenConcepts: ["taylor", "vectors", "pendulum", "ph", "enzymes", "not-a-concept"] }));
assert.strictEqual(pr.explored, 5, "5 / 15 (unknown ids aren't counted)");
assert.deepStrictEqual(pr.bySubject.map((x) => x.explored), [2, 1, 1, 1]);

/* ---------- Streak strip and activity ---------- */
let a = E.completeOnboarding(E.freshState(), { skipped: true });
a = E.award(a, { type: "openConcept", conceptId: "taylor" }, day(0)).state;   // day 0: 10 + 5 streak
a = E.award(a, { type: "openConcept", conceptId: "vectors" }, day(1)).state;  // day 1
a = E.award(a, { type: "openConcept", conceptId: "vectors" }, day(3)).state;  // already paid: no XP, no activity
a = E.recordMinigame(a, { game: "quiz", subject: "Maths", score: 3, total: 8 }, day(4)).state; // day 4
assert.deepStrictEqual(Object.keys(a.activityByDate), ["2026-11-10", "2026-11-11", "2026-11-14"]);
assert.strictEqual(a.activityByDate["2026-11-10"], 15, "XP earned that day");
const strip = H.streakStrip(a, day(4));
assert.strictEqual(strip.length, 7);
assert.deepStrictEqual(strip.map((d) => d.date), ["2026-11-08", "2026-11-09", "2026-11-10", "2026-11-11", "2026-11-12", "2026-11-13", "2026-11-14"], "7 days ending today");
assert.deepStrictEqual(strip.map((d) => d.active), [false, false, true, true, false, false, true]);
assert.deepStrictEqual(strip.map((d) => d.today), [false, false, false, false, false, false, true]);
assert.strictEqual(strip[6].label, "Sat", "14 Nov 2026 is a Saturday");
assert.ok(H.streakStrip(E.freshState(), day(0)).every((d) => !d.active), "brand new: no active days");
// Only the last 60 days are kept
let long = E.freshState();
for (let k = 0; k < 75; k++) long = E.award(long, { type: "openConcept", conceptId: "c" + k }, day(k)).state;
assert.strictEqual(Object.keys(long.activityByDate).length, 60);
assert.ok(long.activityByDate[E.dateKey(day(74))] > 0 && !(E.dateKey(day(0)) in long.activityByDate));

/* ---------- Explore everything and the grid layout ---------- */
assert.deepStrictEqual(H.sections(CONCEPTS, st({ subjects: ALL, exploreEverything: true })), { mode: "all" }, "Explore everything: one list");
assert.deepStrictEqual(H.sections(CONCEPTS, st({ subjects: [] })), { mode: "all" }, "no subjects: one list");
const g = H.sections(CONCEPTS, st({ subjects: ["Biology", "Physics"] }));
assert.strictEqual(g.mode, "grouped");
assert.deepStrictEqual(g.yours.map((x) => x.subject), ["Physics", "Biology"], "my subjects first");
assert.deepStrictEqual(g.more.map((x) => x.subject), ["Maths", "Chemistry"], "the rest under Explore more");
assert.strictEqual(g.yours.concat(g.more).reduce((n, x) => n + x.concepts.length, 0), 15, "every concept appears once");
assert.deepStrictEqual(H.sections(CONCEPTS, st({ subjects: ALL })).more, [], "all four chosen: nothing under Explore more");
assert.deepStrictEqual(H.activeSubjects(st({ subjects: ["Maths"], exploreEverything: true })), ALL, "Explore everything ignores my choices");
assert.deepStrictEqual(H.activeSubjects(st({ subjects: ["Maths"] })), ["Maths"]);

/* ---------- Badges and greeting ---------- */
const b = st({ seenConcepts: ["taylor", "vectors"], perfectConcepts: ["vectors"] });
// "New" only for a concept added in the last 14 days that hasn't been opened yet
const added = (id, date) => ({ id, added: date });
const today = new Date(2026, 11, 8, 15, 0, 0); // 8 Dec 2026, afternoon
assert.strictEqual(H.daysSinceAdded("2026-12-08", today), 0);
assert.strictEqual(H.daysSinceAdded("2026-11-25", today), 13);
assert.strictEqual(H.daysSinceAdded("2026-11-24", today), 14);
assert.strictEqual(H.badge(added("ph", "2026-11-25"), b, true, today), "new", "13 days old and unopened: New");
assert.strictEqual(H.badge(added("ph", "2026-11-24"), b, true, today), null, "14 days old: no badge");
assert.strictEqual(H.badge(added("ph", "2026-11-25"), b, true, new Date(2026, 11, 9, 9)), null, "the day after: no badge");
assert.strictEqual(H.badge(added("ph", undefined), b, true, today), null, "no date: no badge");
assert.strictEqual(H.badge(added("taylor", "2026-12-07"), b, true, today), null, "already opened: no badge");
assert.strictEqual(H.badge(added("vectors", "2020-01-01"), b, true, today), "perfect", "the perfect tick is unchanged");
// every concept file has a valid added date
for (const f of fs.readdirSync(path.join(root, "concepts"))) {
  const src = fs.readFileSync(path.join(root, "concepts", f), "utf8");
  assert.ok(/added: "\d{4}-\d{2}-\d{2}"/.test(src), `${f} has an added date`);
  assert.ok(/name: "[^"]+"/.test(src), `${f} has a plain name`);
}
assert.strictEqual(H.greeting(st({ goal: "hsc" }), day(0)).title, "Ready to revise?");
assert.strictEqual(H.greeting(st({ goal: "curious" }), day(0)).title, "Ready to explore?");
assert.ok(H.greeting(st({}), day(0)).line.includes("first XP"), "friendly line for a brand-new user");
assert.ok(H.greeting(a, day(4)).line.includes("today"));

/* ---------- Save migration keeps everything ---------- */
const v4 = {
  version: 4, xp: 640, level: 6, streak: 3, lastActiveDate: "2026-11-28",
  completedQuestions: ["taylor-3-terms", "ph-poh"], seenConcepts: ["taylor", "ph", "gas"], perfectConcepts: ["taylor"],
  unlockedAuras: ["amber", "cyan"], chosenAura: "cyan",
  minigames: { quiz: { best: { Physics: 7 } }, "physics/target": { best: { All: 15 } }, "biology/dna": { best: { All: 6 } } },
  minigameXP: { date: "2026-11-28", earned: 44 },
};
const m = E.normalizeState(JSON.parse(JSON.stringify(v4)));
assert.strictEqual(m.version, E.VERSION);
for (const k of ["xp", "streak", "lastActiveDate", "completedQuestions", "seenConcepts", "perfectConcepts", "chosenAura", "minigameXP"]) {
  assert.deepStrictEqual(m[k], v4[k], `${k} kept`);
}
assert.strictEqual(m.level, E.levelInfo(640).level);
assert.deepStrictEqual(m.minigames.quiz.best, { Physics: 7 });
assert.deepStrictEqual(m.minigames["physics/target"].best, { All: 15 });
assert.deepStrictEqual(m.minigames["biology/dna"].best, { All: 6 });
assert.deepStrictEqual(Object.keys(m.activityByDate), ["2026-11-26", "2026-11-27", "2026-11-28"], "the 3 streak days are filled in");
assert.strictEqual(m.lastConceptId, null);
// A v5 save round-trips exactly; broken values are cleaned
const v5 = E.visitConcept(E.setPreferences(m, { subjects: ["Physics"], goal: "hsc", exploreEverything: false }), "gas");
assert.deepStrictEqual(E.normalizeState(JSON.parse(JSON.stringify(v5))), v5, "v5 round trip");
const messy = E.normalizeState({ ...v5, subjects: ["Physics", 7, "Physics", "Art"], goal: "world domination", onboardingDone: "yes", activityByDate: { "2026-11-01": 5, "nope": 3, "2026-11-02": -4 } });
assert.deepStrictEqual([messy.subjects, messy.goal, messy.onboardingDone], [["Physics"], null, false]);
assert.deepStrictEqual(messy.activityByDate, { "2026-11-01": 5 });
// Through the real storage file
const Storage = require("../xp/storage.js");
const store = {};
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
store[Storage.KEY] = JSON.stringify(v4);
const loaded = Storage.load();
assert.strictEqual(loaded.xp, 640); assert.strictEqual(loaded.version, E.VERSION); assert.ok(!E.needsOnboarding(loaded));
store[Storage.KEY] = "{ broken json";
assert.deepStrictEqual(Storage.load(), E.freshState(), "a broken save never crashes, it starts fresh");
delete globalThis.localStorage;

console.log("Home: onboarding only for new users, Skip = all 4 subjects, Up next, 7-day strip, 5/15 progress, v4 → v5 keeps everything");
console.log("All home tests passed ✅");
