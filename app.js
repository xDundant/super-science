/* Super Science: home screen + simple hash routing.
 *   (no hash)    -> welcome screen (brand-new users, once) or the personalised home (home/)
 *   #home        -> the same (where the welcome screen lands when it's finished)
 *   #taylor etc. -> that concept
 * Concepts come from SuperScience.register(...) in concepts/*.js.
 */
(function () {
  const SS = window.SuperScience;
  const app = document.getElementById("app");
  const SITE_TITLE = "Super Science";
  let cleanup = null;      // undo function for the concept currently on screen
  let current = null;       // the page showing: "home", a concept id, "profile", "games", "games/quiz"
  let previous = null;      // the page before it (so "←" can behave like the browser's back button)

  const escapeHTML = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Home: brand-new users see the welcome screen once (home/welcome.js), everyone else the
  // personalised home (home/home.js).
  function renderHome() {
    if (SS.xp && SS.xp.needsOnboarding()) {
      SS.renderWelcome(app);
      return;
    }
    cleanup = SS.renderHome(app);
    app.querySelector(".home-greet").focus({ preventScroll: true });
  }

  // A page with a back link and a titled card. fill(section) adds the content
  // and may return a cleanup function.
  // back = where the "←" link goes: { route, label } (route "home" is the home screen)
  // subtitle (optional) = a line under the heading (a concept's question from its card)
  function renderPage(title, fill, back = { route: "home", label: "All concepts" }, subtitle = "") {
    document.title = `${title} · ${SITE_TITLE}`;
    const backHref = back.route === "home" ? "#" : "#" + back.route;
    app.innerHTML = `
      <a class="back" href="${backHref}">← ${escapeHTML(back.label)}</a>
      <section class="concept" aria-labelledby="concept-title">
        <h2 class="concept-title" id="concept-title" tabindex="-1">${escapeHTML(title)}</h2>
        ${subtitle && subtitle !== title ? `<p class="concept-sub">${escapeHTML(subtitle)}</p>` : ""}
      </section>`;

    app.querySelector(".back").addEventListener("click", (e) => {
      // If we came from the page the link points to, step back in history instead of piling up entries.
      if (previous === back.route) { e.preventDefault(); history.back(); }
    });

    const section = app.querySelector(".concept");
    const result = fill(section);
    cleanup = typeof result === "function" ? result : null;
    section.querySelector(".concept-title").focus({ preventScroll: true });
  }

  function renderConcept(concept) {
    // Heading = the plain name ("Punnett squares"); subtitle = the question from its card
    renderPage(concept.name || concept.title, (section) => {
      const undo = concept.render(section);
      SS.renderQuiz(app, concept.id); // "Test yourself" card, if this concept has questions
      if (SS.xp) {
        SS.xp.visitConcept(concept.id); // for "Continue" on the home screen
        SS.xp.award({ type: "openConcept", conceptId: concept.id }, section.querySelector(".concept-title"));
      }
      // Just finished the welcome screen: point at the slider ("Drag this!")
      let undoHint = null;
      if (SS.pendingSliderHint) { SS.pendingSliderHint = false; undoHint = SS.sliderHint(section); }
      return () => { if (typeof undo === "function") undo(); if (undoHint) undoHint(); };
    }, undefined, concept.title);
  }

  function route() {
    if (cleanup) { cleanup(); cleanup = null; }
    window.scrollTo(0, 0); // before drawing, so XP popups appear in the right place
    const id = decodeURIComponent(location.hash.slice(1));
    const concept = SS.concepts.find((c) => c.id === id);
    const game = id.startsWith("games/") ? SS.games.find((g) => g.id === id.slice(6) && g.status === "live") : null;
    previous = current;
    if (concept) {
      renderConcept(concept);
      current = concept.id;
    } else if (id === "profile" && SS.xp) {
      renderPage("Your Power Level", (section) => SS.xp.renderProfile(section), { route: "home", label: "Home" });
      current = "profile";
    } else if (id === "games") {
      renderPage("Minigames", (section) => SS.renderGamesHub(section), { route: "home", label: "Home" });
      current = "games";
    } else if (game) {
      renderPage(game.title, (section) => game.render(section), { route: "games", label: "Minigames" });
      current = "games/" + game.id;
    } else {
      renderHome(); // the welcome screen also counts as "home" (for the sidebar highlight)
      current = "home";
    }
    // Tell the sidebar which page is showing (for highlighting)
    document.dispatchEvent(new CustomEvent("ss:route", { detail: { route: current } }));
  }

  window.addEventListener("hashchange", route);
  SS.route = route; // so the welcome screen can show Home after replacing its history entry
  route();

  /* ---------- Offline support (service worker) ---------- */
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    });
  }
})();
