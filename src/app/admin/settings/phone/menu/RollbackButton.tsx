"use client";

import toast from "react-hot-toast";
import type { BoardLang } from "@/lib/board/language";
import { phoneMenuReviewText } from "@/translation/phoneMenuReview";
import { button, fill, useMenuRequest } from "./useMenuRequest";

/** Go back one version (President or Vice President). Nobody approves it. Warns first if some ring line would ring nobody. */
export default function RollbackButton({ currentId, toNumber, nobody, locale }: { currentId: string; toNumber: number; nobody: boolean; locale: BoardLang }) {
  const { busy, send } = useMenuRequest(locale);
  const t = phoneMenuReviewText[locale];
  async function go() {
    const ask = `${fill(t.rollbackConfirm, { number: toNumber })}${nobody ? `\n\n${t.rollbackNobody}` : ""}`;
    if (!window.confirm(ask)) return;
    const r = await send<{ number: number }>("rollback", "POST", { currentId });
    if (r) toast.success(fill(t.rolledBack, { number: toNumber }));
  }
  return (
    <div className="space-y-1">
      <button type="button" className={button} disabled={busy} onClick={go}>{fill(t.rollbackButton, { number: toNumber })}</button>
      {nobody && <p className="text-sm text-amber-800">{t.rollbackNobody}</p>}
    </div>
  );
}
