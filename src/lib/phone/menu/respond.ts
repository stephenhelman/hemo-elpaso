import { NextResponse } from "next/server";

const STATUS: Record<string, number> = {
  not_found: 404, stale: 409, draft_open: 409, rate_limited: 429, call_failed: 502, not_configured: 503,
  not_tested: 409, same_as_current: 409, targets: 409, revision_changed: 409, current_changed: 409, not_submitted: 409, no_previous: 409,
  not_president: 403, stands_behind_admin: 403, own_draft: 403,
};

/** A menu change as an HTTP answer. Errors are codes (with the validator's issues); the page words them. */
export function menuRespond(result: { ok: boolean; error?: string; issues?: unknown; targets?: unknown }) {
  if (result.ok) return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  return NextResponse.json(
    { error: result.error, ...(result.issues ? { issues: result.issues } : {}), ...(result.targets ? { targets: result.targets } : {}) },
    { status: STATUS[result.error ?? ""] ?? 400 },
  );
}
