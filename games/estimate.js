/* Minigame: Estimate It (#games/estimate)
 * 6 rounds: drag a slider to your gut guess, lock it in, then see the real answer
 * count up on a number line. Stars for being close: within 10% / 25% / 50%.
 * Questions live in games/data/estimate.js.
 */
(function () {
  /* ---------- Game rules (no screen code, so they can be tested in Node) ---------- */
  const Kit = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameKit) || require("./kit.js");
  const ROUNDS = 6;
  const SLIDER_STEPS = 1000;

  const pickQuestions = (questions, random) => Kit.shuffle(questions, random).slice(0, ROUNDS);

  // Slider position (0 … 1000) <-> value. Log-scale sliders spread powers of ten evenly.
  function fromSlider(pos, q) {
    const f = pos / SLIDER_STEPS;
    return q.log ? Math.pow(10, Math.log10(q.min) + f * (Math.log10(q.max) - Math.log10(q.min))) : q.min + f * (q.max - q.min);
  }
  function toSlider(value, q) {
    const f = q.log ? (Math.log10(value) - Math.log10(q.min)) / (Math.log10(q.max) - Math.log10(q.min)) : (value - q.min) / (q.max - q.min);
    return Math.max(0, Math.min(SLIDER_STEPS, f * SLIDER_STEPS));
  }

  // 3 stars within 10%, 2 within 25%, 1 within 50%, else 0
  function stars(guess, truth) {
    const off = Math.abs(guess - truth) / Math.abs(truth);
    return off <= 0.1 ? 3 : off <= 0.25 ? 2 : off <= 0.5 ? 1 : 0;
  }
  const xpFor = (starList, byStars) => starList.reduce((sum, s) => sum + byStars[s], 0);

  // Friendly number: 3 significant figures; very big/small numbers as "1.07 × 10⁹"
  const SUP = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
  function format(v) {
    if (v === 0) return "0";
    const abs = Math.abs(v);
    if (abs >= 1e6 || abs < 0.01) {
      let e = Math.floor(Math.log10(abs)), m = v / Math.pow(10, e);
      if (Math.abs(Number(m.toPrecision(3))) >= 10) { m /= 10; e += 1; }
      return `${Number(m.toPrecision(3))} × 10${String(e).split("").map((c) => SUP[c]).join("")}`;
    }
    return Number(v.toPrecision(3)).toLocaleString("en-US");
  }

  function message(total, max) {
    const f = total / max;
    if (f >= 0.85) return "Incredible instincts! You're a human calculator";
    if (f >= 0.6) return "Great estimating! Your gut is well calibrated";
    if (f >= 0.35) return "Not bad! Rough numbers are a real science skill";
    return "Tricky ones! Physicists call these Fermi problems. Practice makes perfect";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { ROUNDS, SLIDER_STEPS, pickQuestions, fromSlider, toSlider, stars, xpFor, format, message };
  }
  if (typeof window === "undefined" || !window.SuperScience || !window.SuperScience.gameKit) return;

  /* ---------- On screen ---------- */
  const SS = window.SuperScience;
  const esc = SS.escapeHTML;

  SS.registerGame({
    id: "estimate",
    icon: "target",
    title: "Estimate It",
    description: "No calculator: drag to your gut guess and see how close you get.",
    status: "live",
    maxScore: ROUNDS * 3,

    render(root) {
      const box = document.createElement("div");
      box.className = "est";
      root.appendChild(box);
      let rounds = [], index = 0, got = [], stopAnim = null;
      const stop = () => { if (stopAnim) stopAnim(); stopAnim = null; };

      function start() {
        rounds = pickQuestions(SS.gameData.estimate, Kit.rng(Kit.newSeed()));
        index = 0;
        got = [];
        showRound();
      }

      function showRound() {
        stop();
        const q = rounds[index];
        const total = got.reduce((a, b) => a + b, 0);
        box.innerHTML = `
          <div class="game-progress"><span>Round ${index + 1} of ${rounds.length}</span><span aria-label="${total} stars so far">${SS.icon("star", { class: "is-filled" })}${total}</span></div>
          <span class="tag tag-${q.subject.toLowerCase()}">${SS.subjectIcon(q.subject)}${esc(q.subject)}</span>
          <p class="game-prompt">${esc(q.prompt)}${q.unit ? ` <span class="est-unit">(${esc(q.unit)})</span>` : ""}</p>
          <div class="est-slider"></div>
          <div class="graph-wrap est-line-wrap" hidden><svg class="est-line" role="img" aria-label="Number line with your guess and the real answer"></svg></div>
          <p class="est-reveal" aria-live="polite"></p>
          <p class="est-stars" aria-hidden="true"></p>
          <p class="note est-how" hidden></p>
          <div class="btn-row"><button type="button" class="btn" data-act="lock">Lock in</button></div>`;
        // Start in the middle of the range (it doesn't give the answer away)
        const slider = SS.slider(box.querySelector(".est-slider"), {
          id: "est-guess", label: "Your guess", min: 0, max: SLIDER_STEPS, step: 1, value: SLIDER_STEPS / 2,
          format: (p) => `${format(fromSlider(p, q))}${q.unit ? " " + q.unit : ""}`,
        });
        box.querySelector('[data-act="lock"]').addEventListener("click", () => reveal(q, fromSlider(Number(slider.value), q), slider));
        slider.focus({ preventScroll: true });
      }

      function reveal(q, guess, slider) {
        const truth = q.answer();
        const s = stars(guess, truth);
        got.push(s);
        slider.disabled = true;
        const lockBtn = box.querySelector('[data-act="lock"]');
        lockBtn.remove();

        // Number line: range of the slider, with the 3-star zone, your guess and the real answer
        const wrap = box.querySelector(".est-line-wrap");
        wrap.hidden = false;
        const svg = box.querySelector(".est-line");
        const { W, H, font } = SS.fit(svg, 0.36, 0.2);
        const x = (v) => 20 + (toSlider(v, q) / SLIDER_STEPS) * (W - 40);
        const y = H * 0.5;
        SS.svgEl("line", { x1: 20, y1: y, x2: W - 20, y2: y, stroke: "#4DD9FF", "stroke-width": 2, opacity: 0.7 }, svg);
        [q.min, q.max].forEach((v, i) => SS.svgEl("text", { x: i ? W - 20 : 20, y: H - 8, "text-anchor": i ? "end" : "start", fill: "#4DD9FF", "font-size": font, "font-family": "system-ui, sans-serif" }, svg).textContent = format(v));
        SS.svgEl("rect", { x: x(truth * 0.9), y: y - 10, width: Math.max(2, x(Math.min(q.max, truth * 1.1)) - x(truth * 0.9)), height: 20, rx: 4, fill: "rgba(46,229,157,0.25)" }, svg);
        SS.svgEl("circle", { cx: x(guess), cy: y, r: 8, fill: "#4DD9FF", stroke: "#000", "stroke-width": 2 }, svg);
        SS.svgEl("text", { x: x(guess), y: y + font + 12, "text-anchor": "middle", fill: "#4DD9FF", "font-size": font, "font-weight": 700, "font-family": "system-ui, sans-serif" }, svg).textContent = "you";
        const marker = SS.svgEl("g", {}, svg);
        SS.svgEl("path", { d: `M0,${y - 26} l-7,-10 h14 z`, fill: "#FFB300" }, marker);
        SS.svgEl("line", { x1: 0, y1: y - 26, x2: 0, y2: y + 10, stroke: "#FFB300", "stroke-width": 3 }, marker);

        // The real answer counts up while its marker slides along the line (ease-out)
        const text = box.querySelector(".est-reveal");
        const duration = SS.reducedMotion() ? 0.2 : 1.1;
        let t = 0;
        const startPos = 0, endPos = toSlider(truth, q);
        stopAnim = SS.loop((dt) => {
          t = Math.min(1, t + dt / duration);
          const e = 1 - Math.pow(1 - t, 3);
          const v = t >= 1 ? truth : fromSlider(startPos + (endPos - startPos) * e, q);
          marker.setAttribute("transform", `translate(${x(v).toFixed(1)},0)`);
          text.textContent = `Real answer: ${format(v)}${q.unit ? " " + q.unit : ""}`;
          if (t >= 1) { stopAnim = null; done(); return false; }
        });

        function done() {
          const starsEl = box.querySelector(".est-stars");
          starsEl.innerHTML = SS.stars(s);
          starsEl.className = `est-stars pop stars-${s}`;
          text.textContent += ` · You said ${format(guess)} · ${s} star${s === 1 ? "" : "s"}`;
          const how = box.querySelector(".est-how");
          how.textContent = q.how;
          how.hidden = false;
          if (window.SFX) (s >= 2 ? SFX.playCorrect() : s === 1 ? SFX.playXP() : SFX.playWrong());
          const last = index === rounds.length - 1;
          box.querySelector(".btn-row").innerHTML = `<button type="button" class="btn" data-act="next">${last ? "See results" : "Next round →"}</button>`;
          const next = box.querySelector('[data-act="next"]');
          next.addEventListener("click", () => { index++; if (last) finish(); else showRound(); });
          next.focus({ preventScroll: true });
        }
      }

      function finish() {
        stop();
        const total = got.reduce((a, b) => a + b, 0);
        Kit.results(box, {
          game: "estimate", title: "Estimate It", score: total, total: ROUNDS * 3, unit: "stars",
          message: message(total, ROUNDS * 3),
          details: [`3-star rounds: ${got.filter((s) => s === 3).length} of ${ROUNDS}`, { html: got.map((n) => SS.stars(n)).join(" ") }],
          xp: xpFor(got, window.SuperScienceXPConfig.minigames.estimate.byStars),
          onAgain: start,
        });
      }

      start();
      return stop;
    },
  });
})();
