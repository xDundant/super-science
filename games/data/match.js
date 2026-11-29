/* Match the Graph: rounds.
 * Each round:
 *   id, title, formula     what the player sees ("y = A·sin(x)")
 *   x, y                   the visible range [min, max] of the graph (the match % is measured over x)
 *   f(x, p)                the curve, using the slider values in p (e.g. p.A)
 *   params                 one slider each: { key, label, min, max, step, start }
 *                          The hidden target is picked at random ON the slider steps, so 100% is always possible.
 *   fits(p)  (optional)    extra rule a random target must pass (e.g. stays on screen)
 */
(function () {
  const ROUNDS = [
    {
      id: "sine-amp", title: "Sine: height", formula: "y = A · sin(x)",
      x: [0, 10], y: [-4, 4],
      f: (x, p) => p.A * Math.sin(x),
      params: [{ key: "A", label: "Amplitude A", min: 0.5, max: 3.5, step: 0.1, start: 1 }],
    },
    {
      id: "sine-freq", title: "Sine: height and speed", formula: "y = A · sin(k·x)",
      x: [0, 10], y: [-4, 4],
      f: (x, p) => p.A * Math.sin(p.k * x),
      params: [
        { key: "A", label: "Amplitude A", min: 0.5, max: 3.5, step: 0.1, start: 1 },
        { key: "k", label: "Frequency k", min: 0.5, max: 3, step: 0.1, start: 1 },
      ],
      fits: (p) => p.A >= 1.2, // a tall target, so a sloppy fit can't pass
    },
    {
      id: "sine-phase", title: "Sine: height, speed and shift", formula: "y = A · sin(k·x + φ)",
      x: [0, 10], y: [-4, 4],
      f: (x, p) => p.A * Math.sin(p.k * x + p.phi),
      params: [
        { key: "A", label: "Amplitude A", min: 0.5, max: 3.5, step: 0.1, start: 1 },
        { key: "k", label: "Frequency k", min: 0.5, max: 3, step: 0.1, start: 1 },
        { key: "phi", label: "Phase φ", min: -3.1, max: 3.1, step: 0.2, start: 0 },
      ],
      fits: (p) => p.A >= 1.2, // a tall target, so a sloppy fit can't pass
    },
    {
      id: "quadratic", title: "Parabola", formula: "y = a·x² + b·x + 1",
      x: [-3, 3], y: [-10, 10],
      f: (x, p) => p.a * x * x + p.b * x + 1,
      params: [
        { key: "a", label: "a (how curved)", min: -2, max: 2, step: 0.05, start: 1 },
        { key: "b", label: "b (tilt)", min: -4, max: 4, step: 0.1, start: 0 },
      ],
      fits: (p) => [-3, 3].every((x) => Math.abs(p.a * x * x + p.b * x + 1) <= 9.5) && Math.abs(p.a) >= 0.2,
    },
    {
      id: "exponential", title: "Exponential", formula: "y = y₀ · e^(r·x)",
      x: [0, 4], y: [0, 8],
      f: (x, p) => p.y0 * Math.exp(p.r * x),
      params: [
        { key: "y0", label: "Start value y₀ (where it crosses x = 0)", min: 0.5, max: 4, step: 0.25, start: 1 },
        { key: "r", label: "Growth rate r", min: -1, max: 1, step: 0.1, start: 0 },
      ],
      fits: (p) => p.y0 * Math.exp(p.r * 4) <= 7.5 && Math.abs(p.r) >= 0.1,
    },
  ];

  if (typeof module !== "undefined" && module.exports) module.exports = { ROUNDS };
  if (typeof window !== "undefined" && window.SuperScience) {
    window.SuperScience.gameData = window.SuperScience.gameData || {};
    window.SuperScience.gameData.match = ROUNDS;
  }
})();
