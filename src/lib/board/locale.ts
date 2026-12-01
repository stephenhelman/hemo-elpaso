/**
 * The language of an admin page: the signed-in person's saved choice, then the locale cookie, then English. Server only.
 * Every page under app/admin uses this, never the cookie alone (npm run check:board-i18n).
 */
import { getLocaleCookie } from "@/lib/locale";
import type { AdminWithPermissions } from "@/lib/permissions";
import { resolveBoardLocale, type BoardLang } from "./language";

/** Pass the admin the page already loaded, so the session is not resolved twice. */
export async function getBoardLocale(admin: Pick<AdminWithPermissions, "boardLanguage"> | null): Promise<BoardLang> {
  return resolveBoardLocale(admin?.boardLanguage, await getLocaleCookie());
}
