/* Content for DNA Decoder (#games/biology/dna).
 * CODONS: the standard genetic code, all 64 mRNA codons (5'→3') → amino acid (3-letter name).
 *   3 stop codons (UAA, UAG, UGA). AUG = Met, which is also the "start" codon.
 * STRANDS: short mRNA strands (each starts with AUG). The game makes the DNA template strand from
 *   them (by base pairing) for transcription rounds, and translates them for translation rounds.
 * MUTATIONS: one base in an mRNA strand changes (a point mutation). The game WORKS OUT whether it is
 *   silent, missense or nonsense from the codon table; nothing is typed in.
 */
(function () {
  const CODONS = {
      UUU: "Phe", UUC: "Phe", UUA: "Leu", UUG: "Leu",
      UCU: "Ser", UCC: "Ser", UCA: "Ser", UCG: "Ser",
      UAU: "Tyr", UAC: "Tyr", UAA: "Stop", UAG: "Stop",
      UGU: "Cys", UGC: "Cys", UGA: "Stop", UGG: "Trp",

      CUU: "Leu", CUC: "Leu", CUA: "Leu", CUG: "Leu",
      CCU: "Pro", CCC: "Pro", CCA: "Pro", CCG: "Pro",
      CAU: "His", CAC: "His", CAA: "Gln", CAG: "Gln",
      CGU: "Arg", CGC: "Arg", CGA: "Arg", CGG: "Arg",

      AUU: "Ile", AUC: "Ile", AUA: "Ile", AUG: "Met",
      ACU: "Thr", ACC: "Thr", ACA: "Thr", ACG: "Thr",
      AAU: "Asn", AAC: "Asn", AAA: "Lys", AAG: "Lys",
      AGU: "Ser", AGC: "Ser", AGA: "Arg", AGG: "Arg",

      GUU: "Val", GUC: "Val", GUA: "Val", GUG: "Val",
      GCU: "Ala", GCC: "Ala", GCA: "Ala", GCG: "Ala",
      GAU: "Asp", GAC: "Asp", GAA: "Glu", GAG: "Glu",
      GGU: "Gly", GGC: "Gly", GGA: "Gly", GGG: "Gly",
  };

  // Full names (shown in the codon table)
  const NAMES = {
    Phe: "Phenylalanine", Leu: "Leucine", Ser: "Serine", Tyr: "Tyrosine", Cys: "Cysteine", Trp: "Tryptophan",
    Pro: "Proline", His: "Histidine", Gln: "Glutamine", Arg: "Arginine", Ile: "Isoleucine", Met: "Methionine",
    Thr: "Threonine", Asn: "Asparagine", Lys: "Lysine", Val: "Valine", Ala: "Alanine", Asp: "Aspartic acid",
    Glu: "Glutamic acid", Gly: "Glycine", Stop: "Stop (end of the protein)",
  };

  // mRNA strands, written in codons. Transcription rounds use the first 3 codons; translation uses all 4.
  const STRANDS = [
    "AUG CCU GAA UAA",
    "AUG GCA UUU UGA",
    "AUG UGG CAC UAG",
    "AUG AAA GGC UAA",
    "AUG UCU ACG UGA",
    "AUG GAU UGC UAG",
    "AUG CAG AUA UAA",
    "AUG GUC AAC UGA",
  ];

  // Point mutations: in strand `mrna`, base number `at` (0 = first base, spaces not counted) becomes `to`
  const MUTATIONS = [
    { id: "glu-silent", mrna: "AUG GAA CUU", at: 5, to: "G", note: "GAA and GAG both code for Glu." },
    { id: "leu-silent", mrna: "AUG CUU GGU", at: 5, to: "C", note: "CUU and CUC both code for Leu." },
    { id: "gly-silent", mrna: "AUG AAA GGU", at: 8, to: "C", note: "GGU and GGC both code for Gly." },
    { id: "sickle", mrna: "AUG GAG AAA", at: 4, to: "U", note: "GAG (Glu) → GUG (Val): the change behind sickle-cell anaemia." },
    { id: "cys-tyr", mrna: "AUG UGU CCA", at: 4, to: "A", note: "UGU (Cys) → UAU (Tyr): a different amino acid." },
    { id: "lys-arg", mrna: "AUG AAA UUC", at: 4, to: "G", note: "AAA (Lys) → AGA (Arg): a different amino acid." },
    { id: "tyr-stop", mrna: "AUG UAC GGA", at: 5, to: "A", note: "UAC (Tyr) → UAA (Stop): the protein is cut short." },
    { id: "gln-stop", mrna: "AUG CAG UCU", at: 3, to: "U", note: "CAG (Gln) → UAG (Stop): the protein is cut short." },
    { id: "trp-stop", mrna: "AUG UGG AAG", at: 5, to: "A", note: "UGG (Trp) → UGA (Stop): the protein is cut short." },
  ];

  const DNA = { CODONS, NAMES, STRANDS, MUTATIONS };
  if (typeof module !== "undefined" && module.exports) module.exports = DNA;
  if (typeof window !== "undefined" && window.SuperScience) {
    window.SuperScience.gameData = window.SuperScience.gameData || {};
    window.SuperScience.gameData.dna = DNA;
  }
})();
