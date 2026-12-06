/* Minigame (Chemistry signature): Titration Timing (#games/chemistry/titration)
 * A burette of NaOH drips into a flask of HCl with bromothymol blue. Hold "Pour" (or Space) for a steady stream,
 * tap "1 drop" (or D) for 0.05 mL, and press "Stop" (or S) at the equivalence point. A live pH curve and the
 * indicator colour show progress. 5 levels; stars by how close the stop volume is to the equivalence volume.
 * CONVENTIONS and SIMPLIFICATIONS: see games/data/titration.js (strong acid + strong base only, 25 °C).
 *
 * pH, two ways:
 *   pHSimple   the textbook formulas: before equivalence pH = −log₁₀((nA − nB) / V), at it 7,
 *              after it pH = 14 + log₁₀((nB − nA) / V)
 *   pH         the same chemistry, also counting water's own H⁺ and OH⁻ (Kw = [H⁺][OH⁻]). With x = (nA − nB) / V,
 *              [H⁺] = x/2 + √(x²/4 + Kw). It equals pHSimple to within 0.01 whenever the leftover acid or base is
 *              more than 10⁻⁶ M (tested), but stays correct right next to equivalence, where −log₁₀ of a tiny
 *              leftover would wrongly give a pH above 7 while the flask is still (just) acidic. The game shows this one.
 */
(function () {
  const DATA = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameData && window.SuperScience.gameData.titration) || require("./data/titration.js");

  const molesAcid = (L) => (L.Ca * L.Va) / 1000;          // mol HCl in the flask (Va in mL → L)
  const molesBase = (L, vb) => (L.Cb * vb) / 1000;         // mol NaOH added
  const veq = (L) => (L.Ca * L.Va) / L.Cb;                 // mL of base at equivalence (Ca·Va = Cb·Vb)
  const totalL = (L, vb) => (L.Va + vb) / 1000;            // total volume in litres

  function pHSimple(L, vb) {
    const nA = molesAcid(L), nB = molesBase(L, vb), V = totalL(L, vb);
    if (Math.abs(nA - nB) <= 1e-12 * nA) return 7;         // at equivalence (allowing for rounding in the last digit)
    return nA > nB ? -Math.log10((nA - nB) / V) : 14 + Math.log10((nB - nA) / V);
  }
  function pH(L, vb) {
    const x = (molesAcid(L) - molesBase(L, vb)) / totalL(L, vb), Kw = DATA.Kw;
    const root = Math.sqrt((x * x) / 4 + Kw);
    // written two ways so neither side loses digits: x > 0 acid left over, x < 0 base left over
    const H = x >= 0 ? x / 2 + root : Kw / (-x / 2 + root);
    return -Math.log10(H);
  }

  const errorOf = (L, v) => Math.abs(v - veq(L)) / veq(L);
  function starsFor(L, v) {
    const e = errorOf(L, v);
    return DATA.stars.filter((t) => e <= t + 1e-12).length;  // within 1 % → 3, 3 % → 2, 6 % → 1, else 0
  }
  const xpFor = (stars, cfg) => stars.filter((s) => s > 0).length * cfg.perClear;

  // Bromothymol blue: yellow → green → blue between pH 6.0 and 7.6
  const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const A = hex(a), B = hex(b); return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join(""); };
  function indicatorColour(p) {
    const I = DATA.indicator;
    if (p <= I.low) return I.acidColour;
    if (p >= I.high) return I.baseColour;
    const t = (p - I.low) / (I.high - I.low);
    return t < 0.5 ? mix(I.acidColour, I.midColour, t * 2) : mix(I.midColour, I.baseColour, (t - 0.5) * 2);
  }

  // "2.500 × 10⁻³"
  const SUP = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
  function sci(v, digits = 4) {
    const e = Math.floor(Math.log10(Math.abs(v)));
    const m = v / Math.pow(10, e);
    return `${m.toFixed(digits - 1)} × 10${String(e).split("").map((c) => SUP[c]).join("")}`;
  }
  function message(score, max) {
    if (score === max) return "Perfect timing! Textbook titrations every time";
    if (score >= max * 0.7) return "Steady hands! Slow to single drops as the colour starts to change";
    if (score >= max * 0.4) return "Getting there! Work out Ca × Va ÷ Cb first, then pour to just before it";
    return "Tricky! Pour fast early, then go drop by drop near the equivalence volume";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { molesAcid, molesBase, veq, totalL, pHSimple, pH, errorOf, starsFor, xpFor, indicatorColour, sci, message };
  }
  if (typeof window === "undefined" || !window.SuperScience || !window.SuperScience.gameKit) return;

  /* ---------- On screen ---------- */
  const SS = window.SuperScience;
  const Kit = SS.gameKit;
  const esc = SS.escapeHTML;
  const AMBER = "#FFB300", CYAN = "#4DD9FF", GREEN = "#2EE59D", MUTED = "#A9B4D6";
  const mL = (v) => v.toFixed(2);
  const B = DATA.burette;

  SS.registerGame({
    id: "chemistry/titration",
    subject: "Chemistry",
    icon: "pipette",
    title: "Titration Timing",
    description: "Drip NaOH into HCl and stop right at the equivalence point. 5 levels.",
    status: "live",
    maxScore: 15,

    render(root) {
      const box = document.createElement("div");
      box.className = "ht ti";
      root.appendChild(box);
      let index = 0, stars = [], stopLoop = null, stopWatch = null, onKey = null, onKeyUp = null;
      const stopAll = () => {
        if (stopLoop) stopLoop();
        if (stopWatch) stopWatch();
        if (onKey) document.removeEventListener("keydown", onKey);
        if (onKeyUp) document.removeEventListener("keyup", onKeyUp);
        stopLoop = stopWatch = onKey = onKeyUp = null;
      };

      function start() { index = 0; stars = []; showLevel(); }

      function showLevel() {
        stopAll();
        const L = DATA.levels[index], total = stars.reduce((a, b) => a + b, 0);
        box.innerHTML = `
          <div class="game-progress"><span>Level ${index + 1} of ${DATA.levels.length}</span><span aria-label="${total} stars so far">${SS.icon("star", { class: "is-filled" })}${total}</span></div>
          <p class="pr-title">${L.Va.toFixed(1)} mL of ${L.Ca.toFixed(3)} M HCl, titrated with ${L.Cb.toFixed(3)} M NaOH</p>
          <p class="note ht-tip">Strong acid + strong base at 25 °C. Indicator: ${DATA.indicator.name} (yellow in acid, green near pH 7, blue in base). Stop at the equivalence point.</p>
          <div class="ti-stage">
            <svg class="ti-kit" viewBox="0 0 140 300" role="img" aria-label="Burette above a conical flask"></svg>
            <div class="graph-wrap ti-graph"><svg class="ht-svg" role="img" aria-label="pH against volume of base added"></svg></div>
          </div>
          <p class="ti-readout" aria-live="off"></p>
          <div class="ti-buttons">
            <button type="button" class="btn btn-secondary ti-pour" aria-keyshortcuts="Space">${SS.icon("pipette")}Hold to pour</button>
            <button type="button" class="btn btn-secondary ti-drop" aria-keyshortcuts="D">1 drop</button>
            <button type="button" class="btn btn-launch ti-stop" aria-keyshortcuts="S">${SS.icon("hand")}Stop</button>
          </div>
          <p class="ti-keys note">Keys: hold Space to pour, D for one drop, S to stop.</p>
          <p class="ht-feedback" aria-live="polite"></p>
          <div class="phys-explain" aria-live="polite"></div>
          <div class="btn-row ht-actions"></div>`;
        const kit = box.querySelector(".ti-kit"), graph = box.querySelector(".ht-svg");
        const readout = box.querySelector(".ti-readout");
        let vb = 0, pouring = false, done = false, pourClock = 0;
        const trace = [[0, pH(L, 0)]];
        const drops = []; // falling drops: { y, v, el }
        const reduced = SS.reducedMotion();

        /* --- the apparatus (fixed 140 × 300 drawing, scales with the page) --- */
        const el = (tag, attrs, parent = kit) => SS.svgEl(tag, attrs, parent);
        const TOP = 20, BOT = 160, yOf = (v) => TOP + ((BOT - TOP) * v) / B.capacity; // burette scale: 0 mL at the top
        el("line", { x1: 20, y1: 8, x2: 20, y2: 292, stroke: "#5b6478", "stroke-width": 4, "stroke-linecap": "round" });
        el("rect", { x: 6, y: 288, width: 128, height: 8, rx: 3, fill: "#3a4152" });
        el("line", { x1: 20, y1: 90, x2: 60, y2: 90, stroke: "#5b6478", "stroke-width": 3 });
        const liquid = el("rect", { x: 61, y: TOP, width: 18, height: BOT - TOP, fill: "rgba(170, 215, 255, 0.35)" });
        el("rect", { x: 60, y: 10, width: 20, height: 156, rx: 3, fill: "none", stroke: "#cfd8ea", "stroke-width": 1.5 });
        for (let v = 0; v <= B.capacity; v += 5) {
          el("line", { x1: 60, y1: yOf(v), x2: v % 25 === 0 ? 70 : 66, y2: yOf(v), stroke: "#cfd8ea", "stroke-width": 1 });
          if (v % 25 === 0) { const t = el("text", { x: 84, y: yOf(v) + 4, fill: MUTED, "font-size": 10, "font-family": "system-ui, sans-serif" }); t.textContent = String(v); }
        }
        el("path", { d: "M64,166 L76,166 L72,186 L68,186 Z", fill: "#cfd8ea", opacity: 0.8 });
        const tap = el("rect", { x: 56, y: 172, width: 28, height: 6, rx: 3, fill: MUTED });
        el("path", { d: "M69,186 L71,186 L70.5,194 L69.5,194 Z", fill: "#cfd8ea" });
        // conical flask: the liquid is a rectangle clipped to the flask's shape
        const FLASK = "M62,212 L62,236 L28,286 Q26,290 31,290 L109,290 Q114,290 112,286 L78,236 L78,212 Z";
        const clipId = "ti-flask-" + index;
        SS.svgEl("path", { d: FLASK }, SS.svgEl("clipPath", { id: clipId }, el("defs", {})));
        const fill = el("rect", { x: 20, y: 260, width: 100, height: 40, "clip-path": `url(#${clipId})`, fill: DATA.indicator.acidColour, opacity: 0.85 });
        el("path", { d: FLASK, fill: "none", stroke: "#cfd8ea", "stroke-width": 1.5 });
        const dropLayer = el("g", {});
        const surfaceY = () => 268 - (22 * vb) / B.capacity; // the liquid rises a little as base goes in

        /* --- the pH graph --- */
        let G = null;
        function buildGraph() {
          const { W, H, font } = SS.fit(graph, 1.25, 0.55);
          const ax = SS.axes(graph, { W, H, font, x: [0, B.capacity], y: [0, 14], xTicks: [0, 10, 20, 30, 40, 50], yTicks: [0, 7, 14], xFmt: String, yFmt: String, xLabel: "NaOH added (mL)", yLabel: "pH", id: "ti" });
          SS.svgEl("line", { x1: ax.sx(0), y1: ax.sy(7), x2: ax.sx(B.capacity), y2: ax.sy(7), stroke: GREEN, "stroke-width": 1, "stroke-dasharray": "3 4", opacity: 0.6 }, graph);
          const after = SS.svgEl("g", {}, graph);
          const line = SS.svgEl("path", { fill: "none", stroke: AMBER, "stroke-width": 2.5, "stroke-linejoin": "round", "clip-path": ax.clip }, graph);
          const dot = SS.svgEl("circle", { r: 5, fill: AMBER, stroke: "#fff", "stroke-width": 1.5 }, graph);
          G = { ax, line, dot, after };
          if (done) drawAfter();
          drawGraph();
        }
        function drawGraph() {
          if (!G) return;
          const { sx, sy } = G.ax;
          G.line.setAttribute("d", SS.pathD(trace.map(([v, p]) => [sx(v), sy(p)])));
          G.dot.setAttribute("cx", sx(vb).toFixed(1)); G.dot.setAttribute("cy", sy(pH(L, vb)).toFixed(1));
        }
        // after stopping: the whole theoretical curve, the equivalence volume and your stop volume
        function drawAfter() {
          const { sx, sy } = G.ax, ve = veq(L);
          G.after.innerHTML = "";
          const pts = [];
          for (let i = 0; i <= 400; i++) { const v = (B.capacity * i) / 400; pts.push([sx(v), sy(pH(L, v))]); }
          for (const d of [-0.04, -0.01, 0, 0.01, 0.04]) pts.push([sx(ve + d), sy(pH(L, ve + d))]);
          pts.sort((a, b) => a[0] - b[0]);
          SS.svgEl("path", { d: SS.pathD(pts), fill: "none", stroke: MUTED, "stroke-width": 1.5, "stroke-dasharray": "4 3", "clip-path": G.ax.clip }, G.after);
          SS.svgEl("line", { x1: sx(ve), y1: sy(0), x2: sx(ve), y2: sy(14), stroke: GREEN, "stroke-width": 2 }, G.after);
          const t = SS.svgEl("text", { x: sx(ve) + (ve > 35 ? -4 : 4), y: sy(13), fill: GREEN, "font-size": 12, "font-weight": 800, "text-anchor": ve > 35 ? "end" : "start", "font-family": "system-ui, sans-serif" }, G.after);
          t.textContent = `equivalence ${mL(ve)} mL`;
        }

        function update() {
          const p = pH(L, vb);
          liquid.setAttribute("y", yOf(vb).toFixed(2));
          liquid.setAttribute("height", Math.max(0, BOT - yOf(vb)).toFixed(2));
          fill.setAttribute("fill", indicatorColour(p));
          fill.setAttribute("y", surfaceY().toFixed(2));
          tap.setAttribute("fill", pouring ? AMBER : MUTED);
          readout.innerHTML = `NaOH added <b>${mL(vb)} mL</b> · pH <b>${p.toFixed(2)}</b>`;
          drawGraph();
        }
        function addBase(dv) {
          if (done) return;
          const before = vb;
          vb = Math.min(B.capacity, vb + dv);
          if (vb === before) return;
          // record the curve finely so the steep jump is drawn properly
          const steps = Math.max(1, Math.ceil((vb - before) / 0.02));
          for (let k = 1; k <= steps; k++) { const v = before + ((vb - before) * k) / steps; trace.push([v, pH(L, v)]); }
          if (vb >= B.capacity) { pouring = false; feedback(`${SS.icon("triangle-alert")}The burette is empty: press Stop.`, "wrong"); }
        }
        function spawnDrop() {
          if (reduced) return;
          drops.push({ y: 194, v: 0, el: el("ellipse", { cx: 70, cy: 194, rx: 2.4, ry: 3.2, fill: "rgba(190, 225, 255, 0.95)" }, dropLayer) });
        }

        stopLoop = SS.loop((dt) => {
          if (pouring && !done) {
            addBase(B.pourRate * dt);
            pourClock += dt;
            while (pourClock > 0.09) { pourClock -= 0.09; spawnDrop(); }
          }
          for (let i = drops.length - 1; i >= 0; i--) {
            const d = drops[i];
            d.v += 900 * dt; d.y += d.v * dt;
            if (d.y >= surfaceY()) { d.el.remove(); drops.splice(i, 1); } else d.el.setAttribute("cy", d.y.toFixed(1));
          }
          update();
        });

        const fbEl = box.querySelector(".ht-feedback");
        function feedback(html, cls) { fbEl.innerHTML = html; fbEl.className = "ht-feedback pop " + cls; }

        const pourBtn = box.querySelector(".ti-pour"), dropBtn = box.querySelector(".ti-drop"), stopBtn = box.querySelector(".ti-stop");
        const startPour = (e) => { if (done) return; if (e && e.pointerId !== undefined) pourBtn.setPointerCapture(e.pointerId); pouring = true; };
        const endPour = () => { pouring = false; };
        pourBtn.addEventListener("pointerdown", (e) => { e.preventDefault(); startPour(e); });
        ["pointerup", "pointercancel", "lostpointercapture"].forEach((t) => pourBtn.addEventListener(t, endPour));
        pourBtn.addEventListener("contextmenu", (e) => e.preventDefault()); // long-press on phones shouldn't open a menu
        const oneDrop = () => { if (done || vb >= B.capacity) return; addBase(B.drop); spawnDrop(); };
        dropBtn.addEventListener("click", oneDrop);
        stopBtn.addEventListener("click", () => finishLevel());
        onKey = (e) => {
          if (e.altKey || e.ctrlKey || e.metaKey || done) return;
          if (e.code === "Space") { e.preventDefault(); if (!e.repeat) startPour(); }
          else if (e.key === "d" || e.key === "D") { e.preventDefault(); oneDrop(); }
          else if (e.key === "s" || e.key === "S") { e.preventDefault(); finishLevel(); }
        };
        onKeyUp = (e) => { if (e.code === "Space") { e.preventDefault(); endPour(); } };
        document.addEventListener("keydown", onKey);
        document.addEventListener("keyup", onKeyUp);

        function finishLevel() {
          if (done) return;
          done = true; pouring = false;
          [pourBtn, dropBtn, stopBtn].forEach((b) => (b.disabled = true));
          const ve = veq(L), s = starsFor(L, vb), err = errorOf(L, vb), nA = molesAcid(L);
          const side = vb < ve ? "under" : "over";
          if (s > 0) feedback(`${SS.icon("check")}Stopped at ${mL(vb)} mL: ${(err * 100).toFixed(1)}% ${side}.`, "right");
          else feedback(`${SS.icon("x")}Stopped at ${mL(vb)} mL: ${(err * 100).toFixed(1)}% ${side}. Within 6% clears the level.`, "wrong");
          if (window.SFX) (s > 0 ? SFX.playCorrect() : SFX.playWrong());
          const ex = box.querySelector(".phys-explain");
          ex.innerHTML = `
            <p class="ht-stars pop stars-${s}">${SS.stars(s)}</p>
            <p class="rh-maths">Moles of HCl = Ca × Va = ${L.Ca} M × ${(L.Va / 1000).toFixed(4)} L = ${sci(nA)} mol</p>
            <p>HCl + NaOH → NaCl + H₂O reacts 1 : 1, so the NaOH needed is n ÷ Cb = ${sci(nA)} ÷ ${L.Cb} M = <b>${mL(ve)} mL</b>.</p>
            <p>At equivalence the flask holds only NaCl and water, so pH = 7.00 (at 25 °C). One drop (${B.drop} mL) earlier the pH is ${pH(L, ve - B.drop).toFixed(2)}; one drop later it is ${pH(L, ve + B.drop).toFixed(2)}. That steep jump is why one drop changes the colour.</p>
            <p>Stars: within 1% of ${mL(ve)} mL (±${mL(ve * 0.01)} mL) = 3, within 3% = 2, within 6% = 1.</p>`;
          if (G) drawAfter();
          const last = index === DATA.levels.length - 1;
          const actions = box.querySelector(".ht-actions");
          actions.innerHTML = (s === 0 ? `<button type="button" class="btn btn-secondary" data-act="retry">${SS.icon("rotate-ccw")}Try again</button>` : "") +
            `<button type="button" class="btn" data-act="next">${last ? "See results" : s === 0 ? "Skip level →" : "Next level →"}</button>`;
          const retry = actions.querySelector('[data-act="retry"]');
          if (retry) retry.addEventListener("click", showLevel);
          const next = actions.querySelector('[data-act="next"]');
          next.addEventListener("click", () => { stars.push(s); index++; if (last) finish(); else showLevel(); });
          (retry || next).focus({ preventScroll: true });
        }

        buildGraph();
        update();
        stopWatch = SS.watchWidth(graph.parentElement, buildGraph);
      }

      function finish() {
        stopAll();
        const score = stars.reduce((a, b) => a + b, 0), max = DATA.levels.length * 3;
        Kit.results(box, {
          game: "chemistry/titration", title: "Titration Timing", score, total: max, unit: "stars",
          message: message(score, max),
          details: [`Levels cleared: ${stars.filter((s) => s > 0).length} of ${DATA.levels.length}`, { html: stars.map((n) => SS.stars(n)).join(" ") }],
          xp: xpFor(stars, window.SuperScienceXPConfig.minigames["chemistry/titration"]),
          onAgain: start,
        });
      }

      start();
      return stopAll;
    },
  });
})();
