/* Content for Balance the Equation (#games/chemistry/balance).
 * Each equation: left and right are lists of formulas (brackets allowed, e.g. "Ca(OH)2").
 * `answer` is the simplest whole-number coefficients, in order (left then right).
 * Atom counts are never typed here: the game's formula parser works them out, and
 * tests/balance.test.js checks every answer balances, is in lowest terms, and is the only one.
 * Listed from easy to hard.
 */
(function () {
  const BALANCE = {
    maxCoefficient: 12,
    equations: [
      { id: "water", name: "Making water", left: ["H2", "O2"], right: ["H2O"], answer: [2, 1, 2] },
      { id: "ammonia", name: "Making ammonia (Haber process)", left: ["N2", "H2"], right: ["NH3"], answer: [1, 3, 2] },
      { id: "mg-acid", name: "Magnesium in acid", left: ["Mg", "HCl"], right: ["MgCl2", "H2"], answer: [1, 2, 1, 1] },
      { id: "methane", name: "Burning methane", left: ["CH4", "O2"], right: ["CO2", "H2O"], answer: [1, 2, 1, 2] },
      { id: "alumina", name: "Aluminium oxide", left: ["Al", "O2"], right: ["Al2O3"], answer: [4, 3, 2] },
      { id: "neutralise", name: "Neutralising acid with limewater", left: ["Ca(OH)2", "HCl"], right: ["CaCl2", "H2O"], answer: [1, 2, 1, 2] },
      { id: "iron", name: "Extracting iron (blast furnace)", left: ["Fe2O3", "CO"], right: ["Fe", "CO2"], answer: [1, 3, 2, 3] },
      { id: "propane", name: "Burning propane", left: ["C3H8", "O2"], right: ["CO2", "H2O"], answer: [1, 5, 3, 4] },
      { id: "ethane", name: "Burning ethane", left: ["C2H6", "O2"], right: ["CO2", "H2O"], answer: [2, 7, 4, 6] },
      { id: "al-sulfate", name: "Aluminium hydroxide and sulfuric acid", left: ["Al(OH)3", "H2SO4"], right: ["Al2(SO4)3", "H2O"], answer: [2, 3, 1, 6] },
    ],
  };

  if (typeof module !== "undefined" && module.exports) module.exports = BALANCE;
  if (typeof window !== "undefined" && window.SuperScience) {
    window.SuperScience.gameData = window.SuperScience.gameData || {};
    window.SuperScience.gameData.balance = BALANCE;
  }
})();
