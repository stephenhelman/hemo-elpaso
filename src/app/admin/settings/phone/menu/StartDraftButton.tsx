"use client";

import type { BoardLang } from "@/lib/board/language";
import { button, useMenuRequest } from "./useMenuRequest";

/** Start a draft as a copy of one version, then go to the editing page. */
export default function StartDraftButton({ fromId, label, locale, className = button }: { fromId: string; label: string; locale: BoardLang; className?: string }) {
  const { busy, send, router } = useMenuRequest(locale);
  return (
    <button type="button" className={className} disabled={busy} onClick={async () => { if (await send("draft", "POST", { fromId })) router.push("/admin/settings/phone/menu/edit"); }}>
      {label}
    </button>
  );
}
