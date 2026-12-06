/* Minigame (Chemistry signature): Balance the Equation (#games/chemistry/balance)
 * 10 equations, easy to hard. Tap + / − to set each coefficient. A live table counts every
 * element on each side. "Check" passes only if every count matches AND the coefficients are the
 * simplest whole-number ratio. Stars by checks used: 1 → 3 stars, 2 → 2 stars, 3+ → 1 star.
 * Equations live in games/data/balance.js.
 */
(function () {
  /* ---------- Game rules (no screen code, so they can be tested in Node) ---------- */
  const Kit = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameKit) || require("./kit.js");

  // Formula parser: "Al2(SO4)3" → { Al: 2, S: 3, O: 12 }.
  // Elements are a capital letter + optional small letter; a number after an element or a
  // closing bracket multiplies it; brackets can be nested.
  function parse(formula) {
    let i = 0;
    const number = () => {
      let s = "";
      while (i < formula.length && /[0-9]/.test(formula[i])) s += formula[i++];
      return s ? Number(s) : 1;
    };
    const add = (into, from, k) => { for (const el in from) into[el] = (into[el] || 0) + from[el] * k; };
    function group() {
      const counts = {};
      while (i < formula.length) {
        const c = formula[i];
        if (c === "(") { i++; const inner = group(); if (formula[i] !== ")") throw new Error(`Missing ")" in ${formula}`); i++; add(counts, inner, number()); }
        else if (c === ")") return counts;
        else if (/[A-Z]/.test(c)) {
          let el = c; i++;
          if (i < formula.length && /[a-z]/.test(formula[i])) el += formula[i++];
          add(counts, { [el]: 1 }, number());
        } else throw new Error(`Can't read "${c}" in ${formula}`);
      }
      return counts;
    }
    const result = group();
    if (i !== formula.length) throw new Error(`Unexpected ")" in ${formula}`);
    return result;
  }

  // Elements in the order they first appear
  const elementsOf = (eq) => [...new Set(eq.left.concat(eq.right).flatMap((f) => Object.keys(parse(f))))];

  // Count every element on each side for some coefficients (left ones first, then right ones)
  function tally(eq, coeffs) {
    const side = (formulas, cs) => {
      const total = {};
      formulas.forEach((f, k) => { const p = parse(f); for (const el in p) total[el] = (total[el] || 0) + p[el] * cs[k]; });
      return total;
    };
    const L = side(eq.left, coeffs.slice(0, eq.left.length));
    const R = side(eq.right, coeffs.slice(eq.left.length));
    return elementsOf(eq).map((el) => ({ el, left: L[el] || 0, right: R[el] || 0, ok: (L[el] || 0) === (R[el] || 0) }));
  }

  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const gcdAll = (list) => list.reduce((g, x) => gcd(g, x), 0);

  // Check: { balanced, simplest, pass, factor } — factor = what to divide by when it's not simplest
  function check(eq, coeffs) {
    const balanced = coeffs.every((c) => Number.isInteger(c) && c >= 1) && tally(eq, coeffs).every((r) => r.ok);
    const factor = gcdAll(coeffs);
    return { balanced, simplest: factor === 1, pass: balanced && factor === 1, factor };
  }

  // Every balanced set of coefficients from 1 to max (brute force; used by the tests)
  function bruteForce(eq, max) {
    const n = eq.left.length + eq.right.length, found = [], cs = new Array(n).fill(1);
    while (true) {
      if (check(eq, cs).balanced) found.push(cs.slice());
      let k = n - 1;
      while (k >= 0 && cs[k] === max) cs[k--] = 1;
      if (k < 0) return found;
      cs[k]++;
    }
  }

  const starsFor = (checks) => (checks <= 1 ? 3 : checks === 2 ? 2 : 1);
  // XP per solved equation: perSolved, +firstTryBonus if solved with the first check
  const xpFor = (checksList, cfg) => checksList.reduce((sum, c) => sum + (c > 0 ? cfg.perSolved + (c === 1 ? cfg.firstTryBonus : 0) : 0), 0);

  function message(stars, max) {
    const f = stars / max;
    if (f >= 0.85) return "Master balancer! Not a single atom lost";
    if (f >= 0.6) return "Great balancing! Atoms are never created or destroyed";
    if (f >= 0.3) return "Good work! Tip: balance the element that appears in only one place on each side first";
    return "Tricky ones! Leave H and O until last, they usually appear in lots of places";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { parse, elementsOf, tally, gcdAll, check, bruteForce, starsFor, xpFor, message };
  }
  if (typeof window === "undefined" || !window.SuperScience || !window.SuperScience.gameKit) return;

  /* ---------- On screen ---------- */
  const SS = window.SuperScience;
  SS.chem = Object.assign(SS.chem || {}, { parse }); // shared with Mole Master (the same parser everywhere)
  const esc = SS.escapeHTML;
  const pretty = (f) => esc(f).replace(/(\d+)/g, "<sub>$1</sub>"); // H2O → H₂O with real subscripts

  SS.registerGame({
    id: "chemistry/balance",
    subject: "Chemistry",
    icon: "scale",
    title: "Balance the Equation",
    description: "Set the coefficients until every atom is accounted for.",
    status: "live",
    maxScore: 30,

    render(root) {
      const data = SS.gameData.balance;
      const box = document.createElement("div");
      box.className = "bq";
      root.appendChild(box);
      let index = 0, checksList = [], stars = [];

      function start() {
        index = 0;
        checksList = [];
        stars = [];
        showEquation();
      }

      function showEquation() {
        const eq = data.equations[index];
        const n = eq.left.length + eq.right.length;
        const coeffs = new Array(n).fill(1);
        let checks = 0, solved = false;
        const total = stars.reduce((a, b) => a + b, 0);
        const species = (f, k) => `
          <div class="bq-species">
            <div class="bq-stepper">
              <button type="button" class="bq-btn" data-k="${k}" data-d="1" aria-label="More ${esc(f)}">+</button>
              <span class="bq-coeff" data-c="${k}" aria-live="polite" aria-label="Coefficient of ${esc(f)}">1</span>
              <button type="button" class="bq-btn" data-k="${k}" data-d="-1" aria-label="Less ${esc(f)}">−</button>
            </div>
            <span class="bq-formula">${pretty(f)}</span>
          </div>`;
        const side = (list, offset) => list.map((f, k) => species(f, k + offset)).join(`<span class="bq-plus" aria-hidden="true">+</span>`);
        box.innerHTML = `
          <div class="game-progress"><span>Equation ${index + 1} of ${data.equations.length}</span><span aria-label="${total} stars so far">${SS.icon("star", { class: "is-filled" })}${total}</span></div>
          <p class="pr-title">${esc(eq.name)}</p>
          <div class="bq-equation" role="group" aria-label="Equation">
            ${side(eq.left, 0)}<span class="bq-arrow" aria-label="makes">→</span>${side(eq.right, eq.left.length)}
          </div>
          <table class="bq-table">
            <caption class="sr-only">Atoms on each side</caption>
            <thead><tr><th scope="col">Element</th><th scope="col">Left</th><th scope="col">Right</th><th scope="col"><span class="sr-only">Matches?</span></th></tr></thead>
            <tbody>${elementsOf(eq).map((el) => `<tr data-el="${el}"><th scope="row">${el}</th><td class="bq-l"></td><td class="bq-r"></td><td class="bq-ok"></td></tr>`).join("")}</tbody>
          </table>
          <p class="q3-feedback bq-feedback" aria-live="polite"></p>
          <div class="btn-row bq-actions">
            <button type="button" class="btn" data-act="check">Check</button>
          </div>
          <p class="note bq-checks">Checks used: 0</p>`;

        // Update the counts table (only cells whose text changes, with a small pop)
        function refresh() {
          box.querySelectorAll(".bq-coeff").forEach((el) => { el.textContent = coeffs[Number(el.dataset.c)]; });
          box.querySelectorAll(".bq-btn").forEach((b) => {
            const c = coeffs[Number(b.dataset.k)];
            b.disabled = solved || (b.dataset.d === "1" ? c >= data.maxCoefficient : c <= 1);
          });
          tally(eq, coeffs).forEach((r) => {
            const row = box.querySelector(`tr[data-el="${r.el}"]`);
            const setText = (sel, text) => { const cell = row.querySelector(sel); if (cell.textContent !== String(text)) { cell.textContent = text; cell.classList.remove("pop"); void cell.offsetWidth; cell.classList.add("pop"); } };
            setText(".bq-l", r.left);
            setText(".bq-r", r.right);
            row.querySelector(".bq-ok").textContent = r.ok ? "✓" : "✗";
            row.classList.toggle("is-ok", r.ok);
          });
        }
        box.querySelectorAll(".bq-btn").forEach((b) => b.addEventListener("click", () => {
          const k = Number(b.dataset.k);
          coeffs[k] = Math.min(data.maxCoefficient, Math.max(1, coeffs[k] + Number(b.dataset.d)));
          box.querySelector(".bq-feedback").textContent = "";
          refresh();
          if (b.disabled) box.querySelector(`.bq-btn[data-k="${k}"][data-d="${-Number(b.dataset.d)}"]`).focus({ preventScroll: true });
        }));
        refresh();

        const feedback = box.querySelector(".bq-feedback");
        const actions = box.querySelector(".bq-actions");
        box.querySelector('[data-act="check"]').addEventListener("click", () => {
          checks++;
          box.querySelector(".bq-checks").textContent = `Checks used: ${checks}`;
          const r = check(eq, coeffs);
          if (r.pass) return win();
          if (r.balanced) {
            feedback.textContent = `Balanced, but not the simplest: every number can be divided by ${r.factor}. Make them smaller!`;
            feedback.className = "q3-feedback bq-feedback pop hint";
          } else {
            const off = tally(eq, coeffs).filter((t) => !t.ok).map((t) => t.el);
            feedback.textContent = `✗ Not balanced yet: check ${off.join(", ")}.`;
            feedback.className = "q3-feedback bq-feedback pop wrong";
          }
          if (window.SFX) SFX.playWrong();
          // After 3 checks, offer to reveal the answer (for 0 stars)
          if (checks >= 3 && !actions.querySelector('[data-act="give-up"]')) {
            actions.insertAdjacentHTML("beforeend", `<button type="button" class="btn-secondary" data-act="give-up">Show answer</button>`);
            actions.querySelector('[data-act="give-up"]').addEventListener("click", giveUp);
          }
        });

        function finishEquation(s, text, cls) {
          solved = true;
          stars.push(s);
          checksList.push(s > 0 ? checks : 0);
          refresh();
          feedback.textContent = text;
          feedback.className = `q3-feedback bq-feedback pop ${cls}`;
          const last = index === data.equations.length - 1;
          actions.innerHTML = `
            <p class="ht-stars pop stars-${s}">${SS.stars(s)}</p>
            <button type="button" class="btn" data-act="next">${last ? "See results" : "Next equation →"}</button>`;
          const next = actions.querySelector('[data-act="next"]');
          next.addEventListener("click", () => { index++; if (last) finish(); else showEquation(); });
          next.focus({ preventScroll: true });
        }
        function win() {
          box.querySelector(".bq-equation").classList.add("is-solved");
          if (window.SFX) SFX.playCorrect();
          finishEquation(starsFor(checks), checks === 1 ? "✓ Balanced first time!" : `✓ Balanced! (${checks} checks)`, "right");
        }
        function giveUp() {
          eq.answer.forEach((c, k) => { coeffs[k] = c; });
          finishEquation(0, `The answer: ${eq.answer.join(" : ")}`, "wrong");
        }
        box.querySelector(".bq-btn").focus({ preventScroll: true });
      }

      function finish() {
        const total = stars.reduce((a, b) => a + b, 0);
        const max = data.equations.length * 3;
        Kit.results(box, {
          game: "chemistry/balance", title: "Balance the Equation", score: total, total: max, unit: "stars",
          message: message(total, max),
          details: [`Solved: ${stars.filter((s) => s > 0).length} of ${data.equations.length} · first try: ${checksList.filter((c) => c === 1).length}`, { html: stars.map((n) => SS.stars(n)).join(" ") }],
          xp: xpFor(checksList, window.SuperScienceXPConfig.minigames["chemistry/balance"]),
          onAgain: start,
        });
      }

      start();
      return () => {};
    },
  });
})();
