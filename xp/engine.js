/* Super Science: XP rules, levels, ranks and streaks.
 * Pure logic only: no screen code and no saving. That keeps it easy to test
 * (tests/xp.test.js). The numbers come from xp/config.js.
 */
(function () {
  const CONFIG = typeof window !== "undefined" && window.SuperScienceXPConfig
    ? window.SuperScienceXPConfig
    : require("./config.js");

  // Save format version. 2 added minigame best scores and the daily minigame XP tracker;
  // 3 added best scores for the other four minigames;
  // 4 added the subject "signature" games (their ids include the subject, e.g. "physics/target");
  // 5 added personalisation: subjects, goal, onboardingDone, exploreEverything, lastConceptId, activityByDate;
  // 6+ each add a new physics signature game's best score (6 = Orbit Launcher, 7 = Charge Steering, 8 = Collision Predictor, 9 = Energy Coaster, 10 = Laser Refraction; 11+ maths: 11 = Unit Circle Sprint, 12 = Riemann Hunter, 13 = Slope Detective, 14 = Pattern Hunter, 15 = Exponential Escape; 16+ chemistry: 16 = Titration Timing, 17 = Mole Master, 18 = Trend Tapper, 19 = Equilibrium Balancer, 20 = Reaction Racer; 21+ biology: 21 = Breed the Pea, 22 = Enzyme Tuner, 23 = Natural Selection Challenge, 24 = Food Web Balancer, 25 = Osmosis Challenge);
  // 26 added tourDone (the first-time guided tour on Home).
  // Older saves are upgraded in normalizeState(), so nobody loses progress.
  const VERSION = 26;
  const PERSONAL_VERSION = 5; // the first version with the personalisation fields
  const TOUR_VERSION = 26;    // the first version with tourDone
  const SUBJECTS = ["Maths", "Physics", "Chemistry", "Biology"];
  const GOALS = ["hsc", "curious"];      // "HSC revision" / "Just curious"
  const ACTIVITY_DAYS = 60;              // how many days of activityByDate to keep
  const GAMES = [
    "quiz", "estimate", "predict", "match", "mistake",                               // Mixed Challenge
    "physics/target", "physics/righthand", "maths/odds", "chemistry/balance", "biology/dna", // signature games
    "physics/orbit", "physics/charges", "physics/collision", "physics/coaster", "physics/refraction",
    "maths/unitcircle", "maths/riemann", "maths/slope", "maths/pattern", "maths/exponential",
    "chemistry/titration", "chemistry/mole", "chemistry/trends", "chemistry/equilibrium", "chemistry/rates",
    "biology/breed", "biology/enzyme", "biology/selection", "biology/foodweb", "biology/osmosis",
  ];
  const emptyMinigames = () => Object.fromEntries(GAMES.map((g) => [g, { best: {} }]));

  /* ---------- Levels and ranks ---------- */

  // XP needed to go from `level` to `level + 1`.
  function xpToLevelUp(level) {
    return CONFIG.levels.firstLevelUp + CONFIG.levels.extraPerLevel * (level - 1);
  }

  // Total XP needed to reach `level` from zero.
  function totalXPForLevel(level) {
    let total = 0;
    for (let l = 1; l < level; l++) total += xpToLevelUp(l);
    return total;
  }

  function rankFor(level) {
    const index = Math.min(Math.floor(level / CONFIG.levelsPerRank), CONFIG.ranks.length - 1);
    return CONFIG.ranks[index];
  }

  // Everything the progress bar needs, from a total XP number.
  function levelInfo(xp) {
    let level = 1, floor = 0;
    while (level < CONFIG.levels.maxLevel && xp >= floor + xpToLevelUp(level)) {
      floor += xpToLevelUp(level);
      level++;
    }
    const maxed = level >= CONFIG.levels.maxLevel;
    const needed = xpToLevelUp(level);
    const into = xp - floor;
    return {
      level,
      rank: rankFor(level),
      xpIntoLevel: into,
      xpForNextLevel: needed,
      progress: maxed ? 1 : Math.min(1, into / needed),
      maxed,
    };
  }

  function aurasForLevel(level) {
    return CONFIG.auras.filter((a) => level >= a.level).map((a) => a.id);
  }

  /* ---------- Dates and streaks (uses the phone's local date) ---------- */

  function dateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  function yesterdayKey(now) {
    return dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  }

  // Bonus for day N of a streak: start, start+1, ... capped at max.
  function streakBonus(streakDays) {
    const s = CONFIG.streak;
    return Math.min(s.max, s.start + s.perDay * (streakDays - 1));
  }

  // The streak to SHOW: it's still alive if you earned XP today or yesterday.
  function currentStreak(state, now = new Date()) {
    if (state.lastActiveDate === dateKey(now) || state.lastActiveDate === yesterdayKey(now)) return state.streak;
    return 0;
  }

  /* ---------- Saved progress ---------- */

  function freshState() {
    return {
      version: VERSION,
      xp: 0,
      level: 1,
      streak: 0,
      lastActiveDate: null,
      completedQuestions: [], // question ids already answered correctly (paid once)
      seenConcepts: [],       // concept ids already opened (paid once)
      perfectConcepts: [],    // concept ids already scored 5/5 (paid once)
      unlockedAuras: ["amber"],
      chosenAura: "amber",
      minigames: emptyMinigames(),              // best score per game, e.g. quiz.best = { Physics: 6 }, estimate.best = { All: 14 }
      minigameXP: { date: null, earned: 0 },    // minigame XP earned on `date` (for the daily cap)
      // Personalisation (version 5). Nothing personal: just choices, all kept on this device.
      subjects: [],              // chosen on the welcome screen, e.g. ["Physics", "Maths"]
      goal: null,                // "hsc" or "curious"
      onboardingDone: false,     // true once the welcome screen has been answered or skipped
      exploreEverything: false,  // true = ignore the chosen subjects and show everything
      lastConceptId: null,       // the concept opened most recently (for "Continue")
      activityByDate: {},        // days XP was earned: { "2026-11-30": 35 } (XP that day; 0 = amount unknown)
      tourDone: false,           // true once the first-time guided tour was finished or skipped (version 26)
    };
  }

  // Clean up anything loaded from storage, so broken or edited data can't break the app.
  function normalizeState(raw) {
    const s = freshState();
    // Version 1–3 saves are upgraded: same fields, plus the newer minigame ones (empty).
    if (!raw || typeof raw !== "object" || !Number.isInteger(raw.version) || raw.version < 1 || raw.version > VERSION) return s;
    const ids = (list) => Array.isArray(list) ? [...new Set(list.filter((x) => typeof x === "string"))] : [];
    s.xp = Number.isFinite(raw.xp) && raw.xp > 0 ? Math.floor(raw.xp) : 0;
    s.streak = Number.isFinite(raw.streak) && raw.streak > 0 ? Math.floor(raw.streak) : 0;
    s.lastActiveDate = typeof raw.lastActiveDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.lastActiveDate) ? raw.lastActiveDate : null;
    s.completedQuestions = ids(raw.completedQuestions);
    s.seenConcepts = ids(raw.seenConcepts);
    s.perfectConcepts = ids(raw.perfectConcepts);
    // Level and unlocks always follow from XP, never trusted from storage.
    s.level = levelInfo(s.xp).level;
    s.unlockedAuras = aurasForLevel(s.level);
    s.chosenAura = s.unlockedAuras.includes(raw.chosenAura) ? raw.chosenAura : "amber";
    // Minigames (version 2+): only keep sensible numbers
    for (const game of GAMES) {
      const best = raw.minigames && raw.minigames[game] && raw.minigames[game].best;
      if (!best || typeof best !== "object") continue;
      for (const [key, score] of Object.entries(best)) {
        if (typeof key === "string" && Number.isInteger(score) && score >= 0 && score <= 1000) s.minigames[game].best[key] = score;
      }
    }
    const mx = raw.minigameXP;
    if (mx && typeof mx.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(mx.date) && Number.isFinite(mx.earned) && mx.earned >= 0) {
      s.minigameXP = { date: mx.date, earned: Math.min(Math.floor(mx.earned), CONFIG.minigames.dailyCap) };
    }

    // Personalisation (version 5 and later)
    if (raw.version >= PERSONAL_VERSION) {
      s.subjects = sortSubjects(Array.isArray(raw.subjects) ? raw.subjects : []);
      s.goal = GOALS.includes(raw.goal) ? raw.goal : null;
      s.onboardingDone = raw.onboardingDone === true;
      s.exploreEverything = raw.exploreEverything === true;
      s.lastConceptId = typeof raw.lastConceptId === "string" && raw.lastConceptId.length < 100 ? raw.lastConceptId : null;
      if (raw.activityByDate && typeof raw.activityByDate === "object") {
        for (const [d, xp] of Object.entries(raw.activityByDate)) {
          if (DATE.test(d) && Number.isFinite(xp) && xp >= 0) s.activityByDate[d] = Math.floor(xp);
        }
      }
    } else {
      // An older save. Anyone who already has progress skips the welcome screen, with every subject
      // and "Just curious" (exactly like pressing Skip); they can change it in their Profile.
      const hasProgress = s.xp > 0 || s.seenConcepts.length > 0 || s.completedQuestions.length > 0 ||
        GAMES.some((g) => Object.keys(s.minigames[g].best).length > 0);
      if (hasProgress) Object.assign(s, skippedChoices());
      // Fill in the streak days we know about (the amount of XP on those days is unknown, so 0)
      if (s.lastActiveDate && s.streak > 0) {
        const [y, m, d] = s.lastActiveDate.split("-").map(Number);
        for (let k = 0; k < Math.min(s.streak, ACTIVITY_DAYS); k++) s.activityByDate[dateKey(new Date(y, m - 1, d - k))] = 0;
      }
    }
    s.activityByDate = pruneActivity(s.activityByDate);
    // The guided tour (version 26). Older saves: anyone who already got past the welcome screen counts as
    // having seen it, so existing players don't get the tour out of the blue.
    s.tourDone = raw.version >= TOUR_VERSION ? raw.tourDone === true : s.onboardingDone;
    return s;
  }

  /* ---------- Personalisation ---------- */
  const DATE = /^\d{4}-\d{2}-\d{2}$/;
  // Keep known subjects only, once each, in the usual order
  const sortSubjects = (list) => SUBJECTS.filter((x) => list.includes(x));
  const skippedChoices = () => ({ subjects: SUBJECTS.slice(), goal: "curious", onboardingDone: true, exploreEverything: true });
  // Keep the most recent ACTIVITY_DAYS days only (so the save stays small)
  function pruneActivity(byDate) {
    const keep = Object.keys(byDate).sort().slice(-ACTIVITY_DAYS);
    return Object.fromEntries(keep.map((d) => [d, byDate[d]]));
  }

  // Show the welcome screen? Only to brand-new users: never answered it AND no progress at all.
  function needsOnboarding(state) {
    return !state.onboardingDone && !(state.xp > 0) && state.seenConcepts.length === 0 && state.completedQuestions.length === 0;
  }

  // The welcome screen was answered ({ subjects, goal }) or skipped ({ skipped: true }).
  // Skip = all four subjects + "Just curious" + Explore everything on.
  function completeOnboarding(state, { subjects = [], goal = null, skipped = false } = {}) {
    const s = JSON.parse(JSON.stringify(state));
    if (skipped) return Object.assign(s, skippedChoices());
    const chosen = sortSubjects(subjects);
    return Object.assign(s, {
      subjects: chosen,
      goal: GOALS.includes(goal) ? goal : "curious",
      onboardingDone: true,
      exploreEverything: chosen.length === 0, // nothing picked: show everything
    });
  }

  // Change any of { subjects, goal, exploreEverything } later (Profile screen)
  function setPreferences(state, prefs) {
    const s = JSON.parse(JSON.stringify(state));
    if (Array.isArray(prefs.subjects)) s.subjects = sortSubjects(prefs.subjects);
    if (GOALS.includes(prefs.goal)) s.goal = prefs.goal;
    if (typeof prefs.exploreEverything === "boolean") s.exploreEverything = prefs.exploreEverything;
    s.onboardingDone = true;
    return s;
  }

  // The first-time tour was finished or skipped: don't show it again automatically
  function finishTour(state) {
    return Object.assign(JSON.parse(JSON.stringify(state)), { tourDone: true });
  }

  // Remember the concept just opened (for "Continue" and "Up next")
  function visitConcept(state, conceptId) {
    return Object.assign(JSON.parse(JSON.stringify(state)), { lastConceptId: conceptId });
  }

  /* ---------- Earning XP ---------- */

  // THE one place XP is given out. Events:
  //   { type: "openConcept",   conceptId }
  //   { type: "correctAnswer", questionId }
  //   { type: "perfectScore",  conceptId }
  // Returns the new state plus what happened. Never changes the state you pass in.
  function award(state, event, now = new Date()) {
    const s = JSON.parse(JSON.stringify(state));
    const gains = [];

    // Pays `amount` only if `id` isn't already in `list` (anti-farming).
    function once(list, id, amount, reason) {
      if (!id || list.includes(id)) return;
      list.push(id);
      gains.push({ amount, reason });
    }

    if (event.type === "openConcept") once(s.seenConcepts, event.conceptId, CONFIG.firstOpenConcept, "New concept");
    else if (event.type === "correctAnswer") once(s.completedQuestions, event.questionId, CONFIG.firstCorrectQuestion, "Correct");
    else if (event.type === "perfectScore") once(s.perfectConcepts, event.conceptId, CONFIG.perfectScore, "Perfect score");

    addStreakBonus(s, gains, now);
    return finish(state, s, gains, now);
  }

  // Streak bonus: only on the first XP actually earned each new day.
  function addStreakBonus(s, gains, now) {
    const today = dateKey(now);
    if (gains.length && s.lastActiveDate !== today) {
      s.streak = s.lastActiveDate === yesterdayKey(now) ? s.streak + 1 : 1;
      s.lastActiveDate = today;
      gains.push({ amount: streakBonus(s.streak), reason: `Day ${s.streak} streak`, streak: true });
    }
  }

  // Add up the gains, work out level-ups and newly unlocked auras.
  function finish(state, s, gains, now) {
    const total = gains.reduce((sum, g) => sum + g.amount, 0);
    if (total > 0) {
      // Remember which days XP was earned (for the 7-day streak strip on the home screen)
      const today = dateKey(now);
      s.activityByDate = pruneActivity(Object.assign({}, s.activityByDate, { [today]: ((s.activityByDate || {})[today] || 0) + total }));
    }
    const before = levelInfo(state.xp);
    s.xp += total;
    const after = levelInfo(s.xp);
    s.level = after.level;
    const newAuras = aurasForLevel(after.level).filter((id) => !s.unlockedAuras.includes(id));
    s.unlockedAuras = s.unlockedAuras.concat(newAuras);

    return {
      state: s,
      gains,
      total,
      leveledUp: after.level > before.level,
      oldLevel: before.level,
      newLevel: after.level,
      newRank: after.rank !== before.rank ? after.rank : null,
      newAuras: newAuras.map((id) => CONFIG.auras.find((a) => a.id === id)),
    };
  }

  // Minigame XP left today (the cap resets at midnight, local time)
  function minigameXPLeft(state, now = new Date()) {
    const used = state.minigameXP && state.minigameXP.date === dateKey(now) ? state.minigameXP.earned : 0;
    return Math.max(0, CONFIG.minigames.dailyCap - used);
  }

  // XP a 3-Second Quiz is worth before the cap (other games work out their own `xp`)
  const quizXP = (score, total) => score * CONFIG.minigames.quiz.perCorrect + (score === total && total > 0 ? CONFIG.minigames.quiz.perfectBonus : 0);

  // A finished minigame: { game, subject, score, total, xp }.
  //   subject: e.g. "Physics" for the quiz, "All" for games without subjects
  //   xp:      what the game says it's worth (from its numbers in config.js); the quiz may leave it out
  // Saves the best score and pays the XP, but never more than what's left of today's minigame cap.
  function recordMinigame(state, { game, subject = "All", score, total, xp }, now = new Date()) {
    const s = JSON.parse(JSON.stringify(state));
    const today = dateKey(now);
    if (!s.minigames) s.minigames = emptyMinigames();
    if (!s.minigames[game]) s.minigames[game] = { best: {} };
    const previousBest = s.minigames[game].best[subject];
    const newBest = previousBest === undefined || score > previousBest;
    if (newBest) s.minigames[game].best[subject] = score;

    const earned = Number.isFinite(xp) ? Math.max(0, Math.floor(xp)) : quizXP(score, total);
    const left = minigameXPLeft(s, now);
    const paid = Math.min(earned, left);
    if (!s.minigameXP || s.minigameXP.date !== today) s.minigameXP = { date: today, earned: 0 };
    s.minigameXP.earned += paid;

    const gains = paid > 0 ? [{ amount: paid, reason: "Minigame" }] : [];
    addStreakBonus(s, gains, now);
    const result = finish(state, s, gains, now);
    return Object.assign(result, {
      earned, paid, capped: paid < earned, capLeft: minigameXPLeft(s, now), newBest, previousBest: previousBest === undefined ? null : previousBest,
    });
  }

  function chooseAura(state, auraId) {
    if (!state.unlockedAuras.includes(auraId)) return state;
    return Object.assign({}, state, { chosenAura: auraId });
  }

  const ENGINE = {
    CONFIG, VERSION, GAMES, SUBJECTS, GOALS, needsOnboarding, completeOnboarding, setPreferences, visitConcept, finishTour, xpToLevelUp, totalXPForLevel, rankFor, levelInfo, aurasForLevel,
    dateKey, streakBonus, currentStreak, freshState, normalizeState, award, chooseAura, recordMinigame, minigameXPLeft,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = ENGINE;
  if (typeof window !== "undefined") window.SuperScienceXPEngine = ENGINE;
})();
