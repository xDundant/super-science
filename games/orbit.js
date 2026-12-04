/* Minigame (Physics signature): Orbit Launcher (#games/physics/orbit)
 * Top view of a planet and a satellite that starts at distance r = 1, moving sideways. Pick the
 * launch speed and press Launch. The motion is worked out step by step with velocity Verlet
 * (a fixed time step), in SCALED UNITS (GM = 1, start distance r = 1), then played back smoothly.
 * 4 levels × 3 tries: clear on try 1 = 3 stars, try 2 = 2 stars, try 3 = 1 star.
 * Levels live in games/data/orbit.js.
 */
(function () {
  /* ---------- Physics and rules (no screen code, so they can be tested in Node) ---------- */
  const Kit = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameKit) || require("./kit.js");

  // Gravity's pull (acceleration) at (x, y): a = −GM r̂ / r², pointing at the planet's centre.
  function accel(x, y, GM) {
    const r2 = x * x + y * y, r = Math.sqrt(r2), k = -GM / (r2 * r);
    return [k * x, k * y];
  }

  // Energy per kilogram (scaled): E = ½v² − GM/r. Negative = bound (it comes back), ≥ 0 = escapes.
  const energy = (x, y, vx, vy, GM) => 0.5 * (vx * vx + vy * vy) - GM / Math.hypot(x, y);

  // The orbit's shape from one moment's position and velocity (Kepler's laws, exact for two bodies):
  //   h = x·vy − y·vx (angular momentum per kg), e = √(1 + 2Eh²/GM²),
  //   closest r = h² / (GM(1 + e)), farthest r = h² / (GM(1 − e)) (only if E < 0)
  function elements(x, y, vx, vy, GM) {
    const E = energy(x, y, vx, vy, GM), h = x * vy - y * vx;
    const e = Math.sqrt(Math.max(0, 1 + (2 * E * h * h) / (GM * GM)));
    return { E, h, e, rmin: (h * h) / (GM * (1 + e)), rmax: E < 0 ? (h * h) / (GM * (1 - e)) : Infinity };
  }

  // Speeds at the start distance r0 (all computed, never typed in):
  //   circular  v = √(GM/r)          escape  v = √(2GM/r) = √2 × circular
  //   graze     the fastest launch that still hits a planet of radius R: its closest approach is R,
  //             from energy + angular momentum: v² = 2GM·R / (r0(r0 + R))
  const circularSpeed = (cfg) => Math.sqrt(cfg.GM / cfg.r0);
  const escapeSpeed = (cfg) => Math.sqrt(2 * cfg.GM / cfg.r0);
  const grazeSpeed = (cfg) => Math.sqrt((2 * cfg.GM * cfg.planetRadius) / (cfg.r0 * (cfg.r0 + cfg.planetRadius)));

  // Launch at speed v (sideways, from (r0, 0)) and follow it with velocity Verlet, fixed step dt:
  //   x += v·dt + ½a·dt²,  then a' = a(x),  v += ½(a + a')·dt
  // Stops when it crashes, completes one full lap, leaves the view, or after maxTime.
  // Returns { kind: "crash" | "orbit" | "escape", rmin, rmax, e, measured, t, samples, drift, E0 }.
  //   measured = true when rmin/rmax were seen over a whole lap; otherwise they come from elements().
  //   drift = the largest change in energy during the run (should be tiny: energy is conserved).
  function simulate(v, cfg, opts = {}) {
    const GM = cfg.GM, dt = cfg.dt, view = opts.viewRadius || cfg.viewRadius, maxTime = opts.maxTime || cfg.maxTime;
    const every = opts.sampleEvery || 10;
    let x = cfg.r0, y = 0, vx = 0, vy = v, t = 0;
    let [ax, ay] = accel(x, y, GM);
    const E0 = energy(x, y, vx, vy, GM);
    let rmin = cfg.r0, rmax = cfg.r0, swept = 0, lastAngle = 0, drift = 0, n = 0, kind = null;
    const samples = [{ t: 0, x, y, speed: v }];
    while (t < maxTime) {
      x += vx * dt + 0.5 * ax * dt * dt;
      y += vy * dt + 0.5 * ay * dt * dt;
      const [nx, ny] = accel(x, y, GM);
      vx += 0.5 * (ax + nx) * dt;
      vy += 0.5 * (ay + ny) * dt;
      ax = nx; ay = ny; t += dt; n++;
      const r = Math.hypot(x, y);
      rmin = Math.min(rmin, r); rmax = Math.max(rmax, r);
      drift = Math.max(drift, Math.abs(energy(x, y, vx, vy, GM) - E0));
      const angle = Math.atan2(y, x);
      let d = angle - lastAngle;
      if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI;
      swept += d; lastAngle = angle;
      if (n % every === 0) samples.push({ t, x, y, speed: Math.hypot(vx, vy) });
      if (r <= cfg.planetRadius) { kind = "crash"; break; }
      if (Math.abs(swept) >= 2 * Math.PI) { kind = "orbit"; break; }
      if (r >= view) { kind = null; break; }
    }
    const last = samples[samples.length - 1];
    if (last.t !== t) samples.push({ t, x, y, speed: Math.hypot(vx, vy) });
    const el = elements(x, y, vx, vy, GM);
    const result = { kind, t, samples, drift, E0, x, y, vx, vy, measured: kind === "orbit" };
    if (kind === "orbit") Object.assign(result, { rmin, rmax, e: (rmax - rmin) / (rmax + rmin) });
    else Object.assign(result, { kind: kind || (el.E >= 0 ? "escape" : "orbit"), rmin: el.rmin, rmax: el.rmax, e: el.e });
    return result;
  }

  const f2 = (n) => (Number.isFinite(n) ? n.toFixed(2) : "∞");

  // Did this launch clear the level? Returns { pass, title, lines } (lines explain what happened).
  function judge(level, r, v, cfg) {
    const vc = circularSpeed(cfg), ve = escapeSpeed(cfg), vg = grazeSpeed(cfg);
    let pass = false, title;
    if (level.goal === "circle") pass = r.kind === "orbit" && r.e < level.maxEccentricity;
    if (level.goal === "stretch") pass = r.kind === "orbit" && r.rmax >= level.minFarthest;
    if (level.goal === "escape") pass = r.kind === "escape";
    if (level.goal === "graze") pass = r.kind === "crash" && v >= vg - level.window - 1e-9;

    const lines = [];
    if (r.kind === "crash") {
      title = pass ? "Clipped it!" : "Crashed";
      lines.push(`Too slow to miss the planet: below ${f2(vg)} its path dips under the surface, so gravity pulls it down.`);
      if (level.goal === "graze" && !pass) lines.push(`It crashed, but not "only just": try a speed closer to ${f2(vg)}.`);
    } else if (r.kind === "orbit") {
      title = pass ? "In orbit!" : "In orbit, but not this one";
      lines.push(`Closest ${f2(r.rmin)}, farthest ${f2(r.rmax)}${r.measured ? "" : " (worked out from its energy, off the screen)"}, eccentricity ${r.e.toFixed(3)}.`);
      if (Math.abs(v - vc) < 1e-9) lines.push(`Exactly the circular speed √(GM/r) = ${f2(vc)}: gravity bends it round in a perfect circle.`);
      else if (v < vc) lines.push(`Slower than the circular speed √(GM/r) = ${f2(vc)}, so it falls inward: the start is its farthest point.`);
      else lines.push(`Faster than the circular speed √(GM/r) = ${f2(vc)}, so it swings outward: the start is its closest point. Below ${f2(ve)} it always comes back.`);
      if (level.goal === "graze" && !pass) lines.push(`It missed the planet. Anything slower than ${f2(vg)} hits it.`);
    } else {
      title = pass ? "Escaped!" : "It escaped";
      lines.push(`At ${f2(v)} ≥ escape speed √2 × ${f2(vc)} = ${f2(ve)}, its energy ½v² − GM/r = ${r.E0.toFixed(3)} is not negative, so gravity can never pull it back.`);
    }
    return { pass, title, lines };
  }

  // Stars for a level: clear on try 1 → 3, try 2 → 2, try 3 → 1, never → 0
  const starsFor = (clearedOnTry, tries = 3) => (clearedOnTry >= 1 && clearedOnTry <= tries ? tries + 1 - clearedOnTry : 0);
  // XP: +perClear for each cleared level, +firstTryBonus more when cleared on the first try
  const xpFor = (starList, xpCfg, tries = 3) =>
    starList.reduce((sum, s) => sum + (s > 0 ? xpCfg.perClear : 0) + (s === tries ? xpCfg.firstTryBonus : 0), 0);

  function message(stars, max) {
    const f = stars / max;
    if (f >= 0.85) return "Mission control is impressed! You can fly anything into orbit";
    if (f >= 0.6) return "Great flying! Circular, stretched, escape: you know the speeds";
    if (f >= 0.3) return "Good launches! Remember: circular speed, then √2 times it to escape";
    return "Orbits are tricky! Start at the circular speed and adjust from there";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { accel, energy, elements, simulate, judge, circularSpeed, escapeSpeed, grazeSpeed, starsFor, xpFor, message };
  }
  if (typeof window === "undefined" || !window.SuperScience || !window.SuperScience.gameKit) return;

  /* ---------- On screen ---------- */
  const SS = window.SuperScience;
  const esc = SS.escapeHTML;
  const AMBER = "#FFB300", CYAN = "#4DD9FF", GREEN = "#2EE59D", RED = "#FF4D5E", MUTED = "#A9B4D6";

  SS.registerGame({
    id: "physics/orbit",
    subject: "Physics",
    icon: "orbit",
    title: "Orbit Launcher",
    description: "Pick a launch speed: circle the planet, stretch the orbit, escape, or crash.",
    status: "live",
    maxScore: 12,

    render(root) {
      const cfg = SS.gameData.orbit;
      const box = document.createElement("div");
      box.className = "ht orbit";
      root.appendChild(box);
      let levelIndex = 0, tries = [], stars = [], stopAnim = null, stopWatch = null, cancelSlide = null, busy = false;
      const stopAll = () => {
        if (stopAnim) stopAnim();
        if (stopWatch) stopWatch();
        if (cancelSlide) cancelSlide();
        stopAnim = stopWatch = cancelSlide = null;
      };

      function start() { levelIndex = 0; stars = []; showLevel(); }

      function showLevel() {
        stopAll();
        const level = cfg.levels[levelIndex];
        tries = []; // earlier launches on this level: { v, r }
        busy = false;
        const total = stars.reduce((a, b) => a + b, 0);
        box.innerHTML = `
          <div class="game-progress"><span>Level ${levelIndex + 1} of ${cfg.levels.length}</span><span aria-label="${total} stars so far">${SS.icon("star", { class: "is-filled" })}${total}</span></div>
          <p class="pr-title">${esc(level.name)}</p>
          <p class="note ht-tip">${esc(level.tip)}</p>
          <div class="graph-wrap ht-stage"><svg class="ht-svg" role="img" aria-label="Top view: a planet in the middle and a satellite to its right"></svg></div>
          <p class="note phys-caption">Top view in scaled units: GM = 1 and the satellite starts at r = 1, so the circular speed there is 1. The planet stays still and only its gravity acts.</p>
          <div class="ht-shots" aria-label="Tries left"></div>
          <p class="ht-feedback" aria-live="polite"></p>
          <div class="phys-explain" aria-live="polite"></div>
          <div class="ht-controls"></div>
          <div class="btn-row ht-actions"><button type="button" class="btn btn-launch" data-act="launch">${SS.icon("rocket")}Launch</button></div>`;

        const controls = box.querySelector(".ht-controls");
        const keep = tries.length ? tries[tries.length - 1].v : cfg.speed.start;
        const speed = Kit.nudgeSlider(controls, { id: "orbit-speed", label: "Launch speed", min: cfg.speed.min, max: cfg.speed.max, step: cfg.speed.step, value: keep, format: (v) => Number(v).toFixed(2), accent: "cyan" });

        /* --- Scene: built once (and on resize); each frame only moves the satellite and its trail --- */
        const svg = box.querySelector(".ht-svg");
        let scene = null;
        function build() {
          const W = Math.max(260, Math.round(svg.parentElement.clientWidth || 600));
          const H = Math.round(W < 600 ? W * 0.92 : Math.min(W * 0.62, 520));
          svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
          svg.innerHTML = "";
          const font = W < 500 ? 11 : 13;
          const k = Math.min(W, H) / 2 / cfg.drawRadius;       // pixels per scaled unit
          const cx = W / 2, cy = H / 2;
          const sx = (x) => cx + x * k, sy = (y) => cy - y * k; // y up
          const defs = SS.svgEl("defs", {}, svg);
          SS.svgEl("rect", { x: 0, y: 0, width: W, height: H }, SS.svgEl("clipPath", { id: "orbit-clip" }, defs));
          const glow = SS.svgEl("radialGradient", { id: "orbit-planet", cx: "35%", cy: "35%" }, defs);
          SS.svgEl("stop", { offset: "0", "stop-color": "#7FE7FF" }, glow);
          SS.svgEl("stop", { offset: "1", "stop-color": "#0B4A8C" }, glow);
          SS.svgEl("rect", { x: 0, y: 0, width: W, height: H, fill: "#03060F" }, svg);
          // Stars (always the same pattern)
          const rand = Kit.rng(7);
          const starG = SS.svgEl("g", { fill: "#fff" }, svg);
          for (let i = 0; i < 60; i++) SS.svgEl("circle", { cx: (rand() * W).toFixed(1), cy: (rand() * H).toFixed(1), r: (0.4 + rand() * 0.9).toFixed(2), opacity: (0.2 + rand() * 0.5).toFixed(2) }, starG);

          // Guides: the start distance (r = 1) and the level's goal ring
          SS.svgEl("circle", { cx, cy, r: cfg.r0 * k, fill: "none", stroke: "rgba(169,180,214,0.25)", "stroke-dasharray": "3 6" }, svg);
          if (level.goal === "stretch") {
            SS.svgEl("circle", { cx, cy, r: level.minFarthest * k, fill: "none", stroke: AMBER, "stroke-width": 1.5, "stroke-dasharray": "6 6", opacity: 0.7 }, svg);
            SS.svgEl("text", { x: cx, y: sy(level.minFarthest) - 6, "text-anchor": "middle", fill: AMBER, "font-size": font, "font-family": "system-ui, sans-serif" }, svg).textContent = `reach r = ${level.minFarthest}`;
          }
          SS.svgEl("text", { x: sx(cfg.r0) + 6, y: cy + font + 14, fill: MUTED, "font-size": font, "font-family": "system-ui, sans-serif" }, svg).textContent = "r = 1";

          // Earlier tries (faint) and the live trail
          const trails = SS.svgEl("g", { fill: "none", "clip-path": "url(#orbit-clip)" }, svg);
          const live = SS.svgEl("path", { fill: "none", stroke: AMBER, "stroke-width": 2, "stroke-linecap": "round", "clip-path": "url(#orbit-clip)" }, svg);

          // Planet
          SS.svgEl("circle", { cx, cy, r: cfg.planetRadius * k, fill: "url(#orbit-planet)", style: "filter: drop-shadow(0 0 10px rgba(77,217,255,0.5))" }, svg);

          // Launch arrow (length shows the chosen speed) and the satellite
          const arrow = SS.svgEl("g", {}, svg);
          const arrowLine = SS.svgEl("line", { x1: sx(cfg.r0), y1: sy(0), x2: sx(cfg.r0), y2: sy(0), stroke: CYAN, "stroke-width": 2.5, "stroke-linecap": "round" }, arrow);
          const arrowHead = SS.svgEl("path", { d: "", fill: CYAN }, arrow);
          const sat = SS.svgEl("g", { transform: `translate(${sx(cfg.r0)},${sy(0)})` }, svg);
          SS.svgEl("rect", { x: -9, y: -3, width: 18, height: 6, rx: 1, fill: CYAN, opacity: 0.8 }, sat);
          SS.svgEl("circle", { r: 4.5, fill: AMBER, stroke: "#fff", "stroke-width": 1.2 }, sat);
          const burst = SS.svgEl("circle", { r: 1, fill: "none", stroke: RED, "stroke-width": 3, opacity: 0 }, svg);

          // Live readout
          const readout = SS.svgEl("text", { x: 10, y: font + 8, fill: "#fff", "font-size": font + 1, "font-weight": 700, "font-family": "system-ui, sans-serif" }, svg);
          scene = { W, H, k, sx, sy, cx, cy, trails, live, arrow, arrowLine, arrowHead, sat, burst, readout, font };
          drawTries();
          aim();
        }
        const toD = (pts) => SS.pathD(pts.map((p) => [scene.sx(p.x), scene.sy(p.y)]));
        function drawTries() {
          scene.trails.innerHTML = "";
          tries.forEach((t) => SS.svgEl("path", { d: toD(t.r.samples), stroke: t.pass ? GREEN : MUTED, "stroke-width": 1.5, opacity: 0.4 }, scene.trails));
        }
        function aim() {
          const v = Number(speed.input.value);
          const x = scene.sx(cfg.r0), y0 = scene.sy(0), y1 = y0 - Math.max(10, v * scene.k * 0.55);
          scene.arrowLine.setAttribute("y2", y1.toFixed(1));
          scene.arrowHead.setAttribute("d", `M${x - 6},${y1 + 4} L${x},${y1 - 6} L${x + 6},${y1 + 4} Z`);
          scene.readout.textContent = `Launch speed ${v.toFixed(2)}`;
        }
        const onSlide = SS.perFrame(() => scene && !busy && aim());
        speed.input.addEventListener("input", onSlide);
        cancelSlide = onSlide.cancel;
        build();
        stopWatch = SS.watchWidth(svg.parentElement, () => { if (!busy) build(); });

        const triesEl = box.querySelector(".ht-shots");
        const showTries = () => {
          triesEl.innerHTML = Array.from({ length: cfg.tries }, (_, i) => {
            const t = tries[i];
            return `<span class="ht-shot ${!t ? "is-left" : t.pass ? "is-hit" : "is-miss"}" aria-hidden="true">●</span>`;
          }).join("") + `<span class="sr-only">${cfg.tries - tries.length} tries left</span>`;
        };
        showTries();

        const launchBtn = box.querySelector('[data-act="launch"]');
        const feedback = box.querySelector(".ht-feedback");
        const explain = box.querySelector(".phys-explain");
        const setDisabled = (on) => { launchBtn.disabled = on; speed.input.disabled = on; speed.buttons.forEach((b) => { b.disabled = on; }); };

        launchBtn.addEventListener("click", () => {
          if (busy) return;
          busy = true;
          setDisabled(true);
          const v = Number(speed.input.value);
          const r = simulate(v, cfg);
          feedback.textContent = ""; feedback.className = "ht-feedback"; explain.innerHTML = "";
          scene.arrow.style.display = "none";
          // Play the fixed-step result back at a steady pace (each run lasts at most ~8 s; much
          // quicker with reduced motion), drawing smoothly between the stored steps.
          const S = r.samples, T = r.t;
          const rate = SS.reducedMotion() ? Math.max(cfg.playRate, T / 1.2) : Math.max(cfg.playRate, T / 8);
          let tau = 0, prev = 0, i = 0;
          stopAnim = SS.physicsLoop({
            step(h) { prev = tau; tau = Math.min(T, tau + h * rate); },
            render(alpha) {
              const tt = SS.lerp(prev, tau, alpha);
              while (i < S.length - 2 && S[i + 1].t <= tt) i++;
              const a = S[i], b = S[Math.min(i + 1, S.length - 1)];
              const u = b.t > a.t ? Math.min(1, (tt - a.t) / (b.t - a.t)) : 1;
              const x = SS.lerp(a.x, b.x, u), y = SS.lerp(a.y, b.y, u), sp = SS.lerp(a.speed, b.speed, u);
              scene.sat.setAttribute("transform", `translate(${scene.sx(x).toFixed(1)},${scene.sy(y).toFixed(1)})`);
              scene.live.setAttribute("d", toD(S.slice(0, i + 1).concat([{ x, y }])));
              scene.readout.textContent = `Speed ${sp.toFixed(2)} · distance ${Math.hypot(x, y).toFixed(2)}`;
              if (tau >= T) { stopAnim = null; done(v, r); return false; }
            },
          });
        });

        function done(v, r) {
          const j = judge(level, r, v, cfg);
          tries.push({ v, r, pass: j.pass });
          scene.live.setAttribute("d", "");
          drawTries();
          showTries();
          feedback.innerHTML = SS.icon(j.pass ? "check" : r.kind === "crash" ? "triangle-alert" : "orbit") + esc(j.title);
          feedback.className = "ht-feedback pop " + (j.pass ? "right" : "wrong");
          explain.innerHTML = j.lines.map((l) => `<p>${esc(l)}</p>`).join("");
          if (r.kind === "crash") burstAt(r);
          if (window.SFX) (j.pass ? SFX.playCorrect() : SFX.playWrong());
          const over = j.pass || tries.length >= cfg.tries;
          if (!over) {
            busy = false;
            setDisabled(false);
            scene.sat.setAttribute("transform", `translate(${scene.sx(cfg.r0)},${scene.sy(0)})`);
            scene.arrow.style.display = "";
            aim();
            launchBtn.focus({ preventScroll: true });
            return;
          }
          const s = j.pass ? starsFor(tries.length, cfg.tries) : 0;
          stars.push(s);
          const last = levelIndex === cfg.levels.length - 1;
          const actions = box.querySelector(".ht-actions");
          actions.innerHTML = `
            <p class="ht-stars pop stars-${s}">${SS.stars(s)}</p>
            <button type="button" class="btn" data-act="next">${last ? "See results" : "Next level →"}</button>`;
          const next = actions.querySelector('[data-act="next"]');
          next.addEventListener("click", () => { levelIndex++; if (last) finish(); else showLevel(); });
          next.focus({ preventScroll: true });
          busy = false;
        }

        // A red ring where it hit the planet (smaller and shorter with reduced motion)
        function burstAt(r) {
          const dur = SS.reducedMotion() ? 0.25 : 0.6, maxR = SS.reducedMotion() ? 10 : 26;
          scene.burst.setAttribute("cx", scene.sx(r.x).toFixed(1));
          scene.burst.setAttribute("cy", scene.sy(r.y).toFixed(1));
          let u = 0;
          stopAnim = SS.loop((dt) => {
            u = Math.min(1, u + dt / dur);
            const e = 1 - Math.pow(1 - u, 3);
            scene.burst.setAttribute("r", (3 + e * maxR).toFixed(1));
            scene.burst.setAttribute("opacity", (1 - u).toFixed(2));
            if (u >= 1) { stopAnim = null; return false; }
          });
        }

        launchBtn.focus({ preventScroll: true });
      }

      function finish() {
        stopAll();
        const total = stars.reduce((a, b) => a + b, 0);
        const max = cfg.levels.length * cfg.tries;
        Kit.results(box, {
          game: "physics/orbit", title: "Orbit Launcher", score: total, total: max, unit: "stars",
          message: message(total, max),
          details: [`Levels cleared: ${stars.filter((s) => s > 0).length} of ${cfg.levels.length} · first-try clears: ${stars.filter((s) => s === cfg.tries).length}`, { html: stars.map((n) => SS.stars(n)).join(" ") }],
          xp: xpFor(stars, window.SuperScienceXPConfig.minigames["physics/orbit"], cfg.tries),
          onAgain: start,
        });
      }

      start();
      return stopAll;
    },
  });
})();
