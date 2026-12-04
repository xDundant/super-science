/* Minigame: Match the Graph (#games/match)
 * 5 rounds. A dashed target curve is hidden behind sliders: move them until your curve
 * lies on top of it. The live "match %" meter shows how close you are; 97% solves the round.
 * Solve within QUICK_SECONDS for a speed-star bonus. Rounds live in games/data/match.js.
 */
(function () {
  /* ---------- Game rules (no screen code, so they can be tested in Node) ---------- */
  const Kit = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameKit) || require("./kit.js");
  const SOLVED_AT = 97;      // match % needed to solve a round
  const QUICK_SECONDS = 25;  // solve faster than this for a speed star
  const SAMPLES = 200;       // points compared across the visible range

  // Match %: 100 minus the average gap between the two curves, measured over the visible x range,
  // as a percentage of half the graph's height. Same curves = 100%; the order doesn't matter.
  function matchPercent(round, a, b) {
    const [x0, x1] = round.x, half = (round.y[1] - round.y[0]) / 2;
    let gap = 0;
    for (let i = 0; i < SAMPLES; i++) {
      const x = x0 + ((i + 0.5) / SAMPLES) * (x1 - x0);
      gap += Math.abs(round.f(x, a) - round.f(x, b));
    }
    return Math.max(0, 100 * (1 - gap / SAMPLES / half));
  }

  // Values a slider can actually take (so a target is always reachable exactly)
  const stepsOf = (q) => Math.round((q.max - q.min) / q.step);
  const valueAt = (q, i) => Number((q.min + i * q.step).toFixed(6));
  const startValues = (round) => Object.fromEntries(round.params.map((q) => [q.key, q.start]));

  // A random target for a round: on the slider steps, passing the round's own rule,
  // and not already close to where the sliders start.
  function makeTarget(round, random) {
    const start = startValues(round);
    let p = null;
    for (let tries = 0; tries < 500; tries++) {
      p = Object.fromEntries(round.params.map((q) => [q.key, valueAt(q, Math.floor(random() * (stepsOf(q) + 1)))]));
      if ((!round.fits || round.fits(p)) && matchPercent(round, p, start) < 80) return p;
    }
    return p;
  }

  const roundScore = (r) => (r.solved ? 1 : 0) + (r.star ? 1 : 0);
  const xpFor = (results, cfg) => results.reduce((sum, r) => sum + (r.solved ? cfg.perSolved : 0) + (r.star ? cfg.perStar : 0), 0);

  function message(score, max) {
    const f = score / max;
    if (f >= 0.9) return "Graph wizard! You read curves like a pro";
    if (f >= 0.6) return "Great matching! You know what each knob does";
    if (f >= 0.3) return "Nice work! Every slider changes the shape in its own way";
    return "Tricky! Try moving one slider at a time and watch what changes";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { SOLVED_AT, QUICK_SECONDS, SAMPLES, matchPercent, stepsOf, valueAt, startValues, makeTarget, roundScore, xpFor, message };
  }
  if (typeof window === "undefined" || !window.SuperScience || !window.SuperScience.gameKit) return;

  /* ---------- On screen ---------- */
  const SS = window.SuperScience;
  const esc = SS.escapeHTML;
  const decimals = (step) => (String(step).split(".")[1] || "").length;

  SS.registerGame({
    id: "match",
    icon: "chart-line",
    title: "Match the Graph",
    description: "Move the sliders until your curve sits right on the target.",
    status: "live",
    maxScore: 10,

    render(root) {
      const box = document.createElement("div");
      box.className = "mg";
      root.appendChild(box);
      let rounds = [], targets = [], index = 0, results = [], stopClock = null;
      const stop = () => { if (stopClock) stopClock(); stopClock = null; };

      function start() {
        const random = Kit.rng(Kit.newSeed());
        rounds = SS.gameData.match;
        targets = rounds.map((r) => makeTarget(r, random));
        index = 0;
        results = [];
        showRound();
      }

      function showRound() {
        stop();
        const round = rounds[index], target = targets[index];
        const total = results.reduce((s, r) => s + roundScore(r), 0);
        box.innerHTML = `
          <div class="game-progress"><span>Round ${index + 1} of ${rounds.length}</span><span aria-label="${total} points so far">${SS.icon("medal")}${total}</span></div>
          <h2 class="pr-title">${esc(round.title)}</h2>
          <p class="mg-formula">${esc(round.formula)}</p>
          <div class="graph-wrap"><svg class="mg-svg" role="img" aria-label="Graph: dashed target curve and your curve"></svg></div>
          <div class="mg-meter" aria-hidden="true"><span class="mg-meter-fill"></span><i class="mg-meter-goal" style="left:${SOLVED_AT}%"></i></div>
          <p class="mg-status"><span class="mg-pct" role="status" aria-live="polite"></span><span class="mg-clock"></span></p>
          <div class="mg-sliders"></div>
          <p class="mg-verdict" aria-live="assertive"></p>
          <div class="btn-row"><button type="button" class="btn-secondary" data-act="skip">Skip round</button></div>`;

        // Graph: target dashed, yours solid
        const svg = box.querySelector(".mg-svg");
        const { W, H, font } = SS.fit(svg, 0.7, 0.45);
        const span = round.x[1] - round.x[0], ySpan = round.y[1] - round.y[0];
        const tick = (lo, hi, n) => { const s = (hi - lo) / n; return Array.from({ length: n + 1 }, (_, i) => Number((lo + i * s).toFixed(6))); };
        const { sx, sy, clip } = SS.axes(svg, {
          W, H, font, x: round.x, y: round.y, id: "mg",
          xTicks: tick(round.x[0], round.x[1], span > 6 ? 5 : span), yTicks: tick(round.y[0], round.y[1], 4),
          xFmt: (v) => SS.fmt(Number(v.toFixed(1))), yFmt: (v) => SS.fmt(Number(v.toFixed(1))), xLabel: "x", yLabel: "y",
        });
        const curve = (p) => {
          const pts = [];
          for (let i = 0; i <= 160; i++) { const x = round.x[0] + (i / 160) * span; pts.push([sx(x), sy(Math.max(round.y[0] - ySpan, Math.min(round.y[1] + ySpan, round.f(x, p))))]); }
          return SS.pathD(pts);
        };
        SS.svgEl("path", { d: curve(target), fill: "none", stroke: "#4DD9FF", "stroke-width": 3, "stroke-dasharray": "7 6", opacity: 0.55, "clip-path": clip }, svg);
        const mine = SS.svgEl("path", { fill: "none", stroke: "#FFB300", "stroke-width": 3, "stroke-linecap": "round", "clip-path": clip, class: "mg-mine" }, svg);

        // Sliders (one per parameter)
        const current = startValues(round);
        const sliders = round.params.map((q) => SS.slider(box.querySelector(".mg-sliders"), {
          id: `mg-${q.key}`, label: q.label, min: q.min, max: q.max, step: q.step, value: q.start,
          format: (v) => SS.fmt(Number(v), decimals(q.step)),
        }));
        const fill = box.querySelector(".mg-meter-fill"), pctText = box.querySelector(".mg-pct");
        const startedAt = performance.now();
        let solved = false, lastPct = -1;

        function update() {
          round.params.forEach((q, i) => { current[q.key] = Number(sliders[i].value); });
          mine.setAttribute("d", curve(current));
          const pct = matchPercent(round, current, target);
          fill.style.transform = `scaleX(${(pct / 100).toFixed(4)})`;
          fill.classList.toggle("is-close", pct >= 90);
          const shown = Math.floor(pct);
          if (shown !== lastPct) { pctText.textContent = `Match: ${shown}%`; lastPct = shown; }
          if (!solved && pct >= SOLVED_AT) win();
        }
        sliders.forEach((s) => s.addEventListener("input", SS.perFrame(update)));
        update();

        // Clock for the speed star (from the real time, so it can't be paused)
        const clockText = box.querySelector(".mg-clock");
        let lastSec = -1;
        stopClock = SS.loop(() => {
          const s = Math.floor((performance.now() - startedAt) / 1000);
          if (s !== lastSec) { lastSec = s; clockText.innerHTML = s < QUICK_SECONDS ? `${SS.icon("timer")}${s} s · ${SS.icon("star", { class: "is-filled" })}under ${QUICK_SECONDS} s` : `${SS.icon("timer")}${s} s`; }
        });

        function win() {
          solved = true;
          stop();
          const seconds = (performance.now() - startedAt) / 1000;
          const star = seconds < QUICK_SECONDS;
          results.push({ solved: true, star, seconds });
          sliders.forEach((s) => { s.disabled = true; });
          mine.classList.add("is-solved");
          const verdict = box.querySelector(".mg-verdict");
          verdict.innerHTML = `✓ Solved in ${seconds.toFixed(1)} s${star ? ` ${SS.icon("star", { class: "is-filled" })}Speed bonus!` : ""}`;
          verdict.className = "mg-verdict pop right";
          if (window.SFX) SFX.playCorrect();
          nextButton(`Target was ${describe(round, target)}`);
        }

        box.querySelector('[data-act="skip"]').addEventListener("click", () => {
          stop();
          results.push({ solved: false, star: false, seconds: null });
          solved = true;
          sliders.forEach((s, i) => { s.value = target[round.params[i].key]; s.dispatchEvent(new Event("input")); s.disabled = true; });
          update(); // show the answer straight away
          const verdict = box.querySelector(".mg-verdict");
          verdict.textContent = "Skipped. Here's the answer.";
          verdict.className = "mg-verdict wrong";
          if (window.SFX) SFX.playWrong();
          nextButton(`Target was ${describe(round, target)}`);
        });
        sliders[0].focus({ preventScroll: true });
      }

      const describe = (round, p) => round.params.map((q) => `${{ phi: "φ", y0: "y₀" }[q.key] || q.key} = ${SS.fmt(p[q.key], decimals(q.step))}`).join(", ");

      function nextButton(note) {
        const last = index === rounds.length - 1;
        const row = box.querySelector(".btn-row");
        row.innerHTML = `<button type="button" class="btn" data-act="next">${last ? "See results" : "Next round →"}</button>`;
        row.insertAdjacentHTML("beforebegin", `<p class="note mg-answer">${esc(note)}</p>`);
        const next = row.querySelector('[data-act="next"]');
        next.addEventListener("click", () => { index++; if (last) finish(); else showRound(); });
        next.focus({ preventScroll: true });
      }

      function finish() {
        stop();
        const score = results.reduce((s, r) => s + roundScore(r), 0);
        const solved = results.filter((r) => r.solved).length, stars = results.filter((r) => r.star).length;
        Kit.results(box, {
          game: "match", title: "Match the Graph", score, total: rounds.length * 2, unit: "points",
          message: message(score, rounds.length * 2),
          details: [{ html: `Solved ${solved} of ${rounds.length} · speed stars ${SS.icon("star", { class: "is-filled" })}${stars}` }],
          xp: xpFor(results, window.SuperScienceXPConfig.minigames.match),
          onAgain: start,
        });
      }

      start();
      return stop;
    },
  });
})();
