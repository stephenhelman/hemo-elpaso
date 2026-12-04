/** Who registered a household in person, and where (patient page, review screens, review history). PURE. */
export interface RegisteredAt { by: string | null; eventEn: string | null; eventEs: string | null }

export const REGISTERED_SELECT = {
  registeredBy: { select: { contactProfile: { select: { firstName: true, lastName: true } } } },
  registeredAtEvent: { select: { titleEn: true, titleEs: true } },
} as const;

export function registeredAt(p: {
  source: string;
  registeredBy: { contactProfile: { firstName: string | null; lastName: string | null } | null } | null;
  registeredAtEvent: { titleEn: string; titleEs: string } | null;
}): RegisteredAt | null {
  if (p.source !== "in_person") return null;
  const cp = p.registeredBy?.contactProfile;
  return { by: `${cp?.firstName ?? ""} ${cp?.lastName ?? ""}`.trim() || null, eventEn: p.registeredAtEvent?.titleEn ?? null, eventEs: p.registeredAtEvent?.titleEs ?? null };
}
