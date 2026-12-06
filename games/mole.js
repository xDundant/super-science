/* Minigame (Chemistry signature): Mole Master (#games/chemistry/mole)
 * 10 timed questions with 4 numeric options: grams ⇄ moles, atoms of one element, and particles.
 * Tiers: easy (one step), medium (two steps), hard (particles). The working is shown after each answer, and a
 * small mass ⇄ moles ⇄ particles map lights up the route.
 * CONVENTIONS, DATA and SIMPLIFICATIONS: see games/data/mole.js. Molar masses come from the SAME formula parser
 * as Balance the Equation (games/balance.js) and the atomic-mass table; nothing is typed in by hand.
 */
(function () {
  const Kit = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameKit) || require("./kit.js");
  const DATA = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameData && window.SuperScience.gameData.mole) || require("./data/mole.js");
  const parse = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.chem && window.SuperScience.chem.parse) || require("./balance.js").parse;
  const NA = DATA.avogadro;

  /* ---------- Molar masses ---------- */
  const mass = (el) => { if (!(el in DATA.masses)) throw new Error(`No atomic mass for ${el}`); return Number(DATA.masses[el]); };
  const decimals = (el) => (DATA.masses[el].split(".")[1] || "").length;
  const molarMass = (f) => Object.entries(parse(f)).reduce((s, [el, k]) => s + k * mass(el), 0);
  const molarDecimals = (f) => Math.min(...Object.keys(parse(f)).map(decimals));
  const atomCount = (f) => Object.values(parse(f)).reduce((a, b) => a + b, 0);
  // Sum of the atomic masses with the subscripts IGNORED: the classic slip (H2O → 1.008 + 15.999)
  const flatMass = (f) => Object.keys(parse(f)).reduce((s, el) => s + mass(el), 0);
  const Mtext = (f) => `${Object.entries(parse(f)).map(([el, k]) => (k === 1 ? DATA.masses[el] : `${k} × ${DATA.masses[el]}`)).join(" + ")} = ${molarMass(f).toFixed(molarDecimals(f))} g/mol`;

  /* ---------- Numbers ---------- */
  const SUP = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
  const SUB = (f) => f.replace(/\d/g, (d) => "₀₁₂₃₄₅₆₇₈₉"[d]);
  const sigRound = (v, sf = 3) => Number(v.toPrecision(sf));
  function sci(v, sf = 3) {
    let e = Math.floor(Math.log10(Math.abs(v)));
    let m = Number((v / Math.pow(10, e)).toFixed(sf - 1));
    if (Math.abs(m) >= 10) { m /= 10; e += 1; }
    return `${m.toFixed(sf - 1)} × 10${String(e).split("").map((c) => SUP[c]).join("")}`;
  }
  const fmt = (v, sf = 3) => (Math.abs(v) >= 1000 || Math.abs(v) < 0.01 ? sci(v, sf) : v.toPrecision(sf));
  const word = (f) => (f === "NaCl" ? "formula units" : "molecules");

  /* ---------- Questions ---------- */
  const pick = (list, random) => list[Math.floor(random() * list.length)];
  // Compounds with an element appearing 2+ times (for "atoms of one element" questions)
  const multi = (f) => Object.entries(parse(f)).filter(([, k]) => k >= 2).map(([el]) => el);

  function build(kind, f, n0, el) {
    const M = molarMass(f), Mf = flatMass(f), c = el ? parse(f)[el] : 1, Ar = el ? mass(el) : 0, atoms = atomCount(f);
    const m = sigRound(n0 * M);                  // a mass given in a question (3 significant figures)
    const N = Number((n0 * NA).toPrecision(4));  // a particle number given in a question (4 significant figures)
    const q = { kind, f, el, n0 };
    switch (kind) {
      case "g2mol": Object.assign(q, { given: m, answer: m / M, unit: "mol", prompt: `How many moles are in ${m.toPrecision(3)} g of ${f}?`,
        wrong: [m * M, M / m, m / Mf, (m / M) * 10] }); break;
      case "mol2g": Object.assign(q, { given: n0, answer: n0 * M, unit: "g", prompt: `What is the mass of ${n0.toPrecision(3)} mol of ${f}?`,
        wrong: [n0 / M, M, n0 * Mf, (n0 * M) / 10] }); break;
      case "g2atomMol": Object.assign(q, { given: m, answer: (m / M) * c, unit: `mol of ${el} atoms`, prompt: `How many moles of ${el} atoms are in ${m.toPrecision(3)} g of ${f}?`,
        wrong: [m / M, m / M / c, m / Ar, (m * c) / Mf] }); break;
      case "mol2elemMass": Object.assign(q, { given: n0, answer: n0 * c * Ar, unit: `g of ${el}`, prompt: `What mass of ${el} is in ${n0.toPrecision(3)} mol of ${f}?`,
        wrong: [n0 * Ar, n0 * M, (n0 * Ar) / c, n0 * c * M] }); break;
      case "mol2particles": Object.assign(q, { given: n0, answer: n0 * NA, unit: word(f), prompt: `How many ${word(f)} are in ${n0.toPrecision(3)} mol of ${f}?`,
        wrong: [n0 / NA, n0 * NA * atoms, (n0 * NA) / 10, n0 * NA * 10] }); break;
      case "g2particles": Object.assign(q, { given: m, answer: (m / M) * NA, unit: word(f), prompt: `How many ${word(f)} are in ${m.toPrecision(3)} g of ${f}?`,
        wrong: [m * NA, (m / M) * NA * atoms, (M / m) * NA, (m / M) * NA * 10] }); break;
      case "particles2g": Object.assign(q, { given: N, answer: (N / NA) * M, unit: "g", prompt: `What is the mass of ${sci(N, 4)} ${word(f)} of ${f}?`,
        wrong: [N / NA, N / NA / M, (N / NA) * Mf, ((N / NA) * M) / 10] }); break;
      default: throw new Error("unknown kind " + kind);
    }
    return q;
  }

  // 4 options: the answer plus 3 tempting mistakes that are clearly different once shown to 3 significant figures
  function options(q, random) {
    const label = (v) => fmt(v);
    const ansLabel = label(q.answer), picks = [];
    const ok = (v) => Number.isFinite(v) && v > 0 && Math.abs(v - q.answer) / q.answer > 0.03 &&
      label(v) !== ansLabel && !picks.some((p) => label(p) === label(v) || Math.abs(p - v) / v < 0.03);
    for (const v of Kit.shuffle(q.wrong, random)) if (picks.length < 3 && ok(v)) picks.push(v);
    for (const k of [10, 0.1, 2, 0.5, 3, 1 / 3, 100, 0.01]) if (picks.length < 3 && ok(q.answer * k)) picks.push(q.answer * k);
    return Kit.shuffle([q.answer].concat(picks), random).map((v) => ({ value: v, label: label(v), correct: v === q.answer }));
  }

  function makeQuestions(random) {
    const qs = [];
    let lastF = null;
    DATA.tiers.forEach((tier, ti) => {
      const offset = Math.floor(random() * tier.kinds.length); // rotate through the kinds so each one appears
      for (let i = 0; i < tier.count; i++) {
        const kind = tier.kinds[(i + offset) % tier.kinds.length];
        const needsEl = kind === "g2atomMol" || kind === "mol2elemMass";
        const pool = DATA.compounds.filter((f) => f !== lastF && (!needsEl || multi(f).length));
        const f = pick(pool, random), el = needsEl ? pick(multi(f), random) : null;
        const q = build(kind, f, pick(DATA.amounts, random), el);
        q.tier = ti; q.options = options(q, random);
        qs.push(q); lastF = f;
      }
    });
    return qs;
  }

  /* ---------- Working ---------- */
  function working(q) {
    const f = SUB(q.f), M = molarMass(q.f), Ms = M.toFixed(molarDecimals(q.f)), c = q.el ? parse(q.f)[q.el] : 1;
    const lines = [`M(${f}) = ${Mtext(q.f)}`];
    const n = (v) => fmt(v);
    switch (q.kind) {
      case "g2mol": lines.push(`n = m ÷ M = ${q.given.toPrecision(3)} g ÷ ${Ms} g/mol = ${n(q.answer)} mol`); break;
      case "mol2g": lines.push(`m = n × M = ${q.given.toPrecision(3)} mol × ${Ms} g/mol = ${n(q.answer)} g`); break;
      case "g2atomMol": lines.push(`n(${f}) = ${q.given.toPrecision(3)} ÷ ${Ms} = ${n(q.given / M)} mol`, `Each ${f} has ${c} ${q.el} atoms, so n(${q.el}) = ${c} × ${n(q.given / M)} = ${n(q.answer)} mol`); break;
      case "mol2elemMass": lines.splice(0, 1, `Ar(${q.el}) = ${DATA.masses[q.el]} g/mol`);
        lines.push(`Each ${f} has ${c} ${q.el} atoms, so n(${q.el}) = ${c} × ${q.given.toPrecision(3)} = ${n(c * q.given)} mol`, `m(${q.el}) = n × Ar = ${n(c * q.given)} × ${DATA.masses[q.el]} = ${n(q.answer)} g`); break;
      case "mol2particles": lines.splice(0, 1); lines.push(`N = n × Nₐ = ${q.given.toPrecision(3)} × ${sci(NA, 4)} = ${n(q.answer)} ${word(q.f)}`); break;
      case "g2particles": lines.push(`n = ${q.given.toPrecision(3)} ÷ ${Ms} = ${n(q.given / M)} mol`, `N = n × Nₐ = ${n(q.given / M)} × ${sci(NA, 4)} = ${n(q.answer)} ${word(q.f)}`); break;
      case "particles2g": lines.push(`n = N ÷ Nₐ = ${sci(q.given, 4)} ÷ ${sci(NA, 4)} = ${n(q.given / NA)} mol`, `m = n × M = ${n(q.given / NA)} × ${Ms} = ${n(q.answer)} g`); break;
    }
    lines.push("Worked without rounding in between; the answer is rounded to 3 significant figures.");
    return lines;
  }
  // The route on the mass (0) ⇄ moles (1) ⇄ particles (2) map: arrows, or a loop on one box
  function route(q) {
    const c = q.el ? parse(q.f)[q.el] : 1;
    return {
      g2mol: [{ from: 0, to: 1, label: "÷ M" }],
      mol2g: [{ from: 1, to: 0, label: "× M" }],
      g2atomMol: [{ from: 0, to: 1, label: "÷ M" }, { loop: 1, label: `× ${c} ${q.el}` }],
      mol2elemMass: [{ loop: 1, label: `× ${c} ${q.el}` }, { from: 1, to: 0, label: `× Ar(${q.el})` }],
      mol2particles: [{ from: 1, to: 2, label: "× Nₐ" }],
      g2particles: [{ from: 0, to: 1, label: "÷ M" }, { from: 1, to: 2, label: "× Nₐ" }],
      particles2g: [{ from: 2, to: 1, label: "÷ Nₐ" }, { from: 1, to: 0, label: "× M" }],
    }[q.kind];
  }

  const xpFor = (correct, total, cfg) => correct * cfg.perCorrect + (correct === total && total > 0 ? cfg.perfectBonus : 0);
  function message(correct, total) {
    if (correct === total) return "Perfect! A true Mole Master";
    if (correct >= total * 0.7) return "Great work! Mass ÷ M = moles, moles × Nₐ = particles";
    if (correct >= total * 0.4) return "Getting there! Always go through moles in the middle";
    return "Tricky! Start with the molar mass: add up every atom";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { parse, mass, molarMass, molarDecimals, flatMass, atomCount, Mtext, sci, fmt, build, options, makeQuestions, working, route, xpFor, message, word };
  }
  if (typeof window === "undefined" || !window.SuperScience || !window.SuperScience.gameKit) return;

  /* ---------- On screen ---------- */
  const SS = window.SuperScience;
  const esc = SS.escapeHTML;
  const AMBER = "#FFB300", CYAN = "#4DD9FF", GREEN = "#2EE59D", MUTED = "#A9B4D6";
  const pretty = (s) => esc(s).replace(/([A-Z][a-z]?|\))(\d+)/g, "$1<sub>$2</sub>"); // H2O → H₂O, but not "0.500"

  SS.registerGame({
    id: "chemistry/mole",
    subject: "Chemistry",
    icon: "weight",
    title: "Mole Master",
    description: "Grams, moles and particles. 10 timed questions, working shown after each.",
    status: "live",
    maxScore: 10,

    render(root) {
      const box = document.createElement("div");
      box.className = "rh mo";
      root.appendChild(box);
      let qs = [], index = 0, results = [], stopTimer = null, stopAnim = null, onKey = null, unwatch = null;
      const stopAll = () => {
        if (stopTimer) stopTimer();
        if (stopAnim) stopAnim();
        if (onKey) document.removeEventListener("keydown", onKey);
        if (unwatch) unwatch();
        stopTimer = stopAnim = onKey = unwatch = null;
      };

      function start() { qs = makeQuestions(Kit.rng(Kit.newSeed())); index = 0; results = []; show(); }

      // mass ⇄ moles ⇄ particles; after answering, the route is drawn and a dot travels along it (t from 0 to 1)
      function drawMap(svg, q, t) {
        const { W, H, font } = SS.fit(svg, 0.42, 0.2);
        const xs = [0.17, 0.5, 0.83].map((k) => W * k), y = H * 0.62, bw = Math.min(W * 0.21, 140), bh = Math.min(48, H * 0.4);
        const R = route(q), start = R[0].from !== undefined ? R[0].from : R[0].loop, end = R[R.length - 1].to !== undefined ? R[R.length - 1].to : R[R.length - 1].loop;
        const names = [["Mass", "g"], ["Moles", "mol"], ["Particles", "count"]];
        names.forEach(([a, b], i) => {
          const col = i === end ? AMBER : i === start ? CYAN : MUTED;
          SS.svgEl("rect", { x: xs[i] - bw / 2, y: y - bh / 2, width: bw, height: bh, rx: 10, fill: "rgba(255,255,255,0.04)", stroke: col, "stroke-width": i === start || i === end ? 2 : 1 }, svg);
          const tx = SS.svgEl("text", { x: xs[i], y: y - 2, "text-anchor": "middle", fill: col, "font-size": font + 2, "font-weight": 800, "font-family": "system-ui, sans-serif" }, svg); tx.textContent = a;
          const ux = SS.svgEl("text", { x: xs[i], y: y + font + 2, "text-anchor": "middle", fill: MUTED, "font-size": font, "font-family": "system-ui, sans-serif" }, svg); ux.textContent = `(${b})`;
        });
        if (t === null) return;
        // the route, one leg at a time
        const legs = R.length, pts = [];
        R.forEach((leg, k) => {
          const shown = Math.max(0, Math.min(1, t * legs - k));
          if (shown <= 0) return;
          let d, lx, ly;
          if (leg.loop !== undefined) {
            const x = xs[leg.loop], top = y - bh / 2;
            d = `M${x - 18},${top} C${x - 30},${top - 34} ${x + 30},${top - 34} ${x + 18},${top}`;
            lx = x; ly = top - 30;
          } else {
            const dir = Math.sign(leg.to - leg.from), x1 = xs[leg.from] + (dir * bw) / 2 + dir * 4, x2 = xs[leg.to] - (dir * bw) / 2 - dir * 4;
            d = `M${x1},${y} L${x2},${y}`;
            lx = (x1 + x2) / 2; ly = y - bh / 2 - 8;
            pts.push([x1 + (x2 - x1) * shown, y]);
          }
          SS.svgEl("path", { d, fill: "none", stroke: GREEN, "stroke-width": 2.5, "marker-end": "", opacity: Math.min(1, shown * 2).toFixed(2) }, svg);
          const lab = SS.svgEl("text", { x: lx, y: ly, "text-anchor": "middle", fill: GREEN, "font-size": font + 1, "font-weight": 800, "font-family": "system-ui, sans-serif", opacity: Math.min(1, shown * 2).toFixed(2) }, svg);
          lab.textContent = leg.label;
        });
        if (pts.length && t < 1) { const [px, py] = pts[pts.length - 1]; SS.svgEl("circle", { cx: px, cy: py, r: 5, fill: AMBER, stroke: "#fff", "stroke-width": 1.5 }, svg); }
      }

      function show() {
        stopAll();
        const q = qs[index], tier = DATA.tiers[q.tier], correctSoFar = results.filter(Boolean).length;
        box.innerHTML = `
          <div class="q3-top">
            <span class="q3-tier"><i class="tier-dot tier-dot--${tier.dot}" aria-hidden="true"></i>${esc(tier.name)}</span>
            <span class="q3-count">Question ${index + 1} of ${qs.length} · ${SS.icon("check")}${correctSoFar}</span>
          </div>
          <div class="q3-timer" role="timer" aria-label="${tier.seconds} second timer"><span class="q3-timer-fill"></span></div>
          <p class="game-prompt mo-prompt"><b>${pretty(q.prompt)}</b></p>
          <p class="note mo-data">Atomic masses: ${Object.keys(parse(q.f)).map((el) => `${el} ${DATA.masses[el]}`).join(", ")} g/mol${/particles|formula|molecules/.test(q.unit) || q.kind === "particles2g" ? ` · Nₐ = ${sci(NA, 4)} mol⁻¹` : ""}</p>
          <div class="graph-wrap rh-stage"><svg class="rh-svg" role="img" aria-label="Map: mass, moles and particles"></svg></div>
          <div class="uc-options" role="group" aria-label="Answers">
            ${q.options.map((o, i) => `<button type="button" class="rh-option uc-option" data-i="${i}" aria-keyshortcuts="${i + 1}"><span class="uc-key" aria-hidden="true">${i + 1}</span><span class="mo-val">${esc(o.label)} <small>${esc(q.unit)}</small></span></button>`).join("")}
          </div>
          <p class="q3-feedback" aria-live="assertive"></p>
          <div class="rh-explain" hidden></div>
          <div class="btn-row"></div>`;
        const svg = box.querySelector(".rh-svg");
        let t = null;
        drawMap(svg, q, null);
        unwatch = SS.watchWidth(svg.parentElement, () => drawMap(svg, q, t));
        const fill = box.querySelector(".q3-timer-fill"), startedAt = performance.now(), limit = tier.seconds * 1000;
        let done = false;

        function answer(i) {
          if (done) return;
          done = true;
          stopAll();
          unwatch = SS.watchWidth(svg.parentElement, () => drawMap(svg, q, t));
          const correct = i !== null && q.options[i].correct, right = q.options.find((o) => o.correct).label;
          results.push(correct);
          box.querySelectorAll(".uc-option").forEach((b) => {
            b.disabled = true;
            const o = q.options[+b.dataset.i];
            b.classList.add(o.correct ? "is-correct" : +b.dataset.i === i ? "is-wrong" : "is-faded");
          });
          const fb = box.querySelector(".q3-feedback");
          fb.innerHTML = correct ? `${SS.icon("check")}Correct!` : i === null ? `${SS.icon("alarm-clock")}Time's up! It's ${esc(right)} ${esc(q.unit)}.` : `${SS.icon("x")}Not quite. It's ${esc(right)} ${esc(q.unit)}.`;
          fb.className = "q3-feedback pop " + (correct ? "right" : "wrong");
          if (window.SFX) (correct ? SFX.playCorrect() : SFX.playWrong());
          const lines = working(q), ex = box.querySelector(".rh-explain");
          ex.innerHTML = `<p class="rh-maths">${esc(lines[0])}</p>${lines.slice(1).map((l) => `<p class="rh-step">${esc(l)}</p>`).join("")}`;
          ex.hidden = false; ex.classList.add("fade-in");
          t = 0;
          const dur = SS.reducedMotion() ? 0.01 : 0.6 * route(q).length;
          stopAnim = SS.loop((dt) => { t = Math.min(1, t + dt / dur); drawMap(svg, q, t); if (t >= 1) { stopAnim = null; return false; } });
          const last = index === qs.length - 1;
          box.querySelector(".btn-row").innerHTML = `<button type="button" class="btn" data-act="next">${last ? "See results" : "Next →"}</button>`;
          const next = box.querySelector('[data-act="next"]');
          next.addEventListener("click", () => { index++; if (last) finish(); else show(); });
          next.focus({ preventScroll: true });
        }

        box.querySelectorAll(".uc-option").forEach((b) => b.addEventListener("click", () => answer(+b.dataset.i)));
        onKey = (e) => {
          if (e.altKey || e.ctrlKey || e.metaKey) return;
          const k = Number(e.key);
          if (k >= 1 && k <= q.options.length) { e.preventDefault(); answer(k - 1); }
        };
        document.addEventListener("keydown", onKey);
        stopTimer = SS.loop(() => {
          const left = Math.max(0, limit - (performance.now() - startedAt));
          fill.style.transform = `scaleX(${(left / limit).toFixed(4)})`;
          fill.classList.toggle("hurry", left < 5000);
          if (left <= 0) { stopTimer = null; answer(null); return false; }
        });
        box.querySelector(".uc-option").focus({ preventScroll: true });
      }

      function finish() {
        stopAll();
        const correct = results.filter(Boolean).length;
        const byTier = DATA.tiers.map((t, i) => `${t.name.split(":")[0]} ${qs.filter((q, k) => q.tier === i && results[k]).length}/${t.count}`).join(" · ");
        Kit.results(box, {
          game: "chemistry/mole", title: "Mole Master", score: correct, total: qs.length, unit: "correct",
          message: message(correct, qs.length),
          details: [byTier],
          xp: xpFor(correct, qs.length, window.SuperScienceXPConfig.minigames["chemistry/mole"]),
          onAgain: start,
        });
      }

      start();
      return stopAll;
    },
  });
})();
