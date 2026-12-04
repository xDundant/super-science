/* Content for Energy Coaster (#games/physics/coaster).
 * REAL UNITS: metres, seconds, g = 9.8 m/s². x to the right, y up; heights are measured from the bottom of the
 * starting ramp (y = 0). The cart is a sliding point mass (no friction, no air, nothing holding it on).
 *
 *   ramp       the starting ramp: a straight slope at `angle` degrees that levels out with a bend of radius r.
 *              It runs from the level's rampTop down to its rampBottom (0 = ground level; below 0 = a drop into a pit)
 *   height     the start-height slider (m); each level's max is its rampTop
 *   dt         fixed time step (s) of the velocity Verlet integrator; maxTime = longest run
 *   rollBack   after it turns back, keep watching this long (s)
 *   playRate   simulated seconds per real second (reduced motion plays it faster)
 *   levels     pieces after the ramp, in order:
 *                { line: L }                                 straight and level, L metres
 *                { loop: R }                                 a full loop of radius R
 *                { hill: { height, angle, r, crest } }       up, over a crest of radius `crest`, down again.
 *              Hills are gentle on purpose: over a crest a fast cart could take off (it needs v² ≤ g × crest
 *              radius), and the tests check that never happens on these hills anywhere on the slider.
 *              (A steep drop has the same problem at its lip, which is why drops are part of the starting ramp.)
 */
(function () {
  const COASTER = {
    g: 9.8,
    ramp: { angle: 60, r: 2 },
    height: { min: 1, step: 0.1, start: 3 },
    dt: 0.0005,
    maxTime: 20,
    rollBack: 1.5,
    playRate: 1,
    levels: [
      {
        id: "loop", name: "The loop", rampTop: 10,
        tip: "Choose the lowest start height that still gets the cart all the way round the loop.",
        pieces: [{ line: 3 }, { loop: 2 }, { line: 5 }],
      },
      {
        id: "big", name: "A bigger loop", rampTop: 12,
        tip: "Same idea, bigger loop. Does the height you need grow in proportion?",
        pieces: [{ line: 3 }, { loop: 3 }, { line: 6 }],
      },
      {
        id: "drop", name: "Drop, then loop", rampTop: 8, rampBottom: -3,
        tip: "The track drops into a pit 3 m below ground before the loop. Heights are still measured from the ground.",
        pieces: [{ line: 1.5 }, { loop: 2.5 }, { line: 4 }],
      },
      {
        id: "hill", name: "Over the hill", rampTop: 5.5,
        tip: "No loop: just a hill. How high must it start to get over the top?",
        pieces: [{ line: 2 }, { hill: { height: 4, angle: 30, r: 2, crest: 5.5 } }, { line: 2 }],
      },
      {
        id: "final", name: "The grand coaster", rampTop: 4.5, rampBottom: -2,
        tip: "A drop, a loop and a hill. Which one decides the lowest start that works?",
        pieces: [{ line: 1.5 }, { loop: 2 }, { line: 1.5 }, { hill: { height: 4.5, angle: 30, r: 2, crest: 7 } }, { line: 2 }],
      },
    ],
  };
  if (typeof module !== "undefined" && module.exports) module.exports = COASTER;
  if (typeof window !== "undefined" && window.SuperScience) {
    window.SuperScience.gameData = window.SuperScience.gameData || {};
    window.SuperScience.gameData.coaster = COASTER;
  }
})();
