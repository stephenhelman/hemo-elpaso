import type { NextRequest } from "next/server";
import { handleSigninEmail } from "@/lib/signin/gate";

// Node runtime (Prisma) and deliberately OUTSIDE the middleware matcher: it authenticates with its own bearer secret.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = (req: NextRequest) => handleSigninEmail(req);
