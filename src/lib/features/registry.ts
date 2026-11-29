/**
 * Feature registry: the switchboard's code side. PURE (no DB, no Next).
 *
 * `family_social_signin` was folded into `family_portal` (family sign-in is Google, Apple, Facebook or an emailed one-time code). The key is
 * retired, not reserved for anything: a stored feature_flags row for it is ignored. A future text-code sign-in would be a
 * new key with its own policy text.
 *
 * Keys are the toggle keys of the policy's "Feature status" table (docs/legal/POLICY_V2_DRAFT.md). Features that are
 * always on (registration, photos, contact form) are NOT toggles.
 *
 *   implemented          the feature's code exists. Flip to true in the PR that ships the feature.
 *   coveredByPolicy      the first policy version whose text describes the feature.
 *
 * A toggle can be switched ON only if implemented AND coveredByPolicy <= the live policy version. Otherwise it shows
 * locked with the reason. Switching OFF is always allowed.
 */
export const FEATURE_KEYS = [
  "recordings", "live_captions", "family_portal", "verification", "sms", "newsletter",
  "stories", "assistance", "live_interaction", "community", "donations", "volunteers", "address_autocomplete",
  "site_announcements", "phone_system", "phone_dialer", "analytics_events",
] as const;
export type FeatureKey = (typeof FEATURE_KEYS)[number];
export const isFeatureKey = (k: unknown): k is FeatureKey => typeof k === "string" && (FEATURE_KEYS as readonly string[]).includes(k);

export interface FeatureDef {
  key: FeatureKey;
  implemented: boolean;
  coveredByPolicy: number;
  label: { en: string; es: string };
}

export const FEATURES: Record<FeatureKey, FeatureDef> = {
  recordings: { key: "recordings", implemented: false, coveredByPolicy: 2, label: { en: "Event recordings and live streams", es: "Grabaciones y transmisiones en vivo de eventos" } },
  live_captions: { key: "live_captions", implemented: false, coveredByPolicy: 2, label: { en: "Live captions and translation (Puente Live)", es: "Subtítulos y traducción en vivo (Puente Live)" } },
  family_portal: { key: "family_portal", implemented: true, coveredByPolicy: 2, label: { en: "Family page (sign in with Google, Apple, Facebook or an emailed code)", es: "Página familiar (inicio de sesión con Google, Apple, Facebook o un código por correo)" } },
  verification: { key: "verification", implemented: false, coveredByPolicy: 2, label: { en: "Diagnosis verification", es: "Verificación de diagnóstico" } },
  sms: { key: "sms", implemented: false, coveredByPolicy: 2, label: { en: "Text messages", es: "Mensajes de texto" } },
  newsletter: { key: "newsletter", implemented: false, coveredByPolicy: 2, label: { en: "Newsletter", es: "Boletín" } },
  stories: { key: "stories", implemented: false, coveredByPolicy: 2, label: { en: "Patient stories and blog", es: "Historias de pacientes y blog" } },
  assistance: { key: "assistance", implemented: false, coveredByPolicy: 2, label: { en: "Financial assistance and scholarships", es: "Ayuda financiera y becas" } },
  live_interaction: { key: "live_interaction", implemented: false, coveredByPolicy: 2, label: { en: "Polls and questions at events", es: "Encuestas y preguntas en eventos" } },
  community: { key: "community", implemented: false, coveredByPolicy: 2, label: { en: "Community Q&A", es: "Preguntas y respuestas de la comunidad" } },
  donations: { key: "donations", implemented: false, coveredByPolicy: 2, label: { en: "Online donations", es: "Donaciones en línea" } },
  address_autocomplete: { key: "address_autocomplete", implemented: true, coveredByPolicy: 2, label: { en: "Address suggestions while you type (Google)", es: "Sugerencias de direcciones mientras escribe (Google)" } },
  site_announcements: { key: "site_announcements", implemented: true, coveredByPolicy: 2, label: { en: "Site announcements", es: "Anuncios del sitio" } },
  // OFF never means the number stops answering: calls go to the fallback number and nothing is recorded (lib/phone/system.ts)
  phone_system: { key: "phone_system", implemented: true, coveredByPolicy: 3, label: { en: "Phone line (menu, call forwarding and voicemail)", es: "Línea telefónica (menú, desvío de llamadas y mensajes de voz)" } },
  // OFF: no call buttons, no browser tokens, and the dialer webhooks refuse (lib/dialer)
  phone_dialer: { key: "phone_dialer", implemented: true, coveredByPolicy: 3, label: { en: "Board calls from the website", es: "Llamadas de la junta desde el sitio web" } },
  // Counting actions (custom web analytics events). Off means no event is sent; page views are not affected.
  analytics_events: { key: "analytics_events", implemented: true, coveredByPolicy: 3, label: { en: "Counting actions on public pages (web analytics)", es: "Conteo de acciones en las páginas públicas (estadísticas web)" } },
  volunteers: { key: "volunteers", implemented: false, coveredByPolicy: 2, label: { en: "Volunteer sign-up", es: "Registro de voluntarios" } },
};

export type EnableCheck = { ok: true } | { ok: false; reason: "not_built" } | { ok: false; reason: "needs_policy"; version: number };

export function canEnable(key: FeatureKey, liveVersion: number, registry: Record<FeatureKey, FeatureDef> = FEATURES): EnableCheck {
  const f = registry[key];
  if (!f.implemented) return { ok: false, reason: "not_built" };
  if (f.coveredByPolicy > liveVersion) return { ok: false, reason: "needs_policy", version: f.coveredByPolicy };
  return { ok: true };
}

export const lockText = (c: EnableCheck, lang: "en" | "es"): string | null =>
  c.ok ? null
    : c.reason === "not_built" ? (lang === "es" ? "Aún no está construida" : "Not built yet")
      : lang === "es" ? `Requiere la política v${c.version}` : `Requires policy v${c.version}`;

export interface FlagRow { key: string; enabled: boolean; enabledAt: Date | null }
/** The same row after a trip through Next's data cache, which stores JSON: the date comes back as a string. */
export type CachedFlagRow = Omit<FlagRow, "enabledAt"> & { enabledAt: Date | string | null };
export interface FeatureState { enabled: boolean; enabledAt: Date | null }

const toDate = (v: Date | string | null): Date | null => {
  const d = v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d : null;
};

/** Effective state of every feature. A stored ON row for a feature that can no longer be enabled counts as OFF. */
export function resolveStates(rows: CachedFlagRow[] | null | undefined, liveVersion: number, registry: Record<FeatureKey, FeatureDef> = FEATURES): Record<FeatureKey, FeatureState> {
  const out = {} as Record<FeatureKey, FeatureState>;
  for (const key of FEATURE_KEYS) {
    const row = rows?.find((r) => r.key === key);
    const on = !!row?.enabled && canEnable(key, liveVersion, registry).ok;
    out[key] = { enabled: on, enabledAt: on ? toDate(row!.enabledAt) : null };
  }
  return out;
}
