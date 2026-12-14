import { requireStaff } from "@/lib/supabase/server";
import { loadAgency } from "@/lib/supabase/session";
import { Shell } from "@/components/layout/Shell";

export const dynamic = "force-dynamic";

export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  const [profile, { agency, agencyLogoUrl }] = await Promise.all([requireStaff(), loadAgency()]);
  return <Shell session={{ profile, agency, agencyLogoUrl }}>{children}</Shell>;
}
