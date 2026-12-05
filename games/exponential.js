/* Minigame (Maths signature): Exponential Escape (#games/maths/exponential)
 * 8 rounds of two types:
 *   "Which is bigger after T?"  A grows exponentially (start × growth^(t / every)), B grows linearly
 *                               (start + perStep × t). Tap the bigger one.
 *   Estimate                    a log-scale slider: doublings to a billion, the lily pond, paper folds to the
 *                               Moon, rice on a chessboard, doubling time ... Correct within 10 %.
 * After each answer both curves are drawn left to right, so the exponential visibly takes off.
 * CONVENTIONS and SIMPLIFICATIONS are listed in games/data/exponential.js. Every answer is computed here from
 * the formulas: 2^n, compound growth (1 + r)^t, doubling time = ln 2 / ln(1 + r), log₂.
 */
(function () {
  const Kit = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameKit) || require("./kit.js");
  const DATA = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameData && window.SuperScience.gameData.exponential) || require("./data/exponential.js");

  /* ---------- "Which is bigger?" ---------- */
  const expValue = (a, t) => a.start * Math.pow(a.growth, t / a.every);
  const linValue = (b, t) => b.start + b.perStep * t;
  const winner = (sc, T) => (expValue(sc.a, T) > linValue(sc.b, T) ? "a" : "b");
  const gap = (sc, T) => { const x = expValue(sc.a, T), y = linValue(sc.b, T); return Math.max(x, y) / Math.max(1e-12, Math.min(x, y)); };
  const fairTimes = (sc) => sc.times.filter((T) => gap(sc, T) >= DATA.fairGap);
  // When A finally overtakes B for good (the last time A − B changes sign from − to +), found by bisection
  function crossover(sc) {
    const diff = (t) => expValue(sc.a, t) - linValue(sc.b, t);
    const end = Math.max(...sc.times) * 4, steps = 4000;
    let lo = null;
    for (let i = 0; i < steps; i++) {
      const t0 = (end * i) / steps, t1 = (end * (i + 1)) / steps;
      if (diff(t0) <= 0 && diff(t1) > 0) lo = t0;
    }
    if (lo === null) return 0; // A is ahead from the start
    let a = lo, b = lo + end / steps;
    for (let k = 0; k < 60; k++) { const m = (a + b) / 2; if (diff(m) > 0) b = m; else a = m; }
    return (a + b) / 2;
  }

  /* ---------- Estimates: every answer from its formula ---------- */
  const log2 = (x) => Math.log(x) / Math.LN2;
  const ANSWER = {
    doublings: (q) => log2(q.to / q.from),                           // 2^n = to / from
    halfDay: (q) => q.fullDay - 1,                                    // half of full is one doubling back
    firstSquare: (q) => { let n = 1; while (Math.pow(2, n - 1) < q.target) n++; return n; }, // square n holds 2^(n − 1)
    doublingTime: (q) => Math.LN2 / Math.log(1 + q.rate),             // (1 + r)^t = 2
    growthTime: (q) => Math.log(q.factor) / Math.log(1 + q.rate),     // (1 + r)^t = factor
    doublingsTime: (q) => q.every * log2(q.to / q.from),              // each doubling takes `every`
  };
  const answerOf = (q) => ANSWER[q.kind](q);
  // The growth curve behind each estimate, y = y0 · g^t, and the level the question is about
  function curveOf(q) {
    switch (q.kind) {
      case "doublings": return { y0: q.from, g: 2, target: q.to };
      case "halfDay": return { y0: Math.pow(2, -q.fullDay), g: 2, target: 0.5, full: 1 }; // fraction of the pond covered
      case "firstSquare": return { y0: 0.5, g: 2, target: q.target };                     // 0.5 · 2^n = 2^(n − 1)
      case "doublingTime": return { y0: 1, g: 1 + q.rate, target: 2 };
      case "growthTime": return { y0: 1, g: 1 + q.rate, target: q.factor };
      case "doublingsTime": return { y0: q.from, g: Math.pow(2, 1 / q.every), target: q.to };
    }
    throw new Error("unknown kind " + q.kind);
  }
  const isClose = (guess, answer) => Math.abs(guess - answer) <= DATA.tolerance * Math.abs(answer) + 1e-9;

  // Log-scale slider: position 0 … STEPS maps to lo … hi, equal ratios per step
  const STEPS = 200;
  const fromPos = (pos, [lo, hi]) => lo * Math.pow(hi / lo, pos / STEPS);
  const toPos = (v, [lo, hi]) => Math.round((STEPS * Math.log(v / lo)) / Math.log(hi / lo));
  const guessOf = (q, pos) => { const v = fromPos(pos, q.slider); return q.integer ? Math.round(v) : Number(v.toPrecision(3)); };

  /* ---------- Rounds ---------- */
  function makeRounds(random) {
    for (;;) {
      const cs = Kit.shuffle(DATA.compare, random).slice(0, 4).map((sc) => { const ts = fairTimes(sc); return { type: "compare", sc, T: ts[Math.floor(random() * ts.length)] }; });
      if (new Set(cs.map((r) => winner(r.sc, r.T))).size < 2) continue; // make sure the straight line wins sometimes too
      const es = Kit.shuffle(DATA.estimate, random).slice(0, 4).map((q) => ({ type: "estimate", q }));
      let ci = 0, ei = 0;
      return DATA.rounds.map((t) => (t === "compare" ? cs[ci++] : es[ei++]));
    }
  }

  /* ---------- Numbers in words ---------- */
  const sig = (v, n = 3) => String(Number(v.toPrecision(n)));
  function big(v) {
    const a = Math.abs(v);
    if (a >= 1e12) return `${sig(v / 1e12)} trillion`;
    if (a >= 1e9) return `${sig(v / 1e9)} billion`;
    if (a >= 1e6) return `${sig(v / 1e6)} million`;
    if (a >= 1000) return Math.round(v).toLocaleString("en-US");
    if (a >= 100) return String(Math.round(v));
    return sig(v);
  }
  const amount = (v, sc) => (sc.money ? "$" + big(v) : `${big(v)} ${sc.what}`);
  const short = (v) => { const a = Math.abs(v); return a >= 1e9 ? sig(v / 1e9, 2) + "B" : a >= 1e6 ? sig(v / 1e6, 2) + "M" : a >= 1e4 ? sig(v / 1e3, 2) + "k" : sig(v, 3); };
  const unitOne = (u) => u.replace(/s$/, "");

  function explainCompare(r) {
    const { sc, T } = r, A = expValue(sc.a, T), B = linValue(sc.b, T), w = winner(sc, T), cross = crossover(sc);
    const pow = sc.a.every === 1 ? `${T}` : `${T}/${sc.a.every} = ${sig(T / sc.a.every)}`;
    return [
      `${sc.a.name}: ${sc.a.start} × ${sc.a.growth}^${pow} = ${amount(A, sc)}.`,
      `${sc.b.name}: ${big(sc.b.start)} + ${big(sc.b.perStep)} × ${T} = ${amount(B, sc)}.`,
      w === "a"
        ? `${sc.a.name} is ${sig(A / B, 2)} times bigger. It overtook at about ${sig(cross, 2)} ${sc.unit}: multiplying beats adding in the end.`
        : `${sc.b.name} is still ${sig(B / A, 2)} times bigger, but not for long: ${sc.a.name} overtakes at about ${sig(cross, 2)} ${sc.unit}.`,
    ];
  }
  function explainEstimate(q) {
    const ans = answerOf(q), show = q.integer ? String(ans) : sig(ans);
    switch (q.kind) {
      case "doublings": return [
        `n doublings multiply by 2ⁿ, so 2ⁿ = ${big(q.to / q.from)} and n = log₂(${big(q.to / q.from)}) = ${show}.`,
        q.id === "paper" ? `Real paper can only be folded about 7 times, but the maths is the point: just ${Math.ceil(ans)} doublings span from 0.1 mm to the Moon.` : "Shortcut: 2¹⁰ = 1,024 ≈ 1,000, so a billion = 1,000³ ≈ 2³⁰.",
      ];
      case "halfDay": return [`It doubles every day, so the day before it was full it was half full: day ${show}.`,
        `On day ${q.fullDay - 5} it covered only 1/32 of the pond (2⁻⁵ ≈ 3%): it looks like nothing is happening until the very end.`];
      case "firstSquare": return [`Square n holds 2^(n − 1) grains. 2^${ans - 2} = ${big(Math.pow(2, ans - 2))} is too few; 2^${ans - 1} = ${big(Math.pow(2, ans - 1))}.`,
        `So square ${show}. The last square, 64, would hold 2⁶³ ≈ 9.2 × 10¹⁸ grains.`];
      case "doublingTime": return [`Doubling time = ln 2 / ln(1 + r) = 0.693 / ln(${1 + q.rate}) = ${show} ${q.unit}.`,
        `Quick check, the rule of 72: 72 / ${sig(q.rate * 100)} ≈ ${sig(72 / (q.rate * 100))}.`];
      case "growthTime": return [`(1 + r)^t = ${big(q.factor)}, so t = ln ${big(q.factor)} / ln ${1 + q.rate} = ${sig(Math.log(q.factor), 4)} / ${sig(Math.log(1 + q.rate), 4)} = ${show} ${q.unit}.`,
        `That is about ${sig(log2(q.factor))} doublings, each taking ${sig(Math.LN2 / Math.log(1 + q.rate))} ${q.unit}.`];
      case "doublingsTime": return [`Doublings needed: log₂(${big(q.to)} / ${big(q.from)}) = log₂ ${big(q.to / q.from)} = ${sig(log2(q.to / q.from))}.`,
        `Each takes ${q.every} ${q.unit}: ${sig(log2(q.to / q.from))} × ${q.every} = ${show} ${q.unit}.`];
    }
    return [];
  }

  const xpFor = (correct, cfg) => correct * cfg.perCorrect;
  function message(correct, total) {
    if (correct === total) return "Perfect! You think in doublings now";
    if (correct >= total * 0.7) return "Great escape! Multiplying always beats adding in the end";
    if (correct >= total * 0.4) return "Getting there! Count the doublings: 2¹⁰ is about 1,000";
    return "Exponentials fool everyone at first. Try again and count doublings";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { expValue, linValue, winner, gap, fairTimes, crossover, ANSWER, answerOf, curveOf, isClose, STEPS, fromPos, toPos, guessOf, makeRounds, big, explainCompare, explainEstimate, xpFor, message };
  }
  if (typeof window === "undefined" || !window.SuperScience || !window.SuperScience.gameKit) return;

  /* ---------- On screen ---------- */
  const SS = window.SuperScience;
  const esc = SS.escapeHTML;
  const AMBER = "#FFB300", VIOLET = "#B388FF", GREEN = "#2EE59D", MUTED = "#A9B4D6";

  SS.registerGame({
    id: "maths/exponential",
    subject: "Maths",
    icon: "trending-up",
    title: "Exponential Escape",
    description: "Doubling versus steady growth, and doubling estimates on a log slider. 8 rounds.",
    status: "live",
    maxScore: 8,

    render(root) {
      const box = document.createElement("div");
      box.className = "ht ex";
      root.appendChild(box);
      let rounds = [], index = 0, results = [], stopAnim = null, onKey = null, unwatch = null;
      const stopAll = () => {
        if (stopAnim) stopAnim();
        if (onKey) document.removeEventListener("keydown", onKey);
        if (unwatch) unwatch();
        stopAnim = onKey = unwatch = null;
      };

      function start() { rounds = makeRounds(Kit.rng(Kit.newSeed())); index = 0; results = []; showRound(); }

      // A curve sampled into screen points, clipped by the plot
      const curve = (f, x0, x1, sx, sy) => SS.pathD(Array.from({ length: 121 }, (_, i) => { const x = x0 + ((x1 - x0) * i) / 120; return [sx(x), sy(f(x))]; }));
      const text = (svg, t, x, y, color, anchor = "start") => {
        const e = SS.svgEl("text", { x, y, fill: color, "font-size": 13, "font-weight": 800, "text-anchor": anchor, "font-family": "system-ui, sans-serif", stroke: "#000", "stroke-width": 3, "paint-order": "stroke" }, svg);
        e.textContent = t; return e;
      };

      // s ∈ [0, 1]: how much of the time axis has been drawn so far. The chart runs past the asked time T
      // and well past the crossover, so the exponential always visibly takes off.
      function drawCompare(svg, r, s) {
        const { W, H, font } = SS.fit(svg, 0.66, 0.38);
        const { sc, T } = r, A = (t) => expValue(sc.a, t), B = (t) => linValue(sc.b, t);
        const cross = crossover(sc), xEnd = Math.max(T, cross * 1.5);
        const yMax = Math.max(A(xEnd), B(xEnd)) * 1.08;
        const { sx, sy, clip } = SS.axes(svg, { W, H, font, x: [0, xEnd], y: [0, yMax], xTicks: [0, Math.round(xEnd / 2), Math.round(xEnd)], yTicks: [0, yMax / 2], xFmt: (v) => sig(v), yFmt: short, id: "ex-c", pad: { left: 46 } });
        const g = SS.svgEl("g", { "clip-path": clip }, svg), t1 = Math.max(1e-6, xEnd * s);
        // the time that was asked about
        SS.svgEl("line", { x1: sx(T), y1: sy(0), x2: sx(T), y2: sy(yMax), stroke: MUTED, "stroke-width": 1.5, "stroke-dasharray": "2 4" }, svg);
        text(svg, `${T} ${sc.unit}`, sx(T) + (T > xEnd * 0.7 ? -4 : 4), sy(yMax) + 14, "#fff", T > xEnd * 0.7 ? "end" : "start");
        SS.svgEl("path", { d: curve(B, 0, t1, sx, sy), fill: "none", stroke: VIOLET, "stroke-width": 3, "stroke-linecap": "round" }, g);
        SS.svgEl("path", { d: curve(A, 0, t1, sx, sy), fill: "none", stroke: AMBER, "stroke-width": 3, "stroke-linecap": "round" }, g);
        if (cross > 0 && cross < t1) {
          SS.svgEl("line", { x1: sx(cross), y1: sy(0), x2: sx(cross), y2: sy(yMax), stroke: GREEN, "stroke-width": 1.5, "stroke-dasharray": "4 4", opacity: 0.8 }, svg);
          text(svg, "overtakes", sx(cross) + (cross > xEnd * 0.7 ? -4 : 4), sy(yMax) + 30, GREEN, cross > xEnd * 0.7 ? "end" : "start");
        }
        text(svg, sc.unit, W - 8, H - 4, MUTED, "end").setAttribute("font-weight", 600);
      }

      function drawEstimate(svg, q, guess, s) {
        const { W, H, font } = SS.fit(svg, 0.66, 0.38);
        const c = curveOf(q), ans = answerOf(q), f = (t) => c.y0 * Math.pow(c.g, t);
        const xMax = Math.max(ans, guess, q.kind === "halfDay" ? q.fullDay : 0) * 1.15;
        const yMax = c.full || c.target * 2;
        const yFmt = q.kind === "halfDay" ? (v) => `${Math.round(v * 100)}%` : short;
        const { sx, sy, clip } = SS.axes(svg, { W, H, font, x: [0, xMax], y: [0, yMax], xTicks: [0, xMax / 2, xMax].map((v) => Math.round(v)), yTicks: [0, c.target], xFmt: (v) => String(v), yFmt, id: "ex-e", pad: { left: 46 } });
        const g = SS.svgEl("g", { "clip-path": clip }, svg), t1 = Math.max(1e-6, xMax * s);
        // steady growth reaching the same level at the same time, for comparison
        const lin = (t) => c.y0 + ((c.target - c.y0) * t) / ans;
        SS.svgEl("path", { d: curve(lin, 0, t1, sx, sy), fill: "none", stroke: VIOLET, "stroke-width": 2.5, "stroke-dasharray": "6 5" }, g);
        SS.svgEl("path", { d: curve(f, 0, t1, sx, sy), fill: "none", stroke: AMBER, "stroke-width": 3, "stroke-linecap": "round" }, g);
        SS.svgEl("line", { x1: sx(0), y1: sy(c.target), x2: sx(xMax), y2: sy(c.target), stroke: MUTED, "stroke-width": 1, "stroke-dasharray": "2 4" }, svg);
        if (t1 >= ans) {
          SS.svgEl("line", { x1: sx(ans), y1: sy(0), x2: sx(ans), y2: sy(yMax), stroke: GREEN, "stroke-width": 2 }, svg);
          const right = ans > xMax * 0.6;
          text(svg, `answer ${q.integer ? ans : sig(ans)}`, sx(ans) + (right ? -4 : 4), sy(yMax) + 30, GREEN, right ? "end" : "start");
        }
        SS.svgEl("line", { x1: sx(guess), y1: sy(0), x2: sx(guess), y2: sy(yMax), stroke: AMBER, "stroke-width": 2, "stroke-dasharray": "5 4", opacity: 0.9 }, svg);
        const flip = guess > xMax * 0.6;
        text(svg, `you ${guess}`, sx(guess) + (flip ? -4 : 4), sy(yMax) + 14, AMBER, flip ? "end" : "start");
        text(svg, q.unit, W - 8, H - 4, MUTED, "end").setAttribute("font-weight", 600);
      }

      function showRound() {
        stopAll();
        const r = rounds[index], correctSoFar = results.filter(Boolean).length;
        const kind = r.type === "compare" ? "Which is bigger?" : "Estimate";
        box.innerHTML = `
          <div class="game-progress">
            <span>Round ${index + 1} of ${rounds.length} · ${kind}</span>
            <span>${SS.icon("check")}${correctSoFar}</span>
          </div>
          <p class="pr-title ex-q"></p>
          <div class="ex-body"></div>
          <div class="ht-stage" hidden><p class="ex-legend"></p><svg class="ht-svg" role="img" aria-label="Both kinds of growth drawn over time"></svg></div>
          <p class="ht-feedback" aria-live="polite"></p>
          <div class="phys-explain" hidden></div>
          <div class="ht-actions"></div>`;
        const qEl = box.querySelector(".ex-q"), body = box.querySelector(".ex-body"), actions = box.querySelector(".ht-actions");
        const stage = box.querySelector(".ht-stage"), svg = box.querySelector(".ht-svg");
        let done = false, slider = null;

        if (r.type === "compare") {
          qEl.textContent = `After ${r.T} ${r.T === 1 ? unitOne(r.sc.unit) : r.sc.unit}, which is bigger?`;
          body.innerHTML = `<div class="ex-choices" role="group" aria-label="Pick the bigger one">${["a", "b"].map((k, i) => `
            <button type="button" class="rh-option ex-choice ex-${k}" data-k="${k}" aria-keyshortcuts="${k.toUpperCase()} ${i + 1}">
              <span class="ex-name">${SS.icon(k === "a" ? "trending-up" : "chart-line")}${esc(r.sc[k].name)}</span>
              <span class="ex-text">${esc(r.sc[k].text)}</span>
              <span class="ex-tag">${k === "a" ? "multiplies" : "adds"}</span>
            </button>`).join("")}</div>`;
          body.querySelectorAll(".ex-choice").forEach((b) => b.addEventListener("click", () => answer(b.dataset.k)));
          onKey = (e) => {
            if (e.altKey || e.ctrlKey || e.metaKey) return;
            const k = { a: "a", 1: "a", b: "b", 2: "b" }[e.key.toLowerCase()];
            if (k) { e.preventDefault(); answer(k); }
          };
          document.addEventListener("keydown", onKey);
          body.querySelector(".ex-choice").focus({ preventScroll: true });
        } else {
          const q = r.q;
          qEl.textContent = q.prompt;
          qEl.classList.add("ex-long");
          body.innerHTML = `<div class="ht-controls"></div><p class="ex-hint">The slider is on a log scale: each step multiplies by the same amount.</p>`;
          slider = Kit.nudgeSlider(body.querySelector(".ht-controls"), { id: "ex-guess", label: `Your guess (${q.unit})`, min: 0, max: STEPS, step: 1, value: 0, format: (p) => String(guessOf(q, Number(p))), accent: "amber" });
          actions.innerHTML = `<button type="button" class="btn btn-launch" data-act="check">${SS.icon("check")}Lock in</button>`;
          actions.querySelector('[data-act="check"]').addEventListener("click", () => answer(guessOf(q, Number(slider.input.value))));
        }

        function answer(pick) {
          if (done) return;
          done = true;
          if (onKey) document.removeEventListener("keydown", onKey);
          onKey = null;
          let correct, fbText, lines;
          if (r.type === "compare") {
            const w = winner(r.sc, r.T);
            correct = pick === w;
            body.querySelectorAll(".ex-choice").forEach((b) => { b.disabled = true; b.classList.add(b.dataset.k === w ? "is-correct" : b.dataset.k === pick ? "is-wrong" : "is-faded"); });
            fbText = correct ? `${SS.icon("check")}Correct! ${esc(r.sc[w].name)} is bigger.` : `${SS.icon("x")}Not this time: ${esc(r.sc[w].name)} is bigger.`;
            lines = explainCompare(r);
          } else {
            const ans = answerOf(r.q), shown = r.q.integer ? ans : sig(ans);
            correct = isClose(pick, ans);
            slider.input.disabled = true; slider.buttons.forEach((b) => (b.disabled = true));
            const off = Math.round((Math.abs(pick - ans) / ans) * 100);
            fbText = correct ? `${SS.icon("check")}Within 10%! The answer is ${shown} (you said ${pick}).` : `${SS.icon("x")}Off by ${off}%. The answer is ${shown} (you said ${pick}).`;
            lines = explainEstimate(r.q);
          }
          results.push(correct);
          const fb = box.querySelector(".ht-feedback");
          fb.innerHTML = fbText;
          fb.className = "ht-feedback pop " + (correct ? "right" : "wrong");
          if (window.SFX) (correct ? SFX.playCorrect() : SFX.playWrong());
          const ex = box.querySelector(".phys-explain");
          ex.innerHTML = lines.map((l, i) => `<p${i === 0 ? ' class="rh-maths"' : ""}>${esc(l)}</p>`).join("");
          ex.hidden = false;
          ex.classList.add("fade-in");
          // draw both curves growing from left to right
          stage.hidden = false;
          const key = (cls, label) => `<span class="ex-key ${cls}"><i aria-hidden="true"></i>${esc(label)}</span>`;
          stage.querySelector(".ex-legend").innerHTML = r.type === "compare"
            ? key("ex-key--a", `${r.sc.a.name} (multiplies)`) + key("ex-key--b", `${r.sc.b.name} (adds)`)
            : key("ex-key--a", "doubling growth") + key("ex-key--b ex-key--dash", "steady growth to the same level");
          const draw = (s) => (r.type === "compare" ? drawCompare(svg, r, s) : drawEstimate(svg, r.q, pick, s));
          let s = 0;
          const dur = SS.reducedMotion() ? 0.01 : 1.8;
          draw(0);
          stopAnim = SS.loop((dt) => {
            s = Math.min(1, s + dt / dur);
            draw(1 - Math.pow(1 - s, 2));
            if (s >= 1) { stopAnim = null; return false; }
          });
          unwatch = SS.watchWidth(stage, () => draw(1 - Math.pow(1 - s, 2)));
          const last = index === rounds.length - 1;
          actions.innerHTML = `<button type="button" class="btn" data-act="next">${last ? "See results" : "Next round →"}</button>`;
          const next = actions.querySelector('[data-act="next"]');
          next.addEventListener("click", () => { index++; if (last) finish(); else showRound(); });
          next.focus({ preventScroll: true });
        }
      }

      function finish() {
        stopAll();
        const correct = results.filter(Boolean).length;
        const of = (type) => rounds.map((r, i) => (r.type === type ? results[i] : null)).filter((x) => x !== null);
        const cmp = of("compare"), est = of("estimate");
        Kit.results(box, {
          game: "maths/exponential", title: "Exponential Escape", score: correct, total: rounds.length, unit: "correct",
          message: message(correct, rounds.length),
          details: [`Which is bigger ${cmp.filter(Boolean).length}/${cmp.length} · Estimates ${est.filter(Boolean).length}/${est.length}`],
          xp: xpFor(correct, window.SuperScienceXPConfig.minigames["maths/exponential"]),
          onAgain: start,
        });
      }

      start();
      return stopAll;
    },
  });
})();
