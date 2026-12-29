"use client";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData } from "@/lib/hooks";
import { usePortal } from "@/components/portal/PortalShell";
import { Empty, PageLoader } from "@/components/ui";
import { InstagramGrid } from "@/components/posts/InstagramGrid";
import type { Post } from "@/lib/types";
import { feedSort } from "@/lib/feed";

export default function PortalGrid() {
  const { client } = usePortal();
  const router = useRouter();
  const { data, loading } = useData(async () => client ? must(await supabaseBrowser().from("posts").select("*").eq("client_id", client.id).eq("platform", "instagram")
    .in("format", ["post", "carousel", "reel"]).order("scheduled_date", { ascending: false, nullsFirst: true }).limit(120)) as Post[] : [], [client?.id]);
  return (
    <div className="mx-auto max-w-[520px] animate-in">
      <div className="mb-5 flex items-center gap-3">
        <div className="h-16 w-16 overflow-hidden rounded-full border border-line bg-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {client?.logoUrl && <img src={client.logoUrl} alt="" className="h-full w-full object-contain p-1.5" />}
        </div>
        <div><p className="font-semibold">{client?.trade_name.toLowerCase().replace(/\s+/g, "")}</p><p className="text-xs text-carbon/50">Vista previa del feed</p></div>
      </div>
      {loading ? <PageLoader /> : !data?.length ? <Empty title="Aún no hay piezas para mostrar">Aquí verás tu feed cuando tengamos contenido listo para revisar.</Empty> : (
        <InstagramGrid posts={feedSort(data)} editable={false} clean onOpen={(p) => router.push(`/portal/posts/${p.id}`)} />
      )}
    </div>
  );
}
