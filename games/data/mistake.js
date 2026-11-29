/* Spot the Mistake: worked solutions with exactly ONE wrong line.
 * Each problem:
 *   id, subject, question
 *   lines   4–6 steps: { text, check }. check() does the line's sum with real numbers and
 *           returns true if the line is right. Exactly one line (the mistake) returns false.
 *   wrong   index of the wrong line
 *   fix     the corrected line: { text, check } (check() must return true)
 *   why     one or two sentences explaining the slip
 * tests/mistake.test.js runs every check(), so a typo in a "correct" line fails the tests.
 */
(function () {
  const close = (a, b, rel = 1e-3) => Math.abs(a - b) <= Math.abs(b) * rel + 1e-12;
  const slope = (f, x, h = 1e-5) => (f(x + h) - f(x - h)) / (2 * h); // numerical derivative
  // Distance travelled from rest with constant acceleration a for t seconds, by stepping through time
  const distance = (a, t, steps = 100000) => { let v = 0, s = 0; const dt = t / steps; for (let i = 0; i < steps; i++) { s += (v + a * dt / 2) * dt; v += a * dt; } return s; };
  const NA = 6.022e23, R = 8.314, g = 9.8;
  const H = 1, C = 12, O = 16; // rounded molar masses (g/mol), as in school

  const PROBLEMS = [
    // ---------------- Maths ----------------
    {
      id: "diff-e3x", subject: "Maths", question: "Find the slope of y = e^(3x) at x = 0.",
      lines: [
        { text: "y = e^(3x)", check: () => close(Math.exp(3 * 0.2), Math.pow(Math.E, 0.6)) },
        { text: "Chain rule: dy/dx = e^(3x) × (derivative of 3x)", check: () => close(slope((x) => Math.exp(3 * x), 0.2), Math.exp(0.6) * 3) },
        { text: "dy/dx = e^(3x)", check: () => close(slope((x) => Math.exp(3 * x), 0.2), Math.exp(0.6)) },
        { text: "At x = 0: slope = 3 × e⁰ = 3", check: () => close(slope((x) => Math.exp(3 * x), 0), 3) },
      ],
      wrong: 2,
      fix: { text: "dy/dx = 3e^(3x)", check: () => close(slope((x) => Math.exp(3 * x), 0.2), 3 * Math.exp(0.6)) },
      why: "The chain rule multiplies by the derivative of the inside, 3x, which is 3. Dropping that factor of 3 is a very common slip.",
    },
    {
      id: "solve-linear", subject: "Maths", question: "Solve 2x + 6 = 20.",
      lines: [
        { text: "2x + 6 = 20", check: () => 2 * 7 + 6 === 20 },
        { text: "Take 6 from both sides: 2x = 20 − 6 = 14", check: () => 20 - 6 === 14 },
        { text: "Multiply both sides by 2: x = 14 × 2 = 28", check: () => 2 * 28 + 6 === 20 },
        { text: "Check: 2 × 7 + 6 = 14 + 6 = 20 ✓", check: () => 2 * 7 + 6 === 20 },
      ],
      wrong: 2,
      fix: { text: "Divide both sides by 2: x = 14 ÷ 2 = 7", check: () => 2 * (14 / 2) + 6 === 20 },
      why: "2x means 2 × x, so to undo it you divide by 2, not multiply. x = 28 would give 2 × 28 + 6 = 62.",
    },
    {
      id: "circle-area", subject: "Maths", question: "Find the area of a circle with radius 3 cm.",
      lines: [
        { text: "Area = π × r²", check: () => close(Math.PI * 1 * 1, Math.PI) },
        { text: "r = 3 cm", check: () => 3 === 3 },
        { text: "r² = 3 × 2 = 6 cm²", check: () => 3 ** 2 === 6 },
        { text: "Area = π × 9 ≈ 28.3 cm²", check: () => close(Math.PI * 3 ** 2, 28.3, 2e-3) },
      ],
      wrong: 2,
      fix: { text: "r² = 3 × 3 = 9 cm²", check: () => 3 ** 2 === 9 },
      why: "Squaring means multiplying a number by itself: 3² = 3 × 3 = 9, not 3 × 2. It's easy to mix up \"squared\" with \"times two\".",
    },
    {
      id: "line-intercept", subject: "Maths", question: "Find the equation of the straight line through (1, 2) and (4, 11).",
      lines: [
        { text: "Gradient m = (y₂ − y₁) ÷ (x₂ − x₁)", check: () => (11 - 2) / (4 - 1) === 3 },
        { text: "m = (11 − 2) ÷ (4 − 1) = 9 ÷ 3 = 3", check: () => (11 - 2) / (4 - 1) === 3 },
        { text: "y = 3x + c. Put in (1, 2): 2 = 3 + c", check: () => 3 * 1 === 3 },
        { text: "c = 2 + 3 = 5", check: () => 3 * 1 + 5 === 2 },
        { text: "So y = 3x − 1. Check: 3 × 4 − 1 = 11 ✓", check: () => 3 * 4 - 1 === 11 && 3 * 1 - 1 === 2 },
      ],
      wrong: 3,
      fix: { text: "c = 2 − 3 = −1", check: () => 3 * 1 + (2 - 3) === 2 },
      why: "To get c on its own you subtract 3 from both sides, so c = 2 − 3 = −1. Adding instead of subtracting flips the sign.",
    },
    // ---------------- Physics ----------------
    {
      id: "suvat-distance", subject: "Physics", question: "A car starts from rest and speeds up at 2 m/s² for 5 s. How far does it go?",
      lines: [
        { text: "s = ut + ½at²", check: () => close(distance(3, 4), 0.5 * 3 * 4 * 4) },
        { text: "u = 0, a = 2 m/s², t = 5 s", check: () => true },
        { text: "s = 0 + ½ × 2 × 5 = 5 m", check: () => close(distance(2, 5), 5) },
        { text: "Its speed at the end: v = u + at = 0 + 2 × 5 = 10 m/s", check: () => 0 + 2 * 5 === 10 },
      ],
      wrong: 2,
      fix: { text: "s = 0 + ½ × 2 × 5² = 25 m", check: () => close(distance(2, 5), 25) },
      why: "The time is squared in ½at², so it's ½ × 2 × 25 = 25 m. Forgetting the square gives an answer 5 times too small here.",
    },
    {
      id: "kinetic-energy", subject: "Physics", question: "What is the kinetic energy of a 2 kg ball moving at 3 m/s?",
      lines: [
        { text: "KE = ½mv²", check: () => close(0.5 * 2 * 3 ** 2, 9) },
        { text: "v² = 3² = 9 m²/s²", check: () => 3 ** 2 === 9 },
        { text: "KE = 2 × 9 = 18 J", check: () => close(0.5 * 2 * 9, 18) },
        { text: "To get this speed by falling, it would drop h = KE ÷ (mg) = 9 ÷ (2 × 9.8) ≈ 0.46 m", check: () => close(9 / (2 * g), 0.46, 0.01) && close(Math.sqrt(2 * g * (9 / (2 * g))), 3) },
      ],
      wrong: 2,
      fix: { text: "KE = ½ × 2 × 9 = 9 J", check: () => close(0.5 * 2 * 9, 9) },
      why: "The formula has a ½ in front: ½ × 2 × 9 = 9 J. Leaving out the ½ doubles the answer.",
    },
    {
      id: "ohms-law", subject: "Physics", question: "A 12 V battery is connected across a 4 Ω resistor. Find the current and the power.",
      lines: [
        { text: "V = IR, so I = V ÷ R", check: () => close((12 / 4) * 4, 12) },
        { text: "I = 12 ÷ 4 = 3 A", check: () => 12 / 4 === 3 },
        { text: "P = V × I = 12 + 3 = 15 W", check: () => 12 * 3 === 15 },
        { text: "Check: P = I²R = 3² × 4 = 36 W", check: () => 3 ** 2 * 4 === 36 && 12 * 3 === 36 },
      ],
      wrong: 2,
      fix: { text: "P = V × I = 12 × 3 = 36 W", check: () => 12 * 3 === 36 },
      why: "Power is voltage TIMES current, so 12 × 3 = 36 W. Adding the numbers gives 15, which doesn't even have the right units.",
    },
    {
      id: "train-speed", subject: "Physics", question: "A train covers 90 km in 45 minutes. What is its average speed in m/s?",
      lines: [
        { text: "Distance = 90 km = 90,000 m", check: () => 90 * 1000 === 90000 },
        { text: "Time = 45 min = 45 × 100 = 4,500 s", check: () => 45 * 60 === 4500 },
        { text: "Speed = 90,000 ÷ 2,700 ≈ 33.3 m/s", check: () => close(90000 / (45 * 60), 33.3, 2e-3) },
        { text: "That's 33.3 × 3.6 = 120 km/h", check: () => close((90000 / 2700) * 3.6, 120) && close(90 / (45 / 60), 120) },
      ],
      wrong: 1,
      fix: { text: "Time = 45 min = 45 × 60 = 2,700 s", check: () => 45 * 60 === 2700 },
      why: "There are 60 seconds in a minute, not 100. Time doesn't use powers of ten, so it's an easy unit slip.",
    },
    // ---------------- Chemistry ----------------
    {
      id: "moles-water", subject: "Chemistry", question: "How many moles, and how many molecules, are in 36 g of water (H₂O)?",
      lines: [
        { text: "Molar mass of H₂O = 2 × 1 + 16 = 18 g/mol", check: () => 2 * H + O === 18 },
        { text: "Moles n = mass × molar mass = 36 × 18 = 648 mol", check: () => 36 / (2 * H + O) === 648 },
        { text: "Molecules = 2 × 6.02 × 10²³ ≈ 1.20 × 10²⁴", check: () => close((36 / 18) * NA, 1.2e24, 4e-3) },
        { text: "Each molecule has 3 atoms, so about 3.61 × 10²⁴ atoms", check: () => close(3 * (36 / 18) * NA, 3.61e24, 2e-3) },
      ],
      wrong: 1,
      fix: { text: "Moles n = mass ÷ molar mass = 36 ÷ 18 = 2 mol", check: () => 36 / (2 * H + O) === 2 },
      why: "Moles = mass ÷ molar mass. The units show it: grams ÷ (grams per mole) leaves moles.",
    },
    {
      id: "ph-strong-acid", subject: "Chemistry", question: "Find the pH of 0.01 mol/L hydrochloric acid, then after diluting it 10 times.",
      lines: [
        { text: "HCl splits fully, so [H⁺] = 0.01 = 10⁻² mol/L", check: () => close(0.01, Math.pow(10, -2)) },
        { text: "pH = −log₁₀(10⁻²) = −2", check: () => close(-Math.log10(0.01), -2) },
        { text: "Diluting 10 times gives [H⁺] = 0.001 = 10⁻³ mol/L", check: () => close(0.01 / 10, 1e-3) },
        { text: "So the pH goes up by 1, to 3", check: () => close(-Math.log10(0.001), 3) },
      ],
      wrong: 1,
      fix: { text: "pH = −log₁₀(10⁻²) = 2", check: () => close(-Math.log10(0.01), 2) },
      why: "log₁₀(10⁻²) is −2, and the minus sign in front of the log flips it to +2. Acids have pH below 7 but never negative at everyday strengths like this.",
    },
    {
      id: "gas-volume", subject: "Chemistry", question: "What volume do 2 mol of gas take up at 300 K and 100 kPa?",
      lines: [
        { text: "V = nRT ÷ P", check: () => close((1 * R * 273.15) / 101325, 0.0224, 2e-3) },
        { text: "n = 2 mol, R = 8.314 J/(mol·K), T = 300 K", check: () => true },
        { text: "P = 100 kPa = 100 Pa", check: () => 100 * 1000 === 100 },
        { text: "V = 2 × 8.314 × 300 ÷ 100,000 ≈ 0.0499 m³", check: () => close((2 * R * 300) / 100000, 0.0499, 2e-3) },
        { text: "That's about 49.9 litres", check: () => close(((2 * R * 300) / 100000) * 1000, 49.9, 2e-3) },
      ],
      wrong: 2,
      fix: { text: "P = 100 kPa = 100,000 Pa", check: () => 100 * 1000 === 100000 },
      why: "The k in kPa means 1,000, so 100 kPa = 100,000 Pa. Using 100 Pa would make the gas 1,000 times too big.",
    },
    {
      id: "burn-carbon", subject: "Chemistry", question: "What mass of carbon dioxide is made when 12 g of carbon burns? (C + O₂ → CO₂)",
      lines: [
        { text: "C + O₂ → CO₂, so 1 mol of C makes 1 mol of CO₂", check: () => 1 === 1 && C + 2 * O === 12 + 32 },
        { text: "Moles of C = 12 ÷ 12 = 1 mol", check: () => 12 / C === 1 },
        { text: "Molar mass of CO₂ = 12 + 16 = 28 g/mol", check: () => C + 2 * O === 28 },
        { text: "Mass of CO₂ = 1 × 44 = 44 g", check: () => 1 * (C + 2 * O) === 44 && 12 + 32 === 44 },
      ],
      wrong: 2,
      fix: { text: "Molar mass of CO₂ = 12 + 2 × 16 = 44 g/mol", check: () => C + 2 * O === 44 },
      why: "CO₂ has TWO oxygen atoms, so it's 12 + 2 × 16 = 44 g/mol. 28 g/mol is carbon monoxide, CO.",
    },
  ];

  if (typeof module !== "undefined" && module.exports) module.exports = { PROBLEMS };
  if (typeof window !== "undefined" && window.SuperScience) {
    window.SuperScience.gameData = window.SuperScience.gameData || {};
    window.SuperScience.gameData.mistake = PROBLEMS;
  }
})();
