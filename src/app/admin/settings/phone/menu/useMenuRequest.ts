"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { errorText } from "@/lib/board/errors";
import type { BoardLang } from "@/lib/board/language";
import { phoneMenuEditText } from "@/translation/phoneMenuEdit";

export const MENU_API = "/api/admin/settings/phone-menu";
export const input = "rounded-lg border border-neutral-300 px-3 py-2 text-sm";
export const primaryButton = "px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium disabled:opacity-40";
export const button = "px-3 py-2 rounded-lg border border-neutral-300 text-sm hover:bg-neutral-50 disabled:opacity-40";
export const card = "bg-white rounded-2xl border border-neutral-200 p-5";
export const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));

/** One request to the phone menu API. Errors are codes, worded here. Resolves the body, or null after showing why. */
export function useMenuRequest(locale: BoardLang) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const own = phoneMenuEditText[locale].errors;

  async function send<T = Record<string, unknown>>(path: string, method: string, body: unknown, words: Record<string, string> = {}): Promise<T | null> {
    setBusy(true);
    try {
      const res = await fetch(`${MENU_API}/${path}`, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(errorText(locale, data.error, { ...own, ...words }));
        return null;
      }
      router.refresh();
      return data as T;
    } catch {
      toast.error(errorText(locale, "network"));
      return null;
    } finally {
      setBusy(false);
    }
  }
  return { busy, send, router };
}
