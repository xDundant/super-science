/* Content for Osmosis Challenge (#games/biology/osmosis).
 * CONVENTIONS:
 *   Concentrations are of SOLUTE (dissolved particles that can't cross the membrane), in mol/dm³, treated as the
 *   osmotically active concentration. Water crosses the partially permeable membrane; the solute doesn't.
 *   Water moves (net) from the LOWER solute concentration to the HIGHER one:
 *     outside lower  (hypotonic)  → water moves INTO the cell
 *     outside higher (hypertonic) → water moves OUT of the cell
 *     equal          (isotonic)   → no net movement
 * SIMPLIFIED MODEL for how big the cell ends up (an "ideal osmometer"): volume ∝ 1 / concentration, so the final
 * volume = inside ÷ outside × the starting volume (all the cell's volume is treated as water).
 *   Animal cell (no wall): swells, and bursts if it would reach burstAt × its starting volume (or in pure water);
 *     shrinks if water leaves (in red blood cells this is called crenation).
 *   Plant cell: the wall stops it growing past wallMax × its starting size, so it becomes TURGID and never bursts;
 *     if water leaves, the cell membrane and contents pull away from the wall (PLASMOLYSIS). In an isotonic solution
 *     a plant cell is flaccid (no change in this game).
 *
 *   inside      solute concentrations the cell can have
 *   outside     the outside slider range
 *   rounds      8: how many of each kind (predict = round type A, isotonic = round type B), half animal, half plant
 */
(function () {
  const OSMOSIS = {
    rounds: { predict: 5, isotonic: 3 },
    inside: [0.2, 0.25, 0.3, 0.35, 0.4],
    outside: { min: 0, max: 1, step: 0.05 },
    burstAt: 1.5,
    wallMax: 1.08,
    minShown: 0.35,          // the smallest the drawing shrinks to
    outcomes: [
      { id: "burst", label: "Swells, and may burst" },
      { id: "turgid", label: "Becomes turgid (the wall stops it bursting)" },
      { id: "shrinks", label: "Shrinks" },
      { id: "plasmolysed", label: "Plasmolysed (the membrane pulls away from the wall)" },
      { id: "same", label: "Stays the same size" },
    ],
  };
  if (typeof module !== "undefined" && module.exports) module.exports = OSMOSIS;
  if (typeof window !== "undefined" && window.SuperScience) {
    window.SuperScience.gameData = window.SuperScience.gameData || {};
    window.SuperScience.gameData.osmosis = OSMOSIS;
  }
})();
