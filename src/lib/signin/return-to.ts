/** Where /sign-in may send a family afterwards: only the family page and what is under it. Anything else becomes /portal. */
export function safeReturnTo(raw: unknown): string {
  if (typeof raw !== "string" || raw.length > 200) return "/portal";
  if (!/^\/portal(?:[/?#][^\\]*)?$/.test(raw) || raw.includes("//") || /[\r\n]/.test(raw)) return "/portal";
  return raw;
}

/** The sign-in page's own address, as the family entry points link to it. */
export function signInPath(returnTo: string = "/portal", opts: { prompt?: boolean } = {}): string {
  const q = new URLSearchParams({ returnTo: safeReturnTo(returnTo) });
  if (opts.prompt) q.set("prompt", "login");
  return `/sign-in?${q}`;
}
