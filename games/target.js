/* Minigame (Physics signature): Hit the Target (#games/physics/target)
 * A cannon on the left. Set the launch angle and speed, press Fire, and the ball flies along
 * the exact projectile path (g = 9.8 m/s², no air resistance), animated in real time.
 * 6 levels × 3 shots. Hit on shot 1 = 3 stars, shot 2 = 2 stars, shot 3 = 1 star.
 * Levels live in games/data/target.js.
 */
(function () {
  /* ---------- Game rules and physics (no screen code, so they can be tested in Node) ---------- */
  const Kit = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameKit) || require("./kit.js");
  const DEG = Math.PI / 180;

  // Where the ball is t seconds after launch from (0, 0): the exact projectile formulas.
  //   x = v cosθ · t      y = v sinθ · t − ½ g t²
  function position(angleDeg, speed, t, g) {
    const a = angleDeg * DEG;
    return { x: speed * Math.cos(a) * t, y: speed * Math.sin(a) * t - 0.5 * g * t * t };
  }

  // Is the point inside a solid block? (Blocks go all the way down from their top.)
  const inside = (p, b) => p.x >= b.x1 && p.x <= b.x2 && p.y < b.top;

  // Fly a shot and find where it first touches something.
  // Steps along the exact path in small time steps, then narrows down the moment of impact
  // by halving (bisection), so the landing point is accurate to well under a millimetre.
  // Returns { t, x, y, block, face: "top" | "side", hit, miss } where
  //   face "top"  = it landed on the top of a block,  "side" = it hit the side of a wall/platform
  //   hit         = it landed on the target's surface within hitRadius of its centre
  //   miss        = signed distance from the target centre along the ground (+ = too far)
  function flight(level, angleDeg, speed, cfg) {
    const g = cfg.g, dt = 1 / 500;
    let prevT = 0;
    for (let t = dt; t < 60; t += dt) {
      const p = position(angleDeg, speed, t, g);
      const block = level.blocks.find((b) => inside(p, b));
      if (!block) { prevT = t; continue; }
      // Narrow down the moment of impact between prevT (outside) and t (inside)
      let lo = prevT, hi = t;
      for (let i = 0; i < 50; i++) {
        const mid = (lo + hi) / 2;
        if (level.blocks.some((b) => inside(position(angleDeg, speed, mid, g), b))) hi = mid; else lo = mid;
      }
      const before = position(angleDeg, speed, lo, g);
      const at = position(angleDeg, speed, hi, g);
      const hitBlock = level.blocks.find((b) => inside(at, b)) || block;
      // If it was above the block's top just before, it came down onto the top; otherwise it hit a side.
      const face = before.y >= hitBlock.top - 1e-6 ? "top" : "side";
      const landing = { t: hi, x: at.x, y: face === "top" ? hitBlock.top : at.y, block: hitBlock, face };
      return Object.assign(landing, judge(level, landing, cfg));
    }
    return { t: 60, x: Infinity, y: -Infinity, block: null, face: "none", hit: false, miss: Infinity };
  }

  // Did a landing count? It must land on the TOP of the target's surface, within hitRadius of the centre.
  function judge(level, landing, cfg) {
    const onTargetSurface = landing.face === "top" && Math.abs(landing.y - level.target.y) < 1e-6;
    const miss = landing.x - level.target.x;
    return { hit: onTargetSurface && Math.abs(miss) <= cfg.hitRadius, miss };
  }

  // The whole flight path as points every `step` seconds (for drawing trails), ending at the impact.
  function pathPoints(angleDeg, speed, tEnd, cfg, step = 1 / 30) {
    const pts = [];
    for (let t = 0; t < tEnd; t += step) pts.push(position(angleDeg, speed, t, cfg.g));
    pts.push(position(angleDeg, speed, tEnd, cfg.g));
    return pts;
  }

  // Stars for a level: hit on shot 1 → 3, shot 2 → 2, shot 3 → 1, never → 0
  const starsFor = (hitOnShot, shots = 3) => (hitOnShot >= 1 && hitOnShot <= shots ? shots + 1 - hitOnShot : 0);
  // XP: +perClear for each cleared level, +oneShotBonus more when cleared with the first shot
  const xpFor = (starList, xpCfg, shots = 3) =>
    starList.reduce((sum, s) => sum + (s > 0 ? xpCfg.perClear : 0) + (s === shots ? xpCfg.oneShotBonus : 0), 0);

  // A friendly line about a miss, e.g. "3.2 m too short"
  function missText(r, level) {
    if (r.hit) return "Hit!";
    if (r.face === "side") return r.block.wall ? "Hit the wall!" : "Hit the side of the platform!";
    if (Math.abs(r.y - level.target.y) > 1e-6) return r.x < level.target.x ? "Landed short, on a different level" : "Landed past it, on a different level";
    const d = Math.abs(r.miss).toFixed(1);
    return r.miss < 0 ? `${d} m too short` : `${d} m too far`;
  }

  function message(stars, max) {
    const f = stars / max;
    if (f >= 0.85) return "Sharpshooter! You've mastered projectile motion";
    if (f >= 0.6) return "Great aim! Those parabolas are bending your way";
    if (f >= 0.3) return "Good shooting! Small changes in angle make big differences";
    return "Tough targets! Try 45° for the longest range on flat ground";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { position, inside, flight, judge, pathPoints, starsFor, xpFor, missText, message };
  }
  if (typeof window === "undefined" || !window.SuperScience || !window.SuperScience.gameKit) return;

  /* ---------- On screen ---------- */
  const SS = window.SuperScience;
  const esc = SS.escapeHTML;
  const VIEW_X = [-4, 60]; // metres shown left to right

  SS.registerGame({
    id: "physics/target",
    subject: "Physics",
    icon: "crosshair",
    title: "Hit the Target",
    description: "Set angle and speed, fire the cannon, land on the target.",
    status: "live",
    maxScore: 18,

    render(root) {
      const cfg = SS.gameData.target;
      const box = document.createElement("div");
      box.className = "ht";
      root.appendChild(box);
      let levelIndex = 0, shot = 0, stars = [], shots = [], stopAnim = null, stopWatch = null, cancelSlide = null, busy = false;
      const stopAll = () => {
        if (stopAnim) stopAnim();
        if (stopWatch) stopWatch();
        if (cancelSlide) cancelSlide();
        stopAnim = stopWatch = cancelSlide = null;
      };

      function start() {
        levelIndex = 0;
        stars = [];
        showLevel();
      }

      function showLevel() {
        stopAll();
        const level = cfg.levels[levelIndex];
        shot = 0;
        shots = []; // earlier shots on this level: { angle, speed, r }
        busy = false;
        const total = stars.reduce((a, b) => a + b, 0);
        box.innerHTML = `
          <div class="game-progress"><span>Level ${levelIndex + 1} of ${cfg.levels.length}</span><span aria-label="${total} stars so far">${SS.icon("star", { class: "is-filled" })}${total}</span></div>
          <p class="pr-title">${esc(level.name)}</p>
          <p class="note ht-tip">${esc(level.tip)}</p>
          <div class="graph-wrap ht-stage"><svg class="ht-svg" role="img" aria-label="Side view: a cannon on the left and a target"></svg></div>
          <div class="ht-shots" aria-label="Shots left"></div>
          <p class="ht-feedback" aria-live="polite"></p>
          <div class="ht-controls"></div>
          <div class="btn-row ht-actions"><button type="button" class="btn btn-launch" data-act="fire">${SS.icon("rocket")}Fire</button></div>`;

        // Sliders with − / + nudge buttons
        const controls = box.querySelector(".ht-controls");
        const makeSlider = (key, opts) => {
          const row = document.createElement("div");
          row.className = "nudge-row";
          controls.appendChild(row);
          const minus = document.createElement("button");
          minus.type = "button"; minus.className = "nudge"; minus.textContent = "−"; minus.setAttribute("aria-label", `Decrease ${opts.label.toLowerCase()}`);
          row.appendChild(minus);
          const input = SS.slider(row, opts);
          const plus = document.createElement("button");
          plus.type = "button"; plus.className = "nudge"; plus.textContent = "+"; plus.setAttribute("aria-label", `Increase ${opts.label.toLowerCase()}`);
          row.appendChild(plus);
          const nudge = (dir) => {
            const v = Math.min(opts.max, Math.max(opts.min, Number(input.value) + dir * opts.step));
            input.value = String(Math.round(v / opts.step) * opts.step);
            input.dispatchEvent(new Event("input"));
          };
          minus.addEventListener("click", () => nudge(-1));
          plus.addEventListener("click", () => nudge(1));
          return { input, buttons: [minus, plus] };
        };
        const keep = (key, fallback) => (shots.length ? shots[shots.length - 1][key] : fallback);
        const angle = makeSlider("angle", { id: "ht-angle", label: "Launch angle", min: cfg.angle.min, max: cfg.angle.max, step: cfg.angle.step, value: keep("angle", cfg.angle.start), format: (v) => `${v}°` });
        const speed = makeSlider("speed", { id: "ht-speed", label: "Launch speed", min: cfg.speed.min, max: cfg.speed.max, step: cfg.speed.step, value: keep("speed", cfg.speed.start), format: (v) => `${Number(v).toFixed(1)} m/s`, accent: "cyan" });

        /* --- The scene: built once (and again on resize); each frame only moves things --- */
        const svg = box.querySelector(".ht-svg");
        let scene = null;
        function build() {
          const W = Math.max(260, Math.round(svg.parentElement.clientWidth || 600));
          const H = Math.round(W * (W < 600 ? 0.68 : 0.52));
          svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
          svg.innerHTML = "";
          const font = W < 500 ? 11 : 13;
          // Same scale both ways so angles look right. Fit the lowest ground near the bottom.
          const k = W / (VIEW_X[1] - VIEW_X[0]);
          const lowest = Math.min(...level.blocks.map((b) => b.top));
          const yBottom = lowest - 3;
          const sx = (x) => (x - VIEW_X[0]) * k;
          const sy = (y) => H - (y - yBottom) * k;
          const defs = SS.svgEl("defs", {}, svg);
          const clipId = "ht-clip";
          SS.svgEl("rect", { x: 0, y: 0, width: W, height: H }, SS.svgEl("clipPath", { id: clipId }, defs));
          const sky = SS.svgEl("linearGradient", { id: "ht-sky", x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
          SS.svgEl("stop", { offset: "0", "stop-color": "#061226" }, sky);
          SS.svgEl("stop", { offset: "1", "stop-color": "#000" }, sky);
          SS.svgEl("rect", { x: 0, y: 0, width: W, height: H, fill: "url(#ht-sky)" }, svg);

          // Distance markers every 10 m along y = 0
          const ticks = SS.svgEl("g", { fill: "#4DD9FF", "font-size": font, "font-family": "system-ui, sans-serif", opacity: 0.55 }, svg);
          for (let m = 10; m <= 50; m += 10) {
            SS.svgEl("line", { x1: sx(m), y1: 0, x2: sx(m), y2: H, stroke: "rgba(77,217,255,0.08)" }, ticks);
            SS.svgEl("text", { x: sx(m), y: font + 4, "text-anchor": "middle" }, ticks).textContent = `${m} m`;
          }

          // Ground, platforms and walls
          const land = SS.svgEl("g", {}, svg);
          level.blocks.forEach((b) => {
            const x1 = Math.max(sx(b.x1), -5), x2 = Math.min(sx(b.x2), W + 5);
            if (b.wall) {
              SS.svgEl("rect", { x: x1, y: sy(b.top), width: x2 - x1, height: H - sy(b.top) + 5, fill: "#2a1a10", stroke: "#FF4D5E", "stroke-width": 2 }, land);
              for (let y = b.top - 2; y > yBottom; y -= 2) SS.svgEl("line", { x1, y1: sy(y), x2, y2: sy(y), stroke: "rgba(255,77,94,0.35)" }, land);
            } else {
              SS.svgEl("rect", { x: x1, y: sy(b.top), width: x2 - x1, height: H - sy(b.top) + 5, fill: "#0d1a2b" }, land);
              SS.svgEl("line", { x1, y1: sy(b.top), x2, y2: sy(b.top), stroke: "#4DD9FF", "stroke-width": 2.5 }, land);
            }
          });

          // Target: a flag and a striped pad exactly 2 × hitRadius wide
          const tg = SS.svgEl("g", {}, svg);
          const tx = sx(level.target.x), ty = sy(level.target.y), r = cfg.hitRadius * k;
          SS.svgEl("rect", { x: tx - r, y: ty - 5, width: 2 * r, height: 5, rx: 2, fill: "#FF4D5E" }, tg);
          SS.svgEl("rect", { x: tx - r * 0.55, y: ty - 5, width: 1.1 * r, height: 5, fill: "#FFFFFF" }, tg);
          SS.svgEl("rect", { x: tx - r * 0.18, y: ty - 5, width: 0.36 * r, height: 5, fill: "#FF4D5E" }, tg);
          SS.svgEl("line", { x1: tx, y1: ty - 5, x2: tx, y2: ty - 32, stroke: "#FFFFFF", "stroke-width": 2 }, tg);
          SS.svgEl("path", { d: `M${tx},${ty - 32} l16,6 l-16,6 z`, fill: "#FFB300" }, tg);
          SS.svgEl("text", { x: tx, y: ty + font + 6, "text-anchor": "middle", fill: "#FFB300", "font-size": font, "font-weight": 700, "font-family": "system-ui, sans-serif" }, tg).textContent = `${level.target.x} m`;

          // Earlier shots (faint trails) and the live trail + ball
          const trails = SS.svgEl("g", { "clip-path": `url(#${clipId})`, fill: "none", "stroke-linecap": "round" }, svg);
          const liveTrail = SS.svgEl("path", { fill: "none", stroke: "#FFB300", "stroke-width": 2, "stroke-dasharray": "2 5", opacity: 0.9, "clip-path": `url(#${clipId})` }, svg);
          const ball = SS.svgEl("circle", { r: Math.max(4, 0.45 * k), fill: "#FFB300", stroke: "#fff", "stroke-width": 1.5, style: "filter: drop-shadow(0 0 6px rgba(255,179,0,0.8))" }, svg);
          ball.style.display = "none";
          const burst = SS.svgEl("circle", { r: 1, fill: "none", stroke: "#2EE59D", "stroke-width": 3, opacity: 0 }, svg);

          // Cannon (barrel rotates with the angle slider)
          const cannon = SS.svgEl("g", { transform: `translate(${sx(0)},${sy(0)})` }, svg);
          const barrel = SS.svgEl("g", {}, cannon);
          SS.svgEl("rect", { x: 0, y: -6, width: 30, height: 12, rx: 4, fill: "#4DD9FF", stroke: "#000", "stroke-width": 1.5 }, barrel);
          SS.svgEl("circle", { cx: 0, cy: 0, r: 11, fill: "#121214", stroke: "#4DD9FF", "stroke-width": 2.5 }, cannon);
          const aimText = SS.svgEl("text", { x: 16, y: 26, fill: "#A9B4D6", "font-size": font, "font-family": "system-ui, sans-serif" }, cannon);

          scene = { W, H, k, sx, sy, trails, liveTrail, ball, burst, barrel, aimText };
          drawTrails();
          aim();
        }
        const toD = (pts) => SS.pathD(pts.map((p) => [scene.sx(p.x), scene.sy(p.y)]));
        function drawTrails() {
          scene.trails.innerHTML = "";
          shots.forEach((s, i) => {
            const fade = 0.25 + 0.2 * (i / Math.max(1, shots.length - 1));
            SS.svgEl("path", { d: toD(pathPoints(s.angle, s.speed, s.r.t, cfg)), stroke: s.r.hit ? "#2EE59D" : "#A9B4D6", "stroke-width": 2, opacity: fade.toFixed(2) }, scene.trails);
            SS.svgEl("circle", { cx: scene.sx(s.r.x), cy: scene.sy(s.r.y), r: 3.5, fill: s.r.hit ? "#2EE59D" : "#A9B4D6", opacity: 0.7 }, scene.trails);
          });
        }
        function aim() {
          const a = Number(angle.input.value);
          scene.barrel.setAttribute("transform", `rotate(${-a})`);
          scene.aimText.textContent = `${a}° · ${Number(speed.input.value).toFixed(1)} m/s`;
        }
        const onSlide = SS.perFrame(() => scene && aim());
        angle.input.addEventListener("input", onSlide);
        speed.input.addEventListener("input", onSlide);
        cancelSlide = onSlide.cancel;
        build();
        stopWatch = SS.watchWidth(svg.parentElement, () => { if (!busy) build(); });

        const shotsEl = box.querySelector(".ht-shots");
        const showShots = () => {
          shotsEl.innerHTML = Array.from({ length: cfg.shots }, (_, i) => {
            const s = shots[i];
            const cls = !s ? "is-left" : s.r.hit ? "is-hit" : "is-miss";
            return `<span class="ht-shot ${cls}" aria-hidden="true">●</span>`;
          }).join("") + `<span class="sr-only">${cfg.shots - shots.length} shots left</span>`;
        };
        showShots();

        const fireBtn = box.querySelector('[data-act="fire"]');
        const feedback = box.querySelector(".ht-feedback");
        const setDisabled = (on) => {
          fireBtn.disabled = on;
          [angle, speed].forEach((c) => { c.input.disabled = on; c.buttons.forEach((b) => { b.disabled = on; }); });
        };

        fireBtn.addEventListener("click", () => {
          if (busy) return;
          busy = true;
          setDisabled(true);
          const a = Number(angle.input.value), v = Number(speed.input.value);
          const r = flight(level, a, v, cfg);
          feedback.textContent = "";
          feedback.className = "ht-feedback";
          // Animate along the exact path using real elapsed time (fixed 1/240 s steps, drawn in between)
          let t = 0, prevT = 0;
          const trail = [];
          scene.ball.style.display = "";
          stopAnim = SS.physicsLoop({
            step(h) { prevT = t; t = Math.min(r.t, t + h); },
            render(alpha) {
              const tt = SS.lerp(prevT, t, alpha);
              const p = position(a, v, tt, cfg.g);
              scene.ball.setAttribute("cx", scene.sx(p.x).toFixed(1));
              scene.ball.setAttribute("cy", scene.sy(p.y).toFixed(1));
              if (!trail.length || tt - trail[trail.length - 1].t > 1 / 30) { trail.push({ t: tt, x: p.x, y: p.y }); scene.liveTrail.setAttribute("d", toD(trail)); }
              if (t >= r.t) { stopAnim = null; landed(a, v, r); return false; }
            },
          });
        });

        function landed(a, v, r) {
          shots.push({ angle: a, speed: v, r });
          shot++;
          scene.ball.setAttribute("cx", scene.sx(r.x).toFixed(1));
          scene.ball.setAttribute("cy", scene.sy(r.y).toFixed(1));
          scene.liveTrail.setAttribute("d", "");
          drawTrails();
          showShots();
          // Icon first: a target for a hit, a wall for hitting a side, none for a near miss
          const ico = r.hit ? "target" : r.face === "side" ? "brick-wall" : null;
          feedback.innerHTML = (ico ? SS.icon(ico) : "") + SS.escapeHTML(missText(r, level));
          feedback.className = "ht-feedback pop " + (r.hit ? "right" : "wrong");
          if (r.hit) burstAt(r);
          if (window.SFX) (r.hit ? SFX.playCorrect() : SFX.playWrong());
          const over = r.hit || shot >= cfg.shots;
          if (!over) { busy = false; setDisabled(false); fireBtn.focus({ preventScroll: true }); return; }
          // Level over
          const s = r.hit ? starsFor(shot, cfg.shots) : 0;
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

        // A ring that grows and fades where the ball hit (shorter and smaller with reduced motion)
        function burstAt(r) {
          const cx = scene.sx(r.x), cy = scene.sy(r.y), dur = SS.reducedMotion() ? 0.25 : 0.6, maxR = SS.reducedMotion() ? 14 : 34;
          let u = 0;
          scene.burst.setAttribute("cx", cx.toFixed(1));
          scene.burst.setAttribute("cy", cy.toFixed(1));
          stopAnim = SS.loop((dt) => {
            u = Math.min(1, u + dt / dur);
            const e = 1 - Math.pow(1 - u, 3); // ease-out
            scene.burst.setAttribute("r", (4 + e * maxR).toFixed(1));
            scene.burst.setAttribute("opacity", (1 - u).toFixed(2));
            if (u >= 1) { stopAnim = null; return false; }
          });
        }

        fireBtn.focus({ preventScroll: true });
      }

      function finish() {
        stopAll();
        const total = stars.reduce((a, b) => a + b, 0);
        const max = cfg.levels.length * cfg.shots;
        Kit.results(box, {
          game: "physics/target", title: "Hit the Target", score: total, total: max, unit: "stars",
          message: message(total, max),
          details: [`Levels cleared: ${stars.filter((s) => s > 0).length} of ${cfg.levels.length} · first-shot hits: ${stars.filter((s) => s === cfg.shots).length}`, { html: stars.map((n) => SS.stars(n)).join(" ") }],
          xp: xpFor(stars, window.SuperScienceXPConfig.minigames["physics/target"], cfg.shots),
          onAgain: start,
        });
      }

      start();
      return stopAll;
    },
  });
})();
