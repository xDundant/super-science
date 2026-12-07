/* Content for Natural Selection Challenge (#games/biology/selection).
 * SIMPLIFIED MODEL (deterministic, so the same settings always give the same result):
 *   Bugs are dark or light. p = the proportion that are dark.
 *   Chance of being eaten (as in the natural selection concept): a bug that stands out from the background is eaten
 *   with chance = predator pressure; a camouflaged one with chance = pressure × camo (10% of it).
 *   Fitness = chance of surviving: wd (dark) = 1 − eaten(dark), wl (light) = 1 − eaten(light).
 *   Expected-value update each generation:  p' = p·wd / (p·wd + (1 − p)·wl)
 *   Population size: N' = min(K, N × mean fitness × young), where mean fitness = p·wd + (1 − p)·wl,
 *   young = 1.6 surviving offspring per survivor, K = 1000 (the most the habitat can hold).
 *   No mutation, no random drift, colour is inherited exactly (one gene, offspring match their parent).
 *   The population is extinct below 50 bugs (that ends the run).
 *
 *   levels   start: p0 (dark proportion at generation 0); generations to run
 *            goal:  { type: "reach", colour: "dark"|"light", at: 0.8 }   that colour reaches 80% at some generation
 *                   { type: "band", lo, hi }                             p stays in [lo, hi] at EVERY generation
 *                   { type: "thereAndBack", at: 0.8 }                    dark reaches 80%, and LATER light reaches 80%
 *                   minN: the population must never drop below this
 *            controls: background (null = you choose, or fixed "light"/"dark"), pressure range, whether the one
 *                   background switch is available
 *            solution: a stored setting that meets the goal (checked in tests/selection.test.js)
 */
(function () {
  const SELECTION = {
    camo: 0.1,
    young: 1.6,
    K: 1000,
    extinct: 50,
    pressureStep: 0.05,
    stars: [1, 2, Infinity],   // runs for 3 / 2 / 1 stars
    showAfter: 3,              // failed runs before "Show a solution"
    levels: [
      { title: "Dark takes over", text: "Get dark bugs to 80% within 10 generations.", p0: 0.1, generations: 10,
        goal: { type: "reach", colour: "dark", at: 0.8 }, controls: { background: null, pressure: [0, 0.9], switch: false },
        solution: { background: "dark", pressure: 0.5, switchAt: 0 } },
      { title: "Back to light", text: "The bugs start 90% dark. Reach 80% light bugs within 8 generations.", p0: 0.9, generations: 8,
        goal: { type: "reach", colour: "light", at: 0.8 }, controls: { background: null, pressure: [0, 0.9], switch: false },
        solution: { background: "light", pressure: 0.6, switchAt: 0 } },
      { title: "Don't crash the population", text: "The bark is light now. Reach 80% light bugs within 10 generations without the population ever dropping below 600.", p0: 0.9, generations: 10,
        goal: { type: "reach", colour: "light", at: 0.8, minN: 600 }, controls: { background: "light", pressure: [0, 0.9], switch: false },
        solution: { background: "light", pressure: 0.45, switchAt: 0 } },
      { title: "Keep the balance", text: "Keep dark bugs between 40% and 60% at every generation for 10 generations. Predators are always around (pressure at least 5%). Hint: gentle pressure, and switch the bark partway.", p0: 0.5, generations: 10,
        goal: { type: "band", lo: 0.4, hi: 0.6 }, controls: { background: null, pressure: [0.05, 0.9], switch: true },
        solution: { background: "dark", pressure: 0.1, switchAt: 4 } },
      { title: "There and back", text: "From 50% dark, get dark bugs to 80%, then light bugs to 80%, all within 14 generations.", p0: 0.5, generations: 14,
        goal: { type: "thereAndBack", at: 0.8 }, controls: { background: null, pressure: [0, 0.9], switch: true },
        solution: { background: "dark", pressure: 0.5, switchAt: 4 } },
    ],
  };
  if (typeof module !== "undefined" && module.exports) module.exports = SELECTION;
  if (typeof window !== "undefined" && window.SuperScience) {
    window.SuperScience.gameData = window.SuperScience.gameData || {};
    window.SuperScience.gameData.selection = SELECTION;
  }
})();
