/**
 * Characters you can't see in an email address: control characters, format characters (zero-width space and joiners,
 * word joiner, byte order mark, soft hyphen, direction marks and overrides, tags) and the other "default ignorable"
 * ones. An address holding one looks right and goes nowhere, so it is REFUSED, never cleaned up. PURE.
 *
 * Give it the text AS TYPED, before any trim(): trim() would silently drop a byte order mark at either end. Ordinary
 * spaces, tabs and line breaks around an address are still just surrounding space.
 */
const HIDDEN = new RegExp("[\\p{Cc}\\p{Cf}\\p{Default_Ignorable_Code_Point}]", "u"); // built here: the compiler target predates the /u literal

export const hasHiddenChars = (raw: unknown): boolean =>
  typeof raw === "string" && HIDDEN.test(raw.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g, ""));
