/* Content for Charge Steering (#games/physics/charges).
 * SCALED UNITS: k = 1, the moving particle has charge q = +1 and mass m = 1, every placed charge is
 * Q = +1 or −1. Distances are in grid squares; the world is 10 wide and 6 tall, y is up.
 * Simplifications (said in the game): the placed charges are fixed in place, there is no gravity,
 * no magnetic effects, and the moving charge doesn't radiate energy.
 *
 *   start        where the particle starts (x) and its speed to the right; each level sets startY
 *   grid         the grid points where charges can go (whole numbers)
 *   touchRadius  getting this close to a placed charge counts as touching it
 *   dt           the fixed time step of the velocity Verlet integrator; maxTime = the longest run
 *   playRate     scaled time units shown per real second
 *   levels       walls: rectangles { x1, y1, x2, y2 }; goal: circle { x, y, r }; limit: most charges
 *                solution: a placement that works. The tests fly it to prove every level can be won.
 */
(function () {
  const CHARGES = {
    k: 1,
    particle: { q: 1, m: 1 },
    start: { x: 0.4, speed: 1.2 },
    world: { x0: 0, x1: 10, y0: 0, y1: 6 },
    grid: { x0: 1, x1: 9, y0: 1, y1: 5 },
    touchRadius: 0.3,
    dt: 0.002,
    maxTime: 30,
    playRate: 3,
    levels: [
      {
        id: "bend", name: "Bend it", limit: 1, startY: 3,
        tip: "The goal is up high. One charge: push it up from below, or pull it up from above.",
        goal: { x: 9.2, y: 5, r: 0.8 }, walls: [],
        solution: [{ x: 1, y: 1, Q: 1 }],
      },
      {
        id: "around", name: "Round the block", limit: 2, startY: 3,
        tip: "A block sits in the way. Steer round it and back to the middle.",
        goal: { x: 9.2, y: 3, r: 0.8 }, walls: [{ x1: 4.6, y1: 1.9, x2: 5.4, y2: 4.1 }],
        solution: [{ x: 1, y: 1, Q: -1 }, { x: 6, y: 3, Q: -1 }],
      },
      {
        id: "dive", name: "Dive", limit: 2, startY: 4.5,
        tip: "Start high, finish low, and duck under the overhang.",
        goal: { x: 9.2, y: 1.2, r: 0.8 }, walls: [{ x1: 6, y1: 2.7, x2: 6.6, y2: 6 }],
        solution: [{ x: 1, y: 1, Q: 1 }, { x: 2, y: 5, Q: 1 }],
      },
      {
        id: "gap", name: "Through the gap", limit: 3, startY: 3,
        tip: "A wall with a low gap. Down through it, then back up to the goal.",
        goal: { x: 9.2, y: 3, r: 0.8 }, walls: [{ x1: 5, y1: 1.9, x2: 5.6, y2: 6 }],
        solution: [{ x: 1, y: 1, Q: -1 }, { x: 6, y: 3, Q: -1 }],
      },
      {
        id: "slalom", name: "Slalom", limit: 3, startY: 4.5,
        tip: "Over the low wall, under the high one.",
        goal: { x: 9.2, y: 1.4, r: 0.8 }, walls: [{ x1: 3.4, y1: 0, x2: 4, y2: 2.8 }, { x1: 6.4, y1: 3.2, x2: 7, y2: 6 }],
        solution: [{ x: 1, y: 2, Q: -1 }],
      },
      {
        id: "maze", name: "The final maze", limit: 4, startY: 3,
        tip: "Two walls and a high goal. Plan the whole path before you press Go.",
        goal: { x: 9.2, y: 4.8, r: 0.8 }, walls: [{ x1: 3, y1: 3.6, x2: 3.6, y2: 6 }, { x1: 6, y1: 0, x2: 6.6, y2: 3.6 }],
        solution: [{ x: 1, y: 1, Q: 1 }, { x: 5, y: 1, Q: -1 }],
      },
    ],
  };
  if (typeof module !== "undefined" && module.exports) module.exports = CHARGES;
  if (typeof window !== "undefined" && window.SuperScience) {
    window.SuperScience.gameData = window.SuperScience.gameData || {};
    window.SuperScience.gameData.charges = CHARGES;
  }
})();
