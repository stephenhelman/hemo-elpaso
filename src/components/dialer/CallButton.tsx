"use client";

import toast from "react-hot-toast";
import { Phone } from "lucide-react";
import type { CallTarget } from "@/lib/dialer/state";
import { dialerText } from "@/translation/dialer";
import { useDialer } from "./DialerProvider";

/** Opens the call bar for one family. Renders nothing when the dialer is off for this person. Takes ids, never a number. */
export default function CallButton({ target, className }: { target: CallTarget; className?: string }) {
  const dialer = useDialer();
  if (!dialer.enabled) return null;
  const t = dialerText[dialer.locale];
  return (
    <button
      type="button" aria-label={`${t.call}: ${target.name}`}
      onClick={() => { if (!dialer.choose(target)) toast.error(t.finishFirst); }}
      className={className ?? "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-white"}
    >
      <Phone className="h-4 w-4" />{t.call}
    </button>
  );
}
