# Super Science

Interactive maths and physics concepts from [@super.science9](https://instagram.com/super.science9). It's an installable, offline-ready web app (PWA). Plain HTML, CSS and JavaScript: no framework, no build step, no backend, no accounts.

## Concepts
| Link | Concept | Tag |
|---|---|---|
| `#taylor` | Taylor series of sin(x): add terms and watch the polynomial hug sin(x) | Maths |
| `#vectors` | Adding vectors tip to tail, with live magnitude and angle of A + B | Maths |
| `#projectile` | Projectile motion: angle and speed sliders, a Launch animation, and live range, max height and time of flight | Physics |
| `#euler-e` | Euler's number e from compound interest: (1 + 1/n)ⁿ creeping up to 2.71828 | Maths |
| `#euler-identity` | Euler's identity: e^(iθ) on the unit circle, "Go to π" gives e^(iπ) + 1 = 0, × i turns 90° | Maths |
| `#integration` | Integration as area: left strips under v = t² from 0 to 3 s converge to 9 m | Maths |
| `#centripetal` | Centripetal force F = mv²/r: orbiting ball, Release to fly off along the tangent | Physics |
| `#terminal-velocity` | Skydiver with drag kv²: speed climbs to √(mg/k); parachute multiplies k by 10 | Physics |
| `#pendulum` | Real pendulum (numerical) vs the small-angle formula T = 2π√(L/g) | Physics |
| `#ph` | pH 0–14: [H⁺], [OH⁻], indicator colour and everyday examples | Chemistry |
| `#gas` | Particles in a box: P = nRT/V with temperature and volume sliders | Chemistry |
| `#atom` | Atom builder for elements 1–20: mass number, charge, ions, isotopes, 2-8-8-2 shells | Chemistry |
| `#natural-selection` | Light/dark bugs, predator pressure, generations and a % dark chart (seeded random) | Biology |
| `#punnett` | Punnett square for pea flower colour (B purple, b white) | Biology |
| `#enzymes` | Enzyme activity vs temperature and pH (amylase, pepsin), with permanent denaturing | Biology |

> **Simplified models:** the natural-selection simulation, the enzyme activity curves and the pH indicator colours are deliberately simple teaching models, not real lab data. The everyday pH values are typical approximate values (real ones vary).

- **Welcome screen (first visit only):** brand-new visitors get one screen: "What do you study?" (Maths, Physics, Chemistry, Biology: pick any) and "What's your goal?" (HSC revision / Just curious), then **Let's go** or **Skip** (Skip = all four subjects + Just curious). No name, age or email, and it's all saved on the device. They land on **Home** (`#home`; the welcome screen's history entry is replaced, so Back doesn't return to it and reload stays on Home), and the first concept they open shows a **"Drag this!"** bubble under the slider that fades after their first touch. Anyone who already has XP never sees it.
- **Guided tour (once, right after the welcome screen):** `home/tour.js`, plain JS. A dark overlay with a spotlight around one thing at a time and a speech bubble with a small arrow pointing at it (title, one sentence, "2 of 6", **Back**, **Next**, **Skip**). Six steps: welcome (centred), the Continue / Up next card, the XP/level badge, the menu button, Minigames (on phones the menu slides open for this step), and the concepts list (last button **Let's go**). The bubble sits below the element, or above it when there's no room, and never goes off screen; it follows scrolling, resizing and rotating. Fades and slides gently (instant with reduced motion). **Esc** closes it and Tab stays inside it. A step whose element is missing is skipped (e.g. on laptops there's no menu button, so the tour has 5 steps). Finishing, Skip and Esc all save `tourDone`, so it only shows once; **Replay tour** in the menu shows it again any time. Players who finished the welcome screen before the tour existed don't get it automatically.
- **Home screen (personalised):** a greeting that matches the goal ("Ready to revise?" / "Ready to explore?") plus a streak line, then dashboard cards:
  - **Continue**: reopens the last concept (hidden until you've opened one).
  - **Up next**: one concept you haven't opened, preferring your subjects and the subject you used last.
  - **Progress**: "5 / 15 concepts explored", with a bar per subject.
  - **Streak**: a 7-day strip of the days you earned XP.

  Below the cards is the concept grid. It shows **Your subjects** first, grouped by subject, then **Explore more**. With **Explore everything** switched on, it's one list with the subject filter chips instead. Cards show **New** if never opened and **✓** for a perfect question score. Each concept has its own link (e.g. `yoursite.vercel.app/#vectors`), and the browser back button works.
- **Your subjects & goal** can be changed any time on the **Profile** screen, along with the **Explore everything** switch (on after Skip).
- **"Test yourself" quiz:** under each concept, 5 multiple-choice questions, one at a time.
  - After each answer it shows green (right) or red (wrong) with a short explanation, then a Next button.
  - At the end it shows your score with a Try again button that reshuffles the order.
  - The quiz score itself lasts for the current visit only, but the XP you earn is saved (see below).
- **Sidebar:** Home, Concepts (by subject), Minigames, Profile, Sound, and a mini Power Level bar, each with its icon. Always visible on laptops; on phones the menu button opens it as a drawer (close it with the backdrop, Escape, the close (x) button or by choosing an item).
- **Minigames (`#games`):** a **Mixed Challenge** section with five general games, then one card per subject (Maths, Physics, Chemistry, Biology) with that subject's own **signature games**. Every game has its own page and ends on a results screen with the score, a short message, the XP earned, **Copy my score** (a shareable line), **Play again** and **Back to Minigames**. Each hub card shows your best score. See **The minigames** below.
- **Power Level / XP:** a bar in the header on every page shows your rank, level, XP progress and day streak (flame icon). Tap it to open your **Profile** (`#profile`).

## Files
| File | What it does |
|---|---|
| `index.html` | Page shell (header, `<main id="app">`, footer) and the list of scripts |
| `style.css` | All styling (black #000000, amber #FFB300, cyan, red, green) |
| `core.js` | Shared toolbox: concept list, question store, slider, dropdown, number tiles, graph axes, animation loop |
| `quiz.js` | The "Test yourself" quiz screen, plus `checkAnswer()`, the single function every answer goes through |
| `xp/config.js` | **All XP numbers**: rewards, streak bonus, level curve, rank names, auras |
| `xp/engine.js` | XP rules: levels, ranks, streaks, anti-farming (no screen code; tested) |
| `xp/storage.js` | **All saving code** (localStorage). Swap this file for a real backend later |
| `xp/ui.js` | Power Level bar, "+10 XP" popups, POWER UP! banner, Profile screen |
| `sound/sfx.js` | **All sound effects**, generated in code (no audio files), plus the speaker button (volume icons) |
| `concepts/<id>.js` | One file per concept: its maths, home-card details and drawing code |
| `questions/<id>.js` | One file per concept: its quiz questions as plain data |
| `nav.js` | Sidebar: permanent on laptops, slide-out drawer (menu button) on phones |
| `home/logic.js` | The home screen's rules (no screen code; tested): Up next, progress, 7-day streak strip, badges, grouping, greeting, landing concept |
| `home/welcome.js` | First-run welcome screen and the "Drag this!" slider hint |
| `home/home.js` | The personalised home screen (dashboard cards + concept grid) |
| `home/tour.js` | The first-time guided tour on Home (and "Replay tour" in the menu) |
| `games/hub.js` | Minigames hub (`#games`): Mixed Challenge cards, then a card per subject with its signature games as rows. Its "Coming soon" list is the availability config |
| `games/kit.js` | Shared minigame tools: seeded random numbers, copy to clipboard, frame-based waits, the standard results screen |
| `games/<id>.js` | One file per minigame: its rules (tested) and its screen (e.g. `games/quiz.js` at `#games/quiz`) |
| `games/data/<id>.js` | The content of a minigame (questions, puzzles, rounds, problems) as plain data |
| `app.js` | `#hash` routing: welcome screen or home, concepts (adds the quiz automatically), Profile, Minigames |
| `manifest.json`, `sw.js` | Make it installable and work offline |
| `icons/logo*.svg`, `icons/icon-*.png`, `icons/apple-touch-icon.png`, `icons/favicon.svg`, `favicon.ico`, `og-image.png` | The **logo** and every app icon. See **Logo and app icons** below |
| `icons/sprite.svg` | **Every icon in the app** (Lucide), in one file. See **Icons** below |
| `LICENSES.md` | Licence text for the Lucide icons |
| `tools/icons/` | Developer tool only: builds the logo SVGs and every icon PNG from one set of numbers, and checks them in a browser. Own `package.json`; Vercel ignores it |
| `tools/e2e/` | Developer tools only, not part of the website: the emoji / icon check (Playwright) and the sprite builder. It has its own `package.json`; Vercel ignores it (`.vercelignore`) |
| `tests/*.test.js` | All tests (run together by `tests/run-all.js`) |
| `tests/animation.test.js` | Checks the animation helpers with fake screen refreshes (60/120 Hz, tab switches, fixed physics steps) |
| `tests/checks/<id>.js` | One file per concept: **calculates** the right answer to each of its quiz questions |

## How the home screen decides things
All in `home/logic.js` (tested by `tests/home.test.js`):
- **Welcome screen:** shown only if you've never answered it AND have no XP, no opened concept and no answered question.
- **Guided tour:** shown by itself on Home when the welcome screen is done and `tourDone` isn't set yet (`home/tour.js`).
- **Up next:** among concepts you haven't opened, a concept in one of your subjects scores +2 and one in the same subject as your last concept scores +1. The highest wins, with ties going to home-screen order. When you've opened everything, it says so and points to the Minigames.
- **Streak strip:** the last 7 days ending today. A day is lit if you earned any XP that day.
- **Your subjects / Explore more:** your chosen subjects in the usual order (Maths, Physics, Chemistry, Biology), then the rest. **Explore everything**, or choosing no subjects, shows one list with filter chips.

## How to add a new concept
Use an id that is short, lowercase, with no spaces, e.g. `waves`. It becomes the link `#waves`.

**1. Create `concepts/waves.js`.** Copy an existing concept file (e.g. `concepts/vectors.js`) and change:
- The maths functions at the top. Keep the `module.exports` line so tests can use them.
- The **home card**, which is the `SS.register({ ... })` block:
  - `id: "waves"`
  - `description`: one line for the card
  - `tag`: `"Maths"`, `"Physics"`, `"Chemistry"` or `"Biology"` (this also puts it under that filter chip)
  - `title`: write it as a curious question ending in "?", e.g. "Why don't skydivers keep speeding up?"

  The home card is created automatically from these details. There is no separate card list to edit.
- `render(root)`: draws the interactive part into `root`. Return a cleanup function if you start timers or animations. Use the helpers in `core.js` to stay consistent: `SS.slider`, `SS.select`, `SS.stats` (live number tiles), `SS.fit` + `SS.axes` (graphs) and `SS.loop` (animation).

**2. Create `questions/waves.js`.** Copy an existing questions file and write 5 questions:
```js
{
  id: "waves-speed",              // unique, starts with the concept id
  question: "…?",
  options: ["…", "…", "…", "…"],  // exactly 4, no duplicates
  correct: 2,                     // index of the right option: 0, 1, 2 or 3
  difficulty: "medium",           // easy | medium | hard | expert (used by the 3-Second Quiz tiers)
  explanation: "1–2 sentences on why.",
}
```
Change the last line to `addQuestions("waves", QUESTIONS)`.

**3. Register the scripts in `index.html`:**
- Add `<script src="concepts/waves.js"></script>` after the other concept scripts. The order of these lines is the order of the home cards.
- Add `<script src="questions/waves.js"></script>` after the other question scripts.
- XP for the new concept and its questions works automatically, with nothing else to register.

Both must come before `app.js`.

**4. Add both files to `sw.js`.** Put `"concepts/waves.js"` and `"questions/waves.js"` in `FILES`, then bump `CACHE_VERSION`.

**5. Add tests:**
- Create `tests/checks/waves.js`. For every question whose answer is a number, add a check that **calculates** the answer with the concept's own code and returns the option text that must be marked correct. List idea-only questions under `conceptual`. Copy `tests/checks/pendulum.js` as a template.
- Create `tests/waves.test.js` for the concept's own maths. It runs automatically, with no list to update.

`node tests/run-all.js` will fail if any of these are missing, if the concept isn't in `index.html` or `sw.js`, or if a marked answer doesn't match the maths.

**Files to create, in short:** `concepts/waves.js`, `questions/waves.js`, `tests/checks/waves.js`, `tests/waves.test.js`. **Files to edit:** `index.html` (2 script lines; this registers the home card) and `sw.js` (2 file names + bump `CACHE_VERSION`).

## Animation rules (keep every concept smooth)
Every concept should feel smooth at 60 fps on phones and laptops. Use the helpers in `core.js`:

1. **Only `requestAnimationFrame`** for anything that moves. Never use `setInterval`/`setTimeout` to animate. Use `SS.loop((dt) => { ... })`; return `false` to stop. It runs once per screen refresh and stops itself when you leave the page (return its stop function from `render`).
2. **Time-based, not frame-based.** Move things by `speed × dt` (dt = real seconds since the last frame, capped at 0.05 s). Then they move at the same speed on 60 Hz and 120 Hz screens, and a pause or tab switch never causes a big jump. `SS.loop` also restarts its clock when the tab becomes visible again.
3. **Physics uses a fixed step.** Use `SS.physicsLoop({ step(h) { ... }, render(alpha) { ... } })`. `step` advances the simulation by exactly 1/240 s, as many times as needed. `render` draws `SS.lerp(previous, current, alpha)`, i.e. in between the last two steps. Keep a `prev` copy of the state for this. Examples: `concepts/pendulum.js`, `gas.js`, `centripetal.js`, `terminal-velocity.js`.
4. **Slider drags: at most one redraw per frame.** Wrap the handler: `const onSlide = SS.perFrame(draw); slider.addEventListener("input", onSlide);` and call `onSlide.cancel()` in the clean-up. If something must react to *every* value (e.g. "did it get too hot?"), check that in the event and only batch the drawing.
5. **Build the picture once, then move it.** Draw axes, grids and labels once (and again only on resize). Each frame, change attributes of existing elements (`setAttribute`, `SS.setArrow`) instead of deleting and re-creating SVG. Many identical dots can be one `<path>`. Only write text to the page when it actually changes.
6. **Ease, don't snap.** For a value following the user (like the Taylor slider), glide with `shown = SS.smooth(shown, target, dt, 0.07)`. For one-off moves use an ease-out curve over about 150–300 ms (up to ~0.8 s for a big turn).
7. **CSS: animate only `transform` and `opacity`** (never `width`, `top`, `left`). Use `var(--ease-out)` and 150–300 ms. Add `will-change` only on things that animate often (the XP bar fill, popups).
8. **Reduced motion** (`SS.reducedMotion()`): keep it calm. Use shorter, fades instead of big sweeping movement, but still smooth, never a hard jump.
9. **Sliders** already have `touch-action: pan-y`, so a sideways drag moves the slider and a vertical swipe still scrolls. Don't block touch on graphs that aren't draggable, or people can't scroll past them.
10. **Sharp drawings:** everything is SVG, which is sharp on every screen. If you ever add a `<canvas>`, scale it by `Math.min(devicePixelRatio, 2)`.

**Check it:** add `?fps=1` to the address (e.g. `yoursite.vercel.app/?fps=1#pendulum`) to show a small frame counter in the corner. Green means 55 fps or more; red means it's dropping frames.

## Running the tests
```
node tests/run-all.js
```
**Guided tour (browser test):** in `tools/e2e`, `npm install` once, then `node tour.test.js` (or `npm run test:tour`). At a 390 px phone (plus one laptop run) it checks that the welcome screen lands on `#home` (reload and Back too), the tour appears right after it, every step's spotlight surrounds a real element and the bubble stays on screen, Back/Tab/Esc work, Skip, Esc and finishing all save `tourDone`, it doesn't come back on reload, **Replay tour** works, older saves don't get it, a missing element's step is skipped, and reduced motion works.

The question tests check that every question has exactly 4 different options, one correct answer and an explanation. They also **recalculate every numeric answer** with the same maths code the graphs use, and fail if the marked answer is wrong.

## How XP works
| You do this | You get | How often |
|---|---|---|
| Open a concept for the first time | +10 XP | Once per concept, ever |
| Get a question right for the first time | +10 XP | Once per question, ever |
| Score 5/5 on a concept's questions | +25 XP | Once per concept, ever |
| Earn any XP on a new day (daily streak) | +5 XP, then +1 more for each day in a row, max +15 | Once per day |

| Finish a minigame | See the table below | Up to **100 minigame XP per day** across all games, then "for fun" |

| Minigame | XP (numbers in `xp/config.js` → `minigames`) |
|---|---|
| 3-Second Quiz | +2 per correct answer, +10 for a perfect 8/8 |
| Estimate It | +3 / +2 / +1 per round for 3 / 2 / 1 stars |
| Predict & Reveal | +3 per correct prediction |
| Match the Graph | +5 per solved round, +2 per speed star |
| Spot the Mistake | +3 found first try, +1 found on the second try |
| Hit the Target (Physics) | +4 per cleared level, +2 extra for a 1-shot clear |
| Right-Hand Rule Rush (Physics) | +2 per correct answer, +10 for 10/10 |
| Orbit Launcher (Physics) | +4 per cleared level, +2 extra for a first-try clear |
| Charge Steering (Physics) | +4 per cleared level, +2 extra when cleared with fewer charges than allowed |
| Collision Predictor (Physics) | +3 per round guessed within 10%, or +1 within 25% |
| Energy Coaster (Physics) | +4 per cleared level, +2 extra for 3 stars |
| Laser Refraction (Physics) | +4 per cleared level |
| Unit Circle Sprint (Maths) | +2 per correct answer, +10 for 10/10 |
| Riemann Hunter (Maths) | +4 per cleared level |
| Slope Detective (Maths) | +3 per correct sign or tangent within 5°, +1 for a tangent within 12° |
| Pattern Hunter (Maths) | +3 per correct next term |
| Exponential Escape (Maths) | +3 per correct pick or estimate within 10% |
| Beat the Odds (Maths) | +3 per correct pick |
| Balance the Equation (Chemistry) | +3 per equation, +1 extra if right on the first check |
| Titration Timing (Chemistry) | +4 per cleared level (stop within 6% of the equivalence volume) |
| Mole Master (Chemistry) | +2 per correct answer, +10 for 10/10 |
| Trend Tapper (Chemistry) | +3 per correct element |
| Equilibrium Balancer (Chemistry) | +3 per correct prediction |
| Reaction Racer (Chemistry) | +3 per correct prediction |
| DNA Decoder (Biology) | +3 per correct round |
| Breed the Pea (Biology) | +3 per solved level |
| Enzyme Tuner (Biology) | +4 per enzyme tuned, +2 extra if tuned within 3 tests |
| Natural Selection Challenge (Biology) | +4 per solved level |
| Food Web Balancer (Biology) | +4 per solved level |
| Osmosis Challenge (Biology) | +3 per correct round |

- **Anti-farming:** everything pays once. Retaking a question you already got right shows "XP already collected" and earns 0. A day with no *new* XP doesn't earn a streak bonus.
- **Streak:** counts the days in a row on which you earned XP. Miss a day and it starts again at 1 (+5).
- **Levels:** Level 2 needs 50 XP. Each level after that needs 20 XP more than the one before (50, 70, 90, 110…). So Level 5 is at 320 XP and Level 10 at 1,170 XP.
- **Ranks:** a new rank every 5 levels: Spark (1–4), Charged (5–9), Surge (10–14), Overdrive (15–19), Supernova (20–24), Singularity (25+).
- **Auras:** cosmetic glow colours for the header bar. Amber from the start, then Cyan at level 5, Red at 10 and White-gold at 15. Pick one on the Profile screen; locked ones are greyed out.
- **Level up:** a "POWER UP!" banner, an amber glow, and a short vibration on phones that support it. With "reduce motion" turned on in the device settings, these become simple fades, with no movement or pulsing.
- **Saved** on the device in `localStorage` under the key `superscience.progress`, as `{ version: 26, xp, level, streak, lastActiveDate, completedQuestions, seenConcepts, perfectConcepts, unlockedAuras, chosenAura, minigames: { quiz: { best: { Physics: 6, … } }, estimate: { best: { All: 14 } }, predict: {…}, match: {…}, mistake: {…}, "physics/target": {…}, "physics/righthand": {…}, "maths/odds": {…}, "chemistry/balance": {…}, "biology/dna": {…} }, minigameXP: { date, earned }, subjects: ["Physics", …], goal: "hsc" | "curious", onboardingDone, exploreEverything, lastConceptId, activityByDate: { "2026-11-30": 35, … }, tourDone }`. `activityByDate` holds the XP earned per day for the last 60 days (for the streak strip). Games without subjects save their best under `All`. Older saves (version 1 to 25) are upgraded automatically with all progress kept (version 6 added Orbit Launcher's best score, 7 Charge Steering's, 8 Collision Predictor's, 9 Energy Coaster's, 10 Laser Refraction's, 11 Unit Circle Sprint's, 12 Riemann Hunter's, 13 Slope Detective's, 14 Pattern Hunter's, 15 Exponential Escape's, 16 Titration Timing's, 17 Mole Master's, 18 Trend Tapper's, 19 Equilibrium Balancer's, 20 Reaction Racer's, 21 Breed the Pea's, 22 Enzyme Tuner's, 23 Natural Selection Challenge's, 24 Food Web Balancer's, 25 Osmosis Challenge's; each new signature game adds one more version; 26 added `tourDone` for the guided tour, set to true for anyone already past the welcome screen). If an old save already has progress, it's set up like **Skip** (all subjects, Just curious, Explore everything on), so its owner never sees the welcome screen. Its known streak days are filled into `activityByDate`. All loading and saving stays in `xp/storage.js` (wrapped in try/catch; a broken save starts fresh instead of crashing). The upgrade rules are in `normalizeState()` in `xp/engine.js`. If the browser blocks storage, XP still works for that visit and the Profile screen shows a warning. **Reset progress** (with a confirm step) is at the bottom of the Profile screen.

## Sound effects
All sounds are made in code with the Web Audio API in **`sound/sfx.js`**. There are no audio files, so nothing to download and no copyright issues. They are simple original synth tones.

| Sound | When | Length |
|---|---|---|
| Bright "ding" (quick rising pitch) | XP earned | ~0.15 s |
| Sparkle (four quick high notes) | XP earned with a daily streak bonus | ~0.25 s |
| Two-note chime | Correct answer | ~0.3 s |
| Soft low "bonk" | Wrong answer | ~0.15 s |
| Rising sweep then a punchy chord | Level up, together with the POWER UP! banner | ~1 s |

- **Quiet by default.** Change `VOLUME` at the top of `sound/sfx.js` (0 to 1, currently 0.18). A built-in limiter stops sounds stacking up loudly.
- **No overlaps.** Sounds asked for at the same moment play only the most important one (level-up > correct/wrong > streak > XP ding). A small sound won't cut off a bigger one that's still playing. So a level-up plays only the level-up sound, not the XP ding as well.
- **Phones:** browsers block audio until you tap, so audio switches on at your first tap or click anywhere. On iPhone, the silent switch also mutes these sounds.
- **Mute:** the speaker button next to the Power Level bar. The choice is saved on the device (`localStorage` key `superscience.sound`; still works this visit if storage is blocked). If the device has "reduce motion" turned on, sound starts **muted** until you switch it on.
- **Using sounds in new code (one line):** `SFX.playXP()`, `SFX.playCorrect()`, `SFX.playWrong()`, `SFX.playLevelUp()` or `SFX.playStreak()`. To add a brand-new sound, add a function to `SOUNDS` in `sound/sfx.js`, give it a `PRIORITY`, and add a `playX` line at the bottom.

## The minigames
Each game's **content** lives in `games/data/<id>.js`, so you can add or change questions without touching the game code. After editing content, run the tests (they check every answer), bump `CACHE_VERSION` in `sw.js`, and push.

| Game | Page | How it plays | Content file and its shape |
|---|---|---|---|
| 3-Second Quiz | `#games/quiz` | Pick a subject; 8 questions, 2 per tier (green, yellow, orange and red dots: easy to expert), 3 seconds each. Best saved per subject. | Uses the concepts' own questions in `questions/<id>.js` (each has a `difficulty`). |
| Estimate It | `#games/estimate` | 6 random questions. Drag a slider to your gut guess, **Lock in**, watch the real answer count up on a number line. starstarstar within 10%, starstar 25%, star 50%. Score out of 18 stars. | `games/data/estimate.js`: `{ id, subject, prompt, unit, min, max, log, answer(), how }`. `answer()` **calculates** the answer from named constants; `log: true` for ranges over many powers of ten. |
| Predict & Reveal | `#games/predict` | 6 puzzles. Read the setup, pick one of 3 predictions, tap **Reveal** to watch it happen, then a 2-sentence explanation. Score out of 6. | `games/data/predict.js`: `{ id, subject, title, scenario, options[3], correct, explanation, reveal }`. `reveal.type` picks a reusable animation: `fall` (objects falling side by side), `scale` (a weight lowered into water on a scale), `bars` (bars growing to values), `monty` (a live Monty Hall simulation), `dice` (the 6 × 6 two-dice grid). |
| Match the Graph | `#games/match` | 5 rounds. A dashed target curve; sliders draw your curve live with a **match %** meter (average gap between the curves over the visible range). 97% solves it (the curve flashes), solving within 25 s earns a star. **Skip round** shows the answer. Score out of 10 (5 solves + 5 stars). | `games/data/match.js`: `{ id, title, formula, x, y, f(x, p), params: [{ key, label, min, max, step, start }], fits(p) }`. Targets are random (seedable) but always on the slider steps, so 100% is always reachable. `fits` keeps a target on screen. |
| Spot the Mistake | `#games/mistake` | 5 random worked solutions, each with exactly one wrong line. Tap it. A wrong tap shakes and gives one retry. Then the corrected line and why. Score out of 5. | `games/data/mistake.js`: `{ id, subject, question, lines: [{ text, check }], wrong, fix: { text, check }, why }`. Each `check()` does that line's sum with real numbers; the tests make sure exactly one line (the `wrong` one) fails and the fix passes. |

### Signature games (one subject only)
These live only in their subject's card on the hub, not in Mixed Challenge. Their links include the subject.

**Physics has seven:** Hit the Target, Right-Hand Rule Rush, Orbit Launcher, Charge Steering, Collision Predictor, Energy Coaster and Laser Refraction. The last five each have their physics checked in code by their own test file (`tests/orbit.test.js`, `charges`, `collision`, `coaster`, `refraction`): the formulas, conservation laws, and that every level's stored solution really works. Every number shown in these games is computed by the code, never typed in.

**Maths has six:** Beat the Odds, Unit Circle Sprint, Riemann Hunter, Slope Detective, Pattern Hunter and Exponential Escape. The last five each have their maths checked in code by their own test file (`tests/unitcircle.test.js`, `riemann`, `slope`, `pattern`, `exponential`): exact values against `Math.sin` / `cos` / `tan`, Riemann sums against brute force, derivatives against difference quotients, every pattern puzzle having exactly one valid option, and every growth answer against step-by-step doubling. As with physics, every number shown is computed by the code.

**Chemistry has six:** Balance the Equation, Titration Timing, Mole Master, Trend Tapper, Equilibrium Balancer and Reaction Racer. The last five each have their chemistry checked in code by their own test file (`tests/titration.test.js`, `mole`, `trends`, `equilibrium`, `rates`): equivalence volumes and pH values (pH 7 at equivalence), molar masses through the shared formula parser (H₂O 18.015, CO₂ 44.009, NaCl 58.44) with wrong options never equal to the answer, the periodic-trend data being complete with one clear answer per question, the Le Chatelier rules table for every reaction and stress, and the rate model rising with temperature, concentration, surface area and a catalyst. Simplifications are stated on screen (strong acid + strong base only, a qualitative equilibrium bar, a simplified rate model). As with physics and maths, every number shown is computed by the code.

**Biology has six:** DNA Decoder, Breed the Pea, Enzyme Tuner, Natural Selection Challenge, Food Web Balancer and Osmosis Challenge. The last five each have their biology checked in code by their own test file (`tests/breed.test.js`, `enzyme`, `selection`, `foodweb`, `osmosis`): every Punnett-square level solved by a brute-force search over all parent pairs (Bb × Bb gives 3 : 1, BbRr × BbRr gives 9 : 3 : 3 : 1), the enzyme model peaking at each optimum and dropping to zero once denatured, the selection update p' = p·wd ÷ (p·wd + (1 − p)·wl) staying between 0 and 1 with every level's stored solution meeting its goal, the predator–prey integrator matching exact solutions with every stored solution surviving, and the osmosis direction for every concentration pair (plant cells never burst). Simplified models are labelled on screen, and as in the other subjects every number shown is computed by the code.

| Subject | Game | Page | How it plays | Content file |
|---|---|---|---|---|
| Maths | Beat the Odds | `#games/maths/odds` | 8 rounds: tap the MORE likely of two events, then 1,000 random trials run and two bars settle on the exact chances. Score out of 8. | `games/data/odds.js`: 12 matchups, each event has `p()` (exact formula), `formula` (shown) and `trial(r)` (one random trial). |
| Maths | Unit Circle Sprint | `#games/maths/unitcircle` | A point at a special angle on the unit circle. 10 questions, 6 seconds each (smooth timer bar), 4 options (tap, or keys 1–4): sin, cos or tan of the angle, or which angle the point's coordinates give. Tiers: first quadrant (3), all quadrants (4), radians (3). Exact values only (0, 1/2, √2/2, √3/2, 1, √3/3, √3, undefined). After each answer the cos (x) and sin (y) projections fade in, with the reference angle and quadrant sign explained. | `games/data/unitcircle.js`: the 5 reference-angle sines as p/q·√r, tiers and their angles. Every other value is built in code (quadrant signs, exact division for tan). |
| Maths | Riemann Hunter | `#games/maths/riemann` | A curve and an interval. Pick **Left**, **Right** or **Midpoint** and the number of strips n (1–100, − / + buttons); the rectangles, estimate, exact area and % error update live. **Check** when the error is within the level's tolerance. 5 levels: x² on [0, 3] (9), sin x on [0, π] (2), 1/x on [1, e] (1), eˣ on [0, 1] (e − 1), x³ on [0, 2] (4), tolerance 2% → 1.5% → 1% → 0.75% → 0.5%. Stars: n equal to the fewest that works with any rule = 3, up to twice that = 2, otherwise 1; score out of 15. Afterwards a table shows the fewest strips each rule needs. | `games/data/riemann.js`: slider range and levels `{ fn, a, b, tol }`. Exact areas come from antiderivatives and the fewest strips are searched for in code. |
| Maths | Slope Detective | `#games/maths/slope` | A point glides along a curve (x², sin x, eˣ, x³ − 3x, ln x) and stops. Rounds 1–5: is the slope there **Positive**, **Zero** or **Negative**? (tap, or keys P, Z, N; at least one of each). Rounds 6–10: turn a line to match the tangent (drag on the graph, or the angle slider with − / + buttons), then **Lock in**; scored by the angle between your line and the real tangent. Both axes use the same scale so angles look true. After each round the real tangent fades in with f'(x) and what it means. 3 points per correct sign or tangent within 5°, 1 within 12°; score out of 30. | `games/data/slope.js`: each curve's view window and its sign / tangent points (π allowed, e.g. `"pi/2"`), round counts, slider and closeness. Derivatives are in `games/slope.js`. |
| Maths | Pattern Hunter | `#games/maths/pattern` | 10 number sequences (5 terms each, also drawn as bars): pick the next term from 4 options (tap, or keys 1–4). Families: arithmetic, geometric, square numbers, triangular numbers, Fibonacci-style, powers of 2 and quadratic (constant second difference). After answering, the answer bar grows in with the steps between terms, and the rule is explained. A checker makes each puzzle fair: every rule family the 5 terms fit gives the same next term, and no wrong option continues the sequence under any family. Score out of 10. | `games/data/pattern.js`: number of terms shown, the family for each puzzle, and the ranges for each family's numbers. Sequences, options and the checker are in `games/pattern.js`. |
| Maths | Exponential Escape | `#games/maths/exponential` | 8 rounds, alternating. **Which is bigger after T?**: something that multiplies (doubling, or growing a % each step) against something that adds a steady amount; tap it (or keys A / B). **Estimate**: a log-scale slider (each step multiplies by the same amount, − / + buttons) for questions like doublings from 1 to a billion (≈ 29.9), the lily pond that is full on day 48 (half full on day 47), paper folds to the Moon, rice on a chessboard, doubling time at 7% a year, then **Lock in**; correct within 10%. After each answer both curves draw from left to right so the exponential visibly takes off (with where it overtakes, or the answer and your guess marked). Score out of 8. | `games/data/exponential.js`: the 5 growth races (start, growth, step, and the times that may be asked) and 7 estimates (a formula kind and its numbers). Every answer is computed in code: 2ⁿ, (1 + r)ᵗ, doubling time ln 2 / ln(1 + r), log₂. |
| Physics | Hit the Target | `#games/physics/target` | Side view with a cannon. Angle (0–90°) and speed (5–40 m/s) sliders with − / + buttons, **Fire**. g = 9.8 m/s², no air resistance, real-time flight. 6 levels × 3 shots; faint trails of earlier shots. Hit on shot 1/2/3 = starstarstar/starstar/star. Score out of 18. | `games/data/target.js`: `hitRadius` (1.5 m), slider ranges and 6 levels `{ blocks, target, solution }`. |
| Physics | Right-Hand Rule Rush | `#games/physics/righthand` | 10 questions (3 easy, 3 medium, 4 hard), 6 seconds each: which way is the force on a wire or moving charge? 7 answers (arrow keys, O, I, N work too). Then the cross product and the right-hand-rule steps. | `games/data/righthand.js`: directions, answers, tiers. Answers are computed with a real cross product. |
| Physics | Orbit Launcher | `#games/physics/orbit` | Top view of a planet and a satellite at r = 1 moving sideways. A launch-speed slider (0.30–1.80, − / + buttons) and **Launch**. 4 levels × 3 tries: near-circular orbit (eccentricity < 0.05), stretched orbit reaching ≥ 1.8 × the start distance without escaping, escape, and "just clip it" (crash within 0.05 of the slowest speed that would miss). Live trail and speed readout; each run is explained with the circular speed √(GM/r) and escape speed √2 × circular. Clear on try 1/2/3 = 3/2/1 stars; score out of 12. Scaled units (GM = 1, r = 1), velocity Verlet with a fixed step. | `games/data/orbit.js` |
| Physics | Charge Steering | `#games/physics/charges` | A positive charge starts on the left moving right. Tap grid dots to place fixed + or − charges (tap again to switch or remove; arrow keys + Enter work too), then **Go**. Reach the goal circle without touching a charge or a wall. 6 levels with a limit of 1–4 charges and unlimited tries (Skip after a miss). Faint force arrows on the particle while it moves. Coulomb's law F = kqQ/r² in scaled units (k = 1, q = +1, m = 1, Q = ±1); placed charges don't move. Score = levels cleared out of 6. | `games/data/charges.js` |
| Physics | Collision Predictor | `#games/physics/collision` | Two carts on a frictionless track with set masses and velocities. Two sliders (−5 to +5 m/s, − / + buttons) for your predicted final velocity of each cart, then **Run** to watch. 8 rounds: 3 sticky (perfectly inelastic; the sliders move together), 3 elastic, then 2 mixed rounds that say which type. After each: momentum and kinetic energy before/after, and what was conserved. Stars by how close the worse guess was, as a % of the fastest speed in the round: ≤10% = 3, ≤25% = 2, ≤50% = 1; score out of 24. Real units (kg, m/s), right = positive. The run is a fixed-step simulation with stiff spring bumpers (latching for sticky), not a replay of the formulas. | `games/data/collision.js` |
| Physics | Energy Coaster | `#games/physics/coaster` | Side view of a frictionless track. A start-height slider (− / + buttons) and **Run**: does the cart get round? 5 levels: a loop, a bigger loop, a loop after a drop into a pit, a hill to clear, and a final with all three. Unlimited tries per level (your best counts; Skip if stuck). Live speed and a kinetic/potential energy bar. Any success = 1 star, within 25% of the lowest working height = 2, within 10% = 3; score out of 15. The cart is a sliding point mass: the track can only push, so it falls off the loop unless v² ≥ gR at the top (start ≥ 2.5R above the loop's bottom). g = 9.8 m/s², heights from ground level, energies for a 1 kg cart; track = straight pieces and circular arcs, velocity Verlet with a fixed step. | `games/data/coaster.js` |
| Physics | Laser Refraction | `#games/physics/refraction` | A laser, transparent shapes and a target. An angle slider (0.5° steps, − / + buttons) shows the beam to the first surface with the angles of incidence and refraction live; **Fire** draws the whole beam. 5 levels × 3 tries: glass block, under water, a tilted block with an offset target, trapping the beam in diamond with total internal reflection, and a triangular prism. Snell's law n₁ sin θ₁ = n₂ sin θ₂ (air 1.00, water 1.33, glass 1.50, diamond 2.42), Fresnel partial reflections drawn faint, total internal reflection drawn bright yellow. Hit on try 1/2/3 = 3/2/1 stars; score out of 15. | `games/data/refraction.js` |
| Chemistry | Balance the Equation | `#games/chemistry/balance` | 10 equations, easy to hard. + / − for each coefficient, live atom-count table with ✓/✗. **Check** passes only if balanced AND simplest. Stars by checks used. "Show answer" after 3 checks. Score out of 30. | `games/data/balance.js`: `{ left, right, answer }`. A formula parser (brackets too) counts every atom. |
| Chemistry | Titration Timing | `#games/chemistry/titration` | A burette of NaOH over a flask of HCl with bromothymol blue (yellow → green → blue). Hold **Pour** (or Space) for a steady stream (1.5 mL/s, with falling drops), tap **1 drop** (0.05 mL, or D), then **Stop** (or S) at the equivalence point. A live pH curve traces as you pour; after stopping, the full curve, the equivalence volume and the working (moles, Ca × Va ÷ Cb, pH one drop either side) appear. Strong acid + strong base at 25 °C only. 5 levels; stars: within 1% = 3, 3% = 2, 6% = 1 (else try again or skip). Score out of 15. | `games/data/titration.js`: Kw, burette size, drop and pour rate, star thresholds, indicator colours, and each level's acid volume, acid and base concentrations. Equivalence volumes and pH are computed in `games/titration.js`. |
| Chemistry | Mole Master | `#games/chemistry/mole` | 10 timed questions with 4 numeric options (tap, or keys 1–4). Easy (one step): grams ⇄ moles. Medium (two steps): moles of one element's atoms, or the mass of one element. Hard: particles (moles → molecules, grams → molecules, molecules → grams; NaCl counts formula units). Compounds: H₂O, CO₂, NaCl, CH₄, NH₃, C₆H₁₂O₆, H₂SO₄. Wrong options are real slips (multiplying instead of dividing, ignoring subscripts, forgetting Nₐ). After each answer the full working appears and a mass ⇄ moles ⇄ particles map lights up the route. Score out of 10. | `games/data/mole.js`: atomic masses (as text, to keep their decimal places), Avogadro's number, compounds, starting amounts and tiers. Molar masses use the formula parser from Balance the Equation. |
| Chemistry | Trend Tapper | `#games/chemistry/trends` | A periodic table of elements 1–36 (SVG). 3 or 4 elements light up: tap the one with the largest or smallest atomic radius, or the highest or lowest electronegativity or first ionisation energy (tap the table, the big buttons, or keys 1–4). Tiers: across a period (4), down a group (3), mixed (3). After answering, every highlighted value appears and an arrow shows the trend, with a short explanation. Only main-group elements Li–Kr are asked about; noble gases are never in electronegativity or radius questions. Each set is checked: the answer beats the runner-up by at least 3%, and no pair of highlighted elements goes against the trend. Score out of 10. | `games/data/trends.js`: elements 1–36 with group, period, Pauling electronegativity, covalent radius (pm) and first ionisation energy (kJ/mol), with their sources in a comment. |
| Chemistry | Equilibrium Balancer | `#games/chemistry/equilibrium` | A reversible reaction (all gases) shown with its gas moles and ΔH, plus a reactants vs products bar. A stress is applied (add or remove a reactant or product, raise or lower pressure by changing volume, raise or lower temperature, add a catalyst): pick **Shifts left**, **No shift** or **Shifts right** (or keys ← N →), then **Reveal**. The favoured arrow lights up and the bar slides (it is qualitative: direction only), with the reason. Reactions: N₂ + 3H₂ ⇌ 2NH₃ (exothermic, 4 → 2 gas moles), N₂O₄ ⇌ 2NO₂ (endothermic, 1 → 2), H₂ + I₂ ⇌ 2HI (exothermic, 2 → 2). 10 rounds, score out of 10. | `games/data/equilibrium.js`: the reactions (coefficients, ΔH, which substance to add or remove) and the stresses. The Le Chatelier rules table is in `games/equilibrium.js`. |
| Chemistry | Reaction Racer | `#games/chemistry/rates` | Two beakers side by side with exactly ONE condition different: temperature, concentration, surface area (lump, chips or powder) or a catalyst. Pick **Beaker A** or **Beaker B** (or keys A / B), then **Start the race**: particles move, product forms (cloudiness or gas bubbles) and a product bar fills under each beaker. Uses a simplified model, rate = A·e^(−Ea/RT) × concentration × surface factor, with a catalyst lowering Ea from 50 to 40 kJ/mol; every round has a clear winner (at least 1.25× faster). 8 rounds (each condition twice), score out of 8. | `games/data/rates.js`: the model constants, the temperatures, concentrations and surface factors to pick from, and one classroom reaction per condition. The rate is computed in `games/rates.js`. | |
| Biology | DNA Decoder | `#games/biology/dna` | 8 rounds: 3 transcription (tap A U G C), 3 translation (tap amino acids, with a collapsible codon table), 2 mutations (silent / missense / nonsense). Score out of 8. | `games/data/dna.js`: all 64 codons, mRNA strands, point mutations. |
| Biology | Breed the Pea | `#games/biology/breed` | A target ratio of offspring (e.g. "3 purple : 1 white", later "9 : 3 : 3 : 1"). Pick each parent's genotype (flower colour BB / Bb / bb; from level 4 also seed shape RR / Rr / rr), press **Cross!** and the Punnett square fills in box by box, with the offspring proportions shown against the target. Solved only when the proportions match exactly. Some levels fix one parent. 8 levels; stars by crosses used (1 = 3 stars, up to 3 = 2, more = 1); after 5 misses you can skip (and see one answer). Score out of 24. | `games/data/breed.js`: the conventions, each level's target ratio and any fixed parent, star thresholds. Every level is checked by brute force over all parent pairs in `tests/breed.test.js`. | |
| Biology | Enzyme Tuner | `#games/biology/enzyme` | Set **temperature** (0–100 °C) and **pH** (0–14) with sliders (or − / + buttons) and press **Test** (or Enter on a slider): get the enzyme above 90% activity within 5 tests. Each test is a dot on two graphs (activity vs temperature, activity vs pH) with a hint (warmer / cooler, higher / lower pH); too hot shows "Denatured!". Afterwards the curves are revealed under your dots. Enzymes: amylase (37 °C, pH 7), pepsin (37 °C, pH 2), trypsin (37 °C, pH 8), catalase (37 °C, pH 7) and Taq polymerase (72 °C, pH 8): approximate optima, simplified model. Stars: 1 test = 3, up to 3 = 2, up to 5 = 1. Score out of 15. | `games/data/enzyme.js`: each enzyme's optima, a clue to where it works, the target, attempts and slider ranges. The model is shared with the enzyme concept (`concepts/enzymes.js`). | |
| Biology | Natural Selection Challenge | `#games/biology/selection` | Choose the **bark colour** (light / dark), the **predator pressure** (slider) and, in levels 4–5, **one bark switch** after a chosen generation, then **Run**: the bugs on the bark and a chart (% dark, plus population size) change generation by generation. Goals: dark to 80% within 10 generations; light to 80% from 90% dark; the same without the population dropping below 600; dark kept between 40% and 60% for 10 generations; dark to 80% then light to 80%. Simplified, deterministic model: p' = p·wd ÷ (p·wd + (1 − p)·wl), with survival set by camouflage and pressure (same eaten rule as the concept), and population N' = min(1000, N × mean survival × 1.6). Stars by runs (1 = 3, 2 = 2, more = 1); after 3 misses you can see a stored solution. Score out of 15. | `games/data/selection.js`: the model constants, and each level's start, goal, allowed controls and stored solution (checked in `tests/selection.test.js`). | |
| Biology | Food Web Balancer | `#games/biology/foodweb` | Sliders (with − / +) for **starting rabbits** (10–200), **starting foxes** (2–40) and **grass growth** (carrying capacity K, 100–600). Press **Run**: a meadow of rabbits and foxes and a live graph (rabbits on the left axis, foxes on the right) play out 60 time units. Goal: rabbits never below 20 and foxes never below 5. Simplified model: dx/dt = r·x·(1 − x/K) − a·x·y, dy/dt = b·a·x·y − m·y, solved with fixed-step RK4 (dt = 0.01). After each run the balance point for that grass level is explained. 5 levels with different r, a, b, m (level 4 fixes the foxes at 30). Stars by runs (1 = 3, 2 = 2, more = 1); after 3 misses you can see the stored solution. Score out of 15. | `games/data/foodweb.js`: the model constants, thresholds, slider ranges and each level's parameters and stored solution (the brute-force search's safest setting, re-checked in `tests/foodweb.test.js`). | |
| Biology | Osmosis Challenge | `#games/biology/osmosis` | An animal or plant cell sits in a solution, with solute dots inside and out. **Predict** rounds (5): given the inside and outside solute concentrations (mol/dm³), pick where water moves (**Into the cell**, **Out of the cell**, **No net movement**, or keys 1–3) and what happens (swells and may burst, turgid, shrinks, plasmolysed, stays the same), then **Check**. **Isotonic** rounds (3): slide the outside concentration until there is no net movement. The cell's size then animates smoothly, with water droplets crossing the membrane. Water moves towards the higher solute concentration; a plant cell's wall stops it bursting. Simplified size model: volume = inside ÷ outside × the start (animal cells burst at 1.5×; plant cells are capped by the wall). 8 rounds, half animal and half plant. Score out of 8. | `games/data/osmosis.js`: the inside concentrations, slider range, burst and wall limits, and the outcome options. | |

**Conventions used:** right-handed axes (x right, y up, z out of the page; ⊙ out, ⊗ in), F = I L × B for a wire with conventional current, F = q v × B for a charge (negative q flips it). DNA template strand shown 3′→5′, mRNA 5′→3′, pairing A→U, T→A, G→C, C→G.

## How to add a new minigame
Use a short id, e.g. `estimate`. Its page is `#games/estimate`.

1. **Create `games/estimate.js`.** Copy `games/quiz.js` and keep the same shape:
   - Game rules at the top (no screen code) with a `module.exports` line, so they can be tested.
   - The **hub card**, which is the `SS.registerGame({ ... })` block: `id`, `icon` (a Lucide icon name from `icons/sprite.svg`, e.g. `"timer"`; see **Icons** below), `title`, `description`, `status: "live"`, `maxScore`. The card appears on the hub automatically; there is no separate card list.
   - **Signature game?** Add `subject: "Physics"` (or Maths, Chemistry, Biology) and make the id `"physics/<name>"`. It then appears as a row in that subject's card (not in Mixed Challenge), at `#games/physics/<name>`. Use the same id for `game` in `results()` and for its XP numbers in `xp/config.js`.
   - `render(root)`: draws the game into `root`. Return a clean-up function that stops timers and loops.
   - When a game ends, call `SuperScience.gameKit.results(box, { game, title, score, total, message, xp, onAgain })`. It draws the standard results screen, saves the best score and pays `xp` within the shared daily cap.
   - Put the game's content in `games/data/<id>.js` and its XP numbers in `xp/config.js` under `minigames`.
   - Add the id to `GAMES` in `xp/engine.js` so its best score is kept when saves are loaded (if you add a new game, bump `VERSION` there and add a test that older saves still load).
2. **Remove its "Coming soon" entry** from the list at the top of `games/hub.js` (if it has one). That list is the availability config: add an entry there to show a game as "Coming soon" before it's built.
3. **Register the scripts in `index.html`:** add `<script src="games/data/estimate.js"></script>` then `<script src="games/estimate.js"></script>` after `games/kit.js` and `games/hub.js`, before `nav.js` and `app.js`.
4. **Add both to `sw.js`** (`FILES`) and bump `CACHE_VERSION`.
5. **Add `tests/estimate.test.js`** for its rules. `tests/structure.test.js` fails if the file isn't loaded and cached.
6. Follow the **Animation rules** above: timers use `SS.loop`/`performance.now()`, never `setInterval`.

### Changing the numbers
Edit **`xp/config.js`**. Every reward (including each minigame's XP and the shared `minigames.dailyCap`, now 100), the streak bonus and cap, the level curve (`firstLevelUp`, `extraPerLevel`), the rank names and the aura unlock levels are there. Then run the tests, bump `CACHE_VERSION` in `sw.js`, and push.

> With today's 15 concepts there are 1,275 XP of one-off rewards (85 XP per concept: 10 for opening it, 50 for its 5 questions, 25 for a perfect score). That's enough for Level 10 (1,170 XP) without any streak bonuses, so the cyan (Level 5) and red (Level 10) auras are both reachable. White-gold (Level 15) needs more concepts or streak days.

### Earning XP from new code
Call `SuperScience.xp.award({ type: "openConcept", conceptId })`, `{ type: "correctAnswer", questionId }` or `{ type: "perfectScore", conceptId }`. The optional second argument is the element the "+XP" popup floats from. The rules live in `award()` in `xp/engine.js`. Quiz answers are checked by `checkAnswer()` in `quiz.js`, and then the quiz calls `SuperScience.xp.award`.

## Icons
Every icon is a [Lucide](https://lucide.dev) icon (ISC licence, see `LICENSES.md`). The app uses **no emoji** on screen. The one exception is the text that **Copy my score** puts on the clipboard, which keeps its emoji because it's pasted into Instagram.

- **One file:** the icons used are copied into `icons/sprite.svg` (no build step, no requests to other sites; the service worker caches it for offline use).
- **One helper:** `SuperScience.icon("flame")` returns the icon's markup. Icons take the colour of the text around them, are 1.25× the text size (about 20–24 px), and are hidden from screen readers. Buttons that are only an icon (menu, close, sound) have an `aria-label`. `SuperScience.icon("x", { label: "Close" })` makes an icon that is read out. Also: `SuperScience.subjectIcon("Physics")`, `SuperScience.stars(2)` (filled vs outline stars) and `SuperScience.iconEl(...)` for icons inside SVG drawings.
- **What's used for what:** Home `house`, Concepts `layers`, Minigames `gamepad-2`, Profile `user`, sound `volume-2` / `volume-x`, menu `menu`, close `x`, expand `chevron-right`. Subjects: Maths `sigma`, Physics `atom`, Chemistry `flask-conical`, Biology `dna`, each in its subject colour. Streak `flame`, XP `zap`, level-up `sparkles`, locked `lock`, done `check`, stars `star`. Games: 3-Second Quiz `timer`, Estimate It `target`, Predict & Reveal `eye`, Match the Graph `chart-line`, Spot the Mistake `search`, Hit the Target `crosshair`, Right-Hand Rule Rush `magnet`, Orbit Launcher `orbit`, Charge Steering `diff`, Collision Predictor `arrow-right-left`, Energy Coaster `roller-coaster`, Laser Refraction `flashlight`, Unit Circle Sprint `radius`, Riemann Hunter `chart-column-big`, Slope Detective `spline`, Pattern Hunter `puzzle`, Exponential Escape `trending-up`, Beat the Odds `dices`, Balance the Equation `scale`, DNA Decoder `dna`. Quiz difficulty tiers are coloured dots drawn in CSS (green, yellow, orange, red).
- **Adding an icon:** find its name on lucide.dev, add it to the list in `tools/e2e/make-sprite.js`, then in `tools/e2e` run `npm install` once and `node make-sprite.js`. Bump `CACHE_VERSION`.
- **Checking:** in `tools/e2e`, `npm install` then `node check-ui.js`. It opens every page (welcome, home, every concept and its questions, the Minigames hub, every game played to the end, Profile, the sidebar open and closed) at phone and laptop size, and fails if it finds an emoji on screen, a console error, or an icon that doesn't draw. `node check-ui.js after` also saves screenshots to `screenshots/` (not committed).

## Logo and app icons
The logo is an amber atom: three equal orbits turned 60° from each other, a nucleus and one electron on each orbit, with an amber-to-yellow gradient (#FFB300 → #FFD54F).

| File | Used for |
|---|---|
| `icons/logo-mark.svg` (and `icons/logo.svg`, the same picture) | The atom on a transparent background. Shown next to the **SUPER SCIENCE** wordmark in the header and sidebar (32 / 30 px) and above the greeting on the welcome screen (96 px, gentle fade-in; a plain short fade with reduced motion) |
| `icons/logo-black.svg` | The atom on a black square, like the approved artwork |
| `icons/icon-192.png`, `icons/icon-512.png` | Home-screen / install icons (`manifest.json`) |
| `icons/icon-maskable-192.png`, `icons/icon-maskable-512.png` | Android "maskable" icons: the atom stays inside the central safe circle, so any icon shape (circle, squircle) never cuts it |
| `icons/apple-touch-icon.png` | iPhone / iPad home screen (180 × 180) |
| `favicon.ico` (16, 32, 48 px), `icons/favicon.svg` | Browser tab icon. These use slightly thicker lines so the atom still reads at tiny sizes |
| `og-image.png` | The picture shown when someone shares a link (1200 × 630). `index.html` has the Open Graph and Twitter tags pointing at it |

**Don't edit the PNGs by hand.** All of them are made from the numbers at the top of `tools/icons/make-icons.js` (orbit size, line thickness, nucleus, electrons, colours). To change the logo: edit those numbers, then in `tools/icons` run `npm install` once and `node make-icons.js`. Commit the new files (the site has no build step, so the PNGs live in the repo) and bump `CACHE_VERSION`.

**Check it:** in `tools/icons`, `node check-logo.js` (or `node check-logo.js https://super-science.vercel.app` for the live site). At phone and laptop size it checks the logo is visible and square in the header, sidebar and welcome screen, that every icon in `manifest.json` loads (HTTP 200) at the size it claims, and that there are no console errors. It saves screenshots to `screenshots/logo-*.png`. `tests/icons.test.js` (part of `node tests/run-all.js`) checks the same files without a browser.

## Updating the live site
Push to `main` and Vercel redeploys automatically. **Always bump `CACHE_VERSION` in `sw.js`** (e.g. `v3` → `v4`) when you change files, so installed phones fetch the new version.
