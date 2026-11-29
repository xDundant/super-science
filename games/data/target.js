/* Content for Hit the Target (#games/physics/target).
 * All distances in metres, measured from the cannon's mouth at (0, 0). y is up.
 *   hitRadius   a shot counts if it lands on the target's surface within this distance of its centre
 *   blocks      solid rectangles: { x1, x2, top } (they go all the way down). The ground is a block too.
 *               A block with `wall: true` is drawn as a wall.
 *   target      the centre of the target, sitting on top of one of the blocks
 *   solution    one angle/speed (on the slider steps) that hits it. The tests fire it to prove each level
 *               can be won. It is never shown in the game.
 */
(function () {
  const TARGET = {
    g: 9.8,           // m/s², no air resistance
    hitRadius: 1.5,   // m
    shots: 3,         // shots per level
    angle: { min: 0, max: 90, step: 1, start: 45 },     // degrees
    speed: { min: 5, max: 40, step: 0.1, start: 15 },   // m/s
    levels: [
      {
        id: "close", name: "Close range", tip: "Flat ground, nice and close. Find your feet!",
        blocks: [{ x1: -10, x2: 300, top: 0 }],
        target: { x: 20, y: 0 },
        solution: { angle: 45, speed: 14 },
      },
      {
        id: "far", name: "Long shot", tip: "Same flat ground, but more than twice as far.",
        blocks: [{ x1: -10, x2: 300, top: 0 }],
        target: { x: 45, y: 0 },
        solution: { angle: 45, speed: 21 },
      },
      {
        id: "platform", name: "Up on the platform", tip: "The target is 8 m up. Land on top of the platform, not its side.",
        blocks: [{ x1: -10, x2: 300, top: 0 }, { x1: 28, x2: 36, top: 8 }],
        target: { x: 32, y: 8 },
        solution: { angle: 52, speed: 20 },
      },
      {
        id: "wall", name: "Over the wall", tip: "A 10 m wall is in the way. Go up and over.",
        blocks: [{ x1: -10, x2: 300, top: 0 }, { x1: 18, x2: 19, top: 10, wall: true }],
        target: { x: 32, y: 0 },
        solution: { angle: 60, speed: 19 },
      },
      {
        id: "cliff", name: "Off the cliff", tip: "You're on a clifftop. The target is on the ledge 12 m below.",
        blocks: [{ x1: -10, x2: 14, top: 0 }, { x1: 14, x2: 300, top: -12 }],
        target: { x: 30, y: -12 },
        solution: { angle: 36, speed: 14.1 },
      },
      {
        id: "tall-wall", name: "The big wall", tip: "Farther away, behind an 18 m wall. Think high!",
        blocks: [{ x1: -10, x2: 300, top: 0 }, { x1: 28, x2: 29.2, top: 18, wall: true }],
        target: { x: 52, y: 0 },
        solution: { angle: 62, speed: 24.8 },
      },
    ],
  };

  if (typeof module !== "undefined" && module.exports) module.exports = TARGET;
  if (typeof window !== "undefined" && window.SuperScience) {
    window.SuperScience.gameData = window.SuperScience.gameData || {};
    window.SuperScience.gameData.target = TARGET;
  }
})();
