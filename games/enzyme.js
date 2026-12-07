/* Minigame (Biology signature): Enzyme Tuner (#games/biology/enzyme)
 * Set temperature and pH with sliders and press Test: get each enzyme above 90% activity within 5 attempts.
 * Every attempt is plotted as a dot (activity vs temperature, activity vs pH) with a warmer/cooler, higher/lower hint.
 * At the end the enzyme's curves are revealed under your dots. 5 enzymes.
 * MODEL: the simplified one from the enzyme concept (concepts/enzymes.js), see games/data/enzyme.js.
 */
(function () {
  const W8 = typeof window !== "undefined" && window.SuperScience;
  const DATA = (W8 && W8.gameData && W8.gameData.enzyme) || require("./data/enzyme.js");
  const MODEL = (W8 && W8.enzymeModel) || require("../concepts/enzymes.js");

  const denatureTemp = (e) => e.T + (e.denatureAbove != null ? e.denatureAbove : MODEL.DENATURE_ABOVE);
  const isDenatured = (e, T) => T >= denatureTemp(e);
  // Relative activity 0–100 % for a fresh sample of enzyme e at temperature T (°C) and this pH
  function activity(e, T, pH) {
    if (isDenatured(e, T)) return 0;
    return 100 * MODEL.tempFactor(T, e.T) * MODEL.pHFactor(pH, e.pH);
  }

  // The hint after an attempt
  function hint(e, T, pH) {
    const parts = [];
    const dT = T - e.T, dP = pH - e.pH;
    if (isDenatured(e, T)) parts.push("far too hot: it denatured");
    else if (dT < -1) parts.push(dT < -10 ? "much warmer" : "a bit warmer");
    else if (dT > 1) parts.push(dT > 6 ? "much cooler" : "a bit cooler");
    else parts.push("temperature spot on");
    if (dP < -0.3) parts.push(dP < -2 ? "much higher pH" : "slightly higher pH");
    else if (dP > 0.3) parts.push(dP > 2 ? "much lower pH" : "slightly lower pH");
    else parts.push("pH spot on");
    return parts;
  }

  const starsFor = (attemptsUsed, tuned) => (tuned ? DATA.stars.filter((t) => attemptsUsed <= t).length : 0);
  // runs = [{ tuned, attempts }]
  const xpFor = (runs, cfg) => runs.reduce((s, r) => s + (r.tuned ? cfg.perTuned + (r.attempts <= cfg.fastAttempts ? cfg.fastBonus : 0) : 0), 0);
  function message(score, total) {
    if (score === total) return "Perfect tuning! Every enzyme first time";
    if (score >= total * 0.7) return "Great tuning! You know where each enzyme works";
    if (score >= total * 0.4) return "Getting there! Think about where the enzyme lives";
    return "Tricky! Body enzymes like 37 °C; the pH depends on where they work";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { denatureTemp, isDenatured, activity, hint, starsFor, xpFor, message };
  }
  if (!W8 || !W8.gameKit) return;

  /* ---------- On screen ---------- */
  const SS = window.SuperScience;
  const Kit = SS.gameKit;
  const esc = SS.escapeHTML;
  const AMBER = "#FFB300", CYAN = "#4DD9FF", GREEN = "#2EE59D", RED = "#FF4D5E", MUTED = "#A9B4D6";

  SS.registerGame({
    id: "biology/enzyme",
    subject: "Biology",
    icon: "thermometer",
    title: "Enzyme Tuner",
    description: "Set temperature and pH to get each enzyme above 90% in 5 tries. 5 enzymes.",
    status: "live",
    maxScore: DATA.enzymes.length * 3,

    render(root) {
      const box = document.createElement("div");
      box.className = "ht ez";
      root.appendChild(box);
      let index = 0, runs = [], random = null, stopAnim = null, unwatch = null, onKey = null;
      const stopAll = () => {
        if (stopAnim) stopAnim();
        if (unwatch) unwatch();
        if (onKey) document.removeEventListener("keydown", onKey);
        stopAnim = unwatch = onKey = null;
      };
      function start() { index = 0; runs = []; random = Kit.rng(Kit.newSeed()); show(); }
      const snap = (v, s) => Math.round(v / s.step) * s.step;

      function show() {
        stopAll();
        const e = DATA.enzymes[index], total = runs.reduce((a, r) => a + r.stars, 0), S = DATA.sliders;
        // seeded random start: somewhere away from the optimum
        let T0, P0;
        do { T0 = snap(10 + random() * 70, S.T); P0 = Number(snap(1 + random() * 12, S.pH).toFixed(1)); } while (activity(e, T0, P0) > 40 || isDenatured(e, T0));
        const tries = [];
        let done = false, reveal = 0, pop = 1;
        box.innerHTML = `
          <div class="game-progress"><span>Enzyme ${index + 1} of ${DATA.enzymes.length}</span><span aria-label="${total} stars so far">${SS.icon("star", { class: "is-filled" })}${total}</span></div>
          <p class="pr-title">Tune ${esc(e.name)} above ${DATA.target}%</p>
          <div class="ez-card"><p><b>Found in:</b> ${esc(e.where)}</p><p><b>Job:</b> ${esc(e.job)}</p></div>
          <p class="note ht-tip">Simplified model with approximate optima. Each test uses a fresh sample.</p>
          <div class="graph-pair">
            <div><p class="graph-title">Activity vs temperature</p><div class="graph-wrap"><svg class="ez-gt" role="img" aria-label="Your attempts: activity against temperature"></svg></div></div>
            <div><p class="graph-title">Activity vs pH</p><div class="graph-wrap"><svg class="ez-gp" role="img" aria-label="Your attempts: activity against pH"></svg></div></div>
          </div>
          <div class="ez-sliders"></div>
          <div class="btn-row"><button type="button" class="btn btn-launch" data-act="test">${SS.icon("test-tube")}Test</button></div>
          <p class="ez-left" aria-live="polite"></p>
          <p class="ht-feedback" aria-live="polite"></p>
          <div class="phys-explain" hidden></div>
          <div class="btn-row ht-actions"></div>`;
        const sl = box.querySelector(".ez-sliders");
        const sT = Kit.nudgeSlider(sl, { id: "ez-t", label: "Temperature", min: S.T.min, max: S.T.max, step: S.T.step, value: T0, format: (v) => v + " °C" }).input;
        const sP = Kit.nudgeSlider(sl, { id: "ez-ph", label: "pH", min: S.pH.min, max: S.pH.max, step: S.pH.step, value: P0, format: (v) => Number(v).toFixed(1), accent: "cyan" }).input;
        const gT = box.querySelector(".ez-gt"), gP = box.querySelector(".ez-gp"), testBtn = box.querySelector('[data-act="test"]');

        function graph(svg, id, range, ticks, fmt, xs, curveFn, xOf, shadeFrom) {
          const { W, H, font } = SS.fit(svg, 0.62, 0.62);
          const a = SS.axes(svg, { W, H, font, id, x: range, y: [0, 105], xTicks: ticks, yTicks: [0, 50, 90, 100], xFmt: fmt, yFmt: (v) => v + "%", pad: { left: 44 } });
          // the 90% target line
          SS.svgEl("line", { x1: a.sx(range[0]), x2: a.sx(range[1]), y1: a.sy(DATA.target), y2: a.sy(DATA.target), stroke: GREEN, "stroke-width": 1.5, "stroke-dasharray": "5 4" }, svg);
          if (reveal > 0) {
            if (shadeFrom != null) {
              SS.svgEl("rect", { x: a.sx(shadeFrom), y: a.sy(105), width: a.sx(range[1]) - a.sx(shadeFrom), height: a.sy(0) - a.sy(105), fill: "rgba(255,77,94,0.15)" }, svg);
              const tx = SS.svgEl("text", { x: (a.sx(shadeFrom) + a.sx(range[1])) / 2, y: a.sy(80), "text-anchor": "middle", fill: RED, "font-size": font, "font-family": "system-ui, sans-serif" }, svg);
              tx.textContent = "denatured";
            }
            const upto = range[0] + (range[1] - range[0]) * reveal;
            const pts = xs.filter((x) => x <= upto).map((x) => [a.sx(x), a.sy(curveFn(x))]);
            if (pts.length > 1) SS.svgEl("path", { d: SS.pathD(pts), fill: "none", stroke: AMBER, "stroke-width": 3, opacity: 0.9 }, svg);
          }
          tries.forEach((tr, i) => {
            const last = i === tries.length - 1, k = last ? pop : 1;
            const y = a.sy(105) + (a.sy(tr.act) - a.sy(105)) * k;
            SS.svgEl("circle", { cx: a.sx(xOf(tr)), cy: y, r: last ? 8 : 6, fill: tr.dead ? RED : tr.act >= DATA.target ? GREEN : CYAN, stroke: "#000", "stroke-width": 2 }, svg);
            const lb = SS.svgEl("text", { x: a.sx(xOf(tr)), y: y - 11, "text-anchor": "middle", fill: "#fff", "font-size": font * 0.9, "font-weight": 800, "font-family": "system-ui, sans-serif" }, svg);
            lb.textContent = String(i + 1);
          });
        }
        const temps = []; for (let t = S.T.min; t <= S.T.max; t += 0.5) temps.push(t);
        const phs = []; for (let p = S.pH.min; p <= S.pH.max + 1e-9; p += 0.1) phs.push(p);
        const redraw = () => {
          graph(gT, "ez-t-" + index, [S.T.min, S.T.max], [0, 20, 40, 60, 80, 100], (v) => v + "°", temps, (t) => activity(e, t, e.pH), (tr) => tr.T, denatureTemp(e));
          graph(gP, "ez-p-" + index, [S.pH.min, S.pH.max], [0, 2, 4, 6, 8, 10, 12, 14], (v) => String(v), phs, (p) => activity(e, e.T, p), (tr) => tr.pH, null);
        };
        redraw();
        unwatch = SS.watchWidth(gT.parentElement, redraw);
        const left = () => { box.querySelector(".ez-left").innerHTML = `Tests left: ${"●".repeat(DATA.attempts - tries.length)}${"○".repeat(tries.length)}`.replace(/●/g, '<span class="ez-dot is-on"></span>').replace(/○/g, '<span class="ez-dot"></span>'); };
        left();

        const animate = (dur, fn, end) => {
          if (stopAnim) stopAnim();
          if (SS.reducedMotion()) { fn(1); redraw(); if (end) end(); return; }
          let t = 0;
          stopAnim = SS.loop((dt) => {
            t = Math.min(1, t + dt / dur);
            fn(1 - Math.pow(1 - t, 3)); redraw();
            if (t >= 1) { stopAnim = null; if (end) end(); return false; }
          });
        };

        function test() {
          if (done) return;
          const T = Number(sT.value), pH = Number(Number(sP.value).toFixed(1));
          const act = activity(e, T, pH), dead = isDenatured(e, T);
          tries.push({ T, pH, act, dead });
          left();
          const fb = box.querySelector(".ht-feedback");
          const ok = act >= DATA.target;
          if (ok) { fb.innerHTML = `${SS.icon("check")}${Math.round(act)}% activity: tuned!`; fb.className = "ht-feedback pop right"; }
          else if (dead) { fb.innerHTML = `${SS.icon("flame")}Denatured! 0% activity. ${T} °C has wrecked its shape. Try: much cooler.`; fb.className = "ht-feedback pop wrong"; }
          else { fb.innerHTML = `${SS.icon("x")}${Math.round(act)}% activity. Hint: ${esc(hint(e, T, pH).join(" · "))}.`; fb.className = "ht-feedback pop wrong"; }
          if (window.SFX) (ok ? SFX.playCorrect() : dead || tries.length >= DATA.attempts ? SFX.playWrong() : null);
          pop = 0;
          animate(0.45, (k) => (pop = k), () => { if (ok || tries.length >= DATA.attempts) end(ok); });
          if (ok || tries.length >= DATA.attempts) { done = true; testBtn.disabled = true; }
        }

        function end(ok) {
          const s = starsFor(tries.length, ok);
          runs.push({ tuned: ok, attempts: tries.length, stars: s });
          const ex = box.querySelector(".phys-explain");
          ex.innerHTML = `<p><strong>${esc(e.name)} works best near ${e.T} °C and pH ${e.pH}</strong> (approximate).</p>
            <p>${ok ? "" : `Best try: ${Math.round(Math.max(...tries.map((t) => t.act)))}%. `}Below the optimum, molecules move slowly so the reaction is slow. Above it, the enzyme starts losing its shape; at ${denatureTemp(e)} °C or more it is denatured for good. The wrong pH also changes the shape of the active site.</p>`;
          ex.hidden = false; ex.classList.add("fade-in");
          animate(1.2, (k) => (reveal = k));
          const last = index === DATA.enzymes.length - 1;
          box.querySelector(".ht-actions").innerHTML = `<p class="ht-stars pop stars-${s}">${SS.stars(s)}</p><button type="button" class="btn" data-act="next">${last ? "See results" : "Next enzyme →"}</button>`;
          const next = box.querySelector('[data-act="next"]');
          next.addEventListener("click", () => { index++; if (last) finish(); else show(); });
          next.focus({ preventScroll: true });
        }
        testBtn.addEventListener("click", test);
        onKey = (ev) => {
          if (ev.key === "Enter" && !done && document.activeElement && document.activeElement.type === "range") { ev.preventDefault(); test(); }
        };
        document.addEventListener("keydown", onKey);
      }

      function finish() {
        stopAll();
        const score = runs.reduce((a, r) => a + r.stars, 0), max = DATA.enzymes.length * 3;
        Kit.results(box, {
          game: "biology/enzyme", title: "Enzyme Tuner", score, total: max, unit: "stars",
          message: message(score, max),
          details: [`Enzymes tuned: ${runs.filter((r) => r.tuned).length} of ${DATA.enzymes.length}`, { html: runs.map((r) => SS.stars(r.stars)).join(" ") }],
          xp: xpFor(runs, window.SuperScienceXPConfig.minigames["biology/enzyme"]),
          onAgain: start,
        });
      }

      start();
      return stopAll;
    },
  });
})();
