// Run with:  node tests/dna.test.js
// DNA Decoder: the codon table is the standard genetic code (64 codons, 3 stops, AUG = Met),
// transcription pairs bases correctly, translation of known strands is right, and the mutation
// classifier gets silent, missense and nonsense examples right.
const assert = require("assert");
const G = require("../games/dna.js");
const D = require("../games/data/dna.js");
const { rng } = require("../games/kit.js");
const XP = require("../xp/config.js").minigames["biology/dna"];

/* ---------- Codon table ---------- */
const codons = Object.keys(D.CODONS);
assert.strictEqual(codons.length, 64, "64 codons");
const B = ["U", "C", "A", "G"];
const every = B.flatMap((a) => B.flatMap((b) => B.map((c) => a + b + c)));
assert.deepStrictEqual([...codons].sort(), [...every].sort(), "every 3-letter combination of U, C, A, G, once");
const stops = codons.filter((c) => D.CODONS[c] === "Stop").sort();
assert.deepStrictEqual(stops, ["UAA", "UAG", "UGA"], "exactly 3 stop codons");
assert.strictEqual(D.CODONS.AUG, "Met", "AUG = Met");
assert.strictEqual(codons.filter((c) => D.CODONS[c] === "Met").length, 1, "only AUG codes for Met");
assert.strictEqual(codons.filter((c) => D.CODONS[c] === "Trp").length, 1, "only UGG codes for Trp");
// Compared with the standard table written the usual compact way (NCBI table 1, bases in T C A G order)
const compact = "FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG";
const one = { Phe: "F", Leu: "L", Ser: "S", Tyr: "Y", Stop: "*", Cys: "C", Trp: "W", Pro: "P", His: "H", Gln: "Q", Arg: "R", Ile: "I", Met: "M", Thr: "T", Asn: "N", Lys: "K", Val: "V", Ala: "A", Asp: "D", Glu: "E", Gly: "G" };
let i = 0;
for (const a of B) for (const b of B) for (const c of B) assert.strictEqual(one[D.CODONS[a + b + c]], compact[i++], `${a + b + c}`);
// How many codons each amino acid has (a well-known check)
const n = (aa) => codons.filter((c) => D.CODONS[c] === aa).length;
assert.deepStrictEqual([n("Leu"), n("Ser"), n("Arg"), n("Gly"), n("Ile"), n("Phe")], [6, 6, 6, 4, 3, 2]);
assert.strictEqual(new Set(Object.values(D.CODONS)).size, 21, "20 amino acids + Stop");
for (const aa of new Set(Object.values(D.CODONS))) assert.ok(D.NAMES[aa], `${aa} has a full name`);

/* ---------- Transcription ---------- */
assert.deepStrictEqual(G.PAIR, { A: "U", T: "A", G: "C", C: "G" }, "A→U, T→A, G→C, C→G");
assert.strictEqual(G.transcribe("TAC GGA CTT"), "AUG CCU GAA", "the example from the brief");
assert.strictEqual(G.transcribe("AAA TTT GGG CCC"), "UUU AAA CCC GGG");
assert.strictEqual(G.templateFor("AUG CCU GAA"), "TAC GGA CTT");
for (const s of D.STRANDS) {
  assert.strictEqual(G.transcribe(G.templateFor(s)), s, `${s}: template → mRNA round trip`);
  assert.ok(!G.templateFor(s).includes("U"), "DNA has no U");
  assert.ok(s.startsWith("AUG"), `${s} starts with the start codon`);
}

/* ---------- Translation ---------- */
assert.deepStrictEqual(G.translate("AUG CCU GAA UAA"), ["Met", "Pro", "Glu", "Stop"]);
assert.deepStrictEqual(G.translate("AUG GCA UUU UGA"), ["Met", "Ala", "Phe", "Stop"]);
assert.deepStrictEqual(G.translate("AUG UGG CAC UAG"), ["Met", "Trp", "His", "Stop"]);
assert.deepStrictEqual(G.translate("AUG AAA UAA GGC"), ["Met", "Lys", "Stop"], "stops at the first stop codon");
assert.throws(() => G.translate("AUG XYZ"), /Unknown codon/);
for (const s of D.STRANDS) {
  const p = G.translate(s);
  assert.strictEqual(p.length, 4, `${s}: 4 codons`);
  assert.strictEqual(p[0], "Met"); assert.strictEqual(p[3], "Stop");
}

/* ---------- Mutations ---------- */
assert.strictEqual(G.mutate("AUG GAG AAA", 4, "U"), "AUG GUG AAA");
assert.strictEqual(G.classify("AUG GAA CUU", 5, "G"), "silent", "GAA → GAG (Glu → Glu)");
assert.strictEqual(G.classify("AUG GAG AAA", 4, "U"), "missense", "GAG → GUG (Glu → Val), sickle cell");
assert.strictEqual(G.classify("AUG UAC GGA", 5, "A"), "nonsense", "UAC → UAA (Tyr → Stop)");
assert.strictEqual(G.classify("AUG CAG UCU", 3, "U"), "nonsense", "CAG → UAG");
assert.strictEqual(G.classify("AUG CUU GGU", 5, "C"), "silent", "CUU → CUC (Leu)");
const expected = { "glu-silent": "silent", "leu-silent": "silent", "gly-silent": "silent", sickle: "missense", "cys-tyr": "missense", "lys-arg": "missense", "tyr-stop": "nonsense", "gln-stop": "nonsense", "trp-stop": "nonsense" };
for (const m of D.MUTATIONS) {
  assert.strictEqual(G.classify(m.mrna, m.at, m.to), expected[m.id], m.id);
  const before = G.bases(m.mrna)[m.at];
  assert.notStrictEqual(before, m.to, `${m.id}: the base really changes`);
  assert.ok(["A", "U", "G", "C"].includes(m.to));
  assert.ok(G.codonsOf(m.mrna).every((c) => D.CODONS[c] && D.CODONS[c] !== "Stop"), `${m.id}: no stop codon before the mutation`);
  // Exactly one base differs
  const a = G.bases(m.mrna), b = G.bases(G.mutate(m.mrna, m.at, m.to));
  assert.strictEqual(a.filter((x, k) => x !== b[k]).length, 1);
}

/* ---------- Rounds ---------- */
for (let seed = 1; seed <= 100; seed++) {
  const r = G.makeRounds(rng(seed));
  assert.deepStrictEqual(r.map((x) => x.type), ["transcribe", "transcribe", "transcribe", "translate", "translate", "translate", "mutation", "mutation"]);
  r.slice(0, 3).forEach((x) => { assert.strictEqual(x.answer.join(""), G.transcribe(x.template).replace(/ /g, "")); assert.strictEqual(x.answer.length, 9); });
  r.slice(3, 6).forEach((x) => assert.deepStrictEqual(x.answer, G.translate(x.mrna)));
  assert.notStrictEqual(r[6].answer, r[7].answer, "the two mutation rounds are different types");
  const used = r.slice(0, 6).map((x) => x.mrna || G.transcribe(x.template));
  assert.strictEqual(new Set(used.map((s) => s.slice(0, 11))).size, 6, "6 different strands");
}

/* ---------- XP ---------- */
assert.deepStrictEqual(XP, { perCorrect: 3 });
assert.strictEqual(G.xpFor(8, XP), 24);
[0, 4, 6, 8].forEach((k) => assert.ok(G.message(k, 8).length > 5));

console.log("DNA Decoder: 64 codons (3 stops, AUG = Met), A→U T→A G→C C→G, 9 mutations classified");
console.log("All DNA Decoder tests passed ✅");
