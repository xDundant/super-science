// Run with:  node tests/breed.test.js
// Breed the Pea: Punnett squares are right (Bb × Bb gives 3 : 1 purple, BbRr × BbRr gives 9 : 3 : 3 : 1), and a
// brute-force search over EVERY parent pair finds at least one solution for every level; and XP.
const assert = require("assert");
const G = require("../games/breed.js");
const D = require("../games/data/breed.js");
const XP = require("../xp/config.js").minigames["biology/breed"];

/* ---------- Genetics basics ---------- */
assert.deepStrictEqual(G.allGenotypes("B"), ["BB", "Bb", "bb"]);
assert.strictEqual(G.allGenotypes("BR").length, 9);
assert.deepStrictEqual(G.gametes("Bb"), ["B", "b"]);
assert.deepStrictEqual(G.gametes("BbRr"), ["BR", "Br", "bR", "br"]);
assert.deepStrictEqual(G.gametes("BBrr"), ["Br", "Br", "Br", "Br"]);
assert.strictEqual(G.combine("b", "B"), "Bb", "capital letter first");
assert.strictEqual(G.combine("bR", "Br"), "BbRr");
assert.strictEqual(G.phenotype("Bb"), "purple"); assert.strictEqual(G.phenotype("bb"), "white");
assert.strictEqual(G.phenotype("bbRr"), "white round"); assert.strictEqual(G.phenotype("Bbrr"), "purple wrinkled");

/* ---------- The classic crosses ---------- */
const mono = G.cross("Bb", "Bb");
assert.deepStrictEqual(mono.counts, { purple: 3, white: 1 }, "Bb × Bb gives 3 purple : 1 white");
assert.strictEqual(G.ratioText(mono.counts, "B"), "3 : 1");
assert.deepStrictEqual(mono.cells.flat().sort(), ["BB", "Bb", "Bb", "bb"], "genotypes 1 BB : 2 Bb : 1 bb");
const di = G.cross("BbRr", "BbRr");
assert.strictEqual(di.total, 16);
assert.deepStrictEqual(di.counts, { "purple round": 9, "purple wrinkled": 3, "white round": 3, "white wrinkled": 1 }, "BbRr × BbRr gives 9 : 3 : 3 : 1");
assert.strictEqual(G.ratioText(di.counts, "BR"), "9 : 3 : 3 : 1");
assert.deepStrictEqual(G.cross("BB", "bb").counts, { purple: 1 * 4 }, "BB × bb: all purple");
assert.deepStrictEqual(G.cross("Bb", "bb").counts, { purple: 2, white: 2 }, "test cross 1 : 1");
assert.deepStrictEqual(G.cross("BbRr", "bbrr").counts, { "purple round": 4, "purple wrinkled": 4, "white round": 4, "white wrinkled": 4 });
// every cross: the cells add up, and the two genes assort independently (the 2-gene result = product of 1-gene ones)
for (const a of G.allGenotypes("BR")) for (const b of G.allGenotypes("BR")) {
  const r = G.cross(a, b);
  assert.strictEqual(Object.values(r.counts).reduce((x, y) => x + y, 0), 16);
  const fB = G.cross(a.slice(0, 2), b.slice(0, 2)).counts, fR = G.cross(a.slice(2), b.slice(2)).counts;
  for (const k of G.phenotypeKeys("BR")) {
    const [c, sh] = k.split(" ");
    assert.strictEqual(r.counts[k] || 0, (fB[c] || 0) * (fR[sh] || 0), `${a} × ${b}: ${k}`);
  }
}

/* ---------- Matching is exact (proportions, not counts) ---------- */
assert.ok(G.matches(mono, { purple: 3, white: 1 }));
assert.ok(G.matches(mono, { purple: 6, white: 2 }), "same ratio, different numbers");
assert.ok(!G.matches(mono, { purple: 1, white: 1 }));
assert.ok(!G.matches(G.cross("BB", "Bb"), { purple: 3, white: 1 }));

/* ---------- Every level: brute force finds at least one solution ---------- */
assert.strictEqual(D.levels.length, 8);
D.levels.forEach((L, i) => {
  assert.ok(i < 3 ? L.genes === "B" : L.genes === "BR", `level ${i + 1}: seed shape from level 4`);
  for (const k of Object.keys(L.target)) assert.ok(G.phenotypeKeys(L.genes).includes(k), `level ${i + 1}: known phenotype ${k}`);
  const sols = G.solutions(L);
  assert.ok(sols.length >= 1, `level ${i + 1} has a solution`);
  if (L.fixed) for (const s of sols) assert.strictEqual(s[L.fixed.parent], L.fixed.genotype);
  console.log(`  level ${i + 1} (${L.text}): ${sols.length} solution${sols.length > 1 ? "s" : ""}, e.g. ${sols[0].join(" × ")}`);
});
// the famous ones need exactly the classic crosses
assert.deepStrictEqual(G.solutions(D.levels[2]), [["Bb", "Bb"]]);
assert.deepStrictEqual(G.solutions(D.levels[7]), [["BbRr", "BbRr"]]);

/* ---------- Stars and XP ---------- */
assert.deepStrictEqual([1, 2, 3, 4, 9].map(G.starsFor), [3, 2, 2, 1, 1]);
assert.deepStrictEqual(XP, { perSolved: 3 });
assert.strictEqual(G.xpFor([3, 2, 0, 1], XP), 9);

console.log("All Breed the Pea tests passed ✅");
