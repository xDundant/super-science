/* Content for Titration Timing (#games/chemistry/titration).
 * CONVENTIONS: strong acid (HCl) in the flask, strong base (NaOH) in the burette, both fully ionised, at 25 °C
 * (so Kw = [H⁺][OH⁻] = 1.0 × 10⁻¹⁴ and neutral pH = 7.00). Volumes in mL, concentrations in mol/L (M).
 * HCl + NaOH → NaCl + H₂O reacts 1 : 1, so the equivalence volume is Vb = Ca × Va / Cb. Every number the game
 * shows (equivalence volume, pH, moles) is COMPUTED in games/titration.js from the levels below.
 * SIMPLIFICATIONS: volumes simply add up, concentrations are used instead of activities, and the burette
 * reads perfectly (no parallax, no drop left hanging on the tip).
 *
 *   Kw          water's ionic product at 25 °C
 *   burette     capacity (mL), one drop (mL), and the steady pour rate while "Pour" is held (mL per second)
 *   stars       stop within this fraction of the equivalence volume: 3 stars, 2 stars, 1 star (else not cleared)
 *   indicator   bromothymol blue: yellow at pH ≤ 6.0, green in between, blue at pH ≥ 7.6
 *   levels      acid volume and concentration in the flask, base concentration in the burette
 */
(function () {
  const TITRATION = {
    Kw: 1.0e-14,
    burette: { capacity: 50, drop: 0.05, pourRate: 1.5 },
    stars: [0.01, 0.03, 0.06],
    indicator: { name: "bromothymol blue", acidColour: "#F2CF3A", midColour: "#4CC26A", baseColour: "#2F6FE0", low: 6.0, high: 7.6 },
    levels: [
      { Va: 25.0, Ca: 0.1, Cb: 0.1 },    // equivalence at 25.00 mL
      { Va: 20.0, Ca: 0.1, Cb: 0.05 },   // weaker base: twice the volume, 40.00 mL
      { Va: 20.0, Ca: 0.15, Cb: 0.2 },   // stronger base: 15.00 mL
      { Va: 15.0, Ca: 0.12, Cb: 0.08 },  // 22.50 mL
      { Va: 25.0, Ca: 0.08, Cb: 0.125 }, // 16.00 mL
    ],
  };
  if (typeof module !== "undefined" && module.exports) module.exports = TITRATION;
  if (typeof window !== "undefined" && window.SuperScience) {
    window.SuperScience.gameData = window.SuperScience.gameData || {};
    window.SuperScience.gameData.titration = TITRATION;
  }
})();
