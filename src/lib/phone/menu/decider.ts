/**
 * The second half of the gate on approving and rejecting. canApprovePhoneMenu stays the President's alone in the matrix;
 * before launch (./launch.ts) the Vice President is also let in. Each route first asks for MENU_DECIDER_PERMISSIONS (both
 * are officer-only: that lets in the President and the Vice President and nobody else), then this. ./rules.ts mayDecide
 * then decides about the particular draft.
 */
import { NextResponse } from "next/server";
import type { AdminWithPermissions } from "@/lib/permissions";
import { menuLaunched } from "./launch";
import { mayReview } from "./rules";

/** The 403 to return, or null to go on. */
export async function refuseMenuDecision(admin: AdminWithPermissions): Promise<NextResponse | null> {
  if (mayReview(admin, !(await menuLaunched()))) return null;
  return NextResponse.json({ error: "Forbidden: requires canApprovePhoneMenu" }, { status: 403 });
}
