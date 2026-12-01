"use client";

import { Globe } from "lucide-react";
import { languageSwitcherText } from "@/translation/languageSwitcher";

/**
 * What EVERY language switcher looks like and says (public, family page, admin desktop and mobile):
 * the visible text is the language the page is in now; the tooltip and accessible name say what a click does.
 * Switchers must render this and nothing of their own (npm run check:nav), so they can't drift apart.
 */
export default function LanguageButton({ locale, busy = false, disabled = false, tone = "light", onClick }: {
  /** The language of the page on screen. Never the one being switched to. */
  locale: "en" | "es";
  /** A switch is on its way: dimmed until the page follows. */
  busy?: boolean;
  disabled?: boolean;
  /** "dark" for the dark admin sidebar. */
  tone?: "light" | "dark";
  onClick: () => void;
}) {
  const action = languageSwitcherText[locale];
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-busy={busy}
      aria-label={action}
      title={action}
      className={`flex items-center gap-2 px-4 py-2 rounded-full border transition-colors ${
        tone === "dark"
          ? "border-neutral-700 hover:border-neutral-500 hover:bg-neutral-800"
          : "border-neutral-300 hover:border-primary hover:bg-primary-50"
      } ${busy ? "opacity-70" : ""} ${disabled ? "cursor-wait" : ""}`}
    >
      <Globe className={`w-4 h-4 ${tone === "dark" ? "text-neutral-400" : "text-neutral-600"}`} />
      <span className={`text-sm font-semibold uppercase ${tone === "dark" ? "text-white" : "text-neutral-900"}`}>
        {locale}
      </span>
    </button>
  );
}
