/* Content for Right-Hand Rule Rush (#games/physics/righthand).
 * CONVENTION (right-handed axes, as seen on the screen):
 *   x = right, y = up, z = OUT of the page (towards you)
 *   ⊙ = pointing out of the page (+z),  ⊗ = pointing into the page (−z)
 * Force on a wire carrying conventional current I:  F = I L × B
 * Force on a moving charge q:                       F = q v × B   (a negative q flips the direction)
 * The answers are always CALCULATED with a cross product in games/righthand.js, never typed here.
 */
(function () {
  const RIGHTHAND = {
    seconds: 6,       // time per question
    // The 6 directions (unit vectors) and how we name them
    directions: {
      right: { v: [1, 0, 0], label: "Right", icon: "→", key: "ArrowRight" },
      left: { v: [-1, 0, 0], label: "Left", icon: "←", key: "ArrowLeft" },
      up: { v: [0, 1, 0], label: "Up", icon: "↑", key: "ArrowUp" },
      down: { v: [0, -1, 0], label: "Down", icon: "↓", key: "ArrowDown" },
      out: { v: [0, 0, 1], label: "Out of page", icon: "⊙", key: "o" },
      into: { v: [0, 0, -1], label: "Into page", icon: "⊗", key: "i" },
    },
    // The 7 answer buttons, in order
    answers: ["up", "down", "left", "right", "out", "into", "none"],
    noForce: { label: "No force", icon: "∅", key: "n" },
    // 10 questions: 3 easy, 3 medium, 4 hard
    tiers: [
      { id: "easy", name: "Easy", dot: "green", count: 3 },        // in-page directions, wire or positive charge
      { id: "medium", name: "Medium", dot: "yellow", count: 3 },  // in-page directions, charges (mostly negative)
      { id: "hard", name: "Hard", dot: "red", count: 4 },        // into/out-of-page fields or motion, and parallel = no force
    ],
  };

  if (typeof module !== "undefined" && module.exports) module.exports = RIGHTHAND;
  if (typeof window !== "undefined" && window.SuperScience) {
    window.SuperScience.gameData = window.SuperScience.gameData || {};
    window.SuperScience.gameData.righthand = RIGHTHAND;
  }
})();
