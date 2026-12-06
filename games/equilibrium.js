/* Minigame (Chemistry signature): Equilibrium Balancer (#games/chemistry/equilibrium)
 * A reversible reaction at equilibrium, a stress is applied, and you predict the shift: left, no shift or right.
 * Then "Reveal": the (qualitative) reactants vs products bar slides and the reason is explained. 10 rounds.
 * CONVENTIONS and SIMPLIFICATIONS: see games/data/equilibrium.js (all gases; pressure changed by changing volume).
 *
 * THE RULES TABLE (Le Chatelier's principle: the position moves to oppose the change):
 *   add reactant / remove product      → right
 *   add product / remove reactant      → left
 *   increase pressure                  → towards the side with FEWER gas moles (no shift if equal)
 *   decrease pressure                  → towards the side with MORE gas moles (no shift if equal)
 *   raise temperature                  → the endothermic direction (right if ΔH > 0, left if ΔH < 0)
 *   lower temperature                  → the exothermic direction
 *   add a catalyst                     → no shift (equilibrium is just reached sooner)
 */
(function () {
  const Kit = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameKit) || require("./kit.js");
  const DATA = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameData && window.SuperScience.gameData.equilibrium) || require("./data/equilibrium.js");

  const gasMoles = (side) => side.reduce((s, [k]) => s + k, 0);
  const fewer = (r) => { const L = gasMoles(r.left), R = gasMoles(r.right); return L === R ? "none" : R < L ? "right" : "left"; };
  const more = (r) => { const f = fewer(r); return f === "none" ? "none" : f === "right" ? "left" : "right"; };
  const endo = (r) => (r.dH > 0 ? "right" : "left");   // the endothermic direction
  const exo = (r) => (r.dH > 0 ? "left" : "right");

  const RULES = {
    addReactant: () => "right",
    removeProduct: () => "right",
    addProduct: () => "left",
    removeReactant: () => "left",
    increasePressure: fewer,
    decreasePressure: more,
    raiseTemperature: endo,
    lowerTemperature: exo,
    addCatalyst: () => "none",
  };
  const shift = (r, stressId) => RULES[stressId](r);

  // 10 different (reaction, stress) rounds with every answer, every reaction, and the equal-moles pressure case
  function makeRounds(random) {
    const all = [];
    for (const r of DATA.reactions) for (const s of DATA.stresses) all.push({ r, s, answer: shift(r, s.id) });
    for (;;) {
      const rs = Kit.shuffle(all, random).slice(0, DATA.rounds);
      const answers = rs.map((x) => x.answer);
      if (["left", "right", "none"].some((a) => answers.filter((x) => x === a).length < 2)) continue;
      if (DATA.reactions.some((r) => rs.filter((x) => x.r === r).length < 2)) continue;
      if (!rs.some((x) => x.r.id === "hi" && /Pressure/.test(x.s.id))) continue; // the trick case: equal gas moles
      return rs;
    }
  }

  const SUBS = (f) => f.replace(/\d/g, (d) => "₀₁₂₃₄₅₆₇₈₉"[d]);
  const sideText = (side) => side.map(([k, f]) => (k === 1 ? "" : k) + SUBS(f)).join(" + ");
  const equationText = (r) => `${sideText(r.left)} ⇌ ${sideText(r.right)}`;
  const WORD = { left: "shifts left (towards the reactants)", right: "shifts right (towards the products)", none: "does not shift" };

  function explain(x) {
    const { r, s, answer } = x, L = gasMoles(r.left), R = gasMoles(r.right), sub = SUBS;
    const heat = `ΔH = ${r.dH > 0 ? "+" : "−"}${Math.abs(r.dH)} kJ/mol, so the forward reaction is ${r.dH > 0 ? "endothermic" : "exothermic"} and the reverse is ${r.dH > 0 ? "exothermic" : "endothermic"}.`;
    switch (s.id) {
      case "addReactant": return [`Adding ${sub(r.addReactant)} raises its concentration.`, `The system opposes the change by using some of it up: the forward reaction speeds up, so the position ${WORD[answer]}.`];
      case "removeProduct": return [`Removing ${sub(r.removeProduct)} lowers its concentration.`, `The system opposes the change by making more of it: the position ${WORD[answer]}.`];
      case "addProduct": return [`Adding ${sub(r.addProduct)} raises a product's concentration.`, `The system uses some of it up through the reverse reaction: the position ${WORD[answer]}.`];
      case "removeReactant": return [`Removing ${sub(r.removeReactant)} lowers a reactant's concentration.`, `The system replaces some of it through the reverse reaction: the position ${WORD[answer]}.`];
      case "increasePressure":
      case "decreasePressure": {
        const up = s.id === "increasePressure";
        if (L === R) return [`Gas moles: ${L} on the left, ${R} on the right: the same on both sides.`, `Changing the pressure squeezes (or stretches) both sides equally, so neither direction relieves it: the position ${WORD.none}.`];
        return [`Gas moles: ${L} on the left, ${R} on the right.`, `${up ? "Higher pressure is relieved by favouring the side with FEWER gas molecules" : "Lower pressure is opposed by favouring the side with MORE gas molecules"}: the position ${WORD[answer]}.`];
      }
      case "raiseTemperature": return [heat, `Raising the temperature favours the endothermic direction (it absorbs the extra heat): the position ${WORD[answer]}. Temperature is the only stress here that changes the value of K.`];
      case "lowerTemperature": return [heat, `Lowering the temperature favours the exothermic direction (it releases heat): the position ${WORD[answer]}. K changes too.`];
      case "addCatalyst": return ["A catalyst speeds up the forward and reverse reactions equally.", `Equilibrium is reached sooner, but the position ${WORD.none}.`];
    }
    return [];
  }

  const xpFor = (correct, cfg) => correct * cfg.perCorrect;
  function message(correct, total) {
    if (correct === total) return "Perfect! Le Chatelier would be proud";
    if (correct >= total * 0.7) return "Great balancing! The system always pushes back against the change";
    if (correct >= total * 0.4) return "Getting there! Count gas moles for pressure, check ΔH for temperature";
    return "Tricky! Ask: what would undo the change I just made?";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { gasMoles, RULES, shift, makeRounds, equationText, explain, xpFor, message };
  }
  if (typeof window === "undefined" || !window.SuperScience || !window.SuperScience.gameKit) return;

  /* ---------- On screen ---------- */
  const SS = window.SuperScience;
  const esc = SS.escapeHTML;
  const AMBER = "#FFB300", CYAN = "#4DD9FF", GREEN = "#2EE59D", MUTED = "#A9B4D6";
  const CHOICES = [
    { id: "left", label: "Shifts left", icon: "arrow-left", keys: "ArrowLeft L 1" },
    { id: "none", label: "No shift", icon: "equal", keys: "N 2" },
    { id: "right", label: "Shifts right", icon: "arrow-right", keys: "ArrowRight R 3" },
  ];

  SS.registerGame({
    id: "chemistry/equilibrium",
    subject: "Chemistry",
    icon: "refresh-ccw-dot",
    title: "Equilibrium Balancer",
    description: "Apply a stress, predict the shift, then watch the balance move. 10 rounds.",
    status: "live",
    maxScore: 10,

    render(root) {
      const box = document.createElement("div");
      box.className = "ht eq";
      root.appendChild(box);
      let rounds = [], index = 0, results = [], stopAnim = null, onKey = null, unwatch = null;
      const stopAll = () => {
        if (stopAnim) stopAnim();
        if (onKey) document.removeEventListener("keydown", onKey);
        if (unwatch) unwatch();
        stopAnim = onKey = unwatch = null;
      };
      function start() { rounds = makeRounds(Kit.rng(Kit.newSeed())); index = 0; results = []; show(); }

      // p = share of the bar that is "products" (0.5 at the start); glow = which way the arrows light up
      function draw(svg, x, p, glow, pulse) {
        const { W, H, font } = SS.fit(svg, 0.5, 0.24);
        const r = x.r, mid = W / 2, eqY = H * 0.24;
        const t = (s, xx, y, col, size, anchor = "middle", weight = 800) => { const e = SS.svgEl("text", { x: xx, y, fill: col, "font-size": size, "font-weight": weight, "text-anchor": anchor, "font-family": "system-ui, sans-serif" }, svg); e.textContent = s; return e; };
        const big = Math.min(26, W / 16);
        t(sideText(r.left), mid - big * 1.2, eqY, CYAN, big, "end");
        t(sideText(r.right), mid + big * 1.2, eqY, AMBER, big, "start");
        // ⇌ drawn as two half-arrows; the favoured one glows
        const aw = big * 0.9, f1 = glow === "right" ? GREEN : MUTED, f2 = glow === "left" ? GREEN : MUTED;
        SS.svgEl("path", { d: `M${mid - aw},${eqY - big * 0.42} H${mid + aw} l-8,-6`, fill: "none", stroke: f1, "stroke-width": glow === "right" ? 3.5 : 2, "stroke-linecap": "round" }, svg);
        SS.svgEl("path", { d: `M${mid + aw},${eqY - big * 0.18} H${mid - aw} l8,6`, fill: "none", stroke: f2, "stroke-width": glow === "left" ? 3.5 : 2, "stroke-linecap": "round" }, svg);
        t(`${gasMoles(r.left)} mol gas`, mid - big * 1.2, eqY + font + 8, MUTED, font, "end", 600);
        t(`${gasMoles(r.right)} mol gas`, mid + big * 1.2, eqY + font + 8, MUTED, font, "start", 600);
        t(`ΔH = ${r.dH > 0 ? "+" : "−"}${Math.abs(r.dH)} kJ/mol (forward ${r.dH > 0 ? "endothermic" : "exothermic"})`, mid, eqY + font * 2 + 16, MUTED, font, "middle", 600);
        // the qualitative bar
        const bx = W * 0.06, bw = W * 0.88, by = H * 0.66, bh = Math.min(34, H * 0.16), split = bx + bw * (1 - p);
        SS.svgEl("rect", { x: bx, y: by, width: split - bx, height: bh, rx: 8, fill: CYAN, opacity: pulse === "left" ? 1 : 0.75 }, svg);
        SS.svgEl("rect", { x: split, y: by, width: bx + bw - split, height: bh, rx: 8, fill: AMBER, opacity: pulse === "right" ? 1 : 0.75 }, svg);
        SS.svgEl("rect", { x: bx, y: by, width: bw, height: bh, rx: 8, fill: "none", stroke: "rgba(255,255,255,0.35)" }, svg);
        SS.svgEl("line", { x1: bx + bw / 2, y1: by - 6, x2: bx + bw / 2, y2: by + bh + 6, stroke: "#fff", "stroke-width": 1.5, "stroke-dasharray": "3 3", opacity: 0.6 }, svg);
        t("Reactants", bx, by + bh + font + 8, CYAN, font, "start");
        t("Products", bx + bw, by + bh + font + 8, AMBER, font, "end");
        t("start", bx + bw / 2, by - 10, MUTED, font * 0.9, "middle", 600);
      }

      function show() {
        stopAll();
        const x = rounds[index], correctSoFar = results.filter(Boolean).length;
        box.innerHTML = `
          <div class="game-progress"><span>Round ${index + 1} of ${rounds.length}</span><span>${SS.icon("check")}${correctSoFar}</span></div>
          <p class="pr-title">${esc(x.r.name)}: ${esc(equationText(x.r))}</p>
          <p class="note ht-tip">All gases, at equilibrium. The bar is qualitative: it shows which way the position moves, not real amounts.${x.r.note ? " " + esc(x.r.note) : ""}</p>
          <div class="graph-wrap ht-stage"><svg class="ht-svg" role="img" aria-label="The reaction, its gas moles and enthalpy change, and a reactants versus products bar"></svg></div>
          <p class="eq-stress">${SS.icon("zap")}<b>${esc(x.s.text(x.r).replace(/\d/g, (d) => "₀₁₂₃₄₅₆₇₈₉"[d]))}</b></p>
          <p class="game-prompt">Which way does the equilibrium shift?</p>
          <div class="eq-choices" role="radiogroup" aria-label="Your prediction">
            ${CHOICES.map((c) => `<button type="button" class="rh-option eq-choice" role="radio" aria-checked="false" data-c="${c.id}" aria-keyshortcuts="${c.keys}">${SS.icon(c.icon)}${c.label}</button>`).join("")}
          </div>
          <p class="ht-feedback" aria-live="polite"></p>
          <div class="phys-explain" hidden></div>
          <div class="btn-row ht-actions"><button type="button" class="btn btn-launch" data-act="reveal" disabled>${SS.icon("eye")}Reveal</button></div>`;
        const svg = box.querySelector(".ht-svg"), revealBtn = box.querySelector('[data-act="reveal"]');
        let choice = null, done = false, p = 0.5, glow = null, pulse = null;
        const redraw = () => draw(svg, x, p, glow, pulse);
        redraw();
        unwatch = SS.watchWidth(svg.parentElement, redraw);

        const choose = (c) => {
          if (done) return;
          choice = c;
          box.querySelectorAll(".eq-choice").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.c === c)));
          revealBtn.disabled = false;
        };
        box.querySelectorAll(".eq-choice").forEach((b) => b.addEventListener("click", () => choose(b.dataset.c)));
        revealBtn.addEventListener("click", () => reveal());
        onKey = (e) => {
          if (e.altKey || e.ctrlKey || e.metaKey || done) return;
          const k = e.key.toLowerCase();
          const c = { arrowleft: "left", l: "left", 1: "left", n: "none", 2: "none", arrowright: "right", r: "right", 3: "right" }[k];
          if (c) { e.preventDefault(); choose(c); }
          else if (k === "enter" && choice && document.activeElement && !document.activeElement.closest(".btn-row")) { e.preventDefault(); reveal(); }
        };
        document.addEventListener("keydown", onKey);

        function reveal() {
          if (done || !choice) return;
          done = true;
          if (onKey) document.removeEventListener("keydown", onKey);
          onKey = null;
          const correct = choice === x.answer;
          results.push(correct);
          revealBtn.disabled = true;
          box.querySelectorAll(".eq-choice").forEach((b) => {
            b.disabled = true;
            b.classList.add(b.dataset.c === x.answer ? "is-correct" : b.dataset.c === choice ? "is-wrong" : "is-faded");
          });
          const fb = box.querySelector(".ht-feedback");
          fb.innerHTML = correct ? `${SS.icon("check")}Correct! It ${esc(WORD[x.answer])}.` : `${SS.icon("x")}Not quite: it ${esc(WORD[x.answer])}.`;
          fb.className = "ht-feedback pop " + (correct ? "right" : "wrong");
          if (window.SFX) (correct ? SFX.playCorrect() : SFX.playWrong());
          const lines = explain(x), ex = box.querySelector(".phys-explain");
          ex.innerHTML = lines.map((l, i) => (i === 0 ? `<p><strong>${esc(l)}</strong></p>` : `<p>${esc(l)}</p>`)).join("");
          ex.hidden = false; ex.classList.add("fade-in");
          // animate: the arrows light up, then the bar slides (a catalyst makes both arrows flash, but nothing moves)
          const target = x.answer === "right" ? 0.72 : x.answer === "left" ? 0.28 : 0.5;
          let t = 0;
          const dur = SS.reducedMotion() ? 0.01 : 1.4;
          stopAnim = SS.loop((dt) => {
            t = Math.min(1, t + dt / dur);
            const e = 1 - Math.pow(1 - t, 3);
            p = 0.5 + (target - 0.5) * e;
            glow = x.answer === "none" ? (t < 1 && Math.floor(t * 6) % 2 ? "right" : t < 1 ? "left" : null) : x.answer;
            pulse = x.answer === "none" ? null : t < 1 ? x.answer : null;
            redraw();
            if (t >= 1) { stopAnim = null; return false; }
          });
          const last = index === rounds.length - 1;
          box.querySelector(".ht-actions").innerHTML = `<button type="button" class="btn" data-act="next">${last ? "See results" : "Next round →"}</button>`;
          const next = box.querySelector('[data-act="next"]');
          next.addEventListener("click", () => { index++; if (last) finish(); else show(); });
          next.focus({ preventScroll: true });
        }
        box.querySelector(".eq-choice").focus({ preventScroll: true });
      }

      function finish() {
        stopAll();
        const correct = results.filter(Boolean).length;
        Kit.results(box, {
          game: "chemistry/equilibrium", title: "Equilibrium Balancer", score: correct, total: rounds.length, unit: "correct",
          message: message(correct, rounds.length),
          details: [DATA.reactions.map((r) => `${equationText(r).split(" ⇌")[0]}: ${rounds.filter((x, i) => x.r === r && results[i]).length}/${rounds.filter((x) => x.r === r).length}`).join(" · ")],
          xp: xpFor(correct, window.SuperScienceXPConfig.minigames["chemistry/equilibrium"]),
          onAgain: start,
        });
      }

      start();
      return stopAll;
    },
  });
})();
