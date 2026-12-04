/* Energy Coaster (#games/physics/coaster): pick a starting height on a frictionless ramp and see whether the
 * cart gets round the loop (and over the hill).
 * CONVENTIONS: x to the right, y up, metres, seconds, g = 9.8 m/s². Heights are measured from the bottom of the
 * starting ramp (y = 0). The cart is a SLIDING POINT MASS on top of / inside the track (said in the caption):
 * no friction, no air, no wheels holding it on, and its size is ignored. Energies are for a 1 kg cart.
 *
 * The track is made of straight pieces and circular arcs, so its slope θ and curvature κ are exact everywhere.
 * Motion along the track: d²s/dt² = −g sin θ (velocity Verlet, fixed step).
 * The track can only push, never pull. The push it needs (per kg) is N/m = v² κ + g cos θ, with κ > 0 where the
 * track curves upward (bottom of a dip, inside a loop) and κ < 0 over a crest. If that would be negative, the
 * cart leaves the track and flies freely (projectile). At the top of a loop (θ = π, κ = 1/R) that gives
 * N/m = v²/R − g, so it stays on only if v² ≥ gR, and energy conservation turns that into H ≥ 2.5R above the
 * loop's bottom.
 */
(function () {
  const TAU = 2 * Math.PI, rad = (d) => (d * Math.PI) / 180;

  // Expand the level's pieces into straight lines and arcs. Arc: r and signed turn (radians, + curves upward).
  function expand(p) {
    if (p.line != null) return [{ line: p.line }];
    if (p.arc) return [{ r: p.arc.r, turn: rad(p.arc.turn) }];
    if (p.loop) return [{ r: p.loop, turn: TAU, loop: true }];
    if (p.hill) { // up a slope, over a gently curved crest, down again
      const { height, angle, r, crest } = p.hill, a = rad(angle);
      const rise = height - r * (1 - Math.cos(a)) - crest * (1 - Math.cos(a));
      return [{ r, turn: a }, { line: rise / Math.sin(a) }, { r: crest, turn: -2 * a, crest: true }, { line: rise / Math.sin(a) }, { r, turn: a }];
    }
    throw new Error("unknown track piece");
  }

  // Build the whole track: the starting ramp, then the level's pieces. The ramp is one straight slope at
  // cfg.ramp.angle from rampTop that levels out at rampBottom (0 = ground level; below 0 = a drop into a pit).
  function buildTrack(level, cfg) {
    const a = rad(cfg.ramp.angle), rr = cfg.ramp.r, bend = rr * (1 - Math.cos(a)), bottom = level.rampBottom || 0;
    const rampLine = (level.rampTop - bottom - bend) / Math.sin(a);
    const x0 = -(rr * Math.sin(a) + rampLine * Math.cos(a));
    const raw = [{ line: rampLine, ramp: true }, { r: rr, turn: a, ramp: true }].concat(...level.pieces.map(expand));
    let x = x0, y = level.rampTop, th = -a, s = 0;
    const pieces = raw.map((p) => {
      const len = p.line != null ? p.line : p.r * Math.abs(p.turn);
      const k = p.line != null ? 0 : Math.sign(p.turn) / p.r; // signed curvature
      const piece = { ...p, s0: s, len, x0: x, y0: y, th0: th, k };
      if (k) { piece.cx = x - Math.sin(th) / k; piece.cy = y + Math.cos(th) / k; } // centre of the arc
      const end = at(piece, len);
      x = end.x; y = end.y; th = end.th; s += len;
      return piece;
    });
    return { pieces, total: s, rampEnd: pieces[1].s0 + pieces[1].len, x0, slope: a };
  }
  // Position, slope and curvature a distance d into one piece
  function at(p, d) {
    if (!p.k) return { x: p.x0 + d * Math.cos(p.th0), y: p.y0 + d * Math.sin(p.th0), th: p.th0, k: 0 };
    const th = p.th0 + p.k * d;
    return { x: p.x0 + (Math.sin(th) - Math.sin(p.th0)) / p.k, y: p.y0 - (Math.cos(th) - Math.cos(p.th0)) / p.k, th, k: p.k };
  }
  function pointAt(track, s) {
    const ps = track.pieces;
    let i = 0;
    while (i < ps.length - 1 && s > ps[i].s0 + ps[i].len) i++;
    const out = at(ps[i], Math.min(Math.max(s - ps[i].s0, 0), ps[i].len));
    out.piece = ps[i];
    return out;
  }
  // Where on the ramp a start height H is
  const startS = (track, H, level) => (level.rampTop - H) / Math.sin(track.slope);

  // The lowest start height that works (heights measured from y = 0):
  //   each loop needs 2.5R above its bottom; each hill needs more than its crest height
  function minHeight(level, cfg) {
    const track = buildTrack(level, cfg);
    let need = 0;
    for (const p of track.pieces) {
      if (p.loop) need = Math.max(need, p.y0 + 2.5 * p.r);
      if (p.crest) need = Math.max(need, at(p, p.len / 2).y);
    }
    return need;
  }
  const hasHill = (level) => level.pieces.some((p) => p.hill);

  // N/m below this counts as "can't hold it" (a hair under zero, so H = 2.5R exactly just makes it, as in theory)
  const HOLD_TOL = 0.01;

  // Run from start height H. Returns samples { t, x, y, v, ke, pe } (1 kg cart, pe from y = 0) and the outcome:
  //   "made" reached the end · "fell" left the track (flew off) · "back" rolled back down
  function simulate(level, H, cfg, opts = {}) {
    const g = cfg.g, dt = cfg.dt, every = opts.sampleEvery || 4;
    const track = buildTrack(level, cfg);
    let s = startS(track, H, level), v = 0, t = 0, n = 0;
    const acc = (ss) => -g * Math.sin(pointAt(track, ss).th);
    let a = acc(s);
    const samples = [];
    const push = (x, y, vv) => samples.push({ t, x, y, v: Math.abs(vv), ke: 0.5 * vv * vv, pe: g * y });
    let p = pointAt(track, s);
    push(p.x, p.y, 0);
    let outcome = null, fell = null, minHold = Infinity, reverseAt = null, topSpeed = null, prevS = s, prevV = v;
    while (t < cfg.maxTime) {
      v += 0.5 * dt * a; s += v * dt; a = acc(s); v += 0.5 * dt * a;
      t += dt; n++;
      if (s >= track.total) { s = track.total; p = pointAt(track, s); outcome = "made"; push(p.x, p.y, v); break; }
      p = pointAt(track, s);
      const hold = v * v * p.k + g * Math.cos(p.th); // N/m: the push the track must give
      if (p.piece.loop || p.piece.crest) minHold = Math.min(minHold, hold);
      // Speed as it passes the very top of a loop (halfway round), interpolated between the two steps
      if (p.piece.loop) {
        const half = p.piece.s0 + p.piece.len / 2;
        if (prevS < half && s >= half) topSpeed = Math.abs(prevV + ((v - prevV) * (half - prevS)) / (s - prevS));
      }
      prevS = s; prevV = v;
      if (hold < -HOLD_TOL) { fell = { x: p.x, y: p.y, vx: v * Math.cos(p.th), vy: v * Math.sin(p.th), piece: p.piece }; break; }
      if (v < 0 && reverseAt === null) reverseAt = t;
      if (reverseAt !== null && (t - reverseAt > cfg.rollBack || s < track.rampEnd)) { outcome = "back"; push(p.x, p.y, v); break; }
      if (n % every === 0) push(p.x, p.y, v);
    }
    if (fell) {
      // Free flight: only gravity. It ends when it hits the loop again, or drops below the lowest track point.
      let { x, y, vx, vy } = fell;
      const pc = fell.piece, low = Math.min(...track.pieces.map((q) => Math.min(q.y0, at(q, q.len).y, q.cx != null ? q.cy - 1 / Math.abs(q.k) : Infinity))) - 0.5;
      const t0 = t;
      while (t - t0 < 2.5) {
        vy -= 0.5 * g * dt; x += vx * dt; y += vy * dt; vy -= 0.5 * g * dt; // exact for constant gravity
        t += dt; n++;
        if (n % every === 0) push(x, y, Math.hypot(vx, vy));
        if (pc.loop && Math.hypot(x - pc.cx, y - pc.cy) >= 1 / Math.abs(pc.k) && t - t0 > 0.05) break;
        if (y < low) break;
      }
      push(x, y, Math.hypot(vx, vy));
      outcome = "fell";
    }
    if (!outcome) outcome = "back"; // still sliding about when time ran out
    return { outcome, samples, t, track, minHold, topSpeed, fell: !!fell };
  }

  // Stars: any success = 1; within 25 % of the minimum working height = 2; within 10 % = 3
  function starsFor(level, H, outcome, cfg) {
    if (outcome !== "made") return 0;
    const min = minHeight(level, cfg), EPS = 1e-9;
    return H <= 1.1 * min + EPS ? 3 : H <= 1.25 * min + EPS ? 2 : 1;
  }
  // XP: +perClear per cleared level, +threeStarBonus for 3 stars
  const xpFor = (stars, xpCfg) => stars.reduce((sum, s) => sum + (s > 0 ? xpCfg.perClear + (s === 3 ? xpCfg.threeStarBonus : 0) : 0), 0);

  function message(score, total) {
    const f = score / total;
    if (f >= 0.9) return "Coaster engineer! You found the minimum height every time";
    if (f >= 0.6) return "Great runs! The loop needs 2.5 R: half a radius more than its own height";
    if (f >= 0.3) return "Good start! Energy in = mgh at the top; it must still be moving at the loop's top";
    return "Tricky! Try more height, then shave it down until it only just works";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { expand, buildTrack, pointAt, startS, minHeight, hasHill, simulate, starsFor, xpFor, message, HOLD_TOL };
  }
  if (typeof window === "undefined" || !window.SuperScience || !window.SuperScience.gameKit) return;

  /* ---------- On screen ---------- */
  const SS = window.SuperScience;
  const Kit = SS.gameKit;
  const esc = SS.escapeHTML;
  const AMBER = "#FFB300", CYAN = "#4DD9FF", GREEN = "#2EE59D", RED = "#FF4D5E", MUTED = "#A9B4D6";
  const num = (v, d) => (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toFixed(d).replace("-", "−"); // no "−0"
  const OUT = {
    made: "Made it round!",
    fell: "It fell off the track!",
    back: "Not enough energy: it rolled back.",
  };

  SS.registerGame({
    id: "physics/coaster",
    subject: "Physics",
    icon: "roller-coaster",
    title: "Energy Coaster",
    description: "Find the lowest start that still gets round the loop.",
    status: "live",
    maxScore: 15,

    render(root) {
      const cfg = SS.gameData.coaster;
      const box = document.createElement("div");
      box.className = "ht coaster";
      root.appendChild(box);
      let index = 0, stars = [], stopAnim = null, stopWatch = null, busy = false;
      const stopAll = () => { if (stopAnim) stopAnim(); if (stopWatch) stopWatch(); stopAnim = stopWatch = null; };

      function start() { index = 0; stars = []; showLevel(); }

      function showLevel() {
        stopAll();
        busy = false;
        const level = cfg.levels[index];
        const track = buildTrack(level, cfg);
        let best = 0, lastPath = null;
        const total = stars.reduce((a, b) => a + b, 0);
        box.innerHTML = `
          <div class="game-progress"><span>Level ${index + 1} of ${cfg.levels.length}</span><span aria-label="${total} stars so far">${SS.icon("star", { class: "is-filled" })}${total}</span></div>
          <p class="pr-title">${esc(level.name)}</p>
          <p class="note ht-tip">${esc(level.tip)}</p>
          <div class="graph-wrap ht-stage"><svg class="ht-svg" role="img" aria-label="Side view of a coaster track: a starting ramp on the left${level.pieces.some((p) => p.loop) ? ", a loop" : ""}${hasHill(level) ? ", a hill" : ""}"></svg></div>
          <div class="co-meter" aria-hidden="true"><span class="co-ke"></span><span class="co-pe"></span></div>
          <p class="note co-readout"></p>
          <p class="note phys-caption">Side view. The cart is treated as a sliding point mass: no friction, no air, nothing holding it onto the track. g = 9.8 m/s². Heights are measured from ground level (0 m), so potential energy is negative below it. Energies are for a 1 kg cart.</p>
          <p class="ht-feedback" aria-live="polite"></p>
          <div class="phys-explain" aria-live="polite"></div>
          <div class="ht-controls"></div>
          <div class="btn-row ht-actions"><button type="button" class="btn btn-launch" data-act="run">${SS.icon("play")}Run</button></div>`;

        const svg = box.querySelector(".ht-svg");
        const keEl = box.querySelector(".co-ke"), peEl = box.querySelector(".co-pe");
        const readout = box.querySelector(".co-readout");
        const feedback = box.querySelector(".ht-feedback");
        const explain = box.querySelector(".phys-explain");
        const controls = box.querySelector(".ht-controls");
        const runBtn = box.querySelector('[data-act="run"]');
        const hs = cfg.height;
        const slider = Kit.nudgeSlider(controls, { id: "co-h", label: "Start height", min: hs.min, max: level.rampTop, step: hs.step, value: Math.min(level.rampTop, hs.start), format: (v) => Number(v).toFixed(1) + " m", accent: "amber" });
        const H = () => Number(slider.input.value);

        // Energy bar: kinetic (cyan) + potential (amber) = total, which stays the same. The bar measures
        // potential energy from the lowest point of the track so it is never negative (the numbers use ground level).
        let lowY = 0;
        for (let d = 0; d <= track.total; d += 0.1) lowY = Math.min(lowY, pointAt(track, d).y);
        const scaleE = cfg.g * (level.rampTop - lowY);
        function meter(ke, pe) {
          keEl.style.width = (Math.max(0, ke) / scaleE) * 100 + "%";
          peEl.style.width = (Math.max(0, pe - cfg.g * lowY) / scaleE) * 100 + "%";
        }
        function show(x, y, v, ke, pe) {
          placeCart(x, y);
          meter(ke, pe);
          readout.innerHTML = `Speed <b>${num(v, 1)} m/s</b> · height ${num(y, 1)} m · kinetic <span class="co-k">${num(ke, 0)} J</span> + potential <span class="co-p">${num(pe, 0)} J</span>`;
        }
        function atRest() {
          const p = pointAt(track, startS(track, H(), level));
          show(p.x, p.y, 0, 0, cfg.g * p.y);
          if (scene) {
            scene.hLine.setAttribute("y1", scene.sy(p.y)); scene.hLine.setAttribute("y2", scene.sy(p.y));
          }
        }
        slider.input.addEventListener("input", () => { if (!busy) atRest(); });

        let scene = null;
        function build() {
          const W = Math.max(260, Math.round(svg.parentElement.clientWidth || 600));
          // World box: the whole track, plus a margin
          const pts = [];
          for (let s = 0; s <= track.total; s += 0.1) { const p = pointAt(track, s); pts.push(p); }
          const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
          const pad = 0.8, x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.min(0, ...ys) - pad, y1 = Math.max(...ys) + pad;
          // Fit the width, but don't let tall tracks take over a laptop screen (then centre it instead)
          const k = Math.min(W / (x1 - x0), Math.max(220, W * 0.55) / (y1 - y0)), H0 = Math.round((y1 - y0) * k);
          const ox = (W - (x1 - x0) * k) / 2;
          svg.setAttribute("viewBox", `0 0 ${W} ${H0}`);
          svg.innerHTML = "";
          const sx = (x) => ox + (x - x0) * k, sy = (y) => H0 - (y - y0) * k;
          const font = W < 500 ? 10 : 12;
          SS.svgEl("rect", { x: 0, y: 0, width: W, height: H0, fill: "#050912", rx: 10 }, svg);
          // Height lines every metre (faint) with labels every 2 m
          for (let h = Math.ceil(y0); h <= y1; h++) {
            SS.svgEl("line", { x1: 0, y1: sy(h), x2: W, y2: sy(h), stroke: MUTED, "stroke-width": h === 0 ? 1 : 0.5, opacity: h === 0 ? 0.35 : 0.12 }, svg);
            if (h % 2 === 0) { const t = SS.svgEl("text", { x: 4, y: sy(h) - 2, fill: MUTED, "font-size": font, opacity: 0.7, "font-family": "system-ui, sans-serif" }, svg); t.textContent = `${num(h, 0)} m`; }
          }
          // Minimum-height line is NOT shown (that's the puzzle). The chosen start height is:
          const hLine = SS.svgEl("line", { x1: 0, x2: W, stroke: AMBER, "stroke-width": 1, "stroke-dasharray": "4 4", opacity: 0.5 }, svg);
          SS.svgEl("path", { d: SS.pathD(pts.map((p) => [sx(p.x), sy(p.y)])), fill: "none", stroke: "#c9d3f0", "stroke-width": 3, "stroke-linejoin": "round" }, svg);
          const pathEl = SS.svgEl("path", { fill: "none", stroke: MUTED, "stroke-width": 1.5, opacity: 0.4, "stroke-dasharray": "3 3" }, svg);
          const live = SS.svgEl("path", { fill: "none", stroke: AMBER, "stroke-width": 2, opacity: 0.8 }, svg);
          const flag = SS.iconEl("flag", sx(pts[pts.length - 1].x) - 8, sy(pts[pts.length - 1].y) - 14, 18, svg, { style: `color:${GREEN}` });
          const cart = SS.svgEl("circle", { r: Math.max(6, 0.28 * k), fill: AMBER, stroke: "#fff", "stroke-width": 1.5, style: "filter: drop-shadow(0 0 6px rgba(255,179,0,0.8))" }, svg);
          const burst = SS.svgEl("circle", { r: 0, fill: "none", stroke: RED, "stroke-width": 2, opacity: 0 }, svg);
          scene = { sx, sy, k, cart, burst, pathEl, live, hLine, flag };
          if (lastPath) pathEl.setAttribute("d", toD(lastPath));
          atRest();
        }
        const toD = (S) => SS.pathD(S.map((p) => [scene.sx(p.x), scene.sy(p.y)]));
        function placeCart(x, y) { if (scene) { scene.cart.setAttribute("cx", scene.sx(x).toFixed(1)); scene.cart.setAttribute("cy", scene.sy(y).toFixed(1)); } }

        runBtn.addEventListener("click", () => {
          if (busy) return;
          busy = true;
          runBtn.disabled = true; slider.input.disabled = true; slider.buttons.forEach((b) => (b.disabled = true));
          feedback.textContent = ""; feedback.className = "ht-feedback"; explain.innerHTML = "";
          scene.burst.setAttribute("opacity", 0);
          const h = H(), res = simulate(level, h, cfg);
          const S = res.samples, T = res.t;
          const rate = SS.reducedMotion() ? Math.max(cfg.playRate, T / 1) : cfg.playRate;
          let tau = 0, prev = 0, i = 0;
          stopAnim = SS.physicsLoop({
            step(dt) { prev = tau; tau = Math.min(T, tau + dt * rate); },
            render(alpha) {
              const tt = SS.lerp(prev, tau, alpha);
              while (i < S.length - 2 && S[i + 1].t <= tt) i++;
              const a = S[i], b = S[Math.min(i + 1, S.length - 1)];
              const u = b.t > a.t ? Math.min(1, (tt - a.t) / (b.t - a.t)) : 1;
              const L = (key) => SS.lerp(a[key], b[key], u);
              show(L("x"), L("y"), L("v"), L("ke"), L("pe"));
              scene.live.setAttribute("d", toD(S.slice(Math.max(0, i - 60), i + 1)));
              if (tau >= T) { stopAnim = null; done(h, res); return false; }
            },
          });
        });

        function done(h, res) {
          busy = false;
          lastPath = res.samples;
          scene.pathEl.setAttribute("d", toD(res.samples));
          scene.live.setAttribute("d", "");
          const s = starsFor(level, h, res.outcome, cfg), ok = s > 0;
          if (res.outcome === "fell") {
            const end = res.samples[res.samples.length - 1];
            scene.burst.setAttribute("cx", scene.sx(end.x)); scene.burst.setAttribute("cy", scene.sy(end.y));
            scene.burst.setAttribute("r", 14); scene.burst.setAttribute("opacity", 0.9);
          }
          feedback.innerHTML = SS.icon(ok ? "check" : "triangle-alert") + esc(OUT[res.outcome]);
          feedback.className = "ht-feedback pop " + (ok ? "right" : "wrong");
          const loops = track.pieces.filter((p) => p.loop);
          const lines = [];
          if (loops.length) {
            const L = loops[0], R = L.r;
            const vTop2 = 2 * cfg.g * (h - (L.y0 + 2 * R));
            lines.push(`Loop radius R = ${R} m, bottom at ${num(L.y0, 1)} m, top at ${num(L.y0 + 2 * R, 1)} m. To stay on at the top it needs v² ≥ gR = ${(cfg.g * R).toFixed(1)} m²/s².`);
            lines.push(vTop2 > 0
              ? `Starting at ${h.toFixed(1)} m, energy says v² at the top = 2g × (${h.toFixed(1)} − ${num(L.y0 + 2 * R, 1)}) = <b>${vTop2.toFixed(1)} m²/s²</b>${vTop2 >= cfg.g * R - 1e-9 ? " (enough)" : " (too little)"}.`
              : `Starting at ${h.toFixed(1)} m it can't even reach the top of the loop (that's at ${num(L.y0 + 2 * R, 1)} m).`);
            lines.push(`So the start must be at least 2.5R = ${(2.5 * R).toFixed(2)} m above the loop's bottom.`);
          }
          if (hasHill(level)) {
            const crest = track.pieces.find((p) => p.crest), hc = pointAt(track, crest.s0 + crest.len / 2).y;
            lines.push(`The hill's top is ${hc.toFixed(1)} m high. With no friction, the cart gets over only if it starts higher than that (its kinetic energy at the crest is g × (start − ${hc.toFixed(1)}) per kg).`);
          }
          if (ok) {
            const min = minHeight(level, cfg);
            lines.push(`Lowest start that works: <b>${min.toFixed(2)} m</b>. You used ${h.toFixed(1)} m (${Math.round((h / min - 1) * 100)}% above it).`);
          }
          explain.innerHTML = (ok ? `<p class="ht-stars pop stars-${s}">${SS.stars(s)}</p>` : "") + lines.map((l) => `<p>${l}</p>`).join("");
          if (window.SFX) (ok ? SFX.playCorrect() : SFX.playWrong());
          best = Math.max(best, s);
          const actions = box.querySelector(".ht-actions");
          const last = index === cfg.levels.length - 1;
          actions.innerHTML = `<button type="button" class="btn-secondary" data-act="again">${SS.icon("rotate-ccw")}Try another height</button>` +
            (best > 0 ? `<button type="button" class="btn" data-act="next">${last ? "See results" : "Next level →"}</button>` : `<button type="button" class="btn-secondary" data-act="skip">Skip level</button>`);
          actions.querySelector('[data-act="again"]').addEventListener("click", () => {
            actions.innerHTML = `<button type="button" class="btn btn-launch" data-act="run">${SS.icon("play")}Run</button>`;
            const rb = actions.querySelector('[data-act="run"]');
            rb.addEventListener("click", () => runBtn.click());
            runBtn.disabled = false; slider.input.disabled = false; slider.buttons.forEach((b) => (b.disabled = false));
            feedback.textContent = ""; feedback.className = "ht-feedback"; explain.innerHTML = "";
            scene.burst.setAttribute("opacity", 0);
            atRest();
            slider.input.focus({ preventScroll: true });
          });
          const nxt = actions.querySelector('[data-act="next"], [data-act="skip"]');
          nxt.addEventListener("click", () => { stars.push(best); index++; if (last) finish(); else showLevel(); });
          (best > 0 ? nxt : actions.querySelector('[data-act="again"]')).focus({ preventScroll: true });
        }

        build();
        stopWatch = SS.watchWidth(svg.parentElement, () => { if (!busy) build(); });
        slider.input.focus({ preventScroll: true });
      }

      function finish() {
        stopAll();
        const score = stars.reduce((a, b) => a + b, 0), max = cfg.levels.length * 3;
        Kit.results(box, {
          game: "physics/coaster", title: "Energy Coaster", score, total: max, unit: "stars",
          message: message(score, max),
          details: [`Levels cleared: ${stars.filter((s) => s > 0).length} of ${cfg.levels.length} · 3-star runs: ${stars.filter((s) => s === 3).length}`, { html: stars.map((n) => SS.stars(n)).join(" ") }],
          xp: xpFor(stars, window.SuperScienceXPConfig.minigames["physics/coaster"]),
          onAgain: start,
        });
      }

      start();
      return stopAll;
    },
  });
})();
