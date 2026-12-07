/* Dev tool (not part of the website): rebuilds icons/sprite.svg from Lucide's official SVG files.
 * Usage (from tools/e2e):  npm install  then  node make-sprite.js
 * To add an icon: add its Lucide name (see lucide.dev/icons) to ICONS below and run this again.
 */
const fs = require("fs");
const path = require("path");

const ICONS = [
  // Sidebar, header and navigation
  "house", "layers", "gamepad-2", "user", "volume-2", "volume-x", "menu", "x", "chevron-right",
  // Subjects
  "sigma", "atom", "flask-conical", "dna",
  // Power level, XP and progress
  "flame", "zap", "sparkles", "lock", "check", "star", "play", "chart-no-axes-column", "calendar-days",
  // Minigames (hub, mixed challenge and signature games)
  "shuffle", "timer", "target", "eye", "chart-line", "search", "crosshair", "magnet", "dices", "scale",
  // Inside games
  "alarm-clock", "medal", "rocket", "brick-wall", "test-tube", "microscope", "triangle-alert", "book-open",
  "dice-5", "coins", "cake", "heart", "spade", "diamond", "hammer", "feather",
  // Physics signature games 3–7 (Orbit Launcher, Charge Steering, Collision Predictor, Energy Coaster,
  // Laser Refraction) and things inside them
  "orbit", "diff", "arrow-right-left", "roller-coaster", "flashlight", "circle-plus", "circle-minus", "flag", "rotate-ccw",
  "radius", "chart-column-big", "spline", "puzzle", "trending-up",
  // Chemistry signature games 2–6 (Titration Timing, Mole Master, Trend Tapper, Equilibrium Balancer, Reaction Racer)
  "pipette", "weight", "grid-3x3", "refresh-ccw-dot", "gauge", "arrow-left", "arrow-right", "equal",
  "flower", "thermometer", "bug", "rabbit", "droplets",
  // Welcome screen and hints
  "hand", "graduation-cap", "pointer",
];

const dir = path.join(path.dirname(require.resolve("lucide-static/package.json")), "icons");
const version = require("lucide-static/package.json").version;
const symbols = ICONS.map((name) => {
  const file = path.join(dir, name + ".svg");
  if (!fs.existsSync(file)) throw new Error(`Lucide has no icon called "${name}"`);
  const inner = fs.readFileSync(file, "utf8").replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "").trim().replace(/\s*\n\s*/g, "");
  return `  <symbol id="${name}" viewBox="0 0 24 24">${inner}</symbol>`;
});
const out = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <!-- Icons from Lucide v${version} (https://lucide.dev), ISC licence: see LICENSES.md. Built by tools/e2e/make-sprite.js -->
${symbols.join("\n")}
</svg>
`;
fs.writeFileSync(path.join(__dirname, "..", "..", "icons", "sprite.svg"), out);
console.log(`icons/sprite.svg: ${ICONS.length} icons from Lucide v${version}`);
