/* Content for Trend Tapper (#games/chemistry/trends): elements 1–36.
 * DATA SOURCES (standard reference values):
 *   en   Pauling electronegativity, as listed in the CRC Handbook of Chemistry and Physics. Noble gases: none
 *        given (He, Ne, Ar have no Pauling value; Kr's 3.00 is kept for completeness but never asked).
 *   r    covalent radius in pm, B. Cordero et al., "Covalent radii revisited", Dalton Trans. 2008, 2832–2838
 *        (C is the sp³ value; Mn, Fe, Co are the low-spin values). Covalent radii of noble gases are not
 *        comparable with the others, so noble gases are never used in radius questions.
 *   ie   first ionisation energy in kJ/mol, NIST Atomic Spectra Database (as tabulated in the CRC Handbook),
 *        to about ±1 kJ/mol.
 * CONVENTIONS: groups numbered 1–18 (IUPAC). Questions only use main-group elements from Li (3) to Kr (36);
 * H, He and the transition metals Sc–Zn are shown but never asked about (their trends are irregular).
 *
 *   elements   [Z, symbol, name, group, period, en, r, ie]   (null = no value)
 *   tiers      10 questions: across a period, down a group, then mixed (anywhere on the table)
 *   margin     the right answer must beat the runner-up by at least this fraction (no near-ties)
 */
(function () {
  const E = [
    [1, "H", "Hydrogen", 1, 1, 2.20, 31, 1312.0],
    [2, "He", "Helium", 18, 1, null, 28, 2372.3],
    [3, "Li", "Lithium", 1, 2, 0.98, 128, 520.2],
    [4, "Be", "Beryllium", 2, 2, 1.57, 96, 899.5],
    [5, "B", "Boron", 13, 2, 2.04, 84, 800.6],
    [6, "C", "Carbon", 14, 2, 2.55, 76, 1086.5],
    [7, "N", "Nitrogen", 15, 2, 3.04, 71, 1402.3],
    [8, "O", "Oxygen", 16, 2, 3.44, 66, 1313.9],
    [9, "F", "Fluorine", 17, 2, 3.98, 57, 1681.0],
    [10, "Ne", "Neon", 18, 2, null, 58, 2080.7],
    [11, "Na", "Sodium", 1, 3, 0.93, 166, 495.8],
    [12, "Mg", "Magnesium", 2, 3, 1.31, 141, 737.7],
    [13, "Al", "Aluminium", 13, 3, 1.61, 121, 577.5],
    [14, "Si", "Silicon", 14, 3, 1.90, 111, 786.5],
    [15, "P", "Phosphorus", 15, 3, 2.19, 107, 1011.8],
    [16, "S", "Sulfur", 16, 3, 2.58, 105, 999.6],
    [17, "Cl", "Chlorine", 17, 3, 3.16, 102, 1251.2],
    [18, "Ar", "Argon", 18, 3, null, 106, 1520.6],
    [19, "K", "Potassium", 1, 4, 0.82, 203, 418.8],
    [20, "Ca", "Calcium", 2, 4, 1.00, 176, 589.8],
    [21, "Sc", "Scandium", 3, 4, 1.36, 170, 633.1],
    [22, "Ti", "Titanium", 4, 4, 1.54, 160, 658.8],
    [23, "V", "Vanadium", 5, 4, 1.63, 153, 650.9],
    [24, "Cr", "Chromium", 6, 4, 1.66, 139, 652.9],
    [25, "Mn", "Manganese", 7, 4, 1.55, 139, 717.3],
    [26, "Fe", "Iron", 8, 4, 1.83, 132, 762.5],
    [27, "Co", "Cobalt", 9, 4, 1.88, 126, 760.4],
    [28, "Ni", "Nickel", 10, 4, 1.91, 124, 737.1],
    [29, "Cu", "Copper", 11, 4, 1.90, 132, 745.5],
    [30, "Zn", "Zinc", 12, 4, 1.65, 122, 906.4],
    [31, "Ga", "Gallium", 13, 4, 1.81, 122, 578.8],
    [32, "Ge", "Germanium", 14, 4, 2.01, 120, 762.0],
    [33, "As", "Arsenic", 15, 4, 2.18, 119, 947.0],
    [34, "Se", "Selenium", 16, 4, 2.55, 120, 941.0],
    [35, "Br", "Bromine", 17, 4, 2.96, 120, 1139.9],
    [36, "Kr", "Krypton", 18, 4, 3.00, 116, 1350.8],
  ];
  const TRENDS = {
    elements: E.map(([Z, sym, name, group, period, en, r, ie]) => ({ Z, sym, name, group, period, en, r, ie })),
    margin: 0.03,
    tiers: [
      { id: "period", name: "Across a period", dot: "green", count: 4 },
      { id: "group", name: "Down a group", dot: "yellow", count: 3 },
      { id: "mixed", name: "Mixed", dot: "red", count: 3 },
    ],
  };
  if (typeof module !== "undefined" && module.exports) module.exports = TRENDS;
  if (typeof window !== "undefined" && window.SuperScience) {
    window.SuperScience.gameData = window.SuperScience.gameData || {};
    window.SuperScience.gameData.trends = TRENDS;
  }
})();
