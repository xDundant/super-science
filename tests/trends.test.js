// Run with:  node tests/trends.test.js
// Trend Tapper: the data is complete and sane for elements 1–36, every generated question has exactly one
// correct element computed from the data with no tie or near-tie, the shown values never contradict the trend
// being taught, noble gases never appear in electronegativity (or radius) questions, and XP.
const assert = require("assert");
const T = require("../games/trends.js");
const K = require("../games/kit.js");
const D = require("../games/data/trends.js");
const XP = require("../xp/config.js").minigames["chemistry/trends"];

/* ---------- Data: complete and sane ---------- */
assert.strictEqual(D.elements.length, 36);
D.elements.forEach((e, i) => assert.strictEqual(e.Z, i + 1, "elements 1–36 in order"));
assert.strictEqual(new Set(D.elements.map((e) => e.sym)).size, 36);
// periods and groups follow the shape of the table: 2, 8, 8, 18 elements
assert.deepStrictEqual([1, 2, 3, 4].map((p) => D.elements.filter((e) => e.period === p).length), [2, 8, 8, 18]);
for (const p of [1, 2, 3, 4]) {
  const row = D.elements.filter((e) => e.period === p);
  assert.strictEqual(row[0].group, 1); assert.strictEqual(row[row.length - 1].group, 18, `period ${p} ends with a noble gas`);
}
for (const e of D.elements) {
  assert.ok(Number.isFinite(e.r) && e.r > 20 && e.r < 250, `${e.sym}: radius in pm`);
  assert.ok(Number.isFinite(e.ie) && e.ie > 400 && e.ie < 2400, `${e.sym}: first ionisation energy in kJ/mol`);
  if (e.group === 18 && e.sym !== "Kr") assert.strictEqual(e.en, null, `${e.sym}: no Pauling electronegativity`);
  else assert.ok(e.en >= 0.7 && e.en <= 4, `${e.sym}: Pauling electronegativity`);
}
// a few spot checks against the reference values
const S = T.bySym;
assert.strictEqual(S.F.en, 3.98, "F is the most electronegative element");
assert.strictEqual(S.K.r, 203); assert.strictEqual(S.He.ie, 2372.3, "He has the highest first IE of all");
assert.ok(S.N.ie > S.O.ie && S.Be.ie > S.B.ie, "the well-known dips are in the data (not smoothed away)");
// every element that can be asked about has the value it needs
for (const prop of Object.keys(T.PROPS)) for (const e of D.elements) if (T.eligible(prop, e)) assert.ok(Number.isFinite(e[prop]), `${e.sym} has ${prop}`);
assert.ok(!D.elements.some((e) => e.group === 18 && (T.eligible("en", e) || T.eligible("r", e))), "noble gases: never in electronegativity or radius questions");
assert.ok(!D.elements.some((e) => e.group >= 3 && e.group <= 12 && T.eligible("ie", e)), "transition metals are never asked about");
assert.ok(!T.eligible("en", S.H) && !T.eligible("ie", S.He), "H and He are never asked about");

/* ---------- The fairness checks catch real anomalies ---------- */
assert.strictEqual(T.judge({ tier: "period", prop: "ie", dir: "high", set: [S.N, S.O] }), null, "N's IE is above O's: against the simple trend, so skipped");
assert.strictEqual(T.judge({ tier: "group", prop: "r", dir: "high", set: [S.B, S.Al, S.Ga] }), null, "Al 121 pm vs Ga 122 pm: a near-tie, so skipped");
assert.strictEqual(T.judge({ tier: "group", prop: "r", dir: "high", set: [S.Li, S.Na, S.K] }), S.K);
assert.strictEqual(T.judge({ tier: "period", prop: "en", dir: "high", set: [S.Na, S.Si, S.Cl] }), S.Cl);

/* ---------- Generated questions: unique answer from the data, no ties, consistent ---------- */
const seenProps = new Set();
for (let seed = 1; seed <= 300; seed++) {
  const qs = T.makeQuestions(K.rng(seed));
  assert.strictEqual(qs.length, 10);
  assert.deepStrictEqual(qs.map((q) => q.tier), ["period", "period", "period", "period", "group", "group", "group", "mixed", "mixed", "mixed"]);
  for (const q of qs) {
    seenProps.add(q.prop + q.dir);
    assert.ok(q.set.length >= 3 && q.set.length <= 4, "3 or 4 highlighted elements");
    assert.strictEqual(new Set(q.set).size, q.set.length);
    for (const e of q.set) assert.ok(T.eligible(q.prop, e), `${e.sym} may be asked about ${q.prop}`);
    if (q.tier === "period") assert.strictEqual(new Set(q.set.map((e) => e.period)).size, 1, "same period");
    if (q.tier === "group") assert.strictEqual(new Set(q.set.map((e) => e.group)).size, 1, "same group");
    // the right answer, computed here from the data alone
    const vals = q.set.map((e) => e[q.prop]);
    const target = q.dir === "high" ? Math.max(...vals) : Math.min(...vals);
    const winners = q.set.filter((e) => e[q.prop] === target);
    assert.strictEqual(winners.length, 1, "no tie");
    assert.strictEqual(winners[0], q.answer, "the answer is the data's extreme");
    const rest = vals.filter((v) => v !== target);
    for (const v of rest) assert.ok(Math.abs(v - target) >= D.margin * Math.abs(target), `no near-tie (${v} vs ${target})`);
    assert.ok(T.trendConsistent(q.set, q.prop), "no shown pair contradicts the trend");
    assert.ok(T.explain(q).length >= 2);
  }
}
assert.strictEqual(seenProps.size, 6, "largest/smallest radius, highest/lowest EN and IE all get asked");

/* ---------- XP ---------- */
assert.deepStrictEqual(XP, { perCorrect: 3 });
assert.strictEqual(T.xpFor(8, XP), 24);

console.log("Trends: 36 elements complete; 3000 questions each with one clear answer that matches its trend");
console.log("All Trend Tapper tests passed ✅");
