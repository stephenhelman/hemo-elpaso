import { NextResponse } from "next/server";
import type { DialError } from "./rules";

const STATUS: Partial<Record<DialError, number>> = {
  bad_request: 400, forbidden: 403, no_pledge: 403, not_assigned: 403, not_found: 404, rate_limited: 429, call_failed: 502, not_configured: 503,
};

/** A dialer answer as HTTP. Errors are codes (the call bar words them); anything about the family's state is 409. */
export function respond(result: { ok: true } | { ok: false; error: DialError }) {
  const headers = { "Cache-Control": "private, no-store" };
  return result.ok ? NextResponse.json(result, { headers }) : NextResponse.json({ error: result.error }, { status: STATUS[result.error] ?? 409, headers });
}
