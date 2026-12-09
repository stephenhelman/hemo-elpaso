import type { NextRequest } from "next/server";
import { handlePassRequest } from "@/lib/signin/pass";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = (req: NextRequest) => handlePassRequest(req);
