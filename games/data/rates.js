/* Content for Reaction Racer (#games/chemistry/rates).
 * Two beakers race. In every round EXACTLY ONE condition is different; you predict which beaker finishes first.
 *
 * SIMPLIFIED MODEL (the same for every reaction, used only to compare the two beakers in a round):
 *     rate = A × e^(−Ea / RT) × concentration × surface factor
 *   T in kelvin (°C + 273.15), R = 8.314 J/(mol·K), A = 1 (arbitrary units: only the RATIO of two rates matters).
 *   Ea = 50 kJ/mol without a catalyst, 40 kJ/mol with one (illustrative values: a catalyst gives an alternative route
 *   with a lower activation energy). With Ea = 50 kJ/mol, +10 °C roughly doubles the rate (the classic rule of thumb).
 *   Rate is taken as directly proportional to concentration (first order) and to the surface factor below.
 *   The surface factors are illustrative, not measured.
 *
 *   temperatures     °C values the beakers can have
 *   concentrations   mol/dm³ values (of the acid, or of the hydrogen peroxide)
 *   surfaces         how the solid is cut up, and its surface factor
 *   minRatio         the faster beaker must be at least this many times faster (so every round has a clear winner)
 *   raceSeconds      how long the faster beaker takes on screen
 *   scenarios        one real classroom reaction for each condition that changes
 */
(function () {
  const RATES = {
    rounds: 8,
    R: 8.314,
    A: 1,
    Ea: 50,
    EaCatalyst: 40,
    temperatures: [20, 30, 40, 50, 60],
    concentrations: [0.5, 1.0, 1.5, 2.0],
    surfaces: [
      { id: "lump", label: "One big lump", factor: 1 },
      { id: "chips", label: "Small chips", factor: 3 },
      { id: "powder", label: "Powder", factor: 10 },
    ],
    minRatio: 1.25,
    raceSeconds: 2.5,
    scenarios: {
      temperature: { name: "Sodium thiosulfate + hydrochloric acid", product: "sulfur (the mixture turns cloudy)", solid: false, catalystName: null },
      concentration: { name: "Magnesium ribbon + hydrochloric acid", product: "hydrogen gas", solid: "ribbon", catalystName: null },
      surface: { name: "Marble (calcium carbonate) + hydrochloric acid", product: "carbon dioxide gas", solid: "marble", catalystName: null },
      catalyst: { name: "Hydrogen peroxide → water + oxygen", product: "oxygen gas", solid: false, catalystName: "MnO₂" },
    },
  };
  if (typeof module !== "undefined" && module.exports) module.exports = RATES;
  if (typeof window !== "undefined" && window.SuperScience) {
    window.SuperScience.gameData = window.SuperScience.gameData || {};
    window.SuperScience.gameData.rates = RATES;
  }
})();
