/* Content for Food Web Balancer (#games/biology/foodweb).
 * SIMPLIFIED MODEL (logistic prey with predation; a Lotka–Volterra-type model):
 *   x = rabbits, y = foxes, t in time units (think "months"; the units are illustrative)
 *   dx/dt = r·x·(1 − x/K) − a·x·y      rabbits breed (r), limited by grass (K = carrying capacity), and get eaten
 *   dy/dt = b·a·x·y − m·y              foxes turn eaten rabbits into new foxes (b = efficiency) and die off (m)
 *   Solved with a fixed-step Runge–Kutta (RK4) integrator, step dt, for 60 time units. Populations are treated as
 *   continuous numbers (so "2.4 foxes" can happen) and are never allowed below 0.
 *   A species counts as extinct if it ever drops below its threshold.
 *
 *   sliders     starting rabbits, starting foxes, grass growth (K): min, max, step
 *   levels      r, a, b, m; fixed (optional): a slider that can't be changed; solution: a setting found by
 *               brute-force search over every slider combination (the one with the biggest safety margin),
 *               re-checked in tests/foodweb.test.js
 */
(function () {
  const FOODWEB = {
    T: 60,
    dt: 0.01,
    sampleEvery: 10,          // store every 10th step (every 0.1 time units) for the graph
    threshold: { rabbits: 20, foxes: 5 },
    sliders: { rabbits: { min: 10, max: 200, step: 10 }, foxes: { min: 2, max: 40, step: 2 }, K: { min: 100, max: 600, step: 50 } },
    stars: [1, 2, Infinity],
    showAfter: 3,
    levels: [
      { title: "Quiet meadow", text: "A gentle start: keep both species going for 60 time units.", r: 1, a: 0.02, b: 0.25, m: 0.5,
        solution: { rabbits: 100, foxes: 30, K: 250 } },
      { title: "Fast breeders", text: "These rabbits breed fast and the foxes die quickly without food.", r: 2, a: 0.05, b: 0.2, m: 1.5,
        solution: { rabbits: 150, foxes: 30, K: 600 } },
      { title: "Hungry foxes", text: "Foxes here catch rabbits twice as easily. Watch out for boom and bust.", r: 1, a: 0.04, b: 0.12, m: 1,
        solution: { rabbits: 200, foxes: 16, K: 600 } },
      { title: "The fox pack", text: "A pack of 30 foxes has already moved in. Set the rabbits and the grass.", r: 0.8, a: 0.03, b: 0.15, m: 1, fixed: { foxes: 30 },
        solution: { rabbits: 200, foxes: 30, K: 600 } },
      { title: "Knife edge", text: "Super-hunters that starve fast. Only a few settings keep both alive.", r: 1, a: 0.05, b: 0.1, m: 1.2,
        solution: { rabbits: 200, foxes: 14, K: 600 } },
    ],
  };
  if (typeof module !== "undefined" && module.exports) module.exports = FOODWEB;
  if (typeof window !== "undefined" && window.SuperScience) {
    window.SuperScience.gameData = window.SuperScience.gameData || {};
    window.SuperScience.gameData.foodweb = FOODWEB;
  }
})();
