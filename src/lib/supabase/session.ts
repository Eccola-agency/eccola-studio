import "server-only";
import { supabaseServer } from "./server";
import { BUCKET } from "@/lib/constants";
import type { AgencySettings } from "@/lib/types";

export async function loadAgency() {
  const sb = await supabaseServer();
  const { data } = await sb.from("agency_settings").select("*").eq("id", 1).single();
  const agency = (data as AgencySettings) ?? null;
  let agencyLogoUrl: string | null = null;
  if (agency?.logo_path) {
    const { data: s } = await sb.storage.from(BUCKET).createSignedUrl(agency.logo_path, 60 * 60 * 12);
    agencyLogoUrl = s?.signedUrl ?? null;
  }
  return { agency, agencyLogoUrl };
}
