// Run with:  node tests/icons.test.js
// The logo and app icons: every file exists, has the pixel size it claims, is linked from
// index.html / manifest.json, and is cached for offline use in sw.js.
// (The icon files themselves are made by tools/icons/make-icons.js.)
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const exists = (f) => fs.existsSync(path.join(root, f));

// Width and height straight from a PNG file's header
function pngSize(file) {
  const b = fs.readFileSync(path.join(root, file));
  assert.strictEqual(b.toString("ascii", 1, 4), "PNG", `${file} is not a PNG`);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

const html = read("index.html");
const sw = read("sw.js");
const cached = [...sw.matchAll(/^\s*"([^"]+)",?$/gm)].map((m) => m[1]);
const manifest = JSON.parse(read("manifest.json"));

// Manifest: name, colours, and every icon the right size
assert.strictEqual(manifest.name, "Super Science");
assert.strictEqual(manifest.background_color, "#000000");
assert.strictEqual(manifest.theme_color, "#000000");
for (const icon of manifest.icons) {
  assert.ok(exists(icon.src), `manifest icon ${icon.src} doesn't exist`);
  assert.ok(cached.includes(icon.src), `manifest icon ${icon.src} isn't cached in sw.js`);
  if (icon.type === "image/png") {
    const [w, h] = pngSize(icon.src);
    assert.strictEqual(`${w}x${h}`, icon.sizes, `${icon.src} is ${w}x${h}, manifest says ${icon.sizes}`);
  }
}
for (const size of ["192x192", "512x512"]) {
  for (const purpose of ["any", "maskable"]) {
    assert.ok(manifest.icons.some((i) => i.sizes === size && i.purpose === purpose), `manifest needs a ${size} ${purpose} icon`);
  }
}

// Other icon files
assert.deepStrictEqual(pngSize("icons/apple-touch-icon.png"), [180, 180]);
assert.deepStrictEqual(pngSize("og-image.png"), [1200, 630]);
const ico = fs.readFileSync(path.join(root, "favicon.ico"));
assert.strictEqual(ico.readUInt16LE(2), 1, "favicon.ico isn't an icon file");
const icoSizes = Array.from({ length: ico.readUInt16LE(4) }, (_, i) => ico[6 + 16 * i]).sort((a, b) => a - b);
assert.deepStrictEqual(icoSizes, [16, 32, 48], "favicon.ico should hold 16, 32 and 48 px");
for (const f of ["icons/logo.svg", "icons/logo-mark.svg", "icons/logo-black.svg", "icons/favicon.svg"]) {
  assert.ok(/^<svg [^>]*viewBox="[-\d. ]+"/.test(read(f)), `${f} should be an SVG with a viewBox`);
}

// index.html links them, and the logo mark is shown in the header
for (const f of ["favicon.ico", "icons/favicon.svg", "icons/apple-touch-icon.png", "icons/logo-mark.svg"]) {
  assert.ok(html.includes(`"${f}"`), `index.html should use ${f}`);
}
for (const tag of ["og:title", "og:description", "og:image", "twitter:card", "twitter:image"]) {
  assert.ok(html.includes(`"${tag}"`), `index.html is missing the ${tag} meta tag`);
}
assert.ok(/og:image" content="https:\/\/[^"]+\/og-image\.png"/.test(html), "og:image must be a full https address");

// Cached for offline use
for (const f of ["icons/logo-mark.svg", "favicon.ico", "icons/favicon.svg", "icons/apple-touch-icon.png"]) {
  assert.ok(cached.includes(f), `${f} isn't cached in sw.js`);
}
assert.ok(!exists("icons/icon.svg") && !html.includes("icons/icon.svg"), "the old Σ icon should be gone");

console.log("All icon tests passed ✅");
