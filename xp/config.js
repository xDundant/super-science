/* Super Science: XP / Power Level settings.
 * ALL the numbers live here. Change them, bump CACHE_VERSION in sw.js, push.
 */
(function () {
  const XP_CONFIG = {
    // How much XP each thing is worth. Each one pays out only ONCE, ever.
    firstOpenConcept: 10,      // first time you open a concept
    firstCorrectQuestion: 10,  // first time you get a particular question right
    perfectScore: 25,          // first perfect score (5/5) on a concept's questions

    // Minigames. These CAN be replayed, so ALL minigame XP together is capped per day.
    minigames: {
      dailyCap: 100,                             // most minigame XP you can earn in one day (then it's just for fun)
      quiz: { perCorrect: 2, perfectBonus: 10 }, // 3-Second Quiz: per correct answer, +bonus for 8/8
      estimate: { byStars: [0, 1, 2, 3] },       // Estimate It: XP for 0, 1, 2 or 3 stars in a round
      predict: { perCorrect: 3 },                // Predict & Reveal: per correct prediction
      match: { perSolved: 5, perStar: 2 },       // Match the Graph: per solved round, +bonus per speed star (solved fast)
      mistake: { firstTry: 3, secondTry: 1 },    // Spot the Mistake: found first try / second try
      // Subject "signature" games (they live only in their subject's card on the hub)
      "physics/target": { perClear: 4, oneShotBonus: 2 },  // Hit the Target: per cleared level, +bonus for a 1-shot clear
      "physics/righthand": { perCorrect: 2, perfectBonus: 10 }, // Right-Hand Rule Rush: per correct, +bonus for 10/10
      "physics/orbit": { perClear: 4, firstTryBonus: 2 },  // Orbit Launcher: per cleared level, +bonus for a first-try clear
      "physics/charges": { perClear: 4, fewerBonus: 2 },   // Charge Steering: per cleared level, +bonus for using fewer charges than allowed
      "physics/collision": { within10: 3, within25: 1 },   // Collision Predictor: per round, guess within 10 % / within 25 %
      "physics/coaster": { perClear: 4, threeStarBonus: 2 }, // Energy Coaster: per cleared level, +bonus for 3 stars
      "physics/refraction": { perClear: 4 },                 // Laser Refraction: per cleared level
      "maths/unitcircle": { perCorrect: 2, perfectBonus: 10 }, // Unit Circle Sprint: per correct, +bonus for 10/10
      "maths/riemann": { perClear: 4 },                      // Riemann Hunter: per cleared level
      "maths/slope": { perCorrect: 3, perClose: 1 },         // Slope Detective: per correct sign or tangent within 5°, +1 within 12°
      "maths/pattern": { perCorrect: 3 },                    // Pattern Hunter: per correct next term
      "maths/exponential": { perCorrect: 3 },                // Exponential Escape: per correct pick or estimate within 10%
      "maths/odds": { perCorrect: 3 },                     // Beat the Odds: per correct pick
      "chemistry/balance": { perSolved: 3, firstTryBonus: 1 }, // Balance the Equation: per solved equation, +1 if first check
      "chemistry/titration": { perClear: 4 },             // Titration Timing: per cleared level (stop within 6%)
      "chemistry/mole": { perCorrect: 2, perfectBonus: 10 }, // Mole Master: per correct, +bonus for 10/10
      "chemistry/trends": { perCorrect: 3 },              // Trend Tapper: per correct element
      "chemistry/equilibrium": { perCorrect: 3 },         // Equilibrium Balancer: per correct prediction
      "chemistry/rates": { perCorrect: 3 },               // Reaction Racer: per correct prediction
      "biology/dna": { perCorrect: 3 },                    // DNA Decoder: per correct round
      "biology/breed": { perSolved: 3 },                  // Breed the Pea: per solved level
      "biology/enzyme": { perTuned: 4, fastBonus: 2, fastAttempts: 3 }, // Enzyme Tuner: per enzyme tuned, +2 if within 3 tests
      "biology/selection": { perSolved: 4 },              // Natural Selection Challenge: per solved level
      "biology/foodweb": { perSolved: 4 },                // Food Web Balancer: per solved level
      "biology/osmosis": { perCorrect: 3 },               // Osmosis Challenge: per correct round
    },

    // Daily streak bonus, added the first time you earn XP on a new day.
    // Day 1 = start, day 2 = start + perDay, ... never more than max.
    streak: { start: 5, perDay: 1, max: 15 },

    // Level curve. XP needed to go from level L to L+1 = firstLevelUp + extraPerLevel × (L − 1)
    // So: L1→2 needs 50, L2→3 needs 70, L3→4 needs 90 ... each level a bit slower.
    levels: { firstLevelUp: 50, extraPerLevel: 20, maxLevel: 99 },

    // A new rank every `levelsPerRank` levels (levels 1–4 Spark, 5–9 Charged, ...).
    // The last rank continues for every level after it.
    levelsPerRank: 5,
    ranks: ["Spark", "Charged", "Surge", "Overdrive", "Supernova", "Singularity"],

    // Cosmetic header-bar auras. `level` = the level that unlocks it.
    auras: [
      { id: "amber", name: "Amber", level: 1, color: "#FFB300", glow: "rgba(255, 179, 0, 0.45)" },
      { id: "cyan", name: "Cyan", level: 5, color: "#4DD9FF", glow: "rgba(77, 217, 255, 0.45)" },
      { id: "red", name: "Red", level: 10, color: "#FF4D5E", glow: "rgba(255, 77, 94, 0.45)" },
      { id: "whitegold", name: "White-gold", level: 15, color: "#FFE9A8", glow: "rgba(255, 244, 214, 0.55)" },
    ],
  };

  if (typeof module !== "undefined" && module.exports) module.exports = XP_CONFIG;
  if (typeof window !== "undefined") window.SuperScienceXPConfig = XP_CONFIG;
})();
