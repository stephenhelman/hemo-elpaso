"use client";

import { createContext, useContext, useEffect } from "react";
import Cookies from "js-cookie";
import type { BoardLang } from "@/lib/board/language";

const Context = createContext<BoardLang>("en");

/** The admin page's language, for client components. Outside the admin layout it is English. */
export const useBoardLocale = () => useContext(Context);

/**
 * Set once by the admin layout from lib/board/locale.ts (no toggle here: the switcher saves and re-renders).
 * When the person has a saved choice, the locale cookie is brought in step, so public pages and a new device match.
 */
export default function BoardLocaleProvider({ locale, saved, children }: { locale: BoardLang; saved: BoardLang | null; children: React.ReactNode }) {
  useEffect(() => {
    if (saved && Cookies.get("locale") !== saved) Cookies.set("locale", saved, { expires: 365, path: "/", sameSite: "lax" });
  }, [saved]);
  return <Context.Provider value={locale}>{children}</Context.Provider>;
}
