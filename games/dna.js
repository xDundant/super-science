/* Minigame (Biology signature): DNA Decoder (#games/biology/dna)
 * 8 rounds in 3 levels:
 *   (a) 3 × transcription: a DNA template strand → tap the mRNA bases (A, U, G, C)
 *   (b) 3 × translation:   an mRNA strand → tap the amino acids (with a collapsible codon table)
 *   (c) 2 × mutation:      one base changes → is it silent, missense or nonsense?
 * Uses the standard genetic code in games/data/dna.js.
 */
(function () {
  /* ---------- Game rules (no screen code, so they can be tested in Node) ---------- */
  const Kit = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameKit) || require("./kit.js");
  const DATA = (typeof window !== "undefined" && window.SuperScience && window.SuperScience.gameData && window.SuperScience.gameData.dna) || require("./data/dna.js");

  // Base pairing from the DNA TEMPLATE strand to mRNA: A→U, T→A, G→C, C→G
  const PAIR = { A: "U", T: "A", G: "C", C: "G" };
  // …and back again (to build a template strand from an mRNA strand)
  const UNPAIR = { U: "A", A: "T", C: "G", G: "C" };

  const bases = (strand) => strand.replace(/\s+/g, "").split("");
  const codonsOf = (strand) => strand.trim().split(/\s+/);
  const transcribe = (template) => codonsOf(template).map((c) => c.split("").map((b) => PAIR[b]).join("")).join(" ");
  const templateFor = (mrna) => codonsOf(mrna).map((c) => c.split("").map((b) => UNPAIR[b]).join("")).join(" ");

  // Translate codon by codon, stopping at (and including) the first stop codon
  function translate(mrna, table = DATA.CODONS) {
    const out = [];
    for (const codon of codonsOf(mrna)) {
      const aa = table[codon];
      if (!aa) throw new Error(`Unknown codon ${codon}`);
      out.push(aa);
      if (aa === "Stop") break;
    }
    return out;
  }

  // Apply a point mutation: base number `at` (0-based, spaces not counted) becomes `to`
  function mutate(mrna, at, to) {
    const b = bases(mrna);
    b[at] = to;
    return codonsOf(mrna).map((_, k) => b.slice(k * 3, k * 3 + 3).join("")).join(" ");
  }

  // Classify a point mutation by comparing the amino acid of the changed codon
  //   silent:   same amino acid   missense: a different amino acid   nonsense: now a stop codon
  function classify(mrna, at, to, table = DATA.CODONS) {
    const k = Math.floor(at / 3);
    const before = table[codonsOf(mrna)[k]], after = table[codonsOf(mutate(mrna, at, to))[k]];
    if (before === after) return "silent";
    if (after === "Stop") return "nonsense";
    return "missense";
  }

  // The 8 rounds: 3 transcription + 3 translation (different strands) + 2 mutations of different types
  function makeRounds(random, data = DATA) {
    const strands = Kit.shuffle(data.STRANDS, random);
    const rounds = [];
    strands.slice(0, 3).forEach((m) => {
      const mrna = codonsOf(m).slice(0, 3).join(" ");
      rounds.push({ type: "transcribe", template: templateFor(mrna), answer: bases(mrna) });
    });
    strands.slice(3, 6).forEach((m) => rounds.push({ type: "translate", mrna: m, answer: translate(m, data.CODONS) }));
    const muts = Kit.shuffle(data.MUTATIONS, random);
    const first = muts[0];
    const second = muts.find((x) => classify(x.mrna, x.at, x.to, data.CODONS) !== classify(first.mrna, first.at, first.to, data.CODONS));
    [first, second].forEach((x) => rounds.push({ type: "mutation", mutation: x, answer: classify(x.mrna, x.at, x.to, data.CODONS) }));
    return rounds;
  }

  const sameList = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  const xpFor = (correct, cfg) => correct * cfg.perCorrect;
  function message(correct, total) {
    if (correct === total) return "Flawless! You read DNA like a ribosome";
    if (correct >= total * 0.75) return "Great decoding! Transcription and translation sorted";
    if (correct >= total * 0.5) return "Good work! Remember: DNA T pairs with mRNA A";
    return "Keep at it! Pair the bases, then read the mRNA three letters at a time";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { PAIR, transcribe, templateFor, translate, mutate, classify, makeRounds, sameList, xpFor, message, codonsOf, bases };
  }
  if (typeof window === "undefined" || !window.SuperScience || !window.SuperScience.gameKit) return;

  /* ---------- On screen ---------- */
  const SS = window.SuperScience;
  const esc = SS.escapeHTML;
  const LEVELS = {
    transcribe: `${SS.icon("test-tube")}Level 1: Transcription`,
    translate: `${SS.icon("microscope")}Level 2: Translation`,
    mutation: `${SS.icon("triangle-alert")}Level 3: Mutations`,
  };
  const ALL_AA = [...new Set(Object.values(DATA.CODONS))];
  const TYPES = [
    { id: "silent", label: "Silent", hint: "same amino acid" },
    { id: "missense", label: "Missense", hint: "a different amino acid" },
    { id: "nonsense", label: "Nonsense", hint: "a stop codon" },
  ];

  // The collapsible codon table (16 boxes: first base × second base, 4 codons each)
  function codonTable(pickable) {
    const B = ["U", "C", "A", "G"];
    return `
      <details class="dna-table">
        <summary>${SS.icon("book-open")}Codon table (mRNA → amino acid)</summary>
        <p class="note">Find the first base, then the second, then the third.${pickable ? " Tap an amino acid to use it." : ""}</p>
        <div class="dna-grid">
          ${B.map((a) => B.map((b) => `
            <div class="dna-cell">
              ${B.map((c) => {
                const codon = a + b + c, aa = DATA.CODONS[codon];
                return pickable
                  ? `<button type="button" class="dna-codon" data-aa="${aa}" title="${esc(DATA.NAMES[aa])}"><b>${codon}</b> ${aa}</button>`
                  : `<span class="dna-codon" title="${esc(DATA.NAMES[aa])}"><b>${codon}</b> ${aa}</span>`;
              }).join("")}
            </div>`).join("")).join("")}
        </div>
      </details>`;
  }

  SS.registerGame({
    id: "biology/dna",
    subject: "Biology",
    icon: "dna",
    title: "DNA Decoder",
    description: "Transcribe DNA, translate mRNA and classify mutations.",
    status: "live",
    maxScore: 8,

    render(root) {
      const box = document.createElement("div");
      box.className = "dna";
      root.appendChild(box);
      let rounds = [], index = 0, got = [], onKey = null;
      const stop = () => { if (onKey) document.removeEventListener("keydown", onKey); onKey = null; };

      function start() {
        rounds = makeRounds(Kit.rng(Kit.newSeed()));
        index = 0;
        got = [];
        showRound();
      }

      function header(r) {
        const score = got.filter(Boolean).length;
        return `
          <div class="game-progress"><span>Round ${index + 1} of ${rounds.length}</span><span aria-label="${score} correct so far">✓ ${score}</span></div>
          <p class="pr-title">${LEVELS[r.type]}</p>`;
      }

      // Show the result of a round, then the Next button
      function finishRound(right, text) {
        got.push(right);
        const fb = box.querySelector(".q3-feedback");
        fb.textContent = text;
        fb.className = "q3-feedback pop " + (right ? "right" : "wrong");
        if (window.SFX) (right ? SFX.playCorrect() : SFX.playWrong());
        stop();
        const last = index === rounds.length - 1;
        const row = box.querySelector(".dna-actions");
        row.innerHTML = `<button type="button" class="btn" data-act="next">${last ? "See results" : "Next round →"}</button>`;
        const next = row.querySelector('[data-act="next"]');
        next.addEventListener("click", () => { index++; if (last) finish(); else showRound(); });
        next.focus({ preventScroll: true });
      }

      // Stagger the marking of answer slots (CSS pop with small delays; calm with reduced motion)
      function mark(slots, ok) {
        const step = SS.reducedMotion() ? 0 : 0.05;
        slots.forEach((s, i) => {
          s.classList.add(ok[i] ? "is-right" : "is-wrong", "pop");
          s.style.animationDelay = `${(i * step).toFixed(2)}s`;
        });
      }

      function showRound() {
        stop();
        const r = rounds[index];
        if (r.type === "transcribe") showTranscribe(r);
        else if (r.type === "translate") showTranslate(r);
        else showMutation(r);
      }

      /* ----- (a) Transcription ----- */
      function showTranscribe(r) {
        const tBases = bases(r.template);
        const typed = [];
        box.innerHTML = `
          ${header(r)}
          <p class="game-prompt">Transcribe this DNA template strand into mRNA. Pair each base: <b>A→U, T→A, G→C, C→G</b>.</p>
          <div class="dna-strand"><span class="dna-end">3′</span>${codonsOf(r.template).map((c) => `<span class="dna-codon-group">${c.split("").map((b) => `<span class="dna-base dna-${b}">${b}</span>`).join("")}</span>`).join("")}<span class="dna-end">5′</span><span class="dna-label">DNA template</span></div>
          <div class="dna-strand dna-answer" aria-live="polite"><span class="dna-end">5′</span>${[0, 1, 2].map((k) => `<span class="dna-codon-group">${[0, 1, 2].map((j) => `<span class="dna-slot" data-i="${k * 3 + j}"></span>`).join("")}</span>`).join("")}<span class="dna-end">3′</span><span class="dna-label">mRNA</span></div>
          <div class="dna-keys" role="group" aria-label="mRNA bases">
            ${["A", "U", "G", "C"].map((b) => `<button type="button" class="dna-key dna-${b}" data-b="${b}" aria-keyshortcuts="${b}">${b}</button>`).join("")}
            <button type="button" class="dna-key dna-back" data-b="back" aria-label="Delete last base" aria-keyshortcuts="Backspace">⌫</button>
          </div>
          <p class="q3-feedback" aria-live="assertive"></p>
          <div class="btn-row dna-actions"><button type="button" class="btn" data-act="check" disabled>Check</button></div>`;
        const slots = [...box.querySelectorAll(".dna-slot")];
        const checkBtn = box.querySelector('[data-act="check"]');
        const show = () => {
          slots.forEach((s, i) => { s.textContent = typed[i] || ""; s.className = "dna-slot" + (typed[i] ? ` dna-${typed[i]}` : "") + (i === typed.length ? " is-next" : ""); });
          checkBtn.disabled = typed.length < tBases.length;
        };
        const press = (b) => {
          if (b === "back") typed.pop();
          else if (typed.length < tBases.length) typed.push(b);
          show();
        };
        box.querySelectorAll(".dna-key").forEach((k) => k.addEventListener("click", () => press(k.dataset.b)));
        onKey = (e) => {
          if (e.altKey || e.ctrlKey || e.metaKey) return;
          const k = e.key.toUpperCase();
          if (["A", "U", "G", "C"].includes(k)) { e.preventDefault(); press(k); }
          else if (e.key === "Backspace") { e.preventDefault(); press("back"); }
        };
        document.addEventListener("keydown", onKey);
        checkBtn.addEventListener("click", () => {
          box.querySelectorAll(".dna-key").forEach((k) => { k.disabled = true; });
          const ok = typed.map((b, i) => b === r.answer[i]);
          slots.forEach((s) => s.classList.remove("is-next"));
          mark(slots, ok);
          const right = ok.every(Boolean);
          finishRound(right, right ? "✓ Perfect transcription!" : `✗ The mRNA is ${codonsOf(transcribe(r.template)).join(" ")}`);
        });
        show();
        box.querySelector(".dna-key").focus({ preventScroll: true });
      }

      /* ----- (b) Translation ----- */
      function showTranslate(r) {
        const codons = codonsOf(r.mrna);
        const picks = [];
        // Buttons: the right amino acids plus some others, shuffled
        const random = Kit.rng(Kit.newSeed());
        const others = Kit.shuffle(ALL_AA.filter((a) => !r.answer.includes(a)), random).slice(0, 8 - new Set(r.answer).size);
        const palette = Kit.shuffle([...new Set(r.answer)].concat(others), random);
        box.innerHTML = `
          ${header(r)}
          <p class="game-prompt">Translate this mRNA. Read it 3 bases (one codon) at a time and pick each amino acid.</p>
          <div class="dna-translate">
            ${codons.map((c, k) => `
              <div class="dna-pair">
                <span class="dna-codon-group">${c.split("").map((b) => `<span class="dna-base dna-${b}">${b}</span>`).join("")}</span>
                <span class="dna-aa-slot" data-i="${k}"></span>
              </div>`).join("")}
          </div>
          <div class="dna-palette" role="group" aria-label="Amino acids">
            ${palette.map((a) => `<button type="button" class="dna-aa" data-aa="${a}" title="${esc(DATA.NAMES[a])}">${a}</button>`).join("")}
            <button type="button" class="dna-aa dna-back" data-aa="back" aria-label="Delete last amino acid">⌫</button>
          </div>
          ${codonTable(true)}
          <p class="q3-feedback" aria-live="assertive"></p>
          <div class="btn-row dna-actions"><button type="button" class="btn" data-act="check" disabled>Check</button></div>`;
        const slots = [...box.querySelectorAll(".dna-aa-slot")];
        const checkBtn = box.querySelector('[data-act="check"]');
        const show = () => {
          slots.forEach((s, i) => { s.textContent = picks[i] || "?"; s.classList.toggle("is-empty", !picks[i]); s.classList.toggle("is-next", i === picks.length); });
          checkBtn.disabled = picks.length < codons.length;
        };
        const press = (a) => {
          if (a === "back") picks.pop();
          else if (picks.length < codons.length) picks.push(a);
          show();
        };
        box.querySelectorAll("[data-aa]").forEach((b) => b.addEventListener("click", () => press(b.dataset.aa)));
        onKey = (e) => { if (e.key === "Backspace" && !e.altKey && !e.ctrlKey && !e.metaKey) { e.preventDefault(); press("back"); } };
        document.addEventListener("keydown", onKey);
        checkBtn.addEventListener("click", () => {
          box.querySelectorAll("[data-aa]").forEach((b) => { b.disabled = true; });
          const ok = picks.map((a, i) => a === r.answer[i]);
          slots.forEach((s) => s.classList.remove("is-next"));
          mark(slots, ok);
          const right = sameList(picks, r.answer);
          finishRound(right, right ? "✓ Correct protein!" : `✗ It's ${r.answer.join(" – ")}`);
        });
        show();
        box.querySelector(".dna-aa").focus({ preventScroll: true });
      }

      /* ----- (c) Mutation ----- */
      function showMutation(r) {
        const m = r.mutation;
        const after = mutate(m.mrna, m.at, m.to);
        const k = Math.floor(m.at / 3);
        const strand = (s, highlight) => `<span class="dna-codon-group-row">${codonsOf(s).map((c, ci) => `<span class="dna-codon-group${ci === k ? " is-focus" : ""}">${c.split("").map((b, j) => `<span class="dna-base dna-${b}${highlight && ci * 3 + j === m.at ? " is-changed" : ""}">${b}</span>`).join("")}</span>`).join("")}</span>`;
        const aaLine = (s) => translate(s).map((a, ci) => `<span class="dna-aa-tag${ci === k ? " is-focus" : ""}">${a}</span>`).join("");
        box.innerHTML = `
          ${header(r)}
          <p class="game-prompt">One base has changed (a point mutation). What kind of mutation is it?</p>
          <div class="dna-mut">
            <p class="dna-mut-label">Before</p>${strand(m.mrna, false)}
            <p class="dna-mut-label">After</p>${strand(after, true)}
            <div class="dna-mut-aa" hidden><p class="dna-mut-label">Amino acids before → after</p><div>${aaLine(m.mrna)}</div><div>${aaLine(after)}</div></div>
          </div>
          ${codonTable(false)}
          <div class="dna-types" role="group" aria-label="Mutation type">
            ${TYPES.map((t) => `<button type="button" class="dna-type" data-t="${t.id}"><b>${t.label}</b><small>${t.hint}</small></button>`).join("")}
          </div>
          <p class="q3-feedback" aria-live="assertive"></p>
          <p class="note dna-note" hidden>${esc(m.note)}</p>
          <div class="btn-row dna-actions"></div>`;
        box.querySelectorAll(".dna-type").forEach((b) => b.addEventListener("click", () => {
          const right = b.dataset.t === r.answer;
          box.querySelectorAll(".dna-type").forEach((x) => {
            x.disabled = true;
            if (x.dataset.t === r.answer) x.classList.add("is-correct");
            else if (x === b) x.classList.add("is-wrong");
          });
          const aa = box.querySelector(".dna-mut-aa");
          aa.hidden = false; aa.classList.add("fade-in");
          const note = box.querySelector(".dna-note");
          note.hidden = false; note.classList.add("fade-in");
          const label = TYPES.find((t) => t.id === r.answer).label.toLowerCase();
          finishRound(right, right ? `✓ Yes, it's ${label}!` : `✗ It's ${label}.`);
        }));
        box.querySelector(".dna-type").focus({ preventScroll: true });
      }

      function finish() {
        stop();
        const correct = got.filter(Boolean).length;
        Kit.results(box, {
          game: "biology/dna", title: "DNA Decoder", score: correct, total: rounds.length, unit: "correct",
          message: message(correct, rounds.length),
          details: [`Transcription ${got.slice(0, 3).filter(Boolean).length}/3 · Translation ${got.slice(3, 6).filter(Boolean).length}/3 · Mutations ${got.slice(6).filter(Boolean).length}/2`],
          xp: xpFor(correct, window.SuperScienceXPConfig.minigames["biology/dna"]),
          onAgain: start,
        });
      }

      start();
      return stop;
    },
  });
})();
