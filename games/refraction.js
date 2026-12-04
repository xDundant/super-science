/* Laser Refraction (#games/physics/refraction): aim a laser through transparent shapes to hit a target.
 * CONVENTIONS: x to the right, y up (units are just "squares" on the bench). The laser angle is measured from
 * the horizontal, positive = upward. Angles of incidence and refraction are measured from the NORMAL (the line
 * at right angles to the surface), as in Snell's law.
 *
 * Physics (computed here):
 *   Snell's law: n₁ sin θ₁ = n₂ sin θ₂. If n₁ sin θ₁ / n₂ > 1 there is no refracted beam: TOTAL INTERNAL
 *   REFLECTION (only possible going into a lower n). Critical angle: sin θc = n₂ / n₁.
 *   Partial reflection: the share reflected is the Fresnel reflectance for unpolarised light,
 *   R = (Rs + Rp) / 2, with Rs = ((n₁cos θ₁ − n₂cos θ₂)/(n₁cos θ₁ + n₂cos θ₂))², Rp = ((n₁cos θ₂ − n₂cos θ₁)/(n₁cos θ₂ + n₂cos θ₁))².
 *   The rest (1 − R) goes through. Nothing is absorbed.
 * Simplifications (said in the game): one colour of light (no dispersion), light travels as thin rays, the
 * shapes are perfectly clear, and only the surfaces reflect.
 */
(function () {
  const DEG = Math.PI / 180;

  // Snell's law. Angles in degrees from the normal. Returns null for total internal reflection.
  function snell(n1, n2, inc) {
    const s = (n1 / n2) * Math.sin(inc * DEG);
    return Math.abs(s) > 1 ? null : Math.asin(s) / DEG;
  }
  // Critical angle (degrees) going from n1 into a lower n2; null if there isn't one
  const criticalAngle = (n1, n2) => (n2 < n1 ? Math.asin(n2 / n1) / DEG : null);
  // Fresnel reflectance (unpolarised) for incidence angle inc (degrees); 1 for TIR
  function reflectance(n1, n2, inc) {
    const ref = snell(n1, n2, inc);
    if (ref === null) return 1;
    const ci = Math.cos(inc * DEG), ct = Math.cos(ref * DEG);
    const rs = (n1 * ci - n2 * ct) / (n1 * ci + n2 * ct), rp = (n1 * ct - n2 * ci) / (n1 * ct + n2 * ci);
    return (rs * rs + rp * rp) / 2;
  }

  // Shapes: { pts: [[x, y], …] (a convex polygon, corners anticlockwise or clockwise), n }
  // Is (x, y) inside a convex polygon?
  function inside(shape, x, y) {
    const p = shape.pts;
    let sign = 0;
    for (let i = 0; i < p.length; i++) {
      const [ax, ay] = p[i], [bx, by] = p[(i + 1) % p.length];
      const c = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
      if (Math.abs(c) < 1e-12) continue;
      if (sign === 0) sign = Math.sign(c); else if (Math.sign(c) !== sign) return false;
    }
    return true;
  }

  // Nearest hit of a ray (from x, y along unit dx, dy) with any shape edge
  function nearestHit(shapes, x, y, dx, dy) {
    let best = null;
    shapes.forEach((sh, si) => {
      const p = sh.pts;
      for (let i = 0; i < p.length; i++) {
        const [ax, ay] = p[i], [bx, by] = p[(i + 1) % p.length];
        const ex = bx - ax, ey = by - ay, den = dx * ey - dy * ex;
        if (Math.abs(den) < 1e-12) continue;
        const t = ((ax - x) * ey - (ay - y) * ex) / den, u = ((ax - x) * dy - (ay - y) * dx) / den;
        if (t > 1e-7 && u >= -1e-9 && u <= 1 + 1e-9 && (!best || t < best.t)) {
          const len = Math.hypot(ex, ey);
          best = { t, shape: si, nx: ey / len, ny: -ex / len }; // a unit normal to the edge (either side)
        }
      }
    });
    return best;
  }

  // Trace the beam. Returns segments { x1, y1, x2, y2, I (share of the laser's power), kind } where kind is
  // "beam" (the main beam), "partial" (a weak partial reflection) or "tir" (after total internal reflection),
  // and events at each surface the main beam meets: { x, y, n1, n2, inc, ref (null = TIR), R }.
  function trace(level, angle, cfg, opts = {}) {
    const shapes = level.shapes, W = cfg.world;
    const segs = [], events = [];
    const minI = opts.minI || cfg.minIntensity, maxSegs = opts.maxSegs || 60;
    // which medium a point is in
    const nAt = (x, y) => { for (const s of shapes) if (inside(s, x, y)) return s.n; return cfg.nAir; };
    const stack = [{ x: level.laser.x, y: level.laser.y, dx: Math.cos(angle * DEG), dy: Math.sin(angle * DEG), I: 1, kind: "beam", main: true, tir: false }];
    while (stack.length && segs.length < maxSegs) {
      const r = stack.shift();
      const hit = nearestHit(shapes, r.x, r.y, r.dx, r.dy);
      // distance to the edge of the bench
      const tx = r.dx > 0 ? (W.x1 - r.x) / r.dx : r.dx < 0 ? (W.x0 - r.x) / r.dx : Infinity;
      const ty = r.dy > 0 ? (W.y1 - r.y) / r.dy : r.dy < 0 ? (W.y0 - r.y) / r.dy : Infinity;
      const tOut = Math.min(tx, ty);
      const kind = r.main ? (r.tir ? "tir" : "beam") : "partial";
      if (!hit || hit.t >= tOut) {
        segs.push({ x1: r.x, y1: r.y, x2: r.x + r.dx * tOut, y2: r.y + r.dy * tOut, I: r.I, kind, main: r.main });
        continue;
      }
      const hx = r.x + r.dx * hit.t, hy = r.y + r.dy * hit.t;
      segs.push({ x1: r.x, y1: r.y, x2: hx, y2: hy, I: r.I, kind, main: r.main });
      // media on each side: just before and just after the surface
      const n1 = nAt(r.x + r.dx * (hit.t - 1e-6), r.y + r.dy * (hit.t - 1e-6));
      const n2 = nAt(r.x + r.dx * (hit.t + 1e-6), r.y + r.dy * (hit.t + 1e-6));
      // normal pointing back towards where the light came from
      let nx = hit.nx, ny = hit.ny;
      if (nx * r.dx + ny * r.dy > 0) { nx = -nx; ny = -ny; }
      const cosi = Math.min(1, -(nx * r.dx + ny * r.dy)), inc = Math.acos(cosi) / DEG;
      const eta = n1 / n2, k = 1 - eta * eta * (1 - cosi * cosi);
      const R = reflectance(n1, n2, inc);
      const rdx = r.dx + 2 * cosi * nx, rdy = r.dy + 2 * cosi * ny; // mirror direction
      if (r.main) events.push({ x: hx, y: hy, n1, n2, inc, ref: k < 0 ? null : Math.acos(Math.sqrt(k)) / DEG, R, nx, ny });
      if (k < 0) {
        // Total internal reflection: all of it comes back
        stack.push({ x: hx, y: hy, dx: rdx, dy: rdy, I: r.I, main: r.main, tir: true });
      } else {
        const tdx = eta * r.dx + (eta * cosi - Math.sqrt(k)) * nx, tdy = eta * r.dy + (eta * cosi - Math.sqrt(k)) * ny;
        const L = Math.hypot(tdx, tdy);
        if (r.I * (1 - R) >= minI) stack.push({ x: hx, y: hy, dx: tdx / L, dy: tdy / L, I: r.I * (1 - R), main: r.main, tir: r.tir });
        if (r.I * R >= minI) stack.push({ x: hx, y: hy, dx: rdx, dy: rdy, I: r.I * R, main: false, tir: false });
      }
    }
    return { segs, events };
  }

  // Does a strong enough part of the beam pass through the target circle?
  function hits(level, segs, cfg) {
    const { x, y, r } = level.target;
    return segs.some((s) => {
      if (s.I < cfg.hitIntensity) return false;
      const dx = s.x2 - s.x1, dy = s.y2 - s.y1, L2 = dx * dx + dy * dy;
      const u = L2 ? Math.max(0, Math.min(1, ((x - s.x1) * dx + (y - s.y1) * dy) / L2)) : 0;
      return Math.hypot(s.x1 + u * dx - x, s.y1 + u * dy - y) <= r;
    });
  }
  // Fire: did it hit, and was there total internal reflection on the way?
  function fire(level, angle, cfg) {
    const t = trace(level, angle, cfg);
    return { ...t, hit: hits(level, t.segs, cfg), tir: t.events.some((e) => e.ref === null) };
  }
  // The level's goal: hit the target (and, where the level says so, use total internal reflection)
  const cleared = (level, shot) => shot.hit && (!level.needTIR || shot.segs.some((s) => s.kind === "tir" && s.I >= 0.5));

  const starsFor = (tryNumber, tries) => Math.max(0, tries + 1 - tryNumber);
  const xpFor = (stars, xpCfg) => stars.reduce((sum, s) => sum + (s > 0 ? xpCfg.perClear : 0), 0);
  function message(score, total) {
    const f = score / total;
    if (f >= 0.9) return "Optics ace! You bent light exactly where you wanted";
    if (f >= 0.6) return "Bright work! Remember: into a slower medium, light bends towards the normal";
    if (f >= 0.3) return "Good start. Use the live angles: n₁ sin θ₁ = n₂ sin θ₂";
    return "Tricky! Light bends towards the normal going in, away from it coming out";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { snell, criticalAngle, reflectance, inside, trace, hits, fire, cleared, starsFor, xpFor, message };
  }
  if (typeof window === "undefined" || !window.SuperScience || !window.SuperScience.gameKit) return;

  /* ---------- On screen ---------- */
  const SS = window.SuperScience;
  const Kit = SS.gameKit;
  const esc = SS.escapeHTML;
  const LASER = "#FF4D5E", GREEN = "#2EE59D", MUTED = "#A9B4D6", AMBER = "#FFB300", TIRC = "#FFE14D";
  const NAME = (n, cfg) => (Object.entries(cfg.materials).find(([, v]) => v === n) || ["?"])[0];
  const FILL = { water: "rgba(77,150,255,0.22)", glass: "rgba(180,230,255,0.16)", diamond: "rgba(220,200,255,0.24)" };
  const fmtA = (a) => a.toFixed(1) + "°";

  SS.registerGame({
    id: "physics/refraction",
    subject: "Physics",
    icon: "flashlight",
    title: "Laser Refraction",
    description: "Aim a laser through glass, water and diamond to hit the target.",
    status: "live",
    maxScore: 15,

    render(root) {
      const cfg = SS.gameData.refraction;
      const box = document.createElement("div");
      box.className = "ht refraction";
      root.appendChild(box);
      let index = 0, stars = [], stopAnim = null, stopWatch = null, busy = false;
      const stopAll = () => { if (stopAnim) stopAnim(); if (stopWatch) stopWatch(); stopAnim = stopWatch = null; };

      function start() { index = 0; stars = []; showLevel(); }

      function showLevel() {
        stopAll();
        busy = false;
        const level = cfg.levels[index];
        const shots = []; // earlier tries: { angle, hit, segs }
        const total = stars.reduce((a, b) => a + b, 0);
        const mats = [...new Set(level.shapes.map((s) => NAME(s.n, cfg)))];
        box.innerHTML = `
          <div class="game-progress"><span>Level ${index + 1} of ${cfg.levels.length}</span><span aria-label="${total} stars so far">${SS.icon("star", { class: "is-filled" })}${total}</span></div>
          <p class="pr-title">${esc(level.name)}</p>
          <p class="note ht-tip">${esc(level.tip)}</p>
          <div class="graph-wrap ht-stage"><svg class="ht-svg" role="img" aria-label="A laser on the left, ${mats.join(" and ")} shapes, and a round target"></svg></div>
          <p class="note lz-readout" aria-live="polite"></p>
          <p class="note phys-caption">Refractive index n: air ${cfg.materials.air.toFixed(2)}, water ${cfg.materials.water.toFixed(2)}, glass ${cfg.materials.glass.toFixed(2)}, diamond ${cfg.materials.diamond.toFixed(2)}. Angles of incidence and refraction are measured from the normal (dashed line). One colour of light, perfectly clear materials; faint lines are partial reflections, bright yellow is total internal reflection.</p>
          <div class="ht-shots" aria-label="Tries left"></div>
          <p class="ht-feedback" aria-live="polite"></p>
          <div class="phys-explain" aria-live="polite"></div>
          <div class="ht-controls"></div>
          <div class="btn-row ht-actions"><button type="button" class="btn btn-launch" data-act="fire">${SS.icon("flashlight")}Fire</button></div>`;

        const svg = box.querySelector(".ht-svg");
        const readout = box.querySelector(".lz-readout");
        const feedback = box.querySelector(".ht-feedback");
        const explain = box.querySelector(".phys-explain");
        const controls = box.querySelector(".ht-controls");
        const triesEl = box.querySelector(".ht-shots");
        const fireBtn = box.querySelector('[data-act="fire"]');
        const aim = Kit.nudgeSlider(controls, { id: "lz-angle", label: "Laser angle", min: level.angle.min, max: level.angle.max, step: cfg.angleStep, value: level.angle.start, format: (v) => (Number(v) > 0 ? "+" : "") + Number(v).toFixed(1) + "°", accent: "amber" });
        const angle = () => Number(aim.input.value);

        function drawTries() {
          triesEl.innerHTML = Array.from({ length: cfg.tries }, (_, i) => {
            const t = shots[i];
            return `<span class="ht-shot ${!t ? "is-left" : t.ok ? "is-hit" : "is-miss"}" aria-hidden="true">●</span>`;
          }).join("");
          triesEl.setAttribute("aria-label", `${cfg.tries - shots.length} tries left`);
        }

        let scene = null;
        function build() {
          const W = Math.max(260, Math.round(svg.parentElement.clientWidth || 600));
          const Wd = cfg.world.x1 - cfg.world.x0, Hd = cfg.world.y1 - cfg.world.y0;
          const k = W / Wd, H = Math.round(Hd * k);
          svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
          svg.innerHTML = "";
          const sx = (x) => (x - cfg.world.x0) * k, sy = (y) => H - (y - cfg.world.y0) * k;
          const font = W < 500 ? 10 : 12;
          SS.svgEl("rect", { x: 0, y: 0, width: W, height: H, fill: "#050912", rx: 10 }, svg);
          level.shapes.forEach((sh) => {
            const name = NAME(sh.n, cfg);
            SS.svgEl("path", { d: SS.pathD(sh.pts.map(([x, y]) => [sx(x), sy(y)])) + "Z", fill: FILL[name] || "rgba(255,255,255,0.1)", stroke: "#c9e6ff", "stroke-width": 1.2, "stroke-opacity": 0.6 }, svg);
            const cx = sh.pts.reduce((a, p) => a + p[0], 0) / sh.pts.length, cy = Math.min(...sh.pts.map((p) => p[1]));
            const t = SS.svgEl("text", { x: sx(cx), y: sy(cy) - 4, "text-anchor": "middle", fill: MUTED, "font-size": font, "font-family": "system-ui, sans-serif" }, svg);
            t.textContent = `${name} n = ${sh.n.toFixed(2)}`;
          });
          // Target
          const T = level.target;
          SS.svgEl("circle", { cx: sx(T.x), cy: sy(T.y), r: T.r * k, fill: "rgba(46,229,157,0.15)", stroke: GREEN, "stroke-width": 2 }, svg);
          SS.svgEl("circle", { cx: sx(T.x), cy: sy(T.y), r: T.r * k * 0.45, fill: "none", stroke: GREEN, "stroke-width": 1.5 }, svg);
          const old = SS.svgEl("g", { opacity: 0.25 }, svg);   // earlier shots
          const beams = SS.svgEl("g", { "stroke-linecap": "round" }, svg);
          const guide = SS.svgEl("g", {}, svg);                 // live aim + first-surface angles
          // Laser body
          const laser = SS.svgEl("g", {}, svg);
          SS.svgEl("rect", { x: -22, y: -7, width: 26, height: 14, rx: 3, fill: "#2a3150", stroke: LASER, "stroke-width": 1.5 }, laser);
          SS.svgEl("circle", { cx: 4, cy: 0, r: 3, fill: LASER }, laser);
          scene = { k, sx, sy, W, H, old, beams, guide, laser, font };
          shots.forEach((s) => drawSegs(old, s.segs, 1));
          preview();
        }
        const segLine = (g, s, frac) => {
          const x2 = s.x1 + (s.x2 - s.x1) * frac, y2 = s.y1 + (s.y2 - s.y1) * frac;
          const strong = s.kind === "tir" ? TIRC : LASER;
          const width = s.kind === "partial" ? 1.2 : 2.6;
          const op = s.kind === "partial" ? Math.min(0.85, 0.25 + 3 * s.I) : Math.max(0.55, Math.min(1, s.I + 0.15));
          SS.svgEl("line", { x1: scene.sx(s.x1).toFixed(1), y1: scene.sy(s.y1).toFixed(1), x2: scene.sx(x2).toFixed(1), y2: scene.sy(y2).toFixed(1), stroke: strong, "stroke-width": width, opacity: op, style: s.kind === "partial" ? "" : `filter: drop-shadow(0 0 4px ${strong})` }, g);
        };
        function drawSegs(g, segs, frac) { segs.forEach((s) => segLine(g, s, frac)); }

        // Live: point the laser, show the beam up to the first surface (plus a short stub of the bent beam)
        // and the angles of incidence and refraction there. The rest stays hidden until you fire.
        function preview() {
          if (!scene) return;
          const a = angle(), L = level.laser;
          scene.laser.setAttribute("transform", `translate(${scene.sx(L.x).toFixed(1)},${scene.sy(L.y).toFixed(1)}) rotate(${-a})`);
          scene.guide.innerHTML = "";
          const t = trace(level, a, cfg, { maxSegs: 2, minI: 0.5 });
          const first = t.segs[0], ev = t.events[0];
          SS.svgEl("line", { x1: scene.sx(first.x1), y1: scene.sy(first.y1), x2: scene.sx(first.x2), y2: scene.sy(first.y2), stroke: LASER, "stroke-width": 1.5, "stroke-dasharray": "5 5", opacity: 0.8 }, scene.guide);
          if (!ev) { readout.innerHTML = `Angle ${fmtA(a)}: the beam misses every shape.`; return; }
          // the normal at the first surface (dashed), and a short stub of where the beam goes next
          const nl = 0.9;
          SS.svgEl("line", { x1: scene.sx(ev.x - ev.nx * nl), y1: scene.sy(ev.y - ev.ny * nl), x2: scene.sx(ev.x + ev.nx * nl), y2: scene.sy(ev.y + ev.ny * nl), stroke: MUTED, "stroke-width": 1, "stroke-dasharray": "3 3" }, scene.guide);
          const next = t.segs[1];
          if (next) {
            const len = Math.hypot(next.x2 - next.x1, next.y2 - next.y1), f = Math.min(1, 0.8 / len);
            SS.svgEl("line", { x1: scene.sx(next.x1), y1: scene.sy(next.y1), x2: scene.sx(next.x1 + (next.x2 - next.x1) * f), y2: scene.sy(next.y1 + (next.y2 - next.y1) * f), stroke: ev.ref === null ? TIRC : LASER, "stroke-width": 1.5, "stroke-dasharray": "2 3" }, scene.guide);
          }
          const into = NAME(ev.n2, cfg), from = NAME(ev.n1, cfg);
          readout.innerHTML = ev.ref === null
            ? `${from} → ${into}: incidence <b>${fmtA(ev.inc)}</b>, beyond the critical angle: total internal reflection`
            : `First surface, ${from} → ${into}: incidence <b>${fmtA(ev.inc)}</b>, refraction <b>${fmtA(ev.ref)}</b>`;
        }
        aim.input.addEventListener("input", () => { if (!busy) preview(); });

        fireBtn.addEventListener("click", () => {
          if (busy || shots.length >= cfg.tries) return;
          busy = true;
          fireBtn.disabled = true; aim.input.disabled = true; aim.buttons.forEach((b) => (b.disabled = true));
          feedback.textContent = ""; feedback.className = "ht-feedback"; explain.innerHTML = "";
          const a = angle(), shot = fire(level, a, cfg), ok = cleared(level, shot);
          scene.guide.innerHTML = "";
          scene.beams.innerHTML = "";
          // Draw the beam growing outwards: each segment starts when the light reaches its start
          const lens = shot.segs.map((s) => Math.hypot(s.x2 - s.x1, s.y2 - s.y1));
          const startAt = []; // distance travelled from the laser when each segment starts
          shot.segs.forEach((s, i) => {
            const parent = shot.segs.findIndex((p, j) => j < i && Math.hypot(p.x2 - s.x1, p.y2 - s.y1) < 1e-6);
            startAt[i] = parent >= 0 ? startAt[parent] + lens[parent] : 0;
          });
          const D = Math.max(...shot.segs.map((s, i) => startAt[i] + lens[i]));
          const speed = SS.reducedMotion() ? D / 0.05 : cfg.beamSpeed;
          let d = 0, prev = 0;
          stopAnim = SS.physicsLoop({
            step(h) { prev = d; d = Math.min(D, d + h * speed); },
            render(alpha) {
              const dd = SS.lerp(prev, d, alpha);
              scene.beams.innerHTML = "";
              shot.segs.forEach((s, i) => { if (dd > startAt[i]) segLine(scene.beams, s, Math.min(1, (dd - startAt[i]) / lens[i])); });
              if (d >= D) { stopAnim = null; done(a, shot, ok); return false; }
            },
          });
        });

        function done(a, shot, ok) {
          busy = false;
          shots.push({ angle: a, ok, segs: shot.segs });
          drawTries();
          feedback.innerHTML = SS.icon(ok ? "check" : "triangle-alert") + (ok ? "Hit!" : shot.hit && level.needTIR ? "Hit, but not by a totally internally reflected beam" : "Missed.");
          feedback.className = "ht-feedback pop " + (ok ? "right" : "wrong");
          const lines = shot.events.slice(0, 4).map((e) => {
            const from = NAME(e.n1, cfg), into = NAME(e.n2, cfg);
            if (e.ref === null) return `${from} → ${into}: ${fmtA(e.inc)} is more than the critical angle ${fmtA(criticalAngle(e.n1, e.n2))}, so <b>all</b> the light reflects (total internal reflection).`;
            const bend = e.n2 > e.n1 ? "towards" : e.n2 < e.n1 ? "away from" : "not";
            return `${from} → ${into}: ${e.n1.toFixed(2)} × sin ${fmtA(e.inc)} = ${e.n2.toFixed(2)} × sin <b>${fmtA(e.ref)}</b>, so it bends ${bend} the normal; ${Math.round(e.R * 100)}% reflects.`;
          });
          const s = ok ? starsFor(shots.length, cfg.tries) : 0;
          explain.innerHTML = (ok ? `<p class="ht-stars pop stars-${s}">${SS.stars(s)}</p>` : "") + lines.map((l) => `<p>${l}</p>`).join("");
          if (window.SFX) (ok ? SFX.playCorrect() : SFX.playWrong());
          if (ok || shots.length >= cfg.tries) return levelOver(s);
          drawSegs(scene.old, shot.segs, 1);
          fireBtn.disabled = false; aim.input.disabled = false; aim.buttons.forEach((b) => (b.disabled = false));
          aim.input.focus({ preventScroll: true });
        }

        function levelOver(s) {
          stars.push(s);
          if (!s) explain.innerHTML += `<p>One angle that works: <b>${(level.solution > 0 ? "+" : "") + level.solution.toFixed(1)}°</b>.</p>`;
          const last = index === cfg.levels.length - 1;
          const actions = box.querySelector(".ht-actions");
          actions.innerHTML = `<button type="button" class="btn" data-act="next">${last ? "See results" : "Next level →"}</button>`;
          const next = actions.querySelector('[data-act="next"]');
          next.addEventListener("click", () => { index++; if (last) finish(); else showLevel(); });
          next.focus({ preventScroll: true });
        }

        drawTries();
        build();
        stopWatch = SS.watchWidth(svg.parentElement, () => { if (!busy) build(); });
        aim.input.focus({ preventScroll: true });
      }

      function finish() {
        stopAll();
        const score = stars.reduce((a, b) => a + b, 0), max = cfg.levels.length * 3;
        Kit.results(box, {
          game: "physics/refraction", title: "Laser Refraction", score, total: max, unit: "stars",
          message: message(score, max),
          details: [`Levels cleared: ${stars.filter((s) => s > 0).length} of ${cfg.levels.length} · first-try hits: ${stars.filter((s) => s === 3).length}`, { html: stars.map((n) => SS.stars(n)).join(" ") }],
          xp: xpFor(stars, window.SuperScienceXPConfig.minigames["physics/refraction"]),
          onAgain: start,
        });
      }

      start();
      return stopAll;
    },
  });
})();
