/* Super Science: the first-time guided tour on Home (plain JS, no library).
 *   Starts by itself on Home right after the welcome screen (once: the save's tourDone), and again from
 *   "Replay tour" in the menu (SS.tour.start()).
 *   A dark overlay with a spotlight cut-out around the thing being explained, and a speech-bubble card with a
 *   small arrow pointing at it: title, one sentence, "2 of 6", Back / Next / Skip ("Let's go" on the last step).
 *   - A step whose element is missing (or hidden) is skipped, so the tour never breaks.
 *   - The bubble goes below the element, or above it if there's no room, and always stays on screen.
 *     It is recalculated on scroll, resize and rotation.
 *   - Esc or Skip ends it (counts as done). Tab stays inside the bubble.
 *   - Smooth fade/slide; reduced motion makes it instant.
 */
(function () {
  const SS = window.SuperScience;
  const wideQuery = window.matchMedia("(min-width: 1000px)");
  const GAP = 12;     // space between the spotlight and the bubble
  const EDGE = 12;    // keep the bubble this far from the screen edges
  const PAD = 6;      // spotlight padding around the element

  const visible = (el) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
  };
  const firstCard = () => document.querySelector("#app .home-grid .cards > li:not([hidden])");

  // Each step: target() returns the element(s) to light up (none = centred); drawer: on phones the element is in
  // the slide-out menu, so it opens for this step.
  const STEPS = [
    { icon: "sparkles", title: "Welcome to Super Science!", text: "Here's a quick look around. It takes 20 seconds." },
    { icon: "play", title: "Your next step", text: "Pick up where you left off, or start what's up next.",
      target: () => [document.querySelector("#app .dash-continue") || document.querySelector("#app .dash-next")] },
    { icon: "zap", title: "Your power level", text: "Earn XP to level up your power.", target: () => [document.getElementById("power")] },
    { icon: "menu", title: "The menu", text: "Jump to any subject or concept from here.", target: () => [document.getElementById("menu-btn")] },
    { icon: "gamepad-2", title: "Minigames", text: "Quick games to test yourself and earn bonus XP.", drawer: true,
      target: () => [document.querySelector('#sidebar .sb-item[data-route="games"]')] },
    { icon: "layers", title: "Your concepts", text: "Tap any concept to start playing with it.", last: "Let's go",
      target: () => [document.querySelector("#app .home-grid .home-h"), firstCard()] },
  ];

  let tour = null; // the running tour: { steps, i, root, spot, card, ... }

  // Does this step have something to point at right now? (The drawer item counts if it exists.)
  function available(step) {
    if (!step.target) return true;
    const els = step.target();
    if (!els.length || els.some((el) => !el)) return false;
    if (step.drawer && !wideQuery.matches) return !!document.getElementById("menu-btn");
    return els.every(visible);
  }

  function start() {
    if (tour) return;
    const steps = STEPS.filter(available);
    if (!steps.length) return;
    const root = document.createElement("div");
    root.className = "tour";
    root.innerHTML = `
      <div class="tour-block"></div>
      <div class="tour-spot is-none" aria-hidden="true"></div>
      <div class="tour-card" role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-text">
        <span class="tour-arrow" aria-hidden="true"></span>
        <p class="tour-count"></p>
        <h2 class="tour-title" id="tour-title"></h2>
        <p class="tour-text" id="tour-text"></p>
        <div class="tour-actions">
          <button type="button" class="link-btn tour-skip" data-act="skip">Skip</button>
          <button type="button" class="btn-secondary tour-back" data-act="back">Back</button>
          <button type="button" class="btn tour-next" data-act="next">Next</button>
        </div>
      </div>`;
    document.body.appendChild(root);
    tour = { steps, i: 0, root, spot: root.querySelector(".tour-spot"), card: root.querySelector(".tour-card"), els: [], frame: 0, settle: 0, back: document.activeElement };
    root.addEventListener("click", (e) => {
      const act = e.target.closest("[data-act]");
      if (!act) return;
      if (act.dataset.act === "next") go(1);
      else if (act.dataset.act === "back") go(-1);
      else end(true);
    });
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", schedule);
    window.addEventListener("orientationchange", schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("hashchange", onLeave);
    requestAnimationFrame(() => root.classList.add("is-on")); // fade in
    show(0, 1);
  }

  // Move by dir (+1 / −1), skipping any step whose element has gone missing since the tour started
  function go(dir) {
    let i = tour.i + dir;
    while (i >= 0 && i < tour.steps.length && !available(tour.steps[i])) i += dir;
    if (i >= tour.steps.length) return end(true);
    if (i < 0) return;
    show(i, dir);
  }

  function show(i, dir) {
    const t = tour, step = t.steps[i];
    t.i = i;
    // The slide-out menu: open for a step inside it, closed otherwise (phones only)
    const needDrawer = step.drawer && !wideQuery.matches;
    const drawerWasOpen = document.body.classList.contains("drawer-open");
    if (SS.nav) { if (needDrawer) SS.nav.open(); else SS.nav.close(false); }
    t.els = step.target ? step.target().filter(Boolean) : [];

    // Words and buttons
    t.card.querySelector(".tour-count").textContent = `${i + 1} of ${t.steps.length}`;
    t.card.querySelector(".tour-title").innerHTML = `${SS.icon(step.icon)}${SS.escapeHTML(step.title)}`;
    t.card.querySelector(".tour-text").textContent = step.text;
    const back = t.card.querySelector(".tour-back"), next = t.card.querySelector(".tour-next");
    back.hidden = i === 0;
    next.textContent = i === t.steps.length - 1 ? (step.last || "Done") : "Next";
    t.card.classList.toggle("is-centred", !t.els.length);

    // Slide the card in from the direction of travel
    t.card.classList.remove("is-in");
    t.card.style.setProperty("--from", `${dir >= 0 ? 10 : -10}px`);
    void t.card.offsetWidth; // restart the transition
    t.card.classList.add("is-in");

    // Bring the element into view (not needed in the fixed-position menu or header)
    if (t.els.length && !needDrawer) {
      const box = union(t.els);
      const vh = window.innerHeight;
      const room = vh - 200; // leave space for the bubble
      if (box.top < 70 || box.bottom > vh - 20) {
        const y = window.scrollY + box.top - (box.height < room ? (room - box.height) / 2 : 70);
        window.scrollTo({ top: Math.max(0, y), behavior: SS.reducedMotion() ? "auto" : "smooth" });
      }
    }
    // Keep positioning for a moment while the page scrolls / the menu slides / Home's cards rise in
    t.settle = performance.now() + (needDrawer && !drawerWasOpen && !SS.reducedMotion() ? 700 : 600);
    schedule();
    next.focus({ preventScroll: true });
  }

  const union = (els) => {
    const rs = els.map((el) => el.getBoundingClientRect());
    const top = Math.min(...rs.map((r) => r.top)), bottom = Math.max(...rs.map((r) => r.bottom));
    const left = Math.min(...rs.map((r) => r.left)), right = Math.max(...rs.map((r) => r.right));
    return { top, bottom, left, right, width: right - left, height: bottom - top };
  };

  function schedule() {
    if (!tour || tour.frame) return;
    tour.frame = requestAnimationFrame(() => {
      if (!tour) return;
      tour.frame = 0;
      place();
      if (performance.now() < tour.settle) schedule();
    });
  }

  // Put the spotlight round the element and the bubble next to it, on screen
  function place() {
    const t = tour, vw = document.documentElement.clientWidth, vh = window.innerHeight;
    const card = t.card, arrow = card.querySelector(".tour-arrow");
    const w = card.offsetWidth, h = card.offsetHeight;
    if (!t.els.length || !t.els.every((el) => el.isConnected)) {
      t.spot.classList.add("is-none");
      Object.assign(t.spot.style, { left: `${vw / 2}px`, top: `${vh / 2}px`, width: "0px", height: "0px" });
      card.dataset.side = "none";
      Object.assign(card.style, { left: `${Math.round((vw - w) / 2)}px`, top: `${Math.round((vh - h) / 2)}px` });
      return;
    }
    const b = union(t.els);
    // Spotlight (clipped to the screen so a tall list doesn't push it off)
    const s = { left: Math.max(4, b.left - PAD), top: Math.max(4, b.top - PAD), right: Math.min(vw - 4, b.right + PAD), bottom: Math.min(vh - 4, b.bottom + PAD) };
    t.spot.classList.remove("is-none");
    Object.assign(t.spot.style, { left: `${s.left}px`, top: `${s.top}px`, width: `${Math.max(0, s.right - s.left)}px`, height: `${Math.max(0, s.bottom - s.top)}px` });
    // Below if it fits, else above if that fits, else whichever side has more room (then kept on screen)
    const below = vh - s.bottom - GAP - EDGE, above = s.top - GAP - EDGE;
    const side = below >= h ? "below" : above >= h ? "above" : below >= above ? "below" : "above";
    let top = side === "below" ? s.bottom + GAP : s.top - GAP - h;
    top = Math.min(Math.max(top, EDGE), vh - h - EDGE);
    const cx = (s.left + s.right) / 2;
    const left = Math.min(Math.max(cx - w / 2, EDGE), vw - w - EDGE);
    card.dataset.side = side;
    Object.assign(card.style, { left: `${Math.round(left)}px`, top: `${Math.round(top)}px` });
    // Arrow points at the middle of the element (kept away from the rounded corners)
    arrow.style.left = `${Math.round(Math.min(Math.max(cx - left, 22), w - 22))}px`;
  }

  function onKey(e) {
    if (!tour) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); return end(true); }
    if (e.key === "Tab") {
      // Keep focus inside the bubble (this also stops the menu's own Tab handling while it's open for a step)
      e.preventDefault(); e.stopPropagation();
      const items = [...tour.card.querySelectorAll("button")].filter((b) => !b.hidden);
      const at = items.indexOf(document.activeElement);
      const next = e.shiftKey ? (at <= 0 ? items.length - 1 : at - 1) : (at + 1) % items.length;
      items[next].focus();
    }
  }

  // Leaving Home mid-tour (e.g. the browser's Back button): put the tour away without marking it done
  function onLeave() { end(false); }

  function end(done) {
    if (!tour) return;
    const t = tour;
    tour = null;
    if (t.frame) cancelAnimationFrame(t.frame);
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("resize", schedule);
    window.removeEventListener("orientationchange", schedule);
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("hashchange", onLeave);
    if (done && SS.xp) SS.xp.finishTour();
    if (SS.nav) SS.nav.close(false);
    t.root.classList.remove("is-on");
    const gone = () => t.root.remove();
    if (SS.reducedMotion()) gone();
    else { t.root.addEventListener("transitionend", gone, { once: true }); setTimeout(gone, 400); }
    // Focus back where it was (usually Home's heading; the menu button if it was started from the closed menu)
    let back = t.back && t.back.isConnected && t.back !== document.body ? t.back : document.querySelector("#app .home-greet");
    if (back && back.closest("#sidebar") && !wideQuery.matches) back = document.getElementById("menu-btn");
    if (back) back.focus({ preventScroll: true });
  }

  // Start by itself on Home once the welcome screen is done (first time only), or after "Replay tour"
  let replay = false;
  document.addEventListener("ss:route", (e) => {
    if (e.detail.route !== "home" || !document.querySelector("#app .home-greet")) return;
    const st = SS.xp && SS.xp.state;
    if (replay || (st && st.onboardingDone && !st.tourDone)) {
      replay = false;
      setTimeout(start, SS.reducedMotion() ? 0 : 250); // after Home has drawn
    }
  });

  SS.tour = {
    // "Replay tour" (menu): go to Home first if needed
    replay() {
      if (tour) return;
      if (document.querySelector("#app .home-greet")) { start(); return; }
      replay = true;
      location.hash = "#home";
    },
    get running() { return !!tour; },
    get targets() { return tour ? tour.els.slice() : []; }, // what the spotlight is on now (for the tests)
    STEPS,
  };
})();
