/* Minigame (Maths signature): Beat the Odds (#games/maths/odds)
 * 8 rounds. Two events: tap the one that is MORE likely. Then 1,000 random trials run fast,
 * and two bars settle on the exact probabilities. Matchups live in games/data/odds.js.
 */
(function () {
  /* ---------- Game rules (no screen code, so they can be tested in Node) ---------- */
  const Kit = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameKit) || require("./kit.js");

  // 8 matchups, with A and B swapped at random so the right answer isn't always on the same side
  function pickRounds(matchups, rounds, random) {
    return Kit.shuffle(matchups, random).slice(0, rounds).map((m) => (random() < 0.5 ? m : Object.assign({}, m, { a: m.b, b: m.a })));
  }
  const winner = (m) => (m.a.p() > m.b.p() ? "a" : "b");
  const judge = (m, pick) => pick === winner(m);

  // Run trials n … m−1 of a simulation, adding to the running counts { a, b, n }
  function runTrials(m, counts, upTo, random) {
    while (counts.n < upTo) {
      if (m.a.trial(random)) counts.a++;
      if (m.b.trial(random)) counts.b++;
      counts.n++;
    }
    return counts;
  }

  // "50.7%", or more decimals for tiny chances ("0.45%")
  function pct(p) {
    const v = p * 100;
    return (v < 1 ? v.toFixed(2) : v.toFixed(1)) + "%";
  }

  const xpFor = (correct, cfg) => correct * cfg.perCorrect;
  function message(correct, total) {
    if (correct === total) return "Perfect! You think like a probability wizard";
    if (correct >= total * 0.75) return "Great instincts! You can smell the odds";
    if (correct >= total * 0.5) return "Not bad! Some of these fool professional gamblers";
    return "Sneaky odds! Counting the ways beats gut feeling";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { pickRounds, winner, judge, runTrials, pct, xpFor, message };
  }
  if (typeof window === "undefined" || !window.SuperScience || !window.SuperScience.gameKit) return;

  /* ---------- On screen ---------- */
  const SS = window.SuperScience;
  const esc = SS.escapeHTML;

  SS.registerGame({
    id: "maths/odds",
    subject: "Maths",
    icon: "dices",
    title: "Beat the Odds",
    description: "Pick the more likely event, then watch 1,000 trials decide.",
    status: "live",
    maxScore: 8,

    render(root) {
      const data = SS.gameData.odds;
      const box = document.createElement("div");
      box.className = "od";
      root.appendChild(box);
      let rounds = [], index = 0, got = [], stopAnim = null;
      const stop = () => { if (stopAnim) stopAnim(); stopAnim = null; };

      function start() {
        rounds = pickRounds(data.MATCHUPS, data.rounds, Kit.rng(Kit.newSeed()));
        index = 0;
        got = [];
        showRound();
      }

      const card = (side, e) => `
        <button type="button" class="od-card" data-side="${side}">
          <span class="od-letter" aria-hidden="true">${side.toUpperCase()}</span>
          <span class="od-icon">${e.icon.split(" ").map((n) => SS.icon(n)).join("")}</span>
          <span class="od-text">${esc(e.text)}</span>
        </button>`;
      const bar = (side, e) => `
        <div class="od-bar-row od-${side}">
          <span class="od-bar-label">${side.toUpperCase()}</span>
          <div class="od-track"><span class="od-fill"></span><span class="od-exact" hidden></span></div>
          <span class="od-bar-pct">0%</span>
        </div>
        <p class="od-formula od-${side}-formula" hidden>${side.toUpperCase()}: ${esc(e.formula)} = <b>${pct(e.p())}</b></p>`;

      function showRound() {
        stop();
        const m = rounds[index];
        const score = got.filter(Boolean).length;
        box.innerHTML = `
          <div class="game-progress"><span>Round ${index + 1} of ${rounds.length}</span><span aria-label="${score} correct so far">✓ ${score}</span></div>
          <p class="pr-title">${esc(m.title)}</p>
          <p class="pr-ask" id="od-ask">Which is MORE likely? Tap one.</p>
          <div class="od-cards" role="group" aria-labelledby="od-ask">${card("a", m.a)}<span class="od-vs" aria-hidden="true">vs</span>${card("b", m.b)}</div>
          <p class="q3-feedback" aria-live="polite"></p>
          <div class="od-sim" hidden>
            <p class="od-count" aria-live="off">Trials: <b>0</b> / ${data.trials}</p>
            ${bar("a", m.a)}${bar("b", m.b)}
            <p class="note od-why" hidden>${esc(m.why)}</p>
          </div>
          <div class="btn-row"></div>`;
        box.querySelectorAll(".od-card").forEach((b) => b.addEventListener("click", () => choose(m, b.dataset.side)));
        box.querySelector(".od-card").focus({ preventScroll: true });
      }

      function choose(m, side) {
        const right = judge(m, side);
        got.push(right);
        box.querySelectorAll(".od-card").forEach((b) => {
          b.disabled = true;
          b.classList.toggle("is-picked", b.dataset.side === side);
        });
        const sim = box.querySelector(".od-sim");
        sim.hidden = false;
        sim.classList.add("fade-in");
        // Bars are drawn on a scale that fits the bigger chance (so tiny chances are still visible)
        const pa = m.a.p(), pb = m.b.p();
        const top = Math.min(1, Math.max(pa, pb) * 1.35);
        const rows = ["a", "b"].map((s) => {
          const row = box.querySelector(`.od-${s}`);
          return { fill: row.querySelector(".od-fill"), exact: row.querySelector(".od-exact"), text: row.querySelector(".od-bar-pct") };
        });
        rows.forEach((r, i) => { r.exact.style.left = `${(([pa, pb][i] / top) * 100).toFixed(2)}%`; r.exact.hidden = false; });
        const countEl = box.querySelector(".od-count b");
        const counts = { a: 0, b: 0, n: 0 };
        const random = Kit.rng(Kit.newSeed());
        // Phase 1: the trials (about 2.2 s, 1 s with reduced motion), bars show the running frequency.
        // Phase 2: the bars glide onto the exact values (ease-out).
        const simTime = SS.reducedMotion() ? 1 : 2.2, settleTime = SS.reducedMotion() ? 0.2 : 0.5;
        let t = 0, shownA = 0, shownB = 0, lastCount = -1;
        const set = (r, v) => { r.fill.style.transform = `scaleX(${Math.min(1, v / top).toFixed(4)})`; };
        stopAnim = SS.loop((dt) => {
          t += dt;
          if (t <= simTime) {
            // ease-in-out on the trial counter: starts gently, races, then slows to finish
            const u = t / simTime, e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
            runTrials(m, counts, Math.round(e * data.trials), random);
          } else runTrials(m, counts, data.trials, random);
          const fa = counts.n ? counts.a / counts.n : 0, fb = counts.n ? counts.b / counts.n : 0;
          if (t <= simTime) {
            shownA = SS.smooth(shownA, fa, dt, 0.06); shownB = SS.smooth(shownB, fb, dt, 0.06);
            set(rows[0], shownA); set(rows[1], shownB);
            if (counts.n !== lastCount) {
              lastCount = counts.n;
              countEl.textContent = counts.n.toLocaleString("en-US");
              rows[0].text.textContent = pct(fa); rows[1].text.textContent = pct(fb);
            }
            return;
          }
          const u = Math.min(1, (t - simTime) / settleTime), e = 1 - Math.pow(1 - u, 3);
          set(rows[0], SS.lerp(fa, pa, e)); set(rows[1], SS.lerp(fb, pb, e));
          if (u >= 1) {
            stopAnim = null;
            done(m, right, side, counts);
            return false;
          }
        });
      }

      function done(m, right, side, counts) {
        const pa = m.a.p(), pb = m.b.p();
        box.querySelector(".od-count").innerHTML = `${data.trials.toLocaleString("en-US")} trials: A happened <b>${counts.a}</b> times, B <b>${counts.b}</b> times. Exact chances:`;
        box.querySelector(".od-a .od-bar-pct").textContent = pct(pa);
        box.querySelector(".od-b .od-bar-pct").textContent = pct(pb);
        box.querySelectorAll(".od-formula, .od-why").forEach((el) => { el.hidden = false; el.classList.add("fade-in"); });
        const best = winner(m);
        box.querySelector(`.od-${best}`).classList.add("is-winner");
        box.querySelector(`.od-card[data-side="${best}"]`).classList.add("is-correct");
        if (!right) box.querySelector(`.od-card[data-side="${side}"]`).classList.add("is-wrong");
        const fb = box.querySelector(".q3-feedback");
        fb.textContent = right ? `✓ Right! ${best.toUpperCase()} is more likely.` : `✗ Not this time. ${best.toUpperCase()} is more likely.`;
        fb.className = "q3-feedback pop " + (right ? "right" : "wrong");
        if (window.SFX) (right ? SFX.playCorrect() : SFX.playWrong());
        const last = index === rounds.length - 1;
        box.querySelector(".btn-row").innerHTML = `<button type="button" class="btn" data-act="next">${last ? "See results" : "Next round →"}</button>`;
        const next = box.querySelector('[data-act="next"]');
        next.addEventListener("click", () => { index++; if (last) finish(); else showRound(); });
        next.focus({ preventScroll: true });
      }

      function finish() {
        stop();
        const correct = got.filter(Boolean).length;
        Kit.results(box, {
          game: "maths/odds", title: "Beat the Odds", score: correct, total: rounds.length, unit: "correct",
          message: message(correct, rounds.length),
          details: [got.map((g) => (g ? "✓" : "✗")).join(" ")],
          xp: xpFor(correct, window.SuperScienceXPConfig.minigames["maths/odds"]),
          onAgain: start,
        });
      }

      start();
      return stop;
    },
  });
})();
