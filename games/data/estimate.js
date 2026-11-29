/* Estimate It: questions.
 * Every answer is CALCULATED by `answer()` from the constants below (never typed by hand),
 * and tests/estimate.test.js recalculates each one independently.
 *
 * Each question:
 *   id, subject, prompt, unit
 *   min, max   the slider's range (the answer must be inside it)
 *   log        true = log-scale slider (for ranges spanning several powers of ten)
 *   answer()   the true value
 *   how        one line shown after the reveal, explaining the sum
 */
(function () {
  const C = {
    g: 9.8,                   // m/s², gravity at Earth's surface (as used across Super Science)
    c: 2.998e8,               // m/s, speed of light
    AU: 1.496e11,             // m, average Sun–Earth distance
    NA: 6.022e23,             // Avogadro's number, particles per mole
    R: 8.314,                 // J/(mol·K), gas constant
    P_ATM: 101325,            // Pa, normal air pressure
    T0: 273.15,               // K, 0 °C
    M_H: 1.008, M_O: 15.999,  // g/mol, molar masses of hydrogen and oxygen
    BP_HUMAN: 6.4e9,          // base pairs of DNA in one human body cell (two copies of the genome)
    BP_LENGTH: 0.34e-9,       // m, length of one base pair along the DNA helix
  };
  const fact = (n) => (n <= 1 ? 1 : n * fact(n - 1));

  const QUESTIONS = [
    // ---- Maths ----
    { id: "two-pow-30", subject: "Maths", prompt: "What is 2³⁰ (2 doubled 30 times)?", unit: "",
      min: 1e3, max: 1e12, log: true, answer: () => Math.pow(2, 30), how: "2¹⁰ = 1,024 ≈ a thousand, so 2³⁰ ≈ a thousand³ = about a billion." },
    { id: "ten-factorial", subject: "Maths", prompt: "What is 10! (10 × 9 × 8 × … × 1)?", unit: "",
      min: 1e2, max: 1e10, log: true, answer: () => fact(10), how: "10 × 9 × 8 × 7 × 6 × 5 × 4 × 3 × 2 × 1 = 3,628,800." },
    { id: "year-seconds", subject: "Maths", prompt: "How many seconds are there in a 365-day year?", unit: "seconds",
      min: 1e3, max: 1e10, log: true, answer: () => 365 * 24 * 60 * 60, how: "365 × 24 × 60 × 60 = 31,536,000, roughly π × 10⁷." },
    { id: "handshakes", subject: "Maths", prompt: "30 people each shake hands with everyone else once. How many handshakes?", unit: "handshakes",
      min: 1, max: 1e5, log: true, answer: () => (30 * 29) / 2, how: "Each of 30 people shakes 29 hands, but that counts every handshake twice: 30 × 29 ÷ 2 = 435." },
    { id: "e-pow-10", subject: "Maths", prompt: "What is e¹⁰ (e ≈ 2.718)?", unit: "",
      min: 1, max: 1e8, log: true, answer: () => Math.exp(10), how: "e¹⁰ ≈ 22,026. Since e³ ≈ 20, e¹⁰ is roughly 20 × 20 × 20 × 2.7." },
    // ---- Physics ----
    { id: "fall-time-20m", subject: "Physics", prompt: "How long does a ball take to fall 20 m from rest? (ignore air)", unit: "seconds",
      min: 0.1, max: 100, log: true, answer: () => Math.sqrt((2 * 20) / C.g), how: "t = √(2h ÷ g) = √(2 × 20 ÷ 9.8) ≈ 2.0 s." },
    { id: "fall-speed-20m", subject: "Physics", prompt: "How fast is a ball going after falling 20 m from rest? (ignore air)", unit: "m/s",
      min: 0.1, max: 1000, log: true, answer: () => Math.sqrt(2 * C.g * 20), how: "v = √(2gh) = √(2 × 9.8 × 20) ≈ 19.8 m/s (about 71 km/h)." },
    { id: "pendulum-1m", subject: "Physics", prompt: "How long does one full swing (there and back) of a 1 m pendulum take?", unit: "seconds",
      min: 0.1, max: 100, log: true, answer: () => 2 * Math.PI * Math.sqrt(1 / C.g), how: "T = 2π√(L ÷ g) = 2π√(1 ÷ 9.8) ≈ 2.0 s (for small swings)." },
    { id: "sunlight-time", subject: "Physics", prompt: "How long does light from the Sun take to reach Earth?", unit: "minutes",
      min: 0.01, max: 1000, log: true, answer: () => C.AU / C.c / 60, how: "Distance ÷ speed = 1.496 × 10¹¹ m ÷ 3.00 × 10⁸ m/s ≈ 499 s ≈ 8.3 minutes." },
    // ---- Chemistry ----
    { id: "water-molecules", subject: "Chemistry", prompt: "How many molecules are in 18 g of water?", unit: "molecules",
      min: 1e10, max: 1e30, log: true, answer: () => (18 / (2 * C.M_H + C.M_O)) * C.NA, how: "18 g is about 1 mole of water (H₂O = 18.0 g/mol), and 1 mole is 6.02 × 10²³ molecules." },
    { id: "ph-hcl", subject: "Chemistry", prompt: "What is the pH of 0.001 mol/L hydrochloric acid? (it fully splits into ions)", unit: "pH",
      min: 0, max: 14, log: false, answer: () => -Math.log10(0.001), how: "[H⁺] = 0.001 = 10⁻³ mol/L, so pH = −log₁₀(10⁻³) = 3." },
    { id: "molar-volume", subject: "Chemistry", prompt: "What volume does 1 mole of gas take up at 0 °C and normal air pressure?", unit: "litres",
      min: 0.1, max: 1e4, log: true, answer: () => ((1 * C.R * C.T0) / C.P_ATM) * 1000, how: "V = nRT ÷ P = 1 × 8.314 × 273.15 ÷ 101,325 m³ ≈ 0.0224 m³ = 22.4 litres." },
    // ---- Biology ----
    { id: "heartbeats-day", subject: "Biology", prompt: "A heart beats 70 times a minute. How many beats is that in one day?", unit: "beats",
      min: 1e2, max: 1e9, log: true, answer: () => 70 * 60 * 24, how: "70 × 60 minutes × 24 hours = 100,800 beats." },
    { id: "bacteria-8h", subject: "Biology", prompt: "One bacterium splits in two every 20 minutes. How many are there after 8 hours?", unit: "bacteria",
      min: 1, max: 1e12, log: true, answer: () => Math.pow(2, (8 * 60) / 20), how: "8 hours = 24 doublings, so 2²⁴ ≈ 16.8 million (if nothing runs out)." },
    { id: "dna-length", subject: "Biology", prompt: "Stretched out, how long is the DNA in one human cell? (about 6.4 billion base pairs, 0.34 nm each)", unit: "metres",
      min: 0.001, max: 1000, log: true, answer: () => C.BP_HUMAN * C.BP_LENGTH, how: "6.4 × 10⁹ × 0.34 × 10⁻⁹ m ≈ 2.2 m, packed into a nucleus about 6 millionths of a metre across." },
  ];

  if (typeof module !== "undefined" && module.exports) module.exports = { CONSTANTS: C, QUESTIONS };
  if (typeof window !== "undefined" && window.SuperScience) {
    window.SuperScience.gameData = window.SuperScience.gameData || {};
    window.SuperScience.gameData.estimate = QUESTIONS;
  }
})();
