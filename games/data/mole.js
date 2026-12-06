/* Content for Mole Master (#games/chemistry/mole).
 * CONVENTIONS: n = m ÷ M (moles = mass ÷ molar mass), m = n × M, N = n × Nₐ (particles = moles × Avogadro's
 * number). Molar masses are COMPUTED in games/mole.js: the formula parser from Balance the Equation counts the
 * atoms, then each count is multiplied by the atomic mass below and added up. Answers are rounded to 3
 * significant figures, and a molar mass is shown to as many decimal places as its least precise atomic mass
 * (so NaCl = 58.44, because Cl is only given to 2 decimals).
 * DATA: standard atomic weights as abridged by IUPAC (conventional values for H, C, N, O, S and Cl), stored as
 * text so the number of decimal places is kept. Avogadro's number to 4 significant figures (exact value
 * 6.02214076 × 10²³ mol⁻¹, SI 2019).
 * NaCl is ionic, so its particles are called "formula units", not molecules.
 *
 *   masses       atomic mass of each element (g/mol), as text
 *   avogadro     Nₐ in mol⁻¹
 *   compounds    the formulas used (parsed in code)
 *   amounts      "nice" mole amounts the questions start from (the masses and particle numbers asked about are
 *                worked out from these and rounded to 3 or 4 significant figures)
 *   tiers        10 questions: easy (one step), medium (two steps), hard (particles); seconds per question
 */
(function () {
  const MOLE = {
    masses: { H: "1.008", C: "12.011", N: "14.007", O: "15.999", Na: "22.990", S: "32.06", Cl: "35.45" },
    avogadro: 6.022e23,
    compounds: ["H2O", "CO2", "NaCl", "CH4", "NH3", "C6H12O6", "H2SO4"],
    amounts: [0.1, 0.25, 0.5, 0.75, 1.5, 2, 2.5, 3],
    tiers: [
      { id: "easy", name: "Easy: one step", dot: "green", count: 3, seconds: 25, kinds: ["g2mol", "mol2g"] },
      { id: "medium", name: "Medium: two steps", dot: "yellow", count: 3, seconds: 35, kinds: ["g2atomMol", "mol2elemMass"] },
      { id: "hard", name: "Hard: particles", dot: "red", count: 4, seconds: 40, kinds: ["mol2particles", "g2particles", "particles2g"] },
    ],
  };
  if (typeof module !== "undefined" && module.exports) module.exports = MOLE;
  if (typeof window !== "undefined" && window.SuperScience) {
    window.SuperScience.gameData = window.SuperScience.gameData || {};
    window.SuperScience.gameData.mole = MOLE;
  }
})();
