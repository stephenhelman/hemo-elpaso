import { AuditAction, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { DIAGNOSIS_VALUES } from "@/lib/patients/diagnoses";

/**
 * Who acted. Every NEW audit write sets this; old rows are NULL ("unclassified", deliberately not backfilled to
 * "board": public-form entries share the table).
 *   board   a signed-in board member
 *   family  a signed-in household (Phase 2+)
 *   system  code acting on its own (matching, crons)
 *   public  an unauthenticated visitor using a token or a public form
 */
export type ActorType = "board" | "family" | "system" | "public";

export interface AuditInput {
  actorType: ActorType;
  /** The acting Patient row (board member or family). Null for system/public. NOT the subject of the action. */
  actorPatientId?: string | null;
  /** Family page: the confirmed adult member who acted (null/absent = the primary, a board member or the system). */
  actorMemberId?: string | null;
  action: AuditAction;
  resourceType?: string;
  resourceId?: string | null;
  /** Ids, codes and field NAMES only. */
  details?: string;
  /** Structured ids and codes, e.g. { eventId, patientId, reasonCode }. */
  changes?: Record<string, AuditValue>;
}

/** Audit values: ids, codes, counts and lists/maps of those. Never names, emails, phone numbers or diagnoses. */
export type AuditValue = string | number | boolean | null | AuditValue[] | { [key: string]: AuditValue };

// "other" is also an ordinary word and reason code (a general call reason, a relationship), so it is refused only where
// the key says the value is a diagnosis. The rest mean nothing else here and are refused anywhere, in any case.
const SLUGS = DIAGNOSIS_VALUES.filter((v) => v !== "other");
const SLUG_WORD = new RegExp(`(?<![a-z0-9_])(${SLUGS.join("|")})(?![a-z0-9_])`, "i");

function holdsDiagnosis(value: unknown, underDiagnosisKey = false): boolean {
  if (typeof value === "string") return SLUG_WORD.test(value) || (underDiagnosisKey && value.toLowerCase() === "other");
  if (Array.isArray(value)) return value.some((v) => holdsDiagnosis(v, underDiagnosisKey));
  if (!value || typeof value !== "object") return false;
  return Object.entries(value).some(([k, v]) => SLUG_WORD.test(k) || holdsDiagnosis(v, underDiagnosisKey || /diagnos/i.test(k)));
}

/**
 * The audit log holds ids only: no names, emails, phone numbers or diagnoses (Privacy Policy, CLAUDE.md rule 4).
 * Throws on anything that looks like an email address or is a diagnosis value, so a careless caller fails in
 * development, not in production data. The error never repeats the value.
 */
export function assertIdsOnly(input: Pick<AuditInput, "details" | "changes">) {
  const text = `${input.details ?? ""} ${JSON.stringify(input.changes ?? {})}`;
  if (/[^\s@]+@[^\s@]+\.[^\s@]+/.test(text)) throw new Error("audit: details/changes must not contain an email address");
  if (holdsDiagnosis(input.details) || holdsDiagnosis(input.changes)) throw new Error("audit: details/changes must not contain a diagnosis");
}

export function auditData(input: AuditInput): Prisma.AuditLogUncheckedCreateInput {
  assertIdsOnly(input);
  return {
    patientId: input.actorPatientId ?? null,
    actorType: input.actorType,
    actorMemberId: input.actorMemberId ?? null,
    action: input.action,
    resourceType: input.resourceType,
    resourceId: input.resourceId ?? null,
    details: input.details,
    changes: input.changes as Prisma.InputJsonValue | undefined,
  };
}

/** Pass a transaction client to write the entry together with the change it records. */
export async function audit(input: AuditInput, db: Prisma.TransactionClient = prisma) {
  await db.auditLog.create({ data: auditData(input) });
}

export async function auditMany(inputs: AuditInput[]) {
  if (inputs.length === 0) return;
  await prisma.auditLog.createMany({ data: inputs.map(auditData) });
}
