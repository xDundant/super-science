/* Super Science: the rules behind the personalised home screen.
 * Pure functions only (no screen code), so tests/home.test.js can check them in Node.
 * `concepts` is a list of { id, tag, title } (SuperScience.concepts in the browser).
 * `state` is the saved progress object (see xp/engine.js).
 */
(function () {
  const Engine = typeof window !== "undefined" && window.SuperScienceXPEngine ? window.SuperScienceXPEngine : require("../xp/engine.js");
  const SUBJECTS = Engine.SUBJECTS;
  const known = (concepts, id) => concepts.some((c) => c.id === id);

  // The subjects that count as "mine": all four when Explore everything is on or nothing is chosen
  function activeSubjects(state) {
    return state.exploreEverything || !state.subjects || state.subjects.length === 0 ? SUBJECTS.slice() : state.subjects.slice();
  }

  // Where a brand-new user lands after the welcome screen:
  // the first concept of their first chosen subject, or the Taylor series if they picked none
  function firstConcept(concepts, subjects) {
    const first = SUBJECTS.find((s) => (subjects || []).includes(s));
    const hit = first && concepts.find((c) => c.tag === first);
    return hit ? hit.id : "taylor";
  }

  // "Continue": the last concept used, if it still exists (null for brand-new users)
  const continueConcept = (concepts, state) => (state.lastConceptId && known(concepts, state.lastConceptId) ? concepts.find((c) => c.id === state.lastConceptId) : null);

  // "Up next": one concept not opened yet. Prefers my chosen subjects (+2), then the same subject
  // as the last concept I used (+1); ties go to the order on the home screen. null = all explored.
  function upNext(concepts, state) {
    const mine = state.exploreEverything ? SUBJECTS : (state.subjects || []);
    const last = continueConcept(concepts, state);
    let best = null, bestScore = -1;
    for (const c of concepts) {
      if (state.seenConcepts.includes(c.id)) continue;
      const score = (mine.includes(c.tag) ? 2 : 0) + (last && last.tag === c.tag ? 1 : 0);
      if (score > bestScore) { best = c; bestScore = score; }
    }
    return best;
  }

  // "Progress": explored counts, overall and per subject
  function progress(concepts, state) {
    const seen = (c) => state.seenConcepts.includes(c.id);
    return {
      explored: concepts.filter(seen).length,
      total: concepts.length,
      bySubject: SUBJECTS.map((subject) => {
        const list = concepts.filter((c) => c.tag === subject);
        return { subject, explored: list.filter(seen).length, total: list.length };
      }),
    };
  }

  // "Streak": the last 7 days, oldest first, ending today. active = earned XP that day.
  const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  function streakStrip(state, now = new Date()) {
    const days = [];
    for (let k = 6; k >= 0; k--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - k);
      const key = Engine.dateKey(d);
      days.push({ date: key, label: DAY_NAMES[d.getDay()], active: Object.prototype.hasOwnProperty.call(state.activityByDate || {}, key), today: k === 0 });
    }
    return days;
  }

  // How many whole days ago a concept was added ("YYYY-MM-DD" in its data file), counted in local days
  const NEW_FOR_DAYS = 14;
  function daysSinceAdded(added, now = new Date()) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(added || "");
    if (!m) return Infinity; // no date: never "New"
    const then = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((today - then) / 86400000);
  }

  // A concept card's badge: "perfect" (✓, its questions scored 5/5), "new" (added in the last 14 days and not
  // opened yet) or null. concept = { id, added }
  function badge(concept, state, hasQuestions = true, now = new Date()) {
    if (hasQuestions && state.perfectConcepts.includes(concept.id)) return "perfect";
    if (!state.seenConcepts.includes(concept.id) && daysSinceAdded(concept.added, now) < NEW_FOR_DAYS) return "new";
    return null;
  }

  // How to lay out the concept grid:
  //   { mode: "all" }  one list with subject filter chips (Explore everything is on)
  //   { mode: "grouped", yours: [{ subject, concepts }], more: [{ subject, concepts }] }
  function sections(concepts, state) {
    if (state.exploreEverything || !state.subjects || state.subjects.length === 0) return { mode: "all" };
    const group = (s) => ({ subject: s, concepts: concepts.filter((c) => c.tag === s) });
    return {
      mode: "grouped",
      yours: SUBJECTS.filter((s) => state.subjects.includes(s)).map(group).filter((g) => g.concepts.length),
      more: SUBJECTS.filter((s) => !state.subjects.includes(s)).map(group).filter((g) => g.concepts.length),
    };
  }

  // Greeting (changes with the goal) and a short line about the streak (shown after a flame icon)
  function greeting(state, now = new Date()) {
    const title = state.goal === "hsc" ? "Ready to revise?" : state.goal === "curious" ? "Ready to explore?" : "Welcome to Super Science!";
    const streak = Engine.currentStreak(state, now);
    const today = state.lastActiveDate === Engine.dateKey(now);
    let line;
    if (streak === 0) line = state.xp > 0 ? "Earn some XP today to start a new streak" : "Open any concept to earn your first XP and start a streak";
    else if (today) line = `${streak}-day streak. You've earned XP today, nice work!`;
    else line = `${streak}-day streak. Earn XP today to keep it going!`;
    return { title, line };
  }

  const HOME = { SUBJECTS, activeSubjects, firstConcept, continueConcept, upNext, progress, streakStrip, NEW_FOR_DAYS, daysSinceAdded, badge, sections, greeting };
  if (typeof module !== "undefined" && module.exports) module.exports = HOME;
  if (typeof window !== "undefined" && window.SuperScience) window.SuperScience.homeLogic = HOME;
})();
