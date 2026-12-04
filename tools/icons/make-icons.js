/* Dev tool (not part of the website): builds the Super Science logo and every icon file from ONE set
 * of numbers, so they always match.
 *
 * Usage (from tools/icons):  npm install   then   node make-icons.js
 *   (Playwright is used only to turn the SVGs into PNGs with a real browser: no other image library.)
 *
 * It writes (paths from the top of the repo):
 *   icons/logo.svg, icons/logo-mark.svg   the atom on a transparent background (logo.svg = logo-mark.svg)
 *   icons/logo-black.svg                  the atom on a solid black square (like the approved artwork)
 *   icons/favicon.svg                     browser-tab icon (black rounded square, slightly thicker lines)
 *   icons/icon-192.png, icons/icon-512.png                    PWA icons, black background
 *   icons/icon-maskable-192.png, icons/icon-maskable-512.png  logo inside the central 80% "safe zone"
 *   icons/apple-touch-icon.png (180x180)
 *   favicon.ico (16, 32 and 48 px inside one file)
 *   og-image.png (1200x630)                social preview for links shared on Instagram, X, iMessage...
 */
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..", "..");
const out = (p) => path.join(ROOT, p);

/* ---------- The logo, measured from the approved 550x550 artwork (nucleus at 0,0) ---------- */
const LOGO = {
  a: 190,              // orbit half-length (long way)
  b: 80,               // orbit half-width (short way)
  angles: [0, 60, 120], // three equal orbits, each turned 60 degrees from the last
  stroke: 10,          // orbit line thickness
  nucleus: 44,         // nucleus radius
  electron: 15,        // electron radius
  gap: 5,              // black gap between an electron and its orbit line
  // one electron on each orbit: [which orbit (angle), position round it (radians)].
  // The top one sits at the top of the upright orbit; the bottom-right one is a mirror image of the bottom-left.
  electrons: [[0, -Math.PI / 2], [60, 1.229], [-60, Math.PI - 1.229]],
  from: "#FFB300",     // amber (left) ...
  to: "#FFD54F",       // ... to yellow (right)
  black: "#000000",
};

const r2 = (n) => Math.round(n * 100) / 100;
// A point on an orbit turned `deg` degrees (0 = standing upright)
function orbitPoint(deg, t, L = LOGO) {
  const th = (deg * Math.PI) / 180;
  return [L.b * Math.cos(t) * Math.cos(th) - L.a * Math.sin(t) * Math.sin(th), L.b * Math.cos(t) * Math.sin(th) + L.a * Math.sin(t) * Math.cos(th)];
}
// An orbit as a path (two half-ellipse arcs). Drawn as a path rather than a rotated <ellipse>, so the
// colour gradient runs left to right across the whole logo instead of turning with each orbit.
function orbitPath(deg, L = LOGO) {
  const [x1, y1] = orbitPoint(deg, -Math.PI / 2, L);
  const [x2, y2] = orbitPoint(deg, Math.PI / 2, L);
  const rot = deg + 90; // the arc's x-axis follows the long side of the orbit
  return `M${r2(x1)} ${r2(y1)}A${L.a} ${L.b} ${rot} 1 1 ${r2(x2)} ${r2(y2)}A${L.a} ${L.b} ${rot} 1 1 ${r2(x1)} ${r2(y1)}Z`;
}
// How far the drawing reaches from the nucleus (used to size the icons)
function reach(L = LOGO) {
  let r = 0;
  for (const deg of L.angles) for (let i = 0; i < 720; i++) { const [x, y] = orbitPoint(deg, (i / 720) * 2 * Math.PI, L); r = Math.max(r, Math.hypot(x, y) + L.stroke / 2); }
  for (const [deg, t] of L.electrons) { const [x, y] = orbitPoint(deg, t, L); r = Math.max(r, Math.hypot(x, y) + L.electron); }
  return r;
}

/* The atom's shapes (no <svg> wrapper). `id` keeps gradient ids unique if two logos share a page. */
function atom(L = LOGO, id = "ss") {
  const span = L.a + L.stroke; // the orbit gradient runs from the far left to the far right of the logo
  const dots = L.electrons.map(([deg, t]) => orbitPoint(deg, t, L).map(r2));
  return `<defs>
    <linearGradient id="${id}-o" gradientUnits="userSpaceOnUse" x1="${-span}" y1="0" x2="${span}" y2="0"><stop offset="0" stop-color="${L.from}"/><stop offset="1" stop-color="${L.to}"/></linearGradient>
    <linearGradient id="${id}-d" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${L.from}"/><stop offset="1" stop-color="${L.to}"/></linearGradient>
    <mask id="${id}-gap" maskUnits="userSpaceOnUse" x="-300" y="-300" width="600" height="600"><rect x="-300" y="-300" width="600" height="600" fill="#fff"/>${dots.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${L.electron + L.gap}"/>`).join("")}</mask>
  </defs>
  <g fill="none" stroke="url(#${id}-o)" stroke-width="${L.stroke}" mask="url(#${id}-gap)">${L.angles.map((d) => `<path d="${orbitPath(d, L)}"/>`).join("")}</g>
  <circle r="${L.nucleus}" fill="url(#${id}-d)"/>
  ${dots.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${L.electron}" fill="url(#${id}-d)"/>`).join("")}`;
}

// The full SVG. size = viewBox width/height (the atom is ~400 units across, so 550 copies the artwork),
// background: null (transparent) or a colour; radius rounds the background's corners.
function svg({ size = 420, background = null, radius = 0, L = LOGO, id = "ss", title = "Super Science" } = {}) {
  const h = size / 2;
  const bg = background ? `<rect x="${-h}" y="${-h}" width="${size}" height="${size}" rx="${radius}" fill="${background}"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-h} ${-h} ${size} ${size}" role="img" aria-label="${title}"><title>${title}</title>${bg}${atom(L, id)}</svg>\n`;
}

/* ---------- favicon.ico: PNG images packed into one .ico file ---------- */
function ico(pngs) { // pngs: [{ size, data }]
  const head = Buffer.alloc(6 + 16 * pngs.length);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(pngs.length, 4);
  let offset = head.length;
  pngs.forEach(({ size, data }, i) => {
    const e = 6 + 16 * i;
    head.writeUInt8(size >= 256 ? 0 : size, e); head.writeUInt8(size >= 256 ? 0 : size, e + 1);
    head.writeUInt8(0, e + 2); head.writeUInt8(0, e + 3);
    head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(data.length, e + 8); head.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([head, ...pngs.map((p) => p.data)]);
}

(async () => {
  const R = reach();
  const write = (p, s) => { fs.writeFileSync(out(p), s); console.log("wrote", p); };

  // 1) SVGs
  const mark = svg({ size: 420 });
  write("icons/logo-mark.svg", mark);
  write("icons/logo.svg", mark);
  write("icons/logo-black.svg", svg({ size: 550, background: LOGO.black }));
  // Tiny sizes: fill more of the square and use thicker lines so it still reads as an atom at 16 px
  const THICK = Object.assign({}, LOGO, { stroke: 16, electron: 19, gap: 5, nucleus: 46 });
  write("icons/favicon.svg", svg({ size: 2 * reach(THICK) + 24, background: LOGO.black, radius: 70, L: THICK }));

  // 2) PNGs, drawn by Chromium at exact pixel sizes
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  async function png(svgText, px) {
    await page.setViewportSize({ width: px, height: px });
    await page.setContent(`<html><body style="margin:0;background:transparent">${svgText.replace("<svg ", `<svg width="${px}" height="${px}" style="display:block" `)}</body></html>`);
    return page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: px, height: px } });
  }
  // "any" icons: the logo fills about 76% of the square, like the approved artwork
  const anyIcon = svg({ size: (2 * R) / 0.76, background: LOGO.black });
  // maskable: the whole logo sits inside the central safe circle (radius 40% of the square), with a margin
  const maskable = svg({ size: (2 * R) / 0.72, background: LOGO.black });
  // apple-touch-icon: iOS rounds the corners itself, so keep a little more room
  const apple = svg({ size: (2 * R) / 0.72, background: LOGO.black });
  const smallIcon = svg({ size: 2 * reach(THICK) + 16, background: LOGO.black, L: THICK });

  const files = [
    ["icons/icon-192.png", anyIcon, 192], ["icons/icon-512.png", anyIcon, 512],
    ["icons/icon-maskable-192.png", maskable, 192], ["icons/icon-maskable-512.png", maskable, 512],
    ["icons/apple-touch-icon.png", apple, 180],
  ];
  for (const [p, s, px] of files) write(p, await png(s, px));
  const icoParts = [];
  for (const px of [16, 32, 48]) icoParts.push({ size: px, data: await png(smallIcon, px) });
  write("favicon.ico", ico(icoParts));

  // 3) Social preview: logo on the left, the wordmark on the right (same bold italic style as the app)
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.setContent(`<html><head><style>
    html, body { margin: 0; width: 1200px; height: 630px; background: #000; overflow: hidden; }
    body { display: flex; align-items: center; gap: 56px; padding: 0 80px 0 96px; box-sizing: border-box;
           font-family: Inter, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
    .mark { width: 420px; height: 420px; flex: none; }
    .mark svg { width: 100%; height: 100%; display: block; }
    h1 { margin: 0; font-size: 118px; line-height: 0.98; font-weight: 900; font-style: italic; letter-spacing: 0.02em; color: #FFB300;
         text-shadow: 0 0 28px rgba(255, 179, 0, 0.35); }
    h1 span { display: block; color: #fff; text-shadow: 0 0 28px rgba(77, 217, 255, 0.25); }
    p { margin: 26px 0 0; font-size: 38px; font-weight: 700; color: #A9B4D6; }
  </style></head><body>
    <div class="mark">${mark}</div>
    <div><h1>SUPER<span>SCIENCE</span></h1><p>Play with maths and science</p></div>
  </body></html>`);
  await page.evaluate(() => document.fonts.ready);
  write("og-image.png", await page.screenshot({ clip: { x: 0, y: 0, width: 1200, height: 630 } }));

  await browser.close();
  console.log(`Logo reach: ${r2(R)} units from the nucleus.`);
})();
