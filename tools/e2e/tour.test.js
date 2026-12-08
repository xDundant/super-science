/* Dev test (not part of the website): the first-time guided tour and landing on Home after the welcome screen.
 * Usage (from tools/e2e):  npm install   then   node tour.test.js     (or: npm run test:tour)
 * Runs at a 390 px wide phone, plus one laptop check. Files are served straight from disk (no web server).
 * Checks:
 *   - finishing the welcome screen lands on #home (not a concept); reload and Back behave
 *   - the tour shows right after the welcome screen, and every step's spotlight surrounds a real element
 *   - the bubble is always fully on screen; focus stays inside it; Esc closes it
 *   - Skip, Esc and finishing ("Let's go") all save tourDone; it doesn't come back on reload
 *   - "Replay tour" in the menu starts it again (from Home and from another page)
 *   - players who finished the welcome screen before the tour existed (older saves) don't get it automatically
 *   - a missing element's step is skipped instead of breaking
 *   - reduced motion: no animation, still works
 */
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const { chromium } = require("playwright");

const ROOT = process.env.SS_ROOT ? path.resolve(process.env.SS_ROOT) : path.resolve(__dirname, "..", "..");
const ORIGIN = "http://super-science.test";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png" };
const KEY = "superscience.progress";
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

let browser;
async function open(opts = PHONE, save = null) {
  const context = await browser.newContext({ ...opts, serviceWorkers: "block" });
  await context.route(`${ORIGIN}/**`, (r) => {
    let p = decodeURIComponent(new URL(r.request().url()).pathname);
    if (p.endsWith("/")) p += "index.html";
    const file = path.join(ROOT, p);
    if (!file.startsWith(ROOT) || !fs.existsSync(file)) return r.fulfill({ status: 404, body: "not found" });
    r.fulfill({ status: 200, contentType: TYPES[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
  });
  if (save) await context.addInitScript(([k, v]) => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("seeded", "1"); } }, [KEY, JSON.stringify(save)]);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.errors = errors;
  return page;
}
const saved = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || "null"), KEY);
const tourOpen = (page) => page.evaluate(() => window.SuperScience.tour.running);
const waitTour = (page) => page.waitForFunction(() => window.SuperScience.tour.running, null, { timeout: 3000 });
const waitGone = (page) => page.waitForFunction(() => !document.querySelector(".tour"), null, { timeout: 3000 });
const settle = (page) => page.waitForTimeout(900); // scrolling / sliding / spotlight move

async function welcome(page) {
  await page.goto(`${ORIGIN}/index.html`);
  await page.waitForSelector(".welcome");
  await page.click('.welcome [data-subject="Physics"]');
  await page.click('.welcome [data-act="go"]');
}

// The step on screen: its spotlight must surround the element(s) the step points at, and the bubble must be on screen
async function checkStep(page, label) {
  const s = await page.evaluate(() => {
    const SS = window.SuperScience;
    const els = SS.tour.targets;
    const rect = (r) => ({ l: r.left, t: r.top, r: r.right, b: r.bottom });
    const spot = rect(document.querySelector(".tour-spot").getBoundingClientRect());
    const card = rect(document.querySelector(".tour-card").getBoundingClientRect());
    const t = els.map((el) => rect(el.getBoundingClientRect()));
    const u = t.length ? { l: Math.min(...t.map((x) => x.l)), t: Math.min(...t.map((x) => x.t)), r: Math.max(...t.map((x) => x.r)), b: Math.max(...t.map((x) => x.b)) } : null;
    return {
      count: document.querySelector(".tour-count").textContent, title: document.querySelector(".tour-title").textContent.trim(),
      connected: els.every((el) => el.isConnected && document.contains(el)), n: els.length, spot, card, u,
      vw: document.documentElement.clientWidth, vh: window.innerHeight,
      focusInside: document.querySelector(".tour-card").contains(document.activeElement),
    };
  });
  const where = `${label} (${s.count} ${s.title})`;
  assert.ok(s.focusInside, `${where}: focus is inside the bubble`);
  assert.ok(s.card.l >= 0 && s.card.t >= 0 && s.card.r <= s.vw && s.card.b <= s.vh, `${where}: bubble fully on screen ${JSON.stringify(s.card)}`);
  if (s.n) {
    assert.ok(s.connected, `${where}: points at a real element on the page`);
    // spotlight surrounds the element (allowing for clipping at the screen edges)
    const clip = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
    const tol = 2;
    assert.ok(s.spot.l <= clip(s.u.l, 4, s.vw) + tol && s.spot.t <= clip(s.u.t, 4, s.vh) + tol &&
      s.spot.r >= clip(s.u.r, 0, s.vw - 4) - tol && s.spot.b >= clip(s.u.b, 0, s.vh - 4) - tol, `${where}: spotlight ${JSON.stringify(s.spot)} surrounds ${JSON.stringify(s.u)}`);
    assert.ok(s.u.b > 0 && s.u.t < s.vh, `${where}: the element was scrolled into view`);
  }
  return s;
}

async function walk(page, label) {
  const titles = [];
  for (let i = 0; i < 10 && (await tourOpen(page)); i++) {
    await settle(page);
    const s = await checkStep(page, label);
    titles.push(s.title);
    const [n, total] = s.count.split(" of ").map(Number);
    assert.strictEqual(n, i + 1, `${label}: step count`);
    const next = await page.textContent(".tour-next");
    assert.strictEqual(next, n === total ? "Let's go" : "Next", `${label}: button on step ${n}`);
    assert.strictEqual(await page.isVisible(".tour-back"), n > 1, `${label}: Back only after step 1`);
    await page.click(".tour-next");
  }
  await waitGone(page);
  return titles;
}

(async () => {
  browser = await chromium.launch();
  const results = [];
  const test = async (name, fn) => { await fn(); results.push(name); console.log(`  ✓ ${name}`); };

  await test("welcome screen lands on #home; reload and Back behave", async () => {
    const page = await open();
    await page.goto(`${ORIGIN}/index.html`).catch(() => {});
    await welcome(page);
    await page.waitForSelector(".home-greet");
    assert.strictEqual(await page.evaluate(() => location.hash), "#home");
    assert.ok(!(await page.$(".concept")), "no concept page");
    await waitTour(page);
    await page.keyboard.press("Escape"); await waitGone(page);
    await page.reload(); await page.waitForSelector(".home-greet");
    assert.strictEqual(await page.evaluate(() => location.hash), "#home");
    assert.ok(!(await page.$(".welcome")), "no welcome screen after reload");
    await page.click("#app .home-grid .card"); await page.waitForSelector(".concept");
    await page.goBack(); await page.waitForSelector(".home-greet");
    assert.ok(!(await page.$(".welcome")), "Back returns to Home, not the welcome screen");
    assert.deepStrictEqual(page.errors, []);
    await page.context().close();
  });

  await test("tour shows after the welcome screen; every step highlights a real element; finishing saves done", async () => {
    const page = await open();
    await welcome(page);
    await waitTour(page);
    assert.strictEqual((await saved(page)).tourDone, false);
    const titles = await walk(page, "phone");
    assert.deepStrictEqual(titles, ["Welcome to Super Science!", "Your next step", "Your power level", "The menu", "Minigames", "Your concepts"]);
    assert.strictEqual((await saved(page)).tourDone, true, "Let's go saves tourDone");
    assert.ok(!(await page.evaluate(() => document.body.classList.contains("drawer-open"))), "menu closed again");
    await page.reload(); await page.waitForSelector(".home-greet"); await page.waitForTimeout(800);
    assert.ok(!(await tourOpen(page)), "doesn't come back on reload");
    assert.deepStrictEqual(page.errors, []);
    await page.context().close();
  });

  await test("Back goes to the previous step; Tab stays in the bubble", async () => {
    const page = await open();
    await welcome(page); await waitTour(page);
    await page.click(".tour-next"); await page.click(".tour-next"); await settle(page);
    assert.ok((await page.textContent(".tour-count")).startsWith("3 of"));
    await page.click(".tour-back"); await settle(page);
    assert.ok((await page.textContent(".tour-count")).startsWith("2 of"));
    for (let i = 0; i < 7; i++) {
      await page.keyboard.press(i % 2 ? "Shift+Tab" : "Tab");
      assert.ok(await page.evaluate(() => document.querySelector(".tour-card").contains(document.activeElement)), "focus trapped");
    }
    await page.context().close();
  });

  await test("Skip saves done and it doesn't reappear on reload", async () => {
    const page = await open();
    await welcome(page); await waitTour(page);
    await page.click(".tour-next"); await settle(page);
    await page.click(".tour-skip"); await waitGone(page);
    assert.strictEqual((await saved(page)).tourDone, true);
    await page.reload(); await page.waitForSelector(".home-greet"); await page.waitForTimeout(800);
    assert.ok(!(await tourOpen(page)));
    await page.context().close();
  });

  await test("Esc closes it (even with the menu open for the Minigames step) and saves done", async () => {
    const page = await open();
    await welcome(page); await waitTour(page);
    for (let i = 0; i < 4; i++) { await page.click(".tour-next"); await settle(page); }
    assert.strictEqual(await page.evaluate(() => document.querySelector(".tour-title").textContent.trim()), "Minigames");
    await page.keyboard.press("Escape"); await waitGone(page);
    assert.strictEqual((await saved(page)).tourDone, true);
    assert.ok(!(await page.evaluate(() => document.body.classList.contains("drawer-open"))), "menu closed");
    await page.context().close();
  });

  await test("Replay tour in the menu works, from Home and from another page", async () => {
    const page = await open();
    await welcome(page); await waitTour(page);
    await page.click(".tour-skip"); await waitGone(page);
    await page.click("#menu-btn"); await page.waitForTimeout(400);
    await page.click('#sidebar [data-act="tour"]'); await waitTour(page);
    assert.ok((await page.textContent(".tour-count")).startsWith("1 of"));
    await walk(page, "replay from Home");
    await page.goto(`${ORIGIN}/index.html#games`); await page.waitForSelector(".concept");
    await page.click("#menu-btn"); await page.waitForTimeout(400);
    await page.click('#sidebar [data-act="tour"]'); await waitTour(page);
    assert.strictEqual(await page.evaluate(() => location.hash), "#home", "went to Home first");
    await page.click(".tour-skip"); await waitGone(page);
    assert.deepStrictEqual(page.errors, []);
    await page.context().close();
  });

  await test("existing players (a save from before the tour) don't see it automatically", async () => {
    const today = new Date().toISOString().slice(0, 10);
    const page = await open(PHONE, { version: 25, xp: 120, streak: 1, lastActiveDate: today, seenConcepts: ["taylor"], subjects: ["Maths"], goal: "hsc", onboardingDone: true, lastConceptId: "taylor" });
    await page.goto(`${ORIGIN}/index.html`); await page.waitForSelector(".home-greet"); await page.waitForTimeout(800);
    assert.ok(!(await tourOpen(page)));
    assert.strictEqual((await saved(page)).tourDone, true, "migrated to tourDone");
    await page.context().close();
  });

  await test("a missing element's step is skipped instead of breaking", async () => {
    const page = await open();
    await welcome(page); await waitTour(page);
    await page.click(".tour-skip"); await waitGone(page);
    await page.evaluate(() => { document.getElementById("power").remove(); window.SuperScience.tour.replay(); });
    await waitTour(page);
    const titles = await walk(page, "missing power badge");
    assert.ok(!titles.includes("Your power level") && titles.length === 5, titles.join(", "));
    assert.deepStrictEqual(page.errors, []);
    await page.context().close();
  });

  await test("reduced motion: the tour still works, with no animation", async () => {
    const page = await open({ ...PHONE, reducedMotion: "reduce" });
    await welcome(page); await waitTour(page);
    assert.strictEqual(await page.evaluate(() => getComputedStyle(document.querySelector(".tour-card")).animationName), "none");
    const titles = await walk(page, "reduced motion");
    assert.strictEqual(titles.length, 6);
    await page.context().close();
  });

  await test("laptop: the menu step is skipped (the sidebar is always there), the rest work", async () => {
    const page = await open({ viewport: { width: 1280, height: 800 } });
    await welcome(page); await waitTour(page);
    const titles = await walk(page, "laptop");
    assert.deepStrictEqual(titles, ["Welcome to Super Science!", "Your next step", "Your power level", "Minigames", "Your concepts"]);
    await page.context().close();
  });

  await browser.close();
  console.log(`All ${results.length} tour checks passed ✅`);
})().catch(async (e) => { console.error("✗", e.message); if (browser) await browser.close(); process.exit(1); });
