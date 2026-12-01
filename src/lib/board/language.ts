/** Which language a board member reads. PURE: safe in client and server code. */
export type BoardLang = "en" | "es";

export const asLang = (v: unknown): BoardLang | null => (v === "en" || v === "es" ? v : null);

/** Their saved choice, else this browser's locale cookie, else English. */
export const resolveBoardLocale = (saved: unknown, cookie: unknown): BoardLang => asLang(saved) ?? asLang(cookie) ?? "en";
