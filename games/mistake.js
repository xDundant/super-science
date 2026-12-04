/* Minigame: Spot the Mistake (#games/mistake)
 * 5 worked solutions, each with exactly ONE wrong line. Tap the wrong line.
 * Right first time: full XP. Wrong tap: the line shakes and you get one more try for less XP.
 * Problems live in games/data/mistake.js.
 */
(function () {
  /* ---------- Game rules (no screen code, so they can be tested in Node) ---------- */
  const Kit = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameKit) || require("./kit.js");
  const ROUNDS = 5;
  const TRIES = 2;

  const pickProblems = (problems, random) => Kit.shuffle(problems, random).slice(0, ROUNDS);

  // A tap on line `index`. tries = taps already used on this problem.
  // Returns { found, over, attempt } where attempt is 1 or 2 when found.
  function tap(problem, index, tries) {
    const found = index === problem.wrong;
    const attempt = tries + 1;
    return { found, attempt, over: found || attempt >= TRIES };
  }
  // XP for one problem: by the attempt it was found on (0 = not found)
  const xpForAttempt = (attempt, cfg) => (attempt === 1 ? cfg.firstTry : attempt === 2 ? cfg.secondTry : 0);

  function message(found, total) {
    if (found === total) return "Eagle eyes! Nothing gets past you";
    if (found >= total - 1) return "Sharp work! A real proof-reader";
    if (found >= total / 2) return "Good spotting! Checking each step is a superpower";
    return "Sneaky mistakes! Try redoing each line yourself";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { ROUNDS, TRIES, pickProblems, tap, xpForAttempt, message };
  }
  if (typeof window === "undefined" || !window.SuperScience || !window.SuperScience.gameKit) return;

  /* ---------- On screen ---------- */
  const SS = window.SuperScience;
  const esc = SS.escapeHTML;

  SS.registerGame({
    id: "mistake",
    icon: "search",
    title: "Spot the Mistake",
    description: "One line of each worked answer is wrong. Can you find it?",
    status: "live",
    maxScore: ROUNDS,

    render(root) {
      const box = document.createElement("div");
      box.className = "sm";
      root.appendChild(box);
      let problems = [], index = 0, attempts = [];

      function start() {
        problems = pickProblems(SS.gameData.mistake, Kit.rng(Kit.newSeed()));
        index = 0;
        attempts = [];
        showProblem();
      }

      function showProblem() {
        const p = problems[index];
        const found = attempts.filter((a) => a > 0).length;
        box.innerHTML = `
          <div class="game-progress"><span>Problem ${index + 1} of ${problems.length}</span><span aria-label="${found} found so far">${SS.icon("search")}${found}</span></div>
          <span class="tag tag-${p.subject.toLowerCase()}">${SS.subjectIcon(p.subject)}${esc(p.subject)}</span>
          <p class="game-prompt" id="sm-q">${esc(p.question)}</p>
          <p class="pr-ask">Tap the line with the mistake:</p>
          <ol class="sm-lines" aria-labelledby="sm-q">
            ${p.lines.map((l, k) => `
              <li><button type="button" class="sm-line" data-k="${k}">
                <span class="sm-num" aria-hidden="true">${k + 1}</span><span class="sm-text">${esc(l.text)}</span>
              </button></li>`).join("")}
          </ol>
          <p class="sm-feedback" aria-live="assertive"></p>
          <div class="sm-fix" hidden></div>
          <div class="btn-row"></div>`;
        let tries = 0;
        const buttons = box.querySelectorAll(".sm-line");
        const feedback = box.querySelector(".sm-feedback");

        buttons.forEach((btn) => btn.addEventListener("click", () => {
          const k = Number(btn.dataset.k);
          const r = tap(p, k, tries);
          tries++;
          if (!r.found) {
            btn.classList.remove("shake");
            void btn.offsetWidth; // restart the shake animation
            btn.classList.add("is-wrong", "shake");
            btn.disabled = true;
            if (window.SFX) SFX.playWrong();
          }
          if (!r.over) {
            feedback.textContent = "✗ That line is fine. One more try!";
            feedback.className = "sm-feedback wrong";
            return;
          }
          // Done with this problem: show the wrong line, its fix and why
          attempts.push(r.found ? r.attempt : 0);
          buttons.forEach((b) => { b.disabled = true; });
          const bad = buttons[p.wrong];
          bad.classList.remove("is-wrong");
          bad.classList.add("is-mistake");
          if (r.found) {
            feedback.textContent = r.attempt === 1 ? "✓ Spotted it first time!" : "✓ Found it on your second try!";
            feedback.className = "sm-feedback pop right";
            if (window.SFX) SFX.playCorrect();
          } else {
            feedback.textContent = `✗ The mistake was line ${p.wrong + 1}.`;
            feedback.className = "sm-feedback wrong";
          }
          const fix = box.querySelector(".sm-fix");
          fix.innerHTML = `
            <p class="sm-fix-label">Line ${p.wrong + 1} should be:</p>
            <p class="sm-fix-line">${esc(p.fix.text)}</p>
            <p class="note">${esc(p.why)}</p>`;
          fix.hidden = false;
          fix.classList.add("fade-in");
          const last = index === problems.length - 1;
          box.querySelector(".btn-row").innerHTML = `<button type="button" class="btn" data-act="next">${last ? "See results" : "Next problem →"}</button>`;
          const next = box.querySelector('[data-act="next"]');
          next.addEventListener("click", () => { index++; if (last) finish(); else showProblem(); });
          next.focus({ preventScroll: true });
        }));
        buttons[0].focus({ preventScroll: true });
      }

      function finish() {
        const cfg = window.SuperScienceXPConfig.minigames.mistake;
        const found = attempts.filter((a) => a > 0).length;
        Kit.results(box, {
          game: "mistake", title: "Spot the Mistake", score: found, total: problems.length, unit: "found",
          message: message(found, problems.length),
          details: [`First try: ${attempts.filter((a) => a === 1).length} · second try: ${attempts.filter((a) => a === 2).length}`],
          xp: attempts.reduce((sum, a) => sum + xpForAttempt(a, cfg), 0),
          onAgain: start,
        });
      }

      start();
      return () => {};
    },
  });
})();
