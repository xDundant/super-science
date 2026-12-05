/* Minigame (Maths signature): Unit Circle Sprint (#games/maths/unitcircle)
 * A point sits at a special angle on the unit circle. What is sin, cos or tan there (or which angle is it)?
 * 10 questions, 6 seconds each: first quadrant, all four quadrants, then radians.
 * CONVENTIONS: angles anticlockwise from the positive x-axis; the point is (cos θ, sin θ); tan θ = sin θ / cos θ.
 * Exact values are numbers of the form (p/q)·√r, built in code from the reference-angle sines in
 * games/data/unitcircle.js and the quadrant signs (sin = y is positive above the x-axis, cos = x is positive
 * right of the y-axis). tan is divided out exactly (so 1/√3 becomes √3/3).
 */
(function () {
  const Kit = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameKit) || require("./kit.js");
  const DATA = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameData && window.SuperScience.gameData.unitcircle) || require("./data/unitcircle.js");

  /* ---------- Exact numbers (p/q)·√r ---------- */
  const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
  const UNDEF = { undef: true };
  function exact(p, q, r) {
    if (q < 0) { p = -p; q = -q; }
    if (p === 0) return { p: 0, q: 1, r: 1 };
    for (let f = 2; f * f <= r; f++) while (r % (f * f) === 0) { r /= f * f; p *= f; } // √12 = 2√3
    const g = gcd(p, q);
    return { p: p / g, q: q / g, r };
  }
  const neg = (a) => (a.undef ? a : exact(-a.p, a.q, a.r));
  // (a.p/a.q)√a.r ÷ (b.p/b.q)√b.r = (a.p·b.q)/(a.q·b.p·b.r) · √(a.r·b.r)
  const div = (a, b) => (b.p === 0 ? UNDEF : exact(a.p * b.q, a.q * b.p * b.r, a.r * b.r));
  const same = (a, b) => (a.undef || b.undef ? !!a.undef === !!b.undef : a.p === b.p && a.q === b.q && a.r === b.r);
  const value = (a) => (a.undef ? NaN : (a.p / a.q) * Math.sqrt(a.r));
  function text(a) {
    if (a.undef) return "undefined";
    if (a.p === 0) return "0";
    const sign = a.p < 0 ? "−" : "", n = Math.abs(a.p);
    const top = a.r === 1 ? String(n) : `${n === 1 ? "" : n}√${a.r}`;
    return sign + top + (a.q === 1 ? "" : `/${a.q}`);
  }

  /* ---------- sin, cos, tan of a special angle (degrees), exactly ---------- */
  const norm = (d) => ((d % 360) + 360) % 360;
  // Reference angle: the angle back to the x-axis (0 to 90°)
  function reference(d) {
    d = norm(d);
    return d <= 90 ? d : d <= 180 ? 180 - d : d <= 270 ? d - 180 : 360 - d;
  }
  function base(ref) {
    const b = DATA.baseSin[ref];
    if (!b) throw new Error(`${ref}° is not a special angle`);
    return exact(b.p, b.q, b.r);
  }
  function sinExact(d) {
    d = norm(d);
    const s = base(reference(d));
    return d > 180 ? neg(s) : s;                 // below the x-axis, y < 0
  }
  function cosExact(d) {
    d = norm(d);
    const c = base(90 - reference(d));           // cos θ = sin(90° − θ) for the reference angle
    return d > 90 && d < 270 ? neg(c) : c;       // left of the y-axis, x < 0
  }
  const tanExact = (d) => div(sinExact(d), cosExact(d));
  const FN = { sin: sinExact, cos: cosExact, tan: tanExact };
  function quadrant(d) {
    d = norm(d);
    if (d % 90 === 0) return 0; // on an axis
    return Math.floor(d / 90) + 1;
  }

  // Angle labels: "150°" or "5π/6"
  function angleText(d, radians) {
    if (!radians) return `${d}°`;
    const g = gcd(d, 180), n = d / g, m = 180 / g;
    if (n === 0) return "0";
    return `${n === 1 ? "" : n}π${m === 1 ? "" : "/" + m}`;
  }
  const pointText = (d) => `(${text(cosExact(d))}, ${text(sinExact(d))})`;

  /* ---------- Questions ---------- */
  // Every special value that can appear (for distractors), computed from every special angle
  const ALL_ANGLES = Array.from({ length: 24 }, (_, i) => i * 15).filter((d) => DATA.baseSin[reference(d)]);
  const POOL = (() => {
    const out = [];
    ALL_ANGLES.forEach((d) => ["sin", "cos", "tan"].forEach((f) => { const v = FN[f](d); if (!out.some((o) => same(o, v))) out.push(v); }));
    return out;
  })();

  // Options for "what is f(θ)?": the answer plus 3 different values. Plausible ones first (the opposite sign,
  // the other function, the same function at a nearby reference angle), then the rest of the pool.
  function valueOptions(fn, d, random, positiveOnly) {
    const answer = FN[fn](d);
    const other = fn === "sin" ? cosExact(d) : fn === "cos" ? sinExact(d) : div(cosExact(d), sinExact(d));
    const ref = reference(d), sign = (v) => (v.undef || v.p >= 0 ? 1 : -1);
    const nearby = [0, 30, 45, 60, 90].filter((r) => r !== ref).map((r) => { const v = FN[fn](r); return sign(answer) < 0 ? neg(v) : v; });
    const smart = [neg(answer), other].concat(Kit.shuffle(nearby, random));
    const rest = Kit.shuffle(POOL, random);
    const picks = [];
    for (const v of smart.concat(rest)) {
      if (picks.length === 3) break;
      if (same(v, answer) || picks.some((p) => same(p, v))) continue;
      if (!v.undef && !answer.undef && Math.abs(value(v) - value(answer)) < 1e-9) continue;
      if (positiveOnly && !v.undef && v.p < 0) continue;
      picks.push(v);
    }
    return Kit.shuffle([answer].concat(picks), random).map((v) => ({ label: text(v), correct: same(v, answer), v }));
  }
  // Options for "which angle is this point?": angles with a different point (mirror images first)
  function angleOptions(d, tier, random) {
    const mirrors = [180 - d, 180 + d, 360 - d, 90 - d, d + 90].map(norm);
    const allowed = tier.id === "q1" ? tier.angles : ALL_ANGLES;
    const picks = [];
    for (const a of Kit.shuffle(mirrors, random).concat(Kit.shuffle(allowed, random))) {
      if (picks.length === 3) break;
      if (!allowed.includes(a) || norm(a) === norm(d) || picks.includes(a)) continue;
      picks.push(a);
    }
    return Kit.shuffle([d].concat(picks), random).map((a) => ({ label: angleText(a, tier.radians), correct: a === d, angle: a }));
  }

  // 10 questions: tiers in order, each with its own angles; kinds rotate so all four appear
  function makeQuestions(random) {
    const qs = [];
    let k = Math.floor(random() * DATA.kinds.length);
    DATA.tiers.forEach((tier, ti) => {
      Kit.shuffle(tier.angles, random).slice(0, tier.count).forEach((d) => {
        const kind = DATA.kinds[k++ % DATA.kinds.length];
        const options = kind === "angle" ? angleOptions(d, tier, random) : valueOptions(kind, d, random, tier.id === "q1");
        qs.push({ tier: ti, angle: d, kind, radians: tier.radians, options });
      });
    });
    return qs;
  }

  const QUAD = ["on an axis", "quadrant I", "quadrant II", "quadrant III", "quadrant IV"];
  // The explanation after each answer
  function explain(q) {
    const d = q.angle, A = angleText(d, q.radians), ref = reference(d), quad = quadrant(d);
    const where = quad ? `Reference angle ${ref}° in ${QUAD[quad]}` : `${d}° is ${QUAD[0]}`;
    const s = text(sinExact(d)), c = text(cosExact(d));
    if (q.kind === "angle") return [`The point is (cos θ, sin θ) = ${pointText(d)}.`, `${where}, so θ = ${A}${q.radians ? ` (${d}°)` : ""}.`];
    if (q.kind === "tan") {
      const t = tanExact(d);
      return [`tan θ = sin θ / cos θ = (${s}) / (${c})`, t.undef ? `cos ${A} = 0, so tan ${A} is undefined (you can't divide by 0).` : `= ${text(t)}. ${where}.`];
    }
    const what = q.kind === "sin" ? "sin is the y-coordinate" : "cos is the x-coordinate";
    const val = q.kind === "sin" ? s : c;
    return [`The point is (${c}, ${s}) and ${what}.`, `${where}${quad > 1 ? `: same size as ${q.kind} ${ref}°, sign from the quadrant` : ""}. So ${q.kind} ${A} = ${val}.`];
  }
  const questionText = (q) => (q.kind === "angle" ? `Which angle θ (0 to ${q.radians ? "2π" : "360°"}) is the point ${pointText(q.angle)}?` : `What is ${q.kind} ${angleText(q.angle, q.radians)}?`);

  const xpFor = (correct, total, cfg) => correct * cfg.perCorrect + (correct === total && total > 0 ? cfg.perfectBonus : 0);
  function message(correct, total) {
    if (correct === total) return "Perfect! The unit circle lives in your head now";
    if (correct >= total * 0.7) return "Great work! Reference angle, then the quadrant's sign";
    if (correct >= total * 0.4) return "Getting there! Remember: x = cos, y = sin";
    return "Tricky! Learn the first quadrant first: 0, 1/2, √2/2, √3/2, 1";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { exact, div, same, value, text, reference, sinExact, cosExact, tanExact, quadrant, angleText, pointText, POOL, ALL_ANGLES, valueOptions, angleOptions, makeQuestions, explain, questionText, xpFor, message };
  }
  if (typeof window === "undefined" || !window.SuperScience || !window.SuperScience.gameKit) return;

  /* ---------- On screen ---------- */
  const SS = window.SuperScience;
  const esc = SS.escapeHTML;
  const CYAN = "#4DD9FF", AMBER = "#FFB300", GREEN = "#2EE59D", MUTED = "#A9B4D6", VIOLET = "#B388FF";
  const RAD = Math.PI / 180;

  SS.registerGame({
    id: "maths/unitcircle",
    subject: "Maths",
    icon: "radius",
    title: "Unit Circle Sprint",
    description: "Exact sin, cos and tan at special angles. 10 questions, 6 seconds each.",
    status: "live",
    maxScore: 10,

    render(root) {
      const box = document.createElement("div");
      box.className = "rh uc";
      root.appendChild(box);
      let qs = [], index = 0, results = [], stopTimer = null, stopAnim = null, onKey = null;
      const stopAll = () => {
        if (stopTimer) stopTimer();
        if (stopAnim) stopAnim();
        if (onKey) document.removeEventListener("keydown", onKey);
        stopTimer = stopAnim = onKey = null;
      };

      function start() { qs = makeQuestions(Kit.rng(Kit.newSeed())); index = 0; results = []; showQuestion(); }

      function drawCircle(svg, q) {
        const { W, H, font } = SS.fit(svg, 0.82, 0.5);
        const cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - 30;
        const px = (x) => cx + x * R, py = (y) => cy - y * R;
        SS.svgEl("line", { x1: 8, y1: cy, x2: W - 8, y2: cy, stroke: MUTED, "stroke-width": 1, opacity: 0.5 }, svg);
        SS.svgEl("line", { x1: cx, y1: 6, x2: cx, y2: H - 6, stroke: MUTED, "stroke-width": 1, opacity: 0.5 }, svg);
        SS.svgEl("circle", { cx, cy, r: R, fill: "none", stroke: CYAN, "stroke-width": 2, opacity: 0.7 }, svg);
        const lab = (t, x, y, anchor, color = MUTED) => { const e = SS.svgEl("text", { x, y, "text-anchor": anchor, fill: color, "font-size": font, "font-family": "system-ui, sans-serif" }, svg); e.textContent = t; return e; };
        lab("1", px(1) + 4, cy + 14, "start"); lab("−1", px(-1) - 4, cy + 14, "end"); lab("1", cx + 6, py(1) - 2, "start"); lab("−1", cx + 6, py(-1) + 12, "start");
        lab("x", W - 10, cy - 6, "end"); lab("y", cx - 8, 16, "end");
        // faint dots at every special angle
        const dots = ALL_ANGLES.map((a) => `M${(px(Math.cos(a * RAD)) + 2.2).toFixed(1)},${py(Math.sin(a * RAD)).toFixed(1)}a2.2,2.2 0 1,0 -4.4,0a2.2,2.2 0 1,0 4.4,0`).join("");
        SS.svgEl("path", { d: dots, fill: MUTED, opacity: 0.45 }, svg);
        const d = q.angle, x = Math.cos(d * RAD), y = Math.sin(d * RAD);
        // angle arc from the x-axis
        const ar = Math.min(34, R * 0.28);
        if (d > 0) {
          const large = d > 180 ? 1 : 0;
          SS.svgEl("path", { d: `M${cx + ar},${cy} A${ar},${ar} 0 ${large},0 ${(cx + ar * x).toFixed(1)},${(cy - ar * y).toFixed(1)}`, fill: "none", stroke: AMBER, "stroke-width": 2 }, svg);
        }
        SS.svgEl("line", { x1: cx, y1: cy, x2: px(x), y2: py(y), stroke: AMBER, "stroke-width": 2.5 }, svg);
        if (q.kind !== "angle") {
          const mid = (d === 0 ? 18 : d / 2) * RAD, lr = ar + 16; // at 0° lift the label off the line
          const t = lab(angleText(d, q.radians), cx + lr * Math.cos(mid), cy - lr * Math.sin(mid) + 4, "middle", AMBER);
          t.setAttribute("font-weight", 800);
        }
        // projections (shown after answering) and the point
        const proj = SS.svgEl("g", { opacity: 0 }, svg);
        SS.svgEl("line", { x1: px(x), y1: py(y), x2: px(x), y2: cy, stroke: VIOLET, "stroke-width": 2, "stroke-dasharray": "4 3" }, proj);
        SS.svgEl("line", { x1: px(x), y1: py(y), x2: cx, y2: py(y), stroke: GREEN, "stroke-width": 2, "stroke-dasharray": "4 3" }, proj);
        SS.svgEl("circle", { cx: px(x), cy: py(y), r: 7, fill: AMBER, stroke: "#fff", "stroke-width": 2, style: "filter: drop-shadow(0 0 6px rgba(255,179,0,0.8))" }, svg);
        const right = x >= -0.01;
        const tp = lab(q.kind === "angle" ? pointText(d) : "", px(x) + (right ? 12 : -12), py(y) + (y >= 0 ? -10 : 20), right ? "start" : "end", "#fff");
        tp.setAttribute("font-weight", 800); tp.setAttribute("stroke", "#000"); tp.setAttribute("stroke-width", 4); tp.setAttribute("paint-order", "stroke");
        return { proj, tp };
      }

      function showQuestion() {
        stopAll();
        const q = qs[index], tier = DATA.tiers[q.tier];
        const correctSoFar = results.filter(Boolean).length;
        box.innerHTML = `
          <div class="q3-top">
            <span class="q3-tier tier-${tier.id}"><i class="tier-dot tier-dot--${tier.dot}" aria-hidden="true"></i>${tier.name}</span>
            <span class="q3-count">Question ${index + 1} of ${qs.length} · ${SS.icon("check")}${correctSoFar}</span>
          </div>
          <div class="q3-timer" role="timer" aria-label="${DATA.seconds} second timer"><span class="q3-timer-fill"></span></div>
          <p class="game-prompt uc-prompt"><b>${esc(questionText(q))}</b></p>
          <div class="graph-wrap rh-stage"><svg class="rh-svg" role="img" aria-label="Unit circle with a point at ${q.kind === "angle" ? "the coordinates " + esc(pointText(q.angle)) : esc(angleText(q.angle, q.radians))}"></svg></div>
          <div class="uc-options" role="group" aria-label="Answers">
            ${q.options.map((o, i) => `<button type="button" class="rh-option uc-option" data-i="${i}" aria-keyshortcuts="${i + 1}"><span class="uc-key" aria-hidden="true">${i + 1}</span><span class="uc-val">${esc(o.label)}</span></button>`).join("")}
          </div>
          <p class="q3-feedback" aria-live="assertive"></p>
          <div class="rh-explain" hidden></div>
          <div class="btn-row"></div>`;
        const scene = drawCircle(box.querySelector(".rh-svg"), q);
        const fill = box.querySelector(".q3-timer-fill");
        const startedAt = performance.now(), limit = DATA.seconds * 1000;
        let done = false;

        function answer(i) {
          if (done) return;
          done = true;
          stopAll();
          const correct = i !== null && q.options[i].correct;
          const right = q.options.find((o) => o.correct).label;
          results.push(correct);
          box.querySelectorAll(".uc-option").forEach((b) => {
            b.disabled = true;
            const o = q.options[+b.dataset.i];
            b.classList.add(o.correct ? "is-correct" : +b.dataset.i === i ? "is-wrong" : "is-faded");
          });
          const fb = box.querySelector(".q3-feedback");
          fb.innerHTML = correct ? `${SS.icon("check")}Correct!` : i === null ? `${SS.icon("alarm-clock")}Time's up! It's ${esc(right)}.` : `${SS.icon("x")}Not quite. It's ${esc(right)}.`;
          fb.className = "q3-feedback pop " + (correct ? "right" : "wrong");
          if (window.SFX) (correct ? SFX.playCorrect() : SFX.playWrong());
          const ex = box.querySelector(".rh-explain");
          const lines = explain(q);
          ex.innerHTML = `<p class="rh-maths">${esc(lines[0])}</p>${lines.slice(1).map((l) => `<p class="rh-step">${esc(l)}</p>`).join("")}`;
          ex.hidden = false;
          ex.classList.add("fade-in");
          // fade in the x (cos) and y (sin) projections and the coordinates
          scene.tp.textContent = pointText(q.angle);
          let t = 0;
          const dur = SS.reducedMotion() ? 0.15 : 0.35;
          stopAnim = SS.loop((dt) => {
            t = Math.min(1, t + dt / dur);
            scene.proj.setAttribute("opacity", (1 - Math.pow(1 - t, 3)).toFixed(2));
            if (t >= 1) { stopAnim = null; return false; }
          });
          const last = index === qs.length - 1;
          box.querySelector(".btn-row").innerHTML = `<button type="button" class="btn" data-act="next">${last ? "See results" : "Next →"}</button>`;
          const next = box.querySelector('[data-act="next"]');
          next.addEventListener("click", () => { index++; if (last) finish(); else showQuestion(); });
          next.focus({ preventScroll: true });
        }

        box.querySelectorAll(".uc-option").forEach((b) => b.addEventListener("click", () => answer(+b.dataset.i)));
        onKey = (e) => {
          if (e.altKey || e.ctrlKey || e.metaKey) return;
          const n = Number(e.key);
          if (n >= 1 && n <= q.options.length) { e.preventDefault(); answer(n - 1); }
        };
        document.addEventListener("keydown", onKey);
        stopTimer = SS.loop(() => {
          const left = Math.max(0, limit - (performance.now() - startedAt));
          fill.style.transform = `scaleX(${(left / limit).toFixed(4)})`;
          fill.classList.toggle("hurry", left < 2000);
          if (left <= 0) { stopTimer = null; answer(null); return false; }
        });
        box.querySelector(".uc-option").focus({ preventScroll: true });
      }

      function finish() {
        stopAll();
        const correct = results.filter(Boolean).length;
        const byTier = DATA.tiers.map((t, i) => `${t.name} ${qs.filter((q, k) => q.tier === i && results[k]).length}/${t.count}`).join(" · ");
        Kit.results(box, {
          game: "maths/unitcircle", title: "Unit Circle Sprint", score: correct, total: qs.length, unit: "correct",
          message: message(correct, qs.length),
          details: [byTier],
          xp: xpFor(correct, qs.length, window.SuperScienceXPConfig.minigames["maths/unitcircle"]),
          onAgain: start,
        });
      }

      start();
      return stopAll;
    },
  });
})();
