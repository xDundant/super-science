/* Super Science: shared minigame toolkit (used by every game in games/).
 *   rng(seed), shuffle(list, random)   seeded random numbers (repeatable in tests)
 *   copyText(text)                     copy to the clipboard (with a fallback)
 *   after(seconds, fn)                 wait using animation frames (no setTimeout)
 *   results(box, {...})                the standard results screen with XP, Copy, Play again, Back
 */
(function () {
  // Seedable random numbers (mulberry32): the same seed always gives the same sequence.
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(list, random) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const newSeed = () => (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
  const shareLine = (title, score, total, link) => `I scored ${score}/${total} on Super Science ${title} 🔥 Can you beat me? ${link}`;

  const KIT = { rng, shuffle, newSeed, shareLine };
  if (typeof module !== "undefined" && module.exports) module.exports = KIT;
  if (typeof window === "undefined" || !window.SuperScience) return;

  const SS = window.SuperScience;
  const esc = SS.escapeHTML;

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* try the old way */ }
    try {
      const t = document.createElement("textarea");
      t.value = text; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
      document.body.appendChild(t); t.select();
      const ok = document.execCommand("copy");
      t.remove();
      return ok;
    } catch (e) { return false; }
  }

  // Wait using animation frames (follows the animation rules). Returns a cancel function.
  function after(seconds, fn) {
    let waited = 0;
    return SS.loop((dt) => { waited += dt; if (waited >= seconds) { fn(); return false; } });
  }

  // The standard results screen.
  //   game, title  e.g. "estimate", "Estimate It"
  //   score, total e.g. 14, 18     unit: e.g. "stars" (optional)
  //   message      a short line about how it went      details: extra lines (optional; text, or { html } for icons)
  //   xp           XP the game is worth (before the daily cap)
  //   onAgain      start a new game
  function results(box, { game, title, score, total, unit = "", message, details = [], xp, onAgain }) {
    const link = `${location.origin}${location.pathname}#games/${game}`;
    const text = shareLine(title, score, total, link);
    box.innerHTML = `
      <div class="q3-end game-end">
        <p class="quiz-score"><b>${score}</b>/${total}${unit ? ` <small>${esc(unit)}</small>` : ""}</p>
        <p class="quiz-message">${esc(message)}</p>
        ${details.map((d) => `<p class="game-detail">${typeof d === "object" ? d.html : esc(d)}</p>`).join("")}
        <p class="q3-xp" aria-live="polite"></p>
        <div class="btn-row">
          <button type="button" class="btn" data-act="copy">Copy my score</button>
          <button type="button" class="btn-secondary" data-act="again">Play again</button>
          <a class="btn-secondary btn-link" href="#games">Back to Minigames</a>
        </div>
        <p class="q3-share" hidden></p>
      </div>`;

    // XP and best score (all minigames share one daily cap; see xp/config.js)
    const xpLine = box.querySelector(".q3-xp");
    if (SS.xp) {
      const r = SS.xp.recordMinigame({ game, subject: "All", score, total, xp }, box.querySelector(".quiz-score"));
      const parts = [];
      if (r.paid > 0) parts.push(`+${r.paid} XP`);
      if (r.capped) parts.push("Daily XP cap reached, you can still play for fun.");
      else if (r.paid === 0) parts.push("No XP this time. Have another go!");
      if (r.newBest && r.previousBest !== null) parts.push(`New best! (was ${r.previousBest}/${total})`);
      xpLine.textContent = parts.join(" · ");
    }

    const copyBtn = box.querySelector('[data-act="copy"]');
    copyBtn.addEventListener("click", async () => {
      const ok = await copyText(text);
      copyBtn.textContent = ok ? "Copied! ✓" : "Copy this:";
      const share = box.querySelector(".q3-share");
      share.textContent = text;
      share.hidden = ok; // if copying failed, show the text so it can be copied by hand
    });
    box.querySelector('[data-act="again"]').addEventListener("click", onAgain);
    copyBtn.focus({ preventScroll: true });
  }

  SS.gameKit = Object.assign({ copyText, after, results }, KIT);
  SS.gameData = SS.gameData || {}; // games/data/*.js put their content here
})();
