/* Content for Enzyme Tuner (#games/biology/enzyme).
 * SIMPLIFIED MODEL, shared with the enzyme concept (concepts/enzymes.js):
 *   activity = 100% × temperature factor × pH factor
 *   temperature factor: doubles every 10 °C up to the optimum, then falls away as exp(−((T − optimum) / 5)²)
 *   pH factor: exp(−((pH − optimum) / 2)²)
 *   At or above the denaturing temperature (optimum + 13 °C, unless an enzyme says otherwise) the enzyme is
 *   denatured: activity 0. Each attempt uses a FRESH sample, so a denatured one doesn't carry over.
 * The optima below are APPROXIMATE textbook values (real ones depend on the source organism, the substrate, and the
 * buffer).
 *
 *   enzymes   T (°C) and pH optima; denatureAbove = how many °C above the optimum it denatures (default 13)
 *   target    the activity (%) to beat
 *   attempts  tries per enzyme; stars: tuned within 1 → 3, within 3 → 2, within 5 → 1
 *   sliders   the ranges (and steps) of the two sliders
 */
(function () {
  const ENZYME = {
    target: 90,
    attempts: 5,
    stars: [1, 3, 5],
    sliders: { T: { min: 0, max: 100, step: 1 }, pH: { min: 0, max: 14, step: 0.1 } },
    enzymes: [
      { id: "amylase", name: "Amylase", T: 37, pH: 7, where: "Saliva and the small intestine (human)", job: "Breaks starch into sugars." },
      { id: "pepsin", name: "Pepsin", T: 37, pH: 2, where: "The stomach (human)", job: "Starts breaking down proteins, in strong acid." },
      { id: "trypsin", name: "Trypsin", T: 37, pH: 8, where: "The small intestine, made by the pancreas (human)", job: "Breaks proteins into short chains, in slightly alkaline juice." },
      { id: "catalase", name: "Catalase", T: 37, pH: 7, where: "Inside almost every cell, especially the liver (human)", job: "Breaks harmful hydrogen peroxide into water and oxygen." },
      { id: "taq", name: "Taq polymerase", T: 72, pH: 8, denatureAbove: 26, where: "Thermus aquaticus, a bacterium from hot springs", job: "Copies DNA. Used in PCR because it survives the near-boiling steps (it only denatures here at 98 °C)." },
    ],
  };
  if (typeof module !== "undefined" && module.exports) module.exports = ENZYME;
  if (typeof window !== "undefined" && window.SuperScience) {
    window.SuperScience.gameData = window.SuperScience.gameData || {};
    window.SuperScience.gameData.enzyme = ENZYME;
  }
})();
