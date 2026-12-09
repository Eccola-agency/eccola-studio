import { notFound, redirect } from "next/navigation";
import { getSessionProfile, supabaseServer } from "@/lib/supabase/server";
import { loadDeliverableData } from "@/lib/deliverables";
import { DeliverableWeb } from "@/components/deliverable/DeliverableWeb";
import type { Deliverable } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Present({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await getSessionProfile();
  if (!profile) redirect(`/login?next=/present/${id}`);
  const sb = await supabaseServer();
  const { data } = await sb.from("deliverables").select("*").eq("id", id).single();
  if (!data) notFound();
  const d = data as Deliverable;
  const dd = await loadDeliverableData(sb, { deliverable: d, clientId: d.client_id, monthId: d.month_id, onlyClientVisible: profile.role === "client" });
  if (!dd) notFound();
  return <DeliverableWeb d={dd} pdfHref={`/api/pdf/deliverable/${id}?download`} />;
}
