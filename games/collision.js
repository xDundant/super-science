/* Collision Predictor (#games/physics/collision): two carts on a frictionless track. Predict both final
 * velocities with the sliders, press Run, then watch the real collision.
 * CONVENTION: right is positive (a negative velocity means moving left). Units: kg, m/s, m, s.
 *
 * Physics (computed here, never typed in):
 *   momentum p = m v; kinetic energy KE = ½ m v²
 *   sticky (perfectly inelastic): v = (mA uA + mB uB) / (mA + mB)
 *   elastic: vA = ((mA − mB) uA + 2 mB uB) / (mA + mB),  vB = ((mB − mA) uB + 2 mA uA) / (mA + mB)
 * The run on screen is NOT drawn from those formulas: it is a step-by-step simulation in which each cart has a
 * stiff spring bumper (force K × squash, equal and opposite on the two carts), integrated with velocity Verlet
 * at a fixed time step. In a sticky round the bumpers latch at the moment of greatest squash (both carts then
 * have the same velocity). The tests check the simulation lands on the formulas.
 */
(function () {
  const momentum = (m, v) => m * v;
  const kinetic = (m, v) => 0.5 * m * v * v;
  const stickVelocity = (mA, uA, mB, uB) => (mA * uA + mB * uB) / (mA + mB);
  function elasticVelocities(mA, uA, mB, uB) {
    const M = mA + mB;
    return [((mA - mB) * uA + 2 * mB * uB) / M, ((mB - mA) * uB + 2 * mA * uA) / M];
  }
  // What the textbook formulas say happens in a round
  function exact(round) {
    const { A, B } = round;
    if (round.type === "stick") { const v = stickVelocity(A.m, A.u, B.m, B.u); return [v, v]; }
    return elasticVelocities(A.m, A.u, B.m, B.u);
  }

  // Cart widths grow a little with mass (just so heavier carts look bigger)
  const cartWidth = (m) => 0.7 + 0.15 * m;

  // Where the carts start: chosen so they touch `meet` seconds after the start, near the middle of the track
  function startPositions(round, cfg) {
    const { A, B } = round, wA = cartWidth(A.m), wB = cartWidth(B.m), L = cfg.track, tc = cfg.meet;
    let xc = L / 2 + ((A.u + B.u) * tc) / 2 - (wB - wA) / 2; // the contact point
    xc = Math.max(xc, 0.3 + wA + A.u * tc);                   // A starts on the track
    xc = Math.min(xc, L - 0.3 - wB + B.u * tc);               // B starts on the track
    return [xc - A.u * tc - wA / 2, xc - B.u * tc + wB / 2];  // cart centres
  }

  // Step-by-step run. Returns samples { t, xA, xB, vA, vB } and the final velocities.
  function simulate(round, cfg, opts = {}) {
    const { A, B } = round, wA = cartWidth(A.m), wB = cartWidth(B.m), K = cfg.stiffness, dt = cfg.dt;
    const every = opts.sampleEvery || 8;
    let [xA, xB] = startPositions(round, cfg), vA = A.u, vB = B.u, t = 0;
    let touched = false, apart = false, stuck = false, tTouch = null, tEnd = null, n = 0;
    const squash = () => xA + wA / 2 - (xB - wB / 2);
    const force = () => (stuck ? 0 : Math.max(0, K * squash())); // bumper push: on B to the right, on A to the left
    let F = force(), maxSquash = 0;
    const samples = [{ t, xA, xB, vA, vB }];
    const maxTime = cfg.meet + cfg.after + 2;
    let edge = false;
    while (t < maxTime) {
      // velocity Verlet: half kick, drift, new force, half kick
      vA -= (0.5 * dt * F) / A.m; vB += (0.5 * dt * F) / B.m;
      xA += vA * dt; xB += vB * dt;
      F = force();
      vA -= (0.5 * dt * F) / A.m; vB += (0.5 * dt * F) / B.m;
      t += dt; n++;
      const s = squash();
      if (!touched && s > 0) { touched = true; tTouch = t; }
      if (touched && !stuck) maxSquash = Math.max(maxSquash, s);
      // Sticky: latch when the carts stop closing in (greatest squash). Momentum is shared at one velocity.
      if (round.type === "stick" && touched && !stuck && vB - vA >= 0) {
        const v = (A.m * vA + B.m * vB) / (A.m + B.m);
        vA = vB = v; stuck = true; F = 0; tEnd = t;
      }
      if (round.type === "elastic" && touched && !apart && s <= 0) { apart = true; tEnd = t; }
      if (n % every === 0) samples.push({ t, xA, xB, vA, vB });
      if (tEnd !== null && t >= tEnd + cfg.after) break;
      if (xA - wA / 2 <= 0 || xB + wB / 2 >= cfg.track) { edge = true; break; }
    }
    if (samples[samples.length - 1].t !== t) samples.push({ t, xA, xB, vA, vB });
    return { samples, vA, vB, t, tTouch, tEnd, edge, maxSquash, wA, wB };
  }

  // The scale a guess is judged against: the fastest speed in the round, before or after
  const speedScale = (round, actual) => Math.max(Math.abs(round.A.u), Math.abs(round.B.u), Math.abs(actual[0]), Math.abs(actual[1]));
  // How far off the guess was: the worse cart, as a fraction of that scale
  function guessError(round, guess, actual) {
    const s = speedScale(round, actual);
    return Math.max(Math.abs(guess[0] - actual[0]), Math.abs(guess[1] - actual[1])) / s;
  }
  const EPS = 1e-9; // so a guess exactly on the edge (like 0.1 of 1) still counts as within it
  const starsFor = (err, close) => (err <= close.great + EPS ? 3 : err <= close.good + EPS ? 2 : err <= close.ok + EPS ? 1 : 0);
  // XP: +within10 for a guess within 10 %, +within25 for within 25 %
  const xpFor = (errors, xpCfg) => errors.reduce((sum, e) => sum + (e <= 0.10 + EPS ? xpCfg.within10 : e <= 0.25 + EPS ? xpCfg.within25 : 0), 0);

  function message(score, total) {
    const f = score / total;
    if (f >= 0.9) return "Collision expert! Momentum is always conserved and you used it every time";
    if (f >= 0.6) return "Sharp predictions! Remember: sticky loses kinetic energy, elastic keeps it";
    if (f >= 0.3) return "Good start. Add up the momentum before: it's the same after";
    return "Tricky! Start with total momentum (m × v for both carts): that never changes";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { momentum, kinetic, stickVelocity, elasticVelocities, exact, cartWidth, startPositions, simulate, speedScale, guessError, starsFor, xpFor, message };
  }
  if (typeof window === "undefined" || !window.SuperScience || !window.SuperScience.gameKit) return;

  /* ---------- On screen ---------- */
  const SS = window.SuperScience;
  const Kit = SS.gameKit;
  const esc = SS.escapeHTML;
  const AMBER = "#FFB300", CYAN = "#4DD9FF", GREEN = "#2EE59D", MUTED = "#A9B4D6";
  const COL = { A: AMBER, B: CYAN };
  const fmtV = (v) => (Math.abs(v) < 0.005 ? "0.0" : (v > 0 ? "+" : "−") + Math.abs(v).toFixed(1));
  const fmt2 = (v) => (Math.abs(v) < 0.005 ? "0.00" : (v < 0 ? "−" : "") + Math.abs(v).toFixed(2));
  const TYPE = { stick: "Sticky (perfectly inelastic)", elastic: "Elastic (bouncy)" };

  SS.registerGame({
    id: "physics/collision",
    subject: "Physics",
    icon: "arrow-right-left",
    title: "Collision Predictor",
    description: "Predict how two carts move after they crash, then watch.",
    status: "live",
    maxScore: 24,

    render(root) {
      const cfg = SS.gameData.collision;
      const box = document.createElement("div");
      box.className = "ht collision";
      root.appendChild(box);
      let index = 0, stars = [], errors = [], stopAnim = null, stopWatch = null, busy = false;
      const stopAll = () => { if (stopAnim) stopAnim(); if (stopWatch) stopWatch(); stopAnim = stopWatch = null; };

      function start() { index = 0; stars = []; errors = []; showRound(); }

      function showRound() {
        stopAll();
        busy = false;
        const round = cfg.rounds[index];
        const { A, B } = round;
        const total = stars.reduce((a, b) => a + b, 0);
        box.innerHTML = `
          <div class="game-progress"><span>Round ${index + 1} of ${cfg.rounds.length}</span><span aria-label="${total} stars so far">${SS.icon("star", { class: "is-filled" })}${total}</span></div>
          <p class="pr-title">${esc(TYPE[round.type])}</p>
          <p class="note ht-tip">${esc(round.tip)}</p>
          <div class="graph-wrap ht-stage"><svg class="ht-svg" role="img" aria-label="Cart A (${A.m} kg, ${fmtV(A.u)} m/s) on the left and cart B (${B.m} kg, ${fmtV(B.u)} m/s) on the right"></svg></div>
          <p class="note col-readout" aria-live="off"></p>
          <p class="note phys-caption">Frictionless, level track. Right is positive: a negative velocity means moving left. Each cart has a small spring bumper${round.type === "stick" ? " that latches in this round" : ""}. Masses in kg, velocities in m/s.</p>
          <p class="ht-feedback" aria-live="polite"></p>
          <div class="phys-explain" aria-live="polite"></div>
          <div class="ht-controls"></div>
          <div class="btn-row ht-actions"><button type="button" class="btn btn-launch" data-act="run">${SS.icon("play")}Run</button></div>`;

        const svg = box.querySelector(".ht-svg");
        const readout = box.querySelector(".col-readout");
        const feedback = box.querySelector(".ht-feedback");
        const explain = box.querySelector(".phys-explain");
        const controls = box.querySelector(".ht-controls");
        const runBtn = box.querySelector('[data-act="run"]');
        const g = cfg.guess;
        const fmtS = (v) => fmtV(Number(v)) + " m/s";
        const sA = Kit.nudgeSlider(controls, { id: "col-a", label: "Cart A after", min: g.min, max: g.max, step: g.step, value: g.start, format: fmtS, accent: "amber" });
        const sB = Kit.nudgeSlider(controls, { id: "col-b", label: "Cart B after", min: g.min, max: g.max, step: g.step, value: g.start, format: fmtS, accent: "cyan" });
        // Sticky: they leave together, so the two guesses move together
        if (round.type === "stick") {
          let syncing = false;
          const link = (from, to) => from.input.addEventListener("input", () => { if (syncing) return; syncing = true; to.set(Number(from.input.value)); syncing = false; });
          link(sA, sB); link(sB, sA);
        }
        const guess = () => [Number(sA.input.value), Number(sB.input.value)];

        let scene = null;
        function build() {
          const W = Math.max(260, Math.round(svg.parentElement.clientWidth || 600));
          const k = W / cfg.track, small = W < 500, font = small ? 11 : 13;
          const cartH = (m) => Math.min(60, 22 + 9 * m) * (small ? 0.8 : 1);
          const tallest = Math.max(cartH(A.m), cartH(B.m));
          // Rows from the top: B's velocity arrow, A's velocity arrow, the carts, the track, the mass labels
          const rowB = 24, rowA = rowB + 26, ground = rowA + 14 + tallest + 8, H = ground + 26;
          svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
          svg.innerHTML = "";
          SS.svgEl("rect", { x: 0, y: 0, width: W, height: H, fill: "#050912", rx: 10 }, svg);
          // Track with metre ticks
          SS.svgEl("line", { x1: 0, y1: ground, x2: W, y2: ground, stroke: MUTED, "stroke-width": 2 }, svg);
          for (let m = 1; m < cfg.track; m++) SS.svgEl("line", { x1: m * k, y1: ground, x2: m * k, y2: ground + 5, stroke: MUTED, "stroke-width": 1, opacity: 0.5 }, svg);
          const label = SS.svgEl("text", { x: 8, y: 14, fill: MUTED, "font-size": font - 1, "font-family": "system-ui, sans-serif" }, svg);
          label.textContent = "+ direction →";
          const cart = (name, m, row) => {
            const w = cartWidth(m) * k, h = cartH(m);
            const gEl = SS.svgEl("g", {}, svg);
            SS.svgEl("rect", { x: -w / 2, y: -h - 7, width: w, height: h, rx: 6, fill: COL[name], opacity: 0.9 }, gEl);
            SS.svgEl("circle", { cx: -w / 4, cy: -5, r: 5, fill: "#1b2238", stroke: MUTED }, gEl);
            SS.svgEl("circle", { cx: w / 4, cy: -5, r: 5, fill: "#1b2238", stroke: MUTED }, gEl);
            const t = SS.svgEl("text", { y: -h / 2 - 7 + font * 0.38, "text-anchor": "middle", fill: "#000", "font-size": font + 2, "font-weight": 900, "font-family": "system-ui, sans-serif" }, gEl);
            t.textContent = name;
            const mt = SS.svgEl("text", { y: 18, "text-anchor": "middle", fill: COL[name], "font-size": font, "font-weight": 700, "font-family": "system-ui, sans-serif" }, gEl);
            mt.textContent = `${m} kg`;
            // velocity arrow on its own row above the carts (so A's and B's never overlap)
            const arrow = SS.svgEl("g", { transform: `translate(0,${row - ground})` }, gEl);
            SS.svgEl("line", { x1: 0, y1: row - ground + 4 - (row - ground), x2: 0, y2: -h - 9 - (row - ground), stroke: COL[name], "stroke-width": 1, opacity: 0.3, "stroke-dasharray": "2 3" }, arrow);
            const line = SS.svgEl("line", { x1: 0, y1: 0, x2: 0, y2: 0, stroke: COL[name], "stroke-width": 2.5, "stroke-linecap": "round" }, arrow);
            const head = SS.svgEl("path", { fill: COL[name] }, arrow);
            const vt = SS.svgEl("text", { x: 0, y: -6, "text-anchor": "middle", fill: COL[name], "font-size": font, "font-weight": 700, "font-family": "system-ui, sans-serif" }, arrow);
            return { gEl, line, head, vt, w };
          };
          scene = { W, H, k, ground, A: cart("A", A.m, rowA), B: cart("B", B.m, rowB) };
          const [xA, xB] = startPositions(round, cfg);
          place(xA, xB, A.u, B.u);
        }
        function setArrow(c, v) {
          const len = Math.max(-1, Math.min(1, v / 5)) * 0.18 * scene.W;
          c.line.setAttribute("x2", len.toFixed(1));
          const d = Math.sign(len);
          c.head.setAttribute("d", Math.abs(len) < 2 ? "" : `M${(len + d * 7).toFixed(1)},0 L${len.toFixed(1)},-5 L${len.toFixed(1)},5 Z`);
          c.vt.textContent = fmtV(v) + " m/s";
        }
        function place(xA, xB, vA, vB) {
          scene.A.gEl.setAttribute("transform", `translate(${(xA * scene.k).toFixed(1)},${scene.ground})`);
          scene.B.gEl.setAttribute("transform", `translate(${(xB * scene.k).toFixed(1)},${scene.ground})`);
          setArrow(scene.A, vA); setArrow(scene.B, vB);
          // keep the speed labels inside the picture near the track ends
          [[scene.A, xA], [scene.B, xB]].forEach(([c, x]) => { const px = x * scene.k; c.vt.setAttribute("x", (Math.min(scene.W - 34, Math.max(34, px)) - px).toFixed(1)); });
          const p = momentum(A.m, vA) + momentum(B.m, vB);
          readout.textContent = `A ${fmtV(vA)} m/s · B ${fmtV(vB)} m/s · total momentum ${fmt2(p)} kg·m/s`;
        }

        runBtn.addEventListener("click", () => {
          if (busy) return;
          busy = true;
          runBtn.disabled = true;
          [sA, sB].forEach((s) => { s.input.disabled = true; s.buttons.forEach((b) => (b.disabled = true)); });
          const res = simulate(round, cfg);
          const S = res.samples, T = res.t;
          const rate = SS.reducedMotion() ? Math.max(cfg.playRate, T / 0.8) : cfg.playRate;
          let tau = 0, prev = 0, i = 0;
          stopAnim = SS.physicsLoop({
            step(h) { prev = tau; tau = Math.min(T, tau + h * rate); },
            render(alpha) {
              const tt = SS.lerp(prev, tau, alpha);
              while (i < S.length - 2 && S[i + 1].t <= tt) i++;
              const a = S[i], b = S[Math.min(i + 1, S.length - 1)];
              const u = b.t > a.t ? Math.min(1, (tt - a.t) / (b.t - a.t)) : 1;
              place(SS.lerp(a.xA, b.xA, u), SS.lerp(a.xB, b.xB, u), SS.lerp(a.vA, b.vA, u), SS.lerp(a.vB, b.vB, u));
              if (tau >= T) { stopAnim = null; done(res); return false; }
            },
          });
        });

        function done(res) {
          const actual = [res.vA, res.vB], gs = guess();
          const err = guessError(round, gs, actual), s = starsFor(err, cfg.close);
          stars.push(s); errors.push(err);
          const pct = Math.round(err * 100);
          feedback.innerHTML = SS.icon(s >= 2 ? "check" : "triangle-alert") + (s === 3 ? "Spot on!" : s === 2 ? "Close!" : s === 1 ? "Not bad" : "Way off") + ` Off by ${pct}% (of ${speedScale(round, actual).toFixed(1)} m/s, the fastest speed in this round)`;
          feedback.className = "ht-feedback pop " + (s >= 2 ? "right" : "wrong");
          const pB = momentum(A.m, A.u) + momentum(B.m, B.u), pA = momentum(A.m, res.vA) + momentum(B.m, res.vB);
          const kB = kinetic(A.m, A.u) + kinetic(B.m, B.u), kA = kinetic(A.m, res.vA) + kinetic(B.m, res.vB);
          const lost = kB - kA;
          explain.innerHTML = `
            <p class="ht-stars pop stars-${s}">${SS.stars(s)}</p>
            <p>Real: A <b>${fmtV(res.vA)} m/s</b>, B <b>${fmtV(res.vB)} m/s</b>. You said: A ${fmtV(gs[0])}, B ${fmtV(gs[1])}.</p>
            <table class="col-table"><thead><tr><th></th><th>Before</th><th>After</th></tr></thead><tbody>
              <tr><th>Momentum (kg·m/s)</th><td>${fmt2(pB)}</td><td>${fmt2(pA)}</td></tr>
              <tr><th>Kinetic energy (J)</th><td>${fmt2(kB)}</td><td>${fmt2(kA)}</td></tr>
            </tbody></table>
            <p><b>Momentum was conserved</b>: the carts push on each other equally and oppositely, and nothing outside pushes along the track, so the total m × v stays ${fmt2(pB)} kg·m/s.</p>
            <p>${round.type === "elastic"
              ? "<b>Kinetic energy was conserved too</b>: an elastic collision. The bumpers squash, then spring back and give all the energy back."
              : `<b>Kinetic energy was not conserved</b>: ${fmt2(lost)} J (${Math.round((lost / kB) * 100)}%) went into squashing the latched bumpers (in real life: heat, sound and dents). Sticking always loses the most kinetic energy that momentum allows.`}</p>`;
          if (window.SFX) (s >= 2 ? SFX.playCorrect() : SFX.playWrong());
          const last = index === cfg.rounds.length - 1;
          const actions = box.querySelector(".ht-actions");
          actions.innerHTML = `<button type="button" class="btn" data-act="next">${last ? "See results" : "Next round →"}</button>`;
          const next = actions.querySelector('[data-act="next"]');
          next.addEventListener("click", () => { index++; if (last) finish(); else showRound(); });
          next.focus({ preventScroll: true });
        }

        build();
        stopWatch = SS.watchWidth(svg.parentElement, () => { if (!busy) build(); });
        sA.input.focus({ preventScroll: true });
      }

      function finish() {
        stopAll();
        const score = stars.reduce((a, b) => a + b, 0), max = cfg.rounds.length * 3;
        Kit.results(box, {
          game: "physics/collision", title: "Collision Predictor", score, total: max, unit: "stars",
          message: message(score, max),
          details: [`Rounds within 10%: ${errors.filter((e) => e <= 0.1 + 1e-9).length} of ${cfg.rounds.length} · within 25%: ${errors.filter((e) => e <= 0.25 + 1e-9).length}`, { html: stars.map((n) => SS.stars(n)).join(" ") }],
          xp: xpFor(errors, window.SuperScienceXPConfig.minigames["physics/collision"]),
          onAgain: start,
        });
      }

      start();
      return stopAll;
    },
  });
})();
