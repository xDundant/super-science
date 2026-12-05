/* Dev tool (not part of the website): opens every screen of Super Science in Chromium and checks
 *   1. no emoji anywhere in the text shown on screen (or in aria-labels / titles)
 *   2. no console errors
 *   3. every icon points at a symbol that exists in icons/sprite.svg and actually draws
 * at a phone size and a laptop size.
 *
 * Usage (from tools/e2e):  npm install   then   node check-ui.js            (just check)
 *                                              node check-ui.js after      (check + screenshots)
 * Screenshots go in screenshots/ at the top of the repo, which git ignores.
 *
 * The files are served straight from disk to a pretend address (http://super-science.test), so no
 * web server is needed. The service worker is switched off so it can't serve stale copies.
 */
const fs = require("fs");
const path = require("path");
const { chromium, devices } = require("playwright");

const ROOT = process.env.SS_ROOT ? path.resolve(process.env.SS_ROOT) : path.resolve(__dirname, "..", "..");
const ORIGIN = "http://super-science.test";
const SHOTS = process.argv[2] || null; // e.g. "before" / "after": also take screenshots
const QUICK = process.argv.includes("--quick"); // screenshots only: skip answering questions and playing games
const ONLY = (process.argv.find((a) => a.startsWith("--game=")) || "").slice(7) || null; // e.g. --game=physics/orbit: just that game
const SHOT_DIR = path.join(path.resolve(__dirname, "..", ".."), "screenshots");
// Emoji: anything pictographic, plus the playing-card / mahjong / domino blocks, keycaps, flags and the
// emoji variation selector. (Plain text symbols such as ✓ ✗ → × are allowed.)
const EMOJI = /[\p{Extended_Pictographic}\u{1F000}-\u{1F0FF}\u{FE0F}\u{20E3}\u{1F1E6}-\u{1F1FF}]/u;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png" };

// A save for a returning user (so the home screen, not the welcome screen, shows)
const today = new Date();
const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const SAVE = {
  version: 5, xp: 640, level: 6, streak: 3, lastActiveDate: key(today), completedQuestions: [], seenConcepts: ["taylor", "vectors", "ph"],
  perfectConcepts: ["taylor"], unlockedAuras: ["amber", "cyan"], chosenAura: "cyan", minigames: {}, minigameXP: { date: key(today), earned: 0 },
  subjects: ["Physics", "Maths"], goal: "hsc", onboardingDone: true, exploreEverything: false, lastConceptId: "vectors",
  activityByDate: { [key(today)]: 20, [key(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1))]: 10 },
};

const problems = [];
const fail = (where, what) => problems.push(`${where}: ${what}`);

async function serve(context) {
  await context.route(`${ORIGIN}/**`, async (r) => {
    let p = decodeURIComponent(new URL(r.request().url()).pathname);
    if (p.endsWith("/")) p += "index.html";
    const file = path.join(ROOT, p);
    if (!file.startsWith(ROOT) || !fs.existsSync(file)) return r.fulfill({ status: 404, body: "not found" });
    r.fulfill({ status: 200, contentType: TYPES[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
  });
}

// Everything a person can see or hear on the page right now
async function scan(page, where) {
  const found = await page.evaluate(async (src) => {
    const re = new RegExp(src, "u");
    const out = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const n = walker.currentNode;
      const el = n.parentElement;
      if (!el || el.closest("script, style, [hidden]")) continue;
      if (re.test(n.nodeValue)) out.push(`text "${n.nodeValue.trim().slice(0, 60)}"`);
    }
    document.querySelectorAll("[aria-label], [title], [alt], [placeholder]").forEach((el) => {
      for (const a of ["aria-label", "title", "alt", "placeholder"]) if (el.hasAttribute(a) && re.test(el.getAttribute(a))) out.push(`${a} "${el.getAttribute(a).slice(0, 60)}"`);
    });
    // Pseudo-elements (CSS content)
    document.querySelectorAll("body *").forEach((el) => {
      for (const pseudo of ["::before", "::after"]) { const c = getComputedStyle(el, pseudo).content; if (c && c !== "none" && re.test(c)) out.push(`css ${pseudo} ${c}`); }
    });
    // Icons: the symbol must exist in the sprite and draw something
    if (!window.__sprite) window.__sprite = await (await fetch("icons/sprite.svg")).text();
    const ids = new Set([...window.__sprite.matchAll(/<symbol id="([^"]+)"/g)].map((m) => m[1]));
    let icons = 0;
    const blank = [];
    document.querySelectorAll("svg use").forEach((u) => {
      const href = u.getAttribute("href") || u.getAttribute("xlink:href") || "";
      if (!href.includes("sprite.svg")) return;
      icons++;
      const id = href.split("#")[1];
      if (!ids.has(id)) out.push(`icon "${id}" is missing from the sprite`);
      const svg = u.closest("svg");
      const box = svg.getBoundingClientRect();
      const shown = svg.getClientRects().length > 0 && getComputedStyle(svg).visibility !== "hidden";
      if (shown && (box.width < 4 || box.height < 4)) out.push(`icon "${id}" has no size`);
      if (shown) { try { const b = u.getBBox(); if (b.width === 0 && b.height === 0) blank.push(u); } catch (e) { /* not rendered */ } }
    });
    // An icon can be empty for a moment while it is fading in or the sprite is loading: look again
    if (blank.length) await new Promise((r) => setTimeout(r, 800));
    blank.forEach((u) => {
      if (!u.isConnected || u.closest("svg").getClientRects().length === 0) return;
      const b = u.getBBox();
      if (b.width === 0 && b.height === 0) out.push(`icon "${u.getAttribute("href").split("#")[1]}" draws nothing`);
    });
    return { out, icons };
  }, EMOJI.source);
  found.out.forEach((f) => fail(where, f));
  return found.icons;
}

async function shot(page, name, full = true) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  await page.screenshot({ path: path.join(SHOT_DIR, `${SHOTS}-${name}.png`), fullPage: full });
}

// Click through a minigame: press whatever button moves things along (answers, Next, Check…)
async function playThrough(page, where, size) {
  let icons = 0;
  for (let step = 0; step < 60; step++) {
    if (await page.$(".game-end")) break;
    const clicked = await page.evaluate(() => {
      const app = document.getElementById("app");
      const ok = (b) => !b.disabled && b.offsetParent !== null && !b.closest("[hidden]") && !/back|copy/i.test(b.textContent) && !b.matches("a");
      const prefer = [...app.querySelectorAll("[data-act='next'], [data-act='start'], [data-act='fire'], [data-act='launch'], [data-act='go'], [data-act='run'], [data-act='check'], .btn-next")].filter(ok);
      const answers = [...app.querySelectorAll("button")].filter(ok).filter((b) => !b.matches("[data-act='again'], .sig-play, [data-act='hint']"));
      const b = prefer[0] || answers[0];
      if (!b) return false;
      b.click();
      return true;
    });
    if (step % 4 === 0) icons += await scan(page, `${where} step ${step}`);
    if (!clicked) await page.waitForTimeout(400);
    await page.waitForTimeout(clicked ? 250 : 600);
  }
  await page.waitForTimeout(400);
  icons += await scan(page, `${where} end`);
  return icons;
}

(async () => {
  const browser = await chromium.launch();
  let totalIcons = 0, pages = 0;
  const sizes = [["phone", devices["iPhone 13"]], ["laptop", { viewport: { width: 1280, height: 900 } }]];
  for (const [size, opts] of sizes) {
    const context = await browser.newContext({ ...opts, serviceWorkers: "block", reducedMotion: "reduce" });
    await serve(context);
    const page = await context.newPage();
    let here = "";
    page.on("pageerror", (e) => fail(`${size} ${here}`, `page error: ${e.message}`));
    page.on("console", (m) => { if (m.type() === "error") fail(`${size} ${here}`, `console error: ${m.text()}`); });
    page.on("requestfailed", (r) => fail(`${size} ${here}`, `request failed: ${r.url()}`));
    page.on("response", (r) => { if (r.status() >= 400) fail(`${size} ${here}`, `HTTP ${r.status()} ${r.url()}`); });
    const visit = async (hash, name, wait = 500, reload = false) => {
      here = name;
      await page.goto(`${ORIGIN}/index.html${hash}`);
      if (reload) await page.reload(); // a hash change alone doesn't re-read the save
      await page.waitForTimeout(wait);
      pages++;
      totalIcons += await scan(page, `${size} ${name}`);
    };

    // 1) Brand-new user: the welcome screen, then the first concept with its "Drag this!" hint
    await visit("", "welcome");
    await shot(page, `welcome-${size}`);
    await page.click('[data-act="go"]');
    await page.waitForTimeout(600);
    here = "first concept + hint"; pages++;
    totalIcons += await scan(page, `${size} first concept + hint`);

    // 2) A returning user
    await page.evaluate((s) => localStorage.setItem("superscience.progress", JSON.stringify(s)), SAVE);
    await visit("#", "home", 1200, true);
    await shot(page, `home-${size}`);

    // Sidebar: closed (above) and open (phones use the drawer; laptops always show it)
    if (size === "phone") {
      await page.click("#menu-btn");
      await page.waitForTimeout(400);
      here = "sidebar open"; pages++;
      totalIcons += await scan(page, `${size} sidebar open`);
      await shot(page, `sidebar-open-${size}`, false);
      await page.click(".sb-close");
      await page.waitForTimeout(300);
    } else {
      await page.click('.sb-subject[data-subject="Physics"]');
      await shot(page, `sidebar-${size}`, false);
    }

    // Explore-everything layout of the home screen
    await page.evaluate((s) => localStorage.setItem("superscience.progress", JSON.stringify(Object.assign({}, s, { exploreEverything: true }))), SAVE);
    await visit("#", "home (explore everything)", 1000, true);
    await page.evaluate((s) => localStorage.setItem("superscience.progress", JSON.stringify(s)), SAVE);
    await page.reload();

    // Every concept, answering all of its questions (so each explanation shows)
    const concepts = await page.evaluate(() => window.SuperScience.concepts.map((c) => c.id));
    for (const id of QUICK ? ["projectile"] : ONLY ? [] : concepts) {
      await visit(`#${id}`, `concept ${id}`, 400);
      if (id === "projectile") await shot(page, `concept-${size}`);
      for (let q = 0; q < 12; q++) {
        const opt = await page.$(".quiz-option:not([disabled])");
        if (!opt) break;
        await opt.click();
        await page.waitForTimeout(80);
        totalIcons += await scan(page, `${size} concept ${id} question ${q + 1}`);
        const next = await page.$(".quiz .btn-next");
        if (next) await next.click();
      }
      totalIcons += await scan(page, `${size} concept ${id} score`);
    }

    // Minigames hub and every game, played through to its results screen
    await visit("#games", "minigames hub");
    await shot(page, `minigames-${size}`);
    const games = await page.evaluate(() => window.SuperScience.games.filter((g) => g.status === "live").map((g) => g.id));
    for (const id of ONLY ? [ONLY] : QUICK ? [] : games) { // a named --game= is always visited, even with --quick
      await visit(`#games/${id}`, `game ${id}`, 500);
      if (id === "quiz") { await page.click("[data-subject]:not(.sb-subject)").catch(() => {}); }
      if (ONLY) await shot(page, `game-${id.replace("/", "-")}-start-${size}`);
      totalIcons += await playThrough(page, `${size} game ${id}`, size);
      if (ONLY || id === "biology/dna" || id === "quiz") await shot(page, `game-${id.replace("/", "-")}-end-${size}`);
    }

    // Profile
    await visit("#profile", "profile");
    await shot(page, `profile-${size}`);
    await context.close();
  }
  await browser.close();

  console.log(`Checked ${pages} screens, ${totalIcons} icons drawn.`);
  // Also check the source files: no emoji anywhere in what the app shows (the "Copy my score"
  // share text is allowed to keep its emoji, because it is pasted into Instagram)
  const SHARE = /shareLine = |function shareText|return `I got /;
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    ["node_modules", ".git", "tools", "tests", "screenshots"].includes(d.name) ? [] : d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]);
  for (const file of walk(ROOT).filter((f) => /\.(js|html|css|json|svg)$/.test(f))) {
    fs.readFileSync(file, "utf8").split("\n").forEach((line, i) => {
      if (EMOJI.test(line) && !SHARE.test(line)) fail(`source ${path.relative(ROOT, file)}:${i + 1}`, line.trim().slice(0, 80));
    });
  }

  if (problems.length) {
    console.log(`\n${problems.length} problem(s):`);
    [...new Set(problems)].forEach((p) => console.log("  ✗ " + p));
    process.exit(1);
  }
  console.log("No emoji, no console errors, every icon renders.");
})();
