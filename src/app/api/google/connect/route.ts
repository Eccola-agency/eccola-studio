import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { getSessionProfile } from "@/lib/supabase/server";
import { authUrl, googleConfigured } from "@/lib/google";

export async function GET(req: NextRequest) {
  const me = await getSessionProfile();
  if (!me || me.role !== "admin") return NextResponse.redirect(new URL("/settings?google=forbidden", req.url));
  if (!googleConfigured()) return NextResponse.redirect(new URL("/settings?google=missing", req.url));
  const state = crypto.randomUUID();
  (await cookies()).set("g_state", state, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 600, path: "/" });
  return NextResponse.redirect(authUrl(state));
}
