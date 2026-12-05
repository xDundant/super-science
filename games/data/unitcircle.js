/* Content for Unit Circle Sprint (#games/maths/unitcircle).
 * CONVENTIONS: angles are measured anticlockwise from the positive x-axis. The point on the unit circle at
 * angle θ is (cos θ, sin θ), and tan θ = sin θ / cos θ ("undefined" when cos θ = 0).
 * Exact values are BUILT in games/unitcircle.js from the sines of the reference angles below (one line each)
 * and the quadrant sign rule; tan is worked out by exact division. Nothing else is typed in.
 *
 *   seconds    time per question
 *   baseSin    sin of each reference angle as p/q × √r (p, q whole numbers, r = 1, 2 or 3)
 *   tiers      10 questions: count of each, the angles it uses, and whether angles are shown in radians
 *   kinds      what can be asked: sin, cos, tan of the angle, or the angle from the point's coordinates
 */
(function () {
  const UNITCIRCLE = {
    seconds: 6,
    baseSin: {
      0: { p: 0, q: 1, r: 1 },  // 0
      30: { p: 1, q: 2, r: 1 }, // 1/2
      45: { p: 1, q: 2, r: 2 }, // √2/2
      60: { p: 1, q: 2, r: 3 }, // √3/2
      90: { p: 1, q: 1, r: 1 }, // 1
    },
    tiers: [
      { id: "q1", name: "First quadrant", dot: "green", count: 3, radians: false, angles: [0, 30, 45, 60, 90] },
      { id: "all", name: "All quadrants", dot: "yellow", count: 4, radians: false,
        angles: [120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330] },
      { id: "rad", name: "Radians", dot: "red", count: 3, radians: true,
        angles: [30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330] },
    ],
    kinds: ["sin", "cos", "tan", "angle"],
  };
  if (typeof module !== "undefined" && module.exports) module.exports = UNITCIRCLE;
  if (typeof window !== "undefined" && window.SuperScience) {
    window.SuperScience.gameData = window.SuperScience.gameData || {};
    window.SuperScience.gameData.unitcircle = UNITCIRCLE;
  }
})();
