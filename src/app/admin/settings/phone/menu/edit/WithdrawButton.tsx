"use client";

import toast from "react-hot-toast";
import type { BoardLang } from "@/lib/board/language";
import { phoneMenuEditText } from "@/translation/phoneMenuEdit";
import { button, useMenuRequest } from "../useMenuRequest";

/** Take a draft back from the President, so it can be edited again. */
export default function WithdrawButton({ versionId, locale }: { versionId: string; locale: BoardLang }) {
  const { busy, send } = useMenuRequest(locale);
  const t = phoneMenuEditText[locale].approval;
  return (
    <button type="button" className={button} disabled={busy} onClick={async () => { if (await send("withdraw", "POST", { versionId })) toast.success(t.withdrawn); }}>
      {t.withdraw}
    </button>
  );
}
