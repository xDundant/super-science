/* Minigame (Physics signature): Right-Hand Rule Rush (#games/physics/righthand)
 * A wire (or a moving charge) and a magnetic field. Which way is the force? 6 seconds each.
 * 10 questions: 3 easy, 3 medium, 4 hard. Answers come from a real cross product:
 *   wire:   F = I L × B      charge: F = q v × B   (negative q flips it; parallel gives zero)
 * Axes: x right, y up, z out of the page (⊙ out, ⊗ in). Content: games/data/righthand.js.
 */
(function () {
  /* ---------- Game rules (no screen code, so they can be tested in Node) ---------- */
  const Kit = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameKit) || require("./kit.js");
  const DATA = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameData && window.SuperScience.gameData.righthand) || require("./data/righthand.js");
  const DIRS = DATA.directions;
  const IN_PAGE = ["right", "left", "up", "down"];
  const ALL = ["right", "left", "up", "down", "out", "into"];

  // a × b = (a_y b_z − a_z b_y,  a_z b_x − a_x b_z,  a_x b_y − a_y b_x)
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const scale = (k, a) => a.map((c) => c * k + 0); // "+ 0" turns −0 into 0
  // The name of a unit vector along an axis ("right", "into" …), or "none" for the zero vector
  function nameOf(v) {
    if (v.every((c) => c === 0)) return "none";
    return ALL.find((n) => DIRS[n].v.every((c, i) => c === Math.sign(v[i]))) || null;
  }

  // The force direction for a question { kind: "wire" | "charge", sign: +1 | −1, move, field }
  //   wire:   F = I L × B   (I > 0, conventional current along `move`)
  //   charge: F = q v × B   (q = sign)
  function force(q) {
    const along = cross(DIRS[q.move].v, DIRS[q.field].v);
    return nameOf(scale(q.kind === "wire" ? 1 : q.sign, along));
  }

  const isParallel = (a, b) => cross(DIRS[a].v, DIRS[b].v).every((c) => c === 0);

  // Make the 10 questions (3 easy, 3 medium, 4 hard). `random` is seedable, so tests can repeat it.
  function makeQuestions(random) {
    const pairs = (moves, fields, keep) => {
      const out = [];
      moves.forEach((m) => fields.forEach((f) => { if (keep(m, f)) out.push({ move: m, field: f }); }));
      return out;
    };
    const pick = (list, n) => Kit.shuffle(list, random).slice(0, n);
    const kindOf = (r) => (r() < 0.5 ? { kind: "wire", sign: 1 } : { kind: "charge", sign: r() < 0.5 ? 1 : -1 });
    const perpInPage = pairs(IN_PAGE, IN_PAGE, (m, f) => !isParallel(m, f));
    const qs = [];
    // Easy: in the page, at right angles, a wire or a POSITIVE charge
    pick(perpInPage, 3).forEach((p, i) => qs.push(Object.assign({ tier: 0 }, p, i % 2 ? { kind: "charge", sign: 1 } : { kind: "wire", sign: 1 })));
    // Medium: in the page, charges, at least 2 of 3 negative
    pick(perpInPage, 3).forEach((p, i) => qs.push(Object.assign({ tier: 1, kind: "charge", sign: i === 2 && random() < 0.5 ? 1 : -1 }, p)));
    // Hard: B into/out of the page; motion into/out of the page; one parallel (no force); one more of any
    const fieldOut = pairs(IN_PAGE, ["out", "into"], () => true);
    const moveOut = pairs(["out", "into"], IN_PAGE, () => true);
    const parallel = pairs(ALL, ALL, (m, f) => isParallel(m, f));
    const hard = [pick(fieldOut, 1)[0], pick(moveOut, 1)[0], pick(parallel, 1)[0], pick(fieldOut.concat(parallel), 1)[0]];
    Kit.shuffle(hard, random).forEach((p) => qs.push(Object.assign({ tier: 2 }, p, kindOf(random))));
    return qs.map((q) => Object.assign(q, { answer: force(q) }));
  }

  const SIGNED = { right: "+x", left: "−x", up: "+y", down: "−y", out: "+z", into: "−z", none: "0" };
  const lower = (name) => (name === "none" ? "no force" : DIRS[name].label.toLowerCase());

  // The explanation after each answer: the cross product, then the right-hand-rule steps
  function explain(q) {
    const L = q.kind === "wire" ? "L" : "v";
    const what = q.kind === "wire" ? "the current" : "the velocity";
    const along = nameOf(cross(DIRS[q.move].v, DIRS[q.field].v));
    if (along === "none") {
      return {
        maths: `${L} × B = (${SIGNED[q.move]}) × (${SIGNED[q.field]}) = 0`,
        steps: [`${what[0].toUpperCase() + what.slice(1)} is parallel to B (same line), so the cross product is zero.`, "No force at all!"],
      };
    }
    const pre = q.kind === "wire" ? "F = I L × B" : `F = q v × B, q ${q.sign > 0 ? "> 0" : "< 0"}`;
    const steps = [
      `1. Point your fingers along ${what}: ${lower(q.move)}.`,
      `2. Curl them towards B: ${lower(q.field)}.`,
      `3. Your thumb points ${lower(along)}.`,
    ];
    if (q.kind === "charge" && q.sign < 0) steps.push(`4. The charge is negative, so flip it: the force is ${lower(q.answer)}.`);
    return {
      maths: `${pre}: ${L} × B = (${SIGNED[q.move]}) × (${SIGNED[q.field]}) = ${SIGNED[along]}${q.kind === "charge" && q.sign < 0 ? `, × (−1) = ${SIGNED[q.answer]}` : ""} → ${lower(q.answer)}`,
      steps,
    };
  }

  const xpFor = (correct, total, cfg) => correct * cfg.perCorrect + (correct === total && total > 0 ? cfg.perfectBonus : 0);
  function message(correct, total) {
    if (correct === total) return "Flawless! Your right hand is a compass";
    if (correct >= total * 0.7) return "Great work! Fingers, curl, thumb: you've got it";
    if (correct >= total * 0.4) return "Getting there! Say the steps out loud as you do them";
    return "Tricky! Try it slowly with your actual hand first, then speed up";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { cross, nameOf, force, isParallel, makeQuestions, explain, xpFor, message };
  }
  if (typeof window === "undefined" || !window.SuperScience || !window.SuperScience.gameKit) return;

  /* ---------- On screen ---------- */
  const SS = window.SuperScience;
  const esc = SS.escapeHTML;
  const CYAN = "#4DD9FF", AMBER = "#FFB300", GREEN = "#2EE59D", VIOLET = "#B388FF";
  const opt = (name) => (name === "none" ? DATA.noForce : DIRS[name]);

  SS.registerGame({
    id: "physics/righthand",
    subject: "Physics",
    icon: "magnet",
    title: "Right-Hand Rule Rush",
    description: "Which way is the magnetic force? 10 questions, 6 seconds each.",
    status: "live",
    maxScore: 10,

    render(root) {
      const box = document.createElement("div");
      box.className = "rh";
      root.appendChild(box);
      let qs = [], index = 0, results = [], stopTimer = null, stopAnim = null, onKey = null;
      const stopAll = () => {
        if (stopTimer) stopTimer();
        if (stopAnim) stopAnim();
        if (onKey) document.removeEventListener("keydown", onKey);
        stopTimer = stopAnim = onKey = null;
      };

      function start() {
        qs = makeQuestions(Kit.rng(Kit.newSeed()));
        index = 0;
        results = [];
        showQuestion();
      }

      // Small helpers for the picture
      function dotOrCross(parent, x, y, r, out, color) {
        const g = SS.svgEl("g", {}, parent);
        SS.svgEl("circle", { cx: x, cy: y, r, fill: "none", stroke: color, "stroke-width": 2 }, g);
        if (out) SS.svgEl("circle", { cx: x, cy: y, r: r * 0.28, fill: color }, g);
        else {
          const d = r * 0.62;
          SS.svgEl("path", { d: `M${x - d},${y - d}L${x + d},${y + d}M${x + d},${y - d}L${x - d},${y + d}`, stroke: color, "stroke-width": 2, "stroke-linecap": "round" }, g);
        }
        return g;
      }

      function drawScene(svg, q) {
        const { W, H, font } = SS.fit(svg, 0.66, 0.46);
        const cx = W / 2, cy = H / 2;
        const field = DIRS[q.field].v, move = DIRS[q.move].v;
        // Magnetic field B: arrows (in the page) or ⊙/⊗ (out of/into the page)
        const fg = SS.svgEl("g", { opacity: 0.45 }, svg);
        const gap = W < 500 ? 62 : 78;
        for (let x = gap / 2; x < W; x += gap) for (let y = gap / 2; y < H; y += gap) {
          if (Math.hypot(x - cx, y - cy) < 46) continue;
          if (x < 110 && y > H - 100) continue; // leave room for the axes key
          if (field[2] !== 0) dotOrCross(fg, x, y, 9, field[2] > 0, CYAN);
          else SS.arrow(fg, x - field[0] * 18, y + field[1] * 18, x + field[0] * 18, y - field[1] * 18, CYAN, 2);
        }
        // The wire or the charge, with its direction
        const main = SS.svgEl("g", {}, svg);
        const label = (text, x, y, color, anchor = "middle") => {
          const t = SS.svgEl("text", { x, y, fill: color, "font-size": font + 3, "font-weight": 800, "text-anchor": anchor, "font-family": "system-ui, sans-serif", stroke: "#000", "stroke-width": 4, "paint-order": "stroke" }, main);
          t.textContent = text;
        };
        if (q.kind === "wire") {
          if (move[2] !== 0) {
            SS.svgEl("circle", { cx, cy, r: 22, fill: "#2a2010", stroke: AMBER, "stroke-width": 3 }, main);
            dotOrCross(main, cx, cy, 13, move[2] > 0, AMBER);
            label(`I ${move[2] > 0 ? "out of page" : "into page"}`, cx, cy + 44, AMBER);
          } else {
            const len = Math.max(W, H);
            SS.svgEl("line", { x1: cx - move[0] * len, y1: cy + move[1] * len, x2: cx + move[0] * len, y2: cy - move[1] * len, stroke: AMBER, "stroke-width": 8, "stroke-linecap": "round", opacity: 0.85 }, main);
            SS.arrow(main, cx - move[0] * 10, cy + move[1] * 10, cx + move[0] * 60, cy - move[1] * 60, "#FFFFFF", 4);
            label("I", cx + move[0] * 60 + (move[0] === 0 ? 18 : 0), cy - move[1] * 60 + (move[1] === 0 ? -16 : 6), "#FFFFFF");
          }
        } else {
          const color = q.sign > 0 ? AMBER : VIOLET;
          SS.svgEl("circle", { cx, cy, r: 20, fill: color, stroke: "#000", "stroke-width": 2 }, main);
          SS.svgEl("text", { x: cx, y: cy + 8, "text-anchor": "middle", fill: "#000", "font-size": 24, "font-weight": 900, "font-family": "system-ui, sans-serif" }, main).textContent = q.sign > 0 ? "+" : "−";
          if (move[2] !== 0) {
            dotOrCross(main, cx + 46, cy - 30, 11, move[2] > 0, "#FFFFFF");
            label(`v ${move[2] > 0 ? "out of page" : "into page"}`, cx, cy + 46, "#FFFFFF");
          } else {
            SS.arrow(main, cx + move[0] * 24, cy - move[1] * 24, cx + move[0] * 78, cy - move[1] * 78, "#FFFFFF", 4);
            label("v", cx + move[0] * 78 + (move[0] === 0 ? 16 : 0), cy - move[1] * 78 + (move[1] === 0 ? -14 : 6), "#FFFFFF");
          }
        }
        // Axes key in the corner: x right, y up, z out of the page
        const key = SS.svgEl("g", { transform: `translate(14,${H - 14})` }, svg);
        SS.svgEl("rect", { x: -6, y: -70, width: 84, height: 76, rx: 8, fill: "rgba(0,0,0,0.75)", stroke: "rgba(77,217,255,0.3)" }, key);
        SS.arrow(key, 6, 0, 42, 0, "#A9B4D6", 2);
        SS.arrow(key, 6, 0, 6, -36, "#A9B4D6", 2);
        dotOrCross(key, 6, 0, 5, true, "#A9B4D6");
        const kt = SS.svgEl("g", { fill: "#A9B4D6", "font-size": font, "font-family": "system-ui, sans-serif" }, key);
        SS.svgEl("text", { x: 46, y: 4 }, kt).textContent = "x";
        SS.svgEl("text", { x: 12, y: -40 }, kt).textContent = "y";
        SS.svgEl("text", { x: 22, y: -14 }, kt).textContent = "z ⊙";
        // B label
        SS.svgEl("text", { x: W - 12, y: font + 8, "text-anchor": "end", fill: CYAN, "font-size": font + 2, "font-weight": 800, "font-family": "system-ui, sans-serif" }, svg).textContent = `B: ${DIRS[q.field].label.toLowerCase()}`;
        return { W, H, cx, cy, layer: SS.svgEl("g", {}, svg) };
      }

      // The answer appears: a green force arrow grows out (ease-out), or ⊙/⊗ / "no force" fades in
      function showForce(scene, q) {
        const f = q.answer === "none" ? null : DIRS[q.answer].v;
        const g = scene.layer;
        const dur = SS.reducedMotion() ? 0.15 : 0.35;
        let arrow = null, t = 0;
        if (f && f[2] === 0) arrow = SS.arrow(g, scene.cx, scene.cy, scene.cx, scene.cy, GREEN, 6);
        else if (f) { const d = dotOrCross(g, scene.cx - 52, scene.cy - 30, 16, f[2] > 0, GREEN); d.setAttribute("stroke-width", 3); }
        const text = SS.svgEl("text", { x: scene.cx, y: scene.cy - (f && f[1] > 0 ? -60 : 56) + (f && f[1] < 0 ? 120 : 0), "text-anchor": "middle", fill: GREEN, "font-size": 16, "font-weight": 900, "font-family": "system-ui, sans-serif", stroke: "#000", "stroke-width": 4, "paint-order": "stroke" }, g);
        text.textContent = q.answer === "none" ? "F = 0" : `F ${lower(q.answer)}`;
        g.setAttribute("opacity", "0");
        stopAnim = SS.loop((dt) => {
          t = Math.min(1, t + dt / dur);
          const e = 1 - Math.pow(1 - t, 3);
          g.setAttribute("opacity", e.toFixed(2));
          if (arrow) SS.setArrow(arrow, scene.cx + f[0] * 22, scene.cy - f[1] * 22, scene.cx + f[0] * (22 + 80 * e), scene.cy - f[1] * (22 + 80 * e));
          if (t >= 1) { stopAnim = null; return false; }
        });
      }

      function showQuestion() {
        stopAll();
        const q = qs[index];
        const tier = DATA.tiers[q.tier];
        const correctSoFar = results.filter(Boolean).length;
        box.innerHTML = `
          <div class="q3-top">
            <span class="q3-tier tier-${tier.id}"><i class="tier-dot tier-dot--${tier.dot}" aria-hidden="true"></i>${tier.name}</span>
            <span class="q3-count">Question ${index + 1} of ${qs.length} · ✓ ${correctSoFar}</span>
          </div>
          <div class="q3-timer" role="timer" aria-label="${DATA.seconds} second timer"><span class="q3-timer-fill"></span></div>
          <p class="game-prompt rh-prompt">${q.kind === "wire" ? "A wire carries a current I" : `A ${q.sign > 0 ? "positive" : "negative"} charge moves with velocity v`} in a magnetic field B (${esc(lower(q.field))}). <b>Which way is the force?</b></p>
          <div class="graph-wrap rh-stage"><svg class="rh-svg" role="img" aria-label="${q.kind === "wire" ? "Current" : "Velocity"} ${esc(lower(q.move))}, magnetic field ${esc(lower(q.field))}${q.kind === "charge" ? `, ${q.sign > 0 ? "positive" : "negative"} charge` : ""}"></svg></div>
          <div class="rh-options" role="group" aria-label="Force direction">
            ${DATA.answers.map((name) => `
              <button type="button" class="rh-option rh-${name}" data-a="${name}" aria-keyshortcuts="${opt(name).key}">
                <span class="rh-icon" aria-hidden="true">${opt(name).icon}</span><span>${esc(opt(name).label)}</span>
              </button>`).join("")}
          </div>
          <p class="q3-feedback" aria-live="assertive"></p>
          <div class="rh-explain" hidden></div>
          <div class="btn-row"></div>`;
        const scene = drawScene(box.querySelector(".rh-svg"), q);
        const fill = box.querySelector(".q3-timer-fill");
        const startedAt = performance.now();
        const limit = DATA.seconds * 1000;
        let done = false;

        function answer(chosen) {
          if (done) return;
          done = true;
          stopAll();
          const correct = chosen === q.answer;
          results.push(correct);
          box.querySelectorAll(".rh-option").forEach((b) => {
            b.disabled = true;
            if (b.dataset.a === q.answer) b.classList.add("is-correct");
            else if (b.dataset.a === chosen) b.classList.add("is-wrong");
            else b.classList.add("is-faded");
          });
          const fb = box.querySelector(".q3-feedback");
          fb.innerHTML = correct ? "✓ Correct!" : chosen === null ? `${SS.icon("alarm-clock")}Time's up! It's ${esc(lower(q.answer))}.` : `✗ Not quite. It's ${esc(lower(q.answer))}.`;
          fb.className = "q3-feedback pop " + (correct ? "right" : "wrong");
          if (window.SFX) (correct ? SFX.playCorrect() : SFX.playWrong());
          const ex = explain(q);
          const exBox = box.querySelector(".rh-explain");
          exBox.innerHTML = `<p class="rh-maths">${esc(ex.maths)}</p>${ex.steps.map((s) => `<p class="rh-step">${esc(s)}</p>`).join("")}`;
          exBox.hidden = false;
          exBox.classList.add("fade-in");
          showForce(scene, q);
          const last = index === qs.length - 1;
          box.querySelector(".btn-row").innerHTML = `<button type="button" class="btn" data-act="next">${last ? "See results" : "Next →"}</button>`;
          const next = box.querySelector('[data-act="next"]');
          next.addEventListener("click", () => { index++; if (last) finish(); else showQuestion(); });
          next.focus({ preventScroll: true });
        }

        box.querySelectorAll(".rh-option").forEach((b) => b.addEventListener("click", () => answer(b.dataset.a)));
        // Keyboard: arrow keys, O = out, I = into, N = no force
        onKey = (e) => {
          if (e.altKey || e.ctrlKey || e.metaKey) return;
          const name = DATA.answers.find((n) => opt(n).key.toLowerCase() === e.key.toLowerCase());
          if (name) { e.preventDefault(); answer(name); }
        };
        document.addEventListener("keydown", onKey);
        // The bar shrinks smoothly from the real clock (requestAnimationFrame via SS.loop)
        stopTimer = SS.loop(() => {
          const left = Math.max(0, limit - (performance.now() - startedAt));
          fill.style.transform = `scaleX(${(left / limit).toFixed(4)})`;
          fill.classList.toggle("hurry", left < 2000);
          if (left <= 0) { stopTimer = null; answer(null); return false; }
        });
        box.querySelector(".rh-option").focus({ preventScroll: true });
      }

      function finish() {
        stopAll();
        const correct = results.filter(Boolean).length;
        const byTier = DATA.tiers.map((t, i) => `${t.name} ${qs.filter((q, k) => q.tier === i && results[k]).length}/${t.count}`).join(" · ");
        Kit.results(box, {
          game: "physics/righthand", title: "Right-Hand Rule Rush", score: correct, total: qs.length, unit: "correct",
          message: message(correct, qs.length),
          details: [byTier],
          xp: xpFor(correct, qs.length, window.SuperScienceXPConfig.minigames["physics/righthand"]),
          onAgain: start,
        });
      }

      start();
      return stopAll;
    },
  });
})();
