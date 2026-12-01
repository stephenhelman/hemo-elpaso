import { NextResponse } from "next/server";

const STATUS: Record<string, number> = { not_found: 404, stale: 409, draft_open: 409, rate_limited: 429, call_failed: 502, not_configured: 503 };

/** A menu change as an HTTP answer. Errors are codes (with the validator's issues); the page words them. */
export function menuRespond(result: { ok: boolean; error?: string; issues?: unknown }) {
  if (result.ok) return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  return NextResponse.json({ error: result.error, ...(result.issues ? { issues: result.issues } : {}) }, { status: STATUS[result.error ?? ""] ?? 400 });
}
