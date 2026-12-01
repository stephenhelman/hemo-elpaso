// src/components/ServerLanguageSwitcher.tsx
"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useLocaleRefresh } from "@/hooks/useLocaleRefresh";
import { useOptionalLanguage } from "@/context/LanguageContext";
import { Globe } from "lucide-react";
import { setLocaleCookie } from "@/lib/locale";
import { chooseBoardLanguage } from "@/lib/board/language-client";
import { errorText } from "@/lib/board/errors";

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
  const [locale, setLocale] = useState(currentLocale);
  // follows a change made elsewhere (the first-visit question, another switcher)
  useEffect(() => setLocale(currentLocale), [currentLocale]);
  // Admin/portal layouts have no LanguageProvider; public pages do.
  const languageContext = useOptionalLanguage();
  const { refresh } = useLocaleRefresh();

  async function toggleLanguage() {
    if (isChanging) return;

    const newLocale = locale === "en" ? "es" : "en";
    setIsChanging(true);

    // Optimistically update UI
    setLocale(newLocale);

    if (saveToRecord) {
      const failed = await chooseBoardLanguage(newLocale);
      if (failed) {
        setLocale(locale);
        setIsChanging(false);
        toast.error(errorText(locale, failed));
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

  return (
    <button
      onClick={toggleLanguage}
      disabled={isChanging}
      className={`flex items-center gap-2 px-4 py-2 rounded-full border transition-colors ${
        tone === "dark"
          ? "border-neutral-700 hover:border-neutral-500 hover:bg-neutral-800"
          : "border-neutral-300 hover:border-primary hover:bg-primary-50"
      } ${
        isChanging ? "opacity-50 cursor-wait" : ""
      }`}
    >
      <Globe className={`w-4 h-4 ${tone === "dark" ? "text-neutral-400" : "text-neutral-600"}`} />
      <span className={`text-sm font-semibold uppercase ${tone === "dark" ? "text-white" : "text-neutral-900"}`}>
        {locale}
      </span>
    </button>
  );
}
