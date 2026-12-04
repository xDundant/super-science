/* Content for Laser Refraction (#games/physics/refraction).
 * The bench is 10 × 6 squares, x to the right, y up. The laser angle is measured from the horizontal,
 * positive = upward. Light is traced as thin rays of one colour.
 *
 *   materials     refractive indices: air 1.00, water 1.33, glass 1.50, diamond 2.42
 *   minIntensity  weaker partial reflections than this share of the laser's power aren't traced or drawn
 *   hitIntensity  the beam must carry at least this share of the power to count as hitting the target
 *                 (so a faint ~4 % partial reflection never wins a level)
 *   angleStep     slider step (degrees); tries = shots per level (3 / 2 / 1 stars for a hit on try 1 / 2 / 3)
 *   beamSpeed     how fast the beam is drawn after Fire (squares per second)
 *   levels        laser { x, y }; angle = the slider's range and start; shapes: convex polygons { pts, n };
 *                 target { x, y, r }; needTIR = the hit must come from a totally internally reflected beam;
 *                 solution = an angle that clears it (the tests fire it to prove the level can be won)
 */
(function () {
  const M = { air: 1.0, water: 1.33, glass: 1.5, diamond: 2.42 };
  const REFRACTION = {
    materials: M,
    nAir: M.air,
    world: { x0: 0, x1: 10, y0: 0, y1: 6 },
    minIntensity: 0.01,
    hitIntensity: 0.3,
    angleStep: 0.5,
    tries: 3,
    beamSpeed: 14,
    levels: [
      {
        id: "glass", name: "Glass block",
        tip: "Light bends towards the normal going into glass, and away from it coming out. Hit the target.",
        laser: { x: 0.5, y: 0.8 }, angle: { min: 0, max: 45, start: 10 },
        shapes: [{ n: M.glass, pts: [[3, 0.5], [6.5, 0.5], [6.5, 5.5], [3, 5.5]] }],
        target: { x: 9, y: 4.92, r: 0.3 },
        solution: 30,
      },
      {
        id: "water", name: "Into the water",
        tip: "The target is under water. Aiming straight at it won't work: the beam bends at the surface.",
        laser: { x: 0.5, y: 5.4 }, angle: { min: -60, max: 0, start: -15 },
        shapes: [{ n: M.water, pts: [[3, 0.3], [9.6, 0.3], [9.6, 3.2], [3, 3.2]] }],
        target: { x: 5.92, y: 0.9, r: 0.3 },
        solution: -32,
      },
      {
        id: "offset", name: "Tilted block",
        tip: "A tilted glass block shifts the beam sideways. The target is offset: allow for the shift.",
        laser: { x: 0.5, y: 3 }, angle: { min: -30, max: 30, start: 0 },
        shapes: [{ n: M.glass, pts: [[4.301, 1.211], [6.899, 2.711], [5.699, 4.789], [3.101, 3.289]] }],
        target: { x: 9, y: 4.09, r: 0.3 },
        solution: 4,
      },
      {
        id: "tir", name: "Trap it in diamond",
        tip: "Diamond's critical angle is small. Bounce the beam off the inside of the top face with total internal reflection to reach the target.",
        laser: { x: 0.5, y: 0.6 }, angle: { min: 0, max: 60, start: 20 },
        shapes: [{ n: M.diamond, pts: [[3, 1.5], [7.5, 1.5], [7.5, 3.3], [3, 3.3]] }],
        target: { x: 9, y: 1.4, r: 0.3 }, needTIR: true,
        solution: 40,
      },
      {
        id: "prism", name: "Triangular prism",
        tip: "A prism bends light twice, both times towards its thicker base.",
        laser: { x: 0.5, y: 1.9 }, angle: { min: -20, max: 30, start: 0 },
        shapes: [{ n: M.glass, pts: [[3.6, 1], [6.4, 1], [5, 3.425]] }],
        target: { x: 9, y: 0.64, r: 0.3 },
        solution: 10,
      },
    ],
  };
  if (typeof module !== "undefined" && module.exports) module.exports = REFRACTION;
  if (typeof window !== "undefined" && window.SuperScience) {
    window.SuperScience.gameData = window.SuperScience.gameData || {};
    window.SuperScience.gameData.refraction = REFRACTION;
  }
})();
