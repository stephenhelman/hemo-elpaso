import { redirect } from "next/navigation";
import Link from "next/link";
import { getBoardLocale } from "@/lib/board/locale";
import { getAdminWithPermissions } from "@/lib/permissions";
import { doorActivity, doorStaffList, mayManageDoorStaff } from "@/lib/door/grants";
import { formatNumericDateTime } from "@/lib/datetime";
import { doorStaffText } from "@/translation/doorStaff";
import DoorStaffClient from "./DoorStaffClient";

export const dynamic = "force-dynamic";

const SHOWN = 5;

/** President and Vice President: who may work the door, and what door staff did. */
export default async function DoorStaffPage() {
  const admin = await getAdminWithPermissions();
  if (!admin) redirect("/");
  if (!mayManageDoorStaff(admin)) redirect("/admin/dashboard");
  const locale = await getBoardLocale(admin);
  const t = doorStaffText[locale];
  const [list, activity] = await Promise.all([doorStaffList(admin), doorActivity(admin)]);

  return (
    <div className="p-4 md:p-8 max-w-4xl space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-display font-bold text-neutral-900">{t.title}</h1>
        <p className="text-neutral-600">{t.intro}</p>
        <p className="text-neutral-600">{t.needs}</p>
        <p className="flex flex-wrap gap-4 text-sm font-semibold">
          <Link href="/admin/door-forms" className="min-h-11 inline-flex items-center text-primary underline">{t.forms}</Link>
        </p>
      </div>
      <DoorStaffClient people={list!.people} hours={list!.hours} locale={locale} />
      <section className="space-y-3">
        <h2 className="font-display font-bold text-xl text-neutral-900">{t.activity}</h2>
        {!activity!.length ? (
          <p className="text-neutral-500">{t.noActivity}</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
            <table className="w-full text-sm">
              <thead className="text-left text-neutral-500">
                <tr><th className="p-3">{t.when}</th><th className="p-3">{t.who}</th><th className="p-3">{t.what}</th><th className="p-3">{t.families}</th></tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {activity!.map((a) => (
                  <tr key={a.id} className="align-top">
                    <td className="p-3 whitespace-nowrap">{formatNumericDateTime(a.at, locale)}</td>
                    <td className="p-3">{a.who}</td>
                    <td className="p-3">{t.actions[a.action] ?? a.action}</td>
                    <td className="p-3">{a.families.slice(0, SHOWN).join(", ")}{a.families.length > SHOWN ? ` ${t.more(a.families.length - SHOWN)}` : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
