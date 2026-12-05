/* Content for Slope Detective (#games/maths/slope).
 * The slope of a curve at a point is the derivative f'(x): the slope of the tangent line there.
 * Positive = going uphill to the right, negative = downhill, zero = flat for an instant.
 * The functions and their derivatives are in games/slope.js (written once, checked against a numerical
 * difference quotient by the tests).
 *
 *   view       the smallest window each graph must show (x and y ranges); the game widens one of them so that
 *              x and y use the SAME scale on screen (then a slope of 1 really looks like 45°)
 *   signPts    points for the "positive, negative or zero?" rounds. x can use "pi", e.g. "pi/2", "3pi/2"
 *   tangentPts points for the "match the tangent" rounds
 *   rounds     how many of each (sign rounds come first)
 *   angle      the tangent slider (degrees from the horizontal); close = errors (degrees) for full and partial marks
 */
(function () {
  const SLOPE = {
    curves: {
      x2: { view: { x: [-3, 3], y: [-0.6, 3.4] }, signPts: [-1.5, 0, 1], tangentPts: [-1, -0.5, 0.5, 1, 1.5] },
      sin: { view: { x: [-0.3, 6.6], y: [-1.6, 1.6] }, signPts: ["pi/4", "pi/2", "pi", "3pi/2", "5pi/4"], tangentPts: ["pi/6", "pi/3", "2pi/3", "5pi/6", "7pi/6", "5pi/3"] },
      exp: { view: { x: [-3, 1.6], y: [-0.4, 3.2] }, signPts: [-1, 0.5], tangentPts: [-1.5, -1, -0.5, 0, 0.5] },
      cubic: { view: { x: [-2.6, 2.6], y: [-2.6, 2.6] }, signPts: [-1.8, -1, 0, 0.5, 1, 1.5], tangentPts: [-1.5, -0.5, 0, 0.5, 1.2] },
      ln: { view: { x: [-0.2, 4.8], y: [-2.4, 1.8] }, signPts: [0.5, 2], tangentPts: [0.4, 0.7, 1, 2, 3] },
    },
    rounds: { sign: 5, tangent: 5 },
    angle: { min: -85, max: 85, step: 1, start: 0 },
    close: { full: 5, partial: 12 },
  };
  if (typeof module !== "undefined" && module.exports) module.exports = SLOPE;
  if (typeof window !== "undefined" && window.SuperScience) {
    window.SuperScience.gameData = window.SuperScience.gameData || {};
    window.SuperScience.gameData.slope = SLOPE;
  }
})();
