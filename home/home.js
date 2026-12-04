/* Super Science: the personalised home screen.
 * Top to bottom: greeting + streak line, dashboard cards (Continue, Up next, Progress, Streak,
 * Daily challenge "coming soon"), then the concept grid ("Your subjects" + "Explore more", or one
 * list with filter chips when Explore everything is on). The rules live in home/logic.js.
 */
(function () {
  const SS = window.SuperScience;
  const H = SS.homeLogic;
  const esc = SS.escapeHTML;
  let filter = "All"; // subject filter chip (Explore everything mode), remembered while the app is open

  function card(c, state, i) {
    const b = H.badge(c.id, state, !!SS.questions[c.id]);
    const badge = b === "perfect"
      ? `<span class="badge badge-perfect" title="Perfect score on its questions">${SS.icon("check")}<span class="sr-only">Perfect score</span></span>`
      : b === "new" ? `<span class="badge badge-new">New</span>` : "";
    return `
      <li data-subject="${esc(c.tag)}" class="rise" style="--i:${Math.min(i, 12)}">
        <a class="card" href="#${c.id}">
          <span class="card-top"><span class="tag tag-${c.tag.toLowerCase()}">${SS.subjectIcon(c.tag)}${esc(c.tag)}</span>${badge}</span>
          <span class="card-title">${esc(c.title)}</span>
          <span class="card-desc">${esc(c.description)}</span>
          <span class="card-go" aria-hidden="true">Open →</span>
        </a>
      </li>`;
  }

  function grid(state) {
    const layout = H.sections(SS.concepts, state);
    let i = 0;
    const list = (concepts) => `<ul class="cards">${concepts.map((c) => card(c, state, i++)).join("")}</ul>`;
    if (layout.mode === "grouped") {
      const groups = (gs) => gs.map((g) => `<h3 class="subject-h subj-${g.subject.toLowerCase()}">${SS.subjectIcon(g.subject)}${g.subject}</h3>${list(g.concepts)}`).join("");
      return `
        <h2 class="home-h">Your subjects</h2>
        ${groups(layout.yours)}
        ${layout.more.length ? `<h2 class="home-h home-h--more">Explore more</h2>${groups(layout.more)}` : ""}`;
    }
    const subjects = ["All"].concat(H.SUBJECTS);
    const count = (s) => SS.concepts.filter((c) => s === "All" || c.tag === s).length;
    return `
      <h2 class="home-h">All concepts</h2>
      <div class="chips" role="group" aria-label="Filter by subject">
        ${subjects.map((s) => `
          <button type="button" class="chip chip-${s.toLowerCase()}" data-filter="${s}" aria-pressed="${s === filter}">
            ${SS.subjectIcon(s)}${s} <span class="chip-count">${count(s)}</span>
          </button>`).join("")}
      </div>
      <p class="empty" hidden>No concepts here yet. Coming soon!</p>
      ${list(SS.concepts)}`;
  }

  SS.renderHome = function (app) {
    document.title = "Super Science";
    const state = SS.xp ? SS.xp.state : { xp: 0, seenConcepts: [], perfectConcepts: [], subjects: [], activityByDate: {}, exploreEverything: true };
    const now = new Date();
    const hello = H.greeting(state, now);
    const cont = H.continueConcept(SS.concepts, state);
    const next = H.upNext(SS.concepts, state);
    const prog = H.progress(SS.concepts, state);
    const strip = H.streakStrip(state, now);
    const streak = SS.xp ? window.SuperScienceXPEngine.currentStreak(state, now) : 0;
    const fresh = prog.explored === 0;
    let n = 0; // order of the fade-in

    app.innerHTML = `
      <section class="home" aria-labelledby="home-title">
        <div class="home-hello rise" style="--i:${n++}">
          <h2 class="home-greet" id="home-title" tabindex="-1">${esc(hello.title)}</h2>
          <p class="home-streak-line">${SS.icon("flame")}${esc(hello.line)}</p>
        </div>

        <div class="dash">
          ${cont ? `
            <a class="dash-card dash-continue rise" style="--i:${n++}" href="#${cont.id}">
              <span class="dash-label">${SS.icon("play")}Continue</span>
              <span class="dash-big">${esc(cont.title)}</span>
              <span class="tag tag-${cont.tag.toLowerCase()}">${SS.subjectIcon(cont.tag)}${esc(cont.tag)}</span>
            </a>` : ""}

          <div class="dash-card dash-next rise" style="--i:${n++}">
            <span class="dash-label">${SS.icon("sparkles")}Up next</span>
            ${next ? `
              <a class="dash-next-link" href="#${next.id}">
                <span class="dash-mid">${esc(next.title)}</span>
                <span class="dash-sub">${esc(next.description)}</span>
                <span class="card-go">${fresh ? "Start here →" : "Try it →"}</span>
              </a>` : `
              <span class="dash-mid">You've explored every concept!</span>
              <a class="card-go" href="#games">Try the Minigames →</a>`}
          </div>

          <div class="dash-card dash-progress rise" style="--i:${n++}">
            <span class="dash-label">${SS.icon("chart-no-axes-column")}Progress</span>
            <span class="dash-mid"><b class="count" data-to="${prog.explored}">0</b> / ${prog.total} concepts explored</span>
            <span class="bar bar--big" aria-hidden="true"><span class="bar-fill" data-to="${prog.total ? prog.explored / prog.total : 0}"></span></span>
            <ul class="mini-bars">
              ${prog.bySubject.map((s) => `
                <li><span class="mini-name">${s.subject}</span>
                  <span class="bar bar--${s.subject.toLowerCase()}" aria-hidden="true"><span class="bar-fill" data-to="${s.total ? s.explored / s.total : 0}"></span></span>
                  <span class="mini-count">${s.explored}/${s.total}</span></li>`).join("")}
            </ul>
            ${fresh ? `<span class="dash-sub">Open a concept to fill these up.</span>` : ""}
          </div>

          <div class="dash-card dash-streak rise" style="--i:${n++}">
            <span class="dash-label">${SS.icon("flame")}Streak</span>
            <span class="dash-mid"><b class="count" data-to="${streak}">0</b> day${streak === 1 ? "" : "s"}</span>
            <ol class="strip" aria-label="The last 7 days">
              ${strip.map((d) => `
                <li class="strip-day${d.active ? " is-on" : ""}${d.today ? " is-today" : ""}">
                  <span class="strip-dot">${d.active ? SS.icon("flame") : ""}</span>
                  <span class="strip-name">${d.today ? "Today" : d.label}</span>
                  <span class="sr-only">${d.active ? "earned XP" : "no XP"}</span>
                </li>`).join("")}
            </ol>
          </div>

          <div class="dash-card dash-daily is-soon rise" style="--i:${n++}" aria-disabled="true">
            <span class="dash-label">${SS.icon("calendar-days")}Daily challenge</span>
            <span class="dash-mid">A new puzzle every day</span>
            <span class="soon-badge">Coming soon</span>
          </div>
        </div>

        <div class="home-grid">${grid(state)}</div>
      </section>`;

    // Filter chips (Explore everything mode)
    function applyFilter() {
      app.querySelectorAll("[data-filter]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.filter === filter)));
      app.querySelectorAll(".home-grid .cards li").forEach((li) => { li.hidden = filter !== "All" && li.dataset.subject !== filter; });
      const empty = app.querySelector(".empty");
      if (empty) empty.hidden = SS.concepts.some((c) => filter === "All" || c.tag === filter);
    }
    app.querySelectorAll("[data-filter]").forEach((b) => b.addEventListener("click", () => { filter = b.dataset.filter; applyFilter(); }));
    applyFilter();

    // Bars fill and numbers count up smoothly (ease-out; quick with reduced motion)
    const fills = [...app.querySelectorAll(".bar-fill")];
    const counts = [...app.querySelectorAll(".count")];
    const stop = SS.tween(0.9, (e) => {
      fills.forEach((f) => { f.style.transform = `scaleX(${(Number(f.dataset.to) * e).toFixed(4)})`; });
      counts.forEach((c) => { const v = String(Math.round(Number(c.dataset.to) * e)); if (c.textContent !== v) c.textContent = v; });
    });
    return stop;
  };
})();
