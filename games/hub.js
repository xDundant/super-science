/* Super Science: Minigames hub (#games).
 * Shows every game registered with SuperScience.registerGame(), in two parts:
 *   - Mixed Challenge: the general games (no `subject`), as big cards
 *   - one card per subject (Maths, Physics, Chemistry, Biology) listing that subject's
 *     "signature" games (registered with `subject: "Physics"` etc.) as rows
 * AVAILABILITY: a game shows as "Coming soon" until a live game with the same id is registered.
 * Add or remove "soon" entries in the list just below.
 */
(function () {
  const SS = window.SuperScience;
  const esc = SS.escapeHTML;
  const SUBJECTS = ["Maths", "Physics", "Chemistry", "Biology"];

  // Coming soon (rows only, no game yet). Delete a line when its game goes live.
  [
    { id: "physics/righthand", subject: "Physics", icon: "🧲", title: "Right-Hand Rule Rush", description: "Which way is the magnetic force? Beat the clock." },
    { id: "maths/odds", subject: "Maths", icon: "🎲", title: "Beat the Odds", description: "Pick the more likely event, then watch 1,000 trials." },
    { id: "chemistry/balance", subject: "Chemistry", icon: "⚖️", title: "Balance the Equation", description: "Set the coefficients until every atom is counted." },
    { id: "biology/dna", subject: "Biology", icon: "🧬", title: "DNA Decoder", description: "Transcribe, translate and classify mutations." },
  ].forEach((g) => SS.registerGame(Object.assign({ status: "soon" }, g)));

  // "Best: 7/8 (Physics)", from the saved best scores
  function bestText(game) {
    const best = SS.xp && SS.xp.state.minigames && SS.xp.state.minigames[game.id] && SS.xp.state.minigames[game.id].best;
    if (!best || !Object.keys(best).length) return "";
    const [subject, score] = Object.entries(best).sort((a, b) => b[1] - a[1])[0];
    return `Best: ${score}/${game.maxScore || 8}${subject === "All" ? "" : ` (${subject})`}`;
  }

  // Live games, plus "soon" ones that don't have a live version yet
  function available(list) {
    const live = list.filter((g) => g.status === "live");
    const soon = list.filter((g) => g.status !== "live" && !live.some((l) => l.id === g.id));
    return { live, soon };
  }

  function bigCard(g, soon) {
    if (soon) return `
      <li>
        <div class="card game-card is-soon" aria-disabled="true">
          <span class="game-icon" aria-hidden="true">${g.icon}</span>
          <span class="card-title">${esc(g.title)}</span>
          <span class="card-desc">${esc(g.description)}</span>
          <span class="soon-badge">Coming soon</span>
        </div>
      </li>`;
    return `
      <li>
        <a class="card game-card" href="#games/${g.id}">
          <span class="game-icon" aria-hidden="true">${g.icon}</span>
          <span class="card-title">${esc(g.title)}</span>
          <span class="card-desc">${esc(g.description)}</span>
          <span class="game-best">${esc(bestText(g))}</span>
          <span class="card-go" aria-hidden="true">Play →</span>
        </a>
      </li>`;
  }

  // One row in a subject card: icon, name (+ one line), best score, Play
  function row(g, soon) {
    return `
      <li class="sig-row${soon ? " is-soon" : ""}">
        <span class="sig-icon" aria-hidden="true">${g.icon}</span>
        <span class="sig-text">
          <span class="sig-name">${esc(g.title)}</span>
          <span class="sig-desc">${esc(g.description)}</span>
          ${soon ? "" : `<span class="game-best">${esc(bestText(g))}</span>`}
        </span>
        ${soon
          ? `<span class="soon-badge">Soon</span>`
          : `<a class="btn sig-play" href="#games/${g.id}" aria-label="Play ${esc(g.title)}">Play</a>`}
      </li>`;
  }

  SS.renderGamesHub = function (section) {
    const mixed = available(SS.games.filter((g) => !g.subject));
    section.insertAdjacentHTML("beforeend", `
      <p class="intro">Quick games to test what you know. Correct answers earn XP (up to a daily limit).</p>
      <h3 class="hub-heading">🎲 Mixed Challenge</h3>
      <ul class="cards game-cards">
        ${mixed.live.map((g) => bigCard(g, false)).join("")}
        ${mixed.soon.map((g) => bigCard(g, true)).join("")}
      </ul>
      <h3 class="hub-heading">⭐ Signature games by subject</h3>
      <div class="subject-cards">
        ${SUBJECTS.map((s) => {
          const own = available(SS.games.filter((g) => g.subject === s));
          return `
            <section class="subject-card subject-${s.toLowerCase()}" aria-label="${s} games">
              <h4 class="subject-card-title"><span class="tag tag-${s.toLowerCase()}">${s}</span></h4>
              <ul class="sig-rows">
                ${own.live.map((g) => row(g, false)).join("")}
                ${own.soon.map((g) => row(g, true)).join("")}
                ${own.live.length + own.soon.length === 0 ? `<li class="sig-empty">More games coming soon.</li>` : ""}
              </ul>
            </section>`;
        }).join("")}
      </div>`);
  };
})();
