/* Dev tool (not part of the website): checks the logo and app icons in a real browser.
 *
 * Usage (from tools/icons):  npm install   then
 *   node check-logo.js                                   test the files on this computer
 *   node check-logo.js https://super-science.vercel.app  test the live site
 *
 * At a phone size and a laptop size it:
 *   - opens the welcome screen (brand-new visitor) and the home screen (returning visitor)
 *   - checks the logo mark in the header, the sidebar and the welcome screen has loaded, is visible,
 *     is about the right size and is square (not stretched)
 *   - fails on any console error, page error or failed request
 *   - saves screenshots to screenshots/logo-*.png (git ignores that folder)
 * Then it fetches manifest.json and checks every icon address returns 200 and has the pixel size it
 * claims, plus favicon.ico, apple-touch-icon.png and og-image.png.
 */
const fs = require("fs");
const path = require("path");
const http = require("http");
const { chromium, devices } = require("playwright");

const ROOT = path.resolve(__dirname, "..", "..");
const SHOT_DIR = path.join(ROOT, "screenshots");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png", ".ico": "image/x-icon" };
const problems = [];
const fail = (where, what) => problems.push(`${where}: ${what}`);

// A tiny web server for the repo folder (so the check sees real HTTP status codes)
function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
      if (p.endsWith("/")) p += "index.html";
      const file = path.join(ROOT, p);
      if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end("not found"); }
      res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
      res.end(fs.readFileSync(file));
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

// Check one logo image on the page
async function checkLogo(page, where, selector, min, max) {
  const info = await page.evaluate((sel) => {
    const img = document.querySelector(sel);
    if (!img) return null;
    const r = img.getBoundingClientRect();
    const s = getComputedStyle(img);
    return { complete: img.complete, natural: [img.naturalWidth, img.naturalHeight], box: [r.width, r.height], top: r.top, opacity: s.opacity, visible: img.getClientRects().length > 0 && s.visibility !== "hidden" };
  }, selector);
  if (!info) return fail(where, `${selector} not found`);
  if (!info.complete || !info.natural[0]) fail(where, `${selector} did not load`);
  if (!info.visible || Number(info.opacity) < 0.99) fail(where, `${selector} is not visible (opacity ${info.opacity})`);
  const [w, h] = info.box;
  if (Math.abs(w - h) > 0.5) fail(where, `${selector} is stretched: ${w}x${h}`);
  if (w < min || w > max) fail(where, `${selector} is ${w}px wide, expected ${min}-${max}px`);
  console.log(`  ${where}: ${selector} ${w}x${h}px, loaded, visible`);
}

(async () => {
  const server = process.argv[2] ? null : await startServer();
  const BASE = (process.argv[2] || `http://127.0.0.1:${server.address().port}`).replace(/\/$/, "");
  console.log(`Checking ${BASE}`);
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  const browser = await chromium.launch();

  const sizes = [["phone", devices["iPhone 13"]], ["laptop", { viewport: { width: 1280, height: 800 } }]];
  for (const [size, opts] of sizes) {
    const context = await browser.newContext({ ...opts, serviceWorkers: "block" });
    const page = await context.newPage();
    let here = "";
    page.on("pageerror", (e) => fail(`${size} ${here}`, `page error: ${e.message}`));
    page.on("console", (m) => { if (m.type() === "error") fail(`${size} ${here}`, `console error: ${m.text()}`); });
    page.on("requestfailed", (r) => fail(`${size} ${here}`, `request failed: ${r.url()}`));
    page.on("response", (r) => { if (r.status() >= 400) fail(`${size} ${here}`, `HTTP ${r.status()} ${r.url()}`); });

    // Brand-new visitor: the welcome screen with the big logo (wait for its fade-in to finish)
    here = "welcome";
    await page.goto(`${BASE}/`);
    await page.waitForSelector(".welcome-logo");
    await page.waitForTimeout(1300);
    await checkLogo(page, `${size} welcome`, ".welcome-logo", 80, 112);
    await checkLogo(page, `${size} welcome`, ".site-header .logo-mark", 28, 32);
    await page.screenshot({ path: path.join(SHOT_DIR, `logo-welcome-${size}.png`) });

    // Returning visitor: skip the welcome screen, then look at the header and the sidebar
    here = "home";
    await page.click('[data-act="skip"]');
    await page.goto(`${BASE}/#`);
    await page.waitForTimeout(600);
    await checkLogo(page, `${size} home`, ".site-header .logo-mark", 28, 32);
    await page.screenshot({ path: path.join(SHOT_DIR, `logo-header-${size}.png`), clip: { x: 0, y: 0, width: page.viewportSize().width, height: 200 } });
    if (size === "phone") { await page.click("#menu-btn"); await page.waitForTimeout(500); }
    await checkLogo(page, `${size} sidebar`, ".sb-logo .logo-mark", 28, 32);
    await page.screenshot({ path: path.join(SHOT_DIR, `logo-sidebar-${size}.png`) });
    await context.close();
  }

  // Every icon in manifest.json, plus the other icon files: status 200 and the right pixel size
  const page = await browser.newPage();
  await page.goto(`${BASE}/`);
  const results = await page.evaluate(async () => {
    const manifest = await (await fetch("manifest.json", { cache: "no-store" })).json();
    const list = manifest.icons.map((i) => ({ src: i.src, sizes: i.sizes, type: i.type }));
    list.push({ src: "icons/apple-touch-icon.png", sizes: "180x180" }, { src: "og-image.png", sizes: "1200x630" }, { src: "favicon.ico", sizes: "48x48" }, { src: "icons/logo-mark.svg", sizes: "any" }, { src: "icons/favicon.svg", sizes: "any" });
    const out = [];
    for (const icon of list) {
      const res = await fetch(icon.src, { cache: "no-store" });
      let size = "";
      if (res.ok) {
        const blob = await res.blob();
        const bmp = await createImageBitmap(blob).catch(() => null); // the largest image in an .ico
        if (bmp) size = `${bmp.width}x${bmp.height}`;
        else { // SVGs: draw through an <img>
          size = await new Promise((done) => { const im = new Image(); im.onload = () => done(`${im.naturalWidth}x${im.naturalHeight}`); im.onerror = () => done("broken"); im.src = URL.createObjectURL(blob); });
        }
      }
      out.push({ ...icon, status: res.status, size, name: manifest.name });
    }
    return out;
  });
  for (const r of results) {
    const ok = r.status === 200 && (r.sizes === "any" ? r.size && r.size !== "broken" : r.size === r.sizes);
    console.log(`  ${ok ? "ok" : "BAD"}  ${r.src}  HTTP ${r.status}  ${r.size}${r.sizes === "any" ? " (SVG)" : ""}`);
    if (!ok) fail("icons", `${r.src}: HTTP ${r.status}, ${r.size || "no image"} (expected ${r.sizes})`);
  }
  if (results[0].name !== "Super Science") fail("manifest", `name is "${results[0].name}"`);

  await browser.close();
  if (server) server.close();
  if (problems.length) {
    console.log(`\n${problems.length} problem(s):`);
    [...new Set(problems)].forEach((p) => console.log("  ✗ " + p));
    process.exit(1);
  }
  console.log("\nLogo OK: visible and square everywhere, every icon returns 200 at the right size, no console errors.");
})();
