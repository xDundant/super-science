/* Predict & Reveal: puzzles.
 * Each puzzle:
 *   id, subject, title, scenario   what the player reads
 *   options    exactly 3 answers to pick from
 *   correct    index (0, 1 or 2) of the right answer
 *   explanation  2 sentences shown after the reveal
 *   reveal     which animation plays, and its numbers:
 *     { type: "scale", base, volume, weight }   a weight lowered into water on a scale (grams, cm³)
 *     { type: "fall", height, g, slow, objects: [{ label, icon, vx }] }   objects falling side by side
 *     { type: "monty", rounds }                 a quick simulation of many Monty Hall games
 *     { type: "dice" }                          the 6 × 6 grid of two-dice outcomes
 *     { type: "bars", unit, items: [{ label, value }] }   bars that grow to their values
 * The numbers in the explanations are checked against the physics in tests/predict.test.js.
 */
(function () {
  const PUZZLES = [
    {
      id: "scale-dip", subject: "Physics", title: "The dipping scale",
      scenario: "A cup of water on a kitchen scale reads 500 g. You hold a 300 g metal weight on a string and lower it into the water without touching the bottom. The weight takes up 100 cm³. What does the scale read now?",
      options: ["Still 500 g: the string holds the weight", "600 g", "800 g"],
      correct: 1,
      explanation: "The water pushes up on the weight with a force equal to the weight of the water it pushes aside: 100 cm³ of water is 100 g. The weight pushes back down on the water just as hard, so the scale reads 500 + 100 = 600 g, and the string now only holds 200 g.",
      reveal: { type: "scale", base: 500, volume: 100, weight: 300 },
    },
    {
      id: "drop-vs-shoot", subject: "Physics", title: "Dropped or fired?",
      scenario: "From 5 m up, one ball is dropped and another is fired sideways at 4 m/s at the same moment. Ignoring air, which lands first?",
      options: ["The dropped ball", "The fired ball", "They land at the same time"],
      correct: 2,
      explanation: "Gravity pulls both balls down at the same 9.8 m/s², and moving sideways doesn't change how fast you fall. Both hit the ground after about 1.0 s; the fired ball just lands about 4 m further away.",
      reveal: { type: "fall", height: 5, g: 9.8, slow: 2.5, objects: [{ label: "Dropped", icon: "ball", vx: 0 }, { label: "Fired", icon: "ball", vx: 4 }] },
    },
    {
      id: "monty-hall", subject: "Maths", title: "Three doors",
      scenario: "A prize is behind one of 3 doors. You pick a door. The host, who knows where the prize is, opens one of the other doors to show it's empty, then lets you switch. What should you do?",
      options: ["Stay: your first pick is better", "Switch: it wins more often", "It doesn't matter: it's 50/50"],
      correct: 1,
      explanation: "Your first pick is right only 1 time in 3, so 2 times in 3 the prize is behind another door, and the host has just shown you which one. Switching wins about 2/3 of the time, as 1,000 simulated games show.",
      reveal: { type: "monty", rounds: 1000 },
    },
    {
      id: "two-sixes", subject: "Maths", title: "Two dice",
      scenario: "You roll two dice. A friend peeks and tells you: \"at least one of them is a 6\". What is the chance that both are 6?",
      options: ["1/6", "1/11", "1/36"],
      correct: 1,
      explanation: "Of the 36 equally likely rolls, 11 have at least one 6 (6 on the first die, 6 on the second, with the double 6 counted only once). Only 1 of those 11 is a double 6, so the chance is 1/11.",
      reveal: { type: "dice" },
    },
    {
      id: "iss-float", subject: "Physics", title: "Floating astronauts",
      scenario: "Astronauts on the International Space Station, about 400 km up, float around inside it. Why?",
      options: ["There's no gravity in space", "They're in free fall around Earth", "Earth's gravity can't reach that high"],
      correct: 1,
      explanation: "At 400 km up, gravity is still about 8.7 m/s², almost 90% of the 9.8 m/s² at the surface. The astronauts float because they and the station are falling together, moving sideways so fast (about 7.7 km/s) that they keep falling around Earth instead of into it.",
      reveal: { type: "bars", unit: "m/s²", items: [{ label: "Gravity at the surface", value: 9.8 }, { label: "Gravity on the ISS (400 km up)", value: 8.7 }] },
    },
    {
      id: "hammer-feather", subject: "Physics", title: "Hammer and feather",
      scenario: "In a huge chamber with all the air pumped out, you drop a hammer and a feather from the same height at the same moment. What happens?",
      options: ["The hammer lands well before the feather", "The hammer lands just before the feather", "They land at the same time"],
      correct: 2,
      explanation: "With no air there's no air resistance, and gravity gives every object the same acceleration whatever its mass. Astronaut David Scott tried this on the Moon in 1971, and the hammer and feather landed together.",
      reveal: { type: "fall", height: 1.5, g: 9.8, slow: 4, objects: [{ label: "Hammer", icon: "hammer", vx: 0 }, { label: "Feather", icon: "feather", vx: 0 }] },
    },
  ];

  if (typeof module !== "undefined" && module.exports) module.exports = { PUZZLES };
  if (typeof window !== "undefined" && window.SuperScience) {
    window.SuperScience.gameData = window.SuperScience.gameData || {};
    window.SuperScience.gameData.predict = PUZZLES;
  }
})();
