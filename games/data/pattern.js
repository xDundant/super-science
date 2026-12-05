/* Content for Pattern Hunter (#games/maths/pattern).
 * CONVENTIONS: a sequence is shown from its first term; terms are whole numbers. "Next term" means the
 * term straight after the last one shown. Every sequence is GENERATED in games/pattern.js from one of the
 * rule families below and the ranges given here; nothing is typed in by hand.
 *
 *   shown      how many terms are shown (5 is enough to tell all 7 families apart, see the checker)
 *   order      the family used for each of the 10 puzzles (easier families first)
 *   families   for each family: its name, how the rule is described, and the ranges for its numbers
 *     arithmetic   a, a + d, a + 2d, ...                     (add the same number each time)
 *     geometric    a, a·r, a·r², ...                         (multiply by the same number each time)
 *     squares      s², (s + 1)², (s + 2)², ...
 *     triangular   T(s), T(s + 1), ... with T(n) = n(n + 1)/2 (1, 3, 6, 10, ...)
 *     fibonacci    a, b, a + b, ...                          (each term is the sum of the two before)
 *     powers2      2^s, 2^(s + 1), ...
 *     quadratic    first term a, first difference d, the differences grow by c each time (second difference c)
 */
(function () {
  const PATTERN = {
    shown: 5,
    order: ["arithmetic", "powers2", "squares", "arithmetic", "triangular", "geometric", "fibonacci", "quadratic", "geometric", "quadratic"],
    families: {
      arithmetic: { name: "Arithmetic", a: [1, 30], d: [-9, 12] },          // d = −1, 0, 1 are skipped (too easy)
      geometric: { name: "Geometric", a: [1, 6], r: [2, 5], maxTerm: 5000 }, // r = 2 with a = 1, 2, 4, ... is skipped (that is the powers-of-2 puzzle)
      squares: { name: "Square numbers", s: [1, 9] },
      triangular: { name: "Triangular numbers", s: [1, 8] },
      fibonacci: { name: "Fibonacci-style", a: [1, 6], b: [1, 9] },         // b ≥ a (a = b = 1 is the classic 1, 1, 2, 3, 5)
      powers2: { name: "Powers of 2", s: [0, 7] },
      quadratic: { name: "Quadratic (second difference)", a: [1, 12], d: [1, 6], c: [1, 5] },
    },
  };
  if (typeof module !== "undefined" && module.exports) module.exports = PATTERN;
  if (typeof window !== "undefined" && window.SuperScience) {
    window.SuperScience.gameData = window.SuperScience.gameData || {};
    window.SuperScience.gameData.pattern = PATTERN;
  }
})();
