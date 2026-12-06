/* Content for Equilibrium Balancer (#games/chemistry/equilibrium).
 * CONVENTIONS: every substance is a gas. ΔH is for the FORWARD reaction as written, in kJ per mole of reaction
 * (standard values, rounded): negative = exothermic forward. "Shift right" = towards the products.
 * Answers come from the Le Chatelier rules table in games/equilibrium.js; gas moles are added up in code from
 * the coefficients below.
 * SIMPLIFICATIONS: "increase pressure" means compressing the mixture into a smaller volume (adding an unreactive
 * gas at the same volume would NOT shift it). The reactants/products bar is QUALITATIVE: it shows which way the
 * position moves, not real amounts.
 *
 *   reactions   left / right: [coefficient, formula]; dH in kJ/mol; colour notes; which reactant to add and which
 *               product to remove in the questions
 *   stresses    what can be done to the mixture (the rule for each is in the code)
 *   rounds      how many rounds
 */
(function () {
  const EQUILIBRIUM = {
    rounds: 10,
    reactions: [
      { id: "haber", name: "Making ammonia (Haber process)", left: [[1, "N2"], [3, "H2"]], right: [[2, "NH3"]], dH: -92,
        addReactant: "N2", removeReactant: "H2", addProduct: "NH3", removeProduct: "NH3" },
      { id: "n2o4", name: "Dinitrogen tetroxide and nitrogen dioxide", left: [[1, "N2O4"]], right: [[2, "NO2"]], dH: 57,
        addReactant: "N2O4", removeReactant: "N2O4", addProduct: "NO2", removeProduct: "NO2", note: "N₂O₄ is colourless, NO₂ is brown." },
      { id: "hi", name: "Hydrogen iodide", left: [[1, "H2"], [1, "I2"]], right: [[2, "HI"]], dH: -9.4,
        addReactant: "H2", removeReactant: "I2", addProduct: "HI", removeProduct: "HI", note: "With gaseous iodine, ΔH ≈ −9.4 kJ/mol." },
    ],
    stresses: [
      { id: "addReactant", text: (r) => `Add more ${r.addReactant}` },
      { id: "removeProduct", text: (r) => `Remove some ${r.removeProduct}` },
      { id: "addProduct", text: (r) => `Add more ${r.addProduct}` },
      { id: "removeReactant", text: (r) => `Remove some ${r.removeReactant}` },
      { id: "increasePressure", text: () => "Increase the pressure (squeeze into a smaller volume)" },
      { id: "decreasePressure", text: () => "Decrease the pressure (let it expand into a bigger volume)" },
      { id: "raiseTemperature", text: () => "Raise the temperature" },
      { id: "lowerTemperature", text: () => "Lower the temperature" },
      { id: "addCatalyst", text: () => "Add a catalyst" },
    ],
  };
  if (typeof module !== "undefined" && module.exports) module.exports = EQUILIBRIUM;
  if (typeof window !== "undefined" && window.SuperScience) {
    window.SuperScience.gameData = window.SuperScience.gameData || {};
    window.SuperScience.gameData.equilibrium = EQUILIBRIUM;
  }
})();
