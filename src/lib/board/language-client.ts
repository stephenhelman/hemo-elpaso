/** Save a language choice from the browser: the record first, then the cookie. Returns an error code, or null. */
import { setLocaleCookie } from "@/lib/locale";
import type { BoardLang } from "./language";

export async function chooseBoardLanguage(language: BoardLang): Promise<string | null> {
  try {
    const res = await fetch("/api/admin/my-language", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ language }) });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      return typeof data.error === "string" ? data.error : "generic";
    }
    await setLocaleCookie(language);
    return null;
  } catch {
    return "network";
  }
}
