/* Minigame (Chemistry signature): Trend Tapper (#games/chemistry/trends)
 * A periodic table of elements 1–36. 3 or 4 elements are highlighted: tap the one with the largest atomic radius,
 * highest electronegativity, lowest first ionisation energy, ... Tiers: across a period, down a group, mixed.
 * DATA, SOURCES and CONVENTIONS: see games/data/trends.js.
 * Every answer is COMPUTED from the data. A set of elements is only used when
 *   1. the right answer beats the runner-up by at least 3 % (no ties or near-ties), and
 *   2. the data agrees with the trend being taught, for the answer AND for every pair of highlighted elements in
 *      the same period or group (e.g. Ga's first ionisation energy is slightly above Al's, and O's is below N's:
 *      sets containing such a pair are skipped, so the explanation never contradicts the numbers shown).
 */
(function () {
  const Kit = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameKit) || require("./kit.js");
  const DATA = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameData && window.SuperScience.gameData.trends) || require("./data/trends.js");

  // down: +1 if the property increases down a group; across: +1 if it increases left → right across a period
  const PROPS = {
    r: { name: "atomic radius", unit: "pm", high: "largest", low: "smallest", down: +1, across: -1, fmt: (v) => `${v} pm` },
    en: { name: "electronegativity", unit: "", high: "highest", low: "lowest", down: -1, across: +1, fmt: (v) => v.toFixed(2) },
    ie: { name: "first ionisation energy", unit: "kJ/mol", high: "highest", low: "lowest", down: -1, across: +1, fmt: (v) => `${Math.round(v)} kJ/mol` },
  };
  const MAIN = [1, 2, 13, 14, 15, 16, 17, 18];
  const col = (el) => (el.group <= 2 ? el.group : el.group - 10); // position among the main-group columns (1–8)
  const bySym = Object.fromEntries(DATA.elements.map((e) => [e.sym, e]));
  // Which elements can be asked about for a property
  const eligible = (prop, el) => el.Z >= 3 && MAIN.includes(el.group) && el[prop] !== null && !(prop !== "ie" && el.group === 18);

  // The right answer for a set, or null if the set isn't fair (near-tie, or the data goes against the trend)
  function judge(q) {
    const P = PROPS[q.prop], s = q.dir === "high" ? 1 : -1;
    const sorted = q.set.slice().sort((a, b) => s * (b[q.prop] - a[q.prop]));
    const best = sorted[0], second = sorted[1];
    if (Math.abs(best[q.prop] - second[q.prop]) < DATA.margin * Math.abs(best[q.prop])) return null;
    // both trends must point at it: nobody else is further in the direction the property grows
    for (const x of q.set) {
      if (x === best) continue;
      if (s * P.down * (best.period - x.period) < 0) return null;
      if (s * P.across * (col(best) - col(x)) < 0) return null;
    }
    // and every pair in the same period or group must follow the trend too (so no shown value contradicts it)
    if (!trendConsistent(q.set, q.prop)) return null;
    return best;
  }

  function trendConsistent(set, prop) {
    const P = PROPS[prop];
    for (const x of set) for (const y of set) {
      if (x === y) continue;
      if (x.period === y.period && col(x) < col(y) && !(P.across * (y[prop] - x[prop]) > 0)) return false;
      if (x.group === y.group && x.period < y.period && !(P.down * (y[prop] - x[prop]) > 0)) return false;
    }
    return true;
  }

  function makeQuestion(tier, prop, dir, random) {
    const pool = DATA.elements.filter((e) => eligible(prop, e));
    for (let tries = 0; tries < 500; tries++) {
      let set;
      if (tier === "period") {
        const p = 2 + Math.floor(random() * 3);
        const row = pool.filter((e) => e.period === p);
        set = Kit.shuffle(row, random).slice(0, 3 + Math.floor(random() * 2));
      } else if (tier === "group") {
        const groups = MAIN.filter((g) => pool.filter((e) => e.group === g).length >= 3);
        const g = groups[Math.floor(random() * groups.length)];
        set = pool.filter((e) => e.group === g);
      } else {
        set = Kit.shuffle(pool, random).slice(0, 3 + Math.floor(random() * 2));
        if (new Set(set.map((e) => e.period)).size < 2 || new Set(set.map((e) => e.group)).size < 2) continue;
      }
      if (set.length < 3) continue;
      const q = { tier, prop, dir, set: set.slice().sort((a, b) => a.Z - b.Z) };
      const ans = judge(q);
      if (ans) return Object.assign(q, { answer: ans });
    }
    throw new Error(`no fair ${tier} question for ${prop} ${dir}`);
  }

  function makeQuestions(random) {
    const qs = [], seen = new Set(), props = Object.keys(PROPS);
    let k = Math.floor(random() * props.length);
    DATA.tiers.forEach((tier, ti) => {
      for (let i = 0; i < tier.count; i++) {
        let q;
        do {
          const prop = props[k % props.length];
          q = makeQuestion(tier.id, prop, random() < 0.6 ? "high" : "low", random);
        } while (seen.has(q.prop + q.dir + q.set.map((e) => e.sym).join()));
        k++;
        seen.add(q.prop + q.dir + q.set.map((e) => e.sym).join());
        q.tierIndex = ti;
        qs.push(q);
      }
    });
    return qs;
  }

  const questionText = (q) => `Tap the element with the ${PROPS[q.prop][q.dir]} ${PROPS[q.prop].name}.`;
  const REASON = {
    r: {
      across: "Across a period, protons are added but the new electrons go into the same shell, so the nucleus pulls the electrons in tighter: atoms get smaller.",
      down: "Down a group, each element has one more electron shell, so atoms get bigger.",
    },
    en: {
      across: "Across a period, the nuclear charge rises while shielding stays about the same, so atoms pull bonding electrons harder: electronegativity rises.",
      down: "Down a group, bonding electrons sit further from the nucleus and are better shielded, so electronegativity falls.",
    },
    ie: {
      across: "Across a period, the nuclear charge rises while the outer electron stays in the same shell, so it is harder to remove: ionisation energy rises (with small dips, such as B after Be and O after N).",
      down: "Down a group, the outer electron is further from the nucleus and more shielded, so it is easier to remove: ionisation energy falls.",
    },
  };
  function explain(q) {
    const P = PROPS[q.prop], s = q.dir === "high" ? 1 : -1, a = q.answer;
    const values = q.set.slice().sort((x, y) => s * (y[q.prop] - x[q.prop])).map((e) => `${e.sym} ${P.fmt(e[q.prop])}`).join(" · ");
    const lines = [values];
    if (q.tier === "period") lines.push(REASON[q.prop].across);
    else if (q.tier === "group") lines.push(REASON[q.prop].down);
    else {
      const v = s * P.down > 0 ? "down" : "up", h = s * P.across > 0 ? "right" : "left";
      lines.push(`No other highlighted element is further ${v} or further ${h} than ${a.name}, so both trends point to it.`, REASON[q.prop].down, REASON[q.prop].across);
    }
    return lines;
  }
  const xpFor = (correct, cfg) => correct * cfg.perCorrect;
  function message(correct, total) {
    if (correct === total) return "Perfect! The periodic table has no secrets from you";
    if (correct >= total * 0.7) return "Great tapping! Shells down, nuclear charge across";
    if (correct >= total * 0.4) return "Getting there! Radius grows down and left; the others grow up and right";
    return "Tricky! Start with one rule: atoms get bigger going down";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { PROPS, MAIN, col, bySym, eligible, judge, trendConsistent, makeQuestion, makeQuestions, questionText, explain, xpFor, message };
  }
  if (typeof window === "undefined" || !window.SuperScience || !window.SuperScience.gameKit) return;

  /* ---------- On screen ---------- */
  const SS = window.SuperScience;
  const esc = SS.escapeHTML;
  const AMBER = "#FFB300", GREEN = "#2EE59D", RED = "#FF4D5E", MUTED = "#A9B4D6", VIOLET = "#B388FF";

  SS.registerGame({
    id: "chemistry/trends",
    subject: "Chemistry",
    icon: "grid-3x3",
    title: "Trend Tapper",
    description: "Radius, electronegativity and ionisation energy on a periodic table of elements 1–36.",
    status: "live",
    maxScore: 10,

    render(root) {
      const box = document.createElement("div");
      box.className = "rh tt";
      root.appendChild(box);
      let qs = [], index = 0, results = [], stopAnim = null, onKey = null, unwatch = null;
      const stopAll = () => {
        if (stopAnim) stopAnim();
        if (onKey) document.removeEventListener("keydown", onKey);
        if (unwatch) unwatch();
        stopAnim = onKey = unwatch = null;
      };
      function start() { qs = makeQuestions(Kit.rng(Kit.newSeed())); index = 0; results = []; show(); }

      // state: null before answering, else { picked, t } with t from 0 to 1 for the trend arrow
      function drawTable(svg, q, state, onTap) {
        const { W, H, font } = SS.fit(svg, 0.3, 0.27);
        const cell = Math.min((W - 8) / 18, (H - 8) / 4), x0 = (W - cell * 18) / 2, y0 = (H - cell * 4) / 2;
        const pos = (e) => [x0 + (e.group - 1) * cell, y0 + (e.period - 1) * cell];
        const inSet = new Set(q.set.map((e) => e.sym));
        for (const e of DATA.elements) {
          const [x, y] = pos(e), on = inSet.has(e.sym);
          let stroke = "rgba(169,180,214,0.25)", fill = e.group >= 3 && e.group <= 12 ? "rgba(179,136,255,0.07)" : "rgba(255,255,255,0.04)", text = on ? "#fff" : "rgba(169,180,214,0.55)";
          if (on) { stroke = AMBER; fill = "rgba(255,179,0,0.16)"; }
          if (state && on && e === q.answer) { stroke = GREEN; fill = "rgba(46,229,157,0.25)"; }
          else if (state && on && state.picked === e) { stroke = RED; fill = "rgba(255,77,94,0.22)"; }
          const g = SS.svgEl("g", on && !state ? { class: "tt-cell", tabindex: -1, "data-sym": e.sym } : {}, svg);
          SS.svgEl("rect", { x: x + 1, y: y + 1, width: cell - 2, height: cell - 2, rx: Math.min(5, cell * 0.15), fill, stroke, "stroke-width": on ? 2 : 1 }, g);
          const t = SS.svgEl("text", { x: x + cell / 2, y: y + cell * (state && on ? 0.48 : 0.62), "text-anchor": "middle", fill: text, "font-size": Math.max(8, cell * 0.38), "font-weight": on ? 800 : 600, "font-family": "system-ui, sans-serif" }, g);
          t.textContent = e.sym;
          if (state && on) {
            const v = SS.svgEl("text", { x: x + cell / 2, y: y + cell * 0.84, "text-anchor": "middle", fill: "#fff", "font-size": Math.max(7, cell * 0.24), "font-weight": 700, "font-family": "system-ui, sans-serif", opacity: Math.min(1, state.t * 2).toFixed(2) }, g);
            const val = e[q.prop];
            v.textContent = q.prop === "en" ? val.toFixed(2) : String(Math.round(val));
          }
          if (on && !state) g.addEventListener("click", () => onTap(e));
        }
        if (!state || state.t <= 0) return;
        // a growing arrow showing the trend direction for this question
        const P = PROPS[q.prop], s = q.dir === "high" ? 1 : -1;
        const arrows = [];
        if (q.tier !== "group") { // across
          const row = q.tier === "period" ? q.set[0].period : 4;
          const y = y0 + (row === 4 ? 4 : row) * cell + 0; // just under that row
          const yy = Math.min(H - 3, y + 2);
          const left = x0 + cell * 0.3, right = x0 + cell * 17.7;
          arrows.push(P.across > 0 ? [left, yy, right, yy] : [right, yy, left, yy]);
        }
        if (q.tier !== "period") { // down
          const g = q.tier === "group" ? q.set[0].group : 1;
          const x = x0 + (g - 1) * cell - 3, top = y0 + cell * 0.2, bottom = y0 + cell * 3.8;
          arrows.push(P.down > 0 ? [Math.max(3, x), top, Math.max(3, x), bottom] : [Math.max(3, x), bottom, Math.max(3, x), top]);
        }
        for (const [ax, ay, bx, by] of arrows) {
          const t = state.t, ex = ax + (bx - ax) * t, ey = ay + (by - ay) * t;
          SS.svgEl("line", { x1: ax, y1: ay, x2: ex, y2: ey, stroke: VIOLET, "stroke-width": 3, "stroke-linecap": "round" }, svg);
          const ang = Math.atan2(by - ay, bx - ax), hs = 8;
          SS.svgEl("path", { d: `M${ex},${ey} L${ex - hs * Math.cos(ang - 0.5)},${ey - hs * Math.sin(ang - 0.5)} L${ex - hs * Math.cos(ang + 0.5)},${ey - hs * Math.sin(ang + 0.5)} Z`, fill: VIOLET }, svg);
        }
      }

      function show() {
        stopAll();
        const q = qs[index], tier = DATA.tiers[q.tierIndex], P = PROPS[q.prop], correctSoFar = results.filter(Boolean).length;
        box.innerHTML = `
          <div class="q3-top">
            <span class="q3-tier"><i class="tier-dot tier-dot--${tier.dot}" aria-hidden="true"></i>${esc(tier.name)}</span>
            <span class="q3-count">Question ${index + 1} of ${qs.length} · ${SS.icon("check")}${correctSoFar}</span>
          </div>
          <p class="game-prompt"><b>${esc(questionText(q))}</b></p>
          <p class="note tt-note">${q.prop === "r" ? "Atomic radius = covalent radius (half the distance between two bonded atoms)." : q.prop === "en" ? "Electronegativity = how strongly an atom pulls bonding electrons (Pauling scale)." : "First ionisation energy = energy to remove one electron from each atom in a mole of gas atoms."}</p>
          <div class="graph-wrap rh-stage tt-stage"><svg class="rh-svg" role="img" aria-label="Periodic table, elements 1 to 36, with ${q.set.length} highlighted"></svg></div>
          <div class="tt-options" role="group" aria-label="Highlighted elements">
            ${q.set.map((e, i) => `<button type="button" class="rh-option tt-option" data-i="${i}" aria-keyshortcuts="${i + 1}"><span class="uc-key" aria-hidden="true">${i + 1}</span><span class="tt-sym">${esc(e.sym)}</span><span class="tt-name">${esc(e.name)}</span></button>`).join("")}
          </div>
          <p class="q3-feedback" aria-live="assertive"></p>
          <div class="rh-explain" hidden></div>
          <div class="btn-row"></div>`;
        const svg = box.querySelector(".rh-svg");
        let state = null, done = false;
        const redraw = () => drawTable(svg, q, state, (e) => answer(q.set.indexOf(e)));
        redraw();
        unwatch = SS.watchWidth(svg.parentElement, redraw);

        function answer(i) {
          if (done) return;
          done = true;
          if (onKey) document.removeEventListener("keydown", onKey);
          onKey = null;
          const picked = q.set[i], correct = picked === q.answer;
          results.push(correct);
          box.querySelectorAll(".tt-option").forEach((b) => {
            b.disabled = true;
            const e = q.set[+b.dataset.i];
            b.classList.add(e === q.answer ? "is-correct" : +b.dataset.i === i ? "is-wrong" : "is-faded");
            const v = document.createElement("span");
            v.className = "tt-value"; v.textContent = P.fmt(e[q.prop]);
            b.appendChild(v);
          });
          const fb = box.querySelector(".q3-feedback");
          fb.innerHTML = correct ? `${SS.icon("check")}Correct! It's ${esc(q.answer.name)}.` : `${SS.icon("x")}Not quite. It's ${esc(q.answer.name)}.`;
          fb.className = "q3-feedback pop " + (correct ? "right" : "wrong");
          if (window.SFX) (correct ? SFX.playCorrect() : SFX.playWrong());
          const lines = explain(q), ex = box.querySelector(".rh-explain");
          ex.innerHTML = `<p class="rh-maths">${esc(lines[0])}</p>${lines.slice(1).map((l) => `<p class="rh-step">${esc(l)}</p>`).join("")}`;
          ex.hidden = false; ex.classList.add("fade-in");
          state = { picked, t: 0 };
          const dur = SS.reducedMotion() ? 0.01 : 0.8;
          stopAnim = SS.loop((dt) => { state.t = Math.min(1, state.t + dt / dur); redraw(); if (state.t >= 1) { stopAnim = null; return false; } });
          const last = index === qs.length - 1;
          box.querySelector(".btn-row").innerHTML = `<button type="button" class="btn" data-act="next">${last ? "See results" : "Next →"}</button>`;
          const next = box.querySelector('[data-act="next"]');
          next.addEventListener("click", () => { index++; if (last) finish(); else show(); });
          next.focus({ preventScroll: true });
        }
        box.querySelectorAll(".tt-option").forEach((b) => b.addEventListener("click", () => answer(+b.dataset.i)));
        onKey = (e) => {
          if (e.altKey || e.ctrlKey || e.metaKey) return;
          const k = Number(e.key);
          if (k >= 1 && k <= q.set.length) { e.preventDefault(); answer(k - 1); }
        };
        document.addEventListener("keydown", onKey);
        box.querySelector(".tt-option").focus({ preventScroll: true });
      }

      function finish() {
        stopAll();
        const correct = results.filter(Boolean).length;
        const byTier = DATA.tiers.map((t, i) => `${t.name} ${qs.filter((q, k) => q.tierIndex === i && results[k]).length}/${t.count}`).join(" · ");
        Kit.results(box, {
          game: "chemistry/trends", title: "Trend Tapper", score: correct, total: qs.length, unit: "correct",
          message: message(correct, qs.length), details: [byTier],
          xp: xpFor(correct, window.SuperScienceXPConfig.minigames["chemistry/trends"]),
          onAgain: start,
        });
      }

      start();
      return stopAll;
    },
  });
})();
