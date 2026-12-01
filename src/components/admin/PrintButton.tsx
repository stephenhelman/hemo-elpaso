"use client";

import { Printer } from "lucide-react";
import { useBoardLocale } from "@/components/admin/BoardLocaleProvider";
import { boardCommonText } from "@/translation/boardCommon";

export default function PrintButton() {
  const t = boardCommonText[useBoardLocale()];
  return (
    <button
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary text-white text-sm font-semibold hover:bg-primary-600 transition-colors"
    >
      <Printer className="w-4 h-4" />
      {t.print}
    </button>
  );
}
