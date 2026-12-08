/* Super Science service worker: makes the app work offline.
 * When you change any file, bump CACHE_VERSION so phones get the new version.
 */
const CACHE_VERSION = "super-science-v47";
const FILES = [
  "./",
  "index.html",
  "style.css",
  "sound/sfx.js",
  "core.js",
  "concepts/taylor.js",
  "concepts/vectors.js",
  "concepts/projectile.js",
  "concepts/euler-e.js",
  "concepts/euler-identity.js",
  "concepts/integration.js",
  "concepts/centripetal.js",
  "concepts/terminal-velocity.js",
  "concepts/pendulum.js",
  "concepts/ph.js",
  "concepts/gas.js",
  "concepts/atom.js",
  "concepts/natural-selection.js",
  "concepts/punnett.js",
  "concepts/enzymes.js",
  "xp/config.js",
  "xp/engine.js",
  "xp/storage.js",
  "xp/ui.js",
  "quiz.js",
  "questions/taylor.js",
  "questions/vectors.js",
  "questions/projectile.js",
  "questions/euler-e.js",
  "questions/euler-identity.js",
  "questions/integration.js",
  "questions/centripetal.js",
  "questions/terminal-velocity.js",
  "questions/pendulum.js",
  "questions/ph.js",
  "questions/gas.js",
  "questions/atom.js",
  "questions/natural-selection.js",
  "questions/punnett.js",
  "questions/enzymes.js",
  "games/kit.js",
  "games/hub.js",
  "games/quiz.js",
  "games/data/estimate.js",
  "games/estimate.js",
  "games/data/predict.js",
  "games/predict.js",
  "games/data/match.js",
  "games/match.js",
  "games/data/mistake.js",
  "games/mistake.js",
  "games/data/target.js",
  "games/target.js",
  "games/data/righthand.js",
  "games/righthand.js",
  "games/data/odds.js",
  "games/odds.js",
  "games/data/balance.js",
  "games/balance.js",
  "games/data/dna.js",
  "games/dna.js",
  "games/data/orbit.js",
  "games/orbit.js",
  "games/data/charges.js",
  "games/charges.js",
  "games/data/collision.js",
  "games/collision.js",
  "games/data/coaster.js",
  "games/coaster.js",
  "games/data/refraction.js",
  "games/refraction.js",
  "games/data/unitcircle.js",
  "games/unitcircle.js",
  "games/data/riemann.js",
  "games/riemann.js",
  "games/data/slope.js",
  "games/slope.js",
  "games/data/pattern.js",
  "games/pattern.js",
  "games/data/exponential.js",
  "games/exponential.js",
  "games/data/titration.js",
  "games/titration.js",
  "games/data/mole.js",
  "games/mole.js",
  "games/data/trends.js",
  "games/trends.js",
  "games/data/equilibrium.js",
  "games/equilibrium.js",
  "games/data/rates.js",
  "games/rates.js",
  "games/data/breed.js",
  "games/breed.js",
  "games/data/enzyme.js",
  "games/enzyme.js",
  "games/data/selection.js",
  "games/selection.js",
  "games/data/foodweb.js",
  "games/foodweb.js",
  "games/data/osmosis.js",
  "games/osmosis.js",
  "home/logic.js",
  "home/welcome.js",
  "home/home.js",
  "home/tour.js",
  "nav.js",
  "app.js",
  "manifest.json",
  "icons/sprite.svg",
  "icons/logo-mark.svg",
  "icons/logo-black.svg",
  "icons/favicon.svg",
  "favicon.ico",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-192.png",
  "icons/icon-maskable-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_VERSION).then((cache) => cache.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Network first (so you always see the latest when online), cache as fallback (offline).
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  if (new URL(event.request.url).origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE_VERSION).then((cache) => cache.put(event.request, copy));
        return response;
      })
      .catch(() =>
        caches.match(event.request, { ignoreSearch: true }).then((hit) => hit || caches.match("index.html"))
      )
  );
});
