/* Minigame (Physics signature): Charge Steering (#games/physics/charges)
 * A positive particle starts on the left, moving right. Place up to N fixed charges (+ or −) on the
 * grid, press Go, and Coulomb's law steers it: F = k q₁ q₂ / r², like charges repel, opposite attract.
 * Reach the goal circle without touching a charge, a wall or the edge.
 * SCALED UNITS: k = 1, the particle has charge +1 and mass 1, every placed charge is +1 or −1.
 * The motion is followed with velocity Verlet (a fixed time step), then played back smoothly.
 * 6 levels; each has a verified solution stored in games/data/charges.js.
 */
(function () {
  /* ---------- Physics and rules (no screen code, so they can be tested in Node) ---------- */

  // Coulomb force on charge q at point p from a fixed charge Q at c (scaled: k from the config):
  //   F = k q Q / r², along the line from c to p. Positive = pushes p away (like charges repel),
  //   negative = pulls p towards c (opposite charges attract). Returns [Fx, Fy].
  function coulomb(p, q, c, Q, k) {
    const dx = p[0] - c[0], dy = p[1] - c[1], r2 = dx * dx + dy * dy, r = Math.sqrt(r2);
    const f = (k * q * Q) / r2; // signed size of the force
    return [(f * dx) / r, (f * dy) / r];
  }

  // Total force on the particle from every placed charge: { x, y, Q } with Q = +1 or −1
  function netForce(p, charges, cfg) {
    let fx = 0, fy = 0;
    for (const c of charges) { const [a, b] = coulomb(p, cfg.particle.q, [c.x, c.y], c.Q, cfg.k); fx += a; fy += b; }
    return [fx, fy];
  }

  const inRect = (p, w, pad = 0) => p[0] >= w.x1 - pad && p[0] <= w.x2 + pad && p[1] >= w.y1 - pad && p[1] <= w.y2 + pad;

  // Can a charge go on this grid point? Not on a wall, not on the goal, not right next to the start.
  function canPlace(level, x, y, cfg) {
    const g = cfg.grid;
    if (x < g.x0 || x > g.x1 || y < g.y0 || y > g.y1) return false;
    if ((level.walls || []).some((w) => inRect([x, y], w, 0.3))) return false;
    if (Math.hypot(x - level.goal.x, y - level.goal.y) < level.goal.r + 0.4) return false;
    if (Math.hypot(x - cfg.start.x, y - level.startY) < 1.2) return false;
    return true;
  }

  // Fly the particle with velocity Verlet (fixed step dt) until it reaches the goal or fails.
  // Returns { outcome: "goal" | "charge" | "wall" | "edge" | "time", t, samples: [{ t, x, y }], x, y }.
  function simulate(level, charges, cfg, opts = {}) {
    const dt = cfg.dt, m = cfg.particle.m, every = opts.sampleEvery || 8;
    const box = cfg.world;
    let x = cfg.start.x, y = level.startY, vx = cfg.start.speed, vy = 0, t = 0, n = 0;
    let [fx, fy] = netForce([x, y], charges, cfg);
    const samples = [{ t, x, y }];
    let outcome = "time";
    while (t < cfg.maxTime) {
      x += vx * dt + (0.5 * fx / m) * dt * dt;
      y += vy * dt + (0.5 * fy / m) * dt * dt;
      const [gx, gy] = netForce([x, y], charges, cfg);
      vx += (0.5 * (fx + gx) / m) * dt;
      vy += (0.5 * (fy + gy) / m) * dt;
      fx = gx; fy = gy; t += dt; n++;
      if (n % every === 0) samples.push({ t, x, y });
      if (Math.hypot(x - level.goal.x, y - level.goal.y) <= level.goal.r) { outcome = "goal"; break; }
      if (charges.some((c) => Math.hypot(x - c.x, y - c.y) <= cfg.touchRadius)) { outcome = "charge"; break; }
      if ((level.walls || []).some((w) => inRect([x, y], w))) { outcome = "wall"; break; }
      if (x < box.x0 || x > box.x1 || y < box.y0 || y > box.y1) { outcome = "edge"; break; }
    }
    if (samples[samples.length - 1].t !== t) samples.push({ t, x, y });
    return { outcome, t, samples, x, y };
  }

  const OUTCOME_TEXT = {
    goal: "Reached the goal!",
    charge: "It touched a charge.",
    wall: "It hit a wall.",
    edge: "It flew off the edge.",
    time: "It ran out of time.",
  };

  // XP: +perClear per cleared level, +fewerBonus when it used fewer charges than the limit.
  // clears: [{ cleared, used, limit }]
  const xpFor = (clears, xpCfg) => clears.reduce((sum, c) => sum + (c.cleared ? xpCfg.perClear + (c.used < c.limit ? xpCfg.fewerBonus : 0) : 0), 0);

  function message(cleared, total) {
    if (cleared === total) return "Field master! You bend paths with nothing but charge";
    if (cleared >= total - 2) return "Great steering! Like repels, opposite attracts, and you used both";
    if (cleared >= total / 2) return "Nice work! Remember the force grows fast as you get closer (1/r²)";
    return "Tricky! Try one charge at a time and watch which way the arrows point";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { coulomb, netForce, canPlace, simulate, OUTCOME_TEXT, xpFor, message };
  }
  if (typeof window === "undefined" || !window.SuperScience || !window.SuperScience.gameKit) return;

  /* ---------- On screen ---------- */
  const SS = window.SuperScience;
  const Kit = SS.gameKit;
  const esc = SS.escapeHTML;
  const AMBER = "#FFB300", CYAN = "#4DD9FF", GREEN = "#2EE59D", RED = "#FF4D5E", MUTED = "#A9B4D6";
  const POS = RED, NEG = CYAN; // + charges red, − charges blue (a common textbook colouring)

  SS.registerGame({
    id: "physics/charges",
    subject: "Physics",
    icon: "diff",
    title: "Charge Steering",
    description: "Place + and − charges to bend a moving charge into the goal.",
    status: "live",
    maxScore: 6,

    render(root) {
      const cfg = SS.gameData.charges;
      const box = document.createElement("div");
      box.className = "ht charges";
      root.appendChild(box);
      let levelIndex = 0, clears = [], stopAnim = null, stopWatch = null, busy = false;
      const stopAll = () => { if (stopAnim) stopAnim(); if (stopWatch) stopWatch(); stopAnim = stopWatch = null; };

      function start() { levelIndex = 0; clears = []; showLevel(); }

      function showLevel() {
        stopAll();
        const level = cfg.levels[levelIndex];
        let placed = [];        // { x, y, Q }
        let cursor = { x: Math.round((cfg.grid.x0 + cfg.grid.x1) / 2), y: Math.round((cfg.grid.y0 + cfg.grid.y1) / 2) };
        let tries = 0, lastTrail = null;
        busy = false;
        const cleared = clears.filter((c) => c.cleared).length;
        box.innerHTML = `
          <div class="game-progress"><span>Level ${levelIndex + 1} of ${cfg.levels.length}</span><span aria-label="${cleared} levels cleared so far">${SS.icon("check")}${cleared}</span></div>
          <p class="pr-title">${esc(level.name)}</p>
          <p class="note ht-tip">${esc(level.tip)}</p>
          <p class="ch-count" aria-live="polite"></p>
          <div class="graph-wrap ht-stage"><svg class="ht-svg ch-svg" tabindex="0" role="application"
            aria-label="Charge grid. Tap a dot to add a plus charge, again for minus, again to remove. Keyboard: arrow keys move, Enter or Space changes the charge."></svg></div>
          <p class="note phys-caption">Scaled units: k = 1, the moving particle has charge +1 and mass 1, every placed charge is +1 or −1. F = k q₁q₂ / r²: like charges repel, opposite charges attract. The placed charges are fixed in place.</p>
          <p class="ht-feedback" aria-live="polite"></p>
          <div class="phys-explain" aria-live="polite"></div>
          <div class="btn-row ht-actions">
            <button type="button" class="btn-secondary" data-act="clear">${SS.icon("rotate-ccw")}Clear</button>
            <button type="button" class="btn btn-launch" data-act="go">${SS.icon("play")}Go</button>
          </div>`;

        const svg = box.querySelector(".ch-svg");
        const countEl = box.querySelector(".ch-count");
        const feedback = box.querySelector(".ht-feedback");
        const explain = box.querySelector(".phys-explain");
        const goBtn = box.querySelector('[data-act="go"]');
        const clearBtn = box.querySelector('[data-act="clear"]');
        let scene = null;

        function build() {
          const Wd = cfg.world.x1 - cfg.world.x0, Hd = cfg.world.y1 - cfg.world.y0;
          const W = Math.max(260, Math.round(svg.parentElement.clientWidth || 600));
          const k = W / Wd, H = Math.round(Hd * k);
          svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
          svg.innerHTML = "";
          const sx = (x) => (x - cfg.world.x0) * k, sy = (y) => H - (y - cfg.world.y0) * k;
          const font = W < 500 ? 11 : 13;
          SS.svgEl("rect", { x: 0, y: 0, width: W, height: H, fill: "#050912", rx: 10 }, svg);
          // Walls
          (level.walls || []).forEach((w) => SS.svgEl("rect", { x: sx(w.x1), y: sy(w.y2), width: (w.x2 - w.x1) * k, height: (w.y2 - w.y1) * k, rx: 3, fill: "#2a1a10", stroke: AMBER, "stroke-width": 1.5 }, svg));
          // Goal
          SS.svgEl("circle", { cx: sx(level.goal.x), cy: sy(level.goal.y), r: level.goal.r * k, fill: "rgba(46,229,157,0.14)", stroke: GREEN, "stroke-width": 2, "stroke-dasharray": "5 4" }, svg);
          SS.iconEl("flag", sx(level.goal.x), sy(level.goal.y), Math.min(26, level.goal.r * k), svg, { style: `color:${GREEN}` });
          // Grid dots where charges can go
          const dots = SS.svgEl("g", {}, svg);
          for (let gx = cfg.grid.x0; gx <= cfg.grid.x1; gx++) for (let gy = cfg.grid.y0; gy <= cfg.grid.y1; gy++) {
            if (canPlace(level, gx, gy, cfg)) SS.svgEl("circle", { cx: sx(gx), cy: sy(gy), r: 2.2, fill: "rgba(169,180,214,0.45)" }, dots);
          }
          // Start: the particle and its starting velocity
          SS.svgEl("line", { x1: sx(cfg.start.x), y1: sy(level.startY), x2: sx(cfg.start.x + 0.9), y2: sy(level.startY), stroke: AMBER, "stroke-width": 2, "stroke-dasharray": "3 3", opacity: 0.7 }, svg);
          const trail = SS.svgEl("path", { fill: "none", stroke: MUTED, "stroke-width": 1.5, opacity: 0.45 }, svg);
          const live = SS.svgEl("path", { fill: "none", stroke: AMBER, "stroke-width": 2.2, "stroke-linecap": "round" }, svg);
          const chargesG = SS.svgEl("g", {}, svg);
          const arrows = SS.svgEl("g", { "stroke-linecap": "round" }, svg);
          const particle = SS.svgEl("g", {}, svg);
          SS.svgEl("circle", { r: Math.max(7, 0.18 * k), fill: AMBER, stroke: "#fff", "stroke-width": 1.5, style: "filter: drop-shadow(0 0 6px rgba(255,179,0,0.8))" }, particle);
          SS.svgEl("text", { y: 4, "text-anchor": "middle", fill: "#000", "font-size": 12, "font-weight": 900, "font-family": "system-ui, sans-serif" }, particle).textContent = "+";
          const cur = SS.svgEl("rect", { width: 0.7 * k, height: 0.7 * k, rx: 6, fill: "none", stroke: "#fff", "stroke-width": 1.5, "stroke-dasharray": "3 3", opacity: 0 }, svg);
          scene = { W, H, k, sx, sy, font, trail, live, chargesG, arrows, particle, cur };
          placeParticle(cfg.start.x, level.startY);
          drawCharges();
          if (lastTrail) trail.setAttribute("d", toD(lastTrail));
        }
        const toD = (pts) => SS.pathD(pts.map((p) => [scene.sx(p.x), scene.sy(p.y)]));
        const placeParticle = (x, y) => scene.particle.setAttribute("transform", `translate(${scene.sx(x).toFixed(1)},${scene.sy(y).toFixed(1)})`);

        function drawCharges() {
          scene.chargesG.innerHTML = "";
          const r = Math.max(10, 0.3 * scene.k);
          placed.forEach((c) => {
            const g = SS.svgEl("g", { transform: `translate(${scene.sx(c.x)},${scene.sy(c.y)})` }, scene.chargesG);
            SS.svgEl("circle", { r: r * 1.9, fill: c.Q > 0 ? "rgba(255,77,94,0.10)" : "rgba(77,217,255,0.10)" }, g);
            SS.svgEl("circle", { r, fill: c.Q > 0 ? POS : NEG, stroke: "#fff", "stroke-width": 1.5 }, g);
            SS.svgEl("text", { y: r * 0.42, "text-anchor": "middle", fill: "#000", "font-size": r * 1.3, "font-weight": 900, "font-family": "system-ui, sans-serif" }, g).textContent = c.Q > 0 ? "+" : "−";
          });
          const used = placed.length;
          countEl.innerHTML = `Charges: <b>${used}</b> / ${level.limit}${used >= level.limit ? " (limit reached)" : ""}`;
          moveCursor();
        }
        function moveCursor() {
          const show = document.activeElement === svg && !busy;
          scene.cur.setAttribute("opacity", show ? 1 : 0);
          scene.cur.setAttribute("x", (scene.sx(cursor.x) - 0.35 * scene.k).toFixed(1));
          scene.cur.setAttribute("y", (scene.sy(cursor.y) - 0.35 * scene.k).toFixed(1));
        }

        // Tap/click: + → − → empty. Adding is blocked at the limit.
        function cycle(x, y) {
          if (busy) return;
          if (!canPlace(level, x, y, cfg)) { feedback.textContent = "Charges can't go there."; feedback.className = "ht-feedback wrong"; return; }
          const i = placed.findIndex((c) => c.x === x && c.y === y);
          if (i < 0) {
            if (placed.length >= level.limit) { feedback.textContent = `Limit reached: ${level.limit} charge${level.limit > 1 ? "s" : ""}. Tap one to change or remove it.`; feedback.className = "ht-feedback wrong"; return; }
            placed.push({ x, y, Q: 1 });
          } else if (placed[i].Q > 0) placed[i].Q = -1;
          else placed.splice(i, 1);
          feedback.textContent = ""; feedback.className = "ht-feedback";
          drawCharges();
        }
        svg.addEventListener("click", (e) => {
          const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
          const p = pt.matrixTransform(svg.getScreenCTM().inverse());
          const x = Math.round(p.x / scene.k + cfg.world.x0), y = Math.round((scene.H - p.y) / scene.k + cfg.world.y0);
          if (Math.hypot(scene.sx(x) - p.x, scene.sy(y) - p.y) > 0.5 * scene.k) return; // too far from a dot
          cursor = { x, y };
          cycle(x, y);
        });
        svg.addEventListener("keydown", (e) => {
          const g = cfg.grid, moves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
          if (moves[e.key]) {
            e.preventDefault();
            cursor = { x: Math.min(g.x1, Math.max(g.x0, cursor.x + moves[e.key][0])), y: Math.min(g.y1, Math.max(g.y0, cursor.y + moves[e.key][1])) };
            moveCursor();
            const here = placed.find((c) => c.x === cursor.x && c.y === cursor.y);
            countEl.innerHTML = `Charges: <b>${placed.length}</b> / ${level.limit} · at (${cursor.x}, ${cursor.y}): ${here ? (here.Q > 0 ? "plus" : "minus") : canPlace(level, cursor.x, cursor.y, cfg) ? "empty" : "blocked"}`;
          } else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cycle(cursor.x, cursor.y); }
        });
        svg.addEventListener("focus", moveCursor);
        svg.addEventListener("blur", moveCursor);

        clearBtn.addEventListener("click", () => { if (busy) return; placed = []; feedback.textContent = ""; explain.innerHTML = ""; drawCharges(); });

        goBtn.addEventListener("click", () => {
          if (busy) return;
          busy = true; tries++;
          goBtn.disabled = clearBtn.disabled = true;
          moveCursor();
          feedback.textContent = ""; feedback.className = "ht-feedback"; explain.innerHTML = "";
          const res = simulate(level, placed, cfg);
          const S = res.samples, T = res.t;
          const rate = SS.reducedMotion() ? Math.max(cfg.playRate, T / 1) : cfg.playRate;
          let tau = 0, prev = 0, i = 0;
          stopAnim = SS.physicsLoop({
            step(h) { prev = tau; tau = Math.min(T, tau + h * rate); },
            render(alpha) {
              const tt = SS.lerp(prev, tau, alpha);
              while (i < S.length - 2 && S[i + 1].t <= tt) i++;
              const a = S[i], b = S[Math.min(i + 1, S.length - 1)];
              const u = b.t > a.t ? Math.min(1, (tt - a.t) / (b.t - a.t)) : 1;
              const x = SS.lerp(a.x, b.x, u), y = SS.lerp(a.y, b.y, u);
              placeParticle(x, y);
              scene.live.setAttribute("d", toD(S.slice(0, i + 1).concat([{ x, y }])));
              drawArrows(x, y);
              if (tau >= T) { stopAnim = null; done(res); return false; }
            },
          });
        });

        // Faint arrows on the particle: one per charge (its push or pull), plus the total in amber.
        // Arrow length grows with the force on a squashed (not to scale) curve: weak forces still show a short
        // arrow, a stronger force always draws a longer one, and close charges can't draw huge arrows.
        function drawArrows(x, y) {
          scene.arrows.innerHTML = "";
          const px = scene.sx(x), py = scene.sy(y);
          const arrow = (fx, fy, color, width, opacity) => {
            const f = Math.hypot(fx, fy);
            if (f < 1e-6) return;
            const len = scene.k * (0.35 + 1.25 * f / (f + 0.2)), ux = fx / f, uy = -fy / f;
            const ex = px + ux * len, ey = py + uy * len;
            SS.svgEl("line", { x1: px.toFixed(1), y1: py.toFixed(1), x2: ex.toFixed(1), y2: ey.toFixed(1), stroke: color, "stroke-width": width, opacity }, scene.arrows);
            SS.svgEl("path", { d: `M${(ex + ux * 6).toFixed(1)},${(ey + uy * 6).toFixed(1)} L${(ex - uy * 4).toFixed(1)},${(ey + ux * 4).toFixed(1)} L${(ex + uy * 4).toFixed(1)},${(ey - ux * 4).toFixed(1)} Z`, fill: color, opacity }, scene.arrows);
          };
          placed.forEach((c) => { const [fx, fy] = coulomb([x, y], cfg.particle.q, [c.x, c.y], c.Q, cfg.k); arrow(fx, fy, c.Q > 0 ? POS : NEG, 1.5, 0.45); });
          const [nx, ny] = netForce([x, y], placed, cfg);
          if (placed.length > 1) arrow(nx, ny, AMBER, 2, 0.8);
        }

        function done(res) {
          const ok = res.outcome === "goal";
          lastTrail = res.samples;
          scene.trail.setAttribute("d", toD(res.samples));
          scene.live.setAttribute("d", "");
          scene.arrows.innerHTML = "";
          feedback.innerHTML = SS.icon(ok ? "check" : "triangle-alert") + esc(OUTCOME_TEXT[res.outcome]);
          feedback.className = "ht-feedback pop " + (ok ? "right" : "wrong");
          const pos = placed.filter((c) => c.Q > 0).length, neg = placed.length - pos;
          explain.innerHTML = ok
            ? `<p>${placed.length} charge${placed.length === 1 ? "" : "s"} used (limit ${level.limit})${placed.length < level.limit ? `: <b>fewer than the limit, bonus XP!</b>` : "."}</p>
               <p>${pos ? `The + charge${pos > 1 ? "s" : ""} pushed it away (like charges repel). ` : ""}${neg ? `The − charge${neg > 1 ? "s" : ""} pulled it in (opposite charges attract). ` : ""}Each push or pull is strongest up close: halve the distance and the force is 4 times bigger.</p>`
            : `<p>Watch the faint arrows: they show each charge's push or pull. Move a charge closer for a stronger force (F ∝ 1/r²), or swap its sign to flip the direction.</p>`;
          if (window.SFX) (ok ? SFX.playCorrect() : SFX.playWrong());
          busy = false;
          if (ok) return levelOver(true);
          goBtn.disabled = clearBtn.disabled = false;
          placeParticle(cfg.start.x, level.startY);
          // After a miss you may skip the level
          if (!box.querySelector('[data-act="skip"]')) {
            const skip = document.createElement("button");
            skip.type = "button"; skip.className = "btn-secondary"; skip.dataset.act = "skip"; skip.textContent = "Skip level";
            skip.addEventListener("click", () => { if (!busy) levelOver(false); });
            box.querySelector(".ht-actions").appendChild(skip);
          }
          goBtn.focus({ preventScroll: true });
        }

        function levelOver(ok) {
          clears.push({ cleared: ok, used: placed.length, limit: level.limit, tries });
          const last = levelIndex === cfg.levels.length - 1;
          const actions = box.querySelector(".ht-actions");
          actions.innerHTML = `<button type="button" class="btn" data-act="next">${last ? "See results" : "Next level →"}</button>`;
          const next = actions.querySelector('[data-act="next"]');
          next.addEventListener("click", () => { levelIndex++; if (last) finish(); else showLevel(); });
          next.focus({ preventScroll: true });
        }

        build();
        stopWatch = SS.watchWidth(svg.parentElement, () => { if (!busy) build(); });
        goBtn.focus({ preventScroll: true });
      }

      function finish() {
        stopAll();
        const cleared = clears.filter((c) => c.cleared).length;
        const spare = clears.filter((c) => c.cleared && c.used < c.limit).length;
        Kit.results(box, {
          game: "physics/charges", title: "Charge Steering", score: cleared, total: cfg.levels.length, unit: "levels",
          message: message(cleared, cfg.levels.length),
          details: [`Cleared with charges to spare: ${spare}`],
          xp: xpFor(clears, window.SuperScienceXPConfig.minigames["physics/charges"]),
          onAgain: start,
        });
      }

      start();
      return stopAll;
    },
  });
})();
