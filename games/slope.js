/* Minigame (Maths signature): Slope Detective (#games/maths/slope)
 * A point glides along a curve and stops. Rounds 1–5: is the slope there positive, negative or zero?
 * Rounds 6–10: turn a line until it matches the tangent; scored by the angle between your line and the real
 * tangent (the tangent's angle is arctan f'(x), measured from the horizontal).
 * CONVENTIONS: x right, y up, equal scales on both axes. Content: games/data/slope.js.
 */
(function () {
  const Kit = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameKit) || require("./kit.js");
  const DATA = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameData && window.SuperScience.gameData.slope) || require("./data/slope.js");

  // The curves and their derivatives
  const CURVES = {
    x2: { f: (x) => x * x, d: (x) => 2 * x, label: "x²", dlabel: "2x", why: "the power rule: d/dx xⁿ = n xⁿ⁻¹" },
    sin: { f: Math.sin, d: Math.cos, label: "sin x", dlabel: "cos x", why: "the slope of sin x is cos x" },
    exp: { f: Math.exp, d: Math.exp, label: "eˣ", dlabel: "eˣ", why: "eˣ is its own slope, so it is always positive" },
    cubic: { f: (x) => x ** 3 - 3 * x, d: (x) => 3 * x * x - 3, label: "x³ − 3x", dlabel: "3x² − 3", why: "the power rule on each term" },
    ln: { f: Math.log, d: (x) => 1 / x, label: "ln x", dlabel: "1/x", why: "the slope of ln x is 1/x, positive for every x > 0" },
  };
  // "pi/2" → { x: 1.5707…, text: "π/2" }; numbers stay as they are
  function point(v) {
    if (typeof v === "number") return { x: v, text: String(v).replace("-", "−") };
    const m = /^(-?\d*)pi(?:\/(\d+))?$/.exec(v);
    if (!m) throw new Error("bad x: " + v);
    const k = m[1] === "" ? 1 : m[1] === "-" ? -1 : Number(m[1]), den = m[2] ? Number(m[2]) : 1;
    return { x: (k * Math.PI) / den, text: `${k === 1 ? "" : k === -1 ? "−" : k}π${den === 1 ? "" : "/" + den}` };
  }
  const ZERO = 1e-9; // |f'| below this counts as exactly 0 (cos(π/2) is 6e-17 in floating point)
  const signOf = (curve, x) => { const s = CURVES[curve].d(x); return Math.abs(s) < ZERO ? "zero" : s > 0 ? "positive" : "negative"; };
  const tangentAngle = (curve, x) => (Math.atan(CURVES[curve].d(x)) * 180) / Math.PI;
  // Smallest angle between two lines (degrees, 0 to 90): a line at 80° and one at −80° are 20° apart
  function angleError(a, b) {
    let e = Math.abs(a - b) % 180;
    return e > 90 ? 180 - e : e;
  }
  const marksFor = (err, close) => (err <= close.full ? 3 : err <= close.partial ? 1 : 0);

  // 10 rounds: 5 sign rounds (at least one positive, one negative, one zero), then 5 tangent rounds (each curve once)
  function makeRounds(random) {
    const pool = [];
    Object.entries(DATA.curves).forEach(([c, cfg]) => cfg.signPts.forEach((v) => pool.push({ curve: c, ...point(v) })));
    let sign;
    for (let tries = 0; tries < 200; tries++) {
      sign = Kit.shuffle(pool, random).slice(0, DATA.rounds.sign);
      const kinds = new Set(sign.map((r) => signOf(r.curve, r.x)));
      const curves = new Set(sign.map((r) => r.curve));
      if (kinds.size === 3 && curves.size >= 3) break;
    }
    const tangent = Kit.shuffle(Object.keys(DATA.curves), random).slice(0, DATA.rounds.tangent).map((c) => {
      const pts = DATA.curves[c].tangentPts;
      return { curve: c, ...point(pts[Math.floor(random() * pts.length)]) };
    });
    return sign.map((r) => ({ type: "sign", ...r, answer: signOf(r.curve, r.x) }))
      .concat(tangent.map((r) => ({ type: "tangent", ...r, answer: tangentAngle(r.curve, r.x) })));
  }

  const fmtNum = (v) => (Math.abs(v) < ZERO ? "0" : (Math.abs(v - Math.round(v)) < 1e-9 ? String(Math.round(v)) : v.toFixed(2)).replace("-", "−"));
  function explain(r) {
    const C = CURVES[r.curve], s = C.d(r.x);
    const lines = [`f(x) = ${C.label}, so f'(x) = ${C.dlabel} (${C.why}).`, `At x = ${r.text}: f'(${r.text}) = ${fmtNum(s)}.`];
    if (Math.abs(s) < ZERO) lines.push("The slope is zero: the tangent is flat. This is a turning point or a flat spot.");
    else lines.push(`The curve ${s > 0 ? "rises" : "falls"} about ${fmtNum(Math.abs(s))} for every 1 step to the right, so the tangent makes an angle of arctan(${fmtNum(s)}) = ${tangentAngle(r.curve, r.x).toFixed(1).replace("-", "−")}° with the horizontal.`);
    return lines;
  }
  function message(score, total) {
    const f = score / total;
    if (f >= 0.9) return "Detective-grade! You read derivatives straight off the curve";
    if (f >= 0.6) return "Sharp eyes! Uphill is positive, downhill negative, flat is zero";
    if (f >= 0.3) return "Good start. Imagine a tiny ant walking right: is it climbing?";
    return "Tricky! Zoom in on the point in your mind: the curve looks like a straight line there";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { CURVES, point, signOf, tangentAngle, angleError, marksFor, makeRounds, explain, message, ZERO };
  }
  if (typeof window === "undefined" || !window.SuperScience || !window.SuperScience.gameKit) return;

  /* ---------- On screen ---------- */
  const SS = window.SuperScience;
  const esc = SS.escapeHTML;
  const AMBER = "#FFB300", CYAN = "#4DD9FF", GREEN = "#2EE59D", MUTED = "#A9B4D6";
  const SIGNS = [{ id: "positive", label: "Positive", sym: "+", key: "p" }, { id: "zero", label: "Zero", sym: "0", key: "z" }, { id: "negative", label: "Negative", sym: "−", key: "n" }];

  SS.registerGame({
    id: "maths/slope",
    subject: "Maths",
    icon: "spline",
    title: "Slope Detective",
    description: "Read the slope of a curve: its sign, then match the tangent.",
    status: "live",
    maxScore: 30,

    render(root) {
      const box = document.createElement("div");
      box.className = "ht slope";
      root.appendChild(box);
      let rounds = [], index = 0, marks = [], stopAnim = null, stopWatch = null, onKey = null, onSlide = null;
      const stopAll = () => {
        if (stopAnim) stopAnim(); if (stopWatch) stopWatch(); if (onSlide) onSlide.cancel();
        if (onKey) document.removeEventListener("keydown", onKey);
        stopAnim = stopWatch = onKey = onSlide = null;
      };

      function start() { rounds = makeRounds(Kit.rng(Kit.newSeed())); index = 0; marks = []; showRound(); }

      function showRound() {
        stopAll();
        const r = rounds[index], C = CURVES[r.curve], isSign = r.type === "sign";
        const total = marks.reduce((a, b) => a + b, 0);
        let answered = false;
        box.innerHTML = `
          <div class="game-progress"><span>Round ${index + 1} of ${rounds.length} · ${isSign ? "Slope sign" : "Match the tangent"}</span><span aria-label="${total} points so far">${SS.icon("star", { class: "is-filled" })}${total}</span></div>
          <p class="pr-title">y = ${esc(C.label)} at x = ${esc(r.text)}</p>
          <p class="note ht-tip">${isSign ? "Is the slope at the point positive, negative or zero? (keys P, N, Z)" : "Turn the line until it touches the curve as the tangent: drag on the graph, or use the slider."}</p>
          <div class="graph-wrap ht-stage"><svg class="ht-svg sl-svg" role="img" aria-label="Graph of y = ${esc(C.label)} with a point at x = ${esc(r.text)}"></svg></div>
          <p class="note sl-readout" aria-live="polite"></p>
          <div class="ht-controls"></div>
          <p class="ht-feedback" aria-live="polite"></p>
          <div class="rh-explain" hidden></div>
          <div class="btn-row ht-actions"></div>`;
        const svg = box.querySelector(".sl-svg");
        const readout = box.querySelector(".sl-readout");
        const controls = box.querySelector(".ht-controls");
        const actions = box.querySelector(".ht-actions");
        const feedback = box.querySelector(".ht-feedback");
        let slider = null;
        if (isSign) {
          controls.innerHTML = `<div class="sl-signs" role="group" aria-label="Slope sign">${SIGNS.map((s) => `<button type="button" class="rh-option sl-sign" data-s="${s.id}" aria-keyshortcuts="${s.key}"><span class="rh-icon" aria-hidden="true">${s.sym}</span><span>${s.label}</span></button>`).join("")}</div>`;
        } else {
          slider = Kit.nudgeSlider(controls, { id: "sl-angle", label: "Line angle", min: DATA.angle.min, max: DATA.angle.max, step: DATA.angle.step, value: DATA.angle.start, format: (v) => `${Number(v) > 0 ? "+" : ""}${v}°`, accent: "cyan" });
          actions.innerHTML = `<button type="button" class="btn btn-launch" data-act="check">${SS.icon("check")}Lock in</button>`;
        }

        // Equal scales: widen x or y so the window has the stage's shape
        let scene = null, glide = 0; // glide: 0 → 1 as the point slides into place
        function build() {
          const { W, H, font } = SS.fit(svg, 0.7, 0.48);
          const v = DATA.curves[r.curve].view;
          let [x0, x1] = v.x, [y0, y1] = v.y;
          const aspect = H / W;
          if ((y1 - y0) / (x1 - x0) < aspect) { const c = (y0 + y1) / 2, h = (x1 - x0) * aspect; y0 = c - h / 2; y1 = c + h / 2; }
          else { const c = (x0 + x1) / 2, w = (y1 - y0) / aspect; x0 = c - w / 2; x1 = c + w / 2; }
          const k = W / (x1 - x0), sx = (x) => (x - x0) * k, sy = (y) => H - (y - y0) * k;
          SS.svgEl("rect", { x: 0, y: 0, width: W, height: H, fill: "#050912", rx: 10 }, svg);
          const grid = SS.svgEl("g", { stroke: "rgba(77,217,255,0.10)" }, svg);
          for (let gx = Math.ceil(x0); gx <= x1; gx++) SS.svgEl("line", { x1: sx(gx), y1: 0, x2: sx(gx), y2: H }, grid);
          for (let gy = Math.ceil(y0); gy <= y1; gy++) SS.svgEl("line", { x1: 0, y1: sy(gy), x2: W, y2: sy(gy) }, grid);
          SS.svgEl("line", { x1: 0, y1: sy(0), x2: W, y2: sy(0), stroke: CYAN, opacity: 0.6, "stroke-width": 1.5 }, svg);
          SS.svgEl("line", { x1: sx(0), y1: 0, x2: sx(0), y2: H, stroke: CYAN, opacity: 0.6, "stroke-width": 1.5 }, svg);
          const pts = [];
          const lo = r.curve === "ln" ? Math.max(x0, 0.02) : x0;
          for (let i = 0; i <= 300; i++) { const x = lo + ((x1 - lo) * i) / 300, y = C.f(x); if (y > y0 - 2 && y < y1 + 2) pts.push([sx(x), sy(y)]); }
          SS.svgEl("path", { d: SS.pathD(pts), fill: "none", stroke: AMBER, "stroke-width": 2.5 }, svg);
          const lab = SS.svgEl("text", { x: 8, y: font + 6, fill: AMBER, "font-size": font + 1, "font-weight": 700, "font-family": "system-ui, sans-serif" }, svg);
          lab.textContent = `y = ${C.label}`;
          const truth = SS.svgEl("line", { stroke: GREEN, "stroke-width": 2.5, opacity: 0, "stroke-dasharray": "6 4" }, svg);
          const user = SS.svgEl("line", { stroke: CYAN, "stroke-width": 3, "stroke-linecap": "round", opacity: isSign ? 0 : 0.95 }, svg);
          const dot = SS.svgEl("circle", { r: 7, fill: AMBER, stroke: "#fff", "stroke-width": 2, style: "filter: drop-shadow(0 0 6px rgba(255,179,0,0.8))" }, svg);
          scene = { sx, sy, k, W, H, x0, x1, truth, user, dot, startX: lo + (x1 - lo) * 0.04 };
          place();
        }
        const ease = (t) => 1 - Math.pow(1 - t, 3);
        function place() {
          if (!scene) return;
          const x = SS.lerp(scene.startX, r.x, ease(glide)), y = C.f(x);
          scene.dot.setAttribute("cx", scene.sx(x).toFixed(1)); scene.dot.setAttribute("cy", scene.sy(y).toFixed(1));
          scene.dot.setAttribute("opacity", SS.reducedMotion() ? glide.toFixed(2) : 1);
          if (slider) setLine(scene.user, x, y, Number(slider.input.value));
        }
        // A line through (x, y) at `deg` degrees, long enough to cross the picture
        function setLine(el, x, y, deg) {
          const L = (scene.W / scene.k) * 1.2, a = (deg * Math.PI) / 180, dx = Math.cos(a) * L, dy = Math.sin(a) * L;
          el.setAttribute("x1", scene.sx(x - dx).toFixed(1)); el.setAttribute("y1", scene.sy(y - dy).toFixed(1));
          el.setAttribute("x2", scene.sx(x + dx).toFixed(1)); el.setAttribute("y2", scene.sy(y + dy).toFixed(1));
        }
        function showReadout() {
          if (!slider) { readout.textContent = ""; return; }
          const deg = Number(slider.input.value);
          readout.innerHTML = `Your line: angle ${deg > 0 ? "+" : ""}${deg}°, slope tan(${deg}°) = <b>${fmtNum(Math.tan((deg * Math.PI) / 180))}</b>`;
        }

        // The point slides along the curve into place (an ease-out; with reduced motion it fades in instead)
        const dur = SS.reducedMotion() ? 0.25 : 0.8;
        stopAnim = SS.loop((dt) => {
          glide = Math.min(1, glide + dt / dur);
          place();
          if (glide >= 1) { stopAnim = null; return false; }
        });

        function finishRound(points, text) {
          answered = true;
          marks.push(points);
          if (onKey) { document.removeEventListener("keydown", onKey); onKey = null; }
          glide = 1; place();
          setLine(scene.truth, r.x, C.f(r.x), tangentAngle(r.curve, r.x));
          let t = 0;
          const d2 = SS.reducedMotion() ? 0.15 : 0.35;
          if (stopAnim) stopAnim();
          stopAnim = SS.loop((dt) => { t = Math.min(1, t + dt / d2); scene.truth.setAttribute("opacity", ease(t).toFixed(2)); if (t >= 1) { stopAnim = null; return false; } });
          feedback.innerHTML = SS.icon(points === 3 ? "check" : "triangle-alert") + text;
          feedback.className = "ht-feedback pop " + (points === 3 ? "right" : "wrong");
          if (window.SFX) (points === 3 ? SFX.playCorrect() : SFX.playWrong());
          const ex = box.querySelector(".rh-explain"), lines = explain(r);
          ex.innerHTML = `<p class="rh-maths">${esc(lines[0])}</p>${lines.slice(1).map((l) => `<p class="rh-step">${esc(l)}</p>`).join("")}`;
          ex.hidden = false; ex.classList.add("fade-in");
          const last = index === rounds.length - 1;
          actions.innerHTML = `<button type="button" class="btn" data-act="next">${last ? "See results" : "Next round →"}</button>`;
          const next = actions.querySelector('[data-act="next"]');
          next.addEventListener("click", () => { index++; if (last) finish(); else showRound(); });
          next.focus({ preventScroll: true });
        }

        if (isSign) {
          const pick = (id) => {
            if (answered) return;
            const ok = id === r.answer;
            box.querySelectorAll(".sl-sign").forEach((b) => { b.disabled = true; b.classList.add(b.dataset.s === r.answer ? "is-correct" : b.dataset.s === id ? "is-wrong" : "is-faded"); });
            finishRound(ok ? 3 : 0, ok ? "Correct!" : `Not quite: it's ${r.answer}.`);
          };
          box.querySelectorAll(".sl-sign").forEach((b) => b.addEventListener("click", () => pick(b.dataset.s)));
          onKey = (e) => { if (e.altKey || e.ctrlKey || e.metaKey) return; const s = SIGNS.find((x) => x.key === e.key.toLowerCase()); if (s) { e.preventDefault(); pick(s.id); } };
          document.addEventListener("keydown", onKey);
        } else {
          onSlide = SS.perFrame(() => { place(); showReadout(); });
          slider.input.addEventListener("input", () => { if (!answered) onSlide(); });
          // Drag on the graph: the line points from the dot towards your finger
          svg.style.touchAction = "none";
          const aim = (e) => {
            if (answered || !scene) return;
            const rect = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
            const px = ((e.clientX - rect.left) / rect.width) * vb.width, py = ((e.clientY - rect.top) / rect.height) * vb.height;
            let dx = px - scene.sx(r.x), dy = scene.sy(C.f(r.x)) - py;
            if (Math.hypot(dx, dy) < 6) return;
            if (dx < 0) { dx = -dx; dy = -dy; }
            const deg = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
            slider.set(Math.max(DATA.angle.min, Math.min(DATA.angle.max, deg)));
          };
          svg.addEventListener("pointerdown", (e) => { svg.setPointerCapture(e.pointerId); aim(e); });
          svg.addEventListener("pointermove", (e) => { if (e.buttons) aim(e); });
          actions.querySelector('[data-act="check"]').addEventListener("click", () => {
            if (answered) return;
            slider.input.disabled = true; slider.buttons.forEach((b) => (b.disabled = true));
            const err = angleError(Number(slider.input.value), r.answer), pts = marksFor(err, DATA.close);
            finishRound(pts, `${pts === 3 ? "Spot on!" : pts === 1 ? "Close!" : "Not quite."} Off by ${err.toFixed(1)}° (real tangent ${r.answer.toFixed(1).replace("-", "−")}°).`);
          });
          showReadout();
        }

        build();
        stopWatch = SS.watchWidth(svg.parentElement, build);
        (isSign ? box.querySelector(".sl-sign") : slider.input).focus({ preventScroll: true });
      }

      function finish() {
        stopAll();
        const score = marks.reduce((a, b) => a + b, 0), max = rounds.length * 3;
        const signs = marks.slice(0, DATA.rounds.sign).filter((m) => m === 3).length;
        const tans = marks.slice(DATA.rounds.sign);
        const cfg = window.SuperScienceXPConfig.minigames["maths/slope"];
        Kit.results(box, {
          game: "maths/slope", title: "Slope Detective", score, total: max, unit: "points",
          message: message(score, max),
          details: [`Signs right: ${signs} of ${DATA.rounds.sign} · tangents within ${DATA.close.full}°: ${tans.filter((m) => m === 3).length}, within ${DATA.close.partial}°: ${tans.filter((m) => m === 1).length}`],
          xp: marks.reduce((a, m) => a + (m === 3 ? cfg.perCorrect : m === 1 ? cfg.perClose : 0), 0),
          onAgain: start,
        });
      }

      start();
      return stopAll;
    },
  });
})();
