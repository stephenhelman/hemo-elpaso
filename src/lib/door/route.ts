/** The door routes' shell: a signed-in board member (the handler in ./api.ts decides what they may do), never cached. */
import { NextResponse } from "next/server";
import { getAdminWithPermissions, type AdminWithPermissions } from "@/lib/permissions";
import type { Answer } from "./api";

export async function requireDoorUser(): Promise<{ admin: AdminWithPermissions; error: null } | { admin: null; error: NextResponse }> {
  const admin = await getAdminWithPermissions();
  return admin ? { admin, error: null } : { admin: null, error: NextResponse.json({ error: "unauthorized" }, { status: 401 }) };
}

export const reply = (a: Answer) => NextResponse.json(a.body, { status: a.status, headers: { "Cache-Control": "private, no-store" } });
