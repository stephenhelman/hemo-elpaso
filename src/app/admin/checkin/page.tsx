import { redirect } from "next/navigation";
import { getBoardLocale } from "@/lib/board/locale";
import { getAdminWithPermissions } from "@/lib/permissions";
import AdminCheckinClient from "./AdminCheckinClient";

export default async function AdminCheckinPage({
  searchParams,
}: {
  searchParams: { event?: string; tab?: string; noPhotos?: string };
}) {
  const admin = await getAdminWithPermissions();
  if (!admin) redirect("/");
  if (!admin.can("canManageEvents")) redirect("/");

  const locale = await getBoardLocale(admin);

  return (
    <AdminCheckinClient
      locale={locale}
      preselectedEventId={searchParams.event ?? null}
      initialTab={searchParams.tab === "guests" || searchParams.tab === "walkin" ? searchParams.tab : "scan"}
      noPhotosOnly={searchParams.noPhotos === "1"}
    />
  );
}
