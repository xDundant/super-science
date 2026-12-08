/* Super Science: first-run welcome screen (brand-new users only) and the "Drag this!" hint.
 *   SS.renderWelcome(app)   two quick questions, then Home (#home)
 *   SS.sliderHint(section)  a friendly bubble pointing at the first slider; fades after first use
 * Nothing personal is asked. Choices are saved on this device by SuperScience.xp (xp/storage.js).
 */
(function () {
  const SS = window.SuperScience;
  const H = SS.homeLogic;

  SS.renderWelcome = function (app) {
    document.title = "Welcome · Super Science";
    const picked = new Set();
    let goal = null;
    app.innerHTML = `
      <section class="welcome" aria-labelledby="welcome-title">
        <img class="welcome-logo" src="icons/logo-mark.svg" alt="" width="96" height="96">
        <h2 class="welcome-title" id="welcome-title" tabindex="-1">Welcome to Super Science</h2>
        <p class="welcome-sub">Two quick taps and you're in. Nothing personal: it all stays on this device.</p>

        <h3 class="welcome-q" id="wq-subjects">What do you study? <small>Pick any</small></h3>
        <div class="pref-chips" role="group" aria-labelledby="wq-subjects">
          ${H.SUBJECTS.map((s) => `<button type="button" class="chip pick-chip chip-${s.toLowerCase()}" data-subject="${s}" aria-pressed="false">${SS.subjectIcon(s)}${s}</button>`).join("")}
        </div>

        <h3 class="welcome-q" id="wq-goal">What's your goal?</h3>
        <div class="pref-chips" role="radiogroup" aria-labelledby="wq-goal">
          <button type="button" class="chip pick-chip" role="radio" data-goal="hsc" aria-checked="false">${SS.icon("graduation-cap")}HSC revision</button>
          <button type="button" class="chip pick-chip" role="radio" data-goal="curious" aria-checked="false">${SS.icon("sparkles")}Just curious</button>
        </div>

        <button type="button" class="btn-launch welcome-go" data-act="go">Let's go →</button>
        <button type="button" class="link-btn" data-act="skip">Skip</button>
      </section>`;

    app.querySelectorAll("[data-subject]").forEach((b) => b.addEventListener("click", () => {
      const s = b.dataset.subject;
      if (picked.has(s)) picked.delete(s); else picked.add(s);
      b.setAttribute("aria-pressed", String(picked.has(s)));
    }));
    const goals = [...app.querySelectorAll("[data-goal]")];
    const chooseGoal = (b) => { goal = b.dataset.goal; goals.forEach((g) => g.setAttribute("aria-checked", String(g === b))); };
    goals.forEach((b, i) => {
      b.addEventListener("click", () => chooseGoal(b));
      // Arrow keys move between the two goal options, like radio buttons
      b.addEventListener("keydown", (e) => {
        if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
        e.preventDefault();
        const next = goals[(i + 1) % goals.length];
        next.focus();
        chooseGoal(next);
      });
    });

    function finish(answers) {
      SS.xp.completeOnboarding(answers);
      SS.pendingSliderHint = true; // show "Drag this!" on the first concept they open
      // Land on Home. replaceState swaps the welcome screen's history entry for #home (so Back doesn't return to
      // a finished welcome screen), then the router draws Home.
      history.replaceState(null, "", "#home");
      SS.route();
    }
    app.querySelector('[data-act="go"]').addEventListener("click", () => finish({ subjects: [...picked], goal }));
    app.querySelector('[data-act="skip"]').addEventListener("click", () => finish({ skipped: true }));
    // Start keyboard users on the first choice (the heading is announced via aria-labelledby)
    app.querySelector("[data-subject]").focus({ preventScroll: true });
  };

  // A small bubble under the first slider of a concept: "Drag this!" with a pointing hand. It gently bobs (not with
  // reduced motion) and fades away after the first touch, click, key press or drag on the slider.
  SS.sliderHint = function (section) {
    const input = section.querySelector('input[type="range"]');
    if (!input) return () => {};
    const wrap = input.closest(".control") || input.parentElement;
    wrap.classList.add("has-hint");
    const tip = document.createElement("div");
    tip.className = "slider-hint";
    tip.setAttribute("role", "status");
    tip.innerHTML = `<span class="slider-hint-bubble">${SS.icon("pointer")}Drag this!</span>`;
    wrap.appendChild(tip);
    // Point the arrow at the slider's knob
    const place = () => {
      const f = (Number(input.value) - Number(input.min)) / (Number(input.max) - Number(input.min) || 1);
      const x = input.offsetLeft + 14 + f * Math.max(0, input.offsetWidth - 28);
      tip.style.setProperty("--x", `${Math.round(x)}px`);
      tip.style.top = `${input.offsetTop + input.offsetHeight - 4}px`;
      tip.style.setProperty("--h", "54px");
    };
    place();
    // On phones the slider can be below the fold: bring it (and the bubble) into view, keeping the
    // picture above it on screen. Instant with reduced motion.
    const box = tip.getBoundingClientRect();
    if (box.bottom + 50 > window.innerHeight) {
      try { tip.scrollIntoView({ block: "end", behavior: SS.reducedMotion() ? "auto" : "smooth" }); } catch (e) { tip.scrollIntoView(false); }
    }
    let stopFade = null, gone = false;
    const events = ["input", "pointerdown", "keydown"];
    function dismiss() {
      if (gone) return;
      gone = true;
      events.forEach((ev) => input.removeEventListener(ev, dismiss));
      stopFade = SS.tween(0.35, (e) => { tip.style.opacity = String(1 - e); }, () => { tip.remove(); wrap.classList.remove("has-hint"); });
    }
    events.forEach((ev) => input.addEventListener(ev, dismiss));
    return () => { if (stopFade) stopFade(); events.forEach((ev) => input.removeEventListener(ev, dismiss)); };
  };
})();
