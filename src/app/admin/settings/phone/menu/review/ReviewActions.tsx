"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import type { BoardLang } from "@/lib/board/language";
import { phoneMenuReviewText } from "@/translation/phoneMenuReview";
import { fill, input, primaryButton, button, useMenuRequest } from "../useMenuRequest";

const MAX_REASON = 300;

/** The President's two choices. The request carries exactly what was on the page, so a draft or a current menu that changed since is refused. */
export default function ReviewActions({ versionId, number, revision, currentId, locale, blocked }: {
  versionId: string; number: number; revision: number; currentId: string; locale: BoardLang; blocked: boolean;
}) {
  const { busy, send, router } = useMenuRequest(locale);
  const t = phoneMenuReviewText[locale];
  const [reason, setReason] = useState("");

  async function approve() {
    if (!window.confirm(fill(t.confirmApprove, { number }))) return;
    if (await send("approve", "POST", { versionId, revision, currentId })) { toast.success(t.approved); router.push("/admin/settings/phone/menu"); }
  }
  async function reject() {
    if (!window.confirm(fill(t.confirmReject, { number }))) return;
    if (await send("reject", "POST", { versionId, revision, reason })) { toast.success(t.rejected); router.push("/admin/settings/phone/menu"); }
  }
  return (
    <section className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-5">
      <div>
        <button type="button" className={primaryButton} disabled={busy || blocked} onClick={approve}>{t.approve}</button>
        <p className="mt-2 text-sm text-neutral-600">{t.notLive}</p>
      </div>
      <div className="space-y-2 border-t border-neutral-100 pt-4">
        <label htmlFor="reject-reason" className="text-sm font-medium text-neutral-800">{t.reason}</label>
        <textarea id="reject-reason" className={`${input} block w-full`} rows={3} maxLength={MAX_REASON} value={reason} onChange={(e) => setReason(e.target.value)} aria-describedby="reject-help" />
        <p id="reject-help" className="flex justify-between gap-2 text-xs text-neutral-500"><span>{t.reasonHelp}</span><span>{reason.length}/{MAX_REASON}</span></p>
        <button type="button" className={button} disabled={busy} onClick={reject}>{t.reject}</button>
      </div>
    </section>
  );
}
