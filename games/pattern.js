/* Minigame (Maths signature): Pattern Hunter (#games/maths/pattern)
 * 10 number sequences. Spot the rule and pick the next term from 4 options; the rule is shown afterwards.
 * CONVENTIONS: whole-number terms, shown from the first term; "next term" = the one after the last shown.
 * Every sequence is generated from a rule family in games/data/pattern.js (arithmetic, geometric, squares,
 * triangular, Fibonacci-style, powers of 2, quadratic). A CHECKER makes each puzzle fair:
 *   1. the shown terms must give the SAME next term under every family they fit (otherwise make a new one);
 *   2. no wrong option may continue the sequence under ANY of the 7 families.
 * So exactly one option is right, whichever standard rule you spotted.
 */
(function () {
  const Kit = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameKit) || require("./kit.js");
  const DATA = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameData && window.SuperScience.gameData.pattern) || require("./data/pattern.js");

  const tri = (n) => (n * (n + 1)) / 2;
  const diffs = (t) => t.slice(1).map((v, i) => v - t[i]);
  const every = (t, f) => t.every((v, i) => f(v, i));

  /* ---------- Rule families: the next term if the terms fit the family, else null ---------- */
  const NEXT = {
    arithmetic(t) {
      const d = t[1] - t[0];
      return diffs(t).every((x) => x === d) ? t[t.length - 1] + d : null;
    },
    geometric(t) {
      // t[i + 1] / t[i] is the same ratio throughout (checked by cross-multiplying, so no rounding)
      if (t.some((v) => v === 0)) return null;
      if (!every(t.slice(1), (v, i) => v * t[0] === t[i] * t[1])) return null;
      return (t[t.length - 1] * t[1]) / t[0];
    },
    squares(t) {
      const s = Math.round(Math.sqrt(Math.max(0, t[0])));
      return every(t, (v, i) => v === (s + i) ** 2) ? (s + t.length) ** 2 : null;
    },
    triangular(t) {
      const s = Math.round((Math.sqrt(1 + 8 * Math.max(0, t[0])) - 1) / 2); // solve s(s + 1)/2 = t[0]
      return every(t, (v, i) => v === tri(s + i)) ? tri(s + t.length) : null;
    },
    fibonacci(t) {
      if (t.length < 3) return null;
      return every(t.slice(2), (v, i) => v === t[i] + t[i + 1]) ? t[t.length - 1] + t[t.length - 2] : null;
    },
    powers2(t) {
      if (t[0] < 1) return null;
      const s = Math.round(Math.log2(t[0]));
      return every(t, (v, i) => v === 2 ** (s + i)) ? 2 ** (s + t.length) : null;
    },
    quadratic(t) {
      if (t.length < 3) return null;
      const d = diffs(t), dd = diffs(d);
      return dd.every((x) => x === dd[0]) ? t[t.length - 1] + d[d.length - 1] + dd[0] : null;
    },
  };
  const FAMILIES = Object.keys(NEXT);

  // Every next term the shown terms allow, family by family ({ arithmetic: 38, quadratic: 38 })
  function fits(t) {
    const out = {};
    for (const f of FAMILIES) { const n = NEXT[f](t); if (n !== null) out[f] = n; }
    return out;
  }
  // Does the sequence with x added on still follow some standard rule? (i.e. is x a valid next term)
  const continues = (t, x) => Object.keys(fits(t.concat([x]))).length > 0;
  // A puzzle is fair when every family that fits agrees on one next term
  function nextTerms(t) { return [...new Set(Object.values(fits(t)))]; }

  /* ---------- Making puzzles ---------- */
  const int = (random, [lo, hi]) => lo + Math.floor(random() * (hi - lo + 1));
  // The first `count` terms of a family with given numbers
  function build(family, p, count) {
    const t = [];
    for (let i = 0; i < count; i++) {
      if (family === "arithmetic") t.push(p.a + i * p.d);
      else if (family === "geometric") t.push(p.a * p.r ** i);
      else if (family === "squares") t.push((p.s + i) ** 2);
      else if (family === "triangular") t.push(tri(p.s + i));
      else if (family === "fibonacci") t.push(i === 0 ? p.a : i === 1 ? p.b : t[i - 1] + t[i - 2]);
      else if (family === "powers2") t.push(2 ** (p.s + i));
      else if (family === "quadratic") t.push(p.a + i * p.d + (p.c * i * (i - 1)) / 2); // differences d, d + c, d + 2c, ...
    }
    return t;
  }
  function params(family, random) {
    const R = DATA.families[family];
    for (;;) {
      const p = {};
      for (const k of Object.keys(R)) if (Array.isArray(R[k])) p[k] = int(random, R[k]);
      if (family === "arithmetic" && Math.abs(p.d) <= 1) continue;
      if (family === "geometric" && p.a * p.r ** DATA.shown > R.maxTerm) continue;
      if (family === "geometric" && p.r === 2 && Number.isInteger(Math.log2(p.a))) continue; // that's the powers-of-2 puzzle
      if (family === "fibonacci" && p.b < p.a) continue;                                     // start small, then grow
      return p;
    }
  }

  // Wrong options that look tempting: the "add the last difference" mistake, doubling, off-by-a-bit
  function distractors(t, answer, random) {
    const last = t[t.length - 1], d = diffs(t), dd = diffs(d);
    const lastD = d[d.length - 1], step = answer - last;
    const smart = [last + lastD, last + d[0], 2 * last, last + lastD + 2 * (dd[dd.length - 1] || 0), answer + step,
      last + Math.round(step / 2), answer + (dd[0] || 1), answer - (dd[0] || 1), answer + 1, answer - 1, answer + 2, answer - 2];
    const allowNegative = answer < 0 || t.some((v) => v < 0);
    const picks = [];
    const ok = (x) => Number.isInteger(x) && x !== answer && !picks.includes(x) && (allowNegative || x >= 0) && !continues(t, x);
    for (const x of Kit.shuffle(smart.slice(0, 6), random).concat(Kit.shuffle(smart.slice(6), random))) {
      if (picks.length === 3) break;
      if (ok(x)) picks.push(x);
    }
    for (let k = 3; picks.length < 3; k++) for (const x of [answer + k, answer - k]) if (picks.length < 3 && ok(x)) picks.push(x);
    return picks;
  }

  function makePuzzle(family, random) {
    for (;;) {
      const p = params(family, random);
      const all = build(family, p, DATA.shown + 1);
      const shown = all.slice(0, DATA.shown), answer = all[DATA.shown];
      const nexts = nextTerms(shown);
      if (nexts.length !== 1 || nexts[0] !== answer) continue; // ambiguous: two rules disagree, try new numbers
      const options = Kit.shuffle([answer].concat(distractors(shown, answer, random)), random).map((v) => ({ label: String(v), value: v, correct: v === answer }));
      return { family, p, shown, answer, options, fitsAlso: Object.keys(fits(shown)).filter((f) => f !== family) };
    }
  }
  // 10 puzzles in the data's order, never the same sequence twice
  function makePuzzles(random) {
    const out = [];
    for (const f of DATA.order) {
      let q;
      do q = makePuzzle(f, random); while (out.some((o) => o.shown.join() === q.shown.join()));
      out.push(q);
    }
    return out;
  }

  /* ---------- Explaining the rule ---------- */
  const sup = (n) => String(n).replace(/[-0-9]/g, (c) => "⁻⁰¹²³⁴⁵⁶⁷⁸⁹"["-0123456789".indexOf(c)]);
  const signed = (x) => (x < 0 ? `−${-x}` : `+${x}`);
  const minus = (x) => String(x).replace("-", "−");
  function explain(q) {
    const { family: f, p, shown: t, answer } = q, last = t[t.length - 1];
    const name = DATA.families[f].name;
    let lines;
    if (f === "arithmetic") lines = [`${p.d > 0 ? "Add" : "Subtract"} ${Math.abs(p.d)} each time.`, `Differences: ${diffs(t).map(signed).join(", ")}. So ${minus(last)} ${p.d > 0 ? "+" : "−"} ${Math.abs(p.d)} = ${minus(answer)}.`];
    else if (f === "geometric") lines = [`Multiply by ${p.r} each time.`, `${t.slice(1).map((v, i) => `${t[i]} × ${p.r} = ${v}`).slice(-2).join(", ")}. So ${last} × ${p.r} = ${answer}.`];
    else if (f === "squares") lines = [`Square numbers: ${t.map((_, i) => `${p.s + i}${sup(2)}`).join(", ")}.`, `So next is ${p.s + t.length}${sup(2)} = ${answer}.`];
    else if (f === "triangular") lines = [`Triangular numbers T(n) = n(n + 1)/2 (dots stacked in a triangle).`, `Here T(${p.s}) to T(${p.s + t.length - 1}); next T(${p.s + t.length}) = ${p.s + t.length} × ${p.s + t.length + 1} / 2 = ${answer}.`, `Or: the steps ${diffs(t).map(signed).join(", ")} grow by 1.`];
    else if (f === "fibonacci") lines = [`Each term is the sum of the two before it.`, `${t[2]} = ${t[0]} + ${t[1]}, ${t[3]} = ${t[1]} + ${t[2]}, ... so ${t[t.length - 2]} + ${last} = ${answer}.`];
    else if (f === "powers2") lines = [`Powers of 2 (double each time): 2${sup(p.s)} to 2${sup(p.s + t.length - 1)}.`, `So next is 2${sup(p.s + t.length)} = ${answer}.`];
    else {
      const d = diffs(t), next = answer - last;
      lines = [`The differences go up by ${p.c} each time (a constant second difference: a quadratic).`, `Differences: ${d.map(signed).join(", ")}, so the next one is ${signed(next)}.`, `${last} + ${next} = ${answer}.`];
    }
    return [name, ...lines];
  }

  const xpFor = (correct, cfg) => correct * cfg.perCorrect;
  function message(correct, total) {
    if (correct === total) return "Perfect! No pattern can hide from you";
    if (correct >= total * 0.7) return "Great hunting! Check the differences first, then ratios";
    if (correct >= total * 0.4) return "Getting there! Try writing the gaps between terms";
    return "Tricky! Start with the differences: same each time means add";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { NEXT, FAMILIES, fits, continues, nextTerms, build, params, distractors, makePuzzle, makePuzzles, explain, xpFor, message, tri };
  }
  if (typeof window === "undefined" || !window.SuperScience || !window.SuperScience.gameKit) return;

  /* ---------- On screen ---------- */
  const SS = window.SuperScience;
  const esc = SS.escapeHTML;
  const CYAN = "#4DD9FF", AMBER = "#FFB300", GREEN = "#2EE59D", MUTED = "#A9B4D6";

  SS.registerGame({
    id: "maths/pattern",
    subject: "Maths",
    icon: "puzzle",
    title: "Pattern Hunter",
    description: "Spot the rule and pick the next term. 10 sequences, each with exactly one fair answer.",
    status: "live",
    maxScore: 10,

    render(root) {
      const box = document.createElement("div");
      box.className = "rh pt";
      root.appendChild(box);
      let qs = [], index = 0, results = [], stopAnim = null, onKey = null, unwatch = null;
      const stopAll = () => {
        if (stopAnim) stopAnim();
        if (onKey) document.removeEventListener("keydown", onKey);
        if (unwatch) unwatch();
        stopAnim = onKey = unwatch = null;
      };

      function start() { qs = makePuzzles(Kit.rng(Kit.newSeed())); index = 0; results = []; showPuzzle(); }

      // Bar chart of the terms; the last slot is the "?" until answered. reveal ∈ [0, 1] grows the answer bar
      // and rescales the chart so it fits.
      function drawBars(svg, q, reveal) {
        const { W, H, font } = SS.fit(svg, 0.6, 0.3);
        const vals = q.shown.concat([q.answer]), n = vals.length;
        const range = (vs) => [Math.min(0, ...vs), Math.max(1, ...vs)];
        const [lo0, hi0] = range(q.shown), [lo1, hi1] = range(vals);
        const lo = SS.lerp(lo0, lo1, reveal), hi = SS.lerp(hi0, hi1, reveal);
        const top = font + 10, bottom = H - font - 12, slot = (W - 16) / n, bw = Math.min(56, slot * 0.62);
        const y = (v) => bottom - ((v - lo) / (hi - lo || 1)) * (bottom - top);
        SS.svgEl("line", { x1: 8, y1: y(0), x2: W - 8, y2: y(0), stroke: MUTED, "stroke-width": 1, opacity: 0.6 }, svg);
        const label = (t, x, yy, color, weight = 700) => { const e = SS.svgEl("text", { x, y: yy, "text-anchor": "middle", fill: color, "font-size": font, "font-weight": weight, "font-family": "system-ui, sans-serif" }, svg); e.textContent = t; return e; };
        vals.forEach((v, i) => {
          const cx = 8 + slot * (i + 0.5), isNext = i === n - 1;
          if (isNext && reveal === 0) {
            SS.svgEl("rect", { x: cx - bw / 2, y: top, width: bw, height: bottom - top, rx: 6, fill: "none", stroke: AMBER, "stroke-width": 2, "stroke-dasharray": "5 4", opacity: 0.8 }, svg);
            label("?", cx, (top + bottom) / 2 + font / 2, AMBER, 800);
            return;
          }
          const h = isNext ? v * reveal : v, y0 = y(0), y1 = y(h);
          SS.svgEl("rect", { x: cx - bw / 2, y: Math.min(y0, y1), width: bw, height: Math.max(1, Math.abs(y1 - y0)), rx: 5, fill: isNext ? GREEN : CYAN, opacity: isNext ? 0.9 : 0.75 }, svg);
          if (!isNext || reveal > 0.6) label(minusText(v), cx, v >= 0 ? Math.min(y1, y0) - 6 : Math.max(y1, y0) + font + 4, isNext ? GREEN : "#fff");
        });
        // the step between terms appears under the chart once answered
        if (reveal > 0) {
          const g = SS.svgEl("g", { opacity: Math.min(1, reveal * 1.5).toFixed(2) }, svg);
          for (let i = 0; i < n - 1; i++) {
            const e = SS.svgEl("text", { x: 8 + slot * (i + 1), y: H - 6, "text-anchor": "middle", fill: i === n - 2 ? GREEN : MUTED, "font-size": font * 0.9, "font-weight": 700, "font-family": "system-ui, sans-serif" }, g);
            e.textContent = signedText(vals[i + 1] - vals[i]);
          }
        }
      }
      const minusText = (v) => String(v).replace("-", "−");
      const signedText = (x) => (x < 0 ? `−${-x}` : `+${x}`);

      function showPuzzle() {
        stopAll();
        const q = qs[index], correctSoFar = results.filter(Boolean).length;
        box.innerHTML = `
          <div class="q3-top">
            <span class="q3-tier"><i class="tier-dot tier-dot--${index < 4 ? "green" : index < 7 ? "yellow" : "red"}" aria-hidden="true"></i>${index < 4 ? "Warm-up" : index < 7 ? "Trickier" : "Expert"}</span>
            <span class="q3-count">Puzzle ${index + 1} of ${qs.length} · ${SS.icon("check")}${correctSoFar}</span>
          </div>
          <p class="game-prompt"><b>What comes next?</b></p>
          <p class="pt-terms" aria-label="Sequence: ${esc(q.shown.map(minusText).join(", "))}, then the missing term">${q.shown.map((v) => `<span class="pt-term">${esc(minusText(v))}</span>`).join("")}<span class="pt-term pt-next">?</span></p>
          <div class="graph-wrap rh-stage"><svg class="rh-svg" role="img" aria-label="Bar chart of the terms"></svg></div>
          <div class="uc-options" role="group" aria-label="Options for the next term">
            ${q.options.map((o, i) => `<button type="button" class="rh-option uc-option" data-i="${i}" aria-keyshortcuts="${i + 1}"><span class="uc-key" aria-hidden="true">${i + 1}</span><span class="uc-val">${esc(minusText(o.value))}</span></button>`).join("")}
          </div>
          <p class="q3-feedback" aria-live="assertive"></p>
          <div class="rh-explain" hidden></div>
          <div class="btn-row"></div>`;
        const svg = box.querySelector(".rh-svg");
        let reveal = 0, done = false;
        drawBars(svg, q, 0);
        unwatch = SS.watchWidth(svg.parentElement, () => drawBars(svg, q, 1 - Math.pow(1 - reveal, 3)));

        function answer(i) {
          if (done) return;
          done = true;
          if (onKey) document.removeEventListener("keydown", onKey);
          onKey = null;
          const correct = q.options[i].correct;
          results.push(correct);
          box.querySelectorAll(".uc-option").forEach((b) => {
            b.disabled = true;
            const o = q.options[+b.dataset.i];
            b.classList.add(o.correct ? "is-correct" : +b.dataset.i === i ? "is-wrong" : "is-faded");
          });
          const nextChip = box.querySelector(".pt-next");
          nextChip.textContent = minusText(q.answer);
          nextChip.classList.add("is-shown");
          const fb = box.querySelector(".q3-feedback");
          fb.innerHTML = correct ? `${SS.icon("check")}Correct!` : `${SS.icon("x")}Not quite. It's ${esc(minusText(q.answer))}.`;
          fb.className = "q3-feedback pop " + (correct ? "right" : "wrong");
          if (window.SFX) (correct ? SFX.playCorrect() : SFX.playWrong());
          const lines = explain(q);
          const ex = box.querySelector(".rh-explain");
          ex.innerHTML = `<p class="rh-maths">${esc(lines[0])}: ${esc(lines[1])}</p>${lines.slice(2).map((l) => `<p class="rh-step">${esc(l)}</p>`).join("")}`;
          ex.hidden = false;
          ex.classList.add("fade-in");
          // grow the answer bar (and rescale) smoothly
          const dur = SS.reducedMotion() ? 0.01 : 0.7;
          stopAnim = SS.loop((dt) => {
            reveal = Math.min(1, reveal + dt / dur);
            drawBars(svg, q, 1 - Math.pow(1 - reveal, 3));
            if (reveal >= 1) { stopAnim = null; return false; }
          });
          const last = index === qs.length - 1;
          box.querySelector(".btn-row").innerHTML = `<button type="button" class="btn" data-act="next">${last ? "See results" : "Next →"}</button>`;
          const next = box.querySelector('[data-act="next"]');
          next.addEventListener("click", () => { index++; if (last) finish(); else showPuzzle(); });
          next.focus({ preventScroll: true });
        }

        box.querySelectorAll(".uc-option").forEach((b) => b.addEventListener("click", () => answer(+b.dataset.i)));
        onKey = (e) => {
          if (e.altKey || e.ctrlKey || e.metaKey) return;
          const k = Number(e.key);
          if (k >= 1 && k <= q.options.length) { e.preventDefault(); answer(k - 1); }
        };
        document.addEventListener("keydown", onKey);
        box.querySelector(".uc-option").focus({ preventScroll: true });
      }

      function finish() {
        stopAll();
        const correct = results.filter(Boolean).length;
        const tally = {};
        qs.forEach((q, i) => { const n = DATA.families[q.family].name; tally[n] = tally[n] || [0, 0]; tally[n][1]++; if (results[i]) tally[n][0]++; });
        Kit.results(box, {
          game: "maths/pattern", title: "Pattern Hunter", score: correct, total: qs.length, unit: "correct",
          message: message(correct, qs.length),
          details: [Object.entries(tally).map(([n, [c, t]]) => `${n} ${c}/${t}`).join(" · ")],
          xp: xpFor(correct, window.SuperScienceXPConfig.minigames["maths/pattern"]),
          onAgain: start,
        });
      }

      start();
      return stopAll;
    },
  });
})();
