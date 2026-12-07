/* Minigame (Biology signature): Food Web Balancer (#games/biology/foodweb)
 * Set the starting rabbits, starting foxes and grass growth (carrying capacity K), press Run, and watch a live
 * population graph for 60 time units. Goal: neither species drops below its extinction threshold. 5 levels.
 * MODEL: logistic prey with predation, solved with fixed-step RK4 (see games/data/foodweb.js).
 */
(function () {
  const W8 = typeof window !== "undefined" && window.SuperScience;
  const DATA = (W8 && W8.gameData && W8.gameData.foodweb) || require("./data/foodweb.js");

  // The rates of change for the level's parameters P = { r, a, b, m } and grass K
  const deriv = (P, K, x, y) => [P.r * x * (1 - x / K) - P.a * x * y, P.b * P.a * x * y - P.m * y];

  // One RK4 step of size dt; populations can't go below 0
  function rk4(P, K, x, y, dt) {
    const k1 = deriv(P, K, x, y);
    const k2 = deriv(P, K, x + (dt / 2) * k1[0], y + (dt / 2) * k1[1]);
    const k3 = deriv(P, K, x + (dt / 2) * k2[0], y + (dt / 2) * k2[1]);
    const k4 = deriv(P, K, x + dt * k3[0], y + dt * k3[1]);
    return [
      Math.max(0, x + (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0])),
      Math.max(0, y + (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1])),
    ];
  }

  // Run the model: samples [{ t, x, y }] every sampleEvery steps, the lowest values, and when each first went extinct
  function simulate(P, s, dt = DATA.dt, T = DATA.T) {
    let x = s.rabbits, y = s.foxes;
    const steps = Math.round(T / dt), every = Math.max(1, Math.round((DATA.sampleEvery * DATA.dt) / dt));
    const samples = [{ t: 0, x, y }];
    let minX = x, minY = y, deadX = null, deadY = null;
    const TH = DATA.threshold;
    if (x < TH.rabbits) deadX = 0;
    if (y < TH.foxes) deadY = 0;
    for (let i = 1; i <= steps; i++) {
      [x, y] = rk4(P, s.K, x, y, dt);
      const t = i * dt;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (deadX === null && x < TH.rabbits) deadX = t;
      if (deadY === null && y < TH.foxes) deadY = t;
      if (i % every === 0) samples.push({ t, x, y });
    }
    return { samples, minX, minY, deadX, deadY, ok: deadX === null && deadY === null, end: { x, y } };
  }
  // The coexistence point: where both rates are zero (exists if K > m / (b·a))
  const equilibrium = (P, K) => { const x = P.m / (P.b * P.a); return { x, y: (P.r / P.a) * (1 - x / K) }; };

  const starsFor = (runs) => DATA.stars.filter((t) => runs <= t).length;
  const xpFor = (stars, cfg) => stars.filter((s) => s > 0).length * cfg.perSolved;
  function message(score, total) {
    if (score === total) return "Perfect ecologist! Every food web balanced";
    if (score >= total * 0.7) return "Great balancing! Foxes need rabbits, rabbits need grass";
    if (score >= total * 0.4) return "Getting there! Too many foxes eat themselves out of food";
    return "Tricky! Try starting near the balance point, with plenty of grass";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { deriv, rk4, simulate, equilibrium, starsFor, xpFor, message };
  }
  if (!W8 || !W8.gameKit) return;

  /* ---------- On screen ---------- */
  const SS = window.SuperScience;
  const Kit = SS.gameKit;
  const esc = SS.escapeHTML;
  const RAB = "#E8DCC8", FOX = "#FF8A3D", GRASS = "#2EE59D", MUTED = "#A9B4D6", RED = "#FF4D5E";
  const niceMax = (v) => { const steps = [10, 20, 25, 50, 100, 150, 200, 250, 300, 400, 500, 600, 800, 1000]; return steps.find((s) => s >= v * 1.05) || Math.ceil(v / 100) * 100; };

  SS.registerGame({
    id: "biology/foodweb",
    subject: "Biology",
    icon: "rabbit",
    title: "Food Web Balancer",
    description: "Rabbits, foxes and grass: set the start and keep both alive for 60 time units. 5 levels.",
    status: "live",
    maxScore: DATA.levels.length * 3,

    render(root) {
      const box = document.createElement("div");
      box.className = "ht fw";
      root.appendChild(box);
      let index = 0, stars = [], stopAnim = null, unwatch = null;
      const stopAll = () => { if (stopAnim) stopAnim(); if (unwatch) unwatch(); stopAnim = unwatch = null; };
      function start() { index = 0; stars = []; showLevel(); }

      function showLevel() {
        stopAll();
        const L = DATA.levels[index], S = DATA.sliders, TH = DATA.threshold, total = stars.reduce((a, b) => a + b, 0);
        const fixed = L.fixed || {};
        const settings = { rabbits: fixed.rabbits || 50, foxes: fixed.foxes || 20, K: fixed.K || 300 };
        let runs = 0, fails = 0, result = null, shownT = 0, running = false;
        box.innerHTML = `
          <div class="game-progress"><span>Level ${index + 1} of ${DATA.levels.length}</span><span aria-label="${total} stars so far">${SS.icon("star", { class: "is-filled" })}${total}</span></div>
          <p class="pr-title">${esc(L.title)}</p>
          <p class="ns-goal">${SS.icon("target")}${esc(L.text)} Rabbits must stay at ${TH.rabbits} or more, foxes at ${TH.foxes} or more.</p>
          <p class="note ht-tip">Simplified model: rabbits grow until the grass runs out, foxes eat rabbits and starve without them. Grass growth K = the most rabbits the meadow can feed.</p>
          <div class="fw-stage">
            <div class="graph-wrap"><svg class="fw-meadow" role="img" aria-label="The meadow"></svg></div>
            <div class="graph-wrap"><svg class="fw-graph" role="img" aria-label="Rabbits and foxes over time"></svg></div>
          </div>
          <div class="fw-sliders"></div>
          <div class="btn-row"><button type="button" class="btn btn-launch" data-act="run">${SS.icon("play")}Run</button></div>
          <p class="ht-feedback" aria-live="polite"></p>
          <div class="phys-explain" hidden></div>
          <div class="btn-row ht-actions"></div>`;
        const sl = box.querySelector(".fw-sliders"), ctl = {};
        const mk = (key, label, accent, fmt) => {
          ctl[key] = Kit.nudgeSlider(sl, { id: "fw-" + key, label: label + (fixed[key] ? " (fixed)" : ""), min: S[key].min, max: S[key].max, step: S[key].step, value: settings[key], format: fmt, accent });
          ctl[key].input.addEventListener("input", () => { settings[key] = Number(ctl[key].input.value); preview(); });
          if (fixed[key]) { ctl[key].input.disabled = true; ctl[key].buttons.forEach((b) => (b.disabled = true)); }
        };
        mk("rabbits", "Starting rabbits", "amber", String);
        mk("foxes", "Starting foxes", "cyan", String);
        mk("K", "Grass growth K", "amber", String);
        const meadow = box.querySelector(".fw-meadow"), graph = box.querySelector(".fw-graph");

        const valueAt = (t) => {
          if (!result) return { x: settings.rabbits, y: settings.foxes };
          const sm = result.samples, f = t / (DATA.sampleEvery * DATA.dt), i = Math.min(sm.length - 1, Math.floor(f)), j = Math.min(sm.length - 1, i + 1), k = f - i;
          return { x: sm[i].x + (sm[j].x - sm[i].x) * k, y: sm[i].y + (sm[j].y - sm[i].y) * k };
        };

        function drawMeadow() {
          const { W, H, font } = SS.fit(meadow, 0.5, 0.78);
          const v = valueAt(shownT);
          SS.svgEl("rect", { x: 0, y: 0, width: W, height: H, rx: 10, fill: "#16301F" }, meadow);
          // grass tufts: more grass = taller tufts
          const tuft = Kit.rng(11), gh = 6 + 14 * (settings.K / S.K.max);
          for (let i = 0; i < 40; i++) { const x = tuft() * W, y = 14 + tuft() * (H - 20); SS.svgEl("path", { d: `M${x - 4},${y} L${x},${y - gh} L${x + 4},${y}`, fill: "rgba(46,229,157,0.35)" }, meadow); }
          const pos = Kit.rng(99 + index);
          const nR = Math.min(40, Math.round(v.x / 10)), nF = Math.min(20, Math.round(v.y / 2)), s = Math.max(5, W / 70);
          const spots = Array.from({ length: 60 }, () => [s * 3 + pos() * (W - s * 6), s * 3 + pos() * (H - s * 8)]);
          for (let i = 0; i < nR; i++) {
            const [x, y] = spots[i];
            SS.svgEl("ellipse", { cx: x, cy: y, rx: s, ry: s * 0.75, fill: RAB }, meadow);
            SS.svgEl("ellipse", { cx: x + s * 0.5, cy: y - s * 1.1, rx: s * 0.22, ry: s * 0.6, fill: RAB }, meadow);
            SS.svgEl("ellipse", { cx: x + s * 0.95, cy: y - s * 1.0, rx: s * 0.22, ry: s * 0.6, fill: RAB }, meadow);
          }
          for (let i = 0; i < nF; i++) {
            const [x, y] = spots[59 - i];
            SS.svgEl("path", { d: `M${x - s * 1.3},${y + s * 0.6} L${x + s * 1.3},${y + s * 0.6} L${x},${y - s * 1.1} Z`, fill: FOX }, meadow);
            SS.svgEl("path", { d: `M${x - s * 0.7},${y - s * 0.3} l${-s * 0.3},${-s * 1.2} l${s * 0.7},${s * 0.6} Z M${x + s * 0.7},${y - s * 0.3} l${s * 0.3},${-s * 1.2} l${-s * 0.7},${s * 0.6} Z`, fill: FOX }, meadow);
          }
          const label = `t = ${shownT.toFixed(0)}: ${Math.round(v.x)} rabbits, ${Math.round(v.y)} foxes`;
          SS.svgEl("rect", { x: 6, y: H - font * 2.2, width: label.length * font * 0.58 + 14, height: font * 1.8, rx: 6, fill: "rgba(0,0,0,0.72)" }, meadow);
          const t = SS.svgEl("text", { x: 13, y: H - font * 0.9, fill: "#fff", "font-size": font, "font-weight": 700, "font-family": "system-ui, sans-serif" }, meadow);
          t.textContent = label;
          meadow.setAttribute("aria-label", label);
        }

        function drawGraph() {
          const { W, H, font } = SS.fit(graph, 0.66, 0.6);
          const sm = result ? result.samples : [{ t: 0, x: settings.rabbits, y: settings.foxes }];
          const maxR = niceMax(Math.max(...sm.map((p) => p.x), TH.rabbits * 2)), maxF = niceMax(Math.max(...sm.map((p) => p.y), TH.foxes * 2));
          const yT = [0, maxR / 2, maxR];
          const a = SS.axes(graph, { W, H, font, id: "fw-g" + index, x: [0, DATA.T], y: [0, maxR], xTicks: [0, 10, 20, 30, 40, 50, 60], yTicks: yT, yFmt: (v) => String(Math.round(v)), xLabel: "time", pad: { left: 40, right: 36, bottom: 36, top: 22 } });
          // right-hand axis for foxes
          const fy = (v) => a.sy((v / maxF) * maxR);
          [0, maxF / 2, maxF].forEach((v) => { const t = SS.svgEl("text", { x: W - 32, y: fy(v) + font * 0.35, fill: FOX, "font-size": font, "font-family": "system-ui, sans-serif" }, graph); t.textContent = String(Math.round(v)); });
          SS.svgEl("line", { x1: a.sx(0), x2: a.sx(DATA.T), y1: a.sy(TH.rabbits), y2: a.sy(TH.rabbits), stroke: RAB, "stroke-width": 1.2, "stroke-dasharray": "5 4", opacity: 0.7 }, graph);
          SS.svgEl("line", { x1: a.sx(0), x2: a.sx(DATA.T), y1: fy(TH.foxes), y2: fy(TH.foxes), stroke: FOX, "stroke-width": 1.2, "stroke-dasharray": "5 4", opacity: 0.7 }, graph);
          const pts = (f, sy) => sm.filter((p) => p.t <= shownT + 1e-9).map((p) => [a.sx(p.t), sy(f(p))]);
          const pR = pts((p) => p.x, a.sy), pF = pts((p) => p.y, fy);
          if (pR.length > 1) SS.svgEl("path", { d: SS.pathD(pR), fill: "none", stroke: RAB, "stroke-width": 2.5 }, graph);
          if (pF.length > 1) SS.svgEl("path", { d: SS.pathD(pF), fill: "none", stroke: FOX, "stroke-width": 2.5 }, graph);
          const dot = (p, c) => p && SS.svgEl("circle", { cx: p[0], cy: p[1], r: 4.5, fill: c, stroke: "#000", "stroke-width": 1.5 }, graph);
          dot(pR[pR.length - 1], RAB); dot(pF[pF.length - 1], FOX);
          const lg = (txt, x, c) => { const t = SS.svgEl("text", { x, y: font + 2, fill: c, "font-size": font * 0.95, "font-weight": 800, "font-family": "system-ui, sans-serif" }, graph); t.textContent = txt; };
          lg("rabbits (left)", a.sx(0), RAB); lg("foxes (right)", a.sx(0) + font * 8, FOX);
        }
        const redraw = () => { drawMeadow(); drawGraph(); };
        function preview() { if (running) return; result = null; shownT = 0; redraw(); }
        redraw();
        unwatch = SS.watchWidth(meadow.parentElement, redraw);

        const setDisabled = (d) => Object.entries(ctl).forEach(([k, c]) => { if (fixed[k]) return; c.input.disabled = d; c.buttons.forEach((b) => (b.disabled = d)); });
        function run(isSolution) {
          if (running) return;
          running = true; runs++;
          setDisabled(true);
          const runBtn = box.querySelector('[data-act="run"]');
          runBtn.disabled = true;
          box.querySelector(".ht-feedback").textContent = "";
          box.querySelector(".ht-actions").innerHTML = "";
          box.querySelector(".phys-explain").hidden = true;
          result = simulate(L, settings);
          const done = () => {
            running = false; shownT = DATA.T; redraw();
            const fb = box.querySelector(".ht-feedback"), actions = box.querySelector(".ht-actions"), ex = box.querySelector(".phys-explain");
            const eq = equilibrium(L, settings.K), last = index === DATA.levels.length - 1;
            const why = result.ok ? `Both survived. Lowest: ${Math.round(result.minX)} rabbits, ${result.minY.toFixed(1)} foxes.`
              : result.deadY !== null && (result.deadX === null || result.deadY <= result.deadX) ? `The foxes dropped below ${TH.foxes} at t ≈ ${result.deadY.toFixed(1)}.`
              : `The rabbits dropped below ${TH.rabbits} at t ≈ ${result.deadX.toFixed(1)}.`;
            ex.innerHTML = `<p><strong>${esc(why)}</strong></p><p>${eq.y > 0
              ? `Balance point for this grass: about ${Math.round(eq.x)} rabbits and ${eq.y.toFixed(1)} foxes (where both stop changing). Starting far from it makes bigger swings: lots of rabbits feed a fox boom, which then crashes the rabbits.`
              : `With this little grass the meadow can't feed enough rabbits to support any foxes (it needs more than ${Math.round(eq.x)} rabbits). More grass growth helps.`}</p>`;
            ex.hidden = false; ex.classList.add("fade-in");
            const nextBtn = (st) => {
              actions.insertAdjacentHTML("beforeend", `<button type="button" class="btn" data-act="next">${last ? "See results" : "Next level →"}</button>`);
              const nb = actions.querySelector('[data-act="next"]');
              nb.addEventListener("click", () => { stars.push(st); index++; if (last) finish(); else showLevel(); });
              nb.focus({ preventScroll: true });
            };
            if (isSolution) {
              fb.innerHTML = `This stored solution works: ${settings.rabbits} rabbits, ${settings.foxes} foxes, grass ${settings.K}.`; fb.className = "ht-feedback";
              nextBtn(0); return;
            }
            if (result.ok) {
              const s = starsFor(runs);
              fb.innerHTML = `${SS.icon("check")}Both species made it to t = ${DATA.T}!`; fb.className = "ht-feedback pop right";
              if (window.SFX) SFX.playCorrect();
              actions.innerHTML = `<p class="ht-stars pop stars-${s}">${SS.stars(s)}</p>`;
              nextBtn(s); return;
            }
            fails++;
            fb.innerHTML = `${SS.icon("x")}Extinction! Change the start and run again.`; fb.className = "ht-feedback pop wrong";
            if (window.SFX) SFX.playWrong();
            setDisabled(false); runBtn.disabled = false;
            if (fails >= DATA.showAfter) {
              actions.innerHTML = `<button type="button" class="btn btn-secondary" data-act="show">${SS.icon("eye")}Show a solution (0 stars)</button>`;
              actions.querySelector('[data-act="show"]').addEventListener("click", () => {
                for (const k of ["rabbits", "foxes", "K"]) { ctl[k].set(L.solution[k]); settings[k] = L.solution[k]; }
                run(true);
              });
            }
          };
          if (SS.reducedMotion()) { done(); return; }
          shownT = 0;
          const seconds = 6;
          stopAnim = SS.loop((dt) => {
            shownT = Math.min(DATA.T, shownT + (dt * DATA.T) / seconds);
            redraw();
            if (shownT >= DATA.T) { stopAnim = null; done(); return false; }
          });
        }
        box.querySelector('[data-act="run"]').addEventListener("click", () => run(false));
      }

      function finish() {
        stopAll();
        const score = stars.reduce((a, b) => a + b, 0), max = DATA.levels.length * 3;
        Kit.results(box, {
          game: "biology/foodweb", title: "Food Web Balancer", score, total: max, unit: "stars",
          message: message(score, max),
          details: [`Levels solved: ${stars.filter((s) => s > 0).length} of ${DATA.levels.length}`, { html: stars.map((n) => SS.stars(n)).join(" ") }],
          xp: xpFor(stars, window.SuperScienceXPConfig.minigames["biology/foodweb"]),
          onAgain: start,
        });
      }

      start();
      return stopAll;
    },
  });
})();
