// Run with:  node tests/unitcircle.test.js
// Unit Circle Sprint: every exact value matches Math.sin / Math.cos / Math.tan within 1e-12 (tan "undefined"
// exactly where cos = 0), the exact forms are tidy, wrong options never equal the right answer, and XP.
const assert = require("assert");
const U = require("../games/unitcircle.js");
const K = require("../games/kit.js");
const D = require("../games/data/unitcircle.js");
const XP = require("../xp/config.js").minigames["maths/unitcircle"];
const RAD = Math.PI / 180;

/* ---------- Exact arithmetic ---------- */
assert.deepStrictEqual(U.exact(2, 4, 12), { p: 1, q: 1, r: 3 }, "(2/4)√12 = (1/2) · 2√3 = √3");
assert.strictEqual(U.text(U.div(U.exact(1, 2, 1), U.exact(1, 2, 3))), "√3/3", "(1/2) ÷ (√3/2) = 1/√3 = √3/3");
assert.ok(U.div(U.exact(1, 1, 1), U.exact(0, 1, 1)).undef, "dividing by 0 is undefined");

/* ---------- Every special angle: exact values match the real functions ---------- */
const angles = [...new Set([...U.ALL_ANGLES, ...D.tiers.flatMap((t) => t.angles)])];
assert.strictEqual(U.ALL_ANGLES.length, 16, "16 special angles in a full turn (multiples of 30° and 45°)");
for (const d of angles) {
  const s = U.sinExact(d), c = U.cosExact(d), t = U.tanExact(d);
  assert.ok(Math.abs(U.value(s) - Math.sin(d * RAD)) < 1e-12, `sin ${d}° = ${U.text(s)}`);
  assert.ok(Math.abs(U.value(c) - Math.cos(d * RAD)) < 1e-12, `cos ${d}° = ${U.text(c)}`);
  if (Math.abs(Math.cos(d * RAD)) < 1e-12) assert.ok(t.undef, `tan ${d}° is undefined`);
  else assert.ok(Math.abs(U.value(t) - Math.tan(d * RAD)) < 1e-12, `tan ${d}° = ${U.text(t)}`);
  assert.ok(Math.abs(U.value(s) ** 2 + U.value(c) ** 2 - 1) < 1e-12, `sin² + cos² = 1 at ${d}°`);
}
// Only the tidy forms appear
const allowed = new Set(["0", "1/2", "√2/2", "√3/2", "1", "√3/3", "√3", "undefined"]);
for (const v of U.POOL) assert.ok(allowed.has(U.text(v).replace("−", "")), `tidy exact form: ${U.text(v)}`);
assert.strictEqual(U.text(U.tanExact(30)), "√3/3");
assert.strictEqual(U.text(U.tanExact(90)), "undefined");
assert.strictEqual(U.text(U.sinExact(210)), "−1/2");
assert.strictEqual(U.text(U.cosExact(135)), "−√2/2");
// Radian labels
assert.deepStrictEqual([30, 45, 90, 120, 180, 270, 330].map((d) => U.angleText(d, true)), ["π/6", "π/4", "π/2", "2π/3", "π", "3π/2", "11π/6"]);

/* ---------- Questions: 4 different options, exactly one right ---------- */
for (let seed = 1; seed <= 300; seed++) {
  const qs = U.makeQuestions(K.rng(seed));
  assert.strictEqual(qs.length, 10);
  assert.deepStrictEqual(qs.map((q) => q.tier), [0, 0, 0, 1, 1, 1, 1, 2, 2, 2], "3 first-quadrant, 4 all-quadrant, 3 radian questions");
  for (const q of qs) {
    assert.strictEqual(q.options.length, 4, "4 options");
    assert.strictEqual(new Set(q.options.map((o) => o.label)).size, 4, "no duplicate options");
    assert.strictEqual(q.options.filter((o) => o.correct).length, 1, "exactly one right answer");
    assert.ok(D.tiers[q.tier].angles.includes(q.angle), "angle belongs to its tier");
    const right = q.options.find((o) => o.correct);
    if (q.kind === "angle") {
      assert.strictEqual(right.angle, q.angle);
      for (const o of q.options.filter((x) => !x.correct)) {
        const same = Math.abs(Math.cos(o.angle * RAD) - Math.cos(q.angle * RAD)) < 1e-9 && Math.abs(Math.sin(o.angle * RAD) - Math.sin(q.angle * RAD)) < 1e-9;
        assert.ok(!same, `distractor ${o.angle}° is a different point from ${q.angle}°`);
      }
    } else {
      const truth = { sin: Math.sin, cos: Math.cos, tan: Math.tan }[q.kind](q.angle * RAD);
      const undef = q.kind === "tan" && Math.abs(Math.cos(q.angle * RAD)) < 1e-12;
      assert.ok(undef ? right.label === "undefined" : Math.abs(U.value(right.v) - truth) < 1e-12, `${q.kind} ${q.angle}°: right answer is right`);
      for (const o of q.options.filter((x) => !x.correct)) {
        if (undef) assert.notStrictEqual(o.label, "undefined");
        else assert.ok(o.v.undef || Math.abs(U.value(o.v) - truth) > 1e-9, `${q.kind} ${q.angle}°: distractor ${o.label} is not equal to the answer`);
      }
      if (q.tier === 0) assert.ok(q.options.every((o) => !o.label.startsWith("−")), "first quadrant: no negative options");
    }
    assert.ok(U.explain(q).length >= 2, "there is an explanation");
  }
}

/* ---------- XP ---------- */
assert.deepStrictEqual(XP, { perCorrect: 2, perfectBonus: 10 });
assert.strictEqual(U.xpFor(10, 10, XP), 30, "10/10: 20 + 10");
assert.strictEqual(U.xpFor(7, 10, XP), 14);

console.log("Unit circle: 16 angles × sin, cos, tan exact to 1e-12; 300 games of options checked");
console.log("All Unit Circle Sprint tests passed ✅");
