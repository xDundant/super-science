/* Minigame (Maths signature): Riemann Hunter (#games/maths/riemann)
 * A function and an interval. Choose a rule (left, right or midpoint) and the number of strips n. The estimate,
 * the exact area and the error update live. Goal: get within the level's tolerance using the FEWEST strips.
 * Exact areas come from antiderivatives (F(b) − F(a)); the fewest strips that work is found by trying
 * n = 1, 2, 3, … for every rule. Content: games/data/riemann.js.
 */
(function () {
  const DATA = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameData && window.SuperScience.gameData.riemann) || require("./data/riemann.js");

  // Each function: f, an antiderivative F, how to write it, and how to write its exact area
  const FUNCS = {
    x2: { f: (x) => x * x, F: (x) => x ** 3 / 3, label: "x²", Flabel: "x³/3" },
    sin: { f: Math.sin, F: (x) => -Math.cos(x), label: "sin x", Flabel: "−cos x" },
    recip: { f: (x) => 1 / x, F: Math.log, label: "1/x", Flabel: "ln x" },
    exp: { f: Math.exp, F: Math.exp, label: "eˣ", Flabel: "eˣ", exactText: "e − 1" },
    x3: { f: (x) => x ** 3, F: (x) => x ** 4 / 4, label: "x³", Flabel: "x⁴/4" },
  };
  const num = (v) => (v === "pi" ? Math.PI : v === "e" ? Math.E : v);
  const endText = (v) => (v === "pi" ? "π" : v === "e" ? "e" : String(v));
  const RULES = ["left", "right", "mid"];
  const RULE_NAME = { left: "Left", right: "Right", mid: "Midpoint" };
  const OFFSET = { left: 0, right: 1, mid: 0.5 }; // where in each strip the height is taken

  const exactArea = (level) => { const fn = FUNCS[level.fn]; return fn.F(num(level.b)) - fn.F(num(level.a)); };
  function riemann(level, rule, n) {
    const f = FUNCS[level.fn].f, a = num(level.a), h = (num(level.b) - a) / n;
    let s = 0;
    for (let k = 0; k < n; k++) s += f(a + (k + OFFSET[rule]) * h);
    return s * h;
  }
  const relError = (level, rule, n) => Math.abs(riemann(level, rule, n) - exactArea(level)) / Math.abs(exactArea(level));
  const within = (level, rule, n) => relError(level, rule, n) <= level.tol;
  // The fewest strips that works for a rule (searching up to `limit`; null if none)
  function minStrips(level, rule, limit = 1000) {
    for (let n = 1; n <= limit; n++) if (within(level, rule, n)) return n;
    return null;
  }
  // The fewest that works with ANY rule (on the slider)
  const bestStrips = (level) => Math.min(...RULES.map((r) => minStrips(level, r, DATA.n.max)).filter((n) => n !== null));

  // Stars: 3 = as few as possible, 2 = up to twice that, 1 = any n within the tolerance
  function starsFor(level, rule, n) {
    if (!within(level, rule, n)) return 0;
    const best = bestStrips(level);
    return n <= best ? 3 : n <= 2 * best ? 2 : 1;
  }
  const xpFor = (stars, cfg) => stars.reduce((s, x) => s + (x > 0 ? cfg.perClear : 0), 0);
  function message(score, total) {
    const f = score / total;
    if (f >= 0.9) return "Area ace! Midpoints do the most with the fewest strips";
    if (f >= 0.6) return "Sharp hunting! More strips always help, but the rule matters more";
    if (f >= 0.3) return "Good start. Try the midpoint rule: it cancels a lot of the error";
    return "Tricky! Watch which rectangles stick out above the curve and which fall short";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { FUNCS, RULES, num, exactArea, riemann, relError, within, minStrips, bestStrips, starsFor, xpFor, message };
  }
  if (typeof window === "undefined" || !window.SuperScience || !window.SuperScience.gameKit) return;

  /* ---------- On screen ---------- */
  const SS = window.SuperScience;
  const Kit = SS.gameKit;
  const esc = SS.escapeHTML;
  const AMBER = "#FFB300", CYAN = "#4DD9FF", GREEN = "#2EE59D", RED = "#FF4D5E";
  const pct = (e) => (e * 100 < 0.995 ? (e * 100).toFixed(2) : (e * 100).toFixed(1)) + "%";
  const exactText = (level) => {
    const fn = FUNCS[level.fn], v = exactArea(level);
    if (fn.exactText) return `${fn.exactText} ≈ ${v.toFixed(5)}`;
    return Math.abs(v - Math.round(v)) < 1e-12 ? String(Math.round(v)) : v.toFixed(5);
  };

  SS.registerGame({
    id: "maths/riemann",
    subject: "Maths",
    icon: "chart-column-big",
    title: "Riemann Hunter",
    description: "Estimate areas with rectangles. Hit the target with the fewest strips.",
    status: "live",
    maxScore: 15,

    render(root) {
      const box = document.createElement("div");
      box.className = "ht riemann";
      root.appendChild(box);
      let index = 0, stars = [], stopWatch = null, onSlide = null;
      const stopAll = () => { if (stopWatch) stopWatch(); if (onSlide) onSlide.cancel(); stopWatch = onSlide = null; };

      function start() { index = 0; stars = []; showLevel(); }

      function showLevel() {
        stopAll();
        const level = DATA.levels[index], fn = FUNCS[level.fn];
        const a = num(level.a), b = num(level.b), exact = exactArea(level);
        let rule = "left", done = false;
        const total = stars.reduce((x, y) => x + y, 0);
        box.innerHTML = `
          <div class="game-progress"><span>Level ${index + 1} of ${DATA.levels.length}</span><span aria-label="${total} stars so far">${SS.icon("star", { class: "is-filled" })}${total}</span></div>
          <p class="pr-title">Area under y = ${esc(fn.label)} from ${endText(level.a)} to ${endText(level.b)}</p>
          <p class="note ht-tip">Get within <b>${pct(level.tol)}</b> of the exact area using as <b>few strips</b> as you can.</p>
          <div class="graph-wrap ht-stage"><svg class="ht-svg" role="img" aria-label="Graph of y = ${esc(fn.label)} with rectangles under it"></svg></div>
          <div class="rm-stats" aria-live="polite"></div>
          <div class="rm-rules" role="radiogroup" aria-label="Rule">
            ${RULES.map((r) => `<button type="button" class="rm-rule" role="radio" data-rule="${r}" aria-checked="${r === rule}">${RULE_NAME[r]}</button>`).join("")}
          </div>
          <div class="ht-controls"></div>
          <p class="ht-feedback" aria-live="polite"></p>
          <div class="phys-explain" aria-live="polite"></div>
          <div class="btn-row ht-actions"><button type="button" class="btn btn-launch" data-act="check">${SS.icon("check")}Check</button></div>`;
        const svg = box.querySelector(".ht-svg");
        const stats = box.querySelector(".rm-stats");
        const feedback = box.querySelector(".ht-feedback");
        const explain = box.querySelector(".phys-explain");
        const checkBtn = box.querySelector('[data-act="check"]');
        const slider = Kit.nudgeSlider(box.querySelector(".ht-controls"), { id: "rm-n", label: "Strips n", min: DATA.n.min, max: DATA.n.max, step: 1, value: DATA.n.start, format: (v) => String(v), accent: "cyan" });
        const N = () => Number(slider.input.value);

        let scene = null;
        function build() {
          const { W, H, font } = SS.fit(svg, 0.68, 0.42);
          let ymax = 0;
          for (let i = 0; i <= 200; i++) ymax = Math.max(ymax, fn.f(a + ((b - a) * i) / 200));
          ymax *= 1.1;
          const ticks = (lo, hi) => Array.from({ length: 5 }, (_, i) => lo + ((hi - lo) * i) / 4);
          const xFmt = (v) => (Math.abs(v - Math.PI) < 1e-9 ? "π" : Math.abs(v - Math.E) < 1e-9 ? "e" : Math.abs(v - Math.round(v)) < 1e-9 ? String(Math.round(v)) : v.toFixed(2));
          const ax = SS.axes(svg, { W, H, font, x: [a - (b - a) * 0.04, b + (b - a) * 0.04], y: [0, ymax], xTicks: ticks(a, b), yTicks: ticks(0, ymax / 1.1).slice(1), xFmt, yFmt: (v) => (Math.abs(v) >= 10 ? v.toFixed(0) : v.toFixed(1)), id: "rm" });
          const rects = SS.svgEl("path", { fill: "rgba(77,217,255,0.22)", stroke: CYAN, "stroke-width": 1, "stroke-opacity": 0.8 }, svg);
          const pts = [];
          for (let i = 0; i <= 200; i++) { const x = a + ((b - a) * i) / 200; pts.push([ax.sx(x), ax.sy(fn.f(x))]); }
          SS.svgEl("path", { d: SS.pathD(pts), fill: "none", stroke: AMBER, "stroke-width": 2.5 }, svg);
          const marks = SS.svgEl("path", { fill: AMBER }, svg); // where each height is sampled
          scene = { ax, rects, marks };
          draw();
        }
        function draw() {
          if (!scene) return;
          const n = N(), h = (b - a) / n, { sx, sy } = scene.ax;
          let d = "", m = "";
          for (let k = 0; k < n; k++) {
            const x0 = a + k * h, xs = x0 + OFFSET[rule] * h, y = fn.f(xs);
            d += `M${sx(x0).toFixed(1)},${sy(0).toFixed(1)}V${sy(y).toFixed(1)}H${sx(x0 + h).toFixed(1)}V${sy(0).toFixed(1)}Z`;
            if (n <= 40) m += `M${(sx(xs) + 2.5).toFixed(1)},${sy(y).toFixed(1)}a2.5,2.5 0 1,0 -5,0a2.5,2.5 0 1,0 5,0`;
          }
          scene.rects.setAttribute("d", d);
          scene.marks.setAttribute("d", m);
          const est = riemann(level, rule, n), err = relError(level, rule, n), ok = err <= level.tol;
          stats.innerHTML = `<span>${RULE_NAME[rule]}, n = <b>${n}</b></span><span>Estimate <b>${est.toFixed(5)}</b></span><span>Exact <b>${esc(exactText(level))}</b></span><span class="${ok ? "rm-ok" : "rm-bad"}">Error <b>${pct(err)}</b> ${ok ? "within" : "over"} ${pct(level.tol)}</span>`;
        }
        onSlide = SS.perFrame(draw);
        slider.input.addEventListener("input", () => { if (!done) onSlide(); });
        box.querySelectorAll(".rm-rule").forEach((btn) => btn.addEventListener("click", () => {
          if (done) return;
          rule = btn.dataset.rule;
          box.querySelectorAll(".rm-rule").forEach((x) => x.setAttribute("aria-checked", String(x === btn)));
          draw();
        }));

        checkBtn.addEventListener("click", () => {
          if (done) return;
          const n = N(), s = starsFor(level, rule, n);
          if (!s) {
            feedback.innerHTML = `${SS.icon("triangle-alert")}Not close enough yet: the error must be ${pct(level.tol)} or less.`;
            feedback.className = "ht-feedback pop wrong";
            if (window.SFX) SFX.playWrong();
            return;
          }
          done = true;
          stars.push(s);
          slider.input.disabled = true; slider.buttons.forEach((x) => (x.disabled = true));
          box.querySelectorAll(".rm-rule").forEach((x) => (x.disabled = true));
          const best = bestStrips(level);
          feedback.innerHTML = `${SS.icon("check")}${s === 3 ? "As few as possible!" : `Within ${pct(level.tol)}.`}`;
          feedback.className = "ht-feedback pop right";
          if (window.SFX) SFX.playCorrect();
          const rows = RULES.map((r) => { const m = minStrips(level, r, DATA.n.max); return `<tr><th>${RULE_NAME[r]}</th><td>${m === null ? `more than ${DATA.n.max}` : m}</td></tr>`; }).join("");
          explain.innerHTML = `
            <p class="ht-stars pop stars-${s}">${SS.stars(s)}</p>
            <p>You used <b>${n}</b> strips. The fewest that work: <b>${best}</b> (3 stars), up to ${2 * best} for 2 stars.</p>
            <table class="col-table"><thead><tr><th>Rule</th><th>Fewest strips within ${pct(level.tol)}</th></tr></thead><tbody>${rows}</tbody></table>
            <p>Exact area = [${esc(fn.Flabel)}] from ${endText(level.a)} to ${endText(level.b)} = ${esc(exactText(level))}.</p>
            <p>${level.fn === "sin" ? "Left and right give the same answer here because sin is 0 at both ends." : "Left and right edges always lean one way on a rising curve (one too low, one too high)."} At the midpoint each rectangle's overshoot on one side roughly cancels its shortfall on the other, so the error shrinks much faster (about 1/n² instead of 1/n).</p>`;
          const last = index === DATA.levels.length - 1;
          const actions = box.querySelector(".ht-actions");
          actions.innerHTML = `<button type="button" class="btn" data-act="next">${last ? "See results" : "Next level →"}</button>`;
          const next = actions.querySelector('[data-act="next"]');
          next.addEventListener("click", () => { index++; if (last) finish(); else showLevel(); });
          next.focus({ preventScroll: true });
        });

        build();
        stopWatch = SS.watchWidth(svg.parentElement, build);
        slider.input.focus({ preventScroll: true });
      }

      function finish() {
        stopAll();
        const score = stars.reduce((x, y) => x + y, 0), max = DATA.levels.length * 3;
        Kit.results(box, {
          game: "maths/riemann", title: "Riemann Hunter", score, total: max, unit: "stars",
          message: message(score, max),
          details: [`Fewest-strip clears: ${stars.filter((s) => s === 3).length} of ${DATA.levels.length}`, { html: stars.map((n) => SS.stars(n)).join(" ") }],
          xp: xpFor(stars, window.SuperScienceXPConfig.minigames["maths/riemann"]),
          onAgain: start,
        });
      }

      start();
      return stopAll;
    },
  });
})();
