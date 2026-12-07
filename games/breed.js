/* Minigame (Biology signature): Breed the Pea (#games/biology/breed)
 * A target is shown (e.g. "3 purple : 1 white"). Pick the two parents' genotypes, press Cross, and the Punnett square
 * and the offspring ratios appear. A level is solved when the offspring proportions EXACTLY match the target.
 * 8 levels (flower colour only for 1–3, plus seed shape from 4); stars by how few crosses you needed.
 * CONVENTIONS: see games/data/breed.js (simple dominance, independent assortment, every box equally likely).
 */
(function () {
  const DATA = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameData && window.SuperScience.gameData.breed) || require("./data/breed.js");

  const TRAITS = {
    B: { dom: "purple", rec: "white", name: "Flower colour" },
    R: { dom: "round", rec: "wrinkled", name: "Seed shape" },
  };
  const loci = (genes) => genes.split("");
  const options = (L) => [L + L, L + L.toLowerCase(), L.toLowerCase() + L.toLowerCase()]; // BB, Bb, bb
  // every genotype a parent can have, e.g. "BbRr"
  const allGenotypes = (genes) => loci(genes).reduce((acc, L) => acc.flatMap((a) => options(L).map((o) => a + o)), [""]);

  // The gametes (one allele of each gene), in Punnett order: for BbRr → BR, Br, bR, br
  function gametes(genotype) {
    const pairs = [];
    for (let i = 0; i < genotype.length; i += 2) pairs.push([genotype[i], genotype[i + 1]]);
    return pairs.reduce((acc, [a, b]) => acc.flatMap((g) => [g + a, g + b]), [""]);
  }
  // Join two gametes into a genotype, capital letter first in each pair: "Br" + "bR" → "BbRr"
  function combine(g1, g2) {
    let out = "";
    for (let i = 0; i < g1.length; i++) { const a = g1[i], b = g2[i]; out += a <= b ? a + b : b + a; } // capitals sort first
    return out;
  }
  function phenotype(genotype) {
    const parts = [];
    for (let i = 0; i < genotype.length; i += 2) {
      const L = genotype[i].toUpperCase(), t = TRAITS[L];
      parts.push(genotype.slice(i, i + 2).includes(L) ? t.dom : t.rec);
    }
    return parts.join(" ");
  }
  const phenotypeKeys = (genes) => loci(genes).reduce((acc, L) => acc.flatMap((a) => [TRAITS[L].dom, TRAITS[L].rec].map((p) => (a ? a + " " : "") + p)), [""]);

  function cross(p1, p2) {
    const rows = gametes(p1), cols = gametes(p2);
    const cells = rows.map((r) => cols.map((c) => combine(r, c)));
    const counts = {};
    cells.flat().forEach((g) => { const ph = phenotype(g); counts[ph] = (counts[ph] || 0) + 1; });
    return { rows, cols, cells, counts, total: rows.length * cols.length };
  }

  // Exact match of proportions, in whole numbers (no rounding): counts[k] / total === target[k] / sum(target)
  function matches(result, target) {
    const sumT = Object.values(target).reduce((a, b) => a + b, 0);
    const keys = new Set([...Object.keys(result.counts), ...Object.keys(target)]);
    for (const k of keys) if ((result.counts[k] || 0) * sumT !== (target[k] || 0) * result.total) return false;
    return true;
  }

  // Brute force: every parent pair that solves a level (respecting a fixed parent)
  function solutions(level) {
    const all = allGenotypes(level.genes), out = [];
    for (const a of all) for (const b of all) {
      if (level.fixed && [a, b][level.fixed.parent] !== level.fixed.genotype) continue;
      if (matches(cross(a, b), level.target)) out.push([a, b]);
    }
    return out;
  }

  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  // "3 : 1" in the order of phenotypeKeys, leaving out kinds that don't appear
  function ratioText(counts, genes) {
    const ks = phenotypeKeys(genes).filter((k) => counts[k]);
    const g = ks.reduce((acc, k) => gcd(acc, counts[k]), 0);
    return ks.map((k) => counts[k] / g).join(" : ");
  }
  const starsFor = (attempts) => DATA.stars.filter((t) => attempts <= t).length;
  const xpFor = (stars, cfg) => stars.filter((s) => s > 0).length * cfg.perSolved;
  function message(score, total) {
    if (score === total) return "Master breeder! Mendel would hire you";
    if (score >= total * 0.7) return "Great breeding! You can read a Punnett square backwards";
    if (score >= total * 0.4) return "Getting there! Ask which alleles each parent can pass on";
    return "Tricky! Start from the recessive offspring: they need a recessive allele from BOTH parents";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { TRAITS, options, allGenotypes, gametes, combine, phenotype, phenotypeKeys, cross, matches, solutions, ratioText, starsFor, xpFor, message };
  }
  if (typeof window === "undefined" || !window.SuperScience || !window.SuperScience.gameKit) return;

  /* ---------- On screen ---------- */
  const SS = window.SuperScience;
  const Kit = SS.gameKit;
  const esc = SS.escapeHTML;
  const PETAL = { purple: "#A66BE0", white: "#F4F1EA" };
  const SEED = "#B9C75A", MUTED = "#A9B4D6", AMBER = "#FFB300", CYAN = "#4DD9FF", GREEN = "#2EE59D";

  function flower(svg, x, y, r, colour) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      SS.svgEl("circle", { cx: x + Math.cos(a) * r * 0.62, cy: y + Math.sin(a) * r * 0.62, r: r * 0.48, fill: PETAL[colour], stroke: "rgba(0,0,0,0.35)", "stroke-width": 1 }, svg);
    }
    SS.svgEl("circle", { cx: x, cy: y, r: r * 0.3, fill: AMBER }, svg);
  }
  function seed(svg, x, y, r, shape) {
    if (shape === "round") { SS.svgEl("circle", { cx: x, cy: y, r, fill: SEED, stroke: "rgba(0,0,0,0.4)", "stroke-width": 1 }, svg); return; }
    const pts = [];
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, rr = r * (i % 2 ? 0.72 : 1); pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]); }
    SS.svgEl("path", { d: SS.pathD(pts) + "Z", fill: SEED, stroke: "rgba(0,0,0,0.4)", "stroke-width": 1, "stroke-linejoin": "round" }, svg);
  }
  function glyph(svg, x, y, r, ph) {
    const [colour, shape] = ph.split(" ");
    if (shape) { flower(svg, x - r * 0.75, y, r * 0.8, colour); seed(svg, x + r * 0.85, y, r * 0.5, shape); }
    else flower(svg, x, y, r, colour);
  }

  SS.registerGame({
    id: "biology/breed",
    subject: "Biology",
    icon: "flower",
    title: "Breed the Pea",
    description: "Pick two parent pea plants to hit a target ratio. Punnett squares, 8 levels.",
    status: "live",
    maxScore: DATA.levels.length * 3,

    render(root) {
      const box = document.createElement("div");
      box.className = "ht br";
      root.appendChild(box);
      let index = 0, stars = [], stopAnim = null, unwatch = null, onKey = null;
      const stopAll = () => {
        if (stopAnim) stopAnim();
        if (unwatch) unwatch();
        if (onKey) document.removeEventListener("keydown", onKey);
        stopAnim = unwatch = onKey = null;
      };
      function start() { index = 0; stars = []; showLevel(); }

      function showLevel() {
        stopAll();
        const L = DATA.levels[index], genes = loci(L.genes), total = stars.reduce((a, b) => a + b, 0);
        const parents = [0, 1].map((p) => (L.fixed && L.fixed.parent === p ? L.fixed.genotype : genes.map((g) => options(g)[1]).join("")));
        let attempts = 0, fails = 0, result = null, solved = false, shown = 1;
        const keys = phenotypeKeys(L.genes);
        const parentHTML = (p) => {
          const fixed = L.fixed && L.fixed.parent === p;
          return `<div class="br-parent" data-p="${p}">
            <p class="br-parent-title"><b>Parent ${p + 1}</b>${fixed ? `<span class="br-fixed">${SS.icon("lock")}fixed</span>` : ""}</p>
            <svg class="br-mini" viewBox="0 0 80 44" role="img" aria-label="Parent ${p + 1}'s flower${genes.length > 1 ? " and seed" : ""}"></svg>
            ${genes.map((g, gi) => `<div class="br-gene" role="radiogroup" aria-label="Parent ${p + 1}: ${TRAITS[g].name}">
              <span class="br-gene-name">${TRAITS[g].name}</span>
              <div class="br-opts">${options(g).map((o) => `<button type="button" class="chip br-opt" role="radio" data-p="${p}" data-g="${gi}" data-v="${o}" aria-checked="false"${fixed ? " disabled" : ""}>${o}</button>`).join("")}</div>
            </div>`).join("")}
          </div>`;
        };
        box.innerHTML = `
          <div class="game-progress"><span>Level ${index + 1} of ${DATA.levels.length}</span><span aria-label="${total} stars so far">${SS.icon("star", { class: "is-filled" })}${total}</span></div>
          <p class="pr-title">Target: ${esc(L.text)}</p>
          <p class="note ht-tip">${genes.length > 1 ? "B = purple, b = white; R = round, r = wrinkled. Capital letters are dominant. The two genes are inherited independently." : "B = purple (dominant), b = white (recessive)."}${L.hint ? " " + esc(L.hint) : ""}</p>
          <div class="br-parents">${parentHTML(0)}<span class="br-x" aria-hidden="true">×</span>${parentHTML(1)}</div>
          <div class="btn-row"><button type="button" class="btn btn-launch" data-act="cross">${SS.icon("flower")}Cross!</button></div>
          <div class="br-out" hidden>
            <div class="graph-wrap"><svg class="br-square" role="img" aria-label="Punnett square"></svg></div>
            <div class="graph-wrap"><svg class="br-bars" role="img" aria-label="Offspring proportions compared with the target"></svg></div>
          </div>
          <p class="ht-feedback" aria-live="polite"></p>
          <div class="btn-row ht-actions"></div>`;

        function syncParents() {
          box.querySelectorAll(".br-opt").forEach((b) => {
            const p = Number(b.dataset.p), gi = Number(b.dataset.g);
            b.setAttribute("aria-checked", String(parents[p].slice(gi * 2, gi * 2 + 2) === b.dataset.v));
            b.setAttribute("aria-pressed", b.getAttribute("aria-checked"));
          });
          box.querySelectorAll(".br-mini").forEach((svg, p) => {
            svg.innerHTML = "";
            const ph = phenotype(parents[p]);
            glyph(svg, 40, 22, 17, ph);
            svg.setAttribute("aria-label", `Parent ${p + 1}: ${parents[p]}, ${ph}`);
          });
        }
        box.querySelectorAll(".br-opt").forEach((b) => b.addEventListener("click", () => {
          if (solved) return;
          const p = Number(b.dataset.p), gi = Number(b.dataset.g);
          parents[p] = parents[p].slice(0, gi * 2) + b.dataset.v + parents[p].slice(gi * 2 + 2);
          syncParents();
        }));
        syncParents();

        function drawSquare() {
          if (!result) return;
          const svg = box.querySelector(".br-square");
          const n = result.rows.length, { W, font } = SS.fit(svg, 1, n === 2 ? 0.8 : 1);
          const head = Math.max(font * 2.6, 30), cell = Math.min((W - head - 4) / n, n === 2 ? 110 : 80), H = head + cell * n + 4;
          svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.style.height = "auto";
          const ox = (W - head - cell * n) / 2;
          const t = (s, x, y, col, size, w = 800) => { const e = SS.svgEl("text", { x, y, fill: col, "font-size": size, "font-weight": w, "text-anchor": "middle", "font-family": "system-ui, sans-serif" }, svg); e.textContent = s; };
          t("P1 \\ P2", ox + head / 2, head * 0.62, MUTED, font * 0.8, 600);
          result.cols.forEach((g, j) => t(g, ox + head + cell * (j + 0.5), head * 0.65, AMBER, font * 1.1));
          result.rows.forEach((g, i) => t(g, ox + head / 2, head + cell * (i + 0.5) + font * 0.35, CYAN, font * 1.1));
          result.cells.forEach((row, i) => row.forEach((g, j) => {
            const k = i * n + j;
            if (k >= shown) return;
            const x = ox + head + cell * j, y = head + cell * i, ph = phenotype(g);
            const grp = SS.svgEl("g", { opacity: k === shown - 1 && shown < n * n ? 0.6 : 1 }, svg);
            SS.svgEl("rect", { x: x + 1.5, y: y + 1.5, width: cell - 3, height: cell - 3, rx: 6, fill: "rgba(255,255,255,0.05)", stroke: "rgba(255,255,255,0.25)" }, grp);
            glyph(grp, x + cell / 2, y + cell * 0.42, cell * 0.2, ph);
            t(g, x + cell / 2, y + cell * 0.86, "#fff", Math.min(font, cell * 0.2), 700);
          }));
        }
        function drawBars() {
          if (!result) return;
          const svg = box.querySelector(".br-bars");
          const sumT = Object.values(L.target).reduce((a, b) => a + b, 0);
          const { W, font } = SS.fit(svg, 1, 1);
          const rowH = font * 3.8, H = rowH * keys.length + font * 2.6;
          svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.style.height = "auto";
          const lx = 8, bx = Math.min(W * 0.44, 170), bw = W - bx - 50;
          const t = (s, x, y, col, size, anchor = "start", w = 700) => { const e = SS.svgEl("text", { x, y, fill: col, "font-size": size, "font-weight": w, "text-anchor": anchor, "font-family": "system-ui, sans-serif" }, svg); e.textContent = s; };
          SS.svgEl("rect", { x: bx, y: 4, width: 14, height: 8, fill: "none", stroke: GREEN, "stroke-width": 2 }, svg);
          t("target", bx + 18, 13, MUTED, font);
          SS.svgEl("rect", { x: bx + 76, y: 4, width: 14, height: 8, fill: AMBER }, svg);
          t("your cross", bx + 94, 13, MUTED, font);
          keys.forEach((k, i) => {
            const y = font * 2.2 + i * rowH, want = (L.target[k] || 0) / sumT, got = (result.counts[k] || 0) / result.total;
            const [colour, shape] = k.split(" ");
            glyph(svg, lx + 14, y + rowH * 0.42, Math.min(11, font * 0.9), k);
            t(colour + (shape ? " " + shape : ""), lx + (shape ? 36 : 30), y + rowH * 0.42 + font * 0.35, "#fff", font);
            SS.svgEl("rect", { x: bx, y: y + rowH * 0.12, width: bw, height: rowH * 0.3, rx: 4, fill: "rgba(255,255,255,0.06)" }, svg);
            SS.svgEl("rect", { x: bx, y: y + rowH * 0.12, width: Math.max(0.01, bw * want), height: rowH * 0.3, rx: 4, fill: "none", stroke: GREEN, "stroke-width": 2 }, svg);
            SS.svgEl("rect", { x: bx, y: y + rowH * 0.48, width: bw * got, height: rowH * 0.3, rx: 4, fill: AMBER }, svg);
            t(`${(want * 100).toFixed(want * 100 % 1 ? 1 : 0)}%`, bx + bw + 6, y + rowH * 0.36, GREEN, font * 0.95);
            t(`${(got * 100).toFixed(got * 100 % 1 ? 1 : 0)}%`, bx + bw + 6, y + rowH * 0.74, AMBER, font * 0.95);
          });
        }
        const redraw = () => { drawSquare(); drawBars(); };

        function doCross() {
          if (solved) return;
          attempts++;
          result = cross(parents[0], parents[1]);
          box.querySelector(".br-out").hidden = false;
          const ok = matches(result, L.target);
          const fb = box.querySelector(".ht-feedback");
          const ratio = ratioText(result.counts, L.genes);
          if (stopAnim) stopAnim();
          const n = result.total;
          shown = SS.reducedMotion() ? n : 0;
          let tt = 0;
          const after = () => {
            if (ok) {
              solved = true;
              const s = starsFor(attempts);
              fb.innerHTML = `${SS.icon("check")}Solved in ${attempts} cross${attempts > 1 ? "es" : ""}! ${esc(parents[0])} × ${esc(parents[1])} gives ${esc(ratio)}.`;
              fb.className = "ht-feedback pop right";
              if (window.SFX) SFX.playCorrect();
              const last = index === DATA.levels.length - 1;
              box.querySelector(".ht-actions").innerHTML = `<p class="ht-stars pop stars-${s}">${SS.stars(s)}</p><button type="button" class="btn" data-act="next">${last ? "See results" : "Next level →"}</button>`;
              box.querySelectorAll(".br-opt").forEach((b) => (b.disabled = true));
              box.querySelector('[data-act="cross"]').disabled = true;
              const next = box.querySelector('[data-act="next"]');
              next.addEventListener("click", () => { stars.push(s); index++; if (last) finish(); else showLevel(); });
              next.focus({ preventScroll: true });
            } else {
              fails++;
              fb.innerHTML = `${SS.icon("x")}Not yet: this cross gives ${esc(ratio)}. Change a parent and cross again.`;
              fb.className = "ht-feedback pop wrong";
              if (window.SFX) SFX.playWrong();
              if (fails >= DATA.skipAfter && !box.querySelector('[data-act="skip"]')) {
                box.querySelector(".ht-actions").innerHTML = `<button type="button" class="btn btn-secondary" data-act="skip">Skip level (0 stars)</button>`;
                box.querySelector('[data-act="skip"]').addEventListener("click", () => {
                  // show one stored-by-search answer, then move on with 0 stars
                  const sol = solutions(L)[0];
                  solved = true;
                  parents[0] = sol[0]; parents[1] = sol[1]; syncParents();
                  result = cross(sol[0], sol[1]); shown = result.total; redraw();
                  box.querySelectorAll(".br-opt").forEach((x) => (x.disabled = true));
                  box.querySelector('[data-act="cross"]').disabled = true;
                  fb.innerHTML = `One answer: ${esc(sol[0])} × ${esc(sol[1])}, which gives ${esc(ratioText(result.counts, L.genes))}.`;
                  fb.className = "ht-feedback";
                  const last = index === DATA.levels.length - 1;
                  box.querySelector(".ht-actions").innerHTML = `<button type="button" class="btn" data-act="next">${last ? "See results" : "Next level →"}</button>`;
                  const next = box.querySelector('[data-act="next"]');
                  next.addEventListener("click", () => { stars.push(0); index++; if (last) finish(); else showLevel(); });
                  next.focus({ preventScroll: true });
                });
              }
            }
          };
          if (shown >= n) { redraw(); after(); return; }
          redraw();
          stopAnim = SS.loop((dt) => {
            tt += dt;
            const want = Math.min(n, Math.floor(tt / (0.9 / n)) + 1);
            if (want !== shown) { shown = want; drawSquare(); }
            if (shown >= n) { drawSquare(); stopAnim = null; after(); return false; }
          });
          drawBars();
        }
        box.querySelector('[data-act="cross"]').addEventListener("click", doCross);
        onKey = (e) => {
          if (e.key === "Enter" && !solved && document.activeElement && document.activeElement.classList.contains("br-opt")) { e.preventDefault(); doCross(); }
        };
        document.addEventListener("keydown", onKey);
        unwatch = SS.watchWidth(box.querySelector(".br-out"), redraw);
        const first = box.querySelector(".br-opt:not([disabled])");
        if (first) first.focus({ preventScroll: true });
      }

      function finish() {
        stopAll();
        const score = stars.reduce((a, b) => a + b, 0), max = DATA.levels.length * 3;
        Kit.results(box, {
          game: "biology/breed", title: "Breed the Pea", score, total: max, unit: "stars",
          message: message(score, max),
          details: [`Levels solved: ${stars.filter((s) => s > 0).length} of ${DATA.levels.length}`, { html: stars.map((n) => SS.stars(n)).join(" ") }],
          xp: xpFor(stars, window.SuperScienceXPConfig.minigames["biology/breed"]),
          onAgain: start,
        });
      }

      start();
      return stopAll;
    },
  });
})();
