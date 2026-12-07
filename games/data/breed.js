/* Content for Breed the Pea (#games/biology/breed).
 * CONVENTIONS (Mendel's pea plants, simple dominance):
 *   Flower colour: B = purple (dominant), b = white (recessive).
 *   Seed shape (from level 4): R = round (dominant), r = wrinkled (recessive).
 *   Each parent passes ONE allele of each gene to each offspring, each allele equally likely.
 *   The two genes are on different chromosomes, so they are inherited independently (independent assortment, no
 *   linkage). Every Punnett square has 4 (one gene) or 16 (two genes) equally likely boxes.
 *
 *   levels   genes      "B" or "BR"
 *            target     the offspring phenotypes wanted, as a ratio (only the proportions matter): keys are
 *                       "purple"/"white" for one gene, or "purple round", "purple wrinkled", "white round",
 *                       "white wrinkled" for two (a missing key = none of that kind)
 *            text       how the target is shown
 *            fixed      (optional) a parent that is already chosen: { parent: 0 or 1, genotype }
 *   stars    attempts allowed for 3 / 2 / 1 stars (more attempts still solve it, for 1 star)
 *   skipAfter   failed crosses before "Skip level" appears
 */
(function () {
  const BREED = {
    stars: [1, 3, Infinity],
    skipAfter: 5,
    levels: [
      { genes: "B", target: { purple: 1 }, text: "Every offspring has purple flowers", fixed: { parent: 0, genotype: "bb" }, hint: "Parent 1 is white. What must parent 2 give every time?" },
      { genes: "B", target: { purple: 1, white: 1 }, text: "Half purple, half white (1 : 1)" },
      { genes: "B", target: { purple: 3, white: 1 }, text: "3 purple : 1 white", hint: "Both parents purple, yet white appears." },
      { genes: "BR", target: { "white round": 3, "white wrinkled": 1 }, text: "All white flowers; seeds 3 round : 1 wrinkled" },
      { genes: "BR", target: { "purple round": 1, "purple wrinkled": 1, "white round": 1, "white wrinkled": 1 }, text: "1 : 1 : 1 : 1 (every combination equally likely)", fixed: { parent: 1, genotype: "bbrr" }, hint: "Parent 2 only gives b and r." },
      { genes: "BR", target: { "purple round": 1, "white round": 1 }, text: "Every seed round; flowers half purple, half white" },
      { genes: "BR", target: { "purple round": 3, "purple wrinkled": 3, "white round": 1, "white wrinkled": 1 }, text: "3 : 3 : 1 : 1 (purple round : purple wrinkled : white round : white wrinkled)" },
      { genes: "BR", target: { "purple round": 9, "purple wrinkled": 3, "white round": 3, "white wrinkled": 1 }, text: "9 : 3 : 3 : 1 (Mendel's famous ratio)" },
    ],
  };
  if (typeof module !== "undefined" && module.exports) module.exports = BREED;
  if (typeof window !== "undefined" && window.SuperScience) {
    window.SuperScience.gameData = window.SuperScience.gameData || {};
    window.SuperScience.gameData.breed = BREED;
  }
})();
