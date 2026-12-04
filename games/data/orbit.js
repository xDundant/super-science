/* Content for Orbit Launcher (#games/physics/orbit).
 * SCALED UNITS: GM = 1 and the satellite starts at distance r = 1 from the planet's centre, so the
 * circular-orbit speed there is exactly 1 (one "circular speed") and time is in units where one
 * circular orbit takes 2π.
 * Simplifications (said in the game): the planet doesn't move, only its gravity acts (no air, no
 * other moons), and the satellite is a point.
 *
 *   planetRadius  touching this distance from the centre = crash
 *   viewRadius    leaving this distance = off the screen (the outcome is then read from its energy)
 *   dt            the fixed time step of the velocity Verlet integrator (scaled time units)
 *   maxTime       longest run that is simulated
 *   playRate      scaled time units shown per real second (reduced motion plays it faster)
 *   speed         the launch-speed slider (sideways, at r = 1)
 *   levels        goal: "circle" | "stretch" | "escape" | "graze" (see games/orbit.js judge())
 *                 solution: a slider speed that clears it. The tests launch it to prove it.
 */
(function () {
  const ORBIT = {
    GM: 1,
    r0: 1,
    planetRadius: 0.3,
    viewRadius: 3.2,
    drawRadius: 2.05,    // how much of space fits on screen (the rest is drawn off-screen)
    dt: 0.002,
    maxTime: 60,
    playRate: 1.6,
    tries: 3,
    speed: { min: 0.3, max: 1.8, step: 0.01, start: 0.8 },
    levels: [
      {
        id: "circle", goal: "circle", name: "Perfect circle",
        tip: "Make a near-circular orbit: eccentricity under 0.05 (0 is a perfect circle).",
        maxEccentricity: 0.05,
        solution: 1.0,
      },
      {
        id: "stretch", goal: "stretch", name: "Stretch it",
        tip: "Make a long oval orbit that reaches at least 1.8 times the start distance, without escaping.",
        minFarthest: 1.8,
        solution: 1.2,
      },
      {
        id: "escape", goal: "escape", name: "Escape!",
        tip: "Launch fast enough to escape the planet's gravity and never come back.",
        solution: 1.45,
      },
      {
        id: "graze", goal: "graze", name: "Just clip it",
        tip: "Crash into the planet on purpose, but only just: use the fastest speed that still hits it (within 0.05 of the speed that would just miss).",
        window: 0.05,
        solution: 0.66,
      },
    ],
  };
  if (typeof module !== "undefined" && module.exports) module.exports = ORBIT;
  if (typeof window !== "undefined" && window.SuperScience) {
    window.SuperScience.gameData = window.SuperScience.gameData || {};
    window.SuperScience.gameData.orbit = ORBIT;
  }
})();
