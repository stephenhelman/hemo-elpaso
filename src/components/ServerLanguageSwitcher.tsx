// src/components/ServerLanguageSwitcher.tsx
"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { useLocaleRefresh } from "@/hooks/useLocaleRefresh";
import { useOptionalLanguage } from "@/context/LanguageContext";
import { setLocaleCookie } from "@/lib/locale";
import { chooseBoardLanguage } from "@/lib/board/language-client";
import { errorText } from "@/lib/board/errors";
import LanguageButton from "@/components/LanguageButton";

interface ServerLanguageSwitcherProps {
  currentLocale: "en" | "es";
  /** "dark" for the dark admin sidebar. */
  tone?: "light" | "dark";
  /** Admin pages: the choice is saved to the signed-in person's record, not only to this browser. */
  saveToRecord?: boolean;
}

export default function ServerLanguageSwitcher({
  currentLocale,
  tone = "light",
  saveToRecord = false,
}: ServerLanguageSwitcherProps) {
  const [isChanging, setIsChanging] = useState(false);
  // Admin/portal layouts have no LanguageProvider; public pages do.
  const languageContext = useOptionalLanguage();
  const { refresh, isPending } = useLocaleRefresh();
  const busy = isChanging || isPending;

  // The button keeps no copy of the language: it shows currentLocale, which changes when the page does.
  async function toggleLanguage() {
    if (busy) return;

    const newLocale = currentLocale === "en" ? "es" : "en";
    setIsChanging(true);

    if (saveToRecord) {
      const failed = await chooseBoardLanguage(newLocale);
      if (failed) {
        setIsChanging(false);
        toast.error(errorText(currentLocale, failed));
        return;
      }
    } else {
      // Set cookie
      await setLocaleCookie(newLocale);
    }
    // Keep client pages (LanguageContext) in step, then re-render server components
    // without a reload; the current page stays visible until the new render arrives.
    languageContext?.setLocale(newLocale);
    refresh();
    setIsChanging(false);
  }

  return <LanguageButton locale={currentLocale} busy={busy} disabled={busy} tone={tone} onClick={toggleLanguage} />;
}
