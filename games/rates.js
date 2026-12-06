/* Minigame (Chemistry signature): Reaction Racer (#games/chemistry/rates)
 * Two beakers side by side with EXACTLY ONE condition different (temperature, concentration, surface area or a
 * catalyst). Predict which finishes first, then watch the race: moving particles, product forming, and a product bar
 * under each beaker. 8 rounds, each condition twice.
 * THE MODEL is the simplified one in games/data/rates.js:  rate = A × e^(−Ea/RT) × concentration × surface factor,
 * with a catalyst lowering Ea. Every number on screen is computed here from it.
 */
(function () {
  const Kit = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameKit) || require("./kit.js");
  const DATA = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameData && window.SuperScience.gameData.rates) || require("./data/rates.js");

  const VARIABLES = ["temperature", "concentration", "surface", "catalyst"];
  const surfaceById = Object.fromEntries(DATA.surfaces.map((s) => [s.id, s]));

  // cond = { T (°C), c (mol/dm³), surface (an id, or null when there is no solid to cut up), catalyst (true/false) }
  function rate(cond) {
    const Ea = (cond.catalyst ? DATA.EaCatalyst : DATA.Ea) * 1000; // J/mol
    const T = cond.T + 273.15;                                       // K
    const s = cond.surface ? surfaceById[cond.surface].factor : 1;
    return DATA.A * Math.exp(-Ea / (DATA.R * T)) * cond.c * s;
  }
  const differences = (a, b) => ["T", "c", "surface", "catalyst"].filter((k) => a[k] !== b[k]);
  const KEY = { temperature: "T", concentration: "c", surface: "surface", catalyst: "catalyst" };

  function makeRound(variable, random) {
    const pick = (arr) => arr[Math.floor(random() * arr.length)];
    for (;;) {
      const base = {
        T: pick(DATA.temperatures),
        c: pick(DATA.concentrations),
        surface: null,
        catalyst: false,
      };
      if (variable === "surface") base.surface = pick(DATA.surfaces).id;
      const a = { ...base }, b = { ...base };
      if (variable === "temperature") { a.T = pick(DATA.temperatures); b.T = pick(DATA.temperatures); }
      if (variable === "concentration") { a.c = pick(DATA.concentrations); b.c = pick(DATA.concentrations); }
      if (variable === "surface") { a.surface = pick(DATA.surfaces).id; b.surface = pick(DATA.surfaces).id; }
      if (variable === "catalyst") { a.catalyst = random() < 0.5; b.catalyst = !a.catalyst; }
      if (differences(a, b).length !== 1) continue;
      const ra = rate(a), rb = rate(b);
      if (Math.max(ra, rb) / Math.min(ra, rb) < DATA.minRatio) continue;
      return { variable, scenario: DATA.scenarios[variable], a, b, ra, rb, answer: ra > rb ? "A" : "B", ratio: Math.max(ra, rb) / Math.min(ra, rb) };
    }
  }

  // 8 rounds: every condition twice, in a shuffled order, winners not all on one side
  function makeRounds(random) {
    for (;;) {
      const vars = Kit.shuffle(VARIABLES.flatMap((v) => Array(DATA.rounds / VARIABLES.length).fill(v)), random);
      const rs = vars.map((v) => makeRound(v, random));
      const as = rs.filter((x) => x.answer === "A").length;
      if (as >= 2 && as <= rs.length - 2) return rs;
    }
  }

  const fmtC = (c) => c.toFixed(1);
  const fmtRatio = (r) => (r < 10 ? r.toFixed(1) : String(Math.round(r)));
  function condText(x, cond) {
    const items = [{ k: "temperature", t: `${cond.T} °C` }, { k: "concentration", t: `${fmtC(cond.c)} mol/dm³` }];
    if (cond.surface) items.push({ k: "surface", t: surfaceById[cond.surface].label });
    if (x.variable === "catalyst") items.push({ k: "catalyst", t: cond.catalyst ? `With ${x.scenario.catalystName} catalyst` : "No catalyst" });
    return items.map((it) => ({ ...it, differs: it.k === x.variable }));
  }

  function explain(x) {
    const win = x.answer, lose = win === "A" ? "B" : "A", W = win === "A" ? x.a : x.b, L = win === "A" ? x.b : x.a;
    const tail = `Model: beaker ${win} reacts about ${fmtRatio(x.ratio)}× faster.`;
    switch (x.variable) {
      case "temperature": return [`Beaker ${win} is hotter: ${W.T} °C vs ${L.T} °C.`, `Hotter particles move faster, collide more often, and more of the collisions have at least the activation energy. ${tail}`];
      case "concentration": return [`Beaker ${win} is more concentrated: ${fmtC(W.c)} vs ${fmtC(L.c)} mol/dm³.`, `More particles in the same volume means more frequent collisions. ${tail}`];
      case "surface": return [`Beaker ${win} has the larger surface area: ${surfaceById[W.surface].label.toLowerCase()} vs ${surfaceById[L.surface].label.toLowerCase()}.`, `Acid can only react at the surface of the solid. Smaller pieces expose more surface, so more collisions happen each second. ${tail}`];
      case "catalyst": return [`Beaker ${win} has the catalyst (${x.scenario.catalystName}).`, `A catalyst gives an alternative route with a lower activation energy (${DATA.EaCatalyst} instead of ${DATA.Ea} kJ/mol in this model), so far more collisions succeed. It is not used up. ${tail}`];
    }
    return [`Beaker ${lose} is slower.`];
  }

  const xpFor = (correct, cfg) => correct * cfg.perCorrect;
  function message(correct, total) {
    if (correct === total) return "Perfect race calls! You know what makes reactions fast";
    if (correct >= total * 0.7) return "Great predictions! More collisions with enough energy means faster";
    if (correct >= total * 0.4) return "Getting there! Hotter, stronger, smaller pieces, or a catalyst: all faster";
    return "Tricky! Think about how often particles collide, and how hard";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { VARIABLES, rate, differences, KEY, makeRound, makeRounds, condText, explain, xpFor, message, fmtRatio };
  }
  if (typeof window === "undefined" || !window.SuperScience || !window.SuperScience.gameKit) return;

  /* ---------- On screen ---------- */
  const SS = window.SuperScience;
  const esc = SS.escapeHTML;
  const AMBER = "#FFB300", CYAN = "#4DD9FF", GREEN = "#2EE59D", MUTED = "#A9B4D6", PINK = "#FF5C8A";
  const LABEL = { temperature: "Temperature", concentration: "Concentration", surface: "Surface area", catalyst: "Catalyst" };

  SS.registerGame({
    id: "chemistry/rates",
    subject: "Chemistry",
    icon: "gauge",
    title: "Reaction Racer",
    description: "One condition changes. Predict the faster beaker, then watch the race. 8 rounds.",
    status: "live",
    maxScore: 8,

    render(root) {
      const box = document.createElement("div");
      box.className = "ht rr";
      root.appendChild(box);
      let rounds = [], index = 0, results = [], stopAnim = null, onKey = null, unwatch = null;
      const stopAll = () => {
        if (stopAnim) stopAnim();
        if (onKey) document.removeEventListener("keydown", onKey);
        if (unwatch) unwatch();
        stopAnim = onKey = unwatch = null;
      };
      function start() { rounds = makeRounds(Kit.rng(Kit.newSeed())); index = 0; results = []; show(); }

      // Particles live in 0..1 box coordinates so they survive a resize
      function makeBeaker(x, cond, random) {
        const n = Math.round(8 + 7 * cond.c);
        const speed = 0.18 * (1 + (cond.T - 20) / 40); // on-screen speed only (illustrative)
        const dots = Array.from({ length: n }, () => {
          const ang = random() * Math.PI * 2;
          return { x: 0.08 + random() * 0.84, y: 0.1 + random() * 0.62, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed };
        });
        const solid = [];
        const kind = cond.surface || (x.scenario.solid === "ribbon" ? "ribbon" : null);
        if (kind === "lump") solid.push({ x: 0.32, w: 0.36, h: 0.16 });
        if (kind === "chips") for (let i = 0; i < 6; i++) solid.push({ x: 0.1 + i * 0.135 + random() * 0.02, w: 0.09, h: 0.07 + random() * 0.03 });
        if (kind === "powder") for (let i = 0; i < 46; i++) solid.push({ x: 0.06 + random() * 0.86, w: 0.025, h: 0.02 + random() * 0.025, dot: true });
        if (kind === "ribbon") solid.push({ x: 0.15, w: 0.7, h: 0.035, ribbon: true });
        return { cond, dots, solid, kind, bubbles: [], p: 0, done: false, spawn: 0 };
      }

      function draw(svg, x, beakers, state) {
        const { W, H, font } = SS.fit(svg, 0.95, 0.42);
        const t = (s, xx, y, col, size, anchor = "middle", weight = 800) => { const e = SS.svgEl("text", { x: xx, y, fill: col, "font-size": size, "font-weight": weight, "text-anchor": anchor, "font-family": "system-ui, sans-serif" }, svg); e.textContent = s; return e; };
        ["A", "B"].forEach((name, i) => {
          const bk = beakers[i], cx = W * (i ? 0.75 : 0.25);
          const bw = Math.min(W * 0.36, 210), bx = cx - bw / 2, top = font * 3.1, bh = H - top - font * 3.6, bot = top + bh;
          const liqTop = top + bh * 0.18, lh = bot - liqTop;
          const col = i ? AMBER : CYAN;
          const winner = state.finished && x.answer === name;
          t(`Beaker ${name}`, cx, font * 1.4, col, font * 1.15);
          if (bk.place) t(bk.place === 1 ? "1st, finished!" : "2nd", cx, font * 2.65, bk.place === 1 ? GREEN : MUTED, font * 0.95);
          // liquid, cloudiness (thiosulfate: sulfur forms), the glass
          SS.svgEl("rect", { x: bx, y: liqTop, width: bw, height: lh, fill: "rgba(77,217,255,0.10)" }, svg);
          if (x.variable === "temperature") SS.svgEl("rect", { x: bx, y: liqTop, width: bw, height: lh, fill: "#F4E27A", opacity: 0.75 * bk.p }, svg);
          // reactant particles (fewer remain as it reacts)
          const keep = Math.ceil(bk.dots.length * (1 - 0.7 * bk.p));
          bk.dots.slice(0, keep).forEach((d) => SS.svgEl("circle", { cx: bx + d.x * bw, cy: liqTop + d.y * lh, r: Math.max(2.5, bw / 60), fill: col, opacity: 0.9 }, svg));
          // the solid (or the catalyst) on the bottom
          bk.solid.forEach((s) => {
            const shrink = bk.kind === "ribbon" ? 1 - 0.8 * bk.p : 1 - 0.5 * bk.p;
            const h = s.h * lh * shrink, w = s.w * bw * (bk.kind === "ribbon" ? shrink : 1);
            SS.svgEl("rect", { x: bx + s.x * bw, y: bot - h - 2, width: w, height: h, rx: s.dot ? 1 : 3, fill: bk.kind === "ribbon" ? "#C9CED8" : "#E8E4DA" }, svg);
          });
          if (bk.cond.catalyst) for (let k = 0; k < 14; k++) SS.svgEl("rect", { x: bx + bw * (0.08 + k * 0.062), y: bot - 7, width: 5, height: 5, fill: "#5B5F6B", stroke: "#9AA0AE", "stroke-width": 0.6 }, svg);
          // gas bubbles
          bk.bubbles.forEach((b) => SS.svgEl("circle", { cx: bx + b.x * bw, cy: liqTop + b.y * lh, r: b.r, fill: "none", stroke: "#fff", "stroke-width": 1.2, opacity: 0.8 }, svg));
          SS.svgEl("path", { d: `M${bx},${top} V${bot} H${bx + bw} V${top}`, fill: "none", stroke: winner ? GREEN : "rgba(255,255,255,0.7)", "stroke-width": winner ? 3.5 : 2.5, "stroke-linejoin": "round" }, svg);
          // product bar
          const py = bot + font * 0.9, ph = Math.max(10, font * 0.8);
          SS.svgEl("rect", { x: bx, y: py, width: bw, height: ph, rx: ph / 2, fill: "rgba(255,255,255,0.1)" }, svg);
          SS.svgEl("rect", { x: bx, y: py, width: Math.max(0, bw * Math.min(1, bk.p)), height: ph, rx: ph / 2, fill: bk.done ? GREEN : col }, svg);
          t(`Product ${Math.round(Math.min(1, bk.p) * 100)}%`, cx, py + ph + font * 1.15, MUTED, font * 0.9, "middle", 700);
        });
      }

      function show() {
        stopAll();
        const x = rounds[index], correctSoFar = results.filter(Boolean).length;
        const random = Kit.rng(Kit.newSeed());
        const beakers = [makeBeaker(x, x.a, random), makeBeaker(x, x.b, random)];
        const state = { finished: false };
        const condHTML = (cond, name) => `<div class="rr-cond rr-cond--${name.toLowerCase()}"><b>Beaker ${name}</b><ul>${condText(x, cond).map((it) => `<li${it.differs ? ' class="rr-diff"' : ""}>${esc(it.t)}</li>`).join("")}</ul></div>`;
        box.innerHTML = `
          <div class="game-progress"><span>Round ${index + 1} of ${rounds.length}</span><span>${SS.icon("check")}${correctSoFar}</span></div>
          <p class="pr-title">${esc(x.scenario.name)}</p>
          <p class="note ht-tip">Simplified model. Only one thing is different: <b>${LABEL[x.variable]}</b>. Both beakers make ${esc(x.scenario.product)}.</p>
          <div class="graph-wrap ht-stage"><svg class="ht-svg" role="img" aria-label="Two beakers, A and B, with moving particles and a product bar under each"></svg></div>
          <div class="rr-conds">${condHTML(x.a, "A")}${condHTML(x.b, "B")}</div>
          <p class="game-prompt">Which beaker finishes first?</p>
          <div class="eq-choices rr-choices" role="radiogroup" aria-label="Your prediction">
            <button type="button" class="rh-option eq-choice" role="radio" aria-checked="false" data-c="A" aria-keyshortcuts="A 1 ArrowLeft">${SS.icon("arrow-left")}Beaker A</button>
            <button type="button" class="rh-option eq-choice" role="radio" aria-checked="false" data-c="B" aria-keyshortcuts="B 2 ArrowRight">${SS.icon("arrow-right")}Beaker B</button>
          </div>
          <p class="ht-feedback" aria-live="polite"></p>
          <div class="phys-explain" hidden></div>
          <div class="btn-row ht-actions"><button type="button" class="btn btn-launch" data-act="race" disabled>${SS.icon("play")}Start the race</button></div>
          <p class="note">Rate = A·e<sup>−Ea/RT</sup> × concentration × surface factor (a simplified model; the particle speeds are illustrative).</p>`;
        const svg = box.querySelector(".ht-svg"), raceBtn = box.querySelector('[data-act="race"]');
        let choice = null, done = false;
        const redraw = () => draw(svg, x, beakers, state);
        redraw();
        unwatch = SS.watchWidth(svg.parentElement, redraw);

        // idle jiggle before the race (particles move, nothing reacts yet)
        const step = (dt, racing) => {
          for (const bk of beakers) {
            for (const d of bk.dots) {
              d.x += d.vx * dt; d.y += d.vy * dt;
              if (d.x < 0.04 || d.x > 0.96) { d.vx *= -1; d.x = Math.min(0.96, Math.max(0.04, d.x)); }
              if (d.y < 0.04 || d.y > 0.8) { d.vy *= -1; d.y = Math.min(0.8, Math.max(0.04, d.y)); }
            }
            for (const b of bk.bubbles) b.y -= dt * 0.55;
            bk.bubbles = bk.bubbles.filter((b) => b.y > 0);
            if (racing && !bk.done && x.variable !== "temperature") {
              bk.spawn += dt * 22 * bk.speed;
              while (bk.spawn >= 1) { bk.spawn -= 1; bk.bubbles.push({ x: 0.08 + Math.random() * 0.84, y: 0.92, r: 1.5 + Math.random() * 2.5 }); }
            }
          }
        };
        if (!SS.reducedMotion()) stopAnim = SS.loop((dt) => { step(Math.min(dt, 0.05), false); redraw(); });

        const choose = (c) => {
          if (done) return;
          choice = c;
          box.querySelectorAll(".eq-choice").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.c === c)));
          raceBtn.disabled = false;
        };
        box.querySelectorAll(".eq-choice").forEach((b) => b.addEventListener("click", () => choose(b.dataset.c)));
        raceBtn.addEventListener("click", () => race());
        onKey = (e) => {
          if (e.altKey || e.ctrlKey || e.metaKey || done) return;
          const k = e.key.toLowerCase();
          const c = { a: "A", 1: "A", arrowleft: "A", b: "B", 2: "B", arrowright: "B" }[k];
          if (c) { e.preventDefault(); choose(c); }
          else if (k === "enter" && choice && document.activeElement && !document.activeElement.closest(".btn-row")) { e.preventDefault(); race(); }
        };
        document.addEventListener("keydown", onKey);

        function race() {
          if (done || !choice) return;
          done = true;
          if (onKey) document.removeEventListener("keydown", onKey);
          onKey = null;
          if (stopAnim) stopAnim();
          stopAnim = null;
          raceBtn.disabled = true;
          box.querySelectorAll(".eq-choice").forEach((b) => (b.disabled = true));
          const max = Math.max(x.ra, x.rb);
          beakers[0].speed = x.ra / max; beakers[1].speed = x.rb / max;
          const slowTime = DATA.raceSeconds * x.ratio, endTime = Math.min(slowTime, DATA.raceSeconds + 2.5);
          let time = 0;
          const finishRace = () => {
            state.finished = true;
            redraw();
            const correct = choice === x.answer;
            results.push(correct);
            box.querySelectorAll(".eq-choice").forEach((b) => b.classList.add(b.dataset.c === x.answer ? "is-correct" : b.dataset.c === choice ? "is-wrong" : "is-faded"));
            const fb = box.querySelector(".ht-feedback");
            fb.innerHTML = correct ? `${SS.icon("check")}Correct! Beaker ${x.answer} wins.` : `${SS.icon("x")}Not quite: beaker ${x.answer} wins.`;
            fb.className = "ht-feedback pop " + (correct ? "right" : "wrong");
            if (window.SFX) (correct ? SFX.playCorrect() : SFX.playWrong());
            const ex = box.querySelector(".phys-explain");
            ex.innerHTML = explain(x).map((l, i) => (i === 0 ? `<p><strong>${esc(l)}</strong></p>` : `<p>${esc(l)}</p>`)).join("");
            ex.hidden = false; ex.classList.add("fade-in");
            const last = index === rounds.length - 1;
            box.querySelector(".ht-actions").innerHTML = `<button type="button" class="btn" data-act="next">${last ? "See results" : "Next round →"}</button>`;
            const next = box.querySelector('[data-act="next"]');
            next.addEventListener("click", () => { index++; if (last) finish(); else show(); });
            next.focus({ preventScroll: true });
          };
          if (SS.reducedMotion()) {
            for (const bk of beakers) { bk.p = Math.min(1, endTime / DATA.raceSeconds * bk.speed); bk.done = bk.p >= 1; }
            beakers[x.answer === "A" ? 0 : 1].place = 1; if (beakers[x.answer === "A" ? 1 : 0].done) beakers[x.answer === "A" ? 1 : 0].place = 2;
            finishRace();
            return;
          }
          stopAnim = SS.loop((dt) => {
            dt = Math.min(dt, 0.05);
            time += dt;
            for (const bk of beakers) if (!bk.done) { bk.p += (bk.speed * dt) / DATA.raceSeconds; if (bk.p >= 1) { bk.p = 1; bk.done = true; bk.place = beakers.filter((o) => o.place).length + 1; } }
            step(dt, true);
            redraw();
            if (time >= endTime) { stopAnim = null; finishRace(); return false; }
          });
        }
        box.querySelector(".eq-choice").focus({ preventScroll: true });
      }

      function finish() {
        stopAll();
        const correct = results.filter(Boolean).length;
        Kit.results(box, {
          game: "chemistry/rates", title: "Reaction Racer", score: correct, total: rounds.length, unit: "correct",
          message: message(correct, rounds.length),
          details: [VARIABLES.map((v) => `${LABEL[v]}: ${rounds.filter((x, i) => x.variable === v && results[i]).length}/${rounds.filter((x) => x.variable === v).length}`).join(" · ")],
          xp: xpFor(correct, window.SuperScienceXPConfig.minigames["chemistry/rates"]),
          onAgain: start,
        });
      }

      start();
      return stopAll;
    },
  });
})();
