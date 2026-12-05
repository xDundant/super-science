/* Content for Exponential Escape (#games/maths/exponential).
 * CONVENTIONS: time t counts from 0. Exponential growth: value = start × growth^(t / every), so growth = 2
 * means "doubles every `every`" and growth = 1 + r means "grows r (e.g. 10 %) per step". Linear growth:
 * value = start + perStep × t. Every answer is COMPUTED in games/exponential.js from the formulas
 * (2^n, compound growth (1 + r)^t, doubling time = ln 2 / ln(1 + r), log₂); nothing is typed in.
 * SIMPLIFICATIONS: growth never slows down (no limits on space, food, people or money), and money is not
 * rounded to cents.
 *
 *   rounds      the order of round types (4 "which is bigger?", 4 estimates)
 *   tolerance   an estimate counts as correct within this fraction of the true answer (0.10 = 10 %)
 *   fairGap     a "which is bigger?" time is only used if the bigger one is at least this many times the other
 *   compare     two things growing: A exponentially, B linearly. times = the T values that may be asked
 *   estimate    log-scale slider questions. kind picks the formula; slider = [lowest, highest] value
 *     doublings      how many doublings take `from` to `to`:          log₂(to / from)
 *     halfDay        doubling daily and full on `fullDay`; when half?  fullDay − 1  (half of full is one doubling back)
 *     firstSquare    chessboard, 1 grain then doubling: first square with ≥ target grains: smallest n with 2^(n − 1) ≥ target
 *     doublingTime   growing r per step, steps to double:              ln 2 / ln(1 + r)
 *     growthTime     growing r per step, steps to grow `factor` times: ln(factor) / ln(1 + r)
 *     doublingsTime  doubling every `every`, time from `from` to `to`:  every × log₂(to / from)
 */
(function () {
  const EXPONENTIAL = {
    rounds: ["compare", "estimate", "compare", "estimate", "compare", "estimate", "compare", "estimate"],
    tolerance: 0.1,
    fairGap: 1.25,
    compare: [
      { id: "piles", unit: "days", times: [5, 10, 12, 18, 20, 25],
        a: { name: "Pile A", text: "starts at 1 coin and doubles every day", start: 1, growth: 2, every: 1 },
        b: { name: "Pile B", text: "starts at 1,000 coins and gains 1,000 a day", start: 1000, perStep: 1000 },
        what: "coins" },
      { id: "savings", unit: "years", times: [5, 10, 30, 40],
        a: { name: "Account A", text: "$100 earning 10% interest a year (compound)", start: 100, growth: 1.1, every: 1 },
        b: { name: "Account B", text: "$100 plus $30 added every year", start: 100, perStep: 30 },
        what: "dollars", money: true },
      { id: "bacteria", unit: "minutes", times: [120, 240, 360, 480],
        a: { name: "Dish A", text: "10 bacteria that double every 20 minutes", start: 10, growth: 2, every: 20 },
        b: { name: "Dish B", text: "10,000 bacteria plus 5,000 more every minute", start: 10000, perStep: 5000 },
        what: "bacteria" },
      { id: "rumour", unit: "hours", times: [6, 12, 24, 30],
        a: { name: "Rumour", text: "1 person knows; each hour everyone who knows tells 1 new person (doubles hourly)", start: 1, growth: 2, every: 1 },
        b: { name: "TV advert", text: "reaches 50,000 new people every hour", start: 0, perStep: 50000 },
        what: "people" },
      { id: "plants", unit: "weeks", times: [4, 8, 14, 16],
        a: { name: "Plant A", text: "1 cm tall, growing 50% taller every week", start: 1, growth: 1.5, every: 1 },
        b: { name: "Plant B", text: "20 cm tall, growing 10 cm every week", start: 20, perStep: 10 },
        what: "cm" },
    ],
    estimate: [
      { id: "billion", kind: "doublings", from: 1, to: 1e9, slider: [1, 100], unit: "doublings",
        prompt: "How many doublings turn 1 into a billion (1,000,000,000)?" },
      { id: "lily", kind: "halfDay", fullDay: 48, slider: [1, 100], unit: "day", integer: true,
        prompt: "A lily pad patch doubles in size every day and covers the whole pond on day 48. On which day was the pond half covered?" },
      { id: "paper", kind: "doublings", from: 0.1e-3, to: 384400e3, slider: [1, 100], unit: "folds",
        prompt: "Paper is 0.1 mm thick and each fold doubles the thickness. About how many folds to reach the Moon (384,400 km)?" },
      { id: "chess", kind: "firstSquare", target: 1e6, slider: [1, 64], unit: "square", integer: true,
        prompt: "A chessboard: 1 grain of rice on square 1, 2 on square 2, 4 on square 3, doubling each square. Which is the first square with over a million grains?" },
      { id: "savings7", kind: "doublingTime", rate: 0.07, slider: [1, 100], unit: "years",
        prompt: "Savings grow 7% a year (compound). About how many years until they double?" },
      { id: "colony", kind: "growthTime", rate: 0.25, factor: 1000, slider: [1, 1000], unit: "hours",
        prompt: "A yeast colony grows 25% every hour. About how many hours until it is 1,000 times bigger?" },
      { id: "virus", kind: "doublingsTime", every: 3, from: 100, to: 1e6, slider: [1, 1000], unit: "days",
        prompt: "Cases double every 3 days, starting from 100. About how many days until there are 1 million cases?" },
    ],
  };
  if (typeof module !== "undefined" && module.exports) module.exports = EXPONENTIAL;
  if (typeof window !== "undefined" && window.SuperScience) {
    window.SuperScience.gameData = window.SuperScience.gameData || {};
    window.SuperScience.gameData.exponential = EXPONENTIAL;
  }
})();
