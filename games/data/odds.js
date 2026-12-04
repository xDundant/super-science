/* Content for Beat the Odds (#games/maths/odds).
 * Each matchup has two events, a and b. For each event:
 *   text      what happens
 *   p()       the EXACT probability, calculated from a formula (never typed in)
 *   formula   the formula as shown to the player
 *   trial(r)  ONE random trial (r() gives random numbers 0…1): true if the event happened.
 *             The game runs 1,000 of these for the animation.
 * tests/odds.test.js checks every p() against a brute-force count or a seeded simulation,
 * and that no matchup is a tie.
 */
(function () {
  /* ---------- Small maths helpers ---------- */
  const choose = (n, k) => { let c = 1; for (let i = 1; i <= k; i++) c = (c * (n - k + i)) / i; return c; };
  const binom = (n, k, p) => choose(n, k) * Math.pow(p, k) * Math.pow(1 - p, n - k); // exactly k successes in n tries
  const atLeastOne = (n, p) => 1 - Math.pow(1 - p, n);                                  // 1 − P(none)
  function sharedBirthday(people) {                                                     // 1 − (365/365)(364/365)…
    let none = 1;
    for (let k = 0; k < people; k++) none *= (365 - k) / 365;
    return 1 - none;
  }
  // Ways that n dice (1–6) add up to `total`
  function diceWays(n, total) {
    let ways = [1];
    for (let d = 0; d < n; d++) {
      const next = new Array(ways.length + 6).fill(0);
      ways.forEach((w, s) => { for (let f = 1; f <= 6; f++) next[s + f] += w; });
      ways = next;
    }
    return ways[total] || 0;
  }

  /* ---------- Random trial helpers ---------- */
  const die = (r) => 1 + Math.floor(r() * 6);
  const coin = (r) => r() < 0.5; // true = heads
  const count = (n, fn) => { let c = 0; for (let i = 0; i < n; i++) if (fn()) c++; return c; };
  // Deal k different cards from a 52-card deck. Card i: rank = i % 13 (0 = ace, 10–12 = J Q K), suit = ⌊i / 13⌋ (0 = hearts, 1 = diamonds)
  function deal(r, k) {
    const deck = Array.from({ length: 52 }, (_, i) => i);
    for (let i = 0; i < k; i++) { const j = i + Math.floor(r() * (52 - i)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    return deck.slice(0, k);
  }
  const rank = (c) => c % 13, suit = (c) => Math.floor(c / 13);
  function birthdays(r, people) {
    const seen = new Set();
    for (let i = 0; i < people; i++) { const d = Math.floor(r() * 365); if (seen.has(d)) return true; seen.add(d); }
    return false;
  }

  const MATCHUPS = [
    {
      id: "de-mere", title: "The gambler's puzzle",
      a: { icon: "dice-5", text: "At least one 6 in 4 rolls of a die", formula: "1 − (5/6)⁴", p: () => atLeastOne(4, 1 / 6), trial: (r) => count(4, () => die(r) === 6) > 0 },
      b: { icon: "dice-5 dice-5", text: "At least one double six in 24 rolls of two dice", formula: "1 − (35/36)²⁴", p: () => atLeastOne(24, 1 / 36), trial: (r) => count(24, () => die(r) === 6 && die(r) === 6) > 0 },
      why: "The Chevalier de Méré lost money on the second bet in the 1650s. It feels like 24 × 1/36 = 4 × 1/6, but chances don't add like that.",
    },
    {
      id: "birthday-23", title: "Birthday surprise",
      a: { icon: "cake", text: "Two people share a birthday in a group of 23", formula: "1 − (365 × 364 × … × 343) / 365²³", p: () => sharedBirthday(23), trial: (r) => birthdays(r, 23) },
      b: { icon: "coins", text: "A fair coin lands heads", formula: "1/2", p: () => 0.5, trial: (r) => coin(r) },
      why: "23 people make 253 different pairs, and every pair is a chance for a match. (We ignore leap years and assume all days are equally likely.)",
    },
    {
      id: "heads-vs-five", title: "Coins vs a die",
      a: { icon: "coins", text: "At least one head in 3 coin flips", formula: "1 − (1/2)³ = 7/8", p: () => atLeastOne(3, 0.5), trial: (r) => count(3, () => coin(r)) > 0 },
      b: { icon: "dice-5", text: "Rolling 5 or more on one die", formula: "2/6", p: () => 2 / 6, trial: (r) => die(r) >= 5 },
      why: "Only one result out of 8 (tails, tails, tails) has no heads at all. Only 5 and 6 out of six faces work for the die.",
    },
    {
      id: "aces-hearts", title: "Two cards",
      a: { icon: "spade", text: "Drawing 2 aces (2 cards from a shuffled deck)", formula: "C(4,2) / C(52,2) = 6/1326", p: () => choose(4, 2) / choose(52, 2), trial: (r) => deal(r, 2).every((c) => rank(c) === 0) },
      b: { icon: "heart", text: "Drawing 2 hearts (2 cards from a shuffled deck)", formula: "C(13,2) / C(52,2) = 78/1326", p: () => choose(13, 2) / choose(52, 2), trial: (r) => deal(r, 2).every((c) => suit(c) === 0) },
      why: "There are 13 hearts but only 4 aces, so there are far more ways to pick two hearts (78) than two aces (6).",
    },
    {
      id: "seven-eight", title: "Two dice totals",
      a: { icon: "dice-5 dice-5", text: "Two dice add up to 7", formula: "6/36", p: () => diceWays(2, 7) / 36, trial: (r) => die(r) + die(r) === 7 },
      b: { icon: "dice-5 dice-5", text: "Two dice add up to 8", formula: "5/36", p: () => diceWays(2, 8) / 36, trial: (r) => die(r) + die(r) === 8 },
      why: "7 can be made 6 ways (1+6, 2+5, … 6+1). 8 can only be made 5 ways, because 1 can't pair with a 7.",
    },
    {
      id: "half-heads", title: "Exactly half heads",
      a: { icon: "coins", text: "Exactly 2 heads in 4 flips", formula: "C(4,2) / 2⁴ = 6/16", p: () => binom(4, 2, 0.5), trial: (r) => count(4, () => coin(r)) === 2 },
      b: { icon: "coins", text: "Exactly 5 heads in 10 flips", formula: "C(10,5) / 2¹⁰ = 252/1024", p: () => binom(10, 5, 0.5), trial: (r) => count(10, () => coin(r)) === 5 },
      why: "With more flips, the count gets close to half, but hitting EXACTLY half gets harder because there are more possible totals.",
    },
    {
      id: "newton-pepys", title: "Isaac Newton's dice question",
      a: { icon: "dice-5", text: "At least one 6 in 6 rolls", formula: "1 − (5/6)⁶", p: () => atLeastOne(6, 1 / 6), trial: (r) => count(6, () => die(r) === 6) >= 1 },
      b: { icon: "dice-5", text: "At least two 6s in 12 rolls", formula: "1 − (5/6)¹² − 12 × (1/6) × (5/6)¹¹", p: () => 1 - binom(12, 0, 1 / 6) - binom(12, 1, 1 / 6), trial: (r) => count(12, () => die(r) === 6) >= 2 },
      why: "Samuel Pepys asked Isaac Newton this in 1693. Needing two 6s is a stricter target, even with twice the rolls.",
    },
    {
      id: "double-face", title: "Dice vs deck",
      a: { icon: "dice-5 dice-5", text: "Rolling a double with two dice", formula: "6/36", p: () => 6 / 36, trial: (r) => die(r) === die(r) },
      b: { icon: "spade", text: "Drawing a jack, queen or king from a deck", formula: "12/52", p: () => 12 / 52, trial: (r) => rank(deal(r, 1)[0]) >= 10 },
      why: "Doubles are 6 of the 36 combinations (1 in 6). Picture cards are 12 of 52 (about 1 in 4.3).",
    },
    {
      id: "red-red", title: "Nearly the same?",
      a: { icon: "diamond heart", text: "Drawing 2 red cards in a row (no putting back)", formula: "(26/52) × (25/51)", p: () => (26 / 52) * (25 / 51), trial: (r) => deal(r, 2).every((c) => suit(c) <= 1) },
      b: { icon: "coins", text: "Flipping 2 heads in a row", formula: "(1/2) × (1/2)", p: () => 0.25, trial: (r) => coin(r) && coin(r) },
      why: "After one red card is gone, only 25 of the 51 cards left are red: a tiny bit less than half.",
    },
    {
      id: "your-birthday", title: "Your birthday",
      a: { icon: "cake", text: "Someone among 23 other people has YOUR birthday", formula: "1 − (364/365)²³", p: () => atLeastOne(23, 1 / 365), trial: (r) => count(23, () => Math.floor(r() * 365) === 0) > 0 },
      b: { icon: "spade", text: "Drawing an ace from a shuffled deck", formula: "4/52", p: () => 4 / 52, trial: (r) => rank(deal(r, 1)[0]) === 0 },
      why: "Matching ONE particular day is much harder than any two people matching each other (the birthday surprise).",
    },
    {
      id: "galileo", title: "Galileo's three dice",
      a: { icon: "dice-5 dice-5 dice-5", text: "Three dice add up to 10", formula: "27/216", p: () => diceWays(3, 10) / 216, trial: (r) => die(r) + die(r) + die(r) === 10 },
      b: { icon: "dice-5 dice-5 dice-5", text: "Three dice add up to 9", formula: "25/216", p: () => diceWays(3, 9) / 216, trial: (r) => die(r) + die(r) + die(r) === 9 },
      why: "Both totals can be split into 6 sets of numbers, but counting the orders gives 27 ways for 10 and 25 for 9. Galileo worked this out around 1620.",
    },
    {
      id: "ace-in-hand", title: "Poker hand vs dice",
      a: { icon: "spade", text: "A 5-card hand has at least one ace", formula: "1 − C(48,5) / C(52,5)", p: () => 1 - choose(48, 5) / choose(52, 5), trial: (r) => deal(r, 5).some((c) => rank(c) === 0) },
      b: { icon: "dice-5", text: "At least one 6 in 2 rolls of a die", formula: "1 − (5/6)² = 11/36", p: () => atLeastOne(2, 1 / 6), trial: (r) => count(2, () => die(r) === 6) > 0 },
      why: "5 cards give 5 chances at a 1-in-13 card; 2 rolls give 2 chances at a 1-in-6 face. 5 weak chances beat 2 better ones here.",
    },
  ];

  const ODDS = { rounds: 8, trials: 1000, MATCHUPS, helpers: { choose, binom, atLeastOne, sharedBirthday, diceWays } };
  if (typeof module !== "undefined" && module.exports) module.exports = ODDS;
  if (typeof window !== "undefined" && window.SuperScience) {
    window.SuperScience.gameData = window.SuperScience.gameData || {};
    window.SuperScience.gameData.odds = ODDS;
  }
})();
