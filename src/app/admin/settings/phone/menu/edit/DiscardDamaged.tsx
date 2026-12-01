"use client";

import type { BoardLang } from "@/lib/board/language";
import { phoneMenuEditText } from "@/translation/phoneMenuEdit";
import { button, useMenuRequest } from "../useMenuRequest";

/** A draft that can't be read can only be thrown away. */
export default function DiscardDamaged({ versionId, locale }: { versionId: string; locale: BoardLang }) {
  const t = phoneMenuEditText[locale].draft;
  const { busy, send } = useMenuRequest(locale);
  async function discard() {
    if (window.confirm(t.confirmDiscard)) await send("draft", "DELETE", { versionId });
  }
  return (
    <button type="button" className={button} disabled={busy} onClick={discard}>
      {t.discard}
    </button>
  );
}
