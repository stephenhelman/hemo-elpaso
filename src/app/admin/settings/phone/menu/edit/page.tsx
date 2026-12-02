import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { getAdminWithPermissions } from "@/lib/permissions";
import { getBoardLocale } from "@/lib/board/locale";
import { formatNumericDateTime } from "@/lib/datetime";
import { menuEditView } from "@/lib/phone/menu/view";
import { phoneMenuEditText } from "@/translation/phoneMenuEdit";
import { phoneMenuText } from "@/translation/phoneMenu";
import StartDraftButton from "../StartDraftButton";
import DiscardDamaged from "./DiscardDamaged";
import DraftEditor from "./DraftEditor";
import LineSettingsPanel from "./LineSettingsPanel";
import TestNumberPanel from "./TestNumberPanel";
import WithdrawButton from "./WithdrawButton";

export const dynamic = "force-dynamic";

const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));

/** The settings admin account: the draft menu, the test number and call, and who answers the new menu. */
export default async function PhoneMenuEditPage() {
  const admin = await getAdminWithPermissions();
  if (!admin) redirect("/");
  // everyone else who may see the menu is sent to the read-only page (which checks their permission)
  if (!admin.can("canManagePhoneRouting")) redirect("/admin/settings/phone/menu");
  const locale = await getBoardLocale(admin);
  const t = phoneMenuEditText[locale];
  const view = await menuEditView(admin.id);
  const draft = view.draft;
  const numberPanel = <TestNumberPanel testNumber={view.testNumber} capturedCounts={view.capturedCounts} locale={locale} />;

  return (
    <div className="space-y-8">
      <div>
        <Link href="/admin/settings/phone/menu" className="text-sm text-primary hover:underline">{`← ${t.back}`}</Link>
        <h2 className="mt-2 text-xl font-semibold text-neutral-900">{t.title}</h2>
        <p className="mt-3 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{t.notLive}
        </p>
      </div>

      {draft?.submitted ? (
        <section className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-5">
          <h3 className="text-lg font-semibold text-neutral-900">{fill(t.approval.waitingTitle, { number: draft.number })}</h3>
          <p className="text-sm text-neutral-600">{t.approval.waitingHelp}</p>
          <WithdrawButton versionId={draft.id} locale={locale} />
        </section>
      ) : draft?.definition ? (
        <DraftEditor
          key={`${draft.id}:${draft.revision}`}
          draft={{ ...draft, definition: draft.definition }}
          testedOn={draft.testedAt ? formatNumericDateTime(draft.testedAt, locale) : null}
          testNumber={view.testNumber}
          capturedCounts={view.capturedCounts}
          locale={locale}
        >
          {numberPanel}
        </DraftEditor>
      ) : (
        <>
          <section className="space-y-3">
            {draft ? <p role="alert" className="text-sm text-red-700">{t.draft.damaged}</p> : <p className="text-sm text-neutral-700">{phoneMenuText[locale].noDraft}</p>}
            {draft ? <DiscardDamaged versionId={draft.id} locale={locale} /> : view.currentId && <StartDraftButton fromId={view.currentId} label={phoneMenuText[locale].startFromCurrent} locale={locale} />}
          </section>
          {numberPanel}
        </>
      )}

      <LineSettingsPanel lines={view.lines} numbers={view.numbers} people={view.people} locale={locale} />
    </div>
  );
}
