/* Minigame (Biology signature): Osmosis Challenge (#games/biology/osmosis)
 * A cell sits in a solution. Round type A: given the inside and outside solute concentrations, predict where water
 * moves (in, out, no net movement) and what happens to the cell. Round type B: slide the outside concentration to
 * make the solution isotonic. 8 rounds mixing animal and plant cells; the cell's size animates smoothly.
 * CONVENTIONS and the SIMPLIFIED volume model: see games/data/osmosis.js.
 */
(function () {
  const W8 = typeof window !== "undefined" && window.SuperScience;
  const Kit = (W8 && W8.gameKit) || require("./kit.js");
  const DATA = (W8 && W8.gameData && W8.gameData.osmosis) || require("./data/osmosis.js");

  const EPS = 1e-9;
  // Where water goes: "in" (outside is more dilute), "out" (outside is more concentrated) or "none" (isotonic)
  const direction = (inside, outside) => (Math.abs(inside - outside) < EPS ? "none" : outside < inside ? "in" : "out");

  // The cell's final size (× its starting volume) and what happened to it
  function result(cell, inside, outside) {
    const dir = direction(inside, outside);
    const ideal = outside <= EPS ? Infinity : inside / outside;   // ideal osmometer: volume ∝ 1 / concentration
    if (dir === "none") return { dir, volume: 1, outcome: "same", burst: false };
    if (cell === "animal") {
      if (dir === "in") { const burst = ideal >= DATA.burstAt - EPS; return { dir, volume: burst ? DATA.burstAt : ideal, outcome: "burst", burst }; }
      return { dir, volume: Math.max(DATA.minShown, ideal), outcome: "shrinks", burst: false };
    }
    // plant: the wall holds it in, so it can never burst
    if (dir === "in") return { dir, volume: Math.min(DATA.wallMax, ideal), outcome: "turgid", burst: false };
    return { dir, volume: Math.max(DATA.minShown, ideal), outcome: "plasmolysed", burst: false };
  }

  const r2 = (v) => Math.round(v * 100) / 100;
  // 8 rounds: 5 predict + 3 isotonic, 4 animal + 4 plant, every water direction in the predict rounds
  function makeRounds(random) {
    const pick = (arr) => arr[Math.floor(random() * arr.length)];
    const S = DATA.outside, outs = []; for (let v = S.min; v <= S.max + EPS; v += S.step) outs.push(r2(v));
    for (;;) {
      const types = Kit.shuffle([...Array(DATA.rounds.predict).fill("predict"), ...Array(DATA.rounds.isotonic).fill("isotonic")], random);
      const cells = Kit.shuffle(["animal", "animal", "animal", "animal", "plant", "plant", "plant", "plant"], random);
      const dirs = Kit.shuffle(["in", "out", "none", pick(["in", "out"]), pick(["in", "out"])], random);
      let d = 0;
      const rounds = types.map((type, i) => {
        const inside = pick(DATA.inside);
        if (type === "isotonic") {
          let start; do { start = pick(outs); } while (Math.abs(start - inside) < 0.15);
          return { type, cell: cells[i], inside, start };
        }
        const dir = dirs[d++];
        const choices = outs.filter((o) => direction(inside, o) === dir && (dir === "none" || Math.abs(o - inside) >= 0.1 - EPS));
        return { type, cell: cells[i], inside, outside: pick(choices) };
      });
      const keys = rounds.map((r) => [r.type, r.cell, r.inside, r.outside].join());
      if (new Set(keys).size === rounds.length) return rounds;
    }
  }

  const DIRS = [
    { id: "in", label: "Into the cell", icon: "arrow-right" },
    { id: "out", label: "Out of the cell", icon: "arrow-left" },
    { id: "none", label: "No net movement", icon: "equal" },
  ];
  const fmt = (c) => c.toFixed(2);
  function explain(round, inside, outside, cell) {
    const r = result(cell, inside, outside), d = r.dir;
    const first = d === "none" ? `Inside and outside are both ${fmt(inside)} mol/dm³: isotonic, so water moves in and out equally.`
      : `Outside (${fmt(outside)}) is ${d === "in" ? "lower" : "higher"} than inside (${fmt(inside)}): water moves ${d === "in" ? "into" : "out of"} the cell, towards the higher solute concentration.`;
    const second = {
      burst: r.burst ? `An animal cell has no wall, so it swells until the membrane bursts.` : `An animal cell has no wall, so it swells (to about ${r.volume.toFixed(2)}× its volume here); in more dilute water it would burst.`,
      shrinks: `The animal cell loses water and shrinks (to about ${r.volume.toFixed(2)}× its volume in this model).`,
      turgid: "The plant cell swells until it presses against its strong cell wall: turgid. The wall stops it bursting.",
      plasmolysed: "The plant cell loses water: its membrane and contents shrink away from the wall (plasmolysis). The wall keeps its shape.",
      same: cell === "plant" ? "No net change. (A plant cell like this is flaccid: not pushing on its wall.)" : "No net change in size.",
    }[r.outcome];
    return [first, second];
  }
  const xpFor = (correct, cfg) => correct * cfg.perCorrect;
  function message(correct, total) {
    if (correct === total) return "Perfect! Water always heads for the saltier side";
    if (correct >= total * 0.7) return "Great osmosis! Walls make all the difference";
    if (correct >= total * 0.4) return "Getting there! Compare the concentrations first";
    return "Tricky! Water moves towards the higher solute concentration";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { direction, result, makeRounds, explain, xpFor, message, DIRS };
  }
  if (!W8 || !W8.gameKit) return;

  /* ---------- On screen ---------- */
  const SS = window.SuperScience;
  const esc = SS.escapeHTML;
  const WATER = "#4DD9FF", SOLUTE = "#FFB300", GREEN = "#2EE59D", CELL_A = "#FF8FA3", CELL_P = "#59C36A", WALL = "#C9A66B", MUTED = "#A9B4D6";

  SS.registerGame({
    id: "biology/osmosis",
    subject: "Biology",
    icon: "droplets",
    title: "Osmosis Challenge",
    description: "Predict where water moves, or make the solution isotonic. Animal and plant cells, 8 rounds.",
    status: "live",
    maxScore: DATA.rounds.predict + DATA.rounds.isotonic,

    render(root) {
      const box = document.createElement("div");
      box.className = "ht os";
      root.appendChild(box);
      let rounds = [], index = 0, results = [], stopAnim = null, unwatch = null, onKey = null;
      const stopAll = () => {
        if (stopAnim) stopAnim();
        if (unwatch) unwatch();
        if (onKey) document.removeEventListener("keydown", onKey);
        stopAnim = unwatch = onKey = null;
      };
      function start() { rounds = makeRounds(Kit.rng(Kit.newSeed())); index = 0; results = []; show(); }

      function show() {
        stopAll();
        const R = rounds[index], correctSoFar = results.filter(Boolean).length;
        const plant = R.cell === "plant";
        let outside = R.type === "isotonic" ? R.start : R.outside, vol = 1, flow = null, phase = 0, burstK = 0, done = false;
        let pickDir = null, pickOut = null;
        const spots = Kit.rng(17 + index);
        const dots = Array.from({ length: 90 }, () => [spots(), spots()]);
        box.innerHTML = `
          <div class="game-progress"><span>Round ${index + 1} of ${rounds.length}</span><span>${SS.icon("check")}${correctSoFar}</span></div>
          <p class="pr-title">${R.type === "isotonic" ? "Make it isotonic" : "Where does the water go?"} (${plant ? "plant cell" : "animal cell"})</p>
          <p class="note ht-tip">Solute concentrations in mol/dm³. Water crosses the membrane; the solute can't. Simplified model of the cell's size.</p>
          <div class="graph-wrap ht-stage"><svg class="ht-svg os-svg" role="img"></svg></div>
          <div class="os-conc"><span class="os-in">Inside the cell: <b>${R.inside.toFixed(2)}</b></span><span class="os-out">Outside: <b class="os-out-v">${outside.toFixed(2)}</b></span></div>
          <div class="os-ask"></div>
          <p class="ht-feedback" aria-live="polite"></p>
          <div class="phys-explain" hidden></div>
          <div class="btn-row ht-actions"></div>`;
        const svg = box.querySelector(".os-svg");

        function draw() {
          const { W, H, font } = SS.fit(svg, 0.62, 0.36);
          const cx = W / 2, cy = H / 2, base = Math.min(W, H) * 0.24;
          // the solution, with solute dots (more dots = more concentrated)
          SS.svgEl("rect", { x: 0, y: 0, width: W, height: H, rx: 12, fill: "rgba(77,217,255,0.10)" }, svg);
          const nOut = Math.round(outside * 90);
          for (let i = 0; i < nOut; i++) {
            const [u, v] = dots[i], x = u * W, y = v * H;
            if (Math.hypot(x - cx, y - cy) < base * 1.45 || y < font * 2.2 || y > H - font * 2) continue; // keep the labels clear
            SS.svgEl("circle", { cx: x, cy: y, r: 2.6, fill: SOLUTE, opacity: 0.85 }, svg);
          }
          const s = Math.sqrt(vol); // drawing area ∝ volume
          if (plant) {
            const ww = base * 2.1 * (vol > 1 ? Math.sqrt(vol) : 1), wh = base * 1.7 * (vol > 1 ? Math.sqrt(vol) : 1);
            SS.svgEl("rect", { x: cx - ww / 2, y: cy - wh / 2, width: ww, height: wh, rx: 10, fill: "none", stroke: WALL, "stroke-width": 6 }, svg);
            const pw = Math.min(ww - 8, (base * 2.1 - 8) * s), ph = Math.min(wh - 8, (base * 1.7 - 8) * s);
            SS.svgEl("rect", { x: cx - pw / 2, y: cy - ph / 2, width: pw, height: ph, rx: Math.min(pw, ph) * 0.3, fill: "rgba(89,195,106,0.35)", stroke: CELL_P, "stroke-width": 2.5 }, svg);
            for (let k = 0; k < 5; k++) SS.svgEl("ellipse", { cx: cx - pw * 0.3 + (k % 3) * pw * 0.3, cy: cy - ph * 0.22 + Math.floor(k / 3) * ph * 0.44, rx: Math.max(3, pw * 0.07), ry: Math.max(2, ph * 0.06), fill: "#2E8B3E" }, svg);
          } else if (burstK > 0) {
            for (let k = 0; k < 9; k++) {
              const a = (k / 9) * Math.PI * 2, d = base * s * (1 + burstK * 0.5);
              SS.svgEl("path", { d: `M${cx + Math.cos(a) * d},${cy + Math.sin(a) * d} A${d},${d} 0 0 1 ${cx + Math.cos(a + 0.45) * d},${cy + Math.sin(a + 0.45) * d}`, fill: "none", stroke: CELL_A, "stroke-width": 3, opacity: 1 - burstK * 0.4 }, svg);
            }
            const t = SS.svgEl("text", { x: cx, y: cy + font * 0.4, fill: "#fff", "font-size": font * 1.3, "font-weight": 800, "text-anchor": "middle", "font-family": "system-ui, sans-serif" }, svg);
            t.textContent = "Burst!";
          } else {
            const rr = base * s;
            const pts = []; for (let k = 0; k <= 40; k++) { const a = (k / 40) * Math.PI * 2, wob = vol < 0.9 ? 1 + 0.08 * Math.sin(a * 9) : 1; pts.push([cx + Math.cos(a) * rr * wob, cy + Math.sin(a) * rr * wob * 0.92]); }
            SS.svgEl("path", { d: SS.pathD(pts) + "Z", fill: "rgba(255,143,163,0.35)", stroke: CELL_A, "stroke-width": 2.5 }, svg);
            SS.svgEl("circle", { cx: cx + rr * 0.2, cy: cy - rr * 0.1, r: rr * 0.25, fill: "rgba(160,60,90,0.8)" }, svg);
          }
          // solute inside the cell
          if (burstK === 0) {
            const nIn = Math.round(R.inside * 90 / Math.max(vol, 0.35) * 0.35);
            for (let i = 0; i < nIn; i++) { const [u, v] = dots[89 - i]; const a = u * Math.PI * 2, d = Math.sqrt(v) * base * s * (plant ? 0.75 : 0.7); SS.svgEl("circle", { cx: cx + Math.cos(a) * d, cy: cy + Math.sin(a) * d * 0.8, r: 2.4, fill: SOLUTE }, svg); }
          }
          // water arrows during the animation
          if (flow && flow !== "none" && phase > 0 && phase < 1) {
            for (let k = 0; k < 8; k++) {
              const a = (k / 8) * Math.PI * 2 + 0.2, f = (phase * 3 + k * 0.13) % 1, inward = flow === "in";
              const d0 = base * 2.1, d1 = base * 0.9, d = inward ? d0 + (d1 - d0) * f : d1 + (d0 - d1) * f;
              SS.svgEl("circle", { cx: cx + Math.cos(a) * d, cy: cy + Math.sin(a) * d * 0.8, r: 4, fill: WATER, opacity: 0.9 }, svg);
            }
          }
          const lab = (txt, x, y, c, anchor) => { const t = SS.svgEl("text", { x, y, fill: c, "font-size": font, "font-weight": 800, "text-anchor": anchor, "font-family": "system-ui, sans-serif" }, svg); t.textContent = txt; };
          lab(plant ? "plant cell" : "animal cell", 10, font + 6, plant ? CELL_P : CELL_A, "start");
          lab(`size ${vol.toFixed(2)}×`, W - 10, font + 6, MUTED, "end");
          SS.svgEl("circle", { cx: 14, cy: H - 12, r: 3, fill: SOLUTE }, svg);
          lab("solute", 22, H - 8, MUTED, "start");
          svg.setAttribute("aria-label", `${plant ? "Plant" : "Animal"} cell, inside ${R.inside.toFixed(2)}, outside ${outside.toFixed(2)} mol/dm³, size ${vol.toFixed(2)} times`);
        }
        draw();
        unwatch = SS.watchWidth(svg.parentElement, draw);

        const ask = box.querySelector(".os-ask");
        if (R.type === "predict") {
          ask.innerHTML = `
            <p class="game-prompt">1. Where does the water move?</p>
            <div class="eq-choices os-dirs" role="radiogroup" aria-label="Water movement">${DIRS.map((d, i) => `<button type="button" class="rh-option eq-choice" role="radio" aria-checked="false" data-d="${d.id}" aria-keyshortcuts="${i + 1}">${SS.icon(d.icon)}${d.label}</button>`).join("")}</div>
            <p class="game-prompt">2. What happens to the ${plant ? "plant" : "animal"} cell?</p>
            <div class="os-outs" role="radiogroup" aria-label="What happens">${DATA.outcomes.map((o) => `<button type="button" class="rh-option os-out-opt" role="radio" aria-checked="false" data-o="${o.id}">${esc(o.label)}</button>`).join("")}</div>`;
        } else {
          ask.innerHTML = `<p class="game-prompt">Slide the outside concentration until there is no net movement of water.</p><div class="os-slider"></div>`;
          const sl = Kit.nudgeSlider(ask.querySelector(".os-slider"), { id: "os-c", label: "Outside", min: DATA.outside.min, max: DATA.outside.max, step: DATA.outside.step, value: outside, format: (v) => Number(v).toFixed(2) + " mol/dm³", accent: "cyan" });
          sl.input.addEventListener("input", () => { if (done) return; outside = r2(Number(sl.input.value)); box.querySelector(".os-out-v").textContent = outside.toFixed(2); draw(); });
          R.slider = sl;
        }
        const actions = box.querySelector(".ht-actions");
        actions.innerHTML = `<button type="button" class="btn btn-launch" data-act="check"${R.type === "predict" ? " disabled" : ""}>${SS.icon("eye")}Check</button>`;
        const checkBtn = actions.querySelector('[data-act="check"]');
        const sync = () => {
          box.querySelectorAll("[data-d]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.d === pickDir)));
          box.querySelectorAll("[data-o]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.o === pickOut)));
          if (R.type === "predict") checkBtn.disabled = !(pickDir && pickOut);
        };
        box.querySelectorAll("[data-d]").forEach((b) => b.addEventListener("click", () => { if (!done) { pickDir = b.dataset.d; sync(); } }));
        box.querySelectorAll("[data-o]").forEach((b) => b.addEventListener("click", () => { if (!done) { pickOut = b.dataset.o; sync(); } }));
        onKey = (e) => {
          if (done || R.type !== "predict" || e.altKey || e.ctrlKey || e.metaKey) return;
          const d = { 1: "in", 2: "out", 3: "none" }[e.key];
          if (d) { e.preventDefault(); pickDir = d; sync(); }
        };
        document.addEventListener("keydown", onKey);

        function check() {
          if (done) return;
          done = true;
          checkBtn.disabled = true;
          if (R.slider) { R.slider.input.disabled = true; R.slider.buttons.forEach((b) => (b.disabled = true)); }
          const res = result(R.cell, R.inside, outside);
          let correct;
          if (R.type === "predict") {
            correct = pickDir === res.dir && pickOut === res.outcome;
            box.querySelectorAll("[data-d]").forEach((b) => { b.disabled = true; b.classList.add(b.dataset.d === res.dir ? "is-correct" : b.dataset.d === pickDir ? "is-wrong" : "is-faded"); });
            box.querySelectorAll("[data-o]").forEach((b) => { b.disabled = true; b.classList.add(b.dataset.o === res.outcome ? "is-correct" : b.dataset.o === pickOut ? "is-wrong" : "is-faded"); });
          } else correct = res.dir === "none";
          results.push(correct);
          const fb = box.querySelector(".ht-feedback");
          fb.innerHTML = correct ? `${SS.icon("check")}Correct!` : R.type === "isotonic" ? `${SS.icon("x")}Not isotonic: ${outside.toFixed(2)} vs ${R.inside.toFixed(2)} inside. It needed ${R.inside.toFixed(2)}.` : `${SS.icon("x")}Not quite.`;
          fb.className = "ht-feedback pop " + (correct ? "right" : "wrong");
          if (window.SFX) (correct ? SFX.playCorrect() : SFX.playWrong());
          const ex = box.querySelector(".phys-explain");
          ex.innerHTML = explain(R, R.inside, outside, R.cell).map((l, i) => (i === 0 ? `<p><strong>${esc(l)}</strong></p>` : `<p>${esc(l)}</p>`)).join("");
          ex.hidden = false; ex.classList.add("fade-in");
          // animate the volume (and a burst) smoothly
          flow = res.dir;
          const target = res.volume, dur = SS.reducedMotion() ? 0.01 : 2.2;
          let t = 0;
          stopAnim = SS.loop((dt) => {
            t = Math.min(1, t + dt / dur); phase = t;
            const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
            vol = 1 + (target - 1) * e;
            if (res.burst && t >= 1) burstK = 1;
            draw();
            if (t >= 1) { stopAnim = null; return false; }
          });
          const last = index === rounds.length - 1;
          actions.innerHTML = `<button type="button" class="btn" data-act="next">${last ? "See results" : "Next round →"}</button>`;
          const next = actions.querySelector('[data-act="next"]');
          next.addEventListener("click", () => { index++; if (last) finish(); else show(); });
          next.focus({ preventScroll: true });
        }
        checkBtn.addEventListener("click", check);
      }

      function finish() {
        stopAll();
        const correct = results.filter(Boolean).length;
        Kit.results(box, {
          game: "biology/osmosis", title: "Osmosis Challenge", score: correct, total: rounds.length, unit: "correct",
          message: message(correct, rounds.length),
          details: [["animal", "plant"].map((c) => `${c === "animal" ? "Animal" : "Plant"} cells: ${rounds.filter((r, i) => r.cell === c && results[i]).length}/${rounds.filter((r) => r.cell === c).length}`).join(" · ")],
          xp: xpFor(correct, window.SuperScienceXPConfig.minigames["biology/osmosis"]),
          onAgain: start,
        });
      }

      start();
      return stopAll;
    },
  });
})();
