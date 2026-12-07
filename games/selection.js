/* Minigame (Biology signature): Natural Selection Challenge (#games/biology/selection)
 * Choose the bark colour, the predator pressure and (in later levels) one bark switch partway through, then Run and
 * watch the bugs change generation by generation. 5 levels with different goals.
 * MODEL: a deterministic expected-value update (see games/data/selection.js), so the same settings always give the
 * same result. Builds on the natural selection concept (same eaten / camouflage rule).
 */
(function () {
  const W8 = typeof window !== "undefined" && window.SuperScience;
  const DATA = (W8 && W8.gameData && W8.gameData.selection) || require("./data/selection.js");

  // Chance a bug is eaten: stands out → pressure; camouflaged → pressure × camo
  const eaten = (colour, bark, pressure) => ((colour === "dark") !== (bark === "dark") ? pressure : pressure * DATA.camo);
  const fitness = (bark, pressure) => ({ wd: 1 - eaten("dark", bark, pressure), wl: 1 - eaten("light", bark, pressure) });
  // One generation of the expected-value update
  function step(p, N, bark, pressure) {
    const { wd, wl } = fitness(bark, pressure);
    const mean = p * wd + (1 - p) * wl;
    return { p: (p * wd) / mean, N: Math.min(DATA.K, N * mean * DATA.young) };
  }
  const barkAt = (settings, gen) => (settings.switchAt && gen > settings.switchAt ? (settings.background === "dark" ? "light" : "dark") : settings.background);

  // history[g] = { gen, p, N, bark } for g = 0 … generations (stops early if extinct)
  function simulate(level, settings) {
    let p = level.p0, N = DATA.K;
    const history = [{ gen: 0, p, N, bark: settings.background }];
    for (let g = 1; g <= level.generations; g++) {
      const bark = barkAt(settings, g);
      ({ p, N } = step(p, N, bark, settings.pressure));
      history.push({ gen: g, p, N, bark });
      if (N < DATA.extinct) break;
    }
    return history;
  }

  // Did this run meet the level's goal?  → { ok, why }
  function check(level, history) {
    const G = level.goal, last = history[history.length - 1];
    const minN = Math.min(...history.map((h) => h.N));
    if (last.N < DATA.extinct) return { ok: false, why: `The population went extinct at generation ${last.gen}.` };
    if (G.minN && minN < G.minN) return { ok: false, why: `The population fell to ${Math.round(minN)}, below ${G.minN}.` };
    const darkAt = (h) => h.p, lightAt = (h) => 1 - h.p;
    if (G.type === "reach") {
      const f = G.colour === "dark" ? darkAt : lightAt, hit = history.find((h) => f(h) >= G.at - 1e-12);
      return hit ? { ok: true, why: `${G.colour === "dark" ? "Dark" : "Light"} bugs reached ${pct(f(hit))} at generation ${hit.gen}.` }
        : { ok: false, why: `${G.colour === "dark" ? "Dark" : "Light"} bugs only got to ${pct(Math.max(...history.map(f)))}.` };
    }
    if (G.type === "band") {
      const out = history.find((h) => h.p < G.lo - 1e-12 || h.p > G.hi + 1e-12);
      return out ? { ok: false, why: `At generation ${out.gen} dark bugs were ${pct(out.p)}, outside ${pct(G.lo)}–${pct(G.hi)}.` }
        : { ok: true, why: `Dark bugs stayed between ${pct(G.lo)} and ${pct(G.hi)} the whole time.` };
    }
    if (G.type === "thereAndBack") {
      const i = history.findIndex((h) => h.p >= G.at - 1e-12);
      if (i < 0) return { ok: false, why: `Dark bugs never reached ${pct(G.at)} (best ${pct(Math.max(...history.map(darkAt)))}).` };
      const back = history.slice(i).find((h) => 1 - h.p >= G.at - 1e-12);
      return back ? { ok: true, why: `Dark reached ${pct(history[i].p)} at generation ${i}, then light reached ${pct(1 - back.p)} at generation ${back.gen}.` }
        : { ok: false, why: `Dark reached ${pct(G.at)} at generation ${i}, but light bugs never got back to ${pct(G.at)}.` };
    }
    return { ok: false, why: "" };
  }
  const pct = (x) => `${Math.round(x * 100)}%`;
  const starsFor = (runs) => DATA.stars.filter((t) => runs <= t).length;
  const xpFor = (stars, cfg) => stars.filter((s) => s > 0).length * cfg.perSolved;
  function message(score, total) {
    if (score === total) return "Evolution master! You steered every population";
    if (score >= total * 0.7) return "Great steering! Camouflage decides who survives";
    if (score >= total * 0.4) return "Getting there! Strong selection is fast, but it costs lives";
    return "Tricky! The bugs that blend in survive to have babies";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { eaten, fitness, step, barkAt, simulate, check, starsFor, xpFor, message };
  }
  if (!W8 || !W8.gameKit) return;

  /* ---------- On screen ---------- */
  const SS = window.SuperScience;
  const Kit = SS.gameKit;
  const esc = SS.escapeHTML;
  const BARK = { light: "#D9CBA3", dark: "#2A2622" };
  const BUG = { light: "#F1E9D2", dark: "#2F2A25" };
  const AMBER = "#FFB300", CYAN = "#4DD9FF", GREEN = "#2EE59D", MUTED = "#A9B4D6", RED = "#FF4D5E";
  const MAX_BUGS = 40;

  SS.registerGame({
    id: "biology/selection",
    subject: "Biology",
    icon: "bug",
    title: "Natural Selection Challenge",
    description: "Set the bark and the predators, then steer the bugs' colours. 5 levels.",
    status: "live",
    maxScore: DATA.levels.length * 3,

    render(root) {
      const box = document.createElement("div");
      box.className = "ht ns";
      root.appendChild(box);
      let index = 0, stars = [], stopAnim = null, unwatch = null;
      const stopAll = () => { if (stopAnim) stopAnim(); if (unwatch) unwatch(); stopAnim = unwatch = null; };
      function start() { index = 0; stars = []; showLevel(); }

      function showLevel() {
        stopAll();
        const L = DATA.levels[index], C = L.controls, total = stars.reduce((a, b) => a + b, 0);
        const settings = { background: C.background || "light", pressure: Math.max(C.pressure[0], 0.3), switchAt: 0 };
        let runs = 0, fails = 0, history = null, shown = 0, running = false, solved = false;
        box.innerHTML = `
          <div class="game-progress"><span>Level ${index + 1} of ${DATA.levels.length}</span><span aria-label="${total} stars so far">${SS.icon("star", { class: "is-filled" })}${total}</span></div>
          <p class="pr-title">${esc(L.title)}</p>
          <p class="ns-goal">${SS.icon("target")}${esc(L.text)}</p>
          <p class="note ht-tip">Simplified model: dark and light bugs, birds eat the ones that stand out (camouflaged bugs get eaten 10× less). Same settings, same result.</p>
          <div class="ns-stage">
            <div class="graph-wrap"><svg class="ns-field" role="img" aria-label="The bugs on the bark"></svg></div>
            <div class="graph-wrap"><svg class="ns-chart" role="img" aria-label="Percentage of dark bugs and population size by generation"></svg></div>
          </div>
          <div class="ns-controls">
            <div class="ns-row"><span class="ns-label">Bark colour${C.switch ? " (at the start)" : ""}</span>
              <div class="ns-chips" role="radiogroup" aria-label="Bark colour">
                ${["light", "dark"].map((b) => `<button type="button" class="chip ns-bark" role="radio" data-b="${b}" aria-checked="false"${C.background ? " disabled" : ""}><span class="ns-swatch" style="background:${BARK[b]}"></span>${b === "light" ? "Light" : "Dark"}</button>`).join("")}
                ${C.background ? `<span class="br-fixed">${SS.icon("lock")}fixed</span>` : ""}
              </div></div>
            <div class="ns-pressure"></div>
            ${C.switch ? `<div class="ns-row"><span class="ns-label">Switch the bark once?</span><div class="ns-chips"><button type="button" class="chip ns-switch" aria-pressed="false">${SS.icon("refresh-ccw-dot")}Switch the bark colour</button></div></div><div class="ns-when" hidden></div>` : ""}
          </div>
          <div class="btn-row"><button type="button" class="btn btn-launch" data-act="run">${SS.icon("play")}Run</button></div>
          <p class="ht-feedback" aria-live="polite"></p>
          <div class="phys-explain" hidden></div>
          <div class="btn-row ht-actions"></div>`;
        const pr = Kit.nudgeSlider(box.querySelector(".ns-pressure"), { id: "ns-pr", label: "Predator pressure", min: C.pressure[0], max: C.pressure[1], step: DATA.pressureStep, value: settings.pressure, format: (v) => Math.round(v * 100) + "%" });
        pr.input.addEventListener("input", () => { settings.pressure = Number(Number(pr.input.value).toFixed(2)); preview(); });
        let when = null;
        if (C.switch) {
          when = Kit.nudgeSlider(box.querySelector(".ns-when"), { id: "ns-when", label: "Switch after generation", min: 1, max: L.generations - 1, step: 1, value: Math.floor(L.generations / 2), format: String, accent: "cyan" });
          when.input.addEventListener("input", () => { if (settings.switchAt) settings.switchAt = Number(when.input.value); preview(); });
          const sw = box.querySelector(".ns-switch");
          sw.addEventListener("click", () => {
            if (running || solved) return;
            const on = sw.getAttribute("aria-pressed") !== "true";
            sw.setAttribute("aria-pressed", String(on));
            box.querySelector(".ns-when").hidden = !on;
            settings.switchAt = on ? Number(when.input.value) : 0;
            preview();
          });
        }
        const syncBark = () => box.querySelectorAll(".ns-bark").forEach((b) => { b.setAttribute("aria-checked", String(b.dataset.b === settings.background)); b.setAttribute("aria-pressed", String(b.dataset.b === settings.background)); });
        box.querySelectorAll(".ns-bark").forEach((b) => b.addEventListener("click", () => { if (running || solved) return; settings.background = b.dataset.b; syncBark(); preview(); }));
        syncBark();
        const field = box.querySelector(".ns-field"), chart = box.querySelector(".ns-chart");

        function drawField(h) {
          const { W, H, font } = SS.fit(field, 0.6, 0.6);
          SS.svgEl("rect", { x: 0, y: 0, width: W, height: H, fill: BARK[h.bark], rx: 10 }, field);
          const tex = Kit.rng(7);
          for (let i = 0; i < 26; i++) { const x = tex() * W; SS.svgEl("path", { d: `M${x},0 C${x + 12},${H * 0.33} ${x - 12},${H * 0.66} ${x + 6},${H}`, stroke: "rgba(0,0,0,0.12)", "stroke-width": 2 + tex() * 3, fill: "none" }, field); }
          const n = Math.round((MAX_BUGS * h.N) / DATA.K), dark = Math.round(n * h.p);
          const place = Kit.rng(1000 + index * 97 + h.gen * 7919), s = Math.max(6, W / 50);
          for (let i = 0; i < n; i++) {
            const x = s * 2 + place() * (W - s * 4), y = s * 2 + place() * (H - s * 5), a = place() * 360, c = i < dark ? "dark" : "light";
            const g = SS.svgEl("g", { transform: `translate(${x},${y}) rotate(${a})` }, field);
            for (const k of [-1, 0, 1]) for (const side of [-1, 1]) SS.svgEl("line", { x1: k * s * 0.5, y1: 0, x2: k * s * 0.5 - s * 0.25, y2: side * s * 0.95, stroke: "rgba(0,0,0,0.55)", "stroke-width": 1.2 }, g);
            SS.svgEl("ellipse", { cx: 0, cy: 0, rx: s, ry: s * 0.62, fill: BUG[c], stroke: "rgba(0,0,0,0.45)", "stroke-width": 1 }, g);
            SS.svgEl("circle", { cx: s * 1.05, cy: 0, r: s * 0.36, fill: BUG[c], stroke: "rgba(0,0,0,0.45)", "stroke-width": 1 }, g);
          }
          const label = `Generation ${h.gen}: ${pct(h.p)} dark, ${Math.round(h.N)} bugs`;
          SS.svgEl("rect", { x: 6, y: H - font * 2.2, width: label.length * font * 0.58 + 14, height: font * 1.8, rx: 6, fill: "rgba(0,0,0,0.72)" }, field);
          const t = SS.svgEl("text", { x: 13, y: H - font * 0.9, fill: "#fff", "font-size": font, "font-weight": 700, "font-family": "system-ui, sans-serif" }, field);
          t.textContent = label;
          field.setAttribute("aria-label", label);
        }

        function drawChart(hist, upto) {
          const { W, H, font } = SS.fit(chart, 0.62, 0.6);
          const gens = L.generations, step2 = gens > 10 ? 2 : 1;
          const ticks = []; for (let g = 0; g <= gens; g += step2) ticks.push(g);
          const a = SS.axes(chart, { W, H, font, id: "ns-c" + index, x: [0, gens], y: [0, 100], xTicks: ticks, yTicks: [0, 20, 40, 60, 80, 100], yFmt: (v) => v + "%", xLabel: "generation", pad: { left: 44, bottom: 36 } });
          const band = (lo, hi) => SS.svgEl("rect", { x: a.sx(0), y: a.sy(hi), width: a.sx(gens) - a.sx(0), height: a.sy(lo) - a.sy(hi), fill: "rgba(46,229,157,0.14)" }, chart);
          const G = L.goal;
          if (G.type === "reach") G.colour === "dark" ? band(G.at * 100, 100) : band(0, (1 - G.at) * 100);
          if (G.type === "band") band(G.lo * 100, G.hi * 100);
          if (G.type === "thereAndBack") { band(G.at * 100, 100); band(0, (1 - G.at) * 100); }
          if (G.minN) SS.svgEl("line", { x1: a.sx(0), x2: a.sx(gens), y1: a.sy((G.minN / DATA.K) * 100), y2: a.sy((G.minN / DATA.K) * 100), stroke: RED, "stroke-width": 1.5, "stroke-dasharray": "5 4" }, chart);
          if (settings.switchAt) {
            SS.svgEl("line", { x1: a.sx(settings.switchAt), x2: a.sx(settings.switchAt), y1: a.sy(0), y2: a.sy(100), stroke: MUTED, "stroke-width": 1.5, "stroke-dasharray": "3 3" }, chart);
            const t = SS.svgEl("text", { x: a.sx(settings.switchAt) + 4, y: a.sy(50), fill: MUTED, "font-size": font * 0.9, "font-family": "system-ui, sans-serif" }, chart);
            t.textContent = "switch";
          }
          if (hist) {
            const pts = (f) => {
              const out = [];
              for (let g = 0; g < hist.length && g <= Math.floor(upto); g++) out.push([a.sx(g), a.sy(f(hist[g]))]);
              const g0 = Math.floor(upto), fr = upto - g0;
              if (fr > 0 && hist[g0 + 1]) out.push([a.sx(g0 + fr), a.sy(f(hist[g0]) + (f(hist[g0 + 1]) - f(hist[g0])) * fr)]);
              return out;
            };
            const pN = pts((h) => (h.N / DATA.K) * 100), pP = pts((h) => h.p * 100);
            if (pN.length > 1) SS.svgEl("path", { d: SS.pathD(pN), fill: "none", stroke: CYAN, "stroke-width": 2, "stroke-dasharray": "6 4" }, chart);
            if (pP.length > 1) SS.svgEl("path", { d: SS.pathD(pP), fill: "none", stroke: AMBER, "stroke-width": 3 }, chart);
            const lastPt = pP[pP.length - 1];
            if (lastPt) SS.svgEl("circle", { cx: lastPt[0], cy: lastPt[1], r: 5, fill: AMBER, stroke: "#000", "stroke-width": 2 }, chart);
          }
          const t1 = SS.svgEl("text", { x: a.sx(0) + 6, y: font + 4, fill: AMBER, "font-size": font * 0.9, "font-weight": 800, "font-family": "system-ui, sans-serif" }, chart);
          t1.textContent = "% dark";
          const t2 = SS.svgEl("text", { x: a.sx(0) + 6 + font * 4.4, y: font + 4, fill: CYAN, "font-size": font * 0.9, "font-weight": 800, "font-family": "system-ui, sans-serif" }, chart);
          t2.textContent = `- - population (of ${DATA.K})`;
        }
        // Before a run: the field shows generation 0 with the chosen bark, the chart shows the goal zone
        function preview() { if (running) return; history = null; shown = 0; redraw(); }
        const startState = () => ({ gen: 0, p: L.p0, N: DATA.K, bark: settings.background });
        const redraw = () => { drawField(history ? history[Math.min(Math.floor(shown), history.length - 1)] : startState()); drawChart(history, shown); };
        redraw();
        unwatch = SS.watchWidth(field.parentElement, redraw);

        const setDisabled = (d) => box.querySelectorAll(".ns-controls button, .ns-controls input").forEach((el) => { if (!(C.background && el.classList.contains("ns-bark"))) el.disabled = d; });
        function run(isSolution) {
          if (running) return;
          running = true; runs++;
          setDisabled(true);
          box.querySelector('[data-act="run"]').disabled = true;
          box.querySelector(".ht-feedback").textContent = "";
          box.querySelector(".ht-actions").innerHTML = "";
          box.querySelector(".phys-explain").hidden = true;
          history = simulate(L, settings);
          const end = history.length - 1;
          const finishRun = () => {
            running = false; shown = end; redraw();
            const r = check(L, history), fb = box.querySelector(".ht-feedback"), actions = box.querySelector(".ht-actions");
            const ex = box.querySelector(".phys-explain");
            const { wd, wl } = fitness(settings.background, settings.pressure);
            ex.innerHTML = `<p><strong>${esc(r.why)}</strong></p><p>On ${settings.background} bark at ${Math.round(settings.pressure * 100)}% pressure, a dark bug survives ${Math.round(wd * 100)}% of the time and a light one ${Math.round(wl * 100)}%. The better-hidden colour leaves more young, so its share grows each generation: p' = p·wd ÷ (p·wd + (1 − p)·wl).${settings.switchAt ? " After the switch the advantage flips." : ""}</p>`;
            ex.hidden = false; ex.classList.add("fade-in");
            const last = index === DATA.levels.length - 1;
            if (r.ok && !isSolution) {
              solved = true;
              const s = starsFor(runs);
              fb.innerHTML = `${SS.icon("check")}Goal met in ${runs} run${runs > 1 ? "s" : ""}!`; fb.className = "ht-feedback pop right";
              if (window.SFX) SFX.playCorrect();
              actions.innerHTML = `<p class="ht-stars pop stars-${s}">${SS.stars(s)}</p><button type="button" class="btn" data-act="next">${last ? "See results" : "Next level →"}</button>`;
              actions.querySelector('[data-act="next"]').addEventListener("click", () => { stars.push(s); index++; if (last) finish(); else showLevel(); });
              actions.querySelector('[data-act="next"]').focus({ preventScroll: true });
              return;
            }
            if (isSolution) {
              solved = true;
              fb.innerHTML = `This stored solution works: ${settings.background} bark, ${Math.round(settings.pressure * 100)}% pressure${settings.switchAt ? `, switch after generation ${settings.switchAt}` : ""}.`; fb.className = "ht-feedback";
              actions.innerHTML = `<button type="button" class="btn" data-act="next">${last ? "See results" : "Next level →"}</button>`;
              actions.querySelector('[data-act="next"]').addEventListener("click", () => { stars.push(0); index++; if (last) finish(); else showLevel(); });
              actions.querySelector('[data-act="next"]').focus({ preventScroll: true });
              return;
            }
            fails++;
            fb.innerHTML = `${SS.icon("x")}Not this time. Change a setting and run again.`; fb.className = "ht-feedback pop wrong";
            if (window.SFX) SFX.playWrong();
            setDisabled(false);
            box.querySelector('[data-act="run"]').disabled = false;
            if (fails >= DATA.showAfter) {
              actions.innerHTML = `<button type="button" class="btn btn-secondary" data-act="show">${SS.icon("eye")}Show a solution (0 stars)</button>`;
              actions.querySelector('[data-act="show"]').addEventListener("click", () => {
                const sol = L.solution;
                settings.background = sol.background; settings.pressure = sol.pressure; settings.switchAt = sol.switchAt;
                syncBark(); pr.set(sol.pressure);
                if (C.switch) { box.querySelector(".ns-switch").setAttribute("aria-pressed", String(!!sol.switchAt)); box.querySelector(".ns-when").hidden = !sol.switchAt; if (sol.switchAt) when.set(sol.switchAt); }
                settings.switchAt = sol.switchAt; settings.pressure = sol.pressure;
                run(true);
              });
            }
          };
          if (SS.reducedMotion()) { finishRun(); return; }
          shown = 0;
          const perGen = 0.42;
          stopAnim = SS.loop((dt) => {
            shown = Math.min(end, shown + dt / perGen);
            redraw();
            if (shown >= end) { stopAnim = null; finishRun(); return false; }
          });
        }
        box.querySelector('[data-act="run"]').addEventListener("click", () => run(false));
      }

      function finish() {
        stopAll();
        const score = stars.reduce((a, b) => a + b, 0), max = DATA.levels.length * 3;
        Kit.results(box, {
          game: "biology/selection", title: "Natural Selection Challenge", score, total: max, unit: "stars",
          message: message(score, max),
          details: [`Levels solved: ${stars.filter((s) => s > 0).length} of ${DATA.levels.length}`, { html: stars.map((n) => SS.stars(n)).join(" ") }],
          xp: xpFor(stars, window.SuperScienceXPConfig.minigames["biology/selection"]),
          onAgain: start,
        });
      }

      start();
      return stopAll;
    },
  });
})();
