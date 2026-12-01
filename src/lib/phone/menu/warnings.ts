/**
 * Text a voice may read badly. PURE and safe in the browser. Warnings only: the builder shows them and saving is not
 * stopped (what is refused outright is in ./definition.ts).
 */
export const WARNINGS = ["digits", "capitals", "slash", "range"] as const;
export type Warning = (typeof WARNINGS)[number];

const TESTS: Record<Warning, RegExp> = {
  /** read as one large number */
  digits: /\d{4,}/,
  /** may be spelled out letter by letter (built here: the compiler target predates the /u literal) */
  capitals: new RegExp("(?<!\\p{L})\\p{Lu}{4,}(?!\\p{L})", "u"),
  slash: /\//,
  /** "9-5", "9:00–17:00" */
  range: /(?<![\d:])\d{1,2}(:\d{2})?\s?[-–—]\s?\d{1,2}(:\d{2})?(?![\d:])/,
};

export const warningsFor = (text: string): Warning[] => WARNINGS.filter((w) => TESTS[w].test(text));
