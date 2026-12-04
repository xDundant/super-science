/* Content for Collision Predictor (#games/physics/collision).
 * REAL UNITS: masses in kg, velocities in m/s, distances in m, time in s.
 * CONVENTION: right is positive, so a negative velocity means moving left.
 * Simplifications (said in the game): the track is frictionless and level, nothing outside pushes along it,
 * and each cart has a small spring bumper. In a "sticky" (perfectly inelastic) round the bumpers latch at the
 * moment of greatest squash, so the squash energy is never given back; in an "elastic" round they spring apart
 * and give it all back.
 *
 *   track      length of the track (m). The run stops if a cart reaches either end.
 *   stiffness  bumper spring constant K (N/m): stiff, so a collision lasts only a few hundredths of a second
 *   dt         fixed time step of the velocity Verlet integrator (s)
 *   meet       the carts touch this long after the start (s); after = how long to keep watching after (s)
 *   playRate   simulated seconds shown per real second (reduced motion plays it faster)
 *   guess      the two prediction sliders (m/s)
 *   close      how close a guess must be, as a fraction of the fastest speed in the round (before or after):
 *              within great = 3 stars, good = 2 stars, ok = 1 star
 *   rounds     type: "stick" | "elastic"; A is the left cart, B the right one: { m (kg), u (m/s) }
 */
(function () {
  const COLLISION = {
    track: 12,
    stiffness: 2000,
    dt: 0.00025,
    meet: 1.0,
    after: 1.6,
    playRate: 1,
    guess: { min: -5, max: 5, step: 0.1, start: 0 },
    close: { great: 0.10, good: 0.25, ok: 0.5 },
    rounds: [
      { type: "stick", A: { m: 2, u: 3 }, B: { m: 1, u: 0 }, tip: "Sticky: they lock together and move as one." },
      { type: "stick", A: { m: 1, u: 4 }, B: { m: 3, u: 0 }, tip: "Sticky again. A light cart hits a heavy one." },
      { type: "stick", A: { m: 2, u: 3 }, B: { m: 2, u: -1 }, tip: "Sticky, head-on: cart B is moving left." },
      { type: "elastic", A: { m: 1, u: 3 }, B: { m: 1, u: 0 }, tip: "Elastic (bouncy): no kinetic energy is lost. Equal masses." },
      { type: "elastic", A: { m: 1, u: 3 }, B: { m: 2, u: 0 }, tip: "Elastic. A light cart hits a heavier one at rest." },
      { type: "elastic", A: { m: 3, u: 2 }, B: { m: 1, u: 0 }, tip: "Elastic. A heavy cart hits a lighter one at rest." },
      { type: "stick", A: { m: 1, u: 3 }, B: { m: 4, u: -2 }, tip: "Mixed round: this one is STICKY. Head-on." },
      { type: "elastic", A: { m: 3, u: 2 }, B: { m: 1, u: -2 }, tip: "Mixed round: this one is ELASTIC. Head-on." },
    ],
  };
  if (typeof module !== "undefined" && module.exports) module.exports = COLLISION;
  if (typeof window !== "undefined" && window.SuperScience) {
    window.SuperScience.gameData = window.SuperScience.gameData || {};
    window.SuperScience.gameData.collision = COLLISION;
  }
})();
