/* Content for Riemann Hunter (#games/maths/riemann).
 * A Riemann sum splits [a, b] into n equal strips of width h = (b − a)/n and adds up rectangle areas:
 *   left rule:     h × (f(x₀) + f(x₁) + … + f(xₙ₋₁))      (height from each strip's left edge)
 *   right rule:    h × (f(x₁) + f(x₂) + … + f(xₙ))        (right edge)
 *   midpoint rule: h × Σ f(middle of each strip)
 * The exact area comes from the antiderivative, F(b) − F(a), worked out in games/riemann.js.
 *
 *   n          the strip slider (1 to max)
 *   levels     fn: which function (see FUNCS in games/riemann.js); a, b: the interval ("pi" and "e" allowed);
 *              tol: how close the estimate must be, as a fraction of the exact area (0.02 = within 2 %)
 */
(function () {
  const RIEMANN = {
    n: { min: 1, max: 100, start: 4 },
    levels: [
      { fn: "x2", a: 0, b: 3, tol: 0.02 },
      { fn: "sin", a: 0, b: "pi", tol: 0.015 },
      { fn: "recip", a: 1, b: "e", tol: 0.01 },
      { fn: "exp", a: 0, b: 1, tol: 0.0075 },
      { fn: "x3", a: 0, b: 2, tol: 0.005 },
    ],
  };
  if (typeof module !== "undefined" && module.exports) module.exports = RIEMANN;
  if (typeof window !== "undefined" && window.SuperScience) {
    window.SuperScience.gameData = window.SuperScience.gameData || {};
    window.SuperScience.gameData.riemann = RIEMANN;
  }
})();
