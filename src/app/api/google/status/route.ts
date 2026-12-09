import { NextResponse } from "next/server";
import { getSessionProfile } from "@/lib/supabase/server";
import { getIntegration, googleConfigured } from "@/lib/google";

export async function GET() {
  const me = await getSessionProfile();
  if (!me || me.role === "client") return NextResponse.json({ error: "Sin permiso" }, { status: 403 });
  if (!googleConfigured()) return NextResponse.json({ configured: false, connected: false });
  const i = await getIntegration();
  return NextResponse.json({ configured: true, connected: Boolean(i?.refresh_token), email: i?.account_email ?? null });
}
