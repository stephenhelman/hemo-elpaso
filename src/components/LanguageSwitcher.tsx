"use client";

import { useLocaleRefresh } from "@/hooks/useLocaleRefresh";
import { useLanguage } from "@/context/LanguageContext";
import { trackEvent } from "@/lib/analytics";
import LanguageButton from "@/components/LanguageButton";

export default function LanguageSwitcher() {
  const { locale, setLocale } = useLanguage();
  const { refresh, isPending } = useLocaleRefresh();

  const toggleLanguage = () => {
    // Sets the cookie synchronously and updates client pages via context...
    const next = locale === "en" ? "es" : "en";
    trackEvent({ name: "language_switched", from: locale, to: next });
    setLocale(next);
    // ...and re-renders server components. The current page stays on screen
    // until the new render arrives; scroll position is preserved.
    refresh();
  };

  return <LanguageButton locale={locale} busy={isPending} onClick={toggleLanguage} />;
}
