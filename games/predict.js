/* Minigame: Predict & Reveal (#games/predict)
 * 6 puzzles: read the setup, pick what you think happens, then tap Reveal to watch it play out.
 * Puzzles live in games/data/predict.js. The reveal animations below are reusable pieces:
 *   fall   objects falling side by side (with a strobe trail)
 *   scale  a weight lowered into water while the scale reading counts up
 *   bars   bars that grow to values (also used by the Monty Hall simulation)
 *   dice   the 6 × 6 grid of outcomes for two dice
 */
(function () {
  /* ---------- Game rules and physics (no screen code, so they can be tested in Node) ---------- */
  const Kit = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameKit) || require("./kit.js");

  const order = (puzzles, random) => Kit.shuffle(puzzles, random);

  // Falling: time to fall `height` metres from rest, and where an object is after t seconds
  const fallTime = (height, g) => Math.sqrt((2 * height) / g);
  const fallPosition = (t, vx, height, g) => {
    const tt = Math.min(t, fallTime(height, g));
    return { x: vx * tt, y: Math.max(0, height - 0.5 * g * tt * tt) }; // y = height above the ground
  };

  // Buoyancy: the scale gains the mass of the water pushed aside (water: 1 g per cm³)
  const WATER_DENSITY = 1; // g/cm³
  const scaleReading = (base, submergedVolume) => base + WATER_DENSITY * submergedVolume;
  const stringHolds = (weight, submergedVolume) => weight - WATER_DENSITY * submergedVolume;

  // One Monty Hall game: does staying win? (switching wins exactly when staying loses)
  function montyGame(random) {
    const prize = Math.floor(random() * 3), pick = Math.floor(random() * 3);
    const canOpen = [0, 1, 2].filter((d) => d !== pick && d !== prize);
    const opened = canOpen[Math.floor(random() * canOpen.length)];
    const switchTo = [0, 1, 2].find((d) => d !== pick && d !== opened);
    return { stayWins: pick === prize, switchWins: switchTo === prize };
  }
  function montyHall(rounds, random) {
    let stay = 0, swap = 0;
    for (let i = 0; i < rounds; i++) { const r = montyGame(random); stay += r.stayWins; swap += r.switchWins; }
    return { stay, swap, rounds };
  }

  // All 36 two-dice rolls; which have at least one 6, and which are a double 6
  function diceOutcomes() {
    const all = [];
    for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) all.push({ a, b, hasSix: a === 6 || b === 6, bothSix: a === 6 && b === 6 });
    return { all, withSix: all.filter((o) => o.hasSix), bothSix: all.filter((o) => o.bothSix) };
  }

  // Gravity at height h above a planet of radius R, as a fraction of surface gravity
  const gravityRatio = (R, h) => Math.pow(R / (R + h), 2);

  function message(score, total) {
    if (score === total) return "Perfect predictions! Your physics intuition is spot on";
    if (score >= total - 2) return "Great instincts! Only a couple caught you out";
    if (score >= total / 2) return "Not bad! These puzzles fool most people";
    return "Science is full of surprises. That's what makes it fun";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { order, fallTime, fallPosition, scaleReading, stringHolds, montyGame, montyHall, diceOutcomes, gravityRatio, message };
  }
  if (typeof window === "undefined" || !window.SuperScience || !window.SuperScience.gameKit) return;

  /* ---------- On screen ---------- */
  const SS = window.SuperScience;
  const esc = SS.escapeHTML;
  const LETTERS = ["A", "B", "C"];
  const FONT = "system-ui, sans-serif";
  const CYAN = "#4DD9FF", AMBER = "#FFB300", GREEN = "#2EE59D", MUTED = "rgba(77, 217, 255, 0.35)";
  const text = (svg, x, y, str, attrs = {}) => {
    const t = SS.svgEl("text", Object.assign({ x, y, fill: CYAN, "font-family": FONT }, attrs), svg);
    t.textContent = str;
    return t;
  };
  // Animation length: normal, or very short when the device asks for reduced motion
  const dur = (seconds) => (SS.reducedMotion() ? 0.15 : seconds);

  /* Each reveal draws into `svg`, animates, and calls done(). Returns a stop function. */
  const REVEALS = {
    // Objects falling side by side, slowed down, leaving a dot every 0.1 s
    fall(svg, r, done, caption) {
      const { W, H, font } = SS.fit(svg, 0.8, 0.5);
      const T = fallTime(r.height, r.g);
      const maxX = Math.max(...r.objects.map((o) => o.vx * T));
      const top = 40, ground = H - 34;
      const scale = Math.min((ground - top) / r.height, maxX ? (W - 90) / maxX : Infinity);
      SS.svgEl("line", { x1: 10, y1: ground, x2: W - 10, y2: ground, stroke: CYAN, "stroke-width": 2 }, svg);
      const starts = r.objects.map((o, i) => (maxX ? 40 : W * (i + 1) / (r.objects.length + 1)));
      const trails = SS.svgEl("g", {}, svg);
      const colors = [CYAN, AMBER];
      const bodies = r.objects.map((o, i) => {
        const g = SS.svgEl("g", {}, svg);
        if (o.icon === "ball") SS.svgEl("circle", { r: 9, fill: colors[i], stroke: "#000", "stroke-width": 2 }, g);
        else SS.iconEl(o.icon, 0, 0, 30, g, { style: `color:${colors[i]}` });
        return g;
      });
      r.objects.forEach((o, i) => text(svg, starts[i] + (maxX && i ? 28 : 0), top - 18, o.label, { "font-size": font, "font-weight": 700, "text-anchor": maxX && i ? "start" : "middle", fill: colors[i] }));
      const clock = text(svg, W - 12, top - 18, "", { "font-size": font, "text-anchor": "end", "font-variant-numeric": "tabular-nums" });
      const place = (t) => r.objects.map((o, i) => {
        const p = fallPosition(t, o.vx, r.height, r.g);
        return [starts[i] + p.x * scale, ground - p.y * scale - 10];
      });
      const playLength = dur(T * r.slow);
      let t = 0, nextDot = 0;
      return SS.loop((dt) => {
        t = Math.min(T, t + (dt / playLength) * T);
        const pts = place(t);
        // Strobe: a faint dot for each object every 0.1 s, joined by a line to show they're level
        while (nextDot <= t + 1e-9) {
          const dots = place(nextDot);
          if (dots.length > 1) SS.svgEl("line", { x1: dots[0][0], y1: dots[0][1], x2: dots[dots.length - 1][0], y2: dots[dots.length - 1][1], stroke: MUTED, "stroke-dasharray": "3 4" }, trails);
          dots.forEach((d, i) => SS.svgEl("circle", { cx: d[0], cy: d[1], r: 3, fill: colors[i], opacity: 0.45 }, trails));
          nextDot += 0.1;
        }
        bodies.forEach((b, i) => b.setAttribute("transform", `translate(${pts[i][0].toFixed(1)},${pts[i][1].toFixed(1)})`));
        clock.textContent = `t = ${t.toFixed(2)} s`;
        if (t >= T) {
          caption(`Both land after ${T.toFixed(2)} s (shown in slow motion).`);
          done();
          return false;
        }
      });
    },

    // A weight lowered into a cup of water on a scale: the reading counts up as it goes under
    scale(svg, r, done, caption) {
      const { W, H, font } = SS.fit(svg, 0.8, 0.5);
      const cx = W / 2, cupW = Math.min(150, W * 0.42), cupH = H * 0.4;
      const base = H - font - 40, cupTop = base - cupH, waterTop0 = cupTop + cupH * 0.3;
      const wW = cupW * 0.34, wH = cupH * 0.32; // the metal weight
      const rise = cupH * 0.08;                   // how far the water rises when it's fully under
      // Scale with its display
      SS.svgEl("rect", { x: cx - cupW * 0.85, y: base, width: cupW * 1.7, height: 14, rx: 4, fill: "#16324a", stroke: CYAN }, svg);
      SS.svgEl("rect", { x: cx - 52, y: base + 18, width: 104, height: font + 14, rx: 6, fill: "#000", stroke: CYAN }, svg);
      const reading = text(svg, cx, base + 18 + font + 6, "", { "font-size": font + 3, "font-weight": 800, "text-anchor": "middle", fill: AMBER, "font-variant-numeric": "tabular-nums" });
      // Cup and water
      const water = SS.svgEl("rect", { x: cx - cupW / 2 + 3, width: cupW - 6, fill: "rgba(77, 217, 255, 0.28)" }, svg);
      SS.svgEl("path", { d: `M${cx - cupW / 2},${cupTop} V${base - 2} H${cx + cupW / 2} V${cupTop}`, fill: "none", stroke: CYAN, "stroke-width": 3 }, svg);
      // String, weight and the string's pull
      const string = SS.svgEl("line", { x1: cx, y1: 0, x2: cx, stroke: "#ccc", "stroke-width": 1.5 }, svg);
      const weight = SS.svgEl("rect", { x: cx - wW / 2, width: wW, height: wH, rx: 3, fill: "#8a96a3", stroke: "#000", "stroke-width": 2 }, svg);
      const pull = text(svg, cx + 8, font + 4, "", { "font-size": font, "font-variant-numeric": "tabular-nums" });

      const startY = font + 14, endY = base - 8 - wH; // weight's top: in the air -> deep in the water (not touching the bottom)
      let t = 0, phase = 0;
      const playLength = dur(2.2);
      const draw = (wy) => {
        // How much of the weight is under the water (the level rises as it goes in)
        let sub = 0;
        for (let k = 0; k < 3; k++) sub = Math.max(0, Math.min(1, (wy + wH - (waterTop0 - rise * sub)) / wH));
        const waterTop = waterTop0 - rise * sub;
        water.setAttribute("y", waterTop.toFixed(1));
        water.setAttribute("height", (base - 2 - waterTop).toFixed(1));
        weight.setAttribute("y", wy.toFixed(1));
        string.setAttribute("y2", wy.toFixed(1));
        const v = r.volume * sub;
        reading.textContent = `${Math.round(scaleReading(r.base, v))} g`;
        pull.textContent = `string holds ${Math.round(stringHolds(r.weight, v))} g`;
        return sub;
      };
      draw(startY);
      return SS.loop((dt) => {
        t = Math.min(1, t + dt / playLength);
        const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; // ease in and out
        draw(startY + (endY - startY) * e);
        if (t >= 1 && !phase) {
          phase = 1;
          caption(`Scale: ${r.base} g → ${scaleReading(r.base, r.volume)} g. The water pushed aside weighs ${r.volume} g.`);
          done();
          return false;
        }
      });
    },

    // Bars growing to fixed values
    bars(svg, r, done, caption) {
      const max = Math.max(...r.items.map((i) => i.value));
      const set = drawBars(svg, r.items.map((i) => i.label), max, (v) => `${v.toFixed(1)} ${r.unit}`);
      let t = 0;
      const playLength = dur(1.2);
      return SS.loop((dt) => {
        t = Math.min(1, t + dt / playLength);
        const e = 1 - Math.pow(1 - t, 3);
        set(r.items.map((i) => i.value * e));
        if (t >= 1) {
          caption(`${Math.round((r.items[1].value / r.items[0].value) * 100)}% of surface gravity, still very strong!`);
          done();
          return false;
        }
      });
    },

    // Play many Monty Hall games quickly and show how often staying vs switching won
    monty(svg, r, done, caption) {
      const set = drawBars(svg, ["Stay with your first door", "Switch doors"], 1, (v) => `${Math.round(v * 100)}%`);
      const random = Kit.rng(Kit.newSeed());
      let played = 0, stay = 0, swap = 0, t = 0;
      const playLength = dur(2.4);
      return SS.loop((dt) => {
        t = Math.min(1, t + dt / playLength);
        const target = Math.round(r.rounds * t);
        while (played < target) { const g = montyGame(random); stay += g.stayWins; swap += g.switchWins; played++; }
        if (played) set([stay / played, swap / played]);
        caption(`Games played: ${played.toLocaleString("en-US")} · stay won ${stay}, switch won ${swap}`);
        if (t >= 1) { done(); return false; }
      });
    },

    // 6 × 6 grid: light up the 11 rolls with a 6, then the one double 6
    dice(svg, r, done, caption) {
      const { W, H, font } = SS.fit(svg, 0.95, 0.6);
      const size = Math.min((W - 60) / 6, (H - 46) / 6);
      const left = (W - size * 6) / 2 + 12, top = 30;
      text(svg, left + size * 3, 16, "First die →", { "font-size": font, "text-anchor": "middle" });
      text(svg, left - 26, top + size * 3, "Second die", { "font-size": font, "text-anchor": "middle", transform: `rotate(-90 ${left - 26} ${top + size * 3})` });
      const { all, withSix } = diceOutcomes();
      const cells = new Map();
      all.forEach((o) => {
        const g = SS.svgEl("g", {}, svg);
        const rect = SS.svgEl("rect", { x: left + (o.a - 1) * size + 2, y: top + (o.b - 1) * size + 2, width: size - 4, height: size - 4, rx: 5, fill: "rgba(77, 217, 255, 0.08)", stroke: MUTED }, g);
        text(g, left + (o.a - 0.5) * size, top + (o.b - 0.5) * size + font * 0.35, `${o.a},${o.b}`, { "font-size": font, "text-anchor": "middle" });
        cells.set(`${o.a},${o.b}`, { g, rect });
      });
      const light = (o, fill, stroke) => { const c = cells.get(`${o.a},${o.b}`); c.rect.setAttribute("fill", fill); c.rect.setAttribute("stroke", stroke); };
      let t = 0, lit = 0, step = 0;
      const per = dur(0.12);
      caption("All 36 rolls are equally likely…");
      return SS.loop((dt) => {
        t += dt;
        // Step 1: light up each roll with a 6, one at a time
        while (step === 0 && lit < withSix.length && t >= (lit + 1) * per + dur(0.4)) {
          light(withSix[lit], "rgba(255, 179, 0, 0.3)", AMBER);
          lit++;
          caption(`Rolls with at least one 6: ${lit}`);
        }
        // Step 2: everything else fades, the double 6 glows
        if (step === 0 && lit === withSix.length && t >= (lit + 1) * per + dur(0.9)) {
          step = 1;
          all.filter((o) => !o.hasSix).forEach((o) => cells.get(`${o.a},${o.b}`).g.setAttribute("opacity", 0.3));
          light({ a: 6, b: 6 }, "rgba(46, 229, 157, 0.45)", GREEN);
          caption(`${withSix.length} rolls have a 6, and only 1 of them is a double 6: 1/${withSix.length}.`);
          done();
          return false;
        }
      });
    },
  };

  // Horizontal bars with labels. Returns set(values) to change their lengths (no re-drawing).
  function drawBars(svg, labels, max, fmtValue) {
    const { W, H, font } = SS.fit(svg, 0.55, 0.32);
    const left = 12, right = W - 12, rowH = (H - 16) / labels.length;
    const bars = labels.map((label, i) => {
      const y = 10 + i * rowH;
      text(svg, left, y + font + 2, label, { "font-size": font + 1, "font-weight": 700 });
      SS.svgEl("rect", { x: left, y: y + font + 10, width: right - left, height: rowH * 0.36, rx: 6, fill: "rgba(77, 217, 255, 0.1)" }, svg);
      const bar = SS.svgEl("rect", { x: left, y: y + font + 10, width: 0, height: rowH * 0.36, rx: 6, fill: i ? AMBER : CYAN }, svg);
      const value = text(svg, right, y + font + 2, "", { "font-size": font + 1, "font-weight": 800, "text-anchor": "end", fill: i ? AMBER : CYAN, "font-variant-numeric": "tabular-nums" });
      return { bar, value };
    });
    return (values) => values.forEach((v, i) => {
      bars[i].bar.setAttribute("width", Math.max(0, ((right - left) * v) / max).toFixed(1));
      bars[i].value.textContent = fmtValue(v);
    });
  }

  SS.registerGame({
    id: "predict",
    icon: "eye",
    title: "Predict & Reveal",
    description: "Guess what happens next, then watch the experiment play out.",
    status: "live",
    maxScore: 6,

    render(root) {
      const box = document.createElement("div");
      box.className = "pr";
      root.appendChild(box);
      let puzzles = [], index = 0, score = 0, stopAnim = null;
      const stop = () => { if (stopAnim) stopAnim(); stopAnim = null; };

      function start() {
        puzzles = order(SS.gameData.predict, Kit.rng(Kit.newSeed()));
        index = 0;
        score = 0;
        showPuzzle();
      }

      function showPuzzle() {
        stop();
        const p = puzzles[index];
        box.innerHTML = `
          <div class="game-progress"><span>Puzzle ${index + 1} of ${puzzles.length}</span><span aria-label="${score} correct so far">✓ ${score}</span></div>
          <span class="tag tag-${p.subject.toLowerCase()}">${SS.subjectIcon(p.subject)}${esc(p.subject)}</span>
          <h2 class="pr-title">${esc(p.title)}</h2>
          <p class="game-prompt" id="pr-q">${esc(p.scenario)}</p>
          <p class="pr-ask">What's your prediction?</p>
          <div class="quiz-options" role="group" aria-labelledby="pr-q">
            ${p.options.map((opt, k) => `
              <button type="button" class="quiz-option" data-k="${k}" aria-pressed="false">
                <span class="quiz-letter" aria-hidden="true">${LETTERS[k]}</span><span class="quiz-text">${esc(opt)}</span>
              </button>`).join("")}
          </div>
          <div class="graph-wrap pr-stage" hidden><svg class="pr-svg" role="img" aria-label="Animation of what happens"></svg></div>
          <p class="pr-caption" aria-live="polite"></p>
          <p class="pr-verdict" aria-live="assertive"></p>
          <p class="note pr-explain" hidden></p>
          <div class="btn-row"><button type="button" class="btn" data-act="reveal" disabled>Reveal</button></div>`;
        let chosen = null;
        const options = box.querySelectorAll(".quiz-option");
        const revealBtn = box.querySelector('[data-act="reveal"]');
        options.forEach((btn) => btn.addEventListener("click", () => {
          chosen = Number(btn.dataset.k);
          options.forEach((b) => { const on = b === btn; b.classList.toggle("is-picked", on); b.setAttribute("aria-pressed", String(on)); });
          revealBtn.disabled = false;
        }));
        revealBtn.addEventListener("click", () => { if (chosen !== null) reveal(p, chosen); });
        options[0].focus({ preventScroll: true });
      }

      function reveal(p, chosen) {
        const right = chosen === p.correct;
        if (right) score++;
        box.querySelectorAll(".quiz-option").forEach((b) => { b.disabled = true; });
        box.querySelector('[data-act="reveal"]').remove();
        const stage = box.querySelector(".pr-stage");
        stage.hidden = false;
        const caption = box.querySelector(".pr-caption");
        const setCaption = (s) => { caption.textContent = s; };
        stopAnim = REVEALS[p.reveal.type](box.querySelector(".pr-svg"), p.reveal, () => {
          stopAnim = null;
          box.querySelectorAll(".quiz-option").forEach((b, k) => {
            b.classList.remove("is-picked");
            if (k === p.correct) b.classList.add("is-correct");
            else if (k === chosen) b.classList.add("is-wrong");
            else b.classList.add("is-faded");
          });
          const verdict = box.querySelector(".pr-verdict");
          verdict.textContent = right ? "✓ You predicted it!" : `✗ Not this time. The answer: ${p.options[p.correct]}`;
          verdict.className = "pr-verdict pop " + (right ? "right" : "wrong");
          const explain = box.querySelector(".pr-explain");
          explain.textContent = p.explanation;
          explain.hidden = false;
          if (window.SFX) (right ? SFX.playCorrect() : SFX.playWrong());
          const last = index === puzzles.length - 1;
          box.querySelector(".btn-row").innerHTML = `<button type="button" class="btn" data-act="next">${last ? "See results" : "Next puzzle →"}</button>`;
          const next = box.querySelector('[data-act="next"]');
          next.addEventListener("click", () => { index++; if (last) finish(); else showPuzzle(); });
          next.focus({ preventScroll: true });
        }, setCaption);
        stage.scrollIntoView({ block: "nearest", behavior: SS.reducedMotion() ? "auto" : "smooth" });
      }

      function finish() {
        stop();
        Kit.results(box, {
          game: "predict", title: "Predict & Reveal", score, total: puzzles.length, unit: "correct",
          message: message(score, puzzles.length),
          xp: score * window.SuperScienceXPConfig.minigames.predict.perCorrect,
          onAgain: start,
        });
      }

      start();
      return stop;
    },
  });
})();
